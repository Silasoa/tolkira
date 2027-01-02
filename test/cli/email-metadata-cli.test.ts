import { createHash } from 'node:crypto';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const pdf = vi.hoisted(() => ({
  renderPdf:
    vi.fn<
      (html: string, options?: { timeoutMs?: number }) => Promise<Uint8Array>
    >(),
}));

vi.mock('../../src/pdf.js', () => ({
  renderPdf: pdf.renderPdf,
  DEFAULT_TIMEOUT_MS: 300_000,
}));

import { runCli, type CliIO } from '../../src/cli.js';
import { planCli, type CliPlan } from '../../src/cli/plan.js';
import { renderEmail, type EmailOptions } from '../../src/email.js';
import { summarizeReport, version } from '../../src/index.js';
import { fixturePath, legacyFixture } from '../helpers/fixtures.js';

const fixture = legacyFixture('email-errors-s16.json');
const screenshot = fixturePath('messages', 'screenshot.ndjson');
const FROZEN = new Date('2026-11-20T09:30:00.000Z');
const DEFAULT_EMAIL_SHA256 =
  'eaf6e2a35801f91a513595317815c1d2f4efeb21d66d3db55b08190bacb6e24c';
const CAPABILITIES_BYTES = 1464;
const CAPABILITIES_SHA =
  '6efc95e8791ac1ee0c0686a17f45cbd712d0fd6c886ea174dddba80a2eddb9a0';
const PDF_BYTES = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e]);
const tempDirs: string[] = [];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(FROZEN);
  pdf.renderPdf.mockReset().mockResolvedValue(PDF_BYTES);
});

afterEach(async () => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  await Promise.all(
    tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  );
});

async function tempDir(prefix = 'tolkira-email-meta-cli-'): Promise<string> {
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
    .trim()
    .replaceAll(/\s+:/g, ':');
}

// Keep the Red tree typechecking until CliPlan declares emailMeta.
function planEmailMeta(plan: CliPlan): unknown {
  return (plan as unknown as Record<string, unknown>).emailMeta;
}

// Keep the Red tree typechecking until EmailOptions declares metadata options.
function withMetadata(
  value: Record<string, unknown>,
  options: EmailOptions = {},
): EmailOptions {
  return { ...options, ...value };
}

describe('email metadata CLI contract', () => {
  it('maps --email-meta to the plan only with --email and stays absent by default', async () => {
    const dir = await tempDir();
    const email = path.join(dir, 'email.html');
    const report = path.join(dir, 'report.html');
    const pdfPath = path.join(dir, 'run.pdf');

    const absent = await runPlan([fixture, '--email', email]);
    expect(Object.hasOwn(absent, 'emailMeta')).toBe(false);
    const noEmail = await runPlan([fixture, '--out', report]);
    expect(Object.hasOwn(noEmail, 'emailMeta')).toBe(false);

    const enabled = await runPlan([fixture, '--email', email, '--email-meta']);
    expect(Object.hasOwn(enabled, 'emailMeta')).toBe(true);
    expect(planEmailMeta(enabled)).toBe(true);
    expect(enabled.metadata).toEqual({});
    expect(enabled.mode).toBe('summary');

    const composed = await runPlan([
      fixture,
      '--out',
      report,
      '--pdf',
      pdfPath,
      '--email',
      email,
      '--email-meta',
      '--json',
      '--locale',
      'de',
      '--email-limit',
      '3',
      '--email-errors',
      '--meta',
      'Branch=main',
    ]);
    expect(planEmailMeta(composed)).toBe(true);
    expect(composed.json).toBe(true);
    expect(composed.locale).toBe('de');
    expect(composed.emailLimit).toBe(3);
    expect(composed.emailErrors).toBe(true);
    expect(composed.pdf).toBe(pdfPath);
    expect(composed.metadata).toEqual({ Branch: 'main' });
  });

  it('requires --email across every output surface and rejects before reads or writes', async () => {
    const dir = await tempDir();
    const report = path.join(dir, 'report.html');
    const pdfPath = path.join(dir, 'run.pdf');
    const ciOut = path.join(dir, 'ci.md');
    const manifest = path.join(dir, 'manifest.json');
    const index = path.join(dir, 'index.md');
    const surfaces: Array<[string, string[]]> = [
      ['no output', []],
      ['json', ['--json']],
      ['out', ['--out', report]],
      ['pdf', ['--pdf', pdfPath]],
      ['ci github', ['--ci', 'github']],
      ['ci markdown', ['--ci', 'markdown', '--ci-out', ciOut]],
      ['manifest', ['--manifest', manifest]],
      ['index', ['--index', index]],
    ];

    for (const [name, surface] of surfaces) {
      const argv = [fixture, '--email-meta', ...surface];
      const message = await planFailure(argv);
      expect(message, name).toMatch(/--email-meta[^\n]*requires[^\n]*--email/);
      const run = await cli(argv);
      expect(run.code, name).toBe(2);
      expect(run.stdout, name).toBe('');
      expect(run.stderr, name).toContain('--email-meta');
      expect(run.stderr, name).toContain('--email');
      expect(run.stderr, name).toContain('Usage: tolkira');
    }
    for (const file of [report, pdfPath, ciOut, manifest, index]) {
      await expectMissing(file);
    }

    const broken = path.join(dir, 'broken.json');
    const existing = path.join(dir, 'existing.html');
    await writeFile(broken, '{"config":', 'utf8');
    await writeFile(existing, 'keep me', 'utf8');
    const brokenArgv = [broken, '--out', existing, '--email-meta'];
    expect(await planFailure(brokenArgv)).toMatch(
      /--email-meta[^\n]*requires[^\n]*--email/,
    );
    const beforeRead = await cli(brokenArgv);
    expect(beforeRead.code).toBe(2);
    expect(beforeRead.stdout).toBe('');
    expect(beforeRead.stderr).toContain('--email-meta');
    expect(beforeRead.stderr).not.toContain('Invalid JSON');
    await expect(readFile(existing, 'utf8')).resolves.toBe('keep me');
    expect((await readdir(dir)).sort()).toEqual([
      'broken.json',
      'existing.html',
    ]);

    expect(await planFailure([fixture, '--email', '', '--email-meta'])).toBe(
      '--email requires a file path',
    );
  });

  it('rejects value forms and --capabilities combinations, keeps help/version precedence and capabilities bytes', async () => {
    const dir = await tempDir();
    const email = path.join(dir, 'email.html');
    const invalid = [
      '--email-meta=false',
      '--email-meta=true',
      '--email-meta=1',
      '--email-meta=',
    ];
    for (const option of invalid) {
      const argv = [fixture, '--email', email, option];
      const message = await planFailure(argv);
      expect(message, option).toContain('--email-meta');
      expect(message, option).not.toMatch(/Unknown option/i);
      expect(message, option).toMatch(/argument|boolean/i);
      const run = await cli(argv);
      expect(run.code, option).toBe(2);
      expect(run.stdout, option).toBe('');
      expect(run.stderr, option).toContain('--email-meta');
      expect(run.stderr, option).toContain('Usage: tolkira');
      await expectMissing(email);
    }

    const capabilitiesMessage =
      '--capabilities takes no input and no other option; run tolkira --capabilities alone';
    expect(await planFailure(['--capabilities', '--email-meta'])).toBe(
      capabilitiesMessage,
    );
    const capabilitiesRejected = await cli(['--capabilities', '--email-meta']);
    expect(capabilitiesRejected.code).toBe(2);
    expect(capabilitiesRejected.stdout).toBe('');
    expect(capabilitiesRejected.stderr).toContain(capabilitiesMessage);
    expect(capabilitiesRejected.stderr).toContain('Usage: tolkira');

    for (const argv of [
      ['--help', '--email-meta'],
      ['--email-meta', '--help'],
    ]) {
      const help = await cli(argv);
      expect(help.code, argv.join(' ')).toBe(0);
      expect(help.stderr, argv.join(' ')).toBe('');
      expect(help.stdout, argv.join(' ')).toContain('Usage: tolkira');
      expect(help.stdout, argv.join(' ')).toContain('--email-meta');
      const line = help.stdout
        .split('\n')
        .find((entry) => entry.includes('--email-meta'));
      expect(line, 'help line for --email-meta').toBeDefined();
      expect(line).toMatch(/--email(?!-)/);
      expect(line).toMatch(/default|off|opt-in/i);
      expect(line).toMatch(/metadata|meta/i);
    }
    for (const argv of [
      ['--version', '--email-meta'],
      ['--email-meta', '--version'],
    ]) {
      const versionRun = await cli(argv);
      expect(versionRun.code, argv.join(' ')).toBe(0);
      expect(versionRun.stdout, argv.join(' ')).toBe(`${version}\n`);
      expect(versionRun.stderr, argv.join(' ')).toBe('');
    }

    const capabilities = await cli(['--capabilities']);
    expect(capabilities.code, capabilities.stderr).toBe(0);
    expect(capabilities.stderr).toBe('');
    expect(Buffer.byteLength(capabilities.stdout, 'utf8')).toBe(
      CAPABILITIES_BYTES,
    );
    expect(sha256(capabilities.stdout)).toBe(CAPABILITIES_SHA);
    expect(capabilities.stdout).not.toContain('--email-meta');
    expect(capabilities.stdout).not.toContain('email-meta');
    expect(capabilities.stdout).not.toContain('"modifiers"');
    const again = await cli(['--capabilities']);
    expect(again.stdout).toBe(capabilities.stdout);
  });

  it('writes escaped metadata blocks in English and German matching renderEmail with plan.metadata', async () => {
    const dir = await tempDir();
    const enEmail = path.join(dir, 'email-en.html');
    const deEmail = path.join(dir, 'email-de.html');
    const hostileKey = '<b>Build</b>';
    const hostileValue = '<script>alert(1)</script> & "q"';
    const enArgs = [
      fixture,
      '--email',
      enEmail,
      '--title',
      'Email errors',
      '--email-meta',
      '--meta',
      'Branch=main',
      '--meta',
      `${hostileKey}=${hostileValue}`,
      '--meta',
      'Link=https://example.test/build/42',
    ];
    const plan = await runPlan(enArgs);
    expect(plan.metadata).toEqual({
      Branch: 'main',
      [hostileKey]: hostileValue,
      Link: 'https://example.test/build/42',
    });
    expect(Object.keys(plan.metadata)).toEqual(['Branch', hostileKey, 'Link']);

    const english = await cli(enArgs);
    expect(english.code, english.stderr).toBe(0);
    expect(english.stderr).toBe('');
    expect(english.stdout).toBe(`Email written to ${enEmail}\n`);
    const summary = await summarizeReport(fixture);
    const expectedEn = renderEmail(
      summary,
      withMetadata(
        { includeMetadata: true, metadata: plan.metadata },
        { title: 'Email errors', now: FROZEN },
      ),
    );
    const enHtml = await readFile(enEmail, 'utf8');
    expect(enHtml).toBe(expectedEn);
    const enText = plainText(enHtml);
    expect(enText).toContain('Metadata');
    expect(enText).toContain('Branch: main');
    expect(enText).toContain('<b>Build</b>: <script>alert(1)</script> & "q"');
    expect(enText).toContain('Link: https://example.test/build/42');
    expect(enHtml).toContain('<strong>Branch</strong>: main</div>');
    expect(enHtml).toContain(
      '<strong>&lt;b&gt;Build&lt;/b&gt;</strong>: &lt;script&gt;alert(1)&lt;/script&gt; &amp; &quot;q&quot;</div>',
    );
    expect(enHtml).not.toMatch(/<script\b/i);
    expect(enHtml).not.toMatch(/<b\b/i);
    expect(enHtml).not.toMatch(/<a\b/i);
    expect(enHtml).not.toMatch(/\bhref\s*=/i);
    expect((enHtml.match(/<h2[^>]*>Metadata<\/h2>/g) ?? []).length).toBe(1);

    const german = await cli([
      fixture,
      '--email',
      deEmail,
      '--title',
      'Email errors',
      '--locale',
      'de',
      '--email-meta',
      '--meta',
      'Branch=main',
      '--meta',
      'Build=42',
    ]);
    expect(german.code, german.stderr).toBe(0);
    expect(german.stderr).toBe('');
    expect(german.stdout).toBe(`Email written to ${deEmail}\n`);
    const deHtml = await readFile(deEmail, 'utf8');
    expect(deHtml).toBe(
      renderEmail(
        summary,
        withMetadata(
          {
            includeMetadata: true,
            metadata: { Branch: 'main', Build: '42' },
          },
          { title: 'Email errors', locale: 'de', now: FROZEN },
        ),
      ),
    );
    expect(deHtml).toContain('<html lang="de" dir="ltr">');
    const deText = plainText(deHtml);
    expect(deText).toContain('Metadaten');
    expect(deText).toContain('Branch: main');
    expect(deText).toContain('Build: 42');
    expect(deText).not.toMatch(/\bMetadata\b/);
    expect((deHtml.match(/<h2[^>]*>Metadaten<\/h2>/g) ?? []).length).toBe(1);
  });

  it('leaves the email unchanged with --meta alone while the report still renders metadata', async () => {
    const dir = await tempDir();
    const standaloneEmail = path.join(dir, 'standalone.html');
    const standalone = await cli([
      fixture,
      '--email',
      standaloneEmail,
      '--title',
      'Email errors',
      '--meta',
      'Branch=main',
      '--meta',
      'Build=42',
    ]);
    expect(standalone.code, standalone.stderr).toBe(0);
    expect(standalone.stdout).toBe(`Email written to ${standaloneEmail}\n`);
    const standaloneHtml = await readFile(standaloneEmail, 'utf8');
    expect(sha256(standaloneHtml)).toBe(DEFAULT_EMAIL_SHA256);
    const summary = await summarizeReport(fixture);
    expect(standaloneHtml).toBe(
      renderEmail(summary, { title: 'Email errors', now: FROZEN }),
    );
    expect(plainText(standaloneHtml)).not.toContain('Metadata');
    expect(standaloneHtml).not.toContain('Branch: main');

    const plainDir = await tempDir('tolkira-meta-plain-');
    const metaDir = await tempDir('tolkira-meta-render-');
    const plainReport = path.join(plainDir, 'report.html');
    const plainEmail = path.join(plainDir, 'email.html');
    const metaReport = path.join(metaDir, 'report.html');
    const metaEmail = path.join(metaDir, 'email.html');
    const plain = await cli([
      fixture,
      '--out',
      plainReport,
      '--email',
      plainEmail,
      '--title',
      'Email errors',
    ]);
    expect(plain.code, plain.stderr).toBe(0);
    const withMeta = await cli([
      fixture,
      '--out',
      metaReport,
      '--email',
      metaEmail,
      '--title',
      'Email errors',
      '--meta',
      'Branch=meta-branch-sentinel',
      '--meta',
      'Build=meta-build-sentinel',
    ]);
    expect(withMeta.code, withMeta.stderr).toBe(0);
    const metaReportHtml = await readFile(metaReport, 'utf8');
    expect(metaReportHtml).toContain('meta-branch-sentinel');
    expect(metaReportHtml).toContain('meta-build-sentinel');
    expect(await readFile(plainReport, 'utf8')).not.toContain(
      'meta-branch-sentinel',
    );
    const metaEmailHtml = await readFile(metaEmail, 'utf8');
    const plainEmailHtml = await readFile(plainEmail, 'utf8');
    expect(metaEmailHtml).toBe(plainEmailHtml);
    expect(metaEmailHtml).toBe(
      renderEmail(summary, {
        title: 'Email errors',
        reportName: 'report.html',
        now: FROZEN,
      }),
    );
    expect(plainText(metaEmailHtml)).not.toContain('Metadata');
  });

  it('keeps default email bytes with --email-meta and no --meta or only empty values', async () => {
    const dir = await tempDir();
    const summary = await summarizeReport(fixture);
    const expected = renderEmail(summary, {
      title: 'Email errors',
      now: FROZEN,
    });
    const cases: Array<[string, string[]]> = [
      ['no meta', []],
      ['empty value', ['--meta', 'Empty=']],
      ['whitespace key and value', ['--meta', '   =   ']],
      ['empty key only', ['--meta', 'Branch=']],
    ];
    for (const [name, extra] of cases) {
      const email = path.join(
        dir,
        `email-${name.replaceAll(/\W+/g, '-')}.html`,
      );
      const run = await cli([
        fixture,
        '--email',
        email,
        '--title',
        'Email errors',
        '--email-meta',
        ...extra,
      ]);
      expect(run.code, `${name}: ${run.stderr}`).toBe(0);
      expect(run.stderr, name).toBe('');
      expect(run.stdout, name).toBe(`Email written to ${email}\n`);
      const html = await readFile(email, 'utf8');
      expect(sha256(html), name).toBe(DEFAULT_EMAIL_SHA256);
      expect(html, name).toBe(expected);
      expect(plainText(html), name).not.toContain('Metadata');
      expect(html, name).not.toContain('>Metadata</h2>');
      expect(html, name).not.toContain('Branch:');
    }
  });

  it('handles duplicate keys last-wins, preserves = in values and rejects invalid --meta before reads or writes', async () => {
    const dir = await tempDir();
    const email = path.join(dir, 'email.html');
    const entryArgs = [
      fixture,
      '--email',
      email,
      '--title',
      'Email errors',
      '--email-meta',
      '--meta',
      'branch=a',
      '--meta',
      'branch=b',
      '--meta',
      'Notes=x=y',
      '--meta',
      'Equals=a=b=c',
      '--meta',
      'Empty=',
    ];
    const plan = await runPlan(entryArgs);
    expect(plan.metadata).toEqual({
      branch: 'b',
      Notes: 'x=y',
      Equals: 'a=b=c',
      Empty: '',
    });
    expect(Object.keys(plan.metadata)).toEqual([
      'branch',
      'Notes',
      'Equals',
      'Empty',
    ]);
    const run = await cli(entryArgs);
    expect(run.code, run.stderr).toBe(0);
    expect(run.stderr).toBe('');
    const text = plainText(await readFile(email, 'utf8'));
    expect(text).toContain('branch: b');
    expect(text).toContain('Notes: x=y');
    expect(text).toContain('Equals: a=b=c');
    expect(text).not.toContain('branch: a');
    expect(text).not.toContain('Empty:');
    expect(text.match(/\bbranch:/g)).toHaveLength(1);
    expect(text.indexOf('branch: b')).toBeLessThan(text.indexOf('Notes: x=y'));
    expect(text.indexOf('Notes: x=y')).toBeLessThan(
      text.indexOf('Equals: a=b=c'),
    );

    const broken = path.join(dir, 'broken.json');
    const existing = path.join(dir, 'existing.html');
    await writeFile(broken, '{"config":', 'utf8');
    await writeFile(existing, 'keep me', 'utf8');
    for (const entry of ['Broken', '=x']) {
      const invalidEmail = path.join(dir, 'invalid.html');
      const argv = [
        broken,
        '--out',
        existing,
        '--email',
        invalidEmail,
        '--email-meta',
        '--meta',
        entry,
      ];
      expect(await planFailure(argv), entry).toBe(
        `Invalid metadata entry "${entry}". Use key=value.`,
      );
      const invalid = await cli(argv);
      expect(invalid.code, entry).toBe(2);
      expect(invalid.stdout, entry).toBe('');
      expect(invalid.stderr, entry).toContain('Invalid metadata entry');
      expect(invalid.stderr, entry).toContain('Use key=value');
      expect(invalid.stderr, entry).not.toContain('Invalid JSON');
      await expect(readFile(existing, 'utf8')).resolves.toBe('keep me');
      await expectMissing(invalidEmail);
    }
    expect((await readdir(dir)).sort()).toEqual([
      'broken.json',
      'email.html',
      'existing.html',
    ]);
  });

  it('does not probe git or CI environment variables for metadata and equals the default email', async () => {
    vi.stubEnv('GITHUB_ACTIONS', 'true');
    vi.stubEnv('GITHUB_REF', 'refs/heads/ambient-branch-sentinel');
    vi.stubEnv('BUILD_NUMBER', '987654321');
    vi.stubEnv('CI_COMMIT_BRANCH', 'ambient-ci-branch-sentinel');
    const dir = await tempDir();
    const plainEmail = path.join(dir, 'plain.html');
    const metaEmail = path.join(dir, 'meta.html');
    const plain = await cli([
      fixture,
      '--email',
      plainEmail,
      '--title',
      'Email errors',
    ]);
    expect(plain.code, plain.stderr).toBe(0);
    const withFlag = await cli([
      fixture,
      '--email',
      metaEmail,
      '--title',
      'Email errors',
      '--email-meta',
    ]);
    expect(withFlag.code, withFlag.stderr).toBe(0);
    expect(withFlag.stderr).toBe('');
    const plainHtml = await readFile(plainEmail, 'utf8');
    const metaHtml = await readFile(metaEmail, 'utf8');
    expect(metaHtml).toBe(plainHtml);
    expect(sha256(metaHtml)).toBe(DEFAULT_EMAIL_SHA256);
    for (const sentinel of [
      'ambient-branch-sentinel',
      'ambient-ci-branch-sentinel',
      '987654321',
      'GITHUB_ACTIONS',
      'GITHUB_REF',
      'BUILD_NUMBER',
      'CI_COMMIT_BRANCH',
    ]) {
      expect(metaHtml, sentinel).not.toContain(sentinel);
      expect(withFlag.stdout, sentinel).not.toContain(sentinel);
      expect(withFlag.stderr, sentinel).not.toContain(sentinel);
    }
    expect(plainText(metaHtml)).not.toContain('Metadata');
  });

  it('keeps report, PDF, JSON, CI, manifest, index and history bytes and stdout unchanged by --email-meta', async () => {
    const plainDir = await tempDir('tolkira-meta-all-plain-');
    const metaDir = await tempDir('tolkira-meta-all-on-');
    const paths = (dir: string) => ({
      report: path.join(dir, 'report.html'),
      pdf: path.join(dir, 'run.pdf'),
      email: path.join(dir, 'email.html'),
      history: path.join(dir, 'history.json'),
      ciOut: path.join(dir, 'ci.md'),
      manifest: path.join(dir, 'manifest.json'),
      index: path.join(dir, 'index.md'),
    });
    const plainPaths = paths(plainDir);
    const metaPaths = paths(metaDir);
    const baseArgs = (p: ReturnType<typeof paths>) => [
      screenshot,
      '--out',
      p.report,
      '--pdf',
      p.pdf,
      '--email',
      p.email,
      '--history',
      p.history,
      '--ci',
      'markdown',
      '--ci-out',
      p.ciOut,
      '--manifest',
      p.manifest,
      '--index',
      p.index,
      '--json',
      '--title',
      'Nightly run',
      '--meta',
      'Branch=main',
      '--meta',
      'Build=42',
    ];
    const plain = await cli(baseArgs(plainPaths));
    const withFlag = await cli([...baseArgs(metaPaths), '--email-meta']);
    expect(plain.code, plain.stderr).toBe(0);
    expect(withFlag.code, withFlag.stderr).toBe(0);
    expect(plain.stderr).toBe('');
    expect(withFlag.stderr).toBe('');
    expect(withFlag.stdout).toBe(plain.stdout);
    expect(() => JSON.parse(withFlag.stdout)).not.toThrow();

    for (const key of [
      'report',
      'history',
      'ciOut',
      'manifest',
      'index',
    ] as const) {
      await expect(readFile(metaPaths[key], 'utf8'), key).resolves.toBe(
        await readFile(plainPaths[key], 'utf8'),
      );
    }
    await expect(readFile(metaPaths.pdf)).resolves.toEqual(
      await readFile(plainPaths.pdf),
    );
    expect(pdf.renderPdf).toHaveBeenCalledTimes(2);
    const pdfHtmlCalls = pdf.renderPdf.mock.calls.map((call) => call[0]);
    expect(pdfHtmlCalls[1]).toBe(pdfHtmlCalls[0]);

    const plainEmailHtml = await readFile(plainPaths.email, 'utf8');
    const metaEmailHtml = await readFile(metaPaths.email, 'utf8');
    expect(plainEmailHtml).not.toContain('>Metadata</h2>');
    expect(plainEmailHtml).not.toContain('Branch: main');
    expect(metaEmailHtml).not.toBe(plainEmailHtml);
    const metaText = plainText(metaEmailHtml);
    expect(metaText).toContain('Metadata');
    expect(metaText).toContain('Branch: main');
    expect(metaText).toContain('Build: 42');
    const summary = await summarizeReport(screenshot);
    expect(metaEmailHtml).toBe(
      renderEmail(
        summary,
        withMetadata(
          { includeMetadata: true, metadata: { Branch: 'main', Build: '42' } },
          { title: 'Nightly run', reportName: 'report.html', now: FROZEN },
        ),
      ),
    );
  });
});
