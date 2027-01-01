import { expect, test } from '@playwright/test';
import { createServer } from 'node:http';
import { readFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { renderPdf, type PdfOptions } from '../../src/pdf.js';
import { messagesFixture } from '../helpers/fixtures.js';
import {
  readPdf,
  removeReport,
  writePdf,
  type PdfFile,
  type PdfInfo,
} from './helpers.js';

type TaggedPdfOptions = PdfOptions & { tagged?: boolean };

// 12 mm in PDF points.
const PAGE_INSET = (12 / 25.4) * 72;
const germanInput = fileURLToPath(
  new URL('../fixtures/i18n/german-testdata.json', import.meta.url),
);
const presentation = messagesFixture('attachments-presentation.ndjson');

function mmToPt(mm: number): number {
  return (mm * 72) / 25.4;
}

function markerCounts(bytes: Uint8Array): Record<string, number> {
  const latin = Buffer.from(bytes).toString('latin1');
  return {
    structTreeRoot: (latin.match(/\/StructTreeRoot\b/g) ?? []).length,
    markInfo: (latin.match(/\/MarkInfo\b/g) ?? []).length,
    markedTrue: (latin.match(/\/Marked\s+true\b/g) ?? []).length,
    structParents: (latin.match(/\/StructParents\b/g) ?? []).length,
    parentTree: (latin.match(/\/ParentTree\b/g) ?? []).length,
    structElem: (latin.match(/\/StructElem\b/g) ?? []).length,
  };
}

function expectTaggedMarkers(bytes: Uint8Array, label: string): void {
  const markers = markerCounts(bytes);
  for (const [key, count] of Object.entries(markers)) {
    expect(count, `${label} /${key}`).toBeGreaterThan(0);
  }
}

function expectUntaggedMarkers(bytes: Uint8Array, label: string): void {
  const markers = markerCounts(bytes);
  for (const [key, count] of Object.entries(markers)) {
    expect(count, `${label} /${key}`).toBe(0);
  }
}

function expectPdfHeader(bytes: Uint8Array): void {
  expect(Buffer.from(bytes.subarray(0, 4)).toString('latin1')).toBe('%PDF');
}

function normalizeText(text: string): string {
  return text.replaceAll(/\s+/g, ' ').trim();
}

function compact(value: string): string {
  return value.normalize('NFKC').replaceAll(/\s+/g, '');
}

function pageTexts(info: PdfInfo): string[] {
  const pages = info.text.split('\n');
  if (pages.at(-1) === '') pages.pop();
  return pages;
}

function expectShapeParity(left: PdfInfo, right: PdfInfo, label: string): void {
  expect(right.pages, `${label} pages`).toBe(left.pages);
  expect(right.images, `${label} images`).toBe(left.images);
  expect(
    Math.abs(right.width - left.width),
    `${label} MediaBox width`,
  ).toBeLessThan(0.5);
  expect(
    Math.abs(right.height - left.height),
    `${label} MediaBox height`,
  ).toBeLessThan(0.5);
  for (const side of ['left', 'right', 'top', 'bottom'] as const) {
    expect(
      Math.abs(right.insets[side] - left.insets[side]),
      `${label} ${side} inset`,
    ).toBeLessThan(1);
  }
  expect(normalizeText(right.text), `${label} text`).toBe(
    normalizeText(left.text),
  );
}

function expectHeaderOnEveryPage(info: PdfInfo, title: string): void {
  const pages = pageTexts(info);
  expect(pages, 'page texts').toHaveLength(info.pages);
  for (let page = 1; page <= info.pages; page += 1) {
    expect(compact(pages[page - 1] ?? ''), `page ${page} header`).toContain(
      compact(title),
    );
  }
}

function expectFooterOnEveryPage(
  info: PdfInfo,
  footer: string,
  pageNumbers: boolean,
): void {
  const pages = pageTexts(info);
  expect(pages, 'page texts').toHaveLength(info.pages);
  for (let page = 1; page <= info.pages; page += 1) {
    const text = compact(pages[page - 1] ?? '');
    expect(text, `page ${page} footer`).toContain(compact(footer));
    if (pageNumbers) {
      expect(text, `page ${page} page number`).toContain(
        `${page}/${info.pages}`,
      );
    }
    expect(text, `page ${page} browser footer`).not.toMatch(/Page\d+of\d+/i);
  }
}

test.describe('CLI Chromium tagged PDF', () => {
  test('writes tagged structure with page/MediaBox/text/image parity and leaves default output marker-free', async ({
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'the PDF engine is Chromium');
    test.setTimeout(180_000);

    let plainFile: PdfFile | undefined;
    let taggedFile: PdfFile | undefined;
    try {
      plainFile = await writePdf([germanInput, presentation], {
        title: 'Tagged PDF parity',
        locale: 'de',
        withReport: true,
        prefix: 'tolkira-pdf-tagged-plain-',
      });
      taggedFile = await writePdf([germanInput, presentation], {
        title: 'Tagged PDF parity',
        locale: 'de',
        withReport: true,
        prefix: 'tolkira-pdf-tagged-on-',
        tagged: true,
      });

      expect(plainFile.report).toBeDefined();
      expect(taggedFile.report).toBeDefined();
      const plainReport = await readFile(plainFile.report as string);
      const taggedReport = await readFile(taggedFile.report as string);
      expect(taggedReport.equals(plainReport), 'report HTML unchanged').toBe(
        true,
      );

      const plainBytes = await readFile(plainFile.pdf);
      const taggedBytes = await readFile(taggedFile.pdf);
      expectPdfHeader(plainBytes);
      expectPdfHeader(taggedBytes);
      expectUntaggedMarkers(plainBytes, 'default');
      expectTaggedMarkers(taggedBytes, 'tagged');

      const plainInfo = readPdf(plainBytes);
      const taggedInfo = readPdf(taggedBytes);
      expect(taggedInfo.images, 'embedded images').toBeGreaterThan(0);
      expect(plainInfo.pages, 'complete archive pages').toBeGreaterThanOrEqual(
        3,
      );
      expectShapeParity(plainInfo, taggedInfo, 'tagged parity');
      expect(normalizeText(taggedInfo.text)).toContain('Fehlgeschlagen');
      expect((await readdir(taggedFile.dir)).sort()).toEqual([
        'report.html',
        'run.pdf',
      ]);
    } finally {
      if (plainFile) await removeReport(plainFile.dir);
      if (taggedFile) await removeReport(taggedFile.dir);
    }
  });

  test('matches tagged CLI and API output on the same HTML and engine', async ({
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'the PDF engine is Chromium');
    test.setTimeout(180_000);

    let file: PdfFile | undefined;
    try {
      file = await writePdf([germanInput, presentation], {
        title: 'Tagged API parity',
        locale: 'de',
        withReport: true,
        prefix: 'tolkira-pdf-tagged-api-',
        tagged: true,
      });
      const cliBytes = await readFile(file.pdf);
      expectPdfHeader(cliBytes);
      expectTaggedMarkers(cliBytes, 'cli tagged');
      const cliInfo = readPdf(cliBytes);

      const reportHtml = await readFile(file.report as string, 'utf8');
      const apiOptions: TaggedPdfOptions = {
        tagged: true,
        timeoutMs: 120_000,
      };
      const apiBytes = await renderPdf(reportHtml, apiOptions);
      expectPdfHeader(apiBytes);
      expectTaggedMarkers(apiBytes, 'api tagged');
      const apiInfo = readPdf(apiBytes);
      expectShapeParity(cliInfo, apiInfo, 'CLI/API tagged parity');
      expect(apiInfo.images, 'API embedded images').toBeGreaterThan(0);
    } finally {
      if (file) await removeReport(file.dir);
    }
  });

  test('composes tagged output with header, page numbers, footer text, Letter and custom paper', async ({
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'the PDF engine is Chromium');
    test.setTimeout(240_000);

    const footer = 'Confidential nightly build';
    const title = 'Tagged letter <PDF>';
    let file: PdfFile | undefined;
    try {
      file = await writePdf([germanInput, presentation], {
        title,
        locale: 'de',
        withReport: true,
        prefix: 'tolkira-pdf-tagged-letter-',
        format: 'letter',
        header: true,
        pageNumbers: true,
        footer,
        tagged: true,
      });

      const cliBytes = await readFile(file.pdf);
      expectPdfHeader(cliBytes);
      expectTaggedMarkers(cliBytes, 'letter tagged');
      const cliInfo = readPdf(cliBytes);
      expect(cliInfo.pages, 'Letter tagged pages').toBeGreaterThanOrEqual(2);
      expect(cliInfo.width, 'Letter width').toBeGreaterThan(606);
      expect(cliInfo.width, 'Letter width').toBeLessThan(618);
      expect(cliInfo.height, 'Letter height').toBeGreaterThan(786);
      expect(cliInfo.height, 'Letter height').toBeLessThan(798);
      for (const [side, inset] of Object.entries(cliInfo.insets)) {
        expect(inset, `${side} 12 mm inset`).toBeGreaterThan(PAGE_INSET - 2);
        expect(inset, `${side} 12 mm inset`).toBeLessThan(PAGE_INSET + 2);
      }
      expectHeaderOnEveryPage(cliInfo, title);
      expectFooterOnEveryPage(cliInfo, footer, true);
      expect(cliInfo.text).not.toContain('about:blank');
      expect((await readdir(file.dir)).sort()).toEqual([
        'report.html',
        'run.pdf',
      ]);

      const reportHtml = await readFile(file.report as string, 'utf8');
      const paperOptions: TaggedPdfOptions = {
        tagged: true,
        paper: { widthMm: 100, heightMm: 150 },
        header: true,
        pageNumbers: true,
        footer,
        title,
        timeoutMs: 120_000,
      };
      const paperBytes = await renderPdf(reportHtml, paperOptions);
      expectPdfHeader(paperBytes);
      expectTaggedMarkers(paperBytes, 'paper tagged');
      const paperInfo = readPdf(paperBytes);
      expect(
        paperInfo.pages,
        'custom paper tagged pages',
      ).toBeGreaterThanOrEqual(2);
      expect(paperInfo.width, '100 mm width').toBeGreaterThan(mmToPt(100) - 2);
      expect(paperInfo.width, '100 mm width').toBeLessThan(mmToPt(100) + 2);
      expect(paperInfo.height, '150 mm height').toBeGreaterThan(
        mmToPt(150) - 2,
      );
      expect(paperInfo.height, '150 mm height').toBeLessThan(mmToPt(150) + 2);
      for (const [side, inset] of Object.entries(paperInfo.insets)) {
        expect(inset, `${side} 12 mm inset`).toBeGreaterThan(PAGE_INSET - 2);
        expect(inset, `${side} 12 mm inset`).toBeLessThan(PAGE_INSET + 2);
      }
      expect(paperInfo.images, 'custom paper images').toBeGreaterThan(0);
      expectHeaderOnEveryPage(paperInfo, title);
      expectFooterOnEveryPage(paperInfo, footer, true);
      expect(paperInfo.text).not.toContain('about:blank');
    } finally {
      if (file) await removeReport(file.dir);
    }
  });

  test('composes tagged output with the opt-in OS sandbox where supported', async ({
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'the PDF engine is Chromium');
    test.skip(
      process.env.TOLKIRA_PDF_SANDBOX_E2E !== '1',
      'set TOLKIRA_PDF_SANDBOX_E2E=1 on a host with working OS sandbox support',
    );
    test.setTimeout(180_000);

    let file: PdfFile | undefined;
    try {
      file = await writePdf([germanInput, presentation], {
        title: 'Tagged sandbox',
        locale: 'de',
        prefix: 'tolkira-pdf-tagged-sandbox-',
        tagged: true,
        extraArgs: ['--pdf-sandbox'],
      });
      const bytes = await readFile(file.pdf);
      expectPdfHeader(bytes);
      expectTaggedMarkers(bytes, 'sandbox tagged');
      const info = readPdf(bytes);
      expect(info.pages, 'sandbox tagged pages').toBeGreaterThanOrEqual(1);
      expect(info.images, 'sandbox tagged images').toBeGreaterThan(0);
      expect(normalizeText(info.text)).toContain('Fehlgeschlagen');
    } finally {
      if (file) await removeReport(file.dir);
    }
  });
});

test.describe('API Chromium tagged PDF offline behavior', () => {
  test('keeps tagged output offline with zero network requests and inline images', async ({
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'the PDF engine is Chromium');
    test.setTimeout(120_000);

    let requests = 0;
    const server = createServer((_request, response) => {
      requests += 1;
      response.writeHead(200, { 'Content-Type': 'image/gif' });
      response.end();
    });
    await new Promise<void>((resolve, reject) => {
      server.once('error', reject);
      server.listen(0, '127.0.0.1', () => resolve());
    });
    const address = server.address();
    if (address === null || typeof address === 'string') {
      await new Promise<void>((resolve) => {
        server.close(() => resolve());
      });
      throw new Error('expected an ephemeral TCP port');
    }
    const inlineGif =
      'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
    const html =
      '<!doctype html><html lang="en" dir="ltr"><head><meta charset="utf-8"><title>Tagged offline</title></head>' +
      '<body><main><h1>Tagged offline</h1><p>Remote images stay aborted.</p>' +
      `<img src="http://127.0.0.1:${address.port}/remote.gif" alt="remote">` +
      `<img src="${inlineGif}" alt="inline"></main></body></html>`;
    try {
      const options: TaggedPdfOptions = {
        tagged: true,
        timeoutMs: 120_000,
      };
      const bytes = await renderPdf(html, options);
      expectPdfHeader(bytes);
      expectTaggedMarkers(bytes, 'offline tagged');
      expect(requests, 'network requests').toBe(0);
      const info = readPdf(bytes);
      expect(info.pages, 'offline pages').toBeGreaterThanOrEqual(1);
      expect(info.images, 'inline image').toBeGreaterThan(0);
      expect(compact(info.text)).toContain(compact('Tagged offline'));
    } finally {
      await new Promise<void>((resolve) => {
        server.close(() => resolve());
      });
    }
  });
});
