import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  formatAzureAnnotations,
  formatGitHubAnnotations,
  formatMarkdownSummary,
} from '../../src/ci.js';
import { runCli } from '../../src/cli.js';
import {
  detailsCiOptions,
  formatCiAs,
  makeSummary,
  scenario,
  step,
} from '../helpers/ci-s3-fixtures.js';
import { fixturePath } from '../helpers/fixtures.js';

const dirs: string[] = [];

afterEach(async () => {
  await Promise.all(
    dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  );
});

async function tempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), 'tolkira-ci-labels-s6-'));
  dirs.push(dir);
  return dir;
}

async function cli(argv: string[]) {
  let stdout = '';
  let stderr = '';
  const code = await runCli(argv, {
    stdout: (text) => {
      stdout += text;
    },
    stderr: (text) => {
      stderr += text;
    },
  });
  return { code, stdout, stderr };
}

function annotationLines(text: string): string[] {
  return text.trimEnd().split('\n');
}

function lastLine(text: string): string {
  return annotationLines(text).at(-1) ?? '';
}

function normalSummary() {
  return makeSummary([
    scenario({
      feature: 'Checkout',
      name: 'pays',
      uri: 'features/checkout.feature',
      status: 'passed',
    }),
    scenario({
      feature: 'Checkout',
      name: 'fails',
      uri: 'features/checkout.feature',
      status: 'failed',
      steps: [step({ status: 'failed', message: 'boom' })],
    }),
    scenario({
      feature: 'Checkout',
      name: 'skips',
      uri: 'features/checkout.feature',
      status: 'skipped',
    }),
  ]);
}

describe('S6 aligned CI labels', () => {
  it('uses Test time and never Duration in Markdown counts tables', () => {
    const summary = normalSummary();
    summary.durationMs = 1234.5;

    const markdown = formatMarkdownSummary(summary);

    expect(markdown).toContain('| Test time | 1234.5 ms |');
    expect(markdown).not.toMatch(/^\|\s*Duration\s*\|/m);
    expect(markdown).not.toContain('| Duration |');
    expect(markdown).toMatch(/^\|\s*Scenarios\s*\|\s*3\s*\|/m);
    expect(markdown).toContain('### Failed scenarios');
    expect(markdown).toContain('### Skipped scenarios');

    for (const [label, candidate] of [
      ['empty', makeSummary([])],
      [
        'all-unexecuted',
        makeSummary([scenario({ status: 'unknown', executed: false })]),
      ],
      ['details', normalSummary()],
    ] as const) {
      const body =
        label === 'details'
          ? formatCiAs(candidate, 'markdown', detailsCiOptions())
          : formatMarkdownSummary(candidate);
      expect(body, label).toContain('| Test time |');
      expect(body, label).not.toMatch(/^\|\s*Duration\s*\|/m);
    }
  });

  it('uses scenarios with results in GitHub final notices for every run state', () => {
    const normal = normalSummary();
    expect(lastLine(formatGitHubAnnotations(normal))).toBe(
      '::notice title=Tolkira::3 scenarios with results: 1 passed, 1 failed, 1 skipped, 0 unexecuted',
    );

    const single = makeSummary([
      scenario({
        name: 'one',
        status: 'failed',
        steps: [step({ status: 'failed', message: 'boom' })],
      }),
    ]);
    expect(lastLine(formatGitHubAnnotations(single))).toBe(
      '::notice title=Tolkira::1 scenarios with results: 1 failed, 0 unexecuted',
    );

    const skippedOnly = makeSummary([
      scenario({ name: 'skip', status: 'skipped' }),
    ]);
    expect(lastLine(formatGitHubAnnotations(skippedOnly))).toBe(
      '::notice title=Tolkira::1 scenarios with results: 1 skipped, 0 unexecuted',
    );

    const unexecuted = makeSummary([
      scenario({ executed: false, status: 'unknown' }),
      scenario({ executed: false, status: 'failed' }),
    ]);
    expect(lastLine(formatGitHubAnnotations(unexecuted))).toBe(
      '::notice title=Tolkira::0 scenarios with results: 2 unexecuted',
    );

    const hookOnly = makeSummary([
      scenario({ executed: false, status: 'unknown', name: 'Never run' }),
    ]);
    hookOnly.status = 'failed';
    const hookOutput = formatGitHubAnnotations(hookOnly);
    expect(hookOutput).toContain(
      '::error title=Tolkira::Run failed: The report summary is failed ' +
        'but no scenario-level error was emitted.',
    );
    expect(lastLine(hookOutput)).toBe(
      '::notice title=Tolkira::0 scenarios with results: 1 unexecuted; run failed',
    );

    const runFailed = makeSummary([scenario({ name: 'passes' })]);
    runFailed.status = 'failed';
    expect(lastLine(formatGitHubAnnotations(runFailed))).toBe(
      '::notice title=Tolkira::1 scenarios with results: 1 passed, 0 unexecuted; run failed',
    );

    expect(formatGitHubAnnotations(makeSummary([]))).toBe(
      '::notice title=Tolkira::No scenarios\n',
    );
    const failedEmpty = makeSummary([]);
    failedEmpty.status = 'failed';
    expect(annotationLines(formatGitHubAnnotations(failedEmpty))).toEqual([
      '::error title=Tolkira::Run failed: The report summary is failed ' +
        'but no scenario-level error was emitted.',
      '::notice title=Tolkira::No scenarios',
    ]);
  });

  it('keeps GitHub labels identical with --details while preserving source properties and caps', () => {
    const summary = makeSummary([
      scenario({
        feature: 'Checkout',
        name: 'fails',
        uri: 'features/checkout.feature',
        line: 6,
        column: 3,
        status: 'failed',
        steps: [step({ status: 'failed', message: 'boom' })],
      }),
    ]);
    const plain = formatGitHubAnnotations(summary);
    const detailed = formatGitHubAnnotations(summary, { details: true });
    expect(lastLine(plain)).toBe(
      '::notice title=Tolkira::1 scenarios with results: 1 failed, 0 unexecuted',
    );
    expect(lastLine(detailed)).toBe(lastLine(plain));
    expect(detailed).toContain(
      '::error file=features/checkout.feature,line=6,col=3,title=Checkout%3A fails::boom',
    );

    const capped = makeSummary(
      Array.from({ length: 51 }, (_, index) =>
        scenario({
          feature: '',
          name: `Fail ${index}`,
          status: 'failed',
          steps: [step({ status: 'failed', message: 'boom' })],
        }),
      ),
    );
    const lines = annotationLines(formatGitHubAnnotations(capped));
    expect(lines.filter((line) => line.startsWith('::error '))).toHaveLength(
      50,
    );
    expect(lines).toContain(
      '::notice title=Tolkira::1 more annotations omitted',
    );
    expect(lines.at(-1)).toBe(
      '::notice title=Tolkira::51 scenarios with results: 51 failed, 0 unexecuted',
    );
  });

  it('uses scenarios with results in Azure final sections for every run state', () => {
    const normal = makeSummary([
      scenario({ name: 'passes', status: 'passed' }),
      scenario({
        name: 'fails',
        status: 'failed',
        steps: [step({ status: 'failed', message: 'boom' })],
      }),
    ]);
    expect(lastLine(formatAzureAnnotations(normal))).toBe(
      '##[section]Tolkira: 2 scenarios with results: 1 passed, 1 failed; 0 unexecuted',
    );

    const allStatuses = makeSummary([
      scenario({ name: 'passes', status: 'passed' }),
      scenario({ name: 'fails', status: 'failed' }),
      scenario({ name: 'skips', status: 'skipped' }),
      scenario({ name: 'pending', status: 'pending' }),
      scenario({ name: 'undefined', status: 'undefined' }),
      scenario({ name: 'ambiguous', status: 'ambiguous' }),
      scenario({ name: 'unknown', status: 'unknown' }),
      scenario({ name: 'Never run', status: 'failed', executed: false }),
    ]);
    expect(lastLine(formatAzureAnnotations(allStatuses))).toBe(
      '##[section]Tolkira: 7 scenarios with results: 1 passed, 1 failed, ' +
        '1 skipped, 1 pending, 1 undefined, 1 ambiguous, 1 unknown; 1 unexecuted',
    );

    const unexecuted = makeSummary([
      scenario({ name: 'One', status: 'unknown', executed: false }),
      scenario({ name: 'Two', status: 'unknown', executed: false }),
    ]);
    expect(lastLine(formatAzureAnnotations(unexecuted))).toBe(
      '##[section]Tolkira: 0 scenarios with results; 2 unexecuted',
    );

    const hookOnly = makeSummary([
      scenario({ name: 'Never run', status: 'unknown', executed: false }),
    ]);
    hookOnly.status = 'failed';
    expect(annotationLines(formatAzureAnnotations(hookOnly))).toEqual([
      '##vso[task.logissue type=error]Run failed: The report summary is failed ' +
        'but no scenario-level error was emitted.',
      '##[section]Tolkira: 0 scenarios with results; 1 unexecuted; run failed',
    ]);

    const runFailed = makeSummary([
      scenario({ name: 'One', status: 'passed' }),
      scenario({ name: 'Two', status: 'passed' }),
    ]);
    runFailed.status = 'failed';
    expect(lastLine(formatAzureAnnotations(runFailed))).toBe(
      '##[section]Tolkira: 2 scenarios with results: 2 passed; 0 unexecuted; run failed',
    );

    expect(formatAzureAnnotations(makeSummary([]))).toBe(
      '##[section]Tolkira: No scenarios\n',
    );
    const failedEmpty = makeSummary([]);
    failedEmpty.status = 'failed';
    expect(annotationLines(formatAzureAnnotations(failedEmpty))).toEqual([
      '##vso[task.logissue type=error]Run failed: The report summary is failed ' +
        'but no scenario-level error was emitted.',
      '##[section]Tolkira: No scenarios; run failed',
    ]);

    const capped = makeSummary([
      ...Array.from({ length: 55 }, (_, index) =>
        scenario({
          feature: '',
          name: `Fail ${String(index).padStart(2, '0')}`,
          status: 'failed',
          steps: [step({ status: 'failed', message: 'boom' })],
        }),
      ),
      ...Array.from({ length: 25 }, (_, index) =>
        scenario({
          feature: '',
          name: `Skip ${String(index).padStart(2, '0')}`,
          status: 'skipped',
        }),
      ),
    ]);
    const lines = annotationLines(formatAzureAnnotations(capped));
    expect(
      lines.filter((line) =>
        line.startsWith('##vso[task.logissue type=error]'),
      ),
    ).toHaveLength(50);
    expect(
      lines.filter(
        (line) =>
          line.startsWith('##vso[task.logissue type=warning]') &&
          !line.includes('annotations omitted'),
      ),
    ).toHaveLength(20);
    expect(lines).toContain(
      '##vso[task.logissue type=warning]Tolkira: 10 more annotations omitted',
    );
    expect(lines.at(-1)).toBe(
      '##[section]Tolkira: 80 scenarios with results: 55 failed, 25 skipped; 0 unexecuted',
    );
  });

  it('uses scenarios with results in generic summary lines for every run state', () => {
    const normal = makeSummary([
      scenario({
        feature: 'Checkout',
        name: 'pays by card',
        uri: 'features/checkout.feature',
        line: 6,
        column: 3,
        status: 'failed',
        steps: [step({ status: 'failed', message: 'Expected 200, got 500' })],
      }),
      scenario({
        feature: 'Checkout',
        name: 'webhook skip',
        uri: 'features/checkout.feature',
        status: 'skipped',
      }),
    ]);
    expect(formatCiAs(normal, 'generic', detailsCiOptions())).toBe(
      'tolkira: error: features/checkout.feature:6:3: Checkout: pays by card: Expected 200, got 500\n' +
        'tolkira: warning: Checkout: webhook skip was skipped\n' +
        'tolkira: summary: 2 scenarios with results: 1 failed, 1 skipped, 0 unexecuted\n',
    );
    expect(lastLine(formatCiAs(normal, 'generic'))).toBe(
      'tolkira: summary: 2 scenarios with results: 1 failed, 1 skipped, 0 unexecuted',
    );

    const single = makeSummary([
      scenario({
        feature: '',
        name: 'Solo',
        status: 'failed',
        steps: [step({ status: 'failed', message: 'boom' })],
      }),
    ]);
    expect(formatCiAs(single, 'generic')).toBe(
      'tolkira: error: Solo: boom\n' +
        'tolkira: summary: 1 scenarios with results: 1 failed, 0 unexecuted\n',
    );

    const skippedOnly = makeSummary([
      scenario({ feature: 'F', name: 'Skip', status: 'skipped' }),
    ]);
    expect(formatCiAs(skippedOnly, 'generic')).toBe(
      'tolkira: warning: F: Skip was skipped\n' +
        'tolkira: summary: 1 scenarios with results: 1 skipped, 0 unexecuted\n',
    );

    const allStatuses = makeSummary([
      scenario({ feature: 'F', name: 'Fails', status: 'failed' }),
      scenario({ feature: 'F', name: 'Undefined', status: 'undefined' }),
      scenario({ feature: 'F', name: 'Ambiguous', status: 'ambiguous' }),
      scenario({ feature: 'F', name: 'Skipped', status: 'skipped' }),
      scenario({ feature: 'F', name: 'Pending', status: 'pending' }),
      scenario({ feature: 'F', name: 'Unknown', status: 'unknown' }),
      scenario({
        feature: 'F',
        name: 'Not run',
        status: 'failed',
        executed: false,
      }),
    ]);
    expect(lastLine(formatCiAs(allStatuses, 'generic'))).toBe(
      'tolkira: summary: 6 scenarios with results: 1 failed, 1 skipped, ' +
        '1 pending, 1 undefined, 1 ambiguous, 1 unknown, 1 unexecuted',
    );

    const unexecuted = makeSummary([
      scenario({ name: 'Never run', status: 'unknown', executed: false }),
    ]);
    expect(formatCiAs(unexecuted, 'generic')).toBe(
      'tolkira: summary: 0 scenarios with results: 1 unexecuted\n',
    );

    const runFailed = makeSummary([scenario({ name: 'Passes' })]);
    runFailed.status = 'failed';
    expect(formatCiAs(runFailed, 'generic')).toBe(
      'tolkira: error: Run failed: The report summary is failed but no scenario-level error was emitted.\n' +
        'tolkira: summary: 1 scenarios with results: 1 passed, 0 unexecuted; run failed\n',
    );

    const hookOnly = makeSummary([
      scenario({ name: 'Never run', status: 'unknown', executed: false }),
    ]);
    hookOnly.status = 'failed';
    expect(formatCiAs(hookOnly, 'generic')).toBe(
      'tolkira: error: Run failed: The report summary is failed but no scenario-level error was emitted.\n' +
        'tolkira: summary: 0 scenarios with results: 1 unexecuted; run failed\n',
    );

    expect(formatCiAs(makeSummary([]), 'generic')).toBe(
      'tolkira: summary: No scenarios\n',
    );
    const failedEmpty = makeSummary([]);
    failedEmpty.status = 'failed';
    expect(formatCiAs(failedEmpty, 'generic')).toBe(
      'tolkira: error: Run failed: The report summary is failed but no scenario-level error was emitted.\n' +
        'tolkira: summary: No scenarios\n',
    );

    const capped = makeSummary([
      ...Array.from({ length: 55 }, (_, index) =>
        scenario({
          feature: '',
          name: `Fail ${String(index).padStart(2, '0')}`,
          status: 'failed',
          steps: [step({ status: 'failed', message: 'boom' })],
        }),
      ),
      ...Array.from({ length: 25 }, (_, index) =>
        scenario({
          feature: '',
          name: `Skip ${String(index).padStart(2, '0')}`,
          status: 'skipped',
        }),
      ),
    ]);
    const lines = annotationLines(formatCiAs(capped, 'generic'));
    expect(lines).toContain('tolkira: warning: 10 more annotations omitted');
    expect(lines.at(-1)).toBe(
      'tolkira: summary: 80 scenarios with results: 55 failed, 25 skipped, 0 unexecuted',
    );

    const longMessage = makeSummary([
      scenario({
        feature: '',
        name: `${'n'.repeat(199)}\u{1F600}tail`,
        status: 'failed',
        steps: [step({ status: 'failed', message: 'x'.repeat(4001) })],
      }),
    ]);
    const longOutput = formatCiAs(longMessage, 'generic');
    expect(longOutput).toContain(
      `tolkira: error: ${'n'.repeat(199)}\u{1F600}[truncated]: ${'x'.repeat(4000)}[truncated]\n`,
    );
    expect(lastLine(longOutput)).toBe(
      'tolkira: summary: 1 scenarios with results: 1 failed, 0 unexecuted',
    );
  });

  it('keeps aligned labels in CLI output, gate stdout and the embedded index body', async () => {
    const legacy = fixturePath('legacy', 'failed.json');

    for (const format of ['markdown', 'github', 'azure', 'generic'] as const) {
      const run = await cli([legacy, '--ci', format]);
      expect(run.code, run.stderr).toBe(0);
      expect(run.stderr, format).toBe('');
      if (format === 'markdown') {
        expect(run.stdout).toMatch(
          /^\|\s*Test time\s*\|\s*\d+(?:\.\d+)? ms\s*\|/m,
        );
        expect(run.stdout).not.toMatch(/^\|\s*Duration\s*\|/m);
      } else {
        expect(run.stdout, format).toContain('scenarios with results');
      }
    }

    const plain = await cli([legacy, '--ci', 'generic']);
    const gated = await cli([legacy, '--ci', 'generic', '--fail-on', 'failed']);
    expect(gated.code).toBe(3);
    expect(gated.stdout).toBe(plain.stdout);
    expect(gated.stdout).toContain('scenarios with results');
    expect(gated.stderr).toBe('tolkira: fail-on gate triggered (failed)\n');

    const dir = await tempDir();
    const index = path.join(dir, 'index.md');
    const ci = await cli([legacy, '--ci', 'markdown']);
    const indexed = await cli([legacy, '--index', index]);
    expect(indexed.code, indexed.stderr).toBe(0);
    const text = await readFile(index, 'utf8');
    expect(text).toBe(
      `${ci.stdout}\n## Artifacts\n\nNo file artifacts were written before this index.\n`,
    );
    expect(text).toMatch(/^\|\s*Test time\s*\|/m);
    expect(text).not.toMatch(/^\|\s*Duration\s*\|/m);
  });
});
