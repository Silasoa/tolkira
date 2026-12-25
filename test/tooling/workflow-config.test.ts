import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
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
