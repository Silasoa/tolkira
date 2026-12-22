import { getWorstTestStepResult } from '@cucumber/messages';
import type {
  Attachment,
  Duration,
  Envelope,
  Feature,
  Pickle,
  Rule,
  TestStepResult,
} from '@cucumber/messages';
import type {
  BaselineBlock,
  BaselineChange,
  BaselineComparison,
} from './baseline.js';
import { attachmentBytes } from './attachment.js';
import { displayUri } from './display-path.js';
import { sanitizeEnvelopes } from './input/sanitize.js';
import { compareText, stripAnsi } from './text.js';
import { stepResultMessage } from './result-message.js';
import { positiveInteger } from './validation.js';
import {
  backgroundLabelsOf,
  earlierExecutedStarts,
  exampleCoordinateFor,
  featureDocumentUris,
  featureForPickle,
  featureNameForPickle,
  featurelessSource,
  hasRawCiFields,
  indexRun,
  MAX_DETAIL_BACKGROUNDS,
  productLabel,
  renderedCaseAttachments,
  sanitizeCiFields,
  sanitizeLabelText,
  sanitizeMetadataText,
  scenarioNodeFor,
  timestampIso,
  type RunIndex,
  type RunStepDefinition,
  type SanitizedCiFields,
} from './report/index-run.js';
import {
  type ReportStatus,
  isReportStatus,
  statusSeverity,
  worstExecutedStatus,
} from './report/status.js';

export { displayUri };

export const SUMMARY_SCHEMA_VERSION = 2;

export type SummaryStatus = ReportStatus;

export interface StatusCounts {
  total: number;
  passed: number;
  failed: number;
  skipped: number;
  pending: number;
  undefined: number;
  ambiguous: number;
  unknown: number;
}

export interface SummaryStep {
  keyword: string;
  text: string;
  name?: string;
  status: SummaryStatus;
  durationMs: number;
  message?: string;
  suggestions?: Array<{ language?: string; code: string }>;
  definitions?: Array<{ pattern: string; source?: string }>;
}

export interface SummaryScenario {
  name: string;
  uri: string;
  feature: string;
  status: SummaryStatus;
  /** True when the selected test case reported at least one raw result. */
  executed: boolean;
  /** Baseline classification; present only with a baseline and a claim. */
  change?: BaselineChange;
  durationMs: number;
  attempt: number;
  /** Messages outline coordinate, `#<examples>.<example>`, 1-based. */
  example?: string;
  /** Positive source line; details only. */
  line?: number;
  /** Positive source column; details only and only with a line. */
  column?: number;
  /** Non-empty Rule name; details only. */
  rule?: string;
  /** Real feature/rule background labels in order; details only. */
  backgrounds?: string[];
  /** Earlier executed starts; details only, omitted when zero. */
  retries?: number;
  /** Flaky-proxy flag; details only, present only when true. */
  flaky?: true;
  tags: string[];
  attachments: number;
  steps: SummaryStep[];
}

/** Statuses whose step message is the failure evidence for CI and email. */
export const ERROR_STATUSES: ReadonlySet<SummaryStatus> =
  new Set<SummaryStatus>(['failed', 'undefined', 'ambiguous']);

/** Shared failure message selection; undefined when no step has one. */
export function selectFailureMessage(
  scenario: SummaryScenario,
): string | undefined {
  // A skipped step's message is never the failure.
  return (
    scenario.steps.find(
      (step) => step.message && ERROR_STATUSES.has(step.status),
    ) ??
    scenario.steps.find(
      (step) =>
        step.message && step.status !== 'passed' && step.status !== 'skipped',
    )
  )?.message;
}

export interface SummaryCi {
  name?: string;
  url?: string;
  revision?: string;
  branch?: string;
  tag?: string;
}

export interface SummaryEnvironment {
  producer?: string;
  runtime?: string;
  os?: string;
  cpu?: string;
  protocol?: string;
  ci?: SummaryCi;
}

/** The identity fields the baseline matcher needs from a current row. */
export interface SummaryScenarioIdentity {
  id: string;
  feature: string;
  name: string;
  uri: string;
  status: SummaryStatus;
  executed: boolean;
  example?: string;
}

export interface ReportSummary {
  schemaVersion: typeof SUMMARY_SCHEMA_VERSION;
  status: SummaryStatus;
  durationMs: number;
  counts: {
    features: number;
    scenarios: StatusCounts;
    steps: StatusCounts;
  };
  attachments: {
    total: number;
    bytes: number;
  };
  /** Count-only skip warning; details only. */
  warnings?: { skippedAttachments: number };
  /** Sanitized producer/CI metadata; details only. */
  environment?: SummaryEnvironment;
  /** Input-derived run start; details only. */
  startedAt?: string;
  /** Input-derived run end; details only. */
  finishedAt?: string;
  /** Run-level flaky-proxy count; details only. */
  flaky?: number;
  /** Present only when a baseline was supplied. */
  baseline?: BaselineBlock;
  scenarios: SummaryScenario[];
}

function toStatus(status: unknown): SummaryStatus {
  const normalized = typeof status === 'string' ? status.toLowerCase() : '';
  return isReportStatus(normalized) ? normalized : 'unknown';
}

function emptyCounts(): StatusCounts {
  return {
    total: 0,
    passed: 0,
    failed: 0,
    skipped: 0,
    pending: 0,
    undefined: 0,
    ambiguous: 0,
    unknown: 0,
  };
}

function countStatus(counts: StatusCounts, status: SummaryStatus): void {
  counts.total += 1;
  switch (status) {
    case 'passed':
      counts.passed += 1;
      break;
    case 'failed':
      counts.failed += 1;
      break;
    case 'skipped':
      counts.skipped += 1;
      break;
    case 'pending':
      counts.pending += 1;
      break;
    case 'undefined':
      counts.undefined += 1;
      break;
    case 'ambiguous':
      counts.ambiguous += 1;
      break;
    default:
      counts.unknown += 1;
      break;
  }
}

function durationMs(duration: Duration | undefined): number {
  if (!duration) return 0;
  const seconds = Number.isFinite(duration.seconds) ? duration.seconds : 0;
  const nanos = Number.isFinite(duration.nanos) ? duration.nanos : 0;
  const milliseconds = seconds * 1000 + nanos / 1_000_000;
  if (!Number.isFinite(milliseconds) || milliseconds <= 0) return 0;
  const rounded = Math.round(milliseconds * 1000) / 1000;
  return Number.isFinite(rounded) ? rounded : 0;
}

function finiteDuration(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  const rounded = Math.round(value * 1000) / 1000;
  return Number.isFinite(rounded) ? rounded : 0;
}

function scenarioStatus(results: TestStepResult[]): SummaryStatus {
  if (results.length === 0) return 'unknown';
  return toStatus(getWorstTestStepResult(results).status);
}

function safeCiUrl(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  if (/[\p{Cc}\p{Zl}\p{Zp}]/u.test(value)) {
    return undefined;
  }
  const clean = sanitizeMetadataText(value);
  if (!clean) return undefined;
  try {
    const url = new URL(clean);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return undefined;
    if (url.username !== '' || url.password !== '') return undefined;
    return url.href;
  } catch {
    return undefined;
  }
}

function projectCi(
  fields: SanitizedCiFields | undefined,
  rawUrl: unknown,
): SummaryCi | undefined {
  if (!fields) return undefined;
  const url = safeCiUrl(rawUrl);
  const result: SummaryCi = {};
  if (fields.name) result.name = fields.name;
  if (url) result.url = url;
  if (fields.revision) result.revision = fields.revision;
  if (fields.branch) result.branch = fields.branch;
  if (fields.tag) result.tag = fields.tag;
  return Object.keys(result).length > 0 ? result : undefined;
}

function runMetadata(envelopes: readonly Envelope[]): {
  environment?: SummaryEnvironment;
  startedAt?: string;
  finishedAt?: string;
} {
  let environment: SummaryEnvironment | undefined;
  let firstCi: SummaryCi | undefined;
  let ciFrozen = false;
  let startedAt: string | undefined;
  let finishedAt: string | undefined;
  for (const envelope of envelopes) {
    if (envelope.meta) {
      const meta = envelope.meta;
      if (!ciFrozen && hasRawCiFields(meta.ci)) {
        ciFrozen = true;
        firstCi = projectCi(sanitizeCiFields(meta.ci), meta.ci?.url);
      }
      const producer = productLabel(meta.implementation);
      const runtime = productLabel(meta.runtime);
      const os = productLabel(meta.os);
      const cpu = productLabel(meta.cpu);
      const protocol = sanitizeMetadataText(meta.protocolVersion);
      const next: SummaryEnvironment = {
        ...(producer ? { producer } : {}),
        ...(runtime ? { runtime } : {}),
        ...(os ? { os } : {}),
        ...(cpu ? { cpu } : {}),
        ...(protocol ? { protocol } : {}),
        ...(firstCi ? { ci: firstCi } : {}),
      };
      if (Object.keys(next).length > 0) environment = next;
    }
    const started = timestampIso(envelope.testRunStarted?.timestamp);
    if (started && (!startedAt || started < startedAt)) startedAt = started;
    const finished = timestampIso(envelope.testRunFinished?.timestamp);
    if (finished && (!finishedAt || finished > finishedAt)) {
      finishedAt = finished;
    }
  }
  return {
    ...(environment ? { environment } : {}),
    ...(startedAt ? { startedAt } : {}),
    ...(finishedAt ? { finishedAt } : {}),
  };
}

interface ScenarioDetailFields {
  line?: number;
  column?: number;
  rule?: string;
  backgrounds?: string[];
  retries?: number;
}

function scenarioDetailFields(
  index: RunIndex,
  pickle: Pickle,
  feature: Feature | undefined,
  latestId: string,
  backgroundsFor: (
    feature: Feature | undefined,
    rule: Rule | undefined,
  ) => string[],
): ScenarioDetailFields {
  const fields: ScenarioDetailFields = {};
  const line = positiveInteger(pickle.location?.line);
  if (line !== undefined) {
    fields.line = line;
    const column = positiveInteger(pickle.location?.column);
    if (column !== undefined) fields.column = column;
  }
  const node = scenarioNodeFor(index, pickle);
  const rule = node?.rule ? sanitizeLabelText(node.rule.name) : undefined;
  if (rule) fields.rule = rule;
  const backgrounds = backgroundsFor(feature, node?.rule);
  if (backgrounds.length > 0) fields.backgrounds = backgrounds;
  const retries = earlierExecutedStarts(index, pickle.id, latestId).length;
  if (retries > 0) fields.retries = retries;
  return fields;
}

interface FlakyFields {
  executed: boolean;
  status: SummaryStatus;
  tags: readonly string[];
  attempt: number;
}

function isFlakyScenario(scenario: FlakyFields): boolean {
  return (
    scenario.executed &&
    scenario.status !== 'skipped' &&
    (scenario.tags.includes('@flaky') ||
      (scenario.attempt > 0 && scenario.status === 'passed'))
  );
}

/** The shared flaky proxy used by details summaries and history runs. */
export function countFlakyScenarios(scenarios: readonly FlakyFields[]): number {
  let count = 0;
  for (const scenario of scenarios) {
    if (isFlakyScenario(scenario)) count += 1;
  }
  return count;
}

export interface SummarizeIndexOptions {
  details?: boolean;
  skippedAttachments?: number;
  envelopes?: readonly Envelope[];
}

/**
 * Builds a stable, renderer-independent summary from Cucumber Messages.
 * This is the machine-readable contract for agents and CI tools.
 */
export function summarizeEnvelopes(
  input: Envelope[],
  comparison?: BaselineComparison,
): ReportSummary {
  return summarizeIndex(indexRun(sanitizeEnvelopes(input)), comparison);
}

/** Builds the summary from an index already reduced from sanitized envelopes. */
export function summarizeIndex(
  index: RunIndex,
  comparison?: BaselineComparison,
  options: SummarizeIndexOptions = {},
): ReportSummary {
  const details = options.details === true;
  const metadata =
    details && options.envelopes ? runMetadata(options.envelopes) : {};
  const scenarioCounts = emptyCounts();
  const stepCounts = emptyCounts();
  const scenarios: SummaryScenario[] = [];
  const countedAttachments = new Set<Attachment>();
  const featureSet = new Set<Feature>();
  const featureUris = featureDocumentUris(index);
  const syntheticFeatureKeys = new Set<string>();
  const backgroundCache = new Map<Feature | Rule, string[]>();
  const backgroundsFor = (
    feature: Feature | undefined,
    rule: Rule | undefined,
  ): string[] => {
    const labels: string[] = [];
    for (const key of [feature, rule]) {
      if (!key) continue;
      let cached = backgroundCache.get(key);
      if (!cached) {
        cached = backgroundLabelsOf(key.children);
        backgroundCache.set(key, cached);
      }
      labels.push(...cached);
    }
    return labels.slice(0, MAX_DETAIL_BACKGROUNDS);
  };
  let totalDuration = 0;

  for (const pickle of index.pickles.values()) {
    const testCases = index.testCasesByPickle.get(pickle.id) ?? [];
    const testSteps = testCases.flatMap((testCase) => testCase.testSteps);
    const started = index.attempts.get(pickle.id);
    // Never-started pickles stay pruned from entries and counts.
    if (!started) continue;
    const finished = index.results.get(started.id) ?? [];
    const resultByStep = new Map(
      finished.map((entry) => [entry.testStepId, entry.testStepResult]),
    );
    const feature = featureForPickle(index, pickle);
    const synthetic = feature ? undefined : featurelessSource(pickle.uri);
    if (feature) featureSet.add(feature);
    else if (synthetic) syntheticFeatureKeys.add(synthetic.key);
    const featureName = featureNameForPickle(featureUris, feature, pickle.uri);
    const pickleSteps = new Map(
      (pickle.steps ?? []).map((step) => [step.id, step]),
    );

    const steps: SummaryStep[] = [];
    for (const testStep of testSteps) {
      const result = resultByStep.get(testStep.id);
      if (!result) continue;
      const message = stepResultMessage(result);

      if (testStep.pickleStepId) {
        const pickleStep = pickleSteps.get(testStep.pickleStepId);
        const astNodeId = pickleStep?.astNodeIds[0];
        const status = toStatus(result.status);
        const stepSuggestions =
          status === 'undefined'
            ? (index.suggestions.get(testStep.pickleStepId) ?? [])
            : [];
        const definitionIds =
          status === 'ambiguous' && Array.isArray(testStep.stepDefinitionIds)
            ? testStep.stepDefinitionIds
            : [];
        const stepMatches = definitionIds
          .map((id) => index.definitions.get(id))
          .filter((definition): definition is RunStepDefinition =>
            Boolean(definition),
          )
          .map(({ pattern, uri, line }) => {
            const display = displayUri(uri);
            return {
              pattern,
              ...(display
                ? line
                  ? { source: `${display}:${line}` }
                  : { source: display }
                : {}),
            };
          });
        steps.push({
          keyword: astNodeId
            ? (index.steps.get(astNodeId)?.keyword ?? '').trim()
            : '',
          text: pickleStep?.text ?? '',
          status,
          durationMs: durationMs(result.duration),
          ...(message ? { message: stripAnsi(message) } : {}),
          ...(stepSuggestions.length > 0
            ? { suggestions: stepSuggestions }
            : {}),
          ...(stepMatches.length > 0 ? { definitions: stepMatches } : {}),
        });
      } else if (testStep.hookId) {
        const hook = index.hooks.get(testStep.hookId);
        steps.push({
          keyword: 'Hook',
          text: hook?.type ?? 'hook',
          ...(hook?.name ? { name: hook.name } : {}),
          status: toStatus(result.status),
          durationMs: durationMs(result.duration),
          ...(message ? { message: stripAnsi(message) } : {}),
        });
      }
    }

    const status = scenarioStatus(
      finished.map((entry) => entry.testStepResult),
    );
    const executed = finished.length > 0;
    const example = exampleCoordinateFor(index, pickle);
    const change = comparison?.changes.get(pickle.id);
    const scenarioDuration = steps.reduce(
      (sum, step) => sum + step.durationMs,
      0,
    );
    const selectedCase = index.testCases.get(started.testCaseId);
    const scenarioAttachments =
      executed && selectedCase
        ? renderedCaseAttachments(index, selectedCase, started.id)
        : [];
    for (const attachment of scenarioAttachments)
      countedAttachments.add(attachment);

    if (executed) {
      countStatus(scenarioCounts, status);
      for (const step of steps) countStatus(stepCounts, step.status);
    }
    totalDuration += scenarioDuration;

    const attempt = started.attempt ?? 0;
    const tags = (pickle.tags ?? []).map((tag) => tag.name);
    const flaky =
      details && isFlakyScenario({ executed, status, tags, attempt });
    scenarios.push({
      name: pickle.name ?? '',
      uri: displayUri(pickle.uri ?? ''),
      feature: featureName,
      status,
      executed,
      ...(change ? { change } : {}),
      durationMs: finiteDuration(scenarioDuration),
      attempt,
      ...(example ? { example } : {}),
      ...(details
        ? scenarioDetailFields(
            index,
            pickle,
            feature,
            started.id,
            backgroundsFor,
          )
        : {}),
      ...(flaky ? { flaky: true as const } : {}),
      tags,
      attachments: scenarioAttachments.length,
      steps,
    });
  }

  scenarios.sort(
    (a, b) => compareText(a.uri, b.uri) || compareText(a.name, b.name),
  );

  const runHookResults: TestStepResult[] = [];
  for (const start of index.runHookStarts.values()) {
    const result = index.runHookFinishes.get(start.id)?.result;
    if (result) runHookResults.push(result);
  }
  const runHookStatus = scenarioStatus(runHookResults);
  totalDuration += runHookResults.reduce(
    (sum, result) => sum + durationMs(result.duration),
    0,
  );

  const executedScenarios = scenarios.filter((scenario) => scenario.executed);
  const scenarioOverall = worstExecutedStatus(executedScenarios);
  const overall =
    executedScenarios.length === 0
      ? runHookStatus === 'failed'
        ? 'failed'
        : 'unknown'
      : statusSeverity(runHookStatus) > statusSeverity(scenarioOverall)
        ? runHookStatus
        : scenarioOverall;

  // The run total is the union of rendered scenario attachments, attachments
  // on run-hook starts present in the stream, and run-level attachments.
  for (const start of index.runHookStarts.keys()) {
    for (const attachment of index.runHookAttachments.get(start) ?? []) {
      countedAttachments.add(attachment);
    }
  }
  for (const attachment of index.runAttachments) {
    countedAttachments.add(attachment);
  }
  const renderedAttachments = [...countedAttachments];

  const base: Pick<
    ReportSummary,
    'schemaVersion' | 'status' | 'durationMs' | 'counts' | 'attachments'
  > = {
    schemaVersion: SUMMARY_SCHEMA_VERSION,
    status: overall,
    durationMs: finiteDuration(totalDuration),
    counts: {
      features: featureSet.size + syntheticFeatureKeys.size,
      scenarios: scenarioCounts,
      steps: stepCounts,
    },
    attachments: {
      total: renderedAttachments.length,
      bytes: renderedAttachments.reduce(
        (sum, attachment) => sum + attachmentBytes(attachment),
        0,
      ),
    },
  };
  if (!details) {
    return {
      ...base,
      ...(comparison ? { baseline: comparison.block } : {}),
      scenarios,
    };
  }
  return {
    ...base,
    warnings: { skippedAttachments: options.skippedAttachments ?? 0 },
    ...(metadata.environment ? { environment: metadata.environment } : {}),
    ...(metadata.startedAt ? { startedAt: metadata.startedAt } : {}),
    ...(metadata.finishedAt ? { finishedAt: metadata.finishedAt } : {}),
    flaky: countFlakyScenarios(scenarios),
    ...(comparison ? { baseline: comparison.block } : {}),
    scenarios,
  };
}

/**
 * The current-run identity rows the baseline matcher compares against. The
 * fields and the example coordinate come from the same helpers as the summary,
 * so the report, summary and matcher cannot drift.
 */
export function scenarioIdentities(index: RunIndex): SummaryScenarioIdentity[] {
  const rows: SummaryScenarioIdentity[] = [];
  const featureUris = featureDocumentUris(index);
  for (const pickle of index.pickles.values()) {
    const started = index.attempts.get(pickle.id);
    if (!started) continue;
    const finished = index.results.get(started.id) ?? [];
    const feature = featureForPickle(index, pickle);
    const example = exampleCoordinateFor(index, pickle);
    rows.push({
      id: pickle.id,
      feature: featureNameForPickle(featureUris, feature, pickle.uri),
      name: pickle.name ?? '',
      uri: displayUri(pickle.uri ?? ''),
      status: scenarioStatus(finished.map((entry) => entry.testStepResult)),
      executed: finished.length > 0,
      ...(example ? { example } : {}),
    });
  }
  return rows;
}
