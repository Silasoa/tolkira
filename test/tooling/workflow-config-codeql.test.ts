import { describe, expect, it } from 'vitest';
import {
  formatViolation,
  isPinnedUse,
  requireWorkflow,
  splitLines,
  type WorkflowJob,
} from '../helpers/workflow/source.js';
import {
  actionNames,
  actionUses,
  jobPermissionBlock,
  parseConcurrency,
  parseJobs,
  parseTriggers,
  permissionMap,
  topPermissionBlock,
} from '../helpers/workflow/queries.js';
import { scanWorkflow } from '../helpers/workflow/policy.js';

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

  function initSteps(workflow: string) {
    return codeqlJob(workflow).steps.filter((step) =>
      step.uses?.startsWith('github/codeql-action/init@'),
    );
  }

  function buildModeProblems(workflow: string): string[] {
    return initSteps(workflow).flatMap((step) => {
      const buildMode = step.inputs['build-mode'];
      if (buildMode === undefined) return [];
      const problems: string[] = [];
      if (buildMode !== 'none') {
        problems.push(`non-none build-mode ${buildMode}`);
      }
      const languageCount = (step.inputs.languages ?? '')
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
    expect(push).toBeDefined();
    expect(pullRequest).toBeDefined();
    expect(push?.branches).toEqual(['main']);
    expect(pullRequest?.branches).toEqual(['main']);
  });

  it('runs weekly on a cron schedule', () => {
    const workflow = codeqlWorkflow();
    const schedule = parseTriggers(workflow).find(
      (trigger) => trigger.name === 'schedule',
    );
    expect(schedule).toBeDefined();
    expect(schedule?.crons).toHaveLength(1);
    const fields = (schedule?.crons[0] ?? '').trim().split(/\s+/);
    expect(fields).toHaveLength(5);
    expect(fields[2]).toBe('*');
    expect(fields[3]).toBe('*');
    expect(fields[4]).toMatch(/^(?:1|MON)$/i);
  });

  it('contains no pull_request_target trigger', () => {
    const workflow = codeqlWorkflow();
    expect(
      parseTriggers(workflow).map((trigger) => trigger.name),
    ).not.toContain('pull_request_target');
    expect(
      scanWorkflow(codeqlFile, workflow).filter(
        (violation) => violation.rule === 'pull-request-target',
      ),
    ).toEqual([]);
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
    const checkouts = codeqlJob(workflow).steps.filter((step) =>
      step.uses?.toLowerCase().startsWith('actions/checkout@'),
    );
    expect(checkouts).toHaveLength(1);
    expect(checkouts[0]?.persistCredentialsFalse).toBe(true);
    expect(jobBlock(workflow, 'analyze')).toMatch(
      /^\s*persist-credentials:\s+false\s*$/m,
    );
  });

  it('analyzes javascript-typescript and actions', () => {
    const workflow = codeqlWorkflow();
    const steps = initSteps(workflow);
    expect(steps).toHaveLength(1);
    const languages = (steps[0]?.inputs.languages ?? '')
      .split(',')
      .map((language) => language.trim())
      .filter((language) => language !== '')
      .sort();
    expect(languages).toEqual(['actions', 'javascript-typescript']);
  });

  it('selects security-and-quality', () => {
    const workflow = codeqlWorkflow();
    const steps = initSteps(workflow);
    expect(steps).toHaveLength(1);
    expect(steps[0]?.inputs.queries).toBe('security-and-quality');
  });

  it('uses buildless extraction without a non-none build-mode override', () => {
    const workflow = codeqlWorkflow();
    const steps = initSteps(workflow);
    expect(steps).toHaveLength(1);
    const buildMode = steps[0]?.inputs['build-mode'];
    expect(buildMode === undefined || buildMode === 'none').toBe(true);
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
    const steps = codeqlJob(workflow).steps;
    const init = steps.filter((step) =>
      step.uses?.startsWith('github/codeql-action/init@'),
    );
    const analyze = steps.filter((step) =>
      step.uses?.startsWith('github/codeql-action/analyze@'),
    );
    expect(init).toHaveLength(1);
    expect(analyze).toHaveLength(1);
    expect(init[0]?.line).toBeGreaterThan(0);
    expect(analyze[0]?.line).toBeGreaterThan(init[0]?.line ?? 0);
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
    const job = codeqlJob(workflow);
    expect(workflow).not.toMatch(/\bsecrets\b/i);
    expect(workflow).not.toMatch(/\bNPM_TOKEN\b/);
    expect(workflow).not.toMatch(/\bid-token\b/);
    expect(permissionMap(topPermissionBlock(workflow))).not.toHaveProperty(
      'id-token',
    );
    expect(permissionMap(jobPermissionBlock(workflow, job))).not.toHaveProperty(
      'id-token',
    );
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
