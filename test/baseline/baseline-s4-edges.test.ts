import { describe, expect, it } from 'vitest';
import { compareBaseline, type BaselineScenario } from '../../src/baseline.js';
import { formatMarkdownSummary } from '../../src/ci.js';
import { displayUri } from '../../src/summary.js';
import { renderBaselinePanel } from '../../src/render/baseline.js';
import { createTranslator } from '../../src/render/i18n.js';
import { summarizeReport } from '../../src/index.js';
import { legacyFixture } from '../helpers/fixtures.js';
import { summaryWithBaseline } from '../helpers/baseline-helpers.js';
import {
  comparisonWithLists,
  listsOf,
} from '../helpers/baseline-s4-helpers.js';

const failedInput = legacyFixture('failed.json');

function row(
  name: string,
  overrides: Partial<BaselineScenario> = {},
): BaselineScenario {
  return {
    feature: 'Checkout',
    name,
    uri: 'features/checkout.feature',
    status: 'failed',
    executed: true,
    ...overrides,
  };
}

describe('baseline S4 edge coverage', () => {
  it('keeps hostile examples, controls and bidi inert in Markdown lists', async () => {
    const summary = await summarizeReport(failedInput);
    const markdown = formatMarkdownSummary(
      summaryWithBaseline(
        summary,
        { newFailures: 1 },
        [],
        [
          row('Name\n### Injected\n`tick` <img src=x>', {
            feature: 'F\u202Eeat\u0007ure',
            example: '#1.2\n### Injected\n`tick` <img src=x>',
          }),
        ],
      ),
    );

    expect(markdown).not.toContain('\u202e');
    expect(markdown).not.toContain('\u0007');
    expect(markdown.split('\n')).not.toContain('### Injected');
    expect(markdown).toContain('Feat');
    expect(markdown).toContain('### Injected');
    expect(markdown).toContain('`tick` <img src=x>');
    expect(markdown).not.toContain('Name\n');
    expect(markdown).not.toContain('#1.2\n');
  });

  it('states a singular omitted count for one hidden Markdown entry', async () => {
    const summary = await summarizeReport(failedInput);
    const markdown = formatMarkdownSummary(
      summaryWithBaseline(
        summary,
        { newFailures: 21 },
        [],
        Array.from({ length: 21 }, (_, index) =>
          row(`new ${String(index).padStart(2, '0')}`),
        ),
      ),
    );

    expect(markdown).toContain(
      '1 more new failure is not listed. Use --json for the summary.',
    );
  });

  it('keeps absolute current URIs out of newFailures and fixed entries', () => {
    const raw = 'C:\\Users\\name\\proj\\features\\secret.feature';
    const baseline = {
      schemaVersion: 2 as const,
      status: 'passed' as const,
      scenarios: [
        {
          feature: 'Paths',
          name: 'new failure',
          uri: 'features/plain.feature',
          status: 'passed' as const,
          executed: true,
        },
        {
          feature: 'Paths',
          name: 'fixed row',
          uri: 'features/plain.feature',
          status: 'failed' as const,
          executed: true,
        },
      ],
    };
    const current = [
      {
        id: 'new',
        feature: 'Paths',
        name: 'new failure',
        uri: raw,
        status: 'failed' as const,
        executed: true,
      },
      {
        id: 'fixed',
        feature: 'Paths',
        name: 'fixed row',
        uri: raw,
        status: 'passed' as const,
        executed: true,
      },
    ];
    const lists = listsOf(compareBaseline(baseline, current).block);

    expect(lists.newFailures[0]?.uri).toBe(displayUri(raw));
    expect(lists.fixed[0]?.uri).toBe(displayUri(raw));
    expect(JSON.stringify(lists)).not.toContain('Users');
  });

  it('uses the existing singular more note for one remaining panel row', () => {
    const rows = Array.from({ length: 11 }, (_, index) =>
      row(`new ${String(index).padStart(2, '0')}`),
    );
    const html = renderBaselinePanel(
      comparisonWithLists(rows, [], { counts: { newFailures: 11 } }),
      createTranslator('en'),
    );

    expect(html).toContain('<li><b>11</b> New failures</li>');
    expect(html).toContain('new 09');
    expect(html).not.toContain('new 10');
    expect(html).toContain(
      '1 more scenario is in the JSON summary; use --json.',
    );
  });
});
