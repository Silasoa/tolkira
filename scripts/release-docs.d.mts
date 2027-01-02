export const ALLOWED_CATEGORIES: readonly string[];
export const MAX_CONTENT_LINES: number;
export const MIN_LATEST_CONTENT_LINES: number;
export const README_MIN_LINES: number;
export const README_MAX_LINES: number;

export interface ReleaseDocsReport {
  ok: boolean;
  findings: string[];
  summary: string;
}

export interface ReleaseDocsInput {
  root?: string;
}

export function checkReleaseDocs(input?: ReleaseDocsInput): ReleaseDocsReport;
