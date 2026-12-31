import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { legacyFixture, messagesFixture } from '../helpers/fixtures.js';
import {
  readPdf,
  removeReport,
  reportUrl,
  writePdf,
  writeReport,
  type ReportFile,
} from './helpers.js';
import {
  collapse,
  pageOverflow,
  panelSection,
  report,
  slowestList,
} from './slowest-helpers.js';

const fixture = legacyFixture('slowest-s14.json');
const minimalFixture = legacyFixture('minimal.json');
const emptyFixture = messagesFixture('empty-all-unexecuted.ndjson');
const skippedFixture = messagesFixture('skipped-only.ndjson');

let top: ReportFile | undefined;
let full: ReportFile | undefined;
let german: ReportFile | undefined;
let germanOne: ReportFile | undefined;
let germanSingle: ReportFile | undefined;
let plain: ReportFile | undefined;
let empty: ReportFile | undefined;
let skipped: ReportFile | undefined;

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
  plain = await writeReport(
    [fixture],
    'Slowest default',
    'tolkira-slowest-plain-',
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
});

test.afterAll(async () => {
  for (const file of [
    top,
    full,
    german,
    germanOne,
    germanSingle,
    plain,
    empty,
    skipped,
  ]) {
    if (file) await removeReport(file.dir);
  }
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
  const screenBreaks = await list
    .locator('li')
    .evaluateAll((rows) =>
      rows.map((row) => getComputedStyle(row).breakInside),
    );
  expect(screenBreaks).toHaveLength(3);
  expect(screenBreaks.every((value) => value === 'auto')).toBe(true);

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
  const triageBreak = await triage
    .locator('li.triageItem')
    .first()
    .evaluate((row) => getComputedStyle(row).breakInside);
  expect(triageBreak).toBe('auto');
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

test('keeps the panel readable in print media', async ({ page }) => {
  await page.setViewportSize({ width: 794, height: 1200 });
  await page.goto(reportUrl(report(full).output));

  const list = slowestList(page);
  await expect(list).toBeVisible();
  const screenBreaks = await list
    .locator('li')
    .evaluateAll((rows) =>
      rows.map((row) => getComputedStyle(row).breakInside),
    );
  expect(screenBreaks).toHaveLength(8);
  expect(screenBreaks.every((value) => value === 'auto')).toBe(true);
  const triageRow = page.locator('[data-triage] li.triageItem').first();
  await expect(triageRow).toBeVisible();

  await page.emulateMedia({ media: 'print' });

  await expect(
    page.getByRole('heading', { name: 'Slowest scenarios', exact: true }),
  ).toBeVisible();
  await expect(list).toBeVisible();
  await expect(list.locator('li')).toHaveCount(8);
  await expect(list.locator('li').last()).toBeVisible();
  const printBreaks = await list
    .locator('li')
    .evaluateAll((rows) =>
      rows.map((row) => getComputedStyle(row).breakInside),
    );
  expect(printBreaks).toHaveLength(8);
  expect(printBreaks.every((value) => value === 'avoid')).toBe(true);
  await expect(triageRow).toBeVisible();
  expect(
    await triageRow.evaluate((row) => getComputedStyle(row).breakInside),
  ).toBe('auto');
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

test('renders the slowest section in a Chromium PDF', async ({
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'the PDF engine is Chromium');
  const file = await writePdf([fixture], {
    title: 'Slowest PDF',
    prefix: 'tolkira-slowest-pdf-',
    extraArgs: ['--slowest', '3'],
  });
  try {
    const info = readPdf(await readFile(file.pdf));
    const text = info.text.replaceAll(/\s+/g, '');
    expect(text).toContain('Slowestscenarios');
    expect(text).toContain('Top3byscenarioduration.');
    expect(text).toContain('zulutie');
  } finally {
    await removeReport(file.dir);
  }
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
