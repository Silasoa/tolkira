export const FORBIDDEN_TOOL_DIRS: readonly string[];

export function findForbiddenToolPaths(paths: readonly string[]): string[];

export function findRootCollisions(files: readonly string[]): string[];

export function findUnexpectedRootDirs(names: readonly string[]): string[];

export interface TarballHousekeepingInput {
  entries: readonly string[];
  bytes: number;
  baselineBytes: number;
  maxGrowthRatio?: number;
}

export function checkTarballHousekeeping(
  input: TarballHousekeepingInput,
): string[];

export interface HousekeepingReportInput {
  trackedFiles: readonly string[];
  rootDirs: readonly string[];
  tarballEntries: readonly string[];
  tarballBytes: number;
  baselineTarballBytes: number;
  maxGrowthRatio?: number;
}

export interface HousekeepingReport {
  ok: boolean;
  findings: string[];
  summary: string;
}

export function buildHousekeepingReport(
  input: HousekeepingReportInput,
): HousekeepingReport;
