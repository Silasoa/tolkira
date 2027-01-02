# Proposal

## Why

The January 2027 audit recorded three related text-bound defects from the same
root cause: caps and sanitizers in shared user-facing text still count UTF-16
code units or keep the wrong controls. Verified against `main` at `7c7eb99`
(0.11.1 released 2027-01-02, clean tree):

- **B-101 (email):** `clampText` in `src/email.ts:58-60` checks `value.length`
  and slices `value.slice(0, MAX_TEXT - 1)`. It is used for feature and scenario
  names at `src/email.ts:217` and the report basename at `src/email.ts:234-235`.
  An input of 198 ASCII characters + emoji + `zz` emits a lone high surrogate
  U+D83D before the ellipsis; an exact 200-code-point emoji name is cut to 99
  emoji + lone high surrogate + `…`. `docs/EMAIL.md:263-264` promises 200
  "characters", while sibling caps at `src/email.ts:68` and `:81-83` already use
  `truncateCodePoints` (`src/text.ts:241-248`). The existing name-cap test at
  `test/email/email.test.ts:313-344` is ASCII only.
- **B-102 (locale errors):** `cleanTag` in `src/render/i18n.ts:26-38` removes
  only 7-bit ESC CSI via `ANSI_ESCAPE` and drops code points below `0x20` and
  `0x7F`. It keeps C1 controls (including 8-bit CSI `U+009B` and string
  introducers) and bidi marks such as `U+202E` in
  `Unsupported locale "…"` errors. The repo control policy in `src/text.ts`
  (`src/text.ts:1-33,228-232`) treats C1 and bidi controls as removable in
  user-facing text; the helper also duplicates terminal escape stripping. The
  existing test (`test/i18n/i18n.test.ts:104-116`) covers only ESC, CR and LF.
- **B-103 (remaining code-unit caps):** `src/render/triage.ts:65-68` slices the
  first-failure excerpt at 120 code units and checks `.length > 120`;
  `src/render/i18n.ts:37` slices rejected tags at 40 code units; `src/text.ts:53-54`
  slices `excerpt` at 40 code units and checks `.length > 40`. A surrogate pair
  at the cut emits a lone surrogate (triage) or a literal `\ud83d` escape in
  quoted error text (`excerpt` via `JSON.stringify`). Existing tests pin these
  caps with ASCII only (`test/render/render-triage.test.ts:92-139`,
  `test/render/incident-density.test.ts:421-465`, `test/i18n/i18n.test.ts:104-116`).

The defects share one fix: use the existing code-point-safe helpers and
document exact code-point semantics. They are one coherent change because the
same shared `src/text.ts` contract and the same boundary test matrix cover all
four code sites, and one parity/docs re-pin covers the touched modules. No
remote tracking issue exists; the durable intake is local backlog rows B-101,
B-102 and B-103 and the audit notes
`docs/research/architecture-2027-01.md` and
`research-internal/ponytail-architecture-audit-2027-01-02.md`. IR review and a
remote issue are optional and not blocking after spec approval.

## What Changes

- **Email display names (B-101):** `clampText` uses `truncateCodePoints`: a
  value with at most 200 Unicode code points renders unchanged (including 200
  emoji), and a longer value renders the first 199 code points plus `…` (200
  rendered code points), never splitting a surrogate pair. Applies to feature
  names, scenario names and the report basename. Existing ASCII output stays
  identical; default email bytes and all email byte/SHA pins stay unchanged.
- **Rejected locale tag sanitization (B-102):** delete the local `ANSI_ESCAPE`
  regex and character loop in `src/render/i18n.ts`; `cleanTag` calls the shared
  `sanitizeSingleLineText(tag)` (ANSI/OSC including 8-bit C1 escapes, C0/C1 and
  DEL controls, bidi controls, line breaks and U+2028/U+2029 handled; trimmed
  and single-line) and `truncateCodePoints(clean, 40)`, falling back to
  `(empty)`. Supported-locale errors and ordinary ASCII unsupported tags keep
  exact bytes (`Unsupported locale "fr". Supported locales: en, de.`); hostile
  tags lose controls and bidi marks (`fr` + U+009B + `31m` + U+202E + `X` ->
  `frX`), and only hostile-input error bytes change.
- **Remaining caps (B-103):** `src/render/triage.ts` caps the first message
  line at 120 Unicode code points with a trailing `…` only when longer; exact
  120 code points render unchanged. `src/text.ts` `excerpt` caps at 40 Unicode
  code points with a trailing `…` only when longer; exact 40 code points render
  unchanged. `cleanTag` uses the same 40-code-point cap without an ellipsis.
  Code points (not UTF-16 code units and not grapheme clusters) are the defined
  unit; a multi-code-point grapheme may be split between code points, but a
  surrogate pair is never split.
- **Specs and docs:** add MODIFIED deltas for `email-summary` (failed-list and
  report-note caps), `localisation` (locale resolution sanitization/cap),
  `report-rendering` (needs-attention excerpt and incident/triage roles), and
  ADDED `Keep diagnostic excerpts code-point-safe` to `cli-api` for the shared
  `excerpt`. Update current docs and resolve B-101..B-103 in `docs/BACKLOG.md`
  with evidence links; add `[Unreleased]` changelog entry and current measured
  bundle notes.
- **Measured parity only:** `dist/cli.js` and `dist/index.js` change from the
  source edits; their sizes are re-recorded through
  `npm run parity:update` with a `text-bounds-consistency over …` baseline label
  preserving the `0.11.1`, `feature-layout-planner`, `message-format-leaf`,
  `0.9.0` and `2b57000` lineage tokens. Compat bundles, report SHA
  `eba3e404…`, declaration manifest `49016604…`, public hashes, counts
  (92 dist / 108 tarball / 85 declarations), report/email characterization
  pins, goldens, summary, CI, history, manifest, PDF, capabilities, help,
  version, catalogs, `CLIENT_SCRIPT` 17,487 B / `fb906f80…` and `REPORT_CSS`
  46,394 B / `6b31180c…` stay unchanged and are verified, not re-pinned.
- **Tests:** add boundary/edge tests for B-101 (email feature, scenario and
  report basename at 200 code points with ASCII, emoji, surrogate straddle,
  ZWJ grapheme), B-102 (7-bit/8-bit CSI and OSC, C0/C1/DEL, bidi, U+2028/U+2029,
  empty/control-only, exact/over 40 cap; API and CLI), B-103 (triage 120 and
  `excerpt` 40 boundaries, combining-mark grapheme, empty/missing excerpt) and
  update `test/render/render-modules.test.ts:118` for the `../text.js` import.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `email-summary`: MODIFIED `List the failed scenarios` and `Name the full
  report without a server` for the 200-code-point feature/scenario/report-name
  cap and boundary semantics.
- `localisation`: MODIFIED `Resolve the locale deterministically` for rejected
  tag sanitization with shared helpers and the 40-code-point cap.
- `report-rendering`: MODIFIED `Show a needs-attention index` and `Give the
  incident, triage and scenario row distinct roles` for the 120-code-point
  failure-reason excerpt and boundary/empty semantics.
- `cli-api`: ADDED `Keep diagnostic excerpts code-point-safe` for the shared
  40-code-point JSON-quoted validation excerpt.

## Out of Scope

- Other code-unit slice sites not in B-101..B-103: the PDF error detail cap at
  `src/cli/execute.ts:241` (500 units), the JUnit entity label at
  `src/input/junit.ts:82-84`, the CI short revision at `src/render/ci.ts:38-40`
  (7 units) and the search-index text slices in
  `src/render/scenarios.ts:97-116`. They are separate follow-up candidates; this
  change keeps its exact B-101..B-103 scope.
- Grapheme-cluster segmentation (Intl.Segmenter), normalization or new Unicode
  helpers; the contract is Unicode code points, matching every existing
  `truncateCodePoints` caller.
- Removing pre-existing lone surrogates from input; the fix prevents a split
  surrogate introduced by truncation, not input normalization.
- Changes to email snippet/metadata caps, CI/PDF/history caps, `oneLine`
  itself (including its U+2028/U+2029 behavior), `stripAnsi`, catalogs, copy,
  options, flags, schema, public API declarations, dependencies, report
  markup/CSS/client script, or release version/changelog release sections.
- B-104, B-105, B-106, B-107, B-108, B-109 or any other backlog row; version
  pick, tag, stage, publish, archive or closeout.

## Impact

- Code: `src/email.ts`, `src/render/i18n.ts`, `src/render/triage.ts`,
  `src/text.ts` only.
- Tests: `test/email/email.test.ts`, `test/i18n/i18n.test.ts`,
  `test/render/render-triage.test.ts`, `test/render/ansi.test.ts`,
  `test/history/history-window.test.ts`, `test/baseline/baseline-reader.test.ts`,
  `test/cli/cli-locale.test.ts`, `test/render/render-modules.test.ts:118`, new
  `test/helpers/text-bounds-helpers.ts` and new
  `test/docs/text-bounds-docs.test.ts`; approved parity pins only in
  `test/fixtures/build/parity.json`, `test/tooling/build-parity.test.ts` and
  `test/report/display-uri-hardening-s9.test.ts`.
- Docs: `docs/EMAIL.md`, `docs/I18N.md`, `docs/LIMITATIONS.md`,
  `docs/ARCHITECTURE.md`, `docs/AGENT-INTERFACE.md`, `DESIGN.md`,
  `docs/BACKLOG.md` (resolve B-101..B-103), `docs/CHANGELOG.md` (`[Unreleased]`)
  and, after host validation, a dated section in `docs/DROP-IN-VALIDATION.md`.
- Byte/parity: default report/email/summary/CI/history/manifest/index/PDF/
  capability/help/version/client/CSS/catalog bytes stay identical; only
  `dist/cli.js` and `dist/index.js` measured sizes and standard +2% ceilings
  are re-pinned, with per-bundle deltas recorded. Compat bundles expected
  unchanged.
- Verification: PIR + DXR before code; TDD-Red and implementer pair; standard
  blind reviews SCR, CR, DAR, STR plus triggered SEC (control/HTML sanitization)
  and ILA (locale error path); UXR, CMP and PCA not triggered (no markup/layout/
  CSS/feature/parity claim; tiny pure helper changes; PCA only if a bundle delta
  exceeds ±500 B or the change counter reaches three). `npm run hygiene`,
  `npm run check`, `npm run test:e2e` and `npm run package:check` green before
  handover; relevant host rows in `docs/DROP-IN-VALIDATION.md` validated and
  recorded.
