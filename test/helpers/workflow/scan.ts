import {
  isAlias,
  isMap,
  isScalar,
  isSeq,
  type Pair,
  type YAMLMap,
  type YAMLSeq,
} from 'yaml';
import {
  trimYamlSpace,
  type PermissionBlock,
  type PermissionEntry,
  type PermissionMalformed,
  type StepInfo,
  type WorkflowJob,
} from './source.js';
import {
  addUnparsed,
  explicitKeyLineOf,
  flowViolationDetail,
  isBlockScalar,
  keyTextOf,
  lineOfNode,
  pairHasNodeProperty,
  propertyLine,
  rawLine,
  scanScalar,
  scanUsesPair,
  scalarText,
  sourceOfNode,
  type ParsedWorkflow,
  type ScanState,
  type WalkContext,
} from './yaml.js';

const simpleFlowSequence = /^\[(?:[A-Za-z0-9_.-]+(?:, [A-Za-z0-9_.-]+)*)?\]$/;
const explicitMappingKeyLine = /^[ \t]*(?:-[ \t]+)*[?:](?:[ \t]|$)/;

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

export function walkNode(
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

export function buildPermissionBlock(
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

export function extractJobs(
  parsed: ParsedWorkflow,
  state: ScanState,
): ExtractedJob[] {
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
