import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { formatCiOutput, type CiFormat } from '../../src/ci.js';
import { runCli, type CliIO } from '../../src/cli.js';
import { summarizeReport } from '../../src/index.js';
import {
  REDACTED_HOOK_MESSAGE,
  writeRedactionFixture,
} from '../helpers/redact-fixtures.js';

const FIXED_TITLE = 'Redaction synthetic';
const INDEX_BASELINE_BYTES = 621;
const INDEX_BASELINE_SHA =
  '4b2764395dde4d4ab0c41c63c134fd1323e14f06cb5738e20c170b7b3a2b5874';

const CI_BASELINES: Record<CiFormat, { bytes: number; sha: string }> = {
  github: {
    bytes: 212,
    sha: '5a4d30087c653c468df2b4dbaa5b8c2d8907e2c4f3886d4be5e1a035fb40d4a3',
  },
  azure: {
    bytes: 226,
    sha: '578d237c85265dd2197de8e1dd9361fd9bf58b07c1a9308f3a7336aa6c8aa2d6',
  },
  generic: {
    bytes: 206,
    sha: 'bbcd0ce77a1e38c14696b6ff0ec3aa9288d7d7466f2011c7710c9b546a7b7cc0',
  },
  markdown: {
    bytes: 539,
    sha: 'b38e89ad9a2ca1c4a669f440eed2bf6687de089a4104e705af1c7c253083c58b',
  },
};

const dirs: string[] = [];

afterEach(async () => {
  await Promise.all(
    dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  );
});

async function tempDir(prefix = 'tolkira-redact-ci-'): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), prefix));
  dirs.push(dir);
  return dir;
}

async function cli(argv: string[]) {
  let stdout = '';
  let stderr = '';
  const io: CliIO = {
    stdout: (text) => {
      stdout += text;
    },
    stderr: (text) => {
      stderr += text;
    },
  };
  const code = await runCli(argv, io);
  return { code, stdout, stderr };
}

function withRedactPaths<T extends object>(options: T, value: unknown): T {
  return { ...options, redactPaths: value };
}

function sha256(value: string | Uint8Array): string {
  return createHash('sha256').update(value).digest('hex');
}

describe('CI and index path redaction', () => {
  it('redacts failure messages in every CI format when the summary is redacted', async () => {
    const dir = await tempDir();
    const file = await writeRedactionFixture(dir);
    const raw = await summarizeReport(file);
    const redacted = await summarizeReport(file, withRedactPaths({}, true));

    for (const format of ['github', 'azure', 'generic', 'markdown'] as const) {
      const rawOut = formatCiOutput(raw, format, { title: FIXED_TITLE });
      const redactedOut = formatCiOutput(redacted, format, {
        title: FIXED_TITLE,
      });
      expect(rawOut, format).toContain('/home/alice');
      expect(rawOut, format).toContain('alice');
      expect(redactedOut, format).toContain('proj/support/hooks.js:3:1');
      expect(redactedOut, format).not.toContain('/home/alice');
      expect(redactedOut, format).not.toContain('C:\\Users\\alice');
      expect(redactedOut, format).not.toContain('file://');
      expect(redactedOut, format).not.toContain('alice');
      if (format === 'markdown') {
        expect(redactedOut).toContain(REDACTED_HOOK_MESSAGE);
        expect(redactedOut).toContain('[redacted-path]');
        expect(redactedOut).toMatch(/```[\s\S]*redacted-path[\s\S]*```/);
      }
    }
  });

  it('keeps default CI bytes equal to the measured pre-change baseline', async () => {
    const dir = await tempDir();
    const file = await writeRedactionFixture(dir);
    const raw = await summarizeReport(file);

    for (const format of ['github', 'azure', 'generic', 'markdown'] as const) {
      const output = formatCiOutput(raw, format, { title: FIXED_TITLE });
      expect(Buffer.byteLength(output, 'utf8'), format).toBe(
        CI_BASELINES[format].bytes,
      );
      expect(sha256(output), format).toBe(CI_BASELINES[format].sha);
    }
    const falseSummary = await summarizeReport(
      file,
      withRedactPaths({}, false),
    );
    expect(
      formatCiOutput(falseSummary, 'markdown', { title: FIXED_TITLE }),
    ).toBe(formatCiOutput(raw, 'markdown', { title: FIXED_TITLE }));
  });

  it('writes redacted CLI stdout and --ci-out files for all CI formats', async () => {
    const dir = await tempDir();
    const file = await writeRedactionFixture(dir);
    const redacted = await summarizeReport(file, withRedactPaths({}, true));

    for (const format of ['github', 'azure', 'generic'] as const) {
      const run = await cli([
        file,
        '--ci',
        format,
        '--redact-paths',
        '--title',
        FIXED_TITLE,
      ]);
      expect(run.code, format).toBe(0);
      expect(run.stderr, format).toBe('');
      expect(run.stdout, format).toBe(
        formatCiOutput(redacted, format, { title: FIXED_TITLE }),
      );
      expect(run.stdout, format).toContain('proj/support/hooks.js:3:1');
      expect(run.stdout, format).not.toContain('/home/alice');
    }

    const markdownStdout = await cli([
      file,
      '--ci',
      'markdown',
      '--redact-paths',
      '--title',
      FIXED_TITLE,
    ]);
    expect(markdownStdout.code, markdownStdout.stderr).toBe(0);
    expect(markdownStdout.stdout).toBe(
      formatCiOutput(redacted, 'markdown', { title: FIXED_TITLE }),
    );
    expect(markdownStdout.stdout).toContain('[redacted-path]');
    expect(markdownStdout.stdout).not.toContain('/home/alice');

    const ciOut = path.join(dir, 'ci.md');
    const markdownOut = await cli([
      file,
      '--ci',
      'markdown',
      '--ci-out',
      ciOut,
      '--redact-paths',
      '--title',
      FIXED_TITLE,
    ]);
    expect(markdownOut.code, markdownOut.stderr).toBe(0);
    expect(markdownOut.stdout).toBe('');
    await expect(readFile(ciOut, 'utf8')).resolves.toBe(
      formatCiOutput(redacted, 'markdown', { title: FIXED_TITLE }),
    );
  });

  it('keeps Markdown heading, counts, 500-code-point cap and code-fence escaping with redaction on', async () => {
    const dir = await tempDir();
    const input = path.join(dir, 'long.json');
    const message =
      'Error at /home/alice/proj/big.js:1 <script>alert("boom")</script> ' +
      '`tick` ' +
      'x'.repeat(520) +
      ' TAIL';
    await writeFile(
      input,
      JSON.stringify([
        {
          uri: 'features/long.feature',
          name: 'Long feature',
          elements: [
            {
              keyword: 'Scenario',
              type: 'scenario',
              name: 'long markup failure',
              steps: [
                {
                  keyword: 'Given ',
                  name: 'fails with long markup',
                  result: {
                    status: 'failed',
                    duration: 1,
                    error_message: message,
                  },
                },
              ],
            },
          ],
        },
      ]),
      'utf8',
    );
    const raw = await summarizeReport(input);
    const redacted = await summarizeReport(input, withRedactPaths({}, true));
    const title = 'Heading /home/alice/proj *raw*';
    const rawOut = formatCiOutput(raw, 'markdown', { title });
    const redactedOut = formatCiOutput(redacted, 'markdown', { title });
    const metricsStart = redactedOut.indexOf('| Metric | Value |');
    const failedStart = redactedOut.indexOf('### Failed scenarios');
    const rawMetricsStart = rawOut.indexOf('| Metric | Value |');
    const rawFailedStart = rawOut.indexOf('### Failed scenarios');

    expect(redactedOut.split('\n')[0]).toBe(
      '## Heading /home/alice/proj \\*raw\\*',
    );
    expect(
      redactedOut.slice(metricsStart, failedStart),
      'counts stay unchanged',
    ).toBe(rawOut.slice(rawMetricsStart, rawFailedStart));
    const failedSection = redactedOut.slice(failedStart);
    expect(failedSection).not.toContain('/home/alice');
    expect(redactedOut).toContain('Error at proj/big.js:1');
    const lines = failedSection.split('\n');
    const fenceLine = lines.find((line) => line.startsWith('```'));
    expect(fenceLine).toBeDefined();
    const fence = fenceLine ?? '';
    expect(fence.length).toBeGreaterThanOrEqual(3);
    const fenceIndex = lines.indexOf(fence);
    const content = lines[fenceIndex + 1] ?? '';
    const closing = lines[fenceIndex + 2] ?? '';
    expect(closing.startsWith('```')).toBe(true);
    expect(content.endsWith('[truncated]')).toBe(true);
    expect(Array.from(content.replace(/\[truncated\]$/, '')).length).toBe(500);
    expect(content).toContain('<script>alert("boom")</script>');
    expect(content).toContain('`tick`');
    expect(content).not.toContain('TAIL');
    expect(failedSection).not.toContain('\n<script>');
  });

  it('redacts the --index body, keeps links/labels and pins the default index bytes', async () => {
    const rawDir = await tempDir('tolkira-redact-index-raw-');
    const redactedDir = await tempDir('tolkira-redact-index-on-');
    const rawInput = await writeRedactionFixture(rawDir);
    const redactedInput = await writeRedactionFixture(redactedDir);
    const rawPaths = {
      report: path.join(rawDir, 'report.html'),
      ciOut: path.join(rawDir, 'ci.md'),
      index: path.join(rawDir, 'index.md'),
    };
    const redactedPaths = {
      report: path.join(redactedDir, 'report.html'),
      ciOut: path.join(redactedDir, 'ci.md'),
      index: path.join(redactedDir, 'index.md'),
    };
    const args = (
      input: string,
      paths: { report: string; ciOut: string; index: string },
    ) => [
      input,
      '--out',
      paths.report,
      '--ci',
      'markdown',
      '--ci-out',
      paths.ciOut,
      '--index',
      paths.index,
      '--title',
      FIXED_TITLE,
    ];

    const rawRun = await cli(args(rawInput, rawPaths));
    expect(rawRun.code, rawRun.stderr).toBe(0);
    const rawIndex = await readFile(rawPaths.index, 'utf8');
    expect(Buffer.byteLength(rawIndex, 'utf8')).toBe(INDEX_BASELINE_BYTES);
    expect(sha256(rawIndex)).toBe(INDEX_BASELINE_SHA);
    expect(rawIndex).toContain('/home/alice');

    const redactedRun = await cli([
      ...args(redactedInput, redactedPaths),
      '--redact-paths',
    ]);
    expect(redactedRun.code, redactedRun.stderr).toBe(0);
    const redactedIndex = await readFile(redactedPaths.index, 'utf8');
    const redactedSummary = await summarizeReport(
      redactedInput,
      withRedactPaths({}, true),
    );
    const marker = '\n## Artifacts\n\n';
    const body = redactedIndex.slice(0, redactedIndex.indexOf(marker));
    expect(body).toBe(
      formatCiOutput(redactedSummary, 'markdown', { title: FIXED_TITLE }),
    );
    expect(redactedIndex.slice(redactedIndex.indexOf(marker))).toBe(
      rawIndex.slice(rawIndex.indexOf(marker)),
    );
    expect(redactedIndex).not.toContain('/home/alice');
    expect(redactedIndex).not.toContain('C:\\Users\\alice');
    expect(redactedIndex).not.toContain('alice');
    expect(redactedIndex).toContain('[redacted-path]');
  });
});
