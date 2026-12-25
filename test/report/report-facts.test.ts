import { existsSync, readFileSync } from 'node:fs';
import type { TestStepResult } from '@cucumber/messages';
import { describe, expect, it } from 'vitest';
import {
  countStatus,
  durationMs,
  emptyStatusCounts,
  finiteDuration,
  outlineCoordinate,
  scenarioStatus,
  statusOf,
  type StatusCounts,
} from '../../src/report/facts.js';
import type {
  ReportAttachment,
  ReportBackground,
  ReportCi,
  ReportCounts,
  ReportEarlierAttempt,
  ReportEnvironment,
  ReportFeature,
  ReportHook,
  ReportModel,
  ReportOutline,
  ReportRule,
  ReportRunHook,
  ReportScenario,
  ReportStep,
} from '../../src/report/types.js';

const CANONICAL_STATUSES = [
  'passed',
  'failed',
  'skipped',
  'pending',
  'undefined',
  'ambiguous',
  'unknown',
] as const;

const EMPTY_COUNTS: StatusCounts = {
  total: 0,
  passed: 0,
  failed: 0,
  skipped: 0,
  pending: 0,
  undefined: 0,
  ambiguous: 0,
  unknown: 0,
};

const REPORT_TYPE_NAMES = [
  'ReportAttachment',
  'ReportBackground',
  'ReportCi',
  'ReportCounts',
  'ReportEarlierAttempt',
  'ReportEnvironment',
  'ReportFeature',
  'ReportHook',
  'ReportModel',
  'ReportOutline',
  'ReportRule',
  'ReportRunHook',
  'ReportScenario',
  'ReportStep',
] as const;

type ReportTypeShape = {
  attachment: ReportAttachment;
  background: ReportBackground;
  ci: ReportCi;
  counts: ReportCounts;
  earlierAttempt: ReportEarlierAttempt;
  environment: ReportEnvironment;
  feature: ReportFeature;
  hook: ReportHook;
  model: ReportModel;
  outline: ReportOutline;
  rule: ReportRule;
  runHook: ReportRunHook;
  scenario: ReportScenario;
  step: ReportStep;
};

const sharedTypeProbe: Partial<ReportTypeShape> = {};

const factsSourceUrl = new URL('../../src/report/facts.ts', import.meta.url);
const typesSourceUrl = new URL('../../src/report/types.ts', import.meta.url);
const modelSourceUrl = new URL('../../src/report/model.ts', import.meta.url);
const summarySourceUrl = new URL('../../src/summary.ts', import.meta.url);

function sourceOf(url: URL): string {
  return readFileSync(url, 'utf8');
}

function namedImports(source: string, specifier: string): string[] {
  const names: string[] = [];
  const pattern = /import\s+(?:type\s+)?\{([^}]*)\}\s+from\s+['"]([^'"]+)['"]/g;
  for (const match of source.matchAll(pattern)) {
    if (match[2] !== specifier) continue;
    for (const entry of (match[1] ?? '').split(',')) {
      const name = entry
        .trim()
        .replace(/^type\s+/, '')
        .split(/\s+as\s+/)[0];
      if (name !== undefined && name.length > 0) names.push(name);
    }
  }
  return names;
}

function testResult(status: string | undefined): TestStepResult {
  return {
    duration: { seconds: 0, nanos: 0 },
    status,
  } as unknown as TestStepResult;
}

describe('statusOf', () => {
  it('returns each canonical status unchanged', () => {
    for (const status of CANONICAL_STATUSES) {
      expect(statusOf(status), status).toBe(status);
    }
  });

  it('normalizes string case before the membership guard', () => {
    expect(statusOf('PASSED')).toBe('passed');
    expect(statusOf('Failed')).toBe('failed');
    expect(statusOf('PaSsEd')).toBe('passed');
    expect(statusOf('UNKNOWN')).toBe('unknown');
  });

  it('falls back to unknown for non-strings and non-members', () => {
    const rejected: unknown[] = [
      undefined,
      null,
      '',
      'bogus',
      123,
      {},
      [],
      true,
      'passed ',
      ' passed',
    ];
    for (const value of rejected) {
      expect(statusOf(value), String(value)).toBe('unknown');
    }
  });
});

describe('durationMs', () => {
  it('returns zero for missing, zero or non-positive durations', () => {
    expect(durationMs(undefined)).toBe(0);
    expect(durationMs({ seconds: 0, nanos: 0 })).toBe(0);
    expect(durationMs({ seconds: -1, nanos: 0 })).toBe(0);
    expect(durationMs({ seconds: 0, nanos: -500_000_000 })).toBe(0);
  });

  it('converts seconds and nanos to milliseconds rounded to three decimals', () => {
    expect(durationMs({ seconds: 1, nanos: 500_000_000 })).toBe(1500);
    expect(durationMs({ seconds: 0, nanos: 1 })).toBe(0);
    expect(durationMs({ seconds: 0, nanos: 123_456_789 })).toBe(123.457);
    expect(durationMs({ seconds: 0, nanos: 1_000 })).toBe(0.001);
    expect(durationMs({ seconds: 1, nanos: -500_000_000 })).toBe(500);
  });

  it('ignores non-finite parts and keeps the finite contribution', () => {
    expect(durationMs({ seconds: NaN, nanos: 500_000_000 })).toBe(500);
    expect(durationMs({ seconds: 1, nanos: NaN })).toBe(1000);
    expect(durationMs({ seconds: Infinity, nanos: 0 })).toBe(0);
    expect(durationMs({ seconds: 0, nanos: Infinity })).toBe(0);
    expect(durationMs({ seconds: 1, nanos: -Infinity })).toBe(1000);
  });
});

describe('finiteDuration', () => {
  it('clamps non-finite and non-positive values to zero', () => {
    expect(finiteDuration(0)).toBe(0);
    expect(finiteDuration(-5)).toBe(0);
    expect(finiteDuration(NaN)).toBe(0);
    expect(finiteDuration(Infinity)).toBe(0);
    expect(finiteDuration(-Infinity)).toBe(0);
  });

  it('rounds positive finite milliseconds to three decimals', () => {
    expect(finiteDuration(12.3456)).toBe(12.346);
    expect(finiteDuration(0.0004)).toBe(0);
    expect(finiteDuration(0.001)).toBe(0.001);
    expect(finiteDuration(100)).toBe(100);
  });
});

describe('status counts', () => {
  it('returns a fresh empty counts object with all eight keys', () => {
    const first: StatusCounts = emptyStatusCounts();
    expect(first).toEqual(EMPTY_COUNTS);
    expect(Object.keys(first).sort()).toEqual([
      'ambiguous',
      'failed',
      'passed',
      'pending',
      'skipped',
      'total',
      'undefined',
      'unknown',
    ]);
    const second = emptyStatusCounts();
    expect(second).not.toBe(first);
    expect(second).toEqual(EMPTY_COUNTS);
    first.passed += 1;
    expect(second.passed).toBe(0);
  });

  it('increments total and exactly the selected bucket for every status', () => {
    for (const status of CANONICAL_STATUSES) {
      const counts: StatusCounts = emptyStatusCounts();
      countStatus(counts, status);
      expect(counts.total, status).toBe(1);
      for (const other of CANONICAL_STATUSES) {
        expect(counts[other], `${status} -> ${other}`).toBe(
          other === status ? 1 : 0,
        );
      }
    }
  });

  it('accumulates repeated and mixed statuses', () => {
    const counts: StatusCounts = emptyStatusCounts();
    countStatus(counts, 'passed');
    countStatus(counts, 'passed');
    countStatus(counts, 'failed');
    countStatus(counts, 'unknown');
    expect(counts).toEqual({
      total: 4,
      passed: 2,
      failed: 1,
      skipped: 0,
      pending: 0,
      undefined: 0,
      ambiguous: 0,
      unknown: 1,
    });
  });
});

describe('scenarioStatus', () => {
  it('returns unknown for an empty results list', () => {
    expect(scenarioStatus([])).toBe('unknown');
  });

  it('returns the status of a single result in lowercase', () => {
    expect(scenarioStatus([testResult('PASSED')])).toBe('passed');
    expect(scenarioStatus([testResult('UNKNOWN')])).toBe('unknown');
  });

  it('returns the worst status across results', () => {
    expect(scenarioStatus([testResult('PASSED'), testResult('PASSED')])).toBe(
      'passed',
    );
    expect(scenarioStatus([testResult('PASSED'), testResult('FAILED')])).toBe(
      'failed',
    );
    expect(scenarioStatus([testResult('FAILED'), testResult('PASSED')])).toBe(
      'failed',
    );
    expect(scenarioStatus([testResult('SKIPPED'), testResult('PASSED')])).toBe(
      'skipped',
    );
    expect(scenarioStatus([testResult('PENDING'), testResult('SKIPPED')])).toBe(
      'pending',
    );
    expect(
      scenarioStatus([testResult('UNDEFINED'), testResult('PENDING')]),
    ).toBe('undefined');
    expect(
      scenarioStatus([testResult('AMBIGUOUS'), testResult('UNDEFINED')]),
    ).toBe('ambiguous');
    expect(
      scenarioStatus([testResult('AMBIGUOUS'), testResult('FAILED')]),
    ).toBe('failed');
  });

  it('falls back to unknown when the worst result has no known status', () => {
    expect(scenarioStatus([testResult(undefined)])).toBe('unknown');
    expect(scenarioStatus([testResult('MYSTERY')])).toBe('unknown');
  });
});

describe('outlineCoordinate', () => {
  it('formats the one-based examples and example coordinate', () => {
    expect(outlineCoordinate({ examplesIndex: 0, exampleIndex: 0 })).toBe(
      '#1.1',
    );
    expect(outlineCoordinate({ examplesIndex: 2, exampleIndex: 4 })).toBe(
      '#3.5',
    );
    expect(outlineCoordinate({ examplesIndex: 0, exampleIndex: 9 })).toBe(
      '#1.10',
    );
    expect(outlineCoordinate({ examplesIndex: 11, exampleIndex: 0 })).toBe(
      '#12.1',
    );
  });
});

describe('shared report facts and types modules', () => {
  it('adds src/report/facts.ts and src/report/types.ts', () => {
    expect(existsSync(factsSourceUrl), 'src/report/facts.ts exists').toBe(true);
    expect(existsSync(typesSourceUrl), 'src/report/types.ts exists').toBe(true);
  });

  it('keeps the shared report model type imports usable', () => {
    expect(sharedTypeProbe).toEqual({});
  });

  it('exports every report model interface from src/report/types.ts', () => {
    const source = sourceOf(typesSourceUrl);
    expect(source).not.toMatch(/\.\/model\.js/);
    expect(namedImports(source, './facts.js')).toContain('StatusCounts');
    expect(namedImports(source, './status.js')).toContain('ReportStatus');
    for (const name of REPORT_TYPE_NAMES) {
      expect(source, `${name} exported interface`).toMatch(
        new RegExp(`\\bexport\\s+interface\\s+${name}\\b`),
      );
    }
  });

  it('uses the shared facts and types in src/report/model.ts without pass-through', () => {
    const source = sourceOf(modelSourceUrl);
    const factsNames = namedImports(source, './facts.js');
    for (const name of [
      'statusOf',
      'durationMs',
      'finiteDuration',
      'emptyStatusCounts',
    ]) {
      expect(factsNames, `model imports ${name}`).toContain(name);
      expect(source, `model declares ${name}`).not.toMatch(
        new RegExp(`\\bfunction\\s+${name}\\s*\\(`),
      );
    }
    const typeNames = namedImports(source, './types.js');
    for (const name of REPORT_TYPE_NAMES) {
      if (name === 'ReportCounts') continue;
      expect(typeNames, `model imports ${name}`).toContain(name);
      expect(source, `model redeclares ${name}`).not.toMatch(
        new RegExp(`\\bexport\\s+(?:interface|type)\\s+${name}\\b`),
      );
    }
    for (const name of REPORT_TYPE_NAMES) {
      expect(source, `model re-exports ${name}`).not.toMatch(
        new RegExp(`\\bexport\\s*\\{[^}]*\\b${name}\\b[^}]*\\}`),
      );
    }
    expect(source).not.toMatch(
      /\bexport\s+(?:\*|\{[^}]*\})\s+from\s+['"]\.\/(?:facts|types)\.js['"]/,
    );
  });

  it('uses the shared facts in src/summary.ts and re-exports StatusCounts', () => {
    const source = sourceOf(summarySourceUrl);
    const factsNames = namedImports(source, './report/facts.js');
    for (const name of [
      'countStatus',
      'durationMs',
      'emptyStatusCounts',
      'finiteDuration',
      'scenarioStatus',
      'statusOf',
    ]) {
      expect(factsNames, `summary imports ${name}`).toContain(name);
    }
    expect(source).not.toMatch(/\bexport\s+interface\s+StatusCounts\b/);
    expect(source).toMatch(
      /\bexport\s+(?:type\s*\{[^}]*\bStatusCounts\b[^}]*\}|\{[^}]*\btype\s+StatusCounts\b[^}]*\})/,
    );
  });

  it('reuses outlineCoordinate for one-based outline labels', () => {
    const consumers: Array<[string, URL, string]> = [
      [
        'src/report/index-run.ts',
        new URL('../../src/report/index-run.ts', import.meta.url),
        './facts.js',
      ],
      [
        'src/render/format.ts',
        new URL('../../src/render/format.ts', import.meta.url),
        '../report/facts.js',
      ],
      [
        'src/render/incident.ts',
        new URL('../../src/render/incident.ts', import.meta.url),
        '../report/facts.js',
      ],
      [
        'src/render/scenarios.ts',
        new URL('../../src/render/scenarios.ts', import.meta.url),
        '../report/facts.js',
      ],
    ];
    for (const [label, url, specifier] of consumers) {
      const source = sourceOf(url);
      expect(
        namedImports(source, specifier),
        `${label} imports outlineCoordinate`,
      ).toContain('outlineCoordinate');
      expect(source, `${label} inlines outline coordinate`).not.toMatch(
        /examplesIndex\s*\+\s*1/,
      );
    }
  });
});
