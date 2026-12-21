import { describe, expect, it } from 'vitest';
import { displayUri } from '../src/summary.js';
import { runPerfChild } from './display-uri-perf-child-s9.js';

const USER = 'alice';
const BASE = `file:///home/${USER}/proj/`;
const SMALL_BYTES = 128_000;
const LARGE_BYTES = 512_000;
const CHILD_TIMEOUT = 60_000;
// The floor absorbs scheduler/JIT noise when the small sample is only a few
// milliseconds; ratio and absolute ceilings still bound super-linear growth.
const LINEAR_FLOOR_MS = 100;
const linearLimit = (small: number, ratio: number, slack: number): number =>
  Math.max(small * ratio, LINEAR_FLOOR_MS) + slack;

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
  ph: number;
  pb: number;
  pe: number;
  pr: number;
  rh: number;
  rb: number;
  da: number | null;
}

function memoryChild(
  setup: string,
  expected: string,
  forbidden?: string,
  settled = false,
): Promise<MemoryRow> {
  const args = [expected];
  if (forbidden !== undefined || settled)
    args.push(
      forbidden === undefined ? 'undefined' : JSON.stringify(forbidden),
    );
  if (settled) args.push('true');
  return runPerfChild<MemoryRow>(
    `${setup}\n__out(__runMemory(uri, ${args.join(', ')}));`,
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
  // Each test case and each runPerfChild call starts a fresh, coverage-free
  // child process, so results do not inherit V8 coverage or worker warmup
  // state. Paired small/large measurements share one child: __measured warms
  // once and reports the median of five timed runs. "Cold" applies only to
  // single-call rows (post-home splits and memory rows). Timing ratios use a
  // 100 ms floor under parallel/coverage load; absolute ceilings still bound
  // regressions.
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
        expect(displayUri(result.display)).toBe(result.display);
      }
      expect(large.ms).toBeLessThan(4000);
      expect(large.ms).toBeLessThanOrEqual(linearLimit(small.ms, 8, 5));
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
      expect(displayUri(large.display)).toBe(large.display);
      expect(displayUri(small.display)).toBe(small.display);
      expect(large.ms).toBeLessThan(4000);
      expect(large.ms).toBeLessThanOrEqual(linearLimit(small.ms, 8, 10));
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
      expect(displayUri(small.display)).toBe(small.display);
      expect(displayUri(large.display)).toBe(large.display);
      expect(large.ms).toBeLessThan(4000);
      expect(large.ms).toBeLessThanOrEqual(linearLimit(small.ms, 12, 5));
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
          // Fresh-child cold envelope on Node 26.15.1 (4 runs):
          // heap +54.0-70.8 MiB, arrayBuffers +10.2, external +10.3,
          // RSS +121.8-122.0; ceilings 96/24/56/160 leave 25.2-42.0 MiB
          // heap, 13.8 buffers, 45.7 external and 38.0-38.2 RSS. Catches
          // per-unit object maps, Set/Map rewrites or a lost linear removal
          // scan (>13.8 MiB buffers); does not catch <=25.2 MiB heap growth.
          name: 'slash-bearing escape and control spans',
          segment: '\u001b/\u0007',
          limitMiB: 96,
          bufferLimitMiB: 24,
          rssLimitMiB: 160,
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
          // Fresh-child cold envelope (Node 26.15.1, 2 runs): heap
          // +64.0-120.5 MiB (bimodal GC layout), arrayBuffers +50.9,
          // external +50.9-51.1, RSS +184.0-230.8 MiB; ceilings 160/64/96/272
          // (external = bufferLimit+32 = 96) leave 39.5/13.1/45.0/41.2 MiB
          // (worst mode), buffers tightest. Catches per-unit object maps or
          // Set/Map fallback (~2x buffers) and an unshared second raw view;
          // does not catch heap variance under 39.5 MiB or buffers under
          // 13.1 MiB, so keep 64 as the buffers floor unless the fresh
          // envelope is rerun.
          name: 'non-contiguous UTF-8 fallback chunks',
          segment: '%C3%07%A9',
          limitMiB: 160,
          bufferLimitMiB: 64,
          rssLimitMiB: 272,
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
      // Fresh-child cold envelopes (3 runs each): Node 26.15.1 heap +112.4,
      // arrayBuffers +15.3, external +15.3, RSS +224.5-224.7; Node 24.22.2
      // heap +123.7, RSS +232.6-233.3; Node 22.23.4 heap +161.7, RSS
      // +213.8-214.2. Ceilings 192/24/48/256 leave at least 30.3/8.7/32.7/
      // 23.0 MiB on those hosts. The 24 MiB buffers ceiling is the tightest
      // guard: it catches a per-unit object map, Set/Map rewrite or duplicate
      // view (>8.7 MiB buffers); the heap ceiling does not catch smaller heap
      // growth.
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
          heap: 192,
          buffers: 24,
          external: 48,
          rss: 256,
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
    'keeps 4 MB literal C1/OSC spans with encoded escapes within cold heap and time ceilings',
    async () => {
      // Fresh-child cold single-call row for the pre-decode fast-path guard:
      // literal OSC introducers with harmless %25 payloads must not allocate
      // full decode maps (observed ~100 ms, heap +4.2 MiB, buffers 0, RSS
      // +6.3). Ceilings 32/4/8/64 catch a revert that triggers pre-decode for
      // a literal introducer (~30 MiB buffers/external); they do not catch a
      // small heap-only regression under 27.8 MiB.
      for (const entry of [
        { name: 'literal C1 OSC', segment: '\u009d%25\u0007' },
        { name: 'literal ESC OSC', segment: '\u001b]%25\u0007' },
      ]) {
        const repetition = Math.floor(4_000_000 / entry.segment.length);
        const result = await memoryChild(
          `const segment = ${JSON.stringify(entry.segment)};
const repetition = ${repetition};
const uri = ${JSON.stringify(BASE)} + segment.repeat(repetition);
const expected = 'proj';`,
          'expected',
        );

        expect(result.ok, entry.name).toBe(true);
        expectMemory(
          result,
          {
            ms: 2000,
            heap: 32,
            buffers: 4,
            external: 8,
            rss: 64,
          },
          entry.name,
        );
      }
    },
    CHILD_TIMEOUT,
  );

  it(
    'keeps mixed literal C1/CSI and undecodable escapes bounded without double processing',
    async () => {
      // Fresh-child envelopes across supported runtimes: overlong OSC
      // 1228 ms (plain 1133, control 136) on Node 26.15.1, 1862 ms
      // (plain 1751, control 131) on Node 24.22.2 and 2914 ms (plain 2796,
      // control 142) on Node 22.23.4; heap +4.2-4.8, buffers/external
      // +30.5, RSS +35.6-39.1. %FF OSC 213 ms (Node 26), 223 ms (Node 22),
      // heap +4.1-4.2, buffers/external +30.5, RSS +35.6-39.1. Literal CSI
      // removal allocates vw maps (~30.5 MiB buffers/external) and is
      // intentionally bounded by the same 48/40/48/96 ceilings instead of
      // the no-offset-map row's 32/4/8 limits; the 40 MiB buffers ceiling
      // still catches decode map allocation on top of vw maps. The 4000 ms
      // overlong ceiling and the control + plain*1.3 + 100 ms ratio keep
      // double pre-decode (~2x plain + control) failing on all three
      // runtimes.
      for (const entry of [
        {
          name: 'OSC prefix + overlong UTF-8',
          prefix: '\u009d',
          segment: '%E0%80%80',
          repetition: 444_444,
          ms: 4000,
          ratio: true,
        },
        {
          name: 'CSI prefix + overlong UTF-8',
          prefix: '\u009b',
          segment: '%E0%80%80',
          repetition: 444_444,
          ms: 4000,
          ratio: true,
        },
        {
          name: 'OSC prefix + invalid single-byte escapes',
          prefix: '\u009d',
          segment: '%FF',
          repetition: 1_333_333,
          ms: 600,
          ratio: false,
        },
        {
          name: 'CSI prefix + invalid single-byte escapes',
          prefix: '\u009b',
          segment: '%FF',
          repetition: 1_333_333,
          ms: 600,
          ratio: false,
        },
      ]) {
        const result = await runPerfChild<{
          ok: boolean;
          ms: number;
          plainMs: number;
          controlMs: number;
          dh: number;
          db: number;
          de: number;
          dr: number;
          ph: number;
          pb: number;
          pe: number;
          pr: number;
          rh: number;
          rb: number;
          da: number;
        }>(
          `const segment = ${JSON.stringify(entry.segment)};
const repetition = ${entry.repetition};
const prefix = ${JSON.stringify(entry.prefix)};
const plain = segment.repeat(repetition);
const plainMs = __measured(plain, 3).ms;
const control = prefix + 'x'.repeat(plain.length);
const controlMs = __measured(control, 3).ms;
const uri = prefix + plain;
__settle();
const before = __mem();
let started = performance.now();
let display = displayUri(uri);
const ms = performance.now() - started;
const after = __mem();
const ok =
  display === plain &&
  !display.includes('alice') &&
  displayUri(display) === display;
display = '';
__settle();
const retained = __mem();
__out({
  ok,
  ms,
  plainMs,
  controlMs,
  dh: (after.heapUsed - before.heapUsed) / 1048576,
  db: (after.arrayBuffers - before.arrayBuffers) / 1048576,
  de: (after.external - before.external) / 1048576,
  dr: (after.rss - before.rss) / 1048576,
  rh: (retained.heapUsed - before.heapUsed) / 1048576,
  rb: (retained.arrayBuffers - before.arrayBuffers) / 1048576,
  ph: 0,
  pb: 0,
  pe: 0,
  pr: 0,
  da: 0,
});`,
          CHILD_TIMEOUT,
        );

        expect(result.ok, entry.name).toBe(true);
        expect(result.ms, entry.name).toBeLessThan(entry.ms);
        if (entry.ratio) {
          expect(result.ms, entry.name).toBeLessThanOrEqual(
            result.controlMs + result.plainMs * 1.3 + LINEAR_FLOOR_MS,
          );
        }
        expectMemory(
          result,
          {
            ms: entry.ms,
            heap: 48,
            buffers: 40,
            external: 48,
            rss: 96,
          },
          entry.name,
        );
      }
    },
    CHILD_TIMEOUT,
  );

  it(
    'keeps 4 MB literal-CSI encoded percent escapes within explicit ceilings',
    async () => {
      // Fresh-child settled envelope (5 runs on Node 26.15.1, sequential and
      // 3-way concurrent): 411-477 ms; the __settle() before the snapshot
      // makes dh/db/de/dr stable post-GC retained deltas (+6.9/0/0.06/+110
      // MiB), retained heap +9.78 MiB (headroom 6.22 below 16), buffers 0,
      // and deterministic total_allocated_bytes delta da +329.6-332.3 MiB on
      // runtimes that expose it. Node 22/24 lack total_allocated_bytes (da
      // null); they assert the portable pre-settle peak proxies ph/pb
      // (measured +157/+38 MiB) against 300/64 MiB instead, while ok and the
      // settled ceilings still catch output/mutation regressions. Ceilings
      // 2000 ms and 96/16/48/160 MiB plus da 310-360 catch per-unit object
      // maps and losing the narrowed CSI pre-decode trigger (mutation removing
      // the CSI alternative fails ok, da +280.4-282.7 and RSS +146.5-146.8;
      // the old immediate mutation row showed heap +101.5-107.5,
      // arrayBuffers +22.9, external +23.0, RSS +201.6-209.6, so the settled
      // snapshot trades peak buffers for the da proxy). Does not catch
      // <6.2 MiB retained heap variance.
      const segment = '%25\u0007';
      const repetition = 1_000_000;
      const result = await memoryChild(
        `const segment = ${JSON.stringify(segment)};
const repetition = ${repetition};
const uri = ${JSON.stringify(BASE)} + '\\u009b' + segment.repeat(repetition) + 'login.feature';
const expected = 'proj/' + '%25'.repeat(repetition - 1) + 'login.feature';`,
        'expected',
        undefined,
        true,
      );

      expect(result.ok).toBe(true);
      if (result.da !== null) {
        expect(result.da, 'literal CSI allocation proxy').toBeGreaterThan(310);
        expect(result.da, 'literal CSI allocation proxy').toBeLessThan(360);
      } else {
        expect(result.ph, 'literal CSI peak heap proxy').toBeLessThan(300);
        expect(result.pb, 'literal CSI peak buffer proxy').toBeLessThan(64);
      }
      expectMemory(
        result,
        {
          ms: 2000,
          heap: 96,
          buffers: 16,
          external: 48,
          rss: 160,
        },
        'literal CSI encoded escapes',
      );
    },
    CHILD_TIMEOUT,
  );

  it(
    'keeps 4 MB drive-final escapes and SPLIT decoys within explicit ceilings',
    async () => {
      // Fresh-child settled envelopes (Node 26.15.1, sequential and 3-way
      // concurrent): A4 drive-final `ESC a%3A/` 666,666 reps ~4.3 MB:
      // 715-775 ms, heap +4.1, buffers 0, external 0.1, RSS +130-131;
      // slash-letter `1 ESC a:/` 800,000 reps 4 MB: 522-573 ms, heap +7.1,
      // RSS +56-57; `%6%076ile:///` 333,333 reps 4.3 MB: 527-590 ms, heap
      // +4.4, RSS +122-123; `%6%078ome` 400,000 reps 4 MB: 467-528 ms, heap
      // +7.9, RSS +147-151; literal-escape `%6 ESC[0m 8ome` 400,000 reps
      // 4 MB on Node 26.15.1/24.22.2/22.23.4: 420/442/497 ms, heap +6.4,
      // buffers 0, external 0.06-0.08, RSS +64-108. These ceilings bound
      // absolute 4 MB time and memory scale; the literal-escape row also
      // fails mutations that drop the candidate-preserving escape span or
      // the immediate split sanitize. Settled ceilings 1800/1100/1500/1500/
      // 1500 ms and 24/8/16/192 MiB (retained heap 16) leave >=17.6 MiB heap
      // and >=84 MiB RSS on the literal-escape row.
      const rows = [
        {
          name: 'drive-final escape shape',
          setup: `const uri = ${JSON.stringify(BASE)} + '\\u009ba%3A/'.repeat(666_666) + 'login.feature';
const expected = 'proj/login.feature';`,
          ms: 1800,
        },
        {
          name: 'drive-final slash-letter shape',
          setup: `const uri = '1\\u009ba:/'.repeat(800_000);
const expected = '1a:/'.repeat(800_000);`,
          ms: 1100,
        },
        {
          name: 'SPLIT file scheme decoys',
          setup: `const uri = '%6%076ile:///'.repeat(333_333) + 'login.feature';
const expected = 'login.feature';`,
          ms: 1500,
        },
        {
          name: 'SPLIT home decoys',
          setup: `const uri = '%6%078ome'.repeat(400_000);
const expected = 'home'.repeat(400_000);`,
          ms: 1500,
        },
        {
          name: 'literal escape SPLIT decoys',
          setup: `const uri = '%6\\u001b[0m8ome'.repeat(400_000);
const expected = '%68ome'.repeat(400_000);`,
          ms: 1500,
        },
      ];
      for (const entry of rows) {
        const result = await memoryChild(
          entry.setup,
          'expected',
          undefined,
          true,
        );
        expect(result.ok, entry.name).toBe(true);
        expectMemory(
          result,
          {
            ms: entry.ms,
            heap: 24,
            buffers: 8,
            external: 16,
            rss: 192,
          },
          entry.name,
        );
      }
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
        expect(displayUri(result.display)).toBe(result.display);
      }
      expect(large.ms).toBeLessThan(2000);
      expect(large.ms).toBeLessThanOrEqual(linearLimit(small.ms, 8, 50));
    },
    CHILD_TIMEOUT,
  );

  it(
    'stays linearly bounded for repeated literal C1 CSI introducers',
    async () => {
      // Fresh-child linear guard for the ReDoS shape: repeated 0x9B bytes
      // leave no valid %HH and also end in an invalid %GG pair. Old quadratic
      // backtracking took ~3.9 s at 128k; 64k is >1 s, while the linear scan at
      // 16k/64k/131k is ~1-6 ms. A 600 ms absolute ceiling and 8x ratio catch
      // the old shape; the 131k case matches the recorded envelope.
      const { small, large, huge, smallBad, largeBad, hugeBad } =
        await runPerfChild<{
          small: Timed;
          large: Timed;
          huge: Timed;
          smallBad: Timed;
          largeBad: Timed;
          hugeBad: Timed;
        }>(
          `const make = (count, tail) =>
  'file:///home/alice/proj/' + '\\u009b'.repeat(count) + tail;
__out({
  small: __measured(make(16384, '')),
  large: __measured(make(65536, '')),
  huge: __measured(make(131072, '')),
  smallBad: __measured(make(16384, '%GG')),
  largeBad: __measured(make(65536, '%GG')),
  hugeBad: __measured(make(131072, '%GG')),
});`,
          CHILD_TIMEOUT,
        );

      for (const [result, expected] of [
        [small, 'proj'],
        [large, 'proj'],
        [huge, 'proj'],
        [smallBad, 'proj/G'],
        [largeBad, 'proj/G'],
        [hugeBad, 'proj/G'],
      ] as const) {
        expect(result.display).toBe(expected);
        expect(result.display).not.toContain(USER);
        expect(displayUri(result.display)).toBe(result.display);
        expect(result.ms).toBeLessThan(600);
      }
      expect(large.ms).toBeLessThanOrEqual(linearLimit(small.ms, 8, 5));
      expect(huge.ms).toBeLessThanOrEqual(linearLimit(small.ms, 16, 5));
      expect(largeBad.ms).toBeLessThanOrEqual(linearLimit(smallBad.ms, 8, 5));
      expect(hugeBad.ms).toBeLessThanOrEqual(linearLimit(smallBad.ms, 16, 5));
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
      expect(displayUri(large.display)).toBe(large.display);
      expect(displayUri(small.display)).toBe(small.display);
      expect(large.ms).toBeLessThan(1000);
      expect(large.ms).toBeLessThanOrEqual(linearLimit(small.ms, 8, 5));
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
        expect(displayUri(item.display), name).toBe(item.display);
      }
      expect(result.long.ms, name).toBeLessThan(2000);
      expect(result.long.ms, name).toBeLessThanOrEqual(
        linearLimit(result.short.ms, 8, 5),
      );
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
      expect(displayUri(smallEsc.display)).toBe(smallEsc.display);
      expect(displayUri(largeEsc.display)).toBe(largeEsc.display);
      expect(largeEsc.ms).toBeLessThan(4000);
      expect(largeEsc.ms).toBeLessThanOrEqual(linearLimit(smallEsc.ms, 8, 5));

      for (const result of [smallOsc, largeOsc]) {
        expect(result.display).toBe('a/a/login.feature');
        expect(result.display).not.toContain(USER);
        expect(displayUri(result.display)).toBe(result.display);
      }
      expect(largeOsc.ms).toBeLessThan(4000);
      expect(largeOsc.ms).toBeLessThanOrEqual(linearLimit(smallOsc.ms, 8, 5));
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
        expect(displayUri(result.display), String(result.n)).toBe(
          result.display,
        );
      }
      const small = results[0]!;
      const large = results[3]!;
      const biggest = results[4]!;
      expect(large.ms).toBeLessThan(2000);
      expect(large.ms).toBeLessThanOrEqual(linearLimit(small.ms, 12, 2));
      expect(biggest.ms).toBeLessThan(2000);
    },
    CHILD_TIMEOUT,
  );

  it(
    'scales linearly for repeated token-final escapes and nested fillp patterns',
    async () => {
      const cases: {
        name: string;
        seg: string;
        small: number;
        large: number;
        tail: string;
        expected: (n: number) => string;
      }[] = [
        {
          name: 'repeated CSI home-final escapes',
          seg: '\u001b[0h',
          small: 100_000,
          large: 400_000,
          tail: 'x',
          expected: () => 'x',
        },
        {
          name: 'repeated CSI SGR-final escapes',
          seg: '\u001b[0m',
          small: 100_000,
          large: 400_000,
          tail: 'x',
          expected: () => 'x',
        },
        {
          name: 'repeated C1 CSI final-letter escapes',
          seg: '\u009ba',
          small: 100_000,
          large: 400_000,
          tail: 'x',
          expected: () => 'x',
        },
        {
          name: 'repeated generic ESC final-letter escapes',
          seg: '\u001bA',
          small: 100_000,
          large: 400_000,
          tail: 'x',
          expected: () => 'x',
        },
        {
          name: 'repeated percent-literal drive-final escapes',
          seg: '%A\u001b[0m',
          small: 100_000,
          large: 400_000,
          tail: 'x',
          expected: (n) => `${'%A'.repeat(n)}x`,
        },
        {
          name: 'repeated decoded-percent drive-final escapes',
          seg: '%25\u001b[0m/',
          small: 100_000,
          large: 400_000,
          tail: 'x',
          expected: (n) => `${'%25/'.repeat(n)}x`,
        },
        {
          name: 'nested fillp home-final patterns',
          seg: '\u001b[0h%256f%256d%2565',
          small: 5_000,
          large: 20_000,
          tail: 'x',
          expected: (n) => `h${'%256f%256d%2565'.repeat(n)}x`,
        },
        {
          name: 'literal escape SPLIT patterns',
          seg: '%6\u001b[0m8ome',
          small: 100_000,
          large: 400_000,
          tail: 'x',
          expected: (n) => `${'%68ome'.repeat(n)}x`,
        },
      ];
      for (const entry of cases) {
        const { small, large } = await runPerfChild<{
          small: Timed;
          large: Timed;
        }>(
          `const seg = ${JSON.stringify(entry.seg)};
const tail = ${JSON.stringify(entry.tail)};
__out({
  small: __measured(seg.repeat(${entry.small}) + tail),
  large: __measured(seg.repeat(${entry.large}) + tail),
});`,
          CHILD_TIMEOUT,
        );
        for (const [result, count] of [
          [small, entry.small],
          [large, entry.large],
        ] as const) {
          const expected = entry.expected(count);
          expect(result.display, entry.name).toBe(expected);
          expect(result.display, entry.name).not.toContain(USER);
          expect(displayUri(result.display), entry.name).toBe(result.display);
        }
        expect(large.ms, entry.name).toBeLessThan(2000);
        expect(large.ms, entry.name).toBeLessThanOrEqual(
          linearLimit(small.ms, 8, 5),
        );
      }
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
