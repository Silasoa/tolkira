#!/usr/bin/env node
// Pre-release housekeeping checks: tracked tool workspaces, root-folder layout,
// tarball allowlist/source maps, tarball size growth and release-doc rules.
// Pure helpers plus a guarded CLI so tests can import the module without side
// effects.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, realpathSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { packEntries, verifyPackList } from './package-check.mjs';
import { checkReleaseDocs } from './release-docs.mjs';

export const FORBIDDEN_TOOL_DIRS = [
  '.impeccable',
  '.openchamber',
  '.claude',
  '.codex',
  '.cursor',
  '.opencode',
];

const forbiddenToolDirSet = new Set(FORBIDDEN_TOOL_DIRS);

const allowedRootDirs = new Set([
  'src',
  'test',
  'scripts',
  'docs',
  'openspec',
  'node_modules',
  'dist',
  'coverage',
  'test-results',
  'playwright-report',
  'blob-report',
  'research-internal',
]);

// Published 0.10.0 tarball size in bytes; overridable with --baseline-bytes.
const DEFAULT_BASELINE_BYTES = 436_975;
const DEFAULT_MAX_GROWTH_RATIO = 1.1;

const packageJsonUrl = new URL('../package.json', import.meta.url);

function normalize(pathname) {
  return pathname.replaceAll('\\', '/');
}

export function findForbiddenToolPaths(paths) {
  const hits = new Set();
  for (const raw of paths) {
    const file = normalize(raw);
    if (file.startsWith('test/fixtures/')) continue;
    if (file.split('/').some((segment) => forbiddenToolDirSet.has(segment))) {
      hits.add(raw);
    }
  }
  return [...hits].sort((a, b) => a.localeCompare(b));
}

export function findRootCollisions(files) {
  const normalized = new Set(files.map((file) => normalize(file)));
  return normalized.has('PRODUCT.md')
    ? [
        'PRODUCT.md duplicates docs/PRODUCT.md (product context lives in docs/PRODUCT.md)',
      ]
    : [];
}

export function findUnexpectedRootDirs(names) {
  const unexpected = new Set();
  for (const name of names) {
    if (name.startsWith('.')) continue;
    if (!allowedRootDirs.has(name)) unexpected.add(name);
  }
  return [...unexpected]
    .sort((a, b) => a.localeCompare(b))
    .map(
      (name) =>
        `unexpected root directory: ${name} (remove it or add it to the allowlist)`,
    );
}

export function checkTarballHousekeeping({
  entries,
  bytes,
  baselineBytes,
  maxGrowthRatio,
}) {
  const packageJson = JSON.parse(readFileSync(packageJsonUrl, 'utf8'));
  // package:check owns missing-file completeness; housekeeping only flags
  // forbidden/unexpected tarball content and size growth.
  const findings = verifyPackList(entries, packageJson).filter(
    (error) => !error.startsWith('missing required path:'),
  );
  const limit = maxGrowthRatio ?? DEFAULT_MAX_GROWTH_RATIO;
  if (baselineBytes > 0 && bytes / baselineBytes > limit) {
    const growthPct = (bytes / baselineBytes - 1) * 100;
    findings.push(
      `tarball size ${bytes} B grew by ${growthPct.toFixed(1)}% over baseline ${baselineBytes} B (limit ${(limit * 100 - 100).toFixed(1)}%)`,
    );
  }
  return findings;
}

export function buildHousekeepingReport(input) {
  const findings = [
    ...findForbiddenToolPaths(input.trackedFiles),
    ...findRootCollisions(input.trackedFiles),
    ...findUnexpectedRootDirs(input.rootDirs),
    ...checkTarballHousekeeping({
      entries: input.tarballEntries,
      bytes: input.tarballBytes,
      baselineBytes: input.baselineTarballBytes,
      ...(input.maxGrowthRatio !== undefined
        ? { maxGrowthRatio: input.maxGrowthRatio }
        : {}),
    }),
  ];
  return {
    ok: findings.length === 0,
    findings,
    summary: `tarball: ${input.tarballEntries.length} entries, ${input.tarballBytes} bytes; tracked files: ${input.trackedFiles.length}`,
  };
}

function parseCliArgs(argv) {
  const options = {
    baselineBytes: DEFAULT_BASELINE_BYTES,
    maxGrowthRatio: DEFAULT_MAX_GROWTH_RATIO,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const flag = argv[i];
    const value = argv[i + 1];
    if (flag === '--baseline-bytes') {
      const parsed = Number(value);
      if (!Number.isInteger(parsed) || parsed < 0) {
        throw new Error(`--baseline-bytes expects a non-negative integer`);
      }
      options.baselineBytes = parsed;
      i += 1;
      continue;
    }
    if (flag === '--max-growth-ratio') {
      const parsed = Number(value);
      if (!Number.isFinite(parsed) || parsed <= 0) {
        throw new Error(`--max-growth-ratio expects a positive number`);
      }
      options.maxGrowthRatio = parsed;
      i += 1;
      continue;
    }
    throw new Error(`unknown argument: ${flag}`);
  }
  return options;
}

function npmPackCommand() {
  if (process.env.npm_execpath) {
    return {
      command: process.execPath,
      args: [process.env.npm_execpath],
    };
  }
  if (process.platform === 'win32') {
    const npmCli = path.resolve(
      path.dirname(process.execPath),
      'node_modules/npm/bin/npm-cli.js',
    );
    if (existsSync(npmCli)) {
      return { command: process.execPath, args: [npmCli] };
    }
    return { command: 'npm.cmd', args: [], shell: true };
  }
  return { command: 'npm', args: [] };
}

const repoRoot = fileURLToPath(new URL('..', import.meta.url));

function readPackedTarball() {
  const invocation = npmPackCommand();
  const result = spawnSync(
    invocation.command,
    [...invocation.args, 'pack', '--dry-run', '--json', '--ignore-scripts'],
    { cwd: repoRoot, encoding: 'utf8', shell: invocation.shell },
  );
  if (result.error !== undefined) throw result.error;
  if (result.status !== 0) {
    throw new Error(`npm pack exited ${result.status}: ${result.stderr}`);
  }
  const packed = JSON.parse(result.stdout);
  const results = Array.isArray(packed) ? packed : Object.values(packed ?? {});
  return {
    entries: packEntries(packed),
    size: results[0]?.size,
  };
}

function main(argv) {
  const options = parseCliArgs(argv);
  const trackedFiles = execFileSync('git', ['ls-files'], {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  })
    .split(/\r?\n/)
    .filter(Boolean);
  const rootDirs = readdirSync(repoRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);
  const { entries, size } = readPackedTarball();
  const preFindings = [];
  if (!existsSync(path.join(repoRoot, 'dist', 'index.js'))) {
    preFindings.push(
      'dist/index.js is missing: run npm run build before release:housekeeping',
    );
  }
  if (typeof size !== 'number' || !Number.isFinite(size)) {
    preFindings.push('could not determine tarball size from npm pack --json');
  }
  const report = buildHousekeepingReport({
    trackedFiles,
    rootDirs,
    tarballEntries: entries,
    tarballBytes: typeof size === 'number' ? size : 0,
    baselineTarballBytes: options.baselineBytes,
    ...(options.maxGrowthRatio !== DEFAULT_MAX_GROWTH_RATIO
      ? { maxGrowthRatio: options.maxGrowthRatio }
      : {}),
  });
  const docsReport = checkReleaseDocs({ root: repoRoot });
  const findings = [...preFindings, ...report.findings, ...docsReport.findings];
  console.log(`release:housekeeping: ${report.summary}`);
  console.log(
    `release docs: ${docsReport.ok ? 'ok' : 'failed'} (${docsReport.summary})`,
  );
  if (findings.length > 0) {
    console.error(`release:housekeeping: ${findings.length} finding(s)`);
    for (const finding of findings) console.error(`  ${finding}`);
    process.exitCode = 1;
    return;
  }
  console.log('release:housekeeping: ok');
}

if (
  process.argv[1] !== undefined &&
  realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))
) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(
      `release:housekeeping: ${error instanceof Error ? error.message : String(error)}`,
    );
    process.exitCode = 1;
  }
}
