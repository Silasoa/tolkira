import { expect, test, type Locator, type Page } from '@playwright/test';
import { rm } from 'node:fs/promises';
import {
  readClipboard,
  readPdf,
  removeReport,
  reportUrl,
  stubClipboard,
  writeInput,
  writeReport,
  type ReportFile,
} from './helpers.js';
import {
  detailRegion,
  documentOverflow,
  GERMAN_TOGGLE_COLLAPSE,
  incidentToggle,
  TOGGLE_COLLAPSE,
  TOGGLE_EXPAND,
} from './incident-helpers.js';
import { writeBaseline } from './baseline-filter-helpers.js';
import {
  contrast,
  densityRun,
  germanDensityRun,
  logBox,
  oldDensityRun,
} from './incident-density-helpers.js';
import { incidentJson, LOG_BODY } from '../helpers/render-incident-fixtures.js';

let main: ReportFile | undefined;
let staticReport: ReportFile | undefined;
let baselineReport: ReportFile | undefined;
let german: ReportFile | undefined;
const cleanup: string[] = [];

function report(file: ReportFile | undefined): ReportFile {
  if (!file) throw new Error('incident density report was not written');
  return file;
}

async function tabToCopyLog(
  page: Page,
  summary: Locator,
  copyLog: Locator,
): Promise<void> {
  await summary.focus();
  await expect(summary).toBeFocused();
  await page.keyboard.press('Tab');
  if (!(await copyLog.evaluate((el) => el === document.activeElement))) {
    // macOS Safari/WebKit default keyboard navigation skips native buttons;
    // Option+Tab (Alt+Tab) is the platform's keyboard route to buttons.
    await summary.focus();
    await expect(summary).toBeFocused();
    await page.keyboard.press('Alt+Tab');
  }
  await expect(copyLog).toBeFocused();
}

test.beforeAll(async () => {
  const mainInput = await writeInput(
    'incident-density.json',
    incidentJson(densityRun()),
    'tolkira-density-input-',
  );
  const oldInput = await writeInput(
    'incident-density-old.json',
    incidentJson(oldDensityRun()),
    'tolkira-density-old-',
  );
  const germanInput = await writeInput(
    'incident-density-de.json',
    incidentJson(germanDensityRun()),
    'tolkira-density-de-input-',
  );
  cleanup.push(mainInput.dir, oldInput.dir, germanInput.dir);
  const baselineFile = await writeBaseline(
    oldInput.file,
    cleanup,
    'density-baseline.json',
  );
  main = await writeReport(
    [mainInput.file],
    'Incident density',
    'tolkira-density-e2e-',
  );
  staticReport = await writeReport(
    [mainInput.file],
    'Static incident density',
    'tolkira-density-static-',
    '',
    ['--static'],
  );
  baselineReport = await writeReport(
    [mainInput.file],
    'Baseline incident density',
    'tolkira-density-baseline-',
    '',
    ['--baseline', baselineFile],
  );
  german = await writeReport(
    [germanInput.file],
    'Vorfall Dichte',
    'tolkira-density-de-',
    'de',
  );
});

test.afterAll(async () => {
  for (const file of [main, staticReport, baselineReport, german]) {
    if (file) await removeReport(file.dir);
  }
  for (const dir of cleanup) {
    await rm(dir, { recursive: true, force: true });
  }
});

test('keeps the single failure, error and screenshot in the first viewport with closed evidence disclosures', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await page.goto(reportUrl(report(main).output));
  const panel = page.locator('#incident');

  await expect(panel).toBeVisible();
  await expect(
    panel.getByText('pays an invoice', { exact: true }).first(),
  ).toBeVisible();
  await expect(
    panel.getByText('the payment fails', { exact: false }).first(),
  ).toBeInViewport();
  await expect(
    panel.getByText('Expected 200 but got 500', { exact: false }).first(),
  ).toBeInViewport();
  const screenshot = panel.locator('.shotButton .shot').first();
  await expect(screenshot).toBeVisible();
  await expect(screenshot).toBeInViewport();

  const triage = page.locator('[data-triage]');
  await expect(triage).toBeVisible();
  await expect(triage.locator('.triageReason')).toHaveCount(0);
  await expect(triage).not.toContainText('First failure:');

  const details = panel.locator('details.attachmentText');
  await expect(details).toHaveCount(4);
  for (const name of ['server.log', 'payload.json', 'links.txt', 'notes.txt']) {
    const attachment = details.filter({ hasText: name });
    await expect(attachment, name).toHaveCount(1);
    await expect(attachment, name).toHaveJSProperty('open', false);
    await expect(attachment.locator('summary'), name).toBeVisible();
  }
  await expect(panel.locator('figure.attachment .shotButton')).toHaveCount(1);

  const box = logBox(page, 'server.log');
  await expect(box).toHaveCount(1);
  await expect(box.locator('details.attachmentText')).toHaveJSProperty(
    'open',
    false,
  );
  await expect(box.locator('summary')).toBeVisible();
  const copyLog = box.getByRole('button', { name: 'Copy log server.log' });
  await expect(copyLog).toBeVisible();
  await expect(copyLog).not.toHaveAttribute('hidden', '');
  expect(
    requests.every((url) => url.startsWith('file:') || url.startsWith('data:')),
    'no network request',
  ).toBe(true);
});

test('copies the full log from the collapsed disclosure by keyboard, reveals it and opens the screenshot lightbox', async ({
  page,
}) => {
  await stubClipboard(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(reportUrl(report(main).output));
  const panel = page.locator('#incident');
  const box = logBox(page, 'server.log');
  const summary = box.locator('details.attachmentText > summary');
  const copyLog = box.getByRole('button', { name: 'Copy log server.log' });

  await expect(summary).toBeVisible();
  await expect(copyLog).toBeVisible();
  await expect(box.locator('details.attachmentText')).toHaveJSProperty(
    'open',
    false,
  );

  await tabToCopyLog(page, summary, copyLog);
  const focus = await copyLog.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      outlineStyle: style.outlineStyle,
      outlineWidth: Number(style.outlineWidth.replace('px', '')),
    };
  });
  expect(focus.outlineStyle).not.toBe('none');
  expect(focus.outlineWidth).toBeGreaterThanOrEqual(1);

  await page.keyboard.press('Enter');
  await expect(copyLog).toHaveText('Copied');
  await expect(page.locator('#tolkira-copy-live')).toHaveText(
    'Log copied to clipboard.',
  );
  expect(await readClipboard(page)).toBe(LOG_BODY);
  await expect(box.locator('details.attachmentText')).toHaveJSProperty(
    'open',
    false,
  );

  await summary.focus();
  await page.keyboard.press('Enter');
  await expect(box.locator('details.attachmentText')).toHaveJSProperty(
    'open',
    true,
  );
  const pre = box.locator('pre.ansiLog');
  await expect(pre).toBeVisible();
  expect(await pre.textContent()).toBe(LOG_BODY);
  await expect(copyLog).toBeVisible();

  const json = panel.locator('details.attachmentText').filter({
    hasText: 'payload.json',
  });
  await json.locator('summary').click();
  const jsonPre = json.locator('pre');
  await expect(jsonPre).toContainText('"html": "<b>escaped</b>"');
  await expect(jsonPre.locator('b')).toHaveCount(0);

  const shot = panel.locator('.shotButton').first();
  await expect(shot).toBeVisible();
  await shot.click();
  const lightbox = page.locator('#tolkira-lightbox');
  await expect(lightbox).toBeVisible();
  await page.locator('[data-lightbox-close]').click();
  await expect(lightbox).toBeHidden();
  await expect(shot).toBeFocused();
});

test('opens every incident attachment in static reports without wrappers, controls, toggle or scripts', async ({
  page,
}) => {
  await page.goto(reportUrl(report(staticReport).output));
  const panel = page.locator('#incident');

  await expect(panel).toBeVisible();
  const details = panel.locator('details.attachmentText');
  await expect(details).toHaveCount(4);
  for (let index = 0; index < 4; index += 1) {
    await expect(details.nth(index)).toHaveJSProperty('open', true);
  }
  await expect(panel.locator('pre.ansiLog')).toBeVisible();
  await expect(panel.locator('pre.ansiLog')).toContainText('server booted');
  await expect(panel.locator('.shotButton')).toHaveCount(0);
  await expect(panel.locator('img.shot').first()).toBeVisible();
  await expect(panel.locator('.logBox')).toHaveCount(0);
  await expect(panel.locator('.logTools')).toHaveCount(0);
  await expect(page.locator('[data-copy-log]')).toHaveCount(0);
  await expect(page.locator('[data-copy-failure]')).toHaveCount(0);
  await expect(panel.locator('[aria-expanded]')).toHaveCount(0);
  await expect(panel.locator('[aria-controls]')).toHaveCount(0);
  await expect(panel.locator('.detailMeta')).toHaveCount(0);
  await expect(page.locator('script')).toHaveCount(0);
  expect(
    await page
      .locator('details.attachmentText')
      .evaluateAll((nodes) =>
        nodes.every((node) => (node as HTMLDetailsElement).open),
      ),
  ).toBe(true);
});

test('prints expanded detail and attachments, hides copy and toggle controls and restores screen state', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'page.pdf is Chromium-only');
  await page.setViewportSize({ width: 794, height: 1200 });
  await page.goto(reportUrl(report(main).output));
  const panel = page.locator('#incident');
  const toggle = incidentToggle(page);
  const detail = await detailRegion(page, toggle);
  const box = logBox(page, 'server.log');
  const logDetails = box.locator('details.attachmentText');

  await expect(toggle).toBeVisible();
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(detail).toBeHidden();
  await expect(logDetails).toHaveJSProperty('open', false);

  await page.evaluate(() => {
    window.dispatchEvent(new Event('beforeprint'));
  });
  await page.emulateMedia({ media: 'print' });
  await expect(detail).toBeVisible();
  await expect(panel.locator('pre.error').first()).toBeVisible();
  await expect(panel.locator('pre.error').first()).toContainText(
    'at checkout.ts:42',
  );
  await expect(panel.locator('details.attachmentText')).toHaveCount(4);
  await expect(logDetails).toHaveJSProperty('open', true);
  await expect(box.locator('pre.ansiLog')).toBeVisible();
  await expect(panel.locator('img.shot').first()).toBeVisible();
  await expect(panel.locator('.copyLog:visible')).toHaveCount(0);
  await expect(panel.locator('.incidentToggle:visible')).toHaveCount(0);
  await expect(panel.locator('[data-copy-failure]:visible')).toHaveCount(0);
  await expect(panel.locator('[data-copy-log]:visible')).toHaveCount(0);

  const pdf = await page.pdf({
    format: 'A4',
    printBackground: true,
    preferCSSPageSize: true,
  });
  const text = readPdf(pdf).text.replaceAll(/\s+/g, '');
  expect(text).toContain('Whathappened');
  expect(text).toContain('Expected200butgot500');
  expect(text).toContain('serverbooted');
  expect(text).toContain('plainnotes');
  expect(text).not.toContain('Showdetails');
  expect(text).not.toContain('Hidedetails');

  await page.evaluate(() => {
    window.dispatchEvent(new Event('afterprint'));
  });
  await page.emulateMedia({ media: 'screen' });
  await expect(toggle).toBeVisible();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(toggle).toContainText(TOGGLE_EXPAND);
  await expect(detail).toBeHidden();
  await expect(logDetails).toHaveJSProperty('open', false);

  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(toggle).toContainText(TOGGLE_COLLAPSE);
  await expect(logDetails).toHaveJSProperty('open', false);
  await expect(
    box.getByRole('button', { name: 'Copy log server.log' }),
  ).toBeVisible();
});

test.describe('without scripting', () => {
  test.use({ javaScriptEnabled: false });

  test('keeps the default incident detail, error, screenshot and native closed disclosures operable', async ({
    page,
  }) => {
    await page.goto(reportUrl(report(main).output));
    const panel = page.locator('#incident');

    await expect(panel).toBeVisible();
    await expect(panel.locator('.incidentDetail')).toBeVisible();
    await expect(
      panel.getByText('Expected 200 but got 500', { exact: false }).first(),
    ).toBeVisible();
    await expect(panel.locator('img.shot').first()).toBeVisible();
    await expect(page.locator('#incident button[aria-expanded]')).toBeHidden();
    const details = panel.locator('details.attachmentText');
    await expect(details).toHaveCount(4);
    for (let index = 0; index < 4; index += 1) {
      await expect(details.nth(index)).not.toHaveAttribute('open');
    }

    const box = logBox(page, 'server.log');
    await expect(box).toHaveCount(1);
    const logDetails = box.locator('details.attachmentText');
    await expect(logDetails).not.toHaveAttribute('open');
    await expect(box.locator('summary')).toBeVisible();
    await expect(box.locator('[data-copy-log]')).toHaveAttribute('hidden', '');
    await expect(box.locator('[data-copy-log]')).toBeHidden();
    await box.locator('summary').click();
    await expect(logDetails).toHaveAttribute('open', '');
    await expect(logDetails.locator('pre.ansiLog')).toBeVisible();
    await expect(logDetails.locator('pre.ansiLog')).toContainText(
      'server booted',
    );

    const payload = panel.locator('details.attachmentText').filter({
      hasText: 'payload.json',
    });
    await payload.locator('summary').click();
    await expect(payload.locator('pre')).toContainText('"ok": true');

    const copyFailure = panel.locator('[data-copy-failure]');
    await expect(copyFailure).toBeAttached();
    await copyFailure.click();
    await expect(copyFailure).toHaveText('Copy failure');
  });
});

test('keeps S24 filters, S25 toggle state and deep links, and baseline change filtering working', async ({
  page,
}) => {
  await page.goto(reportUrl(report(main).output));
  const panel = page.locator('#incident');
  const toggle = incidentToggle(page);
  const detail = await detailRegion(page, toggle);
  const search = page.locator('input[data-search]');

  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(detail).toBeHidden();
  await search.fill('checkout receipt');
  await expect(panel).toBeHidden();
  await expect(page.locator('#scenario-1-1')).toBeHidden();
  await search.fill('');
  await expect(panel).toBeVisible();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(detail).toBeHidden();

  const failedChip = page.locator('button.filter[data-filter-status="failed"]');
  await failedChip.click();
  await expect(panel).toBeHidden();
  await failedChip.click();
  await expect(panel).toBeVisible();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');

  await page.goto(reportUrl(report(main).output));
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await page.evaluate(() => {
    location.hash = '#incident';
  });
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(detail).toBeVisible();

  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  const rowLink = page.locator('#scenario-1-1 a[href="#incident"]');
  await rowLink.focus();
  await rowLink.press('Enter');
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(panel).toBeFocused();

  await page.goto(reportUrl(report(baselineReport).output, '?change=fixed'));
  const baselineRow = page.locator(
    '[data-scenario][data-scenario-name="pays an invoice"]',
  );
  const baselinePanel = page.locator('#incident');
  const change = page.locator('select[data-change-filter]');
  await expect(baselineRow).toHaveCount(1);
  await expect(baselineRow).toHaveAttribute('data-change', 'new-failure');
  await expect(baselineRow).toBeHidden();
  await expect(baselinePanel).toBeHidden();
  await expect(change).toHaveValue('fixed');
  await change.selectOption('all');
  await expect(baselineRow).toBeVisible();
  await expect(baselinePanel).toBeVisible();
});

test('renders German density labels, plural and log copy feedback and omits the triage lead reason', async ({
  page,
}) => {
  await stubClipboard(page);
  await page.goto(reportUrl(report(german).output));
  const panel = page.locator('#incident');

  await expect(
    panel.getByRole('heading', { name: 'Was passiert ist', level: 2 }),
  ).toBeVisible();
  await expect(panel).toContainText('Lauf fehlgeschlagen');
  await expect(panel).toContainText('Erster Fehler:');
  await expect(panel).toContainText('1 weiterer Zwischenfall in der Liste');
  await expect(panel).toContainText('2 Schritte');
  await expect(incidentToggle(page)).toContainText(GERMAN_TOGGLE_COLLAPSE);
  await expect(incidentToggle(page)).toHaveAccessibleName(/Details ausblenden/);
  await expect(page.locator('#scenario-1-1 a[href="#incident"]')).toHaveText(
    'Oben angezeigt',
  );
  const triage = page.locator('[data-triage]');
  await expect(triage.locator('.triageReason')).toHaveCount(0);
  await expect(triage).not.toContainText('Erster Fehler:');

  const box = logBox(page, 'kasse.log');
  await expect(box).toHaveCount(1);
  const logDetails = box.locator('details.attachmentText');
  await expect(logDetails).toHaveJSProperty('open', false);
  await expect(box.locator('summary')).toBeVisible();
  const copyLog = box.getByRole('button', {
    name: 'Protokoll kasse.log kopieren',
  });
  await expect(copyLog).toBeVisible();
  await copyLog.click();
  await expect(copyLog).toHaveText('Kopiert');
  await expect(page.locator('#tolkira-copy-live')).toHaveText(
    'Protokoll in die Zwischenablage kopiert.',
  );
  expect(await readClipboard(page)).toBe(LOG_BODY);
  await box.locator('summary').click();
  await expect(logDetails).toHaveJSProperty('open', true);
  await expect(logDetails.locator('pre.ansiLog')).toBeVisible();
});

test('keeps the log summary, copy control and cause readable without overflow at 320px, 200% text and dark mode in both locales', async ({
  page,
}) => {
  const cases = [
    {
      name: 'English',
      file: report(main),
      logName: 'server.log',
      copyName: 'Copy log server.log',
      cause: 'First failure:',
    },
    {
      name: 'German',
      file: report(german),
      logName: 'kasse.log',
      copyName: 'Protokoll kasse.log kopieren',
      cause: 'Erster Fehler:',
    },
  ];
  for (const entry of cases) {
    await test.step(entry.name, async () => {
      await page.emulateMedia({ colorScheme: 'dark' });
      await page.setViewportSize({ width: 320, height: 700 });
      await page.goto(reportUrl(entry.file.output));
      const panel = page.locator('#incident');
      const box = logBox(page, entry.logName);
      const summary = box.locator('details.attachmentText > summary');
      const copyLog = box.getByRole('button', { name: entry.copyName });
      await page.evaluate(() => {
        document.documentElement.style.fontSize = '32px';
      });

      await expect(panel).toBeVisible();
      await expect(panel).toContainText(entry.cause);
      await expect(summary).toBeVisible();
      await expect(copyLog).toBeVisible();
      expect(await documentOverflow(page)).toBeLessThanOrEqual(1);
      const readBoxes = () =>
        page.evaluate(() => {
          const rect = (selector: string) => {
            const element = document.querySelector(selector);
            if (!element) return null;
            const bounds = element.getBoundingClientRect();
            return {
              left: bounds.left,
              right: bounds.right,
              top: bounds.top,
              bottom: bounds.bottom,
            };
          };
          return {
            box: rect('.logBox'),
            summary: rect('.logBox summary'),
            button: rect('.logBox .copyLog'),
            cause: rect('.incidentCause'),
          };
        });
      const closed = await readBoxes();
      expect(closed.box).not.toBeNull();
      expect(closed.summary).not.toBeNull();
      expect(closed.button).not.toBeNull();
      expect(closed.cause).not.toBeNull();
      expect(closed.box!.left).toBeGreaterThanOrEqual(-1);
      expect(closed.box!.right).toBeLessThanOrEqual(321);
      expect(closed.summary!.right).toBeLessThanOrEqual(321);
      expect(closed.button!.right).toBeLessThanOrEqual(321);
      expect(closed.cause!.left).toBeGreaterThanOrEqual(-1);
      expect(closed.cause!.right).toBeLessThanOrEqual(321);
      const overlap = !(
        closed.button!.left >= closed.summary!.right - 1 ||
        closed.button!.right <= closed.summary!.left + 1 ||
        closed.button!.top >= closed.summary!.bottom - 1 ||
        closed.button!.bottom <= closed.summary!.top + 1
      );
      expect(overlap).toBe(false);

      await tabToCopyLog(page, summary, copyLog);
      const focus = await copyLog.evaluate((element) => {
        const style = getComputedStyle(element);
        return {
          outlineStyle: style.outlineStyle,
          outlineWidth: Number(style.outlineWidth.replace('px', '')),
        };
      });
      expect(focus.outlineStyle).not.toBe('none');
      expect(focus.outlineWidth).toBeGreaterThanOrEqual(1);
      expect(await contrast(page, '.logBox .copyLog')).toBeGreaterThanOrEqual(
        4.5,
      );
      expect(await contrast(page, '#incident')).toBeGreaterThanOrEqual(4.5);

      const toggle = incidentToggle(page);
      const detail = await detailRegion(page, toggle);
      const live = page.locator('#tolkira-live');
      const search = page.locator('input[data-search]');
      const filterState = () =>
        page
          .locator('button.filter')
          .evaluateAll((nodes) =>
            nodes.map((node) => node.getAttribute('aria-pressed')),
          );
      const stateBefore = {
        expanded: await toggle.getAttribute('aria-expanded'),
        live: await live.textContent(),
        search: await search.inputValue(),
        filters: await filterState(),
        url: page.url(),
      };
      expect(stateBefore.expanded).toBe('true');
      if (stateBefore.live === null) throw new Error('live count missing');

      await summary.click();
      await expect(box.locator('details.attachmentText')).toHaveJSProperty(
        'open',
        true,
      );
      await expect(box.locator('pre.ansiLog')).toBeVisible();
      await expect(copyLog).toBeVisible();
      expect(await documentOverflow(page)).toBeLessThanOrEqual(1);
      const opened = await readBoxes();
      expect(opened.box!.right).toBeLessThanOrEqual(321);
      expect(opened.button!.right).toBeLessThanOrEqual(321);
      expect(opened.cause!.right).toBeLessThanOrEqual(321);
      await expect(panel).toBeVisible();
      await expect(detail).toBeVisible();
      await expect(toggle).toHaveAttribute('aria-expanded', 'true');
      await expect(live).toHaveText(stateBefore.live);
      await expect(search).toHaveValue(stateBefore.search);
      expect(await filterState()).toEqual(stateBefore.filters);
      expect(page.url()).toBe(stateBefore.url);

      await summary.click();
      await expect(box.locator('details.attachmentText')).toHaveJSProperty(
        'open',
        false,
      );
      await expect(panel).toBeVisible();
      await expect(detail).toBeVisible();
      await expect(toggle).toHaveAttribute('aria-expanded', 'true');
      await expect(live).toHaveText(stateBefore.live);
      await expect(search).toHaveValue(stateBefore.search);
      expect(await filterState()).toEqual(stateBefore.filters);
      expect(page.url()).toBe(stateBefore.url);
    });
  }
});
