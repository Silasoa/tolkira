import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { CiFormat, CiFormatOptions } from '../../src/ci.js';
import { formatCiOutput } from '../../src/ci.js';
import type {
  ReportSummary,
  StatusCounts,
  SummaryScenario,
  SummaryStep,
} from '../../src/index.js';
import { messagesEnvelopes, writeEnvelopes } from './details-fixtures.js';

export function detailsCiOptions(
  options: CiFormatOptions = {},
): CiFormatOptions {
  return { ...options, details: true };
}

export function formatCiAs(
  summary: ReportSummary,
  format: CiFormat,
  options: CiFormatOptions = {},
): string {
  return formatCiOutput(summary, format, options);
}

export function writeHostileFailed(
  dir: string,
  name = 'hostile.ndjson',
): Promise<string> {
  return writeEnvelopes(
    dir,
    name,
    messagesEnvelopes({
      uri: 'features/hostile.feature',
      featureName: 'Checkout',
      scenarios: [
        {
          id: 'hostile',
          name: 'Evil\u001b[31m\n::error title=x::',
          pickleLocation: { line: 6, column: 2 },
          attempts: [
            {
              status: 'FAILED',
              message: 'boom\u001b]0;t\u0007\u202e\t\r\n\u2028next',
            },
          ],
        },
      ],
    }),
  );
}

function emptyStatusCounts(): StatusCounts {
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

export function scenario(
  overrides: Partial<SummaryScenario> = {},
): SummaryScenario {
  return {
    name: 'Scenario',
    uri: 'features/ci.feature',
    feature: 'CI feature',
    status: 'passed',
    executed: true,
    durationMs: 1,
    attempt: 0,
    tags: [],
    attachments: 0,
    steps: [],
    ...overrides,
  };
}

export function step(overrides: Partial<SummaryStep> = {}): SummaryStep {
  return {
    keyword: 'Then',
    text: 'a step',
    status: 'passed',
    durationMs: 1,
    ...overrides,
  };
}

export function makeSummary(scenarios: SummaryScenario[]): ReportSummary {
  const scenarioCounts = emptyStatusCounts();
  const stepCounts = emptyStatusCounts();
  for (const item of scenarios) {
    if (item.executed) {
      scenarioCounts.total += 1;
      scenarioCounts[item.status] += 1;
    }
    for (const itemStep of item.steps) {
      stepCounts.total += 1;
      stepCounts[itemStep.status] += 1;
    }
  }
  return {
    schemaVersion: 2,
    status: 'unknown',
    durationMs: 0,
    counts: {
      features: new Set(scenarios.map((item) => item.feature)).size,
      scenarios: scenarioCounts,
      steps: stepCounts,
    },
    attachments: { total: 0, bytes: 0 },
    scenarios,
  };
}

// Shared S2/S3 hook-only fixture: overall status failed, no scenario error,
// one started-but-unexecuted row.
const hookOnlyFailedNdjson = [
  JSON.stringify({
    gherkinDocument: {
      feature: {
        tags: [],
        location: { line: 1, column: 1 },
        language: 'en',
        keyword: 'Feature',
        name: 'Hook-only failure',
        description: '',
        children: [
          {
            scenario: {
              id: 'hook-only-scenario',
              tags: [],
              location: { line: 4, column: 3 },
              keyword: 'Scenario',
              name: 'Never executed',
              description: '',
              steps: [],
              examples: [],
            },
          },
        ],
      },
      comments: [],
      uri: 'features/hook-only-failure.feature',
    },
  }),
  JSON.stringify({
    pickle: {
      id: 'hook-only-pickle',
      uri: 'features/hook-only-failure.feature',
      location: { line: 4, column: 3 },
      astNodeIds: ['hook-only-scenario'],
      tags: [],
      name: 'Never executed',
      language: 'en',
      steps: [],
    },
  }),
  JSON.stringify({
    testRunStarted: {
      id: 'hook-only-run',
      timestamp: { seconds: 0, nanos: 0 },
    },
  }),
  JSON.stringify({
    testCase: {
      id: 'hook-only-test-case',
      pickleId: 'hook-only-pickle',
      testSteps: [],
    },
  }),
  JSON.stringify({
    testCaseStarted: {
      id: 'hook-only-started',
      testCaseId: 'hook-only-test-case',
      timestamp: { seconds: 0, nanos: 1_000_000 },
      attempt: 0,
    },
  }),
  JSON.stringify({
    testCaseFinished: {
      testCaseStartedId: 'hook-only-started',
      timestamp: { seconds: 0, nanos: 2_000_000 },
      willBeRetried: false,
    },
  }),
  JSON.stringify({
    testRunHookStarted: {
      testRunStartedId: 'hook-only-run',
      id: 'hook-only-hook-start',
      hookId: 'hook-only-hook-definition',
      timestamp: { seconds: 0, nanos: 3_000_000 },
    },
  }),
  JSON.stringify({
    testRunHookFinished: {
      testRunHookStartedId: 'hook-only-hook-start',
      timestamp: { seconds: 0, nanos: 4_000_000 },
      result: {
        status: 'FAILED',
        message: 'after-all failed',
        duration: { seconds: 0, nanos: 1_000_000 },
      },
    },
  }),
  JSON.stringify({
    testRunFinished: {
      testRunStartedId: 'hook-only-run',
      timestamp: { seconds: 0, nanos: 5_000_000 },
      success: false,
    },
  }),
].join('\n');

export async function writeHookOnlyFailed(
  dir: string,
  name = 'hook-only-failed.ndjson',
): Promise<string> {
  const file = path.join(dir, name);
  await writeFile(file, `${hookOnlyFailedNdjson}\n`, 'utf8');
  return file;
}
