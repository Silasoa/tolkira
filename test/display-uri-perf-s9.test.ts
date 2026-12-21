import { describe, expect, it } from 'vitest';
import { runPerfChild } from './display-uri-perf-child-s9.js';

const USER = 'alice';
const BASE = `file:///home/${USER}/proj/`;
const SMALL_BYTES = 128_000;
const LARGE_BYTES = 512_000;
const CHILD_TIMEOUT = 60_000;

interface Timed {
  ms: number;
  display: string;
}

interface MemoryRow {
  ok: boolean;
  ms: number;
  dh: number;
  db: number;
  de: number;
  dr: number;
  rh: number;
  rb: number;
}

function memoryChild(
  setup: string,
  expected: string,
  forbidden?: string,
): Promise<MemoryRow> {
  return runPerfChild<MemoryRow>(
    `${setup}\n__out(__runMemory(uri, ${expected}${
      forbidden === undefined ? '' : `, ${JSON.stringify(forbidden)}`
    }));`,
    CHILD_TIMEOUT,
  );
}

function expectMemory(
  result: MemoryRow,
  limits: {
    ms: number;
    heap: number;
    buffers: number;
    external: number;
    rss: number;
    retainedHeap?: number;
    retainedBuffers?: number;
  },
  name: string,
): void {
  expect(result.ms, name).toBeLessThan(limits.ms);
  expect(result.dh, name).toBeLessThan(limits.heap);
  expect(result.db, name).toBeLessThan(limits.buffers);
  expect(result.de, name).toBeLessThan(limits.external);
  expect(result.dr, name).toBeLessThan(limits.rss);
  expect(result.rh, name).toBeLessThan(limits.retainedHeap ?? 16);
  expect(result.rb, name).toBeLessThan(limits.retainedBuffers ?? 8);
}

describe('display URI decoder performance and scaling', () => {
  // Each measurement runs in a fresh, coverage-free child process so timings
  // and memory deltas are cold-process reproducible and do not inherit V8
  // coverage or worker warmup state.
  it.each([
    { name: 'invalid two-byte prefix', segment: '%C3%28' },
    { name: 'decoded percent escape', segment: '%25' },
    { name: 'valid two-byte UTF-8', segment: '%C3%A9' },
    { name: 'valid ASCII escape', segment: '%41' },
    { name: 'valid multibyte plus malformed', segment: '%C3%A9%C3%28' },
    { name: 'overlong UTF-8 pre-scan failure', segment: '%E0%80%80' },
    { name: 'slash-bearing escape and control', segment: 'a\u001b/\u0007' },
    {
      name: 'slash-bearing OSC escape and control',
      segment: 'a\u001b]0;foo/bar\u0007',
    },
  ])(
    'enters the decoder linearly for $name at 128 KB and 512 KB',
    async ({ segment }) => {
      const { small, large } = await runPerfChild<{
        small: Timed;
        large: Timed;
      }>(
        `const segment = ${JSON.stringify(segment)};
const chunk = segment.repeat(Math.ceil(66 / segment.length)) + '/';
const make = (bytes) =>
  ${JSON.stringify(BASE)} +
  chunk.repeat(Math.max(1, Math.floor(bytes / chunk.length))) +
  'login.feature';
__out({ small: __measured(make(${SMALL_BYTES})), large: __measured(make(${LARGE_BYTES})) });`,
        CHILD_TIMEOUT,
      );
      const chunk = segment.repeat(Math.ceil(66 / segment.length));
      const expected = segment.includes('\u001b')
        ? 'a/a/login.feature'
        : `${chunk}/${chunk}/login.feature`;

      for (const result of [small, large]) {
        expect(result.display).toBe(expected);
        expect(result.display).not.toContain(USER);
      }
      expect(large.ms).toBeLessThan(4000);
      expect(large.ms).toBeLessThanOrEqual(small.ms * 8 + 5);
    },
    CHILD_TIMEOUT,
  );

  it(
    'stays bounded for a decoder-entering segment of 250k encoded percents',
    async () => {
      const segment = '%25'.repeat(250_000);
      const { small, large } = await runPerfChild<{
        small: Timed;
        large: Timed;
      }>(
        `const make = (count) =>
  ${JSON.stringify(BASE)} + '%25'.repeat(count) + 'login.feature';
__out({ small: __measured(make(62500)), large: __measured(make(250000)) });`,
        CHILD_TIMEOUT,
      );

      expect(large.display).toBe(`proj/${segment}login.feature`);
      expect(large.display).not.toContain(USER);
      expect(small.display).not.toContain(USER);
      expect(large.ms).toBeLessThan(4000);
      expect(large.ms).toBeLessThanOrEqual(small.ms * 8 + 10);
    },
    CHILD_TIMEOUT,
  );

  it(
    'scales linearly for many parent segments after a large home-like segment',
    async () => {
      const { small, large } = await runPerfChild<{
        small: Timed;
        large: Timed;
      }>(
        `const homeLike = (length) =>
  'file:///Users' +
  '.'.repeat(length) +
  '/' +
  '../'.repeat(length) +
  ${JSON.stringify(`${USER}/proj/login.feature`)};
__out({ small: __measured(homeLike(32000)), large: __measured(homeLike(256000)) });`,
        CHILD_TIMEOUT,
      );

      expect(small.display).toBe('proj/login.feature');
      expect(large.display).toBe('proj/login.feature');
      expect(large.display).not.toContain(USER);
      expect(large.ms).toBeLessThan(4000);
      expect(large.ms).toBeLessThanOrEqual(small.ms * 12 + 5);
    },
    CHILD_TIMEOUT,
  );

  it(
    'keeps a single 4 MB decoder-entering segment within heap and time ceilings',
    async () => {
      const entries: {
        name: string;
        segment: string;
        limitMiB: number;
        bufferLimitMiB: number;
        rssLimitMiB: number;
        expected: string;
        forbidden?: string;
      }[] = [
        {
          name: 'decoded percent escapes',
          segment: '%25',
          limitMiB: 80,
          bufferLimitMiB: 56,
          rssLimitMiB: 128,
          expected: `'proj/' + segment.repeat(repetition) + 'login.feature'`,
        },
        {
          name: 'invalid two-byte UTF-8',
          segment: '%C3%28',
          limitMiB: 144,
          bufferLimitMiB: 64,
          rssLimitMiB: 192,
          expected: `'proj/' + segment.repeat(repetition) + 'login.feature'`,
        },
        {
          name: 'decoded control removal',
          segment: '%07',
          limitMiB: 72,
          bufferLimitMiB: 56,
          rssLimitMiB: 112,
          expected: `'proj/login.feature'`,
        },
        {
          name: 'overlong UTF-8 pre-scan failure',
          segment: '%E0%80%80',
          limitMiB: 48,
          bufferLimitMiB: 8,
          rssLimitMiB: 96,
          expected: `'proj/' + segment.repeat(repetition) + 'login.feature'`,
        },
        {
          name: 'slash-bearing escape and control spans',
          segment: '\u001b/\u0007',
          limitMiB: 96,
          bufferLimitMiB: 24,
          rssLimitMiB: 128,
          expected: `'proj/login.feature'`,
        },
        {
          name: 'repeated slash-bearing OSC spans',
          segment: '\u001b]0;foo/bar\u0007',
          limitMiB: 48,
          bufferLimitMiB: 16,
          rssLimitMiB: 64,
          expected: `'proj/login.feature'`,
        },
        {
          name: 'non-contiguous UTF-8 fallback chunks',
          segment: '%C3%07%A9',
          limitMiB: 144,
          bufferLimitMiB: 56,
          rssLimitMiB: 240,
          expected: `'proj/' + '\\u00e9'.repeat(repetition) + 'login.feature'`,
          forbidden: USER,
        },
      ];
      for (const entry of entries) {
        const repetition = Math.floor(4_000_000 / entry.segment.length);
        const result = await memoryChild(
          `const segment = ${JSON.stringify(entry.segment)};
const repetition = ${repetition};
const uri = ${JSON.stringify(BASE)} + segment.repeat(repetition) + 'login.feature';
const expected = ${entry.expected};`,
          'expected',
          entry.forbidden,
        );
        expect(result.ok, entry.name).toBe(true);
        expectMemory(
          result,
          {
            ms: 5000,
            heap: entry.limitMiB,
            buffers: entry.bufferLimitMiB,
            external: entry.bufferLimitMiB + 32,
            rss: entry.rssLimitMiB,
          },
          entry.name,
        );
      }
    },
    CHILD_TIMEOUT,
  );

  it(
    'keeps 4 MB separated slash-bearing escape spans within heap and time ceilings',
    async () => {
      const result = await memoryChild(
        `const uri =
  ${JSON.stringify(BASE)} + 'a\\u001b/\\u0007'.repeat(1000000) + 'login.feature';
const expected = 'a/a/login.feature';`,
        'expected',
      );

      expect(result.ok).toBe(true);
      expectMemory(
        result,
        {
          ms: 5000,
          heap: 144,
          buffers: 24,
          external: 48,
          rss: 240,
        },
        'separated escape spans',
      );
    },
    CHILD_TIMEOUT,
  );

  it(
    'keeps 32 long 4 MB OSC spans within heap, buffer, RSS and retention ceilings',
    async () => {
      const result = await memoryChild(
        `const uri =
  ${JSON.stringify(BASE)} +
  ('a\\u001b]0;' + 'x'.repeat(128000) + '/y\\u0007').repeat(32) +
  'login.feature';
const expected = 'a/a/login.feature';`,
        'expected',
      );

      expect(result.ok).toBe(true);
      expectMemory(
        result,
        {
          ms: 5000,
          heap: 24,
          buffers: 8,
          external: 40,
          rss: 64,
        },
        'long OSC spans',
      );
    },
    CHILD_TIMEOUT,
  );

  it(
    'keeps 4 MB authority @-gap runs within heap, buffer, RSS and time ceilings',
    async () => {
      const result = await memoryChild(
        `const uri = '//' + 'a\\u009d@\\u0007'.repeat(1000000) + '/x';
const expected = 'x';`,
        'expected',
        '@',
      );

      expect(result.ok).toBe(true);
      expectMemory(
        result,
        {
          ms: 5000,
          heap: 96,
          buffers: 24,
          external: 56,
          rss: 144,
        },
        'authority @-gap runs',
      );
    },
    CHILD_TIMEOUT,
  );

  it(
    'scales linearly for unwarmed 100k vs 400k post-home no-dot gap tokens',
    async () => {
      const time = (n: number): Promise<Timed> =>
        runPerfChild<Timed>(
          `const uri =
  'file:///home/' + '%\\u001b/\\u000700'.repeat(${n}) + '/login.feature';
const started = performance.now();
const display = displayUri(uri);
__out({ ms: performance.now() - started, display });`,
          CHILD_TIMEOUT,
        );
      const small = await time(100_000);
      const large = await time(400_000);

      for (const result of [small, large]) {
        expect(result.display).toBe('');
        expect(result.display).not.toContain(USER);
      }
      expect(large.ms).toBeLessThan(2000);
      expect(large.ms).toBeLessThanOrEqual(small.ms * 8 + 50);
    },
    CHILD_TIMEOUT,
  );

  it(
    'stays bounded for a CSI with millions of intermediate percent bytes',
    async () => {
      // Catastrophic-time smoke guard: the old slice/regex pct shape is also
      // below this ceiling on the reference host (~207 ms vs ~60 ms), so the
      // check bounds pathological growth rather than discriminating that shape.
      const { small, large } = await runPerfChild<{
        small: Timed;
        large: Timed;
      }>(
        `const make = (count) => 'a\\u001b[' + '%'.repeat(count) + '\\u0007';
__out({ small: __measured(make(1000000)), large: __measured(make(4000000)) });`,
        CHILD_TIMEOUT,
      );

      expect(large.display).toBe('a');
      expect(small.display).toBe('a');
      expect(large.ms).toBeLessThan(1000);
      expect(large.ms).toBeLessThanOrEqual(small.ms * 8 + 5);
    },
    CHILD_TIMEOUT,
  );

  it(
    'does not allocate offset maps for syntactically valid but undecodable escapes',
    async () => {
      for (const entry of [
        { name: 'invalid single-byte escapes', segment: '%FF', limitMs: 3000 },
        { name: 'truncated two-byte escapes', segment: '%C3', limitMs: 3000 },
        {
          name: 'overlong UTF-8 pre-scan failure',
          segment: '%E0%80%80',
          limitMs: 6000,
        },
      ]) {
        const repetition = Math.floor(4_000_000 / entry.segment.length);
        const result = await memoryChild(
          `const segment = ${JSON.stringify(entry.segment)};
const repetition = ${repetition};
const uri = ${JSON.stringify(BASE)} + segment.repeat(repetition) + 'login.feature';
const expected = 'proj/' + segment.repeat(repetition) + 'login.feature';`,
          'expected',
        );
        expect(result.ok, entry.name).toBe(true);
        expectMemory(
          result,
          {
            ms: entry.limitMs,
            heap: 32,
            buffers: 4,
            external: 8,
            rss: 192,
            retainedBuffers: 4,
          },
          entry.name,
        );
      }
    },
    CHILD_TIMEOUT,
  );

  it.each([
    {
      name: 'repeated literal file prefixes',
      small: 'file:'.repeat(20_000) + 'x',
      large: 'file:'.repeat(100_000) + 'x',
      expected: 'x',
    },
    {
      name: 'repeated encoded file prefixes',
      small: '%66ile:'.repeat(20_000) + 'x',
      large: '%66ile:'.repeat(100_000) + 'x',
      expected: 'x',
    },
    {
      name: 'encoded control prefix before a file URL',
      small: '%07'.repeat(20_000) + `file:///home/${USER}/proj/login.feature`,
      large: '%07'.repeat(100_000) + `file:///home/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'encoded space prefix before a file URL',
      small: '%20'.repeat(20_000) + `file:///home/${USER}/proj/login.feature`,
      large: '%20'.repeat(100_000) + `file:///home/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'encoded control prefix before a UNC authority',
      small:
        '%07'.repeat(20_000) +
        `//${USER}@localhost/home/${USER}/proj/login.feature`,
      large:
        '%07'.repeat(100_000) +
        `//${USER}@localhost/home/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
  ])(
    'scales linearly for $name',
    async ({ name, small, large, expected }) => {
      const result = await runPerfChild<{ short: Timed; long: Timed }>(
        `__out({ short: __measured(${JSON.stringify(small)}), long: __measured(${JSON.stringify(large)}) });`,
        CHILD_TIMEOUT,
      );

      for (const item of [result.short, result.long]) {
        expect(item.display, name).toBe(expected);
        expect(item.display, name).not.toContain(USER);
      }
      expect(result.long.ms, name).toBeLessThan(2000);
      expect(result.long.ms, name).toBeLessThanOrEqual(result.short.ms * 8 + 5);
    },
    CHILD_TIMEOUT,
  );

  it(
    'scales linearly for separator-bearing escape repetitions and long OSC spans',
    async () => {
      const { smallEsc, largeEsc, smallOsc, largeOsc } = await runPerfChild<{
        smallEsc: Timed;
        largeEsc: Timed;
        smallOsc: Timed;
        largeOsc: Timed;
      }>(
        `const esc = (n) =>
  ${JSON.stringify(BASE)} + '\\u001b/\\u0007'.repeat(n) + 'login.feature';
const osc = (payload) =>
  ${JSON.stringify(BASE)} +
  ('a\\u001b]0;' + 'x'.repeat(payload) + '/y\\u0007').repeat(32) +
  'login.feature';
__out({
  smallEsc: __measured(esc(250000)),
  largeEsc: __measured(esc(1000000)),
  smallOsc: __measured(osc(32000)),
  largeOsc: __measured(osc(128000)),
});`,
        CHILD_TIMEOUT,
      );

      expect(smallEsc.display).toBe('proj/login.feature');
      expect(largeEsc.display).toBe('proj/login.feature');
      expect(largeEsc.display).not.toContain(USER);
      expect(largeEsc.ms).toBeLessThan(4000);
      expect(largeEsc.ms).toBeLessThanOrEqual(smallEsc.ms * 8 + 5);

      for (const result of [smallOsc, largeOsc]) {
        expect(result.display).toBe('a/a/login.feature');
        expect(result.display).not.toContain(USER);
      }
      expect(largeOsc.ms).toBeLessThan(4000);
      expect(largeOsc.ms).toBeLessThanOrEqual(smallOsc.ms * 8 + 5);
    },
    CHILD_TIMEOUT,
  );

  it(
    'scales linearly for the multi-pass provisional-separator adversarial shape',
    async () => {
      const sizes = [2_000, 4_000, 8_000, 16_000, 32_000];
      const results = await runPerfChild<
        { n: number; ms: number; display: string }[]
      >(
        `const gap = '\\u001b/\\u0007';
const shape = (n) =>
  'file:' + (gap + '%07').repeat(n) + '/' + '%07'.repeat(n) + '/x';
__out(${JSON.stringify(sizes)}.map((n) => ({ n, ...__measured(shape(n)) })));`,
        CHILD_TIMEOUT,
      );

      for (const result of results) {
        expect(result.display, String(result.n)).toBe('x');
      }
      const small = results[0]!;
      const large = results[3]!;
      const biggest = results[4]!;
      expect(large.ms).toBeLessThan(2000);
      expect(large.ms).toBeLessThanOrEqual(small.ms * 12 + 2);
      expect(biggest.ms).toBeLessThan(2000);
    },
    CHILD_TIMEOUT,
  );

  it(
    'bounds the 256-entry short raw-URI cache under churn',
    async () => {
      const result = await runPerfChild<{ dh: number; db: number }>(
        `displayUri('file:///home/${USER}/proj/x%41x/login.f');
__settle();
const before = __mem();
for (let i = 0; i < 20000; i += 1) {
  displayUri('file:///home/${USER}/proj/' + i.toString(36) + '%41x/login.f');
}
__settle();
const after = __mem();
__out({
  dh: (after.heapUsed - before.heapUsed) / 1048576,
  db: (after.arrayBuffers - before.arrayBuffers) / 1048576,
});`,
        CHILD_TIMEOUT,
      );

      expect(result.dh).toBeLessThan(8);
      expect(result.db).toBeLessThan(2);
    },
    CHILD_TIMEOUT,
  );
});
