import { createHash } from 'node:crypto';
import {
  mkdir,
  mkdtemp,
  readFile,
  rm,
  stat,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  buildRunManifest,
  serializeRunManifest,
} from '../../src/report/artifacts.js';
import { runCli } from '../../src/cli.js';
import { summarizeReport, type ReportSummary } from '../../src/index.js';
import { writeAttachmentReport } from '../helpers/attachments.js';
import {
  messagesEnvelopes,
  withDetails,
  writeEnvelopes,
  writeJsonFile,
} from '../helpers/details-fixtures.js';
import { fixturePath } from '../helpers/fixtures.js';

interface ManifestFailure {
  feature: string;
  name: string;
  example?: string;
  uri: string;
  line?: number;
  column?: number;
}

interface ManifestDocument {
  schemaVersion: number;
  tool: { name: string; version: string };
  status: string;
  counts: unknown;
  attachments: { total: number; bytes: number };
  warnings: { skippedAttachments: number };
  artifacts: Array<{ kind: string; path: string }>;
  failures: ManifestFailure[];
}

const dirs: string[] = [];

afterEach(async () => {
  await Promise.all(
    dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  );
});

async function tempDir(prefix = 'tolkira-cli-details-'): Promise<string> {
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

async function exists(file: string): Promise<boolean> {
  return stat(file).then(
    () => true,
    () => false,
  );
}

function sha256(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

function firstLine(text: string): string {
  return text.split('\n')[0] ?? '';
}

async function readManifest(file: string): Promise<ManifestDocument> {
  return JSON.parse(await readFile(file, 'utf8')) as ManifestDocument;
}

const DEFAULT_JSON_PINS: ReadonlyArray<[string, string]> = [
  [
    'messages/rules-backgrounds.ndjson',
    'b9b107cf3b2bcd4d1caf8b0809784b05f60aa8a0674bfb37977b5ed949a8580e',
  ],
  [
    'playwright/retry-evidence.json',
    '7cde83d1b4fdc08a7970844217324c29e04eb61d95eea2ceb746ed8df311f3c8',
  ],
];

const failedMessagesRun = messagesEnvelopes({
  uri: 'features/checkout.feature',
  featureName: 'Checkout',
  featureBackgrounds: ['Orders ready'],
  rules: [
    {
      name: 'Card rules',
      backgrounds: ['Card network up'],
      scenarioIds: ['fails'],
    },
  ],
  scenarios: [
    {
      id: 'fails',
      name: 'pays by card',
      pickleLocation: { line: 12, column: 4 },
      attempts: [{ status: 'FAILED', message: 'Expected 200, got 500' }],
    },
  ],
});

describe('--details machine stdout and report bytes', () => {
  it.each(DEFAULT_JSON_PINS)(
    'keeps default --json bytes and matches --json --details for %s',
    async (relative, expectedHash) => {
      const file = fixturePath(relative);
      const plain = await cli([file, '--json']);

      expect(plain.code, plain.stderr).toBe(0);
      expect(plain.stderr).toBe('');
      expect(sha256(plain.stdout)).toBe(expectedHash);
      const parsedPlain = JSON.parse(plain.stdout) as Record<string, unknown>;
      expect(parsedPlain.schemaVersion).toBe(2);
      expect(parsedPlain).not.toHaveProperty('warnings');

      const detailed = await cli([file, '--json', '--details']);
      expect(detailed.code, detailed.stderr).toBe(0);
      expect(detailed.stderr).toBe('');
      const expected = await summarizeReport(file, withDetails());
      expect(detailed.stdout).toBe(`${JSON.stringify(expected, null, 2)}\n`);
      expect(JSON.parse(detailed.stdout)).toEqual(expected);
      expect(
        (JSON.parse(detailed.stdout) as { schemaVersion: number })
          .schemaVersion,
      ).toBe(2);
      expect(JSON.parse(detailed.stdout)).toHaveProperty('warnings');

      const repeated = await cli([file, '--json', '--details']);
      expect(repeated.stdout).toBe(detailed.stdout);
    },
  );

  it.each([
    'messages/screenshot.ndjson',
    'legacy/screenshot.json',
    'legacy/cucumber-jvm-hook-output.json',
    'playwright/retry-evidence.json',
  ])(
    'does not change report HTML bytes when --details is used on %s',
    async (relative) => {
      const dir = await tempDir();
      const input = fixturePath(relative);
      const plainReport = path.join(dir, 'plain.html');
      const detailsReport = path.join(dir, 'details.html');

      const plain = await cli([input, '--out', plainReport]);
      expect(plain.code, plain.stderr).toBe(0);
      const detailed = await cli([
        input,
        '--out',
        detailsReport,
        '--json',
        '--details',
      ]);
      expect(detailed.code, detailed.stderr).toBe(0);
      expect(detailed.stderr).toBe('');
      expect(await readFile(detailsReport)).toEqual(
        await readFile(plainReport),
      );
      expect(JSON.parse(detailed.stdout)).toHaveProperty('warnings');
    },
  );
});

describe('--details CLI validation', () => {
  it('rejects --details without an eligible surface before reads or writes', async () => {
    const dir = await tempDir();
    const missing = path.join(dir, 'missing.ndjson');
    const report = path.join(dir, 'report.html');
    const pdf = path.join(dir, 'report.pdf');
    const email = path.join(dir, 'email.html');
    const history = path.join(dir, 'history.json');
    await writeFile(history, '{', 'utf8');

    const cases: Array<{ label: string; argv: string[] }> = [
      { label: 'no surface', argv: [missing, '--details'] },
      {
        label: '--out only',
        argv: [missing, '--out', report, '--details'],
      },
      { label: '--pdf only', argv: [missing, '--pdf', pdf, '--details'] },
      {
        label: '--email only',
        argv: [missing, '--email', email, '--details'],
      },
      {
        label: '--out with --history',
        argv: [missing, '--out', report, '--history', history, '--details'],
      },
      {
        label: '--static with --out',
        argv: [missing, '--static', '--out', report, '--details'],
      },
      {
        label: '--out --pdf --email',
        argv: [
          missing,
          '--out',
          report,
          '--pdf',
          pdf,
          '--email',
          email,
          '--details',
        ],
      },
    ];

    for (const entry of cases) {
      const result = await cli(entry.argv);
      const errorLine = firstLine(result.stderr);
      expect(result.code, entry.label).toBe(2);
      expect(result.stdout, entry.label).toBe('');
      expect(result.stderr, entry.label).not.toMatch(/Unknown option/i);
      expect(errorLine, entry.label).toContain('--details');
      for (const flag of ['--json', '--ci', '--manifest', '--index']) {
        expect(errorLine, `${entry.label} names ${flag}`).toContain(flag);
      }
      expect(result.stderr, entry.label).not.toMatch(/no such file/i);
      expect(await exists(report), entry.label).toBe(false);
      expect(await exists(pdf), entry.label).toBe(false);
      expect(await exists(email), entry.label).toBe(false);
      expect(await readFile(history, 'utf8')).toBe('{');
    }
  });

  it('accepts --details with --json, --ci, --manifest and combined surfaces', async () => {
    const dir = await tempDir();
    const input = fixturePath('messages/screenshot.ndjson');
    const report = path.join(dir, 'report.html');
    const ciOut = path.join(dir, 'summary.md');
    const manifestOnly = path.join(dir, 'manifest-only.json');
    const manifestCombined = path.join(dir, 'manifest-combined.json');
    const history = path.join(dir, 'history.json');

    const jsonOnly = await cli([input, '--json', '--details']);
    expect(jsonOnly.code, jsonOnly.stderr).toBe(0);
    expect(jsonOnly.stderr).toBe('');
    expect(JSON.parse(jsonOnly.stdout)).toMatchObject({
      schemaVersion: 2,
      warnings: { skippedAttachments: 0 },
    });

    const ciMarkdown = await cli([input, '--ci', 'markdown', '--details']);
    expect(ciMarkdown.code, ciMarkdown.stderr).toBe(0);
    expect(ciMarkdown.stderr).toBe('');
    expect(ciMarkdown.stdout.length).toBeGreaterThan(0);

    const ciGithub = await cli([input, '--ci', 'github', '--details']);
    expect(ciGithub.code, ciGithub.stderr).toBe(0);
    expect(ciGithub.stderr).toBe('');
    expect(ciGithub.stdout.length).toBeGreaterThan(0);

    const manifestRun = await cli([
      input,
      '--manifest',
      manifestOnly,
      '--details',
    ]);
    expect(manifestRun.code, manifestRun.stderr).toBe(0);
    expect(manifestRun.stderr).toBe('');
    expect(manifestRun.stdout).toBe(`Manifest written to ${manifestOnly}\n`);
    expect((await readManifest(manifestOnly)).schemaVersion).toBe(1);

    const combined = await cli([
      input,
      '--out',
      report,
      '--json',
      '--ci',
      'markdown',
      '--ci-out',
      ciOut,
      '--manifest',
      manifestCombined,
      '--details',
    ]);
    expect(combined.code, combined.stderr).toBe(0);
    expect(combined.stderr).toBe('');
    expect(JSON.parse(combined.stdout)).toHaveProperty('warnings');
    expect(await exists(report)).toBe(true);
    expect(await exists(ciOut)).toBe(true);
    expect((await readManifest(manifestCombined)).artifacts).toEqual([
      { kind: 'report', path: 'report.html' },
      { kind: 'ci-markdown', path: 'summary.md' },
    ]);

    const report2 = path.join(dir, 'report-history.html');
    const historyRun = await cli([
      input,
      '--out',
      report2,
      '--json',
      '--history',
      history,
      '--details',
    ]);
    expect(historyRun.code, historyRun.stderr).toBe(0);
    expect(historyRun.stderr).toBe('');
    expect(JSON.parse(historyRun.stdout)).toHaveProperty('warnings');
    expect(await exists(report2)).toBe(true);
    expect(await exists(history)).toBe(true);
  });

  it('keeps exit code precedence: usage 2 before reads, input/write failures 1 before output', async () => {
    const dir = await tempDir();
    const missing = path.join(dir, 'missing.ndjson');
    const report = path.join(dir, 'report.html');

    const usage = await cli([missing, '--out', report, '--details']);
    expect(usage.code).toBe(2);
    expect(firstLine(usage.stderr)).toContain('--details');
    expect(usage.stderr).not.toMatch(/no such file/i);
    expect(await exists(report)).toBe(false);

    const malformed = path.join(dir, 'malformed.ndjson');
    await writeFile(malformed, '{"not":"an envelope"}\n', 'utf8');
    const invalidInput = await cli([malformed, '--json', '--details']);
    expect(invalidInput.code).toBe(1);
    expect(invalidInput.stdout).toBe('');
    expect(invalidInput.stderr).not.toMatch(/Unknown option/i);

    const manifestDir = path.join(dir, 'manifest-dir');
    await mkdir(manifestDir);
    const input = fixturePath('messages/screenshot.ndjson');
    const writeFailure = await cli([
      input,
      '--out',
      report,
      '--json',
      '--details',
      '--manifest',
      manifestDir,
    ]);
    expect(writeFailure.code).toBe(1);
    expect(writeFailure.stdout).toBe('');
    expect(writeFailure.stderr).toContain('Cannot write manifest to');
    expect(await exists(report)).toBe(true);
  });

  it('lists --details in --help', async () => {
    const help = await cli(['--help']);
    expect(help.code).toBe(0);
    expect(help.stdout).toContain('--details');
  });
});

describe('--details manifest failure locations', () => {
  it('adds Messages locations to manifest failures only under details', async () => {
    const dir = await tempDir();
    const input = await writeEnvelopes(dir, 'failed.ndjson', failedMessagesRun);
    const detailsManifest = path.join(dir, 'details-manifest.json');
    const defaultManifest = path.join(dir, 'default-manifest.json');

    const detailed = await cli([
      input,
      '--json',
      '--details',
      '--manifest',
      detailsManifest,
    ]);
    expect(detailed.code, detailed.stderr).toBe(0);
    expect(detailed.stderr).toBe('');
    const summary = JSON.parse(detailed.stdout) as ReportSummary;
    const scenario = summary.scenarios[0];
    if (!scenario) throw new Error('missing failed scenario');
    expect(scenario).toMatchObject({
      line: 12,
      column: 4,
      rule: 'Card rules',
      backgrounds: ['Orders ready', 'Card network up'],
    });

    const manifest = await readManifest(detailsManifest);
    expect(Object.keys(manifest)).toEqual([
      'schemaVersion',
      'tool',
      'status',
      'counts',
      'attachments',
      'warnings',
      'artifacts',
      'failures',
    ]);
    expect(manifest.schemaVersion).toBe(1);
    expect(manifest.failures).toEqual([
      {
        feature: 'Checkout',
        name: 'pays by card',
        uri: 'features/checkout.feature',
        line: 12,
        column: 4,
      },
    ]);
    expect(Object.keys(manifest.failures[0] ?? {})).toEqual([
      'feature',
      'name',
      'uri',
      'line',
      'column',
    ]);

    const withoutDetails = await cli([input, '--manifest', defaultManifest]);
    expect(withoutDetails.code, withoutDetails.stderr).toBe(0);
    const defaultSummary = await summarizeReport(input);
    const expectedDefault = serializeRunManifest(
      buildRunManifest(defaultSummary, 0, [], defaultManifest),
    );
    const defaultText = await readFile(defaultManifest, 'utf8');
    expect(defaultText).toBe(expectedDefault);
    const defaultDoc = await readManifest(defaultManifest);
    expect(Object.keys(defaultDoc.failures[0] ?? {})).toEqual([
      'feature',
      'name',
      'uri',
    ]);
    expect(defaultText).not.toContain('"line"');
    expect(defaultText).not.toContain('"column"');
  });

  it('adds Playwright and example-row locations to manifest failures under details', async () => {
    const dir = await tempDir();
    const playwrightManifest = path.join(dir, 'playwright.json');
    const playwrightInput = fixturePath('playwright/skipped-no-steps.json');

    const playwrightRun = await cli([
      playwrightInput,
      '--manifest',
      playwrightManifest,
      '--details',
    ]);
    expect(playwrightRun.code, playwrightRun.stderr).toBe(0);
    const playwright = await readManifest(playwrightManifest);
    expect(playwright.failures).toEqual([
      {
        feature: 'chromium',
        name: 'fails',
        uri: 'skip.spec.ts',
        line: 7,
        column: 3,
      },
    ]);
    expect(Object.keys(playwright.failures[0] ?? {})).toEqual([
      'feature',
      'name',
      'uri',
      'line',
      'column',
    ]);

    const examplesManifest = path.join(dir, 'examples.json');
    const examplesInput = fixturePath('messages/examples-tables.ndjson');
    const examplesRun = await cli([
      examplesInput,
      '--manifest',
      examplesManifest,
      '--details',
      '--json',
    ]);
    expect(examplesRun.code, examplesRun.stderr).toBe(0);
    const examplesSummary = await summarizeReport(examplesInput, withDetails());
    const examples = await readManifest(examplesManifest);
    const expectedExamples = examplesSummary.scenarios
      .filter((row) => row.executed && row.status === 'failed')
      .slice(0, 10)
      .map((row) => ({
        feature: row.feature,
        name: row.name,
        ...(row.example === undefined ? {} : { example: row.example }),
        uri: row.uri,
        ...(row.line === undefined ? {} : { line: row.line }),
        ...(row.column === undefined ? {} : { column: row.column }),
      }));
    expect(examples.failures).toEqual(expectedExamples);
    expect(Object.keys(examples.failures[0] ?? {})).toEqual([
      'feature',
      'name',
      'example',
      'uri',
      'line',
      'column',
    ]);
  });

  it('adds legacy line-only locations and no JUnit locations under details', async () => {
    const dir = await tempDir();
    const legacyManifest = path.join(dir, 'legacy.json');
    const legacyInput = fixturePath('legacy/failed.json');
    const legacyRun = await cli([
      legacyInput,
      '--manifest',
      legacyManifest,
      '--details',
    ]);
    expect(legacyRun.code, legacyRun.stderr).toBe(0);
    const legacy = await readManifest(legacyManifest);
    expect(legacy.failures).toEqual([
      {
        feature: 'Happy HTML reporting',
        name: 'Fred wants to see passing scenarios in the HTML report',
        uri: 'features/happy.feature',
        line: 11,
      },
    ]);
    expect(Object.keys(legacy.failures[0] ?? {})).toEqual([
      'feature',
      'name',
      'uri',
      'line',
    ]);

    const junitManifest = path.join(dir, 'junit.json');
    const junitInput = fixturePath('junit/basic.xml');
    const junitRun = await cli([
      junitInput,
      '--manifest',
      junitManifest,
      '--details',
    ]);
    expect(junitRun.code, junitRun.stderr).toBe(0);
    const junit = await readManifest(junitManifest);
    expect(junit.failures).toEqual([
      {
        feature: 'checkout',
        name: 'expired coupon',
        uri: 'basic.xml',
      },
    ]);
    expect(Object.keys(junit.failures[0] ?? {})).toEqual([
      'feature',
      'name',
      'uri',
    ]);
  });

  it('omits unsafe integer locations from detail summary and manifest failures', async () => {
    const dir = await tempDir();
    const input = await writeEnvelopes(
      dir,
      'unsafe-location.ndjson',
      messagesEnvelopes({
        uri: 'features/unsafe-location.feature',
        scenarios: [
          {
            id: 'unsafe-location',
            name: 'unsafe location failure',
            pickleLocation: { line: 1e300, column: 1e300 },
            attempts: [{ status: 'FAILED', message: 'boom' }],
          },
        ],
      }),
    );
    const manifest = path.join(dir, 'unsafe-location.json');
    const result = await cli([
      input,
      '--json',
      '--details',
      '--manifest',
      manifest,
    ]);
    expect(result.code, result.stderr).toBe(0);
    const summary = JSON.parse(result.stdout) as ReportSummary;
    expect(summary.scenarios[0]).not.toHaveProperty('line');
    expect(summary.scenarios[0]).not.toHaveProperty('column');
    const doc = await readManifest(manifest);
    expect(doc.failures).toEqual([
      {
        feature: 'Details feature',
        name: 'unsafe location failure',
        uri: 'features/unsafe-location.feature',
      },
    ]);
    expect(Object.keys(doc.failures[0] ?? {})).toEqual([
      'feature',
      'name',
      'uri',
    ]);
  });
});

describe('--details warnings, baselines and skipped attachments', () => {
  it('reports skipped attachments count-only in JSON/manifest and keeps summary stderr clean', async () => {
    const dir = await tempDir();
    const outside = await tempDir('tolkira-cli-details-outside-');
    const secret = path.join(outside, 'secret.png');
    await writeFile(secret, 'outside secret must not be read', 'utf8');
    const input = await writeAttachmentReport(dir, [
      { name: 'secret.png', contentType: 'image/png', path: secret },
    ]);

    const defaultRun = await cli([input, '--json']);
    expect(defaultRun.code, defaultRun.stderr).toBe(0);
    expect(defaultRun.stderr).toBe('');
    expect(JSON.parse(defaultRun.stdout)).not.toHaveProperty('warnings');

    const manifest = path.join(dir, 'manifest.json');
    const summaryRun = await cli([
      input,
      '--json',
      '--details',
      '--manifest',
      manifest,
    ]);
    expect(summaryRun.code, summaryRun.stderr).toBe(0);
    expect(summaryRun.stderr).toBe('');
    const parsed = JSON.parse(summaryRun.stdout) as ReportSummary;
    expect(parsed.warnings).toEqual({ skippedAttachments: 1 });
    expect(parsed.attachments).toEqual({ total: 0, bytes: 0 });
    const manifestText = await readFile(manifest, 'utf8');
    expect((JSON.parse(manifestText) as ManifestDocument).warnings).toEqual({
      skippedAttachments: 1,
    });
    expect(summaryRun.stdout).not.toContain('secret.png');
    expect(summaryRun.stdout).not.toContain(outside);
    expect(manifestText).not.toContain('secret.png');
    expect(manifestText).not.toContain(outside);

    const report = path.join(dir, 'report.html');
    const htmlRun = await cli([input, '--out', report, '--json', '--details']);
    expect(htmlRun.code, htmlRun.stderr).toBe(0);
    expect(htmlRun.stderr).toMatch(/1 path attachment was skipped/);
    expect(JSON.parse(htmlRun.stdout)).toMatchObject({
      warnings: { skippedAttachments: 1 },
    });
    expect(htmlRun.stdout).not.toContain('secret.png');
  });

  it('accepts a detail summary as baseline without changing comparison output', async () => {
    const dir = await tempDir();
    const baselineInput = fixturePath('legacy/happy.json');
    const current = fixturePath('legacy/failed.json');
    const defaultFile = await writeJsonFile(
      dir,
      'default-baseline.json',
      await summarizeReport(baselineInput),
    );
    const detailsFile = await writeJsonFile(
      dir,
      'details-baseline.json',
      await summarizeReport(baselineInput, withDetails()),
    );

    const fromDefault = await cli([
      current,
      '--json',
      '--baseline',
      defaultFile,
    ]);
    const fromDetails = await cli([
      current,
      '--json',
      '--baseline',
      detailsFile,
    ]);
    expect(fromDefault.code, fromDefault.stderr).toBe(0);
    expect(fromDetails.code, fromDetails.stderr).toBe(0);
    expect(fromDetails.stdout).toBe(fromDefault.stdout);
    const compared = JSON.parse(fromDefault.stdout) as {
      schemaVersion: number;
      baseline?: unknown;
    };
    expect(compared.schemaVersion).toBe(2);
    expect(compared.baseline).toBeDefined();

    const detailedRun = await cli([
      current,
      '--json',
      '--details',
      '--baseline',
      detailsFile,
    ]);
    expect(detailedRun.code, detailedRun.stderr).toBe(0);
    const detailed = JSON.parse(detailedRun.stdout) as ReportSummary;
    expect(detailed.schemaVersion).toBe(2);
    expect(detailed.baseline).toEqual(compared.baseline);
    expect(detailed.warnings).toBeDefined();
    expect(detailed.scenarios.some((scenario) => scenario.line === 11)).toBe(
      true,
    );
  });
});
