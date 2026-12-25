export interface SizeRatchetLimits {
  soft: number;
  hard: number;
}

export const LINE_LIMITS: {
  readonly src: SizeRatchetLimits;
  readonly unit: SizeRatchetLimits;
  readonly e2e: SizeRatchetLimits;
  readonly helper: SizeRatchetLimits;
};

export function countLines(text: string): number;

export interface SizeRatchetOverLimitEntry {
  path: string;
  maxLines: number;
}

export interface SizeRatchetAllowlist {
  rootEntries: { src: readonly string[]; test: readonly string[] };
  overLimit: readonly SizeRatchetOverLimitEntry[];
}

export interface SizeRatchetInput {
  files: readonly string[];
  readFile: (path: string) => string;
  allowlist: SizeRatchetAllowlist;
}

export interface SizeRatchetResult {
  findings: string[];
  advisories: string[];
  summary: string;
}

export function evaluateSizeRatchet(input: SizeRatchetInput): SizeRatchetResult;
