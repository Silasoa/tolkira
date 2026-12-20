import { expect, test } from '@playwright/test';
import { rm } from 'node:fs/promises';
import { featurelessNdjson } from '../featureless-messages-helpers.js';
import { legacyFixture, messagesFixture } from '../fixtures.js';
import {
  readClipboard,
  removeReport,
  reportUrl,
  stubClipboard,
  writeInput,
  writeReport,
} from './helpers.js';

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
  await expect(page.locator('details.feature')).toHaveCount(3);
  await expect(page.locator('[data-scenario]')).toHaveCount(4);
  await expect(
    page.locator('#scenario-1-1, #scenario-1-2, #scenario-2-1, #scenario-3-1'),
  ).toHaveCount(4);
  await expect(page.locator('.featureUri')).toHaveText([`${SEARCH}:3`]);
  await expect(page.locator('#feature-3')).toContainText(
    'runs without a source',
  );
  await expect(page.locator('#incident')).toBeVisible();
  await expect(page.locator('.incidentFeature')).toHaveText(CHECKOUT);
  await expect(page.locator('.incidentScenario')).toHaveText('fails to charge');
  await expect(page.locator('.incidentSource')).toHaveText(`${CHECKOUT}:12`);
  await expect(page.locator('.triageBox .triageFeature')).toHaveCount(1);
  await expect(
    page.locator('.triageBox a[href="#feature-1"]').first(),
  ).toBeVisible();
  await expect(page.locator('.triageBox a[href="#feature-1"]')).toHaveCount(1);
  await expect(page.locator('.triageBox a[href="#incident"]')).toHaveCount(1);
  await expect(page.locator('.triageBox a[href="#scenario-1-1"]')).toHaveCount(
    0,
  );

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
  await expect(page.locator('.matrixUri')).toHaveText([`${SEARCH}:3`]);
  const matrixRows = page.locator('.featureTable tbody tr');
  for (const [index, counts] of [
    [0, ['2', '1', '1']],
    [1, ['1', '0', '1']],
    [2, ['1', '0', '1']],
  ] as const) {
    const cells = matrixRows.nth(index).locator('td.num');
    await expect(cells.nth(0)).toHaveText(counts[0]);
    await expect(cells.nth(1)).toHaveText(counts[1]);
    await expect(cells.nth(2)).toHaveText(counts[2]);
  }
  for (const [tag, counts] of [
    ['@smoke', ['2', '1', '0']],
    ['@regression', ['1', '1', '0']],
    ['@search', ['1', '0', '0']],
    ['@orphan', ['1', '0', '0']],
  ] as const) {
    const row = page.locator('.tagTable tbody tr').filter({ hasText: tag });
    await expect(row).toHaveCount(1);
    await expect(row.locator('td')).toHaveText(counts);
  }
});

test('orders mixed real and featureless features across model, HTML and matrix', async ({
  page,
}) => {
  const mixed = await writeReport(
    [fixture, legacyFixture('minimal.json')],
    'Mixed featureless',
    'tolkira-featureless-mixed-e2e-',
  );
  try {
    await page.goto(reportUrl(mixed.output));

    await expect(page.locator('.feature > summary h2')).toHaveText([
      CHECKOUT,
      'Minimal feature',
      SEARCH,
      'Feature',
    ]);
    await expect(page.locator('details.feature')).toHaveCount(4);
    await expect(page.locator('.incidentFeature')).toHaveText(CHECKOUT);
    await expect(page.locator('.triageBox .triageFeature')).toHaveCount(1);
    await expect(page.locator('.triageBox a[href="#feature-1"]')).toHaveCount(
      1,
    );

    await page.getByRole('tab', { name: 'Details' }).click();
    await expect(page.locator('.featureTable .matrixName')).toHaveText([
      'Minimal feature',
      CHECKOUT,
      SEARCH,
      'Feature',
    ]);
  } finally {
    await removeReport(mixed.dir);
  }
});

test('keeps static featureless reports script-free and German 320px 200% headings inside the viewport', async ({
  page,
}) => {
  const staticReport = await writeReport(
    [fixture],
    'Static featureless',
    'tolkira-featureless-static-e2e-',
    '',
    ['--static'],
  );
  const longUri = `features/featureless/${'very-long-feature-segment-'.repeat(12)}.feature`;
  const input = await writeInput(
    'featureless-de.ndjson',
    featurelessNdjson({
      id: 'blank-de',
      uri: longUri,
      name: '',
      status: 'FAILED',
      message: 'kaputt',
      tags: ['@lang'],
    }),
    'tolkira-featureless-de-input-',
  );
  const german = await writeReport(
    [input.file],
    'Funktionslos DE',
    'tolkira-featureless-de-e2e-',
    'de',
  );
  try {
    await page.goto(reportUrl(staticReport.output));
    await expect(page.locator('details.feature')).toHaveCount(3);
    await expect(page.locator('details.feature:not([open])')).toHaveCount(0);
    await expect(page.locator('script')).toHaveCount(0);
    await expect(page.locator('[data-tag-filter]')).toHaveCount(0);
    await expect(page.locator('[data-scenario]')).toHaveCount(4);

    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto(reportUrl(german.output));
    await expect(page.locator('html')).toHaveAttribute('lang', 'de');
    await expect(page.locator('.scenarioName')).toHaveText('(unbenannt)');
    await expect(page.locator('.incidentScenario')).toHaveText('(unbenannt)');
    await expect(
      page.locator('[data-copy-scenario="(unbenannt)"]'),
    ).toHaveCount(1);
    await expect(page.locator('.incident')).toContainText('Fehlgeschlagen');
    await expect(page.locator('.feature > summary h2')).toHaveText(longUri);

    await page.evaluate(() => {
      document.documentElement.style.fontSize = '32px';
    });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      ),
      '320px at 200% overflow',
    ).toBeLessThanOrEqual(1);
    const heading = await page.locator('.feature > summary h2').boundingBox();
    expect(heading, 'zoomed feature heading has a box').not.toBeNull();
    expect(heading!.x).toBeGreaterThanOrEqual(-0.5);
    expect(heading!.x + heading!.width).toBeLessThanOrEqual(321);
    await expect(page.locator('.scenarioName')).toBeVisible();
  } finally {
    await removeReport(staticReport.dir);
    await removeReport(german.dir);
    await rm(input.dir, { recursive: true, force: true });
  }
});

test('copies a whitespace-only scenario name with the rendered fallback', async ({
  page,
}) => {
  await stubClipboard(page);
  const input = await writeInput(
    'blank-scenario.ndjson',
    featurelessNdjson({
      id: 'blank-copy',
      uri: 'features/blank-copy.feature',
      name: '   ',
      status: 'FAILED',
      message: 'blank failure',
    }),
    'tolkira-blank-copy-input-',
  );
  const blank = await writeReport(
    [input.file],
    'Blank copy',
    'tolkira-blank-copy-e2e-',
  );
  try {
    await page.goto(reportUrl(blank.output));
    const copy = page.locator('#incident [data-copy-failure]');
    await copy.click();
    await expect(copy).toHaveText('Copied');
    const copied = await readClipboard(page);
    expect(copied).toContain('Scenario: (unnamed)');
    expect(copied).not.toContain('Scenario:   ');
  } finally {
    await removeReport(blank.dir);
    await rm(input.dir, { recursive: true, force: true });
  }
});
