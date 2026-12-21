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

function topLevelBullet(text: string, marker: string): string {
  const index = text.indexOf(marker);
  if (index < 0) throw new Error(`Missing bullet marker: ${marker}`);
  const start = text.lastIndexOf('\n- ', index);
  const end = text.indexOf('\n- ', index + marker.length);
  return text.slice(start < 0 ? 0 : start + 1, end < 0 ? text.length : end);
}

const requiredRelativeSentence =
  'Relative paths are never home/drive/file/dot-redacted; they are canonicalized/trimmed (controls/escapes stripped, backslashes normalized, valid percent escapes decoded, edge whitespace trimmed), and return byte-identical only when the canonical visible text equals the input';

const productDocs = {
  agent: readDoc('docs/AGENT-INTERFACE.md'),
  limitations: readDoc('docs/LIMITATIONS.md'),
  architecture: readDoc('docs/ARCHITECTURE.md'),
  backlog: readDoc('docs/BACKLOG.md'),
  ci: readDoc('docs/CI.md'),
  changelog: readDoc('docs/CHANGELOG.md'),
  tasks: readDoc('openspec/changes/ci-gate-agent-model/tasks.md'),
} as const;

describe('S9 display-URI public documentation contract', () => {
  it('pins the AGENT-INTERFACE canonical display-URI contract, examples, analyzePath and migration', () => {
    const raw = productDocs.agent;
    const text = normalized(raw);
    const display = normalized(
      section(
        raw,
        'The summary does not expose absolute input paths.',
        '## Recommended agent workflow',
      ),
    );
    const detailsLine = normalized(
      section(
        raw,
        '- `line` and `column` are positive safe integers',
        '- `rule` is the non-empty Rule name',
      ),
    );
    const ruleLine = normalized(
      section(
        raw,
        '- `rule` is the non-empty Rule name',
        '- `retries` is the positive count',
      ),
    );

    expect(display).toContain(requiredRelativeSentence);
    expect(display).toContain('file:///home/<user>%1B%2F%07proj/login.feature');
    expect(display).toMatch(/hidden-separator/i);
    expect(display).toMatch(/manifest failure/i);
    expect(display).toMatch(/definitionSource/);
    expect(display).toMatch(/copied-failure|copy/i);
    expect(display).toMatch(/baseline URIs/i);
    expect(display).toMatch(/re-normalis/i);
    expect(text).toContain('${displayUri(uri)}:${line}');
    expect(text).toMatch(/omitted when the display URI is empty/i);
    expect(detailsLine).not.toContain('removed or collapsed');
    expect(detailsLine).not.toContain(
      'ordinary relative URIs stay byte-identical',
    );
    expect(detailsLine).toMatch(/canonical/i);
    expect(ruleLine).toContain('deleted without a space');
    expect(ruleLine).toContain(
      'tabs, LF, lone CR and U+2028/U+2029 collapse to single spaces',
    );
    expect(ruleLine).not.toContain('removed or collapsed');

    for (const stale of [
      'four-pass',
      'four bounded',
      'four regular',
      'gap-only cleanup',
      'raw-start',
      'raw-start/end',
      'raw slices',
      'raw-slice',
      'five-pass',
      '65,536',
      '256-entry',
      '81-code',
      'typed-array',
      'pre-decode trigger',
      '(EI)',
      '(AS)',
      'V.r',
      'removed or collapsed',
      'ordinary relative URIs stay byte-identical',
      'ordinary relative and absolute URIs stay byte-identical',
      'Relative URIs are single-line-sanitized',
      'malformed CSI-internal abort residual',
      'a five-pass encoded home name is not recognized',
    ]) {
      expect(
        display,
        `AGENT-INTERFACE display section: ${stale}`,
      ).not.toContain(stale);
      expect(text, `AGENT-INTERFACE: ${stale}`).not.toContain(stale);
    }

    expect(display).toMatch(/canonicaliz/i);
    expect(display).toContain('GAP');
    expect(display).toContain('fixed point');
    expect(display).toContain('strict UTF-8');
    expect(display).toMatch(/state machine/i);
    expect(display).toContain('7-bit');
    expect(display).toContain('8-bit');
    expect(display).toContain('C1');
    expect(display).toContain('OSC');
    expect(display).toContain('DCS');
    expect(display).toContain('APC');
    expect(display).toContain('PM');
    expect(display).toContain('SOS');
    expect(display).toContain('BEL');
    expect(display).toContain('ST');
    expect(display).toContain('unterminated');
    expect(display).toMatch(/consume (?:the )?remainder/i);
    expect(display).toMatch(/lone (?:UTF-16 )?surrogate/i);
    expect(display).toMatch(/noncharacter/i);
    expect(display).toContain('gap-transparent');
    expect(display).toMatch(/CSI drive-colon guard/i);
    expect(display).toMatch(/leading `?GAP`?/i);
    expect(display).toContain('never home/drive/file/dot-redacted');
    expect(display).toMatch(/scoped/i);
    expect(display).toMatch(/home\/Users\/Documents|home marker|home\/Users/i);
    expect(display).toMatch(/ordinary path `?@`?/i);
    expect(display).toMatch(/over-drop/i);
    expect(display).toMatch(/re-baselin/i);
    expect(display).toContain('0.9.0');
    expect(display).toMatch(/no automatic migration/i);

    expect(display).toContain('{ absolute: false, path, parts: [] }');
    expect(display).toContain('{ absolute: true, path, parts }');
    expect(display).toContain('///home/<user>/proj/login.feature');
    expect(display).toContain('canonical visible text');
    expect(display).toContain('features/%FF.feature');
    expect(display).toContain('http://host/path');

    for (const example of [
      'file:///%2525252568ome/<user>/proj/login.feature',
      'file://alice%5C%40localhost%5Chome%5Calice%5Cproj',
      'file://alice%2Fbob%40localhost/login.feature',
      'file://alice%2Fbob%40localhost/home/alice/proj/login.feature',
      'file://alice%5Cbob%5C%40localhost',
      'file:///home/alice/proj/login%40x.feature',
      'proj/login@x.feature',
      'file:///home/alice/proj/@scope/pkg/login.feature',
      '@scope/pkg/login.feature',
      'file://server/proj/login@x.feature',
      'x.feature',
      'file://localhost/@scope/pkg',
      'scope/pkg',
      'features/caf%C3%A9.feature',
      'features/café.feature',
      'file:///home/<user>%1B%2F%07proj/login.feature',
      'file://<user>\\u001b[0@localhost/home/<user>/proj/login.feature',
      'features/login%20x.feature',
      'features/login x.feature',
      'features\\login.feature',
      'features/login.feature',
      '.\\features\\login.feature',
      './features/login.feature',
      'home/alice/\\u0007proj/login.feature',
      'C:Users/\\u0007alice/proj/login.feature',
      'features/file:\\u0007home/alice/proj/login.feature',
      'a\\u0007/b',
      'a\\u0007/Users/alice/proj/login.feature',
      'file:home/<user>',
      'file:home/<user>/proj/login.feature',
      '%C3%28',
      '%C3(',
      '%C3%07%A9',
      '%FF',
      '%E0%80%80',
      '%1B%5D',
      'é',
    ]) {
      expect(display, `AGENT-INTERFACE example: ${example}`).toContain(example);
    }

    expect(display).toContain('ReportModel');
    expect(display).toMatch(/attachment.*log bodies/i);
    expect(display).toContain('compatibility sidecar raw URIs');
    expect(display).toMatch(/single-line|no controls/i);
    expect(display).toMatch(/linear/i);
    expect(display).toMatch(/stateless|no global mutable state/i);
    expect(display).toMatch(/idempoten/i);
    expect(display).toMatch(/standalone package/i);
    expect(display).toMatch(/GAP.*never emitted|never emitted.*GAP/i);
    expect(display).toMatch(
      /leading.*GAP.*(?:retained|kept)|(?:retained|kept).*GAP/i,
    );
    expect(display).toMatch(/scheme-like/i);
    expect(display).toMatch(/%C2%90|0x90/);
    expect(display).not.toMatch(/\b(?:EI|AS|V\.r|GF|PF|WF|Qc|Nd|fillp)\b/);
    expect(display).not.toMatch(/\bR1[0-4]\b/);
  });

  it('pins the LIMITATIONS Display URI row, trade-offs and baseline migration', () => {
    const row = normalized(markdownRow(productDocs.limitations, 'Display URI'));

    expect(row).toContain(requiredRelativeSentence);
    for (const stale of [
      'four-pass',
      'four bounded',
      'four regular',
      'gap-only cleanup',
      'raw-start',
      'raw-start/end',
      'raw slices',
      'raw-slice',
      'five-pass',
      '65,536',
      '256-entry',
      '81-code',
      'typed-array',
      'removed or collapsed',
      'loses only its introducer',
      'malformed CSI-internal abort residual',
      'five-pass encoded home name is not recognized',
      'Ordinary URIs stay byte-identical',
      'ordinary relative URIs stay byte-identical',
    ]) {
      expect(row, `LIMITATIONS Display URI row: ${stale}`).not.toContain(stale);
    }

    expect(row).toMatch(/canonicaliz/i);
    expect(row).toContain('GAP');
    expect(row).toContain('fixed point');
    expect(row).toContain('strict UTF-8');
    expect(row).toMatch(/state machine/i);
    expect(row).toContain('gap-transparent');
    expect(row).toContain('%HH');
    expect(row).toContain('7-bit');
    expect(row).toContain('8-bit');
    expect(row).toContain('C1');
    expect(row).toContain('OSC');
    expect(row).toContain('DCS');
    expect(row).toContain('unterminated');
    expect(row).toMatch(/consume (?:the )?remainder/i);
    expect(row).toMatch(/lone (?:UTF-16 )?surrogate/i);
    expect(row).toMatch(/hidden[- ]separator/i);
    expect(row).toMatch(/whole[- ]segment|merged segment/i);
    expect(row).toContain('file:///home/<user>%1B%2F%07proj/login.feature');
    expect(row).toMatch(/scoped/i);
    expect(row).toMatch(/authority.*@|@.*authority/i);
    expect(row).toMatch(/home[-/]Users|home marker/i);
    expect(row).toMatch(/ordinary path `?@`?/i);
    expect(row).toMatch(/over-drop/i);
    expect(row).toContain('file://server/proj/login@x.feature');
    expect(row).toContain('x.feature');
    expect(row).toContain('file://localhost/@scope/pkg');
    expect(row).toContain('scope/pkg');
    expect(row).toMatch(/decoded/i);
    expect(row).toMatch(/scheme-like/i);
    expect(row).toMatch(/standalone/i);
    expect(row).toMatch(/re-baselin/i);
    expect(row).toContain('0.9.0');
    expect(row).toMatch(/no automatic migration/i);
    expect(row).toMatch(/not every old baseline/i);
    expect(row).toMatch(/re-normalis/i);
    expect(row).toContain('ReportModel');
    expect(row).toMatch(/attachment.*log bodies/i);
    expect(row).toContain('compatibility sidecar raw URIs');
    expect(row).toMatch(/linear/i);
    expect(row).toMatch(/stateless|no global mutable state/i);
    expect(row).toMatch(/idempoten/i);
    expect(row).toMatch(/GAP.*never emitted|never emitted.*GAP/i);
    expect(row).toMatch(
      /leading.*GAP.*(?:retained|kept)|(?:retained|kept).*GAP/i,
    );
    expect(row).toMatch(
      /scheme-like.*(?:not|never).*guard|(?:not|never).*guard.*scheme-like/i,
    );
    expect(row).toMatch(/changed|encoded/i);
  });

  it('pins the ARCHITECTURE display-path pipeline, linearity and privacy guarantees', () => {
    const bullet = normalized(
      topLevelBullet(
        productDocs.architecture,
        '- `displayUri` shares `analyzePath` from `src/display-path.ts`',
      ),
    );

    expect(bullet).toContain('src/display-path.ts');
    expect(bullet).toContain('analyzePath');
    expect(bullet).toContain('displayUri');
    expect(bullet).toMatch(/canonicaliz/i);
    expect(bullet).toContain('GAP');
    expect(bullet).toContain('fixed point');
    expect(bullet).toContain('strict UTF-8');
    expect(bullet).toMatch(/state machine/i);
    expect(bullet).toMatch(/gap-aware/i);
    expect(bullet).toMatch(/shared/i);
    expect(bullet).toMatch(/linear/i);
    expect(bullet).toMatch(/stateless|no global mutable state/i);
    expect(bullet).toMatch(/idempoten/i);
    expect(bullet).toMatch(/relative.*never|never.*redact/i);
    expect(bullet).toMatch(/scoped|fold/i);
    expect(bullet).toMatch(/over-drop/i);
    expect(bullet).toMatch(/CSI|drive-colon/i);
    expect(bullet).toMatch(/privacy|user name/i);
    expect(bullet).toMatch(/raw URIs|raw model|attachment/i);
    expect(bullet).toMatch(/re-baselin/i);
    expect(bullet).toContain('0.9.0');

    for (const stale of [
      'four-pass',
      'four bounded',
      'four regular',
      'gap-only cleanup',
      'raw-start',
      'raw-start/end',
      'raw slices',
      'raw-slice',
      'five-pass',
      '65,536',
      '256-entry',
      '81-code',
      'typed-array',
      'pre-decode trigger',
      'removed or collapsed',
      'ordinary relative URIs stay byte-identical',
      'malformed CSI-internal abort residual',
      'five-pass encoded home name',
    ]) {
      expect(
        bullet,
        `ARCHITECTURE display-path section: ${stale}`,
      ).not.toContain(stale);
    }
    expect(bullet).not.toMatch(/\b(?:EI|AS|V\.r|GF|PF|WF|Qc|Nd|fillp)\b/);
    expect(bullet).not.toMatch(/\bR1[0-4]\b/);
  });

  it('pins the BACKLOG B-067 resolution and canonicalize-then-redact decision', () => {
    const backlog = productDocs.backlog;
    const resolvedStart = backlog.indexOf('- **B-067 Display-URI hardening**');
    expect(resolvedStart).toBeGreaterThanOrEqual(0);
    const resolvedEnd = backlog.indexOf('\n- **B-069', resolvedStart);
    expect(resolvedEnd).toBeGreaterThan(resolvedStart);
    const resolved = normalized(backlog.slice(resolvedStart, resolvedEnd));

    for (const stale of [
      'four-pass',
      'four bounded',
      'four regular',
      'gap-only cleanup',
      'raw-start',
      'raw-start/end',
      'raw slices',
      'raw-slice',
      'five-pass',
      '65,536',
      '256-entry',
      '81-code',
      'typed-array',
      'pre-decode trigger',
      'removed or collapsed',
      'malformed CSI-internal abort residual',
      'five-pass encoded home name',
      'ordinary relative URIs stay byte-identical',
    ]) {
      expect(resolved, `BACKLOG B-067 block: ${stale}`).not.toContain(stale);
    }
    expect(resolved).not.toMatch(/\b(?:EI|AS|V\.r|GF|PF|WF|Qc|Nd|fillp)\b/);
    expect(resolved).toMatch(/canonicaliz/i);
    expect(resolved).toContain('GAP');
    expect(resolved).toContain('fixed point');
    expect(resolved).toContain('strict UTF-8');
    expect(resolved).toMatch(/state machine/i);
    expect(resolved).toMatch(/gap-aware/i);
    expect(resolved).toMatch(/linear/i);
    expect(resolved).toMatch(/stateless|no global mutable state/i);
    expect(resolved).toMatch(/idempoten/i);
    expect(resolved).toMatch(/relative.*never|never.*redact/i);
    expect(resolved).toMatch(/scoped|fold/i);
    expect(resolved).toMatch(/ordinary path `?@`?/i);
    expect(resolved).toMatch(/over-drop/i);
    expect(resolved).toContain('0.9.0');
    expect(resolved).toMatch(/re-baselin/i);
    expect(resolved).toMatch(/src\/display-path\.ts/);

    const decisionsStart = backlog.indexOf(
      '## Decisions (do not re-open without a trigger)',
    );
    const decisionsEnd = backlog.indexOf(
      '## Review follow-ups',
      decisionsStart,
    );
    expect(decisionsStart).toBeGreaterThanOrEqual(0);
    expect(decisionsEnd).toBeGreaterThan(decisionsStart);
    const decisionBlocks = backlog
      .slice(decisionsStart, decisionsEnd)
      .split(/\n(?=- \*\*)/)
      .map((block) => normalized(block));
    const displayDecision = decisionBlocks.find((block) =>
      /display-uri|displayUri/i.test(block),
    );
    expect(displayDecision).toBeDefined();
    if (!displayDecision) return;
    for (const stale of [
      'four bounded',
      'four regular',
      'four-pass',
      'gap-only cleanup',
      'five-pass',
      'raw boundary',
      'raw maps',
      'raw-start',
      'raw slices',
      '256-entry',
      '81-code',
      'typed-array',
      'tracked independently',
    ]) {
      expect(
        displayDecision,
        `BACKLOG display decision: ${stale}`,
      ).not.toContain(stale);
    }
    expect(displayDecision).toMatch(/canonicaliz/i);
    expect(displayDecision).toContain('GAP');
    expect(displayDecision).toContain('fixed point');
    expect(displayDecision).toMatch(
      /no (?:pass )?cap|without a pass cap|no fixed cap|unlimited layers|all layers/i,
    );
    expect(displayDecision).toMatch(/linear/i);
    expect(displayDecision).toMatch(/stateless|no global mutable state/i);
    expect(displayDecision).toMatch(/idempoten/i);
    expect(displayDecision).toMatch(/privacy|redact/i);
    expect(displayDecision).toMatch(/trigger/i);
  });

  it('pins the CHANGELOG Breaking display-URI and baseline migration note', () => {
    const changelog = normalized(productDocs.changelog);
    const start = changelog.indexOf('## [Unreleased]');
    expect(start).toBeGreaterThanOrEqual(0);
    const end = changelog.indexOf('## [0.8.0]', start);
    expect(end).toBeGreaterThan(start);
    const unreleased = changelog.slice(start, end);
    expect(unreleased).toContain('### Breaking');
    expect(unreleased.indexOf('### Breaking')).toBeLessThan(
      unreleased.indexOf('### Changed'),
    );
    expect(unreleased).toMatch(/display-uri|display uri/i);
    expect(unreleased).toMatch(/baseline/i);
    expect(unreleased).toMatch(/re-normalis/i);
    expect(unreleased).toMatch(/not every old baseline/i);
    expect(unreleased).toMatch(/stale user-name/i);
    expect(unreleased).toContain('0.9.0');
    expect(unreleased).toMatch(/no automatic migration/i);
    expect(unreleased).toContain('file:///home/<user>/proj/caf%C3%A9.feature');
    expect(unreleased).toContain('features/caf%C3%A9.feature');
    expect(unreleased).toContain('features/café.feature');
    expect(unreleased).not.toMatch(/removed or collapsed/i);
  });

  it('pins the CI decoded display-URI spaces/Unicode best-effort note', () => {
    const ci = normalized(productDocs.ci);
    expect(ci).toMatch(/decoded display URIs?/i);
    expect(ci).toMatch(/spaces/i);
    expect(ci).toMatch(/Unicode/i);
    expect(ci).toMatch(/best-effort/i);
    expect(ci).toMatch(/workspace/i);
  });

  it('scans product docs for stale display-URI wording and records the revision block', () => {
    const docs = {
      agent: productDocs.agent,
      limitations: productDocs.limitations,
      architecture: productDocs.architecture,
      ci: productDocs.ci,
    } as const;
    const staleWholeFile = [
      'four-pass',
      'four bounded',
      'four regular decode',
      'gap-only cleanup',
      'raw slices',
      'raw-slice',
      'five-pass residual',
      'five-pass encoded',
      '65,536 raw',
      '256-entry short raw-URI cache',
      '81-code',
      'typed-array raw-start',
      'removed or collapsed',
      'ordinary relative URIs stay byte-identical',
      'ordinary relative and absolute URIs stay byte-identical',
      'Relative URIs are single-line-sanitized',
      'malformed CSI-internal abort residual',
      'a five-pass encoded home name is not recognized',
    ] as const;
    for (const [name, raw] of Object.entries(docs)) {
      const text = normalized(raw);
      for (const phrase of staleWholeFile) {
        expect(text, `${name}: ${phrase}`).not.toContain(phrase);
      }
    }

    const tasks = normalized(productDocs.tasks);
    expect(tasks).toContain('[x] 22.2 PIR + DXR blind re-review');
    expect(tasks).toContain('[x] 22.3 User spec approval gate');
    expect(tasks).toContain(
      'PIR + DXR final re-checks PASS on 2e3cab6 (2026-12-21)',
    );
    expect(tasks).toContain('user approved the revised spec on 2026-12-21');
    expect(tasks).toContain('## 22. S9 revision — canonicalize-then-redact');
    expect(tasks).toContain('22.5 Implementer');
    expect(tasks).toContain('22.6 Reviews');

    // Preserve S8 public documentation pins while rewriting S9 docs.
    expect(normalized(productDocs.agent)).toContain(
      'raw pickle URI, else one shared fallback key',
    );
    expect(
      normalized(markdownRow(productDocs.limitations, 'Featureless Messages')),
    ).toContain('when the display URI is empty');
    expect(normalized(productDocs.ci)).toContain(
      'when the display URI is empty',
    );
  });
});
