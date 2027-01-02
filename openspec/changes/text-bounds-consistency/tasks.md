# Tasks — text-bounds-consistency

Estimate: 8-9 h total (baseline/contract + PIR/DXR + approval ≈ 2 h, TDD-Red ≈
1.5-2 h, implementer ≈ 1 h, parity/pins/docs ≈ 1.5 h, pre-review gate ≈ 1 h,
reviews/fixer ≈ 1-2 h, final full gate/host/handover ≈ 1 h), two workers (TDD
pair), no new dependency, no new fixture/golden. Commit only after the final
full gate is green and only per coordinator direction; never push, archive,
tag, stage or publish. Code, comments, tests, docs and commits are English.

Execution discipline: one vertical slice in a TDD pair (TDD-Red writes failing
acceptance/edge tests from this spec, then Implementer makes them green without
weakening, skipping or deleting a Red test and adds missing tests). Single
writer per source file and for shared parity/pin/docs files; do not run two
workers on the same file. No production code before maintainer spec approval.
No refactors outside the four source sites; no report markup/CSS/client,
option, catalog, schema, flag or dependency change. `openspec/changes/` stays
single-writer; coordinator commits after all workers finish and handles any
later archive.

## 1. Contract, baseline, PIR/DXR and approval

- [ ] 1.1 (max 2 h) Record the measured pre-change baseline at the actual
  implementation base in `openspec/changes/text-bounds-consistency/baseline-evidence.md`:
  commit/clean tree, exact source line counts (`src/email.ts` 332,
  `src/render/i18n.ts` 211, `src/render/triage.ts` 169, `src/text.ts` 278 at
  `7c7eb99`; re-measure), `test/fixtures/build/parity.json` values (baseline
  label, manifest `49016604…`, public hashes, counts 92/108/85/89, report SHA
  `eba3e404…`, bundles `dist/cli.js` 517,728 B / ceiling 528,082 B,
  `dist/index.js` 441,660 B / ceiling 450,493 B, compat 18,761/300 B under
  19,136/306 B), report/email/golden/characterization/chunk/client/CSS/catalog
  hash values and the documented hostile-input reproduction expectations (source
  inspection/probes in `design.md` Context). Verify clean tree and no
  production/test edits yet. State no remote tracking issue exists (local B-101,
  B-102, B-103); optional IR/issue later.
- [ ] 1.2 (max 2 h) Finish/verify `proposal.md`, `design.md`, these tasks, spec
  deltas and `README.md`; confirm every AC1-AC8 is testable and the exact
  file-level scope/line references are accurate at the base. Run
  `openspec validate text-bounds-consistency --strict --no-interactive`; it
  must exit 0 with zero warnings.
- [ ] 1.3 (max 2 h) Run PIR + DXR as two blind parallel reviewers over
  `proposal.md`, `design.md`, spec deltas and tests plan; record verdicts and
  resolutions in `openspec/changes/text-bounds-consistency/pir-dxr-evidence.md`.
  PIR checks parity/no over-promise/edges and that B-101..B-103 is one coherent
  change; DXR checks CLI/API/CI/email/report integration, exact specs and pins,
  grapheme-vs-code-point expectation, and that default output pins stay
  unchanged. Blockers return to the spec before code.
- [ ] 1.4 (max 1 h) Coordinator presents the behavior-change spec for explicit
  maintainer approval (B-101..B-103; code-point caps and ellipses; hostile-tag
  error-byte change; grapheme split allowed; unlisted slice sites out of scope).
  Record approval or decision in `pir-dxr-evidence.md`. No production code
  before approval; if declined, stop and keep B-101..B-103 open.

## 2. TDD-Red (tests only, no production code)

- [ ] 2.1 (max 2 h) Add `test/helpers/text-bounds-helpers.ts` with
  `hasLoneSurrogate` and `codePointCount` (shared by new/extended tests).
- [ ] 2.2 (max 2 h) Extend `test/email/email.test.ts` after line 344 with the
  B-101 boundary test (keep existing ASCII test `:313-344` untouched):
  exact 200 ASCII and 200 emoji unchanged/no ellipsis; 198 ASCII + emoji + `zz`
  -> 198 ASCII + emoji + `…`; 199 ASCII + emoji cut before pair; 200 emoji +
  tail -> 199 emoji + `…`; feature, scenario and report basename cases;
  multi-code-point grapheme split allowed; no lone surrogate/U+FFFD. Use
  existing `plainText`/`buildSummary`/`buildScenario`.
- [ ] 2.3 (max 2 h) Extend `test/i18n/i18n.test.ts` after line 116 (keep
  existing test `:104-116` untouched): C1 CSI U+009B + U+202E ->
  `frX`; 7/8-bit OSC, C0/C1/DEL, bidi set, U+2028/U+2029 collapse, trim and
  `(empty)`; exact 40 code points (39 ASCII + emoji) unchanged no ellipsis;
  40 ASCII + emoji cut to 40 ASCII; no lone surrogate/U+FFFD; ordinary ASCII
  `fr`/empty/`zz-ZZ`/`de_AT!` exact error bytes.
- [ ] 2.4 (max 2 h) Extend `test/render/render-triage.test.ts` after the
  existing test at `:92-139` (keep it unchanged): exact 120 code points
  (119 `a` + emoji) unchanged no ellipsis; 119 `a` + emoji + `zz` -> 119 `a` +
  emoji + `…`; 120/121 ASCII; combining-mark/ZWJ boundary split valid/no lone
  surrogate; missing message omits `.triageReason`; empty first line adds no
  ellipsis; only first line used. Keep `test/render/incident-density.test.ts:421-465`
  unchanged.
- [ ] 2.5 (max 2 h) Extend `test/render/ansi.test.ts` with an `excerpt`
  describe (keep existing text-helper tests): exact 40 ASCII and 40 emoji
  unchanged; 41 ASCII -> 40 + `…`; 39 `a` + emoji + `zz` -> 39 `a` + emoji +
  `…`, no `\ud83d`/lone surrogate; combining mark split; number/object/oneLine
  behavior retained. Extend `test/history/history-window.test.ts` after `:291-298`
  for invalid limit with astral value; add one wrong-schema astral case in
  `test/baseline/baseline-reader.test.ts` near `:125-135`.
- [ ] 2.6 (max 2 h) Extend `test/cli/cli-locale.test.ts` after `:105` with the
  hostile locale tag CLI test (exit 2, no file, one-line stderr no raw
  C1/ESC/bidi/CR/LF, contains `Unsupported locale "frX". Supported locales: en, de.`);
  update `test/render/render-modules.test.ts:115-119` expected i18n import list
  to include `'../text.js'`; add `test/docs/text-bounds-docs.test.ts` for the
  planned doc claims/resolved backlog rows (make it fail pre-docs).
- [ ] 2.7 (max 1 h) Confirm focused RED failures are for the intended missing
  behavior (email surrogate/exact-emoji; locale C1/bidi/39 z+emoji; triage
  exact/boundary; excerpt 40-emoji/boundary; CLI leak; docs/resolved stale) and
  not setup/type errors. Run focused Vitest, `npx oxfmt --check`,
  `npx tsc --noEmit`, `npm run hygiene` (test-only diff, production clean);
  record commands/counts/pre-fix outputs in
  `openspec/changes/text-bounds-consistency/red-run.md`. Existing baseline
  pins (report characterization/golden/email SHA) must be green before code.
  Do not change existing pins yet.

## 3. Implementer (TDD-GREEN, four source files only)

- [ ] 3.1 (max 1 h) Implement D1/D2 exactly in `src/email.ts:58-60`
  (`clampText` uses `truncateCodePoints` at 200/199 code points; existing import
  line 12), `src/render/i18n.ts:1-38` (add
  `import { sanitizeSingleLineText, truncateCodePoints } from '../text.js';`,
  remove `ANSI_ESCAPE`, `cleanTag` uses `sanitizeSingleLineText` +
  `truncateCodePoints(clean, 40) || '(empty)'`),
  `src/render/triage.ts:3,65-68` (`truncateCodePoints(reasonFirstLine, 120)` +
  `…` only when cut), and `src/text.ts:53-54` (`excerpt` uses
  `truncateCodePoints(flat, 40)` + `…` only when cut). No other production
  edits.
- [ ] 3.2 (max 1 h) Make the new tests green without deleting/skipping/loosening
  any Red assertion; run focused suites (`test/email/email.test.ts`,
  `test/i18n/i18n.test.ts`, `test/render/render-triage.test.ts`,
  `test/render/ansi.test.ts`, `test/history/history-window.test.ts`,
  `test/baseline/baseline-reader.test.ts`, `test/cli/cli-locale.test.ts`,
  `test/render/render-modules.test.ts`) and confirm existing ASCII/email,
  report/golden/characterization pins stay unchanged. Record GREEN results.
- [ ] 3.3 (max 1 h) Run the touched existing suites (`test/email`,
  `test/i18n`, `test/render`, `test/history`, `test/baseline`,
  `test/cli/cli-locale.test.ts`, `test/cli/cli-plan*.test.ts`,
  `test/cli/cli-options-execute.test.ts`); confirm no assertion weakened and
  only expected hostile-input changes. Leave changes uncommitted for
  parity/docs sequencing per coordinator.

## 4. Pins, parity, docs and backlog

- [ ] 4.1 (max 2 h) Measure post-change bundles after `npm run build`:
  record `dist/cli.js`, `dist/index.js`, compat ESM/CJS, declaration
  manifest/public hashes/counts and report SHA; compare to baseline (compat,
  declarations, counts, report SHA expected equal; if not stop). Run
  `npm run parity:update -- "--baseline=text-bounds-consistency over 0.11.1 release on feature-layout-planner over message-format-leaf over 0.11.0 release on email-default-wrap over tagged-pdf over pdf-os-sandbox over pdf-size-warning over pdf-footer-text over pdf-paper custom paper on 0.10.0 release on 0.9.0 baseline 2b57000"`
  through npm (adapt only actual base label; preserve `0.9.0`/`2b57000` and
  0.11.1 tokens). Inspect `test/fixtures/build/parity.json` diff: only baseline
  label and measured `dist/cli.js`/`dist/index.js` `preChangeBytes`/standard
  `ceilings` may move; diagnose per-bundle delta (record ±500 B diagnostic
  trigger and >2 % stop). Update
  `test/tooling/build-parity.test.ts:179-183,211-222` measured values/comment
  and `test/report/display-uri-hardening-s9.test.ts:1937-1938` measured ceilings
  only, keeping that file at exactly 2,069 lines; do not touch
  `test/pdf/pdf-size-warning-api.test.ts:199` manifest hash if equal (stop if
  it moved). Record measurements/pin diffs in `gate-evidence.md`.
- [ ] 4.2 (max 2 h) Apply docs/backlog per `design.md` scope:
  `docs/EMAIL.md:263-264,376`; `docs/I18N.md:19-34`;
  `docs/LIMITATIONS.md:39,46`; `docs/ARCHITECTURE.md:337-340,358-367,562-569,747-748`;
  `docs/AGENT-INTERFACE.md:637-638,971-981,1527-1531`; `DESIGN.md:131,233-234,407-414`;
  `docs/BACKLOG.md` (remove open B-101/B-102/B-103 rows at 44-46, add Resolved
  entries with evidence/archive links; preserve all other rows/history);
  `docs/CHANGELOG.md` `[Unreleased]` `### Fixed` entry (no version bump or
  release date); preserve all existing docs-guard phrases/links. Do not rewrite
  archived evidence, released changelog sections or `docs/research/**`.
- [ ] 4.3 (max 1 h) Run `npx vitest run test/docs`, focused docs guards and
  `npm run format:check`; ensure new `test/docs/text-bounds-docs.test.ts` passes
  and existing docs tests pass without weakening. Update B-101..B-103 evidence
  only after final gate in change `gate-evidence.md`.

## 5. Pre-review gate and host validation

- [ ] 5.1 (max 2 h) Foreground pre-review gate: run `npm run hygiene`,
  `npm run check` (i18n check/assets/typecheck/lint/knip/format/build/coverage),
  `npm run test:e2e` (Chromium, Firefox, WebKit at standard viewports incl.
  320 px/200 % text) and `npm run package:check`. Confirm goldens,
  characterization/chunk/email/other pins unchanged, measured parity values,
  no skipped new tests, no new suppression/dependency. Record results and
  coverage/bundle measurements in `openspec/changes/text-bounds-consistency/gate-evidence.md`.
- [ ] 5.2 (max 1 h) Run the relevant rows in `docs/DROP-IN-VALIDATION.md` for
  the email/report-shell/CLI-error surfaces across the five pinned host rows
  (record host pins, commands, results, and byte outcomes; existing host inputs
  expected byte-identical). Append a dated `docs/DROP-IN-VALIDATION.md` section
  with host/pin/result and no local paths; if all host outputs are byte-identical
  and the coordinator accepts a narrower exception, record that written reason
  in gate evidence instead. Do not skip silently.
- [ ] 5.3 (max 1 h) Run `openspec validate text-bounds-consistency --strict --no-interactive`
  and `openspec validate --specs`; confirm zero warnings/no new spec findings.

## 6. Blind reviews and fixer

- [ ] 6.1 (max 2 h) Coordinator spawns independent blind reviewers over spec
  deltas + diff (not implementer self-report): SCR, CR, DAR, STR required;
  SEC (control/bidi/HTML sanitization) and ILA (locale error path) triggered;
  UXR/CMP/PCA not triggered (record rationale: no markup/layout/CSS/feature/
  parity change; tiny pure helper edits; PCA only if bundle delta outside
  ±500 B or change counter reaches three). Record verdicts/findings in
  `openspec/changes/text-bounds-consistency/review-evidence.md`.
- [ ] 6.2 (max 2 h) Any failed finding goes to a separate fixer (not the
  implementer of record) or is filed/recorded per issue-tracker rules; fixer
  edits only within this change's approved scope, then focused tests and
  re-review until all engaged roles PASS. Every finding is fixed, filed or
  recorded with a trigger in `docs/BACKLOG.md`; never discard silently. Record
  fixer rounds/verdicts.

## 7. Explicit final full gate and handover

- [ ] 7.1 (max 2 h) After docs/parity/fixer changes are complete, run the
  explicit final full gate in the foreground: `npm run hygiene`,
  `npm run check`, `npm run test:e2e`, `npm run package:check` and
  `openspec validate text-bounds-consistency --strict --no-interactive`.
  Record all outputs, invariant hashes, final bundle sizes/ceilings and zero
  skipped new tests in `openspec/changes/text-bounds-consistency/gate-evidence.md`.
  Commit only after this gate is green, per coordinator instruction, with
  explicit path staging (source, tests, docs, `test/fixtures/build/parity.json`
  only if measured), conventional prefix referencing B-101/B-102/B-103 and
  `text-bounds-consistency`, no `Co-authored-by`, no model names, no secrets;
  never push.
- [ ] 7.2 (max 1 h) Handover: record gate results, measured bundle deltas,
  docs/backlog resolution, host-validation result, deferred follow-up
  candidates (the unlisted slice sites) and open decisions in change
  `gate-evidence.md`; coordinator commits/coordinates merge. Workers never
  archive, close, tag, stage, publish or bump version; release docs/release
  decision stay with coordinator/maintainer.

## Stop conditions

- No explicit maintainer spec approval for B-101..B-103 (including the
  hostile-tag error byte change and code-point-not-grapheme semantics) → stop
  before any production code.
- Any change outside the four production files (`src/email.ts`,
  `src/render/i18n.ts`, `src/render/triage.ts`, `src/text.ts`) or any new
  dependency/option/flag/catalog key/schema/public-export change → stop.
- Any default report/golden/characterization/chunk/email/summary/CI/history/
  manifest/index/PDF/capabilities/help/version/catalog/client/CSS pin changes
  without being an expected hostile-input case in `design.md` D3 → stop, do
  not re-pin.
- Any report/golden/email pin needs editing beyond measured parity bundle pins
  → stop; existing evidence/archived docs touched → stop.
- Any declaration manifest/public hash/count/report SHA/compat bundle changes
  unexpectedly in `parity.json`, a bundle delta exceeds 2 %, or a delta outside
  ±500 B is not diagnosed/recorded → stop/diagnose; never hand-raise ceilings;
  `display-uri-hardening-s9.test.ts` must stay 2,069 lines.
- A Red test is deleted, skipped or loosened; a new suppression directive,
  dependency or root allowlist entry is needed; a touched source file exceeds
  its hard budget → stop.
- Docs guards or existing tests fail for an unapproved wording change → fix
  wording to approved semantics without weakening guards; otherwise stop.
- A commit is attempted before the final full gate (task 7.1) is green, or any
  push/archive/tag/stage/publish/version bump is attempted → stop.
