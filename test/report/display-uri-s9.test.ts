import { describe, expect, it } from 'vitest';
import { analyzePath } from '../../src/display-path.js';
import { displayUri } from '../../src/summary.js';

const USER = 'alice';
const HOME_PROJ = `file:///home/${USER}/proj`;
const TARGET = 'proj/login.feature';

/** Wrap `%HH` (two hex digits) in `wraps` nested `%25` layers. */
function nested(hex: string, wraps: number): string {
  return `%${'25'.repeat(wraps)}${hex.slice(1)}`;
}

interface DisplayCase {
  name: string;
  uri: string;
  expected: string;
}

const PERCENT_CASES: DisplayCase[] = [
  // Valid one, two, three and four byte UTF-8 sequences.
  {
    name: 'ASCII escape',
    uri: 'features/%41.feature',
    expected: 'features/A.feature',
  },
  {
    name: 'encoded ASCII letter',
    uri: 'features/%68ello.feature',
    expected: 'features/hello.feature',
  },
  {
    name: 'encoded space',
    uri: 'features/login%20x.feature',
    expected: 'features/login x.feature',
  },
  {
    name: 'two-byte UTF-8',
    uri: 'features/caf%C3%A9.feature',
    expected: 'features/café.feature',
  },
  {
    name: 'three-byte UTF-8',
    uri: 'features/%E2%9C%93.feature',
    expected: 'features/✓.feature',
  },
  {
    name: 'four-byte UTF-8',
    uri: 'features/%F0%9F%98%80.feature',
    expected: 'features/😀.feature',
  },
  {
    name: 'double-encoded UTF-8',
    uri: 'features/caf%25C3%25A9.feature',
    expected: 'features/café.feature',
  },
  {
    name: 'lowercase and uppercase hex',
    uri: 'features/%6a%4F.feature',
    expected: 'features/jO.feature',
  },
  {
    name: 'plus stays literal',
    uri: 'features/a+b.feature',
    expected: 'features/a+b.feature',
  },
  {
    name: 'no Unicode normalization',
    uri: 'features/cafe%CC%81.feature',
    expected: 'features/cafe\u0301.feature',
  },

  // Invalid, overlong, truncated, surrogate and out-of-range bytes stay literal.
  {
    name: 'invalid hex escapes stay literal',
    uri: `${HOME_PROJ}/%ZZlogin.feature`,
    expected: 'proj/%ZZlogin.feature',
  },
  {
    name: 'truncated escape stays literal',
    uri: `${HOME_PROJ}/login%2`,
    expected: 'proj/login%2',
  },
  {
    name: 'trailing percent stays literal',
    uri: `${HOME_PROJ}/login%`,
    expected: 'proj/login%',
  },
  {
    name: 'bare percent stays literal',
    uri: 'features/%/login.feature',
    expected: 'features/%/login.feature',
  },
  {
    name: 'invalid two-byte sequence stays literal',
    uri: `${HOME_PROJ}/%C3%28.feature`,
    expected: 'proj/%C3(.feature',
  },
  {
    name: 'invalid leading byte stays literal',
    uri: `${HOME_PROJ}/%FFlogin.feature`,
    expected: 'proj/%FFlogin.feature',
  },
  {
    name: 'overlong UTF-8 stays literal',
    uri: `${HOME_PROJ}/%E0%80%80login.feature`,
    expected: 'proj/%E0%80%80login.feature',
  },
  {
    name: 'truncated multi-byte stays literal',
    uri: `${HOME_PROJ}/%E2%82.feature`,
    expected: 'proj/%E2%82.feature',
  },
  {
    name: 'surrogate UTF-8 stays literal',
    uri: `${HOME_PROJ}/%ED%A0%80.feature`,
    expected: 'proj/%ED%A0%80.feature',
  },
  {
    name: 'above U+10FFFF stays literal',
    uri: `${HOME_PROJ}/%F4%90%80%80.feature`,
    expected: 'proj/%F4%90%80%80.feature',
  },
  {
    name: 'overlong two-byte stays literal',
    uri: `${HOME_PROJ}/%C0%AF.feature`,
    expected: 'proj/%C0%AF.feature',
  },
  {
    name: 'lone continuation stays literal',
    uri: `${HOME_PROJ}/%80.feature`,
    expected: 'proj/%80.feature',
  },
  {
    name: 'later valid escapes still decode',
    uri: `${HOME_PROJ}/%FF%41%C3%A9.feature`,
    expected: 'proj/%FFAé.feature',
  },

  // All-layer fixed point: no pass cap.
  {
    name: 'five-pass encoded home marker',
    uri: `file:///%2525252568ome/${USER}/${TARGET}`,
    expected: TARGET,
  },
  {
    name: '8-layer encoded home marker',
    uri: `file:///${nested('%68', 7)}ome/${USER}/${TARGET}`,
    expected: TARGET,
  },
  {
    name: '16-layer encoded home marker',
    uri: `file:///${nested('%68', 15)}ome/${USER}/${TARGET}`,
    expected: TARGET,
  },
  {
    name: 'nested encoded separator',
    uri: `${HOME_PROJ}/%2525252Flogin.feature`,
    expected: TARGET,
  },
  {
    name: 'nested encoded percent reaches literal remainder',
    uri: 'features/%252541.feature',
    expected: 'features/A.feature',
  },

  // Gap absorption inside and across percent escapes.
  {
    name: 'gap between percent and hex digit',
    uri: 'features/%4\u00071.feature',
    expected: 'features/A.feature',
  },
  {
    name: 'gap between hex digits',
    uri: 'features/%\u000741.feature',
    expected: 'features/A.feature',
  },
  { name: 'gap between percent bytes', uri: '%C3%\u0007A9', expected: 'é' },
  { name: 'gap between percent and byte', uri: '%C3\u0007%A9', expected: 'é' },
  { name: 'control decoded between bytes', uri: '%C3%07%A9', expected: 'é' },
  {
    name: 'control decoded before invalid continuation',
    uri: '%C3%07%28',
    expected: '%C3(',
  },
  {
    name: 'gap before literal invalid byte',
    uri: '%FF\u0007%2F',
    expected: '%FF/',
  },
  {
    name: 'absolute gap-transparent percent',
    uri: `file:///home/${USER}/proj/%C3%\u0007A9/login.feature`,
    expected: 'proj/é/login.feature',
  },
  {
    name: 'absolute control-gap percent',
    uri: `file:///home/${USER}/proj/%C3%07%A9/login.feature`,
    expected: 'proj/é/login.feature',
  },
  {
    name: 'absolute invalid control-gap percent',
    uri: `file:///home/${USER}/proj/%C3%07%28.feature`,
    expected: 'proj/%C3(.feature',
  },
  {
    name: 'encoded NUL removed',
    uri: 'features/a%00b.feature',
    expected: 'features/ab.feature',
  },
  {
    name: 'encoded tab removed',
    uri: 'features/a%09b.feature',
    expected: 'features/ab.feature',
  },
];

const EDGE_CASES: DisplayCase[] = [
  // Double-encoded home names and separators.
  {
    name: 'double-encoded home segment',
    uri: `file:///%2568ome/${USER}/${TARGET}`,
    expected: TARGET,
  },
  {
    name: 'double-encoded Users segment',
    uri: `file:///C:/%2555sers/${USER}/${TARGET}`,
    expected: TARGET,
  },
  {
    name: 'four-pass encoded home segment',
    uri: `file:///%25252568ome/${USER}/${TARGET}`,
    expected: TARGET,
  },
  {
    name: 'double-encoded POSIX separators',
    uri: `file:///home/${USER}%252Fproj%252Flogin.feature`,
    expected: TARGET,
  },
  {
    name: 'double-encoded Windows separators',
    uri: `file:///C:%255CUsers%255C${USER}%255Cproj/login.feature`,
    expected: TARGET,
  },
  {
    name: 'double-encoded leading separator',
    uri: `file:%252Fhome%252F${USER}%252Fproj%252Flogin.feature`,
    expected: TARGET,
  },
  {
    name: 'double-encoded UNC separators',
    uri: `//server%255Cshare%255CUsers%255C${USER}%255Cproj%255Clogin.feature`,
    expected: 'share/proj/login.feature',
  },
  {
    name: 'double-encoded user name after home',
    uri: 'file:///home/%2561lice/proj/login.feature',
    expected: TARGET,
  },
  {
    name: 'four-pass encoded separator',
    uri: `file:///home/${USER}/proj%2525252Flogin.feature`,
    expected: TARGET,
  },
  {
    name: 'five-pass encoded separator resolves',
    uri: `file:///home/${USER}/proj%252525252Flogin.feature`,
    expected: TARGET,
  },
  {
    name: 'double-encoded surviving escape decodes',
    uri: `${HOME_PROJ}/login%2520x.feature`,
    expected: 'proj/login x.feature',
  },

  // Adjacent home segments.
  {
    name: 'adjacent home/home pair',
    uri: `file:///home/home/${USER}/${TARGET}`,
    expected: TARGET,
  },
  {
    name: 'adjacent three home segments',
    uri: `file:///home/home/home/${USER}/${TARGET}`,
    expected: TARGET,
  },
  {
    name: 'adjacent Users/home pair',
    uri: `file:///C:/Users/home/${USER}/${TARGET}`,
    expected: TARGET,
  },
  {
    name: 'adjacent home/Users pair',
    uri: `file:///home/Users/${USER}/${TARGET}`,
    expected: TARGET,
  },
  {
    name: 'adjacent home pair only',
    uri: `file:///home/home/${USER}`,
    expected: '',
  },
  {
    name: 'adjacent home pair with encoded separators',
    uri: `file:///home%2Fhome%2F${USER}/proj/login.feature`,
    expected: TARGET,
  },

  // Windows trailing dot/space home segments.
  {
    name: 'Users with trailing dot',
    uri: `file:///C:/Users./${USER}/${TARGET}`,
    expected: TARGET,
  },
  {
    name: 'Users with trailing space',
    uri: `file:///C:/Users /${USER}/${TARGET}`,
    expected: TARGET,
  },
  {
    name: 'Users with encoded trailing space',
    uri: `file:///C:/Users%20/${USER}/${TARGET}`,
    expected: TARGET,
  },
  {
    name: 'Users with encoded trailing dot',
    uri: `file:///C:/Users%2E/${USER}/${TARGET}`,
    expected: TARGET,
  },
  {
    name: 'home with trailing dot',
    uri: `file:///home./${USER}/${TARGET}`,
    expected: TARGET,
  },
  {
    name: 'home with trailing space',
    uri: `file:///home /${USER}/${TARGET}`,
    expected: TARGET,
  },
  {
    name: 'Documents and Settings with trailing dot',
    uri: `file:///C:/Documents and Settings./${USER}/${TARGET}`,
    expected: TARGET,
  },
  {
    name: 'Windows trailing dot home only',
    uri: `file:///C:/Users./${USER}`,
    expected: '',
  },

  // Encoded authorities, userinfo and remote hosts.
  {
    name: 'percent-encoded localhost authority',
    uri: `file://%6cocalhost/home/${USER}/${TARGET}`,
    expected: TARGET,
  },
  {
    name: 'double-encoded localhost authority',
    uri: `file://%256cocalhost/home/${USER}/${TARGET}`,
    expected: TARGET,
  },
  {
    name: 'encoded userinfo with localhost',
    uri: `file://${USER}%40localhost/home/${USER}/${TARGET}`,
    expected: TARGET,
  },
  {
    name: 'empty userinfo with encoded localhost',
    uri: `file://%40%6cocalhost/home/${USER}/${TARGET}`,
    expected: TARGET,
  },
  {
    name: 'encoded userinfo with remote host',
    uri: `file://${USER}%40server/home/${USER}/${TARGET}`,
    expected: 'server/proj/login.feature',
  },
  {
    name: 'plain userinfo with localhost',
    uri: `file://${USER}@localhost/home/${USER}/${TARGET}`,
    expected: TARGET,
  },
  {
    name: 'encoded localhost home only',
    uri: `file://%6cocalhost/home/${USER}`,
    expected: '',
  },

  // Dot and parent segments before the home rule.
  {
    name: 'dot segment before home pair',
    uri: `file:///home/./${USER}/${TARGET}`,
    expected: TARGET,
  },
  {
    name: 'encoded dot segment before home pair',
    uri: `file:///home/%2e/${USER}/${TARGET}`,
    expected: TARGET,
  },
  {
    name: 'double-encoded dot segment before home pair',
    uri: `file:///home/%252e/${USER}/${TARGET}`,
    expected: TARGET,
  },
  {
    name: 'parent segment after home user',
    uri: `file:///home/${USER}/%2e%2e/${USER}/${TARGET}`,
    expected: TARGET,
  },
  {
    name: 'double-encoded parent segment after home user',
    uri: `file:///home/${USER}/%252e%252e/${USER}/${TARGET}`,
    expected: TARGET,
  },
  {
    name: 'parent segments cancelling the home root',
    uri: `file:///home/${USER}/../../${USER}/${TARGET}`,
    expected: TARGET,
  },
  {
    name: 'encoded separators with parent cancellation',
    uri: `file:///home/${USER}%2F..%2F..%2F${USER}%2Fproj%2Flogin.feature`,
    expected: TARGET,
  },
  {
    name: 'dot segments before the home root',
    uri: `file:///a/b/../home/${USER}/${TARGET}`,
    expected: 'a/proj/login.feature',
  },

  // Home-only paths produce an empty display URI.
  { name: 'home-only file URL', uri: `file:///home/${USER}`, expected: '' },
  { name: 'WSL home-only path', uri: `/mnt/c/Users/${USER}`, expected: '' },
  {
    name: 'double-encoded home-only path',
    uri: `file:///%2568ome/${USER}`,
    expected: '',
  },
];

const ORDINARY_CASES: DisplayCase[] = [
  {
    name: 'plain relative feature path',
    uri: 'features/login.feature',
    expected: 'features/login.feature',
  },
  {
    name: 'POSIX file URL with features marker',
    uri: `file:///home/${USER}/proj/features/login.feature`,
    expected: 'features/login.feature',
  },
  {
    name: 'POSIX file URL without features marker',
    uri: `${HOME_PROJ}/login.feature`,
    expected: TARGET,
  },
  {
    name: 'localhost file URL',
    uri: `file://localhost/home/${USER}/${TARGET}`,
    expected: TARGET,
  },
  {
    name: 'remote file URL',
    uri: `file://server/share/home/${USER}/${TARGET}`,
    expected: 'share/proj/login.feature',
  },
  {
    name: 'UNC path',
    uri: `//server/share/Users/${USER}/${TARGET}`,
    expected: 'share/proj/login.feature',
  },
  {
    name: 'absolute path below another directory',
    uri: `/srv/home/${USER}/${TARGET}`,
    expected: 'srv/proj/login.feature',
  },
  {
    name: 'drive segment before Users',
    uri: `D:/data/Users/${USER}/${TARGET}`,
    expected: 'data/proj/login.feature',
  },
  {
    name: 'deeper absolute path keeps the last three segments',
    uri: `/home/${USER}/work/team/${TARGET}`,
    expected: 'team/proj/login.feature',
  },
  {
    name: 'filename with dots inside a segment',
    uri: `file:///home/${USER}/proj/a..b.feature`,
    expected: 'proj/a..b.feature',
  },
  {
    name: 'Documents and Settings home segment',
    uri: `file:///C:/Documents and Settings/${USER}/${TARGET}`,
    expected: TARGET,
  },
  {
    name: 'features marker above the home segment',
    uri: `/srv/features/home/${USER}/${TARGET}`,
    expected: 'features/proj/login.feature',
  },
  {
    name: 'encoded space in a surviving segment',
    uri: `${HOME_PROJ}/login%20x.feature`,
    expected: 'proj/login x.feature',
  },
  {
    name: 'encoded UTF-8 in a surviving segment',
    uri: `${HOME_PROJ}/caf%C3%A9.feature`,
    expected: 'proj/café.feature',
  },
  {
    name: 'WSL mount path',
    uri: `/mnt/c/Users/${USER}/${TARGET}`,
    expected: TARGET,
  },
  {
    name: 'file scheme form home only',
    uri: `file:home/${USER}`,
    expected: '',
  },
  {
    name: 'file scheme form with path',
    uri: `file:home/${USER}/${TARGET}`,
    expected: TARGET,
  },
];

const RELATIVE_FAST_PATH = [
  'features/login.feature',
  './features/login.feature',
  `home/${USER}/proj/login.feature`,
  'src/features/login.feature',
  'features/%FF.feature',
  'http://host/path',
  'mailto:user@example.com',
  '',
] as const;

const RELATIVE_CANONICAL: DisplayCase[] = [
  {
    name: 'valid UTF-8 escape',
    uri: 'features/caf%C3%A9.feature',
    expected: 'features/café.feature',
  },
  {
    name: 'encoded space',
    uri: 'features/login%20x.feature',
    expected: 'features/login x.feature',
  },
  {
    name: 'backslashes normalized',
    uri: 'features\\login.feature',
    expected: 'features/login.feature',
  },
  {
    name: 'dot backslash prefix normalized',
    uri: '.\\features\\login.feature',
    expected: './features/login.feature',
  },
  {
    name: 'encoded NUL removed',
    uri: 'features/a%00b.feature',
    expected: 'features/ab.feature',
  },
  {
    name: 'gap inside percent escape',
    uri: 'features/%4\u00071.feature',
    expected: 'features/A.feature',
  },
  {
    name: 'gap after percent',
    uri: 'features/%\u000741.feature',
    expected: 'features/A.feature',
  },
  {
    name: 'home segment with gap is not redacted',
    uri: 'home/alice/\u0007proj/login.feature',
    expected: 'home/alice/proj/login.feature',
  },
  {
    name: 'home/dot segments with gap are not redacted',
    uri: 'home/\u0007alice/./proj/../login.feature',
    expected: 'home/alice/./proj/../login.feature',
  },
  {
    name: 'drive-relative segment with gap is not redacted',
    uri: 'C:Users/\u0007alice/proj/login.feature',
    expected: 'C:Users/alice/proj/login.feature',
  },
  {
    name: 'file-looking relative segment with gap is not redacted',
    uri: 'features/file:\u0007home/alice/proj/login.feature',
    expected: 'features/file:home/alice/proj/login.feature',
  },
  {
    name: 'GAP never supplies a drive colon',
    uri: 'a\u0007/b',
    expected: 'a/b',
  },
  {
    name: 'GAP never supplies a drive colon before Users',
    uri: 'a\u0007/Users/alice/proj/login.feature',
    expected: 'a/Users/alice/proj/login.feature',
  },
  {
    name: 'controls removed not space-collapsed',
    uri: 'features/a\tb\nc.feature',
    expected: 'features/abc.feature',
  },
  {
    name: 'lone surrogate removed',
    uri: 'features/a\uD800b.feature',
    expected: 'features/ab.feature',
  },
  {
    name: 'edge whitespace trimmed',
    uri: ' \u3000features/login.feature\u202f ',
    expected: 'features/login.feature',
  },
];

describe('canonical display-URI analysis', () => {
  it.each(PERCENT_CASES)('$name and stays idempotent', ({ uri, expected }) => {
    const display = displayUri(uri);

    expect(display).toBe(expected);
    expect(display.length).toBeLessThanOrEqual(uri.length);
    expect(displayUri(display)).toBe(display);
    expect(display).not.toContain('\uffff');
  });

  it.each(EDGE_CASES)(
    'de-homes $name and stays idempotent',
    ({ uri, expected }) => {
      const display = displayUri(uri);

      expect(display).toBe(expected);
      expect(display).not.toContain(USER);
      expect(displayUri(display)).toBe(display);
    },
  );

  it.each(ORDINARY_CASES)(
    'keeps ordinary $name and stays idempotent',
    ({ uri, expected }) => {
      const display = displayUri(uri);

      expect(display).toBe(expected);
      expect(display).not.toContain(USER);
      expect(displayUri(display)).toBe(display);
    },
  );
});

describe('display-URI relative contract', () => {
  it.each(RELATIVE_FAST_PATH)(
    'returns %j byte-identically with the exact relative analyzePath shape',
    (uri) => {
      expect(displayUri(uri)).toBe(uri);
      expect(analyzePath(uri)).toEqual({
        absolute: false,
        path: uri,
        parts: [],
      });
      expect(displayUri(displayUri(uri))).toBe(uri);
    },
  );

  it.each(RELATIVE_CANONICAL)(
    'emits canonical relative text for $name without redaction',
    ({ uri, expected }) => {
      expect(displayUri(uri)).toBe(expected);
      expect(analyzePath(uri)).toEqual({
        absolute: false,
        path: expected,
        parts: [],
      });
      expect(displayUri(expected)).toBe(expected);
    },
  );

  it('keeps scheme-like relative text out of the absolute leading-marker guard', () => {
    expect(displayUri('http://host/path')).toBe('http://host/path');
    expect(displayUri('https://host/path')).toBe('https://host/path');
    expect(analyzePath('http://host/path')).toEqual({
      absolute: false,
      path: 'http://host/path',
      parts: [],
    });
  });
});

describe('display-URI terminal stripping', () => {
  it.each([
    {
      name: 'SGR escape and bidi control',
      uri: `features/\u001b[31m\u202e\u0007login.feature`,
      expected: 'features/login.feature',
    },
    {
      name: 'OSC escape terminated by BEL',
      uri: 'features/\u001b]0;title\u0007login.feature',
      expected: 'features/login.feature',
    },
    {
      name: 'OSC escape terminated by ST',
      uri: 'features/\u001b]0;title\u009clogin.feature',
      expected: 'features/login.feature',
    },
    {
      name: 'OSC escape terminated by ESC backslash',
      uri: 'features/\u001b]0;title\u001b\\login.feature',
      expected: 'features/login.feature',
    },
    {
      name: 'absolute path with controls',
      uri: `file:///home/${USER}/proj/\u001b[31m\u202e\u0007login.feature`,
      expected: TARGET,
    },
  ])('strips $name from the display URI', ({ uri, expected }) => {
    const display = displayUri(uri);

    expect(display).toBe(expected);
    expect(display).not.toContain('\u001b');
    expect(display).not.toContain('\u0007');
    expect(display).not.toContain('\u202e');
    expect(displayUri(display)).toBe(display);
  });
});

describe('display-URI analyzePath shapes', () => {
  it.each([
    {
      name: 'POSIX home path',
      uri: `file:///home/${USER}/proj/login.feature`,
      expected: {
        absolute: true,
        path: `///home/${USER}/proj/login.feature`,
        parts: ['proj', 'login.feature'],
      },
    },
    {
      name: 'localhost file URL',
      uri: `file://localhost/home/${USER}/proj/login.feature`,
      expected: {
        absolute: true,
        path: `//localhost/home/${USER}/proj/login.feature`,
        parts: ['proj', 'login.feature'],
      },
    },
    {
      name: 'remote file URL',
      uri: `file://server/share/home/${USER}/proj/login.feature`,
      expected: {
        absolute: true,
        path: `//server/share/home/${USER}/proj/login.feature`,
        parts: ['server', 'share', 'proj', 'login.feature'],
      },
    },
    {
      name: 'UNC path',
      uri: `//server/share/Users/${USER}/proj/login.feature`,
      expected: {
        absolute: true,
        path: `//server/share/Users/${USER}/proj/login.feature`,
        parts: ['server', 'share', 'proj', 'login.feature'],
      },
    },
    {
      name: 'drive path',
      uri: `D:/data/Users/${USER}/proj/login.feature`,
      expected: {
        absolute: true,
        path: `D:/data/Users/${USER}/proj/login.feature`,
        parts: ['data', 'proj', 'login.feature'],
      },
    },
    {
      name: 'file scheme form',
      uri: `file:home/${USER}/proj/login.feature`,
      expected: {
        absolute: true,
        path: `home/${USER}/proj/login.feature`,
        parts: ['proj', 'login.feature'],
      },
    },
    {
      name: 'authority fold split pre-@ userinfo',
      uri: 'file://alice%2Fbob%40localhost/login.feature',
      expected: {
        absolute: true,
        path: '//alice/bob@localhost/login.feature',
        parts: ['login.feature'],
      },
    },
    {
      name: 'emptied home-only path',
      uri: `file:///home/home/${USER}`,
      expected: {
        absolute: true,
        path: `///home/home/${USER}`,
        parts: [],
      },
    },
  ])('returns the exact analysis shape for $name', ({ uri, expected }) => {
    expect(analyzePath(uri)).toEqual(expected);
  });

  it('keeps calls independent with no shared state', () => {
    const uris = [
      `file:///home/${USER}/proj/caf%C3%A9.feature`,
      'http://host/path',
      'file://alice%2Fbob%40localhost/home/alice/proj/login.feature',
      'features/login%20x.feature',
      'file:///home/alice',
    ];
    const isolated = uris.map((uri) => ({
      display: displayUri(uri),
      analysis: analyzePath(uri),
    }));
    for (let round = 0; round < 3; round += 1) {
      for (const [index, uri] of uris.entries()) {
        expect(displayUri(uri)).toBe(isolated[index]!.display);
        expect(analyzePath(uri)).toEqual(isolated[index]!.analysis);
      }
    }
  });

  it('returns an empty display result for home-only paths instead of raw text', () => {
    for (const uri of [
      `file:///home/${USER}`,
      `/home/${USER}`,
      `/mnt/c/Users/${USER}`,
      `file:///C:/Users/${USER}`,
      `file:///home/home/${USER}`,
      `file:///%2568ome/${USER}`,
    ]) {
      expect(displayUri(uri), uri).toBe('');
      expect(displayUri(displayUri(uri)), uri).toBe('');
    }
  });

  it('strips lone surrogates, noncharacters and control categories from relative text', () => {
    expect(displayUri('features/a\uD800b\uDC00c.feature')).toBe(
      'features/abc.feature',
    );
    expect(displayUri('features/a\uFDD0b\uFFFEc\uFFFFd.feature')).toBe(
      'features/abcd.feature',
    );
    expect(displayUri('features/a\u0000b\u007fc\u0085d.feature')).toBe(
      'features/abcd.feature',
    );
    expect(displayUri('features/a\u00ADb\uFEFFc.feature')).toBe(
      'features/abc.feature',
    );
    expect(displayUri('features/a\u2028b\u2029c.feature')).toBe(
      'features/abc.feature',
    );
    expect(
      displayUri('features/a\u061Cb\u200Ec\u200Fd\u202Ae\u2066f.feature'),
    ).toBe('features/abcdef.feature');
    expect(displayUri('features/a\u{1D173}b\u{E0001}c.feature')).toBe(
      'features/abc.feature',
    );
    expect(displayUri('features/a\u000Bb.feature')).toBe('features/ab.feature');
    expect(displayUri('features/a\u200Bb.feature')).toBe('features/ab.feature');
  });
});
