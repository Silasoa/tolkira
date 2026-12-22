// Pure contract helpers and injectable I/O setup for bench-compare.mjs.
// Kept separate from measurement so fast tests import this without Playwright.
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, open, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const VERSIONS = {
  '@cucumber/html-formatter': '24.4.0',
  'cucumber-html-reporter': '7.2.0',
  'multiple-cucumber-html-reporter': '4.7.0',
};
export const TOOL_KEYS = [
  'tolkira-messages',
  'tolkira-legacy',
  'ochf',
  'chr',
  'mchr',
];
export const COMPETITOR_PACKAGES = {
  ochf: '@cucumber/html-formatter',
  chr: 'cucumber-html-reporter',
  mchr: 'multiple-cucumber-html-reporter',
};
export const HOST_FIELDS = [
  'cpu',
  'cores',
  'totalMemoryBytes',
  'os',
  'platform',
  'node',
  'npm',
  'playwright',
  'playwrightCore',
  'chromium',
];
export const REFERENCE_HOST = {
  cpu: 'AMD Ryzen 5 5600 6-Core Processor',
  cores: 12,
  totalMemoryBytes: 17099071488,
  os: 'Windows 11 Pro 10.0.26300',
  platform: 'win32 x64',
  node: 'v26.15.1',
  npm: '10.8.2',
  playwright: '1.65.1',
  playwrightCore: '1.65.1',
  chromium: '159.0.8154.6',
};
export const REFERENCE_TARGETS = {
  '5000:tolkira-messages': {
    peakRssMiB: 230,
    wallMs: 1171,
    loadMs: 1742,
    fixtureSha256:
      'f619e84abd65f207da8b5b032236554b6ca65e4653dc6e9b5e144e1d5c9a0798',
    reportSha256:
      '0f7e1b63df54d7576a96783f5c99efc63205896ce3a61ceb17f53cb48788fe72',
  },
  '5000:tolkira-legacy': {
    peakRssMiB: 340,
    wallMs: 1668,
    loadMs: 1784,
    fixtureSha256:
      '056a8f816dc9be0663ef02b1c20a7386d61f1c2e5df857ed6975dbefbca7802e',
    reportSha256:
      'ed8ac58580b52c4d7b2ccde1f7a8c140c604a4e34a8c248ed3ff438578b3355e',
  },
  '10000:tolkira-messages': {
    peakRssMiB: 336,
    wallMs: 1463,
    loadMs: 5180,
    fixtureSha256:
      'fd98e1774026e68323e05bdaa41efd98544c7e87e0c451b6abe2f174e64b5a4a',
    reportSha256:
      'd74eccb2e0f5cc57ed3e86ca3082a74cdf7060f2f14b44a2910ca91b01ca731f',
  },
  '10000:tolkira-legacy': {
    peakRssMiB: 543,
    wallMs: 1164,
    loadMs: 5093,
    fixtureSha256:
      '026c4a73dfacded77f5b3df569c44a9a3f6a7879afd4eeb5472f82f4feb3dcf2',
    reportSha256:
      '8d4044dc841e2399607569ab9db7112fdc09bae57061f90cb902fa5830457890',
  },
};
export const EVALUATED = [
  { size: 5000, tool: 'tolkira-messages', format: 'messages' },
  { size: 5000, tool: 'tolkira-legacy', format: 'legacy' },
  { size: 10000, tool: 'tolkira-messages', format: 'messages' },
  { size: 10000, tool: 'tolkira-legacy', format: 'legacy' },
];
export const TINY_PNG =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

export function usageError(message) {
  const error = new Error(`bench-compare: ${message}`);
  error.exitCode = 2;
  return error;
}

export function parseArgv(argv) {
  const out = {};
  for (const arg of argv) {
    const match = /^--([^=]+)(?:=(.*))?$/.exec(arg);
    if (!match) throw usageError(`Unknown argument: ${arg}`);
    out[match[1]] = match[2] ?? true;
  }
  return out;
}

export function resolveSelectedToolKeys(cli) {
  const keys =
    cli.only === undefined
      ? [...TOOL_KEYS]
      : String(cli.only)
          .split(',')
          .map((key) => key.trim())
          .filter(Boolean);
  if (keys.length === 0)
    throw usageError('--only requires at least one tool key');
  for (const key of keys) {
    if (!TOOL_KEYS.includes(key)) {
      throw usageError(`Unknown tool key in --only: ${key}`);
    }
  }
  const selected = new Set(keys);
  return TOOL_KEYS.filter((key) => selected.has(key));
}

export function competitorKeysFor(selectedKeys) {
  return selectedKeys.filter((key) => COMPETITOR_PACKAGES[key] !== undefined);
}

export function resolveRunConfig(cli) {
  const sizes =
    cli.sizes === undefined
      ? [123, 2000, 5000]
      : String(cli.sizes).split(',').map(Number);
  const workdir = path.resolve(
    cli.workdir ?? path.join(os.tmpdir(), 'opencode', 'tolkira-bench'),
  );
  return {
    sizes,
    runs: Number(cli.runs ?? 5),
    warmups: Number(cli.warmup ?? 1),
    workdir,
    out: path.join(workdir, 'out'),
    fixtures: path.join(workdir, 'fixtures'),
    runners: path.join(workdir, 'runners'),
    results: cli.out ? path.resolve(cli.out) : null,
    baselinePath:
      cli.baseline === undefined || cli.baseline === true
        ? null
        : path.resolve(String(cli.baseline)),
  };
}

function probePowerShell() {
  const probe = spawnSync(
    'powershell.exe',
    ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', 'exit 0'],
    { encoding: 'utf8', windowsHide: true, timeout: 15000 },
  );
  return { error: probe.error, status: probe.status };
}

export function guardHost({
  platform = process.platform,
  probe = probePowerShell,
} = {}) {
  if (platform !== 'win32') {
    throw usageError(
      `unsupported host: benchmark requires Windows/PowerShell (win32), got ${platform}`,
    );
  }
  const result = probe();
  if (result.error || result.status !== 0) {
    throw usageError(
      'unsupported host: PowerShell (powershell.exe) is required for peak-RSS measurement',
    );
  }
}

export function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function range(values) {
  return {
    median: median(values),
    min: Math.min(...values),
    max: Math.max(...values),
  };
}

export function currentFixtureHost() {
  return {
    arch: os.arch(),
    platform: os.platform(),
    release: os.release(),
    node: process.version,
  };
}

export function featureCount(n) {
  return Math.ceil(n / 10);
}

function scenarioStatus(index) {
  const mod = index % 20;
  if (mod < 16) return 'passed';
  if (mod < 18) return 'failed';
  if (mod === 18) return 'skipped';
  return 'undefined';
}

function stepStatus(scenario, stepIndex) {
  if (scenario === 'passed') return 'passed';
  if (scenario === 'failed')
    return stepIndex === 0 ? 'passed' : stepIndex === 1 ? 'failed' : 'skipped';
  if (scenario === 'undefined')
    return stepIndex === 0 ? 'undefined' : 'skipped';
  return 'skipped';
}

function scenarioSpec(index) {
  const status = scenarioStatus(index);
  const name = `Scenario ${String(index + 1).padStart(4, '0')} checks order ${index + 1}`;
  const tags = [index % 3 === 0 ? '@smoke' : '@regression'];
  if (index % 25 === 0) tags.push('@attached');
  const attached =
    index % 25 === 0 && (status === 'passed' || status === 'failed');
  return { index, status, name, tags, attached };
}

function featureSpec(featureIndex, total) {
  const first = featureIndex * 10;
  const count = Math.min(10, total - first);
  return {
    index: featureIndex,
    name: `Feature ${String(featureIndex + 1).padStart(3, '0')} order handling`,
    tags: ['@feature', `@area-${featureIndex % 5}`],
    scenarios: Array.from({ length: count }, (_, offset) =>
      scenarioSpec(first + offset),
    ),
  };
}

function gherkinSource(feature) {
  const lines = [
    `@feature @area-${feature.index % 5}`,
    `Feature: ${feature.name}`,
    '',
  ];
  for (const scenario of feature.scenarios) {
    lines.push(`  ${scenario.tags.join(' ')}`, `  Scenario: ${scenario.name}`);
    const keywords = ['Given ', 'When ', 'Then '];
    for (let step = 0; step < 3; step += 1) {
      lines.push(
        `    ${keywords[step]}the ${['setup', 'action', 'check'][step]} for order ${scenario.index + 1} works`,
      );
    }
    lines.push('');
  }
  return lines.join('\n');
}

function resultStatus(status) {
  return status.toUpperCase();
}

function nanos(index, step) {
  return {
    seconds: 1793631530 + Math.floor(index / 100),
    nanos: ((index * 3 + step) % 1000) * 1_000_000,
  };
}

export function generateMessages(total, host = currentFixtureHost()) {
  const lines = [];
  const featureTotal = featureCount(total);
  lines.push(
    JSON.stringify({
      meta: {
        protocolVersion: '27.0.2',
        implementation: { name: 'bench-compare', version: '1.0.0' },
        cpu: { name: host.arch },
        os: { name: host.platform, version: host.release },
        runtime: { name: 'node.js', version: host.node },
      },
    }),
  );
  for (let f = 0; f < featureTotal; f += 1) {
    const feature = featureSpec(f, total);
    const uri = `features/feature-${String(f + 1).padStart(3, '0')}.feature`;
    lines.push(
      JSON.stringify({
        source: {
          data: gherkinSource(feature),
          uri,
          mediaType: 'text/x.cucumber.gherkin+plain',
        },
      }),
    );
    let line = 1;
    const children = feature.scenarios.map((scenario) => {
      const scenarioLine = line + 2;
      const steps = [0, 1, 2].map((step) => ({
        id: `st-${scenario.index + 1}-${step + 1}`,
        location: { line: scenarioLine + 1 + step, column: 5 },
        keyword: ['Given ', 'When ', 'Then '][step],
        keywordType: ['Context', 'Action', 'Outcome'][step],
        text: `the ${['setup', 'action', 'check'][step]} for order ${scenario.index + 1} works`,
      }));
      line = scenarioLine + 4;
      return {
        scenario: {
          id: `s-${scenario.index + 1}`,
          tags: scenario.tags.map((name, tagIndex) => ({
            id: `t-${scenario.index + 1}-${tagIndex}`,
            name,
            location: { line: scenarioLine - 1, column: 3 },
          })),
          location: { line: scenarioLine, column: 3 },
          keyword: 'Scenario',
          name: scenario.name,
          description: '',
          steps,
          examples: [],
        },
      };
    });
    lines.push(
      JSON.stringify({
        gherkinDocument: {
          feature: {
            tags: feature.tags.map((name, tagIndex) => ({
              id: `ft-${f + 1}-${tagIndex}`,
              name,
              location: { line: 1, column: 1 },
            })),
            location: { line: 2, column: 1 },
            language: 'en',
            keyword: 'Feature',
            name: feature.name,
            description: '',
            children,
          },
          comments: [],
          uri,
        },
      }),
    );
    for (const scenario of feature.scenarios) {
      lines.push(
        JSON.stringify({
          pickle: {
            id: `p-${scenario.index + 1}`,
            uri,
            astNodeIds: [`s-${scenario.index + 1}`],
            tags: scenario.tags.map((name, tagIndex) => ({
              name,
              astNodeId: `t-${scenario.index + 1}-${tagIndex}`,
            })),
            name: scenario.name,
            language: 'en',
            steps: [0, 1, 2].map((step) => ({
              id: `ps-${scenario.index + 1}-${step + 1}`,
              text: `the ${['setup', 'action', 'check'][step]} for order ${scenario.index + 1} works`,
              type: ['Context', 'Action', 'Outcome'][step],
              astNodeIds: [`st-${scenario.index + 1}-${step + 1}`],
            })),
          },
        }),
      );
    }
  }
  lines.push(
    JSON.stringify({
      testRunStarted: {
        id: 'run-1',
        timestamp: { seconds: 1793631530, nanos: 0 },
      },
    }),
  );
  let attachments = 0;
  for (let i = 0; i < total; i += 1) {
    const scenario = scenarioSpec(i);
    const status = scenario.status;
    const testCaseId = `tc-${i + 1}`;
    const startedId = `tcs-${i + 1}`;
    lines.push(
      JSON.stringify({
        testCase: {
          testRunStartedId: 'run-1',
          pickleId: `p-${i + 1}`,
          id: testCaseId,
          testSteps: [0, 1, 2].map((step) => {
            const stepStatusName = stepStatus(status, step);
            const testStep = {
              id: `tst-${i + 1}-${step + 1}`,
              pickleStepId: `ps-${i + 1}-${step + 1}`,
              stepMatchArgumentsLists: [{ stepMatchArguments: [] }],
            };
            if (stepStatusName !== 'undefined')
              testStep.stepDefinitionIds = ['sd-1'];
            return testStep;
          }),
        },
      }),
    );
    lines.push(
      JSON.stringify({
        testCaseStarted: {
          attempt: 0,
          testCaseId,
          id: startedId,
          timestamp: nanos(i, 0),
        },
      }),
    );
    for (let step = 0; step < 3; step += 1) {
      const stepStatusName = stepStatus(status, step);
      lines.push(
        JSON.stringify({
          testStepStarted: {
            testCaseStartedId: startedId,
            testStepId: `tst-${i + 1}-${step + 1}`,
            timestamp: nanos(i, step),
          },
        }),
      );
      if (scenario.attached && step === 0) {
        attachments += 1;
        lines.push(
          JSON.stringify({
            attachment: {
              body: TINY_PNG,
              contentEncoding: 'BASE64',
              mediaType: 'image/png',
              testCaseStartedId: startedId,
              testStepId: `tst-${i + 1}-${step + 1}`,
              fileName: `shot-${String(i + 1).padStart(4, '0')}.png`,
            },
          }),
        );
      }
      const testStepResult = {
        duration: { seconds: 0, nanos: 1_000_000 + (i % 50) * 1_000_000 },
        status: resultStatus(stepStatusName),
      };
      if (stepStatusName === 'failed') {
        testStepResult.message = `Expected order ${i + 1} to be accepted`;
        testStepResult.exception = {
          type: 'AssertionError',
          message: testStepResult.message,
        };
      }
      lines.push(
        JSON.stringify({
          testStepFinished: {
            testCaseStartedId: startedId,
            testStepId: `tst-${i + 1}-${step + 1}`,
            testStepResult,
            timestamp: nanos(i, step + 1),
          },
        }),
      );
    }
    lines.push(
      JSON.stringify({
        testCaseFinished: {
          testCaseStartedId: startedId,
          timestamp: nanos(i, 4),
          willBeRetried: false,
        },
      }),
    );
  }
  lines.push(
    JSON.stringify({
      testRunFinished: {
        testRunStartedId: 'run-1',
        timestamp: nanos(total, 5),
        success: false,
      },
    }),
  );
  return { text: `${lines.join('\n')}\n`, attachments };
}

export function generateLegacy(total) {
  const features = [];
  const counters = { attachments: 0 };
  for (let f = 0; f < featureCount(total); f += 1) {
    const featureNumber = f + 1;
    const feature = featureSpec(f, total);
    const elements = feature.scenarios.map((scenario) => {
      const attached = scenario.attached;
      const steps = [0, 1, 2].map((step) => {
        const status = stepStatus(scenario.status, step);
        const result = {
          status,
          duration: 1_000_000 + (scenario.index % 50) * 1_000_000,
        };
        if (status === 'failed')
          result.error_message = `Expected order ${scenario.index + 1} to be accepted`;
        const stepOut = {
          keyword: ['Given ', 'When ', 'Then '][step],
          name: `the ${['setup', 'action', 'check'][step]} for order ${scenario.index + 1} works`,
          line: 4 + (scenario.index % 10) * 4 + step,
          result,
          arguments: [],
        };
        if (status !== 'undefined')
          stepOut.match = {
            location: `features/steps.js:${10 + (scenario.index % 40)}`,
          };
        if (attached && step === 0) {
          counters.attachments += 1;
          stepOut.embeddings = [
            {
              mime_type: 'image/png',
              data: TINY_PNG,
              name: `shot-${String(scenario.index + 1).padStart(4, '0')}.png`,
            },
          ];
        }
        return stepOut;
      });
      return {
        id: `feature-${featureNumber};scenario-${scenario.index + 1}`,
        keyword: 'Scenario',
        type: 'scenario',
        name: scenario.name,
        description: '',
        line: 4 + (scenario.index % 10) * 4,
        tags: scenario.tags.map((name) => ({ name, line: 3 })),
        steps,
      };
    });
    features.push({
      uri: `features/feature-${String(f + 1).padStart(3, '0')}.feature`,
      id: `feature-${f + 1}`,
      keyword: 'Feature',
      name: feature.name,
      description: '',
      line: 2,
      tags: feature.tags.map((name) => ({ name, line: 1 })),
      elements,
    });
  }
  return {
    text: `${JSON.stringify(features, null, 2)}\n`,
    attachments: counters.attachments,
  };
}

function sha256Hex(value) {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

export function buildFixtureData(total, host = currentFixtureHost()) {
  const messages = generateMessages(total, host);
  const legacy = generateLegacy(total);
  return {
    total,
    messagesText: messages.text,
    legacyText: legacy.text,
    messagesBytes: Buffer.byteLength(messages.text),
    legacyBytes: Buffer.byteLength(legacy.text),
    attachments: messages.attachments,
    counts: {
      features: featureCount(total),
      scenarios: total,
      steps: total * 3,
      attachments: messages.attachments,
    },
    sha256: {
      messages: sha256Hex(messages.text),
      legacy: sha256Hex(legacy.text),
    },
  };
}

// Removes a stale target (including a symlink or hard link) without touching
// its target, then creates exclusively with owner-only mode.
async function writeExclusive(file, body) {
  await rm(file, { force: true });
  const handle = await open(file, 'wx', 0o600);
  try {
    await handle.writeFile(body);
  } finally {
    await handle.close();
  }
}

export async function ensureFixtures(
  total,
  { fixturesRoot, host = currentFixtureHost() },
) {
  const dir = path.join(fixturesRoot, String(total));
  const legacyDir = path.join(dir, 'legacy');
  await mkdir(legacyDir, { recursive: true });
  const data = buildFixtureData(total, host);
  const messagesFile = path.join(dir, 'messages.ndjson');
  const legacyFile = path.join(legacyDir, 'legacy.json');
  await writeExclusive(messagesFile, data.messagesText);
  await writeExclusive(legacyFile, data.legacyText);
  return {
    total,
    messagesFile,
    legacyFile,
    legacyDir,
    messagesBytes: data.messagesBytes,
    legacyBytes: data.legacyBytes,
    attachments: data.attachments,
    counts: data.counts,
    sha256: data.sha256,
  };
}

export async function ensureCompetitors(
  competitorKeys,
  { workdir },
  deps = {},
) {
  const readFileFn = deps.readFileFn ?? readFile;
  const spawnFn = deps.spawnFn ?? spawn;
  const platform = deps.platform ?? process.platform;
  const consoleError = deps.consoleError ?? console.error;
  const packages = competitorKeys.map((key) => COMPETITOR_PACKAGES[key]);
  const missing = [];
  for (const name of packages) {
    const version = VERSIONS[name];
    try {
      const installed = JSON.parse(
        await readFileFn(
          path.join(workdir, 'node_modules', name, 'package.json'),
          'utf8',
        ),
      );
      if (installed.version !== version) missing.push(name);
    } catch {
      missing.push(name);
    }
  }
  if (missing.length === 0) return;
  const specs = missing.map((name) => `${name}@${VERSIONS[name]}`);
  consoleError(
    `Installing competitors into ${workdir} (network, before any measurement)`,
  );
  await new Promise((resolve, reject) => {
    const child = spawnFn(
      platform === 'win32' ? 'npm.cmd' : 'npm',
      [
        'install',
        '--prefix',
        workdir,
        '--no-audit',
        '--no-fund',
        '--no-package-lock',
        ...specs,
      ],
      { stdio: 'inherit', shell: platform === 'win32' },
    );
    child.on('error', reject);
    child.on('exit', (code) =>
      code === 0 ? resolve() : reject(new Error(`npm install exited ${code}`)),
    );
  });
}

export async function writeRunners(
  competitorKeys,
  { workdir, runnersDir },
  deps = {},
) {
  const mkdirFn = deps.mkdirFn ?? mkdir;
  const pkg = (name) =>
    pathToFileURL(path.join(workdir, 'node_modules', name)).href;
  const all = {
    ochf: {
      name: 'formatter.mjs',
      body: `
import { createReadStream, createWriteStream } from 'node:fs';
import { once } from 'node:events';
import { createInterface } from 'node:readline';
import { CucumberHtmlStream } from '${pkg('@cucumber/html-formatter')}/dist/src/index.js';
const [input, output] = process.argv.slice(2);
const stream = new CucumberHtmlStream();
const outputStream = createWriteStream(output);
stream.pipe(outputStream);
for await (const line of createInterface({ input: createReadStream(input), crlfDelay: Infinity })) {
  if (!line.trim()) continue;
  if (!stream.write(JSON.parse(line))) await once(stream, 'drain');
}
stream.end();
await once(outputStream, 'finish');
`,
    },
    chr: {
      name: 'reporter.cjs',
      body: `
const reporter = require(${JSON.stringify(fileURLToPath(pkg('cucumber-html-reporter')))});
const [input, output] = process.argv.slice(2);
reporter.generate({ jsonFile: input, output, theme: 'bootstrap', reportSuiteAsScenarios: false, launchReport: false,
  metadata: { 'Benchmark': 'identical fixture' } }, (error) => {
  if (error) { console.error(error); process.exit(1); }
});
`,
    },
    mchr: {
      name: 'multiple.mjs',
      body: `
import { generate } from '${pkg('multiple-cucumber-html-reporter')}/dist/generate-report.js';
const [jsonDir, reportPath] = process.argv.slice(2);
await generate({ jsonDir, reportPath, reportName: 'Benchmark', openReportInBrowser: false, logging: 'silent' });
`,
    },
  };
  const files = competitorKeys
    .map((key) => all[key])
    .filter((entry) => entry !== undefined);
  if (files.length === 0) return;
  await mkdirFn(runnersDir, { recursive: true });
  for (const { name, body } of files) {
    await writeExclusive(path.join(runnersDir, name), body);
  }
}

export async function readCompetitorVersions(
  competitorKeys,
  { workdir },
  deps = {},
) {
  const readFileFn = deps.readFileFn ?? readFile;
  const versions = {};
  for (const key of competitorKeys) {
    const packageName = COMPETITOR_PACKAGES[key];
    const installed = JSON.parse(
      await readFileFn(
        path.join(workdir, 'node_modules', packageName, 'package.json'),
        'utf8',
      ),
    );
    versions[packageName] = installed.version;
  }
  return versions;
}

export async function writeResultsJson(resultsPath, report) {
  await mkdir(path.dirname(resultsPath), { recursive: true });
  await writeFile(resultsPath, `${JSON.stringify(report, null, 2)}\n`);
}

export function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isFiniteNumber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

function isNonNegativeNumber(value) {
  return isFiniteNumber(value) && value >= 0;
}

export function isSha256(value) {
  return typeof value === 'string' && /^[0-9a-f]{64}$/.test(value);
}

export function sameIdentity(a, b) {
  return HOST_FIELDS.every((field) => a?.[field] === b?.[field]);
}

function finiteBrowserSample(sample) {
  return (
    isRecord(sample) &&
    ['fcp', 'domContentLoaded', 'load', 'heap', 'nodes', 'requests'].every(
      (field) => isNonNegativeNumber(sample[field]),
    )
  );
}

export function browserMetricsValid(entry) {
  return (
    isRecord(entry) &&
    !entry.error &&
    Array.isArray(entry.samples) &&
    entry.samples.length === 5 &&
    entry.samples.every(finiteBrowserSample) &&
    isRecord(entry.load) &&
    isNonNegativeNumber(entry.load.median) &&
    isRecord(entry.fcp) &&
    isNonNegativeNumber(entry.fcp.median) &&
    isRecord(entry.domContentLoaded) &&
    isNonNegativeNumber(entry.domContentLoaded.median) &&
    isRecord(entry.heap) &&
    isNonNegativeNumber(entry.heap.median) &&
    isNonNegativeNumber(entry.nodes) &&
    isNonNegativeNumber(entry.requests)
  );
}

export function validateBaselineInvocation(
  cli,
  { sizes, runs, warmups, selectedKeys },
) {
  if (cli.baseline === undefined) return;
  if (cli.baseline === true)
    throw usageError('--baseline requires a JSON path');
  if (cli['skip-browser']) {
    throw usageError('--skip-browser is not allowed with --baseline');
  }
  if (runs !== 5 || warmups !== 1) {
    throw usageError('target evaluation requires --runs=5 --warmup=1');
  }
  if (!sizes.includes(5000) || !sizes.includes(10000)) {
    throw usageError(
      'target evaluation requires --sizes to include 5000 and 10000',
    );
  }
  for (const required of ['tolkira-messages', 'tolkira-legacy']) {
    if (!selectedKeys.includes(required)) {
      throw usageError(
        'target evaluation requires --only to include both tolkira-messages and tolkira-legacy',
      );
    }
  }
}

export function validateBaseline(baseline) {
  if (!isRecord(baseline)) throw usageError('baseline must be a JSON object');
  const protocol = baseline.protocol;
  if (!isRecord(protocol)) throw usageError('baseline missing protocol');
  if (protocol.runs !== 5) throw usageError('baseline protocol.runs must be 5');
  const warmups = protocol.warmups ?? protocol.warmup;
  if (warmups !== 1) throw usageError('baseline protocol.warmups must be 1');
  if (
    !Array.isArray(protocol.viewport) ||
    protocol.viewport.length !== 2 ||
    protocol.viewport[0] !== 1440 ||
    protocol.viewport[1] !== 900
  ) {
    throw usageError('baseline protocol.viewport must be [1440, 900]');
  }
  if (
    typeof protocol.server !== 'string' ||
    !protocol.server.includes('127.0.0.1') ||
    !/no-store/i.test(protocol.server)
  ) {
    throw usageError(
      'baseline protocol.server must use 127.0.0.1 with no-store',
    );
  }
  const software = baseline.software;
  if (!isRecord(software))
    throw usageError('baseline missing software metadata');
  for (const field of HOST_FIELDS) {
    const value = software[field];
    const valid =
      field === 'cores' || field === 'totalMemoryBytes'
        ? isFiniteNumber(value) && value > 0
        : typeof value === 'string' && value.length > 0;
    if (!valid) {
      throw usageError(`baseline missing or invalid software.${field}`);
    }
  }
  if (typeof software.tolkira !== 'string' || software.tolkira.length === 0) {
    throw usageError(
      'baseline missing built Tolkira version (software.tolkira)',
    );
  }
  if (typeof software.commit !== 'string' || software.commit.length === 0) {
    throw usageError('baseline missing built Tolkira commit (software.commit)');
  }
  if (!Array.isArray(baseline.fixtures)) {
    throw usageError('baseline missing fixtures');
  }
  for (const size of [5000, 10000]) {
    const fixture = baseline.fixtures.find(
      (item) => isRecord(item) && item.total === size,
    );
    if (!fixture) throw usageError(`baseline missing ${size}-scenario fixture`);
    if (!isRecord(fixture.counts)) {
      throw usageError(`baseline fixture ${size} missing counts`);
    }
    const expectedCounts = {
      features: Math.ceil(size / 10),
      scenarios: size,
      steps: size * 3,
      attachments: size / 25,
    };
    for (const [field, expected] of Object.entries(expectedCounts)) {
      if (!isNonNegativeNumber(fixture.counts[field])) {
        throw usageError(`baseline fixture ${size} missing counts.${field}`);
      }
      if (fixture.counts[field] !== expected) {
        throw usageError(
          `baseline fixture ${size} counts.${field} must be ${expected}`,
        );
      }
    }
    if (!isRecord(fixture.sha256)) {
      throw usageError(`baseline fixture ${size} missing fixture hashes`);
    }
    for (const format of ['messages', 'legacy']) {
      if (!isSha256(fixture.sha256[format])) {
        throw usageError(`baseline fixture ${size} missing ${format} SHA-256`);
      }
    }
  }
  for (const { size, tool, format } of EVALUATED) {
    const generation = baseline.generation?.[size]?.[tool];
    if (!isRecord(generation) || generation.error) {
      throw usageError(
        `baseline missing generation result for ${size} ${tool}`,
      );
    }
    if (!Array.isArray(generation.runs) || generation.runs.length !== 5) {
      throw usageError(
        `baseline generation ${size} ${tool} must contain 5 runs`,
      );
    }
    for (const run of generation.runs) {
      if (
        !isRecord(run) ||
        !isNonNegativeNumber(run.wallMs) ||
        !isNonNegativeNumber(run.peakRss)
      ) {
        throw usageError(
          `baseline generation ${size} ${tool} missing run metrics`,
        );
      }
    }
    if (!isSha256(generation.reportSha256)) {
      throw usageError(
        `baseline generation ${size} ${tool} missing report SHA-256`,
      );
    }
    for (const run of generation.runs) {
      if (run.sha256 !== undefined && run.sha256 !== generation.reportSha256) {
        throw usageError(
          `baseline generation ${size} ${tool} report hashes differ`,
        );
      }
    }
    const fixture = baseline.fixtures.find((item) => item.total === size);
    if (!isRecord(fixture?.sha256) || !isSha256(fixture.sha256[format])) {
      throw usageError(`baseline fixture ${size} missing ${format} SHA-256`);
    }
    const browser = baseline.browser?.[size]?.[tool];
    if (!isRecord(browser) || browser.error) {
      throw usageError(`baseline missing browser result for ${size} ${tool}`);
    }
    if (
      !isNonNegativeNumber(browser.externalRequests) ||
      browser.externalRequests !== 0
    ) {
      throw usageError(
        `baseline browser ${size} ${tool} externalRequests must be 0`,
      );
    }
    if (!browserMetricsValid(browser)) {
      throw usageError(
        `baseline browser ${size} ${tool} missing metrics or 5 samples`,
      );
    }
  }
  if (sameIdentity(software, REFERENCE_HOST)) {
    for (const { size, tool, format } of EVALUATED) {
      const expected = REFERENCE_TARGETS[`${size}:${tool}`];
      const fixture = baseline.fixtures.find((item) => item.total === size);
      const generation = baseline.generation[size][tool];
      if (fixture.sha256[format] !== expected.fixtureSha256) {
        throw usageError(
          `baseline ${size} ${tool} fixture SHA-256 does not match the recorded reference-host fingerprint`,
        );
      }
      if (generation.reportSha256 !== expected.reportSha256) {
        throw usageError(
          `baseline ${size} ${tool} report SHA-256 does not match the recorded reference-host fingerprint`,
        );
      }
    }
  }
}

export function deriveTargets({ format, baselineGeneration, baselineBrowser }) {
  const wallSamples = baselineGeneration.runs.map((run) => run.wallMs);
  const rssSamples = baselineGeneration.runs.map((run) => run.peakRss);
  const loadSamples = baselineBrowser.samples.map((sample) => sample.load);
  const wallMedian = median(wallSamples);
  const rssMedian = median(rssSamples);
  const loadMedian = median(loadSamples);
  const wallMs = Math.max(
    Math.ceil(1.1 * wallMedian),
    Math.ceil(Math.max(...wallSamples)),
  );
  const loadMs = Math.max(
    Math.ceil(1.1 * loadMedian),
    Math.ceil(Math.max(...loadSamples)),
  );
  const rawRss =
    format === 'messages'
      ? Math.ceil(0.75 * rssMedian)
      : Math.max(
          Math.ceil(1.1 * rssMedian),
          Math.ceil(Math.max(...rssSamples)),
        );
  const peakRssMiB = Math.ceil(rawRss / 2 ** 20);
  return {
    peakRssBytes: peakRssMiB * 2 ** 20,
    wallMs,
    loadMs,
    baselineWallMedian: wallMedian,
    baselineRssMedian: rssMedian,
    baselineLoadMedian: loadMedian,
  };
}

export function exitCodeForEvaluation(evaluation) {
  return evaluation?.pass === true ? 0 : 1;
}

export function softwareMetadata({
  node,
  npm,
  os: osName,
  platform,
  cpu,
  cores,
  totalMemoryBytes,
  playwright,
  playwrightCore,
  chromium,
  tolkira,
  commit,
  tools,
}) {
  return {
    node,
    npm,
    os: osName,
    platform,
    cpu,
    cores,
    totalMemoryBytes,
    playwright,
    playwrightCore,
    chromium,
    tolkira,
    commit,
    tools,
  };
}

export function generationEntry({ tool, entry, runs, trackSha }) {
  const first = runs[0];
  const last = runs.at(-1);
  return {
    label: tool.label,
    format: tool.format,
    entry,
    runs,
    wallMs: range(runs.map((item) => item.wallMs)),
    peakRss: range(runs.map((item) => item.peakRss)),
    outputBytes: range(runs.map((item) => item.bytes.total)),
    entryBytes: range(runs.map((item) => item.bytes.entryBytes)),
    files: last.bytes.files,
    ...(trackSha ? { reportSha256: first.sha256 } : {}),
  };
}

export function evaluateTargets(report, baseline) {
  if (!sameIdentity(report.software, baseline.software)) {
    const mismatched = HOST_FIELDS.filter(
      (field) => report.software?.[field] !== baseline.software?.[field],
    );
    return {
      pass: false,
      checks: [],
      failures: [
        `Host identity mismatch (${mismatched.join(', ')}); a same-host pre-change baseline is required.`,
      ],
    };
  }
  const reference = sameIdentity(report.software, REFERENCE_HOST);
  const checks = [];
  const failures = [];
  const addCheck = (
    size,
    tool,
    metric,
    baselineValue,
    target,
    observed,
    pass,
    detail,
  ) => {
    const row = {
      size,
      tool,
      metric,
      baseline: baselineValue,
      target,
      observed,
      pass: Boolean(pass),
    };
    checks.push(row);
    if (!row.pass) {
      failures.push(
        detail ??
          `${size} ${tool} ${metric}: observed ${JSON.stringify(observed)} missed target ${JSON.stringify(target)}`,
      );
    }
  };

  for (const { size, tool, format } of EVALUATED) {
    const key = `${size}:${tool}`;
    const baseFixture = baseline.fixtures.find((item) => item.total === size);
    const curFixture = report.fixtures.find((item) => item.total === size);
    const baseGeneration = baseline.generation[size][tool];
    const curGeneration = report.generation?.[size]?.[tool];
    const baseBrowser = baseline.browser[size][tool];
    const curBrowser = report.browser?.[size]?.[tool];

    const baseFixtureSha = baseFixture.sha256[format];
    const curFixtureSha = curFixture?.sha256?.[format] ?? null;
    addCheck(
      size,
      tool,
      'fixtureSha256',
      baseFixtureSha,
      baseFixtureSha,
      curFixtureSha,
      curFixtureSha === baseFixtureSha,
      `${size} ${tool} fixture SHA-256 does not match the host-qualified baseline manifest`,
    );

    const baselineWallMedian = median(
      baseGeneration.runs.map((run) => run.wallMs),
    );
    const baselineRssMedian = median(
      baseGeneration.runs.map((run) => run.peakRss),
    );
    const baselineLoadMedian = median(
      baseBrowser.samples.map((sample) => sample.load),
    );
    let wallTarget;
    let loadTarget;
    let rssTargetBytes;
    if (reference) {
      const targets = REFERENCE_TARGETS[key];
      wallTarget = targets.wallMs;
      loadTarget = targets.loadMs;
      rssTargetBytes = targets.peakRssMiB * 2 ** 20;
    } else {
      const derived = deriveTargets({
        format,
        baselineGeneration: baseGeneration,
        baselineBrowser: baseBrowser,
      });
      wallTarget = derived.wallMs;
      loadTarget = derived.loadMs;
      rssTargetBytes = derived.peakRssBytes;
    }

    const curRuns = Array.isArray(curGeneration?.runs)
      ? curGeneration.runs
      : [];
    const generationValid =
      curRuns.length === 5 &&
      !curGeneration?.error &&
      curRuns.every(
        (run) =>
          isNonNegativeNumber(run.wallMs) && isNonNegativeNumber(run.peakRss),
      );
    const curWallMedian = generationValid
      ? median(curRuns.map((run) => run.wallMs))
      : null;
    const curRssMedian = generationValid
      ? median(curRuns.map((run) => run.peakRss))
      : null;
    addCheck(
      size,
      tool,
      'wallMs',
      baselineWallMedian,
      wallTarget,
      curWallMedian,
      isNonNegativeNumber(curWallMedian) && curWallMedian <= wallTarget,
      `${size} ${tool} generation wall median missed target ${wallTarget} ms`,
    );
    addCheck(
      size,
      tool,
      'peakRssBytes',
      baselineRssMedian,
      rssTargetBytes,
      curRssMedian,
      isNonNegativeNumber(curRssMedian) && curRssMedian <= rssTargetBytes,
      `${size} ${tool} peak RSS median missed target ${rssTargetBytes} bytes`,
    );

    const baseReportSha = baseGeneration.reportSha256;
    const curReportSha = curGeneration?.reportSha256 ?? null;
    const runHashes = curRuns.map((run) => run.sha256);
    const deterministic =
      curRuns.length === 5 &&
      isSha256(curReportSha) &&
      runHashes.every((hash) => hash === curReportSha);
    addCheck(
      size,
      tool,
      'reportSha256',
      baseReportSha,
      baseReportSha,
      curReportSha,
      deterministic && curReportSha === baseReportSha,
      deterministic
        ? `${size} ${tool} report SHA-256 does not match the baseline report`
        : `${size} ${tool} report SHA-256 is missing or differs across runs`,
    );

    const browserValid = browserMetricsValid(curBrowser);
    addCheck(
      size,
      tool,
      'browserMetrics',
      baseBrowser.samples.length,
      5,
      Array.isArray(curBrowser?.samples) ? curBrowser.samples.length : 0,
      browserValid,
      `${size} ${tool} browser metrics or five samples are missing`,
    );
    const curExternal = isRecord(curBrowser)
      ? curBrowser.externalRequests
      : null;
    addCheck(
      size,
      tool,
      'externalRequests',
      baseBrowser.externalRequests,
      0,
      curExternal,
      curExternal === 0,
      `${size} ${tool} externalRequests must be 0`,
    );
    const curLoadMedian = browserValid
      ? median(curBrowser.samples.map((sample) => sample.load))
      : null;
    addCheck(
      size,
      tool,
      'loadMs',
      baselineLoadMedian,
      loadTarget,
      curLoadMedian,
      isNonNegativeNumber(curLoadMedian) && curLoadMedian <= loadTarget,
      `${size} ${tool} browser load median missed target ${loadTarget} ms`,
    );
  }
  return {
    pass: checks.every((check) => check.pass),
    checks,
    failures,
  };
}
