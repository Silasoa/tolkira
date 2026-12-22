import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
const workflowsDir = path.join(repoRoot, '.github', 'workflows');

function readText(relativePath: string): string {
  return readFileSync(path.join(repoRoot, relativePath), 'utf8');
}

function splitLines(text: string): string[] {
  return text.split(/\r\n|\r|\n/);
}

interface WorkflowSource {
  name: string;
  relativePath: string;
  text: string;
}

function workflowSources(): WorkflowSource[] {
  return readdirSync(workflowsDir)
    .filter((name) => /\.ya?ml$/.test(name))
    .sort()
    .map((name) => {
      const relativePath = `.github/workflows/${name}`;
      return { name, relativePath, text: readText(relativePath) };
    });
}

function requireWorkflow(name: string): string {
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

const ci = readText('.github/workflows/ci.yml');
const release = readText('.github/workflows/release.yml');
const dependabot = readText('.github/dependabot.yml');

const pinnedUse =
  /^[ \t]*(?:-[ \t]+)?uses[ \t]*:[ \t]+[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+(?:\/[A-Za-z0-9_.-]+)*@[0-9a-f]{40}[ \t]+#[ \t]+v\d+\.\d+\.\d+[ \t]*$/;

function actionUses(workflow: string): string[] {
  return splitLines(workflow)
    .filter((line) => /^\s*(?:-\s*)?uses\s*:\s+/.test(line))
    .filter((line) => !/^\s*(?:-\s*)?uses\s*:\s+\.\//.test(line));
}

function isPinnedUse(line: string): boolean {
  return pinnedUse.test(line);
}

// Slice a job from its two-space `name:` line to the next job declaration.
function jobBlock(workflow: string, name: string): string {
  const lines = splitLines(workflow);
  const start = lines.findIndex((line) => line === `  ${name}:`);
  if (start === -1) return '';
  let end = lines.length;
  for (let index = start + 1; index < lines.length; index += 1) {
    if (/^ {2}[A-Za-z0-9_-]+:\s*$/.test(lines[index] ?? '')) {
      end = index;
      break;
    }
  }
  return lines.slice(start, end).join('\n');
}

// Slice a step from the line that carries the marker to the next `- ` step.
function stepBlocks(workflow: string, marker: string): string[] {
  const lines = splitLines(workflow);
  return lines.flatMap((line, start) => {
    if (!line.includes(marker)) return [];
    let end = lines.length;
    for (let index = start + 1; index < lines.length; index += 1) {
      if (/^\s*-\s/.test(lines[index] ?? '')) {
        end = index;
        break;
      }
    }
    return [lines.slice(start, end).join('\n')];
  });
}

// Slice a full step: from its `- ` line to the next one, so a key above the
// marker line is part of the block.
function stepAround(workflow: string, marker: string): string[] {
  const lines = splitLines(workflow);
  return lines.flatMap((line, index) => {
    if (!line.includes(marker)) return [];
    let start = index;
    while (start > 0 && !/^\s*-\s/.test(lines[start] ?? '')) start -= 1;
    let end = index + 1;
    while (end < lines.length && !/^\s*-\s/.test(lines[end] ?? '')) end += 1;
    return [lines.slice(start, end).join('\n')];
  });
}

interface WorkflowJob {
  id: string;
  startIndex: number;
  endIndex: number;
  startLine: number;
  propertyIndent: number;
  block: string;
}

interface JobParseProblem {
  line: number;
  detail: string;
}

const jobKeyPattern =
  /^([ \t]*)(?:'([^']+)'|"([^"]+)"|([A-Za-z0-9_-]+)):(?:[ \t]+#.*)?[ \t]*$/;

function parseJobsDetailed(workflow: string): {
  jobs: WorkflowJob[];
  problems: JobParseProblem[];
} {
  const lines = splitLines(workflow);
  const scalarMask = blockScalarMask(lines);
  const problems: JobParseProblem[] = [];
  const jobsLine = lines.findIndex((line) =>
    /^jobs:(?:[ \t]+#.*)?[ \t]*$/.test(line),
  );
  if (jobsLine === -1) {
    const anyJobsLine = lines.findIndex(
      (line) => !isCommentOrBlank(line) && /^[ \t]*jobs[ \t]*:/.test(line),
    );
    problems.push({
      line: anyJobsLine === -1 ? 1 : anyJobsLine + 1,
      detail:
        anyJobsLine === -1
          ? 'missing jobs block'
          : 'unparsed jobs declaration (flow style or unexpected indentation)',
    });
    return { jobs: [], problems };
  }
  let jobsEnd = lines.length;
  for (let index = jobsLine + 1; index < lines.length; index += 1) {
    const line = lines[index] ?? '';
    if (!isCommentOrBlank(line) && !scalarMask[index] && indentOf(line) === 0) {
      jobsEnd = index;
      break;
    }
  }
  for (let index = jobsLine + 1; index < lines.length; index += 1) {
    const line = lines[index] ?? '';
    if (isCommentOrBlank(line) || scalarMask[index] || indentOf(line) !== 0) {
      continue;
    }
    const key = mappingKeyOf(line);
    if (key?.key === 'jobs') {
      problems.push({
        line: index + 1,
        detail: 'duplicate top-level jobs declaration',
      });
    }
  }
  let jobIndent: number | null = null;
  const starts: { index: number; id: string; indent: number }[] = [];
  for (let index = jobsLine + 1; index < jobsEnd; index += 1) {
    const line = lines[index] ?? '';
    if (isCommentOrBlank(line) || scalarMask[index]) continue;
    const indent = indentOf(line);
    if (jobIndent === null) jobIndent = indent;
    if (indent < jobIndent) {
      problems.push({
        line: index + 1,
        detail: `unexpected indentation in jobs block: ${yamlTrim(line)}`,
      });
      continue;
    }
    if (indent > jobIndent) continue;
    const match = jobKeyPattern.exec(line);
    if (!match) {
      problems.push({
        line: index + 1,
        detail: `unparsed job mapping: ${yamlTrim(line)}`,
      });
      continue;
    }
    starts.push({
      index,
      id: match[2] ?? match[3] ?? match[4] ?? '',
      indent,
    });
  }
  if (starts.length === 0) {
    problems.push({
      line: jobsLine + 1,
      detail: 'jobs block declares no parseable jobs',
    });
  }
  const jobs = starts.map((start, position) => {
    const next = starts[position + 1];
    const end = next === undefined ? jobsEnd : next.index;
    let propertyIndent = start.indent + 2;
    for (let index = start.index + 1; index < end; index += 1) {
      const line = lines[index] ?? '';
      if (isCommentOrBlank(line) || scalarMask[index]) continue;
      propertyIndent = indentOf(line);
      break;
    }
    return {
      id: start.id,
      startIndex: start.index,
      endIndex: end,
      startLine: start.index + 1,
      propertyIndent,
      block: lines.slice(start.index, end).join('\n'),
    };
  });
  return { jobs, problems };
}

function parseJobs(workflow: string): WorkflowJob[] {
  return parseJobsDetailed(workflow).jobs;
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

interface PermissionBlock {
  headerLine: number;
  inline: string;
  entries: PermissionEntry[];
  malformed: PermissionMalformed[];
}

function isYamlSpace(char: string | undefined): boolean {
  return char === ' ' || char === '\t';
}

function yamlTrimStart(text: string): string {
  return text.replace(/^[ \t]+/, '');
}

function yamlTrim(text: string): string {
  return text.replaceAll(/^[ \t]+|[ \t]+$/g, '');
}

function indentOf(line: string): number {
  let index = 0;
  while (index < line.length && isYamlSpace(line[index])) index += 1;
  return index;
}

function spaceIndentOf(line: string): number {
  let index = 0;
  while (index < line.length && line[index] === ' ') index += 1;
  return index;
}

function isCommentOrBlank(line: string): boolean {
  const trimmed = yamlTrimStart(line);
  return trimmed === '' || trimmed.startsWith('#');
}

type QuoteKind = 'single' | 'double';

interface YamlLexState {
  quote: QuoteKind | null;
  expressionOpen: boolean;
}

interface YamlLineLex {
  code: string;
  continuation: boolean;
  escapedDoubleQuoted: boolean;
  unclosedQuote: boolean;
  unclosedExpression: boolean;
}

function scanExpressions(
  code: string,
  openAtStart: boolean,
): { openAtEnd: boolean; unclosed: boolean } {
  let open = openAtStart;
  let index = 0;
  while (index < code.length) {
    if (open) {
      const close = code.indexOf('}}', index);
      if (close === -1) return { openAtEnd: true, unclosed: false };
      open = false;
      index = close + 2;
      continue;
    }
    const start = code.indexOf('${{', index);
    if (start === -1) return { openAtEnd: false, unclosed: false };
    const close = code.indexOf('}}', start + 3);
    if (close === -1) return { openAtEnd: true, unclosed: true };
    index = close + 2;
  }
  return { openAtEnd: open, unclosed: false };
}

function isYamlFlowIndicatorStart(char: string | undefined): boolean {
  return char === '"' || char === "'" || char === '[' || char === '{';
}

// Flow mappings also accept JSON-style colons before node properties.
function isYamlFlowColonStart(char: string | undefined): boolean {
  return (
    isYamlFlowIndicatorStart(char) ||
    char === '&' ||
    char === '*' ||
    char === '!'
  );
}

// In block plain scalars a colon only separates a key from its value when
// followed by whitespace or end of line; flow context allows JSON-style colons.
function isYamlColonSeparator(
  code: string,
  index: number,
  inFlow: boolean,
  inPlain: boolean,
): boolean {
  const next = code[index + 1];
  if (next === undefined || isYamlSpace(next)) return true;
  if (inFlow) return isYamlFlowColonStart(next);
  if (inPlain) return false;
  return isYamlFlowIndicatorStart(next);
}

// Track YAML quote and ${{ expression state across lines. Quotes only open at
// scalar-start boundaries so apostrophes and quotes inside plain scalars stay
// literal. Multiline quotes/expressions are carried for scanning and rejected
// fail-closed by the caller.
function scanYamlLine(
  line: string,
  state: YamlLexState,
): { lex: YamlLineLex; next: YamlLexState } {
  const startedInQuote = state.quote !== null;
  const startedInExpression = state.expressionOpen;
  const continuation = startedInQuote || startedInExpression;
  // Plain continuation of an unclosed expression is raw content, not YAML comments.
  const rawContinuation = startedInExpression && !startedInQuote;
  let quote = state.quote;
  let atScalarStart = !continuation;
  let inPlain = false;
  let flowDepth = 0;
  let openedQuoteOnLine = false;
  let escapedDoubleQuoted = false;
  let codeEnd = line.length;
  let index = 0;
  while (index < line.length) {
    const char = line[index] ?? '';
    if (quote === 'single') {
      if (char === "'") {
        if (line[index + 1] === "'") {
          index += 2;
          continue;
        }
        quote = null;
        atScalarStart = false;
        inPlain = false;
      }
      index += 1;
      continue;
    }
    if (quote === 'double') {
      if (char === '\\') {
        escapedDoubleQuoted = true;
        index += 2;
        continue;
      }
      if (char === '"') {
        quote = null;
        atScalarStart = false;
        inPlain = false;
      }
      index += 1;
      continue;
    }
    if (
      !rawContinuation &&
      char === '#' &&
      (index === 0 || isYamlSpace(line[index - 1]))
    ) {
      codeEnd = index;
      break;
    }
    if (atScalarStart) {
      if (isYamlSpace(char)) {
        index += 1;
        continue;
      }
      if (
        char === '-' &&
        (index + 1 === line.length || isYamlSpace(line[index + 1]))
      ) {
        index += 1;
        continue;
      }
      if (char === "'" || char === '"') {
        quote = char === "'" ? 'single' : 'double';
        openedQuoteOnLine = true;
        index += 1;
        continue;
      }
      if (char === '&' || char === '*' || char === '!') {
        // Node-property prefixes are rejected fail-closed and skipped here so a
        // following quoted scalar is still scanned for escapes and # content.
        index += 1;
        while (
          index < line.length &&
          !isYamlSpace(line[index]) &&
          !/[,[\]{}]/.test(line[index] ?? '')
        ) {
          index += 1;
        }
        continue;
      }
      if (char === '{' || char === '[') {
        flowDepth += 1;
        index += 1;
        continue;
      }
      if (char === '}' || char === ']') {
        if (flowDepth > 0) flowDepth -= 1;
        atScalarStart = false;
        index += 1;
        continue;
      }
      if (char === ',') {
        index += 1;
        continue;
      }
      // A plain scalar starts here and runs until a mapping separator, comment
      // or flow delimiter; braces, brackets, quotes and colons inside it are
      // content, not YAML structure.
      inPlain = true;
      atScalarStart = false;
      index += 1;
      continue;
    }
    if (inPlain) {
      if (flowDepth > 0) {
        if (char === ',') {
          inPlain = false;
          atScalarStart = true;
          index += 1;
          continue;
        }
        if (char === '}' || char === ']') {
          flowDepth -= 1;
          inPlain = false;
          atScalarStart = false;
          index += 1;
          continue;
        }
      }
      if (
        char === ':' &&
        isYamlColonSeparator(line, index, flowDepth > 0, true)
      ) {
        inPlain = false;
        atScalarStart = true;
        index += 1;
        continue;
      }
      index += 1;
      continue;
    }
    if (
      char === ':' &&
      isYamlColonSeparator(line, index, flowDepth > 0, false)
    ) {
      atScalarStart = true;
      index += 1;
      continue;
    }
    if (flowDepth > 0) {
      if (char === ',') {
        atScalarStart = true;
        index += 1;
        continue;
      }
      if (char === '}' || char === ']') {
        flowDepth -= 1;
        index += 1;
        continue;
      }
      if (char === '{' || char === '[') {
        flowDepth += 1;
        atScalarStart = true;
        index += 1;
        continue;
      }
    } else if (char === '{' || char === '[' || char === '}' || char === ']') {
      // Flow indicators after a quoted scalar are not plain content; keep
      // scanning them as flow state so quotes still open.
      if (char === '{' || char === '[') flowDepth += 1;
      atScalarStart = char === '{' || char === '[';
      index += 1;
      continue;
    }
    index += 1;
  }
  const code = line.slice(0, codeEnd);
  const expression = scanExpressions(code, startedInExpression);
  return {
    lex: {
      code,
      continuation,
      escapedDoubleQuoted,
      unclosedQuote: quote !== null && openedQuoteOnLine,
      unclosedExpression: expression.unclosed,
    },
    next: { quote, expressionOpen: expression.openAtEnd },
  };
}

// Strip a YAML comment without touching '#' inside quoted scalars.
function stripYamlComment(line: string): string {
  return scanYamlLine(line, { quote: null, expressionOpen: false }).lex.code;
}

function analyzeYamlLines(
  lines: string[],
  scalarMask: boolean[],
): YamlLineLex[] {
  let state: YamlLexState = { quote: null, expressionOpen: false };
  return lines.map((line, index) => {
    if (scalarMask[index]) {
      return {
        code: line,
        continuation: false,
        escapedDoubleQuoted: false,
        unclosedQuote: false,
        unclosedExpression: false,
      };
    }
    const scanned = scanYamlLine(line, state);
    state = scanned.next;
    return scanned.lex;
  });
}

// Simple canonical flow sequences only (e.g. `[main]`, `[22, 24, 26]`).
const simpleFlowSequenceItemPattern = /^[A-Za-z0-9_.-]+$/;

function isSimpleFlowSequence(inner: string): boolean {
  if (inner === '') return true;
  return inner
    .split(', ')
    .every((item) => simpleFlowSequenceItemPattern.test(item));
}

interface YamlStructureIssues {
  flowMapping: boolean;
  unsupportedFlowSequence: boolean;
  nodeProperty: boolean;
  invalidPlainScalar: boolean;
}

// Fail closed on flow mappings, unsupported flow sequences, node properties and
// mapping separators inside block plain scalars; GitHub expressions and quoted
// scalars are skipped.
function inspectYamlStructure(code: string): YamlStructureIssues {
  const issues: YamlStructureIssues = {
    flowMapping: false,
    unsupportedFlowSequence: false,
    nodeProperty: false,
    invalidPlainScalar: false,
  };
  let quote: QuoteKind | null = null;
  let atScalarStart = true;
  let inPlain = false;
  let plainCanBeKey = false;
  let expectingValue = false;
  let flowDepth = 0;
  let index = 0;
  while (index < code.length) {
    const char = code[index] ?? '';
    if (quote === 'single') {
      if (char === "'") {
        if (code[index + 1] === "'") {
          index += 2;
          continue;
        }
        quote = null;
        atScalarStart = false;
        inPlain = false;
      }
      index += 1;
      continue;
    }
    if (quote === 'double') {
      if (char === '\\') {
        index += 2;
        continue;
      }
      if (char === '"') {
        quote = null;
        atScalarStart = false;
        inPlain = false;
      }
      index += 1;
      continue;
    }
    if (char === '#' && (index === 0 || isYamlSpace(code[index - 1]))) {
      break;
    }
    if (char === '$' && code[index + 1] === '{' && code[index + 2] === '{') {
      const close = code.indexOf('}}', index + 3);
      if (close === -1) break;
      index = close + 2;
      atScalarStart = false;
      inPlain = true;
      plainCanBeKey = false;
      continue;
    }
    if (atScalarStart) {
      if (isYamlSpace(char)) {
        index += 1;
        continue;
      }
      if (
        char === '-' &&
        (index + 1 === code.length || isYamlSpace(code[index + 1]))
      ) {
        index += 1;
        continue;
      }
      if (char === "'" || char === '"') {
        quote = char === "'" ? 'single' : 'double';
        index += 1;
        continue;
      }
      if (char === '&' || char === '*' || char === '!') {
        issues.nodeProperty = true;
        index += 1;
        while (
          index < code.length &&
          !isYamlSpace(code[index]) &&
          !/[,[\]{}]/.test(code[index] ?? '')
        ) {
          index += 1;
        }
        continue;
      }
      if (char === '{') {
        issues.flowMapping = true;
        flowDepth += 1;
        expectingValue = false;
        index += 1;
        continue;
      }
      if (char === '}') {
        issues.flowMapping = true;
        if (flowDepth > 0) flowDepth -= 1;
        atScalarStart = false;
        index += 1;
        continue;
      }
      if (char === '[') {
        const close = code.indexOf(']', index + 1);
        if (close === -1) {
          issues.unsupportedFlowSequence = true;
          atScalarStart = true;
          index += 1;
          continue;
        }
        if (!isSimpleFlowSequence(code.slice(index + 1, close))) {
          issues.unsupportedFlowSequence = true;
        }
        if (yamlTrim(code.slice(close + 1)) !== '') {
          issues.unsupportedFlowSequence = true;
        }
        atScalarStart = false;
        inPlain = false;
        index = close + 1;
        continue;
      }
      if (char === ']') {
        issues.unsupportedFlowSequence = true;
        atScalarStart = false;
        index += 1;
        continue;
      }
      if (char === ',') {
        index += 1;
        continue;
      }
      inPlain = true;
      plainCanBeKey = !expectingValue;
      atScalarStart = false;
      index += 1;
      continue;
    }
    if (inPlain) {
      if (flowDepth > 0) {
        if (char === ',') {
          inPlain = false;
          atScalarStart = true;
          expectingValue = false;
          index += 1;
          continue;
        }
        if (char === '}') {
          issues.flowMapping = true;
          flowDepth -= 1;
          inPlain = false;
          atScalarStart = false;
          index += 1;
          continue;
        }
        if (char === ']') {
          issues.unsupportedFlowSequence = true;
          flowDepth -= 1;
          inPlain = false;
          atScalarStart = false;
          index += 1;
          continue;
        }
      }
      if (
        char === ':' &&
        isYamlColonSeparator(code, index, flowDepth > 0, true)
      ) {
        inPlain = false;
        atScalarStart = true;
        if (!plainCanBeKey) issues.invalidPlainScalar = true;
        expectingValue = true;
        index += 1;
        continue;
      }
      if (flowDepth === 0 && char === ',') {
        // Preserve conservative fail-closed handling for tokens such as
        // `plain, &a value`: a block comma restarts scalar-start checks.
        inPlain = false;
        atScalarStart = true;
        expectingValue = false;
        index += 1;
        continue;
      }
      index += 1;
      continue;
    }
    if (
      char === ':' &&
      isYamlColonSeparator(code, index, flowDepth > 0, false)
    ) {
      atScalarStart = true;
      expectingValue = true;
      index += 1;
      continue;
    }
    if (flowDepth > 0) {
      if (char === ',') {
        atScalarStart = true;
        expectingValue = false;
        index += 1;
        continue;
      }
      if (char === '}') {
        issues.flowMapping = true;
        flowDepth -= 1;
        index += 1;
        continue;
      }
      if (char === ']') {
        issues.unsupportedFlowSequence = true;
        flowDepth -= 1;
        index += 1;
        continue;
      }
      if (char === '{') {
        issues.flowMapping = true;
        flowDepth += 1;
        atScalarStart = true;
        expectingValue = false;
        index += 1;
        continue;
      }
      if (char === '[') {
        issues.unsupportedFlowSequence = true;
        flowDepth += 1;
        atScalarStart = true;
        expectingValue = false;
        index += 1;
        continue;
      }
    } else {
      if (char === '{' || char === '}') {
        issues.flowMapping = true;
        atScalarStart = char === '{';
        index += 1;
        continue;
      }
      if (char === '[') {
        issues.unsupportedFlowSequence = true;
        atScalarStart = true;
        index += 1;
        continue;
      }
      if (char === ']') {
        issues.unsupportedFlowSequence = true;
        atScalarStart = false;
        index += 1;
        continue;
      }
      if (char === ',') {
        atScalarStart = true;
        index += 1;
        continue;
      }
    }
    atScalarStart = false;
    index += 1;
  }
  return issues;
}

const mappingKeyPattern =
  /^([ \t]*)((?:-[ \t]+)*)(?:"([^"]*)"|'([^']*)'|([A-Za-z0-9_-]+|<<))[ \t]*:(.*)$/;

interface MappingKey {
  indent: number;
  key: string;
  rest: string;
}

function mappingKeyOf(line: string): MappingKey | null {
  const match = mappingKeyPattern.exec(line);
  if (!match) return null;
  return {
    indent: (match[1]?.length ?? 0) + (match[2]?.length ?? 0),
    key: match[3] ?? match[4] ?? match[5] ?? '',
    rest: match[6] ?? '',
  };
}

// Fail closed on YAML escapes in double-quoted mapping keys instead of
// decoding them, because decoded keys can alias `uses` or `permissions`.
function quotedMappingKeyHasEscape(line: string): boolean {
  const prefix = /^[ \t]*(?:-[ \t]+)?/.exec(line)?.[0].length ?? 0;
  if (line[prefix] !== '"') return false;
  let escaped = false;
  for (let index = prefix + 1; index < line.length; index += 1) {
    const char = line[index];
    if (char === '\\') {
      escaped = true;
      index += 1;
      continue;
    }
    if (char === '"') {
      return escaped && /^[ \t]*:/.test(line.slice(index + 1));
    }
  }
  return escaped;
}

// Anchors, aliases and tags can alias or hide step/action nodes.
function hasStructuralNodeProperty(line: string): boolean {
  const trimmed = yamlTrimStart(line);
  if (/^[&*!]/.test(trimmed)) return true;
  const valueOf = (text: string): string => yamlTrim(stripYamlComment(text));
  const key = mappingKeyOf(line);
  if (key && /^[&*!]/.test(valueOf(key.rest))) return true;
  const item = /^[ \t]*-[ \t]+(.*)$/.exec(line);
  return item !== null && /^[&*!]/.test(valueOf(item[1] ?? ''));
}

interface BlockScalar {
  keyIndent: number;
  contentIndent: number | null;
}

const yamlNodePropertiesPattern = String.raw`(?:(?:&[^ \t#]+|![^ \t#]+)[ \t]+)*`;
const yamlSequencePrefixPattern = String.raw`(?:-[ \t]+)*`;
const yamlSequenceItemPrefixPattern = String.raw`(?:-[ \t]+)+`;
const blockScalarKeyPattern = String.raw`(?:"(?:[^"\\]|\\.)*"|'(?:[^']|'')*'|(?::(?![ \t\n]|$)|[^ \t#:'"\n,\[\]{}&*!|>%@\x60])(?:(?::(?![ \t\n]|$))|[^:\n])*)`;
const blockScalarIndicatorPattern = String.raw`([|>](?:[+-]\d?|\d[+-]?)?)`;
const blockScalarHeaderPattern = new RegExp(
  String.raw`^([ \t]*)(${yamlSequencePrefixPattern})${blockScalarKeyPattern}[ \t]*:(?=[ \t]|$)[ \t]*${yamlNodePropertiesPattern}${blockScalarIndicatorPattern}[ \t]*$`,
);
const blockScalarItemPattern = new RegExp(
  String.raw`^([ \t]*)(${yamlSequenceItemPrefixPattern})${yamlNodePropertiesPattern}${blockScalarIndicatorPattern}[ \t]*$`,
);
const blockScalarIndicatorOnlyPattern = new RegExp(
  String.raw`^([ \t]*)${yamlNodePropertiesPattern}${blockScalarIndicatorPattern}[ \t]*$`,
);
const emptyValueKeyPattern = new RegExp(
  String.raw`^([ \t]*)(${yamlSequencePrefixPattern})${blockScalarKeyPattern}[ \t]*:(?=[ \t]|$)[ \t]*${yamlNodePropertiesPattern}[ \t]*$`,
);
const emptyValueItemPattern = /^([ \t]*)((?:-[ \t]+)*)-(?:[ \t]*)$/;
const looseBlockScalarHeaderPattern = new RegExp(
  String.raw`^[ \t]*${yamlSequencePrefixPattern}${blockScalarKeyPattern}[ \t]*:(?=[ \t]|$)[ \t]*${yamlNodePropertiesPattern}[|>]`,
);
const looseBlockScalarItemPattern = new RegExp(
  String.raw`^[ \t]*${yamlSequenceItemPrefixPattern}${yamlNodePropertiesPattern}[|>]`,
);
const looseBareIndicatorPattern = new RegExp(
  String.raw`^[ \t]*${yamlNodePropertiesPattern}[|>]`,
);

function blockScalarHeader(line: string): BlockScalar | null {
  const code = stripYamlComment(line);
  const keyed = blockScalarHeaderPattern.exec(code);
  const item = blockScalarItemPattern.exec(code);
  if (!keyed && !item) return null;
  const keyIndent = keyed
    ? spaceIndentOf(keyed[1] ?? '') + (keyed[2]?.length ?? 0)
    : spaceIndentOf(item?.[1] ?? '') + (item?.[2] ?? '').lastIndexOf('-');
  const indicator = (keyed ? keyed[3] : item?.[3]) ?? '';
  const digit = /\d/.exec(indicator)?.[0];
  return {
    keyIndent,
    contentIndent: digit === undefined ? null : keyIndent + Number(digit),
  };
}

function blockScalarIndicatorOnly(
  line: string,
): { indent: number; digit: number | undefined } | null {
  const match = blockScalarIndicatorOnlyPattern.exec(stripYamlComment(line));
  if (!match) return null;
  const indicator = match[2] ?? '';
  const digit = /\d/.exec(indicator)?.[0];
  return {
    indent: spaceIndentOf(match[1] ?? ''),
    digit: digit === undefined ? undefined : Number(digit),
  };
}

// Indentation of a key/item that expects its node on following lines.
function emptyValueNodeIndent(line: string): number | null {
  const code = stripYamlComment(line);
  const keyed = emptyValueKeyPattern.exec(code);
  if (keyed) {
    return spaceIndentOf(keyed[1] ?? '') + (keyed[2]?.length ?? 0);
  }
  const item = emptyValueItemPattern.exec(code);
  return item ? spaceIndentOf(item[1] ?? '') + (item[2]?.length ?? 0) : null;
}

function looksLikeBlockScalarHeader(line: string): boolean {
  const code = stripYamlComment(line);
  return (
    looseBlockScalarHeaderPattern.test(code) ||
    looseBlockScalarItemPattern.test(code) ||
    looseBareIndicatorPattern.test(code)
  );
}

function previousEmptyValueNodeIndent(
  lines: string[],
  scalarMask: boolean[],
  index: number,
): number | null {
  for (let previous = index - 1; previous >= 0; previous -= 1) {
    if (scalarMask[previous]) return null;
    const line = lines[previous] ?? '';
    if (isCommentOrBlank(line)) continue;
    return emptyValueNodeIndent(line);
  }
  return null;
}

// Mark block-scalar bodies so indented script text is never parsed as YAML.
function blockScalarMask(lines: string[]): boolean[] {
  const mask = lines.map(() => false);
  let active: BlockScalar | null = null;
  let pendingKeyIndent: number | null = null;
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index] ?? '';
    if (active) {
      if (/^ *$/.test(line)) {
        mask[index] = true;
        continue;
      }
      const indent = spaceIndentOf(line);
      if (active.contentIndent === null) {
        if (indent <= active.keyIndent) {
          active = null;
        } else {
          active.contentIndent = indent;
          mask[index] = true;
          continue;
        }
      } else if (indent >= active.contentIndent) {
        mask[index] = true;
        continue;
      } else {
        active = null;
      }
    }
    if (isCommentOrBlank(line)) continue;
    const header = blockScalarHeader(line);
    if (header) {
      active = header;
      pendingKeyIndent = null;
      continue;
    }
    const indicator = blockScalarIndicatorOnly(line);
    if (
      indicator !== null &&
      pendingKeyIndent !== null &&
      indicator.indent > pendingKeyIndent
    ) {
      active = {
        keyIndent: pendingKeyIndent,
        contentIndent:
          indicator.digit === undefined
            ? null
            : pendingKeyIndent + indicator.digit,
      };
      pendingKeyIndent = null;
      continue;
    }
    pendingKeyIndent = emptyValueNodeIndent(line);
  }
  return mask;
}

function parseFlowPermissionEntries(
  inline: string,
  line: number,
): Pick<PermissionBlock, 'entries' | 'malformed'> {
  const entries: PermissionEntry[] = [];
  const malformed: PermissionMalformed[] = [];
  if (!inline.startsWith('{') || !inline.endsWith('}')) {
    return { entries, malformed };
  }
  for (const item of inline.slice(1, -1).split(',')) {
    const text = yamlTrim(item);
    if (text === '') continue;
    const match =
      /^(?:"([^"]*)"|'([^']*)'|([A-Za-z0-9_-]+))[ \t]*:[ \t]*([^ \t,}]+)$/.exec(
        text,
      );
    if (match) {
      entries.push({
        key: match[1] ?? match[2] ?? match[3] ?? '',
        value: match[4] ?? '',
        line,
      });
    } else {
      malformed.push({ line, text });
    }
  }
  return { entries, malformed };
}

function parsePermissionBlock(
  lines: string[],
  headerIndex: number,
  scalarMask = blockScalarMask(lines),
): PermissionBlock {
  const header = lines[headerIndex] ?? '';
  const headerKey = mappingKeyOf(header);
  const indent = headerKey?.indent ?? indentOf(header);
  const inline = yamlTrim(stripYamlComment(headerKey?.rest ?? ''));
  const entries: PermissionEntry[] = [];
  const malformed: PermissionMalformed[] = [];
  if (inline.startsWith('{')) {
    const flow = parseFlowPermissionEntries(inline, headerIndex + 1);
    entries.push(...flow.entries);
    malformed.push(...flow.malformed);
  }
  let entryIndent: number | null = null;
  for (let index = headerIndex + 1; index < lines.length; index += 1) {
    const line = lines[index] ?? '';
    if (isCommentOrBlank(line) || scalarMask[index]) continue;
    const childIndent = indentOf(line);
    if (childIndent <= indent) break;
    if (entryIndent === null) entryIndent = childIndent;
    const key = mappingKeyOf(line);
    const value = yamlTrim(stripYamlComment(key?.rest ?? ''));
    if (
      key &&
      key.indent === entryIndent &&
      value !== '' &&
      !/[ \t]/.test(value)
    ) {
      entries.push({
        key: key.key,
        value,
        line: index + 1,
      });
    } else {
      malformed.push({ line: index + 1, text: yamlTrim(line) });
    }
  }
  return { headerLine: headerIndex + 1, inline, entries, malformed };
}

function topPermissionHeaderIndices(
  lines: string[],
  scalarMask: boolean[],
): number[] {
  const headers: number[] = [];
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index] ?? '';
    if (isCommentOrBlank(line) || scalarMask[index]) continue;
    const key = mappingKeyOf(line);
    if (key && key.indent === 0 && key.key === 'permissions') {
      headers.push(index);
    }
  }
  return headers;
}

function topPermissionBlock(workflow: string): PermissionBlock | null {
  const lines = splitLines(workflow);
  const scalarMask = blockScalarMask(lines);
  const headers = topPermissionHeaderIndices(lines, scalarMask);
  const header = headers[0];
  if (headers.length !== 1 || header === undefined) return null;
  return parsePermissionBlock(lines, header, scalarMask);
}

function jobPermissionHeaderIndices(
  lines: string[],
  scalarMask: boolean[],
  job: WorkflowJob,
): number[] {
  const headers: number[] = [];
  for (let index = job.startIndex + 1; index < job.endIndex; index += 1) {
    const line = lines[index] ?? '';
    if (isCommentOrBlank(line) || scalarMask[index]) continue;
    const key = mappingKeyOf(line);
    if (key && key.indent === job.propertyIndent && key.key === 'permissions') {
      headers.push(index);
    }
  }
  return headers;
}

function jobPermissionBlock(
  workflow: string,
  job: WorkflowJob,
): PermissionBlock | null {
  const lines = splitLines(workflow);
  const scalarMask = blockScalarMask(lines);
  const header = jobPermissionHeaderIndices(lines, scalarMask, job)[0];
  if (header === undefined) return null;
  return parsePermissionBlock(lines, header, scalarMask);
}

function jobStepHeaderIndices(
  lines: string[],
  scalarMask: boolean[],
  job: WorkflowJob,
): number[] {
  const headers: number[] = [];
  for (let index = job.startIndex + 1; index < job.endIndex; index += 1) {
    const line = lines[index] ?? '';
    if (isCommentOrBlank(line) || scalarMask[index]) continue;
    const key = mappingKeyOf(line);
    if (key && key.indent === job.propertyIndent && key.key === 'steps') {
      headers.push(index);
    }
  }
  return headers;
}

interface StepInfo {
  start: number;
  end: number;
  usesLine: number | null;
  uses: string | null;
  persistCredentialsFalse: boolean;
}

interface JobStepScope {
  startIndex: number;
  endIndex: number;
  propertyIndent: number;
}

function parseJobSteps(
  lines: string[],
  scalarMask: boolean[],
  scope: JobStepScope,
): StepInfo[] {
  const { startIndex, endIndex, propertyIndent } = scope;
  let stepsIndex = -1;
  for (let index = startIndex + 1; index < endIndex; index += 1) {
    const line = lines[index] ?? '';
    if (isCommentOrBlank(line) || scalarMask[index]) continue;
    const key = mappingKeyOf(line);
    if (key !== null && key.indent === propertyIndent && key.key === 'steps') {
      stepsIndex = index;
      break;
    }
  }
  if (stepsIndex === -1) return [];
  const stepsKey = mappingKeyOf(lines[stepsIndex] ?? '');
  const stepsRest = yamlTrim(stripYamlComment(stepsKey?.rest ?? ''));
  if (stepsRest !== '') return [];
  let stepsEnd = endIndex;
  for (let index = stepsIndex + 1; index < endIndex; index += 1) {
    const line = lines[index] ?? '';
    if (isCommentOrBlank(line) || scalarMask[index]) continue;
    const indent = indentOf(line);
    if (
      indent < propertyIndent ||
      (indent === propertyIndent && !/^[ \t]*-(?:[ \t]+|$)/.test(line))
    ) {
      stepsEnd = index;
      break;
    }
  }
  let stepDashIndent: number | null = null;
  for (let index = stepsIndex + 1; index < stepsEnd; index += 1) {
    const line = lines[index] ?? '';
    if (isCommentOrBlank(line) || scalarMask[index]) continue;
    const match = /^([ \t]*)-(?:[ \t]+|$)/.exec(line);
    stepDashIndent = match ? (match[1] ?? '').length : -1;
    break;
  }
  if (stepDashIndent === null || stepDashIndent < propertyIndent) return [];
  const starts: {
    index: number;
    dashIndent: number;
    bare: boolean;
    keyIndent: number | null;
  }[] = [];
  for (let index = stepsIndex + 1; index < stepsEnd; index += 1) {
    const line = lines[index] ?? '';
    if (scalarMask[index] || isCommentOrBlank(line)) continue;
    const match = /^([ \t]*)-(?:[ \t]+|$)/.exec(line);
    if (!match) continue;
    const dashIndent = (match[1] ?? '').length;
    if (dashIndent !== stepDashIndent) continue;
    const afterDash = yamlTrimStart(line.slice(match[0].length));
    const bare = afterDash === '' || afterDash.startsWith('#');
    starts.push({
      index,
      dashIndent,
      bare,
      keyIndent: bare ? null : match[0].length,
    });
  }
  return starts.map((start, position) => {
    const next = starts[position + 1];
    const end = next === undefined ? stepsEnd : next.index;
    let keyIndent = start.keyIndent;
    if (keyIndent === null) {
      for (let index = start.index + 1; index < end; index += 1) {
        const line = lines[index] ?? '';
        if (isCommentOrBlank(line) || scalarMask[index]) continue;
        const indent = indentOf(line);
        if (indent > start.dashIndent) keyIndent = indent;
        break;
      }
    }
    let usesLine: number | null = null;
    let uses: string | null = null;
    let persistCredentialsFalse = false;
    let withIndent: number | null = null;
    let withEntryIndent: number | null = null;
    if (keyIndent !== null) {
      for (let index = start.index; index < end; index += 1) {
        if (scalarMask[index]) continue;
        const line = lines[index] ?? '';
        if (isCommentOrBlank(line)) continue;
        if (index === start.index && start.bare) continue;
        const key = mappingKeyOf(line);
        if (!key) continue;
        if (key.indent === keyIndent) {
          withIndent = null;
          withEntryIndent = null;
          if (key.key === 'uses') {
            const raw = yamlTrim(stripYamlComment(key.rest));
            const reference =
              raw.split(/[ \t]+/)[0]?.replaceAll(/^['"]|['"]$/g, '') ?? '';
            usesLine = index;
            uses = reference === '' || raw.startsWith('{') ? null : reference;
          } else if (
            key.key === 'with' &&
            yamlTrim(stripYamlComment(key.rest)) === ''
          ) {
            withIndent = key.indent;
            withEntryIndent = null;
          }
        } else if (withIndent !== null && key.indent > withIndent) {
          if (withEntryIndent === null) withEntryIndent = key.indent;
          if (
            key.key === 'persist-credentials' &&
            key.indent === withEntryIndent
          ) {
            const value = yamlTrim(stripYamlComment(key.rest));
            if (value === 'false') persistCredentialsFalse = true;
          }
        }
      }
    }
    return {
      start: start.index,
      end,
      usesLine,
      uses,
      persistCredentialsFalse,
    };
  });
}

function permissionMap(block: PermissionBlock | null): Record<string, string> {
  if (!block) return {};
  return Object.fromEntries(
    block.entries.map((entry) => [entry.key, entry.value]),
  );
}

function parseTriggers(workflow: string): {
  name: string;
  block: string;
}[] {
  const lines = splitLines(workflow);
  const onLine = lines.findIndex((line) =>
    /^on:(?:[ \t]+#.*)?[ \t]*$/.test(line),
  );
  if (onLine === -1) return [];
  let end = lines.length;
  for (let index = onLine + 1; index < lines.length; index += 1) {
    const line = lines[index] ?? '';
    if (/^[^ \t]/.test(line) && !yamlTrimStart(line).startsWith('#')) {
      end = index;
      break;
    }
  }
  const starts: { name: string; index: number }[] = [];
  for (let index = onLine + 1; index < end; index += 1) {
    const match = /^ {2}([A-Za-z0-9_-]+):[ \t]*(?:\{\}[ \t]*)?(?:#.*)?$/.exec(
      lines[index] ?? '',
    );
    if (match) starts.push({ name: match[1] ?? '', index });
  }
  return starts.map((trigger, position) => {
    const next = starts[position + 1];
    const triggerEnd = next === undefined ? end : next.index;
    return {
      name: trigger.name,
      block: lines.slice(trigger.index, triggerEnd).join('\n'),
    };
  });
}

function branchList(triggerBlock: string): string[] {
  const lines = splitLines(triggerBlock);
  for (let index = 0; index < lines.length; index += 1) {
    const match = /^ {4}branches:[ \t]*(.*)$/.exec(lines[index] ?? '');
    if (!match) continue;
    const raw = yamlTrim(stripYamlComment(match[1] ?? ''));
    if (raw.startsWith('[') && raw.endsWith(']')) {
      return raw
        .slice(1, -1)
        .split(',')
        .map((item) => yamlTrim(item).replaceAll(/^['"]|['"]$/g, ''))
        .filter((item) => item !== '');
    }
    if (raw !== '') return [raw.replaceAll(/^['"]|['"]$/g, '')];
    const result: string[] = [];
    for (let child = index + 1; child < lines.length; child += 1) {
      const line = lines[child] ?? '';
      if (isCommentOrBlank(line)) continue;
      if (indentOf(line) <= 4) break;
      const item = /^[ \t]*-[ \t]*(.+?)[ \t]*$/.exec(line);
      if (item) {
        result.push(
          yamlTrim(stripYamlComment(item[1] ?? '')).replaceAll(
            /^['"]|['"]$/g,
            '',
          ),
        );
      }
    }
    return result;
  }
  return [];
}

function cronEntries(triggerBlock: string): string[] {
  return splitLines(triggerBlock).flatMap((line) => {
    const match = /^[ \t]*-[ \t]*cron:[ \t]*(.+?)[ \t]*$/.exec(line);
    if (!match) return [];
    return [
      yamlTrim(stripYamlComment(match[1] ?? '')).replaceAll(/^['"]|['"]$/g, ''),
    ];
  });
}

function stepWithInputs(step: string): Record<string, string> {
  const lines = splitLines(step);
  const withIndex = lines.findIndex((line) => /^[ \t]*with:[ \t]*$/.test(line));
  if (withIndex === -1) return {};
  const withIndent = indentOf(lines[withIndex] ?? '');
  const inputs: Record<string, string> = {};
  for (let index = withIndex + 1; index < lines.length; index += 1) {
    const line = lines[index] ?? '';
    if (isCommentOrBlank(line)) continue;
    if (indentOf(line) <= withIndent) break;
    const match = /^[ \t]*([A-Za-z0-9_-]+):[ \t]*(.*?)[ \t]*$/.exec(line);
    if (!match) continue;
    inputs[match[1] ?? ''] = yamlTrim(
      stripYamlComment(match[2] ?? ''),
    ).replaceAll(/^['"]|['"]$/g, '');
  }
  return inputs;
}

function actionNames(workflow: string): string[] {
  return splitLines(workflow).flatMap((line) => {
    const match = /^[ \t]*(?:-[ \t]+)?uses[ \t]*:[ \t]+([^ \t#]+)/.exec(line);
    if (!match) return [];
    const reference = match[1] ?? '';
    if (reference.startsWith('./')) return [];
    return [reference.split('@')[0] ?? ''];
  });
}

function parseConcurrency(
  workflow: string,
): { group: string; cancel: string } | null {
  const lines = splitLines(workflow);
  for (let index = 0; index < lines.length; index += 1) {
    if (!/^concurrency:(?:[ \t]+#.*)?[ \t]*$/.test(lines[index] ?? '')) {
      continue;
    }
    let group = '';
    let cancel = '';
    for (let child = index + 1; child < lines.length; child += 1) {
      const line = lines[child] ?? '';
      if (isCommentOrBlank(line)) continue;
      if (indentOf(line) <= 0) break;
      const groupMatch = /^[ \t]+group:[ \t]*(.*?)[ \t]*$/.exec(line);
      if (groupMatch) {
        group = yamlTrim(stripYamlComment(groupMatch[1] ?? ''));
      }
      const cancelMatch = /^[ \t]+cancel-in-progress:[ \t]*(.*?)[ \t]*$/.exec(
        line,
      );
      if (cancelMatch) {
        cancel = yamlTrim(stripYamlComment(cancelMatch[1] ?? ''));
      }
    }
    return { group, cancel };
  }
  return null;
}

function stripComments(text: string): string {
  return splitLines(text)
    .map((line) => stripYamlComment(line))
    .join('\n');
}

type WorkflowRule =
  | 'action-pin'
  | 'checkout-credentials'
  | 'top-level-permissions'
  | 'permission-write'
  | 'secret-scope'
  | 'pull-request-target'
  | 'timeout'
  | 'concurrency'
  | 'unparsed';

interface WorkflowViolation {
  file: string;
  line: number;
  rule: WorkflowRule;
  detail: string;
}

function formatViolation(violation: WorkflowViolation): string {
  return `${violation.file}:${violation.line}: [${violation.rule}] ${violation.detail}`;
}

function fileNameOf(relativePath: string): string {
  const parts = relativePath.split('/');
  const last = parts[parts.length - 1];
  return last ?? relativePath;
}

function hasPinnedAction(job: WorkflowJob, action: string): boolean {
  const lines = splitLines(job.block);
  const scalarMask = blockScalarMask(lines);
  return parseJobSteps(lines, scalarMask, {
    startIndex: 0,
    endIndex: lines.length,
    propertyIndent: job.propertyIndent,
  }).some((step) => {
    if (!step.uses) return false;
    const [name, sha, ...rest] = step.uses.split('@');
    return (
      name?.toLowerCase() === action.toLowerCase() &&
      /^[0-9a-f]{40}$/.test(sha ?? '') &&
      rest.length === 0
    );
  });
}

function isApprovedWrite(file: string, job: WorkflowJob, key: string): boolean {
  const name = fileNameOf(file);
  if (key === 'id-token') {
    if (name === 'release.yml' && job.id === 'publish') return true;
    return (
      name === 'scorecard.yml' && hasPinnedAction(job, 'ossf/scorecard-action')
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

function scanWorkflow(file: string, workflow: string): WorkflowViolation[] {
  const violations: WorkflowViolation[] = [];
  const lines = splitLines(workflow);
  const scalarMask = blockScalarMask(lines);
  const lineLex = analyzeYamlLines(lines, scalarMask);
  const { jobs, problems } = parseJobsDetailed(workflow);
  const unparsedLines = new Set<number>();
  for (const problem of problems) {
    unparsedLines.add(problem.line);
    violations.push({
      file,
      line: problem.line,
      rule: 'unparsed',
      detail: problem.detail,
    });
  }
  const addUnparsed = (line: number, detail: string): void => {
    if (unparsedLines.has(line)) return;
    unparsedLines.add(line);
    violations.push({ file, line, rule: 'unparsed', detail });
  };

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index] ?? '';
    const masked = scalarMask[index] ?? false;
    const lexical = lineLex[index];
    const code = masked ? line : (lexical?.code ?? line);
    const continuation = !masked && (lexical?.continuation ?? false);
    const actionable = masked
      ? !isCommentOrBlank(line)
      : continuation || !isCommentOrBlank(line);
    const blockUses =
      !masked && /^[ \t]*(?:-[ \t]+)?uses[ \t]*:[ \t]+/.test(line);
    if (
      !masked &&
      blockUses &&
      !/^[ \t]*(?:-[ \t]+)?uses[ \t]*:[ \t]+\.\//.test(line) &&
      !pinnedUse.test(line)
    ) {
      violations.push({
        file,
        line: index + 1,
        rule: 'action-pin',
        detail: `action is not a 40-hex pin with a version comment: ${yamlTrim(line)}`,
      });
    }

    if (actionable) {
      if (masked) {
        if (/^[ \t]*(?:-[ \t]+)?["']?uses["']?[ \t]*:/.test(line)) {
          addUnparsed(
            index + 1,
            `action mapping inside a block scalar is not a step: ${yamlTrim(line)}`,
          );
          if (
            /^[ \t]*(?:-[ \t]+)?uses[ \t]*:[ \t]+/.test(line) &&
            !/^[ \t]*(?:-[ \t]+)?uses[ \t]*:[ \t]+\.\//.test(line) &&
            !pinnedUse.test(line)
          ) {
            violations.push({
              file,
              line: index + 1,
              rule: 'action-pin',
              detail: `action is not a 40-hex pin with a version comment: ${yamlTrim(line)}`,
            });
          }
          if (
            /^[ \t]*(?:-[ \t]+)?uses[ \t]*:[ \t]+actions\/checkout@/i.test(line)
          ) {
            violations.push({
              file,
              line: index + 1,
              rule: 'checkout-credentials',
              detail:
                'actions/checkout must be a real step setting persist-credentials: false',
            });
          }
        }
        if (/^[ \t]*(?:-[ \t]+)?["']?permissions["']?[ \t]*:/.test(line)) {
          addUnparsed(
            index + 1,
            `permission mapping inside a block scalar is not YAML: ${yamlTrim(line)}`,
          );
        }
      } else {
        if (quotedMappingKeyHasEscape(line)) {
          addUnparsed(
            index + 1,
            `escaped quoted mapping key is not supported: ${yamlTrim(line)}`,
          );
        } else if (lexical?.escapedDoubleQuoted) {
          addUnparsed(
            index + 1,
            `escaped double-quoted scalar is not supported: ${yamlTrim(line)}`,
          );
        }
        if (lexical?.unclosedQuote) {
          addUnparsed(
            index + 1,
            `unterminated quoted scalar is not supported: ${yamlTrim(line)}`,
          );
        }
        if (lexical?.unclosedExpression) {
          addUnparsed(
            index + 1,
            `unclosed expression is not supported: ${yamlTrim(line)}`,
          );
        }
        const flowOn =
          /^[ \t]*(?:-[ \t]+)?(?:"on"|'on'|on)[ \t]*:[ \t]*[[{]/.test(code);
        const flowSteps =
          /^[ \t]*(?:-[ \t]+)?(?:"steps"|'steps'|steps)[ \t]*:[ \t]*[[{]/.test(
            code,
          );
        const flowStep = /^[ \t]*-[ \t]+\{/.test(code);
        const flowUses = /^[ \t]*\{.*\buses\b["']?[ \t]*:/.test(code);
        const flowUsesValue =
          /^[ \t]*(?:-[ \t]+)?["']?uses["']?[ \t]*:[ \t]*[[{]/.test(code);
        const quotedUsesKey = /^[ \t]*(?:-[ \t]+)?["']uses["'][ \t]*:/.test(
          code,
        );
        if (flowOn) {
          addUnparsed(
            index + 1,
            `flow-style on mapping is not supported: ${yamlTrim(line)}`,
          );
        } else if (
          flowSteps ||
          flowStep ||
          flowUses ||
          flowUsesValue ||
          quotedUsesKey
        ) {
          addUnparsed(
            index + 1,
            `unparsed step or action mapping: ${yamlTrim(line)}`,
          );
        }
        if (/^(?:---|\.\.\.)(?:[ \t]|$)/.test(line)) {
          addUnparsed(
            index + 1,
            `multi-document YAML is not supported: ${yamlTrim(line)}`,
          );
        }
        if (/^[ \t]*(?:-[ \t]+)*[?:](?:[ \t]|$)/.test(line)) {
          addUnparsed(
            index + 1,
            `explicit YAML mapping key is not supported: ${yamlTrim(line)}`,
          );
        }
        if (hasStructuralNodeProperty(line)) {
          addUnparsed(
            index + 1,
            `YAML anchor, alias or tag is not supported: ${yamlTrim(line)}`,
          );
        }
        const trimmed = yamlTrimStart(line);
        if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
          addUnparsed(
            index + 1,
            `flow-style collection is not supported: ${yamlTrim(line)}`,
          );
        }
        if (!continuation) {
          const structure = inspectYamlStructure(code);
          if (structure.flowMapping) {
            addUnparsed(
              index + 1,
              `flow-style mapping is not supported: ${yamlTrim(line)}`,
            );
          }
          if (structure.unsupportedFlowSequence) {
            addUnparsed(
              index + 1,
              `flow-style sequence is not a simple scalar list: ${yamlTrim(line)}`,
            );
          }
          if (structure.nodeProperty) {
            addUnparsed(
              index + 1,
              `YAML anchor, alias or tag is not supported: ${yamlTrim(line)}`,
            );
          }
          if (structure.invalidPlainScalar) {
            addUnparsed(
              index + 1,
              `plain scalar contains a mapping separator: ${yamlTrim(line)}`,
            );
          }
          const indicatorOnly = blockScalarIndicatorOnly(line);
          const pendingIndent =
            indicatorOnly === null
              ? null
              : previousEmptyValueNodeIndent(lines, scalarMask, index);
          const recognizedNextLineIndicator =
            indicatorOnly !== null &&
            pendingIndent !== null &&
            indicatorOnly.indent > pendingIndent;
          if (
            !isCommentOrBlank(line) &&
            blockScalarHeader(line) === null &&
            !recognizedNextLineIndicator &&
            looksLikeBlockScalarHeader(line)
          ) {
            addUnparsed(
              index + 1,
              `unrecognized block scalar header: ${yamlTrim(line)}`,
            );
          }
        }
        const key = mappingKeyOf(line);
        if (key) {
          const value = yamlTrim(stripYamlComment(key.rest));
          if (key.key === 'uses' && (value === '' || /^[|>]/.test(value))) {
            addUnparsed(
              index + 1,
              `uses must be an inline scalar: ${yamlTrim(line)}`,
            );
          }
          if (key.key === 'steps' && value !== '') {
            addUnparsed(
              index + 1,
              `steps must be a block sequence: ${yamlTrim(line)}`,
            );
          }
        }
      }
      if (/\bpull_request_target\b/.test(code)) {
        violations.push({
          file,
          line: index + 1,
          rule: 'pull-request-target',
          detail: 'pull_request_target is forbidden',
        });
      }
    }
    if (/\bsecrets\b/i.test(code)) {
      const job = jobs.find(
        (candidate) =>
          index >= candidate.startIndex && index < candidate.endIndex,
      );
      const allowed =
        fileNameOf(file) === 'release.yml' && job?.id === 'publish';
      if (!allowed) {
        violations.push({
          file,
          line: index + 1,
          rule: 'secret-scope',
          detail:
            'secret references are only allowed in the release publish job',
        });
      }
    }
  }

  for (const job of jobs) {
    for (const step of parseJobSteps(lines, scalarMask, {
      startIndex: job.startIndex,
      endIndex: job.endIndex,
      propertyIndent: job.propertyIndent,
    })) {
      if (
        step.usesLine !== null &&
        step.uses !== null &&
        /^actions\/checkout@/i.test(step.uses) &&
        !step.persistCredentialsFalse
      ) {
        violations.push({
          file,
          line: step.usesLine + 1,
          rule: 'checkout-credentials',
          detail: 'actions/checkout must set persist-credentials: false',
        });
      }
    }
  }

  const topHeaders = topPermissionHeaderIndices(lines, scalarMask);
  if (topHeaders.length === 0) {
    violations.push({
      file,
      line: 1,
      rule: 'top-level-permissions',
      detail: 'missing top-level permissions: contents: read',
    });
  }
  for (const [position, headerIndex] of topHeaders.entries()) {
    if (position > 0) {
      addUnparsed(headerIndex + 1, 'duplicate top-level permissions block');
      violations.push({
        file,
        line: headerIndex + 1,
        rule: 'top-level-permissions',
        detail: 'duplicate top-level permissions block',
      });
      continue;
    }
    const block = parsePermissionBlock(lines, headerIndex, scalarMask);
    if (block.inline !== '') {
      violations.push({
        file,
        line: block.headerLine,
        rule: 'top-level-permissions',
        detail: `top-level permissions must be the contents: read block, got ${block.inline}`,
      });
    }
    for (const malformed of block.malformed) {
      violations.push({
        file,
        line: malformed.line,
        rule: 'top-level-permissions',
        detail: `malformed top-level permission entry: ${malformed.text}`,
      });
    }
    if (block.inline === '') {
      if (block.entries.length !== 1) {
        violations.push({
          file,
          line: block.headerLine,
          rule: 'top-level-permissions',
          detail: 'top-level permissions must declare exactly contents: read',
        });
      }
      for (const entry of block.entries) {
        if (entry.key !== 'contents' || entry.value !== 'read') {
          violations.push({
            file,
            line: entry.line,
            rule: 'top-level-permissions',
            detail: `top-level permission must be contents: read only, got ${entry.key}: ${entry.value}`,
          });
        }
      }
    }
  }

  for (const job of jobs) {
    const stepHeaders = jobStepHeaderIndices(lines, scalarMask, job);
    for (const duplicate of stepHeaders.slice(1)) {
      addUnparsed(duplicate + 1, `job ${job.id} has duplicate steps keys`);
    }
    const permissionHeaders = jobPermissionHeaderIndices(
      lines,
      scalarMask,
      job,
    );
    for (const duplicate of permissionHeaders.slice(1)) {
      addUnparsed(
        duplicate + 1,
        `job ${job.id} has duplicate permissions blocks`,
      );
    }
    if (permissionHeaders.length > 1) {
      violations.push({
        file,
        line: (permissionHeaders[1] ?? 0) + 1,
        rule: 'permission-write',
        detail: `job ${job.id} has duplicate permissions blocks`,
      });
    }
    for (const headerIndex of permissionHeaders) {
      const block = parsePermissionBlock(lines, headerIndex, scalarMask);
      if (block.inline !== '') {
        violations.push({
          file,
          line: block.headerLine,
          rule: 'permission-write',
          detail: `job ${job.id} has inline permissions "${block.inline}"`,
        });
      }
      for (const malformed of block.malformed) {
        violations.push({
          file,
          line: malformed.line,
          rule: 'permission-write',
          detail: `job ${job.id} has malformed permission entry: ${malformed.text}`,
        });
      }
      for (const entry of block.entries) {
        if (!['read', 'write', 'none'].includes(entry.value)) {
          violations.push({
            file,
            line: entry.line,
            rule: 'permission-write',
            detail: `job ${job.id} has invalid permission ${entry.key}: ${entry.value}`,
          });
          continue;
        }
        if (entry.value !== 'write') continue;
        if (!isApprovedWrite(file, job, entry.key)) {
          violations.push({
            file,
            line: entry.line,
            rule: 'permission-write',
            detail: `unexpected write permission ${entry.key}: write in job ${job.id}`,
          });
        }
      }
    }

    const jobLines = splitLines(job.block);
    const jobMask = blockScalarMask(jobLines);
    const jobVisible = jobLines
      .filter((_, index) => !jobMask[index])
      .join('\n');
    const timeoutPattern = new RegExp(
      `^ {${job.propertyIndent}}timeout-minutes:[ \\t]*[1-9]\\d*(?:[ \\t]+#.*)?[ \\t]*$`,
      'm',
    );
    if (!timeoutPattern.test(jobVisible)) {
      violations.push({
        file,
        line: job.startLine,
        rule: 'timeout',
        detail: `job ${job.id} is missing a positive timeout-minutes`,
      });
    }
  }

  let hasConcurrency = false;
  for (const line of lines) {
    if (line.startsWith('concurrency:')) {
      hasConcurrency = true;
      break;
    }
  }
  if (!hasConcurrency) {
    violations.push({
      file,
      line: 1,
      rule: 'concurrency',
      detail: 'missing top-level concurrency',
    });
  }

  return violations;
}

describe('action pins', () => {
  it('pins every action to a 40-hex commit with a version comment', () => {
    const sources = workflowSources();
    const uses = sources.flatMap((source) => actionUses(source.text));
    expect(uses.length).toBeGreaterThan(0);
    const violations = sources
      .flatMap((source) => scanWorkflow(source.relativePath, source.text))
      .filter((violation) => violation.rule === 'action-pin')
      .map((violation) => formatViolation(violation));
    expect(violations).toEqual([]);
  });

  it('rejects a mutable major tag and a pin without a comment', () => {
    expect(isPinnedUse('      - uses: actions/checkout@v7')).toBe(false);
    expect(
      isPinnedUse(
        '      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1',
      ),
    ).toBe(false);
    expect(
      isPinnedUse(
        '      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1',
      ),
    ).toBe(true);
  });
});

describe('checkout credentials', () => {
  it('disables persisted credentials on every checkout', () => {
    const sources = workflowSources();
    const checkouts = sources.flatMap((source) => {
      const lines = splitLines(source.text);
      const scalarMask = blockScalarMask(lines);
      return parseJobs(source.text).flatMap((job) =>
        parseJobSteps(lines, scalarMask, {
          startIndex: job.startIndex,
          endIndex: job.endIndex,
          propertyIndent: job.propertyIndent,
        }).filter(
          (step) =>
            step.uses !== null && /^actions\/checkout@/i.test(step.uses),
        ),
      );
    });
    expect(checkouts.length).toBeGreaterThan(0);
    expect(checkouts.filter((step) => !step.persistCredentialsFalse)).toEqual(
      [],
    );
    const violations = sources
      .flatMap((source) => scanWorkflow(source.relativePath, source.text))
      .filter((violation) => violation.rule === 'checkout-credentials')
      .map((violation) => formatViolation(violation));
    expect(violations).toEqual([]);
  });
});

describe('release artifact', () => {
  it('resolves one version in the package job and stages the packed tarball', () => {
    const releasePackage = jobBlock(release, 'package');
    const publish = jobBlock(release, 'publish');
    expect(releasePackage).not.toBe('');
    expect(publish).not.toBe('');
    expect(releasePackage).toContain('TOLKIRA_VERSION');
    expect(releasePackage).toContain(
      `echo "TOLKIRA_VERSION=$(node -p "require('./package.json').version")" >> "$GITHUB_ENV"`,
    );
    expect(publish).toContain('tolkira-$TOLKIRA_VERSION.tgz');
    expect(release).not.toMatch(/npm stage publish \./);
  });

  it('pins npm 12.2.3 in the CI package and release publish jobs', () => {
    const ciPackage = jobBlock(ci, 'package');
    const releasePublish = jobBlock(release, 'publish');
    expect(ciPackage).not.toBe('');
    expect(releasePublish).not.toBe('');
    for (const block of [ciPackage, releasePublish]) {
      expect(block).toMatch(
        /npm\s+(?:install|i)\s+(?:--global|-g)\s+npm@12\.2\.3\b/,
      );
    }
    expect(ci).not.toContain('npm@latest');
    expect(release).not.toContain('npm@latest');
  });

  it('verifies dependency signatures and uploads a CycloneDX SBOM', () => {
    const releasePackage = jobBlock(release, 'package');
    expect(releasePackage).toContain('npm audit signatures');
    expect(releasePackage).toContain('npm sbom --sbom-format cyclonedx');
    expect(releasePackage).toContain('--package-lock-only');
    expect(releasePackage).toContain('tolkira-sbom.cdx.json');
    const uploads = stepBlocks(releasePackage, 'actions/upload-artifact');
    expect(uploads.length).toBeGreaterThan(0);
    const sbom = uploads.find((block) => block.includes('name: tolkira-sbom'));
    expect(sbom, 'sbom upload step').toBeDefined();
    expect(sbom).toContain('path: /tmp/pack/tolkira-sbom.cdx.json');
    expect(sbom).toContain('if-no-files-found: error');

    const publish = jobBlock(release, 'publish');
    expect(publish).not.toContain('npm audit signatures');
    expect(publish).not.toContain('npm sbom');
  });
});

describe('npm token isolation', () => {
  it('maps NPM_TOKEN once and only in the release publish job', () => {
    const workflowDir = path.join(repoRoot, '.github', 'workflows');
    const occurrences = readdirSync(workflowDir)
      .filter((name) => /\.ya?ml$/.test(name))
      .flatMap((name) =>
        readText(path.join('.github', 'workflows', name))
          .split('NPM_TOKEN')
          .slice(1),
      );

    expect(occurrences).toHaveLength(1);
    const publish = jobBlock(release, 'publish');
    expect(publish).toContain('secrets.NPM_TOKEN');
    expect(jobBlock(release, 'package')).not.toContain('NPM_TOKEN');
  });

  it('maps NODE_AUTH_TOKEN once, on the stage step only', () => {
    const workflowDir = path.join(repoRoot, '.github', 'workflows');
    const occurrences = readdirSync(workflowDir)
      .filter((name) => /\.ya?ml$/.test(name))
      .flatMap((name) =>
        readText(path.join('.github', 'workflows', name))
          .split('NODE_AUTH_TOKEN')
          .slice(1),
      );

    expect(occurrences).toHaveLength(1);
    const steps = stepAround(release, 'NODE_AUTH_TOKEN');
    expect(steps).toHaveLength(1);
    expect(steps[0]).toContain('run: npm stage publish');
    expect(steps[0]).toContain('NODE_AUTH_TOKEN: ${{ secrets.NPM_TOKEN }}');
  });
});

describe('workflow lint job', () => {
  it('runs actionlint and zizmor in CI', () => {
    const block = jobBlock(ci, 'workflows');
    expect(block).not.toBe('');
    expect(block).toContain('actionlint_1.7.12_linux_amd64.tar.gz');
    expect(block).toContain(
      '8aca8db96f1b94770f1b0d72b6dddcb1ebb8123cb3712530b08cc387b349a3d8',
    );
    expect(block).toContain('sha256sum -c -');
    expect(block).toContain('zizmor==1.33.1');
    expect(block).toContain('--offline');
    expect(block).toContain('--persona=regular');
  });

  it('prints the shellcheck version before actionlint runs', () => {
    const block = jobBlock(ci, 'workflows');
    const shellcheck = block.indexOf('shellcheck --version');
    const actionlint = block.search(
      /^\s*"?\$RUNNER_TEMP\/actionlint"?(?=\s|$)/m,
    );

    expect(shellcheck, 'shellcheck --version in the workflows job').not.toBe(
      -1,
    );
    expect(actionlint, 'actionlint invocation in the workflows job').not.toBe(
      -1,
    );
    expect(shellcheck, 'shellcheck before actionlint').toBeLessThan(actionlint);
  });
});

describe('quoted versioned tarball path', () => {
  const bareTarballPath =
    /(?:^|\s)\/tmp\/pack\/tolkira-\$TOLKIRA_VERSION\.tgz(?![\w./-])/;

  it('forbids the bare absolute path word in both workflows', () => {
    expect(ci, 'ci.yml').not.toMatch(bareTarballPath);
    expect(release, 'release.yml').not.toMatch(bareTarballPath);
  });

  it('accepts the quoted digest, verify and stage forms', () => {
    const lookalikes = [
      'sha256sum "/tmp/pack/tolkira-$TOLKIRA_VERSION.tgz"',
      'echo "$TOLKIRA_SHA256  tolkira-$TOLKIRA_VERSION.tgz" | sha256sum -c -',
      'npm stage publish "/tmp/pack/tolkira-$TOLKIRA_VERSION.tgz" --provenance --access public',
    ];
    expect(lookalikes.filter((line) => bareTarballPath.test(line))).toEqual([]);
  });

  it('catches the bare path before a separator or a line end', () => {
    const bare = [
      'npm install /tmp/pack/tolkira-$TOLKIRA_VERSION.tgz',
      'npm install /tmp/pack/tolkira-$TOLKIRA_VERSION.tgz; echo done',
      'test -f /tmp/pack/tolkira-$TOLKIRA_VERSION.tgz && echo ok',
      'cat /tmp/pack/tolkira-$TOLKIRA_VERSION.tgz > /dev/null',
    ];
    expect(bare.filter((line) => bareTarballPath.test(line))).toHaveLength(
      bare.length,
    );
  });
});

describe('dependabot', () => {
  it('waits seven days before opening an update for both entries', () => {
    expect(dependabot).toContain('package-ecosystem: npm');
    expect(dependabot).toContain('package-ecosystem: github-actions');
    const entries = dependabot.split(/^ {2}- package-ecosystem:/m).slice(1);
    expect(entries.length).toBeGreaterThan(0);
    for (const entry of entries) {
      expect(entry).toContain('cooldown:');
      expect(entry).toMatch(/default-days:\s*7\b/);
    }
  });
});

describe('release cache', () => {
  it('does not restore a package-manager cache in the release workflow', () => {
    const setups = stepBlocks(release, 'actions/setup-node');
    expect(setups.length).toBeGreaterThan(0);
    for (const block of setups) {
      expect(block).toContain('package-manager-cache: false');
    }
    expect(release).not.toMatch(/cache:\s*npm/);
  });
});

describe('CI pack directory', () => {
  it('hands the package job a stable pack directory', () => {
    const ciPackage = jobBlock(ci, 'package');
    expect(ciPackage).not.toBe('');
    expect(ciPackage).toContain('TOLKIRA_PACK_DIR');
    expect(ciPackage).toContain('/tmp/pack');
  });
});

describe('workflow contract across all workflow files', () => {
  const violationsFor = (rule: WorkflowRule): string[] =>
    workflowSources()
      .flatMap((source) => scanWorkflow(source.relativePath, source.text))
      .filter((violation) => violation.rule === rule)
      .map((violation) => formatViolation(violation));

  it('scans every YAML workflow under .github/workflows', () => {
    const onDisk = readdirSync(workflowsDir)
      .filter((name) => /\.ya?ml$/.test(name))
      .sort();
    const sources = workflowSources();
    expect(sources.map((source) => source.name)).toEqual(onDisk);
    expect(sources.map((source) => source.name)).toEqual([
      'ci.yml',
      'codeql.yml',
      'release.yml',
    ]);
    for (const source of sources) {
      expect(source.text.trim(), source.name).not.toBe('');
    }
  });

  it('keeps top-level permissions at contents read only', () => {
    expect(violationsFor('top-level-permissions')).toEqual([]);
  });

  it('parses every workflow job and action structure', () => {
    expect(violationsFor('unparsed')).toEqual([]);
  });

  it('never uses pull_request_target', () => {
    expect(violationsFor('pull-request-target')).toEqual([]);
  });

  it('allows write permissions only in approved release, CodeQL and Scorecard scopes', () => {
    expect(violationsFor('permission-write')).toEqual([]);
  });

  it('allows secret references only in the release publish job', () => {
    expect(violationsFor('secret-scope')).toEqual([]);
  });

  it('declares concurrency and a positive timeout for every job', () => {
    expect(violationsFor('concurrency')).toEqual([]);
    expect(violationsFor('timeout')).toEqual([]);
  });

  it('grants id-token write only to the release publish job and approved Scorecard jobs', () => {
    const scopes = workflowSources().flatMap((source) =>
      parseJobs(source.text).flatMap((job) => {
        const block = jobPermissionBlock(source.text, job);
        const hasIdToken = block?.entries.some(
          (entry) => entry.key === 'id-token' && entry.value === 'write',
        );
        return hasIdToken
          ? [
              {
                source,
                job,
                scope: `${source.name}#${job.id}`,
              },
            ]
          : [];
      }),
    );
    expect(scopes.map((entry) => entry.scope)).toContain('release.yml#publish');
    for (const { source, job, scope } of scopes) {
      expect(isApprovedWrite(source.relativePath, job, 'id-token'), scope).toBe(
        true,
      );
    }
    expect(violationsFor('permission-write')).toEqual([]);
  });
});

describe('workflow contract scanner', () => {
  const fixtureFile = '.github/workflows/fixture.yml';
  const compliantWorkflow = [
    'name: Fixture',
    '',
    'on:',
    '  pull_request:',
    '',
    'permissions:',
    '  contents: read',
    '',
    'concurrency:',
    '  group: fixture-${{ github.ref }}',
    '  cancel-in-progress: true',
    '',
    'jobs:',
    '  build:',
    '    runs-on: ubuntu-latest',
    '    timeout-minutes: 5',
    '    steps:',
    '      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1',
    '        with:',
    '          persist-credentials: false',
  ].join('\n');

  it('accepts a compliant workflow and reports file/line context for drift', () => {
    expect(scanWorkflow(fixtureFile, compliantWorkflow)).toEqual([]);
    const unpinned = compliantWorkflow.replace(
      'actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1',
      'actions/checkout@v7',
    );
    expect(
      scanWorkflow(fixtureFile, unpinned).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      expect.stringMatching(
        /^\.github\/workflows\/fixture\.yml:\d+: \[action-pin\] /,
      ),
    ]);
    const noComment = compliantWorkflow.replace(' # v7.0.1', '');
    expect(scanWorkflow(fixtureFile, noComment).map((v) => v.rule)).toEqual([
      'action-pin',
    ]);
  });

  it('rejects a checkout without persist-credentials false', () => {
    const replaced = compliantWorkflow.replace(
      '        with:\n          persist-credentials: false',
      '        with:\n          fetch-depth: 1',
    );
    expect(scanWorkflow(fixtureFile, replaced).map((v) => v.rule)).toEqual([
      'checkout-credentials',
    ]);
    const absent = compliantWorkflow.slice(
      0,
      compliantWorkflow.indexOf('\n        with:'),
    );
    expect(scanWorkflow(fixtureFile, absent).map((v) => v.rule)).toEqual([
      'checkout-credentials',
    ]);
  });

  it('rejects write, extra or missing top-level permissions', () => {
    const write = compliantWorkflow.replace(
      'permissions:\n  contents: read',
      'permissions:\n  contents: write',
    );
    expect(scanWorkflow(fixtureFile, write).map((v) => v.rule)).toEqual([
      'top-level-permissions',
    ]);
    const extra = compliantWorkflow.replace(
      '  contents: read\n\nconcurrency:',
      '  contents: read\n  actions: read\n\nconcurrency:',
    );
    expect(scanWorkflow(fixtureFile, extra).map((v) => v.rule)).toEqual([
      'top-level-permissions',
      'top-level-permissions',
    ]);
    const missing = compliantWorkflow.replace(
      'permissions:\n  contents: read\n\n',
      '',
    );
    expect(scanWorkflow(fixtureFile, missing).map((v) => v.rule)).toEqual([
      'top-level-permissions',
    ]);
  });

  it('rejects unexpected job write permissions and approves release publish and Scorecard scopes', () => {
    const jobWrite = compliantWorkflow.replace(
      '    timeout-minutes: 5',
      '    timeout-minutes: 5\n    permissions:\n      contents: write',
    );
    expect(scanWorkflow(fixtureFile, jobWrite).map((v) => v.rule)).toEqual([
      'permission-write',
    ]);
    const idToken = compliantWorkflow.replace(
      '    timeout-minutes: 5',
      '    timeout-minutes: 5\n    permissions:\n      contents: read\n      id-token: write',
    );
    expect(scanWorkflow(fixtureFile, idToken).map((v) => v.rule)).toEqual([
      'permission-write',
    ]);

    const releaseFixture = [
      'name: Release',
      '',
      'on:',
      '  push:',
      '',
      'permissions:',
      '  contents: read',
      '',
      'concurrency:',
      '  group: release-${{ github.ref }}',
      '  cancel-in-progress: false',
      '',
      'jobs:',
      '  publish:',
      '    runs-on: ubuntu-latest',
      '    timeout-minutes: 5',
      '    permissions:',
      '      contents: read',
      '      id-token: write',
      '    steps:',
      '      - run: echo "${{ secrets.NPM_TOKEN }}"',
    ].join('\n');
    expect(
      scanWorkflow('.github/workflows/release.yml', releaseFixture),
    ).toEqual([]);

    const scorecardFixture = [
      'name: Scorecard',
      '',
      'on:',
      '  workflow_dispatch:',
      '',
      'permissions:',
      '  contents: read',
      '',
      'concurrency:',
      '  group: scorecard-${{ github.ref }}',
      '  cancel-in-progress: true',
      '',
      'jobs:',
      '  analysis:',
      '    runs-on: ubuntu-latest',
      '    timeout-minutes: 5',
      '    permissions:',
      '      contents: read',
      '      security-events: write',
      '      id-token: write',
      '    steps:',
      `      - uses: ossf/scorecard-action@${'a'.repeat(40)} # v2.4.0`,
    ].join('\n');
    expect(
      scanWorkflow('.github/workflows/scorecard.yml', scorecardFixture),
    ).toEqual([]);
  });

  it('rejects id-token write outside the approved release publish and Scorecard action shapes', () => {
    const releaseOtherJob = [
      'name: Release',
      '',
      'on:',
      '  push:',
      '',
      'permissions:',
      '  contents: read',
      '',
      'concurrency:',
      '  group: release-${{ github.ref }}',
      '  cancel-in-progress: false',
      '',
      'jobs:',
      '  package:',
      '    runs-on: ubuntu-latest',
      '    timeout-minutes: 5',
      '    permissions:',
      '      contents: read',
      '      id-token: write',
      '    steps:',
      '      - run: echo package',
    ].join('\n');
    expect(
      scanWorkflow('.github/workflows/release.yml', releaseOtherJob).map(
        (violation) => formatViolation(violation),
      ),
    ).toEqual([
      '.github/workflows/release.yml:19: [permission-write] unexpected write permission id-token: write in job package',
    ]);

    const scorecardWithoutAction = [
      'name: Scorecard',
      '',
      'on:',
      '  workflow_dispatch:',
      '',
      'permissions:',
      '  contents: read',
      '',
      'concurrency:',
      '  group: scorecard-${{ github.ref }}',
      '  cancel-in-progress: true',
      '',
      'jobs:',
      '  analysis:',
      '    runs-on: ubuntu-latest',
      '    timeout-minutes: 5',
      '    permissions:',
      '      contents: read',
      '      security-events: write',
      '      id-token: write',
      '    steps:',
      '      # uses: ossf/scorecard-action@aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa # v2.4.0',
      '      - run: echo "ossf/scorecard-action"',
    ].join('\n');
    expect(
      scanWorkflow(
        '.github/workflows/scorecard.yml',
        scorecardWithoutAction,
      ).map((violation) => formatViolation(violation)),
    ).toEqual([
      '.github/workflows/scorecard.yml:19: [permission-write] unexpected write permission security-events: write in job analysis',
      '.github/workflows/scorecard.yml:20: [permission-write] unexpected write permission id-token: write in job analysis',
    ]);
  });

  it('rejects secrets outside the release publish job', () => {
    const leaked = compliantWorkflow.replace(
      '    timeout-minutes: 5',
      '    timeout-minutes: 5\n    env:\n      TOKEN: ${{ secrets.OTHER }}',
    );
    expect(scanWorkflow(fixtureFile, leaked).map((v) => v.rule)).toEqual([
      'secret-scope',
    ]);
  });

  it('rejects a pull_request_target trigger', () => {
    const target = compliantWorkflow.replace(
      '  pull_request:',
      '  pull_request_target:',
    );
    expect(scanWorkflow(fixtureFile, target).map((v) => v.rule)).toEqual([
      'pull-request-target',
    ]);
  });

  it('rejects missing concurrency and missing or zero timeouts', () => {
    const noConcurrency = compliantWorkflow.replace(
      'concurrency:\n  group: fixture-${{ github.ref }}\n  cancel-in-progress: true\n\n',
      '',
    );
    expect(scanWorkflow(fixtureFile, noConcurrency).map((v) => v.rule)).toEqual(
      ['concurrency'],
    );
    const noTimeout = compliantWorkflow.replace('    timeout-minutes: 5\n', '');
    expect(scanWorkflow(fixtureFile, noTimeout).map((v) => v.rule)).toEqual([
      'timeout',
    ]);
    const zeroTimeout = compliantWorkflow.replace(
      '    timeout-minutes: 5',
      '    timeout-minutes: 0',
    );
    expect(scanWorkflow(fixtureFile, zeroTimeout).map((v) => v.rule)).toEqual([
      'timeout',
    ]);
  });

  it('parses quoted job ids and arbitrary child indentation', () => {
    const quoted = compliantWorkflow.replace('  build:', "  'build':");
    expect(scanWorkflow(fixtureFile, quoted)).toEqual([]);
    const quotedNoTimeout = quoted.replace('    timeout-minutes: 5\n', '');
    expect(
      scanWorkflow(fixtureFile, quotedNoTimeout).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:14: [timeout] job build is missing a positive timeout-minutes`,
    ]);

    const lines = compliantWorkflow.split('\n');
    const fourSpace = [
      ...lines.slice(0, 13),
      ...lines.slice(13).map((line) => `  ${line}`),
    ].join('\n');
    expect(scanWorkflow(fixtureFile, fourSpace)).toEqual([]);
    const fourSpaceWrite = fourSpace.replace(
      '      timeout-minutes: 5',
      '      timeout-minutes: 5\n      permissions:\n        contents: write',
    );
    expect(
      scanWorkflow(fixtureFile, fourSpaceWrite).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:18: [permission-write] unexpected write permission contents: write in job build`,
    ]);
  });

  it('fails closed on flow-style steps, flow-style job mappings and missing jobs', () => {
    const flowStep = compliantWorkflow.replace(
      '      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1\n        with:\n          persist-credentials: false',
      '      - { uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1 }',
    );
    expect(flowStep).not.toBe(compliantWorkflow);
    expect(
      scanWorkflow(fixtureFile, flowStep).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      expect.stringMatching(
        /^\.github\/workflows\/fixture\.yml:18: \[unparsed\] unparsed step or action mapping: /,
      ),
    ]);

    const flowJob = [
      'name: Fixture',
      '',
      'on:',
      '  pull_request:',
      '',
      'permissions:',
      '  contents: read',
      '',
      'concurrency:',
      '  group: fixture-${{ github.ref }}',
      '  cancel-in-progress: true',
      '',
      'jobs:',
      '  build: { runs-on: ubuntu-latest, timeout-minutes: 5, steps: [] }',
    ].join('\n');
    expect(
      scanWorkflow(fixtureFile, flowJob).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual(
      expect.arrayContaining([
        `${fixtureFile}:13: [unparsed] jobs block declares no parseable jobs`,
        `${fixtureFile}:14: [unparsed] unparsed job mapping: build: { runs-on: ubuntu-latest, timeout-minutes: 5, steps: [] }`,
      ]),
    );

    const missingJobs = compliantWorkflow.slice(
      0,
      compliantWorkflow.indexOf('\njobs:'),
    );
    expect(
      scanWorkflow(fixtureFile, missingJobs).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([`${fixtureFile}:1: [unparsed] missing jobs block`]);
    const emptyJobs = `${missingJobs}\njobs:\n`;
    expect(
      scanWorkflow(fixtureFile, emptyJobs).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:13: [unparsed] jobs block declares no parseable jobs`,
    ]);
  });

  it('rejects flow-style steps collections and inline flow uses mappings', () => {
    const checkoutStep =
      '      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1\n        with:\n          persist-credentials: false';
    for (const flow of [
      '    steps: [{ uses: evil/action@v1 }]',
      '    steps: [{ uses: actions/checkout@v7, with: { persist-credentials: true } }]',
      '    steps: [{ uses: actions/checkout@v7, with: { persist-credentials: false } }]',
    ]) {
      const flowSteps = compliantWorkflow.replace(
        `    steps:\n${checkoutStep}`,
        flow,
      );
      expect(flowSteps, flow).not.toBe(compliantWorkflow);
      expect(
        scanWorkflow(fixtureFile, flowSteps).map((violation) =>
          formatViolation(violation),
        ),
        flow,
      ).toEqual([
        expect.stringMatching(
          /^\.github\/workflows\/fixture\.yml:17: \[unparsed\] unparsed step or action mapping: .*steps: \[/,
        ),
      ]);
    }

    const quotedUses = compliantWorkflow.replace(
      '      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1',
      '      - "uses": actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1',
    );
    expect(quotedUses).not.toBe(compliantWorkflow);
    expect(
      scanWorkflow(fixtureFile, quotedUses).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      expect.stringMatching(
        /^\.github\/workflows\/fixture\.yml:18: \[unparsed\] unparsed step or action mapping: .*"uses": actions\/checkout@/,
      ),
    ]);

    const flowUses = compliantWorkflow.replace(
      checkoutStep,
      '      { uses: evil/action@v1 }',
    );
    expect(flowUses).not.toBe(compliantWorkflow);
    expect(
      scanWorkflow(fixtureFile, flowUses).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      expect.stringMatching(
        /^\.github\/workflows\/fixture\.yml:18: \[unparsed\] unparsed step or action mapping: .*\{ uses: evil\/action@v1 \}/,
      ),
    ]);

    const flowUsesValue = compliantWorkflow.replace(
      '      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1',
      '      - uses: { evil/action@v1 }',
    );
    expect(flowUsesValue).not.toBe(compliantWorkflow);
    expect(
      scanWorkflow(fixtureFile, flowUsesValue).map(
        (violation) => violation.rule,
      ),
    ).toEqual(['action-pin', 'unparsed']);
  });

  it('rejects quoted or spaced permissions headers at job and top level', () => {
    const headers = ['"permissions":', "'permissions':", 'permissions :'];
    for (const header of headers) {
      const jobWrite = compliantWorkflow.replace(
        '    timeout-minutes: 5',
        `    timeout-minutes: 5\n    ${header}\n      contents: write`,
      );
      expect(jobWrite, header).not.toBe(compliantWorkflow);
      expect(
        scanWorkflow(fixtureFile, jobWrite).map((violation) =>
          formatViolation(violation),
        ),
        header,
      ).toEqual([
        `${fixtureFile}:18: [permission-write] unexpected write permission contents: write in job build`,
      ]);

      const idTokenWrite = compliantWorkflow.replace(
        '    timeout-minutes: 5',
        `    timeout-minutes: 5\n    ${header}\n      contents: read\n      id-token: write`,
      );
      expect(
        scanWorkflow(fixtureFile, idTokenWrite).map((violation) =>
          formatViolation(violation),
        ),
        header,
      ).toEqual([
        `${fixtureFile}:19: [permission-write] unexpected write permission id-token: write in job build`,
      ]);

      const flowWrite = compliantWorkflow.replace(
        '    timeout-minutes: 5',
        `    timeout-minutes: 5\n    ${header} { contents: write, id-token: write }`,
      );
      const flowViolations = scanWorkflow(fixtureFile, flowWrite);
      expect(
        flowViolations.map((violation) => violation.rule),
        header,
      ).toEqual([
        'unparsed',
        'permission-write',
        'permission-write',
        'permission-write',
      ]);
      expect(
        flowViolations.map((violation) => violation.line),
        header,
      ).toEqual([17, 17, 17, 17]);
      expect(
        flowViolations.map((violation) => violation.detail),
        header,
      ).toEqual([
        `flow-style mapping is not supported: ${header} { contents: write, id-token: write }`,
        `job build has inline permissions "{ contents: write, id-token: write }"`,
        'unexpected write permission contents: write in job build',
        'unexpected write permission id-token: write in job build',
      ]);

      const topWrite = compliantWorkflow.replace(
        'permissions:\n  contents: read',
        `${header}\n  contents: write`,
      );
      expect(
        scanWorkflow(fixtureFile, topWrite).map((violation) =>
          formatViolation(violation),
        ),
        header,
      ).toEqual([
        `${fixtureFile}:7: [top-level-permissions] top-level permission must be contents: read only, got contents: write`,
      ]);

      const topRead = compliantWorkflow.replace(
        'permissions:\n  contents: read',
        `${header}\n  contents: read`,
      );
      expect(scanWorkflow(fixtureFile, topRead), header).toEqual([]);
    }

    const topFlow = compliantWorkflow.replace(
      'permissions:\n  contents: read',
      '"permissions": { contents: read }',
    );
    expect(
      scanWorkflow(fixtureFile, topFlow).map((violation) => violation.rule),
    ).toEqual(['unparsed', 'top-level-permissions']);
  });

  it('rejects fake pinned actions and checkout text hidden in run block scalars', () => {
    const styles = ['|', '|-', '|+', '>', '>-', '>+'];
    const scorecardWithRun = (style: string): string =>
      [
        'name: Scorecard',
        '',
        'on:',
        '  workflow_dispatch:',
        '',
        'permissions:',
        '  contents: read',
        '',
        'concurrency:',
        '  group: scorecard-${{ github.ref }}',
        '  cancel-in-progress: true',
        '',
        'jobs:',
        '  analysis:',
        '    runs-on: ubuntu-latest',
        '    timeout-minutes: 5',
        '    permissions:',
        '      contents: read',
        '      security-events: write',
        '      id-token: write',
        '    steps:',
        `      - run: ${style}`,
        `          uses: ossf/scorecard-action@${'a'.repeat(40)} # v2.4.0`,
      ].join('\n');
    for (const style of styles) {
      expect(
        scanWorkflow(
          '.github/workflows/scorecard.yml',
          scorecardWithRun(style),
        ).map((violation) => formatViolation(violation)),
        style,
      ).toEqual([
        `.github/workflows/scorecard.yml:23: [unparsed] action mapping inside a block scalar is not a step: uses: ossf/scorecard-action@${'a'.repeat(40)} # v2.4.0`,
        '.github/workflows/scorecard.yml:19: [permission-write] unexpected write permission security-events: write in job analysis',
        '.github/workflows/scorecard.yml:20: [permission-write] unexpected write permission id-token: write in job analysis',
      ]);
    }

    const checkoutStep =
      '      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1\n        with:\n          persist-credentials: false';
    const runBlockCheckout = (style: string, usesLine: string): string =>
      compliantWorkflow.replace(
        checkoutStep,
        `      - run: ${style}\n          ${usesLine}\n          persist-credentials: false`,
      );
    for (const style of styles) {
      const unpinned = runBlockCheckout(style, 'uses: actions/checkout@v7');
      expect(unpinned, style).not.toBe(compliantWorkflow);
      expect(
        scanWorkflow(fixtureFile, unpinned).map((violation) => violation.rule),
        style,
      ).toEqual(['unparsed', 'action-pin', 'checkout-credentials']);

      const pinned = runBlockCheckout(
        style,
        'uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1',
      );
      expect(
        scanWorkflow(fixtureFile, pinned).map((violation) => violation.rule),
        style,
      ).toEqual(['unparsed', 'checkout-credentials']);
    }

    for (const style of styles) {
      const hiddenPersist = compliantWorkflow.replace(
        '        with:\n          persist-credentials: false',
        `        run: ${style}\n          persist-credentials: false`,
      );
      expect(hiddenPersist, style).not.toBe(compliantWorkflow);
      expect(
        scanWorkflow(fixtureFile, hiddenPersist).map((violation) =>
          formatViolation(violation),
        ),
        style,
      ).toEqual([
        `${fixtureFile}:18: [checkout-credentials] actions/checkout must set persist-credentials: false`,
      ]);
    }
  });

  it('accepts canonical repository workflows and compliant fixtures without violations', () => {
    const sources = workflowSources();
    expect(sources.map((source) => source.name)).toEqual([
      'ci.yml',
      'codeql.yml',
      'release.yml',
    ]);
    for (const source of sources) {
      expect(
        scanWorkflow(source.relativePath, source.text),
        source.name,
      ).toEqual([]);
    }
    expect(scanWorkflow(fixtureFile, compliantWorkflow)).toEqual([]);
  });

  it('scopes checkout credential checks to the job that owns each steps block', () => {
    const sha = '3d3c42e5aac5ba805825da76410c181273ba90b1';
    const multiJob = [
      'name: Multi',
      '',
      'on:',
      '  pull_request:',
      '',
      'permissions:',
      '  contents: read',
      '',
      'concurrency:',
      '  group: multi-${{ github.ref }}',
      '  cancel-in-progress: true',
      '',
      'jobs:',
      '  first:',
      '    runs-on: ubuntu-latest',
      '    timeout-minutes: 5',
      '    steps:',
      `      - uses: actions/checkout@${sha} # v7.0.1`,
      '        with:',
      '          persist-credentials: false',
      '  second:',
      '    runs-on: ubuntu-latest',
      '    timeout-minutes: 5',
      '    steps:',
      `      - uses: actions/checkout@${sha} # v7.0.1`,
    ].join('\n');
    expect(
      scanWorkflow(fixtureFile, multiJob).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:25: [checkout-credentials] actions/checkout must set persist-credentials: false`,
    ]);
  });

  it('sees uses keys with whitespace before the colon for pins, checkouts and approved writes', () => {
    const sha = '3d3c42e5aac5ba805825da76410c181273ba90b1';
    const spacedCheckout = compliantWorkflow.replace(
      `      - uses: actions/checkout@${sha} # v7.0.1`,
      `      - uses : actions/checkout@${sha} # v7.0.1`,
    );
    expect(spacedCheckout).not.toBe(compliantWorkflow);
    expect(scanWorkflow(fixtureFile, spacedCheckout)).toEqual([]);

    const spacedCheckoutNoPersist = compliantWorkflow.replace(
      `      - uses: actions/checkout@${sha} # v7.0.1\n        with:\n          persist-credentials: false`,
      `      - uses : actions/checkout@${sha} # v7.0.1`,
    );
    expect(
      scanWorkflow(fixtureFile, spacedCheckoutNoPersist).map(
        (violation) => violation.rule,
      ),
    ).toEqual(['checkout-credentials']);

    const spacedUnpinned = compliantWorkflow.replace(
      `      - uses: actions/checkout@${sha} # v7.0.1`,
      '      - uses : evil/action@v1',
    );
    expect(
      scanWorkflow(fixtureFile, spacedUnpinned).map(
        (violation) => violation.rule,
      ),
    ).toEqual(['action-pin']);

    const scorecardWorkflow = (actionLine: string): string =>
      [
        'name: Scorecard',
        '',
        'on:',
        '  workflow_dispatch:',
        '',
        'permissions:',
        '  contents: read',
        '',
        'concurrency:',
        '  group: scorecard-${{ github.ref }}',
        '  cancel-in-progress: true',
        '',
        'jobs:',
        '  analysis:',
        '    runs-on: ubuntu-latest',
        '    timeout-minutes: 5',
        '    permissions:',
        '      contents: read',
        '      security-events: write',
        '      id-token: write',
        '    steps:',
        actionLine,
      ].join('\n');
    expect(
      scanWorkflow(
        '.github/workflows/scorecard.yml',
        scorecardWorkflow(
          `      - uses : ossf/scorecard-action@${'a'.repeat(40)} # v2.4.0`,
        ),
      ),
    ).toEqual([]);
    expect(
      scanWorkflow(
        '.github/workflows/scorecard.yml',
        scorecardWorkflow('      - uses : ossf/scorecard-action@v2.4.0'),
      ).map((violation) => violation.rule),
    ).toEqual(['action-pin', 'permission-write', 'permission-write']);

    const hiddenSpacedCheckout = compliantWorkflow.replace(
      `      - uses: actions/checkout@${sha} # v7.0.1\n        with:\n          persist-credentials: false`,
      `      - run: |\n          uses : actions/checkout@${sha} # v7.0.1`,
    );
    expect(
      scanWorkflow(fixtureFile, hiddenSpacedCheckout).map(
        (violation) => violation.rule,
      ),
    ).toEqual(['unparsed', 'checkout-credentials']);
  });

  it('rejects uses values that are not inline scalars', () => {
    const sha = '3d3c42e5aac5ba805825da76410c181273ba90b1';
    const continuation = compliantWorkflow.replace(
      `      - uses: actions/checkout@${sha} # v7.0.1`,
      '      - uses:\n          evil/action@v1',
    );
    expect(continuation).not.toBe(compliantWorkflow);
    expect(
      scanWorkflow(fixtureFile, continuation).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:18: [unparsed] uses must be an inline scalar: - uses:`,
    ]);

    for (const header of ['uses: |', 'uses: >-']) {
      const blockValue = compliantWorkflow.replace(
        `      - uses: actions/checkout@${sha} # v7.0.1`,
        `      - ${header}\n          evil/action@v1`,
      );
      expect(blockValue, header).not.toBe(compliantWorkflow);
      expect(
        scanWorkflow(fixtureFile, blockValue).map((violation) =>
          formatViolation(violation),
        ),
        header,
      ).toEqual([
        `${fixtureFile}:18: [action-pin] action is not a 40-hex pin with a version comment: - ${header}`,
        `${fixtureFile}:18: [unparsed] uses must be an inline scalar: - ${header}`,
      ]);
    }
  });

  it('rejects flow-style step collections and non-empty steps values', () => {
    const sha = '3d3c42e5aac5ba805825da76410c181273ba90b1';
    const checkoutStep = `      - uses: actions/checkout@${sha} # v7.0.1\n        with:\n          persist-credentials: false`;
    const continuationFlow = compliantWorkflow.replace(
      `    steps:\n${checkoutStep}`,
      '    steps:\n      [ { uses: evil/action@v1 } ]',
    );
    expect(continuationFlow).not.toBe(compliantWorkflow);
    expect(
      scanWorkflow(fixtureFile, continuationFlow).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:18: [unparsed] flow-style collection is not supported: [ { uses: evil/action@v1 } ]`,
    ]);

    const anchoredSteps = compliantWorkflow.replace(
      `    steps:\n${checkoutStep}`,
      `    steps: &steps\n      - uses: actions/checkout@${sha} # v7.0.1`,
    );
    expect(
      scanWorkflow(fixtureFile, anchoredSteps).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:17: [unparsed] YAML anchor, alias or tag is not supported: steps: &steps`,
    ]);

    const inlineSteps = compliantWorkflow.replace(
      `    steps:\n${checkoutStep}`,
      '    steps: null',
    );
    expect(
      scanWorkflow(fixtureFile, inlineSteps).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:17: [unparsed] steps must be a block sequence: steps: null`,
    ]);
  });

  it('rejects YAML anchors, aliases and tags on steps and structural lines', () => {
    const sha = '3d3c42e5aac5ba805825da76410c181273ba90b1';
    const checkoutStep = `      - uses: actions/checkout@${sha} # v7.0.1\n        with:\n          persist-credentials: false`;
    for (const stepLine of [
      '      - &step { uses: evil/action@v1 }',
      '      - !!map { uses: evil/action@v1 }',
      '      - !map { uses: evil/action@v1 }',
    ]) {
      const workflow = compliantWorkflow.replace(checkoutStep, stepLine);
      expect(workflow, stepLine).not.toBe(compliantWorkflow);
      expect(
        scanWorkflow(fixtureFile, workflow).map((violation) =>
          formatViolation(violation),
        ),
        stepLine,
      ).toEqual([
        `${fixtureFile}:18: [unparsed] YAML anchor, alias or tag is not supported: ${stepLine.trim()}`,
      ]);
    }

    const aliasSteps = [
      'name: Fixture',
      '',
      'on:',
      '  pull_request:',
      '',
      'permissions:',
      '  contents: read',
      '',
      'concurrency:',
      '  group: fixture-${{ github.ref }}',
      '  cancel-in-progress: true',
      '',
      `x-step: &step { uses: actions/checkout@${sha} # v7.0.1 }`,
      '',
      'jobs:',
      '  build:',
      '    runs-on: ubuntu-latest',
      '    timeout-minutes: 5',
      '    steps:',
      '      - *step',
    ].join('\n');
    expect(
      scanWorkflow(fixtureFile, aliasSteps).map(
        (violation) => `${violation.line}:${violation.rule}`,
      ),
    ).toEqual(['13:unparsed', '20:unparsed']);

    const mergeAlias = compliantWorkflow.replace(
      '    runs-on: ubuntu-latest',
      '    <<: *base\n    runs-on: ubuntu-latest',
    );
    expect(
      scanWorkflow(fixtureFile, mergeAlias).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:15: [unparsed] YAML anchor, alias or tag is not supported: <<: *base`,
    ]);
  });

  it('rejects multi-document YAML and duplicate steps or permissions keys', () => {
    const sha = '3d3c42e5aac5ba805825da76410c181273ba90b1';
    const checkoutStep = `      - uses: actions/checkout@${sha} # v7.0.1\n        with:\n          persist-credentials: false`;

    expect(
      scanWorkflow(fixtureFile, `${compliantWorkflow}\n---\nname: Second`).map(
        (violation) => formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:21: [unparsed] multi-document YAML is not supported: ---`,
    ]);
    expect(
      scanWorkflow(fixtureFile, `${compliantWorkflow}\n...`).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:21: [unparsed] multi-document YAML is not supported: ...`,
    ]);

    const duplicateSteps = compliantWorkflow.replace(
      checkoutStep,
      `${checkoutStep}\n    steps:\n      - uses: actions/checkout@${sha} # v7.0.1`,
    );
    expect(duplicateSteps).not.toBe(compliantWorkflow);
    expect(
      scanWorkflow(fixtureFile, duplicateSteps).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:21: [unparsed] job build has duplicate steps keys`,
    ]);

    const duplicateTopPermissions = compliantWorkflow.replace(
      'permissions:\n  contents: read',
      'permissions:\n  contents: read\n\npermissions:\n  contents: read',
    );
    expect(
      scanWorkflow(fixtureFile, duplicateTopPermissions).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:9: [unparsed] duplicate top-level permissions block`,
      `${fixtureFile}:9: [top-level-permissions] duplicate top-level permissions block`,
    ]);

    const duplicateJobPermissions = compliantWorkflow.replace(
      '    timeout-minutes: 5',
      '    timeout-minutes: 5\n    permissions:\n      contents: read\n    permissions:\n      contents: write',
    );
    expect(
      scanWorkflow(fixtureFile, duplicateJobPermissions).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:19: [unparsed] job build has duplicate permissions blocks`,
      `${fixtureFile}:19: [permission-write] job build has duplicate permissions blocks`,
      `${fixtureFile}:20: [permission-write] unexpected write permission contents: write in job build`,
    ]);

    const explicitKey = compliantWorkflow.replace(
      `      - uses: actions/checkout@${sha} # v7.0.1`,
      '      - ? uses\n        : evil/action@v1',
    );
    expect(explicitKey).not.toBe(compliantWorkflow);
    expect(
      scanWorkflow(fixtureFile, explicitKey).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:18: [unparsed] explicit YAML mapping key is not supported: - ? uses`,
      `${fixtureFile}:19: [unparsed] explicit YAML mapping key is not supported: : evil/action@v1`,
    ]);

    const duplicateJobs = `${compliantWorkflow}\n\njobs:\n  other:\n    runs-on: ubuntu-latest\n    timeout-minutes: 5\n    steps:\n      - uses: actions/checkout@${sha} # v7.0.1`;
    expect(
      scanWorkflow(fixtureFile, duplicateJobs).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:22: [unparsed] duplicate top-level jobs declaration`,
    ]);
  });

  it('rejects double-quoted mapping keys containing YAML escapes', () => {
    const sha = '3d3c42e5aac5ba805825da76410c181273ba90b1';
    const escapedJobPermissions = compliantWorkflow.replace(
      '    timeout-minutes: 5',
      '    timeout-minutes: 5\n    "permiss\\u0069ons":\n      contents: write',
    );
    expect(
      scanWorkflow(fixtureFile, escapedJobPermissions).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:17: [unparsed] escaped quoted mapping key is not supported: "permiss\\u0069ons":`,
    ]);

    const escapedTopPermissions = compliantWorkflow.replace(
      'permissions:\n  contents: read',
      '"permiss\\u0069ons":\n  contents: read',
    );
    expect(
      scanWorkflow(fixtureFile, escapedTopPermissions).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:6: [unparsed] escaped quoted mapping key is not supported: "permiss\\u0069ons":`,
      `${fixtureFile}:1: [top-level-permissions] missing top-level permissions: contents: read`,
    ]);

    const escapedUses = compliantWorkflow.replace(
      `      - uses: actions/checkout@${sha} # v7.0.1`,
      '      - "us\\u0065s": evil/action@v1',
    );
    expect(escapedUses).not.toBe(compliantWorkflow);
    expect(
      scanWorkflow(fixtureFile, escapedUses).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:18: [unparsed] escaped quoted mapping key is not supported: - "us\\u0065s": evil/action@v1`,
    ]);
  });

  it('masks anchored and tagged block scalar headers so hidden actions cannot approve writes', () => {
    const sha = '3d3c42e5aac5ba805825da76410c181273ba90b1';
    const scorecardWorkflow = (stepLine: string, bodyLine: string): string =>
      [
        'name: Scorecard',
        '',
        'on:',
        '  workflow_dispatch:',
        '',
        'permissions:',
        '  contents: read',
        '',
        'concurrency:',
        '  group: scorecard-${{ github.ref }}',
        '  cancel-in-progress: true',
        '',
        'jobs:',
        '  analysis:',
        '    runs-on: ubuntu-latest',
        '    timeout-minutes: 5',
        '    permissions:',
        '      contents: read',
        '      security-events: write',
        '      id-token: write',
        '    steps:',
        stepLine,
        bodyLine,
      ].join('\n');
    const keyedHeaders = [
      '&a |',
      '!!str |',
      '!x |',
      '&a |-',
      '&a |2',
      '!!str >+2',
      '!x >-',
    ];
    const itemHeaders = [
      '&a |',
      '!!str |',
      '!x |',
      '&a |2-',
      '!!str >-',
      '!x |+',
    ];
    const fakeScorecard = `          - uses: ossf/scorecard-action@${'a'.repeat(40)} # v2.4.0`;
    for (const header of keyedHeaders) {
      const violations = scanWorkflow(
        '.github/workflows/scorecard.yml',
        scorecardWorkflow(`      - run: ${header}`, fakeScorecard),
      ).map((violation) => formatViolation(violation));
      expect(violations, header).toEqual([
        expect.stringMatching(
          /^\.github\/workflows\/scorecard\.yml:22: \[unparsed\] /,
        ),
        expect.stringMatching(
          /^\.github\/workflows\/scorecard\.yml:23: \[unparsed\] /,
        ),
        '.github/workflows/scorecard.yml:19: [permission-write] unexpected write permission security-events: write in job analysis',
        '.github/workflows/scorecard.yml:20: [permission-write] unexpected write permission id-token: write in job analysis',
      ]);
    }
    for (const header of itemHeaders) {
      const violations = scanWorkflow(
        '.github/workflows/scorecard.yml',
        scorecardWorkflow(`      - ${header}`, fakeScorecard),
      ).map((violation) => formatViolation(violation));
      expect(violations, header).toEqual([
        expect.stringMatching(
          /^\.github\/workflows\/scorecard\.yml:22: \[unparsed\] /,
        ),
        expect.stringMatching(
          /^\.github\/workflows\/scorecard\.yml:23: \[unparsed\] /,
        ),
        '.github/workflows/scorecard.yml:19: [permission-write] unexpected write permission security-events: write in job analysis',
        '.github/workflows/scorecard.yml:20: [permission-write] unexpected write permission id-token: write in job analysis',
      ]);
    }

    const checkoutStep = `      - uses: actions/checkout@${sha} # v7.0.1\n        with:\n          persist-credentials: false`;
    const fakeCheckout = `          uses: actions/checkout@${sha} # v7.0.1`;
    const headerGroups = [
      {
        headers: keyedHeaders,
        line: (header: string) => `      - run: ${header}`,
      },
      { headers: itemHeaders, line: (header: string) => `      - ${header}` },
    ];
    for (const group of headerGroups) {
      for (const header of group.headers) {
        const workflow = compliantWorkflow.replace(
          checkoutStep,
          `${group.line(header)}\n${fakeCheckout}\n          persist-credentials: false`,
        );
        expect(
          scanWorkflow(fixtureFile, workflow).map((violation) =>
            formatViolation(violation),
          ),
          header,
        ).toEqual([
          expect.stringMatching(
            /^\.github\/workflows\/fixture\.yml:18: \[unparsed\] /,
          ),
          `${fixtureFile}:19: [unparsed] action mapping inside a block scalar is not a step: uses: actions/checkout@${sha} # v7.0.1`,
          `${fixtureFile}:19: [checkout-credentials] actions/checkout must be a real step setting persist-credentials: false`,
        ]);
      }
    }
  });

  it('parses bare-dash and indentless step sequences without eating sibling keys', () => {
    const sha = '3d3c42e5aac5ba805825da76410c181273ba90b1';
    const checkoutStep = `      - uses: actions/checkout@${sha} # v7.0.1\n        with:\n          persist-credentials: false`;
    const stepsTarget = `    steps:\n${checkoutStep}`;
    const missingViolation = (line: number): string[] => [
      `${fixtureFile}:${line}: [checkout-credentials] actions/checkout must set persist-credentials: false`,
    ];

    const indentlessMissing = compliantWorkflow.replace(
      stepsTarget,
      `    steps:\n    - uses: actions/checkout@${sha} # v7.0.1\n      with:\n        fetch-depth: 1`,
    );
    expect(indentlessMissing).not.toBe(compliantWorkflow);
    expect(
      scanWorkflow(fixtureFile, indentlessMissing).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual(missingViolation(18));
    const indentlessPresent = compliantWorkflow.replace(
      stepsTarget,
      `    steps:\n    - uses: actions/checkout@${sha} # v7.0.1\n      with:\n        persist-credentials: false`,
    );
    expect(scanWorkflow(fixtureFile, indentlessPresent)).toEqual([]);

    const bareDashMissing = compliantWorkflow.replace(
      stepsTarget,
      `    steps:\n      -\n        uses: actions/checkout@${sha} # v7.0.1\n        with:\n          fetch-depth: 1`,
    );
    expect(
      scanWorkflow(fixtureFile, bareDashMissing).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual(missingViolation(19));
    const bareDashPresent = compliantWorkflow.replace(
      stepsTarget,
      `    steps:\n      -\n        name: Checkout\n        uses: actions/checkout@${sha} # v7.0.1\n        with:\n          persist-credentials: false`,
    );
    expect(scanWorkflow(fixtureFile, bareDashPresent)).toEqual([]);

    const commentDashMissing = compliantWorkflow.replace(
      stepsTarget,
      `    steps:\n      - # checkout\n        uses: actions/checkout@${sha} # v7.0.1\n        with:\n          fetch-depth: 1`,
    );
    expect(
      scanWorkflow(fixtureFile, commentDashMissing).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual(missingViolation(19));
    const commentDashPresent = compliantWorkflow.replace(
      stepsTarget,
      `    steps:\n      - # checkout\n        uses: actions/checkout@${sha} # v7.0.1\n        with:\n          persist-credentials: false`,
    );
    expect(scanWorkflow(fixtureFile, commentDashPresent)).toEqual([]);

    const siblingSequence = compliantWorkflow.replace(
      stepsTarget,
      `    steps:\n    - uses: actions/checkout@${sha} # v7.0.1\n      with:\n        persist-credentials: false\n    needs:\n    - lint`,
    );
    expect(siblingSequence).not.toBe(compliantWorkflow);
    const lines = splitLines(siblingSequence);
    const job = parseJobs(siblingSequence)[0];
    expect(job).toBeDefined();
    if (!job) throw new Error('expected a parsed job');
    expect(
      parseJobSteps(lines, blockScalarMask(lines), {
        startIndex: job.startIndex,
        endIndex: job.endIndex,
        propertyIndent: job.propertyIndent,
      }),
    ).toHaveLength(1);
    expect(scanWorkflow(fixtureFile, siblingSequence)).toEqual([]);

    const nestedSequence = compliantWorkflow.replace(
      '          persist-credentials: false',
      [
        '          persist-credentials: false',
        '          nested:',
        `            - uses: actions/checkout@${sha} # v7.0.1`,
        '            - run: echo nested',
      ].join('\n'),
    );
    expect(nestedSequence).not.toBe(compliantWorkflow);
    expect(scanWorkflow(fixtureFile, nestedSequence)).toEqual([]);
  });

  it('matches checkout refs case-insensitively and ignores commented credentials', () => {
    const sha = '3d3c42e5aac5ba805825da76410c181273ba90b1';
    const checkoutStep = `      - uses: actions/checkout@${sha} # v7.0.1\n        with:\n          persist-credentials: false`;
    const mixedCheckout = compliantWorkflow.replace(
      checkoutStep,
      `      - uses: Actions/Checkout@${sha} # v7.0.1\n        with:\n          persist-credentials: false`,
    );
    expect(mixedCheckout).not.toBe(compliantWorkflow);
    expect(scanWorkflow(fixtureFile, mixedCheckout)).toEqual([]);

    const commentedCredential = mixedCheckout.replace(
      '          persist-credentials: false',
      '          # persist-credentials: false\n          fetch-depth: 1',
    );
    expect(
      scanWorkflow(fixtureFile, commentedCredential).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:18: [checkout-credentials] actions/checkout must set persist-credentials: false`,
    ]);

    const hiddenMixedCheckout = compliantWorkflow.replace(
      checkoutStep,
      `      - run: |\n          uses: Actions/Checkout@${sha} # v7.0.1`,
    );
    expect(
      scanWorkflow(fixtureFile, hiddenMixedCheckout).map((v) => v.rule),
    ).toEqual(['unparsed', 'checkout-credentials']);

    const persistedCredential = compliantWorkflow.replace(
      '          persist-credentials: false',
      '          persist-credentials: true',
    );
    expect(
      scanWorkflow(fixtureFile, persistedCredential).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:18: [checkout-credentials] actions/checkout must set persist-credentials: false`,
    ]);
  });

  it('rejects quoted, block-scalar and spaced secrets outside release publish', () => {
    const sha = '3d3c42e5aac5ba805825da76410c181273ba90b1';
    const checkoutStep = `      - uses: actions/checkout@${sha} # v7.0.1\n        with:\n          persist-credentials: false`;

    const quotedSingle = compliantWorkflow.replace(
      checkoutStep,
      `${checkoutStep}\n      - run: 'echo " # \${{ secrets.OTHER }}"'`,
    );
    expect(quotedSingle).not.toBe(compliantWorkflow);
    expect(
      scanWorkflow(fixtureFile, quotedSingle).map((v) => `${v.line}:${v.rule}`),
    ).toEqual(['21:secret-scope']);

    const quotedDouble = compliantWorkflow.replace(
      checkoutStep,
      `${checkoutStep}\n      - run: "echo # \${{ secrets.OTHER }}"`,
    );
    expect(
      scanWorkflow(fixtureFile, quotedDouble).map((v) => `${v.line}:${v.rule}`),
    ).toEqual(['21:secret-scope']);

    const blockScalar = compliantWorkflow.replace(
      checkoutStep,
      [
        checkoutStep,
        '      - run: |',
        '          echo " # ${{ secrets.OTHER }}"',
        '          printf \' # %s\' "${{ secrets.NEXT }}"',
        '          # ${{ secrets.COMMENT }}',
      ].join('\n'),
    );
    expect(
      scanWorkflow(fixtureFile, blockScalar).map((v) => `${v.line}:${v.rule}`),
    ).toEqual(['22:secret-scope', '23:secret-scope', '24:secret-scope']);

    const spacedSecrets = compliantWorkflow.replace(
      '    timeout-minutes: 5',
      [
        '    timeout-minutes: 5',
        '    env:',
        '      TOKEN: ${{ secrets . OTHER }}',
        "      NEXT: ${{ secrets [ 'OTHER' ] }}",
      ].join('\n'),
    );
    expect(
      scanWorkflow(fixtureFile, spacedSecrets).map(
        (v) => `${v.line}:${v.rule}`,
      ),
    ).toEqual(['18:secret-scope', '19:secret-scope']);

    const releasePackageSecret = [
      'name: Release',
      '',
      'on:',
      '  push:',
      '',
      'permissions:',
      '  contents: read',
      '',
      'concurrency:',
      '  group: release-${{ github.ref }}',
      '  cancel-in-progress: false',
      '',
      'jobs:',
      '  package:',
      '    runs-on: ubuntu-latest',
      '    timeout-minutes: 5',
      '    env:',
      '      TOKEN: ${{ secrets.NPM_TOKEN }}',
      '    steps:',
      '      - run: echo package',
    ].join('\n');
    expect(
      scanWorkflow('.github/workflows/release.yml', releasePackageSecret).map(
        (v) => v.rule,
      ),
    ).toEqual(['secret-scope']);
  });

  it('fails closed on double-quoted YAML escapes and flow-style on maps', () => {
    const sha = '3d3c42e5aac5ba805825da76410c181273ba90b1';
    const checkoutStep = `      - uses: actions/checkout@${sha} # v7.0.1\n        with:\n          persist-credentials: false`;
    const escapedScalar = compliantWorkflow.replace(
      '    timeout-minutes: 5',
      [
        '    timeout-minutes: 5',
        '    env:',
        '      TOKEN: "${{ secre\\u0074s.NPM_TOKEN }}"',
      ].join('\n'),
    );
    expect(escapedScalar).not.toBe(compliantWorkflow);
    const scalarViolations = scanWorkflow(fixtureFile, escapedScalar);
    expect(scalarViolations.map((v) => `${v.line}:${v.rule}`)).toEqual([
      '18:unparsed',
    ]);
    expect(scalarViolations[0]?.detail).toBe(
      'escaped double-quoted scalar is not supported: TOKEN: "${{ secre\\u0074s.NPM_TOKEN }}"',
    );

    const escapedFlowOn = compliantWorkflow.replace(
      'on:\n  pull_request:',
      'on: { "pull_request\\u005ftarget": {} }',
    );
    expect(escapedFlowOn).not.toBe(compliantWorkflow);
    const flowEscapeViolations = scanWorkflow(fixtureFile, escapedFlowOn);
    expect(flowEscapeViolations.map((v) => `${v.line}:${v.rule}`)).toEqual([
      '3:unparsed',
    ]);
    expect(flowEscapeViolations[0]?.detail).toContain(
      'escaped double-quoted scalar is not supported',
    );

    const flowOn = compliantWorkflow.replace(
      'on:\n  pull_request:',
      'on: { workflow_dispatch: {} }',
    );
    expect(flowOn).not.toBe(compliantWorkflow);
    expect(
      scanWorkflow(fixtureFile, flowOn).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:3: [unparsed] flow-style on mapping is not supported: on: { workflow_dispatch: {} }`,
    ]);

    const flowTarget = compliantWorkflow.replace(
      'on:\n  pull_request:',
      'on: { pull_request_target: {} }',
    );
    expect(
      scanWorkflow(fixtureFile, flowTarget).map((v) => `${v.line}:${v.rule}`),
    ).toEqual(['3:unparsed', '3:pull-request-target']);

    const ignoredEscapes = compliantWorkflow
      .replace('name: Fixture', 'name: Fixture # "\\u0073ecrets"')
      .replace(
        checkoutStep,
        [checkoutStep, '      - run: |', '          echo "\\u0073ecrets"'].join(
          '\n',
        ),
      );
    expect(ignoredEscapes).not.toBe(compliantWorkflow);
    expect(scanWorkflow(fixtureFile, ignoredEscapes)).toEqual([]);
  });

  const withJobLines = (...jobLines: string[]): string =>
    compliantWorkflow.replace(
      '    timeout-minutes: 5',
      ['    timeout-minutes: 5', ...jobLines].join('\n'),
    );
  const withEnvLines = (entries: string[]): string =>
    withJobLines('    env:', ...entries.map((entry) => `      ${entry}`));
  const withEnvBlock = (header: string, indicator?: string): string =>
    indicator === undefined
      ? withJobLines(
          '    env:',
          `      ${header}`,
          '        # ${{ secrets.OTHER }}',
        )
      : withJobLines(
          '    env:',
          `      ${header}`,
          `        ${indicator}`,
          '        # ${{ secrets.OTHER }}',
        );

  it('rejects whole-context, bare and inherited secrets outside release publish', () => {
    for (const value of [
      '${{ toJSON(secrets) }}',
      '${{ toJson(secrets) }}',
      '${{ secrets }}',
      'secrets',
      '${{ SECRETS.NPM_TOKEN }}',
    ]) {
      const workflow = withEnvLines([`TOKEN: ${value}`]);
      expect(
        scanWorkflow(fixtureFile, workflow).map((v) => `${v.line}:${v.rule}`),
        value,
      ).toEqual(['18:secret-scope']);
    }
    const inherited = withJobLines('    secrets: inherit');
    expect(
      scanWorkflow(fixtureFile, inherited).map((v) => `${v.line}:${v.rule}`),
    ).toEqual(['17:secret-scope']);
    expect(scanWorkflow('.github/workflows/release.yml', release)).toEqual([]);
  });

  it('fails closed on multiline quoted scalars and comment continuations', () => {
    const escapedDouble = withEnvLines([
      'TOKEN: "prefix',
      '  secre\\',
      '  \\u0074s.OTHER"',
    ]);
    expect(
      scanWorkflow(fixtureFile, escapedDouble).map(
        (v) => `${v.line}:${v.rule}`,
      ),
    ).toEqual(['18:unparsed', '19:unparsed', '20:unparsed']);

    const escapedExpression = withEnvLines([
      'TOKEN: "${{',
      '  \\u0073ecrets.NPM_TOKEN }}"',
    ]);
    expect(
      scanWorkflow(fixtureFile, escapedExpression).map(
        (v) => `${v.line}:${v.rule}`,
      ),
    ).toEqual(['18:unparsed', '19:unparsed']);

    for (const opener of ['echo', 'prefix']) {
      const doubleQuoted = withEnvLines([
        `TOKEN: "${opener}`,
        '  # ${{ secrets.OTHER }}"',
      ]);
      expect(
        scanWorkflow(fixtureFile, doubleQuoted).map(
          (v) => `${v.line}:${v.rule}`,
        ),
        opener,
      ).toEqual(['18:unparsed', '19:secret-scope']);
    }

    const singleQuoted = withEnvLines([
      "TOKEN: 'echo",
      "  # ${{ secrets.OTHER }}'",
    ]);
    expect(
      scanWorkflow(fixtureFile, singleQuoted).map((v) => `${v.line}:${v.rule}`),
    ).toEqual(['18:unparsed', '19:secret-scope']);

    const hashEscape = withEnvLines([
      'TOKEN: "prefix',
      '  # secre\\u0074s.OTHER"',
    ]);
    expect(
      scanWorkflow(fixtureFile, hashEscape).map((v) => `${v.line}:${v.rule}`),
    ).toEqual(['18:unparsed', '19:unparsed']);
  });

  it('fails closed on folded plain scalars and unclosed expressions', () => {
    const foldedSecret = withEnvLines([
      'TOKEN: ${{ secrets',
      '  .NPM_TOKEN }}',
    ]);
    expect(
      scanWorkflow(fixtureFile, foldedSecret).map((v) => `${v.line}:${v.rule}`),
    ).toEqual(['18:unparsed', '18:secret-scope']);

    const foldedQuoted = withEnvLines(['TOKEN: "${{ secrets', '  . OTHER }}"']);
    expect(
      scanWorkflow(fixtureFile, foldedQuoted).map((v) => `${v.line}:${v.rule}`),
    ).toEqual(['18:unparsed', '18:secret-scope']);

    for (const lines of [
      ['TOKEN: ${{ github.ref', '  }}'],
      ['TOKEN: ${{ secr', '  ets.OTHER }}'],
    ]) {
      const workflow = withEnvLines(lines);
      expect(
        scanWorkflow(fixtureFile, workflow).map((v) => `${v.line}:${v.rule}`),
        lines[0] ?? '',
      ).toEqual(['18:unparsed']);
    }
  });

  it('treats quotes inside plain scalars as literal while guarding escaped values', () => {
    const flowApostrophe = withJobLines(
      '    env: { x: it\'s, TOKEN: "${{ secre\\u0074s.OTHER }}" }',
    );
    const flowViolations = scanWorkflow(fixtureFile, flowApostrophe);
    expect(flowViolations.map((v) => `${v.line}:${v.rule}`)).toEqual([
      '17:unparsed',
    ]);
    expect(flowViolations[0]?.detail).toBe(
      'escaped double-quoted scalar is not supported: env: { x: it\'s, TOKEN: "${{ secre\\u0074s.OTHER }}" }',
    );

    const keyApostrophe = withEnvLines(['it\'s: "${{ secre\\u0074s.OTHER }}"']);
    expect(
      scanWorkflow(fixtureFile, keyApostrophe).map(
        (v) => `${v.line}:${v.rule}`,
      ),
    ).toEqual(['18:unparsed']);

    const plainApostrophe = withEnvLines(["TOKEN: it's fine"]);
    expect(scanWorkflow(fixtureFile, plainApostrophe)).toEqual([]);
  });

  it('rejects flow mappings with JSON colons, quoted values and node properties', () => {
    const flowLine = (line: string): string => withJobLines(`    ${line}`);
    const failures: [string, string[]][] = [
      [
        'env: {"TOKEN":" # ${{ secrets.OTHER }}"}',
        ['17:unparsed', '17:secret-scope'],
      ],
      ['env: {"TOKEN":"${{ secre\\u0074s.OTHER }}"}', ['17:unparsed']],
      [
        "env: {'TOKEN':' # ${{ secrets.OTHER }}'}",
        ['17:unparsed', '17:secret-scope'],
      ],
      [
        'env: {TOKEN: &a " # ${{ secrets.OTHER }}", OTHER: *a}',
        ['17:unparsed', '17:secret-scope'],
      ],
      [
        'env: {TOKEN: !str " # ${{ secrets.OTHER }}"}',
        ['17:unparsed', '17:secret-scope'],
      ],
      ['env: {TOKEN: !!str "${{ secre\\u0074s.OTHER }}"}', ['17:unparsed']],
      ['env: { X: [ !!str "${{ secre\\u0074s.OTHER }}" ] }', ['17:unparsed']],
      [
        'env: {"TOKEN":&a " # ${{ secrets.OTHER }}"}',
        ['17:unparsed', '17:secret-scope'],
      ],
      ['env: {TOKEN: value}', ['17:unparsed']],
    ];
    for (const [line, expected] of failures) {
      const workflow = flowLine(line);
      expect(workflow, line).not.toBe(compliantWorkflow);
      expect(
        scanWorkflow(fixtureFile, workflow).map(
          (violation) => `${violation.line}:${violation.rule}`,
        ),
        line,
      ).toEqual(expected);
    }

    const escapedDetail = scanWorkflow(
      fixtureFile,
      flowLine('env: {"TOKEN":"${{ secre\\u0074s.OTHER }}"}'),
    )[0]?.detail;
    expect(escapedDetail).toContain(
      'escaped double-quoted scalar is not supported',
    );

    const nestedValueFlow = withEnvLines(['TOKEN: prefix { a: b } suffix']);
    expect(scanWorkflow(fixtureFile, nestedValueFlow)).toEqual([
      expect.objectContaining({
        line: 18,
        rule: 'unparsed',
        detail:
          'plain scalar contains a mapping separator: TOKEN: prefix { a: b } suffix',
      }),
    ]);

    for (const entry of [
      'TOKEN: plain, &a value',
      'TOKEN: nested: !str value',
      'TOKEN: nested: *alias',
    ]) {
      expect(
        scanWorkflow(fixtureFile, withEnvLines([entry])).map(
          (violation) => `${violation.line}:${violation.rule}`,
        ),
        entry,
      ).toEqual(['18:unparsed']);
    }
  });

  it('accepts only simple canonical flow scalar sequences', () => {
    const simple = withEnvLines([
      'TOKEN: [main]',
      'NEXT: [22, 24, 26]',
      'THIRD: [gate-linux, gate-macos]',
      'EMPTY: []',
      'COMMENTED: [main] # note',
    ]);
    expect(scanWorkflow(fixtureFile, simple)).toEqual([]);

    for (const entry of [
      'TOKEN: ["main"]',
      "TOKEN: ['main']",
      'TOKEN: [ main ]',
      'TOKEN: [main,dev]',
      'TOKEN: [main,  dev]',
      'TOKEN: [main, ]',
      'TOKEN: [a:b]',
      'TOKEN: [&a main]',
      'TOKEN: [*a]',
      'TOKEN: [!str main]',
      'TOKEN: [!!str "main"]',
      'TOKEN: [[main]]',
      'TOKEN: [{ a: b }]',
      'TOKEN: [main] trailing',
      'TOKEN: [main\\u0064]',
    ]) {
      const workflow = withEnvLines([entry]);
      expect(workflow, entry).not.toBe(compliantWorkflow);
      const violations = scanWorkflow(fixtureFile, workflow);
      expect(
        violations.map((violation) => `${violation.line}:${violation.rule}`),
        entry,
      ).toEqual(['18:unparsed']);
      expect(violations[0]?.detail, entry).toContain(
        'flow-style sequence is not a simple scalar list',
      );
    }
  });

  it('masks next-line block scalar indicators and scans raw bodies for secrets', () => {
    for (const style of ['|', '|-', '|+', '>', '>-', '>+', '|2', '>2-']) {
      const workflow = withEnvBlock('TOKEN:', style);
      expect(workflow, style).not.toBe(compliantWorkflow);
      expect(
        scanWorkflow(fixtureFile, workflow).map(
          (violation) => `${violation.line}:${violation.rule}`,
        ),
        style,
      ).toEqual(['20:secret-scope']);
    }
    const plainBody = withJobLines(
      '    env:',
      '      TOKEN:',
      '        |',
      '        echo ${{ secrets.OTHER }}',
    );
    expect(
      scanWorkflow(fixtureFile, plainBody).map(
        (violation) => `${violation.line}:${violation.rule}`,
      ),
    ).toEqual(['20:secret-scope']);

    const legitimate = withEnvLines([
      'TOKEN: |',
      '  # ordinary comment',
      '  echo ok',
    ]);
    expect(scanWorkflow(fixtureFile, legitimate)).toEqual([]);
  });

  it('broadens block scalar headers to spaced and quoted keys and fails closed on unrecognized indicators', () => {
    for (const header of [
      'MY KEY: |',
      "'MY KEY': |",
      '"MY KEY": |',
      '"MY:KEY": >-',
      'KEY/WITH: |',
      'KEY#WITH: |',
      'KEY:WITH: |',
    ]) {
      const workflow = withEnvBlock(header);
      expect(workflow, header).not.toBe(compliantWorkflow);
      expect(
        scanWorkflow(fixtureFile, workflow).map(
          (violation) => `${violation.line}:${violation.rule}`,
        ),
        header,
      ).toEqual(['19:secret-scope']);
    }
    for (const header of ['MY KEY:', "'MY KEY':", '"MY:KEY":']) {
      const workflow = withEnvBlock(header, '|');
      expect(
        scanWorkflow(fixtureFile, workflow).map(
          (violation) => `${violation.line}:${violation.rule}`,
        ),
        header,
      ).toEqual(['20:secret-scope']);
    }

    const invalidSameLine = scanWorkflow(
      fixtureFile,
      withEnvBlock('TOKEN: |bad'),
    );
    expect(
      invalidSameLine.map((violation) => `${violation.line}:${violation.rule}`),
    ).toEqual(['18:unparsed']);
    expect(invalidSameLine[0]?.detail).toContain(
      'unrecognized block scalar header',
    );

    const invalidNextLine = withJobLines(
      '    env:',
      '      TOKEN:',
      '        |bad',
      '        # ${{ secrets.OTHER }}',
    );
    expect(
      scanWorkflow(fixtureFile, invalidNextLine).map(
        (violation) => `${violation.line}:${violation.rule}`,
      ),
    ).toEqual(['19:unparsed']);

    const sameIndentIndicator = withJobLines(
      '    env:',
      '      TOKEN:',
      '      |',
      '      # ${{ secrets.OTHER }}',
    );
    expect(
      scanWorkflow(fixtureFile, sameIndentIndicator).map(
        (violation) => `${violation.line}:${violation.rule}`,
      ),
    ).toEqual(['19:unparsed']);

    const bareIndicator = withJobLines('    |', '      # ${{ secrets.OTHER }}');
    expect(
      scanWorkflow(fixtureFile, bareIndicator).map(
        (violation) => `${violation.line}:${violation.rule}`,
      ),
    ).toEqual(['17:unparsed']);
  });

  it('does not consume YAML comments as block-scalar header keys', () => {
    expect(blockScalarHeader('permissions: # comment: |')).toBeNull();
    expect(blockScalarHeader('steps: # comment: |')).toBeNull();
    expect(blockScalarHeader('TOKEN: value # comment: |')).toBeNull();
    expect(blockScalarHeader('TOKEN: | # note: |')).toEqual({
      keyIndent: 0,
      contentIndent: null,
    });
    expect(
      blockScalarMask([
        '    permissions: # comment: |',
        '      contents: write',
        '      id-token: write',
      ]),
    ).toEqual([false, false, false]);
    expect(
      blockScalarMask([
        '    steps: # comment: |',
        '      - { uses: evil/action@v1 }',
      ]),
    ).toEqual([false, false]);
    expect(
      blockScalarMask([
        '    env:',
        '      TOKEN: value # comment: |',
        '        echo ${{ secrets.OTHER }}',
      ]),
    ).toEqual([false, false, false]);

    const commentedHeader = withEnvBlock('TOKEN: | # note: |');
    expect(
      scanWorkflow(fixtureFile, commentedHeader).map(
        (violation) => `${violation.line}:${violation.rule}`,
      ),
    ).toEqual(['19:secret-scope']);

    for (const header of ['"MY#KEY": |', "'MY#KEY': |"]) {
      const workflow = withEnvBlock(header);
      expect(
        scanWorkflow(fixtureFile, workflow).map(
          (violation) => `${violation.line}:${violation.rule}`,
        ),
        header,
      ).toEqual(['19:secret-scope']);
    }

    const jobPermissionsComment = compliantWorkflow.replace(
      '    timeout-minutes: 5',
      [
        '    timeout-minutes: 5',
        '    permissions: # comment: |',
        '      contents: write',
        '      id-token: write',
      ].join('\n'),
    );
    expect(
      scanWorkflow(fixtureFile, jobPermissionsComment).map(
        (violation) => `${violation.line}:${violation.rule}`,
      ),
    ).toEqual(['18:permission-write', '19:permission-write']);

    const topPermissionsComment = compliantWorkflow.replace(
      'permissions:\n  contents: read',
      'permissions: # comment: |\n  contents: write',
    );
    expect(
      scanWorkflow(fixtureFile, topPermissionsComment).map(
        (violation) => `${violation.line}:${violation.rule}`,
      ),
    ).toEqual(['7:top-level-permissions']);

    const checkoutStep = `      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1\n        with:\n          persist-credentials: false`;
    const stepsTarget = `    steps:\n${checkoutStep}`;
    const stepsFlow = compliantWorkflow.replace(
      stepsTarget,
      '    steps: # comment: |\n      - { uses: actions/checkout@v7 }',
    );
    expect(
      scanWorkflow(fixtureFile, stepsFlow).map(
        (violation) => `${violation.line}:${violation.rule}`,
      ),
    ).toEqual(['18:unparsed']);

    const stepsHidden = compliantWorkflow.replace(
      stepsTarget,
      '    steps: # comment: |\n      - uses: actions/checkout@v7',
    );
    expect(
      scanWorkflow(fixtureFile, stepsHidden).map(
        (violation) => `${violation.line}:${violation.rule}`,
      ),
    ).toEqual(['18:action-pin', '18:checkout-credentials']);
  });

  it('masks nested sequence block-scalar headers and scans their raw bodies', () => {
    for (const [header, expected] of [
      ['- - |', ['19:secret-scope']],
      ['- - - |', ['19:secret-scope']],
      ['- - &a |', ['18:unparsed', '19:secret-scope']],
      ['- - |2', ['19:secret-scope']],
    ] as const) {
      const workflow = withJobLines(
        '    env:',
        `      ${header}`,
        '            # ${{ secrets.OTHER }}',
      );
      expect(
        scanWorkflow(fixtureFile, workflow).map(
          (violation) => `${violation.line}:${violation.rule}`,
        ),
        header,
      ).toEqual([...expected]);
    }

    const keyedNested = withJobLines(
      '    env:',
      '      - - KEY: |',
      '            # ${{ secrets.OTHER }}',
    );
    expect(
      scanWorkflow(fixtureFile, keyedNested).map(
        (violation) => `${violation.line}:${violation.rule}`,
      ),
    ).toEqual(['19:secret-scope']);

    const nextLineNested = withJobLines(
      '    env:',
      '      TOKEN:',
      '        - - |',
      '            # ${{ secrets.OTHER }}',
    );
    expect(
      scanWorkflow(fixtureFile, nextLineNested).map(
        (violation) => `${violation.line}:${violation.rule}`,
      ),
    ).toEqual(['20:secret-scope']);

    const invalidNested = withJobLines(
      '    env:',
      '      - - |bad',
      '          # ${{ secrets.OTHER }}',
    );
    const invalidViolations = scanWorkflow(fixtureFile, invalidNested);
    expect(
      invalidViolations.map(
        (violation) => `${violation.line}:${violation.rule}`,
      ),
    ).toEqual(['18:unparsed']);
    expect(invalidViolations[0]?.detail).toContain(
      'unrecognized block scalar header',
    );
  });

  it('masks block-scalar keys that start with a colon and fails closed on bare colon headers', () => {
    const sameLine = withEnvLines([':TOKEN: |', '  # ${{ secrets.OTHER }}']);
    expect(
      scanWorkflow(fixtureFile, sameLine).map(
        (violation) => `${violation.line}:${violation.rule}`,
      ),
    ).toEqual(['19:secret-scope']);

    const nextLine = withEnvBlock(':TOKEN:', '|');
    expect(
      scanWorkflow(fixtureFile, nextLine).map(
        (violation) => `${violation.line}:${violation.rule}`,
      ),
    ).toEqual(['20:secret-scope']);

    const bareSameLine = withEnvBlock(': |');
    const bareViolations = scanWorkflow(fixtureFile, bareSameLine);
    expect(
      bareViolations.map((violation) => `${violation.line}:${violation.rule}`),
    ).toEqual(['18:unparsed']);
    expect(bareViolations[0]?.detail).toContain(
      'explicit YAML mapping key is not supported',
    );

    const bareNextLine = withJobLines(
      '    env:',
      '      :',
      '        |',
      '        # ${{ secrets.OTHER }}',
    );
    expect(
      scanWorkflow(fixtureFile, bareNextLine).map(
        (violation) => `${violation.line}:${violation.rule}`,
      ),
    ).toEqual(['18:unparsed', '19:unparsed']);
  });

  it('treats only YAML space and tab as separation whitespace before comments', () => {
    expect(isCommentOrBlank('\u00a0# comment')).toBe(false);
    expect(isCommentOrBlank(' \t# comment')).toBe(true);
    expect(indentOf('\u00a0KEY')).toBe(0);
    expect(stripYamlComment('TOKEN: foo\u00a0# x')).toBe('TOKEN: foo\u00a0# x');
    expect(stripYamlComment('TOKEN: foo # x')).toBe('TOKEN: foo ');
    expect(blockScalarMask(['KEY: |', '  body', '\u00a0'])).toEqual([
      false,
      true,
      false,
    ]);

    for (const space of ['\u00a0', '\u3000', '\u2003', '\u2028']) {
      const plain = withEnvLines([`TOKEN: foo${space}# \${{ secrets.OTHER }}`]);
      expect(
        scanWorkflow(fixtureFile, plain).map(
          (violation) => `${violation.line}:${violation.rule}`,
        ),
        `plain U+${space.codePointAt(0)?.toString(16).toUpperCase()}`,
      ).toEqual(['18:secret-scope']);

      const continuation = withEnvLines([
        'TOKEN: plain',
        `  ${space}# \${{ secrets.OTHER }}`,
      ]);
      expect(
        scanWorkflow(fixtureFile, continuation).map(
          (violation) => `${violation.line}:${violation.rule}`,
        ),
        `continuation U+${space.codePointAt(0)?.toString(16).toUpperCase()}`,
      ).toEqual(['19:secret-scope']);
    }

    for (const space of ['\u00a0', '\u3000']) {
      const nbspKey = withJobLines(
        '    env:',
        `      ${space}KEY: |`,
        '       # ${{ secrets.OTHER }}',
      );
      expect(
        scanWorkflow(fixtureFile, nbspKey).map(
          (violation) => `${violation.line}:${violation.rule}`,
        ),
        `key U+${space.codePointAt(0)?.toString(16).toUpperCase()}`,
      ).toEqual(['19:secret-scope']);
    }

    const realComment = withEnvLines(['TOKEN: ok # ${{ secrets.OTHER }}']);
    expect(scanWorkflow(fixtureFile, realComment)).toEqual([]);
  });

  it('treats lone CR as a YAML line break for permissions, steps and secrets', () => {
    const sha = '3d3c42e5aac5ba805825da76410c181273ba90b1';
    const checkoutStep = `      - uses: actions/checkout@${sha} # v7.0.1\n        with:\n          persist-credentials: false`;

    expect(
      scanWorkflow(fixtureFile, compliantWorkflow.replaceAll('\n', '\r')),
    ).toEqual([]);
    expect(
      scanWorkflow(fixtureFile, compliantWorkflow.replaceAll('\n', '\r\n')),
    ).toEqual([]);

    const hiddenPermissions = compliantWorkflow.replace(
      '    timeout-minutes: 5',
      '    timeout-minutes: 5\r    permissions:\r      contents: write',
    );
    expect(hiddenPermissions).not.toBe(compliantWorkflow);
    expect(
      scanWorkflow(fixtureFile, hiddenPermissions).map(
        (violation) => `${violation.line}:${violation.rule}`,
      ),
    ).toEqual(['18:permission-write']);

    const hiddenUses = compliantWorkflow.replace(
      checkoutStep,
      '      - run: echo ok\r      - uses: evil/action@v1',
    );
    expect(hiddenUses).not.toBe(compliantWorkflow);
    expect(
      scanWorkflow(fixtureFile, hiddenUses).map(
        (violation) => `${violation.line}:${violation.rule}`,
      ),
    ).toEqual(['19:action-pin']);

    const hiddenSecrets = compliantWorkflow.replace(
      checkoutStep,
      '      # note\r      - run: echo ${{ secrets.OTHER }}',
    );
    expect(hiddenSecrets).not.toBe(compliantWorkflow);
    expect(
      scanWorkflow(fixtureFile, hiddenSecrets).map(
        (violation) => `${violation.line}:${violation.rule}`,
      ),
    ).toEqual(['19:secret-scope']);
  });

  it('rejects nested sequence explicit mapping keys with block-scalar bodies', () => {
    for (const [header, expected] of [
      ['- - ? |', ['18:unparsed']],
      ['- - : |', ['18:unparsed', '19:secret-scope']],
    ] as const) {
      const workflow = withJobLines(
        '    env:',
        `      ${header}`,
        '            # ${{ secrets.OTHER }}',
      );
      const violations = scanWorkflow(fixtureFile, workflow);
      expect(
        violations.map((violation) => `${violation.line}:${violation.rule}`),
        header,
      ).toEqual([...expected]);
      expect(violations[0]?.detail, header).toContain(
        'explicit YAML mapping key is not supported',
      );
    }
  });

  it('accepts block plain scalars with shell braces, brackets and colons', () => {
    const sha = '3d3c42e5aac5ba805825da76410c181273ba90b1';
    const checkoutStep = `      - uses: actions/checkout@${sha} # v7.0.1\n        with:\n          persist-credentials: false`;
    for (const runLine of [
      '      - run: echo "${HOME}"',
      '      - run: echo ${HOME:-x}',
      '      - run: test -f x && [ -d y ]',
      '      - run: echo foo:&bar',
      "      - run: awk '{print $1}'",
      '      - run: echo foo:" # ${{ secrets.OTHER }}"',
    ]) {
      const workflow = compliantWorkflow.replace(
        checkoutStep,
        `${checkoutStep}\n${runLine}`,
      );
      expect(workflow, runLine).not.toBe(compliantWorkflow);
      expect(scanWorkflow(fixtureFile, workflow), runLine).toEqual([]);
    }
    for (const envLine of [
      'TOKEN: echo "${HOME}"',
      'TOKEN: echo ${HOME:-x}',
      'TOKEN: test -f x && [ -d y ]',
      'TOKEN: echo foo:&bar',
      "TOKEN: awk '{print $1}'",
      'TOKEN: echo foo:" # ${{ secrets.OTHER }}"',
    ]) {
      const workflow = withEnvLines([envLine]);
      expect(workflow, envLine).not.toBe(compliantWorkflow);
      expect(scanWorkflow(fixtureFile, workflow), envLine).toEqual([]);
    }
  });

  it('masks block-scalar tab content using spaces-only indentation', () => {
    const sha = '3d3c42e5aac5ba805825da76410c181273ba90b1';
    const checkoutStep = `      - uses: actions/checkout@${sha} # v7.0.1\n        with:\n          persist-credentials: false`;

    const envTabAfterSpaces = withJobLines(
      '    env:',
      '      TOKEN: |',
      `${' '.repeat(7)}\tfirst`,
      `${' '.repeat(7)}# \${{ secrets.OTHER }}`,
    );
    expect(
      scanWorkflow(fixtureFile, envTabAfterSpaces).map(
        (violation) => `${violation.line}:${violation.rule}`,
      ),
    ).toEqual(['20:secret-scope']);

    const runTabAfterSpaces = compliantWorkflow.replace(
      checkoutStep,
      [
        '      - run: |',
        `${' '.repeat(9)}\tfirst`,
        `${' '.repeat(9)}# \${{ secrets.OTHER }}`,
      ].join('\n'),
    );
    expect(runTabAfterSpaces).not.toBe(compliantWorkflow);
    expect(
      scanWorkflow(fixtureFile, runTabAfterSpaces).map(
        (violation) => `${violation.line}:${violation.rule}`,
      ),
    ).toEqual(['20:secret-scope']);

    for (const secretIndent of [7, 8]) {
      const envTabOnly = withJobLines(
        '    env:',
        '      TOKEN: |',
        `${' '.repeat(7)}\t`,
        `${' '.repeat(9)}first`,
        `${' '.repeat(secretIndent)}# \${{ secrets.OTHER }}`,
      );
      expect(
        scanWorkflow(fixtureFile, envTabOnly).map(
          (violation) => `${violation.line}:${violation.rule}`,
        ),
        `env secret indent ${secretIndent}`,
      ).toEqual(['21:secret-scope']);

      const runTabOnly = compliantWorkflow.replace(
        checkoutStep,
        [
          '      - run: |',
          `${' '.repeat(9)}\t`,
          `${' '.repeat(11)}first`,
          `${' '.repeat(secretIndent + 2)}# \${{ secrets.OTHER }}`,
        ].join('\n'),
      );
      expect(runTabOnly).not.toBe(compliantWorkflow);
      expect(
        scanWorkflow(fixtureFile, runTabOnly).map(
          (violation) => `${violation.line}:${violation.rule}`,
        ),
        `run secret indent ${secretIndent + 2}`,
      ).toEqual(['21:secret-scope']);
    }
  });
});

describe('CodeQL advanced configuration', () => {
  const codeqlFile = '.github/workflows/codeql.yml';

  function codeqlWorkflow(): string {
    return requireWorkflow('codeql.yml');
  }

  function codeqlJob(workflow: string): WorkflowJob {
    const jobs = parseJobs(workflow);
    expect(
      jobs,
      'codeql.yml must declare exactly one analyze job',
    ).toHaveLength(1);
    expect(jobs[0]?.id, 'codeql.yml analysis job id').toBe('analyze');
    const job = jobs[0];
    if (!job) throw new Error('codeql.yml has no analyze job');
    return job;
  }

  function buildModeProblems(workflow: string): string[] {
    return stepAround(workflow, 'github/codeql-action/init').flatMap((step) => {
      const inputs = stepWithInputs(step);
      const buildMode = inputs['build-mode'];
      if (buildMode === undefined) return [];
      const problems: string[] = [];
      if (buildMode !== 'none') {
        problems.push(`non-none build-mode ${buildMode}`);
      }
      const languageCount = (inputs.languages ?? '')
        .split(',')
        .map((language) => language.trim())
        .filter((language) => language !== '').length;
      if (languageCount > 1) {
        problems.push(
          'explicit build-mode is only allowed on single-language jobs',
        );
      }
      return problems;
    });
  }

  it('is named CodeQL and declares the required trigger set', () => {
    const workflow = codeqlWorkflow();
    expect(workflow).toMatch(/^name:\s*['"]?CodeQL['"]?\s*(?:#.*)?$/m);
    const triggers = parseTriggers(workflow)
      .map((trigger) => trigger.name)
      .sort();
    expect(triggers).toEqual([
      'pull_request',
      'push',
      'schedule',
      'workflow_dispatch',
    ]);
  });

  it('scopes push and pull_request triggers to main', () => {
    const workflow = codeqlWorkflow();
    const triggers = parseTriggers(workflow);
    const push = triggers.find((trigger) => trigger.name === 'push');
    const pullRequest = triggers.find(
      (trigger) => trigger.name === 'pull_request',
    );
    expect(push?.block).toBeDefined();
    expect(pullRequest?.block).toBeDefined();
    expect(branchList(push?.block ?? '')).toEqual(['main']);
    expect(branchList(pullRequest?.block ?? '')).toEqual(['main']);
  });

  it('runs weekly on a cron schedule', () => {
    const workflow = codeqlWorkflow();
    const schedule = parseTriggers(workflow).find(
      (trigger) => trigger.name === 'schedule',
    );
    expect(schedule?.block).toBeDefined();
    const crons = cronEntries(schedule?.block ?? '');
    expect(crons).toHaveLength(1);
    const fields = (crons[0] ?? '').trim().split(/\s+/);
    expect(fields).toHaveLength(5);
    expect(fields[2]).toBe('*');
    expect(fields[3]).toBe('*');
    expect(fields[4]).toMatch(/^(?:1|MON)$/i);
  });

  it('contains no pull_request_target trigger', () => {
    const workflow = codeqlWorkflow();
    expect(stripComments(workflow)).not.toMatch(/\bpull_request_target\b/);
  });

  it('keeps top-level permissions to contents read only', () => {
    const workflow = codeqlWorkflow();
    const block = topPermissionBlock(workflow);
    expect(block).not.toBeNull();
    expect(block?.inline).toBe('');
    expect(block?.malformed).toEqual([]);
    expect(block?.entries).toHaveLength(1);
    expect(permissionMap(block)).toEqual({ contents: 'read' });
  });

  it('grants the analysis job only contents read, security-events write and actions read', () => {
    const workflow = codeqlWorkflow();
    const job = codeqlJob(workflow);
    const block = jobPermissionBlock(workflow, job);
    expect(block).not.toBeNull();
    expect(block?.inline).toBe('');
    expect(block?.malformed).toEqual([]);
    expect(block?.entries).toHaveLength(3);
    expect(permissionMap(block)).toEqual({
      contents: 'read',
      'security-events': 'write',
      actions: 'read',
    });
  });

  it('uses only pinned checkout, init and analyze actions with version comments', () => {
    const workflow = codeqlWorkflow();
    const uses = actionUses(workflow);
    expect(uses).toHaveLength(3);
    expect(uses.filter((line) => !isPinnedUse(line))).toEqual([]);
    expect(actionNames(workflow).sort()).toEqual([
      'actions/checkout',
      'github/codeql-action/analyze',
      'github/codeql-action/init',
    ]);
  });

  it('checks out with persisted credentials disabled', () => {
    const workflow = codeqlWorkflow();
    const checkouts = stepAround(workflow, 'actions/checkout');
    expect(checkouts).toHaveLength(1);
    expect(checkouts[0] ?? '').toMatch(/^\s*persist-credentials:\s+false\s*$/m);
  });

  it('analyzes javascript-typescript and actions', () => {
    const workflow = codeqlWorkflow();
    const initSteps = stepAround(workflow, 'github/codeql-action/init');
    expect(initSteps).toHaveLength(1);
    const inputs = stepWithInputs(initSteps[0] ?? '');
    const languages = (inputs.languages ?? '')
      .split(',')
      .map((language) => language.trim())
      .filter((language) => language !== '')
      .sort();
    expect(languages).toEqual(['actions', 'javascript-typescript']);
  });

  it('selects security-and-quality', () => {
    const workflow = codeqlWorkflow();
    const init = stepAround(workflow, 'github/codeql-action/init')[0] ?? '';
    const inputs = stepWithInputs(init);
    expect(inputs.queries).toBe('security-and-quality');
  });

  it('uses buildless extraction without a non-none build-mode override', () => {
    const workflow = codeqlWorkflow();
    const init = stepAround(workflow, 'github/codeql-action/init')[0] ?? '';
    const inputs = stepWithInputs(init);
    expect(
      inputs['build-mode'] === undefined || inputs['build-mode'] === 'none',
    ).toBe(true);
    expect(buildModeProblems(workflow)).toEqual([]);
  });

  it('rejects a non-none build-mode and an explicit build-mode on the multi-language job', () => {
    const workflow = codeqlWorkflow();
    const nonNone = workflow.replace(
      '          queries: security-and-quality',
      '          queries: security-and-quality\n          build-mode: autobuild',
    );
    expect(nonNone).not.toBe(workflow);
    expect(buildModeProblems(nonNone)).toEqual([
      'non-none build-mode autobuild',
      'explicit build-mode is only allowed on single-language jobs',
    ]);
    const explicitNone = workflow.replace(
      '          queries: security-and-quality',
      '          queries: security-and-quality\n          build-mode: none',
    );
    expect(explicitNone).not.toBe(workflow);
    expect(buildModeProblems(explicitNone)).toEqual([
      'explicit build-mode is only allowed on single-language jobs',
    ]);
    const singleLanguage = workflow
      .replace(
        'languages: javascript-typescript, actions',
        'languages: javascript-typescript',
      )
      .replace(
        '          queries: security-and-quality',
        '          queries: security-and-quality\n          build-mode: none',
      );
    expect(singleLanguage).not.toBe(workflow);
    expect(buildModeProblems(singleLanguage)).toEqual([]);
  });

  it('runs init and analyze once each in order', () => {
    const workflow = codeqlWorkflow();
    const lines = splitLines(workflow);
    const initLine = lines.findIndex((line) =>
      line.includes('github/codeql-action/init'),
    );
    const analyzeLine = lines.findIndex((line) =>
      line.includes('github/codeql-action/analyze'),
    );
    expect(initLine).toBeGreaterThanOrEqual(0);
    expect(analyzeLine).toBeGreaterThanOrEqual(0);
    expect(initLine).toBeLessThan(analyzeLine);
    expect(stepAround(workflow, 'github/codeql-action/init')).toHaveLength(1);
    expect(stepAround(workflow, 'github/codeql-action/analyze')).toHaveLength(
      1,
    );
  });

  it('runs the analysis job on Ubuntu', () => {
    const workflow = codeqlWorkflow();
    const job = codeqlJob(workflow);
    expect(job.block).toMatch(
      /^ {4}runs-on:\s+ubuntu-[A-Za-z0-9._-]+\s*(?:#.*)?$/m,
    );
  });

  it('sets a positive timeout and workflow/ref concurrency with cancel', () => {
    const workflow = codeqlWorkflow();
    const job = codeqlJob(workflow);
    expect(job.block).toMatch(/^ {4}timeout-minutes:\s+[1-9]\d*\s*(?:#.*)?$/m);
    const concurrency = parseConcurrency(workflow);
    expect(concurrency).not.toBeNull();
    expect(concurrency?.group).toContain('github.ref');
    expect(concurrency?.cancel).toBe('true');
  });

  it('has no secret reference, NPM_TOKEN or id-token permission', () => {
    const workflow = codeqlWorkflow();
    const code = stripComments(workflow);
    expect(code).not.toMatch(/\bsecrets\s*(?:\.|\[|:)/i);
    expect(code).not.toMatch(/\bNPM_TOKEN\b/);
    expect(code).not.toMatch(/\bid-token\b/);
    const violations = scanWorkflow(codeqlFile, workflow)
      .filter((violation) =>
        ['secret-scope', 'pull-request-target', 'permission-write'].includes(
          violation.rule,
        ),
      )
      .map((violation) => formatViolation(violation));
    expect(violations).toEqual([]);
  });

  it('passes the shared workflow contract scanner', () => {
    const workflow = codeqlWorkflow();
    expect(
      scanWorkflow(codeqlFile, workflow).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([]);
  });
});
