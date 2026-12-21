import { describe, expect, it } from 'vitest';
import { analyzePath } from '../src/display-path.js';
import { displayUri } from '../src/summary.js';

const BEL = '\u0007';
const ESC = '\u001b';
const TARGET = 'proj/login.feature';

function expectCanonical(uri: string, expected: string): void {
  expect(displayUri(uri), JSON.stringify(uri)).toBe(expected);
  expect(displayUri(expected), JSON.stringify(uri)).toBe(expected);
  expect(analyzePath(uri).absolute, JSON.stringify(uri)).toBe(false);
  expect(analyzePath(uri).path, JSON.stringify(uri)).toBe(expected);
  expect(analyzePath(uri).parts, JSON.stringify(uri)).toEqual([]);
}

function expectAbsolute(
  uri: string,
  expected: string,
  parts: string[] = expected ? expected.split('/') : [],
): void {
  expect(displayUri(uri), JSON.stringify(uri)).toBe(expected);
  expect(displayUri(expected), JSON.stringify(uri)).toBe(expected);
  const analysis = analyzePath(uri);
  expect(analysis.absolute, JSON.stringify(uri)).toBe(true);
  expect(analysis.parts, JSON.stringify(uri)).toEqual(parts);
}

describe('display URI S9 revision edge coverage', () => {
  it.each([
    ['spaces only', '   ', ''],
    ['BEL only', BEL, ''],
    ['whitespace and gap only', ` ${BEL} `, ''],
    [
      'trailing edge whitespace',
      'features/login.feature ',
      'features/login.feature',
    ],
    [
      'leading edge whitespace',
      ' features/login.feature',
      'features/login.feature',
    ],
    [
      'edge whitespace around gaps',
      ` ${BEL}features/login.feature${BEL} `,
      'features/login.feature',
    ],
  ])('trims %s without emitting gaps', (_name, uri, expected) => {
    expect(displayUri(uri)).toBe(expected);
    expectCanonical(uri, expected);
  });

  it.each([
    [
      'valid escape then truncated lead byte',
      'features/%41%C3.feature',
      'features/A%C3.feature',
    ],
    [
      'valid escape then truncated lead before literal',
      'features/%41%C3%ZZ.feature',
      'features/A%C3%ZZ.feature',
    ],
    [
      'truncated lead then control then valid ascii',
      'features/%41%C3%07%28.feature',
      'features/A%C3(.feature',
    ],
    [
      'valid escape then trailing percent',
      'features/%41%.feature',
      'features/A%.feature',
    ],
    [
      'double percent then truncated lead',
      'features/%25%C3.feature',
      'features/%%C3.feature',
    ],
    ['valid escape then one hex digit', 'features/%41%4', 'features/A%4'],
    ['valid escape then bare percent', 'features/%41%', 'features/A%'],
  ])(
    'keeps pending percent/UTF-8 lookahead stable for %s',
    (_name, uri, expected) => {
      expect(displayUri(uri)).toBe(expected);
      expectCanonical(uri, expected);
    },
  );

  it.each([
    [`ESC intermediate abort on control`, `a${ESC}(${BEL}b`, 'ab'],
    [`ESC repeated intermediates then final`, `a${ESC}(  Bb`, 'ab'],
    [`CSI colon without separator stays a parameter`, `a${ESC}[0:1mb`, 'ab'],
  ])('handles %s', (_name, uri, expected) => {
    expect(displayUri(uri)).toBe(expected);
    expectCanonical(uri, expected);
  });

  it.each([
    `a${ESC}[%3A${ESC}]0;x${BEL}/Users/alice/proj/login.feature`,
    `a${ESC}[%3A${ESC}]0;x\u009c/Users/alice/proj/login.feature`,
    `a${ESC}[%3A${ESC}]0;x${ESC}\\/Users/alice/proj/login.feature`,
    `a${ESC}[%3A${ESC}]0;xy${ESC}x${BEL}/Users/alice/proj/login.feature`,
    `a${ESC}[%3A${ESC}Pdata\u009c/Users/alice/proj/login.feature`,
    `a${ESC}[%3A${ESC}Pdata${ESC}\\/Users/alice/proj/login.feature`,
    `a${ESC}[%3A\u009b0m/Users/alice/proj/login.feature`,
    `a${ESC}[%3A\u009d0;x${BEL}/Users/alice/proj/login.feature`,
    `a${ESC}[%3A\u0090data\u009c/Users/alice/proj/login.feature`,
    `a${ESC}[%3A${ESC}${BEL}/Users/alice/proj/login.feature`,
    `a${ESC}[%3A${ESC}${ESC}[0m/Users/alice/proj/login.feature`,
    `a%${BEL}1B[%3A${BEL}/Users/alice/proj/login.feature`,
  ])('fires the CSI drive-colon guard across removable spans %j', (uri) => {
    expect(displayUri(uri)).toBe(TARGET);
    expectAbsolute(uri, TARGET);
  });

  it('keeps an unterminated inner span from firing the guard or leaking', () => {
    expect(
      displayUri(
        `a${ESC}[%3A${ESC}Pdata${ESC}x/Users/alice/proj/login.feature`,
      ),
    ).toBe('a');
    expectCanonical(
      `a${ESC}[%3A${ESC}Pdata${ESC}x/Users/alice/proj/login.feature`,
      'a',
    );
    expect(
      displayUri(`a${ESC}[%3A\u009bb/Users/alice/proj/login.feature`),
    ).toBe('ab/Users/alice/proj/login.feature');
    expectCanonical(
      `a${ESC}[%3A\u009bb/Users/alice/proj/login.feature`,
      'ab/Users/alice/proj/login.feature',
    );
  });

  it.each([
    [
      'trimmed remote host',
      'file://localhostx/home/alice/proj/login.feature',
      'localhostx/proj/login.feature',
      ['localhostx', 'proj', 'login.feature'],
    ],
    [
      'whitespace around localhost host',
      'file://  localhost  /home/alice/proj/login.feature',
      TARGET,
      ['proj', 'login.feature'],
    ],
    [
      'whitespace-only authority segment',
      'file://   /home/alice/proj/login.feature',
      TARGET,
      ['proj', 'login.feature'],
    ],
    [
      'gap-only authority segment',
      `file://${BEL}/home/alice/proj/login.feature`,
      TARGET,
      ['proj', 'login.feature'],
    ],
    [
      'gap-matched home-prefix hidden authority',
      `file://hom${BEL}${BEL}@localhost/alice/proj/login.feature`,
      TARGET,
      ['proj', 'login.feature'],
    ],
    [
      'padded UNC remote host',
      '//  server  /share/home/alice/proj/login.feature',
      'share/proj/login.feature',
      ['server', 'share', 'proj', 'login.feature'],
    ],
    ['empty file URL', 'file://', '', []],
    ['bare file scheme', 'file:', '', []],
  ])('covers authority trim/empty edge: %s', (_name, uri, expected, parts) => {
    expect(displayUri(uri)).toBe(expected);
    expectAbsolute(uri, expected, parts);
  });
});
