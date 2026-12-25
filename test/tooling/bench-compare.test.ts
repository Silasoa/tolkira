import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import {
  link,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  stat,
  symlink,
  writeFile,
} from 'node:fs/promises';
import os, { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import * as fsp from 'node:fs/promises';
import type {
  BaselineDocument,
  BrowserEntry,
  EvaluatedTool,
  FixtureEntry,
  FixtureSize,
  GenerationEntry,
  ReportDocument,
} from '../../scripts/bench-compare-contract.mjs';
import {
  COMPETITOR_PACKAGES,
  REFERENCE_HOST,
  REFERENCE_TARGETS,
  buildFixtureData,
  competitorKeysFor,
  currentFixtureHost,
  deriveTargets,
  ensureCompetitors,
  ensureFixtures,
  evaluateTargets,
  exitCodeForEvaluation,
  generationEntry,
  guardHost,
  median,
  parseArgv,
  range,
  readCompetitorVersions,
  resolveRunConfig,
  resolveSelectedToolKeys,
  sameIdentity,
  softwareMetadata,
  validateBaseline,
  validateBaselineInvocation,
  writeResultsJson,
  writeRunners,
} from '../../scripts/bench-compare-contract.mjs';
import { symlinkSupported } from '../helpers/fs-probes.js';
import { snapshotFile } from '../helpers/fs-snapshot.js';

vi.mock('node:fs/promises', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:fs/promises')>();
  return {
    ...actual,
    open: vi.fn<typeof actual.open>(actual.open),
    readFile: vi.fn<typeof actual.readFile>(actual.readFile),
    stat: vi.fn<typeof actual.stat>(actual.stat),
  };
});

const repoRoot = fileURLToPath(new URL('../..', import.meta.url));
const benchScript = path.join(repoRoot, 'scripts', 'bench-compare.mjs');
const stressScript = path.join(repoRoot, 'scripts', 'stress.mjs');
const FILE_SYMLINKS = symlinkSupported('file');
let actualFs: typeof import('node:fs/promises');
const MIB = 2 ** 20;
const SIZES = [5000, 10000] as const satisfies readonly FixtureSize[];
const TIMEOUT_MS = 20_000;
const SPAWN_TEST_TIMEOUT_MS = 30_000;
const TOOLS = [
  'tolkira-messages',
  'tolkira-legacy',
] as const satisfies readonly EvaluatedTool[];

const WALLS: Record<string, number[]> = {
  '5000:tolkira-messages': [589.6, 800, 850.5, 900, 1170.6],
  '5000:tolkira-legacy': [558.9, 900, 1156.0, 1200, 1667.2],
  '10000:tolkira-messages': [1000.0, 1005, 1008.5, 1200, 1462.2],
  '10000:tolkira-legacy': [989.4, 1000, 1033.9, 1100, 1163.3],
};
const RSS_MIB: Record<string, number[]> = {
  '5000:tolkira-messages': [305.1, 305.5, 305.8, 307.0, 307.5],
  '5000:tolkira-legacy': [297.6, 300, 309.0, 309.4, 309.6],
  '10000:tolkira-messages': [262.0, 400, 447.5, 450.0, 454.0],
  '10000:tolkira-legacy': [493.2, 493.3, 493.4, 493.7, 493.9],
};
const LOADS: Record<string, number[]> = {
  '5000:tolkira-messages': [1572.7, 1575, 1582.9, 1640, 1665.0],
  '5000:tolkira-legacy': [1604.0, 1610, 1621.2, 1650, 1673.6],
  '10000:tolkira-messages': [4463.8, 4670, 4709.0, 4800, 5010.2],
  '10000:tolkira-legacy': [4491.6, 4550, 4587.8, 4700, 5092.1],
};
const EXPECTED_RSS_MIB: Record<string, number> = {
  '5000:tolkira-messages': 230,
  '5000:tolkira-legacy': 340,
  '10000:tolkira-messages': 336,
  '10000:tolkira-legacy': 543,
};

let tempRoot = '';
beforeAll(async () => {
  tempRoot = await mkdtemp(path.join(tmpdir(), 'tolkira-bench-fast-'));
});
beforeEach(async () => {
  actualFs =
    await vi.importActual<typeof import('node:fs/promises')>(
      'node:fs/promises',
    );
  vi.mocked(fsp.open).mockReset().mockImplementation(actualFs.open);
  vi.mocked(fsp.readFile).mockReset().mockImplementation(actualFs.readFile);
  vi.mocked(fsp.stat).mockReset().mockImplementation(actualFs.stat);
});
afterAll(async () => {
  if (tempRoot.length > 0) {
    await rm(tempRoot, { recursive: true, force: true });
  }
});

let tempCounter = 0;
function uniqueDir(name: string): string {
  tempCounter += 1;
  return path.join(tempRoot, `${name}-${tempCounter}`);
}

function makeBrowser(loads: number[], externalRequests = 0) {
  const samples = loads.map((load, index) => ({
    fcp: 100 + index,
    domContentLoaded: 200 + index,
    load,
    heap: 1024 + index,
    nodes: 100,
    requests: 1,
  }));
  return {
    externalRequests,
    fcp: range(samples.map((sample) => sample.fcp)),
    domContentLoaded: range(samples.map((sample) => sample.domContentLoaded)),
    load: range(samples.map((sample) => sample.load)),
    heap: range(samples.map((sample) => sample.heap)),
    requests: median(samples.map((sample) => sample.requests)),
    nodes: median(samples.map((sample) => sample.nodes)),
    samples,
  };
}

function makeBaseline(): BaselineDocument {
  const fixtures: FixtureEntry[] = SIZES.map((size) => ({
    total: size,
    counts: {
      features: Math.ceil(size / 10),
      scenarios: size,
      steps: size * 3,
      attachments: size / 25,
    },
    sha256: {
      messages: REFERENCE_TARGETS[`${size}:tolkira-messages`].fixtureSha256,
      legacy: REFERENCE_TARGETS[`${size}:tolkira-legacy`].fixtureSha256,
    },
  }));
  const generation = {
    5000: {},
    10000: {},
  } as Record<FixtureSize, Record<EvaluatedTool, GenerationEntry>>;
  const browser = {
    5000: {},
    10000: {},
  } as Record<FixtureSize, Record<EvaluatedTool, BrowserEntry>>;
  for (const size of SIZES) {
    for (const tool of TOOLS) {
      const key = `${size}:${tool}` as const;
      const format = tool === 'tolkira-messages' ? 'messages' : 'legacy';
      const reportSha256 = REFERENCE_TARGETS[key].reportSha256;
      const wallSamples = WALLS[key] ?? [];
      const rssSamples = (RSS_MIB[key] ?? []).map((value) =>
        Math.round(value * MIB),
      );
      const loads = LOADS[key] ?? [];
      generation[size][tool] = {
        label: tool,
        format,
        runs: wallSamples.map((wallMs, index) => ({
          wallMs,
          peakRss: rssSamples[index] ?? 0,
          exitCode: 0,
          bytes: { total: 10_000_000, entryBytes: 10_000_000, files: 1 },
          sha256: reportSha256,
        })),
        wallMs: range(wallSamples),
        peakRss: range(rssSamples),
        reportSha256,
      };
      browser[size][tool] = makeBrowser(loads);
    }
  }
  return {
    protocol: {
      runs: 5,
      warmups: 1,
      viewport: [1440, 900],
      server:
        '127.0.0.1 static, Cache-Control: no-store, fresh browser context per load',
    },
    selectedTools: [...TOOLS],
    software: {
      ...REFERENCE_HOST,
      tolkira: '0.7.1',
      commit: 'eee6e6d703e25853cb90056d8395abe80b192bd3',
      tools: { tolkira: '0.7.1' },
    },
    fixtures,
    generation,
    browser,
  };
}

function makeReport(baseline: BaselineDocument): ReportDocument {
  const generation = {
    5000: {},
    10000: {},
  } as Record<FixtureSize, Record<EvaluatedTool, GenerationEntry>>;
  const browser = {
    5000: {},
    10000: {},
  } as Record<FixtureSize, Record<EvaluatedTool, BrowserEntry>>;
  for (const size of SIZES) {
    for (const tool of TOOLS) {
      const reportSha256 = baseline.generation[size][tool].reportSha256 ?? '';
      generation[size][tool] = {
        runs: Array.from({ length: 5 }, () => ({
          wallMs: 50,
          peakRss: 50 * MIB,
          exitCode: 0,
          sha256: reportSha256,
        })),
        reportSha256,
      };
      browser[size][tool] = makeBrowser([50, 51, 52, 53, 54]);
    }
  }
  return {
    software: {
      ...baseline.software,
      commit: '1aac2c9fde5ca7834c25e32bb48cfcb771ea048f',
    },
    fixtures: structuredClone(baseline.fixtures),
    generation,
    browser,
  };
}

function usageFailure(run: () => unknown): Error & { exitCode?: number } {
  try {
    run();
  } catch (error) {
    expect(error).toBeInstanceOf(Error);
    const usage = error as Error & { exitCode?: number };
    expect(usage.exitCode).toBe(2);
    return usage;
  }
  throw new Error('expected a usage error');
}

function runScript(args: string[]) {
  const result = spawnSync(process.execPath, [benchScript, ...args], {
    cwd: repoRoot,
    encoding: 'utf8',
    timeout: TIMEOUT_MS,
  });
  return {
    status: result.status,
    stdout: result.stdout ?? '',
    stderr: result.stderr ?? '',
    error: result.error,
  };
}

describe('bench-compare arguments and selection', () => {
  it('parses flags, sizes, workdir, out and baseline paths', () => {
    expect(parseArgv(['--only=tolkira-messages', '--skip-browser'])).toEqual({
      only: 'tolkira-messages',
      'skip-browser': true,
    });
    const config = resolveRunConfig({
      sizes: '5000,10000',
      runs: '5',
      warmup: '1',
      workdir: path.join(tempRoot, 'work'),
      out: path.join(tempRoot, 'results', 'bench.json'),
      baseline: path.join(tempRoot, 'base.json'),
    });
    expect(config.sizes).toEqual([5000, 10000]);
    expect(config.runs).toBe(5);
    expect(config.warmups).toBe(1);
    expect(config.workdir).toBe(path.resolve(tempRoot, 'work'));
    expect(config.out).toBe(path.join(config.workdir, 'out'));
    expect(config.fixtures).toBe(path.join(config.workdir, 'fixtures'));
    expect(config.runners).toBe(path.join(config.workdir, 'runners'));
    expect(config.results).toBe(
      path.resolve(tempRoot, 'results', 'bench.json'),
    );
    expect(config.baselinePath).toBe(path.resolve(tempRoot, 'base.json'));
    const defaults = resolveRunConfig({});
    expect(defaults.sizes).toEqual([123, 2000, 5000]);
    expect(defaults.runs).toBe(5);
    expect(defaults.warmups).toBe(1);
    expect(defaults.results).toBeNull();
    expect(defaults.baselinePath).toBeNull();
  });

  it('resolves explicit, default, empty and unknown tool selections', () => {
    expect(resolveSelectedToolKeys({})).toEqual([
      'tolkira-messages',
      'tolkira-legacy',
      'ochf',
      'chr',
      'mchr',
    ]);
    expect(
      resolveSelectedToolKeys({
        only: ' tolkira-messages, tolkira-legacy ',
      }),
    ).toEqual(['tolkira-messages', 'tolkira-legacy']);
    expect(() => resolveSelectedToolKeys({ only: ' ,, ' })).toThrow(
      /--only requires at least one tool key/,
    );
    const unknown = usageFailure(() =>
      resolveSelectedToolKeys({ only: 'tolkira-messages,nope' }),
    );
    expect(unknown.message).toBe(
      'bench-compare: Unknown tool key in --only: nope',
    );
    const arg = usageFailure(() => parseArgv(['not-a-flag']));
    expect(arg.message).toBe('bench-compare: Unknown argument: not-a-flag');
    expect(unknown.exitCode).toBe(2);
  });

  it('canonicalises duplicate and reordered --only keys and tool metadata order', () => {
    const canonical = resolveSelectedToolKeys({
      only: 'tolkira-messages,tolkira-legacy,ochf,chr,mchr',
    });
    const duplicated = resolveSelectedToolKeys({
      only: 'mchr, ochf, mchr, tolkira-messages, chr, tolkira-legacy, ochf',
    });
    expect(duplicated).toEqual(canonical);
    expect(duplicated).toEqual([
      'tolkira-messages',
      'tolkira-legacy',
      'ochf',
      'chr',
      'mchr',
    ]);
    expect(competitorKeysFor(duplicated)).toEqual(['ochf', 'chr', 'mchr']);
    expect(competitorKeysFor(duplicated)).toEqual(competitorKeysFor(canonical));

    const metadataFor = (keys: readonly string[]) => {
      const tools: Record<string, string> = { tolkira: '0.7.1' };
      for (const key of competitorKeysFor(keys)) {
        const packageName = COMPETITOR_PACKAGES[key];
        if (packageName !== undefined) tools[packageName] = '1.0.0';
      }
      return softwareMetadata({
        node: REFERENCE_HOST.node,
        npm: REFERENCE_HOST.npm,
        os: REFERENCE_HOST.os,
        platform: REFERENCE_HOST.platform,
        cpu: REFERENCE_HOST.cpu,
        cores: REFERENCE_HOST.cores,
        totalMemoryBytes: REFERENCE_HOST.totalMemoryBytes,
        playwright: REFERENCE_HOST.playwright,
        playwrightCore: REFERENCE_HOST.playwrightCore,
        chromium: REFERENCE_HOST.chromium,
        tolkira: '0.7.1',
        commit: 'eee6e6d703e25853cb90056d8395abe80b192bd3',
        tools,
      });
    };
    expect(metadataFor(duplicated)).toEqual(metadataFor(canonical));
    expect(Object.keys(metadataFor(duplicated).tools)).toEqual([
      'tolkira',
      '@cucumber/html-formatter',
      'cucumber-html-reporter',
      'multiple-cucumber-html-reporter',
    ]);
  });

  it('supports mixed selections and keeps Tolkira-only competitor-free', async () => {
    expect(competitorKeysFor(['tolkira-messages', 'tolkira-legacy'])).toEqual(
      [],
    );
    expect(
      competitorKeysFor(['tolkira-messages', 'ochf', 'tolkira-legacy', 'mchr']),
    ).toEqual(['ochf', 'mchr']);

    const calls: string[] = [];
    const deps = {
      readFileFn: async () => {
        calls.push('read');
        throw new Error('unexpected competitor package read');
      },
      spawnFn: () => {
        calls.push('spawn');
        throw new Error('unexpected competitor install');
      },
      mkdirFn: async () => {
        calls.push('mkdir');
      },
      writeFileFn: async () => {
        calls.push('writeFile');
      },
    };
    const workdir = path.join(tempRoot, 'no-competitor-workdir');
    const runnersDir = path.join(workdir, 'runners');
    const keys = resolveSelectedToolKeys({
      only: 'tolkira-messages,tolkira-legacy',
    });
    const competitorKeys = competitorKeysFor(keys);
    await ensureCompetitors(competitorKeys, { workdir }, deps);
    await writeRunners(competitorKeys, { workdir, runnersDir }, deps);
    expect(
      await readCompetitorVersions(competitorKeys, { workdir }, deps),
    ).toEqual({});
    expect(calls).toEqual([]);
  });
});

describe('bench-compare fixtures', () => {
  it('generates deterministic 5,000 and 10,000 fixtures with expected counts and hashes', () => {
    const current = currentFixtureHost();
    const referenceHost =
      process.platform === 'win32' &&
      process.arch === 'x64' &&
      process.version === REFERENCE_HOST.node &&
      `${os.version()} ${os.release()}` === REFERENCE_HOST.os;
    const fakeHost = {
      arch: 'fixture-arch',
      platform: 'fixture-platform',
      release: 'fixture-release',
      node: 'fixture-node',
    };
    const expectedLegacyBytes: Record<number, number> = {
      5000: 7_396_585,
      10000: 14_800_019,
    };
    const expectedMessagesBytes: Record<number, number> = {
      5000: 15_949_955,
      10000: 31_954_428,
    };
    for (const size of SIZES) {
      const first = buildFixtureData(size, current);
      const second = buildFixtureData(size, current);
      expect(second.messagesText).toBe(first.messagesText);
      expect(second.legacyText).toBe(first.legacyText);
      expect(second.sha256).toEqual(first.sha256);
      expect(first.counts).toEqual({
        features: Math.ceil(size / 10),
        scenarios: size,
        steps: size * 3,
        attachments: size / 25,
      });
      expect(first.legacyBytes).toBe(expectedLegacyBytes[size]);
      expect(first.sha256.legacy).toBe(
        REFERENCE_TARGETS[`${size}:tolkira-legacy`].fixtureSha256,
      );
      expect(first.sha256.messages).toMatch(/^[0-9a-f]{64}$/);
      if (referenceHost) {
        expect(first.messagesBytes).toBe(expectedMessagesBytes[size]);
        expect(first.sha256.messages).toBe(
          REFERENCE_TARGETS[`${size}:tolkira-messages`].fixtureSha256,
        );
      }

      const other = buildFixtureData(size, fakeHost);
      const meta = JSON.parse(other.messagesText.split('\n')[0] ?? '{}').meta;
      expect(meta.cpu.name).toBe(fakeHost.arch);
      expect(meta.os).toEqual({
        name: fakeHost.platform,
        version: fakeHost.release,
      });
      expect(meta.runtime).toEqual({
        name: 'node.js',
        version: fakeHost.node,
      });
      expect(other.sha256.legacy).toBe(first.sha256.legacy);
      expect(other.sha256.messages).not.toBe(first.sha256.messages);
    }
  });
});

describe('bench-compare host guard', () => {
  it('rejects non-Windows platforms before setup without probing PowerShell', () => {
    let probed = 0;
    const error = usageFailure(() =>
      guardHost({
        platform: 'linux',
        probe: () => {
          probed += 1;
          return { error: undefined, status: 0 };
        },
      }),
    );
    expect(error.message).toBe(
      'bench-compare: unsupported host: benchmark requires Windows/PowerShell (win32), got linux',
    );
    expect(probed).toBe(0);
  });

  it('rejects a missing or failing PowerShell probe and accepts a healthy one', () => {
    const missing = usageFailure(() =>
      guardHost({
        platform: 'win32',
        probe: () => ({ error: new Error('ENOENT'), status: null }),
      }),
    );
    expect(missing.message).toMatch(
      /PowerShell \(powershell\.exe\) is required/,
    );
    const failing = usageFailure(() =>
      guardHost({
        platform: 'win32',
        probe: () => ({ error: undefined, status: 1 }),
      }),
    );
    expect(failing.message).toMatch(
      /PowerShell \(powershell\.exe\) is required/,
    );
    let probed = 0;
    expect(() =>
      guardHost({
        platform: 'win32',
        probe: () => {
          probed += 1;
          return { error: undefined, status: 0 };
        },
      }),
    ).not.toThrow();
    expect(probed).toBe(1);
  });
});

describe('bench-compare baseline validation', () => {
  it('accepts the recorded baseline shape and host identity matching', () => {
    const baseline = makeBaseline();
    expect(() => validateBaseline(baseline)).not.toThrow();
    expect(sameIdentity(baseline.software, REFERENCE_HOST)).toBe(true);
    expect(
      sameIdentity({ ...baseline.software, node: 'v22.0.0' }, REFERENCE_HOST),
    ).toBe(false);
    expect(
      sameIdentity({ ...baseline.software, cpu: undefined }, REFERENCE_HOST),
    ).toBe(false);
  });

  it('requires exact fixture counts and finite non-negative numbers', () => {
    const mutations: Array<{
      name: string;
      mutate: (baseline: ReturnType<typeof makeBaseline>) => void;
      message: RegExp;
    }> = [];
    for (const size of SIZES) {
      const fixture = (baseline: ReturnType<typeof makeBaseline>) =>
        baseline.fixtures.find((item) => item.total === size);
      for (const [field, expected] of [
        ['features', Math.ceil(size / 10)],
        ['scenarios', size],
        ['steps', size * 3],
        ['attachments', size / 25],
      ] as const) {
        mutations.push({
          name: `${size} wrong counts.${field}`,
          mutate: (baseline) => {
            const target = fixture(baseline);
            if (target) target.counts[field] = expected + 1;
          },
          message: new RegExp(`counts\\.${field} must be ${expected}`),
        });
        mutations.push({
          name: `${size} negative counts.${field}`,
          mutate: (baseline) => {
            const target = fixture(baseline);
            if (target) target.counts[field] = -1;
          },
          message: new RegExp(`missing counts\\.${field}`),
        });
      }
    }
    mutations.push(
      {
        name: 'negative wallMs',
        mutate: (baseline) => {
          const run = baseline.generation[5000]['tolkira-messages'].runs[0]!;
          run.wallMs = -1;
        },
        message: /missing run metrics/,
      },
      {
        name: 'NaN peakRss',
        mutate: (baseline) => {
          const run = baseline.generation[5000]['tolkira-messages'].runs[0]!;
          run.peakRss = Number.NaN;
        },
        message: /missing run metrics/,
      },
      {
        name: 'infinite wallMs',
        mutate: (baseline) => {
          const run = baseline.generation[10000]['tolkira-legacy'].runs[1]!;
          run.wallMs = Number.POSITIVE_INFINITY;
        },
        message: /missing run metrics/,
      },
      {
        name: 'negative browser sample',
        mutate: (baseline) => {
          const sample = baseline.browser[5000]['tolkira-messages'].samples[0]!;
          sample.load = -1;
        },
        message: /missing metrics or 5 samples/,
      },
      {
        name: 'NaN browser heap',
        mutate: (baseline) => {
          const sample = baseline.browser[10000]['tolkira-legacy'].samples[2]!;
          sample.heap = Number.NaN;
        },
        message: /missing metrics or 5 samples/,
      },
      {
        name: 'negative externalRequests',
        mutate: (baseline) => {
          baseline.browser[5000]['tolkira-messages'].externalRequests = -1;
        },
        message: /externalRequests must be 0/,
      },
    );
    for (const { name, mutate, message } of mutations) {
      const baseline = makeBaseline();
      mutate(baseline);
      const error = usageFailure(() => validateBaseline(baseline));
      expect(error.message, name).toMatch(message);
    }
  });

  it('rejects malformed protocol, host, report hashes, browser metrics and sizes', () => {
    const cases: Array<{
      name: string;
      mutate: (baseline: ReturnType<typeof makeBaseline>) => void;
      message: RegExp;
    }> = [
      {
        name: 'runs',
        mutate: (baseline) => {
          baseline.protocol.runs = 4;
        },
        message: /protocol\.runs must be 5/,
      },
      {
        name: 'warmups',
        mutate: (baseline) => {
          baseline.protocol.warmups = 2;
        },
        message: /protocol\.warmups must be 1/,
      },
      {
        name: 'viewport',
        mutate: (baseline) => {
          baseline.protocol.viewport = [1440, 1080];
        },
        message: /viewport must be \[1440, 900\]/,
      },
      {
        name: 'server',
        mutate: (baseline) => {
          baseline.protocol.server = 'file:// report';
        },
        message: /protocol\.server must use 127\.0\.0\.1 with no-store/,
      },
      {
        name: 'host field',
        mutate: (baseline) => {
          baseline.software.npm = '';
        },
        message: /software\.npm/,
      },
      {
        name: 'tolkira version',
        mutate: (baseline) => {
          baseline.software.tolkira = '';
        },
        message: /software\.tolkira/,
      },
      {
        name: 'missing 10,000 fixture',
        mutate: (baseline) => {
          baseline.fixtures.pop();
        },
        message: /missing 10000-scenario fixture/,
      },
      {
        name: 'run count',
        mutate: (baseline) => {
          baseline.generation[5000]['tolkira-messages'].runs.pop();
        },
        message: /must contain 5 runs/,
      },
      {
        name: 'run hash',
        mutate: (baseline) => {
          baseline.generation[5000]['tolkira-messages'].runs[0]!.sha256 =
            '0'.repeat(64);
        },
        message: /report hashes differ/,
      },
      {
        name: 'browser result missing',
        mutate: (baseline) => {
          Reflect.deleteProperty(baseline.browser[10000], 'tolkira-legacy');
        },
        message: /missing browser result for 10000 tolkira-legacy/,
      },
    ];
    const extraCases = [
      {
        name: 'external requests',
        mutate: (baseline: ReturnType<typeof makeBaseline>) => {
          baseline.browser[10000]['tolkira-messages'].externalRequests = 1;
        },
        message: /externalRequests must be 0/,
      },
      {
        name: 'browser sample count',
        mutate: (baseline: ReturnType<typeof makeBaseline>) => {
          baseline.browser[10000]['tolkira-messages'].samples.pop();
        },
        message: /missing metrics or 5 samples/,
      },
      {
        name: 'reference fixture hash',
        mutate: (baseline: ReturnType<typeof makeBaseline>) => {
          const fixture = baseline.fixtures.find((item) => item.total === 5000);
          if (fixture) fixture.sha256.messages = 'a'.repeat(64);
        },
        message:
          /fixture SHA-256 does not match the recorded reference-host fingerprint/,
      },
    ];
    for (const { name, mutate, message } of [...cases, ...extraCases]) {
      const baseline = makeBaseline();
      mutate(baseline);
      const error = usageFailure(() => validateBaseline(baseline));
      expect(error.message, name).toMatch(message);
    }
  });

  it('validates --baseline invocation before setup', () => {
    const valid = {
      sizes: [5000, 10000],
      runs: 5,
      warmups: 1,
      selectedKeys: ['tolkira-messages', 'tolkira-legacy'],
    };
    expect(() => validateBaselineInvocation({}, valid)).not.toThrow();
    expect(() =>
      validateBaselineInvocation({ baseline: 'base.json' }, valid),
    ).not.toThrow();
    expect(
      usageFailure(() => validateBaselineInvocation({ baseline: true }, valid))
        .message,
    ).toMatch(/--baseline requires a JSON path/);
    expect(
      usageFailure(() =>
        validateBaselineInvocation(
          { baseline: 'base.json', 'skip-browser': true },
          valid,
        ),
      ).message,
    ).toMatch(/--skip-browser is not allowed with --baseline/);
    expect(
      usageFailure(() =>
        validateBaselineInvocation(
          { baseline: 'base.json' },
          { ...valid, runs: 4 },
        ),
      ).message,
    ).toMatch(/--runs=5 --warmup=1/);
    expect(
      usageFailure(() =>
        validateBaselineInvocation(
          { baseline: 'base.json' },
          { ...valid, sizes: [5000] },
        ),
      ).message,
    ).toMatch(/--sizes to include 5000 and 10000/);
    for (const selectedKeys of [['tolkira-messages'], ['tolkira-legacy']]) {
      expect(
        usageFailure(() =>
          validateBaselineInvocation(
            { baseline: 'base.json' },
            { ...valid, selectedKeys },
          ),
        ).message,
      ).toMatch(/--only to include both tolkira-messages and tolkira-legacy/);
    }
  });

  it(
    'exits 2 before setup for unknown tools, incomplete baseline selection and --skip-browser',
    () => {
      const unknownDir = uniqueDir('unknown-tool');
      const unknown = runScript(['--only=bogus', `--workdir=${unknownDir}`]);
      expect(unknown.error).toBeUndefined();
      expect(unknown.status).toBe(2);
      expect(unknown.stderr).toMatch(/Unknown tool key in --only: bogus/);
      expect(existsSync(unknownDir)).toBe(false);

      for (const only of ['tolkira-messages', 'tolkira-legacy']) {
        const dir = uniqueDir('baseline-selection');
        const result = runScript([
          '--sizes=5000,10000',
          `--only=${only}`,
          '--baseline=missing.json',
          `--workdir=${dir}`,
        ]);
        expect(result.error).toBeUndefined();
        expect(result.status, only).toBe(2);
        expect(result.stderr, only).toMatch(
          /--only to include both tolkira-messages and tolkira-legacy/,
        );
        expect(existsSync(dir), only).toBe(false);
      }

      const skipDir = uniqueDir('skip-browser');
      const skipped = runScript([
        '--baseline=missing.json',
        '--skip-browser',
        `--workdir=${skipDir}`,
      ]);
      expect(skipped.error).toBeUndefined();
      expect(skipped.status).toBe(2);
      expect(skipped.stderr).toMatch(
        /--skip-browser is not allowed with --baseline/,
      );
      expect(existsSync(skipDir)).toBe(false);

      const missingDir = uniqueDir('missing-baseline');
      const missing = runScript([
        '--sizes=5000,10000',
        '--only=tolkira-messages,tolkira-legacy',
        `--baseline=${path.join(tempRoot, 'absent-baseline.json')}`,
        `--workdir=${missingDir}`,
      ]);
      expect(missing.error).toBeUndefined();
      expect(missing.status).toBe(2);
      expect(missing.stderr).toMatch(/Cannot read baseline/);
      expect(existsSync(missingDir)).toBe(false);
    },
    SPAWN_TEST_TIMEOUT_MS,
  );
});

describe('bench-compare contract builders', () => {
  it('maps evaluation pass/fail to exit codes 0/1', () => {
    expect(exitCodeForEvaluation({ pass: true })).toBe(0);
    expect(exitCodeForEvaluation({ pass: false })).toBe(1);
    expect(exitCodeForEvaluation({})).toBe(1);
  });

  it('builds software metadata with built version, commit, pins and tool order', () => {
    const software = softwareMetadata({
      node: REFERENCE_HOST.node,
      npm: REFERENCE_HOST.npm,
      os: REFERENCE_HOST.os,
      platform: REFERENCE_HOST.platform,
      cpu: REFERENCE_HOST.cpu,
      cores: REFERENCE_HOST.cores,
      totalMemoryBytes: REFERENCE_HOST.totalMemoryBytes,
      playwright: REFERENCE_HOST.playwright,
      playwrightCore: REFERENCE_HOST.playwrightCore,
      chromium: REFERENCE_HOST.chromium,
      tolkira: '0.7.1',
      commit: 'c40431ebb10bc71d251c18ee61beaa388fe101f0',
      tools: {
        tolkira: '0.7.1',
        '@cucumber/html-formatter': '24.4.0',
      },
    });
    expect(software).toEqual({
      node: 'v26.15.1',
      npm: '10.8.2',
      os: 'Windows 11 Pro 10.0.26300',
      platform: 'win32 x64',
      cpu: 'AMD Ryzen 5 5600 6-Core Processor',
      cores: 12,
      totalMemoryBytes: 17099071488,
      playwright: '1.65.1',
      playwrightCore: '1.65.1',
      chromium: '159.0.8154.6',
      tolkira: '0.7.1',
      commit: 'c40431ebb10bc71d251c18ee61beaa388fe101f0',
      tools: {
        tolkira: '0.7.1',
        '@cucumber/html-formatter': '24.4.0',
      },
    });
    expect(Object.keys(software)).toEqual([
      'node',
      'npm',
      'os',
      'platform',
      'cpu',
      'cores',
      'totalMemoryBytes',
      'playwright',
      'playwrightCore',
      'chromium',
      'tolkira',
      'commit',
      'tools',
    ]);
    expect(sameIdentity(software, REFERENCE_HOST)).toBe(true);
  });

  it('builds generation entries with ranges and per-run report SHA-256', () => {
    const hash =
      '0f7e1b63df54d7576a96783f5c99efc63205896ce3a61ceb17f53cb48788fe72';
    const runs = [10, 20, 30, 40, 50].map((value, index) => ({
      wallMs: value,
      peakRss: 1000 + value,
      exitCode: 0,
      bytes: {
        total: 10_000 + value,
        entryBytes: 9_000 + value,
        files: index === 4 ? 2 : 99,
      },
      sha256: hash,
    }));
    const result = generationEntry({
      tool: { label: 'Tolkira (Messages)', format: 'messages' },
      entry: '/tmp/out/report.html',
      runs,
      trackSha: true,
    });
    expect(result.label).toBe('Tolkira (Messages)');
    expect(result.format).toBe('messages');
    expect(result.entry).toBe('/tmp/out/report.html');
    expect(result.runs).toBe(runs);
    expect(result.runs.map((run) => run.sha256)).toEqual([
      hash,
      hash,
      hash,
      hash,
      hash,
    ]);
    expect(result.reportSha256).toBe(hash);
    expect(result.wallMs).toEqual(range([10, 20, 30, 40, 50]));
    expect(result.peakRss).toEqual(range([1010, 1020, 1030, 1040, 1050]));
    expect(result.outputBytes).toEqual(
      range([10010, 10020, 10030, 10040, 10050]),
    );
    expect(result.entryBytes).toEqual(range([9010, 9020, 9030, 9040, 9050]));
    expect(result.files).toBe(2);

    const competitor = generationEntry({
      tool: { label: 'Official', format: 'messages' },
      entry: '/tmp/out/ochf.html',
      runs: runs.map(({ sha256: _sha256, ...run }) => run),
      trackSha: false,
    });
    expect('reportSha256' in competitor).toBe(false);
    expect(competitor.runs.every((run) => run.sha256 === undefined)).toBe(true);
  });
});

describe('bench-compare targets and evaluation', () => {
  it('derives whole-MiB RSS ceilings and sample-aware time ceilings', () => {
    const baseline = makeBaseline();
    for (const size of SIZES) {
      for (const tool of TOOLS) {
        const key = `${size}:${tool}` as const;
        const format = tool === 'tolkira-messages' ? 'messages' : 'legacy';
        const derived = deriveTargets({
          format,
          baselineGeneration: baseline.generation[size][tool],
          baselineBrowser: baseline.browser[size][tool],
        });
        expect(derived.peakRssBytes, key).toBe(
          (EXPECTED_RSS_MIB[key] ?? 0) * MIB,
        );
        expect(derived.wallMs, key).toBe(REFERENCE_TARGETS[key].wallMs);
        expect(derived.loadMs, key).toBe(REFERENCE_TARGETS[key].loadMs);
      }
    }
    // Explicit whole-MiB arithmetic for both sizes and formats.
    expect([230, 340, 336, 543].map((mib) => mib * MIB)).toEqual([
      241_172_480, 356_515_840, 352_321_536, 569_376_768,
    ]);
  });

  it('passes reference-host results below every embedded target', () => {
    const baseline = makeBaseline();
    const report = makeReport(baseline);
    const evaluation = evaluateTargets(report, baseline);
    expect(evaluation.failures).toEqual([]);
    expect(evaluation.pass).toBe(true);
    expect(evaluation.checks).toHaveLength(SIZES.length * TOOLS.length * 7);
    for (const check of evaluation.checks) {
      if (check.metric === 'peakRssBytes') {
        expect(check.target, `${check.size}:${check.tool}`).toBe(
          (EXPECTED_RSS_MIB[`${check.size}:${check.tool}`] ?? 0) * MIB,
        );
        expect(check.pass).toBe(true);
      }
      if (check.metric === 'externalRequests') {
        expect(check.observed).toBe(0);
        expect(check.pass).toBe(true);
      }
    }
  });

  it('uses relative same-host targets on a non-reference host', () => {
    const baseline = makeBaseline();
    baseline.software = { ...baseline.software, cpu: 'Other CPU' };
    for (const size of SIZES) {
      for (const tool of TOOLS) {
        baseline.generation[size][tool].runs = baseline.generation[size][
          tool
        ].runs.map(() => ({ wallMs: 100, peakRss: 100 * MIB }));
        baseline.browser[size][tool] = makeBrowser([100, 100, 100, 100, 100]);
      }
    }
    expect(() => validateBaseline(baseline)).not.toThrow();
    const report = makeReport(baseline);
    const evaluation = evaluateTargets(report, baseline);
    expect(evaluation.failures).toEqual([]);
    expect(evaluation.pass).toBe(true);
    for (const check of evaluation.checks) {
      if (check.metric === 'peakRssBytes') {
        // 1.1 * 100 MiB is 110.00000000000001 MiB in IEEE-754, so rounding up
        // to whole MiB gives 111 MiB; the message ceiling is exactly 75 MiB.
        const expected =
          check.tool === 'tolkira-messages' ? 75 * MIB : 111 * MIB;
        expect(check.target, `${check.size}:${check.tool}`).toBe(expected);
      }
      if (check.metric === 'wallMs' || check.metric === 'loadMs') {
        expect(check.target).toBe(Math.ceil(1.1 * 100));
      }
    }
  });

  it('fails for host mismatches, missed targets, report hashes and external requests', () => {
    const baseline = makeBaseline();

    const mismatched = makeReport(baseline);
    mismatched.software = { ...mismatched.software, cpu: 'Other CPU' };
    const hostResult = evaluateTargets(mismatched, baseline);
    expect(hostResult.pass).toBe(false);
    expect(hostResult.checks).toEqual([]);
    expect(hostResult.failures[0]).toMatch(
      /Host identity mismatch \(cpu\); a same-host pre-change baseline is required\./,
    );

    const slow = makeReport(baseline);
    slow.generation[10000]['tolkira-messages'].runs = Array.from(
      { length: 5 },
      () => ({
        wallMs: 2000,
        peakRss: 50 * MIB,
        sha256: REFERENCE_TARGETS['10000:tolkira-messages'].reportSha256,
      }),
    );
    const slowResult = evaluateTargets(slow, baseline);
    expect(slowResult.pass).toBe(false);
    expect(slowResult.failures.join('\n')).toMatch(/10000 tolkira-messages/);
    expect(
      slowResult.checks.find(
        (check) =>
          check.size === 10000 &&
          check.tool === 'tolkira-messages' &&
          check.metric === 'wallMs',
      ),
    ).toMatchObject({ observed: 2000, target: 1463, pass: false });

    const changedHashReport = makeReport(baseline);
    const changedHash = 'f'.repeat(64);
    changedHashReport.generation[5000]['tolkira-messages'].reportSha256 =
      changedHash;
    for (const run of changedHashReport.generation[5000]['tolkira-messages']
      .runs) {
      run.sha256 = changedHash;
    }
    const hashResult = evaluateTargets(changedHashReport, baseline);
    expect(hashResult.pass).toBe(false);
    expect(hashResult.failures.join('\n')).toMatch(
      /5000 tolkira-messages report SHA-256 does not match the baseline report/,
    );

    const nonDeterministic = makeReport(baseline);
    nonDeterministic.generation[5000]['tolkira-legacy'].runs[0]!.sha256 =
      '0'.repeat(64);
    const deterministicResult = evaluateTargets(nonDeterministic, baseline);
    expect(deterministicResult.pass).toBe(false);
    expect(deterministicResult.failures.join('\n')).toMatch(
      /report SHA-256 is missing or differs across runs/,
    );

    const external = makeReport(baseline);
    external.browser['5000']['tolkira-messages'].externalRequests = 1;
    const externalResult = evaluateTargets(external, baseline);
    expect(externalResult.pass).toBe(false);
    expect(
      externalResult.checks.find(
        (check) =>
          check.size === 5000 &&
          check.tool === 'tolkira-messages' &&
          check.metric === 'externalRequests',
      ),
    ).toMatchObject({ observed: 1, target: 0, pass: false });
    expect(externalResult.failures.join('\n')).toMatch(
      /5000 tolkira-messages externalRequests must be 0/,
    );

    const noBrowser = makeReport(baseline);
    Reflect.deleteProperty(noBrowser.browser[10000], 'tolkira-legacy');
    const browserResult = evaluateTargets(noBrowser, baseline);
    expect(browserResult.pass).toBe(false);
    expect(browserResult.failures.join('\n')).toMatch(
      /10000 tolkira-legacy browser metrics or five samples are missing/,
    );
  });
});

describe('bench-compare results directory', () => {
  it('creates the --out parent recursively and writes JSON', async () => {
    const results = path.join(tempRoot, 'missing', 'deep', 'results.json');
    const report = { ok: true, name: 'report' };
    await writeResultsJson(results, report);
    expect(existsSync(path.dirname(results))).toBe(true);
    expect(JSON.parse(readFileSync(results, 'utf8'))).toEqual(report);
    expect(readFileSync(results, 'utf8').endsWith('\n')).toBe(true);
  });
});

interface StaticServer {
  address(): { port: number } | null;
  close(callback?: (error?: Error) => void): void;
}

interface BenchScriptModule {
  serve?: (root: string) => Promise<StaticServer>;
}

describe('bench-compare secure setup and handle reads', () => {
  it('writes deterministic fixtures with matching hashes and identical rerun bytes', async () => {
    const fixturesRoot = uniqueDir('fixtures-s23');
    const first = await ensureFixtures(20, { fixturesRoot });
    const data = buildFixtureData(20, currentFixtureHost());
    expect(first.sha256).toEqual(data.sha256);
    const messages = await readFile(first.messagesFile);
    const legacy = await readFile(first.legacyFile);
    expect(createHash('sha256').update(messages).digest('hex')).toBe(
      data.sha256.messages,
    );
    expect(createHash('sha256').update(legacy).digest('hex')).toBe(
      data.sha256.legacy,
    );

    const second = await ensureFixtures(20, { fixturesRoot });
    expect(second.sha256).toEqual(first.sha256);
    await expect(readFile(second.messagesFile)).resolves.toEqual(messages);
    await expect(readFile(second.legacyFile)).resolves.toEqual(legacy);
  });

  it.skipIf(process.platform === 'win32')(
    'creates fixtures and runners with owner-only 0600 mode',
    async () => {
      const fixturesRoot = uniqueDir('mode-fixtures-s23');
      const fixtures = await ensureFixtures(20, { fixturesRoot });
      expect((await stat(fixtures.messagesFile)).mode & 0o777).toBe(0o600);
      expect((await stat(fixtures.legacyFile)).mode & 0o777).toBe(0o600);

      const workdir = uniqueDir('mode-work-s23');
      const runnersDir = path.join(workdir, 'runners');
      await writeRunners(['ochf', 'chr', 'mchr'], { workdir, runnersDir });
      for (const name of ['formatter.mjs', 'reporter.cjs', 'multiple.mjs']) {
        expect(
          (await stat(path.join(runnersDir, name))).mode & 0o777,
          name,
        ).toBe(0o600);
      }
    },
  );

  it('fails closed when a fixture target appears before exclusive creation', async () => {
    const fixturesRoot = uniqueDir('race-fixtures-s23');
    const fixtureDir = path.join(fixturesRoot, '20');
    await mkdir(fixtureDir, { recursive: true });
    let createdTarget = '';
    vi.mocked(fsp.open).mockImplementation(async (file, flags, mode) => {
      const target = String(file);
      if (target.startsWith(fixtureDir)) {
        createdTarget = target;
        await writeFile(target, 'attacker', 'utf8');
      }
      return (
        actualFs.open as (
          ...args: readonly unknown[]
        ) => ReturnType<typeof actualFs.open>
      )(file, flags, mode);
    });

    await expect(ensureFixtures(20, { fixturesRoot })).rejects.toMatchObject({
      code: 'EEXIST',
    });

    expect(createdTarget).not.toBe('');
    await expect(readFile(createdTarget, 'utf8')).resolves.toBe('attacker');
  });

  it('fails closed when a runner target appears before exclusive creation', async () => {
    const workdir = uniqueDir('race-work-s23');
    const runnersDir = path.join(workdir, 'runners');
    await mkdir(runnersDir, { recursive: true });
    let createdTarget = '';
    vi.mocked(fsp.open).mockImplementation(async (file, flags, mode) => {
      const target = String(file);
      if (target.startsWith(runnersDir)) {
        createdTarget = target;
        await writeFile(target, 'attacker', 'utf8');
      }
      return (
        actualFs.open as (
          ...args: readonly unknown[]
        ) => ReturnType<typeof actualFs.open>
      )(file, flags, mode);
    });

    await expect(
      writeRunners(['ochf', 'chr', 'mchr'], { workdir, runnersDir }),
    ).rejects.toMatchObject({ code: 'EEXIST' });

    expect(createdTarget).not.toBe('');
    await expect(readFile(createdTarget, 'utf8')).resolves.toBe('attacker');
  });

  it('replaces stale hard-linked fixtures without overwriting the victim', async () => {
    const victimDir = uniqueDir('victim-fixtures-s23');
    await mkdir(victimDir);
    const victim = path.join(victimDir, 'victim.txt');
    await writeFile(victim, 'keep me', 'utf8');
    const fixturesRoot = uniqueDir('hardlink-fixtures-s23');
    const target = path.join(fixturesRoot, '20', 'messages.ndjson');
    await mkdir(path.dirname(target), { recursive: true });
    await link(victim, target);

    const result = await ensureFixtures(20, { fixturesRoot });

    await expect(readFile(victim, 'utf8')).resolves.toBe('keep me');
    const data = buildFixtureData(20, currentFixtureHost());
    const written = await snapshotFile(result.messagesFile);
    expect(written.size).toBe(data.messagesBytes);
    expect(createHash('sha256').update(written.bytes).digest('hex')).toBe(
      data.sha256.messages,
    );
  });

  it('replaces stale hard-linked runners without overwriting the victim', async () => {
    const victimDir = uniqueDir('victim-runners-s23');
    await mkdir(victimDir);
    const victim = path.join(victimDir, 'victim.txt');
    await writeFile(victim, 'keep me', 'utf8');
    const workdir = uniqueDir('hardlink-work-s23');
    const runnersDir = path.join(workdir, 'runners');
    await mkdir(runnersDir, { recursive: true });
    const target = path.join(runnersDir, 'formatter.mjs');
    await link(victim, target);

    await writeRunners(['ochf', 'chr', 'mchr'], { workdir, runnersDir });

    await expect(readFile(victim, 'utf8')).resolves.toBe('keep me');
    await expect(readFile(target, 'utf8')).resolves.toContain(
      'CucumberHtmlStream',
    );
    await expect(
      readFile(path.join(runnersDir, 'reporter.cjs'), 'utf8'),
    ).resolves.toContain('cucumber-html-reporter');
    await expect(
      readFile(path.join(runnersDir, 'multiple.mjs'), 'utf8'),
    ).resolves.toContain('multiple-cucumber-html-reporter');
  });

  it.skipIf(!FILE_SYMLINKS)(
    'replaces stale fixture and runner symlinks without touching their targets',
    async () => {
      const victimDir = uniqueDir('victim-symlinks-s23');
      await mkdir(victimDir);
      const victim = path.join(victimDir, 'victim.txt');
      await writeFile(victim, 'keep me', 'utf8');

      const fixturesRoot = uniqueDir('symlink-fixtures-s23');
      const fixtureTarget = path.join(fixturesRoot, '20', 'messages.ndjson');
      await mkdir(path.dirname(fixtureTarget), { recursive: true });
      await symlink(victim, fixtureTarget, 'file');
      const fixture = await ensureFixtures(20, { fixturesRoot });
      await expect(readFile(victim, 'utf8')).resolves.toBe('keep me');
      expect((await stat(fixture.messagesFile)).isFile()).toBe(true);

      const workdir = uniqueDir('symlink-work-s23');
      const runnersDir = path.join(workdir, 'runners');
      await mkdir(runnersDir, { recursive: true });
      const runnerTarget = path.join(runnersDir, 'formatter.mjs');
      await symlink(victim, runnerTarget, 'file');
      await writeRunners(['ochf'], { workdir, runnersDir });
      await expect(readFile(victim, 'utf8')).resolves.toBe('keep me');
      expect((await stat(runnerTarget)).isFile()).toBe(true);
    },
  );

  it('serves static files through opened handles with the existing headers and 404 behavior', async () => {
    const module = (await import(
      pathToFileURL(benchScript).href
    )) as BenchScriptModule;
    expect(typeof module.serve).toBe('function');
    const serve = module.serve;
    if (serve === undefined) return;

    const root = uniqueDir('serve-s23');
    await mkdir(path.join(root, 'nested'), { recursive: true });
    await writeFile(path.join(root, 'index.html'), '<h1>home</h1>', 'utf8');
    await writeFile(
      path.join(root, 'nested', 'index.html'),
      '<h1>nested</h1>',
      'utf8',
    );
    await writeFile(path.join(root, 'data.json'), '{"ok":true}', 'utf8');
    const server = await serve(root);
    try {
      const port = server.address()?.port;
      expect(port).toBeDefined();
      if (port === undefined) return;
      vi.mocked(fsp.open).mockClear();
      vi.mocked(fsp.stat).mockClear();
      vi.mocked(fsp.readFile).mockClear();

      const home = await fetch(`http://127.0.0.1:${port}/`);
      expect(home.status).toBe(200);
      expect(home.headers.get('content-type')).toBe('text/html; charset=utf-8');
      expect(home.headers.get('cache-control')).toBe('no-store');
      expect(await home.text()).toBe('<h1>home</h1>');

      const nested = await fetch(`http://127.0.0.1:${port}/nested/`);
      expect(nested.status).toBe(200);
      expect(await nested.text()).toBe('<h1>nested</h1>');

      const data = await fetch(`http://127.0.0.1:${port}/data.json`);
      expect(data.status).toBe(200);
      expect(data.headers.get('content-type')).toBe('application/json');
      expect(await data.text()).toBe('{"ok":true}');

      const missing = await fetch(`http://127.0.0.1:${port}/missing.html`);
      expect(missing.status).toBe(404);
      expect(await missing.text()).toBe('not found');

      expect(vi.mocked(fsp.open).mock.calls.length).toBeGreaterThanOrEqual(4);
      expect(vi.mocked(fsp.stat)).not.toHaveBeenCalled();
      expect(vi.mocked(fsp.readFile)).not.toHaveBeenCalled();
    } finally {
      await new Promise<void>((resolve) => {
        server.close(() => {
          resolve();
        });
      });
    }
  });

  it('reads the stress output without a path stat before the read', () => {
    const source = readFileSync(stressScript, 'utf8');
    expect(source).not.toMatch(/\bstat\(\s*output\s*\)/);
    expect(source).not.toMatch(
      /import\s*\{[^}]*\bstat\b[^}]*\}\s*from\s*['"]node:fs\/promises['"]/,
    );
    expect(
      (source.match(/\breadFile\(\s*output\b/g) ?? []).length,
    ).toBeLessThanOrEqual(1);
  });
});
