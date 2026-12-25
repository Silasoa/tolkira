import { expect, test } from '@playwright/test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { legacyFixture, messagesFixture } from '../helpers/fixtures.js';
import {
  removeReport,
  reportUrl,
  writeReport,
  writeReportWithHistory,
  type ReportFile,
} from './helpers.js';

const tableFixture = legacyFixture('happy.json');
const hooksFixture = messagesFixture('hooks.ndjson');
const firstHistoryInput = messagesFixture('second.ndjson');
const secondHistoryInput = messagesFixture('all-statuses.ndjson');

interface TwoRunHistory {
  historyDir: string;
  first: ReportFile;
  second: ReportFile;
}

async function twoRunHistory(): Promise<TwoRunHistory> {
  const historyDir = await mkdtemp(
    path.join(tmpdir(), 'tolkira-keys-history-'),
  );
  const history = path.join(historyDir, 'history.json');
  let first: ReportFile | undefined;
  try {
    first = await writeReportWithHistory(
      [firstHistoryInput],
      history,
      'Keyboard first',
      'tolkira-keys-history-first-',
    );
    const second = await writeReportWithHistory(
      [secondHistoryInput],
      history,
      'Keyboard second',
      'tolkira-keys-history-second-',
    );
    return { historyDir, first, second };
  } catch (error) {
    if (first) await removeReport(first.dir);
    await rm(historyDir, { recursive: true, force: true });
    throw error;
  }
}

async function removeTwoRun(run: TwoRunHistory): Promise<void> {
  await removeReport(run.first.dir);
  await removeReport(run.second.dir);
  await rm(run.historyDir, { recursive: true, force: true });
}

test('keeps Details content reachable by keyboard', async ({ page }) => {
  const { dir, output } = await writeReport(
    [tableFixture],
    'Keyboard E2E',
    'tolkira-keys-e2e-',
  );

  try {
    await page.goto(reportUrl(output));
    await page.getByRole('tab', { name: 'Details' }).click();
    await page.getByRole('tab', { name: 'Details' }).focus();
    await page.keyboard.press('Tab');
    await expect(page.locator('#analysis-view')).toBeFocused();

    await page.keyboard.press('Tab');
    const tableWrap = page.locator('#analysis-view .analysisGrid .tableWrap');
    await expect(tableWrap).toBeFocused();

    await page.keyboard.press('Tab');
    const tagWrap = page.getByRole('region', { name: 'Tag overview' });
    await expect(tagWrap).toBeFocused();

    await page.keyboard.press('Tab');
    await expect(page.locator('#analysis-view pre.json')).toBeFocused();
  } finally {
    await removeReport(dir);
  }
});

test('operates the hooks disclosure by keyboard', async ({ page }) => {
  const { dir, output } = await writeReport(
    [hooksFixture],
    'Hook keyboard',
    'tolkira-hook-keyboard-e2e-',
  );

  try {
    await page.goto(reportUrl(output));
    const group = page.locator('details.hookGroup').first();
    await group.locator('summary').focus();
    await page.keyboard.press('Enter');
    await expect(group).toHaveAttribute('open', '');
    await expect(group.locator('.hook').first()).toBeVisible();
  } finally {
    await removeReport(dir);
  }
});

test('initializes roving tabindex on report tabs and keeps Tab inside the active panel', async ({
  page,
}) => {
  const { dir, output } = await writeReport(
    [tableFixture],
    'Keyboard tabs',
    'tolkira-keys-tabs-',
  );

  try {
    await page.goto(reportUrl(output));
    const reportTab = page.locator('#view-report');
    const analysisTab = page.locator('#view-analysis');
    const reportView = page.locator('#report-view');
    const analysisView = page.locator('#analysis-view');

    await expect(reportTab).toHaveAttribute('aria-selected', 'true');
    await expect(reportTab).toHaveAttribute('tabindex', '0');
    await expect(analysisTab).toHaveAttribute('aria-selected', 'false');
    await expect(analysisTab).toHaveAttribute('tabindex', '-1');
    await expect(page.locator('#view-trends')).toHaveCount(0);

    await reportTab.focus();
    await page.keyboard.press('Tab');
    await expect(reportView).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(reportTab).toBeFocused();

    await analysisTab.click();
    await expect(analysisTab).toBeFocused();
    await expect(analysisTab).toHaveAttribute('aria-selected', 'true');
    await expect(analysisTab).toHaveAttribute('tabindex', '0');
    await expect(reportTab).toHaveAttribute('aria-selected', 'false');
    await expect(reportTab).toHaveAttribute('tabindex', '-1');
    await expect(analysisView).toBeVisible();
    await expect(reportView).toBeHidden();
    expect(await page.evaluate(() => window.scrollY)).toBe(0);

    await page.keyboard.press('Tab');
    await expect(analysisView).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(analysisTab).toBeFocused();
  } finally {
    await removeReport(dir);
  }
});

test('keeps roving tabindex, selection and focus synchronized across three tabs', async ({
  page,
}) => {
  const run = await twoRunHistory();

  try {
    await page.setViewportSize({ width: 1280, height: 400 });
    await page.goto(reportUrl(run.second.output));
    const reportTab = page.locator('#view-report');
    const analysisTab = page.locator('#view-analysis');
    const trendsTab = page.locator('#view-trends');
    const reportView = page.locator('#report-view');
    const analysisView = page.locator('#analysis-view');
    const trendsView = page.locator('#trends-view');

    await expect(page.getByRole('tab')).toHaveCount(3);
    await expect(reportTab).toHaveAttribute('aria-selected', 'true');
    await expect(reportTab).toHaveAttribute('tabindex', '0');
    await expect(analysisTab).toHaveAttribute('aria-selected', 'false');
    await expect(analysisTab).toHaveAttribute('tabindex', '-1');
    await expect(trendsTab).toHaveAttribute('aria-selected', 'false');
    await expect(trendsTab).toHaveAttribute('tabindex', '-1');

    const expectActive = async (
      active: typeof reportTab,
      panel: typeof reportView,
    ): Promise<void> => {
      await expect(active).toBeFocused();
      await expect(active).toHaveAttribute('aria-selected', 'true');
      await expect(active).toHaveAttribute('tabindex', '0');
      for (const tab of [reportTab, analysisTab, trendsTab]) {
        if (tab !== active) {
          await expect(tab).toHaveAttribute('aria-selected', 'false');
          await expect(tab).toHaveAttribute('tabindex', '-1');
        }
      }
      await expect(panel).toBeVisible();
      for (const view of [reportView, analysisView, trendsView]) {
        if (view !== panel) await expect(view).toBeHidden();
      }
      expect(await page.evaluate(() => window.scrollY)).toBe(0);
    };
    const scrollDown = async (): Promise<void> => {
      await page.evaluate(() => window.scrollTo(0, 200));
      await expect
        .poll(
          () => page.evaluate(() => window.scrollY),
          'page scrolled before tab switch',
        )
        .toBeGreaterThan(0);
    };

    await reportTab.focus();
    await scrollDown();
    await page.keyboard.press('ArrowRight');
    await expectActive(analysisTab, analysisView);
    await scrollDown();
    await page.keyboard.press('ArrowRight');
    await expectActive(trendsTab, trendsView);
    await scrollDown();
    await page.keyboard.press('ArrowRight');
    await expectActive(reportTab, reportView);
    await scrollDown();
    await page.keyboard.press('ArrowLeft');
    await expectActive(trendsTab, trendsView);
    await scrollDown();
    await page.keyboard.press('Home');
    await expectActive(reportTab, reportView);
    await scrollDown();
    await page.keyboard.press('End');
    await expectActive(trendsTab, trendsView);

    await scrollDown();
    await page.keyboard.press('End');
    await expectActive(trendsTab, trendsView);
    await scrollDown();
    await analysisTab.click();
    await expectActive(analysisTab, analysisView);
  } finally {
    await removeTwoRun(run);
  }
});
