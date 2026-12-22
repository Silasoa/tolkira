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

/** Hashes the exact final inline script markups in document order. */
export function inlineScriptHashes(scripts: Iterable<string>): string[] {
  const h = new Set<string>();
  for (const m of scripts) {
    // ASCII-only fold keeps indices aligned with the original markup.
    // Trailing ">" stops tag scans at EOF without constant bounds checks.
    const s = m.replaceAll(/[A-Z]/g, (c) => c.toLowerCase()) + '>';
    // Boundary after "<script" must be whitespace, "/" or ">".
    let a = s.indexOf('<script');
    while (a >= 0) {
      let p = a + 7;
      let type = '';
      if (!/[\s/>]/.test(s[p]!)) {
        a = s.indexOf('<script', p);
        continue;
      }
      const ws = () => {
        while (/\s/.test(s[p]!)) p++;
      };
      // Parse start-tag attributes up to the unquoted ">".
      while (s[p] !== '>') {
        ws();
        if (s[p] === '/') {
          p++;
          continue;
        }
        const n = p;
        while (!/[\s=/>]/.test(s[p]!)) p++;
        const k = s.slice(n, p);
        ws();
        let v = '';
        if (s[p] === '=') {
          p++;
          ws();
          const q = s[p]!;
          if (/["']/.test(q)) {
            // Quoted values may contain ">" without ending the start tag.
            const e = s.indexOf(q, ++p);
            if (e < 0) {
              p = s.length;
              break;
            }
            v = s.slice(p, e);
            p = e + 1;
          } else {
            const b = p;
            while (!/[\s>]/.test(s[p]!)) p++;
            v = s.slice(b, p);
          }
        }
        if (k === 'type') type = v;
      }
      const f = p + 1;
      // Content ends at the first HTML-compliant "</script ...>" tag.
      let z = s.indexOf('</script', f);
      while (z >= 0 && !/[\s/>]/.test(s[z + 8]!)) {
        z = s.indexOf('</script', z + 8);
      }
      // Use the real markup so the EOF sentinel cannot close an end tag.
      const c = z < 0 ? -1 : m.indexOf('>', z + 8);
      if (c < 0) break;
      if (
        !type ||
        /^(module|text\/javascript|application\/javascript)$/.test(type)
      ) {
        h.add(
          `'sha256-${createHash('sha256').update(m.slice(f, z), 'utf8').digest('base64')}'`,
        );
      }
      a = s.indexOf('<script', c + 1);
    }
  }
  return [...h];
}

// Wraps code in an inline script element, escaping closing tags.
function wrap(c: string): string {
  return `<script>${c.replaceAll(/<\/script/gi, '<\\/script')}</script>`;
}

function tabBar(runs: number, t: ReturnType<typeof createTranslator>): string {
  return `<div class="views" role="tablist" aria-label="${t.t('report.views')}"><button class="view" id="view-report" type="button" role="tab" data-view="report" aria-selected="true" aria-controls="${DOM_IDS.reportView}">${t.t('report.tab')}</button><button class="view" id="view-analysis" type="button" role="tab" data-view="analysis" aria-selected="false" aria-controls="${DOM_IDS.analysisView}">${t.t('details.tab')}</button>${runs >= 2 ? `<button class="view" id="view-trends" type="button" role="tab" data-view="trends" aria-selected="false" aria-controls="${DOM_IDS.trendsView}">${t.t('trends.tab')}</button>` : ''}</div>`;
}

// Labels the single report-size marker in place from summed chunk bytes.
function applySize(
  out: string[],
  t: ReturnType<typeof createTranslator>,
): number {
  const size = Buffer.byteLength(REPORT_BYTES_MARKER, 'utf8');
  let m = -1,
    sum = 0;
  for (const [i, c] of out.entries()) {
    sum += Buffer.byteLength(c, 'utf8');
    if (m < 0 && c.includes(REPORT_BYTES_MARKER)) m = i;
  }
  if (m < 0) return sum;
  const { markup, bytes } = reportSizeResult(sum - size, t);
  out[m] = out[m]!.replace(REPORT_BYTES_MARKER, () => markup);
  return bytes;
}

/**
 * Buffered chunk renderer: builds complete HTML fragments in document order
 * into one array; not true constant-memory streaming.
 */
export function renderRunChunks(
  run: LoadedRun,
  options: RenderCallOptions = {},
): RunChunksResult {
  const view = runRenderOptions(run, options);
  const t = createTranslator(view.locale);
  // Built once and shared by every chunk below.
  const m = buildReportModel(run.envelopes, run.provenance, run.index);
  const history = Array.isArray(view.history) ? view.history : [];
  // --static report: script-free, all-expanded and without interactive chrome.
  const plain = view.static === true;
  const logo = isLogoDataUri(view.logo)
    ? `<img class="logo" src="${escapeHtml(view.logo)}" alt="">`
    : '';
  const accent = isValidAccent(view.accent)
    ? `:root{--accent:${view.accent}}`
    : '';
  // German labels are longer; scoped rules keep the shell inside 320px.
  const css = localeShellCss(t);
  const client = plain ? '' : wrap(CLIENT_SCRIPT);
  const baseline = plain || !view.comparison ? '' : wrap(BASELINE_SCRIPT);
  const print = plain ? '' : wrap(PRINT_SCRIPT);
  const skip = run.skippedAttachments;
  const note =
    skip > 0
      ? `<div class="noticeShell"><div class="attachmentWarning" role="note">${escapeHtml(t.t('report.attachmentSkipNotice', { count: skip }))} ${escapeHtml(t.t(plain ? 'report.attachmentSkipWhereStatic' : 'report.attachmentSkipWhere'))}</div></div>`
      : '';
  const trends = history.length >= 2;
  const tags = m.scenarios.some((s) => s.tags.length) ? TAG_TABLE_CSS : '';
  const msg = plain
    ? ''
    : `<script type="application/json" id="${DOM_IDS.i18nMessages}">${t.clientMessages()}</script>`;
  const box = plain
    ? ''
    : `<dialog class="lightbox" id="${DOM_IDS.lightbox}" aria-label="${t.t('lightbox.label')}"><button class="lightboxClose" type="button" data-lightbox-close>${t.t('lightbox.close')}</button><img alt=""></dialog>`;
  const h = inlineScriptHashes([msg, client, baseline, print].filter(Boolean));
  const out: string[] = [
    `<!doctype html>\n<html lang="${escapeHtml(t.lang)}" dir="${t.dir}">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>${escapeHtml(view.title)}</title>\n<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data: blob:; media-src data: blob:; style-src 'unsafe-inline'; script-src ${h.join(' ') || "'none'"}; font-src data:; connect-src 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'">\n<style>${REPORT_CSS}${accent}${css}${trends ? TRENDS_SHELL_CSS : ''}${view.comparison ? BASELINE_CSS : ''}${tags}</style>\n</head>\n<body>`,
    `<header class="topbar"><div class="topbarInner"><div class="brand">${logo}tol<span>kira</span></div>${plain ? '' : tabBar(history.length, t)}</div></header>`,
    `<p class="sr" id="${DOM_IDS.copyLive}" aria-live="polite"></p>`,
  ];
  const add = (c: string) => c && out.push(c);
  add(note);
  out.push('<main>');
  out.push(...renderReportChunks(m, view, t, plain));
  out.push(...renderAnalysisChunks(m, view, run.summary, t, plain));
  if (trends) out.push(...renderTrendsChunks(history, t, plain));
  out.push('</main>');
  add(box);
  add(msg);
  // Ordering dependency: BASELINE_SCRIPT listens after the shared client's
  // filter handlers, so CLIENT_SCRIPT must stay before it.
  add(client);
  add(baseline);
  add(print);
  add(client && `\n<!--\n${THIRD_PARTY_NOTICE}\n-->\n`);
  out.push('</body>\n</html>');
  return { chunks: out, bytes: applySize(out, t) };
}
