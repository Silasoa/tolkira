#!/usr/bin/env node
// CI docs-only change classifier. Reads event inputs from env, runs git against
// the checkout, and fails safe to `false` (run browser jobs) on any error or
// unknown input.
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const SHA_PATTERN = /^[0-9a-f]{40}$/i;
const ZERO_SHA = '0'.repeat(40);

export function isDocsOnly(paths) {
  return (
    paths.length > 0 &&
    paths.every((path) => path.endsWith('.md') || path.startsWith('openspec/'))
  );
}

function isValidCommitSha(value) {
  return (
    typeof value === 'string' && SHA_PATTERN.test(value) && value !== ZERO_SHA
  );
}

function classify(env) {
  const event = env.EVENT_NAME;
  if (event !== 'push' && event !== 'pull_request') return false;
  const base = event === 'push' ? env.PUSH_BEFORE_SHA : env.PR_BASE_SHA;
  const head = env.HEAD_SHA;
  if (!isValidCommitSha(base) || !isValidCommitSha(head)) return false;
  try {
    execFileSync('git', ['cat-file', '-e', `${base}^{commit}`], {
      stdio: 'ignore',
    });
    execFileSync('git', ['cat-file', '-e', `${head}^{commit}`], {
      stdio: 'ignore',
    });
    const output = execFileSync(
      'git',
      ['diff', '--no-renames', '--name-only', base, head],
      { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
    );
    const paths = output.split(/\r?\n/).filter(Boolean);
    return isDocsOnly(paths);
  } catch {
    return false;
  }
}

function main() {
  let result = false;
  try {
    result = classify(process.env);
  } catch {
    result = false;
  }
  console.log(result ? 'true' : 'false');
}

const invokedPath = process.argv[1];
if (
  invokedPath !== undefined &&
  pathToFileURL(invokedPath).href === import.meta.url
) {
  main();
}
