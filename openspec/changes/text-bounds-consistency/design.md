# Design — text-bounds-consistency

## Context

Measured at `main` `7c7eb99` (0.11.1 released 2027-01-02, clean tree), using
the size-ratchet newline convention. Backlog rows B-101, B-102, B-103 and the
audit note `research-internal/ponytail-architecture-audit-2027-01-02.md`
(recorded at `c04132d`; all named source lines are unchanged at `7c7eb99`)
describe three related defects. The shared fix is the existing
`truncateCodePoints` (`src/text.ts:241-248`) and `sanitizeSingleLineText`
(`src/text.ts:228-232`) helpers; no new helper or dependency is added.

Verified current code:

| Backlog | Site | Current behavior |
| --- | --- | --- |
| B-101 | `src/email.ts:58-60` `clampText`, used at `:217` (feature and scenario names) and `:234-235` (report basename) | `value.length > MAX_TEXT ? \`${value.slice(0, MAX_TEXT - 1)}…\` : value` counts UTF-16 units. 198 ASCII + emoji + `zz` yields 198 ASCII + lone high surrogate U+D83D + `…`; exactly 200 emoji yields 99 emoji + lone high surrogate + `…`. Sibling caps at `:68` (`failureSnippet`) and `:81-83` (`clampMetadataText`) already use `truncateCodePoints`. `docs/EMAIL.md:263-264` says "200 characters"; `docs/EMAIL.md:376`, `docs/AGENT-INTERFACE.md:637-638`, `docs/ARCHITECTURE.md:747-748`, `DESIGN.md:233-234` and `docs/LIMITATIONS.md:46` repeat the character claim. Existing test `test/email/email.test.ts:313-344` is ASCII only. |
| B-102 | `src/render/i18n.ts:26-38` `cleanTag` (called by `supportedError` at `:40-44`, used at `:53,55,66`) | `ANSI_ESCAPE` removes only 7-bit ESC CSI; the character loop keeps every code point >= `0x20` except `0x7F`. `fr` + U+009B + `31m` + U+202E + `X` keeps 8-bit CSI U+009B and RLO U+202E in the `Unsupported locale "…"` error. `src/text.ts:1-33,228-232` defines C1, C0 and bidi controls as strip/collapse controls. Existing test `test/i18n/i18n.test.ts:104-116` covers only ESC, CR and LF. CLI exact-error tests (`test/cli/cli-locale.test.ts:77-104`, `test/cli/cli-plan-options.test.ts:347-350,578-581`, `test/cli/cli-plan.test.ts:542-545`, `test/cli/cli-options-execute.test.ts:377-378`) pin `Unsupported locale "fr". Supported locales: en, de.` |
| B-103 | `src/render/triage.ts:65-68` (`reasonFirstLine.slice(0, 120)`, `length > 120`); `src/render/i18n.ts:37` (`cleaned.slice(0, 40)`); `src/text.ts:53-54` (`flat.slice(0, 40)`, `length > 40`) | All three cap UTF-16 code units. A triage line of 119 `a` + emoji cuts the pair; `excerpt('a'.repeat(39) + '😀zz')` returns a JSON-quoted string containing the literal escaped lone surrogate `\ud83d` before `…` instead of the whole emoji (direct source probe at `7c7eb99`). Existing tests are ASCII only: `test/render/render-triage.test.ts:134-138`, `test/render/incident-density.test.ts:460-463`, `test/i18n/i18n.test.ts:113-115`. |

`truncateCodePoints` counts Unicode code points; it never emits half a
surrogate pair, but it can split a multi-code-point grapheme cluster (ZWJ
sequence, combining mark) at a code-point boundary. This change adopts that
existing semantics everywhere and documents it rather than adding
`Intl.Segmenter` or new normalization beyond scope.

Relevant ADRs: ADR 0001 (own adapters and shell, do not fork old templates),
ADR 0002 (single package, ESM, Node >=22), ADR 0004 (normalize to Messages),
ADR 0005 (server-rendered shell, no extra client script), ADR 0006 (single
self-contained file, inline assets only). No new dependency; the existing
`src/text.ts` helpers, `src/render/escape.ts` and the existing catalog/index
machinery suffice. Alternatives analysis for a dependency is not needed
because no package is added.

Data flow (unchanged; only text values at three boundaries are capped):

```
input -> loader -> Messages -> report model / summary
  -> email: ReportSummary -> renderEmail -> clampText(feature, scenario, report basename) -> one HTML file
  -> report: ReportModel -> renderTriageRow -> firstLine + truncateCodePoints -> server-rendered HTML
  -> locale: resolveLocale(tag) -> cleanTag(rejected tag) -> Error -> CLI stderr / API throw / email throw
  -> errors: history/baseline validation -> excerpt(value) -> JSON-quoted Error detail
```

No file format, schema, option, catalog, markup, CSS, client script or network
call changes.

## Goals / Non-Goals

**Goals**

- B-101: cap displayed email feature names, scenario names and the report
  basename at 200 Unicode code points via `truncateCodePoints`: exactly 200
  code points render unchanged; longer values render the first 199 code points
  plus `…` (200 rendered code points); never split a surrogate pair. Existing
  ASCII bytes stay identical.
- B-102: replace `cleanTag`'s local 7-bit regex and loop with the shared
  `sanitizeSingleLineText` plus `truncateCodePoints(..., 40)`; rejected locale
  tags become single-line, control/bidi-free, trimmed and code-point-capped,
  falling back to `(empty)`. Supported locales and ordinary ASCII unsupported
  tags keep exact error bytes.
- B-103: cap the triage first-failure excerpt at 120 Unicode code points and
  the shared `excerpt` at 40 Unicode code points via `truncateCodePoints`, with
  a trailing `…` only when over the cap (keeping the existing ASCII bytes).
  `cleanTag`'s 40-code-point cap uses the same helper without an ellipsis.
- Spec deltas, current docs and backlog rows state the exact code-point
  semantics, including that code points are not grapheme clusters.
- Prove the fixes with TDD-Red boundary tests (email/i18n/triage/CLI) and keep
  every existing default report/email/summary/CI/history/manifest/index/PDF/
  capabilities/help/version/client/CSS/catalog pin and golden byte-identical;
  re-pin only measured parity bundle sizes and docs/backlog evidence.

**Non-Goals**

- No change to `truncateCodePoints`, `sanitizeSingleLineText`, `oneLine`,
  `stripAnsi` or `stripBidiControls`; in particular do not add U+2028/U+2029
  handling to `oneLine` (out of scope; `cleanTag` uses
  `sanitizeSingleLineText`, which already collapses Zl/Zp).
- No grapheme-cluster segmentation, Unicode normalization or new helper file
  in `src/`; code-point semantics only.
- No change to email snippet (`failureSnippet`, 200 code points + `…`) or
  metadata (`clampMetadataText`, 199 + `…`) caps; no changes to email HTML
  markup, styles, report note wording/layout or catalog copy.
- No other code-unit slice sites: `src/cli/execute.ts:241` (PDF error detail
  `.slice(0, 500)`), `src/input/junit.ts:82-84` (entity label), `src/render/ci.ts:38-40`
  (short revision) and `src/render/scenarios.ts:97-116` (search-index text
  slices) stay unchanged. They are outside B-101..B-103; record them as
  follow-up candidates in the change evidence rather than expanding scope.
- No removal of pre-existing lone surrogates from input; only no newly split
  surrogate pairs.
- No new option, flag, catalog key, schema, public API/declaration, dependency,
  report markup/CSS, client bundle, locale or release version; no archive, tag,
  stage or publish.

## Exact File-Level Scope

Production (single writer per file; no other `src/` file is touched):

| File | Exact change |
| --- | --- |
| `src/email.ts:58-60` | Replace `clampText` body with `if (truncateCodePoints(value, MAX_TEXT) === value) return value; return \`${truncateCodePoints(value, MAX_TEXT - 1)}…\`;`. `truncateCodePoints` is already imported at line 12. Lines 62-84, 217 and 234-235 keep their callers/markup; no other change. |
| `src/render/i18n.ts:1-38` | Add `import { sanitizeSingleLineText, truncateCodePoints } from '../text.js';`; delete `ANSI_ESCAPE` (lines 26-29); replace `cleanTag` body with `const clean = sanitizeSingleLineText(tag); return truncateCodePoints(clean, 40) || '(empty)';`. Update the comment at lines 24-25 to name the shared single-line sanitizer. No other change. |
| `src/render/triage.ts:3,65-68` | Import `truncateCodePoints` with `firstLine` from `../text.js`; compute `const reasonCut = truncateCodePoints(reasonFirstLine, 120);` and build reason from `reasonCut` plus `reasonCut === reasonFirstLine ? '' : '…'`. Keep the 120 constant literal (or a local const if formatting prefers; no new export). No other change. |
| `src/text.ts:53-54` | In `excerpt`, keep `const flat = oneLine(text);`; compute `const cut = truncateCodePoints(flat, 40);` and return `JSON.stringify(cut === flat ? flat : \`${cut}…\`)`. No other change; `truncateCodePoints` stays at lines 241-248 (no declaration order/hash churn). |

Tests and helper (new/extended; no existing assertion weakened, skipped or
deleted):

| File | Exact change |
| --- | --- |
| `test/helpers/text-bounds-helpers.ts` (new) | Tiny shared test helper exporting `hasLoneSurrogate(value)` (the loop already duplicated in `test/email/email-metadata.test.ts:200-211` et al.) and `codePointCount` if useful. Used by the new/extended tests below; within helper budget 400/600. |
| `test/email/email.test.ts:313-344` (extend after line 344) | Keep the existing ASCII 400-row/100 KB test unchanged; add a focused test for exact 200 code points (ASCII and 200 emoji), 198 ASCII + emoji + `zz`, 199 ASCII + emoji + tail, 200 emoji + tail, feature/scenario/report-basename cases, ZWJ/combining-mark code-point split and no lone surrogate/U+FFFD. Uses `plainText`, `buildSummary`, `buildScenario` already in the file. |
| `test/i18n/i18n.test.ts:104-116` (extend after line 116) | Keep existing ESC/CR/LF and 100-z assertions; add C1 CSI U+009B + bidi U+202E (`fr\u009B31m\u202EX` -> `frX`), 7-bit/8-bit OSC, C0/C1/DEL, bidi set, U+2028/U+2029 collapse, trim/`(empty)`, exact/over 40 code-point boundary (39 z + emoji exact 40 unchanged; 40 z + emoji cut to 40 z; no lone surrogate/U+FFFD), and ordinary `fr`/empty/`zz-ZZ`/`de_AT!` exact error bytes. |
| `test/render/render-triage.test.ts:92-139` (extend after existing test around line 139) | Keep existing escaped/ASCII 120 test unchanged; add boundary cases: 120 code points exact (119 `a` + emoji) unchanged no ellipsis; 119 `a` + emoji + `zz` -> 119 `a` + emoji + `…`; 120/121 ASCII unchanged/truncated; combining-mark or ZWJ grapheme split at code-point boundary (valid, no lone surrogate/U+FFFD); missing message omits `.triageReason`; empty first line adds no ellipsis; only first line used. |
| `test/render/ansi.test.ts` (append a focused `excerpt` describe, imports `excerpt`/`truncateCodePoints`) | Keep existing `oneLine`/`stripAnsi`/bidi tests; add `excerpt` cases: short and exact 40 code points (ASCII and 40 emoji) unchanged/no ellipsis; 41 ASCII -> 40 + `…`; 39 `a` + emoji + `zz` -> 39 `a` + emoji + `…` with no `\ud83d`/lone surrogate; combining-mark grapheme split; existing number/object/oneLine quoting behavior retained. |
| `test/history/history-window.test.ts:291-298` (extend test or add one test after) | Keep `'10'`/`NaN` assertions; add invalid limit `'a'.repeat(39) + '😀zz' as unknown as number` error uses `Invalid history limit "…"` with whole emoji + `…`, no `\ud83d`/lone surrogate. |
| `test/baseline/baseline-reader.test.ts:125-135` (add one case near schema tests) | Add a baseline document with `schemaVersion` set to `'a'.repeat(39) + '😀zz'` (or 40 emoji exact/over) and assert the `unsupported schema version` error quotes the code-point-capped excerpt with no literal `\ud83d`/lone surrogate. Existing numeric/string cases stay. |
| `test/cli/cli-locale.test.ts:77-105` (add one CLI test after line 105) | Run CLI with `--locale` containing C1 CSI + bidi (`fr\u009B31m\u202EX`); assert exit 2, no output file, stderr is one line with no raw C1/ESC/bidi/CR/LF and contains `Unsupported locale "frX". Supported locales: en, de.`. Existing `fr`/empty tests unchanged. |
| `test/render/render-modules.test.ts:115-119` | Update the pinned `i18n.ts` import-specifier array from `['../i18n/catalogs.js', '../i18n/message-format.js']` to `['../i18n/catalogs.js', '../i18n/message-format.js', '../text.js']` (source import order); keep the rest of the test unchanged. |
| `test/docs/text-bounds-docs.test.ts` (new) | Small docs guard: assert updated docs state 200-code-point email name report-name cap, 120-code-point triage excerpt, rejected locale tag sanitization/40-code-point cap, 40-code-point validation excerpt, and that B-101/B-102/B-103 are in the Resolved section with the change name; assert stale `capped at 200 characters`/`120-character` wording is absent from the touched current-doc claims. Do not weaken existing docs tests. |
| `test/fixtures/build/parity.json` | Approved measured re-record only (see parity). |
| `test/tooling/build-parity.test.ts:20-31,179-183,211-222` | Expected bundle sizes only if measured; baseline assertions include `text-bounds-consistency`; keep manifest/public/report hashes and counts if measured equal. Update comment to name this change. No ceiling hand-raise. |
| `test/report/display-uri-hardening-s9.test.ts:1937-1944` | Update only measured `dist/cli.js`/`dist/index.js` ceiling pins if the parity re-record changes them; keep compat ceilings, declaration manifest prefix `49016604`, report prefix `eba3e404` and line count exactly 2,069. |

Docs/backlog (current canonical surfaces only; no archived evidence, no
`docs/research/**`, no released changelog section rewrite):

- `docs/EMAIL.md:263-264,376`: replace "200 characters" with 200 Unicode code
  points, first 199 plus `…` when longer, exact 200 unchanged, no split
  surrogate pair; keep existing guard-required phrase around `--email-errors`
  ("200-code-point cap") and `--email-meta` untouched.
- `docs/I18N.md:19-34`: add rejected-tag sanitization paragraph (shared
  single-line rule, C1/bidi/line-separator handling, 40 code points no split,
  `(empty)`, ASCII `fr` error unchanged; no catalog key change).
- `docs/LIMITATIONS.md:39,46`: update incident row "120-character" ->
  "120-code-point" failure-reason excerpt (no split surrogate pair); update
  email row "200 characters" -> 200 Unicode code points (first 199 plus `…` when
  longer, never splitting surrogate pairs); update row dates to 2027-01-02.
- `docs/ARCHITECTURE.md:337-340,358-367,562-569,747-748`: triage excerpt
  120 code points; i18n foundation note rejected tags use
  `sanitizeSingleLineText` + 40-code-point cap; email names 200 code points;
  current measured bundle sizes/baseline label after parity update.
- `docs/AGENT-INTERFACE.md:637-638,971-981,1527-1531`: email cap 200 code
  points; locale section rejected-tag sanitization/cap; note validation
  excerpts are one-line JSON-quoted and capped at 40 code points with `…` only
  when longer, no split surrogate pair.
- `DESIGN.md:131,233-234,407-414`: triage 120 code points; email 200 code
  points; measured bundle notes after parity update.
- `docs/BACKLOG.md`: remove open rows B-101, B-102, B-103 (lines 44-46) and
  add three Resolved entries dated 2027-01-02 citing `text-bounds-consistency`,
  the affected tests, spec deltas and measured evidence; preserve B-100, B-104,
  B-105, B-057 and all other rows/history. No remote issue exists.
- `docs/CHANGELOG.md` `[Unreleased]`: one `### Fixed` bullet set covering
  B-101..B-103 (no version bump, no release date).
- `docs/DROP-IN-VALIDATION.md`: append a dated host-row section only after the
  five-row validation task 5.2 runs (host pins, result, byte outcome; no local
  paths). If the coordinator records an accepted exception, record its reason
  in change evidence instead.

## Decisions

### D1 — Exact code-point cap semantics and ellipses

- **Email names (200):** `truncateCodePoints(value, 200) === value` returns the
  value; otherwise `truncateCodePoints(value, 199) + '…'`. This preserves the
  existing ASCII expectation (199 characters + `…` = 200 rendered code points;
  `test/email/email.test.ts:340`) and matches `clampMetadataText` at
  `src/email.ts:81-83`. Do not switch to the `failureSnippet` 200 + `…` shape
  (201 rendered code points) — that is a different sibling cap and stays
  unchanged.
- **Triage (120):** `truncateCodePoints(firstLine, 120)`; append `…` when
  `cut !== firstLine`. Preserves existing ASCII 120 + `…` behavior
  (`test/render/render-triage.test.ts:134-138` and `incident-density.test.ts:460-463`).
- **`excerpt` (40):** `truncateCodePoints(flat, 40)`; append `…` when
  `cut !== flat`; wrap in `JSON.stringify` as before. Preserves short ASCII
  sentences (`Invalid history limit "10". …`, `unsupported schema version "3"`).
- **`cleanTag` (40):** `truncateCodePoints(clean, 40) || '(empty)'`; no ellipsis,
  preserving the existing 40-z/not-41-z test (`test/i18n/i18n.test.ts:113-115`)
  and ASCII unsupported-tag bytes. `(empty)` is emitted only when the sanitized
  result is empty.
- **Unit definition:** Unicode code points (`for...of` / `codePointAt` steps),
  identical to `truncateCodePoints`; grapheme clusters may be split between
  code points; UTF-16 surrogate pairs at code-point boundaries are always kept
  whole. All specs/docs state this; tests pin one combining-mark/ZWJ boundary.
- Alternatives rejected: slicing code units with a manual surrogate guard
  duplicates `truncateCodePoints` and still miscounts emoji toward the cap;
  `Intl.Segmenter` changes the cap's meaning and adds behavior/cost beyond the
  backlog contract; removing the caps changes layout/100 KB expectations and is
  not requested.

### D2 — Rejected locale tag sanitization

- Use `sanitizeSingleLineText(tag)` (`src/text.ts:228-232`), which calls
  `stripBidiControls(stripAnsi(value))`, replaces runs of `\p{Cc}\p{Zl}\p{Zp}`
  with a space, and trims. This handles 7-bit ESC CSI/OSC, 8-bit C1 CSI/OSC/DCS/
  APC/PM/SOS via `scanEscape`, C0/C1/DEL controls, the complete bidi-control set,
  CR/LF/TAB, and U+2028/U+2029 in one shared helper; it removes the duplicate
  `ANSI_ESCAPE` regex and loop.
- `fr\u009B31m\u202EX` -> `stripAnsi` consumes the C1 CSI `U+009B 31m` and
  bidi stripping removes `U+202E`, yielding `frX` -> error
  `Unsupported locale "frX". Supported locales: en, de.`.
- `\x1b[31mfr\r\ninjected\x1b[0m` -> `fr injected` (controls/CSI stripped,
  newline collapsed to one space, trimmed); existing test asserts only absence
  of ESC/CR/LF and support-list text, so it stays green. Hostile whitespace
  normalization (trim/collapse) changes bytes only for control/whitespace
  hostile tags; `fr`, `zz-ZZ`, `de_AT!`, `''` and `'z'.repeat(100)` keep exact
  bytes.
- Alternatives rejected: `oneLine` alone keeps escape payload (` [31m…`) and
  does not handle U+2028/U+2029 (recorded backlog trigger), and changing
  `oneLine` would affect many unrelated error paths; `stripBidiControls(stripAnsi(tag))`
  leaves newlines/tabs, breaking the one-line promise. `sanitizeSingleLineText`
  is the existing shared rule already used for single-line user-facing text.

### D3 — Byte, pin and parity plan (measured, not copied)

- **Unchanged by design (verify, do not re-pin):** default report/email
  output bytes for existing ASCII fixtures; report parity SHA
  `eba3e40494b60c50c1ff557daa2191e91156ba9d7ebe24810582d946563b79a3`; all nine
  characterization fixture hashes, ten option hashes and Trends hash in
  `test/render/render-characterization.test.ts`; build-report option hashes in
  `test/render/render-chunks.test.ts`; goldens `test/fixtures/render-golden/minimal.html`
  (75,075 B, `56074ccf…`) and `attachments-presentation.html` (79,385 B,
  `2cf87707…`); email byte/SHA pins in `test/email/email-limit-s15.test.ts`,
  `test/email/email-errors-s16.test.ts`, `test/email/email-metadata.test.ts`,
  `test/email/redact-paths-email.test.ts`, `test/email/email-wrap.test.ts` and
  the CLI email tests (`test/cli/email-limit-cli-s15.test.ts`,
  `test/cli/email-errors-cli-s16.test.ts`, `test/cli/email-metadata-cli.test.ts`);
  summary/CI/history/manifest/index/PDF/capabilities/help/version pins;
  `CLIENT_SCRIPT` 17,487 B / SHA `fb906f80…` and `REPORT_CSS` 46,394 B / SHA
  `6b31180c…`; generated catalogs; `dist/*.d.ts` declarations and declaration
  manifest `49016604ba7fdfa438a013b93113b16d9ad58c910f2b1b36fcfa94382e6fe684`
  (no export/signature change); public hashes; counts 92 dist / 108 tarball /
  85 declarations; compat bundles 18,761 B / 300 B under 19,136/306 B.
- **Expected change:** `src/email.ts`, `src/render/i18n.ts`,
  `src/render/triage.ts` and `src/text.ts` are in `dist/cli.js` and
  `dist/index.js`; both bundles should shift by a small measured amount (code
  replacement, no new helper). Compat ESM externalizes `../index.js` (its
  wrapper does not embed these modules) and is expected byte-identical.
  `dist/cli.js` baseline 517,728 B (ceiling 528,082 B) and `dist/index.js`
  baseline 441,660 B (ceiling 450,493 B); record pre/post sizes and deltas.
  Use the ±500 B diagnostic trigger per bundle (diagnose and record if outside;
  above 2 % stop) and the standard `floor(preChangeBytes * 1.02)` ceiling via
  `npm run parity:update -- "--baseline=text-bounds-consistency over 0.11.1 release on feature-layout-planner over message-format-leaf over 0.11.0 release on email-default-wrap over tagged-pdf over pdf-os-sandbox over pdf-size-warning over pdf-footer-text over pdf-paper custom paper on 0.10.0 release on 0.9.0 baseline 2b57000"`
  (adapt only to the actual landed base; preserve `0.9.0`/`2b57000` plus the
  0.11.1/feature-layout-planner/message-format-leaf tokens).
- Inspect `test/fixtures/build/parity.json` diff: only `baseline` and measured
  `dist/cli.js`/`dist/index.js` `preChangeBytes`/`ceilingBytes` may move;
  compat, report SHA, declaration hashes/manifest, counts, entries and public
  hashes must equal baseline or stop. Update
  `test/tooling/build-parity.test.ts:217-222` measured values/comment and
  baseline token assertions (`:179-183`), and measured ceilings only in
  `test/report/display-uri-hardening-s9.test.ts:1937-1938` (keep file at 2,069
  lines). Update current measured bundle notes in `docs/ARCHITECTURE.md:562-569`
  and `DESIGN.md:407-414` only.
- **Hostile-input byte changes allowed:** email names/feature/scenario/
  report basename whose code-point count > 200 or whose UTF-16 length > 200
  with astral characters; triage first-failure lines with code-point count
  > 120 or astral at boundary; rejected locale tags containing controls/bidi/
  line breaks/leading-trailing whitespace or >40 code points; validation
  excerpts with >40 code points or astral at boundary. No other user-visible
  change.

### D4 — Test plan and ISTQB edges

- **B-101 email:** equivalence classes short/exact-200/over-200 × ASCII/BMP/
  astral/ZWJ; boundary 198 ASCII + emoji + `zz` (old splits at high surrogate),
  199 ASCII + emoji (cut before pair), exactly 200 emoji (unchanged), 200 emoji
  + tail (199 + `…`), report basename with directory prefix (`path.basename`
  first), feature vs scenario vs reportName; ham/escaping unchanged; HTML
  escape remains after truncation. Assert no lone surrogate/U+FFFD and exact
  code-point counts (`Array.from(...).length`).
- **B-102 locale:** valid en/de/de-AT unchanged; unsupported `fr`, empty,
  `zz-ZZ`, `de_AT!`, `z`×100 exact existing bytes; hostile 7-bit ESC CSI and
  OSC, 8-bit C1 CSI U+009B, C1 OSC U+009D, C0/C1/DEL, bidi set (U+061C, U+200E/
  200F, U+202A-E, U+2066-69), CR/LF/TAB, U+2028/U+2029; `fr\u009B31m\u202EX`
  -> `frX`; only controls -> `(empty)`; cap exact 40, over 40, 39 ASCII + emoji
  (40 code points exact), 40 ASCII + emoji (cut to 40 ASCII); API
  `resolveLocale`, CLI `--locale`, and `renderEmail` locale path through same
  resolver.
- **B-103 triage/excerpt:** triage exact 120 code points (119 `a` + emoji)
  unchanged/no ellipsis; 119 `a` + emoji + `zz` -> 119 `a` + emoji + `…`;
  120/121 ASCII; combining mark at boundary splits between code points but
  remains valid; first line only; missing message omits reason; empty first
  line adds no ellipsis; HTML escape preserved. `excerpt`: exact 40 ASCII and
  40 emoji unchanged; 41 ASCII -> 40 + `…`; 39 `a` + emoji + `zz` -> 39 `a` +
  emoji + `…` and no `\ud83d`; combining mark; number/object/oneLine behavior
  retained; `historyWindow` and `readBaseline` wrong-schema error paths assert
  quote/cap.
- **Integration/regression:** `npm run i18n:check`, existing i18n catalog
  tests, `test/render/render-modules.test.ts` import pin, all `test/docs/`
  guards, full unit suite, characterization/golden/chunks pins, package
  parity, e2e browser matrix. No test is deleted, skipped, loosened or newly
  given a suppression. Focused RED run must fail on the new assertions for the
  intended missing behavior before implementation; record `red-run.md`.

### D5 — Risks, rollback and migration

- **Risk: code-point vs grapheme confusion.** Mitigation: specs/docs explicitly
  state code points, not grapheme clusters; tests pin combining/ZWJ split is
  valid and no lone surrogate/U+FFFD ever appears.
- **Risk: email default byte pins drift accidentally.** Mitigation: ASCII
  exact/over paths produce identical strings; verify all email SHA pins and
  wrap tests stay green without edits; only hostile astral names change.
- **Risk: unsupported-locale CLI/API messages break exact tests or consumers.**
  Mitigation: preserve `Unsupported locale "fr". Supported locales: en, de.`
  and long-ASCII behavior; only control/bidi/whitespace-hostile tags change;
  add CLI assertion and run `cli-locale`/`cli-plan`/`cli-options` tests.
- **Risk: parity pins re-pinned without measurement or ceilings raised.**
  Mitigation: measure pre/post bundles, validate diff fields, standard +2%
  only, never manual ceiling bump; stop if declarations/report/compat move.
- **Risk: docs guards or stale claims.** Mitigation: update the enumerated
  current-doc claims and add docs guard; run all docs tests.
- **Risk: other unlisted code-unit slice sites remain.** Mitigation: recorded
  in proposal/design/evidence as out-of-scope follow-up candidates; no claim
  that every slice in the repo is converted. User may decide to add a follow-up
  issue/row.
- **Rollback:** revert the four source edits, test additions/helper,
  parity fixture/test pins, docs/backlog/changelog/DROP-IN edits together; no
  persisted data, schema, history, baseline or file format changes, so outputs
  revert to 0.11.1 behavior. No migration required; existing reports, emails,
  history and baselines remain readable.
- **Open questions (maintainer approval):** (1) spec/behavior approval for
  B-101..B-103, including hostile-tag error byte changes and code-point (not
  grapheme) semantics; no production code before approval. (2) Whether the
  unlisted slice sites (`src/cli/execute.ts:241`, `src/input/junit.ts:82-84`,
  `src/render/ci.ts:38-40`, `src/render/scenarios.ts:97-116`) should get a
  separate follow-up backlog issue; this change leaves them untouched.
  (3) No remote tracking issue exists; optional IR/remote issue later.

## Acceptance Criteria

- **AC1 — B-101 email names code-point safe.** `src/email.ts:58-60` uses
  `truncateCodePoints` at 200/199 code points, and feature names, scenario
  names and report basenames hit the same cap. New `test/email/email.test.ts`
  assertions prove: exact 200 code points (ASCII and 200 emoji) unchanged no
  ellipsis; 198 ASCII + emoji + `zz` renders `198 ASCII + emoji + …` with no
  lone surrogate/U+FFFD; 199 ASCII + emoji cuts before the emoji; 200 emoji +
  tail renders 199 emoji + `…`; existing ASCII test (`:313-344`) stays green
  unchanged. Default email pins unchanged.
- **AC2 — B-102 locale tag sanitized.** `src/render/i18n.ts` has no local
  `ANSI_ESCAPE` regex or control loop; `cleanTag` calls
  `sanitizeSingleLineText` and `truncateCodePoints(clean, 40)` with `(empty)`.
  Tests prove `fr\u009B31m\u202EX` -> `frX`, 7/8-bit OSC and CSI, C0/C1/DEL,
  bidi set, CR/LF/U+2028/U+2029 and whitespace trim are handled, one-line
  output, exact 40 code points unchanged, over 40 cut without ellipsis or split
  surrogate, no lone surrogate/U+FFFD, and ordinary ASCII `fr` error bytes
  unchanged via API and CLI.
- **AC3 — B-103 triage/cleanTag/excerpt code-point caps.** `src/render/triage.ts:65-68`
  and `src/text.ts:53-54` use `truncateCodePoints` at 120 and 40 code points;
  `cleanTag` uses 40 code points. Tests prove exact caps unchanged/no ellipsis
  (triage/excerpt), over caps give first 120/40 code points + `…` (triage/
  excerpt), 119 `a` + emoji boundary and 39 `a` + emoji + `zz` boundary keep
  the pair whole with no lone surrogate/U+FFFD, combining-mark boundary is
  valid, empty/missing excerpt behavior is unchanged, and `historyWindow`/
  `readBaseline` errors use the capped quoted excerpt.
- **AC4 — Spec deltas and exact semantics.** `openspec/changes/text-bounds-consistency/specs/{email-summary,localisation,report-rendering,cli-api}/spec.md`
  exist with full MODIFIED/ADDED requirement content per the config rules;
  `openspec validate text-bounds-consistency --strict --no-interactive` exits 0
  with zero warnings; exact code-point/ellipsis/no-split/grapheme semantics are
  stated for all four surfaces.
- **AC5 — Existing output/pins unchanged.** All existing report
  characterization (9 fixtures + 10 options + Trends), golden snapshots, chunk
  option hashes, report parity SHA `eba3e404…`, email byte/SHA pins (listed in
  D3), summary/CI/history/manifest/index/PDF/capabilities/help/version bytes,
  catalogs, `CLIENT_SCRIPT`/`REPORT_CSS` hashes, public/declaration hashes and
  counts stay equal to the measured pre-change baseline; only hostile-input
  cases listed in D3 change. Any other byte change stops the change.
- **AC6 — Parity re-pin measured only.** `npm run build` and
  `npm run parity:update -- "--baseline=text-bounds-consistency over …"`
  update only the baseline label and measured `dist/cli.js`/`dist/index.js`
  sizes/standard ceilings; compat, report SHA, declarations, counts, entries
  and public hashes stay equal; `parity.json` diff is recorded. Exact
  `test/tooling/build-parity.test.ts` and
  `test/report/display-uri-hardening-s9.test.ts` values match measured sizes
  and ceilings; `display-uri-hardening-s9.test.ts` stays 2,069 lines; all
  parity/package tests green.
- **AC7 — Docs/backlog current and guards green.** The docs changes in the
  scope table are applied with exact code-point semantics, B-101/B-102/B-103
  are moved to Resolved in `docs/BACKLOG.md` with evidence links, the
  `[Unreleased]` changelog entry is added, new docs guard passes, and all
  existing docs tests pass without weakening.
- **AC8 — Gate, host validation and reviews green.** `npm run hygiene`,
  `npm run check`, `npm run test:e2e` (Chromium, Firefox, WebKit at 320/390/
  768/1024/1440 px plus 320 px at 200 % text) and `npm run package:check` are
  green on the final tree; relevant five-row host validation in
  `docs/DROP-IN-VALIDATION.md` is recorded (or a written coordinator-approved
  exception if all host output bytes are unchanged); blind SCR, CR, DAR, STR
  plus SEC and ILA reviews are PASS after any fixer rounds; no new dependency,
  option, flag, catalog key, schema or public API change; no archive/tag/stage/
  publish.

## Verification Plan

1. **TDD-Red (tests only):** add helper and tests listed above; run focused
   Vitest and record RED failures with exact observed pre-fix behavior
   (`red-run.md`): email 198 ASCII + emoji + `zz` contains lone surrogate /
   200 emoji truncated; `fr\u009B31m\u202EX` keeps C1/bidi; triage exact/boundary
   cuts pair; `excerpt` returns `\ud83d` escape; CLI locale stderr leaks C1/
   bidi; update `render-modules` import pin; baseline/characterization/email
   pins green before code.
2. **Implementer:** apply the four source edits in D1/D2; run focused suites
   and confirm new tests green without changing new assertions; confirm existing
   ASCII tests, email pins, report/golden pins unchanged.
3. **Pins/parity:** record pre-change baseline and post-change bundle sizes;
   run `npm run build`; `npm run parity:update` via npm with label; inspect
   `parity.json` diff allowed fields; update only measured pins and current
   bundle notes; verify `test/tooling/build-parity.test.ts`,
   `test/report/display-uri-hardening-s9.test.ts`, `test/pdf/pdf-size-warning-api.test.ts`
   and invariants (`eba3e404…`, `49016604…`, counts, compat, client/CSS hashes).
4. **Docs/docs guards:** apply docs/backlog/changelog updates; run
   `npx vitest run test/docs` and `npm run format:check`.
5. **Pre-review gate (foreground):** `npm run hygiene`, `npm run check`,
   `npm run test:e2e`, `npm run package:check` all green; record commands,
   counts, timings, hash invariants and measured bundle deltas in
   `gate-evidence.md`.
6. **Host validation / CMP:** run relevant rows in
   `docs/DROP-IN-VALIDATION.md` for email/report/CLI error surfaces across the
   five pinned host rows (record host, pin, result; outputs expected unchanged
   for existing host inputs); append dated section. CMP not triggered (no new
   report feature/parity claim; record rationale) or run if coordinator asks.
7. **Reviews:** blind SCR, CR, DAR, STR, SEC, ILA over spec delta and diff
   (`review-evidence.md`); PCA not triggered unless bundle delta outside ±500 B
   or change counter reaches three; any failing finding goes to a separate
   fixer, then re-run focused tests and the full gate.
8. **Explicit final full gate and handover:** after all fixes run
   `npm run hygiene`, `npm run check`, `npm run test:e2e`,
   `npm run package:check` and `openspec validate text-bounds-consistency --strict --no-interactive`
   in the foreground; record results in `gate-evidence.md`; commit only after
   that gate per coordinator direction, with explicit path staging,
   conventional prefix referencing B-101/B-102/B-103/change, no
   `Co-authored-by`, never push/archive/tag/stage/publish; workers do not
   archive or close.
