import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
} from 'node:fs';
import { isBuiltin } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
const distDir = path.join(repoRoot, 'dist');

const EXPECTED_MANIFEST_SHA256 =
  'aa9bcc0372223f752da68da3720c5c2aa7bccd4ca8c781f4cf17d4cf2227964c';
const EXPECTED_PUBLIC_HASHES = {
  'dist/index.d.ts':
    '1a222efaa19b32559f98f3431dd4faccaaca251e91d3578c057034e7066c6d0d',
  'dist/compat/cucumber-html-reporter.d.ts':
    'cfc766937702a216ea5b566f73b3c5704a804b3ed2ff8f3091220d48bf43c723',
  'dist/compat/cucumber-html-reporter.d.cts':
    'eaf9f492d13e945e54972cedb884b6f757ee8a9edeebb70045afd27f4426f4bd',
} as const;
const EXPECTED_REPORT_SHA256 =
  '085d73cd9ad384bcbd0d580af205584fcb41c5fec5e4e3d26fbf194932d1139d';
const EXPECTED_JS_BUNDLES = [
  'dist/cli.js',
  'dist/compat/cucumber-html-reporter.cjs',
  'dist/compat/cucumber-html-reporter.js',
  'dist/index.js',
];
const EXPECTED_SOURCE_MAPS = [
  'dist/cli.js.map',
  'dist/compat/cucumber-html-reporter.js.map',
  'dist/index.js.map',
];
const FORBIDDEN_PACKAGES = [
  '@cucumber/tag-expressions',
  'esbuild',
  'oxc',
  'rolldown',
  'tsdown',
];

interface BundleBudget {
  preChangeBytes: number;
  ceilingBytes: number;
}

interface ParityFixture {
  baseline: string;
  tarballEntries: string[];
  distEntries: string[];
  declarationCount: number;
  declarationManifest: { algorithm: string; sha256: string };
  declarationHashes: Record<string, string>;
  publicDeclarationHashes: Record<string, string>;
  bundles: Record<string, BundleBudget>;
  sourceMaps: string[];
  shebang: { path: string; line: string };
  report: { fixture: string; title: string; sha256: string };
}

interface PackageJson {
  name?: string;
  version?: string;
  type?: string;
  bin?: Record<string, string>;
  exports?: Record<string, unknown>;
  types?: string;
  files?: string[];
  engines?: Record<string, string>;
  publishConfig?: Record<string, unknown>;
  dependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
  peerDependenciesMeta?: Record<string, { optional?: boolean }>;
  optionalDependencies?: Record<string, string>;
}

const fixture = JSON.parse(
  readFileSync(
    path.join(repoRoot, 'test', 'fixtures', 'build', 'parity.json'),
    'utf8',
  ),
) as ParityFixture;
const packageJson = JSON.parse(read('package.json')) as PackageJson;
const ALLOWED_RUNTIME = [
  ...new Set([
    ...Object.keys(packageJson.dependencies ?? {}),
    ...Object.entries(packageJson.peerDependenciesMeta ?? {})
      .filter(([, meta]) => meta.optional === true)
      .map(([name]) => name),
  ]),
].sort();

function read(relativePath: string): string {
  return readFileSync(path.join(repoRoot, relativePath), 'utf8');
}

function sha256(value: string | Uint8Array): string {
  return createHash('sha256').update(value).digest('hex');
}

function toPosix(value: string): string {
  return value.replaceAll('\\', '/');
}

function isDeclaration(file: string): boolean {
  return file.endsWith('.d.ts') || file.endsWith('.d.cts');
}

function listFiles(directory: string, prefix: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const relative = `${prefix}/${entry.name}`;
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...listFiles(full, relative));
    } else {
      files.push(relative);
    }
  }
  return files.sort();
}

function skipWithoutDist(context: { skip: (note?: string) => void }): boolean {
  if (existsSync(distDir)) return false;
  context.skip('dist/ is not built; run npm run build');
  return true;
}

function extractImportSpecifiers(source: string): string[] {
  const pattern =
    /\b(?:from\s*|import\s*\(\s*|require\s*\(\s*|import\s+)["']([^"']+)["']/g;
  const specifiers = new Set<string>();
  for (const match of source.matchAll(pattern)) {
    if (match[1] !== undefined) specifiers.add(match[1]);
  }
  return [...specifiers].sort();
}

function resolveMapSource(mapFile: string, source: string): string | null {
  const mapDirectory = path.dirname(path.join(repoRoot, mapFile));
  for (const candidate of [
    path.resolve(mapDirectory, source),
    path.resolve(repoRoot, source),
  ]) {
    if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
  }
  return null;
}

function runBuiltCli(args: string[]): {
  status: number | null;
  stdout: string;
  stderr: string;
  error: Error | undefined;
} {
  const result = spawnSync(process.execPath, ['dist/cli.js', ...args], {
    cwd: repoRoot,
    encoding: 'utf8',
    timeout: 25_000,
  });
  return {
    status: result.status,
    stdout: result.stdout ?? '',
    stderr: result.stderr ?? '',
    error: result.error,
  };
}

describe('build parity fixture', () => {
  it('pins the approved pre-change baseline without local paths', () => {
    expect(fixture.baseline).toContain('4248020');
    expect(fixture.distEntries).toHaveLength(81);
    expect(fixture.distEntries).toEqual([...fixture.distEntries].sort());
    expect(new Set(fixture.distEntries).size).toBe(81);
    expect(fixture.tarballEntries).toHaveLength(100);
    expect(fixture.tarballEntries).toEqual([...fixture.tarballEntries].sort());
    expect(new Set(fixture.tarballEntries).size).toBe(100);
    expect(
      fixture.tarballEntries.filter((file) => file.startsWith('dist/')),
    ).toEqual(fixture.distEntries);
    expect(
      fixture.tarballEntries.filter((file) => !file.startsWith('dist/')),
    ).toHaveLength(19);

    expect(fixture.declarationCount).toBe(74);
    expect(Object.keys(fixture.declarationHashes)).toHaveLength(74);
    expect(fixture.distEntries.filter((file) => !isDeclaration(file))).toEqual(
      [...EXPECTED_JS_BUNDLES, ...EXPECTED_SOURCE_MAPS].sort((left, right) =>
        left < right ? -1 : 1,
      ),
    );
    expect(fixture.declarationManifest.sha256).toBe(EXPECTED_MANIFEST_SHA256);
    expect(fixture.declarationManifest.algorithm).toMatch(/POSIX/);
    expect(fixture.publicDeclarationHashes).toEqual(EXPECTED_PUBLIC_HASHES);
    expect(Object.keys(fixture.bundles).sort()).toEqual(EXPECTED_JS_BUNDLES);
    // 2026-12-22 user-approved S14/S24/S25 budget decision (superseding the
    // S21 readable-scanner decision): the S14 slowest-panel candidate measured
    // 484868 B for dist/cli.js and 413617 B for dist/index.js over the old
    // 481500/411000 B ceilings; the ceilings were raised to 487500 B and
    // 416800 B with preChangeBytes kept at the 0.8.0 values. Under the
    // recorded 2026-12-22 lead budget decision (fresh public-safe market
    // comparison: no peer with an equal or superset feature list; qualified
    // smallest feature-rich single-file report on the tested fixtures; bundle
    // ceiling is an engineering budget), S16 measured 488794 B cli and
    // 416770 B index after reuse/compaction and raised only dist/cli.js
    // stepwise to 489500 B (headroom 706 B), keeping dist/index.js at 416800 B
    // (headroom 30 B). S17 measured 489830 B cli / 416996 B index before
    // compaction and 489813 B / 416979 B after, so under the same recorded
    // 2026-12-22 lead budget decision both ceilings were raised stepwise to
    // 490500 B cli and 417500 B index. The S17 review fixer updated the
    // renderPdf JSDoc (+10 B in the preserved comment) to 489823 B cli
    // (headroom 677 B) and 416989 B index (headroom 511 B). S18 measured
    // 491908 B cli / 418095 B index before compaction and 491892 B / 418079 B
    // after reuse and compaction, so under the same recorded 2026-12-22 lead
    // budget decision both ceilings were raised stepwise to 493000 B cli
    // (headroom 1108 B) and 419000 B index (headroom 921 B). S26 (UI audit
    // bug-fix pass) implementation measured 492539 B cli (headroom 461 B) and
    // 418726 B index (headroom 274 B) after reuse/compaction; the review fixer
    // final measured sizes are 492611 B cli (headroom 389 B) and 418798 B index
    // (headroom 202 B), within those ceilings (no ceiling change needed); the
    // post-S26 CI fix (issue #38) added shared .triageCounts wrapping (+23 B
    // REPORT_CSS), measuring 492634 B cli (headroom 366 B) and 418821 B index
    // (headroom 179 B), still within the same ceilings; compat stayed
    // 18,696/300 B and S20 re-baselines
    // final 0.9.0 sizes. Compat bundles stay at 18715/306 B and any future
    // entries keep the +2% rule. S20 re-baselines
    // final sizes.
    const approvedCeilings: Record<string, number> = {
      'dist/cli.js': 493000,
      'dist/index.js': 419000,
    };
    for (const [file, budget] of Object.entries(fixture.bundles)) {
      const ceilingBytes =
        approvedCeilings[file] ?? Math.floor(budget.preChangeBytes * 1.02);
      expect(budget.ceilingBytes, file).toBe(ceilingBytes);
    }
    expect(fixture.sourceMaps).toEqual(EXPECTED_SOURCE_MAPS);
    expect(fixture.shebang).toEqual({
      path: 'dist/cli.js',
      line: '#!/usr/bin/env node',
    });
    expect(fixture.report).toEqual({
      fixture: 'test/fixtures/legacy/happy.json',
      title: 'Characterization',
      sha256: EXPECTED_REPORT_SHA256,
    });
    expect(JSON.stringify(fixture)).not.toMatch(/[A-Za-z]:\\\\Users/);
  });
});

describe('built dist parity', () => {
  it('emits the exact 81-file dist set with no chunks', (context) => {
    if (skipWithoutDist(context)) return;
    const files = listFiles(distDir, 'dist');

    expect(files).toHaveLength(81);
    expect(files).toEqual(fixture.distEntries);
    expect(new Set(files).size).toBe(81);

    const declarations = files.filter((file) => isDeclaration(file));
    expect(declarations).toHaveLength(74);
    expect(declarations.filter((file) => file.endsWith('.d.ts'))).toHaveLength(
      73,
    );
    expect(declarations.filter((file) => file.endsWith('.d.cts'))).toEqual([
      'dist/compat/cucumber-html-reporter.d.cts',
    ]);

    const javascript = files.filter(
      (file) =>
        file.endsWith('.js') || file.endsWith('.cjs') || file.endsWith('.mjs'),
    );
    expect(javascript).toEqual(EXPECTED_JS_BUNDLES);
    expect(
      files.filter(
        (file) => file.endsWith('.map') && !file.endsWith('.js.map'),
      ),
    ).toEqual([]);
    expect(files.filter((file) => file.endsWith('.d.ts.map'))).toEqual([]);
    expect(files.filter((file) => file.endsWith('.cjs.map'))).toEqual([]);
    expect(files).toEqual(
      expect.arrayContaining([
        'dist/index.js',
        'dist/cli.js',
        'dist/compat/cucumber-html-reporter.js',
        'dist/compat/cucumber-html-reporter.cjs',
        'dist/index.d.ts',
        'dist/compat/cucumber-html-reporter.d.ts',
        'dist/compat/cucumber-html-reporter.d.cts',
      ]),
    );
  });

  it('keeps all 74 declarations byte-identical and pins the manifest hash', (context) => {
    if (skipWithoutDist(context)) return;
    const declarations = fixture.distEntries.filter((file) =>
      isDeclaration(file),
    );
    expect(declarations).toHaveLength(74);

    const lines: string[] = [];
    const computed: Record<string, string> = {};
    for (const file of declarations) {
      const digest = sha256(readFileSync(path.join(repoRoot, file)));
      computed[file] = digest;
      expect(digest, file).toBe(fixture.declarationHashes[file]);
      const relative = file.slice('dist/'.length);
      expect(relative).not.toContain('\\');
      expect(relative.startsWith('./')).toBe(false);
      lines.push(`${relative} ${digest}`);
    }
    expect(Object.keys(computed).sort()).toEqual(declarations);

    lines.sort();
    const manifestInput = lines.join('\n');
    expect(manifestInput.endsWith('\n')).toBe(false);
    expect(sha256(manifestInput)).toBe(EXPECTED_MANIFEST_SHA256);

    for (const [file, expected] of Object.entries(EXPECTED_PUBLIC_HASHES)) {
      expect(sha256(readFileSync(path.join(repoRoot, file))), file).toBe(
        expected,
      );
      expect(fixture.publicDeclarationHashes[file], file).toBe(expected);
    }
  });

  it('keeps the three ESM source maps valid and emits no CJS map', (context) => {
    if (skipWithoutDist(context)) return;
    const distMaps = listFiles(distDir, 'dist').filter((file) =>
      file.endsWith('.map'),
    );
    expect(distMaps).toEqual(EXPECTED_SOURCE_MAPS);

    for (const mapFile of EXPECTED_SOURCE_MAPS) {
      const bundleFile = mapFile.slice(0, -'.map'.length);
      const raw = read(mapFile);
      const parsed = JSON.parse(raw) as {
        version?: unknown;
        file?: unknown;
        sources?: unknown;
        sourcesContent?: unknown;
        mappings?: unknown;
      };

      expect(parsed.version, mapFile).toBe(3);
      expect(typeof parsed.file, mapFile).toBe('string');
      const mapFileField = parsed.file as string;
      expect(
        path.posix.basename(toPosix(mapFileField)),
        `${mapFile} file field`,
      ).toBe(path.posix.basename(bundleFile));

      expect(Array.isArray(parsed.sources), mapFile).toBe(true);
      const sources = parsed.sources as unknown[];
      expect(sources.length, mapFile).toBeGreaterThan(0);
      expect(Array.isArray(parsed.sourcesContent), mapFile).toBe(true);
      const contents = parsed.sourcesContent as unknown[];
      expect(contents, mapFile).toHaveLength(sources.length);

      for (let index = 0; index < sources.length; index += 1) {
        const source = sources[index];
        expect(typeof source, mapFile).toBe('string');
        const sourcePath = source as string;
        expect(
          sourcePath.startsWith('/') || /^[A-Za-z]:[\\/]/.test(sourcePath),
          `${mapFile} source ${sourcePath}`,
        ).toBe(false);
        const resolved = resolveMapSource(mapFile, sourcePath);
        expect(resolved, `${mapFile} source ${sourcePath}`).not.toBeNull();
        const relative = toPosix(path.relative(repoRoot, resolved ?? repoRoot));
        expect(relative.startsWith('src/'), `${mapFile} ${sourcePath}`).toBe(
          true,
        );
        expect(existsSync(resolved ?? ''), `${mapFile} ${sourcePath}`).toBe(
          true,
        );

        const content = contents[index];
        expect(typeof content, `${mapFile} content ${sourcePath}`).toBe(
          'string',
        );
        expect(content, `${mapFile} content ${sourcePath}`).toBe(
          readFileSync(resolved ?? '', 'utf8'),
        );
      }

      expect(typeof parsed.mappings, mapFile).toBe('string');
      expect((parsed.mappings as string).length, mapFile).toBeGreaterThan(0);
      expect(raw.startsWith('#!'), mapFile).toBe(false);

      const bundleSource = read(bundleFile);
      const lines = bundleSource.trimEnd().split(/\r?\n/);
      expect(lines[lines.length - 1], `${bundleFile} sourceMappingURL`).toBe(
        `//# sourceMappingURL=${path.posix.basename(mapFile)}`,
      );
    }

    const cjs = read('dist/compat/cucumber-html-reporter.cjs');
    expect(cjs).not.toContain('sourceMappingURL');
  });

  it('starts only the CLI bundle with exactly one shebang line', (context) => {
    if (skipWithoutDist(context)) return;
    const cli = read('dist/cli.js');
    const lines = cli.split(/\r?\n/);
    expect(lines[0]).toBe(fixture.shebang.line);
    expect(lines.filter((line) => line.startsWith('#!'))).toEqual([
      '#!/usr/bin/env node',
    ]);
    expect((cli.match(/^#!/gm) ?? []).length).toBe(1);

    for (const file of [
      'dist/index.js',
      'dist/compat/cucumber-html-reporter.js',
      'dist/compat/cucumber-html-reporter.cjs',
      ...fixture.sourceMaps,
    ]) {
      const text = read(file);
      expect(text.startsWith('#!'), file).toBe(false);
      expect(
        text.split(/\r?\n/).some((line) => line.startsWith('#!')),
        file,
      ).toBe(false);
    }
  });

  it('imports only allowed externals and preserves compatibility boundaries', (context) => {
    if (skipWithoutDist(context)) return;
    const specifiersByBundle = new Map<string, string[]>();
    for (const file of EXPECTED_JS_BUNDLES) {
      const source = read(file);
      const specifiers = extractImportSpecifiers(source);
      specifiersByBundle.set(file, specifiers);

      for (const specifier of specifiers) {
        for (const forbidden of FORBIDDEN_PACKAGES) {
          expect(specifier, `${file} imports ${forbidden}`).not.toContain(
            forbidden,
          );
        }
        expect(specifier, `${file} imports a source path`).not.toMatch(
          /(?:^|[\\/])src[\\/]/,
        );
        expect(
          path.posix.isAbsolute(specifier) || path.win32.isAbsolute(specifier),
          `${file} imports absolute path ${specifier}`,
        ).toBe(false);
        if (specifier.startsWith('.') || isBuiltin(specifier)) continue;
        expect(
          ALLOWED_RUNTIME,
          `${file} has unexpected bare import ${specifier}`,
        ).toContain(specifier);
      }
    }

    const bundleSpecs = (file: string): string[] =>
      specifiersByBundle.get(file) ?? [];

    for (const file of ['dist/index.js', 'dist/cli.js']) {
      for (const dependency of ALLOWED_RUNTIME) {
        expect(
          bundleSpecs(file),
          `${file} keeps ${dependency} external`,
        ).toContain(dependency);
      }
      expect(
        bundleSpecs(file).filter((specifier) => specifier.startsWith('.')),
        file,
      ).toEqual([]);
      const source = read(file);
      expect(source, `${file} loads playwright-core dynamically`).toMatch(
        /\bimport\s*\(\s*["']playwright-core["']\s*\)/,
      );
      expect(
        source,
        `${file} has no static playwright-core import`,
      ).not.toMatch(/\bfrom\s*["']playwright-core["']/);
    }

    const compatEsm = read('dist/compat/cucumber-html-reporter.js');
    expect(extractImportSpecifiers(compatEsm)).toContain('@cucumber/messages');
    expect(
      extractImportSpecifiers(compatEsm).filter((specifier) =>
        specifier.startsWith('.'),
      ),
    ).toEqual(['../index.js']);
    expect(compatEsm).toMatch(/\bfrom\s*["']\.\.\/index\.js["']/);

    const compatCjs = read('dist/compat/cucumber-html-reporter.cjs');
    expect(
      extractImportSpecifiers(compatCjs).filter((specifier) =>
        specifier.startsWith('.'),
      ),
    ).toEqual(['./cucumber-html-reporter.js']);
    expect(compatCjs).toMatch(
      /\bimport\s*\(\s*["']\.\/cucumber-html-reporter\.js["']\s*\)/,
    );
    expect(compatCjs).not.toMatch(
      /\brequire\s*\(\s*["']\.\/cucumber-html-reporter\.js["']\s*\)/,
    );
    expect(compatCjs).toContain('module.exports');
    expect(compatCjs).not.toMatch(/\b(?:export\s+default|exports\.default)\b/);
  });

  it('keeps every JavaScript bundle within its pre-change size ceiling', (context) => {
    if (skipWithoutDist(context)) return;
    for (const [file, budget] of Object.entries(fixture.bundles)) {
      const size = statSync(path.join(repoRoot, file)).size;
      expect(size, file).toBeGreaterThan(0);
      expect(
        size,
        `${file} is ${size} B, ceiling is ${budget.ceilingBytes} B`,
      ).toBeLessThanOrEqual(budget.ceilingBytes);
    }
  });

  it('keeps bundles unminified and free of legal-marker comments', (context) => {
    if (skipWithoutDist(context)) return;
    for (const file of EXPECTED_JS_BUNDLES) {
      const source = read(file);
      for (const marker of ['@license', '@preserve', '//!', '/*!']) {
        expect(
          source.includes(marker),
          `${file} carries legal marker ${marker}`,
        ).toBe(false);
      }
      expect(
        source.split(/\r?\n/).length,
        `${file} line count`,
      ).toBeGreaterThan(5);
    }
  });

  it('renders the pinned report bytes from the built CLI', (context) => {
    if (skipWithoutDist(context)) return;
    const temp = mkdtempSync(path.join(os.tmpdir(), 'tolkira-parity-'));
    try {
      const output = path.join(temp, 'report.html');
      const result = runBuiltCli([
        fixture.report.fixture,
        '--title',
        fixture.report.title,
        '--out',
        output,
      ]);

      expect(result.error).toBeUndefined();
      expect(result.status, result.stderr).toBe(0);
      expect(existsSync(output)).toBe(true);
      expect(sha256(readFileSync(output))).toBe(EXPECTED_REPORT_SHA256);
    } finally {
      rmSync(temp, { recursive: true, force: true });
    }
  }, 30_000);

  it('prints help and the package version from the built CLI', (context) => {
    if (skipWithoutDist(context)) return;
    const pkg = JSON.parse(read('package.json')) as PackageJson;
    const help = runBuiltCli(['--help']);
    expect(help.error).toBeUndefined();
    expect(help.status, help.stderr).toBe(0);
    expect(help.stdout).toContain('Usage: tolkira');

    const version = runBuiltCli(['--version']);
    expect(version.error).toBeUndefined();
    expect(version.status, version.stderr).toBe(0);
    expect(version.stdout.trim()).toBe(pkg.version);
  }, 30_000);
});

describe('published metadata invariants', () => {
  it('keeps name, version, bin, exports, types, files, engines and dependencies unchanged', () => {
    const pkg = JSON.parse(read('package.json')) as PackageJson;

    expect(pkg.name).toBe('tolkira');
    expect(pkg.version).toBe('0.8.0');
    expect(pkg.type).toBe('module');
    expect(pkg.bin).toEqual({ tolkira: './dist/cli.js' });
    expect(pkg.types).toBe('./dist/index.d.ts');
    expect(pkg.exports).toEqual({
      '.': {
        types: './dist/index.d.ts',
        import: './dist/index.js',
      },
      './compat/cucumber-html-reporter': {
        import: {
          types: './dist/compat/cucumber-html-reporter.d.ts',
          default: './dist/compat/cucumber-html-reporter.js',
        },
        require: {
          types: './dist/compat/cucumber-html-reporter.d.cts',
          default: './dist/compat/cucumber-html-reporter.cjs',
        },
      },
      './package.json': './package.json',
    });
    expect(pkg.files).toEqual([
      'dist',
      'README.md',
      'llms.txt',
      'DESIGN.md',
      'LICENSE',
      'THIRD-PARTY-NOTICES.md',
      'SECURITY.md',
      'docs/README.md',
      'docs/AGENT-INTERFACE.md',
      'docs/AGENT-SNIPPET.md',
      'docs/CI.md',
      'docs/COMPATIBILITY.md',
      'docs/CUCUMBER-COMPATIBILITY.md',
      'docs/EMAIL.md',
      'docs/I18N.md',
      'docs/JUNIT-XML.md',
      'docs/LIMITATIONS.md',
      'docs/PDF.md',
      'GLOSSARY.md',
    ]);
    expect(pkg.engines).toEqual({ node: '>=22' });
    expect(pkg.publishConfig).toEqual({ access: 'public', provenance: true });
    expect(pkg.dependencies).toEqual({
      '@cucumber/messages': '^35.0.0',
      'fast-xml-parser': '^5.12.1',
      'markdown-it': '^15.2.0',
    });
    expect(pkg.peerDependencies).toEqual({ 'playwright-core': '^1.65.0' });
    expect(pkg.peerDependenciesMeta).toEqual({
      'playwright-core': { optional: true },
    });
    expect(pkg.optionalDependencies).toBeUndefined();
  });
});
