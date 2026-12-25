import { expect, test } from '@playwright/test';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { summarizeReport } from '../../src/index.js';
import { legacyFixture } from '../helpers/fixtures.js';
import {
  removeReport,
  reportUrl,
  writeInput,
  writeReport,
  type ReportFile,
} from './helpers.js';
import {
  BASELINE_CURRENT,
  BASELINE_OLD,
  DEEP_RUN,
  expectClearedFilterUrl,
  expectFilterControlsReset,
  expectIncidentFocusedBelowTopbar,
  expectScenarioRevealedAndFocused,
  expectTargetBelowTopbar,
  freshGoto,
  historyCounters,
  installHistoryCounters,
  pageOverflow,
  report,
  scenarioIdByName,
  urlParts,
  withoutIncidentPanel,
} from './ui-audit-s26-helpers.js';

const tagFixture = legacyFixture('tag-expressions.json');

let tagReport: ReportFile | undefined;
let deepReport: ReportFile | undefined;
let baselineReport: ReportFile | undefined;
const cleanupDirs: string[] = [];

test.beforeAll(async () => {
  tagReport = await writeReport(
    [tagFixture],
    'S26 tag state',
    'tolkira-s26-tags-',
  );
  const deepInput = await writeInput(
    'deep.json',
    DEEP_RUN,
    'tolkira-s26-deep-input-',
  );
  cleanupDirs.push(deepInput.dir);
  deepReport = await writeReport(
    [deepInput.file],
    'S26 deep links',
    'tolkira-s26-deep-',
  );
  const oldInput = await writeInput(
    'baseline-old.json',
    BASELINE_OLD,
    'tolkira-s26-baseline-old-',
  );
  const currentInput = await writeInput(
    'baseline-current.json',
    BASELINE_CURRENT,
    'tolkira-s26-baseline-current-',
  );
  cleanupDirs.push(oldInput.dir, currentInput.dir);
  const baselineDir = await mkdtemp(path.join(tmpdir(), 'tolkira-s26-base-'));
  cleanupDirs.push(baselineDir);
  const baselineFile = path.join(baselineDir, 'baseline.json');
  await writeFile(
    baselineFile,
    `${JSON.stringify(await summarizeReport(oldInput.file), null, 2)}\n`,
    'utf8',
  );
  baselineReport = await writeReport(
    [currentInput.file],
    'S26 baseline',
    'tolkira-s26-baseline-',
    '',
    ['--baseline', baselineFile],
  );
});

test.afterAll(async () => {
  for (const file of [tagReport, deepReport, baselineReport]) {
    if (file) await removeReport(file.dir);
  }
  for (const dir of cleanupDirs) {
    await rm(dir, { recursive: true, force: true });
  }
});

test('keeps focus on fresh-load scenario deep-link targets across passed, failed and baseline rows', async ({
  page,
}) => {
  const deepOutput = report(deepReport).output;
  const closedId = await scenarioIdByName(page, deepOutput, 'closed passed');
  const openId = await scenarioIdByName(page, deepOutput, 'open failure');

  await freshGoto(page, reportUrl(deepOutput, `#${closedId}`));
  let target = page.locator(`#${closedId}`);
  await expect(target).toBeVisible();
  await expect(target).toHaveJSProperty('open', true);
  await expect(target.locator('summary').first()).toBeFocused();
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);

  await freshGoto(page, reportUrl(deepOutput, `#${openId}`));
  target = page.locator(`#${openId}`);
  await expect(target).toBeVisible();
  await expect(target).toHaveJSProperty('open', true);
  await expect(target.locator('summary').first()).toBeFocused();

  const baselineOutput = report(baselineReport).output;
  const fixedId = await scenarioIdByName(page, baselineOutput, 'becomes fixed');
  await freshGoto(page, reportUrl(baselineOutput, `#${fixedId}`));
  target = page.locator(`#${fixedId}`);
  await expect(target).toBeVisible();
  await expect(target).toHaveJSProperty('open', true);
  await expect(target.locator('summary').first()).toBeFocused();

  await freshGoto(page, reportUrl(deepOutput, '#incident'));
  await expect(page.locator('#incident')).toBeVisible();
  await expect(page.locator('#incident')).toBeFocused();
  await expect(page.locator('#incident button[aria-expanded]')).toHaveAttribute(
    'aria-expanded',
    'true',
  );
});

test('focuses the incident panel below the topbar for the non-details incident row hash', async ({
  page,
}) => {
  const deepOutput = report(deepReport).output;
  const incidentRowId = 'scenario-1-1';
  const panel = page.locator('#incident');
  const toggle = panel.locator('button[aria-expanded]').first();

  await freshGoto(page, reportUrl(deepOutput, `#${incidentRowId}`));
  const row = page.locator(`#${incidentRowId}`);
  await expect(row).toBeVisible();
  await expect(row).toHaveJSProperty('tagName', 'DIV');
  expect(
    await row.evaluate((element) => element.hasAttribute('data-scenario')),
  ).toBe(true);
  await expect
    .poll(() => page.evaluate(() => document.activeElement?.id ?? ''))
    .toBe('incident');
  await expect(panel).toBeVisible();
  await expect(panel).toHaveJSProperty('hidden', false);
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expectTargetBelowTopbar(page, '#incident', 'incident below topbar');
  expect(new URL(page.url()).hash).toBe(`#${incidentRowId}`);
  expect(await pageOverflow(page), 'desktop overflow').toBeLessThanOrEqual(1);

  await page.setViewportSize({ width: 320, height: 700 });
  await freshGoto(page, reportUrl(deepOutput, `#${incidentRowId}`));
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '32px';
  });
  expect(
    await page.evaluate(
      () => getComputedStyle(document.documentElement).fontSize,
    ),
  ).toBe('32px');
  await page.evaluate((id) => {
    location.hash = '';
    location.hash = `#${id}`;
  }, incidentRowId);
  await expect
    .poll(() => page.evaluate(() => document.activeElement?.id ?? ''))
    .toBe('incident');
  await expect(panel).toBeVisible();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expectTargetBelowTopbar(
    page,
    '#incident',
    'incident below topbar at 320/200%',
  );
  expect(new URL(page.url()).hash).toBe(`#${incidentRowId}`);
  expect(await pageOverflow(page), '320 at 200% overflow').toBeLessThanOrEqual(
    1,
  );
});

test('reveals filter-hidden scenario deep-link targets on fresh load and focuses them', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const deepOutput = report(deepReport).output;
  const openId = await scenarioIdByName(page, deepOutput, 'open failure');
  const closedId = await scenarioIdByName(page, deepOutput, 'closed passed');
  const incidentRowId = await page
    .locator('[data-scenario] a[href="#incident"]')
    .first()
    .evaluate(
      (link) => link.closest('[data-scenario]')?.getAttribute('id') ?? '',
    );
  expect(incidentRowId).not.toBe('');

  await freshGoto(page, reportUrl(deepOutput, `?hide=failed#${openId}`));
  await expectClearedFilterUrl(page, { hash: `#${openId}` });
  await expectScenarioRevealedAndFocused(page, openId);

  await freshGoto(
    page,
    reportUrl(deepOutput, `?query=no-such-match#${closedId}`),
  );
  await expectClearedFilterUrl(page, { hash: `#${closedId}` });
  await expectScenarioRevealedAndFocused(page, closedId);

  const baselineOutput = report(baselineReport).output;
  const staysId = await scenarioIdByName(page, baselineOutput, 'stays passed');
  await freshGoto(page, reportUrl(baselineOutput, `?change=fixed#${staysId}`));
  await expectClearedFilterUrl(page, { hash: `#${staysId}` });
  await expectScenarioRevealedAndFocused(page, staysId);

  await freshGoto(
    page,
    reportUrl(deepOutput, `?query=no-such-match#${incidentRowId}`),
  );
  await expectClearedFilterUrl(page, { hash: `#${incidentRowId}` });
  const incidentRow = page.locator(`#${incidentRowId}`);
  await expect(incidentRow).toBeVisible();
  await expect(incidentRow).toHaveJSProperty('hidden', false);
  await expect(incidentRow).toHaveJSProperty('tagName', 'DIV');
  expect(
    await incidentRow.evaluate((element) =>
      element.hasAttribute('data-scenario'),
    ),
  ).toBe(true);
  await expectIncidentFocusedBelowTopbar(page);
  expect(errors).toEqual([]);
});

test('keeps non-scenario hidden targets such as #incident unfocused and never auto-clears their filters', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const deepOutput = report(deepReport).output;
  const panel = page.locator('#incident');

  await freshGoto(page, reportUrl(deepOutput, '?hide=failed#incident'));
  await expect(panel).toBeHidden();
  await expect(panel).toHaveJSProperty('hidden', true);
  expect(await page.evaluate(() => document.activeElement?.id ?? '')).not.toBe(
    'incident',
  );
  expect(
    await page.evaluate(() => {
      const active = document.activeElement;
      return active instanceof Element && active.closest('#incident') !== null;
    }),
  ).toBe(false);
  await expect(page.locator('#tolkira-live')).toHaveText(
    '15 of 17 scenarios visible',
  );
  let parts = await urlParts(page);
  expect(parts.hide).toEqual(['failed']);
  expect(parts.hash).toBe('#incident');

  const baselineOutput = report(baselineReport).output;
  await freshGoto(page, reportUrl(baselineOutput, '?change=fixed#incident'));
  await expect(panel).toBeHidden();
  await expect(panel).toHaveJSProperty('hidden', true);
  expect(await page.evaluate(() => document.activeElement?.id ?? '')).not.toBe(
    'incident',
  );
  parts = await urlParts(page);
  expect(parts.change).toBe('fixed');
  expect(parts.hash).toBe('#incident');

  await freshGoto(
    page,
    reportUrl(deepOutput, '?query=no-such-match#feature-1'),
  );
  const feature = page.locator('#feature-1');
  await expect(feature).toBeHidden();
  await expect(feature).toHaveJSProperty('hidden', true);
  parts = await urlParts(page);
  expect(parts.query).toBe('no-such-match');
  expect(parts.hash).toBe('#feature-1');
  expect(
    await page.evaluate(() => {
      const active = document.activeElement;
      return (
        active instanceof Element &&
        active.closest('[data-scenario], #feature-1') !== null
      );
    }),
  ).toBe(false);
  expect(errors).toEqual([]);
});

test('clears all four filter parameters and resets controls for a filter-hidden baseline deep link', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const output = report(baselineReport).output;
  const fixedId = await scenarioIdByName(page, output, 'becomes fixed');
  const staysId = await scenarioIdByName(page, output, 'stays passed');

  for (const [url, id] of [
    [
      `?query=no-such-match&hide=passed&tag=@a&change=fixed#${fixedId}`,
      fixedId,
    ],
    [`?query=stays&hide=passed&tag=@a&change=fixed#${staysId}`, staysId],
    [`?tag=@a&change=fixed#${staysId}`, staysId],
  ] as const) {
    await freshGoto(page, reportUrl(output, url));
    await expectClearedFilterUrl(page, { hash: `#${id}` });
    await expectFilterControlsReset(page);
    await expectScenarioRevealedAndFocused(page, id);
    await expect(page.locator('#tolkira-live')).toHaveText(
      '3 of 3 scenarios visible',
    );
  }
  expect(errors).toEqual([]);
});

test('clears a failed-only preset and query filters for a hidden scenario deep link', async ({
  page,
}) => {
  const output = report(tagReport).output;
  const gammaId = await scenarioIdByName(page, output, 'gamma three');
  await freshGoto(
    page,
    reportUrl(
      output,
      `?query=beta&hide=passed&hide=unexecuted&tag=@a#${gammaId}`,
    ),
  );
  await expectClearedFilterUrl(page, { hash: `#${gammaId}` });
  await expectFilterControlsReset(page);
  await expectScenarioRevealedAndFocused(page, gammaId);
  await expect(page.locator('#tolkira-live')).toHaveText(
    '4 of 4 scenarios visible',
  );
});

test('keeps a cleared conflict URL across reload and clears a later hashchange conflict', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const output = report(baselineReport).output;
  const fixedId = await scenarioIdByName(page, output, 'becomes fixed');
  const staysId = await scenarioIdByName(page, output, 'stays passed');

  await freshGoto(
    page,
    reportUrl(
      output,
      `?query=no-such-match&hide=passed&tag=@a&change=fixed&utm_source=ci&HIDE=foo#${fixedId}`,
    ),
  );
  await expectClearedFilterUrl(page, {
    hash: `#${fixedId}`,
    utmSource: 'ci',
    HIDE: 'foo',
  });
  await expectFilterControlsReset(page);
  await expectScenarioRevealedAndFocused(page, fixedId);

  await page.reload();
  await expectClearedFilterUrl(page, {
    hash: `#${fixedId}`,
    utmSource: 'ci',
    HIDE: 'foo',
  });
  await expectScenarioRevealedAndFocused(page, fixedId);

  await page.locator('input[data-search]').fill('no-such-match');
  await page.locator('button.filter[data-filter-status="passed"]').click();
  await page.locator('select[data-tag-filter]').selectOption('@a');
  await page.locator('select[data-change-filter]').selectOption('fixed');
  await expect(page.locator(`#${staysId}`)).toBeHidden();
  await page.evaluate((id) => {
    location.hash = `#${id}`;
  }, staysId);
  await expectClearedFilterUrl(page, {
    hash: `#${staysId}`,
    utmSource: 'ci',
    HIDE: 'foo',
  });
  await expectFilterControlsReset(page);
  await expectScenarioRevealedAndFocused(page, staysId);
  expect(errors).toEqual([]);
});

test('hashchange clears lowercase filters while preserving unrelated and case-variant parameters', async ({
  page,
}) => {
  await installHistoryCounters(page);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const output = report(baselineReport).output;
  const fixedId = await scenarioIdByName(page, output, 'becomes fixed');
  await freshGoto(
    page,
    reportUrl(
      output,
      '?query=nomatch&change=fixed&tag=@a&hide=passed&utm_source=ci&utm_campaign=ci&HIDE=foo&TAG=@other&QUERY=beta',
    ),
  );
  await expect(page.locator('input[data-search]')).toHaveValue('nomatch');
  await expect(page.locator('select[data-change-filter]')).toHaveValue('fixed');
  const before = await historyCounters(page);
  expect(before.push).toBe(0);

  await page.evaluate((id) => {
    location.hash = `#${id}`;
  }, fixedId);
  await expectClearedFilterUrl(page, {
    hash: `#${fixedId}`,
    utmSource: 'ci',
    utmCampaign: 'ci',
    HIDE: 'foo',
    TAG: '@other',
    QUERY: 'beta',
  });
  await expectFilterControlsReset(page);
  await expectScenarioRevealedAndFocused(page, fixedId);
  const after = await historyCounters(page);
  expect(after.push).toBe(0);
  expect(after.replace - before.replace).toBeGreaterThanOrEqual(1);
  expect(after.replace - before.replace).toBeLessThanOrEqual(2);
  expect(errors).toEqual([]);
});

test('clicking a triage scenario link reveals a filter-hidden scenario row and clears filters', async ({
  page,
}) => {
  await installHistoryCounters(page);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const output = report(deepReport).output;
  const openId = await scenarioIdByName(page, output, 'open failure');
  await freshGoto(
    page,
    reportUrl(
      output,
      '?query=nomatch&hide=passed&tag=@a&utm_source=ci&HIDE=foo',
    ),
  );
  await expect(page.locator('input[data-search]')).toHaveValue('nomatch');
  await expect(page.locator(`#${openId}`)).toBeHidden();
  const link = page.locator(`[data-triage] a[href="#${openId}"]`);
  await expect(link).toHaveCount(1);
  const before = await historyCounters(page);
  await link.evaluate((anchor) => {
    if (anchor instanceof HTMLElement) anchor.click();
  });
  await expectClearedFilterUrl(page, {
    hash: `#${openId}`,
    utmSource: 'ci',
    HIDE: 'foo',
  });
  await expectFilterControlsReset(page);
  await expectScenarioRevealedAndFocused(page, openId);
  const after = await historyCounters(page);
  expect(after.push).toBe(before.push);
  expect(after.push).toBe(0);
  expect(errors).toEqual([]);
});

test('browser back to a scenario hash hidden by active filters clears filters and reveals the target', async ({
  page,
}) => {
  await installHistoryCounters(page);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const output = report(baselineReport).output;
  const fixedId = await scenarioIdByName(page, output, 'becomes fixed');
  await freshGoto(
    page,
    reportUrl(output, `?utm_source=ci&HIDE=foo#${fixedId}`),
  );
  const target = page.locator(`#${fixedId}`);
  await expect(target).toBeVisible();
  await expect(target.locator('summary').first()).toBeFocused();

  await page.locator('input[data-search]').fill('no-such-match');
  await page.locator('button.filter[data-filter-status="passed"]').click();
  await page.locator('select[data-tag-filter]').selectOption('@a');
  await page.locator('select[data-change-filter]').selectOption('fixed');
  await expect(target).toBeHidden();
  await expect
    .poll(async () => {
      const parts = await urlParts(page);
      return {
        query: parts.query,
        hide: parts.hide,
        tag: parts.tag,
        change: parts.change,
        hash: parts.hash,
      };
    })
    .toEqual({
      query: 'no-such-match',
      hide: ['passed'],
      tag: '@a',
      change: 'fixed',
      hash: `#${fixedId}`,
    });

  await page.evaluate(() => {
    location.hash = '#feature-list';
  });
  await expect
    .poll(() => page.evaluate(() => location.hash))
    .toBe('#feature-list');
  await expect(target).toBeHidden();

  const historyBefore = await page.evaluate(() => history.length);
  await page.goBack();
  await expectClearedFilterUrl(page, {
    hash: `#${fixedId}`,
    utmSource: 'ci',
    HIDE: 'foo',
  });
  await expectFilterControlsReset(page);
  await expectScenarioRevealedAndFocused(page, fixedId);
  expect(await page.evaluate(() => history.length)).toBe(historyBefore);
  expect((await historyCounters(page)).push).toBe(0);
  expect(errors).toEqual([]);
});

test('keeps active filters when a scenario hash target is already visible', async ({
  page,
}) => {
  const output = report(baselineReport).output;
  const fixedId = await scenarioIdByName(page, output, 'becomes fixed');
  await freshGoto(
    page,
    reportUrl(
      output,
      `?query=becomes&hide=failed&tag=@a&change=fixed#${fixedId}`,
    ),
  );
  const target = page.locator(`#${fixedId}`);
  await expect(target).toBeVisible();
  await expect(target).toHaveJSProperty('hidden', false);
  await expect(target).toHaveJSProperty('open', true);
  await expect(target.locator('summary').first()).toBeFocused();
  await expect(page.locator('input[data-search]')).toHaveValue('becomes');
  await expect(page.locator('select[data-tag-filter]')).toHaveValue('@a');
  await expect(page.locator('select[data-change-filter]')).toHaveValue('fixed');
  await expect(
    page.locator('button.filter[data-filter-status="passed"]'),
  ).toHaveAttribute('aria-pressed', 'true');
  await expect(
    page.locator('button.filter[data-filter-status="failed"]'),
  ).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#tolkira-live')).toHaveText(
    '1 of 3 scenarios visible',
  );
  const parts = await urlParts(page);
  expect(parts.query).toBe('becomes');
  expect(parts.hide).toEqual(['failed']);
  expect(parts.tag).toBe('@a');
  expect(parts.change).toBe('fixed');
  expect(parts.hash).toBe(`#${fixedId}`);
});

test('keeps active filters when a hash targets a visible scenario inside the inactive Report tab', async ({
  page,
}) => {
  await installHistoryCounters(page);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const output = report(baselineReport).output;
  const fixedId = await scenarioIdByName(page, output, 'becomes fixed');
  await freshGoto(
    page,
    reportUrl(output, '?query=becomes&hide=failed&tag=@a&change=fixed'),
  );
  const target = page.locator(`#${fixedId}`);
  await expect(target).toBeVisible();
  await expect(target).toHaveJSProperty('hidden', false);
  await page.getByRole('tab', { name: 'Details' }).click();
  await expect(page.locator('#report-view')).toBeHidden();
  await expect(page.locator('#analysis-view')).toBeVisible();
  const before = await historyCounters(page);
  await page.evaluate((id) => {
    location.hash = `#${id}`;
  }, fixedId);
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        setTimeout(resolve, 50);
      }),
  );
  const parts = await urlParts(page);
  expect(parts.query).toBe('becomes');
  expect(parts.hide).toEqual(['failed']);
  expect(parts.tag).toBe('@a');
  expect(parts.change).toBe('fixed');
  expect(parts.hash).toBe(`#${fixedId}`);
  await expect(page.locator('input[data-search]')).toHaveValue('becomes');
  await expect(page.locator('select[data-tag-filter]')).toHaveValue('@a');
  await expect(page.locator('select[data-change-filter]')).toHaveValue('fixed');
  await expect(
    page.locator('button.filter[data-filter-status="failed"]'),
  ).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#report-view')).toBeHidden();
  await expect(page.locator('#analysis-view')).toBeVisible();
  await expect(target).toHaveJSProperty('hidden', false);
  const after = await historyCounters(page);
  expect(after.push).toBe(before.push);
  expect(after.replace).toBe(before.replace);
  expect(errors).toEqual([]);
});

test('keeps active filters when a hash targets a hidden scenario or incident row inside the inactive Report tab', async ({
  page,
}) => {
  await installHistoryCounters(page);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const output = report(baselineReport).output;
  const hiddenId = await scenarioIdByName(page, output, 'newly failed');
  await freshGoto(
    page,
    reportUrl(output, '?query=becomes&hide=failed&tag=@a&change=fixed'),
  );
  const hiddenTarget = page.locator(`#${hiddenId}`);
  await expect(hiddenTarget).toHaveJSProperty('hidden', true);
  const panel = page.locator('#incident');
  await expect(panel).toHaveJSProperty('hidden', true);
  await page.getByRole('tab', { name: 'Details' }).click();
  await expect(page.locator('#report-view')).toBeHidden();
  const before = await historyCounters(page);
  await page.evaluate((id) => {
    location.hash = `#${id}`;
  }, hiddenId);
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        setTimeout(resolve, 50);
      }),
  );
  let parts = await urlParts(page);
  expect(parts.query).toBe('becomes');
  expect(parts.hide).toEqual(['failed']);
  expect(parts.tag).toBe('@a');
  expect(parts.change).toBe('fixed');
  expect(parts.hash).toBe(`#${hiddenId}`);
  await expect(page.locator('input[data-search]')).toHaveValue('becomes');
  await expect(page.locator('select[data-tag-filter]')).toHaveValue('@a');
  await expect(page.locator('select[data-change-filter]')).toHaveValue('fixed');
  await expect(hiddenTarget).toHaveJSProperty('hidden', true);
  await expect(panel).toHaveJSProperty('hidden', true);
  await expect(page.locator('#report-view')).toBeHidden();
  await expect
    .poll(() => page.evaluate(() => document.activeElement?.id ?? ''))
    .not.toBe('incident');
  let after = await historyCounters(page);
  expect(after.push).toBe(before.push);
  expect(after.replace).toBe(before.replace);

  await freshGoto(
    page,
    reportUrl(output, '?query=newly&hide=passed&tag=@a&change=new-failure'),
  );
  const visibleTarget = page.locator(`#${hiddenId}`);
  await expect(visibleTarget).toBeVisible();
  await expect(visibleTarget).toHaveJSProperty('hidden', false);
  await expect(panel).toBeVisible();
  await page.getByRole('tab', { name: 'Details' }).click();
  await expect(page.locator('#report-view')).toBeHidden();
  const visibleBefore = await historyCounters(page);
  await page.evaluate((id) => {
    location.hash = `#${id}`;
  }, hiddenId);
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        setTimeout(resolve, 50);
      }),
  );
  parts = await urlParts(page);
  expect(parts.query).toBe('newly');
  expect(parts.hide).toEqual(['passed']);
  expect(parts.tag).toBe('@a');
  expect(parts.change).toBe('new-failure');
  expect(parts.hash).toBe(`#${hiddenId}`);
  await expect(page.locator('input[data-search]')).toHaveValue('newly');
  await expect(page.locator('select[data-tag-filter]')).toHaveValue('@a');
  await expect(page.locator('select[data-change-filter]')).toHaveValue(
    'new-failure',
  );
  await expect(page.locator('#report-view')).toBeHidden();
  await expect
    .poll(() => page.evaluate(() => document.activeElement?.id ?? ''))
    .not.toBe('incident');
  after = await historyCounters(page);
  expect(after.push).toBe(visibleBefore.push);
  expect(after.replace).toBe(visibleBefore.replace);
  expect(errors).toEqual([]);
});

test('cancels a pending incident re-scroll when a newer hash navigation reaches another scenario', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const output = report(deepReport).output;
  const targetId = 'scenario-1-3';
  await page.goto(reportUrl(output));
  await page.evaluate((id) => {
    history.replaceState(null, '', '#scenario-1-1');
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    history.replaceState(null, '', `#${id}`);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  }, targetId);
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        setTimeout(resolve, 80);
      }),
  );
  await expect(page.locator(`#${targetId} summary`).first()).toBeFocused();
  const position = await page.evaluate((id) => {
    const bar = document.querySelector('.topbar')?.getBoundingClientRect();
    const target = document.getElementById(id)?.getBoundingClientRect();
    const incident = document
      .getElementById('incident')
      ?.getBoundingClientRect();
    return {
      gap: bar && target ? target.top - bar.bottom : -999,
      incidentTop: incident?.top ?? 0,
    };
  }, targetId);
  expect(position.gap, 'last target below topbar').toBeGreaterThanOrEqual(-1);
  expect(
    position.gap,
    'last target keeps its scroll position',
  ).toBeLessThanOrEqual(48);
  expect(
    position.incidentTop,
    'stale timer did not scroll back to incident',
  ).toBeLessThan(0);
  expect(errors).toEqual([]);
});

test('skips focus and scroll without force-showing when the incident panel is hidden or removed', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const output = report(deepReport).output;
  const rowId = 'scenario-1-1';

  await freshGoto(page, reportUrl(output));
  const panel = page.locator('#incident');
  await expect(panel).toBeVisible();
  await page.evaluate((id) => {
    const incident = document.getElementById('incident');
    if (incident) incident.hidden = true;
    window.scrollTo(0, 0);
    history.replaceState(null, '', `#${id}`);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  }, rowId);
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        setTimeout(resolve, 50);
      }),
  );
  await expect(panel).toHaveJSProperty('hidden', true);
  expect(await page.evaluate(() => document.activeElement?.id ?? '')).not.toBe(
    'incident',
  );
  expect(
    await page.evaluate(() => window.scrollY),
    'hidden panel was not scrolled into view',
  ).toBe(0);

  const noIncidentDir = await mkdtemp(
    path.join(tmpdir(), 'tolkira-s26-no-incident-'),
  );
  try {
    const html = await readFile(output, 'utf8');
    const stripped = withoutIncidentPanel(html);
    expect(stripped).not.toContain('id="incident"');
    const noIncidentOutput = path.join(noIncidentDir, 'report.html');
    await writeFile(noIncidentOutput, stripped, 'utf8');

    await page.addInitScript(() => {
      const calls: string[] = [];
      (window as unknown as { tolkiraSpyCalls: string[] }).tolkiraSpyCalls =
        calls;
      const label = (element: Element): string =>
        `${element.tagName}:${element.id}`;
      const originalFocus = Object.getOwnPropertyDescriptor(
        HTMLElement.prototype,
        'focus',
      )?.value;
      HTMLElement.prototype.focus = function (
        this: HTMLElement,
        options?: FocusOptions,
      ) {
        calls.push(`focus:${label(this)}`);
        Reflect.apply(originalFocus, this, [options]);
      };
      const originalScrollIntoView = Object.getOwnPropertyDescriptor(
        Element.prototype,
        'scrollIntoView',
      )?.value;
      Element.prototype.scrollIntoView = function (
        this: Element,
        arg?: boolean | ScrollIntoViewOptions,
      ) {
        calls.push(`scrollIntoView:${label(this)}`);
        Reflect.apply(originalScrollIntoView, this, [arg]);
      };
    });
    await freshGoto(page, reportUrl(noIncidentOutput, `#${rowId}`));
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          setTimeout(resolve, 80);
        }),
    );

    await expect(page.locator('#incident')).toHaveCount(0);
    const row = page.locator(`[data-scenario][id="${rowId}"]`);
    await expect(row).toBeVisible();
    expect(await row.evaluate((element) => element.tagName)).toBe('DIV');
    const calls = await page.evaluate(
      () =>
        (window as unknown as { tolkiraSpyCalls: string[] }).tolkiraSpyCalls,
    );
    expect(
      calls.filter((call) => call.startsWith('focus:')),
      'no focus call on absent incident or scenario row',
    ).not.toContain(`focus:DIV:${rowId}`);
    expect(
      calls.filter((call) => call.startsWith('focus:')),
      'no section got focus',
    ).not.toContain('focus:SECTION:incident');
    expect(
      calls.filter((call) => call.startsWith('scrollIntoView:')),
      'no JS scrollIntoView on scenario row',
    ).not.toContain(`scrollIntoView:DIV:${rowId}`);
    const activeId = await page.evaluate(
      () => document.activeElement?.id ?? '',
    );
    expect(activeId).not.toBe('incident');
    expect(activeId).not.toBe(rowId);
    const rowFocused = await page.evaluate((id) => {
      const target = document.getElementById(id);
      return target !== null && document.activeElement === target;
    }, rowId);
    expect(rowFocused).toBe(false);
    const parts = await urlParts(page);
    expect(parts).toMatchObject({
      query: null,
      hide: [],
      tag: null,
      change: null,
      hash: `#${rowId}`,
    });
    expect(errors).toEqual([]);
  } finally {
    await rm(noIncidentDir, { recursive: true, force: true });
  }
});
