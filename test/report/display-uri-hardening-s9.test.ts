import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { analyzePath } from '../../src/display-path.js';
import { displayUri } from '../../src/summary.js';

const USER = 'alice';
const TARGET = 'proj/login.feature';
const GAP = '\u001b/\u0007';
const ENC_GAP = '%1B%2F%07';

interface PrivacyCase {
  name: string;
  uri: string;
  expected: string;
  parts?: string[];
  forbidden?: string[];
  relative?: boolean;
}

function expectRelativeCanonical(uri: string, expected: string): void {
  const display = displayUri(uri);

  expect(display, uri).toBe(expected);
  expect(displayUri(display), uri).toBe(display);
  expect(analyzePath(uri), uri).toEqual({
    absolute: false,
    path: expected,
    parts: [],
  });
}

function expectAbsolute(
  uri: string,
  expected: string,
  parts: string[] = expected ? expected.split('/') : [],
  forbidden: string[] = [USER],
): void {
  const display = displayUri(uri);
  const analysis = analyzePath(uri);

  expect(display, uri).toBe(expected);
  for (const value of forbidden) expect(display, uri).not.toContain(value);
  expect(displayUri(display), uri).toBe(display);
  expect(analysis.absolute, uri).toBe(true);
  expect(analysis.parts, uri).toEqual(parts);
  for (const value of forbidden) {
    expect(analysis.parts.join('/'), uri).not.toContain(value);
  }
}

describe('display URI terminal and control state machine', () => {
  it.each([
    // 7-bit ESC sequences: final, intermediate, abort reprocess and EOF.
    { name: 'ESC final completes a gap', uri: 'a\u001b7b', expected: 'ab' },
    { name: 'ESC intermediate then final', uri: 'a\u001b(Bb', expected: 'ab' },
    {
      name: 'ESC abort reprocesses BEL',
      uri: 'a\u001b\u0007b',
      expected: 'ab',
    },
    {
      name: 'ESC abort reprocesses a new escape',
      uri: 'a\u001b\u001b[31mb',
      expected: 'ab',
    },
    { name: 'ESC at EOF aborts', uri: 'a\u001b', expected: 'a' },
    { name: 'ESC intermediate at EOF aborts', uri: 'a\u001b(', expected: 'a' },
    { name: 'ESC final backslash', uri: 'a\u001b\\b', expected: 'ab' },
    // OSC terminates on BEL, ST or ESC backslash; unterminated consumes rest.
    {
      name: 'OSC terminated by BEL',
      uri: 'a\u001b]0;title\u0007b',
      expected: 'ab',
    },
    {
      name: 'OSC terminated by C1 ST',
      uri: 'a\u001b]0;title\u009cb',
      expected: 'ab',
    },
    {
      name: 'OSC terminated by ESC backslash',
      uri: 'a\u001b]0;title\u001b\\b',
      expected: 'ab',
    },
    {
      name: 'OSC payload keeps ESC not followed by backslash',
      uri: 'a\u001b]0;pay\u001bx\u0007b',
      expected: 'ab',
    },
    {
      name: 'OSC payload keeps BEL only as terminator',
      uri: 'a\u001b]0;pay\u0007b',
      expected: 'ab',
    },
    {
      name: 'unterminated OSC consumes rest',
      uri: 'a\u001b]0;payload',
      expected: 'a',
    },
    // DCS, APC, PM and SOS terminate on ST or ESC backslash only.
    {
      name: 'DCS terminated by ST',
      uri: 'a\u001bPpayload\u009cb',
      expected: 'ab',
    },
    {
      name: 'DCS terminated by ESC backslash',
      uri: 'a\u001bPpayload\u001b\\b',
      expected: 'ab',
    },
    {
      name: 'APC terminated by ST',
      uri: 'a\u001b_payload\u009cb',
      expected: 'ab',
    },
    {
      name: 'APC terminated by ESC backslash',
      uri: 'a\u001b_payload\u001b\\b',
      expected: 'ab',
    },
    {
      name: 'PM terminated by ST',
      uri: 'a\u001b^payload\u009cb',
      expected: 'ab',
    },
    {
      name: 'SOS terminated by ESC backslash',
      uri: 'a\u001bXpayload\u001b\\b',
      expected: 'ab',
    },
    {
      name: 'DCS keeps BEL as payload and consumes rest',
      uri: 'a\u001bPpayload\u0007b',
      expected: 'a',
    },
    {
      name: 'APC keeps BEL as payload and consumes rest',
      uri: 'a\u001b_payload\u0007b',
      expected: 'a',
    },
    {
      name: 'PM keeps BEL as payload and consumes rest',
      uri: 'a\u001b^payload\u0007b',
      expected: 'a',
    },
    {
      name: 'SOS keeps BEL as payload and consumes rest',
      uri: 'a\u001bXpayload\u0007b',
      expected: 'a',
    },
    {
      name: 'unterminated DCS consumes rest',
      uri: 'a\u001bPpayload',
      expected: 'a',
    },
    // 8-bit C1 introducers.
    { name: 'C1 CSI completes', uri: 'a\u009b31mb', expected: 'ab' },
    {
      name: 'C1 OSC terminated by BEL',
      uri: 'a\u009d0;title\u0007b',
      expected: 'ab',
    },
    {
      name: 'C1 OSC terminated by ST',
      uri: 'a\u009d0;title\u009cb',
      expected: 'ab',
    },
    {
      name: 'C1 DCS terminated by ST',
      uri: 'a\u0090payload\u009cb',
      expected: 'ab',
    },
    {
      name: 'C1 SOS terminated by ST',
      uri: 'a\u0098payload\u009cb',
      expected: 'ab',
    },
    {
      name: 'C1 PM terminated by ST',
      uri: 'a\u009epayload\u009cb',
      expected: 'ab',
    },
    {
      name: 'C1 APC terminated by ST',
      uri: 'a\u009fpayload\u009cb',
      expected: 'ab',
    },
    {
      name: 'unterminated C1 OSC consumes rest',
      uri: 'a\u009dpayload',
      expected: 'a',
    },
    {
      name: 'unterminated C1 DCS consumes rest',
      uri: 'a\u0090payload',
      expected: 'a',
    },
    {
      name: 'unterminated C1 SOS consumes rest',
      uri: 'a\u0098payload',
      expected: 'a',
    },
    {
      name: 'unterminated C1 PM consumes rest',
      uri: 'a\u009epayload',
      expected: 'a',
    },
    {
      name: 'unterminated C1 APC consumes rest',
      uri: 'a\u009fpayload',
      expected: 'a',
    },
    // CSI parameters, intermediates, finals, aborts and reprocessing.
    { name: 'CSI parameters and final', uri: 'a\u001b[?25hb', expected: 'ab' },
    { name: 'CSI multiple parameters', uri: 'a\u001b[0;1;2mb', expected: 'ab' },
    { name: 'CSI intermediate and final', uri: 'a\u001b[1 qb', expected: 'ab' },
    { name: 'CSI final alone', uri: 'a\u001b[b', expected: 'a' },
    {
      name: 'CSI abort on C0 reprocesses BEL',
      uri: 'a\u001b[\u0007b',
      expected: 'ab',
    },
    {
      name: 'CSI abort on C1 reprocesses CSI',
      uri: 'a\u001b[\u009b31mb',
      expected: 'ab',
    },
    {
      name: 'CSI abort on ESC reprocesses escape',
      uri: 'a\u001b[\u001b[31mb',
      expected: 'ab',
    },
    {
      name: 'CSI abort on non-ASCII reprocesses visible text',
      uri: 'a\u001b[\u00e9b',
      expected: 'aéb',
    },
    { name: 'C1 CSI abort on C0', uri: 'a\u009b\u0007b', expected: 'ab' },
    { name: 'CSI at EOF aborts', uri: 'a\u001b[0', expected: 'a' },
    {
      name: 'deferred colon CSI aborts on pending BEL and reprocesses visible token',
      uri: 'a\u001b[:\u0007b',
      expected: 'ab',
    },
    {
      name: 'C1 deferred colon CSI aborts on pending BEL and reprocesses visible token',
      uri: 'a\u009b:\u0007b',
      expected: 'ab',
    },
    {
      name: 'deferred colon CSI aborts on pending span and reprocesses visible token',
      uri: 'a\u001b[:\u001b[0mb',
      expected: 'ab',
    },
    {
      name: 'deferred colon CSI abort keeps following visible tokens',
      uri: 'a\u001b[:\u0007bc',
      expected: 'abc',
    },
    {
      name: 'deferred colon CSI without pending removal still completes on final',
      uri: 'a\u001b[:b',
      expected: 'a',
    },
    // Final byte ranges consume their final for ESC, CSI and bare C1 CSI.
    { name: 'ESC final lower digit bound', uri: 'a\u001b0b', expected: 'ab' },
    { name: 'ESC final tilde bound', uri: 'a\u001b~b', expected: 'ab' },
    { name: 'ESC final lowercase letter', uri: 'a\u001bzb', expected: 'ab' },
    {
      name: 'ESC intermediate final lower digit bound',
      uri: 'a\u001b(0b',
      expected: 'ab',
    },
    {
      name: 'ESC intermediate final tilde bound',
      uri: 'a\u001b(~b',
      expected: 'ab',
    },
    {
      name: 'ESC intermediate final lowercase letter',
      uri: 'a\u001b(zb',
      expected: 'ab',
    },
    { name: 'CSI final at-sign bound', uri: 'a\u001b[@b', expected: 'ab' },
    { name: 'CSI final tilde bound', uri: 'a\u001b[0~b', expected: 'ab' },
    { name: 'CSI final lowercase letter', uri: 'a\u001b[0zb', expected: 'ab' },
    {
      name: 'C1 CSI final at-sign bound',
      uri: 'a\u009b0@b',
      expected: 'ab',
    },
    { name: 'C1 CSI final tilde bound', uri: 'a\u009b0~b', expected: 'ab' },
    {
      name: 'C1 CSI final lowercase letter',
      uri: 'a\u009b0zb',
      expected: 'ab',
    },
    { name: 'C1 CSI full final alone', uri: 'a\u009b@b', expected: 'ab' },
  ])('strips $name and stays idempotent', ({ uri, expected }) => {
    expect(displayUri(uri)).toBe(expected);
    expectRelativeCanonical(uri, expected);
  });

  it.each([
    'a\u001b[%3A/Users/alice/proj/login.feature',
    'a\u001b[%3A/home/alice/proj/login.feature',
    'a\u001b[0%3A/Users/alice/proj/login.feature',
    'a%1B[%3A/Users/alice/proj/login.feature',
    'a%1B[%3A%5CUsers/alice/proj/login.feature',
    'a%1B%5B%3A/Users/alice/proj/login.feature',
    'a\u001b[0C%3A/Users/alice/proj/login.feature',
    '\u001b[0C%3A/Users/alice/proj/login.feature',
    'a\u001b[%3A%5CUsers%5Calice%5Cproj%5Clogin.feature',
    'a\u001b[%3A\u0007/Users/alice/proj/login.feature',
    'a\u001b[%3A\u001b[0m/Users/alice/proj/login.feature',
    '\u001b[0f%69le:/home/alice/proj/login.feature',
    '\u001b[0C:/Users/alice/proj/login.feature',
    '\u001b[0C%3A/home/alice/proj/login.feature',
    'file:///\u001b[0h%6fme/alice/proj/login.feature',
    'a\u001b[:/Users/alice/proj/login.feature',
    'a\u001b[0:/home/alice/proj/login.feature',
    'a\u0007%1B[a:/home/alice/proj/login.feature',
    'C%3\u009b0mA/Users/alice/proj/login.feature',
  ])('de-homes CSI guard and leading-GAP form %j', (uri) => {
    expectAbsolute(uri, TARGET);
    expect(displayUri(uri)).not.toContain('lice');
  });

  const escapePrefixes = [
    ['bare literal CSI', 'a\u001b[a'],
    ['bare literal C1 CSI', 'a\u009ba'],
    ['generic ESC', 'a\u001ba'],
    ['nested drive letter and bare CSI', '%2561\u001b[a'],
    ['nested drive letter and C1 CSI', '%2561\u009ba'],
    ['nested drive letter and generic ESC', '%2561\u001ba'],
  ];
  const escapeSuffixes = [
    `:/home/${USER}/proj/login.feature`,
    `%3A/Users/${USER}/proj/login.feature`,
    `:%2FUsers/${USER}/proj/login.feature`,
    `%3A%5C/home/${USER}/proj/login.feature`,
  ];
  it.each(
    escapePrefixes.flatMap(([prefixName, prefix]) =>
      escapeSuffixes.map((suffix) => ({
        name: `${prefixName} before ${suffix.slice(0, 14)}`,
        uri: `${prefix}${suffix}`,
      })),
    ),
  )(
    'consumes a drive final byte after an ASCII letter for $name',
    ({ uri }) => {
      expect(displayUri(uri)).toBe(TARGET);
      expectAbsolute(uri, TARGET);
    },
  );

  it('keeps GAP from supplying a colon or drive match', () => {
    expect(displayUri('a\u0007/b')).toBe('a/b');
    expectRelativeCanonical('a\u0007/b', 'a/b');
    expectRelativeCanonical(
      'a\u0007/Users/alice/proj/login.feature',
      'a/Users/alice/proj/login.feature',
    );
    expectRelativeCanonical(
      'file\u0007/home/alice/proj/login.feature',
      'file/home/alice/proj/login.feature',
    );
    expectRelativeCanonical('a\u001b[0C/b', 'a/b');
    expectAbsolute('a\u001b[%3A\u0007/b', 'b', ['b']);
  });

  it('keeps nested colon-guarded CSI lookahead and hidden home roots', () => {
    const uri = `a${'\u001b[:'.repeat(2)}/x/Users/${USER}/proj/login.feature`;
    expect(displayUri(uri)).toBe('x/proj/login.feature');
    expectAbsolute(uri, 'x/proj/login.feature', ['x', 'proj', 'login.feature']);
  });

  it('handles repeated decoded-control gap runs in relative and absolute forms', () => {
    const gaps = `%0\u00071`.repeat(64);
    expect(displayUri(gaps)).toBe('');
    expectRelativeCanonical(gaps, '');
    expectAbsolute(`file:///home/${USER}/proj/${gaps}login.feature`, TARGET, [
      'proj',
      'login.feature',
    ]);
  });

  it('removes controls, bidi marks, noncharacters and lone surrogates', () => {
    expect(displayUri('features/a\u0007b.feature')).toBe('features/ab.feature');
    for (const codePoint of [
      0x0000, 0x0007, 0x0009, 0x000a, 0x000d, 0x007f, 0x0085, 0x00ad, 0x061c,
      0x200b, 0x200e, 0x200f, 0x202a, 0x202e, 0x2028, 0x2029, 0x2066, 0x2069,
      0xfdd0, 0xfeff, 0xfffe, 0xffff, 0x1d173, 0xe0001,
    ]) {
      const control = String.fromCodePoint(codePoint);
      const uri = `features/a${control}b.feature`;
      expectRelativeCanonical(uri, 'features/ab.feature');
    }
    expectRelativeCanonical(
      'features/a\uD800b\uDC00c.feature',
      'features/abc.feature',
    );
  });

  it.each([
    {
      name: 'hidden separator after user over-drops following segment',
      uri: `file:///home/${USER}%1B%2F%07proj/login.feature`,
      expected: 'login.feature',
    },
    {
      name: 'hidden separator after user before file over-drops file segment',
      uri: `file:///home/${USER}%1B%2F%07login.feature`,
      expected: '',
    },
  ])('$name', ({ uri, expected }) => {
    expect(displayUri(uri)).toBe(expected);
    expectAbsolute(uri, expected, expected ? expected.split('/') : []);
  });
});

describe('display URI authority, userinfo and scoped @ fold', () => {
  it('absorbs gaps between adjacent percent triples across decoded and literal output', () => {
    expectAbsolute(
      `file://server%41\u0007%42/home/${USER}/proj/login.feature`,
      'serverAB/proj/login.feature',
      ['serverAB', 'proj', 'login.feature'],
    );
    expectAbsolute(
      `file://server%FF\u0007%2Fhome/${USER}/proj/login.feature`,
      'server%FF/proj/login.feature',
      ['server%FF', 'proj', 'login.feature'],
    );
    expectAbsolute(
      `file://server%C3%07%28/home/${USER}/proj/login.feature`,
      'server%C3(/proj/login.feature',
      ['server%C3(', 'proj', 'login.feature'],
    );
    for (const [uri, expected] of [
      [
        `file:///home/${USER}/proj/features/%4\u00071.feature`,
        'features/A.feature',
      ],
      [
        `file:///home/${USER}/proj/features/%\u000741.feature`,
        'features/A.feature',
      ],
      [`file:///home/${USER}/proj/%C3%\u0007A9`, 'proj/é'],
      [`file:///home/${USER}/proj/%C3\u0007%A9`, 'proj/é'],
      [`file:///home/${USER}/proj/%C3%07%A9`, 'proj/é'],
      [`file:///home/${USER}/proj/%C3%07%28`, 'proj/%C3('],
      [`file:///home/${USER}/proj/%C3%28`, 'proj/%C3('],
    ] as const) {
      expect(displayUri(uri)).toBe(expected);
      expect(displayUri(expected)).toBe(expected);
    }
  });

  const cases: PrivacyCase[] = [
    {
      name: 'encoded localhost backslash authority',
      uri: `file://localhost%5Chome%5C${USER}%5Cproj%5Clogin.feature`,
      expected: TARGET,
    },
    {
      name: 'double-encoded localhost backslash authority',
      uri: `file://localhost%255Chome%255C${USER}%255Cproj%255Clogin.feature`,
      expected: TARGET,
    },
    {
      name: 'encoded server backslash authority',
      uri: `file://server%5Cshare%5CUsers%5C${USER}%5Cproj%5Clogin.feature`,
      expected: 'share/proj/login.feature',
      parts: ['server', 'share', 'proj', 'login.feature'],
    },
    {
      name: 'double-encoded server backslash authority',
      uri: `file://server%255Cshare%255CUsers%255C${USER}%255Cproj%255Clogin.feature`,
      expected: 'share/proj/login.feature',
      parts: ['server', 'share', 'proj', 'login.feature'],
    },
    {
      name: 'encoded userinfo and localhost authority',
      uri: `file://${USER}%40localhost%5Chome%5C${USER}%5Cproj%5Clogin.feature`,
      expected: TARGET,
    },
    {
      name: 'encoded backslash in userinfo before localhost',
      uri: `file://${USER}%5C%40localhost%5Chome%5C${USER}%5Cproj%5Clogin.feature`,
      expected: TARGET,
    },
    {
      name: 'encoded userinfo and server authority',
      uri: `file://${USER}%40server%5Cshare%5CUsers%5C${USER}%5Cproj%5Clogin.feature`,
      expected: 'share/proj/login.feature',
      parts: ['server', 'share', 'proj', 'login.feature'],
    },
    {
      name: 'encoded localhost authority with literal tail',
      uri: `file://localhost%5Chome%5C${USER}%5Cproj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'encoded server authority with literal tail',
      uri: `file://server%5Cshare%5CUsers%5C${USER}%5Cproj/login.feature`,
      expected: 'share/proj/login.feature',
      parts: ['server', 'share', 'proj', 'login.feature'],
    },
    {
      name: 'fold through split userinfo drops pre-@ segments',
      uri: `file://${USER}%5C%40localhost%5Chome%5C${USER}%5Cproj`,
      expected: 'proj',
      parts: ['proj'],
    },
    {
      name: 'fold through encoded slash before @',
      uri: `file://${USER}%2F%40localhost%2Fhome%2F${USER}%2Fproj%2Flogin.feature`,
      expected: TARGET,
    },
    {
      name: 'fold through multi-layer slash and @',
      uri: `file://${USER}%2525252F%25252540localhost/home/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'fold through multi-layer backslash and @',
      uri: `file://${USER}%2525255C%25252540localhost%5Chome%5C${USER}%5Cproj%5Clogin.feature`,
      expected: TARGET,
    },
    {
      name: 'split pre-@ userinfo with login',
      uri: 'file://alice%2Fbob%40localhost/login.feature',
      expected: 'login.feature',
      parts: ['login.feature'],
      forbidden: ['alice', 'bob', '@localhost'],
    },
    {
      name: 'split pre-@ userinfo before home pair',
      uri: 'file://alice%2Fbob%40localhost/home/alice/proj/login.feature',
      expected: TARGET,
      forbidden: ['alice', 'bob', '@localhost'],
    },
    {
      name: 'split pre-@ userinfo across three segments',
      uri: 'file://alice%5Cbob%5C%40localhost',
      expected: '',
      parts: [],
      forbidden: ['alice', 'bob', '@localhost'],
    },
    {
      name: 'split pre-@ userinfo without path',
      uri: 'file://alice%2Fbob%40localhost',
      expected: '',
      parts: [],
      forbidden: ['alice', 'bob', '@localhost'],
    },
    {
      name: 'encoded userinfo with remote host',
      uri: `file://${USER}%40server/home/${USER}/proj/login.feature`,
      expected: 'server/proj/login.feature',
    },
    {
      name: 'plain userinfo with localhost',
      uri: `file://${USER}@localhost/home/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'single-encoded localhost host',
      uri: `file://%6cocalhost/home/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'double-encoded localhost host',
      uri: `file://%256cocalhost/home/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'empty userinfo with encoded localhost',
      uri: `file://%40%6cocalhost/home/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'localhost authority',
      uri: `file://localhost/home/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'remote host first segment',
      uri: `file://server/share/home/${USER}/proj/login.feature`,
      expected: 'share/proj/login.feature',
      parts: ['server', 'share', 'proj', 'login.feature'],
    },
    {
      name: 'UNC remote host',
      uri: `//server/share/Users/${USER}/proj/login.feature`,
      expected: 'share/proj/login.feature',
      parts: ['server', 'share', 'proj', 'login.feature'],
    },
    {
      name: 'remote home host acts as marker',
      uri: `file://home/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'remote Users host acts as marker',
      uri: `file://Users/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'remote Documents host acts as marker',
      uri: `file://Documents%20and%20Settings/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'ordinary path encoded @ preserved',
      uri: `file:///home/${USER}/proj/login%40x.feature`,
      expected: 'proj/login@x.feature',
    },
    {
      name: 'ordinary path @scope preserved',
      uri: `file:///home/${USER}/proj/@scope/pkg/login.feature`,
      expected: '@scope/pkg/login.feature',
      parts: ['proj', '@scope', 'pkg', 'login.feature'],
    },
    {
      name: 'ordinary path @ preserved after localhost drop',
      uri: `file://localhost%5Chome%5C${USER}%5Cproj/login%40x.feature`,
      expected: 'proj/login@x.feature',
    },
    {
      name: 'ordinary path literal @ preserved after localhost',
      uri: `file://localhost/home/${USER}/proj/login@x.feature`,
      expected: 'proj/login@x.feature',
    },
    {
      name: 'encoded path separator before encoded @ after home',
      uri: `file://localhost%5Chome%5C${USER}%5Cproj%2Flogin%40x.feature`,
      expected: 'proj/login@x.feature',
    },
    {
      name: 'accepted over-drop without home marker',
      uri: 'file://server/proj/login@x.feature',
      expected: 'x.feature',
      parts: ['x.feature'],
    },
    {
      name: 'accepted over-drop @scope without home marker',
      uri: 'file://localhost/@scope/pkg',
      expected: 'scope/pkg',
      parts: ['scope', 'pkg'],
    },
    {
      name: 'hidden authority gap drops authority and de-homes path',
      uri: `file://${USER}\u001b[0@localhost/home/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'hidden authority OSC gap drops authority and de-homes path',
      uri: `file://${USER}\u001b]0;@\u0007localhost/home/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'hidden authority Users home root drops user',
      uri: 'file://Use\u0007rs/alice/proj/login.feature',
      expected: TARGET,
      parts: ['proj', 'login.feature'],
      forbidden: ['alice', 'bob'],
    },
    {
      name: 'hidden authority home root drops user',
      uri: 'file://h\u0007ome/alice/proj/login.feature',
      expected: TARGET,
      parts: ['proj', 'login.feature'],
      forbidden: ['alice', 'bob'],
    },
    {
      name: 'hidden UNC Users home root drops user',
      uri: '//Use\u0007rs/alice/proj/login.feature',
      expected: TARGET,
      parts: ['proj', 'login.feature'],
      forbidden: ['alice', 'bob'],
    },
    {
      name: 'hidden authority Users root before at-sign drops user',
      uri: 'file://Use\u0007rs@localhost/alice/proj/login.feature',
      expected: TARGET,
      parts: ['proj', 'login.feature'],
      forbidden: ['alice', 'bob', '@localhost'],
    },
    {
      name: 'hidden authority home root before at-sign drops user',
      uri: 'file://h\u0007ome@localhost/alice/proj/login.feature',
      expected: TARGET,
      parts: ['proj', 'login.feature'],
      forbidden: ['alice', 'bob', '@localhost'],
    },
    {
      name: 'hidden UNC Users root before at-sign drops user',
      uri: '//Use\u0007rs@localhost/alice/proj/login.feature',
      expected: TARGET,
      parts: ['proj', 'login.feature'],
      forbidden: ['alice', 'bob', '@localhost'],
    },
    {
      name: 'hidden authority home root between at-signs drops user',
      uri: 'file://alice@h\u0007ome@localhost/alice/proj/login.feature',
      expected: TARGET,
      parts: ['proj', 'login.feature'],
      forbidden: ['alice', 'bob', '@localhost'],
    },
    {
      name: 'hidden authority Users root before at-sign drops user-only path',
      uri: 'file://Use\u0007rs@localhost/alice',
      expected: '',
      parts: [],
      forbidden: ['alice', 'bob', '@localhost'],
    },
    {
      name: 'hidden authority Users root before at-sign protects parent',
      uri: 'file://Use\u0007rs@localhost/../alice/proj/login.feature',
      expected: TARGET,
      parts: ['proj', 'login.feature'],
      forbidden: ['alice', 'bob', '@localhost'],
    },
    {
      name: 'hidden authority fold homePrefix drops user',
      uri: 'file://Use/rs\u0007@localhost/alice/proj/login.feature',
      expected: TARGET,
      parts: ['proj', 'login.feature'],
      forbidden: ['alice', 'bob', '@localhost'],
    },
    {
      name: 'hidden authority host after @ home root drops user',
      uri: 'file://alice@h\u0007ome/alice/proj/login.feature',
      expected: TARGET,
      parts: ['proj', 'login.feature'],
      forbidden: ['alice', 'bob', '@localhost'],
    },
    {
      name: 'hidden authority Users home root over-drops user segment',
      uri: 'file://Use\u0007rs/share/proj/login.feature',
      expected: TARGET,
      parts: ['proj', 'login.feature'],
      forbidden: ['alice', 'bob', 'share'],
    },
    {
      name: 'hidden authority gap guard alice stays de-homed',
      uri: 'file://alice\u001b[0@localhost/home/alice/proj/login.feature',
      expected: TARGET,
      parts: ['proj', 'login.feature'],
      forbidden: ['alice', 'bob', '@localhost'],
    },
    {
      name: 'hidden authority gap guard bob stays de-homed',
      uri: 'file://bob\u001b[0@localhost/home/bob/proj/login.feature',
      expected: TARGET,
      parts: ['proj', 'login.feature'],
      forbidden: ['alice', 'bob', '@localhost'],
    },
    {
      name: 'hidden authority Users home root protects against parent',
      uri: 'file://Use\u0007rs/../alice/proj/login.feature',
      expected: TARGET,
      parts: ['proj', 'login.feature'],
      forbidden: ['alice', 'bob', '@localhost'],
    },
    {
      name: 'hidden authority Users home root skips dot before user drop',
      uri: 'file://Use\u0007rs/./alice/proj/login.feature',
      expected: TARGET,
      parts: ['proj', 'login.feature'],
      forbidden: ['alice', 'bob', '@localhost'],
    },
    {
      name: 'hidden authority Users home root removes drive before user drop',
      uri: 'file://Use\u0007rs/C:/alice/proj/login.feature',
      expected: TARGET,
      parts: ['proj', 'login.feature'],
      forbidden: ['alice', 'bob', '@localhost'],
    },
    {
      name: 'hidden authority Users home root skips gap-only segment',
      uri: 'file://Use\u0007rs/\u0007/alice/proj/login.feature',
      expected: TARGET,
      parts: ['proj', 'login.feature'],
      forbidden: ['alice', 'bob', '@localhost'],
    },
    {
      name: 'hidden authority Users home root drops user-only path',
      uri: 'file://Use\u0007rs/alice',
      expected: '',
      parts: [],
      forbidden: ['alice', 'bob'],
    },
    {
      name: 'hidden authority Users home root with no path empties',
      uri: 'file://Use\u0007rs',
      expected: '',
      parts: [],
      forbidden: ['alice', 'bob'],
    },
    {
      name: 'hidden authority home root protects against parent',
      uri: 'file://h\u0007ome/../alice/proj/login.feature',
      expected: TARGET,
      parts: ['proj', 'login.feature'],
      forbidden: ['alice', 'bob', '@localhost'],
    },
    {
      name: 'hidden UNC Users home root protects against parent',
      uri: '//Use\u0007rs/../alice/proj/login.feature',
      expected: TARGET,
      parts: ['proj', 'login.feature'],
      forbidden: ['alice', 'bob', '@localhost'],
    },
    {
      name: 'hidden authority fold homePrefix protects against parent',
      uri: 'file://Use/rs\u0007@localhost/../alice/proj/login.feature',
      expected: TARGET,
      parts: ['proj', 'login.feature'],
      forbidden: ['alice', 'bob', '@localhost'],
    },
    {
      name: 'hidden authority host after @ home root protects against parent',
      uri: 'file://alice@h\u0007ome/../alice/proj/login.feature',
      expected: TARGET,
      parts: ['proj', 'login.feature'],
      forbidden: ['alice', 'bob', '@localhost'],
    },
    {
      name: 'hidden authority Users home root pops share then drops user',
      uri: 'file://Use\u0007rs/share/../alice/proj/login.feature',
      expected: TARGET,
      parts: ['proj', 'login.feature'],
      forbidden: ['alice', 'bob', '@localhost'],
    },
    {
      name: 'hidden authority home root skips dot before user drop',
      uri: 'file://h\u0007ome/./alice/proj/login.feature',
      expected: TARGET,
      parts: ['proj', 'login.feature'],
      forbidden: ['alice', 'bob', '@localhost'],
    },
    {
      name: 'hidden authority home root removes drive before user drop',
      uri: 'file://h\u0007ome/C:/alice/proj/login.feature',
      expected: TARGET,
      parts: ['proj', 'login.feature'],
      forbidden: ['alice', 'bob', '@localhost'],
    },
    {
      name: 'hidden UNC Users home root skips dot before user drop',
      uri: '//Use\u0007rs/./alice/proj/login.feature',
      expected: TARGET,
      parts: ['proj', 'login.feature'],
      forbidden: ['alice', 'bob', '@localhost'],
    },
    {
      name: 'hidden UNC Users home root removes drive before user drop',
      uri: '//Use\u0007rs/C:/alice/proj/login.feature',
      expected: TARGET,
      parts: ['proj', 'login.feature'],
      forbidden: ['alice', 'bob', '@localhost'],
    },
    {
      name: 'hidden authority fold homePrefix skips dot before user drop',
      uri: 'file://Use/rs\u0007@localhost/./alice/proj/login.feature',
      expected: TARGET,
      parts: ['proj', 'login.feature'],
      forbidden: ['alice', 'bob', '@localhost'],
    },
    {
      name: 'hidden authority fold homePrefix removes drive before user drop',
      uri: 'file://Use/rs\u0007@localhost/C:/alice/proj/login.feature',
      expected: TARGET,
      parts: ['proj', 'login.feature'],
      forbidden: ['alice', 'bob', '@localhost'],
    },
    {
      name: 'hidden authority host after @ home root skips dot before user drop',
      uri: 'file://alice@h\u0007ome/./alice/proj/login.feature',
      expected: TARGET,
      parts: ['proj', 'login.feature'],
      forbidden: ['alice', 'bob', '@localhost'],
    },
    {
      name: 'hidden authority host after @ home root removes drive before user drop',
      uri: 'file://alice@h\u0007ome/C:/alice/proj/login.feature',
      expected: TARGET,
      parts: ['proj', 'login.feature'],
      forbidden: ['alice', 'bob', '@localhost'],
    },
    {
      name: 'encoded ESC at authority at sign drops authority',
      uri: `file://${USER}%1B@localhost/x`,
      expected: 'x',
      parts: ['x'],
    },
    {
      name: 'unterminated encoded OSC in authority consumes rest',
      uri: `file://${USER}%1B%5D@localhost/x`,
      expected: '',
      parts: [],
    },
    {
      name: 'terminated OSC payload at sign drops authority',
      uri: `file://${USER}\u001b]0;@\u0007localhost/x`,
      expected: 'x',
      parts: ['x'],
    },
    {
      name: 'encoded OSC payload at sign before home',
      uri: `file://${USER}%1B]0;@%07localhost/home/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'five-pass encoded authority home resolves',
      uri: `file://%2525252568ome/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'five-pass encoded authority userinfo resolves',
      uri: `file://${USER}%2525252540localhost/home/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'fixed-point remote host decodes',
      uri: 'file://x%2525252541y/a/b',
      expected: 'xAy/a/b',
      parts: ['xAy', 'a', 'b'],
    },
    {
      name: 'fixed-point host with invalid UTF-8 stays literal',
      uri: 'file://ab%25252525FFcd/a/b',
      expected: 'ab%FFcd/a/b',
      parts: ['ab%FFcd', 'a', 'b'],
    },
    {
      name: 'fixed-point remote host prefix',
      uri: 'file://%2525252541host/a/b',
      expected: 'Ahost/a/b',
      parts: ['Ahost', 'a', 'b'],
    },
    {
      name: 'fixed-point residual localhost separator host empties',
      uri: 'file://localhost%5C%252525252F',
      expected: '',
      parts: [],
    },
    {
      name: 'fixed-point residual file segment host is removed',
      uri: 'file://localhost%5Cfile%252525253Abar/a/b',
      expected: 'a/b',
      parts: ['a', 'b'],
    },
    {
      name: 'fixed-point residual drive segment host is removed',
      uri: 'file://localhost%5CC%252525253A/Users/alice/proj/login.feature',
      expected: TARGET,
    },
    {
      name: 'fixed-point decoy home with control split',
      uri: `file:///%6%078ome/${USER}/proj/login%25252541.feature`,
      expected: 'proj/loginA.feature',
      parts: ['proj', 'loginA.feature'],
    },
    {
      name: 'fixed-point decoy file scheme with control split',
      uri: `%6%076ile:///home/${USER}/proj/login%25252541.feature`,
      expected: 'proj/loginA.feature',
      parts: ['proj', 'loginA.feature'],
    },
    {
      name: 'fixed-point decoy drive colon with control split',
      uri: `C%3%07A/Users/${USER}/proj/login%25252541.feature`,
      expected: 'proj/loginA.feature',
      parts: ['proj', 'loginA.feature'],
    },
  ];

  it.each(cases)(
    '$name and stays idempotent',
    ({ uri, expected, parts, forbidden }) => {
      expect(displayUri(uri)).toBe(expected);
      expectAbsolute(uri, expected, parts, forbidden ?? [USER]);
    },
  );
});

describe('display URI drive, backslash, dot and home rules', () => {
  const cases: PrivacyCase[] = [
    // Repeated file prefixes and prefix controls.
    {
      name: 'repeated file scheme',
      uri: `file:file:///home/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'three file schemes',
      uri: `file:file:file:/home/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'encoded second file scheme',
      uri: `file:%66ile:///home/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'uppercase repeated file schemes',
      uri: `FILE:FILE:///home/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'space after file scheme',
      uri: `file: /home/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'encoded space after file scheme',
      uri: `file:%20/home/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'tab after file scheme',
      uri: `file:\t/home/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'encoded tab after file scheme',
      uri: `file:%09/home/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'encoded space before localhost authority',
      uri: `file:%20//localhost/home/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'repeated file scheme with remote host',
      uri: `file:file://server/share/home/${USER}/proj/login.feature`,
      expected: 'share/proj/login.feature',
      parts: ['server', 'share', 'proj', 'login.feature'],
    },
    {
      name: 'leading whitespace before file URL',
      uri: ` file:///home/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'leading unicode whitespace before absolute path',
      uri: `\u00a0/home/${USER}/proj/login.feature\u3000`,
      expected: TARGET,
    },
    {
      name: 'leading BOM clipped',
      uri: `\uFEFFfile:///home/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'leading RLO bidi clipped',
      uri: `\u202efile:///home/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'leading SGR clipped',
      uri: `\u001b[31mfile:///home/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'leading OSC clipped',
      uri: `\u001b]0;title\u0007file:///home/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'control inside file scheme restores letter',
      uri: `fi\u0007le:///home/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'tab inside file scheme removed',
      uri: `fi\tle:///home/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'LF inside file scheme removed',
      uri: `fi\nle:///home/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'CR inside file scheme removed',
      uri: `fi\rle:///home/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'control inside home marker',
      uri: `/ho\u0007me/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'control inside user segment',
      uri: `/home/al\u0007ice/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'encoded control inside home marker',
      uri: `file:///ho%07me/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'encoded tab inside home marker',
      uri: `file:///ho%09me/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'encoded LF inside home marker',
      uri: `file:///ho%0Ame/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'encoded bidi inside home marker',
      uri: `file:///home%E2%80%AE/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'encoded SGR inside home marker',
      uri: `file:///ho%1B%5B31mme/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'encoded OSC inside home marker',
      uri: `file:///ho%1B%5D0%3Btitle%07me/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'encoded BOM before home marker',
      uri: `file:///%EF%BB%BFhome/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'encoded leading root separator',
      uri: `%2Fhome%2F${USER}%2Fproj%2Flogin.feature`,
      expected: TARGET,
    },
    {
      name: 'encoded leading backslash root',
      uri: `%5Chome%5C${USER}%5Cproj%5Clogin.feature`,
      expected: TARGET,
    },
    {
      name: 'encoded scheme space prefix',
      uri: `%20file:///home/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'encoded scheme letter prefix',
      uri: `%66ile:///home/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'encoded scheme colon prefix',
      uri: `file%3A///home/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'encoded control before drive absolute',
      uri: `%07C%3A/Users/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'encoded bidi before file URL',
      uri: `%E2%80%AEfile:///home/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'encoded BOM before file URL',
      uri: `%EF%BB%BFfile:/home/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'long encoded space prefix',
      uri: `${'%20'.repeat(300)}file:///home/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'literal UNC with userinfo and localhost',
      uri: `//${USER}@localhost/home/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'literal UNC with localhost',
      uri: `//localhost/home/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'literal UNC with userinfo and remote host',
      uri: `//${USER}@server/share/home/${USER}/proj/login.feature`,
      expected: 'share/proj/login.feature',
      parts: ['server', 'share', 'proj', 'login.feature'],
    },
    {
      name: 'literal backslash UNC with userinfo',
      uri: `\\\\${USER}@localhost\\home\\${USER}\\proj\\login.feature`,
      expected: TARGET,
    },
    {
      name: 'encoded leading authority backslashes',
      uri: `file:%5C%5C${USER}%40localhost/home/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'encoded leading authority slashes',
      uri: `file:%2F%2F${USER}%40localhost/home/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'mixed encoded leading authority separators',
      uri: `file:%5C%2F${USER}%40localhost/home/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'encoded space before encoded authority',
      uri: `file:%20%2F%2F${USER}%40localhost/home/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'encoded scheme and encoded authority separators',
      uri: `%66ile:%5C%5C${USER}%40localhost/home/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'encoded remote authority with encoded separators',
      uri: `file:%5C%5Cserver%5Cshare%5CUsers%5C${USER}%5Cproj%5Clogin.feature`,
      expected: 'share/proj/login.feature',
      parts: ['server', 'share', 'proj', 'login.feature'],
    },
    // Drive and encoded drive forms.
    {
      name: 'encoded drive colon',
      uri: `C%3A/Users/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'encoded drive letter',
      uri: `%43:/Users/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'file scheme with encoded drive colon',
      uri: `file:C%3A/Users/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'file scheme with encoded drive letter',
      uri: `file:%43:/Users/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'encoded drive colon and backslashes',
      uri: `file:C%3A%5CUsers%5C${USER}%5Cproj%5Clogin.feature`,
      expected: TARGET,
    },
    {
      name: 'encoded drive colon and encoded separators',
      uri: `C%3A%2FUsers/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'drive segment before Users',
      uri: `D:/data/Users/${USER}/proj/login.feature`,
      expected: 'data/proj/login.feature',
    },
    {
      name: 'encoded drive segment before Users',
      uri: `D%3A/data/Users/${USER}/proj/login.feature`,
      expected: 'data/proj/login.feature',
    },
    {
      name: 'drive removed before mount and letter',
      uri: `file:///C:/mnt/c/Users/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'drive removed before mount path',
      uri: `/C:/mnt/c/Users/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'UNC mount path',
      uri: `//mnt/c/Users/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'file mount path',
      uri: `file:/mnt/c/Users/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'mount path',
      uri: `/mnt/c/Users/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    // Dots, trailing Windows dot/space and adjacent homes.
    {
      name: 'dot before home pair',
      uri: `file:///home/./${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'encoded dot before home pair',
      uri: `file:///home/%2e/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'double-encoded dot before home pair',
      uri: `file:///home/%252e/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'parent after co-located user',
      uri: `file:///home/${USER}/%2e%2e/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'double-encoded parent after user',
      uri: `file:///home/${USER}/%252e%252e/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'parents cannot cancel home root',
      uri: `file:///home/${USER}/../../${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'encoded parents cannot cancel home root',
      uri: `file:///home/${USER}%2F..%2F..%2F${USER}%2Fproj%2Flogin.feature`,
      expected: TARGET,
    },
    {
      name: 'health check parent chain',
      uri: `file:///home/alice/smith/../proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'dot before home root keeps earlier segment',
      uri: `file:///a/b/../home/${USER}/proj/login.feature`,
      expected: 'a/proj/login.feature',
    },
    {
      name: 'resolved home root only is empty',
      uri: `file:///home/${USER}/../..`,
      expected: '',
    },
    {
      name: 'dot with trailing space',
      uri: `file:///home/. /${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'encoded dot with trailing space',
      uri: `file:///home/.%20/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'parent with trailing space',
      uri: `file:///home/.. /${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'encoded parent with trailing space',
      uri: `file:///home/..%20/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'all-dot segment with trailing space',
      uri: `file:///home/... /${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'all-dot segment encoded trailing dot',
      uri: `file:///home/..%2E/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'Users trailing dot',
      uri: `file:///C:/Users./${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'Users trailing space',
      uri: `file:///C:/Users /${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'Users encoded trailing space',
      uri: `file:///C:/Users%20/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'Users encoded trailing dot',
      uri: `file:///C:/Users%2E/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'home trailing dot',
      uri: `file:///home./${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'home trailing space',
      uri: `file:///home /${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'Documents trailing dot',
      uri: `file:///C:/Documents and Settings./${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'adjacent home/home pair',
      uri: `file:///home/home/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'adjacent three homes',
      uri: `file:///home/home/home/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'adjacent Users/home pair',
      uri: `file:///C:/Users/home/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'adjacent home/Users pair',
      uri: `file:///home/Users/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'adjacent home pair only',
      uri: `file:///home/home/${USER}`,
      expected: '',
    },
    {
      name: 'adjacent home pair encoded separators',
      uri: `file:///home%2Fhome%2F${USER}/proj/login.feature`,
      expected: TARGET,
    },
    // WSL and encoded colon/backslash edge classes.
    {
      name: 'encoded drive colon control prefix',
      uri: `%07C%3A%2FUsers%2F${USER}%2Fproj%2Flogin.feature`,
      expected: TARGET,
    },
    {
      name: 'encoded drive backslash prefix',
      uri: `%20C%3A%5CUsers%5C${USER}%5Cproj%5Clogin.feature`,
      expected: TARGET,
    },
    {
      name: 'control inside drive colon',
      uri: `file:///C%3A%07/Users/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'control inside drive token',
      uri: `C\u202E:/Users/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'OSC inside drive token',
      uri: `C\u001b]0;title\u0007:/Users/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'encoded control before drive token',
      uri: `file:///%07C%3A/Users/${USER}/proj/login.feature`,
      expected: TARGET,
    },
  ];

  it.each(cases)('$name and stays idempotent', ({ uri, expected, parts }) => {
    expect(displayUri(uri)).toBe(expected);
    expectAbsolute(
      uri,
      expected,
      parts ?? (expected ? expected.split('/') : []),
    );
  });
});

describe('display URI escape-split privacy corpus', () => {
  const cases: PrivacyCase[] = [
    // Split home markers across escape/control spans.
    {
      name: 'BEL inside home marker',
      uri: `file:///home\u0007/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'CSI final swallowed home letter',
      uri: `file:///ho\u001b[0me/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'chained CSI gaps in home marker',
      uri: `file:///h\u001b[0o\u001b[0m\u001b[0e/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'OSC hidden slash after home marker',
      uri: `file:///home\u001b]x/y\u0007${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'duplicate home final letter',
      uri: `file:///h\u001b[0home/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'duplicate encoded home rest',
      uri: `file:///h\u001b[0h%6fme/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'duplicate scheme final letters',
      uri: `f\u001b[0fi\u001b[0fle:///home/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'control split inside home marker joining letters',
      uri: `file:///h\u0007o\u001b/\u0007me/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'escaped split home marker',
      uri: `file:///%68o%1B%2F%07me/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'OSC hidden slash inside user and home',
      uri: `file:///h\u001b]0;foo/bar\u0007o\u001b/\u0007me/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'encoded OSC hidden slash inside home',
      uri: `file:///%1B%5D0%3Bfoo%2Fbar%07home/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'encoded OSC hidden backslash inside home',
      uri: `file:///ho%1B%5D0%3Bfoo%5Cbar%07me/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'encoded CSI slash inside home',
      uri: `file:///ho%1B%5B3%2Fmme/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    // Escape-split user fragments and merged segments.
    {
      name: 'escape split user fragment',
      uri: `file:///home/a${GAP}lice/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'encoded escape split user fragment',
      uri: `file:///home/a${ENC_GAP}lice/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'escape split home-only user',
      uri: `file:///home/a${GAP}lice`,
      expected: '',
    },
    {
      name: 'escape split multi-fragment user',
      uri: `file:///home/abc\u001b/\u0007de\u001b/\u0007fgh/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'escape split dot user fragment',
      uri: `file:///home/a${ENC_GAP}lice.smith/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'escape split home-only dot user',
      uri: `file:///home/b${ENC_GAP}ob.txt`,
      expected: '',
    },
    {
      name: 'CSI user fragment',
      uri: `file:///home/a\u001b[0m${GAP}lice/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'OSC user fragment',
      uri: `file:///home/a\u001b]0;foo/bar\u0007lice/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'Users escape split user',
      uri: `file:///Users/a${GAP}lice/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'drive Users escape split user',
      uri: `C:/Users/a${GAP}lice/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'UNC escape split user',
      uri: `//server/Users/a${GAP}lice/proj/login.feature`,
      expected: 'server/proj/login.feature',
    },
    {
      name: 'UNC escape split user home only',
      uri: `//server/Users/a${GAP}lice`,
      expected: 'server',
    },
    // Malformed CSI abort and C1 strings.
    {
      name: 'malformed CSI abort no slice leak',
      uri: `file:///home/a\u001b[%1b%30m/\u0007lice/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'malformed CSI before ST does not leak qw',
      uri: 'file:///home/qw%1B%5B%1B%5Cz/proj/login.feature',
      expected: TARGET,
    },
    {
      name: 'malformed CSI before ST home only',
      uri: 'file:///home/qw%1B%5B%1B%5Cz',
      expected: '',
    },
    {
      name: 'encoded C1 CSI before ST does not leak qw',
      uri: 'file:///home/qw%C2%9B%1B%5Cz/proj/login.feature',
      expected: TARGET,
    },
    {
      name: 'unterminated 7-bit OSC consumes rest',
      uri: `file:///home/${USER}%1B%5D/proj/login.feature`,
      expected: '',
    },
    {
      name: 'unterminated 7-bit OSC UNC keeps server',
      uri: `//server/Users/${USER}%1B%5D/proj/login.feature`,
      expected: 'server',
    },
    {
      name: 'unterminated 7-bit DCS consumes rest',
      uri: `file:///home/${USER}%1B%50/proj/login.feature`,
      expected: '',
    },
    {
      name: 'unterminated C1 OSC consumes rest',
      uri: `file:///home/${USER}%C2%9Dfoo/proj/login.feature`,
      expected: '',
    },
    {
      name: 'unterminated C1 DCS consumes rest',
      uri: `file:///home/${USER}%C2%90foo/proj/login.feature`,
      expected: '',
    },
    {
      name: 'unterminated C1 OSC UNC keeps server',
      uri: `//server/Users/${USER}%C2%9Dfoo/proj/login.feature`,
      expected: 'server',
    },
    {
      name: 'unterminated C1 DCS UNC keeps server',
      uri: `//server/Users/${USER}%C2%90foo/proj/login.feature`,
      expected: 'server',
    },
    {
      name: 'terminated 7-bit OSC with slash payload',
      uri: `file:///home/${USER}/proj/%1B%5D0%3Bfoo%2Fbar%07login.feature`,
      expected: TARGET,
    },
    // Gap-transparent percent/control splits used by the old leak corpus.
    {
      name: 'control joins single-byte escapes encoded',
      uri: `file:///home/${USER}/proj/%25%07%34%31login.feature`,
      expected: 'proj/Alogin.feature',
      parts: ['proj', 'Alogin.feature'],
    },
    {
      name: 'control joins single-byte escapes literal',
      uri: `file:///home/${USER}/proj/%25\u0007%34%31login.feature`,
      expected: 'proj/Alogin.feature',
      parts: ['proj', 'Alogin.feature'],
    },
    {
      name: 'relative single-byte escapes across gap',
      uri: 'proj/%25%07%34%31',
      expected: 'proj/A',
      relative: true,
    },
    {
      name: 'removed OSC payload joins escapes safely',
      uri: `file:///home/bob/proj/%25%1B]0;/home/${USER}%07%34%31login.feature`,
      expected: 'proj/Alogin.feature',
      parts: ['proj', 'Alogin.feature'],
      forbidden: ['bob', USER],
    },
    {
      name: 'control-joined UTF-8 bytes',
      uri: `file:///home/${USER}/proj/%C3\u0007%A9login.feature`,
      expected: 'proj/élogin.feature',
      parts: ['proj', 'élogin.feature'],
    },
    {
      name: 'SGR-joined UTF-8 bytes',
      uri: `file:///home/${USER}/proj/%C3%1B%5B31m%A9login.feature`,
      expected: 'proj/élogin.feature',
      parts: ['proj', 'élogin.feature'],
    },
    // Literal and encoded escape split matrices from the old rounds.
    {
      name: 'literal escape split home marker',
      uri: `file:///%6\u001b[0m8ome/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'C1 CSI split home marker',
      uri: `file:///%6\u009b0m8ome/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'encoded C1 CSI split home marker',
      uri: `file:///%6%C2%9B0m8ome/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'encoded C1 OSC split home marker',
      uri: `file:///%6%C2%9D0%3Bx%078ome/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'encoded ESC CSI split home marker',
      uri: `file:///%6%1B%5B0a8ome/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'C1 CSI between pending hex and Users',
      uri: `file:///%5\u009b0m5sers/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'C1 CSI between pending hex and Documents',
      uri: `file:///%4\u009b0m4ocuments and Settings/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'C1 CSI between pending hex and authority at sign',
      uri: `file://${USER}%4\u009b0m0@localhost/home/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'embedded encoded backslash ST split login',
      uri: `file:///home/${USER}/proj/%5C%1B%5Clogin.feature`,
      expected: TARGET,
    },
    {
      name: 'double-encoded backslash after removed ST',
      uri: `file:///Users/${USER}/proj%1B%5C%255C/login.feature`,
      expected: TARGET,
    },
    {
      name: 'literal backslash and encoded OSC payload slash',
      uri: `file:///C:/Users/${USER}/proj/\\%1B%5D0%3Bx%2Fy%07login.feature`,
      expected: TARGET,
    },
    {
      name: 'leading slash span and encoded ST in localhost',
      uri: `${GAP}//localh%1B%5Cost/home/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'encoded NUL edge span excluded',
      uri: `file:///home/${USER}/proj/%00login.feature`,
      expected: TARGET,
    },
    {
      name: 'encoded NUL before separator excluded',
      uri: `file:///home/${USER}/proj%00/login.feature`,
      expected: TARGET,
    },
    {
      name: 'relative interior encoded NUL excluded',
      uri: 'foo%00bar',
      expected: 'foobar',
      relative: true,
    },
    {
      name: 'adjacent encoded ESC before drive final',
      uri: `a%25%31%42@\u001b[0C%3A/Users/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'mixed encoded ESC before drive final',
      uri: `a%25%31B@\u001b[0C%3A/Users/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'literal escape between Documents and and',
      uri: `file:///Documents\u001b[0m \u001b[0mand Settings/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'literal BEL between Documents and and',
      uri: `file:///Documents\u0007 \u0007and Settings/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'encoded BEL between Documents and and',
      uri: `file:///Documents%07 %07and Settings/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'decoded backslash from percent escape',
      uri: '5%%005C',
      expected: '5/',
      relative: true,
    },
    {
      name: 'decoded backslash after percent prefix',
      uri: '0%255%00C',
      expected: '0/',
      relative: true,
    },
    // Remaining R12-R14 unique leak classes.
    {
      name: 'authority at sign after literal OSC gap',
      uri: `file://${USER}\u001b]0;@\u0007@localhost/x`,
      expected: 'x',
      parts: ['x'],
    },
    {
      name: 'authority at sign after encoded OSC gap',
      uri: `file://${USER}%1B%5D0%3B@%07@localhost/x`,
      expected: 'x',
      parts: ['x'],
    },
    {
      name: 'authority at sign after mixed ESC and OSC gap',
      uri: `file://${USER}%1B\u001b]0;@\u0007@localhost/x`,
      expected: 'x',
      parts: ['x'],
    },
    {
      name: 'authority at sign after literal OSC before home',
      uri: `file://${USER}\u001b]0;@\u0007@localhost/home/${USER}/proj/%6Cogin.feature`,
      expected: TARGET,
    },
    {
      name: 'authority at sign after encoded OSC before home',
      uri: `file://${USER}%1B%5D0%3B@%07@localhost/home/${USER}/proj/%6Cogin.feature`,
      expected: TARGET,
    },
    {
      name: 'authority home prefix with control gap before path',
      uri: `file://h\u0007ome/proj/login.feature`,
      expected: 'login.feature',
      parts: ['login.feature'],
    },
    {
      name: 'multiple literal @ gaps authority',
      uri: `file://${USER}\u001b]0;@\u0007x\u001b]0;@\u0007x\u001b]0;@\u0007localhost/home/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'encoded @ gaps authority',
      uri: `file://${USER}%1B%5D0%3B@%07x%1B%5D0%3B@%07x%1B%5D0%3B@%07localhost/home/${USER}/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'adjacent encoded OSC continuation before home',
      uri: `file:///\u001b%25%35%44home/${USER}/proj/login.feature`,
      expected: '',
    },
    {
      name: 'nested encoded OSC continuation before home',
      uri: `file:///\u001b%255Dhome/${USER}/proj/login.feature`,
      expected: '',
    },
  ];

  it.each(cases)(
    '$name and stays idempotent',
    ({ uri, expected, parts, forbidden, relative }) => {
      if (relative) {
        expectRelativeCanonical(uri, expected);
        return;
      }
      expectAbsolute(uri, expected, parts, forbidden ?? [USER]);
      expect(displayUri(uri)).not.toContain('lice');
      expect(displayUri(uri)).not.toContain('%1B');
      expect(displayUri(uri)).not.toContain('%07');
      expect(displayUri(uri)).not.toContain('%00');
    },
  );
});

describe('display URI build, declaration and characterization pins', () => {
  it('keeps the single source module and build-parity pins', () => {
    const parity = JSON.parse(
      readFileSync(
        new URL('../fixtures/build/parity.json', import.meta.url),
        'utf8',
      ),
    ) as {
      declarationCount: number;
      declarationManifest: { sha256: string };
      declarationHashes: Record<string, string>;
      publicDeclarationHashes: Record<string, string>;
      distEntries: string[];
      tarballEntries: string[];
      bundles: Record<string, { ceilingBytes: number }>;
      report: { sha256: string };
    };

    expect(parity.declarationCount).toBe(82);
    expect(Object.keys(parity.declarationHashes)).toHaveLength(82);
    expect(parity.distEntries).toHaveLength(89);
    expect(parity.tarballEntries).toHaveLength(105);
    expect(parity.declarationManifest.sha256).toMatch(/^06d946ce/);
    expect(parity.declarationHashes['dist/display-path.d.ts']).toMatch(
      /^24047463/,
    );
    expect(parity.publicDeclarationHashes['dist/index.d.ts']).toBe(
      '1a222efaa19b32559f98f3431dd4faccaaca251e91d3578c057034e7066c6d0d',
    );
    expect(parity.report.sha256).toMatch(/^b4418979/);
    expect(parity.bundles['dist/cli.js']?.ceilingBytes).toBe(503_574);
    expect(parity.bundles['dist/index.js']?.ceilingBytes).toBe(429_720);
    expect(
      parity.bundles['dist/compat/cucumber-html-reporter.js']?.ceilingBytes,
    ).toBe(19_136);
    expect(
      parity.bundles['dist/compat/cucumber-html-reporter.cjs']?.ceilingBytes,
    ).toBe(306);
  });
});

describe('display URI deterministic seeded fuzz corpus', () => {
  const pieces = [
    'home',
    USER,
    'bob',
    'proj',
    'login.feature',
    'Users',
    'Documents and Settings',
    'C:',
    '/',
    '\\',
    '%2F',
    '%5C',
    '%40',
    '%25',
    '%2525',
    '%2525252F',
    '%25252568',
    '%00',
    '%07',
    '%09',
    '%0A',
    '%0D',
    '%20',
    '%2E',
    'file:',
    '@localhost',
    'localhost',
    'server',
    'http://host/path',
    '%C3%A9',
    '%C3%28',
    '%C3%07%A9',
    '%C3%\u0007A9',
    '%C3\u0007%A9',
    '%C3%07%28',
    '%4\u00071',
    '%\u000741',
    '%FF',
    '%E0%80%80',
    '\u001b[0m',
    '\u001b]0;x\u0007',
    '\u001b/\u0007',
    '\u009b0m',
    '\u009d0;x\u0007',
    '\u0007',
    '\u202e',
    '\uD800',
    '\uFDD0',
    '*',
    '.',
    '..',
    '@',
  ];

  it('keeps 2000 generated URIs safe, single-line and idempotent', () => {
    let seed = 0x5eed1234;
    for (let i = 0; i < 2000; i += 1) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      let uri = ['', '', 'file:', '//', 'file://'][seed % 5]!;
      const count = 1 + (seed % 7);
      for (let j = 0; j < count; j += 1) {
        seed = (seed * 1103515245 + 12345) & 0x7fffffff;
        uri += pieces[seed % pieces.length]!;
      }
      const display = displayUri(uri);
      expect(display, uri).not.toContain('\uffff');
      expect(display, uri).not.toMatch(
        // oxlint-disable-next-line no-control-regex -- asserting controls are absent
        /[\u0000-\u001f\u007f-\u009f\u2028\u2029]/,
      );
      expect(display, uri).not.toMatch(/[\uD800-\uDFFF]/);
      expect(displayUri(display), uri).toBe(display);
      expect(displayUri(displayUri(display)), uri).toBe(display);
      const analysis = analyzePath(uri);
      if (!analysis.absolute) expect(analysis.parts, uri).toEqual([]);
      if (!analysis.absolute) {
        expect(analyzePath(display).absolute, uri).toBe(false);
        expect(analyzePath(display).parts, uri).toEqual([]);
      }
    }
  });

  it('never leaks the structured home/authority seed corpus', () => {
    const seeds = [
      `file:///home/${USER}/proj/login.feature`,
      `file:///home/home/${USER}/proj/login.feature`,
      `file://${USER}@localhost/home/${USER}/proj/login.feature`,
      `file://alice%2Fbob%40localhost/login.feature`,
      `file://alice%2Fbob%40localhost/home/alice/proj/login.feature`,
      `file://alice%5Cbob%5C%40localhost`,
      `file://alice%5C%40localhost%5Chome%5Calice%5Cproj%5Clogin.feature`,
      `file:///Users/${USER}/proj/login.feature`,
      `//server/Users/${USER}/proj/login.feature`,
      `C:/Users/${USER}/proj/login.feature`,
      `file:///home/${USER}%1B%2F%07proj/login.feature`,
      `file:///home/${USER}%C2%9Dfoo/proj/login.feature`,
      `file:///home/${USER}%1B%5D/proj/login.feature`,
      `file:///home/a${GAP}lice/proj/login.feature`,
      `file:///home/a\u001b[%1b%30m/\u0007lice/proj/login.feature`,
      `file://Use\u0007rs/alice/proj/login.feature`,
      `file://Use/rs\u0007@localhost/alice/proj/login.feature`,
      `file://Use\u0007rs/../alice/proj/login.feature`,
      `file://Use/rs\u0007@localhost/../alice/proj/login.feature`,
      `file://Use\u0007rs@localhost/alice/proj/login.feature`,
      `file://h\u0007ome@localhost/alice/proj/login.feature`,
      `//Use\u0007rs@localhost/alice/proj/login.feature`,
      `file://alice@h\u0007ome@localhost/alice/proj/login.feature`,
      `file://Use\u0007rs@localhost/alice`,
      `file://Use\u0007rs@localhost/../alice/proj/login.feature`,
    ];
    for (const uri of seeds) {
      const display = displayUri(uri);
      expect(display, uri).not.toContain('alice');
      expect(display, uri).not.toContain('bob');
      expect(display, uri).not.toContain('@localhost');
      expect(display, uri).not.toContain('lice');
      expect(displayUri(display), uri).toBe(display);
    }
  });
});
