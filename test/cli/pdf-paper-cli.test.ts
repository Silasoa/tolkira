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

type PdfPaper = { widthMm: number; heightMm: number };
type PaperPlan = CliPlan & { pdfPaper?: PdfPaper };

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
  'fa405b0483a90f8f23a6e55b3485968c8064d890998b377275e07ca0647f6e28';
const INVALID_PAPER_SUFFIX =
  '. Use <width>x<height> in millimetres (30 to 5000 each, up to 2 decimals), for example 100x150.';
const CONFLICT_MESSAGE =
  '--pdf-paper and --pdf-format cannot be combined; use one.';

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

async function tempDir(prefix = 'tolkira-paper-cli-'): Promise<string> {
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

async function runPlan(argv: string[]): Promise<PaperPlan> {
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

function hasControl(value: string): boolean {
  for (const character of value) {
    const code = character.codePointAt(0) ?? 0;
    if (code < 0x20 || (code >= 0x7f && code <= 0x9f)) return true;
  }
  return false;
}

function invalidPaperMessage(value: string): string {
  return `Invalid --pdf-paper "${value}"${INVALID_PAPER_SUFFIX}`;
}

describe('CLI --pdf-paper', () => {
  it('maps valid paper values to the plan only when passed and keeps pdfFormat absent', async () => {
    const dir = await tempDir();
    const output = path.join(dir, 'run.pdf');

    const absent = await runPlan([fixture, '--pdf', output]);
    expect(Object.hasOwn(absent, 'pdfPaper')).toBe(false);
    expect(Object.hasOwn(absent, 'pdfFormat')).toBe(false);
    expect(absent.pdfPaper).toBeUndefined();

    const formatOnly = await runPlan([
      fixture,
      '--pdf',
      output,
      '--pdf-format',
      'a4',
    ]);
    expect(formatOnly.pdfFormat).toBe('a4');
    expect(Object.hasOwn(formatOnly, 'pdfPaper')).toBe(false);

    const valid: Array<[string, string[], PdfPaper]> = [
      [
        'space form',
        ['--pdf-paper', '100x150'],
        { widthMm: 100, heightMm: 150 },
      ],
      ['equals form', ['--pdf-paper=100x150'], { widthMm: 100, heightMm: 150 }],
      ['minimum', ['--pdf-paper', '30x30'], { widthMm: 30, heightMm: 30 }],
      [
        'maximum',
        ['--pdf-paper', '5000x5000'],
        { widthMm: 5000, heightMm: 5000 },
      ],
      [
        'fractional',
        ['--pdf-paper', '100.5x150.25'],
        { widthMm: 100.5, heightMm: 150.25 },
      ],
      [
        'Letter millimetres',
        ['--pdf-paper', '215.9x279.4'],
        { widthMm: 215.9, heightMm: 279.4 },
      ],
      [
        'normalised decimals',
        ['--pdf-paper', '100.00x150.0'],
        { widthMm: 100, heightMm: 150 },
      ],
    ];

    for (const [label, args, expected] of valid) {
      const plan = await runPlan([fixture, '--pdf', output, ...args]);
      expect(Object.hasOwn(plan, 'pdfPaper'), label).toBe(true);
      expect(plan.pdfPaper, label).toEqual(expected);
      expect(Object.hasOwn(plan, 'pdfFormat'), label).toBe(false);
    }
  });

  it('distinguishes parse-time argument failures from value-parser failures', async () => {
    const dir = await tempDir();
    const output = path.join(dir, 'run.pdf');

    const parseTime: Array<[string, string[]]> = [
      ['missing value', [fixture, '--pdf', output, '--pdf-paper']],
      ['option-followed value', [fixture, '--pdf-paper', '--pdf', output]],
      [
        'space-form leading dash',
        [fixture, '--pdf', output, '--pdf-paper', '-100x150'],
      ],
      ['bare help with flag', ['--help', '--pdf-paper']],
    ];

    for (const [label, argv] of parseTime) {
      const message = await planFailure(argv);
      expect(message, label).toContain('--pdf-paper');
      expect(message, label).not.toMatch(/Unknown option/i);
      expect(message, label).toMatch(/argument (?:missing|is ambiguous)/i);
      expect(message, label).not.toMatch(
        /Invalid --pdf-paper|millimet|decimals?|30\s*(?:to|[-–])\s*5000|Use <width>x<height>|100x150/i,
      );
      const run = await cli(argv);
      expect(run.code, label).toBe(2);
      expect(run.stdout, label).toBe('');
      const first = firstLine(run.stderr);
      expect(first, label).toBe(`tolkira: ${message}`);
      expect(first, label).not.toMatch(
        /Unknown option|Invalid --pdf-paper|millimet|decimals?|30\s*(?:to|[-–])\s*5000|Use <width>x<height>/i,
      );
      expect(run.stderr, label).toContain('Usage: tolkira');
    }
    await expect(stat(output)).rejects.toMatchObject({ code: 'ENOENT' });
    expect(pdf.renderPdf).not.toHaveBeenCalled();

    const invalidValues: Array<[string, string[], string]> = [
      ['integer without x', ['--pdf-paper', '100'], '100'],
      ['missing height', ['--pdf-paper', '100x'], '100x'],
      ['missing width', ['--pdf-paper', 'x150'], 'x150'],
      ['too many dimensions', ['--pdf-paper', '100x150x200'], '100x150x200'],
      ['uppercase x', ['--pdf-paper', '100X150'], '100X150'],
      ['embedded spaces', ['--pdf-paper', '100 x 150'], '100 x 150'],
      ['comma decimal', ['--pdf-paper', '100,5x150'], '100,5x150'],
      ['leading dot', ['--pdf-paper', '.5x150'], '.5x150'],
      ['trailing dot', ['--pdf-paper', '100.x150'], '100.x150'],
      ['leading plus', ['--pdf-paper', '+100x150'], '+100x150'],
      ['exponent', ['--pdf-paper', '1e2x150'], '1e2x150'],
      ['leading zero', ['--pdf-paper', '010x150'], '010x150'],
      ['empty space value', ['--pdf-paper', ''], ''],
      ['empty equals value', ['--pdf-paper='], ''],
      ['zero width', ['--pdf-paper', '0x150'], '0x150'],
      ['zero height', ['--pdf-paper', '100x0'], '100x0'],
      ['non-finite NaN', ['--pdf-paper', 'NaNx150'], 'NaNx150'],
      ['non-finite Infinity', ['--pdf-paper', 'Infinityx150'], 'Infinityx150'],
      ['negative equals form', ['--pdf-paper=-100x150'], '-100x150'],
      ['negative one equals form', ['--pdf-paper=-1x150'], '-1x150'],
      ['below minimum', ['--pdf-paper', '29.99x150'], '29.99x150'],
      ['above maximum', ['--pdf-paper', '100x5000.01'], '100x5000.01'],
      ['maximum exceeded', ['--pdf-paper', '5001x100'], '5001x100'],
      ['over precision', ['--pdf-paper', '100.123x150'], '100.123x150'],
      ['invalid equals value', ['--pdf-paper=100X150'], '100X150'],
    ];

    for (const [label, args, value] of invalidValues) {
      const expected = invalidPaperMessage(value);
      const argv = [fixture, '--pdf', output, ...args];
      const message = await planFailure(argv);
      expect(message, label).toBe(expected);
      const run = await cli(argv);
      expect(run.code, label).toBe(2);
      expect(run.stdout, label).toBe('');
      expect(firstLine(run.stderr), label).toBe(`tolkira: ${expected}`);
      expect(run.stderr, label).toContain('Usage: tolkira');
      expect(run.stderr, label).not.toMatch(/Unknown option/i);
      await expect(stat(output), label).rejects.toMatchObject({
        code: 'ENOENT',
      });
    }

    const paperArgv = (value: string) => [
      fixture,
      '--pdf',
      output,
      '--pdf-paper',
      value,
    ];
    const newlineValue = '100\nx150';
    const newlineMessage = await planFailure(paperArgv(newlineValue));
    expect(newlineMessage).toBe(invalidPaperMessage('100 x150'));
    expect(hasControl(newlineMessage)).toBe(false);
    const newlineRun = await cli(paperArgv(newlineValue));
    expect(newlineRun.code).toBe(2);
    expect(newlineRun.stdout).toBe('');
    expect(firstLine(newlineRun.stderr)).toBe(`tolkira: ${newlineMessage}`);
    expect(hasControl(firstLine(newlineRun.stderr))).toBe(false);

    const hostileValue = '\u001b[31m100x150\u0007';
    const hostileMessage = await planFailure(paperArgv(hostileValue));
    expect(hostileMessage.startsWith('Invalid --pdf-paper "')).toBe(true);
    expect(hostileMessage.endsWith(INVALID_PAPER_SUFFIX)).toBe(true);
    const quoted = hostileMessage.slice(
      'Invalid --pdf-paper "'.length,
      hostileMessage.length - INVALID_PAPER_SUFFIX.length - 1,
    );
    expect(quoted).toBe(' [31m100x150 ');
    expect(hasControl(hostileMessage)).toBe(false);
    expect(hostileMessage).not.toContain('\n');
    const hostileRun = await cli(paperArgv(hostileValue));
    expect(hostileRun.code).toBe(2);
    expect(hostileRun.stdout).toBe('');
    expect(firstLine(hostileRun.stderr)).toBe(`tolkira: ${hostileMessage}`);
    expect(hasControl(firstLine(hostileRun.stderr))).toBe(false);
    await expect(stat(output)).rejects.toMatchObject({ code: 'ENOENT' });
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
      '--pdf-paper',
      '100.123x150',
    ]);
    expect(beforeRead.code).toBe(2);
    expect(beforeRead.stdout).toBe('');
    expect(beforeRead.stderr).toContain(
      'Invalid --pdf-paper "100.123x150". Use <width>x<height> in millimetres (30 to 5000 each, up to 2 decimals), for example 100x150.',
    );
    expect(beforeRead.stderr).not.toContain('Invalid JSON');
    expect(await readFile(existing, 'utf8')).toBe('keep me');
    await expect(stat(output)).rejects.toMatchObject({ code: 'ENOENT' });
    expect((await readdir(dir)).sort()).toEqual([
      'broken.json',
      'existing.html',
    ]);
    expect(pdf.renderPdf).not.toHaveBeenCalled();
  });

  it('lists --pdf-paper immediately after --pdf-format and keeps value-bearing help/version precedence', async () => {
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
    expect(formatIndex, '--pdf-format help line').toBeGreaterThanOrEqual(0);
    expect(paperIndex, '--pdf-paper help line').toBeGreaterThanOrEqual(0);
    expect(paperIndex, '--pdf-paper placement').toBe(formatIndex + 1);

    const helpValue = await cli(['--help', '--pdf-paper', 'nonsense']);
    expect(helpValue.code).toBe(0);
    expect(helpValue.stderr).toBe('');
    expect(helpValue.stdout).toContain('--pdf-paper');

    const versionValue = await cli(['--version', '--pdf-paper', 'nonsense']);
    expect(versionValue.code).toBe(0);
    expect(versionValue.stderr).toBe('');
    expect(versionValue.stdout).toBe(`${version}\n`);
  });

  it('requires --pdf for --pdf-paper across output modes and before reads or writes', async () => {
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

    for (const [name, surface] of surfaces) {
      const argv = [fixture, '--pdf-paper', '100x150', ...surface];
      const message = await planFailure(argv);
      expect(message, name).toMatch(/--pdf-paper[^\n]*requires[^\n]*--pdf/);
      expect(message, name).not.toMatch(/Unknown option/i);
      const run = await cli(argv);
      expect(run.code, name).toBe(2);
      expect(run.stdout, name).toBe('');
      expect(run.stderr, name).toContain('--pdf-paper');
      expect(run.stderr, name).toContain('--pdf');
      expect(run.stderr, name).toContain('Usage: tolkira');
      expect(run.stderr, name).not.toMatch(/Unknown option/i);
    }

    for (const file of [report, pdfOutput, email, ciOut, manifest, index]) {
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
      '--pdf-paper',
      '100x150',
    ]);
    expect(beforeRead.code).toBe(2);
    expect(beforeRead.stdout).toBe('');
    expect(beforeRead.stderr).toContain('--pdf-paper');
    expect(beforeRead.stderr).toContain('--pdf');
    expect(beforeRead.stderr).not.toContain('Invalid JSON');
    expect(await readFile(existing, 'utf8')).toBe('keep me');
    expect((await readdir(dir)).sort()).toEqual([
      'broken.json',
      'existing.html',
    ]);
    expect(pdf.renderPdf).not.toHaveBeenCalled();
  });

  it('rejects --pdf-paper combined with --pdf-format before value parsing or reads/writes', async () => {
    const dir = await tempDir();
    const output = path.join(dir, 'run.pdf');
    const conflicts: Array<[string, string[]]> = [
      ['format a4', ['--pdf-format', 'a4', '--pdf-paper', '100x150']],
      ['format letter', ['--pdf-format', 'letter', '--pdf-paper', '100x150']],
      ['reversed order', ['--pdf-paper', '100x150', '--pdf-format', 'letter']],
      ['invalid format', ['--pdf-format', 'A4', '--pdf-paper', '100x150']],
      ['invalid paper', ['--pdf-format', 'a4', '--pdf-paper', '100.123x150']],
      ['both invalid', ['--pdf-format', 'nonsense', '--pdf-paper', 'nonsense']],
    ];

    for (const [label, args] of conflicts) {
      const argv = [fixture, '--pdf', output, ...args];
      const message = await planFailure(argv);
      expect(message, label).toBe(CONFLICT_MESSAGE);
      const run = await cli(argv);
      expect(run.code, label).toBe(2);
      expect(run.stdout, label).toBe('');
      expect(firstLine(run.stderr), label).toBe(`tolkira: ${CONFLICT_MESSAGE}`);
      expect(run.stderr, label).toContain('Usage: tolkira');
      expect(run.stderr, label).not.toMatch(
        /Unknown option|Invalid --pdf-format|Invalid --pdf-paper/i,
      );
      await expect(stat(output), label).rejects.toMatchObject({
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
      '--out',
      existing,
      '--pdf',
      output,
      '--pdf-format',
      'a4',
      '--pdf-paper',
      '100x150',
    ]);
    expect(beforeRead.code).toBe(2);
    expect(beforeRead.stdout).toBe('');
    expect(firstLine(beforeRead.stderr)).toBe(`tolkira: ${CONFLICT_MESSAGE}`);
    expect(beforeRead.stderr).not.toContain('Invalid JSON');
    expect(await readFile(existing, 'utf8')).toBe('keep me');
    await expect(stat(output)).rejects.toMatchObject({ code: 'ENOENT' });
    expect((await readdir(dir)).sort()).toEqual([
      'broken.json',
      'existing.html',
    ]);
    expect(pdf.renderPdf).not.toHaveBeenCalled();

    const a4Plan = await runPlan([
      fixture,
      '--pdf',
      output,
      '--pdf-format',
      'a4',
    ]);
    expect(a4Plan.pdfFormat).toBe('a4');
    expect(Object.hasOwn(a4Plan, 'pdfPaper')).toBe(false);
    const a4 = await cli([fixture, '--pdf', output, '--pdf-format', 'a4']);
    expect(a4.code, a4.stderr).toBe(0);
    expect(pdf.renderPdf).toHaveBeenLastCalledWith(
      expect.stringContaining('<html'),
      { format: 'a4' },
    );
    expect((await readFile(output)).equals(PDF_BYTES)).toBe(true);

    const letterPlan = await runPlan([
      fixture,
      '--pdf',
      output,
      '--pdf-format',
      'letter',
    ]);
    expect(letterPlan.pdfFormat).toBe('letter');
    expect(Object.hasOwn(letterPlan, 'pdfPaper')).toBe(false);
    const letter = await cli([
      fixture,
      '--pdf',
      output,
      '--pdf-format',
      'letter',
    ]);
    expect(letter.code, letter.stderr).toBe(0);
    expect(pdf.renderPdf).toHaveBeenLastCalledWith(
      expect.stringContaining('<html'),
      { format: 'letter' },
    );
    expect((await readFile(output)).equals(PDF_BYTES)).toBe(true);
  });

  it('forwards paper for a paper-only option set and composes PDF options', async () => {
    const dir = await tempDir();
    const onlyOutput = path.join(dir, 'only.pdf');

    const only = await cli([
      fixture,
      '--pdf',
      onlyOutput,
      '--pdf-paper',
      '100x150',
    ]);
    expect(only.code, only.stderr).toBe(0);
    expect(only.stderr).toBe('');
    expect(only.stdout).toBe(`PDF written to ${onlyOutput}\n`);
    expect(pdf.renderPdf).toHaveBeenLastCalledWith(
      expect.stringContaining('<html'),
      { paper: { widthMm: 100, heightMm: 150 } },
    );
    expect((await readFile(onlyOutput)).equals(PDF_BYTES)).toBe(true);

    const headerDefaultOutput = path.join(dir, 'header-default.pdf');
    const headerDefault = await cli([
      fixture,
      '--pdf',
      headerDefaultOutput,
      '--pdf-paper',
      '100x150',
      '--pdf-header',
    ]);
    expect(headerDefault.code, headerDefault.stderr).toBe(0);
    expect(headerDefault.stderr).toBe('');
    expect(pdf.renderPdf).toHaveBeenLastCalledWith(
      expect.stringContaining('<html'),
      {
        header: true,
        title: 'Tolkira report',
        paper: { widthMm: 100, heightMm: 150 },
      },
    );

    const composedOutput = path.join(dir, 'composed.pdf');
    const composed = await cli([
      fixture,
      '--pdf',
      composedOutput,
      '--pdf-paper',
      '100.5x150.25',
      '--pdf-header',
      '--pdf-page-numbers',
      '--pdf-timeout',
      '120000',
      '--title',
      'Paper <Run>',
      '--locale',
      'de',
      '--static',
    ]);
    expect(composed.code, composed.stderr).toBe(0);
    expect(composed.stderr).toBe('');
    expect(composed.stdout).toBe(`PDF written to ${composedOutput}\n`);
    expect(pdf.renderPdf).toHaveBeenLastCalledWith(
      expect.stringContaining('<html lang="de"'),
      {
        timeoutMs: 120_000,
        header: true,
        title: 'Paper <Run>',
        pageNumbers: true,
        paper: { widthMm: 100.5, heightMm: 150.25 },
      },
    );
    const staticHtml = pdf.renderPdf.mock.calls.at(-1)?.[0] ?? '';
    expect(staticHtml).toContain('Paper &lt;Run&gt;');
    expect(staticHtml).not.toMatch(/<script\b/i);
    expect((await readFile(composedOutput)).equals(PDF_BYTES)).toBe(true);
  });

  it('keeps non-PDF outputs, manifest and stdout bytes equal to the same run without paper', async () => {
    const paperDir = await tempDir('tolkira-paper-compose-');
    const plainDir = await tempDir('tolkira-paper-plain-');
    const paths = (dir: string) => ({
      report: path.join(dir, 'report.html'),
      pdf: path.join(dir, 'run.pdf'),
      email: path.join(dir, 'email.html'),
      history: path.join(dir, 'history.json'),
      ciOut: path.join(dir, 'ci.md'),
      index: path.join(dir, 'index.md'),
      manifest: path.join(dir, 'manifest.json'),
    });
    const paperFiles = paths(paperDir);
    const plainFiles = paths(plainDir);
    await copyFile(historyFixture, paperFiles.history);
    await copyFile(historyFixture, plainFiles.history);

    const argsFor = (
      files: ReturnType<typeof paths>,
      withPaper: boolean,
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
      'Paper composition',
      '--pdf-header',
      '--pdf-page-numbers',
      '--pdf-timeout',
      '120000',
      ...(withPaper ? ['--pdf-paper', '100.5x150.25'] : []),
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
        title: 'Paper composition',
        pageNumbers: true,
      },
    );

    pdf.renderPdf.mockClear();
    const paper = await cli(argsFor(paperFiles, true));
    expect(paper.code, paper.stderr).toBe(0);
    expect(paper.stderr).toBe('');
    expect(paper.stdout).toBe(plain.stdout);
    expect(pdf.renderPdf).toHaveBeenCalledTimes(1);
    expect(pdf.renderPdf).toHaveBeenLastCalledWith(
      expect.stringContaining('<html lang="de"'),
      {
        timeoutMs: 120_000,
        header: true,
        title: 'Paper composition',
        pageNumbers: true,
        paper: { widthMm: 100.5, heightMm: 150.25 },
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
      const paperBytes = await readFile(paperFiles[key]);
      expect(paperBytes.equals(plainBytes), key).toBe(true);
    }

    const manifest = JSON.parse(
      await readFile(paperFiles.manifest, 'utf8'),
    ) as Record<string, unknown>;
    expect(Object.keys(manifest)).not.toContain('paper');
    expect(Object.keys(manifest)).not.toContain('pdfPaper');
    expect(await readFile(paperFiles.manifest, 'utf8')).not.toContain(
      'pdfPaper',
    );
    expect(paper.stdout).not.toMatch(/"paper"|pdfPaper/i);
    expect((await readdir(paperDir)).sort()).toEqual([
      'ci.md',
      'email.html',
      'history.json',
      'index.md',
      'manifest.json',
      'report.html',
      'run.pdf',
    ]);
  });

  it('keeps default call options and default PDF, report and summary bytes at the measured baseline', async () => {
    const dir = await tempDir();
    const output = path.join(dir, 'default.pdf');
    const a4Output = path.join(dir, 'a4.pdf');
    const letterOutput = path.join(dir, 'letter.pdf');
    const report = path.join(dir, 'report.html');

    const defaultRun = await cli([fixture, '--pdf', output]);
    expect(defaultRun.code, defaultRun.stderr).toBe(0);
    expect(defaultRun.stderr).toBe('');
    expect(defaultRun.stdout).toBe(`PDF written to ${output}\n`);
    expect(pdf.renderPdf.mock.calls[0]?.[1]).toBeUndefined();
    expect((await readFile(output)).equals(PDF_BYTES)).toBe(true);

    const a4 = await cli([fixture, '--pdf', a4Output, '--pdf-format', 'a4']);
    expect(a4.code, a4.stderr).toBe(0);
    expect(pdf.renderPdf).toHaveBeenLastCalledWith(
      expect.stringContaining('<html'),
      { format: 'a4' },
    );
    expect((await readFile(a4Output)).equals(PDF_BYTES)).toBe(true);

    const letter = await cli([
      fixture,
      '--pdf',
      letterOutput,
      '--pdf-format',
      'letter',
    ]);
    expect(letter.code, letter.stderr).toBe(0);
    expect(pdf.renderPdf).toHaveBeenLastCalledWith(
      expect.stringContaining('<html'),
      { format: 'letter' },
    );
    expect((await readFile(letterOutput)).equals(PDF_BYTES)).toBe(true);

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

  it('keeps --capabilities byte-identical and rejects --pdf-paper', async () => {
    const clean = await cli(['--capabilities']);
    expect(clean.code, clean.stderr).toBe(0);
    expect(clean.stderr).toBe('');
    expect(Buffer.byteLength(clean.stdout, 'utf8')).toBe(CAPABILITIES_BYTES);
    expect(sha256(clean.stdout)).toBe(CAPABILITIES_SHA);
    expect(clean.stdout).not.toMatch(/pdf-paper|pdfPaper|\bpaper\b/i);

    const argv = ['--capabilities', '--pdf-paper', '100x150'];
    const message = await planFailure(argv);
    expect(message).toBe(
      '--capabilities takes no input and no other option; run tolkira --capabilities alone',
    );
    const rejected = await cli(argv);
    expect(rejected.code).toBe(2);
    expect(rejected.stdout).toBe('');
    expect(rejected.stderr).toContain(
      '--capabilities takes no input and no other option; run tolkira --capabilities alone',
    );
    expect(rejected.stderr).toContain('Usage: tolkira');
    expect(rejected.stderr).not.toMatch(/Unknown option/i);
    expect(pdf.renderPdf).not.toHaveBeenCalled();
  });
});
