// Opt-in PDF export: the report HTML printed by a local Chromium. The engine is
// an optional peer, loaded only when a PDF is requested.

import { createRequire } from 'node:module';
import path from 'node:path';
import { escapeHtml } from './render/escape.js';
import { sanitizeSingleLineText, truncateCodePoints } from './text.js';

export interface PdfOptions {
  /** Print timeout in milliseconds; defaults to five minutes. */
  timeoutMs?: number;
  /** Paper format; defaults to 'a4'. */
  format?: 'a4' | 'letter';
  /** Print the report title in the page header; off by default. */
  header?: boolean;
  /** Print page numbers in the page footer; off by default. */
  pageNumbers?: boolean;
  /** Header title; defaults to 'Tolkira report'; ignored without header. */
  title?: string;
}

/** `--pdf-timeout` default, documented in the capabilities document. */
export const DEFAULT_TIMEOUT_MS = 300_000;
const CLOSE_TIMEOUT_MS = 5_000;

const INSTALL_GUIDANCE = `PDF output needs the optional Playwright Chromium engine.
In your project: npm i -D playwright-core@^1.65.0
Then: npx playwright-core install chromium-headless-shell
A project-local Tolkira install is recommended. Or omit --pdf.`;

type Chromium = typeof import('playwright-core').chromium;
type Engine = typeof import('playwright-core');

async function loadChromium(): Promise<Chromium> {
  let engine: Engine | undefined;
  try {
    engine = await import('playwright-core');
  } catch {
    // A globally installed or npx-cached Tolkira cannot see the caller's
    // project; resolve the peer from the directory the CLI was started in.
    try {
      const projectRequire = createRequire(
        path.join(process.cwd(), 'package.json'),
      );
      engine = projectRequire('playwright-core');
    } catch {
      throw new Error(INSTALL_GUIDANCE);
    }
  }
  if (engine === undefined) throw new Error(INSTALL_GUIDANCE);
  const chromium = Object.hasOwn(engine, 'chromium')
    ? engine.chromium
    : undefined;
  if (!chromium) throw new Error(INSTALL_GUIDANCE);
  return chromium;
}

function missingBrowser(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /Executable doesn't exist|playwright install/i.test(message);
}

// `page.pdf` has no timeout option; bound each stage ourselves so a stuck
// Chromium cannot hang CI. The browser is closed by the caller's `finally`.
function withDeadline<T>(
  promise: Promise<T>,
  ms: number,
  label: string,
): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error(`PDF ${label} timed out after ${ms} ms`)),
      ms,
    );
  });
  return Promise.race([promise, deadline]).finally(() => clearTimeout(timer));
}

// Close in a `finally` block, but never let a hung close keep the process (or
// CI) alive after the PDF bytes or the real error are ready.
async function closeBrowser(
  browser: Awaited<ReturnType<Chromium['launch']>>,
): Promise<void> {
  let timer: NodeJS.Timeout | undefined;
  const deadline = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, CLOSE_TIMEOUT_MS);
    timer.unref?.();
  });
  try {
    await Promise.race([browser.close().catch(() => undefined), deadline]);
  } finally {
    clearTimeout(timer);
  }
}

function templateSpan(content: string): string {
  return `<span style="width:100%;text-align:center;font-size:8px">${content}</span>`;
}

function headerText(title: string): string {
  const safe = sanitizeSingleLineText(title).replaceAll(/\s+/g, ' ');
  const capped = truncateCodePoints(safe, 200);
  // The escaped text is already inert; break any literal ` onerror=` in the
  // raw template with an empty span that renders nothing.
  return escapeHtml(capped === safe ? safe : `${capped}…`).replaceAll(
    /(\s)(onerror)(\s*=)/gi,
    '$1<span></span>$2$3',
  );
}

/**
 * Prints report HTML to A4 or Letter PDF bytes with Chromium. Writes no file
 * and starts no server; the native print lifecycle supplies `beforeprint`.
 */
export async function renderPdf(
  html: string,
  options: PdfOptions = {},
): Promise<Uint8Array> {
  const { format = 'a4', header, pageNumbers, title } = options;
  if (format !== 'a4' && format !== 'letter') {
    throw new Error("Invalid format: use 'a4' or 'letter'.");
  }
  if (header !== undefined && typeof header !== 'boolean') {
    throw new Error('Invalid header: use true or false.');
  }
  if (pageNumbers !== undefined && typeof pageNumbers !== 'boolean') {
    throw new Error('Invalid pageNumbers: use true or false.');
  }
  if (title !== undefined && typeof title !== 'string') {
    throw new Error('Invalid title: use a string.');
  }
  const timeout = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const chromium = await loadChromium();
  let browser: Awaited<ReturnType<Chromium['launch']>> | undefined;
  try {
    try {
      browser = await chromium.launch({ headless: true });
    } catch (error) {
      if (missingBrowser(error)) {
        throw new Error(INSTALL_GUIDANCE, { cause: error });
      }
      throw error;
    }
    const page = await browser.newPage();
    // Caller HTML can carry external images; the PDF contract is offline.
    await page.route(/^https?:\/\//, (route) => route.abort());
    await page.setContent(html, { waitUntil: 'load', timeout });
    await withDeadline(
      page.evaluate(async () => {
        // Lazy thumbnails below the fold never load or decode until print;
        // make every image eager before waiting for it.
        for (const image of document.images) image.loading = 'eager';
        await document.fonts.ready.catch(() => undefined);
        await Promise.all(
          Array.from(document.images, (image) =>
            image.decode().catch(() => undefined),
          ),
        );
      }),
      timeout,
      'font/image wait',
    );
    const headerTemplate = templateSpan(
      header ? headerText(title ?? 'Tolkira report') : '',
    );
    const footerTemplate = templateSpan(
      pageNumbers
        ? '<span class="pageNumber"></span> / <span class="totalPages"></span>'
        : '',
    );
    const printOptions = {
      format: format === 'letter' ? 'Letter' : 'A4',
      printBackground: true,
      preferCSSPageSize: true,
      displayHeaderFooter: false,
      ...(header || pageNumbers
        ? { displayHeaderFooter: true, headerTemplate, footerTemplate }
        : {}),
    };
    const pdf = await withDeadline(page.pdf(printOptions), timeout, 'print');
    // Return a view over the engine bytes; the PDF can be large.
    return new Uint8Array(pdf.buffer, pdf.byteOffset, pdf.byteLength);
  } finally {
    if (browser) await closeBrowser(browser);
  }
}
