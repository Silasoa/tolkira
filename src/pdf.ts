// Opt-in PDF export: the report HTML printed by a local Chromium. The engine is
// an optional peer, loaded only when a PDF is requested.

import { createRequire } from 'node:module';
import path from 'node:path';
import { escapeHtml } from './render/escape.js';
import { sanitizeSingleLineText, truncateCodePoints } from './text.js';
import { isRecord } from './validation.js';

export interface PdfOptions {
  /** Print timeout in milliseconds; defaults to five minutes. */
  timeoutMs?: number;
  /** Paper format; defaults to 'a4'. Cannot be combined with `paper`. */
  format?: 'a4' | 'letter';
  /**
   * Opt-in custom paper size in millimetres (30 to 5000 each, up to two
   * decimals); maps to Chromium width/height without a format. Cannot be
   * combined with `format`.
   */
  paper?: { widthMm: number; heightMm: number };
  /** Print the report title in the page header; off by default. */
  header?: boolean;
  /** Print page numbers in the page footer; off by default. */
  pageNumbers?: boolean;
  /** Header title; defaults to 'Tolkira report'; ignored without header. */
  title?: string;
  /** Literal footer text; off by default. */
  footer?: string;
  /** Enable the Chromium OS sandbox; off by default. */
  chromiumSandbox?: boolean;
  /** Generate best-effort tagged PDF structure with Chromium; off by default. */
  tagged?: boolean;
}

/** `--pdf-timeout` default, documented in the capabilities document. */
export const DEFAULT_TIMEOUT_MS = 300_000;
const CLOSE_TIMEOUT_MS = 5_000;

const INSTALL_GUIDANCE = `PDF output needs the optional Playwright Chromium engine.
In your project: npm i -D playwright-core@^1.66.0
Then: npx playwright-core install chromium-headless-shell
A project-local Tolkira install is recommended. Or omit --pdf.`;

const SANDBOX_GUIDANCE =
  'Chromium could not start with the OS sandbox enabled. The sandbox needs a non-root user and Linux sandbox support (for example unprivileged user namespaces; a container must allow them). Run as a non-root user on a supported host, or omit --pdf-sandbox / chromiumSandbox to use the unsandboxed default.';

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

function bannerText(value: string): string {
  const safe = sanitizeSingleLineText(value).replaceAll(/\s+/g, ' ');
  const capped = truncateCodePoints(safe, 200);
  // The escaped text is already inert; break any literal ` onerror=` in the
  // raw template with an empty span that renders nothing.
  return escapeHtml(capped === safe ? safe : `${capped}…`).replaceAll(
    /(\s)(onerror)(\s*=)/gi,
    '$1<span></span>$2$3',
  );
}

function validPaper(
  value: unknown,
): value is { widthMm: number; heightMm: number } {
  if (!isRecord(value) || Array.isArray(value)) {
    return false;
  }
  if (!Object.hasOwn(value, 'widthMm') || !Object.hasOwn(value, 'heightMm')) {
    return false;
  }
  const { widthMm, heightMm } = value;
  return [widthMm, heightMm].every(
    (dimension) =>
      typeof dimension === 'number' &&
      Number.isFinite(dimension) &&
      dimension >= 30 &&
      dimension <= 5000 &&
      Number(dimension.toFixed(2)) === dimension,
  );
}

/**
 * Prints report HTML to A4/Letter or opt-in custom-paper PDF bytes with
 * Chromium. Writes no file and starts no server; the native print lifecycle
 * supplies `beforeprint`.
 */
export async function renderPdf(
  html: string,
  options: PdfOptions = {},
): Promise<Uint8Array> {
  const { header, pageNumbers, title, footer } = options;
  // Conflict first: do not destructure `format = 'a4'` before this check.
  if (options.format !== undefined && options.paper !== undefined) {
    throw new Error('Invalid paper: cannot combine with format; use one.');
  }
  const format = options.format === undefined ? 'a4' : options.format;
  if (format !== 'a4' && format !== 'letter') {
    throw new Error("Invalid format: use 'a4' or 'letter'.");
  }
  const { paper } = options;
  if (paper !== undefined && !validPaper(paper)) {
    throw new Error(
      'Invalid paper: use widthMm and heightMm as numbers from 30 to 5000 mm with up to 2 decimals.',
    );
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
  if (footer !== undefined && typeof footer !== 'string') {
    throw new Error('Invalid footer: use a string.');
  }
  if (
    options.chromiumSandbox !== undefined &&
    typeof options.chromiumSandbox !== 'boolean'
  ) {
    throw new Error('Invalid chromiumSandbox: use true or false.');
  }
  if (options.tagged !== undefined && typeof options.tagged !== 'boolean') {
    throw new Error('Invalid tagged: use true or false.');
  }
  const sandbox = options.chromiumSandbox === true;
  const tagged = options.tagged === true;
  const timeout = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const chromium = await loadChromium();
  let browser: Awaited<ReturnType<Chromium['launch']>> | undefined;
  try {
    try {
      browser = await chromium.launch(
        sandbox
          ? { headless: true, chromiumSandbox: true }
          : { headless: true },
      );
    } catch (error) {
      if (missingBrowser(error)) {
        throw new Error(INSTALL_GUIDANCE, { cause: error });
      }
      if (sandbox) {
        throw new Error(SANDBOX_GUIDANCE, { cause: error });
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
    const escapedFooter = footer === undefined ? '' : bannerText(footer);
    const hasFooter = escapedFooter !== '';
    const headerTemplate = templateSpan(
      header ? bannerText(title ?? 'Tolkira report') : '',
    );
    const pageNumberSpans =
      '<span class="pageNumber"></span> / <span class="totalPages"></span>';
    const footerTemplate = hasFooter
      ? pageNumbers
        ? '<div style="width:100%;box-sizing:border-box;padding:0 12mm;' +
          'display:flex;align-items:baseline;justify-content:space-between;' +
          'gap:8px;font-size:8px">' +
          `<span style="min-width:0;overflow-wrap:anywhere">${escapedFooter}</span>` +
          '<span style="flex:none;white-space:nowrap">' +
          `${pageNumberSpans}</span></div>`
        : templateSpan(escapedFooter)
      : templateSpan(pageNumbers ? pageNumberSpans : '');
    const size =
      paper === undefined
        ? { format: format === 'letter' ? 'Letter' : 'A4' }
        : { width: `${paper.widthMm}mm`, height: `${paper.heightMm}mm` };
    const printOptions = {
      ...size,
      printBackground: true,
      preferCSSPageSize: true,
      displayHeaderFooter: false,
      ...(header || pageNumbers || hasFooter
        ? { displayHeaderFooter: true, headerTemplate, footerTemplate }
        : {}),
      ...(tagged ? { tagged: true } : {}),
    };
    const pdf = await withDeadline(page.pdf(printOptions), timeout, 'print');
    // Return a view over the engine bytes; the PDF can be large.
    return new Uint8Array(pdf.buffer, pdf.byteOffset, pdf.byteLength);
  } finally {
    if (browser) await closeBrowser(browser);
  }
}
