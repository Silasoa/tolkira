import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { runCli } from '../src/cli.js';
import { messagesEnvelopes, writeEnvelopes } from './details-fixtures.js';
import { fixturePath } from './fixtures.js';
import {
  detailsCiOptions,
  formatCiAs,
  makeSummary,
  scenario,
  step,
  writeHookOnlyFailed,
} from './ci-s3-fixtures.js';

const dirs: string[] = [];

afterEach(async () => {
  vi.unstubAllGlobals();
  await Promise.all(
    dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  );
});

async function tempDir(prefix = 'tolkira-ci-s3-generic-'): Promise<string> {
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

function firstLine(text: string): string {
  return text.split('\n')[0] ?? '';
}

function hasLoneSurrogate(text: string): boolean {
  return /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(
    text,
  );
}

describe('generic CI format lines', () => {
  it('emits error lines with location, identity and message plus warning lines', () => {
    const summary = makeSummary([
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

    expect(formatCiAs(summary, 'generic', detailsCiOptions())).toBe(
      'tolkira: error: features/checkout.feature:6:3: Checkout: pays by card: Expected 200, got 500\n' +
        'tolkira: warning: Checkout: webhook skip was skipped\n' +
        'tolkira: summary: 2 scenarios: 1 failed, 1 skipped, 0 unexecuted\n',
    );
  });

  it('uses line-only location, no location without details and name-only identity', () => {
    const withLine = makeSummary([
      scenario({
        feature: '',
        name: 'solo failure',
        uri: 'features/solo.feature',
        line: 6,
        status: 'failed',
        steps: [step({ status: 'failed', message: 'boom' })],
      }),
    ]);
    expect(formatCiAs(withLine, 'generic', detailsCiOptions())).toBe(
      'tolkira: error: features/solo.feature:6: solo failure: boom\n' +
        'tolkira: summary: 1 scenarios: 1 failed, 0 unexecuted\n',
    );

    const plain = makeSummary([
      scenario({
        feature: '',
        name: 'solo failure',
        uri: 'features/solo.feature',
        status: 'failed',
        steps: [step({ status: 'failed', message: 'boom' })],
      }),
    ]);
    expect(formatCiAs(plain, 'generic')).toBe(
      'tolkira: error: solo failure: boom\n' +
        'tolkira: summary: 1 scenarios: 1 failed, 0 unexecuted\n',
    );

    const emptyUri = makeSummary([
      scenario({
        feature: '',
        name: 'no file',
        uri: '',
        line: 6,
        column: 2,
        status: 'failed',
        steps: [step({ status: 'failed', message: 'boom' })],
      }),
    ]);
    expect(formatCiAs(emptyUri, 'generic', detailsCiOptions())).toBe(
      'tolkira: error: no file: boom\n' +
        'tolkira: summary: 1 scenarios: 1 failed, 0 unexecuted\n',
    );
  });

  it('maps every status and ignores unexecuted rows', () => {
    const summary = makeSummary([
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

    expect(formatCiAs(summary, 'generic')).toBe(
      [
        'tolkira: error: F: Fails: Scenario failed',
        'tolkira: error: F: Undefined: Scenario failed',
        'tolkira: error: F: Ambiguous: Scenario failed',
        'tolkira: warning: F: Skipped was skipped',
        'tolkira: warning: F: Pending was pending',
        'tolkira: warning: F: Unknown was unknown',
        'tolkira: summary: 6 scenarios: 1 failed, 1 skipped, 1 pending, 1 undefined, 1 ambiguous, 1 unknown, 1 unexecuted',
      ].join('\n') + '\n',
    );
    expect(formatCiAs(summary, 'generic')).not.toContain('Not run');
  });

  it('handles empty, all-unexecuted and run-failed summaries with GitHub counts wording', () => {
    expect(formatCiAs(makeSummary([]), 'generic')).toBe(
      'tolkira: summary: No scenarios\n',
    );

    const allUnexecuted = makeSummary([
      scenario({ name: 'Never run', status: 'unknown', executed: false }),
    ]);
    expect(formatCiAs(allUnexecuted, 'generic')).toBe(
      'tolkira: summary: 0 executed scenarios: 1 unexecuted\n',
    );

    const runFailed = makeSummary([scenario({ name: 'Passes' })]);
    runFailed.status = 'failed';
    expect(formatCiAs(runFailed, 'generic')).toBe(
      'tolkira: error: Run failed: The report summary is failed but no scenario-level error was emitted.\n' +
        'tolkira: summary: 1 scenarios: 1 passed, 0 unexecuted; run failed\n',
    );

    const failedEmpty = makeSummary([]);
    failedEmpty.status = 'failed';
    expect(formatCiAs(failedEmpty, 'generic')).toBe(
      'tolkira: error: Run failed: The report summary is failed but no scenario-level error was emitted.\n' +
        'tolkira: summary: No scenarios\n',
    );

    const scenarioFailure = makeSummary([
      scenario({
        name: 'Fails',
        status: 'failed',
        steps: [step({ status: 'failed', message: 'boom' })],
      }),
    ]);
    scenarioFailure.status = 'failed';
    expect(formatCiAs(scenarioFailure, 'generic')).toBe(
      'tolkira: error: CI feature: Fails: boom\n' +
        'tolkira: summary: 1 scenarios: 1 failed, 0 unexecuted\n',
    );
  });

  it('sanitises hostile text, collapses whitespace and keeps one inert tolkira line', () => {
    const feature = 'Feat: a,b%';
    const name =
      'Name\u001b[31mred\u001b[0m\u001b]0;t\u0007\u202e\u0007\t\r\n\u2028\u2029\u0085end';
    const message =
      'boom\u001b[31mred\u001b[0m\u001b]0;t\u0007\u202e\u0000\u0007\t\r\n\u2028\u2029\u0085end';
    const summary = makeSummary([
      scenario({
        feature,
        name,
        status: 'failed',
        steps: [step({ status: 'failed', message })],
      }),
    ]);

    const output = formatCiAs(summary, 'generic');

    expect(output).toBe(
      'tolkira: error: Feat: a,b%: Namered end: boomred end\n' +
        'tolkira: summary: 1 scenarios: 1 failed, 0 unexecuted\n',
    );
    for (const control of [
      '\u001b',
      '\u0000',
      '\u0007',
      '\t',
      '\r',
      '\u0080',
      '\u202e',
      '\u2028',
      '\u2029',
      '\u0085',
    ]) {
      expect(output).not.toContain(control);
    }

    const nel = makeSummary([
      scenario({
        feature: '',
        name: 'Nel',
        status: 'failed',
        steps: [step({ status: 'failed', message: 'a\u0085b\r\n\n\tc' })],
      }),
    ]);
    expect(formatCiAs(nel, 'generic')).toBe(
      'tolkira: error: Nel: a b c\n' +
        'tolkira: summary: 1 scenarios: 1 failed, 0 unexecuted\n',
    );
  });

  it('sanitises a hostile location URI into one inert line', () => {
    const summary = makeSummary([
      scenario({
        feature: '',
        name: 'Hostile URI',
        uri: 'features/a\u001b[31m\u202e\tb\nc.feature',
        line: 6,
        column: 2,
        status: 'failed',
        steps: [step({ status: 'failed', message: 'boom' })],
      }),
    ]);

    const output = formatCiAs(summary, 'generic', detailsCiOptions());

    expect(output).toBe(
      'tolkira: error: features/a b c.feature:6:2: Hostile URI: boom\n' +
        'tolkira: summary: 1 scenarios: 1 failed, 0 unexecuted\n',
    );
    expect(output).not.toContain('\u001b');
    expect(output).not.toContain('\u202e');
    expect(output).not.toContain('\t');
  });

  it('neutralises ::error and newline injection with the fixed prefix', () => {
    const summary = makeSummary([
      scenario({
        feature: 'CI feature',
        name: 'evil\n::error title=x::',
        status: 'failed',
        steps: [step({ status: 'failed', message: 'boom\n::error title=y::' })],
      }),
    ]);

    const output = formatCiAs(summary, 'generic');
    const lines = output.trimEnd().split('\n');

    expect(lines).toEqual([
      'tolkira: error: CI feature: evil ::error title=x::: boom ::error title=y::',
      'tolkira: summary: 1 scenarios: 1 failed, 0 unexecuted',
    ]);
    expect(lines.every((line) => line.startsWith('tolkira: '))).toBe(true);
    expect(lines.some((line) => line.startsWith('::'))).toBe(false);
  });

  it('truncates identity at 200 and message at 4000 code points with [truncated]', () => {
    const overIdentity = makeSummary([
      scenario({
        feature: 'f'.repeat(100),
        name: 'n'.repeat(101),
        status: 'failed',
        steps: [step({ status: 'failed', message: 'boom' })],
      }),
    ]);
    expect(formatCiAs(overIdentity, 'generic')).toBe(
      `tolkira: error: ${'f'.repeat(100)}: ${'n'.repeat(98)}[truncated]: boom\n` +
        'tolkira: summary: 1 scenarios: 1 failed, 0 unexecuted\n',
    );

    const exactIdentity = makeSummary([
      scenario({
        feature: '',
        name: 'n'.repeat(200),
        status: 'failed',
        steps: [step({ status: 'failed', message: 'boom' })],
      }),
    ]);
    expect(formatCiAs(exactIdentity, 'generic')).toContain(
      `tolkira: error: ${'n'.repeat(200)}: boom\n`,
    );

    const warningIdentity = makeSummary([
      scenario({
        feature: '',
        name: 's'.repeat(201),
        status: 'skipped',
      }),
    ]);
    expect(formatCiAs(warningIdentity, 'generic')).toContain(
      `tolkira: warning: ${'s'.repeat(200)}[truncated] was skipped\n`,
    );

    const overMessage = makeSummary([
      scenario({
        feature: '',
        name: 'Long',
        status: 'failed',
        steps: [
          step({
            status: 'failed',
            message: `\u001b[31m${'a'.repeat(4000)}tail`,
          }),
        ],
      }),
    ]);
    expect(formatCiAs(overMessage, 'generic')).toContain(
      `tolkira: error: Long: ${'a'.repeat(4000)}[truncated]\n`,
    );

    const exactMessage = makeSummary([
      scenario({
        feature: '',
        name: 'Exact',
        status: 'failed',
        steps: [step({ status: 'failed', message: 'a'.repeat(4000) })],
      }),
    ]);
    expect(formatCiAs(exactMessage, 'generic')).toContain(
      `tolkira: error: Exact: ${'a'.repeat(4000)}\n`,
    );

    const surrogateIdentity = makeSummary([
      scenario({
        feature: '',
        name: `${'a'.repeat(199)}\u{1F600}b`,
        status: 'failed',
        steps: [step({ status: 'failed', message: 'boom' })],
      }),
    ]);
    const identityOutput = formatCiAs(surrogateIdentity, 'generic');
    expect(identityOutput).toContain(
      `tolkira: error: ${'a'.repeat(199)}\u{1F600}[truncated]: boom\n`,
    );
    expect(hasLoneSurrogate(identityOutput)).toBe(false);

    const surrogateMessage = makeSummary([
      scenario({
        feature: '',
        name: 'Surrogate',
        status: 'failed',
        steps: [
          step({
            status: 'failed',
            message: `${'a'.repeat(3999)}\u{1F600}tail`,
          }),
        ],
      }),
    ]);
    const messageOutput = formatCiAs(surrogateMessage, 'generic');
    expect(messageOutput).toContain(
      `tolkira: error: Surrogate: ${'a'.repeat(3999)}\u{1F600}[truncated]\n`,
    );
    expect(hasLoneSurrogate(messageOutput)).toBe(false);
  });

  it('caps 50 errors and 20 warnings with one omission line and complete counts', () => {
    const scenarios = [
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
    ];
    const output = formatCiAs(makeSummary(scenarios), 'generic');
    const lines = output.trimEnd().split('\n');
    const errors = lines.filter((line) => line.startsWith('tolkira: error: '));
    const warnings = lines.filter(
      (line) =>
        line.startsWith('tolkira: warning: ') &&
        !line.includes('annotations omitted'),
    );

    expect(errors).toHaveLength(50);
    expect(errors[0]).toContain('Fail 00');
    expect(errors[49]).toContain('Fail 49');
    expect(output).not.toContain('Fail 50');
    expect(output).not.toContain('Fail 54');
    expect(warnings).toHaveLength(20);
    expect(warnings[0]).toContain('Skip 00');
    expect(warnings[19]).toContain('Skip 19');
    expect(output).not.toContain('Skip 20');
    expect(output).not.toContain('Skip 24');
    expect(lines).toContain('tolkira: warning: 10 more annotations omitted');
    expect(lines.at(-1)).toBe(
      'tolkira: summary: 80 scenarios: 55 failed, 25 skipped, 0 unexecuted',
    );
    expect(lines).toHaveLength(72);
  });

  it('does not add an omission line at exactly 50 errors and 20 warnings and counts boundaries', () => {
    const exactScenarios = [
      ...Array.from({ length: 50 }, (_, index) =>
        scenario({ name: `Fail ${index}`, status: 'failed' }),
      ),
      ...Array.from({ length: 20 }, (_, index) =>
        scenario({ name: `Skip ${index}`, status: 'skipped' }),
      ),
    ];
    const exactOutput = formatCiAs(makeSummary(exactScenarios), 'generic');
    expect(exactOutput.trimEnd().split('\n')).toHaveLength(71);
    expect(exactOutput).not.toContain('annotations omitted');

    const overErrors = Array.from({ length: 51 }, (_, index) =>
      scenario({ name: `Fail ${index}`, status: 'failed' }),
    );
    expect(formatCiAs(makeSummary(overErrors), 'generic')).toContain(
      'tolkira: warning: 1 more annotations omitted\n',
    );

    const overWarnings = Array.from({ length: 21 }, (_, index) =>
      scenario({ name: `Skip ${index}`, status: 'skipped' }),
    );
    expect(formatCiAs(makeSummary(overWarnings), 'generic')).toContain(
      'tolkira: warning: 1 more annotations omitted\n',
    );

    const withUnexecuted = makeSummary([
      ...Array.from({ length: 50 }, (_, index) =>
        scenario({ name: `Fail ${index}`, status: 'failed' }),
      ),
      scenario({
        name: 'Unexecuted failure',
        status: 'failed',
        executed: false,
      }),
    ]);
    const unexecutedOutput = formatCiAs(withUnexecuted, 'generic');
    expect(unexecutedOutput).not.toContain('Unexecuted failure');
    expect(unexecutedOutput).toContain(
      'tolkira: summary: 50 scenarios: 50 failed, 1 unexecuted\n',
    );
  });
});

describe('--ci generic CLI contract', () => {
  it('prints location-aware lines with --details and location-less lines without in fixed bytes', async () => {
    const dir = await tempDir();
    const input = await writeEnvelopes(
      dir,
      'generic.ndjson',
      messagesEnvelopes({
        uri: 'file:///home/alice/proj/features/checkout.feature',
        featureName: 'Checkout',
        scenarios: [
          {
            id: 'failed',
            name: 'pays by card',
            pickleLocation: { line: 6, column: 3 },
            attempts: [{ status: 'FAILED', message: 'Expected 200, got 500' }],
          },
          {
            id: 'skipped',
            name: 'webhook skip',
            pickleLocation: { line: 10, column: 2 },
            attempts: [{ status: 'SKIPPED' }],
          },
        ],
      }),
    );

    const detailed = await cli([input, '--ci', 'generic', '--details']);
    expect(detailed.code, detailed.stderr).toBe(0);
    expect(detailed.stderr).toBe('');
    expect(detailed.stdout).toBe(
      'tolkira: error: features/checkout.feature:6:3: Checkout: pays by card: Expected 200, got 500\n' +
        'tolkira: warning: features/checkout.feature:10:2: Checkout: webhook skip was skipped\n' +
        'tolkira: summary: 2 scenarios: 1 failed, 1 skipped, 0 unexecuted\n',
    );
    expect(detailed.stdout).not.toContain('/home/');
    expect(detailed.stdout).not.toContain('file://');

    const repeated = await cli([input, '--ci', 'generic', '--details']);
    expect(repeated.stdout).toBe(detailed.stdout);

    const plain = await cli([input, '--ci', 'generic']);
    expect(plain.code, plain.stderr).toBe(0);
    expect(plain.stderr).toBe('');
    expect(plain.stdout).toBe(
      'tolkira: error: Checkout: pays by card: Expected 200, got 500\n' +
        'tolkira: warning: Checkout: webhook skip was skipped\n' +
        'tolkira: summary: 2 scenarios: 1 failed, 1 skipped, 0 unexecuted\n',
    );
  });

  it('handles empty, single-scenario and hook-only run-failed CLI inputs', async () => {
    const empty = await cli([
      fixturePath('messages', 'empty-none.ndjson'),
      '--ci',
      'generic',
    ]);
    expect(empty.code, empty.stderr).toBe(0);
    expect(empty.stdout).toBe('tolkira: summary: No scenarios\n');

    const dir = await tempDir();
    const single = await writeEnvelopes(
      dir,
      'single.ndjson',
      messagesEnvelopes({
        featureName: '',
        uri: 'features/single.feature',
        scenarios: [
          {
            id: 'single',
            name: 'Solo scenario',
            attempts: [{ status: 'FAILED', message: 'boom' }],
          },
        ],
      }),
    );
    const singleRun = await cli([single, '--ci', 'generic']);
    expect(singleRun.code, singleRun.stderr).toBe(0);
    expect(singleRun.stdout).toBe(
      'tolkira: error: Solo scenario: boom\n' +
        'tolkira: summary: 1 scenarios: 1 failed, 0 unexecuted\n',
    );

    const hookOnly = await writeHookOnlyFailed(dir);
    const hookRun = await cli([hookOnly, '--ci', 'generic']);
    expect(hookRun.code, hookRun.stderr).toBe(0);
    expect(hookRun.stderr).toBe('');
    expect(hookRun.stdout).toBe(
      'tolkira: error: Run failed: The report summary is failed but no scenario-level error was emitted.\n' +
        'tolkira: summary: 0 executed scenarios: 1 unexecuted; run failed\n',
    );
  });

  it('sanitises hostile input through the CLI into one inert line per annotation', async () => {
    const dir = await tempDir();
    const input = await writeEnvelopes(
      dir,
      'hostile.ndjson',
      messagesEnvelopes({
        uri: 'features/hostile.feature',
        featureName: 'Checkout',
        scenarios: [
          {
            id: 'hostile',
            name: 'Evil\u001b[31m\n::error title=x::',
            pickleLocation: { line: 6, column: 2 },
            attempts: [
              {
                status: 'FAILED',
                message: 'boom\u001b]0;t\u0007\u202e\t\r\n\u2028next',
              },
            ],
          },
        ],
      }),
    );

    const run = await cli([input, '--ci', 'generic', '--details']);
    expect(run.code, run.stderr).toBe(0);
    expect(run.stderr).toBe('');
    expect(run.stdout).toBe(
      'tolkira: error: features/hostile.feature:6:2: Checkout: Evil ::error title=x::: boom next\n' +
        'tolkira: summary: 1 scenarios: 1 failed, 0 unexecuted\n',
    );
    for (const line of run.stdout.trimEnd().split('\n')) {
      expect(line.startsWith('tolkira: ')).toBe(true);
      expect(line).not.toContain('\u001b');
      expect(line).not.toContain('\u202e');
      expect(line).not.toContain('\u2028');
      expect(line).not.toContain('\t');
    }
  });

  it('rejects --ci generic with --ci-out before reading inputs or writing anything', async () => {
    const dir = await tempDir();
    const missing = path.join(dir, 'missing.ndjson');
    const ciFile = path.join(dir, 'summary.md');
    const report = path.join(dir, 'report.html');

    const ciOut = await cli([
      missing,
      '--out',
      report,
      '--ci',
      'generic',
      '--ci-out',
      ciFile,
    ]);
    expect(ciOut.code).toBe(2);
    expect(ciOut.stdout).toBe('');
    const [ciOutError] = ciOut.stderr.split('\n');
    expect(ciOutError).toContain('--ci generic');
    expect(ciOutError).toContain('writes annotations to stdout');
    expect(ciOutError).toContain('--ci-out is only for --ci markdown');
    expect(ciOut.stderr).not.toMatch(/no such file/i);
    expect(await exists(ciFile)).toBe(false);
    expect(await exists(report)).toBe(false);

    const jsonConflict = await cli([
      missing,
      '--out',
      report,
      '--json',
      '--ci',
      'generic',
    ]);
    expect(jsonConflict.code).toBe(2);
    expect(jsonConflict.stdout).toBe('');
    const [jsonError] = jsonConflict.stderr.split('\n');
    expect(jsonError).toContain('--json');
    expect(jsonError).toContain('generic');
    expect(jsonError).toMatch(/drop/);
    expect(jsonError).not.toMatch(/--ci-out/i);
    expect(jsonConflict.stderr).not.toMatch(/no such file/i);
    expect(await exists(report)).toBe(false);
  });

  it('lists generic as a valid --ci value and rejects case variants', async () => {
    const invalid = await cli([
      fixturePath('legacy', 'failed.json'),
      '--ci',
      'yaml',
    ]);
    expect(invalid.code).toBe(2);
    expect(invalid.stdout).toBe('');
    expect(firstLine(invalid.stderr)).toMatch(
      /github.*azure.*generic.*markdown/,
    );

    const mismatched = await cli([
      fixturePath('legacy', 'failed.json'),
      '--ci',
      'Generic',
    ]);
    expect(mismatched.code).toBe(2);
    expect(mismatched.stdout).toBe('');
    expect(firstLine(mismatched.stderr)).toContain('Invalid --ci "Generic"');
  });

  it('owns stdout with --out and --fail-on and keeps machine output pure', async () => {
    const dir = await tempDir();
    const report = path.join(dir, 'report.html');
    const manifest = path.join(dir, 'run.json');
    const failed = fixturePath('legacy', 'failed.json');

    const plain = await cli([
      failed,
      '--out',
      report,
      '--manifest',
      manifest,
      '--ci',
      'generic',
    ]);
    expect(plain.code, plain.stderr).toBe(0);
    expect(plain.stderr).toBe('');
    expect(plain.stdout.startsWith('tolkira: ')).toBe(true);
    expect(plain.stdout).not.toContain('Report written to');
    expect(plain.stdout).not.toContain('Manifest written to');
    expect(await exists(report)).toBe(true);
    expect(await exists(manifest)).toBe(true);
    const plainReport = await readFile(report);
    const plainManifest = await readFile(manifest);

    const gated = await cli([
      failed,
      '--out',
      report,
      '--manifest',
      manifest,
      '--ci',
      'generic',
      '--fail-on',
      'failed',
    ]);
    expect(gated.code).toBe(3);
    expect(gated.stdout).toBe(plain.stdout);
    expect(gated.stderr).toBe('tolkira: fail-on gate triggered (failed)\n');
    expect(gated.stdout).not.toContain('fail-on gate');
    expect(await readFile(report)).toEqual(plainReport);
    // S2 manifest contract: --fail-on adds only the optional top-level gate block.
    const plainDocument = JSON.parse(plainManifest.toString('utf8')) as Record<
      string,
      unknown
    >;
    const gatedDocument = JSON.parse(
      await readFile(manifest, 'utf8'),
    ) as Record<string, unknown>;
    const { gate, ...gatedRest } = gatedDocument;
    expect(gate).toEqual({ failOn: ['failed'], triggered: true });
    expect(gatedRest).toEqual(plainDocument);
  });

  it('is deterministic and makes no network call', async () => {
    const fetchSpy = vi.fn<typeof fetch>(() =>
      Promise.reject(new Error('network must not be used')),
    );
    vi.stubGlobal('fetch', fetchSpy);
    const argv = [
      fixturePath('messages', 'all-statuses.ndjson'),
      '--ci',
      'generic',
      '--details',
    ];

    const first = await cli(argv);
    const second = await cli(argv);

    expect(first.code, first.stderr).toBe(0);
    expect(first.stderr).toBe('');
    expect(second.stdout).toBe(first.stdout);
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
