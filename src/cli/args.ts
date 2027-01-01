import { parseArgs } from 'node:util';
import type { CiFormat } from '../ci.js';
import { HISTORY_LIMIT_MAX } from '../history.js';
import {
  oneLine,
  sanitizeSingleLineText,
  truncateCodePoints,
} from '../text.js';
import { ACCENT_PATTERN } from '../validation.js';
import { DEFAULT_MAX_SIZE_MB } from './warnings.js';

/** Canonical order for --fail-on, manifest gate.failOn and the stderr line. */
export const FAIL_ON_STATUSES = [
  'failed',
  'undefined',
  'ambiguous',
  'pending',
  'skipped',
  'unknown',
] as const;
export type FailOnStatus = (typeof FAIL_ON_STATUSES)[number];
const FAIL_ON_STATUS_SET: ReadonlySet<string> = new Set<string>(
  FAIL_ON_STATUSES,
);

// parseArgs refuses a dash-prefixed value for a following string option as
// ambiguous; normalize those values to the equals form so validation names them.
function normalizeDashValues(argv: string[]): string[] {
  const normalized: string[] = [];
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === undefined) continue;
    const next = argv[index + 1];
    if (
      (arg === '--slowest' || arg === '--email-limit') &&
      next?.startsWith('-')
    ) {
      normalized.push(`${arg}=${next}`);
      index += 1;
    } else {
      normalized.push(arg);
    }
  }
  return normalized;
}

export function parseCliArgs(argv: string[]) {
  return parseArgs({
    args: normalizeDashValues(argv),
    allowPositionals: true,
    options: {
      out: { type: 'string', short: 'o' },
      static: { type: 'boolean' },
      pdf: { type: 'string' },
      'pdf-format': { type: 'string' },
      'pdf-paper': { type: 'string' },
      'pdf-footer': { type: 'string' },
      'pdf-timeout': { type: 'string' },
      'pdf-header': { type: 'boolean' },
      'pdf-page-numbers': { type: 'boolean' },
      'pdf-sandbox': { type: 'boolean' },
      'pdf-tagged': { type: 'boolean' },
      email: { type: 'string' },
      'email-limit': { type: 'string' },
      'email-errors': { type: 'boolean' },
      'email-meta': { type: 'boolean' },
      'redact-paths': { type: 'boolean' },
      title: { type: 'string' },
      locale: { type: 'string' },
      meta: { type: 'string', multiple: true },
      logo: { type: 'string' },
      accent: { type: 'string' },
      'max-size': { type: 'string' },
      json: { type: 'boolean' },
      details: { type: 'boolean' },
      'fail-on': { type: 'string' },
      ci: { type: 'string' },
      'ci-out': { type: 'string' },
      history: { type: 'string' },
      'history-limit': { type: 'string' },
      baseline: { type: 'string' },
      manifest: { type: 'string' },
      index: { type: 'string' },
      'playwright-group-by': { type: 'string' },
      slowest: { type: 'string' },
      'attachment-root': { type: 'string', multiple: true },
      capabilities: { type: 'boolean' },
      help: { type: 'boolean', short: 'h' },
      version: { type: 'boolean', short: 'v' },
    },
  } as const);
}

export function parseMetadata(
  values: string[] | undefined,
): Record<string, string> {
  const metadata: Record<string, string> = {};
  for (const entry of values ?? []) {
    const separator = entry.indexOf('=');
    if (separator <= 0) {
      throw new Error(`Invalid metadata entry "${entry}". Use key=value.`);
    }
    metadata[entry.slice(0, separator)] = entry.slice(separator + 1);
  }
  return metadata;
}

export function parseMaxSize(value: string | undefined): number {
  if (value === undefined) return DEFAULT_MAX_SIZE_MB;
  const megabytes = Number(value);
  if (!Number.isFinite(megabytes) || megabytes <= 0) {
    throw new Error(
      `Invalid --max-size "${value}". Use a positive number of MB.`,
    );
  }
  return megabytes;
}

export function parsePdfTimeout(value: string | undefined): number | undefined {
  if (value === undefined) return undefined;
  // Leading zeros, signs, fractions and exponents are usage errors, not aliases.
  if (!/^[1-9]\d*$/.test(value) || Number(value) > 2_147_483_647) {
    throw new Error(
      `Invalid --pdf-timeout "${value}". Use a positive integer of milliseconds.`,
    );
  }
  return Number(value);
}

export function parsePdfFormat(
  value: string | undefined,
): 'a4' | 'letter' | undefined {
  if (value === undefined) return undefined;
  if (value === 'a4' || value === 'letter') return value;
  throw new Error(
    `Invalid --pdf-format "${oneLine(value)}". Use a4 or letter.`,
  );
}

export function parsePdfPaper(
  value: string | undefined,
): { widthMm: number; heightMm: number } | undefined {
  if (value === undefined) return undefined;
  const match =
    /^((?:0|[1-9]\d*)(?:\.\d{1,2})?)x((?:0|[1-9]\d*)(?:\.\d{1,2})?)$/.exec(
      value,
    );
  const widthMm = match ? Number(match[1]) : Number.NaN;
  const heightMm = match ? Number(match[2]) : Number.NaN;
  const inRange = (mm: number): boolean => mm >= 30 && mm <= 5000;
  if (!inRange(widthMm) || !inRange(heightMm)) {
    throw new Error(
      `Invalid --pdf-paper "${oneLine(value)}". Use <width>x<height> in millimetres (30 to 5000 each, up to 2 decimals), for example 100x150.`,
    );
  }
  return { widthMm, heightMm };
}

export function parseHistoryLimit(
  value: string | undefined,
): number | undefined {
  if (value === undefined) return undefined;
  // Leading zeros, signs, fractions and whitespace are usage errors, not aliases.
  if (!/^[1-9]\d*$/.test(value) || Number(value) > HISTORY_LIMIT_MAX) {
    throw new Error(
      `Invalid --history-limit "${oneLine(value)}". Use an integer from 1 to ${HISTORY_LIMIT_MAX}.`,
    );
  }
  return Number(value);
}

export function parseLimit(
  value: string | undefined,
  flag: '--slowest' | '--email-limit',
): number | undefined {
  if (value === undefined) return undefined;
  // Leading zeros, signs, fractions, whitespace and exponents are usage errors.
  if (!/^[1-9]\d*$/.test(value) || Number(value) > 50) {
    throw new Error(`Invalid ${flag} "${oneLine(value)}". Use integer 1-50.`);
  }
  return Number(value);
}

export function parseFailOn(
  value: string | undefined,
): FailOnStatus[] | undefined {
  if (value === undefined) return undefined;
  const selected = new Set<string>();
  for (const token of value.split(',')) {
    if (!FAIL_ON_STATUS_SET.has(token) || selected.has(token)) {
      const shown = truncateCodePoints(sanitizeSingleLineText(value), 200);
      throw new Error(
        `Invalid --fail-on "${shown}". Use a comma-separated list of ` +
          'failed, undefined, ambiguous, pending, skipped or unknown.',
      );
    }
    selected.add(token);
  }
  return FAIL_ON_STATUSES.filter((status) => selected.has(status));
}

export function parseCiFormat(value: string | undefined): CiFormat | undefined {
  if (value === undefined) return undefined;
  if (
    value === 'github' ||
    value === 'azure' ||
    value === 'generic' ||
    value === 'markdown'
  ) {
    return value;
  }
  throw new Error(
    `Invalid --ci "${value}". Use github, azure, generic or markdown.`,
  );
}

export function parseAccent(value: string | undefined): string | undefined {
  if (value === undefined) return undefined;
  if (!ACCENT_PATTERN.test(value)) {
    throw new Error(
      `Invalid --accent "${value}". Use a hex colour such as #1b5e20.`,
    );
  }
  return value;
}
