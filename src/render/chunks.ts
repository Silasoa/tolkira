import { createHash } from 'node:crypto';
import type { LoadedRun } from '../loaded-run.js';
import { runRenderOptions, type RenderCallOptions } from '../options.js';
import { buildReportModel } from '../report/model.js';
import { isLogoDataUri, isValidAccent } from '../validation.js';
import { BASELINE_SCRIPT, CLIENT_SCRIPT } from './client-bundle.js';
import { DOM_IDS } from './dom-contract.js';
import {
  renderAnalysisChunks,
  REPORT_BYTES_MARKER,
  reportSizeResult,
} from './details.js';
import { escapeHtml } from './escape.js';
import { createTranslator, localeShellCss } from './i18n.js';
import { PRINT_SCRIPT } from './print-script.js';
import { renderReportChunks } from './report.js';
import { BASELINE_CSS, REPORT_CSS } from './styles.js';
import { TAG_TABLE_CSS } from './tags.js';
import { THIRD_PARTY_NOTICE } from './third-party-notice.js';
import { renderTrendsChunks, TRENDS_SHELL_CSS } from './trends.js';

export interface RunChunksResult {
  chunks: string[];
  bytes: number;
}

const SPACE = /[\t\n\f\r ]/;
const BOUNDARY = /[\t\n\f\r />]/;

/** Hashes the exact final inline script markups in document order. */
export function inlineScriptHashes(scripts: Iterable<string>): string[] {
  const hashes = new Set<string>();
  for (const markup of scripts) {
    // ASCII-only fold keeps offsets aligned; trailing ">" bounds EOF scans.
    const source =
      markup.replaceAll(/[A-Z]/g, (char) => char.toLowerCase()) + '>';
    let start = source.indexOf('<script');
    while (start >= 0) {
      let pos = start + 7;
      if (!BOUNDARY.test(source[pos]!)) {
        start = source.indexOf('<script', pos);
        continue;
      }
      let type = '';
      // Read attributes; quoted values may contain ">".
      while (source[pos] !== '>') {
        if (SPACE.test(source[pos]!)) pos++;
        else if (source[pos] === '/') pos++;
        else {
          const nameStart = pos;
          while (!BOUNDARY.test(source[pos]!) && source[pos] !== '=') pos++;
          const name = source.slice(nameStart, pos);
          while (SPACE.test(source[pos]!)) pos++;
          let value = '';
          if (source[pos] === '=') {
            pos++;
            while (SPACE.test(source[pos]!)) pos++;
            const quote = source[pos]!;
            if (quote === '"' || quote === "'") {
              const end = source.indexOf(quote, ++pos);
              if (end < 0) {
                pos = source.length;
                break;
              }
              value = source.slice(pos, end);
              pos = end + 1;
            } else {
              const valueStart = pos;
              while (!SPACE.test(source[pos]!) && source[pos] !== '>') pos++;
              value = source.slice(valueStart, pos);
            }
          }
          if (name === 'type') type = value;
        }
      }
      const contentStart = pos + 1;
      // Content ends at the first HTML-compliant "</script ...>" end tag.
      let endTag = source.indexOf('</script', contentStart);
      while (endTag >= 0 && !BOUNDARY.test(source[endTag + 8]!)) {
        endTag = source.indexOf('</script', endTag + 8);
      }
      // Use the real markup so the EOF sentinel cannot close an end tag.
      const endClose = endTag < 0 ? -1 : markup.indexOf('>', endTag + 8);
      if (endClose < 0) break;
      if (
        !type ||
        /^(module|text\/javascript|application\/javascript)$/.test(type)
      ) {
        const content = markup.slice(contentStart, endTag);
        hashes.add(
          `'sha256-${createHash('sha256').update(content, 'utf8').digest('base64')}'`,
        );
      }
      start = source.indexOf('<script', endClose + 1);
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
  let markerIndex = -1;
  for (const [index, chunk] of chunks.entries()) {
    totalBytes += Buffer.byteLength(chunk, 'utf8');
    if (markerIndex === -1 && chunk.includes(REPORT_BYTES_MARKER)) {
      markerIndex = index;
    }
  }
  if (markerIndex === -1) return totalBytes;
  const { markup, bytes } = reportSizeResult(totalBytes - markerBytes, t);
  const chunk = chunks[markerIndex] ?? '';
  chunks[markerIndex] = chunk.replace(REPORT_BYTES_MARKER, () => markup);
  return bytes;
}

/**
 * Buffered chunk renderer: builds complete HTML fragments in document order
 * into one array; not true constant-memory streaming.
 */
export function renderRunChunks(
  run: LoadedRun,
  options: RenderCallOptions = {},
  slowest?: number,
): RunChunksResult {
  const viewOptions = runRenderOptions(run, options);
  if (slowest !== undefined) viewOptions.slowest = slowest;
  const t = createTranslator(viewOptions.locale);
  const model = buildReportModel(
    run.envelopes,
    run.provenance,
    run.index,
    viewOptions.redactPaths === true,
  );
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
  const baselineScript =
    staticMode || !viewOptions.comparison ? '' : inlineScript(BASELINE_SCRIPT);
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
    [messages, clientScript, baselineScript, printScript].filter(
      (script) => script !== '',
    ),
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
  // Ordering dependency: BASELINE_SCRIPT listens after the shared client's
  // filter handlers, so CLIENT_SCRIPT must stay before it.
  if (clientScript) chunks.push(clientScript);
  if (baselineScript) chunks.push(baselineScript);
  if (printScript) chunks.push(printScript);
  if (clientScript) {
    chunks.push(`\n<!--\n${THIRD_PARTY_NOTICE}\n-->\n`);
  }
  chunks.push('</body>\n</html>');
  const bytes = applyReportSizeToChunks(chunks, t);
  return { chunks, bytes };
}
