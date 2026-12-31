import type { BaselineComparison } from '../baseline.js';
import type { HistoryRun } from '../history.js';
import type { ReportFeature, ReportScenario } from '../report/types.js';
import type { ReportStatus } from '../report/status.js';

export interface RenderOptions {
  title: string;
  metadata?: Record<string, string>;
  logo?: string;
  accent?: string;
  /** Report UI language tag; defaults to English. */
  locale?: string;
  /** Prior aggregate runs; two or more render the Trends view. */
  history?: HistoryRun[];
  /** Script-free report: stacked views, open details, no dead controls. */
  static?: boolean;
  /** Opt-in home/absolute path redaction in producer text; default false. */
  redactPaths?: boolean;
  /** Opt-in slowest-scenarios panel size; absent omits the panel. */
  slowest?: number;
  /** Filled by `renderRun` from the loaded run; absent when it has none. */
  comparison?: BaselineComparison;
  /** Filled by `renderRun` from the loaded run; absent omits the input row. */
  inputFiles?: number;
  /** Filled by `renderRun` from the loaded run; absent omits the input row. */
  inputBytes?: number;
}

export type DisplayStatus = ReportStatus;

export interface OrderedFeature {
  feature: ReportFeature;
  scenarios: ReportScenario[];
}
