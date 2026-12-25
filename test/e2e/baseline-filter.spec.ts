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
} from '../helpers/details-fixtures.js';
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
// Passed-only Beta (and extra) features start collapsed until a filter or
// change selection opens them, so beta fixed is not initially visible.
const ALL_INITIAL = ALL_SCENARIOS.filter((name) => name !== 'beta fixed');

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

const MANY_FIXED = Array.from(
  { length: 25 },
  (_, index) => `cap scenario ${index + 1}`,
).sort();
const MANY_ALL = Array.from(
  { length: 30 },
  (_, index) => `cap scenario ${index + 1}`,
).sort();

let baselineFile = '';
let mainReport: ReportFile | undefined;
let sameBaselineReport: ReportFile | undefined;
let staticReport: ReportFile | undefined;
let noBaselineReport: ReportFile | undefined;
let rulesReport: ReportFile | undefined;
let outlineReport: ReportFile | undefined;
let retryReport: ReportFile | undefined;
let germanReport: ReportFile | undefined;
let multiReport: ReportFile | undefined;
let manyReport: ReportFile | undefined;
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
  sameBaselineReport = await writeReport(
    [current.file],
    'Same baseline filter',
    'tolkira-filter-same-',
    '',
    ['--baseline', await writeBaseline(current.file, 'same-baseline.json')],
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

  germanReport = await writeReport(
    [current.file],
    'Baseline Filter',
    'tolkira-filter-german-',
    'de',
    ['--baseline', baselineFile],
  );

  const extra = await writeInput(
    'extras.json',
    legacyRun([
      {
        name: 'Extras',
        uri: 'features/extras.feature',
        scenarios: [
          { name: 'extra passes', status: 'passed', tags: ['@fast'] },
        ],
      },
    ]),
    'tolkira-filter-extra-',
  );
  cleanup.push(extra.dir);
  multiReport = await writeReport(
    [current.file, extra.file],
    'Baseline filter sources',
    'tolkira-filter-multi-',
    '',
    ['--baseline', baselineFile],
  );

  const manyOld = await writeInput(
    'many-old.json',
    legacyRun([
      {
        name: 'Cap',
        uri: 'features/cap.feature',
        scenarios: Array.from({ length: 25 }, (_, index) => ({
          name: `cap scenario ${index + 1}`,
          status: 'failed',
          tags: ['@cap'],
        })),
      },
    ]),
    'tolkira-filter-many-old-',
  );
  const manyCurrent = await writeInput(
    'many-current.json',
    legacyRun([
      {
        name: 'Cap',
        uri: 'features/cap.feature',
        scenarios: Array.from({ length: 30 }, (_, index) => ({
          name: `cap scenario ${index + 1}`,
          status: 'passed',
          tags: ['@cap'],
        })),
      },
    ]),
    'tolkira-filter-many-current-',
  );
  cleanup.push(manyOld.dir, manyCurrent.dir);
  const manyBaseline = await writeBaseline(manyOld.file, 'many-baseline.json');
  manyReport = await writeReport(
    [manyCurrent.file],
    'Many filter matches',
    'tolkira-filter-many-',
    '',
    ['--baseline', manyBaseline],
  );
});

test.afterAll(async () => {
  for (const file of [
    mainReport,
    sameBaselineReport,
    staticReport,
    noBaselineReport,
    rulesReport,
    outlineReport,
    retryReport,
    germanReport,
    multiReport,
    manyReport,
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

function incidentRow(page: Page) {
  return page.locator('[data-scenario]').filter({
    has: page.locator('a[href="#incident"]'),
  });
}

async function visibleScenarioNames(page: Page): Promise<string[]> {
  return page
    .locator('[data-scenario]')
    .filter({ visible: true })
    .evaluateAll((rows) =>
      rows
        .map((element) => element.getAttribute('data-scenario-name') ?? '')
        .sort(),
    );
}

async function urlState(page: Page) {
  return page.evaluate(() => {
    const url = new URL(location.href);
    return {
      change: url.searchParams.get('change'),
      query: url.searchParams.get('query'),
      tag: url.searchParams.get('tag'),
      hide: url.searchParams.getAll('hide'),
      hash: url.hash,
    };
  });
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

    await expect.poll(() => visibleScenarioNames(page)).toEqual(ALL_INITIAL);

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
    const beta = page.locator('details.feature').filter({ hasText: 'Beta' });
    await expect(beta).not.toHaveAttribute('hidden');
    await expect(beta).toHaveAttribute('open', '');
    await expect(row(page, 'beta fixed')).toBeVisible();

    await setChange(page, 'Changed');
    await expect.poll(() => visibleScenarioNames(page)).toEqual(CHANGED);
    await expect(page.locator('#tolkira-live')).toHaveText(
      '6 of 9 scenarios visible',
    );
    await expect(beta).toHaveAttribute('open', '');
    await expect(row(page, 'beta fixed')).toBeVisible();
    await expect(row(page, 'added row')).toBeVisible();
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

    await page.locator('button[data-filter-preset]').click();
    await expect.poll(() => visibleScenarioNames(page)).toEqual(NEW_FAILURES);
    await expect(page.locator('#tolkira-live')).toHaveText(
      '2 of 9 scenarios visible',
    );
    await expect(page.locator('#empty-results')).toBeHidden();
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

  test('writes and removes ?change= from the UI, restores changed and preserves query, tag, hide and hash', async ({
    page,
  }) => {
    await page.goto(reportUrl(report(mainReport).output));
    await setChange(page, 'Fixed');
    await expect
      .poll(() => urlState(page))
      .toEqual({
        change: 'fixed',
        query: null,
        tag: null,
        hide: [],
        hash: '',
      });
    await page.reload();
    await expect.poll(() => visibleScenarioNames(page)).toEqual(FIXED);
    await expect.poll(() => activeChangeLabel(page)).toBe('Fixed');
    await expect.poll(() => urlState(page)).toMatchObject({ change: 'fixed' });
    await setChange(page, 'All');
    await expect.poll(() => urlState(page)).toMatchObject({ change: null });

    await page.goto(reportUrl(report(mainReport).output, '?change=changed'));
    await expect.poll(() => visibleScenarioNames(page)).toEqual(CHANGED);
    await expect.poll(() => activeChangeLabel(page)).toBe('Changed');
    await expect
      .poll(() => urlState(page))
      .toMatchObject({ change: 'changed' });

    await page.goto(
      reportUrl(
        report(mainReport).output,
        '?query=beta&tag=@fast&hide=skipped#feature-list',
      ),
    );
    await expect.poll(() => visibleScenarioNames(page)).toEqual(['beta fixed']);
    await setChange(page, 'Fixed');
    await expect
      .poll(() => urlState(page))
      .toEqual({
        change: 'fixed',
        query: 'beta',
        tag: '@fast',
        hide: ['skipped'],
        hash: '#feature-list',
      });
    await page.reload();
    await expect.poll(() => visibleScenarioNames(page)).toEqual(['beta fixed']);
    await expect.poll(() => activeChangeLabel(page)).toBe('Fixed');
    await expect
      .poll(() => urlState(page))
      .toEqual({
        change: 'fixed',
        query: 'beta',
        tag: '@fast',
        hide: ['skipped'],
        hash: '#feature-list',
      });
    await setChange(page, 'All');
    await expect.poll(() => activeChangeLabel(page)).toBe('All');
    await expect
      .poll(() => urlState(page))
      .toEqual({
        change: null,
        query: 'beta',
        tag: '@fast',
        hide: ['skipped'],
        hash: '#feature-list',
      });
  });

  test('hides triage and sources while a change filter is active and restores them on All', async ({
    page,
  }) => {
    await page.goto(reportUrl(report(multiReport).output));
    const triage = page.locator('[data-triage]');
    const sources = page.locator('[data-sources]');
    await expect.poll(() => visibleScenarioNames(page)).toEqual(ALL_INITIAL);
    await expect(triage).toBeVisible();
    await expect(sources).toBeVisible();
    await expect(page.locator('#tolkira-search-note')).toBeHidden();

    await setChange(page, 'New failures');
    await expect.poll(() => visibleScenarioNames(page)).toEqual(NEW_FAILURES);
    await expect(triage).toBeHidden();
    await expect(sources).toBeHidden();
    await expect(page.locator('#tolkira-search-note')).toBeHidden();

    await setChange(page, 'All');
    await expect.poll(() => visibleScenarioNames(page)).toEqual(ALL_INITIAL);
    await expect(triage).toBeVisible();
    await expect(sources).toBeVisible();
    await expect(page.locator('#tolkira-search-note')).toBeHidden();
  });

  test('hides and restores the search note without stale text under a change filter', async ({
    page,
  }) => {
    await page.goto(reportUrl(report(manyReport).output));
    const search = page.locator('input[data-search]');
    const note = page.locator('#tolkira-search-note');
    await search.fill('cap');
    await expect.poll(() => visibleScenarioNames(page)).toEqual(MANY_ALL);
    await expect(page.locator('#tolkira-live')).toHaveText(
      '30 of 30 scenarios visible',
    );
    await expect(note).toBeVisible();
    await expect(note).toContainText('20 of 30 matches expanded');

    await setChange(page, 'Fixed');
    await expect.poll(() => visibleScenarioNames(page)).toEqual(MANY_FIXED);
    await expect(page.locator('#tolkira-live')).toHaveText(
      '25 of 30 scenarios visible',
    );
    await expect(note).toBeHidden();
    await expect(note).toHaveText('');

    await setChange(page, 'All');
    await expect.poll(() => visibleScenarioNames(page)).toEqual(MANY_ALL);
    await expect(page.locator('#tolkira-live')).toHaveText(
      '30 of 30 scenarios visible',
    );
    await expect(note).toBeVisible();
    await expect(note).toContainText('20 of 30 matches expanded');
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
    await expect.poll(() => visibleScenarioNames(page)).toEqual(ALL_INITIAL);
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
      for (let index = 0; index < 20; index += 1) {
        const focused = await select.evaluate(
          (element) => element === document.activeElement,
        );
        if (focused) break;
        await page.keyboard.press('Tab');
      }
      await expect(select).toBeFocused();
      const focus = await select.evaluate((element) => {
        const style = getComputedStyle(element);
        return {
          focusVisible: element.matches(':focus-visible'),
          outlineStyle: style.outlineStyle,
          outlineWidth: style.outlineWidth,
        };
      });
      expect(focus.focusVisible).toBe(true);
      expect(focus.outlineStyle).toBe('solid');
      expect(focus.outlineWidth).toBe('2px');

      await expect.poll(() => activeChangeLabel(page)).toBe('All');
      if (process.platform === 'darwin') {
        // Native select popups on macOS swallow synthetic arrow keys in headless Playwright.
        await select.selectOption({ label: 'New failures' });
        await expect.poll(() => activeChangeLabel(page)).toBe('New failures');
        await expect
          .poll(() => visibleScenarioNames(page))
          .toEqual(NEW_FAILURES);
        await select.selectOption({ label: 'Fixed' });
        await expect.poll(() => activeChangeLabel(page)).toBe('Fixed');
        await expect.poll(() => visibleScenarioNames(page)).toEqual(FIXED);
        await select.selectOption({ label: 'Changed' });
        await expect.poll(() => activeChangeLabel(page)).toBe('Changed');
        await expect.poll(() => visibleScenarioNames(page)).toEqual(CHANGED);
        await select.selectOption({ label: 'All' });
      } else {
        await page.keyboard.press('ArrowDown');
        await expect.poll(() => activeChangeLabel(page)).toBe('New failures');
        await expect
          .poll(() => visibleScenarioNames(page))
          .toEqual(NEW_FAILURES);
        await page.keyboard.press('ArrowDown');
        await expect.poll(() => activeChangeLabel(page)).toBe('Fixed');
        await expect.poll(() => visibleScenarioNames(page)).toEqual(FIXED);
        await page.keyboard.press('ArrowDown');
        await expect.poll(() => activeChangeLabel(page)).toBe('Changed');
        await expect.poll(() => visibleScenarioNames(page)).toEqual(CHANGED);
        await page.keyboard.press('Home');
      }
      await expect.poll(() => activeChangeLabel(page)).toBe('All');
      await expect
        .poll(() => visibleScenarioNames(page))
        .toEqual(ALL_SCENARIOS);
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

  test('renders German live count and empty text at 320 px and 200% text without overflow', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto(reportUrl(report(germanReport).output));
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '32px';
    });
    const select = page.locator('select[data-change-filter]');
    await expect(select).toHaveAttribute('aria-label', 'Baseline-Änderung');
    await select.selectOption({ label: 'Geändert' });
    await expect.poll(() => visibleScenarioNames(page)).toEqual(CHANGED);
    await expect(page.locator('#tolkira-live')).toHaveText(
      '6 von 9 Szenarien sichtbar',
    );
    await expect(
      page.locator('.baselinePanel h3').filter({ hasText: 'Neue Fehler' }),
    ).toBeVisible();
    await expect(
      page.locator('.baselinePanel h3').filter({ hasText: 'Behoben' }),
    ).toBeVisible();
    await page.locator('input[data-search]').fill('kein Treffer');
    await expect.poll(() => visibleScenarioNames(page)).toEqual([]);
    await expect(page.locator('#tolkira-live')).toHaveText(
      '0 von 9 Szenarien sichtbar',
    );
    const empty = page.locator('#empty-results');
    await expect(empty).toBeVisible();
    await expect(empty).toHaveText(
      'Keine Szenarien in der Liste entsprechen der aktuellen Suche oder den Filtern.',
    );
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
    await expect(page.locator('.baselinePanel')).toHaveCSS(
      'break-inside',
      'auto',
    );
    await expect(page.locator('.baselineList li').first()).toHaveCSS(
      'break-inside',
      'avoid',
    );
  });

  test('hides the incident panel when ?change= excludes its row and restores it on All without shared filters', async ({
    page,
  }) => {
    const output = report(mainReport).output;
    const panel = page.locator('#incident');
    const select = page.locator('select[data-change-filter]');

    await page.goto(reportUrl(output, '?change=fixed'));
    const incident = incidentRow(page);
    await expect(incident).toHaveCount(1);
    await expect(incident).toHaveAttribute('data-change', 'new-failure');
    await expect(incident).toBeHidden();
    await expect(panel).toBeHidden();
    await expect(select).toHaveValue('fixed');
    await expect.poll(() => urlState(page)).toMatchObject({ change: 'fixed' });

    await select.selectOption('all');
    await expect(select).toHaveValue('all');
    await expect(incident).toBeVisible();
    await expect(panel).toBeVisible();
    await expect.poll(() => urlState(page)).toMatchObject({ change: null });
    expect(new URL(page.url()).searchParams.has('change')).toBe(false);
  });

  test('keeps the incident panel for matching ?change= values and preserves its collapsed toggle state across hide and restore', async ({
    page,
  }) => {
    const output = report(mainReport).output;
    const panel = page.locator('#incident');
    const select = page.locator('select[data-change-filter]');
    const toggle = panel.locator('button[aria-expanded]');
    const detail = panel.locator('.incidentDetail');

    await page.goto(reportUrl(output, '?change=new-failure'));
    const incident = incidentRow(page);
    await expect(incident).toHaveAttribute('data-change', 'new-failure');
    await expect(incident).toBeVisible();
    await expect(panel).toBeVisible();
    await expect(select).toHaveValue('new-failure');

    await page.goto(reportUrl(output, '?change=changed'));
    await expect(incident).toBeVisible();
    await expect(panel).toBeVisible();
    await expect(select).toHaveValue('changed');

    await page.goto(reportUrl(output, '?change=all'));
    await expect(incident).toBeVisible();
    await expect(panel).toBeVisible();
    await expect(select).toHaveValue('all');
    await expect.poll(() => urlState(page)).toMatchObject({ change: null });

    await page.goto(reportUrl(output));
    await expect(panel).toBeVisible();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(toggle).toHaveText('Show details');
    await expect(detail).toBeHidden();

    await select.selectOption('fixed');
    await expect(incident).toBeHidden();
    await expect(panel).toBeHidden();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(toggle).toHaveText('Show details');

    await select.selectOption('all');
    await expect(incident).toBeVisible();
    await expect(panel).toBeVisible();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(toggle).toHaveText('Show details');
    await expect(detail).toBeHidden();
    await expect.poll(() => urlState(page)).toMatchObject({ change: null });
  });

  test('hides the incident panel for a still-failing incident when ?change= excludes it and shows it for Changed', async ({
    page,
  }) => {
    const output = report(sameBaselineReport).output;
    const panel = page.locator('#incident');
    const select = page.locator('select[data-change-filter]');

    await page.goto(reportUrl(output, '?change=changed'));
    const incident = incidentRow(page);
    await expect(incident).toHaveCount(1);
    await expect(incident).toHaveAttribute('data-change', 'still-failing');
    await expect(incident).toBeVisible();
    await expect(panel).toBeVisible();
    await expect(select).toHaveValue('changed');

    await page.goto(reportUrl(output, '?change=new-failure'));
    await expect(incident).toHaveAttribute('data-change', 'still-failing');
    await expect(incident).toBeHidden();
    await expect(panel).toBeHidden();
    await expect(select).toHaveValue('new-failure');
    await expect.poll(() => visibleScenarioNames(page)).toEqual([]);
    await expect(page.locator('#empty-results')).toBeVisible();
    await expect(page.locator('#tolkira-live')).toHaveText(
      '0 of 9 scenarios visible',
    );

    await select.selectOption('changed');
    await expect(incident).toBeVisible();
    await expect(panel).toBeVisible();
    await expect(select).toHaveValue('changed');

    await page.goto(reportUrl(output, '?change=fixed'));
    await expect(incident).toBeHidden();
    await expect(panel).toBeHidden();
    await expect(select).toHaveValue('fixed');
  });

  test('combines ?change= with shared search, tag, status and failed-only preset by AND for the incident panel', async ({
    page,
  }) => {
    const output = report(mainReport).output;
    const panel = page.locator('#incident');
    const incident = incidentRow(page);
    const select = page.locator('select[data-change-filter]');
    const search = page.locator('input[data-search]');
    const tag = page.locator('select[data-tag-filter]');
    const failedChip = page.locator(
      'button.filter[data-filter-status="failed"]',
    );
    const passedChip = page.locator(
      'button.filter[data-filter-status="passed"]',
    );
    const preset = page.locator('button[data-filter-preset]');

    await page.goto(reportUrl(output, '?change=changed&query=gamma'));
    await expect(incident).toBeHidden();
    await expect(panel).toBeHidden();
    await expect(select).toHaveValue('changed');
    await search.fill('');
    await expect(incident).toBeVisible();
    await expect(panel).toBeVisible();
    await expect(select).toHaveValue('changed');
    await expect
      .poll(() => urlState(page))
      .toMatchObject({
        change: 'changed',
        query: null,
      });

    await page.goto(reportUrl(output, '?change=changed&tag=@slow'));
    await expect(incident).toBeHidden();
    await expect(panel).toBeHidden();
    await tag.selectOption('');
    await expect(incident).toBeVisible();
    await expect(panel).toBeVisible();
    await expect(select).toHaveValue('changed');

    await page.goto(reportUrl(output, '?change=changed'));
    await expect(panel).toBeVisible();
    await passedChip.click();
    await expect(incident).toBeVisible();
    await expect(panel).toBeVisible();
    await failedChip.click();
    await expect(incident).toBeHidden();
    await expect(panel).toBeHidden();
    await failedChip.click();
    await expect(incident).toBeVisible();
    await expect(panel).toBeVisible();
    await expect(select).toHaveValue('changed');

    await page.goto(reportUrl(output, '?change=new-failure'));
    await preset.click();
    await expect(incident).toBeVisible();
    await expect(panel).toBeVisible();
    await preset.click();
    await expect(incident).toBeVisible();
    await expect(panel).toBeVisible();
    await expect(select).toHaveValue('new-failure');

    await page.goto(reportUrl(output, '?change=fixed&query=new%20failure'));
    await expect(incident).toBeHidden();
    await expect(panel).toBeHidden();
    await search.fill('');
    await expect(incident).toBeHidden();
    await expect(panel).toBeHidden();
    await expect(select).toHaveValue('fixed');
    await select.selectOption('all');
    await expect(incident).toBeVisible();
    await expect(panel).toBeVisible();

    await page.goto(reportUrl(output, '?change=fixed&tag=@fast'));
    await expect(incident).toBeHidden();
    await expect(panel).toBeHidden();
    await tag.selectOption('');
    await expect(incident).toBeHidden();
    await expect(panel).toBeHidden();
    await select.selectOption('new-failure');
    await expect(incident).toBeVisible();
    await expect(panel).toBeVisible();

    await page.goto(reportUrl(output, '?change=fixed'));
    await preset.click();
    await expect(page.locator('#empty-results')).toBeVisible();
    await expect(page.locator('#tolkira-live')).toHaveText(
      '0 of 9 scenarios visible',
    );
    await expect(incident).toBeHidden();
    await expect(panel).toBeHidden();
    await preset.click();
    await expect(incident).toBeHidden();
    await expect(panel).toBeHidden();
    await select.selectOption('all');
    await expect(incident).toBeVisible();
    await expect(panel).toBeVisible();
  });

  test('hides the incident panel and shows the empty state when combined filters hide every scenario row', async ({
    page,
  }) => {
    const output = report(mainReport).output;
    const panel = page.locator('#incident');
    const incident = incidentRow(page);
    const empty = page.locator('#empty-results');

    await page.goto(reportUrl(output, '?change=fixed&query=zzz-no-match'));
    await expect.poll(() => visibleScenarioNames(page)).toEqual([]);
    await expect(incident).toBeHidden();
    await expect(panel).toBeHidden();
    await expect(empty).toBeVisible();
    await expect(page.locator('#tolkira-live')).toHaveText(
      '0 of 9 scenarios visible',
    );

    await page.goto(reportUrl(output));
    await expect(incident).toBeVisible();
    await expect(panel).toBeVisible();
    await expect(empty).toBeHidden();

    await page.goto(reportUrl(output, '?change=fixed&query=new%20failure'));
    await expect.poll(() => visibleScenarioNames(page)).toEqual([]);
    await expect(incident).toBeHidden();
    await expect(panel).toBeHidden();
    await expect(empty).toBeVisible();
    await expect(page.locator('#tolkira-live')).toHaveText(
      '0 of 9 scenarios visible',
    );
  });

  test('treats ?change=bogus as All and keeps the incident panel visible like an unfiltered load', async ({
    page,
  }) => {
    const output = report(mainReport).output;
    const panel = page.locator('#incident');
    const select = page.locator('select[data-change-filter]');

    await page.goto(reportUrl(output, '?change=bogus'));
    await expect.poll(() => urlState(page)).toMatchObject({ change: null });
    await expect(select).toHaveValue('all');
    await expect(incidentRow(page)).toBeVisible();
    await expect(panel).toBeVisible();
    await expect(page.locator('#empty-results')).toBeHidden();

    await page.goto(reportUrl(output, '?change=bogus&hide=passed&utm=mail'));
    await expect
      .poll(() => urlState(page))
      .toMatchObject({
        change: null,
        hide: ['passed'],
      });
    expect(page.url()).toContain('utm=mail');
    await expect(select).toHaveValue('all');
    await expect(incidentRow(page)).toBeVisible();
    await expect(panel).toBeVisible();
  });

  test('hides and restores the incident panel at 320 px, 200 % text and dark mode when ?change= excludes its row', async ({
    page,
  }) => {
    const output = report(mainReport).output;
    const panel = page.locator('#incident');
    const select = page.locator('select[data-change-filter]');
    const incident = incidentRow(page);
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto(reportUrl(output));
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '32px';
    });
    await expect(panel).toBeVisible();
    const before = await panel.evaluate((element) => {
      const style = getComputedStyle(element);
      return {
        backgroundColor: style.backgroundColor,
        color: style.color,
        height: element.getBoundingClientRect().height,
      };
    });
    expect(before.height).toBeGreaterThan(0);
    expect(before.backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      ),
    ).toBeLessThanOrEqual(1);

    await page.goto(reportUrl(output, '?change=fixed'));
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '32px';
    });
    await expect(select).toHaveValue('fixed');
    await expect(incident).toHaveAttribute('data-change', 'new-failure');
    await expect(incident).toBeHidden();
    await expect(panel).toBeHidden();
    await expect(panel).toHaveJSProperty('hidden', true);
    const hidden = await panel.evaluate((element) => ({
      height: element.getBoundingClientRect().height,
      offsetParent:
        element instanceof HTMLElement ? element.offsetParent : null,
    }));
    expect(hidden.height).toBe(0);
    expect(hidden.offsetParent).toBeNull();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      ),
    ).toBeLessThanOrEqual(1);
    const hiddenFocusable = await page.evaluate(() => {
      const button = document.querySelector<HTMLElement>(
        '#incident [data-copy-failure], #incident button, #incident a',
      );
      if (!button) return false;
      button.focus();
      return document.activeElement === button;
    });
    expect(hiddenFocusable).toBe(false);

    await select.selectOption('all');
    await expect(select).toHaveValue('all');
    await expect(incident).toBeVisible();
    await expect(panel).toBeVisible();
    await expect.poll(() => urlState(page)).toMatchObject({ change: null });
    const after = await panel.evaluate((element) => {
      const style = getComputedStyle(element);
      return {
        backgroundColor: style.backgroundColor,
        color: style.color,
        height: element.getBoundingClientRect().height,
      };
    });
    expect(after.height).toBeGreaterThan(0);
    expect(after.backgroundColor).toBe(before.backgroundColor);
    expect(after.color).toBe(before.color);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      ),
    ).toBeLessThanOrEqual(1);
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
