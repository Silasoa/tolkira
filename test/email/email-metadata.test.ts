import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { runCli, type CliIO } from '../../src/cli.js';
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
const TITLE = 'Nightly run';
const SCREENSHOT_SHA256 =
  '7c3f0e34f4f4890043318092550857e3da8ab281cc7d6036d9aa1b4f61246592';
const FIXTURE_SHA256 =
  'eaf6e2a35801f91a513595317815c1d2f4efeb21d66d3db55b08190bacb6e24c';
const EIGHT_FAILURES_SHA256 =
  '7a423272433f0578d7f28cf5f134e6cbfce26838e33c7049cd3acfea0b806a71';
const ORDERED_DURATIONS = [5000, 1000, 8000, 2000, 7000, 3000, 6000, 4000];
const tempDirs: string[] = [];

afterEach(async () => {
  vi.useRealTimers();
  await Promise.all(
    tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  );
});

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
    uri: 'features/email-metadata.feature',
    feature: input.feature ?? 'Checkout',
    status: input.status ?? 'failed',
    executed: true,
    durationMs: input.durationMs ?? 0,
    attempt: 0,
    tags: [],
    attachments: 0,
    steps: input.steps ?? [],
  };
}

function pad(number: number): string {
  return String(number).padStart(2, '0');
}

function failedScenarios(count: number): SummaryScenario[] {
  return Array.from({ length: count }, (_, index) => ({
    ...buildScenario({
      name: `Failure ${pad(index + 1)}`,
      feature: `Feature ${pad(index + 1)}`,
      status: 'failed',
      durationMs: ORDERED_DURATIONS[index % ORDERED_DURATIONS.length] ?? 0,
    }),
    uri: 'features/s15.feature',
  }));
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

// Keep the Red tree typechecking until EmailOptions declares includeMetadata
// and metadata.
function withExtras(
  value: Record<string, unknown>,
  options: EmailOptions = {},
): EmailOptions {
  return { ...options, ...value };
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
    .trim()
    .replaceAll(/\s+:/g, ':');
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

function hasLoneSurrogate(value: string): boolean {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.codePointAt(index) ?? 0;
    if (code > 0xffff) {
      index += 1;
      continue;
    }
    if (code >= 0xd800 && code <= 0xdfff) return true;
  }
  return false;
}

const baseSummary = summaryFrom([
  buildScenario({ name: 'Checkout fails', feature: 'Checkout' }),
  buildScenario({ name: 'Green one', status: 'passed' }),
]);

describe('email metadata API contract', () => {
  it('declares includeMetadata and metadata on EmailOptions and validates invalid types before rendering', async () => {
    const source = await readFile(
      new URL('../../src/email.ts', import.meta.url),
      'utf8',
    );
    const emailOptionsBlock =
      /export interface EmailOptions \{([\s\S]*?)\n\}/.exec(source)?.[1] ?? '';
    expect(emailOptionsBlock).toMatch(/includeMetadata\?:\s*boolean/);
    expect(emailOptionsBlock).toMatch(/metadata\?:\s*Record<string,\s*string>/);

    const invalidInclude: unknown[] = [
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
    const passed = buildSummary({ status: 'passed' });
    const failed = buildSummary({ status: 'failed' });
    for (const value of invalidInclude) {
      for (const summary of [passed, failed]) {
        const label = `includeMetadata ${String(value)} on ${summary.status}`;
        const error = thrownBy(() =>
          renderEmail(summary, withExtras({ includeMetadata: value })),
        );
        expect(error.message, label).toMatch(/includeMetadata/);
        expect(error.message, label).toMatch(/boolean|true[^\n]{0,12}false/i);
      }
    }

    const invalidMetadata: unknown[] = [
      null,
      'text',
      1,
      true,
      [],
      ['a'],
      () => true,
      Symbol('metadata'),
      { Branch: 1 },
      { Branch: null },
      { Branch: true },
      { Branch: {} },
      { Branch: [] },
      { Branch: undefined },
    ];
    for (const value of invalidMetadata) {
      for (const includeMetadata of [true, false, undefined]) {
        const label = `metadata ${typeof value} with includeMetadata ${String(includeMetadata)}`;
        const error = thrownBy(() =>
          renderEmail(failed, withExtras({ includeMetadata, metadata: value })),
        );
        expect(error.message, label).toMatch(/metadata/);
        expect(error.message, label).toMatch(/record|string/i);
      }
    }

    const summary = summaryFrom([buildScenario({ name: 'Exported parity' })]);
    const options = withExtras(
      { includeMetadata: true, metadata: { Branch: 'main' } },
      { now: NOW, title: 'Metadata parity' },
    );
    expect(exportedRenderEmail(summary, options)).toBe(
      renderEmail(summary, options),
    );
  });

  it('keeps default bytes identical with includeMetadata absent/false, with or without metadata', async () => {
    const metadata = {
      Branch: 'main',
      Build: '42',
      Link: 'https://example.test/build/42',
    };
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
    expect(sha256(screenshotBase)).toBe(SCREENSHOT_SHA256);

    const fixtureSummary = await summarizeReport(
      legacyFixture('email-errors-s16.json'),
    );
    const fixtureOptions: EmailOptions = { title: 'Email errors', now: NOW };
    const fixtureBase = renderEmail(fixtureSummary, fixtureOptions);
    expect(sha256(fixtureBase)).toBe(FIXTURE_SHA256);

    const eight = summaryFrom(failedScenarios(8));
    const eightOptions: EmailOptions = {
      title: 'S15 default',
      reportName: 'report.html',
      accent: '#1b5e20',
      now: NOW,
    };
    const eightBase = renderEmail(eight, eightOptions);
    expect(sha256(eightBase)).toBe(EIGHT_FAILURES_SHA256);

    for (const [summary, options, base] of [
      [screenshot, screenshotOptions, screenshotBase],
      [fixtureSummary, fixtureOptions, fixtureBase],
      [eight, eightOptions, eightBase],
    ] as const) {
      for (const extra of [
        withExtras({ metadata }, options),
        withExtras({ includeMetadata: false }, options),
        withExtras({ includeMetadata: false, metadata }, options),
        withExtras({ includeMetadata: undefined, metadata }, options),
      ]) {
        const html = renderEmail(summary, extra);
        expect(html).toBe(base);
        expect(html).not.toContain('>Metadata</h2>');
        expect(html).not.toContain('Branch: main');
        expect(plainText(html)).not.toContain('Metadata');
      }
    }
  });

  it('renders one localized block between metrics and failures with ordered plain key: value rows and no link for http(s)', () => {
    const metadata = {
      Branch: 'main',
      Build: '42',
      Link: 'https://example.test/build/42',
      Insecure: 'http://example.test/insecure',
    };
    const html = render(
      baseSummary,
      withExtras({ includeMetadata: true, metadata }, { title: TITLE }),
    );
    const text = plainText(html);

    expect((html.match(/<h2[^>]*>Metadata<\/h2>/g) ?? []).length).toBe(1);
    const metadataHeading = /<h2[^>]*>Metadata<\/h2>/i.exec(html);
    expect(metadataHeading).not.toBeNull();
    const metricIndex = html.indexOf('Attachments in the run');
    const failedIndex = html.indexOf('>Failed scenarios</h2>');
    expect(metricIndex).toBeGreaterThan(-1);
    expect(metadataHeading?.index).toBeGreaterThan(metricIndex);
    expect(failedIndex).toBeGreaterThan(metadataHeading?.index ?? -1);
    expect(html).toMatch(/<tr><td[^>]*><h2[^>]*>Metadata<\/h2>/);

    for (const row of [
      '<strong>Branch</strong>: main</div>',
      '<strong>Build</strong>: 42</div>',
      '<strong>Link</strong>: https://example.test/build/42</div>',
      '<strong>Insecure</strong>: http://example.test/insecure</div>',
    ]) {
      expect(html).toContain(row);
    }
    expect(html).toMatch(
      /<div[^>]*overflow-wrap:\s*anywhere[^>]*><strong>Branch<\/strong>: main<\/div>/,
    );
    expect(text.indexOf('Branch: main')).toBeLessThan(
      text.indexOf('Build: 42'),
    );
    expect(text.indexOf('Build: 42')).toBeLessThan(
      text.indexOf('Link: https://example.test/build/42'),
    );
    expect(text).toContain('Metadata');
    expect(text).toContain('Branch: main');
    expect(text).toContain('Build: 42');
    expect(text).toContain('Link: https://example.test/build/42');
    expect(text).toContain('Insecure: http://example.test/insecure');
    expect(html).not.toMatch(/<a\b/i);
    expect(html).not.toMatch(/\bhref\s*=/i);
    expect(html).not.toMatch(/\starget\s*=/i);

    const german = render(
      baseSummary,
      withExtras(
        {
          includeMetadata: true,
          metadata: { Branch: 'main', Build: '42' },
        },
        { title: TITLE, locale: 'de' },
      ),
    );
    const germanText = plainText(german);
    expect((german.match(/<h2[^>]*>Metadaten<\/h2>/g) ?? []).length).toBe(1);
    expect(germanText).toContain('Metadaten');
    expect(germanText).toContain('Branch: main');
    expect(germanText).toContain('Build: 42');
    expect(germanText).not.toMatch(/\bMetadata\b/);
  });

  it('omits the block and keeps default bytes for empty, undefined, whitespace or control-only metadata', () => {
    const base = render(baseSummary, { title: TITLE });
    const omitted: Array<[string, Record<string, unknown>]> = [
      ['includeMetadata true without metadata', { includeMetadata: true }],
      ['empty object', { includeMetadata: true, metadata: {} }],
      ['empty key', { includeMetadata: true, metadata: { '': 'value' } }],
      [
        'whitespace key',
        { includeMetadata: true, metadata: { '  \t\n ': 'value' } },
      ],
      ['empty value', { includeMetadata: true, metadata: { Branch: '' } }],
      [
        'whitespace value',
        { includeMetadata: true, metadata: { Branch: '  \t\n ' } },
      ],
      [
        'control-only key and value',
        {
          includeMetadata: true,
          metadata: { '\u001b[31m\u0000\u202e': '\u001b[0m\u0085 \t ' },
        },
      ],
      [
        'all entries omitted',
        {
          includeMetadata: true,
          metadata: { '': 'x', Empty: '', Whitespace: ' \t\n ' },
        },
      ],
    ];

    for (const [label, extra] of omitted) {
      const html = render(baseSummary, withExtras(extra, { title: TITLE }));
      expect(html, label).toBe(base);
      expect(html, label).not.toContain('>Metadata</h2>');
      expect(html, label).not.toContain('>Metadaten</h2>');
      expect(plainText(html), label).not.toContain('Metadata');
    }

    const mixed = render(
      baseSummary,
      withExtras(
        {
          includeMetadata: true,
          metadata: {
            Branch: 'main',
            Empty: '',
            '': 'ignored',
            Whitespace: ' \t\n ',
            Hidden: '\u0000\u202e',
          },
        },
        { title: TITLE },
      ),
    );
    const text = plainText(mixed);
    expect(mixed).not.toBe(base);
    expect(text).toContain('Metadata');
    expect(text).toContain('Branch: main');
    expect(text).not.toContain('Empty:');
    expect(text).not.toContain('ignored');
    expect(text).not.toContain('Whitespace:');
    expect(text).not.toContain('Hidden:');
  });

  it('iterates own enumerable string entries only, keeps last-wins duplicate keys and ignores prototypes or non-enumerables', () => {
    const prototypeRecord = Object.create({
      inherited: 'secret-proto',
      Other: 1,
    }) as Record<string, unknown>;
    prototypeRecord.Branch = 'main';
    Object.defineProperty(prototypeRecord, 'hidden', {
      value: 42,
      enumerable: false,
    });
    const prototypeHtml = render(
      baseSummary,
      withExtras({ includeMetadata: true, metadata: prototypeRecord }),
    );
    const prototypeText = plainText(prototypeHtml);
    expect(prototypeText).toContain('Branch: main');
    expect(prototypeText).not.toMatch(/secret-proto|inherited:|Other:|hidden:/);

    const duplicate = Object.fromEntries([
      ['Branch', 'old'],
      ['Build', '42'],
      ['Branch', 'main'],
    ]);
    const duplicateHtml = render(
      baseSummary,
      withExtras({ includeMetadata: true, metadata: duplicate }),
    );
    const duplicateText = plainText(duplicateHtml);
    expect(duplicateText).toContain('Branch: main');
    expect(duplicateText).toContain('Build: 42');
    expect(duplicateText).not.toContain('Branch: old');
    expect(duplicateText.match(/\bBranch:/g)).toHaveLength(1);
    expect(duplicateText.indexOf('Branch: main')).toBeLessThan(
      duplicateText.indexOf('Build: 42'),
    );
  });

  it('strips ANSI/OSC/bidi and C0/C1 controls, collapses whitespace and escapes hostile keys and values', () => {
    const hostileValue =
      '\u001b[31mred\u001b[0m ' +
      '\u001b]0;osc-title\u0007 ' +
      '\u0000nul \u0085nel \u009b31mc1sgr\u009b0m ' +
      '\u202eRTL\u2066iso\u2069 \u200eLRM ' +
      'line1\nline2\r\nline3\t tab   spaces ' +
      '<b>bold</b> & "q" \'s\' \u2028sep\u2029para';
    const hostileKey =
      '\u001b[31mBuild\u001b[0m\u202e <x> & "q"\t\t  key\nline';
    const html = render(
      baseSummary,
      withExtras({
        includeMetadata: true,
        metadata: { Branch: hostileValue, [hostileKey]: '42' },
      }),
    );

    const rawValue = /<strong>Branch<\/strong>: ([^<]*)<\/div>/.exec(html);
    expect(rawValue?.[1]).toBe(
      'red nul nel c1sgr RTLiso LRM line1 line2 line3 tab spaces ' +
        '&lt;b&gt;bold&lt;/b&gt; &amp; &quot;q&quot; &#39;s&#39; sep para',
    );
    expect(rawValue?.[1]).not.toMatch(/\s{2,}/);
    expect(html).toContain(
      '<strong>Build &lt;x&gt; &amp; &quot;q&quot; key line</strong>: 42',
    );
    const text = plainText(html);
    expect(text).toContain(
      'Branch: red nul nel c1sgr RTLiso LRM line1 line2 line3 tab spaces ' +
        '<b>bold</b> & "q" \'s\' sep para',
    );
    expect(text).toContain('Build <x> & "q" key line: 42');

    for (const leaked of [
      'osc-title',
      '[31m',
      '\u001b',
      '\u202e',
      '\u2066',
      '\u200e',
      '\u0000',
      '\u0085',
      '\u009b',
      '\u2028',
      '\u2029',
    ]) {
      expect(html, JSON.stringify(leaked)).not.toContain(leaked);
    }
    expect(html).not.toContain('line1\nline2');
    expect(html).not.toContain('tab   spaces');
    expect(hasHostileControls(html)).toBe(false);
    expect(html).not.toMatch(
      /<(?:script|img|a|link|iframe|object|embed|svg)\b/i,
    );
    expect(html).not.toMatch(/<[^>]*\sonerror\s*=/i);
    expect(html).not.toMatch(/\bhref\s*=/i);
  });

  it('HTML-escapes markup, quotes and ampersands and creates no markup or attributes', () => {
    const key = '"><script>alert(1)</script>';
    const value =
      '<img src=x onerror="alert(2)"> & "q" \'s\' https://example.test/build/42';
    const html = render(
      baseSummary,
      withExtras({
        includeMetadata: true,
        metadata: { [key]: value, Link: 'https://example.test/plain' },
      }),
    );
    const text = plainText(html);

    expect(html).toContain(
      '&lt;img src=x onerror=&quot;alert(2)&quot;&gt; &amp; &quot;q&quot; &#39;s&#39; https://example.test/build/42',
    );
    expect(html).toContain(
      '&quot;&gt;&lt;script&gt;alert(1)&lt;/script&gt;</strong>:',
    );
    expect(text).toContain(
      '<img src=x onerror="alert(2)"> & "q" \'s\' https://example.test/build/42',
    );
    expect(text).toContain('"><script>alert(1)</script>:');
    expect(text).toContain('Link: https://example.test/plain');
    expect(html).not.toMatch(/<script\b/i);
    expect(html).not.toMatch(/<img\b/i);
    expect(html).not.toMatch(/<b\b/i);
    expect(html).not.toMatch(/<a\b/i);
    expect(html).not.toMatch(/<[^>]*\sonerror\s*=/i);
    expect(html).not.toMatch(/\bhref\s*=/i);
    expect(html).not.toMatch(/javascript:/i);
  });

  it('renders http(s) metadata values as plain text with no link elements', () => {
    const html = render(
      baseSummary,
      withExtras({
        includeMetadata: true,
        metadata: {
          Branch: 'main',
          BuildUrl: 'https://example.test/build/42',
          PlainUrl: 'http://example.test/plain',
        },
      }),
    );
    const text = plainText(html);
    expect(text).toContain('BuildUrl: https://example.test/build/42');
    expect(text).toContain('PlainUrl: http://example.test/plain');
    expect(html).toContain(
      '<strong>BuildUrl</strong>: https://example.test/build/42</div>',
    );
    expect(html).not.toMatch(/<a\b/i);
    expect(html).not.toMatch(/\bhref\s*=/i);
    expect(html).not.toMatch(/\starget\s*=/i);
  });

  it('caps keys and values at 200 code points, keeps exact 200 unchanged and never splits surrogate pairs', () => {
    const exactKey = 'K'.repeat(200);
    const exactValue = 'V'.repeat(200);
    const exactHtml = render(
      baseSummary,
      withExtras({
        includeMetadata: true,
        metadata: { [exactKey]: exactValue },
      }),
    );
    expect(exactHtml).toContain(
      `<strong>${exactKey}</strong>: ${exactValue}</div>`,
    );
    expect(exactHtml).not.toContain('…');

    const asciiHtml = render(
      baseSummary,
      withExtras({
        includeMetadata: true,
        metadata: { [`${'K'.repeat(200)}Z`]: `${'V'.repeat(200)}Z` },
      }),
    );
    const asciiKey = `${'K'.repeat(199)}…`;
    const asciiValue = `${'V'.repeat(199)}…`;
    expect(asciiHtml).toContain(
      `<strong>${asciiKey}</strong>: ${asciiValue}</div>`,
    );
    expect(asciiHtml).not.toContain('K'.repeat(200));
    expect(asciiHtml).not.toContain('V'.repeat(200));
    expect(Array.from(asciiValue)).toHaveLength(200);

    const exactEmoji = '😀'.repeat(200);
    const exactEmojiHtml = render(
      baseSummary,
      withExtras({
        includeMetadata: true,
        metadata: { Emoji: exactEmoji },
      }),
    );
    expect(exactEmojiHtml).toContain(
      `<strong>Emoji</strong>: ${exactEmoji}</div>`,
    );
    expect(exactEmojiHtml).not.toContain('…');
    expect(exactEmojiHtml).not.toContain('\ufffd');
    expect(hasLoneSurrogate(exactEmojiHtml)).toBe(false);

    const emojiHtml = render(
      baseSummary,
      withExtras({
        includeMetadata: true,
        metadata: { Emoji: `${'😀'.repeat(205)}TAIL` },
      }),
    );
    const emojiValue = `${'😀'.repeat(199)}…`;
    expect(emojiHtml).toContain(`<strong>Emoji</strong>: ${emojiValue}</div>`);
    expect(emojiHtml).not.toContain('😀'.repeat(200));
    expect(emojiHtml).not.toContain('TAIL');
    expect(emojiHtml).not.toContain('\ufffd');
    expect(hasLoneSurrogate(emojiHtml)).toBe(false);
    expect(Array.from(emojiValue)).toHaveLength(200);

    const boundaryHtml = render(
      baseSummary,
      withExtras({
        includeMetadata: true,
        metadata: {
          Boundary: `${'a'.repeat(198)}😀😀😀`,
          Cut: `${'a'.repeat(199)}😀Z`,
          [`${'K'.repeat(198)}😀😀😀`]: '42',
        },
      }),
    );
    const boundaryValue = `${'a'.repeat(198)}😀…`;
    const cutValue = `${'a'.repeat(199)}…`;
    const boundaryKey = `${'K'.repeat(198)}😀…`;
    expect(boundaryHtml).toContain(
      `<strong>Boundary</strong>: ${boundaryValue}</div>`,
    );
    expect(boundaryHtml).toContain(`<strong>Cut</strong>: ${cutValue}</div>`);
    expect(boundaryHtml).toContain(`<strong>${boundaryKey}</strong>: 42</div>`);
    expect(boundaryHtml).not.toContain('\ufffd');
    expect(hasLoneSurrogate(boundaryHtml)).toBe(false);
    expect(Array.from(boundaryValue)).toHaveLength(200);
    expect(Array.from(boundaryKey)).toHaveLength(200);
  });

  it('keeps a typical 50-row long-name email with typical metadata under 100 KB', () => {
    const longFeature = `Feature ${'f'.repeat(250)}`;
    const scenarios = Array.from({ length: 50 }, (_, index) => {
      const number = pad(index + 1);
      return buildScenario({
        name: `Failure ${number} ${'s'.repeat(250)}`,
        feature: longFeature,
        status: 'failed',
        durationMs: 1000,
      });
    });
    const html = render(
      summaryFrom(scenarios),
      withExtras(
        {
          includeMetadata: true,
          metadata: { Branch: 'main', Build: '42', PR: '17' },
        },
        { maxFailed: 50 },
      ),
    );
    const text = plainText(html);
    expect(Buffer.byteLength(html, 'utf8')).toBeLessThan(100 * 1024);
    expect(text).toContain('Metadata');
    expect(text).toContain('Branch: main');
    expect(text).toContain('Build: 42');
    expect(text).toContain('PR: 17');
    for (let number = 1; number <= 50; number += 1) {
      expect(text, `Failure ${pad(number)}`).toContain(
        `Failure ${pad(number)} `,
      );
    }
    expect(text).not.toMatch(/more failed scenario/i);
    expect(html).not.toMatch(
      /<(?:script|img|a|link|iframe|object|embed|svg)\b/i,
    );
    expect(html).not.toMatch(/\bhref\s*=/i);
  });

  it('does not cap metadata entries and lets escape-heavy or many entries exceed the 100 KB budget', () => {
    const metadata: Record<string, string> = {};
    for (let index = 0; index < 300; index += 1) {
      const suffix = String(index).padStart(3, '0');
      metadata[`K${suffix}${'k'.repeat(190)}`] = `V${suffix}${'v'.repeat(190)}`;
    }
    const manyHtml = render(
      baseSummary,
      withExtras({ includeMetadata: true, metadata }),
    );
    expect(Buffer.byteLength(manyHtml, 'utf8')).toBeGreaterThan(100 * 1024);
    expect((manyHtml.match(/<strong>K\d{3}/g) ?? []).length).toBe(300);

    const heavyHtml = render(
      baseSummary,
      withExtras({
        includeMetadata: true,
        metadata: { Heavy: '<'.repeat(500) },
      }),
    );
    expect(heavyHtml).toContain(`${'&lt;'.repeat(199)}…`);
    expect(heavyHtml).not.toContain('&lt;'.repeat(200));
    expect(heavyHtml).not.toContain('<'.repeat(10));
    expect(plainText(heavyHtml)).toContain(`Heavy: ${'<'.repeat(199)}…`);
  });
});

describe('metadata CLI parity', () => {
  it('writes the renderEmail HTML for the same summary, options and pinned clock', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    const dir = await mkdtemp(path.join(tmpdir(), 'tolkira-email-meta-'));
    tempDirs.push(dir);
    const email = path.join(dir, 'email.html');
    let stdout = '';
    let stderr = '';
    const io: CliIO = {
      stdout: (text) => {
        stdout += text;
      },
      stderr: (text) => {
        stderr += text;
      },
    };
    const input = fixturePath('messages', 'screenshot.ndjson');
    const code = await runCli(
      [
        input,
        '--email',
        email,
        '--title',
        'Metadata parity',
        '--email-meta',
        '--meta',
        'Branch=main',
        '--meta',
        'Build=42',
      ],
      io,
    );
    expect(code, stderr).toBe(0);
    expect(stderr).toBe('');
    expect(stdout).toBe(`Email written to ${email}\n`);

    const summary = await summarizeReport(input);
    const expected = renderEmail(
      summary,
      withExtras(
        { includeMetadata: true, metadata: { Branch: 'main', Build: '42' } },
        { title: 'Metadata parity', now: NOW },
      ),
    );
    const written = await readFile(email, 'utf8');
    expect(written).toBe(expected);
    expect(plainText(written)).toContain('Metadata');
    expect(plainText(written)).toContain('Branch: main');
    expect(plainText(written)).toContain('Build: 42');
  });
});
