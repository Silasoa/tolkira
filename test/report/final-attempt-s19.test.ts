import type { Envelope } from '@cucumber/messages';
import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { formatCiOutput } from '../../src/ci.js';
import { runCli } from '../../src/cli.js';
import { renderEmail } from '../../src/email.js';
import { buildHistoryRun, HISTORY_SCHEMA_VERSION } from '../../src/history.js';
import { renderReport, summarizeReport } from '../../src/index.js';
import { parseMessages } from '../../src/input/messages.js';
import { parsePlaywrightJson } from '../../src/input/playwright.js';
import { buildReportModel } from '../../src/report/model.js';
import { renderHtml } from '../../src/render/html.js';
import { createTranslator } from '../../src/render/i18n.js';
import { renderIncident } from '../../src/render/incident.js';
import { renderScenarioDetail } from '../../src/render/scenarios.js';
import { en } from '../../src/i18n/catalogs.js';
import { messagesEnvelopes } from '../helpers/details-fixtures.js';
import {
  legacyFixture,
  messagesFixture,
  playwrightFixture,
} from '../helpers/fixtures.js';
import { retryIncidentEnvelopes } from '../helpers/render-incident-fixtures.js';
import {
  earlierBlocks,
  attemptResult,
  retryReport,
  retrySpec,
} from '../helpers/retry-reports.js';

const playwrightRetry = playwrightFixture('retry-evidence.json');
const messagesRetry = messagesFixture('retry-evidence.ndjson');
const emptyRetry = messagesFixture('empty-retry.ndjson');
const screenshot = messagesFixture('screenshot.ndjson');
const legacyMinimal = legacyFixture('minimal.json');

const SENTINEL_ATTEMPT = 'ATTEMPT_META_SENTINEL {count}';
const SENTINEL_FINAL = 'FINAL_META_SENTINEL';

function visible(markup: string): string {
  return markup
    .replaceAll(/<[^>]*>/g, ' ')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
    .replaceAll('&amp;', '&')
    .replaceAll(/\s+/g, ' ')
    .trim();
}

function detailMetas(html: string): string[] {
  return [...html.matchAll(/<div class="detailMeta">([\s\S]*?)<\/div>/g)].map(
    (match) => visible(match[1] ?? ''),
  );
}

function incidentMeta(html: string): string {
  return visible(
    /<p class="incidentMeta">([\s\S]*?)<\/p>/.exec(html)?.[1] ?? '',
  );
}

function incidentDetail(html: string): string {
  const start = html.indexOf('<div class="incidentDetail"');
  if (start < 0) return '';
  const end = html.indexOf('</section>', start);
  return html.slice(start, end < 0 ? html.length : end);
}

function earlierListItems(block: string): string[] {
  const list =
    /<ol class="earlierAttemptList">([\s\S]*?)<\/ol>/.exec(block)?.[1] ?? '';
  return [...list.matchAll(/<li>([\s\S]*?)<\/li>/g)].map((match) =>
    visible(match[1] ?? ''),
  );
}

function scenarioChunk(html: string, name: string): string {
  const nameAt = html.indexOf(`>${name}<`);
  if (nameAt < 0) throw new Error(`scenario row ${name} not found`);
  const start = html.lastIndexOf('<details class="scenario"', nameAt);
  if (start < 0) throw new Error(`scenario row ${name} has no opening tag`);
  const next = html.indexOf('<details class="scenario"', start + 1);
  return html.slice(start, next < 0 ? html.length : next);
}

function expectFinalLabel(metas: string[], label: string, raw: RegExp): void {
  expect(metas.length).toBeGreaterThan(0);
  for (const meta of metas) {
    expect(meta).toContain(label);
    expect(meta).not.toMatch(raw);
    expect(meta).not.toMatch(
      new RegExp(`${label.replaceAll(' ', '\\s+')}\\s*[:#]?\\s*\\d+`),
    );
  }
}

/** One outline example with a failed earlier start and a passed final start. */
function outlineRetryEnvelopes(): Envelope[] {
  const uri = 'features/outline-retry.feature';
  return [
    {
      meta: {
        protocolVersion: '27.0.2',
        implementation: { name: 'cucumber-js', version: '11.2.0' },
        runtime: { name: 'node.js', version: '22.0.0' },
        os: { name: 'linux', version: 'test' },
        cpu: { name: 'x64' },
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
          name: 'Outline retry',
          description: '',
          children: [
            {
              scenario: {
                id: 'outline-scenario',
                tags: [],
                location: { line: 2, column: 1 },
                keyword: 'Scenario Outline',
                name: 'Retries an example <n>',
                description: '',
                steps: [
                  {
                    id: 'outline-step-ast',
                    location: { line: 3, column: 3 },
                    keyword: 'Given ',
                    keywordType: 'Context',
                    text: 'a step',
                  },
                ],
                examples: [
                  {
                    id: 'outline-examples',
                    tags: [],
                    location: { line: 5, column: 3 },
                    keyword: 'Examples',
                    name: 'Retry rows',
                    description: '',
                    tableHeader: {
                      id: 'outline-header',
                      location: { line: 6, column: 5 },
                      cells: [{ location: { line: 6, column: 7 }, value: 'n' }],
                    },
                    tableBody: [
                      {
                        id: 'outline-row-1',
                        location: { line: 7, column: 5 },
                        cells: [
                          { location: { line: 7, column: 7 }, value: '1' },
                        ],
                      },
                    ],
                  },
                ],
              },
            },
          ],
        },
        comments: [],
      },
    },
    {
      pickle: {
        id: 'outline-pickle',
        uri,
        location: { line: 7, column: 5 },
        astNodeIds: ['outline-scenario', 'outline-row-1'],
        name: 'Retries an example 1',
        language: 'en',
        steps: [
          {
            id: 'outline-pickle-step',
            text: 'a step',
            type: 'Context',
            astNodeIds: ['outline-step-ast', 'outline-row-1'],
          },
        ],
        tags: [],
      },
    },
    {
      testCase: {
        id: 'outline-case',
        pickleId: 'outline-pickle',
        testSteps: [
          { id: 'outline-test-step', pickleStepId: 'outline-pickle-step' },
        ],
      },
    },
    {
      testCaseStarted: {
        id: 'outline-start-1',
        testCaseId: 'outline-case',
        attempt: 0,
        timestamp: { seconds: 1, nanos: 0 },
      },
    },
    {
      testStepFinished: {
        testCaseStartedId: 'outline-start-1',
        testStepId: 'outline-test-step',
        testStepResult: {
          status: 'FAILED',
          duration: { seconds: 1, nanos: 0 },
          message: 'Error: first outline attempt',
        },
        timestamp: { seconds: 1, nanos: 1 },
      },
    },
    {
      testCaseFinished: {
        testCaseStartedId: 'outline-start-1',
        timestamp: { seconds: 1, nanos: 2 },
        willBeRetried: true,
      },
    },
    {
      testCaseStarted: {
        id: 'outline-start-2',
        testCaseId: 'outline-case',
        attempt: 1,
        timestamp: { seconds: 2, nanos: 0 },
      },
    },
    {
      testStepFinished: {
        testCaseStartedId: 'outline-start-2',
        testStepId: 'outline-test-step',
        testStepResult: {
          status: 'PASSED',
          duration: { seconds: 0, nanos: 500 },
        },
        timestamp: { seconds: 2, nanos: 1 },
      },
    },
    {
      testCaseFinished: {
        testCaseStartedId: 'outline-start-2',
        timestamp: { seconds: 2, nanos: 2 },
        willBeRetried: false,
      },
    },
  ] as unknown as Envelope[];
}

describe('S19 final attempt label', () => {
  it('labels a Playwright retried scenario Final attempt and keeps earlier attempts', async () => {
    const html = await renderReport(playwrightRetry, {
      title: 'Retry evidence',
    });
    const metas = detailMetas(html);

    expect(metas).toHaveLength(1);
    expectFinalLabel(metas, 'Final attempt', /Attempt:\s*\d/);
    expect(html).not.toContain('Attempt: 2');
    const block = earlierBlocks(html)[0] ?? '';
    expect(block).toContain('Earlier attempts (1)');
    const items = earlierListItems(block);
    expect(items).toHaveLength(1);
    expect(items[0]).toContain('Attempt 1');
    expect(items[0]).toContain('Failed');
    expect(items[0]).toContain('Error: payment gateway timed out');

    const summary = await summarizeReport(playwrightRetry);
    expect(summary.scenarios[0]?.attempt).toBe(1);
  });

  it('labels a retried Messages scenario Final attempt instead of raw Attempt: 1', async () => {
    const html = await renderReport(messagesRetry, {
      title: 'Messages retry',
    });
    const metas = detailMetas(html);

    expect(metas).toHaveLength(1);
    expectFinalLabel(metas, 'Final attempt', /Attempt:\s*\d/);
    expect(html).not.toContain('Attempt: 1');

    const block = earlierBlocks(html)[0] ?? '';
    expect(block).toContain('Earlier attempts (2)');
    const items = earlierListItems(block);
    expect(items).toHaveLength(2);
    expect(items[0]).toContain('Attempt 1');
    expect(items[0]).toContain('Failed');
    expect(items[0]).toContain('Error: <b>first</b> attempt failed evil');
    expect(items[1]).toContain('Attempt 2');
    expect(items[1]).toContain('Passed');
    expect(items[0]).not.toContain('Attempt 2');
    expect(items[1]).not.toContain('Attempt 1');

    const summary = await summarizeReport(messagesRetry);
    expect(summary.scenarios[0]?.attempt).toBe(0);
  });

  it('keeps raw-attempt unexecuted retry rows with earlier attempts on Final attempt', async () => {
    const html = await renderReport(emptyRetry, { title: 'Retry' });
    const metas = detailMetas(html);

    expect(metas).toHaveLength(1);
    expectFinalLabel(metas, 'Final attempt', /Attempt:\s*\d/);
    expect(html).not.toContain('Attempt: 2');
    const block = earlierBlocks(html)[0] ?? '';
    expect(block).toContain('Earlier attempts (1)');
    expect(earlierListItems(block)[0]).toContain('Attempt 1');
  });

  it('localizes the retried detail label to Letzter Versuch and keeps German earlier attempts', async () => {
    const messagesHtml = await renderReport(messagesRetry, {
      title: 'Wiederholung',
      locale: 'de',
    });
    const messagesMetas = detailMetas(messagesHtml);

    expect(messagesHtml).toContain('<html lang="de" dir="ltr">');
    expect(messagesMetas).toHaveLength(1);
    expectFinalLabel(messagesMetas, 'Letzter Versuch', /Versuch:\s*\d/);
    expect(messagesHtml).not.toContain('Versuch: 1');
    expect(messagesHtml).not.toContain('Final attempt');
    const messagesBlock = earlierBlocks(messagesHtml)[0] ?? '';
    expect(messagesBlock).toContain('Frühere Versuche (2)');
    const messagesItems = earlierListItems(messagesBlock);
    expect(messagesItems).toHaveLength(2);
    expect(messagesItems[0]).toContain('Versuch 1');
    expect(messagesItems[0]).toContain('Fehlgeschlagen');
    expect(messagesItems[1]).toContain('Versuch 2');
    expect(messagesItems[1]).toContain('Bestanden');

    const playwrightHtml = await renderReport(playwrightRetry, {
      title: 'Wiederholung',
      locale: 'de',
    });
    expectFinalLabel(
      detailMetas(playwrightHtml),
      'Letzter Versuch',
      /Versuch:\s*\d/,
    );
    expect(playwrightHtml).not.toContain('Versuch: 2');
    const playwrightBlock = earlierBlocks(playwrightHtml)[0] ?? '';
    expect(playwrightBlock).toContain('Frühere Versuche (1)');
    expect(earlierListItems(playwrightBlock)[0]).toContain('Versuch 1');
  });

  it.each([
    [
      'en',
      'Final attempt',
      /Attempt:\s*\d/,
      'Earlier attempts (2)',
      ['Attempt 1', 'Attempt 2'],
    ],
    [
      'de',
      'Letzter Versuch',
      /Versuch:\s*\d/,
      'Frühere Versuche (2)',
      ['Versuch 1', 'Versuch 2'],
    ],
  ] as const)(
    'labels the incident summary Final attempt and omits the incident detail meta (%s)',
    async (locale, label, raw, summaryLabel, earlierLabels) => {
      const html = await renderHtml(await retryIncidentEnvelopes(), {
        title: 'Retry incident',
        locale,
      });
      const summary = incidentMeta(html);
      const detail = incidentDetail(html);
      const blocks = earlierBlocks(html);

      expect(summary).toContain(label);
      expect(summary).not.toMatch(raw);
      expect(summary).not.toMatch(
        new RegExp(`${label.replaceAll(' ', '\\s+')}\\s*[:#]?\\s*\\d+`),
      );
      expect(detailMetas(html)).toHaveLength(0);
      expect(detail).not.toContain('class="detailMeta"');
      expect(detail).not.toContain(label);
      expect(html).not.toMatch(raw);
      expect(blocks).toHaveLength(1);
      for (const block of blocks) {
        expect(block).toContain(summaryLabel);
        const items = earlierListItems(block);
        expect(items).toHaveLength(2);
        expect(items[0]).toContain(earlierLabels[0]);
        expect(items[1]).toContain(earlierLabels[1]);
        expect(items[0]).not.toContain(earlierLabels[1]);
        expect(items[1]).not.toContain(earlierLabels[0]);
      }
    },
  );

  it('uses report.finalAttemptMeta for retried detail and incident and report.attemptMeta otherwise', async () => {
    const t = createTranslator('en', {
      catalog: {
        ...(en as unknown as Record<string, string>),
        'report.attemptMeta': SENTINEL_ATTEMPT,
        'report.finalAttemptMeta': SENTINEL_FINAL,
      },
    });
    const retryModel = buildReportModel(await retryIncidentEnvelopes());
    const retryScenario = retryModel.scenarios[0];
    const retryFeature = retryModel.features[0];
    if (!retryScenario || !retryFeature) {
      throw new Error('expected the retried incident model');
    }
    const retryDetail = renderScenarioDetail(retryScenario, t);
    const retryIncident = renderIncident(
      { feature: retryFeature, scenario: retryScenario, count: 1 },
      t,
    );
    expect(visible(retryDetail)).toContain(SENTINEL_FINAL);
    expect(visible(retryDetail)).not.toContain('ATTEMPT_META_SENTINEL');
    expect(visible(retryIncident)).toContain(SENTINEL_FINAL);
    expect(visible(retryIncident)).not.toContain('ATTEMPT_META_SENTINEL');
    expect(retryIncident).not.toContain('class="detailMeta"');
    expect(retryIncident.match(new RegExp(SENTINEL_FINAL, 'g'))).toHaveLength(
      1,
    );

    const singleEnvelopes = parseMessages(
      await readFile(screenshot, 'utf8'),
      screenshot,
    );
    const singleModel = buildReportModel(singleEnvelopes);
    const singleScenario = singleModel.scenarios[0];
    const singleFeature = singleModel.features[0];
    if (!singleScenario || !singleFeature) {
      throw new Error('expected the single-attempt model');
    }
    const singleDetail = renderScenarioDetail(singleScenario, t);
    const singleIncident = renderIncident(
      { feature: singleFeature, scenario: singleScenario, count: 1 },
      t,
    );
    expect(visible(singleDetail)).toContain('ATTEMPT_META_SENTINEL 1');
    expect(visible(singleDetail)).not.toContain(SENTINEL_FINAL);
    expect(visible(singleIncident)).toContain('ATTEMPT_META_SENTINEL 1');
    expect(visible(singleIncident)).not.toContain(SENTINEL_FINAL);
    expect(singleIncident).not.toContain('class="detailMeta"');
  });

  it('keeps Attempt: <n> for single-attempt and empty-earlier-attempt scenarios', async () => {
    const singleHtml = await renderReport(screenshot, { title: 'Single' });
    const incidentHtml = incidentDetail(singleHtml);
    expect(incidentHtml).not.toContain('class="detailMeta"');
    expect(detailMetas(incidentHtml)).toHaveLength(0);
    expect(detailMetas(singleHtml)).toHaveLength(1);
    expect(
      detailMetas(scenarioChunk(singleHtml, 'Attach a screenshot')),
    ).toHaveLength(1);
    expect(
      detailMetas(scenarioChunk(singleHtml, 'Attach a screenshot'))[0],
    ).toContain('Attempt: 1');
    expect(incidentMeta(singleHtml)).toContain('Attempt: 1');
    expect(singleHtml).not.toContain('Final attempt');
    expect(singleHtml).not.toContain('Letzter Versuch');

    const legacyHtml = await renderReport(legacyMinimal, {
      title: 'Legacy minimal',
    });
    expect(detailMetas(legacyHtml)[0]).toContain('Attempt: 1');
    expect(legacyHtml).not.toContain('Final attempt');

    const rawEnvelopes = messagesEnvelopes({
      uri: 'features/raw-attempt.feature',
      scenarios: [
        {
          id: 'raw-attempt',
          name: 'Single raw attempt',
          attempts: [{ attempt: 2, status: 'PASSED' }],
        },
      ],
    });
    const rawHtml = await renderHtml(rawEnvelopes, { title: 'Raw attempt' });
    expect(detailMetas(rawHtml)[0]).toContain('Attempt: 3');
    expect(rawHtml).not.toContain('Final attempt');
    expect(buildReportModel(rawEnvelopes).scenarios[0]?.attempt).toBe(2);

    const model = buildReportModel(
      parseMessages(await readFile(screenshot, 'utf8'), screenshot),
    );
    const scenario = model.scenarios[0];
    const feature = model.features[0];
    if (!scenario || !feature) throw new Error('expected screenshot model');
    const emptyEarlier = { ...scenario, earlierAttempts: [] };
    const t = createTranslator('en');
    expect(visible(renderScenarioDetail(emptyEarlier, t))).toContain(
      'Attempt: 1',
    );
    expect(visible(renderScenarioDetail(emptyEarlier, t))).not.toContain(
      'Final attempt',
    );
    const incident = renderIncident(
      { feature, scenario: emptyEarlier, count: 1 },
      t,
    );
    expect(incidentMeta(incident)).toContain('Attempt: 1');
    expect(incidentMeta(incident)).not.toContain('Final attempt');
    expect(incident).not.toContain('class="detailMeta"');
  });

  it('labels only retried rows in a mixed report', async () => {
    const { envelopes } = await parsePlaywrightJson(
      retryReport([
        retrySpec('stays single', [
          attemptResult({ retry: 0, status: 'passed', duration: 50 }),
        ]),
        retrySpec('was retried', [
          attemptResult({ retry: 0, message: 'Error: first try' }),
          attemptResult({ retry: 1, status: 'passed', duration: 60 }),
        ]),
      ]),
      'mixed-retry.json',
    );
    const html = await renderHtml(envelopes, { title: 'Mixed retry' });
    const singleRows = detailMetas(scenarioChunk(html, 'stays single'));
    const retriedRows = detailMetas(scenarioChunk(html, 'was retried'));

    expect(singleRows).toHaveLength(1);
    expect(singleRows[0]).toContain('Attempt: 1');
    expect(singleRows[0]).not.toContain('Final attempt');
    expect(retriedRows).toHaveLength(1);
    expectFinalLabel(retriedRows, 'Final attempt', /Attempt:\s*\d/);
    const block = earlierBlocks(scenarioChunk(html, 'was retried'))[0] ?? '';
    expect(block).toContain('Earlier attempts (1)');
    expect(earlierListItems(block)[0]).toContain('Attempt 1');
  });

  it('labels the final row at the 3-of-5 earlier-attempt cap without a raw attempt number', async () => {
    const results = [0, 1, 2, 3, 4].map((retry) =>
      attemptResult({ retry, message: `Error: failure ${retry + 1}` }),
    );
    results.push(attemptResult({ retry: 5, status: 'passed', duration: 100 }));
    const { envelopes } = await parsePlaywrightJson(
      retryReport([retrySpec('retries five times', results)]),
      'cap-retry.json',
    );
    const html = await renderHtml(envelopes, { title: 'Five retries' });
    const metas = detailMetas(html);

    expect(metas).toHaveLength(1);
    expectFinalLabel(metas, 'Final attempt', /Attempt:\s*\d/);
    expect(html).not.toContain('Attempt: 6');
    const block = earlierBlocks(html)[0] ?? '';
    expect(block).toContain('Earlier attempts (3 of 5)');
    const items = earlierListItems(block);
    expect(items).toHaveLength(3);
    for (const attempt of [1, 2, 3]) {
      expect(items[attempt - 1]).toContain(`Attempt ${attempt}`);
    }
    expect(block).not.toContain('Attempt 4');
    expect(block).not.toContain('Attempt 5');
    expect(buildReportModel(envelopes).scenarios[0]?.attempt).toBe(5);
  });

  it('uses Final attempt for a retried outline example', async () => {
    const envelopes = outlineRetryEnvelopes();
    const html = await renderHtml(envelopes, { title: 'Outline retry' });
    const metas = detailMetas(html);

    expect(html).toContain('data-outline');
    expect(html).toContain('data-example="#1.1"');
    expect(metas).toHaveLength(1);
    expectFinalLabel(metas, 'Final attempt', /Attempt:\s*\d/);
    expect(html).not.toContain('Attempt: 2');
    const block = earlierBlocks(html)[0] ?? '';
    expect(block).toContain('Earlier attempts (1)');
    expect(earlierListItems(block)[0]).toContain('Attempt 1');
    expect(block).toContain('Error: first outline attempt');
    expect(buildReportModel(envelopes).scenarios[0]?.attempt).toBe(1);
  });

  it('keeps summary attempt raw and email, CI, JSON and history free of the report label', async () => {
    const now = new Date('2026-12-22T00:00:00.000Z');
    for (const [name, file, rawAttempt] of [
      ['Playwright', playwrightRetry, 1],
      ['Messages', messagesRetry, 0],
    ] as const) {
      const summary = await summarizeReport(file);
      expect(summary.scenarios[0]?.attempt, name).toBe(rawAttempt);
      const json = JSON.stringify(summary);
      expect(json, name).not.toContain('Final attempt');
      expect(json, name).not.toContain('Letzter Versuch');
      expect(json, name).not.toContain('earlierAttempt');

      for (const format of ['github', 'azure', 'markdown'] as const) {
        const output = formatCiOutput(summary, format);
        expect(output, `${name} ${format}`).not.toContain('Final attempt');
        expect(output, `${name} ${format}`).not.toContain('Letzter Versuch');
      }

      const englishEmail = renderEmail(summary, {
        title: 'Retry evidence',
        locale: 'en',
        now,
      });
      const germanEmail = renderEmail(summary, {
        title: 'Retry evidence',
        locale: 'de',
        now,
      });
      expect(englishEmail, name).not.toContain('Final attempt');
      expect(germanEmail, name).not.toContain('Letzter Versuch');
      expect(englishEmail, name).not.toContain('Letzter Versuch');
      expect(germanEmail, name).not.toContain('Final attempt');

      const history = buildHistoryRun(summary, 'Retry evidence', now);
      expect(HISTORY_SCHEMA_VERSION).toBe(1);
      expect(JSON.stringify(history), name).not.toContain('Final attempt');
      expect(JSON.stringify(history), name).not.toContain('Letzter Versuch');
    }

    let stdout = '';
    const code = await runCli([playwrightRetry, '--json'], {
      stdout: (text) => {
        stdout += text;
      },
      stderr: () => undefined,
    });
    expect(code).toBe(0);
    const cliJson = JSON.parse(stdout) as {
      scenarios: Array<{ attempt?: number }>;
    };
    expect(cliJson.scenarios[0]?.attempt).toBe(1);
    expect(stdout).not.toContain('Final attempt');
    expect(stdout).not.toContain('Letzter Versuch');
  });
});
