import {
  LineCounter,
  isAlias,
  isMap,
  isScalar,
  parseDocument,
  type Document,
  type Pair,
  type Scalar,
  type YAMLMap,
} from 'yaml';
import {
  fileNameOf,
  pinnedUse,
  trimYamlSpace,
  type WorkflowViolation,
} from './source.js';

const usesKeyLine = /^[ \t]*(?:-[ \t]+)?uses[ \t]*:/;
const blockUsesLine = /^[ \t]*(?:-[ \t]+)?uses[ \t]*:[ \t]+/;
const hiddenUsesLine = /^[ \t]*(?:-[ \t]+)?["']?uses["']?[ \t]*:/;
const hiddenPermissionsLine = /^[ \t]*(?:-[ \t]+)?["']?permissions["']?[ \t]*:/;
const secretsPattern = /\b(?:secrets|NPM_TOKEN)\b/i;
const pullRequestTargetPattern = /\bpull_request_target\b/;

function normalizedValueLine(text: string): string {
  return trimYamlSpace(text).replace(/^[-:][ \t]+/, '');
}

function isCommentOrBlank(line: string): boolean {
  const trimmed = line.replace(/^[ \t]+/, '');
  return trimmed === '' || trimmed.startsWith('#');
}

export interface ParsedWorkflow {
  source: string;
  lines: string[];
  lineCounter: LineCounter;
  doc: Document.Parsed;
  root: YAMLMap | null;
}

export function parseWorkflow(workflow: string): ParsedWorkflow {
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

export function lineOfOffset(parsed: ParsedWorkflow, offset: number): number {
  const bounded = Math.min(Math.max(offset, 0), parsed.source.length);
  return parsed.lineCounter.linePos(bounded).line;
}

export function lineOfNode(parsed: ParsedWorkflow, node: unknown): number {
  if (node && typeof node === 'object' && 'range' in node) {
    const range = (node as { range?: [number, number, number] }).range;
    if (range) return lineOfOffset(parsed, range[0]);
  }
  return 1;
}

export function sourceOfNode(parsed: ParsedWorkflow, node: unknown): string {
  if (node && typeof node === 'object' && 'range' in node) {
    const range = (node as { range?: [number, number, number] }).range;
    if (range) return parsed.source.slice(range[0], range[1]);
  }
  return '';
}

export function rawLine(parsed: ParsedWorkflow, line: number): string {
  return parsed.lines[line - 1] ?? '';
}

export function explicitKeyLineOf(
  parsed: ParsedWorkflow,
  pair: Pair,
): number | null {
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

export function scalarText(node: Scalar): string {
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

export function keyTextOf(key: unknown): string | null {
  if (key === null || key === undefined) return '';
  if (isScalar(key)) {
    const text = scalarText(key);
    return key.type === 'BLOCK_LITERAL' || key.type === 'BLOCK_FOLDED'
      ? text.replaceAll(/\n+$/g, '')
      : text;
  }
  return null;
}

export function isBlockScalar(node: Scalar): boolean {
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

export interface WalkContext {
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

export interface ScanState {
  file: string;
  violations: WorkflowViolation[];
  unparsedLines: Set<number>;
  secretLines: Set<number>;
  pullLines: Set<number>;
  actionPinLines: Set<number>;
}

export function addUnparsed(
  state: ScanState,
  line: number,
  detail: string,
): void {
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

export function flowViolationDetail(
  context: WalkContext,
  line: string,
): string {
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

export function scanScalar(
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

export function pairHasNodeProperty(node: unknown): boolean {
  if (!node || typeof node !== 'object') return false;
  const candidate = node as { anchor?: string; tag?: string };
  return Boolean(candidate.anchor || candidate.tag);
}

export function propertyLine(parsed: ParsedWorkflow, node: unknown): number {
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

export function scanUsesPair(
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
