export interface PinnedImage {
  readonly id: 'alpine' | 'slim';
  readonly ref: string;
}

export const PINNED_IMAGES: readonly PinnedImage[];

export interface ScenarioCounts {
  readonly total: number;
  readonly passed: number;
  readonly failed: number;
  readonly skipped: number;
  readonly pending: number;
  readonly undefined: number;
  readonly ambiguous: number;
  readonly unknown: number;
}

export interface ExpectedSummary {
  readonly status: string;
  readonly features: number;
  readonly scenarios: ScenarioCounts;
}

export interface FixtureCase {
  readonly id: string;
  readonly fixture: string;
  readonly marker: string;
  readonly expected: ExpectedSummary;
}

export const FIXTURE_CASES: readonly FixtureCase[];

export function assertPinnedImage(ref: string): void;

export function parseSmokeArgs(argv: readonly string[]): { tarball: string };

export function buildInstallArgs(
  image: string,
  volume: string,
  tarball: string,
): string[];

export function buildVerifyArgs(
  image: string,
  volume: string,
  fixturesDir: string,
  fixture: FixtureCase,
  options?: { failOn?: boolean },
): string[];

export function verifySummary(
  label: string,
  summary: unknown,
  expected: ExpectedSummary,
): void;

export function runContainerSmoke(tarball: string): void;
