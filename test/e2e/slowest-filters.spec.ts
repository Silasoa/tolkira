import { expect, test } from '@playwright/test';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { summarizeReport } from '../../src/index.js';
import { legacyFixture } from '../helpers/fixtures.js';
import {
  removeReport,
  reportUrl,
  writeReport,
  type ReportFile,
} from './helpers.js';
import {
  pageOverflow,
  panelSection,
  report,
  slowestFeatureStyle,
  slowestList,
} from './slowest-helpers.js';

const fixture = legacyFixture('slowest-s14.json');
const tagFixture = legacyFixture('tag-expressions.json');

let top: ReportFile | undefined;
let staticReport: ReportFile | undefined;
let baselineReport: ReportFile | undefined;
let staticBaselineReport: ReportFile | undefined;
let tagged: ReportFile | undefined;
const cleanupDirs: string[] = [];

test.beforeAll(async () => {
  top = await writeReport(
    [fixture],
    'Slowest top',
    'tolkira-slowest-top-',
    '',
    ['--slowest', '3'],
  );
  staticReport = await writeReport(
    [fixture],
    'Slowest static',
    'tolkira-slowest-static-',
    '',
    ['--slowest', '3', '--static'],
  );
  const baselineDir = await mkdtemp(
    path.join(tmpdir(), 'tolkira-slowest-base-'),
  );
  cleanupDirs.push(baselineDir);
  const baselineFile = path.join(baselineDir, 'baseline.json');
  await writeFile(
    baselineFile,
    `${JSON.stringify(await summarizeReport(fixture), null, 2)}\n`,
    'utf8',
  );
  baselineReport = await writeReport(
    [fixture],
    'Slowest baseline',
    'tolkira-slowest-baseline-',
    '',
    ['--slowest', '3', '--baseline', baselineFile],
  );
  staticBaselineReport = await writeReport(
    [fixture],
    'Slowest static baseline',
    'tolkira-slowest-static-baseline-',
    '',
    ['--slowest', '3', '--baseline', baselineFile, '--static'],
  );
  tagged = await writeReport(
    [tagFixture],
    'Slowest tagged',
    'tolkira-slowest-tagged-',
    '',
    ['--slowest', '3'],
  );
});

test.afterAll(async () => {
  for (const file of [
    top,
    staticReport,
    baselineReport,
    staticBaselineReport,
    tagged,
  ]) {
    if (file) await removeReport(file.dir);
  }
  for (const dir of cleanupDirs) {
    await rm(dir, { recursive: true, force: true });
  }
});

test.describe('slowest panel under shared filters', () => {
  test('hides the slowest panel under shared filters and restores it when cleared', async ({
    page,
  }) => {
    const output = report(tagged).output;
    const panel = panelSection(page);
    const search = page.locator('input[data-search]');
    const tag = page.locator('select[data-tag-filter]');
    const passedChip = page.locator(
      'button.filter[data-filter-status="passed"]',
    );
    const preset = page.locator('button[data-filter-preset="failed"]');
    const triage = page.locator('[data-triage]');
    const live = page.locator('#tolkira-live');

    await page.goto(reportUrl(output));
    await expect(panel).toBeVisible();
    await expect(triage).toBeVisible();

    await search.fill('alpha');
    await expect(panel).toBeHidden();
    await expect(triage).toBeHidden();
    await expect(live).toHaveText('2 of 4 scenarios visible');
    await search.fill('');
    await expect(panel).toBeVisible();
    await expect(triage).toBeVisible();

    await search.fill('no-such-match');
    await expect(panel).toBeHidden();
    await expect(page.locator('#empty-results')).toBeVisible();
    await search.fill('');
    await expect(panel).toBeVisible();

    await passedChip.click();
    await expect(panel).toBeHidden();
    await expect(triage).toBeHidden();
    await passedChip.click();
    await expect(panel).toBeVisible();

    await preset.click();
    await expect(panel).toBeHidden();
    await preset.click();
    await expect(panel).toBeVisible();

    await tag.selectOption('@a');
    await expect(panel).toBeHidden();
    await tag.selectOption('');
    await expect(panel).toBeVisible();

    await search.fill('alpha');
    await tag.selectOption('@b');
    await expect(panel).toBeHidden();
    await search.fill('');
    await tag.selectOption('');
    await expect(panel).toBeVisible();

    await page.goto(reportUrl(output, '?query=alpha'));
    await expect(panel).toBeHidden();
    await search.fill('');
    await expect(panel).toBeVisible();

    await page.goto(reportUrl(output, '?tag=%40a'));
    await expect(panel).toBeHidden();
    await tag.selectOption('');
    await expect(panel).toBeVisible();

    await page.goto(reportUrl(output, '?hide=passed'));
    await expect(panel).toBeHidden();
    await passedChip.click();
    await expect(panel).toBeVisible();

    await page.goto(reportUrl(output, '?hide=passed&hide=unexecuted'));
    await expect(panel).toBeHidden();
    await expect(preset).toHaveAttribute('aria-pressed', 'true');
    await preset.click();
    await expect(panel).toBeVisible();
  });

  test('hides and restores the slowest panel at 320 px and 200 % text without overflow', async ({
    page,
  }) => {
    const output = report(tagged).output;
    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto(reportUrl(output));
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '32px';
    });
    const panel = panelSection(page);
    const search = page.locator('input[data-search]');

    await expect(panel).toBeVisible();
    expect(await pageOverflow(page)).toBeLessThanOrEqual(1);
    await search.fill('alpha');
    await expect(panel).toBeHidden();
    expect(await pageOverflow(page)).toBeLessThanOrEqual(1);
    await search.fill('');
    await expect(panel).toBeVisible();
    expect(await pageOverflow(page)).toBeLessThanOrEqual(1);
  });

  test('hides the slowest panel under non-all change filters and restores on All without shared filters', async ({
    page,
  }) => {
    const output = report(baselineReport).output;
    const panel = page.locator('section', {
      has: page.locator('#slowest-heading'),
    });
    const search = page.locator('input[data-search]');
    const change = page.locator('select[data-change-filter]');
    const incident = page.locator('#incident');
    const incidentRow = page.locator('[data-scenario]', {
      has: page.locator('a[href="#incident"]'),
    });

    await page.goto(reportUrl(output, '?change=changed'));
    await expect(change).toHaveValue('changed');
    await expect(incidentRow).toHaveAttribute('data-change', 'still-failing');
    await expect(incidentRow).toBeVisible();
    await expect(incident).toBeVisible();
    await expect(panel).toBeHidden();

    await change.selectOption('all');
    await expect(change).toHaveValue('all');
    await expect(panel).toBeVisible();
    await expect
      .poll(() =>
        page.evaluate(() => new URLSearchParams(location.search).get('change')),
      )
      .toBeNull();

    await page.goto(reportUrl(output, '?change=changed&query=alpha'));
    await expect(change).toHaveValue('changed');
    await expect(panel).toBeHidden();
    await search.fill('');
    await expect(panel).toBeHidden();
    await expect(change).toHaveValue('changed');
    await change.selectOption('all');
    await expect(panel).toBeVisible();
    await expect(change).toHaveValue('all');

    await page.goto(reportUrl(output));
    await expect(panel).toBeVisible();
    await change.selectOption('changed');
    await expect(change).toHaveValue('changed');
    await expect(panel).toBeHidden();
    await search.fill('alpha');
    await expect(panel).toBeHidden();
    await search.fill('');
    await expect(panel).toBeHidden();
    await expect(change).toHaveValue('changed');
    await change.selectOption('all');
    await expect(panel).toBeVisible();
    await expect(change).toHaveValue('all');
  });

  test('hides and restores the incident and slowest panels at 320 px, 200 % text and dark mode under ?change=', async ({
    page,
  }) => {
    const output = report(baselineReport).output;
    const panel = panelSection(page);
    const incident = page.locator('#incident');
    const change = page.locator('select[data-change-filter]');
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto(reportUrl(output));
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '32px';
    });
    await expect(panel).toBeVisible();
    await expect(incident).toBeVisible();
    const before = await incident.evaluate((element) => {
      const style = getComputedStyle(element);
      return {
        backgroundColor: style.backgroundColor,
        color: style.color,
        height: element.getBoundingClientRect().height,
      };
    });
    expect(before.height).toBeGreaterThan(0);
    expect(await pageOverflow(page)).toBeLessThanOrEqual(1);

    await page.goto(reportUrl(output, '?change=fixed'));
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '32px';
    });
    await expect(change).toHaveValue('fixed');
    await expect(panel).toBeHidden();
    await expect(incident).toBeHidden();
    await expect(panel).toHaveAttribute('hidden', '');
    await expect(incident).toHaveAttribute('hidden', '');
    expect(await pageOverflow(page)).toBeLessThanOrEqual(1);

    await change.selectOption('all');
    await expect(change).toHaveValue('all');
    await expect(panel).toBeVisible();
    await expect(incident).toBeVisible();
    await expect
      .poll(() =>
        page.evaluate(() => new URLSearchParams(location.search).get('change')),
      )
      .toBeNull();
    const after = await incident.evaluate((element) => {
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
    expect(await pageOverflow(page)).toBeLessThanOrEqual(1);
  });

  test('keeps incident and slowest hidden when Baseline All is chosen while a shared filter is still active', async ({
    page,
  }) => {
    const output = report(baselineReport).output;
    const panel = panelSection(page);
    const incident = page.locator('#incident');
    const change = page.locator('select[data-change-filter]');
    const search = page.locator('input[data-search]');
    const failedChip = page.locator(
      'button.filter[data-filter-status="failed"]',
    );

    await page.goto(reportUrl(output, '?query=nomatch&change=fixed'));
    await expect(change).toHaveValue('fixed');
    await expect(search).toHaveValue('nomatch');
    await expect(panel).toBeHidden();
    await expect(incident).toBeHidden();
    await change.selectOption('all');
    await expect(change).toHaveValue('all');
    await expect
      .poll(() =>
        page.evaluate(() => new URLSearchParams(location.search).get('change')),
      )
      .toBeNull();
    await expect
      .poll(() =>
        page.evaluate(() => new URLSearchParams(location.search).get('query')),
      )
      .toBe('nomatch');
    await expect(panel).toBeHidden();
    await expect(incident).toBeHidden();
    await expect(page.locator('#empty-results')).toBeVisible();
    await search.fill('');
    await expect(panel).toBeVisible();
    await expect(incident).toBeVisible();

    await page.goto(reportUrl(output, '?change=changed'));
    await expect(change).toHaveValue('changed');
    await expect(incident).toBeVisible();
    await failedChip.click();
    await expect(panel).toBeHidden();
    await expect(incident).toBeHidden();
    await change.selectOption('all');
    await expect(change).toHaveValue('all');
    await expect
      .poll(() =>
        page.evaluate(() => new URLSearchParams(location.search).get('change')),
      )
      .toBeNull();
    await expect(panel).toBeHidden();
    await expect(incident).toBeHidden();
    await failedChip.click();
    await expect(panel).toBeVisible();
    await expect(incident).toBeVisible();
  });
});

test('keeps the incident and slowest panels visible and expanded in unfiltered print media', async ({
  page,
}) => {
  await page.setViewportSize({ width: 794, height: 1200 });
  await page.emulateMedia({ media: 'print' });
  await page.goto(reportUrl(report(baselineReport).output));
  const panel = page.locator('section', {
    has: page.locator('#slowest-heading'),
  });
  const incident = page.locator('#incident');

  await expect(panel).toBeVisible();
  await expect(incident).toBeVisible();
  await expect(incident.locator('button[aria-expanded]')).toHaveAttribute(
    'aria-expanded',
    'true',
  );
  await expect(incident.locator('.incidentDetail')).toBeVisible();
});

test('keeps change-filter-hidden incident and slowest panels hidden in print media', async ({
  page,
}) => {
  await page.setViewportSize({ width: 794, height: 1200 });
  await page.goto(reportUrl(report(baselineReport).output, '?change=fixed'));
  const panel = page.locator('section', {
    has: page.locator('#slowest-heading'),
  });
  const incident = page.locator('#incident');
  const change = page.locator('select[data-change-filter]');

  await expect(change).toHaveValue('fixed');
  await expect(panel).toBeHidden();
  await expect(incident).toBeHidden();
  await expect(panel).toHaveAttribute('hidden', '');
  await expect(incident).toHaveAttribute('hidden', '');

  await page.emulateMedia({ media: 'print' });
  await expect(panel).toBeHidden();
  await expect(incident).toBeHidden();
  await expect(panel).toHaveAttribute('hidden', '');
  await expect(incident).toHaveAttribute('hidden', '');

  await page.emulateMedia({ media: 'screen' });
  await change.selectOption('all');
  await page.emulateMedia({ media: 'print' });
  await expect(panel).toBeVisible();
  await expect(incident).toBeVisible();
  await expect(incident.locator('button[aria-expanded]')).toHaveAttribute(
    'aria-expanded',
    'true',
  );
  await expect(incident.locator('.incidentDetail')).toBeVisible();
});

test.describe('slowest panel without scripting', () => {
  test.use({ javaScriptEnabled: false });

  test('shows the panel and links without JS and in the static report', async ({
    page,
  }) => {
    await page.goto(reportUrl(report(top).output));
    const list = slowestList(page);
    await expect(list).toBeVisible();
    await expect(list.locator('li')).toHaveCount(3);
    const links = list.locator('li a[href^="#scenario-"]');
    await expect(links).toHaveCount(3);
    const hrefs = await links.evaluateAll((elements) =>
      elements.map((element) => element.getAttribute('href') ?? ''),
    );
    for (const href of hrefs) await expect(page.locator(href)).toHaveCount(1);

    await page.goto(reportUrl(report(staticReport).output));
    await expect(page.locator('script')).toHaveCount(0);
    const staticList = slowestList(page);
    await expect(staticList).toBeVisible();
    await expect(staticList.locator('li')).toHaveCount(3);
    await expect(staticList.locator('li').first()).toContainText('zulu tie');
    await expect(
      staticList.locator('li a[href^="#scenario-"]').first(),
    ).toBeVisible();

    await page.goto(
      reportUrl(report(top).output, '?query=no-such-scenario&hide=passed'),
    );
    await expect(slowestList(page)).toBeVisible();
    await expect(slowestList(page).locator('li')).toHaveCount(3);

    await page.goto(
      reportUrl(
        report(staticReport).output,
        '?query=no-such-scenario&hide=passed',
      ),
    );
    await expect(page.locator('script')).toHaveCount(0);
    await expect(slowestList(page)).toBeVisible();
    await expect(slowestList(page).locator('li')).toHaveCount(3);
  });

  test('ignores ?change=fixed in static reports and keeps slowest and incident panels visible without JavaScript', async ({
    page,
  }) => {
    const panel = page.locator('section', {
      has: page.locator('#slowest-heading'),
    });
    const incident = page.locator('#incident');

    await page.goto(reportUrl(report(staticReport).output, '?change=fixed'));
    await expect(page.locator('script')).toHaveCount(0);
    await expect(page.locator('select[data-change-filter]')).toHaveCount(0);
    await expect(panel).toBeVisible();
    await expect(incident).toBeVisible();
    await expect(page.locator('[data-scenario][hidden]')).toHaveCount(0);
    await expect(page.locator('[data-scenario]:visible')).toHaveCount(10);

    await page.goto(reportUrl(report(baselineReport).output, '?change=fixed'));
    await expect(page.locator('select[data-change-filter]')).toHaveValue('all');
    await expect(panel).toBeVisible();
    await expect(incident).toBeVisible();
    await expect(page.locator('[data-scenario]')).toHaveCount(10);
    await expect(page.locator('[data-scenario][hidden]')).toHaveCount(0);
  });

  test('ignores ?change=fixed in a static baseline report and keeps all rows and both panels visible', async ({
    page,
  }) => {
    await page.goto(
      reportUrl(report(staticBaselineReport).output, '?change=fixed'),
    );
    await expect(page.locator('script')).toHaveCount(0);
    await expect(page.locator('select[data-change-filter]')).toHaveCount(0);
    await expect(page.locator('#slowest-heading')).toBeVisible();
    await expect(page.locator('#incident')).toBeVisible();
    await expect(page.locator('[data-scenario]')).toHaveCount(10);
    await expect(page.locator('[data-scenario][hidden]')).toHaveCount(0);
  });
});

test('keeps feature names visually distinct from scenario labels with and without baseline, dark, print and 320 px', async ({
  page,
}) => {
  const expectDistinct = async (label: string) => {
    const style = await slowestFeatureStyle(page);
    expect(style.featureClass, label).toContain('triageMore');
    expect(style.featureColor, label).not.toBe(style.labelColor);
    expect(style.featureSize, label).toBeLessThan(style.labelSize);
  };

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(reportUrl(report(top).output));
  await expect(slowestList(page)).toBeVisible();
  expect(await page.locator('style').first().textContent()).not.toContain(
    '.baselineFeature{',
  );
  await expectDistinct('no baseline');

  await page.goto(reportUrl(report(baselineReport).output));
  await expect(slowestList(page)).toBeVisible();
  expect(await page.locator('style').first().textContent()).toContain(
    '.baselineFeature{',
  );
  await expectDistinct('baseline');

  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto(reportUrl(report(top).output));
  await expect(slowestList(page)).toBeVisible();
  await expectDistinct('dark');
  await page.emulateMedia({ colorScheme: 'light' });

  await page.emulateMedia({ media: 'print' });
  await page.goto(reportUrl(report(top).output));
  await expect(slowestList(page)).toBeVisible();
  await expectDistinct('print');
  await page.emulateMedia({ media: 'screen' });

  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto(reportUrl(report(top).output));
  await expect(slowestList(page)).toBeVisible();
  await expectDistinct('320 px');
  expect(await pageOverflow(page), '320px style overflow').toBeLessThanOrEqual(
    1,
  );
});
