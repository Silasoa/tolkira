import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import type { BaselineSummary } from '../../src/index.js';
import { renderReport } from '../../src/index.js';
import {
  de as generatedDe,
  en as generatedEn,
} from '../../src/i18n/catalogs.js';
import { buildReportModel } from '../../src/report/model.js';
import { orderFeatures } from '../../src/render/format.js';
import { renderHtml } from '../../src/render/html.js';
import { createTranslator } from '../../src/render/i18n.js';
import * as incidentModule from '../../src/render/incident.js';
import { renderIncident, selectIncident } from '../../src/render/incident.js';
import { renderScenarioDetail } from '../../src/render/scenarios.js';
import {
  cleanupTempDirs,
  makeTempDir,
  writeText,
} from '../helpers/baseline-helpers.js';
import {
  failedIncident,
  incidentEnvelopes,
  incidentJson,
  LOG_BODY,
  PNG_1X1,
  retryIncidentEnvelopes,
  rulesOutlineEnvelopes,
  step,
  type IncidentRunSpec,
  type IncidentStatus,
} from '../helpers/render-incident-fixtures.js';
import { featureList, sectionAt } from '../helpers/render-helpers.js';

afterEach(cleanupTempDirs);

const enLocale = JSON.parse(
  readFileSync(
    new URL('../../src/i18n/locales/en.json', import.meta.url),
    'utf8',
  ),
) as Record<string, { message: string; description: string }>;
const deLocale = JSON.parse(
  readFileSync(
    new URL('../../src/i18n/locales/de.json', import.meta.url),
    'utf8',
  ),
) as Record<string, string>;

function incidentSection(html: string): string {
  const match = /<section\b[^>]*\bid="incident"[^>]*>/.exec(html);
  return match?.index === undefined ? '' : sectionAt(html, match.index);
}

function incidentSummary(html: string): string {
  const panel = incidentSection(html);
  const detail = panel.indexOf('incidentDetail');
  return detail < 0 ? panel : panel.slice(0, detail);
}

function incidentDetail(html: string): string {
  const panel = incidentSection(html);
  const detail = panel.indexOf('incidentDetail');
  return detail < 0 ? '' : panel.slice(detail);
}

function triageSection(html: string): string {
  const start = html.indexOf('data-triage');
  if (start < 0) return '';
  const end = html.indexOf('id="feature-list"', start);
  return html.slice(start, end < 0 ? html.length : end);
}

function rowFor(html: string, id: string): string {
  const list = featureList(html);
  const at = list.indexOf(`id="${id}"`);
  if (at < 0) return '';
  const start = list.lastIndexOf('<', at);
  const nextDetails = list.indexOf('<details class="scenario"', at);
  const nextDiv = list.indexOf('<div class="scenario"', at);
  const ends = [nextDetails, nextDiv].filter((index) => index > start);
  return list.slice(start, ends.length ? Math.min(...ends) : list.length);
}

function errorBlocks(markup: string): string[] {
  return [...markup.matchAll(/<pre class="error">([\s\S]*?)<\/pre>/g)].map(
    (match) => match[1] ?? '',
  );
}

function oneScenario(
  name: string,
  status: IncidentStatus,
  message?: string,
): IncidentRunSpec {
  return {
    features: [
      {
        name: 'Incident feature',
        scenarios: [
          {
            name,
            status,
            ...(message === undefined ? {} : { message }),
          },
        ],
      },
    ],
  };
}

async function render(spec: IncidentRunSpec, locale?: string): Promise<string> {
  return renderHtml(incidentEnvelopes(spec), {
    title: 'Incident',
    ...(locale === undefined ? {} : { locale }),
  });
}

function directIncident(
  incident: ReturnType<typeof selectIncident>,
  staticMode = false,
): string {
  if (!incident) throw new Error('fixture has no incident');
  return renderIncident(incident, createTranslator('en'), staticMode);
}

describe('incident summary and detail roles', () => {
  it('keeps context in the summary and the full error once in the detail', async () => {
    const html = await render({
      startedAt: new Date('2026-01-05T09:30:00.000Z'),
      features: [
        {
          name: 'Checkout',
          uri: 'features/checkout.feature',
          tags: ['@shop'],
          scenarios: [
            {
              name: 'pays an invoice',
              tags: ['@billing'],
              line: 3,
              steps: [
                step('opens the page', { durationMs: 1000 }),
                step('the payment fails', {
                  keyword: 'Then',
                  status: 'failed',
                  durationMs: 500,
                  message: 'Expected 200 but got 500\n  at checkout.ts:42',
                }),
              ],
            },
          ],
        },
      ],
    });
    const panel = incidentSection(html);
    const summary = incidentSummary(html);
    const detail = incidentDetail(html);

    expect(summary).toContain('Checkout');
    expect(summary).toContain('pays an invoice');
    expect(summary).toMatch(/>Failed</);
    expect(summary).toContain('2 steps');
    expect(summary).toContain('1.50 s');
    expect(summary).toContain('@billing');
    expect(summary).toContain('features/checkout.feature:3');
    expect(summary).toContain('Attempt: 1');
    expect(summary).toContain('Started: 2026-01-05 09:30 UTC');
    expect(summary).toContain('First failure:');
    expect(summary).toContain('the payment fails');
    expect(summary).toContain('No evidence attached.');
    expect(summary).not.toContain('incidentErrorLead');
    expect(summary).not.toContain('Expected 200 but got 500');
    expect(summary).not.toContain('at checkout.ts:42');
    expect(summary).not.toContain('Feature:');
    expect(panel.indexOf('No evidence attached.')).toBeLessThan(
      panel.indexOf('incidentDetail'),
    );

    expect(detail).toContain('class="scenarioDetail incidentCompact"');
    expect(detail).not.toContain('class="detailMeta"');
    expect(detail).not.toContain('Feature: Checkout');
    expect(detail).not.toContain('Attempt: 1');
    expect(detail).not.toContain('Started:');
    expect(detail).not.toContain('Rule:');
    expect(errorBlocks(detail)).toEqual([
      'Expected 200 but got 500\n  at checkout.ts:42',
    ]);
    expect(panel.match(/Expected 200 but got 500/g) ?? []).toHaveLength(1);
    const row = rowFor(html, 'scenario-1-1');
    expect(row.startsWith('<div class="scenario"')).toBe(true);
    expect(row.startsWith('<details')).toBe(false);
    expect(row).toContain('data-scenario');
    expect(row).toContain('class="scenarioButton scenarioRowLink"');
    expect(row).toContain('href="#incident"');
    expect(row).toContain('Shown above');
    expect(row).not.toContain('detailInline');
    expect(row).not.toContain('detailMeta');
    expect(row).not.toContain('data-copy-failure');
    // data-search keeps error text searchable; the row renders no error markup.
    expect(row.replace(/ data-search="[^"]*"/, '')).not.toContain(
      'Expected 200',
    );
    expect(row).not.toContain('<pre class="error">');
    expect(row).not.toContain('tabindex');

    const triage = triageSection(html);
    expect(triage).toContain('href="#incident"');
    expect(triage).toContain('pays an invoice');
    expect(triage).not.toContain('class="triageReason"');
    expect(triage).not.toContain('First failure:');
    expect(triage).not.toContain('Expected 200');
  });

  it('keeps a long stack trace complete in the detail and copy scope only', async () => {
    const message = `AssertionError: expected the request to settle\n${'  at frame.ts:42\n'.repeat(120)}`;
    const html = await render({
      features: [
        {
          name: 'Long error',
          scenarios: [
            {
              name: 'fails long',
              steps: [step('the check', { status: 'failed', message })],
            },
          ],
        },
      ],
    });
    const summary = incidentSummary(html);
    const detail = incidentDetail(html);

    expect(summary).toContain('the check');
    expect(summary).toMatch(/>Failed</);
    expect(summary).not.toContain('AssertionError');
    expect(summary).not.toContain('frame.ts');
    expect(errorBlocks(detail)).toEqual([message.trim()]);
    expect(detail.match(/class="error"/g) ?? []).toHaveLength(1);
    expect(detail).toContain('data-copy-scope');
    expect(detail).toContain('data-copy-failure');
    expect(detail).not.toContain('class="detailMeta"');
  });

  it('names before and after hook failures without a summary error preview', async () => {
    const before = await render({
      features: [
        {
          name: 'Hooks',
          scenarios: [
            {
              name: 'before hook fails',
              before: [
                {
                  at: 'before',
                  status: 'failed',
                  message: 'Login setup failed\n  at hooks.ts:7',
                },
              ],
              steps: [step('a passed step')],
            },
          ],
        },
      ],
    });
    const beforeSummary = incidentSummary(before);
    const beforeDetail = incidentDetail(before);
    expect(beforeSummary).toContain('First failure:');
    expect(beforeSummary).toContain('Before');
    expect(beforeSummary).not.toContain('Login setup failed');
    expect(beforeSummary).not.toContain('incidentErrorLead');
    expect(errorBlocks(beforeDetail)).toEqual([
      'Login setup failed\n  at hooks.ts:7',
    ]);
    expect(beforeDetail).not.toContain('class="detailMeta"');

    const after = await render({
      features: [
        {
          name: 'Hooks',
          scenarios: [
            {
              name: 'after hook fails',
              steps: [step('a passed step')],
              after: [
                {
                  at: 'after',
                  status: 'failed',
                  message: 'Browser cleanup failed\n  at hooks.ts:9',
                },
              ],
            },
          ],
        },
      ],
    });
    const afterSummary = incidentSummary(after);
    const afterDetail = incidentDetail(after);
    expect(afterSummary).toContain('After');
    expect(afterSummary).not.toContain('Browser cleanup failed');
    expect(afterSummary).not.toContain('incidentErrorLead');
    expect(errorBlocks(afterDetail)).toEqual([
      'Browser cleanup failed\n  at hooks.ts:9',
    ]);
    expect(afterDetail).not.toContain('class="detailMeta"');
  });

  it('keeps diagnostic and status leads for undefined, ambiguous and pending', async () => {
    const undefinedHtml = await render(
      oneScenario('undefined row', 'undefined'),
    );
    const ambiguousHtml = await render(
      oneScenario('ambiguous row', 'ambiguous'),
    );
    const pendingHtml = await render(oneScenario('pending row', 'pending'));

    const undefinedSummary = incidentSummary(undefinedHtml);
    const ambiguousSummary = incidentSummary(ambiguousHtml);
    const pendingSummary = incidentSummary(pendingHtml);

    expect(undefinedSummary).toContain('No step definition found.');
    expect(undefinedSummary).toContain('a step');
    expect(undefinedSummary).toContain('incidentErrorLead');
    expect(undefinedSummary).not.toContain('First failure');
    expect(incidentDetail(undefinedHtml)).toContain(
      'data-diagnostic="undefined"',
    );
    expect(incidentDetail(undefinedHtml)).not.toContain('class="detailMeta"');

    expect(ambiguousSummary).toContain(
      'Multiple matching step definitions found',
    );
    expect(ambiguousSummary).toContain('a step');
    expect(ambiguousSummary).toContain('incidentErrorLead');
    expect(ambiguousSummary).not.toContain('found:');
    expect(ambiguousSummary).not.toContain('First failure');
    expect(incidentDetail(ambiguousHtml)).toContain(
      'data-diagnostic="ambiguous"',
    );
    expect(incidentDetail(ambiguousHtml)).not.toContain('class="detailMeta"');

    expect(pendingSummary).toContain('Pending');
    expect(pendingSummary).toContain('Needs attention');
    expect(pendingSummary).not.toContain('First failure');
    expect(pendingSummary).not.toContain('incidentErrorLead');
    expect(incidentDetail(pendingHtml)).not.toContain('class="detailMeta"');
  });

  it('omits the empty error block for a failed step without a message', async () => {
    const html = await render({
      features: [
        {
          name: 'Empty error',
          scenarios: [
            {
              name: 'fails silently',
              steps: [
                step('a passed step'),
                step('the failing step', { status: 'failed' }),
              ],
            },
          ],
        },
      ],
    });
    const panel = incidentSection(html);
    const summary = incidentSummary(html);

    expect(summary).toContain('the failing step');
    expect(summary).toMatch(/>Failed</);
    expect(summary).toContain('First failure:');
    expect(summary).not.toContain('incidentErrorLead');
    expect(panel).not.toContain('<pre class="error">');
    expect(panel).not.toContain('class="error"');
    expect(incidentDetail(html)).not.toContain('class="detailMeta"');
    expect(incidentDetail(html)).toContain('data-status="failed"');
  });

  it('names the final attempt in the summary and omits the repeated detail meta', async () => {
    const html = await renderHtml(await retryIncidentEnvelopes(), {
      title: 'Retries',
    });
    const summary = incidentSummary(html);
    const detail = incidentDetail(html);

    expect(summary).toContain('Final attempt');
    expect(summary).not.toMatch(/Attempt:\s*\d/);
    expect(summary).not.toContain('Error: upload failed');
    expect(detail).not.toContain('class="detailMeta"');
    expect(detail).not.toContain('Final attempt');
    expect(detail).not.toContain('Feature:');
    expect(detail).toContain('Earlier attempts (2)');
    expect(detail).toContain('Error: upload failed');
    expect(errorBlocks(detail)).toContain('Error: upload failed');
  });

  it('moves rule metadata to the summary and keeps grouped meta in scenario rows', async () => {
    const html = await renderHtml(await rulesOutlineEnvelopes(), {
      title: 'Outlines',
    });
    const summary = incidentSummary(html);
    const detail = incidentDetail(html);

    expect(summary).toContain('Rules with outlines and backgrounds');
    expect(summary).toContain('Rule: Outline rule');
    expect(summary).toContain('These are failing #2.1 · Eating cucumbers');
    expect(detail).not.toContain('class="detailMeta"');
    expect(detail).not.toContain('Scenario:');
    expect(detail).not.toContain('Feature:');
    expect(detail).not.toContain('Rule: Outline rule');

    const list = featureList(html);
    const row = rowFor(html, 'scenario-1-1');
    expect(row.startsWith('<div class="scenario"')).toBe(true);
    expect(row).toContain('href="#incident"');
    expect(row).toContain('Shown above');
    expect(row).not.toContain('detailInline');
    const secondRow = list.slice(list.indexOf('id="scenario-1-2"'));
    expect(secondRow).toContain('class="detailMeta"');
    expect(secondRow).toContain('Scenario: Eating cucumbers');
    expect(secondRow).toContain('Rule: Outline rule');
    expect(secondRow).toContain('Feature: Rules with outlines and backgrounds');
  });

  it('omits the lead triage reason and truncates another feature reason to 120 characters', async () => {
    const long = `<script>alert(1)</script>${'a'.repeat(140)}`;
    const html = await render({
      features: [
        {
          name: 'Lead feature',
          uri: 'features/lead.feature',
          scenarios: [
            {
              name: 'lead failure',
              status: 'failed',
              message: 'Lead boom\n  at lead.ts:1',
            },
          ],
        },
        {
          name: 'Second feature',
          uri: 'features/second.feature',
          scenarios: [
            {
              name: 'second failure',
              status: 'failed',
              message: long,
            },
          ],
        },
      ],
    });
    const triage = triageSection(html);
    const items = triage.split('<li class="triageItem">').slice(1);
    expect(items).toHaveLength(2);
    expect(items[0]).toContain('Lead feature');
    expect(items[0]).not.toContain('class="triageReason"');
    expect(items[0]).not.toContain('First failure:');
    expect(items[0]).not.toContain('Lead boom');

    expect(items[1]).toContain('Second feature');
    expect(items[1]).toContain('class="triageReason"');
    expect(items[1]).toContain('First failure:');
    expect(items[1]).toContain(
      `&lt;script&gt;alert(1)&lt;/script&gt;${'a'.repeat(95)}…`,
    );
    expect(items[1]).not.toContain('a'.repeat(96));
    expect(items[1]).not.toContain('<script>alert(1)</script>');
  });

  it('escapes hostile summary and detail fields without leaking the error preview', async () => {
    const html = await render({
      features: [
        {
          name: '<script>alert(1)</script>',
          uri: 'features/<img src=x onerror=alert(1)>.feature',
          tags: ['@<b>shop</b>'],
          scenarios: [
            {
              name: '<img src=x onerror=alert(2)>',
              tags: ['@<i>row</i>'],
              steps: [
                step('<svg onload=alert(3)>', {
                  status: 'failed',
                  message: '<script>alert(4)</script>\n  at bad.ts:1',
                }),
              ],
            },
          ],
        },
      ],
    });
    const panel = incidentSection(html);
    const summary = incidentSummary(html);
    const detail = incidentDetail(html);

    expect(summary).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(summary).toContain('&lt;img src=x onerror=alert(2)&gt;');
    expect(summary).toContain('&lt;svg onload=alert(3)&gt;');
    expect(summary).toContain('@&lt;i&gt;row&lt;/i&gt;');
    expect(summary).not.toContain('alert(4)');
    expect(detail).toContain('&lt;script&gt;alert(4)&lt;/script&gt;');
    expect(detail).toContain('&lt;svg onload=alert(3)&gt;');
    expect(detail).not.toContain('class="detailMeta"');
    expect(panel).not.toContain('<script>alert');
    expect(panel).not.toContain('<img src=x');
    expect(panel).not.toContain('<svg onload');
    expect(panel).not.toContain('<b>shop</b>');
  });

  it('shows the baseline badge in the summary without repeating detail meta', async () => {
    const dir = await makeTempDir();
    const spec = failedIncident({ name: 'turns red' });
    const file = await writeText(dir, 'incident.json', incidentJson(spec));
    const baseline: BaselineSummary = {
      schemaVersion: 2,
      status: 'failed',
      scenarios: [
        {
          feature: 'Checkout',
          name: 'turns red',
          uri: 'features/checkout.feature',
          status: 'passed',
          executed: true,
        },
      ],
    };
    const html = await renderReport(file, { title: 'Baseline', baseline });
    const summary = incidentSummary(html);
    const detail = incidentDetail(html);

    expect(summary).toContain('changeBadgeNewFailure');
    expect(summary).toContain('New failure');
    expect(summary).not.toContain('Expected 200 but got 500');
    expect(detail).not.toContain('class="detailMeta"');
    expect(detail).toContain('Expected 200 but got 500');
    expect(detail).toContain('at checkout.ts:42');
  });
});

describe('incident density locale, static markup and exports', () => {
  it('renders German labels and plurals with the existing catalog keys', async () => {
    const enKeys = Object.keys(enLocale).sort();
    const deKeys = Object.keys(deLocale).sort();
    expect(enKeys).toHaveLength(232);
    expect(deKeys).toEqual(enKeys);
    const clientKeys = enKeys.filter((key) => key.startsWith('client.'));
    expect(clientKeys).toHaveLength(21);
    expect(Object.keys(generatedEn)).toHaveLength(232);
    expect(Object.keys(generatedDe)).toHaveLength(232);
    for (const key of clientKeys) {
      expect(enLocale[key]?.description.trim().length).toBeGreaterThan(0);
      expect(generatedEn[key as keyof typeof generatedEn]).toBe(
        enLocale[key]?.message,
      );
      expect(generatedDe[key as keyof typeof generatedDe]).toBe(deLocale[key]);
    }

    const html = await renderHtml(
      incidentEnvelopes({
        features: [
          {
            name: 'Kasse',
            uri: 'features/kasse.feature',
            scenarios: [
              {
                name: 'erste Zahlung',
                status: 'failed',
                tags: ['@kasse'],
                steps: [
                  step('öffnet die Kasse', { durationMs: 1000 }),
                  step('die Zahlung', {
                    status: 'failed',
                    durationMs: 500,
                    message: 'Zahlung fehlgeschlagen\n  at kasse.ts:1',
                  }),
                ],
              },
              {
                name: 'zweite Zahlung',
                status: 'failed',
                message: 'noch ein Fehler',
              },
              {
                name: 'dritte Zahlung',
                status: 'failed',
                message: 'dritter Fehler',
              },
            ],
          },
        ],
      }),
      { title: 'Vorfall', locale: 'de' },
    );
    const summary = incidentSummary(html);
    const detail = incidentDetail(html);

    expect(summary).toContain('Was passiert ist');
    expect(summary).toContain('Lauf fehlgeschlagen');
    expect(summary).toContain('Fehlgeschlagen');
    expect(summary).toContain('Erster Fehler:');
    expect(summary).toContain('2 Schritte');
    expect(summary).toContain('Versuch: 1');
    expect(summary).toContain('2 weitere Zwischenfälle in der Liste');
    expect(summary).toContain('Kein Nachweis angehängt.');
    expect(summary).toContain('Details ausblenden');
    expect(summary).toContain('erste Zahlung');
    expect(summary).toContain('@kasse');
    expect(summary).not.toContain('Zahlung fehlgeschlagen');
    expect(summary).not.toContain('First failure');
    expect(summary).not.toContain('Run failed');
    expect(summary).not.toContain('No evidence attached.');
    expect(summary).not.toContain('more incidents');
    expect(summary).not.toContain('Hide details');

    expect(detail).not.toContain('class="detailMeta"');
    expect(detail).not.toContain('Feature: Kasse');
    expect(detail).not.toContain('Versuch: 1');
    expect(detail).not.toContain('Gestartet:');
    expect(detail).not.toContain('Szenario:');
    expect(detail).toContain('Zahlung fehlgeschlagen');
    expect(featureList(html)).toContain('Oben angezeigt');
    expect(triageSection(html)).not.toContain('class="triageReason"');
    expect(triageSection(html)).not.toContain('Erster Fehler:');

    const two = await render(
      {
        features: [
          {
            name: 'Kasse',
            scenarios: [
              { name: 'erste', status: 'failed' },
              { name: 'zweite', status: 'failed' },
            ],
          },
        ],
      },
      'de',
    );
    expect(incidentSummary(two)).toContain(
      '1 weiterer Zwischenfall in der Liste',
    );
    expect(incidentSummary(two)).toContain('1 Schritt');
  });

  it('renders static incident markup with open attachments, no controls and no detail meta', () => {
    const model = buildReportModel(
      incidentEnvelopes({
        features: [
          {
            name: 'Attachment feature',
            uri: 'features/attachments.feature',
            scenarios: [
              {
                name: 'has evidence',
                steps: [
                  step('fails with evidence', {
                    status: 'failed',
                    message: 'Expected 200 but got 500\n  at checkout.ts:42',
                    attachments: [
                      {
                        fileName: 'failure.png',
                        mediaType: 'image/png',
                        body: PNG_1X1,
                      },
                      {
                        fileName: 'server.log',
                        mediaType: 'text/x.cucumber.log+plain',
                        body: LOG_BODY,
                      },
                      {
                        fileName: 'payload.json',
                        mediaType: 'application/json',
                        body: '{"ok":true}',
                      },
                      {
                        fileName: 'links.txt',
                        mediaType: 'text/uri-list',
                        body: 'https://example.com/a',
                      },
                      {
                        fileName: 'notes.txt',
                        mediaType: 'text/plain',
                        body: 'plain notes',
                      },
                    ],
                  }),
                ],
              },
            ],
          },
        ],
      }),
    );
    const incident = selectIncident(orderFeatures(model.features));
    if (!incident) throw new Error('fixture has no incident');
    const interactive = directIncident(incident);
    const staticMarkup = directIncident(incident, true);
    const interactiveSummary = interactive.slice(
      0,
      interactive.indexOf('incidentDetail'),
    );
    const interactiveDetail = interactive.slice(
      interactive.indexOf('incidentDetail'),
    );
    const staticSummary = staticMarkup.slice(
      0,
      staticMarkup.indexOf('incidentDetail'),
    );
    const staticDetail = staticMarkup.slice(
      staticMarkup.indexOf('incidentDetail'),
    );

    expect(interactiveSummary).toContain('Attachment feature');
    expect(interactiveSummary).toContain('has evidence');
    expect(interactiveSummary).toContain('fails with evidence');
    expect(interactiveSummary).not.toContain('Expected 200 but got 500');
    expect(interactiveDetail).toContain(
      'class="scenarioDetail incidentCompact"',
    );
    expect(interactiveDetail).not.toContain('class="detailMeta"');
    expect(
      interactiveDetail.match(/class="attachmentText" open/g) ?? [],
    ).toHaveLength(0);
    expect(
      interactiveDetail.match(/<details class="attachmentText"/g) ?? [],
    ).toHaveLength(4);

    expect(staticSummary).toContain('Attachment feature');
    expect(staticSummary).toContain('has evidence');
    expect(staticSummary).toContain('fails with evidence');
    expect(staticSummary).not.toContain('Expected 200 but got 500');
    expect(staticSummary).not.toContain('incidentToggle');
    expect(staticSummary).not.toMatch(/aria-expanded=/);
    expect(staticMarkup).not.toMatch(/aria-controls=/);
    expect(staticMarkup).not.toContain('id="incident-detail"');
    expect(staticMarkup).not.toContain('<button');
    expect(staticMarkup).not.toContain('data-copy-failure');
    expect(staticMarkup).not.toContain('data-copy-log');
    expect(staticMarkup).not.toContain('class="shotButton"');
    expect(staticDetail).toContain(
      '<img class="shot" src="data:image/png;base64,',
    );
    expect(staticDetail).toContain('class="scenarioDetail incidentCompact"');
    expect(staticDetail).not.toContain('class="detailMeta"');
    expect(staticDetail).not.toContain('Feature: Attachment feature');
    expect(staticDetail).not.toContain('Attempt: 1');
    expect(staticDetail).not.toContain('Started:');
    expect(
      staticDetail.match(/class="attachmentText" open/g) ?? [],
    ).toHaveLength(4);
    expect(
      staticDetail.match(/<details class="attachmentText"/g) ?? [],
    ).toHaveLength(4);
    expect(errorBlocks(staticDetail)).toEqual([
      'Expected 200 but got 500\n  at checkout.ts:42',
    ]);
    expect(staticMarkup).toContain('data-copy-scope');
    expect(staticMarkup).toContain('id="incident-heading"');
  });

  it('keeps the incidentCompact marker seam without changing scenario detail defaults', () => {
    const model = buildReportModel(incidentEnvelopes(failedIncident()));
    const scenario = model.scenarios[0];
    if (!scenario) throw new Error('fixture has no scenario');
    const t = createTranslator('en');
    const defaultDetail = renderScenarioDetail(scenario, t);
    const compactDetail = renderScenarioDetail(
      scenario,
      t,
      false,
      false,
      false,
      'scenarioDetail incidentCompact',
    );

    expect(defaultDetail).toContain('class="detailInline"');
    expect(defaultDetail).toContain('class="detailMeta"');
    expect(defaultDetail).toContain('Feature: Checkout');
    expect(compactDetail).toContain('class="scenarioDetail incidentCompact"');
    expect(compactDetail).not.toContain('class="detailMeta"');
    expect(compactDetail).not.toContain('Feature: Checkout');
    expect(compactDetail).toContain('Expected 200 but got 500');
  });

  it('keeps the renderIncident export and signature shape', () => {
    expect(Object.keys(incidentModule).sort()).toEqual([
      'renderIncident',
      'selectIncident',
    ]);
    expect(incidentModule.renderIncident.length).toBe(2);

    const model = buildReportModel(incidentEnvelopes(failedIncident()));
    const incident = selectIncident(orderFeatures(model.features));
    if (!incident) throw new Error('fixture has no incident');
    const t = createTranslator('en');

    expect(renderIncident(incident, t)).toBe(
      renderIncident(incident, t, false),
    );
    expect(renderIncident(incident, t)).not.toBe(
      renderIncident(incident, t, true),
    );
  });
});

describe('incident density documentation', () => {
  const doc = (path: string): string =>
    readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');

  it('records the density contract, log wrapper and measured assets in DESIGN.md', () => {
    const design = doc('DESIGN.md');

    expect(design).toContain('`.logBox`');
    expect(design).toContain('incidentCompact');
    expect(design).toContain('46,298 B');
    expect(design).toContain('`0bba59d6…`');
    expect(design).toContain('17,492 bytes');
    expect(design).toContain('`c1800e45…`');
    expect(design).toContain('511,479 B');
  });

  it('records the incident seam, log wrapper and parity pins in ARCHITECTURE.md', () => {
    const architecture = doc('docs/ARCHITECTURE.md');

    expect(architecture).toContain('`.logBox`');
    expect(architecture).toContain('incidentCompact');
    expect(architecture).toContain('46,298 B');
    expect(architecture).toContain('`0bba59d6…`');
    expect(architecture).toContain('`c1800e45…`');
    expect(architecture).toContain('`01e91040…`');
    expect(architecture).toContain('`13e5e7d1…`');
  });

  it('documents collapsed attachments, static/print/no-JS and resolution in LIMITATIONS.md and BACKLOG.md', () => {
    const limitations = doc('docs/LIMITATIONS.md');
    const backlog = doc('docs/BACKLOG.md');

    expect(limitations).toContain('closed native');
    expect(limitations).toContain('`.logBox`');
    expect(limitations).toContain('17,492 B');
    expect(limitations).toContain('46,298 B');
    expect(limitations).toContain('incident-panel-density');
    expect(backlog).toContain('Resolved in 0.10.0');
    expect(backlog).toContain('incident-panel-density');
    expect(backlog).toContain('#43');
    expect(backlog).toContain('7b37091');
    expect(backlog).toContain('5953a9b');
    expect(backlog).toContain('gate-evidence.md');
  });

  it('keeps existing keys and records the German layout check in I18N.md', () => {
    const i18n = doc('docs/I18N.md');

    expect(i18n).toContain('incident-panel-density');
    expect(i18n).toContain('`client.*` key count stays 21');
    expect(i18n).toContain('reuse existing');
    expect(i18n).toContain('German and English density labels');
  });
});
