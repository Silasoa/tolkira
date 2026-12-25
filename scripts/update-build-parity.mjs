#!/usr/bin/env node
// Re-baselines test/fixtures/build/parity.json from the current `dist/` build.
// Run only with lead approval for an intentional baseline change (next
// release/version bump or an approved build-contract change); update the pinned
// expectations in test/tooling/build-parity.test.ts and the change gate record
// in the same commit. If the parity contract is replaced, retire the fixture
// and its tests together.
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

// 0.9.0 release re-baseline (S20-B, 2026-12-23): baselines are the measured
// 0.9.0 bundle sizes and every ceiling is the standard +2% rule
// floor(preChangeBytes * 1.02). The earlier 0.8.0 pins and temporary S7–S26
// budget overrides are recorded historically in docs/BACKLOG.md (B-088/B-072)
// and openspec/changes/archive/2026-12-24-ci-gate-agent-model/design.md.
const bundles = {};
for (const file of distEntries) {
  if (!file.endsWith('.js') && !file.endsWith('.cjs')) continue;
  const measuredBytes = statSync(path.join(repoRoot, file)).size;
  bundles[file] = {
    preChangeBytes: measuredBytes,
    ceilingBytes: Math.floor(measuredBytes * 1.02),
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

const listedFiles = (pkg.files ?? []).filter(
  (entry) => entry !== 'dist' && !/[*?[\]{}!]/.test(entry),
);
for (const entry of listedFiles) {
  const stat = statSync(path.join(repoRoot, entry));
  if (!stat.isFile()) {
    fail(`package.json files entry is not a file: ${entry}`);
  }
}

function npmInvocation(npmArgs) {
  const npmExecPath = process.env.npm_execpath;
  if (npmExecPath !== undefined && npmExecPath.length > 0) {
    return { command: process.execPath, args: [npmExecPath, ...npmArgs] };
  }
  if (process.platform === 'win32') {
    fail('run this script through npm: npm run parity:update');
  }
  return { command: 'npm', args: npmArgs };
}

function packedTarballEntries() {
  const packDir = mkdtempSync(path.join(os.tmpdir(), 'tolkira-parity-pack-'));
  try {
    const invocation = npmInvocation([
      'pack',
      '--dry-run',
      '--json',
      '--ignore-scripts',
      '--pack-destination',
      packDir,
    ]);
    const result = spawnSync(invocation.command, invocation.args, {
      cwd: repoRoot,
      encoding: 'utf8',
      timeout: 60_000,
    });
    if (result.error !== undefined) {
      fail(`npm pack failed: ${result.error.message}`);
    }
    if (result.status !== 0) {
      fail(
        `npm pack exited ${String(result.status)}: ${String(result.stderr)}`,
      );
    }
    let packed;
    try {
      packed = JSON.parse(result.stdout);
    } catch {
      fail(`npm pack returned invalid JSON: ${String(result.stdout)}`);
    }
    const results = Array.isArray(packed)
      ? packed
      : Object.values(packed ?? {});
    if (results.length !== 1) {
      fail(`npm pack returned ${String(results.length)} results, expected one`);
    }
    const files = Array.isArray(results[0]?.files) ? results[0].files : [];
    const entries = files.map((file) =>
      String(file.path).replace(/^package\//, ''),
    );
    const unique = Array.from(new Set(entries)).sort(compareStrings);
    if (!unique.includes('package.json')) {
      fail('npm pack output is missing package.json');
    }
    return unique;
  } finally {
    rmSync(packDir, { recursive: true, force: true });
  }
}

const tarballEntries = packedTarballEntries();
const expectedTarballCount =
  listedFiles.length +
  1 +
  distEntries.filter((file) => !file.endsWith('.map')).length;
if (tarballEntries.length !== expectedTarballCount) {
  fail(
    `npm pack returned ${tarballEntries.length} entries, expected ${expectedTarballCount}`,
  );
}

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
