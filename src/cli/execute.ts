import path from 'node:path';
import {
  buildRunManifest,
  serializeRunManifest,
  type ManifestArtifact,
  type ManifestGate,
} from '../artifacts.js';
import { readBaseline, type BaselineSummary } from '../baseline.js';
import { formatCiOutput } from '../ci.js';
import { renderEmail, type EmailOptions } from '../email.js';
import { readHistory, writeHistory, type HistoryRun } from '../history.js';
import {
  resolveInputFiles,
  scanInputBytes,
  type ResolvedInputs,
} from '../input/load.js';
import { hasWrittenOutputPrefix } from '../input/files.js';
import { writeAtomic, writeAtomicChunks } from '../output.js';
import { pathKey, realPathOf } from '../path-identity.js';
import { renderPdf } from '../pdf.js';
import {
  generateReportChunksFromResolved,
  generateReportFromResolved,
  summarizeRunFromResolved,
} from '../run.js';
import type { ReportSummary } from '../summary.js';
import {
  escapeInlineMarkdown,
  oneLine,
  sanitizeSingleLineText,
  truncateCodePoints,
} from '../text.js';
import {
  ATTACHMENT_HINT,
  INPUT_WARN_BYTES,
  attachmentWarning,
  earlyInputWarning,
  formatMegabytes,
} from '../warnings.js';
import { FAIL_ON_STATUSES, type FailOnStatus } from './args.js';
import type { CliPlan } from './plan.js';

export interface CliIO {
  stdout: (text: string) => void;
  stderr: (text: string) => void;
}

function errorCode(error: unknown): string | undefined {
  return error instanceof Error &&
    'code' in error &&
    typeof error.code === 'string'
    ? error.code
    : undefined;
}

async function writeEmailSummary(
  file: string,
  summary: ReportSummary,
  options: EmailOptions,
): Promise<void> {
  const html = renderEmail(summary, options);
  try {
    await writeAtomic(file, html);
  } catch (error) {
    // Name the target, never the atomic temporary file.
    const code = errorCode(error);
    throw new Error(
      `Cannot write email to ${oneLine(file)}${code ? ` (${code})` : ''}`,
      { cause: error },
    );
  }
}

async function writeReport(file: string, html: string): Promise<void> {
  try {
    await writeAtomic(file, html);
  } catch (error) {
    const code = errorCode(error);
    throw new Error(
      `Cannot write report to ${oneLine(file)}${code ? ` (${code})` : ''}`,
      { cause: error },
    );
  }
}

async function writeCiOutput(file: string, text: string): Promise<void> {
  try {
    await writeAtomic(file, text);
  } catch (error) {
    const code = errorCode(error);
    throw new Error(
      `Cannot write CI output to ${oneLine(file)}${code ? ` (${code})` : ''}`,
      { cause: error },
    );
  }
}

async function writeManifest(file: string, text: string): Promise<void> {
  try {
    await writeAtomic(file, text);
  } catch (error) {
    // Name the target, never the atomic temporary file.
    throw new Error(`Cannot write manifest to ${oneLine(file)}`, {
      cause: error,
    });
  }
}

async function writeIndex(file: string, text: string): Promise<void> {
  try {
    await writeAtomic(file, text);
  } catch (error) {
    const code = errorCode(error);
    throw new Error(
      `Cannot write index to ${oneLine(file)}${code ? ` (${code})` : ''}`,
      { cause: error },
    );
  }
}

const INDEX_LABEL_LIMIT = 200;

function indexLabel(value: string): string {
  const safe = sanitizeSingleLineText(value);
  const raw = truncateCodePoints(safe, INDEX_LABEL_LIMIT);
  const marker = raw === safe ? '' : '[truncated]';
  return `${escapeInlineMarkdown(raw)}${marker}`;
}

function encodeIndexSegment(segment: string): string {
  let encoded = '';
  for (const byte of Buffer.from(segment, 'utf8')) {
    const unreserved =
      (byte >= 0x41 && byte <= 0x5a) ||
      (byte >= 0x61 && byte <= 0x7a) ||
      (byte >= 0x30 && byte <= 0x39) ||
      byte === 0x2d ||
      byte === 0x2e ||
      byte === 0x5f ||
      byte === 0x7e;
    encoded += unreserved
      ? String.fromCodePoint(byte)
      : `%${byte.toString(16).toUpperCase().padStart(2, '0')}`;
  }
  return encoded;
}

function indexLink(indexFile: string, target: string): string {
  return path
    .relative(path.dirname(path.resolve(indexFile)), path.resolve(target))
    .split(path.sep)
    .map((segment) => encodeIndexSegment(segment))
    .join('/');
}

type IndexArtifact = {
  kind: ManifestArtifact['kind'] | 'manifest';
  path: string;
};

function formatIndexOutput(
  ciBody: string,
  indexFile: string,
  artifacts: readonly IndexArtifact[],
): string {
  let text = `${ciBody}\n## Artifacts\n\n`;
  if (artifacts.length === 0) {
    return `${text}No file artifacts were written before this index.\n`;
  }
  for (const artifact of artifacts) {
    const label = indexLabel(path.basename(artifact.path));
    const url = indexLink(indexFile, artifact.path);
    text += `- ${artifact.kind}: [${label}](${url})\n`;
  }
  return text;
}

function indexArtifactsFor(
  plan: CliPlan,
  ciText: string | undefined,
  generatedHistory: readonly HistoryRun[] | undefined,
): IndexArtifact[] {
  const artifacts: IndexArtifact[] = [];
  if (plan.report !== undefined) {
    artifacts.push({ kind: 'report', path: plan.report });
  }
  if (plan.pdf !== undefined) {
    artifacts.push({ kind: 'pdf', path: plan.pdf });
  }
  if (plan.email !== undefined) {
    artifacts.push({ kind: 'email', path: plan.email });
  }
  if (plan.history !== undefined && generatedHistory !== undefined) {
    artifacts.push({ kind: 'history', path: plan.history });
  }
  if (ciText !== undefined && plan.ciOut !== undefined) {
    artifacts.push({ kind: 'ci-markdown', path: plan.ciOut });
  }
  if (plan.manifest !== undefined) {
    artifacts.push({ kind: 'manifest', path: plan.manifest });
  }
  return artifacts;
}

async function writeIndexOutput(
  plan: CliPlan,
  summary: ReportSummary,
  ciText: string | undefined,
  generatedHistory: readonly HistoryRun[] | undefined,
): Promise<void> {
  if (plan.index === undefined) return;
  const body = formatCiOutput(summary, 'markdown', {
    ...(plan.title === undefined ? {} : { title: plan.title }),
    ...(plan.details ? { details: true } : {}),
  });
  await writeIndex(
    plan.index,
    formatIndexOutput(
      body,
      plan.index,
      indexArtifactsFor(plan, ciText, generatedHistory),
    ),
  );
}

async function writePdf(
  file: string,
  html: string,
  timeoutMs?: number,
  format?: 'a4' | 'letter',
  header?: boolean,
  pageNumbers?: boolean,
  title?: string,
): Promise<void> {
  const options =
    timeoutMs === undefined && format === undefined && !header && !pageNumbers
      ? undefined
      : {
          ...(timeoutMs === undefined ? {} : { timeoutMs }),
          ...(format === undefined ? {} : { format }),
          ...(header ? { header: true, title: title ?? 'Tolkira report' } : {}),
          ...(pageNumbers ? { pageNumbers: true } : {}),
        };
  let bytes: Uint8Array;
  try {
    bytes = await renderPdf(html, options);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    // Raw Chromium errors can carry the command line and the home directory.
    throw new Error(
      `Cannot render PDF for ${oneLine(file)}: ${oneLine(detail).slice(0, 500)}`,
      { cause: error },
    );
  }
  try {
    await writeAtomic(file, bytes);
  } catch (error) {
    const code = errorCode(error);
    throw new Error(
      `Cannot write PDF to ${oneLine(file)}${code ? ` (${code})` : ''}`,
      { cause: error },
    );
  }
}

function ciTextFor(summary: ReportSummary, plan: CliPlan): string | undefined {
  return plan.ci !== undefined
    ? formatCiOutput(summary, plan.ci, {
        ...(plan.title === undefined ? {} : { title: plan.title }),
        ...(plan.details ? { details: true } : {}),
      })
    : undefined;
}

function matchedGateStatuses(
  summary: ReportSummary,
  failOn: readonly FailOnStatus[],
): FailOnStatus[] {
  const selected = new Set<string>(failOn);
  const matched = new Set<string>();
  for (const scenario of summary.scenarios) {
    if (scenario.executed && selected.has(scenario.status)) {
      matched.add(scenario.status);
    }
  }
  if (selected.has(summary.status)) matched.add(summary.status);
  return FAIL_ON_STATUSES.filter((status) => matched.has(status));
}

interface GateState {
  matched: readonly FailOnStatus[];
  manifestGate?: ManifestGate;
}

function gateState(plan: CliPlan, summary: ReportSummary): GateState {
  if (plan.failOn === undefined) return { matched: [] };
  const matched = matchedGateStatuses(summary, plan.failOn);
  return {
    matched,
    manifestGate: { failOn: [...plan.failOn], triggered: matched.length > 0 },
  };
}

function exitAfterGate(plan: CliPlan, gate: GateState, io: CliIO): number {
  if (gate.matched.length === 0) return plan.exitCodes.success;
  io.stderr(`tolkira: fail-on gate triggered (${gate.matched.join(', ')})\n`);
  return 3;
}

function printConfirmations(plan: CliPlan, io: CliIO): void {
  for (const kind of plan.stdout.confirmations) {
    switch (kind) {
      case 'report':
        if (plan.report !== undefined) {
          io.stdout(`Report written to ${oneLine(plan.report)}\n`);
        }
        break;
      case 'pdf':
        if (plan.pdf !== undefined) {
          io.stdout(`PDF written to ${oneLine(plan.pdf)}\n`);
        }
        break;
      case 'email':
        if (plan.email !== undefined) {
          io.stdout(`Email written to ${oneLine(plan.email)}\n`);
        }
        break;
      case 'index':
        if (plan.index !== undefined) {
          io.stdout(`Index written to ${oneLine(plan.index)}\n`);
        }
        break;
      case 'manifest':
        if (plan.manifest !== undefined) {
          io.stdout(`Manifest written to ${oneLine(plan.manifest)}\n`);
        }
        break;
    }
  }
}

function printMachine(
  plan: CliPlan,
  summary: ReportSummary,
  ciText: string | undefined,
  io: CliIO,
): void {
  if (plan.stdout.machine === 'json') {
    io.stdout(`${JSON.stringify(summary, null, 2)}\n`);
  } else if (plan.stdout.machine === 'ci' && ciText !== undefined) {
    io.stdout(ciText);
  }
}

// The seven file families are the plan's file outputs; plan.writes carries kinds, not paths (keep in sync).
function explicitOutputs(plan: CliPlan): string[] {
  return [
    plan.report,
    plan.pdf,
    plan.email,
    plan.history,
    plan.ciOut,
    plan.index,
    plan.manifest,
  ].filter((file): file is string => file !== undefined);
}

// Test seam: the executor filter is called directly by one unit test.
export async function withoutWrittenOutputs(
  resolved: ResolvedInputs,
  outputs: readonly string[],
): Promise<ResolvedInputs> {
  if (outputs.length === 0) return resolved;
  const excluded = new Set(
    await Promise.all(
      outputs.map(async (file) => pathKey(await realPathOf(file))),
    ),
  );
  const files: ResolvedInputs['files'] = [];
  for (const input of resolved.files) {
    if (input.explicit) {
      files.push(input);
      continue;
    }
    if (!excluded.has(pathKey(input.file))) {
      files.push(input);
      continue;
    }
    // Only a previous output is dropped; a real input at the path is kept.
    if (await hasWrittenOutputPrefix(input.file)) continue;
    files.push(input);
  }
  return files.length === resolved.files.length ? resolved : { files };
}

export async function executePlan(plan: CliPlan, io: CliIO): Promise<number> {
  const emailOptions = {
    ...(plan.title === undefined ? {} : { title: plan.title }),
    ...(plan.locale === undefined ? {} : { locale: plan.locale }),
    ...(plan.accent === undefined ? {} : { accent: plan.accent }),
    ...(plan.emailLimit === undefined ? {} : { maxFailed: plan.emailLimit }),
    ...(plan.emailErrors ? { includeErrors: true } : {}),
  };
  try {
    const resolvedInputs = await withoutWrittenOutputs(
      await resolveInputFiles(plan.inputs),
      explicitOutputs(plan),
    );
    resolvedInputs.grouping = plan.playwrightGrouping;
    let scannedBytes: number | undefined;
    try {
      scannedBytes = (await scanInputBytes(resolvedInputs.files)).bytes;
    } catch {
      // A stat error is reported by the loader, which re-stats each file.
    }
    if (scannedBytes !== undefined && scannedBytes >= INPUT_WARN_BYTES) {
      io.stderr(`tolkira: warning: ${earlyInputWarning(scannedBytes)}\n`);
    }

    let history: HistoryRun[] | undefined;
    if (plan.history !== undefined) {
      history = await readHistory(plan.history, plan.historyLimit);
    }

    let baseline: BaselineSummary | undefined;
    if (plan.baseline !== undefined) {
      baseline = await readBaseline(plan.baseline);
    }

    if (plan.mode === 'summary') {
      const { summary, skippedAttachments } = await summarizeRunFromResolved(
        resolvedInputs,
        baseline,
        plan.attachmentRoots,
        plan.details === true,
      );
      const gate = gateState(plan, summary);
      if (plan.email !== undefined) {
        await writeEmailSummary(plan.email, summary, {
          ...emailOptions,
          now: new Date(),
        });
      }
      const ciText = ciTextFor(summary, plan);
      if (ciText !== undefined && plan.ciOut !== undefined) {
        await writeCiOutput(plan.ciOut, ciText);
      }
      await writeIndexOutput(plan, summary, ciText, undefined);
      if (plan.manifest !== undefined) {
        const artifacts: ManifestArtifact[] = [];
        if (plan.email !== undefined) {
          artifacts.push({ kind: 'email', path: plan.email });
        }
        if (ciText !== undefined && plan.ciOut !== undefined) {
          artifacts.push({ kind: 'ci-markdown', path: plan.ciOut });
        }
        if (plan.index !== undefined) {
          artifacts.push({ kind: 'index', path: plan.index });
        }
        await writeManifest(
          plan.manifest,
          serializeRunManifest(
            buildRunManifest(
              summary,
              skippedAttachments,
              artifacts,
              plan.manifest,
              gate.manifestGate,
            ),
          ),
        );
      }
      printMachine(plan, summary, ciText, io);
      if (plan.stdout.machine === null) printConfirmations(plan, io);
      return exitAfterGate(plan, gate, io);
    }

    const generateOptions = {
      ...(plan.title === undefined ? {} : { title: plan.title }),
      metadata: plan.metadata,
      ...(plan.logoDataUri === undefined ? {} : { logo: plan.logoDataUri }),
      ...(plan.accent === undefined ? {} : { accent: plan.accent }),
      ...(plan.historyLimit === undefined
        ? {}
        : { historyLimit: plan.historyLimit }),
      ...(plan.static ? { static: true } : {}),
      ...(plan.details ? { details: true } : {}),
      ...(plan.locale === undefined ? {} : { locale: plan.locale }),
      ...(history === undefined ? {} : { history }),
      ...(baseline === undefined ? {} : { baseline }),
      ...(plan.attachmentRoots === undefined
        ? {}
        : { attachmentRoots: plan.attachmentRoots }),
      ...(plan.slowest === undefined ? {} : { slowest: plan.slowest }),
    };
    const chunkedReport = plan.report !== undefined && plan.pdf === undefined;
    let summary: ReportSummary;
    let skippedAttachments = 0;
    let generatedHistory: HistoryRun[] | undefined;
    let inputBytes = 0;
    let html: string | undefined;
    let reportBytes: number | undefined;
    if (chunkedReport && plan.report !== undefined) {
      const chunked = await generateReportChunksFromResolved(
        resolvedInputs,
        generateOptions,
      );
      summary = chunked.summary;
      skippedAttachments = chunked.skippedAttachments;
      generatedHistory = chunked.history;
      inputBytes = chunked.inputBytes;
      reportBytes = chunked.bytes;
      await writeAtomicChunks(plan.report, chunked.chunks);
    } else {
      const generated = await generateReportFromResolved(
        resolvedInputs,
        generateOptions,
      );
      summary = generated.summary;
      skippedAttachments = generated.skippedAttachments;
      generatedHistory = generated.history;
      inputBytes = generated.inputBytes;
      html = generated.html;
      if (plan.report !== undefined) {
        await writeReport(plan.report, html);
      }
      if (plan.pdf !== undefined) {
        await writePdf(
          plan.pdf,
          html,
          plan.pdfTimeout,
          plan.pdfFormat,
          plan.pdfHeader,
          plan.pdfPageNumbers,
          plan.title,
        );
      }
    }
    if (plan.email !== undefined) {
      await writeEmailSummary(plan.email, summary, {
        ...emailOptions,
        reportName: path.basename(plan.report ?? plan.pdf ?? ''),
        now: new Date(),
      });
    }
    if (plan.history !== undefined && generatedHistory) {
      await writeHistory(plan.history, generatedHistory, plan.historyLimit);
    }
    if (plan.report !== undefined || plan.pdf !== undefined) {
      const bytes = reportBytes ?? Buffer.byteLength(html ?? '', 'utf8');
      const maxSizeMb = plan.maxSizeMb;
      const maxBytes = maxSizeMb * 1024 * 1024;
      if (bytes > maxBytes) {
        io.stderr(
          `tolkira: warning: report HTML is ${formatMegabytes(bytes)} MB ` +
            `(input ${formatMegabytes(inputBytes)} MB, ` +
            `attachments ${formatMegabytes(summary.attachments.bytes)} MB decoded), ` +
            `above the ${maxSizeMb} MB threshold; large screenshots or videos ` +
            `inflate the HTML and the PDF.\n`,
        );
      }
    }
    if (skippedAttachments > 0) {
      io.stderr(
        `tolkira: warning: ${attachmentWarning(skippedAttachments)} ` +
          `${ATTACHMENT_HINT}\n`,
      );
    }

    const ciText = ciTextFor(summary, plan);
    if (ciText !== undefined && plan.ciOut !== undefined) {
      await writeCiOutput(plan.ciOut, ciText);
    }
    await writeIndexOutput(plan, summary, ciText, generatedHistory);

    const gate = gateState(plan, summary);
    if (plan.manifest !== undefined) {
      const artifacts: ManifestArtifact[] = [];
      if (plan.report !== undefined) {
        artifacts.push({ kind: 'report', path: plan.report });
      }
      if (plan.pdf !== undefined) {
        artifacts.push({ kind: 'pdf', path: plan.pdf });
      }
      if (plan.email !== undefined) {
        artifacts.push({ kind: 'email', path: plan.email });
      }
      if (plan.history !== undefined && generatedHistory) {
        artifacts.push({ kind: 'history', path: plan.history });
      }
      if (ciText !== undefined && plan.ciOut !== undefined) {
        artifacts.push({ kind: 'ci-markdown', path: plan.ciOut });
      }
      if (plan.index !== undefined) {
        artifacts.push({ kind: 'index', path: plan.index });
      }
      await writeManifest(
        plan.manifest,
        serializeRunManifest(
          buildRunManifest(
            summary,
            skippedAttachments,
            artifacts,
            plan.manifest,
            gate.manifestGate,
          ),
        ),
      );
    }

    printMachine(plan, summary, ciText, io);
    if (plan.stdout.machine === null) printConfirmations(plan, io);
    return exitAfterGate(plan, gate, io);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    io.stderr(`tolkira: ${detail}\n`);
    return plan.exitCodes.failure;
  }
}
