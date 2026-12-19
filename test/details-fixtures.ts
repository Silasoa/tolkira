import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { Envelope } from '@cucumber/messages';
import type {
  BaselineRenderOptions,
  ReportSummary,
  SummaryScenario,
} from '../src/index.js';

export interface DetailedCi {
  name?: string;
  url?: string;
  revision?: string;
  branch?: string;
  tag?: string;
}

export interface DetailedEnvironment {
  producer?: string;
  runtime?: string;
  os?: string;
  cpu?: string;
  protocol?: string;
  ci?: DetailedCi;
}

export interface DetailedScenario extends SummaryScenario {
  line?: number;
  column?: number;
  rule?: string;
  backgrounds?: string[];
  retries?: number;
  flaky?: true;
}

export interface DetailedSummary extends Omit<ReportSummary, 'scenarios'> {
  warnings?: { skippedAttachments: number };
  environment?: DetailedEnvironment;
  startedAt?: string;
  finishedAt?: string;
  flaky?: number;
  scenarios: DetailedScenario[];
}

/** Boundary cast for the not-yet-declared option in Red tests. */
export function withDetailsFlag(
  details: boolean,
  options: Record<string, unknown> = {},
): BaselineRenderOptions {
  return { ...options, details } as unknown as BaselineRenderOptions;
}

export function withDetails(
  options: Record<string, unknown> = {},
): BaselineRenderOptions {
  return withDetailsFlag(true, options);
}

export function asDetailed(summary: ReportSummary): DetailedSummary {
  return summary;
}

export function defaultMeta(): Record<string, unknown> {
  return {
    protocolVersion: '27.0.2',
    implementation: { name: 'cucumber-js', version: '11.2.0' },
    runtime: { name: 'node.js', version: '22.0.0' },
    os: { name: 'linux', version: '6.8' },
    cpu: { name: 'x64' },
  };
}

export interface AttemptSpec {
  status?: 'PASSED' | 'FAILED' | 'SKIPPED';
  message?: string;
  attempt?: number;
  noResult?: boolean;
}

export interface ScenarioSpec {
  id: string;
  name: string;
  pickleLocation?: { line: number; column?: number } | null;
  astLocation?: { line: number; column?: number };
  tags?: string[];
  attempts?: AttemptSpec[];
}

export interface RuleSpec {
  name: string;
  backgrounds?: string[];
  scenarioIds: string[];
}

export interface RunSpec {
  uri?: string;
  featureName?: string;
  featureBackgrounds?: string[];
  rules?: RuleSpec[];
  scenarios: ScenarioSpec[];
  meta?: Record<string, unknown>;
  startedAt?: { seconds: number; nanos: number } | null;
  finishedAt?: { seconds: number; nanos: number } | null;
}

interface RawEnvelope {
  [key: string]: unknown;
}

function astId(spec: ScenarioSpec): string {
  return `${spec.id}-ast`;
}

function astStepId(spec: ScenarioSpec): string {
  return `${spec.id}-ast-step`;
}

function pickleStepId(spec: ScenarioSpec): string {
  return `${spec.id}-pickle-step`;
}

function testCaseId(spec: ScenarioSpec): string {
  return `${spec.id}-test-case`;
}

function testStepId(spec: ScenarioSpec): string {
  return `${spec.id}-test-step`;
}

function tagId(spec: ScenarioSpec, index: number): string {
  return `${spec.id}-tag-${index}`;
}

function scenarioNode(spec: ScenarioSpec): Record<string, unknown> {
  const positiveLine =
    spec.pickleLocation &&
    Number.isInteger(spec.pickleLocation.line) &&
    spec.pickleLocation.line > 0
      ? spec.pickleLocation.line
      : 2;
  const tags = (spec.tags ?? []).map((name, index) => ({
    id: tagId(spec, index),
    name,
    location: { line: 1, column: 1 },
  }));
  return {
    id: astId(spec),
    tags,
    location: spec.astLocation ?? { line: positiveLine + 1, column: 2 },
    keyword: 'Scenario',
    name: spec.name,
    description: '',
    steps: [
      {
        id: astStepId(spec),
        location: { line: 1, column: 1 },
        keyword: 'Given ',
        keywordType: 'Context',
        text: 'a step',
      },
    ],
    examples: [],
  };
}

function backgroundNode(id: string, name: string): Record<string, unknown> {
  return {
    background: {
      id,
      location: { line: 2, column: 3 },
      keyword: 'Background',
      name,
      description: '',
      steps: [],
    },
  };
}

/**
 * Builds a deterministic Messages run for details-model tests. Scenarios in a
 * Rule are placed under it; others stay direct feature children.
 */
export function messagesEnvelopes(spec: RunSpec): Envelope[] {
  const uri = spec.uri ?? 'features/details.feature';
  const featureName = spec.featureName ?? 'Details feature';
  const meta = spec.meta ?? defaultMeta();
  const rules = spec.rules ?? [];
  const byId = new Map(spec.scenarios.map((entry) => [entry.id, entry]));
  const ruleByScenario = new Map<string, RuleSpec>();
  for (const rule of rules) {
    for (const id of rule.scenarioIds) ruleByScenario.set(id, rule);
  }
  const directScenarios = spec.scenarios.filter(
    (entry) => !ruleByScenario.has(entry.id),
  );
  const featureChildren: RawEnvelope[] = [
    ...(spec.featureBackgrounds ?? []).map((name, index) =>
      backgroundNode(`feature-background-${index}`, name),
    ),
    ...directScenarios.map((entry) => ({ scenario: scenarioNode(entry) })),
    ...rules.map((rule, index) => ({
      rule: {
        id: `rule-${index}`,
        location: { line: 3, column: 3 },
        keyword: 'Rule',
        name: rule.name,
        description: '',
        tags: [],
        children: [
          ...(rule.backgrounds ?? []).map((name, backgroundIndex) =>
            backgroundNode(`rule-${index}-background-${backgroundIndex}`, name),
          ),
          ...rule.scenarioIds.map((id) => {
            const entry = byId.get(id);
            if (!entry) {
              throw new Error(`Unknown rule scenario ${id}`);
            }
            return { scenario: scenarioNode(entry) };
          }),
        ],
      },
    })),
  ];

  const envelopes: RawEnvelope[] = [
    { meta },
    {
      testRunStarted: {
        id: 'run-1',
        timestamp: spec.startedAt ?? { seconds: 0, nanos: 0 },
      },
    },
    {
      gherkinDocument: {
        uri,
        feature: {
          tags: [],
          location: { line: 1, column: 1 },
          language: 'en',
          keyword: 'Feature',
          name: featureName,
          description: '',
          children: featureChildren,
        },
        comments: [],
      },
    },
  ];

  for (const scenario of spec.scenarios) {
    const tags = (scenario.tags ?? []).map((name, index) => ({
      name,
      astNodeId: tagId(scenario, index),
    }));
    envelopes.push({
      pickle: {
        id: scenario.id,
        uri,
        ...(scenario.pickleLocation
          ? { location: scenario.pickleLocation }
          : {}),
        name: scenario.name,
        language: 'en',
        astNodeIds: [astId(scenario)],
        tags,
        steps: [
          {
            id: pickleStepId(scenario),
            text: 'a step',
            type: 'Context',
            astNodeIds: [astStepId(scenario)],
          },
        ],
      },
    });
    envelopes.push({
      testCase: {
        id: testCaseId(scenario),
        pickleId: scenario.id,
        testSteps: [
          {
            id: testStepId(scenario),
            pickleStepId: pickleStepId(scenario),
          },
        ],
      },
    });
    const attempts = scenario.attempts ?? [{ status: 'PASSED' }];
    for (const [index, attempt] of attempts.entries()) {
      const startedId = `${scenario.id}-start-${index}`;
      envelopes.push({
        testCaseStarted: {
          id: startedId,
          testCaseId: testCaseId(scenario),
          attempt: attempt.attempt ?? index,
          timestamp: { seconds: 1_800_000_000 + index, nanos: 0 },
        },
      });
      if (!attempt.noResult) {
        envelopes.push({
          testStepFinished: {
            testCaseStartedId: startedId,
            testStepId: testStepId(scenario),
            testStepResult: {
              status: attempt.status ?? 'PASSED',
              duration: { seconds: 0, nanos: 1_000_000 },
              ...(attempt.message ? { message: attempt.message } : {}),
            },
            timestamp: { seconds: 1_800_000_000 + index, nanos: 1_000_000 },
          },
        });
      }
      envelopes.push({
        testCaseFinished: {
          testCaseStartedId: startedId,
          timestamp: { seconds: 1_800_000_000 + index, nanos: 2_000_000 },
          willBeRetried: false,
        },
      });
    }
  }

  envelopes.push({
    testRunFinished: {
      testRunStartedId: 'run-1',
      success: true,
      timestamp: spec.finishedAt ?? { seconds: 0, nanos: 0 },
    },
  });
  return envelopes;
}

export async function writeEnvelopes(
  dir: string,
  name: string,
  envelopes: Envelope[],
): Promise<string> {
  const file = path.join(dir, name);
  const lines = envelopes.map((envelope) => JSON.stringify(envelope));
  await writeFile(file, `${lines.join('\n')}\n`, 'utf8');
  return file;
}

export async function writeJsonFile(
  dir: string,
  name: string,
  value: unknown,
): Promise<string> {
  const file = path.join(dir, name);
  await writeFile(file, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
  return file;
}
