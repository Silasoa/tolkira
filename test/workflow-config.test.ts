import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
const workflowsDir = path.join(repoRoot, '.github', 'workflows');

function readText(relativePath: string): string {
  return readFileSync(path.join(repoRoot, relativePath), 'utf8');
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

const pinnedUse =
  /^\s*(?:-\s*)?uses:\s+[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+(?:\/[A-Za-z0-9_.-]+)*@[0-9a-f]{40}\s+#\s+v\d+\.\d+\.\d+\s*$/;

function actionUses(workflow: string): string[] {
  return workflow
    .split(/\r?\n/)
    .filter((line) => /^\s*(?:-\s*)?uses:\s+/.test(line))
    .filter((line) => !/^\s*(?:-\s*)?uses:\s+\.\//.test(line));
}

function isPinnedUse(line: string): boolean {
  return pinnedUse.test(line);
}

// Slice a job from its two-space `name:` line to the next job declaration.
function jobBlock(workflow: string, name: string): string {
  const lines = workflow.split(/\r?\n/);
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
  const lines = workflow.split(/\r?\n/);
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
  const lines = workflow.split(/\r?\n/);
  return lines.flatMap((line, index) => {
    if (!line.includes(marker)) return [];
    let start = index;
    while (start > 0 && !/^\s*-\s/.test(lines[start] ?? '')) start -= 1;
    let end = index + 1;
    while (end < lines.length && !/^\s*-\s/.test(lines[end] ?? '')) end += 1;
    return [lines.slice(start, end).join('\n')];
  });
}

interface WorkflowJob {
  id: string;
  startIndex: number;
  endIndex: number;
  startLine: number;
  block: string;
}

function parseJobs(workflow: string): WorkflowJob[] {
  const lines = workflow.split(/\r?\n/);
  const jobsLine = lines.findIndex((line) => /^jobs:\s*(?:#.*)?$/.test(line));
  if (jobsLine === -1) return [];
  let jobsEnd = lines.length;
  for (let index = jobsLine + 1; index < lines.length; index += 1) {
    const line = lines[index] ?? '';
    if (/^\S/.test(line) && !line.trimStart().startsWith('#')) {
      jobsEnd = index;
      break;
    }
  }
  const starts: number[] = [];
  for (let index = jobsLine + 1; index < jobsEnd; index += 1) {
    if (/^ {2}[A-Za-z0-9_-]+:\s*(?:#.*)?$/.test(lines[index] ?? '')) {
      starts.push(index);
    }
  }
  return starts.map((start, position) => {
    const next = starts[position + 1];
    const end = next === undefined ? jobsEnd : next;
    const header = lines[start] ?? '';
    const id = /^ {2}([A-Za-z0-9_-]+):/.exec(header)?.[1] ?? '';
    return {
      id,
      startIndex: start,
      endIndex: end,
      startLine: start + 1,
      block: lines.slice(start, end).join('\n'),
    };
  });
}

interface PermissionEntry {
  key: string;
  value: string;
  line: number;
}

interface PermissionMalformed {
  line: number;
  text: string;
}

interface PermissionBlock {
  headerLine: number;
  inline: string;
  entries: PermissionEntry[];
  malformed: PermissionMalformed[];
}

function indentOf(line: string): number {
  return line.length - line.trimStart().length;
}

function isCommentOrBlank(line: string): boolean {
  const trimmed = line.trimStart();
  return trimmed === '' || trimmed.startsWith('#');
}

function parsePermissionBlock(
  lines: string[],
  headerIndex: number,
): PermissionBlock {
  const header = lines[headerIndex] ?? '';
  const indent = indentOf(header);
  const inline = header
    .replace(/^\s*permissions:\s*/, '')
    .replace(/#.*$/, '')
    .trim();
  const entries: PermissionEntry[] = [];
  const malformed: PermissionMalformed[] = [];
  for (let index = headerIndex + 1; index < lines.length; index += 1) {
    const line = lines[index] ?? '';
    if (isCommentOrBlank(line)) continue;
    const childIndent = indentOf(line);
    if (childIndent <= indent) break;
    const match = /^\s*([A-Za-z0-9_-]+):\s*([^\s#]+)\s*(?:#.*)?$/.exec(line);
    if (match && childIndent === indent + 2) {
      entries.push({
        key: match[1] ?? '',
        value: match[2] ?? '',
        line: index + 1,
      });
    } else {
      malformed.push({ line: index + 1, text: line.trim() });
    }
  }
  return { headerLine: headerIndex + 1, inline, entries, malformed };
}

function topPermissionBlock(workflow: string): PermissionBlock | null {
  const lines = workflow.split(/\r?\n/);
  const headers: number[] = [];
  for (let index = 0; index < lines.length; index += 1) {
    if ((lines[index] ?? '').startsWith('permissions:')) headers.push(index);
  }
  const header = headers[0];
  if (headers.length !== 1 || header === undefined) return null;
  return parsePermissionBlock(lines, header);
}

function jobPermissionBlock(
  workflow: string,
  job: WorkflowJob,
): PermissionBlock | null {
  const lines = workflow.split(/\r?\n/);
  for (let index = job.startIndex + 1; index < job.endIndex; index += 1) {
    if (/^ {4}permissions:/.test(lines[index] ?? '')) {
      return parsePermissionBlock(lines, index);
    }
  }
  return null;
}

function permissionMap(block: PermissionBlock | null): Record<string, string> {
  if (!block) return {};
  return Object.fromEntries(
    block.entries.map((entry) => [entry.key, entry.value]),
  );
}

function parseTriggers(workflow: string): {
  name: string;
  block: string;
}[] {
  const lines = workflow.split(/\r?\n/);
  const onLine = lines.findIndex((line) => /^on:\s*(?:#.*)?$/.test(line));
  if (onLine === -1) return [];
  let end = lines.length;
  for (let index = onLine + 1; index < lines.length; index += 1) {
    const line = lines[index] ?? '';
    if (/^\S/.test(line) && !line.trimStart().startsWith('#')) {
      end = index;
      break;
    }
  }
  const starts: { name: string; index: number }[] = [];
  for (let index = onLine + 1; index < end; index += 1) {
    const match = /^ {2}([A-Za-z0-9_-]+):\s*(?:\{\}\s*)?(?:#.*)?$/.exec(
      lines[index] ?? '',
    );
    if (match) starts.push({ name: match[1] ?? '', index });
  }
  return starts.map((trigger, position) => {
    const next = starts[position + 1];
    const triggerEnd = next === undefined ? end : next.index;
    return {
      name: trigger.name,
      block: lines.slice(trigger.index, triggerEnd).join('\n'),
    };
  });
}

function branchList(triggerBlock: string): string[] {
  const lines = triggerBlock.split(/\r?\n/);
  for (let index = 0; index < lines.length; index += 1) {
    const match = /^ {4}branches:\s*(.*)$/.exec(lines[index] ?? '');
    if (!match) continue;
    const raw = (match[1] ?? '').replace(/\s+#.*$/, '').trim();
    if (raw.startsWith('[') && raw.endsWith(']')) {
      return raw
        .slice(1, -1)
        .split(',')
        .map((item) => item.trim().replaceAll(/^['"]|['"]$/g, ''))
        .filter((item) => item !== '');
    }
    if (raw !== '') return [raw.replaceAll(/^['"]|['"]$/g, '')];
    const result: string[] = [];
    for (let child = index + 1; child < lines.length; child += 1) {
      const line = lines[child] ?? '';
      if (isCommentOrBlank(line)) continue;
      if (indentOf(line) <= 4) break;
      const item = /^\s*-\s*(.+?)\s*$/.exec(line);
      if (item) {
        result.push(
          (item[1] ?? '')
            .replace(/\s+#.*$/, '')
            .trim()
            .replaceAll(/^['"]|['"]$/g, ''),
        );
      }
    }
    return result;
  }
  return [];
}

function cronEntries(triggerBlock: string): string[] {
  return triggerBlock.split(/\r?\n/).flatMap((line) => {
    const match = /^\s*-\s*cron:\s*(.+?)\s*$/.exec(line);
    if (!match) return [];
    return [
      (match[1] ?? '')
        .replace(/\s+#.*$/, '')
        .trim()
        .replaceAll(/^['"]|['"]$/g, ''),
    ];
  });
}

function stepWithInputs(step: string): Record<string, string> {
  const lines = step.split(/\r?\n/);
  const withIndex = lines.findIndex((line) => /^\s*with:\s*$/.test(line));
  if (withIndex === -1) return {};
  const withIndent = indentOf(lines[withIndex] ?? '');
  const inputs: Record<string, string> = {};
  for (let index = withIndex + 1; index < lines.length; index += 1) {
    const line = lines[index] ?? '';
    if (isCommentOrBlank(line)) continue;
    if (indentOf(line) <= withIndent) break;
    const match = /^\s*([A-Za-z0-9_-]+):\s*(.*?)\s*$/.exec(line);
    if (!match) continue;
    inputs[match[1] ?? ''] = (match[2] ?? '')
      .replace(/\s+#.*$/, '')
      .trim()
      .replaceAll(/^['"]|['"]$/g, '');
  }
  return inputs;
}

function actionNames(workflow: string): string[] {
  return workflow.split(/\r?\n/).flatMap((line) => {
    const match = /^\s*(?:-\s*)?uses:\s+([^\s#]+)/.exec(line);
    if (!match) return [];
    const reference = match[1] ?? '';
    if (reference.startsWith('./')) return [];
    return [reference.split('@')[0] ?? ''];
  });
}

function parseConcurrency(
  workflow: string,
): { group: string; cancel: string } | null {
  const lines = workflow.split(/\r?\n/);
  for (let index = 0; index < lines.length; index += 1) {
    if (!/^concurrency:\s*(?:#.*)?$/.test(lines[index] ?? '')) continue;
    let group = '';
    let cancel = '';
    for (let child = index + 1; child < lines.length; child += 1) {
      const line = lines[child] ?? '';
      if (isCommentOrBlank(line)) continue;
      if (indentOf(line) <= 0) break;
      const groupMatch = /^\s+group:\s*(.*?)\s*$/.exec(line);
      if (groupMatch) {
        group = (groupMatch[1] ?? '').replace(/\s+#.*$/, '').trim();
      }
      const cancelMatch = /^\s+cancel-in-progress:\s*(.*?)\s*$/.exec(line);
      if (cancelMatch) {
        cancel = (cancelMatch[1] ?? '').replace(/\s+#.*$/, '').trim();
      }
    }
    return { group, cancel };
  }
  return null;
}

function stripComments(text: string): string {
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/(^|\s)#.*$/, ''))
    .join('\n');
}

type WorkflowRule =
  | 'action-pin'
  | 'checkout-credentials'
  | 'top-level-permissions'
  | 'permission-write'
  | 'secret-scope'
  | 'pull-request-target'
  | 'timeout'
  | 'concurrency';

interface WorkflowViolation {
  file: string;
  line: number;
  rule: WorkflowRule;
  detail: string;
}

function formatViolation(violation: WorkflowViolation): string {
  return `${violation.file}:${violation.line}: [${violation.rule}] ${violation.detail}`;
}

function fileNameOf(relativePath: string): string {
  const parts = relativePath.split('/');
  const last = parts[parts.length - 1];
  return last ?? relativePath;
}

function stepAroundIndex(
  lines: string[],
  index: number,
): { start: number; end: number } {
  let start = index;
  while (start > 0 && !/^\s*-\s/.test(lines[start] ?? '')) start -= 1;
  let end = index + 1;
  while (end < lines.length && !/^\s*-\s/.test(lines[end] ?? '')) end += 1;
  return { start, end };
}

function isApprovedWrite(file: string, job: WorkflowJob, key: string): boolean {
  const name = fileNameOf(file);
  if (key === 'id-token') {
    if (name === 'release.yml' && job.id === 'publish') return true;
    return (
      name === 'scorecard.yml' && job.block.includes('ossf/scorecard-action')
    );
  }
  if (key === 'security-events') {
    if (name === 'codeql.yml') {
      return job.block.includes('github/codeql-action/analyze');
    }
    if (name === 'scorecard.yml') {
      return job.block.includes('ossf/scorecard-action');
    }
  }
  return false;
}

function scanWorkflow(file: string, workflow: string): WorkflowViolation[] {
  const violations: WorkflowViolation[] = [];
  const lines = workflow.split(/\r?\n/);
  const jobs = parseJobs(workflow);

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index] ?? '';
    if (
      /^\s*(?:-\s*)?uses:\s+/.test(line) &&
      !/^\s*(?:-\s*)?uses:\s+\.\//.test(line) &&
      !pinnedUse.test(line)
    ) {
      violations.push({
        file,
        line: index + 1,
        rule: 'action-pin',
        detail: `action is not a 40-hex pin with a version comment: ${line.trim()}`,
      });
    }

    if (!isCommentOrBlank(line)) {
      const code = line.replace(/\s+#.*$/, '');
      if (/\bpull_request_target\b/.test(code)) {
        violations.push({
          file,
          line: index + 1,
          rule: 'pull-request-target',
          detail: 'pull_request_target is forbidden',
        });
      }
      if (/\bsecrets(?:\.|\[|:)/.test(code)) {
        const job = jobs.find(
          (candidate) =>
            index >= candidate.startIndex && index < candidate.endIndex,
        );
        const allowed =
          fileNameOf(file) === 'release.yml' && job?.id === 'publish';
        if (!allowed) {
          violations.push({
            file,
            line: index + 1,
            rule: 'secret-scope',
            detail:
              'secret references are only allowed in the release publish job',
          });
        }
      }
    }

    if (/^\s*(?:-\s*)?uses:\s+actions\/checkout@/.test(line)) {
      const { start, end } = stepAroundIndex(lines, index);
      const step = lines.slice(start, end).join('\n');
      if (!/^\s*persist-credentials:\s+false\s*$/m.test(step)) {
        violations.push({
          file,
          line: index + 1,
          rule: 'checkout-credentials',
          detail: 'actions/checkout must set persist-credentials: false',
        });
      }
    }
  }

  const topHeaders: number[] = [];
  for (let index = 0; index < lines.length; index += 1) {
    if ((lines[index] ?? '').startsWith('permissions:')) topHeaders.push(index);
  }
  if (topHeaders.length === 0) {
    violations.push({
      file,
      line: 1,
      rule: 'top-level-permissions',
      detail: 'missing top-level permissions: contents: read',
    });
  }
  for (const [position, headerIndex] of topHeaders.entries()) {
    if (position > 0) {
      violations.push({
        file,
        line: headerIndex + 1,
        rule: 'top-level-permissions',
        detail: 'duplicate top-level permissions block',
      });
      continue;
    }
    const block = parsePermissionBlock(lines, headerIndex);
    if (block.inline !== '') {
      violations.push({
        file,
        line: block.headerLine,
        rule: 'top-level-permissions',
        detail: `top-level permissions must be the contents: read block, got ${block.inline}`,
      });
    }
    for (const malformed of block.malformed) {
      violations.push({
        file,
        line: malformed.line,
        rule: 'top-level-permissions',
        detail: `malformed top-level permission entry: ${malformed.text}`,
      });
    }
    if (block.inline === '') {
      if (block.entries.length !== 1) {
        violations.push({
          file,
          line: block.headerLine,
          rule: 'top-level-permissions',
          detail: 'top-level permissions must declare exactly contents: read',
        });
      }
      for (const entry of block.entries) {
        if (entry.key !== 'contents' || entry.value !== 'read') {
          violations.push({
            file,
            line: entry.line,
            rule: 'top-level-permissions',
            detail: `top-level permission must be contents: read only, got ${entry.key}: ${entry.value}`,
          });
        }
      }
    }
  }

  for (const job of jobs) {
    let permissionHeader = -1;
    for (let index = job.startIndex + 1; index < job.endIndex; index += 1) {
      if (/^ {4}permissions:/.test(lines[index] ?? '')) {
        permissionHeader = index;
        break;
      }
    }
    if (permissionHeader !== -1) {
      const block = parsePermissionBlock(lines, permissionHeader);
      if (block.inline !== '') {
        violations.push({
          file,
          line: block.headerLine,
          rule: 'permission-write',
          detail: `job ${job.id} has inline permissions "${block.inline}"`,
        });
      }
      for (const malformed of block.malformed) {
        violations.push({
          file,
          line: malformed.line,
          rule: 'permission-write',
          detail: `job ${job.id} has malformed permission entry: ${malformed.text}`,
        });
      }
      for (const entry of block.entries) {
        if (!['read', 'write', 'none'].includes(entry.value)) {
          violations.push({
            file,
            line: entry.line,
            rule: 'permission-write',
            detail: `job ${job.id} has invalid permission ${entry.key}: ${entry.value}`,
          });
          continue;
        }
        if (entry.value !== 'write') continue;
        if (!isApprovedWrite(file, job, entry.key)) {
          violations.push({
            file,
            line: entry.line,
            rule: 'permission-write',
            detail: `unexpected write permission ${entry.key}: write in job ${job.id}`,
          });
        }
      }
    }

    if (!/^ {4}timeout-minutes:\s*[1-9]\d*\s*(?:#.*)?$/m.test(job.block)) {
      violations.push({
        file,
        line: job.startLine,
        rule: 'timeout',
        detail: `job ${job.id} is missing a positive timeout-minutes`,
      });
    }
  }

  let hasConcurrency = false;
  for (const line of lines) {
    if (line.startsWith('concurrency:')) {
      hasConcurrency = true;
      break;
    }
  }
  if (!hasConcurrency) {
    violations.push({
      file,
      line: 1,
      rule: 'concurrency',
      detail: 'missing top-level concurrency',
    });
  }

  return violations;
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
      stepBlocks(source.text, 'actions/checkout'),
    );
    expect(checkouts.length).toBeGreaterThan(0);
    expect(
      checkouts.filter(
        (block) => !block.includes('persist-credentials: false'),
      ),
    ).toEqual([]);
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
    expect(workflowSources().map((source) => source.name)).toEqual(onDisk);
    expect(onDisk).toEqual(expect.arrayContaining(['ci.yml', 'release.yml']));
  });

  it('keeps top-level permissions at contents read only', () => {
    expect(violationsFor('top-level-permissions')).toEqual([]);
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

  it('grants id-token write only to the release publish job and future Scorecard analysis jobs', () => {
    const scopes = workflowSources().flatMap((source) =>
      parseJobs(source.text).flatMap((job) => {
        const block = jobPermissionBlock(source.text, job);
        const hasIdToken = block?.entries.some(
          (entry) => entry.key === 'id-token' && entry.value === 'write',
        );
        return hasIdToken ? [`${source.name}#${job.id}`] : [];
      }),
    );
    expect(scopes).toContain('release.yml#publish');
    for (const scope of scopes) {
      const [file = '', jobId = ''] = scope.split('#');
      const approved =
        (file === 'release.yml' && jobId === 'publish') ||
        file === 'scorecard.yml';
      expect(approved, scope).toBe(true);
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
    const job = jobs[0];
    if (!job) throw new Error('codeql.yml has no analyze job');
    return job;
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
    expect(push?.block).toBeDefined();
    expect(pullRequest?.block).toBeDefined();
    expect(branchList(push?.block ?? '')).toEqual(['main']);
    expect(branchList(pullRequest?.block ?? '')).toEqual(['main']);
  });

  it('runs weekly on a cron schedule', () => {
    const workflow = codeqlWorkflow();
    const schedule = parseTriggers(workflow).find(
      (trigger) => trigger.name === 'schedule',
    );
    expect(schedule?.block).toBeDefined();
    const crons = cronEntries(schedule?.block ?? '');
    expect(crons).toHaveLength(1);
    const fields = (crons[0] ?? '').trim().split(/\s+/);
    expect(fields).toHaveLength(5);
    expect(fields[2]).toBe('*');
    expect(fields[3]).toBe('*');
    expect(fields[4]).toMatch(/^(?:[0-7]|SUN|MON|TUE|WED|THU|FRI|SAT)$/i);
  });

  it('contains no pull_request_target trigger', () => {
    const workflow = codeqlWorkflow();
    expect(stripComments(workflow)).not.toMatch(/\bpull_request_target\b/);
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
    const checkouts = stepAround(workflow, 'actions/checkout');
    expect(checkouts).toHaveLength(1);
    expect(checkouts[0] ?? '').toMatch(/^\s*persist-credentials:\s+false\s*$/m);
  });

  it('analyzes javascript-typescript and actions', () => {
    const workflow = codeqlWorkflow();
    const initSteps = stepAround(workflow, 'github/codeql-action/init');
    expect(initSteps).toHaveLength(1);
    const inputs = stepWithInputs(initSteps[0] ?? '');
    const languages = (inputs.languages ?? '')
      .split(',')
      .map((language) => language.trim())
      .filter((language) => language !== '')
      .sort();
    expect(languages).toEqual(['actions', 'javascript-typescript']);
  });

  it('selects security-and-quality or the security-extended fallback suite', () => {
    const workflow = codeqlWorkflow();
    const init = stepAround(workflow, 'github/codeql-action/init')[0] ?? '';
    const inputs = stepWithInputs(init);
    expect(['security-and-quality', 'security-extended']).toContain(
      inputs.queries,
    );
  });

  it('uses build-mode none for the analyzed languages', () => {
    const workflow = codeqlWorkflow();
    const init = stepAround(workflow, 'github/codeql-action/init')[0] ?? '';
    expect(stepWithInputs(init)['build-mode']).toBe('none');
  });

  it('runs init and analyze once each in order', () => {
    const workflow = codeqlWorkflow();
    const lines = workflow.split(/\r?\n/);
    const initLine = lines.findIndex((line) =>
      line.includes('github/codeql-action/init'),
    );
    const analyzeLine = lines.findIndex((line) =>
      line.includes('github/codeql-action/analyze'),
    );
    expect(initLine).toBeGreaterThanOrEqual(0);
    expect(analyzeLine).toBeGreaterThanOrEqual(0);
    expect(initLine).toBeLessThan(analyzeLine);
    expect(stepAround(workflow, 'github/codeql-action/init')).toHaveLength(1);
    expect(stepAround(workflow, 'github/codeql-action/analyze')).toHaveLength(
      1,
    );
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
    const code = stripComments(workflow);
    expect(code).not.toMatch(/\bsecrets(?:\.|\[|:)/);
    expect(code).not.toMatch(/\bNPM_TOKEN\b/);
    expect(code).not.toMatch(/\bid-token\b/);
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
