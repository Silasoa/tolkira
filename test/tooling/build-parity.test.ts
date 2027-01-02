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

const repoRoot = fileURLToPath(new URL('../..', import.meta.url));
const distDir = path.join(repoRoot, 'dist');

const EXPECTED_MANIFEST_SHA256 =
  '49016604ba7fdfa438a013b93113b16d9ad58c910f2b1b36fcfa94382e6fe684';
const EXPECTED_PUBLIC_HASHES = {
  'dist/index.d.ts':
    '1a222efaa19b32559f98f3431dd4faccaaca251e91d3578c057034e7066c6d0d',
  'dist/compat/cucumber-html-reporter.d.ts':
    'cfc766937702a216ea5b566f73b3c5704a804b3ed2ff8f3091220d48bf43c723',
  'dist/compat/cucumber-html-reporter.d.cts':
    'eaf9f492d13e945e54972cedb884b6f757ee8a9edeebb70045afd27f4426f4bd',
} as const;
const EXPECTED_REPORT_SHA256 =
  'eba3e40494b60c50c1ff557daa2191e91156ba9d7ebe24810582d946563b79a3';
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
    expect(fixture.baseline).toContain('feature-layout-planner');
    expect(fixture.baseline).toContain('message-format-leaf');
    expect(fixture.baseline).toContain('2b57000');
    expect(fixture.baseline).toContain('0.9.0');
    expect(fixture.distEntries).toHaveLength(92);
    expect(fixture.distEntries).toEqual([...fixture.distEntries].sort());
    expect(new Set(fixture.distEntries).size).toBe(92);
    expect(fixture.tarballEntries).toHaveLength(108);
    expect(fixture.tarballEntries).toEqual([...fixture.tarballEntries].sort());
    expect(new Set(fixture.tarballEntries).size).toBe(108);
    expect(
      fixture.tarballEntries.filter((file) => file.startsWith('dist/')),
    ).toEqual(fixture.distEntries.filter((file) => !file.endsWith('.map')));
    expect(
      fixture.distEntries.filter((file) => !file.endsWith('.map')),
    ).toHaveLength(89);
    expect(
      fixture.tarballEntries.filter((file) => !file.startsWith('dist/')),
    ).toHaveLength(19);

    expect(fixture.declarationCount).toBe(85);
    expect(Object.keys(fixture.declarationHashes)).toHaveLength(85);
    expect(fixture.distEntries.filter((file) => !isDeclaration(file))).toEqual(
      [...EXPECTED_JS_BUNDLES, ...EXPECTED_SOURCE_MAPS].sort((left, right) =>
        left < right ? -1 : 1,
      ),
    );
    expect(fixture.declarationManifest.sha256).toBe(EXPECTED_MANIFEST_SHA256);
    expect(fixture.declarationManifest.algorithm).toMatch(/POSIX/);
    expect(fixture.publicDeclarationHashes).toEqual(EXPECTED_PUBLIC_HASHES);
    expect(Object.keys(fixture.bundles).sort()).toEqual(EXPECTED_JS_BUNDLES);
    // 0.11.0 re-baselines (PDF custom paper, literal footer text, OS sandbox,
    // tagged PDF, shared email heading wrap), the 0.11.1 message-format-leaf
    // +77 B re-baseline and the feature-layout-planner +344 B re-baseline;
    // the 0.11.1 version bump leaves bundle sizes unchanged (version literal
    // only), so each bundle baseline is the measured size and its ceiling the
    // +2% rule.
    const expectedPreChangeBytes: Record<string, number> = {
      'dist/cli.js': 517728,
      'dist/index.js': 441660,
      'dist/compat/cucumber-html-reporter.js': 18761,
      'dist/compat/cucumber-html-reporter.cjs': 300,
    };
    for (const [file, budget] of Object.entries(fixture.bundles)) {
      const measuredSize = statSync(path.join(repoRoot, file)).size;
      expect(budget.preChangeBytes, `${file} measured baseline`).toBe(
        expectedPreChangeBytes[file],
      );
      expect(budget.preChangeBytes, `${file} current build`).toBe(measuredSize);
      expect(budget.ceilingBytes, `${file} +2% ceiling`).toBe(
        Math.floor(budget.preChangeBytes * 1.02),
      );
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
  it('emits the exact 92-file dist set with no chunks', (context) => {
    if (skipWithoutDist(context)) return;
    const files = listFiles(distDir, 'dist');

    expect(files).toHaveLength(92);
    expect(files).toEqual(fixture.distEntries);
    expect(new Set(files).size).toBe(92);

    const declarations = files.filter((file) => isDeclaration(file));
    expect(declarations).toHaveLength(85);
    expect(declarations.filter((file) => file.endsWith('.d.ts'))).toHaveLength(
      84,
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

  it('keeps all declarations byte-identical and pins the manifest hash', (context) => {
    if (skipWithoutDist(context)) return;
    const declarations = fixture.distEntries.filter((file) =>
      isDeclaration(file),
    );
    expect(declarations).toHaveLength(85);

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
  it('keeps name, version, bin, exports, types, engines and dependencies unchanged with files positive dist globs', () => {
    const pkg = JSON.parse(read('package.json')) as PackageJson;

    expect(pkg.name).toBe('tolkira');
    expect(pkg.version).toBe('0.11.1');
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
      'dist/**/*.js',
      'dist/**/*.cjs',
      'dist/**/*.d.ts',
      'dist/**/*.d.cts',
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
      'fast-xml-parser': '^5.12.2',
      'markdown-it': '^15.2.1',
    });
    expect(pkg.peerDependencies).toEqual({
      'playwright-core': '^1.65.0 || ^1.66.0',
    });
    expect(pkg.peerDependenciesMeta).toEqual({
      'playwright-core': { optional: true },
    });
    expect(pkg.optionalDependencies).toBeUndefined();
  });
});
