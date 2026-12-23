import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  actionNames,
  actionUses,
  formatViolation,
  isApprovedWrite,
  isPinnedUse,
  jobPermissionBlock,
  parseConcurrency,
  parseJobs,
  parseTriggers,
  permissionMap,
  scanWorkflow,
  topPermissionBlock,
  workflowKeys,
  type WorkflowJob,
  type WorkflowRule,
} from './workflow-config-helpers.js';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
const workflowsDir = path.join(repoRoot, '.github', 'workflows');

function readText(relativePath: string): string {
  return readFileSync(path.join(repoRoot, relativePath), 'utf8');
}

function splitLines(text: string): string[] {
  return text.split(/\r\n|\r|\n/);
}

interface WorkflowSource {
  name: string;
  relativePath: string;
  text: string;
}

function workflowSources(): WorkflowSource[] {
  return readdirSync(workflowsDir)
    .filter((name) => /\.ya?ml$/.test(name))
    .sort()
    .map((name) => {
      const relativePath = `.github/workflows/${name}`;
      return { name, relativePath, text: readText(relativePath) };
    });
}

function requireWorkflow(name: string): string {
  const relativePath = `.github/workflows/${name}`;
  const fullPath = path.join(repoRoot, relativePath);
  if (!existsSync(fullPath)) {
    throw new Error(`Missing required workflow ${relativePath}`);
  }
  const text = readFileSync(fullPath, 'utf8');
  if (text.trim() === '') {
    throw new Error(`Required workflow ${relativePath} is empty`);
  }
  return text;
}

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
    const workflowDir = path.join(repoRoot, '.github', 'workflows');
    const occurrences = readdirSync(workflowDir)
      .filter((name) => /\.ya?ml$/.test(name))
      .flatMap((name) =>
        readText(path.join('.github', 'workflows', name))
          .split('NPM_TOKEN')
          .slice(1),
      );

    expect(occurrences).toHaveLength(1);
    const publish = jobBlock(release, 'publish');
    expect(publish).toContain('secrets.NPM_TOKEN');
    expect(jobBlock(release, 'package')).not.toContain('NPM_TOKEN');
  });

  it('maps NODE_AUTH_TOKEN once, on the stage step only', () => {
    const workflowDir = path.join(repoRoot, '.github', 'workflows');
    const occurrences = readdirSync(workflowDir)
      .filter((name) => /\.ya?ml$/.test(name))
      .flatMap((name) =>
        readText(path.join('.github', 'workflows', name))
          .split('NODE_AUTH_TOKEN')
          .slice(1),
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

  it('forbids the bare absolute path word in both workflows', () => {
    expect(ci, 'ci.yml').not.toMatch(bareTarballPath);
    expect(release, 'release.yml').not.toMatch(bareTarballPath);
  });

  it('accepts the quoted digest, verify and stage forms', () => {
    const lookalikes = [
      'sha256sum "/tmp/pack/tolkira-$TOLKIRA_VERSION.tgz"',
      'echo "$TOLKIRA_SHA256  tolkira-$TOLKIRA_VERSION.tgz" | sha256sum -c -',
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
      'release.yml',
      'scorecard.yml',
    ]);
    for (const source of sources) {
      expect(source.text.trim(), source.name).not.toBe('');
    }
  });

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

describe('workflow contract scanner', () => {
  const fixtureFile = '.github/workflows/fixture.yml';
  const compliantWorkflow = [
    'name: Fixture',
    '',
    'on:',
    '  pull_request:',
    '',
    'permissions:',
    '  contents: read',
    '',
    'concurrency:',
    '  group: fixture-${{ github.ref }}',
    '  cancel-in-progress: true',
    '',
    'jobs:',
    '  build:',
    '    runs-on: ubuntu-latest',
    '    timeout-minutes: 5',
    '    steps:',
    '      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1',
    '        with:',
    '          persist-credentials: false',
  ].join('\n');

  it('accepts a compliant workflow and reports file/line context for drift', () => {
    expect(scanWorkflow(fixtureFile, compliantWorkflow)).toEqual([]);
    const unpinned = compliantWorkflow.replace(
      'actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1',
      'actions/checkout@v7',
    );
    expect(
      scanWorkflow(fixtureFile, unpinned).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      expect.stringMatching(
        /^\.github\/workflows\/fixture\.yml:\d+: \[action-pin\] /,
      ),
    ]);
    const noComment = compliantWorkflow.replace(' # v7.0.1', '');
    expect(scanWorkflow(fixtureFile, noComment).map((v) => v.rule)).toEqual([
      'action-pin',
    ]);
  });

  it('rejects a checkout without persist-credentials false', () => {
    const replaced = compliantWorkflow.replace(
      '        with:\n          persist-credentials: false',
      '        with:\n          fetch-depth: 1',
    );
    expect(scanWorkflow(fixtureFile, replaced).map((v) => v.rule)).toEqual([
      'checkout-credentials',
    ]);
    const absent = compliantWorkflow.slice(
      0,
      compliantWorkflow.indexOf('\n        with:'),
    );
    expect(scanWorkflow(fixtureFile, absent).map((v) => v.rule)).toEqual([
      'checkout-credentials',
    ]);
  });

  it('rejects write, extra or missing top-level permissions', () => {
    const write = compliantWorkflow.replace(
      'permissions:\n  contents: read',
      'permissions:\n  contents: write',
    );
    expect(scanWorkflow(fixtureFile, write).map((v) => v.rule)).toEqual([
      'top-level-permissions',
    ]);
    const extra = compliantWorkflow.replace(
      '  contents: read\n\nconcurrency:',
      '  contents: read\n  actions: read\n\nconcurrency:',
    );
    expect(scanWorkflow(fixtureFile, extra).map((v) => v.rule)).toEqual([
      'top-level-permissions',
      'top-level-permissions',
    ]);
    const missing = compliantWorkflow.replace(
      'permissions:\n  contents: read\n\n',
      '',
    );
    expect(scanWorkflow(fixtureFile, missing).map((v) => v.rule)).toEqual([
      'top-level-permissions',
    ]);
  });

  it('rejects unexpected job write permissions and approves release publish and Scorecard scopes', () => {
    const jobWrite = compliantWorkflow.replace(
      '    timeout-minutes: 5',
      '    timeout-minutes: 5\n    permissions:\n      contents: write',
    );
    expect(scanWorkflow(fixtureFile, jobWrite).map((v) => v.rule)).toEqual([
      'permission-write',
    ]);
    const idToken = compliantWorkflow.replace(
      '    timeout-minutes: 5',
      '    timeout-minutes: 5\n    permissions:\n      contents: read\n      id-token: write',
    );
    expect(scanWorkflow(fixtureFile, idToken).map((v) => v.rule)).toEqual([
      'permission-write',
    ]);

    const releaseFixture = [
      'name: Release',
      '',
      'on:',
      '  push:',
      '',
      'permissions:',
      '  contents: read',
      '',
      'concurrency:',
      '  group: release-${{ github.ref }}',
      '  cancel-in-progress: false',
      '',
      'jobs:',
      '  publish:',
      '    runs-on: ubuntu-latest',
      '    timeout-minutes: 5',
      '    permissions:',
      '      contents: read',
      '      id-token: write',
      '    steps:',
      '      - run: echo "${{ secrets.NPM_TOKEN }}"',
    ].join('\n');
    expect(
      scanWorkflow('.github/workflows/release.yml', releaseFixture),
    ).toEqual([]);

    const scorecardFixture = [
      'name: Scorecard',
      '',
      'on:',
      '  workflow_dispatch:',
      '',
      'permissions:',
      '  contents: read',
      '',
      'concurrency:',
      '  group: scorecard-${{ github.ref }}',
      '  cancel-in-progress: true',
      '',
      'jobs:',
      '  analysis:',
      '    runs-on: ubuntu-latest',
      '    timeout-minutes: 5',
      '    permissions:',
      '      contents: read',
      '      security-events: write',
      '      id-token: write',
      '    steps:',
      `      - uses: ossf/scorecard-action@${'a'.repeat(40)} # v2.4.0`,
    ].join('\n');
    expect(
      scanWorkflow('.github/workflows/scorecard.yml', scorecardFixture),
    ).toEqual([]);
  });

  it('rejects id-token write outside the approved release publish and Scorecard action shapes', () => {
    const releaseOtherJob = [
      'name: Release',
      '',
      'on:',
      '  push:',
      '',
      'permissions:',
      '  contents: read',
      '',
      'concurrency:',
      '  group: release-${{ github.ref }}',
      '  cancel-in-progress: false',
      '',
      'jobs:',
      '  package:',
      '    runs-on: ubuntu-latest',
      '    timeout-minutes: 5',
      '    permissions:',
      '      contents: read',
      '      id-token: write',
      '    steps:',
      '      - run: echo package',
    ].join('\n');
    expect(
      scanWorkflow('.github/workflows/release.yml', releaseOtherJob).map(
        (violation) => formatViolation(violation),
      ),
    ).toEqual([
      '.github/workflows/release.yml:19: [permission-write] unexpected write permission id-token: write in job package',
    ]);

    const scorecardWithoutAction = [
      'name: Scorecard',
      '',
      'on:',
      '  workflow_dispatch:',
      '',
      'permissions:',
      '  contents: read',
      '',
      'concurrency:',
      '  group: scorecard-${{ github.ref }}',
      '  cancel-in-progress: true',
      '',
      'jobs:',
      '  analysis:',
      '    runs-on: ubuntu-latest',
      '    timeout-minutes: 5',
      '    permissions:',
      '      contents: read',
      '      security-events: write',
      '      id-token: write',
      '    steps:',
      '      # uses: ossf/scorecard-action@aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa # v2.4.0',
      '      - run: echo "ossf/scorecard-action"',
    ].join('\n');
    expect(
      scanWorkflow(
        '.github/workflows/scorecard.yml',
        scorecardWithoutAction,
      ).map((violation) => formatViolation(violation)),
    ).toEqual([
      '.github/workflows/scorecard.yml:19: [permission-write] unexpected write permission security-events: write in job analysis',
      '.github/workflows/scorecard.yml:20: [permission-write] unexpected write permission id-token: write in job analysis',
    ]);
  });

  it('rejects secrets outside the release publish job', () => {
    const leaked = compliantWorkflow.replace(
      '    timeout-minutes: 5',
      '    timeout-minutes: 5\n    env:\n      TOKEN: ${{ secrets.OTHER }}',
    );
    expect(scanWorkflow(fixtureFile, leaked).map((v) => v.rule)).toEqual([
      'secret-scope',
    ]);
  });

  it('rejects a pull_request_target trigger', () => {
    const target = compliantWorkflow.replace(
      '  pull_request:',
      '  pull_request_target:',
    );
    expect(scanWorkflow(fixtureFile, target).map((v) => v.rule)).toEqual([
      'pull-request-target',
    ]);
  });

  it('rejects missing concurrency and missing or zero timeouts', () => {
    const noConcurrency = compliantWorkflow.replace(
      'concurrency:\n  group: fixture-${{ github.ref }}\n  cancel-in-progress: true\n\n',
      '',
    );
    expect(scanWorkflow(fixtureFile, noConcurrency).map((v) => v.rule)).toEqual(
      ['concurrency'],
    );
    const noTimeout = compliantWorkflow.replace('    timeout-minutes: 5\n', '');
    expect(scanWorkflow(fixtureFile, noTimeout).map((v) => v.rule)).toEqual([
      'timeout',
    ]);
    const zeroTimeout = compliantWorkflow.replace(
      '    timeout-minutes: 5',
      '    timeout-minutes: 0',
    );
    expect(scanWorkflow(fixtureFile, zeroTimeout).map((v) => v.rule)).toEqual([
      'timeout',
    ]);
  });

  it('parses quoted job ids and arbitrary child indentation', () => {
    const quoted = compliantWorkflow.replace('  build:', "  'build':");
    expect(scanWorkflow(fixtureFile, quoted)).toEqual([]);
    const quotedNoTimeout = quoted.replace('    timeout-minutes: 5\n', '');
    expect(
      scanWorkflow(fixtureFile, quotedNoTimeout).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:14: [timeout] job build is missing a positive timeout-minutes`,
    ]);

    const lines = compliantWorkflow.split('\n');
    const fourSpace = [
      ...lines.slice(0, 13),
      ...lines.slice(13).map((line) => `  ${line}`),
    ].join('\n');
    expect(scanWorkflow(fixtureFile, fourSpace)).toEqual([]);
    const fourSpaceWrite = fourSpace.replace(
      '      timeout-minutes: 5',
      '      timeout-minutes: 5\n      permissions:\n        contents: write',
    );
    expect(
      scanWorkflow(fixtureFile, fourSpaceWrite).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:18: [permission-write] unexpected write permission contents: write in job build`,
    ]);
  });

  it('fails closed on flow-style steps, flow-style job mappings and missing jobs', () => {
    const flowStep = compliantWorkflow.replace(
      '      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1\n        with:\n          persist-credentials: false',
      '      - { uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1 }',
    );
    expect(flowStep).not.toBe(compliantWorkflow);
    expect(
      scanWorkflow(fixtureFile, flowStep).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      expect.stringMatching(
        /^\.github\/workflows\/fixture\.yml:18: \[unparsed\] unparsed step or action mapping: /,
      ),
    ]);

    const flowJob = [
      'name: Fixture',
      '',
      'on:',
      '  pull_request:',
      '',
      'permissions:',
      '  contents: read',
      '',
      'concurrency:',
      '  group: fixture-${{ github.ref }}',
      '  cancel-in-progress: true',
      '',
      'jobs:',
      '  build: { runs-on: ubuntu-latest, timeout-minutes: 5, steps: [] }',
    ].join('\n');
    expect(
      scanWorkflow(fixtureFile, flowJob).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual(
      expect.arrayContaining([
        `${fixtureFile}:13: [unparsed] jobs block declares no parseable jobs`,
        `${fixtureFile}:14: [unparsed] unparsed job mapping: build: { runs-on: ubuntu-latest, timeout-minutes: 5, steps: [] }`,
      ]),
    );

    const missingJobs = compliantWorkflow.slice(
      0,
      compliantWorkflow.indexOf('\njobs:'),
    );
    expect(
      scanWorkflow(fixtureFile, missingJobs).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([`${fixtureFile}:1: [unparsed] missing jobs block`]);
    const emptyJobs = `${missingJobs}\njobs:\n`;
    expect(
      scanWorkflow(fixtureFile, emptyJobs).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:13: [unparsed] jobs block declares no parseable jobs`,
    ]);
  });

  it('rejects flow-style steps collections and inline flow uses mappings', () => {
    const checkoutStep =
      '      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1\n        with:\n          persist-credentials: false';
    for (const flow of [
      '    steps: [{ uses: evil/action@v1 }]',
      '    steps: [{ uses: actions/checkout@v7, with: { persist-credentials: true } }]',
      '    steps: [{ uses: actions/checkout@v7, with: { persist-credentials: false } }]',
    ]) {
      const flowSteps = compliantWorkflow.replace(
        `    steps:\n${checkoutStep}`,
        flow,
      );
      expect(flowSteps, flow).not.toBe(compliantWorkflow);
      expect(
        scanWorkflow(fixtureFile, flowSteps).map((violation) =>
          formatViolation(violation),
        ),
        flow,
      ).toEqual([
        expect.stringMatching(
          /^\.github\/workflows\/fixture\.yml:17: \[unparsed\] unparsed step or action mapping: .*steps: \[/,
        ),
      ]);
    }

    const quotedUses = compliantWorkflow.replace(
      '      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1',
      '      - "uses": actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1',
    );
    expect(quotedUses).not.toBe(compliantWorkflow);
    expect(
      scanWorkflow(fixtureFile, quotedUses).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      expect.stringMatching(
        /^\.github\/workflows\/fixture\.yml:18: \[unparsed\] unparsed step or action mapping: .*"uses": actions\/checkout@/,
      ),
    ]);

    const flowUses = compliantWorkflow.replace(
      checkoutStep,
      '      { uses: evil/action@v1 }',
    );
    expect(flowUses).not.toBe(compliantWorkflow);
    const flowUsesViolations = scanWorkflow(fixtureFile, flowUses);
    expect(flowUsesViolations).toHaveLength(2);
    expect(
      flowUsesViolations.map((violation) => formatViolation(violation)),
    ).toEqual(
      expect.arrayContaining([
        expect.stringMatching(
          /^\.github\/workflows\/fixture\.yml:18: \[unparsed\] unparsed step or action mapping: .*\{ uses: evil\/action@v1 \}/,
        ),
        `${fixtureFile}:17: [unparsed] steps must be a block sequence: steps:`,
      ]),
    );

    const flowUsesValue = compliantWorkflow.replace(
      '      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1',
      '      - uses: { evil/action@v1 }',
    );
    expect(flowUsesValue).not.toBe(compliantWorkflow);
    expect(
      scanWorkflow(fixtureFile, flowUsesValue).map(
        (violation) => violation.rule,
      ),
    ).toEqual(['action-pin', 'unparsed']);
  });

  it('rejects quoted or spaced permissions headers at job and top level', () => {
    const headers = ['"permissions":', "'permissions':", 'permissions :'];
    for (const header of headers) {
      const jobWrite = compliantWorkflow.replace(
        '    timeout-minutes: 5',
        `    timeout-minutes: 5\n    ${header}\n      contents: write`,
      );
      expect(jobWrite, header).not.toBe(compliantWorkflow);
      expect(
        scanWorkflow(fixtureFile, jobWrite).map((violation) =>
          formatViolation(violation),
        ),
        header,
      ).toEqual([
        `${fixtureFile}:18: [permission-write] unexpected write permission contents: write in job build`,
      ]);

      const idTokenWrite = compliantWorkflow.replace(
        '    timeout-minutes: 5',
        `    timeout-minutes: 5\n    ${header}\n      contents: read\n      id-token: write`,
      );
      expect(
        scanWorkflow(fixtureFile, idTokenWrite).map((violation) =>
          formatViolation(violation),
        ),
        header,
      ).toEqual([
        `${fixtureFile}:19: [permission-write] unexpected write permission id-token: write in job build`,
      ]);

      const flowWrite = compliantWorkflow.replace(
        '    timeout-minutes: 5',
        `    timeout-minutes: 5\n    ${header} { contents: write, id-token: write }`,
      );
      const flowViolations = scanWorkflow(fixtureFile, flowWrite);
      expect(
        flowViolations.map((violation) => violation.rule),
        header,
      ).toEqual([
        'unparsed',
        'permission-write',
        'permission-write',
        'permission-write',
      ]);
      expect(
        flowViolations.map((violation) => violation.line),
        header,
      ).toEqual([17, 17, 17, 17]);
      expect(
        flowViolations.map((violation) => violation.detail),
        header,
      ).toEqual([
        `flow-style mapping is not supported: ${header} { contents: write, id-token: write }`,
        `job build has inline permissions "{ contents: write, id-token: write }"`,
        'unexpected write permission contents: write in job build',
        'unexpected write permission id-token: write in job build',
      ]);

      const topWrite = compliantWorkflow.replace(
        'permissions:\n  contents: read',
        `${header}\n  contents: write`,
      );
      expect(
        scanWorkflow(fixtureFile, topWrite).map((violation) =>
          formatViolation(violation),
        ),
        header,
      ).toEqual([
        `${fixtureFile}:7: [top-level-permissions] top-level permission must be contents: read only, got contents: write`,
      ]);

      const topRead = compliantWorkflow.replace(
        'permissions:\n  contents: read',
        `${header}\n  contents: read`,
      );
      expect(scanWorkflow(fixtureFile, topRead), header).toEqual([]);
    }

    const topFlow = compliantWorkflow.replace(
      'permissions:\n  contents: read',
      '"permissions": { contents: read }',
    );
    expect(
      scanWorkflow(fixtureFile, topFlow).map((violation) => violation.rule),
    ).toEqual(['unparsed', 'top-level-permissions']);
  });

  it('rejects fake pinned actions and checkout text hidden in run block scalars', () => {
    const styles = ['|', '|-', '|+', '>', '>-', '>+'];
    const scorecardWithRun = (style: string): string =>
      [
        'name: Scorecard',
        '',
        'on:',
        '  workflow_dispatch:',
        '',
        'permissions:',
        '  contents: read',
        '',
        'concurrency:',
        '  group: scorecard-${{ github.ref }}',
        '  cancel-in-progress: true',
        '',
        'jobs:',
        '  analysis:',
        '    runs-on: ubuntu-latest',
        '    timeout-minutes: 5',
        '    permissions:',
        '      contents: read',
        '      security-events: write',
        '      id-token: write',
        '    steps:',
        `      - run: ${style}`,
        `          uses: ossf/scorecard-action@${'a'.repeat(40)} # v2.4.0`,
      ].join('\n');
    for (const style of styles) {
      expect(
        scanWorkflow(
          '.github/workflows/scorecard.yml',
          scorecardWithRun(style),
        ).map((violation) => formatViolation(violation)),
        style,
      ).toEqual([
        `.github/workflows/scorecard.yml:23: [unparsed] action mapping inside a block scalar is not a step: uses: ossf/scorecard-action@${'a'.repeat(40)} # v2.4.0`,
        '.github/workflows/scorecard.yml:19: [permission-write] unexpected write permission security-events: write in job analysis',
        '.github/workflows/scorecard.yml:20: [permission-write] unexpected write permission id-token: write in job analysis',
      ]);
    }

    const checkoutStep =
      '      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1\n        with:\n          persist-credentials: false';
    const runBlockCheckout = (style: string, usesLine: string): string =>
      compliantWorkflow.replace(
        checkoutStep,
        `      - run: ${style}\n          ${usesLine}\n          persist-credentials: false`,
      );
    for (const style of styles) {
      const unpinned = runBlockCheckout(style, 'uses: actions/checkout@v7');
      expect(unpinned, style).not.toBe(compliantWorkflow);
      expect(
        scanWorkflow(fixtureFile, unpinned).map((violation) => violation.rule),
        style,
      ).toEqual(['unparsed', 'action-pin', 'checkout-credentials']);

      const pinned = runBlockCheckout(
        style,
        'uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1',
      );
      expect(
        scanWorkflow(fixtureFile, pinned).map((violation) => violation.rule),
        style,
      ).toEqual(['unparsed', 'checkout-credentials']);
    }

    for (const style of styles) {
      const hiddenPersist = compliantWorkflow.replace(
        '        with:\n          persist-credentials: false',
        `        run: ${style}\n          persist-credentials: false`,
      );
      expect(hiddenPersist, style).not.toBe(compliantWorkflow);
      expect(
        scanWorkflow(fixtureFile, hiddenPersist).map((violation) =>
          formatViolation(violation),
        ),
        style,
      ).toEqual([
        `${fixtureFile}:18: [checkout-credentials] actions/checkout must set persist-credentials: false`,
      ]);
    }
  });

  it('accepts canonical repository workflows and compliant fixtures without violations', () => {
    const sources = workflowSources();
    expect(sources.map((source) => source.name)).toEqual([
      'ci.yml',
      'codeql.yml',
      'release.yml',
      'scorecard.yml',
    ]);
    for (const source of sources) {
      expect(
        scanWorkflow(source.relativePath, source.text),
        source.name,
      ).toEqual([]);
    }
    expect(scanWorkflow(fixtureFile, compliantWorkflow)).toEqual([]);
  });

  it('scopes checkout credential checks to the job that owns each steps block', () => {
    const sha = '3d3c42e5aac5ba805825da76410c181273ba90b1';
    const multiJob = [
      'name: Multi',
      '',
      'on:',
      '  pull_request:',
      '',
      'permissions:',
      '  contents: read',
      '',
      'concurrency:',
      '  group: multi-${{ github.ref }}',
      '  cancel-in-progress: true',
      '',
      'jobs:',
      '  first:',
      '    runs-on: ubuntu-latest',
      '    timeout-minutes: 5',
      '    steps:',
      `      - uses: actions/checkout@${sha} # v7.0.1`,
      '        with:',
      '          persist-credentials: false',
      '  second:',
      '    runs-on: ubuntu-latest',
      '    timeout-minutes: 5',
      '    steps:',
      `      - uses: actions/checkout@${sha} # v7.0.1`,
    ].join('\n');
    expect(
      scanWorkflow(fixtureFile, multiJob).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:25: [checkout-credentials] actions/checkout must set persist-credentials: false`,
    ]);
  });

  it('sees uses keys with whitespace before the colon for pins, checkouts and approved writes', () => {
    const sha = '3d3c42e5aac5ba805825da76410c181273ba90b1';
    const spacedCheckout = compliantWorkflow.replace(
      `      - uses: actions/checkout@${sha} # v7.0.1`,
      `      - uses : actions/checkout@${sha} # v7.0.1`,
    );
    expect(spacedCheckout).not.toBe(compliantWorkflow);
    expect(scanWorkflow(fixtureFile, spacedCheckout)).toEqual([]);

    const spacedCheckoutNoPersist = compliantWorkflow.replace(
      `      - uses: actions/checkout@${sha} # v7.0.1\n        with:\n          persist-credentials: false`,
      `      - uses : actions/checkout@${sha} # v7.0.1`,
    );
    expect(
      scanWorkflow(fixtureFile, spacedCheckoutNoPersist).map(
        (violation) => violation.rule,
      ),
    ).toEqual(['checkout-credentials']);

    const spacedUnpinned = compliantWorkflow.replace(
      `      - uses: actions/checkout@${sha} # v7.0.1`,
      '      - uses : evil/action@v1',
    );
    expect(
      scanWorkflow(fixtureFile, spacedUnpinned).map(
        (violation) => violation.rule,
      ),
    ).toEqual(['action-pin']);

    const scorecardWorkflow = (actionLine: string): string =>
      [
        'name: Scorecard',
        '',
        'on:',
        '  workflow_dispatch:',
        '',
        'permissions:',
        '  contents: read',
        '',
        'concurrency:',
        '  group: scorecard-${{ github.ref }}',
        '  cancel-in-progress: true',
        '',
        'jobs:',
        '  analysis:',
        '    runs-on: ubuntu-latest',
        '    timeout-minutes: 5',
        '    permissions:',
        '      contents: read',
        '      security-events: write',
        '      id-token: write',
        '    steps:',
        actionLine,
      ].join('\n');
    expect(
      scanWorkflow(
        '.github/workflows/scorecard.yml',
        scorecardWorkflow(
          `      - uses : ossf/scorecard-action@${'a'.repeat(40)} # v2.4.0`,
        ),
      ),
    ).toEqual([]);
    expect(
      scanWorkflow(
        '.github/workflows/scorecard.yml',
        scorecardWorkflow('      - uses : ossf/scorecard-action@v2.4.0'),
      ).map((violation) => violation.rule),
    ).toEqual(['action-pin', 'permission-write', 'permission-write']);

    const hiddenSpacedCheckout = compliantWorkflow.replace(
      `      - uses: actions/checkout@${sha} # v7.0.1\n        with:\n          persist-credentials: false`,
      `      - run: |\n          uses : actions/checkout@${sha} # v7.0.1`,
    );
    expect(
      scanWorkflow(fixtureFile, hiddenSpacedCheckout).map(
        (violation) => violation.rule,
      ),
    ).toEqual(['unparsed', 'checkout-credentials']);
  });

  it('rejects uses values that are not inline scalars', () => {
    const sha = '3d3c42e5aac5ba805825da76410c181273ba90b1';
    const continuation = compliantWorkflow.replace(
      `      - uses: actions/checkout@${sha} # v7.0.1`,
      '      - uses:\n          evil/action@v1',
    );
    expect(continuation).not.toBe(compliantWorkflow);
    expect(
      scanWorkflow(fixtureFile, continuation).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:18: [unparsed] uses must be an inline scalar: - uses:`,
    ]);

    for (const header of ['uses: |', 'uses: >-']) {
      const blockValue = compliantWorkflow.replace(
        `      - uses: actions/checkout@${sha} # v7.0.1`,
        `      - ${header}\n          evil/action@v1`,
      );
      expect(blockValue, header).not.toBe(compliantWorkflow);
      expect(
        scanWorkflow(fixtureFile, blockValue).map((violation) =>
          formatViolation(violation),
        ),
        header,
      ).toEqual([
        `${fixtureFile}:18: [action-pin] action is not a 40-hex pin with a version comment: - ${header}`,
        `${fixtureFile}:18: [unparsed] uses must be an inline scalar: - ${header}`,
      ]);
    }
  });

  it('rejects flow-style step collections and non-empty steps values', () => {
    const sha = '3d3c42e5aac5ba805825da76410c181273ba90b1';
    const checkoutStep = `      - uses: actions/checkout@${sha} # v7.0.1\n        with:\n          persist-credentials: false`;
    const continuationFlow = compliantWorkflow.replace(
      `    steps:\n${checkoutStep}`,
      '    steps:\n      [ { uses: evil/action@v1 } ]',
    );
    expect(continuationFlow).not.toBe(compliantWorkflow);
    expect(
      scanWorkflow(fixtureFile, continuationFlow).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:18: [unparsed] flow-style collection is not supported: [ { uses: evil/action@v1 } ]`,
    ]);

    const anchoredSteps = compliantWorkflow.replace(
      `    steps:\n${checkoutStep}`,
      `    steps: &steps\n      - uses: actions/checkout@${sha} # v7.0.1`,
    );
    expect(
      scanWorkflow(fixtureFile, anchoredSteps).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:17: [unparsed] YAML anchor, alias or tag is not supported: steps: &steps`,
    ]);

    const inlineSteps = compliantWorkflow.replace(
      `    steps:\n${checkoutStep}`,
      '    steps: null',
    );
    expect(
      scanWorkflow(fixtureFile, inlineSteps).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:17: [unparsed] steps must be a block sequence: steps: null`,
    ]);
  });

  it('rejects YAML anchors, aliases and tags on steps and structural lines', () => {
    const sha = '3d3c42e5aac5ba805825da76410c181273ba90b1';
    const checkoutStep = `      - uses: actions/checkout@${sha} # v7.0.1\n        with:\n          persist-credentials: false`;
    for (const stepLine of [
      '      - &step { uses: evil/action@v1 }',
      '      - !!map { uses: evil/action@v1 }',
      '      - !map { uses: evil/action@v1 }',
    ]) {
      const workflow = compliantWorkflow.replace(checkoutStep, stepLine);
      expect(workflow, stepLine).not.toBe(compliantWorkflow);
      expect(
        scanWorkflow(fixtureFile, workflow).map((violation) =>
          formatViolation(violation),
        ),
        stepLine,
      ).toEqual([
        `${fixtureFile}:18: [unparsed] YAML anchor, alias or tag is not supported: ${stepLine.trim()}`,
      ]);
    }

    const aliasSteps = [
      'name: Fixture',
      '',
      'on:',
      '  pull_request:',
      '',
      'permissions:',
      '  contents: read',
      '',
      'concurrency:',
      '  group: fixture-${{ github.ref }}',
      '  cancel-in-progress: true',
      '',
      `x-step: &step { uses: actions/checkout@${sha} } # v7.0.1`,
      '',
      'jobs:',
      '  build:',
      '    runs-on: ubuntu-latest',
      '    timeout-minutes: 5',
      '    steps:',
      '      - *step',
    ].join('\n');
    expect(
      scanWorkflow(fixtureFile, aliasSteps).map(
        (violation) => `${violation.line}:${violation.rule}`,
      ),
    ).toEqual(['13:unparsed', '20:unparsed']);

    const mergeAlias = compliantWorkflow.replace(
      '    runs-on: ubuntu-latest',
      '    <<: *base\n    runs-on: ubuntu-latest',
    );
    expect(
      scanWorkflow(fixtureFile, mergeAlias).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:15: [unparsed] YAML anchor, alias or tag is not supported: <<: *base`,
    ]);
  });

  it('rejects multi-document YAML and duplicate steps or permissions keys', () => {
    const sha = '3d3c42e5aac5ba805825da76410c181273ba90b1';
    const checkoutStep = `      - uses: actions/checkout@${sha} # v7.0.1\n        with:\n          persist-credentials: false`;

    expect(
      scanWorkflow(fixtureFile, `${compliantWorkflow}\n---\nname: Second`).map(
        (violation) => formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:21: [unparsed] multi-document YAML is not supported: ---`,
    ]);
    expect(
      scanWorkflow(fixtureFile, `${compliantWorkflow}\n...`).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:21: [unparsed] multi-document YAML is not supported: ...`,
    ]);

    const duplicateSteps = compliantWorkflow.replace(
      checkoutStep,
      `${checkoutStep}\n    steps:\n      - uses: actions/checkout@${sha} # v7.0.1`,
    );
    expect(duplicateSteps).not.toBe(compliantWorkflow);
    expect(
      scanWorkflow(fixtureFile, duplicateSteps).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:21: [unparsed] job build has duplicate steps keys`,
    ]);

    const duplicateTopPermissions = compliantWorkflow.replace(
      'permissions:\n  contents: read',
      'permissions:\n  contents: read\n\npermissions:\n  contents: read',
    );
    expect(
      scanWorkflow(fixtureFile, duplicateTopPermissions).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:9: [unparsed] duplicate top-level permissions block`,
      `${fixtureFile}:9: [top-level-permissions] duplicate top-level permissions block`,
    ]);

    const duplicateJobPermissions = compliantWorkflow.replace(
      '    timeout-minutes: 5',
      '    timeout-minutes: 5\n    permissions:\n      contents: read\n    permissions:\n      contents: write',
    );
    expect(
      scanWorkflow(fixtureFile, duplicateJobPermissions).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:19: [unparsed] job build has duplicate permissions blocks`,
      `${fixtureFile}:19: [permission-write] job build has duplicate permissions blocks`,
      `${fixtureFile}:20: [permission-write] unexpected write permission contents: write in job build`,
    ]);

    const explicitKey = compliantWorkflow.replace(
      `      - uses: actions/checkout@${sha} # v7.0.1`,
      '      - ? uses\n        : evil/action@v1',
    );
    expect(explicitKey).not.toBe(compliantWorkflow);
    expect(
      scanWorkflow(fixtureFile, explicitKey).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:18: [unparsed] explicit YAML mapping key is not supported: - ? uses`,
      `${fixtureFile}:19: [unparsed] explicit YAML mapping key is not supported: : evil/action@v1`,
      `${fixtureFile}:19: [action-pin] action is not a 40-hex pin with a version comment: : evil/action@v1`,
    ]);

    const duplicateJobs = `${compliantWorkflow}\n\njobs:\n  other:\n    runs-on: ubuntu-latest\n    timeout-minutes: 5\n    steps:\n      - uses: actions/checkout@${sha} # v7.0.1`;
    expect(
      scanWorkflow(fixtureFile, duplicateJobs).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:22: [unparsed] duplicate top-level jobs declaration`,
    ]);
  });

  it('rejects split explicit-key uses across plain and block-scalar keys', () => {
    const sha = '3d3c42e5aac5ba805825da76410c181273ba90b1';
    const stepsWorkflow = (steps: string[]): string =>
      compliantWorkflow.replace(
        `    steps:\n      - uses: actions/checkout@${sha} # v7.0.1\n        with:\n          persist-credentials: false`,
        ['    steps:', ...steps].join('\n'),
      );
    const explicitKeySteps = (
      keyHeader: string,
      value: string,
      withLines: string[] = [],
    ): string[] => [
      '      - name: x',
      '        ?',
      ...keyHeader.split('\n').map((line) => `          ${line}`),
      '        :',
      `          ${value}`,
      ...withLines,
    ];

    const splitPlain = (value: string, withLines: string[] = []): string =>
      stepsWorkflow([
        '      - name: x',
        '        ?',
        '          uses',
        '        :',
        `          ${value}`,
        ...withLines,
      ]);

    const unpinned = stepsWorkflow(explicitKeySteps('uses', 'evil/action@v1'));
    expect(unpinned).not.toBe(compliantWorkflow);
    expect(
      scanWorkflow(fixtureFile, unpinned).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:19: [unparsed] explicit YAML mapping key is not supported: ?`,
      `${fixtureFile}:20: [unparsed] uses must be an inline scalar: uses`,
      `${fixtureFile}:22: [action-pin] action is not a 40-hex pin with a version comment: evil/action@v1`,
    ]);

    const pinnedCheckout = splitPlain(`actions/checkout@${sha} # v7.0.1`, [
      '        with:',
      '          persist-credentials: true',
    ]);
    expect(pinnedCheckout).not.toBe(compliantWorkflow);
    expect(
      scanWorkflow(fixtureFile, pinnedCheckout).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:19: [unparsed] explicit YAML mapping key is not supported: ?`,
      `${fixtureFile}:20: [unparsed] uses must be an inline scalar: uses`,
      `${fixtureFile}:22: [checkout-credentials] actions/checkout must set persist-credentials: false`,
    ]);

    const localAction = splitPlain('./local-action');
    expect(
      scanWorkflow(fixtureFile, localAction).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:19: [unparsed] explicit YAML mapping key is not supported: ?`,
      `${fixtureFile}:20: [unparsed] uses must be an inline scalar: uses`,
    ]);

    for (const blockHeader of ['>-', '|']) {
      const blockUnpinned = stepsWorkflow(
        explicitKeySteps(`${blockHeader}\n  uses`, 'actions/checkout@v7', [
          '        with:',
          '          persist-credentials: true',
        ]),
      );
      expect(blockUnpinned, blockHeader).not.toBe(compliantWorkflow);
      expect(
        scanWorkflow(fixtureFile, blockUnpinned).map((violation) =>
          formatViolation(violation),
        ),
        blockHeader,
      ).toEqual([
        `${fixtureFile}:19: [unparsed] explicit YAML mapping key is not supported: ?`,
        `${fixtureFile}:20: [unparsed] uses must be an inline scalar: ${blockHeader}`,
        `${fixtureFile}:23: [action-pin] action is not a 40-hex pin with a version comment: actions/checkout@v7`,
        `${fixtureFile}:23: [checkout-credentials] actions/checkout must set persist-credentials: false`,
      ]);

      const blockPinned = stepsWorkflow(
        explicitKeySteps(
          `${blockHeader}\n  uses`,
          `actions/checkout@${sha} # v7.0.1`,
          ['        with:', '          persist-credentials: true'],
        ),
      );
      expect(
        scanWorkflow(fixtureFile, blockPinned).map((violation) =>
          formatViolation(violation),
        ),
        blockHeader,
      ).toEqual([
        `${fixtureFile}:19: [unparsed] explicit YAML mapping key is not supported: ?`,
        `${fixtureFile}:20: [unparsed] uses must be an inline scalar: ${blockHeader}`,
        `${fixtureFile}:23: [checkout-credentials] actions/checkout must set persist-credentials: false`,
      ]);
    }

    const inlineExplicitPinned = stepsWorkflow([
      '      - ? uses',
      '        :',
      `          actions/checkout@${sha} # v7.0.1`,
      '        with:',
      '          persist-credentials: true',
    ]);
    expect(
      scanWorkflow(fixtureFile, inlineExplicitPinned).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:18: [unparsed] explicit YAML mapping key is not supported: - ? uses`,
      `${fixtureFile}:20: [checkout-credentials] actions/checkout must set persist-credentials: false`,
    ]);
  });

  it('applies permission, step and with policies to split explicit keys', () => {
    const sha = '3d3c42e5aac5ba805825da76410c181273ba90b1';
    const jobPermissions = compliantWorkflow.replace(
      '    timeout-minutes: 5',
      [
        '    timeout-minutes: 5',
        '    ?',
        '      permissions',
        '    :',
        '      contents: write',
      ].join('\n'),
    );
    expect(
      scanWorkflow(fixtureFile, jobPermissions).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:17: [unparsed] explicit YAML mapping key is not supported: ?`,
      `${fixtureFile}:20: [permission-write] unexpected write permission contents: write in job build`,
    ]);

    const stepsSplit = compliantWorkflow.replace(
      `    steps:\n      - uses: actions/checkout@${sha} # v7.0.1\n        with:\n          persist-credentials: false`,
      ['    ?', '      steps', '    :', '      - uses: evil/action@v1'].join(
        '\n',
      ),
    );
    expect(
      scanWorkflow(fixtureFile, stepsSplit).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:17: [unparsed] explicit YAML mapping key is not supported: ?`,
      `${fixtureFile}:20: [action-pin] action is not a 40-hex pin with a version comment: - uses: evil/action@v1`,
    ]);

    const withSplit = compliantWorkflow.replace(
      `      - uses: actions/checkout@${sha} # v7.0.1\n        with:\n          persist-credentials: false`,
      [
        `      - uses: actions/checkout@${sha} # v7.0.1`,
        '        ?',
        '          with',
        '        :',
        '          persist-credentials: true',
      ].join('\n'),
    );
    expect(
      scanWorkflow(fixtureFile, withSplit).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:19: [unparsed] explicit YAML mapping key is not supported: ?`,
      `${fixtureFile}:18: [checkout-credentials] actions/checkout must set persist-credentials: false`,
    ]);
  });

  it('fails closed on explicit-key job uses and release publish actions', () => {
    const jobUses = [
      'name: Fixture',
      '',
      'on:',
      '  pull_request:',
      '',
      'permissions:',
      '  contents: read',
      '',
      'concurrency:',
      '  group: fixture-${{ github.ref }}',
      '  cancel-in-progress: true',
      '',
      'jobs:',
      '  call:',
      '    timeout-minutes: 5',
      '    ?',
      '      uses',
      '    :',
      '      evil/repo/.github/workflows/x.yml@v1',
    ].join('\n');
    expect(
      scanWorkflow(fixtureFile, jobUses).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:16: [unparsed] explicit YAML mapping key is not supported: ?`,
      `${fixtureFile}:17: [unparsed] uses must be an inline scalar: uses`,
      `${fixtureFile}:19: [action-pin] action is not a 40-hex pin with a version comment: evil/repo/.github/workflows/x.yml@v1`,
    ]);

    const releasePublish = [
      'name: Release',
      '',
      'on:',
      '  push:',
      '',
      'permissions:',
      '  contents: read',
      '',
      'concurrency:',
      '  group: release-${{ github.ref }}',
      '  cancel-in-progress: false',
      '',
      'jobs:',
      '  publish:',
      '    runs-on: ubuntu-latest',
      '    timeout-minutes: 5',
      '    permissions:',
      '      contents: read',
      '      id-token: write',
      '    steps:',
      '      - run: echo "${{ secrets.NPM_TOKEN }}"',
      '      - name: x',
      '        ?',
      '          uses',
      '        :',
      '          evil/action@v1',
    ].join('\n');
    expect(
      scanWorkflow('.github/workflows/release.yml', releasePublish).map(
        (violation) => formatViolation(violation),
      ),
    ).toEqual([
      '.github/workflows/release.yml:23: [unparsed] explicit YAML mapping key is not supported: ?',
      '.github/workflows/release.yml:24: [unparsed] uses must be an inline scalar: uses',
      '.github/workflows/release.yml:26: [action-pin] action is not a 40-hex pin with a version comment: evil/action@v1',
    ]);
  });

  it('decodes escaped quoted mapping keys and enforces policy on the decoded keys', () => {
    const sha = '3d3c42e5aac5ba805825da76410c181273ba90b1';
    const escapedJobPermissions = compliantWorkflow.replace(
      '    timeout-minutes: 5',
      '    timeout-minutes: 5\n    "permiss\\u0069ons":\n      contents: write',
    );
    expect(
      scanWorkflow(fixtureFile, escapedJobPermissions).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:18: [permission-write] unexpected write permission contents: write in job build`,
    ]);

    const escapedTopPermissions = compliantWorkflow.replace(
      'permissions:\n  contents: read',
      '"permiss\\u0069ons":\n  contents: read',
    );
    expect(scanWorkflow(fixtureFile, escapedTopPermissions)).toEqual([]);

    const escapedTopWrite = compliantWorkflow.replace(
      'permissions:\n  contents: read',
      '"permiss\\u0069ons":\n  contents: write',
    );
    expect(
      scanWorkflow(fixtureFile, escapedTopWrite).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:7: [top-level-permissions] top-level permission must be contents: read only, got contents: write`,
    ]);

    const escapedUses = compliantWorkflow.replace(
      `      - uses: actions/checkout@${sha} # v7.0.1`,
      '      - "us\\u0065s": evil/action@v1',
    );
    expect(escapedUses).not.toBe(compliantWorkflow);
    expect(
      scanWorkflow(fixtureFile, escapedUses).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:18: [unparsed] unparsed step or action mapping: - "us\\u0065s": evil/action@v1`,
    ]);
  });

  it('masks anchored and tagged block scalar headers so hidden actions cannot approve writes', () => {
    const sha = '3d3c42e5aac5ba805825da76410c181273ba90b1';
    const scorecardWorkflow = (stepLine: string, bodyLine: string): string =>
      [
        'name: Scorecard',
        '',
        'on:',
        '  workflow_dispatch:',
        '',
        'permissions:',
        '  contents: read',
        '',
        'concurrency:',
        '  group: scorecard-${{ github.ref }}',
        '  cancel-in-progress: true',
        '',
        'jobs:',
        '  analysis:',
        '    runs-on: ubuntu-latest',
        '    timeout-minutes: 5',
        '    permissions:',
        '      contents: read',
        '      security-events: write',
        '      id-token: write',
        '    steps:',
        stepLine,
        bodyLine,
      ].join('\n');
    const keyedHeaders = [
      '&a |',
      '!!str |',
      '!x |',
      '&a |-',
      '&a |2',
      '!!str >+2',
      '!x >-',
    ];
    const itemHeaders = [
      '&a |',
      '!!str |',
      '!x |',
      '&a |2-',
      '!!str >-',
      '!x |+',
    ];
    const fakeScorecard = `          - uses: ossf/scorecard-action@${'a'.repeat(40)} # v2.4.0`;
    for (const header of keyedHeaders) {
      const violations = scanWorkflow(
        '.github/workflows/scorecard.yml',
        scorecardWorkflow(`      - run: ${header}`, fakeScorecard),
      ).map((violation) => formatViolation(violation));
      expect(violations, header).toEqual([
        expect.stringMatching(
          /^\.github\/workflows\/scorecard\.yml:22: \[unparsed\] /,
        ),
        expect.stringMatching(
          /^\.github\/workflows\/scorecard\.yml:23: \[unparsed\] /,
        ),
        '.github/workflows/scorecard.yml:19: [permission-write] unexpected write permission security-events: write in job analysis',
        '.github/workflows/scorecard.yml:20: [permission-write] unexpected write permission id-token: write in job analysis',
      ]);
    }
    for (const header of itemHeaders) {
      const violations = scanWorkflow(
        '.github/workflows/scorecard.yml',
        scorecardWorkflow(`      - ${header}`, fakeScorecard),
      ).map((violation) => formatViolation(violation));
      expect(violations, header).toEqual([
        expect.stringMatching(
          /^\.github\/workflows\/scorecard\.yml:22: \[unparsed\] /,
        ),
        expect.stringMatching(
          /^\.github\/workflows\/scorecard\.yml:23: \[unparsed\] /,
        ),
        '.github/workflows/scorecard.yml:19: [permission-write] unexpected write permission security-events: write in job analysis',
        '.github/workflows/scorecard.yml:20: [permission-write] unexpected write permission id-token: write in job analysis',
      ]);
    }

    const checkoutStep = `      - uses: actions/checkout@${sha} # v7.0.1\n        with:\n          persist-credentials: false`;
    const fakeCheckout = `          uses: actions/checkout@${sha} # v7.0.1`;
    const headerGroups = [
      {
        headers: keyedHeaders,
        line: (header: string) => `      - run: ${header}`,
      },
      { headers: itemHeaders, line: (header: string) => `      - ${header}` },
    ];
    for (const group of headerGroups) {
      for (const header of group.headers) {
        const workflow = compliantWorkflow.replace(
          checkoutStep,
          `${group.line(header)}\n${fakeCheckout}\n          persist-credentials: false`,
        );
        expect(
          scanWorkflow(fixtureFile, workflow).map((violation) =>
            formatViolation(violation),
          ),
          header,
        ).toEqual([
          expect.stringMatching(
            /^\.github\/workflows\/fixture\.yml:18: \[unparsed\] /,
          ),
          `${fixtureFile}:19: [unparsed] action mapping inside a block scalar is not a step: uses: actions/checkout@${sha} # v7.0.1`,
          `${fixtureFile}:19: [checkout-credentials] actions/checkout must be a real step setting persist-credentials: false`,
        ]);
      }
    }
  });

  it('parses bare-dash and indentless step sequences without eating sibling keys', () => {
    const sha = '3d3c42e5aac5ba805825da76410c181273ba90b1';
    const checkoutStep = `      - uses: actions/checkout@${sha} # v7.0.1\n        with:\n          persist-credentials: false`;
    const stepsTarget = `    steps:\n${checkoutStep}`;
    const missingViolation = (line: number): string[] => [
      `${fixtureFile}:${line}: [checkout-credentials] actions/checkout must set persist-credentials: false`,
    ];

    const indentlessMissing = compliantWorkflow.replace(
      stepsTarget,
      `    steps:\n    - uses: actions/checkout@${sha} # v7.0.1\n      with:\n        fetch-depth: 1`,
    );
    expect(indentlessMissing).not.toBe(compliantWorkflow);
    expect(
      scanWorkflow(fixtureFile, indentlessMissing).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual(missingViolation(18));
    const indentlessPresent = compliantWorkflow.replace(
      stepsTarget,
      `    steps:\n    - uses: actions/checkout@${sha} # v7.0.1\n      with:\n        persist-credentials: false`,
    );
    expect(scanWorkflow(fixtureFile, indentlessPresent)).toEqual([]);

    const bareDashMissing = compliantWorkflow.replace(
      stepsTarget,
      `    steps:\n      -\n        uses: actions/checkout@${sha} # v7.0.1\n        with:\n          fetch-depth: 1`,
    );
    expect(
      scanWorkflow(fixtureFile, bareDashMissing).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual(missingViolation(19));
    const bareDashPresent = compliantWorkflow.replace(
      stepsTarget,
      `    steps:\n      -\n        name: Checkout\n        uses: actions/checkout@${sha} # v7.0.1\n        with:\n          persist-credentials: false`,
    );
    expect(scanWorkflow(fixtureFile, bareDashPresent)).toEqual([]);

    const commentDashMissing = compliantWorkflow.replace(
      stepsTarget,
      `    steps:\n      - # checkout\n        uses: actions/checkout@${sha} # v7.0.1\n        with:\n          fetch-depth: 1`,
    );
    expect(
      scanWorkflow(fixtureFile, commentDashMissing).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual(missingViolation(19));
    const commentDashPresent = compliantWorkflow.replace(
      stepsTarget,
      `    steps:\n      - # checkout\n        uses: actions/checkout@${sha} # v7.0.1\n        with:\n          persist-credentials: false`,
    );
    expect(scanWorkflow(fixtureFile, commentDashPresent)).toEqual([]);

    const siblingSequence = compliantWorkflow.replace(
      stepsTarget,
      `    steps:\n    - uses: actions/checkout@${sha} # v7.0.1\n      with:\n        persist-credentials: false\n    needs:\n    - lint`,
    );
    expect(siblingSequence).not.toBe(compliantWorkflow);
    const job = parseJobs(siblingSequence)[0];
    expect(job).toBeDefined();
    if (!job) throw new Error('expected a parsed job');
    expect(job.steps).toHaveLength(1);
    expect(scanWorkflow(fixtureFile, siblingSequence)).toEqual([]);

    const nestedSequence = compliantWorkflow.replace(
      '          persist-credentials: false',
      [
        '          persist-credentials: false',
        '          nested:',
        `            - uses: actions/checkout@${sha} # v7.0.1`,
        '            - run: echo nested',
      ].join('\n'),
    );
    expect(nestedSequence).not.toBe(compliantWorkflow);
    expect(scanWorkflow(fixtureFile, nestedSequence)).toEqual([]);
  });

  it('matches checkout refs case-insensitively and ignores commented credentials', () => {
    const sha = '3d3c42e5aac5ba805825da76410c181273ba90b1';
    const checkoutStep = `      - uses: actions/checkout@${sha} # v7.0.1\n        with:\n          persist-credentials: false`;
    const mixedCheckout = compliantWorkflow.replace(
      checkoutStep,
      `      - uses: Actions/Checkout@${sha} # v7.0.1\n        with:\n          persist-credentials: false`,
    );
    expect(mixedCheckout).not.toBe(compliantWorkflow);
    expect(scanWorkflow(fixtureFile, mixedCheckout)).toEqual([]);

    const commentedCredential = mixedCheckout.replace(
      '          persist-credentials: false',
      '          # persist-credentials: false\n          fetch-depth: 1',
    );
    expect(
      scanWorkflow(fixtureFile, commentedCredential).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:18: [checkout-credentials] actions/checkout must set persist-credentials: false`,
    ]);

    const hiddenMixedCheckout = compliantWorkflow.replace(
      checkoutStep,
      `      - run: |\n          uses: Actions/Checkout@${sha} # v7.0.1`,
    );
    expect(
      scanWorkflow(fixtureFile, hiddenMixedCheckout).map((v) => v.rule),
    ).toEqual(['unparsed', 'checkout-credentials']);

    const persistedCredential = compliantWorkflow.replace(
      '          persist-credentials: false',
      '          persist-credentials: true',
    );
    expect(
      scanWorkflow(fixtureFile, persistedCredential).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:18: [checkout-credentials] actions/checkout must set persist-credentials: false`,
    ]);
  });

  it('rejects quoted, block-scalar and spaced secrets outside release publish', () => {
    const sha = '3d3c42e5aac5ba805825da76410c181273ba90b1';
    const checkoutStep = `      - uses: actions/checkout@${sha} # v7.0.1\n        with:\n          persist-credentials: false`;

    const quotedSingle = compliantWorkflow.replace(
      checkoutStep,
      `${checkoutStep}\n      - run: 'echo " # \${{ secrets.OTHER }}"'`,
    );
    expect(quotedSingle).not.toBe(compliantWorkflow);
    expect(
      scanWorkflow(fixtureFile, quotedSingle).map((v) => `${v.line}:${v.rule}`),
    ).toEqual(['21:secret-scope']);

    const quotedDouble = compliantWorkflow.replace(
      checkoutStep,
      `${checkoutStep}\n      - run: "echo # \${{ secrets.OTHER }}"`,
    );
    expect(
      scanWorkflow(fixtureFile, quotedDouble).map((v) => `${v.line}:${v.rule}`),
    ).toEqual(['21:secret-scope']);

    const blockScalar = compliantWorkflow.replace(
      checkoutStep,
      [
        checkoutStep,
        '      - run: |',
        '          echo " # ${{ secrets.OTHER }}"',
        '          printf \' # %s\' "${{ secrets.NEXT }}"',
        '          # ${{ secrets.COMMENT }}',
      ].join('\n'),
    );
    expect(
      scanWorkflow(fixtureFile, blockScalar).map((v) => `${v.line}:${v.rule}`),
    ).toEqual(['22:secret-scope', '23:secret-scope', '24:secret-scope']);

    const spacedSecrets = compliantWorkflow.replace(
      '    timeout-minutes: 5',
      [
        '    timeout-minutes: 5',
        '    env:',
        '      TOKEN: ${{ secrets . OTHER }}',
        "      NEXT: ${{ secrets [ 'OTHER' ] }}",
      ].join('\n'),
    );
    expect(
      scanWorkflow(fixtureFile, spacedSecrets).map(
        (v) => `${v.line}:${v.rule}`,
      ),
    ).toEqual(['18:secret-scope', '19:secret-scope']);

    const releasePackageSecret = [
      'name: Release',
      '',
      'on:',
      '  push:',
      '',
      'permissions:',
      '  contents: read',
      '',
      'concurrency:',
      '  group: release-${{ github.ref }}',
      '  cancel-in-progress: false',
      '',
      'jobs:',
      '  package:',
      '    runs-on: ubuntu-latest',
      '    timeout-minutes: 5',
      '    env:',
      '      TOKEN: ${{ secrets.NPM_TOKEN }}',
      '    steps:',
      '      - run: echo package',
    ].join('\n');
    expect(
      scanWorkflow('.github/workflows/release.yml', releasePackageSecret).map(
        (v) => v.rule,
      ),
    ).toEqual(['secret-scope']);
  });

  it('fails closed on double-quoted YAML escapes and flow-style on maps', () => {
    const sha = '3d3c42e5aac5ba805825da76410c181273ba90b1';
    const checkoutStep = `      - uses: actions/checkout@${sha} # v7.0.1\n        with:\n          persist-credentials: false`;
    const escapedScalar = compliantWorkflow.replace(
      '    timeout-minutes: 5',
      [
        '    timeout-minutes: 5',
        '    env:',
        '      TOKEN: "${{ secre\\u0074s.NPM_TOKEN }}"',
      ].join('\n'),
    );
    expect(escapedScalar).not.toBe(compliantWorkflow);
    const scalarViolations = scanWorkflow(fixtureFile, escapedScalar);
    expect(scalarViolations.map((v) => `${v.line}:${v.rule}`)).toEqual([
      '18:secret-scope',
    ]);
    expect(scalarViolations[0]?.detail).toBe(
      'secret references are only allowed in the release publish job',
    );

    const escapedFlowOn = compliantWorkflow.replace(
      'on:\n  pull_request:',
      'on: { "pull_request\\u005ftarget": {} }',
    );
    expect(escapedFlowOn).not.toBe(compliantWorkflow);
    const flowEscapeViolations = scanWorkflow(fixtureFile, escapedFlowOn);
    expect(flowEscapeViolations.map((v) => `${v.line}:${v.rule}`)).toEqual([
      '3:unparsed',
      '3:pull-request-target',
    ]);
    expect(flowEscapeViolations[0]?.detail).toContain(
      'flow-style on mapping is not supported',
    );

    const flowOn = compliantWorkflow.replace(
      'on:\n  pull_request:',
      'on: { workflow_dispatch: {} }',
    );
    expect(flowOn).not.toBe(compliantWorkflow);
    expect(
      scanWorkflow(fixtureFile, flowOn).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([
      `${fixtureFile}:3: [unparsed] flow-style on mapping is not supported: on: { workflow_dispatch: {} }`,
    ]);

    const flowTarget = compliantWorkflow.replace(
      'on:\n  pull_request:',
      'on: { pull_request_target: {} }',
    );
    expect(
      scanWorkflow(fixtureFile, flowTarget).map((v) => `${v.line}:${v.rule}`),
    ).toEqual(['3:unparsed', '3:pull-request-target']);

    const ignoredEscapes = compliantWorkflow
      .replace('name: Fixture', 'name: Fixture # "\\u0073ecrets"')
      .replace(
        checkoutStep,
        [checkoutStep, '      - run: |', '          echo "\\u0073ecrets"'].join(
          '\n',
        ),
      );
    expect(ignoredEscapes).not.toBe(compliantWorkflow);
    expect(scanWorkflow(fixtureFile, ignoredEscapes)).toEqual([]);
  });

  const withJobLines = (...jobLines: string[]): string =>
    compliantWorkflow.replace(
      '    timeout-minutes: 5',
      ['    timeout-minutes: 5', ...jobLines].join('\n'),
    );
  const withEnvLines = (entries: string[]): string =>
    withJobLines('    env:', ...entries.map((entry) => `      ${entry}`));
  const withEnvBlock = (header: string, indicator?: string): string =>
    indicator === undefined
      ? withJobLines(
          '    env:',
          `      ${header}`,
          '        # ${{ secrets.OTHER }}',
        )
      : withJobLines(
          '    env:',
          `      ${header}`,
          `        ${indicator}`,
          '        # ${{ secrets.OTHER }}',
        );

  it('rejects whole-context, bare and inherited secrets outside release publish', () => {
    for (const value of [
      '${{ toJSON(secrets) }}',
      '${{ toJson(secrets) }}',
      '${{ secrets }}',
      'secrets',
      '${{ SECRETS.NPM_TOKEN }}',
    ]) {
      const workflow = withEnvLines([`TOKEN: ${value}`]);
      expect(
        scanWorkflow(fixtureFile, workflow).map((v) => `${v.line}:${v.rule}`),
        value,
      ).toEqual(['18:secret-scope']);
    }
    const inherited = withJobLines('    secrets: inherit');
    expect(
      scanWorkflow(fixtureFile, inherited).map((v) => `${v.line}:${v.rule}`),
    ).toEqual(['17:secret-scope']);
    expect(scanWorkflow('.github/workflows/release.yml', release)).toEqual([]);
  });

  it('decodes multiline quoted scalars and catches hidden secrets', () => {
    const escapedDouble = withEnvLines([
      'TOKEN: "prefix',
      '  secre\\',
      '  \\u0074s.OTHER"',
    ]);
    expect(
      scanWorkflow(fixtureFile, escapedDouble).map(
        (v) => `${v.line}:${v.rule}`,
      ),
    ).toEqual(['18:secret-scope']);

    const escapedExpression = withEnvLines([
      'TOKEN: "${{',
      '  \\u0073ecrets.NPM_TOKEN }}"',
    ]);
    expect(
      scanWorkflow(fixtureFile, escapedExpression).map(
        (v) => `${v.line}:${v.rule}`,
      ),
    ).toEqual(['19:secret-scope']);

    for (const opener of ['echo', 'prefix']) {
      const doubleQuoted = withEnvLines([
        `TOKEN: "${opener}`,
        '  # ${{ secrets.OTHER }}"',
      ]);
      expect(
        scanWorkflow(fixtureFile, doubleQuoted).map(
          (v) => `${v.line}:${v.rule}`,
        ),
        opener,
      ).toEqual(['19:secret-scope']);
    }

    const singleQuoted = withEnvLines([
      "TOKEN: 'echo",
      "  # ${{ secrets.OTHER }}'",
    ]);
    expect(
      scanWorkflow(fixtureFile, singleQuoted).map((v) => `${v.line}:${v.rule}`),
    ).toEqual(['19:secret-scope']);

    const hashEscape = withEnvLines([
      'TOKEN: "prefix',
      '  # secre\\u0074s.OTHER"',
    ]);
    expect(
      scanWorkflow(fixtureFile, hashEscape).map((v) => `${v.line}:${v.rule}`),
    ).toEqual(['18:secret-scope']);
  });

  it('decodes folded plain scalars and fails closed on unclosed expressions', () => {
    const foldedSecret = withEnvLines([
      'TOKEN: ${{ secrets',
      '  .NPM_TOKEN }}',
    ]);
    expect(
      scanWorkflow(fixtureFile, foldedSecret).map((v) => `${v.line}:${v.rule}`),
    ).toEqual(['18:secret-scope', '19:secret-scope']);

    const foldedQuoted = withEnvLines(['TOKEN: "${{ secrets', '  . OTHER }}"']);
    expect(
      scanWorkflow(fixtureFile, foldedQuoted).map((v) => `${v.line}:${v.rule}`),
    ).toEqual(['18:secret-scope']);

    // YAML folding closes the expression; the harmless reference now parses.
    const foldedRef = withEnvLines(['TOKEN: ${{ github.ref', '  }}']);
    expect(scanWorkflow(fixtureFile, foldedRef)).toEqual([]);

    // Folding inserts whitespace, so this is not a `secrets` reference.
    const foldedSplit = withEnvLines(['TOKEN: ${{ secr', '  ets.OTHER }}']);
    expect(scanWorkflow(fixtureFile, foldedSplit)).toEqual([]);

    const unclosed = withEnvLines(['TOKEN: ${{ github.ref']);
    expect(
      scanWorkflow(fixtureFile, unclosed).map((v) => `${v.line}:${v.rule}`),
    ).toEqual(['18:unparsed']);
  });

  it('treats quotes inside plain scalars as literal while guarding escaped values', () => {
    const flowApostrophe = withJobLines(
      '    env: { x: it\'s, TOKEN: "${{ secre\\u0074s.OTHER }}" }',
    );
    const flowViolations = scanWorkflow(fixtureFile, flowApostrophe);
    expect(flowViolations.map((v) => `${v.line}:${v.rule}`)).toEqual([
      '17:unparsed',
      '17:secret-scope',
    ]);
    expect(flowViolations[0]?.detail).toBe(
      'flow-style mapping is not supported: env: { x: it\'s, TOKEN: "${{ secre\\u0074s.OTHER }}" }',
    );

    const keyApostrophe = withEnvLines(['it\'s: "${{ secre\\u0074s.OTHER }}"']);
    expect(
      scanWorkflow(fixtureFile, keyApostrophe).map(
        (v) => `${v.line}:${v.rule}`,
      ),
    ).toEqual(['18:secret-scope']);

    const plainApostrophe = withEnvLines(["TOKEN: it's fine"]);
    expect(scanWorkflow(fixtureFile, plainApostrophe)).toEqual([]);
  });

  it('rejects flow mappings with JSON colons, quoted values and node properties', () => {
    const flowLine = (line: string): string => withJobLines(`    ${line}`);
    const failures: [string, string[]][] = [
      [
        'env: {"TOKEN":" # ${{ secrets.OTHER }}"}',
        ['17:unparsed', '17:secret-scope'],
      ],
      [
        'env: {"TOKEN":"${{ secre\\u0074s.OTHER }}"}',
        ['17:unparsed', '17:secret-scope'],
      ],
      [
        "env: {'TOKEN':' # ${{ secrets.OTHER }}'}",
        ['17:unparsed', '17:secret-scope'],
      ],
      [
        'env: {TOKEN: &a " # ${{ secrets.OTHER }}", OTHER: *a}',
        ['17:unparsed', '17:secret-scope'],
      ],
      [
        'env: {TOKEN: !str " # ${{ secrets.OTHER }}"}',
        ['17:unparsed', '17:secret-scope'],
      ],
      [
        'env: {TOKEN: !!str "${{ secre\\u0074s.OTHER }}"}',
        ['17:unparsed', '17:secret-scope'],
      ],
      [
        'env: { X: [ !!str "${{ secre\\u0074s.OTHER }}" ] }',
        ['17:unparsed', '17:secret-scope'],
      ],
      [
        'env: {"TOKEN":&a " # ${{ secrets.OTHER }}"}',
        ['17:unparsed', '17:secret-scope'],
      ],
      ['env: {TOKEN: value}', ['17:unparsed']],
    ];
    for (const [line, expected] of failures) {
      const workflow = flowLine(line);
      expect(workflow, line).not.toBe(compliantWorkflow);
      expect(
        scanWorkflow(fixtureFile, workflow).map(
          (violation) => `${violation.line}:${violation.rule}`,
        ),
        line,
      ).toEqual(expected);
    }

    const escapedDetail = scanWorkflow(
      fixtureFile,
      flowLine('env: {"TOKEN":"${{ secre\\u0074s.OTHER }}"}'),
    )[0]?.detail;
    expect(escapedDetail).toContain('flow-style mapping is not supported');

    const nestedValueFlow = withEnvLines(['TOKEN: prefix { a: b } suffix']);
    expect(scanWorkflow(fixtureFile, nestedValueFlow)).toEqual([
      expect.objectContaining({
        line: 18,
        rule: 'unparsed',
        detail: expect.stringContaining('Nested mappings are not allowed'),
      }),
    ]);

    // A plain scalar can contain &, ! and * as literal text.
    expect(
      scanWorkflow(fixtureFile, withEnvLines(['TOKEN: plain, &a value'])),
    ).toEqual([]);
    for (const entry of [
      'TOKEN: nested: !str value',
      'TOKEN: nested: *alias',
    ]) {
      expect(
        scanWorkflow(fixtureFile, withEnvLines([entry])).map(
          (violation) => `${violation.line}:${violation.rule}`,
        ),
        entry,
      ).toEqual(['18:unparsed']);
    }
  });

  it('accepts only simple canonical flow scalar sequences', () => {
    const simple = withEnvLines([
      'TOKEN: [main]',
      'NEXT: [22, 24, 26]',
      'THIRD: [gate-linux, gate-macos]',
      'EMPTY: []',
      'COMMENTED: [main] # note',
    ]);
    expect(scanWorkflow(fixtureFile, simple)).toEqual([]);

    for (const entry of [
      'TOKEN: ["main"]',
      "TOKEN: ['main']",
      'TOKEN: [ main ]',
      'TOKEN: [main,dev]',
      'TOKEN: [main,  dev]',
      'TOKEN: [main, ]',
      'TOKEN: [a:b]',
      'TOKEN: [&a main]',
      'TOKEN: [*a]',
      'TOKEN: [!str main]',
      'TOKEN: [!!str "main"]',
      'TOKEN: [[main]]',
      'TOKEN: [{ a: b }]',
      'TOKEN: [main] trailing',
      'TOKEN: [main\\u0064]',
    ]) {
      const workflow = withEnvLines([entry]);
      expect(workflow, entry).not.toBe(compliantWorkflow);
      const violations = scanWorkflow(fixtureFile, workflow);
      expect(
        violations.map((violation) => `${violation.line}:${violation.rule}`),
        entry,
      ).toEqual(['18:unparsed']);
      expect(violations[0]?.detail, entry).toContain(
        'flow-style sequence is not a simple scalar list',
      );
    }
  });

  it('masks next-line block scalar indicators and scans raw bodies for secrets', () => {
    for (const style of ['|', '|-', '|+', '>', '>-', '>+', '|2', '>2-']) {
      const workflow = withEnvBlock('TOKEN:', style);
      expect(workflow, style).not.toBe(compliantWorkflow);
      expect(
        scanWorkflow(fixtureFile, workflow).map(
          (violation) => `${violation.line}:${violation.rule}`,
        ),
        style,
      ).toEqual(['20:secret-scope']);
    }
    const plainBody = withJobLines(
      '    env:',
      '      TOKEN:',
      '        |',
      '        echo ${{ secrets.OTHER }}',
    );
    expect(
      scanWorkflow(fixtureFile, plainBody).map(
        (violation) => `${violation.line}:${violation.rule}`,
      ),
    ).toEqual(['20:secret-scope']);

    const legitimate = withEnvLines([
      'TOKEN: |',
      '  # ordinary comment',
      '  echo ok',
    ]);
    expect(scanWorkflow(fixtureFile, legitimate)).toEqual([]);
  });

  it('broadens block scalar headers to spaced and quoted keys and fails closed on unrecognized indicators', () => {
    for (const header of [
      'MY KEY: |',
      "'MY KEY': |",
      '"MY KEY": |',
      '"MY:KEY": >-',
      'KEY/WITH: |',
      'KEY#WITH: |',
      'KEY:WITH: |',
    ]) {
      const workflow = withEnvBlock(header);
      expect(workflow, header).not.toBe(compliantWorkflow);
      expect(
        scanWorkflow(fixtureFile, workflow).map(
          (violation) => `${violation.line}:${violation.rule}`,
        ),
        header,
      ).toEqual(['19:secret-scope']);
    }
    for (const header of ['MY KEY:', "'MY KEY':", '"MY:KEY":']) {
      const workflow = withEnvBlock(header, '|');
      expect(
        scanWorkflow(fixtureFile, workflow).map(
          (violation) => `${violation.line}:${violation.rule}`,
        ),
        header,
      ).toEqual(['20:secret-scope']);
    }

    const invalidSameLine = scanWorkflow(
      fixtureFile,
      withEnvBlock('TOKEN: |bad'),
    );
    expect(
      invalidSameLine
        .map((violation) => `${violation.line}:${violation.rule}`)
        .sort(),
    ).toEqual(['18:unparsed', '19:secret-scope']);
    expect(
      invalidSameLine.find((violation) => violation.rule === 'unparsed')
        ?.detail,
    ).toContain('unrecognized block scalar header');

    const invalidNextLine = withJobLines(
      '    env:',
      '      TOKEN:',
      '        |bad',
      '        # ${{ secrets.OTHER }}',
    );
    expect(
      scanWorkflow(fixtureFile, invalidNextLine)
        .map((violation) => `${violation.line}:${violation.rule}`)
        .sort(),
    ).toEqual(['19:unparsed', '20:secret-scope']);

    const sameIndentIndicator = withJobLines(
      '    env:',
      '      TOKEN:',
      '      |',
      '      # ${{ secrets.OTHER }}',
    );
    expect(
      scanWorkflow(fixtureFile, sameIndentIndicator).map(
        (violation) => `${violation.line}:${violation.rule}`,
      ),
    ).toEqual(['19:unparsed']);

    const bareIndicator = withJobLines('    |', '      # ${{ secrets.OTHER }}');
    expect(
      scanWorkflow(fixtureFile, bareIndicator)
        .map((violation) => `${violation.line}:${violation.rule}`)
        .sort(),
    ).toEqual(['17:unparsed', '18:secret-scope']);
  });

  it('does not consume YAML comments as block-scalar header keys', () => {
    const tokenValueComment = withJobLines(
      '    env:',
      '      TOKEN: value # comment: |',
      '        echo ${{ secrets.OTHER }}',
    );
    expect(tokenValueComment).not.toBe(compliantWorkflow);
    expect(
      scanWorkflow(fixtureFile, tokenValueComment)
        .map((violation) => violation.rule)
        .sort(),
    ).toEqual(['secret-scope', 'unparsed']);

    const commentedHeader = withEnvBlock('TOKEN: | # note: |');
    expect(
      scanWorkflow(fixtureFile, commentedHeader).map(
        (violation) => `${violation.line}:${violation.rule}`,
      ),
    ).toEqual(['19:secret-scope']);

    for (const header of ['"MY#KEY": |', "'MY#KEY': |"]) {
      const workflow = withEnvBlock(header);
      expect(
        scanWorkflow(fixtureFile, workflow).map(
          (violation) => `${violation.line}:${violation.rule}`,
        ),
        header,
      ).toEqual(['19:secret-scope']);
    }

    const jobPermissionsComment = compliantWorkflow.replace(
      '    timeout-minutes: 5',
      [
        '    timeout-minutes: 5',
        '    permissions: # comment: |',
        '      contents: write',
        '      id-token: write',
      ].join('\n'),
    );
    expect(
      scanWorkflow(fixtureFile, jobPermissionsComment).map(
        (violation) => `${violation.line}:${violation.rule}`,
      ),
    ).toEqual(['18:permission-write', '19:permission-write']);

    const topPermissionsComment = compliantWorkflow.replace(
      'permissions:\n  contents: read',
      'permissions: # comment: |\n  contents: write',
    );
    expect(
      scanWorkflow(fixtureFile, topPermissionsComment).map(
        (violation) => `${violation.line}:${violation.rule}`,
      ),
    ).toEqual(['7:top-level-permissions']);

    const checkoutStep = `      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1\n        with:\n          persist-credentials: false`;
    const stepsTarget = `    steps:\n${checkoutStep}`;
    const stepsFlow = compliantWorkflow.replace(
      stepsTarget,
      '    steps: # comment: |\n      - { uses: actions/checkout@v7 }',
    );
    expect(
      scanWorkflow(fixtureFile, stepsFlow).map(
        (violation) => `${violation.line}:${violation.rule}`,
      ),
    ).toEqual(['18:unparsed']);

    const stepsHidden = compliantWorkflow.replace(
      stepsTarget,
      '    steps: # comment: |\n      - uses: actions/checkout@v7',
    );
    expect(
      scanWorkflow(fixtureFile, stepsHidden).map(
        (violation) => `${violation.line}:${violation.rule}`,
      ),
    ).toEqual(['18:action-pin', '18:checkout-credentials']);
  });

  it('rejects directives, invalid syntax, bare NPM_TOKEN and hidden block-scalar permissions', () => {
    const sha = '3d3c42e5aac5ba805825da76410c181273ba90b1';
    const checkoutStep = `      - uses: actions/checkout@${sha} # v7.0.1\n        with:\n          persist-credentials: false`;

    for (const prefix of [
      '%YAML 1.2\n---\n',
      '%TAG !e! tag:example.com,2020:\n---\n',
      '%FOO bar\n---\n',
    ]) {
      const violations = scanWorkflow(
        fixtureFile,
        `${prefix}${compliantWorkflow}`,
      );
      expect(
        violations.map((violation) => formatViolation(violation)),
        prefix,
      ).toEqual(
        expect.arrayContaining([
          expect.stringMatching(
            /^\.github\/workflows\/fixture\.yml:1: \[unparsed\] YAML directives are not supported: /,
          ),
          `${fixtureFile}:2: [unparsed] multi-document YAML is not supported: ---`,
        ]),
      );
    }

    const hiddenPermissions = compliantWorkflow.replace(
      checkoutStep,
      [
        '      - run: |',
        '          permissions:',
        '            contents: write',
        '          NPM_TOKEN: x',
      ].join('\n'),
    );
    expect(
      scanWorkflow(fixtureFile, hiddenPermissions).map(
        (violation) => `${violation.line}:${violation.rule}`,
      ),
    ).toEqual(['19:unparsed', '21:secret-scope']);

    const bareNpmToken = withEnvLines(['TOKEN: NPM_TOKEN']);
    expect(
      scanWorkflow(fixtureFile, bareNpmToken).map(
        (violation) => `${violation.line}:${violation.rule}`,
      ),
    ).toEqual(['18:secret-scope']);

    const invalidSyntax = withJobLines('    broken: [');
    const invalidViolations = scanWorkflow(fixtureFile, invalidSyntax);
    expect(
      invalidViolations.map(
        (violation) => `${violation.line}:${violation.rule}`,
      ),
    ).toContain('17:unparsed');
    expect(
      invalidViolations.find(
        (violation) =>
          violation.rule === 'unparsed' &&
          violation.detail.startsWith('invalid YAML:'),
      ),
    ).toBeDefined();
  });

  it('masks nested sequence block-scalar headers and scans their raw bodies', () => {
    for (const [header, expected] of [
      ['- - |', ['19:secret-scope']],
      ['- - - |', ['19:secret-scope']],
      ['- - &a |', ['18:unparsed', '19:secret-scope']],
      ['- - |2', ['19:secret-scope']],
    ] as const) {
      const workflow = withJobLines(
        '    env:',
        `      ${header}`,
        '            # ${{ secrets.OTHER }}',
      );
      expect(
        scanWorkflow(fixtureFile, workflow).map(
          (violation) => `${violation.line}:${violation.rule}`,
        ),
        header,
      ).toEqual([...expected]);
    }

    const keyedNested = withJobLines(
      '    env:',
      '      - - KEY: |',
      '            # ${{ secrets.OTHER }}',
    );
    expect(
      scanWorkflow(fixtureFile, keyedNested).map(
        (violation) => `${violation.line}:${violation.rule}`,
      ),
    ).toEqual(['19:secret-scope']);

    const nextLineNested = withJobLines(
      '    env:',
      '      TOKEN:',
      '        - - |',
      '            # ${{ secrets.OTHER }}',
    );
    expect(
      scanWorkflow(fixtureFile, nextLineNested).map(
        (violation) => `${violation.line}:${violation.rule}`,
      ),
    ).toEqual(['20:secret-scope']);

    const invalidNested = withJobLines(
      '    env:',
      '      - - |bad',
      '          # ${{ secrets.OTHER }}',
    );
    const invalidViolations = scanWorkflow(fixtureFile, invalidNested);
    expect(
      invalidViolations
        .map((violation) => `${violation.line}:${violation.rule}`)
        .sort(),
    ).toEqual(['18:unparsed', '19:secret-scope']);
    expect(
      invalidViolations.find((violation) => violation.rule === 'unparsed')
        ?.detail,
    ).toContain('unrecognized block scalar header');
  });

  it('masks block-scalar keys that start with a colon and fails closed on bare colon headers', () => {
    const sameLine = withEnvLines([':TOKEN: |', '  # ${{ secrets.OTHER }}']);
    expect(
      scanWorkflow(fixtureFile, sameLine).map(
        (violation) => `${violation.line}:${violation.rule}`,
      ),
    ).toEqual(['19:secret-scope']);

    const nextLine = withEnvBlock(':TOKEN:', '|');
    expect(
      scanWorkflow(fixtureFile, nextLine).map(
        (violation) => `${violation.line}:${violation.rule}`,
      ),
    ).toEqual(['20:secret-scope']);

    const bareSameLine = withEnvBlock(': |');
    const bareViolations = scanWorkflow(fixtureFile, bareSameLine);
    expect(
      bareViolations.map((violation) => `${violation.line}:${violation.rule}`),
    ).toEqual(['18:unparsed', '19:secret-scope']);
    expect(bareViolations[0]?.detail).toContain(
      'explicit YAML mapping key is not supported',
    );

    const bareNextLine = withJobLines(
      '    env:',
      '      :',
      '        |',
      '        # ${{ secrets.OTHER }}',
    );
    expect(
      scanWorkflow(fixtureFile, bareNextLine).map(
        (violation) => `${violation.line}:${violation.rule}`,
      ),
    ).toEqual(['18:unparsed', '20:secret-scope']);
  });

  it('treats only YAML space and tab as separation whitespace before comments', () => {
    for (const space of ['\u00a0', '\u3000', '\u2003', '\u2028']) {
      const plain = withEnvLines([`TOKEN: foo${space}# \${{ secrets.OTHER }}`]);
      expect(
        scanWorkflow(fixtureFile, plain).map(
          (violation) => `${violation.line}:${violation.rule}`,
        ),
        `plain U+${space.codePointAt(0)?.toString(16).toUpperCase()}`,
      ).toEqual(['18:secret-scope']);

      const continuation = withEnvLines([
        'TOKEN: plain',
        `  ${space}# \${{ secrets.OTHER }}`,
      ]);
      expect(
        scanWorkflow(fixtureFile, continuation).map(
          (violation) => `${violation.line}:${violation.rule}`,
        ),
        `continuation U+${space.codePointAt(0)?.toString(16).toUpperCase()}`,
      ).toEqual(['19:secret-scope']);
    }

    for (const space of ['\u00a0', '\u3000']) {
      const nbspKey = withJobLines(
        '    env:',
        `      ${space}KEY: |`,
        '       # ${{ secrets.OTHER }}',
      );
      expect(
        scanWorkflow(fixtureFile, nbspKey).map(
          (violation) => `${violation.line}:${violation.rule}`,
        ),
        `key U+${space.codePointAt(0)?.toString(16).toUpperCase()}`,
      ).toEqual(['19:secret-scope']);
    }

    const realComment = withEnvLines(['TOKEN: ok # ${{ secrets.OTHER }}']);
    expect(scanWorkflow(fixtureFile, realComment)).toEqual([]);
  });

  it('treats lone CR as a YAML line break for permissions, steps and secrets', () => {
    const sha = '3d3c42e5aac5ba805825da76410c181273ba90b1';
    const checkoutStep = `      - uses: actions/checkout@${sha} # v7.0.1\n        with:\n          persist-credentials: false`;

    expect(
      scanWorkflow(fixtureFile, compliantWorkflow.replaceAll('\n', '\r')),
    ).toEqual([]);
    expect(
      scanWorkflow(fixtureFile, compliantWorkflow.replaceAll('\n', '\r\n')),
    ).toEqual([]);

    const hiddenPermissions = compliantWorkflow.replace(
      '    timeout-minutes: 5',
      '    timeout-minutes: 5\r    permissions:\r      contents: write',
    );
    expect(hiddenPermissions).not.toBe(compliantWorkflow);
    expect(
      scanWorkflow(fixtureFile, hiddenPermissions).map(
        (violation) => `${violation.line}:${violation.rule}`,
      ),
    ).toEqual(['18:permission-write']);

    const hiddenUses = compliantWorkflow.replace(
      checkoutStep,
      '      - run: echo ok\r      - uses: evil/action@v1',
    );
    expect(hiddenUses).not.toBe(compliantWorkflow);
    expect(
      scanWorkflow(fixtureFile, hiddenUses).map(
        (violation) => `${violation.line}:${violation.rule}`,
      ),
    ).toEqual(['19:action-pin']);

    const hiddenSecrets = compliantWorkflow.replace(
      checkoutStep,
      '      # note\r      - run: echo ${{ secrets.OTHER }}',
    );
    expect(hiddenSecrets).not.toBe(compliantWorkflow);
    expect(
      scanWorkflow(fixtureFile, hiddenSecrets).map(
        (violation) => `${violation.line}:${violation.rule}`,
      ),
    ).toEqual(['19:secret-scope']);
  });

  it('rejects nested sequence explicit mapping keys with block-scalar bodies', () => {
    for (const [header, expected] of [
      ['- - ? |', ['18:unparsed', '19:secret-scope']],
      ['- - : |', ['18:unparsed', '19:secret-scope']],
    ] as const) {
      const workflow = withJobLines(
        '    env:',
        `      ${header}`,
        '            # ${{ secrets.OTHER }}',
      );
      const violations = scanWorkflow(fixtureFile, workflow);
      expect(
        violations.map((violation) => `${violation.line}:${violation.rule}`),
        header,
      ).toEqual([...expected]);
      expect(violations[0]?.detail, header).toContain(
        'explicit YAML mapping key is not supported',
      );
    }
  });

  it('accepts block plain scalars with shell braces, brackets and colons', () => {
    const sha = '3d3c42e5aac5ba805825da76410c181273ba90b1';
    const checkoutStep = `      - uses: actions/checkout@${sha} # v7.0.1\n        with:\n          persist-credentials: false`;
    for (const runLine of [
      '      - run: echo "${HOME}"',
      '      - run: echo ${HOME:-x}',
      '      - run: test -f x && [ -d y ]',
      '      - run: echo foo:&bar',
      "      - run: awk '{print $1}'",
      '      - run: echo foo:" # ${{ secrets.OTHER }}"',
    ]) {
      const workflow = compliantWorkflow.replace(
        checkoutStep,
        `${checkoutStep}\n${runLine}`,
      );
      expect(workflow, runLine).not.toBe(compliantWorkflow);
      expect(scanWorkflow(fixtureFile, workflow), runLine).toEqual([]);
    }
    for (const envLine of [
      'TOKEN: echo "${HOME}"',
      'TOKEN: echo ${HOME:-x}',
      'TOKEN: test -f x && [ -d y ]',
      'TOKEN: echo foo:&bar',
      "TOKEN: awk '{print $1}'",
      'TOKEN: echo foo:" # ${{ secrets.OTHER }}"',
    ]) {
      const workflow = withEnvLines([envLine]);
      expect(workflow, envLine).not.toBe(compliantWorkflow);
      expect(scanWorkflow(fixtureFile, workflow), envLine).toEqual([]);
    }
  });

  it('masks block-scalar tab content using spaces-only indentation', () => {
    const sha = '3d3c42e5aac5ba805825da76410c181273ba90b1';
    const checkoutStep = `      - uses: actions/checkout@${sha} # v7.0.1\n        with:\n          persist-credentials: false`;

    const envTabAfterSpaces = withJobLines(
      '    env:',
      '      TOKEN: |',
      `${' '.repeat(7)}\tfirst`,
      `${' '.repeat(7)}# \${{ secrets.OTHER }}`,
    );
    expect(
      scanWorkflow(fixtureFile, envTabAfterSpaces).map(
        (violation) => `${violation.line}:${violation.rule}`,
      ),
    ).toEqual(['20:secret-scope']);

    const runTabAfterSpaces = compliantWorkflow.replace(
      checkoutStep,
      [
        '      - run: |',
        `${' '.repeat(9)}\tfirst`,
        `${' '.repeat(9)}# \${{ secrets.OTHER }}`,
      ].join('\n'),
    );
    expect(runTabAfterSpaces).not.toBe(compliantWorkflow);
    expect(
      scanWorkflow(fixtureFile, runTabAfterSpaces).map(
        (violation) => `${violation.line}:${violation.rule}`,
      ),
    ).toEqual(['20:secret-scope']);

    for (const secretIndent of [7, 8]) {
      const envTabOnly = withJobLines(
        '    env:',
        '      TOKEN: |',
        `${' '.repeat(7)}\t`,
        `${' '.repeat(9)}first`,
        `${' '.repeat(secretIndent)}# \${{ secrets.OTHER }}`,
      );
      expect(
        scanWorkflow(fixtureFile, envTabOnly).map(
          (violation) => `${violation.line}:${violation.rule}`,
        ),
        `env secret indent ${secretIndent}`,
      ).toEqual(['21:secret-scope']);

      const runTabOnly = compliantWorkflow.replace(
        checkoutStep,
        [
          '      - run: |',
          `${' '.repeat(9)}\t`,
          `${' '.repeat(11)}first`,
          `${' '.repeat(secretIndent + 2)}# \${{ secrets.OTHER }}`,
        ].join('\n'),
      );
      expect(runTabOnly).not.toBe(compliantWorkflow);
      expect(
        scanWorkflow(fixtureFile, runTabOnly).map(
          (violation) => `${violation.line}:${violation.rule}`,
        ),
        `run secret indent ${secretIndent + 2}`,
      ).toEqual(['21:secret-scope']);
    }
  });
});

describe('CodeQL advanced configuration', () => {
  const codeqlFile = '.github/workflows/codeql.yml';

  function codeqlWorkflow(): string {
    return requireWorkflow('codeql.yml');
  }

  function codeqlJob(workflow: string): WorkflowJob {
    const jobs = parseJobs(workflow);
    expect(
      jobs,
      'codeql.yml must declare exactly one analyze job',
    ).toHaveLength(1);
    expect(jobs[0]?.id, 'codeql.yml analysis job id').toBe('analyze');
    const job = jobs[0];
    if (!job) throw new Error('codeql.yml has no analyze job');
    return job;
  }

  function initSteps(workflow: string) {
    return codeqlJob(workflow).steps.filter((step) =>
      step.uses?.startsWith('github/codeql-action/init@'),
    );
  }

  function buildModeProblems(workflow: string): string[] {
    return initSteps(workflow).flatMap((step) => {
      const buildMode = step.inputs['build-mode'];
      if (buildMode === undefined) return [];
      const problems: string[] = [];
      if (buildMode !== 'none') {
        problems.push(`non-none build-mode ${buildMode}`);
      }
      const languageCount = (step.inputs.languages ?? '')
        .split(',')
        .map((language) => language.trim())
        .filter((language) => language !== '').length;
      if (languageCount > 1) {
        problems.push(
          'explicit build-mode is only allowed on single-language jobs',
        );
      }
      return problems;
    });
  }

  it('is named CodeQL and declares the required trigger set', () => {
    const workflow = codeqlWorkflow();
    expect(workflow).toMatch(/^name:\s*['"]?CodeQL['"]?\s*(?:#.*)?$/m);
    const triggers = parseTriggers(workflow)
      .map((trigger) => trigger.name)
      .sort();
    expect(triggers).toEqual([
      'pull_request',
      'push',
      'schedule',
      'workflow_dispatch',
    ]);
  });

  it('scopes push and pull_request triggers to main', () => {
    const workflow = codeqlWorkflow();
    const triggers = parseTriggers(workflow);
    const push = triggers.find((trigger) => trigger.name === 'push');
    const pullRequest = triggers.find(
      (trigger) => trigger.name === 'pull_request',
    );
    expect(push).toBeDefined();
    expect(pullRequest).toBeDefined();
    expect(push?.branches).toEqual(['main']);
    expect(pullRequest?.branches).toEqual(['main']);
  });

  it('runs weekly on a cron schedule', () => {
    const workflow = codeqlWorkflow();
    const schedule = parseTriggers(workflow).find(
      (trigger) => trigger.name === 'schedule',
    );
    expect(schedule).toBeDefined();
    expect(schedule?.crons).toHaveLength(1);
    const fields = (schedule?.crons[0] ?? '').trim().split(/\s+/);
    expect(fields).toHaveLength(5);
    expect(fields[2]).toBe('*');
    expect(fields[3]).toBe('*');
    expect(fields[4]).toMatch(/^(?:1|MON)$/i);
  });

  it('contains no pull_request_target trigger', () => {
    const workflow = codeqlWorkflow();
    expect(
      parseTriggers(workflow).map((trigger) => trigger.name),
    ).not.toContain('pull_request_target');
    expect(
      scanWorkflow(codeqlFile, workflow).filter(
        (violation) => violation.rule === 'pull-request-target',
      ),
    ).toEqual([]);
  });

  it('keeps top-level permissions to contents read only', () => {
    const workflow = codeqlWorkflow();
    const block = topPermissionBlock(workflow);
    expect(block).not.toBeNull();
    expect(block?.inline).toBe('');
    expect(block?.malformed).toEqual([]);
    expect(block?.entries).toHaveLength(1);
    expect(permissionMap(block)).toEqual({ contents: 'read' });
  });

  it('grants the analysis job only contents read, security-events write and actions read', () => {
    const workflow = codeqlWorkflow();
    const job = codeqlJob(workflow);
    const block = jobPermissionBlock(workflow, job);
    expect(block).not.toBeNull();
    expect(block?.inline).toBe('');
    expect(block?.malformed).toEqual([]);
    expect(block?.entries).toHaveLength(3);
    expect(permissionMap(block)).toEqual({
      contents: 'read',
      'security-events': 'write',
      actions: 'read',
    });
  });

  it('uses only pinned checkout, init and analyze actions with version comments', () => {
    const workflow = codeqlWorkflow();
    const uses = actionUses(workflow);
    expect(uses).toHaveLength(3);
    expect(uses.filter((line) => !isPinnedUse(line))).toEqual([]);
    expect(actionNames(workflow).sort()).toEqual([
      'actions/checkout',
      'github/codeql-action/analyze',
      'github/codeql-action/init',
    ]);
  });

  it('checks out with persisted credentials disabled', () => {
    const workflow = codeqlWorkflow();
    const checkouts = codeqlJob(workflow).steps.filter((step) =>
      step.uses?.toLowerCase().startsWith('actions/checkout@'),
    );
    expect(checkouts).toHaveLength(1);
    expect(checkouts[0]?.persistCredentialsFalse).toBe(true);
    expect(jobBlock(workflow, 'analyze')).toMatch(
      /^\s*persist-credentials:\s+false\s*$/m,
    );
  });

  it('analyzes javascript-typescript and actions', () => {
    const workflow = codeqlWorkflow();
    const steps = initSteps(workflow);
    expect(steps).toHaveLength(1);
    const languages = (steps[0]?.inputs.languages ?? '')
      .split(',')
      .map((language) => language.trim())
      .filter((language) => language !== '')
      .sort();
    expect(languages).toEqual(['actions', 'javascript-typescript']);
  });

  it('selects security-and-quality', () => {
    const workflow = codeqlWorkflow();
    const steps = initSteps(workflow);
    expect(steps).toHaveLength(1);
    expect(steps[0]?.inputs.queries).toBe('security-and-quality');
  });

  it('uses buildless extraction without a non-none build-mode override', () => {
    const workflow = codeqlWorkflow();
    const steps = initSteps(workflow);
    expect(steps).toHaveLength(1);
    const buildMode = steps[0]?.inputs['build-mode'];
    expect(buildMode === undefined || buildMode === 'none').toBe(true);
    expect(buildModeProblems(workflow)).toEqual([]);
  });

  it('rejects a non-none build-mode and an explicit build-mode on the multi-language job', () => {
    const workflow = codeqlWorkflow();
    const nonNone = workflow.replace(
      '          queries: security-and-quality',
      '          queries: security-and-quality\n          build-mode: autobuild',
    );
    expect(nonNone).not.toBe(workflow);
    expect(buildModeProblems(nonNone)).toEqual([
      'non-none build-mode autobuild',
      'explicit build-mode is only allowed on single-language jobs',
    ]);
    const explicitNone = workflow.replace(
      '          queries: security-and-quality',
      '          queries: security-and-quality\n          build-mode: none',
    );
    expect(explicitNone).not.toBe(workflow);
    expect(buildModeProblems(explicitNone)).toEqual([
      'explicit build-mode is only allowed on single-language jobs',
    ]);
    const singleLanguage = workflow
      .replace(
        'languages: javascript-typescript, actions',
        'languages: javascript-typescript',
      )
      .replace(
        '          queries: security-and-quality',
        '          queries: security-and-quality\n          build-mode: none',
      );
    expect(singleLanguage).not.toBe(workflow);
    expect(buildModeProblems(singleLanguage)).toEqual([]);
  });

  it('runs init and analyze once each in order', () => {
    const workflow = codeqlWorkflow();
    const steps = codeqlJob(workflow).steps;
    const init = steps.filter((step) =>
      step.uses?.startsWith('github/codeql-action/init@'),
    );
    const analyze = steps.filter((step) =>
      step.uses?.startsWith('github/codeql-action/analyze@'),
    );
    expect(init).toHaveLength(1);
    expect(analyze).toHaveLength(1);
    expect(init[0]?.line).toBeGreaterThan(0);
    expect(analyze[0]?.line).toBeGreaterThan(init[0]?.line ?? 0);
    const lines = splitLines(workflow);
    const initLine = lines.findIndex((line) =>
      line.includes('github/codeql-action/init'),
    );
    const analyzeLine = lines.findIndex((line) =>
      line.includes('github/codeql-action/analyze'),
    );
    expect(initLine).toBeGreaterThanOrEqual(0);
    expect(analyzeLine).toBeGreaterThanOrEqual(0);
    expect(initLine).toBeLessThan(analyzeLine);
  });

  it('runs the analysis job on Ubuntu', () => {
    const workflow = codeqlWorkflow();
    const job = codeqlJob(workflow);
    expect(job.block).toMatch(
      /^ {4}runs-on:\s+ubuntu-[A-Za-z0-9._-]+\s*(?:#.*)?$/m,
    );
  });

  it('sets a positive timeout and workflow/ref concurrency with cancel', () => {
    const workflow = codeqlWorkflow();
    const job = codeqlJob(workflow);
    expect(job.block).toMatch(/^ {4}timeout-minutes:\s+[1-9]\d*\s*(?:#.*)?$/m);
    const concurrency = parseConcurrency(workflow);
    expect(concurrency).not.toBeNull();
    expect(concurrency?.group).toContain('github.ref');
    expect(concurrency?.cancel).toBe('true');
  });

  it('has no secret reference, NPM_TOKEN or id-token permission', () => {
    const workflow = codeqlWorkflow();
    const job = codeqlJob(workflow);
    expect(workflow).not.toMatch(/\bsecrets\b/i);
    expect(workflow).not.toMatch(/\bNPM_TOKEN\b/);
    expect(workflow).not.toMatch(/\bid-token\b/);
    expect(permissionMap(topPermissionBlock(workflow))).not.toHaveProperty(
      'id-token',
    );
    expect(permissionMap(jobPermissionBlock(workflow, job))).not.toHaveProperty(
      'id-token',
    );
    const violations = scanWorkflow(codeqlFile, workflow)
      .filter((violation) =>
        ['secret-scope', 'pull-request-target', 'permission-write'].includes(
          violation.rule,
        ),
      )
      .map((violation) => formatViolation(violation));
    expect(violations).toEqual([]);
  });

  it('passes the shared workflow contract scanner', () => {
    const workflow = codeqlWorkflow();
    expect(
      scanWorkflow(codeqlFile, workflow).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([]);
  });
});

describe('OpenSSF Scorecard workflow', () => {
  const scorecardFile = '.github/workflows/scorecard.yml';
  const allowedActionNames = [
    'actions/checkout',
    'ossf/scorecard-action',
    'github/codeql-action/upload-sarif',
  ];
  const allowedRunners = [
    'ubuntu-latest',
    'ubuntu-22.04',
    'ubuntu-20.04',
    'ubuntu-18.04',
  ];
  const forbiddenTopLevelKeys = [
    'env',
    'defaults',
    'container',
    'containers',
    'services',
    'cache-mode',
  ];
  const forbiddenJobKeys = [
    'env',
    'defaults',
    'container',
    'containers',
    'services',
  ];
  const expectedJobPermissions: Record<string, string> = {
    contents: 'read',
    'security-events': 'write',
    'id-token': 'write',
  };

  function scorecardWorkflow(): string {
    return requireWorkflow('scorecard.yml');
  }

  function scorecardJob(workflow: string): WorkflowJob {
    const jobs = parseJobs(workflow);
    expect(jobs, 'scorecard.yml must declare exactly one job').toHaveLength(1);
    const job = jobs[0];
    if (!job) throw new Error('scorecard.yml has no job');
    return job;
  }

  function lineNumber(workflow: string, pattern: RegExp, fromLine = 1): number {
    const lines = splitLines(workflow);
    for (
      let index = Math.max(fromLine - 1, 0);
      index < lines.length;
      index += 1
    ) {
      if (pattern.test(lines[index] ?? '')) return index + 1;
    }
    return 1;
  }

  function scorecardViolation(
    rule: string,
    line: number,
    detail: string,
  ): string {
    return `${scorecardFile}:${line}: [${rule}] ${detail}`;
  }

  function jobFieldLine(
    workflow: string,
    job: WorkflowJob,
    key: string,
  ): number {
    const lines = splitLines(workflow);
    const jobLines = splitLines(job.block);
    let childIndent = Number.POSITIVE_INFINITY;
    for (let offset = 1; offset < jobLines.length; offset += 1) {
      const text = lines[job.startLine + offset - 1] ?? '';
      if (text.trim() === '' || text.trimStart().startsWith('#')) continue;
      childIndent = Math.min(
        childIndent,
        text.length - text.trimStart().length,
      );
    }
    const keyPattern = new RegExp(`^(?:["']?)${key}(?:["']?)[ \\t]*:`);
    for (let offset = 1; offset < jobLines.length; offset += 1) {
      const line = job.startLine + offset;
      const text = lines[line - 1] ?? '';
      const indent = text.length - text.trimStart().length;
      if (indent === childIndent && keyPattern.test(text.trimStart())) {
        return line;
      }
    }
    return job.startLine;
  }

  function removeLineAt(workflow: string, line: number): string {
    const lines = splitLines(workflow);
    lines.splice(line - 1, 1);
    return lines.join('\n');
  }

  function replaceLineAt(workflow: string, line: number, text: string): string {
    const lines = splitLines(workflow);
    lines[line - 1] = text;
    return lines.join('\n');
  }

  function addTrigger(
    workflow: string,
    trigger: string,
    body: string[] = [],
  ): string {
    return workflow.replace(/^on:[ \t]*(?:#.*)?$/m, (line) =>
      [line, `  ${trigger}:`, ...body].join('\n'),
    );
  }

  function injectBeforeJobs(workflow: string, lines: string[]): string {
    return workflow.replace(/^jobs:[ \t]*(?:#.*)?$/m, (line) =>
      [...lines, line].join('\n'),
    );
  }

  function injectJobLines(workflow: string, relativeLines: string[]): string {
    return workflow.replace(
      /^([ \t]+)steps:[ \t]*(?:#.*)?$/m,
      (line, indent: string) =>
        [...relativeLines.map((relative) => `${indent}${relative}`), line].join(
          '\n',
        ),
    );
  }

  function replacePushBranches(workflow: string, branches: string): string {
    return workflow.replace(
      /^( {4}branches:[ \t]*)(?:\[main\]|main)([ \t]*(?:#.*)?)$/m,
      `$1${branches}$2`,
    );
  }

  function removePushBranches(workflow: string): string {
    return workflow.replace(
      /^ {4}branches:[ \t]*(?:\[main\]|main)[ \t]*(?:#.*)?\n/m,
      '',
    );
  }

  function addPushFilter(workflow: string, lines: string[]): string {
    return workflow.replace(
      /^([ \t]*)branches:[^\n]*$/m,
      (line, indent: string) =>
        [line, ...lines.map((extra) => `${indent}${extra}`)].join('\n'),
    );
  }

  function removeWorkflowDispatch(workflow: string): string {
    return workflow.replace(/^ {2}workflow_dispatch:[ \t]*(?:#.*)?\n?/m, '');
  }

  function replaceTopPermissions(workflow: string, content: string): string {
    return workflow.replace(
      /^permissions:[ \t]*(?:#.*)?\n(?:[ \t]+[^\n]*\n)+/m,
      content,
    );
  }

  function addJobPermissionEntry(workflow: string, entry: string): string {
    const job = parseJobs(workflow)[0];
    if (!job) throw new Error('scorecard job missing');
    const block = jobPermissionBlock(workflow, job);
    const example = block?.entries[0];
    if (!block || !example) throw new Error('job permissions missing');
    const exampleLine = splitLines(workflow)[example.line - 1] ?? '';
    const indent = exampleLine.slice(
      0,
      exampleLine.length - exampleLine.trimStart().length,
    );
    const lines = splitLines(workflow);
    lines.splice(block.headerLine, 0, `${indent}${entry}`);
    return lines.join('\n');
  }

  function removeJobPermissionEntry(workflow: string, key: string): string {
    const job = parseJobs(workflow)[0];
    if (!job) throw new Error('scorecard job missing');
    const block = jobPermissionBlock(workflow, job);
    const entry = block?.entries.find((item) => item.key === key);
    if (!entry) throw new Error(`missing job permission ${key}`);
    return removeLineAt(workflow, entry.line);
  }

  function setJobPermissionValue(
    workflow: string,
    key: string,
    value: string,
  ): string {
    const job = parseJobs(workflow)[0];
    if (!job) throw new Error('scorecard job missing');
    const block = jobPermissionBlock(workflow, job);
    const entry = block?.entries.find((item) => item.key === key);
    if (!entry) throw new Error(`missing job permission ${key}`);
    const line = splitLines(workflow)[entry.line - 1] ?? '';
    const indent = line.slice(0, line.length - line.trimStart().length);
    return replaceLineAt(workflow, entry.line, `${indent}${key}: ${value}`);
  }

  function removeInputLine(workflow: string, key: string): string {
    return workflow.replace(new RegExp(`^[ \\t]*${key}:[^\\n]*\\n?`, 'm'), '');
  }

  function replaceInputValue(
    workflow: string,
    key: string,
    value: string,
  ): string {
    return workflow.replace(
      new RegExp(`^([ \\t]*)${key}:[^\\n]*$`, 'm'),
      `$1${key}: ${value}`,
    );
  }

  function addInputAfterPublishResults(
    workflow: string,
    lines: string[],
  ): string {
    return workflow.replace(
      /^([ \t]*)publish_results:[^\n]*$/m,
      (line, indent: string) =>
        [line, ...lines.map((extra) => `${indent}${extra}`)].join('\n'),
    );
  }

  function setScorecardInput(
    workflow: string,
    key: string,
    value: string | null,
  ): string {
    const pattern = new RegExp(`^([ \\t]*)${key}:[^\\n]*\\n?`, 'm');
    const existing = pattern.exec(workflow);
    if (value === null) {
      return existing ? workflow.replace(existing[0], '') : workflow;
    }
    if (existing) {
      return workflow.replace(
        existing[0],
        `${existing[1] ?? ''}${key}: ${value}\n`,
      );
    }
    return addInputAfterPublishResults(workflow, [`${key}: ${value}`]);
  }

  function uploadStepRange(workflow: string): {
    startLine: number;
    endLine: number;
    usesLine: number;
    keyIndent: string;
  } | null {
    const job = parseJobs(workflow)[0];
    const step = job?.steps.find((entry) =>
      entry.uses?.startsWith('github/codeql-action/upload-sarif@'),
    );
    if (!job || !step) return null;
    const lines = splitLines(workflow);
    const usesLine = step.usesLine ?? step.line;
    let startLine = usesLine;
    while (
      startLine > job.startLine &&
      !/^\s*-\s/.test(lines[startLine - 1] ?? '')
    ) {
      startLine -= 1;
    }
    const jobEndLine = job.startLine + splitLines(job.block).length - 1;
    let endLine = startLine + 1;
    while (endLine <= jobEndLine && !/^\s*-\s/.test(lines[endLine - 1] ?? '')) {
      endLine += 1;
    }
    const usesText = lines[usesLine - 1] ?? '';
    const leading = usesText.length - usesText.trimStart().length;
    const hasDash = /^\s*-\s/.test(usesText);
    const keyIndent = ' '.repeat(hasDash ? leading + 2 : leading);
    return { startLine, endLine, usesLine, keyIndent };
  }

  function setUploadIf(workflow: string, value: string | null): string {
    const range = uploadStepRange(workflow);
    if (!range) throw new Error('upload-sarif step missing');
    const lines = splitLines(workflow);
    let ifIndex = -1;
    for (
      let index = range.startLine - 1;
      index < range.endLine - 1;
      index += 1
    ) {
      if (/^\s*if\s*:/.test(lines[index] ?? '')) {
        ifIndex = index;
        break;
      }
    }
    if (value === null) {
      if (ifIndex !== -1) lines.splice(ifIndex, 1);
      return lines.join('\n');
    }
    if (ifIndex !== -1) {
      const current = lines[ifIndex] ?? '';
      const indent = current.slice(
        0,
        current.length - current.trimStart().length,
      );
      lines[ifIndex] = `${indent}if: ${value}`;
    } else {
      lines.splice(range.usesLine, 0, `${range.keyIndent}if: ${value}`);
    }
    return lines.join('\n');
  }

  function appendJob(workflow: string, lines: string[]): string {
    return `${workflow.trimEnd()}\n${lines.join('\n')}\n`;
  }

  function secondJob(
    permissionLines: string[],
    stepLines: string[] = ['      - run: echo other'],
  ): string[] {
    return [
      '  second:',
      '    runs-on: ubuntu-latest',
      '    timeout-minutes: 5',
      '    permissions:',
      '      contents: read',
      ...permissionLines.map((entry) => `      ${entry}`),
      '    steps:',
      ...stepLines,
    ];
  }

  function replaceCheckoutWithRun(workflow: string): string {
    return workflow.replace(
      /^([ \t]*(?:-[ \t]+)?)uses:[ \t]+actions\/checkout@[^\n]*$/m,
      '$1run: echo ok',
    );
  }

  function addRunToCheckoutStep(workflow: string): string {
    return workflow.replace(
      /^([ \t]*(?:-[ \t]+)?)uses:[ \t]+actions\/checkout@[^\n]*$/m,
      (line) => {
        const dashMatch = /^([ \t]*)-[ \t]+/.exec(line);
        const indentMatch = /^([ \t]*)/.exec(line);
        const leading = indentMatch?.[1]?.length ?? 0;
        const keyIndent = ' '.repeat(
          dashMatch ? (dashMatch[1]?.length ?? 0) + 2 : leading,
        );
        return `${line}\n${keyIndent}run: echo ok`;
      },
    );
  }

  function removeTopLevelConcurrency(workflow: string): string {
    const blockRemoved = workflow.replace(
      /^concurrency:[ \t]*(?:#.*)?\n(?:[ \t]+[^\n]*\n)*/m,
      '',
    );
    if (blockRemoved !== workflow) return blockRemoved;
    return workflow.replace(/^concurrency:[^\n]*\n?/m, '');
  }

  function triggerViolations(workflow: string): string[] {
    const violations: string[] = [];
    const triggers = parseTriggers(workflow);
    const names = triggers.map((trigger) => trigger.name);
    const onLine = lineNumber(workflow, /^on:[ \t]*(?:#.*)?$/);
    if (!names.includes('push')) {
      violations.push(
        scorecardViolation(
          'scorecard-trigger',
          onLine,
          'missing push trigger for main',
        ),
      );
    } else {
      const push = triggers.find((trigger) => trigger.name === 'push');
      const pushLine = lineNumber(workflow, /^ {2}push:[ \t]*(?:#.*)?$/);
      if (!push || push.branches.length !== 1 || push.branches[0] !== 'main') {
        const branchesLine = lineNumber(workflow, /^ {4}branches:/, pushLine);
        const got =
          push && push.branches.length > 0
            ? push.branches.join(', ')
            : 'all branches';
        violations.push(
          scorecardViolation(
            'scorecard-trigger',
            branchesLine > 1 ? branchesLine : pushLine,
            `push trigger must target main only, got ${got}`,
          ),
        );
      }
      for (const filter of push?.filterKeys ?? []) {
        if (filter === 'branches') continue;
        const escaped = filter.replaceAll(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const line = lineNumber(
          workflow,
          new RegExp(`^ {4}${escaped}:[ \\t]*`),
          pushLine,
        );
        violations.push(
          scorecardViolation(
            'scorecard-trigger',
            line,
            `push trigger must target main only, got ${filter} filter`,
          ),
        );
      }
    }
    if (!names.includes('workflow_dispatch')) {
      violations.push(
        scorecardViolation(
          'scorecard-trigger',
          onLine,
          'missing workflow_dispatch trigger (upstream-experimental)',
        ),
      );
    }
    for (const trigger of triggers) {
      if (trigger.name === 'push' || trigger.name === 'workflow_dispatch') {
        continue;
      }
      const escaped = trigger.name.replaceAll(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const line = lineNumber(
        workflow,
        new RegExp(`^ {2}${escaped}:[ \\t]*(?:#.*)?$`),
      );
      const detail =
        trigger.name === 'schedule'
          ? 'schedule trigger is forbidden: no weekly repository cron (B-073 kept)'
          : `trigger ${trigger.name} is not allowed for public Scorecard publishing`;
      violations.push(scorecardViolation('scorecard-trigger', line, detail));
    }
    return violations;
  }

  function topLevelRestrictionViolations(workflow: string): string[] {
    const keys = workflowKeys(workflow);
    return forbiddenTopLevelKeys
      .filter((key) => keys.includes(key))
      .map((key) => {
        const line = lineNumber(
          workflow,
          new RegExp(`^(?:["']?)${key}(?:["']?)[ \\t]*:`),
        );
        const detail =
          key === 'cache-mode'
            ? 'top-level cache-mode is not allowed (actionlint 1.7.12 rejects it)'
            : `top-level ${key} is forbidden for public Scorecard publishing`;
        return scorecardViolation('scorecard-restriction', line, detail);
      });
  }

  function jobRestrictionViolations(workflow: string): string[] {
    const violations: string[] = [];
    for (const job of parseJobs(workflow)) {
      for (const key of forbiddenJobKeys) {
        if (!job.keys.includes(key)) continue;
        violations.push(
          scorecardViolation(
            'scorecard-restriction',
            jobFieldLine(workflow, job, key),
            `job ${job.id} must not declare ${key}`,
          ),
        );
      }
      if (
        job.runsOn.length !== 1 ||
        !allowedRunners.includes(job.runsOn[0] ?? '')
      ) {
        const got =
          job.runsOn.length === 0 ? 'no runner' : job.runsOn.join(', ');
        violations.push(
          scorecardViolation(
            'scorecard-restriction',
            jobFieldLine(workflow, job, 'runs-on'),
            `job ${job.id} must run on exactly one Ubuntu-hosted runner, got ${got}`,
          ),
        );
      }
      for (const step of job.steps) {
        if (step.run !== null || step.uses === null) {
          violations.push(
            scorecardViolation(
              'scorecard-restriction',
              step.line,
              `job ${job.id} every step must use an approved action, not run`,
            ),
          );
        }
      }
    }
    return violations;
  }

  function singleJobViolations(workflow: string): string[] {
    const jobs = parseJobs(workflow);
    if (jobs.length === 1) return [];
    if (jobs.length === 0) {
      return [
        scorecardViolation(
          'scorecard-job',
          1,
          'missing Scorecard analysis job',
        ),
      ];
    }
    return jobs
      .slice(1)
      .map((job) =>
        scorecardViolation(
          'scorecard-job',
          job.startLine,
          `expected exactly one Scorecard analysis job, found ${jobs.length} (unexpected job ${job.id})`,
        ),
      );
  }

  function jobPermissionViolations(workflow: string): string[] {
    const violations: string[] = [];
    for (const job of parseJobs(workflow)) {
      const block = jobPermissionBlock(workflow, job);
      if (!block) {
        violations.push(
          scorecardViolation(
            'scorecard-permission',
            job.startLine,
            `job ${job.id} is missing job permissions`,
          ),
        );
        continue;
      }
      if (block.inline !== '') {
        violations.push(
          scorecardViolation(
            'scorecard-permission',
            block.headerLine,
            `job ${job.id} must use a block permission mapping`,
          ),
        );
      }
      for (const malformed of block.malformed) {
        violations.push(
          scorecardViolation(
            'scorecard-permission',
            malformed.line,
            `job ${job.id} has malformed permission entry: ${malformed.text}`,
          ),
        );
      }
      const map = permissionMap(block);
      for (const [key, expected] of Object.entries(expectedJobPermissions)) {
        if (!(key in map)) {
          violations.push(
            scorecardViolation(
              'scorecard-permission',
              block.headerLine,
              `job ${job.id} is missing permission ${key}: ${expected}`,
            ),
          );
          continue;
        }
        if (map[key] !== expected) {
          const entry = block.entries.find((item) => item.key === key);
          violations.push(
            scorecardViolation(
              'scorecard-permission',
              entry?.line ?? block.headerLine,
              `job ${job.id} permission ${key} must be ${expected}, got ${map[key]}`,
            ),
          );
        }
      }
      for (const entry of block.entries) {
        if (entry.key in expectedJobPermissions) continue;
        violations.push(
          scorecardViolation(
            'scorecard-permission',
            entry.line,
            `job ${job.id} must not grant ${entry.key}: ${entry.value} (actions: read is not required for public repositories)`,
          ),
        );
      }
    }
    return violations;
  }

  function actionContractViolations(workflow: string): string[] {
    const violations: string[] = [];
    const lines = splitLines(workflow);
    let searchFrom = 0;
    for (const raw of actionUses(workflow)) {
      let index = -1;
      for (let position = searchFrom; position < lines.length; position += 1) {
        if (lines[position] === raw) {
          index = position;
          break;
        }
      }
      const line = index === -1 ? 1 : index + 1;
      if (index !== -1) searchFrom = index + 1;
      const match = /^[ \t]*(?:-[ \t]+)?uses[ \t]*:[ \t]+(\S+)(.*)$/.exec(raw);
      if (!match) continue;
      const reference = match[1] ?? '';
      const tail = (match[2] ?? '').trimEnd();
      const [name = '', sha = '', ...rest] = reference.split('@');
      if (!allowedActionNames.includes(name)) {
        violations.push(
          scorecardViolation(
            'scorecard-action',
            line,
            `action ${name} is not in the approved Scorecard allowlist`,
          ),
        );
        continue;
      }
      if (rest.length > 0 || !/^[0-9a-f]{40}$/.test(sha)) {
        violations.push(
          scorecardViolation(
            'scorecard-action',
            line,
            `${name} must pin a 40-hex commit SHA, got ${reference}`,
          ),
        );
      }
      if (tail === '') {
        violations.push(
          scorecardViolation(
            'scorecard-action',
            line,
            `${name} must include a # vX.Y.Z version comment`,
          ),
        );
        continue;
      }
      if (!/^[ \t]+#[ \t]+v\d+\.\d+\.\d+$/.test(tail)) {
        violations.push(
          scorecardViolation(
            'scorecard-action',
            line,
            `${name} version comment must be # vX.Y.Z, got ${tail.trim()}`,
          ),
        );
      }
    }
    return violations;
  }

  function scorecardInputViolations(workflow: string): string[] {
    const violations: string[] = [];
    const jobs = parseJobs(workflow);
    const steps = jobs.flatMap((job) =>
      job.steps.filter((step) =>
        step.uses?.startsWith('ossf/scorecard-action@'),
      ),
    );
    if (steps.length !== 1) {
      return [
        scorecardViolation(
          'scorecard-input',
          jobs[0]?.startLine ?? 1,
          `expected one ossf/scorecard-action step, found ${steps.length}`,
        ),
      ];
    }
    const step = steps[0];
    if (!step) throw new Error('scorecard step missing');
    const line = step.usesLine ?? step.line;
    const expectedInputs: [string, string][] = [
      ['results_file', 'results.sarif'],
      ['results_format', 'sarif'],
      ['publish_results', 'true'],
    ];
    for (const [key, value] of expectedInputs) {
      const actual = step.inputs[key];
      if (actual === undefined) {
        violations.push(
          scorecardViolation(
            'scorecard-input',
            line,
            `ossf/scorecard-action is missing input ${key}: ${value}`,
          ),
        );
        continue;
      }
      if (actual !== value) {
        const inputLine = lineNumber(
          workflow,
          new RegExp(`^[ \\t]*${key}[ \\t]*:`),
          step.line,
        );
        violations.push(
          scorecardViolation(
            'scorecard-input',
            inputLine,
            `ossf/scorecard-action input ${key} must be ${value}, got ${actual}`,
          ),
        );
      }
    }
    for (const key of Object.keys(step.inputs)) {
      if (!key.startsWith('internal_')) continue;
      const inputLine = lineNumber(
        workflow,
        new RegExp(`^[ \\t]*${key}[ \\t]*:`),
        step.line,
      );
      violations.push(
        scorecardViolation(
          'scorecard-input',
          inputLine,
          `ossf/scorecard-action must not set testing input ${key}`,
        ),
      );
    }
    const publishError = step.inputs.fail_on_publish_error;
    if (
      publishError !== undefined &&
      publishError !== 'true' &&
      publishError !== 'false'
    ) {
      const inputLine = lineNumber(
        workflow,
        /^[ \t]*fail_on_publish_error[ \t]*:/,
        step.line,
      );
      violations.push(
        scorecardViolation(
          'scorecard-input',
          inputLine,
          `fail_on_publish_error must be true or false, got ${publishError}`,
        ),
      );
    }
    return violations;
  }

  function uploadWiringViolations(workflow: string): string[] {
    const violations: string[] = [];
    const job = parseJobs(workflow)[0];
    if (!job) {
      return [
        scorecardViolation('scorecard-upload', 1, 'missing Scorecard job'),
      ];
    }
    const scorecardSteps = job.steps.filter((step) =>
      step.uses?.startsWith('ossf/scorecard-action@'),
    );
    const uploadSteps = job.steps.filter((step) =>
      step.uses?.startsWith('github/codeql-action/upload-sarif@'),
    );
    const scorecardStep = scorecardSteps[0];
    const uploadStep = uploadSteps[0];
    if (scorecardSteps.length !== 1) {
      violations.push(
        scorecardViolation(
          'scorecard-upload',
          scorecardStep?.line ?? job.startLine,
          `expected one ossf/scorecard-action step, found ${scorecardSteps.length}`,
        ),
      );
    }
    if (uploadSteps.length !== 1) {
      violations.push(
        scorecardViolation(
          'scorecard-upload',
          job.startLine,
          `expected one github/codeql-action/upload-sarif step, found ${uploadSteps.length}`,
        ),
      );
    }
    if (scorecardStep && uploadStep) {
      if (uploadStep.line < scorecardStep.line) {
        violations.push(
          scorecardViolation(
            'scorecard-upload',
            uploadStep.line,
            'upload-sarif must run after scorecard-action so results.sarif exists before publish/upload',
          ),
        );
      }
      const expectedFile = scorecardStep.inputs.results_file ?? 'results.sarif';
      const actualFile = uploadStep.inputs.sarif_file;
      if (actualFile === undefined) {
        violations.push(
          scorecardViolation(
            'scorecard-upload',
            uploadStep.usesLine ?? uploadStep.line,
            `upload-sarif is missing input sarif_file: ${expectedFile}`,
          ),
        );
      } else if (actualFile !== expectedFile) {
        const inputLine = lineNumber(
          workflow,
          /^[ \t]*sarif_file[ \t]*:/,
          uploadStep.line,
        );
        violations.push(
          scorecardViolation(
            'scorecard-upload',
            inputLine,
            `upload-sarif sarif_file must be ${expectedFile}, got ${actualFile}`,
          ),
        );
      }
      if (
        scorecardStep.inputs.fail_on_publish_error === 'true' &&
        !/always\s*\(\s*\)/.test(uploadStep.if ?? '')
      ) {
        violations.push(
          scorecardViolation(
            'scorecard-upload',
            uploadStep.usesLine ?? uploadStep.line,
            'fail_on_publish_error: true needs if: always() on upload-sarif because results.sarif is written before publishing',
          ),
        );
      }
    }
    return violations;
  }

  function defaultBranchGuardViolations(workflow: string): string[] {
    const jobs = parseJobs(workflow);
    if (jobs.length !== 1) {
      return [
        scorecardViolation(
          'scorecard-guard',
          jobs[1]?.startLine ?? 1,
          `expected one guarded Scorecard job, found ${jobs.length}`,
        ),
      ];
    }
    const job = jobs[0];
    if (!job) {
      return [
        scorecardViolation('scorecard-guard', 1, 'missing Scorecard job'),
      ];
    }
    const condition = (job.if ?? '').trim();
    const expression =
      condition.startsWith('${{') && condition.endsWith('}}')
        ? condition.slice(3, -2).trim()
        : condition;
    if (
      /^(?:github\.event\.repository\.default_branch\s*==\s*github\.ref_name|github\.ref_name\s*==\s*github\.event\.repository\.default_branch)$/.test(
        expression,
      )
    ) {
      return [];
    }
    return [
      scorecardViolation(
        'scorecard-guard',
        jobFieldLine(workflow, job, 'if'),
        `job ${job.id} must guard publishing to the default branch (github.event.repository.default_branch == github.ref_name)`,
      ),
    ];
  }

  it('exists, is scanned with every workflow and keeps existing workflows clean', () => {
    const workflow = scorecardWorkflow();
    expect(workflow.trim()).not.toBe('');
    expect(workflowSources().map((source) => source.name)).toContain(
      'scorecard.yml',
    );
    expect(
      workflowSources().flatMap((source) =>
        scanWorkflow(source.relativePath, source.text).map((violation) =>
          formatViolation(violation),
        ),
      ),
    ).toEqual([]);
    for (const name of ['ci.yml', 'codeql.yml', 'release.yml']) {
      expect(
        scanWorkflow(`.github/workflows/${name}`, requireWorkflow(name)),
        name,
      ).toEqual([]);
    }
    expect(
      scanWorkflow(scorecardFile, workflow).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([]);
  });

  it('declares only push to main and workflow_dispatch triggers with no schedule or pull requests', () => {
    const workflow = scorecardWorkflow();
    const triggers = parseTriggers(workflow);
    expect(triggers.map((trigger) => trigger.name).sort()).toEqual([
      'push',
      'workflow_dispatch',
    ]);
    const push = triggers.find((trigger) => trigger.name === 'push');
    expect(push).toBeDefined();
    expect(push?.branches).toEqual(['main']);
    expect(triggers.flatMap((trigger) => trigger.crons)).toEqual([]);
    expect(triggers.map((trigger) => trigger.name)).not.toContain('schedule');
    expect(triggers.map((trigger) => trigger.name)).not.toContain(
      'pull_request',
    );
    expect(triggers.map((trigger) => trigger.name)).not.toContain(
      'pull_request_target',
    );
    expect(triggerViolations(workflow)).toEqual([]);
  });

  it('rejects forbidden trigger mutations with file and line context', () => {
    const workflow = scorecardWorkflow();
    const forbidden: [string, string[]][] = [
      ['schedule', ["    - cron: '15 14 * * 0'"]],
      ['pull_request', []],
      ['pull_request_target', []],
      ['branch_protection_rule', []],
    ];
    for (const [name, body] of forbidden) {
      const mutated = addTrigger(workflow, name, body);
      expect(mutated, name).not.toBe(workflow);
      const line = lineNumber(
        mutated,
        new RegExp(`^ {2}${name}:[ \\t]*(?:#.*)?$`),
      );
      const detail =
        name === 'schedule'
          ? 'schedule trigger is forbidden: no weekly repository cron (B-073 kept)'
          : `trigger ${name} is not allowed for public Scorecard publishing`;
      expect(triggerViolations(mutated), name).toEqual([
        scorecardViolation('scorecard-trigger', line, detail),
      ]);
      if (name === 'pull_request_target') {
        expect(
          scanWorkflow(scorecardFile, mutated)
            .filter((violation) => violation.rule === 'pull-request-target')
            .map((violation) => formatViolation(violation)),
          name,
        ).toEqual([
          `${scorecardFile}:${line}: [pull-request-target] pull_request_target is forbidden`,
        ]);
      }
    }

    const withoutDispatch = removeWorkflowDispatch(workflow);
    expect(withoutDispatch).not.toBe(workflow);
    const onLine = lineNumber(withoutDispatch, /^on:[ \t]*(?:#.*)?$/);
    expect(triggerViolations(withoutDispatch)).toEqual([
      scorecardViolation(
        'scorecard-trigger',
        onLine,
        'missing workflow_dispatch trigger (upstream-experimental)',
      ),
    ]);

    for (const [branches, got] of [
      ['[dev]', 'dev'],
      ['[main, dev]', 'main, dev'],
    ] as const) {
      const mutated = replacePushBranches(workflow, branches);
      expect(mutated, branches).not.toBe(workflow);
      const line = lineNumber(mutated, /^ {4}branches:/);
      expect(triggerViolations(mutated), branches).toEqual([
        scorecardViolation(
          'scorecard-trigger',
          line,
          `push trigger must target main only, got ${got}`,
        ),
      ]);
    }
    const noBranches = removePushBranches(workflow);
    expect(noBranches).not.toBe(workflow);
    expect(triggerViolations(noBranches)).toEqual([
      scorecardViolation(
        'scorecard-trigger',
        lineNumber(noBranches, /^ {2}push:/),
        'push trigger must target main only, got all branches',
      ),
    ]);

    for (const [filter, line] of [
      ['branches-ignore', 'branches-ignore: [dev]'],
      ['tags', "tags: ['v*']"],
    ] as const) {
      const mutated = addPushFilter(workflow, [line]);
      expect(mutated, filter).not.toBe(workflow);
      const filterLine = lineNumber(
        mutated,
        new RegExp(`^ {4}${filter}:[ \\t]*`),
      );
      expect(triggerViolations(mutated), filter).toEqual([
        scorecardViolation(
          'scorecard-trigger',
          filterLine,
          `push trigger must target main only, got ${filter} filter`,
        ),
      ]);
    }
  });

  it('documents the experimental workflow_dispatch limitation without a weekly cron', () => {
    const workflow = scorecardWorkflow();
    const documents = [
      workflow,
      readText('SECURITY.md'),
      readText('CONTRIBUTING.md'),
      readText('docs/ARCHITECTURE.md'),
    ];
    const documented = documents.some(
      (text) =>
        /scorecard/i.test(text) &&
        /workflow_dispatch/i.test(text) &&
        /experimental/i.test(text),
    );
    expect(
      documented,
      'Scorecard docs must state that workflow_dispatch is upstream-experimental',
    ).toBe(true);
    expect(
      parseTriggers(workflow).map((trigger) => trigger.name),
    ).not.toContain('schedule');
  });

  it('keeps top-level permissions at contents read only with no top-level env, defaults, containers or cache-mode', () => {
    const workflow = scorecardWorkflow();
    const block = topPermissionBlock(workflow);
    expect(block).not.toBeNull();
    expect(block?.inline).toBe('');
    expect(block?.malformed).toEqual([]);
    expect(block?.entries).toHaveLength(1);
    expect(permissionMap(block)).toEqual({ contents: 'read' });
    const keys = workflowKeys(workflow);
    for (const key of forbiddenTopLevelKeys) {
      expect(keys, key).not.toContain(key);
    }
    expect(topLevelRestrictionViolations(workflow)).toEqual([]);
    expect(
      scanWorkflow(scorecardFile, workflow)
        .filter((violation) => violation.rule === 'top-level-permissions')
        .map((violation) => formatViolation(violation)),
    ).toEqual([]);
  });

  it('rejects top-level write permissions and forbidden top-level keys with file and line context', () => {
    const workflow = scorecardWorkflow();
    const writeContents = replaceTopPermissions(
      workflow,
      'permissions:\n  contents: write\n',
    );
    expect(writeContents).not.toBe(workflow);
    const contentsLine = lineNumber(
      writeContents,
      /^[ \t]+contents:[ \t]+write$/m,
    );
    expect(
      scanWorkflow(scorecardFile, writeContents)
        .filter((violation) => violation.rule === 'top-level-permissions')
        .map((violation) => formatViolation(violation)),
    ).toEqual([
      `${scorecardFile}:${contentsLine}: [top-level-permissions] top-level permission must be contents: read only, got contents: write`,
    ]);

    const writeAll = replaceTopPermissions(
      workflow,
      'permissions: write-all\n',
    );
    expect(writeAll).not.toBe(workflow);
    const permissionsLine = lineNumber(writeAll, /^permissions:/);
    expect(
      scanWorkflow(scorecardFile, writeAll)
        .filter((violation) => violation.rule === 'top-level-permissions')
        .map((violation) => formatViolation(violation)),
    ).toEqual([
      `${scorecardFile}:${permissionsLine}: [top-level-permissions] top-level permissions must be the contents: read block, got write-all`,
    ]);

    const mutations: [string, string[], string][] = [
      [
        'env',
        ['env:', '  SCORECARD_FLAG: x'],
        'top-level env is forbidden for public Scorecard publishing',
      ],
      [
        'defaults',
        ['defaults:', '  run:', '    shell: bash'],
        'top-level defaults is forbidden for public Scorecard publishing',
      ],
      [
        'container',
        ['container: node:22'],
        'top-level container is forbidden for public Scorecard publishing',
      ],
      [
        'containers',
        ['containers:', '  node: x'],
        'top-level containers is forbidden for public Scorecard publishing',
      ],
      [
        'services',
        ['services:', '  redis:', '    image: redis:7'],
        'top-level services is forbidden for public Scorecard publishing',
      ],
      [
        'cache-mode',
        ['cache-mode: none'],
        'top-level cache-mode is not allowed (actionlint 1.7.12 rejects it)',
      ],
    ];
    for (const [key, lines, detail] of mutations) {
      const mutated = injectBeforeJobs(workflow, lines);
      expect(mutated, key).not.toBe(workflow);
      const line = lineNumber(
        mutated,
        new RegExp(`^(?:["']?)${key}(?:["']?)[ \\t]*:`),
      );
      expect(topLevelRestrictionViolations(mutated), key).toEqual([
        scorecardViolation('scorecard-restriction', line, detail),
      ]);
    }

    const quotedEnv = injectBeforeJobs(workflow, ['"env":', '  X: y']);
    expect(quotedEnv).not.toBe(workflow);
    const quotedLine = lineNumber(quotedEnv, /^"env":[ \t]*$/m);
    expect(topLevelRestrictionViolations(quotedEnv)).toEqual([
      scorecardViolation(
        'scorecard-restriction',
        quotedLine,
        'top-level env is forbidden for public Scorecard publishing',
      ),
    ]);
  });

  it('declares one Ubuntu-hosted job with no job env, defaults, containers, services or run steps', () => {
    const workflow = scorecardWorkflow();
    const job = scorecardJob(workflow);
    expect(job.runsOn).toHaveLength(1);
    expect(allowedRunners).toContain(job.runsOn[0]);
    for (const key of forbiddenJobKeys) {
      expect(job.keys, key).not.toContain(key);
    }
    expect(job.keys).not.toContain('cache-mode');
    expect(job.steps.length).toBeGreaterThan(0);
    for (const step of job.steps) {
      expect(step.uses, `step at line ${step.line}`).not.toBeNull();
      expect(step.run, `step at line ${step.line}`).toBeNull();
    }
    expect(jobRestrictionViolations(workflow)).toEqual([]);
    expect(singleJobViolations(workflow)).toEqual([]);
  });

  it('rejects job env, defaults, containers, services, runner drift and run steps with file and line context', () => {
    const workflow = scorecardWorkflow();
    const forbidden: [string, string[]][] = [
      ['env', ['env:', '  SCORECARD_FLAG: x']],
      ['defaults', ['defaults:', '  run:', '    shell: bash']],
      ['container', ['container: node:22']],
      ['containers', ['containers:', '  node: x']],
      ['services', ['services:', '  redis:', '    image: redis:7']],
    ];
    for (const [key, lines] of forbidden) {
      const mutated = injectJobLines(workflow, lines);
      expect(mutated, key).not.toBe(workflow);
      const job = parseJobs(mutated)[0];
      const line = lineNumber(mutated, new RegExp(`^[ \\t]+${key}:[ \\t]*`));
      expect(jobRestrictionViolations(mutated), key).toEqual([
        scorecardViolation(
          'scorecard-restriction',
          line,
          `job ${job?.id ?? ''} must not declare ${key}`,
        ),
      ]);
    }

    const originalJob = scorecardJob(workflow);
    for (const label of allowedRunners) {
      const mutated = workflow.replace(
        /^([ \t]+)runs-on:[^\n]*$/m,
        `$1runs-on: ${label}`,
      );
      if (label !== originalJob.runsOn[0]) {
        expect(mutated, label).not.toBe(workflow);
      }
      expect(jobRestrictionViolations(mutated), label).toEqual([]);
    }
    const invalidRunners: [string, string][] = [
      ['windows-latest', 'windows-latest'],
      ['macos-latest', 'macos-latest'],
      ['self-hosted', 'self-hosted'],
      ['ubuntu-24.04', 'ubuntu-24.04'],
      ['[ubuntu-latest, ubuntu-22.04]', 'ubuntu-latest, ubuntu-22.04'],
    ];
    for (const [value, got] of invalidRunners) {
      const mutated = workflow.replace(
        /^([ \t]+)runs-on:[^\n]*$/m,
        `$1runs-on: ${value}`,
      );
      expect(mutated, value).not.toBe(workflow);
      const job = parseJobs(mutated)[0];
      const line = lineNumber(mutated, /^[ \t]+runs-on:/);
      expect(jobRestrictionViolations(mutated), value).toEqual([
        scorecardViolation(
          'scorecard-restriction',
          line,
          `job ${job?.id ?? ''} must run on exactly one Ubuntu-hosted runner, got ${got}`,
        ),
      ]);
    }

    const runOnly = replaceCheckoutWithRun(workflow);
    expect(runOnly).not.toBe(workflow);
    const runJob = parseJobs(runOnly)[0];
    const runStep = runJob?.steps.find((step) => step.run !== null);
    expect(runStep, 'run step').toBeDefined();
    expect(jobRestrictionViolations(runOnly)).toEqual([
      scorecardViolation(
        'scorecard-restriction',
        runStep?.line ?? 1,
        `job ${runJob?.id ?? ''} every step must use an approved action, not run`,
      ),
    ]);

    const runWithUses = addRunToCheckoutStep(workflow);
    expect(runWithUses).not.toBe(workflow);
    const mixedJob = parseJobs(runWithUses)[0];
    const mixedStep = mixedJob?.steps.find((step) => step.run !== null);
    expect(mixedStep, 'mixed step').toBeDefined();
    expect(jobRestrictionViolations(runWithUses)).toEqual([
      scorecardViolation(
        'scorecard-restriction',
        mixedStep?.line ?? 1,
        `job ${mixedJob?.id ?? ''} every step must use an approved action, not run`,
      ),
    ]);
  });

  it('adds the default-branch job guard and rejects a missing or altered guard', () => {
    const workflow = scorecardWorkflow();
    const job = scorecardJob(workflow);
    expect(defaultBranchGuardViolations(workflow)).toEqual([]);
    const guardLine = jobFieldLine(workflow, job, 'if');
    expect(splitLines(workflow)[guardLine - 1]).toMatch(/^\s+if:/);
    const detail = `job ${job.id} must guard publishing to the default branch (github.event.repository.default_branch == github.ref_name)`;

    const removed = removeLineAt(workflow, guardLine);
    expect(defaultBranchGuardViolations(removed)).toEqual([
      scorecardViolation('scorecard-guard', job.startLine, detail),
    ]);

    const guardText = splitLines(workflow)[guardLine - 1] ?? '';
    const indent = guardText.slice(
      0,
      guardText.length - guardText.trimStart().length,
    );
    const altered = replaceLineAt(
      workflow,
      guardLine,
      `${indent}if: \${{ github.ref_name == 'dev' }}`,
    );
    expect(defaultBranchGuardViolations(altered)).toEqual([
      scorecardViolation('scorecard-guard', guardLine, detail),
    ]);

    const orTrue = replaceLineAt(
      workflow,
      guardLine,
      `${indent}if: \${{ github.event.repository.default_branch == github.ref_name || true }}`,
    );
    expect(defaultBranchGuardViolations(orTrue)).toEqual([
      scorecardViolation('scorecard-guard', guardLine, detail),
    ]);

    const bare = replaceLineAt(
      workflow,
      guardLine,
      `${indent}if: github.event.repository.default_branch == github.ref_name`,
    );
    expect(defaultBranchGuardViolations(bare)).toEqual([]);
  });

  it('grants the analysis job exactly contents read, security-events write and id-token write', () => {
    const workflow = scorecardWorkflow();
    const job = scorecardJob(workflow);
    const block = jobPermissionBlock(workflow, job);
    expect(block).not.toBeNull();
    expect(block?.inline).toBe('');
    expect(block?.malformed).toEqual([]);
    expect(block?.entries).toHaveLength(3);
    expect(permissionMap(block)).toEqual(expectedJobPermissions);
    expect(permissionMap(block)).not.toHaveProperty('actions');
    expect(job.keys).not.toContain('id-token');
    expect(jobPermissionViolations(workflow)).toEqual([]);
  });

  it('rejects job permission drift with file and line context', () => {
    const workflow = scorecardWorkflow();
    const job = scorecardJob(workflow);

    const withActionsRead = addJobPermissionEntry(workflow, 'actions: read');
    expect(withActionsRead).not.toBe(workflow);
    const actionsReadLine = lineNumber(
      withActionsRead,
      /^[ \t]+actions:[ \t]+read/,
    );
    expect(jobPermissionViolations(withActionsRead)).toEqual([
      scorecardViolation(
        'scorecard-permission',
        actionsReadLine,
        `job ${job.id} must not grant actions: read (actions: read is not required for public repositories)`,
      ),
    ]);

    const withoutIdToken = removeJobPermissionEntry(workflow, 'id-token');
    expect(withoutIdToken).not.toBe(workflow);
    const mutatedJob = parseJobs(withoutIdToken)[0];
    const headerLine =
      mutatedJob && jobPermissionBlock(withoutIdToken, mutatedJob)?.headerLine;
    expect(jobPermissionViolations(withoutIdToken)).toEqual([
      scorecardViolation(
        'scorecard-permission',
        headerLine ?? 1,
        `job ${job.id} is missing permission id-token: write`,
      ),
    ]);

    const securityRead = setJobPermissionValue(
      workflow,
      'security-events',
      'read',
    );
    expect(securityRead).not.toBe(workflow);
    const securityLine = lineNumber(
      securityRead,
      /^[ \t]+security-events:[ \t]+read/,
    );
    expect(jobPermissionViolations(securityRead)).toEqual([
      scorecardViolation(
        'scorecard-permission',
        securityLine,
        `job ${job.id} permission security-events must be write, got read`,
      ),
    ]);

    for (const entry of [
      'contents: write',
      'actions: write',
      'checks: write',
    ]) {
      const mutated = addJobPermissionEntry(workflow, entry);
      expect(mutated, entry).not.toBe(workflow);
      const key = entry.split(':')[0] ?? '';
      const line = lineNumber(
        mutated,
        new RegExp(`^[ \\t]+${key}:[ \\t]+write`),
      );
      const violations = scanWorkflow(scorecardFile, mutated)
        .filter((violation) => violation.rule === 'permission-write')
        .map((violation) => formatViolation(violation));
      expect(violations, entry).toEqual([
        `${scorecardFile}:${line}: [permission-write] unexpected write permission ${entry} in job ${job.id}`,
      ]);
    }
  });

  it('grants id-token write only to the Scorecard job and leaves the release publish scope unchanged', () => {
    const workflow = scorecardWorkflow();
    const job = scorecardJob(workflow);
    const scopes = workflowSources().flatMap((source) =>
      parseJobs(source.text).flatMap((entry) => {
        const block = jobPermissionBlock(source.text, entry);
        return block?.entries.some(
          (permission) =>
            permission.key === 'id-token' && permission.value === 'write',
        )
          ? [`${source.name}#${entry.id}`]
          : [];
      }),
    );
    expect(scopes.sort()).toEqual(
      ['release.yml#publish', `scorecard.yml#${job.id}`].sort(),
    );
    expect(
      parseJobs(workflow).flatMap((entry) =>
        isApprovedWrite(scorecardFile, entry, 'id-token') ? [] : [entry.id],
      ),
    ).toEqual([]);
    const releaseWorkflow = requireWorkflow('release.yml');
    const releaseIdTokenJobs = parseJobs(releaseWorkflow).filter(
      (entry) =>
        permissionMap(jobPermissionBlock(releaseWorkflow, entry))[
          'id-token'
        ] === 'write',
    );
    expect(releaseIdTokenJobs.map((entry) => entry.id)).toEqual(['publish']);
    expect(
      permissionMap(
        jobPermissionBlock(releaseWorkflow, releaseIdTokenJobs[0]!),
      ),
    ).toEqual({ contents: 'read', 'id-token': 'write' });
  });

  it('rejects id-token or security-events writes on another job and a second Scorecard job', () => {
    const workflow = scorecardWorkflow();
    for (const entry of ['id-token: write', 'security-events: write']) {
      const mutated = appendJob(workflow, secondJob([entry]));
      expect(mutated, entry).not.toBe(workflow);
      const secondLine = lineNumber(mutated, /^ {2}second:/);
      const key = entry.split(':')[0] ?? '';
      const line = lineNumber(
        mutated,
        new RegExp(`^[ \\t]+${key}:[ \\t]+write`),
        secondLine,
      );
      expect(
        scanWorkflow(scorecardFile, mutated)
          .filter((violation) => violation.rule === 'permission-write')
          .map((violation) => formatViolation(violation)),
        entry,
      ).toEqual([
        `${scorecardFile}:${line}: [permission-write] unexpected write permission ${entry} in job second`,
      ]);
    }

    const duplicateScorecardJob = appendJob(
      workflow,
      secondJob(
        ['security-events: write', 'id-token: write'],
        [`      - uses: ossf/scorecard-action@${'a'.repeat(40)} # v2.4.0`],
      ),
    );
    expect(duplicateScorecardJob).not.toBe(workflow);
    expect(scanWorkflow(scorecardFile, duplicateScorecardJob)).toEqual([]);
    const secondLine = lineNumber(duplicateScorecardJob, /^ {2}second:/);
    expect(singleJobViolations(duplicateScorecardJob)).toEqual([
      scorecardViolation(
        'scorecard-job',
        secondLine,
        'expected exactly one Scorecard analysis job, found 2 (unexpected job second)',
      ),
    ]);
  });

  it('uses only the three approved actions with 40-hex pins and version comments', () => {
    const workflow = scorecardWorkflow();
    const job = scorecardJob(workflow);
    const uses = actionUses(workflow);
    expect(uses).toHaveLength(3);
    expect(uses.filter((line) => !isPinnedUse(line))).toEqual([]);
    expect(actionNames(workflow).sort()).toEqual(
      [...allowedActionNames].sort(),
    );
    expect(actionContractViolations(workflow)).toEqual([]);
    const parsed = uses.map((line) => {
      const match =
        /uses[ \t]*:[ \t]+(\S+)[ \t]+#[ \t]+(v\d+\.\d+\.\d+)[ \t]*$/.exec(
          line.trim(),
        );
      expect(match, line).not.toBeNull();
      expect(match?.[1] ?? '').toMatch(
        new RegExp(`^(${allowedActionNames.join('|')})@[0-9a-f]{40}$`),
      );
      return `${match?.[1] ?? ''} # ${match?.[2] ?? ''}`;
    });
    expect(parsed).toHaveLength(allowedActionNames.length);
    expect(
      job.steps
        .map((step) => step.uses)
        .filter((candidate) => candidate !== null)
        .map((candidate) => candidate.split('@')[0] ?? '')
        .sort(),
    ).toEqual([...allowedActionNames].sort());
  });

  it('accepts Dependabot-style updated 40-hex pins and version comments', () => {
    const workflow = scorecardWorkflow();
    const updated = workflow.replaceAll(
      /(uses:[ \t]+(?:actions\/checkout|ossf\/scorecard-action|github\/codeql-action\/upload-sarif)@)([0-9a-f]{40})( # )(v\d+\.\d+\.\d+)/g,
      (
        _match,
        prefix: string,
        sha: string,
        separator: string,
        version: string,
      ) => {
        const nextSha =
          sha === 'f'.repeat(40) ? 'e'.repeat(40) : 'f'.repeat(40);
        const nextVersion = version.replace(
          /^v(\d+)\.(\d+)\.(\d+)$/,
          (_v, major: string) => `v${Number(major) + 1}.0.0`,
        );
        return `${prefix}${nextSha}${separator}${nextVersion}`;
      },
    );
    expect(updated).not.toBe(workflow);
    expect(actionContractViolations(updated)).toEqual([]);
    expect(
      scanWorkflow(scorecardFile, updated).map((violation) =>
        formatViolation(violation),
      ),
    ).toEqual([]);
  });

  it('rejects unpinned actions, bad pin/comment formats and unapproved actions with file and line context', () => {
    const workflow = scorecardWorkflow();

    const unpinned = workflow.replace(
      /actions\/checkout@[0-9a-f]{40}(?: # v\d+\.\d+\.\d+)?/,
      'actions/checkout@v7',
    );
    expect(unpinned).not.toBe(workflow);
    const unpinnedLine = lineNumber(unpinned, /uses:.*actions\/checkout@v7/);
    const unpinnedRaw = splitLines(unpinned)[unpinnedLine - 1]?.trim() ?? '';
    expect(
      scanWorkflow(scorecardFile, unpinned)
        .filter((violation) => violation.rule === 'action-pin')
        .map((violation) => formatViolation(violation)),
    ).toEqual([
      `${scorecardFile}:${unpinnedLine}: [action-pin] action is not a 40-hex pin with a version comment: ${unpinnedRaw}`,
    ]);
    expect(actionContractViolations(unpinned)).toEqual([
      scorecardViolation(
        'scorecard-action',
        unpinnedLine,
        'actions/checkout must pin a 40-hex commit SHA, got actions/checkout@v7',
      ),
      scorecardViolation(
        'scorecard-action',
        unpinnedLine,
        'actions/checkout must include a # vX.Y.Z version comment',
      ),
    ]);

    const shortPin = workflow.replace(
      /actions\/checkout@[0-9a-f]{40}(?= # v\d+\.\d+\.\d+)/,
      `actions/checkout@${'a'.repeat(39)}`,
    );
    expect(shortPin).not.toBe(workflow);
    const shortPinLine = lineNumber(shortPin, /uses:.*actions\/checkout/);
    const shortPinRaw = splitLines(shortPin)[shortPinLine - 1]?.trim() ?? '';
    expect(
      scanWorkflow(scorecardFile, shortPin)
        .filter((violation) => violation.rule === 'action-pin')
        .map((violation) => formatViolation(violation)),
    ).toEqual([
      `${scorecardFile}:${shortPinLine}: [action-pin] action is not a 40-hex pin with a version comment: ${shortPinRaw}`,
    ]);
    expect(actionContractViolations(shortPin)).toEqual([
      scorecardViolation(
        'scorecard-action',
        shortPinLine,
        `actions/checkout must pin a 40-hex commit SHA, got actions/checkout@${'a'.repeat(39)}`,
      ),
    ]);

    const noComment = workflow.replace(
      /(ossf\/scorecard-action@[0-9a-f]{40}) # v\d+\.\d+\.\d+/,
      '$1',
    );
    expect(noComment).not.toBe(workflow);
    const noCommentLine = lineNumber(
      noComment,
      /uses:.*ossf\/scorecard-action/,
    );
    const noCommentRaw = splitLines(noComment)[noCommentLine - 1]?.trim() ?? '';
    expect(
      scanWorkflow(scorecardFile, noComment)
        .filter((violation) => violation.rule === 'action-pin')
        .map((violation) => formatViolation(violation)),
    ).toEqual([
      `${scorecardFile}:${noCommentLine}: [action-pin] action is not a 40-hex pin with a version comment: ${noCommentRaw}`,
    ]);
    expect(actionContractViolations(noComment)).toEqual([
      scorecardViolation(
        'scorecard-action',
        noCommentLine,
        'ossf/scorecard-action must include a # vX.Y.Z version comment',
      ),
    ]);

    const badComment = workflow.replace(
      /(ossf\/scorecard-action@[0-9a-f]{40}) # v\d+\.\d+\.\d+/,
      '$1 # latest',
    );
    expect(badComment).not.toBe(workflow);
    const badCommentLine = lineNumber(
      badComment,
      /uses:.*ossf\/scorecard-action/,
    );
    expect(
      scanWorkflow(scorecardFile, badComment)
        .filter((violation) => violation.rule === 'action-pin')
        .map((violation) => formatViolation(violation)),
    ).toHaveLength(1);
    expect(actionContractViolations(badComment)).toEqual([
      scorecardViolation(
        'scorecard-action',
        badCommentLine,
        'ossf/scorecard-action version comment must be # vX.Y.Z, got # latest',
      ),
    ]);

    const unapproved = workflow.replace(
      /github\/codeql-action\/upload-sarif@[0-9a-f]{40} # v\d+\.\d+\.\d+/,
      'actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce # v7.2.0',
    );
    expect(unapproved).not.toBe(workflow);
    const unapprovedLine = lineNumber(unapproved, /uses:.*actions\/setup-node/);
    expect(actionContractViolations(unapproved)).toEqual([
      scorecardViolation(
        'scorecard-action',
        unapprovedLine,
        'action actions/setup-node is not in the approved Scorecard allowlist',
      ),
    ]);
  });

  it('checks out with persisted credentials disabled', () => {
    const workflow = scorecardWorkflow();
    const job = scorecardJob(workflow);
    const checkouts = job.steps.filter((step) =>
      step.uses?.toLowerCase().startsWith('actions/checkout@'),
    );
    expect(checkouts).toHaveLength(1);
    expect(checkouts[0]?.persistCredentialsFalse).toBe(true);
    expect(job.block).toMatch(/^\s*persist-credentials:\s+false\s*$/m);

    const removed = workflow.replace(
      /^[ \t]*persist-credentials:[^\n]*\n/m,
      '',
    );
    expect(removed).not.toBe(workflow);
    const removedJob = parseJobs(removed)[0];
    const removedCheckout = removedJob?.steps.find((step) =>
      step.uses?.toLowerCase().startsWith('actions/checkout@'),
    );
    expect(
      scanWorkflow(scorecardFile, removed)
        .filter((violation) => violation.rule === 'checkout-credentials')
        .map((violation) => formatViolation(violation)),
    ).toEqual([
      `${scorecardFile}:${removedCheckout?.usesLine ?? 1}: [checkout-credentials] actions/checkout must set persist-credentials: false`,
    ]);

    const persisted = workflow.replace(
      /persist-credentials:\s+false/,
      'persist-credentials: true',
    );
    expect(persisted).not.toBe(workflow);
    const persistedJob = parseJobs(persisted)[0];
    const persistedCheckout = persistedJob?.steps.find((step) =>
      step.uses?.toLowerCase().startsWith('actions/checkout@'),
    );
    expect(
      scanWorkflow(scorecardFile, persisted)
        .filter((violation) => violation.rule === 'checkout-credentials')
        .map((violation) => formatViolation(violation)),
    ).toEqual([
      `${scorecardFile}:${persistedCheckout?.usesLine ?? 1}: [checkout-credentials] actions/checkout must set persist-credentials: false`,
    ]);
  });

  it('publishes SARIF with the required scorecard-action inputs', () => {
    const workflow = scorecardWorkflow();
    const job = scorecardJob(workflow);
    const scorecardSteps = job.steps.filter((step) =>
      step.uses?.startsWith('ossf/scorecard-action@'),
    );
    expect(scorecardSteps).toHaveLength(1);
    const step = scorecardSteps[0];
    expect(step?.inputs).toMatchObject({
      results_file: 'results.sarif',
      results_format: 'sarif',
      publish_results: 'true',
    });
    expect(
      Object.keys(step?.inputs ?? {}).filter((key) =>
        key.startsWith('internal_'),
      ),
    ).toEqual([]);
    expect(scorecardInputViolations(workflow)).toEqual([]);
  });

  it('rejects missing or wrong scorecard-action inputs with file and line context', () => {
    const workflow = scorecardWorkflow();
    const expectedInputs: [string, string][] = [
      ['results_file', 'results.sarif'],
      ['results_format', 'sarif'],
      ['publish_results', 'true'],
    ];
    for (const [key, value] of expectedInputs) {
      const mutated = removeInputLine(workflow, key);
      expect(mutated, key).not.toBe(workflow);
      const job = parseJobs(mutated)[0];
      const step = job?.steps.find((entry) =>
        entry.uses?.startsWith('ossf/scorecard-action@'),
      );
      expect(scorecardInputViolations(mutated), key).toEqual([
        scorecardViolation(
          'scorecard-input',
          step?.usesLine ?? step?.line ?? 1,
          `ossf/scorecard-action is missing input ${key}: ${value}`,
        ),
      ]);
    }
    for (const [key, bad, expected] of [
      ['results_file', 'out.json', 'results.sarif'],
      ['results_format', 'json', 'sarif'],
      ['publish_results', 'false', 'true'],
    ] as const) {
      const mutated = replaceInputValue(workflow, key, bad);
      expect(mutated, key).not.toBe(workflow);
      const line = lineNumber(mutated, new RegExp(`^[ \\t]*${key}[ \\t]*:`));
      expect(scorecardInputViolations(mutated), key).toEqual([
        scorecardViolation(
          'scorecard-input',
          line,
          `ossf/scorecard-action input ${key} must be ${expected}, got ${bad}`,
        ),
      ]);
    }

    const internalInput = addInputAfterPublishResults(workflow, [
      'internal_publish_base_url: https://example.test',
    ]);
    expect(internalInput).not.toBe(workflow);
    const internalLine = lineNumber(
      internalInput,
      /^[ \t]*internal_publish_base_url:/,
    );
    expect(scorecardInputViolations(internalInput)).toEqual([
      scorecardViolation(
        'scorecard-input',
        internalLine,
        'ossf/scorecard-action must not set testing input internal_publish_base_url',
      ),
    ]);

    const invalidFail = setScorecardInput(
      workflow,
      'fail_on_publish_error',
      'maybe',
    );
    expect(invalidFail).not.toBe(workflow);
    const failLine = lineNumber(
      invalidFail,
      /^[ \t]*fail_on_publish_error[ \t]*:/,
    );
    expect(scorecardInputViolations(invalidFail)).toEqual([
      scorecardViolation(
        'scorecard-input',
        failLine,
        'fail_on_publish_error must be true or false, got maybe',
      ),
    ]);
  });

  it('uploads results.sarif after the Scorecard step with sarif_file wiring', () => {
    const workflow = scorecardWorkflow();
    const job = scorecardJob(workflow);
    const scorecardStep = job.steps.find((step) =>
      step.uses?.startsWith('ossf/scorecard-action@'),
    );
    const uploadStep = job.steps.find((step) =>
      step.uses?.startsWith('github/codeql-action/upload-sarif@'),
    );
    expect(scorecardStep).toBeDefined();
    expect(uploadStep).toBeDefined();
    expect(scorecardStep?.inputs.results_file).toBe('results.sarif');
    expect(uploadStep?.inputs.sarif_file).toBe('results.sarif');
    expect(scorecardStep?.line ?? 0).toBeLessThan(uploadStep?.line ?? 0);
    expect(uploadWiringViolations(workflow)).toEqual([]);
  });

  it('rejects missing or mismatched upload-sarif wiring with file and line context', () => {
    const workflow = scorecardWorkflow();

    const noSarif = removeInputLine(workflow, 'sarif_file');
    expect(noSarif).not.toBe(workflow);
    const noSarifJob = parseJobs(noSarif)[0];
    const noSarifUpload = noSarifJob?.steps.find((step) =>
      step.uses?.startsWith('github/codeql-action/upload-sarif@'),
    );
    expect(uploadWiringViolations(noSarif)).toEqual([
      scorecardViolation(
        'scorecard-upload',
        noSarifUpload?.usesLine ?? noSarifUpload?.line ?? 1,
        'upload-sarif is missing input sarif_file: results.sarif',
      ),
    ]);

    const mismatched = replaceInputValue(workflow, 'sarif_file', 'other.sarif');
    expect(mismatched).not.toBe(workflow);
    const sarifLine = lineNumber(mismatched, /^[ \t]*sarif_file[ \t]*:/);
    expect(uploadWiringViolations(mismatched)).toEqual([
      scorecardViolation(
        'scorecard-upload',
        sarifLine,
        'upload-sarif sarif_file must be results.sarif, got other.sarif',
      ),
    ]);

    const noUpload = workflow.replace(
      /github\/codeql-action\/upload-sarif@[0-9a-f]{40} # v\d+\.\d+\.\d+/,
      `github/codeql-action/analyze@${'a'.repeat(40)} # v4.39.7`,
    );
    expect(noUpload).not.toBe(workflow);
    const noUploadJob = parseJobs(noUpload)[0];
    expect(uploadWiringViolations(noUpload)).toEqual([
      scorecardViolation(
        'scorecard-upload',
        noUploadJob?.startLine ?? 1,
        'expected one github/codeql-action/upload-sarif step, found 0',
      ),
    ]);
    const analyzeLine = lineNumber(
      noUpload,
      /uses:.*github\/codeql-action\/analyze/,
    );
    expect(actionContractViolations(noUpload)).toEqual([
      scorecardViolation(
        'scorecard-action',
        analyzeLine,
        'action github/codeql-action/analyze is not in the approved Scorecard allowlist',
      ),
    ]);
  });

  it('handles fail_on_publish_error without letting publish errors fail CI or losing SARIF', () => {
    const workflow = scorecardWorkflow();
    const cases: [string | null, string | null][] = [
      [null, null],
      ['false', null],
      ['false', '${{ always() }}'],
      ['true', '${{ always() }}'],
    ];
    for (const [failValue, uploadIf] of cases) {
      const mutated = setUploadIf(
        setScorecardInput(workflow, 'fail_on_publish_error', failValue),
        uploadIf,
      );
      expect(
        uploadWiringViolations(mutated),
        `${failValue} / ${uploadIf}`,
      ).toEqual([]);
    }
    for (const uploadIf of [null, '${{ success() }}']) {
      const mutated = setUploadIf(
        setScorecardInput(workflow, 'fail_on_publish_error', 'true'),
        uploadIf,
      );
      const job = parseJobs(mutated)[0];
      const upload = job?.steps.find((step) =>
        step.uses?.startsWith('github/codeql-action/upload-sarif@'),
      );
      expect(uploadWiringViolations(mutated), String(uploadIf)).toEqual([
        scorecardViolation(
          'scorecard-upload',
          upload?.usesLine ?? upload?.line ?? 1,
          'fail_on_publish_error: true needs if: always() on upload-sarif because results.sarif is written before publishing',
        ),
      ]);
    }
  });

  it('sets a positive timeout and concurrency', () => {
    const workflow = scorecardWorkflow();
    const job = scorecardJob(workflow);
    expect(job.block).toMatch(/^ {4}timeout-minutes:\s+[1-9]\d*\s*(?:#.*)?$/m);
    const concurrency = parseConcurrency(workflow);
    expect(concurrency).not.toBeNull();
    expect(concurrency?.group).not.toBe('');
    expect(
      scanWorkflow(scorecardFile, workflow)
        .filter((violation) =>
          ['timeout', 'concurrency'].includes(violation.rule),
        )
        .map((violation) => formatViolation(violation)),
    ).toEqual([]);
  });

  it('rejects missing timeout and concurrency with file and line context', () => {
    const workflow = scorecardWorkflow();
    const job = scorecardJob(workflow);

    const noTimeout = workflow.replace(/^ {4}timeout-minutes:[^\n]*\n/m, '');
    expect(noTimeout).not.toBe(workflow);
    expect(
      scanWorkflow(scorecardFile, noTimeout)
        .filter((violation) => violation.rule === 'timeout')
        .map((violation) => formatViolation(violation)),
    ).toEqual([
      `${scorecardFile}:${job.startLine}: [timeout] job ${job.id} is missing a positive timeout-minutes`,
    ]);

    const zeroTimeout = workflow.replace(
      /^([ \t]*)timeout-minutes:[^\n]*$/m,
      '$1timeout-minutes: 0',
    );
    expect(zeroTimeout).not.toBe(workflow);
    expect(
      scanWorkflow(scorecardFile, zeroTimeout)
        .filter((violation) => violation.rule === 'timeout')
        .map((violation) => formatViolation(violation)),
    ).toEqual([
      `${scorecardFile}:${job.startLine}: [timeout] job ${job.id} is missing a positive timeout-minutes`,
    ]);

    const noConcurrency = removeTopLevelConcurrency(workflow);
    expect(noConcurrency).not.toBe(workflow);
    expect(
      scanWorkflow(scorecardFile, noConcurrency)
        .filter((violation) => violation.rule === 'concurrency')
        .map((violation) => formatViolation(violation)),
    ).toEqual([
      `${scorecardFile}:1: [concurrency] missing top-level concurrency`,
    ]);
  });

  it('contains no secrets, NPM_TOKEN or pull_request_target', () => {
    const workflow = scorecardWorkflow();
    expect(workflow).not.toMatch(/\$\{\{[^}]*secrets/i);
    expect(workflow).not.toMatch(/\bNPM_TOKEN\b/);
    expect(
      scanWorkflow(scorecardFile, workflow)
        .filter((violation) =>
          ['secret-scope', 'pull-request-target'].includes(violation.rule),
        )
        .map((violation) => formatViolation(violation)),
    ).toEqual([]);

    for (const value of [
      '${{ secrets.OTHER }}',
      '${{ secrets.NPM_TOKEN }}',
      'NPM_TOKEN',
    ]) {
      const mutated = addInputAfterPublishResults(workflow, [
        `extra_token: ${value}`,
      ]);
      expect(mutated, value).not.toBe(workflow);
      const line = lineNumber(mutated, /^[ \t]*extra_token:/);
      expect(
        scanWorkflow(scorecardFile, mutated)
          .filter((violation) => violation.rule === 'secret-scope')
          .map((violation) => formatViolation(violation)),
        value,
      ).toEqual([
        `${scorecardFile}:${line}: [secret-scope] secret references are only allowed in the release publish job`,
      ]);
    }
  });
});

describe('release attestation workflow scope', () => {
  const releaseFile = '.github/workflows/release.yml';
  const attestSha = '1e69f48acb82d1966a394da916b4c1698aa569d6';
  const attestUse = `actions/attest@${attestSha} # v4.2.2`;
  const pinnedAttestSteps = [
    `      - uses: ${attestUse}`,
    '        with:',
    '          subject-path: tolkira-0.9.0.tgz',
    `      - uses: ${attestUse}`,
    '        with:',
    '          subject-path: tolkira-sbom.cdx.json',
  ];

  function workflowWithJob(
    workflowName: string,
    jobId: string,
    permissions: string[],
    steps: string[],
  ): string {
    return [
      `name: ${workflowName}`,
      '',
      'on:',
      '  push:',
      '',
      'permissions:',
      '  contents: read',
      '',
      'concurrency:',
      '  group: fixture-${{ github.ref }}',
      '  cancel-in-progress: false',
      '',
      'jobs:',
      `  ${jobId}:`,
      '    runs-on: ubuntu-latest',
      '    timeout-minutes: 10',
      '    permissions:',
      ...permissions.map((entry) => `      ${entry}`),
      '    steps:',
      ...steps,
    ].join('\n');
  }

  function releaseAttestFixture(
    permissions: string[] = [
      'contents: read',
      'id-token: write',
      'attestations: write',
    ],
    steps: string[] = pinnedAttestSteps,
  ): string {
    return workflowWithJob('Release', 'attest', permissions, steps);
  }

  function lineOf(workflow: string, pattern: RegExp, fromLine = 1): number {
    const lines = splitLines(workflow);
    for (let index = fromLine - 1; index < lines.length; index += 1) {
      if (pattern.test(lines[index] ?? '')) return index + 1;
    }
    throw new Error(`line not found for ${pattern}`);
  }

  function writeViolation(
    file: string,
    line: number,
    key: string,
    jobId: string,
  ): string {
    return `${file}:${line}: [permission-write] unexpected write permission ${key}: write in job ${jobId}`;
  }

  function permissionViolations(file: string, workflow: string): string[] {
    return scanWorkflow(file, workflow)
      .filter((violation) => violation.rule === 'permission-write')
      .map((violation) => formatViolation(violation));
  }

  it('accepts a release attest job with pinned actions/attest for id-token and attestations writes', () => {
    const workflow = releaseAttestFixture();

    expect(scanWorkflow(releaseFile, workflow)).toEqual([]);
    const job = parseJobs(workflow)[0];
    expect(job?.id).toBe('attest');
    if (!job) throw new Error('release attest fixture has no job');
    expect(isApprovedWrite(releaseFile, job, 'id-token')).toBe(true);
    expect(isApprovedWrite(releaseFile, job, 'attestations')).toBe(true);
    expect(isApprovedWrite(releaseFile, job, 'artifact-metadata')).toBe(false);
    expect(isApprovedWrite(releaseFile, job, 'contents')).toBe(false);
  });

  it('rejects attest and attestations writes outside the pinned release attest job', () => {
    const wrongFile = releaseAttestFixture();
    const ciFile = '.github/workflows/ci.yml';
    expect(permissionViolations(ciFile, wrongFile)).toEqual([
      writeViolation(
        ciFile,
        lineOf(wrongFile, /^\s+id-token: write$/),
        'id-token',
        'attest',
      ),
      writeViolation(
        ciFile,
        lineOf(wrongFile, /^\s+attestations: write$/),
        'attestations',
        'attest',
      ),
    ]);

    const wrongJob = workflowWithJob(
      'Release',
      'package',
      ['contents: read', 'id-token: write', 'attestations: write'],
      pinnedAttestSteps,
    );
    expect(permissionViolations(releaseFile, wrongJob)).toEqual([
      writeViolation(
        releaseFile,
        lineOf(wrongJob, /^\s+id-token: write$/),
        'id-token',
        'package',
      ),
      writeViolation(
        releaseFile,
        lineOf(wrongJob, /^\s+attestations: write$/),
        'attestations',
        'package',
      ),
    ]);

    const publishWithAttestations = workflowWithJob(
      'Release',
      'publish',
      ['contents: read', 'id-token: write', 'attestations: write'],
      ['      - run: echo publish'],
    );
    expect(permissionViolations(releaseFile, publishWithAttestations)).toEqual([
      writeViolation(
        releaseFile,
        lineOf(publishWithAttestations, /^\s+attestations: write$/),
        'attestations',
        'publish',
      ),
    ]);

    const scorecardFile = '.github/workflows/scorecard.yml';
    const scorecardWithAttestations = workflowWithJob(
      'Scorecard',
      'analysis',
      [
        'contents: read',
        'security-events: write',
        'id-token: write',
        'attestations: write',
      ],
      [`      - uses: ossf/scorecard-action@${'a'.repeat(40)} # v2.4.0`],
    );
    expect(
      permissionViolations(scorecardFile, scorecardWithAttestations),
    ).toEqual([
      writeViolation(
        scorecardFile,
        lineOf(scorecardWithAttestations, /^\s+attestations: write$/),
        'attestations',
        'analysis',
      ),
    ]);
  });

  it('rejects attestation writes without a pinned actions/attest step in the release attest job', () => {
    const basePermissions = [
      'contents: read',
      'id-token: write',
      'attestations: write',
    ];
    const expectedWrites = (workflow: string): string[] => [
      writeViolation(
        releaseFile,
        lineOf(workflow, /^\s+id-token: write$/),
        'id-token',
        'attest',
      ),
      writeViolation(
        releaseFile,
        lineOf(workflow, /^\s+attestations: write$/),
        'attestations',
        'attest',
      ),
    ];

    const noAction = releaseAttestFixture(basePermissions, [
      '      - run: echo attest',
    ]);
    expect(permissionViolations(releaseFile, noAction)).toEqual(
      expectedWrites(noAction),
    );

    const commentedAction = releaseAttestFixture(basePermissions, [
      `      # - uses: ${attestUse}`,
      '      - run: echo attest',
    ]);
    expect(permissionViolations(releaseFile, commentedAction)).toEqual(
      expectedWrites(commentedAction),
    );

    const hiddenAction = releaseAttestFixture(basePermissions, [
      '      - run: |',
      `          uses: ${attestUse}`,
    ]);
    expect(permissionViolations(releaseFile, hiddenAction)).toEqual(
      expectedWrites(hiddenAction),
    );
    expect(
      scanWorkflow(releaseFile, hiddenAction).some(
        (violation) => violation.rule === 'unparsed',
      ),
    ).toBe(true);

    const unpinnedAction = releaseAttestFixture(basePermissions, [
      '      - uses: actions/attest@v4.2.2',
    ]);
    expect(
      scanWorkflow(releaseFile, unpinnedAction).map((v) => v.rule),
    ).toEqual(['action-pin', 'permission-write', 'permission-write']);
    expect(permissionViolations(releaseFile, unpinnedAction)).toEqual(
      expectedWrites(unpinnedAction),
    );

    const legacyAction = releaseAttestFixture(basePermissions, [
      `      - uses: actions/attest-build-provenance@${'b'.repeat(40)} # v2.2.1`,
    ]);
    expect(scanWorkflow(releaseFile, legacyAction).map((v) => v.rule)).toEqual([
      'permission-write',
      'permission-write',
    ]);
    expect(permissionViolations(releaseFile, legacyAction)).toEqual(
      expectedWrites(legacyAction),
    );
  });

  it('rejects artifact-metadata write even in the pinned release attest job', () => {
    const attestWithMetadata = releaseAttestFixture([
      'contents: read',
      'id-token: write',
      'attestations: write',
      'artifact-metadata: write',
    ]);
    expect(permissionViolations(releaseFile, attestWithMetadata)).toEqual([
      writeViolation(
        releaseFile,
        lineOf(attestWithMetadata, /^\s+artifact-metadata: write$/),
        'artifact-metadata',
        'attest',
      ),
    ]);
    const attestJob = parseJobs(attestWithMetadata)[0];
    if (!attestJob) throw new Error('release attest fixture has no job');
    expect(isApprovedWrite(releaseFile, attestJob, 'artifact-metadata')).toBe(
      false,
    );

    const publishWithMetadata = workflowWithJob(
      'Release',
      'publish',
      ['contents: read', 'id-token: write', 'artifact-metadata: write'],
      ['      - run: echo publish'],
    );
    expect(permissionViolations(releaseFile, publishWithMetadata)).toEqual([
      writeViolation(
        releaseFile,
        lineOf(publishWithMetadata, /^\s+artifact-metadata: write$/),
        'artifact-metadata',
        'publish',
      ),
    ]);
  });

  it('rejects extra write permissions in the pinned release attest job', () => {
    const cases: Array<[string, string, string[]]> = [
      [
        'contents',
        'contents: write',
        ['contents: write', 'id-token: write', 'attestations: write'],
      ],
      [
        'actions',
        'actions: write',
        [
          'contents: read',
          'id-token: write',
          'attestations: write',
          'actions: write',
        ],
      ],
      [
        'packages',
        'packages: write',
        [
          'contents: read',
          'id-token: write',
          'attestations: write',
          'packages: write',
        ],
      ],
      [
        'security-events',
        'security-events: write',
        [
          'contents: read',
          'id-token: write',
          'attestations: write',
          'security-events: write',
        ],
      ],
    ];
    for (const [key, entry, permissions] of cases) {
      const workflow = releaseAttestFixture(permissions);
      const line = lineOf(workflow, new RegExp(`^\\s+${key}: write$`));
      expect(permissionViolations(releaseFile, workflow), entry).toEqual([
        writeViolation(releaseFile, line, key, 'attest'),
      ]);
      const job = parseJobs(workflow)[0];
      if (!job) throw new Error('release attest fixture has no job');
      expect(isApprovedWrite(releaseFile, job, key), entry).toBe(false);
    }
  });

  it('keeps release publish, CodeQL and Scorecard approvals accepted', () => {
    const publishWorkflow = workflowWithJob(
      'Release',
      'publish',
      ['contents: read', 'id-token: write'],
      ['      - run: echo "${{ secrets.NPM_TOKEN }}"'],
    );
    expect(scanWorkflow(releaseFile, publishWorkflow)).toEqual([]);
    const publishJob = parseJobs(publishWorkflow)[0];
    if (!publishJob) throw new Error('release publish fixture has no job');
    expect(isApprovedWrite(releaseFile, publishJob, 'id-token')).toBe(true);
    expect(isApprovedWrite(releaseFile, publishJob, 'attestations')).toBe(
      false,
    );
    expect(isApprovedWrite(releaseFile, publishJob, 'artifact-metadata')).toBe(
      false,
    );

    const codeqlFile = '.github/workflows/codeql.yml';
    const codeqlWorkflow = workflowWithJob(
      'CodeQL',
      'analyze',
      ['contents: read', 'security-events: write', 'actions: read'],
      [
        `      - uses: github/codeql-action/analyze@${'c'.repeat(40)} # v4.39.7`,
      ],
    );
    expect(scanWorkflow(codeqlFile, codeqlWorkflow)).toEqual([]);
    const codeqlJob = parseJobs(codeqlWorkflow)[0];
    if (!codeqlJob) throw new Error('codeql fixture has no job');
    expect(isApprovedWrite(codeqlFile, codeqlJob, 'security-events')).toBe(
      true,
    );
    expect(isApprovedWrite(codeqlFile, codeqlJob, 'id-token')).toBe(false);
    expect(isApprovedWrite(codeqlFile, codeqlJob, 'attestations')).toBe(false);

    const scorecardFile = '.github/workflows/scorecard.yml';
    const scorecardWorkflow = workflowWithJob(
      'Scorecard',
      'analysis',
      ['contents: read', 'security-events: write', 'id-token: write'],
      [`      - uses: ossf/scorecard-action@${'a'.repeat(40)} # v2.4.0`],
    );
    expect(scanWorkflow(scorecardFile, scorecardWorkflow)).toEqual([]);
    const scorecardJob = parseJobs(scorecardWorkflow)[0];
    if (!scorecardJob) throw new Error('scorecard fixture has no job');
    expect(isApprovedWrite(scorecardFile, scorecardJob, 'id-token')).toBe(true);
    expect(
      isApprovedWrite(scorecardFile, scorecardJob, 'security-events'),
    ).toBe(true);
    expect(isApprovedWrite(scorecardFile, scorecardJob, 'attestations')).toBe(
      false,
    );
  });

  it('assigns attestations write only to the repository release attest job', () => {
    const attestationScopes: string[] = [];
    const artifactMetadataScopes: string[] = [];
    const idTokenScopes: string[] = [];
    for (const source of workflowSources()) {
      for (const entry of parseJobs(source.text)) {
        const map = permissionMap(jobPermissionBlock(source.text, entry));
        if (map.attestations === 'write') {
          attestationScopes.push(`${source.name}#${entry.id}`);
        }
        if (map['artifact-metadata'] === 'write') {
          artifactMetadataScopes.push(`${source.name}#${entry.id}`);
        }
        if (map['id-token'] === 'write') {
          idTokenScopes.push(`${source.name}#${entry.id}`);
        }
      }
    }
    expect(attestationScopes).toEqual(['release.yml#attest']);
    expect(artifactMetadataScopes).toEqual([]);
    expect(idTokenScopes.sort()).toEqual(
      [
        'release.yml#attest',
        'release.yml#publish',
        'scorecard.yml#analysis',
      ].sort(),
    );

    const releaseWorkflow = requireWorkflow('release.yml');
    const attestJob = parseJobs(releaseWorkflow).find(
      (entry) => entry.id === 'attest',
    );
    expect(attestJob, 'release.yml attest job').toBeDefined();
    if (!attestJob) throw new Error('release.yml attest job missing');
    expect(
      permissionMap(jobPermissionBlock(releaseWorkflow, attestJob)),
    ).toEqual({
      contents: 'read',
      'id-token': 'write',
      attestations: 'write',
    });
    expect(
      attestJob.steps.filter((step) =>
        step.uses?.startsWith(`actions/attest@${attestSha}`),
      ),
    ).toHaveLength(2);
  });
});
