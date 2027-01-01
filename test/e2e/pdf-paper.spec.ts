import { expect, test } from '@playwright/test';
import { mkdtemp, readFile, readdir, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runCli, type CliIO } from '../../src/cli.js';
import { renderPdf, type PdfOptions } from '../../src/pdf.js';
import { messagesFixture } from '../helpers/fixtures.js';
import {
  readPdf,
  removeReport,
  writePdf,
  type PdfFile,
  type PdfInfo,
} from './helpers.js';

// UXR decision (recorded in design D2 and red-run.md): narrow custom paper is
// a print/delivery limit (30 mm leaves a 6 mm content box after the fixed 12 mm
// margins). E2e checks 100x150 archive text and embedded screenshots, not
// mobile readability or wide-matrix layout on every custom paper.
const PAGE_INSET = (12 / 25.4) * 72;
const germanInput = fileURLToPath(
  new URL('../fixtures/i18n/german-testdata.json', import.meta.url),
);
const presentation = messagesFixture('attachments-presentation.ndjson');
const fixture = messagesFixture('screenshot.ndjson');

type PaperPdfOptions = PdfOptions & {
  paper?: { widthMm: number; heightMm: number };
};

function mmToPt(mm: number): number {
  return (mm * 72) / 25.4;
}

function expectPdfHeader(bytes: Uint8Array): void {
  expect(Buffer.from(bytes.subarray(0, 4)).toString('latin1')).toBe('%PDF');
}

function expectCustomPaperPdf(
  info: PdfInfo,
  file: PdfFile,
  widthMm: number,
  heightMm: number,
): void {
  const label = `${widthMm}x${heightMm}`;
  const expectedWidth = mmToPt(widthMm);
  const expectedHeight = mmToPt(heightMm);
  expect(info.width, `${label} width`).toBeGreaterThan(expectedWidth - 2);
  expect(info.width, `${label} width`).toBeLessThan(expectedWidth + 2);
  expect(info.height, `${label} height`).toBeGreaterThan(expectedHeight - 2);
  expect(info.height, `${label} height`).toBeLessThan(expectedHeight + 2);
  for (const [side, inset] of Object.entries(info.insets)) {
    expect(inset, `${side} 12 mm inset`).toBeGreaterThan(PAGE_INSET - 2);
    expect(inset, `${side} 12 mm inset`).toBeLessThan(PAGE_INSET + 2);
  }
  expect(info.images, 'embedded screenshots').toBeGreaterThan(0);

  const text = info.text.replaceAll(/\s+/g, '');
  expect(text).toContain('Fehlgeschlagen');
  expect(text).toContain('ÜberweisungohneDeckung');
  expect(text).not.toContain('about:blank');
  expect(text).not.toContain(file.dir);
  expect(text).not.toContain(path.basename(file.dir));
  // Chrome's default footer renders the page as `N/M`.
  expect(text).not.toMatch(/Page\d+of\d+/i);
}

function expectPageNumberFooter(info: PdfInfo): void {
  const text = info.text.replaceAll(/\s+/g, '');
  for (let page = 1; page <= info.pages; page += 1) {
    expect(text, `page ${page} of ${info.pages}`).toContain(
      `${page}/${info.pages}`,
    );
  }
  expect(text).not.toMatch(/Page\d+of\d+/i);
  expect(text).not.toContain('about:blank');
}

async function runCliCaptured(argv: string[]) {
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

function firstLine(stderr: string): string {
  return stderr.split(/\r?\n/)[0] ?? '';
}

test.describe('CLI Chromium custom PDF paper', () => {
  test('renders 100x150 with header and page numbers and matches the API', async ({
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'the PDF engine is Chromium');
    test.setTimeout(180_000);

    let file: PdfFile | undefined;
    try {
      file = await writePdf([germanInput, presentation], {
        title: 'Druckbericht',
        locale: 'de',
        withReport: true,
        prefix: 'tolkira-pdf-paper-100x150-',
        paper: '100x150',
        header: true,
        pageNumbers: true,
      });

      expect(file.report).toBeDefined();
      await expect(readFile(file.report as string, 'utf8')).resolves.toContain(
        '<html',
      );
      const cliBytes = await readFile(file.pdf);
      expectPdfHeader(cliBytes);
      const cliInfo = readPdf(cliBytes);
      expect(cliInfo.pages, 'custom paper pages').toBeGreaterThanOrEqual(3);
      expectCustomPaperPdf(cliInfo, file, 100, 150);
      expectPageNumberFooter(cliInfo);
      expect(cliInfo.text.replaceAll(/\s+/g, '')).toContain('Druckbericht');

      const reportHtml = await readFile(file.report as string, 'utf8');
      const apiBytes = await renderPdf(reportHtml, {
        paper: { widthMm: 100, heightMm: 150 },
        header: true,
        pageNumbers: true,
        title: 'Druckbericht',
        timeoutMs: 120_000,
      } as PaperPdfOptions);
      expectPdfHeader(apiBytes);
      const apiInfo = readPdf(apiBytes);
      expectCustomPaperPdf(apiInfo, file, 100, 150);
      expect(apiInfo.pages, 'API page count parity').toBe(cliInfo.pages);
      expect(
        Math.abs(apiInfo.width - cliInfo.width),
        'API MediaBox width parity',
      ).toBeLessThan(1);
      expect(
        Math.abs(apiInfo.height - cliInfo.height),
        'API MediaBox height parity',
      ).toBeLessThan(1);
      expectPageNumberFooter(apiInfo);
      expect(apiInfo.text.replaceAll(/\s+/g, '')).toContain('Druckbericht');
      expect((await readdir(file.dir)).sort()).toEqual([
        'report.html',
        'run.pdf',
      ]);
    } finally {
      if (file) await removeReport(file.dir);
    }
  });

  test('renders fractional, Letter-millimetre and landscape-shaped custom paper sizes', async ({
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'the PDF engine is Chromium');
    test.setTimeout(180_000);

    const cases: Array<{
      paper: string;
      widthMm: number;
      heightMm: number;
      landscape?: boolean;
    }> = [
      { paper: '100.5x150.25', widthMm: 100.5, heightMm: 150.25 },
      { paper: '215.9x279.4', widthMm: 215.9, heightMm: 279.4 },
      {
        paper: '150x100',
        widthMm: 150,
        heightMm: 100,
        landscape: true,
      },
    ];

    for (const entry of cases) {
      let file: PdfFile | undefined;
      try {
        file = await writePdf([germanInput, presentation], {
          title: 'Paper size',
          locale: 'de',
          prefix: `tolkira-pdf-paper-${entry.paper.replaceAll('.', '_')}-`,
          paper: entry.paper,
        });
        const bytes = await readFile(file.pdf);
        expectPdfHeader(bytes);
        const info = readPdf(bytes);
        expect(info.pages, `${entry.paper} pages`).toBeGreaterThanOrEqual(1);
        expectCustomPaperPdf(info, file, entry.widthMm, entry.heightMm);
        if (entry.landscape === true) {
          expect(
            info.width,
            `${entry.paper} width greater than height`,
          ).toBeGreaterThan(info.height);
        }
      } finally {
        if (file) await removeReport(file.dir);
      }
    }
  });
});

test.describe('CLI --pdf-paper validation without an engine', () => {
  test('exits 2 and writes no PDF for invalid, parse-time and conflicting inputs', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'tolkira-pdf-paper-bad-'));
    try {
      const output = path.join(dir, 'run.pdf');

      const invalid = await runCliCaptured([
        fixture,
        '--pdf',
        output,
        '--pdf-paper',
        '100.123x150',
      ]);
      expect(invalid.code).toBe(2);
      expect(invalid.stdout).toBe('');
      expect(firstLine(invalid.stderr)).toContain(
        'Invalid --pdf-paper "100.123x150". Use <width>x<height> in millimetres (30 to 5000 each, up to 2 decimals), for example 100x150.',
      );
      await expect(stat(output)).rejects.toMatchObject({ code: 'ENOENT' });
      expect(await readdir(dir)).toEqual([]);

      const negative = await runCliCaptured([
        fixture,
        '--pdf',
        output,
        '--pdf-paper=-100x150',
      ]);
      expect(negative.code).toBe(2);
      expect(negative.stdout).toBe('');
      expect(firstLine(negative.stderr)).toContain(
        'Invalid --pdf-paper "-100x150". Use <width>x<height> in millimetres (30 to 5000 each, up to 2 decimals), for example 100x150.',
      );
      await expect(stat(output)).rejects.toMatchObject({ code: 'ENOENT' });
      expect(await readdir(dir)).toEqual([]);

      const parseTime: string[][] = [
        [fixture, '--pdf', output, '--pdf-paper'],
        [fixture, '--pdf-paper', '--pdf', output],
        [fixture, '--pdf', output, '--pdf-paper', '-100x150'],
      ];
      for (const argv of parseTime) {
        const parseRun = await runCliCaptured(argv);
        expect(parseRun.code).toBe(2);
        expect(parseRun.stdout).toBe('');
        const line = firstLine(parseRun.stderr);
        expect(line).toContain('--pdf-paper');
        expect(line).not.toMatch(/Unknown option/i);
        expect(line).not.toMatch(
          /Invalid --pdf-paper|millimet|decimals?|Use <width>x<height>/i,
        );
        await expect(stat(output)).rejects.toMatchObject({ code: 'ENOENT' });
        expect(await readdir(dir)).toEqual([]);
      }

      const conflict = await runCliCaptured([
        fixture,
        '--pdf',
        output,
        '--pdf-format',
        'a4',
        '--pdf-paper',
        '100x150',
      ]);
      expect(conflict.code).toBe(2);
      expect(conflict.stdout).toBe('');
      expect(firstLine(conflict.stderr)).toBe(
        'tolkira: --pdf-paper and --pdf-format cannot be combined; use one.',
      );
      await expect(stat(output)).rejects.toMatchObject({ code: 'ENOENT' });
      expect(await readdir(dir)).toEqual([]);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
