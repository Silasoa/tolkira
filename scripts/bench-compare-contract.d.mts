export const TOOL_KEYS: string[];
export const COMPETITOR_PACKAGES: Record<string, string>;

export interface HostIdentity {
  cpu: string;
  cores: number;
  totalMemoryBytes: number;
  os: string;
  platform: string;
  node: string;
  npm: string;
  playwright: string;
  playwrightCore: string;
  chromium: string;
}

export const REFERENCE_HOST: HostIdentity;

export interface ReferenceTarget {
  peakRssMiB: number;
  wallMs: number;
  loadMs: number;
  fixtureSha256: string;
  reportSha256: string;
}

export type FixtureSize = 5000 | 10000;
export type EvaluatedTool = 'tolkira-messages' | 'tolkira-legacy';

export const REFERENCE_TARGETS: Record<
  `${FixtureSize}:${EvaluatedTool}`,
  ReferenceTarget
>;

export interface FixtureHost {
  arch: string;
  platform: string;
  release: string;
  node: string;
}

export interface FixtureCounts {
  features: number;
  scenarios: number;
  steps: number;
  attachments: number;
}

export interface FixtureData {
  total: number;
  messagesText: string;
  legacyText: string;
  messagesBytes: number;
  legacyBytes: number;
  attachments: number;
  counts: FixtureCounts;
  sha256: { messages: string; legacy: string };
}

export interface FixtureFiles {
  total: number;
  messagesFile: string;
  legacyFile: string;
  legacyDir: string;
  messagesBytes: number;
  legacyBytes: number;
  attachments: number;
  counts: FixtureCounts;
  sha256: { messages: string; legacy: string };
}

export interface RunConfig {
  sizes: number[];
  runs: number;
  warmups: number;
  workdir: string;
  out: string;
  fixtures: string;
  runners: string;
  results: string | null;
  baselinePath: string | null;
}

export interface RunRange {
  median: number;
  min: number;
  max: number;
}

export interface BrowserSample {
  fcp: number;
  domContentLoaded: number;
  load: number;
  heap: number;
  nodes: number;
  requests: number;
}

export interface BrowserEntry {
  externalRequests: number;
  fcp: RunRange;
  domContentLoaded: RunRange;
  load: RunRange;
  heap: RunRange;
  requests: number;
  nodes: number;
  samples: BrowserSample[];
  error?: string;
}

export interface GenerationRun {
  wallMs: number;
  peakRss: number;
  exitCode?: number;
  bytes?: { total: number; entryBytes: number; files: number };
  sha256?: string;
}

export interface GenerationEntry {
  label?: string;
  format?: string;
  entry?: string;
  runs: GenerationRun[];
  wallMs?: RunRange;
  peakRss?: RunRange;
  outputBytes?: RunRange;
  entryBytes?: RunRange;
  files?: number;
  reportSha256?: string;
  error?: string;
}

export interface FixtureEntry {
  total: number;
  counts: FixtureCounts;
  sha256: { messages: string; legacy: string };
}

export interface BaselineProtocol {
  runs: number;
  warmups: number;
  viewport: number[];
  server: string;
}

export interface SoftwareMetadata extends HostIdentity {
  tolkira?: string;
  commit?: string;
  tools?: Record<string, string>;
}

export interface ReportDocument {
  software: SoftwareMetadata;
  fixtures: FixtureEntry[];
  generation: Record<FixtureSize, Record<EvaluatedTool, GenerationEntry>>;
  browser: Record<FixtureSize, Record<EvaluatedTool, BrowserEntry>>;
}

export interface BaselineDocument extends ReportDocument {
  protocol: BaselineProtocol;
  selectedTools?: string[];
}

export interface TargetCheck {
  size: number;
  tool: string;
  metric: string;
  baseline: unknown;
  target: unknown;
  observed: unknown;
  pass: boolean;
}

export interface Evaluation {
  pass: boolean;
  checks: TargetCheck[];
  failures: string[];
}

export interface SoftwareRecord {
  node: string;
  npm: string | null;
  os: string;
  platform: string;
  cpu: string | undefined;
  cores: number;
  totalMemoryBytes: number;
  playwright: string;
  playwrightCore: string;
  chromium: string | null;
  tolkira: string;
  commit: string | null;
  tools: Record<string, string>;
}

export function parseArgv(
  argv: readonly string[],
): Record<string, string | true>;
export function resolveSelectedToolKeys(cli: { only?: unknown }): string[];
export function competitorKeysFor(selectedKeys: readonly string[]): string[];
export function resolveRunConfig(cli: Record<string, unknown>): RunConfig;
export function guardHost(options?: {
  platform?: string;
  probe?: () => { error?: unknown; status: number | null };
}): void;
export function median(values: readonly number[]): number;
export function range(values: readonly number[]): RunRange;
export function currentFixtureHost(): FixtureHost;
export function buildFixtureData(
  total: number,
  host?: FixtureHost,
): FixtureData;
export function ensureFixtures(
  total: number,
  options: { fixturesRoot: string; host?: FixtureHost },
): Promise<FixtureFiles>;
export function ensureCompetitors(
  competitorKeys: readonly string[],
  context: { workdir: string },
  deps?: Record<string, unknown>,
): Promise<void>;
export function writeRunners(
  competitorKeys: readonly string[],
  context: { workdir: string; runnersDir: string },
  deps?: Record<string, unknown>,
): Promise<void>;
export function readCompetitorVersions(
  competitorKeys: readonly string[],
  context: { workdir: string },
  deps?: Record<string, unknown>,
): Promise<Record<string, string>>;
export function writeResultsJson(
  resultsPath: string,
  report: unknown,
): Promise<void>;
export function sameIdentity(a: unknown, b: unknown): boolean;
export function validateBaselineInvocation(
  cli: Record<string, unknown>,
  config: {
    sizes: readonly number[];
    runs: number;
    warmups: number;
    selectedKeys: readonly string[];
  },
): void;
export function validateBaseline(baseline: BaselineDocument): void;
export function deriveTargets(args: {
  format: 'messages' | 'legacy';
  baselineGeneration: GenerationEntry;
  baselineBrowser: BrowserEntry;
}): {
  peakRssBytes: number;
  wallMs: number;
  loadMs: number;
  baselineWallMedian: number;
  baselineRssMedian: number;
  baselineLoadMedian: number;
};
export function evaluateTargets(
  report: ReportDocument,
  baseline: BaselineDocument,
): Evaluation;
export function exitCodeForEvaluation(evaluation: { pass?: boolean }): 0 | 1;
export function softwareMetadata(fields: SoftwareRecord): SoftwareRecord;
export function generationEntry(args: {
  tool: { label: string; format: string };
  entry: string;
  runs: GenerationRun[];
  trackSha: boolean;
}): GenerationEntry;
