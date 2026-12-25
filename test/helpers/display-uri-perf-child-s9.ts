import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const entry = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  '..',
  'src',
  'display-path.ts',
);

let bundlePromise: Promise<string> | undefined;

function perfBundle(): Promise<string> {
  bundlePromise ??= build({
    entryPoints: [entry],
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    target: 'node22',
    logLevel: 'silent',
  }).then((result) => {
    const text = result.outputFiles?.[0]?.text;
    if (text === undefined) throw new Error('esbuild produced no perf bundle');
    return text;
  });
  return bundlePromise;
}

const prelude = `
import v8 from 'node:v8';
const __mem = () => process.memoryUsage();
const __alloc = () => {
  const total = v8.getHeapStatistics().total_allocated_bytes;
  return typeof total === 'number' ? total : null;
};
const __settle = () => {
  let prev = __mem();
  for (let i = 0; i < 6; i += 1) {
    gc();
    gc();
    const next = __mem();
    if (
      next.arrayBuffers === prev.arrayBuffers &&
      Math.abs(next.heapUsed - prev.heapUsed) < 1000000
    )
      return;
    prev = next;
  }
};
const __measured = (uri, runs = 5) => {
  displayUri(uri);
  const samples = [];
  let display = '';
  for (let i = 0; i < runs; i += 1) {
    const started = performance.now();
    display = displayUri(uri);
    samples.push(performance.now() - started);
  }
  samples.sort((left, right) => left - right);
  return { ms: samples[Math.floor(samples.length / 2)], display };
};
const __runMemory = (uri, expected, forbidden = 'alice', settled = false) => {
  __settle();
  const before = __mem();
  const beforeAlloc = __alloc();
  const started = performance.now();
  let display = displayUri(uri);
  const ms = performance.now() - started;
  const peak = __mem();
  const afterAlloc = __alloc();
  if (settled) __settle();
  const after = __mem();
  const da =
    beforeAlloc !== null && afterAlloc !== null
      ? (afterAlloc - beforeAlloc) / 1048576
      : null;
  const ok =
    display === expected &&
    !display.includes(forbidden) &&
    displayUri(display) === display;
  display = '';
  expected = '';
  __settle();
  const retained = __mem();
  return {
    ok,
    ms,
    dh: (after.heapUsed - before.heapUsed) / 1048576,
    db: (after.arrayBuffers - before.arrayBuffers) / 1048576,
    de: (after.external - before.external) / 1048576,
    dr: (after.rss - before.rss) / 1048576,
    ph: (peak.heapUsed - before.heapUsed) / 1048576,
    pb: (peak.arrayBuffers - before.arrayBuffers) / 1048576,
    pe: (peak.external - before.external) / 1048576,
    pr: (peak.rss - before.rss) / 1048576,
    rh: (retained.heapUsed - before.heapUsed) / 1048576,
    rb: (retained.arrayBuffers - before.arrayBuffers) / 1048576,
    da,
  };
};
const __out = (value) => process.stdout.write(JSON.stringify(value));
`;

const childEnv: NodeJS.ProcessEnv = { ...process.env };
for (const key of Object.keys(childEnv)) {
  if (key.startsWith('VITEST_') || key === 'NODE_V8_COVERAGE') {
    delete childEnv[key];
  }
}

export async function runPerfChild<T>(
  code: string,
  timeoutMs = 60_000,
): Promise<T> {
  const script = `${await perfBundle()}\n${prelude}\n${code}`;
  const result = spawnSync(
    process.execPath,
    ['--expose-gc', '--input-type=module'],
    {
      input: script,
      encoding: 'utf8',
      timeout: timeoutMs,
      killSignal: 'SIGKILL',
      env: childEnv,
      maxBuffer: 16 * 1024 * 1024,
    },
  );
  if (result.error) {
    throw new Error(`perf child failed to start: ${result.error.message}`);
  }
  if (result.status !== 0) {
    throw new Error(
      `perf child exited ${result.status}: ${(result.stderr ?? '').slice(0, 2000)}`,
    );
  }
  return JSON.parse((result.stdout ?? '').trim()) as T;
}
