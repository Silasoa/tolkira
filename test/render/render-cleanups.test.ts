import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as statusModule from '../../src/report/status.js';
import * as textModule from '../../src/text.js';
import * as validationModule from '../../src/validation.js';

const textSource = readFileSync(
  new URL('../../src/text.ts', import.meta.url),
  'utf8',
);
const validationSource = readFileSync(
  new URL('../../src/validation.ts', import.meta.url),
  'utf8',
);
const statusSource = readFileSync(
  new URL('../../src/report/status.ts', import.meta.url),
  'utf8',
);
const incidentSource = readFileSync(
  new URL('../../src/render/incident.ts', import.meta.url),
  'utf8',
);
const triageSource = readFileSync(
  new URL('../../src/render/triage.ts', import.meta.url),
  'utf8',
);
const trendsSource = readFileSync(
  new URL('../../src/render/trends.ts', import.meta.url),
  'utf8',
);
const baselineSource = readFileSync(
  new URL('../../src/baseline.ts', import.meta.url),
  'utf8',
);
const historySource = readFileSync(
  new URL('../../src/history.ts', import.meta.url),
  'utf8',
);
const legacySource = readFileSync(
  new URL('../../src/input/legacy.ts', import.meta.url),
  'utf8',
);
const modelSource = readFileSync(
  new URL('../../src/report/model.ts', import.meta.url),
  'utf8',
);
const formatSource = readFileSync(
  new URL('../../src/render/format.ts', import.meta.url),
  'utf8',
);

type FirstLineFn = (message: string) => string;

function firstLine(message: string): string {
  const candidate = (textModule as unknown as { firstLine?: FirstLineFn })
    .firstLine;
  if (typeof candidate !== 'function') {
    throw new TypeError('src/text.ts must export firstLine');
  }
  return candidate(message);
}

function sharedIsRecord(value: unknown): boolean {
  const candidate = (
    validationModule as unknown as {
      isRecord?: (candidate: unknown) => boolean;
    }
  ).isRecord;
  if (typeof candidate !== 'function') {
    throw new TypeError('src/validation.ts must export isRecord');
  }
  return candidate(value);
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

function commentBefore(source: string, marker: string): string {
  const index = source.indexOf(marker);
  expect(index, marker).toBeGreaterThanOrEqual(0);
  const before = source.slice(0, index).replace(/\r?\n$/, '');
  const lines = before.split(/\r?\n/);
  const comments: string[] = [];
  for (let lineIndex = lines.length - 1; lineIndex >= 0; lineIndex -= 1) {
    const line = lines[lineIndex] ?? '';
    if (!line.trimStart().startsWith('//')) break;
    comments.unshift(line);
  }
  return comments.join('\n');
}

describe('firstLine in src/text.ts', () => {
  it('trims only the first line and handles LF, CRLF, empty and whitespace', () => {
    const cases: Array<[string, string]> = [
      ['  hello  \nworld', 'hello'],
      ['first\r\nsecond', 'first'],
      ['only line', 'only line'],
      ['', ''],
      ['   \nsecond', ''],
      ['\nsecond', ''],
    ];
    for (const [message, expected] of cases) {
      expect(firstLine(message), JSON.stringify(message)).toBe(expected);
    }
  });

  it('is declared in text.ts and shared by incident and triage', () => {
    expect(textSource).toMatch(/\bexport\s+function\s+firstLine\s*\(/);
    expect(namedImports(incidentSource, '../text.js')).toContain('firstLine');
    expect(incidentSource).not.toMatch(/\bfunction\s+firstLine\s*\(/);
    expect(namedImports(triageSource, '../text.js')).toContain('firstLine');
    expect(triageSource).toContain('firstLine(');
    expect(triageSource).not.toContain('split(/\\r?\\n/)[0]');
  });
});

describe('shared inclusive isRecord in src/validation.ts', () => {
  it('accepts objects and arrays and rejects null and primitives', () => {
    const accepted: unknown[] = [{}, { a: 1 }, [], [1]];
    for (const value of accepted) {
      expect(sharedIsRecord(value), JSON.stringify(value)).toBe(true);
    }
    const rejected: unknown[] = [null, undefined, 'str', 42, true];
    for (const value of rejected) {
      expect(sharedIsRecord(value), String(value)).toBe(false);
    }
  });

  it('is exported once and shared by baseline, history and trends', () => {
    expect(validationSource).toMatch(/\bexport\s+function\s+isRecord\s*\(/);
    expect(namedImports(baselineSource, './validation.js')).toContain(
      'isRecord',
    );
    expect(namedImports(historySource, './validation.js')).toContain(
      'isRecord',
    );
    expect(namedImports(trendsSource, '../validation.js')).toContain(
      'isRecord',
    );
    for (const [label, source] of [
      ['baseline.ts', baselineSource],
      ['history.ts', historySource],
      ['trends.ts', trendsSource],
    ] as const) {
      expect(source, `${label} declares isRecord`).not.toMatch(
        /\bfunction\s+isRecord\s*\(/,
      );
    }
  });

  it('keeps the array-excluding guard local to input/legacy.ts', () => {
    expect(namedImports(legacySource, './validation.js')).not.toContain(
      'isRecord',
    );
    expect(legacySource).toMatch(
      /function\s+isRecord\([^)]*\)[^{]*\{\s*return\s+[^;]*!Array\.isArray/,
    );
  });
});

describe('private REPORT_STATUS_SET in src/report/status.ts', () => {
  it('keeps REPORT_STATUS_SET private with JSDoc and the guard comment', () => {
    expect(statusSource).not.toMatch(
      /\bexport\s+(?:const|let|var)\s+REPORT_STATUS_SET\b/,
    );
    expect(statusSource).toMatch(/(?:^|\n)const\s+REPORT_STATUS_SET\b/);
    expect(statusSource).toMatch(
      /\/\*\*[^\n]*\*\/[ \t]*\r?\nconst\s+REPORT_STATUS_SET\b/,
    );
    expect(statusSource).toContain('Exact-match guard');
  });

  it('does not expose REPORT_STATUS_SET at runtime', () => {
    expect('REPORT_STATUS_SET' in statusModule).toBe(false);
    expect(statusModule.isReportStatus('passed')).toBe(true);
  });

  it('keeps the black-box status guard acceptance, rejection and uniqueness', () => {
    const expected = [
      'passed',
      'failed',
      'skipped',
      'pending',
      'undefined',
      'ambiguous',
      'unknown',
    ];
    expect([...statusModule.REPORT_STATUSES]).toEqual(expected);
    expect(statusModule.REPORT_STATUSES).toHaveLength(expected.length);
    expect(new Set(statusModule.REPORT_STATUSES).size).toBe(
      statusModule.REPORT_STATUSES.length,
    );
    for (const status of expected) {
      expect(statusModule.isReportStatus(status), status).toBe(true);
    }
    for (const value of ['PASSED', 'passed ', '', 'bogus', 'failure']) {
      expect(statusModule.isReportStatus(value), JSON.stringify(value)).toBe(
        false,
      );
    }
  });
});

describe('STATUS_CLASSES typing and comment in src/render/trends.ts', () => {
  it('types STATUS_CLASSES exhaustively and preserves the unknown fallback', () => {
    expect(trendsSource).toMatch(
      /const\s+STATUS_CLASSES\s*:\s*Record<ReportStatus,\s*string>/,
    );
    expect(trendsSource).not.toMatch(
      /const\s+STATUS_CLASSES\s*:\s*Record<string,\s*string>/,
    );
    expect(trendsSource).toMatch(
      /STATUS_CLASSES\[status\]\s*\?\?\s*'unknown'|Object\.hasOwn\(STATUS_CLASSES,\s*status\)\s*\?\s*STATUS_CLASSES\[status\]\s*:\s*'unknown'/,
    );
  });

  it('updates the TRENDS_SHELL_CSS comment to the shared inline client script', () => {
    const shellComment = commentBefore(
      trendsSource,
      'export const TRENDS_SHELL_CSS',
    );
    expect(trendsSource).not.toContain('separate release-wide delta');
    expect(shellComment).not.toContain('separate release-wide delta');
    expect(shellComment).toMatch(
      /(?:shared|inline)[^\n]{0,80}client[^\n]{0,40}script/i,
    );
  });
});

describe('positiveLine pass-through removal', () => {
  it('removes positiveLine from model.ts and uses positiveInteger directly', () => {
    expect(modelSource).not.toMatch(/\bexport\s+function\s+positiveLine\b/);
    expect(modelSource).not.toMatch(
      /\bexport\s*\{[^}]*\bpositiveLine\b[^}]*\}/,
    );
    expect(modelSource).not.toMatch(/\bpositiveLine\s*\(/);
    expect(namedImports(modelSource, '../validation.js')).toContain(
      'positiveInteger',
    );
  });

  it('uses positiveInteger in render/format.ts without the model pass-through', () => {
    expect(namedImports(formatSource, '../report/model.js')).not.toContain(
      'positiveLine',
    );
    expect(namedImports(formatSource, '../validation.js')).toContain(
      'positiveInteger',
    );
    expect(formatSource).not.toMatch(/\bpositiveLine\s*\(/);
  });

  it('keeps positiveInteger line value semantics', () => {
    expect(validationModule.positiveInteger(5)).toBe(5);
    expect(validationModule.positiveInteger(0)).toBeUndefined();
    expect(validationModule.positiveInteger(-1)).toBeUndefined();
    expect(validationModule.positiveInteger(1.5)).toBeUndefined();
    expect(validationModule.positiveInteger(NaN)).toBeUndefined();
    expect(validationModule.positiveInteger(undefined)).toBeUndefined();
  });
});
