import { createHash } from 'node:crypto';
import {
  mkdtemp,
  readFile,
  readdir,
  rm,
  stat,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// The CLI tests never launch a browser: the PDF module is replaced here.
const pdf = vi.hoisted(() => ({
  renderPdf:
    vi.fn<
      (html: string, options?: Record<string, unknown>) => Promise<Uint8Array>
    >(),
}));
vi.mock('../src/pdf.js', () => ({
  renderPdf: pdf.renderPdf,
  DEFAULT_TIMEOUT_MS: 300_000,
}));

import { runCli, type CliIO } from '../src/cli.js';
import { planCli, type CliPlan } from '../src/cli/plan.js';
import { version } from '../src/version.js';

const fixture = fileURLToPath(
  new URL('./fixtures/messages/screenshot.ndjson', import.meta.url),
);

// Default report/summary bytes of the fixture on the pre-S18 tree.
const DEFAULT_REPORT_SHA256 =
  'bfb0f29e6bba4c369e02ee2995fe95e5005093e0064fb4a1dad6fde722aa6cb2';
const DEFAULT_SUMMARY_SHA256 =
  '09c4be0d7b20f5f9981521956e94d3b7cffc7a932856850090d49c3cce9b2da8';

// Deliberately not valid UTF-8: the PDF must be written byte for byte.
const PDF_BYTES = Buffer.from([
  0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37, 0x0a, 0x25, 0xff, 0xfe, 0x00,
  0x01, 0x80, 0x7f,
]);

const dirs: string[] = [];

afterEach(async () => {
  await Promise.all(
    dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  );
});

beforeEach(() => {
  pdf.renderPdf.mockReset().mockResolvedValue(Buffer.from(PDF_BYTES));
});

async function tempDir(prefix = 'tolkira-s18-cli-'): Promise<string> {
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

// Keep the Red tree typechecking until CliPlan declares the S18 fields.
function planPdfHeader(plan: CliPlan): unknown {
  return (plan as unknown as Record<string, unknown>).pdfHeader;
}

function planPdfPageNumbers(plan: CliPlan): unknown {
  return (plan as unknown as Record<string, unknown>).pdfPageNumbers;
}

function sha256(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

describe('S18 CLI --pdf-header and --pdf-page-numbers', () => {
  it('maps both flags to the plan only with --pdf and stays absent by default', async () => {
    const dir = await tempDir();
    const output = path.join(dir, 'run.pdf');

    const absent = await runPlan([fixture, '--pdf', output]);
    expect(Object.hasOwn(absent, 'pdfHeader')).toBe(false);
    expect(Object.hasOwn(absent, 'pdfPageNumbers')).toBe(false);
    expect(planPdfHeader(absent)).toBeUndefined();
    expect(planPdfPageNumbers(absent)).toBeUndefined();

    const header = await runPlan([fixture, '--pdf', output, '--pdf-header']);
    expect(Object.hasOwn(header, 'pdfHeader')).toBe(true);
    expect(planPdfHeader(header)).toBe(true);
    expect(Object.hasOwn(header, 'pdfPageNumbers')).toBe(false);

    const pages = await runPlan([
      fixture,
      '--pdf',
      output,
      '--pdf-page-numbers',
    ]);
    expect(Object.hasOwn(pages, 'pdfPageNumbers')).toBe(true);
    expect(planPdfPageNumbers(pages)).toBe(true);
    expect(Object.hasOwn(pages, 'pdfHeader')).toBe(false);

    const both = await runPlan([
      fixture,
      '--pdf',
      output,
      '--pdf-header',
      '--pdf-page-numbers',
      '--pdf-format',
      'letter',
      '--pdf-timeout',
      '1000',
    ]);
    expect(planPdfHeader(both)).toBe(true);
    expect(planPdfPageNumbers(both)).toBe(true);
    expect(both.pdfFormat).toBe('letter');
    expect(both.pdfTimeout).toBe(1000);
  });

  it('requires --pdf for both flags before reads or writes', async () => {
    const dir = await tempDir();
    const report = path.join(dir, 'report.html');
    const pdfOutput = path.join(dir, 'run.pdf');
    const email = path.join(dir, 'email.html');
    const ciOut = path.join(dir, 'ci.md');
    const manifest = path.join(dir, 'manifest.json');
    const index = path.join(dir, 'index.md');
    const surfaces: Array<[string, string[]]> = [
      ['no other output', []],
      ['out', ['--out', report]],
      ['json', ['--json']],
      ['email', ['--email', email]],
      ['ci github', ['--ci', 'github']],
      ['ci markdown', ['--ci', 'markdown', '--ci-out', ciOut]],
      ['manifest', ['--manifest', manifest]],
      ['index', ['--index', index]],
    ];

    for (const flag of ['--pdf-header', '--pdf-page-numbers']) {
      for (const [name, surface] of surfaces) {
        const argv = [fixture, flag, ...surface];
        const message = await planFailure(argv);
        expect(message, `${flag} ${name}`).toMatch(
          new RegExp(`${flag}[^\\n]*requires[^\\n]*--pdf`),
        );
        const run = await cli(argv);
        expect(run.code, `${flag} ${name}`).toBe(2);
        expect(run.stdout, `${flag} ${name}`).toBe('');
        expect(run.stderr, `${flag} ${name}`).toContain(flag);
        expect(run.stderr, `${flag} ${name}`).toContain('--pdf');
        expect(run.stderr, `${flag} ${name}`).toContain('Usage: tolkira');
        expect(run.stderr, `${flag} ${name}`).not.toMatch(/Unknown option/i);
      }
    }

    const bothArgv = [
      fixture,
      '--pdf-header',
      '--pdf-page-numbers',
      '--out',
      report,
    ];
    const bothMessage = await planFailure(bothArgv);
    expect(bothMessage).toMatch(
      /--pdf-(?:header|page-numbers)[^\n]*requires[^\n]*--pdf/,
    );
    const bothRun = await cli(bothArgv);
    expect(bothRun.code).toBe(2);
    expect(bothRun.stdout).toBe('');
    expect(bothRun.stderr).toContain('Usage: tolkira');
    expect(bothRun.stderr).not.toMatch(/Unknown option/i);

    for (const file of [report, pdfOutput, email, ciOut, manifest, index]) {
      await expect(stat(file), file).rejects.toMatchObject({ code: 'ENOENT' });
    }
    expect(pdf.renderPdf).not.toHaveBeenCalled();

    const broken = path.join(dir, 'broken.json');
    const existing = path.join(dir, 'existing.html');
    await writeFile(broken, '{"config":', 'utf8');
    await writeFile(existing, 'keep me', 'utf8');
    for (const flag of ['--pdf-header', '--pdf-page-numbers']) {
      const beforeRead = await cli([broken, '--out', existing, flag]);
      expect(beforeRead.code, flag).toBe(2);
      expect(beforeRead.stdout, flag).toBe('');
      expect(beforeRead.stderr, flag).toContain(flag);
      expect(beforeRead.stderr, flag).not.toContain('Invalid JSON');
      expect(await readFile(existing, 'utf8'), flag).toBe('keep me');
      expect((await readdir(dir)).sort(), flag).toEqual([
        'broken.json',
        'existing.html',
      ]);
    }
    expect(pdf.renderPdf).not.toHaveBeenCalled();

    for (const flag of ['--pdf-header', '--pdf-page-numbers']) {
      const emptyPath = await cli([fixture, '--pdf', '', flag]);
      expect(emptyPath.code, flag).toBe(2);
      expect(emptyPath.stdout, flag).toBe('');
      expect(emptyPath.stderr, flag).toMatch(/--pdf[^\n]*file path/i);
      expect(emptyPath.stderr, flag).not.toMatch(/Unknown option/i);
    }
  });

  it('rejects value forms and --capabilities combinations while keeping help/version precedence', async () => {
    const dir = await tempDir();
    const output = path.join(dir, 'run.pdf');
    const invalidOptions = [
      '--pdf-header=false',
      '--pdf-header=true',
      '--pdf-header=1',
      '--pdf-header=',
      '--pdf-page-numbers=false',
      '--pdf-page-numbers=true',
      '--pdf-page-numbers=1',
      '--pdf-page-numbers=',
    ];

    for (const option of invalidOptions) {
      const flag = option.split('=')[0] ?? option;
      const argv = [fixture, '--pdf', output, option];
      const message = await planFailure(argv);
      expect(message, option).toContain(flag);
      expect(message, option).not.toMatch(/Unknown option/i);
      expect(message, option).toMatch(/argument|boolean/i);
      const run = await cli(argv);
      expect(run.code, option).toBe(2);
      expect(run.stdout, option).toBe('');
      expect(run.stderr, option).toContain(flag);
      expect(run.stderr, option).toContain('Usage: tolkira');
      await expect(stat(output), option).rejects.toMatchObject({
        code: 'ENOENT',
      });
    }
    expect(pdf.renderPdf).not.toHaveBeenCalled();

    const broken = path.join(dir, 'broken.json');
    const existing = path.join(dir, 'existing.html');
    await writeFile(broken, '{"config":', 'utf8');
    await writeFile(existing, 'keep me', 'utf8');
    const beforeRead = await cli([
      broken,
      '--pdf',
      output,
      '--out',
      existing,
      '--pdf-header=false',
    ]);
    expect(beforeRead.code).toBe(2);
    expect(beforeRead.stdout).toBe('');
    expect(beforeRead.stderr).toContain('--pdf-header');
    expect(beforeRead.stderr).not.toContain('Invalid JSON');
    expect(await readFile(existing, 'utf8')).toBe('keep me');
    expect((await readdir(dir)).sort()).toEqual([
      'broken.json',
      'existing.html',
    ]);
    expect(pdf.renderPdf).not.toHaveBeenCalled();

    for (const flag of ['--pdf-header', '--pdf-page-numbers']) {
      const message = await planFailure(['--capabilities', flag]);
      expect(message, flag).toContain(
        '--capabilities takes no input and no other option; run tolkira --capabilities alone',
      );
      const run = await cli(['--capabilities', flag]);
      expect(run.code, flag).toBe(2);
      expect(run.stdout, flag).toBe('');
      expect(run.stderr, flag).toContain(
        '--capabilities takes no input and no other option; run tolkira --capabilities alone',
      );
    }

    const capabilities = await cli(['--capabilities']);
    expect(capabilities.code).toBe(0);
    expect(capabilities.stderr).toBe('');
    expect(capabilities.stdout).not.toMatch(
      /pdf-header|pdfHeader|pdf-page-numbers|pdfPageNumbers/i,
    );

    const help = await cli(['--help', '--pdf-header', '--pdf-page-numbers']);
    expect(help.code).toBe(0);
    expect(help.stderr).toBe('');
    expect(help.stdout).toContain('--pdf-header');
    expect(help.stdout).toContain('--pdf-page-numbers');

    const versionRun = await cli(['--version', '--pdf-header']);
    expect(versionRun.code).toBe(0);
    expect(versionRun.stderr).toBe('');
    expect(versionRun.stdout).toBe(`${version}\n`);
  });

  it('forwards the resolved header title and page numbers to renderPdf and composes with format and timeout', async () => {
    const dir = await tempDir();

    const run = async (name: string, args: string[]) => {
      const output = path.join(dir, name);
      const result = await cli([fixture, '--pdf', output, ...args]);
      expect(result.code, result.stderr).toBe(0);
      expect(result.stderr).toBe('');
      expect(result.stdout).toBe(`PDF written to ${output}\n`);
      expect((await readFile(output)).equals(PDF_BYTES)).toBe(true);
      return pdf.renderPdf.mock.calls.at(-1)?.[1];
    };

    const none = await run('default.pdf', []);
    expect(none?.header).toBeUndefined();
    expect(none?.pageNumbers).toBeUndefined();
    expect(none?.title).toBeUndefined();
    expect(none?.format).toBeUndefined();
    expect(none?.timeoutMs).toBeUndefined();
    expect(none ?? {}).toEqual({});

    const header = await run('header.pdf', [
      '--pdf-header',
      '--title',
      'Nightly <Checkout>',
    ]);
    expect(header).toEqual({ header: true, title: 'Nightly <Checkout>' });

    const headerDefault = await run('header-default.pdf', ['--pdf-header']);
    expect(headerDefault).toEqual({ header: true, title: 'Tolkira report' });

    const pages = await run('pages.pdf', ['--pdf-page-numbers']);
    expect(pages).toEqual({ pageNumbers: true });

    const both = await run('both.pdf', [
      '--pdf-header',
      '--pdf-page-numbers',
      '--title',
      'Both',
    ]);
    expect(both).toEqual({
      header: true,
      pageNumbers: true,
      title: 'Both',
    });

    const composed = await run('composed.pdf', [
      '--pdf-header',
      '--pdf-page-numbers',
      '--pdf-format',
      'letter',
      '--pdf-timeout',
      '120000',
    ]);
    expect(composed).toEqual({
      timeoutMs: 120_000,
      format: 'letter',
      header: true,
      pageNumbers: true,
      title: 'Tolkira report',
    });

    const a4 = await run('a4.pdf', ['--pdf-header', '--pdf-format', 'a4']);
    expect(a4).toEqual({
      format: 'a4',
      header: true,
      title: 'Tolkira report',
    });

    const titleOnly = await run('title-only.pdf', ['--title', 'Report title']);
    expect(titleOnly ?? {}).toEqual({});
  });

  it('composes header and page numbers with report, email, JSON, manifest, static, locale, CI and index', async () => {
    const dir = await tempDir();
    const report = path.join(dir, 'report.html');
    const plainReport = path.join(dir, 'plain.html');
    const output = path.join(dir, 'run.pdf');
    const email = path.join(dir, 'email.html');
    const manifest = path.join(dir, 'manifest.json');

    const baseline = await cli([fixture, '--json', '--title', 'S18 default']);
    expect(baseline.code, baseline.stderr).toBe(0);

    const plain = await cli([
      fixture,
      '--out',
      plainReport,
      '--title',
      'S18 default',
    ]);
    expect(plain.code, plain.stderr).toBe(0);

    const full = await cli([
      fixture,
      '--out',
      report,
      '--pdf',
      output,
      '--pdf-header',
      '--pdf-page-numbers',
      '--email',
      email,
      '--json',
      '--manifest',
      manifest,
      '--title',
      'S18 default',
    ]);
    expect(full.code, full.stderr).toBe(0);
    expect(full.stderr).toBe('');
    expect(full.stdout).toBe(baseline.stdout);
    expect(full.stdout).not.toContain('PDF written');
    expect(pdf.renderPdf).toHaveBeenLastCalledWith(
      expect.stringContaining('<html'),
      { header: true, pageNumbers: true, title: 'S18 default' },
    );
    expect(await readFile(report, 'utf8')).toBe(
      await readFile(plainReport, 'utf8'),
    );
    expect(sha256(await readFile(report, 'utf8'))).toBe(DEFAULT_REPORT_SHA256);
    expect((await readFile(output)).equals(PDF_BYTES)).toBe(true);
    await expect(readFile(email, 'utf8')).resolves.toContain('<html');

    const storedManifest = JSON.parse(await readFile(manifest, 'utf8')) as {
      schemaVersion: number;
      status: string;
      counts: unknown;
      artifacts: Array<{ kind: string; path: string }>;
    } & Record<string, unknown>;
    const summary = JSON.parse(baseline.stdout) as {
      status: string;
      counts: unknown;
    };
    expect(storedManifest.schemaVersion).toBe(1);
    expect(storedManifest.status).toBe(summary.status);
    expect(storedManifest.counts).toEqual(summary.counts);
    expect(storedManifest.artifacts).toEqual([
      { kind: 'report', path: 'report.html' },
      { kind: 'pdf', path: 'run.pdf' },
      { kind: 'email', path: 'email.html' },
    ]);
    for (const key of [
      'pdfHeader',
      'pdfPageNumbers',
      'header',
      'pageNumbers',
      'title',
    ]) {
      expect(Object.keys(storedManifest)).not.toContain(key);
    }

    const comboOutput = path.join(dir, 'combo.pdf');
    const ciOut = path.join(dir, 'ci.md');
    const indexFile = path.join(dir, 'index.md');
    const combo = await cli([
      fixture,
      '--pdf',
      comboOutput,
      '--pdf-header',
      '--pdf-page-numbers',
      '--ci',
      'markdown',
      '--ci-out',
      ciOut,
      '--index',
      indexFile,
      '--locale',
      'de',
      '--title',
      'Brief',
    ]);
    expect(combo.code, combo.stderr).toBe(0);
    expect(combo.stderr).toBe('');
    expect(combo.stdout).toBe(
      `PDF written to ${comboOutput}\nIndex written to ${indexFile}\n`,
    );
    expect(pdf.renderPdf).toHaveBeenLastCalledWith(
      expect.stringContaining('<html lang="de"'),
      { header: true, pageNumbers: true, title: 'Brief' },
    );
    expect((await readFile(comboOutput)).equals(PDF_BYTES)).toBe(true);
    await expect(readFile(ciOut, 'utf8')).resolves.toContain('Brief');
    const indexText = await readFile(indexFile, 'utf8');
    expect(indexText).toContain('pdf: [combo.pdf]');
    expect(indexText).toContain('ci-markdown: [ci.md]');

    const staticDir = await tempDir('tolkira-s18-static-');
    const staticOutput = path.join(staticDir, 'run.pdf');
    const staticRun = await cli([
      fixture,
      '--static',
      '--pdf',
      staticOutput,
      '--pdf-header',
      '--pdf-page-numbers',
      '--locale',
      'de',
      '--title',
      'Brief',
    ]);
    expect(staticRun.code, staticRun.stderr).toBe(0);
    expect(staticRun.stderr).toBe('');
    expect(staticRun.stdout).toBe(`PDF written to ${staticOutput}\n`);
    expect(await readdir(staticDir)).toEqual(['run.pdf']);
    const staticHtml = pdf.renderPdf.mock.calls.at(-1)?.[0] ?? '';
    expect(staticHtml).toContain('<html lang="de"');
    expect(staticHtml).toContain('Brief');
    expect(staticHtml).not.toMatch(/<script\b/i);
    expect(pdf.renderPdf).toHaveBeenLastCalledWith(
      expect.stringContaining('<html'),
      { header: true, pageNumbers: true, title: 'Brief' },
    );
  });

  it('keeps default CLI PDF options, default report bytes and default summary bytes unchanged', async () => {
    const dir = await tempDir();
    const output = path.join(dir, 'run.pdf');
    const titledOutput = path.join(dir, 'titled.pdf');
    const report = path.join(dir, 'report.html');

    const pdfRun = await cli([fixture, '--pdf', output]);
    expect(pdfRun.code, pdfRun.stderr).toBe(0);
    expect(pdfRun.stderr).toBe('');
    expect(pdfRun.stdout).toBe(`PDF written to ${output}\n`);
    expect((await readFile(output)).equals(PDF_BYTES)).toBe(true);
    expect(pdf.renderPdf.mock.calls[0]?.[1] ?? {}).toEqual({});

    const titledPdf = await cli([
      fixture,
      '--pdf',
      titledOutput,
      '--title',
      'S18 default',
    ]);
    expect(titledPdf.code, titledPdf.stderr).toBe(0);
    expect(pdf.renderPdf.mock.calls.at(-1)?.[1] ?? {}).toEqual({});

    const reportRun = await cli([
      fixture,
      '--out',
      report,
      '--title',
      'S18 default',
    ]);
    expect(reportRun.code, reportRun.stderr).toBe(0);
    expect(sha256(await readFile(report, 'utf8'))).toBe(DEFAULT_REPORT_SHA256);

    const summaryRun = await cli([fixture, '--json', '--title', 'S18 default']);
    expect(summaryRun.code, summaryRun.stderr).toBe(0);
    expect(sha256(summaryRun.stdout)).toBe(DEFAULT_SUMMARY_SHA256);
  });

  it('adds no PDF catalog key for the language-neutral page numbers', async () => {
    const { en, de } = await import('../src/i18n/catalogs.js');

    expect(Object.keys(en).filter((key) => /pdf/i.test(key))).toEqual([]);
    expect(Object.keys(de).filter((key) => /pdf/i.test(key))).toEqual([]);
    expect(
      Object.keys(en).filter((key) => /pageNumber|totalPages/i.test(key)),
    ).toEqual([]);
    expect(
      Object.keys(de).filter((key) => /pageNumber|totalPages/i.test(key)),
    ).toEqual([]);
  });
});
