import { describe, expect, it } from 'vitest';
import { renderReport } from '../../src/index.js';
import { REPORT_CSS } from '../../src/render/styles.js';
import { legacyFixture, messagesFixture } from '../helpers/fixtures.js';
import { featureList } from '../helpers/render-helpers.js';

const runRatioFixture = messagesFixture('run-ratio.ndjson');
const skippedOnlyFixture = messagesFixture('skipped-only.ndjson');
const emptyFixture = messagesFixture('empty.ndjson');
const emptyStatusesFixture = messagesFixture('empty-statuses.ndjson');
const screenshotFixture = messagesFixture('screenshot.ndjson');

function reportMeta(html: string): string {
  const start = html.indexOf('<p class="meta">');
  return html.slice(start, html.indexOf('</p>', start));
}

function healthTops(html: string): string[] {
  return [...html.matchAll(/<div class="healthTop">([\s\S]*?)<\/div>/g)].map(
    (match) => match[1] ?? '',
  );
}

function analysisView(html: string): string {
  return html.slice(html.indexOf('id="analysis-view"'));
}

describe('run presentation counts', () => {
  it('computes the pass ratio over attempted scenarios', async () => {
    const html = await renderReport(runRatioFixture, { title: 'Run ratio' });
    const meta = reportMeta(html);
    const [reportHealth, detailsHealth] = healthTops(html);

    expect(meta).toContain('3 scenarios with results');
    expect(reportHealth).toContain('<strong>50%</strong>');
    expect(reportHealth).toContain('1 / 2 attempted');
    expect(reportHealth).toContain('1 of 2 attempted scenarios passed');
    expect(detailsHealth).toContain('<strong>50%</strong>');
    expect(detailsHealth).toContain('1 / 2 attempted');
    expect(html).toContain(
      '1 passed of 2 attempted · 1\u00a0failed, 1\u00a0skipped',
    );
    expect(html).toContain('<b>1</b>\u00a0skipped');

    const list = featureList(html);
    expect(list).toContain('<i class="skipped"');
    expect(html).toContain(
      'Pass rate counts attempted (non-skipped) scenarios; counts and bars include skipped.',
    );
  });

  it('uses singular grammar for one attempted scenario', async () => {
    const html = await renderReport(legacyFixture('minimal.json'), {
      title: 'Singular ratio',
    });
    const [reportHealth, detailsHealth] = healthTops(html);

    for (const health of [reportHealth, detailsHealth]) {
      expect(health).toContain('1 / 1 attempted');
      expect(health).toContain('1 of 1 attempted scenario passed');
      expect(health).not.toContain('1 of 1 attempted scenarios passed');
    }
  });

  it('shows no ratio when every reported scenario is skipped', async () => {
    const html = await renderReport(skippedOnlyFixture, {
      title: 'Skipped only',
    });
    const [reportHealth, detailsHealth] = healthTops(html);

    for (const health of [reportHealth, detailsHealth]) {
      expect(health).toContain('No scenarios attempted');
      expect(health).not.toContain('%');
      expect(health).not.toMatch(/\d+ \/ \d+/);
    }
    expect(html).toMatch(/skipped[^.]*not pass attempts/i);
    expect(html).toContain('<b>1</b>\u00a0skipped');
    expect(featureList(html)).toContain('0 of 0 passed');
  });

  it('keeps 0% and 0 / 0 for an empty run', async () => {
    const html = await renderReport(emptyFixture, { title: 'Empty run' });
    const [reportHealth] = healthTops(html);

    expect(reportHealth).toBeDefined();
    expect(reportHealth).toContain('<strong>0%</strong>');
    expect(reportHealth).toContain('0 / 0');
  });

  it('names reported results and unexecuted rows in the header', async () => {
    const mixed = await renderReport(emptyStatusesFixture, {
      title: 'Mixed statuses',
    });
    const mixedMeta = reportMeta(mixed);

    expect(mixedMeta).toContain('2 scenarios with results');
    expect(mixedMeta).toContain('1 unexecuted');
    expect(mixedMeta).not.toContain('executed scenario');

    const all = await renderReport(screenshotFixture, { title: 'All results' });
    const allMeta = reportMeta(all);

    expect(allMeta).toContain('2 scenarios with results');
    expect(allMeta).not.toContain('unexecuted');
  });

  it('labels the environment, run time and scenario time', async () => {
    const html = await renderReport(screenshotFixture, { title: 'Labels' });
    const details = analysisView(html);
    const meta = reportMeta(html);

    expect(details).toContain('Run environment');
    expect(details).not.toContain('Cucumber environment');
    expect(details).toContain('<dt>Test time</dt>');
    expect(details).toContain('<th>Scenario time</th>');
    expect(details).toContain(
      'Test time sums the final attempt per scenario and test-run hooks; Scenario time sums the final attempt per scenario. Neither is wall-clock time.',
    );
    expect(meta).toContain('Test time');
    expect(meta).toContain(
      'title="Sum of the final attempt per scenario and run hooks"',
    );
  });
});

describe('count container wrapping', () => {
  it('allows long status labels to wrap inside every count container', () => {
    const screen = REPORT_CSS.slice(0, REPORT_CSS.indexOf('@media print'));
    const wrapped = [...screen.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
      .filter((match) => /overflow-wrap\s*:\s*anywhere/.test(match[2] ?? ''))
      .flatMap((match) =>
        (match[1] ?? '').split(',').map((selector) => selector.trim()),
      );

    for (const selector of [
      '.counts',
      '.featureCounts',
      '.sourceCounts',
      '.triageCounts',
    ]) {
      expect(wrapped, selector).toContain(selector);
    }
  });
});
