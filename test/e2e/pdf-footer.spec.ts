import { expect, test } from '@playwright/test';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderPdf } from '../../src/pdf.js';
import { messagesFixture } from '../helpers/fixtures.js';
import {
  readPdf,
  removeReport,
  writePdf,
  type PdfFile,
  type PdfInfo,
} from './helpers.js';

// UXR decision (recorded in design D3 and red-run.md): the combined footer
// flex row is inset 12 mm left/right (`box-sizing:border-box;padding:0 12mm`)
// so footer text and page numbers stay inside the print margins; footer text
// stays left and page numbers unbroken right. Chromium renders footer templates
// at the paper width, so very long or wide text and landed narrow custom paper
// (30 mm) may wrap upward into page content or clip/overflow (page numbers
// never wrap). This is an accepted limit, not an overlap-free or
// full-visibility claim; e2e checks text/page presence and page numbers, not
// raw hashes or pixel geometry.
const PAGE_INSET = (12 / 25.4) * 72;
const germanInput = fileURLToPath(
  new URL('../fixtures/i18n/german-testdata.json', import.meta.url),
);
const fixture = messagesFixture('screenshot.ndjson');
const presentation = messagesFixture('attachments-presentation.ndjson');

const TWO_PAGE_HTML =
  '<!doctype html>\n<html lang="en" dir="ltr"><head><meta charset="utf-8"><title>Footer smoke</title></head><body><main><h1>Inhalt</h1><p>Seite eins</p><div style="page-break-before: always">Seite zwei</div></main></body></html>';

function mmToPt(mm: number): number {
  return (mm * 72) / 25.4;
}

function expectPdfHeader(bytes: Uint8Array): void {
  expect(Buffer.from(bytes.subarray(0, 4)).toString('latin1')).toBe('%PDF');
}

function compact(value: string): string {
  // Linux Chromium PDF text extraction emits ToUnicode ligatures (for example ﬁ).
  return value.normalize('NFKC').replaceAll(/\s+/g, '');
}

function pageTexts(info: PdfInfo): string[] {
  const pages = info.text.split('\n');
  if (pages.at(-1) === '') pages.pop();
  return pages;
}

function occurrences(haystack: string, needle: string): number {
  return haystack.split(needle).length - 1;
}

function expectPageNumberFooter(info: PdfInfo): void {
  const pages = pageTexts(info);
  expect(pages).toHaveLength(info.pages);
  for (let page = 1; page <= info.pages; page += 1) {
    const text = compact(pages[page - 1] ?? '');
    expect(text, `page ${page} of ${info.pages}`).toContain(
      `${page}/${info.pages}`,
    );
  }
  expect(info.text).not.toMatch(/Page\d+of\d+/i);
  expect(info.text).not.toContain('about:blank');
}

function expectNoBrowserChrome(
  text: string,
  file?: PdfFile,
  reportText = '',
): void {
  expect(text).not.toContain('about:blank');
  expect(text).not.toMatch(/Page\d+of\d+/i);
  expect(text).not.toMatch(/https?:\/\/|file:\/\//i);
  // Report fixtures carry their own run dates; the footer must add no date.
  for (const match of text.matchAll(/\b\d{1,2}[./]\d{1,2}[./]\d{2,4}\b/g)) {
    expect(reportText).toContain(match[0]);
  }
  if (file) {
    expect(text).not.toContain(file.dir);
    expect(text).not.toContain(path.basename(file.dir));
  }
}

function expectHeaderOnEveryPage(info: PdfInfo, title: string): void {
  const pages = pageTexts(info);
  expect(pages).toHaveLength(info.pages);
  const expected = compact(title);
  for (let page = 1; page <= info.pages; page += 1) {
    expect(compact(pages[page - 1] ?? ''), `page ${page} header`).toContain(
      expected,
    );
  }
}

function expectFooterOnEveryPage(
  info: PdfInfo,
  footer: string,
  pageNumbers: boolean,
): void {
  const pages = pageTexts(info);
  expect(pages).toHaveLength(info.pages);
  const expected = compact(footer);
  for (let page = 1; page <= info.pages; page += 1) {
    const text = compact(pages[page - 1] ?? '');
    expect(text, `page ${page} footer occurrence`).toContain(expected);
    expect(occurrences(text, expected), `page ${page} footer once`).toBe(1);
    if (pageNumbers) {
      expect(text, `page ${page} page number`).toContain(
        `${page}/${info.pages}`,
      );
    }
    expect(text, `page ${page} no browser page label`).not.toMatch(
      /Page\d+of\d+/i,
    );
  }
}

test.describe('CLI Chromium PDF footer text', () => {
  test('prints footer text alone on every page without page numbers or browser chrome', async ({
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'the PDF engine is Chromium');
    test.setTimeout(180_000);

    let file: PdfFile | undefined;
    let defaultFile: PdfFile | undefined;
    try {
      defaultFile = await writePdf([germanInput, fixture], {
        title: 'Footer alone',
        locale: 'de',
        prefix: 'tolkira-pdf-footer-alone-default-',
      });
      const defaultInfo = readPdf(await readFile(defaultFile.pdf));
      file = await writePdf([germanInput, fixture], {
        title: 'Footer alone',
        locale: 'de',
        withReport: true,
        prefix: 'tolkira-pdf-footer-alone-',
        footer: 'Confidential nightly build',
      });

      expect(file.report).toBeDefined();
      await expect(readFile(file.report as string, 'utf8')).resolves.toContain(
        '<html',
      );
      const bytes = await readFile(file.pdf);
      expectPdfHeader(bytes);
      const info = readPdf(bytes);
      expect(info.pages, 'footer-alone pages').toBeGreaterThanOrEqual(1);
      expect(info.pages, 'footer-alone page count').toBe(defaultInfo.pages);
      expectFooterOnEveryPage(info, 'Confidential nightly build', false);
      const footer = compact('Confidential nightly build');
      const pages = pageTexts(info);
      const defaultPages = pageTexts(defaultInfo);
      for (let page = 1; page <= info.pages; page += 1) {
        const compactPage = compact(pages[page - 1] ?? '');
        expect(compactPage, `page ${page} no page number`).not.toContain(
          `${page}/${info.pages}`,
        );
        // Only the footer text is added on top of the default report text.
        expect(
          compactPage.replace(footer, ''),
          `page ${page} adds only footer text`,
        ).toBe(compact(defaultPages[page - 1] ?? ''));
      }
      expectNoBrowserChrome(info.text, file, defaultInfo.text);
      expect((await readdir(file.dir)).sort()).toEqual([
        'report.html',
        'run.pdf',
      ]);
    } finally {
      if (file) await removeReport(file.dir);
      if (defaultFile) await removeReport(defaultFile.dir);
    }
  });

  test('keeps page numbers alone at the existing N/M footer', async ({
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'the PDF engine is Chromium');
    test.setTimeout(180_000);

    let file: PdfFile | undefined;
    try {
      file = await writePdf([germanInput, presentation], {
        title: 'Pages only',
        locale: 'de',
        withReport: true,
        prefix: 'tolkira-pdf-footer-pages-',
        pageNumbers: true,
      });

      const bytes = await readFile(file.pdf);
      expectPdfHeader(bytes);
      const info = readPdf(bytes);
      expect(info.pages, 'page-number pages').toBeGreaterThanOrEqual(2);
      expectPageNumberFooter(info);
    } finally {
      if (file) await removeReport(file.dir);
    }
  });

  test('composes footer text with page numbers on every page once per page', async ({
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'the PDF engine is Chromium');
    test.setTimeout(180_000);

    let file: PdfFile | undefined;
    try {
      file = await writePdf([germanInput, presentation], {
        title: 'Both footer parts',
        locale: 'de',
        withReport: true,
        prefix: 'tolkira-pdf-footer-both-',
        footer: 'Confidential nightly build',
        pageNumbers: true,
      });

      const bytes = await readFile(file.pdf);
      expectPdfHeader(bytes);
      const info = readPdf(bytes);
      expect(info.pages, 'composed pages').toBeGreaterThanOrEqual(2);
      expectFooterOnEveryPage(info, 'Confidential nightly build', true);
      expect(info.text).not.toContain('about:blank');
    } finally {
      if (file) await removeReport(file.dir);
    }
  });

  test('treats empty and whitespace footer values as off and matches the default smoke', async ({
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'the PDF engine is Chromium');
    test.setTimeout(180_000);

    let defaultFile: PdfFile | undefined;
    let emptyFile: PdfFile | undefined;
    let whitespaceFile: PdfFile | undefined;
    try {
      defaultFile = await writePdf([germanInput], {
        title: 'Empty footer',
        locale: 'de',
        prefix: 'tolkira-pdf-footer-default-',
      });
      const defaultInfo = readPdf(await readFile(defaultFile.pdf));
      expectPdfHeader(await readFile(defaultFile.pdf));

      for (const [name, footer] of [
        ['empty', ''],
        ['whitespace', '   \t\n'],
      ] as const) {
        const file = await writePdf([germanInput], {
          title: 'Empty footer',
          locale: 'de',
          prefix: `tolkira-pdf-footer-${name}-`,
          footer,
        });
        if (name === 'empty') emptyFile = file;
        else whitespaceFile = file;

        expect(file.report).toBeUndefined();
        const bytes = await readFile(file.pdf);
        expectPdfHeader(bytes);
        const info = readPdf(bytes);
        expect(info.pages, `${name} pages`).toBe(defaultInfo.pages);
        expect(
          Math.abs(info.width - defaultInfo.width),
          `${name} width`,
        ).toBeLessThan(1);
        expect(
          Math.abs(info.height - defaultInfo.height),
          `${name} height`,
        ).toBeLessThan(1);
        expect(info.images, `${name} images`).toBe(defaultInfo.images);
        expect(compact(info.text), `${name} text`).toBe(
          compact(defaultInfo.text),
        );
        expect(info.text, `${name} no footer page numbers`).not.toMatch(
          /Page\d+of\d+/i,
        );
        expect(info.text, `${name} no about:blank`).not.toContain(
          'about:blank',
        );
        for (let page = 1; page <= info.pages; page += 1) {
          expect(
            compact(info.text),
            `${name} page ${page} no page number`,
          ).not.toContain(`${page}/${info.pages}`);
        }
      }
    } finally {
      if (defaultFile) await removeReport(defaultFile.dir);
      if (emptyFile) await removeReport(emptyFile.dir);
      if (whitespaceFile) await removeReport(whitespaceFile.dir);
    }
  });

  test('keeps page numbers on every page for realistic long footer text', async ({
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'the PDF engine is Chromium');
    test.setTimeout(180_000);

    const longFooter =
      'Confidential nightly build for the checkout acceptance suite - ' +
      'branch feature/pdf-footer-text - environment staging - ' +
      'do not distribute externally - generated for PDF delivery verification';
    let file: PdfFile | undefined;
    try {
      file = await writePdf([germanInput, fixture], {
        title: 'Long footer',
        locale: 'de',
        withReport: true,
        prefix: 'tolkira-pdf-footer-long-',
        footer: longFooter,
        pageNumbers: true,
      });

      const bytes = await readFile(file.pdf);
      expectPdfHeader(bytes);
      const info = readPdf(bytes);
      expect(info.pages, 'long-footer pages').toBeGreaterThanOrEqual(1);
      const pages = pageTexts(info);
      expect(pages).toHaveLength(info.pages);
      for (let page = 1; page <= info.pages; page += 1) {
        const text = compact(pages[page - 1] ?? '');
        expect(text, `page ${page} page number`).toContain(
          `${page}/${info.pages}`,
        );
        expect(text, `page ${page} long footer start`).toContain(
          'Confidentialnightlybuild',
        );
        expect(text, `page ${page} no browser page label`).not.toMatch(
          /Page\d+of\d+/i,
        );
      }
      expect(info.text).not.toContain('about:blank');
    } finally {
      if (file) await removeReport(file.dir);
    }
  });

  test('keeps 30x150 custom paper geometry and 12 mm insets with footer text and page numbers enabled', async ({
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'the PDF engine is Chromium');
    test.setTimeout(180_000);

    let file: PdfFile | undefined;
    try {
      file = await writePdf([germanInput], {
        title: 'Narrow footer',
        locale: 'de',
        withReport: true,
        prefix: 'tolkira-pdf-footer-narrow-',
        paper: '30x150',
        footer: 'Confidential',
        pageNumbers: true,
      });

      expect(file.report).toBeDefined();
      const bytes = await readFile(file.pdf);
      expectPdfHeader(bytes);
      const info = readPdf(bytes);
      expect(info.pages, 'narrow pages').toBeGreaterThanOrEqual(1);
      const expectedWidth = mmToPt(30);
      const expectedHeight = mmToPt(150);
      expect(info.width, '30 mm width').toBeGreaterThan(expectedWidth - 2);
      expect(info.width, '30 mm width').toBeLessThan(expectedWidth + 2);
      expect(info.height, '150 mm height').toBeGreaterThan(expectedHeight - 2);
      expect(info.height, '150 mm height').toBeLessThan(expectedHeight + 2);
      for (const [side, inset] of Object.entries(info.insets)) {
        expect(inset, `${side} 12 mm inset`).toBeGreaterThan(PAGE_INSET - 2);
        expect(inset, `${side} 12 mm inset`).toBeLessThan(PAGE_INSET + 2);
      }
      expect(info.text).not.toContain('about:blank');
      expect(info.text).not.toContain(file.dir);
      expect(info.text).not.toMatch(/Page\d+of\d+/i);
      expect((await readdir(file.dir)).sort()).toEqual([
        'report.html',
        'run.pdf',
      ]);
    } finally {
      if (file) await removeReport(file.dir);
    }
  });
});

test.describe('API Chromium PDF footer text', () => {
  test('keeps a hostile API footer inert as literal escaped text once per page', async ({
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'the PDF engine is Chromium');
    test.setTimeout(120_000);

    const hostileFooter =
      'Confidential <span>Nightly</span><img src=x onerror=alert(1)>';
    const bytes = await renderPdf(TWO_PAGE_HTML, {
      footer: hostileFooter,
      timeoutMs: 120_000,
    });

    expectPdfHeader(bytes);
    const info = readPdf(bytes);
    expect(info.pages, 'two plain HTML pages').toBeGreaterThanOrEqual(2);
    expect(info.width, 'A4 width').toBeGreaterThan(590);
    expect(info.width, 'A4 width').toBeLessThan(600);
    expect(info.height, 'A4 height').toBeGreaterThan(838);
    expect(info.height, 'A4 height').toBeLessThan(846);
    const expected =
      'Confidential<span>Nightly</span><imgsrc=xonerror=alert(1)>';
    const pages = pageTexts(info);
    expect(pages).toHaveLength(info.pages);
    for (let page = 1; page <= info.pages; page += 1) {
      const text = compact(pages[page - 1] ?? '');
      expect(text, `page ${page} hostile footer`).toContain(expected);
      expect(occurrences(text, expected), `page ${page} footer once`).toBe(1);
    }
    expect(info.text).not.toContain('file://');
    expect(info.text).not.toContain('about:blank');
    expect(info.text).not.toMatch(/\b\d{1,2}[./]\d{1,2}[./]\d{2,4}\b/);
    expect(info.text).not.toMatch(/Page\d+of\d+/i);
  });

  test('prints non-ASCII footer text literally on every page', async ({
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'the PDF engine is Chromium');
    test.setTimeout(120_000);

    const bytes = await renderPdf(TWO_PAGE_HTML, {
      footer: 'Überprüfung 😀',
      timeoutMs: 120_000,
    });

    expectPdfHeader(bytes);
    const info = readPdf(bytes);
    expect(info.pages, 'two plain HTML pages').toBeGreaterThanOrEqual(2);
    expectFooterOnEveryPage(info, 'Überprüfung 😀', false);
    expect(info.text).not.toContain('about:blank');
  });

  test('matches the CLI header, footer and page-number output for the same HTML on Letter and custom paper', async ({
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'the PDF engine is Chromium');
    test.setTimeout(180_000);

    const footer = 'Confidential nightly build';
    const title = 'Footer parity <PDF>';
    const cases: Array<{
      name: string;
      cli: { format?: 'letter'; paper?: string };
      api: {
        format?: 'letter';
        paper?: { widthMm: number; heightMm: number };
      };
      width: [number, number];
      height: [number, number];
    }> = [
      {
        name: 'Letter',
        cli: { format: 'letter' },
        api: { format: 'letter' },
        width: [606, 618],
        height: [786, 798],
      },
      {
        name: '100x150',
        cli: { paper: '100x150' },
        api: { paper: { widthMm: 100, heightMm: 150 } },
        width: [mmToPt(100) - 2, mmToPt(100) + 2],
        height: [mmToPt(150) - 2, mmToPt(150) + 2],
      },
    ];

    for (const entry of cases) {
      let file: PdfFile | undefined;
      try {
        file = await writePdf([germanInput, presentation], {
          title,
          locale: 'de',
          withReport: true,
          prefix: `tolkira-pdf-footer-parity-${entry.name.toLowerCase()}-`,
          ...entry.cli,
          header: true,
          footer,
          pageNumbers: true,
        });
        expect(file.report).toBeDefined();

        const cliBytes = await readFile(file.pdf);
        expectPdfHeader(cliBytes);
        const cliInfo = readPdf(cliBytes);
        expect(cliInfo.pages, `${entry.name} pages`).toBeGreaterThanOrEqual(2);
        expect(cliInfo.width, `${entry.name} width`).toBeGreaterThan(
          entry.width[0],
        );
        expect(cliInfo.width, `${entry.name} width`).toBeLessThan(
          entry.width[1],
        );
        expect(cliInfo.height, `${entry.name} height`).toBeGreaterThan(
          entry.height[0],
        );
        expect(cliInfo.height, `${entry.name} height`).toBeLessThan(
          entry.height[1],
        );
        expectHeaderOnEveryPage(cliInfo, title);
        expectFooterOnEveryPage(cliInfo, footer, true);

        const reportHtml = await readFile(file.report as string, 'utf8');
        const apiBytes = await renderPdf(reportHtml, {
          ...entry.api,
          header: true,
          footer,
          pageNumbers: true,
          title,
          timeoutMs: 120_000,
        });
        expectPdfHeader(apiBytes);
        const apiInfo = readPdf(apiBytes);
        expect(apiInfo.pages, `${entry.name} API page count parity`).toBe(
          cliInfo.pages,
        );
        expect(
          Math.abs(apiInfo.width - cliInfo.width),
          `${entry.name} API width parity`,
        ).toBeLessThan(1);
        expect(
          Math.abs(apiInfo.height - cliInfo.height),
          `${entry.name} API height parity`,
        ).toBeLessThan(1);
        expect(apiInfo.images, `${entry.name} API image parity`).toBe(
          cliInfo.images,
        );
        expectHeaderOnEveryPage(apiInfo, title);
        expectFooterOnEveryPage(apiInfo, footer, true);
        expect((await readdir(file.dir)).sort()).toEqual([
          'report.html',
          'run.pdf',
        ]);
      } finally {
        if (file) await removeReport(file.dir);
      }
    }
  });
});
