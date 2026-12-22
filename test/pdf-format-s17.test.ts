import { readFile } from 'node:fs/promises';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PdfOptions } from '../src/pdf.js';

// The PDF unit test must never launch a browser in `npm run check`: the engine
// is replaced by this fake page/browser pair.
const engine = vi.hoisted(() => {
  const page = {
    route:
      vi.fn<
        (
          pattern: RegExp,
          handler: (route: { abort: () => void }) => void,
        ) => Promise<void>
      >(),
    setContent:
      vi.fn<
        (
          html: string,
          options?: { waitUntil?: string; timeout?: number },
        ) => Promise<void>
      >(),
    evaluate: vi.fn<(task: () => Promise<void>) => Promise<void>>(),
    pdf: vi.fn<(options: Record<string, unknown>) => Promise<Uint8Array>>(),
  };
  const browser = {
    newPage: vi.fn<() => Promise<typeof page>>(),
    close: vi.fn<() => Promise<void>>(),
  };
  const chromium = {
    launch: vi.fn<() => Promise<typeof browser>>(),
  };
  return { page, browser, chromium };
});

const HTML =
  '<!doctype html>\n<html lang="en" dir="ltr"><head><title>PDF format run</title></head><body><h1>Report</h1></body></html>';

// Not valid UTF-8 on purpose: the API must keep the engine bytes untouched.
const PDF_BYTES = Buffer.from([
  0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37, 0x0a, 0x25, 0xff, 0xfe, 0x00,
  0x01, 0x80, 0x7f,
]);

const DEFAULT_PRINT_OPTIONS = {
  format: 'A4',
  printBackground: true,
  preferCSSPageSize: true,
  displayHeaderFooter: false,
};

const LETTER_PRINT_OPTIONS = {
  ...DEFAULT_PRINT_OPTIONS,
  format: 'Letter',
};

async function loadRenderPdf() {
  const module = await import('../src/pdf.js');
  return module.renderPdf;
}

// Keep the Red tree typechecking until PdfOptions declares format.
function pdfOptions(options: unknown): PdfOptions {
  return options as PdfOptions;
}

beforeEach(() => {
  vi.resetModules();
  vi.doMock('playwright-core', () => ({ chromium: engine.chromium }));

  engine.chromium.launch.mockReset().mockResolvedValue(engine.browser);
  engine.browser.newPage.mockReset().mockResolvedValue(engine.page);
  engine.browser.close.mockReset().mockResolvedValue(undefined);
  engine.page.route.mockReset().mockResolvedValue(undefined);
  engine.page.setContent.mockReset().mockResolvedValue(undefined);
  engine.page.evaluate.mockReset().mockResolvedValue(undefined);
  engine.page.pdf.mockReset().mockResolvedValue(PDF_BYTES);
});

describe('S17 PDF paper format API', () => {
  it("declares format?: 'a4' | 'letter' on PdfOptions", async () => {
    const source = await readFile(
      new URL('../src/pdf.ts', import.meta.url),
      'utf8',
    );
    const optionsBlock =
      /export interface PdfOptions \{([\s\S]*?)\n\}/.exec(source)?.[1] ?? '';

    expect(optionsBlock).toMatch(
      /format\?:\s*['"]a4['"]\s*\|\s*['"]letter['"]/,
    );
  });

  it('rejects invalid format values with a clear error before launching the engine', async () => {
    const renderPdf = await loadRenderPdf();
    const invalid: unknown[] = [
      null,
      0,
      1,
      true,
      false,
      '',
      'A4',
      'Letter',
      'LETTER',
      'lEtTeR',
      'letter ',
      ' a4',
      'custom',
      'landscape',
      'a5',
      {},
      [],
      ['a4'],
      Number.NaN,
      () => 'a4',
    ];

    for (const value of invalid) {
      const label = `format ${JSON.stringify(value)}`;
      const error = await renderPdf(HTML, pdfOptions({ format: value })).catch(
        (reason: unknown) => reason,
      );

      expect(error, label).toBeInstanceOf(Error);
      const message = (error as Error).message;
      expect(message, label).toMatch(/format/i);
      expect(message, label).toMatch(/a4/i);
      expect(message, label).toMatch(/letter/i);
      expect(engine.chromium.launch, label).not.toHaveBeenCalled();
      expect(engine.browser.newPage, label).not.toHaveBeenCalled();
      expect(engine.page.pdf, label).not.toHaveBeenCalled();
    }
  });

  it('keeps the default A4 print state and bytes unchanged without options', async () => {
    const renderPdf = await loadRenderPdf();

    const pdf = await renderPdf(HTML);

    expect(pdf).toBeInstanceOf(Uint8Array);
    expect(Buffer.from(pdf)).toEqual(PDF_BYTES);
    // The result is a view over the engine bytes, not a second full copy.
    expect(pdf.buffer).toBe(PDF_BYTES.buffer);
    expect(pdf.byteOffset).toBe(PDF_BYTES.byteOffset);
    expect(pdf.byteLength).toBe(PDF_BYTES.byteLength);
    expect(engine.page.pdf).toHaveBeenCalledTimes(1);
    expect(engine.page.pdf).toHaveBeenCalledWith(DEFAULT_PRINT_OPTIONS);
    expect(engine.page.setContent).toHaveBeenCalledWith(
      HTML,
      expect.objectContaining({ timeout: 300_000 }),
    );
  });

  it('treats {} and explicit format a4 as the same default A4 print state and bytes', async () => {
    const renderPdf = await loadRenderPdf();

    await renderPdf(HTML, {});
    await renderPdf(HTML, pdfOptions({ format: undefined }));
    const pdf = await renderPdf(HTML, pdfOptions({ format: 'a4' }));

    expect(Buffer.from(pdf)).toEqual(PDF_BYTES);
    expect(engine.page.pdf).toHaveBeenCalledTimes(3);
    for (const call of engine.page.pdf.mock.calls) {
      expect(call[0]).toEqual(DEFAULT_PRINT_OPTIONS);
    }
  });

  it("maps format letter to Chromium format 'Letter' and keeps every other print option", async () => {
    const renderPdf = await loadRenderPdf();

    const pdf = await renderPdf(HTML, pdfOptions({ format: 'letter' }));

    expect(Buffer.from(pdf)).toEqual(PDF_BYTES);
    expect(engine.chromium.launch).toHaveBeenCalledWith({ headless: true });
    expect(engine.page.route).toHaveBeenCalledTimes(1);
    expect(engine.page.setContent).toHaveBeenCalledWith(
      HTML,
      expect.objectContaining({ timeout: 300_000 }),
    );
    expect(engine.page.pdf).toHaveBeenCalledTimes(1);
    expect(engine.page.pdf).toHaveBeenCalledWith(LETTER_PRINT_OPTIONS);
  });

  it('accepts letter together with timeoutMs without changing other print options', async () => {
    const renderPdf = await loadRenderPdf();

    await renderPdf(HTML, pdfOptions({ format: 'letter', timeoutMs: 120_000 }));

    expect(engine.page.setContent).toHaveBeenCalledWith(
      HTML,
      expect.objectContaining({ timeout: 120_000 }),
    );
    expect(engine.page.pdf).toHaveBeenCalledWith(LETTER_PRINT_OPTIONS);
  });

  it('keeps package-root renderPdf behavior for letter and invalid formats', async () => {
    const { renderPdf } = await import('../src/index.js');

    const pdf = await renderPdf(HTML, pdfOptions({ format: 'letter' }));
    expect(Buffer.from(pdf)).toEqual(PDF_BYTES);
    expect(engine.page.pdf).toHaveBeenCalledWith(LETTER_PRINT_OPTIONS);

    engine.chromium.launch.mockClear();
    await expect(renderPdf(HTML, pdfOptions({ format: 'A4' }))).rejects.toThrow(
      /format/i,
    );
    expect(engine.chromium.launch).not.toHaveBeenCalled();
  });
});
