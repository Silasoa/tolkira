import { isAlias, isMap, isScalar, isSeq } from 'yaml';
import { buildPermissionBlock, extractJobs, walkNode } from './scan.js';
import {
  fileNameOf,
  trimYamlSpace,
  type WorkflowJob,
  type WorkflowViolation,
} from './source.js';
import {
  addUnparsed,
  keyTextOf,
  lineOfNode,
  lineOfOffset,
  pairHasNodeProperty,
  parseWorkflow,
  rawLine,
  scalarText,
  type ScanState,
} from './yaml.js';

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
