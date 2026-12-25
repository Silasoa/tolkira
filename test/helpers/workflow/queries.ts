import { isMap, isScalar, isSeq } from 'yaml';
import { buildPermissionBlock, extractJobs } from './scan.js';
import {
  type PermissionBlock,
  type TriggerInfo,
  type WorkflowJob,
} from './source.js';
import {
  keyTextOf,
  lineOfNode,
  parseWorkflow,
  rawLine,
  scalarText,
  type ParsedWorkflow,
  type ScanState,
} from './yaml.js';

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
