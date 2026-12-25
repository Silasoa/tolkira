import { outlineCoordinate } from '../report/facts.js';
import type { ReportFeature, ReportScenario } from '../report/types.js';
import type { ReportStatus } from '../report/status.js';
import { displayUri } from '../summary.js';
import { baselineBadge } from './baseline.js';
import { escapeHtml } from './escape.js';
import {
  dateLabel,
  durationLabel,
  hookLabel,
  scenarioDisplayName,
  scenarioLabel,
  scenarioSourceLabel,
  statusClass,
  statusLabel,
  tagsMarkup,
} from './format.js';
import type { Translator } from './i18n.js';
import {
  AMBIGUOUS_LEAD,
  UNDEFINED_LEAD,
  renderScenarioDetail,
} from './scenarios.js';
import type { OrderedFeature } from './types.js';

// Executed skipped and unknown rows are intentional or unknowable; they stay
// in the broader triage attention list but do not lead the report.
const INCIDENT_STATUSES: ReadonlySet<ReportStatus> = new Set([
  'failed',
  'undefined',
  'ambiguous',
  'pending',
]);

export interface Incident {
  feature: ReportFeature;
  scenario: ReportScenario;
  /** Number of executed scenarios in the incident set, including the lead. */
  count: number;
}

/** First incident in the ordered feature/scenario list the triage uses. */
export function selectIncident(
  ordered: OrderedFeature[],
): Incident | undefined {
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
  staticMode: boolean,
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
  const toggle = staticMode
    ? ''
    : `<button class="incidentToggle" type="button" hidden aria-expanded="true" aria-controls="incident-detail">${t.t('client.incidentToggleCollapse')}</button>`;
  return `<div class="incidentSummary"><div class="incidentHead"><h2 id="incident-heading">${t.t('report.incidentHeading')}</h2><span class="incidentBadge ${statusClass(status)}">${escapeHtml(badge)}</span>${toggle}</div><p class="incidentFeature">${escapeHtml(feature.name)}</p><p class="incidentScenario">${escapeHtml(scenarioLabel(scenario, t))}</p><p class="incidentMeta"><span class="statusText ${statusClass(status)}">${statusLabel(status, t)}</span>${t.t('report.stepCount', { count: scenario.steps.length })}<span>${durationLabel(scenario.durationMs, t)}</span>${tags}<span class="incidentSource">${escapeHtml(source)}</span><span>${t.t((scenario.earlierAttempts?.length ?? 0) > 0 ? 'report.finalAttemptMeta' : 'report.attemptMeta', { count: scenario.attempt + 1 })}</span>${started}${change}</p>${failure}${remaining}${evidence}</div>`;
}

export function renderIncident(
  incident: Incident,
  t: Translator,
  staticMode = false,
): string {
  const { scenario } = incident;
  const facts = [
    `data-copy-feature="${escapeHtml(incident.feature.name)}"`,
    `data-copy-scenario="${escapeHtml(scenarioDisplayName(scenario, t))}"`,
    `data-copy-uri="${escapeHtml(displayUri(scenario.uri))}"`,
    scenario.outline
      ? `data-copy-example="${outlineCoordinate(scenario.outline)}"`
      : '',
    scenario.outline?.examplesName
      ? `data-copy-examples-name="${escapeHtml(scenario.outline.examplesName)}"`
      : '',
  ]
    .filter(Boolean)
    .join(' ');
  const detailId = staticMode ? '' : ' id="incident-detail"';
  return `<section class="incident ${statusClass(scenario.status)}" id="incident" tabindex="-1" aria-labelledby="incident-heading">${incidentSummary(incident, t, staticMode)}<div class="incidentDetail"${detailId} data-copy-scope ${facts}>${renderScenarioDetail(scenario, t, staticMode, Boolean(scenario.outline), true, 'scenarioDetail')}</div></section>`;
}
