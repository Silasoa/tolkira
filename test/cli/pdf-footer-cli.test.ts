import { createHash } from 'node:crypto';
import {
  copyFile,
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
vi.mock('../../src/pdf.js', () => ({
  renderPdf: pdf.renderPdf,
  DEFAULT_TIMEOUT_MS: 300_000,
}));

import { runCli, type CliIO } from '../../src/cli.js';
import { planCli, type CliPlan } from '../../src/cli/plan.js';
import { version } from '../../src/version.js';

type FooterPlan = CliPlan & { pdfFooter?: string };

const fixture = fileURLToPath(
  new URL('../fixtures/messages/screenshot.ndjson', import.meta.url),
);
const historyFixture = fileURLToPath(
  new URL('../fixtures/history/two-runs.json', import.meta.url),
);

// Measured baseline pins for the screenshot fixture titled "S17 default".
const DEFAULT_REPORT_SHA256 =
  'd34196f503f97f0dbe1f3894698afcf6c9b2a85957f5c45040fcb1e6b6acb426';
const DEFAULT_SUMMARY_SHA256 =
  '09c4be0d7b20f5f9981521956e94d3b7cffc7a932856850090d49c3cce9b2da8';
const CAPABILITIES_BYTES = 1464;
const CAPABILITIES_SHA =
  '6efc95e8791ac1ee0c0686a17f45cbd712d0fd6c886ea174dddba80a2eddb9a0';
const CAPABILITIES_ALONE =
  '--capabilities takes no input and no other option; run tolkira --capabilities alone';

// Deliberately not valid UTF-8: the PDF must be written byte for byte.
const PDF_BYTES = Buffer.from([
  0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37, 0x0a, 0x25, 0xff, 0xfe, 0x00,
  0x01, 0x80, 0x7f,
]);

const dirs: string[] = [];

afterEach(async () => {
  vi.useRealTimers();
  await Promise.all(
    dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  );
});

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-26T12:00:00.000Z'));
  pdf.renderPdf.mockReset().mockResolvedValue(Buffer.from(PDF_BYTES));
});

async function tempDir(prefix = 'tolkira-footer-cli-'): Promise<string> {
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

async function runPlan(argv: string[]): Promise<FooterPlan> {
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

function sha256(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

function firstLine(stderr: string): string {
  return stderr.split(/\r?\n/)[0] ?? '';
}

describe('CLI --pdf-footer', () => {
  it('maps --pdf-footer onto the plan only when present, including empty values', async () => {
    const dir = await tempDir();
    const output = path.join(dir, 'run.pdf');

    const absent = await runPlan([fixture, '--pdf', output]);
    expect(Object.hasOwn(absent, 'pdfFooter')).toBe(false);
    expect(absent.pdfFooter).toBeUndefined();

    const valid: Array<[string, string[], string]> = [
      ['space form', ['--pdf-footer', 'Nightly'], 'Nightly'],
      ['equals form', ['--pdf-footer=Nightly'], 'Nightly'],
      ['empty equals form', ['--pdf-footer='], ''],
      ['empty space form', ['--pdf-footer', ''], ''],
      ['whitespace', ['--pdf-footer', '   '], '   '],
      ['dash equals form', ['--pdf-footer=-Draft'], '-Draft'],
    ];

    for (const [label, args, expected] of valid) {
      const plan = await runPlan([fixture, '--pdf', output, ...args]);
      expect(Object.hasOwn(plan, 'pdfFooter'), label).toBe(true);
      expect(plan.pdfFooter, label).toBe(expected);
    }
  });

  it('requires --pdf for --pdf-footer across output modes and before reads or writes', async () => {
    const dir = await tempDir();
    const report = path.join(dir, 'report.html');
    const pdfOutput = path.join(dir, 'run.pdf');
    const email = path.join(dir, 'email.html');
    const ciOut = path.join(dir, 'ci.md');
    const manifest = path.join(dir, 'manifest.json');
    const index = path.join(dir, 'index.md');
    const historyFile = path.join(dir, 'history.json');
    const surfaces: Array<[string, string[]]> = [
      ['no other output', []],
      ['out', ['--out', report]],
      ['email', ['--email', email]],
      ['json', ['--json']],
      ['ci github', ['--ci', 'github']],
      ['ci markdown', ['--ci', 'markdown', '--ci-out', ciOut]],
      ['manifest', ['--manifest', manifest]],
      ['index', ['--index', index]],
      ['history with out', ['--history', historyFile, '--out', report]],
    ];

    for (const [name, surface] of surfaces) {
      const argv = [fixture, '--pdf-footer', 'Draft', ...surface];
      const message = await planFailure(argv);
      expect(message, name).toMatch(/--pdf-footer[^\n]*requires[^\n]*--pdf/);
      expect(message, name).not.toMatch(/Unknown option/i);
      const run = await cli(argv);
      expect(run.code, name).toBe(2);
      expect(run.stdout, name).toBe('');
      expect(run.stderr, name).toContain('--pdf-footer');
      expect(run.stderr, name).toContain('--pdf');
      expect(run.stderr, name).toContain('Usage: tolkira');
      expect(run.stderr, name).not.toMatch(/Unknown option/i);
    }

    const emptyForms: Array<[string, string[]]> = [
      ['empty equals form', ['--pdf-footer=']],
      ['empty space form', ['--pdf-footer', '']],
      ['whitespace', ['--pdf-footer', '   \t\n']],
      ['control only', ['--pdf-footer', '\u0000\u0007']],
      ['bidi only', ['--pdf-footer', '\u202e\u2066']],
    ];
    for (const [label, args] of emptyForms) {
      const argv = [fixture, ...args, '--out', report];
      const message = await planFailure(argv);
      expect(message, label).toMatch(/--pdf-footer[^\n]*requires[^\n]*--pdf/);
      expect(message, label).not.toMatch(/Unknown option/i);
      const run = await cli(argv);
      expect(run.code, label).toBe(2);
      expect(run.stdout, label).toBe('');
      expect(run.stderr, label).toContain('--pdf-footer');
      expect(run.stderr, label).toContain('--pdf');
      expect(run.stderr, label).toContain('Usage: tolkira');
      expect(run.stderr, label).not.toMatch(/Unknown option/i);
    }

    for (const file of [
      report,
      pdfOutput,
      email,
      ciOut,
      manifest,
      index,
      historyFile,
    ]) {
      await expect(stat(file), file).rejects.toMatchObject({ code: 'ENOENT' });
    }
    expect(pdf.renderPdf).not.toHaveBeenCalled();

    const broken = path.join(dir, 'broken.json');
    const existing = path.join(dir, 'existing.html');
    await writeFile(broken, '{"config":', 'utf8');
    await writeFile(existing, 'keep me', 'utf8');
    const beforeRead = await cli([
      broken,
      '--out',
      existing,
      '--pdf-footer',
      'Draft',
    ]);
    expect(beforeRead.code).toBe(2);
    expect(beforeRead.stdout).toBe('');
    expect(beforeRead.stderr).toContain('--pdf-footer');
    expect(beforeRead.stderr).toContain('--pdf');
    expect(beforeRead.stderr).not.toContain('Invalid JSON');
    expect(await readFile(existing, 'utf8')).toBe('keep me');
    expect((await readdir(dir)).sort()).toEqual([
      'broken.json',
      'existing.html',
    ]);
    expect(pdf.renderPdf).not.toHaveBeenCalled();
  });

  it('treats missing, ambiguous and bare help/version --pdf-footer values as parse-time failures naming the flag', async () => {
    const dir = await tempDir();
    const output = path.join(dir, 'run.pdf');
    const report = path.join(dir, 'report.html');
    const parseTime: Array<[string, string[]]> = [
      ['missing value at end', [fixture, '--pdf', output, '--pdf-footer']],
      [
        'option-followed --out',
        [fixture, '--pdf', output, '--pdf-footer', '--out', report],
      ],
      ['option-followed --pdf', [fixture, '--pdf-footer', '--pdf', output]],
      [
        'space-form leading dash',
        [fixture, '--pdf', output, '--pdf-footer', '-Draft'],
      ],
      ['bare help', ['--help', '--pdf-footer']],
      ['bare version', ['--version', '--pdf-footer']],
      ['bare capabilities', ['--capabilities', '--pdf-footer']],
    ];

    for (const [label, argv] of parseTime) {
      const message = await planFailure(argv);
      expect(message, label).toContain('--pdf-footer');
      expect(message, label).not.toMatch(/Unknown option/i);
      expect(message, label).toMatch(/argument (?:missing|is ambiguous)/i);
      const run = await cli(argv);
      expect(run.code, label).toBe(2);
      expect(run.stdout, label).toBe('');
      const first = firstLine(run.stderr);
      expect(first, label).toBe(`tolkira: ${message}`);
      expect(first, label).toContain('--pdf-footer');
      expect(first, label).not.toMatch(/Unknown option/i);
      expect(run.stderr, label).toContain('Usage: tolkira');
    }

    for (const file of [output, report]) {
      await expect(stat(file), file).rejects.toMatchObject({ code: 'ENOENT' });
    }
    expect(pdf.renderPdf).not.toHaveBeenCalled();
  });

  it('keeps value-bearing help/version precedence for --pdf-footer forms', async () => {
    const helpCases: Array<[string, string[]]> = [
      ['space form', ['--help', '--pdf-footer', 'x']],
      ['equals form', ['--help', '--pdf-footer=x']],
      ['empty equals form', ['--help', '--pdf-footer=']],
    ];
    for (const [label, argv] of helpCases) {
      const run = await cli(argv);
      expect(run.code, label).toBe(0);
      expect(run.stderr, label).toBe('');
      expect(run.stdout, label).toContain('Usage: tolkira');
      expect(run.stdout, label).toContain('--pdf-footer');
    }

    const versionCases: Array<[string, string[]]> = [
      ['space form', ['--version', '--pdf-footer', 'x']],
      ['equals form', ['--version', '--pdf-footer=x']],
      ['empty equals form', ['--version', '--pdf-footer=']],
    ];
    for (const [label, argv] of versionCases) {
      const run = await cli(argv);
      expect(run.code, label).toBe(0);
      expect(run.stderr, label).toBe('');
      expect(run.stdout, label).toBe(`${version}\n`);
    }
  });

  it('accepts empty, whitespace, control and dash-equals footer values with --pdf and forwards them raw', async () => {
    const dir = await tempDir();
    const output = path.join(dir, 'run.pdf');
    const cases: Array<[string, string[], string]> = [
      ['empty equals form', ['--pdf-footer='], ''],
      ['empty space form', ['--pdf-footer', ''], ''],
      ['whitespace', ['--pdf-footer', '   '], '   '],
      ['control and bidi', ['--pdf-footer', '\u0000\u202e'], '\u0000\u202e'],
      ['dash equals form', ['--pdf-footer=-Draft'], '-Draft'],
    ];

    for (const [label, args, expectedFooter] of cases) {
      const run = await cli([fixture, '--pdf', output, ...args]);
      expect(run.code, label).toBe(0);
      expect(run.stderr, label).toBe('');
      expect(run.stdout, label).toBe(`PDF written to ${output}\n`);
      expect((await readFile(output)).equals(PDF_BYTES), label).toBe(true);
      expect(pdf.renderPdf, label).toHaveBeenLastCalledWith(
        expect.stringContaining('<html'),
        { footer: expectedFooter },
      );
    }
  });

  it('forwards exact footer options and composes with header, page numbers, format, paper, timeout, title, locale and static', async () => {
    const dir = await tempDir();
    const run = async (name: string, args: string[]) => {
      pdf.renderPdf.mockClear();
      const output = path.join(dir, name);
      const result = await cli([fixture, '--pdf', output, ...args]);
      expect(result.code, result.stderr).toBe(0);
      expect(result.stderr).toBe('');
      expect((await readFile(output)).equals(PDF_BYTES)).toBe(true);
      return pdf.renderPdf.mock.calls.at(-1);
    };

    const footerOnly = await run('footer.pdf', ['--pdf-footer', 'Nightly']);
    expect(footerOnly?.[1]).toEqual({ footer: 'Nightly' });
    expect(footerOnly?.[0]).toContain('<html');

    const defaultRun = await run('default.pdf', []);
    expect(defaultRun?.[1] ?? {}).toEqual({});
    expect(Object.hasOwn(defaultRun?.[1] ?? {}, 'footer')).toBe(false);

    const empty = await run('empty.pdf', ['--pdf-footer=']);
    expect(empty?.[1]).toEqual({ footer: '' });

    const emptyWithPages = await run('empty-pages.pdf', [
      '--pdf-footer=',
      '--pdf-page-numbers',
    ]);
    expect(emptyWithPages?.[1]).toEqual({
      pageNumbers: true,
      footer: '',
    });

    const titleIgnored = await run('title-ignored.pdf', [
      '--pdf-footer',
      'Nightly',
      '--title',
      'Ignored title',
    ]);
    expect(titleIgnored?.[1]).toEqual({ footer: 'Nightly' });

    const composed = await run('composed.pdf', [
      '--pdf-footer',
      'Composed <Footer>',
      '--pdf-header',
      '--pdf-page-numbers',
      '--pdf-format',
      'letter',
      '--pdf-timeout',
      '120000',
      '--title',
      'Composed title',
      '--locale',
      'de',
      '--static',
    ]);
    expect(composed?.[1]).toEqual({
      timeoutMs: 120_000,
      format: 'letter',
      header: true,
      title: 'Composed title',
      pageNumbers: true,
      footer: 'Composed <Footer>',
    });
    expect(composed?.[0]).toContain('<html lang="de"');
    expect(composed?.[0]).toContain('Composed title');
    expect(composed?.[0]).not.toMatch(/<script\b/i);
    expect(composed?.[0]).not.toContain('Composed &lt;Footer&gt;');

    const paperComposed = await run('paper.pdf', [
      '--pdf-footer',
      'Paper footer',
      '--pdf-paper',
      '100.5x150.25',
      '--pdf-header',
      '--pdf-page-numbers',
      '--pdf-timeout',
      '120000',
      '--title',
      'Paper title',
      '--locale',
      'de',
      '--static',
    ]);
    expect(paperComposed?.[1]).toEqual({
      timeoutMs: 120_000,
      header: true,
      title: 'Paper title',
      pageNumbers: true,
      paper: { widthMm: 100.5, heightMm: 150.25 },
      footer: 'Paper footer',
    });
    expect(paperComposed?.[0]).toContain('<html lang="de"');

    const paperFooterOnly = await run('paper-footer.pdf', [
      '--pdf-footer',
      'Nightly',
      '--pdf-paper',
      '100x150',
    ]);
    expect(paperFooterOnly?.[1]).toEqual({
      footer: 'Nightly',
      paper: { widthMm: 100, heightMm: 150 },
    });
  });

  it('keeps non-PDF outputs, manifest and stdout bytes equal to the same run without --pdf-footer', async () => {
    const footerDir = await tempDir('tolkira-footer-compose-');
    const plainDir = await tempDir('tolkira-footer-plain-');
    const paths = (dir: string) => ({
      report: path.join(dir, 'report.html'),
      pdf: path.join(dir, 'run.pdf'),
      email: path.join(dir, 'email.html'),
      history: path.join(dir, 'history.json'),
      ciOut: path.join(dir, 'ci.md'),
      index: path.join(dir, 'index.md'),
      manifest: path.join(dir, 'manifest.json'),
    });
    const footerFiles = paths(footerDir);
    const plainFiles = paths(plainDir);
    await copyFile(historyFixture, footerFiles.history);
    await copyFile(historyFixture, plainFiles.history);

    const argsFor = (
      files: ReturnType<typeof paths>,
      withFooter: boolean,
    ): string[] => [
      fixture,
      '--out',
      files.report,
      '--pdf',
      files.pdf,
      '--email',
      files.email,
      '--history',
      files.history,
      '--ci',
      'markdown',
      '--ci-out',
      files.ciOut,
      '--manifest',
      files.manifest,
      '--index',
      files.index,
      '--json',
      '--static',
      '--locale',
      'de',
      '--title',
      'Footer composition',
      '--pdf-header',
      '--pdf-page-numbers',
      '--pdf-timeout',
      '120000',
      ...(withFooter ? ['--pdf-footer', 'Nightly <Footer>'] : []),
    ];

    const plain = await cli(argsFor(plainFiles, false));
    expect(plain.code, plain.stderr).toBe(0);
    expect(plain.stderr).toBe('');
    expect(pdf.renderPdf).toHaveBeenCalledTimes(1);
    expect(pdf.renderPdf).toHaveBeenLastCalledWith(
      expect.stringContaining('<html lang="de"'),
      {
        timeoutMs: 120_000,
        header: true,
        title: 'Footer composition',
        pageNumbers: true,
      },
    );

    pdf.renderPdf.mockClear();
    const footer = await cli(argsFor(footerFiles, true));
    expect(footer.code, footer.stderr).toBe(0);
    expect(footer.stderr).toBe('');
    expect(footer.stdout).toBe(plain.stdout);
    expect(pdf.renderPdf).toHaveBeenCalledTimes(1);
    expect(pdf.renderPdf).toHaveBeenLastCalledWith(
      expect.stringContaining('<html lang="de"'),
      {
        timeoutMs: 120_000,
        header: true,
        title: 'Footer composition',
        pageNumbers: true,
        footer: 'Nightly <Footer>',
      },
    );

    for (const key of [
      'report',
      'pdf',
      'email',
      'history',
      'ciOut',
      'index',
      'manifest',
    ] as const) {
      const plainBytes = await readFile(plainFiles[key]);
      const footerBytes = await readFile(footerFiles[key]);
      expect(footerBytes.equals(plainBytes), key).toBe(true);
    }

    const manifestText = await readFile(footerFiles.manifest, 'utf8');
    const manifest = JSON.parse(manifestText) as Record<string, unknown>;
    expect(Object.keys(manifest)).not.toContain('footer');
    expect(Object.keys(manifest)).not.toContain('pdfFooter');
    expect(manifestText).not.toMatch(/pdfFooter|"footer"/);
    expect(footer.stdout).not.toMatch(/pdfFooter|"footer"/);
    expect((await readdir(footerDir)).sort()).toEqual([
      'ci.md',
      'email.html',
      'history.json',
      'index.md',
      'manifest.json',
      'report.html',
      'run.pdf',
    ]);
  });

  it('keeps --capabilities byte-identical and rejects --pdf-footer forms', async () => {
    const clean = await cli(['--capabilities']);
    expect(clean.code, clean.stderr).toBe(0);
    expect(clean.stderr).toBe('');
    expect(Buffer.byteLength(clean.stdout, 'utf8')).toBe(CAPABILITIES_BYTES);
    expect(sha256(clean.stdout)).toBe(CAPABILITIES_SHA);
    expect(clean.stdout).not.toMatch(
      /pdf-footer|pdfFooter|\bfooter\b|"modifiers"/i,
    );

    for (const argv of [
      ['--capabilities', '--pdf-footer', 'x'],
      ['--capabilities', '--pdf-footer='],
    ]) {
      const message = await planFailure(argv);
      expect(message).toBe(CAPABILITIES_ALONE);
      const rejected = await cli(argv);
      expect(rejected.code).toBe(2);
      expect(rejected.stdout).toBe('');
      expect(rejected.stderr).toContain(CAPABILITIES_ALONE);
      expect(rejected.stderr).toContain('Usage: tolkira');
      expect(rejected.stderr).not.toMatch(/Unknown option/i);
      expect(pdf.renderPdf).not.toHaveBeenCalled();
    }
  });

  it('lists --pdf-footer <text> in --help and keeps --pdf-paper immediately after --pdf-format', async () => {
    const help = await cli(['--help']);
    expect(help.code, help.stderr).toBe(0);
    expect(help.stderr).toBe('');
    const lines = help.stdout.split('\n');
    const formatIndex = lines.findIndex((line) =>
      /^\s*--pdf-format\b/.test(line),
    );
    const paperIndex = lines.findIndex((line) =>
      /^\s*--pdf-paper\b/.test(line),
    );
    const pagesIndex = lines.findIndex((line) =>
      /^\s*--pdf-page-numbers\b/.test(line),
    );
    const footerEntries = lines
      .map((line, index) => ({ line, index }))
      .filter(({ line }) => /^\s*--pdf-footer\b/.test(line));

    expect(formatIndex, '--pdf-format help line').toBeGreaterThanOrEqual(0);
    expect(paperIndex, '--pdf-paper help line').toBeGreaterThanOrEqual(0);
    expect(paperIndex, '--pdf-paper placement').toBe(formatIndex + 1);
    expect(pagesIndex, '--pdf-page-numbers help line').toBeGreaterThanOrEqual(
      0,
    );
    expect(footerEntries, '--pdf-footer help line').toHaveLength(1);
    const footerEntry = footerEntries[0];
    expect(footerEntry).toBeDefined();
    expect(footerEntry?.index, '--pdf-footer placement').toBeGreaterThan(
      pagesIndex,
    );

    const line = footerEntry?.line ?? '';
    expect(line).toMatch(/--pdf-footer\s+<text>/);
    expect(line).toMatch(/footer/i);
    expect(line).toMatch(/text/i);
    expect(line).toMatch(/default|off|opt-in/i);
    expect(line).toMatch(/--pdf(?!-)/);
  });

  it('keeps default PDF options and default report and summary bytes at the measured baseline', async () => {
    const dir = await tempDir();
    const output = path.join(dir, 'default.pdf');
    const report = path.join(dir, 'report.html');

    const defaultRun = await cli([fixture, '--pdf', output]);
    expect(defaultRun.code, defaultRun.stderr).toBe(0);
    expect(defaultRun.stderr).toBe('');
    expect(defaultRun.stdout).toBe(`PDF written to ${output}\n`);
    expect(pdf.renderPdf.mock.calls[0]?.[1]).toBeUndefined();
    expect((await readFile(output)).equals(PDF_BYTES)).toBe(true);

    const reportRun = await cli([
      fixture,
      '--out',
      report,
      '--title',
      'S17 default',
    ]);
    expect(reportRun.code, reportRun.stderr).toBe(0);
    expect(sha256(await readFile(report, 'utf8'))).toBe(DEFAULT_REPORT_SHA256);

    const summaryRun = await cli([fixture, '--json', '--title', 'S17 default']);
    expect(summaryRun.code, summaryRun.stderr).toBe(0);
    expect(sha256(summaryRun.stdout)).toBe(DEFAULT_SUMMARY_SHA256);
  });
});
