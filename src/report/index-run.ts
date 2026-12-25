import type {
  Attachment,
  Background,
  Ci,
  Envelope,
  Examples,
  Feature,
  FeatureChild,
  Hook,
  Pickle,
  Rule,
  RuleChild,
  Scenario,
  Step,
  TestCase,
  TestCaseStarted,
  TestRunHookFinished,
  TestRunHookStarted,
  TestStepFinished,
} from '@cucumber/messages';
import { displayUri } from '../display-path.js';
import { isSyntheticBackground } from '../input/background.js';
import { sanitizeSingleLineText, truncateCodePoints } from '../text.js';
import { positiveInteger } from '../validation.js';
import { outlineCoordinate } from './facts.js';

const MAX_DETAIL_LABEL = 200;
export const MAX_DETAIL_BACKGROUNDS = 20;

export interface FeaturelessSource {
  key: string;
  name: string;
}

/**
 * Shared synthetic-feature identity for Messages without a feature document:
 * raw URI, else one shared fallback key for missing or empty URIs; the display
 * name is the display URI or `Feature` when empty.
 */
export function featurelessSource(uri: unknown): FeaturelessSource {
  const raw = typeof uri === 'string' ? uri : '';
  const display = displayUri(raw);
  return { key: raw, name: display || 'Feature' };
}

/**
 * Shared feature lookup for real Gherkin documents: scenario AST id first,
 * then the first feature document registered for the raw pickle URI.
 */
export function featureForPickle(
  index: RunIndex,
  pickle: Pickle,
  scenarioId: string = pickle.astNodeIds?.[0] ?? '',
): Feature | undefined {
  return (
    index.featureByScenarioId.get(scenarioId) ??
    index.featuresByUri.get(pickle.uri ?? '')
  );
}

/**
 * Shared feature name for report rows, summary rows and baseline identity:
 * a real feature keeps any non-blank name; missing, empty or whitespace-only
 * real names and featureless pickles use displayUri(uri) or `Feature`.
 */
function featureNameFor(feature: Feature | undefined, uri: unknown): string {
  const name = feature?.name;
  return typeof name === 'string' && name.trim()
    ? name
    : featurelessSource(uri).name;
}

/** First feature-document URI per real feature, matching featureDocuments. */
export function featureDocumentUris(index: RunIndex): Map<Feature, string> {
  return new Map(
    index.featureDocuments.map((document) => [document.feature, document.uri]),
  );
}

/**
 * Shared display name for a pickle row: a real feature resolves its fallback
 * URI from its feature document, so every row agrees with the heading even
 * when pickles carry other URIs; featureless rows use the pickle URI.
 */
export function featureNameForPickle(
  featureUris: ReadonlyMap<Feature, string>,
  feature: Feature | undefined,
  pickleUri: unknown,
): string {
  return featureNameFor(
    feature,
    feature ? featureUris.get(feature) : pickleUri,
  );
}

export function timestampIso(timestamp: unknown): string | undefined {
  if (!timestamp || typeof timestamp !== 'object') return undefined;
  const { seconds, nanos } = timestamp as {
    seconds?: unknown;
    nanos?: unknown;
  };
  if (
    typeof seconds !== 'number' ||
    !Number.isSafeInteger(seconds) ||
    seconds <= 0 ||
    typeof nanos !== 'number' ||
    !Number.isInteger(nanos) ||
    nanos < 0 ||
    nanos > 999_999_999
  ) {
    return undefined;
  }
  const milliseconds = seconds * 1000 + nanos / 1_000_000;
  if (!(milliseconds > 0)) return undefined;
  const date = new Date(milliseconds);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

const ABSOLUTE_PATH_IN_TEXT =
  /%2f|%5c|file:\/\/|(?:^|[^\w])(?:[a-z]:[\\/]|home[\\/]|users[\\/]|documents and settings[\\/])|(?:^|[^\w/])\/(?!\/|script\b)(?=\S)|(?:^|[^\w:])\/\//i;

export function sanitizeLabelText(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const clean = sanitizeSingleLineText(value);
  return clean
    ? truncateCodePoints(clean, MAX_DETAIL_LABEL) || undefined
    : undefined;
}

export function sanitizeMetadataText(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const display = displayUri(value);
  return display && !ABSOLUTE_PATH_IN_TEXT.test(display) ? display : undefined;
}

export function productLabel(
  product: { name?: unknown; version?: unknown } | undefined,
): string | undefined {
  if (!product || typeof product !== 'object') return undefined;
  const label = [
    sanitizeMetadataText(product.name),
    sanitizeMetadataText(product.version),
  ]
    .filter(Boolean)
    .join(' ');
  return label || undefined;
}

export function hasRawCiFields(ci: Ci | undefined): boolean {
  if (!ci || typeof ci !== 'object') return false;
  const git = ci.git;
  return [
    ci.name,
    ci.url,
    ci.buildNumber,
    git?.remote,
    git?.revision,
    git?.branch,
    git?.tag,
  ].some((value) => typeof value === 'string' && !!value);
}

export interface SanitizedCiFields {
  name?: string;
  url?: string;
  remote?: string;
  revision?: string;
  branch?: string;
  tag?: string;
}

export function sanitizeCiFields(
  ci: Ci | undefined,
): SanitizedCiFields | undefined {
  if (!ci || typeof ci !== 'object') return undefined;
  const git = ci.git;
  const fields: Array<[keyof SanitizedCiFields, string | undefined]> = [
    ['name', ci.name],
    ['url', ci.url],
    ['remote', git?.remote],
    ['revision', git?.revision],
    ['branch', git?.branch],
    ['tag', git?.tag],
  ];
  const result: SanitizedCiFields = {};
  for (const [key, raw] of fields) {
    const value = sanitizeMetadataText(raw);
    if (value) result[key] = value;
  }
  return Object.keys(result).length > 0 ? result : undefined;
}

/**
 * Shared CI URL policy for the report model, HTML and `--details` summary:
 * reject raw control/line-break characters before sanitizing, then accept only
 * credential-free absolute http(s) URLs as normalized `url.href`.
 */
export function safeCiUrl(value: unknown): string | undefined {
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

/**
 * Shared definition source formatter: canonical display URI plus `:line` only
 * for a positive safe integer line; omitted when the display URI is empty.
 */
export function definitionSourceOf(
  uri: string,
  line?: number,
): string | undefined {
  const display = displayUri(uri);
  if (!display) return undefined;
  const positive = positiveInteger(line);
  return positive !== undefined ? `${display}:${positive}` : display;
}

interface RunFeatureDocument {
  feature: Feature;
  uri: string;
}

interface RunScenarioNode {
  scenario: Scenario;
  rule?: Rule;
}

interface RunOutlineExample {
  uri: string;
  scenario: Scenario;
  examples: Examples;
  examplesIndex: number;
  exampleIndex: number;
}

interface RunSuggestion {
  language?: string;
  code: string;
}

export interface RunStepDefinition {
  pattern: string;
  uri: string;
  line?: number;
}

export function outlineExampleFor(
  index: RunIndex,
  pickle: Pickle,
): RunOutlineExample | undefined {
  const astIds = pickle.astNodeIds ?? [];
  const candidate = astIds.length
    ? index.outlineRows.get(astIds.at(-1) ?? '')
    : undefined;
  return candidate &&
    astIds.includes(candidate.scenario.id) &&
    (!candidate.uri || !pickle.uri || candidate.uri === pickle.uri)
    ? candidate
    : undefined;
}

export function scenarioNodeFor(
  index: RunIndex,
  pickle: Pickle,
): RunScenarioNode | undefined {
  const outline = outlineExampleFor(index, pickle);
  return index.scenarioTree.get(
    outline?.scenario.id ?? (pickle.astNodeIds ?? [])[0] ?? '',
  );
}

export function exampleCoordinateFor(
  index: RunIndex,
  pickle: Pickle,
): string | undefined {
  const row = outlineExampleFor(index, pickle);
  return row ? outlineCoordinate(row) : undefined;
}

export function realBackgrounds(
  children: readonly (FeatureChild | RuleChild)[] | undefined,
): Background[] {
  const rows: Background[] = [];
  for (const child of children ?? []) {
    if (child.background && !isSyntheticBackground(child.background)) {
      rows.push(child.background);
    }
  }
  return rows;
}

export function backgroundLabelsOf(
  children: readonly (FeatureChild | RuleChild)[] | undefined,
): string[] {
  const labels: string[] = [];
  for (const background of realBackgrounds(children)) {
    const label =
      sanitizeLabelText(background.name) ??
      sanitizeLabelText(background.description);
    if (!label) continue;
    labels.push(label);
    if (labels.length >= MAX_DETAIL_BACKGROUNDS) break;
  }
  return labels;
}

export function earlierExecutedStarts(
  index: RunIndex,
  pickleId: string,
  latestId: string,
): TestCaseStarted[] {
  const starts: TestCaseStarted[] = [];
  for (const start of index.allAttempts.get(pickleId) ?? []) {
    if (start.id === latestId) continue;
    if ((index.results.get(start.id) ?? []).length > 0) starts.push(start);
  }
  return starts;
}

/**
 * Shared projection of the Cucumber Messages envelopes used by both the report
 * model and the machine-readable summary. Each consumer applies its own
 * presentation policy on top; the index only keeps facts both need.
 */
export interface RunIndex {
  /** Unique feature documents in first-appearance order. */
  featureDocuments: RunFeatureDocument[];
  /** First feature per raw URI; shared fallback for unmatched pickles. */
  featuresByUri: Map<string, Feature>;
  /** Last feature per AST scenario id. */
  featureByScenarioId: Map<string, Feature>;
  /** Last AST scenario node per id, with its rule. */
  scenarioTree: Map<string, RunScenarioNode>;
  /** Last examples row per AST id. */
  outlineRows: Map<string, RunOutlineExample>;
  /** Last AST step per id. */
  steps: Map<string, Step>;
  pickles: Map<string, Pickle>;
  testCases: Map<string, TestCase>;
  testCasesByPickle: Map<string, TestCase[]>;
  /** Latest started attempt per pickle id. */
  attempts: Map<string, TestCaseStarted>;
  /** Every started attempt per pickle id, in envelope order. */
  allAttempts: Map<string, TestCaseStarted[]>;
  results: Map<string, TestStepFinished[]>;
  hooks: Map<string, Hook>;
  runHookStarts: Map<string, TestRunHookStarted>;
  runHookFinishes: Map<string, TestRunHookFinished>;
  /** Attachments without a test-run hook owner, grouped by test case start id. */
  caseAttachments: Map<string, Attachment[]>;
  /** Attachments owned by a test-run hook start. */
  runHookAttachments: Map<string, Attachment[]>;
  /** Attachments without a test case or run-hook owner. */
  runAttachments: Attachment[];
  suggestions: Map<string, RunSuggestion[]>;
  definitions: Map<string, RunStepDefinition>;
}

function latestAttempt(
  candidates: readonly TestCaseStarted[],
): TestCaseStarted | undefined {
  return candidates.reduce<TestCaseStarted | undefined>(
    (current, candidate) => {
      if (!current) return candidate;
      const cAttempt = candidate.attempt ?? 0;
      const currentAttempt = current.attempt ?? 0;
      if (cAttempt > currentAttempt) return candidate;
      if (cAttempt < currentAttempt) return current;
      const cSeconds = candidate.timestamp?.seconds ?? 0;
      const currentSeconds = current.timestamp?.seconds ?? 0;
      if (cSeconds !== currentSeconds)
        return cSeconds > currentSeconds ? candidate : current;
      const cNanos = candidate.timestamp?.nanos ?? 0;
      const currentNanos = current.timestamp?.nanos ?? 0;
      // A full attempt and timestamp tie selects the later envelope in input
      // order, so the adapter, model and summary agree on the final start.
      return cNanos >= currentNanos ? candidate : current;
    },
    undefined,
  );
}

/**
 * The attachments the report renders for one executed start: those without a
 * test step id, plus those on a pickle or hook step that has a result. The
 * summary counts the same set.
 */
export function renderedCaseAttachments(
  index: RunIndex,
  testCase: TestCase,
  startedId: string,
): Attachment[] {
  const results = index.results.get(startedId);
  if (!results || results.length === 0) return [];
  const resultStepIds = new Set(results.map((entry) => entry.testStepId));
  const renderedStepIds = new Set<string>();
  for (const testStep of testCase.testSteps) {
    if (
      (testStep.pickleStepId || testStep.hookId) &&
      resultStepIds.has(testStep.id)
    ) {
      renderedStepIds.add(testStep.id);
    }
  }
  return (index.caseAttachments.get(startedId) ?? []).filter(
    (attachment) =>
      !attachment.testStepId || renderedStepIds.has(attachment.testStepId),
  );
}

function indexFeature(index: RunIndex, feature: Feature, uri: string): void {
  const visit = (
    children: readonly (FeatureChild | RuleChild)[],
    rule?: Rule,
  ): void => {
    for (const child of children) {
      if (child.background) {
        for (const step of child.background.steps ?? []) {
          index.steps.set(step.id, step);
        }
      }
      if (child.scenario) {
        const scenario = child.scenario;
        index.scenarioTree.set(scenario.id, {
          scenario,
          ...(rule ? { rule } : {}),
        });
        index.featureByScenarioId.set(scenario.id, feature);
        for (const step of scenario.steps ?? []) {
          index.steps.set(step.id, step);
        }
        (scenario.examples ?? []).forEach((examples, examplesIndex) => {
          (examples.tableBody ?? []).forEach((row, exampleIndex) => {
            index.outlineRows.set(row.id, {
              uri,
              scenario,
              examples,
              examplesIndex,
              exampleIndex,
            });
          });
        });
      }
      if ('rule' in child && child.rule) {
        visit(child.rule.children ?? [], child.rule);
      }
    }
  };
  visit(feature.children ?? []);
}

/** Builds the shared envelope index in one pass over a run's messages. */
export function indexRun(envelopes: Envelope[]): RunIndex {
  const index: RunIndex = {
    featureDocuments: [],
    featuresByUri: new Map(),
    featureByScenarioId: new Map(),
    scenarioTree: new Map(),
    outlineRows: new Map(),
    steps: new Map(),
    pickles: new Map(),
    testCases: new Map(),
    testCasesByPickle: new Map(),
    attempts: new Map(),
    allAttempts: new Map(),
    results: new Map(),
    hooks: new Map(),
    runHookStarts: new Map(),
    runHookFinishes: new Map(),
    caseAttachments: new Map(),
    runHookAttachments: new Map(),
    runAttachments: [],
    suggestions: new Map(),
    definitions: new Map(),
  };
  const seenFeatures = new Set<Feature>();
  const startedByTestCase = new Map<string, TestCaseStarted[]>();

  for (const envelope of envelopes) {
    if (envelope.gherkinDocument?.feature) {
      const feature = envelope.gherkinDocument.feature;
      const uri = envelope.gherkinDocument.uri ?? '';
      if (!index.featuresByUri.has(uri)) {
        index.featuresByUri.set(uri, feature);
      }
      if (!seenFeatures.has(feature)) {
        seenFeatures.add(feature);
        index.featureDocuments.push({ feature, uri });
      }
      indexFeature(index, feature, uri);
    }
    if (envelope.pickle) index.pickles.set(envelope.pickle.id, envelope.pickle);
    if (envelope.testCase) {
      const testCase = envelope.testCase;
      index.testCases.set(testCase.id, testCase);
      const list = index.testCasesByPickle.get(testCase.pickleId) ?? [];
      list.push(testCase);
      index.testCasesByPickle.set(testCase.pickleId, list);
    }
    if (envelope.testCaseStarted) {
      const started = envelope.testCaseStarted;
      const list = startedByTestCase.get(started.testCaseId) ?? [];
      list.push(started);
      startedByTestCase.set(started.testCaseId, list);
    }
    if (envelope.hook) index.hooks.set(envelope.hook.id, envelope.hook);
    if (envelope.testRunHookStarted) {
      index.runHookStarts.set(
        envelope.testRunHookStarted.id,
        envelope.testRunHookStarted,
      );
    }
    if (envelope.testRunHookFinished) {
      index.runHookFinishes.set(
        envelope.testRunHookFinished.testRunHookStartedId,
        envelope.testRunHookFinished,
      );
    }
    if (envelope.testStepFinished) {
      const list =
        index.results.get(envelope.testStepFinished.testCaseStartedId) ?? [];
      list.push(envelope.testStepFinished);
      index.results.set(envelope.testStepFinished.testCaseStartedId, list);
    }
    if (envelope.attachment) {
      const attachment = envelope.attachment;
      const startedId = attachment.testCaseStartedId;
      const runHookId = attachment.testRunHookStartedId;
      if (runHookId) {
        const list = index.runHookAttachments.get(runHookId) ?? [];
        list.push(attachment);
        index.runHookAttachments.set(runHookId, list);
      } else {
        const id = startedId ?? '';
        const list = index.caseAttachments.get(id) ?? [];
        list.push(attachment);
        index.caseAttachments.set(id, list);
      }
    }
    if (envelope.suggestion) {
      const snippets = Array.isArray(envelope.suggestion.snippets)
        ? envelope.suggestion.snippets
        : [];
      const list = snippets
        .filter((snippet) => typeof snippet?.code === 'string')
        .map((snippet) => ({
          ...(typeof snippet.language === 'string' && snippet.language
            ? { language: snippet.language }
            : {}),
          code: snippet.code,
        }));
      if (list.length > 0) {
        index.suggestions.set(envelope.suggestion.pickleStepId, list);
      }
    }
    if (envelope.stepDefinition) {
      const pattern = envelope.stepDefinition.pattern;
      if (typeof pattern?.source === 'string') {
        const reference = envelope.stepDefinition.sourceReference;
        const uri = typeof reference?.uri === 'string' ? reference.uri : '';
        const line =
          typeof reference?.location?.line === 'number'
            ? reference.location.line
            : undefined;
        index.definitions.set(envelope.stepDefinition.id, {
          pattern: pattern.source,
          uri,
          ...(line !== undefined ? { line } : {}),
        });
      }
    }
  }

  for (const pickle of index.pickles.values()) {
    const candidates = (index.testCasesByPickle.get(pickle.id) ?? []).flatMap(
      (testCase) => startedByTestCase.get(testCase.id) ?? [],
    );
    const latest = latestAttempt(candidates);
    if (latest) index.attempts.set(pickle.id, latest);
  }
  // A second pass keeps every start in envelope order, independent of how many
  // test cases or pickles a producer interleaves.
  for (const envelope of envelopes) {
    const started = envelope.testCaseStarted;
    if (!started) continue;
    const pickleId = index.testCases.get(started.testCaseId)?.pickleId;
    if (!pickleId) continue;
    const list = index.allAttempts.get(pickleId) ?? [];
    list.push(started);
    index.allAttempts.set(pickleId, list);
  }
  index.runAttachments = index.caseAttachments.get('') ?? [];

  return index;
}
