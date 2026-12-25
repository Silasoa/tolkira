import { type Page } from '@playwright/test';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { summarizeReport } from '../../src/index.js';
import { type ReportFile } from './helpers.js';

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

export function legacyRun(features: LegacyFeature[]): string {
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

export const OLD = legacyRun([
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
export const CURRENT = legacyRun([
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

export const ALL_SCENARIOS = [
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
export const NEW_FAILURES = ['gamma new', 'new failure'];
export const FIXED = ['beta fixed', 'fixed row'];
export const CHANGED = [
  'added row',
  'beta fixed',
  'fixed row',
  'gamma new',
  'new failure',
  'still failing',
];
// Passed-only Beta (and extra) features start collapsed until a filter or
// change selection opens them, so beta fixed is not initially visible.
export const ALL_INITIAL = ALL_SCENARIOS.filter(
  (name) => name !== 'beta fixed',
);

export const LABELS = ['All', 'New failures', 'Fixed', 'Changed'] as const;

export const MANY_FIXED = Array.from(
  { length: 25 },
  (_, index) => `cap scenario ${index + 1}`,
).sort();
export const MANY_ALL = Array.from(
  { length: 30 },
  (_, index) => `cap scenario ${index + 1}`,
).sort();

export function report(file: ReportFile | undefined): ReportFile {
  if (!file) throw new Error('the baseline filter report was not written');
  return file;
}

export async function writeBaseline(
  inputFile: string,
  cleanup: string[],
  name = 'baseline.json',
) {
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

export function row(page: Page, name: string) {
  return page.locator(`[data-scenario][data-scenario-name="${name}"]`);
}

export function incidentRow(page: Page) {
  return page.locator('[data-scenario]').filter({
    has: page.locator('a[href="#incident"]'),
  });
}

export async function visibleScenarioNames(page: Page): Promise<string[]> {
  return page
    .locator('[data-scenario]')
    .filter({ visible: true })
    .evaluateAll((rows) =>
      rows
        .map((element) => element.getAttribute('data-scenario-name') ?? '')
        .sort(),
    );
}

export async function urlState(page: Page) {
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

export async function setChange(page: Page, label: string): Promise<void> {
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

export async function activeChangeLabel(page: Page): Promise<string> {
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

export async function countHiddenEmptyGroups(page: Page): Promise<{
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
