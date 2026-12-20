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
    expect(text).toMatch(/four decode passes|four (?:decode )?passes/i);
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
    expect(text).toContain('bounded decoded and sanitized analysis prefix');
    expect(text).toContain('first 65,536 raw code units');
    expect(text).toContain('Repeated leading `file:` prefixes');
    expect(text).toContain('Each decoded segment is sanitized');
    expect(text).toContain('control-only decoded segment is skipped');
    expect(text).toContain('typed-array raw-offset map and frozen-flag bits');
    expect(text).toContain('pre-scan that skips no-op passes');
    expect(text).toContain('BOM-preserving');
    expect(text).toContain('bounded decoded-prefix window');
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
    expect(text).toContain('bounded decoded and sanitized analysis prefix');
    expect(text).toContain('first 65,536 raw code units');
    expect(text).toContain('repeated leading `file:` prefixes');
    expect(text).toContain('Each decoded segment is sanitized');
    expect(text).toContain('control-only decoded segment is skipped');
    expect(text).toContain('typed-array raw-end offsets with frozen-flag bits');
    expect(text).toContain('pre-scan that skips no-op passes');
    expect(text).toContain('BOM-preserving UTF-8 decoder');
    expect(text).toContain(
      'decoded classification window is bounded to the first 65,536 raw code units',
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
    expect(text).toContain(
      're-normalised before absolute checks and splitting',
    );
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
    expect(text).toContain('bounded decoded and sanitized analysis prefix');
    expect(text).toContain('first 65,536 raw code units');
    expect(text).toContain('removes repeated leading `file:` prefixes');
    expect(text).toContain('Each decoded segment is sanitized');
    expect(text).toContain('control-only decoded segment is skipped');
    expect(text).toContain('typed-array raw-end offsets with frozen-flag bits');
    expect(text).toContain('pre-scan that skips no-op passes');
    expect(text).toContain(
      'BOM-preserving so sanitizer removal stays explicit',
    );
    expect(text).toContain('the decoded classification window is bounded');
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
    expect(resolved).toContain('URL-specific analysis normalizer');
    expect(resolved).toContain('65,536 raw code units');
    expect(resolved).toContain('typed-array raw-end offsets');
    expect(resolved).toContain('pre-scan skips no-op passes');
    expect(resolved).toContain('five-pass');
    expect(resolved).toContain('following user segment can remain visible');
    expect(resolved).toContain('0.9.0');
    expect(resolved).toMatch(/host rows 1[–-]5/);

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
    expect(decision).toContain('typed-array raw-end offsets');
    expect(decision).toContain('LIMITATIONS.md');
    expect(decision).toContain('AGENT-INTERFACE.md');
    expect(decision).toContain('Trigger:');
  });
});
