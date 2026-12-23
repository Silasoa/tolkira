// Strict TypeScript/NodeNext declarations for the pure helpers exported by
// scripts/visual-gallery.mjs. The script main is guarded so tests can import
// these without launching Playwright.

export const VISUAL_HISTORY_DIR: string;
export const VISUAL_MATRIX_VERSION: string;
export const VISUAL_MATRIX_DESCRIPTION: string;
export const GALLERY_USAGE: string;

export type VisualFixtureCategory =
  | 'demo'
  | 'empty-statuses'
  | 'tag'
  | 'baseline'
  | 'failed-log'
  | 'static';

export type VisualState =
  | 'default'
  | 'failed-off'
  | 'preset'
  | 'search-hit'
  | 'search-no-match'
  | 'baseline-fixed'
  | 'dark'
  | 'mobile-390'
  | 'mobile-320-zoom'
  | 'details'
  | 'lightbox'
  | 'print'
  | 'static';

export interface VisualReportSpec {
  id: string;
  category: VisualFixtureCategory;
  title: string;
  /** Repo-relative fixture paths (POSIX separators). */
  inputs: string[];
  /** Extra CLI args for this report, e.g. ["--static"]. */
  args: string[];
  /** Reference inputs for the baseline report pair, when category is baseline. */
  baselineInputs?: string[];
}

export interface VisualAction {
  type: string;
  selector?: string;
  value?: string;
}

export interface VisualViewport {
  width: number;
  height: number;
}

export interface VisualCaptureSpec {
  id: string;
  reportId: string;
  state: VisualState;
  viewport: VisualViewport;
  colorScheme: 'light' | 'dark';
  media: 'screen' | 'print';
  actions: VisualAction[];
  repro: string;
  /** Deterministic PNG path relative to the run directory. */
  png: string;
}

export interface VisualMatrix {
  version: string;
  description: string;
  reports: VisualReportSpec[];
  captures: VisualCaptureSpec[];
}

export const VISUAL_MATRIX: VisualMatrix;

export function escapeHtml(value: string): string;
/** Trim, collapse whitespace and strip control characters; non-strings -> "". */
export function sanitizeTag(value: unknown): string;
export function sha256Hex(value: string | Uint8Array): string;
/** Local YYYY-MM-DD (not UTC). */
export function formatLocalDate(date: Date): string;
/** Lowercase first 7 hex chars of a full/short git SHA; invalid input throws. */
export function normalizeSha7(sha: string): string;
export function baseRunDirName(options: { date: Date; sha: string }): string;
/** baseName when free, else baseName-2, baseName-3, ... without using existing. */
export function nextRunDirName(
  baseName: string,
  existing: Iterable<string>,
): string;

export interface RunDirectoryAllocation {
  baseName: string;
  name: string;
  /** null for the base directory, else "-2", "-3", ... */
  suffix: string | null;
  sequence: number;
  /** Absolute path to the created run directory. */
  runDir: string;
}

export function allocateRunDirectory(options: {
  historyRoot: string;
  date: Date;
  sha: string;
}): Promise<RunDirectoryAllocation>;

export interface VisualInputHash {
  path: string;
  sha256: string;
  bytes: number;
}

export interface ManifestReport {
  id: string;
  category: VisualFixtureCategory;
  title: string;
  args: string[];
  inputs: VisualInputHash[];
  baselineInputs?: VisualInputHash[];
  output: { path: string; sha256: string; bytes: number };
}

export interface ManifestCapture extends VisualCaptureSpec {
  pngSha256: string;
  pngBytes: number;
}

export interface RunManifest {
  schemaVersion: 1;
  sha: string;
  sha7: string;
  branch: string;
  dirty: boolean;
  tag: string;
  date: string;
  createdAt: string;
  runDir: string;
  runName: string;
  runBase: string;
  runSuffix: string | null;
  engine: string;
  os: string;
  platform: string;
  node: string;
  playwright: string;
  matrix: { version: string; description: string };
  reports: ManifestReport[];
  captures: ManifestCapture[];
}

export interface BuildManifestInput {
  sha: string;
  branch: string;
  dirty: boolean;
  tag?: string;
  date: Date;
  createdAt: string;
  runDir: string;
  runName: string;
  runBase: string;
  runSuffix: string | null;
  engine: string;
  os: string;
  platform: string;
  node: string;
  playwright: string;
  matrix: { version: string; description: string };
  reports: ManifestReport[];
  captures: ManifestCapture[];
}

export function buildManifest(input: BuildManifestInput): RunManifest;

export interface LatestPointer {
  schemaVersion: 1;
  runDir: string;
  runName: string;
  engine: string;
  os: string;
  platform: string;
  sha: string;
  sha7: string;
  tag: string;
  createdAt: string;
}

export function readLatestPointer(
  historyRoot: string,
): Promise<LatestPointer | null>;
export function writeLatestPointer(
  historyRoot: string,
  manifest: RunManifest,
): Promise<LatestPointer>;

export interface FinalizeRunOptions {
  historyRoot: string;
  runDir: string;
  manifest: RunManifest;
  indexHtml: string;
}

/**
 * Writes manifest.json and index.html into the run directory, then updates
 * latest.json last. Any earlier failure leaves the previous pointer intact.
 */
export function finalizeGalleryRun(
  options: FinalizeRunOptions,
): Promise<LatestPointer>;

export interface PreviousRunQuery {
  runs: readonly RunManifest[];
  current: Pick<RunManifest, 'runDir' | 'engine' | 'os' | 'platform'>;
}

export function selectPreviousRun(query: PreviousRunQuery): RunManifest | null;

export function findPreviousRun(options: {
  historyRoot: string;
  current: Pick<RunManifest, 'runDir' | 'engine' | 'os' | 'platform'>;
}): Promise<RunManifest | null>;

/**
 * Reads and strictly validates `<runDir>/manifest.json`. Rejects malformed
 * manifests and capture paths that escape the run directory.
 */
export function readRunManifest(runDir: string): Promise<RunManifest>;

export function validateComparePair(
  current: Pick<RunManifest, 'engine' | 'os' | 'platform' | 'sha' | 'runDir'>,
  previous: Pick<RunManifest, 'engine' | 'os' | 'platform' | 'sha' | 'runDir'>,
): void;

export interface DiffBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface DiffSummary {
  width: number;
  height: number;
  totalPixels: number;
  changedPixels: number;
  changedPercent: number;
  bbox: DiffBox | null;
}

export function summarizeDiff(input: {
  width: number;
  height: number;
  changedPixels: number;
  bbox: DiffBox | null;
}): DiffSummary;

export interface CompareCaptureResult {
  captureId: string;
  reportId: string;
  state: VisualState;
  status:
    | 'changed'
    | 'unchanged'
    | 'missing-latest'
    | 'missing-previous'
    | 'size-mismatch';
  summary: DiffSummary | null;
  /** Path relative to the current run directory, or null. */
  diffPng: string | null;
}

export interface CompareReport {
  schemaVersion: 1;
  engine: string;
  os: string;
  platform: string;
  latestRun: string;
  previousRun: string;
  captures: CompareCaptureResult[];
}

export interface GalleryCliOptions {
  help: boolean;
  tag: string | null;
  compare: string | null;
}

export function parseGalleryArgs(argv: readonly string[]): GalleryCliOptions;
/** Throws a build-first error when the built CLI is missing/not a file. */
export function assertBuiltCli(cliPath: string): string;

export interface RenderGalleryInput {
  current: RunManifest;
  previous?: RunManifest | null;
  compare?: CompareReport | null;
}

export function renderGalleryHtml(input: RenderGalleryInput): string;
