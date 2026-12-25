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

const fixture = legacyFixture('email-errors-s16.json');
const FROZEN = new Date('2026-11-20T09:30:00.000Z');
const DEFAULT_EMAIL_SHA256 =
  '74fb89bbf30a79ee9c399c58260d13dfa5cbb881253ad9eff8ad4ef7def80f0e';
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

async function tempDir(prefix = 'tolkira-s16-cli-'): Promise<string> {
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

// Keep the Red tree typechecking until CliPlan declares emailErrors.
function planEmailErrors(plan: CliPlan): unknown {
  return (plan as unknown as Record<string, unknown>).emailErrors;
}

// Keep the Red tree typechecking until EmailOptions declares includeErrors.
function withIncludeErrors(
  value: unknown,
  options: EmailOptions = {},
): EmailOptions {
  return { ...options, includeErrors: value } as unknown as EmailOptions;
}

function labelCount(text: string, label: string): number {
  return (text.match(new RegExp(`\\b${label}\\b`, 'g')) ?? []).length;
}

describe('S16 CLI --email-errors', () => {
  it('maps --email-errors to the plan only with --email and stays absent by default', async () => {
    const dir = await tempDir();
    const email = path.join(dir, 'email.html');
    const report = path.join(dir, 'report.html');
    const pdf = path.join(dir, 'run.pdf');

    const enabled = await runPlan([
      fixture,
      '--email',
      email,
      '--email-errors',
    ]);
    expect(Object.hasOwn(enabled, 'emailErrors')).toBe(true);
    expect(planEmailErrors(enabled)).toBe(true);

    const absent = await runPlan([fixture, '--email', email]);
    expect(Object.hasOwn(absent, 'emailErrors')).toBe(false);

    const withReport = await runPlan([
      fixture,
      '--out',
      report,
      '--email',
      email,
      '--email-errors',
      '--json',
      '--locale',
      'de',
      '--email-limit',
      '3',
    ]);
    expect(planEmailErrors(withReport)).toBe(true);
    expect(withReport.json).toBe(true);
    expect(withReport.locale).toBe('de');
    expect(withReport.emailLimit).toBe(3);

    const withPdf = await runPlan([
      fixture,
      '--pdf',
      pdf,
      '--email',
      email,
      '--email-errors',
    ]);
    expect(planEmailErrors(withPdf)).toBe(true);
  });

  it('requires --email and rejects the flag without it before reads or writes', async () => {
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
      const argv = [fixture, '--email-errors', ...surface];
      const message = await planFailure(argv);
      expect(message, name).toMatch(
        /--email-errors[^\n]*requires[^\n]*--email/,
      );
      const run = await cli(argv);
      expect(run.code, name).toBe(2);
      expect(run.stdout, name).toBe('');
      expect(run.stderr, name).toContain('--email-errors');
      expect(run.stderr, name).toContain('--email');
      expect(run.stderr, name).toContain('Usage: tolkira');
    }

    for (const file of [report, pdf, ciOut, manifest, index]) {
      await expectMissing(file);
    }

    const broken = path.join(dir, 'broken.json');
    const existing = path.join(dir, 'existing.html');
    await writeFile(broken, '{"config":', 'utf8');
    await writeFile(existing, 'keep me', 'utf8');
    // Test-defect correction (S16 implementer): this case checks that a
    // missing --email fails before the broken input is read; the target is an
    // unrelated output (--out), not the email path.
    const beforeRead = await cli([broken, '--out', existing, '--email-errors']);
    expect(beforeRead.code).toBe(2);
    expect(beforeRead.stdout).toBe('');
    expect(beforeRead.stderr).toContain('--email-errors');
    expect(beforeRead.stderr).not.toContain('Invalid JSON');
    await expect(readFile(existing, 'utf8')).resolves.toBe('keep me');
    expect((await readdir(dir)).sort()).toEqual([
      'broken.json',
      'existing.html',
    ]);

    const emptyPath = await planFailure([
      fixture,
      '--email',
      '',
      '--email-errors',
    ]);
    expect(emptyPath).toBe('--email requires a file path');
  });

  it('rejects value forms, --capabilities combinations and keeps help/version precedence', async () => {
    const dir = await tempDir();
    const email = path.join(dir, 'email.html');
    const invalid = [
      '--email-errors=false',
      '--email-errors=true',
      '--email-errors=1',
      '--email-errors=',
    ];

    for (const option of invalid) {
      const argv = [fixture, '--email', email, option];
      const message = await planFailure(argv);
      expect(message, option).toContain('--email-errors');
      expect(message, option).not.toMatch(/Unknown option/i);
      expect(message, option).toMatch(/argument|boolean/i);
      const run = await cli(argv);
      expect(run.code, option).toBe(2);
      expect(run.stdout, option).toBe('');
      expect(run.stderr, option).toContain('--email-errors');
      expect(run.stderr, option).toContain('Usage: tolkira');
      await expectMissing(email);
    }

    const capabilitiesFailure = await planFailure([
      '--capabilities',
      '--email-errors',
    ]);
    expect(capabilitiesFailure).toContain(
      '--capabilities takes no input and no other option; run tolkira --capabilities alone',
    );
    const capabilitiesRun = await cli(['--capabilities', '--email-errors']);
    expect(capabilitiesRun.code).toBe(2);
    expect(capabilitiesRun.stdout).toBe('');
    expect(capabilitiesRun.stderr).toContain(
      '--capabilities takes no input and no other option; run tolkira --capabilities alone',
    );

    const capabilities = await cli(['--capabilities']);
    expect(capabilities.code).toBe(0);
    expect(capabilities.stderr).toBe('');
    expect(capabilities.stdout).not.toMatch(
      /emailErrors|includeErrors|--email-errors|email-errors/,
    );

    const help = await cli(['--help', '--email-errors']);
    expect(help.code).toBe(0);
    expect(help.stderr).toBe('');
    expect(help.stdout).toContain('--email-errors');

    const versionRun = await cli(['--version', '--email-errors']);
    expect(versionRun.code).toBe(0);
    expect(versionRun.stdout).toBe(`${version}\n`);
    expect(versionRun.stderr).toBe('');
  });

  it('keeps the default CLI email byte-identical to 0.8.0 and matches renderEmail without snippets', async () => {
    const dir = await tempDir();
    const email = path.join(dir, 'email.html');

    const result = await cli([
      fixture,
      '--email',
      email,
      '--title',
      'Email errors',
    ]);
    expect(result.code, result.stderr).toBe(0);
    expect(result.stdout).toBe(`Email written to ${email}\n`);
    const html = await readFile(email, 'utf8');
    expect(sha256(html)).toBe(DEFAULT_EMAIL_SHA256);
    const text = plainText(html);
    expect(text).not.toContain('msg-0');
    expect(labelCount(text, 'Error')).toBe(0);

    const summary = await summarizeReport(fixture);
    const options: EmailOptions = { title: 'Email errors', now: FROZEN };
    expect(html).toBe(renderEmail(summary, options));
    expect(html).toBe(renderEmail(summary, withIncludeErrors(false, options)));
  });

  it('writes escaped sanitized snippets in English and German, matching renderEmail with includeErrors', async () => {
    const dir = await tempDir();
    const email = path.join(dir, 'email-en.html');
    const deEmail = path.join(dir, 'email-de.html');

    const english = await cli([
      fixture,
      '--email',
      email,
      '--title',
      'Email errors',
      '--email-errors',
    ]);
    expect(english.code, english.stderr).toBe(0);
    expect(english.stdout).toBe(`Email written to ${email}\n`);
    const html = await readFile(email, 'utf8');
    const text = plainText(html);
    expect(labelCount(text, 'Error')).toBe(4);
    expect(text).toContain('msg-01 line one line two');
    expect(text).toContain('msg-02');
    expect(text).toContain('msg-03 red');
    expect(text).toContain('msg-04 plain');
    expect(text).not.toMatch(/msg-0[5-8]/);
    expect(text).toContain('<b>msg-02</b> & "quoted"');
    expect(html).toContain(
      '&lt;b&gt;msg-02&lt;/b&gt; &amp; &quot;quoted&quot;',
    );
    expect(html).not.toContain('[31m');
    expect(html).not.toContain('\u001b');
    expect(html).not.toContain('msg-01 line one\nline two');
    expect(html).not.toContain('msg-01 line one  line two');
    for (const secret of [
      'PASSED NOISE 01',
      'SECRET STEP BODY 03',
      'SECRET DOC STRING 03',
    ]) {
      expect(text, secret).not.toContain(secret);
      expect(html, secret).not.toContain(secret);
    }
    expect(html).not.toMatch(
      /<(?:script|img|a|link|iframe|object|embed|svg)\b/i,
    );

    const summary = await summarizeReport(fixture);
    const englishOptions = withIncludeErrors(true, {
      title: 'Email errors',
      now: FROZEN,
    });
    expect(html).toBe(renderEmail(summary, englishOptions));

    const german = await cli([
      fixture,
      '--email',
      deEmail,
      '--title',
      'Email errors',
      '--locale',
      'de',
      '--email-errors',
    ]);
    expect(german.code, german.stderr).toBe(0);
    expect(german.stdout).toBe(`Email written to ${deEmail}\n`);
    const deHtml = await readFile(deEmail, 'utf8');
    const deText = plainText(deHtml);
    expect(labelCount(deText, 'Fehler')).toBe(4);
    expect(deText).not.toMatch(/\bError\b/);
    expect(deText).toContain('msg-01 line one line two');
    expect(deText).toContain('msg-03 red');
    expect(deText).toContain('<b>msg-02</b> & "quoted"');
    expect(deHtml).toContain('<html lang="de" dir="ltr">');
    expect(deHtml).toBe(
      renderEmail(
        summary,
        withIncludeErrors(true, {
          title: 'Email errors',
          locale: 'de',
          now: FROZEN,
        }),
      ),
    );
  });

  it('limits snippets to shown rows under --email-limit and keeps report/JSON bytes unchanged', async () => {
    const dir = await tempDir();
    const limited = path.join(dir, 'limited.html');
    const all = path.join(dir, 'all.html');

    const limitedRun = await cli([
      fixture,
      '--email',
      limited,
      '--title',
      'Email errors',
      '--email-limit',
      '2',
      '--email-errors',
    ]);
    expect(limitedRun.code, limitedRun.stderr).toBe(0);
    const limitedText = plainText(await readFile(limited, 'utf8'));
    expect(labelCount(limitedText, 'Error')).toBe(2);
    expect(limitedText).toContain('Failure 01');
    expect(limitedText).toContain('Failure 02');
    expect(limitedText).not.toContain('Failure 03');
    expect(limitedText).toContain('msg-01 line one line two');
    expect(limitedText).toContain('msg-02');
    expect(limitedText).not.toMatch(/msg-0[3-8]/);
    expect(limitedText).toContain('6 more failed scenarios');

    const allRun = await cli([
      fixture,
      '--email',
      all,
      '--title',
      'Email errors',
      '--email-limit',
      '50',
      '--email-errors',
    ]);
    expect(allRun.code, allRun.stderr).toBe(0);
    const allHtml = await readFile(all, 'utf8');
    const allText = plainText(allHtml);
    expect(labelCount(allText, 'Error')).toBe(7);
    for (const number of ['01', '02', '03', '04', '06', '07', '08']) {
      expect(allText, `msg-${number}`).toContain(`msg-${number}`);
    }
    expect(allText).not.toContain('msg-05');
    expect(allText).not.toMatch(/more failed scenario/i);
    expect(Buffer.byteLength(allHtml, 'utf8')).toBeLessThan(100 * 1024);

    const reportBase = path.join(dir, 'report-base.html');
    const reportErrors = path.join(dir, 'report-errors.html');
    const emailBase = path.join(dir, 'base.html');
    const emailErrors = path.join(dir, 'errors.html');
    const baseRun = await cli([
      fixture,
      '--out',
      reportBase,
      '--email',
      emailBase,
      '--json',
      '--title',
      'Email errors',
    ]);
    expect(baseRun.code, baseRun.stderr).toBe(0);
    const errorsRun = await cli([
      fixture,
      '--out',
      reportErrors,
      '--email',
      emailErrors,
      '--json',
      '--title',
      'Email errors',
      '--email-errors',
    ]);
    expect(errorsRun.code, errorsRun.stderr).toBe(0);
    expect(errorsRun.stdout).toBe(baseRun.stdout);
    await expect(readFile(reportErrors, 'utf8')).resolves.toBe(
      await readFile(reportBase, 'utf8'),
    );
    expect(await readFile(emailErrors, 'utf8')).not.toBe(
      await readFile(emailBase, 'utf8'),
    );
  });
});
