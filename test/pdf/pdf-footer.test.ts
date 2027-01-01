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
type FooterPdfOptions = PdfOptions & {
  footer?: string;
  paper?: PdfPaper;
};

const HTML =
  '<!doctype html>\n<html lang="en" dir="ltr"><head><title>PDF footer run</title></head><body><h1>Report</h1></body></html>';
const DE_HTML =
  '<!doctype html>\n<html lang="de" dir="ltr"><head><title>PDF footer run</title></head><body><h1>Bericht</h1></body></html>';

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

function templateSpan(content: string): string {
  return `<span style="width:100%;text-align:center;font-size:8px">${content}</span>`;
}

const EMPTY_TEMPLATE = templateSpan('');
const PAGE_NUMBER_TEMPLATE = templateSpan(
  '<span class="pageNumber"></span> / <span class="totalPages"></span>',
);

function flexFooterTemplate(escapedFooter: string): string {
  return (
    '<div style="width:100%;display:flex;align-items:baseline;' +
    'justify-content:space-between;gap:8px;font-size:8px">' +
    `<span style="min-width:0;overflow-wrap:anywhere">${escapedFooter}</span>` +
    '<span style="flex:none;white-space:nowrap">' +
    '<span class="pageNumber"></span> / <span class="totalPages"></span>' +
    '</span></div>'
  );
}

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

function hasLoneSurrogate(value: string): boolean {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = value.charCodeAt(index + 1);
      if (next < 0xdc00 || next > 0xdfff) return true;
      index += 1;
    } else if (code >= 0xdc00 && code <= 0xdfff) {
      return true;
    }
  }
  return false;
}

async function loadRenderPdf() {
  const module = await import('../../src/pdf.js');
  return module.renderPdf;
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
  const raw = asTemplate(template);
  let stripped = '';
  for (let index = 0; index < raw.length; index += 1) {
    if (raw[index] === '<') {
      const end = raw.indexOf('>', index + 1);
      if (end !== -1) {
        index = end;
        continue;
      }
    }
    stripped += raw[index];
  }
  return stripped
    .replaceAll(/&#x27;|&apos;/gi, '&#39;')
    .replaceAll(/&#x22;/gi, '&quot;')
    .trim();
}

async function renderWithFooter(options: unknown): Promise<unknown> {
  const renderPdf = await loadRenderPdf();
  return renderPdf(HTML, options as FooterPdfOptions).catch(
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

describe('PDF footer text API', () => {
  it('declares footer?: string while keeping landed paper and format options on PdfOptions', async () => {
    const source = await readFile(
      new URL('../../src/pdf.ts', import.meta.url),
      'utf8',
    );
    const optionsBlock =
      /export interface PdfOptions \{([\s\S]*?)\n\}/.exec(source)?.[1] ?? '';

    expect(optionsBlock).toMatch(/footer\?:\s*string/);
    expect(optionsBlock).toMatch(
      /paper\?:\s*\{\s*widthMm\s*:\s*number\s*;\s*heightMm\s*:\s*number\s*;?\s*\}/,
    );
    expect(optionsBlock).toMatch(
      /format\?:\s*['"]a4['"]\s*\|\s*['"]letter['"]/,
    );
  });
  it('keeps the package-root renderPdf export and footer validation parity', async () => {
    const { renderPdf } = await import('../../src/index.js');

    const pdf = await renderPdf(HTML, {
      footer: 'Root footer',
    } as FooterPdfOptions);
    expect(Buffer.from(pdf)).toEqual(PDF_BYTES);
    const options = printOptions();
    expect(options.displayHeaderFooter).toBe(true);
    expect(options.headerTemplate).toBe(EMPTY_TEMPLATE);
    expect(options.footerTemplate).toBe(templateSpan('Root footer'));

    engine.chromium.launch.mockClear();
    for (const value of [42, null, {}, [], true]) {
      await expect(
        renderPdf(HTML, { footer: value } as unknown as FooterPdfOptions),
      ).rejects.toThrow(/footer/i);
      await expect(
        renderPdf(HTML, { footer: value } as unknown as FooterPdfOptions),
      ).rejects.toThrow(/string/i);
    }
    expect(engine.chromium.launch).not.toHaveBeenCalled();
  });
  it('sanitizes ANSI/OSC, controls, bidi, whitespace and escapes markup and quotes', async () => {
    const renderPdf = await loadRenderPdf();
    const cases: Array<[string, string, string]> = [
      ['ANSI SGR', '\u001b[31mred\u001b[0m', 'red'],
      ['OSC title', '\u001b]0;osc-title\u0007Visible', 'Visible'],
      [
        'C0 and C1 CSI',
        '\u0000nul \u0085nel \u009b31mc1sgr\u009b0m',
        'nul nel c1sgr',
      ],
      ['CR stripped', 'a\rb', 'ab'],
      [
        'tabs, newlines, CRLF and repeated spaces',
        '  line1\nline2\r\nline3\t tab   spaces  ',
        'line1 line2 line3 tab spaces',
      ],
      ['bidi marks', '\u202eRTL\u2066iso\u2069 \u200eLRM', 'RTLiso LRM'],
      ['line and paragraph separators', 'sep\u2028para\u2029', 'sep para'],
      ['surrounding whitespace', '   trimmed footer   ', 'trimmed footer'],
    ];

    for (const [label, value, expected] of cases) {
      engine.page.pdf.mockClear();
      await renderPdf(HTML, { footer: value } as FooterPdfOptions);
      const raw = asTemplate(printOptions().footerTemplate);

      expect(templateText(raw), label).toBe(expected);
      expect(hasHostileControls(raw), label).toBe(false);
      expect(raw, label).not.toContain('\t');
      expect(raw, label).not.toMatch(
        /<(?:img|script|a|iframe|object|embed|svg)\b/i,
      );
      expect(raw, label).not.toMatch(/\sonerror\s*=/i);
    }

    engine.page.pdf.mockClear();
    await renderPdf(HTML, { footer: '<>&"\'' } as FooterPdfOptions);
    expect(templateText(printOptions().footerTemplate)).toBe(
      '&lt;&gt;&amp;&quot;&#39;',
    );
  });
  it('escapes hostile footer text literally without injected markup, placeholders or auto chrome', async () => {
    const renderPdf = await loadRenderPdf();
    const hostile =
      '</span><img src=x onerror="alert(1)">' +
      '<script>alert(2)</script>' +
      '<span class="pageNumber"></span>' +
      '<!--note-->' +
      ' ${page} {page} {pages} %p' +
      ' C:\\builds\\nightly\\run.pdf';

    await renderPdf(HTML, {
      footer: hostile,
      title: 'Leaked title',
    } as FooterPdfOptions);

    const options = printOptions();
    expect(options.displayHeaderFooter).toBe(true);
    expect(options.headerTemplate).toBe(EMPTY_TEMPLATE);
    const raw = asTemplate(options.footerTemplate);
    expect(raw).not.toMatch(/<(?:img|script|a|iframe|object|embed|svg)\b/i);
    expect(raw).not.toMatch(/<\/span><img/i);
    expect(raw).not.toContain('<!--');
    expect(raw).not.toMatch(/\sonerror\s*=/i);
    expect(raw).not.toMatch(/<span[^>]*class=["']pageNumber["']/i);
    expect(raw).not.toMatch(/<span[^>]*class=["']totalPages["']/i);
    expect(raw).not.toMatch(/class=["'](?:url|date|title)["']/i);
    expect(raw).not.toMatch(
      /about:blank|https?:\/\/|file:\/\/|\b\d{4}-\d{2}-\d{2}\b/i,
    );
    expect(raw).not.toContain('Leaked title');

    const text = templateText(raw);
    expect(text).toContain(
      '&lt;/span&gt;&lt;img src=x onerror=&quot;alert(1)&quot;&gt;',
    );
    expect(text).toContain('&lt;script&gt;alert(2)&lt;/script&gt;');
    expect(text).toContain(
      '&lt;span class=&quot;pageNumber&quot;&gt;&lt;/span&gt;',
    );
    expect(text).toContain('&lt;!--note--&gt;');
    expect(text).toContain('${page}');
    expect(text).toContain('{page}');
    expect(text).toContain('{pages}');
    expect(text).toContain('%p');
    expect(text).toContain('C:\\builds\\nightly\\run.pdf');
  });
  it('caps footer text at 200 code points with an ellipsis at Unicode boundaries', async () => {
    const renderPdf = await loadRenderPdf();
    const exactCases: Array<[string, string]> = [
      ['one ASCII code point', 'x'],
      ['200 ASCII code points', 'b'.repeat(200)],
      ['200 umlauts', 'ü'.repeat(200)],
      ['200 CJK code points', '漢'.repeat(200)],
      ['200 emoji code points', '😀'.repeat(200)],
    ];

    for (const [label, value] of exactCases) {
      engine.page.pdf.mockClear();
      await renderPdf(HTML, { footer: value } as FooterPdfOptions);
      const text = templateText(printOptions().footerTemplate);
      expect(text, label).toBe(value);
      expect(text, label).not.toContain('…');
      expect(hasLoneSurrogate(text), label).toBe(false);
      expect(text, label).not.toContain('\ufffd');
    }

    const truncatedCases: Array<[string, string, string, number | null]> = [
      ['ASCII tail', `${'a'.repeat(250)}TAIL`, `${'a'.repeat(200)}…`, 201],
      [
        'emoji at the cap boundary with tail',
        `${'😀'.repeat(205)}TAIL`,
        `${'😀'.repeat(200)}…`,
        201,
      ],
      [
        'markup escaping longer than 200 code points',
        '<'.repeat(250),
        `${'&lt;'.repeat(200)}…`,
        null,
      ],
    ];

    for (const [label, value, expected, renderedCodePoints] of truncatedCases) {
      engine.page.pdf.mockClear();
      await renderPdf(HTML, { footer: value } as FooterPdfOptions);
      const text = templateText(printOptions().footerTemplate);
      expect(text, label).toBe(expected);
      if (renderedCodePoints !== null) {
        expect(Array.from(text), label).toHaveLength(renderedCodePoints);
      }
      expect(text, label).not.toContain('TAIL');
      expect(text, label).not.toContain('\ufffd');
      expect(hasLoneSurrogate(text), label).toBe(false);
    }
  });
  it('renders the same literal footer text in English and German locales with no catalog key', async () => {
    const renderPdf = await loadRenderPdf();
    const footer = 'Prüfung <nightly> 😀';

    await renderPdf(HTML, { footer } as FooterPdfOptions);
    const english = asTemplate(printOptions(0).footerTemplate);
    await renderPdf(DE_HTML, { footer } as FooterPdfOptions);
    const german = asTemplate(printOptions(1).footerTemplate);

    expect(german).toBe(english);
    expect(templateText(german)).toBe('Prüfung &lt;nightly&gt; 😀');

    const { en, de } = await import('../../src/i18n/catalogs.js');
    for (const catalog of [en, de]) {
      expect(Object.keys(catalog).filter((key) => /pdf/i.test(key))).toEqual(
        [],
      );
      expect(
        Object.keys(catalog).filter((key) =>
          /pageNumber|totalPages|pdfFooter/i.test(key),
        ),
      ).toEqual([]);
    }
  });
  it('composes header, page numbers and footer per the decision table with exact templates', async () => {
    const renderPdf = await loadRenderPdf();
    const footer = 'Confidential <build>';
    const escapedFooter = 'Confidential &lt;build&gt;';
    const title = 'Header title';
    const headerSpan = templateSpan(title);

    const cases: Array<{
      header: boolean;
      pageNumbers: boolean;
      footer: string | undefined;
      headerTemplate?: string;
      footerTemplate?: string;
      display: boolean;
    }> = [
      { header: false, pageNumbers: false, footer: undefined, display: false },
      {
        header: true,
        pageNumbers: false,
        footer: undefined,
        display: true,
        headerTemplate: headerSpan,
        footerTemplate: EMPTY_TEMPLATE,
      },
      {
        header: false,
        pageNumbers: true,
        footer: undefined,
        display: true,
        headerTemplate: EMPTY_TEMPLATE,
        footerTemplate: PAGE_NUMBER_TEMPLATE,
      },
      {
        header: true,
        pageNumbers: true,
        footer: undefined,
        display: true,
        headerTemplate: headerSpan,
        footerTemplate: PAGE_NUMBER_TEMPLATE,
      },
      {
        header: false,
        pageNumbers: false,
        footer,
        display: true,
        headerTemplate: EMPTY_TEMPLATE,
        footerTemplate: templateSpan(escapedFooter),
      },
      {
        header: true,
        pageNumbers: false,
        footer,
        display: true,
        headerTemplate: headerSpan,
        footerTemplate: templateSpan(escapedFooter),
      },
      {
        header: false,
        pageNumbers: true,
        footer,
        display: true,
        headerTemplate: EMPTY_TEMPLATE,
        footerTemplate: flexFooterTemplate(escapedFooter),
      },
      {
        header: true,
        pageNumbers: true,
        footer,
        display: true,
        headerTemplate: headerSpan,
        footerTemplate: flexFooterTemplate(escapedFooter),
      },
    ];

    for (const entry of cases) {
      const label = `header ${entry.header} pages ${entry.pageNumbers} footer ${entry.footer ?? 'absent'}`;
      const raw: FooterPdfOptions = {
        header: entry.header,
        pageNumbers: entry.pageNumbers,
        title,
      };
      if (entry.footer !== undefined) raw.footer = entry.footer;
      engine.page.pdf.mockClear();
      const pdf = await renderPdf(HTML, raw);

      expect(Buffer.from(pdf), label).toEqual(PDF_BYTES);
      expect(engine.page.pdf, label).toHaveBeenCalledTimes(1);
      const options = printOptions();
      if (!entry.display) {
        expect(options, label).toEqual(DEFAULT_PRINT_OPTIONS);
        expect(Object.hasOwn(options, 'headerTemplate'), label).toBe(false);
        expect(Object.hasOwn(options, 'footerTemplate'), label).toBe(false);
        continue;
      }

      expect(options, label).toEqual({
        ...DEFAULT_PRINT_OPTIONS,
        displayHeaderFooter: true,
        headerTemplate: entry.headerTemplate,
        footerTemplate: entry.footerTemplate,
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
        'footer',
      ]) {
        expect(options, `${label} ${key}`).not.toHaveProperty(key);
      }
    }
  });
  it('treats sanitized-empty footer as off and falls back to existing templates with page numbers or header', async () => {
    const renderPdf = await loadRenderPdf();
    const title = 'Header title';

    const cases: Array<{
      label: string;
      options: FooterPdfOptions;
      expected: Record<string, unknown>;
    }> = [
      {
        label: 'empty footer with page numbers',
        options: { footer: '', pageNumbers: true },
        expected: {
          ...DEFAULT_PRINT_OPTIONS,
          displayHeaderFooter: true,
          headerTemplate: EMPTY_TEMPLATE,
          footerTemplate: PAGE_NUMBER_TEMPLATE,
        },
      },
      {
        label: 'whitespace footer with header and page numbers',
        options: {
          footer: '  \t\n ',
          pageNumbers: true,
          header: true,
          title,
        },
        expected: {
          ...DEFAULT_PRINT_OPTIONS,
          displayHeaderFooter: true,
          headerTemplate: templateSpan(title),
          footerTemplate: PAGE_NUMBER_TEMPLATE,
        },
      },
      {
        label: 'control and bidi-only footer with header',
        options: {
          footer: '\u0000\u202e\u2066',
          header: true,
          title,
        },
        expected: {
          ...DEFAULT_PRINT_OPTIONS,
          displayHeaderFooter: true,
          headerTemplate: templateSpan(title),
          footerTemplate: EMPTY_TEMPLATE,
        },
      },
    ];

    for (const entry of cases) {
      engine.page.pdf.mockClear();
      await renderPdf(HTML, entry.options);
      expect(printOptions(), entry.label).toEqual(entry.expected);
    }

    engine.page.pdf.mockClear();
    await renderPdf(HTML, {
      header: true,
      pageNumbers: true,
      title,
    } as FooterPdfOptions);
    const baseline = printOptions();
    engine.page.pdf.mockClear();
    await renderPdf(HTML, {
      header: true,
      pageNumbers: true,
      title,
      footer: '   \u0007 ',
    } as FooterPdfOptions);
    expect(printOptions()).toEqual(baseline);
  });
  it('keeps header empty-enablement distinct from sanitized-empty footer off', async () => {
    const renderPdf = await loadRenderPdf();

    await renderPdf(HTML, { header: true, title: '' } as FooterPdfOptions);
    const headerEmpty = printOptions(0);
    expect(headerEmpty.displayHeaderFooter).toBe(true);
    expect(headerEmpty.headerTemplate).toBe(EMPTY_TEMPLATE);
    expect(headerEmpty.footerTemplate).toBe(EMPTY_TEMPLATE);

    await renderPdf(HTML, { footer: '   ' } as FooterPdfOptions);
    const footerEmpty = printOptions(1);
    expect(footerEmpty).toEqual(DEFAULT_PRINT_OPTIONS);
    expect(footerEmpty.displayHeaderFooter).toBe(false);
    expect(Object.hasOwn(footerEmpty, 'headerTemplate')).toBe(false);
    expect(Object.hasOwn(footerEmpty, 'footerTemplate')).toBe(false);

    await renderPdf(HTML, { title: '' } as FooterPdfOptions);
    expect(printOptions(2)).toEqual(DEFAULT_PRINT_OPTIONS);
  });
  it('keeps default print options, deterministic fake-engine bytes and views unchanged for absent or sanitized-empty footer', async () => {
    const renderPdf = await loadRenderPdf();
    const cases: Array<[string, FooterPdfOptions | undefined]> = [
      ['no options', undefined],
      ['empty options', {}],
      [
        'footer undefined',
        { footer: undefined } as unknown as FooterPdfOptions,
      ],
      ['footer empty string', { footer: '' }],
      ['footer whitespace', { footer: ' \t\n\r  ' }],
      [
        'footer control-only',
        { footer: '\u0000\u0007\u001b[31m\u009b0m\u2028' },
      ],
      ['footer bidi-only', { footer: '\u202e\u2066\u2069\u200e\u061c' }],
    ];

    for (const [label, raw] of cases) {
      engine.page.pdf.mockClear();
      const pdf =
        raw === undefined ? await renderPdf(HTML) : await renderPdf(HTML, raw);

      expect(Buffer.from(pdf), label).toEqual(PDF_BYTES);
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
      expect(Object.hasOwn(options, 'footer'), label).toBe(false);
      expect(engine.page.setContent, label).toHaveBeenCalledWith(
        HTML,
        expect.objectContaining({ timeout: 300_000 }),
      );
    }

    engine.page.pdf.mockClear();
    await renderPdf(HTML, { format: 'letter', footer: '' } as FooterPdfOptions);
    expect(engine.page.pdf).toHaveBeenLastCalledWith(LETTER_PRINT_OPTIONS);

    engine.page.pdf.mockClear();
    await renderPdf(HTML, {
      paper: { widthMm: 100, heightMm: 150 },
      footer: '   ',
    } as FooterPdfOptions);
    expect(engine.page.pdf).toHaveBeenLastCalledWith(
      paperPrintOptions(100, 150),
    );
  });
  it('rejects non-string footer values before launching the engine even with chrome options off', async () => {
    const invalidFooter: Array<[string, unknown]> = [
      ['null', null],
      ['zero', 0],
      ['number', 1],
      ['true', true],
      ['false', false],
      ['object', {}],
      ['array', []],
      ['array string', ['footer']],
      ['NaN', Number.NaN],
      ['function', () => 'footer'],
    ];
    const bases: Array<[string, Record<string, unknown>]> = [
      ['no options', {}],
      ['header false', { header: false }],
      ['pageNumbers false', { pageNumbers: false }],
    ];

    for (const [name, value] of invalidFooter) {
      for (const [baseName, base] of bases) {
        const label = `${name} with ${baseName}`;
        const error = await renderWithFooter({ ...base, footer: value });

        expect(error, label).toBeInstanceOf(Error);
        const message = (error as Error).message;
        expect(message, label).toBe('Invalid footer: use a string.');
        expect(message, label).toMatch(/footer/i);
        expect(message, label).toMatch(/string/i);
        expect(engine.chromium.launch, label).not.toHaveBeenCalled();
        expect(engine.browser.newPage, label).not.toHaveBeenCalled();
        expect(engine.page.pdf, label).not.toHaveBeenCalled();
      }
    }
  });
  it('composes footer with A4, Letter, timeout and landed custom paper while preserving paper validation and conflict', async () => {
    const renderPdf = await loadRenderPdf();

    await renderPdf(HTML, { footer: 'A4 footer' } as FooterPdfOptions);
    expect(printOptions()).toEqual({
      ...DEFAULT_PRINT_OPTIONS,
      displayHeaderFooter: true,
      headerTemplate: EMPTY_TEMPLATE,
      footerTemplate: templateSpan('A4 footer'),
    });

    engine.page.pdf.mockClear();
    engine.page.setContent.mockClear();
    await renderPdf(HTML, {
      format: 'letter',
      timeoutMs: 120_000,
      footer: 'Letter footer',
    } as FooterPdfOptions);
    expect(engine.page.setContent).toHaveBeenCalledWith(
      HTML,
      expect.objectContaining({ timeout: 120_000 }),
    );
    expect(printOptions()).toEqual({
      ...LETTER_PRINT_OPTIONS,
      displayHeaderFooter: true,
      headerTemplate: EMPTY_TEMPLATE,
      footerTemplate: templateSpan('Letter footer'),
    });

    const paper = { widthMm: 100, heightMm: 150 };
    engine.page.pdf.mockClear();
    await renderPdf(HTML, {
      paper,
      footer: 'Paper footer',
      header: true,
      pageNumbers: true,
      title: 'Paper <Title>',
      timeoutMs: 120_000,
    } as FooterPdfOptions);
    expect(engine.page.setContent).toHaveBeenCalledWith(
      HTML,
      expect.objectContaining({ timeout: 120_000 }),
    );
    const composed = printOptions();
    expect(composed).toEqual({
      ...paperPrintOptions(100, 150),
      displayHeaderFooter: true,
      headerTemplate: templateSpan('Paper &lt;Title&gt;'),
      footerTemplate: flexFooterTemplate('Paper footer'),
    });
    expect(composed).not.toHaveProperty('format');
    expect(composed).not.toHaveProperty('margin');

    engine.page.pdf.mockClear();
    await renderPdf(HTML, {
      paper: { widthMm: 30, heightMm: 150 },
      footer: 'Narrow footer',
    } as FooterPdfOptions);
    expect(printOptions()).toEqual({
      ...paperPrintOptions(30, 150),
      displayHeaderFooter: true,
      headerTemplate: EMPTY_TEMPLATE,
      footerTemplate: templateSpan('Narrow footer'),
    });

    engine.chromium.launch.mockClear();
    const conflict = await renderWithFooter({
      format: 'a4',
      paper,
      footer: 'x',
    });
    expect(conflict).toBeInstanceOf(Error);
    expect((conflict as Error).message).toBe(
      'Invalid paper: cannot combine with format; use one.',
    );
    const invalidPaper = await renderWithFooter({
      paper: { widthMm: 29.99, heightMm: 150 },
      footer: 'x',
    });
    expect(invalidPaper).toBeInstanceOf(Error);
    expect((invalidPaper as Error).message).toBe(
      'Invalid paper: use widthMm and heightMm as numbers from 30 to 5000 mm with up to 2 decimals.',
    );
    expect(engine.chromium.launch).not.toHaveBeenCalled();
  });
  it('keeps S18 header and page-number outputs unchanged without footer text', async () => {
    const renderPdf = await loadRenderPdf();

    await renderPdf(HTML, { header: true } as FooterPdfOptions);
    expect(printOptions(0)).toEqual({
      ...DEFAULT_PRINT_OPTIONS,
      displayHeaderFooter: true,
      headerTemplate: templateSpan('Tolkira report'),
      footerTemplate: EMPTY_TEMPLATE,
    });

    await renderPdf(HTML, { pageNumbers: true } as FooterPdfOptions);
    expect(printOptions(1)).toEqual({
      ...DEFAULT_PRINT_OPTIONS,
      displayHeaderFooter: true,
      headerTemplate: EMPTY_TEMPLATE,
      footerTemplate: PAGE_NUMBER_TEMPLATE,
    });

    await renderPdf(HTML, {
      header: true,
      pageNumbers: true,
      title: 'Nightly <Checkout>',
    } as FooterPdfOptions);
    expect(printOptions(2)).toEqual({
      ...DEFAULT_PRINT_OPTIONS,
      displayHeaderFooter: true,
      headerTemplate: templateSpan('Nightly &lt;Checkout&gt;'),
      footerTemplate: PAGE_NUMBER_TEMPLATE,
    });
  });
});
