import { expect, test, type Page } from '@playwright/test';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { summarizeReport } from '../../src/index.js';
import {
  messagesEnvelopes,
  writeEnvelopes,
  type RunSpec,
} from '../details-fixtures.js';
import {
  removeReport,
  reportUrl,
  writeInput,
  writeReport,
  type ReportFile,
} from './helpers.js';

interface LegacyScenario {
  name: string;
  status: string;
  tags?: string[];
}

interface LegacyFeature {
  name: string;
  uri: string;
  scenarios: LegacyScenario[];
}

function legacyRun(features: LegacyFeature[]): string {
  return JSON.stringify(
    features.map((feature) => ({
      uri: feature.uri,
      name: feature.name,
      keyword: 'Feature',
      elements: feature.scenarios.map((scenario, index) => ({
        keyword: 'Scenario',
        type: 'scenario',
        name: scenario.name,
        line: index + 3,
        ...(scenario.tags === undefined ? {} : { tags: scenario.tags }),
        steps:
          scenario.status === 'unexecuted'
            ? []
            : [
                {
                  keyword: 'Given ',
                  name: 'a step',
                  result: { status: scenario.status, duration: 1 },
                },
              ],
      })),
    })),
  );
}

const OLD = legacyRun([
  {
    name: 'Checkout',
    uri: 'features/checkout.feature',
    scenarios: [
      { name: 'new failure', status: 'passed', tags: ['@fast'] },
      { name: 'fixed row', status: 'failed', tags: ['@fast'] },
      { name: 'still failing', status: 'failed', tags: ['@slow'] },
      { name: 'unchanged', status: 'passed', tags: ['@slow'] },
      { name: 'skipped now', status: 'passed', tags: ['@slow'] },
      { name: 'never ran', status: 'passed' },
    ],
  },
  {
    name: 'Beta',
    uri: 'features/beta.feature',
    scenarios: [{ name: 'beta fixed', status: 'failed', tags: ['@fast'] }],
  },
  {
    name: 'Gamma',
    uri: 'features/gamma.feature',
    scenarios: [{ name: 'gamma new', status: 'passed', tags: ['@slow'] }],
  },
]);
const CURRENT = legacyRun([
  {
    name: 'Checkout',
    uri: 'features/checkout.feature',
    scenarios: [
      { name: 'new failure', status: 'failed', tags: ['@fast'] },
      { name: 'fixed row', status: 'passed', tags: ['@fast'] },
      { name: 'still failing', status: 'failed', tags: ['@slow'] },
      { name: 'unchanged', status: 'passed', tags: ['@slow'] },
      { name: 'skipped now', status: 'skipped', tags: ['@slow'] },
      { name: 'never ran', status: 'unexecuted' },
      { name: 'added row', status: 'passed', tags: ['@fast'] },
    ],
  },
  {
    name: 'Beta',
    uri: 'features/beta.feature',
    scenarios: [{ name: 'beta fixed', status: 'passed', tags: ['@fast'] }],
  },
  {
    name: 'Gamma',
    uri: 'features/gamma.feature',
    scenarios: [{ name: 'gamma new', status: 'failed', tags: ['@slow'] }],
  },
]);

const ALL_SCENARIOS = [
  'added row',
  'beta fixed',
  'fixed row',
  'gamma new',
  'never ran',
  'new failure',
  'skipped now',
  'still failing',
  'unchanged',
];
const NEW_FAILURES = ['gamma new', 'new failure'];
const FIXED = ['beta fixed', 'fixed row'];
const CHANGED = [
  'added row',
  'beta fixed',
  'fixed row',
  'gamma new',
  'new failure',
  'still failing',
];

const LABELS = ['All', 'New failures', 'Fixed', 'Changed'] as const;
const outlineFixture = fileURLToPath(
  new URL(
    '../fixtures/messages/rules-outline-background.ndjson',
    import.meta.url,
  ),
);
const retryFixture = fileURLToPath(
  new URL('../fixtures/messages/retry-evidence.ndjson', import.meta.url),
);

let baselineFile = '';
let mainReport: ReportFile | undefined;
let staticReport: ReportFile | undefined;
let noBaselineReport: ReportFile | undefined;
let rulesReport: ReportFile | undefined;
let outlineReport: ReportFile | undefined;
let retryReport: ReportFile | undefined;
const cleanup: string[] = [];

function report(file: ReportFile | undefined): ReportFile {
  if (!file) throw new Error('the baseline filter report was not written');
  return file;
}

async function writeBaseline(inputFile: string, name = 'baseline.json') {
  const dir = await mkdtemp(path.join(tmpdir(), 'tolkira-filter-baseline-'));
  cleanup.push(dir);
  const file = path.join(dir, name);
  await writeFile(
    file,
    JSON.stringify(await summarizeReport(inputFile), null, 2),
    'utf8',
  );
  return file;
}

async function writeOutlineBaseline(): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), 'tolkira-filter-outline-'));
  cleanup.push(dir);
  const summary = await summarizeReport(outlineFixture);
  const file = path.join(dir, 'baseline.json');
  await writeFile(
    file,
    JSON.stringify(
      {
        schemaVersion: 2,
        status: 'passed',
        scenarios: summary.scenarios.map((scenario) => ({
          feature: scenario.feature,
          name: scenario.name,
          uri: scenario.uri,
          status: 'passed',
          executed: true,
          ...(scenario.example === undefined
            ? {}
            : { example: scenario.example }),
        })),
      },
      null,
      2,
    ),
    'utf8',
  );
  return file;
}

test.beforeAll(async () => {
  const old = await writeInput('old.json', OLD, 'tolkira-filter-old-');
  const current = await writeInput(
    'current.json',
    CURRENT,
    'tolkira-filter-current-',
  );
  cleanup.push(old.dir, current.dir);
  baselineFile = await writeBaseline(old.file);

  mainReport = await writeReport(
    [current.file],
    'Baseline filter',
    'tolkira-filter-main-',
    '',
    ['--baseline', baselineFile],
  );
  staticReport = await writeReport(
    [current.file],
    'Static baseline filter',
    'tolkira-filter-static-',
    '',
    ['--baseline', baselineFile, '--static'],
  );
  noBaselineReport = await writeReport(
    [current.file],
    'No baseline filter',
    'tolkira-filter-plain-',
  );

  const rulesDir = await mkdtemp(path.join(tmpdir(), 'tolkira-filter-rules-'));
  cleanup.push(rulesDir);
  const ruleSpec = (statuses: {
    newScenario: 'PASSED' | 'FAILED';
    fixedScenario: 'PASSED' | 'FAILED';
  }): RunSpec => ({
    uri: 'features/filter-rules.feature',
    featureName: 'Filter rules',
    rules: [
      {
        name: 'Rule A',
        scenarioIds: ['rule-a-new', 'rule-a-fixed', 'rule-a-unchanged'],
      },
      {
        name: 'Rule B',
        scenarioIds: ['rule-b-unchanged'],
      },
    ],
    scenarios: [
      {
        id: 'rule-a-new',
        name: 'rule a new',
        attempts: [{ status: statuses.newScenario }],
      },
      {
        id: 'rule-a-fixed',
        name: 'rule a fixed',
        attempts: [{ status: statuses.fixedScenario }],
      },
      {
        id: 'rule-a-unchanged',
        name: 'rule a unchanged',
        attempts: [{ status: 'PASSED' }],
      },
      {
        id: 'rule-b-unchanged',
        name: 'rule b unchanged',
        attempts: [{ status: 'PASSED' }],
      },
    ],
  });
  const oldRules = await writeEnvelopes(
    rulesDir,
    'old-rules.ndjson',
    messagesEnvelopes(
      ruleSpec({ newScenario: 'PASSED', fixedScenario: 'FAILED' }),
    ),
  );
  const currentRules = await writeEnvelopes(
    rulesDir,
    'current-rules.ndjson',
    messagesEnvelopes(
      ruleSpec({ newScenario: 'FAILED', fixedScenario: 'PASSED' }),
    ),
  );
  const rulesBaseline = await writeBaseline(oldRules, 'rules-baseline.json');
  rulesReport = await writeReport(
    [currentRules],
    'Rules filter',
    'tolkira-filter-rules-report-',
    '',
    ['--baseline', rulesBaseline],
  );

  const outlineBaseline = await writeOutlineBaseline();
  outlineReport = await writeReport(
    [outlineFixture],
    'Outline filter',
    'tolkira-filter-outline-report-',
    '',
    ['--baseline', outlineBaseline],
  );

  const retrySummary = await summarizeReport(retryFixture);
  const retryBaselineDir = await mkdtemp(
    path.join(tmpdir(), 'tolkira-filter-retry-'),
  );
  cleanup.push(retryBaselineDir);
  const retryBaseline = path.join(retryBaselineDir, 'baseline.json');
  await writeFile(
    retryBaseline,
    JSON.stringify(
      {
        schemaVersion: 2,
        status: 'failed',
        scenarios: retrySummary.scenarios.map((scenario) => ({
          feature: scenario.feature,
          name: scenario.name,
          uri: scenario.uri,
          status: 'failed',
          executed: true,
        })),
      },
      null,
      2,
    ),
    'utf8',
  );
  retryReport = await writeReport(
    [retryFixture],
    'Retry filter',
    'tolkira-filter-retry-report-',
    '',
    ['--baseline', retryBaseline],
  );
});

test.afterAll(async () => {
  for (const file of [
    mainReport,
    staticReport,
    noBaselineReport,
    rulesReport,
    outlineReport,
    retryReport,
  ]) {
    if (file) await removeReport(file.dir);
  }
  for (const dir of cleanup) {
    await rm(dir, { recursive: true, force: true });
  }
});

function row(page: Page, name: string) {
  return page.locator(`[data-scenario][data-scenario-name="${name}"]`);
}

async function visibleScenarioNames(page: Page): Promise<string[]> {
  return page.locator('[data-scenario]').evaluateAll((rows) =>
    rows
      .filter((element) => !element.closest('[hidden]'))
      .map((element) => element.getAttribute('data-scenario-name') ?? '')
      .sort(),
  );
}

async function setChange(page: Page, label: string): Promise<void> {
  const toolbar = page.locator('.toolbar');
  const select = toolbar.getByLabel('Baseline change');
  if ((await select.count()) > 0) {
    await select.first().selectOption({ label });
    return;
  }
  const button = toolbar.getByRole('button', { name: label, exact: true });
  if ((await button.count()) > 0) {
    await button.first().click();
    return;
  }
  const radio = toolbar.getByRole('radio', { name: label, exact: true });
  if ((await radio.count()) > 0) {
    await radio.first().check();
    return;
  }
  throw new Error(`No baseline change filter option named ${label}`);
}

async function activeChangeLabel(page: Page): Promise<string> {
  const toolbar = page.locator('.toolbar');
  const select = toolbar.getByLabel('Baseline change');
  if ((await select.count()) > 0) {
    return select.first().evaluate((element) => {
      const control = element as HTMLSelectElement;
      return control.options[control.selectedIndex]?.textContent?.trim() ?? '';
    });
  }
  for (const label of LABELS) {
    const button = toolbar.getByRole('button', { name: label, exact: true });
    if ((await button.count()) > 0) {
      const active = await button
        .first()
        .evaluate(
          (element) =>
            element.getAttribute('aria-pressed') === 'true' ||
            element.getAttribute('aria-selected') === 'true' ||
            element.getAttribute('aria-checked') === 'true',
        );
      if (active) return label;
    }
    const radio = toolbar.getByRole('radio', { name: label, exact: true });
    if ((await radio.count()) > 0 && (await radio.first().isChecked())) {
      return label;
    }
  }
  return '';
}

async function countHiddenEmptyGroups(page: Page): Promise<{
  hidden: number;
  bad: string[];
}> {
  const groups = page.locator(
    'details[data-feature], [data-rule], [data-outline], [data-examples]',
  );
  const count = await groups.count();
  let hidden = 0;
  const bad: string[] = [];
  for (let index = 0; index < count; index += 1) {
    const group = groups.nth(index);
    const visibleRows = await group
      .locator('[data-scenario]')
      .evaluateAll(
        (rows) => rows.filter((element) => !element.closest('[hidden]')).length,
      );
    if (visibleRows > 0) continue;
    const isHidden = await group.evaluate((element) =>
      element.hasAttribute('hidden'),
    );
    if (isHidden) hidden += 1;
    else {
      const label = await group.evaluate(
        (element) =>
          element.getAttribute('class') ?? element.tagName.toLowerCase(),
      );
      bad.push(label);
    }
  }
  return { hidden, bad };
}

test.describe('baseline change filter', () => {
  test('applies New failures, Fixed and Changed to the scenario rows', async ({
    page,
  }) => {
    await page.goto(reportUrl(report(mainReport).output));

    await expect.poll(() => visibleScenarioNames(page)).toEqual(ALL_SCENARIOS);

    await setChange(page, 'New failures');
    await expect.poll(() => visibleScenarioNames(page)).toEqual(NEW_FAILURES);
    await expect(page.locator('#tolkira-live')).toHaveText(
      '2 of 9 scenarios visible',
    );
    await expect(
      page.locator('details.feature').filter({ hasText: 'Beta' }),
    ).toHaveAttribute('hidden', '');
    await expect(page.locator('.baselinePanel')).toBeVisible();
    await expect(page.locator('.baselinePanel')).toContainText('new failure');
    await expect(page.locator('.baselinePanel')).toContainText('fixed row');

    await setChange(page, 'Fixed');
    await expect.poll(() => visibleScenarioNames(page)).toEqual(FIXED);
    await expect(page.locator('#tolkira-live')).toHaveText(
      '2 of 9 scenarios visible',
    );
    await expect(
      page.locator('details.feature').filter({ hasText: 'Gamma' }),
    ).toHaveAttribute('hidden', '');

    await setChange(page, 'Changed');
    await expect.poll(() => visibleScenarioNames(page)).toEqual(CHANGED);
    await expect(page.locator('#tolkira-live')).toHaveText(
      '6 of 9 scenarios visible',
    );
    await expect(row(page, 'unchanged')).toHaveAttribute('hidden', '');
    await expect(row(page, 'skipped now')).toHaveAttribute('hidden', '');
    await expect(row(page, 'never ran')).toHaveAttribute('hidden', '');
    await expect(page.locator('.baselinePanel')).toBeVisible();

    await setChange(page, 'All');
    await expect.poll(() => visibleScenarioNames(page)).toEqual(ALL_SCENARIOS);
    await expect(page.locator('#tolkira-live')).toHaveText(
      '9 of 9 scenarios visible',
    );
  });

  test('combines with search, status and tag filters using AND and keeps empty copy', async ({
    page,
  }) => {
    await page.goto(reportUrl(report(mainReport).output));
    await setChange(page, 'New failures');
    await expect.poll(() => visibleScenarioNames(page)).toEqual(NEW_FAILURES);

    const search = page.locator('input[data-search]');
    await search.fill('gamma');
    await expect.poll(() => visibleScenarioNames(page)).toEqual(['gamma new']);
    await expect(page.locator('#tolkira-live')).toHaveText(
      '1 of 9 scenarios visible',
    );
    await expect(
      page.locator('details.feature').filter({ hasText: 'Checkout' }),
    ).toHaveAttribute('hidden', '');

    await search.fill('');
    await page.locator('select[data-tag-filter]').selectOption('@fast');
    await expect
      .poll(() => visibleScenarioNames(page))
      .toEqual(['new failure']);
    await expect(page.locator('#tolkira-live')).toHaveText(
      '1 of 9 scenarios visible',
    );

    await page.locator('select[data-tag-filter]').selectOption('');
    await page.locator('button.filter[data-filter-status="failed"]').click();
    await expect.poll(() => visibleScenarioNames(page)).toEqual([]);
    await expect(page.locator('#tolkira-live')).toHaveText(
      '0 of 9 scenarios visible',
    );
    await expect(page.locator('#empty-results')).toBeVisible();
    await expect(page.locator('#empty-results')).toHaveText(
      'No scenarios in the list match the current search or filters.',
    );
  });

  test('restores ?change=fixed and removes invalid values while preserving other params', async ({
    page,
  }) => {
    await page.goto(reportUrl(report(mainReport).output, '?change=fixed'));
    await expect.poll(() => visibleScenarioNames(page)).toEqual(FIXED);
    await expect.poll(() => activeChangeLabel(page)).toBe('Fixed');
    expect(page.url()).toContain('change=fixed');

    await page.goto(
      reportUrl(report(mainReport).output, '?change=bogus&query=gamma'),
    );
    await expect.poll(() => visibleScenarioNames(page)).toEqual(['gamma new']);
    await expect.poll(() => page.url()).not.toContain('change=bogus');
    expect(page.url()).toContain('query=gamma');
    await expect.poll(() => activeChangeLabel(page)).toBe('All');

    await page.goto(
      reportUrl(report(mainReport).output, '?change=fixed&query=beta'),
    );
    await expect.poll(() => visibleScenarioNames(page)).toEqual(['beta fixed']);
    await expect.poll(() => activeChangeLabel(page)).toBe('Fixed');
    expect(page.url()).toContain('change=fixed');
    expect(page.url()).toContain('query=beta');
  });

  test('treats a retried passing scenario as Fixed and keeps it in Changed', async ({
    page,
  }) => {
    await page.goto(reportUrl(report(retryReport).output));
    await setChange(page, 'Fixed');
    await expect
      .poll(() => visibleScenarioNames(page))
      .toEqual(['Retries an upload']);
    await setChange(page, 'Changed');
    await expect
      .poll(() => visibleScenarioNames(page))
      .toEqual(['Retries an upload']);
    await setChange(page, 'New failures');
    await expect.poll(() => visibleScenarioNames(page)).toEqual([]);
    await expect(page.locator('.baselinePanel')).toContainText(
      'Retries an upload',
    );
  });

  test('ignores ?change when the report has no baseline', async ({ page }) => {
    await page.goto(
      reportUrl(report(noBaselineReport).output, '?change=fixed'),
    );
    await expect.poll(() => visibleScenarioNames(page)).toEqual(ALL_SCENARIOS);
    await expect(page.locator('.toolbar')).not.toContainText('Baseline change');
    await expect(
      page.locator('.toolbar').getByRole('option', { name: 'Changed' }),
    ).toHaveCount(0);
  });

  test('hides features, rules and outlines with no remaining rows', async ({
    page,
  }) => {
    await page.goto(
      reportUrl(report(rulesReport).output, '?change=new-failure'),
    );
    await expect.poll(() => visibleScenarioNames(page)).toEqual(['rule a new']);
    await expect(
      page.locator('[data-rule]').filter({ hasText: 'Rule B' }),
    ).toHaveAttribute('hidden', '');
    const rulesGroups = await countHiddenEmptyGroups(page);
    expect(rulesGroups.bad).toEqual([]);
    expect(rulesGroups.hidden).toBeGreaterThan(0);

    await page.goto(
      reportUrl(report(outlineReport).output, '?change=new-failure'),
    );
    await expect
      .poll(async () => (await visibleScenarioNames(page)).length)
      .toBe(2);
    const outlineGroups = await countHiddenEmptyGroups(page);
    expect(outlineGroups.bad).toEqual([]);
    expect(outlineGroups.hidden).toBeGreaterThan(0);
  });

  test('supports keyboard operation and visible focus for every option', async ({
    page,
  }) => {
    await page.goto(reportUrl(report(mainReport).output));
    const toolbar = page.locator('.toolbar');
    const select = toolbar.getByLabel('Baseline change');
    if ((await select.count()) > 0) {
      await select.first().focus();
      await expect(select.first()).toBeFocused();
      await page.keyboard.press('ArrowDown');
      await expect.poll(() => activeChangeLabel(page)).not.toBe('All');
      await expect
        .poll(async () => (await visibleScenarioNames(page)).length)
        .toBeLessThan(ALL_SCENARIOS.length);
      return;
    }

    for (const label of LABELS) {
      const button = toolbar
        .getByRole('button', { name: label, exact: true })
        .or(toolbar.getByRole('radio', { name: label, exact: true }));
      await expect(button.first()).toBeVisible();
      await button.first().focus();
      await expect(button.first()).toBeFocused();
      await page.keyboard.press('Space');
    }
    await setChange(page, 'Fixed');
    await expect.poll(() => visibleScenarioNames(page)).toEqual(FIXED);
  });

  test('wraps at 320 px and 200% text without overflow and keeps lists visible', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto(reportUrl(report(mainReport).output));
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '32px';
    });
    await setChange(page, 'Changed');
    await expect.poll(() => visibleScenarioNames(page)).toEqual(CHANGED);
    await expect(
      page.locator('.baselinePanel h3').filter({ hasText: 'New failures' }),
    ).toBeVisible();
    await expect(
      page.locator('.baselinePanel h3').filter({ hasText: 'Fixed' }),
    ).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
  });

  test('keeps the panel named lists readable in print media', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 794, height: 1200 });
    await page.emulateMedia({ media: 'print' });
    await page.goto(reportUrl(report(mainReport).output));

    await expect(
      page.locator('.baselinePanel h3').filter({ hasText: 'New failures' }),
    ).toBeVisible();
    await expect(
      page.locator('.baselinePanel h3').filter({ hasText: 'Fixed' }),
    ).toBeVisible();
    await expect(page.locator('.baselinePanel')).toContainText('new failure');
    await expect(page.locator('.baselinePanel')).toContainText('fixed row');
  });
});

test.describe('static baseline change filter', () => {
  test.use({ javaScriptEnabled: false });

  test('omits the change filter and keeps every row visible', async ({
    page,
  }) => {
    await page.goto(reportUrl(report(staticReport).output, '?change=fixed'));
    await expect(page.locator('script')).toHaveCount(0);
    await expect(page.locator('.toolbar')).toHaveCount(0);
    await expect(page.locator('body')).not.toContainText('Baseline change');
    const names = await visibleScenarioNames(page);
    expect(names).toEqual(ALL_SCENARIOS);
    await expect(
      page.locator('.baselinePanel h3').filter({ hasText: 'New failures' }),
    ).toBeVisible();
    await expect(
      page.locator('.baselinePanel h3').filter({ hasText: 'Fixed' }),
    ).toBeVisible();
  });
});
