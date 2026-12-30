import { describe, expect, it } from 'vitest';
import {
  formatViolation,
  isPinnedUse,
  readText,
  requireWorkflow,
  splitLines,
  workflowSources,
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
  workflowKeys,
} from '../helpers/workflow/queries.js';
import { isApprovedWrite, scanWorkflow } from '../helpers/workflow/policy.js';

describe('OpenSSF Scorecard workflow', () => {
  const scorecardFile = '.github/workflows/scorecard.yml';
  const allowedActionNames = [
    'actions/checkout',
    'ossf/scorecard-action',
    'github/codeql-action/upload-sarif',
  ];
  const allowedRunners = [
    'ubuntu-latest',
    'ubuntu-22.04',
    'ubuntu-20.04',
    'ubuntu-18.04',
  ];
  const forbiddenTopLevelKeys = [
    'env',
    'defaults',
    'container',
    'containers',
    'services',
    'cache-mode',
  ];
  const forbiddenJobKeys = [
    'env',
    'defaults',
    'container',
    'containers',
    'services',
  ];
  const expectedJobPermissions: Record<string, string> = {
    contents: 'read',
    'security-events': 'write',
    'id-token': 'write',
  };
  function scorecardWorkflow(): string {
    return requireWorkflow('scorecard.yml');
  }

  function scorecardJob(workflow: string): WorkflowJob {
    const jobs = parseJobs(workflow);
    expect(jobs, 'scorecard.yml must declare exactly one job').toHaveLength(1);
    const job = jobs[0];
    if (!job) throw new Error('scorecard.yml has no job');
    return job;
  }

  function lineNumber(workflow: string, pattern: RegExp, fromLine = 1): number {
    const lines = splitLines(workflow);
    for (
      let index = Math.max(fromLine - 1, 0);
      index < lines.length;
      index += 1
    ) {
      if (pattern.test(lines[index] ?? '')) return index + 1;
    }
    return 1;
  }

  function scorecardViolation(
    rule: string,
    line: number,
    detail: string,
  ): string {
    return `${scorecardFile}:${line}: [${rule}] ${detail}`;
  }

  function jobFieldLine(
    workflow: string,
    job: WorkflowJob,
    key: string,
  ): number {
    const lines = splitLines(workflow);
    const jobLines = splitLines(job.block);
    let childIndent = Number.POSITIVE_INFINITY;
    for (let offset = 1; offset < jobLines.length; offset += 1) {
      const text = lines[job.startLine + offset - 1] ?? '';
      if (text.trim() === '' || text.trimStart().startsWith('#')) continue;
      childIndent = Math.min(
        childIndent,
        text.length - text.trimStart().length,
      );
    }
    const keyPattern = new RegExp(`^(?:["']?)${key}(?:["']?)[ \\t]*:`);
    for (let offset = 1; offset < jobLines.length; offset += 1) {
      const line = job.startLine + offset;
      const text = lines[line - 1] ?? '';
      const indent = text.length - text.trimStart().length;
      if (indent === childIndent && keyPattern.test(text.trimStart())) {
        return line;
      }
    }
    return job.startLine;
  }

  function removeLineAt(workflow: string, line: number): string {
    const lines = splitLines(workflow);
    lines.splice(line - 1, 1);
    return lines.join('\n');
  }

  function replaceLineAt(workflow: string, line: number, text: string): string {
    const lines = splitLines(workflow);
    lines[line - 1] = text;
    return lines.join('\n');
  }

  function addTrigger(
    workflow: string,
    trigger: string,
    body: string[] = [],
  ): string {
    return workflow.replace(/^on:[ \t]*(?:#.*)?$/m, (line) =>
      [line, `  ${trigger}:`, ...body].join('\n'),
    );
  }

  function injectBeforeJobs(workflow: string, lines: string[]): string {
    return workflow.replace(/^jobs:[ \t]*(?:#.*)?$/m, (line) =>
      [...lines, line].join('\n'),
    );
  }

  function injectJobLines(workflow: string, relativeLines: string[]): string {
    return workflow.replace(
      /^([ \t]+)steps:[ \t]*(?:#.*)?$/m,
      (line, indent: string) =>
        [...relativeLines.map((relative) => `${indent}${relative}`), line].join(
          '\n',
        ),
    );
  }

  function replacePushBranches(workflow: string, branches: string): string {
    return workflow.replace(
      /^( {4}branches:[ \t]*)(?:\[main\]|main)([ \t]*(?:#.*)?)$/m,
      `$1${branches}$2`,
    );
  }

  function removePushBranches(workflow: string): string {
    return workflow.replace(
      /^ {4}branches:[ \t]*(?:\[main\]|main)[ \t]*(?:#.*)?\n/m,
      '',
    );
  }

  function addPushFilter(workflow: string, lines: string[]): string {
    return workflow.replace(
      /^([ \t]*)branches:[^\n]*$/m,
      (line, indent: string) =>
        [line, ...lines.map((extra) => `${indent}${extra}`)].join('\n'),
    );
  }

  function removeWorkflowDispatch(workflow: string): string {
    return workflow.replace(/^ {2}workflow_dispatch:[ \t]*(?:#.*)?\n?/m, '');
  }

  function replaceTopPermissions(workflow: string, content: string): string {
    return workflow.replace(
      /^permissions:[ \t]*(?:#.*)?\n(?:[ \t]+[^\n]*\n)+/m,
      content,
    );
  }

  function addJobPermissionEntry(workflow: string, entry: string): string {
    const job = parseJobs(workflow)[0];
    if (!job) throw new Error('scorecard job missing');
    const block = jobPermissionBlock(workflow, job);
    const example = block?.entries[0];
    if (!block || !example) throw new Error('job permissions missing');
    const exampleLine = splitLines(workflow)[example.line - 1] ?? '';
    const indent = exampleLine.slice(
      0,
      exampleLine.length - exampleLine.trimStart().length,
    );
    const lines = splitLines(workflow);
    lines.splice(block.headerLine, 0, `${indent}${entry}`);
    return lines.join('\n');
  }

  function removeJobPermissionEntry(workflow: string, key: string): string {
    const job = parseJobs(workflow)[0];
    if (!job) throw new Error('scorecard job missing');
    const block = jobPermissionBlock(workflow, job);
    const entry = block?.entries.find((item) => item.key === key);
    if (!entry) throw new Error(`missing job permission ${key}`);
    return removeLineAt(workflow, entry.line);
  }

  function setJobPermissionValue(
    workflow: string,
    key: string,
    value: string,
  ): string {
    const job = parseJobs(workflow)[0];
    if (!job) throw new Error('scorecard job missing');
    const block = jobPermissionBlock(workflow, job);
    const entry = block?.entries.find((item) => item.key === key);
    if (!entry) throw new Error(`missing job permission ${key}`);
    const line = splitLines(workflow)[entry.line - 1] ?? '';
    const indent = line.slice(0, line.length - line.trimStart().length);
    return replaceLineAt(workflow, entry.line, `${indent}${key}: ${value}`);
  }

  function removeInputLine(workflow: string, key: string): string {
    return workflow.replace(new RegExp(`^[ \\t]*${key}:[^\\n]*\\n?`, 'm'), '');
  }

  function replaceInputValue(
    workflow: string,
    key: string,
    value: string,
  ): string {
    return workflow.replace(
      new RegExp(`^([ \\t]*)${key}:[^\\n]*$`, 'm'),
      `$1${key}: ${value}`,
    );
  }

  function addInputAfterPublishResults(
    workflow: string,
    lines: string[],
  ): string {
    return workflow.replace(
      /^([ \t]*)publish_results:[^\n]*$/m,
      (line, indent: string) =>
        [line, ...lines.map((extra) => `${indent}${extra}`)].join('\n'),
    );
  }

  function setScorecardInput(
    workflow: string,
    key: string,
    value: string | null,
  ): string {
    const pattern = new RegExp(`^([ \\t]*)${key}:[^\\n]*\\n?`, 'm');
    const existing = pattern.exec(workflow);
    if (value === null) {
      return existing ? workflow.replace(existing[0], '') : workflow;
    }
    if (existing) {
      return workflow.replace(
        existing[0],
        `${existing[1] ?? ''}${key}: ${value}\n`,
      );
    }
    return addInputAfterPublishResults(workflow, [`${key}: ${value}`]);
  }

  function uploadStepRange(workflow: string): {
    startLine: number;
    endLine: number;
    usesLine: number;
    keyIndent: string;
  } | null {
    const job = parseJobs(workflow)[0];
    const step = job?.steps.find((entry) =>
      entry.uses?.startsWith('github/codeql-action/upload-sarif@'),
    );
    if (!job || !step) return null;
    const lines = splitLines(workflow);
    const usesLine = step.usesLine ?? step.line;
    let startLine = usesLine;
    while (
      startLine > job.startLine &&
      !/^\s*-\s/.test(lines[startLine - 1] ?? '')
    ) {
      startLine -= 1;
    }
    const jobEndLine = job.startLine + splitLines(job.block).length - 1;
    let endLine = startLine + 1;
    while (endLine <= jobEndLine && !/^\s*-\s/.test(lines[endLine - 1] ?? '')) {
      endLine += 1;
    }
    const usesText = lines[usesLine - 1] ?? '';
    const leading = usesText.length - usesText.trimStart().length;
    const hasDash = /^\s*-\s/.test(usesText);
    const keyIndent = ' '.repeat(hasDash ? leading + 2 : leading);
    return { startLine, endLine, usesLine, keyIndent };
  }

  function setUploadIf(workflow: string, value: string | null): string {
    const range = uploadStepRange(workflow);
    if (!range) throw new Error('upload-sarif step missing');
    const lines = splitLines(workflow);
    let ifIndex = -1;
    for (
      let index = range.startLine - 1;
      index < range.endLine - 1;
      index += 1
    ) {
      if (/^\s*if\s*:/.test(lines[index] ?? '')) {
        ifIndex = index;
        break;
      }
    }
    if (value === null) {
      if (ifIndex !== -1) lines.splice(ifIndex, 1);
      return lines.join('\n');
    }
    if (ifIndex !== -1) {
      const current = lines[ifIndex] ?? '';
      const indent = current.slice(
        0,
        current.length - current.trimStart().length,
      );
      lines[ifIndex] = `${indent}if: ${value}`;
    } else {
      lines.splice(range.usesLine, 0, `${range.keyIndent}if: ${value}`);
    }
    return lines.join('\n');
  }

  function appendJob(workflow: string, lines: string[]): string {
    return `${workflow.trimEnd()}\n${lines.join('\n')}\n`;
  }

  function secondJob(
    permissionLines: string[],
    stepLines: string[] = ['      - run: echo other'],
  ): string[] {
    return [
      '  second:',
      '    runs-on: ubuntu-latest',
      '    timeout-minutes: 5',
      '    permissions:',
      '      contents: read',
      ...permissionLines.map((entry) => `      ${entry}`),
      '    steps:',
      ...stepLines,
    ];
  }

  function replaceCheckoutWithRun(workflow: string): string {
    return workflow.replace(
      /^([ \t]*(?:-[ \t]+)?)uses:[ \t]+actions\/checkout@[^\n]*$/m,
      '$1run: echo ok',
    );
  }

  function addRunToCheckoutStep(workflow: string): string {
    return workflow.replace(
      /^([ \t]*(?:-[ \t]+)?)uses:[ \t]+actions\/checkout@[^\n]*$/m,
      (line) => {
        const dashMatch = /^([ \t]*)-[ \t]+/.exec(line);
        const indentMatch = /^([ \t]*)/.exec(line);
        const leading = indentMatch?.[1]?.length ?? 0;
        const keyIndent = ' '.repeat(
          dashMatch ? (dashMatch[1]?.length ?? 0) + 2 : leading,
        );
        return `${line}\n${keyIndent}run: echo ok`;
      },
    );
  }

  function removeTopLevelConcurrency(workflow: string): string {
    const blockRemoved = workflow.replace(
      /^concurrency:[ \t]*(?:#.*)?\n(?:[ \t]+[^\n]*\n)*/m,
      '',
    );
    if (blockRemoved !== workflow) return blockRemoved;
    return workflow.replace(/^concurrency:[^\n]*\n?/m, '');
  }

  function triggerViolations(workflow: string): string[] {
    const violations: string[] = [];
    const triggers = parseTriggers(workflow);
    const names = triggers.map((trigger) => trigger.name);
    const onLine = lineNumber(workflow, /^on:[ \t]*(?:#.*)?$/);
    if (!names.includes('push')) {
      violations.push(
        scorecardViolation(
          'scorecard-trigger',
          onLine,
          'missing push trigger for main',
        ),
      );
    } else {
      const push = triggers.find((trigger) => trigger.name === 'push');
      const pushLine = lineNumber(workflow, /^ {2}push:[ \t]*(?:#.*)?$/);
      if (!push || push.branches.length !== 1 || push.branches[0] !== 'main') {
        const branchesLine = lineNumber(workflow, /^ {4}branches:/, pushLine);
        const got =
          push && push.branches.length > 0
            ? push.branches.join(', ')
            : 'all branches';
        violations.push(
          scorecardViolation(
            'scorecard-trigger',
            branchesLine > 1 ? branchesLine : pushLine,
            `push trigger must target main only, got ${got}`,
          ),
        );
      }
      for (const filter of push?.filterKeys ?? []) {
        if (filter === 'branches') continue;
        const escaped = filter.replaceAll(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const line = lineNumber(
          workflow,
          new RegExp(`^ {4}${escaped}:[ \\t]*`),
          pushLine,
        );
        violations.push(
          scorecardViolation(
            'scorecard-trigger',
            line,
            `push trigger must target main only, got ${filter} filter`,
          ),
        );
      }
    }
    if (!names.includes('workflow_dispatch')) {
      violations.push(
        scorecardViolation(
          'scorecard-trigger',
          onLine,
          'missing workflow_dispatch trigger (upstream-experimental)',
        ),
      );
    }
    for (const trigger of triggers) {
      if (trigger.name === 'push' || trigger.name === 'workflow_dispatch') {
        continue;
      }
      const escaped = trigger.name.replaceAll(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const line = lineNumber(
        workflow,
        new RegExp(`^ {2}${escaped}:[ \\t]*(?:#.*)?$`),
      );
      const detail =
        trigger.name === 'schedule'
          ? 'schedule trigger is forbidden: no weekly repository cron (B-073 kept)'
          : `trigger ${trigger.name} is not allowed for public Scorecard publishing`;
      violations.push(scorecardViolation('scorecard-trigger', line, detail));
    }
    return violations;
  }

  function topLevelRestrictionViolations(workflow: string): string[] {
    const keys = workflowKeys(workflow);
    return forbiddenTopLevelKeys
      .filter((key) => keys.includes(key))
      .map((key) => {
        const line = lineNumber(
          workflow,
          new RegExp(`^(?:["']?)${key}(?:["']?)[ \\t]*:`),
        );
        const detail =
          key === 'cache-mode'
            ? 'top-level cache-mode is not allowed (actionlint 1.7.12 rejects it)'
            : `top-level ${key} is forbidden for public Scorecard publishing`;
        return scorecardViolation('scorecard-restriction', line, detail);
      });
  }

  function jobRestrictionViolations(workflow: string): string[] {
    const violations: string[] = [];
    for (const job of parseJobs(workflow)) {
      for (const key of forbiddenJobKeys) {
        if (!job.keys.includes(key)) continue;
        violations.push(
          scorecardViolation(
            'scorecard-restriction',
            jobFieldLine(workflow, job, key),
            `job ${job.id} must not declare ${key}`,
          ),
        );
      }
      if (
        job.runsOn.length !== 1 ||
        !allowedRunners.includes(job.runsOn[0] ?? '')
      ) {
        const got =
          job.runsOn.length === 0 ? 'no runner' : job.runsOn.join(', ');
        violations.push(
          scorecardViolation(
            'scorecard-restriction',
            jobFieldLine(workflow, job, 'runs-on'),
            `job ${job.id} must run on exactly one Ubuntu-hosted runner, got ${got}`,
          ),
        );
      }
      for (const step of job.steps) {
        if (step.run !== null || step.uses === null) {
          violations.push(
            scorecardViolation(
              'scorecard-restriction',
              step.line,
              `job ${job.id} every step must use an approved action, not run`,
            ),
          );
        }
      }
    }
    return violations;
  }

  function singleJobViolations(workflow: string): string[] {
    const jobs = parseJobs(workflow);
    if (jobs.length === 1) return [];
    if (jobs.length === 0) {
      return [
        scorecardViolation(
          'scorecard-job',
          1,
          'missing Scorecard analysis job',
        ),
      ];
    }
    return jobs
      .slice(1)
      .map((job) =>
        scorecardViolation(
          'scorecard-job',
          job.startLine,
          `expected exactly one Scorecard analysis job, found ${jobs.length} (unexpected job ${job.id})`,
        ),
      );
  }

  function jobPermissionViolations(workflow: string): string[] {
    const violations: string[] = [];
    for (const job of parseJobs(workflow)) {
      const block = jobPermissionBlock(workflow, job);
      if (!block) {
        violations.push(
          scorecardViolation(
            'scorecard-permission',
            job.startLine,
            `job ${job.id} is missing job permissions`,
          ),
        );
        continue;
      }
      if (block.inline !== '') {
        violations.push(
          scorecardViolation(
            'scorecard-permission',
            block.headerLine,
            `job ${job.id} must use a block permission mapping`,
          ),
        );
      }
      for (const malformed of block.malformed) {
        violations.push(
          scorecardViolation(
            'scorecard-permission',
            malformed.line,
            `job ${job.id} has malformed permission entry: ${malformed.text}`,
          ),
        );
      }
      const map = permissionMap(block);
      for (const [key, expected] of Object.entries(expectedJobPermissions)) {
        if (!(key in map)) {
          violations.push(
            scorecardViolation(
              'scorecard-permission',
              block.headerLine,
              `job ${job.id} is missing permission ${key}: ${expected}`,
            ),
          );
          continue;
        }
        if (map[key] !== expected) {
          const entry = block.entries.find((item) => item.key === key);
          violations.push(
            scorecardViolation(
              'scorecard-permission',
              entry?.line ?? block.headerLine,
              `job ${job.id} permission ${key} must be ${expected}, got ${map[key]}`,
            ),
          );
        }
      }
      for (const entry of block.entries) {
        if (entry.key in expectedJobPermissions) continue;
        violations.push(
          scorecardViolation(
            'scorecard-permission',
            entry.line,
            `job ${job.id} must not grant ${entry.key}: ${entry.value} (actions: read is not required for public repositories)`,
          ),
        );
      }
    }
    return violations;
  }

  function actionContractViolations(workflow: string): string[] {
    const violations: string[] = [];
    const lines = splitLines(workflow);
    let searchFrom = 0;
    for (const raw of actionUses(workflow)) {
      let index = -1;
      for (let position = searchFrom; position < lines.length; position += 1) {
        if (lines[position] === raw) {
          index = position;
          break;
        }
      }
      const line = index === -1 ? 1 : index + 1;
      if (index !== -1) searchFrom = index + 1;
      const match = /^[ \t]*(?:-[ \t]+)?uses[ \t]*:[ \t]+(\S+)(.*)$/.exec(raw);
      if (!match) continue;
      const reference = match[1] ?? '';
      const tail = (match[2] ?? '').trimEnd();
      const [name = '', sha = '', ...rest] = reference.split('@');
      if (!allowedActionNames.includes(name)) {
        violations.push(
          scorecardViolation(
            'scorecard-action',
            line,
            `action ${name} is not in the approved Scorecard allowlist`,
          ),
        );
        continue;
      }
      if (rest.length > 0 || !/^[0-9a-f]{40}$/.test(sha)) {
        violations.push(
          scorecardViolation(
            'scorecard-action',
            line,
            `${name} must pin a 40-hex commit SHA, got ${reference}`,
          ),
        );
      }
      if (tail === '') {
        violations.push(
          scorecardViolation(
            'scorecard-action',
            line,
            `${name} must include a # vX.Y.Z version comment`,
          ),
        );
        continue;
      }
      if (!/^[ \t]+#[ \t]+v\d+\.\d+\.\d+$/.test(tail)) {
        violations.push(
          scorecardViolation(
            'scorecard-action',
            line,
            `${name} version comment must be # vX.Y.Z, got ${tail.trim()}`,
          ),
        );
      }
    }
    return violations;
  }

  function scorecardInputViolations(workflow: string): string[] {
    const violations: string[] = [];
    const jobs = parseJobs(workflow);
    const steps = jobs.flatMap((job) =>
      job.steps.filter((step) =>
        step.uses?.startsWith('ossf/scorecard-action@'),
      ),
    );
    if (steps.length !== 1) {
      return [
        scorecardViolation(
          'scorecard-input',
          jobs[0]?.startLine ?? 1,
          `expected one ossf/scorecard-action step, found ${steps.length}`,
        ),
      ];
    }
    const step = steps[0];
    if (!step) throw new Error('scorecard step missing');
    const line = step.usesLine ?? step.line;
    const expectedInputs: [string, string][] = [
      ['results_file', 'results.sarif'],
      ['results_format', 'sarif'],
      ['publish_results', 'true'],
    ];
    for (const [key, value] of expectedInputs) {
      const actual = step.inputs[key];
      if (actual === undefined) {
        violations.push(
          scorecardViolation(
            'scorecard-input',
            line,
            `ossf/scorecard-action is missing input ${key}: ${value}`,
          ),
        );
        continue;
      }
      if (actual !== value) {
        const inputLine = lineNumber(
          workflow,
          new RegExp(`^[ \\t]*${key}[ \\t]*:`),
          step.line,
        );
        violations.push(
          scorecardViolation(
            'scorecard-input',
            inputLine,
            `ossf/scorecard-action input ${key} must be ${value}, got ${actual}`,
          ),
        );
      }
    }
    for (const key of Object.keys(step.inputs)) {
      if (!key.startsWith('internal_')) continue;
      const inputLine = lineNumber(
        workflow,
        new RegExp(`^[ \\t]*${key}[ \\t]*:`),
        step.line,
      );
      violations.push(
        scorecardViolation(
          'scorecard-input',
          inputLine,
          `ossf/scorecard-action must not set testing input ${key}`,
        ),
      );
    }
    const publishError = step.inputs.fail_on_publish_error;
    if (
      publishError !== undefined &&
      publishError !== 'true' &&
      publishError !== 'false'
    ) {
      const inputLine = lineNumber(
        workflow,
        /^[ \t]*fail_on_publish_error[ \t]*:/,
        step.line,
      );
      violations.push(
        scorecardViolation(
          'scorecard-input',
          inputLine,
          `fail_on_publish_error must be true or false, got ${publishError}`,
        ),
      );
    }
    return violations;
  }

  function uploadWiringViolations(workflow: string): string[] {
    const violations: string[] = [];
    const job = parseJobs(workflow)[0];
    if (!job) {
      return [
        scorecardViolation('scorecard-upload', 1, 'missing Scorecard job'),
      ];
    }
    const scorecardSteps = job.steps.filter((step) =>
      step.uses?.startsWith('ossf/scorecard-action@'),
    );
    const uploadSteps = job.steps.filter((step) =>
      step.uses?.startsWith('github/codeql-action/upload-sarif@'),
    );
    const scorecardStep = scorecardSteps[0];
    const uploadStep = uploadSteps[0];
    if (scorecardSteps.length !== 1) {
      violations.push(
        scorecardViolation(
          'scorecard-upload',
          scorecardStep?.line ?? job.startLine,
          `expected one ossf/scorecard-action step, found ${scorecardSteps.length}`,
        ),
      );
    }
    if (uploadSteps.length !== 1) {
      violations.push(
        scorecardViolation(
          'scorecard-upload',
          job.startLine,
          `expected one github/codeql-action/upload-sarif step, found ${uploadSteps.length}`,
        ),
      );
    }
    if (scorecardStep && uploadStep) {
      if (uploadStep.line < scorecardStep.line) {
        violations.push(
          scorecardViolation(
            'scorecard-upload',
            uploadStep.line,
            'upload-sarif must run after scorecard-action so results.sarif exists before publish/upload',
          ),
        );
      }
      const expectedFile = scorecardStep.inputs.results_file ?? 'results.sarif';
      const actualFile = uploadStep.inputs.sarif_file;
      if (actualFile === undefined) {
        violations.push(
          scorecardViolation(
            'scorecard-upload',
            uploadStep.usesLine ?? uploadStep.line,
            `upload-sarif is missing input sarif_file: ${expectedFile}`,
          ),
        );
      } else if (actualFile !== expectedFile) {
        const inputLine = lineNumber(
          workflow,
          /^[ \t]*sarif_file[ \t]*:/,
          uploadStep.line,
        );
        violations.push(
          scorecardViolation(
            'scorecard-upload',
            inputLine,
            `upload-sarif sarif_file must be ${expectedFile}, got ${actualFile}`,
          ),
        );
      }
      if (
        scorecardStep.inputs.fail_on_publish_error === 'true' &&
        !/always\s*\(\s*\)/.test(uploadStep.if ?? '')
      ) {
        violations.push(
          scorecardViolation(
            'scorecard-upload',
            uploadStep.usesLine ?? uploadStep.line,
            'fail_on_publish_error: true needs if: always() on upload-sarif because results.sarif is written before publishing',
          ),
        );
      }
    }
    return violations;
  }

  function defaultBranchGuardViolations(workflow: string): string[] {
    const jobs = parseJobs(workflow);
    if (jobs.length !== 1) {
      return [
        scorecardViolation(
          'scorecard-guard',
          jobs[1]?.startLine ?? 1,
          `expected one guarded Scorecard job, found ${jobs.length}`,
        ),
      ];
    }
    const job = jobs[0];
    if (!job) {
      return [
        scorecardViolation('scorecard-guard', 1, 'missing Scorecard job'),
      ];
    }
    const condition = (job.if ?? '').trim();
    const expression =
      condition.startsWith('${{') && condition.endsWith('}}')
        ? condition.slice(3, -2).trim()
        : condition;
    if (
      /^(?:github\.event\.repository\.default_branch\s*==\s*github\.ref_name|github\.ref_name\s*==\s*github\.event\.repository\.default_branch)$/.test(
        expression,
      )
    ) {
      return [];
    }
    return [
      scorecardViolation(
        'scorecard-guard',
        jobFieldLine(workflow, job, 'if'),
        `job ${job.id} must guard publishing to the default branch (github.event.repository.default_branch == github.ref_name)`,
      ),
    ];
  }

  it('exists, is scanned with every workflow and keeps existing workflows clean', () => {
    const workflow = scorecardWorkflow();
    expect(workflow.trim()).not.toBe('');
    expect(workflowSources().map((source) => source.name)).toContain(
      'scorecard.yml',
    );
    expect(
      workflowSources().flatMap((source) =>
        scanWorkflow(source.relativePath, source.text).map((violation) =>
          formatViolation(violation),
        ),
      ),
    ).toEqual([]);
    for (const name of [
      'ci.yml',
      'codeql.yml',
      'container-smoke.yml',
      'release.yml',
    ]) {
      expect(
        scanWorkflow(`.github/workflows/${name}`, requireWorkflow(name)),
        name,
      ).toEqual([]);
    }
    expect(
      scanWorkflow(scorecardFile, workflow).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([]);
  });

  it('declares only push to main and workflow_dispatch triggers with no schedule or pull requests', () => {
    const workflow = scorecardWorkflow();
    const triggers = parseTriggers(workflow);
    expect(triggers.map((trigger) => trigger.name).sort()).toEqual([
      'push',
      'workflow_dispatch',
    ]);
    const push = triggers.find((trigger) => trigger.name === 'push');
    expect(push).toBeDefined();
    expect(push?.branches).toEqual(['main']);
    expect(triggers.flatMap((trigger) => trigger.crons)).toEqual([]);
    expect(triggers.map((trigger) => trigger.name)).not.toContain('schedule');
    expect(triggers.map((trigger) => trigger.name)).not.toContain(
      'pull_request',
    );
    expect(triggers.map((trigger) => trigger.name)).not.toContain(
      'pull_request_target',
    );
    expect(triggerViolations(workflow)).toEqual([]);
  });

  it('rejects forbidden trigger mutations with file and line context', () => {
    const workflow = scorecardWorkflow();
    const forbidden: [string, string[]][] = [
      ['schedule', ["    - cron: '15 14 * * 0'"]],
      ['pull_request', []],
      ['pull_request_target', []],
      ['branch_protection_rule', []],
    ];
    for (const [name, body] of forbidden) {
      const mutated = addTrigger(workflow, name, body);
      expect(mutated, name).not.toBe(workflow);
      const line = lineNumber(
        mutated,
        new RegExp(`^ {2}${name}:[ \\t]*(?:#.*)?$`),
      );
      const detail =
        name === 'schedule'
          ? 'schedule trigger is forbidden: no weekly repository cron (B-073 kept)'
          : `trigger ${name} is not allowed for public Scorecard publishing`;
      expect(triggerViolations(mutated), name).toEqual([
        scorecardViolation('scorecard-trigger', line, detail),
      ]);
      if (name === 'pull_request_target') {
        expect(
          scanWorkflow(scorecardFile, mutated)
            .filter((violation) => violation.rule === 'pull-request-target')
            .map((violation) => formatViolation(violation)),
          name,
        ).toEqual([
          `${scorecardFile}:${line}: [pull-request-target] pull_request_target is forbidden`,
        ]);
      }
    }
    const withoutDispatch = removeWorkflowDispatch(workflow);
    expect(withoutDispatch).not.toBe(workflow);
    const onLine = lineNumber(withoutDispatch, /^on:[ \t]*(?:#.*)?$/);
    expect(triggerViolations(withoutDispatch)).toEqual([
      scorecardViolation(
        'scorecard-trigger',
        onLine,
        'missing workflow_dispatch trigger (upstream-experimental)',
      ),
    ]);
    for (const [branches, got] of [
      ['[dev]', 'dev'],
      ['[main, dev]', 'main, dev'],
    ] as const) {
      const mutated = replacePushBranches(workflow, branches);
      expect(mutated, branches).not.toBe(workflow);
      const line = lineNumber(mutated, /^ {4}branches:/);
      expect(triggerViolations(mutated), branches).toEqual([
        scorecardViolation(
          'scorecard-trigger',
          line,
          `push trigger must target main only, got ${got}`,
        ),
      ]);
    }
    const noBranches = removePushBranches(workflow);
    expect(noBranches).not.toBe(workflow);
    expect(triggerViolations(noBranches)).toEqual([
      scorecardViolation(
        'scorecard-trigger',
        lineNumber(noBranches, /^ {2}push:/),
        'push trigger must target main only, got all branches',
      ),
    ]);
    for (const [filter, line] of [
      ['branches-ignore', 'branches-ignore: [dev]'],
      ['tags', "tags: ['v*']"],
    ] as const) {
      const mutated = addPushFilter(workflow, [line]);
      expect(mutated, filter).not.toBe(workflow);
      const filterLine = lineNumber(
        mutated,
        new RegExp(`^ {4}${filter}:[ \\t]*`),
      );
      expect(triggerViolations(mutated), filter).toEqual([
        scorecardViolation(
          'scorecard-trigger',
          filterLine,
          `push trigger must target main only, got ${filter} filter`,
        ),
      ]);
    }
  });

  it('documents the experimental workflow_dispatch limitation without a weekly cron', () => {
    const workflow = scorecardWorkflow();
    const documents = [
      workflow,
      readText('SECURITY.md'),
      readText('CONTRIBUTING.md'),
      readText('docs/ARCHITECTURE.md'),
    ];
    const documented = documents.some(
      (text) =>
        /scorecard/i.test(text) &&
        /workflow_dispatch/i.test(text) &&
        /experimental/i.test(text),
    );
    expect(
      documented,
      'Scorecard docs must state that workflow_dispatch is upstream-experimental',
    ).toBe(true);
    expect(
      parseTriggers(workflow).map((trigger) => trigger.name),
    ).not.toContain('schedule');
  });

  it('keeps top-level permissions at contents read only with no top-level env, defaults, containers or cache-mode', () => {
    const workflow = scorecardWorkflow();
    const block = topPermissionBlock(workflow);
    expect(block).not.toBeNull();
    expect(block?.inline).toBe('');
    expect(block?.malformed).toEqual([]);
    expect(block?.entries).toHaveLength(1);
    expect(permissionMap(block)).toEqual({ contents: 'read' });
    const keys = workflowKeys(workflow);
    for (const key of forbiddenTopLevelKeys) {
      expect(keys, key).not.toContain(key);
    }
    expect(topLevelRestrictionViolations(workflow)).toEqual([]);
    expect(
      scanWorkflow(scorecardFile, workflow)
        .filter((violation) => violation.rule === 'top-level-permissions')
        .map((violation) => formatViolation(violation)),
    ).toEqual([]);
  });

  it('rejects top-level write permissions and forbidden top-level keys with file and line context', () => {
    const workflow = scorecardWorkflow();
    const writeContents = replaceTopPermissions(
      workflow,
      'permissions:\n  contents: write\n',
    );
    expect(writeContents).not.toBe(workflow);
    const contentsLine = lineNumber(
      writeContents,
      /^[ \t]+contents:[ \t]+write$/m,
    );
    expect(
      scanWorkflow(scorecardFile, writeContents)
        .filter((violation) => violation.rule === 'top-level-permissions')
        .map((violation) => formatViolation(violation)),
    ).toEqual([
      `${scorecardFile}:${contentsLine}: [top-level-permissions] top-level permission must be contents: read only, got contents: write`,
    ]);
    const writeAll = replaceTopPermissions(
      workflow,
      'permissions: write-all\n',
    );
    expect(writeAll).not.toBe(workflow);
    const permissionsLine = lineNumber(writeAll, /^permissions:/);
    expect(
      scanWorkflow(scorecardFile, writeAll)
        .filter((violation) => violation.rule === 'top-level-permissions')
        .map((violation) => formatViolation(violation)),
    ).toEqual([
      `${scorecardFile}:${permissionsLine}: [top-level-permissions] top-level permissions must be the contents: read block, got write-all`,
    ]);
    const mutations: [string, string[], string][] = [
      [
        'env',
        ['env:', '  SCORECARD_FLAG: x'],
        'top-level env is forbidden for public Scorecard publishing',
      ],
      [
        'defaults',
        ['defaults:', '  run:', '    shell: bash'],
        'top-level defaults is forbidden for public Scorecard publishing',
      ],
      [
        'container',
        ['container: node:22'],
        'top-level container is forbidden for public Scorecard publishing',
      ],
      [
        'containers',
        ['containers:', '  node: x'],
        'top-level containers is forbidden for public Scorecard publishing',
      ],
      [
        'services',
        ['services:', '  redis:', '    image: redis:7'],
        'top-level services is forbidden for public Scorecard publishing',
      ],
      [
        'cache-mode',
        ['cache-mode: none'],
        'top-level cache-mode is not allowed (actionlint 1.7.12 rejects it)',
      ],
    ];
    for (const [key, lines, detail] of mutations) {
      const mutated = injectBeforeJobs(workflow, lines);
      expect(mutated, key).not.toBe(workflow);
      const line = lineNumber(
        mutated,
        new RegExp(`^(?:["']?)${key}(?:["']?)[ \\t]*:`),
      );
      expect(topLevelRestrictionViolations(mutated), key).toEqual([
        scorecardViolation('scorecard-restriction', line, detail),
      ]);
    }
    const quotedEnv = injectBeforeJobs(workflow, ['"env":', '  X: y']);
    expect(quotedEnv).not.toBe(workflow);
    const quotedLine = lineNumber(quotedEnv, /^"env":[ \t]*$/m);
    expect(topLevelRestrictionViolations(quotedEnv)).toEqual([
      scorecardViolation(
        'scorecard-restriction',
        quotedLine,
        'top-level env is forbidden for public Scorecard publishing',
      ),
    ]);
  });

  it('declares one Ubuntu-hosted job with no job env, defaults, containers, services or run steps', () => {
    const workflow = scorecardWorkflow();
    const job = scorecardJob(workflow);
    expect(job.runsOn).toHaveLength(1);
    expect(allowedRunners).toContain(job.runsOn[0]);
    for (const key of forbiddenJobKeys) {
      expect(job.keys, key).not.toContain(key);
    }
    expect(job.keys).not.toContain('cache-mode');
    expect(job.steps.length).toBeGreaterThan(0);
    for (const step of job.steps) {
      expect(step.uses, `step at line ${step.line}`).not.toBeNull();
      expect(step.run, `step at line ${step.line}`).toBeNull();
    }
    expect(jobRestrictionViolations(workflow)).toEqual([]);
    expect(singleJobViolations(workflow)).toEqual([]);
  });

  it('rejects job env, defaults, containers, services, runner drift and run steps with file and line context', () => {
    const workflow = scorecardWorkflow();
    const forbidden: [string, string[]][] = [
      ['env', ['env:', '  SCORECARD_FLAG: x']],
      ['defaults', ['defaults:', '  run:', '    shell: bash']],
      ['container', ['container: node:22']],
      ['containers', ['containers:', '  node: x']],
      ['services', ['services:', '  redis:', '    image: redis:7']],
    ];
    for (const [key, lines] of forbidden) {
      const mutated = injectJobLines(workflow, lines);
      expect(mutated, key).not.toBe(workflow);
      const job = parseJobs(mutated)[0];
      const line = lineNumber(mutated, new RegExp(`^[ \\t]+${key}:[ \\t]*`));
      expect(jobRestrictionViolations(mutated), key).toEqual([
        scorecardViolation(
          'scorecard-restriction',
          line,
          `job ${job?.id ?? ''} must not declare ${key}`,
        ),
      ]);
    }

    const originalJob = scorecardJob(workflow);
    for (const label of allowedRunners) {
      const mutated = workflow.replace(
        /^([ \t]+)runs-on:[^\n]*$/m,
        `$1runs-on: ${label}`,
      );
      if (label !== originalJob.runsOn[0]) {
        expect(mutated, label).not.toBe(workflow);
      }
      expect(jobRestrictionViolations(mutated), label).toEqual([]);
    }
    const invalidRunners: [string, string][] = [
      ['windows-latest', 'windows-latest'],
      ['macos-latest', 'macos-latest'],
      ['self-hosted', 'self-hosted'],
      ['ubuntu-24.04', 'ubuntu-24.04'],
      ['[ubuntu-latest, ubuntu-22.04]', 'ubuntu-latest, ubuntu-22.04'],
    ];
    for (const [value, got] of invalidRunners) {
      const mutated = workflow.replace(
        /^([ \t]+)runs-on:[^\n]*$/m,
        `$1runs-on: ${value}`,
      );
      expect(mutated, value).not.toBe(workflow);
      const job = parseJobs(mutated)[0];
      const line = lineNumber(mutated, /^[ \t]+runs-on:/);
      expect(jobRestrictionViolations(mutated), value).toEqual([
        scorecardViolation(
          'scorecard-restriction',
          line,
          `job ${job?.id ?? ''} must run on exactly one Ubuntu-hosted runner, got ${got}`,
        ),
      ]);
    }

    const runOnly = replaceCheckoutWithRun(workflow);
    expect(runOnly).not.toBe(workflow);
    const runJob = parseJobs(runOnly)[0];
    const runStep = runJob?.steps.find((step) => step.run !== null);
    expect(runStep, 'run step').toBeDefined();
    expect(jobRestrictionViolations(runOnly)).toEqual([
      scorecardViolation(
        'scorecard-restriction',
        runStep?.line ?? 1,
        `job ${runJob?.id ?? ''} every step must use an approved action, not run`,
      ),
    ]);

    const runWithUses = addRunToCheckoutStep(workflow);
    expect(runWithUses).not.toBe(workflow);
    const mixedJob = parseJobs(runWithUses)[0];
    const mixedStep = mixedJob?.steps.find((step) => step.run !== null);
    expect(mixedStep, 'mixed step').toBeDefined();
    expect(jobRestrictionViolations(runWithUses)).toEqual([
      scorecardViolation(
        'scorecard-restriction',
        mixedStep?.line ?? 1,
        `job ${mixedJob?.id ?? ''} every step must use an approved action, not run`,
      ),
    ]);
  });

  it('adds the default-branch job guard and rejects a missing or altered guard', () => {
    const workflow = scorecardWorkflow();
    const job = scorecardJob(workflow);
    expect(defaultBranchGuardViolations(workflow)).toEqual([]);
    const guardLine = jobFieldLine(workflow, job, 'if');
    expect(splitLines(workflow)[guardLine - 1]).toMatch(/^\s+if:/);
    const detail = `job ${job.id} must guard publishing to the default branch (github.event.repository.default_branch == github.ref_name)`;

    const removed = removeLineAt(workflow, guardLine);
    expect(defaultBranchGuardViolations(removed)).toEqual([
      scorecardViolation('scorecard-guard', job.startLine, detail),
    ]);

    const guardText = splitLines(workflow)[guardLine - 1] ?? '';
    const indent = guardText.slice(
      0,
      guardText.length - guardText.trimStart().length,
    );
    const altered = replaceLineAt(
      workflow,
      guardLine,
      `${indent}if: \${{ github.ref_name == 'dev' }}`,
    );
    expect(defaultBranchGuardViolations(altered)).toEqual([
      scorecardViolation('scorecard-guard', guardLine, detail),
    ]);

    const orTrue = replaceLineAt(
      workflow,
      guardLine,
      `${indent}if: \${{ github.event.repository.default_branch == github.ref_name || true }}`,
    );
    expect(defaultBranchGuardViolations(orTrue)).toEqual([
      scorecardViolation('scorecard-guard', guardLine, detail),
    ]);

    const bare = replaceLineAt(
      workflow,
      guardLine,
      `${indent}if: github.event.repository.default_branch == github.ref_name`,
    );
    expect(defaultBranchGuardViolations(bare)).toEqual([]);
  });

  it('grants the analysis job exactly contents read, security-events write and id-token write', () => {
    const workflow = scorecardWorkflow();
    const job = scorecardJob(workflow);
    const block = jobPermissionBlock(workflow, job);
    expect(block).not.toBeNull();
    expect(block?.inline).toBe('');
    expect(block?.malformed).toEqual([]);
    expect(block?.entries).toHaveLength(3);
    expect(permissionMap(block)).toEqual(expectedJobPermissions);
    expect(permissionMap(block)).not.toHaveProperty('actions');
    expect(job.keys).not.toContain('id-token');
    expect(jobPermissionViolations(workflow)).toEqual([]);
  });

  it('rejects job permission drift with file and line context', () => {
    const workflow = scorecardWorkflow();
    const job = scorecardJob(workflow);

    const withActionsRead = addJobPermissionEntry(workflow, 'actions: read');
    expect(withActionsRead).not.toBe(workflow);
    const actionsReadLine = lineNumber(
      withActionsRead,
      /^[ \t]+actions:[ \t]+read/,
    );
    expect(jobPermissionViolations(withActionsRead)).toEqual([
      scorecardViolation(
        'scorecard-permission',
        actionsReadLine,
        `job ${job.id} must not grant actions: read (actions: read is not required for public repositories)`,
      ),
    ]);

    const withoutIdToken = removeJobPermissionEntry(workflow, 'id-token');
    expect(withoutIdToken).not.toBe(workflow);
    const mutatedJob = parseJobs(withoutIdToken)[0];
    const headerLine =
      mutatedJob && jobPermissionBlock(withoutIdToken, mutatedJob)?.headerLine;
    expect(jobPermissionViolations(withoutIdToken)).toEqual([
      scorecardViolation(
        'scorecard-permission',
        headerLine ?? 1,
        `job ${job.id} is missing permission id-token: write`,
      ),
    ]);

    const securityRead = setJobPermissionValue(
      workflow,
      'security-events',
      'read',
    );
    expect(securityRead).not.toBe(workflow);
    const securityLine = lineNumber(
      securityRead,
      /^[ \t]+security-events:[ \t]+read/,
    );
    expect(jobPermissionViolations(securityRead)).toEqual([
      scorecardViolation(
        'scorecard-permission',
        securityLine,
        `job ${job.id} permission security-events must be write, got read`,
      ),
    ]);

    for (const entry of [
      'contents: write',
      'actions: write',
      'checks: write',
    ]) {
      const mutated = addJobPermissionEntry(workflow, entry);
      expect(mutated, entry).not.toBe(workflow);
      const key = entry.split(':')[0] ?? '';
      const line = lineNumber(
        mutated,
        new RegExp(`^[ \\t]+${key}:[ \\t]+write`),
      );
      const violations = scanWorkflow(scorecardFile, mutated)
        .filter((violation) => violation.rule === 'permission-write')
        .map((violation) => formatViolation(violation));
      expect(violations, entry).toEqual([
        `${scorecardFile}:${line}: [permission-write] unexpected write permission ${entry} in job ${job.id}`,
      ]);
    }
  });

  it('grants id-token write only to the Scorecard, release attest and release publish jobs', () => {
    const workflow = scorecardWorkflow();
    const job = scorecardJob(workflow);
    const scopes = workflowSources().flatMap((source) =>
      parseJobs(source.text).flatMap((entry) => {
        const block = jobPermissionBlock(source.text, entry);
        return block?.entries.some(
          (permission) =>
            permission.key === 'id-token' && permission.value === 'write',
        )
          ? [`${source.name}#${entry.id}`]
          : [];
      }),
    );
    expect(scopes.sort()).toEqual(
      [
        'release.yml#attest',
        'release.yml#publish',
        `scorecard.yml#${job.id}`,
      ].sort(),
    );
    expect(
      parseJobs(workflow).flatMap((entry) =>
        isApprovedWrite(scorecardFile, entry, 'id-token') ? [] : [entry.id],
      ),
    ).toEqual([]);
    const releaseWorkflow = requireWorkflow('release.yml');
    const releaseIdTokenJobs = parseJobs(releaseWorkflow).filter(
      (entry) =>
        permissionMap(jobPermissionBlock(releaseWorkflow, entry))[
          'id-token'
        ] === 'write',
    );
    expect(releaseIdTokenJobs.map((entry) => entry.id)).toEqual([
      'attest',
      'publish',
    ]);
    const publishJob = releaseIdTokenJobs.find(
      (entry) => entry.id === 'publish',
    );
    expect(publishJob, 'release publish job').toBeDefined();
    if (!publishJob) throw new Error('release publish job missing');
    expect(
      permissionMap(jobPermissionBlock(releaseWorkflow, publishJob)),
    ).toEqual({ contents: 'read', 'id-token': 'write' });
  });

  it('rejects id-token or security-events writes on another job and a second Scorecard job', () => {
    const workflow = scorecardWorkflow();
    for (const entry of ['id-token: write', 'security-events: write']) {
      const mutated = appendJob(workflow, secondJob([entry]));
      expect(mutated, entry).not.toBe(workflow);
      const secondLine = lineNumber(mutated, /^ {2}second:/);
      const key = entry.split(':')[0] ?? '';
      const line = lineNumber(
        mutated,
        new RegExp(`^[ \\t]+${key}:[ \\t]+write`),
        secondLine,
      );
      expect(
        scanWorkflow(scorecardFile, mutated)
          .filter((violation) => violation.rule === 'permission-write')
          .map((violation) => formatViolation(violation)),
        entry,
      ).toEqual([
        `${scorecardFile}:${line}: [permission-write] unexpected write permission ${entry} in job second`,
      ]);
    }

    const duplicateScorecardJob = appendJob(
      workflow,
      secondJob(
        ['security-events: write', 'id-token: write'],
        [`      - uses: ossf/scorecard-action@${'a'.repeat(40)} # v2.4.0`],
      ),
    );
    expect(duplicateScorecardJob).not.toBe(workflow);
    expect(scanWorkflow(scorecardFile, duplicateScorecardJob)).toEqual([]);
    const secondLine = lineNumber(duplicateScorecardJob, /^ {2}second:/);
    expect(singleJobViolations(duplicateScorecardJob)).toEqual([
      scorecardViolation(
        'scorecard-job',
        secondLine,
        'expected exactly one Scorecard analysis job, found 2 (unexpected job second)',
      ),
    ]);
  });

  it('uses only the three approved actions with 40-hex pins and version comments', () => {
    const workflow = scorecardWorkflow();
    const job = scorecardJob(workflow);
    const uses = actionUses(workflow);
    expect(uses).toHaveLength(3);
    expect(uses.filter((line) => !isPinnedUse(line))).toEqual([]);
    expect(actionNames(workflow).sort()).toEqual(
      [...allowedActionNames].sort(),
    );
    expect(actionContractViolations(workflow)).toEqual([]);
    const parsed = uses.map((line) => {
      const match =
        /uses[ \t]*:[ \t]+(\S+)[ \t]+#[ \t]+(v\d+\.\d+\.\d+)[ \t]*$/.exec(
          line.trim(),
        );
      expect(match, line).not.toBeNull();
      expect(match?.[1] ?? '').toMatch(
        new RegExp(`^(${allowedActionNames.join('|')})@[0-9a-f]{40}$`),
      );
      return `${match?.[1] ?? ''} # ${match?.[2] ?? ''}`;
    });
    expect(parsed).toHaveLength(allowedActionNames.length);
    expect(
      job.steps
        .map((step) => step.uses)
        .filter((candidate) => candidate !== null)
        .map((candidate) => candidate.split('@')[0] ?? '')
        .sort(),
    ).toEqual([...allowedActionNames].sort());
  });

  it('accepts Dependabot-style updated 40-hex pins and version comments', () => {
    const workflow = scorecardWorkflow();
    const updated = workflow.replaceAll(
      /(uses:[ \t]+(?:actions\/checkout|ossf\/scorecard-action|github\/codeql-action\/upload-sarif)@)([0-9a-f]{40})( # )(v\d+\.\d+\.\d+)/g,
      (
        _match,
        prefix: string,
        sha: string,
        separator: string,
        version: string,
      ) => {
        const nextSha =
          sha === 'f'.repeat(40) ? 'e'.repeat(40) : 'f'.repeat(40);
        const nextVersion = version.replace(
          /^v(\d+)\.(\d+)\.(\d+)$/,
          (_v, major: string) => `v${Number(major) + 1}.0.0`,
        );
        return `${prefix}${nextSha}${separator}${nextVersion}`;
      },
    );
    expect(updated).not.toBe(workflow);
    expect(actionContractViolations(updated)).toEqual([]);
    expect(
      scanWorkflow(scorecardFile, updated).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([]);
  });

  it('rejects unpinned actions, bad pin/comment formats and unapproved actions with file and line context', () => {
    const workflow = scorecardWorkflow();

    const unpinned = workflow.replace(
      /actions\/checkout@[0-9a-f]{40}(?: # v\d+\.\d+\.\d+)?/,
      'actions/checkout@v7',
    );
    expect(unpinned).not.toBe(workflow);
    const unpinnedLine = lineNumber(unpinned, /uses:.*actions\/checkout@v7/);
    const unpinnedRaw = splitLines(unpinned)[unpinnedLine - 1]?.trim() ?? '';
    expect(
      scanWorkflow(scorecardFile, unpinned)
        .filter((violation) => violation.rule === 'action-pin')
        .map((violation) => formatViolation(violation)),
    ).toEqual([
      `${scorecardFile}:${unpinnedLine}: [action-pin] action is not a 40-hex pin with a version comment: ${unpinnedRaw}`,
    ]);
    expect(actionContractViolations(unpinned)).toEqual([
      scorecardViolation(
        'scorecard-action',
        unpinnedLine,
        'actions/checkout must pin a 40-hex commit SHA, got actions/checkout@v7',
      ),
      scorecardViolation(
        'scorecard-action',
        unpinnedLine,
        'actions/checkout must include a # vX.Y.Z version comment',
      ),
    ]);

    const shortPin = workflow.replace(
      /actions\/checkout@[0-9a-f]{40}(?= # v\d+\.\d+\.\d+)/,
      `actions/checkout@${'a'.repeat(39)}`,
    );
    expect(shortPin).not.toBe(workflow);
    const shortPinLine = lineNumber(shortPin, /uses:.*actions\/checkout/);
    const shortPinRaw = splitLines(shortPin)[shortPinLine - 1]?.trim() ?? '';
    expect(
      scanWorkflow(scorecardFile, shortPin)
        .filter((violation) => violation.rule === 'action-pin')
        .map((violation) => formatViolation(violation)),
    ).toEqual([
      `${scorecardFile}:${shortPinLine}: [action-pin] action is not a 40-hex pin with a version comment: ${shortPinRaw}`,
    ]);
    expect(actionContractViolations(shortPin)).toEqual([
      scorecardViolation(
        'scorecard-action',
        shortPinLine,
        `actions/checkout must pin a 40-hex commit SHA, got actions/checkout@${'a'.repeat(39)}`,
      ),
    ]);

    const noComment = workflow.replace(
      /(ossf\/scorecard-action@[0-9a-f]{40}) # v\d+\.\d+\.\d+/,
      '$1',
    );
    expect(noComment).not.toBe(workflow);
    const noCommentLine = lineNumber(
      noComment,
      /uses:.*ossf\/scorecard-action/,
    );
    const noCommentRaw = splitLines(noComment)[noCommentLine - 1]?.trim() ?? '';
    expect(
      scanWorkflow(scorecardFile, noComment)
        .filter((violation) => violation.rule === 'action-pin')
        .map((violation) => formatViolation(violation)),
    ).toEqual([
      `${scorecardFile}:${noCommentLine}: [action-pin] action is not a 40-hex pin with a version comment: ${noCommentRaw}`,
    ]);
    expect(actionContractViolations(noComment)).toEqual([
      scorecardViolation(
        'scorecard-action',
        noCommentLine,
        'ossf/scorecard-action must include a # vX.Y.Z version comment',
      ),
    ]);

    const badComment = workflow.replace(
      /(ossf\/scorecard-action@[0-9a-f]{40}) # v\d+\.\d+\.\d+/,
      '$1 # latest',
    );
    expect(badComment).not.toBe(workflow);
    const badCommentLine = lineNumber(
      badComment,
      /uses:.*ossf\/scorecard-action/,
    );
    expect(
      scanWorkflow(scorecardFile, badComment)
        .filter((violation) => violation.rule === 'action-pin')
        .map((violation) => formatViolation(violation)),
    ).toHaveLength(1);
    expect(actionContractViolations(badComment)).toEqual([
      scorecardViolation(
        'scorecard-action',
        badCommentLine,
        'ossf/scorecard-action version comment must be # vX.Y.Z, got # latest',
      ),
    ]);

    const unapproved = workflow.replace(
      /github\/codeql-action\/upload-sarif@[0-9a-f]{40} # v\d+\.\d+\.\d+/,
      'actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce # v7.2.0',
    );
    expect(unapproved).not.toBe(workflow);
    const unapprovedLine = lineNumber(unapproved, /uses:.*actions\/setup-node/);
    expect(actionContractViolations(unapproved)).toEqual([
      scorecardViolation(
        'scorecard-action',
        unapprovedLine,
        'action actions/setup-node is not in the approved Scorecard allowlist',
      ),
    ]);
  });

  it('checks out with persisted credentials disabled', () => {
    const workflow = scorecardWorkflow();
    const job = scorecardJob(workflow);
    const checkouts = job.steps.filter((step) =>
      step.uses?.toLowerCase().startsWith('actions/checkout@'),
    );
    expect(checkouts).toHaveLength(1);
    expect(checkouts[0]?.persistCredentialsFalse).toBe(true);
    expect(job.block).toMatch(/^\s*persist-credentials:\s+false\s*$/m);

    const removed = workflow.replace(
      /^[ \t]*persist-credentials:[^\n]*\n/m,
      '',
    );
    expect(removed).not.toBe(workflow);
    const removedJob = parseJobs(removed)[0];
    const removedCheckout = removedJob?.steps.find((step) =>
      step.uses?.toLowerCase().startsWith('actions/checkout@'),
    );
    expect(
      scanWorkflow(scorecardFile, removed)
        .filter((violation) => violation.rule === 'checkout-credentials')
        .map((violation) => formatViolation(violation)),
    ).toEqual([
      `${scorecardFile}:${removedCheckout?.usesLine ?? 1}: [checkout-credentials] actions/checkout must set persist-credentials: false`,
    ]);

    const persisted = workflow.replace(
      /persist-credentials:\s+false/,
      'persist-credentials: true',
    );
    expect(persisted).not.toBe(workflow);
    const persistedJob = parseJobs(persisted)[0];
    const persistedCheckout = persistedJob?.steps.find((step) =>
      step.uses?.toLowerCase().startsWith('actions/checkout@'),
    );
    expect(
      scanWorkflow(scorecardFile, persisted)
        .filter((violation) => violation.rule === 'checkout-credentials')
        .map((violation) => formatViolation(violation)),
    ).toEqual([
      `${scorecardFile}:${persistedCheckout?.usesLine ?? 1}: [checkout-credentials] actions/checkout must set persist-credentials: false`,
    ]);
  });

  it('publishes SARIF with the required scorecard-action inputs', () => {
    const workflow = scorecardWorkflow();
    const job = scorecardJob(workflow);
    const scorecardSteps = job.steps.filter((step) =>
      step.uses?.startsWith('ossf/scorecard-action@'),
    );
    expect(scorecardSteps).toHaveLength(1);
    const step = scorecardSteps[0];
    expect(step?.inputs).toMatchObject({
      results_file: 'results.sarif',
      results_format: 'sarif',
      publish_results: 'true',
    });
    expect(
      Object.keys(step?.inputs ?? {}).filter((key) =>
        key.startsWith('internal_'),
      ),
    ).toEqual([]);
    expect(scorecardInputViolations(workflow)).toEqual([]);
  });

  it('rejects missing or wrong scorecard-action inputs with file and line context', () => {
    const workflow = scorecardWorkflow();
    const expectedInputs: [string, string][] = [
      ['results_file', 'results.sarif'],
      ['results_format', 'sarif'],
      ['publish_results', 'true'],
    ];
    for (const [key, value] of expectedInputs) {
      const mutated = removeInputLine(workflow, key);
      expect(mutated, key).not.toBe(workflow);
      const job = parseJobs(mutated)[0];
      const step = job?.steps.find((entry) =>
        entry.uses?.startsWith('ossf/scorecard-action@'),
      );
      expect(scorecardInputViolations(mutated), key).toEqual([
        scorecardViolation(
          'scorecard-input',
          step?.usesLine ?? step?.line ?? 1,
          `ossf/scorecard-action is missing input ${key}: ${value}`,
        ),
      ]);
    }
    for (const [key, bad, expected] of [
      ['results_file', 'out.json', 'results.sarif'],
      ['results_format', 'json', 'sarif'],
      ['publish_results', 'false', 'true'],
    ] as const) {
      const mutated = replaceInputValue(workflow, key, bad);
      expect(mutated, key).not.toBe(workflow);
      const line = lineNumber(mutated, new RegExp(`^[ \\t]*${key}[ \\t]*:`));
      expect(scorecardInputViolations(mutated), key).toEqual([
        scorecardViolation(
          'scorecard-input',
          line,
          `ossf/scorecard-action input ${key} must be ${expected}, got ${bad}`,
        ),
      ]);
    }

    const internalInput = addInputAfterPublishResults(workflow, [
      'internal_publish_base_url: https://example.test',
    ]);
    expect(internalInput).not.toBe(workflow);
    const internalLine = lineNumber(
      internalInput,
      /^[ \t]*internal_publish_base_url:/,
    );
    expect(scorecardInputViolations(internalInput)).toEqual([
      scorecardViolation(
        'scorecard-input',
        internalLine,
        'ossf/scorecard-action must not set testing input internal_publish_base_url',
      ),
    ]);

    const invalidFail = setScorecardInput(
      workflow,
      'fail_on_publish_error',
      'maybe',
    );
    expect(invalidFail).not.toBe(workflow);
    const failLine = lineNumber(
      invalidFail,
      /^[ \t]*fail_on_publish_error[ \t]*:/,
    );
    expect(scorecardInputViolations(invalidFail)).toEqual([
      scorecardViolation(
        'scorecard-input',
        failLine,
        'fail_on_publish_error must be true or false, got maybe',
      ),
    ]);
  });

  it('uploads results.sarif after the Scorecard step with sarif_file wiring', () => {
    const workflow = scorecardWorkflow();
    const job = scorecardJob(workflow);
    const scorecardStep = job.steps.find((step) =>
      step.uses?.startsWith('ossf/scorecard-action@'),
    );
    const uploadStep = job.steps.find((step) =>
      step.uses?.startsWith('github/codeql-action/upload-sarif@'),
    );
    expect(scorecardStep).toBeDefined();
    expect(uploadStep).toBeDefined();
    expect(scorecardStep?.inputs.results_file).toBe('results.sarif');
    expect(uploadStep?.inputs.sarif_file).toBe('results.sarif');
    expect(scorecardStep?.line ?? 0).toBeLessThan(uploadStep?.line ?? 0);
    expect(uploadWiringViolations(workflow)).toEqual([]);
  });

  it('rejects missing or mismatched upload-sarif wiring with file and line context', () => {
    const workflow = scorecardWorkflow();

    const noSarif = removeInputLine(workflow, 'sarif_file');
    expect(noSarif).not.toBe(workflow);
    const noSarifJob = parseJobs(noSarif)[0];
    const noSarifUpload = noSarifJob?.steps.find((step) =>
      step.uses?.startsWith('github/codeql-action/upload-sarif@'),
    );
    expect(uploadWiringViolations(noSarif)).toEqual([
      scorecardViolation(
        'scorecard-upload',
        noSarifUpload?.usesLine ?? noSarifUpload?.line ?? 1,
        'upload-sarif is missing input sarif_file: results.sarif',
      ),
    ]);

    const mismatched = replaceInputValue(workflow, 'sarif_file', 'other.sarif');
    expect(mismatched).not.toBe(workflow);
    const sarifLine = lineNumber(mismatched, /^[ \t]*sarif_file[ \t]*:/);
    expect(uploadWiringViolations(mismatched)).toEqual([
      scorecardViolation(
        'scorecard-upload',
        sarifLine,
        'upload-sarif sarif_file must be results.sarif, got other.sarif',
      ),
    ]);

    const noUpload = workflow.replace(
      /github\/codeql-action\/upload-sarif@[0-9a-f]{40} # v\d+\.\d+\.\d+/,
      `github/codeql-action/analyze@${'a'.repeat(40)} # v4.39.7`,
    );
    expect(noUpload).not.toBe(workflow);
    const noUploadJob = parseJobs(noUpload)[0];
    expect(uploadWiringViolations(noUpload)).toEqual([
      scorecardViolation(
        'scorecard-upload',
        noUploadJob?.startLine ?? 1,
        'expected one github/codeql-action/upload-sarif step, found 0',
      ),
    ]);
    const analyzeLine = lineNumber(
      noUpload,
      /uses:.*github\/codeql-action\/analyze/,
    );
    expect(actionContractViolations(noUpload)).toEqual([
      scorecardViolation(
        'scorecard-action',
        analyzeLine,
        'action github/codeql-action/analyze is not in the approved Scorecard allowlist',
      ),
    ]);
  });

  it('handles fail_on_publish_error without letting publish errors fail CI or losing SARIF', () => {
    const workflow = scorecardWorkflow();
    const cases: [string | null, string | null][] = [
      [null, null],
      ['false', null],
      ['false', '${{ always() }}'],
      ['true', '${{ always() }}'],
    ];
    for (const [failValue, uploadIf] of cases) {
      const mutated = setUploadIf(
        setScorecardInput(workflow, 'fail_on_publish_error', failValue),
        uploadIf,
      );
      expect(
        uploadWiringViolations(mutated),
        `${failValue} / ${uploadIf}`,
      ).toEqual([]);
    }
    for (const uploadIf of [null, '${{ success() }}']) {
      const mutated = setUploadIf(
        setScorecardInput(workflow, 'fail_on_publish_error', 'true'),
        uploadIf,
      );
      const job = parseJobs(mutated)[0];
      const upload = job?.steps.find((step) =>
        step.uses?.startsWith('github/codeql-action/upload-sarif@'),
      );
      expect(uploadWiringViolations(mutated), String(uploadIf)).toEqual([
        scorecardViolation(
          'scorecard-upload',
          upload?.usesLine ?? upload?.line ?? 1,
          'fail_on_publish_error: true needs if: always() on upload-sarif because results.sarif is written before publishing',
        ),
      ]);
    }
  });

  it('sets a positive timeout and concurrency', () => {
    const workflow = scorecardWorkflow();
    const job = scorecardJob(workflow);
    expect(job.block).toMatch(/^ {4}timeout-minutes:\s+[1-9]\d*\s*(?:#.*)?$/m);
    const concurrency = parseConcurrency(workflow);
    expect(concurrency).not.toBeNull();
    expect(concurrency?.group).not.toBe('');
    expect(
      scanWorkflow(scorecardFile, workflow)
        .filter((violation) =>
          ['timeout', 'concurrency'].includes(violation.rule),
        )
        .map((violation) => formatViolation(violation)),
    ).toEqual([]);
  });

  it('rejects missing timeout and concurrency with file and line context', () => {
    const workflow = scorecardWorkflow();
    const job = scorecardJob(workflow);

    const noTimeout = workflow.replace(/^ {4}timeout-minutes:[^\n]*\n/m, '');
    expect(noTimeout).not.toBe(workflow);
    expect(
      scanWorkflow(scorecardFile, noTimeout)
        .filter((violation) => violation.rule === 'timeout')
        .map((violation) => formatViolation(violation)),
    ).toEqual([
      `${scorecardFile}:${job.startLine}: [timeout] job ${job.id} is missing a positive timeout-minutes`,
    ]);

    const zeroTimeout = workflow.replace(
      /^([ \t]*)timeout-minutes:[^\n]*$/m,
      '$1timeout-minutes: 0',
    );
    expect(zeroTimeout).not.toBe(workflow);
    expect(
      scanWorkflow(scorecardFile, zeroTimeout)
        .filter((violation) => violation.rule === 'timeout')
        .map((violation) => formatViolation(violation)),
    ).toEqual([
      `${scorecardFile}:${job.startLine}: [timeout] job ${job.id} is missing a positive timeout-minutes`,
    ]);

    const noConcurrency = removeTopLevelConcurrency(workflow);
    expect(noConcurrency).not.toBe(workflow);
    expect(
      scanWorkflow(scorecardFile, noConcurrency)
        .filter((violation) => violation.rule === 'concurrency')
        .map((violation) => formatViolation(violation)),
    ).toEqual([
      `${scorecardFile}:1: [concurrency] missing top-level concurrency`,
    ]);
  });

  it('contains no secrets, NPM_TOKEN or pull_request_target', () => {
    const workflow = scorecardWorkflow();
    expect(workflow).not.toMatch(/\$\{\{[^}]*secrets/i);
    expect(workflow).not.toMatch(/\bNPM_TOKEN\b/);
    expect(
      scanWorkflow(scorecardFile, workflow)
        .filter((violation) =>
          ['secret-scope', 'pull-request-target'].includes(violation.rule),
        )
        .map((violation) => formatViolation(violation)),
    ).toEqual([]);

    for (const value of [
      '${{ secrets.OTHER }}',
      '${{ secrets.NPM_TOKEN }}',
      'NPM_TOKEN',
    ]) {
      const mutated = addInputAfterPublishResults(workflow, [
        `extra_token: ${value}`,
      ]);
      expect(mutated, value).not.toBe(workflow);
      const line = lineNumber(mutated, /^[ \t]*extra_token:/);
      expect(
        scanWorkflow(scorecardFile, mutated)
          .filter((violation) => violation.rule === 'secret-scope')
          .map((violation) => formatViolation(violation)),
        value,
      ).toEqual([
        `${scorecardFile}:${line}: [secret-scope] secret references are only allowed in the release publish job`,
      ]);
    }
  });
});
