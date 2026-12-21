import { afterEach, describe, expect, it } from 'vitest';
import { compareBaseline, readBaseline } from '../src/baseline.js';
import { analyzePath } from '../src/display-path.js';
import { parseLegacyJson } from '../src/input/legacy.js';
import { displayUri } from '../src/summary.js';
import { cleanupTempDirs, makeTempDir, writeText } from './baseline-helpers.js';

const USER = 'alice';
const LOCALHOST_BACKSLASH_URI = `file://localhost%5Chome%5C${USER}%5Cproj%5Clogin.feature`;
const SERVER_DOUBLE_BACKSLASH_URI = `file://server%255Cshare%255CUsers%255C${USER}%255Cproj%255Clogin.feature`;
const INVALID_LEADING_SLASH_URI = `file:///%FF%2Fhome%2F${USER}%2Fproj%2Flogin.feature`;
const INVALID_TWO_BYTE_SLASH_URI = `file:///%C3%28%2Fhome%2F${USER}%2Fproj%2Flogin.feature`;
const ENCODED_DRIVE_URI = `C%3A/Users/${USER}/proj/login.feature`;
const DOT_SPACE_URI = `file:///home/.%20/${USER}/proj/login.feature`;
const PARENT_SPACE_URI = `file:///home/.. /${USER}/proj/login.feature`;
const LEADING_SPACE_URI = ` file:///home/${USER}/proj/login.feature`;
const CONTROL_SCHEME_URI = `fi\u0007le:///home/${USER}/proj/login.feature`;
const DRIVE_WINDOW_URI = 'file:///x/C:/y/z';
const FILE_SEGMENT_URI = `file:///home/${USER}/file:/proj/login.feature`;
const CONTROL_SEGMENT_URI = `file:///home/${USER}/\u0007/proj/login.feature`;

afterEach(cleanupTempDirs);

describe('display URI encoded authority backslashes', () => {
  it.each([
    {
      name: 'single-encoded localhost authority',
      uri: LOCALHOST_BACKSLASH_URI,
      expected: 'proj/login.feature',
    },
    {
      name: 'double-encoded localhost authority',
      uri: `file://localhost%255Chome%255C${USER}%255Cproj%255Clogin.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'single-encoded server authority',
      uri: `file://server%5Cshare%5CUsers%5C${USER}%5Cproj%5Clogin.feature`,
      expected: 'share/proj/login.feature',
    },
    {
      name: 'double-encoded server authority',
      uri: SERVER_DOUBLE_BACKSLASH_URI,
      expected: 'share/proj/login.feature',
    },
    {
      name: 'encoded userinfo and localhost authority',
      uri: `file://${USER}%40localhost%5Chome%5C${USER}%5Cproj%5Clogin.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'encoded backslash in encoded userinfo',
      uri: `file://${USER}%5C%40localhost%5Chome%5C${USER}%5Cproj%5Clogin.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'encoded userinfo and server authority',
      uri: `file://${USER}%40server%5Cshare%5CUsers%5C${USER}%5Cproj%5Clogin.feature`,
      expected: 'share/proj/login.feature',
    },
    {
      name: 'encoded localhost authority with literal tail',
      uri: `file://localhost%5Chome%5C${USER}%5Cproj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'encoded server authority with literal tail',
      uri: `file://server%5Cshare%5CUsers%5C${USER}%5Cproj/login.feature`,
      expected: 'share/proj/login.feature',
    },
  ])('de-homes $name and stays idempotent', ({ uri, expected }) => {
    const display = displayUri(uri);

    expect(display).toBe(expected);
    expect(display).not.toContain(USER);
    expect(displayUri(display)).toBe(display);
  });

  it('normalises legacy adapter URIs through the same authority analysis', () => {
    const uris = [
      LOCALHOST_BACKSLASH_URI,
      SERVER_DOUBLE_BACKSLASH_URI,
      ENCODED_DRIVE_URI,
      LEADING_SPACE_URI,
      `/ho\u0007me/${USER}/proj/login.feature`,
    ];
    for (const uri of uris) {
      const envelopes = parseLegacyJson(
        JSON.stringify([
          {
            uri,
            name: 'Feature',
            keyword: 'Feature',
            elements: [
              {
                keyword: 'Scenario',
                type: 'scenario',
                name: 's',
                line: 3,
                steps: [
                  {
                    keyword: 'Given ',
                    name: 'a step',
                    result: { status: 'passed', duration: 1 },
                  },
                ],
              },
            ],
          },
        ]),
        'fixture.json',
      );
      const normalized =
        envelopes.find((envelope) => envelope.pickle)?.pickle?.uri ?? '';
      expect(normalized, uri).toBe('login.feature');
      expect(normalized, uri).not.toContain(USER);
    }
    const fallback = parseLegacyJson(
      JSON.stringify([
        {
          uri: `file:///home/home/${USER}`,
          name: 'Feature',
          keyword: 'Feature',
          elements: [],
        },
      ]),
      'fixture.json',
    );
    expect(
      fallback.find((envelope) => envelope.gherkinDocument)?.gherkinDocument
        ?.uri,
    ).toBe('features/legacy-0.feature');
  });
});

describe('display URI invalid UTF-8 resume behavior', () => {
  it.each([
    {
      name: 'invalid leading byte before encoded slash',
      uri: INVALID_LEADING_SLASH_URI,
      expected: '%FF/proj/login.feature',
    },
    {
      name: 'invalid two-byte sequence before encoded slash',
      uri: INVALID_TWO_BYTE_SLASH_URI,
      expected: '%C3%28/proj/login.feature',
    },
    {
      name: 'invalid leading byte before encoded backslash',
      uri: `file:///%FF%5CUsers%5C${USER}%5Cproj%5Clogin.feature`,
      expected: '%FF/proj/login.feature',
    },
    {
      name: 'continuation byte before encoded slash',
      uri: `file:///%80%2Fhome%2F${USER}%2Fproj%2Flogin.feature`,
      expected: '%80/proj/login.feature',
    },
    {
      name: 'truncated multibyte lead before encoded slash',
      uri: `file:///%C3%2Fhome%2F${USER}%2Fproj%2Flogin.feature`,
      expected: '%C3/proj/login.feature',
    },
    {
      name: 'incomplete multibyte sequence before encoded slash',
      uri: `file:///%E2%82%2Fhome%2F${USER}%2Fproj%2Flogin.feature`,
      expected: '%E2%82/proj/login.feature',
    },
    {
      name: 'invalid userinfo byte before encoded at sign',
      uri: `file://${USER}%FF%40localhost/home/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'invalid userinfo byte and backslash before encoded at sign',
      uri: `file://${USER}%FF%5C%40localhost/home/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'invalid authority byte before encoded backslashes',
      uri: `file://${USER}%FF%40localhost%5Chome%5C${USER}%5Cproj%5Clogin.feature`,
      expected: 'proj/login.feature',
    },
  ])('resumes decoding after $name', ({ uri, expected }) => {
    const display = displayUri(uri);

    expect(display).toBe(expected);
    expect(display).not.toContain(USER);
    expect(displayUri(display)).toBe(display);
  });
});

describe('display URI prefix, control and encoded drive analysis', () => {
  it.each([
    {
      name: 'leading space before file URL',
      uri: LEADING_SPACE_URI,
      expected: 'proj/login.feature',
    },
    {
      name: 'leading space before absolute path',
      uri: ` /home/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'leading BOM',
      uri: `\uFEFFfile:///home/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'leading RLO bidi control',
      uri: `\u202efile:///home/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'leading ANSI SGR escape',
      uri: `\u001b[31mfile:///home/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'leading OSC escape',
      uri: `\u001b]0;title\u0007file:///home/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'control inside the file scheme',
      uri: CONTROL_SCHEME_URI,
      expected: 'proj/login.feature',
    },
    {
      name: 'control inside the home segment',
      uri: `/ho\u0007me/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'control inside the user segment',
      uri: `/home/al\u0007ice/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'encoded drive colon with literal separator',
      uri: ENCODED_DRIVE_URI,
      expected: 'proj/login.feature',
    },
    {
      name: 'encoded drive letter with literal separator',
      uri: `%43:/Users/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'file scheme with encoded drive colon',
      uri: `file:C%3A/Users/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'file scheme with encoded drive letter',
      uri: `file:%43:/Users/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'encoded drive colon and encoded backslashes',
      uri: `file:C%3A%5CUsers%5C${USER}%5Cproj%5Clogin.feature`,
      expected: 'proj/login.feature',
    },
  ])('de-homes $name and stays idempotent', ({ uri, expected }) => {
    const display = displayUri(uri);

    expect(display).toBe(expected);
    expect(display).not.toContain(USER);
    expect(displayUri(display)).toBe(display);
  });

  it('reports absolute analysis for prefixed and encoded-drive paths', () => {
    for (const uri of [
      LEADING_SPACE_URI,
      ENCODED_DRIVE_URI,
      `file:%43:/Users/${USER}/proj/login.feature`,
      LOCALHOST_BACKSLASH_URI,
    ]) {
      const analysis = analyzePath(uri);
      expect(analysis.absolute, uri).toBe(true);
      expect(analysis.parts.join('/'), uri).not.toContain(USER);
    }
  });
});

describe('display URI trailing dot/space dot segments', () => {
  it.each([
    {
      name: 'dot with trailing space',
      uri: `file:///home/. /${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'encoded dot with trailing space',
      uri: DOT_SPACE_URI,
      expected: 'proj/login.feature',
    },
    {
      name: 'parent with trailing space',
      uri: PARENT_SPACE_URI,
      expected: 'proj/login.feature',
    },
    {
      name: 'encoded parent with trailing space',
      uri: `file:///home/..%20/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'encoded dot below Users',
      uri: `file:///C:/Users/.%20/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'all-dot segment with trailing space',
      uri: `file:///home/... /${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'all-dot segment with encoded trailing dot',
      uri: `file:///home/..%2E/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'home-only trailing-space dot path',
      uri: `file:///C:/Users/.%20/${USER}`,
      expected: '',
    },
  ])('resolves $name safely and stays idempotent', ({ uri, expected }) => {
    const display = displayUri(uri);

    expect(display).toBe(expected);
    expect(display).not.toContain(USER);
    expect(displayUri(display)).toBe(display);
  });
});

describe('display URI emission idempotence', () => {
  it.each([
    {
      name: 'drive token in the last-three window',
      uri: DRIVE_WINDOW_URI,
      expected: 'x/y/z',
    },
    {
      name: 'encoded drive token in the last-three window',
      uri: 'file:///x/C%3A/y/z',
      expected: 'x/y/z',
    },
    {
      name: 'file-scheme segment after a home user',
      uri: FILE_SEGMENT_URI,
      expected: 'proj/login.feature',
    },
    {
      name: 'drive token after earlier segments',
      uri: 'file:///a/b/C:/proj/login.feature',
      expected: 'b/proj/login.feature',
    },
    {
      name: 'control-only segment between directories',
      uri: CONTROL_SEGMENT_URI,
      expected: 'proj/login.feature',
    },
    {
      name: 'space-only segment between directories',
      uri: `file:///home/${USER}/ /proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'encoded space-only segment between directories',
      uri: `file:///home/${USER}/%20/proj/login.feature`,
      expected: 'proj/login.feature',
    },
  ])('keeps $name stable on re-analysis', ({ uri, expected }) => {
    const first = displayUri(uri);

    expect(first).toBe(expected);
    expect(displayUri(first)).toBe(first);
    expect(first).not.toMatch(/^[a-z]:\//i);
    expect(first).not.toMatch(/^file:/i);
    expect(first).not.toMatch(/^\//);
  });

  it('keeps the five-pass encoded home-name residual explicitly bounded', () => {
    const display = displayUri(
      `file:///%2525252568ome/${USER}/proj/login.feature`,
    );

    expect(display).toBe(`${USER}/proj/login.feature`);
    expect(displayUri(display)).toBe(display);
  });

  it('keeps baseline normalization stable across repeated display URI calls', async () => {
    const dir = await makeTempDir('tolkira-display-hardening-');
    const rawUris = [
      DRIVE_WINDOW_URI,
      FILE_SEGMENT_URI,
      'file:///a/b/C:/proj/login.feature',
      CONTROL_SEGMENT_URI,
    ];
    const baselineFile = await writeText(
      dir,
      'baseline.json',
      JSON.stringify({
        schemaVersion: 2,
        status: 'passed',
        scenarios: rawUris.map((uri, index) => ({
          feature: 'Paths',
          name: `row ${index}`,
          uri,
          status: 'passed',
          executed: true,
        })),
      }),
    );
    const baseline = await readBaseline(baselineFile);
    for (const [index, row] of baseline.scenarios.entries()) {
      expect(row.uri).toBe(displayUri(rawUris[index]!));
      expect(displayUri(row.uri)).toBe(row.uri);
    }
    const repeated = await readBaseline(
      await writeText(
        dir,
        'repeated.json',
        JSON.stringify({
          schemaVersion: 2,
          status: 'passed',
          scenarios: rawUris.slice(0, 2).map((uri) => ({
            feature: 'Paths',
            name: 'same row',
            uri,
            status: 'passed',
            executed: true,
          })),
        }),
      ),
    );
    const current = rawUris.slice(0, 2).map((uri, index) => ({
      id: `current-${index}`,
      feature: 'Paths',
      name: 'same row',
      uri,
      status: 'passed' as const,
      executed: true,
    }));
    expect(compareBaseline(repeated, current).block.counts).toMatchObject({
      ambiguous: 0,
      other: 2,
    });
  });
});

describe('display URI URL-specific control removal', () => {
  it.each(
    [
      { label: 'tab', control: '\t' },
      { label: 'LF', control: '\n' },
      { label: 'CR', control: '\r' },
    ].flatMap(({ label, control }) => [
      {
        name: `${label} inside the scheme`,
        uri: `fi${control}le:///home/${USER}/proj/login.feature`,
        expected: 'proj/login.feature',
      },
      {
        name: `${label} inside the home segment`,
        uri: `file:///ho${control}me/${USER}/proj/login.feature`,
        expected: 'proj/login.feature',
      },
      {
        name: `${label} inside the drive token`,
        uri: `C${control}:/Users/${USER}/proj/login.feature`,
        expected: 'proj/login.feature',
      },
    ]),
  )('removes a literal $name and stays idempotent', ({ uri, expected }) => {
    const display = displayUri(uri);

    expect(display).toBe(expected);
    expect(display).not.toContain(USER);
    expect(display).not.toMatch(/^(?:file:|[a-z]:[\\/]|\/)/i);
    expect(displayUri(display)).toBe(display);
  });

  it.each([
    {
      name: 'BOM inside the scheme',
      uri: `fi\uFEFFle:///home/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'SGR inside the scheme',
      uri: `fi\u001b[31mle:///home/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'BOM inside the home segment',
      uri: `file:///ho\uFEFFme/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'bidi inside the drive token',
      uri: `C\u202E:/Users/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'OSC inside the drive token',
      uri: `C\u001b]0;title\u0007:/Users/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
  ])('removes $name and stays idempotent', ({ uri, expected }) => {
    const display = displayUri(uri);

    expect(display).toBe(expected);
    expect(display).not.toContain(USER);
    expect(displayUri(display)).toBe(display);
  });
});

describe('display URI decoded segment sanitization', () => {
  it.each([
    {
      name: 'control in the home segment',
      uri: `file:///ho%07me/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'control-only segment after home',
      uri: `file:///home/%07/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'control-prefixed user segment',
      uri: `file:///home/%07${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'control inside the user segment',
      uri: `file:///home/al%07ice/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'tab in the home segment',
      uri: `file:///ho%09me/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'LF in the home segment',
      uri: `file:///ho%0Ame/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'bidi in the home segment',
      uri: `file:///home%E2%80%AE/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'ANSI SGR in the home segment',
      uri: `file:///ho%1B%5B31mme/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'ANSI OSC in the home segment',
      uri: `file:///ho%1B%5D0%3Btitle%07me/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'BOM before the home segment',
      uri: `file:///%EF%BB%BFhome/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'control in Users',
      uri: `file:///Users%07/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'control-only segment between directories',
      uri: `file:///home/${USER}/proj/%07/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'ANSI-only segment between directories',
      uri: `file:///home/${USER}/proj/%1B%5B31m/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'control-only segment before home',
      uri: `file:///%07/home/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'control-only segment between home and user',
      uri: `file:///home/%07/${USER}`,
      expected: '',
    },
    {
      name: 'control in the drive colon',
      uri: `file:///C%3A%07/Users/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'removed encoded control raw span excluded',
      uri: `file:///home/${USER}/proj/%07login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'removed encoded ANSI prefix raw span excluded',
      uri: `file:///home/${USER}/proj/%1B%5B31mlogin.feature`,
      expected: 'proj/login.feature',
    },
  ])('handles $name and stays idempotent', ({ uri, expected }) => {
    const display = displayUri(uri);

    expect(display).toBe(expected);
    expect(display).not.toContain(USER);
    expect(displayUri(display)).toBe(display);
  });
});

describe('display URI decoded prefix classification', () => {
  const cases = [
    {
      name: 'encoded space before file URL',
      uri: `%20file:///home/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'encoded scheme letter',
      uri: `%66ile:///home/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'encoded scheme colon',
      uri: `file%3A///home/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'encoded space before absolute root',
      uri: `%20/home/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'encoded control before drive absolute',
      uri: `%07C%3A/Users/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'encoded bidi before file URL',
      uri: `%E2%80%AEfile:///home/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'encoded BOM before file URL',
      uri: `%EF%BB%BFfile:/home/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'encoded space before localhost file URL',
      uri: `%20file://localhost/home/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'encoded scheme with localhost authority',
      uri: `%66ile://localhost/home/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'encoded colon with localhost authority',
      uri: `file%3A//localhost/home/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'encoded BOM with localhost authority',
      uri: `%EF%BB%BFfile://localhost/home/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'encoded leading root separator',
      uri: `%2Fhome%2F${USER}%2Fproj%2Flogin.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'encoded leading backslash root',
      uri: `%5Chome%5C${USER}%5Cproj%5Clogin.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'encoded drive separators',
      uri: `%07C%3A%2FUsers%2F${USER}%2Fproj%2Flogin.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'encoded drive backslash separators',
      uri: `%20C%3A%5CUsers%5C${USER}%5Cproj%5Clogin.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'combined encoded prefix and scheme',
      uri: `%E2%80%AE%20%66ile%3A///home/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'long encoded prefix within the bounded window',
      uri: `${'%20'.repeat(300)}file:///home/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
  ];

  it.each(cases)(
    'classifies $name and stays idempotent',
    ({ uri, expected }) => {
      const display = displayUri(uri);
      const analysis = analyzePath(uri);

      expect(display).toBe(expected);
      expect(display).not.toContain(USER);
      expect(display).not.toMatch(/^(?:file:|[a-z]:[\\/]|\/)/i);
      expect(displayUri(display)).toBe(display);
      expect(analysis.absolute, uri).toBe(true);
      expect(analysis.parts.join('/'), uri).not.toContain(USER);
    },
  );
});

describe('display URI nested schemes and post-scheme whitespace', () => {
  it.each([
    {
      name: 'repeated literal file scheme',
      uri: `file:file:///home/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'three literal file schemes',
      uri: `file:file:file:/home/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'encoded second file scheme',
      uri: `file:%66ile:///home/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'uppercase repeated file schemes',
      uri: `FILE:FILE:///home/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'literal space after scheme',
      uri: `file: /home/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'literal tab after scheme',
      uri: `file:\t/home/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'literal LF after scheme',
      uri: `file:\n/home/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'literal CR after scheme',
      uri: `file:\r/home/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'encoded space after scheme',
      uri: `file:%20/home/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'encoded tab after scheme',
      uri: `file:%09/home/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'encoded LF after scheme',
      uri: `file:%0A/home/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'encoded space before localhost authority',
      uri: `file:%20//localhost/home/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'encoded tab before localhost authority',
      uri: `file:%09//localhost/home/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'repeated file scheme with localhost',
      uri: `file:file://localhost/home/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'repeated file scheme with remote host',
      uri: `file:file://server/share/home/${USER}/proj/login.feature`,
      expected: 'share/proj/login.feature',
    },
    {
      name: 'repeated file scheme home only',
      uri: `file:file:///home/${USER}`,
      expected: '',
    },
  ])('handles $name and stays idempotent', ({ uri, expected }) => {
    const display = displayUri(uri);

    expect(display).toBe(expected);
    expect(display).not.toContain(USER);
    expect(display).not.toMatch(/^(?:file:|[a-z]:[\\/]|\/)/i);
    expect(displayUri(display)).toBe(display);
  });
});

function percentCodePoint(codePoint: number): string {
  return encodeURIComponent(String.fromCodePoint(codePoint));
}

describe('display URI encoded leading authority separators', () => {
  it.each([
    {
      name: 'encoded backslash pair with userinfo',
      uri: `file:%5C%5C${USER}%40localhost/home/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'encoded slash pair with userinfo',
      uri: `file:%2F%2F${USER}%40localhost/home/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'mixed encoded separators with userinfo',
      uri: `file:%5C%2F${USER}%40localhost/home/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'encoded space before encoded authority',
      uri: `file:%20%2F%2F${USER}%40localhost/home/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'encoded scheme and encoded authority separators',
      uri: `%66ile:%5C%5C${USER}%40localhost/home/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'encoded backslash pair without userinfo',
      uri: `file:%5C%5Clocalhost/home/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'encoded slash pair without userinfo',
      uri: `file:%2F%2Flocalhost/home/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'encoded remote authority and encoded separators',
      uri: `file:%5C%5Cserver%5Cshare%5CUsers%5C${USER}%5Cproj%5Clogin.feature`,
      expected: 'share/proj/login.feature',
    },
    {
      name: 'literal UNC with userinfo and localhost',
      uri: `//${USER}@localhost/home/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'literal UNC with localhost and no userinfo',
      uri: `//localhost/home/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'literal UNC with userinfo and remote host',
      uri: `//${USER}@server/share/home/${USER}/proj/login.feature`,
      expected: 'share/proj/login.feature',
    },
    {
      name: 'literal backslash UNC with userinfo',
      uri: `\\\\${USER}@localhost\\home\\${USER}\\proj\\login.feature`,
      expected: 'proj/login.feature',
    },
  ])('de-homes $name and stays idempotent', ({ uri, expected }) => {
    const display = displayUri(uri);
    const analysis = analyzePath(uri);

    expect(display).toBe(expected);
    expect(display).not.toContain(USER);
    expect(displayUri(display)).toBe(display);
    expect(analysis.absolute).toBe(true);
    expect(analysis.parts.join('/')).not.toContain(USER);
  });
});

describe('display URI non-BMP control removal', () => {
  for (const codePoint of [
    0xe0001, 0x110bd, 0x13430, 0x1bca0, 0x1d173, 0xe0020,
  ]) {
    const control = percentCodePoint(codePoint);
    const hex = codePoint.toString(16).toUpperCase().padStart(5, '0');
    it.each([
      {
        name: `U+${hex} before a file scheme`,
        uri: `${control}file:///home/${USER}/proj/login.feature`,
      },
      {
        name: `U+${hex} inside a file scheme before encoded authority`,
        uri: `file:${control}//${USER}@localhost/home/${USER}/proj/login.feature`,
      },
      {
        name: `U+${hex} after an encoded scheme before authority`,
        uri: `%66ile:${control}//localhost/home/${USER}/proj/login.feature`,
      },
      {
        name: `U+${hex} before a UNC authority`,
        uri: `${control}//${USER}@localhost/home/${USER}/proj/login.feature`,
      },
    ])('removes $name atomically and stays idempotent', ({ uri }) => {
      const display = displayUri(uri);
      const analysis = analyzePath(uri);

      expect(display).toBe('proj/login.feature');
      expect(display).not.toContain(USER);
      expect(displayUri(display)).toBe(display);
      expect(analysis.absolute).toBe(true);
      expect(analysis.parts.join('/')).not.toContain(USER);
    });
  }
});

describe('display URI full decoded classification boundary', () => {
  const prefix = (length: number): string => '%20'.repeat(length / 3);
  const label = (length: number, token: number): string =>
    length + token <= 65_536
      ? 'fits'
      : length < 65_536
        ? 'straddles'
        : 'beyond';
  const schemePrefixes = [65_520, 65_532, 65_538, 65_550];
  const rootPrefixes = [65_532, 65_535, 65_538, 65_550];
  const drivePrefixes = [65_529, 65_532, 65_538, 65_550];
  const cases = [
    ...schemePrefixes.flatMap((length) => [
      {
        name: `encoded scheme that ${label(length, 7)} after ${length} prefix raw units`,
        uri: `${prefix(length)}%66ile:///home/${USER}/proj/login.feature`,
      },
      {
        name: `literal scheme that ${label(length, 5)} after ${length} prefix raw units`,
        uri: `${prefix(length)}file:///home/${USER}/proj/login.feature`,
      },
    ]),
    ...rootPrefixes.map((length) => ({
      name: `encoded root that ${label(length, 3)} after ${length} prefix raw units`,
      uri: `${prefix(length)}%2Fhome%2F${USER}%2Fproj%2Flogin.feature`,
    })),
    ...drivePrefixes.map((length) => ({
      name: `encoded drive that ${label(length, 7)} after ${length} prefix raw units`,
      uri: `${prefix(length)}%43%3A/Users/${USER}/proj/login.feature`,
    })),
  ];

  it.each(cases)('classifies $name and stays idempotent', ({ uri }) => {
    const display = displayUri(uri);
    const analysis = analyzePath(uri);

    expect(display).toBe('proj/login.feature');
    expect(display).not.toContain(USER);
    expect(displayUri(display)).toBe(display);
    expect(analysis.absolute).toBe(true);
    expect(analysis.parts.join('/')).not.toContain(USER);
  });

  it('classifies beyond the former window with encoded controls and a straddling root', () => {
    for (const uri of [
      `${'%07'.repeat(21_844)}file:///home/${USER}/proj/login.feature`,
      `${'%20'.repeat(21_845)}%2Fhome%2F${USER}%2Fproj%2Flogin.feature`,
      `${'%20'.repeat(21_900)}%43%3A/Users/${USER}/proj/login.feature`,
    ]) {
      const display = displayUri(uri);
      const analysis = analyzePath(uri);

      expect(display, uri).toBe('proj/login.feature');
      expect(display, uri).not.toContain(USER);
      expect(analysis.absolute, uri).toBe(true);
      expect(analysis.parts.join('/'), uri).not.toContain(USER);
    }
  });
});

describe('display URI encoded ANSI separator removal', () => {
  it.each([
    {
      name: 'encoded OSC payload containing an encoded slash',
      uri: `file:///%1B%5D0%3Bfoo%2Fbar%07home/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'encoded OSC payload containing an encoded backslash',
      uri: `file:///%1B%5D0%3Bfoo%5Cbar%07home/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'encoded OSC split inside the home segment',
      uri: `file:///ho%1B%5D0%3Bfoo%2Fbar%07me/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'encoded CSI intermediate separator inside the home segment',
      uri: `file:///ho%1B%5B3%2Fmme/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
  ])(
    'strips $name before splitting and stays idempotent',
    ({ uri, expected }) => {
      const display = displayUri(uri);
      const analysis = analyzePath(uri);

      expect(display).toBe(expected);
      expect(display).not.toContain(USER);
      expect(displayUri(display)).toBe(display);
      expect(analysis.absolute).toBe(true);
      expect(analysis.parts.join('/')).not.toContain(USER);
    },
  );
});

describe('display URI decoded authority separator and userinfo split', () => {
  it.each([
    {
      name: 'encoded path separator with encoded at sign after it',
      uri: `file://localhost%5Chome%5C${USER}%5Cproj%2Flogin%40x.feature`,
      expected: 'proj/login@x.feature',
    },
    {
      name: 'encoded path separator with encoded at sign after it only',
      uri: `file://localhost%5Chome%5C${USER}%5Cproj%5Clogin%40x.feature`,
      expected: 'proj/login@x.feature',
    },
    {
      name: 'literal path separator preserves raw at-sign encoding',
      uri: `file://localhost%5Chome%5C${USER}%5Cproj/login%40x.feature`,
      expected: 'proj/login%40x.feature',
    },
  ])('keeps the path after $name and stays idempotent', ({ uri, expected }) => {
    const display = displayUri(uri);

    expect(display).toBe(expected);
    expect(display).not.toContain(USER);
    expect(displayUri(display)).toBe(display);
  });
});

describe('display URI boundary-preserving escape removal', () => {
  it.each([
    {
      name: 'literal ANSI escape slash inside the home segment',
      uri: `file:///home\x1b/\x07${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'percent-encoded ANSI escape slash inside the home segment',
      uri: `file:///home%1B%2F%07${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'literal ANSI escape backslash inside the home segment',
      uri: `file:///home\x1b\\\x07${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'percent-encoded ANSI escape backslash inside the home segment',
      uri: `file:///home%1B%5C%07${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'encoded CSI slash in the file scheme authority',
      uri: `file:%1B%5B3%2Fm%07/${USER}%40localhost/home/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'literal ANSI escape slash after the file authority',
      uri: `file://${USER}@localhost\x1b/\x07home/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'percent-encoded ANSI escape slash after the file authority',
      uri: `file://${USER}@localhost%1B%2F%07home/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'literal ANSI escape slash before the file authority slashes',
      uri: `file:\x1b/\x07/${USER}@localhost/home/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'percent-encoded ANSI escape slash before the file authority slashes',
      uri: `file:%1B%2F%07/${USER}%40localhost/home/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'literal ANSI escape slash inside the userinfo',
      uri: `file://${USER}\x1b/\x07@localhost/home/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'percent-encoded ANSI escape slash inside the userinfo',
      uri: `file://${USER}%1B%2F%07%40localhost/home/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'literal OSC slash split inside the home segment',
      uri: `file:///ho\x1b]0;foo/bar\x07me/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'literal OSC backslash split inside the home segment',
      uri: `file:///ho\x1b]0;foo\\bar\x07me/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'two literal ANSI escapes split the home token',
      uri: `file:///h\x1b/\x07o\x1b/\x07me/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'two percent-encoded ANSI escapes split the home token',
      uri: `file:///h%1B%2F%07o%1B%2F%07me/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
  ])(
    'keeps the boundary for $name and stays idempotent',
    ({ uri, expected }) => {
      const display = displayUri(uri);
      const analysis = analyzePath(uri);

      expect(display).toBe(expected);
      expect(display).not.toContain(USER);
      expect(displayUri(display)).toBe(display);
      expect(analysis.absolute).toBe(true);
      expect(analysis.parts.join('/')).not.toContain(USER);
    },
  );
});

describe('display URI decoded control adjacency recovery', () => {
  it.each([
    {
      name: 'encoded control inside a home backslash escape',
      uri: `file:///home%5%07C${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'encoded non-BMP control inside a home backslash escape',
      uri: `file:///home%5%F0%9D%85%B3C${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'encoded bidi control inside a home backslash escape',
      uri: `file:///home%5%E2%80%AEC${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'encoded tab inside a home backslash escape',
      uri: `file:///home%5%09C${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'encoded ANSI SGR inside a home backslash escape',
      uri: `file:///home%5%1B%5B31mC${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'encoded control inside an authority backslash escape',
      uri: `file://localhost%5%07Chome%5C${USER}%5Cproj%5Clogin.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'encoded control inside a file scheme slash escape',
      uri: `file:%2%07F%2%07F${USER}%40localhost/home/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'encoded bidi control inside a file scheme slash escape',
      uri: `file:%2%E2%80%AEF%2%E2%80%AEF${USER}%40localhost/home/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'encoded control inside an authority at-sign escape',
      uri: `file://${USER}%4%07%30localhost/home/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'multiple encoded controls inside a home backslash escape',
      uri: `file:///home%5%07%09C${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'invalid UTF-8 stays opaque next to a removed control',
      uri: `file:///home/${USER}/proj/%FF%07login.feature`,
      expected: 'proj/%FFlogin.feature',
    },
  ])('re-decodes $name and stays idempotent', ({ uri, expected }) => {
    const display = displayUri(uri);
    const analysis = analyzePath(uri);

    expect(display).toBe(expected);
    expect(display).not.toContain(USER);
    expect(displayUri(display)).toBe(display);
    expect(analysis.absolute).toBe(true);
    expect(analysis.parts.join('/')).not.toContain(USER);
  });
});

describe('display URI relative analysis parts invariant', () => {
  it('keeps relative paths unchanged and returns empty parts', () => {
    for (const uri of [
      `home/${USER}/proj/login.feature`,
      'features/login.feature',
      './features/login.feature',
      '',
    ]) {
      const analysis = analyzePath(uri);
      expect(analysis.absolute, uri).toBe(false);
      expect(analysis.path, uri).toBe(uri);
      expect(analysis.parts, uri).toEqual([]);
      expect(displayUri(uri), uri).toBe(uri);
    }
  });
});

describe('display URI single-decoded authority residual', () => {
  it('does not re-decode a five-pass encoded authority home name', () => {
    const display = displayUri(
      `file://%2525252568ome/${USER}/proj/login.feature`,
    );

    expect(display).toBe(`${USER}/proj/login.feature`);
    expect(displayUri(display)).toBe(display);
  });

  it('does not re-decode a five-pass encoded authority userinfo separator', () => {
    const display = displayUri(
      `file://${USER}%2525252540localhost/home/${USER}/proj/login.feature`,
    );

    expect(display).toBe(`${USER}%2525252540localhost/proj/login.feature`);
    expect(displayUri(display)).toBe(display);
  });
});

describe('display URI complete kept-token separator boundaries', () => {
  const GAP = '\u001b/\u0007';
  const ENC_GAP = '%1B%2F%07';
  const TARGET = 'proj/login.feature';

  it.each([
    {
      name: 'existing file authority slash run before userinfo',
      uri: `file:/\u001b[3/m/alice@localhost/home/${USER}/proj/login.feature`,
    },
    {
      name: 'literal authority prefix slash run before userinfo',
      uri: `file://\u001b[3/malice@localhost/home/${USER}/proj/login.feature`,
    },
    {
      name: 'encoded authority prefix slash run before userinfo',
      uri: `file://%1B%5B3%2Fmalice%40localhost/home/${USER}/proj/login.feature`,
    },
    {
      name: 'literal UNC slash run before userinfo',
      uri: `//\u001b[3/malice@localhost/home/${USER}/proj/login.feature`,
    },
    {
      name: 'encoded single slash run before localhost',
      uri: `file:/%1B%5B3%2Fm/localhost/home/${USER}/proj/login.feature`,
    },
    {
      name: 'literal single slash run before localhost',
      uri: `file:/\u001b[3/m/localhost/home/${USER}/proj/login.feature`,
    },
    {
      name: 'escaped slash before an existing double slash',
      uri: `file:${GAP}//alice@localhost/home/${USER}/proj/login.feature`,
    },
    {
      name: 'escaped slash between two existing slashes',
      uri: `file:/${GAP}/alice@localhost/home/${USER}/proj/login.feature`,
    },
    {
      name: 'escaped slash after an existing double slash',
      uri: `file://${GAP}alice@localhost/home/${USER}/proj/login.feature`,
    },
    {
      name: 'escaped slash after a single slash',
      uri: `file:/${GAP}alice@localhost/home/${USER}/proj/login.feature`,
    },
    {
      name: 'escaped slash before scheme body',
      uri: `fi\u001b/\u0007le:///home/${USER}/proj/login.feature`,
    },
    {
      name: 'encoded escaped slash before scheme body',
      uri: `fi%1B%2F%07le:///home/${USER}/proj/login.feature`,
    },
    {
      name: 'encoded character before escaped scheme slash',
      uri: `%66i\u001b/\u0007le:///home/${USER}/proj/login.feature`,
    },
    {
      name: 'escaped slash inside drive token',
      uri: `C\u001b/\u0007:/Users/${USER}/proj/login.feature`,
    },
    {
      name: 'encoded escaped slash inside drive token',
      uri: `C%1B%2F%07:/Users/${USER}/proj/login.feature`,
    },
    {
      name: 'literal control split inside home token',
      uri: `file:///ho\u0007\u001b/\u0007me/${USER}/proj/login.feature`,
    },
    {
      name: 'encoded control split inside home token',
      uri: `file:///ho%07%1B%2F%07me/${USER}/proj/login.feature`,
    },
    {
      name: 'literal control between split home letters',
      uri: `file:///h\u0007o\u001b/\u0007me/${USER}/proj/login.feature`,
    },
    {
      name: 'literal SGR between split home letters',
      uri: `file:///h\u001b[31mo\u001b/\u0007me/${USER}/proj/login.feature`,
    },
    {
      name: 'encoded letter before encoded split',
      uri: `file:///%68o%1B%2F%07me/${USER}/proj/login.feature`,
    },
    {
      name: 'encoded letters before and inside split',
      uri: `file:///ho%1B%2F%07%6De/${USER}/proj/login.feature`,
    },
    {
      name: 'OSC with slash before split home token',
      uri: `file:///h\u001b]0;foo/bar\u0007o\u001b/\u0007me/${USER}/proj/login.feature`,
    },
    {
      name: 'authority host split by escaped slash',
      uri: `file://local\u001b/\u0007host/home/${USER}/proj/login.feature`,
    },
    {
      name: 'encoded authority host split by escaped slash',
      uri: `file://local%1B%2F%07host/home/${USER}/proj/login.feature`,
    },
    {
      name: 'authority localhost after single slash and escaped slash',
      uri: `file:/\u001b/\u0007localhost/home/${USER}/proj/login.feature`,
    },
    {
      name: 'authority host and path split by repeated escaped slash',
      uri: `file://alice@local${GAP}host${GAP}home/${USER}/proj/login.feature`,
    },
    {
      name: 'authority userinfo split by escaped slash',
      uri: `file://ali\u001b/\u0007ce@localhost/home/${USER}/proj/login.feature`,
    },
    {
      name: 'encoded authority userinfo split by escaped slash',
      uri: `file://%61%1B%2F%07lice@localhost/home/${USER}/proj/login.feature`,
    },
    {
      name: 'escaped slash directly before authority at sign',
      uri: `file://alice${GAP}@localhost/home/${USER}/proj/login.feature`,
    },
    {
      name: 'literal escape before path at sign',
      uri: `file:///home\u001b[3/m@alice/proj/login.feature`,
    },
    {
      name: 'encoded escape before path at sign',
      uri: `file:///home%1B%5B3%2Fm%40alice/proj/login.feature`,
    },
    {
      name: 'OSC with slash before path at sign',
      uri: `file:///home\u001b]0;/x\u0007@alice/proj/login.feature`,
    },
    {
      name: 'escaped slash before encoded path at sign',
      uri: `file:///home${GAP}%40alice/proj/login.feature`,
    },
    {
      name: 'escaped slash before double-encoded path at sign',
      uri: `file:///home${GAP}%2561lice/proj/login.feature`,
    },
    {
      name: 'literal authority at sign after encoded escape',
      uri: `file://alice\u001b[3/m%40localhost/home/${USER}/proj/login.feature`,
    },
    {
      name: 'literal authority at sign after repeated padding',
      uri: `file://alice\u001b/${'\u0007'.repeat(64)}@localhost/home/${USER}/proj/login.feature`,
    },
    {
      name: 'literal authority at sign after double-encoded at sign',
      uri: `file://alice\u001b[3/m%2540localhost/home/${USER}/proj/login.feature`,
    },
  ])('handles $name and stays idempotent', ({ uri }) => {
    const display = displayUri(uri);
    const analysis = analyzePath(uri);

    expect(display).toBe(TARGET);
    expect(display).not.toContain(USER);
    expect(displayUri(display)).toBe(display);
    expect(analysis.absolute).toBe(true);
    expect(analysis.parts.join('/')).not.toContain(USER);
  });

  it.each([
    {
      name: 'relative path after split literal file scheme',
      uri: `fi\u001b/\u0007le:relative/path.feature`,
      expected: 'relative/path.feature',
    },
    {
      name: 'relative path after split encoded file scheme',
      uri: `fi${ENC_GAP}le:relative/path.feature`,
      expected: 'relative/path.feature',
    },
    {
      name: 'relative path after split drive token',
      uri: `C\u001b/\u0007:relative/path.feature`,
      expected: 'C:relative/path.feature',
    },
  ])('joins $name without exposing a split raw path', ({ uri, expected }) => {
    const analysis = analyzePath(uri);

    expect(displayUri(uri)).toBe(expected);
    expect(analysis).toEqual({
      absolute: false,
      path: expected,
      parts: [],
    });
    expect(displayUri(expected)).toBe(expected);
  });

  it.each([
    {
      name: 'literal home token split with 64 BELs after the removed span',
      uri: `file:///home\u001b/${'\u0007'.repeat(64)}alice/proj/login.feature`,
    },
    {
      name: 'long OSC with slash and padding after a removed span',
      uri: `file:///home${GAP}${'\u0007'.repeat(64)}\u001b]0;${'x'.repeat(70)}/y\u0007alice/proj/login.feature`,
    },
    {
      name: 'literal home token split with 64 Bel after ESC slash',
      uri: `file:///ho\u001b/\u0007${'\u0007'.repeat(70)}me/${USER}/proj/login.feature`,
    },
    {
      name: 'literal home token split after 62 BEL prefix',
      uri: `file:///${'\u0007'.repeat(62)}ho\u001b/\u0007me/${USER}/proj/login.feature`,
    },
    {
      name: 'literal home token split with 63 BELs after ESC slash',
      uri: `file:///ho\u001b/${'\u0007'.repeat(63)}me/${USER}/proj/login.feature`,
    },
    {
      name: 'literal home token split around long OSC with slash',
      uri: `file:///h\u001b]0;x\u0007o\u001b]0;${'x'.repeat(70)}/y\u0007me/${USER}/proj/login.feature`,
    },
    {
      name: 'literal home token split with long BEL between two escaped slashes',
      uri: `file:///hom\u001b/\u0007e${'\u0007'.repeat(70)}\u001b/\u0007alice/proj/login.feature`,
    },
  ])('keeps $name bounded and de-homed', ({ uri }) => {
    const display = displayUri(uri);
    const analysis = analyzePath(uri);

    expect(display).toBe(TARGET);
    expect(display).not.toContain(USER);
    expect(displayUri(display)).toBe(display);
    expect(analysis.absolute).toBe(true);
    expect(analysis.parts.join('/')).not.toContain(USER);
  });

  it('keeps every 61-70 padding boundary and HOME variant stable', () => {
    for (let pad = 61; pad <= 70; pad += 1) {
      const padding = '\u0007'.repeat(pad);
      for (const uri of [
        `file:///ho\u001b/\u0007${padding}me/${USER}/proj/login.feature`,
        `file:///${padding}ho\u001b/\u0007me/${USER}/proj/login.feature`,
        `file:///ho\u001b/${padding}me/${USER}/proj/login.feature`,
        `file:///home\u001b/\u0007${padding}alice/proj/login.feature`,
        `file:///home${GAP}${padding}alice/proj/login.feature`,
      ]) {
        const display = displayUri(uri);
        expect(display, uri).toBe(TARGET);
        expect(display, uri).not.toContain(USER);
        expect(displayUri(display), uri).toBe(display);
      }
    }
    for (const uri of [
      `file:///Ho${GAP}ME/${USER}/proj/login.feature`,
      `file:///Use${GAP}rs./${USER}/proj/login.feature`,
      `file:///ho${GAP}me./${USER}/proj/login.feature`,
      `file:///ho${GAP}me /${USER}/proj/login.feature`,
      `file:///Documents${GAP} and Settings./${USER}/proj/login.feature`,
      `file:///ho\u{1D173}me/${USER}/proj/login.feature`,
      `file:///ho\u202Eme/${USER}/proj/login.feature`,
      `file:///ho${GAP}\u{1D173}me/${USER}/proj/login.feature`,
      `file:///ho${GAP}\u202Eme/${USER}/proj/login.feature`,
    ]) {
      const display = displayUri(uri);
      expect(display, uri).toBe(TARGET);
      expect(display, uri).not.toContain(USER);
      expect(displayUri(display), uri).toBe(display);
    }
  });

  it.each([
    `file://alice\u001b[3/m%40localhost/home/${USER}`,
    `file://alice\u001b/${'\u0007'.repeat(64)}@localhost/home/${USER}`,
    `file://alice\u001b[3/m%2540localhost/home/${USER}`,
  ])('keeps the literal authority at-sign view empty for %j', (uri) => {
    const display = displayUri(uri);

    expect(display).toBe('');
    expect(display).not.toContain(USER);
    expect(displayUri(display)).toBe(display);
    expect(analyzePath(uri).parts).toEqual([]);
  });

  it('decodes invalid UTF-8 fragments once a removed control joins valid bytes', () => {
    expect(
      displayUri('file://alice%40localhost%2F%C3%07%A9/login.feature'),
    ).toBe('\u00e9/login.feature');
    expect(displayUri('file://alice%40localhost%2F%FF/login.feature')).toBe(
      '%FF/login.feature',
    );
    expect(
      displayUri('file://alice%40localhost%2F%E0%80%80/login.feature'),
    ).toBe('%E0%80%80/login.feature');
    expect(displayUri('file://alice%40localhost%2F%80/login.feature')).toBe(
      '%80/login.feature',
    );
  });
});

describe('display URI percent-escape interior separator joins', () => {
  const GAP = '\u001b/\u0007';
  const ENC_GAP = '%1B%2F%07';
  const OSC = '\u001b]0;x/y\u0007';
  const splitEscape = (
    base: string,
    idx: number,
    gap: string,
    pos: number,
  ): string => {
    const hex = `%${base.codePointAt(idx)!.toString(16).padStart(2, '0')}`;
    const pre = base.slice(0, idx);
    const post = base.slice(idx + 1);
    if (pos === 1) return `${pre}%${gap}${hex.slice(1)}${post}`;
    if (pos === 2)
      return `${pre}${hex.slice(0, 2)}${gap}${hex.slice(2)}${post}`;
    return `${pre}${hex}${gap}${post}`;
  };
  const targets: [string, string, number][] = [
    ['scheme', `file:///home/${USER}/proj/login.feature`, 0],
    ['drive', `C:/Users/${USER}/proj/login.feature`, 0],
    ['home', `file:///home/${USER}/proj/login.feature`, 8],
    ['Users', `file:///C:/Users/${USER}/proj/login.feature`, 11],
    [
      'localhost authority',
      `file://localhost/home/${USER}/proj/login.feature`,
      7,
    ],
    [
      '%40 userinfo',
      `file://${USER}@localhost/home/${USER}/proj/login.feature`,
      12,
    ],
  ];
  const cases = targets.flatMap(([target, base, idx]) =>
    [
      ['literal', GAP],
      ['encoded', ENC_GAP],
      ['OSC', OSC],
    ].flatMap(([kind, gap]) =>
      [1, 2, 3].map((pos) => ({
        name: `${target} %HH ${pos} with ${kind} span`,
        uri: splitEscape(base, idx, gap!, pos),
      })),
    ),
  );

  it.each(cases)('joins $name and stays idempotent', ({ uri }) => {
    const display = displayUri(uri);

    expect(display).toBe('proj/login.feature');
    expect(display).not.toContain(USER);
    expect(displayUri(display)).toBe(display);
  });
});

describe('display URI contributed-separator raw boundaries', () => {
  const spans = ['\u001b[3/m', '\u001b/\u0007', '\u001b\\'];
  const cases = spans.flatMap((gap) =>
    ['2F', '5C'].flatMap((code) => [
      {
        name: `home removal with %${code} and ${JSON.stringify(gap)}`,
        uri: `/home/${USER}%${code}${gap}proj/login.feature`,
        expected: 'proj/login.feature',
      },
      {
        name: `drive removal with %${code} and ${JSON.stringify(gap)}`,
        uri: `C:/Users/${USER}/%${code}${gap}proj/login.feature`,
        expected: 'proj/login.feature',
      },
      {
        name: `mid-path segment with %${code} and ${JSON.stringify(gap)}`,
        uri: `/a%${code}${gap}b/c`,
        expected: 'a/b/c',
      },
    ]),
  );

  it.each(cases)(
    'keeps raw boundaries clean for $name and stays idempotent',
    ({ uri, expected }) => {
      const display = displayUri(uri);
      const analysis = analyzePath(uri);

      expect(display).toBe(expected);
      expect(display).not.toContain(USER);
      expect(displayUri(display)).toBe(display);
      expect(analysis.parts).toEqual(expected.split('/'));
    },
  );
});

describe('display URI relative fallback and idempotence invariants', () => {
  it.each([
    {
      name: 'encoded NUL before slash escape',
      uri: '%00\u001b/home',
      expected: '',
    },
    {
      name: 'encoded slash before slash escape',
      uri: '%2F\u001b/home',
      expected: '',
    },
    {
      name: 'encoded NUL and slash-bearing escape before home',
      uri: `%00\u001b/\u0007home/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'encoded separator and slash-bearing escape before home',
      uri: `%2F\u001b/\u0007home/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'encoded separator and slash-bearing escape before Users',
      uri: `%2F\u001b/\u0007Users/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'encoded separator and slash-bearing escape before drive Users',
      uri: `C:%2F\u001b/\u0007Users/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'encoded separator and slash-bearing escape without home removal',
      uri: '%2F\u001b/\u0007alice/proj/login.feature',
      expected: 'alice/proj/login.feature',
    },
    {
      name: 'encoded NUL before relative text',
      uri: '%00foo',
      expected: 'foo',
    },
    { name: 'encoded NUL after relative text', uri: 'foo%00', expected: 'foo' },
  ])(
    'keeps $name stable without exposing removed bytes',
    ({ uri, expected }) => {
      const display = displayUri(uri);

      expect(display).toBe(expected);
      if (uri.includes('home/') || uri.includes('Users/')) {
        expect(display).not.toContain(USER);
      }
      expect(displayUri(display)).toBe(display);
    },
  );

  it('keeps relative path analysis free of removed bytes', () => {
    for (const uri of ['%00foo', 'foo%00', `%00${USER}/proj/login.feature`]) {
      const analysis = analyzePath(uri);
      const expected = uri.replaceAll('%00', '');

      expect(analysis.absolute, uri).toBe(false);
      expect(analysis.path, uri).toBe(expected);
      expect(analysis.parts, uri).toEqual([]);
      expect(displayUri(uri), uri).toBe(expected);
    }
  });

  it('keeps deterministic mixed adversarial display URIs idempotent', () => {
    const pieces = [
      'home',
      USER,
      'proj',
      'login.feature',
      'Users',
      'C:',
      '/',
      '%2F',
      '%5C',
      '%00',
      '%07',
      '%09',
      '%0A',
      '%0D',
      '%20',
      '%2E',
      '%25',
      '%1B',
      '%1B%2F7',
      '%1B%2F%07',
      '%C2%9B',
      '%C2%1B%9B',
      '%C3%07%A9',
      '%E2%1B%80%AE',
      '%252F',
      'al%1B%2F%07ice',
      '\u001b/\u0007',
      '\u001b[3/m',
      '\u001b]0;x/y\u0007',
      '\u001b]0;@\u0007',
      '\u001b@',
      '\u001b\\',
      '\u009b',
      '//',
      'file:',
      'fi',
      'le:',
      '%66ile:',
      'C',
      ':',
      'ho',
      'me',
      'Us',
      'ers',
      '5',
      'e',
      ' ',
      '.',
      '..',
      '@',
      'localhost',
      '?',
      '#',
      '%',
      '\u00e9',
      '%C3%A9',
      '%FF',
      '%E0%80%80',
    ];
    let seed = 0x5eed1234;
    for (let i = 0; i < 2000; i += 1) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      let uri = ['', '', 'file:', '//'][seed % 4]!;
      const count = 1 + (seed % 6);
      for (let j = 0; j < count; j += 1) {
        seed = (seed * 1103515245 + 12345) & 0x7fffffff;
        uri += pieces[seed % pieces.length]!;
      }
      const display = displayUri(uri);
      expect(
        Array.from(display).every((ch) => {
          const c = ch.codePointAt(0)!;
          return c >= 0x20 && c !== 0x7f;
        }),
        uri,
      ).toBe(true);
      expect(displayUri(display), uri).toBe(display);
    }
  });
});

describe('display URI boundary and doubled separator multiplicity', () => {
  const G = '\u001b/\u0007';
  const E = '%1B%2F%07';
  const O = '\u001b]0;x/y\u0007';
  const C = '\u001b[3/m';
  const suffix = `@localhost/home/${USER}/proj/login.feature`;
  const encSuffix = `%40localhost/home/${USER}/proj/login.feature`;
  const cases = [
    {
      name: 'CSI boundary span before literal authority slash',
      uri: `${C}/alice${suffix}`,
    },
    {
      name: 'encoded CSI boundary span before authority slash',
      uri: `%1B%5B3%2Fm/alice${encSuffix}`,
    },
    { name: 'control and CSI boundary spans', uri: `%00${C}/alice${suffix}` },
    {
      name: 'encoded control and CSI boundary spans',
      uri: `%00%1B%5B3%2Fm/alice${encSuffix}`,
    },
    {
      name: 'control before leading slash escape',
      uri: `%07${G}home/${USER}/proj/login.feature`,
    },
    {
      name: 'encoded control before leading encode slash escape',
      uri: `%07${E}home/${USER}/proj/login.feature`,
    },
    {
      name: 'single leading slash before literal span',
      uri: `/${G}alice${suffix}`,
    },
    {
      name: 'single leading slash before encoded span',
      uri: `/${E}alice${encSuffix}`,
    },
    {
      name: 'single leading slash before OSC span',
      uri: `/${O}alice${suffix}`,
    },
    {
      name: 'single leading slash before CSI span',
      uri: `/${C}alice${suffix}`,
    },
    { name: 'literal span before leading slash', uri: `${G}/alice${suffix}` },
    {
      name: 'encoded span before leading slash',
      uri: `${E}/alice${encSuffix}`,
    },
    { name: 'OSC span before leading slash', uri: `${O}/alice${suffix}` },
    { name: 'CSI span before leading slash', uri: `${C}/alice${suffix}` },
    {
      name: 'two adjacent literal slash spans',
      uri: `${G.repeat(2)}alice${suffix}`,
    },
    {
      name: 'two adjacent encoded slash spans',
      uri: `${E.repeat(2)}alice${encSuffix}`,
    },
    {
      name: 'two adjacent OSC slash spans',
      uri: `${O.repeat(2)}alice${suffix}`,
    },
    {
      name: 'two adjacent CSI slash spans',
      uri: `${C.repeat(2)}alice${suffix}`,
    },
    {
      name: 'file scheme before two literal slash spans',
      uri: `file:${G.repeat(2)}alice${suffix}`,
    },
    {
      name: 'file scheme before two encoded slash spans',
      uri: `file:${E.repeat(2)}alice${encSuffix}`,
    },
  ];

  it.each(cases)('de-homes $name and stays idempotent', ({ uri }) => {
    const display = displayUri(uri);
    const analysis = analyzePath(uri);

    expect(display).toBe('proj/login.feature');
    expect(display).not.toContain(USER);
    expect(displayUri(display)).toBe(display);
    expect(analysis.absolute).toBe(true);
    expect(analysis.parts.join('/')).not.toContain(USER);
  });
});

describe('display URI authority home prefix joins and file whitespace', () => {
  const G = '\u001b/\u0007';
  const E = '%1B%2F%07';
  const O = '\u001b]0;x/y\u0007';
  const C = '\u001b[3/m';
  const authorityCases: { name: string; uri: string; expected?: string }[] = [
    {
      name: 'literal home split in file authority',
      uri: `file://h${G}ome/alice/proj/login.feature`,
    },
    {
      name: 'literal home split in UNC authority',
      uri: `//h${G}ome/alice/proj/login.feature`,
    },
    {
      name: 'literal Users split in UNC authority',
      uri: `//Use${G}rs/alice/proj/login.feature`,
    },
    {
      name: 'literal Documents and Settings split in UNC authority',
      uri: `//Documents${G} and Settings/alice/proj/login.feature`,
    },
    {
      name: 'encoded home split in file authority',
      uri: `file://h${E}ome/alice/proj/login.feature`,
    },
    {
      name: 'encoded Users split in UNC authority',
      uri: `//Use${E}rs/alice/proj/login.feature`,
    },
    {
      name: 'encoded Documents and Settings split in file authority',
      uri: `file://Documents${E} and Settings/alice/proj/login.feature`,
    },
    {
      name: 'OSC home split in file authority',
      uri: `file://h${O}ome/alice/proj/login.feature`,
    },
    {
      name: 'CSI Users split in UNC authority',
      uri: `//Use${C}rs/alice/proj/login.feature`,
    },
    {
      name: 'bidi home split in file authority',
      uri: `file://h\u202eome/alice/proj/login.feature`,
    },
    {
      name: 'bidi Users split in UNC authority',
      uri: `//Use\u202ers/alice/proj/login.feature`,
    },
    {
      name: 'uppercase home split in UNC authority',
      uri: `//Ho${G}ME/alice/proj/login.feature`,
    },
    {
      name: 'trailing dot Users split in UNC authority',
      uri: `//Use${G}rs./alice/proj/login.feature`,
    },
    {
      name: 'encoded %HH home split in file authority',
      uri: `file://%6${G}8ome/alice/proj/login.feature`,
    },
    {
      name: 'encoded letter and home split in file authority',
      uri: `file://%68${G}ome/alice/proj/login.feature`,
    },
    {
      name: 'encoded Users split in UNC authority',
      uri: `//%55${G}sers/alice/proj/login.feature`,
    },
    {
      name: 'encoded Documents split in UNC authority',
      uri: `//%44${G}ocuments and Settings/alice/proj/login.feature`,
    },
    {
      name: 'authority home split before path',
      uri: `file://h${G}ome/proj/login.feature`,
      expected: 'login.feature',
    },
  ];
  const spaceCases: { name: string; uri: string; expected?: string }[] = [
    {
      name: 'literal space after file scheme',
      uri: `file: ${G}/alice@localhost/home/${USER}/proj/login.feature`,
    },
    {
      name: 'encoded space after file scheme',
      uri: `file:%20${E}/alice%40localhost/home/${USER}/proj/login.feature`,
    },
    {
      name: 'literal tab after file scheme',
      uri: `file:\t${G}/alice@localhost/home/${USER}/proj/login.feature`,
    },
    {
      name: 'encoded tab after file scheme',
      uri: `file:%09${E}/alice%40localhost/home/${USER}/proj/login.feature`,
    },
  ];

  it.each(
    [...authorityCases, ...spaceCases].map((c) => ({
      ...c,
      expected: c.expected ?? 'proj/login.feature',
    })),
  )('de-homes $name and stays idempotent', ({ uri, expected }) => {
    const display = displayUri(uri);
    const analysis = analyzePath(uri);

    expect(display).toBe(expected);
    expect(display).not.toContain(USER);
    expect(displayUri(display)).toBe(display);
    expect(analysis.absolute).toBe(true);
    expect(analysis.parts.join('/')).not.toContain(USER);
  });
});

describe('display URI seventh-round hardening chains', () => {
  const G = '\u001b/\u0007';
  const E = '%1B%2F%07';
  const C = '\u001b[3/m';
  const O = '\u001b]0;x/y\u0007';
  const TARGET = 'proj/login.feature';
  const homeGaps = [
    C,
    '%1B%5B3%2Fm',
    G,
    E,
    O,
    '%1B%5D0%3Bx%2Fy%07',
    '\u001b\\',
    '%1B%5C',
  ];
  const homeCases = homeGaps.flatMap((gap) => [
    {
      name: `home user split by ${JSON.stringify(gap)}`,
      uri: `file:///home/a${gap}lice/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: `home-only user split by ${JSON.stringify(gap)}`,
      uri: `file:///home/a${gap}lice`,
      expected: '',
    },
    {
      name: `Users user split by ${JSON.stringify(gap)}`,
      uri: `file:///Users/a${gap}lice/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: `drive Users user split by ${JSON.stringify(gap)}`,
      uri: `C:/Users/a${gap}lice/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: `UNC Users user split by ${JSON.stringify(gap)}`,
      uri: `//server/Users/a${gap}lice/proj/login.feature`,
      expected: 'server/proj/login.feature',
    },
  ]);

  it.each(homeCases)(
    'keeps the complete post-home user token for $name',
    ({ uri, expected }) => {
      const display = displayUri(uri);
      const analysis = analyzePath(uri);

      expect(display).toBe(expected);
      expect(display).not.toContain('lice');
      expect(displayUri(display)).toBe(display);
      expect(analysis.absolute).toBe(true);
      expect(analysis.parts).toEqual(
        expected === '' ? [] : expected.split('/'),
      );
      expect(analysis.parts.join('/')).not.toContain('lice');
    },
  );

  it.each([
    {
      name: 'encoded C1 CSI before home',
      uri: 'file:///%C2%9Bhome/victim/proj/login.feature',
    },
    {
      name: 'literal C1 CSI before home',
      uri: 'file:///\u009bhome/victim/proj/login.feature',
    },
    {
      name: 'encoded bare ESC before home',
      uri: 'file:///%1Bhome/victim/proj/login.feature',
    },
    {
      name: 'encoded ESC slash before home',
      uri: '%1B/home/victim/proj/login.feature',
    },
    {
      name: 'encoded bare ESC before file scheme',
      uri: '%1Bfile:///home/victim/proj/login.feature',
    },
    {
      name: 'encoded ESC CSI before file scheme',
      uri: '%1B%5Bfile:///home/victim/proj/login.feature',
    },
    {
      name: 'encoded CSI before drive letter',
      uri: '%1B[C:/Users/victim/proj/login.feature',
    },
    {
      name: 'encoded ESC CSI before home',
      uri: 'file:///%1B%5Bhome/victim/proj/login.feature',
    },
    {
      name: 'encoded C1 CSI before Users',
      uri: 'file:///%C2%9BUsers/victim/proj/login.feature',
    },
  ])('keeps $name token visible for de-homing', ({ uri }) => {
    const display = displayUri(uri);
    const analysis = analyzePath(uri);

    expect(display).toBe(TARGET);
    expect(display).not.toContain('victim');
    expect(displayUri(display)).toBe(display);
    expect(analysis.absolute).toBe(true);
    expect(analysis.parts).toEqual(['proj', 'login.feature']);
  });

  it('keeps standalone escape fragments and slash-bearing chains re-parse-stable', () => {
    expect(displayUri('/5%1B%2F7//e')).toBe('5/e');
    expect(displayUri('5/e')).toBe('5/e');
    expect(
      displayUri(`file:///home/${USER}/proj/%2F%1B%2F%07login.feature`),
    ).toBe(TARGET);

    for (const uri of [
      `/5%1B%2F7//e`,
      `file:///home/${USER}/proj/%2F%1B%2F%07login.feature`,
    ]) {
      const first = displayUri(uri);
      expect(first, uri).not.toContain(USER);
      expect(displayUri(first), uri).toBe(first);
    }
  });

  it.each([
    {
      name: 'encoded backslash ST split before login',
      uri: `file:///home/${USER}/proj/%5C%1B%5Clogin.feature`,
      expected: TARGET,
      parts: ['proj', 'login.feature'],
    },
    {
      name: 'double-encoded backslash after removed ST',
      uri: `file:///Users/${USER}/proj%1B%5C%255C/login.feature`,
      expected: TARGET,
      parts: ['proj', 'login.feature'],
    },
    {
      name: 'literal backslash and encoded OSC payload slash',
      uri: `file:///C:/Users/${USER}/proj/\\%1B%5D0%3Bx%2Fy%07login.feature`,
      expected: TARGET,
      parts: ['proj', 'login.feature'],
    },
    {
      name: 'leading slash span and encoded ST in localhost authority',
      uri: `${G}//localh%1B%5Cost/home/${USER}/proj/login.feature`,
      expected: TARGET,
      parts: ['proj', 'login.feature'],
    },
    {
      name: 'encoded NUL edge raw span excluded',
      uri: `file:///home/${USER}/proj/%00login.feature`,
      expected: TARGET,
      parts: ['proj', 'login.feature'],
    },
    {
      name: 'encoded NUL before literal separator raw span excluded',
      uri: `file:///home/${USER}/proj%00/login.feature`,
      expected: TARGET,
      parts: ['proj', 'login.feature'],
    },
    {
      name: 'relative interior encoded NUL excluded',
      uri: 'foo%00bar',
      expected: 'foobar',
      parts: [],
    },
  ])('exposes no removed raw span for $name', ({ uri, expected, parts }) => {
    const display = displayUri(uri);

    expect(display).toBe(expected);
    expect(display).not.toContain('%1B');
    expect(display).not.toContain('%00');
    expect(display).not.toContain('%5C');
    expect(displayUri(display)).toBe(display);
    expect(analyzePath(uri).parts).toEqual(parts);
  });

  it.each([
    {
      name: 'encoded NUL edge relative path',
      uri: 'file: %00ome',
      expected: 'ome',
    },
    {
      name: 'encoded tab edge relative path',
      uri: 'file: %09home',
      expected: 'home',
    },
  ])(
    'trims kept-character $name before both path and display',
    ({ uri, expected }) => {
      const display = displayUri(uri);
      const analysis = analyzePath(uri);

      expect(display).toBe(expected);
      expect(display).not.toContain('%');
      expect(displayUri(display)).toBe(display);
      expect(analysis).toEqual({
        absolute: false,
        path: expected,
        parts: [],
      });
    },
  );

  it.each([
    { name: 'encoded NUL after space', uri: '/ %00foo', expected: 'foo' },
    {
      name: 'encoded tab after space',
      uri: 'file:/// %09foo',
      expected: 'foo',
    },
  ])(
    'derives display edge offsets from trimmed kept characters for $name',
    ({ uri, expected }) => {
      const display = displayUri(uri);
      const analysis = analyzePath(uri);

      expect(display).toBe(expected);
      expect(displayUri(display)).toBe(display);
      expect(analysis.parts).toEqual([expected]);
      expect(analysis.path).not.toContain('%00');
      expect(analysis.path).not.toContain('%09');
    },
  );

  it.each([
    {
      name: 'dropped slash gap before double slash',
      uri: '/a//%1B%2F%07b',
    },
    {
      name: 'dropped OSC slash gap before double slash',
      uri: '/a//%1B%5D0%3Bx%2Fy%07b',
    },
  ])('excludes raw bytes of $name and stays idempotent', ({ uri }) => {
    const display = displayUri(uri);

    expect(display).toBe('a/b');
    expect(display).not.toContain('%1B');
    expect(display).not.toContain('%2F');
    expect(displayUri(display)).toBe(display);
    expect(analyzePath(uri).parts).toEqual(['a', 'b']);
  });

  const edgeControls = [
    ['NUL', '%00'],
    ['BEL', '%07'],
    ['SGR', '%1b[31m'],
    ['bidi', '%E2%80%AE'],
    ['BOM', '%EF%BB%BF'],
  ] as const;
  const edgeCases = edgeControls.flatMap(([label, control]) => [
    {
      name: `${label} at start of first segment`,
      uri: `file:///home/${USER}/${control}foo/bar/baz`,
      expected: 'foo/bar/baz',
    },
    {
      name: `${label} at start of middle segment`,
      uri: `file:///home/${USER}/a/${control}foo/login.feature`,
      expected: 'a/foo/login.feature',
    },
    {
      name: `${label} at start of last segment`,
      uri: `file:///home/${USER}/a/b/${control}foo`,
      expected: 'a/b/foo',
    },
    {
      name: `${label} at end of last segment`,
      uri: `file:///home/${USER}/a/b/foo${control}`,
      expected: 'a/b/foo',
    },
    {
      name: `${label} only-edge segment`,
      uri: `file:///home/${USER}/a/${control}/login.feature`,
      expected: 'a/login.feature',
    },
    {
      name: `${label} only-edge final segment`,
      uri: `file:///home/${USER}/a/${control}`,
      expected: 'a',
    },
  ]);

  it.each(edgeCases)(
    'excludes decoded removed edge bytes for $name',
    ({ uri, expected }) => {
      const display = displayUri(uri);

      expect(display).toBe(expected);
      expect(display).not.toContain('%');
      expect(displayUri(display)).toBe(display);
      expect(analyzePath(uri).parts).toEqual(expected.split('/'));
    },
  );

  const leadingGaps = [G, E, C, O, '%1B%5B3%2Fm'];
  const authorityTargets = [
    `file://${USER}@localhost/home/${USER}/proj/login.feature`,
    `//${USER}@localhost/home/${USER}/proj/login.feature`,
    `file://localhost/home/${USER}/proj/login.feature`,
    `%66ile://${USER}%40localhost/home/${USER}/proj/login.feature`,
    `%66ile://localhost/home/${USER}/proj/login.feature`,
  ];
  const leadingCases = leadingGaps.flatMap((gap) =>
    authorityTargets.map((target) => ({
      name: `${JSON.stringify(gap)} before ${target.slice(0, 18)}`,
      uri: `${gap}${target}`,
    })),
  );

  it.each(leadingCases)('guards the leading candidate for $name', ({ uri }) => {
    const display = displayUri(uri);
    const analysis = analyzePath(uri);

    expect(display).toBe(TARGET);
    expect(display).not.toContain(USER);
    expect(display).not.toContain('localhost');
    expect(displayUri(display)).toBe(display);
    expect(analysis.absolute).toBe(true);
    expect(analysis.parts).toEqual(['proj', 'login.feature']);
  });

  it('rebuilds per-unit maps so newly adjacent percent units decode consistently', () => {
    expect(displayUri('//%2%66ile:')).toBe('ile:');
    expect(displayUri('ile:')).toBe('ile:');
    expect(displayUri('//%2%66x')).toBe('x');
    expect(displayUri('x')).toBe('x');
    expect(analyzePath('//%2%66ile:').parts).toEqual(['ile:']);
    expect(analyzePath('//%2%66x').parts).toEqual(['x']);
  });

  it.each([
    {
      name: 'four-pass residual separator host',
      uri: 'file://%252525252F',
      expected: '%252525252F',
      parts: ['%252525252F'],
    },
    {
      name: 'direct residual separator input',
      uri: '%2F',
      expected: '',
      parts: [],
    },
    {
      name: 'more-than-four-pass residual separator host',
      uri: 'file://%2525252525252F',
      expected: '%2525252525252F',
      parts: ['%2525252525252F'],
    },
    {
      name: 'encoded-separator authority residual after localhost',
      uri: 'file://localhost%5C%252525252F',
      expected: '%252525252F',
      parts: ['%252525252F'],
    },
    {
      name: 'four-pass residual scheme host',
      uri: 'file://%2525252566ile:',
      expected: '%2525252566ile:',
      parts: ['%2525252566ile:'],
    },
    {
      name: 'more-than-four-pass residual scheme host',
      uri: 'file://%2525252525252566ile:',
      expected: '%2525252525252566ile:',
      parts: ['%2525252525252566ile:'],
    },
    {
      name: 'residual drive after encoded authority separator',
      uri: `file://localhost%5C%2525252543%3A/Users/${USER}/proj/login.feature`,
      expected: '%2525252543%3A/proj/login.feature',
      parts: ['%2525252543%3A', 'proj', 'login.feature'],
    },
    {
      name: 'relative four-pass residual input',
      uri: '%252525252F',
      expected: '%252525252F',
      parts: [],
    },
  ])(
    'keeps $name re-parse-stable across residual passes',
    ({ uri, expected, parts }) => {
      const display = displayUri(uri);
      const analysis = analyzePath(uri);

      expect(display).toBe(expected);
      expect(display).not.toContain(USER);
      expect(displayUri(display)).toBe(display);
      expect(analysis.parts).toEqual(parts);
    },
  );
});

describe('display URI eighth-round hardening regressions', () => {
  const GAP = '\u001b/\u0007';
  const ENC_GAP = '%1B%2F%07';
  const TARGET = 'proj/login.feature';

  it.each(
    [
      ['malformed CSI before ST', '%1B%5B%1B%5Cz'],
      ['encoded C1 CSI before ST', '%C2%9B%1B%5Cz'],
      ['literal malformed CSI before ST', '\u001b[\u001b\\z'],
      ['literal C1 CSI before ST', '\u009b\u001b\\z'],
      ['malformed CSI before encoded OSC slash', '%1B%5B%1B%5D0%3Bx%2Fy%07z'],
      ['malformed CSI before encoded CSI slash', '%1B%5B%1B%5B3%2Fmz'],
    ].flatMap(([name, token]) => [
      {
        name: `${name} inside home user`,
        uri: `file:///home/qw${token}/proj/login.feature`,
        expected: TARGET,
        parts: ['proj', 'login.feature'],
      },
      {
        name: `${name} home-only user`,
        uri: `file:///home/qw${token}`,
        expected: '',
        parts: [],
      },
    ]),
  )('does not leak a user fragment after $name', ({ uri, expected, parts }) => {
    const display = displayUri(uri);
    const analysis = analyzePath(uri);

    expect(display).toBe(expected);
    expect(display).not.toContain(USER);
    expect(display).not.toContain('qw');
    expect(displayUri(display)).toBe(display);
    expect(analysis.absolute).toBe(true);
    expect(analysis.parts).toEqual(parts);
  });

  const prefixVariants: [string, string][] = [
    ['literal ESC', '\u001b'],
    ['literal C1 CSI', '\u009b'],
    ['malformed CSI', '\u001b['],
  ];
  const encodedTokenCases = [
    (p: string) => `${p}%66ile://alice@localhost/home/alice/proj/login.feature`,
    (p: string) => `file:///${p}%68ome/alice/proj/login.feature`,
    (p: string) => `file:///${p}%55sers/alice/proj/login.feature`,
    (p: string) => `${p}%43:/Users/alice/proj/login.feature`,
    (p: string) => `${p}%2Fhome/alice/proj/login.feature`,
  ];

  it.each(
    prefixVariants.flatMap(([name, prefix]) =>
      encodedTokenCases.map((build, index) => ({
        name: `${name} before encoded token ${index + 1}`,
        uri: build(prefix),
      })),
    ),
  )('keeps the encoded token intact after $name', ({ uri }) => {
    const display = displayUri(uri);
    const analysis = analyzePath(uri);

    expect(display).toBe(TARGET);
    expect(display).not.toContain(USER);
    expect(display).not.toContain('localhost');
    expect(displayUri(display)).toBe(display);
    expect(analysis.absolute).toBe(true);
    expect(analysis.parts).toEqual(['proj', 'login.feature']);
    expect(analysis.parts.join('/')).not.toContain(USER);
  });

  it.each([
    {
      name: 'ESC-split bidi override bytes',
      uri: 'file:///home/alice/proj/%E2%1B%80%AE',
      expected: 'proj',
    },
    {
      name: 'LF-split bidi override bytes',
      uri: 'file:///home/alice/proj/%E2%0A%80%AE',
      expected: 'proj',
    },
    {
      name: 'CR-split bidi override bytes',
      uri: 'file:///home/alice/proj/%E2%0D%80%AE',
      expected: 'proj',
    },
    {
      name: 'encoded C1 split inside bidi bytes',
      uri: 'file:///home/alice/proj/%E2%80%C2%9B%AElogin.feature',
      expected: TARGET,
    },
    {
      name: 'LF-split malformed trailing escape at path end',
      uri: 'file:///home/alice/proj/%252F%%0AEe',
      expected: 'proj/%Ee',
    },
    {
      name: 'CR-split malformed trailing escape at path end',
      uri: 'file:///home/alice/proj/%252F%%0DEe',
      expected: 'proj/%Ee',
    },
  ])('keeps $name idempotent without removed raw gaps', ({ uri, expected }) => {
    const display = displayUri(uri);
    const analysis = analyzePath(uri);

    expect(display).toBe(expected);
    expect(display).not.toContain(USER);
    expect(display).not.toContain('%1B');
    expect(display).not.toContain('%0A');
    expect(display).not.toContain('%0D');
    expect(displayUri(display)).toBe(display);
    expect(analysis.absolute).toBe(true);
    expect(analysis.parts).toEqual(expected.split('/'));
  });

  it.each([
    {
      name: 'encoded ESC at authority at sign',
      uri: 'file://alice%1B@localhost/x',
      expected: 'x',
    },
    {
      name: 'literal ESC at authority at sign',
      uri: 'file://alice\u001b@localhost/x',
      expected: 'x',
    },
    {
      name: 'literal C1 CSI at authority at sign',
      uri: 'file://alice\u009b@localhost/x',
      expected: 'x',
    },
    {
      name: 'encoded C1 CSI at authority at sign',
      uri: 'file://alice%C2%9B@localhost/x',
      expected: 'x',
    },
    {
      name: 'encoded slash escape before authority at sign',
      uri: 'file://alice%1B%2F@localhost/x',
      expected: 'x',
    },
    {
      name: 'encoded OSC at sign unterminated',
      uri: 'file://alice%1B%5D@localhost/x',
      expected: '',
    },
    {
      name: 'literal OSC at sign unterminated',
      uri: 'file://alice\u001b]@localhost/x',
      expected: '',
    },
    {
      name: 'encoded OSC payload at sign terminated',
      uri: 'file://alice%1B]0;@%07localhost/x',
      expected: 'x',
    },
    {
      name: 'literal OSC payload at sign terminated',
      uri: 'file://alice\u001b]0;@\u0007localhost/x',
      expected: 'x',
    },
    {
      name: 'encoded ESC authority at sign before home path',
      uri: 'file://alice%1B@localhost/home/alice/proj/login.feature',
      expected: TARGET,
    },
    {
      name: 'encoded OSC at-sign userinfo before home path',
      uri: 'file://alice%1B]0;@%07localhost/home/alice/proj/login.feature',
      expected: TARGET,
    },
    {
      name: 'literal OSC at-sign userinfo before home path',
      uri: 'file://alice\u001b]0;@\u0007localhost/home/alice/proj/login.feature',
      expected: TARGET,
    },
  ])(
    'drops authority userinfo for $name and stays idempotent',
    ({ uri, expected }) => {
      const display = displayUri(uri);
      const analysis = analyzePath(uri);

      expect(display).toBe(expected);
      expect(display).not.toContain(USER);
      expect(display).not.toContain('localhost');
      expect(displayUri(display)).toBe(display);
      expect(analysis.absolute).toBe(true);
      expect(analysis.parts).toEqual(
        expected === '' ? [] : expected.split('/'),
      );
    },
  );

  it.each([
    {
      name: 'encoded control between UTF-8 bytes',
      uri: 'file:///home/alice/proj/%C3%07%A9login.feature',
      expected: 'proj/\u00e9login.feature',
    },
    {
      name: 'SGR escape between UTF-8 bytes',
      uri: 'file:///home/alice/proj/%C3%1B%5B31m%A9login.feature',
      expected: 'proj/\u00e9login.feature',
    },
    {
      name: 'literal control between UTF-8 bytes',
      uri: 'file:///home/alice/proj/%C3\u0007%A9login.feature',
      expected: 'proj/%C3%A9login.feature',
    },
  ])(
    'excludes removed raw gaps from decoded UTF-8 chunks for $name',
    ({ uri, expected }) => {
      const display = displayUri(uri);
      const analysis = analyzePath(uri);

      expect(display).toBe(expected);
      expect(display).not.toContain('%07');
      expect(display).not.toContain('%1B');
      expect(displayUri(display)).toBe(display);
      expect(analysis.path).not.toContain('%07');
      expect(analysis.path).not.toContain('%1B');
      expect(analysis.parts).toEqual(expected.split('/'));
    },
  );

  it.each([
    {
      name: 'encoded C2/ESC/9B home fragment',
      uri: 'a%C2%1B%9Bb',
      expected: 'a',
    },
    {
      name: 'encoded E2/ESC/80/AE path fragment',
      uri: 'a%E2%1B%80%AEb',
      expected: 'ab',
    },
    {
      name: 'home path with encoded C2/ESC/9B',
      uri: 'file:///home/alice/proj/%C2%1B%9Blogin.feature',
      expected: 'proj/ogin.feature',
    },
  ])(
    'does not re-emit removed bytes across non-contiguous raw units for $name',
    ({ uri, expected }) => {
      const display = displayUri(uri);

      expect(display).toBe(expected);
      expect(display).not.toContain('%1B');
      expect(display).not.toContain('%C2%9B');
      expect(displayUri(display)).toBe(display);
    },
  );

  it.each([
    {
      name: 'encoded home user composition',
      uri: `file:///home${ENC_GAP}a${ENC_GAP}lice/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'literal home user composition',
      uri: `file:///home${GAP}a${GAP}lice/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'Windows Users user composition',
      uri: `file:///Users${ENC_GAP}a${ENC_GAP}lice/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'drive Users user composition',
      uri: `C:/Users${ENC_GAP}a${ENC_GAP}lice/proj/login.feature`,
      expected: TARGET,
    },
    {
      name: 'UNC Users user composition',
      uri: `//server/Users${ENC_GAP}a${ENC_GAP}lice/proj/login.feature`,
      expected: 'server/proj/login.feature',
    },
    {
      name: 'authority home user composition',
      uri: `file://localhost${ENC_GAP}home${ENC_GAP}a${ENC_GAP}lice/proj/login.feature`,
      expected: TARGET,
    },
  ])(
    'drops the complete post-home user token for $name',
    ({ uri, expected }) => {
      const display = displayUri(uri);
      const analysis = analyzePath(uri);

      expect(display).toBe(expected);
      expect(display).not.toContain('lice');
      expect(displayUri(display)).toBe(display);
      expect(analysis.absolute).toBe(true);
      expect(analysis.parts).toEqual(expected.split('/'));
      expect(analysis.parts.join('/')).not.toContain('lice');
    },
  );

  it.each(
    [
      {
        name: 'gap before login file',
        base: 'file:///home',
        suffix: 'login.feature',
        expected: '',
      },
      {
        name: 'gap before project path',
        base: 'file:///home',
        suffix: 'proj/login.feature',
        expected: 'login.feature',
      },
      {
        name: 'Users gap before project path',
        base: 'file:///Users',
        suffix: 'proj/login.feature',
        expected: 'login.feature',
      },
      {
        name: 'drive Users gap before project path',
        base: 'C:/Users',
        suffix: 'proj/login.feature',
        expected: 'login.feature',
      },
      {
        name: 'UNC Users gap before login file',
        base: '//server/Users',
        suffix: 'login.feature',
        expected: 'server',
      },
      {
        name: 'UNC Users gap before project path',
        base: '//server/Users',
        suffix: 'proj/login.feature',
        expected: 'server/login.feature',
      },
      {
        name: 'authority Users gap before project path',
        base: 'file://localhost/Users',
        suffix: 'proj/login.feature',
        expected: 'login.feature',
      },
    ].flatMap((entry) => [
      { ...entry, uri: `${entry.base}/alice${ENC_GAP}${entry.suffix}` },
      { ...entry, uri: `${entry.base}/alice${GAP}${entry.suffix}` },
    ]),
  )('over-drops the post-home boundary gap for $name', ({ uri, expected }) => {
    const display = displayUri(uri);
    const analysis = analyzePath(uri);

    expect(display).toBe(expected);
    expect(display).not.toContain(USER);
    expect(displayUri(display)).toBe(display);
    expect(analysis.absolute).toBe(true);
    expect(analysis.parts).toEqual(expected === '' ? [] : expected.split('/'));
  });

  it.each(
    ['a', 'al', 'ali', 'alic'].flatMap((prefix) => {
      const suffix = USER.slice(prefix.length);
      return [
        {
          name: `internal user split ${prefix}/${suffix} with path`,
          uri: `file:///home/${prefix}${ENC_GAP}${suffix}/proj/login.feature`,
          expected: TARGET,
        },
        {
          name: `internal user split ${prefix}/${suffix} home-only`,
          uri: `file:///home/${prefix}${ENC_GAP}${suffix}`,
          expected: '',
        },
      ];
    }),
  )('does not leak a suffix for $name', ({ uri, expected }) => {
    const display = displayUri(uri);
    const analysis = analyzePath(uri);

    expect(display).toBe(expected);
    expect(display).not.toContain(USER);
    expect(display).not.toContain('lice');
    expect(displayUri(display)).toBe(display);
    expect(analysis.absolute).toBe(true);
    expect(analysis.parts).toEqual(expected === '' ? [] : expected.split('/'));
  });

  it.each([
    {
      name: 'depth-5 residual file colon host',
      uri: 'file://localhost%5Cfile%252525253Abar/a/b',
      expected: 'file%252525253Abar/a/b',
    },
    {
      name: 'depth-5 residual drive colon host',
      uri: 'file://localhost%5CC%252525253A/Users/alice/proj/login.feature',
      expected: 'C%252525253A/proj/login.feature',
    },
  ])(
    'keeps $name re-parse-stable after residual decoding',
    ({ uri, expected }) => {
      const display = displayUri(uri);
      const analysis = analyzePath(uri);

      expect(display).toBe(expected);
      expect(display).not.toContain(USER);
      expect(displayUri(display)).toBe(display);
      expect(analysis.parts).toEqual(expected.split('/'));
    },
  );
});

describe('display URI ninth-round hardening regressions', () => {
  const GAP = '\u001b/\u0007';
  const ENC_GAP = '%1B%2F%07';
  const TARGET = 'proj/login.feature';

  it.each([
    {
      name: 'encoded gap splits alice before smith',
      uri: 'file:///home/alice%1B%2F%07smith/proj/login.feature',
      expected: TARGET,
      hidden: ['smith'],
    },
    {
      name: 'encoded gap splits dot name before suffix',
      uri: 'file:///home/a%1B%2F%07lice.smith/proj/login.feature',
      expected: TARGET,
      hidden: ['lice.smith', 'smith'],
    },
    {
      name: 'encoded gap splits home-only dot name',
      uri: 'file:///home/b%1B%2F%07ob.txt',
      expected: '',
      hidden: ['ob.txt', 'ob'],
    },
    {
      name: 'encoded gap splits dotted home name before path',
      uri: 'file:///home/a%1B%2F%07lice.txt/proj/login.feature',
      expected: TARGET,
      hidden: ['lice.txt', 'txt'],
    },
    {
      name: 'two literal gaps split name into three',
      uri: 'file:///home/abc\u001b/\u0007de\u001b/\u0007fgh/proj/login.feature',
      expected: TARGET,
      hidden: ['fgh', 'abc'],
    },
    {
      name: 'literal gap splits username before dot suffix',
      uri: 'file:///home/alice\u001b/\u0007smith.jones/proj/login.feature',
      expected: TARGET,
      hidden: ['smith.jones', 'jones'],
    },
    {
      name: 'encoded gap splits jennefer before fer',
      uri: 'file:///home/jenne%1B%2F%07fer/proj/login.feature',
      expected: TARGET,
      hidden: ['fer', 'jenne'],
    },
    {
      name: 'encoded gap splits jennefer home-only',
      uri: 'file:///home/jenne%1B%2F%07fer',
      expected: '',
      hidden: ['fer', 'jenne'],
    },
    {
      name: 'literal gap splits dot suffix home-only',
      uri: 'file:///home/alice\u001b/\u0007smith.jones',
      expected: '',
      hidden: ['smith.jones', 'jones'],
    },
    {
      name: 'two encoded/literal gaps split name home-only',
      uri: 'file:///home/al%1B%2F%07ice\x1b/\u0007smith',
      expected: '',
      hidden: ['ice', 'smith'],
    },
  ])('drops post-home user tokens for $name', ({ uri, expected, hidden }) => {
    const display = displayUri(uri);
    const analysis = analyzePath(uri);

    expect(display).toBe(expected);
    expect(displayUri(display)).toBe(display);
    expect(analysis.absolute).toBe(true);
    expect(analysis.parts).toEqual(expected === '' ? [] : expected.split('/'));
    for (const part of hidden) expect(display).not.toContain(part);
  });

  it('drops every post-home split username of length 6-12 at every gap position', () => {
    for (let len = 6; len <= 12; len += 1) {
      const name = 'abcdefghijkl'.slice(0, len);
      for (const gap of [GAP, ENC_GAP]) {
        for (let at = 0; at <= len; at += 1) {
          const split = `${name.slice(0, at)}${gap}${name.slice(at)}`;
          for (const [suffix, expected] of [
            ['', ''],
            ['/proj/login.feature', TARGET],
          ] as const) {
            const uri = `file:///home/${split}${suffix}`;
            const display = displayUri(uri);
            const analysis = analyzePath(uri);

            expect(display, uri).toBe(expected);
            expect(displayUri(display), uri).toBe(display);
            expect(analysis.absolute, uri).toBe(true);
            expect(analysis.parts, uri).toEqual(
              expected === '' ? [] : expected.split('/'),
            );
          }
        }
      }
    }
  });

  it.each([
    {
      name: 'home',
      homeOnly: (split: string) => `file:///home/${split}`,
      withPath: (split: string) => `file:///home/${split}/proj/login.feature`,
      emptyExpected: '',
      pathExpected: TARGET,
    },
    {
      name: 'Users',
      homeOnly: (split: string) => `file:///Users/${split}`,
      withPath: (split: string) => `file:///Users/${split}/proj/login.feature`,
      emptyExpected: '',
      pathExpected: TARGET,
    },
    {
      name: 'drive Users',
      homeOnly: (split: string) => `C:/Users/${split}`,
      withPath: (split: string) => `C:/Users/${split}/proj/login.feature`,
      emptyExpected: '',
      pathExpected: TARGET,
    },
    {
      name: 'UNC Users',
      homeOnly: (split: string) => `//server/Users/${split}`,
      withPath: (split: string) => `//server/Users/${split}/proj/login.feature`,
      emptyExpected: 'server',
      pathExpected: 'server/proj/login.feature',
    },
    {
      name: 'authority Users',
      homeOnly: (split: string) => `file://localhost/Users/${split}`,
      withPath: (split: string) =>
        `file://localhost/Users/${split}/proj/login.feature`,
      emptyExpected: '',
      pathExpected: TARGET,
    },
  ])(
    'over-drops post-home splits across $name contexts',
    ({ homeOnly, withPath, emptyExpected, pathExpected }) => {
      for (const split of [
        `alice${GAP}smith`,
        `alice${ENC_GAP}smith`,
        `alice${ENC_GAP}smith.jones`,
        `b${ENC_GAP}ob.txt`,
      ]) {
        for (const [uri, expected] of [
          [homeOnly(split), emptyExpected],
          [withPath(split), pathExpected],
        ] as const) {
          const display = displayUri(uri);
          const analysis = analyzePath(uri);

          expect(display, uri).toBe(expected);
          expect(display, uri).not.toContain('smith');
          expect(display, uri).not.toContain('lice');
          expect(displayUri(display), uri).toBe(display);
          expect(analysis.absolute, uri).toBe(true);
          expect(analysis.parts, uri).toEqual(
            expected === '' ? [] : expected.split('/'),
          );
        }
      }
    },
  );

  const prefixVariants: [string, string][] = [
    ['literal ESC', '\u001b'],
    ['literal C1 CSI', '\u009b'],
    ['literal malformed CSI', '\u001b['],
    ['encoded ESC', '%1B'],
    ['encoded C1 CSI', '%C2%9B'],
    ['encoded malformed CSI', '%1B%5B'],
  ];
  const mixedTokenCases: [string, (p: string) => string][] = [
    ['h%6fme', (p) => `file:///${p}h%6fme/alice/proj/login.feature`],
    ['U%73ers', (p) => `file:///${p}U%73ers/alice/proj/login.feature`],
    [
      'D%6f%63uments%20and%20Settings',
      (p) =>
        `file:///${p}D%6f%63uments%20and%20Settings/alice/proj/login.feature`,
    ],
    [
      'f%69le:',
      (p) => `${p}f%69le://alice@localhost/home/alice/proj/login.feature`,
    ],
    ['C%3A/', (p) => `${p}C%3A/Users/alice/proj/login.feature`],
  ];

  it.each(
    prefixVariants.flatMap(([prefixName, prefix]) =>
      mixedTokenCases.map(([tokenName, build]) => ({
        name: `${prefixName} before ${tokenName}`,
        uri: build(prefix),
      })),
    ),
  )('keeps the mixed literal/percent token intact after $name', ({ uri }) => {
    const display = displayUri(uri);
    const analysis = analyzePath(uri);

    expect(display).toBe(TARGET);
    expect(display).not.toContain(USER);
    expect(display).not.toContain('localhost');
    expect(displayUri(display)).toBe(display);
    expect(analysis.absolute).toBe(true);
    expect(analysis.parts).toEqual(['proj', 'login.feature']);
  });

  it.each([
    {
      name: 'encoded control joins single-byte escapes across a raw gap',
      uri: 'file:///home/alice/proj/%25%07%34%31login.feature',
      expected: 'proj/Alogin.feature',
      absolute: true,
      parts: ['proj', 'Alogin.feature'],
      forbidden: ['%07', '%25', '%1B'],
    },
    {
      name: 'literal control joins single-byte escapes across a raw gap',
      uri: 'file:///home/alice/proj/%25\u0007%34%31login.feature',
      expected: 'proj/%25%34%31login.feature',
      absolute: true,
      parts: ['proj', '%25%34%31login.feature'],
      forbidden: ['\u0007', '%07', '%1B'],
    },
    {
      name: 'relative single-byte escapes across a raw gap',
      uri: 'proj/%25%07%34%31',
      expected: 'proj/A',
      absolute: false,
      parts: [],
      forbidden: ['%07', '%25', '%1B'],
    },
    {
      name: 'removed OSC payload joins single-byte escapes safely',
      uri: 'file:///home/bob/proj/%25%1B]0;/home/alice%07%34%31login.feature',
      expected: 'proj/Alogin.feature',
      absolute: true,
      parts: ['proj', 'Alogin.feature'],
      forbidden: ['%07', '%25', '%1B', '/home/alice'],
    },
  ])(
    'excludes non-contiguous single-byte raw spans for $name',
    ({ uri, expected, absolute, parts, forbidden }) => {
      const display = displayUri(uri);
      const analysis = analyzePath(uri);

      expect(display).toBe(expected);
      for (const value of forbidden) {
        expect(display).not.toContain(value);
        expect(analysis.path).not.toContain(value);
        for (const part of analysis.parts) expect(part).not.toContain(value);
      }
      expect(displayUri(display)).toBe(display);
      expect(analysis.absolute).toBe(absolute);
      expect(analysis.parts).toEqual(parts);
    },
  );

  it.each([
    {
      name: 'encoded letter',
      literal: 'file://alice\u001b]0;@\u0007localhost/%78',
      encoded: 'file://alice%1B%5D0%3B@%07localhost/%78',
      expected: '%78',
      parts: ['%78'],
      path: '//alice@localhost/%78',
    },
    {
      name: 'home path with encoded letter',
      literal:
        'file://alice\u001b]0;@\u0007localhost/home/alice/proj/%6Cogin.feature',
      encoded:
        'file://alice%1B%5D0%3B@%07localhost/home/alice/proj/%6Cogin.feature',
      expected: 'proj/%6Cogin.feature',
      parts: ['proj', '%6Cogin.feature'],
      path: '//alice@localhost/home/alice/proj/%6Cogin.feature',
    },
    {
      name: 'multiple literal @ gaps',
      literal:
        'file://alice\u001b]0;@\u0007x\u001b]0;@\u0007x\u001b]0;@\u0007localhost/home/alice/proj/%45nc/login.feature',
      encoded:
        'file://alice%1B%5D0%3B@%07x%1B%5D0%3B@%07x%1B%5D0%3B@%07localhost/home/alice/proj/%45nc/login.feature',
      expected: 'proj/%45nc/login.feature',
      parts: ['proj', '%45nc', 'login.feature'],
      path: '//alice@x@x@localhost/home/alice/proj/%45nc/login.feature',
    },
    {
      name: 'UTF-8 percent escape after literal @ gap',
      literal:
        'file://alice\u001b]0;@\u0007localhost/home/alice/proj/caf%C3%A9.feature',
      encoded:
        'file://alice%1B%5D0%3B@%07localhost/home/alice/proj/caf%C3%A9.feature',
      expected: 'proj/caf%C3%A9.feature',
      parts: ['proj', 'caf%C3%A9.feature'],
      path: '//alice@localhost/home/alice/proj/caf%C3%A9.feature',
    },
    {
      name: 'encoded space after literal @ gap',
      literal:
        'file://alice\u001b]0;@\u0007localhost/home/alice/proj/a%20b/login.feature',
      encoded:
        'file://alice%1B%5D0%3B@%07localhost/home/alice/proj/a%20b/login.feature',
      expected: 'proj/a%20b/login.feature',
      parts: ['proj', 'a%20b', 'login.feature'],
      path: '//alice@localhost/home/alice/proj/a%20b/login.feature',
    },
  ])(
    'keeps literal-base synthetic authority @ aligned for $name',
    ({ literal, encoded, expected, parts, path }) => {
      for (const uri of [literal, encoded]) {
        const display = displayUri(uri);
        const analysis = analyzePath(uri);

        expect(display, uri).toBe(expected);
        expect(display, uri).not.toContain(USER);
        expect(display, uri).not.toContain('@');
        expect(display, uri).not.toContain('localhost');
        expect(displayUri(display), uri).toBe(display);
        expect(analysis.absolute, uri).toBe(true);
        expect(analysis.parts, uri).toEqual(parts);
        expect(analysis.path, uri).toBe(path);
      }
    },
  );

  it.each([
    {
      name: 'authority remainder %41',
      uri: 'file://localhost%5Cfile%2525252541bar/a/b',
      expected: 'file%2525252541bar/a/b',
      parts: ['file%2525252541bar', 'a', 'b'],
      absolute: true,
    },
    {
      name: 'authority remainder %FF',
      uri: 'file://localhost%5Cfile%25252525FFbar/a/b',
      expected: 'file%25252525FFbar/a/b',
      parts: ['file%25252525FFbar', 'a', 'b'],
      absolute: true,
    },
    {
      name: 'authority remainder %C3',
      uri: 'file://localhost%5Cfile%25252525C3bar/a/b',
      expected: 'file%25252525C3bar/a/b',
      parts: ['file%25252525C3bar', 'a', 'b'],
      absolute: true,
    },
    {
      name: 'authority scheme-like remainder',
      uri: 'file://localhost%5C%2525252566ile:x/a',
      expected: '%2525252566ile:x/a',
      parts: ['%2525252566ile:x', 'a'],
      absolute: true,
    },
    {
      name: 'authority drive-like remainder',
      uri: 'file://localhost%5C%2525252543%3A/Users/alice/proj/login.feature',
      expected: '%2525252543%3A/proj/login.feature',
      parts: ['%2525252543%3A', 'proj', 'login.feature'],
      absolute: true,
    },
    {
      name: 'relative depth-5 residual',
      uri: '%2525252541bar/a/b',
      expected: '%2525252541bar/a/b',
      parts: [],
      absolute: false,
    },
    {
      name: 'authority host depth-5 residual',
      uri: 'file://%2525252541host/a/b',
      expected: '%2525252541host/a/b',
      parts: ['%2525252541host', 'a', 'b'],
      absolute: true,
    },
  ])(
    'emits kept raw spans for $name after the four-pass cap',
    ({ uri, expected, parts, absolute }) => {
      const display = displayUri(uri);
      const analysis = analyzePath(uri);

      expect(display).toBe(expected);
      expect(display).not.toContain(USER);
      expect(displayUri(display)).toBe(display);
      expect(analysis.absolute).toBe(absolute);
      expect(analysis.parts).toEqual(parts);
    },
  );

  it('keeps ordinary display URIs unchanged after the hardening fixes', () => {
    expect(displayUri('file:///home/alice/proj/login.feature')).toBe(TARGET);
    expect(
      displayUri('file://server/share/home/alice/proj/login.feature'),
    ).toBe('share/proj/login.feature');
    expect(displayUri('/srv/home/alice/proj/login.feature')).toBe(
      'srv/proj/login.feature',
    );
    expect(displayUri('features/login.feature')).toBe('features/login.feature');
  });
});

describe('display URI tenth-round hardening regressions', () => {
  const TARGET = 'proj/login.feature';

  it.each([
    {
      name: 'literal ESC nested home rest',
      uri: `file:///\u001bh%256fme/${USER}/proj/login.feature`,
    },
    {
      name: 'encoded ESC nested home rest',
      uri: `file:///%1Bh%25256fme/${USER}/proj/login.feature`,
    },
    {
      name: 'parameterized CSI nested home rest',
      uri: `file:///\u001b[0h%256fme/${USER}/proj/login.feature`,
    },
    {
      name: 'C1 CSI nested home rest',
      uri: `file:///\u009bh%256fme/${USER}/proj/login.feature`,
    },
    {
      name: 'literal ESC nested Users rest',
      uri: `file:///\u001bU%2573ers/${USER}/proj/login.feature`,
    },
    {
      name: 'literal ESC nested Documents rest',
      uri: `file:///\u001bD%256f%2563uments%2520and%2520Settings/${USER}/proj/login.feature`,
    },
    {
      name: 'literal ESC nested file scheme rest',
      uri: `\u001bf%2569le://${USER}@localhost/home/${USER}/proj/login.feature`,
    },
    {
      name: 'literal ESC nested drive colon rest',
      uri: `\u001bC%253A/Users/${USER}/proj/login.feature`,
    },
  ])('keeps the nested $name token intact', ({ uri }) => {
    const display = displayUri(uri);
    const analysis = analyzePath(uri);

    expect(display).toBe(TARGET);
    expect(display).not.toContain(USER);
    expect(displayUri(display)).toBe(display);
    expect(analysis.absolute).toBe(true);
    expect(analysis.parts).toEqual(['proj', 'login.feature']);
    expect(analysis.parts.join('/')).not.toContain(USER);
  });

  const nestedPrefixes: [string, string][] = [
    ['literal ESC', '\u001b'],
    ['encoded ESC', '%1B'],
    ['literal C1 CSI', '\u009b'],
    ['encoded C1 CSI', '%C2%9B'],
    ['literal malformed CSI', '\u001b['],
    ['encoded malformed CSI', '%1B%5B'],
  ];
  const nestedTokens: [string, (prefix: string) => string][] = [
    [
      'file scheme',
      (p) => `${p}f%2569le://${USER}@localhost/home/${USER}/proj/login.feature`,
    ],
    [
      'deep file scheme',
      (p) =>
        `${p}f%25252569le://${USER}@localhost/home/${USER}/proj/login.feature`,
    ],
    ['drive colon', (p) => `${p}C%253A/Users/${USER}/proj/login.feature`],
    [
      'drive colon and separator',
      (p) => `${p}C%253A%252FUsers/${USER}/proj/login.feature`,
    ],
    ['Users', (p) => `file:///${p}U%2573ers/${USER}/proj/login.feature`],
    ['home', (p) => `file:///${p}h%256fme/${USER}/proj/login.feature`],
    ['deep home', (p) => `file:///${p}h%25256fme/${USER}/proj/login.feature`],
    [
      'Documents and Settings',
      (p) =>
        `file:///${p}D%256f%2563uments%2520and%2520Settings/${USER}/proj/login.feature`,
    ],
  ];

  it.each(
    nestedPrefixes.flatMap(([prefixName, prefix]) =>
      nestedTokens.map(([tokenName, build]) => ({
        name: `${prefixName} before nested ${tokenName}`,
        uri: build(prefix),
      })),
    ),
  )('keeps the nested mixed token intact after $name', ({ uri }) => {
    const display = displayUri(uri);
    const analysis = analyzePath(uri);

    expect(display).toBe(TARGET);
    expect(display).not.toContain(USER);
    expect(displayUri(display)).toBe(display);
    expect(analysis.absolute).toBe(true);
    expect(analysis.parts).toEqual(['proj', 'login.feature']);
    expect(analysis.parts.join('/')).not.toContain(USER);
  });

  it.each([
    {
      name: 'encoded SUB colon lookalike',
      uri: `\u001bA%1A/Users/${USER}/proj/login.feature`,
    },
    {
      name: 'literal SUB colon lookalike',
      uri: `\u001bA\u001a/Users/${USER}/proj/login.feature`,
    },
    {
      name: 'lowercase encoded SUB colon lookalike',
      uri: `\u001bA%1a/Users/${USER}/proj/login.feature`,
    },
    {
      name: 'encoded NUL space lookalike',
      uri: `\u001bA%00/Users/${USER}/proj/login.feature`,
    },
    {
      name: 'literal NUL space lookalike',
      uri: `\u001bA\u0000/Users/${USER}/proj/login.feature`,
    },
  ])('does not fold non-ASCII $name into a token', ({ uri }) => {
    const display = displayUri(uri);
    const analysis = analyzePath(uri);

    expect(display).toBe(TARGET);
    expect(display).not.toContain(USER);
    expect(displayUri(display)).toBe(display);
    expect(analysis.absolute).toBe(true);
    expect(analysis.parts).toEqual(['proj', 'login.feature']);
  });

  it.each([
    {
      name: 'literal colon and encoded backslash',
      uri: `\u001bC:%5CUsers/${USER}/proj/login.feature`,
    },
    {
      name: 'encoded colon and encoded slash',
      uri: `\u001bC%3A%2FUsers/${USER}/proj/login.feature`,
    },
    {
      name: 'encoded colon and encoded backslash',
      uri: `\u001bC%3A%5CUsers/${USER}/proj/login.feature`,
    },
    {
      name: 'nested encoded colon and literal separator',
      uri: `\u001bC%253A/Users/${USER}/proj/login.feature`,
    },
    {
      name: 'nested encoded colon and encoded separator',
      uri: `\u001bC%253A%252FUsers/${USER}/proj/login.feature`,
    },
    {
      name: 'file prefix before encoded drive colon and slash',
      uri: `file:///\u001bC%3A%2FUsers/${USER}/proj/login.feature`,
    },
    {
      name: 'file prefix before literal colon and encoded backslash',
      uri: `file:///\u001bC:%5CUsers/${USER}/proj/login.feature`,
    },
    {
      name: 'file prefix before nested encoded drive colon',
      uri: `file:///\u001bC%253A/Users/${USER}/proj/login.feature`,
    },
    {
      name: 'plain encoded drive colon and slash',
      uri: `C%3A%2FUsers/${USER}/proj/login.feature`,
    },
  ])('recognizes the encoded drive token for $name', ({ uri }) => {
    const display = displayUri(uri);
    const analysis = analyzePath(uri);

    expect(display).toBe(TARGET);
    expect(display).not.toContain(USER);
    expect(displayUri(display)).toBe(display);
    expect(analysis.absolute).toBe(true);
    expect(analysis.parts).toEqual(['proj', 'login.feature']);
  });

  it.each([
    {
      name: 'SGR final m before encoded drive colon and slash',
      uri: 'a\u001b[0m%3A/x',
      expected: 'x',
      parts: ['x'],
      absolute: true,
      userUri: `a\u001b[0m%3A/home/${USER}/proj/login.feature`,
      userExpected: TARGET,
      userParts: ['proj', 'login.feature'],
      userAbsolute: true,
    },
    {
      name: 'SGR final m before literal drive colon and slash',
      uri: 'a\u001b[0m:/x',
      expected: 'x',
      parts: ['x'],
      absolute: true,
      userUri: `a\u001b[0m:/home/${USER}/proj/login.feature`,
      userExpected: TARGET,
      userParts: ['proj', 'login.feature'],
      userAbsolute: true,
    },
    {
      name: 'SGR final m before literal drive colon and double slash',
      uri: 'a\u001b[0m://host/path',
      expected: 'host/path',
      parts: ['host', 'path'],
      absolute: true,
      userUri: `a\u001b[0m://host/home/${USER}/proj/login.feature`,
      userExpected: 'host/proj/login.feature',
      userParts: ['host', 'proj', 'login.feature'],
      userAbsolute: true,
    },
    {
      name: 'CSI final f before encoded file scheme rest',
      uri: `\u001b[0f%69le:/home/${USER}/proj/login.feature`,
      expected: TARGET,
      parts: ['proj', 'login.feature'],
      absolute: true,
      userUri: `\u001b[0f%69le:/home/${USER}/proj/login.feature`,
      userExpected: TARGET,
      userParts: ['proj', 'login.feature'],
      userAbsolute: true,
    },
    {
      name: 'CSI final f before encoded file scheme rest after file prefix',
      uri: `file:///\u001b[0f%69le:/home/${USER}/proj/login.feature`,
      expected: TARGET,
      parts: ['proj', 'login.feature'],
      absolute: true,
      userUri: `file:///\u001b[0f%69le:/home/${USER}/proj/login.feature`,
      userExpected: TARGET,
      userParts: ['proj', 'login.feature'],
      userAbsolute: true,
    },
    {
      name: 'CSI final f before literal drive colon and double slash',
      uri: 'a\u001b[0f://host/path',
      expected: 'host/path',
      parts: ['host', 'path'],
      absolute: true,
      userUri: `a\u001b[0f://host/home/${USER}/proj/login.feature`,
      userExpected: 'host/proj/login.feature',
      userParts: ['host', 'proj', 'login.feature'],
      userAbsolute: true,
    },
    {
      name: 'CSI final h before encoded home rest',
      uri: 'file:///\u001b[0h%6fme/x',
      expected: '',
      parts: [],
      absolute: true,
      userUri: `file:///\u001b[0h%6fme/${USER}/proj/login.feature`,
      userExpected: TARGET,
      userParts: ['proj', 'login.feature'],
      userAbsolute: true,
    },
    {
      name: 'CSI final h before literal drive colon and slash',
      uri: 'a\u001b[0h:/x',
      expected: 'x',
      parts: ['x'],
      absolute: true,
      userUri: `a\u001b[0h:/home/${USER}/proj/login.feature`,
      userExpected: TARGET,
      userParts: ['proj', 'login.feature'],
      userAbsolute: true,
    },
    {
      name: 'CSI final C before encoded drive colon and slash',
      uri: `file:///\u001b[0C%3A/Users/${USER}/proj/login.feature`,
      expected: TARGET,
      parts: ['proj', 'login.feature'],
      absolute: true,
      userUri: `file:///\u001b[0C%3A/Users/${USER}/proj/login.feature`,
      userExpected: TARGET,
      userParts: ['proj', 'login.feature'],
      userAbsolute: true,
    },
    {
      name: 'CSI final C before literal drive colon and slash',
      uri: `a\u001b[0C:/Users/${USER}/proj/login.feature`,
      expected: TARGET,
      parts: ['proj', 'login.feature'],
      absolute: true,
      userUri: `a\u001b[0C:/Users/${USER}/proj/login.feature`,
      userExpected: TARGET,
      userParts: ['proj', 'login.feature'],
      userAbsolute: true,
    },
    {
      name: 'CSI final U before single-layer encoded Users rest',
      uri: `file:///\u001b[0U%73ers/${USER}/proj/login.feature`,
      expected: TARGET,
      parts: ['proj', 'login.feature'],
      absolute: true,
      userUri: `file:///\u001b[0U%73ers/${USER}/proj/login.feature`,
      userExpected: TARGET,
      userParts: ['proj', 'login.feature'],
      userAbsolute: true,
    },
    {
      name: 'CSI final D before single-layer encoded Documents rest',
      uri: `file:///\u001b[0D%6f%63uments%20and%20Settings/${USER}/proj/login.feature`,
      expected: TARGET,
      parts: ['proj', 'login.feature'],
      absolute: true,
      userUri: `file:///\u001b[0D%6f%63uments%20and%20Settings/${USER}/proj/login.feature`,
      userExpected: TARGET,
      userParts: ['proj', 'login.feature'],
      userAbsolute: true,
    },
    {
      name: 'CSI final C before encoded drive colon at path start',
      uri: `\u001b[0C%3A/Users/${USER}/proj/login.feature`,
      expected: TARGET,
      parts: ['proj', 'login.feature'],
      absolute: true,
      userUri: `\u001b[0C%3A/Users/${USER}/proj/login.feature`,
      userExpected: TARGET,
      userParts: ['proj', 'login.feature'],
      userAbsolute: true,
    },
    {
      name: 'CSI final C before literal drive colon at path start',
      uri: `\u001b[0C:/Users/${USER}/proj/login.feature`,
      expected: TARGET,
      parts: ['proj', 'login.feature'],
      absolute: true,
      userUri: `\u001b[0C:/Users/${USER}/proj/login.feature`,
      userExpected: TARGET,
      userParts: ['proj', 'login.feature'],
      userAbsolute: true,
    },
    {
      name: 'CSI final h before literal home rest',
      uri: `file:///\u001b[0home/${USER}/proj/login.feature`,
      expected: TARGET,
      parts: ['proj', 'login.feature'],
      absolute: true,
      userUri: `file:///\u001b[0home/${USER}/proj/login.feature`,
      userExpected: TARGET,
      userParts: ['proj', 'login.feature'],
      userAbsolute: true,
    },
    {
      name: 'CSI final U before literal Users rest',
      uri: `file:///\u001b[0Users/${USER}/proj/login.feature`,
      expected: TARGET,
      parts: ['proj', 'login.feature'],
      absolute: true,
      userUri: `file:///\u001b[0Users/${USER}/proj/login.feature`,
      userExpected: TARGET,
      userParts: ['proj', 'login.feature'],
      userAbsolute: true,
    },
    {
      name: 'CSI final D before literal Documents rest',
      uri: `file:///\u001b[0Documents and Settings/${USER}/proj/login.feature`,
      expected: TARGET,
      parts: ['proj', 'login.feature'],
      absolute: true,
      userUri: `file:///\u001b[0Documents and Settings/${USER}/proj/login.feature`,
      userExpected: TARGET,
      userParts: ['proj', 'login.feature'],
      userAbsolute: true,
    },
    {
      name: 'CSI final f before literal file scheme rest',
      uri: `\u001b[0file://${USER}@localhost/home/${USER}/proj/login.feature`,
      expected: TARGET,
      parts: ['proj', 'login.feature'],
      absolute: true,
      userUri: `\u001b[0file://${USER}@localhost/home/${USER}/proj/login.feature`,
      userExpected: TARGET,
      userParts: ['proj', 'login.feature'],
      userAbsolute: true,
    },
    {
      name: 'CSI final C before literal drive after file prefix',
      uri: `file:///\u001b[0C:/Users/${USER}/proj/login.feature`,
      expected: TARGET,
      parts: ['proj', 'login.feature'],
      absolute: true,
      userUri: `file:///\u001b[0C:/Users/${USER}/proj/login.feature`,
      userExpected: TARGET,
      userParts: ['proj', 'login.feature'],
      userAbsolute: true,
    },
    {
      name: 'CSI final h before nested encoded home rest',
      uri: `file:///\u001b[0h%256fme/${USER}/proj/login.feature`,
      expected: TARGET,
      parts: ['proj', 'login.feature'],
      absolute: true,
      userUri: `file:///\u001b[0h%256fme/${USER}/proj/login.feature`,
      userExpected: TARGET,
      userParts: ['proj', 'login.feature'],
      userAbsolute: true,
    },
    {
      name: 'CSI final U before nested encoded Users rest',
      uri: `file:///\u001b[0U%2573ers/${USER}/proj/login.feature`,
      expected: TARGET,
      parts: ['proj', 'login.feature'],
      absolute: true,
      userUri: `file:///\u001b[0U%2573ers/${USER}/proj/login.feature`,
      userExpected: TARGET,
      userParts: ['proj', 'login.feature'],
      userAbsolute: true,
    },
    {
      name: 'CSI final D before nested encoded Documents rest',
      uri: `file:///\u001b[0D%256f%2563uments%2520and%2520Settings/${USER}/proj/login.feature`,
      expected: TARGET,
      parts: ['proj', 'login.feature'],
      absolute: true,
      userUri: `file:///\u001b[0D%256f%2563uments%2520and%2520Settings/${USER}/proj/login.feature`,
      userExpected: TARGET,
      userParts: ['proj', 'login.feature'],
      userAbsolute: true,
    },
    {
      name: 'CSI final C before nested encoded drive colon',
      uri: `file:///\u001b[0C%253A/Users/${USER}/proj/login.feature`,
      expected: TARGET,
      parts: ['proj', 'login.feature'],
      absolute: true,
      userUri: `file:///\u001b[0C%253A/Users/${USER}/proj/login.feature`,
      userExpected: TARGET,
      userParts: ['proj', 'login.feature'],
      userAbsolute: true,
    },
    {
      name: 'CSI final h after encoded ESC before single-layer home rest',
      uri: `file:///%1B[0h%6fme/${USER}/proj/login.feature`,
      expected: TARGET,
      parts: ['proj', 'login.feature'],
      absolute: true,
      userUri: `file:///%1B[0h%6fme/${USER}/proj/login.feature`,
      userExpected: TARGET,
      userParts: ['proj', 'login.feature'],
      userAbsolute: true,
    },
    {
      name: 'CSI final h after encoded ESC before nested home rest',
      uri: `file:///%1B[0h%256fme/${USER}/proj/login.feature`,
      expected: TARGET,
      parts: ['proj', 'login.feature'],
      absolute: true,
      userUri: `file:///%1B[0h%256fme/${USER}/proj/login.feature`,
      userExpected: TARGET,
      userParts: ['proj', 'login.feature'],
      userAbsolute: true,
    },
    {
      name: 'CSI final m after percent-encoded drive letter',
      uri: '%61\u001b[0m%3A/x',
      expected: 'x',
      parts: ['x'],
      absolute: true,
      userUri: `%61\u001b[0m%3A/home/${USER}/proj/login.feature`,
      userExpected: TARGET,
      userParts: ['proj', 'login.feature'],
      userAbsolute: true,
    },
    {
      name: 'CSI final C after percent-encoded drive letter',
      uri: `%61\u001b[0C:/Users/${USER}/proj/login.feature`,
      expected: TARGET,
      parts: ['proj', 'login.feature'],
      absolute: true,
      userUri: `%61\u001b[0C:/Users/${USER}/proj/login.feature`,
      userExpected: TARGET,
      userParts: ['proj', 'login.feature'],
      userAbsolute: true,
    },
    {
      name: 'CSI final C before encoded drive colon after literal drive letter',
      uri: `a\u001b[0C%3A/Users/${USER}/proj/login.feature`,
      expected: TARGET,
      parts: ['proj', 'login.feature'],
      absolute: true,
      userUri: `a\u001b[0C%3A/Users/${USER}/proj/login.feature`,
      userExpected: TARGET,
      userParts: ['proj', 'login.feature'],
      userAbsolute: true,
    },
    {
      name: 'bare CSI final h before home rest',
      uri: `file:///\u001b[h%6fme/${USER}/proj/login.feature`,
      expected: TARGET,
      parts: ['proj', 'login.feature'],
      absolute: true,
      userUri: `file:///\u001b[h%6fme/${USER}/proj/login.feature`,
      userExpected: TARGET,
      userParts: ['proj', 'login.feature'],
      userAbsolute: true,
    },
    {
      name: 'generic ESC final C before encoded drive',
      uri: `\u001bC%3A/Users/${USER}/proj/login.feature`,
      expected: TARGET,
      parts: ['proj', 'login.feature'],
      absolute: true,
      userUri: `\u001bC%3A/Users/${USER}/proj/login.feature`,
      userExpected: TARGET,
      userParts: ['proj', 'login.feature'],
      userAbsolute: true,
    },
  ])(
    'retains a CSI final byte at token start and consumes it to preserve a drive token for $name',
    ({
      uri,
      expected,
      parts,
      absolute,
      userUri,
      userExpected,
      userParts,
      userAbsolute,
    }) => {
      const display = displayUri(uri);
      const analysis = analyzePath(uri);

      expect(display).toBe(expected);
      expect(display).not.toContain(USER);
      expect(displayUri(display)).toBe(display);
      expect(analysis.absolute).toBe(absolute);
      expect(analysis.parts).toEqual(parts);
      expect(analysis.parts.join('/')).not.toContain(USER);

      const userDisplay = displayUri(userUri);
      const userAnalysis = analyzePath(userUri);
      expect(userDisplay, userUri).toBe(userExpected);
      expect(userDisplay, userUri).not.toContain(USER);
      expect(userDisplay, userUri).not.toContain('lice');
      expect(displayUri(userDisplay), userUri).toBe(userDisplay);
      expect(userAnalysis.absolute, userUri).toBe(userAbsolute);
      expect(userAnalysis.parts, userUri).toEqual(userParts);
      expect(userAnalysis.parts.join('/'), userUri).not.toContain(USER);
    },
  );

  const mixedGaps: [string, string][] = [
    ['encoded OSC introducer, literal slash and BEL', '%C2%9D/\u0007'],
    ['literal OSC introducer, encoded slash and BEL', '\u009D/%2F%07'],
    [
      'encoded OSC introducer, encoded slash and literal BEL',
      '%C2%9D%2F\u0007',
    ],
    ['literal OSC introducer, literal slash and encoded BEL', '\u009D/%07'],
    ['encoded CSI introducer, literal slash and BEL', '%C2%9B/\u0007'],
    ['literal CSI introducer, encoded slash and BEL', '\u009B/%2F%07'],
    [
      'literal CSI introducer, encoded slash and literal BEL',
      '\u009B/%2F\u0007',
    ],
    ['encoded ESC OSC introducer and literal BEL', '%1B%5D/\u0007'],
    ['literal ESC OSC introducer, encoded slash and BEL', '\u001b]/%2F%07'],
    ['encoded ESC CSI introducer and literal BEL', '%1B%5B/\u0007'],
    ['encoded ESC CSI introducer, encoded slash and BEL', '%1B%5B/%2F%07'],
    ['literal ESC CSI introducer, encoded slash and BEL', '\u001b[/%2F%07'],
    [
      'literal ESC CSI introducer, encoded slash and literal BEL',
      '\u001b[/%2F\u0007',
    ],
    [
      'literal ESC CSI introducer, literal slash and encoded BEL',
      '\u001b[/%07',
    ],
  ];
  const mixedContexts: [
    string,
    (gap: string, suffix: string) => string,
    string,
    string,
  ][] = [
    ['home', (gap, suffix) => `file:///home/a${gap}lice${suffix}`, '', TARGET],
    [
      'Users',
      (gap, suffix) => `file:///Users/a${gap}lice${suffix}`,
      '',
      TARGET,
    ],
    ['drive', (gap, suffix) => `C:/Users/a${gap}lice${suffix}`, '', TARGET],
    [
      'UNC',
      (gap, suffix) => `//server/Users/a${gap}lice${suffix}`,
      'server',
      'server/proj/login.feature',
    ],
  ];

  it.each(
    mixedGaps.flatMap(([gapName, gap]) =>
      mixedContexts.map(([contextName, build, empty, path]) => ({
        name: `${gapName} in ${contextName}`,
        gap,
        build,
        empty,
        path,
      })),
    ),
  )(
    'handles mixed literal/encoded escape components for $name',
    ({ gap, build, empty, path }) => {
      for (const [suffix, expected] of [
        ['', empty],
        ['/proj/login.feature', path],
      ] as const) {
        const uri = build(gap, suffix);
        const display = displayUri(uri);
        const analysis = analyzePath(uri);

        expect(display, uri).toBe(expected);
        expect(display, uri).not.toContain('lice');
        expect(displayUri(display), uri).toBe(display);
        expect(analysis.absolute, uri).toBe(true);
        expect(analysis.parts, uri).toEqual(
          expected === '' ? [] : expected.split('/'),
        );
        expect(analysis.parts.join('/'), uri).not.toContain('lice');
      }
    },
  );

  it.each([
    {
      name: 'non-leading host residual %41',
      uri: 'file://x%2525252541y/a/b',
      expected: 'x%2525252541y/a/b',
      parts: ['x%2525252541y', 'a', 'b'],
    },
    {
      name: 'non-leading host residual %FF',
      uri: 'file://ab%25252525FFcd/a/b',
      expected: 'ab%25252525FFcd/a/b',
      parts: ['ab%25252525FFcd', 'a', 'b'],
    },
    {
      name: 'non-leading host residual %C3',
      uri: 'file://ab%25252525C3cd/a/b',
      expected: 'ab%25252525C3cd/a/b',
      parts: ['ab%25252525C3cd', 'a', 'b'],
    },
    {
      name: 'multiple non-leading host residuals',
      uri: 'file://x%2525252541y%2525252542z/a/b',
      expected: 'x%2525252541y%2525252542z/a/b',
      parts: ['x%2525252541y%2525252542z', 'a', 'b'],
    },
  ])(
    'emits kept raw host spans for $name after the four-pass cap',
    ({ uri, expected, parts }) => {
      const display = displayUri(uri);
      const analysis = analyzePath(uri);

      expect(display).toBe(expected);
      expect(display).not.toContain(USER);
      expect(displayUri(display)).toBe(display);
      expect(analysis.absolute).toBe(true);
      expect(analysis.parts).toEqual(parts);
    },
  );

  it.each([
    {
      name: 'literal OSC before authority at gap',
      uri: `file://${USER}\u001b]0;@\u0007@localhost/x`,
      expected: 'x',
      parts: ['x'],
      path: `//${USER}@@localhost/x`,
    },
    {
      name: 'encoded OSC before authority at gap',
      uri: `file://${USER}%1B%5D0%3B@%07@localhost/x`,
      expected: 'x',
      parts: ['x'],
      path: `//${USER}@@localhost/x`,
    },
    {
      name: 'mixed encoded ESC and literal OSC before authority at gap',
      uri: `file://${USER}%1B\u001b]0;@\u0007@localhost/x`,
      expected: 'x',
      parts: ['x'],
      path: `//${USER}@@localhost/x`,
    },
    {
      name: 'literal OSC home path before authority at gap',
      uri: `file://${USER}\u001b]0;@\u0007@localhost/home/${USER}/proj/%6Cogin.feature`,
      expected: 'proj/%6Cogin.feature',
      parts: ['proj', '%6Cogin.feature'],
      path: `//${USER}@@localhost/home/${USER}/proj/%6Cogin.feature`,
    },
    {
      name: 'encoded OSC home path before authority at gap',
      uri: `file://${USER}%1B%5D0%3B@%07@localhost/home/${USER}/proj/%6Cogin.feature`,
      expected: 'proj/%6Cogin.feature',
      parts: ['proj', '%6Cogin.feature'],
      path: `//${USER}@@localhost/home/${USER}/proj/%6Cogin.feature`,
    },
    {
      name: 'mixed encoded ESC and literal OSC home path before authority at gap',
      uri: `file://${USER}%1B\u001b]0;@\u0007@localhost/home/${USER}/proj/%6Cogin.feature`,
      expected: 'proj/%6Cogin.feature',
      parts: ['proj', '%6Cogin.feature'],
      path: `//${USER}@@localhost/home/${USER}/proj/%6Cogin.feature`,
    },
  ])(
    'keeps literal, encoded and mixed parity for $name',
    ({ uri, expected, parts, path }) => {
      const display = displayUri(uri);
      const analysis = analyzePath(uri);

      expect(display).toBe(expected);
      expect(display).not.toContain(USER);
      expect(displayUri(display)).toBe(display);
      expect(analysis.absolute).toBe(true);
      expect(analysis.parts).toEqual(parts);
      expect(analysis.path).toBe(path);
    },
  );
});

describe('display URI eleventh-round hardening regressions', () => {
  const TARGET = 'proj/login.feature';
  const contexts: [
    string,
    (gap: string, suffix: string) => string,
    string,
    string,
  ][] = [
    ['home', (gap, suffix) => `file:///home/a${gap}lice${suffix}`, '', TARGET],
    [
      'Users',
      (gap, suffix) => `file:///Users/a${gap}lice${suffix}`,
      '',
      TARGET,
    ],
    ['drive', (gap, suffix) => `C:/Users/a${gap}lice${suffix}`, '', TARGET],
    [
      'UNC',
      (gap, suffix) => `//server/Users/a${gap}lice${suffix}`,
      'server',
      'server/proj/login.feature',
    ],
  ];
  const gaps: {
    name: string;
    gap: string;
    unterminated?: boolean;
  }[] = [
    { name: 'literal ESC + encoded OSC BEL', gap: '\u001b%5D/\u0007' },
    {
      name: 'literal ESC + encoded OSC backslash BEL',
      gap: '\u001b%5D\\\u0007',
    },
    { name: 'literal ESC + encoded OSC ST', gap: '\u001b%5D/\u009c' },
    {
      name: 'literal ESC + encoded OSC ESC backslash',
      gap: '\u001b%5D/\u001b\\',
    },
    { name: 'literal ESC + encoded CSI BEL', gap: '\u001b%5B/\u0007' },
    { name: 'literal ESC + encoded CSI ST', gap: '\u001b%5B/\u009c' },
    { name: 'literal ESC + encoded DCS ST', gap: '\u001b%50/\u009c' },
    { name: 'literal ESC + encoded APC ST', gap: '\u001b%5F/\u009c' },
    { name: 'literal ESC + encoded PM ST', gap: '\u001b%5E/\u009c' },
    { name: 'literal ESC + encoded SOS ST', gap: '\u001b%58/\u009c' },
    {
      name: 'literal ESC + encoded DCS ESC backslash',
      gap: '\u001b%50/\u001b\\',
    },
    {
      name: 'literal ESC + encoded DCS BEL',
      gap: '\u001b%50/\u0007',
      unterminated: true,
    },
    {
      name: 'literal ESC + encoded APC BEL',
      gap: '\u001b%5F/\u0007',
      unterminated: true,
    },
    {
      name: 'literal ESC + encoded PM BEL',
      gap: '\u001b%5E/\u0007',
      unterminated: true,
    },
    {
      name: 'literal ESC + encoded SOS BEL',
      gap: '\u001b%58/\u0007',
      unterminated: true,
    },
    {
      name: 'literal ESC + encoded OSC + encoded slash',
      gap: '\u001b%5D%2F\u0007',
    },
    {
      name: 'literal ESC + encoded OSC + encoded backslash',
      gap: '\u001b%5D%5C\u009c',
    },
    { name: 'nested ESC + encoded OSC BEL', gap: '\u001b%255D/\u0007' },
    { name: 'nested ESC + encoded OSC ST', gap: '\u001b%255D\\\u009c' },
    {
      name: 'nested ESC + encoded OSC + encoded slash',
      gap: '\u001b%255D%2F\u0007',
    },
    { name: 'nested ESC + encoded CSI BEL', gap: '\u001b%255B/\u0007' },
    {
      name: 'nested ESC + encoded CSI + encoded slash',
      gap: '\u001b%255B%2F\u0007',
    },
    { name: 'nested ESC + encoded DCS ST', gap: '\u001b%2550/\u009c' },
    { name: 'nested ESC + encoded APC ST', gap: '\u001b%255F/\u009c' },
    { name: 'nested ESC + encoded PM ST', gap: '\u001b%255E/\u009c' },
    { name: 'nested ESC + encoded SOS ST', gap: '\u001b%2558/\u009c' },
    {
      name: 'triple-nested ESC + encoded OSC BEL',
      gap: '\u001b%25255D/\u0007',
    },
    { name: 'encoded C1 OSC BEL', gap: '%C2%9D/\u0007' },
    { name: 'encoded C1 OSC ST', gap: '%C2%9D\\\u009c' },
    { name: 'encoded C1 OSC + encoded slash', gap: '%C2%9D%2F\u0007' },
    { name: 'double-encoded C1 OSC BEL', gap: '%C2%259D/\u0007' },
    { name: 'double-encoded C1 OSC ST', gap: '%C2%259D\\\u009c' },
    { name: 'double-encoded C1 OSC + encoded slash', gap: '%C2%259D%2F\u0007' },
    { name: 'encoded C1 CSI BEL', gap: '%C2%9B/\u0007' },
    { name: 'double-encoded C1 CSI BEL', gap: '%C2%259B/\u0007' },
    { name: 'encoded C1 DCS ST', gap: '%C2%90/\u009c' },
    { name: 'encoded C1 SOS ST', gap: '%C2%98/\u009c' },
    { name: 'encoded C1 PM ST', gap: '%C2%9E/\u009c' },
    { name: 'encoded C1 APC ST', gap: '%C2%9F/\u009c' },
    { name: 'literal ESC CSI + encoded parameter', gap: '\u001b[%30m/\u0007' },
    {
      name: 'literal ESC CSI + encoded parameter ST',
      gap: '\u001b[%30m/\u009c',
    },
    { name: 'literal ESC CSI + encoded final', gap: '\u001b[\u001b%6D/\u0007' },
    {
      name: 'literal ESC CSI + encoded final ST',
      gap: '\u001b[\u001b%6D/\u009c',
    },
    {
      name: 'literal ESC CSI + nested encoded parameter',
      gap: '\u001b[%2530m/\u0007',
    },
    { name: 'literal C1 CSI + encoded parameter', gap: '\u009b%30m/\u0007' },
    { name: 'literal C1 CSI + encoded parameter ST', gap: '\u009b%30m/\u009c' },
    {
      name: 'literal C1 CSI + nested encoded parameter',
      gap: '\u009b%2530m/\u0007',
    },
    {
      name: 'literal ESC + encoded CSI + encoded parameter',
      gap: '\u001b%5B%30m/\u0007',
    },
    {
      name: 'literal ESC + nested encoded CSI + encoded parameter',
      gap: '\u001b%255B%30m/\u0007',
    },
  ];

  it.each(gaps)(
    'pairs $name around a split home user across all contexts',
    ({ gap, unterminated }) => {
      for (const [contextName, build, empty, path] of contexts) {
        for (const [suffix, expected] of [
          ['', empty],
          ['/proj/login.feature', unterminated ? empty : path],
        ] as const) {
          const uri = build(gap, suffix);
          const display = displayUri(uri);
          const analysis = analyzePath(uri);

          expect(display, `${contextName} ${uri}`).toBe(expected);
          expect(display, uri).not.toContain('lice');
          expect(display, uri).not.toContain('alice');
          expect(displayUri(display), uri).toBe(display);
          expect(analysis.absolute, uri).toBe(true);
          expect(analysis.parts, uri).toEqual(
            expected === '' ? [] : expected.split('/'),
          );
          expect(analysis.parts.join('/'), uri).not.toContain('lice');
        }
      }
    },
  );

  it.each([
    ['literal ESC + encoded OSC @ payload', '\u001b%5D@\u0007'],
    ['literal ESC + encoded OSC slash before @', '\u001b%5D/\u0007'],
    ['literal ESC + encoded OSC @ payload ST', '\u001b%5D@\u001b\\'],
    ['nested ESC + encoded OSC @ payload', '\u001b%255D@\u0007'],
    ['nested ESC + encoded OSC slash before @', '\u001b%255D/\u0007'],
    ['encoded C1 OSC @ payload', '%C2%9D@\u0007'],
    ['double-encoded C1 OSC @ payload', '%C2%259D@\u0007'],
    ['double-encoded C1 OSC slash before @', '%C2%259D/\u0007'],
    ['literal ESC CSI + encoded parameter before @', '\u001b[%30m@\u0007'],
    ['literal ESC CSI + encoded final before @', '\u001b[\u001b%6D@\u0007'],
    ['literal C1 CSI + encoded parameter before @', '\u009b%30m@\u0007'],
  ])('pairs %s in an authority gap without exposing userinfo', (_name, gap) => {
    for (const uri of [
      `file://${USER}${gap}@localhost/home/${USER}/proj/login.feature`,
      `//${USER}${gap}@server/Users/${USER}/proj/login.feature`,
    ]) {
      const display = displayUri(uri);
      const analysis = analyzePath(uri);

      expect(display, uri).toBe(
        uri.startsWith('//') ? 'server/proj/login.feature' : TARGET,
      );
      expect(display, uri).not.toContain(USER);
      expect(display, uri).not.toContain('lice');
      expect(displayUri(display), uri).toBe(display);
      expect(analysis.absolute, uri).toBe(true);
      expect(analysis.parts.join('/'), uri).not.toContain(USER);
    }
  });

  it.each([
    [
      'parameterized CSI final @',
      `file:///\u001b[0@home/${USER}/proj/login.feature`,
    ],
    ['generic ESC final @', `file:///\u001b@home/${USER}/proj/login.feature`],
    [
      'literal C1 CSI final @',
      `file:///\u009b@home/${USER}/proj/login.feature`,
    ],
    [
      'parameterized CSI final @ before Users',
      `file:///\u001b[0@Users/${USER}/proj/login.feature`,
    ],
    [
      'parameterized CSI final @ before drive Users',
      `C:/\u001b[0@Users/${USER}/proj/login.feature`,
    ],
    [
      'parameterized CSI final @ before UNC Users',
      `//server/\u001b[0@Users/${USER}/proj/login.feature`,
    ],
    [
      'encoded ESC final @ before home',
      `file:///%1B%40home/${USER}/proj/login.feature`,
    ],
  ])(
    'consumes %s instead of retaining it as a fake home prefix',
    (_name, uri) => {
      const display = displayUri(uri);
      const analysis = analyzePath(uri);

      expect(display).toBe(
        uri.startsWith('//') ? 'server/proj/login.feature' : TARGET,
      );
      expect(display).not.toContain(USER);
      expect(display).not.toContain('@');
      expect(displayUri(display)).toBe(display);
      expect(analysis.absolute).toBe(true);
      expect(analysis.parts.join('/')).not.toContain(USER);
    },
  );

  it.each([
    [
      'parameterized CSI final @ authority userinfo',
      `file://${USER}\u001b[0@localhost/home/${USER}/proj/login.feature`,
      TARGET,
    ],
    [
      'literal C1 CSI final @ authority userinfo',
      `file://${USER}\u009b@localhost/home/${USER}/proj/login.feature`,
      TARGET,
    ],
    [
      'literal OSC @ payload authority userinfo',
      `file://${USER}\u001b]0;@\u0007localhost/home/${USER}/proj/login.feature`,
      TARGET,
    ],
  ])('keeps synthetic authority @ tracking for %s', (_name, uri, expected) => {
    const display = displayUri(uri);
    const analysis = analyzePath(uri);

    expect(display).toBe(expected);
    expect(display).not.toContain(USER);
    expect(display).not.toContain('localhost');
    expect(displayUri(display)).toBe(display);
    expect(analysis.absolute).toBe(true);
    expect(analysis.parts).toEqual(['proj', 'login.feature']);
  });
});

describe('display URI twelfth-round hardening regressions', () => {
  const TARGET = 'proj/login.feature';

  it.each([
    {
      name: 'encoded home with control-gated hex and four-layer decoy',
      uri: `file:///%6%078ome/${USER}/proj/login%25252541.feature`,
    },
    {
      name: 'encoded file scheme with control-gated hex and four-layer decoy',
      uri: `%6%076ile:///home/${USER}/proj/login%25252541.feature`,
    },
    {
      name: 'encoded drive colon with control-gated hex and four-layer decoy',
      uri: `C%3%07A/Users/${USER}/proj/login%25252541.feature`,
    },
  ])('sanitizes between decode passes before a decoy for $name', ({ uri }) => {
    const display = displayUri(uri);
    const analysis = analyzePath(uri);

    expect(display).toBe('proj/login%25252541.feature');
    expect(display).not.toContain(USER);
    expect(displayUri(display)).toBe(display);
    expect(analysis.absolute).toBe(true);
    expect(analysis.parts).toEqual(['proj', 'login%25252541.feature']);
  });

  const precedingChains = ['%2561', '%25%36%31', '%252561', '%25252561'];
  const csiFinals = ['m', 'C', 'f'];
  const driveSuffixes = [
    `:/home/${USER}/proj/login.feature`,
    `%3A/home/${USER}/proj/login.feature`,
    `:%2FUsers/${USER}/proj/login.feature`,
    `%3A%2Fhome/${USER}/proj/login.feature`,
  ];
  it.each(
    precedingChains.flatMap((chain) =>
      csiFinals.flatMap((final) =>
        driveSuffixes.map((suffix) => ({
          name: `${chain} before CSI final ${final} and ${suffix.slice(0, 14)}`,
          uri: `${chain}\u001b[0${final}${suffix}`,
        })),
      ),
    ),
  )(
    'resolves nested preceding drive letters before CSI parameters for $name',
    ({ uri }) => {
      const display = displayUri(uri);
      const analysis = analyzePath(uri);

      expect(display).toBe(TARGET);
      expect(display).not.toContain(USER);
      expect(displayUri(display)).toBe(display);
      expect(analysis.absolute).toBe(true);
      expect(analysis.parts).toEqual(['proj', 'login.feature']);
    },
  );

  const markerContexts: [string, string, string][] = [
    ['home', 'file:///home', TARGET],
    ['Users', 'file:///Users', TARGET],
    ['Documents and Settings', 'file:///Documents and Settings', TARGET],
    ['drive Users', 'C:/Users', TARGET],
    ['UNC Users', '//server/Users', 'server/proj/login.feature'],
  ];
  const homeGaps = [
    '\u0007/\u0007',
    '%07%2F%07',
    '\u001b[0m/\u0007',
    '%1B[0m%2F%07',
    '\u001b[0m\u0007/\u0007',
  ];
  it.each(
    markerContexts.flatMap(([contextName, prefix, expected]) =>
      homeGaps.flatMap((gap) =>
        ['.alice', ' alice'].map((suffix) => ({
          name: `${contextName} marker with gap ${JSON.stringify(gap)} and suffix ${suffix}`,
          uri: `${prefix}${gap}${suffix}/proj/login.feature`,
          expected,
        })),
      ),
    ),
  )(
    'keeps a complete home marker before a gap-swallowed separator for $name',
    ({ uri, expected }) => {
      const display = displayUri(uri);
      const analysis = analyzePath(uri);

      expect(display).toBe(expected);
      expect(display).not.toContain(USER);
      expect(displayUri(display)).toBe(display);
      expect(analysis.absolute).toBe(true);
      expect(analysis.parts).toEqual(expected.split('/'));
    },
  );

  const splitContexts: [
    string,
    (gap: string, suffix: string) => string,
    string,
    string,
  ][] = [
    ['home', (gap, suffix) => `file:///home/a${gap}lice${suffix}`, '', TARGET],
    [
      'Users',
      (gap, suffix) => `file:///Users/a${gap}lice${suffix}`,
      '',
      TARGET,
    ],
    ['drive', (gap, suffix) => `C:/Users/a${gap}lice${suffix}`, '', TARGET],
    [
      'UNC',
      (gap, suffix) => `//server/Users/a${gap}lice${suffix}`,
      'server',
      'server/proj/login.feature',
    ],
  ];
  const separatorGaps = [
    '\u001b[0m//\u0007',
    '\u001b[0m/ \u0007',
    '\u001b[0m/\u0007/',
    '\u001b[0m/ /\u0007',
    '\u001b[0m/\\\u0007',
    '\u001b[0m%2F%2F\u0007',
    '%1B[0m%2F%2F%07',
    '%1B[0m/%2F%07',
  ];
  it.each(
    separatorGaps.flatMap((gap) =>
      splitContexts.flatMap(([contextName, build, empty, path]) =>
        (['', '/proj/login.feature'] as const).map((suffix) => ({
          name: `${JSON.stringify(gap)} in ${contextName} ${suffix}`,
          uri: build(gap, suffix),
          expected: suffix === '' ? empty : path,
        })),
      ),
    ),
  )(
    'swallows complete separator runs between removal spans for $name',
    ({ uri, expected }) => {
      const display = displayUri(uri);
      const analysis = analyzePath(uri);

      expect(display).toBe(expected);
      expect(display).not.toContain('lice');
      expect(display).not.toContain(USER);
      expect(displayUri(display)).toBe(display);
      expect(analysis.absolute).toBe(true);
      expect(analysis.parts).toEqual(
        expected === '' ? [] : expected.split('/'),
      );
    },
  );

  it.each(
    separatorGaps.flatMap((gap) =>
      [
        `file://${USER}${gap}@localhost/home/${USER}/proj/login.feature`,
        `//${USER}${gap}@server/Users/${USER}/proj/login.feature`,
      ].map((uri) => ({
        name: `${JSON.stringify(gap)} in ${uri.startsWith('//') ? 'UNC' : 'file'} authority`,
        uri,
        expected: uri.startsWith('//') ? 'server/proj/login.feature' : TARGET,
      })),
    ),
  )(
    'swallows authority separator runs without exposing userinfo for $name',
    ({ uri, expected }) => {
      const display = displayUri(uri);
      const analysis = analyzePath(uri);

      expect(display).toBe(expected);
      expect(display).not.toContain(USER);
      expect(display).not.toContain('lice');
      expect(display).not.toContain('@localhost');
      expect(displayUri(display)).toBe(display);
      expect(analysis.absolute).toBe(true);
      expect(analysis.parts).toEqual(expected.split('/'));
    },
  );

  it.each([
    [
      'literal ESC CSI + encoded colon before Users',
      `a\u001b[%3A/Users/${USER}/proj/login.feature`,
    ],
    [
      'literal ESC CSI + encoded colon before home',
      `a\u001b[%3A/home/${USER}/proj/login.feature`,
    ],
    [
      'literal ESC CSI params + encoded colon before Users',
      `a\u001b[0%3A/Users/${USER}/proj/login.feature`,
    ],
    [
      'encoded ESC + literal CSI + encoded colon before Users',
      `a%1B[%3A/Users/${USER}/proj/login.feature`,
    ],
    [
      'encoded ESC CSI + encoded colon before Users',
      `a%1B%5B%3A/Users/${USER}/proj/login.feature`,
    ],
    [
      'literal ESC CSI + literal colon before Users',
      `a\u001b[:/Users/${USER}/proj/login.feature`,
    ],
    [
      'literal ESC CSI params + literal colon before home',
      `a\u001b[0:/home/${USER}/proj/login.feature`,
    ],
    [
      'literal ESC CSI + encoded colon and backslash before Users',
      `a\u001b[%3A%5CUsers/${USER}/proj/login.feature`,
    ],
  ])('keeps a drive colon out of CSI parameters for %s', (_name, uri) => {
    const display = displayUri(uri);
    const analysis = analyzePath(uri);

    expect(display).toBe(TARGET);
    expect(display).not.toContain(USER);
    expect(displayUri(display)).toBe(display);
    expect(analysis.absolute).toBe(true);
    expect(analysis.parts).toEqual(['proj', 'login.feature']);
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
      const display = displayUri(uri);
      const analysis = analyzePath(uri);

      expect(display).toBe(TARGET);
      expect(display).not.toContain(USER);
      expect(displayUri(display)).toBe(display);
      expect(analysis.absolute).toBe(true);
      expect(analysis.parts).toEqual(['proj', 'login.feature']);
    },
  );

  it.each([
    ['literal ESC OSC + encoded C1 ST', '\u001b]/%C2%9C'],
    ['literal ESC OSC + nested encoded C1 ST', '\u001b]/%C2%259C'],
    ['encoded ESC OSC + encoded C1 ST', '%1B%5D/%C2%9C'],
    ['literal C1 OSC + encoded C1 ST', '\u009d/%C2%9C'],
  ])('pairs %s around a split home user across all contexts', (_name, gap) => {
    for (const [contextName, build, empty, path] of splitContexts) {
      for (const [suffix, expected] of [
        ['', empty],
        ['/proj/login.feature', path],
      ] as const) {
        const uri = build(gap, suffix);
        const display = displayUri(uri);
        const analysis = analyzePath(uri);

        expect(display, `${contextName} ${uri}`).toBe(expected);
        expect(display, uri).not.toContain('lice');
        expect(display, uri).not.toContain(USER);
        expect(displayUri(display), uri).toBe(display);
        expect(analysis.absolute, uri).toBe(true);
        expect(analysis.parts, uri).toEqual(
          expected === '' ? [] : expected.split('/'),
        );
      }
    }
  });

  it.each([
    ['literal ESC OSC + encoded C1 ST before @', '\u001b]/%C2%9C'],
    ['literal ESC OSC + nested encoded C1 ST before @', '\u001b]/%C2%259C'],
    ['encoded ESC OSC + encoded C1 ST before @', '%1B%5D/%C2%9C'],
    ['literal C1 OSC + encoded C1 ST before @', '\u009d/%C2%9C'],
  ])('pairs %s in an authority gap without exposing userinfo', (_name, gap) => {
    for (const uri of [
      `file://${USER}${gap}@localhost/home/${USER}/proj/login.feature`,
      `//${USER}${gap}@server/Users/${USER}/proj/login.feature`,
    ]) {
      const display = displayUri(uri);
      const analysis = analyzePath(uri);

      expect(display, uri).toBe(
        uri.startsWith('//') ? 'server/proj/login.feature' : TARGET,
      );
      expect(display, uri).not.toContain(USER);
      expect(display, uri).not.toContain('lice');
      expect(display, uri).not.toContain('@localhost');
      expect(displayUri(display), uri).toBe(display);
      expect(analysis.absolute, uri).toBe(true);
      expect(analysis.parts.join('/'), uri).not.toContain(USER);
    }
  });

  it('de-homes the documented literal OSC + encoded ST anchor form', () => {
    const uri = `file:///home/a\u001b]/%C2%9C/proj/login.feature`;

    expect(displayUri(uri)).toBe(TARGET);
    expect(displayUri(uri)).not.toContain(USER);
    expect(displayUri(displayUri(uri))).toBe(TARGET);
  });

  it('documents the malformed CSI-internal abort residual without hiding userinfo', () => {
    const uri = `file:///home/a\u001b[%1b%30m/\u0007lice/proj/login.feature`;
    const display = displayUri(uri);
    const analysis = analyzePath(uri);

    expect(display).toBe('lice/proj/login.feature');
    expect(display).not.toContain(USER);
    expect(displayUri(display)).toBe(display);
    expect(analysis.absolute).toBe(true);
    expect(analysis.parts.join('/')).not.toContain(USER);
  });
});

describe('display URI thirteenth-round hardening regressions', () => {
  const TARGET = 'proj/login.feature';

  it.each([
    {
      name: 'literal BEL and bare CSI before a drive final',
      uri: `a\u0007\u001b[a:/home/${USER}/proj/login.feature`,
    },
    {
      name: 'encoded BEL and ESC before a drive final',
      uri: `a%07%1B[a:/home/${USER}/proj/login.feature`,
    },
    {
      name: 'literal BEL and OSC before a drive final',
      uri: `a\u0007\u001b]0;x\u0007\u001b[0m%3A/home/${USER}/proj/login.feature`,
    },
    {
      name: 'encoded OSC before a drive final',
      uri: `a%1B%5D0%3Bx%07\u001b[0m%3A/home/${USER}/proj/login.feature`,
    },
    {
      name: 'control after a CSI final letter',
      uri: `file:///\u001b[0h\u0007%6fme/${USER}/proj/login.feature`,
    },
    {
      name: 'encoded BEL after a CSI final letter',
      uri: `file:///\u001b[0h%07%6fme/${USER}/proj/login.feature`,
    },
    {
      name: 'consumed escape before a path-start drive token',
      uri: `\u001b[0z\u001b[0m%3A/home/${USER}/proj/login.feature`,
    },
    {
      name: 'control gap inside Users marker',
      uri: `file:///\u001b[0U\u0007sers/${USER}/proj/login.feature`,
    },
    {
      name: 'encoded marker control gap inside Users marker',
      uri: `file:///\u001b[0U%25%37%33ers/${USER}/proj/login.feature`,
    },
  ])('resolves $name on the effective kept stream', ({ uri }) => {
    const display = displayUri(uri);
    const analysis = analyzePath(uri);

    expect(display, uri).toBe(TARGET);
    expect(display, uri).not.toContain(USER);
    expect(displayUri(display), uri).toBe(display);
    expect(analysis.absolute, uri).toBe(true);
    expect(analysis.parts, uri).toEqual(['proj', 'login.feature']);
  });

  const markerRows: [string, string, string][] = [
    ['Users', 'Users', 'U'],
    ['home', 'home', 'h'],
    ['Documents and Settings', 'Documents and Settings', 'D'],
  ];
  const markerGaps = [
    '\u0007',
    '%07',
    '\u001b]0;x\u0007',
    '\u001b[0m',
    '%1B%5B0m',
  ];
  const nextEncoded: Record<string, string[]> = {
    Users: ['%73', '%25%37%33'],
    home: ['%6f', '%25%36%46'],
    'Documents and Settings': ['%6f', '%25%36%46'],
  };
  it.each(
    markerRows.flatMap(([name, marker, first]) => [
      ...markerGaps.map((gap) => ({
        name: `${name} with gap ${JSON.stringify(gap)}`,
        uri: `file:///${first}${gap}${marker.slice(1)}/${USER}/proj/login.feature`,
      })),
      ...nextEncoded[name]!.map((gap) => ({
        name: `${name} with adjacent percent ${gap}`,
        uri: `file:///${first}${gap}${marker.slice(2)}/${USER}/proj/login.feature`,
      })),
    ]),
  )('keeps a split $name marker recognized', ({ uri }) => {
    const display = displayUri(uri);
    const analysis = analyzePath(uri);

    expect(display, uri).toBe(TARGET);
    expect(display, uri).not.toContain(USER);
    expect(displayUri(display), uri).toBe(display);
    expect(analysis.absolute, uri).toBe(true);
    expect(analysis.parts, uri).toEqual(['proj', 'login.feature']);
  });

  const decoderSplits = [
    '%1B',
    '\u001b',
    '%C2%9B',
    '%1B[0m',
    '\u001b[0m',
    '%1B]0;x%07',
    '%C2%9B;m',
  ];
  const splitContexts: [
    string,
    (gap: string, decoy: string) => string,
    string,
  ][] = [
    [
      'home',
      (gap, decoy) => `file:///%6${gap}8ome/${USER}/proj/login${decoy}.feature`,
      TARGET,
    ],
    [
      'Users',
      (gap, decoy) =>
        `file:///%5${gap}5sers/${USER}/proj/login${decoy}.feature`,
      TARGET,
    ],
    [
      'drive',
      (gap, decoy) => `C%3${gap}A/Users/${USER}/proj/login${decoy}.feature`,
      TARGET,
    ],
    [
      'UNC',
      (gap, decoy) =>
        `//server/%5${gap}5sers/${USER}/proj/login${decoy}.feature`,
      'server/proj/login.feature',
    ],
    [
      'authority',
      (gap, decoy) =>
        `file://alice%4${gap}0@localhost/home/${USER}/proj/login${decoy}.feature`,
      TARGET,
    ],
  ];
  it.each(
    decoderSplits.flatMap((gap) =>
      splitContexts.map(([contextName, build, expected]) => ({
        name: `${JSON.stringify(gap)} in ${contextName}`,
        gap,
        contextName,
        build,
        expected,
      })),
    ),
  )(
    'restores the percent escape split by $name',
    ({ gap, build, expected }) => {
      for (const [decoy, wanted] of [
        ['', expected],
        [
          '%25252541',
          expected === TARGET
            ? 'proj/login%25252541.feature'
            : 'server/proj/login%25252541.feature',
        ],
      ] as const) {
        const uri = build(gap, decoy);
        const display = displayUri(uri);
        const analysis = analyzePath(uri);

        expect(display, uri).toBe(wanted);
        expect(display, uri).not.toContain(USER);
        expect(displayUri(display), uri).toBe(display);
        expect(analysis.absolute, uri).toBe(true);
        expect(analysis.parts, uri).toEqual(wanted.split('/'));
      }
    },
  );

  it.each([
    [
      'encoded C1 OSC split after home',
      'file:///%6%C2%9D8ome%07/alice/proj/login.feature',
    ],
    [
      'literal escape CSI before encoded home',
      `file:///%6\u001b[0m8ome/${USER}/proj/login%25252541.feature`,
    ],
    [
      'trailing encoded escape after decoy',
      `file:///%6\u001b[0m8ome/${USER}/proj/login%25252541.feature%1B`,
    ],
  ])('de-homes the split escape case %s', (name, uri) => {
    const display = displayUri(uri);
    const analysis = analyzePath(uri);

    expect(display, `${name} ${uri}`).toBe(
      name.includes('decoy') ||
        name.includes('encoded home') ||
        name.includes('trailing')
        ? 'proj/login%25252541.feature'
        : TARGET,
    );
    expect(display, uri).not.toContain(USER);
    expect(displayUri(display), uri).toBe(display);
    expect(analysis.absolute, uri).toBe(true);
    expect(analysis.parts.join('/'), uri).not.toContain(USER);
  });

  it.each([
    {
      name: 'adjacent encoded OSC continuation',
      uri: `file:///home/\u001b%25%35%44/\u0007${USER}/proj/login.feature`,
    },
    {
      name: 'mixed encoded OSC continuation',
      uri: `file:///home/\u001b%25%35D/\u0007${USER}/proj/login.feature`,
    },
    {
      name: 'nested adjacent OSC continuation',
      uri: `file:///home/\u001b%2525%35%44/\u0007${USER}/proj/login.feature`,
    },
    {
      name: 'nested encoded OSC continuation',
      uri: `file:///home/\u001b%5D/\u0007${USER}/proj/login.feature`,
    },
  ])('pre-decodes the $name before pairing literal ESC', ({ uri }) => {
    const display = displayUri(uri);
    const analysis = analyzePath(uri);

    expect(display, uri).toBe(TARGET);
    expect(display, uri).not.toContain(USER);
    expect(displayUri(display), uri).toBe(display);
    expect(analysis.absolute, uri).toBe(true);
    expect(analysis.parts, uri).toEqual(['proj', 'login.feature']);
  });

  it.each([
    {
      name: 'relative escape-gap percent escape stays stable',
      uri: '%25252541%\u001bx07%07',
      expected: '%25252541',
    },
    {
      name: 'absolute escape-gap percent escape stays stable',
      uri: `C:/Users/${USER}/proj/%25252541%\u001bx07%07login.feature`,
      expected: 'proj/%25252541login.feature',
    },
    {
      name: 'pass-cap escape-gap percent escape stays stable',
      uri: '%%2525251b07',
      expected: '',
    },
  ])('keeps $name idempotent', ({ uri, expected }) => {
    const display = displayUri(uri);

    expect(display, uri).toBe(expected);
    expect(display, uri).not.toContain(USER);
    expect(displayUri(display), uri).toBe(display);
  });

  it.each([
    [
      '7-bit ESC OSC unterminated',
      `file:///home/${USER}%1B%5D/proj/login.feature`,
      '',
    ],
    [
      '7-bit ESC DCS unterminated',
      `file:///home/${USER}%1B%50/proj/login.feature`,
      '',
    ],
    [
      '7-bit ESC OSC unterminated UNC',
      `//server/Users/${USER}%1B%5D/proj/login.feature`,
      'server',
    ],
    [
      '8-bit C1 DCS introducer loses only its byte',
      `file:///home/${USER}%C2%90foo/proj/login.feature`,
      TARGET,
    ],
    [
      '8-bit C1 DCS introducer loses only its byte in UNC',
      `//server/Users/${USER}%C2%90foo/proj/login.feature`,
      'server/proj/login.feature',
    ],
    [
      'unterminated encoded 8-bit C1 OSC loses only its introducer',
      `file:///home/${USER}%C2%9Dfoo/proj/login.feature`,
      TARGET,
    ],
    [
      'unterminated encoded 8-bit C1 OSC loses only its introducer in UNC',
      `//server/Users/${USER}%C2%9Dfoo/proj/login.feature`,
      'server/proj/login.feature',
    ],
    [
      'unterminated literal 8-bit C1 OSC loses only its introducer',
      `file:///home/${USER}\u009dfoo/proj/login.feature`,
      TARGET,
    ],
    [
      'unterminated literal 8-bit C1 OSC loses only its introducer in UNC',
      `//server/Users/${USER}\u009dfoo/proj/login.feature`,
      'server/proj/login.feature',
    ],
    [
      'literal C1 OSC introducer loses only its byte',
      `file:///home/${USER}\u009d/proj/login.feature`,
      TARGET,
    ],
    [
      'literal C1 DCS introducer loses only its byte',
      `file:///home/${USER}\u0090foo/proj/login.feature`,
      TARGET,
    ],
  ])(
    'keeps the 7-bit/8-bit termination difference for $name',
    (_name, uri, expected) => {
      const display = displayUri(uri);

      expect(display, uri).toBe(expected);
      expect(display, uri).not.toContain(USER);
      expect(displayUri(display), uri).toBe(display);
    },
  );
});

describe('display URI fourteenth-round hardening regressions', () => {
  const TARGET = 'proj/login.feature';

  const dehomes = (
    uri: string,
    expected: string = TARGET,
    parts: string[] = expected.split('/'),
  ): void => {
    const display = displayUri(uri);
    const analysis = analyzePath(uri);

    expect(display, uri).toBe(expected);
    expect(display, uri).not.toContain(USER);
    expect(displayUri(display), uri).toBe(display);
    expect(analysis.absolute, uri).toBe(true);
    expect(analysis.parts, uri).toEqual(parts);
  };

  it.each([
    {
      name: 'C1 CSI between pending hex and home',
      uri: `file:///%6\u009b0m8ome/${USER}/proj/login.feature`,
    },
    {
      name: 'ESC CSI final a between pending hex and home',
      uri: `file:///%6\u001b[a8ome/${USER}/proj/login.feature`,
    },
    {
      name: 'encoded C1 CSI between pending hex and home',
      uri: `file:///%6%C2%9B0m8ome/${USER}/proj/login.feature`,
    },
    {
      name: 'encoded C1 OSC between pending hex and home',
      uri: `file:///%6%C2%9D0%3Bx%078ome/${USER}/proj/login.feature`,
    },
    {
      name: 'encoded ESC CSI final a between pending hex and home',
      uri: `file:///%6%1B%5B0a8ome/${USER}/proj/login.feature`,
    },
    {
      name: 'literal C1 CSI with trailing control before home rest',
      uri: `file:///%6\u009b0;x\u00078ome/${USER}/proj/login.feature`,
    },
    {
      name: 'C1 CSI between pending hex and Users',
      uri: `file:///%5\u009b0m5sers/${USER}/proj/login.feature`,
    },
    {
      name: 'C1 CSI between pending hex and Documents',
      uri: `file:///%4\u009b0m4ocuments and Settings/${USER}/proj/login.feature`,
    },
    {
      name: 'C1 CSI between pending drive colon hex and A',
      uri: `C%3\u009b0mA/Users/${USER}/proj/login.feature`,
    },
    {
      name: 'C1 CSI between pending hex and authority at-sign',
      uri: `file://alice%4\u009b0m0@localhost/home/${USER}/proj/login.feature`,
    },
    {
      name: 'ESC CSI between pending hex and Users in UNC',
      uri: `//server/%5\u001b[0m5sers/${USER}/proj/login.feature`,
      expected: 'server/proj/login.feature',
    },
  ])(
    'removes complete escape spans for $name',
    ({ uri, expected }: { uri: string; expected?: string }) => {
      dehomes(uri, expected ?? TARGET);
      expect(displayUri(uri)).not.toContain(USER);
    },
  );

  it.each([
    '\u001b[a',
    '\u001b[0a',
    '\u001b[f',
    '\u001b[0f',
    '\u001b[A',
    '\u001b[0A',
    '\u001b[F',
    '\u001b[0F',
    '%1B%5B0a',
    '%1B%5B0f',
    '%1B%5BA',
    '%1B%5BF',
    '\u009b0a',
    '\u009b0f',
    '\u009b0A',
    '\u009b0F',
  ])('removes CSI final variants %j between pending hex and home', (gap) => {
    const uri = `file:///%6${gap}8ome/${USER}/proj/login.feature`;
    dehomes(uri);
    expect(displayUri(uri)).not.toContain(USER);
  });

  it.each([
    {
      name: 'duplicate scheme final letters',
      uri: `f\u001b[0fi\u001b[0fle:///home/${USER}/proj/login.feature`,
    },
    {
      name: 'duplicate home final letter',
      uri: `file:///h\u001b[0home/${USER}/proj/login.feature`,
    },
    {
      name: 'duplicate Users final letter',
      uri: `file:///U\u001b[0Users/${USER}/proj/login.feature`,
    },
    {
      name: 'duplicate Documents final letter',
      uri: `file:///D\u001b[0Documents and Settings/${USER}/proj/login.feature`,
    },
    {
      name: 'duplicate C1 CSI home final letter',
      uri: `file:///h\u009bhome/${USER}/proj/login.feature`,
    },
    {
      name: 'duplicate generic ESC home final letter',
      uri: `file:///h\u001bhome/${USER}/proj/login.feature`,
    },
    {
      name: 'duplicate encoded CSI home final letter',
      uri: `file:///h%1B%5B0home/${USER}/proj/login.feature`,
    },
    {
      name: 'duplicate home final letter with encoded rest',
      uri: `file:///h\u001b[0h%6fme/${USER}/proj/login.feature`,
    },
  ])(
    'requires a token boundary before retained final letters for $name',
    ({ uri }) => {
      dehomes(uri);
      expect(displayUri(uri)).not.toContain(USER);
    },
  );

  it.each([
    {
      name: 'encoded home marker after escaped literal backslash',
      uri: `file:///%25\u001b\\68ome/${USER}/proj/login%25252541.feature`,
      expected: 'proj/login%25252541.feature',
    },
    {
      name: 'encoded Users marker in UNC after escaped literal backslash',
      uri: `//server/%25\u001b\\55sers/${USER}/proj/login%25252541.feature`,
      expected: 'server/proj/login%25252541.feature',
    },
    {
      name: 'encoded Documents marker after escaped literal backslash',
      uri: `file:///%25\u001b\\64ocuments and Settings/${USER}/proj/login%25252541.feature`,
      expected: 'proj/login%25252541.feature',
    },
    {
      name: 'encoded drive colon after escaped literal backslash',
      uri: `C%25\u001b\\3A/Users/${USER}/proj/login%25252541.feature`,
      expected: 'proj/login%25252541.feature',
    },
    {
      name: 'encoded authority separator after escaped literal backslash',
      uri: `file://alice%25\u001b\\40server/Users/${USER}/proj/login%25252541.feature`,
      expected: 'server/proj/login%25252541.feature',
    },
  ])(
    'closes cap joins in compact literal maps for $name',
    ({ uri, expected }) => {
      dehomes(uri, expected);
      expect(displayUri(uri)).not.toContain(USER);
    },
  );

  it.each([
    {
      name: 'cap join forming vertical tab stays idempotent',
      uri: '%25252541%25\u001b\\0B',
      expected: '%25252541',
    },
    {
      name: 'cap join forming control bytes stays idempotent',
      uri: '%25\u001b\\03%25252525',
      expected: '%25252525',
    },
    {
      name: 'cap join forming escape introducer stays idempotent',
      uri: '%25\u001b\\1b%25252541',
      expected: '',
    },
  ])('keeps pass-cap cleanup idempotent for $name', ({ uri, expected }) => {
    const display = displayUri(uri);

    expect(display, uri).toBe(expected);
    expect(display, uri).not.toContain(USER);
    expect(displayUri(display), uri).toBe(display);
  });

  it.each([
    {
      name: 'literal escape between Documents and and',
      uri: `file:///Documents\u001b[0m \u001b[0mand Settings/${USER}/proj/login.feature`,
    },
    {
      name: 'literal BEL between Documents and and',
      uri: `file:///Documents\u0007 \u0007and Settings/${USER}/proj/login.feature`,
    },
    {
      name: 'encoded BEL between Documents and and',
      uri: `file:///Documents%07 %07and Settings/${USER}/proj/login.feature`,
    },
  ])('preserves kept whitespace between removal spans for $name', ({ uri }) => {
    dehomes(uri);
    expect(displayUri(uri)).not.toContain(USER);
  });

  it.each([
    {
      name: 'literal BEL and separator run after file scheme',
      uri: `file:\u0007/\u0007//home/a\u001b\\lice/proj/login.feature`,
    },
    {
      name: 'literal SGR separators after file scheme',
      uri: `file:\u001b[0m/\u001b[0m/home/a\u001b\\lice/proj/login.feature`,
    },
    {
      name: 'literal OSC backslash spans after file scheme',
      uri: `file:\u001b]0;x\u001b\\home/a\u001b]0;x\u001b\\lice/proj/login.feature`,
    },
    {
      name: 'literal backslash escape before Users',
      uri: `file:\u001b\\Users/a\u001b\\lice/proj/login.feature`,
    },
  ])('derives home state from split kept pieces for $name', ({ uri }) => {
    dehomes(uri);
    expect(displayUri(uri)).not.toContain(USER);
  });

  it.each([
    {
      name: 'decoded backslash from percent escape',
      uri: '5%%005C',
      expected: '5/',
    },
    {
      name: 'decoded backslash after percent prefix',
      uri: '0%255%00C',
      expected: '0/',
    },
  ])(
    'normalises decoded literal backslashes for $name',
    ({ uri, expected }) => {
      const display = displayUri(uri);

      expect(display, uri).toBe(expected);
      expect(displayUri(display), uri).toBe(display);
    },
  );

  it.each([
    {
      name: 'decoded pending percent before generic ESC hex final',
      uri: `file:///%25\u001b68ome/${USER}/proj/login.feature`,
    },
    {
      name: 'decoded pending percent before C1 CSI',
      uri: `file:///%25\u009b68ome/${USER}/proj/login.feature`,
    },
    {
      name: 'decoded pending percent inside retained CSI final lookahead',
      uri: `file:///\u001b[0h%25\u001b6Fme/${USER}/proj/login.feature`,
    },
    {
      name: 'decoded pending percent H before generic ESC hex final',
      uri: `file:///%25%36\u001b8ome/${USER}/proj/login.feature`,
    },
    {
      name: 'decoded pending percent H before C1 CSI',
      uri: `file:///%25%36\u009b8ome/${USER}/proj/login.feature`,
    },
  ])(
    'resolves pending candidates from decoded effective suffix for $name',
    ({ uri }) => {
      dehomes(uri);
      expect(displayUri(uri)).not.toContain(USER);
    },
  );

  it.each([
    {
      name: 'adjacent encoded ESC before drive final and encoded colon',
      uri: `a%25%31%42@\u001b[0C%3A/Users/${USER}/proj/login.feature`,
    },
    {
      name: 'mixed encoded ESC before drive final and encoded colon',
      uri: `a%25%31B@\u001b[0C%3A/Users/${USER}/proj/login.feature`,
    },
    {
      name: 'adjacent encoded ESC inside retained CSI final lookahead',
      uri: `file:///\u001b[0h%25%31%42[0mome/${USER}/proj/login.feature`,
    },
    {
      name: 'mixed encoded ESC inside retained CSI final lookahead',
      uri: `file:///\u001b[0h%25%31B[0mome/${USER}/proj/login.feature`,
    },
  ])('resolves adjacent encoded escape introducers for $name', ({ uri }) => {
    dehomes(uri);
    expect(displayUri(uri)).not.toContain(USER);
  });

  it.each([
    {
      name: 'adjacent encoded OSC continuation with trailing split',
      uri: `file:///\u001b%25%35%44home/${USER}/proj/login%\u000768.feature`,
      expected: '68.feature',
    },
    {
      name: 'literal encoded OSC continuation with trailing split',
      uri: `file:///\u001b%5Dhome/${USER}/proj/login%\u000768.feature`,
      expected: '68.feature',
    },
    {
      name: 'nested encoded OSC continuation with trailing split',
      uri: `file:///\u001b%255Dhome/${USER}/proj/login%\u000768.feature`,
      expected: '68.feature',
    },
    {
      name: 'unterminated encoded OSC consumes remainder',
      uri: `file:///\u001b%25%35%44home/${USER}/proj/login.feature`,
      expected: '',
    },
  ])(
    'defers immediate sanitize while an introducer awaits percent continuation for $name',
    ({ uri, expected }) => {
      const display = displayUri(uri);

      expect(display, uri).toBe(expected);
      expect(display, uri).not.toContain(USER);
      expect(displayUri(display), uri).toBe(display);
    },
  );

  it.each([
    {
      name: 'pass-cap escape-gap escape introducer join',
      uri: '%5%2525254%1%423',
    },
    {
      name: 'pass-cap escape-gap authority percent join',
      uri: '%5%2525254%25%31%42%33@ome%36%C2%9B',
    },
  ])('keeps cap cleanup idempotent for $name', ({ uri }) => {
    const display = displayUri(uri);

    expect(display, uri).not.toContain(USER);
    expect(display, uri).not.toContain('%5C');
    expect(displayUri(display), uri).toBe(display);
  });

  it('stays idempotent across a deterministic control, escape and percent-shape matrix', () => {
    const gaps = [
      '\u0007',
      '%07',
      '\u001b[0m',
      '%1B%5B0m',
      '\u001b]0;x\u0007',
      '%1B%5D0%3Bx%07',
      '\u009b0m',
      '%C2%9B0m',
      '\u009d0;x\u0007',
      '%C2%9D0%3Bx%07',
      '\u001b/',
      '%1B%2F%07',
      '\u001b\\',
      '%25\u001b\\1b',
      '%25%31%42',
      '\u001b[0h',
      '\u001b6',
      '%C2%9B',
      '%E2%80%AE',
      '%C3%07%A9',
      '%FF',
    ];
    const prefixes = [
      `file:///home/${USER}/proj/login.feature`,
      `file:///Users/${USER}/proj/login.feature`,
      `C:/Users/${USER}/proj/login.feature`,
      `//server/Users/${USER}/proj/login.feature`,
      `file://alice@localhost/home/${USER}/proj/login.feature`,
      `file:///%6%078ome/${USER}/proj/login.feature`,
      `%25252541%25\u001b\\0B`,
    ];
    for (const gap of gaps) {
      for (const base of prefixes) {
        for (const uri of [
          base.replace('alice', `a${gap}lice`),
          base.replace('/home/', `/%6${gap}8ome/`),
          `${base}${gap}`,
          `file:///${gap}/${USER}/proj/login.feature`,
        ]) {
          const first = displayUri(uri);
          expect(first, uri).not.toContain('undefined');
          expect(displayUri(first), uri).toBe(first);
        }
      }
    }
  });
});
