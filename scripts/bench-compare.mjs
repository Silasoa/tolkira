// Performance comparison: Tolkira vs established Cucumber HTML reporters.
// Run `npm run build` first. Competitors install into a temp workdir, never the repo.
// Usage: node scripts/bench-compare.mjs [--sizes=123,2000,5000] [--runs=5]
//        [--warmup=1] [--workdir=<dir>] [--out=<results.json>] [--skip-browser]
//        [--only=tolkira-messages,tolkira-legacy,ochf,chr,mchr]
//        [--baseline=<baseline.json>]
// Inputs are generated deterministically by this file; no network during runs.
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  mkdir,
  readFile,
  readdir,
  rm,
  stat,
  writeFile,
} from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(import.meta.dirname, '..');
const VERSIONS = {
  '@cucumber/html-formatter': '24.4.0',
  'cucumber-html-reporter': '7.2.0',
  'multiple-cucumber-html-reporter': '4.7.0',
};
const TOOL_KEYS = ['tolkira-messages', 'tolkira-legacy', 'ochf', 'chr', 'mchr'];
const COMPETITOR_PACKAGES = {
  ochf: '@cucumber/html-formatter',
  chr: 'cucumber-html-reporter',
  mchr: 'multiple-cucumber-html-reporter',
};
const HOST_FIELDS = [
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
const REFERENCE_HOST = {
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
const REFERENCE_TARGETS = {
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
const EVALUATED = [
  { size: 5000, tool: 'tolkira-messages', format: 'messages' },
  { size: 5000, tool: 'tolkira-legacy', format: 'legacy' },
  { size: 10000, tool: 'tolkira-messages', format: 'messages' },
  { size: 10000, tool: 'tolkira-legacy', format: 'legacy' },
];
const DEFAULT_WORKDIR = path.join(os.tmpdir(), 'opencode', 'tolkira-bench');
const TINY_PNG =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const sizes = [123, 2000, 5000];

function usageError(message) {
  const error = new Error(`bench-compare: ${message}`);
  error.exitCode = 2;
  return error;
}

function parseArgv(argv) {
  const out = {};
  for (const arg of argv) {
    const match = /^--([^=]+)(?:=(.*))?$/.exec(arg);
    if (!match) throw usageError(`Unknown argument: ${arg}`);
    out[match[1]] = match[2] ?? true;
  }
  return out;
}

let cli;
try {
  cli = parseArgv(process.argv.slice(2));
} catch (error) {
  console.error(error.message);
  process.exit(2);
}
if (cli.sizes)
  sizes.splice(0, sizes.length, ...String(cli.sizes).split(',').map(Number));
const RUNS = Number(cli.runs ?? 5);
const WARMUPS = Number(cli.warmup ?? 1);
const WORKDIR = path.resolve(cli.workdir ?? DEFAULT_WORKDIR);
const OUT = path.join(WORKDIR, 'out');
const FIXTURES = path.join(WORKDIR, 'fixtures');
const RUNNERS = path.join(WORKDIR, 'runners');
const RESULTS = cli.out ? path.resolve(cli.out) : null;
const BASELINE_PATH =
  cli.baseline === undefined
    ? null
    : cli.baseline === true
      ? null
      : path.resolve(String(cli.baseline));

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

function featureCount(n) {
  return Math.ceil(n / 10);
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

function generateMessages(total) {
  const lines = [];
  const featureTotal = featureCount(total);
  lines.push(
    JSON.stringify({
      meta: {
        protocolVersion: '27.0.2',
        implementation: { name: 'bench-compare', version: '1.0.0' },
        cpu: { name: os.arch() },
        os: { name: os.platform(), version: os.release() },
        runtime: { name: 'node.js', version: process.version },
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

function generateLegacy(total) {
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

async function ensureFixtures(total) {
  const dir = path.join(FIXTURES, String(total));
  const legacyDir = path.join(dir, 'legacy');
  await mkdir(legacyDir, { recursive: true });
  const messages = generateMessages(total);
  const legacy = generateLegacy(total);
  const messagesFile = path.join(dir, 'messages.ndjson');
  const legacyFile = path.join(legacyDir, 'legacy.json');
  await writeFile(messagesFile, messages.text);
  await writeFile(legacyFile, legacy.text);
  return {
    total,
    messagesFile,
    legacyFile,
    legacyDir,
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
      messages: createHash('sha256').update(messages.text).digest('hex'),
      legacy: createHash('sha256').update(legacy.text).digest('hex'),
    },
  };
}

async function ensureCompetitors(competitorKeys) {
  const packages = competitorKeys.map((key) => COMPETITOR_PACKAGES[key]);
  const missing = [];
  for (const name of packages) {
    const version = VERSIONS[name];
    try {
      const installed = JSON.parse(
        await readFile(
          path.join(WORKDIR, 'node_modules', name, 'package.json'),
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
  console.error(
    `Installing competitors into ${WORKDIR} (network, before any measurement)`,
  );
  await new Promise((resolve, reject) => {
    const child = spawn(
      process.platform === 'win32' ? 'npm.cmd' : 'npm',
      [
        'install',
        '--prefix',
        WORKDIR,
        '--no-audit',
        '--no-fund',
        '--no-package-lock',
        ...specs,
      ],
      { stdio: 'inherit', shell: process.platform === 'win32' },
    );
    child.on('error', reject);
    child.on('exit', (code) =>
      code === 0 ? resolve() : reject(new Error(`npm install exited ${code}`)),
    );
  });
}

function winQuote(value) {
  if (!/[\s"]/.test(value)) return value;
  return `"${value.replaceAll(/(\\*)"/g, '$1$1\\"').replace(/(\\+)$/, '$1$1')}"`;
}

const PS_SCRIPT = [
  "$ErrorActionPreference='Stop'",
  '$psi=New-Object System.Diagnostics.ProcessStartInfo',
  '$psi.FileName=$env:BENCH_FILE',
  '$psi.Arguments=$env:BENCH_ARGS_CMD',
  '$psi.WorkingDirectory=$env:BENCH_CWD',
  '$psi.UseShellExecute=$false',
  '$psi.RedirectStandardOutput=$true',
  '$psi.RedirectStandardError=$true',
  '$p=New-Object System.Diagnostics.Process',
  '$p.StartInfo=$psi',
  '$sw=[Diagnostics.Stopwatch]::StartNew()',
  '[void]$p.Start()',
  '$oTask=$p.StandardOutput.ReadToEndAsync()',
  '$eTask=$p.StandardError.ReadToEndAsync()',
  '$peak=0',
  'while(-not $p.HasExited){try{$p.Refresh();$m=$p.PeakWorkingSet64;if($m -gt $peak){$peak=$m}}catch{};Start-Sleep -Milliseconds 20}',
  '$p.WaitForExit()',
  '$sw.Stop()',
  '$o=$oTask.GetAwaiter().GetResult()',
  '$e=$eTask.GetAwaiter().GetResult()',
  '@{wallMs=[math]::Round($sw.Elapsed.TotalMilliseconds,1);peakRss=[int64]$peak;exitCode=$p.ExitCode;stdout=$o;stderr=$e}|ConvertTo-Json -Compress',
].join(';');

function measureProcess(file, args, cwd) {
  return new Promise((resolve, reject) => {
    const child = spawn(
      'powershell.exe',
      [
        '-NoLogo',
        '-NoProfile',
        '-NonInteractive',
        '-ExecutionPolicy',
        'Bypass',
        '-Command',
        PS_SCRIPT,
      ],
      {
        cwd: ROOT,
        env: {
          ...process.env,
          BENCH_FILE: file,
          BENCH_ARGS_CMD: args.map((arg) => winQuote(arg)).join(' '),
          BENCH_CWD: cwd,
        },
        windowsHide: true,
      },
    );
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => {
      stdout += chunk;
    });
    child.stderr.on('data', (chunk) => {
      stderr += chunk;
    });
    child.on('error', reject);
    child.on('exit', (code) => {
      const line = stdout.split(/\r?\n/).find((item) => item.startsWith('{'));
      if (!line)
        return reject(
          new Error(
            `Measurement wrapper failed (${code}): ${stderr || stdout}`,
          ),
        );
      try {
        resolve(JSON.parse(line));
      } catch (error) {
        reject(error);
      }
    });
  });
}

async function writeRunners(competitorKeys) {
  const pkg = (name) =>
    pathToFileURL(path.join(WORKDIR, 'node_modules', name)).href;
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
  await mkdir(RUNNERS, { recursive: true });
  for (const { name, body } of files) {
    await writeFile(path.join(RUNNERS, name), body);
  }
}

function toolDefinitions() {
  const node = process.execPath;
  return [
    {
      key: 'tolkira-messages',
      label: 'Tolkira (Messages)',
      format: 'messages',
      entry: 'report.html',
      command: (input, out) => ({
        file: node,
        args: [
          path.join(ROOT, 'dist', 'cli.js'),
          input.messagesFile,
          '--out',
          path.join(out, 'report.html'),
        ],
      }),
    },
    {
      key: 'tolkira-legacy',
      label: 'Tolkira (legacy JSON)',
      format: 'legacy',
      entry: 'report.html',
      command: (input, out) => ({
        file: node,
        args: [
          path.join(ROOT, 'dist', 'cli.js'),
          input.legacyFile,
          '--out',
          path.join(out, 'report.html'),
        ],
      }),
    },
    {
      key: 'ochf',
      label: '@cucumber/html-formatter 24.4.0',
      format: 'messages',
      entry: 'report.html',
      command: (input, out) => ({
        file: node,
        args: [
          path.join(RUNNERS, 'formatter.mjs'),
          input.messagesFile,
          path.join(out, 'report.html'),
        ],
      }),
    },
    {
      key: 'chr',
      label: 'cucumber-html-reporter 7.2.0',
      format: 'legacy',
      entry: 'report.html',
      command: (input, out) => ({
        file: node,
        args: [
          path.join(RUNNERS, 'reporter.cjs'),
          input.legacyFile,
          path.join(out, 'report.html'),
        ],
      }),
    },
    {
      key: 'mchr',
      label: 'multiple-cucumber-html-reporter 4.7.0',
      format: 'legacy',
      entry: 'index.html',
      command: (input, out) => ({
        file: node,
        args: [path.join(RUNNERS, 'multiple.mjs'), input.legacyDir, out],
      }),
    },
  ];
}

async function walk(dir) {
  let total = 0;
  let files = 0;
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const nested = await walk(full);
      total += nested.total;
      files += nested.files;
    } else if (entry.isFile()) {
      total += (await stat(full)).size;
      files += 1;
    }
  }
  return { total, files };
}

async function outputBytes(dir, entry) {
  const info = await stat(dir);
  const result = info.isDirectory()
    ? await walk(dir)
    : { total: info.size, files: 1 };
  return { ...result, entryBytes: (await stat(path.join(dir, entry))).size };
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function range(values) {
  return {
    median: median(values),
    min: Math.min(...values),
    max: Math.max(...values),
  };
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.map': 'application/json',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
};

function serve(root) {
  const server = http.createServer(async (request, response) => {
    try {
      const url = new URL(request.url, 'http://127.0.0.1');
      let file = path.join(root, decodeURIComponent(url.pathname));
      if (!path.resolve(file).startsWith(path.resolve(root)))
        throw new Error('outside root');
      if ((await stat(file)).isDirectory())
        file = path.join(file, 'index.html');
      const body = await readFile(file);
      response.writeHead(200, {
        'Content-Type': MIME[path.extname(file)] ?? 'application/octet-stream',
        'Cache-Control': 'no-store',
      });
      response.end(body);
    } catch {
      response.writeHead(404, { 'Content-Type': 'text/plain' });
      response.end('not found');
    }
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

async function measurePage(browser, url, runs, warmups) {
  const samples = [];
  const externalRequests = { count: 0 };
  for (let run = 0; run < warmups + runs; run += 1) {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
    });
    await context.route('**/*', (route) => {
      const target = new URL(route.request().url());
      if (target.hostname === '127.0.0.1' || target.hostname === 'localhost')
        return route.continue();
      externalRequests.count += 1;
      return route.abort();
    });
    const page = await context.newPage();
    await page.goto(url, { waitUntil: 'load', timeout: 180000 });
    await page.waitForTimeout(500);
    const metrics = await page.evaluate(() => {
      const nav = performance.getEntriesByType('navigation')[0];
      const fcp = performance.getEntriesByName('first-contentful-paint')[0];
      const resources = performance.getEntriesByType('resource');
      return {
        fcp: fcp ? fcp.startTime : null,
        domContentLoaded: nav ? nav.domContentLoadedEventEnd : null,
        load: nav ? nav.loadEventEnd : null,
        heap: performance.memory ? performance.memory.usedJSHeapSize : null,
        requests: 1 + resources.length,
        nodes: document.getElementsByTagName('*').length,
      };
    });
    await context.close();
    if (run >= warmups) samples.push(metrics);
  }
  return { samples, externalRequests: externalRequests.count };
}

function summarizePage({ samples, externalRequests }) {
  return {
    externalRequests,
    fcp: range(samples.map((item) => item.fcp)),
    domContentLoaded: range(samples.map((item) => item.domContentLoaded)),
    load: range(samples.map((item) => item.load)),
    heap: range(samples.map((item) => item.heap)),
    requests: median(samples.map((item) => item.requests)),
    nodes: median(samples.map((item) => item.nodes)),
    samples,
  };
}

async function largestFeaturePage(entry) {
  const dir = path.join(path.dirname(entry), 'features');
  let best = null;
  for (const name of await readdir(dir)) {
    if (!name.endsWith('.html')) continue;
    const file = path.join(dir, name);
    const size = (await stat(file)).size;
    if (!best || size > best.size) best = { file, size };
  }
  return best?.file;
}

function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

function isSha256(value) {
  return typeof value === 'string' && /^[0-9a-f]{64}$/.test(value);
}

function sameIdentity(a, b) {
  return HOST_FIELDS.every((field) => a?.[field] === b?.[field]);
}

function resolveSelectedTools() {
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
  return toolDefinitions().filter((tool) => selected.has(tool.key));
}

function guardHost() {
  if (process.platform !== 'win32') {
    throw usageError(
      `unsupported host: benchmark requires Windows/PowerShell (win32), got ${process.platform}`,
    );
  }
  const probe = spawnSync(
    'powershell.exe',
    ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', 'exit 0'],
    { encoding: 'utf8', windowsHide: true, timeout: 15000 },
  );
  if (probe.error || probe.status !== 0) {
    throw usageError(
      'unsupported host: PowerShell (powershell.exe) is required for peak-RSS measurement',
    );
  }
}

function finiteBrowserSample(sample) {
  return (
    isRecord(sample) &&
    ['fcp', 'domContentLoaded', 'load', 'heap', 'nodes', 'requests'].every(
      (field) => isFiniteNumber(sample[field]),
    )
  );
}

function browserMetricsValid(entry) {
  return (
    isRecord(entry) &&
    !entry.error &&
    Array.isArray(entry.samples) &&
    entry.samples.length === 5 &&
    entry.samples.every(finiteBrowserSample) &&
    isRecord(entry.load) &&
    isFiniteNumber(entry.load.median) &&
    isRecord(entry.fcp) &&
    isFiniteNumber(entry.fcp.median) &&
    isRecord(entry.domContentLoaded) &&
    isFiniteNumber(entry.domContentLoaded.median) &&
    isRecord(entry.heap) &&
    isFiniteNumber(entry.heap.median) &&
    isFiniteNumber(entry.nodes) &&
    isFiniteNumber(entry.requests)
  );
}

function validateBaseline(baseline) {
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
    for (const field of ['features', 'scenarios', 'steps', 'attachments']) {
      if (!isFiniteNumber(fixture.counts[field]) || fixture.counts[field] < 0) {
        throw usageError(`baseline fixture ${size} missing counts.${field}`);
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
        !isFiniteNumber(run.wallMs) ||
        !isFiniteNumber(run.peakRss)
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
      !isFiniteNumber(browser.externalRequests) ||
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

async function loadAndValidateBaseline() {
  if (cli.baseline === undefined) return null;
  if (cli.baseline === true || BASELINE_PATH === null) {
    throw usageError('--baseline requires a JSON path');
  }
  if (cli['skip-browser']) {
    throw usageError('--skip-browser is not allowed with --baseline');
  }
  if (RUNS !== 5 || WARMUPS !== 1) {
    throw usageError('target evaluation requires --runs=5 --warmup=1');
  }
  if (!sizes.includes(5000) || !sizes.includes(10000)) {
    throw usageError(
      'target evaluation requires --sizes to include 5000 and 10000',
    );
  }
  let raw;
  try {
    raw = await readFile(BASELINE_PATH, 'utf8');
  } catch (error) {
    throw usageError(
      `Cannot read baseline ${BASELINE_PATH}: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
  let baseline;
  try {
    baseline = JSON.parse(raw);
  } catch (error) {
    throw usageError(
      `Invalid baseline JSON: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
  validateBaseline(baseline);
  return baseline;
}

function deriveTargets({ format, baselineGeneration, baselineBrowser }) {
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

function evaluateTargets(report, baseline) {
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
        (run) => isFiniteNumber(run.wallMs) && isFiniteNumber(run.peakRss),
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
      isFiniteNumber(curWallMedian) && curWallMedian <= wallTarget,
      `${size} ${tool} generation wall median missed target ${wallTarget} ms`,
    );
    addCheck(
      size,
      tool,
      'peakRssBytes',
      baselineRssMedian,
      rssTargetBytes,
      curRssMedian,
      isFiniteNumber(curRssMedian) && curRssMedian <= rssTargetBytes,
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
      isFiniteNumber(curLoadMedian) && curLoadMedian <= loadTarget,
      `${size} ${tool} browser load median missed target ${loadTarget} ms`,
    );
  }
  return {
    pass: checks.every((check) => check.pass),
    checks,
    failures,
  };
}

async function main() {
  const selectedTools = resolveSelectedTools();
  const baseline = await loadAndValidateBaseline();
  guardHost();

  await mkdir(WORKDIR, { recursive: true });
  await mkdir(OUT, { recursive: true });
  const competitorKeys = selectedTools
    .map((tool) => tool.key)
    .filter((key) => COMPETITOR_PACKAGES[key] !== undefined);
  await ensureCompetitors(competitorKeys);
  await writeRunners(competitorKeys);
  const fixtures = [];
  for (const size of sizes) fixtures.push(await ensureFixtures(size));
  const tools = selectedTools;

  const generation = {};
  for (const input of fixtures) {
    generation[input.total] = {};
    const states = tools.map((tool) => {
      const outDir = path.join(OUT, `${tool.key}-${input.total}`);
      const trackSha = tool.key.startsWith('tolkira-');
      return {
        tool,
        outDir,
        runs: [],
        error: null,
        clean: () => rm(outDir, { recursive: true, force: true }),
        execute: async () => {
          await mkdir(outDir, { recursive: true });
          const { file, args } = tool.command(input, outDir);
          const measured = await measureProcess(file, args, ROOT);
          if (measured.exitCode !== 0)
            throw new Error(
              `${tool.key} exited ${measured.exitCode}: ${(measured.stderr || measured.stdout).slice(0, 500)}`,
            );
          const entryFile = path.join(outDir, tool.entry);
          const sha256 = trackSha
            ? createHash('sha256')
                .update(await readFile(entryFile))
                .digest('hex')
            : undefined;
          return {
            wallMs: measured.wallMs,
            peakRss: measured.peakRss,
            exitCode: measured.exitCode,
            bytes: await outputBytes(outDir, tool.entry),
            ...(sha256 === undefined ? {} : { sha256 }),
          };
        },
      };
    });
    for (const state of states) {
      try {
        await state.clean();
        await state.execute();
      } catch (error) {
        state.error = String(error);
      }
    }
    // Rotate the tool order per round so host drift does not favour one entry point.
    for (let round = 0; round < RUNS; round += 1) {
      for (let k = 0; k < states.length; k += 1) {
        const state = states[(k + round) % states.length];
        if (state.error) continue;
        try {
          await state.clean();
          state.runs.push(await state.execute());
        } catch (error) {
          state.error = String(error);
        }
      }
    }
    for (const state of states) {
      const { tool } = state;
      if (state.error || state.runs.length === 0) {
        generation[input.total][tool.key] = {
          label: tool.label,
          format: tool.format,
          error: state.error ?? 'no successful runs',
        };
        console.error(`${input.total} ${tool.key}: FAILED ${state.error}`);
        continue;
      }
      const runs = state.runs;
      const last = runs.at(-1);
      const trackSha = tool.key.startsWith('tolkira-');
      generation[input.total][tool.key] = {
        label: tool.label,
        format: tool.format,
        entry: path.join(state.outDir, tool.entry),
        runs,
        wallMs: range(runs.map((item) => item.wallMs)),
        peakRss: range(runs.map((item) => item.peakRss)),
        outputBytes: range(runs.map((item) => item.bytes.total)),
        entryBytes: range(runs.map((item) => item.bytes.entryBytes)),
        files: last.bytes.files,
        ...(trackSha ? { reportSha256: runs[0].sha256 } : {}),
      };
      console.error(
        `${input.total} ${tool.key}: ${median(runs.map((item) => item.wallMs))} ms, ${last.bytes.total} B`,
      );
    }
  }

  const browserResults = {};
  let chromiumVersion = null;
  if (!cli['skip-browser']) {
    const server = await serve(OUT);
    const browser = await chromium.launch({
      headless: true,
      args: [
        '--enable-precise-memory-info',
        '--disable-background-networking',
        '--disable-component-update',
        '--no-default-browser-check',
      ],
    });
    try {
      chromiumVersion = browser.version();
      const base = `http://127.0.0.1:${server.address().port}`;
      for (const [size, toolResults] of Object.entries(generation)) {
        browserResults[size] = {};
        for (const [key, result] of Object.entries(toolResults)) {
          if (result.error) continue;
          const urlFor = (file) =>
            `${base}/${path.relative(OUT, file).split(path.sep).join('/')}`;
          try {
            browserResults[size][key] = summarizePage(
              await measurePage(browser, urlFor(result.entry), RUNS, WARMUPS),
            );
            // The MCHR entry is an overview; its scenario content lives on feature pages.
            if (key === 'mchr') {
              try {
                const deep = await largestFeaturePage(result.entry);
                if (deep)
                  browserResults[size][key].deep = {
                    file: path.basename(deep),
                    ...summarizePage(
                      await measurePage(browser, urlFor(deep), RUNS, WARMUPS),
                    ),
                  };
              } catch (error) {
                browserResults[size][key].deep = { error: String(error) };
              }
            }
            console.error(
              `${size} ${key}: FCP ${browserResults[size][key].fcp.median} ms, load ${browserResults[size][key].load.median} ms`,
            );
          } catch (error) {
            browserResults[size][key] = { error: String(error) };
            console.error(`${size} ${key}: browser FAILED ${String(error)}`);
          }
        }
      }
    } finally {
      await browser.close();
      server.close();
    }
  }

  const npmVersion = await new Promise((resolve) => {
    const child =
      process.platform === 'win32'
        ? spawn('cmd.exe', ['/d', '/s', '/c', 'npm --version'], {
            windowsHide: true,
          })
        : spawn('npm', ['--version']);
    let text = '';
    child.stdout.on('data', (chunk) => {
      text += chunk;
    });
    child.on('close', () => resolve(text.trim()));
    child.on('error', () => resolve(null));
  });
  const tolkiraVersion = JSON.parse(
    await readFile(path.join(ROOT, 'package.json'), 'utf8'),
  ).version;
  const readInstalledVersion = async (packageName) =>
    JSON.parse(
      await readFile(
        path.join(ROOT, 'node_modules', packageName, 'package.json'),
        'utf8',
      ),
    ).version;
  const playwrightVersion = await readInstalledVersion('playwright');
  const playwrightCoreVersion = await readInstalledVersion('playwright-core');
  const commitResult = spawnSync('git', ['rev-parse', 'HEAD'], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  const commit = commitResult.status === 0 ? commitResult.stdout.trim() : null;
  const toolVersions = { tolkira: tolkiraVersion };
  for (const key of competitorKeys) {
    const packageName = COMPETITOR_PACKAGES[key];
    const installed = JSON.parse(
      await readFile(
        path.join(WORKDIR, 'node_modules', packageName, 'package.json'),
        'utf8',
      ),
    );
    toolVersions[packageName] = installed.version;
  }
  const software = {
    node: process.version,
    npm: npmVersion,
    os: `${os.version()} ${os.release()}`,
    platform: `${os.platform()} ${os.arch()}`,
    cpu: os.cpus()[0]?.model?.trim(),
    cores: os.cpus().length,
    totalMemoryBytes: os.totalmem(),
    playwright: playwrightVersion,
    playwrightCore: playwrightCoreVersion,
    chromium: chromiumVersion,
    tolkira: tolkiraVersion,
    commit,
    tools: toolVersions,
  };
  const report = {
    generatedAt: new Date().toISOString(),
    host: os.hostname(),
    protocol: {
      runs: RUNS,
      warmups: WARMUPS,
      viewport: [1440, 900],
      server:
        '127.0.0.1 static, Cache-Control: no-store, fresh browser context per load',
    },
    selectedTools: tools.map((tool) => tool.key),
    software,
    fixtures,
    generation,
    browser: browserResults,
  };
  if (baseline) {
    const evaluation = evaluateTargets(report, baseline);
    report.evaluation = evaluation;
    for (const check of evaluation.checks) {
      console.error(
        `${check.pass ? 'PASS' : 'FAIL'} ${check.size} ${check.tool} ${check.metric} baseline=${JSON.stringify(check.baseline)} target=${JSON.stringify(check.target)} observed=${JSON.stringify(check.observed)}`,
      );
    }
    for (const failure of evaluation.failures) {
      console.error(failure);
    }
    console.error(`Target evaluation: ${evaluation.pass ? 'PASS' : 'FAIL'}`);
    if (!evaluation.pass) process.exitCode = 1;
  }
  if (RESULTS) {
    await mkdir(path.dirname(RESULTS), { recursive: true });
    await writeFile(RESULTS, `${JSON.stringify(report, null, 2)}\n`);
  }
  console.log(JSON.stringify(report, null, 2));
}

main().catch((error) => {
  if (error && error.exitCode === 2) {
    console.error(error.message);
    process.exitCode = 2;
  } else {
    console.error(error);
    process.exitCode = 1;
  }
});
