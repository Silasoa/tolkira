import { describe, expect, it } from 'vitest';
import { displayUri } from '../src/summary.js';

const USER = 'alice';
// Modest corpora keep the suite fast under v8 coverage while still entering
// the decoder; the 4 MB benchmark evidence is recorded separately.
const SMALL_BYTES = 64_000;
const LARGE_BYTES = 256_000;

function measured(uri: string, runs = 3): { ms: number; display: string } {
  displayUri(uri);
  const samples: number[] = [];
  let display = '';
  for (let run = 0; run < runs; run += 1) {
    const started = performance.now();
    display = displayUri(uri);
    samples.push(performance.now() - started);
  }
  samples.sort((left, right) => left - right);
  return { ms: samples[Math.floor(samples.length / 2)]!, display };
}

function homeLikeUri(length: number): string {
  return `file:///Users${'.'.repeat(length)}/${'../'.repeat(length)}${USER}/proj/login.feature`;
}

describe('display URI decoder performance and scaling', () => {
  it.each([
    { name: 'invalid two-byte prefix', unit: '%C3%28/' },
    { name: 'decoded percent escape', unit: '%25/' },
    { name: 'valid two-byte UTF-8', unit: '%C3%A9/' },
    { name: 'valid ASCII escape', unit: '%41/' },
    { name: 'valid multibyte plus malformed', unit: '%C3%A9%C3%28/' },
  ])(
    'enters the decoder linearly for $name at 64 KB and 256 KB',
    ({ unit }) => {
      const small = measured(
        `file:///home/${USER}/proj/${unit.repeat(Math.floor(SMALL_BYTES / unit.length))}login.feature`,
      );
      const large = measured(
        `file:///home/${USER}/proj/${unit.repeat(Math.floor(LARGE_BYTES / unit.length))}login.feature`,
      );

      for (const result of [small, large]) {
        expect(result.display).not.toContain(USER);
        expect(result.display.endsWith('login.feature')).toBe(true);
        expect(displayUri(result.display)).toBe(result.display);
      }
      expect(large.ms).toBeLessThan(1500);
      expect(large.ms).toBeLessThanOrEqual(small.ms * 8 + 100);
    },
    60_000,
  );

  it('stays bounded for a decoder-entering segment of 250k encoded percents', () => {
    const segment = '%25'.repeat(250_000);
    const { ms, display } = measured(
      `file:///home/${USER}/proj/${segment}login.feature`,
      3,
    );

    expect(display.startsWith('proj/')).toBe(true);
    expect(display.endsWith('login.feature')).toBe(true);
    expect(display).not.toContain(USER);
    expect(displayUri(display)).toBe(display);
    expect(ms).toBeLessThan(1000);
  }, 20_000);

  it('scales linearly for many parent segments after a large home-like segment', () => {
    measured(homeLikeUri(1000), 1);
    const small = measured(homeLikeUri(4_000), 5);
    const large = measured(homeLikeUri(32_000), 5);

    expect(small.display).toBe('proj/login.feature');
    expect(large.display).toBe('proj/login.feature');
    expect(large.display).not.toContain(USER);
    expect(displayUri(large.display)).toBe(large.display);
    expect(large.ms).toBeLessThan(1000);
    expect(large.ms).toBeLessThanOrEqual(small.ms * 20 + 100);
  }, 20_000);
});
