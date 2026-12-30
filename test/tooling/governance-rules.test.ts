import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

type DependencyGuardModule =
  typeof import('../../scripts/dependency-guard.mjs');

type DependencySection =
  | 'dependencies'
  | 'peerDependencies'
  | 'optionalDependencies'
  | 'devDependencies';

interface DependencyManifest {
  dependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
  optionalDependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  [key: string]: unknown;
}

const repoRoot = fileURLToPath(new URL('../..', import.meta.url));

function readRepoFile(relative: string): string {
  return readFileSync(new URL(`../../${relative}`, import.meta.url), 'utf8');
}

function repoUrl(relative: string): URL {
  return new URL(`../../${relative}`, import.meta.url);
}

function trackedTestFiles(): string[] {
  return execFileSync('git', ['ls-files', 'test'], {
    cwd: repoRoot,
    encoding: 'utf8',
  })
    .split(/\r?\n/)
    .filter((line) => line.length > 0);
}

function countLines(text: string): number {
  if (text.length === 0) return 0;
  return text.split(/\r?\n/).length - (text.endsWith('\n') ? 1 : 0);
}

function namedImports(source: string, specifier: string): string[] {
  const names: string[] = [];
  const pattern = /import\s+(?:type\s+)?\{([^}]*)\}\s+from\s+['"]([^'"]+)['"]/g;
  for (const match of source.matchAll(pattern)) {
    if (match[2] !== specifier) continue;
    for (const entry of (match[1] ?? '').split(',')) {
      const name = entry
        .trim()
        .replace(/^type\s+/, '')
        .split(/\s+as\s+/)[0];
      if (name !== undefined && name.length > 0) names.push(name);
    }
  }
  return names;
}

let guardModulePromise: Promise<DependencyGuardModule> | undefined;

function loadGuardModule(): Promise<DependencyGuardModule> {
  guardModulePromise ??= import('../../scripts/dependency-guard.mjs');
  return guardModulePromise;
}

function extractSection(markdown: string, headingPattern: RegExp): string {
  const lines = markdown.split(/\r?\n/);
  const start = lines.findIndex((line) => headingPattern.test(line));
  if (start === -1) return '';
  const startHeading = /^(#{1,6})\s/.exec(lines[start] ?? '');
  const level = startHeading?.[1]?.length ?? 6;
  const section: string[] = [];
  for (let index = start; index < lines.length; index += 1) {
    const line = lines[index] ?? '';
    if (index > start) {
      const heading = /^(#{1,6})\s/.exec(line);
      if (heading && (heading[1]?.length ?? 6) <= level) break;
    }
    section.push(line);
  }
  return section.join('\n');
}

function cloneManifest(manifest: DependencyManifest): DependencyManifest {
  return JSON.parse(JSON.stringify(manifest)) as DependencyManifest;
}

const AGENTS = 'AGENTS.md';
const CONTRIBUTING = 'CONTRIBUTING.md';

const EXPECTED_NAME_SETS: Record<DependencySection, string[]> = {
  dependencies: ['@cucumber/messages', 'fast-xml-parser', 'markdown-it'],
  peerDependencies: ['playwright-core'],
  optionalDependencies: [],
  devDependencies: [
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
  ],
};

const THRESHOLD_PATTERNS: readonly {
  name: string;
  pattern: RegExp;
}[] = [
  {
    name: 'unit',
    pattern: /\bunit\b[^.\n]{0,80}\b800\b[^.\n]{0,40}\b1200\b/i,
  },
  {
    name: 'e2e',
    pattern: /\be2e\b[^.\n]{0,80}\b600\b[^.\n]{0,40}\b1000\b/i,
  },
  {
    name: 'helper',
    pattern: /\bhelper\b[^.\n]{0,80}\b400\b[^.\n]{0,40}\b600\b/i,
  },
  {
    name: 'source',
    pattern: /\bsource\b[^.\n]{0,80}\b600\b[^.\n]{0,40}\b900\b/i,
  },
];

describe('AGENTS.md code health and test layout rules', () => {
  const agents = readRepoFile(AGENTS);
  const healthSection = extractSection(
    agents,
    /^##+ .*Code health and test layout/i,
  );

  it('has a Code health and test layout section', () => {
    expect(agents).toMatch(/^##+ .*Code health and test layout.*$/im);
    expect(healthSection.length).toBeGreaterThan(0);
  });

  it.each([
    ['KISS', /\bKISS\b/],
    ['DRY', /\bDRY\b/],
    ['SOLID', /\bSOLID\b/],
    ['YAGNI', /\bYAGNI\b/],
  ] as const)('states %s', (_name, pattern) => {
    expect(healthSection).toMatch(pattern);
  });

  it('requires splitting by seam instead of line count', () => {
    expect(healthSection).toMatch(/split by seam, not by line count/i);
  });

  it('requires deep modules with small honest interfaces and no pass-through wrappers', () => {
    expect(healthSection).toMatch(/deep modules?/i);
    expect(healthSection).toMatch(/small (?:honest )?interfaces?/i);
    expect(healthSection).toMatch(/pass-through/i);
  });

  it('states thresholds are review/budget signals enforced by the ratchet', () => {
    expect(healthSection).toMatch(/review\/budget signals?/i);
    expect(healthSection).toMatch(/enforced by the ratchet/i);
  });

  it('documents the test layout rules', () => {
    expect(healthSection).toMatch(/domain (?:test )?folders?/i);
    expect(healthSection).toMatch(/mirror(?:s|ing)?\b[\s\S]{0,40}\bsrc\//i);
    expect(healthSection).toMatch(/non-e2e helpers?/i);
    expect(healthSection).toContain('test/helpers/');
    expect(healthSection).toMatch(/e2e[- ]local helpers?/i);
    expect(healthSection).toContain('test/e2e/helpers.ts');
    expect(healthSection).toContain('*-helpers.ts');
    expect(healthSection).toContain('test/fixtures/');
    expect(healthSection).toMatch(/frozen|unchanged/i);
    expect(healthSection).toContain('testDir');
    expect(healthSection).toMatch(/flat/i);
    expect(healthSection).toMatch(/subfolders?/i);
  });

  it('states the ratchet first-match precedence and soft/hard thresholds in order', () => {
    expect(healthSection).toMatch(/first-match/i);
    const positions: number[] = [];
    for (const { name, pattern } of THRESHOLD_PATTERNS) {
      expect(healthSection, name).toMatch(pattern);
      positions.push(healthSection.search(pattern));
    }
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
  });

  it('states soft advisory, hard failure and exact-hard pass behavior', () => {
    expect(healthSection).toMatch(/soft[^.\n]{0,80}advisory/i);
    expect(healthSection).toMatch(/never fails? hygiene alone/i);
    expect(healthSection).toMatch(/hard[^.\n]{0,40}fail/i);
    expect(healthSection).toMatch(
      /at (?:its|the) hard (?:limit|threshold)[^.\n]{0,30}pass/i,
    );
  });

  it('documents the root allowlist upper-bound and stale-entry contract', () => {
    expect(healthSection).toMatch(/root allowlist|rootEntries/i);
    expect(healthSection).toMatch(/upper-bound/i);
    expect(healthSection).toMatch(/sorted/i);
    expect(healthSection).toMatch(/duplicate/i);
    expect(healthSection).toMatch(
      /(?:non-fatal|advisory|allowed)[^.\n]{0,120}stale|stale[^.\n]{0,120}(?:non-fatal|advisory|allowed)/i,
    );
  });

  it('documents the strict overLimit ceiling model', () => {
    expect(healthSection).toContain('overLimit');
    expect(healthSection).toContain('maxLines');
    expect(healthSection).toMatch(
      /above (?:its |the )?hard (?:limit|threshold)/i,
    );
    expect(healthSection).toMatch(
      /(?:at or above (?:the )?current|current[^.\n]{0,40}(?:<=|at or below)[^.\n]{0,40}maxLines)/i,
    );
    expect(healthSection).toMatch(/removed or lowered/i);
    expect(healthSection).toMatch(/(?:never|not)[^.\n]{0,30}(?:added|raised)/i);
  });

  it('lists the size-ratchet exemptions', () => {
    expect(healthSection).toMatch(/exempt/i);
    expect(healthSection).toContain('client-bundle.ts');
    expect(healthSection).toContain('catalogs.ts');
    expect(healthSection).toContain('styles.ts');
    expect(healthSection).toContain('src/i18n/locales/');
    expect(healthSection).toContain('package-lock.json');
  });

  it('states the new-dependency approval rule and currency coexistence', () => {
    expect(healthSection).toMatch(/explicit maintainer approval/i);
    expect(healthSection).toMatch(/alternatives analysis/i);
    expect(healthSection).toContain('OpenSpec change');
    expect(healthSection).toMatch(
      /\bnew\b[^.\n]{0,60}(?:dependenc|package name)/i,
    );
    expect(healthSection).toMatch(/current[- ]stable/i);
    expect(healthSection).toMatch(/Dependabot/i);
    expect(healthSection).toMatch(/compatible updates?/i);
    expect(healthSection).toMatch(/name set/i);
    expect(healthSection).toMatch(/not (?:a )?new dependenc/i);
  });
});

describe('AGENTS.md browser gate contract', () => {
  const agents = readRepoFile(AGENTS);
  const gateSection = extractSection(agents, /^##+ .*Gate before merge/i);
  const gate = gateSection.replaceAll(/\s+/g, ' ');

  it('states the browser gate shape without freezing collected totals', () => {
    expect(gateSection.length, 'Gate before merge section').toBeGreaterThan(0);
    expect(gate).not.toMatch(
      /Linux and macOS run Chromium, Firefox and WebKit on every PR and push/i,
    );
    expect(gate).toMatch(
      /Linux[^.]{0,260}Chromium[^.]{0,100}Firefox[^.]{0,100}WebKit/i,
    );
    expect(gate).toMatch(
      /Linux[^.]{0,300}(?:three|3) parallel[^.]{0,160}(?:Playwright )?project jobs?/i,
    );
    expect(gate).toMatch(/macOS[^.]{0,240}WebKit[- ]only/i);
    expect(gate).toMatch(/macOS[^.]{0,340}\bbuild\b/i);
    expect(gate).toMatch(/macOS[^.]{0,400}\bnpm pack\b/i);
    expect(gate).toMatch(/tarball install smoke/i);
    expect(gate).toContain('**/*.md');
    expect(gate).toContain('openspec/**');
    expect(gate).toMatch(/docs-only[^.]{0,260}skip[^.]{0,100}browser jobs?/i);
    expect(gate).toMatch(
      /(?=[^.]*\bhygiene\b)(?=[^.]*\bcheck\b)[^.]*still run/i,
    );
    expect(gate).toMatch(
      /workflow_dispatch[^.]{0,180}(?:always )?runs?[^.]{0,100}browser/i,
    );
    expect(gate).toMatch(/release tags?[^.]{0,220}(?:not narrowed|full)/i);
    expect(gate).toMatch(/\bgate-linux\b[^.]{0,220}\bgate-macos\b/i);
    expect(gate).toMatch(/all three engines|three engines/i);
    expect(gate).toContain('npm run test:e2e');
    expect(gate).toMatch(/Viewports?: 320, 390, 768, 1024 and 1440 px/i);
    expect(gate).toMatch(/320 px at 200 % text zoom/i);
    expect(gate).toMatch(/WebKit covers Safari and Apple WebView/i);
    expect(gate, 'change-time run totals').not.toMatch(/\b(?:290|870)\b/);
    expect(gate, 'change-time spec-file count').not.toMatch(
      /\b43\s+(?:spec\s+files?|files?)\b/i,
    );
  });
});

describe('CONTRIBUTING.md dependency rules', () => {
  const contributing = readRepoFile(CONTRIBUTING);
  const currencySection = extractSection(
    contributing,
    /^##+ .*Dependency currency and Dependabot/i,
  );

  it('has the Dependency currency and Dependabot section', () => {
    expect(contributing).toMatch(
      /^##+ .*Dependency currency and Dependabot.*$/im,
    );
    expect(currencySection.length).toBeGreaterThan(0);
  });

  it('states new-dependency approval with alternatives analysis in the currency section', () => {
    expect(currencySection).toMatch(/explicit maintainer approval/i);
    expect(currencySection).toMatch(/alternatives analysis/i);
    expect(currencySection).toContain('OpenSpec change');
    expect(currencySection).toMatch(
      /\bnew\b[^.\n]{0,60}(?:dependenc|package name)/i,
    );
  });

  it('states compatible updates with an unchanged name set are not new dependencies', () => {
    expect(currencySection).toMatch(/current[- ]stable/i);
    expect(currencySection).toMatch(/Dependabot/i);
    expect(currencySection).toMatch(/compatible updates?/i);
    expect(currencySection).toMatch(/name set/i);
    expect(currencySection).toMatch(/not (?:a )?new dependenc/i);
  });

  it('keeps the existing Dependabot ignore-rule policy and config intact', () => {
    expect(currencySection).toMatch(/ignore/i);
    const dependabotPath = `${repoRoot}.github/dependabot.yml`;
    expect(existsSync(dependabotPath)).toBe(true);
    expect(readFileSync(dependabotPath, 'utf8')).toMatch(/^\s*version:\s*2/m);
  });

  it('also states the dependency approval rule in CONTRIBUTING.md overall', () => {
    expect(contributing).toMatch(/explicit maintainer approval/i);
    expect(contributing).toMatch(/alternatives analysis/i);
  });
});

describe('dependency name-set guard', () => {
  const packageJsonPath = new URL('../../package.json', import.meta.url);
  const packageJson = JSON.parse(
    readFileSync(packageJsonPath, 'utf8'),
  ) as DependencyManifest;

  it('pins exact sorted runtime, peer, optional and dev dependency name sets', async () => {
    const { dependencyNameSets } = await loadGuardModule();
    expect(dependencyNameSets(packageJson)).toEqual(EXPECTED_NAME_SETS);
  });

  it('returns empty arrays for missing sections and sorts synthetic keys', async () => {
    const { dependencyNameSets } = await loadGuardModule();
    expect(dependencyNameSets({})).toEqual({
      dependencies: [],
      peerDependencies: [],
      optionalDependencies: [],
      devDependencies: [],
    });
    expect(
      dependencyNameSets({
        dependencies: { z: '1.0.0', a: '1.0.0', m: '1.0.0' },
      }),
    ).toEqual({
      dependencies: ['a', 'm', 'z'],
      peerDependencies: [],
      optionalDependencies: [],
      devDependencies: [],
    });
  });

  it('accepts the current package.json against its own approved name sets', async () => {
    const { dependencyNameSets, evaluateDependencyNames } =
      await loadGuardModule();
    expect(
      evaluateDependencyNames(packageJson, dependencyNameSets(packageJson)),
    ).toEqual([]);
  });

  it('accepts a compatible version range update with an unchanged name set', async () => {
    const { dependencyNameSets, evaluateDependencyNames } =
      await loadGuardModule();
    const copy = cloneManifest(packageJson);
    copy.dependencies = {
      ...copy.dependencies,
      'markdown-it': '^15.3.0',
    };
    expect(
      evaluateDependencyNames(copy, dependencyNameSets(packageJson)),
    ).toEqual([]);
  });

  it.each([
    ['dependencies', 'left-pad'],
    ['devDependencies', 'new-dev-tool'],
    ['peerDependencies', 'new-peer'],
    ['optionalDependencies', 'new-opt'],
  ] as const)(
    'fails when a new package name is added to %s',
    async (section, packageName) => {
      const { dependencyNameSets, evaluateDependencyNames } =
        await loadGuardModule();
      const approved = dependencyNameSets(packageJson);
      const copy = cloneManifest(packageJson);
      copy[section] = { ...copy[section], [packageName]: '^1.0.0' };
      const findings = evaluateDependencyNames(copy, approved);
      expect(findings.length).toBeGreaterThan(0);
      expect(findings.join('\n')).toContain(packageName);
    },
  );

  it('compares names per section rather than across all approved sections', async () => {
    const { dependencyNameSets, evaluateDependencyNames } =
      await loadGuardModule();
    const copy = cloneManifest(packageJson);
    copy.dependencies = {
      ...copy.dependencies,
      vitest: '5.1.2',
    };
    const findings = evaluateDependencyNames(
      copy,
      dependencyNameSets(packageJson),
    );
    expect(findings.length).toBeGreaterThan(0);
    expect(findings.join('\n')).toContain('vitest');
  });
});

const DOMAIN_TEST_FOLDERS = [
  'attachment',
  'baseline',
  'ci',
  'cli',
  'compat',
  'docs',
  'email',
  'history',
  'i18n',
  'input',
  'pdf',
  'render',
  'report',
  'summary',
  'tooling',
];

const MOVED_HELPERS = [
  'ansi-payload.ts',
  'attachments.ts',
  'baseline-helpers.ts',
  'baseline-s4-helpers.ts',
  'chunk-fixtures.ts',
  'ci-s3-fixtures.ts',
  'details-fixtures.ts',
  'display-uri-perf-child-s9.ts',
  'featureless-messages-helpers.ts',
  'fixtures.ts',
  'fs-probes.ts',
  'fs-snapshot.ts',
  'logo-child.ts',
  'render-helpers.ts',
  'render-incident-fixtures.ts',
  'retry-reports.ts',
];

const WORKFLOW_HELPERS = [
  'source.ts',
  'yaml.ts',
  'scan.ts',
  'queries.ts',
  'policy.ts',
  'samples.ts',
];

const WORKFLOW_TEST_SPLITS: Array<[string, number]> = [
  ['workflow-config.test.ts', 26],
  ['workflow-config-scanner.test.ts', 13],
  ['workflow-config-scanner-shapes.test.ts', 14],
  ['workflow-config-scanner-secrets.test.ts', 19],
  ['workflow-config-codeql.test.ts', 17],
  ['workflow-config-attestation.test.ts', 8],
];

describe('test layout and workflow split contracts', () => {
  it('removes every unit test and helper from the test root', () => {
    const tracked = trackedTestFiles();
    const rootTests = tracked.filter(
      (file) => file.split('/').length === 2 && file.endsWith('.test.ts'),
    );
    const rootTs = tracked.filter(
      (file) => file.split('/').length === 2 && file.endsWith('.ts'),
    );
    expect(rootTests).toEqual([]);
    expect(rootTs).toEqual([]);
  });

  it('has every domain test folder and the shared folders', () => {
    for (const folder of [
      ...DOMAIN_TEST_FOLDERS,
      'helpers',
      'e2e',
      'fixtures',
    ]) {
      expect(
        statSync(repoUrl(`test/${folder}/`)).isDirectory(),
        `test/${folder}`,
      ).toBe(true);
    }
  });

  it('moves non-e2e helpers to test/helpers and keeps e2e helpers under test/e2e', () => {
    for (const name of MOVED_HELPERS) {
      expect(
        existsSync(repoUrl(`test/helpers/${name}`)),
        `test/helpers/${name}`,
      ).toBe(true);
    }
    expect(existsSync(repoUrl('test/e2e/helpers.ts'))).toBe(true);
    expect(existsSync(repoUrl('test/helpers/helpers.ts'))).toBe(false);
    const tracked = trackedTestFiles();
    expect(
      tracked.filter(
        (file) => file.endsWith('.spec.ts') && !file.startsWith('test/e2e/'),
      ),
    ).toEqual([]);
    for (const file of tracked.filter(
      (entry) => entry.startsWith('test/e2e/') && entry.endsWith('.ts'),
    )) {
      expect(
        file === 'test/e2e/helpers.ts' ||
          file.endsWith('.spec.ts') ||
          file.endsWith('-helpers.ts'),
        file,
      ).toBe(true);
    }
  });

  it('keeps the fixtures tree frozen under test/fixtures', () => {
    expect(statSync(repoUrl('test/fixtures/')).isDirectory()).toBe(true);
    const fixtures = trackedTestFiles().filter((file) =>
      file.startsWith('test/fixtures/'),
    );
    expect(fixtures).toHaveLength(172);
  });

  it('keeps the recursive Vitest, Playwright and knip config globs', () => {
    expect(readRepoFile('vitest.config.ts')).toMatch(
      /include\s*:\s*\[\s*['"]test\/\*\*\/\*\.test\.ts['"]/,
    );
    const playwrightConfig = readRepoFile('playwright.config.ts');
    expect(playwrightConfig).toMatch(/testDir\s*:\s*['"]\.\/test\/e2e['"]/);
    expect(playwrightConfig).toMatch(
      /testMatch\s*:\s*['"]\*\*\/\*\.spec\.ts['"]/,
    );
    const knip = JSON.parse(readRepoFile('knip.json')) as {
      entry?: string[];
      project?: string[];
    };
    expect(knip.entry).toContain('test/**/*.test.ts');
    expect(knip.entry).toContain('test/e2e/**/*.spec.ts');
    expect(knip.project).toContain('test/**/*.ts');
  });

  it('splits the workflow helper into six bounded modules', () => {
    for (const name of WORKFLOW_HELPERS) {
      expect(
        existsSync(repoUrl(`test/helpers/workflow/${name}`)),
        `test/helpers/workflow/${name}`,
      ).toBe(true);
    }
    expect(existsSync(repoUrl('test/workflow-config-helpers.ts'))).toBe(false);
    expect(existsSync(repoUrl('test/helpers/workflow-config-helpers.ts'))).toBe(
      false,
    );
    for (const name of WORKFLOW_HELPERS) {
      expect(
        countLines(readRepoFile(`test/helpers/workflow/${name}`)),
        `${name} <= 600 lines`,
      ).toBeLessThanOrEqual(600);
    }
  });

  it('writes the six workflow test files under test/tooling with bounded sizes', () => {
    for (const [file, itCount] of WORKFLOW_TEST_SPLITS) {
      expect(
        existsSync(repoUrl(`test/tooling/${file}`)),
        `test/tooling/${file}`,
      ).toBe(true);
      const source = readRepoFile(`test/tooling/${file}`);
      expect(countLines(source), `${file} <= 1200 lines`).toBeLessThanOrEqual(
        1200,
      );
      expect((source.match(/\bit\(/g) ?? []).length, `${file} it count`).toBe(
        itCount,
      );
    }
    expect(existsSync(repoUrl('test/workflow-config.test.ts'))).toBe(false);
    expect(
      WORKFLOW_TEST_SPLITS.reduce((sum, [, count]) => sum + count, 0),
    ).toBe(97);
  });

  it('reopens the scanner describe, shares samples and imports workflow modules', () => {
    const scanners: Array<[string, number]> = [
      ['workflow-config-scanner.test.ts', 13],
      ['workflow-config-scanner-shapes.test.ts', 14],
      ['workflow-config-scanner-secrets.test.ts', 19],
    ];
    for (const [file, itCount] of scanners) {
      const source = readRepoFile(`test/tooling/${file}`);
      expect(source, `${file} describe`).toMatch(
        /describe\(\s*['"]workflow contract scanner['"]/,
      );
      expect((source.match(/\bit\(/g) ?? []).length, `${file} it count`).toBe(
        itCount,
      );
      const samples = namedImports(source, '../helpers/workflow/samples.js');
      expect(samples, `${file} fixtureFile`).toContain('fixtureFile');
      expect(samples, `${file} compliantWorkflow`).toContain(
        'compliantWorkflow',
      );
    }
    for (const [file] of WORKFLOW_TEST_SPLITS) {
      const source = readRepoFile(`test/tooling/${file}`);
      expect(source, `${file} workflow module import`).toMatch(
        /from\s+['"]\.\.\/helpers\/workflow\/(?:source|yaml|scan|queries|policy|samples)\.js['"]/,
      );
      expect(source, `${file} old helper import`).not.toContain(
        "'../workflow-config-helpers.js'",
      );
      expect(source, `${file} old moved helper import`).not.toContain(
        "'../helpers/workflow-config-helpers.js'",
      );
    }
  });
});
