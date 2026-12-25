import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = fileURLToPath(new URL('../../..', import.meta.url));
export const workflowsDir = path.join(repoRoot, '.github', 'workflows');

export function readText(relativePath: string): string {
  return readFileSync(path.join(repoRoot, relativePath), 'utf8');
}

export function splitLines(text: string): string[] {
  return text.split(/\r\n|\r|\n/);
}

export interface WorkflowSource {
  name: string;
  relativePath: string;
  text: string;
}

export function workflowSources(): WorkflowSource[] {
  return readdirSync(workflowsDir)
    .filter((name) => /\.ya?ml$/.test(name))
    .sort()
    .map((name) => {
      const relativePath = `.github/workflows/${name}`;
      return { name, relativePath, text: readText(relativePath) };
    });
}

export function requireWorkflow(name: string): string {
  const relativePath = `.github/workflows/${name}`;
  const fullPath = path.join(repoRoot, relativePath);
  if (!existsSync(fullPath)) {
    throw new Error(`Missing required workflow ${relativePath}`);
  }
  const text = readFileSync(fullPath, 'utf8');
  if (text.trim() === '') {
    throw new Error(`Required workflow ${relativePath} is empty`);
  }
  return text;
}

export type WorkflowRule =
  | 'action-pin'
  | 'checkout-credentials'
  | 'top-level-permissions'
  | 'permission-write'
  | 'secret-scope'
  | 'pull-request-target'
  | 'timeout'
  | 'concurrency'
  | 'unparsed';

export interface WorkflowViolation {
  file: string;
  line: number;
  rule: WorkflowRule;
  detail: string;
}

export interface PermissionEntry {
  key: string;
  value: string;
  line: number;
}

export interface PermissionMalformed {
  line: number;
  text: string;
}

export interface PermissionBlock {
  headerLine: number;
  inline: string;
  entries: PermissionEntry[];
  malformed: PermissionMalformed[];
}

export interface StepInfo {
  line: number;
  usesLine: number | null;
  uses: string | null;
  if: string | null;
  run: string | null;
  persistCredentialsFalse: boolean;
  inputs: Record<string, string>;
}

export interface WorkflowJob {
  id: string;
  startLine: number;
  block: string;
  permissions: PermissionBlock | null;
  steps: StepInfo[];
  keys: string[];
  if: string | null;
  runsOn: string[];
}

export interface TriggerInfo {
  name: string;
  branches: string[];
  crons: string[];
  filterKeys: string[];
}

export const pinnedUse =
  /^[ \t]*(?:-[ \t]+)?uses[ \t]*:[ \t]+[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+(?:\/[A-Za-z0-9_.-]+)*@[0-9a-f]{40}[ \t]+#[ \t]+v\d+\.\d+\.\d+[ \t]*$/;

export function isPinnedUse(line: string): boolean {
  return pinnedUse.test(line);
}

export function formatViolation(violation: WorkflowViolation): string {
  return `${violation.file}:${violation.line}: [${violation.rule}] ${violation.detail}`;
}

export function fileNameOf(relativePath: string): string {
  const parts = relativePath.split('/');
  const last = parts[parts.length - 1];
  return last ?? relativePath;
}

export function trimYamlSpace(text: string): string {
  return text.replaceAll(/^[ \t]+|[ \t]+$/g, '');
}
