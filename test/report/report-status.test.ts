import { describe, expect, it } from 'vitest';
import {
  de as germanCatalog,
  en as englishCatalog,
} from '../../src/i18n/catalogs.js';
import { createTranslator } from '../../src/render/i18n.js';
import {
  REPORT_STATUSES,
  STATUS_DISPLAY_ORDER,
  STATUS_LABEL_KEYS,
  isReportStatus,
  statusSeverity,
  worstExecutedStatus,
  type ReportStatus,
  type StatusLabelKey,
} from '../../src/report/status.js';

// AC1 exempts tests from the single-declaration rule: a local literal pins the
// vocabulary independently of the module under test.
const CANONICAL = [
  'passed',
  'failed',
  'skipped',
  'pending',
  'undefined',
  'ambiguous',
  'unknown',
] as const satisfies readonly ReportStatus[];

describe('REPORT_STATUSES and REPORT_STATUS_SET', () => {
  it('lists exactly the seven statuses in canonical order', () => {
    expect(REPORT_STATUSES).toEqual(CANONICAL);
  });

  it('builds the set from exactly those members', () => {
    const accepted = CANONICAL.filter((status) => isReportStatus(status));
    expect(accepted).toEqual([...CANONICAL]);
    expect(accepted).toHaveLength(CANONICAL.length);
    expect(new Set(REPORT_STATUSES).size).toBe(REPORT_STATUSES.length);
    expect(new Set(REPORT_STATUSES).size).toBe(CANONICAL.length);
  });
});

describe('isReportStatus', () => {
  it('accepts each of the seven canonical statuses', () => {
    for (const status of CANONICAL) {
      expect(isReportStatus(status), status).toBe(true);
    }
  });

  it('rejects everything that is not an exact lowercase member', () => {
    const rejected = [
      '',
      'PASSED',
      'passed ',
      'undefined ',
      'error',
      'hook_error',
      'timedOut',
      'passedd',
    ];
    for (const value of rejected) {
      expect(isReportStatus(value), JSON.stringify(value)).toBe(false);
    }
  });
});

describe('STATUS_LABEL_KEYS', () => {
  it('maps every status to its status.<status> label key', () => {
    for (const status of REPORT_STATUSES) {
      const key: StatusLabelKey = `status.${status}`;
      expect(STATUS_LABEL_KEYS[status], status).toBe(key);
    }
  });

  it('satisfies the exhaustive Record<ReportStatus, string>', () => {
    // The assignment only compiles when the record carries all seven keys.
    const exhaustive: Record<ReportStatus, string> = STATUS_LABEL_KEYS;
    expect(exhaustive.passed).toBe('status.passed');
  });
});

describe('STATUS_DISPLAY_ORDER', () => {
  it('keeps the report presentation order', () => {
    const display = [
      'passed',
      'failed',
      'pending',
      'undefined',
      'ambiguous',
      'skipped',
      'unknown',
    ] as const satisfies readonly ReportStatus[];

    expect(STATUS_DISPLAY_ORDER).toEqual(display);
  });

  it('holds the same seven members as the canonical order, arranged differently', () => {
    // Seven slots containing all seven canonical members means exactly those members.
    expect(STATUS_DISPLAY_ORDER).toHaveLength(CANONICAL.length);
    for (const status of CANONICAL) {
      expect(STATUS_DISPLAY_ORDER, status).toContain(status);
    }
    // Mixing the two orders up would reflow CI rows and status bars without
    // changing any text; pending and skipped swap between them.
    expect(REPORT_STATUSES.indexOf('pending')).not.toBe(
      STATUS_DISPLAY_ORDER.indexOf('pending'),
    );
    expect(REPORT_STATUSES.indexOf('skipped')).not.toBe(
      STATUS_DISPLAY_ORDER.indexOf('skipped'),
    );
  });
});

describe('statusSeverity and worstExecutedStatus', () => {
  it('ranks severity in the Cucumber order, independent of the member order', () => {
    // UNKNOWN < PASSED < SKIPPED < PENDING < UNDEFINED < AMBIGUOUS < FAILED:
    // the module's own STATUS_ORDER, which differs from the canonical tuple.
    expect(statusSeverity('failed')).toBeGreaterThan(
      statusSeverity('ambiguous'),
    );
    expect(statusSeverity('ambiguous')).toBeGreaterThan(
      statusSeverity('undefined'),
    );
    expect(statusSeverity('undefined')).toBeGreaterThan(
      statusSeverity('pending'),
    );
    expect(statusSeverity('pending')).toBeGreaterThan(
      statusSeverity('skipped'),
    );
    expect(statusSeverity('skipped')).toBeGreaterThan(statusSeverity('passed'));
    expect(statusSeverity('passed')).toBeGreaterThan(statusSeverity('unknown'));
  });

  it('returns unknown when nothing executed', () => {
    expect(worstExecutedStatus([])).toBe('unknown');
    expect(worstExecutedStatus([{ executed: false, status: 'failed' }])).toBe(
      'unknown',
    );
  });

  it('returns passed when every executed row passed, ignoring unexecuted rows', () => {
    expect(worstExecutedStatus([{ executed: true, status: 'passed' }])).toBe(
      'passed',
    );
    expect(
      worstExecutedStatus([
        { executed: false, status: 'failed' },
        { executed: true, status: 'passed' },
      ]),
    ).toBe('passed');
  });

  it('returns the most severe executed status', () => {
    expect(
      worstExecutedStatus([
        { executed: true, status: 'passed' },
        { executed: true, status: 'ambiguous' },
        { executed: true, status: 'failed' },
      ]),
    ).toBe('failed');
    expect(
      worstExecutedStatus([
        { executed: true, status: 'undefined' },
        { executed: true, status: 'ambiguous' },
      ]),
    ).toBe('ambiguous');
  });

  it('keeps an executed unknown row unknown', () => {
    expect(worstExecutedStatus([{ executed: true, status: 'unknown' }])).toBe(
      'unknown',
    );
  });
});

describe('status label keys resolve in both catalogs', () => {
  it.each(['en', 'de'])(
    'translates every status label without the missing-key fallback (%s)',
    (locale) => {
      const translator = createTranslator(locale);
      for (const status of REPORT_STATUSES) {
        const key = STATUS_LABEL_KEYS[status];
        const label = translator.t(key);
        expect(label.length, `${locale} ${key}`).toBeGreaterThan(0);
        expect(label, `${locale} ${key}`).not.toBe(key);
      }
    },
  );

  it('owns every status label key directly in both catalogs', () => {
    for (const status of REPORT_STATUSES) {
      const key = STATUS_LABEL_KEYS[status];
      expect(Object.hasOwn(englishCatalog, key), key).toBe(true);
      expect(Object.hasOwn(germanCatalog, key), key).toBe(true);
    }
  });
});

describe('compile-time status vocabulary guarantees', () => {
  it('narrows a guarded string to ReportStatus', () => {
    const raw: string = 'failed';
    if (isReportStatus(raw)) {
      // No cast: the guard is a real type predicate at call sites.
      const narrowed: ReportStatus = raw;
      expect(STATUS_LABEL_KEYS[narrowed]).toBe('status.failed');
    }
  });

  it('rejects non-status members in a typed subset', () => {
    // @ts-expect-error — a subset site rejects a status misspelling at compile time.
    const misspelled = new Set<ReportStatus>(['failedx']);
    expect(misspelled.size).toBe(1);
  });

  it('breaks typed subsets when the vocabulary is renamed', () => {
    type RenamedStatus = Exclude<ReportStatus, 'failed'> | 'failure';
    // @ts-expect-error — the stale 'failed' literal no longer fits the renamed vocabulary.
    const stale = new Set<RenamedStatus>(['failed']);
    expect(stale.size).toBe(1);
  });

  it('rejects a value the guard excluded', () => {
    if (isReportStatus('passedd')) {
      // @ts-expect-error — inside the rejected branch the literal is never a ReportStatus.
      const bad: ReportStatus = 'passedd';
      expect(bad).toBe('passedd');
    }
  });
});
