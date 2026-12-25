import { expect, test, type Page } from '@playwright/test';
import { rm } from 'node:fs/promises';
import { messagesEnvelopes } from '../helpers/details-fixtures.js';
import {
  incidentJson,
  type IncidentRunSpec,
} from '../helpers/render-incident-fixtures.js';
import {
  removeReport,
  reportUrl,
  writeInput,
  writeReport,
  type ReportFile,
} from './helpers.js';

const EMPTY_COPY =
  'No scenarios in the list match the current search or filters.';

function statusRun(): IncidentRunSpec {
  return {
    features: [
      {
        name: 'Checkout',
        uri: 'features/checkout.feature',
        scenarios: [
          {
            name: 'pays an invoice',
            status: 'failed',
            message: 'Expected 200 but got 500',
            tags: ['@billing'],
          },
          { name: 'session expires', status: 'pending', tags: ['@pending'] },
          { name: 'checkout receipt', status: 'passed', tags: ['@receipt'] },
        ],
      },
    ],
  };
}

function nonFailedRun(): IncidentRunSpec {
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

function groupRunLines(): string {
  const envelopes = messagesEnvelopes({
    uri: 'features/group-search.feature',
    featureName: 'Group search feature',
    featureBackgrounds: [
      { name: 'Shared setup', description: 'feature group token' },
    ],
    rules: [
      {
        name: 'Group rule',
        backgrounds: [{ name: 'Rule setup', description: 'rule group token' }],
        scenarioIds: ['group-incident'],
      },
    ],
    scenarios: [
      {
        id: 'group-incident',
        name: 'group incident',
        attempts: [{ status: 'FAILED', message: 'group failure' }],
      },
      {
        id: 'group-pass',
        name: 'group pass',
        attempts: [{ status: 'PASSED' }],
      },
    ],
  });
  return `${envelopes.map((envelope) => JSON.stringify(envelope)).join('\n')}\n`;
}

let statusInput: { dir: string; file: string } | undefined;
let statusReport: ReportFile | undefined;
let staticReport: ReportFile | undefined;
let groupInput: { dir: string; file: string } | undefined;
let groupReport: ReportFile | undefined;
let nonFailedInput: { dir: string; file: string } | undefined;
let nonFailedReport: ReportFile | undefined;

function reportFile(file: ReportFile | undefined): ReportFile {
  if (!file) throw new Error('report was not written');
  return file;
}

test.beforeAll(async () => {
  statusInput = await writeInput(
    'incident-filters.json',
    incidentJson(statusRun()),
    'tolkira-incident-filter-input-',
  );
  statusReport = await writeReport(
    [statusInput.file],
    'Incident filters',
    'tolkira-incident-filter-e2e-',
  );
  staticReport = await writeReport(
    [statusInput.file],
    'Static incident filters',
    'tolkira-incident-static-filter-',
    '',
    ['--static'],
  );
  groupInput = await writeInput(
    'incident-group-search.ndjson',
    groupRunLines(),
    'tolkira-incident-group-input-',
  );
  groupReport = await writeReport(
    [groupInput.file],
    'Incident group search',
    'tolkira-incident-group-e2e-',
  );
  nonFailedInput = await writeInput(
    'incident-non-failed.json',
    incidentJson(nonFailedRun()),
    'tolkira-incident-non-failed-input-',
  );
  nonFailedReport = await writeReport(
    [nonFailedInput.file],
    'Non-failed incident filters',
    'tolkira-incident-non-failed-e2e-',
  );
});

test.afterAll(async () => {
  for (const file of [
    statusReport,
    staticReport,
    groupReport,
    nonFailedReport,
  ]) {
    if (file) await removeReport(file.dir);
  }
  for (const input of [statusInput, groupInput, nonFailedInput]) {
    if (input) await rm(input.dir, { recursive: true, force: true });
  }
});

async function statusPage(page: Page): Promise<void> {
  await page.goto(reportUrl(reportFile(statusReport).output));
}

test('hides and restores the panel with the Failed status chip and leaves other chip states visible', async ({
  page,
}) => {
  await statusPage(page);
  const panel = page.locator('#incident');
  const incidentRow = page.locator('#scenario-1-1');
  const pendingRow = page.locator('#scenario-1-2');
  const passedRow = page.locator('#scenario-1-3');
  const failedChip = page.locator('button.filter[data-filter-status="failed"]');
  const pendingChip = page.locator(
    'button.filter[data-filter-status="pending"]',
  );
  const passedChip = page.locator('button.filter[data-filter-status="passed"]');
  const live = page.locator('#tolkira-live');
  const empty = page.locator('#empty-results');
  const triage = page.locator('[data-triage]');

  await expect(panel).toBeVisible();
  await expect(incidentRow).toBeVisible();
  await expect(pendingRow).toBeVisible();
  await expect(passedRow).toBeVisible();
  await expect(triage).toBeVisible();

  await failedChip.click();
  await expect(failedChip).toHaveAttribute('aria-pressed', 'false');
  await expect(incidentRow).toBeHidden();
  await expect(pendingRow).toBeVisible();
  await expect(passedRow).toBeVisible();
  await expect(panel).toBeHidden();
  await expect(live).toHaveText('2 of 3 scenarios visible');
  await expect(empty).toBeHidden();
  await expect(triage).toBeHidden();

  await pendingChip.click();
  await expect(pendingChip).toHaveAttribute('aria-pressed', 'false');
  await expect(pendingRow).toBeHidden();
  await expect(passedRow).toBeVisible();
  await expect(panel).toBeHidden();
  await expect(live).toHaveText('1 of 3 scenarios visible');

  await passedChip.click();
  await expect(passedChip).toHaveAttribute('aria-pressed', 'false');
  await expect(passedRow).toBeHidden();
  await expect(panel).toBeHidden();
  await expect(live).toHaveText('0 of 3 scenarios visible');
  await expect(empty).toBeVisible();
  await expect(empty).toHaveText(EMPTY_COPY);

  await failedChip.click();
  await expect(failedChip).toHaveAttribute('aria-pressed', 'true');
  await expect(incidentRow).toBeVisible();
  await expect(panel).toBeVisible();
  await expect(live).toHaveText('1 of 3 scenarios visible');
  await expect(empty).toBeHidden();

  await pendingChip.click();
  await expect(pendingChip).toHaveAttribute('aria-pressed', 'true');
  await passedChip.click();
  await expect(passedChip).toHaveAttribute('aria-pressed', 'true');
  await expect(panel).toBeVisible();
  await expect(live).toHaveText('3 of 3 scenarios visible');
  await expect(triage).toBeVisible();

  await pendingChip.click();
  await expect(pendingChip).toHaveAttribute('aria-pressed', 'false');
  await expect(pendingRow).toBeHidden();
  await expect(incidentRow).toBeVisible();
  await expect(panel).toBeVisible();
  await expect(live).toHaveText('2 of 3 scenarios visible');
  await pendingChip.click();
  await expect(pendingChip).toHaveAttribute('aria-pressed', 'true');
  await expect(panel).toBeVisible();
  await expect(live).toHaveText('3 of 3 scenarios visible');
});

test('keeps the panel under the failed-only preset for a failed incident and restores on preset off', async ({
  page,
}) => {
  await statusPage(page);
  const panel = page.locator('#incident');
  const incidentRow = page.locator('#scenario-1-1');
  const pendingRow = page.locator('#scenario-1-2');
  const passedRow = page.locator('#scenario-1-3');
  const preset = page.locator('button[data-filter-preset="failed"]');
  const failedChip = page.locator('button.filter[data-filter-status="failed"]');
  const pendingChip = page.locator(
    'button.filter[data-filter-status="pending"]',
  );
  const passedChip = page.locator('button.filter[data-filter-status="passed"]');
  const live = page.locator('#tolkira-live');

  await expect(panel).toBeVisible();
  await preset.click();
  await expect(preset).toHaveAttribute('aria-pressed', 'true');
  await expect(failedChip).toHaveAttribute('aria-pressed', 'true');
  await expect(pendingChip).toHaveAttribute('aria-pressed', 'false');
  await expect(passedChip).toHaveAttribute('aria-pressed', 'false');
  await expect(incidentRow).toBeVisible();
  await expect(pendingRow).toBeHidden();
  await expect(passedRow).toBeHidden();
  await expect(panel).toBeVisible();
  await expect(live).toHaveText('1 of 3 scenarios visible');

  await preset.click();
  await expect(preset).toHaveAttribute('aria-pressed', 'false');
  await expect(failedChip).toHaveAttribute('aria-pressed', 'true');
  await expect(pendingChip).toHaveAttribute('aria-pressed', 'true');
  await expect(passedChip).toHaveAttribute('aria-pressed', 'true');
  await expect(incidentRow).toBeVisible();
  await expect(pendingRow).toBeVisible();
  await expect(passedRow).toBeVisible();
  await expect(panel).toBeVisible();
  await expect(live).toHaveText('3 of 3 scenarios visible');
});

test('hides the panel for a non-matching search and shows it for text and tag-expression matches', async ({
  page,
}) => {
  await statusPage(page);
  const panel = page.locator('#incident');
  const incidentRow = page.locator('#scenario-1-1');
  const passedRow = page.locator('#scenario-1-3');
  const search = page.getByRole('searchbox', { name: 'Search scenarios' });
  const live = page.locator('#tolkira-live');
  const empty = page.locator('#empty-results');
  const triage = page.locator('[data-triage]');
  const triageLink = page.locator('.triageScenario[href="#incident"]');

  await expect(panel).toBeVisible();
  await expect(triage).toBeVisible();
  await expect(triageLink).toHaveCount(1);
  await expect(triageLink).toBeVisible();

  await search.fill('pays an invoice');
  await expect(incidentRow).toBeVisible();
  await expect(panel).toBeVisible();
  await expect(live).toHaveText('1 of 3 scenarios visible');
  await expect(empty).toBeHidden();
  await expect(triage).toBeHidden();
  await expect(triageLink).toBeHidden();

  await search.fill('checkout receipt');
  await expect(incidentRow).toBeHidden();
  await expect(passedRow).toBeVisible();
  await expect(panel).toBeHidden();
  await expect(live).toHaveText('1 of 3 scenarios visible');
  await expect(empty).toBeHidden();
  await expect(triage).toBeHidden();
  await expect(triageLink).toBeHidden();

  await search.fill('@billing');
  await expect(incidentRow).toBeVisible();
  await expect(panel).toBeVisible();
  await expect(live).toHaveText('1 of 3 scenarios visible');

  await search.fill('@does-not-exist');
  await expect(incidentRow).toBeHidden();
  await expect(panel).toBeHidden();
  await expect(live).toHaveText('0 of 3 scenarios visible');
  await expect(empty).toBeVisible();
  await expect(empty).toHaveText(EMPTY_COPY);
  await expect(triage).toBeHidden();
  await expect(triageLink).toHaveCount(1);
  await expect(triageLink).toBeHidden();

  await search.fill('');
  await expect(incidentRow).toBeVisible();
  await expect(panel).toBeVisible();
  await expect(live).toHaveText('3 of 3 scenarios visible');
  await expect(empty).toBeHidden();
  await expect(triage).toBeVisible();
  await expect(triageLink).toBeVisible();
});

test('omits the failed-only preset without failures and hides a non-failed incident panel by status chip and restores it', async ({
  page,
}) => {
  // orderFeatures sorts failed scenarios ahead of pending/undefined ones, so a
  // non-failed incident lead only renders when counts.scenarios.failed is 0.
  await page.goto(reportUrl(reportFile(nonFailedReport).output));
  const panel = page.locator('#incident');
  const pendingRow = page.locator('#scenario-1-1');
  const shippedRow = page.locator('#scenario-1-2');
  const preset = page.locator('button[data-filter-preset="failed"]');
  const pendingChip = page.locator(
    'button.filter[data-filter-status="pending"]',
  );
  const live = page.locator('#tolkira-live');

  await expect(panel).toBeVisible();
  await expect(panel).toContainText('pending shipment');
  await expect(pendingRow).toBeVisible();
  await expect(shippedRow).toBeVisible();
  await expect(preset).toHaveCount(0);

  await pendingChip.click();
  await expect(pendingChip).toHaveAttribute('aria-pressed', 'false');
  await expect(pendingRow).toBeHidden();
  await expect(shippedRow).toBeVisible();
  await expect(panel).toBeHidden();
  await expect(live).toHaveText('1 of 2 scenarios visible');

  await pendingChip.click();
  await expect(pendingChip).toHaveAttribute('aria-pressed', 'true');
  await expect(pendingRow).toBeVisible();
  await expect(shippedRow).toBeVisible();
  await expect(panel).toBeVisible();
  await expect(live).toHaveText('2 of 2 scenarios visible');
});

test('keeps the panel visible when feature or rule group search matches the incident row', async ({
  page,
}) => {
  await page.goto(reportUrl(reportFile(groupReport).output));
  const panel = page.locator('#incident');
  const incidentRow = page.locator('#scenario-1-1');
  const passedRow = page.locator('#scenario-1-2');
  const search = page.locator('input[data-search]');
  const live = page.locator('#tolkira-live');
  const empty = page.locator('#empty-results');

  await expect(panel).toBeVisible();
  await expect(incidentRow).toBeVisible();
  await expect(passedRow).toBeVisible();

  await search.fill('feature group token');
  await expect(incidentRow).toBeVisible();
  await expect(passedRow).toBeVisible();
  await expect(panel).toBeVisible();
  await expect(live).toHaveText('2 of 2 scenarios visible');

  await search.fill('rule group token');
  await expect(incidentRow).toBeVisible();
  await expect(passedRow).toBeHidden();
  await expect(panel).toBeVisible();
  await expect(live).toHaveText('1 of 2 scenarios visible');

  await search.fill('no-such-group-token');
  await expect(incidentRow).toBeHidden();
  await expect(panel).toBeHidden();
  await expect(live).toHaveText('0 of 2 scenarios visible');
  await expect(empty).toBeVisible();
  await expect(empty).toHaveText(EMPTY_COPY);

  await search.fill('');
  await expect(incidentRow).toBeVisible();
  await expect(passedRow).toBeVisible();
  await expect(panel).toBeVisible();
  await expect(live).toHaveText('2 of 2 scenarios visible');
  await expect(empty).toBeHidden();
});

test('hides the panel when the tag filter excludes the incident row and restores on clear', async ({
  page,
}) => {
  await statusPage(page);
  const panel = page.locator('#incident');
  const incidentRow = page.locator('#scenario-1-1');
  const passedRow = page.locator('#scenario-1-3');
  const tag = page.locator('select[data-tag-filter]');
  const live = page.locator('#tolkira-live');
  const empty = page.locator('#empty-results');
  const triage = page.locator('[data-triage]');

  await tag.selectOption('@billing');
  await expect(incidentRow).toBeVisible();
  await expect(panel).toBeVisible();
  await expect(live).toHaveText('1 of 3 scenarios visible');

  await tag.selectOption('@receipt');
  await expect(incidentRow).toBeHidden();
  await expect(passedRow).toBeVisible();
  await expect(panel).toBeHidden();
  await expect(live).toHaveText('1 of 3 scenarios visible');
  await expect(empty).toBeHidden();
  await expect(triage).toBeHidden();

  await tag.selectOption('');
  await expect(incidentRow).toBeVisible();
  await expect(passedRow).toBeVisible();
  await expect(panel).toBeVisible();
  await expect(live).toHaveText('3 of 3 scenarios visible');
  await expect(triage).toBeVisible();
});

test('restores hidden rows and panel visibility from the URL and across reloads', async ({
  page,
}) => {
  const output = reportFile(statusReport).output;
  const panel = page.locator('#incident');
  const search = page.locator('input[data-search]');
  const tag = page.locator('select[data-tag-filter]');
  const failedChip = page.locator('button.filter[data-filter-status="failed"]');
  const preset = page.locator('button[data-filter-preset="failed"]');
  const live = page.locator('#tolkira-live');

  await page.goto(reportUrl(output, '?query=checkout%20receipt'));
  await expect(search).toHaveValue('checkout receipt');
  await expect(panel).toBeHidden();
  await expect(live).toHaveText('1 of 3 scenarios visible');
  await page.reload();
  await expect(search).toHaveValue('checkout receipt');
  await expect(panel).toBeHidden();
  await expect(live).toHaveText('1 of 3 scenarios visible');
  await search.fill('');
  await expect(panel).toBeVisible();
  await expect(live).toHaveText('3 of 3 scenarios visible');
  await expect
    .poll(() =>
      page.evaluate(() => new URL(location.href).searchParams.get('query')),
    )
    .toBeNull();

  await page.goto(reportUrl(output, '?tag=%40receipt'));
  await expect(tag).toHaveValue('@receipt');
  await expect(panel).toBeHidden();
  await expect(live).toHaveText('1 of 3 scenarios visible');
  await tag.selectOption('');
  await expect(panel).toBeVisible();
  await expect(live).toHaveText('3 of 3 scenarios visible');
  await expect
    .poll(() =>
      page.evaluate(() => new URL(location.href).searchParams.get('tag')),
    )
    .toBeNull();

  await page.goto(reportUrl(output, '?hide=failed'));
  await expect(failedChip).toHaveAttribute('aria-pressed', 'false');
  await expect(panel).toBeHidden();
  await expect(live).toHaveText('2 of 3 scenarios visible');
  await page.reload();
  await expect(failedChip).toHaveAttribute('aria-pressed', 'false');
  await expect(panel).toBeHidden();
  await expect(live).toHaveText('2 of 3 scenarios visible');
  await failedChip.click();
  await expect(failedChip).toHaveAttribute('aria-pressed', 'true');
  await expect(panel).toBeVisible();
  await expect(live).toHaveText('3 of 3 scenarios visible');
  await expect
    .poll(() =>
      page.evaluate(() => new URL(location.href).searchParams.getAll('hide')),
    )
    .toEqual([]);

  await page.goto(
    reportUrl(output, '?hide=passed&hide=pending&hide=unexecuted'),
  );
  await expect(preset).toHaveAttribute('aria-pressed', 'true');
  await expect(panel).toBeVisible();
  await expect(live).toHaveText('1 of 3 scenarios visible');
  await preset.click();
  await expect(preset).toHaveAttribute('aria-pressed', 'false');
  await expect(panel).toBeVisible();
  await expect(live).toHaveText('3 of 3 scenarios visible');
  await expect
    .poll(() =>
      page.evaluate(() => new URL(location.href).searchParams.getAll('hide')),
    )
    .toEqual([]);
});

test('does not force a filtered-out panel visible or focusable through the #incident hash', async ({
  page,
}) => {
  const output = reportFile(statusReport).output;
  const panel = page.locator('#incident');
  const search = page.locator('input[data-search]');

  await page.goto(reportUrl(output, '?query=checkout%20receipt#incident'));
  await expect(panel).toBeHidden();
  expect(new URL(page.url()).hash).toBe('#incident');
  expect(await page.evaluate(() => document.activeElement?.id ?? '')).not.toBe(
    'incident',
  );
  expect(
    await page.evaluate(
      () => document.activeElement?.closest('#incident') !== null,
    ),
  ).toBe(false);

  await page.evaluate(() => {
    location.hash = '#scenario-1-3';
  });
  await expect(page).toHaveURL(/#scenario-1-3$/);
  await page.evaluate(() => {
    location.hash = '#incident';
  });
  await expect(page).toHaveURL(/#incident$/);
  await expect(panel).toBeHidden();
  expect(await page.evaluate(() => document.activeElement?.id ?? '')).not.toBe(
    'incident',
  );
  expect(
    await page.evaluate(
      () => document.activeElement?.closest('#incident') !== null,
    ),
  ).toBe(false);
  const hiddenFocusable = await page.evaluate(() => {
    const button = document.querySelector<HTMLElement>(
      '#incident [data-copy-failure]',
    );
    if (!button) return false;
    button.focus();
    return document.activeElement === button;
  });
  expect(hiddenFocusable).toBe(false);

  await search.fill('');
  await expect(panel).toBeVisible();

  await page.goto(reportUrl(output));
  const rowLink = page.locator('#scenario-1-1 a[href="#incident"]');
  await rowLink.focus();
  await rowLink.press('Enter');
  await expect(panel).toBeVisible();
  await expect(panel).toBeFocused();
  expect(new URL(page.url()).hash).toBe('#incident');
});

test('keeps expand and collapse controls scoped to rows while a filter hides the panel', async ({
  page,
}) => {
  await statusPage(page);
  const panel = page.locator('#incident');
  const incidentRow = page.locator('#scenario-1-1');
  const search = page.locator('input[data-search]');

  await expect(panel).toBeVisible();
  await page.getByRole('button', { name: 'Collapse all scenarios' }).click();
  await expect(panel).toBeVisible();
  await expect(page.locator('#scenario-1-1 a[href="#incident"]')).toBeVisible();
  await page.getByRole('button', { name: 'Expand all scenarios' }).click();
  await expect(panel).toBeVisible();

  await search.fill('checkout receipt');
  await expect(panel).toBeHidden();
  await expect(incidentRow).toBeHidden();
  await page.getByRole('button', { name: 'Expand all scenarios' }).click();
  await expect(panel).toBeHidden();
  await expect(incidentRow).toBeHidden();
  await page.getByRole('button', { name: 'Collapse all scenarios' }).click();
  await expect(panel).toBeHidden();
  await expect(incidentRow).toBeHidden();

  await search.fill('');
  await expect(panel).toBeVisible();
  await expect(incidentRow).toBeVisible();
});

test('keeps the server-rendered panel visible and unchanged in static and no-JavaScript reports', async ({
  page,
  browser,
}) => {
  await page.goto(
    reportUrl(
      reportFile(staticReport).output,
      '?query=checkout%20receipt&hide=failed#incident',
    ),
  );
  const panel = page.locator('#incident');
  await expect(panel).toBeVisible();
  await expect(panel.locator('h2')).toHaveText('What happened');
  await expect(page.locator('script')).toHaveCount(0);
  await expect(page.locator('button.filter')).toHaveCount(0);
  await expect(page.locator('input[data-search]')).toHaveCount(0);
  await expect(page.locator('select[data-tag-filter]')).toHaveCount(0);
  await expect(page.locator('[data-scenario]:visible')).toHaveCount(3);
  await expect(page.locator('#tolkira-live')).toHaveText('');
  await expect(page.locator('#empty-results')).toHaveCount(0);

  const context = await browser.newContext({ javaScriptEnabled: false });
  const noJsPage = await context.newPage();
  try {
    await noJsPage.goto(
      reportUrl(
        reportFile(statusReport).output,
        '?query=checkout%20receipt&hide=failed&tag=%40receipt#incident',
      ),
    );
    await expect(noJsPage.locator('#incident')).toBeVisible();
    await expect(noJsPage.locator('[data-scenario]:visible')).toHaveCount(3);
    await expect(noJsPage.locator('#tolkira-live')).toHaveText('');
    await expect(noJsPage.locator('#empty-results')).toBeHidden();
    await expect(noJsPage.locator('input[data-search]')).toHaveValue('');
    await expect(
      noJsPage.locator('button.filter[data-filter-status="failed"]'),
    ).toHaveAttribute('aria-pressed', 'true');
    await expect(
      noJsPage.locator('button.filter[data-filter-status="failed"]'),
    ).toBeVisible();
  } finally {
    await context.close();
  }
});

test('keeps a filter-hidden incident panel hidden in print and shows it expanded once cleared and in static reports', async ({
  page,
}) => {
  await statusPage(page);
  const panel = page.locator('#incident');
  const incidentRow = page.locator('#scenario-1-1');
  const failedChip = page.locator('button.filter[data-filter-status="failed"]');

  await expect(panel).toBeVisible();
  await panel.locator('button[aria-expanded]').click();
  await expect(panel.locator('.incidentDetail')).toBeHidden();

  await failedChip.click();
  await expect(panel).toBeHidden();
  await page.emulateMedia({ media: 'print' });
  await expect(panel).toBeHidden();
  await expect(incidentRow).toBeHidden();

  await page.emulateMedia({ media: 'screen' });
  await failedChip.click();
  await page.emulateMedia({ media: 'print' });
  await expect(panel).toBeVisible();
  await expect(panel.locator('.incidentDetail')).toBeVisible();

  await page.goto(reportUrl(reportFile(staticReport).output));
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('#incident')).toBeVisible();
});

test('hides and restores the panel without overflow, layout gap or focusable hidden content at 320 px, 200 % text and dark mode', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.setViewportSize({ width: 320, height: 700 });
  await statusPage(page);
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '32px';
  });
  const panel = page.locator('#incident');
  const search = page.locator('input[data-search]');
  const live = page.locator('#tolkira-live');
  const empty = page.locator('#empty-results');

  await expect(panel).toBeVisible();
  const before = await panel.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      backgroundColor: style.backgroundColor,
      color: style.color,
      height: element.getBoundingClientRect().height,
    };
  });
  expect(before.height).toBeGreaterThan(0);
  expect(before.backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    ),
  ).toBeLessThanOrEqual(1);

  await panel.focus();
  await expect(panel).toBeFocused();
  await search.fill('checkout receipt');
  await expect(panel).toBeHidden();
  await expect(live).toHaveText('1 of 3 scenarios visible');
  await expect(empty).toBeHidden();
  const hidden = await panel.evaluate((element) => ({
    height: element.getBoundingClientRect().height,
    offsetParent: element instanceof HTMLElement ? element.offsetParent : null,
  }));
  expect(hidden.height).toBe(0);
  expect(hidden.offsetParent).toBeNull();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    ),
  ).toBeLessThanOrEqual(1);
  expect(
    await page.evaluate(
      () => document.activeElement?.closest('#incident') !== null,
    ),
  ).toBe(false);
  const hiddenFocusable = await page.evaluate(() => {
    const button = document.querySelector<HTMLElement>(
      '#incident [data-copy-failure]',
    );
    if (!button) return false;
    button.focus();
    return document.activeElement === button;
  });
  expect(hiddenFocusable).toBe(false);

  await search.fill('');
  await expect(panel).toBeVisible();
  const after = await panel.evaluate((element) => {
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
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    ),
  ).toBeLessThanOrEqual(1);
});
