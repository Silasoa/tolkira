import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { renderEmail, type EmailOptions } from '../../src/email.js';
import {
  renderEmail as exportedRenderEmail,
  summarizeReport,
} from '../../src/index.js';
import {
  SUMMARY_SCHEMA_VERSION,
  type ReportSummary,
  type StatusCounts,
  type SummaryScenario,
  type SummaryStatus,
  type SummaryStep,
} from '../../src/summary.js';
import { fixturePath, legacyFixture } from '../helpers/fixtures.js';

const NOW = new Date('2026-11-20T09:30:00.000Z');
const ERROR_LABEL = 'Error';
const DEFAULT_FIXTURE_SHA256 =
  '74fb89bbf30a79ee9c399c58260d13dfa5cbb881253ad9eff8ad4ef7def80f0e';

function statusCounts(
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

function buildSummary(partial: Partial<ReportSummary> = {}): ReportSummary {
  return {
    schemaVersion: SUMMARY_SCHEMA_VERSION,
    status: 'failed',
    durationMs: 0,
    counts: {
      features: 0,
      scenarios: statusCounts(),
      steps: statusCounts(),
    },
    attachments: { total: 0, bytes: 0 },
    scenarios: [],
    ...partial,
  };
}

function buildScenario(input: {
  name: string;
  feature?: string;
  status?: SummaryStatus;
  durationMs?: number;
  steps?: SummaryStep[];
}): SummaryScenario {
  return {
    name: input.name,
    uri: 'features/s16.feature',
    feature: input.feature ?? 'Email errors feature',
    status: input.status ?? 'failed',
    executed: true,
    durationMs: input.durationMs ?? 0,
    attempt: 0,
    tags: [],
    attachments: 0,
    steps: input.steps ?? [],
  };
}

function step(
  status: SummaryStatus,
  message?: string,
  extras: Partial<SummaryStep> = {},
): SummaryStep {
  return {
    keyword: 'Given ',
    text: 'step text',
    status,
    durationMs: 0,
    ...(message === undefined ? {} : { message }),
    ...extras,
  };
}

function summaryFrom(
  scenarios: SummaryScenario[],
  status: SummaryStatus = 'failed',
): ReportSummary {
  const counts: Partial<Record<SummaryStatus, number>> = {};
  for (const scenario of scenarios) {
    counts[scenario.status] = (counts[scenario.status] ?? 0) + 1;
  }
  return buildSummary({
    status,
    counts: {
      features: new Set(scenarios.map((scenario) => scenario.feature)).size,
      scenarios: statusCounts(counts),
      steps: statusCounts(counts),
    },
    scenarios,
  });
}

// Keep the Red tree typechecking until EmailOptions declares includeErrors.
function withIncludeErrors(
  value: unknown,
  options: EmailOptions = {},
): EmailOptions {
  return { ...options, includeErrors: value } as unknown as EmailOptions;
}

function render(summary: ReportSummary, options: EmailOptions = {}): string {
  return renderEmail(summary, { now: NOW, ...options });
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

function sha256(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

function thrownBy(action: () => unknown): Error {
  try {
    action();
  } catch (error) {
    if (error instanceof Error) return error;
    throw error;
  }
  throw new Error('expected renderEmail to throw');
}

function hasHostileControls(value: string): boolean {
  for (const character of value) {
    const code = character.codePointAt(0) ?? 0;
    const c0 =
      code <= 0x08 ||
      code === 0x0b ||
      code === 0x0c ||
      (code >= 0x0e && code <= 0x1f);
    const c1 = code === 0x7f || (code >= 0x80 && code <= 0x9f);
    const bidi =
      code === 0x061c ||
      code === 0x200e ||
      code === 0x200f ||
      (code >= 0x202a && code <= 0x202e) ||
      (code >= 0x2066 && code <= 0x2069);
    if (c0 || c1 || bidi) return true;
  }
  return false;
}

function labelCount(text: string, label = ERROR_LABEL): number {
  return (text.match(new RegExp(`\\b${label}\\b`, 'g')) ?? []).length;
}

function longSnippet(summary: ReportSummary, options: EmailOptions = {}) {
  return plainText(render(summary, withIncludeErrors(true, options))).trim();
}

describe('S16 email opt-in error snippets API', () => {
  it('declares includeErrors?: boolean, rejects non-boolean values before rendering and exports renderEmail with the same behavior', async () => {
    const source = await readFile(
      new URL('../../src/email.ts', import.meta.url),
      'utf8',
    );
    const emailOptionsBlock =
      /export interface EmailOptions \{([\s\S]*?)\n\}/.exec(source)?.[1] ?? '';
    expect(emailOptionsBlock).toMatch(/includeErrors\?:\s*boolean/);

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
      for (const status of ['passed', 'failed'] as const) {
        const label = `includeErrors ${JSON.stringify(value)} on ${status}`;
        const error = thrownBy(() =>
          renderEmail(buildSummary({ status }), withIncludeErrors(value)),
        );
        expect(error.message, label).toMatch(/includeErrors/);
        expect(error.message, label).toMatch(/boolean|true[^\n]{0,12}false/i);
      }
    }

    const summary = summaryFrom([
      buildScenario({
        name: 'Exported parity',
        steps: [step('failed', 'exported message')],
      }),
    ]);
    const options = withIncludeErrors(true, { now: NOW, title: 'S16 parity' });
    expect(exportedRenderEmail(summary, options)).toBe(
      renderEmail(summary, options),
    );
  });

  it('keeps default output byte-identical to 0.8.0 pins with messages present and when includeErrors is false', async () => {
    const screenshot = await summarizeReport(
      fixturePath('messages', 'screenshot.ndjson'),
    );
    const screenshotOptions: EmailOptions = {
      title: 'S15 default',
      reportName: 'report.html',
      accent: '#1b5e20',
      now: NOW,
    };
    const screenshotBase = renderEmail(screenshot, screenshotOptions);
    expect(sha256(screenshotBase)).toBe(
      '1a9290eb7075c073a766cacc5812b5069b79f4296ddb5fce41863c794c08dba5',
    );
    expect(
      renderEmail(screenshot, withIncludeErrors(false, screenshotOptions)),
    ).toBe(screenshotBase);
    expect(
      renderEmail(screenshot, withIncludeErrors(undefined, screenshotOptions)),
    ).toBe(screenshotBase);
    expect(plainText(screenshotBase)).not.toContain('Expected 1 to equal 2');

    const fixtureSummary = await summarizeReport(
      legacyFixture('email-errors-s16.json'),
    );
    const fixtureOptions: EmailOptions = { title: 'Email errors', now: NOW };
    const fixtureBase = renderEmail(fixtureSummary, fixtureOptions);
    expect(sha256(fixtureBase)).toBe(DEFAULT_FIXTURE_SHA256);
    expect(
      renderEmail(fixtureSummary, withIncludeErrors(false, fixtureOptions)),
    ).toBe(fixtureBase);
    const fixtureText = plainText(fixtureBase);
    expect(fixtureText).not.toContain('msg-0');
    expect(labelCount(fixtureText)).toBe(0);
  });

  it('selects the shared failure message: first error-status message, then first non-passed/non-skipped, omitting empty selections', () => {
    const scenarios = [
      buildScenario({
        name: 'A first error message',
        steps: [
          step('passed', 'PASSED NOISE A'),
          step('skipped', 'SKIPPED NOISE A'),
          step('failed', 'failed A first'),
          step('failed', 'failed A second'),
        ],
      }),
      buildScenario({
        name: 'B pending fallback',
        steps: [
          step('passed', 'PASSED NOISE B'),
          step('skipped', 'SKIPPED NOISE B'),
          step('failed'),
          step('pending', 'pending B fallback'),
          step('unknown', 'unknown B later'),
        ],
      }),
      buildScenario({
        name: 'C error message beats earlier pending',
        steps: [
          step('pending', 'pending C earlier'),
          step('failed', 'failed C later'),
        ],
      }),
      buildScenario({
        name: 'D undefined error message',
        steps: [
          step('skipped', 'SKIPPED NOISE D'),
          step('undefined', 'undefined D message'),
          step('failed', 'failed D later'),
        ],
      }),
      buildScenario({
        name: 'E ambiguous error message',
        steps: [
          step('pending', 'pending E earlier'),
          step('ambiguous', 'ambiguous E message'),
        ],
      }),
      buildScenario({
        name: 'F omitted noise only',
        steps: [
          step('passed', 'PASSED NOISE F'),
          step('skipped', 'SKIPPED NOISE F'),
          step('failed'),
        ],
      }),
    ];
    const text = plainText(
      render(
        summaryFrom(scenarios),
        withIncludeErrors(true, { maxFailed: 50 }),
      ),
    );

    expect(text).toContain('failed A first');
    expect(text).not.toContain('failed A second');
    expect(text).toContain('pending B fallback');
    expect(text).not.toContain('unknown B later');
    expect(text).toContain('failed C later');
    expect(text).not.toContain('pending C earlier');
    expect(text).toContain('undefined D message');
    expect(text).not.toContain('failed D later');
    expect(text).toContain('ambiguous E message');
    expect(text).not.toContain('pending E earlier');
    for (const noise of [
      'PASSED NOISE',
      'SKIPPED NOISE',
      'failed A second',
      'unknown B later',
      'pending C earlier',
      'failed D later',
      'pending E earlier',
    ]) {
      expect(text, noise).not.toContain(noise);
    }
    expect(labelCount(text)).toBe(5);
  });

  it('omits snippets for missing, empty, whitespace-only, control-only and passed/skipped-only messages', () => {
    const scenarios = [
      buildScenario({
        name: 'Visible control row',
        steps: [step('failed', 'only visible snippet')],
      }),
      buildScenario({ name: 'No steps row', steps: [] }),
      buildScenario({
        name: 'No message row',
        steps: [step('failed')],
      }),
      buildScenario({
        name: 'Empty message row',
        steps: [step('failed', '')],
      }),
      buildScenario({
        name: 'Whitespace message row',
        steps: [step('failed', '  \n\t  ')],
      }),
      buildScenario({
        name: 'Controls only row',
        steps: [step('failed', '\u001b[0m \u202e \u0000 \u0085')],
      }),
      buildScenario({
        name: 'Noise only row',
        steps: [
          step('passed', 'PASSED HIDDEN'),
          step('skipped', 'SKIPPED HIDDEN'),
          step('failed'),
        ],
      }),
    ];
    const html = render(
      summaryFrom(scenarios),
      withIncludeErrors(true, { maxFailed: 50 }),
    );
    const text = plainText(html);

    for (const name of [
      'Visible control row',
      'No steps row',
      'No message row',
      'Empty message row',
      'Whitespace message row',
      'Controls only row',
      'Noise only row',
    ]) {
      expect(text, name).toContain(name);
    }
    expect(text).toContain('only visible snippet');
    expect(labelCount(text)).toBe(1);
    expect(text).not.toContain('PASSED HIDDEN');
    expect(text).not.toContain('SKIPPED HIDDEN');
    expect(hasHostileControls(html)).toBe(false);
  });

  it('shows one localized label and one escaped snippet per listed failed row, without step bodies, tags, suggestions or definitions', () => {
    const summary = summaryFrom([
      buildScenario({
        name: 'First failure',
        steps: [
          step('failed', 'first visible snippet'),
          step('failed', 'second hidden snippet'),
        ],
      }),
      buildScenario({
        name: 'Second failure',
        steps: [step('failed', 'second row snippet')],
      }),
      buildScenario({
        name: 'Third failure no message',
        steps: [step('failed')],
      }),
    ]);
    const html = render(summary, withIncludeErrors(true));
    const text = plainText(html);

    expect(labelCount(text)).toBe(2);
    expect(text).toContain('first visible snippet');
    expect(text).toContain('second row snippet');
    expect(text).not.toContain('second hidden snippet');
    expect(text.indexOf('first visible snippet')).toBeLessThan(
      text.indexOf('second row snippet'),
    );
  });

  it('keeps step text/name, tags, suggestions and definitions out of the email when snippets are enabled', () => {
    const scenario = buildScenario({
      name: 'Secret body row',
      feature: 'Secret feature',
      steps: [
        step('passed', 'PASSED SECRET MESSAGE', {
          text: 'SECRET STEP TEXT ONE',
          name: 'SECRET STEP NAME ONE',
        }),
        step('failed', 'visible failure only', {
          text: 'SECRET FAILED STEP BODY',
          name: 'SECRET FAILED STEP NAME',
          suggestions: [{ language: 'en', code: 'SECRET SUGGESTION' }],
          definitions: [{ pattern: 'SECRET DEFINITION' }],
        }),
      ],
    });
    scenario.tags = ['@secret-tag'];
    const html = render(summaryFrom([scenario]), withIncludeErrors(true));
    const text = plainText(html);

    expect(text).toContain('visible failure only');
    for (const secret of [
      'PASSED SECRET MESSAGE',
      'SECRET STEP TEXT ONE',
      'SECRET STEP NAME ONE',
      'SECRET FAILED STEP BODY',
      'SECRET FAILED STEP NAME',
      'SECRET SUGGESTION',
      'SECRET DEFINITION',
      '@secret-tag',
    ]) {
      expect(text, secret).not.toContain(secret);
      expect(html, secret).not.toContain(secret);
    }
  });

  it('strips ANSI/OSC/C0/C1 controls and bidi marks and collapses newlines and whitespace to single spaces', () => {
    const hostile =
      '\u001b[31mred\u001b[0m ' +
      '\u001b]0;osc-title\u0007 ' +
      '\u0000nul \u0085nel \u009b31mc1sgr\u009b0m ' +
      '\u202eRTL\u2066iso\u2069 \u200eLRM ' +
      'line1\nline2\r\nline3\t tab   spaces ' +
      '<b>bold</b> & "q" \'s\' \u2028sep\u2029para';
    const html = render(
      summaryFrom([
        buildScenario({
          name: 'Hostile controls',
          steps: [step('failed', hostile)],
        }),
      ]),
      withIncludeErrors(true),
    );
    const text = plainText(html);

    expect(text).toContain('Error');
    expect(text).toContain(
      'red nul nel c1sgr RTLiso LRM line1 line2 line3 tab spaces <b>bold</b> & "q" \'s\' sep para',
    );
    expect(text).not.toContain('osc-title');
    expect(text).not.toContain('[31m');
    expect(text).not.toContain('\u001b');
    expect(html).not.toContain('\u001b');
    expect(html).not.toContain('\u202e');
    expect(html).not.toContain('\u2066');
    expect(html).not.toContain('\u200e');
    expect(html).not.toContain('\u0000');
    expect(html).not.toContain('\u0085');
    expect(html).not.toContain('\u009b');
    expect(html).not.toContain('\u2028');
    expect(html).not.toContain('line1\nline2');
    expect(html).toContain('&lt;b&gt;bold&lt;/b&gt;');
    expect(hasHostileControls(html)).toBe(false);
  });

  it('HTML-escapes hostile snippets and creates no markup, links, images or scripts', () => {
    const message =
      '"><script>alert(1)</script><img src=x onerror="alert(2)"> & \'single\'';
    const html = render(
      summaryFrom([
        buildScenario({
          name: 'Hostile markup',
          steps: [step('failed', message)],
        }),
      ]),
      withIncludeErrors(true),
    );
    const text = plainText(html);

    expect(text).toContain(message);
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).toContain('&lt;img src=x onerror=&quot;alert(2)&quot;&gt;');
    expect(html).toContain('&amp; &#39;single&#39;');
    expect(html).not.toMatch(
      /<(?:script|img|a|link|iframe|object|embed|svg)\b/i,
    );
    expect(html).not.toMatch(/<[^>]*\sonerror\s*=/i);
    expect(html).not.toMatch(/\bhref\s*=/i);
    expect(html).not.toMatch(/javascript:/i);
  });

  it('caps snippets at 200 code points with an ellipsis without splitting surrogate pairs', () => {
    const ascii = render(
      summaryFrom([
        buildScenario({
          name: 'Long ASCII',
          steps: [step('failed', `${'a'.repeat(250)}TAIL`)],
        }),
      ]),
      withIncludeErrors(true),
    );
    const asciiText = plainText(ascii);
    const asciiRun = /a+…/.exec(asciiText)?.[0] ?? '';
    const asciiPoints = Array.from(asciiRun);
    expect(asciiRun.endsWith('…')).toBe(true);
    expect(asciiPoints.length).toBeGreaterThanOrEqual(200);
    expect(asciiPoints.length).toBeLessThanOrEqual(201);
    expect(asciiPoints.slice(0, -1).every((point) => point === 'a')).toBe(true);
    expect(asciiText).not.toContain('TAIL');

    const exact = 'b'.repeat(200);
    const exactText = plainText(
      render(
        summaryFrom([
          buildScenario({
            name: 'Exact boundary',
            steps: [step('failed', exact)],
          }),
        ]),
        withIncludeErrors(true),
      ),
    );
    expect(exactText).toContain(exact);
    expect(exactText).not.toContain('…');

    const emojiSummary = summaryFrom([
      buildScenario({
        name: 'Long emoji',
        steps: [step('failed', `${'😀'.repeat(205)}TAIL`)],
      }),
    ]);
    const emojiText = longSnippet(emojiSummary);
    // The pattern needs the u flag so + repeats the emoji code point rather
    // than only its low surrogate (test-defect correction, S16 implementer).
    const emojiRun = /😀+…/u.exec(emojiText)?.[0] ?? '';
    const emojiPoints = Array.from(emojiRun);
    expect(emojiRun.endsWith('…')).toBe(true);
    expect(emojiPoints.length).toBeGreaterThanOrEqual(200);
    expect(emojiPoints.length).toBeLessThanOrEqual(201);
    expect(emojiPoints.slice(0, -1).every((point) => point === '😀')).toBe(
      true,
    );
    expect(emojiText).not.toContain('TAIL');
    expect(emojiText).not.toContain('\ufffd');

    const exactEmoji = '😀'.repeat(200);
    const exactEmojiText = longSnippet(
      summaryFrom([
        buildScenario({
          name: 'Exact emoji boundary',
          steps: [step('failed', exactEmoji)],
        }),
      ]),
    );
    expect(exactEmojiText).toContain(exactEmoji);
    expect(exactEmojiText).not.toContain('…');
  });

  it('uses the localized email.errorLabel in German and leaves the message text verbatim', () => {
    const html = render(
      summaryFrom([
        buildScenario({
          // Avoid the label word Fehler in the scenario name; the assertion
          // below counts the localized label itself (test-defect correction,
          // S16 implementer).
          name: 'Deutscher Bericht',
          steps: [
            step('failed', 'Kontostand reicht nicht aus.\nBitte prüfen.'),
          ],
        }),
        buildScenario({
          name: 'Ohne Nachricht',
          steps: [step('failed')],
        }),
      ]),
      withIncludeErrors(true, { locale: 'de' }),
    );
    const text = plainText(html);

    expect(text).toContain('Kontostand reicht nicht aus. Bitte prüfen.');
    expect(labelCount(text, 'Fehler')).toBe(1);
    expect(text).not.toMatch(/\bError\b/);
  });

  it('only adds snippets to listed rows under maxFailed and keeps the list cap and order unchanged', () => {
    const scenarios = Array.from({ length: 8 }, (_, index) => {
      const number = String(index + 1).padStart(2, '0');
      return buildScenario({
        name: `Failure ${number}`,
        steps: [step('failed', `message ${number}`)],
      });
    });
    scenarios.push(
      buildScenario({
        name: 'Passed row message',
        status: 'passed',
        steps: [step('passed', 'passed row must stay hidden')],
      }),
    );
    const summary = summaryFrom(scenarios);
    expect(render(summary, withIncludeErrors(false, { maxFailed: 3 }))).toBe(
      render(summary, { maxFailed: 3 }),
    );

    const limitedText = plainText(
      render(summary, withIncludeErrors(true, { maxFailed: 3 })),
    );
    expect(labelCount(limitedText)).toBe(3);
    for (let number = 1; number <= 3; number += 1) {
      expect(limitedText).toContain(
        `Failure ${String(number).padStart(2, '0')}`,
      );
      expect(limitedText).toContain(
        `message ${String(number).padStart(2, '0')}`,
      );
    }
    for (let number = 4; number <= 8; number += 1) {
      expect(limitedText).not.toContain(
        `Failure ${String(number).padStart(2, '0')}`,
      );
      expect(limitedText).not.toContain(
        `message ${String(number).padStart(2, '0')}`,
      );
    }
    expect(limitedText).toContain('5 more failed scenarios');
    expect(limitedText).not.toContain('passed row must stay hidden');

    const allText = plainText(
      render(summary, withIncludeErrors(true, { maxFailed: 50 })),
    );
    expect(labelCount(allText)).toBe(8);
    for (let number = 1; number <= 8; number += 1) {
      expect(allText).toContain(`message ${String(number).padStart(2, '0')}`);
    }
    expect(allText).not.toContain('passed row must stay hidden');
    expect(allText).not.toMatch(/more failed scenario/i);
  });

  it('keeps 50 long rows with 200-code-point snippets under the 100 KB budget', () => {
    const longFeature = `Feature ${'f'.repeat(250)}`;
    const longMessage = (number: string) =>
      `${number} <img src=x onerror=alert(1)> & "quote" ${'m'.repeat(260)}`;
    const scenarios = Array.from({ length: 50 }, (_, index) => {
      const number = String(index + 1).padStart(2, '0');
      return buildScenario({
        name: `Failure ${number} ${'s'.repeat(250)}`,
        feature: longFeature,
        steps: [step('failed', longMessage(number))],
      });
    });
    const html = render(
      summaryFrom(scenarios),
      withIncludeErrors(true, {
        maxFailed: 50,
      }),
    );
    const text = plainText(html);

    expect(Buffer.byteLength(html, 'utf8')).toBeLessThan(100 * 1024);
    expect(labelCount(text)).toBe(50);
    for (let number = 1; number <= 50; number += 1) {
      expect(text).toContain(`Failure ${String(number).padStart(2, '0')} `);
    }
    expect(text).toContain('…');
    expect(text).not.toContain('m'.repeat(250));
    expect(text).not.toMatch(/more failed scenario/i);
    expect(html).not.toMatch(
      /<(?:script|img|a|link|iframe|object|embed|svg)\b/i,
    );
    expect(html).not.toMatch(/\bhref\s*=/i);
  });
});
