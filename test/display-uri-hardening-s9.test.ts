import { afterEach, describe, expect, it } from 'vitest';
import { compareBaseline, readBaseline } from '../src/baseline.js';
import { analyzePath } from '../src/display-path.js';
import { parseLegacyJson } from '../src/input/legacy.js';
import { displayUri } from '../src/summary.js';
import { cleanupTempDirs, makeTempDir, writeText } from './baseline-helpers.js';

const USER = 'alice';

afterEach(cleanupTempDirs);

describe('display URI encoded authority backslashes', () => {
  it.each([
    {
      name: 'single-encoded localhost authority',
      uri: `file://localhost%5Chome%5C${USER}%5Cproj%5Clogin.feature`,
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
      uri: `file://server%255Cshare%255CUsers%255C${USER}%255Cproj%255Clogin.feature`,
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
      `file://localhost%5Chome%5C${USER}%5Cproj%5Clogin.feature`,
      `file://server%255Cshare%255CUsers%255C${USER}%255Cproj%255Clogin.feature`,
      `C%3A/Users/${USER}/proj/login.feature`,
      ` file:///home/${USER}/proj/login.feature`,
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
      uri: `file:///%FF%2Fhome%2F${USER}%2Fproj%2Flogin.feature`,
      expected: '%FF/proj/login.feature',
    },
    {
      name: 'invalid two-byte sequence before encoded slash',
      uri: `file:///%C3%28%2Fhome%2F${USER}%2Fproj%2Flogin.feature`,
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
      uri: ` file:///home/${USER}/proj/login.feature`,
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
      uri: `fi\u0007le:///home/${USER}/proj/login.feature`,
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
      uri: `C%3A/Users/${USER}/proj/login.feature`,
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
      ` file:///home/${USER}/proj/login.feature`,
      `C%3A/Users/${USER}/proj/login.feature`,
      `file:%43:/Users/${USER}/proj/login.feature`,
      `file://localhost%5Chome%5C${USER}%5Cproj%5Clogin.feature`,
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
      uri: `file:///home/.%20/${USER}/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'parent with trailing space',
      uri: `file:///home/.. /${USER}/proj/login.feature`,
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
      uri: 'file:///x/C:/y/z',
      expected: 'x/y/z',
    },
    {
      name: 'encoded drive token in the last-three window',
      uri: 'file:///x/C%3A/y/z',
      expected: 'x/y/z',
    },
    {
      name: 'file-scheme segment after a home user',
      uri: `file:///home/${USER}/file:/proj/login.feature`,
      expected: 'proj/login.feature',
    },
    {
      name: 'drive token after earlier segments',
      uri: 'file:///a/b/C:/proj/login.feature',
      expected: 'b/proj/login.feature',
    },
    {
      name: 'control-only segment between directories',
      uri: `file:///home/${USER}/\u0007/proj/login.feature`,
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

  it('keeps display URI analysis idempotent for every edge form', () => {
    for (const uri of [
      `file://localhost%5Chome%5C${USER}%5Cproj%5Clogin.feature`,
      `file://server%255Cshare%255CUsers%255C${USER}%255Cproj%255Clogin.feature`,
      `file:///%FF%2Fhome%2F${USER}%2Fproj%2Flogin.feature`,
      `file:///%C3%28%2Fhome%2F${USER}%2Fproj%2Flogin.feature`,
      `C%3A/Users/${USER}/proj/login.feature`,
      `file:///home/.%20/${USER}/proj/login.feature`,
      `file:///home/.. /${USER}/proj/login.feature`,
      ` file:///home/${USER}/proj/login.feature`,
      `fi\u0007le:///home/${USER}/proj/login.feature`,
      'file:///x/C:/y/z',
      `file:///home/${USER}/file:/proj/login.feature`,
      `file:///home/${USER}/\u0007/proj/login.feature`,
    ]) {
      const display = displayUri(uri);
      expect(displayUri(display), uri).toBe(display);
    }
  });

  it('keeps baseline normalization stable across repeated display URI calls', async () => {
    const dir = await makeTempDir('tolkira-display-hardening-');
    const rawUris = [
      'file:///x/C:/y/z',
      `file:///home/${USER}/file:/proj/login.feature`,
      'file:///a/b/C:/proj/login.feature',
      `file:///home/${USER}/\u0007/proj/login.feature`,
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
