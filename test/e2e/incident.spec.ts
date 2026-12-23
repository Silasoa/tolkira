import { expect, test, type Locator, type Page } from '@playwright/test';
import { rm } from 'node:fs/promises';
import {
  readPdf,
  readClipboard,
  removeReport,
  reportUrl,
  stubClipboard,
  writeInput,
  writeReport,
  type ReportFile,
} from './helpers.js';
import {
  incidentJson,
  LOG_BODY,
  PNG_1X1,
  step,
  type IncidentRunSpec,
} from '../render-incident-fixtures.js';

const TITLE = 'Incident E2E';
const HEADING = 'What happened';
const ROW_LABEL = 'Shown above';
const TOGGLE_COLLAPSE = 'Hide details';
const TOGGLE_EXPAND = 'Show details';
const GERMAN_TOGGLE_COLLAPSE = 'Details ausblenden';
const GERMAN_TOGGLE_EXPAND = 'Details einblenden';
const EMPTY_COPY =
  'No scenarios in the list match the current search or filters.';
const LONG_ERROR = `AssertionError: expected the request to settle\n${'  at frame\n'.repeat(30)}`;

function mainRun(): IncidentRunSpec {
  return {
    features: [
      {
        name: 'Checkout',
        uri: 'features/checkout.feature',
        tags: ['@shop'],
        scenarios: [
          {
            name: 'pays an invoice',
            tags: ['@billing'],
            before: [{ at: 'before' }],
            steps: [
              step('opens the checkout page', { durationMs: 1000 }),
              step('the payment fails', {
                keyword: 'Then',
                status: 'failed',
                durationMs: 500,
                message: 'Expected 200 but got 500\n  at checkout.ts:42',
                attachments: [
                  {
                    fileName: 'server.log',
                    mediaType: 'text/x.cucumber.log+plain',
                    body: LOG_BODY,
                  },
                ],
              }),
            ],
          },
          { name: 'second failure', status: 'failed' },
          { name: 'skipped row', status: 'skipped' },
        ],
      },
    ],
  };
}

function longRun(count = 8): IncidentRunSpec {
  return {
    features: [
      {
        name: 'Long scenario',
        uri: 'features/long.feature',
        scenarios: [
          {
            name: 'many steps',
            steps: [
              ...Array.from({ length: count - 1 }, (_, index) =>
                step(`opens panel ${index + 1}`),
              ),
              step('the final check fails', {
                status: 'failed',
                message: LONG_ERROR,
              }),
            ],
          },
        ],
      },
    ],
  };
}

function germanRun(): IncidentRunSpec {
  return {
    features: [
      {
        name: 'Kasse',
        uri: 'features/kasse.feature',
        scenarios: [
          { name: 'erste Zahlung', status: 'failed' },
          { name: 'zweite Zahlung', status: 'failed' },
        ],
      },
    ],
  };
}

function pendingRun(): IncidentRunSpec {
  return {
    features: [
      {
        name: 'Shipping',
        uri: 'features/shipping.feature',
        scenarios: [
          { name: 'pending shipment', status: 'pending', tags: ['@pending'] },
          { name: 'shipped order', status: 'passed', tags: ['@shipped'] },
        ],
      },
    ],
  };
}

function filterRun(): IncidentRunSpec {
  return {
    features: [
      {
        name: 'Filter Checkout',
        uri: 'features/filter-checkout.feature',
        scenarios: [
          {
            name: 'pays an invoice',
            status: 'failed',
            message: 'Expected 200 but got 500',
            tags: ['@billing'],
          },
          { name: 'checkout receipt', status: 'passed', tags: ['@receipt'] },
        ],
      },
    ],
  };
}

function evidenceRun(): IncidentRunSpec {
  return {
    features: [
      {
        name: 'Evidence',
        uri: 'features/evidence.feature',
        scenarios: [
          {
            name: 'shows evidence',
            steps: [
              step('the check fails', {
                status: 'failed',
                message: 'Expected 200 but got 500',
                attachments: [
                  {
                    fileName: 'failure.png',
                    mediaType: 'image/png',
                    body: PNG_1X1,
                  },
                  {
                    fileName: 'server.log',
                    mediaType: 'text/x.cucumber.log+plain',
                    body: LOG_BODY,
                  },
                ],
              }),
            ],
          },
        ],
      },
    ],
  };
}

let main: { report: ReportFile; inputDir: string } | undefined;
let long: { report: ReportFile; inputDir: string } | undefined;
let longSeven: { report: ReportFile; inputDir: string } | undefined;
let german: { report: ReportFile; inputDir: string } | undefined;
let staticReport: { report: ReportFile; inputDir: string } | undefined;
let filtered: { report: ReportFile; inputDir: string } | undefined;
let pending: { report: ReportFile; inputDir: string } | undefined;
let evidence: { report: ReportFile; inputDir: string } | undefined;

async function writeIncident(
  spec: IncidentRunSpec,
  options: { title?: string; locale?: string; extraArgs?: string[] } = {},
): Promise<{ report: ReportFile; inputDir: string }> {
  const input = await writeInput(
    'incident.json',
    incidentJson(spec),
    'tolkira-incident-input-',
  );
  const written = await writeReport(
    [input.file],
    options.title ?? TITLE,
    'tolkira-incident-e2e-',
    options.locale ?? '',
    options.extraArgs ?? [],
  );
  return { report: written, inputDir: input.dir };
}

function report(file: { report: ReportFile } | undefined): ReportFile {
  if (!file) throw new Error('report was not written');
  return file.report;
}

function incidentToggle(page: Page): Locator {
  return page.locator('#incident button[aria-expanded]');
}

async function detailRegion(page: Page, toggle: Locator): Promise<Locator> {
  const controls = await toggle.getAttribute('aria-controls');
  expect(controls, 'aria-controls detail id').toBeTruthy();
  return page.locator(`[id="${controls ?? ''}"]`);
}

function documentOverflow(page: Page): Promise<number> {
  return page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
}

test.beforeAll(async () => {
  main = await writeIncident(mainRun());
  long = await writeIncident(longRun(8), { title: 'Long incident' });
  longSeven = await writeIncident(longRun(7), {
    title: 'Seven step incident',
  });
  german = await writeIncident(germanRun(), {
    title: 'Vorfall',
    locale: 'de',
  });
  staticReport = await writeIncident(mainRun(), {
    title: 'Static incident',
    extraArgs: ['--static'],
  });
  filtered = await writeIncident(filterRun(), { title: 'Filter incident' });
  pending = await writeIncident(pendingRun(), { title: 'Pending incident' });
  evidence = await writeIncident(evidenceRun(), {
    title: 'Evidence incident',
  });
});

test.afterAll(async () => {
  for (const file of [
    main,
    long,
    longSeven,
    german,
    staticReport,
    filtered,
    pending,
    evidence,
  ]) {
    if (!file) continue;
    await removeReport(file.report.dir);
    await rm(file.inputDir, { recursive: true, force: true });
  }
});

async function luminance(
  page: Page,
  selector: string,
  property: 'backgroundColor' | 'color',
): Promise<number> {
  return page
    .locator(selector)
    .first()
    .evaluate((element, prop) => {
      const style = getComputedStyle(element);
      const value =
        prop === 'backgroundColor' ? style.backgroundColor : style.color;
      const canvas = document.createElement('canvas');
      canvas.width = 1;
      canvas.height = 1;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('2d canvas is unavailable');
      context.fillStyle = value;
      context.fillRect(0, 0, 1, 1);
      const data = context.getImageData(0, 0, 1, 1).data;
      const channel = (component: number): number => {
        const normalized = component / 255;
        return normalized <= 0.04045
          ? normalized / 12.92
          : ((normalized + 0.055) / 1.055) ** 2.4;
      };
      return (
        0.2126 * channel(data[0] ?? 0) +
        0.7152 * channel(data[1] ?? 0) +
        0.0722 * channel(data[2] ?? 0)
      );
    }, property);
}

test('shows the incident above the fold and links its row to the panel', async ({
  page,
}) => {
  await page.goto(reportUrl(report(main).output));
  const panel = page.locator('#incident');

  await expect(panel).toBeVisible();
  await expect(
    panel.getByRole('heading', { name: HEADING, level: 2 }),
  ).toBeInViewport();
  await expect(
    panel.getByText('Checkout', { exact: true }).first(),
  ).toBeVisible();
  await expect(
    panel.getByText('pays an invoice', { exact: true }).first(),
  ).toBeVisible();
  await expect(
    panel.getByText('Failed', { exact: true }).first(),
  ).toBeVisible();
  await expect(
    panel.getByText('Run failed', { exact: true }).first(),
  ).toBeVisible();
  await expect(
    panel.getByText('the payment fails', { exact: false }).first(),
  ).toBeInViewport();
  await expect(
    panel.getByText('Expected 200 but got 500', { exact: false }).first(),
  ).toBeInViewport();
  await expect(panel).toContainText('server.log');

  const rowLink = page.locator('#scenario-1-1 a[href="#incident"]');
  await expect(rowLink).toHaveText(ROW_LABEL);
  const rowLinkBox = await rowLink.boundingBox();
  expect(rowLinkBox?.width, 'row link width').toBeGreaterThanOrEqual(60);
  expect(rowLinkBox?.height, 'row link height').toBeLessThan(40);
  await expect(page.locator('#scenario-1-1')).toHaveAttribute(
    'data-scenario',
    '',
  );
  await expect(page.locator('#scenario-1-1 .chev')).toHaveCount(0);
  await expect(page.locator('#scenario-1-1')).not.toHaveJSProperty(
    'tagName',
    'DETAILS',
  );

  await rowLink.focus();
  await expect(rowLink).toBeFocused();
  await rowLink.press('Enter');
  expect(new URL(page.url()).hash).toBe('#incident');
  await expect(panel).toBeFocused();

  await page.goto(reportUrl(report(main).output));
  const triageLink = page.locator('.triageScenario[href="#incident"]');
  await expect(triageLink).toHaveCount(1);
  await triageLink.focus();
  await triageLink.press('Enter');
  expect(new URL(page.url()).hash).toBe('#incident');
  await expect(panel).toBeFocused();

  // The second failed row keeps its own disclosure.
  const second = page.locator('details.scenario#scenario-1-2');
  await expect(second).toBeVisible();
  await expect(second.locator('[data-copy-failure]')).toHaveCount(1);
  await expect(page.locator('[data-copy-failure]')).toHaveCount(2);
  await expect(page.locator('.detailInline')).toHaveCount(2);
});

test('copies the failure and keeps the log copy on its attachment', async ({
  page,
}) => {
  await stubClipboard(page);
  await page.goto(reportUrl(report(main).output));

  const copy = page.locator('#incident [data-copy-failure]');
  await expect(copy).toBeVisible();
  await copy.click();
  await expect(copy).toHaveText('Copied');
  await expect(page.locator('#tolkira-copy-live')).toHaveText(
    'Failure details copied to clipboard.',
  );

  const failure = await readClipboard(page);
  expect(failure).toContain('Feature: Checkout');
  expect(failure).toContain('Scenario: pays an invoice');
  expect(failure).toContain('URI: features/checkout.feature');
  expect(failure).toContain('Step: Then the payment fails');
  expect(failure).toContain('Error:\nExpected 200 but got 500');

  const log = page.locator('#incident [data-copy-log]');
  await expect(log).toBeVisible();
  await log.click();
  await expect(log).toHaveText('Copied');
  expect(await readClipboard(page)).toBe(LOG_BODY);
});

test('scopes collapse and expand to scenario rows and keeps the panel open', async ({
  page,
}) => {
  await page.goto(reportUrl(report(main).output));
  const panel = page.locator('#incident');
  const second = page.locator('details.scenario#scenario-1-2');

  await expect(second).toHaveJSProperty('open', true);
  await page.getByRole('button', { name: 'Collapse all scenarios' }).click();
  await expect(panel).toBeVisible();
  await expect(second).toHaveJSProperty('open', false);
  await expect(page.locator('#scenario-1-1 a[href="#incident"]')).toBeVisible();

  await page.getByRole('button', { name: 'Expand all scenarios' }).click();
  await expect(second).toHaveJSProperty('open', true);
  await expect(panel).toBeVisible();
});

test('hides the panel with its incident row under a search filter and restores both', async ({
  page,
}) => {
  await page.goto(reportUrl(report(main).output));
  const panel = page.locator('#incident');
  const incidentRow = page.locator('#scenario-1-1');
  const triageLink = page.locator('.triageScenario[href="#incident"]');
  const search = page.getByRole('searchbox', { name: 'Search scenarios' });
  const live = page.locator('#tolkira-live');
  const empty = page.locator('#empty-results');

  await expect(panel).toBeVisible();
  await expect(triageLink).toHaveCount(1);
  await expect(triageLink).toBeVisible();

  await search.fill('no-such-scenario-matches');
  await expect(incidentRow).toBeHidden();
  await expect(panel).toBeHidden();
  await expect(empty).toBeVisible();
  await expect(empty).toHaveText(EMPTY_COPY);
  await expect(live).toHaveText('0 of 3 scenarios visible');
  await expect(page.locator('[data-triage]')).toBeHidden();
  await expect(triageLink).toHaveCount(1);
  await expect(triageLink).toBeHidden();

  await search.fill('');
  await expect(incidentRow).toBeVisible();
  await expect(panel).toBeVisible();
  await expect(empty).toBeHidden();
  await expect(live).toHaveText('3 of 3 scenarios visible');
  await expect(page.locator('[data-triage]')).toBeVisible();
  await expect(triageLink).toBeVisible();
});

test('follows the failed-only preset and tag filters and hides a non-failed incident panel', async ({
  page,
}) => {
  await page.goto(reportUrl(report(filtered).output));
  const panel = page.locator('#incident');
  const incidentRow = page.locator('#scenario-1-1');
  const receiptRow = page.locator('#scenario-1-2');
  const preset = page.locator('button[data-filter-preset="failed"]');
  const tag = page.locator('[data-tag-filter]');

  await expect(panel).toBeVisible();
  await preset.click();
  await expect(preset).toHaveAttribute('aria-pressed', 'true');
  await expect(incidentRow).toBeVisible();
  await expect(receiptRow).toBeHidden();
  await expect(panel).toBeVisible();
  await expect(page.locator('#tolkira-live')).toHaveText(
    '1 of 2 scenarios visible',
  );

  await preset.click();
  await expect(preset).toHaveAttribute('aria-pressed', 'false');
  await expect(incidentRow).toBeVisible();
  await expect(receiptRow).toBeVisible();
  await expect(panel).toBeVisible();

  await tag.selectOption('@billing');
  await expect(incidentRow).toBeVisible();
  await expect(receiptRow).toBeHidden();
  await expect(panel).toBeVisible();

  await tag.selectOption('@receipt');
  await expect(incidentRow).toBeHidden();
  await expect(receiptRow).toBeVisible();
  await expect(panel).toBeHidden();
  await expect(page.locator('#empty-results')).toBeHidden();
  await expect(page.locator('#tolkira-live')).toHaveText(
    '1 of 2 scenarios visible',
  );

  await tag.selectOption('');
  await expect(incidentRow).toBeVisible();
  await expect(receiptRow).toBeVisible();
  await expect(panel).toBeVisible();

  await page.goto(reportUrl(report(pending).output));
  const pendingPanel = page.locator('#incident');
  const pendingRow = page.locator('#scenario-1-1');
  const shippedRow = page.locator('#scenario-1-2');
  const pendingChip = page.locator(
    'button.filter[data-filter-status="pending"]',
  );

  await expect(pendingPanel).toBeVisible();
  await expect(pendingRow).toBeVisible();
  await pendingChip.click();
  await expect(pendingChip).toHaveAttribute('aria-pressed', 'false');
  await expect(pendingRow).toBeHidden();
  await expect(shippedRow).toBeVisible();
  await expect(pendingPanel).toBeHidden();
  await expect(page.locator('#tolkira-live')).toHaveText(
    '1 of 2 scenarios visible',
  );
  await pendingChip.click();
  await expect(pendingChip).toHaveAttribute('aria-pressed', 'true');
  await expect(pendingRow).toBeVisible();
  await expect(pendingPanel).toBeVisible();
});

test('keeps the row link inside its cell at 1440, 390 and 320 px at 200 %', async ({
  page,
}) => {
  for (const [width, zoom] of [
    [1440, false],
    [390, false],
    [320, true],
  ] as const) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(reportUrl(report(main).output));
    if (zoom) {
      await page.evaluate(() => {
        document.documentElement.style.fontSize = '32px';
      });
    }
    const fits = await page
      .locator('#scenario-1-1 .scenarioButton')
      .evaluate((button) => {
        const link = button.querySelector<HTMLElement>('.scenarioLink');
        if (!link) return false;
        const linkBox = link.getBoundingClientRect();
        const buttonBox = button.getBoundingClientRect();
        return (
          linkBox.left >= buttonBox.left - 1 &&
          linkBox.right <= buttonBox.right + 1 &&
          link.scrollWidth <= link.clientWidth + 1
        );
      });
    expect(fits, `row link at ${width} px`).toBe(true);
    const overlap = await page
      .locator('#scenario-1-1 .scenarioButton')
      .evaluate((button) => {
        const link = button.querySelector<HTMLElement>('.scenarioLink');
        const status = button.querySelector<HTMLElement>('.statusCell');
        if (!link || !status) return false;
        const a = link.getBoundingClientRect();
        const b = status.getBoundingClientRect();
        return !(
          a.right <= b.left + 1 ||
          a.left >= b.right - 1 ||
          a.bottom <= b.top + 1 ||
          a.top >= b.bottom - 1
        );
      });
    expect(overlap, `row link overlap at ${width} px`).toBe(false);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      ),
      `page overflow at ${width} px`,
    ).toBeLessThanOrEqual(1);
  }
});

test('renders the static form without controls or a lightbox', async ({
  page,
}) => {
  await page.goto(reportUrl(report(staticReport).output));
  const panel = page.locator('#incident');

  await expect(panel).toBeVisible();
  await expect(panel.getByRole('heading', { name: HEADING })).toBeVisible();
  await expect(panel).toContainText('server.log');
  await expect(page.locator('[data-copy-failure]')).toHaveCount(0);
  await expect(page.locator('[data-copy-log]')).toHaveCount(0);
  await expect(page.locator('#tolkira-lightbox')).toHaveCount(0);
  await expect(page.locator('.shotButton')).toHaveCount(0);
  await expect(page.locator('#scenario-1-1 a[href="#incident"]')).toBeVisible();
  await expect(page.locator('script')).toHaveCount(0);
});

test('keeps the panel in print and in the PDF text', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'page.pdf is Chromium-only');
  await page.setViewportSize({ width: 794, height: 1200 });
  await page.goto(reportUrl(report(main).output));
  await expect(page.locator('#tolkira-live')).toHaveText('');
  await page.evaluate(() => {
    window.dispatchEvent(new Event('beforeprint'));
  });
  await page.emulateMedia({ media: 'print' });

  await expect(page.locator('#incident')).toBeVisible();
  await expect(page.locator('#incident h2')).toContainText(HEADING);
  await expect(page.locator('#incident')).toContainText(
    'Expected 200 but got 500',
  );
  await expect(page.locator('.toolbar:visible')).toHaveCount(0);
  await expect(page.getByRole('link', { name: ROW_LABEL })).toBeVisible();
  await expect(page.locator('[data-copy-failure]:visible')).toHaveCount(0);
  await expect(page.locator('[data-copy-log]:visible')).toHaveCount(0);

  const pdf = await page.pdf({
    format: 'A4',
    printBackground: true,
    preferCSSPageSize: true,
  });
  const text = readPdf(pdf).text.replaceAll(/\s+/g, '');
  expect(text).toContain('Whathappened');
  expect(text).toContain('Expected200butgot500');
  expect(text).not.toContain('scenariosvisible');
});

test('shows German labels and plurals with verbatim test data', async ({
  page,
}) => {
  await page.goto(reportUrl(report(german).output));
  const panel = page.locator('#incident');

  await expect(
    panel.getByRole('heading', { name: 'Was passiert ist' }),
  ).toBeVisible();
  await expect(panel).toContainText('Lauf fehlgeschlagen');
  await expect(panel).toContainText('erste Zahlung');
  await expect(panel).toContainText('Kein Nachweis angehängt.');
  await expect(panel).toContainText('1 weiterer Zwischenfall in der Liste');
  await expect(page.locator('#scenario-1-1 a[href="#incident"]')).toHaveText(
    'Oben angezeigt',
  );
  await expect(
    panel.getByText('Fehlgeschlagen', { exact: true }).first(),
  ).toBeVisible();

  await page.setViewportSize({ width: 320, height: 700 });
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '32px';
  });
  const overlap = await page
    .locator('#scenario-1-1 .scenarioButton')
    .evaluate((button) => {
      const link = button.querySelector<HTMLElement>('.scenarioLink');
      const status = button.querySelector<HTMLElement>('.statusCell');
      if (!link || !status) return false;
      const a = link.getBoundingClientRect();
      const b = status.getBoundingClientRect();
      return !(
        a.right <= b.left + 1 ||
        a.left >= b.right - 1 ||
        a.bottom <= b.top + 1 ||
        a.top >= b.bottom - 1
      );
    });
  expect(overlap, 'German row link overlap at 320 px / 200 %').toBe(false);
});

test('renders dark mode with readable panel text', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto(reportUrl(report(main).output));
  const panel = page.locator('#incident');

  await expect(panel).toBeVisible();
  const body = await luminance(page, 'body', 'backgroundColor');
  expect(body, 'dark body').toBeLessThan(0.2);
  expect(
    await panel.evaluate(
      (element) => getComputedStyle(element).backgroundColor,
    ),
    'panel background',
  ).not.toBe('rgba(0, 0, 0, 0)');
  const background = await luminance(page, '#incident', 'backgroundColor');
  const text = await luminance(page, '#incident', 'color');
  const lighter = Math.max(background, text);
  const darker = Math.min(background, text);
  expect(
    (lighter + 0.05) / (darker + 0.05),
    'panel text contrast',
  ).toBeGreaterThanOrEqual(4.5);
});

test('wraps the long incident at 320 px and 200 % text without page scroll', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  for (const [file, count] of [
    [longSeven, 7],
    [long, 8],
  ] as const) {
    await page.goto(reportUrl(report(file).output));
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '32px';
    });

    const panel = page.locator('#incident');
    await expect(panel).toBeVisible();
    await expect(panel.locator('.step')).toHaveCount(count);
    await expect(
      panel.getByText('the final check fails').first(),
    ).toBeVisible();
    await expect(panel.locator('.step').last()).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      ),
      `${count}-step page overflow`,
    ).toBeLessThanOrEqual(1);
    expect(
      await panel.evaluate(
        (element) => element.scrollWidth - element.clientWidth,
      ),
      `${count}-step panel overflow`,
    ).toBeLessThanOrEqual(1);

    const rowLink = page.locator('#scenario-1-1 a[href="#incident"]');
    await rowLink.focus();
    await rowLink.press('Enter');
    await expect(panel).toBeFocused();
  }
});

test('shows the plural at 1 remaining and wraps at 320 px', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto(reportUrl(report(main).output));
  const panel = page.locator('#incident');

  await expect(panel).toContainText('1 more incident in the list');
  await expect(panel).not.toContainText('more incidents in the list');
  const rowLink = page.locator('#scenario-1-1 a[href="#incident"]');
  await expect(rowLink).toBeVisible();
  await expect(rowLink).toHaveText(ROW_LABEL);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    ),
  ).toBeLessThanOrEqual(1);
});

test('keeps the German no-evidence line at 320 px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto(reportUrl(report(german).output));

  await expect(page.locator('#incident')).toContainText(
    'Kein Nachweis angehängt.',
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    ),
  ).toBeLessThanOrEqual(1);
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
