import { readFile } from 'node:fs/promises';
import type { Envelope } from '@cucumber/messages';
import { describe, expect, it } from 'vitest';
import { compareBaseline } from '../../src/baseline.js';
import { buildHistoryRun } from '../../src/history.js';
import { parseMessages } from '../../src/input/messages.js';
import { sanitizeEnvelopes } from '../../src/input/sanitize.js';
import { buildLoadedRun } from '../../src/loaded-run.js';
import { indexRun } from '../../src/report/index-run.js';
import { buildReportModel } from '../../src/report/model.js';
import { renderHtml } from '../../src/render/html.js';
import {
  displayUri,
  scenarioIdentities,
  summarizeEnvelopes,
} from '../../src/summary.js';
import {
  featurelessEnvelopes,
  type FeaturelessScenarioSpec,
} from '../helpers/featureless-messages-helpers.js';
import { messagesFixture } from '../helpers/fixtures.js';
import {
  cells,
  featureList,
  featureNames,
  matrixTable,
  tableRow,
  tagTable,
} from '../helpers/render-helpers.js';

const featurelessFixture = messagesFixture('featureless.ndjson');
const CHECKOUT = 'features/featureless/checkout.feature';
const SEARCH = 'features/featureless/search.feature';

async function fixtureEnvelopes(): Promise<Envelope[]> {
  return parseMessages(
    await readFile(featurelessFixture, 'utf8'),
    'featureless.ndjson',
  );
}

function featureRowCount(html: string): number {
  return (html.match(/<details class="feature /g) ?? []).length;
}

function realFeatureEnvelopes(
  featureName: string | undefined,
  uri: string,
  scenarioName: string,
  id: string,
  status = 'PASSED',
  astId = `${id}-ast`,
): Envelope[] {
  const envelopeRows: Array<Record<string, unknown>> = [
    {
      gherkinDocument: {
        uri,
        feature: {
          tags: [],
          location: { line: 1, column: 1 },
          language: 'en',
          keyword: 'Feature',
          ...(featureName === undefined ? {} : { name: featureName }),
          description: '',
          children: [
            {
              scenario: {
                id: astId,
                location: { line: 2, column: 3 },
                tags: [],
                keyword: 'Scenario',
                name: scenarioName,
                description: '',
                steps: [
                  {
                    id: `${id}-ast-step`,
                    location: { line: 3, column: 5 },
                    keyword: 'Given ',
                    keywordType: 'Context',
                    text: 'a real step',
                  },
                ],
                examples: [],
              },
            },
          ],
        },
        comments: [],
      },
    },
    {
      pickle: {
        id: `${id}-pickle`,
        uri,
        location: { line: 2, column: 3 },
        astNodeIds: [astId],
        tags: [],
        name: scenarioName,
        language: 'en',
        steps: [
          {
            id: `${id}-pickle-step`,
            text: 'a real step',
            type: 'Context',
            astNodeIds: [`${id}-ast-step`],
          },
        ],
      },
    },
    {
      testCase: {
        id: `${id}-case`,
        pickleId: `${id}-pickle`,
        testSteps: [
          { id: `${id}-test-step`, pickleStepId: `${id}-pickle-step` },
        ],
      },
    },
    {
      testCaseStarted: {
        id: `${id}-start`,
        testCaseId: `${id}-case`,
        attempt: 0,
        timestamp: { seconds: 50, nanos: 0 },
      },
    },
    {
      testStepFinished: {
        testCaseStartedId: `${id}-start`,
        testStepId: `${id}-test-step`,
        testStepResult: {
          status,
          duration: { seconds: 0, nanos: 1_000_000 },
        },
        timestamp: { seconds: 50, nanos: 1_000_000 },
      },
    },
    {
      testCaseFinished: {
        testCaseStartedId: `${id}-start`,
        timestamp: { seconds: 50, nanos: 2_000_000 },
      },
    },
  ];
  return envelopeRows;
}

describe('featureless Messages fixture', () => {
  it('builds one synthetic feature per source in HTML and summary', async () => {
    const envelopes = await fixtureEnvelopes();
    const model = buildReportModel(envelopes);
    const summary = summarizeEnvelopes(envelopes);
    const html = await renderHtml(envelopes, { title: 'Featureless' });

    expect(model.features.map((feature) => feature.name)).toEqual([
      CHECKOUT,
      SEARCH,
      'Feature',
    ]);
    expect(model.features.map((feature) => feature.keyword)).toEqual([
      'Feature',
      'Feature',
      'Feature',
    ]);
    for (const feature of model.features) {
      expect(feature.description).toBe('');
      expect(feature.tags).toEqual([]);
      expect(feature.backgrounds).toEqual([]);
      expect(feature.id).toMatch(/^feature-\d+$/);
    }
    expect(new Set(model.features.map((feature) => feature.id)).size).toBe(3);
    expect(model.counts.features).toBe(3);
    expect(model.features[0]).toMatchObject({
      name: CHECKOUT,
      status: 'failed',
      attachments: 1,
    });
    expect(
      model.features[0]?.scenarios.map((scenario) => scenario.name),
    ).toEqual(['pays by card', 'fails to charge']);
    expect(model.features[1]).toMatchObject({ name: SEARCH, status: 'passed' });
    expect(model.features[2]).toMatchObject({
      name: 'Feature',
      status: 'passed',
    });
    expect(
      model.scenarios.map((scenario) => [
        scenario.name,
        scenario.featureName,
        scenario.status,
      ]),
    ).toEqual([
      ['pays by card', CHECKOUT, 'passed'],
      ['fails to charge', CHECKOUT, 'failed'],
      ['finds a product', SEARCH, 'passed'],
      ['runs without a source', 'Feature', 'passed'],
    ]);
    const failedModel = model.scenarios.find(
      (scenario) => scenario.name === 'fails to charge',
    );
    expect(failedModel?.ownTags).toEqual(['@smoke', '@regression']);
    expect(failedModel?.tags).toEqual(['@smoke', '@regression']);
    expect(failedModel?.attachments).toHaveLength(1);
    expect(failedModel?.attachments[0]?.kind).toBe('image');

    expect(summary.counts.features).toBe(3);
    expect(summary.counts.scenarios).toMatchObject({
      total: 4,
      passed: 3,
      failed: 1,
      skipped: 0,
      pending: 0,
      undefined: 0,
      ambiguous: 0,
      unknown: 0,
    });
    expect(summary.status).toBe('failed');
    expect(summary.attachments.total).toBe(1);
    expect(summary.attachments.bytes).toBe(model.counts.attachmentBytes);
    expect(summary.scenarios.map((scenario) => scenario.feature)).toEqual([
      'Feature',
      CHECKOUT,
      CHECKOUT,
      SEARCH,
    ]);
    expect(summary.scenarios.map((scenario) => scenario.name)).toEqual([
      'runs without a source',
      'fails to charge',
      'pays by card',
      'finds a product',
    ]);
    expect(summary.scenarios.every((scenario) => scenario.feature !== '')).toBe(
      true,
    );
    const failedSummary = summary.scenarios.find(
      (scenario) => scenario.name === 'fails to charge',
    );
    expect(failedSummary?.tags).toEqual(['@smoke', '@regression']);
    expect(failedSummary?.attachments).toBe(1);
    expect(
      summary.scenarios.find((scenario) => scenario.name === 'pays by card')
        ?.feature,
    ).toBe(CHECKOUT);

    expect(featureNames(html)).toEqual([CHECKOUT, SEARCH, 'Feature']);
    expect(featureRowCount(html)).toBe(3);
    expect(summary.counts.features).toBe(featureNames(html).length);
    expect(html).not.toContain(`<span class="featureUri">${CHECKOUT}</span>`);
    expect(html).not.toContain(`<span class="featureUri">${SEARCH}</span>`);
    expect(html).toContain(`<span class="featureUri">${SEARCH}:3</span>`);
    expect(html).not.toContain(`<span class="matrixUri">${CHECKOUT}</span>`);
    expect(html).not.toContain(`<span class="matrixUri">${SEARCH}</span>`);
    expect(html).toContain('data:image/png;base64,');
  });

  it('keeps failed rows, incident, anchors, tags, matrix and triage consistent', async () => {
    const envelopes = await fixtureEnvelopes();
    const html = await renderHtml(envelopes, { title: 'Featureless surfaces' });

    expect(html).toContain('id="incident"');
    expect(html).toContain(`<p class="incidentFeature">${CHECKOUT}</p>`);
    expect(html).toContain('<p class="incidentScenario">fails to charge</p>');
    expect(html).toContain('Expected 200 but got 500');
    expect(html).toContain(
      `<span class="incidentSource">${CHECKOUT}:12</span>`,
    );
    expect(html).toContain('id="scenario-1-1"');
    expect(html).toContain('data-scenario-name="fails to charge"');
    expect(html).toContain('data-scenario-name="pays by card"');
    expect(html).toContain('data-scenario-name="finds a product"');
    expect(html).toContain('data-scenario-name="runs without a source"');
    expect(html).toContain('<details class="feature has-fail" id="feature-1"');
    expect(html).toContain('<details class="feature has-pass" id="feature-2"');
    expect(html).toContain('<details class="feature has-pass" id="feature-3"');

    expect(html).toContain('1 of 4 scenarios needs attention.');
    const triage = html.slice(
      html.indexOf('class="triageBox"'),
      html.indexOf('id="feature-list"'),
    );
    expect(triage).toContain('href="#feature-1"');
    expect(triage).toContain('href="#incident"');
    expect(triage).toContain('fails to charge');
    expect(triage).toContain('<a class="triageFeature" href="#feature-1">');
    expect(triage).not.toContain(
      '<a class="triageFeature" href="#feature-1" title=',
    );

    const tags = tagTable(html);
    expect(cells(tableRow(tags, '<span class="tag">@smoke</span>'))).toEqual([
      '2',
      '1',
      '0',
    ]);
    expect(
      cells(tableRow(tags, '<span class="tag">@regression</span>')),
    ).toEqual(['1', '1', '0']);
    expect(cells(tableRow(tags, '<span class="tag">@search</span>'))).toEqual([
      '1',
      '0',
      '0',
    ]);
    expect(cells(tableRow(tags, '<span class="tag">@orphan</span>'))).toEqual([
      '1',
      '0',
      '0',
    ]);
    expect(html).toContain('<option value="@smoke">@smoke</option>');
    expect(html).toContain('<option value="@regression">@regression</option>');
    expect(html).toContain('<option value="@orphan">@orphan</option>');

    const matrix = matrixTable(html);
    const matrixNames = [
      ...matrix.matchAll(/<span class="matrixName">(.*?)<\/span>/g),
    ].map((match) => match[1]);
    expect(matrixNames).toEqual([CHECKOUT, SEARCH, 'Feature']);
    expect(matrix).not.toContain(`<span class="matrixUri">${CHECKOUT}</span>`);
    expect(matrix).not.toContain(`<span class="matrixUri">${SEARCH}</span>`);
    expect(matrix).toContain('class="matrixUri"');
    const checkoutRow = cells(
      tableRow(matrix, `<span class="matrixName">${CHECKOUT}</span>`),
    );
    expect(checkoutRow.slice(0, 3)).toEqual(['2', '1', '1']);
    const searchRow = cells(
      tableRow(matrix, `<span class="matrixName">${SEARCH}</span>`),
    );
    expect(searchRow.slice(0, 3)).toEqual(['1', '0', '1']);
    const emptyRow = cells(
      tableRow(matrix, '<span class="matrixName">Feature</span>'),
    );
    expect(emptyRow.slice(0, 3)).toEqual(['1', '0', '1']);

    const list = featureList(html);
    expect(list).toContain(`<h2>${CHECKOUT}</h2>`);
    expect(list).toContain(`<h2>${SEARCH}</h2>`);
    expect(list).toContain('<h2>Feature</h2>');
    expect(list).toContain('1 passed of 2 attempted · 1\u00a0failed');
  });

  it('renders featureless rows in static mode and keeps history counts aligned', async () => {
    const envelopes = await fixtureEnvelopes();
    const html = await renderHtml(envelopes, {
      title: 'Static featureless',
      static: true,
    });
    const summary = summarizeEnvelopes(envelopes);

    expect(featureNames(html)).toEqual([CHECKOUT, SEARCH, 'Feature']);
    expect(html).toContain('data-scenario-name="fails to charge"');
    expect(html).toContain('Expected 200 but got 500');

    const history = buildHistoryRun(
      summary,
      'Featureless',
      new Date('2026-12-20T00:00:00.000Z'),
    );
    expect(history.counts.features).toBe(3);
    expect(history.status).toBe('failed');
  });
});

describe('featureless Messages edge cases', () => {
  it('uses displayUri fallback and the stable Feature label without leaking users', async () => {
    const envelopes = featurelessEnvelopes(
      {
        id: 'posix',
        uri: 'file:///home/alice/proj/features/login.feature',
        name: 'posix login',
      },
      {
        id: 'windows',
        uri: 'file:///C:/Users/bob/work/features/win.feature',
        name: 'windows login',
      },
      { id: 'empty', uri: '', name: 'no uri' },
    );
    const model = buildReportModel(envelopes);
    const summary = summarizeEnvelopes(envelopes);
    const html = await renderHtml(envelopes, { title: 'Display fallback' });

    expect(model.features.map((feature) => feature.name)).toEqual([
      'features/login.feature',
      'features/win.feature',
      'Feature',
    ]);
    expect(model.scenarios.map((scenario) => scenario.featureName)).toEqual([
      'features/login.feature',
      'features/win.feature',
      'Feature',
    ]);
    expect(model.features.map((feature) => feature.name)).not.toContain(
      'alice',
    );
    expect(model.features.map((feature) => feature.name)).not.toContain('bob');
    expect(summary.scenarios.map((scenario) => scenario.feature)).toEqual([
      'Feature',
      'features/login.feature',
      'features/win.feature',
    ]);
    expect(summary.counts.features).toBe(3);
    expect(summary.scenarios.every((scenario) => scenario.feature !== '')).toBe(
      true,
    );
    expect(JSON.stringify(summary)).not.toContain('alice');
    expect(JSON.stringify(summary)).not.toContain('bob');
    expect(
      summary.scenarios.find((scenario) => scenario.name === 'windows login')
        ?.uri,
    ).toBe('features/win.feature');
    expect(html).toContain('<h2>features/login.feature</h2>');
    expect(html).toContain('<h2>features/win.feature</h2>');
    expect(html).toContain('<h2>Feature</h2>');
    expect(html).not.toContain('alice');
    expect(html).not.toContain('bob');
  });

  it('keeps a featureless scenario with a missing name and unlinked AST ids visible', async () => {
    const envelopes = featurelessEnvelopes({
      id: 'nameless',
      uri: 'features/nameless.feature',
      name: '',
      astNodeIds: ['missing-outline', 'missing-example'],
    });
    const model = buildReportModel(envelopes);
    const summary = summarizeEnvelopes(envelopes);
    const html = await renderHtml(envelopes, { title: 'Nameless' });

    expect(model.features[0]?.name).toBe('features/nameless.feature');
    expect(model.scenarios[0]).toMatchObject({
      name: '',
      featureName: 'features/nameless.feature',
    });
    expect(model.scenarios[0]?.outline).toBeUndefined();
    expect(summary.counts.features).toBe(1);
    expect(summary.scenarios[0]).toMatchObject({
      name: '',
      feature: 'features/nameless.feature',
    });
    expect(summary.scenarios[0]?.example).toBeUndefined();
    expect(html).toContain('<h2>features/nameless.feature</h2>');
    expect(html).toContain('data-scenario-name=""');
    expect(html).toContain('<h3 class="scenarioName">(unnamed)</h3>');
    expect(html).not.toContain('<h3 class="scenarioName"></h3>');
  });

  it('localizes the unnamed scenario fallback in HTML while keeping summary names raw', async () => {
    const envelopes = featurelessEnvelopes({
      id: 'nameless-fail',
      uri: 'features/nameless-fail.feature',
      name: '',
      status: 'FAILED',
      message: 'unnamed failure',
      tags: ['@unnamed'],
    });
    const summary = summarizeEnvelopes(envelopes);
    const english = await renderHtml(envelopes, { title: 'Unnamed EN' });
    const german = await renderHtml(envelopes, {
      title: 'Unnamed DE',
      locale: 'de',
    });

    expect(summary.scenarios[0]?.name).toBe('');
    expect(english).toContain('<h3 class="scenarioName">(unnamed)</h3>');
    expect(english).toContain('<p class="incidentScenario">(unnamed)</p>');
    expect(english).toContain('data-copy-scenario="(unnamed)"');
    expect(english).toContain('data-scenario-name=""');
    expect(english).toContain('id="scenario-1-1"');
    expect(english).toContain('href="#incident"');
    expect(english).toContain('<span>(unnamed)</span></a>');
    expect(english).not.toContain('<h3 class="scenarioName"></h3>');
    expect(english).not.toContain('<p class="incidentScenario"></p>');

    expect(german).toContain('<h3 class="scenarioName">(unbenannt)</h3>');
    expect(german).toContain('<p class="incidentScenario">(unbenannt)</p>');
    expect(german).toContain('data-copy-scenario="(unbenannt)"');
    expect(german).toContain('data-scenario-name=""');
    expect(german).not.toContain('(unnamed)');
  });

  it('uses the shared display fallback for real features with missing, empty or whitespace-only names', async () => {
    const cases = [
      {
        id: 'nameless-real',
        name: undefined,
        uri: 'features/nameless-real.feature',
        expected: 'features/nameless-real.feature',
      },
      {
        id: 'empty-real',
        name: '',
        uri: 'features/empty-real.feature',
        expected: 'features/empty-real.feature',
      },
      {
        id: 'blank-real',
        name: '   ',
        uri: 'file:///home/alice/proj/features/blank-real.feature',
        expected: 'features/blank-real.feature',
      },
      {
        id: 'missing-uri',
        name: undefined,
        uri: '',
        expected: 'Feature',
      },
    ] as const;

    for (const entry of cases) {
      const envelopes = realFeatureEnvelopes(
        entry.name,
        entry.uri,
        `${entry.id} scenario`,
        entry.id,
      );
      const model = buildReportModel(envelopes);
      const summary = summarizeEnvelopes(envelopes);
      const html = await renderHtml(envelopes, { title: `Real ${entry.id}` });

      expect(model.features.map((feature) => feature.name)).toEqual([
        entry.expected,
      ]);
      expect(model.scenarios[0]?.featureName).toBe(entry.expected);
      expect(summary.counts.features).toBe(1);
      expect(summary.scenarios[0]?.feature).toBe(entry.expected);
      expect(html).toContain(`<h2>${entry.expected}</h2>`);
      expect(html).toContain(`<span>Feature: ${entry.expected}</span>`);
      expect(html).not.toContain('alice');
      const comparison = compareBaseline(
        summary,
        scenarioIdentities(indexRun(sanitizeEnvelopes(envelopes))),
      );
      expect(comparison.block.counts).toEqual({
        newFailures: 0,
        fixed: 0,
        stillFailing: 0,
        other: 1,
        notInThisRun: 0,
        added: 0,
        ambiguous: 0,
      });
      expect(comparison.changes.size).toBe(0);
    }
  });

  it('keeps the named real-feature input unchanged and pins duplicate scenario-id precedence', async () => {
    const named = realFeatureEnvelopes(
      'Named feature',
      'features/named.feature',
      'named scenario',
      'named',
    );
    const namedModel = buildReportModel(named);
    const namedSummary = summarizeEnvelopes(named);
    expect(namedModel.features[0]?.name).toBe('Named feature');
    expect(namedModel.scenarios[0]?.featureName).toBe('Named feature');
    expect(namedSummary.scenarios[0]?.feature).toBe('Named feature');

    const envelopes = [
      ...realFeatureEnvelopes(
        'First AST',
        'features/first-ast.feature',
        'first ast scenario',
        'first-ast',
        'PASSED',
        'shared-ast',
      ),
      ...realFeatureEnvelopes(
        'Second AST',
        'features/second-ast.feature',
        'second ast scenario',
        'second-ast',
        'PASSED',
        'shared-ast',
      ),
    ];
    const model = buildReportModel(envelopes);
    const summary = summarizeEnvelopes(envelopes);
    const html = await renderHtml(envelopes, { title: 'Duplicate AST id' });
    expect(model.features.map((feature) => feature.name)).toEqual([
      'Second AST',
    ]);
    expect(model.scenarios.map((scenario) => scenario.featureName)).toEqual([
      'Second AST',
      'Second AST',
    ]);
    expect(summary.scenarios.map((scenario) => scenario.feature)).toEqual([
      'Second AST',
      'Second AST',
    ]);
    expect(featureNames(html)).toEqual(['Second AST']);
  });

  it('uses the first feature document for a shared URI in both HTML and summary', async () => {
    const envelopes = [
      ...realFeatureEnvelopes(
        'First document',
        'features/shared.feature',
        'first scenario',
        'first',
      ),
      ...realFeatureEnvelopes(
        'Second document',
        'features/shared.feature',
        'second scenario',
        'second',
      ),
      ...featurelessEnvelopes({
        id: 'orphan',
        uri: 'features/shared.feature',
        name: 'orphan scenario',
      }),
    ];
    const model = buildReportModel(envelopes);
    const summary = summarizeEnvelopes(envelopes);
    const repeat = summarizeEnvelopes(envelopes);
    const html = await renderHtml(envelopes, { title: 'Shared URI' });

    expect(model.features.map((feature) => feature.name)).toEqual([
      'First document',
      'Second document',
    ]);
    expect(
      model.scenarios.find((scenario) => scenario.name === 'orphan scenario')
        ?.featureName,
    ).toBe('First document');
    expect(summary.counts.features).toBe(2);
    expect(
      summary.scenarios.find((scenario) => scenario.name === 'orphan scenario')
        ?.feature,
    ).toBe('First document');
    expect(featureNames(html)).toEqual(['First document', 'Second document']);
    expect(summary.counts.features).toBe(featureNames(html).length);
    expect(repeat).toEqual(summary);
  });

  it('groups matching raw sources and separates distinct raw sources with the same fallback label', () => {
    const shared = featurelessEnvelopes(
      { id: 'a1', uri: 'features/dupe.feature', name: 'first' },
      { id: 'b1', uri: 'features/other.feature', name: 'other' },
      { id: 'a2', uri: 'features/dupe.feature', name: 'second' },
      { id: 'u1', uri: '/home/alice', name: 'alice home' },
      { id: 'u2', uri: '/home/bob', name: 'bob home' },
    );
    const model = buildReportModel(shared);
    const summary = summarizeEnvelopes(shared);

    expect(model.features.map((feature) => feature.name)).toEqual([
      'features/dupe.feature',
      'features/other.feature',
      'Feature',
      'Feature',
    ]);
    expect(
      model.features[0]?.scenarios.map((scenario) => scenario.name),
    ).toEqual(['first', 'second']);
    expect(
      model.features[2]?.scenarios.map((scenario) => scenario.name),
    ).toEqual(['alice home']);
    expect(
      model.features[3]?.scenarios.map((scenario) => scenario.name),
    ).toEqual(['bob home']);
    expect(summary.counts.features).toBe(4);
    const byName = new Map(
      summary.scenarios.map((scenario) => [scenario.name, scenario.feature]),
    );
    expect(byName.get('first')).toBe('features/dupe.feature');
    expect(byName.get('second')).toBe('features/dupe.feature');
    expect(byName.get('other')).toBe('features/other.feature');
    expect(byName.get('alice home')).toBe('Feature');
    expect(byName.get('bob home')).toBe('Feature');

    const empty = featurelessEnvelopes(
      { id: 'e1', uri: '', name: 'empty one' },
      { id: 'e2', uri: '', name: 'empty two' },
    );
    const emptyModel = buildReportModel(empty);
    const emptySummary = summarizeEnvelopes(empty);
    expect(emptyModel.features.map((feature) => feature.name)).toEqual([
      'Feature',
    ]);
    expect(emptyModel.features[0]?.scenarios).toHaveLength(2);
    expect(emptySummary.counts.features).toBe(1);
    expect(emptySummary.scenarios.map((scenario) => scenario.feature)).toEqual([
      'Feature',
      'Feature',
    ]);
  });

  it('keeps a triage tooltip only when the source label differs from the feature name', async () => {
    const withLine = featurelessEnvelopes({
      id: 'triage-line',
      uri: 'features/triage.feature',
      name: '',
      status: 'FAILED',
      message: 'boom',
      location: { line: 7, column: 1 },
    });
    const withLineHtml = await renderHtml(withLine, { title: 'Triage line' });
    expect(withLineHtml).toContain(
      '<a class="triageFeature" href="#feature-1" title="features/triage.feature:7">',
    );

    const withoutLine = featurelessEnvelopes({
      id: 'triage-uri',
      uri: 'features/triage.feature',
      name: '',
      status: 'FAILED',
      message: 'boom',
    });
    const withoutLineHtml = await renderHtml(withoutLine, {
      title: 'Triage URI',
    });
    expect(withoutLineHtml).toContain(
      '<a class="triageFeature" href="#feature-1">',
    );
    expect(withoutLineHtml).not.toContain(
      '<a class="triageFeature" href="#feature-1" title=',
    );
  });

  it('keeps every executed status visible under one synthetic feature', async () => {
    const statuses = [
      'PASSED',
      'FAILED',
      'SKIPPED',
      'PENDING',
      'UNDEFINED',
      'AMBIGUOUS',
      'UNKNOWN',
    ];
    const specs: FeaturelessScenarioSpec[] = statuses.map((status) => ({
      id: `status-${status.toLowerCase()}`,
      uri: 'features/statuses.feature',
      name: `status ${status.toLowerCase()}`,
      status,
      ...(status === 'FAILED' ? { message: 'status failure' } : {}),
    }));
    const envelopes = featurelessEnvelopes(...specs);
    const model = buildReportModel(envelopes);
    const summary = summarizeEnvelopes(envelopes);
    const html = await renderHtml(envelopes, { title: 'Statuses' });

    expect(model.features).toHaveLength(1);
    expect(model.features[0]).toMatchObject({
      name: 'features/statuses.feature',
      status: 'failed',
    });
    expect(model.features[0]?.scenarios).toHaveLength(7);
    expect(summary.counts.features).toBe(1);
    expect(summary.counts.scenarios).toMatchObject({
      total: 7,
      passed: 1,
      failed: 1,
      skipped: 1,
      pending: 1,
      undefined: 1,
      ambiguous: 1,
      unknown: 1,
    });
    for (const scenario of summary.scenarios) {
      expect(scenario.feature).toBe('features/statuses.feature');
      expect(scenario.executed).toBe(true);
    }
    expect(featureNames(html)).toEqual(['features/statuses.feature']);
    for (const status of statuses) {
      const name = `status ${status.toLowerCase()}`;
      expect(html).toContain(`data-scenario-name="${name}"`);
      expect(summary.scenarios.find((row) => row.name === name)?.status).toBe(
        status.toLowerCase(),
      );
    }
  });

  it('keeps unexecuted-only synthetic features visible and prunes never-started ones', async () => {
    const startedOnly = featurelessEnvelopes({
      id: 'started',
      uri: 'features/started-only.feature',
      name: 'started without result',
      attempts: [{ noResult: true }],
    });
    const model = buildReportModel(startedOnly);
    const summary = summarizeEnvelopes(startedOnly);
    const html = await renderHtml(startedOnly, { title: 'Started only' });

    expect(model.features).toHaveLength(1);
    expect(model.features[0]).toMatchObject({
      name: 'features/started-only.feature',
      status: 'unknown',
    });
    expect(model.scenarios[0]).toMatchObject({
      name: 'started without result',
      executed: false,
      status: 'unknown',
      featureName: 'features/started-only.feature',
    });
    expect(summary.counts.features).toBe(1);
    expect(summary.counts.scenarios.total).toBe(0);
    expect(summary.scenarios).toEqual([
      expect.objectContaining({
        name: 'started without result',
        feature: 'features/started-only.feature',
        executed: false,
        status: 'unknown',
      }),
    ]);
    expect(featureNames(html)).toEqual(['features/started-only.feature']);
    expect(featureRowCount(html)).toBe(1);

    const neverStarted = featurelessEnvelopes({
      id: 'never',
      uri: 'features/never-started.feature',
      name: 'never started',
      noStart: true,
    });
    const neverModel = buildReportModel(neverStarted);
    const neverSummary = summarizeEnvelopes(neverStarted);
    const neverHtml = await renderHtml(neverStarted, {
      title: 'Never started',
    });
    expect(neverModel.features).toEqual([]);
    expect(neverModel.scenarios).toEqual([]);
    expect(neverModel.counts.features).toBe(0);
    expect(neverSummary.counts.features).toBe(0);
    expect(neverSummary.scenarios).toEqual([]);
    expect(featureRowCount(neverHtml)).toBe(0);
  });

  it('keeps a hook-only failed featureless scenario visible and failed', async () => {
    const envelopes = [
      {
        pickle: {
          id: 'hook-pickle',
          uri: 'features/hook-only.feature',
          name: 'hook only failure',
          language: 'en',
          astNodeIds: ['missing-hook-ast'],
          tags: [{ name: '@hook', astNodeId: 'tag-hook' }],
          steps: [],
        },
      },
      {
        hook: {
          id: 'hook-before',
          type: 'BEFORE_TEST_CASE',
          sourceReference: { uri: 'steps.ts', location: { line: 1 } },
        },
      },
      {
        testCase: {
          id: 'hook-case',
          pickleId: 'hook-pickle',
          testSteps: [{ id: 'hook-step', hookId: 'hook-before' }],
        },
      },
      {
        testCaseStarted: {
          id: 'hook-start',
          testCaseId: 'hook-case',
          attempt: 0,
          timestamp: { seconds: 1, nanos: 0 },
        },
      },
      {
        testStepFinished: {
          testCaseStartedId: 'hook-start',
          testStepId: 'hook-step',
          testStepResult: {
            status: 'FAILED',
            message: 'Before hook failed',
            duration: { seconds: 0, nanos: 1_000_000 },
          },
          timestamp: { seconds: 1, nanos: 1_000_000 },
        },
      },
      {
        testCaseFinished: {
          testCaseStartedId: 'hook-start',
          timestamp: { seconds: 1, nanos: 2_000_000 },
        },
      },
    ] as unknown as Envelope[];
    const model = buildReportModel(envelopes);
    const summary = summarizeEnvelopes(envelopes);
    const html = await renderHtml(envelopes, { title: 'Hook only' });

    expect(model.features).toHaveLength(1);
    expect(model.features[0]).toMatchObject({
      name: 'features/hook-only.feature',
      status: 'failed',
    });
    expect(model.scenarios[0]).toMatchObject({
      name: 'hook only failure',
      executed: true,
      status: 'failed',
      featureName: 'features/hook-only.feature',
    });
    expect(model.scenarios[0]?.steps).toEqual([]);
    expect(model.scenarios[0]?.hooks).toHaveLength(1);
    expect(summary.counts.features).toBe(1);
    expect(summary.counts.scenarios).toMatchObject({ total: 1, failed: 1 });
    expect(summary.scenarios[0]).toMatchObject({
      name: 'hook only failure',
      feature: 'features/hook-only.feature',
      status: 'failed',
      executed: true,
    });
    expect(featureNames(html)).toEqual(['features/hook-only.feature']);
    expect(html).toContain('Before hook failed');
    expect(html).toContain(
      `<p class="incidentFeature">features/hook-only.feature</p>`,
    );
  });

  it('keeps retries under the same synthetic feature and reports details', () => {
    const envelopes = featurelessEnvelopes({
      id: 'retry',
      uri: 'features/retry.feature',
      name: 'retries once',
      tags: ['@flaky'],
      location: { line: 7, column: 5 },
      attempts: [
        { status: 'FAILED', message: 'first boom', attempt: 0 },
        { status: 'PASSED', attempt: 1 },
      ],
    });
    const model = buildReportModel(envelopes);
    const run = buildLoadedRun(envelopes, { details: true });

    expect(model.features).toHaveLength(1);
    expect(model.features[0]).toMatchObject({
      name: 'features/retry.feature',
      status: 'passed',
    });
    expect(model.scenarios).toHaveLength(1);
    expect(model.scenarios[0]).toMatchObject({
      name: 'retries once',
      featureName: 'features/retry.feature',
      status: 'passed',
      attempt: 1,
      executed: true,
    });
    expect(model.scenarios[0]?.earlierAttempts).toHaveLength(1);
    expect(run.summary.counts.features).toBe(1);
    expect(run.summary.scenarios[0]).toMatchObject({
      name: 'retries once',
      feature: 'features/retry.feature',
      status: 'passed',
      attempt: 1,
      retries: 1,
      line: 7,
      column: 5,
      flaky: true,
    });
    expect(run.summary.flaky).toBe(1);
  });

  it('appends synthetic rows after real features in the model and orders exceptions first in HTML', async () => {
    const envelopes = [
      ...realFeatureEnvelopes(
        'Real feature',
        'features/real.feature',
        'real scenario',
        'real',
      ),
      ...featurelessEnvelopes(
        {
          id: 'pass',
          uri: 'features/pass.feature',
          name: 'featureless pass',
          status: 'PASSED',
        },
        {
          id: 'fail',
          uri: 'features/fail.feature',
          name: 'featureless fail',
          status: 'FAILED',
          message: 'synthetic failure',
        },
      ),
    ];
    const model = buildReportModel(envelopes);
    const summary = summarizeEnvelopes(envelopes);
    const html = await renderHtml(envelopes, { title: 'Mixed' });

    expect(model.features.map((feature) => feature.name)).toEqual([
      'Real feature',
      'features/pass.feature',
      'features/fail.feature',
    ]);
    expect(summary.counts.features).toBe(3);
    expect(summary.scenarios.map((scenario) => scenario.feature)).toEqual([
      'features/fail.feature',
      'features/pass.feature',
      'Real feature',
    ]);
    expect(featureNames(html)).toEqual([
      'features/fail.feature',
      'Real feature',
      'features/pass.feature',
    ]);
    expect([...html.matchAll(/class="featureUri"/g)]).toHaveLength(1);
    expect([...html.matchAll(/class="matrixUri"/g)]).toHaveLength(1);
    expect(html).toContain(
      '<span class="featureUri">features/real.feature:2</span>',
    );
  });

  it('does not duplicate a real feature when a featureless pickle shares its URI', async () => {
    const envelopes = [
      ...realFeatureEnvelopes(
        'Real feature',
        'features/real.feature',
        'real scenario',
        'real',
      ),
      ...featurelessEnvelopes({
        id: 'orphan',
        uri: 'features/real.feature',
        name: 'orphan same uri',
        status: 'PASSED',
      }),
    ];
    const model = buildReportModel(envelopes);
    const summary = summarizeEnvelopes(envelopes);
    const html = await renderHtml(envelopes, { title: 'Real wins' });

    expect(model.features).toHaveLength(1);
    expect(model.features[0]?.name).toBe('Real feature');
    expect(
      model.features[0]?.scenarios.map((scenario) => scenario.name),
    ).toEqual(['real scenario', 'orphan same uri']);
    expect(summary.counts.features).toBe(1);
    expect(summary.scenarios.map((scenario) => scenario.feature)).toEqual([
      'Real feature',
      'Real feature',
    ]);
    expect(featureNames(html)).toEqual(['Real feature']);
    expect(featureRowCount(html)).toBe(1);
    expect(html).toContain('data-scenario-name="orphan same uri"');
  });

  it('resolves a nameless real feature fallback URI from its document for every row and baseline identity', async () => {
    const envelopes = [
      ...realFeatureEnvelopes(
        undefined,
        'features/first.feature',
        'first row',
        'first',
        'PASSED',
        'shared-real',
      ),
      ...realFeatureEnvelopes(
        undefined,
        'features/second.feature',
        'second row',
        'second',
        'PASSED',
        'shared-real',
      ),
      ...realFeatureEnvelopes(
        undefined,
        'features/mixed.feature',
        'mixed row',
        'mixed',
        'PASSED',
        'shared-real',
      ),
    ];
    const index = indexRun(sanitizeEnvelopes(envelopes));
    const model = buildReportModel(envelopes);
    const summary = summarizeEnvelopes(envelopes);
    const identities = scenarioIdentities(index);
    const comparison = compareBaseline(summary, identities);
    const html = await renderHtml(envelopes, { title: 'Mixed URIs' });

    // The last definition for the shared AST id is the mixed.feature document;
    // its document URI is the fallback for every row even though the first two
    // pickles carry other URIs.
    expect(
      model.features.map((feature) => [feature.name, feature.uri]),
    ).toEqual([['features/mixed.feature', 'features/mixed.feature']]);
    expect(model.scenarios.map((scenario) => scenario.featureName)).toEqual([
      'features/mixed.feature',
      'features/mixed.feature',
      'features/mixed.feature',
    ]);
    expect(summary.scenarios.map((scenario) => scenario.feature)).toEqual([
      'features/mixed.feature',
      'features/mixed.feature',
      'features/mixed.feature',
    ]);
    expect(identities.map((identity) => identity.feature)).toEqual([
      'features/mixed.feature',
      'features/mixed.feature',
      'features/mixed.feature',
    ]);
    expect(comparison.changes.size).toBe(0);
    expect(comparison.block.counts).toEqual({
      newFailures: 0,
      fixed: 0,
      stillFailing: 0,
      other: 3,
      notInThisRun: 0,
      added: 0,
      ambiguous: 0,
    });
    expect(featureNames(html)).toEqual(['features/mixed.feature']);
    expect(html).toContain('<h2>features/mixed.feature</h2>');
    expect(html).not.toContain('<h2>features/first.feature</h2>');
    expect(html).not.toContain('<h2>features/second.feature</h2>');
    expect(html).toContain('Feature: features/mixed.feature');
  });

  it('uses the localized fallback for whitespace-only scenario names in inline copy metadata', async () => {
    const envelopes = featurelessEnvelopes({
      id: 'blank-scenario',
      uri: 'features/blank-scenario.feature',
      name: '   ',
      status: 'FAILED',
      message: 'blank failure',
    });
    const summary = summarizeEnvelopes(envelopes);
    const english = await renderHtml(envelopes, { title: 'Blank scenario' });
    const german = await renderHtml(envelopes, {
      title: 'Blank scenario DE',
      locale: 'de',
    });

    expect(summary.scenarios[0]?.name).toBe('   ');
    expect(english).toContain('<h3 class="scenarioName">(unnamed)</h3>');
    expect(english).toContain('data-scenario-name="(unnamed)"');
    expect(english).not.toContain('data-scenario-name="   "');
    expect(english).toContain('data-copy-scenario="(unnamed)"');
    expect(german).toContain('<h3 class="scenarioName">(unbenannt)</h3>');
    expect(german).toContain('data-scenario-name="(unbenannt)"');
    expect(german).toContain('data-copy-scenario="(unbenannt)"');
  });

  it('treats old blank-named real-feature baselines as a different identity', () => {
    const envelopes = realFeatureEnvelopes(
      '   ',
      'features/blank-retired.feature',
      'blank row',
      'blank-retired',
      'PASSED',
    );
    const summary = summarizeEnvelopes(envelopes);
    const identities = scenarioIdentities(
      indexRun(sanitizeEnvelopes(envelopes)),
    );

    expect(summary.scenarios[0]?.feature).toBe(
      'features/blank-retired.feature',
    );
    for (const feature of ['', '   ']) {
      const old = compareBaseline(
        {
          schemaVersion: 2,
          status: 'passed',
          scenarios: [
            {
              feature,
              name: 'blank row',
              uri: 'features/blank-retired.feature',
              status: 'passed',
              executed: true,
            },
          ],
        },
        identities,
      );
      expect(old.changes.get('blank-retired-pickle')).toBe('added');
      expect(old.block.counts).toEqual({
        newFailures: 0,
        fixed: 0,
        stillFailing: 0,
        other: 0,
        notInThisRun: 1,
        added: 1,
        ambiguous: 0,
      });
    }
    const fresh = compareBaseline(
      {
        schemaVersion: 2,
        status: 'passed',
        scenarios: [
          {
            feature: 'features/blank-retired.feature',
            name: 'blank row',
            uri: 'features/blank-retired.feature',
            status: 'passed',
            executed: true,
          },
        ],
      },
      identities,
    );
    expect(fresh.changes.size).toBe(0);
    expect(fresh.block.counts).toEqual({
      newFailures: 0,
      fixed: 0,
      stillFailing: 0,
      other: 1,
      notInThisRun: 0,
      added: 0,
      ambiguous: 0,
    });
  });

  it('sanitizes and escapes hostile featureless fallbacks and long names', async () => {
    const hostileUri = `features/\u001b[31m<img src=x onerror=alert(1)>\u202E${'a'.repeat(2050)}.feature`;
    const hostileName = `<script>alert("x")</script>${'n'.repeat(2000)}`;
    const envelopes = featurelessEnvelopes({
      id: 'hostile',
      uri: hostileUri,
      name: hostileName,
      status: 'FAILED',
      message: '<img src=x onerror=alert(2)>',
    });
    const expectedFeature = displayUri(hostileUri);
    const model = buildReportModel(envelopes);
    const summary = summarizeEnvelopes(envelopes);
    const html = await renderHtml(envelopes, { title: 'Hostile' });

    expect(expectedFeature).not.toContain('\u001b');
    expect(expectedFeature).not.toContain('\u202E');
    expect(model.features[0]?.name).toBe(expectedFeature);
    expect(expectedFeature).toContain('a'.repeat(2050));
    expect(expectedFeature.length).toBeGreaterThan(2000);
    expect(summary.scenarios[0]?.feature).toBe(expectedFeature);
    expect(summary.scenarios[0]?.uri).toBe(expectedFeature);
    expect(summary.scenarios[0]?.name).toBe(hostileName);
    expect(html).not.toContain('<img src=x onerror=alert(1)>');
    expect(html).not.toContain('<img src=x onerror=alert(2)>');
    expect(html).not.toContain('<script>alert("x")</script>');
    expect(html).toContain('a'.repeat(2050));
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
    expect(html).toContain('&lt;img src=x onerror=alert(2)&gt;');
    expect(html).toContain('&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;');
    expect(html).toContain('n'.repeat(2000));
  });
});
