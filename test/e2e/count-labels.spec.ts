import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  removeReport,
  reportUrl,
  writeInput,
  writeReport,
  type ReportFile,
} from './helpers.js';

const mixedInput = JSON.stringify([
  {
    uri: 'features/count-mixed.feature',
    name: 'Mixed count feature',
    tags: [],
    elements: [
      {
        keyword: 'Scenario',
        type: 'scenario',
        name: 'Failing count scenario',
        line: 3,
        tags: [],
        steps: [
          {
            keyword: 'Given ',
            name: 'a failing step',
            result: {
              status: 'failed',
              duration: 1,
              error_message: 'expected failure',
            },
          },
        ],
      },
      {
        keyword: 'Scenario',
        type: 'scenario',
        name: 'Skipped count scenario',
        line: 8,
        tags: [],
        steps: [
          {
            keyword: 'Given ',
            name: 'a skipped step',
            result: { status: 'skipped', duration: 0 },
          },
        ],
      },
    ],
  },
]);

const passedInput = JSON.stringify([
  {
    uri: 'features/count-passed.feature',
    name: 'Passing count feature',
    tags: [],
    elements: [
      {
        keyword: 'Scenario',
        type: 'scenario',
        name: 'Passing count scenario',
        line: 3,
        tags: [],
        steps: [
          {
            keyword: 'Given ',
            name: 'a passing step',
            result: { status: 'passed', duration: 1 },
          },
        ],
      },
    ],
  },
]);

let englishReport: ReportFile | undefined;
let germanReport: ReportFile | undefined;
let inputDirs: string[] = [];

test.beforeAll(async () => {
  const mixed = await writeInput(
    'count-mixed.json',
    mixedInput,
    'tolkira-count-labels-input-',
  );
  const passed = await writeInput(
    'count-passed.json',
    passedInput,
    'tolkira-count-labels-input-',
  );
  inputDirs = [mixed.dir, passed.dir];
  englishReport = await writeReport(
    [mixed.file, passed.file],
    'Count labels',
    'tolkira-count-labels-en-',
  );
  germanReport = await writeReport(
    [mixed.file, passed.file],
    'Anzahl-Labels',
    'tolkira-count-labels-de-',
    'de',
  );
});

test.afterAll(async () => {
  for (const file of [englishReport, germanReport]) {
    if (file) await removeReport(file.dir);
  }
  for (const dir of inputDirs) await removeReport(dir);
});

function report(file: ReportFile | undefined): ReportFile {
  if (!file) throw new Error('report was not written');
  return file;
}

interface PairRect {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

interface PairMeasure {
  found: boolean;
  text: string;
  numberRects: PairRect[];
  labelRects: PairRect[];
  overflowWrap: string;
  container: {
    left: number;
    right: number;
    scrollWidth: number;
    clientWidth: number;
  };
  parent: { left: number; right: number } | null;
}

function measurePair(
  locator: Locator,
  count: string,
  label: string,
): Promise<PairMeasure> {
  return locator.evaluate(
    (element, args) => {
      const container = element as HTMLElement;
      const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
      const nodes: Text[] = [];
      let text = '';
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const textNode = node as Text;
        const value = textNode.nodeValue ?? '';
        if (!value) continue;
        nodes.push(textNode);
        text += value;
      }
      const containerRect = container.getBoundingClientRect();
      const parentRect = container.parentElement?.getBoundingClientRect();
      const base = {
        text,
        overflowWrap: getComputedStyle(container).overflowWrap,
        container: {
          left: containerRect.left,
          right: containerRect.right,
          scrollWidth: container.scrollWidth,
          clientWidth: container.clientWidth,
        },
        parent: parentRect
          ? { left: parentRect.left, right: parentRect.right }
          : null,
      };
      const pair = `${args.count}\u00a0${args.label}`;
      const index = text.indexOf(pair);
      if (index < 0) {
        return { ...base, found: false, numberRects: [], labelRects: [] };
      }
      const locate = (offset: number, edge: 'start' | 'end') => {
        let remaining = offset;
        for (const node of nodes) {
          const length = node.nodeValue?.length ?? 0;
          if (remaining < length) return { node, offset: remaining };
          if (edge === 'end' && remaining === length) {
            return { node, offset: length };
          }
          remaining -= length;
        }
        throw new Error('count pair offset outside container text');
      };
      const rangeRects = (start: number, end: number): PairRect[] => {
        const from = locate(start, 'start');
        const to = locate(end, 'end');
        const range = document.createRange();
        range.setStart(from.node, from.offset);
        range.setEnd(to.node, to.offset);
        return Array.from(range.getClientRects())
          .filter((rect) => rect.width > 0 || rect.height > 0)
          .map((rect) => ({
            left: rect.left,
            right: rect.right,
            top: rect.top,
            bottom: rect.bottom,
          }));
      };
      return {
        ...base,
        found: true,
        numberRects: rangeRects(index, index + args.count.length),
        labelRects: rangeRects(
          index + args.count.length + 1,
          index + pair.length,
        ),
      };
    },
    { count, label },
  );
}

function expectCountPair(measure: PairMeasure, name: string): void {
  expect(measure.found, `${name} uses a non-breaking count label`).toBe(true);
  expect(measure.overflowWrap, `${name} overflow-wrap`).toBe('anywhere');
  expect(measure.numberRects, `${name} number rect`).toHaveLength(1);
  expect(measure.labelRects.length, `${name} label rects`).toBeGreaterThan(0);
  const number = measure.numberRects[0];
  const first = measure.labelRects[0];
  if (!number || !first) throw new Error(`${name} has no text rects`);
  const overlap =
    Math.min(number.bottom, first.bottom) - Math.max(number.top, first.top);
  expect(overlap, `${name} number shares label first line`).toBeGreaterThan(0);
  expect(number.right, `${name} number before label`).toBeLessThanOrEqual(
    first.left + 1,
  );
  expect(
    measure.container.scrollWidth - measure.container.clientWidth,
    `${name} container overflow`,
  ).toBeLessThanOrEqual(1);
  for (const rect of measure.labelRects) {
    expect(rect.left, `${name} label left`).toBeGreaterThanOrEqual(
      measure.container.left - 0.5,
    );
    expect(rect.right, `${name} label right`).toBeLessThanOrEqual(
      measure.container.right + 0.5,
    );
  }
  if (measure.parent) {
    expect(
      measure.container.left,
      `${name} container left`,
    ).toBeGreaterThanOrEqual(measure.parent.left - 0.5);
    expect(
      measure.container.right,
      `${name} container right`,
    ).toBeLessThanOrEqual(measure.parent.right + 0.5);
  }
}

function pageOverflow(page: Page): Promise<number> {
  return page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
}

async function revealSourcesAt320(page: Page): Promise<void> {
  // The source strip is hidden by design below 560 px; reveal it locally to
  // measure its count container under the 320 px / 200 % text layout.
  await page.addStyleTag({
    content:
      '@media (max-width: 560px) { .sources { display: block !important; } }',
  });
}

test('keeps English count pairs on one line at 320px with 200% text', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto(reportUrl(report(englishReport).output));
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '32px';
  });

  const check = async (locator: Locator, name: string): Promise<void> => {
    await expect(locator, name).toBeVisible();
    for (const label of ['failed', 'skipped']) {
      expectCountPair(
        await measurePair(locator, '1', label),
        `${name} 1 ${label}`,
      );
    }
  };

  await check(page.locator('#report-view .counts'), 'report count pill');

  const mixedFeature = page
    .locator('details.feature')
    .filter({ hasText: 'Mixed count feature' });
  await check(mixedFeature.locator('.featureCounts'), 'feature row');

  const triage = page.locator('[data-triage]');
  await triage.locator(':scope > summary').click();
  await expect(triage).toHaveJSProperty('open', true);
  await check(triage.locator('.triageCounts').first(), 'triage row');

  await revealSourcesAt320(page);
  const source = page.locator('[data-sources] .sourceItem').first();
  await check(source.locator('.sourceCounts'), 'source card');

  expect(await pageOverflow(page), 'report overflow').toBeLessThanOrEqual(1);

  await page.getByRole('tab', { name: 'Details' }).click();
  await check(page.locator('#analysis-view .counts'), 'details count pill');
  expect(await pageOverflow(page), 'details overflow').toBeLessThanOrEqual(1);
});

test('wraps German long failed count labels inside every count container at 320px with 200% text', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto(reportUrl(report(germanReport).output));
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '32px';
  });

  const check = async (locator: Locator, name: string): Promise<void> => {
    await expect(locator, name).toBeVisible();
    expectCountPair(await measurePair(locator, '1', 'fehlgeschlagen'), name);
  };

  await check(page.locator('#report-view .counts'), 'report count pill');

  const mixedFeature = page
    .locator('details.feature')
    .filter({ hasText: 'Mixed count feature' });
  await check(mixedFeature.locator('.featureCounts'), 'feature row');

  const triage = page.locator('[data-triage]');
  await triage.locator(':scope > summary').click();
  await expect(triage).toHaveJSProperty('open', true);
  await check(triage.locator('.triageCounts').first(), 'triage row');

  await revealSourcesAt320(page);
  const source = page.locator('[data-sources] .sourceItem').first();
  await check(source.locator('.sourceCounts'), 'source card');

  expect(await pageOverflow(page), 'report overflow').toBeLessThanOrEqual(1);

  await page.getByRole('tab', { name: 'Details' }).click();
  await check(page.locator('#analysis-view .counts'), 'details count pill');
  expect(await pageOverflow(page), 'details overflow').toBeLessThanOrEqual(1);
});
