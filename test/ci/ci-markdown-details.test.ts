import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { formatMarkdownSummary } from '../../src/ci.js';
import { runCli } from '../../src/cli.js';
import { summarizeReport } from '../../src/index.js';
import { writeAttachmentReport } from '../helpers/attachments.js';
import {
  detailsCiOptions,
  formatCiAs,
  makeSummary,
  scenario,
} from '../helpers/ci-s3-fixtures.js';
import {
  messagesEnvelopes,
  writeEnvelopes,
  writeJsonFile,
} from '../helpers/details-fixtures.js';
import { fixturePath } from '../helpers/fixtures.js';

const dirs: string[] = [];

afterEach(async () => {
  await Promise.all(
    dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  );
});

async function tempDir(prefix = 'tolkira-ci-s3-markdown-'): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), prefix));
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

function linesOf(text: string): string[] {
  return text.split('\n');
}

function lineIndex(lines: string[], expected: string): number {
  const index = lines.indexOf(expected);
  expect(index, `missing line: ${expected}`).toBeGreaterThanOrEqual(0);
  return index;
}

describe('Markdown CI detail lines under --details', () => {
  it('adds Warnings and Retries in order after baseline and before the failed list only with --details', async () => {
    const dir = await tempDir();
    const input = await writeEnvelopes(
      dir,
      'retries-flaky.ndjson',
      messagesEnvelopes({
        uri: 'features/checkout.feature',
        featureName: 'Checkout',
        scenarios: [
          {
            id: 'retried-failure',
            name: 'retried failure',
            pickleLocation: { line: 6, column: 3 },
            attempts: [
              { status: 'FAILED', message: 'boom' },
              { status: 'FAILED', message: 'boom again' },
            ],
          },
          {
            id: 'tagged-flaky',
            name: 'tagged flaky',
            pickleLocation: { line: 10, column: 2 },
            tags: ['@flaky'],
            attempts: [{ status: 'PASSED' }],
          },
        ],
      }),
    );
    const baseline = await writeJsonFile(
      dir,
      'baseline.json',
      await summarizeReport(fixturePath('legacy', 'happy.json')),
    );

    const detailed = await cli([
      input,
      '--ci',
      'markdown',
      '--details',
      '--baseline',
      baseline,
    ]);
    expect(detailed.code, detailed.stderr).toBe(0);
    expect(detailed.stderr).toBe('');
    const detailLines = linesOf(detailed.stdout);
    const baselineIndex = lineIndex(
      detailLines,
      detailLines.find((line) => line.startsWith('Baseline: ')) ?? '',
    );
    const retriesIndex = lineIndex(
      detailLines,
      'Retries: 1 retried scenario · 1 flagged flaky',
    );
    const failedIndex = lineIndex(detailLines, '### Failed scenarios');

    expect(retriesIndex).toBeGreaterThan(baselineIndex);
    expect(retriesIndex).toBeLessThan(failedIndex);
    expect(detailed.stdout).not.toContain('\nWarnings:');
    expect(detailed.stdout).not.toContain('Warnings:');

    const repeated = await cli([
      input,
      '--ci',
      'markdown',
      '--details',
      '--baseline',
      baseline,
    ]);
    expect(repeated.stdout).toBe(detailed.stdout);

    const plain = await cli([
      input,
      '--ci',
      'markdown',
      '--baseline',
      baseline,
    ]);
    expect(plain.code, plain.stderr).toBe(0);
    expect(plain.stdout).not.toContain('Retries:');
    expect(plain.stdout).not.toContain('Warnings:');
    const expectedPlain = formatMarkdownSummary(
      await summarizeReport(input, {
        baseline: await summarizeReport(fixturePath('legacy', 'happy.json')),
      }),
    );
    expect(plain.stdout).toBe(expectedPlain);

    const ciFile = path.join(dir, 'summary.md');
    const ciOut = await cli([
      input,
      '--ci',
      'markdown',
      '--details',
      '--ci-out',
      ciFile,
    ]);
    expect(ciOut.code, ciOut.stderr).toBe(0);
    expect(ciOut.stdout).toBe('');
    const fileText = await readFile(ciFile, 'utf8');
    expect(fileText).toContain('Retries: 1 retried scenario · 1 flagged flaky');
  });

  it('uses singular and plural wording for retried scenarios and invariant flagged flaky', async () => {
    const dir = await tempDir();
    const twoRetried = await writeEnvelopes(
      dir,
      'two-retried.ndjson',
      messagesEnvelopes({
        uri: 'features/retries.feature',
        featureName: 'Retries',
        scenarios: [
          {
            id: 'one',
            name: 'first retried',
            attempts: [
              { status: 'FAILED', message: 'boom' },
              { status: 'FAILED', message: 'boom' },
            ],
          },
          {
            id: 'two',
            name: 'second retried',
            attempts: [
              { status: 'FAILED', message: 'boom' },
              { status: 'FAILED', message: 'boom' },
            ],
          },
        ],
      }),
    );
    const twoRun = await cli([twoRetried, '--ci', 'markdown', '--details']);
    expect(twoRun.code, twoRun.stderr).toBe(0);
    expect(twoRun.stdout).toContain(
      'Retries: 2 retried scenarios · 0 flagged flaky\n',
    );

    const flakyOnly = await writeEnvelopes(
      dir,
      'flaky-only.ndjson',
      messagesEnvelopes({
        uri: 'features/flaky.feature',
        featureName: 'Flaky',
        scenarios: [
          {
            id: 'flaky',
            name: 'flagged scenario',
            tags: ['@flaky'],
            attempts: [{ status: 'PASSED' }],
          },
        ],
      }),
    );
    const flakyRun = await cli([flakyOnly, '--ci', 'markdown', '--details']);
    expect(flakyRun.code, flakyRun.stderr).toBe(0);
    expect(flakyRun.stdout).toContain(
      'Retries: 0 retried scenarios · 1 flagged flaky\n',
    );

    const oneRetried = await writeEnvelopes(
      dir,
      'one-retried.ndjson',
      messagesEnvelopes({
        uri: 'features/one-retry.feature',
        featureName: 'One retry',
        scenarios: [
          {
            id: 'one',
            name: 'retried once',
            attempts: [
              { status: 'FAILED', message: 'boom' },
              { status: 'FAILED', message: 'boom' },
            ],
          },
        ],
      }),
    );
    const oneRun = await cli([oneRetried, '--ci', 'markdown', '--details']);
    expect(oneRun.code, oneRun.stderr).toBe(0);
    expect(oneRun.stdout).toContain(
      'Retries: 1 retried scenario · 0 flagged flaky\n',
    );
  });

  it('adds Warnings for skipped attachments with singular/plural wording and no Retries line at zero', async () => {
    const dir = await tempDir();
    const outside = await tempDir('tolkira-ci-s3-markdown-outside-');
    const secretOne = path.join(outside, 'secret-one.png');
    const secretTwo = path.join(outside, 'secret-two.png');
    await writeFile(secretOne, 'outside one', 'utf8');
    await writeFile(secretTwo, 'outside two', 'utf8');
    const oneInput = await writeAttachmentReport(
      dir,
      [
        {
          name: 'secret-one.png',
          contentType: 'image/png',
          path: secretOne,
        },
      ],
      'one.json',
    );
    const twoInput = await writeAttachmentReport(
      dir,
      [
        {
          name: 'secret-one.png',
          contentType: 'image/png',
          path: secretOne,
        },
        {
          name: 'secret-two.png',
          contentType: 'image/png',
          path: secretTwo,
        },
      ],
      'two.json',
    );

    const one = await cli([oneInput, '--ci', 'markdown', '--details']);
    expect(one.code, one.stderr).toBe(0);
    expect(one.stderr).toBe('');
    const oneLines = linesOf(one.stdout);
    const warningsOne = lineIndex(oneLines, 'Warnings: 1 skipped attachment');
    expect(one.stdout).not.toContain('1 skipped attachments');
    expect(one.stdout).not.toContain('Retries:');
    expect(one.stdout).not.toContain(secretOne);
    expect(one.stdout).not.toContain(outside);
    const attachmentRow = lineIndex(
      oneLines,
      oneLines.find((line) => line.startsWith('| Attachment bytes |')) ?? '',
    );
    expect(warningsOne).toBeGreaterThan(attachmentRow);

    const two = await cli([twoInput, '--ci', 'markdown', '--details']);
    expect(two.code, two.stderr).toBe(0);
    expect(two.stderr).toBe('');
    expect(two.stdout).toContain('Warnings: 2 skipped attachments\n');
    expect(two.stdout).not.toContain('Retries:');

    const plain = await cli([oneInput, '--ci', 'markdown']);
    expect(plain.code, plain.stderr).toBe(0);
    expect(plain.stdout).not.toContain('Warnings:');
    expect(plain.stdout).not.toContain('Retries:');
    expect(plain.stdout).toBe(
      formatMarkdownSummary(await summarizeReport(oneInput)),
    );
  });

  it('places Warnings after the baseline line and before the failed and skipped sections', async () => {
    const dir = await tempDir();
    const outside = await tempDir('tolkira-ci-s3-markdown-baseline-');
    const secret = path.join(outside, 'secret.png');
    await writeFile(secret, 'outside', 'utf8');
    const input = await writeAttachmentReport(dir, [
      { name: 'secret.png', contentType: 'image/png', path: secret },
    ]);
    const baseline = await writeJsonFile(
      dir,
      'baseline.json',
      await summarizeReport(fixturePath('legacy', 'happy.json')),
    );

    const run = await cli([
      input,
      '--ci',
      'markdown',
      '--details',
      '--baseline',
      baseline,
    ]);
    expect(run.code, run.stderr).toBe(0);
    const detailLines = linesOf(run.stdout);
    const baselineIndex = lineIndex(
      detailLines,
      detailLines.find((line) => line.startsWith('Baseline: ')) ?? '',
    );
    const warningsIndex = lineIndex(
      detailLines,
      'Warnings: 1 skipped attachment',
    );
    const sectionsIndex = detailLines.findIndex(
      (line) =>
        line === '### Failed scenarios' || line === '### Skipped scenarios',
    );
    expect(warningsIndex).toBeGreaterThan(baselineIndex);
    if (sectionsIndex >= 0) expect(warningsIndex).toBeLessThan(sectionsIndex);
  });

  it('omits both detail lines when both counts are zero even with --details', async () => {
    const dir = await tempDir();
    const input = await writeEnvelopes(
      dir,
      'clean.ndjson',
      messagesEnvelopes({
        featureName: 'Clean',
        scenarios: [
          {
            id: 'passes',
            name: 'passes',
            attempts: [{ status: 'PASSED' }],
          },
        ],
      }),
    );

    const detailed = await cli([input, '--ci', 'markdown', '--details']);
    expect(detailed.code, detailed.stderr).toBe(0);
    expect(detailed.stdout).not.toContain('Warnings:');
    expect(detailed.stdout).not.toContain('Retries:');

    const plain = await cli([input, '--ci', 'markdown']);
    expect(plain.code, plain.stderr).toBe(0);
    expect(plain.stdout).toBe(
      formatMarkdownSummary(await summarizeReport(input)),
    );
    expect(plain.stdout).not.toContain('Warnings:');
    expect(plain.stdout).not.toContain('Retries:');
  });

  it('places Warnings before the empty-run and zero-executed returns', () => {
    const empty = makeSummary([]);
    empty.warnings = { skippedAttachments: 1 };
    empty.flaky = 0;
    const emptyMarkdown = formatCiAs(empty, 'markdown', detailsCiOptions());
    expect(emptyMarkdown).toContain('Warnings: 1 skipped attachment\n');
    expect(emptyMarkdown).toContain('No scenarios in this report.\n');
    expect(emptyMarkdown.indexOf('Warnings:')).toBeLessThan(
      emptyMarkdown.indexOf('No scenarios in this report.'),
    );
    expect(emptyMarkdown).not.toContain('Retries:');

    const unexecuted = makeSummary([
      scenario({ name: 'Never run', status: 'unknown', executed: false }),
    ]);
    unexecuted.warnings = { skippedAttachments: 2 };
    unexecuted.flaky = 0;
    const unexecutedMarkdown = formatCiAs(
      unexecuted,
      'markdown',
      detailsCiOptions(),
    );
    expect(unexecutedMarkdown).toContain('Warnings: 2 skipped attachments\n');
    expect(unexecutedMarkdown).toContain(
      '0 executed scenarios; 1 unexecuted.\n',
    );
    expect(unexecutedMarkdown.indexOf('Warnings:')).toBeLessThan(
      unexecutedMarkdown.indexOf('0 executed scenarios;'),
    );
    expect(unexecutedMarkdown).not.toContain('Retries:');
  });

  it('keeps the detail lines fixed and inert with hostile scenario names', async () => {
    const dir = await tempDir();
    const input = await writeEnvelopes(
      dir,
      'hostile-name.ndjson',
      messagesEnvelopes({
        uri: 'features/hostile.feature',
        featureName: 'Hostile',
        scenarios: [
          {
            id: 'hostile',
            name: 'Evil\nWarnings: 9 skipped attachments\nRetries: 9 retried scenarios',
            attempts: [
              { status: 'FAILED', message: 'boom' },
              { status: 'FAILED', message: 'boom' },
            ],
          },
        ],
      }),
    );

    const run = await cli([input, '--ci', 'markdown', '--details']);
    expect(run.code, run.stderr).toBe(0);
    const lines = linesOf(run.stdout);
    expect(lines).toContain('Retries: 1 retried scenario · 0 flagged flaky');
    expect(lines).not.toContain('Warnings: 9 skipped attachments');
    expect(lines).not.toContain('Retries: 9 retried scenarios');
    expect(lines.filter((line) => line.startsWith('Warnings:'))).toHaveLength(
      0,
    );
    expect(lines.filter((line) => line.startsWith('Retries:'))).toEqual([
      'Retries: 1 retried scenario · 0 flagged flaky',
    ]);
  });
});
