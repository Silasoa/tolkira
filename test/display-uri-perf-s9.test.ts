import { runInNewContext } from 'node:vm';
import { setFlagsFromString } from 'node:v8';
import { describe, expect, it } from 'vitest';
import { displayUri } from '../src/summary.js';
import { measured } from './display-uri-timing-s9.js';

const USER = 'alice';
const BASE = `file:///home/${USER}/proj/`;
const SMALL_BYTES = 128_000;
const LARGE_BYTES = 512_000;
const MiB = 1024 * 1024;

function corpus(segment: string, bytes: number): string {
  // Each raw segment is longer than the 64-code-unit cache cap so the cache
  // cannot bypass decodePass during the timed runs.
  const chunk = `${segment.repeat(Math.ceil(66 / segment.length))}/`;
  return `${BASE}${chunk.repeat(Math.max(1, Math.floor(bytes / chunk.length)))}login.feature`;
}

function homeLikeUri(length: number): string {
  return `file:///Users${'.'.repeat(length)}/${'../'.repeat(length)}${USER}/proj/login.feature`;
}

function gcCollector(): () => void {
  setFlagsFromString('--expose_gc');
  return runInNewContext('gc') as () => void;
}

describe('display URI decoder performance and scaling', () => {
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
    ({ segment }) => {
      const small = measured(corpus(segment, SMALL_BYTES), 3);
      const large = measured(corpus(segment, LARGE_BYTES), 3);

      for (const result of [small, large]) {
        expect(result.display).not.toContain(USER);
        expect(result.display.endsWith('login.feature')).toBe(true);
        expect(displayUri(result.display)).toBe(result.display);
      }
      expect(large.ms).toBeLessThan(1500);
      expect(large.ms).toBeLessThanOrEqual(small.ms * 6 + 5);
    },
    60_000,
  );

  it('stays bounded for a decoder-entering segment of 250k encoded percents', () => {
    const segment = '%25'.repeat(250_000);
    const { ms, display } = measured(`${BASE}${segment}login.feature`, 3);

    expect(display.startsWith('proj/')).toBe(true);
    expect(display.endsWith('login.feature')).toBe(true);
    expect(display).not.toContain(USER);
    expect(displayUri(display)).toBe(display);
    expect(ms).toBeLessThan(1000);
  }, 20_000);

  it('scales linearly for many parent segments after a large home-like segment', () => {
    const small = measured(homeLikeUri(32_000), 5);
    const large = measured(homeLikeUri(256_000), 5);

    expect(small.display).toBe('proj/login.feature');
    expect(large.display).toBe('proj/login.feature');
    expect(large.display).not.toContain(USER);
    expect(displayUri(large.display)).toBe(large.display);
    expect(large.ms).toBeLessThan(1000);
    expect(large.ms).toBeLessThanOrEqual(small.ms * 12 + 5);
  }, 20_000);

  it('keeps a single 4 MB decoder-entering segment within heap and time ceilings', () => {
    const gc = gcCollector();
    for (const entry of [
      {
        name: 'decoded percent escapes',
        segment: '%25',
        limitMiB: 120,
        bufferLimitMiB: 96,
        rssLimitMiB: 192,
      },
      {
        name: 'invalid two-byte UTF-8',
        segment: '%C3%28',
        limitMiB: 192,
        bufferLimitMiB: 96,
        rssLimitMiB: 256,
      },
      {
        name: 'decoded control removal',
        segment: '%07',
        limitMiB: 160,
        bufferLimitMiB: 128,
        rssLimitMiB: 256,
      },
      {
        name: 'overlong UTF-8 pre-scan failure',
        segment: '%E0%80%80',
        limitMiB: 48,
        bufferLimitMiB: 8,
        rssLimitMiB: 96,
      },
      {
        name: 'slash-bearing escape and control spans',
        segment: '\u001b/\u0007',
        limitMiB: 96,
        bufferLimitMiB: 64,
        rssLimitMiB: 128,
      },
      {
        name: 'repeated slash-bearing OSC spans',
        segment: '\u001b]0;foo/bar\u0007',
        limitMiB: 64,
        bufferLimitMiB: 48,
        rssLimitMiB: 128,
      },
    ]) {
      const repetition = Math.floor(4_000_000 / entry.segment.length);
      const uri = `${BASE}${entry.segment.repeat(repetition)}login.feature`;
      gc();
      const before = process.memoryUsage();
      const started = performance.now();
      let display = displayUri(uri);
      const ms = performance.now() - started;
      const after = process.memoryUsage();

      expect(display).not.toContain(USER);
      expect(display.endsWith('login.feature')).toBe(true);
      expect(displayUri(display)).toBe(display);
      expect(ms, entry.name).toBeLessThan(5000);
      expect(after.heapUsed - before.heapUsed, entry.name).toBeLessThan(
        entry.limitMiB * MiB,
      );
      expect(after.arrayBuffers - before.arrayBuffers, entry.name).toBeLessThan(
        entry.bufferLimitMiB * MiB,
      );
      expect(after.external - before.external, entry.name).toBeLessThan(
        (entry.bufferLimitMiB + 32) * MiB,
      );
      expect(after.rss - before.rss, entry.name).toBeLessThan(
        entry.rssLimitMiB * MiB,
      );
      display = '';
      gc();
      const retained = process.memoryUsage();
      expect(retained.heapUsed - before.heapUsed, entry.name).toBeLessThan(
        16 * MiB,
      );
      expect(
        retained.arrayBuffers - before.arrayBuffers,
        entry.name,
      ).toBeLessThan(8 * MiB);
    }
  }, 30_000);

  it('keeps 4 MB separated slash-bearing escape spans within heap and time ceilings', () => {
    const gc = gcCollector();
    const uri = `${BASE}${'a\u001b/\u0007'.repeat(1_000_000)}login.feature`;
    gc();
    const before = process.memoryUsage();
    const started = performance.now();
    let display = displayUri(uri);
    const ms = performance.now() - started;
    const after = process.memoryUsage();

    expect(display).not.toContain(USER);
    expect(display.endsWith('login.feature')).toBe(true);
    expect(displayUri(display)).toBe(display);
    expect(ms).toBeLessThan(5000);
    expect(after.heapUsed - before.heapUsed).toBeLessThan(192 * MiB);
    expect(after.arrayBuffers - before.arrayBuffers).toBeLessThan(64 * MiB);
    expect(after.external - before.external).toBeLessThan(96 * MiB);
    expect(after.rss - before.rss).toBeLessThan(320 * MiB);
    display = '';
    gc();
    const retained = process.memoryUsage();
    expect(retained.heapUsed - before.heapUsed).toBeLessThan(16 * MiB);
    expect(retained.arrayBuffers - before.arrayBuffers).toBeLessThan(8 * MiB);
  }, 30_000);

  it('keeps 32 long 4 MB OSC spans within heap, buffer, RSS and retention ceilings', () => {
    const gc = gcCollector();
    const uri = `${BASE}${('a\u001b]0;' + 'x'.repeat(128_000) + '/y\u0007').repeat(32)}login.feature`;
    gc();
    const before = process.memoryUsage();
    const started = performance.now();
    let display = displayUri(uri);
    const ms = performance.now() - started;
    const after = process.memoryUsage();

    expect(display).not.toContain(USER);
    expect(display.endsWith('login.feature')).toBe(true);
    expect(displayUri(display)).toBe(display);
    expect(ms).toBeLessThan(5000);
    expect(after.heapUsed - before.heapUsed).toBeLessThan(64 * MiB);
    expect(after.arrayBuffers - before.arrayBuffers).toBeLessThan(48 * MiB);
    expect(after.external - before.external).toBeLessThan(80 * MiB);
    expect(after.rss - before.rss).toBeLessThan(128 * MiB);
    display = '';
    gc();
    const retained = process.memoryUsage();
    expect(retained.heapUsed - before.heapUsed).toBeLessThan(16 * MiB);
    expect(retained.arrayBuffers - before.arrayBuffers).toBeLessThan(8 * MiB);
  }, 30_000);

  it('does not allocate offset maps for syntactically valid but undecodable escapes', () => {
    const gc = gcCollector();
    for (const entry of [
      { name: 'invalid single-byte escapes', segment: '%FF', limitMs: 1500 },
      { name: 'truncated two-byte escapes', segment: '%C3', limitMs: 1500 },
      {
        name: 'overlong UTF-8 pre-scan failure',
        segment: '%E0%80%80',
        limitMs: 5000,
      },
    ]) {
      const repetition = Math.floor(4_000_000 / entry.segment.length);
      const uri = `${BASE}${entry.segment.repeat(repetition)}login.feature`;
      gc();
      const before = process.memoryUsage();
      const started = performance.now();
      let display = displayUri(uri);
      const ms = performance.now() - started;
      const after = process.memoryUsage();

      expect(display).not.toContain(USER);
      expect(display.endsWith('login.feature')).toBe(true);
      expect(displayUri(display)).toBe(display);
      expect(ms, entry.name).toBeLessThan(entry.limitMs);
      expect(after.heapUsed - before.heapUsed, entry.name).toBeLessThan(
        32 * MiB,
      );
      expect(after.arrayBuffers - before.arrayBuffers, entry.name).toBeLessThan(
        4 * MiB,
      );
      expect(after.external - before.external, entry.name).toBeLessThan(
        8 * MiB,
      );
      expect(after.rss - before.rss, entry.name).toBeLessThan(192 * MiB);
      display = '';
      gc();
      const retained = process.memoryUsage();
      expect(retained.heapUsed - before.heapUsed, entry.name).toBeLessThan(
        16 * MiB,
      );
      expect(
        retained.arrayBuffers - before.arrayBuffers,
        entry.name,
      ).toBeLessThan(4 * MiB);
    }
  }, 30_000);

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
    ({ name, small, large, expected }) => {
      const short = measured(small, 3);
      const long = measured(large, 3);

      for (const result of [short, long]) {
        expect(result.display, name).toBe(expected);
        expect(result.display, name).not.toContain(USER);
        expect(displayUri(result.display), name).toBe(result.display);
      }
      expect(long.ms, name).toBeLessThan(500);
      expect(long.ms, name).toBeLessThanOrEqual(short.ms * 7 + 5);
    },
    30_000,
  );

  it('scales linearly for separator-bearing escape repetitions and long OSC spans', () => {
    const esc = (n: number): string =>
      `${BASE}${'\u001b/\u0007'.repeat(n)}login.feature`;
    const smallEsc = measured(esc(250_000), 3);
    const largeEsc = measured(esc(1_000_000), 3);

    expect(smallEsc.display).toBe('proj/login.feature');
    expect(largeEsc.display).toBe('proj/login.feature');
    expect(largeEsc.display).not.toContain(USER);
    expect(displayUri(largeEsc.display)).toBe(largeEsc.display);
    expect(largeEsc.ms).toBeLessThan(1500);
    expect(largeEsc.ms).toBeLessThanOrEqual(smallEsc.ms * 6 + 5);

    const osc = (payload: number): string =>
      `${BASE}${('a\u001b]0;' + 'x'.repeat(payload) + '/y\u0007').repeat(32)}login.feature`;
    const smallOsc = measured(osc(32_000), 3);
    const largeOsc = measured(osc(128_000), 3);

    for (const result of [smallOsc, largeOsc]) {
      expect(result.display).not.toContain(USER);
      expect(result.display.endsWith('login.feature')).toBe(true);
      expect(displayUri(result.display)).toBe(result.display);
    }
    expect(largeOsc.ms).toBeLessThan(1500);
    expect(largeOsc.ms).toBeLessThanOrEqual(smallOsc.ms * 6 + 5);
  }, 30_000);

  it('scales linearly for the multi-pass provisional-separator adversarial shape', () => {
    const gap = '\u001b/\u0007';
    const shape = (n: number): string =>
      `file:${(gap + '%07').repeat(n)}/${'%07'.repeat(n)}/x`;
    const sizes = [2_000, 4_000, 8_000, 16_000, 32_000];
    const results = sizes.map((n) => ({ n, ...measured(shape(n), 3) }));

    for (const result of results) {
      expect(result.display, String(result.n)).toBe('x');
      expect(displayUri(result.display), String(result.n)).toBe('x');
    }
    const small = results[0]!;
    const large = results[3]!;
    const biggest = results[4]!;
    expect(large.ms).toBeLessThan(500);
    expect(large.ms).toBeLessThanOrEqual(small.ms * 12 + 2);
    expect(biggest.ms).toBeLessThan(500);
  }, 30_000);

  it('bounds the 256-entry short raw-URI cache under churn', () => {
    const gc = gcCollector();
    gc();
    gc();
    const before = process.memoryUsage();
    for (let i = 0; i < 20_000; i += 1) {
      displayUri(`file:///home/${USER}/proj/${i.toString(36)}%41x/login.f`);
    }
    gc();
    gc();
    gc();
    const after = process.memoryUsage();

    expect(after.heapUsed - before.heapUsed).toBeLessThan(8 * MiB);
    expect(after.arrayBuffers - before.arrayBuffers).toBeLessThan(2 * MiB);
  }, 20_000);
});
