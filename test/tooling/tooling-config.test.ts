import { spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const repoRoot = fileURLToPath(new URL('../..', import.meta.url));
const SPAWN_TIMEOUT_MS = 30_000;
// Above the spawn timeout so a hung child surfaces as the spawn error.
const TEST_TIMEOUT_MS = 40_000;

interface PackageJson {
  scripts?: Record<string, string>;
  devDependencies?: Record<string, string>;
  dependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
  peerDependenciesMeta?: Record<string, { optional?: boolean }>;
  engines?: Record<string, string>;
}

interface PackageLock {
  packages?: Record<
    string,
    { version?: string; devDependencies?: Record<string, string> }
  >;
}

interface BuildTsConfig {
  extends?: string;
  compilerOptions?: Record<string, unknown>;
  include?: string[];
  exclude?: string[];
}

interface TsdownJob {
  entry?: unknown;
  format?: unknown;
  platform?: unknown;
  target?: unknown;
  outDir?: unknown;
  root?: unknown;
  fixedExtension?: unknown;
  minify?: unknown;
  clean?: unknown;
  dts?: unknown;
  exports?: unknown;
  publint?: unknown;
  attw?: unknown;
  unused?: unknown;
  sourcemap?: unknown;
  banner?: unknown;
  deps?: { neverBundle?: unknown };
  external?: unknown;
  plugins?: unknown;
  suppressWarnings?: unknown;
}

interface ClientTsConfig {
  extends?: string;
  compilerOptions?: Record<string, unknown>;
  include?: string[];
}

interface LintOverride {
  files?: string[];
  rules?: Record<string, string>;
}

interface LintConfig {
  plugins?: string[];
  categories?: Record<string, string>;
  rules?: Record<string, unknown>;
  overrides?: LintOverride[];
  ignorePatterns?: string[];
}

interface FormatConfig {
  printWidth?: number;
  singleQuote?: boolean;
  sortImports?: boolean;
  sortPackageJson?: boolean;
  ignorePatterns?: string[];
}

interface RunResult {
  status: number | null;
  stdout: string;
  stderr: string;
  error: Error | undefined;
}

// oxlint-disable-next-line typescript/no-unnecessary-type-parameters -- callers declare the parsed shape; the helper cannot infer it
function readJson<T>(relativePath: string): T {
  const source = readFileSync(path.join(repoRoot, relativePath), 'utf8');
  return JSON.parse(source) as T;
}

function readText(relativePath: string): string {
  return readFileSync(path.join(repoRoot, relativePath), 'utf8');
}

function trackedSourceFiles(): string[] {
  const result = spawnSync('git', ['ls-files', '-z', '--', 'src', 'test'], {
    cwd: repoRoot,
    encoding: 'utf8',
  });
  if (result.status !== 0) {
    throw new Error(`git ls-files failed: ${result.stderr}`);
  }
  return (result.stdout ?? '')
    .split('\0')
    .filter((file) => /\.(?:ts|cts|mts)$/.test(file));
}

function packageBin(name: string, binary = name): string {
  const pkg = readJson<{ bin?: string | Record<string, string> }>(
    path.join('node_modules', name, 'package.json'),
  );
  const bin = typeof pkg.bin === 'string' ? pkg.bin : pkg.bin?.[binary];
  if (bin === undefined) {
    throw new Error(`${name} declares no ${binary} binary`);
  }
  return path.join(repoRoot, 'node_modules', name, bin);
}

// A nested Vitest run must not inherit the parent run's worker identity.
const childEnv: NodeJS.ProcessEnv = { ...process.env };
for (const key of Object.keys(childEnv)) {
  if (key.startsWith('VITEST_') || key === 'NODE_V8_COVERAGE') {
    delete childEnv[key];
  }
}

function run(script: string, args: string[], cwd = repoRoot): RunResult {
  const result = spawnSync(process.execPath, [script, ...args], {
    cwd,
    encoding: 'utf8',
    timeout: SPAWN_TIMEOUT_MS,
    env: childEnv,
  });
  return {
    status: result.status,
    stdout: result.stdout ?? '',
    stderr: result.stderr ?? '',
    error: result.error,
  };
}

function output(result: RunResult): string {
  return `${result.stdout}\n${result.stderr}`;
}

function toPosix(value: string): string {
  return value.replaceAll('\\', '/');
}

function writeJson(filePath: string, value: unknown): void {
  writeFileSync(filePath, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
}

async function loadTsdownConfig(): Promise<TsdownJob[]> {
  const configPath = path.join(repoRoot, 'tsdown.config.mjs');
  expect(existsSync(configPath), 'tsdown.config.mjs must exist').toBe(true);
  const imported = (await import(pathToFileURL(configPath).href)) as {
    default?: unknown;
  };
  expect(
    Array.isArray(imported.default),
    'tsdown.config.mjs default export must be an array of jobs',
  ).toBe(true);
  return imported.default as TsdownJob[];
}

function entryPaths(entry: unknown): string[] {
  if (typeof entry === 'string') return [entry];
  if (Array.isArray(entry)) {
    return entry.filter((value): value is string => typeof value === 'string');
  }
  if (entry !== null && typeof entry === 'object') {
    return Object.values(entry).filter(
      (value): value is string => typeof value === 'string',
    );
  }
  return [];
}

function findJob(configs: TsdownJob[], sourcePath: string): TsdownJob {
  const matches = configs.filter((job) =>
    entryPaths(job.entry).includes(sourcePath),
  );
  expect(matches, `exactly one tsdown job for ${sourcePath}`).toHaveLength(1);
  return matches[0] as TsdownJob;
}

function externalStrings(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) {
    return value.flatMap((item) => externalStrings(item));
  }
  if (value !== null && typeof value === 'object') {
    return Object.values(value).flatMap((item) => externalStrings(item));
  }
  return [];
}

function externalSpecs(job: TsdownJob): Set<string> {
  return new Set([
    ...externalStrings(job.deps?.neverBundle),
    ...externalStrings(job.external),
  ]);
}

function pluginExternalizes(job: TsdownJob, specifier: string): boolean {
  const plugins = Array.isArray(job.plugins)
    ? job.plugins
    : job.plugins === undefined
      ? []
      : [job.plugins];
  for (const plugin of plugins) {
    if (plugin === null || typeof plugin !== 'object') continue;
    const resolveId = (plugin as { resolveId?: unknown }).resolveId;
    if (typeof resolveId !== 'function') continue;
    const result = (resolveId as (source: string) => unknown)(specifier);
    if (
      result !== null &&
      typeof result === 'object' &&
      (result as { external?: unknown }).external === true
    ) {
      return true;
    }
  }
  return false;
}

function warningPatterns(value: unknown): string[] {
  if (value === undefined) return [];
  const items = Array.isArray(value) ? value : [value];
  return items.map((item) =>
    item instanceof RegExp ? item.source : String(item),
  );
}

function packageRuntimeExternals(): string[] {
  const pkg = readJson<PackageJson>('package.json');
  const optionalPeers = Object.entries(pkg.peerDependenciesMeta ?? {})
    .filter(([, meta]) => meta.optional === true)
    .map(([name]) => name);
  return [
    ...new Set([...Object.keys(pkg.dependencies ?? {}), ...optionalPeers]),
  ].sort();
}

let probeRoot = '';

beforeAll(() => {
  probeRoot = mkdtempSync(path.join(os.tmpdir(), 'tolkira-tooling-'));
});

afterAll(() => {
  if (probeRoot.length > 0) {
    rmSync(probeRoot, { recursive: true, force: true });
  }
});

function makeProbeDirectory(name: string): string {
  const directory = path.join(probeRoot, name);
  mkdirSync(directory, { recursive: true });
  writeJson(path.join(directory, 'package.json'), {
    private: true,
    type: 'module',
  });
  return directory;
}

function writeProbeTsConfig(directory: string, include: string[]): void {
  writeJson(path.join(directory, 'tsconfig.json'), {
    compilerOptions: {
      target: 'ES2022',
      module: 'NodeNext',
      moduleResolution: 'NodeNext',
      strict: true,
      noEmit: true,
      types: [],
    },
    include,
  });
}

describe('strict typecheck', () => {
  it('enables strict mode and the eleven compiler checks', () => {
    const config = readJson<{ compilerOptions?: Record<string, unknown> }>(
      'tsconfig.json',
    );
    const options = config.compilerOptions ?? {};
    const checks = [
      ['strict', true],
      ['noUncheckedIndexedAccess', true],
      ['exactOptionalPropertyTypes', true],
      ['noImplicitOverride', true],
      ['noUnusedLocals', true],
      ['noUnusedParameters', true],
      ['noImplicitReturns', true],
      ['noUncheckedSideEffectImports', true],
      ['noFallthroughCasesInSwitch', true],
      ['allowUnreachableCode', false],
      ['allowUnusedLabels', false],
      ['isolatedModules', true],
    ] as const;
    for (const [flag, value] of checks) {
      expect(options[flag]).toBe(value);
    }
  });

  it('runs the server and client typecheck programs', () => {
    const scripts = readJson<PackageJson>('package.json').scripts ?? {};
    expect(scripts['typecheck']).toBe(
      'tsc --noEmit && tsc --noEmit -p tsconfig.client.json',
    );
  });

  it('defines a client program without Node types', () => {
    const config = readJson<ClientTsConfig>('tsconfig.client.json');
    expect(config.extends).toBe('./tsconfig.json');
    const options = config.compilerOptions ?? {};
    expect(options['types']).toEqual([]);
    expect(options['lib']).toEqual(['ES2022', 'DOM']);
  });

  it('lists exactly the six browser graph files', () => {
    const config = readJson<ClientTsConfig>('tsconfig.client.json');
    const expected = [
      'scripts/baseline-client.ts',
      'src/render/client-i18n.ts',
      'src/render/dom-contract.ts',
      'src/render/report-client.ts',
      'src/render/search.ts',
      'src/report/status.ts',
    ];
    expect([...(config.include ?? [])].sort()).toEqual(expected.sort());
  });
});

describe('curated lint', () => {
  it('retains and extends the ignore patterns', () => {
    const config = readJson<LintConfig>('.oxlintrc.json');
    const patterns = config.ignorePatterns ?? [];
    for (const pattern of [
      'dist/**',
      'node_modules/**',
      'playwright-report/**',
      'test-results/**',
      '.opencode/**',
      'coverage/**',
      '.openchamber/**',
    ]) {
      expect(patterns).toContain(pattern);
    }
  });

  it('loads the seven plugins', () => {
    const config = readJson<LintConfig>('.oxlintrc.json');
    const expected = [
      'import',
      'node',
      'oxc',
      'promise',
      'typescript',
      'unicorn',
      'vitest',
    ];
    expect([...(config.plugins ?? [])].sort()).toEqual(expected);
  });

  it('sets correctness to error and the other categories to warning', () => {
    const categories = readJson<LintConfig>('.oxlintrc.json').categories ?? {};
    expect(categories['correctness']).toBe('error');
    expect(categories['suspicious']).toBe('warn');
    expect(categories['perf']).toBe('warn');
    expect(categories['pedantic']).toBe('warn');
  });

  it('configures the documented rule exceptions', () => {
    const rules = readJson<LintConfig>('.oxlintrc.json').rules ?? {};
    expect(rules['vitest/valid-expect']).toEqual(['error', { maxArgs: 2 }]);
    const expectExpect = rules['vitest/expect-expect'] as
      | [string, { assertFunctionNames?: string[] }]
      | undefined;
    expect(expectExpect?.[0]).toBe('error');
    expect([...(expectExpect?.[1]?.assertFunctionNames ?? [])].sort()).toEqual([
      'expect',
      'expectNoSidecar',
      'expectRejectedTarget',
      'expectStep',
      'validatePair',
    ]);
    const underscore = rules['eslint/no-underscore-dangle'] as
      | [string, { allow?: string[] }]
      | undefined;
    expect(underscore?.[0]).toBe('warn');
    expect([...(underscore?.[1]?.allow ?? [])].sort()).toEqual([
      '__tolkiraCopied',
      '__tolkiraXss',
    ]);
    for (const rule of [
      'eslint/no-redeclare',
      'eslint/no-promise-executor-return',
      'eslint/eqeqeq',
    ]) {
      expect(rules[rule]).toBe('warn');
    }
  });

  it('disables the documented threshold, preference and deliberate rules', () => {
    const rules = readJson<LintConfig>('.oxlintrc.json').rules ?? {};
    const offRules = [
      'eslint/max-lines',
      'eslint/max-lines-per-function',
      'eslint/max-depth',
      'eslint/max-statements',
      'import/max-dependencies',
      'eslint/require-unicode-regexp',
      'unicorn/escape-case',
      'unicorn/no-useless-undefined',
      'eslint/no-negated-condition',
      'unicorn/no-negated-condition',
      'unicorn/explicit-length-check',
      'unicorn/prefer-dom-node-dataset',
      'unicorn/prefer-query-selector',
      'unicorn/prefer-single-call',
      'unicorn/prefer-top-level-await',
      'unicorn/prefer-at',
      'unicorn/no-hex-escape',
      'unicorn/prefer-dom-node-append',
      'unicorn/prefer-import-meta-properties',
      'eslint/no-await-in-loop',
      'vitest/no-conditional-in-test',
      'unicorn/no-array-sort',
      'unicorn/consistent-function-scoping',
      'vitest/no-conditional-expect',
      'oxc/no-map-spread',
      'unicorn/prefer-set-has',
      'typescript/prefer-readonly-parameter-types',
      'typescript/strict-boolean-expressions',
      'typescript/no-unsafe-member-access',
      'typescript/no-unsafe-assignment',
      'typescript/no-unsafe-call',
      'typescript/no-unsafe-return',
      'typescript/no-unsafe-argument',
      'typescript/prefer-nullish-coalescing',
      'typescript/no-confusing-void-expression',
      'typescript/switch-exhaustiveness-check',
      'typescript/no-deprecated',
      'typescript/prefer-promise-reject-errors',
      'typescript/strict-void-return',
      'typescript/require-await',
    ];
    for (const rule of offRules) {
      expect(rules[rule], rule).toBe('off');
    }
    const configured = Object.entries(rules)
      .filter(([, value]) => value === 'off')
      .map(([rule]) => rule)
      .sort();
    expect(configured).toEqual([...offRules].sort());
    expect(rules).not.toHaveProperty('eslint/require-await');
  });

  it('scopes exactly the four documented per-file exceptions', () => {
    const overrides = readJson<LintConfig>('.oxlintrc.json').overrides ?? [];
    const expected: LintOverride[] = [
      {
        files: ['test/**'],
        rules: {
          'typescript/no-unsafe-type-assertion': 'off',
          'eslint/require-await': 'off',
        },
      },
      {
        files: ['src/stream.ts', 'src/compat/cucumber-html-reporter.ts'],
        rules: { 'promise/no-callback-in-promise': 'off' },
      },
      {
        files: ['src/compat/cucumber-html-reporter.cts'],
        rules: { 'eslint/no-shadow': 'off' },
      },
      {
        files: ['src/render/html.ts'],
        rules: { 'eslint/require-await': 'off' },
      },
    ];
    const normalize = (entries: LintOverride[]): string[] =>
      entries
        .map((entry) =>
          JSON.stringify({
            files: [...(entry.files ?? [])].sort(),
            rules: Object.entries(entry.rules ?? {})
              .sort(([left], [right]) => (left < right ? -1 : 1))
              .map(([rule, value]) => `${rule}: ${value}`),
          }),
        )
        .sort();
    expect(normalize(overrides)).toEqual(normalize(expected));
  });

  it('runs lint type-aware at zero warnings', () => {
    const scripts = readJson<PackageJson>('package.json').scripts ?? {};
    expect(scripts['lint']).toBe('oxlint --type-aware --max-warnings=0 .');
  });
});

describe('lint suppressions', () => {
  it('keeps every suppression inline with a reason and pins the map', () => {
    const directive =
      /(?:\/\/|\/\*)\s*(?:eslint|oxlint)-disable(?:-(next-line|line))?(?![-\w])/g;
    const pinned =
      /^(?:\/\/|\/\*)\s*(?:eslint|oxlint)-disable-(?:next-line|line) (\S+) -- \S/;
    const found: string[] = [];
    for (const file of trackedSourceFiles()) {
      const lines = readText(file).split(/\r?\n/);
      lines.forEach((line, index) => {
        const where = `${file}:${index + 1}`;
        for (const match of line.matchAll(directive)) {
          expect(match[1], where).toBeDefined();
          const tail = line.slice(match.index ?? 0);
          expect(tail, where).toMatch(pinned);
          const rule = pinned.exec(tail)?.[1];
          if (rule !== undefined) found.push(`${file} ${rule}`);
        }
      });
    }
    expect(found.sort()).toEqual(
      [
        'src/compat/cucumber-html-reporter.cts eslint/no-redeclare',
        'src/render/client-i18n.ts typescript/no-unnecessary-type-conversion',
        'src/render/client-i18n.ts unicorn/prefer-string-replace-all',
        'src/render/client-i18n.ts unicorn/prefer-string-replace-all',
        'src/render/client-i18n.ts unicorn/prefer-string-replace-all',
        'src/render/dom-contract.ts typescript/no-unsafe-type-assertion',
        'src/render/report-client.ts eslint/no-inner-declarations',
        'src/render/report-client.ts eslint/no-inner-declarations',
        'src/render/report-client.ts eslint/no-loop-func',
        'src/render/report-client.ts eslint/no-loop-func',
        'src/render/report-client.ts typescript/no-unsafe-type-assertion',
        'src/render/report-client.ts typescript/no-unsafe-type-assertion',
        'src/render/report-client.ts typescript/no-unsafe-type-assertion',
        'src/render/report-client.ts typescript/no-unsafe-type-assertion',
        'src/render/report-client.ts typescript/no-unsafe-type-assertion',
        'src/render/report-client.ts typescript/no-unsafe-type-assertion',
        'src/render/report-client.ts typescript/no-unsafe-type-assertion',
        'src/render/report-client.ts unicorn/prefer-string-replace-all',
        'src/text.ts no-control-regex',
        'src/text.ts no-control-regex',
        'test/render/ansi-stripping.test.ts no-control-regex',
        'test/ci/ci-source-annotations.test.ts no-control-regex',
        'test/report/display-uri-hardening-s9.test.ts no-control-regex',
        'test/e2e/attachments.spec.ts unicorn/prefer-number-coercion',
        'test/e2e/attachments.spec.ts unicorn/prefer-number-coercion',
        'test/e2e/clipboard.spec.ts no-control-regex',
        'test/e2e/helpers.ts unicorn/prefer-code-point',
        'test/e2e/size-diagnostics.spec.ts unicorn/prefer-number-coercion',
        'test/e2e/size-diagnostics.spec.ts unicorn/prefer-number-coercion',
        'test/report/output-chunks.test.ts only-throw-error',
        'test/report/output-chunks.test.ts only-throw-error',
        'test/render/render-baseline-lists.test.ts no-control-regex',
        'test/render/render-baseline.test.ts no-control-regex',
        'test/input/root-pattern-redos-s28.test.ts typescript/no-implied-eval',
        'test/tooling/tooling-config.test.ts typescript/no-unnecessary-type-parameters',
      ].sort(),
    );
  });
});

describe('format gate', () => {
  it('pins the formatter style', () => {
    const config = readJson<FormatConfig>('.oxfmtrc.json');
    expect(config.printWidth).toBe(80);
    expect(config.singleQuote).toBe(true);
    expect(config.sortImports).toBe(false);
    expect(config.sortPackageJson).toBe(false);
  });

  it('ignores exactly the generated, golden and tool output', () => {
    const config = readJson<FormatConfig>('.oxfmtrc.json');
    expect(config.ignorePatterns).toEqual([
      'node_modules',
      'dist',
      'coverage',
      'playwright-report',
      'blob-report',
      'test-results',
      'playwright/.cache',
      '.openchamber',
      '.opencode',
      '.tmp',
      '.cache',
      'openspec',
      'test/fixtures',
      'docs/comparison',
      'docs/ui-loop',
      'package-lock.json',
      '*.tgz',
      '*.png',
      '*.webm',
      'src/render/client-bundle.ts',
      'src/render/styles.ts',
      'src/i18n/catalogs.ts',
      'src/render/report.css',
      'src/render/baseline.css',
      '*.md',
    ]);
  });

  it('enforces LF checkout with fixture precedence', () => {
    const lines = readText('.gitattributes')
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0);
    expect(lines[0]).toBe('* text=auto eol=lf');
    expect(lines).toContain('test/fixtures/** text eol=lf');
    expect(lines).toContain('test/fixtures/**/*.png binary');
    const textIndex = lines.indexOf('test/fixtures/** text eol=lf');
    const pngIndex = lines.indexOf('test/fixtures/**/*.png binary');
    expect(textIndex).toBeGreaterThan(0);
    expect(pngIndex).toBeGreaterThan(textIndex);
  });

  it('exposes format:check and format scripts', () => {
    const scripts = readJson<PackageJson>('package.json').scripts ?? {};
    expect(scripts['format:check']).toBe('oxfmt --check');
    expect(scripts['format']).toBe('oxfmt');
  });

  it('runs the exact check steps in order', () => {
    const scripts = readJson<PackageJson>('package.json').scripts ?? {};
    const steps = (scripts['check'] ?? '')
      .split('&&')
      .map((step) => step.trim());
    expect(steps).toEqual([
      'npm run i18n:check',
      'npm run assets',
      'npm run typecheck',
      'npm run lint',
      'npm run lint:dead',
      'npm run format:check',
      'npm run build',
      'npm run test:coverage',
    ]);
  });
});

describe('coverage floor', () => {
  it('removes the empty-suite escape hatch', () => {
    expect(readText('vitest.config.ts')).not.toContain('passWithNoTests');
  });

  it('collects v8 coverage over the source tree', () => {
    const config = readText('vitest.config.ts');
    expect(config).toMatch(/provider:\s*['"]v8['"]/);
    expect(config).toMatch(/include:\s*\[\s*['"]src\/\*\*\/\*\.ts['"]\s*\]/);
    expect(config).toMatch(
      /exclude:\s*\[\s*['"]src\/render\/report-client\.ts['"]\s*\]/,
    );
  });

  it('enforces the 93/86/95/95 floor', () => {
    const config = readText('vitest.config.ts');
    const thresholds = [
      ['statements', 93],
      ['branches', 86],
      ['functions', 95],
      ['lines', 95],
    ] as const;
    for (const [metric, value] of thresholds) {
      expect(config).toMatch(new RegExp(`${metric}:\\s*${value}\\b`));
    }
  });

  it('runs coverage through the test:coverage script', () => {
    const scripts = readJson<PackageJson>('package.json').scripts ?? {};
    expect(scripts['test:coverage']).toBe('vitest run --coverage');
  });
});

describe('dev dependency pins', () => {
  it('pins the tooling dependencies exactly', () => {
    const devDependencies =
      readJson<PackageJson>('package.json').devDependencies ?? {};
    const pins = [
      ['oxlint', '1.99.0'],
      ['oxlint-tsgolint', '7.1.2000'],
      ['oxfmt', '0.84.0'],
      ['@vitest/coverage-v8', '5.1.2'],
      ['knip', '6.57.0'],
      ['publint', '0.3.25'],
      ['@arethetypeswrong/cli', '0.18.6'],
      ['tsdown', '0.23.11'],
    ] as const;
    for (const [name, version] of pins) {
      expect(devDependencies[name], name).toBe(version);
    }
    expect(devDependencies).not.toHaveProperty('prettier');
  });

  it('retains esbuild for assets while keeping tsdown development-only', () => {
    const pkg = readJson<PackageJson>('package.json');
    expect(pkg.devDependencies?.['esbuild']).toBe('^0.28.2');
    expect(pkg.devDependencies?.['tsdown']).toBe('0.23.11');
    expect(pkg.dependencies ?? {}).not.toHaveProperty('tsdown');
    expect(pkg.peerDependencies ?? {}).not.toHaveProperty('tsdown');
  });

  it('pins tsdown 0.23.11 in the lockfile', () => {
    const lock = readJson<PackageLock>('package-lock.json');
    const root = lock.packages?.[''];
    expect(root?.devDependencies?.['tsdown']).toBe('0.23.11');
    expect(lock.packages?.['node_modules/tsdown']?.version).toBe('0.23.11');
  });

  it('documents the Node 22.18+ development floor with runtime engines unchanged', () => {
    const pkg = readJson<PackageJson>('package.json');
    expect(pkg.engines?.node).toBe('>=22');

    const contributing = readText('CONTRIBUTING.md');
    const readme = readText('README.md');
    expect(contributing).toMatch(/Requires Node\.js 22\.18 or newer/);
    expect(contributing).toMatch(/knip needs 22\.12\+/);
    expect(contributing).toMatch(/24\.11/);
    expect(contributing).toMatch(/26\.0\.0/);
    expect(contributing).not.toMatch(/Requires Node\.js 22\.12/);
    expect(readme).toMatch(/requires Node\.js 22\.18 or newer/);
    expect(readme).toMatch(/knip needs 22\.12\+/);
    expect(readme).not.toMatch(/requires Node\.js 22\.12/i);
  });
});

interface AttwConfig {
  profile?: string;
  ignoreRules?: string[];
}

interface KnipConfig {
  entry?: string[];
  project?: string[];
  ignore?: string[];
  ignoreDependencies?: string[];
}

describe('dead code and package surface', () => {
  it('exposes the package:check and lint:dead scripts', () => {
    const scripts = readJson<PackageJson>('package.json').scripts ?? {};
    expect(scripts['package:check']).toBe(
      'npm run build && node scripts/package-check.mjs',
    );
    expect(scripts['lint:dead']).toBe('knip');
    expect(scripts['prepublishOnly']).toBe(
      'npm run check && npm run package:check',
    );
  });

  it('exposes the documented bench:report wrapper', () => {
    const scripts = readJson<PackageJson>('package.json').scripts ?? {};
    expect(scripts['bench:report']).toBe(
      'node scripts/bench-compare.mjs --sizes=5000,10000 --runs=5 --warmup=1 --only=tolkira-messages,tolkira-legacy',
    );
  });

  it('pins the attw node16 profile and the one ignored rule', () => {
    const config = readJson<AttwConfig>('.attw.json');
    expect(Object.keys(config).sort()).toEqual(['ignoreRules', 'profile']);
    expect(config.profile).toBe('node16');
    expect([...(config.ignoreRules ?? [])].sort()).toEqual([
      'cjs-resolves-to-esm',
    ]);
  });

  it('declares the knip entries, the spawned tools and the optional peer', () => {
    const config = readJson<KnipConfig>('knip.json');
    const entries = config.entry ?? [];
    // The three package.json-resolved entries and the four no-op ignores were
    // trimmed in be40a10; knip auto-detects them and runs clean without them.
    for (const expected of [
      'src/compat/cucumber-html-reporter.cts',
      'src/render/report-client.ts',
      'scripts/*.mjs',
      'scripts/baseline-client.ts',
      'test/**/*.test.ts',
      'test/e2e/**/*.spec.ts',
    ]) {
      expect(entries, expected).toContain(expected);
    }
    expect(entries).not.toContain('test/**');
    expect(entries).not.toContain('test/baseline-helpers.ts');
    expect(config.project).toEqual([
      'src/**/*.ts',
      'scripts/**/*.mjs',
      'scripts/**/*.ts',
      'test/**/*.ts',
    ]);
    expect(config.ignore).toBeUndefined();
    expect(config.ignoreDependencies).toEqual([
      '@arethetypeswrong/cli',
      'playwright-core',
      'publint',
    ]);
  });
});

describe('tsdown build wiring', () => {
  it('runs clean, assets, tsdown and one tsc declaration pass', () => {
    const scripts = readJson<PackageJson>('package.json').scripts ?? {};
    expect(scripts['build']).toBe(
      'npm run clean && npm run assets && tsdown && tsc -p tsconfig.build.json',
    );
    expect(scripts).not.toHaveProperty('postbuild');
    expect(scripts).not.toHaveProperty('prepack');
  });

  it('keeps the package, check and helper scripts unchanged', () => {
    const scripts = readJson<PackageJson>('package.json').scripts ?? {};
    const unchanged = {
      'package:check': 'npm run build && node scripts/package-check.mjs',
      prepublishOnly: 'npm run check && npm run package:check',
      clean:
        "node -e \"require('node:fs').rmSync('dist', { recursive: true, force: true })\"",
      assets:
        'node scripts/build-i18n.mjs && node scripts/build-styles.mjs && node scripts/build-search.mjs',
      typecheck: 'tsc --noEmit && tsc --noEmit -p tsconfig.client.json',
      lint: 'oxlint --type-aware --max-warnings=0 .',
      'lint:dead': 'knip',
      'format:check': 'oxfmt --check',
      format: 'oxfmt',
      test: 'npm run i18n:check && npm run assets && vitest run',
      'test:coverage': 'vitest run --coverage',
      'test:e2e': 'playwright test',
      'pretest:e2e': 'npm run assets',
      hygiene: 'node scripts/check-hygiene.mjs',
      styles: 'node scripts/build-styles.mjs',
      'i18n:check': 'vitest run test/i18n/i18n-catalog.test.ts',
      prestress: 'npm run build',
      stress: 'node scripts/stress.mjs',
      'bench:ansi': 'node scripts/bench-ansi.mjs',
      'bench:report':
        'node scripts/bench-compare.mjs --sizes=5000,10000 --runs=5 --warmup=1 --only=tolkira-messages,tolkira-legacy',
    } as const;
    for (const [name, value] of Object.entries(unchanged)) {
      expect(scripts[name], name).toBe(value);
    }
  });

  it('exposes the checked parity fixture refresh script', () => {
    const scripts = readJson<PackageJson>('package.json').scripts ?? {};
    expect(scripts['parity:update']).toBe(
      'node scripts/update-build-parity.mjs',
    );
    expect(
      existsSync(path.join(repoRoot, 'scripts/update-build-parity.mjs')),
    ).toBe(true);
  });

  it('removes the old esbuild build files', () => {
    for (const file of [
      'esbuild.mjs',
      'tsconfig.compat-cjs.json',
      'scripts/copy-compat-cjs.mjs',
    ]) {
      expect(existsSync(path.join(repoRoot, file)), file).toBe(false);
    }
  });

  it('emits all declarations in one tsc pass including .cts', () => {
    const config = readJson<BuildTsConfig>('tsconfig.build.json');
    expect(config.extends).toBe('./tsconfig.json');
    expect(config.compilerOptions).toEqual({
      noEmit: false,
      declaration: true,
      emitDeclarationOnly: true,
      outDir: 'dist',
      rootDir: 'src',
    });
    expect(config.include).toEqual(['src/**/*.ts', 'src/**/*.cts']);
    expect(config.exclude).toEqual(['node_modules', 'dist', 'test']);
  });

  it('configures the four JavaScript jobs with the published layout and flags', async () => {
    const configs = await loadTsdownConfig();
    expect(configs).toHaveLength(4);

    const expectedJobs = [
      {
        label: 'index',
        entry: { index: 'src/index.ts' },
        sourcePath: 'src/index.ts',
        format: ['esm'],
        sourcemap: true,
        banner: undefined,
      },
      {
        label: 'cli',
        entry: { cli: 'src/cli.ts' },
        sourcePath: 'src/cli.ts',
        format: ['esm'],
        sourcemap: true,
        banner: { js: '#!/usr/bin/env node' },
      },
      {
        label: 'compat esm',
        entry: {
          'compat/cucumber-html-reporter':
            'src/compat/cucumber-html-reporter.ts',
        },
        sourcePath: 'src/compat/cucumber-html-reporter.ts',
        format: ['esm'],
        sourcemap: true,
        banner: undefined,
      },
      {
        label: 'compat cjs',
        entry: {
          'compat/cucumber-html-reporter':
            'src/compat/cucumber-html-reporter.cts',
        },
        sourcePath: 'src/compat/cucumber-html-reporter.cts',
        format: ['cjs'],
        sourcemap: false,
        banner: undefined,
      },
    ] as const;

    for (const expected of expectedJobs) {
      const job = findJob(configs, expected.sourcePath);
      expect(job.entry, expected.label).toEqual(expected.entry);
      expect(job.format, expected.label).toEqual(expected.format);
      expect(job.platform, expected.label).toBe('node');
      expect(job.target, expected.label).toBe('node22');
      expect(job.outDir, expected.label).toBe('dist');
      expect(job.root, expected.label).toBe('src');
      expect(job.fixedExtension, expected.label).toBe(false);
      expect(job.minify, expected.label).toBe(false);
      expect(job.clean, expected.label).toBe(false);
      expect(job.dts, expected.label).toBe(false);
      expect(job.exports, expected.label).toBe(false);
      expect(job.publint, expected.label).toBe(false);
      expect(job.attw, expected.label).toBe(false);
      expect(job.unused, expected.label).toBe(false);
      if (expected.sourcemap) {
        expect(job.sourcemap, expected.label).toBe(true);
      } else {
        expect(
          job.sourcemap === false || job.sourcemap === undefined,
          expected.label,
        ).toBe(true);
      }
      expect(job.banner, expected.label).toEqual(expected.banner);
    }
  });

  it('keeps runtime dependencies and peer external and compat literals explicit', async () => {
    const configs = await loadTsdownConfig();
    const runtimeDependencies = packageRuntimeExternals();
    const jobsBySource = [
      'src/index.ts',
      'src/cli.ts',
      'src/compat/cucumber-html-reporter.ts',
      'src/compat/cucumber-html-reporter.cts',
    ];

    for (const sourcePath of jobsBySource) {
      const job = findJob(configs, sourcePath);
      const specs = externalSpecs(job);
      expect([...specs].sort(), `${sourcePath} externals`).toEqual(
        runtimeDependencies,
      );
      expect(
        specs.has('@cucumber/tag-expressions'),
        `${sourcePath} keeps tag-expressions bundled`,
      ).toBe(false);
    }

    const esmCompat = findJob(configs, 'src/compat/cucumber-html-reporter.ts');
    const cjsCompat = findJob(configs, 'src/compat/cucumber-html-reporter.cts');
    for (const job of configs) {
      const label = entryPaths(job.entry).join(', ');
      expect(
        pluginExternalizes(job, '../index.js'),
        `${label} ../index.js literal external`,
      ).toBe(job === esmCompat);
      expect(
        pluginExternalizes(job, './cucumber-html-reporter.js'),
        `${label} ./cucumber-html-reporter.js literal external`,
      ).toBe(job === cjsCompat);
    }

    const cjsSuppression = warningPatterns(cjsCompat.suppressWarnings);
    expect(cjsSuppression).toHaveLength(1);
    expect(cjsSuppression[0]).toContain('COMMONJS_VARIABLE_IN_ESM');
    for (const sourcePath of jobsBySource.filter(
      (pathValue) => pathValue !== 'src/compat/cucumber-html-reporter.cts',
    )) {
      expect(
        findJob(configs, sourcePath).suppressWarnings,
        sourcePath,
      ).toBeUndefined();
    }
  });
});

describe('strict typecheck probe', () => {
  it(
    'fails TS18048 on an unguarded index read and passes the guarded copy',
    () => {
      const directory = makeProbeDirectory('strict');
      writeFileSync(
        path.join(directory, 'bad.ts'),
        [
          'export function firstUpper(values: string[]): string {',
          '  const first = values[0];',
          '  return first.toUpperCase();',
          '}',
          '',
        ].join('\n'),
        'utf8',
      );
      writeFileSync(
        path.join(directory, 'good.ts'),
        [
          'export function firstUpper(values: string[]): string {',
          "  return values[0]?.toUpperCase() ?? '';",
          '}',
          '',
        ].join('\n'),
        'utf8',
      );
      const baseConfig = {
        extends: toPosix(path.join(repoRoot, 'tsconfig.json')),
        compilerOptions: { types: [], noEmit: true },
        include: [],
      };
      const badConfig = path.join(directory, 'tsconfig.bad.json');
      const goodConfig = path.join(directory, 'tsconfig.good.json');
      writeJson(badConfig, { ...baseConfig, files: ['bad.ts'] });
      writeJson(goodConfig, { ...baseConfig, files: ['good.ts'] });

      const typescript = packageBin('typescript', 'tsc');
      const bad = run(typescript, ['-p', badConfig], directory);
      expect(bad.error).toBeUndefined();
      expect(bad.status).not.toBe(0);
      expect(output(bad)).toMatch(/error TS18048/);

      const good = run(typescript, ['-p', goodConfig], directory);
      expect(good.error).toBeUndefined();
      expect(good.status).toBe(0);
      expect(output(good)).not.toMatch(/error TS/);
    },
    TEST_TIMEOUT_MS,
  );
});

describe('client program probe', () => {
  it(
    'fails TS2591 on process and passes a DOM-only module',
    () => {
      const directory = makeProbeDirectory('client');
      writeFileSync(
        path.join(directory, 'bad.ts'),
        [
          'export function readFlag(): string {',
          "  return process.env.FLAG ?? '';",
          '}',
          '',
        ].join('\n'),
        'utf8',
      );
      writeFileSync(
        path.join(directory, 'good.ts'),
        [
          'export function readFlag(): string {',
          '  return document.documentElement.lang;',
          '}',
          '',
        ].join('\n'),
        'utf8',
      );
      const browserFiles = (
        readJson<ClientTsConfig>('tsconfig.client.json').include ?? []
      ).map((file) => toPosix(path.join(repoRoot, file)));
      const baseConfig = {
        extends: toPosix(path.join(repoRoot, 'tsconfig.client.json')),
        compilerOptions: { noEmit: true },
        include: [],
      };
      const badConfig = path.join(directory, 'tsconfig.bad.json');
      const goodConfig = path.join(directory, 'tsconfig.good.json');
      writeJson(badConfig, {
        ...baseConfig,
        files: [...browserFiles, 'bad.ts'],
      });
      writeJson(goodConfig, {
        ...baseConfig,
        files: [...browserFiles, 'good.ts'],
      });

      const typescript = packageBin('typescript', 'tsc');
      const bad = run(typescript, ['-p', badConfig], directory);
      expect(bad.error).toBeUndefined();
      expect(bad.status).not.toBe(0);
      expect(output(bad)).toMatch(/error TS2591/);

      const good = run(typescript, ['-p', goodConfig], directory);
      expect(good.error).toBeUndefined();
      expect(good.status).toBe(0);
      expect(output(good)).not.toMatch(/error TS/);
    },
    TEST_TIMEOUT_MS,
  );
});

describe('lint warning probe', () => {
  it(
    'treats one no-shadow warning as a failure only under --max-warnings=0',
    () => {
      const directory = makeProbeDirectory('lint');
      const shadow = path.join(directory, 'shadow.ts');
      const clean = path.join(directory, 'clean.ts');
      writeFileSync(
        shadow,
        [
          'export function label(value: string): string {',
          '  const items = [value];',
          "  return items.map((value) => value).join('');",
          '}',
          '',
        ].join('\n'),
        'utf8',
      );
      writeFileSync(
        clean,
        [
          'export function label(value: string): string {',
          '  const items = [value];',
          "  return items.map((item) => item).join('');",
          '}',
          '',
        ].join('\n'),
        'utf8',
      );

      const oxlint = packageBin('oxlint');
      const config = path.join(repoRoot, '.oxlintrc.json');
      const lint = (file: string, strict: boolean): RunResult => {
        const flags = strict ? ['--max-warnings=0'] : [];
        return run(oxlint, [...flags, '--config', config, file]);
      };

      const plainShadow = lint(shadow, false);
      expect(plainShadow.error).toBeUndefined();
      expect(plainShadow.status).toBe(0);
      expect(
        output(plainShadow)
          .split(/\r?\n/)
          .filter((line) => line.includes('no-shadow')),
      ).toHaveLength(1);

      const strictShadow = lint(shadow, true);
      expect(strictShadow.error).toBeUndefined();
      expect(strictShadow.status).not.toBe(0);
      expect(output(strictShadow)).toMatch(/no-shadow/);

      const strictClean = lint(clean, true);
      expect(strictClean.error).toBeUndefined();
      expect(strictClean.status).toBe(0);
      expect(output(strictClean)).not.toMatch(/no-shadow/);
    },
    TEST_TIMEOUT_MS,
  );
});

describe('type-aware lint probe', () => {
  it(
    'fails a floating promise and an awaited non-thenable, passes the awaited copy',
    () => {
      const directory = makeProbeDirectory('type-aware');
      writeProbeTsConfig(directory, ['*.ts']);
      const write = (name: string, lines: string[]): string => {
        const file = path.join(directory, name);
        writeFileSync(file, `${lines.join('\n')}\n`, 'utf8');
        return file;
      };

      const floating = write('floating.ts', [
        'export async function load(): Promise<number> {',
        '  return 1;',
        '}',
        '',
        'export function run(): void {',
        '  load();',
        '}',
      ]);
      const awaited = write('awaited.ts', [
        'export async function load(): Promise<number> {',
        '  return 1;',
        '}',
        '',
        'export async function run(): Promise<void> {',
        '  await load();',
        '}',
      ]);
      const nonThenable = write('non-thenable.ts', [
        'export async function run(): Promise<void> {',
        '  await 42;',
        '}',
      ]);

      const oxlint = packageBin('oxlint');
      // The probe targets type-aware promise rules, not eslint/require-await.
      const config = path.join(directory, 'oxlintrc.probe.json');
      writeJson(config, {
        extends: [toPosix(path.join(repoRoot, '.oxlintrc.json'))],
        rules: { 'eslint/require-await': 'off' },
      });
      const lint = (file: string): RunResult =>
        run(oxlint, [
          '--type-aware',
          '--max-warnings=0',
          '--config',
          config,
          file,
        ]);

      const floatingResult = lint(floating);
      expect(output(floatingResult)).not.toMatch(
        /Failed to find type-aware linter executable/,
      );
      expect(floatingResult.error).toBeUndefined();
      expect(floatingResult.status).not.toBe(0);
      expect(output(floatingResult)).toMatch(/no-floating-promises/);

      const awaitedResult = lint(awaited);
      expect(awaitedResult.error).toBeUndefined();
      expect(awaitedResult.status).toBe(0);

      const nonThenableResult = lint(nonThenable);
      expect(nonThenableResult.error).toBeUndefined();
      expect(nonThenableResult.status).not.toBe(0);
      expect(output(nonThenableResult)).toMatch(/await-thenable/);
    },
    TEST_TIMEOUT_MS,
  );
});

describe('assertion scope probe', () => {
  it(
    'fails an unsafe cast in src and passes it in test under the test override',
    () => {
      const directory = makeProbeDirectory('assertion-scope');
      const source = path.join(directory, 'src', 'unsafe.ts');
      const testFile = path.join(directory, 'test', 'unsafe.ts');
      mkdirSync(path.dirname(source), { recursive: true });
      mkdirSync(path.dirname(testFile), { recursive: true });
      const body = [
        'export function id(value: unknown): string {',
        '  return value as string;',
        '}',
        '',
      ].join('\n');
      writeFileSync(source, body, 'utf8');
      writeFileSync(testFile, body, 'utf8');
      writeProbeTsConfig(directory, ['src/**/*.ts', 'test/**/*.ts']);

      const config = path.join(directory, 'oxlintrc.scope.json');
      writeJson(config, {
        extends: [toPosix(path.join(repoRoot, '.oxlintrc.json'))],
        overrides: [
          {
            files: ['**/test/**'],
            rules: { 'typescript/no-unsafe-type-assertion': 'off' },
          },
        ],
      });

      const oxlint = packageBin('oxlint');
      const lint = (file: string): RunResult =>
        run(oxlint, [
          '--type-aware',
          '--max-warnings=0',
          '--config',
          config,
          file,
        ]);

      const sourceResult = lint(source);
      expect(output(sourceResult)).not.toMatch(
        /Failed to find type-aware linter executable/,
      );
      expect(sourceResult.error).toBeUndefined();
      expect(sourceResult.status).not.toBe(0);
      expect(output(sourceResult)).toMatch(/no-unsafe-type-assertion/);

      const testResult = lint(testFile);
      expect(testResult.error).toBeUndefined();
      expect(testResult.status).toBe(0);
      expect(output(testResult)).not.toMatch(/no-unsafe-type-assertion/);
    },
    TEST_TIMEOUT_MS,
  );
});

describe('format check probe', () => {
  it(
    'fails an unformatted copy and passes a formatted copy',
    () => {
      const directory = makeProbeDirectory('format');
      const unformatted = path.join(directory, 'unformatted.ts');
      const formatted = path.join(directory, 'formatted.ts');
      writeFileSync(
        unformatted,
        'export const probe={alpha:1,beta:2,gamma:"short"};\n',
        'utf8',
      );
      writeFileSync(
        formatted,
        "export const probe = { alpha: 1, beta: 2, gamma: 'short' };\n",
        'utf8',
      );

      // Oxfmt accepts probe files outside the config directory, so the repo
      // config is used directly.
      const oxfmt = packageBin('oxfmt');
      const config = path.join(repoRoot, '.oxfmtrc.json');
      const check = (file: string): RunResult =>
        run(oxfmt, ['--check', file, '-c', config], directory);

      const bad = check(unformatted);
      expect(bad.error).toBeUndefined();
      expect(bad.status).not.toBe(0);
      expect(output(bad)).toMatch(/unformatted\.ts/);

      const good = check(formatted);
      expect(good.error).toBeUndefined();
      expect(good.status).toBe(0);
    },
    TEST_TIMEOUT_MS,
  );
});

describe('empty selection probe', () => {
  it(
    'fails an empty selection and passes one matching test',
    () => {
      const vitest = packageBin('vitest');
      const empty = run(
        vitest,
        ['run', 'test/__tolkira_missing_probe__.test.ts'],
        repoRoot,
      );
      expect(empty.error).toBeUndefined();
      expect(empty.status).not.toBe(0);
      expect(output(empty)).toMatch(/No test files found/);

      const hit = run(vitest, ['run', 'test/render/smoke.test.ts'], repoRoot);
      expect(hit.error).toBeUndefined();
      expect(hit.status).toBe(0);
      expect(output(hit)).toMatch(/passed/);
    },
    TEST_TIMEOUT_MS,
  );
});

describe('coverage threshold probe', () => {
  it(
    'fails a zero-percent control and passes a measured file at 100 lines',
    () => {
      const directory = makeProbeDirectory('coverage');
      writeFileSync(
        path.join(directory, 'measured.ts'),
        [
          'export function twice(value: number): number {',
          '  return value * 2;',
          '}',
          '',
        ].join('\n'),
        'utf8',
      );
      writeFileSync(
        path.join(directory, 'control.test.ts'),
        ["it('control', () => {", '  expect(1).toBe(1);', '});', ''].join('\n'),
        'utf8',
      );
      writeFileSync(
        path.join(directory, 'measured.test.ts'),
        [
          "import { twice } from './measured.ts';",
          '',
          "it('doubles', () => {",
          '  expect(twice(2)).toBe(4);',
          '});',
          '',
        ].join('\n'),
        'utf8',
      );
      const config = path.join(directory, 'vitest.config.mjs');
      writeFileSync(
        config,
        [
          'export default {',
          `  root: '${toPosix(directory)}',`,
          '  test: {',
          "    include: ['*.test.ts'],",
          "    environment: 'node',",
          '    globals: true,',
          "    coverage: { provider: 'v8', include: ['measured.ts'], reporter: ['text-summary'] },",
          '  },',
          '};',
          '',
        ].join('\n'),
        'utf8',
      );

      const vitest = packageBin('vitest');
      const coverage = (testFile: string): RunResult =>
        run(
          vitest,
          [
            'run',
            '--config',
            config,
            '--coverage',
            '--coverage.thresholds.lines=100',
            testFile,
          ],
          directory,
        );

      const control = coverage('control.test.ts');
      expect(control.error).toBeUndefined();
      expect(control.status).not.toBe(0);

      const measured = coverage('measured.test.ts');
      expect(measured.error).toBeUndefined();
      expect(measured.status).toBe(0);
    },
    TEST_TIMEOUT_MS,
  );
});
