import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  StepDefinitionPatternType,
  TestStepResultStatus,
  type Envelope,
} from '@cucumber/messages';
import { afterEach, describe, expect, it } from 'vitest';
import { renderReport, summarizeReport } from '../../src/index.js';
import { loadEnvelopes } from '../../src/input/load.js';
import { displayUri } from '../../src/display-path.js';
import { escapeHtml } from '../../src/render/escape.js';
import { buildReportModel } from '../../src/report/model.js';
import {
  defaultMeta,
  messagesEnvelopes,
  writeEnvelopes,
} from '../helpers/details-fixtures.js';

const tempDirs: string[] = [];

afterEach(async () => {
  await Promise.all(
    tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  );
});

async function tempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), 'tolkira-s28-defsrc-'));
  tempDirs.push(dir);
  return dir;
}

interface DefSpec {
  id: string;
  uri: string;
  line?: number;
}

const PATTERN = '^an ambiguous step$';

function ambiguousEnvelopes(defs: readonly DefSpec[]): Envelope[] {
  const envelopes = messagesEnvelopes({
    uri: 'features/ambiguous-source.feature',
    meta: defaultMeta(),
    scenarios: [
      {
        id: 'ambiguous-def-step',
        name: 'ambiguous definition step',
        attempts: [{ status: 'PASSED' }],
      },
    ],
  });
  const testCase = envelopes.find((e) => e.testCase)?.testCase;
  const testStep = testCase?.testSteps?.[0];
  if (!testStep) throw new Error('missing testCase step');
  testStep.stepDefinitionIds = defs.map((d) => d.id);
  for (const envelope of envelopes) {
    if (envelope.testStepFinished) {
      envelope.testStepFinished.testStepResult.status =
        TestStepResultStatus.AMBIGUOUS;
    }
  }
  for (const def of defs) {
    envelopes.push({
      stepDefinition: {
        id: def.id,
        pattern: {
          source: PATTERN,
          type: StepDefinitionPatternType.REGULAR_EXPRESSION,
        },
        sourceReference: {
          uri: def.uri,
          ...(def.line !== undefined
            ? { location: { line: def.line, column: 1 } }
            : {}),
        },
      },
    });
  }
  return envelopes;
}

function unescapeAttr(value: string): string {
  return value
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&amp;', '&');
}

function definitionSpans(html: string): string[] {
  return [
    ...html.matchAll(/<span class="definitionSource">([^<]*)<\/span>/g),
  ].map((m) => m[1]!);
}

function scenarioSearchAttr(html: string): string {
  const opening = /<(?:details|div) class="scenario"[^>]*>/.exec(html)?.[0];
  const value = opening
    ? /\bdata-search="([^"]*)"/.exec(opening)?.[1]
    : undefined;
  if (value === undefined) {
    throw new Error(
      `scenario data-search attribute not found in ${opening ?? 'no tag'}`,
    );
  }
  return unescapeAttr(value);
}

async function checkDefinitionSources(defs: readonly DefSpec[]) {
  const dir = await tempDir();
  const file = await writeEnvelopes(
    dir,
    'ambiguous-defs.ndjson',
    ambiguousEnvelopes(defs),
  );
  const html = await renderReport(file);
  const summary = await summarizeReport(file);
  const model = buildReportModel(await loadEnvelopes(file));
  return { html, summary, model };
}

function expectedSource(def: DefSpec): string | undefined {
  const display = displayUri(def.uri);
  if (!display) return undefined;
  const line = def.line;
  const positive =
    typeof line === 'number' && Number.isSafeInteger(line) && line > 0;
  return positive ? `${display}:${line}` : display;
}

interface CaseSpec {
  label: string;
  uri: string;
  line?: number;
  forbidden: string[];
}

const CASES: CaseSpec[] = [
  {
    label: 'clean relative uri with positive line 12',
    uri: 'features/ambiguous.ts',
    line: 12,
    forbidden: [],
  },
  {
    label: 'home-bearing file URI canonicalized before :line',
    uri: 'file:///home/alice/proj/steps.ts',
    line: 12,
    forbidden: ['alice', '/home/', 'file://'],
  },
  {
    label: 'Windows backslash drive path canonicalized before :line',
    uri: 'C:\\Users\\alice\\proj\\steps.ts',
    line: 12,
    forbidden: ['alice', 'Users', 'C:\\'],
  },
  {
    label: 'Windows forward-slash drive path canonicalized before :line',
    uri: 'C:/Users/alice/proj/steps.ts',
    line: 9,
    forbidden: ['alice', 'Users'],
  },
  {
    label: 'percent-encoded non-ascii filename decoded once',
    uri: 'file:///home/alice/proj/caf%C3%A9.steps.ts',
    line: 7,
    forbidden: ['alice', '%C3%A9'],
  },
  {
    label: 'line 0 yields bare display URI',
    uri: 'features/ambiguous.ts',
    line: 0,
    forbidden: ['ambiguous.ts:0'],
  },
  {
    label: 'negative line -2 yields bare display URI',
    uri: 'features/ambiguous.ts',
    line: -2,
    forbidden: ['ambiguous.ts:-2'],
  },
  {
    label: 'fractional line 1.5 yields bare display URI',
    uri: 'features/ambiguous.ts',
    line: 1.5,
    forbidden: ['ambiguous.ts:1.5'],
  },
  {
    label: 'non-safe-integer line 1e20 yields bare display URI',
    uri: 'features/ambiguous.ts',
    line: 1e20,
    forbidden: [`ambiguous.ts:${String(1e20)}`],
  },
  {
    label: 'missing line yields bare display URI',
    uri: 'features/ambiguous.ts',
    forbidden: ['ambiguous.ts:'],
  },
  {
    label: 'boundary positive safe integer line 1',
    uri: 'features/ambiguous.ts',
    line: 1,
    forbidden: [],
  },
  {
    label: 'home-only URI with empty displayUri and positive line omits source',
    uri: 'file:///home/alice',
    line: 4,
    forbidden: ['alice', 'file:///home'],
  },
  {
    label: 'home-only URI with empty displayUri and no line omits source',
    uri: 'file:///home/alice',
    forbidden: ['alice', 'file:///home'],
  },
];

describe('S28 shared definition source formatting (29.1b)', () => {
  it.each(CASES)(
    'agrees across model, default summary, .definitionSource and data-search: $label',
    async ({ uri, line, forbidden }) => {
      const def: DefSpec = {
        id: 'def-main',
        uri,
        ...(line !== undefined ? { line } : {}),
      };
      const { html, summary, model } = await checkDefinitionSources([def]);
      const expected = expectedSource(def);

      expect(summary.scenarios[0]?.status).toBe('ambiguous');
      const summaryDefs = summary.scenarios[0]?.steps[0]?.definitions;
      const modelDefs = model.scenarios[0]?.steps[0]?.definitions;

      expect(summaryDefs).toHaveLength(1);
      expect(modelDefs).toHaveLength(1);
      if (expected === undefined) {
        expect(summaryDefs?.[0]).not.toHaveProperty('source');
        expect(modelDefs?.[0]).not.toHaveProperty('source');
        expect(definitionSpans(html)).toEqual([]);
      } else {
        expect(summaryDefs?.[0]).toEqual({
          pattern: PATTERN,
          source: expected,
        });
        expect(modelDefs?.[0]).toEqual({ pattern: PATTERN, source: expected });
        expect(definitionSpans(html)).toEqual([escapeHtml(expected)]);
      }

      expect(summaryDefs?.[0]?.source).toBe(modelDefs?.[0]?.source);
      const search = scenarioSearchAttr(html);
      expect(search).toContain(PATTERN);
      if (expected !== undefined) {
        expect(search).toContain(expected);
      }
      for (const fragment of forbidden) {
        expect(html, `html must not contain ${fragment}`).not.toContain(
          fragment,
        );
        expect(JSON.stringify(summary)).not.toContain(fragment);
        expect(JSON.stringify(model)).not.toContain(fragment);
        expect(search).not.toContain(fragment);
      }
      if (uri !== 'features/ambiguous.ts') {
        expect(modelDefs?.[0]?.source ?? '').not.toContain('::');
      }
    },
  );

  it('formats multiple stepDefinitionIds in order on one ambiguous step', async () => {
    const defs: DefSpec[] = [
      { id: 'def-1', uri: 'file:///home/alice/proj/a.steps.ts', line: 12 },
      { id: 'def-2', uri: 'features/clean.steps.ts', line: 0 },
      { id: 'def-3', uri: 'C:\\Users\\alice\\proj\\b.steps.ts', line: 1.5 },
    ];
    const { html, summary, model } = await checkDefinitionSources(defs);
    const expected = defs.map((d) => ({
      pattern: PATTERN,
      source: expectedSource(d),
    }));

    expect(summary.scenarios[0]?.steps[0]?.definitions).toEqual(expected);
    expect(model.scenarios[0]?.steps[0]?.definitions).toEqual(expected);
    expect(definitionSpans(html)).toEqual([
      escapeHtml('proj/a.steps.ts:12'),
      escapeHtml('features/clean.steps.ts'),
      escapeHtml('proj/b.steps.ts'),
    ]);
    expect(html).not.toContain('alice');
  });
});
