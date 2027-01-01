import type { CiFormat } from '../ci.js';
import { resolveLocale } from '../render/i18n.js';
import { oneLine } from '../text.js';
import {
  parseCiFormat,
  parseCliArgs,
  parseFailOn,
  parseHistoryLimit,
  parseLimit,
  parsePdfFormat,
  parsePdfPaper,
  parsePdfTimeout,
  type FailOnStatus,
} from './args.js';

export interface CliOptions {
  inputs: string[];
  report?: string;
  pdf?: string;
  email?: string;
  history?: string;
  ciOut?: string;
  manifest?: string;
  baseline?: string;
  index?: string;
  json: boolean;
  details: boolean;
  failOn?: readonly FailOnStatus[];
  ci?: CiFormat;
  title?: string;
  locale?: string;
  static: boolean;
  pdfFormat?: 'a4' | 'letter';
  pdfPaper?: { widthMm: number; heightMm: number };
  pdfFooter?: string;
  pdfTimeout?: number;
  pdfHeader?: boolean;
  pdfPageNumbers?: boolean;
  pdfSandbox?: boolean;
  pdfTagged?: boolean;
  historyLimit?: number;
  emailLimit?: number;
  emailErrors?: boolean;
  emailMeta?: boolean;
  redactPaths?: boolean;
  meta?: string[];
  maxSize?: string;
  accent?: string;
  logo?: string;
  /** Raw --attachment-root values; validated by planCli. */
  attachmentRoots?: string[];
  playwrightGrouping?: 'project' | 'file';
  slowest?: number;
}

export type CliOptionsResult =
  | { ok: true; action: 'help' | 'version' | 'capabilities' }
  | { ok: true; options: CliOptions }
  | { ok: false; kind: 'message'; message: string }
  | { ok: false; kind: 'usage' };

export type CliFailure =
  | { ok: false; kind: 'message'; message: string }
  | { ok: false; kind: 'usage' };

export function fail(message: string): CliFailure {
  return { ok: false, kind: 'message', message };
}
export function fromError(error: unknown): CliFailure {
  return fail(error instanceof Error ? error.message : String(error));
}

export function planOptions(argv: string[]): CliOptionsResult {
  let parsed: ReturnType<typeof parseCliArgs>;
  try {
    parsed = parseCliArgs(argv);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    // Node's ambiguous-argument error spans lines; keep the PDF plan errors one
    // line for the single-line planCli contract.
    return fail(
      detail.includes('--pdf-paper') ||
        detail.includes('--pdf-footer') ||
        detail.includes('--pdf-sandbox')
        ? oneLine(detail)
        : detail,
    );
  }
  if (parsed.values.help) return { ok: true, action: 'help' };
  if (parsed.values.version) return { ok: true, action: 'version' };
  if (parsed.values.capabilities) {
    const combined =
      parsed.positionals.length > 0 ||
      Object.keys(parsed.values).some((key) => key !== 'capabilities');
    if (combined) {
      return fail(
        '--capabilities takes no input and no other option; ' +
          'run tolkira --capabilities alone',
      );
    }
    return { ok: true, action: 'capabilities' };
  }

  const inputs = parsed.positionals;
  const report = parsed.values.out;
  const pdf = parsed.values.pdf;
  const email = parsed.values.email;
  const json = parsed.values.json;
  const ciOut = parsed.values['ci-out'];
  const history = parsed.values.history;
  const baseline = parsed.values.baseline;
  const manifest = parsed.values.manifest;
  const index = parsed.values.index;

  const g = parsed.values['playwright-group-by'];
  if (g !== undefined && g !== 'project' && g !== 'file') {
    return fail(`Invalid --playwright-group-by "${g}". Use project or file.`);
  }

  if (report === '') return fail('--out requires a file path');
  if (pdf === '') return fail('--pdf requires a file path');
  if (baseline === '') return fail('--baseline requires a file path');
  if (manifest === '') return fail('--manifest requires a file path');
  if (index === '') return fail('--index requires a file path');
  if (parsed.values.static && !report && pdf === undefined) {
    return fail('--static requires --out or --pdf');
  }
  if (parsed.values['pdf-timeout'] !== undefined && pdf === undefined) {
    return fail('--pdf-timeout requires --pdf');
  }
  if (parsed.values['pdf-format'] !== undefined && pdf === undefined) {
    return fail('--pdf-format requires --pdf');
  }
  if (parsed.values['pdf-paper'] !== undefined && pdf === undefined) {
    return fail('--pdf-paper requires --pdf');
  }
  if (
    parsed.values['pdf-paper'] !== undefined &&
    parsed.values['pdf-format'] !== undefined
  ) {
    return fail('--pdf-paper and --pdf-format cannot be combined; use one.');
  }
  if (parsed.values['pdf-header'] && pdf === undefined) {
    return fail('--pdf-header requires --pdf');
  }
  if (parsed.values['pdf-page-numbers'] && pdf === undefined) {
    return fail('--pdf-page-numbers requires --pdf');
  }
  if (parsed.values['pdf-footer'] !== undefined && pdf === undefined) {
    return fail('--pdf-footer requires --pdf');
  }
  if (parsed.values['pdf-sandbox'] && pdf === undefined) {
    return fail('--pdf-sandbox requires --pdf');
  }
  if (parsed.values['pdf-tagged'] && pdf === undefined) {
    return fail('--pdf-tagged requires --pdf');
  }

  let pdfFormat: 'a4' | 'letter' | undefined;
  let pdfPaper: { widthMm: number; heightMm: number } | undefined;
  let pdfTimeout: number | undefined;
  try {
    pdfFormat = parsePdfFormat(parsed.values['pdf-format']);
    pdfPaper = parsePdfPaper(parsed.values['pdf-paper']);
    pdfTimeout = parsePdfTimeout(parsed.values['pdf-timeout']);
  } catch (error) {
    return fromError(error);
  }

  let slowest: number | undefined;
  let emailLimit: number | undefined;
  try {
    slowest = parseLimit(parsed.values.slowest, '--slowest');
    emailLimit = parseLimit(parsed.values['email-limit'], '--email-limit');
  } catch (error) {
    return fromError(error);
  }
  if (slowest !== undefined && !report && pdf === undefined) {
    return fail('--slowest requires --out or --pdf');
  }

  if (email === '') return fail('--email requires a file path');
  if (parsed.values['email-errors'] && email === undefined) {
    return fail('--email-errors requires --email');
  }
  if (parsed.values['email-meta'] && email === undefined) {
    return fail('--email-meta requires --email');
  }
  if (emailLimit !== undefined && email === undefined) {
    return fail('--email-limit requires --email');
  }

  let locale: string | undefined;
  if (parsed.values.locale !== undefined) {
    try {
      locale = resolveLocale(parsed.values.locale).requested;
    } catch (error) {
      return fromError(error);
    }
  }
  if (
    locale !== undefined &&
    !report &&
    email === undefined &&
    pdf === undefined
  ) {
    return fail('--locale requires --out, --pdf or --email');
  }

  let ci: CiFormat | undefined;
  try {
    ci = parseCiFormat(parsed.values.ci);
  } catch (error) {
    return fromError(error);
  }
  let failOn: FailOnStatus[] | undefined;
  try {
    failOn = parseFailOn(parsed.values['fail-on']);
  } catch (error) {
    return fromError(error);
  }
  if (ciOut === '') return fail('--ci-out requires a file path');
  if (ciOut !== undefined && ci === undefined) {
    return fail('--ci-out requires --ci');
  }
  if (
    (ci === 'github' || ci === 'azure' || ci === 'generic') &&
    ciOut !== undefined
  ) {
    return fail(
      `--ci ${ci} writes annotations to stdout; ` +
        '--ci-out is only for --ci markdown',
    );
  }
  if (json && ci !== undefined && ciOut === undefined) {
    const alternative =
      ci === 'github' || ci === 'generic'
        ? `drop --json or --ci ${ci}`
        : ci === 'azure'
          ? 'drop --json or --ci azure, or use --ci markdown with --ci-out'
          : 'add --ci-out for the Markdown summary or drop one';
    return fail(`--json and --ci ${ci} both write to stdout; ` + alternative);
  }
  if (
    parsed.values.details &&
    !json &&
    ci === undefined &&
    manifest === undefined &&
    index === undefined
  ) {
    return fail('--details requires --json, --ci, --manifest or --index');
  }
  if (
    baseline !== undefined &&
    !report &&
    !json &&
    pdf === undefined &&
    ci !== 'markdown' &&
    index === undefined
  ) {
    return fail(
      '--baseline requires --out, --pdf, --json, --ci markdown or --index',
    );
  }
  if (parsed.values['history-limit'] !== undefined && history === undefined) {
    return fail('--history-limit requires --history');
  }
  if (history !== undefined && history !== '' && !report) {
    return fail('--history requires --out');
  }
  if (
    inputs.length === 0 ||
    (!report &&
      !json &&
      ci === undefined &&
      email === undefined &&
      pdf === undefined &&
      manifest === undefined &&
      index === undefined)
  ) {
    return { ok: false, kind: 'usage' };
  }
  if (parsed.values.logo === '') return fail('--logo requires a file path');
  if (!report && parsed.values.logo) return fail('--logo requires --out');
  if (history === '') return fail('--history requires a file path');

  let historyLimit: number | undefined;
  try {
    historyLimit = parseHistoryLimit(parsed.values['history-limit']);
  } catch (error) {
    return fromError(error);
  }

  const options: CliOptions = {
    inputs,
    json: json ?? false,
    details: parsed.values.details ?? false,
    static: parsed.values.static ?? false,
  };
  if (report !== undefined) options.report = report;
  if (pdf !== undefined) options.pdf = pdf;
  if (email !== undefined) options.email = email;
  if (history !== undefined) options.history = history;
  if (ciOut !== undefined) options.ciOut = ciOut;
  if (manifest !== undefined) options.manifest = manifest;
  if (baseline !== undefined) options.baseline = baseline;
  if (index !== undefined) options.index = index;
  if (failOn !== undefined) options.failOn = failOn;
  if (ci !== undefined) options.ci = ci;
  if (parsed.values.title !== undefined) options.title = parsed.values.title;
  if (locale !== undefined) options.locale = locale;
  if (pdfFormat !== undefined) options.pdfFormat = pdfFormat;
  if (pdfPaper !== undefined) options.pdfPaper = pdfPaper;
  if (parsed.values['pdf-footer'] !== undefined) {
    options.pdfFooter = parsed.values['pdf-footer'];
  }
  if (pdfTimeout !== undefined) options.pdfTimeout = pdfTimeout;
  if (parsed.values['pdf-header']) options.pdfHeader = true;
  if (parsed.values['pdf-page-numbers']) options.pdfPageNumbers = true;
  if (parsed.values['pdf-sandbox']) options.pdfSandbox = true;
  if (parsed.values['pdf-tagged']) options.pdfTagged = true;
  if (historyLimit !== undefined) options.historyLimit = historyLimit;
  if (emailLimit !== undefined) options.emailLimit = emailLimit;
  if (parsed.values['email-errors']) options.emailErrors = true;
  if (parsed.values['email-meta']) options.emailMeta = true;
  if (parsed.values['redact-paths']) options.redactPaths = true;
  if (parsed.values.meta !== undefined) options.meta = parsed.values.meta;
  if (parsed.values['max-size'] !== undefined) {
    options.maxSize = parsed.values['max-size'];
  }
  if (parsed.values.accent !== undefined) options.accent = parsed.values.accent;
  if (parsed.values.logo !== undefined) options.logo = parsed.values.logo;
  if (parsed.values['attachment-root'] !== undefined) {
    options.attachmentRoots = parsed.values['attachment-root'];
  }
  if (g) options.playwrightGrouping = g;
  if (slowest !== undefined) options.slowest = slowest;
  return { ok: true, options };
}
