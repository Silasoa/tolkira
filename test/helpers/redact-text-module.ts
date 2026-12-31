import {
  REDACTED_PATH_TOKEN,
  redactTextPaths,
} from '../../src/report/redact-text.js';

export interface RedactTextModule {
  redactTextPaths: (text: string) => string;
  REDACTED_PATH_TOKEN: string;
}

/** Returns the internal redaction leaf for the rule tests. */
export async function loadRedactText(): Promise<RedactTextModule> {
  return { redactTextPaths, REDACTED_PATH_TOKEN };
}
