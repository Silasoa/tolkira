import { expect, test } from '@playwright/test';
import { rm } from 'node:fs/promises';
import {
  removeReport,
  reportUrl,
  writeInput,
  writeReport,
  type ReportFile,
} from './helpers.js';
import {
  CURRENT,
  OLD,
  incidentRow,
  report,
  urlState,
  visibleScenarioNames,
  writeBaseline,
} from './baseline-filter-helpers.js';

let mainReport: ReportFile | undefined;
let sameBaselineReport: ReportFile | undefined;
const cleanup: string[] = [];

test.beforeAll(async () => {
  const old = await writeInput('old.json', OLD, 'tolkira-filter-old-');
  const current = await writeInput(
    'current.json',
    CURRENT,
    'tolkira-filter-current-',
  );
  cleanup.push(old.dir, current.dir);
  const baselineFile = await writeBaseline(old.file, cleanup);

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
    [
      '--baseline',
      await writeBaseline(current.file, cleanup, 'same-baseline.json'),
    ],
  );
});

test.afterAll(async () => {
  for (const file of [mainReport, sameBaselineReport]) {
    if (file) await removeReport(file.dir);
  }
  for (const dir of cleanup) {
    await rm(dir, { recursive: true, force: true });
  }
});

test.describe('baseline change filter', () => {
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
