import { createHash } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { renderEmail, type EmailOptions } from '../../src/email.js';
import { summarizeReport } from '../../src/index.js';
import {
  SUMMARY_SCHEMA_VERSION,
  type ReportSummary,
  type StatusCounts,
  type SummaryScenario,
  type SummaryStep,
} from '../../src/summary.js';
import { fixturePath, legacyFixture } from '../helpers/fixtures.js';
import {
  REDACTED_HOOK_MESSAGE,
  writeRedactionFixture,
} from '../helpers/redact-fixtures.js';

const FIXED_NOW = new Date('2026-11-20T09:30:00.000Z');
const FIXED_TITLE = 'Redaction synthetic';

const EMAIL_DEFAULT_BYTES = 4798;
const EMAIL_DEFAULT_SHA =
  '6ee9cb86fd0cbb2033b33b9c5f5bad1e62493e60ec4748e222a9a1d22b5e6a2a';
const EMAIL_ERRORS_DEFAULT_BYTES = 4967;
const EMAIL_ERRORS_DEFAULT_SHA =
  '3579bcb037ab5003e0885d27d2609ffea9f087cf41964104ca3ca8279d39a954';

const dirs: string[] = [];

afterEach(async () => {
  await Promise.all(
    dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  );
});

async function tempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), 'tolkira-redact-email-'));
  dirs.push(dir);
  return dir;
}

function withRedactPaths<T extends object>(options: T, value: unknown): T {
  return { ...options, redactPaths: value };
}

function sha256(value: string | Uint8Array): string {
  return createHash('sha256').update(value).digest('hex');
}

function plainText(html: string): string {
  return html
    .replaceAll(/<style\b[\s\S]*?<\/style>/gi, ' ')
    .replaceAll(/<[^>]*>/g, ' ')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
    .replaceAll('&middot;', '·')
    .replaceAll('&amp;', '&')
    .replaceAll(/\s+/g, ' ')
    .trim();
}

function counts(
  values: Partial<Omit<StatusCounts, 'total'>> = {},
): StatusCounts {
  const merged = {
    passed: 0,
    failed: 0,
    skipped: 0,
    pending: 0,
    undefined: 0,
    ambiguous: 0,
    unknown: 0,
    ...values,
  };
  return {
    total:
      merged.passed +
      merged.failed +
      merged.skipped +
      merged.pending +
      merged.undefined +
      merged.ambiguous +
      merged.unknown,
    ...merged,
  };
}

function step(status: SummaryStep['status'], message?: string): SummaryStep {
  return {
    keyword: 'Given ',
    text: 'a failing step',
    status,
    durationMs: 0,
    ...(message === undefined ? {} : { message }),
  };
}

function summaryFor(message: string): ReportSummary {
  const scenario: SummaryScenario = {
    name: 'fails with a synthetic path',
    uri: 'features/redaction.feature',
    feature: 'Redaction feature',
    status: 'failed',
    executed: true,
    durationMs: 0,
    attempt: 0,
    tags: [],
    attachments: 0,
    steps: [step('failed', message)],
  };
  return {
    schemaVersion: SUMMARY_SCHEMA_VERSION,
    status: 'failed',
    durationMs: 0,
    counts: {
      features: 1,
      scenarios: counts({ failed: 1 }),
      steps: counts({ failed: 1 }),
    },
    attachments: { total: 0, bytes: 0 },
    scenarios: [scenario],
  };
}

describe('email path-redacted snippets', () => {
  it('redacts snippets only with includeErrors and redactPaths and stays escaped', async () => {
    const dir = await tempDir();
    const file = await writeRedactionFixture(dir);
    const raw = await summarizeReport(file);
    const options: EmailOptions = {
      title: FIXED_TITLE,
      reportName: 'report.html',
      accent: '#1b5e20',
      now: FIXED_NOW,
    };
    const redactedHtml = renderEmail(
      raw,
      withRedactPaths({ ...options, includeErrors: true }, true),
    );
    const text = plainText(redactedHtml);

    expect(text).toContain('Error: Before hook failed: [redacted-path]');
    expect(text).toContain('proj/support/hooks.js:3:1');
    expect(redactedHtml).toContain('[redacted-path]');
    expect(redactedHtml).not.toContain('/home/alice');
    expect(redactedHtml).not.toContain('alice');
    expect(redactedHtml).not.toMatch(/<(?:script|img|a|link)\b/i);
    expect(redactedHtml).not.toMatch(/\bhref\s*=/i);

    const defaultHtml = renderEmail(raw, { ...options, includeErrors: true });
    const defaultText = plainText(defaultHtml);
    expect(defaultText).toContain('/home/alice');
    expect(defaultText).toContain('proj/support/hooks.js:3:1');
    expect(defaultText).not.toContain('[redacted-path]');
    expect(Buffer.byteLength(defaultHtml, 'utf8')).toBe(
      EMAIL_ERRORS_DEFAULT_BYTES,
    );
    expect(sha256(defaultHtml)).toBe(EMAIL_ERRORS_DEFAULT_SHA);
    expect(
      renderEmail(
        raw,
        withRedactPaths({ ...options, includeErrors: true }, false),
      ),
    ).toBe(defaultHtml);
    expect(
      renderEmail(
        raw,
        withRedactPaths({ ...options, includeErrors: true }, undefined),
      ),
    ).toBe(defaultHtml);
  });

  it('keeps default email bytes unchanged with redaction disabled or snippets off', async () => {
    const dir = await tempDir();
    const file = await writeRedactionFixture(dir);
    const summary = await summarizeReport(file);
    const options: EmailOptions = {
      title: FIXED_TITLE,
      reportName: 'report.html',
      accent: '#1b5e20',
      now: FIXED_NOW,
    };
    const base = renderEmail(summary, options);

    expect(Buffer.byteLength(base, 'utf8')).toBe(EMAIL_DEFAULT_BYTES);
    expect(sha256(base)).toBe(EMAIL_DEFAULT_SHA);
    expect(renderEmail(summary, withRedactPaths(options, false))).toBe(base);
    expect(renderEmail(summary, withRedactPaths(options, undefined))).toBe(
      base,
    );
    expect(
      renderEmail(
        summary,
        withRedactPaths({ ...options, includeErrors: false }, true),
      ),
    ).toBe(base);
    expect(renderEmail(summary, withRedactPaths(options, true))).toBe(base);
  });

  it('keeps existing default email baseline pins unchanged', async () => {
    const screenshot = await summarizeReport(
      fixturePath('messages', 'screenshot.ndjson'),
    );
    const screenshotHtml = renderEmail(screenshot, {
      title: 'S15 default',
      reportName: 'report.html',
      accent: '#1b5e20',
      now: FIXED_NOW,
    });
    expect(sha256(screenshotHtml)).toBe(
      '7c3f0e34f4f4890043318092550857e3da8ab281cc7d6036d9aa1b4f61246592',
    );
    const fixtureSummary = await summarizeReport(
      legacyFixture('email-errors-s16.json'),
    );
    const fixtureHtml = renderEmail(fixtureSummary, {
      title: 'Email errors',
      now: FIXED_NOW,
    });
    expect(sha256(fixtureHtml)).toBe(
      'eaf6e2a35801f91a513595317815c1d2f4efeb21d66d3db55b08190bacb6e24c',
    );
  });

  it('validates non-boolean redactPaths before rendering and names redactPaths', () => {
    const summary = summaryFor('plain failure');
    const invalid: unknown[] = [
      null,
      0,
      1,
      'true',
      'false',
      '',
      {},
      [],
      [true],
      Number.NaN,
      () => true,
    ];
    for (const value of invalid) {
      for (const includeErrors of [true, false]) {
        const label = `redactPaths ${JSON.stringify(value)} on ${String(includeErrors)}`;
        expect(
          () =>
            renderEmail(
              summary,
              withRedactPaths({ now: FIXED_NOW, includeErrors }, value),
            ),
          label,
        ).toThrow('Invalid redactPaths: use true or false.');
      }
    }
  });

  it('is idempotent on an already redacted summary', async () => {
    const dir = await tempDir();
    const file = await writeRedactionFixture(dir);
    const raw = await summarizeReport(file);
    const redacted = await summarizeReport(file, withRedactPaths({}, true));
    const baseOptions: EmailOptions = {
      title: FIXED_TITLE,
      reportName: 'report.html',
      accent: '#1b5e20',
      now: FIXED_NOW,
      includeErrors: true,
    };
    const fromRaw = renderEmail(raw, withRedactPaths(baseOptions, true));
    const fromRedacted = renderEmail(
      redacted,
      withRedactPaths(baseOptions, true),
    );
    const fromRedactedDefault = renderEmail(redacted, baseOptions);

    expect(fromRaw).toBe(fromRedacted);
    expect(fromRedactedDefault).toBe(fromRaw);
    expect(plainText(fromRedacted)).toContain(REDACTED_HOOK_MESSAGE);
    expect(plainText(fromRedacted)).not.toContain('/home/alice');
  });

  it('redacts mixed drive and file URL tokens in one snippet', () => {
    const summary = summaryFor(
      'Error at C:\\Users\\alice\\proj\\app.js:1 and file:///home/alice/proj/lib.js:2 plus /home/alice',
    );
    const html = renderEmail(summary, {
      includeErrors: true,
      redactPaths: true,
      now: FIXED_NOW,
    });
    const text = plainText(html);

    expect(text).toContain(
      'Error: Error at proj/app.js:1 and proj/lib.js:2 plus [redacted-path]',
    );
    expect(html).not.toContain('/home/alice');
    expect(html).not.toContain('C:\\Users\\alice');
    expect(html).not.toContain('file://');
    expect(html).not.toContain('alice');
    expect(text).not.toContain('&#');
  });

  it('redacts before the 200-code-point cap', () => {
    const raw = `/home/alice/proj/${'x'.repeat(180)} TAIL`;
    const summary = summaryFor(raw);
    const html = renderEmail(
      summary,
      withRedactPaths({ includeErrors: true, now: FIXED_NOW }, true),
    );
    const text = plainText(html);

    expect(text).toContain(`Error: proj/${'x'.repeat(180)} TAIL`);
    expect(text).not.toContain('/home/alice');
    expect(text).not.toContain('…');
    expect(html).not.toContain('alice');
  });
});
