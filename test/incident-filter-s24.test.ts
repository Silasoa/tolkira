import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { buildReportModel } from '../src/report/model.js';
import { orderFeatures } from '../src/render/format.js';
import { createTranslator } from '../src/render/i18n.js';
import { renderIncident, selectIncident } from '../src/render/incident.js';
import {
  failedIncident,
  incidentEnvelopes,
} from './render-incident-fixtures.js';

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
});
