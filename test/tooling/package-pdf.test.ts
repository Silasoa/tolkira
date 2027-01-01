import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';

const repoRoot = fileURLToPath(new URL('../..', import.meta.url));

function read(file: string): string {
  return readFileSync(path.join(repoRoot, file), 'utf8');
}

interface TsdownJob {
  entry?: unknown;
  deps?: { neverBundle?: unknown };
  external?: unknown;
  plugins?: unknown;
}

async function loadTsdownJobs(): Promise<TsdownJob[]> {
  const configPath = path.join(repoRoot, 'tsdown.config.mjs');
  const imported = (await import(pathToFileURL(configPath).href)) as {
    default?: unknown;
  };
  expect(Array.isArray(imported.default)).toBe(true);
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

function findJob(jobs: TsdownJob[], sourcePath: string): TsdownJob {
  const matches = jobs.filter((job) =>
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

function runtimeExternals(pkg: PackageJson): string[] {
  const optionalPeers = Object.entries(pkg.peerDependenciesMeta ?? {})
    .filter(([, meta]) => meta.optional === true)
    .map(([name]) => name);
  return [
    ...new Set([...Object.keys(pkg.dependencies ?? {}), ...optionalPeers]),
  ].sort();
}

interface PackageJson {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  optionalDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
  peerDependenciesMeta?: Record<string, { optional?: boolean }>;
}

interface PackageLock {
  packages: Record<
    string,
    {
      version?: string;
      devDependencies?: Record<string, string>;
      peerDependencies?: Record<string, string>;
      peerDependenciesMeta?: Record<string, { optional?: boolean }>;
    }
  >;
}

describe('PDF package metadata', () => {
  it('adds playwright-core as an optional peer and playwright as a dev engine', () => {
    const pkg = JSON.parse(read('package.json')) as PackageJson;

    expect(pkg.peerDependencies?.['playwright-core']).toBe(
      '^1.65.0 || ^1.66.0',
    );
    expect(pkg.peerDependenciesMeta?.['playwright-core']).toEqual({
      optional: true,
    });
    expect(pkg.devDependencies?.playwright).toBe('^1.66.1');
    expect(pkg.devDependencies?.['@playwright/test']).toBe('^1.66.1');
  });

  it('keeps the default runtime dependency surface at three packages', () => {
    const pkg = JSON.parse(read('package.json')) as PackageJson;

    expect(Object.keys(pkg.dependencies ?? {}).sort()).toEqual([
      '@cucumber/messages',
      'fast-xml-parser',
      'markdown-it',
    ]);
    expect(pkg.optionalDependencies).toBeUndefined();
  });

  it('updates the lockfile with the peer, peer metadata and aligned engines', () => {
    const lock = JSON.parse(read('package-lock.json')) as PackageLock;
    const root = lock.packages[''];

    expect(root?.peerDependencies?.['playwright-core']).toBe(
      '^1.65.0 || ^1.66.0',
    );
    expect(root?.peerDependenciesMeta?.['playwright-core']).toEqual({
      optional: true,
    });
    expect(root?.devDependencies?.playwright).toBe('^1.66.1');
    expect(root?.devDependencies?.['@playwright/test']).toBe('^1.66.1');

    const engine = lock.packages['node_modules/playwright']?.version;
    const core = lock.packages['node_modules/playwright-core']?.version;
    const testRunner = lock.packages['node_modules/@playwright/test']?.version;
    expect(engine).toBe('1.66.1');
    expect(core).toBe(engine);
    expect(testRunner).toBe(engine);
  });

  it('marks playwright-core external in the shared tsdown config', async () => {
    const jobs = await loadTsdownJobs();
    expect(jobs).toHaveLength(4);
    for (const job of jobs) {
      expect(
        externalSpecs(job).has('playwright-core'),
        entryPaths(job.entry).join(', '),
      ).toBe(true);
    }
  });

  it('keeps the shared externals and compat index external in the tsdown config', async () => {
    const pkg = JSON.parse(read('package.json')) as PackageJson;
    const jobs = await loadTsdownJobs();
    const shared = runtimeExternals(pkg);
    const esmCompat = findJob(jobs, 'src/compat/cucumber-html-reporter.ts');
    const cjsCompat = findJob(jobs, 'src/compat/cucumber-html-reporter.cts');

    expect(shared).toContain('playwright-core');
    expect(shared).toContain('fast-xml-parser');
    for (const job of jobs) {
      const label = entryPaths(job.entry).join(', ');
      expect(
        externalSpecs(job).has('fast-xml-parser'),
        `${label} fast-xml-parser external`,
      ).toBe(true);
      expect([...externalSpecs(job)].sort(), `${label} externals`).toEqual(
        shared,
      );
      expect(
        pluginExternalizes(job, '../index.js'),
        `${label} ../index.js literal external`,
      ).toBe(job === esmCompat);
      expect(
        pluginExternalizes(job, './cucumber-html-reporter.js'),
        `${label} ./cucumber-html-reporter.js literal external`,
      ).toBe(job === cjsCompat);
    }
  });

  it('declares PdfOptions.paper, footer and chromiumSandbox and keeps the public re-export unchanged', (context) => {
    if (!existsSync(path.join(repoRoot, 'dist/pdf.d.ts'))) {
      context.skip(
        'dist/pdf.d.ts is missing (clean tree); run npm run build before this assertion',
      );
      return;
    }
    const pdfDeclaration = read('dist/pdf.d.ts');
    const optionsBlock =
      /export interface PdfOptions \{([\s\S]*?)\n\}/.exec(
        pdfDeclaration,
      )?.[1] ?? '';

    expect(optionsBlock).toMatch(/footer\?:\s*string/);
    expect(optionsBlock).toMatch(/chromiumSandbox\?:\s*boolean/);
    expect(optionsBlock).toMatch(
      /paper\?:\s*\{\s*widthMm\s*:\s*number\s*;\s*heightMm\s*:\s*number\s*;?\s*\}/,
    );

    const indexDeclaration = read('dist/index.d.ts');
    expect(indexDeclaration).toContain(
      "export type { PdfOptions } from './pdf.js';",
    );
    expect(indexDeclaration).toContain("export { renderPdf } from './pdf.js';");
    expect(createHash('sha256').update(indexDeclaration).digest('hex')).toBe(
      '1a222efaa19b32559f98f3431dd4faccaaca251e91d3578c057034e7066c6d0d',
    );
  });

  it('keeps the peer type out of the emitted declarations when built', (context) => {
    if (!existsSync(path.join(repoRoot, 'dist/index.d.ts'))) {
      context.skip(
        'dist/index.d.ts is missing (clean tree); run npm run build before this assertion',
      );
      return;
    }
    const declaration = read('dist/index.d.ts');

    expect(declaration).toContain('renderPdf');
    expect(declaration).not.toContain('playwright-core');
    expect(declaration).not.toContain('InputSource');
    expect(declaration).not.toContain('ResolvedInputs');
    expect(declaration).not.toContain('ResolvedInputFile');
    expect(declaration).not.toContain('FromResolved');
  });

  it('runs a strict missing-engine --pdf smoke in the package job', () => {
    const workflow = read('.github/workflows/ci.yml');
    const start = workflow.indexOf('\n  package:');
    const end = workflow.indexOf('\n  e2e:');
    expect(start, 'package job').toBeGreaterThanOrEqual(0);
    expect(end, 'package job end').toBeGreaterThan(start);
    const packageJob = workflow.slice(start, end);

    expect(packageJob).toContain('--pdf');
    expect(packageJob).toMatch(/test "\$code" -eq 1/);
    expect(packageJob).toContain('optional Playwright Chromium engine');
    expect(packageJob).toContain('npm i -D playwright-core@^1.66.0');
    expect(packageJob).toContain(
      'Then: npx playwright-core install chromium-headless-shell',
    );
    // The missing peer must be resolved from an empty temp cwd, not the repo
    // root where npm ci installed playwright-core.
    expect(packageJob).toContain('missing_dir=$(mktemp -d)');
    expect(packageJob).toContain('cd "$dir"');
    expect(packageJob).toContain(
      '$GITHUB_WORKSPACE/test/fixtures/legacy/minimal.json',
    );
    expect(packageJob).toContain('"$dir/missing.pdf"');
    expect(packageJob).toMatch(
      /test ! -e "\$missing_dir\/node_modules\/playwright-core"/,
    );
    // The peer-present/browser-missing branch uses a fake package in a second
    // temp cwd and must map the launch error to the same guidance.
    expect(packageJob).toContain('browser_dir=$(mktemp -d)');
    expect(packageJob).toContain('node_modules/playwright-core/package.json');
    expect(packageJob).toContain("Executable doesn't exist");
    expect(packageJob).toContain('assert_missing_engine "$browser_dir"');
    // The marker proves the fallback loaded the fake peer; the same guidance
    // alone is indistinguishable from the missing-peer case.
    expect(packageJob).toContain("console.error('FAKE_PEER_LOADED')");
    expect(packageJob).toContain(
      'grep -qF "FAKE_PEER_LOADED" "$browser_dir/missing.log"',
    );
    expect(packageJob).toContain(
      'grep -qF "FAKE_PEER_LOADED" "$missing_dir/missing.log"',
    );
  });
});
