import { expect, test } from '@playwright/test';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { summarizeReport } from '../../src/index.js';
import { messagesFixture } from '../helpers/fixtures.js';
import {
  removeReport,
  reportUrl,
  writeInput,
  writeReport,
  type ReportFile,
} from './helpers.js';
import {
  BASELINE_CURRENT,
  BASELINE_OLD,
  DEEP_RUN,
  expectClearedFilterUrl,
  expectIncidentFocusedBelowTopbar,
  expectScenarioRevealedAndFocused,
  freshGoto,
  historyCounters,
  installHistoryCounters,
  legacyRun,
  pageOverflow,
  report,
  scenarioIdByName,
  urlParts,
} from './ui-audit-s26-helpers.js';

let deepReport: ReportFile | undefined;
let baselineReport: ReportFile | undefined;
const cleanupDirs: string[] = [];

test.beforeAll(async () => {
  const deepInput = await writeInput(
    'deep.json',
    DEEP_RUN,
    'tolkira-s26-deep-input-',
  );
  cleanupDirs.push(deepInput.dir);
  deepReport = await writeReport(
    [deepInput.file],
    'S26 deep links',
    'tolkira-s26-deep-',
  );
  const oldInput = await writeInput(
    'baseline-old.json',
    BASELINE_OLD,
    'tolkira-s26-baseline-old-',
  );
  const currentInput = await writeInput(
    'baseline-current.json',
    BASELINE_CURRENT,
    'tolkira-s26-baseline-current-',
  );
  cleanupDirs.push(oldInput.dir, currentInput.dir);
  const baselineDir = await mkdtemp(path.join(tmpdir(), 'tolkira-s26-base-'));
  cleanupDirs.push(baselineDir);
  const baselineFile = path.join(baselineDir, 'baseline.json');
  await writeFile(
    baselineFile,
    `${JSON.stringify(await summarizeReport(oldInput.file), null, 2)}\n`,
    'utf8',
  );
  baselineReport = await writeReport(
    [currentInput.file],
    'S26 baseline',
    'tolkira-s26-baseline-',
    '',
    ['--baseline', baselineFile],
  );
});

test.afterAll(async () => {
  for (const file of [deepReport, baselineReport]) {
    if (file) await removeReport(file.dir);
  }
  for (const dir of cleanupDirs) {
    await rm(dir, { recursive: true, force: true });
  }
});

test('reveals a rich-attachment scenario deep link with open ancestors and no network requests', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const rich = await writeReport(
    [messagesFixture('attachments-presentation.ndjson')],
    'Rich deep link',
    'tolkira-s26-rich-',
  );
  try {
    await page.goto('about:blank');
    const requests: string[] = [];
    page.on('request', (request) => {
      const requestUrl = request.url();
      if (!requestUrl.startsWith('file:') && !requestUrl.startsWith('data:')) {
        requests.push(requestUrl);
      }
    });
    await page.goto(
      reportUrl(rich.output, '?query=no-such-match#scenario-1-1'),
    );
    await expectClearedFilterUrl(page, { hash: '#scenario-1-1' });
    await expectScenarioRevealedAndFocused(page, 'scenario-1-1');
    const target = page.locator('#scenario-1-1');
    const feature = page.locator('[data-feature]').first();
    await expect(feature).toHaveJSProperty('hidden', false);
    await expect(feature).toHaveJSProperty('open', true);
    const image = target.locator('img[src^="data:image/png"]').first();
    await expect(image).toBeVisible();
    const log = target
      .locator('details.attachmentText')
      .filter({ hasText: 'session.log' });
    await expect(log).toHaveCount(1);
    await log.locator('summary').click();
    const pre = log.locator('pre.ansiLog');
    await expect(pre).toBeVisible();
    await expect(pre).toContainText('ERROR');
    expect(requests).toEqual([]);
    expect(errors).toEqual([]);
  } finally {
    await removeReport(rich.dir);
  }
});

test('reveals a filter-hidden scenario inside a closed hidden feature group and opens its ancestors', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const input = await writeInput(
    'closed-feature.json',
    legacyRun([
      {
        name: 'Closed feature',
        uri: 'features/closed.feature',
        scenarios: [
          { name: 'closed target', status: 'passed', tags: ['@a'] },
          { name: 'other target', status: 'passed', tags: ['@a'] },
        ],
      },
    ]),
    'tolkira-s26-closed-feature-input-',
  );
  const closedReport = await writeReport(
    [input.file],
    'Closed feature deep link',
    'tolkira-s26-closed-feature-',
  );
  try {
    const output = closedReport.output;
    await page.goto('about:blank');
    const requests: string[] = [];
    page.on('request', (request) => {
      const requestUrl = request.url();
      if (!requestUrl.startsWith('file:') && !requestUrl.startsWith('data:')) {
        requests.push(requestUrl);
      }
    });
    await freshGoto(
      page,
      reportUrl(output, '?query=no-such-match#scenario-1-1'),
    );
    await expectClearedFilterUrl(page, { hash: '#scenario-1-1' });
    await expectScenarioRevealedAndFocused(page, 'scenario-1-1');
    const feature = page.locator('[data-feature]').first();
    await expect(feature).toHaveJSProperty('hidden', false);
    await expect(feature).toHaveJSProperty('open', true);
    const target = page.locator('#scenario-1-1');
    await expect(target).toHaveJSProperty('hidden', false);
    await expect(target).toHaveJSProperty('open', true);
    expect(requests).toEqual([]);
    expect(errors).toEqual([]);
  } finally {
    await removeReport(closedReport.dir);
    await removeReport(input.dir);
  }
});

test('never clears filters or writes history for missing, non-scenario, malformed or empty hashes', async ({
  page,
}) => {
  await installHistoryCounters(page);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const output = report(baselineReport).output;
  const base =
    '?query=no-such-match&hide=passed&tag=@a&change=fixed&utm_source=ci&HIDE=foo';
  const cases = [
    { name: 'missing hash', fragment: '', expectedHash: '' },
    { name: 'empty fragment', fragment: '#', expectedHash: '' },
    {
      name: 'missing scenario id',
      fragment: '#scenario-99-99',
      expectedHash: '#scenario-99-99',
    },
    {
      name: 'non-scenario anchor',
      fragment: '#nonexistent-anchor-xyz',
      expectedHash: '#nonexistent-anchor-xyz',
    },
    {
      name: 'malformed percent hash',
      fragment: '#scenario-%E0%A4%A',
      expectedHash: '#scenario-%E0%A4%A',
    },
  ];
  for (const testCase of cases) {
    await freshGoto(page, reportUrl(output, `${base}${testCase.fragment}`));
    await expect
      .poll(() => page.evaluate(() => location.hash), testCase.name)
      .toBe(testCase.expectedHash);
    await expect(page.locator('input[data-search]')).toHaveValue(
      'no-such-match',
    );
    await expect(page.locator('select[data-tag-filter]')).toHaveValue('@a');
    await expect(page.locator('select[data-change-filter]')).toHaveValue(
      'fixed',
    );
    await expect(
      page.locator('button.filter[data-filter-status="passed"]'),
    ).toHaveAttribute('aria-pressed', 'false');
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          setTimeout(resolve, 0);
        }),
    );
    const before = await historyCounters(page);
    const historyBefore = await page.evaluate(() => history.length);
    expect(before.push, testCase.name).toBe(0);
    expect(before.replace, testCase.name).toBeGreaterThanOrEqual(1);
    await page.evaluate(() => {
      window.dispatchEvent(new HashChangeEvent('hashchange'));
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          setTimeout(resolve, 0);
        }),
    );
    const after = await historyCounters(page);
    expect(after.replace, testCase.name).toBe(before.replace);
    expect(after.push, testCase.name).toBe(0);
    expect(await page.evaluate(() => history.length), testCase.name).toBe(
      historyBefore,
    );
    const parts = await urlParts(page);
    expect(parts.query, testCase.name).toBe('no-such-match');
    expect(parts.hide, testCase.name).toEqual(['passed']);
    expect(parts.tag, testCase.name).toBe('@a');
    expect(parts.change, testCase.name).toBe('fixed');
    expect(parts.utmSource, testCase.name).toBe('ci');
    expect(parts.HIDE, testCase.name).toBe('foo');
    expect(parts.hash, testCase.name).toBe(testCase.expectedHash);
  }
  expect(errors).toEqual([]);
});

test('performs zero additional replaceState writes on repeated hashchange for an already-visible target', async ({
  page,
}) => {
  await installHistoryCounters(page);
  const output = report(deepReport).output;
  const closedId = await scenarioIdByName(page, output, 'closed passed');
  await freshGoto(page, reportUrl(output, `#${closedId}`));
  const target = page.locator(`#${closedId}`);
  await expect(target).toBeVisible();
  await expect(target).toHaveJSProperty('open', true);
  await expect(target.locator('summary').first()).toBeFocused();
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        setTimeout(resolve, 0);
      }),
  );
  const before = await historyCounters(page);
  const historyBefore = await page.evaluate(() => history.length);
  expect(before.push).toBe(0);
  await page.evaluate(() => {
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  });
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        setTimeout(resolve, 0);
      }),
  );
  const after = await historyCounters(page);
  expect(after.push).toBe(before.push);
  expect(after.replace).toBe(before.replace);
  expect(await page.evaluate(() => history.length)).toBe(historyBefore);
  await expect(target.locator('summary').first()).toBeFocused();
});

test('renders hostile scenario content escaped and inert when a filter-hidden deep link reveals it', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const hostileName =
    'hostile <script>window.__xss=1</script> <img src="https://evil.invalid/x">';
  const run = legacyRun([
    {
      name: 'Hostile feature',
      uri: 'features/hostile.feature',
      scenarios: [
        { name: 'lead failure', status: 'failed', tags: ['@a'] },
        { name: hostileName, status: 'failed', tags: ['@a'] },
        { name: 'safe passed', status: 'passed', tags: ['@a'] },
      ],
    },
  ]);
  const input = await writeInput(
    'hostile.json',
    run,
    'tolkira-s26-hostile-input-',
  );
  const hostileReport = await writeReport(
    [input.file],
    'Hostile',
    'tolkira-s26-hostile-',
  );
  try {
    const output = hostileReport.output;
    await page.goto('about:blank');
    const requests: string[] = [];
    page.on('request', (request) => {
      const requestUrl = request.url();
      if (!requestUrl.startsWith('file:') && !requestUrl.startsWith('data:')) {
        requests.push(requestUrl);
      }
    });
    await page.goto(reportUrl(output, '?query=no-such-match#scenario-1-2'));
    await expectClearedFilterUrl(page, { hash: '#scenario-1-2' });
    await expectScenarioRevealedAndFocused(page, 'scenario-1-2');
    const target = page.locator('#scenario-1-2');
    await expect(target).toContainText('<script>window.__xss=1</script>');
    await expect(target).toContainText('<img src="https://evil.invalid/x">');
    expect(
      await page.evaluate(() =>
        Object.getOwnPropertyNames(window).includes('__xss'),
      ),
    ).toBe(false);
    expect(await page.locator('[data-scenario] script').count()).toBe(0);
    expect(await page.locator('[data-scenario] img').count()).toBe(0);
    expect(await page.locator('img[src*="evil.invalid"]').count()).toBe(0);
    expect(requests).toEqual([]);
    expect(errors).toEqual([]);
  } finally {
    await removeReport(hostileReport.dir);
    await removeReport(input.dir);
  }
});

test('reveals a filter-hidden scenario deep link without horizontal overflow at 320 px and 200 % text zoom', async ({
  page,
}) => {
  const output = report(deepReport).output;
  const closedId = await scenarioIdByName(page, output, 'closed passed');
  await page.setViewportSize({ width: 320, height: 700 });
  await freshGoto(
    page,
    reportUrl(output, `?query=no-such-match&hide=passed#${closedId}`),
  );
  await expectClearedFilterUrl(page, { hash: `#${closedId}` });
  await expectScenarioRevealedAndFocused(page, closedId);
  expect(await pageOverflow(page), '320 overflow').toBeLessThanOrEqual(1);

  await page.evaluate(() => {
    document.documentElement.style.fontSize = '32px';
  });
  expect(
    await page.evaluate(
      () => getComputedStyle(document.documentElement).fontSize,
    ),
  ).toBe('32px');
  await page.evaluate((id) => {
    location.hash = '';
    location.hash = `#${id}`;
  }, closedId);
  await expectScenarioRevealedAndFocused(page, closedId);
  await expectClearedFilterUrl(page, { hash: `#${closedId}` });
  expect(await pageOverflow(page), '320 at 200% overflow').toBeLessThanOrEqual(
    1,
  );
});

test('reveals the incident scenario row deep link without horizontal overflow at 320 px and 200 % text zoom', async ({
  page,
}) => {
  const output = report(deepReport).output;
  await page.goto(reportUrl(output));
  const incidentRowId = await page
    .locator('[data-scenario] a[href="#incident"]')
    .first()
    .evaluate(
      (link) => link.closest('[data-scenario]')?.getAttribute('id') ?? '',
    );
  expect(incidentRowId).not.toBe('');
  await page.setViewportSize({ width: 320, height: 700 });
  await freshGoto(
    page,
    reportUrl(output, `?query=no-such-match#${incidentRowId}`),
  );
  await expectClearedFilterUrl(page, { hash: `#${incidentRowId}` });
  await expectIncidentFocusedBelowTopbar(page);
  expect(await pageOverflow(page), '320 overflow').toBeLessThanOrEqual(1);

  await page.evaluate(() => {
    document.documentElement.style.fontSize = '32px';
  });
  expect(
    await page.evaluate(
      () => getComputedStyle(document.documentElement).fontSize,
    ),
  ).toBe('32px');
  await page.evaluate((id) => {
    location.hash = '';
    location.hash = `#${id}`;
  }, incidentRowId);
  await expectIncidentFocusedBelowTopbar(page);
  await expectClearedFilterUrl(page, { hash: `#${incidentRowId}` });
  expect(await pageOverflow(page), '320 at 200% overflow').toBeLessThanOrEqual(
    1,
  );
});
