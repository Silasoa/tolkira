import { readFile } from 'node:fs/promises';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PdfOptions } from '../../src/pdf.js';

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

type PdfPaper = { widthMm: number; heightMm: number };
type PaperPdfOptions = PdfOptions & { paper?: PdfPaper };

const HTML =
  '<!doctype html>\n<html lang="en" dir="ltr"><head><title>PDF paper run</title></head><body><h1>Report</h1></body></html>';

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

const PAPER_INVALID_MESSAGE =
  'Invalid paper: use widthMm and heightMm as numbers from 30 to 5000 mm with up to 2 decimals.';
const PAPER_CONFLICT_MESSAGE =
  'Invalid paper: cannot combine with format; use one.';

function paperPrintOptions(
  widthMm: number,
  heightMm: number,
): Record<string, unknown> {
  return {
    width: `${widthMm}mm`,
    height: `${heightMm}mm`,
    printBackground: true,
    preferCSSPageSize: true,
    displayHeaderFooter: false,
  };
}

function printOptions(call = 0): Record<string, unknown> {
  const options = engine.page.pdf.mock.calls[call]?.[0];
  expect(options, `page.pdf call ${call}`).toBeDefined();
  return options as Record<string, unknown>;
}

function asTemplate(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function templateText(template: unknown): string {
  const escaped = asTemplate(template);
  // Manual scan avoids a tag-stripping regex pattern.
  let out = '';
  for (let i = 0; i < escaped.length; i += 1) {
    if (escaped[i] === '<') {
      const end = escaped.indexOf('>', i + 1);
      if (end !== -1) {
        i = end;
        continue;
      }
    }
    out += escaped[i];
  }
  return out
    .replaceAll(/&#x27;|&apos;/gi, '&#39;')
    .replaceAll(/&#x22;/gi, '&quot;')
    .trim();
}

async function loadRenderPdf() {
  const module = await import('../../src/pdf.js');
  return module.renderPdf;
}

async function renderWithPaper(options: unknown): Promise<unknown> {
  const renderPdf = await loadRenderPdf();
  return renderPdf(HTML, options as PaperPdfOptions).catch(
    (reason: unknown) => reason,
  );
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

describe('PDF paper size API', () => {
  it('declares paper?: { widthMm: number; heightMm: number } on PdfOptions', async () => {
    const source = await readFile(
      new URL('../../src/pdf.ts', import.meta.url),
      'utf8',
    );
    const optionsBlock =
      /export interface PdfOptions \{([\s\S]*?)\n\}/.exec(source)?.[1] ?? '';

    expect(optionsBlock).toMatch(
      /paper\?:\s*\{\s*widthMm\s*:\s*number\s*;\s*heightMm\s*:\s*number\s*;?\s*\}/,
    );
    expect(optionsBlock).toMatch(
      /format\?:\s*['"]a4['"]\s*\|\s*['"]letter['"]/,
    );
  });

  it('maps valid paper boundaries and fractional values to Chromium mm strings without format', async () => {
    const renderPdf = await loadRenderPdf();
    const cases: Array<[number, number]> = [
      [30, 30],
      [5000, 5000],
      [100, 150],
      [100.5, 150.25],
      [215.9, 279.4],
      [297, 210],
      [150, 100],
      [100.55, 150.01],
    ];

    for (const [widthMm, heightMm] of cases) {
      engine.page.pdf.mockClear();
      const label = `${widthMm}x${heightMm}`;
      const pdf = await renderPdf(HTML, {
        paper: { widthMm, heightMm },
      });

      expect(pdf, label).toBeInstanceOf(Uint8Array);
      expect(Buffer.from(pdf), label).toEqual(PDF_BYTES);
      // The result is a view over the engine bytes, not a second full copy.
      expect(pdf.buffer, label).toBe(PDF_BYTES.buffer);
      expect(pdf.byteOffset, label).toBe(PDF_BYTES.byteOffset);
      expect(pdf.byteLength, label).toBe(PDF_BYTES.byteLength);
      expect(engine.page.pdf, label).toHaveBeenCalledTimes(1);
      const options = printOptions();
      expect(options, label).toEqual(paperPrintOptions(widthMm, heightMm));
      expect(options, label).not.toHaveProperty('format');
      for (const key of [
        'margin',
        'top',
        'bottom',
        'left',
        'right',
        'header',
        'pageNumbers',
        'title',
      ]) {
        expect(options, `${label} ${key}`).not.toHaveProperty(key);
      }
    }
  });

  it('ignores extra paper keys and never spreads them into Chromium options', async () => {
    const renderPdf = await loadRenderPdf();

    await renderPdf(HTML, {
      paper: {
        widthMm: 100,
        heightMm: 150,
        format: 'Letter',
        margin: { top: 1 },
        displayHeaderFooter: true,
      },
    } as unknown as PaperPdfOptions);

    const options = printOptions();
    expect(options).toEqual(paperPrintOptions(100, 150));
    expect(options).not.toHaveProperty('format');
    expect(options).not.toHaveProperty('margin');
    expect(options.displayHeaderFooter).toBe(false);
  });

  it('rejects every invalid paper API value with the fixed error before launching the engine', async () => {
    const invalid: Array<[string, unknown]> = [
      ['null', null],
      ['empty array', []],
      ['pair array', [100, 150]],
      ['function', () => ({ widthMm: 100, heightMm: 150 })],
      ['string', '100x150'],
      ['number', 100],
      ['boolean', true],
      ['empty object', {}],
      ['missing heightMm', { widthMm: 100 }],
      ['missing widthMm', { heightMm: 150 }],
      ['undefined widthMm', { widthMm: undefined, heightMm: 150 }],
      ['inherited properties', Object.create({ widthMm: 100, heightMm: 150 })],
      [
        'own width, inherited height',
        Object.assign(Object.create({ heightMm: 150 }), { widthMm: 100 }),
      ],
      ['string widthMm', { widthMm: '100', heightMm: 150 }],
      ['boolean heightMm', { widthMm: 100, heightMm: true }],
      ['null widthMm', { widthMm: null, heightMm: 150 }],
      ['NaN widthMm', { widthMm: Number.NaN, heightMm: 150 }],
      ['NaN heightMm', { widthMm: 100, heightMm: Number.NaN }],
      [
        'positive Infinity',
        { widthMm: Number.POSITIVE_INFINITY, heightMm: 150 },
      ],
      [
        'negative Infinity',
        { widthMm: 100, heightMm: Number.NEGATIVE_INFINITY },
      ],
      ['zero width', { widthMm: 0, heightMm: 150 }],
      ['zero height', { widthMm: 100, heightMm: 0 }],
      ['negative width', { widthMm: -100, heightMm: 150 }],
      ['negative height', { widthMm: 100, heightMm: -150 }],
      ['below 30 width', { widthMm: 29.99, heightMm: 150 }],
      ['below 30 height', { widthMm: 100, heightMm: 29.99 }],
      ['above 5000 width', { widthMm: 5000.01, heightMm: 150 }],
      ['above 5000 height', { widthMm: 100, heightMm: 5001 }],
      ['over precision width', { widthMm: 100.123, heightMm: 150 }],
      ['over precision height', { widthMm: 100, heightMm: 150.123 }],
    ];

    for (const [label, paper] of invalid) {
      const error = await renderWithPaper({ paper });

      expect(error, label).toBeInstanceOf(Error);
      expect((error as Error).message, label).toBe(PAPER_INVALID_MESSAGE);
      expect(engine.chromium.launch, label).not.toHaveBeenCalled();
      expect(engine.browser.newPage, label).not.toHaveBeenCalled();
      expect(engine.page.pdf, label).not.toHaveBeenCalled();
    }

    const hostile = await renderWithPaper({
      paper: { widthMm: '100\nx150', heightMm: 150 },
    });
    expect(hostile).toBeInstanceOf(Error);
    expect((hostile as Error).message).toBe(PAPER_INVALID_MESSAGE);
    expect((hostile as Error).message).not.toContain('100');
    expect(engine.chromium.launch).not.toHaveBeenCalled();
  });

  it('rejects paper combined with format naming both before validating either value', async () => {
    const conflicts: Array<[string, Record<string, unknown>]> = [
      [
        'a4 and valid paper',
        { format: 'a4', paper: { widthMm: 100, heightMm: 150 } },
      ],
      [
        'letter and valid paper',
        { format: 'letter', paper: { widthMm: 100, heightMm: 150 } },
      ],
      [
        'invalid format and valid paper',
        { format: 'A4', paper: { widthMm: 100, heightMm: 150 } },
      ],
      ['invalid format and invalid paper', { format: 'custom', paper: null }],
      [
        'a4 and invalid paper',
        { format: 'a4', paper: { widthMm: 100.123, heightMm: 150 } },
      ],
    ];

    for (const [label, options] of conflicts) {
      const error = await renderWithPaper({ ...options });

      expect(error, label).toBeInstanceOf(Error);
      const message = (error as Error).message;
      expect(message, label).toBe(PAPER_CONFLICT_MESSAGE);
      expect(message, label).toMatch(/paper/i);
      expect(message, label).toMatch(/format/i);
      expect(engine.chromium.launch, label).not.toHaveBeenCalled();
      expect(engine.browser.newPage, label).not.toHaveBeenCalled();
      expect(engine.page.pdf, label).not.toHaveBeenCalled();
    }
  });

  it('keeps absent and undefined paper properties on the default or paper path', async () => {
    const renderPdf = await loadRenderPdf();

    const defaultPdf = await renderPdf(HTML, {
      paper: undefined,
    } as unknown as PaperPdfOptions);
    expect(Buffer.from(defaultPdf)).toEqual(PDF_BYTES);
    expect(engine.page.pdf).toHaveBeenLastCalledWith(DEFAULT_PRINT_OPTIONS);

    const paperPdf = await renderPdf(HTML, {
      format: undefined,
      paper: { widthMm: 100, heightMm: 150 },
    } as unknown as PaperPdfOptions);
    expect(Buffer.from(paperPdf)).toEqual(PDF_BYTES);
    expect(engine.page.pdf).toHaveBeenLastCalledWith(
      paperPrintOptions(100, 150),
    );

    await renderPdf(HTML, { format: undefined } as unknown as PdfOptions);
    expect(engine.page.pdf).toHaveBeenLastCalledWith(DEFAULT_PRINT_OPTIONS);
  });

  it('keeps default and Letter print options and bytes unchanged', async () => {
    const renderPdf = await loadRenderPdf();
    const cases: Array<
      [string, PdfOptions | undefined, Record<string, unknown>]
    > = [
      ['no options', undefined, DEFAULT_PRINT_OPTIONS],
      ['empty options', {}, DEFAULT_PRINT_OPTIONS],
      [
        'format undefined',
        { format: undefined } as unknown as PdfOptions,
        DEFAULT_PRINT_OPTIONS,
      ],
      ['format a4', { format: 'a4' }, DEFAULT_PRINT_OPTIONS],
      ['format letter', { format: 'letter' }, LETTER_PRINT_OPTIONS],
    ];

    for (const [label, options, expected] of cases) {
      engine.page.pdf.mockClear();
      const pdf =
        options === undefined
          ? await renderPdf(HTML)
          : await renderPdf(HTML, options);

      expect(Buffer.from(pdf), label).toEqual(PDF_BYTES);
      expect(pdf.buffer, label).toBe(PDF_BYTES.buffer);
      expect(pdf.byteOffset, label).toBe(PDF_BYTES.byteOffset);
      expect(pdf.byteLength, label).toBe(PDF_BYTES.byteLength);
      expect(engine.page.pdf, label).toHaveBeenCalledTimes(1);
      expect(engine.page.pdf, label).toHaveBeenCalledWith(expected);
    }
  });

  it('composes paper with header, title, page numbers and timeout using the existing templates', async () => {
    const renderPdf = await loadRenderPdf();
    const paper = { widthMm: 100, heightMm: 150 };

    const pdf = await renderPdf(HTML, {
      paper,
      header: true,
      pageNumbers: true,
      title: 'Custom <Title>',
      timeoutMs: 120_000,
    });

    expect(Buffer.from(pdf)).toEqual(PDF_BYTES);
    expect(engine.page.setContent).toHaveBeenCalledWith(
      HTML,
      expect.objectContaining({ timeout: 120_000 }),
    );
    expect(engine.page.pdf).toHaveBeenCalledTimes(1);
    const options = printOptions();
    expect(options).toEqual({
      ...paperPrintOptions(100, 150),
      displayHeaderFooter: true,
      headerTemplate: expect.any(String),
      footerTemplate: expect.any(String),
    });
    expect(options).not.toHaveProperty('format');
    expect(templateText(options.headerTemplate)).toBe('Custom &lt;Title&gt;');
    expect(templateText(options.footerTemplate)).toBe('/');
    const header = asTemplate(options.headerTemplate);
    const footer = asTemplate(options.footerTemplate);
    expect(footer).toMatch(
      /<span[^>]*class=["']pageNumber["'][^>]*>\s*<\/span>/,
    );
    expect(footer).toMatch(
      /<span[^>]*class=["']totalPages["'][^>]*>\s*<\/span>/,
    );
    expect(header).not.toMatch(
      /about:blank|https?:\/\/|file:\/\/|\b\d{4}-\d{2}-\d{2}\b/i,
    );
    expect(footer).not.toMatch(
      /about:blank|https?:\/\/|file:\/\/|\b\d{4}-\d{2}-\d{2}\b/i,
    );

    engine.page.pdf.mockClear();
    await renderPdf(HTML, { paper, header: true });
    const headerOnly = printOptions();
    expect(headerOnly).toMatchObject({
      ...paperPrintOptions(100, 150),
      displayHeaderFooter: true,
    });
    expect(headerOnly).not.toHaveProperty('format');
    expect(templateText(headerOnly.headerTemplate)).toBe('Tolkira report');
    expect(templateText(headerOnly.footerTemplate)).toBe('');

    engine.page.pdf.mockClear();
    await renderPdf(HTML, { paper, pageNumbers: true });
    const pagesOnly = printOptions();
    expect(pagesOnly).toMatchObject({
      ...paperPrintOptions(100, 150),
      displayHeaderFooter: true,
    });
    expect(pagesOnly).not.toHaveProperty('format');
    expect(templateText(pagesOnly.headerTemplate)).toBe('');
    expect(templateText(pagesOnly.footerTemplate)).toBe('/');
  });

  it('keeps package-root renderPdf paper behavior, bytes view and validation parity', async () => {
    const { renderPdf } = await import('../../src/index.js');

    const pdf = await renderPdf(HTML, {
      paper: { widthMm: 100, heightMm: 150 },
    });
    expect(Buffer.from(pdf)).toEqual(PDF_BYTES);
    expect(pdf.buffer).toBe(PDF_BYTES.buffer);
    expect(pdf.byteOffset).toBe(PDF_BYTES.byteOffset);
    expect(pdf.byteLength).toBe(PDF_BYTES.byteLength);
    expect(engine.page.pdf).toHaveBeenCalledWith(paperPrintOptions(100, 150));

    engine.chromium.launch.mockClear();
    const conflict = await renderPdf(HTML, {
      format: 'a4',
      paper: { widthMm: 100, heightMm: 150 },
    }).catch((reason: unknown) => reason);
    expect(conflict).toBeInstanceOf(Error);
    expect((conflict as Error).message).toMatch(/paper/i);
    expect((conflict as Error).message).toMatch(/format/i);
    expect(engine.chromium.launch).not.toHaveBeenCalled();

    const invalid = await renderPdf(HTML, {
      paper: null,
    } as unknown as PaperPdfOptions).catch((reason: unknown) => reason);
    expect(invalid).toBeInstanceOf(Error);
    expect((invalid as Error).message).toMatch(/paper/i);
    expect(engine.chromium.launch).not.toHaveBeenCalled();
  });
});
