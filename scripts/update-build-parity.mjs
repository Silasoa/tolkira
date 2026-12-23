#!/usr/bin/env node
// Re-baselines test/fixtures/build/parity.json from the current `dist/` build.
// Run only with lead approval for an intentional baseline change (next
// release/version bump or an approved build-contract change); update the pinned
// expectations in test/build-parity.test.ts and the change gate record in the
// same commit. If the parity contract is replaced, retire the fixture and its
// tests together.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
const distDir = path.join(repoRoot, 'dist');
const fixturePath = path.join(
  repoRoot,
  'test',
  'fixtures',
  'build',
  'parity.json',
);

function fail(message) {
  throw new Error(`update-build-parity: ${message}`);
}

const compareStrings = (left, right) =>
  left < right ? -1 : left > right ? 1 : 0;

function sha256(value) {
  return createHash('sha256').update(value).digest('hex');
}

function isDeclaration(file) {
  return file.endsWith('.d.ts') || file.endsWith('.d.cts');
}

function listFiles(directory, prefix) {
  const files = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const relative = `${prefix}/${entry.name}`;
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...listFiles(full, relative));
    } else {
      files.push(relative);
    }
  }
  return files.sort(compareStrings);
}

const args = process.argv.slice(2);
const baselineArg = args.find((arg) => arg.startsWith('--baseline='));
for (const arg of args) {
  if (!arg.startsWith('--baseline=')) fail(`unknown argument: ${arg}`);
}

if (!existsSync(distDir)) {
  fail('dist/ is missing; run npm run build before parity:update');
}

const pkg = JSON.parse(
  readFileSync(path.join(repoRoot, 'package.json'), 'utf8'),
);
const distEntries = listFiles(distDir, 'dist');
const declarations = distEntries.filter((file) => isDeclaration(file));
if (declarations.length === 0) fail('no declarations found in dist/');

const declarationHashes = {};
const manifestLines = [];
for (const file of declarations) {
  const digest = sha256(readFileSync(path.join(repoRoot, file)));
  declarationHashes[file] = digest;
  manifestLines.push(`${file.slice('dist/'.length)} ${digest}`);
}
manifestLines.sort(compareStrings);

const compatExports = pkg.exports?.['./compat/cucumber-html-reporter'];
const publicPaths = [
  pkg.types,
  compatExports?.import?.types,
  compatExports?.require?.types,
];
const publicDeclarationHashes = {};
for (const publicPath of publicPaths) {
  if (typeof publicPath !== 'string') {
    fail('package.json types/exports do not name all public declarations');
  }
  const relative = publicPath.replace(/^\.\//, '');
  publicDeclarationHashes[relative] = sha256(
    readFileSync(path.join(repoRoot, relative)),
  );
}

// The 0.8.0 pre-change baselines (commit 4248020) stay pinned. The
// 2026-12-22 user-approved S14/S24/S25 ceilings were 487500 B for dist/cli.js
// and 416800 B for dist/index.js; under the recorded 2026-12-22 lead budget
// decision (fresh public-safe market comparison: no peer with an equal or
// superset feature list; qualified smallest feature-rich single-file report
// on the tested fixtures; the bundle ceiling is an engineering budget), S16
// measured 488794 B cli / 416770 B index after reuse/compaction and raised
// only dist/cli.js stepwise to 489500 B (headroom 706 B), keeping
// dist/index.js at 416800 B (headroom 30 B). S17 measured 489830 B cli /
// 416996 B index before compaction and 489813 B / 416979 B after, so under the
// same recorded 2026-12-22 lead budget decision both ceilings were raised
// stepwise to 490500 B cli (headroom 687 B) and 417500 B index (headroom
// 521 B). The S17 review fixer updated the renderPdf JSDoc (+10 B in the
// preserved comment), giving 489823 B cli (headroom 677 B) and 416989 B index
// (headroom 511 B). S18 (PDF header/page numbers) measured 491908 B cli /
// 418095 B index before compaction and 491892 B / 418079 B after reuse and
// compaction, so under the same recorded 2026-12-22 lead budget decision both
// ceilings were raised stepwise to 493000 B cli (headroom 1108 B) and 419000 B
// index (headroom 921 B). S26 (UI audit bug-fix pass) implementation measured
// 492539 B cli (headroom 461 B) and 418726 B index (headroom 274 B) after
// reuse/compaction, within those ceilings (no ceiling change needed); the S26
// review fix (2026-12-23) measured 492611 B cli (headroom 389 B) and 418798 B
// index (headroom 202 B), still within the same ceilings; the post-S26 CI fix
// (issue #38, 2026-12-23) added shared .triageCounts wrapping (+23 B
// REPORT_CSS) and measured 492634 B cli (headroom 366 B) and 418821 B index
// (headroom 179 B), still within the same ceilings; compat stayed
// 18,696/300 B. Post-S26 CSS hardening (issue #38, 2026-12-23) added 95 B to
// shared REPORT_CSS (46,074 B: .triage h2/.triageLead wrapping, shrinkable
// .triageStatus and .triageScenarios a column), measuring 492729 B cli
// (headroom 271 B) and 418916 B index (headroom 84 B), still within the same
// ceilings; compat stayed 18,696/300 B. The client cap was raised stepwise from 17,000 B to 17,500 B
// for that review fix (measured 16,999 B, 501 B headroom) under the recorded
// 2026-12-22 user-autonomy budget decision and fresh public-safe market
// comparison (no equal/superset peer; qualified smallest feature-rich
// single-file offline report on tested fixtures). Compat stays at +2%
// (18715/306 B) and S20 re-baselines final 0.9.0 sizes.
const pinnedPreChangeBytes = {
  'dist/cli.js': 423054,
  'dist/index.js': 370611,
  'dist/compat/cucumber-html-reporter.js': 18349,
  'dist/compat/cucumber-html-reporter.cjs': 300,
};
const approvedCeilingBytes = {
  'dist/cli.js': 493000,
  'dist/index.js': 419000,
};
const bundles = {};
for (const file of distEntries) {
  if (!file.endsWith('.js') && !file.endsWith('.cjs')) continue;
  const measuredBytes = statSync(path.join(repoRoot, file)).size;
  const preChangeBytes = pinnedPreChangeBytes[file] ?? measuredBytes;
  bundles[file] = {
    preChangeBytes,
    ceilingBytes:
      approvedCeilingBytes[file] ?? Math.floor(preChangeBytes * 1.02),
  };
}
if (Object.keys(bundles).length === 0)
  fail('no JavaScript bundles found in dist/');

const sourceMaps = distEntries.filter((file) => file.endsWith('.js.map'));

const cliPath = path.join(repoRoot, 'dist', 'cli.js');
if (!existsSync(cliPath)) fail('dist/cli.js is missing');
const shebangLine = readFileSync(cliPath, 'utf8').split(/\r?\n/)[0] ?? '';
if (shebangLine !== '#!/usr/bin/env node') {
  fail(`unexpected dist/cli.js first line: ${JSON.stringify(shebangLine)}`);
}

const tempDir = mkdtempSync(path.join(os.tmpdir(), 'tolkira-parity-update-'));
let reportSha256;
try {
  const output = path.join(tempDir, 'report.html');
  const result = spawnSync(
    process.execPath,
    [
      'dist/cli.js',
      'test/fixtures/legacy/happy.json',
      '--title',
      'Characterization',
      '--out',
      output,
    ],
    { cwd: repoRoot, encoding: 'utf8', timeout: 30_000 },
  );
  if (result.status !== 0 || !existsSync(output)) {
    fail(
      `built CLI report failed (${String(result.status)}): ${result.stderr}`,
    );
  }
  reportSha256 = sha256(readFileSync(output));
} finally {
  rmSync(tempDir, { recursive: true, force: true });
}

const listedFiles = (pkg.files ?? []).filter((entry) => entry !== 'dist');
for (const entry of listedFiles) {
  const stat = statSync(path.join(repoRoot, entry));
  if (!stat.isFile()) {
    fail(`package.json files entry is not a file: ${entry}`);
  }
}
const tarballEntries = ['package.json', ...listedFiles, ...distEntries].sort(
  compareStrings,
);

const fixture = {
  baseline:
    baselineArg?.slice('--baseline='.length) ||
    `regenerated from the current build; version literal ${String(pkg.version)}`,
  tarballEntries,
  distEntries,
  declarationCount: declarations.length,
  declarationManifest: {
    algorithm:
      'POSIX-normalized dist-relative paths, sorted "<path> <sha256>" lines joined by newline, no trailing newline, UTF-8 SHA-256',
    sha256: sha256(manifestLines.join('\n')),
  },
  declarationHashes,
  publicDeclarationHashes,
  bundles,
  sourceMaps,
  shebang: { path: 'dist/cli.js', line: '#!/usr/bin/env node' },
  report: {
    fixture: 'test/fixtures/legacy/happy.json',
    title: 'Characterization',
    sha256: reportSha256,
  },
};

writeFileSync(fixturePath, `${JSON.stringify(fixture, null, 2)}\n`, 'utf8');
console.log(
  `parity fixture updated: ${declarations.length} declarations, ${distEntries.length} dist entries, ${tarballEntries.length} tarball entries`,
);
