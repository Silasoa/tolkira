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
  '<!doctype html>\n<html lang="en" dir="ltr"><head><title>PDF header run</title></head><body><h1>Report</h1></body></html>';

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

function hasHostileControls(value: string): boolean {
  for (const character of value) {
    const code = character.codePointAt(0) ?? 0;
    const c0 =
      code <= 0x08 ||
      code === 0x0b ||
      code === 0x0c ||
      (code >= 0x0e && code <= 0x1f);
    const c1 = code === 0x7f || (code >= 0x80 && code <= 0x9f);
    const bidi =
      code === 0x061c ||
      code === 0x200e ||
      code === 0x200f ||
      (code >= 0x202a && code <= 0x202e) ||
      (code >= 0x2066 && code <= 0x2069);
    if (c0 || c1 || bidi) return true;
  }
  return false;
}

async function loadRenderPdf() {
  const module = await import('../src/pdf.js');
  return module.renderPdf;
}

// Keep the Red tree typechecking until PdfOptions declares the S18 fields.
function pdfOptions(options: unknown): PdfOptions {
  return options as PdfOptions;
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
  return asTemplate(template)
    .replaceAll(/<[^>]*>/g, '')
    .replaceAll(/&#x27;|&apos;/gi, '&#39;')
    .replaceAll(/&#x22;/gi, '&quot;')
    .trim();
}

function expectEmptyTemplate(template: unknown, label: string): void {
  expect(template, label).toEqual(expect.any(String));
  const text = asTemplate(template);
  expect(text, label).toMatch(/^\s*(?:<span(?:\s[^>]*)?>\s*<\/span>)?\s*$/);
  expect(templateText(template), label).toBe('');
  expect(text, label).not.toMatch(
    /pageNumber|totalPages|Tolkira|about:blank|https?:\/\/|file:\/\//i,
  );
}

function expectCenteredSmallTemplate(template: unknown, label: string): void {
  const text = asTemplate(template);
  expect(text, label).toMatch(/style\s*=\s*["'][^"']*text-align\s*:\s*center/i);
  expect(text, label).toMatch(/style\s*=\s*["'][^"']*font-size\s*:\s*8px/i);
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

describe('S18 PDF header and page numbers API', () => {
  it('declares header?: boolean, pageNumbers?: boolean and title?: string on PdfOptions', async () => {
    const source = await readFile(
      new URL('../src/pdf.ts', import.meta.url),
      'utf8',
    );
    const optionsBlock =
      /export interface PdfOptions \{([\s\S]*?)\n\}/.exec(source)?.[1] ?? '';

    expect(optionsBlock).toMatch(/header\?:\s*boolean/);
    expect(optionsBlock).toMatch(/pageNumbers\?:\s*boolean/);
    expect(optionsBlock).toMatch(/title\?:\s*string/);
  });

  it('sets displayHeaderFooter with escaped centered 8px header and pageNumber/totalPages footer templates', async () => {
    const renderPdf = await loadRenderPdf();

    const pdf = await renderPdf(
      HTML,
      pdfOptions({
        header: true,
        pageNumbers: true,
        title: 'Nightly <Checkout>',
      }),
    );

    expect(Buffer.from(pdf)).toEqual(PDF_BYTES);
    expect(engine.page.pdf).toHaveBeenCalledTimes(1);
    const options = printOptions();
    expect(options).toMatchObject({
      format: 'A4',
      printBackground: true,
      preferCSSPageSize: true,
      displayHeaderFooter: true,
    });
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
      expect(options, key).not.toHaveProperty(key);
    }

    expectCenteredSmallTemplate(options.headerTemplate, 'header');
    expectCenteredSmallTemplate(options.footerTemplate, 'footer');
    expect(templateText(options.headerTemplate)).toBe(
      'Nightly &lt;Checkout&gt;',
    );

    const header = asTemplate(options.headerTemplate);
    expect(header).not.toMatch(/<Checkout>/);
    expect(header).not.toMatch(/<(?:script|img|a|iframe|object|embed|svg)\b/i);
    expect(header).not.toMatch(/\sonerror\s*=/i);
    expect(header).not.toMatch(
      /about:blank|https?:\/\/|file:\/\/|\b\d{4}-\d{2}-\d{2}\b/i,
    );
    expect(header).not.toMatch(/class=["'](?:url|date|title)["']/i);

    const footer = asTemplate(options.footerTemplate);
    expect(footer).toMatch(
      /<span[^>]*class=["']pageNumber["'][^>]*>\s*<\/span>/,
    );
    expect(footer).toMatch(
      /<span[^>]*class=["']totalPages["'][^>]*>\s*<\/span>/,
    );
    expect(footer.indexOf('pageNumber')).toBeGreaterThanOrEqual(0);
    expect(footer.indexOf('pageNumber')).toBeLessThan(
      footer.indexOf('totalPages'),
    );
    expect(templateText(footer)).toBe('/');
    expect(footer).not.toMatch(
      /about:blank|https?:\/\/|file:\/\/|\b\d{4}-\d{2}-\d{2}\b/i,
    );
    expect(footer).not.toMatch(/class=["'](?:url|date|title)["']/i);
    expect(footer).not.toContain('Nightly');
  });

  it('defaults the header title to Tolkira report and ignores title without header', async () => {
    const renderPdf = await loadRenderPdf();

    await renderPdf(HTML, pdfOptions({ header: true }));
    expect(templateText(printOptions(0).headerTemplate)).toBe('Tolkira report');
    expectEmptyTemplate(printOptions(0).footerTemplate, 'footer');

    await renderPdf(HTML, pdfOptions({ header: true, title: undefined }));
    expect(templateText(printOptions(1).headerTemplate)).toBe('Tolkira report');

    await renderPdf(
      HTML,
      pdfOptions({ pageNumbers: true, title: 'Ignored without header' }),
    );
    const options = printOptions(2);
    expect(options.displayHeaderFooter).toBe(true);
    expectEmptyTemplate(options.headerTemplate, 'header without header option');
    expect(templateText(options.footerTemplate)).toBe('/');
    expect(asTemplate(options.headerTemplate)).not.toContain('Ignored');
    expect(asTemplate(options.footerTemplate)).not.toContain('Ignored');
    for (const key of ['header', 'pageNumbers', 'title']) {
      expect(options, key).not.toHaveProperty(key);
    }
  });

  it('enables header and page numbers independently and leaves the disabled template empty', async () => {
    const renderPdf = await loadRenderPdf();

    await renderPdf(HTML, pdfOptions({ header: true, title: 'Only header' }));
    expect(printOptions(0).displayHeaderFooter).toBe(true);
    expect(templateText(printOptions(0).headerTemplate)).toBe('Only header');
    expectEmptyTemplate(printOptions(0).footerTemplate, 'header-only footer');

    await renderPdf(HTML, pdfOptions({ pageNumbers: true }));
    expect(printOptions(1).displayHeaderFooter).toBe(true);
    expectEmptyTemplate(printOptions(1).headerTemplate, 'pages-only header');
    expect(templateText(printOptions(1).footerTemplate)).toBe('/');

    await renderPdf(
      HTML,
      pdfOptions({ header: true, pageNumbers: true, title: 'Both' }),
    );
    expect(printOptions(2).displayHeaderFooter).toBe(true);
    expect(templateText(printOptions(2).headerTemplate)).toBe('Both');
    expect(templateText(printOptions(2).footerTemplate)).toBe('/');
  });

  it('keeps default A4 print options and bytes unchanged when header and page numbers are absent or false', async () => {
    const renderPdf = await loadRenderPdf();
    const cases: Array<[string, Record<string, unknown> | undefined]> = [
      ['no options', undefined],
      ['empty options', {}],
      ['header false', { header: false }],
      ['pageNumbers false', { pageNumbers: false }],
      ['both false', { header: false, pageNumbers: false }],
      ['title without header', { title: 'Ignored title' }],
      [
        'false flags with title',
        { header: false, pageNumbers: false, title: 'Ignored title' },
      ],
    ];

    for (const [label, raw] of cases) {
      engine.page.pdf.mockClear();
      const pdf =
        raw === undefined
          ? await renderPdf(HTML)
          : await renderPdf(HTML, pdfOptions(raw));

      expect(Buffer.from(pdf), label).toEqual(PDF_BYTES);
      // The result is a view over the engine bytes, not a second full copy.
      expect(pdf.buffer, label).toBe(PDF_BYTES.buffer);
      expect(pdf.byteOffset, label).toBe(PDF_BYTES.byteOffset);
      expect(pdf.byteLength, label).toBe(PDF_BYTES.byteLength);
      expect(engine.page.pdf, label).toHaveBeenCalledTimes(1);
      expect(engine.page.pdf.mock.calls[0]?.[0], label).toEqual(
        DEFAULT_PRINT_OPTIONS,
      );
      const options = printOptions(0);
      expect(Object.hasOwn(options, 'headerTemplate'), label).toBe(false);
      expect(Object.hasOwn(options, 'footerTemplate'), label).toBe(false);
      expect(engine.page.setContent, label).toHaveBeenCalledWith(
        HTML,
        expect.objectContaining({ timeout: 300_000 }),
      );
    }

    engine.page.pdf.mockClear();
    await renderPdf(
      HTML,
      pdfOptions({ format: 'letter', header: false, pageNumbers: false }),
    );
    expect(engine.page.pdf).toHaveBeenCalledWith(LETTER_PRINT_OPTIONS);
  });

  it('composes header and page numbers with Letter format and timeoutMs without changing margins', async () => {
    const renderPdf = await loadRenderPdf();

    await renderPdf(
      HTML,
      pdfOptions({
        format: 'letter',
        timeoutMs: 120_000,
        header: true,
        pageNumbers: true,
        title: 'Letter title',
      }),
    );

    expect(engine.page.setContent).toHaveBeenCalledWith(
      HTML,
      expect.objectContaining({ timeout: 120_000 }),
    );
    const options = printOptions();
    expect(options).toMatchObject({
      ...LETTER_PRINT_OPTIONS,
      displayHeaderFooter: true,
    });
    expect(templateText(options.headerTemplate)).toBe('Letter title');
    expect(templateText(options.footerTemplate)).toBe('/');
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
      expect(options, key).not.toHaveProperty(key);
    }

    engine.page.pdf.mockClear();
    await renderPdf(
      HTML,
      pdfOptions({ format: 'a4', header: true, title: 'A4 title' }),
    );
    const a4 = printOptions();
    expect(a4).toMatchObject({
      ...DEFAULT_PRINT_OPTIONS,
      displayHeaderFooter: true,
    });
    expect(templateText(a4.headerTemplate)).toBe('A4 title');
    expectEmptyTemplate(a4.footerTemplate, 'A4 header-only footer');
  });

  it('escapes hostile titles and strips controls, bidi, newlines and markup', async () => {
    const renderPdf = await loadRenderPdf();
    const hostile =
      '\u001b[31mred\u001b[0m ' +
      '\u001b]0;osc-title\u0007 ' +
      '\u0000nul \u0085nel \u009b31mc1sgr\u009b0m ' +
      '\u202eRTL\u2066iso\u2069 \u200eLRM ' +
      'line1\nline2\r\nline3\t tab   spaces ' +
      '</span><img src=x onerror="alert(1)"><script>alert(2)</script> ' +
      '& "q" \'s\' \u2028sep\u2029para';

    await renderPdf(HTML, pdfOptions({ header: true, title: hostile }));

    const header = asTemplate(printOptions().headerTemplate);
    expect(hasHostileControls(header)).toBe(false);
    expect(header).not.toContain('\t');
    for (const forbidden of [
      '\u001b',
      '\u0007',
      '\u0000',
      '\u0085',
      '\u009b',
      '\u202e',
      '\u2066',
      '\u200e',
      '\u2028',
      '\u2029',
      'line1\nline2',
      'osc-title',
      '[31m',
    ]) {
      expect(header, forbidden).not.toContain(forbidden);
    }

    const text = templateText(header);
    expect(text).toBe(
      'red nul nel c1sgr RTLiso LRM line1 line2 line3 tab spaces ' +
        '&lt;/span&gt;&lt;img src=x onerror=&quot;alert(1)&quot;&gt;' +
        '&lt;script&gt;alert(2)&lt;/script&gt; ' +
        '&amp; &quot;q&quot; &#39;s&#39; sep para',
    );
    expect(header).not.toMatch(/<(?:img|script|a|iframe|object|embed|svg)\b/i);
    expect(header).not.toMatch(/\sonerror\s*=/i);
  });

  it('caps header titles at 200 code points with an ellipsis without splitting surrogate pairs', async () => {
    const renderPdf = await loadRenderPdf();

    await renderPdf(
      HTML,
      pdfOptions({ header: true, title: `${'a'.repeat(250)}TAIL` }),
    );
    const ascii = templateText(printOptions(0).headerTemplate);
    expect(ascii).toMatch(/^a{199,200}…$/);
    expect(ascii).not.toContain('TAIL');

    await renderPdf(HTML, pdfOptions({ header: true, title: 'b'.repeat(200) }));
    const exact = templateText(printOptions(1).headerTemplate);
    expect(exact).toBe('b'.repeat(200));
    expect(exact).not.toContain('…');

    await renderPdf(
      HTML,
      pdfOptions({ header: true, title: `${'😀'.repeat(205)}TAIL` }),
    );
    const emoji = templateText(printOptions(2).headerTemplate);
    expect(emoji).toMatch(/^😀{199,200}…$/u);
    expect(emoji).not.toContain('TAIL');
    expect(emoji).not.toContain('\ufffd');

    await renderPdf(
      HTML,
      pdfOptions({ header: true, title: '😀'.repeat(200) }),
    );
    const exactEmoji = templateText(printOptions(3).headerTemplate);
    expect(exactEmoji).toBe('😀'.repeat(200));
    expect(exactEmoji).not.toContain('…');

    await renderPdf(HTML, pdfOptions({ header: true, title: '<'.repeat(250) }));
    const markup = templateText(printOptions(4).headerTemplate);
    expect(markup).toMatch(/^(?:&lt;){199,200}…$/);
    expect(markup).not.toContain('<');
  });

  it('rejects invalid header, pageNumbers and title values before launching the engine', async () => {
    const renderPdf = await loadRenderPdf();
    const invalidTypes: unknown[] = [
      null,
      0,
      1,
      'true',
      'false',
      '',
      {},
      [],
      [true],
      Number.NaN,
      () => true,
    ];

    for (const value of invalidTypes) {
      for (const key of ['header', 'pageNumbers'] as const) {
        const label = `${key} ${JSON.stringify(value)}`;
        const error = await renderPdf(HTML, pdfOptions({ [key]: value })).catch(
          (reason: unknown) => reason,
        );

        expect(error, label).toBeInstanceOf(Error);
        const message = (error as Error).message;
        expect(message, label).toMatch(new RegExp(key, 'i'));
        expect(message, label).toMatch(/boolean|true[^\n]{0,12}false/i);
        expect(engine.chromium.launch, label).not.toHaveBeenCalled();
        expect(engine.browser.newPage, label).not.toHaveBeenCalled();
        expect(engine.page.pdf, label).not.toHaveBeenCalled();
      }
    }

    const invalidTitles: unknown[] = [
      null,
      0,
      1,
      true,
      false,
      {},
      [],
      ['title'],
      Number.NaN,
      () => 'title',
    ];
    for (const value of invalidTitles) {
      for (const base of [{}, { header: true }, { pageNumbers: true }]) {
        const label = `title ${JSON.stringify(value)} with ${JSON.stringify(base)}`;
        const error = await renderPdf(
          HTML,
          pdfOptions({ ...base, title: value }),
        ).catch((reason: unknown) => reason);

        expect(error, label).toBeInstanceOf(Error);
        const message = (error as Error).message;
        expect(message, label).toMatch(/title/i);
        expect(message, label).toMatch(/string/i);
        expect(engine.chromium.launch, label).not.toHaveBeenCalled();
        expect(engine.browser.newPage, label).not.toHaveBeenCalled();
        expect(engine.page.pdf, label).not.toHaveBeenCalled();
      }
    }
  });

  it('keeps package-root renderPdf header behavior and validation parity', async () => {
    const { renderPdf } = await import('../src/index.js');

    const pdf = await renderPdf(
      HTML,
      pdfOptions({
        header: true,
        pageNumbers: true,
        title: 'Root title',
      }),
    );
    expect(Buffer.from(pdf)).toEqual(PDF_BYTES);
    const options = printOptions();
    expect(options.displayHeaderFooter).toBe(true);
    expect(templateText(options.headerTemplate)).toBe('Root title');
    expect(templateText(options.footerTemplate)).toBe('/');

    engine.chromium.launch.mockClear();
    await expect(
      renderPdf(HTML, pdfOptions({ header: 'yes' })),
    ).rejects.toThrow(/header/i);
    await expect(renderPdf(HTML, pdfOptions({ title: 42 }))).rejects.toThrow(
      /title/i,
    );
    expect(engine.chromium.launch).not.toHaveBeenCalled();
  });
});
