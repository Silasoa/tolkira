import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { renderEmail, type EmailOptions } from '../../src/email.js';
import {
  renderEmail as exportedRenderEmail,
  summarizeReport,
} from '../../src/index.js';
import { createTranslator } from '../../src/render/i18n.js';
import {
  SUMMARY_SCHEMA_VERSION,
  type ReportSummary,
  type StatusCounts,
  type SummaryScenario,
  type SummaryStatus,
  type SummaryStep,
} from '../../src/summary.js';
import { fixturePath } from '../helpers/fixtures.js';

const NOW = new Date('2026-11-20T09:30:00.000Z');
const ORDERED_DURATIONS = [5000, 1000, 8000, 2000, 7000, 3000, 6000, 4000];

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
  uri?: string;
  executed?: boolean;
  durationMs?: number;
  steps?: SummaryStep[];
}): SummaryScenario {
  return {
    name: input.name,
    uri: input.uri ?? 'features/s15.feature',
    feature: input.feature ?? 'Checkout',
    status: input.status ?? 'failed',
    executed: input.executed ?? true,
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

function failedScenario(
  index: number,
  overrides: Partial<SummaryScenario> = {},
): SummaryScenario {
  const number = index + 1;
  return {
    ...buildScenario({
      name: `Failure ${pad(number)}`,
      feature: `Feature ${pad(number)}`,
      status: 'failed',
      durationMs: ORDERED_DURATIONS[index % ORDERED_DURATIONS.length] ?? 0,
    }),
    ...overrides,
  };
}

function failedScenarios(count: number): SummaryScenario[] {
  return Array.from({ length: count }, (_, index) => failedScenario(index));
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

// Keep the Red tree typechecking until EmailOptions declares maxFailed.
function withMaxFailed(
  value: unknown,
  options: EmailOptions = {},
): EmailOptions {
  return { ...options, maxFailed: value } as unknown as EmailOptions;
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

function flat(value: string): string {
  return value.replaceAll(/\s+/g, ' ').trim();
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

describe('S15 email failure cap API and rendering', () => {
  it('accepts maxFailed boundaries 1 and 50, explicit 5 and undefined matching the default', () => {
    const summary = summaryFrom(failedScenarios(8));
    const base = render(summary);

    expect(render(summary, withMaxFailed(undefined))).toBe(base);
    expect(render(summary, withMaxFailed(5))).toBe(base);
    expect(render(summary, withMaxFailed(5.0))).toBe(base);

    const one = plainText(render(summary, withMaxFailed(1)));
    expect(one).toContain('Failure 01');
    expect(one).not.toContain('Failure 02');
    expect(one).toContain('7 more failed scenarios');

    const fifty = plainText(render(summary, withMaxFailed(50)));
    for (let index = 1; index <= 8; index += 1) {
      expect(fifty, `Failure ${pad(index)}`).toContain(`Failure ${pad(index)}`);
    }
    expect(fifty).not.toMatch(/more failed scenario/i);
  });

  it('rejects invalid maxFailed values with a clear error naming maxFailed before rendering', () => {
    const summary = summaryFrom(failedScenarios(2));
    const invalid: unknown[] = [
      0,
      51,
      -1,
      1.5,
      50.1,
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
      '5',
      '',
      null,
      true,
      false,
      [],
      [3],
      {},
      { n: 3 },
    ];

    for (const value of invalid) {
      const label = `maxFailed ${JSON.stringify(value)}`;
      const error = thrownBy(() => renderEmail(summary, withMaxFailed(value)));
      expect(error.message, label).toMatch(/maxFailed/);
      expect(error.message, label).toMatch(/1\D{1,16}50/);
    }

    for (const status of ['passed', 'unknown'] as const) {
      const empty = buildSummary({ status });
      const error = thrownBy(() => renderEmail(empty, withMaxFailed(0)));
      expect(error.message, status).toMatch(/maxFailed/);
      expect(error.message, status).toMatch(/1\D{1,16}50/);
    }
  });

  it('declares maxFailed?: number on EmailOptions and exports renderEmail with the same behavior', async () => {
    const source = await readFile(
      new URL('../../src/email.ts', import.meta.url),
      'utf8',
    );
    const emailOptionsBlock =
      /export interface EmailOptions \{([\s\S]*?)\n\}/.exec(source)?.[1] ?? '';
    expect(emailOptionsBlock).toMatch(/maxFailed\?:\s*number/);

    const summary = summaryFrom(failedScenarios(8));
    const options = withMaxFailed(2, { now: NOW });
    expect(exportedRenderEmail(summary, options)).toBe(
      renderEmail(summary, options),
    );
  });

  it('lists the first maxFailed failures in summary order with feature, name, status and duration and no links or step bodies', () => {
    const scenarios = failedScenarios(8).map((scenario, index) => ({
      ...scenario,
      steps: [
        {
          keyword: 'Then ',
          text: `TOP SECRET STEP BODY ${index + 1}`,
          status: 'failed' as const,
          durationMs: scenario.durationMs,
        },
      ],
    }));
    const summary = summaryFrom(scenarios);
    const html = render(summary, withMaxFailed(3));
    const text = plainText(html);
    const shown = ['Failure 01', 'Failure 02', 'Failure 03'];

    for (const name of shown) expect(text).toContain(name);
    for (let number = 4; number <= 8; number += 1) {
      expect(text).not.toContain(`Failure ${pad(number)}`);
    }
    expect(text.indexOf('Failure 01')).toBeLessThan(text.indexOf('Failure 02'));
    expect(text.indexOf('Failure 02')).toBeLessThan(text.indexOf('Failure 03'));

    for (const [index, name] of shown.entries()) {
      expect(text, name).toContain(`Feature ${pad(index + 1)}`);
      expect(text, name).toContain(
        `${(ORDERED_DURATIONS[index] ?? 0) / 1000} s`,
      );
    }
    expect(text.match(/Failed ·/g)).toHaveLength(3);
    expect(text).toContain('5 more failed scenarios');
    expect(text).not.toContain('TOP SECRET STEP');
    expect(html).not.toMatch(/<a\b/i);
    expect(html).not.toMatch(/\bhref\s*=/i);
  });

  it('uses the existing localized moreFailures plural in English and German', () => {
    const summary = summaryFrom(failedScenarios(8));
    const en = createTranslator('en');
    const de = createTranslator('de');

    const en3 = plainText(render(summary, withMaxFailed(3)));
    expect(en3).toContain('5 more failed scenarios');
    expect(en3).toContain(flat(en.t('email.moreFailures', { count: 5 })));

    const en7 = plainText(render(summary, withMaxFailed(7)));
    expect(en7).toContain('Failure 07');
    expect(en7).not.toContain('Failure 08');
    expect(en7).toContain('1 more failed scenario');
    expect(en7).not.toContain('1 more failed scenarios');

    const enDefault = plainText(render(summary));
    expect(enDefault).toContain('3 more failed scenarios');

    const de3 = plainText(render(summary, withMaxFailed(3, { locale: 'de' })));
    expect(de3).toContain('5 weitere fehlgeschlagene Szenarien');
    expect(de3).toContain(flat(de.t('email.moreFailures', { count: 5 })));
    expect(de3).toContain('Fehlgeschlagen ·');
    expect(de3).not.toContain('more failed scenario');

    const de7 = plainText(render(summary, withMaxFailed(7, { locale: 'de' })));
    expect(de7).toContain('Failure 07');
    expect(de7).not.toContain('Failure 08');
    expect(de7).toContain('1 weiteres fehlgeschlagenes Szenario');
    expect(de7).not.toContain('1 weitere fehlgeschlagene Szenarien');

    const deDefault = plainText(render(summary, { locale: 'de' }));
    expect(deDefault).toContain('3 weitere fehlgeschlagene Szenarien');
  });

  it('omits the more-failures note when failures do not exceed the cap and keeps zero-failure states unchanged', () => {
    const three = summaryFrom(failedScenarios(3));
    for (const cap of [3, 10, 50]) {
      const text = plainText(render(three, withMaxFailed(cap)));
      for (const name of ['Failure 01', 'Failure 02', 'Failure 03']) {
        expect(text, `cap ${cap}`).toContain(name);
      }
      expect(text, `cap ${cap}`).not.toMatch(/more failed scenario/i);
      expect(text, `cap ${cap}`).not.toContain('weitere');
    }

    const eight = summaryFrom(failedScenarios(8));
    const eightCap8 = plainText(render(eight, withMaxFailed(8)));
    expect(eightCap8).toContain('Failure 08');
    expect(eightCap8).not.toMatch(/more failed scenario/i);

    const one = summaryFrom(failedScenarios(1));
    const oneCap1 = plainText(render(one, withMaxFailed(1)));
    expect(oneCap1).toContain('Failure 01');
    expect(oneCap1).not.toMatch(/more failed scenario/i);

    const passed = buildSummary({
      status: 'passed',
      counts: {
        features: 1,
        scenarios: statusCounts({ passed: 1 }),
        steps: statusCounts({ passed: 1 }),
      },
      scenarios: [buildScenario({ name: 'Green', status: 'passed' })],
    });
    const passedBase = render(passed);
    expect(render(passed, withMaxFailed(1))).toBe(passedBase);
    expect(render(passed, withMaxFailed(50))).toBe(passedBase);
    const passedText = plainText(passedBase);
    expect(passedText).toContain('No failed scenarios.');
    expect(passedText).not.toMatch(/more failed scenario/i);

    for (const status of ['pending', 'unknown'] as const) {
      const nonPassing = buildSummary({
        status,
        counts: {
          features: 1,
          scenarios: statusCounts({ [status]: 1 }),
          steps: statusCounts(),
        },
        scenarios: [buildScenario({ name: 'Needs attention', status })],
      });
      const base = render(nonPassing);
      expect(render(nonPassing, withMaxFailed(1))).toBe(base);
      expect(render(nonPassing, withMaxFailed(50))).toBe(base);
      const text = plainText(base);
      expect(text, status).toContain('No failed scenarios');
      expect(text, status).not.toMatch(/more failed scenario/i);
    }
  });

  it('keeps the default five-failure email bytes pinned with the shared heading wrap', async () => {
    const screenshotSummary = await summarizeReport(
      fixturePath('messages', 'screenshot.ndjson'),
    );
    const options: EmailOptions = {
      title: 'S15 default',
      reportName: 'report.html',
      accent: '#1b5e20',
      now: NOW,
    };
    const screenshotHtml = renderEmail(screenshotSummary, options);
    expect(sha256(screenshotHtml)).toBe(
      '7c3f0e34f4f4890043318092550857e3da8ab281cc7d6036d9aa1b4f61246592',
    );
    expect(screenshotHtml).toBe(
      renderEmail(screenshotSummary, withMaxFailed(5, options)),
    );

    const eight = summaryFrom(failedScenarios(8));
    const eightHtml = renderEmail(eight, options);
    expect(sha256(eightHtml)).toBe(
      '7a423272433f0578d7f28cf5f134e6cbfce26838e33c7049cd3acfea0b806a71',
    );
    expect(eightHtml).toBe(renderEmail(eight, withMaxFailed(5, options)));
    expect(eightHtml).toBe(
      renderEmail(eight, withMaxFailed(undefined, options)),
    );
  });

  it('keeps a 50-row long-name email under the 100 KB budget and lists every row', () => {
    const longX = 'x'.repeat(200);
    const longY = 'y'.repeat(200);
    const scenarios = Array.from({ length: 50 }, (_, index) => {
      const number = pad(index + 1);
      return buildScenario({
        name: `Failure ${number} ${longX}`,
        feature: `Feature ${number} ${longY}`,
        status: 'failed',
        durationMs: 1000,
      });
    });
    const summary = summaryFrom(scenarios);
    const html = render(summary, withMaxFailed(50));
    const text = plainText(html);

    expect(Buffer.byteLength(html, 'utf8')).toBeLessThan(100 * 1024);
    for (let number = 1; number <= 50; number += 1) {
      expect(text, `Failure ${pad(number)}`).toContain(
        `Failure ${pad(number)} `,
      );
    }
    expect(text).not.toMatch(/more failed scenario/i);
    expect(text).toContain('…');
    expect(html).not.toContain(longX);
  });

  it('escapes hostile names and keeps expanded rows inert when maxFailed is raised', () => {
    const scenarios = failedScenarios(7).map((scenario, index) =>
      index === 0
        ? {
            ...scenario,
            name: '"><script>alert(1)</script>',
            feature: '<img src=x onerror="alert(2)">',
          }
        : scenario,
    );
    const summary = summaryFrom(scenarios);
    const html = render(summary, withMaxFailed(7));
    const text = plainText(html);

    expect(html).not.toMatch(/<script\b/i);
    expect(html).not.toMatch(/<img\b/i);
    expect(html).not.toMatch(/<[^>]*\sonerror\s*=/i);
    expect(html).toContain('&lt;img');
    expect(html).toContain('&lt;script');
    expect(text).toContain('"><script>alert(1)</script>');
    expect(text).toContain('Failure 07');
    expect(text).not.toMatch(/more failed scenario/i);
  });

  it('pins the email catalog key list including email.metadataLabel', async () => {
    const en = JSON.parse(
      await readFile(
        new URL('../../src/i18n/locales/en.json', import.meta.url),
        'utf8',
      ),
    ) as Record<string, { message?: string }>;
    const de = JSON.parse(
      await readFile(
        new URL('../../src/i18n/locales/de.json', import.meta.url),
        'utf8',
      ),
    ) as Record<string, string>;
    const keys = [
      'email.attachments',
      'email.duration',
      'email.empty',
      'email.errorLabel',
      'email.failedTitle',
      'email.features',
      'email.footer',
      'email.generated',
      'email.metadataLabel',
      'email.moreFailures',
      'email.noFailures',
      'email.noFailuresStatus',
      'email.passRate',
      'email.passRateNote',
      'email.reportMissing',
      'email.reportNote',
      'email.steps',
      'email.title',
      'email.unexecuted',
    ];

    expect(
      Object.keys(en)
        .filter((key) => key.startsWith('email.'))
        .sort(),
    ).toEqual(keys);
    expect(
      Object.keys(de)
        .filter((key) => key.startsWith('email.'))
        .sort(),
    ).toEqual(keys);
    expect(en['email.moreFailures']?.message).toContain(
      'one {# more failed scenario}',
    );
    expect(en['email.moreFailures']?.message).toContain(
      'other {# more failed scenarios}',
    );
    expect(de['email.moreFailures']).toContain(
      'one {# weiteres fehlgeschlagenes Szenario}',
    );
    expect(de['email.moreFailures']).toContain(
      'other {# weitere fehlgeschlagene Szenarien}',
    );
  });
});
