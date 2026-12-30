import { spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  FIXTURE_CASES,
  PINNED_IMAGES,
  assertPinnedImage,
  buildInstallArgs,
  buildVerifyArgs,
  formatFailure,
  main,
  parseSmokeArgs,
  runContainerSmoke,
  verifySummary,
  type DockerResult,
  type DockerRunner,
  type SmokeOptions,
} from '../../scripts/container-smoke.mjs';
import { formatViolation, readText } from '../helpers/workflow/source.js';
import {
  actionNames,
  actionUses,
  jobPermissionBlock,
  parseConcurrency,
  parseJobs,
  parseTriggers,
  permissionMap,
  topPermissionBlock,
  workflowKeys,
} from '../helpers/workflow/queries.js';
import { scanWorkflow } from '../helpers/workflow/policy.js';

const repoRoot = fileURLToPath(new URL('../..', import.meta.url));
const scriptPath = path.join(repoRoot, 'scripts', 'container-smoke.mjs');
const ALPINE_REF =
  'node:22-alpine@sha256:83d923b3c7447fd998cbada9d918d67f64efc7375a104f4ce681f0e8cd496400';
const SLIM_REF =
  'node:22-slim@sha256:c88745c2d38bc82ba20d2bdfdb18423b1d2b8968dbcfc6dbae140044ed14b31e';
const PIN_PATTERN = /^node:22-(?:alpine|slim)@sha256:[0-9a-f]{64}$/;
const BARE_TARBALL =
  /(?:^|\s)\/tmp\/pack\/tolkira-\$TOLKIRA_VERSION\.tgz(?![\w./-])/;

interface ScenarioCounts {
  total: number;
  passed: number;
  failed: number;
  skipped: number;
  pending: number;
  undefined: number;
  ambiguous: number;
  unknown: number;
}

interface ExpectedSummary {
  status: string;
  features: number;
  scenarios: ScenarioCounts;
}

const EMPTY_STEP_COUNTS = {
  total: 0,
  passed: 0,
  failed: 0,
  skipped: 0,
  pending: 0,
  undefined: 0,
  ambiguous: 0,
  unknown: 0,
};

function summaryFor(expected: ExpectedSummary): Record<string, unknown> {
  return {
    schemaVersion: 2,
    status: expected.status,
    durationMs: 1,
    counts: {
      features: expected.features,
      scenarios: { ...expected.scenarios },
      steps: { ...EMPTY_STEP_COUNTS },
    },
    attachments: { total: 0, bytes: 0 },
    scenarios: [],
  };
}

function cloneSummary(
  summary: Record<string, unknown>,
): Record<string, unknown> {
  return JSON.parse(JSON.stringify(summary)) as Record<string, unknown>;
}

function setScenarioCount(
  summary: Record<string, unknown>,
  key: keyof ScenarioCounts,
  value: number,
): Record<string, unknown> {
  const counts = summary.counts as {
    features: number;
    scenarios: ScenarioCounts;
  };
  counts.scenarios[key] = value;
  return summary;
}

function thrownMessage(action: () => void): string {
  try {
    action();
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
  throw new Error('expected call to throw');
}

function expectFlag(args: string[], flag: string, value: string): void {
  const at = args.indexOf(flag);
  expect(at, flag).toBeGreaterThan(-1);
  expect(args[at + 1], flag).toBe(value);
}

function expectContains(text: string, tokens: readonly string[]): void {
  for (const token of tokens) expect(text, token).toContain(token);
}

function sectionAfter(text: string, heading: string): string {
  return (
    text
      .replaceAll('\r\n', '\n')
      .split(`\n## ${heading}\n`)[1]
      ?.split('\n## ')[0] ?? ''
  );
}

function tableRow(text: string, area: string): string {
  return (
    text.split(/\r?\n/).find((line) => line.startsWith(`| ${area} |`)) ?? ''
  );
}

function sentencesOf(text: string): string[] {
  return text.replaceAll('\n', ' ').split(/(?<=\.)\s+/);
}

let tempDir = '';
let tempTarball = '';

beforeAll(() => {
  tempDir = mkdtempSync(path.join(tmpdir(), 'tolkira-smoke-test-'));
  tempTarball = path.join(tempDir, 'tolkira-0.9.2.tgz');
  writeFileSync(tempTarball, 'checked-tarball');
});

afterAll(() => rmSync(tempDir, { recursive: true, force: true }));

type FixtureCase = (typeof FIXTURE_CASES)[number];

function scriptOf(args: readonly string[]): string {
  return args[args.indexOf('-c') + 1] ?? '';
}

function fixtureFromArgs(args: readonly string[]): FixtureCase | undefined {
  const script = scriptOf(args);
  return FIXTURE_CASES.find((entry) =>
    script.includes(
      `/fixtures/${entry.fixture.replace(/^test\/fixtures\//, '')}`,
    ),
  );
}

function fakeDocker(
  calls: string[][],
  override?: (args: readonly string[]) => DockerResult | undefined,
): DockerRunner {
  return (args) => {
    calls.push([...args]);
    const custom = override?.(args);
    if (custom !== undefined) return custom;
    const script = scriptOf(args);
    if (args[0] === 'volume') return { status: 0 };
    if (!args.includes('--network')) {
      return { status: 0, stdout: 'v22.24.0\n10.9.9\n' };
    }
    if (script.includes('--fail-on failed')) return { status: 0 };
    const fixture = fixtureFromArgs(args);
    return fixture === undefined
      ? { status: 1, stderr: `unexpected verify: ${script}` }
      : { status: 0, stdout: JSON.stringify(summaryFor(fixture.expected)) };
  };
}

function runMain(argv: readonly string[], options: SmokeOptions = {}) {
  const errors: string[] = [];
  const spy = vi
    .spyOn(console, 'error')
    .mockImplementation((...args: unknown[]) => {
      errors.push(args.map(String).join(' '));
    });
  const previous = process.exitCode;
  const code = main(argv, options);
  const exitCode = process.exitCode;
  spy.mockRestore();
  process.exitCode = previous;
  return { code, exitCode, errors };
}

describe('pinned images', () => {
  it('exports exactly the two pinned Node 22 index digests in order', () => {
    expect(PINNED_IMAGES).toEqual([
      { id: 'alpine', ref: ALPINE_REF },
      { id: 'slim', ref: SLIM_REF },
    ]);
    for (const image of PINNED_IMAGES) {
      expect(image.ref, image.id).toMatch(PIN_PATTERN);
    }
  });

  it('accepts the pinned and other well-formed Node 22 digest references', () => {
    for (const image of PINNED_IMAGES) {
      expect(() => assertPinnedImage(image.ref), image.ref).not.toThrow();
    }
    expect(() =>
      assertPinnedImage(`node:22-alpine@sha256:${'a'.repeat(64)}`),
    ).not.toThrow();
    expect(() =>
      assertPinnedImage(`node:22-slim@sha256:${'0'.repeat(64)}`),
    ).not.toThrow();
  });

  it('rejects tag-only, malformed, wrong-length, non-lowercase and path references', () => {
    const valid = `node:22-alpine@sha256:${'a'.repeat(64)}`;
    const rejected = [
      '',
      'node:22-alpine',
      'node:22-slim',
      'node:22-alpine:latest',
      'node:22-alpine:22',
      'node:22-alpine@sha256',
      'node:22-alpine@',
      `node:22-alpine@sha256:${'a'.repeat(63)}`,
      `node:22-alpine@sha256:${'a'.repeat(65)}`,
      `node:22-alpine@sha256:${'A'.repeat(64)}`,
      `node:22-alpine@sha256:${'g'.repeat(64)}`,
      `node:22-alpine@sha512:${'a'.repeat(64)}`,
      `node:20-alpine@sha256:${'a'.repeat(64)}`,
      `node:22-bookworm-slim@sha256:${'a'.repeat(64)}`,
      `${valid} `,
      ` ${valid}`,
      `docker.io/library/node:22-alpine@sha256:${'a'.repeat(64)}`,
      `node/22-alpine@sha256:${'a'.repeat(64)}`,
    ];
    for (const ref of rejected) {
      expect(() => assertPinnedImage(ref), ref).toThrow(/\S/);
    }
    expect(() => assertPinnedImage('node:22-alpine')).toThrow(/node:22-alpine/);
    expect(() =>
      assertPinnedImage(`node:22-alpine@sha256:${'a'.repeat(63)}`),
    ).toThrow(/node:22-alpine@sha256:/);
    const checkUnknown = assertPinnedImage as unknown as (ref: unknown) => void;
    for (const ref of [undefined, null, 42]) {
      expect(() => checkUnknown(ref), String(ref)).toThrow(/\S/);
    }
  });
});

describe('argument parsing', () => {
  it('returns the tarball path for --tarball <path>', () => {
    expect(
      parseSmokeArgs(['--tarball', '/tmp/pack/tolkira-0.9.2.tgz']),
    ).toEqual({ tarball: '/tmp/pack/tolkira-0.9.2.tgz' });
  });

  it('rejects missing, unknown and extra arguments with usage text', () => {
    const invalid = [
      [],
      ['--tarball'],
      ['--tarball', ''],
      ['--tarball', '--unknown'],
      ['--unknown'],
      ['--unknown', 'value'],
      ['--tarball', '/tmp/a.tgz', 'extra'],
      ['--tarball', '/tmp/a.tgz', '--tarball', '/tmp/b.tgz'],
    ];
    for (const argv of invalid) {
      const label = JSON.stringify(argv);
      expect(() => parseSmokeArgs(argv), label).toThrow(/usage/i);
      expect(() => parseSmokeArgs(argv), label).toThrow(/--tarball/);
    }
  });
});

describe('docker argument builders', () => {
  const image = ALPINE_REF;
  const volume = 'tolkira-smoke-test';
  const tarball = path.join(tmpdir(), 'tolkira-smoke-test.tgz');
  const fixturesDir = path.join(repoRoot, 'test', 'fixtures');

  it('builds the networked install container with read-only tarball mount and named volume', () => {
    const args = buildInstallArgs(image, volume, tarball);
    expect(args[0]).toBe('run');
    expect(args).toContain('--rm');
    expectFlag(args, '-v', `${volume}:/work`);
    expectFlag(
      args,
      '--mount',
      `type=bind,source=${tarball},target=/pkg/tolkira.tgz,readonly`,
    );
    expectFlag(args, '-w', '/work');
    expect(args).toContain(image);
    expect(args).toContain('sh');
    expect(args).toContain('-eu');
    const script = args[args.indexOf('-c') + 1] ?? '';
    for (const command of [
      'node --version',
      'npm --version',
      'npm init -y',
      'npm install --no-audit --no-fund --loglevel=error /pkg/tolkira.tgz',
    ]) {
      expect(script, command).toContain(command);
    }
    expect(args).not.toContain('--network');
    expect(args.join(' ')).not.toMatch(/--network/);
  });

  it('builds the network-isolated verification container with read-only fixture mount', () => {
    const legacy = FIXTURE_CASES[0]!;
    const args = buildVerifyArgs(image, volume, fixturesDir, legacy);
    expect(args[0]).toBe('run');
    expect(args).toContain('--rm');
    expectFlag(args, '--network', 'none');
    expectFlag(args, '-v', `${volume}:/work`);
    expectFlag(
      args,
      '--mount',
      `type=bind,source=${fixturesDir},target=/fixtures,readonly`,
    );
    expectFlag(args, '-w', '/work');
    expect(args).toContain(image);
    const script = args[args.indexOf('-c') + 1] ?? '';
    const relative = legacy.fixture.replace(/^test\/fixtures\//, '');
    expect(script).toContain(
      `./node_modules/.bin/tolkira /fixtures/${relative}`,
    );
    expect(script).toContain(`/work/${legacy.id}.html`);
    expect(script).toContain('--json');
    expect(script).toContain(`Container smoke ${legacy.id}`);
    expect(script).toContain('test -s');
    expect(script).toContain(legacy.marker);
    expect(script).toMatch(/\.includes\(/);
    expect(script).not.toContain('--fail-on');
    expect(script).not.toMatch(/--pdf|playwright|chromium|browser/i);
  });

  it('builds the fail-on verification container with exit-3, HTML/JSON and marker checks', () => {
    const messages = FIXTURE_CASES.find(
      (entry) => entry.id === 'messages-all-statuses',
    )!;
    const args = buildVerifyArgs(image, volume, fixturesDir, messages, {
      failOn: true,
    });
    expect(args[0]).toBe('run');
    expectFlag(args, '--network', 'none');
    expectFlag(args, '-v', `${volume}:/work`);
    expectFlag(
      args,
      '--mount',
      `type=bind,source=${fixturesDir},target=/fixtures,readonly`,
    );
    expectFlag(args, '-w', '/work');
    expect(args).toContain(image);
    const script = scriptOf(args);
    expectContains(script, [
      './node_modules/.bin/tolkira /fixtures/messages/all-statuses.ndjson',
      '--fail-on failed',
      'set +e',
      'code=$?',
      'set -e',
      'test "$code" -eq 3',
      'expected --fail-on failed exit 3, observed $code',
      `test -s /work/${messages.id}.html`,
      `test -s /work/${messages.id}-failon.json`,
      messages.marker,
    ]);
    expect(script).toMatch(/\.includes\(/);
    expect(script).not.toMatch(/--pdf|playwright|chromium|browser/i);
  });
});

describe('runContainerSmoke driver', () => {
  const fixturesDir = path.join(repoRoot, 'test', 'fixtures');
  const mount = (source: string, target: string) =>
    `type=bind,source=${source},target=${target},readonly`;

  it('installs, verifies every fixture, checks fail-on and cleans up in both pinned images', () => {
    const calls: string[][] = [];
    const logged: string[] = [];
    const logSpy = vi
      .spyOn(console, 'log')
      .mockImplementation((...args: unknown[]) => {
        logged.push(args.map(String).join(' '));
      });
    try {
      runContainerSmoke(tempTarball, { docker: fakeDocker(calls) });
    } finally {
      logSpy.mockRestore();
    }
    expect(calls).toHaveLength(14);
    const created = calls.filter(
      (args) => args[0] === 'volume' && args[1] === 'create',
    );
    const removed = calls.filter(
      (args) => args[0] === 'volume' && args[1] === 'rm',
    );
    const runs = calls.filter((args) => args[0] === 'run');
    expect(created).toHaveLength(2);
    expect(runs).toHaveLength(10);
    const volumes = created.map((args) => args[2] ?? '');
    expect(new Set(volumes).size).toBe(2);
    for (const volume of volumes) {
      expect(volume).toMatch(/^tolkira-smoke-/);
      expect(removed).toContainEqual(['volume', 'rm', '-f', volume]);
    }
    const expectedLogs: string[] = [];
    for (const image of PINNED_IMAGES) {
      const imageRuns = runs.filter((args) => args.includes(image.ref));
      const install = imageRuns.find((args) => !args.includes('--network'));
      const verify = imageRuns.filter((args) => args.includes('--network'));
      expect(install, image.id).toBeDefined();
      expect(verify, image.id).toHaveLength(4);
      const volume = install![install!.indexOf('-v') + 1]?.split(':')[0] ?? '';
      expect(volumes).toContain(volume);
      expectFlag(
        install!,
        '--mount',
        mount(path.resolve(tempTarball), '/pkg/tolkira.tgz'),
      );
      const failOn = verify.filter((args) =>
        scriptOf(args).includes('--fail-on failed'),
      );
      expect(failOn).toHaveLength(1);
      expect(fixtureFromArgs(failOn[0]!)?.id).toBe('messages-all-statuses');
      expect(
        verify
          .filter((args) => !failOn.includes(args))
          .map((args) => fixtureFromArgs(args)?.id),
      ).toEqual(FIXTURE_CASES.map((entry) => entry.id));
      for (const args of verify) {
        expectFlag(args, '--network', 'none');
        expectFlag(args, '-v', `${volume}:/work`);
        expectFlag(args, '--mount', mount(fixturesDir, '/fixtures'));
      }
      const createdIndex = calls.findIndex(
        (args) =>
          args[0] === 'volume' && args[1] === 'create' && args[2] === volume,
      );
      const firstRun = calls.findIndex(
        (args) => args[0] === 'run' && args.includes(image.ref),
      );
      const failOnIndex = calls.findIndex(
        (args) =>
          args[0] === 'run' &&
          args.includes(image.ref) &&
          scriptOf(args).includes('--fail-on failed'),
      );
      const removedIndex = calls.findIndex(
        (args) =>
          args[0] === 'volume' && args[1] === 'rm' && args[3] === volume,
      );
      expect(createdIndex).toBeGreaterThan(-1);
      expect(firstRun).toBeGreaterThan(createdIndex);
      expect(failOnIndex).toBeGreaterThan(firstRun);
      expect(removedIndex).toBeGreaterThan(failOnIndex);
      expectedLogs.push(
        `${image.ref} node v22.24.0 npm 10.9.9 legacy-minimal=0 messages-all-statuses=0 junit-basic=0 messages-all-statuses --fail-on failed=3`,
      );
    }
    expect(logged).toEqual(expectedLogs);
  });

  it('fails with fixture diagnostics on summary mismatch and still removes the volume', () => {
    const calls: string[][] = [];
    const mismatchDocker = fakeDocker(calls, (args) => {
      if (
        !args.includes('--network') ||
        scriptOf(args).includes('--fail-on failed') ||
        fixtureFromArgs(args)?.id !== 'messages-all-statuses'
      ) {
        return undefined;
      }
      const summary = summaryFor(fixtureFromArgs(args)!.expected);
      summary.status = 'passed';
      return { status: 0, stdout: JSON.stringify(summary) };
    });
    const message = thrownMessage(() =>
      runContainerSmoke(tempTarball, { docker: mismatchDocker }),
    );
    expect(message).toContain(`[alpine ${ALPINE_REF}]`);
    expect(message).toContain('phase=verify messages-all-statuses');
    expect(message).toContain('alpine/messages-all-statuses');
    expect(message).toMatch(/expected failed/i);
    expect(message).toMatch(/observed "passed"/i);
    const created = calls.filter(
      (args) => args[0] === 'volume' && args[1] === 'create',
    );
    expect(created).toHaveLength(1);
    expect(calls).toContainEqual(['volume', 'rm', '-f', created[0]?.[2]]);
    expect(
      calls.some((args) => scriptOf(args).includes('--fail-on failed')),
    ).toBe(false);
  });

  it('fails with image, phase, command, status and cleanup on a failed container step', () => {
    const calls: string[][] = [];
    const failingDocker = fakeDocker(calls, (args) => {
      if (
        args.includes('--network') &&
        scriptOf(args).includes('--fail-on failed')
      ) {
        return {
          status: 1,
          stderr: 'expected --fail-on failed exit 3, observed 0\n',
        };
      }
      return undefined;
    });
    const message = thrownMessage(() =>
      runContainerSmoke(tempTarball, { docker: failingDocker }),
    );
    expect(message).toContain(`[alpine ${ALPINE_REF}]`);
    expect(message).toContain('phase=fail-on messages-all-statuses');
    expect(message).toContain('command=docker run ');
    expect(message).toContain('status=1');
    expect(message).toContain('expected --fail-on failed exit 3, observed 0');
    const created = calls.filter(
      (args) => args[0] === 'volume' && args[1] === 'create',
    );
    expect(created).toHaveLength(1);
    expect(calls).toContainEqual(['volume', 'rm', '-f', created[0]?.[2]]);
  });

  it('rejects tag-only images through builders and driver before any Docker call', () => {
    const calls: string[][] = [];
    const tagOnly = { id: 'alpine' as const, ref: 'node:22-alpine' };
    const legacy = FIXTURE_CASES[0]!;
    expect(() =>
      buildInstallArgs(tagOnly.ref, 'tolkira-smoke-test', tempTarball),
    ).toThrow(/node:22-alpine/);
    expect(() =>
      buildVerifyArgs(tagOnly.ref, 'vol', fixturesDir, legacy),
    ).toThrow(/node:22-alpine/);
    expect(() =>
      runContainerSmoke(tempTarball, {
        docker: fakeDocker(calls),
        images: [tagOnly],
      }),
    ).toThrow(/node:22-alpine/);
    expect(calls).toEqual([]);
  });
});

describe('formatFailure', () => {
  const fixturesDir = path.join(repoRoot, 'test', 'fixtures');

  it('reports image, phase, command, status, expected-versus-observed and failure modes', () => {
    const alpine = PINNED_IMAGES[0]!;
    const slim = PINNED_IMAGES[1]!;
    const failOnCase = FIXTURE_CASES.find(
      (entry) => entry.id === 'messages-all-statuses',
    )!;
    const args = buildVerifyArgs(slim.ref, 'vol', fixturesDir, failOnCase, {
      failOn: true,
    });
    const message = formatFailure(
      alpine,
      'fail-on messages-all-statuses',
      args,
      {
        status: 1,
        stderr: 'expected --fail-on failed exit 3, observed 0\n',
      },
    );
    expectContains(message, [
      `[${alpine.id} ${alpine.ref}]`,
      'phase=fail-on messages-all-statuses',
      `command=docker ${args.join(' ')}`,
      'status=1',
      'expected --fail-on failed exit 3, observed 0',
    ]);
    const emptyHtml = formatFailure(
      slim,
      'verify legacy-minimal',
      buildVerifyArgs(slim.ref, 'vol', fixturesDir, FIXTURE_CASES[0]!),
      { status: 1, stdout: '', stderr: '' },
    );
    expectContains(emptyHtml, [
      `[${slim.id} ${slim.ref}]`,
      'phase=verify legacy-minimal',
      'command=docker run ',
      'status=1',
    ]);
    expect(emptyHtml).not.toContain(': ');
    const noExit = formatFailure(
      slim,
      'install',
      buildInstallArgs(slim.ref, 'vol', '/tmp/t.tgz'),
      { status: null, signal: 'SIGTERM', stdout: 'out', stderr: 'err' },
    );
    expectContains(noExit, ['status=no-exit signal=SIGTERM', 'err | out']);
    const errored = formatFailure(
      slim,
      'volume-create',
      ['volume', 'create', 'vol'],
      { status: null, error: new Error('docker not found') },
    );
    expectContains(errored, ['status=no-exit', 'docker not found']);
  });
});

describe('main entry outcomes', () => {
  it('exits 2 for usage and 1 for missing tarball or tag-only images before Docker runs', () => {
    const calls: string[][] = [];
    const usage = runMain([], { docker: fakeDocker(calls) });
    expect(usage.code).toBe(2);
    expect(usage.exitCode).toBe(2);
    expect(usage.errors[0]).toContain(
      'Usage: node scripts/container-smoke.mjs --tarball <path>',
    );
    const missingPath = path.join(tempDir, 'missing.tgz');
    const missing = runMain(['--tarball', missingPath], {
      docker: fakeDocker(calls),
    });
    expect(missing.code).toBe(1);
    expect(missing.exitCode).toBe(1);
    expect(missing.errors[0]).toContain('tarball not found');
    expect(missing.errors[0]).toContain(missingPath);
    const tagOnly = runMain(['--tarball', tempTarball], {
      docker: fakeDocker(calls),
      images: [{ id: 'slim', ref: 'node:22-slim' }],
    });
    expect(tagOnly.code).toBe(1);
    expect(tagOnly.exitCode).toBe(1);
    expect(tagOnly.errors[0]).toMatch(/pinned Node 22 digest/);
    expect(tagOnly.errors[0]).toContain('node:22-slim');
    expect(calls).toEqual([]);
  });

  it('exits 1 with image and phase diagnostics when a container step fails', () => {
    const calls: string[][] = [];
    const failingDocker = fakeDocker(calls, (args) => {
      if (args[0] === 'run' && !args.includes('--network')) {
        return { status: 1, stderr: 'npm ERR! install failed\n' };
      }
      return undefined;
    });
    const result = runMain(['--tarball', tempTarball], {
      docker: failingDocker,
    });
    expect(result.code).toBe(1);
    expect(result.exitCode).toBe(1);
    expectContains(result.errors[0] ?? '', [
      `[alpine ${ALPINE_REF}]`,
      'phase=install',
      'status=1',
      'npm ERR! install failed',
    ]);
    const created = calls.find(
      (args) => args[0] === 'volume' && args[1] === 'create',
    );
    expect(calls).toContainEqual(['volume', 'rm', '-f', created?.[2]]);
  });

  it('returns process exit codes 2 and 1 from the real CLI entry', () => {
    const usage = spawnSync(process.execPath, [scriptPath], {
      encoding: 'utf8',
    });
    expect(usage.status).toBe(2);
    expect(usage.stderr).toContain(
      'Usage: node scripts/container-smoke.mjs --tarball <path>',
    );
    const missing = spawnSync(
      process.execPath,
      [scriptPath, '--tarball', path.join(tempDir, 'missing.tgz')],
      { encoding: 'utf8' },
    );
    expect(missing.status).toBe(1);
    expect(missing.stderr).toContain('tarball not found');
  });
});

describe('fixture cases', () => {
  it('pins the three frozen fixtures with expected status, counts and markers', () => {
    expect(FIXTURE_CASES).toEqual([
      {
        id: 'legacy-minimal',
        fixture: 'test/fixtures/legacy/minimal.json',
        marker: 'Minimal feature',
        expected: {
          status: 'passed',
          features: 1,
          scenarios: {
            total: 1,
            passed: 1,
            failed: 0,
            skipped: 0,
            pending: 0,
            undefined: 0,
            ambiguous: 0,
            unknown: 0,
          },
        },
      },
      {
        id: 'messages-all-statuses',
        fixture: 'test/fixtures/messages/all-statuses.ndjson',
        marker: 'All statuses',
        expected: {
          status: 'failed',
          features: 1,
          scenarios: {
            total: 6,
            passed: 1,
            failed: 1,
            skipped: 1,
            pending: 1,
            undefined: 1,
            ambiguous: 1,
            unknown: 0,
          },
        },
      },
      {
        id: 'junit-basic',
        fixture: 'test/fixtures/junit/basic.xml',
        marker: 'checkout',
        expected: {
          status: 'failed',
          features: 2,
          scenarios: {
            total: 4,
            passed: 2,
            failed: 1,
            skipped: 1,
            pending: 0,
            undefined: 0,
            ambiguous: 0,
            unknown: 0,
          },
        },
      },
    ]);
  });

  it('uses only existing frozen fixtures under test/fixtures', () => {
    expect(FIXTURE_CASES).toHaveLength(3);
    for (const entry of FIXTURE_CASES) {
      expect(entry.fixture).toMatch(/^test\/fixtures\//);
      expect(
        existsSync(path.join(repoRoot, entry.fixture)),
        entry.fixture,
      ).toBe(true);
    }
  });
});

describe('verifySummary', () => {
  it('accepts matching schema-2 summaries for every fixture case', () => {
    for (const entry of FIXTURE_CASES) {
      const summary = summaryFor(entry.expected);
      expect(
        () => verifySummary(entry.id, summary, entry.expected),
        entry.id,
      ).not.toThrow();
    }
  });

  it('fails with label and expected versus observed values on mismatches', () => {
    const expected = FIXTURE_CASES[0]!.expected;
    const base = summaryFor(expected);

    const statusMessage = thrownMessage(() =>
      verifySummary('legacy-minimal', { ...base, status: 'failed' }, expected),
    );
    expect(statusMessage).toContain('legacy-minimal');
    expect(statusMessage).toMatch(/expected/i);
    expect(statusMessage).toMatch(/observed/i);
    expect(statusMessage).toContain('passed');
    expect(statusMessage).toContain('failed');

    const featureSummary = cloneSummary(base);
    (featureSummary.counts as { features: number }).features = 2;
    const featureMessage = thrownMessage(() =>
      verifySummary('legacy-minimal', featureSummary, expected),
    );
    expect(featureMessage).toContain('legacy-minimal');
    expect(featureMessage).toMatch(/features?/i);
    expect(featureMessage).toMatch(/expected/i);
    expect(featureMessage).toMatch(/observed/i);
    expect(featureMessage).toMatch(/1/);
    expect(featureMessage).toMatch(/2/);

    const countSummary = setScenarioCount(cloneSummary(base), 'passed', 2);
    const countMessage = thrownMessage(() =>
      verifySummary('legacy-minimal', countSummary, expected),
    );
    expect(countMessage).toMatch(/passed/i);
    expect(countMessage).toMatch(/expected/i);
    expect(countMessage).toMatch(/observed/i);
    expect(countMessage).toMatch(/1/);
    expect(countMessage).toMatch(/2/);

    const keys: Array<keyof ScenarioCounts> = [
      'total',
      'passed',
      'failed',
      'skipped',
      'pending',
      'undefined',
      'ambiguous',
      'unknown',
    ];
    for (const key of keys) {
      const mutated = setScenarioCount(
        cloneSummary(base),
        key,
        expected.scenarios[key] + 1,
      );
      expect(
        () => verifySummary('legacy-minimal', mutated, expected),
        key,
      ).toThrow(/\S/);
    }
  });

  it('rejects wrong schema, missing counts and non-object summaries', () => {
    const expected = FIXTURE_CASES[0]!.expected;
    const base = summaryFor(expected);
    const schemaSummary = { ...base, schemaVersion: 1 };
    const message = thrownMessage(() =>
      verifySummary('legacy-minimal', schemaSummary, expected),
    );
    expect(message).toContain('legacy-minimal');
    expect(message).toMatch(/schema/i);
    expect(message).toMatch(/expected/i);
    expect(message).toMatch(/observed/i);
    expect(message).toMatch(/2/);
    expect(message).toMatch(/1/);

    const noSchema = cloneSummary(base);
    Reflect.deleteProperty(noSchema, 'schemaVersion');
    expect(() => verifySummary('legacy-minimal', noSchema, expected)).toThrow(
      /schema/i,
    );

    const stringSchema = { ...base, schemaVersion: '2' };
    expect(() =>
      verifySummary('legacy-minimal', stringSchema, expected),
    ).toThrow(/\S/);

    const noCounts = cloneSummary(base);
    Reflect.deleteProperty(noCounts, 'counts');
    expect(() => verifySummary('legacy-minimal', noCounts, expected)).toThrow(
      /\S/,
    );

    const missingKey = cloneSummary(base);
    const scenarios = (
      missingKey.counts as { scenarios: Record<string, number> }
    ).scenarios;
    Reflect.deleteProperty(scenarios, 'passed');
    expect(() => verifySummary('legacy-minimal', missingKey, expected)).toThrow(
      /\S/,
    );

    for (const summary of [null, 'summary', []]) {
      expect(() => verifySummary('legacy-minimal', summary, expected)).toThrow(
        /\S/,
      );
    }
  });
});

describe('script source contract', () => {
  it('imports only node built-ins', () => {
    const source = readFileSync(scriptPath, 'utf8');
    const specifiers = [
      ...source.matchAll(/(?:from|import)\s*['"]([^'"]+)['"]/g),
      ...source.matchAll(/\bimport\(\s*['"]([^'"]+)['"]\s*\)/g),
      ...source.matchAll(/\brequire\(\s*['"]([^'"]+)['"]\s*\)/g),
    ].map((match) => match[1] ?? '');
    expect(specifiers.length).toBeGreaterThan(0);
    for (const specifier of specifiers) {
      expect(specifier, specifier).toMatch(/^node:/);
    }
  });

  it('never references PDF, Playwright or browser engines and includes the fail-on check', () => {
    const source = readFileSync(scriptPath, 'utf8');
    expect(source).not.toMatch(/--pdf/i);
    expect(source).not.toMatch(/playwright/i);
    expect(source).not.toMatch(/\bchromium\b/i);
    expect(source).not.toMatch(/\bbrowser\b/i);
    expect(source).not.toMatch(/\bwebkit\b/i);
    expect(source).not.toMatch(/\bfirefox\b/i);
    for (const token of [
      '--fail-on failed',
      'set +e',
      'code=$?',
      '-eq 3',
      '--network',
    ]) {
      expect(source, token).toContain(token);
    }
    expect(source).toMatch(/\bfinally\b/);
  });
});

describe('container smoke workflow contract', () => {
  it('triggers only on push to main and workflow_dispatch with least-privilege permissions', () => {
    const workflow = readText('.github/workflows/container-smoke.yml');
    expect(workflow).toMatch(/^name: Container smoke\s*$/m);
    expect(workflowKeys(workflow)).toEqual([
      'name',
      'on',
      'permissions',
      'concurrency',
      'jobs',
    ]);
    const triggers = parseTriggers(workflow);
    expect(triggers.map((trigger) => trigger.name).sort()).toEqual([
      'push',
      'workflow_dispatch',
    ]);
    const push = triggers.find((trigger) => trigger.name === 'push');
    expect(push?.branches).toEqual(['main']);
    expect(triggers.flatMap((trigger) => trigger.crons)).toEqual([]);
    for (const forbidden of [
      'schedule',
      'pull_request',
      'pull_request_target',
    ]) {
      expect(
        triggers.map((trigger) => trigger.name),
        forbidden,
      ).not.toContain(forbidden);
    }
    expect(workflow).not.toMatch(/^\s*schedule:/m);
    expect(workflow).not.toMatch(/\bpull_request_target\b/);
    expect(permissionMap(topPermissionBlock(workflow))).toEqual({
      contents: 'read',
    });
    expect(workflow.slice(0, workflow.search(/^jobs:/m))).not.toMatch(
      /id-token|attestations|security-events|contents:\s*write/,
    );
    expect(parseConcurrency(workflow)).toEqual({
      group: 'container-smoke-${{ github.ref }}',
      cancel: 'true',
    });
    expect(workflow).not.toMatch(/\bsecrets\b|NPM_TOKEN|NODE_AUTH_TOKEN/);
    expect(workflow).not.toContain('continue-on-error');
    expect(workflow).not.toContain('|| true');
    expect(workflow).not.toMatch(/--pdf|playwright|chromium|browser/i);
  });

  it('has one bounded Ubuntu job that checks the package before the quoted smoke command', () => {
    const workflow = readText('.github/workflows/container-smoke.yml');
    const jobs = parseJobs(workflow);
    expect(jobs.map((job) => job.id)).toEqual(['container-smoke']);
    const job = jobs[0];
    if (!job) throw new Error('expected container-smoke job');
    expect(job.runsOn).toEqual(['ubuntu-latest']);
    expect(workflow).toMatch(/^ {4}timeout-minutes:[ \t]*[1-9]\d*[ \t]*$/m);
    expect(jobPermissionBlock(workflow, job)).toBeNull();
    const steps = job.steps;
    const usesSteps = steps.filter((step) => step.uses !== null);
    expect(usesSteps.map((step) => step.uses)).toEqual([
      'actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1',
      'actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce',
    ]);
    expect(actionUses(workflow).map((line) => line.trim().slice(8))).toEqual([
      'actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1',
      'actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce # v7.2.0',
    ]);
    const checkout = usesSteps.find((step) =>
      step.uses?.startsWith('actions/checkout@'),
    );
    expect(checkout?.persistCredentialsFalse).toBe(true);
    expect(workflow).toMatch(/^[ \t]+node-version:[ \t]*22[ \t]*$/m);
    expect(workflow).toMatch(
      /^[ \t]+package-manager-cache:[ \t]*false[ \t]*$/m,
    );
    const runs = steps
      .map((step) => step.run)
      .filter((run): run is string => run !== null && run !== '');
    expect(runs).toEqual([
      'npm ci',
      'TOLKIRA_PACK_DIR=/tmp/pack npm run package:check',
      `echo "TOLKIRA_VERSION=$(node -p "require('./package.json').version")" >> "$GITHUB_ENV"`,
      'node scripts/container-smoke.mjs --tarball "/tmp/pack/tolkira-$TOLKIRA_VERSION.tgz"',
    ]);
    expect(workflow).not.toMatch(BARE_TARBALL);
    expect(
      scanWorkflow('.github/workflows/container-smoke.yml', workflow).map(
        (violation) => formatViolation(violation),
      ),
    ).toEqual([]);
  });

  it('runs the release container smoke after digest recording and before SBOM and upload', () => {
    const release = readText('.github/workflows/release.yml');
    const jobs = parseJobs(release);
    expect(jobs.map((job) => job.id)).toEqual([
      'gate-linux',
      'gate-macos',
      'package',
      'attest',
      'publish',
    ]);
    const packageJob = jobs.find((job) => job.id === 'package');
    if (!packageJob) throw new Error('expected release package job');
    const smokeCommand =
      'node scripts/container-smoke.mjs --tarball "/tmp/pack/tolkira-$TOLKIRA_VERSION.tgz"';
    const steps = packageJob.steps;
    const smokeIndexes = steps.flatMap((step, index) =>
      step.run === smokeCommand ? [index] : [],
    );
    expect(smokeIndexes).toHaveLength(1);
    const smokeIndex = smokeIndexes[0] ?? -1;
    const digestIndex = steps.findIndex((step) =>
      step.run?.includes('sha256sum "tolkira-$TOLKIRA_VERSION.tgz"'),
    );
    const sbomIndex = steps.findIndex((step) =>
      step.run?.includes('npm sbom --sbom-format cyclonedx'),
    );
    const uploadIndex = steps.findIndex((step) =>
      step.uses?.startsWith('actions/upload-artifact@'),
    );
    expect(digestIndex, 'digest step').toBeGreaterThanOrEqual(0);
    expect(sbomIndex, 'SBOM step').toBeGreaterThanOrEqual(0);
    expect(uploadIndex, 'upload step').toBeGreaterThanOrEqual(0);
    expect(smokeIndex).toBeGreaterThan(digestIndex);
    expect(smokeIndex).toBeLessThan(sbomIndex);
    expect(smokeIndex).toBeLessThan(uploadIndex);
    expect(packageJob.block).not.toMatch(
      /\bsecrets\b|NPM_TOKEN|NODE_AUTH_TOKEN|id-token|attestations|continue-on-error|\|\| true/,
    );
    expect(permissionMap(jobPermissionBlock(release, packageJob))).toEqual({
      contents: 'read',
    });
    expect(
      packageJob.steps
        .filter((step) => step.uses !== null)
        .map((step) => step.uses),
    ).toEqual([
      'actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1',
      'actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce',
      'actions/upload-artifact@cf430e030ddbb5b0abf93d22962f4752f3646cd9',
      'actions/upload-artifact@cf430e030ddbb5b0abf93d22962f4752f3646cd9',
    ]);
    expect([...new Set(actionNames(release))].sort()).toEqual([
      'actions/attest',
      'actions/checkout',
      'actions/download-artifact',
      'actions/setup-node',
      'actions/upload-artifact',
    ]);
    expect(
      [...release.matchAll(/secrets\.([A-Za-z0-9_]+)/g)].map(
        (match) => match[1],
      ),
    ).toEqual(['NPM_TOKEN']);
    expect(release).not.toMatch(BARE_TARBALL);
    expect(smokeCommand).not.toMatch(/--pdf|playwright|chromium|browser/i);
  });
});

describe('documentation contract', () => {
  it('documents the workflow, script, pins, scope and local run in docs/CI.md', () => {
    const section = sectionAfter(
      readText('docs/CI.md'),
      'Container install smoke',
    );
    expect(
      section.length,
      '## Container install smoke section',
    ).toBeGreaterThan(0);
    for (const token of [
      '.github/workflows/container-smoke.yml',
      'scripts/container-smoke.mjs',
      '--network none',
      'workflow_dispatch',
      'B-073',
      'package',
      'Docker',
      'TOLKIRA_PACK_DIR=/tmp/pack npm run package:check',
    ]) {
      expect(section, token).toContain(token);
    }
    expect(section).toMatch(/pull[ _]requests?|\bPRs?\b/i);
    expect(section).toMatch(/schedule/i);
    for (const image of PINNED_IMAGES) {
      expect(section, image.id).toContain(image.ref);
    }
    expect(section).toMatch(
      /node scripts\/container-smoke\.mjs --tarball "\/tmp\/pack\/tolkira-/,
    );
    expect(section).toMatch(/push[^.]{0,100}main/i);
    expect(section).toMatch(
      /release[^.]{0,200}package|package[^.]{0,200}release/i,
    );
    expect(section).toMatch(/non-PDF|no PDF/i);
    expect(section).toMatch(
      /no[- ](?:browser|Chromium)|non-browser|without (?:a )?browser/i,
    );
    expect(section).toMatch(/Linux/i);
    expect(section).toMatch(/WSL|Docker Desktop/i);
    expect(section).toMatch(
      /unit tests[^.]{0,140}(?:never|do not|don't)[^.]{0,40}Docker/i,
    );
  });

  it('records the dated Container smoke limitation row in docs/LIMITATIONS.md', () => {
    const row = tableRow(readText('docs/LIMITATIONS.md'), 'Container smoke');
    expect(row, '| Container smoke | row').not.toBe('');
    expect(row).toMatch(/\b\d{4}-\d{2}-\d{2}\b/);
    expect(row).toContain('node:22-alpine');
    expect(row).toContain('node:22-slim');
    expect(row).toContain('musl');
    expect(row).toContain('legacy');
    expect(row).toContain('Messages');
    expect(row).toContain('JUnit');
    expect(row).toMatch(/no[^.]{0,60}PDF/i);
    expect(row).toContain('Chromium');
    expect(row).toContain('browser');
    expect(row).toMatch(/no[^.]{0,60}native binary/i);
    expect(row).toMatch(
      /no[^.]{0,80}(?:other )?(?:Node|image)[^.]{0,80}claim/i,
    );
    expect(row).toMatch(
      /no[^.]{0,80}general[^.]{0,60}(?:Alpine|musl)[^.]{0,80}support/i,
    );
  });

  it('documents the standalone workflow and release package step in docs/ARCHITECTURE.md', () => {
    const toolchain = sectionAfter(
      readText('docs/ARCHITECTURE.md'),
      'Toolchain',
    );
    expect(toolchain).toContain('.github/workflows/container-smoke.yml');
    expect(toolchain).toContain('scripts/container-smoke.mjs');
    const bullets = toolchain.split(/\n(?=- )/);
    const workflowBullet =
      bullets.find((bullet) =>
        bullet.includes('.github/workflows/container-smoke.yml'),
      ) ?? '';
    expect(workflowBullet).toMatch(/container[ -]smoke/i);
    expect(workflowBullet).toMatch(/push[^.]{0,100}main/i);
    expect(workflowBullet).toContain('workflow_dispatch');
    expect(workflowBullet).toMatch(
      /no[^.]{0,80}(?:pull requests?|PR\b)|without[^.]{0,80}(?:pull requests?|PR\b)/i,
    );
    const releaseBullet =
      bullets.find(
        (bullet) =>
          bullet.includes('scripts/container-smoke.mjs') &&
          /release|package/i.test(bullet),
      ) ?? '';
    expect(releaseBullet).toMatch(
      /release[^.]{0,240}package|package[^.]{0,240}release/i,
    );
    expect(releaseBullet).toMatch(/after[^.]{0,160}digest/i);
    expect(releaseBullet).toMatch(/before[^.]{0,200}(?:SBOM|upload)/i);
  });

  it('names the container smoke release step in CONTRIBUTING.md and keeps the six-file sentence', () => {
    const contributing = readText('CONTRIBUTING.md');
    const releases = sectionAfter(contributing, 'Releases');
    expect(releases).toContain('scripts/container-smoke.mjs');
    const smokeSentence =
      sentencesOf(releases).find((sentence) =>
        /container[ -]smoke/i.test(sentence),
      ) ?? '';
    expect(smokeSentence).toMatch(/container[ -]smoke/i);
    expect(smokeSentence).toMatch(/after[^.]{0,200}digest/i);
    expect(smokeSentence).toMatch(/before[^.]{0,200}(?:SBOM|upload)/i);
    expect(contributing).toMatch(
      /six\s+`?test\/tooling\/workflow-config\*\.test\.ts`?\s+files/i,
    );
  });
});
