import { spawnSync } from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { isDocsOnly } from '../../scripts/change-scope.mjs';
import {
  formatViolation,
  isPinnedUse,
  readText,
  splitLines,
  workflowsDir,
  workflowSources,
  type WorkflowRule,
} from '../helpers/workflow/source.js';
import {
  actionUses,
  jobPermissionBlock,
  parseJobs,
  parseTriggers,
} from '../helpers/workflow/queries.js';
import { isApprovedWrite, scanWorkflow } from '../helpers/workflow/policy.js';

const ci = readText('.github/workflows/ci.yml');
const release = readText('.github/workflows/release.yml');
const dependabot = readText('.github/dependabot.yml');

// Slice a job from its two-space `name:` line to the next job declaration.
function jobBlock(workflow: string, name: string): string {
  const lines = splitLines(workflow);
  const start = lines.findIndex((line) => line === `  ${name}:`);
  if (start === -1) return '';
  let end = lines.length;
  for (let index = start + 1; index < lines.length; index += 1) {
    if (/^ {2}[A-Za-z0-9_-]+:\s*$/.test(lines[index] ?? '')) {
      end = index;
      break;
    }
  }
  return lines.slice(start, end).join('\n');
}

// Slice a step from the line that carries the marker to the next `- ` step.
function stepBlocks(workflow: string, marker: string): string[] {
  const lines = splitLines(workflow);
  return lines.flatMap((line, start) => {
    if (!line.includes(marker)) return [];
    let end = lines.length;
    for (let index = start + 1; index < lines.length; index += 1) {
      if (/^\s*-\s/.test(lines[index] ?? '')) {
        end = index;
        break;
      }
    }
    return [lines.slice(start, end).join('\n')];
  });
}

// Slice a full step: from its `- ` line to the next one, so a key above the
// marker line is part of the block.
function stepAround(workflow: string, marker: string): string[] {
  const lines = splitLines(workflow);
  return lines.flatMap((line, index) => {
    if (!line.includes(marker)) return [];
    let start = index;
    while (start > 0 && !/^\s*-\s/.test(lines[start] ?? '')) start -= 1;
    let end = index + 1;
    while (end < lines.length && !/^\s*-\s/.test(lines[end] ?? '')) end += 1;
    return [lines.slice(start, end).join('\n')];
  });
}

const repoRoot = fileURLToPath(new URL('../..', import.meta.url));
const changeScopeScript = path.join(repoRoot, 'scripts', 'change-scope.mjs');
const CHANGE_SCOPE_ENV = [
  'EVENT_NAME',
  'PR_BASE_SHA',
  'PUSH_BEFORE_SHA',
  'HEAD_SHA',
] as const;

function expectDocsOnlyDecisionTable(): void {
  const docsOnly = [
    ['README.md'],
    ['docs/guide.md'],
    ['openspec/specs/x/spec.md'],
    ['openspec/changes/c/tasks.md'],
    ['openspec/changes/c/.openspec.yaml'],
    ['openspec/.gitkeep'],
    ['README.md', 'docs/guide.md', 'openspec/changes/c/tasks.md'],
  ];
  for (const paths of docsOnly) {
    expect(isDocsOnly(paths), `docs-only: ${paths.join(', ')}`).toBe(true);
  }

  const notDocsOnly = [
    [],
    ['src/a.ts'],
    ['scripts/a.mjs'],
    ['test/tooling/a.test.ts'],
    ['package.json'],
    ['.github/workflows/ci.yml'],
    ['docs/image.png'],
    ['openspec'],
    ['README.md', 'src/a.ts'],
  ];
  for (const paths of notDocsOnly) {
    expect(isDocsOnly(paths), `not docs-only: ${JSON.stringify(paths)}`).toBe(
      false,
    );
  }
}

function runGit(cwd: string, args: string[]): string {
  const env: NodeJS.ProcessEnv = { ...process.env };
  delete env.GIT_DIR;
  delete env.GIT_WORK_TREE;
  const result = spawnSync('git', args, { cwd, encoding: 'utf8', env });
  if (result.status !== 0) {
    throw new Error(
      `git ${args.join(' ')} failed: ${result.stderr ?? 'no stderr'}`,
    );
  }
  return (result.stdout ?? '').trim();
}

function runChangeScope(
  cwd: string,
  overrides: Record<string, string>,
): { status: number | null; stdout: string; stderr: string } {
  const env: NodeJS.ProcessEnv = { ...process.env };
  for (const key of [...CHANGE_SCOPE_ENV, 'GIT_DIR', 'GIT_WORK_TREE']) {
    delete env[key];
  }
  for (const [key, value] of Object.entries(overrides)) {
    env[key] = value;
  }
  const result = spawnSync(process.execPath, [changeScopeScript], {
    cwd,
    encoding: 'utf8',
    env,
    timeout: 30_000,
  });
  return {
    status: result.status,
    stdout: result.stdout ?? '',
    stderr: result.stderr ?? '',
  };
}

function expectChangeScopeCli(): void {
  const dir = mkdtempSync(path.join(tmpdir(), 'tolkira-change-scope-'));
  try {
    const git = (args: string[]): string => runGit(dir, args);
    const write = (relativePath: string, content: string): void => {
      const fullPath = path.join(dir, relativePath);
      mkdirSync(path.dirname(fullPath), { recursive: true });
      writeFileSync(fullPath, content, 'utf8');
    };
    const commit = (message: string): string => {
      git(['add', '-A']);
      git(['commit', '--allow-empty', '-m', message]);
      return git(['rev-parse', 'HEAD']);
    };

    git(['init', '-b', 'main']);
    git(['config', 'user.name', 'Change Scope Test']);
    git(['config', 'user.email', 'change-scope@example.invalid']);
    git(['config', 'commit.gpgsign', 'false']);

    const base = commit('base');
    write('README.md', '# Readme\n');
    write('docs/guide.md', '# Guide\n');
    write('openspec/changes/c/tasks.md', '- [ ] task\n');
    write('openspec/changes/c/.openspec.yaml', 'schema: spec-driven\n');
    write('openspec/.gitkeep', '');
    const docsCommit = commit('docs only');
    write('src/a.ts', 'export const a = 1;\n');
    const codeCommit = commit('code');
    write('docs/guide.md', '# Guide\n\nUpdated.\n');
    write('scripts/a.mjs', 'export const a = 1;\n');
    const mixedCommit = commit('mixed');
    const emptyCommit = commit('empty');
    write('src/old.ts', 'export const old = 1;\n');
    const preRenameCommit = commit('before rename');
    git(['mv', 'src/old.ts', 'old.md']);
    const renameCommit = commit('rename code to markdown');

    const cases: Array<{
      name: string;
      env: Record<string, string>;
      expected: 'true' | 'false';
    }> = [
      {
        name: 'push docs-only',
        env: {
          EVENT_NAME: 'push',
          PUSH_BEFORE_SHA: base,
          HEAD_SHA: docsCommit,
        },
        expected: 'true',
      },
      {
        name: 'pull_request docs-only',
        env: {
          EVENT_NAME: 'pull_request',
          PR_BASE_SHA: base,
          HEAD_SHA: docsCommit,
        },
        expected: 'true',
      },
      {
        name: 'push code commit',
        env: {
          EVENT_NAME: 'push',
          PUSH_BEFORE_SHA: docsCommit,
          HEAD_SHA: codeCommit,
        },
        expected: 'false',
      },
      {
        name: 'pull_request mixed docs and code',
        env: {
          EVENT_NAME: 'pull_request',
          PR_BASE_SHA: codeCommit,
          HEAD_SHA: mixedCommit,
        },
        expected: 'false',
      },
      {
        name: 'push empty commit',
        env: {
          EVENT_NAME: 'push',
          PUSH_BEFORE_SHA: mixedCommit,
          HEAD_SHA: emptyCommit,
        },
        expected: 'false',
      },
      {
        name: 'push zero before SHA',
        env: {
          EVENT_NAME: 'push',
          PUSH_BEFORE_SHA: '0'.repeat(40),
          HEAD_SHA: docsCommit,
        },
        expected: 'false',
      },
      {
        name: 'pull_request non-40-hex base',
        env: {
          EVENT_NAME: 'pull_request',
          PR_BASE_SHA: 'abc123',
          HEAD_SHA: docsCommit,
        },
        expected: 'false',
      },
      {
        name: 'push missing before SHA',
        env: {
          EVENT_NAME: 'push',
          HEAD_SHA: docsCommit,
        },
        expected: 'false',
      },
      {
        name: 'push unknown 40-hex base commit',
        env: {
          EVENT_NAME: 'push',
          PUSH_BEFORE_SHA: 'f'.repeat(40),
          HEAD_SHA: docsCommit,
        },
        expected: 'false',
      },
      {
        name: 'pull_request invalid head SHA',
        env: {
          EVENT_NAME: 'pull_request',
          PR_BASE_SHA: base,
          HEAD_SHA: 'not-a-sha',
        },
        expected: 'false',
      },
      {
        name: 'workflow_dispatch',
        env: {
          EVENT_NAME: 'workflow_dispatch',
          HEAD_SHA: docsCommit,
        },
        expected: 'false',
      },
      {
        name: 'unknown event',
        env: {
          EVENT_NAME: 'schedule',
          PUSH_BEFORE_SHA: base,
          HEAD_SHA: docsCommit,
        },
        expected: 'false',
      },
      {
        name: 'code-to-markdown rename',
        env: {
          EVENT_NAME: 'push',
          PUSH_BEFORE_SHA: preRenameCommit,
          HEAD_SHA: renameCommit,
        },
        expected: 'false',
      },
    ];

    for (const testCase of cases) {
      const result = runChangeScope(dir, testCase.env);
      expect(
        result.status,
        `${testCase.name} exit status (${result.stderr})`,
      ).toBe(0);
      expect(result.stdout, `${testCase.name} stdout`).toMatch(
        testCase.expected === 'true' ? /^true\r?\n?$/ : /^false\r?\n?$/,
      );
    }
  } finally {
    rmSync(dir, {
      recursive: true,
      force: true,
      maxRetries: 3,
      retryDelay: 100,
    });
  }
}

function expectCiBrowserMatrixContract(): void {
  const triggers = parseTriggers(ci);
  expect(triggers.map((trigger) => trigger.name)).toEqual([
    'push',
    'pull_request',
    'workflow_dispatch',
  ]);
  expect(triggers[0]?.branches, 'push branches').toEqual(['main']);
  expect(ci).not.toMatch(/^[ \t]+paths(?:-ignore)?:/m);
  const changes = jobBlock(ci, 'changes');
  for (const pattern of [
    /^ {4}timeout-minutes:[ \t]*[1-9]\d*[ \t]*$/m,
    /outputs:/,
    /docs_only: \$\{\{ steps\.filter\.outputs\.docs_only \}\}/,
    /^[ \t]+id:[ \t]*filter[ \t]*$/m,
    /node scripts\/change-scope\.mjs/,
    /\$GITHUB_OUTPUT/,
    /^[ \t]+fetch-depth:[ \t]*0[ \t]*$/m,
    /^[ \t]+persist-credentials:[ \t]*false[ \t]*$/m,
    /(?=[\s\S]*EVENT_NAME:[ \t]+\S)(?=[\s\S]*PR_BASE_SHA:[ \t]+\S)(?=[\s\S]*PUSH_BEFORE_SHA:[ \t]+\S)(?=[\s\S]*HEAD_SHA:[ \t]+\S)/,
  ]) {
    expect(changes, String(pattern)).toMatch(pattern);
  }
  for (const mapping of [
    'EVENT_NAME: ${{ github.event_name }}',
    'PR_BASE_SHA: ${{ github.event.pull_request.base.sha }}',
    'PUSH_BEFORE_SHA: ${{ github.event.before }}',
    'HEAD_SHA: ${{ github.sha }}',
  ]) {
    expect(changes, mapping).toContain(mapping);
  }
  const gatedIf = "if: needs.changes.outputs.docs_only != 'true'";
  const e2e = jobBlock(ci, 'e2e');
  expect(e2e).toContain('needs: [check, changes]');
  expect(e2e).toContain(gatedIf);
  expect(e2e).toMatch(/^ {4}runs-on:[ \t]*ubuntu-latest[ \t]*$/m);
  expect(e2e).toMatch(/^[ \t]+node-version:[ \t]*22[ \t]*$/m);
  expect(e2e).toMatch(/^[ \t]+fail-fast:[ \t]*false[ \t]*$/m);
  expect(e2e).toContain('project: [chromium, firefox, webkit]');
  expect(e2e).toMatch(
    /run: npx playwright install --with-deps \$\{\{ matrix\.project \}\}[\s\S]*run: npm run test:e2e -- --project=\$\{\{ matrix\.project \}\}/,
  );
  expect(e2e).not.toMatch(
    /run: npx playwright install --with-deps (?:chromium|firefox|webkit)\b/,
  );
  expect(e2e).not.toMatch(/^[ \t]+(?:-\s+)?run:[ \t]+npm run test:e2e[ \t]*$/m);
  const e2eUploads = stepBlocks(e2e, 'actions/upload-artifact');
  expect(e2eUploads).toHaveLength(1);
  expect(e2eUploads[0]).toMatch(
    /if: always\(\)[\s\S]*name: playwright-visual-linux-\$\{\{ matrix\.project \}\}[\s\S]*path: test-results\/[\s\S]*retention-days: 14/,
  );
  const macos = jobBlock(ci, 'e2e-macos');
  expect(macos).toContain('needs: [check, changes]');
  expect(macos).toContain(gatedIf);
  expect(macos).toMatch(/^ {4}runs-on:[ \t]*macos-latest[ \t]*$/m);
  expect(macos).toMatch(/^[ \t]+node-version:[ \t]*22[ \t]*$/m);
  expect(macos).toContain('run: npx playwright install --with-deps webkit');
  expect(macos).toContain('run: npm run test:e2e -- --project=webkit');
  expect(macos).not.toMatch(/chromium|firefox/);
  for (const marker of [
    'npm run build',
    'npm pack --pack-destination /tmp',
    'npm install -g --prefix /tmp/global /tmp/tolkira-*.tgz',
    '--help | grep -q "Usage: tolkira"',
    'Package smoke test',
    'Minimal feature',
  ]) {
    expect(macos, marker).toContain(marker);
  }
  const macosUploads = stepBlocks(macos, 'actions/upload-artifact');
  expect(macosUploads).toHaveLength(1);
  expect(macosUploads[0]).toMatch(
    /if: always\(\)[\s\S]*name: playwright-visual-macos[\s\S]*path: test-results\/[\s\S]*retention-days: 14/,
  );
  for (const match of ci.matchAll(/^ {4}needs:[ \t]*(.*(?:\n {6,}.*)*)/gm)) {
    expect(match[0], 'browser jobs must be leaves').not.toMatch(
      /\be2e(?:-macos)?\b/,
    );
  }
  expect(jobBlock(ci, 'package')).toMatch(/^ {4}needs:[ \t]*check[ \t]*$/m);
  for (const id of ['hygiene', 'check-windows', 'workflows']) {
    expect(jobBlock(ci, id), id).not.toMatch(/^ {4}needs:/m);
  }
  expect(jobBlock(ci, 'check')).toMatch(
    /^[ \t]+node:[ \t]*\[22, 24, 26\][ \t]*$/m,
  );
  expect(ci.split(gatedIf)).toHaveLength(3);
  for (const id of [
    'hygiene',
    'check',
    'check-windows',
    'package',
    'workflows',
  ]) {
    const block = jobBlock(ci, id);
    expect(block, `${id} job-level if`).not.toMatch(/^ {4}if:/m);
    expect(block, `${id} docs-only gate`).not.toContain('docs_only');
  }
  const pins = [
    'actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1',
    'actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce # v7.2.0',
    'actions/upload-artifact@cf430e030ddbb5b0abf93d22962f4752f3646cd9 # v7.0.2',
  ];
  for (const pin of pins) expect(ci).toContain(pin);
  const used = actionUses(ci).map((line) => line.trim().slice(8));
  expect([...new Set(used)].sort()).toEqual(pins.slice().sort());
  const workflows = jobBlock(ci, 'workflows');
  expect(workflows).toContain('actionlint_1.7.12');
  expect(workflows).toContain('zizmor==1.33.1');
  const sectionAfter = (text: string, heading: string): string =>
    text
      .replaceAll('\r\n', '\n')
      .split(`\n## ${heading}\n`)[1]
      ?.split('\n## ')[0] ?? '';
  const ciDocs = readText('docs/CI.md');
  const toolchain = sectionAfter(readText('docs/ARCHITECTURE.md'), 'Toolchain');
  const ciActions = sectionAfter(ciDocs, 'GitHub Actions');
  expect(toolchain).toMatch(/Linux[^.]{0,240}(?:matrix|parallel)/i);
  expect(toolchain).toMatch(/chromium[\s\S]{0,120}firefox[\s\S]{0,120}webkit/i);
  expect(toolchain).toMatch(/\bmacOS\b/);
  expect(toolchain).toMatch(/WebKit[- ]only/i);
  expect(toolchain).toMatch(/\bsmoke\b/i);
  expect(toolchain).toContain('scripts/change-scope.mjs');
  expect(toolchain).toMatch(/\bchanges\b/);
  expect(toolchain).toMatch(/docs-only[^.]{0,200}skip/i);
  expect(toolchain).toMatch(/full[^.]{0,80}release|release[^.]{0,80}full/i);
  expect(ciActions).toMatch(/Linux[^.]{0,200}(?:parallel|matrix)/i);
  expect(ciActions).toMatch(/macOS[^.]{0,200}WebKit/i);
  expect(ciActions).toMatch(/macOS[^.]{0,240}(?:smoke|pack)/i);
  expect(ciActions).toMatch(/docs-only[^.]{0,200}skip/i);
  expect(ciActions).toContain('hygiene');
  expect(ciActions).toContain('check');
  expect(ciActions).toMatch(/full[^.]{0,80}release|release[^.]{0,80}full/i);
  expect(ciDocs).toContain('GitHub only reads workflow commands');
  expect(ciDocs).toContain('scenarios with results:');
}

describe('action pins', () => {
  it('pins every action to a 40-hex commit with a version comment', () => {
    const sources = workflowSources();
    const uses = sources.flatMap((source) => actionUses(source.text));
    expect(uses.length).toBeGreaterThan(0);
    const violations = sources
      .flatMap((source) => scanWorkflow(source.relativePath, source.text))
      .filter((violation) => violation.rule === 'action-pin')
      .map((violation) => formatViolation(violation));
    expect(violations).toEqual([]);
  });

  it('rejects a mutable major tag and a pin without a comment', () => {
    expect(isPinnedUse('      - uses: actions/checkout@v7')).toBe(false);
    expect(
      isPinnedUse(
        '      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1',
      ),
    ).toBe(false);
    expect(
      isPinnedUse(
        '      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1',
      ),
    ).toBe(true);
  });
});

describe('checkout credentials', () => {
  it('disables persisted credentials on every checkout', () => {
    const sources = workflowSources();
    const checkouts = sources.flatMap((source) =>
      parseJobs(source.text).flatMap((job) =>
        job.steps.filter(
          (step) =>
            step.uses !== null && /^actions\/checkout@/i.test(step.uses),
        ),
      ),
    );
    expect(checkouts.length).toBeGreaterThan(0);
    expect(checkouts.filter((step) => !step.persistCredentialsFalse)).toEqual(
      [],
    );
    const violations = sources
      .flatMap((source) => scanWorkflow(source.relativePath, source.text))
      .filter((violation) => violation.rule === 'checkout-credentials')
      .map((violation) => formatViolation(violation));
    expect(violations).toEqual([]);
  });
});

describe('release artifact', () => {
  it('resolves one version in the package job and stages the packed tarball', () => {
    const releasePackage = jobBlock(release, 'package');
    const publish = jobBlock(release, 'publish');
    expect(releasePackage).not.toBe('');
    expect(publish).not.toBe('');
    expect(releasePackage).toContain('TOLKIRA_VERSION');
    expect(releasePackage).toContain(
      `echo "TOLKIRA_VERSION=$(node -p "require('./package.json').version")" >> "$GITHUB_ENV"`,
    );
    expect(publish).toContain('tolkira-$TOLKIRA_VERSION.tgz');
    expect(release).not.toMatch(/npm stage publish \./);
  });

  it('pins npm 12.2.3 in the CI package and release publish jobs', () => {
    const ciPackage = jobBlock(ci, 'package');
    const releasePublish = jobBlock(release, 'publish');
    expect(ciPackage).not.toBe('');
    expect(releasePublish).not.toBe('');
    for (const block of [ciPackage, releasePublish]) {
      expect(block).toMatch(
        /npm\s+(?:install|i)\s+(?:--global|-g)\s+npm@12\.2\.3\b/,
      );
    }
    expect(ci).not.toContain('npm@latest');
    expect(release).not.toContain('npm@latest');
  });

  it('verifies dependency signatures and uploads a CycloneDX SBOM', () => {
    const releasePackage = jobBlock(release, 'package');
    expect(releasePackage).toContain('npm audit signatures');
    expect(releasePackage).toContain('npm sbom --sbom-format cyclonedx');
    expect(releasePackage).toContain('--package-lock-only');
    expect(releasePackage).toContain('tolkira-sbom.cdx.json');
    const uploads = stepBlocks(releasePackage, 'actions/upload-artifact');
    expect(uploads.length).toBeGreaterThan(0);
    const sbom = uploads.find((block) => block.includes('name: tolkira-sbom'));
    expect(sbom, 'sbom upload step').toBeDefined();
    expect(sbom).toContain('path: /tmp/pack/tolkira-sbom.cdx.json');
    expect(sbom).toContain('if-no-files-found: error');

    const publish = jobBlock(release, 'publish');
    expect(publish).not.toContain('npm audit signatures');
    expect(publish).not.toContain('npm sbom');
  });
});

describe('npm token isolation', () => {
  it('maps NPM_TOKEN once and only in the release publish job', () => {
    const occurrences = workflowSources().flatMap((source) =>
      source.text.split('NPM_TOKEN').slice(1),
    );

    expect(occurrences).toHaveLength(1);
    const publish = jobBlock(release, 'publish');
    expect(publish).toContain('secrets.NPM_TOKEN');
    expect(jobBlock(release, 'package')).not.toContain('NPM_TOKEN');
  });

  it('maps NODE_AUTH_TOKEN once, on the stage step only', () => {
    const occurrences = workflowSources().flatMap((source) =>
      source.text.split('NODE_AUTH_TOKEN').slice(1),
    );

    expect(occurrences).toHaveLength(1);
    const steps = stepAround(release, 'NODE_AUTH_TOKEN');
    expect(steps).toHaveLength(1);
    expect(steps[0]).toContain('run: npm stage publish');
    expect(steps[0]).toContain('NODE_AUTH_TOKEN: ${{ secrets.NPM_TOKEN }}');
  });
});

describe('workflow lint job', () => {
  it('runs actionlint and zizmor in CI', () => {
    const block = jobBlock(ci, 'workflows');
    expect(block).not.toBe('');
    expect(block).toContain('actionlint_1.7.12_linux_amd64.tar.gz');
    expect(block).toContain(
      '8aca8db96f1b94770f1b0d72b6dddcb1ebb8123cb3712530b08cc387b349a3d8',
    );
    expect(block).toContain('sha256sum -c -');
    expect(block).toContain('zizmor==1.33.1');
    expect(block).toContain('--offline');
    expect(block).toContain('--persona=regular');
  });

  it('prints the shellcheck version before actionlint runs', () => {
    const block = jobBlock(ci, 'workflows');
    const shellcheck = block.indexOf('shellcheck --version');
    const actionlint = block.search(
      /^\s*"?\$RUNNER_TEMP\/actionlint"?(?=\s|$)/m,
    );

    expect(shellcheck, 'shellcheck --version in the workflows job').not.toBe(
      -1,
    );
    expect(actionlint, 'actionlint invocation in the workflows job').not.toBe(
      -1,
    );
    expect(shellcheck, 'shellcheck before actionlint').toBeLessThan(actionlint);
  });
});

describe('quoted versioned tarball path', () => {
  const bareTarballPath =
    /(?:^|\s)\/tmp\/pack\/tolkira-\$TOLKIRA_VERSION\.tgz(?![\w./-])/;

  it('forbids the bare absolute path word in workflow files', () => {
    const containerSmoke = readText('.github/workflows/container-smoke.yml');
    expect(ci, 'ci.yml').not.toMatch(bareTarballPath);
    expect(release, 'release.yml').not.toMatch(bareTarballPath);
    expect(containerSmoke, 'container-smoke.yml').not.toMatch(bareTarballPath);
  });

  it('accepts the quoted digest, verify, smoke and stage forms', () => {
    const lookalikes = [
      'sha256sum "/tmp/pack/tolkira-$TOLKIRA_VERSION.tgz"',
      'echo "$TOLKIRA_SHA256  tolkira-$TOLKIRA_VERSION.tgz" | sha256sum -c -',
      'node scripts/container-smoke.mjs --tarball "/tmp/pack/tolkira-$TOLKIRA_VERSION.tgz"',
      'npm stage publish "/tmp/pack/tolkira-$TOLKIRA_VERSION.tgz" --provenance --access public',
    ];
    expect(lookalikes.filter((line) => bareTarballPath.test(line))).toEqual([]);
  });

  it('catches the bare path before a separator or a line end', () => {
    const bare = [
      'npm install /tmp/pack/tolkira-$TOLKIRA_VERSION.tgz',
      'npm install /tmp/pack/tolkira-$TOLKIRA_VERSION.tgz; echo done',
      'test -f /tmp/pack/tolkira-$TOLKIRA_VERSION.tgz && echo ok',
      'cat /tmp/pack/tolkira-$TOLKIRA_VERSION.tgz > /dev/null',
    ];
    expect(bare.filter((line) => bareTarballPath.test(line))).toHaveLength(
      bare.length,
    );
  });
});

describe('dependabot', () => {
  it('waits seven days before opening an update for both entries', () => {
    expect(dependabot).toContain('package-ecosystem: npm');
    expect(dependabot).toContain('package-ecosystem: github-actions');
    const entries = dependabot.split(/^ {2}- package-ecosystem:/m).slice(1);
    expect(entries.length).toBeGreaterThan(0);
    for (const entry of entries) {
      expect(entry).toContain('cooldown:');
      expect(entry).toMatch(/default-days:\s*7\b/);
    }
  });

  it('keeps Dependabot free of ignore rules and groups only minor/patch dev updates', () => {
    const parsed = parse(dependabot) as {
      updates?: Array<{
        'package-ecosystem'?: string;
        directory?: string;
        'open-pull-requests-limit'?: number;
        schedule?: { interval?: string };
        ignore?: unknown[];
        groups?: Record<
          string,
          { 'dependency-type'?: string; 'update-types'?: string[] }
        >;
      }>;
    };
    const npmEntry = parsed.updates?.find(
      (entry) => entry['package-ecosystem'] === 'npm',
    );
    const actionsEntry = parsed.updates?.find(
      (entry) => entry['package-ecosystem'] === 'github-actions',
    );
    expect(npmEntry).toBeDefined();
    expect(actionsEntry).toBeDefined();

    expect(npmEntry?.directory).toBe('/');
    expect(npmEntry?.['open-pull-requests-limit']).toBe(5);
    expect(npmEntry?.schedule).toEqual({ interval: 'weekly' });
    expect(npmEntry?.ignore ?? []).toEqual([]);
    const devGroup = npmEntry?.groups?.['dev-dependencies'];
    expect(devGroup?.['dependency-type']).toBe('development');
    expect(devGroup?.['update-types']).toEqual(['minor', 'patch']);
    expect(actionsEntry?.directory).toBe('/');
    expect(actionsEntry?.['open-pull-requests-limit']).toBe(3);
    expect(actionsEntry?.schedule).toEqual({ interval: 'weekly' });
    expect(actionsEntry?.ignore ?? []).toEqual([]);
  });

  it('keeps Playwright manifest ranges and lockfile on 1.66.1', () => {
    const pkg = JSON.parse(readText('package.json')) as {
      devDependencies?: Record<string, string>;
      peerDependencies?: Record<string, string>;
    };
    const lock = JSON.parse(readText('package-lock.json')) as {
      packages: Record<string, { version?: string }>;
    };

    expect(pkg.devDependencies?.playwright).toBe('^1.66.1');
    expect(pkg.devDependencies?.['@playwright/test']).toBe('^1.66.1');
    expect(pkg.peerDependencies?.['playwright-core']).toBe(
      '^1.65.0 || ^1.66.0',
    );
    for (const name of ['playwright', '@playwright/test', 'playwright-core']) {
      expect(lock.packages[`node_modules/${name}`]?.version).toBe('1.66.1');
    }
  });
});

describe('release cache', () => {
  it('does not restore a package-manager cache in the release workflow', () => {
    const setups = stepBlocks(release, 'actions/setup-node');
    expect(setups.length).toBeGreaterThan(0);
    for (const block of setups) {
      expect(block).toContain('package-manager-cache: false');
    }
    expect(release).not.toMatch(/cache:\s*npm/);
  });
});

describe('CI pack directory', () => {
  it('hands the package job a stable pack directory', () => {
    const ciPackage = jobBlock(ci, 'package');
    expect(ciPackage).not.toBe('');
    expect(ciPackage).toContain('TOLKIRA_PACK_DIR');
    expect(ciPackage).toContain('/tmp/pack');
  });
});

describe('workflow contract across all workflow files', () => {
  const violationsFor = (rule: WorkflowRule): string[] =>
    workflowSources()
      .flatMap((source) => scanWorkflow(source.relativePath, source.text))
      .filter((violation) => violation.rule === rule)
      .map((violation) => formatViolation(violation));

  it('scans every YAML workflow under .github/workflows', () => {
    const onDisk = readdirSync(workflowsDir)
      .filter((name) => /\.ya?ml$/.test(name))
      .sort();
    const sources = workflowSources();
    expect(sources.map((source) => source.name)).toEqual(onDisk);
    expect(sources.map((source) => source.name)).toEqual([
      'ci.yml',
      'codeql.yml',
      'container-smoke.yml',
      'release.yml',
      'scorecard.yml',
    ]);
    for (const source of sources) {
      expect(source.text.trim(), source.name).not.toBe('');
    }
    expectDocsOnlyDecisionTable();
    expectChangeScopeCli();
    expectCiBrowserMatrixContract();
  }, 60_000);

  it('keeps top-level permissions at contents read only', () => {
    expect(violationsFor('top-level-permissions')).toEqual([]);
  });

  it('parses every workflow job and action structure', () => {
    expect(violationsFor('unparsed')).toEqual([]);
  });

  it('never uses pull_request_target', () => {
    expect(violationsFor('pull-request-target')).toEqual([]);
  });

  it('allows write permissions only in approved release, CodeQL and Scorecard scopes', () => {
    expect(violationsFor('permission-write')).toEqual([]);
  });

  it('allows secret references only in the release publish job', () => {
    expect(violationsFor('secret-scope')).toEqual([]);
  });

  it('declares concurrency and a positive timeout for every job', () => {
    expect(violationsFor('concurrency')).toEqual([]);
    expect(violationsFor('timeout')).toEqual([]);
  });

  it('grants id-token write only to the release publish job and approved Scorecard jobs', () => {
    const scopes = workflowSources().flatMap((source) =>
      parseJobs(source.text).flatMap((job) => {
        const block = jobPermissionBlock(source.text, job);
        const hasIdToken = block?.entries.some(
          (entry) => entry.key === 'id-token' && entry.value === 'write',
        );
        return hasIdToken
          ? [
              {
                source,
                job,
                scope: `${source.name}#${job.id}`,
              },
            ]
          : [];
      }),
    );
    expect(scopes.map((entry) => entry.scope)).toContain('release.yml#publish');
    for (const { source, job, scope } of scopes) {
      expect(isApprovedWrite(source.relativePath, job, 'id-token'), scope).toBe(
        true,
      );
    }
    expect(violationsFor('permission-write')).toEqual([]);
  });
});
