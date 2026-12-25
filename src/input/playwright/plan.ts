import type {
  Feature,
  FeatureChild,
  Pickle,
  PickleStep,
  Rule,
  RuleChild,
  Scenario,
  Step,
  TestCase,
  TestStep,
} from '@cucumber/messages';
import { attachmentsForResult } from './attachments.js';
import {
  FAILED,
  attemptSteps,
  canonicalSteps,
  errorText,
  fileUri,
  imageAttachmentsOf,
  location,
  pickleLocation,
  resultErrorText,
  stripTrailingTags,
  timestampOf,
} from './paths.js';
import {
  FAILED_STATUSES,
  KNOWN_ANNOTATIONS,
  type FeaturePlan,
  type PlanContext,
  type PlaywrightSpec,
  type PlaywrightSuite,
  type PlaywrightTest,
  type RulePlan,
  type ScenarioPlan,
} from './types.js';
import { invalid, isObject, validateError } from './validate.js';

// Resolve or create the feature for one spec's project/file pair. Feature URI
// shapes (encoded name segments keep the URI safe and unique):
// - project mode: `playwright://<id>/<project>`, else
//   `playwright://<id>/file/<file>`;
// - file mode: `playwright://<id>/<project › file>/<file>`, else
//   `playwright://<id>/file/<file>`. The extra file segment keeps project `a`
//   with `b/c.spec.ts` distinct from project `a/b` with `c.spec.ts`.
// Locals stay compact for the bundle ceiling: g is the file-mode flag, p the
// file path (normalized in file mode), n the sanitized feature name, f the
// sanitized file part, e encodeURIComponent, u the URI key and x the cached or
// newly created feature.
function group(
  context: PlanContext,
  project: string | undefined,
  file: string,
): FeaturePlan {
  const g = context.g;
  const p = g ? fileUri(file, context.inputDir) : file;
  // Each lone UTF-16 surrogate becomes one U+FFFD. Replacement preserves
  // UTF-16 length, and the ` › ` separator keeps project and file surrogates
  // from pairing across the boundary, so `n` still ends with `p.length` code
  // units of sanitized file text.
  const n = (g && project ? `${project} › ${p}` : project || p).replaceAll(
    /[\uD800-\uDFFF]/gu,
    '\uFFFD',
  );
  // Suffix invariant above: the last p.length code units of n are the
  // sanitized file part used as the second URI segment in file mode.
  const f = n.slice(n.length - p.length);
  const e = encodeURIComponent;
  const u = `playwright://${context.idPrefix}/${
    g && project ? `${e(n)}/${e(f)}` : `${g || !project ? 'file/' : ''}${e(n)}`
  }`;
  let x = context.features.get(u);
  if (x) return x;
  x = { name: n, uri: u, rules: new Map(), order: [] };
  context.features.set(u, x);
  context.featureOrder.push(x);
  return x;
}

function ruleFor(
  context: PlanContext,
  feature: FeaturePlan,
  name: string,
): RulePlan {
  const existing = feature.rules.get(name);
  if (existing) return existing;
  const rule: RulePlan = {
    id: context.nextId('rule'),
    name,
    scenarios: [],
  };
  feature.rules.set(name, rule);
  feature.order.push(rule);
  return rule;
}

async function scenarioPlan(
  context: PlanContext,
  feature: FeaturePlan,
  spec: PlaywrightSpec,
  test: PlaywrightTest,
  describes: string[],
  inheritedFile: string | undefined,
): Promise<ScenarioPlan> {
  const file = fileUri(inheritedFile, context.inputDir);
  // File mode already names each feature by its file, so rules are the
  // describe path alone (falling back to the file); project mode prefixes the
  // file to the describe path.
  const rule = ruleFor(
    context,
    feature,
    [context.g ? '' : stripTrailingTags(file), ...describes]
      .filter(Boolean)
      .join(' › ') || file,
  );
  const name =
    stripTrailingTags(spec.title) || `Test ${rule.scenarios.length + 1}`;
  const results = test.results;
  const finalIndex =
    results.length > 0
      ? results.reduce((best, candidate, index) => {
          const bestResult = results[best];
          return bestResult !== undefined && candidate.retry >= bestResult.retry
            ? index
            : best;
        }, 0)
      : -1;
  const final = finalIndex >= 0 ? results[finalIndex] : undefined;
  const finalStatus = final?.status;
  // A skip marker never overrides a final failed or passed result.
  const skipped =
    finalStatus === 'skipped' ||
    (finalStatus === undefined &&
      (test.status === 'skipped' || test.expectedStatus === 'skipped'));
  const failedFinal =
    finalStatus !== undefined && FAILED_STATUSES.has(finalStatus);
  const passedFinal = finalStatus === 'passed';
  const expectsFailure = test.expectedStatus === 'failed';
  const expectedFailure =
    failedFinal &&
    test.expectedStatus !== 'skipped' &&
    (test.status === 'expected' || expectsFailure);
  const unexpectedPass =
    passedFinal &&
    (test.status === 'unexpected' ||
      expectsFailure ||
      test.expectedStatus === 'skipped');
  const flakyPass = passedFinal && test.status === 'flaky';
  const unexpectedPassMessage =
    test.expectedStatus === 'skipped'
      ? 'Unexpected pass: expected to be skipped, but passed.'
      : 'Unexpected pass: expected to fail, but passed.';

  const mode = expectedFailure
    ? 'expected-failure'
    : unexpectedPass
      ? 'unexpected-pass'
      : skipped
        ? 'skipped'
        : 'normal';
  const canonical = canonicalSteps(
    final,
    mode,
    context.inputDir,
    unexpectedPassMessage,
  );

  const tagNames: string[] = [];
  const addTag = (value: string): void => {
    const tagName = value.startsWith('@') ? value : `@${value}`;
    if (tagName.length > 1 && !tagNames.includes(tagName))
      tagNames.push(tagName);
  };
  for (const tag of spec.tags) addTag(tag);
  for (const annotation of test.annotations) {
    if (KNOWN_ANNOTATIONS.has(annotation.type.toLowerCase())) {
      addTag(annotation.type);
    }
  }
  if (expectedFailure) addTag('expected-failure');
  if (unexpectedPass) addTag('unexpected-pass');
  if (flakyPass) addTag('flaky');

  const descriptionParts = test.annotations.map((annotation) =>
    annotation.description
      ? `Annotation: ${annotation.type} - ${annotation.description}`
      : `Annotation: ${annotation.type}`,
  );
  if (expectedFailure) {
    const text = resultErrorText(final, context.inputDir);
    if (text) descriptionParts.push(text);
  }
  if (unexpectedPass) {
    descriptionParts.push(unexpectedPassMessage);
  }

  const scenarioId = context.nextId('scenario');
  const stepNodes: Step[] = canonical.map((step) => ({
    id: context.nextId('step'),
    location: location(spec.line),
    keyword: '',
    text: step.text,
  }));
  const scenario: Scenario = {
    id: scenarioId,
    location: location(spec.line, spec.column),
    tags: tagNames.map((tag) => ({
      id: context.nextId('tag'),
      name: tag,
      location: location(spec.line),
    })),
    keyword: 'Scenario',
    name,
    description: descriptionParts.join('\n\n'),
    steps: stepNodes,
    examples: [],
  };

  const pickleSteps: PickleStep[] = stepNodes.map((step) => ({
    id: context.nextId('pickle-step'),
    text: step.text,
    astNodeIds: [step.id],
  }));
  const pickle: Pickle = {
    id: context.nextId('pickle'),
    uri: file,
    location: pickleLocation(spec.line, spec.column),
    name,
    language: 'en',
    steps: pickleSteps,
    tags: scenario.tags.map((tag) => ({
      name: tag.name,
      astNodeId: tag.id,
    })),
    astNodeIds: [scenarioId],
  };
  const testSteps: TestStep[] = pickleSteps.map((step) => ({
    id: context.nextId('test-step'),
    pickleStepId: step.id,
  }));
  const testCase: TestCase = {
    id: context.nextId('test-case'),
    pickleId: pickle.id,
    testSteps,
    testRunStartedId: context.runId,
  };

  // Register before the attachment reads: scenario collection starts every
  // async plan up front, so a later push could otherwise reorder the report.
  const plan: ScenarioPlan = { scenario, pickle, testCase, attempts: [] };
  rule.scenarios.push(plan);
  if (results.length === 0) {
    plan.attempts.push({
      attempt: 0,
      timestamp: context.runTimestamp,
      steps: skipped ? canonical : [],
      attachments: [],
      skippedAttachments: 0,
      skippedEntries: [],
      willBeRetried: false,
    });
  } else {
    for (const [index, result] of results.entries()) {
      const isFinal = index === finalIndex;
      // Final attachments are planned first across every scenario. An earlier
      // attempt keeps only its image references; the retry probe reads at most
      // one after all final reads have spent the budget.
      const finalAttachments = isFinal
        ? await attachmentsForResult(result, context)
        : undefined;
      plan.attempts.push({
        attempt: result.retry,
        timestamp: timestampOf(result.startTime, context.runTimestamp),
        steps: isFinal ? canonical : attemptSteps(result, context.inputDir),
        attachments: finalAttachments?.attachments ?? [],
        skippedAttachments: finalAttachments?.skipped ?? 0,
        skippedEntries: finalAttachments?.skippedEntries ?? [],
        willBeRetried: index < results.length - 1,
        ...(isFinal ? {} : { retryImages: imageAttachmentsOf(result) }),
      });
    }
  }

  return plan;
}

export function collectScenarios(
  context: PlanContext,
  suite: PlaywrightSuite,
  describes: string[],
  file: string,
  inheritedFile: string | undefined,
): Array<() => Promise<void>> {
  const suiteFile = stripTrailingTags(suite.file ?? file);
  // The actual file named by the suite chain, if any; the fallback stays only
  // for a report where neither the spec nor a suite names a file.
  const suiteUriFile = suite.file
    ? stripTrailingTags(suite.file)
    : inheritedFile;
  const jobs: Array<() => Promise<void>> = [];

  for (const spec of suite.specs) {
    const specFile = stripTrailingTags(spec.file ?? suiteFile);
    const specUriFile = spec.file ? stripTrailingTags(spec.file) : suiteUriFile;
    for (const test of spec.tests) {
      const project = test.projectName || test.projectId;
      jobs.push(() =>
        scenarioPlan(
          context,
          group(context, project, specFile),
          spec,
          test,
          describes,
          specUriFile,
        ).then(() => undefined),
      );
    }
  }

  for (const child of suite.suites) {
    const title = stripTrailingTags(child.title ?? '');
    const childFile = stripTrailingTags(child.file ?? suiteFile);
    const nextDescribes =
      title && title !== suiteFile && title !== childFile
        ? [...describes, title]
        : describes;
    jobs.push(
      ...collectScenarios(
        context,
        child,
        nextDescribes,
        childFile,
        suiteUriFile,
      ),
    );
  }

  return jobs;
}

export function addErrorFeature(context: PlanContext, errors: unknown[]): void {
  if (errors.length === 0) return;
  const feature: FeaturePlan = {
    name: 'Playwright',
    uri: `playwright://${context.idPrefix}/errors`,
    rules: new Map(),
    order: [],
  };
  for (const [index, value] of errors.entries()) {
    if (!isObject(value)) {
      throw invalid(context.source, `errors[${index}] must be an object.`);
    }
    const error = validateError(value, context.source, `errors[${index}]`);
    const name = `Run error ${index + 1}`;
    const message =
      errorText(error, context.inputDir) ?? 'Playwright reported a run error.';
    const scenarioId = context.nextId('scenario');
    const stepId = context.nextId('step');
    const scenario: Scenario = {
      id: scenarioId,
      location: location(1),
      tags: [],
      keyword: 'Scenario',
      name,
      description: '',
      steps: [
        {
          id: stepId,
          location: location(1),
          keyword: '',
          text: 'Playwright error',
        },
      ],
      examples: [],
    };
    const pickleStep: PickleStep = {
      id: context.nextId('pickle-step'),
      text: 'Playwright error',
      astNodeIds: [stepId],
    };
    const pickle: Pickle = {
      id: context.nextId('pickle'),
      uri: `playwright://${context.idPrefix}/errors`,
      // The pseudo-file has no source line; the AST placeholder stays at 1.
      location: pickleLocation(),
      name,
      language: 'en',
      steps: [pickleStep],
      tags: [],
      astNodeIds: [scenarioId],
    };
    const testStep: TestStep = {
      id: context.nextId('test-step'),
      pickleStepId: pickleStep.id,
    };
    const testCase: TestCase = {
      id: context.nextId('test-case'),
      pickleId: pickle.id,
      testSteps: [testStep],
      testRunStartedId: context.runId,
    };
    const plan: ScenarioPlan = {
      scenario,
      pickle,
      testCase,
      attempts: [
        {
          attempt: 0,
          timestamp: context.runTimestamp,
          steps: [
            {
              text: 'Playwright error',
              durationMs: 0,
              status: FAILED,
              message,
            },
          ],
          attachments: [],
          skippedAttachments: 0,
          skippedEntries: [],
          willBeRetried: false,
        },
      ],
    };
    const rule = ruleFor(context, feature, 'Playwright');
    rule.scenarios.push(plan);
  }
  context.features.set('errors', feature);
  context.featureOrder.push(feature);
}

export function featureDocument(feature: FeaturePlan): Feature {
  const children: FeatureChild[] = feature.order.map((plan) => {
    const rule: Rule = {
      id: plan.id,
      location: location(1),
      tags: [],
      keyword: 'Rule',
      name: plan.name,
      description: '',
      children: plan.scenarios.map((scenario): RuleChild => ({
        scenario: scenario.scenario,
      })),
    };
    return { rule };
  });
  return {
    location: location(1),
    tags: [],
    language: 'en',
    keyword: 'Feature',
    name: feature.name,
    description: '',
    children,
  };
}
