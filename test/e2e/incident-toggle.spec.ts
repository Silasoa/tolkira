import { expect, test } from '@playwright/test';
import { rm } from 'node:fs/promises';
import {
  readPdf,
  readClipboard,
  removeReport,
  reportUrl,
  stubClipboard,
  type ReportFile,
} from './helpers.js';
import { LOG_BODY } from '../helpers/render-incident-fixtures.js';
import {
  detailRegion,
  documentOverflow,
  evidenceRun,
  filterRun,
  GERMAN_TOGGLE_COLLAPSE,
  GERMAN_TOGGLE_EXPAND,
  germanRun,
  HEADING,
  incidentToggle,
  luminance,
  mainRun,
  report,
  TOGGLE_COLLAPSE,
  TOGGLE_EXPAND,
  writeIncident,
} from './incident-helpers.js';

let main: { report: ReportFile; inputDir: string } | undefined;
let german: { report: ReportFile; inputDir: string } | undefined;
let staticReport: { report: ReportFile; inputDir: string } | undefined;
let filtered: { report: ReportFile; inputDir: string } | undefined;
let evidence: { report: ReportFile; inputDir: string } | undefined;

test.beforeAll(async () => {
  main = await writeIncident(mainRun());
  german = await writeIncident(germanRun(), {
    title: 'Vorfall',
    locale: 'de',
  });
  staticReport = await writeIncident(mainRun(), {
    title: 'Static incident',
    extraArgs: ['--static'],
  });
  filtered = await writeIncident(filterRun(), { title: 'Filter incident' });
  evidence = await writeIncident(evidenceRun(), {
    title: 'Evidence incident',
  });
});

test.afterAll(async () => {
  for (const file of [main, german, staticReport, filtered, evidence]) {
    if (!file) continue;
    await removeReport(file.report.dir);
    await rm(file.inputDir, { recursive: true, force: true });
  }
});

test('opens expanded and toggles the incident details by click, Enter and Space with focus retained', async ({
  page,
}) => {
  await page.goto(reportUrl(report(main).output));
  const panel = page.locator('#incident');
  const toggle = incidentToggle(page);
  await expect(toggle).toHaveCount(1);
  await expect(toggle).toBeVisible();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(toggle).toContainText(TOGGLE_COLLAPSE);
  await expect(toggle).toHaveAccessibleName(/Hide details/);
  const detail = await detailRegion(page, toggle);
  await expect(detail).toBeVisible();
  await expect(panel.locator('[data-copy-failure]')).toBeVisible();
  await expect(panel).toContainText('Expected 200 but got 500');
  const expandedBox = await panel.boundingBox();
  expect(expandedBox?.height ?? 0).toBeGreaterThan(0);

  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(toggle).toContainText(TOGGLE_EXPAND);
  await expect(toggle).not.toContainText(TOGGLE_COLLAPSE);
  await expect(toggle).toHaveAccessibleName(/Show details/);
  await expect(detail).toBeHidden();
  await expect(toggle).toBeFocused();
  await expect(
    panel.getByRole('heading', { name: HEADING, level: 2 }),
  ).toBeVisible();
  await expect(
    panel.getByText('Run failed', { exact: true }).first(),
  ).toBeVisible();
  await expect(
    panel.getByText('pays an invoice', { exact: true }).first(),
  ).toBeVisible();
  const collapsedBox = await panel.boundingBox();
  expect(collapsedBox?.height ?? 0).toBeGreaterThan(0);
  expect(collapsedBox?.height ?? 0).toBeLessThan(expandedBox?.height ?? 0);
  expect(
    await detail.evaluate((element) => {
      const button = element.querySelector<HTMLElement>('[data-copy-failure]');
      if (!button) return false;
      button.focus();
      return document.activeElement === button;
    }),
    'hidden detail controls are not focusable',
  ).toBe(false);

  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(toggle).toContainText(TOGGLE_COLLAPSE);
  await expect(toggle).toHaveAccessibleName(/Hide details/);
  await expect(detail).toBeVisible();
  await expect(toggle).toBeFocused();

  await toggle.press('Enter');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(toggle).toContainText(TOGGLE_EXPAND);
  await expect(detail).toBeHidden();
  await expect(toggle).toBeFocused();

  await toggle.press('Space');
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(toggle).toContainText(TOGGLE_COLLAPSE);
  await expect(detail).toBeVisible();
  await expect(toggle).toBeFocused();

  await toggle.press('Space');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(toggle).toContainText(TOGGLE_EXPAND);
  await expect(detail).toBeHidden();
  await expect(toggle).toBeFocused();

  await toggle.press('Enter');
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(toggle).toContainText(TOGGLE_COLLAPSE);
  await expect(detail).toBeVisible();
  await expect(toggle).toBeFocused();
});

test('localizes the incident toggle in German with accessible names in both states', async ({
  page,
}) => {
  await page.goto(reportUrl(report(german).output));
  const panel = page.locator('#incident');
  const toggle = incidentToggle(page);
  await expect(toggle).toBeVisible();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(toggle).toContainText(GERMAN_TOGGLE_COLLAPSE);
  await expect(toggle).toHaveAccessibleName(/Details ausblenden/);
  const detail = await detailRegion(page, toggle);
  await expect(detail).toBeVisible();
  await expect(panel).not.toContainText(TOGGLE_COLLAPSE);
  await expect(panel).not.toContainText(TOGGLE_EXPAND);

  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(toggle).toContainText(GERMAN_TOGGLE_EXPAND);
  await expect(toggle).not.toContainText(GERMAN_TOGGLE_COLLAPSE);
  await expect(toggle).toHaveAccessibleName(/Details einblenden/);
  await expect(detail).toBeHidden();
  await expect(toggle).toBeFocused();
  await expect(panel).not.toContainText(TOGGLE_COLLAPSE);
  await expect(panel).not.toContainText(TOGGLE_EXPAND);

  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(toggle).toContainText(GERMAN_TOGGLE_COLLAPSE);
  await expect(toggle).toHaveAccessibleName(/Details ausblenden/);
  await expect(detail).toBeVisible();
});

test('keeps static and no-JavaScript incident panels expanded with no visible toggle', async ({
  page,
  browser,
}) => {
  await page.goto(reportUrl(report(staticReport).output));
  const staticPanel = page.locator('#incident');
  await expect(staticPanel).toBeVisible();
  await expect(staticPanel.locator('[aria-expanded]')).toHaveCount(0);
  await expect(staticPanel.locator('[aria-controls]')).toHaveCount(0);
  await expect(staticPanel).not.toContainText(TOGGLE_COLLAPSE);
  await expect(staticPanel).not.toContainText(TOGGLE_EXPAND);
  await expect(staticPanel).toContainText('Expected 200 but got 500');
  await expect(staticPanel).toContainText('server.log');
  await expect(
    staticPanel.getByText('the payment fails').first(),
  ).toBeVisible();
  await expect(page.locator('script')).toHaveCount(0);

  const context = await browser.newContext({ javaScriptEnabled: false });
  try {
    const noJs = await context.newPage();
    await noJs.goto(reportUrl(report(main).output));
    const panel = noJs.locator('#incident');
    const toggle = incidentToggle(noJs);
    await expect(panel).toBeVisible();
    await expect(panel.locator('[aria-expanded]')).toHaveCount(1);
    await expect(toggle).toBeHidden();
    const detail = await detailRegion(noJs, toggle);
    await expect(detail).toBeVisible();
    await expect(panel.getByText('the payment fails').first()).toBeVisible();
    await expect(panel).toContainText('Expected 200 but got 500');
    await expect(panel).toContainText('server.log');
  } finally {
    await context.close();
  }
});

test('shows expanded incident detail in print and PDF while collapsed on screen and restores the screen state', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'page.pdf is Chromium-only');
  await page.setViewportSize({ width: 794, height: 1200 });
  await page.goto(reportUrl(report(main).output));
  await expect(page.locator('#tolkira-live')).toHaveText('');
  const panel = page.locator('#incident');
  const toggle = incidentToggle(page);
  await expect(toggle).toBeVisible();
  const detail = await detailRegion(page, toggle);
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(detail).toBeHidden();

  await page.evaluate(() => {
    window.dispatchEvent(new Event('beforeprint'));
  });
  await page.emulateMedia({ media: 'print' });
  await expect(detail).toBeVisible();
  await expect(detail.locator('.error').first()).toBeVisible();
  await expect(detail.locator('.error').first()).toContainText(
    'at checkout.ts:42',
  );
  await expect(toggle).toBeHidden();
  await expect(panel.locator('button[aria-expanded]:visible')).toHaveCount(0);

  const pdf = await page.pdf({
    format: 'A4',
    printBackground: true,
    preferCSSPageSize: true,
  });
  const text = readPdf(pdf).text.replaceAll(/\s+/g, '');
  expect(text).toContain('Whathappened');
  expect(text).toContain('atcheckout.ts:42');
  expect(text).not.toContain('Showdetails');
  expect(text).not.toContain('Hidedetails');
  expect(text).not.toContain('scenariosvisible');

  await page.evaluate(() => {
    window.dispatchEvent(new Event('afterprint'));
  });
  await page.emulateMedia({ media: 'screen' });
  await expect(toggle).toBeVisible();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(toggle).toContainText(TOGGLE_EXPAND);
  await expect(detail).toBeHidden();
  await expect(panel).toBeVisible();
});

test('expands a visible collapsed panel from the hash, row link, triage link and same-hash click', async ({
  page,
}) => {
  const output = report(main).output;
  await page.goto(reportUrl(output));
  const panel = page.locator('#incident');
  const rowLink = page.locator('#scenario-1-1 a[href="#incident"]');
  let toggle = incidentToggle(page);
  await expect(toggle).toBeVisible();
  let detail = await detailRegion(page, toggle);

  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(detail).toBeHidden();
  await rowLink.click();
  await expect(page).toHaveURL(/#incident$/);
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(detail).toBeVisible();
  await expect(panel).toBeFocused();

  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(detail).toBeHidden();
  expect(new URL(page.url()).hash).toBe('#incident');
  await rowLink.click();
  await expect(page).toHaveURL(/#incident$/);
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(detail).toBeVisible();

  await page.goto(reportUrl(output));
  toggle = incidentToggle(page);
  await expect(toggle).toBeVisible();
  detail = await detailRegion(page, toggle);
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await page.evaluate(() => {
    location.hash = '#scenario-1-2';
  });
  await expect(page).toHaveURL(/#scenario-1-2$/);
  await page.evaluate(() => {
    location.hash = '#incident';
  });
  await expect(page).toHaveURL(/#incident$/);
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(detail).toBeVisible();
  await expect(panel).toBeFocused();

  await page.goto(reportUrl(output));
  toggle = incidentToggle(page);
  await expect(toggle).toBeVisible();
  detail = await detailRegion(page, toggle);
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  const triageLink = page.locator('.triageScenario[href="#incident"]');
  await expect(triageLink).toBeVisible();
  await triageLink.click();
  await expect(page).toHaveURL(/#incident$/);
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(detail).toBeVisible();
  await expect(panel).toBeFocused();
});

test('keeps S24 filter hiding authoritative and preserves collapsed state in memory', async ({
  page,
}) => {
  await page.goto(reportUrl(report(filtered).output));
  const panel = page.locator('#incident');
  const toggle = incidentToggle(page);
  await expect(toggle).toBeVisible();
  const detail = await detailRegion(page, toggle);
  const incidentRow = page.locator('#scenario-1-1');
  const otherRow = page.locator('#scenario-1-2');
  const search = page.getByRole('searchbox', { name: 'Search scenarios' });
  const live = page.locator('#tolkira-live');
  const empty = page.locator('#empty-results');
  const liveBefore = await live.textContent();
  expect(liveBefore).toBe('');

  await expect(panel).toBeVisible();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(detail).toBeHidden();
  await expect(incidentRow).toBeVisible();
  await expect(otherRow).toBeVisible();
  expect(await live.textContent()).toBe(liveBefore);
  await expect(empty).toBeHidden();
  await expect(search).toHaveValue('');

  await search.fill('checkout receipt');
  await expect(incidentRow).toBeHidden();
  await expect(panel).toBeHidden();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(toggle).toContainText(TOGGLE_EXPAND);
  await expect(live).toHaveText('1 of 2 scenarios visible');
  await expect(empty).toBeHidden();

  await page.evaluate(() => {
    location.hash = '#incident';
  });
  await expect(page).toHaveURL(/#incident$/);
  await expect(panel).toBeHidden();
  expect(
    await page.evaluate(
      () => document.activeElement?.closest('#incident') !== null,
    ),
  ).toBe(false);
  await page
    .locator('#scenario-1-1 a[href="#incident"]')
    .evaluate((link) => (link as HTMLElement).click());
  await expect(panel).toBeHidden();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');

  await search.fill('');
  await expect(incidentRow).toBeVisible();
  await expect(panel).toBeVisible();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(toggle).toContainText(TOGGLE_EXPAND);
  await expect(detail).toBeHidden();

  await page.locator('#scenario-1-1 a[href="#incident"]').click();
  await expect(page).toHaveURL(/#incident$/);
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(detail).toBeVisible();

  await search.fill('checkout receipt');
  await expect(panel).toBeHidden();
  await search.fill('');
  await expect(panel).toBeVisible();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(detail).toBeVisible();
});

test('starts expanded after reload and deep links and keeps toggle state only in memory', async ({
  page,
}) => {
  const output = report(main).output;
  await page.goto(reportUrl(output));
  const panel = page.locator('#incident');
  const toggle = incidentToggle(page);
  await expect(toggle).toBeVisible();
  const detail = await detailRegion(page, toggle);
  const storageLengths = () =>
    page.evaluate(() => {
      let local = 0;
      let session = 0;
      try {
        local = localStorage.length;
      } catch {}
      try {
        session = sessionStorage.length;
      } catch {}
      return [local, session];
    });

  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  expect(new URL(page.url()).search).toBe('');
  expect(new URL(page.url()).hash).toBe('');
  expect(await storageLengths()).toEqual([0, 0]);

  await page.reload();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(toggle).toContainText(TOGGLE_COLLAPSE);
  await expect(detail).toBeVisible();
  await expect(panel).toBeVisible();

  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await page.goto(reportUrl(output, '#incident'));
  await expect(page).toHaveURL(/#incident$/);
  const url = new URL(page.url());
  expect(url.search).toBe('');
  expect(url.hash).toBe('#incident');
  await expect(panel).toBeVisible();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(toggle).toContainText(TOGGLE_COLLAPSE);
  await expect(detail).toBeVisible();
  await expect(panel).toBeFocused();
  expect(await storageLengths()).toEqual([0, 0]);
});

test('leaves incident panel state, aria and label unchanged under Expand all and Collapse all scenarios', async ({
  page,
}) => {
  await page.goto(reportUrl(report(main).output));
  const panel = page.locator('#incident');
  const toggle = incidentToggle(page);
  await expect(toggle).toBeVisible();
  const detail = await detailRegion(page, toggle);
  const second = page.locator('details.scenario#scenario-1-2');
  const collapseAll = page.getByRole('button', {
    name: 'Collapse all scenarios',
  });
  const expandAll = page.getByRole('button', {
    name: 'Expand all scenarios',
  });

  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(detail).toBeVisible();
  await expect(second).toHaveJSProperty('open', true);
  await collapseAll.click();
  await expect(second).toHaveJSProperty('open', false);
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(toggle).toContainText(TOGGLE_COLLAPSE);
  await expect(detail).toBeVisible();
  await expandAll.click();
  await expect(second).toHaveJSProperty('open', true);
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(toggle).toContainText(TOGGLE_COLLAPSE);
  await expect(detail).toBeVisible();

  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(toggle).toContainText(TOGGLE_EXPAND);
  await expect(detail).toBeHidden();
  await collapseAll.click();
  await expect(second).toHaveJSProperty('open', false);
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(toggle).toContainText(TOGGLE_EXPAND);
  await expect(detail).toBeHidden();
  await expandAll.click();
  await expect(second).toHaveJSProperty('open', true);
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(toggle).toContainText(TOGGLE_EXPAND);
  await expect(detail).toBeHidden();
  await expect(panel).toBeVisible();
});

test('keeps the incident toggle keyboard operable with visible focus at 320 px, 200 % text and dark mode', async ({
  page,
  browserName,
}) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.setViewportSize({ width: 320, height: 700 });
  for (const fixture of [
    {
      file: main,
      collapse: TOGGLE_COLLAPSE,
      expand: TOGGLE_EXPAND,
      badge: 'Run failed',
    },
    {
      file: german,
      collapse: GERMAN_TOGGLE_COLLAPSE,
      expand: GERMAN_TOGGLE_EXPAND,
      badge: 'Lauf fehlgeschlagen',
    },
  ] as const) {
    await page.goto(reportUrl(report(fixture.file).output));
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '32px';
    });
    const panel = page.locator('#incident');
    const toggle = incidentToggle(page);
    await expect(toggle).toBeVisible();
    await expect(toggle).toContainText(fixture.collapse);
    const detail = await detailRegion(page, toggle);
    await expect(detail).toBeVisible();
    expect(
      await documentOverflow(page),
      'expanded overflow',
    ).toBeLessThanOrEqual(1);
    const expandedBox = await panel.boundingBox();
    expect(expandedBox?.height ?? 0).toBeGreaterThan(0);

    // macOS WebKit follows Safari's default: plain Tab skips buttons and only
    // visits form controls and summaries; Option-Tab (Alt+Tab) traverses all.
    const tabKey =
      browserName === 'webkit' && process.platform === 'darwin'
        ? 'Alt+Tab'
        : 'Tab';
    let reached = false;
    for (let index = 0; index < 80 && !reached; index += 1) {
      await page.keyboard.press(tabKey);
      reached = await toggle.evaluate(
        (element) => document.activeElement === element,
      );
    }
    expect(reached, 'toggle reachable by Tab').toBe(true);
    const focus = await toggle.evaluate((element) => {
      const style = getComputedStyle(element);
      return {
        style: style.outlineStyle,
        width: Number(style.outlineWidth.replace('px', '')),
      };
    });
    expect(focus.style, 'focus outline style').not.toBe('none');
    expect(focus.width, 'focus outline width').toBeGreaterThan(0);
    const expandedToggleBox = await toggle.boundingBox();
    expect(expandedToggleBox?.width ?? 0).toBeGreaterThan(0);
    expect(expandedToggleBox?.height ?? 0).toBeGreaterThan(0);
    expect(
      (expandedToggleBox?.x ?? -1) >= -1 &&
        (expandedToggleBox?.x ?? 9999) + (expandedToggleBox?.width ?? 0) <= 321,
      'expanded toggle inside 320 px viewport',
    ).toBe(true);

    await page.keyboard.press('Enter');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(toggle).toContainText(fixture.expand);
    await expect(toggle).toHaveAccessibleName(
      new RegExp(fixture.expand.replace(' ', '\\s+')),
    );
    await expect(detail).toBeHidden();
    await expect(toggle).toBeFocused();
    await expect(
      panel.getByText(fixture.badge, { exact: true }).first(),
    ).toBeVisible();
    expect(
      await documentOverflow(page),
      'collapsed overflow',
    ).toBeLessThanOrEqual(1);
    const collapsedBox = await panel.boundingBox();
    expect(collapsedBox?.height ?? 0).toBeGreaterThan(0);
    expect(collapsedBox?.height ?? 0).toBeLessThan(expandedBox?.height ?? 0);
    const collapsedToggleBox = await toggle.boundingBox();
    expect(
      (collapsedToggleBox?.x ?? -1) >= -1 &&
        (collapsedToggleBox?.x ?? 9999) + (collapsedToggleBox?.width ?? 0) <=
          321,
      'collapsed toggle inside 320 px viewport',
    ).toBe(true);
    const background = await luminance(page, '#incident', 'backgroundColor');
    const text = await luminance(page, '#incident', 'color');
    const lighter = Math.max(background, text);
    const darker = Math.min(background, text);
    expect(
      (lighter + 0.05) / (darker + 0.05),
      'dark panel text contrast after collapse',
    ).toBeGreaterThanOrEqual(4.5);

    await page.keyboard.press('Space');
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(toggle).toContainText(fixture.collapse);
    await expect(toggle).toHaveAccessibleName(
      new RegExp(fixture.collapse.replace(' ', '\\s+')),
    );
    await expect(detail).toBeVisible();
    await expect(toggle).toBeFocused();
    expect(
      await documentOverflow(page),
      'restored overflow',
    ).toBeLessThanOrEqual(1);
    const restoredBox = await panel.boundingBox();
    expect(restoredBox?.height ?? 0).toBeGreaterThan(collapsedBox?.height ?? 0);
  }
});

test('keeps incident clipboard copy and lightbox working after toggling details', async ({
  page,
}) => {
  await stubClipboard(page);
  await page.goto(reportUrl(report(evidence).output));
  const panel = page.locator('#incident');
  const toggle = incidentToggle(page);
  await expect(toggle).toBeVisible();
  const detail = await detailRegion(page, toggle);

  await toggle.click();
  await expect(detail).toBeHidden();
  await toggle.click();
  await expect(detail).toBeVisible();

  const copy = detail.locator('[data-copy-failure]');
  await expect(copy).toBeVisible();
  await copy.click();
  await expect(copy).toHaveText('Copied');
  const failure = await readClipboard(page);
  expect(failure).toContain('Feature: Evidence');
  expect(failure).toContain('Scenario: shows evidence');
  expect(failure).toContain('Expected 200 but got 500');

  const log = detail.locator('[data-copy-log]');
  await expect(log).toBeVisible();
  await log.click();
  await expect(log).toHaveText('Copied');
  expect(await readClipboard(page)).toBe(LOG_BODY);

  const shot = detail.locator('.shotButton').first();
  await expect(shot).toBeVisible();
  await shot.click();
  const lightbox = page.locator('#tolkira-lightbox');
  await expect(lightbox).toBeVisible();
  await page.locator('[data-lightbox-close]').click();
  await expect(lightbox).toBeHidden();
  await expect(shot).toBeFocused();
  await expect(panel).toBeVisible();
});
