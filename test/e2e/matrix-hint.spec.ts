import { expect, test, type Page } from '@playwright/test';
import { legacyFixture } from '../helpers/fixtures.js';
import {
  removeReport,
  reportUrl,
  writeReport,
  type ReportFile,
} from './helpers.js';

const fixture = legacyFixture('happy.json');
const locales = [
  {
    language: 'en',
    locale: '',
    hint: 'Only scenarios with results. Scroll for all status columns.',
  },
  {
    language: 'de',
    locale: 'de',
    hint: 'Nur Szenarien mit Ergebnissen. Für alle Statusspalten scrollen.',
  },
] as const;

let englishReport: ReportFile | undefined;
let germanReport: ReportFile | undefined;

test.beforeAll(async () => {
  englishReport = await writeReport(
    [fixture],
    'Matrix hint',
    'tolkira-matrix-hint-en-',
  );
  germanReport = await writeReport(
    [fixture],
    'Matrix-Hinweis',
    'tolkira-matrix-hint-de-',
    'de',
  );
});

test.afterAll(async () => {
  for (const file of [englishReport, germanReport]) {
    if (file) await removeReport(file.dir);
  }
});

function report(file: ReportFile | undefined): ReportFile {
  if (!file) throw new Error('report was not written');
  return file;
}

async function expectWrappedHint(page: Page, hintText: string): Promise<void> {
  const hint = page.locator('#analysis-view .matrixHint');
  await expect(hint).toBeVisible();
  await expect(hint).toHaveText(hintText);
  const metrics = await hint.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    const container = element.parentElement;
    if (!container) throw new Error('matrix hint has no container');
    const containerRect = container.getBoundingClientRect();
    const range = document.createRange();
    range.selectNodeContents(element);
    const rects = Array.from(range.getClientRects()).filter(
      (line) => line.width > 0 || line.height > 0,
    );
    const lines = new Set(rects.map((line) => Math.round(line.top))).size;
    return {
      left: rect.left,
      right: rect.right,
      viewport: window.innerWidth,
      scrollOverflow: element.scrollWidth - element.clientWidth,
      containerOverflow: container.scrollWidth - container.clientWidth,
      containerLeft: containerRect.left,
      containerRight: containerRect.right,
      lines,
      lineRects: rects.map((line) => ({
        left: line.left,
        right: line.right,
      })),
      pageOverflow: document.documentElement.scrollWidth - window.innerWidth,
    };
  });

  expect(metrics.left, 'hint left edge').toBeGreaterThanOrEqual(-0.5);
  expect(metrics.right, 'hint right edge').toBeLessThanOrEqual(
    metrics.viewport + 1,
  );
  expect(metrics.scrollOverflow, 'hint overflow').toBeLessThanOrEqual(1);
  expect(
    metrics.containerOverflow,
    'hint container overflow',
  ).toBeLessThanOrEqual(1);
  expect(metrics.lines, 'hint wraps to multiple lines').toBeGreaterThan(1);
  for (const line of metrics.lineRects) {
    expect(line.left, 'hint line left').toBeGreaterThanOrEqual(
      metrics.containerLeft - 0.5,
    );
    expect(line.right, 'hint line right').toBeLessThanOrEqual(
      metrics.containerRight + 0.5,
    );
  }
  expect(metrics.pageOverflow, 'document overflow').toBeLessThanOrEqual(1);
}

test('keeps the reported-results matrix hint visible and wrapped at 320px with 200% text', async ({
  page,
}) => {
  const errors: string[] = [];
  const requests: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('request', (request) => {
    const requestUrl = request.url();
    if (!requestUrl.startsWith('file:') && !requestUrl.startsWith('data:')) {
      requests.push(requestUrl);
    }
  });

  for (const entry of locales) {
    errors.length = 0;
    requests.length = 0;
    const output = report(
      entry.locale === 'de' ? germanReport : englishReport,
    ).output;
    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto(reportUrl(output));
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '32px';
    });
    await page.getByRole('tab', { name: 'Details' }).click();

    await expectWrappedHint(page, entry.hint);
    expect(errors, `${entry.language} errors`).toEqual([]);
    expect(requests, `${entry.language} requests`).toEqual([]);
  }
});
