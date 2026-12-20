import { describe, expect, it } from 'vitest';
import { displayUri } from '../src/summary.js';

const USER = 'alice';

interface DisplayCase {
  name: string;
  uri: string;
  expected: string;
}

const EDGE_CASES: DisplayCase[] = [
  // Double-encoded home names and separators.
  {
    name: 'double-encoded home segment',
    uri: `file:///%2568ome/${USER}/proj/login.feature`,
    expected: 'proj/login.feature',
  },
  {
    name: 'double-encoded Users segment',
    uri: `file:///C:/%2555sers/${USER}/proj/login.feature`,
    expected: 'proj/login.feature',
  },
  {
    name: 'four-pass encoded home segment',
    uri: `file:///%25252568ome/${USER}/proj/login.feature`,
    expected: 'proj/login.feature',
  },
  {
    name: 'double-encoded POSIX separators',
    uri: `file:///home/${USER}%252Fproj%252Flogin.feature`,
    expected: 'proj/login.feature',
  },
  {
    name: 'double-encoded Windows separators',
    uri: `file:///C:%255CUsers%255C${USER}%255Cproj/login.feature`,
    expected: 'proj/login.feature',
  },
  {
    name: 'double-encoded leading separator',
    uri: `file:%252Fhome%252F${USER}%252Fproj%252Flogin.feature`,
    expected: 'proj/login.feature',
  },
  {
    name: 'double-encoded UNC separators',
    uri: `//server%255Cshare%255CUsers%255C${USER}%255Cproj%255Clogin.feature`,
    expected: 'share/proj/login.feature',
  },
  {
    name: 'double-encoded user name after home',
    uri: `file:///home/%2561lice/proj/login.feature`,
    expected: 'proj/login.feature',
  },
  {
    name: 'four-pass encoded separator',
    uri: `file:///home/${USER}/proj%2525252Flogin.feature`,
    expected: 'proj/login.feature',
  },
  {
    name: 'five-pass encoded separator stays bounded',
    uri: `file:///home/${USER}/proj%252525252Flogin.feature`,
    expected: 'proj%252525252Flogin.feature',
  },
  {
    name: 'surviving raw encoding stays unchanged',
    uri: `file:///home/${USER}/proj/login%2520x.feature`,
    expected: 'proj/login%2520x.feature',
  },

  // Adjacent home segments.
  {
    name: 'adjacent home/home pair',
    uri: `file:///home/home/${USER}/proj/login.feature`,
    expected: 'proj/login.feature',
  },
  {
    name: 'adjacent three home segments',
    uri: `file:///home/home/home/${USER}/proj/login.feature`,
    expected: 'proj/login.feature',
  },
  {
    name: 'adjacent Users/home pair',
    uri: `file:///C:/Users/home/${USER}/proj/login.feature`,
    expected: 'proj/login.feature',
  },
  {
    name: 'adjacent home/Users pair',
    uri: `file:///home/Users/${USER}/proj/login.feature`,
    expected: 'proj/login.feature',
  },
  {
    name: 'adjacent home pair only',
    uri: `file:///home/home/${USER}`,
    expected: '',
  },
  {
    name: 'adjacent home pair with encoded separators',
    uri: `file:///home%2Fhome%2F${USER}/proj/login.feature`,
    expected: 'proj/login.feature',
  },

  // Windows trailing dot/space home segments.
  {
    name: 'Users with trailing dot',
    uri: `file:///C:/Users./${USER}/proj/login.feature`,
    expected: 'proj/login.feature',
  },
  {
    name: 'Users with trailing space',
    uri: `file:///C:/Users /${USER}/proj/login.feature`,
    expected: 'proj/login.feature',
  },
  {
    name: 'Users with encoded trailing space',
    uri: `file:///C:/Users%20/${USER}/proj/login.feature`,
    expected: 'proj/login.feature',
  },
  {
    name: 'Users with encoded trailing dot',
    uri: `file:///C:/Users%2E/${USER}/proj/login.feature`,
    expected: 'proj/login.feature',
  },
  {
    name: 'home with trailing dot',
    uri: `file:///home./${USER}/proj/login.feature`,
    expected: 'proj/login.feature',
  },
  {
    name: 'home with trailing space',
    uri: `file:///home /${USER}/proj/login.feature`,
    expected: 'proj/login.feature',
  },
  {
    name: 'Documents and Settings with trailing dot',
    uri: `file:///C:/Documents and Settings./${USER}/proj/login.feature`,
    expected: 'proj/login.feature',
  },
  {
    name: 'Windows trailing dot home only',
    uri: `file:///C:/Users./${USER}`,
    expected: '',
  },

  // Encoded authorities, userinfo and remote hosts.
  {
    name: 'percent-encoded localhost authority',
    uri: `file://%6cocalhost/home/${USER}/proj/login.feature`,
    expected: 'proj/login.feature',
  },
  {
    name: 'double-encoded localhost authority',
    uri: `file://%256cocalhost/home/${USER}/proj/login.feature`,
    expected: 'proj/login.feature',
  },
  {
    name: 'encoded userinfo with localhost',
    uri: `file://${USER}%40localhost/home/${USER}/proj/login.feature`,
    expected: 'proj/login.feature',
  },
  {
    name: 'empty userinfo with encoded localhost',
    uri: `file://%40%6cocalhost/home/${USER}/proj/login.feature`,
    expected: 'proj/login.feature',
  },
  {
    name: 'encoded userinfo with remote host',
    uri: `file://${USER}%40server/home/${USER}/proj/login.feature`,
    expected: 'server/proj/login.feature',
  },
  {
    name: 'plain userinfo with localhost',
    uri: `file://${USER}@localhost/home/${USER}/proj/login.feature`,
    expected: 'proj/login.feature',
  },
  {
    name: 'encoded localhost home only',
    uri: `file://%6cocalhost/home/${USER}`,
    expected: '',
  },

  // Dot and parent segments before the home rule.
  {
    name: 'dot segment before home pair',
    uri: `file:///home/./${USER}/proj/login.feature`,
    expected: 'proj/login.feature',
  },
  {
    name: 'encoded dot segment before home pair',
    uri: `file:///home/%2e/${USER}/proj/login.feature`,
    expected: 'proj/login.feature',
  },
  {
    name: 'double-encoded dot segment before home pair',
    uri: `file:///home/%252e/${USER}/proj/login.feature`,
    expected: 'proj/login.feature',
  },
  {
    name: 'parent segment after home user',
    uri: `file:///home/${USER}/%2e%2e/${USER}/proj/login.feature`,
    expected: 'proj/login.feature',
  },
  {
    name: 'double-encoded parent segment after home user',
    uri: `file:///home/${USER}/%252e%252e/${USER}/proj/login.feature`,
    expected: 'proj/login.feature',
  },
  {
    name: 'parent segments cancelling the home root',
    uri: `file:///home/${USER}/../../${USER}/proj/login.feature`,
    expected: 'proj/login.feature',
  },
  {
    name: 'encoded separators with parent cancellation',
    uri: `file:///home/${USER}%2F..%2F..%2F${USER}%2Fproj%2Flogin.feature`,
    expected: 'proj/login.feature',
  },
  {
    name: 'dot segments before the home root',
    uri: `file:///a/b/../home/${USER}/proj/login.feature`,
    expected: 'a/proj/login.feature',
  },

  // Malformed escapes and surviving raw encoding.
  {
    name: 'invalid percent escape stays literal',
    uri: `file:///home/${USER}/proj/%ZZlogin.feature`,
    expected: 'proj/%ZZlogin.feature',
  },
  {
    name: 'truncated percent escape stays literal',
    uri: `file:///home/${USER}/proj/login%2`,
    expected: 'proj/login%2',
  },
  {
    name: 'trailing percent stays literal',
    uri: `file:///home/${USER}/proj/login%`,
    expected: 'proj/login%',
  },
  {
    name: 'invalid UTF-8 percent sequence stays literal',
    uri: `file:///home/${USER}/proj/%C3%28.feature`,
    expected: 'proj/%C3%28.feature',
  },
  {
    name: 'percent-encoded surviving segment keeps raw encoding',
    uri: `file:///home/${USER}/proj/%68ello.feature`,
    expected: 'proj/%68ello.feature',
  },

  // Home-only paths produce an empty display URI.
  {
    name: 'home-only file URL',
    uri: `file:///home/${USER}`,
    expected: '',
  },
  {
    name: 'WSL home-only path',
    uri: `/mnt/c/Users/${USER}`,
    expected: '',
  },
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
    uri: `file:///home/${USER}/proj/login.feature`,
    expected: 'proj/login.feature',
  },
  {
    name: 'localhost file URL',
    uri: `file://localhost/home/${USER}/proj/login.feature`,
    expected: 'proj/login.feature',
  },
  {
    name: 'remote file URL',
    uri: `file://server/share/home/${USER}/proj/login.feature`,
    expected: 'share/proj/login.feature',
  },
  {
    name: 'UNC path',
    uri: `//server/share/Users/${USER}/proj/login.feature`,
    expected: 'share/proj/login.feature',
  },
  {
    name: 'absolute path below another directory',
    uri: `/srv/home/${USER}/proj/login.feature`,
    expected: 'srv/proj/login.feature',
  },
  {
    name: 'drive segment before Users',
    uri: `D:/data/Users/${USER}/proj/login.feature`,
    expected: 'data/proj/login.feature',
  },
  {
    name: 'deeper absolute path keeps the last three segments',
    uri: `/home/${USER}/work/team/proj/login.feature`,
    expected: 'team/proj/login.feature',
  },
  {
    name: 'filename with dots inside a segment',
    uri: `file:///home/${USER}/proj/a..b.feature`,
    expected: 'proj/a..b.feature',
  },
  {
    name: 'Documents and Settings home segment',
    uri: `file:///C:/Documents and Settings/${USER}/proj/login.feature`,
    expected: 'proj/login.feature',
  },
  {
    name: 'features marker above the home segment',
    uri: `/srv/features/home/${USER}/proj/login.feature`,
    expected: 'features/proj/login.feature',
  },
  {
    name: 'encoded space in a surviving segment',
    uri: `file:///home/${USER}/proj/login%20x.feature`,
    expected: 'proj/login%20x.feature',
  },
  {
    name: 'WSL mount path',
    uri: `/mnt/c/Users/${USER}/proj/login.feature`,
    expected: 'proj/login.feature',
  },
];

describe('hardened display URI analysis', () => {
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
    'keeps ordinary $name byte-identical and idempotent',
    ({ uri, expected }) => {
      const display = displayUri(uri);

      expect(display).toBe(expected);
      expect(display).not.toContain(USER);
      expect(displayUri(display)).toBe(display);
    },
  );

  it.each([
    'features/login.feature',
    './features/login.feature',
    `home/${USER}/proj/login.feature`,
    'src/features/login.feature',
    '',
  ])('keeps relative path %j unchanged', (uri) => {
    expect(displayUri(uri)).toBe(uri);
    expect(displayUri(displayUri(uri))).toBe(uri);
  });

  it.each([
    {
      name: 'SGR escape and bidi control',
      uri: `features/\u001b[31m\u202e\u0007login.feature`,
      expected: 'features/login.feature',
    },
    {
      name: 'OSC escape',
      uri: `features/\u001b]0;title\u0007login.feature`,
      expected: 'features/login.feature',
    },
    {
      name: 'absolute path with controls',
      uri: `file:///home/${USER}/proj/\u001b[31m\u202e\u0007login.feature`,
      expected: 'proj/login.feature',
    },
  ])('strips $name from the display URI', ({ uri, expected }) => {
    const display = displayUri(uri);

    expect(display).toBe(expected);
    expect(display).not.toContain('\u001b');
    expect(display).not.toContain('\u0007');
    expect(display).not.toContain('\u202e');
    expect(displayUri(display)).toBe(display);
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
});

describe('bounded display URI decoding', () => {
  it('caps iterative decoding at four passes and keeps invalid escapes literal', () => {
    expect(displayUri(`file:///%25252568ome/${USER}/proj/login.feature`)).toBe(
      'proj/login.feature',
    );
    expect(displayUri(`file:///home/${USER}/proj%2525252Flogin.feature`)).toBe(
      'proj/login.feature',
    );
    expect(
      displayUri(`file:///home/${USER}/proj%252525252Flogin.feature`),
    ).toBe('proj%252525252Flogin.feature');

    for (const malformed of [
      `file:///home/${USER}/proj/%ZZlogin.feature`,
      `file:///home/${USER}/proj/login%2`,
      `file:///home/${USER}/proj/login%`,
      `file:///home/${USER}/proj/%C3%28.feature`,
    ]) {
      expect(() => displayUri(malformed), malformed).not.toThrow();
      const display = displayUri(malformed);
      expect(display, malformed).not.toContain(USER);
      expect(displayUri(display), malformed).toBe(display);
    }
  });

  it('decodes many malformed percent segments linearly within the time ceiling', () => {
    // About 1 MB and 4 MB of malformed segments. The old decodeURIComponent
    // exception path took about 0.8 s per MB; the manual decoder is linear
    // with a small constant.
    const oneMb = `file:///home/${USER}/proj/${'%ZZ/'.repeat(250_000)}login.feature`;
    const fourMb = `file:///home/${USER}/proj/${'%ZZ/'.repeat(1_000_000)}login.feature`;
    const startedSmall = performance.now();
    const small = displayUri(oneMb);
    const smallMs = performance.now() - startedSmall;
    const startedLarge = performance.now();
    const large = displayUri(fourMb);
    const largeMs = performance.now() - startedLarge;

    expect(small).toBe('%ZZ/%ZZ/login.feature');
    expect(large).toBe('%ZZ/%ZZ/login.feature');
    expect(large).not.toContain(USER);
    expect(displayUri(large)).toBe(large);
    expect(largeMs).toBeLessThan(1000);
    expect(largeMs).toBeLessThanOrEqual(smallMs * 6 + 100);
  }, 15_000);

  it('stays bounded on one long malformed percent segment', () => {
    const longSegment = `file:///home/${USER}/proj/${'%'.repeat(250_000)}login.feature`;
    const started = performance.now();
    const display = displayUri(longSegment);
    const elapsed = performance.now() - started;

    expect(display.startsWith('proj/')).toBe(true);
    expect(display.endsWith('login.feature')).toBe(true);
    expect(display).not.toContain(USER);
    expect(displayUri(display)).toBe(display);
    expect(elapsed).toBeLessThan(500);
  }, 5_000);
});
