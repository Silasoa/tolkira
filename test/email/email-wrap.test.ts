import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { runCli } from '../../src/cli.js';
import { renderEmail, type EmailOptions } from '../../src/email.js';
import { summarizeReport } from '../../src/index.js';
import {
  SUMMARY_SCHEMA_VERSION,
  type ReportSummary,
  type StatusCounts,
  type SummaryScenario,
  type SummaryStatus,
} from '../../src/summary.js';
import { fixturePath, legacyFixture } from '../helpers/fixtures.js';

const NOW = new Date('2026-11-20T09:30:00.000Z');
const TITLE = 'Nightly run';
const META = { Branch: 'main', Build: '42' };
const RULE = 'h2{overflow-wrap:anywhere}';
const RULE_LINE = 'h2{overflow-wrap:anywhere}\n';
const STYLE_TAIL = `@media (forced-colors:active){body{background-color:Canvas}table{background-color:Canvas}}\n${RULE_LINE}</style>`;
const S15_OPTIONS: EmailOptions = {
  title: 'S15 default',
  reportName: 'report.html',
  accent: '#1b5e20',
  now: NOW,
};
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
}): SummaryScenario {
  return {
    name: input.name,
    uri: 'features/email-wrap.feature',
    feature: input.feature ?? 'Checkout',
    status: input.status ?? 'failed',
    executed: true,
    durationMs: input.durationMs ?? 0,
    attempt: 0,
    tags: [],
    attachments: 0,
    steps: [],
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

function pad(number: number): string {
  return String(number).padStart(2, '0');
}

const ORDERED_DURATIONS = [5000, 1000, 8000, 2000, 7000, 3000, 6000, 4000];

function failedScenarios(count: number): SummaryScenario[] {
  return Array.from({ length: count }, (_, index) => ({
    ...buildScenario({
      name: `Failure ${pad(index + 1)}`,
      feature: `Feature ${pad(index + 1)}`,
      durationMs: ORDERED_DURATIONS[index % ORDERED_DURATIONS.length] ?? 0,
    }),
    uri: 'features/s15.feature',
  }));
}

let loaded:
  | {
      screenshot: ReportSummary;
      fixture: ReportSummary;
      german: ReportSummary;
    }
  | undefined;

async function fixtures() {
  if (!loaded) {
    const [screenshot, fixture, german] = await Promise.all([
      summarizeReport(fixturePath('messages', 'screenshot.ndjson')),
      summarizeReport(legacyFixture('email-errors-s16.json')),
      summarizeReport(fixturePath('i18n', 'german-testdata.json')),
    ]);
    loaded = { screenshot, fixture, german };
  }
  return loaded;
}

function sha256(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

function render(summary: ReportSummary, options: EmailOptions = {}): string {
  return renderEmail(summary, { now: NOW, ...options });
}

function styleBlock(html: string): string {
  const blocks = [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map(
    (match) => match[1] ?? '',
  );
  expect(blocks, 'style blocks').toHaveLength(1);
  return blocks[0] ?? '';
}

function h2Tags(html: string): string[] {
  return html.match(/<h2\b[^>]*>/g) ?? [];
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

function expectSharedRule(html: string, label: string): void {
  const style = styleBlock(html);
  expect(
    style.match(/h2\{overflow-wrap:anywhere\}/g) ?? [],
    `${label}: rules`,
  ).toHaveLength(1);
  expect(
    style.match(/\bh2\s*\{/g) ?? [],
    `${label}: h2 selectors`,
  ).toHaveLength(1);
  expect(
    style.match(/overflow-wrap/g) ?? [],
    `${label}: style overflow-wrap declarations`,
  ).toHaveLength(1);
  expect(html, `${label}: shared style tail`).toContain(STYLE_TAIL);
  for (const tag of h2Tags(html)) {
    expect(tag, `${label}: inline h2 wrap`).not.toMatch(/overflow-wrap/i);
  }
  expect(html, `${label}: scripts/images/links`).not.toMatch(
    /<(?:script|img|picture|svg|image|link|iframe|object|embed|a)\b/i,
  );
  expect(html, `${label}: external fonts`).not.toMatch(
    /@font-face|@import|url\s*\(/i,
  );
}

const HEADING_STYLE =
  'style="margin:0;font-size:16px;line-height:1.4;color:#111827"';

describe('shared email heading wrap rule', () => {
  it('emits exactly one shared h2 wrap rule for en/de, metadata states and run shapes', () => {
    const failed = summaryFrom([
      buildScenario({
        name: 'Checkout fails',
        feature: 'Checkout',
        status: 'failed',
        durationMs: 1500,
      }),
      buildScenario({ name: 'Green one', status: 'passed' }),
    ]);
    const allPassed = summaryFrom(
      [
        buildScenario({
          name: 'Passed scenario should not be listed',
          status: 'passed',
        }),
      ],
      'passed',
    );
    const empty = buildSummary({ status: 'unknown' });
    const runs = [
      { kind: 'failed', summary: failed, marker: 'Checkout fails' },
      {
        kind: 'all-passed',
        summary: allPassed,
        marker: 'Passed scenario should not be listed',
      },
      { kind: 'empty', summary: empty, marker: '' },
    ] as const;
    const modes: Array<{
      label: string;
      options: EmailOptions;
      renderedMetadata: boolean;
    }> = [
      { label: 'metadata absent', options: {}, renderedMetadata: false },
      {
        label: 'includeMetadata false',
        options: { includeMetadata: false },
        renderedMetadata: false,
      },
      {
        label: 'includeMetadata false with metadata',
        options: { includeMetadata: false, metadata: META },
        renderedMetadata: false,
      },
      {
        label: 'includeMetadata true with entries',
        options: { includeMetadata: true, metadata: META },
        renderedMetadata: true,
      },
      {
        label: 'includeMetadata true with empty metadata',
        options: { includeMetadata: true, metadata: {} },
        renderedMetadata: false,
      },
      {
        label: 'includeMetadata true with omitted metadata',
        options: { includeMetadata: true },
        renderedMetadata: false,
      },
      {
        label: 'includeMetadata true with no remaining entries',
        options: {
          includeMetadata: true,
          metadata: { '': 'x', Empty: '', Whitespace: ' \t\n ' },
        },
        renderedMetadata: false,
      },
    ];
    const labelsByLocale = {
      en: {
        failed: 'Failed scenarios',
        metadata: 'Metadata',
        noFailure: 'No failed scenarios.',
        empty: 'No scenarios in this run.',
      },
      de: {
        failed: 'Fehlgeschlagene Szenarien',
        metadata: 'Metadaten',
        noFailure: 'Keine fehlgeschlagenen Szenarien.',
        empty: 'Keine Szenarien in diesem Lauf.',
      },
    } as const;

    for (const locale of ['en', 'de'] as const) {
      const localeOptions: EmailOptions = locale === 'en' ? {} : { locale };
      const labels = labelsByLocale[locale];
      for (const run of runs) {
        const base = render(run.summary, { title: TITLE, ...localeOptions });
        for (const mode of modes) {
          const label = `${locale} ${run.kind} ${mode.label}`;
          const html = render(run.summary, {
            title: TITLE,
            ...localeOptions,
            ...mode.options,
          });
          expectSharedRule(html, label);
          if (!mode.renderedMetadata) expect(html, label).toBe(base);

          const text = plainText(html);
          const h2 = h2Tags(html);
          const failedHeading = `<h2 ${HEADING_STYLE}>${labels.failed}</h2>`;
          const metadataHeading = `<h2 ${HEADING_STYLE}>${labels.metadata}</h2>`;
          if (run.kind === 'empty') {
            expect(text, label).toContain(labels.empty);
            expect(html, label).not.toContain(failedHeading);
            if (mode.renderedMetadata) {
              expect(h2, label).toHaveLength(1);
              expect(html, label).toContain(metadataHeading);
              expect(text, label).toContain('Branch: main');
              expect(text, label).toContain('Build: 42');
            } else {
              expect(h2, label).toHaveLength(0);
              expect(html, label).not.toContain(metadataHeading);
              expect(text, label).not.toContain('Branch: main');
            }
          } else if (run.kind === 'all-passed') {
            expect(text, label).toContain(labels.noFailure);
            expect(text, label).not.toContain(run.marker);
            if (mode.renderedMetadata) {
              expect(html, label).toContain(metadataHeading);
              expect(text, label).toContain('Branch: main');
              expect(text, label).toContain('Build: 42');
            } else {
              expect(html, label).not.toContain(metadataHeading);
              expect(text, label).not.toContain('Branch: main');
            }
          } else {
            expect(text, label).toContain(run.marker);
            expect(html, label).toContain(failedHeading);
            if (mode.renderedMetadata) {
              expect(html, label).toContain(metadataHeading);
              expect(text, label).toContain('Branch: main');
              expect(text, label).toContain('Build: 42');
            } else {
              expect(html, label).not.toContain(metadataHeading);
              expect(text, label).not.toContain('Branch: main');
            }
          }
        }
      }
    }
  });

  it('keeps default, metadata-off and empty/omitted metadata byte-equal with the shared rule', async () => {
    const { screenshot, fixture, german } = await fixtures();
    const eight = summaryFrom(failedScenarios(8));
    const cases: Array<[string, ReportSummary, EmailOptions]> = [
      ['screenshot en', screenshot, S15_OPTIONS],
      ['fixture en', fixture, { title: 'Email errors', now: NOW }],
      ['eight en', eight, S15_OPTIONS],
      [
        'screenshot de',
        screenshot,
        { title: 'Monatsbericht', locale: 'de', now: NOW },
      ],
      [
        'german fixture',
        german,
        { title: 'Monatsbericht', locale: 'de', now: NOW },
      ],
    ];
    const variants: Array<[string, EmailOptions]> = [
      ['includeMetadata false', { includeMetadata: false }],
      ['metadata without includeMetadata', { metadata: META }],
      [
        'includeMetadata false with metadata',
        { includeMetadata: false, metadata: META },
      ],
      ['includeMetadata true without metadata', { includeMetadata: true }],
      [
        'includeMetadata true with empty metadata',
        { includeMetadata: true, metadata: {} },
      ],
      [
        'includeMetadata true with no remaining entries',
        {
          includeMetadata: true,
          metadata: { '': 'x', Empty: '', Whitespace: ' \t\n ' },
        },
      ],
    ];

    for (const [label, summary, options] of cases) {
      const base = renderEmail(summary, options);
      expectSharedRule(base, `${label} default`);
      for (const [variant, extra] of variants) {
        const html = renderEmail(summary, { ...options, ...extra });
        expect(html, `${label}: ${variant}`).toBe(base);
        expect(html, `${label}: ${variant}`).not.toContain('>Metadata</h2>');
        expect(html, `${label}: ${variant}`).not.toContain('>Metadaten</h2>');
        expect(html, `${label}: ${variant}`).not.toContain('Branch: main');
      }
    }
  });

  it('keeps rendered non-empty metadata-block emails byte-identical to the measured baseline', async () => {
    const { screenshot, fixture } = await fixtures();
    const eight = summaryFrom(failedScenarios(8));
    const invariants: Array<{
      label: string;
      summary: ReportSummary;
      options: EmailOptions;
      bytes: number;
      sha: string;
    }> = [
      {
        label: 'English fixture metadata',
        summary: fixture,
        options: {
          title: 'Email errors',
          now: NOW,
          includeMetadata: true,
          metadata: META,
        },
        bytes: 6683,
        sha: 'acfe714bc744051adbe3957b0c1ea5d63173d72306588649ab2cc5f0ac12226d',
      },
      {
        label: 'German screenshot metadata',
        summary: screenshot,
        options: {
          title: 'Monatsbericht',
          locale: 'de',
          now: NOW,
          includeMetadata: true,
          metadata: META,
        },
        bytes: 5423,
        sha: '14b6d06f5e57f53e6c4e5b258cf3ca1a8932eda4ad6be8b974434d39ad058adf',
      },
      {
        label: 'English eight-failure metadata',
        summary: eight,
        options: {
          ...S15_OPTIONS,
          includeMetadata: true,
          metadata: META,
        },
        bytes: 6662,
        sha: '47e4be292c7c2fdf11b6561c708d176e2083c95fac6eb7d89142843ebb2d2bf4',
      },
      {
        label: 'German eight-failure metadata',
        summary: eight,
        options: {
          title: 'Monatsbericht',
          locale: 'de',
          accent: '#1b5e20',
          reportName: 'report.html',
          now: NOW,
          includeMetadata: true,
          metadata: META,
        },
        bytes: 6800,
        sha: 'a7482a6c4e54b297d411e0ccb40ae9f3f5e52cb9b45ac684bc82cb96d7a84fc5',
      },
    ];

    for (const entry of invariants) {
      const html = renderEmail(entry.summary, entry.options);
      expectSharedRule(html, entry.label);
      expect(html, `${entry.label}: duplicate rule`).not.toContain(
        `${RULE}${RULE}`,
      );
      expect(Buffer.byteLength(html, 'utf8'), `${entry.label}: bytes`).toBe(
        entry.bytes,
      );
      expect(sha256(html), `${entry.label}: sha`).toBe(entry.sha);
      const metadataLabel =
        entry.options.locale === 'de' ? 'Metadaten' : 'Metadata';
      const failedLabel =
        entry.options.locale === 'de'
          ? 'Fehlgeschlagene Szenarien'
          : 'Failed scenarios';
      expect(html, `${entry.label}: metadata heading`).toContain(
        `<h2 ${HEADING_STYLE}>${metadataLabel}</h2>`,
      );
      expect(html, `${entry.label}: failed heading`).toContain(
        `<h2 ${HEADING_STYLE}>${failedLabel}</h2>`,
      );
      expect(plainText(html), `${entry.label}: rows`).toContain('Branch: main');
      expect(plainText(html), `${entry.label}: rows`).toContain('Build: 42');
    }
  });

  it('changes metadata-free defaults only by the added 27-byte rule line', async () => {
    const { screenshot, fixture, german } = await fixtures();
    const eight = summaryFrom(failedScenarios(8));
    const baselines: Array<{
      label: string;
      summary: ReportSummary;
      options: EmailOptions;
      bytes: number;
      sha: string;
    }> = [
      {
        label: 'S15 screenshot default',
        summary: screenshot,
        options: S15_OPTIONS,
        bytes: 4945,
        sha: '1a9290eb7075c073a766cacc5812b5069b79f4296ddb5fce41863c794c08dba5',
      },
      {
        label: 'S15 eight-failure default',
        summary: eight,
        options: S15_OPTIONS,
        bytes: 6253,
        sha: 'b73186e48138c2150ef154a1fa00e85bbe5ec60f309c8af825f3425ee5b720bb',
      },
      {
        label: 'S16 fixture default',
        summary: fixture,
        options: { title: 'Email errors', now: NOW },
        bytes: 6274,
        sha: '74fb89bbf30a79ee9c399c58260d13dfa5cbb881253ad9eff8ad4ef7def80f0e',
      },
      {
        label: 'German metadata-free default',
        summary: german,
        options: { title: 'Monatsbericht', locale: 'de', now: NOW },
        bytes: 5083,
        sha: 'ea7fedab0f75a9084f0fc68e74eb5cd6144999eff4f2adf05e254a146aef8b3d',
      },
      {
        label: 'German screenshot default',
        summary: screenshot,
        options: { title: 'Monatsbericht', locale: 'de', now: NOW },
        bytes: 5013,
        sha: '6da210aea9de1193efe8406a29a212e57893691644c3ab423c4c1b917b3111c2',
      },
      {
        label: 'German eight-failure default',
        summary: eight,
        options: {
          title: 'Monatsbericht',
          locale: 'de',
          accent: '#1b5e20',
          reportName: 'report.html',
          now: NOW,
        },
        bytes: 6390,
        sha: 'd89de6bd2c8ca52fa97d269bb14968a4217cab94e4e530aa2de538b9b5df328b',
      },
    ];

    expect(Buffer.byteLength(RULE_LINE, 'utf8')).toBe(27);
    for (const entry of baselines) {
      const html = renderEmail(entry.summary, entry.options);
      expect(html, `${entry.label}: deterministic`).toBe(
        renderEmail(entry.summary, entry.options),
      );
      expectSharedRule(html, entry.label);
      expect(Buffer.byteLength(html, 'utf8'), `${entry.label}: bytes`).toBe(
        entry.bytes + 27,
      );
      const marker = `${RULE_LINE}</style>`;
      expect(html, `${entry.label}: rule position`).toContain(marker);
      expect(
        sha256(html.replace(marker, '</style>')),
        `${entry.label}: baseline sha`,
      ).toBe(entry.sha);
    }
  });

  it('keeps failed and metadata heading markup/content unchanged without inline h2 wrap', async () => {
    const { german } = await fixtures();
    const plain = render(german, {
      title: 'Monatsbericht',
      locale: 'de',
      reportName: 'bericht.html',
    });
    const withMetadata = render(german, {
      title: 'Monatsbericht',
      locale: 'de',
      reportName: 'bericht.html',
      includeMetadata: true,
      metadata: META,
    });
    const failedHeading = `<h2 ${HEADING_STYLE}>Fehlgeschlagene Szenarien</h2>`;
    const metadataHeading = `<h2 ${HEADING_STYLE}>Metadaten</h2>`;
    const heading = 'Monatsbericht — Fehlgeschlagen';

    for (const [label, html] of [
      ['metadata-free German', plain],
      ['German metadata', withMetadata],
    ] as const) {
      expect(html, label).toContain(`<title>${heading}</title>`);
      expect(html, label).toContain(
        `<h1 style="margin:6px 0 12px;font-size:24px;line-height:1.3;color:#111827;overflow-wrap:anywhere">${heading}</h1>`,
      );
      expect(html, label).toContain(failedHeading);
      const text = plainText(html);
      expect(text, label).toContain('Überweisung ohne Deckung');
      expect(text, label).toContain('Szenarien mit Ergebnissen');
      expect(text, label).toContain('Erfolgsquote');
      expect(text, label).toContain(
        'Vollständiger Bericht: bericht.html. Bitte separat anhängen oder teilen.',
      );
      for (const tag of h2Tags(html)) {
        expect(tag, `${label}: h2 inline wrap`).not.toMatch(/overflow-wrap/i);
      }
      expect(html, label).not.toMatch(/@font-face|@import|url\s*\(/i);
      expect(html, label).not.toMatch(
        /<(?:script|img|picture|svg|image|link|iframe|object|embed|a)\b/i,
      );
    }
    expect(withMetadata).toContain(metadataHeading);
    expect(plainText(withMetadata)).toContain('Branch: main');
    expect(plainText(withMetadata)).toContain('Build: 42');
    expect(plain).not.toContain(metadataHeading);
  });

  it('keeps CLI --meta without --email-meta and empty --email-meta equal to default output', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    const dir = await mkdtemp(path.join(tmpdir(), 'tolkira-email-wrap-cli-'));
    tempDirs.push(dir);
    const input = fixturePath('messages', 'screenshot.ndjson');
    const summary = await summarizeReport(input);
    const expected = renderEmail(summary, { title: 'Mail run', now: NOW });
    const variants: Array<[string, string[]]> = [
      ['metadata-off --meta', ['--meta', 'Branch=main', '--meta', 'Build=42']],
      ['--email-meta without --meta', ['--email-meta']],
      ['--email-meta with empty entry', ['--email-meta', '--meta', 'Empty=']],
    ];

    for (const [label, extraArgs] of variants) {
      const email = path.join(dir, `${label.replaceAll(/\W+/g, '-')}.html`);
      let stderr = '';
      const code = await runCli(
        [input, '--email', email, '--title', 'Mail run', ...extraArgs],
        {
          stdout: () => undefined,
          stderr: (text) => {
            stderr += text;
          },
        },
      );
      expect(code, `${label}: ${stderr}`).toBe(0);
      expect(stderr, label).toBe('');
      const written = await readFile(email, 'utf8');
      expect(written, label).toBe(expected);
      expectSharedRule(written, label);
      expect(written, label).not.toContain('>Metadata</h2>');
      expect(written, label).not.toContain('>Metadaten</h2>');
    }
  });
});
