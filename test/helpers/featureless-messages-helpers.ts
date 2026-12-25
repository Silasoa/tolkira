import type { Envelope } from '@cucumber/messages';

interface FeaturelessAttemptSpec {
  status?: string;
  message?: string;
  attempt?: number;
  noResult?: boolean;
}

export interface FeaturelessScenarioSpec {
  id: string;
  uri: string;
  name?: string;
  tags?: string[];
  status?: string;
  message?: string;
  location?: { line: number; column?: number };
  astNodeIds?: string[];
  noStart?: boolean;
  attempts?: FeaturelessAttemptSpec[];
}

const META = {
  meta: {
    protocolVersion: '27.0.2',
    implementation: { name: 'cucumber-js', version: '11.2.0' },
    runtime: { name: 'node.js', version: '22.0.0' },
    os: { name: 'linux', version: 'test' },
    cpu: { name: 'x64' },
  },
};

/**
 * Builds valid Messages envelopes for one or more pickles without any
 * gherkinDocument feature. Every scenario has one pickle step.
 */
export function featurelessEnvelopes(
  ...scenarios: FeaturelessScenarioSpec[]
): Envelope[] {
  const envelopes: Array<Record<string, unknown>> = [META];
  for (const scenario of scenarios) {
    const pickleId = scenario.id;
    const caseId = `${pickleId}-case`;
    const pickleStepId = `${pickleId}-pickle-step`;
    const testStepId = `${pickleId}-test-step`;
    envelopes.push({
      pickle: {
        id: pickleId,
        uri: scenario.uri,
        name: scenario.name ?? `scenario ${pickleId}`,
        language: 'en',
        location: scenario.location,
        astNodeIds: scenario.astNodeIds ?? [`${pickleId}-missing-ast`],
        tags: (scenario.tags ?? []).map((name, index) => ({
          name,
          astNodeId: `${pickleId}-tag-${index}`,
        })),
        steps: [
          {
            id: pickleStepId,
            text: 'a step',
            type: 'Action',
            astNodeIds: [`${pickleId}-missing-step-ast`],
          },
        ],
      },
    });
    envelopes.push({
      testCase: {
        id: caseId,
        pickleId,
        testSteps: [{ id: testStepId, pickleStepId }],
      },
    });
    if (scenario.noStart) continue;
    const attempts = scenario.attempts ?? [
      {
        status: scenario.status ?? 'PASSED',
        ...(scenario.message === undefined
          ? {}
          : { message: scenario.message }),
      },
    ];
    attempts.forEach((attempt, index) => {
      const startedId = `${pickleId}-start-${index}`;
      const seconds = 100 + index;
      envelopes.push({
        testCaseStarted: {
          id: startedId,
          testCaseId: caseId,
          attempt: attempt.attempt ?? index,
          timestamp: { seconds, nanos: 0 },
        },
      });
      if (!attempt.noResult) {
        envelopes.push({
          testStepFinished: {
            testCaseStartedId: startedId,
            testStepId,
            testStepResult: {
              status: attempt.status ?? 'PASSED',
              duration: { seconds: 0, nanos: 1_000_000 },
              ...(attempt.message === undefined
                ? {}
                : { message: attempt.message }),
            },
            timestamp: { seconds, nanos: 1_000_000 },
          },
        });
      }
      envelopes.push({
        testCaseFinished: {
          testCaseStartedId: startedId,
          timestamp: { seconds, nanos: 2_000_000 },
        },
      });
    });
  }
  return envelopes;
}

export function featurelessNdjson(
  ...scenarios: FeaturelessScenarioSpec[]
): string {
  return `${featurelessEnvelopes(...scenarios)
    .map((envelope) => JSON.stringify(envelope))
    .join('\n')}\n`;
}
