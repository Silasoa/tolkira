import { readFile } from 'node:fs/promises';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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
    launch:
      vi.fn<(options?: Record<string, unknown>) => Promise<typeof browser>>(),
  };
  return { page, browser, chromium };
});

type TaggedPdfOptions = PdfOptions & { tagged?: boolean };

const HTML =
  '<!doctype html>\n<html lang="en" dir="ltr"><head><title>PDF tagged run</title></head><body><h1>Report</h1></body></html>';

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

const PDF_OPTION_KEYS = [
  'timeoutMs',
  'format',
  'paper',
  'header',
  'pageNumbers',
  'title',
  'footer',
  'chromiumSandbox',
  'tagged',
];

function resetEngine(): void {
  engine.chromium.launch.mockReset().mockResolvedValue(engine.browser);
  engine.browser.newPage.mockReset().mockResolvedValue(engine.page);
  engine.browser.close.mockReset().mockResolvedValue(undefined);
  engine.page.route.mockReset().mockResolvedValue(undefined);
  engine.page.setContent.mockReset().mockResolvedValue(undefined);
  engine.page.evaluate.mockReset().mockResolvedValue(undefined);
  engine.page.pdf.mockReset().mockResolvedValue(PDF_BYTES);
}

async function loadRenderPdf() {
  const module = await import('../../src/pdf.js');
  return module.renderPdf;
}

function launchOptions(call = 0): Record<string, unknown> {
  const options = engine.chromium.launch.mock.calls[call]?.[0];
  expect(options, `chromium.launch call ${call}`).toBeDefined();
  return options as Record<string, unknown>;
}

function printOptions(call = 0): Record<string, unknown> {
  const options = engine.page.pdf.mock.calls[call]?.[0];
  expect(options, `page.pdf call ${call}`).toBeDefined();
  return options as Record<string, unknown>;
}

function callOrder(): number[] {
  return [
    engine.chromium.launch,
    engine.browser.newPage,
    engine.page.route,
    engine.page.setContent,
    engine.page.evaluate,
    engine.page.pdf,
    engine.browser.close,
  ].map((mock) => mock.mock.invocationCallOrder[0] ?? Number.NaN);
}

beforeEach(() => {
  vi.resetModules();
  vi.doMock('playwright-core', () => ({ chromium: engine.chromium }));
  resetEngine();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('PDF tagged API', () => {
  it('declares tagged?: boolean after chromiumSandbox and keeps every landed sibling option', async () => {
    const source = await readFile(
      new URL('../../src/pdf.ts', import.meta.url),
      'utf8',
    );
    const optionsBlock =
      /export interface PdfOptions \{([\s\S]*?)\n\}/.exec(source)?.[1] ?? '';
    const keys = [...optionsBlock.matchAll(/^ {2}([A-Za-z0-9_]+)\?:/gm)].map(
      (match) => match[1],
    );

    expect(keys).toEqual(PDF_OPTION_KEYS);
    expect(optionsBlock).toMatch(/tagged\?:\s*boolean/);
    expect(optionsBlock).toMatch(/chromiumSandbox\?:\s*boolean/);
    for (const sibling of [
      'timeoutMs',
      'format',
      'paper',
      'header',
      'pageNumbers',
      'title',
      'footer',
      'chromiumSandbox',
    ]) {
      expect(optionsBlock, sibling).toMatch(new RegExp(`${sibling}\\?:`));
    }
    const declarationIndex = source.indexOf('tagged?:');
    expect(declarationIndex).toBeGreaterThanOrEqual(0);
    const docContext = source.slice(
      Math.max(0, declarationIndex - 400),
      declarationIndex,
    );
    expect(docContext, 'tagged JSDoc').toMatch(/best-effort/i);
    expect(docContext, 'tagged JSDoc').toMatch(/off by default/i);
    // The CLI-only PDF size warning is not a renderPdf option, and Playwright's
    // outline/bookmark option is neither exposed nor forwarded.
    expect(optionsBlock).not.toMatch(
      /maxSize|maxSizeMb|sizeWarning|pdfSize|threshold|warning|quiet|outline/i,
    );
  });

  it('keeps omitted and explicit false print options, launch, bytes, views and call order unchanged', async () => {
    const renderPdf = await loadRenderPdf();
    const cases: Array<[string, TaggedPdfOptions | undefined]> = [
      ['omitted', undefined],
      ['empty options', {}],
      ['tagged false', { tagged: false }],
      ['format letter with tagged false', { format: 'letter', tagged: false }],
    ];

    for (const [label, options] of cases) {
      resetEngine();
      const pdf =
        options === undefined
          ? await renderPdf(HTML)
          : await renderPdf(HTML, options);

      expect(Buffer.from(pdf), label).toEqual(PDF_BYTES);
      expect(pdf.buffer, label).toBe(PDF_BYTES.buffer);
      expect(pdf.byteOffset, label).toBe(PDF_BYTES.byteOffset);
      expect(pdf.byteLength, label).toBe(PDF_BYTES.byteLength);
      expect(engine.chromium.launch, label).toHaveBeenCalledTimes(1);
      const launch = launchOptions();
      expect(launch, label).toEqual({ headless: true });
      expect(Object.hasOwn(launch, 'chromiumSandbox'), label).toBe(false);
      expect(Object.hasOwn(launch, 'tagged'), label).toBe(false);
      expect(engine.browser.newPage, label).toHaveBeenCalledTimes(1);
      expect(engine.page.route, label).toHaveBeenCalledTimes(1);
      expect(engine.page.setContent, label).toHaveBeenCalledWith(
        HTML,
        expect.objectContaining({ waitUntil: 'load', timeout: 300_000 }),
      );
      expect(engine.page.evaluate, label).toHaveBeenCalledTimes(1);
      expect(engine.page.pdf, label).toHaveBeenCalledTimes(1);
      const printed = printOptions();
      expect(printed, label).toEqual(
        options?.format === 'letter'
          ? { ...DEFAULT_PRINT_OPTIONS, format: 'Letter' }
          : DEFAULT_PRINT_OPTIONS,
      );
      expect(Object.hasOwn(printed, 'tagged'), label).toBe(false);
      expect(engine.browser.close, label).toHaveBeenCalledTimes(1);
      const order = callOrder();
      for (let index = 1; index < order.length; index += 1) {
        expect(order[index - 1], `${label} call order ${index}`).toBeLessThan(
          order[index] ?? Number.NaN,
        );
      }
    }
  });

  it('adds tagged true alone while preserving print state, HTML, route, wait and bytes', async () => {
    const renderPdf = await loadRenderPdf();
    const baseline = await renderPdf(HTML);
    const baselinePrint = printOptions();
    const baselineSetContent = engine.page.setContent.mock.calls[0];
    const baselineRoutePattern = engine.page.route.mock.calls[0]?.[0];
    const baselineEvaluate = String(engine.page.evaluate.mock.calls[0]?.[0]);

    expect(Buffer.from(baseline)).toEqual(PDF_BYTES);
    expect(baselinePrint).toEqual(DEFAULT_PRINT_OPTIONS);

    resetEngine();
    const options: TaggedPdfOptions = { tagged: true };
    const tagged = await renderPdf(HTML, options);

    expect(Buffer.from(tagged)).toEqual(PDF_BYTES);
    expect(tagged.buffer).toBe(PDF_BYTES.buffer);
    expect(tagged.byteOffset).toBe(PDF_BYTES.byteOffset);
    expect(tagged.byteLength).toBe(PDF_BYTES.byteLength);
    expect(engine.chromium.launch).toHaveBeenCalledTimes(1);
    expect(launchOptions()).toEqual({ headless: true });
    expect(Object.hasOwn(launchOptions(), 'tagged')).toBe(false);
    expect(engine.page.route).toHaveBeenCalledTimes(1);
    expect(engine.page.route.mock.calls[0]?.[0]).toEqual(baselineRoutePattern);
    expect(engine.page.setContent).toHaveBeenCalledTimes(1);
    expect(engine.page.setContent.mock.calls[0]).toEqual(baselineSetContent);
    expect(engine.page.evaluate).toHaveBeenCalledTimes(1);
    expect(String(engine.page.evaluate.mock.calls[0]?.[0])).toBe(
      baselineEvaluate,
    );
    expect(engine.page.pdf).toHaveBeenCalledTimes(1);
    expect(printOptions()).toEqual({
      ...DEFAULT_PRINT_OPTIONS,
      tagged: true,
    });
    expect(printOptions().tagged).toBe(true);
    expect(engine.browser.close).toHaveBeenCalledTimes(1);
    const order = callOrder();
    for (let index = 1; index < order.length; index += 1) {
      expect(order[index - 1], `call order ${index}`).toBeLessThan(
        order[index] ?? Number.NaN,
      );
    }
  });

  it('keeps title ignored without header and preserves landed paper/footer/header/page-number/timeout composition', async () => {
    const renderPdf = await loadRenderPdf();
    const combos: Array<[string, TaggedPdfOptions]> = [
      [
        'Letter with header, title, page numbers, footer and timeout',
        {
          format: 'letter',
          header: true,
          title: 'Nightly <Checkout>',
          pageNumbers: true,
          footer: 'Confidential <Footer>',
          timeoutMs: 120_000,
        },
      ],
      [
        'custom paper with header, title, page numbers, footer and timeout',
        {
          paper: { widthMm: 100.5, heightMm: 150.25 },
          header: true,
          title: 'Paper <Title>',
          pageNumbers: true,
          footer: 'Paper <Footer>',
          timeoutMs: 120_000,
        },
      ],
      [
        'narrow paper with footer alone and timeout',
        {
          paper: { widthMm: 30, heightMm: 150 },
          footer: 'Narrow footer',
          timeoutMs: 120_000,
        },
      ],
    ];

    for (const [label, options] of combos) {
      resetEngine();
      const plain = await renderPdf(HTML, options);
      const plainPrint = printOptions();
      const plainLaunch = launchOptions();
      const plainSetContent = engine.page.setContent.mock.calls[0];
      expect(Buffer.from(plain), label).toEqual(PDF_BYTES);
      expect(Object.hasOwn(plainPrint, 'tagged'), label).toBe(false);

      resetEngine();
      const taggedOptions: TaggedPdfOptions = { ...options, tagged: true };
      const tagged = await renderPdf(HTML, taggedOptions);

      expect(Buffer.from(tagged), label).toEqual(PDF_BYTES);
      expect(engine.chromium.launch, label).toHaveBeenCalledTimes(1);
      expect(launchOptions(), label).toEqual(plainLaunch);
      expect(printOptions(), label).toEqual({ ...plainPrint, tagged: true });
      expect(engine.page.setContent.mock.calls[0], label).toEqual(
        plainSetContent,
      );
      expect(engine.page.setContent, label).toHaveBeenCalledWith(
        HTML,
        expect.objectContaining({ timeout: options.timeoutMs }),
      );
      expect(engine.page.pdf, label).toHaveBeenCalledTimes(1);
      const printed = printOptions();
      if (options.format === 'letter') {
        expect(printed.format, label).toBe('Letter');
        expect(printed, label).not.toHaveProperty('width');
      }
      if (options.paper !== undefined) {
        expect(printed.width, label).toBe(`${options.paper.widthMm}mm`);
        expect(printed.height, label).toBe(`${options.paper.heightMm}mm`);
        expect(printed, label).not.toHaveProperty('format');
      }
      if (options.header) {
        expect(printed.displayHeaderFooter, label).toBe(true);
        expect(String(printed.headerTemplate), label).toContain(
          options.title?.replaceAll('<', '&lt;').replaceAll('>', '&gt;') ?? '',
        );
      }
      if (options.footer) {
        expect(printed.displayHeaderFooter, label).toBe(true);
        expect(String(printed.footerTemplate), label).toContain(
          options.footer.replaceAll('<', '&lt;').replaceAll('>', '&gt;'),
        );
        if (options.pageNumbers) {
          expect(String(printed.footerTemplate), label).toContain(
            'padding:0 12mm',
          );
          expect(String(printed.footerTemplate), label).toMatch(
            /class=["']pageNumber["']/,
          );
        }
      }
      expect(engine.browser.close, label).toHaveBeenCalledTimes(1);
    }

    resetEngine();
    const ignoredTitle: TaggedPdfOptions = {
      tagged: true,
      title: 'Ignored without header',
    };
    await renderPdf(HTML, ignoredTitle);
    expect(printOptions()).toEqual({
      ...DEFAULT_PRINT_OPTIONS,
      tagged: true,
    });
  });

  it('composes tagged true with chromiumSandbox launch without changing launch or print siblings', async () => {
    const renderPdf = await loadRenderPdf();
    const options: TaggedPdfOptions = {
      format: 'letter',
      header: true,
      title: 'Sandbox <Title>',
      pageNumbers: true,
      footer: 'Sandbox <Footer>',
      timeoutMs: 120_000,
      chromiumSandbox: true,
    };

    const plain = await renderPdf(HTML, options);
    const plainPrint = printOptions();
    const plainLaunch = launchOptions();
    expect(Buffer.from(plain)).toEqual(PDF_BYTES);
    expect(plainLaunch).toEqual({ headless: true, chromiumSandbox: true });
    expect(plainPrint).toEqual({
      ...DEFAULT_PRINT_OPTIONS,
      format: 'Letter',
      displayHeaderFooter: true,
      headerTemplate: expect.stringContaining('Sandbox &lt;Title&gt;'),
      footerTemplate: expect.stringContaining('Sandbox &lt;Footer&gt;'),
    });
    expect(Object.hasOwn(plainPrint, 'tagged')).toBe(false);

    resetEngine();
    const sandboxTagged: TaggedPdfOptions = {
      ...options,
      tagged: true,
    };
    const tagged = await renderPdf(HTML, sandboxTagged);
    expect(Buffer.from(tagged)).toEqual(PDF_BYTES);
    expect(engine.chromium.launch).toHaveBeenCalledTimes(1);
    expect(launchOptions()).toEqual({
      headless: true,
      chromiumSandbox: true,
    });
    expect(printOptions()).toEqual({ ...plainPrint, tagged: true });
    expect(printOptions().headerTemplate).toBe(plainPrint.headerTemplate);
    expect(printOptions().footerTemplate).toBe(plainPrint.footerTemplate);
    expect(engine.browser.close).toHaveBeenCalledTimes(1);

    resetEngine();
    const unsandboxed: TaggedPdfOptions = {
      chromiumSandbox: false,
      tagged: true,
    };
    await renderPdf(HTML, unsandboxed);
    expect(launchOptions()).toEqual({ headless: true });
    expect(Object.hasOwn(launchOptions(), 'chromiumSandbox')).toBe(false);
    expect(printOptions()).toEqual({ ...DEFAULT_PRINT_OPTIONS, tagged: true });
  });

  it('rejects non-boolean tagged values naming tagged before importing or launching the engine', async () => {
    vi.resetModules();
    let imported = false;
    vi.doMock('playwright-core', () => {
      imported = true;
      return { chromium: engine.chromium };
    });
    const renderPdf = await loadRenderPdf();
    const invalidTypes: unknown[] = [
      null,
      0,
      1,
      2,
      Number.NaN,
      'true',
      'false',
      '',
      {},
      [],
      [true],
      () => true,
    ];

    for (const [index, value] of invalidTypes.entries()) {
      const label = `tagged invalid type ${index} (${typeof value})`;
      const options = { tagged: value } as unknown as TaggedPdfOptions;
      const error = await renderPdf(HTML, options).catch(
        (reason: unknown) => reason,
      );

      expect(error, label).toBeInstanceOf(Error);
      expect((error as Error).message, label).toBe(
        'Invalid tagged: use true or false.',
      );
      expect(engine.chromium.launch, label).not.toHaveBeenCalled();
      expect(engine.browser.newPage, label).not.toHaveBeenCalled();
      expect(engine.page.pdf, label).not.toHaveBeenCalled();
      expect(imported, label).toBe(false);
    }
  });

  it('pins combined-invalid precedence after chromiumSandbox and before engine launch', async () => {
    const renderPdf = await loadRenderPdf();
    const cases: Array<{
      label: string;
      options: Record<string, unknown>;
      expected: string;
    }> = [
      {
        label: 'format/paper conflict before tagged',
        options: {
          format: 'a4',
          paper: { widthMm: 100, heightMm: 150 },
          tagged: 'invalid',
        },
        expected: 'Invalid paper: cannot combine with format; use one.',
      },
      {
        label: 'format before tagged',
        options: { format: 'A5', tagged: 'invalid' },
        expected: "Invalid format: use 'a4' or 'letter'.",
      },
      {
        label: 'paper before tagged',
        options: {
          paper: { widthMm: 29, heightMm: 150 },
          tagged: 'invalid',
        },
        expected:
          'Invalid paper: use widthMm and heightMm as numbers from 30 to 5000 mm with up to 2 decimals.',
      },
      {
        label: 'header before tagged',
        options: { header: 'yes', tagged: 'invalid' },
        expected: 'Invalid header: use true or false.',
      },
      {
        label: 'pageNumbers before tagged',
        options: { pageNumbers: 1, tagged: 'invalid' },
        expected: 'Invalid pageNumbers: use true or false.',
      },
      {
        label: 'title before tagged',
        options: { title: 42, tagged: 'invalid' },
        expected: 'Invalid title: use a string.',
      },
      {
        label: 'footer before tagged',
        options: { footer: {}, tagged: 'invalid' },
        expected: 'Invalid footer: use a string.',
      },
      {
        label: 'chromiumSandbox before tagged',
        options: { chromiumSandbox: null, tagged: 'invalid' },
        expected: 'Invalid chromiumSandbox: use true or false.',
      },
    ];

    for (const entry of cases) {
      engine.chromium.launch.mockClear();
      const error = await renderPdf(
        HTML,
        entry.options as unknown as TaggedPdfOptions,
      ).catch((reason: unknown) => reason);

      expect(error, entry.label).toBeInstanceOf(Error);
      expect((error as Error).message, entry.label).toBe(entry.expected);
      expect(engine.chromium.launch, entry.label).not.toHaveBeenCalled();
      expect(engine.browser.newPage, entry.label).not.toHaveBeenCalled();
      expect(engine.page.pdf, entry.label).not.toHaveBeenCalled();
      expect(engine.browser.close, entry.label).not.toHaveBeenCalled();
    }
  });

  it('rejects with the engine error, closes once and never falls back when tagged printing fails', async () => {
    const renderPdf = await loadRenderPdf();
    const rawError = new Error('generateTaggedPDF is not supported');
    engine.page.pdf.mockRejectedValue(rawError);
    const options: TaggedPdfOptions = { tagged: true };
    const error = await renderPdf(HTML, options).catch(
      (reason: unknown) => reason,
    );

    expect(error).toBe(rawError);
    expect((error as Error).message).toBe(rawError.message);
    expect(engine.chromium.launch).toHaveBeenCalledTimes(1);
    expect(engine.page.pdf).toHaveBeenCalledTimes(1);
    expect(printOptions()).toEqual({
      ...DEFAULT_PRINT_OPTIONS,
      tagged: true,
    });
    expect(engine.browser.close).toHaveBeenCalledTimes(1);
    // No second untagged print call or silent fallback.
    expect(
      engine.page.pdf.mock.calls.every((call) => call[0]?.tagged === true),
    ).toBe(true);
  });

  it('returns accepting-but-ignoring engine bytes untouched and emits no size warning', async () => {
    const renderPdf = await loadRenderPdf();
    const large = new Uint8Array(1_048_577);
    large.set(Buffer.from('%PDF-1.7\n'));
    large[large.length - 1] = 0x7f;
    engine.page.pdf.mockImplementation(async (options) =>
      options.tagged === true ? large : PDF_BYTES,
    );
    const stdout = vi.spyOn(process.stdout, 'write').mockReturnValue(true);
    const stderr = vi.spyOn(process.stderr, 'write').mockReturnValue(true);

    const plain = await renderPdf(HTML);
    const options: TaggedPdfOptions = { tagged: true };
    const tagged = await renderPdf(HTML, options);

    expect(Buffer.from(plain)).toEqual(PDF_BYTES);
    expect(Buffer.from(tagged)).toEqual(Buffer.from(large));
    expect(tagged.buffer).toBe(large.buffer);
    expect(tagged.byteOffset).toBe(large.byteOffset);
    expect(tagged.byteLength).toBe(large.byteLength);
    expect(engine.page.pdf).toHaveBeenCalledTimes(2);
    expect(printOptions(0)).toEqual(DEFAULT_PRINT_OPTIONS);
    expect(Object.hasOwn(printOptions(0), 'tagged')).toBe(false);
    expect(printOptions(1)).toEqual({
      ...DEFAULT_PRINT_OPTIONS,
      tagged: true,
    });
    expect(engine.page.pdf.mock.calls[1]?.[0]?.tagged).toBe(true);
    expect(engine.browser.close).toHaveBeenCalledTimes(2);
    expect(stdout).not.toHaveBeenCalled();
    expect(stderr).not.toHaveBeenCalled();
    expect(Buffer.from(tagged).toString('latin1')).not.toContain(
      'tolkira: warning',
    );
  });

  it('keeps package-root renderPdf parity and does not forward outline or unknown print options', async () => {
    const { renderPdf } = await import('../../src/index.js');
    const bad = await renderPdf(HTML, {
      tagged: 'yes',
      outline: true,
    } as unknown as TaggedPdfOptions).catch((reason: unknown) => reason);

    expect(bad).toBeInstanceOf(Error);
    expect((bad as Error).message).toBe('Invalid tagged: use true or false.');
    expect(engine.chromium.launch).not.toHaveBeenCalled();

    engine.chromium.launch.mockClear();
    const options = {
      tagged: true,
      outline: true,
    } as unknown as TaggedPdfOptions;
    const pdf = await renderPdf(HTML, options);
    expect(Buffer.from(pdf)).toEqual(PDF_BYTES);
    expect(engine.chromium.launch).toHaveBeenCalledTimes(1);
    expect(printOptions()).toEqual({
      ...DEFAULT_PRINT_OPTIONS,
      tagged: true,
    });
    expect(Object.hasOwn(printOptions(), 'outline')).toBe(false);
    expect(printOptions().outline).toBeUndefined();
  });
});
