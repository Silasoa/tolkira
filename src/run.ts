import type { BaselineSummary } from './baseline.js';
import {
  appendHistory,
  buildHistoryRun,
  historyWindow,
  type HistoryRun,
} from './history.js';
import {
  loadResolvedInputs,
  provenanceFor,
  type ResolvedInputs,
} from './input/load.js';
import { buildLoadedRun, type LoadedRun } from './loaded-run.js';
import { renderOptions, type ReportFileOptions } from './options.js';
import { renderRunChunks } from './render/chunks.js';
import type { ReportSummary } from './summary.js';

export interface GeneratedReport {
  html: string;
  summary: ReportSummary;
  skippedAttachments: number;
  /** Unique input files that formed loader groups, including files with no envelopes. */
  inputFiles: number;
  /** Total size on disk of those input files. */
  inputBytes: number;
  /** The history the report was rendered with, current run appended. */
  history?: HistoryRun[];
}

export interface GeneratedReportChunks {
  chunks: string[];
  bytes: number;
  summary: ReportSummary;
  skippedAttachments: number;
  inputFiles: number;
  inputBytes: number;
  history?: HistoryRun[];
}

/** Generate-only options: the history window never reaches the renderer. */
export interface GenerateReportOptions extends ReportFileOptions {
  /** Runs kept in the history; defaults to 30, range 1 to 365. */
  historyLimit?: number;
  /** Add optional detail fields to the returned summary; default false. */
  details?: boolean;
}

async function loadRun(
  resolved: ResolvedInputs,
  baseline?: BaselineSummary,
  attachmentRoots?: string[],
  details = false,
  redactPaths = false,
): Promise<LoadedRun> {
  const groups = await loadResolvedInputs(resolved, attachmentRoots);
  const provenance = groups.length > 1 ? provenanceFor(groups) : undefined;
  return buildLoadedRun(
    groups.flatMap((group) => group.envelopes),
    {
      ...(baseline === undefined ? {} : { baseline }),
      ...(provenance === undefined ? {} : { provenance }),
      ...(details ? { details: true } : {}),
      ...(redactPaths ? { redactPaths: true } : {}),
      skippedAttachments: groups.reduce(
        (sum, group) => sum + group.skippedAttachments,
        0,
      ),
      inputFiles: groups.length,
      inputBytes: groups.reduce((sum, group) => sum + group.bytes, 0),
    },
  );
}

/** Internal: generates buffered report chunks from a resolved list. */
export async function generateReportChunksFromResolved(
  resolved: ResolvedInputs,
  options: GenerateReportOptions = {},
): Promise<GeneratedReportChunks> {
  const historyLimit = historyWindow(options.historyLimit);
  const run = await loadRun(
    resolved,
    options.baseline,
    options.attachmentRoots,
    options.details === true,
    options.redactPaths === true,
  );
  const history =
    options.history === undefined
      ? undefined
      : appendHistory(
          options.history,
          buildHistoryRun(run.summary, renderOptions(options).title),
          historyLimit,
        );
  const rendered = renderRunChunks(
    run,
    {
      ...options,
      ...(history === undefined ? {} : { history }),
    },
    options.slowest,
  );
  return {
    chunks: rendered.chunks,
    bytes: rendered.bytes,
    summary: run.summary,
    skippedAttachments: run.skippedAttachments,
    inputFiles: run.inputFiles ?? 0,
    inputBytes: run.inputBytes ?? 0,
    ...(history === undefined ? {} : { history }),
  };
}

/** Internal: generates a report from a list the caller already resolved. */
export async function generateReportFromResolved(
  resolved: ResolvedInputs,
  options: GenerateReportOptions = {},
): Promise<GeneratedReport> {
  const result = await generateReportChunksFromResolved(resolved, options);
  return {
    html: result.chunks.join(''),
    summary: result.summary,
    skippedAttachments: result.skippedAttachments,
    inputFiles: result.inputFiles,
    inputBytes: result.inputBytes,
    ...(result.history === undefined ? {} : { history: result.history }),
  };
}

/** Internal: renders the HTML for a list the caller already resolved. */
export async function renderReportFromResolved(
  resolved: ResolvedInputs,
  options: ReportFileOptions = {},
): Promise<string> {
  return renderRunChunks(
    await loadRun(
      resolved,
      options.baseline,
      options.attachmentRoots,
      false,
      options.redactPaths === true,
    ),
    {
      ...options,
      ...(options.history === undefined ? {} : { history: options.history }),
    },
    options.slowest,
  ).chunks.join('');
}

interface SummarizedRun {
  summary: ReportSummary;
  skippedAttachments: number;
}

/** Internal: the summary and skipped-attachment count from one load. */
export async function summarizeRunFromResolved(
  resolved: ResolvedInputs,
  baseline?: BaselineSummary,
  attachmentRoots?: string[],
  details = false,
  redactPaths = false,
): Promise<SummarizedRun> {
  const run = await loadRun(
    resolved,
    baseline,
    attachmentRoots,
    details,
    redactPaths,
  );
  return { summary: run.summary, skippedAttachments: run.skippedAttachments };
}

/** Internal: builds the summary, including a baseline comparison, without HTML. */
export async function summarizeReportFromResolved(
  resolved: ResolvedInputs,
  baseline?: BaselineSummary,
  attachmentRoots?: string[],
  details = false,
  redactPaths = false,
): Promise<ReportSummary> {
  return (
    await summarizeRunFromResolved(
      resolved,
      baseline,
      attachmentRoots,
      details,
      redactPaths,
    )
  ).summary;
}
