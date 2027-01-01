import {
  mkdir,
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

const fixture = fileURLToPath(
  new URL('../fixtures/messages/screenshot.ndjson', import.meta.url),
);

const MIB = 1024 * 1024;
const CAPABILITIES_ALONE =
  '--capabilities takes no input and no other option; run tolkira --capabilities alone';

const PDF_HEADER = [
  0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37, 0x0a, 0x25, 0xff, 0xfe, 0x00,
  0x01, 0x80, 0x7f,
];
const PDF_TAIL = [0x0a, 0x25, 0xff, 0xfe, 0x00, 0x01, 0x80, 0x7f];

const PDF_WARNING_TAIL =
  'large screenshots or attachments inflate the PDF and can exceed CI artifact, mail or memory limits. Reduce scope or attachments, or use browser print for a filtered view.';

function pdfWarningBody(size: string, threshold: string): string {
  return `tolkira: warning: PDF is ${size} MB, above the ${threshold} MB threshold; ${PDF_WARNING_TAIL}`;
}

function pdfWarning(size: string, threshold: string): string {
  return `${pdfWarningBody(size, threshold)}\n`;
}

function pdfWarningLines(stderr: string): string[] {
  return stderr
    .split('\n')
    .filter((line) => line.startsWith('tolkira: warning: PDF is '));
}

/** Deterministic synthetic PDF bytes with a non-UTF-8 tail. */
function sizedPdf(bytes: number): { value: Uint8Array; expected: Buffer } {
  const value = new Uint8Array(bytes);
  value.set(PDF_HEADER.slice(0, Math.min(PDF_HEADER.length, bytes)), 0);
  if (bytes > PDF_HEADER.length) value.fill(0xa5, PDF_HEADER.length, bytes - 8);
  if (bytes >= PDF_TAIL.length) value.set(PDF_TAIL, bytes - PDF_TAIL.length);
  return { value, expected: Buffer.from(value) };
}

function mockPdf(bytes: number): { value: Uint8Array; expected: Buffer } {
  const mocked = sizedPdf(bytes);
  pdf.renderPdf.mockResolvedValue(mocked.value);
  return mocked;
}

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
  pdf.renderPdf.mockReset();
});

async function tempDir(prefix = 'tolkira-pdf-size-warning-'): Promise<string> {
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

async function expectWrittenPdf(file: string, expected: Buffer): Promise<void> {
  const written = await readFile(file);
  expect(written.equals(expected)).toBe(true);
  expect((await stat(file)).size).toBe(expected.byteLength);
}

async function missing(file: string): Promise<boolean> {
  return stat(file).then(
    () => false,
    () => true,
  );
}

describe('CLI PDF size warning', () => {
  it('is silent below and at the strict --max-size 1 boundary and warns one byte above', async () => {
    const dir = await tempDir();
    // 1,048,577 bytes displays as 1.0 MB (one-decimal MiB) while the exact
    // strict comparison 1,048,577 > 1,048,576 triggers the warning.
    expect((1_048_577 / 1024 / 1024).toFixed(1)).toBe('1.0');
    for (const [name, bytes, warns] of [
      ['below', 1_048_575, false],
      ['at', 1_048_576, false],
      ['above', 1_048_577, true],
    ] as const) {
      const output = path.join(dir, `${name}.pdf`);
      const mocked = mockPdf(bytes);

      const result = await cli([fixture, '--pdf', output, '--max-size', '1']);

      expect(result.code, name).toBe(0);
      expect(result.stdout, name).toBe(`PDF written to ${output}\n`);
      if (warns) {
        expect(result.stderr, name).toBe(pdfWarning('1.0', '1'));
        expect(pdfWarningLines(result.stderr), name).toEqual([
          pdfWarningBody('1.0', '1'),
        ]);
      } else {
        expect(result.stderr, name).toBe('');
        expect(pdfWarningLines(result.stderr), name).toEqual([]);
      }
      await expectWrittenPdf(output, mocked.expected);
      expect(
        Buffer.from(mocked.value).equals(mocked.expected),
        `${name}: PDF bytes untouched`,
      ).toBe(true);
      expect(pdf.renderPdf.mock.calls.at(-1)?.[1], name).toBeUndefined();
    }
  });

  it('shows the one-decimal MiB actual size labelled MB and the raw threshold', async () => {
    const dir = await tempDir();
    const output = path.join(dir, 'two-mib.pdf');
    const mocked = mockPdf(2 * MIB + 1);

    const result = await cli([fixture, '--pdf', output, '--max-size', '1']);

    expect(result.code, result.stderr).toBe(0);
    expect(result.stdout).toBe(`PDF written to ${output}\n`);
    expect(result.stderr).toBe(pdfWarning('2.0', '1'));
    expect(pdfWarningLines(result.stderr)).toHaveLength(1);
    await expectWrittenPdf(output, mocked.expected);
  });

  it('uses the shared 10 MB default: silent at exactly 10 MiB and warns at 11 MiB', async () => {
    const dir = await tempDir();

    const atOutput = path.join(dir, 'ten-mib.pdf');
    const atMocked = mockPdf(10 * MIB);
    const at = await cli([fixture, '--pdf', atOutput]);
    expect(at.code, at.stderr).toBe(0);
    expect(at.stdout).toBe(`PDF written to ${atOutput}\n`);
    expect(at.stderr).toBe('');
    expect(pdfWarningLines(at.stderr)).toEqual([]);
    await expectWrittenPdf(atOutput, atMocked.expected);

    const aboveOutput = path.join(dir, 'eleven-mib.pdf');
    const aboveMocked = mockPdf(11 * MIB);
    const above = await cli([fixture, '--pdf', aboveOutput]);
    expect(above.code, above.stderr).toBe(0);
    expect(above.stdout).toBe(`PDF written to ${aboveOutput}\n`);
    expect(above.stderr).toBe(pdfWarning('11.0', '10'));
    expect(pdfWarningLines(above.stderr)).toEqual([
      pdfWarningBody('11.0', '10'),
    ]);
    await expectWrittenPdf(aboveOutput, aboveMocked.expected);
  });

  it('keeps every output byte and machine stdout identical to the same run without the warning', async () => {
    const warningDir = await tempDir();
    const quietDir = await tempDir();
    const mocked = mockPdf(1_048_577);
    const args = (dir: string, maxSize: string) => [
      fixture,
      '--out',
      path.join(dir, 'report.html'),
      '--pdf',
      path.join(dir, 'run.pdf'),
      '--email',
      path.join(dir, 'email.html'),
      '--history',
      path.join(dir, 'history.json'),
      '--json',
      '--ci',
      'markdown',
      '--ci-out',
      path.join(dir, 'ci.md'),
      '--manifest',
      path.join(dir, 'manifest.json'),
      '--index',
      path.join(dir, 'index.md'),
      '--locale',
      'de',
      '--max-size',
      maxSize,
    ];

    const warned = await cli(args(warningDir, '1'));
    const quiet = await cli(args(quietDir, '10'));

    expect(warned.code, warned.stderr).toBe(0);
    expect(quiet.code, quiet.stderr).toBe(0);
    expect(quiet.stderr).toBe('');
    expect(warned.stderr).toBe(pdfWarning('1.0', '1'));
    expect(pdfWarningLines(warned.stderr)).toHaveLength(1);
    expect(warned.stderr).not.toMatch(/PDF ist|Warnung/);
    expect(warned.stdout).toBe(quiet.stdout);
    expect(warned.stdout).toContain('"schemaVersion": 2');

    for (const name of [
      'report.html',
      'run.pdf',
      'email.html',
      'history.json',
      'ci.md',
      'index.md',
      'manifest.json',
    ]) {
      const warnedBytes = await readFile(path.join(warningDir, name));
      const quietBytes = await readFile(path.join(quietDir, name));
      expect(warnedBytes.equals(quietBytes), name).toBe(true);
    }
    await expectWrittenPdf(path.join(warningDir, 'run.pdf'), mocked.expected);
    await expectWrittenPdf(path.join(quietDir, 'run.pdf'), mocked.expected);
    await expect(
      readFile(path.join(warningDir, 'report.html'), 'utf8'),
    ).resolves.toContain('<html lang="de"');
  });

  it('keeps CI markdown stdout byte-identical when the PDF warning fires', async () => {
    const warningDir = await tempDir();
    const quietDir = await tempDir();
    const mocked = mockPdf(1_048_577);
    const args = (dir: string, maxSize: string) => [
      fixture,
      '--ci',
      'markdown',
      '--pdf',
      path.join(dir, 'run.pdf'),
      '--max-size',
      maxSize,
    ];

    const warned = await cli(args(warningDir, '1'));
    const quiet = await cli(args(quietDir, '10'));

    expect(warned.code, warned.stderr).toBe(0);
    expect(quiet.code, quiet.stderr).toBe(0);
    expect(warned.stderr).toBe(pdfWarning('1.0', '1'));
    expect(quiet.stderr).toBe('');
    expect(warned.stdout).toBe(quiet.stdout);
    expect(warned.stdout).toContain('## Tolkira report');
    await expectWrittenPdf(path.join(warningDir, 'run.pdf'), mocked.expected);
  });

  it('keeps exit 3 with the warning when --fail-on triggers', async () => {
    const dir = await tempDir();
    const output = path.join(dir, 'gated.pdf');
    const mocked = mockPdf(1_048_577);

    const result = await cli([
      fixture,
      '--pdf',
      output,
      '--json',
      '--fail-on',
      'failed',
      '--max-size',
      '1',
    ]);

    expect(result.code).toBe(3);
    expect(pdfWarningLines(result.stderr)).toEqual([
      pdfWarningBody('1.0', '1'),
    ]);
    expect(result.stderr).toContain('tolkira: fail-on gate triggered (failed)');
    expect(result.stderr.indexOf('tolkira: warning: PDF is')).toBeLessThan(
      result.stderr.indexOf('tolkira: fail-on gate triggered'),
    );
    expect(result.stdout).toContain('"status": "failed"');
    await expectWrittenPdf(output, mocked.expected);
  });

  it('emits report HTML then PDF warnings on a PDF-only run when both exceed', async () => {
    const dir = await tempDir();
    const output = path.join(dir, 'pdf-only.pdf');
    const mocked = mockPdf(1_048_577);

    const result = await cli([fixture, '--pdf', output, '--max-size', '0.001']);

    expect(result.code, result.stderr).toBe(0);
    expect(result.stdout).toBe(`PDF written to ${output}\n`);
    expect(result.stderr).toContain('tolkira: warning: report HTML is');
    expect(result.stderr).toContain('above the 0.001 MB threshold');
    expect(pdfWarningLines(result.stderr)).toEqual([
      pdfWarningBody('1.0', '0.001'),
    ]);
    expect(
      result.stderr.indexOf('tolkira: warning: report HTML is'),
    ).toBeLessThan(result.stderr.indexOf('tolkira: warning: PDF is'));
    await expectWrittenPdf(output, mocked.expected);
  });

  it('emits only the PDF warning when the report HTML is below the threshold', async () => {
    const dir = await tempDir();
    const output = path.join(dir, 'html-below.pdf');
    const mocked = mockPdf(1_048_577);

    const result = await cli([fixture, '--pdf', output, '--max-size', '1']);

    expect(result.code, result.stderr).toBe(0);
    expect(result.stdout).toBe(`PDF written to ${output}\n`);
    expect(result.stderr).toBe(pdfWarning('1.0', '1'));
    expect(result.stderr).not.toContain('report HTML is');
    expect(pdfWarningLines(result.stderr)).toEqual([
      pdfWarningBody('1.0', '1'),
    ]);
    await expectWrittenPdf(output, mocked.expected);
  });

  it('emits no PDF size warning without --pdf', async () => {
    const dir = await tempDir();
    const report = path.join(dir, 'report.html');
    mockPdf(1_048_577);

    const result = await cli([fixture, '--out', report, '--max-size', '0.001']);

    expect(result.code, result.stderr).toBe(0);
    expect(result.stdout).toBe(`Report written to ${report}\n`);
    expect(result.stderr).toContain('tolkira: warning: report HTML is');
    expect(pdfWarningLines(result.stderr)).toEqual([]);
    expect(result.stderr).not.toContain('PDF is');
    expect(pdf.renderPdf).not.toHaveBeenCalled();
    await expect(readFile(report, 'utf8')).resolves.toContain('<html');
  });

  it('exits 1 with no PDF warning and no partial PDF when renderPdf rejects', async () => {
    const dir = await tempDir();
    const report = path.join(dir, 'report.html');
    const output = path.join(dir, 'run.pdf');
    pdf.renderPdf.mockRejectedValue(new Error('render failed'));

    const result = await cli([
      fixture,
      '--out',
      report,
      '--pdf',
      output,
      '--max-size',
      '0.001',
    ]);

    expect(result.code).toBe(1);
    expect(result.stdout).toBe('');
    expect(result.stderr).toContain(output);
    expect(result.stderr).toContain('render failed');
    expect(pdfWarningLines(result.stderr)).toEqual([]);
    expect(result.stderr).not.toContain('PDF is');
    await expect(readFile(report, 'utf8')).resolves.toContain('<html');
    await expect(missing(output)).resolves.toBe(true);
    expect(
      (await readdir(dir)).filter((name) => name.endsWith('.tmp')),
    ).toEqual([]);
  });

  it('exits 1 with no PDF warning when the PDF write fails', async () => {
    const dir = await tempDir();
    const report = path.join(dir, 'report.html');
    const output = path.join(dir, 'run.pdf');
    await mkdir(output);
    mockPdf(1_048_577);

    const result = await cli([
      fixture,
      '--out',
      report,
      '--pdf',
      output,
      '--max-size',
      '1',
    ]);

    expect(result.code).toBe(1);
    expect(result.stdout).toBe('');
    expect(result.stderr).toContain(`Cannot write PDF to ${output}`);
    expect(pdfWarningLines(result.stderr)).toEqual([]);
    expect(result.stderr).not.toContain('PDF is');
    await expect(readFile(report, 'utf8')).resolves.toContain('<html');
    expect((await stat(output)).isDirectory()).toBe(true);
    await expect(readdir(output)).resolves.toEqual([]);
    expect(
      (await readdir(dir)).filter((name) => name.endsWith('.tmp')),
    ).toEqual([]);
  });

  it('rejects invalid --max-size at exit 2 before reads or writes', async () => {
    const dir = await tempDir();
    const broken = path.join(dir, 'broken.json');
    const existing = path.join(dir, 'existing.html');
    const output = path.join(dir, 'run.pdf');
    await writeFile(broken, '{"config":', 'utf8');
    await writeFile(existing, 'keep me', 'utf8');

    for (const value of ['0', '-1', 'nope']) {
      const result = await cli([
        broken,
        '--out',
        existing,
        '--pdf',
        output,
        `--max-size=${value}`,
      ]);

      expect(result.code, value).toBe(2);
      expect(result.stdout, value).toBe('');
      expect(result.stderr, value).toContain('Invalid --max-size');
      expect(result.stderr, value).not.toContain('Invalid JSON');
      await expect(readFile(existing, 'utf8')).resolves.toBe('keep me');
      await expect(missing(output), value).resolves.toBe(true);
    }
    expect(pdf.renderPdf).not.toHaveBeenCalled();
  });

  it('rejects a new PDF size flag as an unknown option before reads or writes', async () => {
    const dir = await tempDir();
    const broken = path.join(dir, 'broken.json');
    const existing = path.join(dir, 'existing.html');
    const output = path.join(dir, 'run.pdf');
    await writeFile(broken, '{"config":', 'utf8');
    await writeFile(existing, 'keep me', 'utf8');

    for (const form of [
      ['--pdf-max-size', '5'],
      ['--pdf-max-size=5'],
      ['--pdf-size', '5'],
    ] as const) {
      const label = form.join(' ');
      const result = await cli([
        broken,
        '--out',
        existing,
        '--pdf',
        output,
        ...form,
      ]);

      expect(result.code, label).toBe(2);
      expect(result.stdout, label).toBe('');
      expect(result.stderr, label).toMatch(/Unknown option/i);
      expect(result.stderr, label).toContain(
        form[0].startsWith('--pdf-max-size') ? '--pdf-max-size' : '--pdf-size',
      );
      await expect(readFile(existing, 'utf8')).resolves.toBe('keep me');
      await expect(missing(output), label).resolves.toBe(true);
    }
    expect(pdf.renderPdf).not.toHaveBeenCalled();
  });

  it('keeps --capabilities free of PDF size fields and rejects a combined --max-size', async () => {
    const capabilities = await cli(['--capabilities']);
    expect(capabilities.code, capabilities.stderr).toBe(0);
    expect(capabilities.stderr).toBe('');
    expect(capabilities.stdout).not.toContain('--max-size');
    expect(capabilities.stdout).not.toMatch(/pdf[-_ ]?(?:max|size|warn)/i);

    const rejected = await cli(['--capabilities', '--max-size', '5']);
    expect(rejected.code).toBe(2);
    expect(rejected.stdout).toBe('');
    expect(rejected.stderr).toContain(CAPABILITIES_ALONE);
    expect(rejected.stderr).toContain('Usage: tolkira');
    expect(rejected.stderr).not.toMatch(/Unknown option/i);
  });
});
