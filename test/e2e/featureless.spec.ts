import { expect, test } from '@playwright/test';
import { messagesFixture } from '../fixtures.js';
import { removeReport, reportUrl, writeReport } from './helpers.js';

const CHECKOUT = 'features/featureless/checkout.feature';
const SEARCH = 'features/featureless/search.feature';
const fixture = messagesFixture('featureless.ndjson');

let report: { dir: string; output: string } | undefined;

test.beforeAll(async () => {
  report = await writeReport(
    [fixture],
    'Featureless E2E',
    'tolkira-featureless-e2e-',
  );
});

test.afterAll(async () => {
  if (report) await removeReport(report.dir);
});

test('renders featureless Messages under synthetic features', async ({
  page,
}) => {
  if (!report) throw new Error('report was not written');
  await page.goto(reportUrl(report.output));

  await expect(page.locator('.feature > summary h2')).toHaveText([
    CHECKOUT,
    SEARCH,
    'Feature',
  ]);
  await expect(page.locator('#incident')).toBeVisible();
  await expect(page.locator('.incidentFeature')).toHaveText(CHECKOUT);
  await expect(page.locator('.incidentScenario')).toHaveText('fails to charge');
  await expect(page.locator('.incidentSource')).toHaveText(`${CHECKOUT}:12`);
  await expect(
    page.locator('.triageBox a[href="#feature-1"]').first(),
  ).toBeVisible();
  await expect(
    page.locator('.triageBox a[href="#incident"]').first(),
  ).toBeVisible();

  const failedRow = page.locator('[data-scenario-name="fails to charge"]');
  await expect(failedRow).toBeVisible();
  await expect(page.locator('#incident')).toContainText(
    'Expected 200 but got 500',
  );

  await page.locator('[data-tag-filter]').selectOption('@orphan');
  await expect(
    page.locator('[data-scenario-name="runs without a source"]'),
  ).toBeVisible();
  await expect(failedRow).toBeHidden();

  await page.locator('[data-tag-filter]').selectOption('');
  await page.getByRole('tab', { name: 'Details' }).click();
  await expect(page.locator('.featureTable .matrixName')).toHaveText([
    CHECKOUT,
    SEARCH,
    'Feature',
  ]);
  await expect(page.locator('.tagTable')).toContainText('@orphan');
});
