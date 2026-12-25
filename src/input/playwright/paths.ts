import path from 'node:path';
import { TestStepResultStatus } from '@cucumber/messages';
import type { Duration, Location, Timestamp } from '@cucumber/messages';
import { safeMediaType } from '../../attachment.js';
import { stripAnsi } from '../../text.js';
import {
  FAILED_STATUSES,
  type CanonicalStep,
  type PlaywrightAttachment,
  type PlaywrightError,
  type PlaywrightResult,
  type PlaywrightStep,
} from './types.js';

export function timestamp(milliseconds: number): Timestamp {
  const safe = Number.isFinite(milliseconds) ? milliseconds : 0;
  const seconds = Math.floor(safe / 1000);
  const nanos = Math.round((safe - seconds * 1000) * 1_000_000);
  return nanos >= 1_000_000_000
    ? { seconds: seconds + 1, nanos: nanos - 1_000_000_000 }
    : { seconds, nanos };
}

export function timestampOf(
  value: string | undefined,
  fallback: Timestamp,
): Timestamp {
  if (!value) return fallback;
  const milliseconds = Date.parse(value);
  return Number.isFinite(milliseconds) ? timestamp(milliseconds) : fallback;
}

export function addDuration(base: Timestamp, milliseconds: number): Timestamp {
  return timestamp(base.seconds * 1000 + base.nanos / 1_000_000 + milliseconds);
}

// Playwright durations are milliseconds; Messages uses nanoseconds. The legacy
// adapter's time helpers do not fit, so the conversion stays local until a third
// adapter justifies a shared module.
export function durationOf(milliseconds: number): Duration {
  const nanos = Math.max(0, Math.round(milliseconds * 1_000_000));
  return {
    seconds: Math.floor(nanos / 1_000_000_000),
    nanos: nanos % 1_000_000_000,
  };
}

export function location(line?: number, column?: number): Location {
  const safeLine = line !== undefined && line > 0 ? line : 1;
  return column !== undefined && column > 0
    ? { line: safeLine, column }
    : { line: safeLine };
}

// The report shows a positive Pickle line; a missing or zero spec.line must stay
// unknown (0), while AST nodes keep the line-1 placeholder.
export function pickleLocation(line?: number, column?: number): Location {
  const safeLine =
    typeof line === 'number' && Number.isInteger(line) && line > 0 ? line : 0;
  return safeLine > 0 &&
    column !== undefined &&
    Number.isInteger(column) &&
    column > 0
    ? { line: safeLine, column }
    : { line: safeLine };
}

// Right-to-left token scan; a regex here backtracked quadratically on long
// titles with many trailing @tags.
export function stripTrailingTags(value: string): string {
  let end = value.length;
  while (end > 0) {
    let tokenEnd = end;
    while (tokenEnd > 0 && /\s/.test(value[tokenEnd - 1] ?? '')) tokenEnd -= 1;
    let tokenStart = tokenEnd;
    while (tokenStart > 0 && !/\s/.test(value[tokenStart - 1] ?? '')) {
      tokenStart -= 1;
    }
    const token = value.slice(tokenStart, tokenEnd);
    if (
      tokenStart === 0 ||
      token.length < 2 ||
      token[0] !== '@' ||
      token.includes('@', 1)
    ) {
      break;
    }
    end = tokenStart;
  }
  return value.slice(0, end).trim();
}

export function fileUri(value: string | undefined, inputDir: string): string {
  return relativeFile(value ?? 'playwright.spec.ts', inputDir);
}

function relativeFile(file: string, inputDir: string): string {
  if (!path.isAbsolute(file)) {
    const normalized = file.replaceAll('\\', '/').replace(/^\.\//, '');
    return normalized || path.basename(file);
  }
  const resolved = path.resolve(file);
  for (const root of [inputDir, process.cwd()]) {
    const relative = path.relative(root, resolved);
    if (
      relative &&
      !path.isAbsolute(relative) &&
      relative !== '..' &&
      !relative.startsWith(`..${path.sep}`)
    ) {
      return relative.replaceAll('\\', '/');
    }
  }
  return path.basename(file);
}

function locationText(
  value: PlaywrightError['location'],
  inputDir: string,
): string | undefined {
  if (!value?.file) return undefined;
  const file = relativeFile(value.file, inputDir);
  const line = value.line !== undefined ? `:${value.line}` : '';
  const column = value.column !== undefined ? `:${value.column}` : '';
  return `${file}${line}${column}`;
}

// Common local roots on POSIX plus Windows drive paths. The lookbehinds keep
// URL text such as https://example.com/tmp/report intact.
const ABSOLUTE_LOCAL_PATH =
  /(?:(?<![A-Za-z0-9_])[A-Za-z]:[\\/]|(?<![A-Za-z0-9_/])\/(?:Users|home|tmp|var|opt|etc|usr|private|mnt|srv|root|workspace|builds|app|data|github)\/)[^\s"'<>|]+/g;

function escapeRegExp(value: string): string {
  return value.replaceAll(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function rootPattern(root: string): RegExp | undefined {
  // Linear scan: a quantified trailing-separator regex is polynomial ReDoS.
  let end = root.length;
  while (
    end > 0 &&
    (root.charAt(end - 1) === '/' || root.charAt(end - 1) === '\\')
  ) {
    end -= 1;
  }
  const trimmed = root.slice(0, end);
  if (!trimmed) return undefined;
  const body = trimmed
    .split(/[\\/]/)
    .map((part) => escapeRegExp(part))
    .join('[\\\\/]');
  return new RegExp(`${body}(?:[\\\\/]|(?=$|[^\\w.-]))`, 'gi');
}

// Error text is untrusted and must not carry the machine's absolute paths into
// a shared report. Roots become relative; other local paths keep the basename.
function scrubPaths(text: string, inputDir: string): string {
  let scrubbed = text;
  for (const root of [inputDir, process.cwd()]) {
    const pattern = rootPattern(root);
    if (pattern) scrubbed = scrubbed.replace(pattern, '');
  }
  return scrubbed.replaceAll(ABSOLUTE_LOCAL_PATH, (match) =>
    path.basename(match.replaceAll('\\', '/')),
  );
}

function locationAlreadyPresent(part: string, at: string): boolean {
  const normalized = part.replaceAll('\\', '/');
  const needle = at.replaceAll('\\', '/');
  const escaped = escapeRegExp(needle);
  // A location without a column also matches the same file and line with one.
  const column = /:\d+:\d+$/.test(needle) ? '' : '(?::\\d+)?';
  return new RegExp(`(?:^|[^\\w:./-])${escaped}${column}(?![\\w:])`).test(
    normalized,
  );
}

export function errorText(
  error: PlaywrightError | undefined,
  inputDir: string,
): string | undefined {
  if (!error) return undefined;
  const message = [error.message, error.value, error.stack].find(
    (entry): entry is string =>
      typeof entry === 'string' && entry.trim() !== '',
  );
  const parts: string[] = [];
  if (message) parts.push(scrubPaths(stripAnsi(message), inputDir).trim());
  if (error.snippet)
    parts.push(scrubPaths(stripAnsi(error.snippet), inputDir).trim());
  const at = locationText(error.location, inputDir);
  if (at && !parts.some((part) => locationAlreadyPresent(part, at))) {
    parts.push(`at ${at}`);
  }
  return parts.filter(Boolean).join('\n\n') || undefined;
}

export function resultErrorText(
  result: PlaywrightResult | undefined,
  inputDir: string,
): string | undefined {
  // Playwright reports the same failure in `error` and `errors[0]`, so prefer
  // the array when it has entries and fall back to the single error otherwise.
  const errors =
    result?.errors && result.errors.length > 0
      ? result.errors
      : [result?.error];
  const texts: string[] = [];
  for (const error of errors) {
    const text = errorText(error, inputDir);
    if (text && !texts.includes(text)) texts.push(text);
  }
  return texts.length > 0 ? texts.join('\n\n') : undefined;
}

function stepText(step: PlaywrightStep, depth: number): string {
  const subtitle = step.subtitle ? ` — ${step.subtitle}` : '';
  return `${'› '.repeat(depth)}${step.title}${subtitle}`;
}

function flattenSteps(
  steps: PlaywrightStep[],
  depth = 0,
): Array<{ text: string; durationMs: number; error?: PlaywrightError }> {
  const rows: Array<{
    text: string;
    durationMs: number;
    error?: PlaywrightError;
  }> = [];
  for (const step of steps) {
    // Playwright step durations are inclusive; subtract children so parent and
    // child are not counted twice by the report model.
    const childMs = step.steps.reduce((sum, child) => sum + child.duration, 0);
    rows.push({
      text: stepText(step, depth),
      durationMs: Math.max(0, step.duration - childMs),
      ...(step.error ? { error: step.error } : {}),
    });
    rows.push(...flattenSteps(step.steps, depth + 1));
  }
  return rows;
}

function statusOf(value: string): TestStepResultStatus {
  switch (value) {
    case 'passed':
      return TestStepResultStatus.PASSED;
    case 'skipped':
      return TestStepResultStatus.SKIPPED;
    case 'failed':
    case 'timedOut':
    case 'interrupted':
      return TestStepResultStatus.FAILED;
    default:
      return TestStepResultStatus.UNKNOWN;
  }
}

const PASSED = TestStepResultStatus.PASSED;
export const FAILED = TestStepResultStatus.FAILED;
const SKIPPED = TestStepResultStatus.SKIPPED;

export function canonicalSteps(
  result: PlaywrightResult | undefined,
  mode: 'expected-failure' | 'unexpected-pass' | 'skipped' | 'normal',
  inputDir: string,
  unexpectedPassMessage = 'Unexpected pass: expected to fail, but passed.',
): CanonicalStep[] {
  const flat = flattenSteps(result?.steps ?? []);
  let steps: CanonicalStep[];

  if (mode === 'unexpected-pass') {
    steps = flat.map((step) => ({
      text: step.text,
      durationMs: step.durationMs,
      status: PASSED,
    }));
    steps.push({
      text: 'Unexpected pass',
      durationMs: steps.length > 0 ? 0 : (result?.duration ?? 0),
      status: FAILED,
      message: unexpectedPassMessage,
    });
  } else if (mode === 'expected-failure' || mode === 'skipped') {
    const status = mode === 'skipped' ? SKIPPED : PASSED;
    steps = flat.map((step) => ({
      text: step.text,
      durationMs: step.durationMs,
      status,
    }));
    if (steps.length === 0) {
      steps.push({
        text: mode === 'skipped' ? 'Skipped' : 'Expected failure',
        durationMs: result?.duration ?? 0,
        status,
      });
    }
  } else {
    if (!result) return [];

    const failed = FAILED_STATUSES.has(result.status);
    steps = flat.map((step) => {
      const message = errorText(step.error, inputDir);
      return {
        text: step.text,
        durationMs: step.durationMs,
        status: step.error ? FAILED : PASSED,
        ...(message ? { message } : {}),
      };
    });

    if (failed && !flat.some((step) => step.error)) {
      steps.push({
        text: 'Error',
        durationMs: steps.length > 0 ? 0 : result.duration,
        status: FAILED,
        message:
          resultErrorText(result, inputDir) ??
          `Playwright reported a ${result.status} result.`,
      });
    }

    if (steps.length === 0) {
      steps.push({
        text: 'Test',
        durationMs: result.duration,
        status: statusOf(result.status),
      });
    }
  }

  if (!result) return steps;
  const visibleMs = steps.reduce((sum, step) => sum + step.durationMs, 0);
  const residual = result.duration - visibleMs;
  if (residual > 0) {
    steps.push({
      text: 'Playwright overhead',
      durationMs: residual,
      status: mode === 'skipped' ? SKIPPED : PASSED,
    });
  }
  return steps;
}

export function attemptSteps(
  result: PlaywrightResult,
  inputDir: string,
): CanonicalStep[] {
  return canonicalSteps(
    result,
    result.status === 'skipped' ? 'skipped' : 'normal',
    inputDir,
  );
}

export function imageAttachmentsOf(
  result: PlaywrightResult,
): PlaywrightAttachment[] {
  return result.attachments.filter(
    (attachment) =>
      safeMediaType(attachment.contentType).startsWith('image/') &&
      (attachment.body
        ? attachment.body !== ''
        : attachment.path !== undefined),
  );
}
