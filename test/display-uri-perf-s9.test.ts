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
          // Fresh-child cold envelope on Node 26.15.1 (8 runs): heap
          // +54.0-70.7 MiB (clusters ~54/~67), arrayBuffers/external +10.2,
          // RSS +121.0-126.2 MiB; coverage run reached +143.1 RSS. Ceilings
          // 96/24/56/160 leave 25.3/13.8/45.8/33.8 MiB. Catches per-unit
          // object maps, Set/Map rewrites or a lost linear removal scan
          // (>13.8 MiB buffers); does not catch a <=25 MiB heap growth or a
          // coverage RSS spike below 160, so do not lower the RSS ceiling
          // without rerunning the fresh 8-run envelope.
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
          // Fresh-child cold envelope (5 runs on Node 26.15.1): heap
          // +125.4-133.1 MiB (bimodal GC layout), arrayBuffers +50.9,
          // external +51.0, RSS +221.5-228.1 MiB; ceilings 160/64/96/272
          // (external = bufferLimit+32 = 96) leave 26.9/13.1/45.0/43.9 MiB
          // = 13-45 MiB, buffers tightest. Catches per-unit object maps or
          // Set/Map fallback (~2x buffers) and an unshared second raw view;
          // does not catch heap variance under 26.9 MiB or buffers under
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
      // Fresh-child cold envelope (5 runs): heap +107.2 MiB, arrayBuffers
      // +15.3 MiB, external +15.3 MiB, RSS +207.4-207.6 MiB; ceilings
      // 144/24/48/240 leave 36.8/8.7/32.7/32.4 MiB. The 24 MiB buffers
      // ceiling is the tightest guard: it catches a per-unit object map,
      // Set/Map rewrite or duplicate view (>8.7 MiB buffers); the 144 MiB
      // heap ceiling does not catch <=36.8 MiB heap growth.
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
      // Fresh-child single-call guard: a leading literal C1 OSC or C1 CSI
      // must not trigger the pre-decode path for non-decoding percent payloads.
      // The plain baseline measures the ps pre-scan, and the same-length
      // control baseline (same prefix plus x's, no %HH) measures the vw map
      // cost in the same child. The overlong row asserts controlMs +
      // plainMs * 1.6 + 100 ms so old double pre-decode (~2x plain + control)
      // still fails while a single decode passes under parallel load. %FF has
      // a small ~46 ms ps pre-scan dominated by the ~110 ms map cost; its
      // ratio guard was non-discriminating (old 922c621 mirror passed), so
      // only its absolute and memory ceilings remain. Literal CSI removal
      // allocates vw maps (~30.5 MiB buffers/external) and is intentionally
      // bounded by the same 48/40/48/96 ceilings instead of the no-offset-map
      // row's 32/4/8 limits; the 40 MiB buffers ceiling still catches decode
      // map allocation on top of vw maps.
      for (const entry of [
        {
          name: 'OSC prefix + overlong UTF-8',
          prefix: '\u009d',
          segment: '%E0%80%80',
          repetition: 444_444,
          ms: 2800,
          ratio: true,
        },
        {
          name: 'CSI prefix + overlong UTF-8',
          prefix: '\u009b',
          segment: '%E0%80%80',
          repetition: 444_444,
          ms: 2800,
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
          rh: number;
          rb: number;
        }>(
          `const segment = ${JSON.stringify(entry.segment)};
const repetition = ${entry.repetition};
const prefix = ${JSON.stringify(entry.prefix)};
const plain = segment.repeat(repetition);
__settle();
let started = performance.now();
displayUri(plain);
const plainMs = performance.now() - started;
const control = prefix + 'x'.repeat(plain.length);
__settle();
started = performance.now();
displayUri(control);
const controlMs = performance.now() - started;
const uri = prefix + plain;
__settle();
const before = __mem();
started = performance.now();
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
});`,
          CHILD_TIMEOUT,
        );

        expect(result.ok, entry.name).toBe(true);
        expect(result.ms, entry.name).toBeLessThan(entry.ms);
        if (entry.ratio) {
          expect(result.ms, entry.name).toBeLessThanOrEqual(
            result.controlMs + result.plainMs * 1.6 + LINEAR_FLOOR_MS,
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
      // Fresh-child cold envelope (5 runs on Node 26.15.1): 392-395 ms,
      // heap +61.3 MiB, arrayBuffers +7.6, external +38.2, RSS +118.6,
      // retained heap +4.0/buffers 0; ceilings 2000 ms and 96/16/48/160 MiB
      // leave 34.7/8.4/9.8/41.4 MiB. Catches per-unit object maps or losing
      // the narrowed CSI pre-decode trigger (observed ~90-111 MiB heap and
      // 36-38 MiB buffers); does not catch <9.8 MiB external variance.
      const segment = '%25\u0007';
      const repetition = 1_000_000;
      const result = await memoryChild(
        `const segment = ${JSON.stringify(segment)};
const repetition = ${repetition};
const uri = ${JSON.stringify(BASE)} + '\\u009b' + segment.repeat(repetition) + 'login.feature';
const expected = 'proj/' + '%25'.repeat(repetition - 1) + 'login.feature';`,
        'expected',
      );

      expect(result.ok).toBe(true);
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
      // backtracking took ~3.9 s at 128k; 64k is >1 s, while the linear scan is
      // ~4-8 ms. A 600 ms absolute ceiling and 8x ratio catch the old shape.
      const { small, large, smallBad, largeBad } = await runPerfChild<{
        small: Timed;
        large: Timed;
        smallBad: Timed;
        largeBad: Timed;
      }>(
        `const make = (count, tail) =>
  'file:///home/alice/proj/' + '\\u009b'.repeat(count) + tail;
__out({
  small: __measured(make(16384, '')),
  large: __measured(make(65536, '')),
  smallBad: __measured(make(16384, '%GG')),
  largeBad: __measured(make(65536, '%GG')),
});`,
        CHILD_TIMEOUT,
      );

      for (const [result, expected] of [
        [small, 'proj'],
        [large, 'proj'],
        [smallBad, 'proj/G'],
        [largeBad, 'proj/G'],
      ] as const) {
        expect(result.display).toBe(expected);
        expect(result.display).not.toContain(USER);
        expect(displayUri(result.display)).toBe(result.display);
        expect(result.ms).toBeLessThan(600);
      }
      expect(large.ms).toBeLessThanOrEqual(linearLimit(small.ms, 8, 5));
      expect(largeBad.ms).toBeLessThanOrEqual(linearLimit(smallBad.ms, 8, 5));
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
