import { expect, test } from '@playwright/test';
import { playwrightFixture } from '../helpers/fixtures.js';
import {
  removeReport,
  reportUrl,
  writeReport,
  type ReportFile,
} from './helpers.js';

const fixture = playwrightFixture('file-grouping.json');
const groupedFeatures = [
  'chromium › inherited.spec.ts',
  'chromium › sample-a.spec.ts',
  'chromium › sample-b.spec.ts',
  'firefox › sample-a.spec.ts',
  'noproject.spec.ts',
  'Playwright',
];
let groupedReport: ReportFile | undefined;
let projectReport: ReportFile | undefined;

test.beforeAll(async () => {
  groupedReport = await writeReport(
    [fixture],
    'Playwright file grouping',
    'tolkira-playwright-grouping-e2e-',
    '',
    ['--playwright-group-by', 'file'],
  );
  projectReport = await writeReport(
    [fixture],
    'Playwright project grouping',
    'tolkira-playwright-project-e2e-',
  );
});

test.afterAll(async () => {
  if (groupedReport) await removeReport(groupedReport.dir);
  if (projectReport) await removeReport(projectReport.dir);
});

test('renders Playwright file grouping features and rules in the browser', async ({
  page,
}) => {
  if (!groupedReport) throw new Error('grouped report was not written');
  await page.goto(reportUrl(groupedReport.output));

  const headings = page.locator('.feature > summary h2');
  await expect(headings).toHaveCount(groupedFeatures.length);
  const names = await headings.allTextContents();
  expect([...names].sort()).toEqual([...groupedFeatures].sort());
  await expect(
    page.locator('.ruleTitle').filter({ hasText: 'cart › payment' }),
  ).toHaveCount(1);
  await expect(
    page.locator('.ruleTitle').filter({ hasText: 'nested describe' }),
  ).toHaveCount(1);
  await expect(
    page.locator('.ruleTitle').filter({ hasText: 'inherited.spec.ts' }),
  ).toHaveCount(1);
  await expect(page.locator('[data-scenario]')).toHaveCount(8);
  await expect(page.locator('[data-scenario-name="pays in b"]')).toHaveCount(1);
  await expect(page.locator('[data-scenario-name="Run error 1"]')).toHaveCount(
    1,
  );
});

test('keeps the default Playwright project grouping without the flag', async ({
  page,
}) => {
  if (!projectReport) throw new Error('project report was not written');
  await page.goto(reportUrl(projectReport.output));

  const headings = page.locator('.feature > summary h2');
  await expect(headings).toHaveCount(4);
  const names = await headings.allTextContents();
  expect([...names].sort()).toEqual(
    ['Playwright', 'chromium', 'firefox', 'noproject.spec.ts'].sort(),
  );
  expect(names.some((name) => name.includes(' › '))).toBe(false);
  await expect(page.locator('[data-scenario]')).toHaveCount(8);
});
