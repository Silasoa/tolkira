import type {
  AttachmentContentEncoding,
  Envelope,
  Pickle,
  Scenario,
  TestCase,
  TestStepResultStatus,
  Timestamp,
} from '@cucumber/messages';
import type { SkippedAttachment } from '../../report/attempt-diagnostics.js';

export const FAILED_STATUSES = new Set(['failed', 'timedOut', 'interrupted']);
export const KNOWN_ANNOTATIONS = new Set(['skip', 'fixme', 'fail', 'slow']);

export type JsonObject = Record<string, unknown>;

export interface PlaywrightError {
  message?: string;
  value?: string;
  stack?: string;
  snippet?: string;
  location?: { file?: string; line?: number; column?: number };
}

export interface PlaywrightStep {
  title: string;
  subtitle?: string;
  duration: number;
  error?: PlaywrightError;
  steps: PlaywrightStep[];
}

export interface PlaywrightAttachment {
  name: string;
  contentType: string;
  body?: string;
  path?: string;
}

export interface PlaywrightOutput {
  text?: string;
  buffer?: string;
}

export interface PlaywrightAnnotation {
  type: string;
  description?: string;
}

export interface PlaywrightResult {
  status: string;
  duration: number;
  retry: number;
  startTime?: string;
  error?: PlaywrightError;
  errors: PlaywrightError[];
  steps: PlaywrightStep[];
  attachments: PlaywrightAttachment[];
  stdout: PlaywrightOutput[];
  stderr: PlaywrightOutput[];
}

export interface PlaywrightTest {
  projectName?: string;
  projectId?: string;
  status?: string;
  expectedStatus?: string;
  annotations: PlaywrightAnnotation[];
  results: PlaywrightResult[];
}

export interface PlaywrightSpec {
  title: string;
  file?: string;
  line?: number;
  column?: number;
  tags: string[];
  tests: PlaywrightTest[];
}

export interface PlaywrightSuite {
  title?: string;
  file?: string;
  line?: number;
  column?: number;
  specs: PlaywrightSpec[];
  suites: PlaywrightSuite[];
}

export interface PlaywrightJsonOptions {
  idPrefix?: string;
  /** One earlier image per report; the loader only allows a single input file. */
  allowRetryImages?: boolean;
  /** Explicit real roots; absent computes the default input-folder and cwd roots. */
  allowedRoots?: string[];
  /** Feature grouping: project (default) or file. */
  playwrightGrouping?: 'project' | 'file' | undefined;
}

export interface PlaywrightParseResult {
  envelopes: Envelope[];
  skippedAttachments: number;
}

export interface CanonicalStep {
  text: string;
  durationMs: number;
  status: TestStepResultStatus;
  message?: string;
}

export interface PlannedAttachment {
  fileName: string;
  mediaType: string;
  body: string;
  contentEncoding: AttachmentContentEncoding.BASE64;
}

interface PlannedAttempt {
  attempt: number;
  timestamp: Timestamp;
  steps: CanonicalStep[];
  attachments: PlannedAttachment[];
  skippedAttachments: number;
  skippedEntries: SkippedAttachment[];
  willBeRetried: boolean;
  /** Images of an earlier attempt; the one retry-evidence probe reads at most one. */
  retryImages?: PlaywrightAttachment[];
  /** The planned attachment is the marked earlier-attempt image. */
  retryEvidence?: boolean;
}

export interface ScenarioPlan {
  scenario: Scenario;
  pickle: Pickle;
  testCase: TestCase;
  attempts: PlannedAttempt[];
}

export interface RulePlan {
  id: string;
  name: string;
  scenarios: ScenarioPlan[];
}

export interface FeaturePlan {
  name: string;
  uri: string;
  rules: Map<string, RulePlan>;
  order: RulePlan[];
}

export interface PlanContext {
  source: string;
  idPrefix: string;
  inputDir: string;
  roots: string[];
  nextId: (kind: string) => string;
  totalAttachmentBytes: number;
  allowRetryImages: boolean;
  // File grouping mode (--playwright-group-by file); false is the default
  // project grouping. The short name keeps the bundled object under budget.
  g: boolean;
  retryEvidenceBytes: number;
  retryEvidenceImageUsed: boolean;
  features: Map<string, FeaturePlan>;
  featureOrder: FeaturePlan[];
  runId: string;
  runTimestamp: Timestamp;
  skippedAttachments: number;
}
