import { spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type {
  CompareReport,
  ManifestCapture,
  ManifestReport,
  RenderGalleryInput,
  RunManifest,
  VisualCaptureSpec,
  VisualMatrix,
  VisualReportSpec,
  VisualState,
} from '../../scripts/visual-gallery.mjs';

type GalleryModule = typeof import('../../scripts/visual-gallery.mjs');

const repoRoot = fileURLToPath(new URL('../..', import.meta.url));
const scriptPath = path.join(repoRoot, 'scripts', 'visual-gallery.mjs');
const declarationPath = path.join(repoRoot, 'scripts', 'visual-gallery.d.mts');
const docPath = path.join(repoRoot, 'docs', 'agents', 'visual-history.md');
const FULL_SHA = '31f10acdb12cb5a7c5da0d1fa92cb414a7b81fa6';
const SHA7 = '31f10ac';
const SPAWN_TIMEOUT_MS = 20_000;
const TEST_TIMEOUT_MS = 30_000;

const childEnv: NodeJS.ProcessEnv = { ...process.env };
for (const key of Object.keys(childEnv)) {
  if (key.startsWith('VITEST_') || key === 'NODE_V8_COVERAGE') {
    delete childEnv[key];
  }
}

let tempRoot = '';
let tempCounter = 0;

beforeAll(() => {
  tempRoot = mkdtempSync(path.join(os.tmpdir(), 'tolkira-visual-gallery-'));
});

afterAll(() => {
  if (tempRoot.length > 0) {
    rmSync(tempRoot, { recursive: true, force: true });
  }
});

function tempDir(name: string): string {
  tempCounter += 1;
  const dir = path.join(tempRoot, `${tempCounter}-${name}`);
  mkdirSync(dir, { recursive: true });
  return dir;
}

function must<T>(value: T | undefined, label: string): T {
  expect(value, label).toBeDefined();
  if (value === undefined) throw new Error(`missing ${label}`);
  return value;
}

async function loadGallery(): Promise<GalleryModule> {
  expect(existsSync(scriptPath), 'scripts/visual-gallery.mjs must exist').toBe(
    true,
  );
  return (await import(pathToFileURL(scriptPath).href)) as GalleryModule;
}

function readText(relativePath: string): string {
  return readFileSync(path.join(repoRoot, relativePath), 'utf8');
}

interface PackageJson {
  scripts?: Record<string, string>;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
  peerDependenciesMeta?: Record<string, { optional?: boolean }>;
  files?: string[];
}

function readPackageJson(): PackageJson {
  return JSON.parse(readText('package.json')) as PackageJson;
}

interface RunResult {
  status: number | null;
  stdout: string;
  stderr: string;
  error: Error | undefined;
}

function runNode(args: string[]): RunResult {
  const result = spawnSync(process.execPath, args, {
    cwd: repoRoot,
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

function runScript(args: string[]): RunResult {
  return runNode([scriptPath, ...args]);
}

function output(result: RunResult): string {
  return `${result.stdout}\n${result.stderr}`;
}

function historySnapshot(): string[] | null {
  const historyDir = path.join(repoRoot, '.tmp', 'visual-history');
  return existsSync(historyDir) ? readdirSync(historyDir).sort() : null;
}

function report(overrides: Partial<ManifestReport> = {}): ManifestReport {
  return {
    id: 'demo',
    category: 'demo',
    title: 'Demo report',
    args: [],
    inputs: [
      {
        path: 'test/fixtures/legacy/failed.json',
        sha256: 'a'.repeat(64),
        bytes: 123,
      },
    ],
    output: {
      path: 'reports/demo.html',
      sha256: 'b'.repeat(64),
      bytes: 456,
    },
    ...overrides,
  };
}

function capture(overrides: Partial<ManifestCapture> = {}): ManifestCapture {
  return {
    id: 'demo-default',
    reportId: 'demo',
    state: 'default',
    viewport: { width: 1440, height: 900 },
    colorScheme: 'light',
    media: 'screen',
    actions: [{ type: 'waitForSelector', selector: 'h1' }],
    repro: 'Open the demo report and capture the default view.',
    png: 'captures/demo-default.png',
    pngSha256: 'c'.repeat(64),
    pngBytes: 789,
    ...overrides,
  };
}

function manifest(overrides: Partial<RunManifest> = {}): RunManifest {
  return {
    schemaVersion: 1,
    sha: FULL_SHA,
    sha7: SHA7,
    branch: 'main',
    dirty: false,
    tag: 's27',
    date: '2026-12-23',
    createdAt: '2026-12-23T10:00:00.000Z',
    runDir: `.tmp/visual-history/2026-12-23-${SHA7}`,
    runName: `2026-12-23-${SHA7}`,
    runBase: `2026-12-23-${SHA7}`,
    runSuffix: null,
    engine: 'chromium',
    os: 'Windows 11 Pro',
    platform: 'win32 x64',
    node: 'v26.15.1',
    playwright: '1.65.1',
    matrix: {
      version: '1',
      description: 'Deterministic visual gallery matrix',
    },
    reports: [report()],
    captures: [capture()],
    ...overrides,
  };
}

function matrixReport(
  matrix: VisualMatrix,
  category: VisualReportSpec['category'],
): VisualReportSpec {
  return must(
    matrix.reports.find((entry) => entry.category === category),
    `matrix report category ${category}`,
  );
}

function matrixCaptureWithState(
  matrix: VisualMatrix,
  state: VisualState,
): VisualCaptureSpec {
  return must(
    matrix.captures.find((entry) => entry.state === state),
    `matrix capture state ${state}`,
  );
}

function stateText(
  matrix: VisualMatrix,
  state: VisualState,
  reportIds?: Set<string>,
): string {
  return JSON.stringify(
    matrix.captures
      .filter(
        (entry) =>
          entry.state === state &&
          (reportIds === undefined || reportIds.has(entry.reportId)),
      )
      .map((entry) => ({
        actions: entry.actions,
        repro: entry.repro,
        selector: entry.actions.map((action) => action.selector).join(' '),
      })),
  );
}

function writeManifestDir(historyRoot: string, entry: RunManifest): void {
  const dir = path.join(historyRoot, entry.runName);
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    path.join(dir, 'manifest.json'),
    `${JSON.stringify(entry, null, 2)}\n`,
    'utf8',
  );
}

function writeRawManifest(
  parentDir: string,
  dirName: string,
  value: unknown,
): string {
  const dir = path.join(parentDir, dirName);
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    path.join(dir, 'manifest.json'),
    `${JSON.stringify(value, null, 2)}\n`,
    'utf8',
  );
  return dir;
}

function namedManifest(name: string, overrides: Partial<RunManifest> = {}) {
  return manifest({
    runDir: `.tmp/visual-history/${name}`,
    runName: name,
    runBase: name,
    ...overrides,
  });
}

describe('S27 config and workflow pins', () => {
  it('provides the script, declarations, npm entry and ignored output root', () => {
    expect(existsSync(scriptPath)).toBe(true);
    expect(existsSync(declarationPath)).toBe(true);

    const pkg = readPackageJson();
    expect(pkg.scripts?.['visual:gallery']).toBe(
      'node scripts/visual-gallery.mjs',
    );

    const ignoreLines = readText('.gitignore')
      .split(/\r?\n/)
      .map((line) => line.trim());
    expect(
      ignoreLines.some(
        (line) =>
          line === '.tmp/' ||
          line === '.tmp/visual-history' ||
          line === '.tmp/visual-history/',
      ),
    ).toBe(true);
  });

  it('does not wire the gallery into check, test or CI gates', () => {
    const pkg = readPackageJson();
    const scripts = pkg.scripts ?? {};
    const gated = [
      'check',
      'test',
      'test:coverage',
      'test:e2e',
      'pretest:e2e',
      'prepublishOnly',
      'hygiene',
      'typecheck',
      'lint',
      'lint:dead',
      'format:check',
    ];
    for (const name of gated) {
      expect(scripts[name] ?? '', name).not.toMatch(
        /visual-gallery|visual:gallery/,
      );
    }
    for (const [name, value] of Object.entries(scripts)) {
      if (name === 'visual:gallery') continue;
      expect(value, name).not.toMatch(/visual-gallery|visual:gallery/);
    }

    const workflowsDir = path.join(repoRoot, '.github', 'workflows');
    for (const file of readdirSync(workflowsDir).filter((name) =>
      /\.ya?ml$/.test(name),
    )) {
      const source = readFileSync(path.join(workflowsDir, file), 'utf8');
      expect(source, file).not.toMatch(
        /visual-gallery|visual:gallery|visual-history/,
      );
    }
  });

  it('keeps dependencies, packed files and knip coverage unchanged', () => {
    const pkg = readPackageJson();
    expect(Object.keys(pkg.dependencies ?? {}).sort()).toEqual([
      '@cucumber/messages',
      'fast-xml-parser',
      'markdown-it',
    ]);
    expect(Object.keys(pkg.devDependencies ?? {}).sort()).toEqual([
      '@arethetypeswrong/cli',
      '@cucumber/tag-expressions',
      '@fast-check/vitest',
      '@playwright/test',
      '@types/node',
      '@vitest/coverage-v8',
      'esbuild',
      'fast-check',
      'knip',
      'oxfmt',
      'oxlint',
      'oxlint-tsgolint',
      'playwright',
      'publint',
      'tsdown',
      'typescript',
      'vitest',
      'yaml',
    ]);
    expect(Object.keys(pkg.peerDependencies ?? {})).toEqual([
      'playwright-core',
    ]);
    expect(pkg.peerDependenciesMeta?.['playwright-core']?.optional).toBe(true);
    expect(pkg.files ?? []).not.toContain('scripts');
    expect(
      (pkg.files ?? []).some(
        (entry) => entry.startsWith('.tmp') || entry.includes('visual'),
      ),
    ).toBe(false);

    const knip = JSON.parse(readText('knip.json')) as {
      entry?: string[];
      project?: string[];
    };
    expect(knip.entry ?? []).toContain('scripts/*.mjs');
    expect(knip.entry ?? []).toContain('test/**/*.test.ts');
    expect(knip.project ?? []).toContain('scripts/**/*.mjs');
  });

  it('documents the visual-history workflow and links it from agent docs', () => {
    expect(
      existsSync(docPath),
      'docs/agents/visual-history.md must exist',
    ).toBe(true);
    const doc = readFileSync(docPath, 'utf8');
    expect(doc).toMatch(/npm run build/);
    expect(doc).toMatch(/npm run visual:gallery/);
    expect(doc).toMatch(/--tag/);
    expect(doc).toMatch(/--compare/);
    expect(doc).toMatch(/manifest\.json/);
    expect(doc).toMatch(/index\.html/);
    expect(doc).toMatch(/\.tmp\/visual-history/);
    expect(doc).toMatch(/test:e2e|e2e/);
    expect(doc).toMatch(/same[^.\n]*(?:date|sha)|uncommitted/i);
    expect(doc).toMatch(/never commit|do not commit|untracked|ignored/i);

    expect(readText('CONTRIBUTING.md')).toMatch(/visual-history\.md/);
    expect(readText('docs/README.md')).toMatch(/visual-history\.md/);
  });
});

describe('S27 deterministic matrix', () => {
  it('covers every required fixture category and tracked fixture', async () => {
    const gallery = await loadGallery();
    const matrix = gallery.VISUAL_MATRIX;

    expect(matrix.version).toBe(gallery.VISUAL_MATRIX_VERSION);
    expect(matrix.description).toBe(gallery.VISUAL_MATRIX_DESCRIPTION);
    expect(matrix.version.length).toBeGreaterThan(0);
    expect(matrix.description.length).toBeGreaterThan(0);

    const categories = [...new Set(matrix.reports.map((r) => r.category))];
    expect(categories.sort()).toEqual([
      'baseline',
      'demo',
      'empty-statuses',
      'failed-log',
      'static',
      'tag',
    ]);

    const reportIds = matrix.reports.map((r) => r.id);
    expect(new Set(reportIds).size).toBe(reportIds.length);
    for (const entry of matrix.reports) {
      expect(entry.id).toMatch(/^[a-z0-9-]+$/);
      expect(entry.title.trim().length, entry.id).toBeGreaterThan(0);
      expect(entry.inputs.length, entry.id).toBeGreaterThan(0);
      expect(Array.isArray(entry.args), entry.id).toBe(true);
      for (const input of entry.inputs) {
        expect(input, entry.id).not.toMatch(/^([A-Za-z]:|[\\/])/);
      }
      expect(
        matrix.captures.some((c) => c.reportId === entry.id),
        `${entry.id} needs a capture`,
      ).toBe(true);
    }

    const demo = matrixReport(matrix, 'demo');
    expect(demo.inputs).toEqual(
      expect.arrayContaining([
        'test/fixtures/legacy/failed.json',
        'test/fixtures/legacy/screenshot.json',
        'test/fixtures/messages/screenshot.ndjson',
      ]),
    );
    expect(demo.inputs).toHaveLength(3);

    expect(matrixReport(matrix, 'empty-statuses').inputs).toContain(
      'test/fixtures/messages/empty-statuses.ndjson',
    );
    expect(matrixReport(matrix, 'tag').inputs).toContain(
      'test/fixtures/messages/tags.ndjson',
    );
    expect(matrixReport(matrix, 'failed-log').inputs).toContain(
      'test/fixtures/messages/attachments-presentation.ndjson',
    );

    const staticReport = matrixReport(matrix, 'static');
    expect(staticReport.args).toContain('--static');
    expect(staticReport.inputs.length).toBeGreaterThan(0);

    const baseline = matrixReport(matrix, 'baseline');
    expect(baseline.inputs.length).toBeGreaterThan(0);
    expect((baseline.baselineInputs ?? []).length).toBeGreaterThan(0);
    expect(baseline.baselineInputs).not.toEqual(baseline.inputs);

    for (const category of [
      'demo',
      'empty-statuses',
      'tag',
      'failed-log',
      'static',
    ] as const) {
      const entry = matrixReport(matrix, category);
      for (const input of entry.inputs) {
        expect(input, `${category}: ${input}`).toMatch(/^test\/fixtures\//);
        expect(existsSync(path.join(repoRoot, input)), input).toBe(true);
      }
    }
  });

  it('covers every required state, viewport, scheme, media and repro step', async () => {
    const gallery = await loadGallery();
    const matrix = gallery.VISUAL_MATRIX;
    const requiredStates: VisualState[] = [
      'default',
      'failed-off',
      'preset',
      'search-hit',
      'search-no-match',
      'baseline-fixed',
      'dark',
      'mobile-390',
      'mobile-320-zoom',
      'details',
      'lightbox',
      'print',
      'static',
    ];

    const ids = matrix.captures.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
    const pngs = matrix.captures.map((entry) => entry.png);
    expect(new Set(pngs).size).toBe(pngs.length);

    const reportIds = new Set(matrix.reports.map((entry) => entry.id));
    const categoryById = new Map(
      matrix.reports.map((entry) => [entry.id, entry.category]),
    );
    const actualStates = new Set(matrix.captures.map((entry) => entry.state));
    for (const state of requiredStates) {
      expect(actualStates.has(state), state).toBe(true);
    }

    for (const entry of matrix.captures) {
      expect(reportIds.has(entry.reportId), `${entry.id}: reportId`).toBe(true);
      expect(entry.viewport.width, entry.id).toBeGreaterThan(0);
      expect(entry.viewport.height, entry.id).toBeGreaterThan(0);
      expect(Number.isInteger(entry.viewport.width), entry.id).toBe(true);
      expect(Number.isInteger(entry.viewport.height), entry.id).toBe(true);
      expect(['light', 'dark'], entry.id).toContain(entry.colorScheme);
      expect(['screen', 'print'], entry.id).toContain(entry.media);
      expect(Array.isArray(entry.actions), entry.id).toBe(true);
      expect(entry.repro.trim().length, entry.id).toBeGreaterThan(0);
      expect(entry.png, entry.id).toMatch(/\.png$/);
      expect(entry.png, entry.id).not.toMatch(
        /^([\\/]|[A-Za-z]:)|^https?:|\.\.|\\/,
      );
      for (const action of entry.actions) {
        expect(action.type.trim().length, entry.id).toBeGreaterThan(0);
        if (action.selector !== undefined) {
          expect(action.selector.trim().length, entry.id).toBeGreaterThan(0);
        }
        if (action.value !== undefined) {
          expect(action.value.length, entry.id).toBeGreaterThan(0);
        }
      }
    }

    const demoIds = new Set(
      matrix.reports
        .filter((entry) => entry.category === 'demo')
        .map((entry) => entry.id),
    );
    const demoCaptures = matrix.captures.filter((entry) =>
      demoIds.has(entry.reportId),
    );
    const hasDemoState = (state: VisualState): boolean =>
      demoCaptures.some((entry) => entry.state === state);

    const demoDefault = must(
      demoCaptures.find((entry) => entry.state === 'default'),
      'demo default capture',
    );
    expect(demoDefault.viewport).toEqual({ width: 1440, height: 900 });
    expect(demoDefault.colorScheme).toBe('light');
    expect(demoDefault.media).toBe('screen');

    for (const state of [
      'failed-off',
      'preset',
      'search-hit',
      'search-no-match',
      'dark',
      'details',
      'lightbox',
    ] as const) {
      expect(hasDemoState(state), state).toBe(true);
    }

    const dark = must(
      demoCaptures.find((entry) => entry.state === 'dark'),
      'dark capture',
    );
    expect(dark.colorScheme).toBe('dark');

    const mobile = matrixCaptureWithState(matrix, 'mobile-390');
    expect(mobile.viewport).toEqual({ width: 390, height: 844 });

    const zoom = matrixCaptureWithState(matrix, 'mobile-320-zoom');
    expect(zoom.viewport).toEqual({ width: 320, height: 700 });
    expect(JSON.stringify(zoom.actions) + ' ' + zoom.repro).toMatch(
      /32px|font-size|200\s*%|zoom/i,
    );

    const baselineCaptures = matrix.captures.filter(
      (entry) => categoryById.get(entry.reportId) === 'baseline',
    );
    expect(baselineCaptures.length).toBeGreaterThan(0);
    expect(
      baselineCaptures.some((entry) => entry.state === 'default'),
      'baseline new-failure default capture',
    ).toBe(true);
    const baselineFixed = must(
      baselineCaptures.find((entry) => entry.state === 'baseline-fixed'),
      'baseline-fixed capture',
    );
    expect(
      JSON.stringify(baselineFixed.actions) + ' ' + baselineFixed.repro,
    ).toMatch(/change=fixed|data-change-filter|fixed/i);

    const staticIds = new Set(
      matrix.reports
        .filter((entry) => entry.category === 'static')
        .map((entry) => entry.id),
    );
    const staticCapture = must(
      matrix.captures.find((entry) => staticIds.has(entry.reportId)),
      'static capture',
    );
    expect(staticCapture.state).toBe('static');

    const print = matrixCaptureWithState(matrix, 'print');
    expect(print.media).toBe('print');

    const failedOffText = stateText(matrix, 'failed-off', demoIds);
    expect(failedOffText).toMatch(/failed/i);
    expect(failedOffText).toMatch(/data-filter-status|hide=failed|chip/i);

    const presetText = stateText(matrix, 'preset', demoIds);
    expect(presetText).toMatch(/preset|failed.only|data-filter-preset/i);

    expect(stateText(matrix, 'search-hit', demoIds)).toMatch(
      /search|data-search|query=/i,
    );
    expect(stateText(matrix, 'search-no-match', demoIds)).toMatch(
      /search|data-search|query=/i,
    );
    expect(stateText(matrix, 'details', demoIds)).toMatch(/details|tab/i);
    expect(stateText(matrix, 'lightbox', demoIds)).toMatch(/lightbox|shot/i);

    for (const state of [
      'failed-off',
      'preset',
      'search-hit',
      'search-no-match',
      'baseline-fixed',
      'mobile-320-zoom',
      'details',
      'lightbox',
    ] as const) {
      const captures = matrix.captures.filter((entry) => entry.state === state);
      expect(
        captures.every((entry) => entry.actions.length > 0),
        `${state} needs actions`,
      ).toBe(true);
    }
  });

  it(
    'is deterministic across fresh Node processes',
    async () => {
      const gallery = await loadGallery();
      const moduleUrl = pathToFileURL(scriptPath).href;
      const code = `const m = await import(${JSON.stringify(moduleUrl)}); process.stdout.write(JSON.stringify(m.VISUAL_MATRIX));`;
      const first = runNode(['--input-type=module', '-e', code]);
      const second = runNode(['--input-type=module', '-e', code]);
      for (const result of [first, second]) {
        expect(result.error).toBeUndefined();
        expect(result.status, output(result)).toBe(0);
      }
      expect(first.stdout).toBe(second.stdout);
      expect(JSON.parse(first.stdout)).toEqual(gallery.VISUAL_MATRIX);
      expect(first.stdout).not.toMatch(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/);
    },
    TEST_TIMEOUT_MS,
  );
});

describe('S27 pure helpers and run directories', () => {
  it('escapes HTML and sanitizes tags', async () => {
    const gallery = await loadGallery();
    expect(gallery.escapeHtml(`<a href="x">Tom & Jerry's</a>`)).toBe(
      '&lt;a href=&quot;x&quot;&gt;Tom &amp; Jerry&#39;s&lt;/a&gt;',
    );
    expect(gallery.escapeHtml('plain text')).toBe('plain text');

    expect(gallery.sanitizeTag(undefined)).toBe('');
    expect(gallery.sanitizeTag(null)).toBe('');
    expect(gallery.sanitizeTag(42)).toBe('');
    expect(gallery.sanitizeTag('   ')).toBe('');
    expect(gallery.sanitizeTag('  s27  ')).toBe('s27');
    expect(gallery.sanitizeTag('a\n\t b\u0000  c')).toBe('a b c');
  });

  it('hashes bytes and formats local dates/SHA7 names', async () => {
    const gallery = await loadGallery();
    expect(gallery.sha256Hex('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
    expect(gallery.sha256Hex(new Uint8Array())).toBe(
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    );

    expect(gallery.formatLocalDate(new Date(2026, 11, 23))).toBe('2026-12-23');
    expect(gallery.formatLocalDate(new Date(2026, 0, 5))).toBe('2026-01-05');
    expect(() => gallery.formatLocalDate(new Date(Number.NaN))).toThrow(Error);

    expect(gallery.normalizeSha7(FULL_SHA)).toBe(SHA7);
    expect(gallery.normalizeSha7(SHA7.toUpperCase())).toBe(SHA7);
    expect(gallery.normalizeSha7(SHA7)).toBe(SHA7);
    for (const bad of ['', '31f10a', 'zzzzzzz', '31f10acjunk', '31f10a ']) {
      expect(() => gallery.normalizeSha7(bad), bad).toThrow(Error);
    }

    const date = new Date(2026, 11, 23);
    expect(gallery.baseRunDirName({ date, sha: FULL_SHA })).toBe(
      `2026-12-23-${SHA7}`,
    );
    expect(() => gallery.baseRunDirName({ date, sha: 'not-a-sha' })).toThrow(
      Error,
    );
  });

  it('picks the first free run directory suffix without clobbering', async () => {
    const gallery = await loadGallery();
    const base = `2026-12-23-${SHA7}`;
    expect(gallery.nextRunDirName(base, [])).toBe(base);
    expect(gallery.nextRunDirName(base, [base])).toBe(`${base}-2`);
    expect(gallery.nextRunDirName(base, new Set([base, `${base}-2`]))).toBe(
      `${base}-3`,
    );
    expect(gallery.nextRunDirName(base, [`${base}-2`])).toBe(base);
    expect(gallery.nextRunDirName(base, ['unrelated'])).toBe(base);

    const historyRoot = path.join(
      tempDir('allocate'),
      '.tmp',
      'visual-history',
    );
    const date = new Date(2026, 11, 23);
    const first = await gallery.allocateRunDirectory({
      historyRoot,
      date,
      sha: FULL_SHA,
    });
    expect(first.baseName).toBe(base);
    expect(first.name).toBe(base);
    expect(first.suffix).toBeNull();
    expect(first.sequence).toBe(1);
    expect(first.runDir).toBe(path.join(historyRoot, base));
    expect(existsSync(first.runDir)).toBe(true);
    writeFileSync(path.join(first.runDir, 'marker.txt'), 'first', 'utf8');

    const second = await gallery.allocateRunDirectory({
      historyRoot,
      date,
      sha: FULL_SHA,
    });
    expect(second.name).toBe(`${base}-2`);
    expect(second.suffix).toBe('-2');
    expect(second.sequence).toBe(2);
    expect(second.runDir).toBe(path.join(historyRoot, `${base}-2`));
    writeFileSync(path.join(second.runDir, 'marker.txt'), 'second', 'utf8');

    const third = await gallery.allocateRunDirectory({
      historyRoot,
      date,
      sha: FULL_SHA,
    });
    expect(third.name).toBe(`${base}-3`);
    expect(third.suffix).toBe('-3');
    expect(third.sequence).toBe(3);
    expect(readFileSync(path.join(first.runDir, 'marker.txt'), 'utf8')).toBe(
      'first',
    );
    expect(readFileSync(path.join(second.runDir, 'marker.txt'), 'utf8')).toBe(
      'second',
    );
  });

  it('builds a manifest with the required reproducible facts', async () => {
    const gallery = await loadGallery();
    const reports = [report({ args: ['--title', 'Demo'] })];
    const captures = [capture({ pngSha256: '3'.repeat(64), pngBytes: 30 })];
    const built = gallery.buildManifest({
      sha: FULL_SHA,
      branch: 'main',
      dirty: true,
      tag: '  s27\ncheck  ',
      date: new Date(2026, 11, 23),
      createdAt: '2026-12-23T10:00:00.000Z',
      runDir: `.tmp/visual-history/2026-12-23-${SHA7}-2`,
      runName: `2026-12-23-${SHA7}-2`,
      runBase: `2026-12-23-${SHA7}`,
      runSuffix: '-2',
      engine: 'chromium',
      os: 'Windows 11 Pro',
      platform: 'win32 x64',
      node: 'v26.15.1',
      playwright: '1.65.1',
      matrix: {
        version: '1',
        description: 'Deterministic visual gallery matrix',
      },
      reports,
      captures,
    });

    for (const key of [
      'schemaVersion',
      'sha',
      'sha7',
      'branch',
      'dirty',
      'tag',
      'date',
      'createdAt',
      'runDir',
      'runName',
      'runBase',
      'runSuffix',
      'engine',
      'os',
      'platform',
      'node',
      'playwright',
      'matrix',
      'reports',
      'captures',
    ]) {
      expect(built, key).toHaveProperty(key);
    }
    expect(built.schemaVersion).toBe(1);
    expect(built.sha).toBe(FULL_SHA);
    expect(built.sha7).toBe(SHA7);
    expect(built.branch).toBe('main');
    expect(built.dirty).toBe(true);
    expect(built.tag).toBe('s27 check');
    expect(built.date).toBe('2026-12-23');
    expect(built.createdAt).toBe('2026-12-23T10:00:00.000Z');
    expect(built.runDir).toBe(`.tmp/visual-history/2026-12-23-${SHA7}-2`);
    expect(built.runName).toBe(`2026-12-23-${SHA7}-2`);
    expect(built.runBase).toBe(`2026-12-23-${SHA7}`);
    expect(built.runSuffix).toBe('-2');
    expect(built.engine).toBe('chromium');
    expect(built.os).toBe('Windows 11 Pro');
    expect(built.platform).toBe('win32 x64');
    expect(built.node).toBe('v26.15.1');
    expect(built.playwright).toBe('1.65.1');
    expect(built.matrix).toEqual({
      version: '1',
      description: 'Deterministic visual gallery matrix',
    });
    expect(built.reports).toEqual(reports);
    expect(built.captures).toEqual(captures);
    expect(built.reports[0]?.inputs[0]?.sha256).toMatch(/^[a-f0-9]{64}$/);
    expect(built.reports[0]?.output.sha256).toBe('b'.repeat(64));
    expect(built.reports[0]?.output.bytes).toBe(456);
    expect(built.captures[0]?.state).toBe('default');
    expect(built.captures[0]?.colorScheme).toBe('light');
    expect(built.captures[0]?.media).toBe('screen');
    expect(built.captures[0]?.viewport).toEqual({ width: 1440, height: 900 });
    expect(built.captures[0]?.actions[0]?.selector).toBe('h1');
    expect(built.captures[0]?.repro).toContain('Open the demo report');
    expect(built.captures[0]?.png).toBe('captures/demo-default.png');
    expect(built.captures[0]?.pngSha256).toBe('3'.repeat(64));
    expect(built.captures[0]?.pngBytes).toBe(30);

    expect(() =>
      gallery.buildManifest({
        sha: 'not-a-sha',
        branch: 'main',
        dirty: false,
        date: new Date(2026, 11, 23),
        createdAt: '2026-12-23T10:00:00.000Z',
        runDir: `.tmp/visual-history/2026-12-23-${SHA7}`,
        runName: `2026-12-23-${SHA7}`,
        runBase: `2026-12-23-${SHA7}`,
        runSuffix: null,
        engine: 'chromium',
        os: 'Windows 11 Pro',
        platform: 'win32 x64',
        node: 'v26.15.1',
        playwright: '1.65.1',
        matrix: { version: '1', description: 'demo' },
        reports: [],
        captures: [],
      }),
    ).toThrow(Error);
  });

  it('reads/writes latest.json and updates it only after a successful finalize', async () => {
    const gallery = await loadGallery();
    const historyRoot = path.join(
      tempDir('finalize'),
      '.tmp',
      'visual-history',
    );
    mkdirSync(historyRoot, { recursive: true });

    expect(await gallery.readLatestPointer(historyRoot)).toBeNull();

    const oldManifest = manifest({
      runDir: `.tmp/visual-history/2026-12-22-aaaaaaaa`,
      runName: '2026-12-22-aaaaaaaa',
      runBase: '2026-12-22-aaaaaaaa',
      sha: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
      sha7: 'aaaaaaa',
      createdAt: '2026-12-22T10:00:00.000Z',
    });
    const oldPointer = await gallery.writeLatestPointer(
      historyRoot,
      oldManifest,
    );
    expect(oldPointer).toMatchObject({
      schemaVersion: 1,
      runDir: oldManifest.runDir,
      runName: oldManifest.runName,
      engine: oldManifest.engine,
      os: oldManifest.os,
      platform: oldManifest.platform,
      sha: oldManifest.sha,
      sha7: oldManifest.sha7,
      tag: oldManifest.tag,
      createdAt: oldManifest.createdAt,
    });
    expect(
      JSON.parse(readFileSync(path.join(historyRoot, 'latest.json'), 'utf8')),
    ).toEqual(oldPointer);
    expect(await gallery.readLatestPointer(historyRoot)).toEqual(oldPointer);

    const current = manifest({
      createdAt: '2026-12-23T10:00:00.000Z',
    });
    const okDir = path.join(historyRoot, current.runName);
    mkdirSync(okDir, { recursive: true });
    const indexHtml = '<!doctype html><title>visual gallery</title>';
    const pointer = await gallery.finalizeGalleryRun({
      historyRoot,
      runDir: okDir,
      manifest: current,
      indexHtml,
    });
    expect(pointer.runDir).toBe(current.runDir);
    expect(
      JSON.parse(readFileSync(path.join(okDir, 'manifest.json'), 'utf8')),
    ).toEqual(current);
    expect(readFileSync(path.join(okDir, 'index.html'), 'utf8')).toBe(
      indexHtml,
    );
    expect(await gallery.readLatestPointer(historyRoot)).toEqual(pointer);

    const pointerBeforeFailure = readFileSync(
      path.join(historyRoot, 'latest.json'),
      'utf8',
    );
    const failingName = `${current.runName}-2`;
    const failingDir = path.join(historyRoot, failingName);
    mkdirSync(path.join(failingDir, 'index.html'), { recursive: true });
    const failing = manifest({
      runDir: `.tmp/visual-history/${failingName}`,
      runName: failingName,
      runSuffix: '-2',
      createdAt: '2026-12-23T11:00:00.000Z',
    });
    await expect(
      gallery.finalizeGalleryRun({
        historyRoot,
        runDir: failingDir,
        manifest: failing,
        indexHtml: '<!doctype html><title>should fail</title>',
      }),
    ).rejects.toThrow(Error);
    expect(readFileSync(path.join(historyRoot, 'latest.json'), 'utf8')).toBe(
      pointerBeforeFailure,
    );
    expect(await gallery.readLatestPointer(historyRoot)).toEqual(pointer);

    writeFileSync(path.join(historyRoot, 'latest.json'), '{broken', 'utf8');
    expect(await gallery.readLatestPointer(historyRoot)).toBeNull();
  });

  it('selects the previous distinct same-engine/OS run and excludes current', async () => {
    const gallery = await loadGallery();
    const base = manifest({
      createdAt: '2026-12-23T10:00:00.000Z',
    });
    const current = manifest({
      runDir: `.tmp/visual-history/2026-12-23-${SHA7}-2`,
      runName: `2026-12-23-${SHA7}-2`,
      runSuffix: '-2',
      createdAt: '2026-12-23T11:00:00.000Z',
    });
    const older = manifest({
      runDir: `.tmp/visual-history/2026-12-22-${SHA7}`,
      runName: `2026-12-22-${SHA7}`,
      createdAt: '2026-12-22T10:00:00.000Z',
    });
    const otherEngine = manifest({
      runDir: '.tmp/visual-history/2026-12-23-fffffff',
      runName: '2026-12-23-fffffff',
      engine: 'firefox',
      sha: 'ffffffffffffffffffffffffffffffffffffffff',
      sha7: 'fffffff',
      createdAt: '2026-12-23T12:00:00.000Z',
    });
    const otherOs = manifest({
      runDir: '.tmp/visual-history/2026-12-23-eeeeeee',
      runName: '2026-12-23-eeeeeee',
      os: 'macOS 15',
      createdAt: '2026-12-23T12:00:00.000Z',
    });
    const otherPlatform = manifest({
      runDir: '.tmp/visual-history/2026-12-23-ddddddd',
      runName: '2026-12-23-ddddddd',
      platform: 'linux x64',
      createdAt: '2026-12-23T12:00:00.000Z',
    });

    expect(gallery.selectPreviousRun({ runs: [], current })).toBeNull();
    expect(gallery.selectPreviousRun({ runs: [current], current })).toBeNull();
    expect(
      gallery.selectPreviousRun({ runs: [base, current], current }),
    ).toEqual(base);
    expect(
      gallery.selectPreviousRun({ runs: [older, base, current], current }),
    ).toEqual(base);
    expect(
      gallery.selectPreviousRun({
        runs: [older, base, current, otherEngine],
        current,
      }),
    ).toEqual(base);
    expect(
      gallery.selectPreviousRun({
        runs: [base, otherEngine, otherOs, otherPlatform, current],
        current,
      }),
    ).toEqual(base);
    expect(
      gallery.selectPreviousRun({
        runs: [older, base, otherEngine, current],
        current,
      }),
    ).toEqual(base);
    expect(
      gallery.selectPreviousRun({
        runs: [older, otherEngine, otherOs, otherPlatform],
        current,
      }),
    ).toEqual(older);
    expect(
      gallery.selectPreviousRun({ runs: [older, base], current: base }),
    ).toEqual(older);

    const historyRoot = path.join(
      tempDir('previous'),
      '.tmp',
      'visual-history',
    );
    mkdirSync(historyRoot, { recursive: true });
    writeManifestDir(historyRoot, older);
    writeManifestDir(historyRoot, base);
    writeManifestDir(historyRoot, otherEngine);
    const brokenDir = path.join(historyRoot, '2026-12-23-bbbbbbb');
    mkdirSync(brokenDir, { recursive: true });
    writeFileSync(path.join(brokenDir, 'manifest.json'), '{oops', 'utf8');
    writeFileSync(
      path.join(historyRoot, 'latest.json'),
      JSON.stringify({ runDir: base.runDir }),
      'utf8',
    );

    expect(
      await gallery.findPreviousRun({ historyRoot, current: base }),
    ).toEqual(older);

    writeManifestDir(historyRoot, current);
    expect(await gallery.findPreviousRun({ historyRoot, current })).toEqual(
      base,
    );
    expect(
      await gallery.findPreviousRun({
        historyRoot,
        current: {
          runDir: '.tmp/visual-history/2026-12-23-ccccccc',
          engine: 'webkit',
          os: base.os,
          platform: base.platform,
        },
      }),
    ).toBeNull();
    expect(
      await gallery.findPreviousRun({
        historyRoot: path.join(tempDir('missing-history'), 'nope'),
        current,
      }),
    ).toBeNull();
  });
});

describe('S27 gallery HTML', () => {
  it('renders self-contained escaped latest-vs-previous HTML with relative PNGs', async () => {
    const gallery = await loadGallery();
    const currentDemoReport = report({
      id: 'demo',
      title: 'Demo <img src=x onerror=alert(1)>',
      output: {
        path: 'reports/demo.html',
        sha256: '0123456789abcdef'.repeat(4),
        bytes: 456,
      },
    });
    const previousDemoReport = report({
      id: 'demo',
      title: 'Demo previous',
      output: {
        path: 'reports/demo.html',
        sha256: 'fedcba9876543210'.repeat(4),
        bytes: 400,
      },
    });
    const current = manifest({
      tag: '<script>alert("cur")</script> & current',
      runDir: `.tmp/visual-history/2026-12-23-${SHA7}`,
      runName: `2026-12-23-${SHA7}`,
      reports: [currentDemoReport],
      captures: [
        capture({
          id: 'demo-default',
          reportId: 'demo',
          repro: 'Open demo; click button[data-filter-status="failed"]',
          png: 'captures/demo-default.png',
        }),
        capture({
          id: 'demo-mobile-390',
          reportId: 'demo',
          state: 'mobile-390',
          viewport: { width: 390, height: 844 },
          repro: 'Set viewport 390x844',
          png: 'captures/demo-mobile-390.png',
        }),
      ],
    });
    const previous = manifest({
      tag: 'previous <b>tag</b>',
      createdAt: '2026-12-22T10:00:00.000Z',
      runDir: '.tmp/visual-history/2026-12-22-aaaaaaaa',
      runName: '2026-12-22-aaaaaaaa',
      runBase: '2026-12-22-aaaaaaaa',
      reports: [previousDemoReport],
      captures: [
        capture({
          id: 'demo-default',
          reportId: 'demo',
          png: 'captures/demo-default.png',
        }),
        capture({
          id: 'demo-mobile-390',
          reportId: 'demo',
          state: 'mobile-390',
          viewport: { width: 390, height: 844 },
          png: 'captures/demo-mobile-390.png',
        }),
      ],
    });
    const compare: CompareReport = {
      schemaVersion: 1,
      engine: current.engine,
      os: current.os,
      platform: current.platform,
      latestRun: current.runDir,
      previousRun: previous.runDir,
      captures: [
        {
          captureId: 'demo-default',
          reportId: 'demo',
          state: 'default',
          status: 'changed',
          summary: gallery.summarizeDiff({
            width: 1440,
            height: 900,
            changedPixels: 1800,
            bbox: { x: 1, y: 2, width: 30, height: 40 },
          }),
          diffPng: 'diffs/demo-default.png',
        },
      ],
    };

    const input: RenderGalleryInput = { current, previous, compare };
    const html = gallery.renderGalleryHtml(input);

    expect(html).toMatch(/<!doctype html>/i);
    expect(html).toMatch(/<style\b/i);
    expect(html).not.toMatch(/<script\b/i);
    expect(html).not.toMatch(/<link\b/i);
    expect(html).not.toMatch(/https?:\/\//i);
    expect(html).not.toMatch(/@import/i);
    expect(html).not.toMatch(
      /\b(?:src|href)\s*=\s*["'](?:file:|\/\/|\/|[A-Za-z]:)/i,
    );
    expect(html).not.toContain(repoRoot);
    expect(html).not.toContain('file://');

    expect(html).toContain(
      '&lt;script&gt;alert(&quot;cur&quot;)&lt;/script&gt; &amp; current',
    );
    expect(html).toContain('previous &lt;b&gt;tag&lt;/b&gt;');
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
    expect(html).not.toContain('<img src=x');
    expect(html).not.toMatch(/<script>alert/);

    expect(html).toContain('captures/demo-default.png');
    expect(html).toContain('captures/demo-mobile-390.png');
    expect(html).toContain('../2026-12-22-aaaaaaaa/captures/demo-default.png');
    expect(html).toContain(
      '../2026-12-22-aaaaaaaa/captures/demo-mobile-390.png',
    );
    expect(html).toContain('diffs/demo-default.png');
    expect(html).toContain('1440');
    expect(html).toContain('900');
    expect(html).toContain('390');
    expect(html).toContain('844');
    expect(html).toContain('light');
    expect(html).toContain('0123456789abcdef');
    expect(html).toContain('fedcba9876543210');
    expect(html).toContain('Open demo');
    expect(html).toContain('Set viewport 390x844');
  });

  it('degrades cleanly without a previous run or matching previous captures', async () => {
    const gallery = await loadGallery();
    const current = manifest({
      runDir: `.tmp/visual-history/2026-12-23-${SHA7}`,
      runName: `2026-12-23-${SHA7}`,
      captures: [
        capture({
          id: 'demo-default',
          reportId: 'demo',
          png: 'captures/demo-default.png',
        }),
        capture({
          id: 'demo-mobile-390',
          reportId: 'demo',
          state: 'mobile-390',
          viewport: { width: 390, height: 844 },
          png: 'captures/demo-mobile-390.png',
        }),
      ],
    });

    const noPrevious = gallery.renderGalleryHtml({ current, previous: null });
    expect(noPrevious).toContain('captures/demo-default.png');
    expect(noPrevious).toContain('captures/demo-mobile-390.png');
    expect(noPrevious).not.toContain('../');
    expect(noPrevious).not.toContain('diffs/');
    expect(noPrevious).not.toMatch(/<script\b/i);
    expect(noPrevious).not.toContain('2026-12-22-aaaaaaaa');

    const previousPartial = manifest({
      createdAt: '2026-12-22T10:00:00.000Z',
      runDir: '.tmp/visual-history/2026-12-22-aaaaaaaa',
      runName: '2026-12-22-aaaaaaaa',
      runBase: '2026-12-22-aaaaaaaa',
      captures: [
        capture({
          id: 'demo-default',
          reportId: 'demo',
          png: 'captures/demo-default.png',
        }),
      ],
    });
    const partialHtml = gallery.renderGalleryHtml({
      current,
      previous: previousPartial,
    });
    expect(partialHtml).toContain('captures/demo-default.png');
    expect(partialHtml).toContain('captures/demo-mobile-390.png');
    expect(partialHtml).toContain(
      '../2026-12-22-aaaaaaaa/captures/demo-default.png',
    );
    expect(partialHtml).not.toContain(
      '../2026-12-22-aaaaaaaa/captures/demo-mobile-390.png',
    );
  });
});

describe('S27 compare guards and diff statistics', () => {
  it('accepts same-engine/OS/platform pairs including same-sha runs and rejects mismatches', async () => {
    const gallery = await loadGallery();
    const previous = manifest();
    const current = manifest({
      runDir: `.tmp/visual-history/2026-12-23-${SHA7}-2`,
      runName: `2026-12-23-${SHA7}-2`,
      runSuffix: '-2',
    });

    expect(() => gallery.validateComparePair(current, previous)).not.toThrow();
    expect(() =>
      gallery.validateComparePair(current, { ...previous, engine: 'firefox' }),
    ).toThrow(/engine/i);
    expect(() =>
      gallery.validateComparePair(current, { ...previous, os: 'macOS 15' }),
    ).toThrow(/os|platform/i);
    expect(() =>
      gallery.validateComparePair(current, {
        ...previous,
        platform: 'linux x64',
      }),
    ).toThrow(/platform/i);
  });

  it('summarizes changed pixels, percentage and bounding box with bounds checks', async () => {
    const gallery = await loadGallery();
    expect(
      gallery.summarizeDiff({
        width: 100,
        height: 50,
        changedPixels: 0,
        bbox: null,
      }),
    ).toEqual({
      width: 100,
      height: 50,
      totalPixels: 5000,
      changedPixels: 0,
      changedPercent: 0,
      bbox: null,
    });

    const changed = gallery.summarizeDiff({
      width: 100,
      height: 100,
      changedPixels: 25,
      bbox: { x: 1, y: 2, width: 3, height: 4 },
    });
    expect(changed.totalPixels).toBe(10_000);
    expect(changed.changedPixels).toBe(25);
    expect(changed.changedPercent).toBe(0.25);
    expect(changed.bbox).toEqual({ x: 1, y: 2, width: 3, height: 4 });

    expect(
      gallery.summarizeDiff({
        width: 3,
        height: 1,
        changedPixels: 1,
        bbox: { x: 0, y: 0, width: 1, height: 1 },
      }).changedPercent,
    ).toBeCloseTo(33.333333, 1);

    for (const invalid of [
      { width: 0, height: 1, changedPixels: 0, bbox: null },
      { width: 1, height: 0, changedPixels: 0, bbox: null },
      { width: 10, height: 10, changedPixels: -1, bbox: null },
      { width: 10, height: 10, changedPixels: 101, bbox: null },
      {
        width: 10,
        height: 10,
        changedPixels: Number.NaN,
        bbox: null,
      },
    ]) {
      expect(() => gallery.summarizeDiff(invalid)).toThrow(Error);
    }
  });
});

describe('S27 CLI contract', () => {
  it('parses tag/compare/help options and rejects invalid arguments', async () => {
    const gallery = await loadGallery();
    expect(gallery.parseGalleryArgs([])).toEqual({
      help: false,
      tag: null,
      compare: null,
    });
    expect(gallery.parseGalleryArgs(['--tag', 's27'])).toEqual({
      help: false,
      tag: 's27',
      compare: null,
    });
    expect(
      gallery.parseGalleryArgs(['--tag=  s27  ', '--compare', '../prev-run']),
    ).toEqual({
      help: false,
      tag: 's27',
      compare: '../prev-run',
    });
    expect(gallery.parseGalleryArgs(['--compare=../prev'])).toEqual({
      help: false,
      tag: null,
      compare: '../prev',
    });
    expect(gallery.parseGalleryArgs(['--help'])).toEqual({
      help: true,
      tag: null,
      compare: null,
    });
    expect(gallery.parseGalleryArgs(['-h'])).toEqual({
      help: true,
      tag: null,
      compare: null,
    });

    for (const args of [
      ['--bogus'],
      ['positional'],
      ['--tag'],
      ['--tag', ''],
      ['--tag', '   '],
      ['--tag', '--compare', 'x'],
      ['--compare'],
      ['--compare', ''],
      ['--compare', '--tag', 's27'],
    ]) {
      expect(() => gallery.parseGalleryArgs(args), args.join(' ')).toThrow(
        Error,
      );
    }
    expect(() => gallery.parseGalleryArgs(['--bogus'])).toThrow(
      /unknown argument/i,
    );
    expect(() => gallery.parseGalleryArgs(['--tag'])).toThrow(/--tag/);
    expect(() => gallery.parseGalleryArgs(['--compare'])).toThrow(/--compare/);
  });

  it('fails clearly when the built CLI is missing and never auto-builds', async () => {
    const gallery = await loadGallery();
    const root = tempDir('built-cli');
    const missing = path.join(root, 'dist', 'cli.js');
    expect(() => gallery.assertBuiltCli(missing)).toThrow(/npm run build/);
    expect(() => gallery.assertBuiltCli(missing)).toThrow(/cli\.js/i);
    expect(existsSync(path.join(root, 'dist'))).toBe(false);

    mkdirSync(missing, { recursive: true });
    expect(() => gallery.assertBuiltCli(missing)).toThrow(/npm run build/);
    rmSync(missing, { recursive: true, force: true });

    mkdirSync(path.dirname(missing), { recursive: true });
    writeFileSync(missing, '#!/usr/bin/env node\n', 'utf8');
    expect(gallery.assertBuiltCli(missing)).toBe(missing);
  });

  it(
    'prints help and usage without touching history',
    async () => {
      const before = historySnapshot();
      const result = runScript(['--help']);
      expect(result.error).toBeUndefined();
      expect(result.status, output(result)).toBe(0);
      const text = output(result);
      expect(text).toMatch(/visual:gallery/);
      expect(text).toMatch(/--tag/);
      expect(text).toMatch(/--compare/);
      expect(text).toMatch(/--help|usage/i);
      expect(historySnapshot()).toEqual(before);

      const gallery = await loadGallery();
      expect(gallery.GALLERY_USAGE).toMatch(/npm run visual:gallery/);
      expect(gallery.GALLERY_USAGE).toMatch(/--tag/);
      expect(gallery.GALLERY_USAGE).toMatch(/--compare/);
    },
    TEST_TIMEOUT_MS,
  );

  it(
    'rejects invalid CLI arguments without creating history output',
    () => {
      const before = historySnapshot();
      const cases: [string[], RegExp][] = [
        [['--bogus'], /unknown argument/i],
        [['--tag'], /--tag/],
        [['--compare'], /--compare/],
        [['positional'], /unknown argument/i],
      ];
      for (const [args, pattern] of cases) {
        const result = runScript(args);
        expect(result.error, args.join(' ')).toBeUndefined();
        expect(result.status, output(result)).not.toBe(0);
        expect(output(result), args.join(' ')).toMatch(pattern);
      }
      expect(historySnapshot()).toEqual(before);
    },
    TEST_TIMEOUT_MS,
  );
});

describe('S27 manifest validation and path containment', () => {
  it('skips malformed history manifests and picks the valid newer run', async () => {
    const gallery = await loadGallery();
    const historyRoot = path.join(
      tempDir('malformed-history'),
      '.tmp',
      'visual-history',
    );
    mkdirSync(historyRoot, { recursive: true });
    const current = namedManifest(`2026-12-23-${SHA7}-4`, {
      runSuffix: '-4',
      createdAt: '2026-12-23T12:00:00.000Z',
    });
    const older = namedManifest(`2026-12-22-${SHA7}`, {
      createdAt: '2026-12-22T10:00:00.000Z',
    });
    const newer = namedManifest(`2026-12-23-${SHA7}`, {
      createdAt: '2026-12-23T09:00:00.000Z',
    });
    writeManifestDir(historyRoot, older);
    writeManifestDir(historyRoot, newer);

    writeRawManifest(
      historyRoot,
      '2026-12-23-baddate',
      namedManifest('2026-12-23-baddate', { createdAt: 'not-a-date' }),
    );
    writeRawManifest(historyRoot, '2026-12-23-nullcap', {
      ...namedManifest('2026-12-23-nullcap', {
        createdAt: '2026-12-23T10:10:00.000Z',
      }),
      captures: [null],
    });
    writeRawManifest(historyRoot, '2026-12-23-badrep', {
      ...namedManifest('2026-12-23-badrep', {
        createdAt: '2026-12-23T10:20:00.000Z',
      }),
      reports: [{}],
    });
    const noSchema = namedManifest('2026-12-23-noschema', {
      createdAt: '2026-12-23T10:30:00.000Z',
    });
    delete (noSchema as Partial<RunManifest>).schemaVersion;
    writeRawManifest(historyRoot, '2026-12-23-noschema', noSchema);
    const missingField = namedManifest('2026-12-23-missing', {
      createdAt: '2026-12-23T10:40:00.000Z',
    }) as unknown as Record<string, unknown>;
    delete missingField.matrix;
    writeRawManifest(historyRoot, '2026-12-23-missing', missingField);

    expect(await gallery.findPreviousRun({ historyRoot, current })).toEqual(
      newer,
    );
  });

  it('selectPreviousRun skips invalid entries and dates with deterministic ties', async () => {
    const gallery = await loadGallery();
    const current = namedManifest(`2026-12-23-${SHA7}-3`, {
      createdAt: '2026-12-23T12:00:00.000Z',
    });
    const valid = namedManifest(`2026-12-23-${SHA7}`, {
      createdAt: '2026-12-23T09:00:00.000Z',
    });
    const older = namedManifest(`2026-12-22-${SHA7}`, {
      createdAt: '2026-12-22T09:00:00.000Z',
    });
    const invalidDate = namedManifest('2026-12-23-aaaaaaa', {
      createdAt: 'not-a-date',
    });
    const malformedNewest = {
      ...namedManifest('2026-12-23-bbbbbbb', {
        createdAt: '2026-12-23T11:59:00.000Z',
      }),
      captures: [null],
    } as unknown as RunManifest;

    expect(
      gallery.selectPreviousRun({
        runs: [invalidDate, malformedNewest, valid, older],
        current,
      }),
    ).toEqual(valid);

    const tieA = namedManifest('2026-12-23-ccccccc', {
      createdAt: '2026-12-23T10:00:00.000Z',
    });
    const tieB = namedManifest('2026-12-23-ddddddd', {
      createdAt: '2026-12-23T10:00:00.000Z',
    });
    const first = gallery.selectPreviousRun({ runs: [tieA, tieB], current });
    const second = gallery.selectPreviousRun({ runs: [tieB, tieA], current });
    expect(first).toEqual(second);
    expect(first?.runName).toBe(tieB.runName);
  });

  it('rejects and skips capture png paths that escape captures/', async () => {
    const gallery = await loadGallery();
    const root = tempDir('png-traversal');
    const historyRoot = path.join(root, '.tmp', 'visual-history');
    mkdirSync(historyRoot, { recursive: true });
    const current = namedManifest(`2026-12-23-${SHA7}-2`, {
      createdAt: '2026-12-23T12:00:00.000Z',
    });
    const valid = namedManifest(`2026-12-22-${SHA7}`, {
      createdAt: '2026-12-22T09:00:00.000Z',
    });
    writeManifestDir(historyRoot, valid);

    const badPaths = [
      '../../outside.png',
      '../outside.png',
      '/abs/outside.png',
      'C:/outside.png',
      'other/outside.png',
      'captures\\outside.png',
      'captures/../outside.png',
      'captures/sub/outside.png',
      'captures/outside.jpg',
      'captures/\u0000outside.png',
    ];
    let index = 0;
    for (const badPng of badPaths) {
      index += 1;
      const name = `2026-12-23-bad${String(index).padStart(3, '0')}`;
      const badManifest = namedManifest(name, {
        createdAt: `2026-12-23T10:${String(index).padStart(2, '0')}:00.000Z`,
        captures: [capture({ png: badPng })],
      });
      const badDir = writeRawManifest(historyRoot, name, badManifest);
      await expect(gallery.readRunManifest(badDir), badPng).rejects.toThrow(
        /invalid manifest/i,
      );
    }
    expect(await gallery.findPreviousRun({ historyRoot, current })).toEqual(
      valid,
    );

    const validDir = writeRawManifest(
      root,
      'valid-compare',
      namedManifest(`2026-12-23-${SHA7}`),
    );
    expect(await gallery.readRunManifest(validDir)).toMatchObject({
      runName: `2026-12-23-${SHA7}`,
    });
  });

  it('rejects symlinked capture files that resolve outside the run directory', async (context) => {
    const gallery = await loadGallery();
    const root = tempDir('symlink-capture');
    const outsideDir = path.join(root, 'outside');
    mkdirSync(outsideDir, { recursive: true });
    const outsideFile = path.join(outsideDir, 'secret.png');
    writeFileSync(outsideFile, 'outside-bytes', 'utf8');
    const historyRoot = path.join(root, '.tmp', 'visual-history');
    mkdirSync(historyRoot, { recursive: true });
    const runName = `2026-12-23-${SHA7}`;
    const runDir = path.join(historyRoot, runName);
    mkdirSync(path.join(runDir, 'captures'), { recursive: true });
    writeFileSync(
      path.join(runDir, 'manifest.json'),
      `${JSON.stringify(namedManifest(runName), null, 2)}\n`,
      'utf8',
    );
    const linkPath = path.join(runDir, 'captures', 'demo-default.png');
    try {
      symlinkSync(outsideFile, linkPath, 'file');
    } catch (error) {
      const code =
        error && typeof error === 'object' && 'code' in error
          ? (error as { code?: unknown }).code
          : undefined;
      if (code === 'EPERM' || code === 'EACCES' || code === 'ENOSYS') {
        context.skip();
        return;
      }
      throw error;
    }

    await expect(gallery.readRunManifest(runDir)).rejects.toThrow(
      /invalid manifest|escape/i,
    );
    expect(
      await gallery.findPreviousRun({
        historyRoot,
        current: namedManifest(`2026-12-23-${SHA7}-2`, {
          createdAt: '2026-12-23T12:00:00.000Z',
        }),
      }),
    ).toBeNull();
  });

  it('rejects runName traversal and runDir/runName mismatches', async () => {
    const gallery = await loadGallery();
    const root = tempDir('runname-guards');
    const badNameDir = writeRawManifest(root, 'bad-runname', {
      ...namedManifest(`2026-12-23-${SHA7}`),
      runName: '../outside',
      runDir: '.tmp/visual-history/../outside',
    });
    await expect(gallery.readRunManifest(badNameDir)).rejects.toThrow(
      /invalid manifest/i,
    );

    const mismatchDir = writeRawManifest(root, 'mismatch-run', {
      ...namedManifest(`2026-12-23-${SHA7}`),
      runDir: '.tmp/visual-history/2026-12-23-aaaaaaaa',
    });
    await expect(gallery.readRunManifest(mismatchDir)).rejects.toThrow(
      /invalid manifest/i,
    );

    const slashDir = writeRawManifest(root, 'slash-run', {
      ...namedManifest(`2026-12-23-${SHA7}`),
      runName: 'nested/name',
    });
    await expect(gallery.readRunManifest(slashDir)).rejects.toThrow(
      /invalid manifest/i,
    );

    const historyRoot = path.join(root, '.tmp', 'visual-history');
    mkdirSync(historyRoot, { recursive: true });
    writeRawManifest(
      historyRoot,
      '2026-12-23-other',
      namedManifest(`2026-12-23-${SHA7}`, {
        createdAt: '2026-12-23T11:00:00.000Z',
      }),
    );
    expect(
      await gallery.findPreviousRun({
        historyRoot,
        current: namedManifest(`2026-12-23-${SHA7}-2`, {
          createdAt: '2026-12-23T12:00:00.000Z',
        }),
      }),
    ).toBeNull();
  });

  it('never emits escaping gallery links and degrades malformed previous data', async () => {
    const gallery = await loadGallery();
    const current = namedManifest(`2026-12-23-${SHA7}`, {
      createdAt: '2026-12-23T12:00:00.000Z',
    });
    const unsafePrevious = {
      ...namedManifest('2026-12-23-31f10ac'),
      runName: '../../outside',
      runDir: '.tmp/visual-history/../../outside',
    } as RunManifest;
    const maliciousCompare: CompareReport = {
      schemaVersion: 1,
      engine: current.engine,
      os: current.os,
      platform: current.platform,
      latestRun: current.runDir,
      previousRun: '.tmp/visual-history/../../outside',
      captures: [
        {
          captureId: 'demo-default',
          reportId: 'demo',
          state: 'default',
          status: 'changed',
          summary: null,
          diffPng: '../../outside.png',
        },
      ],
    };
    const html = gallery.renderGalleryHtml({
      current,
      previous: unsafePrevious,
      compare: maliciousCompare,
    });
    expect(html).toContain('No previous');
    expect(html).not.toMatch(/\b(?:src|href)="[^"]*(?:\.\.\/|[A-Za-z]:|\\\\)/);
    expect(html).not.toContain('<img src="../../outside.png"');

    const unsafeCurrent = namedManifest(`2026-12-23-${SHA7}`, {
      captures: [capture({ png: '../../outside.png' })],
    });
    const unsafeCurrentHtml = gallery.renderGalleryHtml({
      current: unsafeCurrent,
    });
    expect(unsafeCurrentHtml).not.toMatch(/\bsrc="[^"]*\.\.\/outside/);

    const malformedPrevious = {
      ...namedManifest('2026-12-22-aaaaaaaa'),
      captures: [null],
    } as unknown as RunManifest;
    expect(() =>
      gallery.renderGalleryHtml({ current, previous: malformedPrevious }),
    ).not.toThrow();
  });

  it('rejects a malformed explicit --compare manifest before creating a run', () => {
    const root = tempDir('compare-malformed');
    const badManifest = {
      ...namedManifest(`2026-12-23-${SHA7}`, {
        captures: [capture({ png: '../../outside.png' })],
      }),
    } as Record<string, unknown>;
    delete badManifest.schemaVersion;
    const badDir = writeRawManifest(root, 'bad-compare', badManifest);
    const before = historySnapshot();
    const result = runScript(['--compare', badDir]);
    expect(result.error).toBeUndefined();
    expect(result.status, output(result)).toBe(1);
    expect(output(result)).toMatch(/invalid manifest\.json/i);
    expect(historySnapshot()).toEqual(before);
  });
});
