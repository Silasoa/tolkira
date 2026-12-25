import type { AttachmentKind, AttachmentTextFormat } from '../attachment.js';
import type { SkippedAttachment } from '../attempt-diagnostics.js';
import type { BaselineChange } from '../baseline.js';
import type { StatusCounts } from './facts.js';
import type { ReportStatus } from './status.js';

export interface ReportAttachment {
  fileName: string;
  mediaType: string;
  kind: AttachmentKind;
  /** Internal text presentation; never written to HTML or the summary. */
  textFormat: AttachmentTextFormat;
  dataUri?: string;
  text?: string;
  bytes: number;
}

export interface ReportStep {
  id: string;
  order: number;
  keyword: string;
  text: string;
  status: ReportStatus;
  durationMs: number;
  message?: string;
  docString?: string;
  dataTable?: string[][];
  suggestions?: Array<{ language?: string; code: string }>;
  definitions?: Array<{ pattern: string; source?: string }>;
  parameters?: Array<{ start: number; value: string; type: string }>;
  attachments: ReportAttachment[];
}

export interface ReportHook {
  id: string;
  order: number;
  type: string;
  name?: string;
  status: ReportStatus;
  durationMs: number;
  message?: string;
  attachments: ReportAttachment[];
}

export interface ReportRunHook {
  id: string;
  type: string;
  name?: string;
  status: ReportStatus;
  durationMs: number;
  message?: string;
  attachments: ReportAttachment[];
}

export interface ReportOutline {
  id: string;
  keyword: string;
  name: string;
  description: string;
  tags: string[];
  examplesId: string;
  examplesKeyword: string;
  examplesName: string;
  examplesDescription: string;
  examplesTags: string[];
  examplesIndex: number;
  exampleIndex: number;
}

export interface ReportBackground {
  id: string;
  keyword: string;
  name: string;
  description: string;
}

export interface ReportRule {
  id: string;
  keyword: string;
  name: string;
  description: string;
  tags: string[];
  backgrounds: ReportBackground[];
}

export interface ReportEarlierAttempt {
  /** Display number from the executed earlier starts, oldest first. */
  attempt: number;
  status: ReportStatus;
  durationMs: number;
  message?: string;
  attachments: ReportAttachment[];
}

export interface ReportScenario {
  id: string;
  name: string;
  keyword: string;
  description: string;
  uri: string;
  /** Pickle location line; render metadata only, never in the summary. */
  line?: number;
  featureName: string;
  ruleName?: string;
  rule?: ReportRule;
  status: ReportStatus;
  /** True when the selected test case reported at least one raw result. */
  executed: boolean;
  /** Baseline classification joined by pickle id; absent without a baseline. */
  change?: BaselineChange;
  durationMs: number;
  attempt: number;
  startedAt?: string;
  /** Scenario tags from the AST; examples-block tags for outline rows. */
  ownTags: string[];
  /** Inherited pickle tags, kept for filtering and search. */
  tags: string[];
  outline?: ReportOutline;
  steps: ReportStep[];
  hooks: ReportHook[];
  attachments: ReportAttachment[];
  extraAttachments: ReportAttachment[];
  /** Path attachments skipped on this scenario's final attempt. */
  skippedAttachments?: number;
  /** Up to three sanitized names and reasons for those skips. */
  skippedAttachmentEntries?: SkippedAttachment[];
  /** Up to three executed earlier attempts, oldest first; report-only. */
  earlierAttempts?: ReportEarlierAttempt[];
  /** Executed earlier attempts before the three-item display cap. */
  earlierAttemptTotal?: number;
}

export interface ReportFeature {
  id: string;
  name: string;
  keyword: string;
  uri: string;
  description: string;
  tags: string[];
  backgrounds: ReportBackground[];
  status: ReportStatus;
  durationMs: number;
  scenarios: ReportScenario[];
  attachments: number;
  sourceFile?: string;
}

export interface ReportCounts {
  features: number;
  scenarios: StatusCounts;
  steps: StatusCounts;
  hooks: StatusCounts;
  attachments: number;
  attachmentBytes: number;
}

export interface ReportCi {
  name?: string;
  url?: string;
  remote?: string;
  revision?: string;
  branch?: string;
  tag?: string;
}

export interface ReportEnvironment {
  producer?: string;
  runtime?: string;
  os?: string;
  cpu?: string;
  protocol?: string;
  ci?: ReportCi;
}

export interface ReportModel {
  features: ReportFeature[];
  counts: ReportCounts;
  durationMs: number;
  startedAt?: string;
  finishedAt?: string;
  source: string;
  environment?: ReportEnvironment;
  scenarios: ReportScenario[];
  runHooks: ReportRunHook[];
  runAttachments: ReportAttachment[];
}
