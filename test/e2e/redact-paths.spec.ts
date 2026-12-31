import { expect, test, type Page } from '@playwright/test';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { runCli } from '../../src/cli.js';
import {
  FEATURE_URI,
  LOG_ATTACHMENT,
  REDACTED_EARLIER_MESSAGE,
  REDACTED_HOOK_MESSAGE,
  REDACTED_RUN_HOOK_MESSAGE,
  REDACTED_STEP_MESSAGE,
  SCENARIO_NAME,
  SYSTEM_OUT_ATTACHMENT,
  writeRedactionFixture,
} from '../helpers/redact-fixtures.js';
import {
  readClipboard,
  readPdf,
  removeReport,
  reportUrl,
  stubClipboard,
  writeReport,
  type ReportFile,
} from './helpers.js';

const TITLE = 'Redaction E2E';

interface RedactedReport extends ReportFile {
  inputDir: string;
}

async function writeRedactionReport(
  redact: boolean,
  extraArgs: string[] = [],
): Promise<RedactedReport> {
  const inputDir = await mkdtemp(
    path.join(tmpdir(), 'tolkira-redact-e2e-input-'),
  );
  try {
    const input = await writeRedactionFixture(inputDir);
    const report = await writeReport(
      [input],
      TITLE,
      'tolkira-redact-e2e-',
      '',
      redact ? [...extraArgs, '--redact-paths'] : extraArgs,
    );
    return { inputDir, ...report };
  } catch (error) {
    await removeReport(inputDir);
    throw error;
  }
}

async function dispose(report: RedactedReport): Promise<void> {
  await removeReport(report.dir);
  await removeReport(report.inputDir);
}

function pageOverflow(page: Page): Promise<number> {
  return page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
}

async function openAttachment(page: Page, fileName: string): Promise<void> {
  const details = page
    .locator('details.attachmentText')
    .filter({ hasText: fileName });
  const count = await details.count();
  expect(count, fileName).toBeGreaterThan(0);
  for (let index = 0; index < count; index += 1) {
    const item = details.nth(index);
    if (
      !(await item.evaluate((element) => (element as HTMLDetailsElement).open))
    ) {
      await item.locator('summary').click();
    }
    await expect(item).toHaveJSProperty('open', true);
  }
}

test('keeps raw producer paths by default and redacts visible text, attachments and search with --redact-paths', async ({
  page,
}) => {
  const raw = await writeRedactionReport(false);
  const redacted = await writeRedactionReport(true);

  try {
    await page.goto(reportUrl(raw.output));
    await openAttachment(page, SYSTEM_OUT_ATTACHMENT.fileName);
    await openAttachment(page, LOG_ATTACHMENT.fileName);
    const rawSearch = await page
      .locator(`[data-scenario-name="${SCENARIO_NAME}"]`)
      .getAttribute('data-search');
    expect(rawSearch).toContain('/home/alice/proj/steps/login.js:18:9');
    expect(rawSearch).toContain('C:\\Users\\alice\\proj\\steps\\login.js:18:9');
    const rawVisible = await page.locator('body').innerText();
    expect(rawVisible).toContain('/home/alice/proj/steps/login.js:18:9');
    expect(rawVisible).toContain(
      'C:\\Users\\alice\\proj\\steps\\login.js:18:9',
    );
    expect(rawVisible).toContain('Before hook failed: /home/alice');
    expect(rawVisible).toContain('/home/alice/proj/support/hooks.js:3:1');
    expect(rawVisible).toContain(
      'C:\\Users\\alice\\proj\\support\\teardown.js:7:2',
    );
    expect(rawVisible).toContain(SYSTEM_OUT_ATTACHMENT.rawText);
    expect(rawVisible).toContain(LOG_ATTACHMENT.rawText);
    const rawBody = await page.locator('body').textContent();
    expect(rawBody).toContain(
      'Error: first attempt failed at /home/alice/proj/retry/upload.js:4:5',
    );

    const rawInput = page.locator('input[data-search]');
    await rawInput.fill('alice');
    await expect(
      page.locator(`[data-scenario-name="${SCENARIO_NAME}"]:visible`),
    ).toHaveCount(1);
    await expect(page.locator('#empty-results')).toBeHidden();

    await page.goto(reportUrl(redacted.output));
    await openAttachment(page, SYSTEM_OUT_ATTACHMENT.fileName);
    await openAttachment(page, LOG_ATTACHMENT.fileName);
    const redactedSearch = await page
      .locator(`[data-scenario-name="${SCENARIO_NAME}"]`)
      .getAttribute('data-search');
    expect(redactedSearch).toContain('proj/steps/login.js:18:9');
    expect(redactedSearch).toContain('Before hook failed: [redacted-path]');
    expect(redactedSearch).toContain(FEATURE_URI);
    expect(redactedSearch).not.toContain('/home/alice');
    expect(redactedSearch).not.toContain('C:\\Users\\alice');
    expect(redactedSearch).not.toContain('alice');

    const redactedVisible = await page.locator('body').innerText();
    expect(redactedVisible).toContain(REDACTED_STEP_MESSAGE);
    expect(redactedVisible).toContain(REDACTED_HOOK_MESSAGE);
    expect(redactedVisible).toContain(REDACTED_RUN_HOOK_MESSAGE);
    expect(redactedVisible).toContain(SYSTEM_OUT_ATTACHMENT.redactedText);
    expect(redactedVisible).toContain(LOG_ATTACHMENT.redactedText);
    const redactedBody = await page.locator('body').textContent();
    expect(redactedBody).toContain(REDACTED_EARLIER_MESSAGE);
    for (const rawValue of [
      '/home/alice',
      'C:\\Users\\alice',
      'file:///home/alice',
      'alice',
    ]) {
      expect(redactedVisible, rawValue).not.toContain(rawValue);
      expect(redactedBody, rawValue).not.toContain(rawValue);
    }
    await expect(page.locator('pre.error').first()).toBeVisible();
    await expect(
      page.locator('details.attachmentText').filter({ hasText: 'server.log' }),
    ).toBeVisible();
    await expect(
      page.locator('summary', {
        hasText: /^system-out\.txt \(text\/plain\)$/,
      }),
    ).toBeVisible();

    const redactedInput = page.locator('input[data-search]');
    await redactedInput.fill('alice');
    await expect(page.locator('#empty-results')).toBeVisible();
    await expect(page.locator('[data-scenario]:visible')).toHaveCount(0);
    await redactedInput.fill(FEATURE_URI);
    await expect(
      page.locator(`[data-scenario-name="${SCENARIO_NAME}"]:visible`),
    ).toHaveCount(1);
    await expect(page.locator('#empty-results')).toBeHidden();
  } finally {
    await dispose(raw);
    await dispose(redacted);
  }
});

test('copies redacted failure and log text to the clipboard', async ({
  page,
}) => {
  await stubClipboard(page);
  const report = await writeRedactionReport(true);

  try {
    await page.goto(reportUrl(report.output));
    const copyFailure = page.locator('#incident [data-copy-failure]');
    await expect(copyFailure).toBeVisible();
    await copyFailure.click();
    await expect(copyFailure).toHaveText('Copied');
    const failureText = await readClipboard(page);
    expect(failureText).toContain('Error: login failed');
    expect(failureText).toContain('proj/steps/login.js:18:9');
    expect(failureText).not.toContain('/home/alice');
    expect(failureText).not.toContain('C:\\Users\\alice');
    expect(failureText).not.toContain('alice');

    const logBox = page.locator('.logBox').filter({ hasText: 'server.log' });
    const logDetails = logBox.locator('details.attachmentText');
    await expect(logBox).toHaveCount(1);
    await expect(logDetails).toHaveCount(1);
    await expect(logDetails).toBeVisible();
    const copyLog = logBox.locator('[data-copy-log]');
    await expect(copyLog).toBeVisible();
    await copyLog.click();
    await expect(copyLog).toHaveText('Copied');
    const logText = await readClipboard(page);
    expect(logText).toContain('proj/server.js:1:1 -> proj/server.js:2:2');
    expect(logText).not.toContain('/home/alice');
    expect(logText).not.toContain('C:\\Users\\alice');
    expect(logText).not.toContain('alice');
  } finally {
    await dispose(report);
  }
});

test.describe('redacted static report without scripting', () => {
  test.use({ javaScriptEnabled: false });

  test('shows redacted text and no copy controls', async ({ page }) => {
    const report = await writeRedactionReport(true, ['--static']);

    try {
      await page.goto(reportUrl(report.output));
      const body = page.locator('body');
      await expect(body).toContainText('proj/steps/login.js:18:9');
      await expect(body).toContainText('[redacted-path]');
      await expect(body).toContainText('proj/support/teardown.js:7:2');
      await expect(body).toContainText('proj/retry/upload.js:4:5');
      await expect(body).toContainText('proj/logs/app.log:11');
      await expect(body).toContainText(
        'proj/server.js:1:1 -> proj/server.js:2:2',
      );
      const text = await body.innerText();
      expect(text).not.toContain('/home/alice');
      expect(text).not.toContain('C:\\Users\\alice');
      expect(text).not.toContain('alice');
      await expect(page.locator('[data-copy-failure]')).toHaveCount(0);
      await expect(page.locator('[data-copy-log]')).toHaveCount(0);
      await expect(page.locator('script')).toHaveCount(0);
    } finally {
      await dispose(report);
    }
  });
});

test('keeps redacted content visible in print output', async ({ page }) => {
  const report = await writeRedactionReport(true);

  try {
    await page.goto(reportUrl(report.output));
    await page.evaluate(() => {
      window.dispatchEvent(new Event('beforeprint'));
    });
    await page.emulateMedia({ media: 'print' });

    const errors = page.locator('pre.error');
    const errorCount = await errors.count();
    expect(errorCount).toBeGreaterThanOrEqual(3);
    for (let index = 0; index < errorCount; index += 1) {
      await expect(errors.nth(index)).toBeVisible();
      const text = await errors.nth(index).innerText();
      expect(text).not.toContain('/home/alice');
      expect(text).not.toContain('alice');
    }
    await expect(page.locator('#incident')).toBeVisible();
    await expect(
      page
        .locator('details.attachmentText pre')
        .filter({ hasText: 'proj/server.js:1:1 -> proj/server.js:2:2' }),
    ).toBeVisible();
    const printed = await page.locator('body').innerText();
    expect(printed).toContain('proj/steps/login.js:18:9');
    expect(printed).toContain('[redacted-path]');
    expect(printed).not.toContain('/home/alice');
    expect(printed).not.toContain('C:\\Users\\alice');
    expect(printed).not.toContain('alice');

    await page.evaluate(() => {
      window.dispatchEvent(new Event('afterprint'));
    });
    await page.emulateMedia({ media: 'screen' });
  } finally {
    await dispose(report);
  }
});

test('keeps the 320 px 200% text layout unchanged between default and redacted reports', async ({
  page,
}) => {
  const raw = await writeRedactionReport(false);
  const redacted = await writeRedactionReport(true);

  try {
    const metrics: Array<{
      overflow: number;
      rootFont: string;
      incidentWidth: number;
      headWidth: number;
      rowWidth: number;
    }> = [];
    for (const report of [raw, redacted]) {
      await page.setViewportSize({ width: 320, height: 700 });
      await page.goto(reportUrl(report.output));
      await page.evaluate(() => {
        document.documentElement.style.fontSize = '32px';
      });
      await expect(page.locator('#incident')).toBeVisible();
      await expect(
        page.locator('#incident details.attachmentText').first(),
      ).toBeVisible();
      const state = await page.evaluate(() => {
        const rect = (selector: string): number =>
          document.querySelector(selector)?.getBoundingClientRect().width ?? 0;
        return {
          overflow: document.documentElement.scrollWidth - window.innerWidth,
          rootFont: getComputedStyle(document.documentElement).fontSize,
          incidentWidth: rect('#incident'),
          headWidth: rect('#report-view .runHead'),
          rowWidth: rect('[data-scenario]'),
        };
      });
      expect(
        state.overflow,
        '320 px at 200% text overflow',
      ).toBeLessThanOrEqual(1);
      expect(state.rootFont).toBe('32px');
      expect(state.incidentWidth).toBeGreaterThan(0);
      expect(state.headWidth).toBeGreaterThan(0);
      expect(state.rowWidth).toBeGreaterThan(0);
      metrics.push(state);
    }
    const baselineMetrics = metrics[0]!;
    const redactedMetrics = metrics[1]!;
    expect(
      Math.abs(redactedMetrics.incidentWidth - baselineMetrics.incidentWidth),
    ).toBeLessThanOrEqual(1);
    expect(
      Math.abs(redactedMetrics.headWidth - baselineMetrics.headWidth),
    ).toBeLessThanOrEqual(1);
    expect(
      Math.abs(redactedMetrics.rowWidth - baselineMetrics.rowWidth),
    ).toBeLessThanOrEqual(1);
    expect(await pageOverflow(page)).toBeLessThanOrEqual(1);
  } finally {
    await dispose(raw);
    await dispose(redacted);
  }
});

test('writes a redacted PDF archive without raw producer paths', async ({
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'the PDF engine is Chromium');
  test.setTimeout(120_000);
  const inputDir = await mkdtemp(
    path.join(tmpdir(), 'tolkira-redact-pdf-input-'),
  );
  const outputDir = await mkdtemp(path.join(tmpdir(), 'tolkira-redact-pdf-'));
  try {
    const input = await writeRedactionFixture(inputDir);
    const pdf = path.join(outputDir, 'run.pdf');
    let stderr = '';
    const code = await runCli(
      [input, '--pdf', pdf, '--redact-paths', '--title', 'Redaction PDF'],
      {
        stdout: () => undefined,
        stderr: (text) => {
          stderr += text;
        },
      },
    );
    expect(code, stderr).toBe(0);
    const info = readPdf(await readFile(pdf));
    const text = info.text.replaceAll(/\s+/g, '');
    expect(text).toContain('proj/steps/login.js:18:9');
    expect(text).toContain('[redacted-path]');
    expect(text).not.toContain('/home/alice');
    expect(text).not.toContain('Usersalice');
    expect(text).not.toContain('alice');
  } finally {
    await rm(inputDir, { recursive: true, force: true });
    await rm(outputDir, { recursive: true, force: true });
  }
});
