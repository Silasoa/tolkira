import { afterEach, describe, expect, it } from 'vitest';
import { renderReport } from '../../src/index.js';
import { renderBaselinePanel } from '../../src/render/baseline.js';
import { createTranslator } from '../../src/render/i18n.js';
import { REPORT_CSS } from '../../src/render/styles.js';
import {
  cleanupTempDirs,
  makeTempDir,
  mixedBaseline,
  mixedFeatures,
  panelSlice,
  styleBlock,
  writeLegacyRun,
  type BaselineCounts,
  type BaselineScenario,
  type BaselineSummary,
} from '../helpers/baseline-helpers.js';
import { comparisonWithLists } from '../helpers/baseline-s4-helpers.js';

afterEach(cleanupTempDirs);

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

async function mixedRun(): Promise<{
  file: string;
  baseline: BaselineSummary;
}> {
  const dir = await makeTempDir();
  return {
    file: await writeLegacyRun(dir, 'mixed.json', mixedFeatures()),
    baseline: mixedBaseline(),
  };
}

function panel(
  newFailures: BaselineScenario[],
  fixed: BaselineScenario[],
  options: {
    counts?: Partial<BaselineCounts>;
    notInThisRun?: BaselineScenario[];
    locale?: string;
  } = {},
): string {
  const comparison = comparisonWithLists(newFailures, fixed, {
    ...(options.counts === undefined ? {} : { counts: options.counts }),
    ...(options.notInThisRun === undefined
      ? {}
      : { notInThisRun: options.notInThisRun }),
  });
  return renderBaselinePanel(comparison, createTranslator(options.locale));
}

describe('baseline panel named lists', () => {
  it('renders New failures and Fixed rows in summary array order with status and example', () => {
    const absent = row('gone one', { status: 'failed', example: '#2.1' });
    const html = panel(
      [
        row('z new two', { status: 'failed', example: '#1.2' }),
        row('a new one', {
          feature: 'Alpha',
          uri: 'features/alpha.feature',
          status: 'undefined',
        }),
      ],
      [
        row('fixed one', {
          feature: 'Payments',
          uri: 'features/pay.feature',
          status: 'passed',
        }),
      ],
      {
        counts: {
          newFailures: 2,
          fixed: 1,
          stillFailing: 1,
          notInThisRun: 1,
        },
        notInThisRun: [absent],
      },
    );

    expect(html).toMatch(/<h3[^>]*>New failures<\/h3>/);
    expect(html).toMatch(/<h3[^>]*>Fixed<\/h3>/);
    expect(html).toMatch(/<h3[^>]*>Not in this run<\/h3>/);
    expect(html).toContain('<li><b>2</b> New failures</li>');
    expect(html).toContain('<li><b>1</b> Fixed</li>');
    expect(html).toContain('<li><b>1</b> Still failing</li>');
    expect(html).toContain('<li><b>1</b> Not in this run</li>');
    expect(html).toContain(
      '<span class="baselineFeature">Checkout</span> · <span class="baselineName">z new two</span> <span class="baselineExample">#1.2</span>',
    );
    expect(html).toContain(
      '<span class="baselineFeature">Alpha</span> · <span class="baselineName">a new one</span>',
    );
    expect(html).toContain(
      '<span class="baselineFeature">Payments</span> · <span class="baselineName">fixed one</span>',
    );
    expect(html).toContain('<span class="statusText fail">Failed</span>');
    expect(html).toContain(
      '<span class="statusText undefined">Undefined</span>',
    );
    expect(html).toContain('<span class="statusText pass">Passed</span>');
    expect(html).toContain(
      '<span class="baselineFeature">Checkout</span> · <span class="baselineName">gone one</span> <span class="baselineExample">#2.1</span>',
    );
    expect(html.indexOf('z new two')).toBeLessThan(html.indexOf('a new one'));
    expect(html.indexOf('New failures</h3>')).toBeLessThan(
      html.indexOf('Fixed</h3>'),
    );
    expect(html).not.toContain('<a ');
  });

  it('caps each list at ten entries and states how many more are in --json', () => {
    const newFailures = Array.from({ length: 15 }, (_, index) =>
      row(`new ${String(index).padStart(2, '0')}`),
    );
    const fixed = Array.from({ length: 12 }, (_, index) =>
      row(`fixed ${String(index).padStart(2, '0')}`, { status: 'passed' }),
    );
    const html = panel(newFailures, fixed, {
      counts: { newFailures: 15, fixed: 12 },
    });

    for (let index = 0; index < 10; index += 1) {
      expect(html, `new row ${index}`).toContain(
        `<span class="baselineName">new ${String(index).padStart(2, '0')}</span>`,
      );
      expect(html, `fixed row ${index}`).toContain(
        `<span class="baselineName">fixed ${String(index).padStart(2, '0')}</span>`,
      );
    }
    expect(html).not.toContain('new 10');
    expect(html).not.toContain('fixed 10');
    expect(html).toContain('<li><b>15</b> New failures</li>');
    expect(html).toContain('<li><b>12</b> Fixed</li>');
    expect(html).toContain(
      '5 more scenarios are in the JSON summary; use --json.',
    );
    expect(html).toContain(
      '2 more scenarios are in the JSON summary; use --json.',
    );
    expect(html).not.toContain('<button');
    expect(html).not.toContain('<a ');
  });

  it('states the JSON cap honestly when the summary arrays are capped at 50', () => {
    const newFailures = Array.from({ length: 50 }, (_, index) =>
      row(`entry ${String(index).padStart(2, '0')}`),
    );
    const html = panel(newFailures, [], {
      counts: { newFailures: 55 },
    });

    expect(html).toContain('<li><b>55</b> New failures</li>');
    expect(html).toContain('<span class="baselineName">entry 00</span>');
    expect(html).toContain('<span class="baselineName">entry 09</span>');
    expect(html).not.toContain('entry 10');
    expect(html).toContain(
      '40 more scenarios are in the JSON summary of 55 (up to 50); 5 are only counted. Use --json.',
    );
    expect(html).not.toContain('<button');
    expect(html).not.toContain('<a ');
  });

  it('omits empty list headings and uses localized German labels', () => {
    const empty = panel([], [], { counts: { newFailures: 0, fixed: 0 } });
    expect(empty).not.toMatch(/<h3[^>]*>New failures<\/h3>/);
    expect(empty).not.toMatch(/<h3[^>]*>Fixed<\/h3>/);
    expect(empty).not.toContain('class="baselineList"');

    const newRows = [row('neuer Fehler', { status: 'failed' })];
    const fixedRows = [
      row('behobener Fehler', { status: 'passed', feature: 'Zahlung' }),
    ];
    const german = panel(newRows, fixedRows, {
      locale: 'de',
      counts: { newFailures: 1, fixed: 1 },
    });

    expect(german).toMatch(/<h3[^>]*>Neue Fehler<\/h3>/);
    expect(german).toMatch(/<h3[^>]*>Behoben<\/h3>/);
    expect(german).not.toMatch(/<h3[^>]*>New failures<\/h3>/);
    expect(german).not.toMatch(/<h3[^>]*>Fixed<\/h3>/);
    expect(german).toContain('Neuer Fehler</li>');
    expect(german).toContain('Behoben</li>');
    expect(german).toContain('Fehlgeschlagen');
    expect(german).toContain('Bestanden');
    expect(german).toContain('neuer Fehler');
    expect(german).toContain('behobener Fehler');
  });

  it('escapes hostile text as inert panelText and strips controls, bidi and ansi', () => {
    const html = panel(
      [
        row('pays\u0000\u001b[31m by\u202E card', {
          feature: 'Check\u0007out',
          uri: 'C:\\Users\\name\\proj\\features\\secret.feature',
          example: '#1.\u00002',
          status: 'failed',
        }),
        row('<script>alert(1)</script>', {
          feature: '"><img src=x onerror=alert(1)>',
          uri: 'features/hostile.feature',
          status: 'undefined',
        }),
      ],
      [
        row('fixed <b>text</b>', {
          feature: 'Payments <i>',
          status: 'passed',
        }),
      ],
    );

    expect(html).toContain(
      '<span class="baselineFeature">Checkout</span> · <span class="baselineName">pays by card</span> <span class="baselineExample">#1.2</span>',
    );
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).not.toContain('<img src=x');
    expect(html).not.toContain('<b>text</b>');
    expect(html).not.toContain('C:\\Users\\name');
    expect(html).not.toContain('secret.feature');
    expect(html).not.toContain('<a ');
    // oxlint-disable-next-line no-control-regex -- the panel must carry no C0 controls or the RLO override
    expect(html).not.toMatch(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u202e]/);
  });
});

describe('baseline named lists in the rendered report', () => {
  it('shows the lists beside the existing counts and notInThisRun rows', async () => {
    const { file, baseline } = await mixedRun();
    const html = await renderReport(file, { title: 'Baseline', baseline });
    const slice = panelSlice(html);

    expect(slice).toMatch(/<h3[^>]*>New failures<\/h3>/);
    expect(slice).toMatch(/<h3[^>]*>Fixed<\/h3>/);
    expect(slice).toMatch(/<h3[^>]*>Not in this run<\/h3>/);
    expect(slice).toContain(
      '<span class="baselineFeature">Checkout</span> · <span class="baselineName">new one</span>',
    );
    expect(slice).toContain(
      '<span class="baselineFeature">Checkout</span> · <span class="baselineName">new two</span>',
    );
    expect(slice).toContain(
      '<span class="baselineFeature">Checkout</span> · <span class="baselineName">fixed one</span>',
    );
    expect(slice).toContain(
      '<span class="baselineFeature">Checkout</span> · <span class="baselineName">gone one</span>',
    );
    expect(slice).toContain('<li><b>2</b> New failures</li>');
    expect(slice).toContain('<li><b>1</b> Fixed</li>');
    expect(slice).toContain('<li><b>3</b> Still failing</li>');
    expect(slice).toContain('<li><b>1</b> Not in this run</li>');
    expect(slice).not.toContain('<a ');
  });

  it('localizes report headings in German while keeping test data verbatim', async () => {
    const { file, baseline } = await mixedRun();
    const en = await renderReport(file, { title: 'Baseline', baseline });
    const de = await renderReport(file, {
      title: 'Baseline',
      baseline,
      locale: 'de',
    });

    expect(en).toMatch(/<h3[^>]*>New failures<\/h3>/);
    expect(en).toMatch(/<h3[^>]*>Fixed<\/h3>/);
    expect(de).toMatch(/<h3[^>]*>Neue Fehler<\/h3>/);
    expect(de).toMatch(/<h3[^>]*>Behoben<\/h3>/);
    expect(de).not.toMatch(/<h3[^>]*>New failures<\/h3>/);
    expect(de).not.toMatch(/<h3[^>]*>Fixed<\/h3>/);
    for (const name of ['new one', 'new two', 'fixed one', 'gone one']) {
      expect(en, name).toContain(name);
      expect(de, name).toContain(name);
    }
  });

  it('keeps the lists in static mode without scripts or toolbar controls', async () => {
    const { file, baseline } = await mixedRun();
    const html = await renderReport(file, {
      title: 'Static baseline',
      baseline,
      static: true,
    });
    const slice = panelSlice(html);

    expect(/<script\b/i.test(html)).toBe(false);
    expect(html).not.toContain('class="toolbar"');
    expect(html).not.toContain('Baseline change');
    expect(slice).toMatch(/<h3[^>]*>New failures<\/h3>/);
    expect(slice).toMatch(/<h3[^>]*>Fixed<\/h3>/);
    expect(slice).toContain('new one');
    expect(slice).toContain('fixed one');
  });

  it('renders no named lists and no baseline CSS without a baseline', async () => {
    const { file } = await mixedRun();
    const html = await renderReport(file, { title: 'No baseline' });

    expect(html).not.toContain('baselinePanel');
    expect(html).not.toContain('<h3>New failures</h3>');
    expect(html).not.toContain('<h3>Fixed</h3>');
    expect(styleBlock(html)).toBe(REPORT_CSS);
  });
});
