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

export async function generateReport(
  inputs: string | string[],
  options: GenerateReportOptions = {},
): Promise<GeneratedReport> {
  const attachmentRoots = await normalizeAttachmentRoots(
    options.attachmentRoots,
  );
  const resolved = await resolveInputFiles(inputs);
  return generateReportFromResolved(resolved, {
    ...options,
    ...(attachmentRoots === undefined ? {} : { attachmentRoots }),
  });
}

/** Renders the HTML with the given history; records nothing. */
export async function renderReport(
  inputs: string | string[],
  options: BaselineRenderOptions = {},
): Promise<string> {
  const attachmentRoots = await normalizeAttachmentRoots(
    options.attachmentRoots,
  );
  const resolved = await resolveInputFiles(inputs);
  return renderReportFromResolved(resolved, {
    ...options,
    ...(attachmentRoots === undefined ? {} : { attachmentRoots }),
  });
}

/** Builds the stable JSON summary, optionally with a baseline comparison. */
export async function summarizeReport(
  inputs: string | string[],
  options: SummaryOptions = {},
): Promise<ReportSummary> {
  const attachmentRoots = await normalizeAttachmentRoots(
    options.attachmentRoots,
  );
  return summarizeReportFromResolved(
    await resolveInputFiles(inputs),
    options.baseline,
    attachmentRoots,
    options.details === true,
  );
}
