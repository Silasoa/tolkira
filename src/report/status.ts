import { TestStepResultStatus } from '@cucumber/messages';

export type ReportStatus =
  | 'passed'
  | 'failed'
  | 'skipped'
  | 'pending'
  | 'undefined'
  | 'ambiguous'
  | 'unknown';

/** Canonical order; `ci.ts` summary rows and the legacy superset derive from it. */
export const REPORT_STATUSES = [
  'passed',
  'failed',
  'skipped',
  'pending',
  'undefined',
  'ambiguous',
  'unknown',
] as const satisfies readonly ReportStatus[];

/** Internal exact-match set behind isReportStatus. */
const REPORT_STATUS_SET: ReadonlySet<ReportStatus> = new Set(REPORT_STATUSES);

/** Exact-match guard; callers keep their own lowercasing. */
export function isReportStatus(value: string): value is ReportStatus {
  // ReadonlySet<ReportStatus> has no .has(string) overload; the set is closed.
  return (REPORT_STATUS_SET as ReadonlySet<string>).has(value);
}

/** Label key derivation without any i18n import. */
export type StatusLabelKey = `status.${ReportStatus}`;

export const STATUS_LABEL_KEYS: Record<ReportStatus, StatusLabelKey> = {
  passed: 'status.passed',
  failed: 'status.failed',
  skipped: 'status.skipped',
  pending: 'status.pending',
  undefined: 'status.undefined',
  ambiguous: 'status.ambiguous',
  unknown: 'status.unknown',
};

/** Report presentation order (the former `format.ts` display list). */
export const STATUS_DISPLAY_ORDER: readonly ReportStatus[] = [
  'passed',
  'failed',
  'pending',
  'undefined',
  'ambiguous',
  'skipped',
  'unknown',
];

const STATUS_ORDER: TestStepResultStatus[] = [
  TestStepResultStatus.UNKNOWN,
  TestStepResultStatus.PASSED,
  TestStepResultStatus.SKIPPED,
  TestStepResultStatus.PENDING,
  TestStepResultStatus.UNDEFINED,
  TestStepResultStatus.AMBIGUOUS,
  TestStepResultStatus.FAILED,
];

const STATUS_SEVERITY: Record<string, number> = Object.fromEntries(
  STATUS_ORDER.map((status, index) => [status, index]),
);

/** Raw Cucumber ordinal; the report comparator forces passed last. */
export function statusSeverity(status: ReportStatus): number {
  return STATUS_SEVERITY[status.toUpperCase()] ?? -1;
}

export interface ExecutedStatus {
  executed: boolean;
  status: ReportStatus;
}

/**
 * Worst status across executed rows only: passed when every executed row
 * passed, unknown when nothing executed. Unexecuted rows never contribute.
 */
export function worstExecutedStatus(
  scenarios: readonly ExecutedStatus[],
): ReportStatus {
  const executed = scenarios.filter((scenario) => scenario.executed);
  if (executed.length === 0) return 'unknown';
  let worst: ReportStatus = 'unknown';
  let hasNonPassed = false;
  for (const scenario of executed) {
    if (scenario.status === 'passed') continue;
    hasNonPassed = true;
    if (statusSeverity(scenario.status) > statusSeverity(worst)) {
      worst = scenario.status;
    }
  }
  return hasNonPassed ? worst : 'passed';
}
