import { expect, test, type Page } from '@playwright/test';
import { legacyFixture, messagesFixture } from '../fixtures.js';
import {
  removeReport,
  reportUrl,
  writeReport,
  type ReportFile,
} from './helpers.js';

const fixture = legacyFixture('slowest-s14.json');
const emptyFixture = messagesFixture('empty-all-unexecuted.ndjson');
const skippedFixture = messagesFixture('skipped-only.ndjson');

let top: ReportFile | undefined;
let full: ReportFile | undefined;
let german: ReportFile | undefined;
let staticReport: ReportFile | undefined;
let plain: ReportFile | undefined;
let empty: ReportFile | undefined;
let skipped: ReportFile | undefined;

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
  for (const file of [top, full, german, staticReport, plain, empty, skipped]) {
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
