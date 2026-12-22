import path from 'node:path';
import type { CiFormat } from '../ci.js';
import { hasWrittenOutputPrefix } from '../input/files.js';
import { outputOverwritesInput } from '../output.js';
import { normalizeAttachmentRoots, samePath } from '../path-identity.js';
import { resolveLocale } from '../render/i18n.js';
import { oneLine } from '../text.js';
import {
  parseAccent,
  parseCiFormat,
  parseCliArgs,
  parseFailOn,
  parseHistoryLimit,
  parseLimit,
  parseMaxSize,
  parseMetadata,
  parsePdfFormat,
  parsePdfTimeout,
  type FailOnStatus,
} from './args.js';
import { readLogo } from './logo.js';
import {
  cannotExpressRelative,
  conflictsWithInputs,
  pathConflicts,
} from './paths.js';

interface CliOptions {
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
  pdfTimeout?: number;
  pdfHeader?: boolean;
  pdfPageNumbers?: boolean;
  historyLimit?: number;
  emailLimit?: number;
  emailErrors?: boolean;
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

type CliOutputKind =
  | 'report'
  | 'pdf'
  | 'email'
  | 'history'
  | 'ci-markdown'
  | 'index'
  | 'manifest';
type CliConfirmationKind = Extract<
  CliOutputKind,
  'report' | 'pdf' | 'email' | 'index' | 'manifest'
>;
export interface CliPlan {
  /** 'summary' when no report/PDF is generated, 'generate' otherwise. */
  mode: 'summary' | 'generate';
  inputs: string[];
  report?: string;
  pdf?: string;
  email?: string;
  history?: string;
  ciOut?: string;
  manifest?: string;
  baseline?: string;
  index?: string;
  /** Validated real attachment root directories; absent keeps defaults. */
  attachmentRoots?: string[];
  playwrightGrouping?: 'project' | 'file';
  /** Opt-in slowest-scenarios panel size; absent when the flag is absent. */
  slowest?: number;
  json: boolean;
  details?: boolean;
  /** Canonical-order --fail-on statuses; absent when the gate is off. */
  failOn?: readonly FailOnStatus[];
  ci?: CiFormat;
  title?: string;
  locale?: string;
  metadata: Record<string, string>;
  accent?: string;
  /** Validated data URI, not a path. */
  logoDataUri?: string;
  static: boolean;
  maxSizeMb: number;
  pdfFormat?: 'a4' | 'letter';
  pdfTimeout?: number;
  /** Opt-in report title in the PDF header; absent unless enabled. */
  pdfHeader?: boolean;
  /** Opt-in page numbers in the PDF footer; absent unless enabled. */
  pdfPageNumbers?: boolean;
  historyLimit?: number;
  /** Email failed-scenario cap; absent when the flag is absent. */
  emailLimit?: number;
  /** Include short failure snippets in the email; absent unless enabled. */
  emailErrors?: boolean;
  /** Declared file order, stdout excluded. */
  writes: readonly CliOutputKind[];
  /** Who owns stdout, and which confirmations print when it is free. */
  stdout: {
    machine: 'json' | 'ci' | null;
    confirmations: readonly CliConfirmationKind[];
  };
  /** Execute returns success or failure; usage never produces a plan. */
  exitCodes: { readonly success: 0; readonly failure: 1 };
}
type CliAction =
  | { kind: 'help' }
  | { kind: 'version' }
  | { kind: 'capabilities' }
  | { kind: 'run'; plan: CliPlan };
type CliPlanResult =
  | { ok: true; action: CliAction }
  | { ok: false; kind: 'message'; message: string }
  | { ok: false; kind: 'usage' };
type CliFailure =
  | { ok: false; kind: 'message'; message: string }
  | { ok: false; kind: 'usage' };
function fail(message: string): CliFailure {
  return { ok: false, kind: 'message', message };
}
function fromError(error: unknown): CliFailure {
  return fail(error instanceof Error ? error.message : String(error));
}
export function planOptions(argv: string[]): CliOptionsResult {
  let parsed: ReturnType<typeof parseCliArgs>;
  try {
    parsed = parseCliArgs(argv);
  } catch (error) {
    return fromError(error);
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
  if (parsed.values['pdf-header'] && pdf === undefined) {
    return fail('--pdf-header requires --pdf');
  }
  if (parsed.values['pdf-page-numbers'] && pdf === undefined) {
    return fail('--pdf-page-numbers requires --pdf');
  }

  let pdfFormat: 'a4' | 'letter' | undefined;
  let pdfTimeout: number | undefined;
  try {
    pdfFormat = parsePdfFormat(parsed.values['pdf-format']);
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
  if (pdfTimeout !== undefined) options.pdfTimeout = pdfTimeout;
  if (parsed.values['pdf-header']) options.pdfHeader = true;
  if (parsed.values['pdf-page-numbers']) options.pdfPageNumbers = true;
  if (historyLimit !== undefined) options.historyLimit = historyLimit;
  if (emailLimit !== undefined) options.emailLimit = emailLimit;
  if (parsed.values['email-errors']) options.emailErrors = true;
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

export async function planCli(argv: string[]): Promise<CliPlanResult> {
  const planned = planOptions(argv);
  if (!planned.ok) {
    return planned.kind === 'usage'
      ? { ok: false, kind: 'usage' }
      : { ok: false, kind: 'message', message: planned.message };
  }
  if ('action' in planned) {
    return { ok: true, action: { kind: planned.action } };
  }

  const options = planned.options;
  let attachmentRoots: string[] | undefined;
  if (options.attachmentRoots !== undefined) {
    if (options.attachmentRoots.includes('')) {
      return fail('--attachment-root requires a directory path');
    }
    try {
      attachmentRoots = await normalizeAttachmentRoots(
        options.attachmentRoots,
        '--attachment-root',
      );
    } catch (error) {
      return fromError(error);
    }
  }
  const inputs = options.inputs;
  const report = options.report;
  const pdf = options.pdf;
  const email = options.email;
  const history = options.history;
  const ciOut = options.ciOut;
  const manifest = options.manifest;
  const baseline = options.baseline;
  const index = options.index;
  const logo = options.logo;
  const conflicts = (file: string, peer?: string) =>
    pathConflicts(file, inputs, logo, report, pdf, ciOut, email, peer);
  const same = (a?: string, b?: string) =>
    a !== undefined && b !== undefined && samePath(a, b);

  if (index !== undefined) {
    const peers = [report, pdf, email, history, ciOut, baseline, manifest];
    if (
      (await conflictsWithInputs(index, inputs)) ||
      (logo !== undefined && same(index, logo)) ||
      peers.some((peer) => same(index, peer))
    ) {
      return fail(
        '--index must not overwrite an input file or directory, the logo, ' +
          '--out, --pdf, --email, --history, --ci-out, --baseline or --manifest',
      );
    }
    const indexDirectory = path.dirname(path.resolve(index));
    for (const [flag, artifact] of [
      ['--out', report],
      ['--pdf', pdf],
      ['--email', email],
      ['--history', history],
      ['--ci-out', ciOut],
      ['--manifest', manifest],
    ] as const) {
      if (
        artifact !== undefined &&
        path.isAbsolute(path.relative(indexDirectory, path.resolve(artifact)))
      ) {
        return fail(
          `--index cannot link ${flag} ${oneLine(artifact)} relative to ` +
            `${oneLine(index)}; use paths on the same volume`,
        );
      }
    }
  }
  if (manifest !== undefined) {
    if ((await conflicts(manifest, history)) || same(manifest, baseline)) {
      return fail(
        '--manifest must not overwrite an input file, the logo, ' +
          '--out, --pdf, --email, --history, --ci-out or --baseline',
      );
    }
    for (const [flag, artifact] of [
      ['--out', report],
      ['--pdf', pdf],
      ['--email', email],
      ['--history', history],
      ['--ci-out', ciOut],
    ] as const) {
      if (artifact !== undefined && cannotExpressRelative(manifest, artifact)) {
        return fail(
          `${flag} ${oneLine(artifact)} cannot be expressed relative ` +
            `to --manifest; pass an absolute ${flag} path`,
        );
      }
    }
  }
  if (history !== undefined && (await conflicts(history, baseline))) {
    return fail(
      '--history must not overwrite an input file, the logo, ' +
        '--out, --pdf, --ci-out, --email or --baseline',
    );
  }
  if (baseline !== undefined && (await conflicts(baseline, history))) {
    return fail(
      '--baseline must not name an input file, the logo, ' +
        '--out, --pdf, --email, --history or --ci-out',
    );
  }
  if (
    report &&
    (await outputOverwritesInput(inputs, report, logo, {
      isWrittenOutput: hasWrittenOutputPrefix,
    }))
  ) {
    return fail('--out must not overwrite an input file');
  }
  if (ciOut !== undefined) {
    if (same(ciOut, report)) return fail('--ci-out must not overwrite --out');
    if (
      await outputOverwritesInput(inputs, ciOut, logo, {
        isWrittenOutput: hasWrittenOutputPrefix,
      })
    ) {
      return fail('--ci-out must not overwrite an input file or the logo');
    }
  }
  if (email !== undefined) {
    if (same(email, report)) return fail('--email must not overwrite --out');
    if (same(email, ciOut)) return fail('--email must not overwrite --ci-out');
    if (await conflictsWithInputs(email, inputs)) {
      return fail('--email must not overwrite an input file or directory');
    }
    if (await outputOverwritesInput(inputs, email, logo)) {
      return fail('--email must not overwrite an input file or the logo');
    }
  }
  if (pdf !== undefined) {
    if (same(pdf, report)) return fail('--pdf must not overwrite --out');
    if (same(pdf, ciOut)) return fail('--pdf must not overwrite --ci-out');
    if (same(pdf, email)) return fail('--pdf must not overwrite --email');
    if (same(pdf, logo)) return fail('--pdf must not overwrite the logo');
    if (await conflictsWithInputs(pdf, inputs)) {
      return fail('--pdf must not overwrite an input file or directory');
    }
  }

  let metadata: Record<string, string>;
  let maxSizeMb: number;
  let accent: string | undefined;
  let logoDataUri: string | undefined;
  try {
    metadata = parseMetadata(options.meta);
    maxSizeMb = parseMaxSize(options.maxSize);
    accent = parseAccent(options.accent);
    logoDataUri = logo ? await readLogo(logo) : undefined;
  } catch (error) {
    return fromError(error);
  }

  const mode =
    report === undefined && pdf === undefined ? 'summary' : 'generate';
  const writes: CliOutputKind[] = [];
  if (mode === 'generate') {
    if (report !== undefined) writes.push('report');
    if (pdf !== undefined) writes.push('pdf');
  }
  if (email !== undefined) writes.push('email');
  if (mode === 'generate' && history !== undefined) writes.push('history');
  if (ciOut !== undefined) writes.push('ci-markdown');
  if (index !== undefined) writes.push('index');
  if (manifest !== undefined) writes.push('manifest');

  const machine = options.json
    ? 'json'
    : options.ci !== undefined && ciOut === undefined
      ? 'ci'
      : null;
  const confirmations: CliConfirmationKind[] = [];
  if (machine === null) {
    if (mode === 'generate' && report !== undefined) {
      confirmations.push('report');
    }
    if (mode === 'generate' && pdf !== undefined) {
      confirmations.push('pdf');
    }
    if (email !== undefined) confirmations.push('email');
    if (index !== undefined) confirmations.push('index');
    if (manifest !== undefined) confirmations.push('manifest');
  }

  const plan: CliPlan = {
    mode,
    inputs,
    json: options.json,
    metadata,
    static: options.static,
    maxSizeMb,
    writes,
    stdout: { machine, confirmations },
    exitCodes: { success: 0, failure: 1 },
  };
  if (options.details) plan.details = true;
  if (options.failOn !== undefined) plan.failOn = options.failOn;
  if (report !== undefined) plan.report = report;
  if (pdf !== undefined) plan.pdf = pdf;
  if (email !== undefined) plan.email = email;
  if (history !== undefined) plan.history = history;
  if (ciOut !== undefined) plan.ciOut = ciOut;
  if (manifest !== undefined) plan.manifest = manifest;
  if (baseline !== undefined) plan.baseline = baseline;
  if (index !== undefined) plan.index = index;
  if (attachmentRoots !== undefined) plan.attachmentRoots = attachmentRoots;
  if (options.playwrightGrouping) {
    plan.playwrightGrouping = options.playwrightGrouping;
  }
  if (options.slowest !== undefined) plan.slowest = options.slowest;
  if (options.ci !== undefined) plan.ci = options.ci;
  if (options.title !== undefined) plan.title = options.title;
  if (options.locale !== undefined) plan.locale = options.locale;
  if (accent !== undefined) plan.accent = accent;
  if (logoDataUri !== undefined) plan.logoDataUri = logoDataUri;
  if (options.pdfFormat !== undefined) plan.pdfFormat = options.pdfFormat;
  if (options.pdfTimeout !== undefined) plan.pdfTimeout = options.pdfTimeout;
  if (options.pdfHeader) plan.pdfHeader = true;
  if (options.pdfPageNumbers) plan.pdfPageNumbers = true;
  if (options.historyLimit !== undefined) {
    plan.historyLimit = options.historyLimit;
  }
  if (options.emailLimit !== undefined) {
    plan.emailLimit = options.emailLimit;
  }
  if (options.emailErrors) plan.emailErrors = true;
  return { ok: true, action: { kind: 'run', plan } };
}
