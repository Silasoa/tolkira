import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

type HousekeepingModule =
  typeof import('../../scripts/release-housekeeping.mjs');
type HousekeepingReportInput = Parameters<
  HousekeepingModule['buildHousekeepingReport']
>[0];

let modulePromise: Promise<HousekeepingModule> | undefined;

function loadModule(): Promise<HousekeepingModule> {
  modulePromise ??= import('../../scripts/release-housekeeping.mjs');
  return modulePromise;
}

const repoFile = (relative: string): string =>
  fileURLToPath(new URL(`../../${relative}`, import.meta.url));

const readRepoFile = (relative: string): string =>
  readFileSync(repoFile(relative), 'utf8');

// Minimal valid tarball payload matching scripts/package-check.mjs required
// files and package.json `files` allowlist, so only deliberate violations or
// size growth can trigger findings.
const CLEAN_TARBALL: readonly string[] = [
  'package.json',
  'README.md',
  'LICENSE',
  'THIRD-PARTY-NOTICES.md',
  'llms.txt',
  'DESIGN.md',
  'SECURITY.md',
  'GLOSSARY.md',
  'docs/README.md',
  'docs/AGENT-INTERFACE.md',
  'dist/index.js',
  'dist/index.d.ts',
  'dist/cli.js',
  'dist/cli/args.d.ts',
  'dist/cli/execute.d.ts',
  'dist/cli/logo.d.ts',
  'dist/cli/paths.d.ts',
  'dist/cli/plan.d.ts',
  'dist/compat/cucumber-html-reporter.js',
  'dist/compat/cucumber-html-reporter.cjs',
  'dist/compat/cucumber-html-reporter.d.ts',
  'dist/compat/cucumber-html-reporter.d.cts',
];

const cleanReportInput = (): HousekeepingReportInput => ({
  trackedFiles: ['src/index.ts', 'docs/PRODUCT.md', 'package.json'],
  rootDirs: ['src', 'test', 'docs', 'scripts'],
  tarballEntries: CLEAN_TARBALL,
  tarballBytes: 100_000,
  baselineTarballBytes: 100_000,
});

function releaseSections(text: string): string {
  const lines = text.split(/\r?\n/);
  const sections: string[] = [];
  let current: string[] | undefined;
  let currentLevel = 0;
  for (const line of lines) {
    const heading = /^(#{1,6})\s+(.*)$/.exec(line);
    if (heading) {
      const level = heading[1]?.length ?? 6;
      const title = heading[2] ?? '';
      if (current && level <= currentLevel) {
        sections.push(current.join('\n'));
        current = undefined;
      }
      if (/release/i.test(title) && !current) {
        current = [line];
        currentLevel = level;
        continue;
      }
    }
    current?.push(line);
  }
  if (current) sections.push(current.join('\n'));
  return sections.join('\n');
}

describe('FORBIDDEN_TOOL_DIRS and findForbiddenToolPaths', () => {
  it('lists the AI/agent workspace directories', async () => {
    const { FORBIDDEN_TOOL_DIRS } = await loadModule();
    expect(Array.isArray(FORBIDDEN_TOOL_DIRS)).toBe(true);
    expect(FORBIDDEN_TOOL_DIRS.length).toBeGreaterThan(0);
    for (const dir of [
      '.impeccable',
      '.openchamber',
      '.claude',
      '.codex',
      '.cursor',
      '.opencode',
    ]) {
      expect(FORBIDDEN_TOOL_DIRS).toContain(dir);
    }
  });

  it('flags offending root and nested segments while ignoring fixtures and clean paths', async () => {
    const { findForbiddenToolPaths } = await loadModule();
    const input = [
      '.impeccable/surfaces/report.md',
      'src/foo/.claude/x',
      'src/index.ts',
      'test/fixtures/.impeccable/note.md',
    ];
    expect(findForbiddenToolPaths(input)).toEqual([
      '.impeccable/surfaces/report.md',
      'src/foo/.claude/x',
    ]);
  });

  it('returns sorted unique input paths even when segments repeat', async () => {
    const { findForbiddenToolPaths } = await loadModule();
    const input = [
      'src/z/.opencode/b.ts',
      'src/a/.codex/a.ts',
      'src/z/.opencode/b.ts',
      '.cursor',
      'src/z/.opencode/.claude/c.ts',
    ];
    expect(findForbiddenToolPaths(input)).toEqual([
      '.cursor',
      'src/a/.codex/a.ts',
      'src/z/.opencode/.claude/c.ts',
      'src/z/.opencode/b.ts',
    ]);
  });

  it('matches whole path segments only, not lookalike names', async () => {
    const { findForbiddenToolPaths } = await loadModule();
    expect(
      findForbiddenToolPaths([
        'src/.claude-backup/x.ts',
        'docs/my.impeccable.md',
        '.impeccable-notes/readme.md',
        'test/fixtures/nested/.codex/sample.json',
      ]),
    ).toEqual([]);
  });

  it('returns an empty array for an empty or clean input', async () => {
    const { findForbiddenToolPaths } = await loadModule();
    expect(findForbiddenToolPaths([])).toEqual([]);
    expect(findForbiddenToolPaths(['README.md', 'scripts/foo.mjs'])).toEqual(
      [],
    );
  });
});

describe('findRootCollisions and findUnexpectedRootDirs', () => {
  it('flags only a root PRODUCT.md as a duplicate of docs/PRODUCT.md', async () => {
    const { findRootCollisions } = await loadModule();
    expect(
      findRootCollisions(['docs/PRODUCT.md', 'README.md', 'src/index.ts']),
    ).toEqual([]);
    expect(
      findRootCollisions(['packages/PRODUCT.md', 'sub/PRODUCT.md']),
    ).toEqual([]);

    const findings = findRootCollisions(['PRODUCT.md', 'docs/PRODUCT.md']);
    expect(findings).toHaveLength(1);
    expect(findings[0]).toContain('PRODUCT.md');
    expect(findings[0]).toContain('docs/PRODUCT.md');
  });

  it('accepts the standard repository root directories', async () => {
    const { findUnexpectedRootDirs } = await loadModule();
    expect(
      findUnexpectedRootDirs([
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
      ]),
    ).toEqual([]);
  });

  it('flags unexpected non-dot root directories and ignores dot-directories', async () => {
    const { findUnexpectedRootDirs } = await loadModule();
    const weird = 'UsersYourSystemAppDataLocalTempopencodemdit-check';
    const findings = findUnexpectedRootDirs([
      'src',
      'test',
      weird,
      '.git',
      '.github',
      '.tmp',
      '.vitest',
      '.custom-local-cache',
      '.claude',
    ]);
    expect(findings).toHaveLength(1);
    expect(findings[0]).toContain(weird);

    expect(findUnexpectedRootDirs(['.git', '.github', '.custom'])).toEqual([]);
    const multiple = findUnexpectedRootDirs([
      'temp-junk',
      'src',
      'scratch-out',
    ]);
    expect(multiple).toHaveLength(2);
  });
});

describe('checkTarballHousekeeping', () => {
  it('accepts a clean tarball at 1.0x and exactly 1.10x default growth', async () => {
    const { checkTarballHousekeeping } = await loadModule();
    expect(
      checkTarballHousekeeping({
        entries: CLEAN_TARBALL,
        bytes: 100_000,
        baselineBytes: 100_000,
      }),
    ).toEqual([]);
    expect(
      checkTarballHousekeeping({
        entries: CLEAN_TARBALL,
        bytes: 110_000,
        baselineBytes: 100_000,
      }),
    ).toEqual([]);
    // npm pack entries may carry a `package/` prefix.
    expect(
      checkTarballHousekeeping({
        entries: CLEAN_TARBALL.map((entry) => `package/${entry}`),
        bytes: 100_000,
        baselineBytes: 100_000,
      }),
    ).toEqual([]);
  });

  it('flags growth just above 1.10 with ratio and percentages in the message', async () => {
    const { checkTarballHousekeeping } = await loadModule();
    const findings = checkTarballHousekeeping({
      entries: CLEAN_TARBALL,
      bytes: 110_001,
      baselineBytes: 100_000,
    });
    expect(findings.length).toBeGreaterThan(0);
    const joined = findings.join('\n');
    expect(joined).toMatch(/growth|size/i);
    expect(joined).toContain('%');
  });

  it('honours a custom maxGrowthRatio at its exact boundary', async () => {
    const { checkTarballHousekeeping } = await loadModule();
    expect(
      checkTarballHousekeeping({
        entries: CLEAN_TARBALL,
        bytes: 125_000,
        baselineBytes: 100_000,
        maxGrowthRatio: 1.25,
      }),
    ).toEqual([]);
    expect(
      checkTarballHousekeeping({
        entries: CLEAN_TARBALL,
        bytes: 125_001,
        baselineBytes: 100_000,
        maxGrowthRatio: 1.25,
      }).length,
    ).toBeGreaterThan(0);
  });

  it('skips the size comparison when baselineBytes is zero', async () => {
    const { checkTarballHousekeeping } = await loadModule();
    expect(
      checkTarballHousekeeping({
        entries: CLEAN_TARBALL,
        bytes: 50_000_000,
        baselineBytes: 0,
      }),
    ).toEqual([]);
  });

  it.each([
    ['source map', 'dist/index.js.map', '.map'],
    ['prefixed source map', 'package/dist/index.js.map', '.map'],
    ['openspec directory', 'openspec/config.yaml', 'openspec/'],
    ['scripts directory', 'scripts/release-housekeeping.mjs', 'scripts/'],
    ['node_modules directory', 'node_modules/dep/index.js', 'node_modules/'],
    ['github metadata', '.github/workflows/release.yml', '.github/'],
    ['test directory', 'test/foo.test.ts', 'test/'],
    ['src directory', 'src/index.ts', 'src/'],
    ['tool workspace', '.impeccable/surfaces/report.md', '.impeccable'],
    ['root PRODUCT.md', 'PRODUCT.md', 'PRODUCT.md'],
  ])('flags forbidden tarball content: %s', async (_label, entry, token) => {
    const { checkTarballHousekeeping } = await loadModule();
    const findings = checkTarballHousekeeping({
      entries: [...CLEAN_TARBALL, entry],
      bytes: 100_000,
      baselineBytes: 100_000,
    });
    expect(findings.length).toBeGreaterThan(0);
    expect(findings.some((finding) => finding.includes(token))).toBe(true);
  });

  it('reports content and size findings together', async () => {
    const { checkTarballHousekeeping } = await loadModule();
    const findings = checkTarballHousekeeping({
      entries: [...CLEAN_TARBALL, 'dist/extra.js.map'],
      bytes: 200_000,
      baselineBytes: 100_000,
    });
    expect(findings.some((finding) => finding.includes('.map'))).toBe(true);
    expect(findings.some((finding) => finding.includes('%'))).toBe(true);
  });
});

describe('buildHousekeepingReport', () => {
  it('returns ok with empty findings and a summary with entry count and bytes', async () => {
    const { buildHousekeepingReport } = await loadModule();
    const report = buildHousekeepingReport(cleanReportInput());
    expect(report.ok).toBe(true);
    expect(report.findings).toEqual([]);
    expect(report.ok).toBe(report.findings.length === 0);
    expect(report.summary).toContain(String(CLEAN_TARBALL.length));
    expect(report.summary).toMatch(/100[.,\s]?000/);
  });

  it('aggregates tracked, root-dir, tarball-content and size findings', async () => {
    const { buildHousekeepingReport } = await loadModule();
    const input: HousekeepingReportInput = {
      trackedFiles: ['.impeccable/surfaces/report.md', 'PRODUCT.md'],
      rootDirs: ['src', 'weird-tool-output'],
      tarballEntries: [...CLEAN_TARBALL, 'dist/index.js.map'],
      tarballBytes: 150_000,
      baselineTarballBytes: 100_000,
    };
    const report = buildHousekeepingReport(input);
    expect(report.ok).toBe(false);
    expect(report.ok).toBe(report.findings.length === 0);
    expect(report.findings.length).toBeGreaterThanOrEqual(4);
    const joined = report.findings.join('\n');
    expect(joined).toContain('.impeccable');
    expect(joined).toContain('PRODUCT.md');
    expect(joined).toContain('weird-tool-output');
    expect(joined).toContain('.map');
    expect(joined).toContain('%');
    expect(report.summary).toContain(String(input.tarballEntries.length));
  });

  it('forwards maxGrowthRatio to the tarball size check', async () => {
    const { buildHousekeepingReport } = await loadModule();
    const report = buildHousekeepingReport({
      ...cleanReportInput(),
      tarballBytes: 180_000,
      maxGrowthRatio: 2,
    });
    expect(report.ok).toBe(true);
    expect(report.findings).toEqual([]);
  });
});

describe('release housekeeping repository contracts', () => {
  it('scripts/check-hygiene.mjs forbids tool workspace paths via shared rule', () => {
    const hygiene = readRepoFile('scripts/check-hygiene.mjs');
    expect(hygiene).toContain('FORBIDDEN_TOOL_DIRS');
    expect(hygiene).not.toMatch(/\/\*\s*\.impeccable/);
  });

  it('.gitignore ignores .impeccable/', () => {
    const gitignore = readRepoFile('.gitignore');
    expect(gitignore).toMatch(/^\.impeccable\/$/m);
  });

  it('removes root PRODUCT.md and tracks no .impeccable files', () => {
    expect(existsSync(repoFile('PRODUCT.md'))).toBe(false);
    const tracked = execFileSync('git', ['ls-files', '-z'], {
      encoding: 'utf8',
    })
      .split('\0')
      .filter(Boolean);
    expect(tracked.filter((file) => file.startsWith('.impeccable'))).toEqual(
      [],
    );
    expect(tracked).not.toContain('PRODUCT.md');
  });

  it('docs/PRODUCT.md no longer references a root PRODUCT.md schema', () => {
    const productDoc = readRepoFile('docs/PRODUCT.md');
    expect(productDoc).not.toMatch(/root PRODUCT\.md/i);
    expect(productDoc).not.toMatch(
      /schema for the impeccable skill lives in the root/i,
    );
  });

  it('package.json exposes release:housekeeping script', () => {
    const manifest = JSON.parse(readRepoFile('package.json')) as {
      scripts?: Record<string, string | undefined>;
    };
    expect(manifest.scripts?.['release:housekeeping']).toBe(
      'node scripts/release-housekeeping.mjs',
    );
  });

  it.each(['CONTRIBUTING.md', 'AGENTS.md'])(
    '%s mentions release:housekeeping in its release section',
    (file) => {
      const text = readRepoFile(file);
      expect(text).toContain('release:housekeeping');
      expect(releaseSections(text)).toContain('release:housekeeping');
    },
  );
});
