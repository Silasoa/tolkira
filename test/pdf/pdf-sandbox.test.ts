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
    launch:
      vi.fn<(options?: Record<string, unknown>) => Promise<typeof browser>>(),
  };
  return { page, browser, chromium };
});

type SandboxPdfOptions = PdfOptions & { chromiumSandbox?: boolean };

const HTML =
  '<!doctype html>\n<html lang="en" dir="ltr"><head><title>PDF sandbox run</title></head><body><h1>Report</h1></body></html>';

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

describe('PDF Chromium OS sandbox API', () => {
  it('declares chromiumSandbox?: boolean on PdfOptions and keeps every landed sibling option', async () => {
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
    expect(optionsBlock).toMatch(/chromiumSandbox\?:\s*boolean/);
    for (const sibling of [
      'timeoutMs',
      'format',
      'paper',
      'header',
      'pageNumbers',
      'title',
      'footer',
    ]) {
      expect(optionsBlock, sibling).toMatch(new RegExp(`${sibling}\\?:`));
    }
    // The CLI-only PDF size warning is not a renderPdf option.
    expect(optionsBlock).not.toMatch(
      /maxSize|maxSizeMb|sizeWarning|pdfSize|threshold|warning|quiet/i,
    );
  });

  it('keeps omitted and explicit false launch, print options, bytes, call order and close unchanged', async () => {
    const renderPdf = await loadRenderPdf();
    const cases: Array<[string, SandboxPdfOptions | undefined]> = [
      ['omitted', undefined],
      ['false', { chromiumSandbox: false }],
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
      expect(engine.browser.newPage, label).toHaveBeenCalledTimes(1);
      expect(engine.page.route, label).toHaveBeenCalledTimes(1);
      expect(engine.page.setContent, label).toHaveBeenCalledWith(
        HTML,
        expect.objectContaining({ waitUntil: 'load', timeout: 300_000 }),
      );
      expect(engine.page.pdf, label).toHaveBeenCalledTimes(1);
      expect(engine.page.pdf.mock.calls[0]?.[0], label).toEqual(
        DEFAULT_PRINT_OPTIONS,
      );
      expect(engine.browser.close, label).toHaveBeenCalledTimes(1);
      const order = callOrder();
      for (let index = 1; index < order.length; index += 1) {
        expect(order[index - 1], `${label} call order ${index}`).toBeLessThan(
          order[index] ?? Number.NaN,
        );
      }
    }
  });

  it('launches once with exactly headless and chromiumSandbox true while keeping print state and bytes equal to the same call without it', async () => {
    const renderPdf = await loadRenderPdf();
    const baseline = await renderPdf(HTML);
    const baselineLaunch = launchOptions();
    const baselinePrint = printOptions();
    const baselineSetContent = engine.page.setContent.mock.calls[0];
    const baselineRoutePattern = engine.page.route.mock.calls[0]?.[0];
    const baselineEvaluate = String(engine.page.evaluate.mock.calls[0]?.[0]);

    expect(Buffer.from(baseline)).toEqual(PDF_BYTES);
    expect(baselineLaunch).toEqual({ headless: true });

    resetEngine();
    const sandboxed = await renderPdf(HTML, {
      chromiumSandbox: true,
    } as SandboxPdfOptions);

    expect(Buffer.from(sandboxed)).toEqual(PDF_BYTES);
    expect(sandboxed.buffer).toBe(PDF_BYTES.buffer);
    expect(sandboxed.byteOffset).toBe(PDF_BYTES.byteOffset);
    expect(sandboxed.byteLength).toBe(PDF_BYTES.byteLength);
    expect(engine.chromium.launch).toHaveBeenCalledTimes(1);
    expect(launchOptions()).toEqual({
      headless: true,
      chromiumSandbox: true,
    });
    expect(engine.browser.newPage).toHaveBeenCalledTimes(1);
    expect(engine.page.route).toHaveBeenCalledTimes(1);
    expect(engine.page.route.mock.calls[0]?.[0]).toEqual(baselineRoutePattern);
    expect(engine.page.setContent).toHaveBeenCalledTimes(1);
    expect(engine.page.setContent.mock.calls[0]).toEqual(baselineSetContent);
    expect(String(engine.page.evaluate.mock.calls[0]?.[0])).toBe(
      baselineEvaluate,
    );
    expect(engine.page.pdf).toHaveBeenCalledTimes(1);
    expect(printOptions()).toEqual(baselinePrint);
    expect(engine.browser.close).toHaveBeenCalledTimes(1);
  });

  it('composes chromiumSandbox true with format, header/title, page numbers, timeoutMs and landed paper/footer options without dropping any', async () => {
    const renderPdf = await loadRenderPdf();
    const combos: Array<[string, SandboxPdfOptions]> = [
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
    ];

    for (const [label, options] of combos) {
      resetEngine();
      const plain = await renderPdf(HTML, options);
      const plainPrint = printOptions();
      const plainSetContent = engine.page.setContent.mock.calls[0];
      expect(Buffer.from(plain), label).toEqual(PDF_BYTES);
      expect(launchOptions(), label).toEqual({ headless: true });

      resetEngine();
      const sandboxed = await renderPdf(HTML, {
        ...options,
        chromiumSandbox: true,
      } as SandboxPdfOptions);
      const printed = printOptions();

      expect(Buffer.from(sandboxed), label).toEqual(PDF_BYTES);
      expect(engine.chromium.launch, label).toHaveBeenCalledTimes(1);
      expect(launchOptions(), label).toEqual({
        headless: true,
        chromiumSandbox: true,
      });
      expect(printed, label).toEqual(plainPrint);
      expect(engine.page.setContent.mock.calls[0], label).toEqual(
        plainSetContent,
      );
      expect(engine.page.setContent, label).toHaveBeenCalledWith(
        HTML,
        expect.objectContaining({ timeout: options.timeoutMs }),
      );
      expect(printed.displayHeaderFooter, label).toBe(true);
      if (options.format === 'letter') {
        expect(printed.format, label).toBe('Letter');
      }
      if (options.paper !== undefined) {
        expect(printed.width, label).toBe(`${options.paper.widthMm}mm`);
        expect(printed.height, label).toBe(`${options.paper.heightMm}mm`);
        expect(printed, label).not.toHaveProperty('format');
      }
      expect(String(printed.headerTemplate), label).toContain(
        options.title?.replace('<', '&lt;').replace('>', '&gt;') ?? '',
      );
      expect(String(printed.footerTemplate), label).toContain(
        options.footer?.replace('<', '&lt;').replace('>', '&gt;') ?? '',
      );
      expect(String(printed.footerTemplate), label).toMatch(
        /class=["']pageNumber["']/,
      );
      expect(String(printed.footerTemplate), label).toMatch(
        /class=["']totalPages["']/,
      );
      expect(engine.browser.close, label).toHaveBeenCalledTimes(1);
    }

    resetEngine();
    await renderPdf(HTML, {
      chromiumSandbox: true,
      title: 'Ignored without header',
    } as SandboxPdfOptions);
    expect(printOptions()).toEqual(DEFAULT_PRINT_OPTIONS);
    expect(launchOptions()).toEqual({
      headless: true,
      chromiumSandbox: true,
    });
  });

  it('rejects invalid chromiumSandbox types naming the option before importing or launching the engine', async () => {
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
      Number.NaN,
      'true',
      'false',
      '',
      {},
      [],
      [true],
      () => true,
    ];

    for (const value of invalidTypes) {
      const label = `chromiumSandbox ${String(value)}`;
      const error = await renderPdf(HTML, {
        chromiumSandbox: value,
      } as unknown as SandboxPdfOptions).catch((reason: unknown) => reason);

      expect(error, label).toBeInstanceOf(Error);
      expect((error as Error).message, label).toBe(
        'Invalid chromiumSandbox: use true or false.',
      );
      expect(engine.chromium.launch, label).not.toHaveBeenCalled();
      expect(engine.browser.newPage, label).not.toHaveBeenCalled();
      expect(engine.page.pdf, label).not.toHaveBeenCalled();
      expect(imported, label).toBe(false);
    }
  });

  it('rejects a sandboxed launch failure with fixed single-line guidance, no raw detail and no fallback', async () => {
    const renderPdf = await loadRenderPdf();
    const rawError = new Error(
      'Running as root without --no-sandbox is not supported. See https://crbug.com/638180.',
    );
    engine.chromium.launch.mockRejectedValue(rawError);

    const error = await renderPdf(HTML, {
      chromiumSandbox: true,
    } as SandboxPdfOptions).catch((reason: unknown) => reason);

    expect(error).toBeInstanceOf(Error);
    const message = (error as Error).message;
    expect(message).toMatch(/sandbox/i);
    expect(message).toMatch(/non-root/i);
    expect(message).toMatch(/Linux/i);
    expect(message).toMatch(/user namespace|verified host-supported/i);
    expect(message).toMatch(/container/i);
    expect(message).toMatch(/omit/i);
    expect(message).toMatch(/--pdf-sandbox/);
    expect(message).toMatch(/chromiumSandbox/);
    expect(message).toMatch(/unsandboxed default/i);
    expect(message).not.toMatch(/\n/);
    expect(message.length).toBeLessThanOrEqual(500);
    expect(message).not.toContain('Running as root');
    expect(message).not.toContain('crbug.com');
    expect((error as Error).cause).toBe(rawError);
    expect(engine.chromium.launch).toHaveBeenCalledTimes(1);
    expect(engine.chromium.launch.mock.calls[0]?.[0]).toEqual({
      headless: true,
      chromiumSandbox: true,
    });
    expect(engine.browser.newPage).not.toHaveBeenCalled();
    expect(engine.page.pdf).not.toHaveBeenCalled();
    expect(engine.browser.close).not.toHaveBeenCalled();
  });

  it('fails before launch with the existing install guidance when playwright-core is missing', async () => {
    vi.resetModules();
    vi.doMock('playwright-core', () => {
      throw new Error('not installed beside Tolkira');
    });
    const projectRequire = vi.fn<(id: string) => unknown>(() => {
      throw new Error('not installed in the project');
    });
    const createRequire = vi.fn<(path: string) => unknown>(
      () => projectRequire,
    );
    vi.doMock('node:module', () => ({ createRequire }));
    try {
      const renderPdf = await loadRenderPdf();
      const error = await renderPdf(HTML, {
        chromiumSandbox: true,
      } as SandboxPdfOptions).catch((reason: unknown) => reason);

      expect(error).toBeInstanceOf(Error);
      const message = (error as Error).message;
      expect(message).toMatch(/optional Playwright Chromium engine/i);
      expect(message).toContain(
        'In your project: npm i -D playwright-core@^1.66.0',
      );
      expect(message).toMatch(
        /npx playwright-core install chromium-headless-shell/,
      );
      expect(message).toMatch(/omit --pdf/);
      expect(engine.chromium.launch).not.toHaveBeenCalled();
      expect(engine.browser.newPage).not.toHaveBeenCalled();
      expect(engine.page.pdf).not.toHaveBeenCalled();
    } finally {
      vi.doUnmock('node:module');
    }
  });

  it('maps a missing Chromium browser from the single sandboxed launch to install guidance with no retry', async () => {
    const renderPdf = await loadRenderPdf();
    const rawError = new Error(
      "browserType.launch: Executable doesn't exist at C:\\browsers\\chrome.exe",
    );
    engine.chromium.launch.mockRejectedValue(rawError);

    const error = await renderPdf(HTML, {
      chromiumSandbox: true,
    } as SandboxPdfOptions).catch((reason: unknown) => reason);

    expect(error).toBeInstanceOf(Error);
    const message = (error as Error).message;
    expect(message).toMatch(/optional Playwright Chromium engine/i);
    expect(message).toContain(
      'In your project: npm i -D playwright-core@^1.66.0',
    );
    expect(message).toMatch(
      /npx playwright-core install chromium-headless-shell/,
    );
    expect(message).toMatch(/omit --pdf/);
    expect(message).not.toMatch(/non-root|OS sandbox|user namespace/i);
    expect((error as Error).cause).toBe(rawError);
    expect(engine.chromium.launch).toHaveBeenCalledTimes(1);
    expect(engine.chromium.launch.mock.calls[0]?.[0]).toEqual({
      headless: true,
      chromiumSandbox: true,
    });
    expect(engine.browser.newPage).not.toHaveBeenCalled();
    expect(engine.page.pdf).not.toHaveBeenCalled();
  });

  it('keeps existing error, timeout and close behavior after a sandboxed launch with no relaunch', async () => {
    const renderPdf = await loadRenderPdf();
    const failures: Array<{
      label: string;
      setup: () => void;
      options?: SandboxPdfOptions;
      expected: string | RegExp;
    }> = [
      {
        label: 'newPage',
        setup: () => {
          engine.browser.newPage.mockRejectedValue(new Error('page failed'));
        },
        expected: 'page failed',
      },
      {
        label: 'setContent',
        setup: () => {
          engine.page.setContent.mockRejectedValue(new Error('content failed'));
        },
        expected: 'content failed',
      },
      {
        label: 'pdf',
        setup: () => {
          engine.page.pdf.mockRejectedValue(new Error('print failed'));
        },
        expected: 'print failed',
      },
      {
        label: 'timeout',
        setup: () => {
          engine.page.pdf.mockImplementation(() => new Promise(() => {}));
        },
        options: { chromiumSandbox: true, timeoutMs: 25 },
        expected: /timed out/i,
      },
    ];

    for (const failure of failures) {
      resetEngine();
      failure.setup();
      const options: SandboxPdfOptions = failure.options ?? {
        chromiumSandbox: true,
      };
      const error = await renderPdf(HTML, options).catch(
        (reason: unknown) => reason,
      );

      expect(error, failure.label).toBeInstanceOf(Error);
      if (typeof failure.expected === 'string') {
        expect((error as Error).message, failure.label).toBe(failure.expected);
      } else {
        expect((error as Error).message, failure.label).toMatch(
          failure.expected,
        );
      }
      expect(engine.chromium.launch, failure.label).toHaveBeenCalledTimes(1);
      expect(engine.chromium.launch.mock.calls[0]?.[0], failure.label).toEqual({
        headless: true,
        chromiumSandbox: true,
      });
      expect(engine.browser.close, failure.label).toHaveBeenCalledTimes(1);
      if (failure.label === 'newPage') {
        expect(engine.page.route, failure.label).not.toHaveBeenCalled();
        expect(engine.page.pdf, failure.label).not.toHaveBeenCalled();
      }
      if (failure.label === 'setContent') {
        expect(engine.page.pdf, failure.label).not.toHaveBeenCalled();
      }
    }
  });

  it('keeps the default no-sandbox launch failure path raw and unchanged', async () => {
    const renderPdf = await loadRenderPdf();
    const rawError = new Error(
      'Running as root without --no-sandbox is not supported. See https://crbug.com/638180.',
    );
    const cases: Array<[string, SandboxPdfOptions | undefined]> = [
      ['omitted', undefined],
      ['false', { chromiumSandbox: false }],
    ];

    for (const [label, options] of cases) {
      resetEngine();
      engine.chromium.launch.mockRejectedValue(rawError);
      const error = await (
        options === undefined ? renderPdf(HTML) : renderPdf(HTML, options)
      ).catch((reason: unknown) => reason);

      expect(error, label).toBeInstanceOf(Error);
      expect((error as Error).message, label).toBe(rawError.message);
      expect(engine.chromium.launch, label).toHaveBeenCalledTimes(1);
      const launch = launchOptions();
      expect(launch, label).toEqual({ headless: true });
      expect(Object.hasOwn(launch, 'chromiumSandbox'), label).toBe(false);
      expect(engine.browser.newPage, label).not.toHaveBeenCalled();
      expect(engine.page.pdf, label).not.toHaveBeenCalled();
    }
  });
});
