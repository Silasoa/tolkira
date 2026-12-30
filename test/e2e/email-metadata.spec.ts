import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import {
  removeReport,
  reportUrl,
  writeEmail,
  type EmailFile,
} from './helpers.js';
import { messagesFixture } from '../helpers/fixtures.js';

const screenshotInput = messagesFixture('screenshot.ndjson');
const META_ARGS = [
  '--email-meta',
  '--meta',
  'Branch=main',
  '--meta',
  '<b>Build</b>=<script>alert(1)</script> & "quoted"',
];

function emailFile(file: EmailFile | undefined): EmailFile {
  if (!file) throw new Error('email was not written');
  return file;
}

function pageOverflow(page: Page): Promise<number> {
  return page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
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

test('opens escaped metadata emails in English and German at 600/320 px and 200% text with no overflow or network requests', async ({
  page,
}) => {
  let english: EmailFile | undefined;
  let german: EmailFile | undefined;
  try {
    english = await writeEmail(
      [screenshotInput],
      'Mail run',
      'tolkira-email-meta-en-',
      '',
      false,
      META_ARGS,
    );
    german = await writeEmail(
      [screenshotInput],
      'Monatsbericht',
      'tolkira-email-meta-de-',
      'de',
      false,
      META_ARGS,
    );

    const html = await readFile(english.email, 'utf8');
    expect(html).toContain('&lt;b&gt;Build&lt;/b&gt;');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).not.toMatch(/<(?:script|img|b|a|link)\b/i);
    expect(html).not.toMatch(/\bhref\s*=/i);

    const requests: string[] = [];
    page.on('request', (request) => requests.push(request.url()));

    for (const [file, label] of [
      [emailFile(english), 'Metadata'],
      [emailFile(german), 'Metadaten'],
    ] as const) {
      for (const { width, zoomed } of [
        { width: 600, zoomed: false },
        { width: 320, zoomed: false },
        { width: 320, zoomed: true },
      ]) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto(reportUrl(file.email));
        if (zoomed) {
          const heading = page.locator('h1');
          const before = await heading.evaluate((element) =>
            Number(getComputedStyle(element).fontSize.replace(/px$/, '')),
          );
          await doubleComputedFontSizes(page);
          const after = await heading.evaluate((element) =>
            Number(getComputedStyle(element).fontSize.replace(/px$/, '')),
          );
          expect(after, `${width}px 200% heading font`).toBeCloseTo(
            before * 2,
            5,
          );
        }
        const state = `${label} at ${width}px${zoomed ? ' at 200% text' : ''}`;
        expect(
          await pageOverflow(page),
          `${state} overflow`,
        ).toBeLessThanOrEqual(1);
        const text = await page.locator('body').innerText();
        expect(
          text.match(new RegExp(`\\b${label}\\b`, 'g')),
          state,
        ).toHaveLength(1);
        expect(text).toContain('Branch: main');
        expect(text).toContain(
          '<b>Build</b>: <script>alert(1)</script> & "quoted"',
        );
        expect(await page.locator('script').count(), `${state} scripts`).toBe(
          0,
        );
        expect(
          await page.locator('img, picture, svg, image').count(),
          `${state} images`,
        ).toBe(0);
        expect(await page.locator('a[href]').count(), `${state} links`).toBe(0);
        expect(await page.locator('b').count(), `${state} b tags`).toBe(0);
        expect(
          await page.locator('[onerror]').count(),
          `${state} event attributes`,
        ).toBe(0);
        expect(
          await page.evaluate(() => performance.getEntriesByType('resource')),
          `${state} subresources`,
        ).toEqual([]);
      }
    }

    const remote = requests.filter((url) => !url.startsWith('file:'));
    expect(remote, 'remote requests').toEqual([]);
  } finally {
    if (english) await removeReport(english.dir);
    if (german) await removeReport(german.dir);
  }
});

test('writes a metadata-free email with no metadata label', async ({
  page,
}) => {
  let file: EmailFile | undefined;
  try {
    file = await writeEmail(
      [screenshotInput],
      'Plain run',
      'tolkira-email-meta-free-',
    );
    const html = await readFile(file.email, 'utf8');
    expect(html).not.toContain('>Metadata</h2>');
    expect(html).not.toContain('>Metadaten</h2>');

    await page.setViewportSize({ width: 320, height: 900 });
    await page.goto(reportUrl(file.email));
    const text = await page.locator('body').innerText();
    expect(text).not.toMatch(/\bMetadata\b/);
    expect(text).not.toMatch(/\bMetadaten\b/);
    expect(text).not.toContain('Branch: main');
    expect(await page.locator('h2', { hasText: 'Metadata' }).count()).toBe(0);
    expect(await pageOverflow(page)).toBeLessThanOrEqual(1);
    expect(await page.locator('script').count()).toBe(0);
    expect(await page.locator('a[href]').count()).toBe(0);
    expect(
      await page.evaluate(() => performance.getEntriesByType('resource')),
    ).toEqual([]);
  } finally {
    if (file) await removeReport(file.dir);
  }
});
