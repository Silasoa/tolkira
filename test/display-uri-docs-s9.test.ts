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
const redRun = readDoc('openspec/changes/ci-gate-agent-model/red-run-s9.md');
const tasks = readDoc('openspec/changes/ci-gate-agent-model/tasks.md');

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
    expect(text).not.toContain('typed-array raw-offset map');
    expect(text).not.toContain('64-raw-unit lookahead');
    expect(text).not.toContain('decodes the cleaned URI once');
    expect(text).not.toContain('sanitizes the whole decoded analysis text');
    expect(text).toContain(
      'in at most four bounded decode+sanitize passes plus up to four gap-only cleanup rounds (at most eight decode iterations)',
    );
    expect(text).toContain(
      'each pass percent-decodes valid escapes and removes ANSI/OSC escapes',
    );
    expect(text).toMatch(/invalid `%`/);
    expect(text).toMatch(/invalid UTF-8/);
    expect(text).toContain('freezes only the invalid leading byte(s)');
    expect(text).toContain('`%FF` stays `%FF`');
    expect(text).toMatch(/resumes decoding subsequent valid `%XX` groups/);
    expect(text).toContain(
      'Permanently invalid bytes or sequences (`%FF`, overlong `%E0%80%80`, standalone continuation bytes that never gain a valid leading byte) stay opaque and raw',
    );
    expect(text).not.toMatch(/\blone continuation/);
    expect(text).toContain(
      'an invalid fragment can decode on a later pass once a removed control makes its bytes adjacent valid `%XX` units',
    );
    expect(text).toContain(
      'file://alice%40localhost%2F%C3%07%A9/login.feature',
    );
    expect(text).toContain('é/login.feature');
    expect(text).toContain('`%2F`/`%5C`/`%40`');
    expect(text).toContain('double-encoded');
    expect(text).toContain('adjacent home segments');
    expect(text).toContain('trailing Windows dots/spaces');
    expect(text).toContain('all-dot+space');
    expect(text).toContain('encoded authority');
    expect(text).toContain('decoded backslashes');
    expect(text).toContain('encoded drive colon');
    expect(text).toContain('parent segment cannot cancel a home root');
    expect(text).toMatch(/idempoten/i);
    expect(text).toMatch(/linear/i);
    expect(text).toMatch(/re-baselin/i);
    expect(text).toContain('0.9.0');
    expect(text).toContain('`ReportModel` raw URIs');
    expect(text).toContain('attachment and log bodies');
    expect(text).toContain('compatibility sidecar raw URIs stay unchanged');
    expect(text).toContain('single-line');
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
    expect(text).toContain(
      'one linear precomputation of complete kept-token runs',
    );
    expect(text).toContain(
      'built from kept, decoded and sanitized characters only',
    );
    expect(text).toContain('never increments an existing separator run');
    expect(text).toContain('`file:/span/` are guarded');
    expect(text).toContain(
      '`file:<span>/userinfo@` authority marker is still preserved',
    );
    expect(text).toContain(
      'joins `file:` and `[A-Za-z]:` tokens across removed spans and joins an authority `localhost` host',
    );
    expect(text).toContain(
      'Inside the authority token, a span that reaches `@` before the next kept separator is dropped without inserting a separator so userinfo stays a unit',
    );
    expect(text).toContain(
      'this `@` exception applies only to authority userinfo and not to path context',
    );
    expect(text).toContain(
      'There is no fixed lookahead window or raw-slice lookahead',
    );
    expect(text).not.toContain('no raw `t.slice`');
    expect(text).toContain('non-BMP `Cf` surrogate pairs as one unit');
    expect(text).toContain(
      'decoded segment is split only after its ANSI/OSC sequences are removed',
    );
    expect(text).toContain('encoded OSC/CSI payloads cannot split mid-escape');
    expect(text).toContain('decoded-control/`Cf` adjacency recovery');
    expect(text).toContain('%HH` escape join the token');
    expect(text).toContain(
      'adjacent slash-bearing removed spans preserve separator multiplicity',
    );
    expect(text).toContain('zero-width boundaries');
    expect(text).toContain(
      'Contributed separators are zero-width in raw maps in both literal-base and decoded views',
    );
    expect(text).toContain(
      "post-home user token suppresses every contributed-separator candidate at every length and in every state until the region's next true kept separator",
    );
    expect(text).toContain(
      'over-drops the following segment as a deliberate privacy-first trade-off limited to malformed gap inputs',
    );
    expect(text).toContain(
      'A lone ESC, C1 CSI or malformed escape prefix does not consume the first ASCII letter of a `file:` or drive or home/`Users` token',
    );
    expect(text).toContain('matching per effective character');
    expect(text).toContain('fast path is allocation-free');
    expect(text).toContain('D%6f%63uments%20and%20Settings');
    expect(text).toContain(
      'leading candidate needed for `//` authority or a root is not suppressed unless it would precede a `file:` or drive token or an existing separator run of two or more',
    );
    expect(text).toContain(
      'removed raw spans, dropped separator gaps and trimmed edge bytes',
    );
    expect(text).toContain(
      'Returning a sanitized view rebuilds its unit maps so newly adjacent `%XX` units decode on a later pass within the four-pass cap',
    );
    expect(text).toContain(
      'Residual percent encodings after the four-pass cap are emitted from their kept raw spans so the output stays re-parse-stable',
    );
    expect(text).toContain('stay raw/literal on that pass');
    expect(text).toContain('dropped separator gaps');
    expect(text).toContain(
      'There is no 65,536 raw code-unit decoded classification window',
    );
    expect(text).toContain('former first 65,536 raw code units truncation');
    expect(text).toContain(
      'fit, straddle or start beyond 65,536 raw code units',
    );
    expect(text).toContain('Repeated leading `file:` prefixes');
    expect(text).toContain('single cursor without re-cleaning or re-decoding');
    expect(text).toContain(
      'For a relative URI `analyzePath` returns `{ absolute: false, path, parts: [] }`',
    );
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
    expect(text).toContain(
      'encoded separators directly before `@` stay part of userinfo',
    );
    expect(text).toContain(
      'single decoded representation and raw-start/end boundary map',
    );
    expect(text).toContain(
      'authority-derived text is not decoded a second time',
    );
    expect(text).toContain('encoded leading authority separators');
    expect(text).toContain('Each decoded segment is sanitized');
    expect(text).toContain('control-only decoded segment is skipped');
    expect(text).toContain(
      'typed-array raw-start/end boundary maps (`b` raw starts with wide/provisional bits, `a` raw ends)',
    );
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
    expect(text).not.toContain('bounded 64-raw-unit lookahead');
    expect(text).not.toContain('bounded to 64 raw code units');
    expect(text).toContain(
      'in `%C3%28` only `%C3` freezes while `%28` can still decode',
    );
    expect(text).toContain(
      'raw slices preserve `%C3%28` after literal separators and an encoded-separator authority remainder can render `%C3(`',
    );
    expect(text).toContain(
      'complete-kept-token literal/percent-encoded ANSI/control separator handling',
    );
    expect(text).toContain('CSI final byte only in `0x40`-`0x7E`');
    expect(text).toContain(
      'a non-BMP astral code point at the final position keeps its two-unit malformed consume',
    );
    expect(text).toContain('stops before a valid `%HH` percent escape');
    expect(text).toContain('removed authority span containing `@`');
    expect(text).toContain('synthetic authority `@`');
    expect(text).toContain('compact literal raw base');
    expect(text).toContain('literal authority maps stay aligned');
    expect(text).toContain('residual `%3A` colon');
    expect(text).toContain(
      'all removed raw spans, including internal control spans that contributed no separator',
    );
    expect(text).toContain(
      'every decoded escape checks raw contiguity, including single-byte decodes',
    );
    expect(text).toContain(
      'non-contiguous raw bytes stitches only kept raw chunks or falls back to the decoded character',
    );
  });

  it('documents remaining display-URI edge classes and the edge baseline migration in LIMITATIONS', () => {
    const text = normalized(markdownRow(limitations, 'Display URI'));

    expect(text).toMatch(/display[- ]URI/i);
    expect(text).toMatch(/edge display URI/i);
    expect(text).toContain('at most four bounded decode+sanitize passes');
    expect(text).toContain(
      'removes literal BOMs and other `Cf`, ANSI/OSC/bidi and all `Cc`/line controls including tab, LF and CR',
    );
    expect(text).toContain(
      'Each pass percent-decodes valid escapes and sanitizes the whole decoded analysis text by code point',
    );
    expect(text).toMatch(/invalid UTF-8/);
    expect(text).toContain('freezes only the invalid leading bytes');
    expect(text).toMatch(/resumes decoding subsequent valid `%XX` groups/);
    expect(text).toContain('`%2F`/`%5C`/`%40`');
    expect(text).toContain('encoded authority');
    expect(text).toContain('decoded backslashes');
    expect(text).toContain('encoded drive colons');
    expect(text).toContain('trailing dot/space dot segments');
    expect(text).toContain('all-dot+space');
    expect(text).toContain('parent segment cannot cancel a home root');
    expect(text).toMatch(/idempotent/i);
    expect(text).toMatch(/linear/i);
    expect(text).toContain('Ordinary URIs stay byte-identical');
    expect(text).toContain(
      'relative path that starts with a home segment stays unchanged',
    );
    expect(text).toContain('`ReportModel` raw URIs');
    expect(text).toContain('attachment or log bodies');
    expect(text).toContain('B-068');
    expect(text).toContain('compatibility sidecar raw URIs stay unchanged');
    expect(text).toContain('five-pass encoded home name is not recognized');
    expect(text).toContain('following user segment can remain visible');
    expect(text).toMatch(/re-baselin/i);
    expect(text).toContain('0.9.0');
    expect(text).toContain(
      'Permanently invalid bytes and sequences (`%FF`, overlong `%E0%80%80`, standalone continuation bytes that never gain a valid leading byte) stay opaque and raw',
    );
    expect(text).not.toMatch(/\blone continuation/);
    expect(text).toContain(
      'an invalid fragment can decode on a later pass once a removed control makes its bytes adjacent valid `%XX` units',
    );
    expect(text).toContain(
      'file://alice%40localhost%2F%C3%07%A9/login.feature',
    );
    expect(text).toContain('é/login.feature');
    expect(text).toContain(
      'Contributed separators are zero-width in raw maps in both literal-base and decoded views',
    );
    expect(text).toContain(
      "post-home user token suppresses every contributed-separator candidate at every length and in every state until the region's next true kept separator",
    );
    expect(text).toContain(
      'over-drops the following segment as a deliberate privacy-first trade-off limited to malformed gap inputs',
    );
    expect(text).toContain(
      'A lone ESC, C1 CSI or malformed escape prefix does not consume the first ASCII letter of a `file:` or drive or home/`Users` token',
    );
    expect(text).toContain('matching per effective character');
    expect(text).toContain('fast path is allocation-free');
    expect(text).toContain('D%6f%63uments%20and%20Settings');
    expect(text).toContain(
      'Leading candidates are suppressed before a `file:` or drive token or an existing separator run of two or more',
    );
    expect(text).toContain(
      'removed raw spans, dropped separator gaps and trimmed edge bytes',
    );
    expect(text).toContain(
      'Returning a sanitized view rebuilds its per-unit maps so newly adjacent `%XX` units can decode on a later pass within the four-pass cap',
    );
    expect(text).toContain(
      'Residual percent encodings after the four-pass cap are emitted from their kept raw spans so the output stays re-parse-stable',
    );
    expect(text).toContain(
      'every authority-remainder segment still containing any syntactically valid `%HH` also uses kept raw slicing',
    );
    expect(text).toContain(
      'splits decoded segments only after ANSI/OSC removal',
    );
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
    expect(text).toContain(
      '`analyzePath` returns `{ absolute: false, path, parts: [] }` for a relative URI',
    );
    expect(text).toContain('literal UNC');
    expect(text).toContain('splits the decoded authority at the first decoded');
    expect(text).toContain('strips userinfo (`@`) only from the host part');
    expect(text).toContain(
      'encoded separators directly before `@` stay userinfo',
    );
    expect(text).toContain(
      'single decoded representation and raw-start/end boundary map',
    );
    expect(text).toContain('authority text is not decoded twice');
    expect(text).toContain('encoded leading authority separators');
    expect(text).toContain(
      'one linear precomputation of complete kept-token runs',
    );
    expect(text).toContain('never increments an existing separator run');
    expect(text).toContain('`file:/span/` are guarded');
    expect(text).toContain(
      'Inside the authority token, a span that reaches `@` before the next kept separator is dropped without inserting a separator so userinfo stays a unit',
    );
    expect(text).toContain(
      'this `@` exception applies only to authority userinfo, not to path context',
    );
    expect(text).toContain(
      'there is no fixed lookahead window or raw-slice lookahead',
    );
    expect(text).not.toContain('or raw slice');
    expect(text).toContain('non-BMP `Cf` surrogate pairs as one unit');
    expect(text).toContain('%HH` escape join the token');
    expect(text).toContain('preserve separator multiplicity');
    expect(text).toContain('zero-width in raw maps');
    expect(text).toContain(
      'Contributed separators are zero-width in raw maps in both literal-base and decoded views',
    );
    expect(text).toContain(
      "post-home user token suppresses every contributed-separator candidate at every length and in every state until the region's next true kept separator",
    );
    expect(text).toContain(
      'A lone ESC, C1 CSI or malformed escape prefix does not consume the first ASCII letter of a `file:` or drive or home/`Users` token',
    );
    expect(text).toContain(
      'Leading candidates are suppressed before a `file:` or drive token or an existing separator run of two or more',
    );
    expect(text).toContain(
      'removed raw spans, dropped separator gaps and trimmed edge bytes',
    );
    expect(text).toContain(
      'Returning a sanitized view rebuilds its per-unit maps so newly adjacent `%XX` units can decode on a later pass within the four-pass cap',
    );
    expect(text).toContain(
      'Residual percent encodings after the four-pass cap are emitted from their kept raw spans so the output stays re-parse-stable',
    );
    expect(text).toContain('stay raw/literal on that pass');
    expect(text).toContain('dropped separator gaps');
    expect(text).not.toContain('64 raw code units on each side');
    expect(text).toContain('Each decoded segment is sanitized');
    expect(text).toContain('control-only decoded segment is skipped');
    expect(text).toContain(
      'typed-array raw-start/end boundary maps (`b` raw starts with wide/provisional bits, `a` raw ends)',
    );
    expect(text).not.toContain('typed-array raw-end offsets');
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
      'escape/control span containing `/` or `\\` contributes a separator only when removal would merge kept non-separator text',
    );
    expect(text).toContain(
      'in `%C3%28` only `%C3` freezes while `%28` can still decode',
    );
    expect(text).toContain(
      'raw slices preserve `%C3%28` after literal separators and an encoded-separator authority remainder can render `%C3(`',
    );
    expect(text).toContain(
      '4 MB long-segment, malformed/undecodable, escape-heavy and separator-bearing',
    );
    expect(text).toContain('CSI final byte only in `0x40`-`0x7E`');
    expect(text).toContain(
      'a non-BMP astral code point at the final position keeps its two-unit malformed consume',
    );
    expect(text).toContain('removed authority span containing `@`');
    expect(text).toContain('synthetic authority `@`');
    expect(text).toContain('compact literal raw base');
    expect(text).toContain('literal authority maps stay aligned');
    expect(text).toContain(
      'over-drops the following segment as a deliberate privacy-first trade-off limited to malformed gap inputs',
    );
    expect(text).toContain('residual `%3A` colon');
    expect(text).toContain(
      'every decoded escape checks raw contiguity, including single-byte decodes',
    );
    expect(text).toContain(
      'non-contiguous raw bytes stitches only kept raw chunks or falls back to the decoded character',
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
    expect(text).toContain('resolved before the home rule');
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
      'at most four bounded decode+sanitize passes plus up to four gap-only cleanup rounds (at most eight decode iterations)',
    );
    expect(text).toContain(
      'each pass removes ANSI/OSC escapes and `Cc`/`Cf`/`Zl`/`Zp` controls',
    );
    expect(text).toContain('segments split only after ANSI/OSC removal');
    expect(text).toContain(
      '`%FF` and other permanently invalid bytes/sequences stay opaque',
    );
    expect(text).toContain(
      'invalid fragment can decode on a later pass once removal makes its bytes adjacent valid `%XX` units',
    );
    expect(text).toContain(
      'file://alice%40localhost%2F%C3%07%A9/login.feature',
    );
    expect(text).toContain('é/login.feature');
    expect(text).toContain(
      'one linear precomputation of complete kept-token runs',
    );
    expect(text).toContain(
      'excluding removed spans and re-evaluating raw `%XX` text after decoding',
    );
    expect(text).toContain(
      'an escape/control span containing `/` or `\\` contributes a separator only when removal would merge kept non-separator text and never increments an existing separator run',
    );
    expect(text).toContain('`file:/span/` are guarded');
    expect(text).toContain(
      'joins `file:` and `[A-Za-z]:` tokens across spans and authority `localhost` hosts',
    );
    expect(text).toContain(
      'inside the authority token drops a span that reaches `@` before the next kept separator without inserting a separator so userinfo stays a unit',
    );
    expect(text).toContain(
      'authority context, never path context; no fixed lookahead window or raw-slice lookahead for separator decisions',
    );
    expect(text).toContain('non-BMP `Cf` surrogate pairs as one unit');
    expect(text).toContain('%HH` escape join the token');
    expect(text).toContain('preserve separator multiplicity');
    expect(text).toContain('zero-width in raw maps');
    expect(text).toContain(
      'Synthetic separators are zero-width in raw maps in both literal-base and decoded views',
    );
    expect(text).toContain(
      "post-home user token suppresses every contributed-separator candidate at every length and in every state until the region's next true kept separator",
    );
    expect(text).toContain(
      'a lone ESC, C1 CSI or malformed escape prefix does not consume the first ASCII letter of a `file:` or drive or home/`Users` token',
    );
    expect(text).toContain('matching per effective character');
    expect(text).toContain('fast path is allocation-free');
    expect(text).toContain('D%6f%63uments%20and%20Settings');
    expect(text).toContain(
      'leading candidates are suppressed before a `file:` or drive token or an existing separator run of two or more',
    );
    expect(text).toContain(
      'removed raw spans, dropped separator gaps and trimmed edge bytes',
    );
    expect(text).toContain('Sanitizing between passes rebuilds per-unit maps');
    expect(text).toContain(
      'residual percent encodings after the cap are emitted from kept raw spans to stay re-parse-stable',
    );
    expect(text).toContain(
      'every authority-remainder segment still containing any syntactically valid `%HH` also uses kept raw slicing',
    );
    expect(text).toContain(
      'standalone continuation bytes that never gain a valid leading byte',
    );
    expect(text).toContain('stay raw/literal on that pass');
    expect(text).toContain('dropped separator gaps');
    expect(text).toContain('consumes repeated leading `file:` prefixes');
    expect(text).toContain('literal UNC');
    expect(text).toContain(
      'removes the authority whenever the decoded sanitized leading prefix is `//`',
    );
    expect(text).toContain('first decoded `/` or `\\` into host and remainder');
    expect(text).toContain(
      'encoded separators directly before `@` remain userinfo',
    );
    expect(text).toContain(
      'single decoded representation and raw-start/end boundary map',
    );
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
    expect(text).toContain(
      'typed-array raw-start/end boundary maps (`b` raw starts with wide/provisional bits, `a` raw ends)',
    );
    expect(text).not.toContain('typed-array raw-end offsets');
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
      '`analyzePath` returns `{ absolute: false, path, parts: [] }` for a relative URI',
    );
    expect(text).toContain(
      'in `%C3%28` only `%C3` freezes while `%28` can still decode',
    );
    expect(text).toContain(
      'raw slices preserve `%C3%28` after literal separators and an encoded-separator authority remainder can render `%C3(`',
    );
    expect(text).toContain('CSI final byte only in `0x40`-`0x7E`');
    expect(text).toContain(
      'a non-BMP astral code point at the final position keeps its two-unit malformed consume',
    );
    expect(text).toContain('removed authority span containing `@`');
    expect(text).toContain('synthetic authority `@`');
    expect(text).toContain('compact literal raw base');
    expect(text).toContain('literal authority maps stay aligned');
    expect(text).toContain(
      'over-drops the following segment as a deliberate privacy-first trade-off limited to malformed gap inputs',
    );
    expect(text).toContain('residual `%3A` colon');
    expect(text).toContain(
      'every decoded escape checks raw contiguity, including single-byte decodes',
    );
    expect(text).toContain(
      'non-contiguous raw bytes stitches only kept raw chunks or falls back to the decoded character',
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
    expect(resolved).toContain('raw-start/end boundary maps');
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
      'one linear precomputation of complete kept-token runs',
    );
    expect(resolved).toContain('never increments an existing separator run');
    expect(resolved).toContain(
      'this `@` exception applies only to authority userinfo, never path context',
    );
    expect(resolved).toContain(
      'permanently invalid bytes or sequences such as `%FF`, overlong `%E0%80%80` and standalone continuation bytes that never gain a valid leading byte stay opaque',
    );
    expect(resolved).not.toMatch(/\blone continuation/);
    expect(resolved).toContain(
      "post-home user token suppresses every contributed-separator candidate at every length and in every state until the region's next true kept separator",
    );
    expect(resolved).toContain(
      'leading candidates are suppressed before a `file:` or drive token or an existing separator run of two or more',
    );
    expect(resolved).toContain(
      'removed raw spans, dropped separator gaps and trimmed edge bytes',
    );
    expect(resolved).toContain(
      'residual percent encodings after the four-pass cap are emitted from kept raw spans to stay re-parse-stable',
    );
    expect(resolved).toContain(
      'invalid fragments can decode on a later pass once removal makes `%XX` bytes adjacent valid',
    );
    expect(resolved).toContain(
      '`file://alice%40localhost%2F%C3%07%A9/login.feature` displays `é/login.feature`',
    );
    expect(resolved).toContain(
      'in `%C3%28` only `%C3` freezes while `%28` can still decode',
    );
    expect(resolved).toContain('prefix repeats');
    expect(resolved).toContain('former first 65,536 raw code units');
    expect(resolved).toContain(
      'single decoded representation and raw-start/end boundary map',
    );
    expect(resolved).toContain(
      'authority-derived text is not decoded a second time',
    );
    expect(resolved).toContain(
      'five-pass encoded authority home name or userinfo separator',
    );
    expect(resolved).toContain('Round 8 fixer');
    expect(resolved).toContain('CSI final byte `0x40`-`0x7E`');
    expect(resolved).toContain('stops before valid `%HH` percent escapes');
    expect(resolved).toContain('track `@` inside an authority removal span');
    expect(resolved).toContain(
      'residual `%3A` colon is classification-changing',
    );
    expect(resolved).toContain('Round 9 fixer');
    expect(resolved).toContain('lead-approved over-drop');
    expect(resolved).toContain('percent-aware');
    expect(resolved).toContain('single-byte decodes');
    expect(resolved).toContain('771/771 green');
    expect(resolved).toContain(
      'dist/cli.js` 473,733 B (ceiling 473,820, headroom 87',
    );
    expect(resolved).toContain('sl===0');
    expect(resolved).toContain('S9 total 705/705 green');
    expect(resolved).toContain(
      'dist/cli.js` 473,743 B (ceiling 473,820, headroom 77',
    );
    expect(resolved).toContain(
      'task 9.2 stays unchecked pending host rows 1-5',
    );
    expect(normalizedBacklog).not.toContain('invalid UTF-8 stays opaque');
    expect(resolved).toContain('invalid UTF-8 stay raw/literal on that pass');
    expect(resolved).toContain(
      'There is no fixed lookahead window or raw-slice lookahead',
    );
    expect(resolved).toContain('dist/cli.js');
    expect(resolved).toContain('dist/index.js');
    expect(resolved).not.toContain('64 raw units on each side');

    const decision = normalized(
      section(
        backlog,
        '**Display-URI decode cap and analysis window.**',
        '**Environment/CI metadata field caps.**',
      ),
    );
    expect(decision).toContain(
      'at most four bounded regular decode+sanitize passes plus up to four gap-only cleanup rounds (at most eight decode iterations)',
    );
    expect(decision).toContain('five-pass encoded separator or home name');
    expect(decision).toContain('following user segment can remain visible');
    expect(decision).toContain('first 65,536 raw code units');
    expect(decision).toContain('encoded scheme/root/drive');
    expect(decision).toContain('raw-start/end boundary maps');
    expect(decision).toContain('LIMITATIONS.md');
    expect(decision).toContain('AGENT-INTERFACE.md');
    expect(decision).toContain('Trigger:');
    expect(decision).toContain('no double decoding');
    expect(decision).toContain('no window residual remains');
    expect(decision).toContain('no offset map');
    expect(decision).toContain('just-fits, straddling and fully-beyond');
    expect(decision).toContain(
      'one linear precomputation of complete kept-token runs',
    );
    expect(decision).toContain(
      'keeps the authority-only `@` exception distinct from path context',
    );
    expect(decision).toContain(
      'permanently invalid bytes/sequences such as `%FF`, overlong `%E0%80%80` and standalone continuations that never gain a valid leading byte stay opaque',
    );
    expect(decision).not.toMatch(/\blone continuation/);
    expect(decision).toMatch(/wide\/provisional\/gap bits/);
    expect(decision).toContain(
      'rebuilds per-unit maps so newly adjacent `%XX` units decode on a later pass',
    );
    expect(decision).not.toContain('frozen markers');
    expect(decision).not.toContain('frozen/wide');
    expect(decision).toContain(
      'post-home user token suppresses every contributed-separator candidate at every length and state until the next true kept separator',
    );
    expect(decision).toContain('lead-approved privacy-first decision');
    expect(decision).toContain('invalid fragments can decode');
  });

  it('pins the round-10 guard, mixed-escape, host-residual and child-process contract', () => {
    const agentText = normalized(
      section(
        agent,
        'The summary does not expose absolute input paths.',
        '## Recommended agent workflow',
      ),
    );
    const limitationsText = normalized(markdownRow(limitations, 'Display URI'));
    const architectureText = normalized(
      section(
        architecture,
        '- `displayUri` shares `analyzePath`',
        '- One comparator in `src/text`',
      ),
    );

    for (const text of [agentText, limitationsText, architectureText]) {
      expect(text).toMatch(
        /literal, single-layer, nested, adjacent and mixed percent chains are resolved up to the four-pass cap/,
      );
      expect(text).toContain('encoded `%2F`/`%5C`');
      expect(text).toContain('case folding is ASCII-letter only');
      expect(text).toContain('CSI final-byte retention matrix is explicit');
      expect(text).toContain(
        'named-token matches (`file:`, `Users`, `home`, `Documents and Settings`, literal, single-layer, nested, adjacent or mixed percent-encoded, including splits across controls or removable escapes) retain a matched letter final for bare CSI, C1 CSI, parameterized CSI and generic ESC alike only at a real token boundary',
      );
      expect(text).toContain(
        'a drive-token match (`[A-Za-z]` followed by literal/encoded colon and literal/encoded `%2F`/`%5C`) consumes the final byte whenever the effective preceding unit',
      );
      expect(text).toContain(
        'up-to-four-layer percent-decode chain (literal, single-layer, nested, adjacent or mixed `%HH`, including control/escape splits)',
      );
      expect(text).toContain(
        'retains the final byte when no preceding effective ASCII letter exists',
      );
      expect(text).toContain(
        '`a\\u001b[0m%3A/x` displays `x` as drive `a%3A/x`',
      );
      expect(text).toContain(
        'Non-letter final bytes, including `@`, are consumed with the escape span; a trailing `@` is not retained unconditionally',
      );
      expect(text).toContain(
        'is tracked by the authority position bitset (`AS`) and emits a synthetic `@`',
      );
      expect(text).not.toContain('A complete CSI final byte is not retained');
      expect(text).not.toContain('does not form `file:`');
      expect(text).toMatch(
        /[Mm]ixed literal\/encoded escape components are paired in one pass when an encoded escape\/terminator\/separator component is present/,
      );
      expect(text).toContain('encoded `%07`, `%1B`, `%2F` and `%5C`');
      expect(text).toContain(
        'encoded C1 forms `%C2%9[08BCDEF]` (ST/C1 introducers)',
      );
      expect(text).toContain(
        'nested `%25` layers of those, literal ESC followed by an encoded ESC continuation',
      );
      expect(text).toContain(
        'literal ESC `[` or C1 CSI `0x9B` followed by any encoded CSI byte (`%[2-7][0-9A-F]` excluding `%7F`, so 0x20-0x7E) before the first literal CSI final byte (`0x40`-`0x7E`) or `%` (including an encoded final byte)',
      );
      expect(text).toContain(
        'the introducer `0x9B` is excluded from the interior so starts cannot overlap (linear scan)',
      );
      expect(text).toContain(
        'literal C1 `0x90`, `0x98`, `0x9B`, `0x9D`-`0x9F` or `ESC ]` alone does not trigger pre-decode',
      );
      expect(text).toContain(
        'drive-token base form `[A-Za-z]:[\\\\/]` whose letters, colon and separator may each be literal or percent-encoded',
      );
      expect(text).toContain(
        'literal, single-layer, nested, adjacent and mixed percent chains are resolved up to the four-pass cap',
      );
      expect(text).toContain('drive separators encoded `%2F`/`%5C`');
      expect(text).toMatch(
        /[Aa] whole separator\/whitespace run between removed escape\/control spans \(and a trailing separator run after an already swallowed separator\) stays inside the removed gap instead of acting as a kept separator/,
      );
      expect(text).toContain('file:///home/a\\u001b[0m//\\u0007lice/...');
      expect(text).toContain(
        'a swallowed separator after a complete pre-gap home marker still splits the marker from a following `.user`/` space+user` suffix',
      );
      expect(text).toContain(
        'parameter list before a colon immediately followed by `/` or `\\`',
      );
      expect(text).toMatch(/[Aa] decoded control that splits a percent escape/);
      expect(text).toContain(
        'file:///%6%078ome/<user>/proj/login%25252541.feature',
      );
      expect(text).toContain(
        'an unterminated encoded DCS/APC/PM/SOS consumes the remainder and de-homes to an empty URI (UNC shows only its server)',
      );
      expect(text).toContain(
        'Encoded C1 ST `%C2%9C` and nested `%C2%259C` pair literal introducers',
      );
      expect(text).toContain(
        'CSI aborted inside its parameters by a C0/C1/ESC control',
      );
      expect(text).toContain('following segment stays visible');
      expect(text).toContain('separate scanner redesign');
      expect(text).toContain(
        'mixed-undecodable guards use a same-child same-length map-cost control prefix without `%HH`',
      );
      expect(text).toContain(
        'file:///home/a%C2%9D/\\u0007lice/proj/login.feature',
      );
      expect(text).toContain(
        'file:///home/a\\u009D/%2F%07lice/proj/login.feature',
      );
      expect(text).toContain('file://x%2525252541y/a/b');
      expect(text).toContain('x%2525252541y/a/b');
      expect(text).toContain('fresh coverage-free child processes');
      expect(text).toContain(
        'each test case or `runPerfChild` call starts a new child, paired small/large timing measurements share one child where `__measured` warms once and reports the median of five runs, and only single-call rows (post-home splits and memory rows) are cold',
      );
      expect(text).toContain('100 ms floor');
    }
    expect(agentText).toContain(
      'file:///%2525252568ome/<user>/proj/login.feature',
    );
    expect(agentText).toContain('the unprefixed relative form stays unchanged');
    expect(limitationsText).toContain(
      'file:///%2525252568ome/<user>/proj/login.feature',
    );
    expect(limitationsText).toContain(
      'the unprefixed relative form stays unchanged',
    );
    expect(agentText).toContain(
      'file://<user>%2525252540localhost/home/<user>/proj/login.feature',
    );
    expect(agentText).toContain(
      '`<user>%2525252540localhost/proj/login.feature`',
    );
    expect(limitationsText).toContain(
      '`<user>%2525252540localhost/proj/login.feature`',
    );
    const resolved = normalized(
      section(
        backlog,
        '**B-067 Display-URI hardening**',
        '**B-069 Featureless Messages grouping**',
      ),
    );
    expect(resolved).not.toContain('charCodeAt');
    expect(resolved).toContain('codePointAt hex checks');
    expect(resolved).toContain(
      "short-prefix (<5 code units) threshold with boundary preservation after longer/dot-bearing prefixes (superseded by round 9's all-length suppression",
    );
    expect(resolved).toContain(
      '`alice%2525252540localhost/proj/login.feature`',
    );
    expect(resolved).toContain('Round 10 fixer `bc48b19`');
    expect(resolved).toContain('918/918 green');
    expect(resolved).toContain(
      'dist/cli.js` 473,787 B (ceiling 473,820, headroom 33',
    );
    expect(resolved).toContain('3,885 passed / 58 skipped');
  });

  it('pins the round-11 CSI retention matrix, trigger set, separator gap and perf methodology contract', () => {
    const agentText = normalized(
      section(
        agent,
        'The summary does not expose absolute input paths.',
        '## Recommended agent workflow',
      ),
    );
    const limitationsText = normalized(markdownRow(limitations, 'Display URI'));
    const architectureText = normalized(
      section(
        architecture,
        '- `displayUri` shares `analyzePath`',
        '- One comparator in `src/text`',
      ),
    );
    const backlogText = normalized(backlog);
    const evidence = [normalized(redRun), normalized(tasks)];

    for (const text of [agentText, limitationsText, architectureText]) {
      expect(text).toContain('CSI final-byte retention matrix is explicit');
      expect(text).toContain(
        'named-token matches (`file:`, `Users`, `home`, `Documents and Settings`, literal, single-layer, nested, adjacent or mixed percent-encoded, including splits across controls or removable escapes) retain a matched letter final for bare CSI, C1 CSI, parameterized CSI and generic ESC alike only at a real token boundary',
      );
      expect(text).toContain(
        'a drive-token match (`[A-Za-z]` followed by literal/encoded colon and literal/encoded `%2F`/`%5C`) consumes the final byte whenever the effective preceding unit',
      );
      expect(text).toContain(
        'up-to-four-layer percent-decode chain (literal, single-layer, nested, adjacent or mixed `%HH`, including control/escape splits)',
      );
      expect(text).toContain(
        '`a\\u001b[0m%3A/x` displays `x` as drive `a%3A/x`',
      );
      expect(text).toContain('`\\u001b[0f%69le:/...` de-home');
      expect(text).toContain(
        'Non-letter final bytes, including `@`, are consumed with the escape span; a trailing `@` is not retained unconditionally',
      );
      expect(text).toContain(
        'is tracked by the authority position bitset (`AS`) and emits a synthetic `@`',
      );
      expect(text).toContain(
        'encoded C1 forms `%C2%9[08BCDEF]` (ST/C1 introducers)',
      );
      expect(text).toContain(
        'literal C1 `0x90`, `0x98`, `0x9B`, `0x9D`-`0x9F` or `ESC ]` alone does not trigger pre-decode',
      );
      expect(text).toContain('nested `%25` layers of those');
      expect(text).toContain(
        'literal ESC `[` or C1 CSI `0x9B` followed by any encoded CSI byte (`%[2-7][0-9A-F]` excluding `%7F`, so 0x20-0x7E) before the first literal CSI final byte (`0x40`-`0x7E`) or `%` (including an encoded final byte)',
      );
      expect(text).toContain(
        'the introducer `0x9B` is excluded from the interior so starts cannot overlap (linear scan)',
      );
      expect(text).toContain(
        'parameter list before a colon immediately followed by `/` or `\\`',
      );
      expect(text).toMatch(/[Aa] decoded control that splits a percent escape/);
      expect(text).toContain(
        'an unterminated encoded DCS/APC/PM/SOS consumes the remainder and de-homes to an empty URI (UNC shows only its server)',
      );
      expect(text).toContain(
        'Encoded C1 ST `%C2%9C` and nested `%C2%259C` pair literal introducers',
      );
      expect(text).toContain(
        'CSI aborted inside its parameters by a C0/C1/ESC control',
      );
      expect(text).toContain('following segment stays visible');
      expect(text).toContain('separate scanner redesign');
      expect(text).toContain(
        'each test case or `runPerfChild` call starts a new child, paired small/large timing measurements share one child where `__measured` warms once and reports the median of five runs, and only single-call rows (post-home splits and memory rows) are cold',
      );
      expect(text).toContain('100 ms floor');
      expect(text).toContain(
        'mixed-undecodable guards use a same-child same-length map-cost control prefix without `%HH`',
      );
      expect(text).toMatch(
        /[Aa] whole separator\/whitespace run between removed escape\/control spans \(and a trailing separator run after an already swallowed separator\) stays inside the removed gap instead of acting as a kept separator/,
      );
      expect(text).toContain(
        'a swallowed separator after a complete pre-gap home marker still splits the marker from a following `.user`/` space+user` suffix',
      );
    }

    const resolved = normalized(
      section(
        backlogText,
        '**B-067 Display-URI hardening**',
        '**B-069 Featureless Messages grouping**',
      ),
    );
    for (const text of [resolved, ...evidence]) {
      expect(text).toContain('Round 11 fixer `047a30a`');
      expect(text).toMatch(
        /CSI final-byte retention matrix is exact: a bare CSI \(no parameters\/intermediates\) or generic ESC retains its final byte whenever the percent-aware token-start guard `K` matches a token at that byte/,
      );
      expect(text).toContain(
        'parameterized CSI (introducer plus parameter/intermediate bytes, `ESC [` or C1 CSI `0x9B`, final byte `0x40`-`0x7E`) likewise retains a final letter for every `K` match at the token start, named or drive, literal, single-layer or nested percent-encoded',
      );
      expect(text).toContain(
        'consumes the final byte only when `K` matched a drive token and the character immediately before the escape is a literal or `%HH`-encoded ASCII letter',
      );
      expect(text).toContain(
        '`a\\u001b[0m%3A/x` displays `x` as drive `a%3A/x`',
      );
      expect(text).toContain(
        '`\\u001b[0f%69le:/home/<user>/proj/login.feature` forms `file:` at token start',
      );
      expect(text).toContain(
        'Non-letter final bytes, including `@`, are consumed with the escape span',
      );
      expect(text).toContain(
        'literal C1/OSC introducers alone no longer trigger pre-decode',
      );
      expect(text).toContain('encoded C1 forms `%C2%9[08BCDEF]`');
      expect(text).toContain(
        'literal ESC `[` or C1 CSI `0x9B` plus an encoded CSI byte before the final',
      );
      expect(text).toContain('100 ms ratio floor');
      expect(text).toContain('literal C1/OSC + `%25`');
      expect(text).toContain('mixed-undecodable');
      expect(text).toContain('1011/1011 green');
      expect(text).toContain(
        'dist/cli.js` 473,755 B (ceiling 473,820, headroom 65',
      );
      expect(text).toContain(
        'dist/index.js` 403,820 B (ceiling 407,672, headroom 3,852',
      );
      expect(text).toContain('task 9.1 stays ticked');
      expect(text).toContain('task 9.2 stays unchecked pending host rows 1-5');
      expect(text).not.toContain('A complete CSI final byte is not retained');
      expect(text).not.toContain(
        'each measurement in a fresh coverage-free child process',
      );
    }
    expect(resolved).toContain(
      'explicit out-parameter instead of a hidden module-global',
    );
    expect(resolved).toContain('non-`all` `Z` branch became one `%HH` regex');
    expect(resolved).toContain('text 96.93 %/89.1 %/100 %/97.59 %');
  });

  it('pins the round-12 hardening, residual and performance contract', () => {
    const agentText = normalized(
      section(
        agent,
        'The summary does not expose absolute input paths.',
        '## Recommended agent workflow',
      ),
    );
    const limitationsText = normalized(markdownRow(limitations, 'Display URI'));
    const architectureText = normalized(
      section(
        architecture,
        '- `displayUri` shares `analyzePath`',
        '- One comparator in `src/text`',
      ),
    );
    const backlogText = normalized(backlog);

    for (const text of [agentText, limitationsText, architectureText]) {
      expect(text).toContain(
        'named-token matches (`file:`, `Users`, `home`, `Documents and Settings`, literal, single-layer, nested, adjacent or mixed percent-encoded, including splits across controls or removable escapes) retain a matched letter final for bare CSI, C1 CSI, parameterized CSI and generic ESC alike only at a real token boundary',
      );
      expect(text).toContain('the effective preceding unit');
      expect(text).toContain(
        'up-to-four-layer percent-decode chain (literal, single-layer, nested, adjacent or mixed `%HH`, including control/escape splits)',
      );
      expect(text).toContain(
        'parameter list before a colon immediately followed by `/` or `\\`',
      );
      expect(text).toMatch(/[Aa] decoded control that splits a percent escape/);
      expect(text).toContain(
        'file:///%6%078ome/<user>/proj/login%25252541.feature',
      );
      expect(text).toContain(
        'Encoded C1 ST `%C2%9C` and nested `%C2%259C` pair literal introducers',
      );
      expect(text).toContain(
        'an unterminated encoded DCS/APC/PM/SOS consumes the remainder and de-homes to an empty URI (UNC shows only its server)',
      );
      expect(text).toContain(
        'CSI aborted inside its parameters by a C0/C1/ESC control',
      );
      expect(text).toContain('following segment stays visible');
      expect(text).toContain('separate scanner redesign');
      expect(text).toContain(
        'mixed-undecodable guards use a same-child same-length map-cost control prefix without `%HH`',
      );
      expect(text).toMatch(
        /[Aa] whole separator\/whitespace run between removed escape\/control spans/,
      );
    }

    const resolved = normalized(
      section(
        backlogText,
        '**B-067 Display-URI hardening**',
        '**B-069 Featureless Messages grouping**',
      ),
    );
    for (const text of [resolved, normalized(redRun), normalized(tasks)]) {
      expect(text).toContain('Round 12 fixer `12d8428`');
      expect(text).toContain('repeated C1 CSI 16k/131k 4.4-6.0 ms');
      expect(text).toContain(
        '`%6%078ome`, `%6%076ile:///`, `C%3%07A/Users/...` with a `%25252541` decoy',
      );
      expect(text).toContain('non-contiguous 160/64/96/272');
      expect(text).toContain('13-45 MiB');
      expect(text).toContain('buffers tightest');
      expect(text).toContain('1237/1237 S9 green');
      expect(text).toContain(
        'dist/cli.js` 473,795 B (ceiling 473,820, headroom 25',
      );
      expect(text).toContain(
        'dist/index.js` 403,860 B (ceiling 407,672, headroom 3,812',
      );
      expect(text).toContain(
        'task 9.1 stays ticked and task 9.2 stays unchecked pending host rows 1-5',
      );
      expect(text).toContain('malformed CSI-internal abort residual');
    }
    expect(backlogText).toContain(
      'non-contiguous 160/64/96/272 with external=96',
    );
  });

  it('pins the round-13 effective-stream, split-preservation, cleanup and wording contract', () => {
    const agentText = normalized(
      section(
        agent,
        'The summary does not expose absolute input paths.',
        '## Recommended agent workflow',
      ),
    );
    const limitationsText = normalized(markdownRow(limitations, 'Display URI'));
    const architectureText = normalized(
      section(
        architecture,
        '- `displayUri` shares `analyzePath`',
        '- One comparator in `src/text`',
      ),
    );

    for (const text of [agentText, limitationsText, architectureText]) {
      expect(text).toMatch(
        /token-start and drive-predecessor decisions evaluate on the effective kept\/decoded stream/i,
      );
      expect(text).toContain('a consumed escape never supplies a predecessor');
      expect(text).toContain('`%25%35%44`');
      expect(text).toContain('`%6%1B[0m8ome');
      expect(text).toContain('7-bit ESC-introduced OSC');
      expect(text).toContain('8-bit C1 introducer');
      expect(text).toContain('excluding `%7F`');
      expect(text).toContain(
        'first literal CSI final byte (`0x40`-`0x7E`) or `%`',
      );
      expect(text).toContain(
        'through this contributed-separator suppression path',
      );
      expect(text).toContain('malformed CSI-internal abort residual');
      expect(text).toContain(String.raw`%25252541%\u001bx07%07`);
      expect(text).toContain(String.raw`proj/%25252541login.feature`);
    }

    const resolved = normalized(
      section(
        normalized(backlog),
        '**B-067 Display-URI hardening**',
        '**B-069 Featureless Messages grouping**',
      ),
    );
    const evidence = [normalized(redRun), normalized(tasks)];
    for (const text of [resolved, ...evidence]) {
      expect(text).toContain('Round 13 fixer');
      expect(text).toContain('effective kept/decoded stream');
      expect(text).toContain('1321/1321 S9 green');
      expect(text).toContain('479,320 B (ceiling 479,500, headroom 180)');
      expect(text).toContain('409,385 B (ceiling 409,500, headroom 115)');
      expect(text).toContain(
        '2026-12-21 user budget decision approved ceilings 479,500 B for `dist/cli.js` and 409,500 B for `dist/index.js`',
      );
      expect(text).toContain(
        '2026-12-20 market comparison found no peer with an equal feature list and Tolkira remains the smallest feature-rich single-file report',
      );
      expect(text).not.toContain('awaiting ceiling approval');
      expect(text).not.toContain('over by 5,500 B');
      expect(text).toContain(
        'task 9.1 stays ticked and task 9.2 stays unchecked pending host rows 1-5',
      );
    }
    for (const text of evidence) {
      expect(text).toContain('Round 12/13 supersedes');
    }
    const taskText = normalized(tasks);
    expect(taskText).toContain('- [x] 9.1 TDD-Red');
    expect(taskText).toContain(
      '- [ ] 9.2 Implement bounded iterative percent decoder',
    );
  });

  it('pins the round-14 iterative effective-stream, cap-cleanup, portability and wording contract', () => {
    const agentText = normalized(
      section(
        agent,
        'The summary does not expose absolute input paths.',
        '## Recommended agent workflow',
      ),
    );
    const limitationsText = normalized(markdownRow(limitations, 'Display URI'));
    const architectureText = normalized(
      section(
        architecture,
        '- `displayUri` shares `analyzePath`',
        '- One comparator in `src/text`',
      ),
    );

    for (const text of [agentText, limitationsText, architectureText]) {
      expect(text).toContain(
        'at most four bounded decode+sanitize passes plus up to four gap-only cleanup rounds (at most eight decode iterations)',
      );
      expect(text).toContain('tracked independently of compact raw offsets');
      expect(text).toContain(
        'a minimal generic ESC with a hex final byte keeps that final byte (the introducer is removed)',
      );
      expect(text).toContain(
        'a C1 escape whose leading bytes would otherwise consume the candidate hex digits is truncated to its introducer only when removing it whole would not complete a printable token byte',
      );
      expect(text).toContain(
        'complete C1 CSI/OSC and generic multi-byte escape spans are otherwise removed wholly',
      );
      expect(text).toContain(
        'literal, single-layer, nested, adjacent and mixed percent chains are resolved up to the four-pass cap',
      );
      expect(text).toContain('fast path is allocation-free');
      expect(text).toContain('may allocate');
      expect(text).toContain('bounded 81-code-point window');
      expect(text).toContain(
        'only at a real token boundary: the final is not retained when the effective preceding stream continues an ASCII letter/token',
      );
      expect(text).toContain(
        'retained finals of inner escapes are not visible to outer token-start matching',
      );
      expect(text).toContain(
        'An 8-bit C1 introducer (`0x90`, `0x98`, `0x9B`, `0x9D`-`0x9F`; literal or encoded `%C2%90`/`%C2%9D`, etc.) without a terminator removes only its introducer byte',
      );
      expect(text).toContain(
        '`file:///home/alice%C2%90foo/proj/login.feature` displays `proj/login.feature`',
      );
      expect(text).toContain(
        '`//server/Users/alice%C2%90foo/proj/login.feature` displays `server/proj/login.feature`',
      );
      expect(text).toContain(
        '`file:///home/alice%C2%9Dfoo/proj/login.feature` displays `proj/login.feature`',
      );
      expect(text).toContain(
        '`file:///home/alice%1B%5D/proj/login.feature` displays empty and its UNC form displays `server`',
      );
      expect(text).not.toContain('unterminated OSC loses only its introducer');
      expect(text).not.toContain(
        'unterminated encoded OSC loses only its introducer',
      );
      expect(text).not.toContain('loses only its introducer byte');
      expect(text).not.toContain(
        'literal, single-layer or nested percent-encoded',
      );
      expect(text).not.toContain(
        'percent-aware per character in a bounded allocation-free lookahead',
      );
      expect(text).not.toContain(
        'truncating to the introducer or generic final hex byte',
      );
    }

    const decision = normalized(
      section(
        normalized(backlog),
        '**Display-URI decode cap and analysis window.**',
        '**Environment/CI metadata field caps.**',
      ),
    );
    expect(decision).toContain(
      'at most four bounded regular decode+sanitize passes plus up to four gap-only cleanup rounds (at most eight decode iterations)',
    );
    expect(decision).toContain('tracked independently of compact raw maps');
    expect(decision).toContain(
      'whitespace-only runs between removal spans are kept text',
    );
    expect(decision).toContain(
      'final split/decoded kept token pieces after repeated `file:`/drive prefix stripping',
    );
    expect(decision).toContain(
      'decoded literal backslashes are normalized to `/` after final decoding with maps preserved',
    );
    expect(decision).toContain(
      '8-bit C1 introducer (`0x90`, `0x98`, `0x9B`, `0x9D`-`0x9F`',
    );
    expect(decision).toContain('removes only its introducer byte');
    expect(decision).toContain(
      '`file:///home/alice%1B%5D/proj/login.feature` displays empty and the UNC form displays `server`',
    );
    expect(decision).not.toContain('four nested percent passes');
    expect(decision).not.toContain('loses only its introducer');
    expect(decision).not.toContain(
      'unterminated encoded DCS/APC/PM/SOS consumes the remainder to empty/`server` and encoded C1',
    );

    const resolved = normalized(
      section(
        normalized(backlog),
        '**B-067 Display-URI hardening**',
        '**B-069 Featureless Messages grouping**',
      ),
    );
    const evidence = [normalized(redRun), normalized(tasks)];
    for (const text of [resolved, ...evidence]) {
      expect(text).toContain('Round 14 fixer');
      expect(text).toContain('findings A-N');
      expect(text).toContain('1395/1395 S9 green');
      expect(text).toContain('479,396 B (ceiling 479,500, headroom 104)');
      expect(text).toContain('409,461 B (ceiling 409,500, headroom 39)');
      expect(text).toContain('Node 22.23.4, 24.22.2 and 26.15.1');
      expect(text).toContain('`@ome%36`');
      expect(text).toContain(
        'task 9.1 stays ticked and task 9.2 stays unchecked pending host rows 1-5',
      );
    }

    const source = normalized(
      readFileSync(new URL('../src/display-path.ts', import.meta.url), 'utf8'),
    );
    const textSource = normalized(
      readFileSync(new URL('../src/text.ts', import.meta.url), 'utf8'),
    );
    expect(source).toContain('bit 28 (GF)');
    expect(source).toContain('gap-only cleanup rounds');
    expect(source).toContain('Nd = pending-candidate escape-end guard');
    expect(source).toContain(
      'complete C1 CSI/OSC and generic multi-byte escape spans are otherwise removed wholly',
    );
    expect(source).not.toContain('gap/j');
    expect(source).not.toContain('function nx');
    expect(source).not.toContain('function fillp');
    expect(source).not.toContain('function Pp');
    expect(textSource).toContain(
      'Returns the index just past the CSI sequence that starts at `start`',
    );
    expect(textSource).toContain(
      'start` is the `[` byte of ESC `[` or the single C1 CSI byte',
    );
    expect(textSource).toContain(
      'A drive colon belongs to the path, not to a CSI parameter list',
    );
  });
});
