import { expect, test, type Page } from '@playwright/test';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { summarizeReport } from '../../src/index.js';
import { legacyFixture, messagesFixture } from '../helpers/fixtures.js';
import {
  removeReport,
  reportUrl,
  writeReport,
  type ReportFile,
} from './helpers.js';

const fixture = legacyFixture('slowest-s14.json');
const minimalFixture = legacyFixture('minimal.json');
const tagFixture = legacyFixture('tag-expressions.json');
const emptyFixture = messagesFixture('empty-all-unexecuted.ndjson');
const skippedFixture = messagesFixture('skipped-only.ndjson');

let top: ReportFile | undefined;
let full: ReportFile | undefined;
let german: ReportFile | undefined;
let germanOne: ReportFile | undefined;
let germanSingle: ReportFile | undefined;
let staticReport: ReportFile | undefined;
let plain: ReportFile | undefined;
let baselineReport: ReportFile | undefined;
let staticBaselineReport: ReportFile | undefined;
let baselineDir: string | undefined;
let empty: ReportFile | undefined;
let skipped: ReportFile | undefined;
let tagged: ReportFile | undefined;

function report(file: ReportFile | undefined): ReportFile {
  if (!file) throw new Error('report was not written');
  return file;
}

function slowestList(page: Page, label = 'Slowest scenarios') {
  return page.locator(`ol[aria-label="${label}"], ul[aria-label="${label}"]`);
}

function panelSection(page: Page, label = 'Slowest scenarios') {
  return slowestList(page, label).locator('xpath=ancestor::section[1]');
}

function pageOverflow(page: Page): Promise<number> {
  return page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
}

function collapse(value: string): string {
  return value.replaceAll(/\s+/g, ' ').trim();
}

async function slowestFeatureStyle(page: Page) {
  return slowestList(page)
    .locator('li a.triageFeature')
    .first()
    .evaluate((anchor) => {
      const spans = anchor.querySelectorAll(':scope > span');
      const label = spans[1];
      const feature = spans[2];
      if (!label || !feature) throw new Error('slowest row spans missing');
      const labelComputed = getComputedStyle(label);
      const featureComputed = getComputedStyle(feature);
      const px = (value: string): number => Number(value.replace(/px$/u, ''));
      return {
        labelColor: labelComputed.color,
        featureColor: featureComputed.color,
        labelSize: px(labelComputed.fontSize),
        featureSize: px(featureComputed.fontSize),
        featureClass: feature.className,
      };
    });
}

test.beforeAll(async () => {
  top = await writeReport(
    [fixture],
    'Slowest top',
    'tolkira-slowest-top-',
    '',
    ['--slowest', '3'],
  );
  full = await writeReport(
    [fixture],
    'Slowest full',
    'tolkira-slowest-full-',
    '',
    ['--slowest', '50'],
  );
  german = await writeReport(
    [fixture],
    'Langsamste',
    'tolkira-slowest-de-',
    'de',
    ['--slowest', '3'],
  );
  germanOne = await writeReport(
    [fixture],
    'Eins',
    'tolkira-slowest-de-one-',
    'de',
    ['--slowest', '1'],
  );
  germanSingle = await writeReport(
    [minimalFixture],
    'Eins',
    'tolkira-slowest-de-single-',
    'de',
    ['--slowest', '5'],
  );
  staticReport = await writeReport(
    [fixture],
    'Slowest static',
    'tolkira-slowest-static-',
    '',
    ['--slowest', '3', '--static'],
  );
  plain = await writeReport(
    [fixture],
    'Slowest default',
    'tolkira-slowest-plain-',
  );
  baselineDir = await mkdtemp(path.join(tmpdir(), 'tolkira-slowest-base-'));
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
  empty = await writeReport(
    [emptyFixture],
    'Slowest empty',
    'tolkira-slowest-empty-',
    '',
    ['--slowest', '5'],
  );
  skipped = await writeReport(
    [skippedFixture],
    'Slowest skipped',
    'tolkira-slowest-skipped-',
    '',
    ['--slowest', '5'],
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
    full,
    german,
    germanOne,
    germanSingle,
    staticReport,
    plain,
    baselineReport,
    staticBaselineReport,
    empty,
    skipped,
    tagged,
  ]) {
    if (file) await removeReport(file.dir);
  }
  if (baselineDir) await rm(baselineDir, { recursive: true, force: true });
});

test('shows the top three slowest rows with rank, label, status, duration, source and anchors', async ({
  page,
}) => {
  await page.goto(reportUrl(report(top).output));

  const list = slowestList(page);
  await expect(
    page.getByRole('heading', { name: 'Slowest scenarios', exact: true }),
  ).toBeVisible();
  await expect(list).toBeVisible();
  await expect(
    page.getByText('Top 3 by scenario duration.', { exact: true }),
  ).toBeVisible();
  await expect(list.locator('li')).toHaveCount(3);

  const rows = (await list.locator('li').allTextContents()).map((text) =>
    collapse(text),
  );
  expect(rows).toHaveLength(3);
  expect(rows[0]).toMatch(/^#?\s*1(?:[.)])?\s/);
  expect(rows[1]).toMatch(/^#?\s*2(?:[.)])?\s/);
  expect(rows[2]).toMatch(/^#?\s*3(?:[.)])?\s/);
  expect(rows[0]).toContain('zulu tie');
  expect(rows[0]).toContain('Alpha');
  expect(rows[0]).toContain('Failed');
  expect(rows[0]).toContain('50 ms');
  expect(rows[0]).toContain('features/alpha.feature:8');
  expect(rows[1]).toContain('alpha tie');
  expect(rows[1]).toContain('Beta');
  expect(rows[1]).toContain('Passed');
  expect(rows[1]).toContain('features/beta.feature:3');
  expect(rows[2]).toContain('charlie forty');
  expect(rows[2]).toContain('40 ms');
  expect(rows[2]).toContain('features/beta.feature:4');

  const links = list.locator('li a[href^="#scenario-"]');
  await expect(links).toHaveCount(3);
  const hrefs = await links.evaluateAll((elements) =>
    elements.map((element) => element.getAttribute('href') ?? ''),
  );
  expect(hrefs.every((href) => /^#scenario-\d+-\d+$/.test(href))).toBe(true);
  for (const href of hrefs) {
    const target = page.locator(href);
    await expect(target).toHaveCount(1);
    await expect(target).toHaveAttribute('data-scenario', '');
  }
  await expect(page.locator(hrefs[0] ?? '#missing')).toBeVisible();
});

test('renders all eligible rows, shown-row note count and escaped hostile text', async ({
  page,
}) => {
  await page.goto(reportUrl(report(full).output));

  const list = slowestList(page);
  await expect(list).toBeVisible();
  await expect(
    page.getByText('Top 8 by scenario duration.', { exact: true }),
  ).toBeVisible();
  await expect(list.locator('li')).toHaveCount(8);
  const text = collapse((await list.textContent()) ?? '');
  expect(text).not.toContain('skipped slow');
  expect(text).not.toContain('unexecuted row');
  expect(text).toContain('Hostile <script>alert(1)</script>');
  expect(text).toContain('scenario "><img src=x onerror=alert(1)>');
  expect(text).toContain('features/hostile.feature:3');
  expect(text).not.toContain('\u202e');
  await expect(list.locator('script, img')).toHaveCount(0);
});

test('localizes German labels and stays readable at 320 px and 200% text without overflow', async ({
  page,
}) => {
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(reportUrl(report(top).output));
    await expect(slowestList(page), `${width}px panel`).toBeVisible();
    expect(await pageOverflow(page), `${width}px overflow`).toBeLessThanOrEqual(
      1,
    );
  }

  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto(reportUrl(report(german).output));
  await expect(page.locator('html')).toHaveAttribute('lang', 'de');
  const list = slowestList(page, 'Langsamste Szenarien');
  await expect(
    page.getByRole('heading', { name: 'Langsamste Szenarien', exact: true }),
  ).toBeVisible();
  await expect(list).toBeVisible();
  await expect(
    page.getByText('Die 3 langsamsten nach Szenariodauer.', { exact: true }),
  ).toBeVisible();
  await expect(list.locator('li')).toHaveCount(3);
  const text = collapse((await list.textContent()) ?? '');
  expect(text).toContain('Fehlgeschlagen');
  expect(text).toContain('Bestanden');
  expect(text).toContain('zulu tie');
  expect(text).toContain('alpha tie');
  expect(text).not.toContain('Slowest scenarios');

  await page.evaluate(() => {
    document.documentElement.style.fontSize = '32px';
  });
  expect(
    await pageOverflow(page),
    '320px at 200% text overflow',
  ).toBeLessThanOrEqual(1);
  const sectionBox = await panelSection(
    page,
    'Langsamste Szenarien',
  ).boundingBox();
  expect(sectionBox, 'panel section box').not.toBeNull();
  expect(sectionBox!.x, 'panel section left').toBeGreaterThanOrEqual(-0.5);
  expect(
    sectionBox!.x + sectionBox!.width,
    'panel section right',
  ).toBeLessThanOrEqual(321);
  const listOverflow = await list.evaluate(
    (element) => element.scrollWidth - element.clientWidth,
  );
  expect(listOverflow, 'panel list overflow').toBeLessThanOrEqual(1);
  await expect(list.locator('li').first()).toBeVisible();

  const panel = panelSection(page, 'Langsamste Szenarien');
  const panelFit = await panel.evaluate((section) => {
    const sectionRect = section.getBoundingClientRect();
    const style = getComputedStyle(section);
    const contentLeft =
      sectionRect.left +
      Number(style.borderLeftWidth.slice(0, -2)) +
      Number(style.paddingLeft.slice(0, -2));
    const contentRight =
      sectionRect.right -
      Number(style.borderRightWidth.slice(0, -2)) -
      Number(style.paddingRight.slice(0, -2));
    const items = [
      ...section.querySelectorAll(
        'h2, .triageLead, .triageList, .triageList li, .triageFeature, .triageStatus',
      ),
    ]
      .filter((element) => getComputedStyle(element).display !== 'none')
      .map((element) => {
        const rect = element.getBoundingClientRect();
        return {
          tag: element.tagName.toLowerCase(),
          className: element.className,
          left: rect.left,
          right: rect.right,
          overflow:
            getComputedStyle(element).display === 'inline'
              ? 0
              : element.scrollWidth - element.clientWidth,
        };
      });
    return {
      overflow: section.scrollWidth - section.clientWidth,
      contentLeft,
      contentRight,
      items,
    };
  });
  expect(panelFit.overflow, 'panel section overflow').toBeLessThanOrEqual(1);
  expect(panelFit.items.length, 'panel measured items').toBeGreaterThan(0);
  for (const item of panelFit.items) {
    const label = `panel ${item.tag}.${item.className}`;
    expect(item.overflow, `${label} overflow`).toBeLessThanOrEqual(1);
    expect(item.left, `${label} left`).toBeGreaterThanOrEqual(
      panelFit.contentLeft - 0.5,
    );
    expect(item.right, `${label} right`).toBeLessThanOrEqual(
      panelFit.contentRight + 0.5,
    );
  }

  const triage = page.locator('[data-triage]');
  await expect(triage).toBeVisible();
  await page.locator('[data-triage] > summary').click();
  await expect(triage).toHaveJSProperty('open', true);
  await expect(triage).toContainText('Fehlgeschlagen');
  const triageFit = await triage.evaluate((details) => {
    const summary = details.querySelector<HTMLElement>(':scope > summary');
    const triagePanel = details.querySelector<HTMLElement>('.triage');
    if (!summary || !triagePanel) {
      throw new Error('triage summary or panel missing');
    }
    const bounds = (element: HTMLElement) => {
      const rect = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      return {
        left:
          rect.left +
          Number(style.borderLeftWidth.slice(0, -2)) +
          Number(style.paddingLeft.slice(0, -2)),
        right:
          rect.right -
          Number(style.borderRightWidth.slice(0, -2)) -
          Number(style.paddingRight.slice(0, -2)),
      };
    };
    const measure = (root: HTMLElement, selector: string) =>
      [...root.querySelectorAll(selector)]
        .filter((element) => getComputedStyle(element).display !== 'none')
        .map((element) => {
          const rect = element.getBoundingClientRect();
          return {
            selector,
            tag: element.tagName.toLowerCase(),
            left: rect.left,
            right: rect.right,
            overflow:
              getComputedStyle(element).display === 'inline'
                ? 0
                : element.scrollWidth - element.clientWidth,
          };
        });
    const summaryBounds = bounds(summary);
    const panelBounds = bounds(triagePanel);
    return {
      summaryOverflow: summary.scrollWidth - summary.clientWidth,
      summaryBounds,
      summaryItems: measure(summary, '.triageTitle, .triageSummaryLead'),
      panelOverflow: triagePanel.scrollWidth - triagePanel.clientWidth,
      panelBounds,
      panelItems: measure(
        triagePanel,
        'h2, .triageLead, .triageList, .triageItem, .triageFeature, .triageStatus, .triageCounts, .triageScenarios, .triageScenarios a',
      ),
    };
  });
  expect(
    triageFit.summaryOverflow,
    'triage summary overflow',
  ).toBeLessThanOrEqual(1);
  expect(triageFit.panelOverflow, 'triage panel overflow').toBeLessThanOrEqual(
    1,
  );
  for (const item of triageFit.summaryItems) {
    const label = `triage summary ${item.tag}.${item.selector}`;
    expect(item.overflow, `${label} overflow`).toBeLessThanOrEqual(1);
    expect(item.left, `${label} left`).toBeGreaterThanOrEqual(
      triageFit.summaryBounds.left - 0.5,
    );
    expect(item.right, `${label} right`).toBeLessThanOrEqual(
      triageFit.summaryBounds.right + 0.5,
    );
  }
  expect(triageFit.panelItems.length, 'triage measured items').toBeGreaterThan(
    0,
  );
  for (const item of triageFit.panelItems) {
    const label = `triage ${item.tag}.${item.selector}`;
    expect(item.overflow, `${label} overflow`).toBeLessThanOrEqual(1);
    expect(item.left, `${label} left`).toBeGreaterThanOrEqual(
      triageFit.panelBounds.left - 0.5,
    );
    expect(item.right, `${label} right`).toBeLessThanOrEqual(
      triageFit.panelBounds.right + 0.5,
    );
  }
});

test('pluralizes the German slowest note for one shown row at 1440 px and 320 px with 200% text', async ({
  page,
}) => {
  const singularText = 'Das 1 langsamste Szenario nach Szenariodauer.';
  const noOverflow = () =>
    page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth + 1,
    );

  for (const { file, label } of [
    { file: report(germanOne), label: '--slowest 1 cap' },
    { file: report(germanSingle), label: 'one executed scenario' },
  ]) {
    for (const width of [1440, 320]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(reportUrl(file.output));
      await expect(page.locator('html')).toHaveAttribute('lang', 'de');
      const section = panelSection(page, 'Langsamste Szenarien');
      await expect(section).toBeVisible();
      await expect(
        section.getByText(singularText, { exact: true }),
      ).toBeVisible();
      await expect(section).not.toContainText('Die 1 langsamsten');
      await expect(
        slowestList(page, 'Langsamste Szenarien').locator('li'),
      ).toHaveCount(1);
      expect(await noOverflow(), `${label} ${width}px overflow`).toBe(true);
    }

    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto(reportUrl(file.output));
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '32px';
    });
    const zoomSection = panelSection(page, 'Langsamste Szenarien');
    await expect(
      zoomSection.getByText(singularText, { exact: true }),
    ).toBeVisible();
    expect(await noOverflow(), `${label} 320px 200% text overflow`).toBe(true);
  }

  await page.setViewportSize({ width: 1440, height: 800 });
  await page.goto(reportUrl(report(german).output));
  const germanSection = panelSection(page, 'Langsamste Szenarien');
  await expect(
    germanSection.getByText('Die 3 langsamsten nach Szenariodauer.', {
      exact: true,
    }),
  ).toBeVisible();
  await expect(germanSection).not.toContainText('Das 3 langsamste');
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

test('emits no slowest section when --slowest is omitted', async ({ page }) => {
  const section = page.locator('section', {
    has: page.locator('#slowest-heading'),
  });
  for (const file of [report(plain), report(empty), report(skipped)]) {
    await page.goto(reportUrl(file.output));
    await expect(section).toHaveCount(0);
    await expect(page.locator('#slowest-heading')).toHaveCount(0);
  }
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

test('keeps the panel readable in print media', async ({ page }) => {
  await page.setViewportSize({ width: 794, height: 1200 });
  await page.emulateMedia({ media: 'print' });
  await page.goto(reportUrl(report(full).output));

  await expect(
    page.getByRole('heading', { name: 'Slowest scenarios', exact: true }),
  ).toBeVisible();
  const list = slowestList(page);
  await expect(list).toBeVisible();
  await expect(list.locator('li')).toHaveCount(8);
  await expect(list.locator('li').last()).toBeVisible();
  await expect(
    page.getByText('Top 8 by scenario duration.', { exact: true }),
  ).toBeVisible();
  await expect(list.locator('li a[href^="#scenario-"]').first()).toBeVisible();
  expect(await pageOverflow(page), 'print overflow').toBeLessThanOrEqual(1);
  const box = await panelSection(page).boundingBox();
  expect(box, 'print panel box').not.toBeNull();
  expect(box!.x, 'print panel left').toBeGreaterThanOrEqual(-0.5);
  expect(box!.x + box!.width, 'print panel right').toBeLessThanOrEqual(795);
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

test('omits the panel without the flag or eligible executed scenarios', async ({
  page,
}) => {
  for (const file of [report(plain), report(empty), report(skipped)]) {
    await page.goto(reportUrl(file.output));
    await expect(
      page.getByRole('heading', { name: 'Slowest scenarios' }),
    ).toHaveCount(0);
    await expect(slowestList(page)).toHaveCount(0);
    await expect(slowestList(page, 'Langsamste Szenarien')).toHaveCount(0);
  }
});
