import { displayUri } from '../display-path.js';
import type { ReportModel } from '../report/model.js';
import { compareText } from '../text.js';
import { applyBaselineChanges, renderBaselinePanel } from './baseline.js';
import { ciHeaderMarkup } from './ci.js';
import {
  DOM_IDS,
  FILTER_PRESET_ATTRIBUTE,
  FILTER_STATUS_ATTRIBUTE,
  scenarioId,
} from './dom-contract.js';
import { escapeHtml } from './escape.js';
import {
  countPills,
  dateLabel,
  displayStatuses,
  durationLabel,
  flakyScenarioCount,
  healthMarkup,
  metadataText,
  metadataValueHtml,
  orderFeatures,
  scenarioLabel,
  scenarioSourceLabel,
  statusBar,
  statusClass,
  statusLabel,
} from './format.js';
import type { MessageKey, Translator } from './i18n.js';
import { renderRunHooks } from './steps.js';
import { renderIncident, selectIncident } from './incident.js';
import { renderFeature } from './scenarios.js';
import { renderSourceStrip, renderTriage } from './triage.js';
import type { RenderOptions } from './types.js';

function scenarioTags(model: ReportModel): string[] {
  return [
    ...new Set(model.scenarios.flatMap((scenario) => scenario.tags)),
  ].sort(compareText);
}

function metadataLine(metadata: Record<string, string> | undefined): string {
  return Object.entries(metadata ?? {})
    .filter(([key, value]) => key.length > 0 && metadataText(value).length > 0)
    .map(
      ([key, value]) =>
        `<span><b>${escapeHtml(key)}</b> ${metadataValueHtml(value)}</span>`,
    )
    .join('');
}

function reportHeader(
  model: ReportModel,
  options: RenderOptions,
  t: Translator,
): string {
  const total = model.counts.scenarios.total;
  const unexecuted = model.scenarios.filter(
    (scenario) => !scenario.executed,
  ).length;
  const flaky = flakyScenarioCount(model);
  const meta = metadataLine(options.metadata);
  const ci = ciHeaderMarkup(model.environment?.ci, t);
  const date = dateLabel(model.startedAt, t);
  const flakyMeta =
    flaky > 0
      ? `<span class="flakyMeta">${t.t('report.flakySummary', { count: flaky })}</span>`
      : '';
  return `<header class="runHead"><div><p class="path">${escapeHtml(model.source)} / ${escapeHtml(options.title)}</p><h1>${escapeHtml(options.title)}</h1><p class="meta">${date ? `<span>${date}</span>` : ''}<span>${t.t('report.featureCount', { count: model.counts.features })}</span><span>${t.t('report.scenarioWithResults', { count: total })}</span>${flakyMeta}${unexecuted > 0 ? `<span>${t.t('report.unexecuted', { count: unexecuted })}</span>` : ''}<span title="${t.t('report.testTimeTitle')}"><b>${t.t('report.testTime')}</b> ${durationLabel(model.durationMs, t)}</span><span>${escapeHtml(model.source)}</span>${ci}${meta}</p></div><div class="health">${healthMarkup(model, t)}${statusBar(model)}${countPills(model, t)}</div></header>`;
}

function baselineChangeFilter(t: Translator): string {
  const label = escapeHtml(t.t('baseline.filterLabel'));
  const options: Array<[string, MessageKey]> = [
    ['all', 'baseline.filterAll'],
    ['new-failure', 'baseline.filterNewFailures'],
    ['fixed', 'baseline.filterFixed'],
    ['changed', 'baseline.filterChanged'],
  ];
  return `<label class="tagFilter changeFilter"><span>${label}</span><select data-change-filter aria-label="${label}">${options
    .map(
      ([value, key]) =>
        `<option value="${value}">${escapeHtml(t.t(key))}</option>`,
    )
    .join('')}</select></label>`;
}

function toolbar(
  model: ReportModel,
  t: Translator,
  hasBaseline: boolean,
): string {
  const tags = scenarioTags(model);
  const tagFilter = tags.length
    ? `<label class="tagFilter"><span>${t.t('report.tag')}</span><select data-tag-filter><option value="">${t.t('report.allTags')}</option>${tags.map((tag) => `<option value="${escapeHtml(tag)}">${escapeHtml(tag)}</option>`).join('')}</select></label>`
    : '';
  const changeFilter = hasBaseline ? baselineChangeFilter(t) : '';
  const statuses = displayStatuses(model);
  const preset =
    model.counts.scenarios.failed > 0 &&
    (statuses.length > 1 ||
      model.scenarios.some((scenario) => !scenario.executed))
      ? `<button class="filter presetFilter" type="button" ${FILTER_PRESET_ATTRIBUTE}="failed" aria-pressed="false">${t.t('report.failedOnly')}</button>`
      : '';
  return `<div class="toolbar"><label class="search"><span aria-hidden="true">⌕</span><input data-search type="search" placeholder="${t.t('report.searchPlaceholder')}" aria-label="${t.t('report.searchLabel')}"></label>${tagFilter}${changeFilter}<div class="filters">${statuses
    .map(
      (status) =>
        `<button class="filter" type="button" ${FILTER_STATUS_ATTRIBUTE}="${status}" aria-pressed="true">${statusLabel(status, t)} <b>${t.number(model.counts.scenarios[status])}</b></button>`,
    )
    .join(
      '',
    )}${preset}</div><div class="expand"><button type="button" data-expand="all">${t.t('report.expandAll')}</button><button type="button" data-expand="none">${t.t('report.collapseAll')}</button></div></div>`;
}

function renderSlowestPanel(
  model: ReportModel,
  options: RenderOptions,
  t: Translator,
  ordered: ReturnType<typeof orderFeatures>,
): string {
  const cap = options.slowest;
  if (cap === undefined) return '';
  const ids = new Map<string, string>();
  for (const [featureIndex, entry] of ordered.entries()) {
    for (const [scenarioIndex, scenario] of entry.scenarios.entries()) {
      ids.set(scenario.id, scenarioId(featureIndex, scenarioIndex));
    }
  }
  const rows = model.scenarios
    .filter((scenario) => scenario.executed && scenario.status !== 'skipped')
    .sort(
      (a, b) =>
        b.durationMs - a.durationMs ||
        compareText(displayUri(a.uri), displayUri(b.uri)) ||
        compareText(a.name, b.name),
    )
    .slice(0, cap);
  if (rows.length === 0) return '';
  const items = rows
    .map((scenario, index) => {
      const href = `#${ids.get(scenario.id) ?? scenarioId(0, index)}`;
      const feature = escapeHtml(scenario.featureName);
      const baseLabel = scenarioLabel(scenario, t);
      const label = escapeHtml(
        scenario.sourceName
          ? `${scenario.sourceName} · ${baseLabel}`
          : baseLabel,
      );
      const status = escapeHtml(statusLabel(scenario.status, t));
      const duration = escapeHtml(durationLabel(scenario.durationMs, t));
      const source = escapeHtml(scenarioSourceLabel(scenario));
      return `<li class="triageItem"><a class="triageFeature" href="${href}"><span>#${index + 1}</span> <span>${label}</span> <span class="baselineFeature">${feature}</span></a> <div class="triageCounts"><span class="triageStatus ${statusClass(scenario.status)}">${status}</span> · <span>${duration}</span></div> <span class="scenarioSource">${source}</span></li>`;
    })
    .join('');
  return `<section class="triage" aria-labelledby="slowest-heading"><h2 id="slowest-heading">${escapeHtml(t.t('report.slowestHeading'))}</h2><p class="triageLead">${escapeHtml(t.t('report.slowestNote', { count: rows.length }))}</p><ol class="triageList" aria-label="${escapeHtml(t.t('report.slowestList'))}">${items}</ol></section>`;
}

export function renderReportChunks(
  model: ReportModel,
  options: RenderOptions,
  t: Translator,
  staticMode = false,
): string[] {
  const total = model.counts.scenarios.total;
  if (options.comparison) {
    applyBaselineChanges(model, options.comparison.changes);
  }
  const ordered = orderFeatures(model.features);
  const incident = selectIncident(ordered);
  const incidentId = incident?.scenario.id;
  const open = staticMode
    ? `<div class="tabPanel" id="${DOM_IDS.reportView}"><div class="shell">`
    : `<div class="tabPanel" id="${DOM_IDS.reportView}" role="tabpanel" aria-labelledby="view-report" tabindex="0"><div class="shell">`;
  const chunks: string[] = [
    `${open}${reportHeader(model, options, t)}`,
    ...(staticMode ? [] : [toolbar(model, t, Boolean(options.comparison))]),
    `<p class="live sr" id="${DOM_IDS.live}" role="status" aria-live="polite" data-total="${total}"></p><p class="searchNote" id="${DOM_IDS.searchNote}" hidden></p>`,
  ];
  if (incident) chunks.push(renderIncident(incident, t, staticMode));
  if (options.comparison) {
    chunks.push(renderBaselinePanel(options.comparison, t));
  }
  const slowest = renderSlowestPanel(model, options, t, ordered);
  if (slowest) chunks.push(slowest);
  const triage = renderTriage(ordered, t, staticMode, incidentId);
  if (triage) chunks.push(triage);
  const sources = renderSourceStrip(model, t);
  if (sources) chunks.push(sources);
  chunks.push('<div id="feature-list">');
  if (ordered.length === 0) {
    chunks.push(`<div class="empty">${t.t('report.noScenarios')}</div>`);
  } else {
    for (const [index, feature] of ordered.entries()) {
      // Flatten each feature chunk now so UTF-8 byte accounting later does not
      // hold both V8 cons-string pieces and flat copies at peak.
      chunks.push(
        Buffer.from(
          renderFeature(feature, index, t, staticMode, incidentId),
          'utf16le',
        ).toString('utf16le'),
      );
    }
  }
  chunks.push('</div>');
  const runHooks = renderRunHooks(model, t, staticMode);
  if (runHooks) chunks.push(runHooks);
  chunks.push(
    `${staticMode ? '' : `<div class="empty" id="${DOM_IDS.emptyResults}" hidden>${t.t('report.noMatches')}</div>`}<p class="foot">${t.t('report.footer')}</p></div></div>`,
  );
  return chunks;
}

export function renderReportView(
  model: ReportModel,
  options: RenderOptions,
  t: Translator,
  staticMode = false,
): string {
  return renderReportChunks(model, options, t, staticMode).join('');
}
