import { createHash } from 'node:crypto';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { runCli, type CliIO } from '../../src/cli.js';
import { planCli, type CliPlan } from '../../src/cli/plan.js';
import { version } from '../../src/index.js';
import { legacyFixture } from '../helpers/fixtures.js';

const fixture = legacyFixture('slowest-s14.json');
const PLAIN_CLI_REPORT_SHA256 =
  '5dc4cc8a61d79a70a6febb56fc0f2a7bddcabc55424f3081600054807e4551a7';
const tempDirs: string[] = [];

afterEach(async () => {
  await Promise.all(
    tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  );
});

async function tempDir(prefix = 'tolkira-s14-cli-'): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), prefix));
  tempDirs.push(dir);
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

async function runPlan(argv: string[]): Promise<CliPlan> {
  const result = await planCli(argv);
  if (!result.ok) {
    throw new Error(`expected a plan, got ${JSON.stringify(result)}`);
  }
  if (result.action.kind !== 'run') {
    throw new Error(`expected a run action, got ${result.action.kind}`);
  }
  return result.action.plan;
}

async function planFailure(argv: string[]) {
  const result = await planCli(argv);
  if (result.ok || result.kind !== 'message') {
    throw new Error(
      `expected a message failure, got ${JSON.stringify(result)}`,
    );
  }
  return result.message;
}

async function expectMissing(file: string): Promise<void> {
  await expect(readFile(file, 'utf8')).rejects.toMatchObject({
    code: 'ENOENT',
  });
}

function sha256(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

describe('S14 CLI --slowest', () => {
  it('maps boundaries 1 and 50 to the plan, accepts the equals form and stays absent by default', async () => {
    const dir = await tempDir();
    const report = path.join(dir, 'report.html');
    const pdf = path.join(dir, 'run.pdf');

    for (const value of ['1', '50', '10']) {
      const plan = await runPlan([
        fixture,
        '--out',
        report,
        '--slowest',
        value,
      ]);
      expect(plan.slowest, value).toBe(Number(value));
    }

    const equalsPlan = await runPlan([fixture, '--out', report, '--slowest=3']);
    expect(equalsPlan.slowest).toBe(3);

    const pdfPlan = await runPlan([fixture, '--pdf', pdf, '--slowest', '5']);
    expect(pdfPlan.slowest).toBe(5);

    const absent = await runPlan([fixture, '--out', report]);
    expect(Object.hasOwn(absent, 'slowest')).toBe(false);
  });

  it('rejects invalid values and a missing value before reads or writes', async () => {
    const dir = await tempDir();
    const report = path.join(dir, 'report.html');
    const invalidArgv: Array<[string, string[]]> = [
      ['zero', ['--slowest', '0']],
      ['above range', ['--slowest', '51']],
      ['leading zero', ['--slowest', '01']],
      ['fraction', ['--slowest', '1.5']],
      ['negative', ['--slowest=-1']],
      ['negative spaced', ['--slowest', '-1']],
      ['plus sign', ['--slowest', '+1']],
      ['exponent', ['--slowest', '1e1']],
      ['non-numeric', ['--slowest', 'abc']],
      ['infinity', ['--slowest', 'Infinity']],
      ['nan', ['--slowest', 'NaN']],
      ['trailing space', ['--slowest', '1 ']],
      ['leading space', ['--slowest', ' 1']],
      ['double zero', ['--slowest', '00']],
      ['negative zero', ['--slowest', '-0']],
      ['underscore', ['--slowest', '1_0']],
      ['empty equals', ['--slowest=']],
      ['empty value', ['--slowest', '']],
    ];

    for (const [name, option] of invalidArgv) {
      const message = await planFailure([fixture, '--out', report, ...option]);
      expect(message, name).toContain('--slowest');
      expect(message, name).not.toMatch(/Unknown option/i);
      expect(message, name).toMatch(/1\D{1,16}50/);
      const run = await cli([fixture, '--out', report, ...option]);
      expect(run.code, name).toBe(2);
      expect(run.stdout, name).toBe('');
      expect(run.stderr, name).toContain('--slowest');
      expect(run.stderr, name).toContain('Usage: tolkira');
      await expectMissing(report);
    }

    const missing = await planCli([fixture, '--out', report, '--slowest']);
    expect(missing.ok).toBe(false);
    if (!missing.ok && missing.kind === 'message') {
      expect(missing.message).toContain('--slowest');
      expect(missing.message).not.toMatch(/Unknown option/i);
    } else {
      throw new Error(
        `expected a message failure, got ${JSON.stringify(missing)}`,
      );
    }
    const missingRun = await cli([fixture, '--out', report, '--slowest']);
    expect(missingRun.code).toBe(2);
    expect(missingRun.stdout).toBe('');
    expect(missingRun.stderr).toContain('--slowest');
    expect(missingRun.stderr).toContain('Usage: tolkira');
    await expectMissing(report);

    const broken = path.join(dir, 'broken.json');
    const existing = path.join(dir, 'existing.html');
    await writeFile(broken, '{"config":', 'utf8');
    await writeFile(existing, 'keep me', 'utf8');
    const invalid = await cli([broken, '--out', existing, '--slowest', '0']);
    expect(invalid.code).toBe(2);
    expect(invalid.stdout).toBe('');
    expect(invalid.stderr).toContain('--slowest');
    expect(invalid.stderr).not.toContain('Invalid JSON');
    await expect(readFile(existing, 'utf8')).resolves.toBe('keep me');
    expect((await readdir(dir)).sort()).toEqual([
      'broken.json',
      'existing.html',
    ]);
  });

  it('requires --out or --pdf and rejects summary-only surfaces before reads', async () => {
    const dir = await tempDir();
    const report = path.join(dir, 'report.html');
    const pdf = path.join(dir, 'run.pdf');
    const surfaces: Array<[string, string[]]> = [
      ['json', ['--json']],
      ['email', ['--email', path.join(dir, 'email.html')]],
      ['ci github', ['--ci', 'github']],
      [
        'ci markdown',
        ['--ci', 'markdown', '--ci-out', path.join(dir, 'ci.md')],
      ],
      ['manifest', ['--manifest', path.join(dir, 'manifest.json')]],
      ['index', ['--index', path.join(dir, 'index.md')]],
    ];

    for (const [name, surface] of surfaces) {
      const argv = [fixture, '--slowest', '5', ...surface];
      const message = await planFailure(argv);
      expect(message, name).toMatch(
        /--slowest[^\n]*requires[^\n]*--out[^\n]*--pdf/,
      );
      const run = await cli(argv);
      expect(run.code, name).toBe(2);
      expect(run.stdout, name).toBe('');
      expect(run.stderr, name).toContain('--slowest');
      expect(run.stderr, name).toContain('Usage: tolkira');
    }

    const broken = path.join(dir, 'broken.json');
    await writeFile(broken, '{"config":', 'utf8');
    const beforeRead = await cli([broken, '--json', '--slowest', '5']);
    expect(beforeRead.code).toBe(2);
    expect(beforeRead.stdout).toBe('');
    expect(beforeRead.stderr).toContain('--slowest');
    expect(beforeRead.stderr).not.toContain('Invalid JSON');

    const outAndJson = await runPlan([
      fixture,
      '--out',
      report,
      '--json',
      '--slowest',
      '3',
    ]);
    expect(outAndJson.slowest).toBe(3);
    const pdfOnly = await runPlan([fixture, '--pdf', pdf, '--slowest', '5']);
    expect(pdfOnly.slowest).toBe(5);
    const both = await runPlan([
      fixture,
      '--out',
      report,
      '--pdf',
      pdf,
      '--slowest',
      '2',
    ]);
    expect(both.slowest).toBe(2);
  });

  it('keeps help and version precedence and rejects the flag with --capabilities', async () => {
    const help = await cli(['--help', '--slowest', 'nonsense']);
    expect(help.code).toBe(0);
    expect(help.stderr).toBe('');
    expect(help.stdout).toContain('--slowest');

    const versionRun = await cli(['--version', '--slowest', 'nonsense']);
    expect(versionRun.code).toBe(0);
    expect(versionRun.stdout).toBe(`${version}\n`);
    expect(versionRun.stderr).toBe('');

    const capabilities = await cli(['--capabilities', '--slowest', '5']);
    expect(capabilities.code).toBe(2);
    expect(capabilities.stdout).toBe('');
    expect(capabilities.stderr).toContain(
      '--capabilities takes no input and no other option; run tolkira --capabilities alone',
    );
  });

  it('keeps default CLI report bytes at the pinned default and adds only the report panel with --slowest', async () => {
    const dir = await tempDir();
    const plain = path.join(dir, 'plain.html');
    const flagged = path.join(dir, 'flagged.html');
    const plainJson = path.join(dir, 'plain-json.html');
    const flaggedJson = path.join(dir, 'flagged-json.html');

    const absent = await cli([fixture, '--out', plain]);
    const slow = await cli([fixture, '--out', flagged, '--slowest', '3']);
    expect(absent.code, absent.stderr).toBe(0);
    expect(slow.code, slow.stderr).toBe(0);

    const plainHtml = await readFile(plain, 'utf8');
    const flaggedHtml = await readFile(flagged, 'utf8');
    expect(sha256(plainHtml)).toBe(PLAIN_CLI_REPORT_SHA256);
    expect(plainHtml).not.toContain('Slowest scenarios');
    expect(plainHtml).not.toContain('scenario duration');
    expect(plainHtml).not.toContain('<li class="triageItem slowestItem">');
    expect(flaggedHtml).not.toBe(plainHtml);
    expect(flaggedHtml).toContain('Slowest scenarios');
    expect(flaggedHtml).toContain('Top 3 by scenario duration.');
    expect(flaggedHtml).toContain('zulu tie');
    expect(
      flaggedHtml.match(/<li class="triageItem slowestItem">/g),
    ).toHaveLength(3);
    expect(flaggedHtml).toContain('<li class="triageItem">');

    const jsonPlain = await cli([fixture, '--out', plainJson, '--json']);
    const jsonSlow = await cli([
      fixture,
      '--out',
      flaggedJson,
      '--json',
      '--slowest',
      '3',
    ]);
    expect(jsonPlain.code, jsonPlain.stderr).toBe(0);
    expect(jsonSlow.code, jsonSlow.stderr).toBe(0);
    expect(jsonSlow.stdout).toBe(jsonPlain.stdout);
    expect(await readFile(flaggedJson, 'utf8')).toBe(flaggedHtml);
  });
});
