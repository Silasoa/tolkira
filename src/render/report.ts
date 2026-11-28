import type {
  ReportFeature,
  ReportModel,
  ReportScenario,
} from '../report/model.js';
import type { ReportStatus } from '../report/status.js';
import { displayUri } from '../summary.js';
import { compareText } from '../text.js';
import {
  applyBaselineChanges,
  baselineBadge,
  renderBaselinePanel,
} from './baseline.js';
import { ciHeaderMarkup } from './ci.js';
import {
  DOM_IDS,
  FILTER_PRESET_ATTRIBUTE,
  FILTER_STATUS_ATTRIBUTE,
} from './dom-contract.js';
import { escapeHtml } from './escape.js';
import {
  countPills,
  dateLabel,
  displayStatuses,
  durationLabel,
  flakyScenarioCount,
  healthMarkup,
  hookLabel,
  metadataText,
  metadataValueHtml,
  orderFeatures,
  scenarioLabel,
  scenarioSourceLabel,
  statusBar,
  statusClass,
  statusLabel,
  tagsMarkup,
} from './format.js';
import type { Translator } from './i18n.js';
import { renderRunHooks } from './steps.js';
import {
  AMBIGUOUS_LEAD,
  UNDEFINED_LEAD,
  renderFeature,
  renderScenarioDetail,
} from './scenarios.js';
import { renderSourceStrip, renderTriage } from './triage.js';
import type { OrderedFeature, RenderOptions } from './types.js';

// Executed skipped and unknown rows are intentional or unknowable; they stay
// in the broader triage attention list but do not lead the report.
const INCIDENT_STATUSES: ReadonlySet<ReportStatus> = new Set([
  'failed',
  'undefined',
  'ambiguous',
  'pending',
]);

function scenarioTags(model: ReportModel): string[] {
  return [
    ...new Set(model.scenarios.flatMap((scenario) => scenario.tags)),
  ].sort(compareText);
}

interface Incident {
  feature: ReportFeature;
  scenario: ReportScenario;
  /** Number of executed scenarios in the incident set, including the lead. */
  count: number;
}

/** First incident in the ordered feature/scenario list the triage uses. */
function selectIncident(ordered: OrderedFeature[]): Incident | undefined {
  let lead: { feature: ReportFeature; scenario: ReportScenario } | undefined;
  let count = 0;
  for (const { feature, scenarios } of ordered) {
    for (const scenario of scenarios) {
      if (!scenario.executed || !INCIDENT_STATUSES.has(scenario.status)) {
        continue;
      }
      count += 1;
      lead ??= { feature, scenario };
    }
  }
  return lead ? { ...lead, count } : undefined;
}

type IncidentCause =
  | { kind: 'failed'; label: string; message: string }
  | { kind: 'diagnostic'; label: string; lead: string }
  | { kind: 'status' };

function firstLine(message: string): string {
  return message.split(/\r?\n/)[0]?.trim() ?? '';
}

function incidentCause(scenario: ReportScenario): IncidentCause {
  const events = [
    ...scenario.steps.map((step) => ({
      order: step.order,
      status: step.status,
      label: `${step.keyword.trim()} ${step.text}`.trim(),
      message: step.message ?? '',
    })),
    ...scenario.hooks.map((hook) => ({
      order: hook.order,
      status: hook.status,
      label: hookLabel(hook),
      message: hook.message ?? '',
    })),
  ].sort((a, b) => a.order - b.order);
  const failed = events.find((event) => event.status === 'failed');
  if (failed) {
    return {
      kind: 'failed',
      label: failed.label,
      message: firstLine(failed.message),
    };
  }
  const step = scenario.steps.find(
    (entry) => entry.status === 'undefined' || entry.status === 'ambiguous',
  );
  if (step) {
    return {
      kind: 'diagnostic',
      label: `${step.keyword.trim()} ${step.text}`.trim(),
      lead: step.status === 'ambiguous' ? AMBIGUOUS_LEAD : UNDEFINED_LEAD,
    };
  }
  return { kind: 'status' };
}

function incidentSummary(
  { feature, scenario, count }: Incident,
  t: Translator,
): string {
  const status = scenario.status;
  const badge =
    status === 'failed'
      ? t.t('report.incidentRunFailed')
      : t.t('triage.needsAttention');
  const change = baselineBadge(scenario.change, t);
  const source = scenarioSourceLabel(scenario);
  const started = scenario.startedAt
    ? `<span>${t.t('report.startedMeta', { date: dateLabel(scenario.startedAt, t) })}</span>`
    : '';
  const tags = tagsMarkup(scenario.ownTags);
  const cause = incidentCause(scenario);
  const failure =
    cause.kind === 'failed'
      ? `<p class="incidentCause"><span class="incidentCauseLabel">${t.t('triage.firstFailure')}</span> <span class="incidentCauseText">${escapeHtml(cause.label)}</span>${cause.message ? `<span class="incidentErrorLead">${escapeHtml(cause.message)}</span>` : ''}</p>`
      : cause.kind === 'diagnostic'
        ? `<p class="incidentCause"><span class="incidentCauseText">${escapeHtml(cause.label)}</span><span class="incidentErrorLead">${t.t(cause.lead === AMBIGUOUS_LEAD ? 'report.diagnostic.ambiguousSummary' : 'report.diagnostic.undefined')}</span></p>`
        : `<p class="incidentCause"><span class="incidentCauseText">${statusLabel(status, t)}</span></p>`;
  const remaining =
    count > 1
      ? `<p class="incidentMore">${t.t('report.incidentMore', { count: count - 1 })}</p>`
      : '';
  const evidence = scenario.attachments.length
    ? ''
    : `<p class="incidentNoEvidence">${t.t('report.incidentNoEvidence')}</p>`;
  return `<div class="incidentSummary"><div class="incidentHead"><h2 id="incident-heading">${t.t('report.incidentHeading')}</h2><span class="incidentBadge ${statusClass(status)}">${escapeHtml(badge)}</span></div><p class="incidentFeature">${escapeHtml(feature.name)}</p><p class="incidentScenario">${escapeHtml(scenarioLabel(scenario))}</p><p class="incidentMeta"><span class="statusText ${statusClass(status)}">${statusLabel(status, t)}</span>${t.t('report.stepCount', { count: scenario.steps.length })}<span>${durationLabel(scenario.durationMs, t)}</span>${tags}<span class="incidentSource">${escapeHtml(source)}</span><span>${t.t('report.attemptMeta', { count: scenario.attempt + 1 })}</span>${started}${change}</p>${failure}${remaining}${evidence}</div>`;
}

function renderIncident(
  incident: Incident,
  t: Translator,
  staticMode = false,
): string {
  const { scenario } = incident;
  const facts = [
    `data-copy-feature="${escapeHtml(incident.feature.name)}"`,
    `data-copy-scenario="${escapeHtml(scenario.name)}"`,
    `data-copy-uri="${escapeHtml(displayUri(scenario.uri))}"`,
    scenario.outline
      ? `data-copy-example="#${scenario.outline.examplesIndex + 1}.${scenario.outline.exampleIndex + 1}"`
      : '',
    scenario.outline?.examplesName
      ? `data-copy-examples-name="${escapeHtml(scenario.outline.examplesName)}"`
      : '',
  ]
    .filter(Boolean)
    .join(' ');
  return `<section class="incident ${statusClass(scenario.status)}" id="incident" tabindex="-1" aria-labelledby="incident-heading">${incidentSummary(incident, t)}<div class="incidentDetail" data-copy-scope ${facts}>${renderScenarioDetail(scenario, t, staticMode, Boolean(scenario.outline), true, 'scenarioDetail')}</div></section>`;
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

function toolbar(model: ReportModel, t: Translator): string {
  const tags = scenarioTags(model);
  const tagFilter = tags.length
    ? `<label class="tagFilter"><span>${t.t('report.tag')}</span><select data-tag-filter><option value="">${t.t('report.allTags')}</option>${tags.map((tag) => `<option value="${escapeHtml(tag)}">${escapeHtml(tag)}</option>`).join('')}</select></label>`
    : '';
  const statuses = displayStatuses(model);
  const preset =
    model.counts.scenarios.failed > 0 &&
    (statuses.length > 1 ||
      model.scenarios.some((scenario) => !scenario.executed))
      ? `<button class="filter presetFilter" type="button" ${FILTER_PRESET_ATTRIBUTE}="failed" aria-pressed="false">${t.t('report.failedOnly')}</button>`
      : '';
  return `<div class="toolbar"><label class="search"><span aria-hidden="true">⌕</span><input data-search type="search" placeholder="${t.t('report.searchPlaceholder')}" aria-label="${t.t('report.searchLabel')}"></label>${tagFilter}<div class="filters">${statuses
    .map(
      (status) =>
        `<button class="filter" type="button" ${FILTER_STATUS_ATTRIBUTE}="${status}" aria-pressed="true">${statusLabel(status, t)} <b>${t.number(model.counts.scenarios[status])}</b></button>`,
    )
    .join(
      '',
    )}${preset}</div><div class="expand"><button type="button" data-expand="all">${t.t('report.expandAll')}</button><button type="button" data-expand="none">${t.t('report.collapseAll')}</button></div></div>`;
}

export function renderReportView(
  model: ReportModel,
  options: RenderOptions,
  t: Translator,
  staticMode = false,
): string {
  const total = model.counts.scenarios.total;
  if (options.comparison) {
    applyBaselineChanges(model, options.comparison.changes);
  }
  const baselinePanel = options.comparison
    ? renderBaselinePanel(options.comparison, t)
    : '';
  const ordered = orderFeatures(model.features);
  const incident = selectIncident(ordered);
  const incidentId = incident?.scenario.id;
  const incidentPanel = incident ? renderIncident(incident, t, staticMode) : '';
  const features = ordered
    .map((feature, index) =>
      renderFeature(feature, index, t, staticMode, incidentId),
    )
    .join('');
  const triage = renderTriage(ordered, t, staticMode, incidentId);
  const sources = renderSourceStrip(model, t);
  const runHooks = renderRunHooks(model, t, staticMode);
  const shell = `${reportHeader(model, options, t)}${staticMode ? '' : toolbar(model, t)}<p class="live sr" id="${DOM_IDS.live}" role="status" aria-live="polite" data-total="${total}"></p><p class="searchNote" id="${DOM_IDS.searchNote}" hidden></p>${incidentPanel}${baselinePanel}${triage}${sources}<div id="feature-list">${features || `<div class="empty">${t.t('report.noScenarios')}</div>`}</div>${runHooks}${staticMode ? '' : `<div class="empty" id="${DOM_IDS.emptyResults}" hidden>${t.t('report.noMatches')}</div>`}<p class="foot">${t.t('report.footer')}</p>`;
  return staticMode
    ? `<div class="tabPanel" id="${DOM_IDS.reportView}"><div class="shell">${shell}</div></div>`
    : `<div class="tabPanel" id="${DOM_IDS.reportView}" role="tabpanel" aria-labelledby="view-report" tabindex="0"><div class="shell">${shell}</div></div>`;
}
