import { realpath } from 'node:fs/promises';
import path from 'node:path';
import type {
  Attachment,
  Envelope,
  Meta,
  TestCaseStarted,
  TestStepResult,
} from '@cucumber/messages';
import {
  markRetryEvidence,
  recordSkippedAttachments,
} from '../report/attempt-diagnostics.js';
import { planRetryEvidence } from './playwright/attachments.js';
import {
  FAILED,
  addDuration,
  durationOf,
  stripTrailingTags,
  timestamp,
} from './playwright/paths.js';
import {
  addErrorFeature,
  collectScenarios,
  featureDocument,
} from './playwright/plan.js';
import type {
  PlanContext,
  PlaywrightJsonOptions,
  PlaywrightParseResult,
} from './playwright/types.js';
import {
  invalid,
  isObject,
  optionalNumber,
  optionalString,
  validateSuite,
} from './playwright/validate.js';

export type { PlaywrightJsonOptions, PlaywrightParseResult };

/**
 * Normalises a Playwright JSON reporter file into Cucumber Messages. It builds
 * the envelopes directly so retries stay separate attempts; the latest attempt
 * is the rendered result.
 */
export async function parsePlaywrightJson(
  parsed: unknown,
  source: string,
  options: PlaywrightJsonOptions = {},
): Promise<PlaywrightParseResult> {
  if (!isObject(parsed)) {
    throw invalid(source, 'expected a Playwright report object.');
  }
  if (!isObject(parsed.config)) {
    throw invalid(source, 'config must be an object.');
  }
  if (!isObject(parsed.stats)) {
    throw invalid(source, 'stats must be an object.');
  }
  if (parsed.suites !== undefined && !Array.isArray(parsed.suites)) {
    throw invalid(source, 'suites must be an array.');
  }
  if (parsed.errors !== undefined && !Array.isArray(parsed.errors)) {
    throw invalid(source, 'errors must be an array.');
  }

  const idPrefix = options.idPrefix ?? 'playwright';
  let counter = 0;
  const nextId = (kind: string): string => `${idPrefix}-${kind}-${counter++}`;
  const runId = nextId('run');

  const startTime = optionalString(parsed.stats, 'startTime', source, 'stats');
  const startMs = startTime ? Date.parse(startTime) : Number.NaN;
  const runTimestamp = timestamp(Number.isFinite(startMs) ? startMs : 0);
  const sourcePath = path.resolve(source);
  const inputDir = await realpath(sourcePath)
    .then((resolved) => path.dirname(resolved))
    .catch(() => path.dirname(sourcePath));
  let roots: string[];
  if (options.allowedRoots !== undefined) {
    roots = options.allowedRoots;
  } else {
    roots = [];
    for (const root of [inputDir, process.cwd()]) {
      try {
        roots.push(await realpath(root));
      } catch {
        roots.push(path.resolve(root));
      }
    }
  }

  const context: PlanContext = {
    source,
    idPrefix,
    inputDir,
    roots,
    nextId,
    totalAttachmentBytes: 0,
    allowRetryImages: options.allowRetryImages ?? true,
    g: options.playwrightGrouping === 'file',
    retryEvidenceBytes: 0,
    retryEvidenceImageUsed: false,
    features: new Map(),
    featureOrder: [],
    runId,
    runTimestamp,
    skippedAttachments: 0,
  };

  const suites = (parsed.suites ?? []) as unknown[];
  const rootsSuites = suites.map((suite, index) =>
    validateSuite(suite, source, `suites[${index}]`),
  );

  for (const suite of rootsSuites) {
    const file = stripTrailingTags(
      suite.file ?? suite.title ?? 'playwright.spec.ts',
    );
    const inheritedFile = suite.file
      ? stripTrailingTags(suite.file)
      : undefined;
    // Await in collection order so I/O timing cannot reorder scenarios.
    for (const job of collectScenarios(
      context,
      suite,
      [],
      file,
      inheritedFile,
    )) {
      await job();
    }
  }

  await planRetryEvidence(context);

  addErrorFeature(context, Array.isArray(parsed.errors) ? parsed.errors : []);

  const featureEnvelopes: Envelope[][] = [];

  for (const feature of context.featureOrder) {
    const envelopes: Envelope[] = [
      {
        gherkinDocument: {
          uri: feature.uri,
          feature: featureDocument(feature),
          comments: [],
        },
      },
    ];
    for (const rule of feature.order) {
      for (const plan of rule.scenarios) {
        envelopes.push({ pickle: plan.pickle });
        envelopes.push({ testCase: plan.testCase });
        for (const attempt of plan.attempts) {
          const startedId = nextId('test-case-started');
          const started: TestCaseStarted = {
            id: startedId,
            testCaseId: plan.testCase.id,
            attempt: attempt.attempt,
            timestamp: attempt.timestamp,
          };
          if (
            attempt.skippedAttachments > 0 ||
            attempt.skippedEntries.length > 0
          ) {
            recordSkippedAttachments(
              started,
              attempt.skippedAttachments,
              attempt.skippedEntries,
            );
          }
          envelopes.push({
            testCaseStarted: started,
          });
          let clock = attempt.timestamp;
          const count = Math.min(
            attempt.steps.length,
            plan.testCase.testSteps.length,
          );
          for (let index = 0; index < count; index += 1) {
            const testStep = plan.testCase.testSteps[index];
            const step = attempt.steps[index];
            if (testStep === undefined || step === undefined) break;
            envelopes.push({
              testStepStarted: {
                testCaseStartedId: startedId,
                testStepId: testStep.id,
                timestamp: clock,
              },
            });
            const duration = durationOf(step.durationMs);
            const result: TestStepResult = {
              status: step.status,
              duration,
            };
            if (step.message) result.message = step.message;
            clock = addDuration(clock, step.durationMs);
            envelopes.push({
              testStepFinished: {
                testCaseStartedId: startedId,
                testStepId: testStep.id,
                testStepResult: result,
                timestamp: clock,
              },
            });
          }
          for (const attachment of attempt.attachments) {
            const envelope: Attachment = {
              ...attachment,
              testCaseStartedId: startedId,
              timestamp: clock,
            };
            if (attempt.retryEvidence) markRetryEvidence(envelope);
            envelopes.push({ attachment: envelope });
          }
          envelopes.push({
            testCaseFinished: {
              testCaseStartedId: startedId,
              timestamp: clock,
              willBeRetried: attempt.willBeRetried,
            },
          });
        }
      }
    }
    featureEnvelopes.push(envelopes);
  }

  const meta: Meta = {
    protocolVersion: '',
    implementation: {
      name: 'Playwright',
      ...(typeof parsed.config.version === 'string'
        ? { version: parsed.config.version }
        : {}),
    },
    runtime: { name: '' },
    os: { name: '' },
    cpu: { name: '' },
  };
  const envelopes: Envelope[] = [
    { meta },
    { testRunStarted: { id: runId, timestamp: runTimestamp } },
  ];
  for (const feature of featureEnvelopes) {
    for (const envelope of feature) envelopes.push(envelope);
  }

  const duration =
    optionalNumber(parsed.stats, 'duration', source, 'stats') ?? 0;
  const success = !envelopes.some(
    (envelope) => envelope.testStepFinished?.testStepResult.status === FAILED,
  );
  envelopes.push({
    testRunFinished: {
      testRunStartedId: runId,
      success,
      timestamp: addDuration(runTimestamp, duration),
    },
  });

  return { envelopes, skippedAttachments: context.skippedAttachments };
}
