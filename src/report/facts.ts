import { getWorstTestStepResult } from '@cucumber/messages';
import type { TestStepResult } from '@cucumber/messages';
import { isReportStatus, type ReportStatus } from './status.js';

export interface StatusCounts {
  total: number;
  passed: number;
  failed: number;
  skipped: number;
  pending: number;
  undefined: number;
  ambiguous: number;
  unknown: number;
}

/** Shared lowercase status guard; anything else becomes `unknown`. */
export function statusOf(value: unknown): ReportStatus {
  const normalized = typeof value === 'string' ? value.toLowerCase() : '';
  return isReportStatus(normalized) ? normalized : 'unknown';
}

/** Cucumber duration to milliseconds; non-finite parts contribute zero. */
export function durationMs(
  duration: { seconds: number; nanos: number } | undefined,
): number {
  if (!duration) return 0;
  const seconds = Number.isFinite(duration.seconds) ? duration.seconds : 0;
  const nanos = Number.isFinite(duration.nanos) ? duration.nanos : 0;
  const milliseconds = seconds * 1000 + nanos / 1_000_000;
  if (!Number.isFinite(milliseconds) || milliseconds <= 0) return 0;
  const rounded = Math.round(milliseconds * 1000) / 1000;
  return Number.isFinite(rounded) ? rounded : 0;
}

/** Positive finite milliseconds rounded to three decimals; otherwise zero. */
export function finiteDuration(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  const rounded = Math.round(value * 1000) / 1000;
  return Number.isFinite(rounded) ? rounded : 0;
}

export function emptyStatusCounts(): StatusCounts {
  return {
    total: 0,
    passed: 0,
    failed: 0,
    skipped: 0,
    pending: 0,
    undefined: 0,
    ambiguous: 0,
    unknown: 0,
  };
}

export function countStatus(counts: StatusCounts, status: ReportStatus): void {
  counts.total += 1;
  counts[status] += 1;
}

export function scenarioStatus(results: TestStepResult[]): ReportStatus {
  if (results.length === 0) return 'unknown';
  return statusOf(getWorstTestStepResult(results).status);
}

/** One-based `#examples.example` label for an outline row. */
export function outlineCoordinate({
  examplesIndex,
  exampleIndex,
}: {
  examplesIndex: number;
  exampleIndex: number;
}): string {
  return `#${examplesIndex + 1}.${exampleIndex + 1}`;
}
