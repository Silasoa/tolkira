import path from 'node:path';
import type { CiFormat } from '../ci.js';
import { hasWrittenOutputPrefix } from '../input/files.js';
import { outputOverwritesInput } from '../output.js';
import { normalizeAttachmentRoots, samePath } from '../path-identity.js';
import { oneLine } from '../text.js';
import {
  parseAccent,
  parseMaxSize,
  parseMetadata,
  type FailOnStatus,
} from './args.js';
import { readLogo } from './logo.js';
import { fail, fromError, planOptions } from './options.js';
import {
  cannotExpressRelative,
  conflictsWithInputs,
  pathConflicts,
} from './paths.js';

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
  /** Opt-in custom paper in millimetres; absent unless passed. */
  pdfPaper?: { widthMm: number; heightMm: number };
  /** Opt-in literal footer text; absent unless passed. */
  pdfFooter?: string;
  pdfTimeout?: number;
  /** Opt-in report title in the PDF header; absent unless enabled. */
  pdfHeader?: boolean;
  /** Opt-in page numbers in the PDF footer; absent unless enabled. */
  pdfPageNumbers?: boolean;
  /** Opt-in Chromium OS sandbox for PDF renders; absent unless enabled. */
  pdfSandbox?: boolean;
  /** Opt-in Chromium best-effort tagged PDF structure; absent unless enabled. */
  pdfTagged?: boolean;
  historyLimit?: number;
  /** Email failed-scenario cap; absent when the flag is absent. */
  emailLimit?: number;
  /** Include short failure snippets in the email; absent unless enabled. */
  emailErrors?: boolean;
  /** Include --meta entries in the email; absent unless enabled. */
  emailMeta?: boolean;
  /** Opt-in home/absolute path redaction in producer text; absent unless enabled. */
  redactPaths?: boolean;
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
  if (options.pdfPaper !== undefined) plan.pdfPaper = options.pdfPaper;
  if (options.pdfFooter !== undefined) plan.pdfFooter = options.pdfFooter;
  if (options.pdfTimeout !== undefined) plan.pdfTimeout = options.pdfTimeout;
  if (options.pdfHeader) plan.pdfHeader = true;
  if (options.pdfPageNumbers) plan.pdfPageNumbers = true;
  if (options.pdfSandbox) plan.pdfSandbox = true;
  if (options.pdfTagged) plan.pdfTagged = true;
  if (options.historyLimit !== undefined) {
    plan.historyLimit = options.historyLimit;
  }
  if (options.emailLimit !== undefined) {
    plan.emailLimit = options.emailLimit;
  }
  if (options.emailErrors) plan.emailErrors = true;
  if (options.emailMeta) plan.emailMeta = true;
  if (options.redactPaths) plan.redactPaths = true;
  return { ok: true, action: { kind: 'run', plan } };
}
