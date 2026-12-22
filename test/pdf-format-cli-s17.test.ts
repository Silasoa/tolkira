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
      (
        html: string,
        options?: { timeoutMs?: number; format?: 'a4' | 'letter' },
      ) => Promise<Uint8Array>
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

// Default report/summary bytes of the fixture on the pre-S17 tree.
const DEFAULT_REPORT_SHA256 =
  'fa54b095cd451eafd8401f0db7aaff4da30a32e9258e47138a6564c52a1ea352';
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

async function tempDir(prefix = 'tolkira-s17-cli-'): Promise<string> {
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

// Keep the Red tree typechecking until CliPlan declares pdfFormat.
function planPdfFormat(plan: CliPlan): unknown {
  return (plan as unknown as Record<string, unknown>).pdfFormat;
}

function sha256(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

describe('S17 CLI --pdf-format', () => {
  it('maps --pdf-format a4|letter to the plan, accepts the equals form and stays absent by default', async () => {
    const dir = await tempDir();
    const output = path.join(dir, 'run.pdf');

    const absent = await runPlan([fixture, '--pdf', output]);
    expect(Object.hasOwn(absent, 'pdfFormat')).toBe(false);
    expect(planPdfFormat(absent)).toBeUndefined();

    const a4 = await runPlan([fixture, '--pdf', output, '--pdf-format', 'a4']);
    expect(Object.hasOwn(a4, 'pdfFormat')).toBe(true);
    expect(planPdfFormat(a4)).toBe('a4');

    const letter = await runPlan([
      fixture,
      '--pdf',
      output,
      '--pdf-format',
      'letter',
    ]);
    expect(planPdfFormat(letter)).toBe('letter');

    const equals = await runPlan([
      fixture,
      '--pdf',
      output,
      '--pdf-format=letter',
    ]);
    expect(planPdfFormat(equals)).toBe('letter');

    const composed = await runPlan([
      fixture,
      '--pdf',
      output,
      '--pdf-timeout',
      '1000',
      '--pdf-format',
      'letter',
    ]);
    expect(planPdfFormat(composed)).toBe('letter');
    expect(composed.pdfTimeout).toBe(1000);
  });

  it('requires --pdf and rejects --pdf-format without it before reads or writes', async () => {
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
      const argv = [fixture, '--pdf-format', 'letter', ...surface];
      const message = await planFailure(argv);
      expect(message, name).toMatch(/--pdf-format[^\n]*requires[^\n]*--pdf/);
      const run = await cli(argv);
      expect(run.code, name).toBe(2);
      expect(run.stdout, name).toBe('');
      expect(run.stderr, name).toContain('--pdf-format');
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
      '--pdf-format',
      'letter',
    ]);
    expect(beforeRead.code).toBe(2);
    expect(beforeRead.stdout).toBe('');
    expect(beforeRead.stderr).toContain('--pdf-format');
    expect(beforeRead.stderr).not.toContain('Invalid JSON');
    expect(await readFile(existing, 'utf8')).toBe('keep me');
    expect((await readdir(dir)).sort()).toEqual([
      'broken.json',
      'existing.html',
    ]);
  });

  it('rejects invalid, uppercase, empty and missing --pdf-format values before reads or writes', async () => {
    const dir = await tempDir();
    const output = path.join(dir, 'run.pdf');
    const invalidArgv: Array<[string, string[]]> = [
      ['uppercase A4', ['--pdf-format', 'A4']],
      ['uppercase Letter', ['--pdf-format', 'Letter']],
      ['uppercase LETTER', ['--pdf-format', 'LETTER']],
      ['mixed case', ['--pdf-format', 'lEtTeR']],
      ['custom', ['--pdf-format', 'custom']],
      ['landscape', ['--pdf-format', 'landscape']],
      ['a5', ['--pdf-format', 'a5']],
      ['trailing space', ['--pdf-format', 'letter ']],
      ['leading space', ['--pdf-format', ' letter']],
      ['empty value', ['--pdf-format', '']],
      ['empty equals', ['--pdf-format=']],
      ['equals uppercase', ['--pdf-format=A4']],
      ['equals custom', ['--pdf-format=custom']],
      ['missing value', ['--pdf-format']],
    ];

    for (const [name, option] of invalidArgv) {
      const argv = [fixture, '--pdf', output, ...option];
      const message = await planFailure(argv);
      expect(message, name).toContain('--pdf-format');
      expect(message, name).not.toMatch(/Unknown option/i);
      expect(message, name).toMatch(
        /Invalid --pdf-format|argument (?:missing|ambiguous)/i,
      );
      const run = await cli(argv);
      expect(run.code, name).toBe(2);
      expect(run.stdout, name).toBe('');
      expect(run.stderr, name).toContain('--pdf-format');
      expect(run.stderr, name).not.toMatch(/Unknown option/i);
      expect(run.stderr, name).toContain('Usage: tolkira');
      await expect(stat(output), name).rejects.toMatchObject({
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
      '--pdf-format',
      'A4',
    ]);
    expect(beforeRead.code).toBe(2);
    expect(beforeRead.stdout).toBe('');
    expect(beforeRead.stderr).toContain('--pdf-format');
    expect(beforeRead.stderr).not.toContain('Invalid JSON');
    expect(await readFile(existing, 'utf8')).toBe('keep me');
    await expect(stat(output)).rejects.toMatchObject({ code: 'ENOENT' });
    expect((await readdir(dir)).sort()).toEqual([
      'broken.json',
      'existing.html',
    ]);
    expect(pdf.renderPdf).not.toHaveBeenCalled();
  });

  it('passes a4/letter to renderPdf and composes with --pdf-timeout', async () => {
    const dir = await tempDir();
    const a4Output = path.join(dir, 'a4.pdf');
    const letterOutput = path.join(dir, 'letter.pdf');
    const timedOutput = path.join(dir, 'timed.pdf');

    const a4 = await cli([fixture, '--pdf', a4Output, '--pdf-format', 'a4']);
    expect(a4.code, a4.stderr).toBe(0);
    expect(a4.stderr).toBe('');
    expect(a4.stdout).toBe(`PDF written to ${a4Output}\n`);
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
    expect(letter.stderr).toBe('');
    expect(letter.stdout).toBe(`PDF written to ${letterOutput}\n`);
    expect(pdf.renderPdf).toHaveBeenLastCalledWith(
      expect.stringContaining('<html'),
      { format: 'letter' },
    );
    expect((await readFile(letterOutput)).equals(PDF_BYTES)).toBe(true);

    const timed = await cli([
      fixture,
      '--pdf',
      timedOutput,
      '--pdf-format',
      'letter',
      '--pdf-timeout',
      '120000',
    ]);
    expect(timed.code, timed.stderr).toBe(0);
    expect(timed.stderr).toBe('');
    expect(pdf.renderPdf).toHaveBeenLastCalledWith(
      expect.stringContaining('<html'),
      { timeoutMs: 120_000, format: 'letter' },
    );
  });

  it('composes letter with report, email, JSON, manifest, static, locale and title', async () => {
    const dir = await tempDir();
    const report = path.join(dir, 'report.html');
    const plainReport = path.join(dir, 'plain.html');
    const output = path.join(dir, 'run.pdf');
    const email = path.join(dir, 'email.html');
    const manifest = path.join(dir, 'manifest.json');

    const baseline = await cli([fixture, '--json', '--title', 'S17 default']);
    expect(baseline.code, baseline.stderr).toBe(0);

    const plain = await cli([
      fixture,
      '--out',
      plainReport,
      '--title',
      'S17 default',
    ]);
    expect(plain.code, plain.stderr).toBe(0);

    const full = await cli([
      fixture,
      '--out',
      report,
      '--pdf',
      output,
      '--pdf-format',
      'letter',
      '--email',
      email,
      '--json',
      '--manifest',
      manifest,
      '--title',
      'S17 default',
    ]);
    expect(full.code, full.stderr).toBe(0);
    expect(full.stderr).toBe('');
    expect(full.stdout).toBe(baseline.stdout);
    expect(full.stdout).not.toContain('PDF written');
    expect(pdf.renderPdf).toHaveBeenLastCalledWith(
      expect.stringContaining('<html'),
      { format: 'letter' },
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
    };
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
    expect(Object.keys(storedManifest)).not.toContain('pdfFormat');

    const staticDir = await tempDir('tolkira-s17-static-');
    const staticOutput = path.join(staticDir, 'run.pdf');
    const staticRun = await cli([
      fixture,
      '--static',
      '--pdf',
      staticOutput,
      '--pdf-format',
      'letter',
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
      { format: 'letter' },
    );
  });

  it('keeps default CLI PDF options, default report bytes and default summary bytes unchanged', async () => {
    const dir = await tempDir();
    const output = path.join(dir, 'run.pdf');
    const report = path.join(dir, 'report.html');

    const pdfRun = await cli([fixture, '--pdf', output]);
    expect(pdfRun.code, pdfRun.stderr).toBe(0);
    expect(pdfRun.stderr).toBe('');
    expect(pdfRun.stdout).toBe(`PDF written to ${output}\n`);
    const defaultOptions = pdf.renderPdf.mock.calls[0]?.[1];
    expect(defaultOptions?.format).toBeUndefined();
    expect(defaultOptions?.timeoutMs).toBeUndefined();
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

  it('keeps help/version precedence and rejects --pdf-format with --capabilities', async () => {
    const help = await cli(['--help', '--pdf-format', 'nonsense']);
    expect(help.code).toBe(0);
    expect(help.stderr).toBe('');
    expect(help.stdout).toContain('--pdf-format');

    const versionRun = await cli(['--version', '--pdf-format', 'nonsense']);
    expect(versionRun.code).toBe(0);
    expect(versionRun.stderr).toBe('');
    expect(versionRun.stdout).toBe(`${version}\n`);

    const capabilities = await cli(['--capabilities', '--pdf-format', 'a4']);
    expect(capabilities.code).toBe(2);
    expect(capabilities.stdout).toBe('');
    expect(capabilities.stderr).toContain(
      '--capabilities takes no input and no other option; run tolkira --capabilities alone',
    );

    const clean = await cli(['--capabilities']);
    expect(clean.code, clean.stderr).toBe(0);
    expect(clean.stdout).not.toMatch(/pdf-format|pdfFormat/i);
  });
});
