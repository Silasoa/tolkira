import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { readHistory } from '../../src/history.js';
import { renderReport } from '../../src/index.js';
import { buildReportModel } from '../../src/report/model.js';
import { orderFeatures } from '../../src/render/format.js';
import { createTranslator } from '../../src/render/i18n.js';
import { renderIncident, selectIncident } from '../../src/render/incident.js';
import { messagesFixture } from '../helpers/fixtures.js';
import {
  failedIncident,
  incidentEnvelopes,
} from '../helpers/render-incident-fixtures.js';

const screenshotFixture = messagesFixture('screenshot.ndjson');
const historyFile = fileURLToPath(
  new URL('../fixtures/history/two-runs.json', import.meta.url),
);

function sha256(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

describe('incident panel static bytes (S24)', () => {
  it('keeps renderIncident(..., staticMode=true) byte-identical to HEAD', () => {
    const model = buildReportModel(incidentEnvelopes(failedIncident()));
    const incident = selectIncident(orderFeatures(model.features));
    if (!incident) throw new Error('fixture has no incident');
    const html = renderIncident(incident, createTranslator('en'), true);

    expect(html).toContain('id="incident"');
    expect(sha256(html)).toBe(
      'f9eb01e64bda17bb2d4a28fe962399ce4e39a79488a5abe99bb02326dc72c99f',
    );
  });

  it('keeps the incident scenario div row free of tabindex in static report HTML', async () => {
    const html = await renderReport(screenshotFixture, {
      title: 'Static incident row',
      static: true,
    });
    const openingTag = /<div\b[^>]*\bid="scenario-1-1"[^>]*>/.exec(html)?.[0];
    expect(openingTag).toBeDefined();
    expect(openingTag).toContain('class="scenario"');
    expect(openingTag).toContain('data-scenario');
    expect(openingTag).not.toMatch(/\btabindex\s*=/);
    expect(html).toContain(
      '<div class="scenario" id="scenario-1-1" data-scenario ',
    );
  });

  it('keeps server tab buttons free of tabindex before client initialization', async () => {
    const html = await renderReport(screenshotFixture, {
      title: 'Scripted tabs',
    });
    const tabButtons = [...html.matchAll(/<button class="view"[^>]*>/g)].map(
      (match) => match[0],
    );
    expect(tabButtons).toHaveLength(2);
    expect(tabButtons).toContain(
      '<button class="view" id="view-report" type="button" role="tab" data-view="report" aria-selected="true" aria-controls="report-view">',
    );
    expect(tabButtons).toContain(
      '<button class="view" id="view-analysis" type="button" role="tab" data-view="analysis" aria-selected="false" aria-controls="analysis-view">',
    );
    for (const tag of tabButtons) {
      expect(tag).not.toMatch(/\btabindex\s*=/);
    }

    const history = await readHistory(historyFile);
    const trendsHtml = await renderReport(screenshotFixture, {
      title: 'Scripted tabs with trends',
      history,
    });
    const trendsButtons = [
      ...trendsHtml.matchAll(/<button class="view"[^>]*>/g),
    ].map((match) => match[0]);
    expect(trendsButtons).toHaveLength(3);
    expect(trendsButtons).toContain(
      '<button class="view" id="view-trends" type="button" role="tab" data-view="trends" aria-selected="false" aria-controls="trends-view">',
    );
    for (const tag of trendsButtons) {
      expect(tag).not.toMatch(/\btabindex\s*=/);
    }
  });
});
