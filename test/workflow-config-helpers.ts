import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  LineCounter,
  isAlias,
  isMap,
  isScalar,
  isSeq,
  parseDocument,
  type Document,
  type Pair,
  type Scalar,
  type YAMLMap,
  type YAMLSeq,
} from 'yaml';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
export const workflowsDir = path.join(repoRoot, '.github', 'workflows');

export function readText(relativePath: string): string {
  return readFileSync(path.join(repoRoot, relativePath), 'utf8');
}

export function splitLines(text: string): string[] {
  return text.split(/\r\n|\r|\n/);
}

export interface WorkflowSource {
  name: string;
  relativePath: string;
  text: string;
}

export function workflowSources(): WorkflowSource[] {
  return readdirSync(workflowsDir)
    .filter((name) => /\.ya?ml$/.test(name))
    .sort()
    .map((name) => {
      const relativePath = `.github/workflows/${name}`;
      return { name, relativePath, text: readText(relativePath) };
    });
}

export function requireWorkflow(name: string): string {
  const relativePath = `.github/workflows/${name}`;
  const fullPath = path.join(repoRoot, relativePath);
  if (!existsSync(fullPath)) {
    throw new Error(`Missing required workflow ${relativePath}`);
  }
  const text = readFileSync(fullPath, 'utf8');
  if (text.trim() === '') {
    throw new Error(`Required workflow ${relativePath} is empty`);
  }
  return text;
}

export type WorkflowRule =
  | 'action-pin'
  | 'checkout-credentials'
  | 'top-level-permissions'
  | 'permission-write'
  | 'secret-scope'
  | 'pull-request-target'
  | 'timeout'
  | 'concurrency'
  | 'unparsed';

export interface WorkflowViolation {
  file: string;
  line: number;
  rule: WorkflowRule;
  detail: string;
}

interface PermissionEntry {
  key: string;
  value: string;
  line: number;
}

interface PermissionMalformed {
  line: number;
  text: string;
}

export interface PermissionBlock {
  headerLine: number;
  inline: string;
  entries: PermissionEntry[];
  malformed: PermissionMalformed[];
}

interface StepInfo {
  line: number;
  usesLine: number | null;
  uses: string | null;
  if: string | null;
  run: string | null;
  persistCredentialsFalse: boolean;
  inputs: Record<string, string>;
}

export interface WorkflowJob {
  id: string;
  startLine: number;
  block: string;
  permissions: PermissionBlock | null;
  steps: StepInfo[];
  keys: string[];
  if: string | null;
  runsOn: string[];
}

export interface TriggerInfo {
  name: string;
  branches: string[];
  crons: string[];
  filterKeys: string[];
}

const pinnedUse =
  /^[ \t]*(?:-[ \t]+)?uses[ \t]*:[ \t]+[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+(?:\/[A-Za-z0-9_.-]+)*@[0-9a-f]{40}[ \t]+#[ \t]+v\d+\.\d+\.\d+[ \t]*$/;
const simpleFlowSequence = /^\[(?:[A-Za-z0-9_.-]+(?:, [A-Za-z0-9_.-]+)*)?\]$/;
const usesKeyLine = /^[ \t]*(?:-[ \t]+)?uses[ \t]*:/;
const blockUsesLine = /^[ \t]*(?:-[ \t]+)?uses[ \t]*:[ \t]+/;
const hiddenUsesLine = /^[ \t]*(?:-[ \t]+)?["']?uses["']?[ \t]*:/;
const hiddenPermissionsLine = /^[ \t]*(?:-[ \t]+)?["']?permissions["']?[ \t]*:/;
const secretsPattern = /\b(?:secrets|NPM_TOKEN)\b/i;
const pullRequestTargetPattern = /\bpull_request_target\b/;
const explicitMappingKeyLine = /^[ \t]*(?:-[ \t]+)*[?:](?:[ \t]|$)/;

export function isPinnedUse(line: string): boolean {
  return pinnedUse.test(line);
}

export function formatViolation(violation: WorkflowViolation): string {
  return `${violation.file}:${violation.line}: [${violation.rule}] ${violation.detail}`;
}

function fileNameOf(relativePath: string): string {
  const parts = relativePath.split('/');
  const last = parts[parts.length - 1];
  return last ?? relativePath;
}

function trimYamlSpace(text: string): string {
  return text.replaceAll(/^[ \t]+|[ \t]+$/g, '');
}

function normalizedValueLine(text: string): string {
  return trimYamlSpace(text).replace(/^[-:][ \t]+/, '');
}

function isCommentOrBlank(line: string): boolean {
  const trimmed = line.replace(/^[ \t]+/, '');
  return trimmed === '' || trimmed.startsWith('#');
}

interface ParsedWorkflow {
  source: string;
  lines: string[];
  lineCounter: LineCounter;
  doc: Document.Parsed;
  root: YAMLMap | null;
}

function parseWorkflow(workflow: string): ParsedWorkflow {
  // YAML 1.2 treats CR and CRLF as line breaks; normalizing first keeps 1:1 line numbers.
  const source = workflow.replaceAll(/\r\n?/g, '\n');
  const lineCounter = new LineCounter();
  const doc = parseDocument(source, {
    lineCounter,
    keepSourceTokens: true,
    uniqueKeys: true,
    strict: true,
    prettyErrors: true,
    merge: false,
  });
  const contents = doc.contents;
  return {
    source,
    lines: source.split('\n'),
    lineCounter,
    doc,
    root: isMap(contents) ? contents : null,
  };
}

function lineOfOffset(parsed: ParsedWorkflow, offset: number): number {
  const bounded = Math.min(Math.max(offset, 0), parsed.source.length);
  return parsed.lineCounter.linePos(bounded).line;
}

function lineOfNode(parsed: ParsedWorkflow, node: unknown): number {
  if (node && typeof node === 'object' && 'range' in node) {
    const range = (node as { range?: [number, number, number] }).range;
    if (range) return lineOfOffset(parsed, range[0]);
  }
  return 1;
}

function sourceOfNode(parsed: ParsedWorkflow, node: unknown): string {
  if (node && typeof node === 'object' && 'range' in node) {
    const range = (node as { range?: [number, number, number] }).range;
    if (range) return parsed.source.slice(range[0], range[1]);
  }
  return '';
}

function rawLine(parsed: ParsedWorkflow, line: number): string {
  return parsed.lines[line - 1] ?? '';
}

function explicitKeyLineOf(parsed: ParsedWorkflow, pair: Pair): number | null {
  const token = pair.srcToken as
    | (NonNullable<Pair['srcToken']> & { explicitKey?: true })
    | undefined;
  if (token?.explicitKey !== true) return null;
  const indicator = token.start.find(
    (item) => item.type === 'explicit-key-ind',
  );
  return indicator
    ? lineOfOffset(parsed, indicator.offset)
    : lineOfNode(parsed, pair.key);
}

function scalarText(node: Scalar): string {
  if (typeof node.value === 'string') return node.value;
  if (
    typeof node.value === 'number' ||
    typeof node.value === 'boolean' ||
    typeof node.value === 'bigint'
  ) {
    return String(node.value);
  }
  return '';
}

function keyTextOf(key: unknown): string | null {
  if (key === null || key === undefined) return '';
  if (isScalar(key)) {
    const text = scalarText(key);
    return key.type === 'BLOCK_LITERAL' || key.type === 'BLOCK_FOLDED'
      ? text.replaceAll(/\n+$/g, '')
      : text;
  }
  return null;
}

function isBlockScalar(node: Scalar): boolean {
  return node.type === 'BLOCK_LITERAL' || node.type === 'BLOCK_FOLDED';
}

function lineNumbersForPattern(
  pattern: RegExp,
  decoded: string,
  raw: string,
  startLine: number,
): number[] {
  if (!pattern.test(decoded)) return [];
  if (!raw.includes('\n')) return [startLine];
  const result: number[] = [];
  const rawLines = raw.split('\n');
  for (const [index, line] of rawLines.entries()) {
    if (pattern.test(line)) result.push(startLine + index);
  }
  return result.length > 0 ? result : [startLine];
}

interface WalkContext {
  kind:
    | 'root'
    | 'on'
    | 'permissions'
    | 'jobs'
    | 'job'
    | 'steps'
    | 'step'
    | 'uses'
    | 'with'
    | 'other';
  jobId: string | null;
  flow: boolean;
}

interface ScanState {
  file: string;
  violations: WorkflowViolation[];
  unparsedLines: Set<number>;
  secretLines: Set<number>;
  pullLines: Set<number>;
  actionPinLines: Set<number>;
}

function addUnparsed(state: ScanState, line: number, detail: string): void {
  if (state.unparsedLines.has(line)) return;
  state.unparsedLines.add(line);
  state.violations.push({
    file: state.file,
    line,
    rule: 'unparsed',
    detail,
  });
}

function addActionPin(state: ScanState, line: number, raw: string): void {
  if (state.actionPinLines.has(line)) return;
  state.actionPinLines.add(line);
  state.violations.push({
    file: state.file,
    line,
    rule: 'action-pin',
    detail: `action is not a 40-hex pin with a version comment: ${trimYamlSpace(raw)}`,
  });
}

function addSecretLine(
  state: ScanState,
  line: number,
  jobId: string | null,
): void {
  if (fileNameOf(state.file) === 'release.yml' && jobId === 'publish') return;
  if (state.secretLines.has(line)) return;
  state.secretLines.add(line);
  state.violations.push({
    file: state.file,
    line,
    rule: 'secret-scope',
    detail: 'secret references are only allowed in the release publish job',
  });
}

function addPullLine(state: ScanState, line: number): void {
  if (state.pullLines.has(line)) return;
  state.pullLines.add(line);
  state.violations.push({
    file: state.file,
    line,
    rule: 'pull-request-target',
    detail: 'pull_request_target is forbidden',
  });
}

function flowViolationDetail(context: WalkContext, line: string): string {
  const trimmed = trimYamlSpace(line);
  if (context.kind === 'on') {
    return `flow-style on mapping is not supported: ${trimmed}`;
  }
  if (context.kind === 'jobs') {
    return 'unparsed jobs declaration (flow style or unexpected indentation)';
  }
  if (context.kind === 'job') {
    return `unparsed job mapping: ${trimmed}`;
  }
  if (
    context.kind === 'steps' ||
    context.kind === 'step' ||
    context.kind === 'uses'
  ) {
    return `unparsed step or action mapping: ${trimmed}`;
  }
  return `flow-style mapping is not supported: ${trimmed}`;
}

function scanBlockScalar(
  parsed: ParsedWorkflow,
  node: Scalar,
  context: WalkContext,
  state: ScanState,
): void {
  const raw = sourceOfNode(parsed, node);
  const segments = raw.split('\n');
  const startLine = lineOfNode(parsed, node);
  for (let index = 1; index < segments.length; index += 1) {
    const segment = segments[index] ?? '';
    const sourceLine = startLine + index;
    if (!isCommentOrBlank(segment)) {
      if (hiddenUsesLine.test(segment)) {
        addUnparsed(
          state,
          sourceLine,
          `action mapping inside a block scalar is not a step: ${trimYamlSpace(segment)}`,
        );
        if (
          blockUsesLine.test(segment) &&
          !/^[ \t]*(?:-[ \t]+)?uses[ \t]*:[ \t]+\.\//.test(segment) &&
          !pinnedUse.test(segment)
        ) {
          addActionPin(state, sourceLine, segment);
        }
        if (
          /^[ \t]*(?:-[ \t]+)?uses[ \t]*:[ \t]+actions\/checkout@/i.test(
            segment,
          )
        ) {
          state.violations.push({
            file: state.file,
            line: sourceLine,
            rule: 'checkout-credentials',
            detail:
              'actions/checkout must be a real step setting persist-credentials: false',
          });
        }
      }
      if (hiddenPermissionsLine.test(segment)) {
        addUnparsed(
          state,
          sourceLine,
          `permission mapping inside a block scalar is not YAML: ${trimYamlSpace(segment)}`,
        );
      }
      if (pullRequestTargetPattern.test(segment)) {
        addPullLine(state, sourceLine);
      }
    }
    if (secretsPattern.test(segment)) {
      addSecretLine(state, sourceLine, context.jobId);
    }
  }
}

function hasUnclosedExpression(text: string): boolean {
  let index = 0;
  while (index < text.length) {
    const open = text.indexOf('${{', index);
    if (open === -1) return false;
    const close = text.indexOf('}}', open + 3);
    if (close === -1) return true;
    index = close + 2;
  }
  return false;
}

function scanScalar(
  parsed: ParsedWorkflow,
  node: Scalar,
  context: WalkContext,
  state: ScanState,
): void {
  if (typeof node.value !== 'string') return;
  if (isBlockScalar(node)) {
    scanBlockScalar(parsed, node, context, state);
    return;
  }
  const decoded = node.value;
  const raw = sourceOfNode(parsed, node);
  const startLine = lineOfNode(parsed, node);
  if (hasUnclosedExpression(decoded)) {
    addUnparsed(
      state,
      startLine,
      `unclosed expression is not supported: ${trimYamlSpace(rawLine(parsed, startLine))}`,
    );
  }
  for (const line of lineNumbersForPattern(
    pullRequestTargetPattern,
    decoded,
    raw,
    startLine,
  )) {
    addPullLine(state, line);
  }
  for (const line of lineNumbersForPattern(
    secretsPattern,
    decoded,
    raw,
    startLine,
  )) {
    addSecretLine(state, line, context.jobId);
  }
}

function pairHasNodeProperty(node: unknown): boolean {
  if (!node || typeof node !== 'object') return false;
  const candidate = node as { anchor?: string; tag?: string };
  return Boolean(candidate.anchor || candidate.tag);
}

function propertyLine(parsed: ParsedWorkflow, node: unknown): number {
  const fallback = lineOfNode(parsed, node);
  if (!node || typeof node !== 'object') return fallback;
  const candidate = node as {
    anchor?: string;
    tag?: string;
    range?: [number, number, number];
  };
  const start = candidate.range?.[0];
  if (start === undefined) return fallback;
  const candidates: number[] = [];
  if (candidate.anchor) {
    const index = parsed.source.lastIndexOf(`&${candidate.anchor}`, start);
    if (index !== -1) candidates.push(index);
  }
  if (candidate.tag) {
    const tags = [candidate.tag];
    if (candidate.tag.startsWith('tag:yaml.org,2002:')) {
      tags.push(`!!${candidate.tag.slice('tag:yaml.org,2002:'.length)}`);
    }
    for (const tag of tags) {
      const index = parsed.source.lastIndexOf(tag, start);
      if (index !== -1) candidates.push(index);
    }
  }
  const index = Math.max(...candidates);
  return candidates.length > 0 ? lineOfOffset(parsed, index) : fallback;
}

function scanUsesPair(
  parsed: ParsedWorkflow,
  pair: Pair,
  state: ScanState,
): void {
  const key = pair.key;
  if (!isScalar(key)) return;
  if (key.type === 'QUOTE_DOUBLE' || key.type === 'QUOTE_SINGLE') return;
  const keyLine = lineOfNode(parsed, key);
  const raw = rawLine(parsed, keyLine);
  const value = pair.value;
  if (!usesKeyLine.test(raw)) {
    const valueLine = value ? lineOfNode(parsed, value) : keyLine;
    const scalarValue = isScalar(value) && !isBlockScalar(value);
    const actionLine = scalarValue ? valueLine : keyLine;
    const actionRaw =
      scalarValue && valueLine !== keyLine ? rawLine(parsed, valueLine) : raw;
    addUnparsed(
      state,
      keyLine,
      `uses must be an inline scalar: ${trimYamlSpace(raw)}`,
    );
    const reference = isScalar(value) ? scalarText(value) : '';
    const local = scalarValue && reference.startsWith('./');
    const pinned =
      scalarValue &&
      pinnedUse.test(
        `uses: ${normalizedValueLine(rawLine(parsed, valueLine))}`,
      );
    if (!local && !pinned) {
      addActionPin(state, actionLine, actionRaw);
    }
    return;
  }
  if (value === null || value === undefined) {
    addUnparsed(
      state,
      keyLine,
      `uses must be an inline scalar: ${trimYamlSpace(raw)}`,
    );
    return;
  }
  if (isAlias(value)) {
    if (blockUsesLine.test(raw)) addActionPin(state, keyLine, raw);
    addUnparsed(
      state,
      keyLine,
      `uses must be an inline scalar: ${trimYamlSpace(raw)}`,
    );
    return;
  }
  if (!isScalar(value)) {
    if (blockUsesLine.test(raw)) addActionPin(state, keyLine, raw);
    addUnparsed(
      state,
      keyLine,
      `uses must be an inline scalar: ${trimYamlSpace(raw)}`,
    );
    return;
  }
  if (isBlockScalar(value)) {
    addActionPin(state, keyLine, raw);
    addUnparsed(
      state,
      keyLine,
      `uses must be an inline scalar: ${trimYamlSpace(raw)}`,
    );
    return;
  }
  if (lineOfNode(parsed, value) !== keyLine) {
    addUnparsed(
      state,
      keyLine,
      `uses must be an inline scalar: ${trimYamlSpace(raw)}`,
    );
    return;
  }
  const reference = scalarText(value);
  if (reference.startsWith('./')) return;
  if (!pinnedUse.test(raw)) {
    addActionPin(state, keyLine, raw);
  }
}

function scanMapNode(
  parsed: ParsedWorkflow,
  node: YAMLMap,
  context: WalkContext,
  state: ScanState,
): void {
  const nodeLine = lineOfNode(parsed, node);
  const line = rawLine(parsed, nodeLine);
  if (pairHasNodeProperty(node)) {
    const property = propertyLine(parsed, node);
    addUnparsed(
      state,
      property,
      `YAML anchor, alias or tag is not supported: ${trimYamlSpace(rawLine(parsed, property))}`,
    );
  }
  const flow = context.flow || node.flow === true;
  if (flow) {
    addUnparsed(state, nodeLine, flowViolationDetail(context, line));
  }

  const seen = new Set<string>();
  for (const pair of node.items) {
    const key = pair.key;
    const keyText = keyTextOf(key);
    const identity = keyText ?? `complex:${sourceOfNode(parsed, key)}`;
    if (seen.has(identity)) {
      const duplicateLine = lineOfNode(parsed, key);
      if (context.kind === 'root' && keyText === 'jobs') {
        addUnparsed(
          state,
          duplicateLine,
          'duplicate top-level jobs declaration',
        );
      } else if (context.kind === 'root' && keyText === 'permissions') {
        addUnparsed(
          state,
          duplicateLine,
          'duplicate top-level permissions block',
        );
        state.violations.push({
          file: state.file,
          line: duplicateLine,
          rule: 'top-level-permissions',
          detail: 'duplicate top-level permissions block',
        });
      } else if (context.kind === 'job' && keyText === 'steps') {
        addUnparsed(
          state,
          duplicateLine,
          `job ${context.jobId ?? ''} has duplicate steps keys`,
        );
      } else if (context.kind === 'job' && keyText === 'permissions') {
        addUnparsed(
          state,
          duplicateLine,
          `job ${context.jobId ?? ''} has duplicate permissions blocks`,
        );
        state.violations.push({
          file: state.file,
          line: duplicateLine,
          rule: 'permission-write',
          detail: `job ${context.jobId ?? ''} has duplicate permissions blocks`,
        });
      } else {
        addUnparsed(
          state,
          duplicateLine,
          `duplicate mapping key: ${keyText ?? 'complex key'}`,
        );
      }
    } else {
      seen.add(identity);
    }

    const explicitKeyLine = explicitKeyLineOf(parsed, pair);
    if (explicitKeyLine !== null) {
      addUnparsed(
        state,
        explicitKeyLine,
        `explicit YAML mapping key is not supported: ${trimYamlSpace(rawLine(parsed, explicitKeyLine))}`,
      );
    }
    const keyLine = lineOfNode(parsed, key);
    const keyRaw = rawLine(parsed, keyLine);
    if (explicitMappingKeyLine.test(keyRaw)) {
      addUnparsed(
        state,
        keyLine,
        `explicit YAML mapping key is not supported: ${trimYamlSpace(keyRaw)}`,
      );
    }
    const valueLine = pair.value ? lineOfNode(parsed, pair.value) : keyLine;
    const valueRaw = rawLine(parsed, valueLine);
    if (explicitMappingKeyLine.test(valueRaw)) {
      addUnparsed(
        state,
        valueLine,
        `explicit YAML mapping key is not supported: ${trimYamlSpace(valueRaw)}`,
      );
    }

    if (keyText === '<<') {
      const mergeLine = lineOfNode(parsed, key);
      addUnparsed(
        state,
        mergeLine,
        `YAML anchor, alias or tag is not supported: ${trimYamlSpace(rawLine(parsed, mergeLine))}`,
      );
    }

    if (
      keyText === 'uses' &&
      isScalar(key) &&
      (key.type === 'QUOTE_DOUBLE' || key.type === 'QUOTE_SINGLE')
    ) {
      const quotedLine = lineOfNode(parsed, key);
      addUnparsed(
        state,
        quotedLine,
        `unparsed step or action mapping: ${trimYamlSpace(rawLine(parsed, quotedLine))}`,
      );
    }

    if (keyText === 'uses' && !flow) {
      scanUsesPair(parsed, pair, state);
    }

    const keyContext: WalkContext = {
      kind: 'other',
      jobId: context.jobId,
      flow,
    };
    walkNode(parsed, key, keyContext, state);

    const valueContext = childContext(context, keyText, flow);
    walkNode(parsed, pair.value, valueContext, state);
  }
}

function childContext(
  context: WalkContext,
  keyText: string | null,
  flow: boolean,
): WalkContext {
  if (context.kind === 'root') {
    if (keyText === 'on') {
      return { kind: 'on', jobId: null, flow };
    }
    if (keyText === 'permissions') {
      return { kind: 'permissions', jobId: null, flow };
    }
    if (keyText === 'jobs') {
      return { kind: 'jobs', jobId: null, flow };
    }
    return { kind: 'other', jobId: null, flow };
  }
  if (context.kind === 'jobs') {
    return { kind: 'job', jobId: keyText, flow };
  }
  if (context.kind === 'job') {
    if (keyText === 'steps') {
      return { kind: 'steps', jobId: context.jobId, flow };
    }
    if (keyText === 'permissions') {
      return { kind: 'permissions', jobId: context.jobId, flow };
    }
    return { kind: 'other', jobId: context.jobId, flow };
  }
  if (context.kind === 'step') {
    if (keyText === 'uses') {
      return { kind: 'uses', jobId: context.jobId, flow };
    }
    if (keyText === 'with') {
      return { kind: 'with', jobId: context.jobId, flow };
    }
    return { kind: 'other', jobId: context.jobId, flow };
  }
  return { kind: 'other', jobId: context.jobId, flow };
}

function scanSequenceNode(
  parsed: ParsedWorkflow,
  node: YAMLSeq,
  context: WalkContext,
  state: ScanState,
): void {
  const nodeLine = lineOfNode(parsed, node);
  const line = rawLine(parsed, nodeLine);
  if (pairHasNodeProperty(node)) {
    const property = propertyLine(parsed, node);
    addUnparsed(
      state,
      property,
      `YAML anchor, alias or tag is not supported: ${trimYamlSpace(rawLine(parsed, property))}`,
    );
  }
  const flow = context.flow || node.flow === true;
  if (node.flow === true) {
    if (context.kind === 'steps') {
      const trimmed = trimYamlSpace(line);
      addUnparsed(
        state,
        nodeLine,
        trimmed.startsWith('[')
          ? `flow-style collection is not supported: ${trimmed}`
          : `unparsed step or action mapping: ${trimmed}`,
      );
    } else {
      const raw = sourceOfNode(parsed, node);
      const endOffset = node.range?.[1] ?? 0;
      const nextNewline = parsed.source.indexOf('\n', endOffset);
      const rest = parsed.source
        .slice(
          endOffset,
          nextNewline === -1 ? parsed.source.length : nextNewline,
        )
        .trim();
      if (
        !simpleFlowSequence.test(raw) ||
        (rest !== '' && !rest.startsWith('#'))
      ) {
        addUnparsed(
          state,
          nodeLine,
          `flow-style sequence is not a simple scalar list: ${trimYamlSpace(line)}`,
        );
      }
    }
  }
  for (const item of node.items) {
    const itemContext: WalkContext = {
      kind: context.kind === 'steps' ? 'step' : 'other',
      jobId: context.jobId,
      flow,
    };
    walkNode(parsed, item, itemContext, state);
  }
}

function walkNode(
  parsed: ParsedWorkflow,
  node: unknown,
  context: WalkContext,
  state: ScanState,
): void {
  if (node === null || node === undefined) return;
  if (isAlias(node)) {
    const line = lineOfNode(parsed, node);
    addUnparsed(
      state,
      line,
      `YAML anchor, alias or tag is not supported: ${trimYamlSpace(rawLine(parsed, line))}`,
    );
    return;
  }
  if (!isScalar(node) && !isMap(node) && !isSeq(node)) return;
  if (isScalar(node)) {
    if (pairHasNodeProperty(node)) {
      const line = propertyLine(parsed, node);
      addUnparsed(
        state,
        line,
        `YAML anchor, alias or tag is not supported: ${trimYamlSpace(rawLine(parsed, line))}`,
      );
    }
    scanScalar(parsed, node, context, state);
    return;
  }
  if (isMap(node)) {
    scanMapNode(parsed, node, context, state);
    return;
  }
  scanSequenceNode(parsed, node, context, state);
}

function buildPermissionBlock(
  parsed: ParsedWorkflow,
  pair: Pair | undefined,
): PermissionBlock | null {
  if (!pair) return null;
  const key = pair.key;
  const headerLine = lineOfNode(parsed, key);
  const entries: PermissionEntry[] = [];
  const malformed: PermissionMalformed[] = [];
  const value = pair.value;
  if (value && isMap(value)) {
    const inline =
      value.flow === true ? trimYamlSpace(sourceOfNode(parsed, value)) : '';
    for (const item of value.items) {
      const entryKey = item.key;
      const entryValue = item.value;
      const keyOk =
        isScalar(entryKey) &&
        (typeof entryKey.value === 'string' ||
          typeof entryKey.value === 'number' ||
          typeof entryKey.value === 'boolean');
      const valueOk =
        isScalar(entryValue) &&
        entryValue.value !== null &&
        (typeof entryValue.value === 'string' ||
          typeof entryValue.value === 'number' ||
          typeof entryValue.value === 'boolean') &&
        !/[ \t]/.test(scalarText(entryValue));
      if (keyOk && valueOk && isScalar(entryKey) && isScalar(entryValue)) {
        entries.push({
          key: scalarText(entryKey),
          value: scalarText(entryValue),
          line: lineOfNode(parsed, entryKey),
        });
      } else {
        const entryLine = lineOfNode(
          parsed,
          isScalar(entryKey) ? entryKey : entryValue,
        );
        malformed.push({
          line: entryLine,
          text: trimYamlSpace(rawLine(parsed, entryLine)),
        });
      }
    }
    return { headerLine, inline, entries, malformed };
  }
  const inline =
    value && typeof value === 'object'
      ? trimYamlSpace(sourceOfNode(parsed, value))
      : '';
  return { headerLine, inline, entries, malformed };
}

function collectWithInputs(stepMap: YAMLMap): {
  persistCredentialsFalse: boolean;
  inputs: Record<string, string>;
} {
  const inputs: Record<string, string> = {};
  let persistCredentialsFalse = false;
  for (const pair of stepMap.items) {
    if (keyTextOf(pair.key) !== 'with') continue;
    const value = pair.value;
    if (!value || !isMap(value) || value.flow === true) continue;
    for (const input of value.items) {
      const keyText = keyTextOf(input.key);
      if (keyText === null) continue;
      if (isScalar(input.value)) {
        inputs[keyText] = scalarText(input.value);
      }
      if (
        keyText === 'persist-credentials' &&
        isScalar(input.value) &&
        input.value.value === false
      ) {
        persistCredentialsFalse = true;
      }
    }
  }
  return { persistCredentialsFalse, inputs };
}

function stepInfoFromMap(parsed: ParsedWorkflow, stepMap: YAMLMap): StepInfo {
  const line = lineOfNode(parsed, stepMap);
  let usesLine: number | null = null;
  let uses: string | null = null;
  let stepIf: string | null = null;
  let stepRun: string | null = null;
  for (const pair of stepMap.items) {
    const key = keyTextOf(pair.key);
    if (key === 'if' && isScalar(pair.value)) {
      stepIf = scalarText(pair.value);
    }
    if (key === 'run') {
      stepRun =
        pair.value !== null && pair.value !== undefined && isScalar(pair.value)
          ? scalarText(pair.value)
          : '';
    }
    if (key !== 'uses' || usesLine !== null) continue;
    usesLine = lineOfNode(parsed, pair.key);
    const value = pair.value;
    if (isScalar(value) && !isBlockScalar(value)) {
      usesLine = lineOfNode(parsed, value);
      const token =
        scalarText(value)
          .trim()
          .split(/[ \t]+/)[0] ?? '';
      if (token !== '' && !token.startsWith('{')) uses = token;
    }
  }
  const { persistCredentialsFalse, inputs } = collectWithInputs(stepMap);
  return {
    line,
    usesLine,
    uses,
    if: stepIf,
    run: stepRun,
    persistCredentialsFalse,
    inputs,
  };
}

function extractSteps(parsed: ParsedWorkflow, jobMap: YAMLMap): StepInfo[] {
  const stepsPair = jobMap.items.find(
    (pair) => keyTextOf(pair.key) === 'steps',
  );
  if (!stepsPair) return [];
  const value = stepsPair.value;
  if (
    !value ||
    !isSeq(value) ||
    value.flow === true ||
    pairHasNodeProperty(value)
  ) {
    return [];
  }
  const steps: StepInfo[] = [];
  for (const item of value.items) {
    if (!isMap(item) || item.flow === true || pairHasNodeProperty(item)) {
      continue;
    }
    steps.push(stepInfoFromMap(parsed, item));
  }
  return steps;
}

interface ExtractedJob {
  job: WorkflowJob;
  map: YAMLMap;
  keyLine: number;
  stepsPair: Pair | undefined;
  permissionPairs: Pair[];
}

function extractJobs(parsed: ParsedWorkflow, state: ScanState): ExtractedJob[] {
  if (!parsed.root) return [];
  const first = parsed.root.items.find(
    (pair) => keyTextOf(pair.key) === 'jobs',
  );
  if (!first) {
    addUnparsed(state, 1, 'missing jobs block');
    return [];
  }
  const jobsKeyLine = lineOfNode(parsed, first.key);
  const jobsValue = first.value;
  if (!jobsValue || !isMap(jobsValue)) {
    addUnparsed(state, jobsKeyLine, 'jobs block declares no parseable jobs');
    return [];
  }
  if (jobsValue.flow === true || jobsValue.items.length === 0) {
    addUnparsed(state, jobsKeyLine, 'jobs block declares no parseable jobs');
    return [];
  }
  const jobs: ExtractedJob[] = [];
  for (const pair of jobsValue.items) {
    const key = pair.key;
    const id = keyTextOf(key);
    const keyLine = lineOfNode(parsed, key);
    if (id === null || id === '') {
      addUnparsed(
        state,
        keyLine,
        `unparsed job mapping: ${trimYamlSpace(rawLine(parsed, keyLine))}`,
      );
      continue;
    }
    const value = pair.value;
    if (!value || !isMap(value) || value.flow === true) {
      const valueLine = value ? lineOfNode(parsed, value) : keyLine;
      addUnparsed(
        state,
        valueLine,
        `unparsed job mapping: ${trimYamlSpace(rawLine(parsed, valueLine))}`,
      );
      continue;
    }
    const permissionsPair = value.items.find(
      (item) => keyTextOf(item.key) === 'permissions',
    );
    const permissionPairs = value.items.filter(
      (item) => keyTextOf(item.key) === 'permissions',
    );
    const stepsPair = value.items.find(
      (item) => keyTextOf(item.key) === 'steps',
    );
    const keyRange = isScalar(key) ? key.range : undefined;
    const keyLineStart =
      parsed.source.lastIndexOf('\n', (keyRange?.[0] ?? 0) - 1) + 1;
    const endRange = value.range;
    const blockEnd = endRange?.[2] ?? endRange?.[1] ?? keyLineStart;
    const block = parsed.source.slice(keyLineStart, blockEnd).trimEnd();
    const keys: string[] = [];
    for (const item of value.items) {
      const keyName = keyTextOf(item.key);
      if (keyName !== null) keys.push(keyName);
    }
    const ifPair = value.items.find((item) => keyTextOf(item.key) === 'if');
    const jobIf =
      ifPair && isScalar(ifPair.value) ? scalarText(ifPair.value) : null;
    const runsOnPair = value.items.find(
      (item) => keyTextOf(item.key) === 'runs-on',
    );
    const runsOn: string[] = [];
    if (runsOnPair) {
      const runsValue = runsOnPair.value;
      if (isScalar(runsValue)) {
        const text = scalarText(runsValue);
        if (text !== '') runsOn.push(text);
      } else if (isSeq(runsValue)) {
        for (const item of runsValue.items) {
          if (isScalar(item)) runsOn.push(scalarText(item));
        }
      }
    }
    const job: WorkflowJob = {
      id,
      startLine: keyLine,
      block,
      permissions: buildPermissionBlock(parsed, permissionsPair),
      steps: extractSteps(parsed, value),
      keys,
      if: jobIf,
      runsOn,
    };
    jobs.push({
      job,
      map: value,
      keyLine,
      stepsPair,
      permissionPairs,
    });
  }
  if (jobs.length === 0) {
    addUnparsed(state, jobsKeyLine, 'jobs block declares no parseable jobs');
  }
  return jobs;
}

function hasPinnedAction(job: WorkflowJob, action: string): boolean {
  return job.steps.some((step) => {
    if (!step.uses) return false;
    const [name, sha, ...rest] = step.uses.split('@');
    return (
      name?.toLowerCase() === action.toLowerCase() &&
      /^[0-9a-f]{40}$/.test(sha ?? '') &&
      rest.length === 0
    );
  });
}

export function isApprovedWrite(
  file: string,
  job: WorkflowJob,
  key: string,
): boolean {
  const name = fileNameOf(file);
  if (key === 'id-token') {
    if (name === 'release.yml' && job.id === 'publish') return true;
    if (
      name === 'release.yml' &&
      job.id === 'attest' &&
      hasPinnedAction(job, 'actions/attest')
    ) {
      return true;
    }
    return (
      name === 'scorecard.yml' && hasPinnedAction(job, 'ossf/scorecard-action')
    );
  }
  if (key === 'attestations') {
    return (
      name === 'release.yml' &&
      job.id === 'attest' &&
      hasPinnedAction(job, 'actions/attest')
    );
  }
  if (key === 'security-events') {
    if (name === 'codeql.yml') {
      return (
        job.id === 'analyze' &&
        hasPinnedAction(job, 'github/codeql-action/analyze')
      );
    }
    if (name === 'scorecard.yml') {
      return hasPinnedAction(job, 'ossf/scorecard-action');
    }
  }
  return false;
}

function jobPermissionBlockOf(
  parsed: ParsedWorkflow,
  job: WorkflowJob,
): PermissionBlock | null {
  if (!parsed.root) return null;
  const jobsPair = parsed.root.items.find(
    (pair) => keyTextOf(pair.key) === 'jobs',
  );
  if (!jobsPair || !isMap(jobsPair.value)) return null;
  for (const pair of jobsPair.value.items) {
    if (keyTextOf(pair.key) !== job.id) continue;
    if (!isMap(pair.value)) return null;
    const permissionPair = pair.value.items.find(
      (item) => keyTextOf(item.key) === 'permissions',
    );
    return buildPermissionBlock(parsed, permissionPair);
  }
  return null;
}

export function parseJobs(workflow: string): WorkflowJob[] {
  const parsed = parseWorkflow(workflow);
  const state: ScanState = {
    file: '',
    violations: [],
    unparsedLines: new Set(),
    secretLines: new Set(),
    pullLines: new Set(),
    actionPinLines: new Set(),
  };
  return extractJobs(parsed, state).map((entry) => entry.job);
}

export function workflowKeys(workflow: string): string[] {
  const parsed = parseWorkflow(workflow);
  if (!parsed.root) return [];
  const keys: string[] = [];
  for (const pair of parsed.root.items) {
    const key = keyTextOf(pair.key);
    if (key !== null) keys.push(key);
  }
  return keys;
}

export function topPermissionBlock(workflow: string): PermissionBlock | null {
  const parsed = parseWorkflow(workflow);
  if (!parsed.root) return null;
  const pairs = parsed.root.items.filter(
    (pair) => keyTextOf(pair.key) === 'permissions',
  );
  if (pairs.length !== 1) return null;
  return buildPermissionBlock(parsed, pairs[0]);
}

export function jobPermissionBlock(
  workflow: string,
  job: WorkflowJob,
): PermissionBlock | null {
  return jobPermissionBlockOf(parseWorkflow(workflow), job);
}

export function permissionMap(
  block: PermissionBlock | null,
): Record<string, string> {
  if (!block) return {};
  return Object.fromEntries(
    block.entries.map((entry) => [entry.key, entry.value]),
  );
}

export function parseTriggers(workflow: string): TriggerInfo[] {
  const parsed = parseWorkflow(workflow);
  if (!parsed.root) return [];
  const onPair = parsed.root.items.find((pair) => keyTextOf(pair.key) === 'on');
  if (!onPair) return [];
  const value = onPair.value;
  if (isScalar(value)) {
    const name = scalarText(value);
    return name ? [{ name, branches: [], crons: [], filterKeys: [] }] : [];
  }
  const triggers: TriggerInfo[] = [];
  if (isSeq(value)) {
    for (const item of value.items) {
      if (isScalar(item)) {
        const name = scalarText(item);
        if (name) {
          triggers.push({ name, branches: [], crons: [], filterKeys: [] });
        }
      }
    }
    return triggers;
  }
  if (!isMap(value)) return [];
  for (const pair of value.items) {
    const name = keyTextOf(pair.key);
    if (name === null || name === '') continue;
    const branches: string[] = [];
    const crons: string[] = [];
    const filterKeys: string[] = [];
    const triggerValue = pair.value;
    if (isMap(triggerValue)) {
      for (const triggerPair of triggerValue.items) {
        const triggerKey = keyTextOf(triggerPair.key);
        if (triggerKey !== null) filterKeys.push(triggerKey);
        if (triggerKey === 'branches') {
          const branchValue = triggerPair.value;
          if (isScalar(branchValue)) {
            const branch = scalarText(branchValue);
            if (branch) branches.push(branch);
          } else if (isSeq(branchValue)) {
            for (const item of branchValue.items) {
              if (isScalar(item)) branches.push(scalarText(item));
            }
          }
        }
        if (triggerKey === 'cron' && isScalar(triggerPair.value)) {
          crons.push(scalarText(triggerPair.value));
        }
      }
    }
    if (name === 'schedule' && isSeq(triggerValue)) {
      for (const item of triggerValue.items) {
        if (!isMap(item)) continue;
        for (const entry of item.items) {
          if (keyTextOf(entry.key) === 'cron' && isScalar(entry.value)) {
            crons.push(scalarText(entry.value));
          }
        }
      }
    }
    triggers.push({ name, branches, crons, filterKeys });
  }
  return triggers;
}

export function parseConcurrency(
  workflow: string,
): { group: string; cancel: string } | null {
  const parsed = parseWorkflow(workflow);
  if (!parsed.root) return null;
  const pair = parsed.root.items.find(
    (item) => keyTextOf(item.key) === 'concurrency',
  );
  if (!pair || pair.value === null) return null;
  if (isScalar(pair.value)) {
    return { group: scalarText(pair.value), cancel: '' };
  }
  if (!isMap(pair.value)) return null;
  let group = '';
  let cancel = '';
  for (const entry of pair.value.items) {
    const key = keyTextOf(entry.key);
    if (key === 'group' && isScalar(entry.value)) {
      group = scalarText(entry.value);
    }
    if (key === 'cancel-in-progress' && isScalar(entry.value)) {
      cancel = scalarText(entry.value);
    }
  }
  return { group, cancel };
}

export function actionUses(workflow: string): string[] {
  const parsed = parseWorkflow(workflow);
  const result: string[] = [];
  const visit = (node: unknown): void => {
    if (isMap(node)) {
      for (const pair of node.items) {
        if (keyTextOf(pair.key) === 'uses') {
          const line = lineOfNode(parsed, pair.key);
          result.push(rawLine(parsed, line));
        }
        visit(pair.value);
      }
      return;
    }
    if (isSeq(node)) {
      for (const item of node.items) visit(item);
    }
  };
  visit(parsed.root);
  return result;
}

export function actionNames(workflow: string): string[] {
  const parsed = parseWorkflow(workflow);
  const names: string[] = [];
  const visit = (node: unknown): void => {
    if (isMap(node)) {
      for (const pair of node.items) {
        if (keyTextOf(pair.key) === 'uses' && isScalar(pair.value)) {
          const reference = scalarText(pair.value);
          if (!reference.startsWith('./')) {
            names.push(reference.split('@')[0] ?? '');
          }
        }
        visit(pair.value);
      }
      return;
    }
    if (isSeq(node)) {
      for (const item of node.items) visit(item);
    }
  };
  visit(parsed.root);
  return names;
}

export function scanWorkflow(
  file: string,
  workflow: string,
): WorkflowViolation[] {
  const parsed = parseWorkflow(workflow);
  const state: ScanState = {
    file,
    violations: [],
    unparsedLines: new Set(),
    secretLines: new Set(),
    pullLines: new Set(),
    actionPinLines: new Set(),
  };

  if (!parsed.root && parsed.doc.errors.length === 0) {
    addUnparsed(state, 1, 'workflow root must be a mapping');
  }

  // Document directives and explicit document markers fail closed.
  const directives = parsed.doc.directives;
  if (directives) {
    const hasTagDirective = Object.keys(directives.tags).some(
      (key) => key !== '!!',
    );
    if (directives.yaml.explicit || hasTagDirective) {
      const directiveLine =
        parsed.lines.findIndex((line) => /^%(?:YAML|TAG|\S+)/.test(line)) + 1;
      const line = directiveLine > 0 ? directiveLine : 1;
      addUnparsed(
        state,
        line,
        `YAML directives are not supported: ${trimYamlSpace(rawLine(parsed, line))}`,
      );
    }
    if (directives.docStart) {
      const markerIndex = parsed.lines.findIndex((line) =>
        /^---(?:[ \t]|$)/.test(line),
      );
      const line = markerIndex === -1 ? 1 : markerIndex + 1;
      addUnparsed(
        state,
        line,
        `multi-document YAML is not supported: ${trimYamlSpace(rawLine(parsed, line)) || '---'}`,
      );
    }
    if (directives.docEnd) {
      let markerIndex = -1;
      for (let index = parsed.lines.length - 1; index >= 0; index -= 1) {
        if (/^\.\.\.(?:[ \t]|$)/.test(parsed.lines[index] ?? '')) {
          markerIndex = index;
          break;
        }
      }
      const line = markerIndex === -1 ? parsed.lines.length : markerIndex + 1;
      addUnparsed(
        state,
        line,
        `multi-document YAML is not supported: ${trimYamlSpace(rawLine(parsed, line)) || '...'}`,
      );
    }
  }

  const jobs = extractJobs(parsed, state);

  if (parsed.root) {
    walkNode(
      parsed,
      parsed.root,
      { kind: 'root', jobId: null, flow: false },
      state,
    );
  }

  for (const error of parsed.doc.errors) {
    if (error.code === 'DUPLICATE_KEY') continue;
    const line =
      error.linePos?.[0]?.line ?? lineOfOffset(parsed, error.pos?.[0] ?? 0);
    if (error.code === 'MULTIPLE_DOCS') {
      addUnparsed(
        state,
        line,
        `multi-document YAML is not supported: ${trimYamlSpace(rawLine(parsed, line)) || '---'}`,
      );
      continue;
    }
    const firstMessage = (error.message.split('\n')[0] ?? '').trim();
    if (/block scalar header/i.test(firstMessage)) {
      addUnparsed(
        state,
        line,
        `unrecognized block scalar header: ${trimYamlSpace(rawLine(parsed, line))}`,
      );
    } else {
      addUnparsed(state, line, `invalid YAML: ${firstMessage}`);
    }
  }
  for (const warning of parsed.doc.warnings) {
    if (warning.code === 'TAG_RESOLVE_FAILED') continue;
    const line =
      warning.linePos?.[0]?.line ?? lineOfOffset(parsed, warning.pos?.[0] ?? 0);
    if (warning.code === 'BAD_DIRECTIVE') {
      addUnparsed(
        state,
        line,
        `YAML directives are not supported: ${trimYamlSpace(rawLine(parsed, line))}`,
      );
    } else {
      const firstMessage = (warning.message.split('\n')[0] ?? '').trim();
      addUnparsed(state, line, `invalid YAML: ${firstMessage}`);
    }
  }

  for (const entry of jobs) {
    const { job, stepsPair } = entry;
    for (const step of job.steps) {
      if (
        step.usesLine !== null &&
        step.uses !== null &&
        /^actions\/checkout@/i.test(step.uses) &&
        !step.persistCredentialsFalse
      ) {
        state.violations.push({
          file,
          line: step.usesLine,
          rule: 'checkout-credentials',
          detail: 'actions/checkout must set persist-credentials: false',
        });
      }
    }

    if (stepsPair) {
      const stepsValue = stepsPair.value;
      const stepsLine = lineOfNode(parsed, stepsPair.key);
      if (
        stepsValue === null ||
        stepsValue === undefined ||
        !isSeq(stepsValue)
      ) {
        addUnparsed(
          state,
          stepsLine,
          `steps must be a block sequence: ${trimYamlSpace(rawLine(parsed, stepsLine))}`,
        );
      } else if (stepsValue.flow === true) {
        addUnparsed(
          state,
          lineOfNode(parsed, stepsValue),
          `unparsed step or action mapping: ${trimYamlSpace(rawLine(parsed, lineOfNode(parsed, stepsValue)))}`,
        );
      } else if (!pairHasNodeProperty(stepsValue)) {
        for (const item of stepsValue.items) {
          if (!isMap(item) && !isAlias(item)) {
            const itemLine = lineOfNode(parsed, item);
            addUnparsed(
              state,
              itemLine,
              `unparsed step mapping: ${trimYamlSpace(rawLine(parsed, itemLine))}`,
            );
          }
        }
      }
    }
  }

  // Top-level permissions validation.
  if (parsed.root) {
    const topPermissionPairs = parsed.root.items.filter(
      (pair) => keyTextOf(pair.key) === 'permissions',
    );
    if (topPermissionPairs.length === 0) {
      state.violations.push({
        file,
        line: 1,
        rule: 'top-level-permissions',
        detail: 'missing top-level permissions: contents: read',
      });
    } else {
      const pair = topPermissionPairs[0];
      const block = buildPermissionBlock(parsed, pair);
      if (block) {
        if (block.inline !== '') {
          state.violations.push({
            file,
            line: block.headerLine,
            rule: 'top-level-permissions',
            detail: `top-level permissions must be the contents: read block, got ${block.inline}`,
          });
        }
        for (const malformed of block.malformed) {
          state.violations.push({
            file,
            line: malformed.line,
            rule: 'top-level-permissions',
            detail: `malformed top-level permission entry: ${malformed.text}`,
          });
        }
        if (block.inline === '') {
          if (block.entries.length !== 1) {
            state.violations.push({
              file,
              line: block.headerLine,
              rule: 'top-level-permissions',
              detail:
                'top-level permissions must declare exactly contents: read',
            });
          }
          for (const entry of block.entries) {
            if (entry.key !== 'contents' || entry.value !== 'read') {
              state.violations.push({
                file,
                line: entry.line,
                rule: 'top-level-permissions',
                detail: `top-level permission must be contents: read only, got ${entry.key}: ${entry.value}`,
              });
            }
          }
        }
      }
    }
  }

  for (const entry of jobs) {
    const { job, map, permissionPairs } = entry;
    for (const permissionPair of permissionPairs) {
      const block = buildPermissionBlock(parsed, permissionPair);
      if (!block) continue;
      if (block.inline !== '') {
        state.violations.push({
          file,
          line: block.headerLine,
          rule: 'permission-write',
          detail: `job ${job.id} has inline permissions "${block.inline}"`,
        });
      }
      for (const malformed of block.malformed) {
        state.violations.push({
          file,
          line: malformed.line,
          rule: 'permission-write',
          detail: `job ${job.id} has malformed permission entry: ${malformed.text}`,
        });
      }
      for (const permission of block.entries) {
        if (!['read', 'write', 'none'].includes(permission.value)) {
          state.violations.push({
            file,
            line: permission.line,
            rule: 'permission-write',
            detail: `job ${job.id} has invalid permission ${permission.key}: ${permission.value}`,
          });
          continue;
        }
        if (permission.value !== 'write') continue;
        if (!isApprovedWrite(file, job, permission.key)) {
          state.violations.push({
            file,
            line: permission.line,
            rule: 'permission-write',
            detail: `unexpected write permission ${permission.key}: write in job ${job.id}`,
          });
        }
      }
    }

    const timeoutValid = map.items.some((pair) => {
      if (keyTextOf(pair.key) !== 'timeout-minutes') return false;
      const value = pair.value;
      return (
        isScalar(value) &&
        typeof value.value === 'number' &&
        Number.isInteger(value.value) &&
        value.value > 0
      );
    });
    if (!timeoutValid) {
      state.violations.push({
        file,
        line: job.startLine,
        rule: 'timeout',
        detail: `job ${job.id} is missing a positive timeout-minutes`,
      });
    }
  }

  let hasConcurrency = false;
  if (parsed.root) {
    hasConcurrency = parsed.root.items.some((pair) => {
      if (keyTextOf(pair.key) !== 'concurrency') return false;
      const value = pair.value;
      if (value === null || value === undefined) return false;
      if (isScalar(value)) return scalarText(value) !== '';
      return true;
    });
  }
  if (!hasConcurrency) {
    state.violations.push({
      file,
      line: 1,
      rule: 'concurrency',
      detail: 'missing top-level concurrency',
    });
  }

  return state.violations;
}
