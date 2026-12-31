import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { redactTextPaths } from '../../src/report/redact-text.js';

describe('redactTextPaths context idempotence', () => {
  it('is idempotent across a deterministic pairwise token/context matrix', () => {
    const prefixes = [
      '/home/alice/',
      '/Users/Alice Smith/',
      'C:\\Users\\alice\\proj\\',
      'file:///home/alice/proj/',
      '\\\\server\\share\\',
      '//server/share/Users/alice/proj/',
      '/mnt/c/Users/alice/proj/',
      '///home/alice/proj/',
      '/a/b/',
      'C:/Program Files/app/',
    ];
    const suffixes = [
      'a',
      'file.js:1:2',
      'c++/src/main.cpp',
      'a=b/file.js',
      'file?x=1',
      'a!/b/c',
      'a=/b/c',
      '!]/a/a',
      "O'Brien/proj/file",
      'My Projects/sub dir/file.js',
    ];
    const tokens = [
      ...prefixes.flatMap((prefix) =>
        suffixes.map((suffix) => prefix + suffix),
      ),
      '/home/alice',
      'C:\\Users\\alice',
      'file:///home/alice/proj/x.txt',
    ];
    const separators = [
      ' ',
      '  ',
      '\t',
      '\n',
      '\r\n',
      '',
      '(',
      ')',
      ' (',
      ') ',
      '[',
      ']',
      '[ ',
      ' ]',
      '{',
      '}',
      '<',
      '>',
      '|',
      ',',
      ';',
      '=',
      '+',
      '!',
      '?',
      '@',
      ':',
      ': ',
      '"',
      "'",
      '`',
      '" ',
      " '",
      '\u001b[31m',
      '\u001b[0m',
      '\u001b[',
      '\u001b[/',
      ']/',
      "'/",
      "']/",
      '/',
      '\\',
    ];
    expect(tokens.length).toBeGreaterThanOrEqual(100);
    expect(separators.length).toBeGreaterThanOrEqual(40);
    const started = performance.now();
    let checked = 0;
    for (const [tokenIndex, token] of tokens.entries()) {
      for (const [separatorIndex, separator] of separators.entries()) {
        const other =
          tokens[(tokenIndex * 7 + separatorIndex * 13 + 3) % tokens.length]!;
        for (const text of [
          token + separator + other,
          other + separator + token,
        ]) {
          const once = redactTextPaths(text);
          const twice = redactTextPaths(once);
          if (twice !== once) {
            throw new Error(
              `non-idempotent context case: ${JSON.stringify({ text, once, twice })}`,
            );
          }
          checked += 1;
        }
      }
    }
    expect(checked).toBeGreaterThanOrEqual(8_000);
    expect(performance.now() - started).toBeLessThan(4_000);
  });

  const explicitContextPieceArb = fc.constantFrom(
    '/home/alice/proj/file.js',
    '/home/alice',
    'C:\\Users\\alice\\proj\\file.js',
    'file:///home/alice/proj/x.txt',
    "C:\\Users\\Mary O'Brien\\proj\\file.js",
    '/Users/Alice Smith/proj/file.txt',
    '/a/b',
    '[',
    ']',
    "'",
    '"',
    '`',
    ']/',
    "'/",
    "']/",
    '\u001b[31m',
    '\u001b[0m',
    '\u001b[',
    '\u001b[/',
    ' ',
    '(',
    ')',
    '=',
    '+',
    '!',
    'x',
    'plain',
  );
  const explicitContextArb = fc
    .array(explicitContextPieceArb, { maxLength: 10 })
    .map((parts) => parts.join(''));

  function expectIdempotent(text: string): void {
    const once = redactTextPaths(text);
    expect(redactTextPaths(text)).toBe(once);
    expect(redactTextPaths(once)).toBe(once);
  }

  it('is idempotent on explicit bracket, quote and CSI context fuzz', async () => {
    await fc.assert(fc.property(explicitContextArb, expectIdempotent), {
      seed: 20261228,
      numRuns: 5_000,
    });
  });

  function timed<T>(fn: () => T): { value: T; ms: number } {
    const start = performance.now();
    const value = fn();
    return { value, ms: performance.now() - start };
  }

  it('handles large malformed space-continued tokens in linear time', () => {
    const make = (repeats: number): string =>
      `/home/alice/proj/${'a/b '.repeat(repeats)}end`;
    const small = timed(() => redactTextPaths(make(4_000)));
    const large = timed(() => redactTextPaths(make(16_000)));
    const bulkInput = `/home/alice/proj/${'a/b '.repeat(300_000)}end`;
    const bulk = timed(() => redactTextPaths(bulkInput));

    expect(small.value).not.toContain('/home/alice');
    expect(large.value).not.toContain('/home/alice');
    expect(large.value).toBe(redactTextPaths(make(16_000)));
    expect(large.ms).toBeLessThan(4000);
    expect(large.ms).toBeLessThan(Math.max(250, small.ms * 12));
    expect(bulkInput.length).toBeGreaterThan(1_000_000);
    expect(bulk.value).not.toContain('/home/alice');
    expect(bulk.ms).toBeLessThan(4000);
    expect(redactTextPaths(bulk.value)).toBe(bulk.value);
  });
});
