import { describe, expect, it } from 'vitest';
import { runPerfChild } from '../helpers/display-uri-perf-child-s9.js';

const USER = 'alice';
const BASE = `file:///home/${USER}/proj/`;
const TARGET = 'proj/login.feature';
const FOUR_MB = 4_000_000;
const CHILD_TIMEOUT = 60_000;
const ABSOLUTE_LIMIT_MS = 10_000;
const LINEAR_RATIO = 12;
const LINEAR_MARGIN_MS = 20;
const BEL = '\u0007';
const ESC = '\u001b';

function nestedWrap(layers: number): string {
  let nested = '%07';
  for (let k = 0; k < layers; k += 1) nested = `%0${nested}7`;
  return nested;
}

function alternatingPercents(count: number): string {
  return `${'%'.repeat(count)}${'07'.repeat(count)}`;
}

function interleavedPercents(count: number): string {
  return `${`%${BEL}`.repeat(count)}41`;
}

function nestedColonCsi(count: number): string {
  return `a${`${ESC}[:`.repeat(count)}/x/Users/${USER}/proj/login.feature`;
}

interface Timed {
  ms: number;
  display: string;
  ok: boolean;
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

interface MemoryLimits {
  ms?: number;
  peakHeap?: number;
  peakBuffers?: number;
  peakExternal?: number;
  peakRss?: number;
  retainedHeap?: number;
  retainedBuffers?: number;
}

// Scaling rows are calibrated so the small median is about 20-100 ms on the
// reference host (Node 26.15.1, Windows); the large input is 4x. A linear
// implementation scales ~4x, while a quadratic regression scales ~16x, so the
// tight 12x + 20 ms margin fails a quadratic shape once small >= ~6 ms without
// flaking on linear noise; per-row absolute ceilings still bound slow hosts.
function linearLimit(smallMs: number): number {
  return smallMs * LINEAR_RATIO + LINEAR_MARGIN_MS;
}

async function memoryChild(setup: string): Promise<MemoryRow> {
  return runPerfChild<MemoryRow>(
    `${setup}\n__out(__runMemory(uri, expected, 'alice', true));`,
    CHILD_TIMEOUT,
  );
}

// Ceilings keep >=30% headroom on the reference host (Node 26.15.1,
// Windows): the worst measured 4 MB row was 211.7 MiB peak heap (320 MiB
// ceiling, 33.8% headroom) and 285.7 MiB peak RSS (448 MiB ceiling, 36.2%
// headroom). The previous 256/384 MiB ceilings left only 17.3% heap headroom,
// too tight for CI variance.
function expectMemory(
  result: MemoryRow,
  name: string,
  limits: MemoryLimits = {},
): void {
  expect(result.ok, name).toBe(true);
  expect(result.ms, name).toBeLessThan(limits.ms ?? ABSOLUTE_LIMIT_MS);
  expect(result.ph, `${name} peak heap`).toBeLessThan(limits.peakHeap ?? 320);
  expect(result.pb, `${name} peak buffers`).toBeLessThan(
    limits.peakBuffers ?? 96,
  );
  expect(result.pe, `${name} peak external`).toBeLessThan(
    limits.peakExternal ?? 128,
  );
  expect(result.pr, `${name} peak RSS`).toBeLessThan(limits.peakRss ?? 448);
  expect(result.rh, `${name} retained heap`).toBeLessThan(
    limits.retainedHeap ?? 64,
  );
  expect(result.rb, `${name} retained buffers`).toBeLessThan(
    limits.retainedBuffers ?? 32,
  );
}

describe('display URI canonicalizer performance matrix', () => {
  // Malformed percent segments at 1, 2, 4 and 8 MB. Each case runs in a fresh
  // coverage-free child; __measured warms once and reports the median of five
  // runs. Absolute ceilings leave headroom for Node 22/24/26 and Windows.
  it.each([
    {
      name: 'invalid hex segments',
      segment: '%ZZ/',
      expected: "'%ZZ/%ZZ/login.feature'",
    },
    {
      name: 'single percent characters',
      segment: '%',
      expected: "'proj/' + segment.repeat(repetition) + 'login.feature'",
    },
    {
      name: 'truncated percent pairs',
      segment: '%2',
      expected: "'proj/' + segment.repeat(repetition) + 'login.feature'",
    },
  ])(
    'stays linear for $name at 1/2/4/8 MB',
    async ({ segment, expected }) => {
      const result = await runPerfChild<{
        ok: boolean;
        rows: Array<{ bytes: number; ms: number }>;
      }>(
        `const segment = ${JSON.stringify(segment)};
const base = ${JSON.stringify(BASE)};
const sizes = [1_000_000, 2_000_000, 4_000_000, 8_000_000];
const rows = sizes.map((bytes) => {
  const repetition = Math.floor(bytes / segment.length);
  const uri = base + segment.repeat(repetition) + 'login.feature';
  const expected = ${expected};
  const timed = __measured(uri, 5);
  return {
    bytes,
    ms: timed.ms,
    ok:
      timed.display === expected &&
      !timed.display.includes('alice') &&
      displayUri(timed.display) === timed.display,
  };
});
__out({ ok: rows.every((row) => row.ok), rows });`,
        CHILD_TIMEOUT,
      );
      expect(result.ok).toBe(true);
      const ceilings: Record<number, number> = {
        1_000_000: 3000,
        2_000_000: 4000,
        4_000_000: 6000,
        8_000_000: 12_000,
      };
      for (const row of result.rows) {
        expect(row.ms, `${segment} ${row.bytes} B`).toBeLessThan(
          ceilings[row.bytes]!,
        );
      }
    },
    CHILD_TIMEOUT,
  );

  it.each([
    {
      name: 'five-pass encoded home marker',
      uri: `file:///%2525252568ome/${USER}/proj/login.feature`,
    },
    {
      name: '8-layer encoded home marker',
      uri: `file:///%${'25'.repeat(7)}68ome/${USER}/proj/login.feature`,
    },
    {
      name: '16-layer encoded home marker',
      uri: `file:///%${'25'.repeat(15)}68ome/${USER}/proj/login.feature`,
    },
  ])(
    'resolves $name at a fixed point within absolute ceilings',
    async ({ uri }) => {
      const result = await runPerfChild<Timed>(
        `const uri = ${JSON.stringify(uri)};
const timed = __measured(uri, 5);
__out({
  ...timed,
  ok:
    timed.display === ${JSON.stringify(TARGET)} &&
    !timed.display.includes('alice') &&
    displayUri(timed.display) === timed.display,
});`,
        CHILD_TIMEOUT,
      );
      expect(result.ok).toBe(true);
      expect(result.ms).toBeLessThan(3000);
    },
    CHILD_TIMEOUT,
  );

  it(
    'resolves a multi-layer authority userinfo fold at a fixed point',
    async () => {
      const uri =
        'file://alice%2525252F%25252540localhost/home/alice/proj/login.feature';
      const result = await runPerfChild<Timed>(
        `const uri = ${JSON.stringify(uri)};
const timed = __measured(uri, 5);
__out({
  ...timed,
  ok:
    timed.display === ${JSON.stringify(TARGET)} &&
    !timed.display.includes('alice') &&
    displayUri(timed.display) === timed.display,
});`,
        CHILD_TIMEOUT,
      );
      expect(result.ok).toBe(true);
      expect(result.ms).toBeLessThan(3000);
    },
    CHILD_TIMEOUT,
  );

  // 4 MB escape-heavy repeats: CSI and OSC families with each terminator.
  it.each([
    {
      name: 'literal CSI SGR repeats',
      segment: '\u001b[31m',
      expected: JSON.stringify(TARGET),
    },
    {
      name: 'literal CSI parameter repeats',
      segment: '\u001b[0;1m',
      expected: JSON.stringify(TARGET),
    },
    {
      name: 'C1 CSI repeats',
      segment: '\u009b31m',
      expected: JSON.stringify(TARGET),
    },
    {
      name: 'OSC BEL-terminated repeats',
      segment: '\u001b]0;title\u0007',
      expected: JSON.stringify(TARGET),
    },
    {
      name: 'OSC ST-terminated repeats',
      segment: '\u001b]0;title\u009c',
      expected: JSON.stringify(TARGET),
    },
    {
      name: 'OSC ESC-backslash-terminated repeats',
      segment: '\u001b]0;title\u001b\\',
      expected: JSON.stringify(TARGET),
    },
    {
      name: 'literal C1 CSI lowercase-final repeats',
      segment: '\u009ba',
      expected: JSON.stringify(TARGET),
    },
    {
      name: 'generic ESC lowercase-final repeats',
      segment: '\u001ba',
      expected: JSON.stringify(TARGET),
    },
    {
      name: 'C1 CSI lowercase-final drive-colon repeats',
      segment: '\u009ba%3A/',
      expected: JSON.stringify(TARGET),
    },
  ])(
    'keeps 4 MB $name within time and memory ceilings',
    async ({ name, segment, expected }) => {
      const repetition = Math.floor(FOUR_MB / segment.length);
      const result = await memoryChild(
        `const segment = ${JSON.stringify(segment)};
const repetition = ${repetition};
const uri = ${JSON.stringify(BASE)} + segment.repeat(repetition) + 'login.feature';
const expected = ${expected};`,
      );
      expect(result.ok, name).toBe(true);
      expectMemory(result, name);
    },
    CHILD_TIMEOUT,
  );

  it.each([
    {
      name: 'DCS/APC/PM/SOS ST-terminated repeats',
      setup: `const segment = '\\u001bPpayload\\u009c\\u001b_payload\\u009c\\u001b^payload\\u009c\\u001bXpayload\\u001b\\\\';
const repetition = Math.floor(${FOUR_MB} / segment.length);
const uri = ${JSON.stringify(BASE)} + segment.repeat(repetition) + 'login.feature';
const expected = ${JSON.stringify(TARGET)};`,
    },
    {
      name: '%0 BEL 1 decoded-control gap runs',
      setup: `const uri = ('%0\\u00071').repeat(${FOUR_MB / 4});
const expected = '';`,
    },
    {
      name: 'absolute %0 BEL 1 decoded-control gap runs',
      setup: `const uri = ${JSON.stringify(BASE)} + ('%0\\u00071').repeat(999_000) + 'login.feature';
const expected = ${JSON.stringify(TARGET)};`,
    },
    {
      name: 'unterminated 7-bit OSC payload',
      setup: `const uri = ${JSON.stringify(BASE)} + '\\u001b]0;' + 'x'.repeat(${FOUR_MB});
const expected = 'proj';`,
    },
    {
      name: 'unterminated 7-bit DCS payload',
      setup: `const uri = ${JSON.stringify(BASE)} + '\\u001bP' + 'x'.repeat(${FOUR_MB});
const expected = 'proj';`,
    },
    {
      name: 'unterminated C1 OSC payload',
      setup: `const uri = ${JSON.stringify(BASE)} + '\\u009d' + 'x'.repeat(${FOUR_MB});
const expected = 'proj';`,
    },
    {
      name: 'repeated single C1 introducers',
      setup: `const uri = ${JSON.stringify(BASE)} + '\\u009b'.repeat(${FOUR_MB});
const expected = 'proj';`,
    },
    {
      name: 'drive-final lowercase C1 CSI and encoded colon repeats',
      setup: `const count = 800_000;
const uri = '1\\u009ba:/'.repeat(count);
const expected = '1:/'.repeat(count);`,
    },
  ])(
    'keeps 4 MB $name within time and memory ceilings',
    async ({ setup }) => {
      const result = await memoryChild(setup);
      expect(result.ok).toBe(true);
      expectMemory(result, 'string escape repeats');
    },
    CHILD_TIMEOUT,
  );

  // Mixed percent/control/escape token splits and many-gap segment DP.
  it.each([
    {
      name: 'chained hidden-final home decoys',
      make: (n: number) =>
        `file:///${'%6\u001b[0m8ome/'.repeat(n)}${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'many-gap home marker segment',
      make: (n: number) =>
        `file:///home${'\u0007'.repeat(n)}/${USER}/proj/login.feature`,
      expected: TARGET,
    },
  ])(
    'keeps $name linear and bounded',
    async ({ name, make, expected }) => {
      const small = make(
        name === 'chained hidden-final home decoys' ? 25_000 : 300_000,
      );
      const large = make(
        name === 'chained hidden-final home decoys' ? 100_000 : 1_200_000,
      );
      const result = await runPerfChild<{
        small: Timed;
        large: Timed;
      }>(
        `const smallUri = ${JSON.stringify(small)};
const largeUri = ${JSON.stringify(large)};
const expected = ${JSON.stringify(expected)};
const small = __measured(smallUri, 5);
const large = __measured(largeUri, 5);
__out({
  small: {
    ...small,
    ok:
      small.display === expected &&
      !small.display.includes('alice') &&
      displayUri(small.display) === small.display,
  },
  large: {
    ...large,
    ok:
      large.display === expected &&
      !large.display.includes('alice') &&
      displayUri(large.display) === large.display,
  },
});`,
        CHILD_TIMEOUT,
      );
      expect(result.small.ok).toBe(true);
      expect(result.large.ok).toBe(true);
      expect(result.large.ms).toBeLessThan(5000);
      expect(result.large.ms).toBeLessThanOrEqual(linearLimit(result.small.ms));
    },
    CHILD_TIMEOUT,
  );

  it(
    'keeps 4 MB control-joined UTF-8 repeats within time and memory ceilings',
    async () => {
      const repetition = 444_444;
      const result = await memoryChild(
        `const repetition = ${repetition};
const uri = ${JSON.stringify(BASE)} + '%C3%07%A9'.repeat(repetition) + 'login.feature';
const expected = 'proj/' + '\\u00e9'.repeat(repetition) + 'login.feature';`,
      );
      expect(result.ok).toBe(true);
      expectMemory(result, 'control-joined UTF-8 repeats');
    },
    CHILD_TIMEOUT,
  );

  // Marker and separator repeats.
  it.each([
    {
      name: 'repeated literal file prefixes',
      setup: `const uri = 'file:'.repeat(200000) + 'x';
const expected = 'x';`,
    },
    {
      name: 'repeated encoded file prefixes',
      setup: `const uri = '%66ile:'.repeat(200000) + 'x';
const expected = 'x';`,
    },
  ])(
    'keeps $name linear with an absolute ceiling',
    async ({ setup }) => {
      const result = await runPerfChild<Timed>(
        `${setup}\nconst timed = __measured(uri, 5);
__out({
  ...timed,
  ok:
    timed.display === expected &&
    !timed.display.includes('alice') &&
    displayUri(timed.display) === timed.display,
});`,
        CHILD_TIMEOUT,
      );
      expect(result.ok).toBe(true);
      expect(result.ms).toBeLessThan(3000);
    },
    CHILD_TIMEOUT,
  );

  it.each([
    {
      name: 'repeated home/parent marker pairs',
      setup: `const uri =
  'file:///' + 'home/../'.repeat(100000) + '${USER}/proj/login.feature';
const expected = ${JSON.stringify(TARGET)};`,
    },
    {
      name: 'repeated drive segments',
      setup: `const uri = 'C:/'.repeat(100000) + 'Users/${USER}/proj/login.feature';
const expected = ${JSON.stringify(TARGET)};`,
    },
    {
      name: 'repeated leading separators',
      setup: `const uri = '/'.repeat(200000) + 'home/${USER}/proj/login.feature';
const expected = ${JSON.stringify(TARGET)};`,
    },
    {
      name: 'repeated authority userinfo at-signs',
      setup: `const uri =
  '//' + 'alice@'.repeat(50000) + 'localhost/home/${USER}/proj/login.feature';
const expected = ${JSON.stringify(TARGET)};`,
    },
  ])(
    'keeps $name linear with an absolute ceiling',
    async ({ setup }) => {
      const result = await runPerfChild<Timed>(
        `${setup}\nconst timed = __measured(uri, 5);
__out({
  ...timed,
  ok:
    timed.display === expected &&
    !timed.display.includes('alice') &&
    displayUri(timed.display) === timed.display,
});`,
        CHILD_TIMEOUT,
      );
      expect(result.ok).toBe(true);
      expect(result.ms).toBeLessThan(4000);
    },
    CHILD_TIMEOUT,
  );

  // Overlong, invalid and truncated UTF-8 at 4 MB.
  it.each([
    {
      name: 'overlong UTF-8',
      segment: '%E0%80%80',
      expected: `'proj/' + segment.repeat(repetition) + 'login.feature'`,
    },
    {
      name: 'invalid single-byte escapes',
      segment: '%FF',
      expected: `'proj/' + segment.repeat(repetition) + 'login.feature'`,
    },
    {
      name: 'invalid two-byte sequences',
      segment: '%C3%28',
      expected: `'proj/' + '%C3('.repeat(repetition) + 'login.feature'`,
    },
  ])(
    'keeps 4 MB $name within absolute ceilings',
    async ({ segment, expected }) => {
      const repetition = Math.floor(FOUR_MB / segment.length);
      const result = await memoryChild(
        `const segment = ${JSON.stringify(segment)};
const repetition = ${repetition};
const uri = ${JSON.stringify(BASE)} + segment.repeat(repetition) + 'login.feature';
const expected = ${expected};`,
      );
      expect(result.ok).toBe(true);
      expectMemory(result, 'invalid UTF-8');
    },
    CHILD_TIMEOUT,
  );

  // 4 MB single long-segment memory rows with peak and retained ceilings.
  it.each([
    {
      name: 'single decoded percent segment',
      setup: `const uri = ${JSON.stringify(BASE)} + '%25'.repeat(1333333) + 'login.feature';
const expected = 'proj/' + '%'.repeat(1333333) + 'login.feature';`,
    },
    {
      name: 'single control segment',
      setup: `const uri = ${JSON.stringify(BASE)} + '%07'.repeat(1333333) + 'login.feature';
const expected = ${JSON.stringify(TARGET)};`,
    },
    {
      name: 'single escape-heavy OSC segment',
      setup: `const segment = '\\u001b]0;foo/bar\\u0007';
const repetition = Math.floor(${FOUR_MB} / segment.length);
const uri = ${JSON.stringify(BASE)} + segment.repeat(repetition) + 'login.feature';
const expected = ${JSON.stringify(TARGET)};`,
    },
    {
      name: 'single slash-bearing escape segment',
      setup: `const uri =
  ${JSON.stringify(BASE)} + 'a\\u001b/\\u0007'.repeat(1000000) + 'login.feature';
const expected = 'proj/' + 'a'.repeat(1000000) + 'login.feature';`,
    },
  ])(
    'keeps a 4 MB $name within time, heap, buffers, external, RSS and retained ceilings',
    async ({ name, setup }) => {
      const result = await memoryChild(setup);
      expect(result.ok, name).toBe(true);
      expectMemory(result, name);
    },
    CHILD_TIMEOUT,
  );

  it.each([
    {
      name: 'malformed percent segments',
      smallUri: `${BASE}${'%ZZ/'.repeat(100_000)}login.feature`,
      largeUri: `${BASE}${'%ZZ/'.repeat(400_000)}login.feature`,
      expected: '%ZZ/%ZZ/login.feature',
    },
    {
      name: 'nested home markers',
      smallUri: `file:///${`%${'25'.repeat(7)}68ome/`.repeat(15_000)}${USER}/proj/login.feature`,
      largeUri: `file:///${`%${'25'.repeat(7)}68ome/`.repeat(60_000)}${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'OSC escape repeats',
      smallUri: `${BASE}${'\u001b]0;foo/bar\u0007'.repeat(100_000)}login.feature`,
      largeUri: `${BASE}${'\u001b]0;foo/bar\u0007'.repeat(400_000)}login.feature`,
      expected: TARGET,
    },
    {
      name: 'many-gap home markers',
      smallUri: `file:///home${'\u0007'.repeat(350_000)}/${USER}/proj/login.feature`,
      largeUri: `file:///home${'\u0007'.repeat(1_400_000)}/${USER}/proj/login.feature`,
      expected: TARGET,
    },
  ])(
    'scales linearly with medians and absolute ceilings for $name',
    async ({ smallUri, largeUri, expected }) => {
      const result = await runPerfChild<{
        small: Timed;
        large: Timed;
      }>(
        `const smallUri = ${JSON.stringify(smallUri)};
const largeUri = ${JSON.stringify(largeUri)};
const small = __measured(smallUri, 5);
const large = __measured(largeUri, 5);
__out({
  small: {
    ...small,
    ok:
      small.display === ${JSON.stringify(expected)} &&
      !small.display.includes('alice') &&
      displayUri(small.display) === small.display,
  },
  large: {
    ...large,
    ok:
      large.display === ${JSON.stringify(expected)} &&
      !large.display.includes('alice') &&
      displayUri(large.display) === large.display,
  },
});`,
        CHILD_TIMEOUT,
      );
      expect(result.small.ok).toBe(true);
      expect(result.large.ok).toBe(true);
      expect(result.large.ms).toBeLessThan(6000);
      expect(result.large.ms).toBeLessThanOrEqual(linearLimit(result.small.ms));
    },
    CHILD_TIMEOUT,
  );

  it.each([
    {
      name: 'nested percent/control wraps',
      smallUri: nestedWrap(60_000),
      largeUri: nestedWrap(240_000),
      expectedSmall: '',
      expectedLarge: '',
    },
    {
      name: 'alternating percent and control chains',
      smallUri: alternatingPercents(60_000),
      largeUri: alternatingPercents(240_000),
      expectedSmall: '',
      expectedLarge: '',
    },
    {
      name: 'interleaved malformed percent/control chains',
      smallUri: interleavedPercents(200_000),
      largeUri: interleavedPercents(800_000),
      expectedSmall: `${'%'.repeat(199_999)}A`,
      expectedLarge: `${'%'.repeat(799_999)}A`,
    },
    {
      name: 'nested colon-guarded CSI spans',
      smallUri: nestedColonCsi(150_000),
      largeUri: nestedColonCsi(600_000),
      expectedSmall: 'x/proj/login.feature',
      expectedLarge: 'x/proj/login.feature',
    },
    {
      name: 'decoded-control gap-run lookback (relative)',
      smallUri: `%0\u00071`.repeat(60_000),
      largeUri: `%0\u00071`.repeat(240_000),
      expectedSmall: '',
      expectedLarge: '',
    },
    {
      name: 'decoded-control gap-run lookback (absolute)',
      smallUri: `${BASE}${`%0\u00071`.repeat(60_000)}login.feature`,
      largeUri: `${BASE}${`%0\u00071`.repeat(240_000)}login.feature`,
      expectedSmall: TARGET,
      expectedLarge: TARGET,
    },
  ])(
    'keeps $name linear with fresh-child medians and absolute ceilings',
    async ({ smallUri, largeUri, expectedSmall, expectedLarge }) => {
      const result = await runPerfChild<{
        small: Timed;
        large: Timed;
      }>(
        `const smallUri = ${JSON.stringify(smallUri)};
const largeUri = ${JSON.stringify(largeUri)};
const small = __measured(smallUri, 5);
const large = __measured(largeUri, 5);
__out({
  small: {
    ...small,
    ok:
      small.display === ${JSON.stringify(expectedSmall)} &&
      !small.display.includes('alice') &&
      displayUri(small.display) === small.display,
  },
  large: {
    ...large,
    ok:
      large.display === ${JSON.stringify(expectedLarge)} &&
      !large.display.includes('alice') &&
      displayUri(large.display) === large.display,
  },
});`,
        CHILD_TIMEOUT,
      );
      expect(result.small.ok).toBe(true);
      expect(result.large.ok).toBe(true);
      expect(result.large.ms).toBeLessThan(3000);
      expect(result.large.ms).toBeLessThanOrEqual(linearLimit(result.small.ms));
    },
    CHILD_TIMEOUT,
  );
});
