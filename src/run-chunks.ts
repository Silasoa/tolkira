import { createHash } from 'node:crypto';
import type { LoadedRun } from './loaded-run.js';
import { runRenderOptions, type RenderCallOptions } from './options.js';
import { buildReportModel } from './report/model.js';
import { isLogoDataUri, isValidAccent } from './validation.js';
import { CLIENT_SCRIPT } from './render/client-bundle.js';
import { DOM_IDS } from './render/dom-contract.js';
import { renderAnalysisChunks, REPORT_BYTES_MARKER } from './render/details.js';
import { escapeHtml } from './render/escape.js';
import { exactSizeLabel } from './render/format.js';
import { createTranslator, localeShellCss } from './render/i18n.js';
import { PRINT_SCRIPT } from './render/print-script.js';
import { renderReportChunks } from './render/report.js';
import { BASELINE_CSS, REPORT_CSS } from './render/styles.js';
import { TAG_TABLE_CSS } from './render/tags.js';
import { THIRD_PARTY_NOTICE } from './render/third-party-notice.js';
import { renderTrendsChunks, TRENDS_SHELL_CSS } from './render/trends.js';

export interface RunChunksResult {
  chunks: string[];
  bytes: number;
}

/** Hashes the exact final inline script markups in document order. */
export function inlineScriptHashes(scripts: Iterable<string>): string[] {
  const hashes = new Set<string>();
  for (const markup of scripts) {
    for (const match of markup.matchAll(
      /<script\b([^>]*)>([\s\S]*?)<\/script>/gi,
    )) {
      const type = /\btype\s*=\s*["']([^"']*)["']/i.exec(match[1] ?? '')?.[1];
      if (
        type &&
        !/^(?:module|text\/javascript|application\/javascript)$/i.test(type)
      ) {
        continue;
      }
      const content = match[2] ?? '';
      hashes.add(
        `'sha256-${createHash('sha256').update(content, 'utf8').digest('base64')}'`,
      );
    }
  }
  return [...hashes];
}

function csp(hashes: string[]): string {
  return `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data: blob:; media-src data: blob:; style-src 'unsafe-inline'; script-src ${hashes.join(' ') || "'none'"}; font-src data:; connect-src 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'">`;
}

function inlineScript(code: string): string {
  return `<script>${code.replaceAll(/<\/script/gi, '<\\/script')}</script>`;
}

function tabBar(
  historyLength: number,
  t: ReturnType<typeof createTranslator>,
): string {
  return `<div class="views" role="tablist" aria-label="${t.t('report.views')}"><button class="view" id="view-report" type="button" role="tab" data-view="report" aria-selected="true" aria-controls="${DOM_IDS.reportView}">${t.t('report.tab')}</button><button class="view" id="view-analysis" type="button" role="tab" data-view="analysis" aria-selected="false" aria-controls="${DOM_IDS.analysisView}">${t.t('details.tab')}</button>${historyLength >= 2 ? `<button class="view" id="view-trends" type="button" role="tab" data-view="trends" aria-selected="false" aria-controls="${DOM_IDS.trendsView}">${t.t('trends.tab')}</button>` : ''}</div>`;
}

/** Labels the single report-size marker in place from summed chunk bytes. */
function applyReportSizeToChunks(
  chunks: string[],
  t: ReturnType<typeof createTranslator>,
): number {
  const markerBytes = Buffer.byteLength(REPORT_BYTES_MARKER, 'utf8');
  let totalBytes = 0;
  for (const chunk of chunks) {
    totalBytes += Buffer.byteLength(chunk, 'utf8');
  }
  const baseBytes = totalBytes - markerBytes;
  const replacement = (bytes: number): string =>
    `<dd>${escapeHtml(exactSizeLabel(bytes, t))}</dd>`;
  let displayed = 0;
  for (let index = 0; index < 5; index += 1) {
    const next = baseBytes + Buffer.byteLength(replacement(displayed), 'utf8');
    if (next === displayed) break;
    displayed = next;
  }
  let replaced = false;
  let bytes = 0;
  for (const [index, original] of chunks.entries()) {
    let chunk = original;
    if (!replaced && chunk.includes(REPORT_BYTES_MARKER)) {
      chunk = chunk.replace(REPORT_BYTES_MARKER, () => replacement(displayed));
      chunks[index] = chunk;
      replaced = true;
    }
    bytes += Buffer.byteLength(chunk, 'utf8');
  }
  return bytes;
}

/**
 * Buffered chunk renderer: builds complete HTML fragments in document order
 * into one array; not true constant-memory streaming.
 */
export function renderRunChunksImpl(
  run: LoadedRun,
  options: RenderCallOptions = {},
): RunChunksResult {
  const viewOptions = runRenderOptions(run, options);
  const t = createTranslator(viewOptions.locale);
  const model = buildReportModel(run.envelopes, run.provenance, run.index);
  const history = Array.isArray(viewOptions.history) ? viewOptions.history : [];
  const staticMode = viewOptions.static === true;
  const logo = isLogoDataUri(viewOptions.logo)
    ? `<img class="logo" src="${escapeHtml(viewOptions.logo)}" alt="">`
    : '';
  const accent = isValidAccent(viewOptions.accent)
    ? `:root{--accent:${viewOptions.accent}}`
    : '';
  // German labels are longer; scoped rules keep the shell inside 320px.
  const localeCss = localeShellCss(t);
  const clientScript = staticMode ? '' : inlineScript(CLIENT_SCRIPT);
  const printScript = staticMode ? '' : inlineScript(PRINT_SCRIPT);
  const skipped = run.skippedAttachments;
  const notice =
    skipped > 0
      ? `<div class="noticeShell"><div class="attachmentWarning" role="note">${escapeHtml(t.t('report.attachmentSkipNotice', { count: skipped }))} ${escapeHtml(t.t(staticMode ? 'report.attachmentSkipWhereStatic' : 'report.attachmentSkipWhere'))}</div></div>`
      : '';
  const trends = history.length >= 2;
  const tagTableCss = model.scenarios.some(
    (scenario) => scenario.tags.length > 0,
  )
    ? TAG_TABLE_CSS
    : '';
  const messages = staticMode
    ? ''
    : `<script type="application/json" id="${DOM_IDS.i18nMessages}">${t.clientMessages()}</script>`;
  const lightbox = staticMode
    ? ''
    : `<dialog class="lightbox" id="${DOM_IDS.lightbox}" aria-label="${t.t('lightbox.label')}"><button class="lightboxClose" type="button" data-lightbox-close>${t.t('lightbox.close')}</button><img alt=""></dialog>`;
  const hashes = inlineScriptHashes(
    [messages, clientScript, printScript].filter((script) => script !== ''),
  );
  const chunks: string[] = [
    `<!doctype html>\n<html lang="${escapeHtml(t.lang)}" dir="${t.dir}">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>${escapeHtml(viewOptions.title)}</title>\n${csp(hashes)}\n<style>${REPORT_CSS}${accent}${localeCss}${trends ? TRENDS_SHELL_CSS : ''}${viewOptions.comparison ? BASELINE_CSS : ''}${tagTableCss}</style>\n</head>\n<body>`,
    `<header class="topbar"><div class="topbarInner"><div class="brand">${logo}tol<span>kira</span></div>${staticMode ? '' : tabBar(history.length, t)}</div></header>`,
    `<p class="sr" id="${DOM_IDS.copyLive}" aria-live="polite"></p>`,
  ];
  if (notice) chunks.push(notice);
  chunks.push('<main>');
  chunks.push(...renderReportChunks(model, viewOptions, t, staticMode));
  chunks.push(
    ...renderAnalysisChunks(model, viewOptions, run.summary, t, staticMode),
  );
  if (trends) chunks.push(...renderTrendsChunks(history, t, staticMode));
  chunks.push('</main>');
  if (lightbox) chunks.push(lightbox);
  if (messages) chunks.push(messages);
  if (clientScript) chunks.push(clientScript);
  if (printScript) chunks.push(printScript);
  if (clientScript) {
    chunks.push(`\n<!--\n${THIRD_PARTY_NOTICE}\n-->\n`);
  }
  chunks.push('</body>\n</html>');
  const bytes = applyReportSizeToChunks(chunks, t);
  return { chunks, bytes };
}
