import type {
  BaselineBlock,
  BaselineChange,
  BaselineComparison,
  BaselineScenario,
} from '../baseline.js';
import type { ReportModel } from '../report/model.js';
import { stripAnsi, stripBidiControls } from '../text.js';
import { escapeHtml } from './escape.js';
import { statusClass, statusLabel } from './format.js';
import type { MessageKey, Translator } from './i18n.js';

const PANEL_LIMIT = 10;
const JSON_LIMIT = 50;

/** Joins the precomputed change map to report rows by the model's pickle id. */
export function applyBaselineChanges(
  model: ReportModel,
  changes: Map<string, BaselineChange>,
): void {
  for (const scenario of model.scenarios) {
    const change = changes.get(scenario.id);
    if (change) scenario.change = change;
  }
}

/** The row badge; still-failing and added rows carry none. */
export function baselineBadge(
  change: BaselineChange | undefined,
  t: Translator,
): string {
  if (change === 'new-failure') {
    return `<span class="changeBadge changeBadgeNewFailure">${escapeHtml(t.t('baseline.badgeNewFailure'))}</span> `;
  }
  if (change === 'fixed') {
    return `<span class="changeBadge changeBadgeFixed">${escapeHtml(t.t('baseline.badgeFixed'))}</span> `;
  }
  return '';
}

// Baseline text is untrusted: strip terminal controls and bidi marks, collapse
// whitespace, then escape. Scoped to the panel so default report bytes stay put.
function panelText(value: string): string {
  return stripBidiControls(stripAnsi(value)).replaceAll(/\s+/g, ' ').trim();
}

function countItem(value: number, key: MessageKey, t: Translator): string {
  return `<li><b>${t.number(value)}</b> ${escapeHtml(t.t(key, { count: value }))}</li>`;
}

function listRow(row: BaselineScenario, t: Translator): string {
  const example = row.example
    ? ` <span class="baselineExample">${escapeHtml(panelText(row.example))}</span>`
    : '';
  return `<li><span class="baselineFeature">${escapeHtml(panelText(row.feature))}</span> · <span class="baselineName">${escapeHtml(panelText(row.name))}</span>${example} <span class="statusText ${statusClass(row.status)}">${statusLabel(row.status, t)}</span></li>`;
}

function listMore(total: number, shown: number, t: Translator): string {
  const remaining = total - shown;
  if (remaining <= 0) return '';
  if (total <= JSON_LIMIT) {
    return `<p class="baselineMore">${escapeHtml(t.t('baseline.more', { count: remaining }))}</p>`;
  }
  const jsonRows = JSON_LIMIT - shown;
  const missing = total - JSON_LIMIT;
  return `<p class="baselineMore">${escapeHtml(t.t('baseline.moreCapped', { count: jsonRows, total, cap: JSON_LIMIT, missing }))}</p>`;
}

function listSection(
  rows: BaselineScenario[],
  total: number,
  headingKey: MessageKey,
  t: Translator,
): string {
  const shown = rows.slice(0, PANEL_LIMIT);
  if (shown.length === 0) return '';
  return `<h3>${escapeHtml(t.t(headingKey))}</h3><ul class="baselineList">${shown
    .map((row) => listRow(row, t))
    .join('')}</ul>${listMore(total, shown.length, t)}`;
}

export function renderBaselinePanel(
  comparison: BaselineComparison,
  t: Translator,
): string {
  const block: BaselineBlock = comparison.block;
  const counts = block.counts;
  const ambiguous =
    counts.ambiguous > 0
      ? countItem(counts.ambiguous, 'baseline.ambiguous', t)
      : '';
  const newFailures = listSection(
    block.newFailures,
    counts.newFailures,
    'baseline.newFailuresList',
    t,
  );
  const fixed = listSection(block.fixed, counts.fixed, 'baseline.fixedList', t);
  const notInThisRun = listSection(
    block.notInThisRun,
    counts.notInThisRun,
    'baseline.notInThisRun',
    t,
  );
  return `<section class="baselinePanel" aria-labelledby="baseline-heading"><h2 id="baseline-heading">${escapeHtml(t.t('baseline.heading'))}</h2><p class="baselineStatusLine">${escapeHtml(t.t('baseline.status', { status: statusLabel(block.status, t) }))}</p><ul class="baselineCounts">${countItem(counts.newFailures, 'baseline.newFailures', t)}${countItem(counts.fixed, 'baseline.fixed', t)}${countItem(counts.stillFailing, 'baseline.stillFailing', t)}${countItem(counts.notInThisRun, 'baseline.notInThisRun', t)}${ambiguous}</ul>${newFailures}${fixed}${notInThisRun}</section>`;
}
