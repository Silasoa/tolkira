import { createHash } from 'node:crypto';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { runCli, type CliIO } from '../../src/cli.js';
import { planCli, type CliPlan } from '../../src/cli/plan.js';
import { renderEmail, type EmailOptions } from '../../src/email.js';
import { summarizeReport, version } from '../../src/index.js';
import { legacyFixture } from '../helpers/fixtures.js';

const fixture = legacyFixture('email-limit-s15.json');
const FROZEN = new Date('2026-11-20T09:30:00.000Z');
const DEFAULT_EMAIL_SHA256 =
  '46776cd64e2a19ecc27228fae6c085a2504f996f9b976e3db3e044dee97ccd7a';
const tempDirs: string[] = [];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(FROZEN);
});

afterEach(async () => {
  vi.useRealTimers();
  await Promise.all(
    tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  );
});

async function tempDir(prefix = 'tolkira-s15-cli-'): Promise<string> {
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

async function planFailure(argv: string[]): Promise<string> {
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

function pad(number: number): string {
  return String(number).padStart(2, '0');
}

function plainText(html: string): string {
  return html
    .replaceAll(/<style\b[\s\S]*?<\/style>/gi, ' ')
    .replaceAll(/<[^>]*>/g, ' ')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
    .replaceAll('&middot;', '·')
    .replaceAll('&amp;', '&')
    .replaceAll(/\s+/g, ' ')
    .trim();
}

// Keep the Red tree typechecking until CliPlan declares emailLimit.
function planEmailLimit(plan: CliPlan): unknown {
  return (plan as unknown as Record<string, unknown>).emailLimit;
}

// Keep the Red tree typechecking until EmailOptions declares maxFailed.
function withMaxFailed(
  value: unknown,
  options: EmailOptions = {},
): EmailOptions {
  return { ...options, maxFailed: value } as unknown as EmailOptions;
}

describe('S15 CLI --email-limit', () => {
  it('maps --email-limit boundaries 1 and 50 to the plan, accepts the equals form and stays absent by default', async () => {
    const dir = await tempDir();
    const email = path.join(dir, 'email.html');
    const report = path.join(dir, 'report.html');
    const pdf = path.join(dir, 'run.pdf');

    for (const value of ['1', '5', '10', '50']) {
      const plan = await runPlan([
        fixture,
        '--email',
        email,
        '--email-limit',
        value,
      ]);
      expect(planEmailLimit(plan), value).toBe(Number(value));
    }

    const equalsPlan = await runPlan([
      fixture,
      '--email',
      email,
      '--email-limit=3',
    ]);
    expect(planEmailLimit(equalsPlan)).toBe(3);

    const withReport = await runPlan([
      fixture,
      '--out',
      report,
      '--email',
      email,
      '--email-limit',
      '2',
    ]);
    expect(planEmailLimit(withReport)).toBe(2);

    const withPdf = await runPlan([
      fixture,
      '--pdf',
      pdf,
      '--email',
      email,
      '--email-limit',
      '4',
    ]);
    expect(planEmailLimit(withPdf)).toBe(4);

    const absent = await runPlan([fixture, '--email', email]);
    expect(Object.hasOwn(absent, 'emailLimit')).toBe(false);
  });

  it('rejects invalid values and a missing value before reads or writes', async () => {
    const dir = await tempDir();
    const email = path.join(dir, 'email.html');
    const invalidArgv: Array<[string, string[]]> = [
      ['zero', ['--email-limit', '0']],
      ['above range', ['--email-limit', '51']],
      ['negative', ['--email-limit=-1']],
      ['negative spaced', ['--email-limit', '-1']],
      ['leading zero', ['--email-limit', '01']],
      ['fraction', ['--email-limit', '1.5']],
      ['plus sign', ['--email-limit', '+1']],
      ['exponent', ['--email-limit', '1e1']],
      ['non-numeric', ['--email-limit', 'abc']],
      ['infinity', ['--email-limit', 'Infinity']],
      ['nan', ['--email-limit', 'NaN']],
      ['trailing space', ['--email-limit', '1 ']],
      ['leading space', ['--email-limit', ' 1']],
      ['double zero', ['--email-limit', '00']],
      ['negative zero', ['--email-limit', '-0']],
      ['underscore', ['--email-limit', '1_0']],
      ['empty equals', ['--email-limit=']],
      ['empty value', ['--email-limit', '']],
    ];

    for (const [name, option] of invalidArgv) {
      const message = await planFailure([fixture, '--email', email, ...option]);
      expect(message, name).toContain('--email-limit');
      expect(message, name).not.toMatch(/Unknown option/i);
      expect(message, name).toMatch(/1\D{1,16}50/);
      const run = await cli([fixture, '--email', email, ...option]);
      expect(run.code, name).toBe(2);
      expect(run.stdout, name).toBe('');
      expect(run.stderr, name).toContain('--email-limit');
      expect(run.stderr, name).toContain('Usage: tolkira');
      await expectMissing(email);
    }

    const missing = await planCli([fixture, '--email', email, '--email-limit']);
    expect(missing.ok).toBe(false);
    if (!missing.ok && missing.kind === 'message') {
      expect(missing.message).toContain('--email-limit');
      expect(missing.message).not.toMatch(/Unknown option/i);
    } else {
      throw new Error(
        `expected a message failure, got ${JSON.stringify(missing)}`,
      );
    }
    const missingRun = await cli([fixture, '--email', email, '--email-limit']);
    expect(missingRun.code).toBe(2);
    expect(missingRun.stdout).toBe('');
    expect(missingRun.stderr).toContain('--email-limit');
    expect(missingRun.stderr).toContain('Usage: tolkira');
    await expectMissing(email);

    const broken = path.join(dir, 'broken.json');
    const existing = path.join(dir, 'existing.html');
    await writeFile(broken, '{"config":', 'utf8');
    await writeFile(existing, 'keep me', 'utf8');
    const invalid = await cli([
      broken,
      '--email',
      existing,
      '--email-limit',
      '0',
    ]);
    expect(invalid.code).toBe(2);
    expect(invalid.stdout).toBe('');
    expect(invalid.stderr).toContain('--email-limit');
    expect(invalid.stderr).not.toContain('Invalid JSON');
    await expect(readFile(existing, 'utf8')).resolves.toBe('keep me');
    expect((await readdir(dir)).sort()).toEqual([
      'broken.json',
      'existing.html',
    ]);
  });

  it('requires --email and rejects other output surfaces before reads', async () => {
    const dir = await tempDir();
    const report = path.join(dir, 'report.html');
    const pdf = path.join(dir, 'run.pdf');
    const ciOut = path.join(dir, 'ci.md');
    const manifest = path.join(dir, 'manifest.json');
    const index = path.join(dir, 'index.md');
    const surfaces: Array<[string, string[]]> = [
      ['no other output', []],
      ['json', ['--json']],
      ['out', ['--out', report]],
      ['pdf', ['--pdf', pdf]],
      ['ci github', ['--ci', 'github']],
      ['ci markdown', ['--ci', 'markdown', '--ci-out', ciOut]],
      ['manifest', ['--manifest', manifest]],
      ['index', ['--index', index]],
    ];

    for (const [name, surface] of surfaces) {
      const argv = [fixture, '--email-limit', '3', ...surface];
      const message = await planFailure(argv);
      expect(message, name).toMatch(/--email-limit[^\n]*requires[^\n]*--email/);
      const run = await cli(argv);
      expect(run.code, name).toBe(2);
      expect(run.stdout, name).toBe('');
      expect(run.stderr, name).toContain('--email-limit');
      expect(run.stderr, name).toContain('--email');
      expect(run.stderr, name).toContain('Usage: tolkira');
    }

    for (const file of [report, pdf, ciOut, manifest, index]) {
      await expectMissing(file);
    }

    const broken = path.join(dir, 'broken.json');
    await writeFile(broken, '{"config":', 'utf8');
    const beforeRead = await cli([broken, '--json', '--email-limit', '5']);
    expect(beforeRead.code).toBe(2);
    expect(beforeRead.stdout).toBe('');
    expect(beforeRead.stderr).toContain('--email-limit');
    expect(beforeRead.stderr).not.toContain('Invalid JSON');

    const email = path.join(dir, 'email.html');
    const compose = await runPlan([
      fixture,
      '--out',
      report,
      '--email',
      email,
      '--json',
      '--locale',
      'de',
      '--email-limit',
      '3',
    ]);
    expect(planEmailLimit(compose)).toBe(3);
    expect(compose.locale).toBe('de');
    expect(compose.json).toBe(true);
  });

  it('keeps help and version precedence and rejects the flag with --capabilities', async () => {
    const help = await cli(['--help', '--email-limit', 'nonsense']);
    expect(help.code).toBe(0);
    expect(help.stderr).toBe('');
    expect(help.stdout).toContain('--email-limit');

    const versionRun = await cli(['--version', '--email-limit', 'nonsense']);
    expect(versionRun.code).toBe(0);
    expect(versionRun.stdout).toBe(`${version}\n`);
    expect(versionRun.stderr).toBe('');

    const capabilities = await cli(['--capabilities', '--email-limit', '5']);
    expect(capabilities.code).toBe(2);
    expect(capabilities.stdout).toBe('');
    expect(capabilities.stderr).toContain(
      '--capabilities takes no input and no other option; run tolkira --capabilities alone',
    );
  });

  it('writes the default first five failures with pinned bytes', async () => {
    const dir = await tempDir();
    const email = path.join(dir, 'email.html');

    const result = await cli([
      fixture,
      '--email',
      email,
      '--title',
      'Default cap',
    ]);
    expect(result.code, result.stderr).toBe(0);
    expect(result.stdout).toBe(`Email written to ${email}\n`);
    const html = await readFile(email, 'utf8');
    expect(sha256(html)).toBe(DEFAULT_EMAIL_SHA256);
    const text = plainText(html);
    for (let number = 1; number <= 5; number += 1) {
      expect(text).toContain(`Failure ${pad(number)}`);
    }
    for (let number = 6; number <= 8; number += 1) {
      expect(text).not.toContain(`Failure ${pad(number)}`);
    }
    expect(text).toContain('3 more failed scenarios');
  });

  it('matches --email-limit 5 to the default email bytes', async () => {
    const dir = await tempDir();
    const email = path.join(dir, 'email.html');
    const explicit = path.join(dir, 'explicit.html');

    const result = await cli([
      fixture,
      '--email',
      email,
      '--title',
      'Default cap',
    ]);
    expect(result.code, result.stderr).toBe(0);

    const explicitRun = await cli([
      fixture,
      '--email',
      explicit,
      '--title',
      'Default cap',
      '--email-limit',
      '5',
    ]);
    expect(explicitRun.code, explicitRun.stderr).toBe(0);
    expect(await readFile(explicit, 'utf8')).toBe(
      await readFile(email, 'utf8'),
    );
  });

  it('applies --email-limit in summary and generate modes and matches renderEmail', async () => {
    const dir = await tempDir();
    const summary = await summarizeReport(fixture);

    const summaryEmail = path.join(dir, 'summary.html');
    const summaryRun = await cli([
      fixture,
      '--email',
      summaryEmail,
      '--title',
      'Limit 3',
      '--email-limit',
      '3',
    ]);
    expect(summaryRun.code, summaryRun.stderr).toBe(0);
    const summaryHtml = await readFile(summaryEmail, 'utf8');
    expect(summaryHtml).toBe(
      renderEmail(summary, withMaxFailed(3, { title: 'Limit 3', now: FROZEN })),
    );

    const report = path.join(dir, 'report.html');
    const generateEmail = path.join(dir, 'generate.html');
    const generateRun = await cli([
      fixture,
      '--out',
      report,
      '--email',
      generateEmail,
      '--title',
      'Limit 3',
      '--email-limit',
      '3',
    ]);
    expect(generateRun.code, generateRun.stderr).toBe(0);
    const generateHtml = await readFile(generateEmail, 'utf8');
    expect(generateHtml).toBe(
      renderEmail(
        summary,
        withMaxFailed(3, {
          title: 'Limit 3',
          reportName: 'report.html',
          now: FROZEN,
        }),
      ),
    );
    const text = plainText(generateHtml);
    for (const name of ['Failure 01', 'Failure 02', 'Failure 03']) {
      expect(text).toContain(name);
    }
    for (const name of [
      'Failure 04',
      'Failure 05',
      'Failure 06',
      'Failure 07',
      'Failure 08',
    ]) {
      expect(text).not.toContain(name);
    }
    expect(text).toContain('5 more failed scenarios');

    const deEmail = path.join(dir, 'de.html');
    const deRun = await cli([
      fixture,
      '--email',
      deEmail,
      '--title',
      'Limit 7',
      '--locale',
      'de',
      '--email-limit',
      '7',
    ]);
    expect(deRun.code, deRun.stderr).toBe(0);
    const deText = plainText(await readFile(deEmail, 'utf8'));
    expect(deText).toContain('Failure 07');
    expect(deText).not.toContain('Failure 08');
    expect(deText).toContain('1 weiteres fehlgeschlagenes Szenario');
  });

  it('keeps --json stdout byte-identical and writes the capped email', async () => {
    const dir = await tempDir();
    const email = path.join(dir, 'email.html');
    const baseline = await cli([fixture, '--json']);
    const withEmail = await cli([
      fixture,
      '--json',
      '--email',
      email,
      '--email-limit',
      '3',
    ]);

    expect(baseline.code, baseline.stderr).toBe(0);
    expect(withEmail.code, withEmail.stderr).toBe(0);
    expect(withEmail.stdout).toBe(baseline.stdout);
    expect(withEmail.stdout).not.toContain('Email written');
    const text = plainText(await readFile(email, 'utf8'));
    expect(text).toContain('Failure 03');
    expect(text).not.toContain('Failure 04');
    expect(text).toContain('5 more failed scenarios');
  });

  it('lists all eight failures with --email-limit 50 and only the first with --email-limit 1', async () => {
    const dir = await tempDir();
    const oneEmail = path.join(dir, 'one.html');
    const oneRun = await cli([
      fixture,
      '--email',
      oneEmail,
      '--title',
      'One',
      '--email-limit',
      '1',
    ]);
    expect(oneRun.code, oneRun.stderr).toBe(0);
    const oneText = plainText(await readFile(oneEmail, 'utf8'));
    expect(oneText).toContain('Failure 01');
    expect(oneText).not.toContain('Failure 02');
    expect(oneText).toContain('7 more failed scenarios');

    const allEmail = path.join(dir, 'all.html');
    const allRun = await cli([
      fixture,
      '--email',
      allEmail,
      '--title',
      'All',
      '--email-limit',
      '50',
    ]);
    expect(allRun.code, allRun.stderr).toBe(0);
    const html = await readFile(allEmail, 'utf8');
    expect(Buffer.byteLength(html, 'utf8')).toBeLessThan(100 * 1024);
    const allText = plainText(html);
    for (let number = 1; number <= 8; number += 1) {
      expect(allText).toContain(`Failure ${pad(number)}`);
    }
    expect(allText).not.toMatch(/more failed scenario/i);
  });

  it('leaves report bytes unchanged when --email-limit is used', async () => {
    const dir = await tempDir();
    const plain = path.join(dir, 'plain.html');
    const flagged = path.join(dir, 'flagged.html');
    const email = path.join(dir, 'email.html');

    const plainRun = await cli([
      fixture,
      '--out',
      plain,
      '--title',
      'Same run',
    ]);
    const flaggedRun = await cli([
      fixture,
      '--out',
      flagged,
      '--email',
      email,
      '--title',
      'Same run',
      '--email-limit',
      '3',
    ]);

    expect(plainRun.code, plainRun.stderr).toBe(0);
    expect(flaggedRun.code, flaggedRun.stderr).toBe(0);
    expect(await readFile(flagged, 'utf8')).toBe(await readFile(plain, 'utf8'));
    expect(await readFile(email, 'utf8')).toContain('5 more failed scenarios');
  });

  it('keeps capabilities defaults and limits unchanged without email-limit fields', async () => {
    const result = await cli(['--capabilities']);
    expect(result.code, result.stderr).toBe(0);
    const document = JSON.parse(result.stdout) as {
      limits: Record<string, unknown>;
      defaults: Record<string, unknown>;
    };

    expect(Object.keys(document.limits)).toEqual([
      'inputTotalBytes',
      'inputWarnBytes',
      'attachmentBytes',
      'totalAttachmentBytes',
      'baselineBytes',
      'historyBytes',
      'historyLimitMax',
    ]);
    expect(Object.keys(document.defaults)).toEqual([
      'reportWarnMb',
      'pdfTimeoutMs',
      'historyLimit',
    ]);
    expect(result.stdout).not.toContain('emailLimit');
    expect(result.stdout).not.toContain('maxFailed');
    expect(result.stdout).not.toContain('--email-limit');
  });
});
