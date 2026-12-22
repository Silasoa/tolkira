// Performance comparison: Tolkira vs established Cucumber HTML reporters.
// Run `npm run build` first. Competitors install into a temp workdir, never the repo.
// Usage: node scripts/bench-compare.mjs [--sizes=123,2000,5000] [--runs=5]
//        [--warmup=1] [--workdir=<dir>] [--out=<results.json>] [--skip-browser]
//        [--only=tolkira-messages,tolkira-legacy,ochf,chr,mchr]
//        [--baseline=<baseline.json>]
// Inputs are generated deterministically by bench-compare-contract.mjs; no network during runs.
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { realpathSync } from 'node:fs';
import { mkdir, open, readFile, readdir, rm, stat } from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  competitorKeysFor,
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
  softwareMetadata,
  usageError,
  validateBaseline,
  validateBaselineInvocation,
  writeRunners,
  writeResultsJson,
} from './bench-compare-contract.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');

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
      if (!line) {
        reject(
          new Error(
            `Measurement wrapper failed (${code}): ${stderr || stdout}`,
          ),
        );
        return;
      }
      try {
        resolve(JSON.parse(line));
      } catch (error) {
        reject(error);
      }
    });
  });
}

function toolDefinitions(root, runnersDir) {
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
          path.join(root, 'dist', 'cli.js'),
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
          path.join(root, 'dist', 'cli.js'),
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
          path.join(runnersDir, 'formatter.mjs'),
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
          path.join(runnersDir, 'reporter.cjs'),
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
        args: [path.join(runnersDir, 'multiple.mjs'), input.legacyDir, out],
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

async function readStatic(file) {
  let handle = await open(file, 'r', 0o600);
  try {
    if ((await handle.stat()).isDirectory()) {
      await handle.close();
      file = path.join(file, 'index.html');
      handle = await open(file, 'r', 0o600);
    }
    return { file, body: await handle.readFile() };
  } finally {
    await handle.close().catch(() => undefined);
  }
}

export function serve(root) {
  const server = http.createServer(async (request, response) => {
    try {
      const url = new URL(request.url, 'http://127.0.0.1');
      let file = path.join(root, decodeURIComponent(url.pathname));
      if (!path.resolve(file).startsWith(path.resolve(root)))
        throw new Error('outside root');
      const served = await readStatic(file);
      file = served.file;
      response.writeHead(200, {
        'Content-Type': MIME[path.extname(file)] ?? 'application/octet-stream',
        'Cache-Control': 'no-store',
      });
      response.end(served.body);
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

async function loadAndValidateBaseline(cli, config, selectedKeys) {
  if (cli.baseline === undefined) return null;
  validateBaselineInvocation(cli, {
    sizes: config.sizes,
    runs: config.runs,
    warmups: config.warmups,
    selectedKeys,
  });
  let raw;
  try {
    raw = await readFile(config.baselinePath, 'utf8');
  } catch (error) {
    throw usageError(
      `Cannot read baseline ${config.baselinePath}: ${error instanceof Error ? error.message : String(error)}`,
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

async function main() {
  const cli = parseArgv(process.argv.slice(2));
  const config = resolveRunConfig(cli);
  const selectedKeys = resolveSelectedToolKeys(cli);
  const baseline = await loadAndValidateBaseline(cli, config, selectedKeys);
  guardHost();
  const competitorKeys = competitorKeysFor(selectedKeys);

  await mkdir(config.workdir, { recursive: true });
  await mkdir(config.out, { recursive: true });
  await ensureCompetitors(competitorKeys, { workdir: config.workdir });
  await writeRunners(competitorKeys, {
    workdir: config.workdir,
    runnersDir: config.runners,
  });
  const fixtures = [];
  for (const size of config.sizes) {
    fixtures.push(
      await ensureFixtures(size, { fixturesRoot: config.fixtures }),
    );
  }
  const tools = toolDefinitions(ROOT, config.runners).filter((tool) =>
    selectedKeys.includes(tool.key),
  );

  const generation = {};
  for (const input of fixtures) {
    generation[input.total] = {};
    const states = tools.map((tool) => {
      const outDir = path.join(config.out, `${tool.key}-${input.total}`);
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
    for (let round = 0; round < config.runs; round += 1) {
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
      generation[input.total][tool.key] = generationEntry({
        tool,
        entry: path.join(state.outDir, tool.entry),
        runs,
        trackSha,
      });
      console.error(
        `${input.total} ${tool.key}: ${median(runs.map((item) => item.wallMs))} ms, ${last.bytes.total} B`,
      );
    }
  }

  const browserResults = {};
  let chromiumVersion = null;
  if (!cli['skip-browser']) {
    const { chromium } = await import('playwright');
    const server = await serve(config.out);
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
            `${base}/${path.relative(config.out, file).split(path.sep).join('/')}`;
          try {
            browserResults[size][key] = summarizePage(
              await measurePage(
                browser,
                urlFor(result.entry),
                config.runs,
                config.warmups,
              ),
            );
            // The MCHR entry is an overview; its scenario content lives on feature pages.
            if (key === 'mchr') {
              try {
                const deep = await largestFeaturePage(result.entry);
                if (deep)
                  browserResults[size][key].deep = {
                    file: path.basename(deep),
                    ...summarizePage(
                      await measurePage(
                        browser,
                        urlFor(deep),
                        config.runs,
                        config.warmups,
                      ),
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
  const toolVersions = {
    tolkira: tolkiraVersion,
    ...(await readCompetitorVersions(competitorKeys, {
      workdir: config.workdir,
    })),
  };
  const software = softwareMetadata({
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
  });
  const report = {
    generatedAt: new Date().toISOString(),
    host: os.hostname(),
    protocol: {
      runs: config.runs,
      warmups: config.warmups,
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
    process.exitCode = exitCodeForEvaluation(evaluation);
  }
  if (config.results) {
    await writeResultsJson(config.results, report);
  }
  console.log(JSON.stringify(report, null, 2));
}

if (
  process.argv[1] !== undefined &&
  realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))
) {
  main().catch((error) => {
    if (error && error.exitCode === 2) {
      console.error(error.message);
      process.exitCode = 2;
    } else {
      console.error(error);
      process.exitCode = 1;
    }
  });
}
