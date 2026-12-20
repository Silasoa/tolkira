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
      expect(large.ms).toBeLessThanOrEqual(small.ms * 8 + 10);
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
    expect(large.ms).toBeLessThanOrEqual(small.ms * 16 + 10);
  }, 20_000);

  it('keeps a single 4 MB decoder-entering segment within heap and time ceilings', () => {
    const gc = gcCollector();
    for (const entry of [
      { name: 'decoded percent escapes', segment: '%25', limitMiB: 120 },
      { name: 'invalid two-byte UTF-8', segment: '%C3%28', limitMiB: 192 },
    ]) {
      const repetition = Math.floor(4_000_000 / entry.segment.length);
      const uri = `${BASE}${entry.segment.repeat(repetition)}login.feature`;
      gc();
      const before = process.memoryUsage().heapUsed;
      const started = performance.now();
      const display = displayUri(uri);
      const ms = performance.now() - started;
      const grew = process.memoryUsage().heapUsed - before;

      expect(display).not.toContain(USER);
      expect(display.endsWith('login.feature')).toBe(true);
      expect(displayUri(display)).toBe(display);
      expect(ms, entry.name).toBeLessThan(5000);
      expect(grew, entry.name).toBeLessThan(entry.limitMiB * MiB);
      gc();
    }
  }, 30_000);
});
