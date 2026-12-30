import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const workflowFile = fileURLToPath(
  new URL('../../.github/workflows/release.yml', import.meta.url),
);

function jobsOf(text: string): Map<string, string> {
  const lines = text.split(/\r?\n/);
  const jobsAt = lines.findIndex((line) => line === 'jobs:');
  const body = jobsAt === -1 ? [] : lines.slice(jobsAt + 1);
  const jobs = new Map<string, string>();
  let current: string | undefined;
  for (const line of body) {
    const header = /^  ([a-z][a-z0-9-]*):\s*$/.exec(line);
    if (header) {
      current = header[1]!;
      jobs.set(current, '');
      continue;
    }
    if (current) jobs.set(current, `${jobs.get(current) ?? ''}${line}\n`);
  }
  return jobs;
}

async function workflowJobs(): Promise<Map<string, string>> {
  return jobsOf(await readFile(workflowFile, 'utf8'));
}

function job(jobs: Map<string, string>, name: string): string {
  const text = jobs.get(name);
  if (text === undefined)
    throw new Error(`release workflow has no ${name} job`);
  return text;
}

// Collects every command actually run by the job. Comments and inactive keys
// never count, so a commented-out gate cannot satisfy the contract.
function runCommands(jobText: string): string[] {
  const lines = jobText.split(/\r?\n/);
  const commands: string[] = [];
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index] ?? '';
    if (line.trim().startsWith('#')) continue;
    const match = /^\s*(?:-\s*)?run:\s*(.*)$/.exec(line);
    if (!match) continue;
    const value = match[1]?.trim() ?? '';
    if (value === '|' || value === '|-' || value === '>' || value === '>-') {
      const baseIndent = line.length - line.trimStart().length;
      const block: string[] = [];
      let cursor = index + 1;
      while (cursor < lines.length) {
        const next = lines[cursor] ?? '';
        const indent = next.length - next.trimStart().length;
        if (next.trim() !== '' && indent <= baseIndent) break;
        if (!next.trim().startsWith('#')) block.push(next.trim());
        cursor += 1;
      }
      index = cursor - 1;
      commands.push(block.filter(Boolean).join('\n'));
    } else if (value) {
      commands.push(value);
    }
  }
  return commands;
}

function activeCommands(jobText: string): string {
  return runCommands(jobText).join('\n');
}

function expectStep(jobText: string, command: string): void {
  expect(runCommands(jobText)).toContain(command);
}

// Both release gates must install all three engines and run the unfiltered
// browser suite with no extra browser command, --project or path filter.
function expectUnfilteredBrowserGate(jobText: string): void {
  const runs = runCommands(jobText);
  expect(runs.filter((run) => /playwright|test:e2e/.test(run))).toEqual([
    'npx playwright install --with-deps chromium firefox webkit',
    'npm run test:e2e',
  ]);
}

function usesLines(jobText: string): string[] {
  return jobText.split(/\r?\n/).flatMap((line) => {
    if (line.trim().startsWith('#')) return [];
    const match = /^\s*(?:-\s*)?uses:\s+(.+)$/.exec(line);
    return match?.[1] ? [match[1].trim()] : [];
  });
}

function needsOf(jobText: string): string[] {
  const line = jobText
    .split(/\r?\n/)
    .find((entry) => /^ {4}needs:/.test(entry));
  if (line === undefined) return [];
  return line
    .replace(/^ {4}needs:\s*/, '')
    .replaceAll(/[[\]]/g, '')
    .split(',')
    .map((name) => name.trim())
    .filter(Boolean);
}

function permissionsOf(jobText: string): string[] {
  const lines = jobText.split(/\r?\n/);
  const start = lines.findIndex((line) => /^ {4}permissions:\s*$/.test(line));
  if (start === -1) return [];
  const entries: string[] = [];
  for (const line of lines.slice(start + 1)) {
    const entry = /^ {6}([a-z-]+):\s*(\S+)\s*$/.exec(line);
    if (!entry) break;
    entries.push(`${entry[1]}: ${entry[2]}`);
  }
  return entries;
}

function topPermissionsOf(workflow: string): string[] {
  const beforeJobs = workflow.slice(0, workflow.search(/^jobs:/m));
  const lines = beforeJobs.split(/\r?\n/);
  const start = lines.findIndex((line) => line === 'permissions:');
  if (start === -1) return [];
  const entries: string[] = [];
  for (const line of lines.slice(start + 1)) {
    const entry = /^ {2}([a-z-]+):\s*(\S+)\s*$/.exec(line);
    if (!entry) break;
    entries.push(`${entry[1]}: ${entry[2]}`);
  }
  return entries;
}

function withKeysOf(block: string): string[] {
  const lines = block.split(/\r?\n/);
  const start = lines.findIndex((line) => /^\s*with:\s*$/.test(line));
  if (start === -1) return [];
  const indent =
    (lines[start] ?? '').length - (lines[start] ?? '').trimStart().length;
  const keys: string[] = [];
  for (const line of lines.slice(start + 1)) {
    if (!line.trim()) continue;
    const lineIndent = line.length - line.trimStart().length;
    if (lineIndent <= indent) break;
    const key = /^\s*([a-z][a-z0-9-]*):/.exec(line);
    if (key?.[1]) keys.push(key[1]);
  }
  return keys;
}

function concurrencyOf(workflow: string): string[] {
  const lines = workflow.split(/\r?\n/);
  const start = lines.findIndex((line) => line === 'concurrency:');
  if (start === -1) return [];
  const entries: string[] = [];
  for (const line of lines.slice(start + 1)) {
    if (!/^ {2}\S/.test(line)) break;
    entries.push(line.trim());
  }
  return entries;
}

// Slice a full step: from its `- ` line to the next one, so a key above the
// `uses:` line (such as an `if:` guard) is part of the block.
function stepBlocks(jobText: string, marker: string): string[] {
  const lines = jobText.split(/\r?\n/);
  return lines.flatMap((line, index) => {
    if (!/^\s*(?:-\s*)?uses:/.test(line) || !line.includes(marker)) return [];
    let start = index;
    while (start > 0 && !/^\s*-\s/.test(lines[start] ?? '')) start -= 1;
    let end = lines.length;
    for (let cursor = index + 1; cursor < lines.length; cursor += 1) {
      if (/^\s*-\s/.test(lines[cursor] ?? '')) {
        end = cursor;
        break;
      }
    }
    return [lines.slice(start, end).join('\n')];
  });
}

function withValueOf(block: string, key: string): string | undefined {
  const lines = block.split(/\r?\n/);
  const start = lines.findIndex((line) => /^\s*with:\s*$/.test(line));
  if (start === -1) return undefined;
  const indent =
    (lines[start] ?? '').length - (lines[start] ?? '').trimStart().length;
  const pattern = new RegExp(`^\\s*${key}:\\s*(.*?)\\s*$`);
  for (const line of lines.slice(start + 1)) {
    if (!line.trim()) continue;
    const lineIndent = line.length - line.trimStart().length;
    if (lineIndent <= indent) break;
    const match = pattern.exec(line);
    if (match?.[1]) {
      const value = match[1];
      if (
        (value.startsWith("'") && value.endsWith("'")) ||
        (value.startsWith('"') && value.endsWith('"'))
      ) {
        return value.slice(1, -1);
      }
      return value;
    }
  }
  return undefined;
}

function stepIdOf(block: string): string | undefined {
  return /^\s*id:\s*(\S+)\s*$/m.exec(block)?.[1];
}

function escapeRegExp(text: string): string {
  return text.replaceAll(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function hasBundleCopy(
  jobText: string,
  id: string,
  destination: RegExp,
): boolean {
  const expression = new RegExp(
    `steps\\.${escapeRegExp(id)}\\.outputs\\.bundle-path`,
  );
  const commands = runCommands(jobText).filter(
    (command) => /\bcp\b/.test(command) && destination.test(command),
  );
  const envPattern = new RegExp(
    `^[ \\t]*([A-Za-z_][A-Za-z0-9_]*):[ \\t]*\\$\\{\\{[ \\t]*steps\\.${escapeRegExp(id)}\\.outputs\\.bundle-path[ \\t]*\\}\\}`,
    'm',
  );
  const variable = envPattern.exec(jobText)?.[1];
  return commands.some(
    (command) =>
      expression.test(command) ||
      (variable !== undefined &&
        new RegExp(`\\$(?:\\{${variable}\\}|${variable}\\b)`).test(command)),
  );
}

describe('release workflow gate', () => {
  it('reads only active run lines', () => {
    const sample = [
      '    steps:',
      '      # - run: npm run hygiene',
      '      - run: npm run check',
      '      - name: Commented gate',
      '        run: |',
      '          git fetch origin main',
      '          # git merge-base --is-ancestor HEAD FETCH_HEAD',
      '          git merge-base --is-ancestor HEAD FETCH_HEAD',
    ].join('\n');

    expect(runCommands(sample)).toEqual([
      'npm run check',
      'git fetch origin main\ngit merge-base --is-ancestor HEAD FETCH_HEAD',
    ]);
  });

  it('runs the Linux gate with hygiene, check and the browser suite', async () => {
    const linux = job(await workflowJobs(), 'gate-linux');

    expectStep(linux, 'npm run hygiene');
    expectStep(linux, 'npm run check');
    expectStep(
      linux,
      'npx playwright install --with-deps chromium firefox webkit',
    );
    expectStep(linux, 'npm run test:e2e');
    expectUnfilteredBrowserGate(linux);
    expect(linux).not.toContain('continue-on-error');
    expect(activeCommands(linux)).not.toContain('|| true');
  });

  it('runs the macOS browser gate', async () => {
    const macos = job(await workflowJobs(), 'gate-macos');

    // The runner OS is this gate's contract: WebKit on the macOS host.
    expect(macos).toContain('runs-on: macos-latest');
    expectStep(macos, 'npm run test:e2e');
    expectUnfilteredBrowserGate(macos);
    expect(macos).not.toContain('continue-on-error');
    expect(activeCommands(macos)).not.toContain('|| true');
  });
});

describe('release job graph', () => {
  it('builds and checks in a package job after both gate jobs', async () => {
    const jobs = await workflowJobs();
    const packageJob = job(jobs, 'package');
    const workflow = await readFile(workflowFile, 'utf8');

    expect(needsOf(packageJob).sort()).toEqual(['gate-linux', 'gate-macos']);
    expect(packageJob).not.toContain('id-token');
    expect(packageJob).not.toContain('NPM_TOKEN');
    expect(packageJob).not.toContain('NODE_AUTH_TOKEN');
    expect(activeCommands(packageJob)).not.toMatch(/npm stage publish/);
    expect(packageJob).not.toContain('continue-on-error');
    expect(activeCommands(packageJob)).not.toContain('|| true');
    expect([...jobs.keys()].sort()).toEqual([
      'attest',
      'gate-linux',
      'gate-macos',
      'package',
      'publish',
    ]);
    expect(usesLines(packageJob)).toEqual([
      'actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1',
      'actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce # v7.2.0',
      'actions/upload-artifact@cf430e030ddbb5b0abf93d22962f4752f3646cd9 # v7.0.2',
      'actions/upload-artifact@cf430e030ddbb5b0abf93d22962f4752f3646cd9 # v7.0.2',
    ]);
    expect(
      [
        ...new Set(
          usesLines(workflow).map((line) => line.split('@')[0] ?? line),
        ),
      ].sort(),
    ).toEqual([
      'actions/attest',
      'actions/checkout',
      'actions/download-artifact',
      'actions/setup-node',
      'actions/upload-artifact',
    ]);
    expect(
      [...workflow.matchAll(/secrets\.([A-Za-z0-9_]+)/g)].map(
        (match) => match[1],
      ),
    ).toEqual(['NPM_TOKEN']);
  });

  it('runs the tag guards before any install in the package job', async () => {
    const packageJob = job(await workflowJobs(), 'package');
    const commands = runCommands(packageJob);
    const guard = commands.indexOf(
      `test "v$(node -p "require('./package.json').version")" = "$GITHUB_REF_NAME"`,
    );
    const tagOnMain = commands.indexOf(
      [
        'git fetch --no-tags origin +refs/heads/main:refs/remotes/origin/main',
        'git merge-base --is-ancestor HEAD refs/remotes/origin/main',
      ].join('\n'),
    );
    const ci = commands.indexOf('npm ci');

    expect(guard, 'tag/version guard').toBeGreaterThanOrEqual(0);
    expect(tagOnMain, 'tag-on-main guard').toBeGreaterThanOrEqual(0);
    expect(tagOnMain, 'tag-on-main guard').toBeGreaterThan(guard);
    expect(ci, 'npm ci step').toBeGreaterThan(tagOnMain);
    // A shallow clone cannot prove the ancestor relation; the fetch is full.
    expect(packageJob).toContain('fetch-depth: 0');
    expect(activeCommands(packageJob)).not.toContain('--depth');
  });

  it('gives the package job and the workflow only contents read', async () => {
    const workflow = await readFile(workflowFile, 'utf8');
    const packageJob = job(await workflowJobs(), 'package');

    expect(permissionsOf(packageJob)).toEqual(['contents: read']);
    expect(topPermissionsOf(workflow)).toEqual(['contents: read']);
    expect(workflow.slice(0, workflow.search(/^jobs:/m))).not.toContain(
      'id-token',
    );
  });

  it('uploads both artifacts after signatures, check, smoke, container smoke and SBOM', async () => {
    const packageJob = job(await workflowJobs(), 'package');
    const anchor = (needle: string): number => {
      const index = packageJob.indexOf(needle);
      expect(index, needle).toBeGreaterThanOrEqual(0);
      return index;
    };
    const signatures = anchor('npm audit signatures');
    const check = anchor('TOLKIRA_PACK_DIR=/tmp/pack npm run package:check');
    const smoke = anchor(
      'test/fixtures/legacy/minimal.json --out /tmp/report.html',
    );
    const containerSmokeCommand =
      'node scripts/container-smoke.mjs --tarball "/tmp/pack/tolkira-$TOLKIRA_VERSION.tgz"';
    const containerSmoke = anchor(containerSmokeCommand);
    expect(packageJob.split(containerSmokeCommand)).toHaveLength(2);
    const sbom = anchor('npm sbom --sbom-format cyclonedx');
    const lastGate = Math.max(signatures, check, smoke, containerSmoke, sbom);

    for (const marker of ['name: tolkira-release', 'name: tolkira-sbom']) {
      expect(anchor(marker), marker).toBeGreaterThan(lastGate);
    }
  });

  it('triggers on tags only, packs once and never runs npm pack', async () => {
    const workflow = await readFile(workflowFile, 'utf8');
    const lines = workflow.split(/\r?\n/);
    const commands = [...(await workflowJobs()).values()].flatMap((text) =>
      runCommands(text),
    );

    const permissions = lines.indexOf('permissions:');
    const on = lines.indexOf('on:');
    expect(on, 'on block').toBeGreaterThanOrEqual(0);
    expect(permissions, 'top-level permissions').toBeGreaterThan(on);
    const trigger = lines.slice(on + 1, permissions);
    while (trigger.at(-1) === '') trigger.pop();
    expect(trigger).toEqual(['  push:', '    tags:', "      - 'v*'"]);
    expect(workflow).not.toMatch(/^\s*schedule:/m);
    expect(workflow).not.toMatch(/^\s+branches:/m);
    expect(
      commands.filter((command) => command.includes('npm run package:check')),
    ).toHaveLength(1);
    expect(commands.filter((command) => /\bnpm pack\b/.test(command))).toEqual(
      [],
    );
  });

  it('checks, smokes, records the digest and runs container smoke in order', async () => {
    const commands = runCommands(job(await workflowJobs(), 'package'));
    const at = (label: string, match: (command: string) => boolean): number => {
      const index = commands.findIndex((command) => match(command));
      expect(index, label).toBeGreaterThanOrEqual(0);
      return index;
    };
    const ci = at('npm ci step', (command) => command === 'npm ci');
    const pin = at(
      'npm pin',
      (command) => command === 'npm install -g npm@12.2.3',
    );
    const signatures = at(
      'signature check',
      (command) => command === 'npm audit signatures',
    );
    const check = at(
      'package check',
      (command) =>
        command === 'TOLKIRA_PACK_DIR=/tmp/pack npm run package:check',
    );
    const digest = at('digest', (command) =>
      command.startsWith(
        'cd /tmp/pack\nsha256sum "tolkira-$TOLKIRA_VERSION.tgz"',
      ),
    );
    const install = at(
      'tarball install',
      (command) =>
        command ===
        'npm install -g --prefix /tmp/global "/tmp/pack/tolkira-$TOLKIRA_VERSION.tgz"',
    );
    const smoke = at('smoke report', (command) =>
      /^node "\$TOLKIRA_ROOT\/tolkira\/dist\/cli\.js" test\/fixtures\/legacy\/minimal\.json --out \S+ --title "Package smoke test"$/.test(
        command,
      ),
    );
    const sbom = at(
      'sbom',
      (command) =>
        command ===
        'npm sbom --sbom-format cyclonedx --omit=dev --package-lock-only > /tmp/pack/tolkira-sbom.cdx.json',
    );
    const containerSmoke = at(
      'container smoke',
      (command) =>
        command ===
        'node scripts/container-smoke.mjs --tarball "/tmp/pack/tolkira-$TOLKIRA_VERSION.tgz"',
    );

    expect(pin).toBeGreaterThan(ci);
    expect(signatures).toBeGreaterThan(pin);
    expect(check).toBeGreaterThan(signatures);
    expect(digest).toBeGreaterThan(check);
    expect(install).toBeGreaterThan(digest);
    expect(smoke).toBeGreaterThan(install);
    expect(sbom).toBeGreaterThan(smoke);
    expect(containerSmoke).toBeGreaterThan(digest);
    expect(containerSmoke).toBeLessThan(sbom);

    // The digest stays valid after the artifact round trip: bare file name.
    expect(commands).toContain(
      [
        'cd /tmp/pack',
        'sha256sum "tolkira-$TOLKIRA_VERSION.tgz" > "tolkira-$TOLKIRA_VERSION.sha256"',
        `echo "value=$(cut -d' ' -f1 "tolkira-$TOLKIRA_VERSION.sha256")" >> "$GITHUB_OUTPUT"`,
      ].join('\n'),
    );
  });

  it('declares version and digest outputs for the publish job', async () => {
    const packageJob = job(await workflowJobs(), 'package');

    expect(packageJob).toMatch(/^ {4}outputs:\s*$/m);
    expect(packageJob).toContain('version: ${{ steps.version.outputs.value }}');
    expect(packageJob).toContain('sha256: ${{ steps.digest.outputs.value }}');
    expect(packageJob).toContain('id: version');
    expect(packageJob).toContain('id: digest');
  });

  it('uploads the checked tarball and digest as tolkira-release', async () => {
    const packageJob = job(await workflowJobs(), 'package');
    const uploads = stepBlocks(packageJob, 'actions/upload-artifact');

    const releaseArtifact = uploads.find((block) =>
      block.includes('name: tolkira-release'),
    );
    expect(releaseArtifact, 'tolkira-release upload').toBeDefined();
    expect(releaseArtifact).toContain(
      'tolkira-${{ steps.version.outputs.value }}.tgz',
    );
    expect(releaseArtifact).toContain(
      'tolkira-${{ steps.version.outputs.value }}.sha256',
    );
    expect(releaseArtifact).toContain('if-no-files-found: error');
    expect(releaseArtifact).toContain('retention-days: 14');

    const sbom = uploads.find((block) => block.includes('name: tolkira-sbom'));
    expect(sbom, 'tolkira-sbom upload').toBeDefined();
    expect(sbom).toContain('path: /tmp/pack/tolkira-sbom.cdx.json');
    expect(sbom).toContain('if-no-files-found: error');
    expect(sbom).toContain('retention-days: 14');

    // `if-no-files-found` is not a condition; a disabled upload must fail.
    for (const block of [releaseArtifact, sbom]) {
      expect(block, 'upload if').not.toMatch(/^\s*(?:-\s*)?if:/m);
    }
  });
});

describe('release publish job', () => {
  it('starts only after the package and attest jobs', async () => {
    const publish = job(await workflowJobs(), 'publish');

    expect(needsOf(publish)).toEqual(['package', 'attest']);
    expect(publish).not.toContain('continue-on-error');
    expect(activeCommands(publish)).not.toContain('|| true');
  });

  it('runs in the release environment with token-only permissions', async () => {
    const publish = job(await workflowJobs(), 'publish');

    expect(publish).toMatch(
      /(?:environment:\s*release\b|environment:\s*\n\s+name:\s*release\b)/,
    );
    expect(permissionsOf(publish).sort()).toEqual([
      'contents: read',
      'id-token: write',
    ]);
    expect(publish).toContain(
      'TOLKIRA_VERSION: ${{ needs.package.outputs.version }}',
    );
    expect(publish).toContain(
      'TOLKIRA_SHA256: ${{ needs.package.outputs.sha256 }}',
    );
  });

  it('downloads the release artifact into the pack directory', async () => {
    const publish = job(await workflowJobs(), 'publish');
    const downloads = stepBlocks(publish, 'actions/download-artifact');

    expect(downloads).toHaveLength(1);
    expect(downloads[0]).toContain('name: tolkira-release');
    expect(downloads[0]).toContain('path: /tmp/pack');
    // Same-run artifact only: any other input would fetch another run.
    expect(withKeysOf(downloads[0] ?? '')).toEqual(['name', 'path']);
    expect(downloads[0]).not.toMatch(
      /\b(run-id|github-token|repository|workflow)\s*:/,
    );

    const stages = runCommands(publish).filter((command) =>
      /^npm stage publish\b/.test(command),
    );
    expect(stages).toHaveLength(1);
  });

  it('allows only setup-node and the pinned download action', async () => {
    const publish = job(await workflowJobs(), 'publish');
    const uses = usesLines(publish);

    expect(uses.map((line) => line.split('@')[0])).toEqual([
      'actions/setup-node',
      'actions/download-artifact',
    ]);
    expect(uses[0]).toMatch(/^actions\/setup-node@[0-9a-f]{40}\b/);
    expect(uses[1]).toBe(
      'actions/download-artifact@9000827ccba6bdab643e8b6fd33ac0654aef8333 # v8.0.2',
    );
  });

  it('stages the downloaded tarball with the exact command list', async () => {
    const publish = job(await workflowJobs(), 'publish');

    expect(runCommands(publish)).toEqual([
      'test "v$TOLKIRA_VERSION" = "$GITHUB_REF_NAME"',
      'npm install -g npm@12.2.3',
      'cd /tmp/pack\necho "$TOLKIRA_SHA256  tolkira-$TOLKIRA_VERSION.tgz" | sha256sum -c -',
      'npm stage publish "/tmp/pack/tolkira-$TOLKIRA_VERSION.tgz" --provenance --access public',
    ]);
  });

  it('has no build, check or SBOM step in the token job', async () => {
    const publish = job(await workflowJobs(), 'publish');
    const commands = activeCommands(publish);
    const forbidden: Array<[string, RegExp]> = [
      ['checkout', /actions\/checkout/],
      ['npm ci', /\bnpm ci\b/],
      ['build', /npm run build/],
      ['package check', /package:check/],
      ['tarball install', /npm install -g --prefix/],
      ['signature check', /npm audit signatures/],
      ['sbom', /npm sbom/],
      ['upload artifact', /actions\/upload-artifact/],
      ['pack', /\bnpm pack\b/],
    ];

    for (const [label, pattern] of forbidden) {
      expect(commands, label).not.toMatch(pattern);
    }
    expect(publish).not.toContain('actions/checkout');
    expect(publish).not.toContain('actions/upload-artifact');
  });
});

describe('release attest job', () => {
  const attestationPin =
    'actions/attest@1e69f48acb82d1966a394da916b4c1698aa569d6 # v4.2.2';
  const downloadPin =
    'actions/download-artifact@9000827ccba6bdab643e8b6fd33ac0654aef8333 # v8.0.2';
  const versioned = String.raw`(?:\$\{\{[^}]*\}\}|\$\{?[A-Za-z_][A-Za-z0-9_]*\}?)`;
  const versionedExpression = String.raw`\$\{\{[^}]*\}\}`;
  const tarballSubject = new RegExp(`tolkira-${versionedExpression}\\.tgz$`);
  const tarballInCommand = new RegExp(`tolkira-${versioned}\\.tgz(?![.\\w])`);
  const tarballBundle = new RegExp(
    `tolkira-${versioned}\\.tgz\\.sigstore\\.json`,
  );
  const tarballBundleExpression = new RegExp(
    `tolkira-${versionedExpression}\\.tgz\\.sigstore\\.json`,
  );
  const sbomSubject = /tolkira-sbom\.cdx\.json$/;
  const sbomBundle = 'tolkira-sbom.cdx.json.sigstore.json';

  it('is a separate non-build job that waits on package', async () => {
    const attest = job(await workflowJobs(), 'attest');

    expect(needsOf(attest).sort()).toEqual(['package']);
    expect(attest).toMatch(/^ {4}runs-on:\s+ubuntu-latest\s*$/m);
    expect(attest).toMatch(/^ {4}timeout-minutes:\s*[1-9]\d*\s*$/m);
    expect(attest).not.toContain('continue-on-error');
    expect(activeCommands(attest)).not.toContain('|| true');
  });

  it('grants only contents read, id-token write and attestations write', async () => {
    const workflow = await readFile(workflowFile, 'utf8');
    const attest = job(await workflowJobs(), 'attest');

    expect(permissionsOf(attest).sort()).toEqual([
      'attestations: write',
      'contents: read',
      'id-token: write',
    ]);
    expect(attest).not.toContain('artifact-metadata');
    expect(workflow).not.toContain('artifact-metadata');
    expect(topPermissionsOf(workflow)).toEqual(['contents: read']);
    expect(workflow.match(/attestations:\s*write/g) ?? []).toHaveLength(1);
    for (const [name, block] of await workflowJobs()) {
      if (name === 'attest' || name === 'publish') continue;
      expect(block, name).not.toMatch(/\bid-token\b/);
      expect(block, name).not.toMatch(/\battestations\b/);
      expect(block, name).not.toMatch(/\bartifact-metadata\b/);
    }
  });

  it('downloads same-run release and SBOM artifacts and verifies the tarball digest', async () => {
    const attest = job(await workflowJobs(), 'attest');
    const downloads = stepBlocks(attest, 'actions/download-artifact');

    expect(downloads).toHaveLength(2);
    const downloadNames = downloads
      .map((block) => withValueOf(block, 'name') ?? '')
      .sort((left, right) => left.localeCompare(right));
    expect(downloadNames).toEqual(['tolkira-release', 'tolkira-sbom']);
    for (const block of downloads) {
      expect(usesLines(block)).toEqual([downloadPin]);
      const keys = withKeysOf(block);
      expect(keys).toContain('name');
      for (const key of keys) {
        expect(['name', 'path']).toContain(key);
      }
      expect(block).not.toMatch(
        /\b(run-id|github-token|repository|workflow)\s*:/,
      );
    }

    expect(attest).toContain('needs.package.outputs.sha256');
    expect(attest).toContain('needs.package.outputs.version');
    const digestCommands = runCommands(attest).filter((command) =>
      command.includes('sha256sum -c -'),
    );
    expect(digestCommands).toHaveLength(1);
    expect(digestCommands[0]).toMatch(tarballInCommand);
    const lastDownload = attest.lastIndexOf('actions/download-artifact');
    const digest = attest.indexOf('sha256sum -c -');
    expect(lastDownload).toBeGreaterThanOrEqual(0);
    expect(digest).toBeGreaterThan(lastDownload);
  });

  it('attests the tarball and CycloneDX SBOM with two pinned actions/attest steps', async () => {
    const attest = job(await workflowJobs(), 'attest');
    const steps = stepBlocks(attest, 'actions/attest@');

    expect(steps).toHaveLength(2);
    for (const block of steps) {
      expect(usesLines(block)).toEqual([attestationPin]);
      expect(withKeysOf(block)).toEqual(['subject-path']);
      expect(block).not.toContain('sbom-path');
      expect(block).not.toMatch(
        /\b(?:predicate-type|predicate-path|predicate)\s*:/,
      );
    }
    const subjects = steps.map(
      (block) => withValueOf(block, 'subject-path') ?? '',
    );
    expect(subjects.filter((path) => tarballSubject.test(path))).toHaveLength(
      1,
    );
    expect(subjects.filter((path) => sbomSubject.test(path))).toHaveLength(1);
    expect(attest.indexOf('actions/attest@')).toBeGreaterThan(
      attest.indexOf('sha256sum -c -'),
    );
  });

  it('copies both bundle-path outputs to deterministic files and uploads tolkira-provenance', async () => {
    const attest = job(await workflowJobs(), 'attest');
    expect(attest).toContain('needs.package.outputs.version');
    const steps = stepBlocks(attest, 'actions/attest@');
    expect(steps).toHaveLength(2);
    const lastAttest = attest.lastIndexOf('actions/attest@');
    const uploadPosition = attest.indexOf('actions/upload-artifact');
    expect(uploadPosition).toBeGreaterThanOrEqual(0);

    for (const block of steps) {
      const id = stepIdOf(block);
      expect(id, 'actions/attest step id').toBeDefined();
      const subject = withValueOf(block, 'subject-path') ?? '';
      const destination = tarballSubject.test(subject)
        ? tarballBundle
        : new RegExp(escapeRegExp(sbomBundle));
      expect(
        hasBundleCopy(attest, id ?? '', destination),
        `bundle copy for ${id}`,
      ).toBe(true);
      const copyPosition = attest.indexOf(
        `steps.${id ?? ''}.outputs.bundle-path`,
      );
      expect(copyPosition).toBeGreaterThan(lastAttest);
      expect(uploadPosition).toBeGreaterThan(copyPosition);
    }

    const uploads = stepBlocks(attest, 'actions/upload-artifact');
    expect(uploads).toHaveLength(1);
    const upload = uploads[0]!;
    expect(withValueOf(upload, 'name')).toBe('tolkira-provenance');
    expect(upload).toContain('if-no-files-found: error');
    expect(upload).toContain('retention-days: 14');
    expect(upload).toMatch(tarballBundleExpression);
    expect(upload).toContain(sbomBundle);
    expect(upload).not.toMatch(/^\s*(?:-\s*)?if:/m);
    expect(usesLines(upload)).toHaveLength(1);
    expect(usesLines(upload)[0]).toMatch(
      /^actions\/upload-artifact@[0-9a-f]{40} # v\d+\.\d+\.\d+$/,
    );
  });

  it('runs no checkout, build, publish, secret or release step', async () => {
    const workflow = await readFile(workflowFile, 'utf8');
    const attest = job(await workflowJobs(), 'attest');
    const uses = usesLines(attest);

    expect(
      uses.every((line) =>
        /^actions\/(?:download-artifact|attest|upload-artifact)@/.test(line),
      ),
    ).toBe(true);
    expect(attest).not.toContain('actions/checkout');
    expect(attest).not.toContain('actions/attest-build-provenance');
    expect(attest).not.toContain('persist-credentials');
    expect(workflow).not.toContain('actions/attest-build-provenance');

    const commands = activeCommands(attest);
    expect(commands).not.toMatch(/\bnpm\b|\bnpx\b/);
    expect(commands).not.toMatch(/\bgh\s+release\b|\bgit\s+tag\b/);
    expect(attest).not.toMatch(/\bsecrets\b/i);
    expect(attest).not.toMatch(/\bNPM_TOKEN\b/);
    expect(attest).not.toMatch(/\bNODE_AUTH_TOKEN\b/);
  });

  it('uses no lint suppression in the attest job', async () => {
    const attest = job(await workflowJobs(), 'attest');
    expect(attest).not.toMatch(/\bzizmor:\s*ignore\b/);
  });

  it('keeps any release workflow zizmor suppression reasoned', async () => {
    const workflow = await readFile(workflowFile, 'utf8');
    for (const line of workflow.split(/\r?\n/)) {
      const match = /zizmor:\s*ignore\[[^\]]+\]/.exec(line);
      if (!match) continue;
      expect(line.slice(match.index + match[0].length)).toMatch(/^\s+--\s+\S/);
    }
  });
});

describe('release publish and package boundaries with attestation', () => {
  it('makes publish wait on both package and attest with no extra tokens', async () => {
    const publish = job(await workflowJobs(), 'publish');

    expect(needsOf(publish).sort()).toEqual(['attest', 'package']);
    expect(permissionsOf(publish).sort()).toEqual([
      'contents: read',
      'id-token: write',
    ]);
    expect(publish).not.toContain('attestations');
    expect(publish).not.toContain('artifact-metadata');
    expect(publish).not.toContain('actions/attest');
    const secrets = [...publish.matchAll(/secrets\.([A-Za-z0-9_]+)/g)].map(
      (match) => match[1],
    );
    expect(secrets).toEqual(['NPM_TOKEN']);
  });

  it('keeps package contents-read only without attestation permissions', async () => {
    const packageJob = job(await workflowJobs(), 'package');

    expect(permissionsOf(packageJob)).toEqual(['contents: read']);
    expect(packageJob).not.toMatch(
      /\b(?:id-token|attestations|artifact-metadata)\b/,
    );
    expect(packageJob).not.toContain('actions/attest');
  });
});

describe('release serialization', () => {
  it('queues runs per tag instead of cancelling them', async () => {
    const workflow = await readFile(workflowFile, 'utf8');

    expect(concurrencyOf(workflow)).toEqual([
      'group: release-${{ github.ref }}',
      'cancel-in-progress: false',
    ]);
  });
});
