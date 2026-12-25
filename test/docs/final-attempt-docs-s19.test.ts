import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  de as generatedDe,
  en as generatedEn,
} from '../../src/i18n/catalogs.js';

function readText(relative: string): string {
  return readFileSync(new URL(`../../${relative}`, import.meta.url), 'utf8');
}

function readJson(relative: string): unknown {
  return JSON.parse(readText(relative)) as unknown;
}

function normalized(text: string): string {
  return text.replaceAll(/\s+/g, ' ');
}

function contextsFor(
  text: string,
  tokens: string[],
  before: number,
  after: number,
): string {
  const contexts: string[] = [];
  for (const token of tokens) {
    let from = 0;
    while (from <= text.length) {
      const index = text.indexOf(token, from);
      if (index < 0) break;
      contexts.push(text.slice(Math.max(0, index - before), index + after));
      from = index + token.length;
    }
  }
  return contexts.join('\n');
}

interface EnglishEntry {
  message: string;
  description: string;
}

const docs = {
  agent: normalized(readText('docs/AGENT-INTERFACE.md')),
  i18n: normalized(readText('docs/I18N.md')),
  playwright: normalized(readText('docs/PLAYWRIGHT-JSON.md')),
} as const;

describe('S19 final-attempt catalog and documentation', () => {
  it('adds report.finalAttemptMeta Final attempt / Letzter Versuch with parity and no extra keys', () => {
    const en = readJson('src/i18n/locales/en.json') as Record<
      string,
      EnglishEntry
    >;
    const de = readJson('src/i18n/locales/de.json') as Record<string, string>;

    expect(Object.keys(en)).toHaveLength(231);
    expect(Object.keys(de)).toHaveLength(231);
    expect(Object.keys(en)).toEqual(Object.keys(en).sort());
    expect(Object.keys(de)).toEqual(Object.keys(de).sort());
    expect(Object.keys(de)).toEqual(Object.keys(en));
    expect(Object.keys(en).filter((key) => /final/i.test(key))).toEqual([
      'report.finalAttemptMeta',
    ]);
    expect(Object.keys(de).filter((key) => /final/i.test(key))).toEqual([
      'report.finalAttemptMeta',
    ]);

    const attemptKeys = [
      'format.attemptedRatio',
      'format.noAttempts',
      'format.passedOfAttempted',
      'format.skippedNotAttempts',
      'report.attemptMeta',
      'report.earlierAttempt',
      'report.earlierAttemptImage',
      'report.earlierAttempts',
      'report.finalAttemptMeta',
    ].sort();
    expect(
      Object.keys(en)
        .filter((key) => /attempt/i.test(key))
        .sort(),
    ).toEqual(attemptKeys);
    expect(
      Object.keys(de)
        .filter((key) => /attempt/i.test(key))
        .sort(),
    ).toEqual(attemptKeys);

    expect(en['report.finalAttemptMeta']?.message).toBe('Final attempt');
    expect(en['report.finalAttemptMeta']?.description.trim()).toBeTruthy();
    expect(de['report.finalAttemptMeta']).toBe('Letzter Versuch');
    expect(en['report.attemptMeta']?.message).toBe('Attempt: {count}');
    expect(de['report.attemptMeta']).toBe('Versuch: {count}');
    expect(en['report.earlierAttempt']?.message).toBe('Attempt {count}');
    expect(de['report.earlierAttempt']).toBe('Versuch {count}');
    expect(
      (generatedEn as unknown as Record<string, string>)[
        'report.finalAttemptMeta'
      ],
    ).toBe('Final attempt');
    expect(
      (generatedDe as unknown as Record<string, string>)[
        'report.finalAttemptMeta'
      ],
    ).toBe('Letzter Versuch');
  });

  it('documents report.finalAttemptMeta Final attempt/Letzter Versuch and the single-attempt fallback in I18N.md', () => {
    expect(docs.i18n).toContain('report.finalAttemptMeta');
    expect(docs.i18n).toContain('Final attempt');
    expect(docs.i18n).toContain('Letzter Versuch');
    const label = contextsFor(
      docs.i18n,
      ['report.finalAttemptMeta'],
      700,
      1400,
    );
    expect(label).toContain('Final attempt');
    expect(label).toContain('Letzter Versuch');
    expect(label).toMatch(/earlier attempts|retried scenario/i);
    expect(label).toMatch(/Attempt:/);
  });

  it('documents the conditional final-attempt label and raw retry index in PLAYWRIGHT-JSON.md', () => {
    const retryRow = contextsFor(docs.playwright, ['`result.retry`'], 300, 600);
    expect(retryRow).toContain('attempt index');
    expect(retryRow).toContain('Final attempt');
    expect(retryRow).toMatch(
      /single[- ]attempt|without earlier|no earlier|not retried/i,
    );
    expect(retryRow).toMatch(/Attempt:\s*(?:retry \+ 1|<n>)/);

    const earlier = docs.playwright.slice(
      docs.playwright.lastIndexOf('### Earlier attempts'),
    );
    expect(earlier).toContain('Final attempt');
    expect(earlier).toMatch(/earlier|retried/i);
  });

  it('documents the final-attempt label, earlier list and raw summary attempt in AGENT-INTERFACE.md', () => {
    const earlier = contextsFor(
      docs.agent,
      ['Earlier attempts are report-only.'],
      300,
      1600,
    );
    expect(earlier).toContain('Final attempt');
    expect(earlier).toMatch(/report\.finalAttemptMeta|locali[sz]ed/i);
    expect(earlier).toMatch(/Attempt:/);
    expect(earlier).toMatch(/summary/i);
    expect(earlier).toMatch(/raw|index/i);
  });
});
