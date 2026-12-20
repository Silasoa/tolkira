import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

function readDoc(relative: string): string {
  return readFileSync(new URL(`../${relative}`, import.meta.url), 'utf8');
}

function normalized(text: string): string {
  return text.replaceAll(/\s+/g, ' ');
}

function section(text: string, startMarker: string, endMarker: string): string {
  const start = text.indexOf(startMarker);
  if (start < 0) throw new Error(`Missing marker: ${startMarker}`);
  const end = text.indexOf(endMarker, start + startMarker.length);
  if (end < 0) throw new Error(`Missing end marker: ${endMarker}`);
  return text.slice(start, end);
}

function markdownRow(text: string, area: string): string {
  const start = text.indexOf(`| ${area} |`);
  if (start < 0) throw new Error(`Missing row: ${area}`);
  const end = text.indexOf('\n| ', start + 1);
  return text.slice(start, end < 0 ? text.length : end);
}

const agent = readDoc('docs/AGENT-INTERFACE.md');
const limitations = readDoc('docs/LIMITATIONS.md');
const architecture = readDoc('docs/ARCHITECTURE.md');
const backlog = readDoc('docs/BACKLOG.md');

describe('S9 display-URI hardening documentation', () => {
  it('pins the hardened AGENT-INTERFACE display-URI contract and removes the B-067 exclusion', () => {
    const text = normalized(
      section(
        agent,
        'The summary does not expose absolute input paths.',
        '## Recommended agent workflow',
      ),
    );

    expect(text).not.toContain('The home comparison decodes once');
    expect(text).not.toContain('outside the no-user-name guarantee (B-067)');
    expect(text).not.toContain('is not treated as home');
    expect(text).toMatch(/four decode passes/i);
    expect(text).toMatch(/invalid `%`/);
    expect(text).toMatch(/invalid UTF-8/);
    expect(text).toMatch(/freezes only the invalid leading byte/i);
    expect(text).toContain('`%FF` stays `%FF`');
    expect(text).toMatch(/resumes decoding subsequent valid `%XX` groups/);
    expect(text).toMatch(/`%2F`\/`%5C`\/`%40`/);
    expect(text).toMatch(/double-encoded/);
    expect(text).toMatch(/adjacent home segments/);
    expect(text).toMatch(/trailing Windows dots\/spaces/);
    expect(text).toMatch(/all-dot\+space/);
    expect(text).toMatch(/encoded authority/);
    expect(text).toMatch(/decoded backslashes/);
    expect(text).toMatch(/encoded drive colon/);
    expect(text).toMatch(/parent segment cannot cancel a home root/);
    expect(text).toMatch(/idempoten/i);
    expect(text).toMatch(/linear/i);
    expect(text).toMatch(/re-baselin/i);
    expect(text).toMatch(/0\.9\.0/);
    expect(text).toContain('`ReportModel` raw URIs');
    expect(text).toMatch(/attachment and log bodies/);
    expect(text).toMatch(/compatibility sidecar raw URIs stay unchanged/);
    expect(text).toMatch(/single-line-sanitized/);
    expect(text).toContain(
      'ordinary relative and absolute URIs stay byte-identical',
    );
    expect(text).toContain('relative path that starts with a home segment');
    expect(text).toContain('five-pass encoded home name');
    expect(text).toContain('following user segment can remain visible');
    expect(text).toContain('LIMITATIONS.md');
    expect(text).toContain('BACKLOG.md');
    expect(text).toContain('shares `analyzePath` with `displayUri`');
    expect(text).toContain(
      'URL-specific normalizer removes literal UTF-8 BOMs',
    );
    expect(text).toContain('all `Cc`/line controls including tab, LF and CR');
    expect(text).toContain('decodes the cleaned URI once');
    expect(text).toContain('sanitizes the whole decoded analysis text');
    expect(text).toContain('non-BMP `Cf` surrogate pairs as one unit');
    expect(text).toContain(
      'decoded segment is split only after its ANSI/OSC sequences are removed',
    );
    expect(text).toContain('encoded OSC/CSI payloads cannot split mid-escape');
    expect(text).toContain(
      'There is no 65,536 raw code-unit decoded classification window',
    );
    expect(text).toContain('former first 65,536 raw code units truncation');
    expect(text).toContain(
      'fit, straddle or start beyond 65,536 raw code units',
    );
    expect(text).toContain('Repeated leading `file:` prefixes');
    expect(text).toContain('single cursor without re-cleaning or re-decoding');
    expect(text).toContain('literal UNC');
    expect(text).toContain(
      'authority analysis runs even without a `file:` scheme',
    );
    expect(text).toContain(
      'decoded authority is split at its first decoded `/` or `\\` into host and remainder',
    );
    expect(text).toContain(
      'userinfo (`@`) is stripped only from the host part',
    );
    expect(text).toContain('encoded separators directly before `@`');
    expect(text).toContain('single decoded representation and raw-offset map');
    expect(text).toContain(
      'authority-derived text is not decoded a second time',
    );
    expect(text).toContain('encoded leading authority separators');
    expect(text).toContain('Each decoded segment is sanitized');
    expect(text).toContain('control-only decoded segment is skipped');
    expect(text).toContain('typed-array raw-offset map and frozen-flag bits');
    expect(text).toContain(
      'pre-scan that requires a syntactically valid `%XX` escape that actually decodes before allocating',
    );
    expect(text).toContain('`%FF` or `%C3`-only inputs allocate no offset map');
    expect(text).toContain('BOM-preserving');
    expect(text).toContain('arrayBuffers/external/RSS and post-GC evidence');
    expect(text).toContain('former 65,536 raw code-unit classification window');
    expect(text).toContain('five-pass encoded authority home name or userinfo');
    expect(text).toMatch(/file:\/\/<user>%2525252540localhost/);
    expect(text).toContain('short raw-URI cache');
    expect(text).not.toContain('short raw URI/segment');
    expect(text).toContain(
      'newly adjacent `%XX` units decode on a later pass within the four-pass cap',
    );
    expect(text).toContain(
      'escape/control span containing `/` or `\\` contributes a separator',
    );
    expect(text).toContain(
      'home token split by such a span still matches when the joined neighbours form a home token',
    );
    expect(text).toContain(
      'repeated escape spans inside the same token are checked together',
    );
    expect(text).toContain(
      'bounded 64-raw-unit lookahead on each side of the span',
    );
    expect(text).toContain(
      'in `%C3%28` only `%C3` freezes while `%28` can still decode',
    );
    expect(text).toContain(
      'raw slices preserve `%C3%28` after literal separators and an encoded-separator authority remainder can render `%C3(`',
    );
    expect(text).toContain(
      'boundary-preserving literal/percent-encoded ANSI/control separator removal',
    );
    expect(text).toContain('decoded-control/`Cf` adjacency recovery');
  });

  it('documents remaining display-URI edge classes and the edge baseline migration in LIMITATIONS', () => {
    const text = normalized(markdownRow(limitations, 'Display URI'));

    expect(text).toMatch(/display[- ]URI/i);
    expect(text).toMatch(/edge display URI/i);
    expect(text).toMatch(/four decode passes/i);
    expect(text).toContain(
      'removes literal BOMs and other `Cf`, ANSI/OSC/bidi and all `Cc`/line controls including tab, LF and CR',
    );
    expect(text).toMatch(/invalid UTF-8/);
    expect(text).toMatch(/freezes only the invalid leading bytes/);
    expect(text).toMatch(/resumes decoding subsequent valid `%XX` groups/);
    expect(text).toMatch(/`%2F`\/`%5C`\/`%40`/);
    expect(text).toMatch(/encoded authority/);
    expect(text).toMatch(/decoded backslashes/);
    expect(text).toMatch(/encoded drive colons/);
    expect(text).toMatch(/trailing dot\/space dot segments/);
    expect(text).toMatch(/all-dot\+space/);
    expect(text).toMatch(/parent segment cannot cancel a home root/);
    expect(text).toMatch(/idempotent/i);
    expect(text).toMatch(/linear/i);
    expect(text).toMatch(/Ordinary URIs stay byte-identical/);
    expect(text).toMatch(
      /relative path that starts with a home segment stays unchanged/,
    );
    expect(text).toMatch(/`ReportModel` raw URIs/);
    expect(text).toMatch(/attachment or log bodies/);
    expect(text).toMatch(/B-068/);
    expect(text).toMatch(/compatibility sidecar raw URIs stay unchanged/);
    expect(text).toMatch(/five-pass encoded home name is not recognized/);
    expect(text).toMatch(/following user segment can remain visible/);
    expect(text).toMatch(/re-baselin/i);
    expect(text).toMatch(/0\.9\.0/);
    expect(text).toContain('decodes the cleaned URI once');
    expect(text).toContain('sanitizes the whole decoded analysis text');
    expect(text).toContain('non-BMP `Cf` surrogate pairs as one unit');
    expect(text).toContain(
      'encoded separators inside OSC/CSI payloads cannot split mid-escape',
    );
    expect(text).toContain('first 65,536 raw code units');
    expect(text).toContain(
      'former first 65,536 raw code units decoded classification window is removed',
    );
    expect(text).toContain(
      'fits, straddles or starts beyond 65,536 raw code units',
    );
    expect(text).toContain('Repeated leading `file:` prefixes');
    expect(text).toContain('consumed with one cursor without re-cleaning');
    expect(text).toContain('literal UNC');
    expect(text).toContain('splits the decoded authority at the first decoded');
    expect(text).toContain('strips userinfo (`@`) only from the host part');
    expect(text).toContain('encoded separators directly before `@`');
    expect(text).toContain('single decoded representation and raw-offset map');
    expect(text).toContain('authority text is not decoded twice');
    expect(text).toContain('encoded leading authority separators');
    expect(text).toContain('Each decoded segment is sanitized');
    expect(text).toContain('control-only decoded segment is skipped');
    expect(text).toContain('typed-array raw-end offsets with frozen-flag bits');
    expect(text).toContain(
      'pre-scan that requires a syntactically valid percent escape that actually decodes before allocating output',
    );
    expect(text).toContain('`%FF` or `%C3`-only inputs allocate no offset map');
    expect(text).toContain('BOM-preserving UTF-8 decoder');
    expect(text).toContain('arrayBuffers/external/RSS');
    expect(text).toContain(
      'five-pass encoded authority home name or userinfo separator is likewise not recognized',
    );
    expect(text).toContain('short raw-URI cache');
    expect(text).not.toContain('short raw-URI/segment');
    expect(text).toContain(
      'newly adjacent `%XX` units can decode on a later pass within the four-pass cap',
    );
    expect(text).toContain(
      'escape/control span containing `/` or `\\` contributes a separator',
    );
    expect(text).toContain(
      'home token split by such a span still matches when the joined neighbours form a home token',
    );
    expect(text).toContain('repeated escape spans in the same token');
    expect(text).toContain(
      'joined-neighbour lookahead is bounded to 64 raw code units on each side of a span',
    );
    expect(text).toContain(
      'in `%C3%28` only `%C3` freezes while `%28` can still decode',
    );
    expect(text).toContain(
      'raw slices preserve `%C3%28` after literal separators and an encoded-separator authority remainder can render `%C3(`',
    );
  });

  it('pins ARCHITECTURE display-URI analysis and linear identity guarantees', () => {
    const text = normalized(
      section(
        architecture,
        '- `displayUri` shares `analyzePath`',
        '- One comparator in `src/text`',
      ),
    );

    expect(text).toContain('literal BOMs');
    expect(text).toContain(
      'ANSI/OSC/bidi and all `Cc`/line controls including tab, LF and CR',
    );
    expect(text).toContain(
      'decoded backslashes in the authority count as separators',
    );
    expect(text).toContain('before absolute checks and splitting');
    expect(text).toContain(
      'encoded drive colon with a literal separator is drive-absolute',
    );
    expect(text).toContain('one shared fatal UTF-8 decoder');
    expect(text).toContain('freezes only its invalid leading bytes');
    expect(text).toContain('resumes the following valid escapes');
    expect(text).toContain('classifies its kind once');
    expect(text).toContain('linear');
    expect(text).toContain(
      'empty-display segments and drive-token or `file:`-prefix segments are dropped',
    );
    expect(text).toContain('idempotent and linear');
    expect(text).toContain('five-pass encoded home name stays raw');
    expect(text).toContain('following user segment can remain visible');
    expect(text).toMatch(/re-baselining with 0\.9\.0/);
    expect(text).toContain(
      'decodes the cleaned URI once with at most four passes',
    );
    expect(text).toContain('sanitizes the whole decoded analysis text');
    expect(text).toContain('non-BMP `Cf` surrogate pairs as one unit');
    expect(text).toContain('segments split only after ANSI/OSC removal');
    expect(text).toContain('consumes repeated leading `file:` prefixes');
    expect(text).toContain('literal UNC');
    expect(text).toContain(
      'removes the authority whenever the decoded sanitized leading prefix is `//`',
    );
    expect(text).toContain('first decoded `/` or `\\` into host and remainder');
    expect(text).toContain(
      'encoded separators directly before `@` remain userinfo',
    );
    expect(text).toContain('single decoded representation and raw-offset map');
    expect(text).toContain(
      'authority-derived text is not decoded a second time',
    );
    expect(text).toContain('first 65,536 raw code units');
    expect(text).toContain(
      'former first 65,536 raw code units decoded classification window is removed',
    );
    expect(text).toContain(
      'fit, straddle or start beyond 65,536 raw code units',
    );
    expect(text).toContain('Each decoded segment is sanitized');
    expect(text).toContain('control-only decoded segment is skipped');
    expect(text).toContain('typed-array raw-end offsets with frozen-flag bits');
    expect(text).toContain(
      'pre-scan that requires a syntactically valid `%XX` escape that actually decodes before allocating output',
    );
    expect(text).toContain('`%FF`/`%C3`-only inputs allocate no offset map');
    expect(text).toContain(
      'BOM-preserving so sanitizer removal stays explicit',
    );
    expect(text).toContain(
      'encoded-separator authority uses its single-decoded remainder',
    );
    expect(text).toContain(
      'five-pass encoded authority home name or userinfo separator is likewise not recognized',
    );
    expect(text).toContain('short raw-URI cache');
    expect(text).not.toContain('short raw-URI/segment');
    expect(text).toContain(
      'newly adjacent `%XX` units decode on a later pass within the four-pass cap',
    );
    expect(text).toContain(
      'escape/control span containing `/` or `\\` contributes a separator',
    );
    expect(text).toContain(
      'in `%C3%28` only `%C3` freezes while `%28` can still decode',
    );
    expect(text).toContain(
      'raw slices preserve `%C3%28` after literal separators and an encoded-separator authority remainder can render `%C3(`',
    );
  });

  it('pins BACKLOG B-067 resolution, commits and the decode-cap decision', () => {
    const normalizedBacklog = normalized(backlog);
    expect(normalizedBacklog).not.toContain('| B-067 |');
    const resolved = normalized(
      section(
        backlog,
        '**B-067 Display-URI hardening**',
        '**B-069 Featureless Messages grouping**',
      ),
    );
    expect(resolved).toContain('Red `70a59a4`');
    expect(resolved).toContain('`7960a93`');
    expect(resolved).toContain('`3c30506`');
    expect(resolved).toContain('fixer `1cc3878`');
    expect(resolved).toContain('second-round fixer `5a1358c`');
    expect(resolved).toContain('third-round fixer');
    expect(resolved).toContain('fourth-round fixer `4a25142`');
    expect(resolved).toContain('follow-up fixer `681c8e4`');
    expect(resolved).toContain('URL-specific analysis normalizer');
    expect(resolved).toContain('65,536 raw code units');
    expect(resolved).toContain('typed-array raw-start/end offsets');
    expect(resolved).toContain(
      'pre-scan requires a syntactically valid percent escape that actually decodes before allocating output',
    );
    expect(resolved).toContain('five-pass');
    expect(resolved).toContain('following user segment can remain visible');
    expect(resolved).toContain('0.9.0');
    expect(resolved).toMatch(/host rows 1[–-]5/);
    expect(resolved).toContain('short raw-URI cache');
    expect(resolved).not.toContain('short raw-URI/segment');
    expect(resolved).toContain(
      'newly adjacent `%XX` units decode on a later pass within the four-pass cap',
    );
    expect(resolved).toContain(
      'escape/control span containing `/` or `\\` contributes a separator',
    );
    expect(resolved).toContain(
      'in `%C3%28` only `%C3` freezes while `%28` can still decode',
    );
    expect(resolved).toContain('prefix repeats');
    expect(resolved).toContain('former first 65,536 raw code units');
    expect(resolved).toContain(
      'single decoded representation and raw-offset map',
    );
    expect(resolved).toContain(
      'authority-derived text is not decoded a second time',
    );
    expect(resolved).toContain(
      'five-pass encoded authority home name or userinfo separator',
    );
    expect(resolved).toContain('dist/cli.js');
    expect(resolved).toContain('dist/index.js');

    const decision = normalized(
      section(
        backlog,
        '**Display-URI decode cap and analysis window.**',
        '**Environment/CI metadata field caps.**',
      ),
    );
    expect(decision).toContain('four nested percent passes');
    expect(decision).toContain('five-pass encoded separator or home name');
    expect(decision).toContain('following user segment can remain visible');
    expect(decision).toContain('first 65,536 raw code units');
    expect(decision).toContain('encoded scheme/root/drive');
    expect(decision).toContain('typed-array raw-start/end boundary maps');
    expect(decision).toContain('LIMITATIONS.md');
    expect(decision).toContain('AGENT-INTERFACE.md');
    expect(decision).toContain('Trigger:');
    expect(decision).toContain('no double decoding');
    expect(decision).toContain('no window residual remains');
    expect(decision).toContain(
      '`%FF`/`%C3`-only inputs allocate no offset map',
    );
    expect(decision).toContain('just-fits, straddling and fully-beyond');
  });
});
