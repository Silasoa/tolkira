import { spawnSync } from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';

type ReleaseDocsModule = typeof import('../../scripts/release-docs.mjs');

let modulePromise: Promise<ReleaseDocsModule> | undefined;

function loadModule(): Promise<ReleaseDocsModule> {
  modulePromise ??= import('../../scripts/release-docs.mjs');
  return modulePromise;
}

const repoRoot = fileURLToPath(new URL('../../', import.meta.url));
const scriptPath = fileURLToPath(
  new URL('../../scripts/release-docs.mjs', import.meta.url),
);

const FIXTURE_FILES = [
  'package.json',
  'docs/CHANGELOG.md',
  'README.md',
  'llms.txt',
  'docs/README.md',
  'docs/agents/technical-writer.md',
  'AGENTS.md',
  'CONTRIBUTING.md',
  'docs/agents/review.md',
] as const;

const tempDirs: string[] = [];

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

const repoFile = (relative: string): string =>
  readFileSync(path.join(repoRoot, relative), 'utf8');

function makeRoot(
  overrides: Record<string, string> = {},
  missing: readonly string[] = [],
): string {
  const dir = mkdtempSync(path.join(tmpdir(), 'tolkira-release-docs-'));
  tempDirs.push(dir);
  for (const file of FIXTURE_FILES) {
    if (missing.includes(file)) continue;
    const target = path.join(dir, file);
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, overrides[file] ?? repoFile(file), 'utf8');
  }
  return dir;
}

function releaseSection({
  version,
  date = '2027-01-02',
  contentLines = 20,
  heading,
}: {
  version: string;
  date?: string;
  contentLines?: number;
  heading?: string;
}): string {
  const lines = [
    heading ?? `## [${version}] - ${date}`,
    '',
    'Summary.',
    '',
    '### Added',
    '',
  ];
  for (let index = 0; index < Math.max(0, contentLines - 1); index += 1) {
    lines.push(`- Change ${index + 1}.`);
  }
  lines.push('');
  return lines.join('\n');
}

function makeChangelog(sections: readonly string[]): string {
  return `# Changelog\n\n## [Unreleased]\n\n${sections.join('\n')}`;
}

const README_REQUIRED_LINKS = [
  '[Changelog](https://github.com/Silasoa/tolkira/blob/main/docs/CHANGELOG.md)',
  '[npm](https://www.npmjs.com/package/tolkira)',
  '[llms.txt](llms.txt)',
  '[docs](docs/README.md)',
  '[agent](docs/AGENT-INTERFACE.md)',
  '[pdf](docs/PDF.md)',
  '[ci](docs/CI.md)',
  '[security](SECURITY.md)',
  '[contributing](CONTRIBUTING.md)',
  '[agents](AGENTS.md)',
  '[license](LICENSE)',
].join(' ');

function readmeWithLines(lineCount: number): string {
  const lines = [README_REQUIRED_LINKS];
  while (lines.length < lineCount) lines.push('');
  return `${lines.join('\n')}\n`;
}

async function findingsFor(root: string): Promise<string> {
  const { checkReleaseDocs } = await loadModule();
  return checkReleaseDocs({ root }).findings.join('\n');
}

describe('release-docs gate on the repository', () => {
  it('passes the current repository and reports the latest budget', async () => {
    const { checkReleaseDocs } = await loadModule();
    const report = checkReleaseDocs({ root: repoRoot });
    expect(report.findings).toEqual([]);
    expect(report.ok).toBe(true);
    expect(report.summary).toMatch(
      /CHANGELOG: \d+ releases, latest 0\.11\.0 \(\d+ content lines\); README: \d+ lines/,
    );
  });

  it('is wired into release:housekeeping', () => {
    const source = repoFile('scripts/release-housekeeping.mjs');
    expect(source).toContain("from './release-docs.mjs'");
    expect(source).toContain('checkReleaseDocs({ root: repoRoot })');
    expect(source).toContain('release docs:');
  });
});

describe('CHANGELOG checks', () => {
  it('requires the # Changelog header and an empty top Unreleased section', async () => {
    const valid = releaseSection({ version: '0.11.0' });
    const noHeader = makeRoot({
      'docs/CHANGELOG.md': makeChangelog([valid]).replace(
        '# Changelog',
        '# Changes',
      ),
    });
    expect(await findingsFor(noHeader)).toContain(
      'docs/CHANGELOG.md: first line must be "# Changelog"',
    );

    const missing = makeRoot({
      'docs/CHANGELOG.md': makeChangelog([valid]).replace(
        '## [Unreleased]\n\n',
        '',
      ),
    });
    expect(await findingsFor(missing)).toContain(
      'docs/CHANGELOG.md: missing "## [Unreleased]" heading',
    );

    const nonEmpty = makeRoot({
      'docs/CHANGELOG.md': makeChangelog([valid]).replace(
        '## [Unreleased]\n\n',
        '## [Unreleased]\n\n- Leaked note.\n\n',
      ),
    });
    expect(await findingsFor(nonEmpty)).toContain(
      '"## [Unreleased]" must be empty at the release gate',
    );

    const notTop = makeRoot({
      'docs/CHANGELOG.md': `# Changelog\n\n${valid}\n\n## [Unreleased]\n`,
    });
    expect(await findingsFor(notTop)).toContain(
      '"## [Unreleased]" must be the first second-level heading',
    );
  });

  it('validates version headings, dates, order and the package version match', async () => {
    const earlyYear = makeRoot({
      'docs/CHANGELOG.md': makeChangelog([
        releaseSection({ version: '0.11.0', date: '0099-01-01' }),
      ]),
    });
    expect(await findingsFor(earlyYear)).toBe('');

    const nonLeapCentury = makeRoot({
      'docs/CHANGELOG.md': makeChangelog([
        releaseSection({ version: '0.11.0', date: '2100-02-29' }),
      ]),
    });
    expect(await findingsFor(nonLeapCentury)).toContain(
      'invalid release date 2100-02-29',
    );

    const malformed = makeRoot({
      'docs/CHANGELOG.md': makeChangelog([
        releaseSection({
          version: '0.11.0',
          heading: '## v0.11.0 - 2027-01-02',
        }),
      ]),
    });
    expect(await findingsFor(malformed)).toMatch(
      /release heading must match "## \[x\.y\.z\] - YYYY-MM-DD"/,
    );

    const invalidDate = makeRoot({
      'docs/CHANGELOG.md': makeChangelog([
        releaseSection({ version: '0.11.0', date: '2027-02-30' }),
      ]),
    });
    expect(await findingsFor(invalidDate)).toContain(
      'invalid release date 2027-02-30',
    );

    const wrongOrder = makeRoot({
      'docs/CHANGELOG.md': makeChangelog([
        releaseSection({ version: '0.10.0' }),
        releaseSection({ version: '0.11.0' }),
      ]),
    });
    expect(await findingsFor(wrongOrder)).toMatch(
      /versions must be unique and newest first \(0\.10\.0 then 0\.11\.0\)/,
    );

    const duplicate = makeRoot({
      'docs/CHANGELOG.md': makeChangelog([
        releaseSection({ version: '0.11.0' }),
        releaseSection({ version: '0.11.0' }),
      ]),
    });
    expect(await findingsFor(duplicate)).toMatch(
      /versions must be unique and newest first \(0\.11\.0 then 0\.11\.0\)/,
    );

    const mismatch = makeRoot({
      'package.json': JSON.stringify({ version: '0.12.0' }),
      'docs/CHANGELOG.md': makeChangelog([
        releaseSection({ version: '0.11.0' }),
      ]),
    });
    expect(await findingsFor(mismatch)).toContain(
      'latest release 0.11.0 must match package.json version 0.12.0',
    );
  });

  it('enforces allowed categories, Breaking first and non-empty categories', async () => {
    const badSection = [
      '## [0.11.0] - 2027-01-02',
      '',
      'Summary.',
      '',
      '### Changed',
      '',
      '- Change one.',
      '',
      '### Breaking',
      '',
      '- Break one.',
      '',
      '### Known gaps',
      '',
      '- Gap.',
      '',
      '### Fixed',
      '',
      'No bullets here.',
      '',
      '#### Nested',
      '',
      '- Nested.',
      '',
    ].join('\n');
    const root = makeRoot({
      'docs/CHANGELOG.md': makeChangelog([badSection]),
    });
    const findings = await findingsFor(root);
    expect(findings).toContain('unsupported category "### Known gaps"');
    expect(findings).toContain(
      'release 0.11.0 must put "### Breaking" before other categories',
    );
    expect(findings).toContain('category "### Fixed" has no list items');
    expect(findings).toContain('release 0.11.0 may only use ### categories');

    const noCategory = makeRoot({
      'docs/CHANGELOG.md': `# Changelog\n\n## [Unreleased]\n\n## [0.11.0] - 2027-01-02\n\n${Array.from(
        { length: 20 },
        (_, index) => `Line ${index + 1}.`,
      ).join('\n')}\n`,
    });
    expect(await findingsFor(noCategory)).toContain(
      'release 0.11.0 has no ### category',
    );
  });

  it('enforces content-line budgets for current and historical releases', async () => {
    const emptyLatest = makeRoot({
      'docs/CHANGELOG.md': makeChangelog(['## [0.11.0] - 2027-01-02\n']),
    });
    expect(await findingsFor(emptyLatest)).toContain(
      'latest release 0.11.0 has no content lines (must not be empty)',
    );

    const minOneLine = [
      '## [0.11.0] - 2027-01-02',
      '',
      '### Added',
      '',
      '- Change one.',
      '',
    ].join('\n');
    const minPass = makeRoot({
      'docs/CHANGELOG.md': makeChangelog([minOneLine]),
    });
    const { checkReleaseDocs } = await loadModule();
    expect(checkReleaseDocs({ root: minPass }).ok).toBe(true);

    const maxPass = makeRoot({
      'docs/CHANGELOG.md': makeChangelog([
        releaseSection({ version: '0.11.0', contentLines: 40 }),
        releaseSection({ version: '0.10.0', contentLines: 4 }),
      ]),
    });
    expect(checkReleaseDocs({ root: maxPass }).ok).toBe(true);

    const historicalBloated = makeRoot({
      'docs/CHANGELOG.md': makeChangelog([
        releaseSection({ version: '0.11.0', contentLines: 40 }),
        releaseSection({ version: '0.10.0', contentLines: 41 }),
      ]),
    });
    expect(await findingsFor(historicalBloated)).toContain(
      'release 0.10.0 has 41 content lines (max 40)',
    );

    const latestBloated = makeRoot({
      'docs/CHANGELOG.md': makeChangelog([
        releaseSection({ version: '0.11.0', contentLines: 41 }),
      ]),
    });
    expect(await findingsFor(latestBloated)).toContain(
      'release 0.11.0 has 41 content lines (max 40)',
    );
  });

  it('ignores footer reference definitions in content lines and release parsing', async () => {
    const sections = [
      releaseSection({ version: '0.11.0', contentLines: 40 }),
      releaseSection({ version: '0.10.0', contentLines: 40 }),
    ];
    const definitions = [
      '[Unreleased]: https://example.test/compare/v0.11.0...HEAD',
      '[0.11.0]: https://example.test/compare/v0.10.0...v0.11.0',
      ...Array.from(
        { length: 40 },
        (_, index) =>
          `[0.9.${index}]: https://example.test/compare/v0.9.${index}.x...v0.9.${index}.y`,
      ),
    ].join('\n');
    const root = makeRoot({
      'docs/CHANGELOG.md': `${makeChangelog(sections)}\n${definitions}\n`,
    });
    const { checkReleaseDocs } = await loadModule();
    const report = checkReleaseDocs({ root });
    expect(report.findings).toEqual([]);
    expect(report.summary).toContain(
      'CHANGELOG: 2 releases, latest 0.11.0 (40 content lines)',
    );
  });

  it('rejects **Breaking:** markers outside the Breaking category', async () => {
    const outside = [
      '## [0.11.0] - 2027-01-02',
      '',
      'Summary.',
      '',
      '### Changed',
      '',
      '- **Breaking:** Schema changed.',
      '',
    ].join('\n');
    expect(
      await findingsFor(
        makeRoot({ 'docs/CHANGELOG.md': makeChangelog([outside]) }),
      ),
    ).toContain(
      'use a "### Breaking" category instead of "**Breaking:**" outside it',
    );

    const inside = [
      '## [0.11.0] - 2027-01-02',
      '',
      '### Breaking',
      '',
      '- **Breaking:** Schema changed.',
      '',
    ].join('\n');
    const { checkReleaseDocs } = await loadModule();
    expect(
      checkReleaseDocs({
        root: makeRoot({ 'docs/CHANGELOG.md': makeChangelog([inside]) }),
      }).ok,
    ).toBe(true);
  });
});

describe('README, files and discoverability checks', () => {
  it('accepts 90 and 160 README lines and rejects 89 and 161', async () => {
    const { checkReleaseDocs } = await loadModule();
    expect(
      checkReleaseDocs({ root: makeRoot({ 'README.md': readmeWithLines(90) }) })
        .ok,
    ).toBe(true);
    expect(
      checkReleaseDocs({
        root: makeRoot({ 'README.md': readmeWithLines(160) }),
      }).ok,
    ).toBe(true);
    expect(
      await findingsFor(makeRoot({ 'README.md': readmeWithLines(89) })),
    ).toContain('README.md: 89 physical lines');
    expect(
      await findingsFor(makeRoot({ 'README.md': readmeWithLines(161) })),
    ).toContain('README.md: 161 physical lines');
  });

  it('requires the canonical README links', async () => {
    const root = makeRoot({
      'README.md': readmeWithLines(128).replace('[llms.txt](llms.txt)', 'llms'),
    });
    expect(await findingsFor(root)).toContain(
      'README.md: missing required link to llms.txt',
    );

    const empty = makeRoot({ 'README.md': '' });
    const findings = await findingsFor(empty);
    expect(findings).toContain('README.md: README is empty');
    expect(findings).toContain('README.md: missing required link');
  });

  it('requires the playbook and its references across the doc surfaces', async () => {
    const missingPlaybook = makeRoot({}, ['docs/agents/technical-writer.md']);
    expect(await findingsFor(missingPlaybook)).toContain(
      'docs/agents/technical-writer.md: required file is missing',
    );

    for (const file of [
      'AGENTS.md',
      'CONTRIBUTING.md',
      'docs/agents/review.md',
    ]) {
      const root = makeRoot({
        [file]: repoFile(file).replaceAll(
          'technical-writer.md',
          'writer-guide.md',
        ),
      });
      expect(await findingsFor(root), file).toContain(
        `${file}: must reference technical-writer.md`,
      );
    }

    const llmsRoot = makeRoot({
      'llms.txt': repoFile('llms.txt').replaceAll(
        'docs/CHANGELOG.md',
        'CHANGELOG.md',
      ),
    });
    expect(await findingsFor(llmsRoot)).toContain(
      'llms.txt: must reference docs/CHANGELOG.md',
    );

    const docsReadmeRoot = makeRoot({
      'docs/README.md': repoFile('docs/README.md').replaceAll(
        'technical-writer.md',
        'writer.md',
      ),
    });
    expect(await findingsFor(docsReadmeRoot)).toContain(
      'docs/README.md: must reference technical-writer.md',
    );
  });
});

describe('release-docs CLI', () => {
  it('exits 0 on valid fixtures and 1 with findings on invalid fixtures', () => {
    const valid = makeRoot();
    const okRun = spawnSync(process.execPath, [scriptPath, '--root', valid], {
      encoding: 'utf8',
    });
    expect(okRun.status, okRun.stderr).toBe(0);
    expect(okRun.stdout).toContain('release-docs: ok');

    const invalid = makeRoot({
      'package.json': JSON.stringify({ version: '0.12.0' }),
    });
    const badRun = spawnSync(
      process.execPath,
      [scriptPath, '--root', invalid],
      {
        encoding: 'utf8',
      },
    );
    expect(badRun.status).toBe(1);
    expect(badRun.stderr).toContain('must match package.json version 0.12.0');
  });
});
