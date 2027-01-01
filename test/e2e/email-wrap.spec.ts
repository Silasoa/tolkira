import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import {
  removeReport,
  reportUrl,
  writeEmail,
  type EmailFile,
} from './helpers.js';
import { fixturePath, messagesFixture } from '../helpers/fixtures.js';

const germanInput = fixturePath('i18n', 'german-testdata.json');
const screenshotInput = messagesFixture('screenshot.ndjson');
const META_ARGS = [
  '--email-meta',
  '--meta',
  'Branch=main',
  '--meta',
  'Build=42',
];
const WIDE_METRICS =
  "*{font-family:'DejaVu Sans','Courier New',monospace !important}";
const RULE = 'h2{overflow-wrap:anywhere}';
const STYLE_TAIL =
  '@media (forced-colors:active){body{background-color:Canvas}table{background-color:Canvas}}\nh2{overflow-wrap:anywhere}\n</style>';

interface Rect {
  left: number;
  right: number;
  top: number;
  bottom: number;
  width: number;
  height: number;
}

interface WrapMeasurement {
  overflow: number;
  scrollWidth: number;
  innerWidth: number;
  overflowWrap: string;
  h2Wraps: string[];
  wordLines: number;
  wordRects: Rect[];
  heading: Rect;
  card: Rect;
}

function emailFile(file: EmailFile | undefined): EmailFile {
  if (!file) throw new Error('email was not written');
  return file;
}

function ruleCount(html: string): number {
  return (html.match(/h2\{overflow-wrap:anywhere\}/g) ?? []).length;
}

async function doubleComputedFontSizes(page: Page): Promise<void> {
  await page.evaluate(() => {
    const elements = [
      document.body,
      ...document.body.querySelectorAll<HTMLElement>('*'),
    ];
    const sizes = elements.map((element) =>
      Number(getComputedStyle(element).fontSize.replace(/px$/, '')),
    );
    for (const [index, element] of elements.entries()) {
      element.style.fontSize = `${(sizes[index] ?? 0) * 2}px`;
    }
  });
}

async function applyWideMetricsAt200(page: Page): Promise<void> {
  await page.addStyleTag({ content: WIDE_METRICS });
  await doubleComputedFontSizes(page);
}

async function measureHeading(
  page: Page,
  headingText: string,
  word: string,
): Promise<WrapMeasurement> {
  return page.evaluate(
    ({ headingText: targetHeading, word: targetWord }) => {
      const heading = Array.from(document.querySelectorAll('h2')).find(
        (element) => (element.textContent ?? '').includes(targetHeading),
      );
      if (!heading) throw new Error(`missing heading: ${targetHeading}`);
      const card = Array.from(document.querySelectorAll('table')).find(
        (element) => getComputedStyle(element).maxWidth === '600px',
      );
      if (!card) throw new Error('missing email card');
      const rect = (element: Element): Rect => {
        const box = element.getBoundingClientRect();
        return {
          left: box.left,
          right: box.right,
          top: box.top,
          bottom: box.bottom,
          width: box.width,
          height: box.height,
        };
      };
      const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
      let found: { node: Text; index: number } | undefined;
      for (
        let current = walker.nextNode();
        current;
        current = walker.nextNode()
      ) {
        if (current.nodeType !== Node.TEXT_NODE) continue;
        const textNode = current as Text;
        const index = textNode.data.indexOf(targetWord);
        if (index >= 0) {
          found = { node: textNode, index };
          break;
        }
      }
      if (!found) throw new Error(`missing word: ${targetWord}`);
      const range = document.createRange();
      range.setStart(found.node, found.index);
      range.setEnd(found.node, found.index + targetWord.length);
      const wordRects = Array.from(range.getClientRects())
        .filter((box) => box.width > 0 && box.height > 0)
        .map((box) => ({
          left: box.left,
          right: box.right,
          top: box.top,
          bottom: box.bottom,
          width: box.width,
          height: box.height,
        }));
      const tops: number[] = [];
      for (const box of [...wordRects].sort((a, b) => a.top - b.top)) {
        if (
          tops.length === 0 ||
          Math.abs(box.top - (tops[tops.length - 1] ?? 0)) > 1
        ) {
          tops.push(box.top);
        }
      }
      return {
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        overflowWrap: getComputedStyle(heading).overflowWrap,
        h2Wraps: Array.from(document.querySelectorAll('h2')).map(
          (element) => getComputedStyle(element).overflowWrap,
        ),
        wordLines: tops.length,
        wordRects,
        heading: rect(heading),
        card: rect(card),
      };
    },
    { headingText, word },
  );
}

function expectInsideCard(measure: WrapMeasurement, label: string): void {
  expect(measure.heading.left, `${label}: heading left`).toBeGreaterThanOrEqual(
    measure.card.left - 1,
  );
  expect(measure.heading.right, `${label}: heading right`).toBeLessThanOrEqual(
    measure.card.right + 1,
  );
  expect(
    measure.heading.right,
    `${label}: heading viewport right`,
  ).toBeLessThanOrEqual(measure.innerWidth + 1);
  expect(
    measure.heading.left,
    `${label}: heading viewport left`,
  ).toBeGreaterThanOrEqual(-1);
}

async function expectNoExtraResources(
  page: Page,
  requests: string[],
): Promise<void> {
  expect(await page.locator('script').count(), 'scripts').toBe(0);
  expect(await page.locator('img, picture, svg, image').count(), 'images').toBe(
    0,
  );
  expect(await page.locator('a[href], link').count(), 'links').toBe(0);
  expect(
    await page.evaluate(() => performance.getEntriesByType('resource')),
    'subresources',
  ).toEqual([]);
  expect(
    requests.filter((url) => !url.startsWith('file:')),
    'remote requests',
  ).toEqual([]);
}

async function assertDoubled(page: Page, label: string): Promise<void> {
  const heading = page.locator('h1');
  const before = await heading.evaluate((element) =>
    Number(getComputedStyle(element).fontSize.replace(/px$/, '')),
  );
  await applyWideMetricsAt200(page);
  const after = await heading.evaluate((element) =>
    Number(getComputedStyle(element).fontSize.replace(/px$/, '')),
  );
  expect(after, `${label} 200% heading font`).toBeCloseTo(before * 2, 5);
}

test('wraps the German metadata-free failed heading at 320 px and 200% wide text without overflow', async ({
  page,
}, testInfo) => {
  const engine = testInfo.project.name;
  let file: EmailFile | undefined;
  try {
    file = await writeEmail(
      [germanInput],
      'Monatsbericht',
      'tolkira-email-wrap-de-',
      'de',
    );
    const html = await readFile(file.email, 'utf8');
    const requests: string[] = [];
    page.on('request', (request) => requests.push(request.url()));

    await page.setViewportSize({ width: 320, height: 900 });
    await page.goto(reportUrl(file.email));
    await assertDoubled(page, `${engine} metadata-free default`);

    const measure = await measureHeading(
      page,
      'Fehlgeschlagene Szenarien',
      'Fehlgeschlagene',
    );
    const details = JSON.stringify({ engine, ...measure });
    expect(
      measure.overflow,
      `${engine} 320px overflow: ${details}`,
    ).toBeLessThanOrEqual(1);
    expect(
      measure.overflowWrap,
      `${engine} failed h2 overflow-wrap: ${details}`,
    ).toBe('anywhere');
    expect(
      measure.wordLines,
      `${engine} word-internal break: ${details}`,
    ).toBeGreaterThanOrEqual(2);
    expectInsideCard(measure, `${engine} metadata-free default`);

    await expect(page).toHaveTitle('Monatsbericht — Fehlgeschlagen');
    const title = page.locator('h1');
    await expect(title).toHaveText('Monatsbericht — Fehlgeschlagen');
    await expect(title).toBeVisible();
    await expect(
      page.locator('h2', { hasText: 'Fehlgeschlagene Szenarien' }),
    ).toBeVisible();
    const body = page.locator('body');
    await expect(body).toContainText('Fehlgeschlagene Szenarien');
    await expect(body).toContainText('Überweisung ohne Deckung');
    await expect(body).toContainText('Szenarien mit Ergebnissen');
    await expect(body).toContainText(/50\s*%/);
    await expect(body).toContainText('Erfolgsquote');
    await expect(body).toContainText(
      'Es ist kein vollständiger Bericht angehängt.',
    );

    expect(ruleCount(html), `${engine} shared rule count`).toBe(1);
    expect(html, `${engine} style tail`).toContain(STYLE_TAIL);
    await expectNoExtraResources(page, requests);
  } finally {
    if (file) await removeReport(file.dir);
  }
});

test('keeps rendered metadata emails in bounds with one shared rule at 320 px and 200% wide text', async ({
  page,
}, testInfo) => {
  const engine = testInfo.project.name;
  const cases: Array<{
    label: string;
    input: string;
    title: string;
    locale: string;
    prefix: string;
    heading: string;
    word?: string;
    metadataLabel: string;
    failedScenario: string;
    reportNote: string;
    status: string;
  }> = [
    {
      label: 'German metadata',
      input: germanInput,
      title: 'Monatsbericht',
      locale: 'de',
      prefix: 'tolkira-email-wrap-meta-de-',
      heading: 'Fehlgeschlagene Szenarien',
      word: 'Fehlgeschlagene',
      metadataLabel: 'Metadaten',
      failedScenario: 'Überweisung ohne Deckung',
      reportNote: 'Es ist kein vollständiger Bericht angehängt.',
      status: 'Fehlgeschlagen',
    },
    {
      label: 'English metadata',
      input: screenshotInput,
      title: 'Mail run',
      locale: '',
      prefix: 'tolkira-email-wrap-meta-en-',
      heading: 'Failed scenarios',
      metadataLabel: 'Metadata',
      failedScenario: 'Failing scenario',
      reportNote: 'No full report is attached.',
      status: 'Failed',
    },
  ];

  for (const entry of cases) {
    let file: EmailFile | undefined;
    try {
      file = emailFile(
        await writeEmail(
          [entry.input],
          entry.title,
          entry.prefix,
          entry.locale,
          false,
          META_ARGS,
        ),
      );
      const html = await readFile(file.email, 'utf8');
      expect(
        ruleCount(html),
        `${engine} ${entry.label} shared rule count`,
      ).toBe(1);
      expect(html, `${engine} ${entry.label} style tail`).toContain(STYLE_TAIL);
      expect(html, `${engine} ${entry.label} duplicate rule`).not.toContain(
        `${RULE}${RULE}`,
      );

      const requests: string[] = [];
      page.on('request', (request) => requests.push(request.url()));
      await page.setViewportSize({ width: 320, height: 900 });
      await page.goto(reportUrl(file.email));
      await assertDoubled(page, `${engine} ${entry.label}`);

      const measure = await measureHeading(
        page,
        entry.heading,
        entry.word ?? 'Failed',
      );
      const details = JSON.stringify({
        engine,
        label: entry.label,
        ...measure,
      });
      expect(
        measure.overflow,
        `${engine} ${entry.label} overflow: ${details}`,
      ).toBeLessThanOrEqual(1);
      expect(
        measure.overflowWrap,
        `${engine} ${entry.label} failed h2 overflow-wrap: ${details}`,
      ).toBe('anywhere');
      expect(
        measure.h2Wraps.every((value) => value === 'anywhere'),
        `${engine} ${entry.label} all h2 wrap: ${details}`,
      ).toBe(true);
      if (entry.word) {
        expect(
          measure.wordLines,
          `${engine} ${entry.label} word-internal break: ${details}`,
        ).toBeGreaterThanOrEqual(2);
      }
      expectInsideCard(measure, `${engine} ${entry.label}`);

      await expect(page).toHaveTitle(`${entry.title} — ${entry.status}`);
      await expect(page.locator('h1')).toHaveText(
        `${entry.title} — ${entry.status}`,
      );
      await expect(
        page.locator('h2', { hasText: entry.metadataLabel }),
      ).toHaveCount(1);
      const body = page.locator('body');
      await expect(body).toContainText(entry.metadataLabel);
      await expect(body).toContainText('Branch: main');
      await expect(body).toContainText('Build: 42');
      await expect(body).toContainText(entry.failedScenario);
      await expect(body).toContainText(entry.reportNote);
      await expectNoExtraResources(page, requests);
    } finally {
      if (file) await removeReport(file.dir);
    }
  }
});

test('keeps metadata-off and empty-metadata German emails in bounds with one shared rule at 320 px and 200% wide text', async ({
  page,
}, testInfo) => {
  const engine = testInfo.project.name;
  const variants: Array<{
    label: string;
    args: string[];
    forbidden: string[];
  }> = [
    {
      label: 'metadata-off',
      args: ['--meta', 'Branch=main', '--meta', 'Build=42'],
      forbidden: ['>Metadaten</h2>', 'Branch: main', 'Build: 42'],
    },
    {
      label: 'empty metadata',
      args: ['--email-meta', '--meta', 'Empty='],
      forbidden: ['>Metadaten</h2>', 'Empty:'],
    },
  ];

  for (const variant of variants) {
    let file: EmailFile | undefined;
    try {
      file = emailFile(
        await writeEmail(
          [germanInput],
          'Monatsbericht',
          `tolkira-email-wrap-${variant.label.replaceAll(/\W+/g, '-')}-`,
          'de',
          false,
          variant.args,
        ),
      );
      const html = await readFile(file.email, 'utf8');
      for (const forbidden of variant.forbidden) {
        expect(
          html,
          `${engine} ${variant.label} omits ${forbidden}`,
        ).not.toContain(forbidden);
      }
      expect(
        ruleCount(html),
        `${engine} ${variant.label} shared rule count`,
      ).toBe(1);
      expect(html, `${engine} ${variant.label} style tail`).toContain(
        STYLE_TAIL,
      );

      const requests: string[] = [];
      page.on('request', (request) => requests.push(request.url()));
      await page.setViewportSize({ width: 320, height: 900 });
      await page.goto(reportUrl(file.email));
      await assertDoubled(page, `${engine} ${variant.label}`);

      const measure = await measureHeading(
        page,
        'Fehlgeschlagene Szenarien',
        'Fehlgeschlagene',
      );
      const details = JSON.stringify({
        engine,
        label: variant.label,
        ...measure,
      });
      expect(
        measure.overflow,
        `${engine} ${variant.label} overflow: ${details}`,
      ).toBeLessThanOrEqual(1);
      expect(
        measure.overflowWrap,
        `${engine} ${variant.label} failed h2 overflow-wrap: ${details}`,
      ).toBe('anywhere');
      expect(
        measure.wordLines,
        `${engine} ${variant.label} word-internal break: ${details}`,
      ).toBeGreaterThanOrEqual(2);
      expectInsideCard(measure, `${engine} ${variant.label}`);

      await expect(page).toHaveTitle('Monatsbericht — Fehlgeschlagen');
      await expect(page.locator('h1')).toHaveText(
        'Monatsbericht — Fehlgeschlagen',
      );
      const body = page.locator('body');
      await expect(body).toContainText('Überweisung ohne Deckung');
      await expect(body).toContainText('Szenarien mit Ergebnissen');
      await expect(body).toContainText(
        'Es ist kein vollständiger Bericht angehängt.',
      );
      await expectNoExtraResources(page, requests);
    } finally {
      if (file) await removeReport(file.dir);
    }
  }
});
