import { resolveInputFiles } from './input/load.js';
import type { BaselineRenderOptions, SummaryOptions } from './options.js';
import { normalizeAttachmentRoots } from './path-identity.js';
import {
  generateReportFromResolved,
  renderReportFromResolved,
  summarizeReportFromResolved,
  type GeneratedReport,
  type GenerateReportOptions,
} from './run.js';
import type { ReportSummary } from './summary.js';

export { phase, version } from './version.js';

export type {
  ReportSummary,
  StatusCounts,
  SummaryCi,
  SummaryEnvironment,
  SummaryScenario,
  SummaryStatus,
  SummaryStep,
} from './summary.js';
export { SUMMARY_SCHEMA_VERSION } from './summary.js';
export type { BaselineSummary } from './baseline.js';
export type { HistoryRun } from './history.js';
export {
  HISTORY_LIMIT,
  HISTORY_LIMIT_MAX,
  HISTORY_MAX_BYTES,
  HISTORY_MAX_ID,
  HISTORY_MAX_TITLE,
  HISTORY_SCHEMA_VERSION,
  HISTORY_SCHEMA_VERSION_MAX,
  appendHistory,
  buildHistoryRun,
  readHistory,
  writeHistory,
} from './history.js';
export type {
  BaselineRenderOptions,
  RenderReportOptions,
  SummaryOptions,
} from './options.js';
export type { EmailOptions } from './email.js';
export { renderEmail } from './email.js';
export type { PdfOptions } from './pdf.js';
export { renderPdf } from './pdf.js';
export { CucumberHtmlStream } from './stream.js';
export type { GeneratedReport, GenerateReportOptions } from './run.js';

async function prepare<T>(
  input: Parameters<typeof resolveInputFiles>[0],
  opts: SummaryOptions,
  run: (
    res: Awaited<ReturnType<typeof resolveInputFiles>>,
    opts: SummaryOptions,
  ) => Promise<T>,
): Promise<T> {
  const g = opts.playwrightGrouping;
  if (g !== undefined && g !== 'project' && g !== 'file') {
    throw new Error('Invalid playwrightGrouping. Use project or file.');
  }
  const roots = await normalizeAttachmentRoots(opts.attachmentRoots);
  const res = await resolveInputFiles(input);
  res.grouping = g;
  return run(
    res,
    roots === undefined ? opts : { ...opts, attachmentRoots: roots },
  );
}

export function generateReport(
  inputs: string | string[],
  options: GenerateReportOptions = {},
): Promise<GeneratedReport> {
  return prepare(inputs, options, generateReportFromResolved);
}

/** Renders the HTML with the given history; records nothing. */
export function renderReport(
  inputs: string | string[],
  options: BaselineRenderOptions = {},
): Promise<string> {
  return prepare(inputs, options, renderReportFromResolved);
}

/** Builds the stable JSON summary, optionally with a baseline comparison. */
export function summarizeReport(
  inputs: string | string[],
  options: SummaryOptions = {},
): Promise<ReportSummary> {
  return prepare(inputs, options, (res, opts) =>
    summarizeReportFromResolved(
      res,
      opts.baseline,
      opts.attachmentRoots,
      opts.details === true,
    ),
  );
}
