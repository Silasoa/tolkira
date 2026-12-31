# Tasks

Sequence: this change (#42) is last in the agreed 0.10.0 order:
`ci-browser-matrix` (#46) -> `container-install-smoke` (#45) ->
`seam-template-doc-wording` (docs-only, independent, any time) ->
`email-metadata` -> `opt-in-path-redaction` -> `strip-ansi-cr-fast-path` ->
`incident-panel-density` (#43) -> `report-filter-print-polish` (#42, this
change). Never run parity/report-pin-changing changes concurrently. The
pre-change baseline is the tree measured after #43 at implementation start;
0.9.2 values are historical/indicative only.

Planning contract only until maintainer approval and PIR/DXR review. Workers
never commit to `main` during planning, never post/push/close/archive/tag/stage
or publish from this change without coordinator direction, and never add
`Co-authored-by`, model names or secrets. UI/report copy, code, comments, tests,
docs and commits are English.

Execution discipline: one vertical slice at a time in a TDD pair (TDD-Red
writes failing acceptance/edge tests from this spec, then Implementer makes
them green without weakening, skipping or deleting a Red test and adds missing
tests). Every slice ends with a working end-to-end change and a local commit
using explicit path staging after `npm run hygiene`. No new dependencies; no
refactors; no incident-panel (#43) work. No task edits `openspec/specs/**` or
archives this change; the coordinator handles archive after approval.

Single-owner / sequential-only files: `src/i18n/locales/*.json`,
`src/i18n/catalogs.ts` (generated), `src/render/client-bundle.ts` (generated),
`src/render/styles.ts` (generated), `src/render/report-client.ts`,
`src/render/report.ts`, `src/render/report.css`, `src/render/format.ts`,
`test/helpers/asset-pins.ts`, `test/fixtures/build/parity.json`,
`test/tooling/build-parity.test.ts`, `test/report/display-uri-hardening-s9.test.ts`
and the report-hash pin files listed in 5.1. Never run two writers on these at
once.

## 1. Pre-implementation evidence and baseline

- [x] 1.1 Record the measured pre-change baseline in
  `openspec/changes/report-filter-print-polish/baseline-evidence.md` (max 2 h):
  verify the branch/HEAD at implementation time after `incident-panel-density`
  (#43) has landed (record the exact starting commit; `0883aae` is historical)
  and the clean tree; record the measured `REPORT_CSS` bytes/SHA, measured
  `CLIENT_SCRIPT` bytes/SHA, measured `BASELINE_SCRIPT`/`BASELINE_CSS` sizes,
  and `test/fixtures/build/parity.json` values (`report.sha256`, bundle
  `preChangeBytes`/`ceilingBytes`, declaration manifest hash, public hashes,
  dist/tarball/declaration counts) as measured on that post-#43 tree. 0.9.2
  values are historical/indicative only and must not be copied as normative
  literals. Verify `git diff --exit-code -- src test scripts package.json
  package-lock.json` is empty at spec handoff.
- [x] 1.2 Run PIR + DXR review over `proposal.md`, these spec deltas and
  `design.md`; record findings/resolutions and explicit maintainer spec
  approval in `openspec/changes/report-filter-print-polish/pir-dxr-evidence.md`
  (max 2 h). Blockers return to spec before any code. Do not change #42 labels
  or implementation scope before approval.

## 2. Slice A — Tag filter long-label readability (B-070)

- [x] 2.1 RED (TDD-Red; max 2 h): extend
  `test/e2e/tags.spec.ts` with a 320 px/200 % text test on the existing
  `wideInput`/`LONG_TAG` fixture:
  - select `LONG_TAG` via the control and separately restore it with
    `?tag=${encodeURIComponent(LONG_TAG)}`; assert no document horizontal
    overflow (`scrollWidth - innerWidth <= 1`), the `select[data-tag-filter]`
    bounding box stays within the viewport, `inputValue` is the full tag,
    `title` equals the full tag, URL `?tag=` keeps the full tag, option values
    are unchanged, and the accessible name remains the localized tag label;
  - change to a shorter tag, then clear: `title` tracks each selection and is
    empty when no tag is active;
  - keep/verify keyboard focus and native select use; test all three projects
    through the normal Playwright project config, no skip.
  Also extend `test/render/render-tags.test.ts` only where needed to pin the
  unchanged option set/URL behavior. Run focused test to confirm it fails on
  the pre-change tree and record the RED result.
- [x] 2.2 GREEN (Implementer; max 2 h): in `src/render/report-client.ts` set
  `tagFilter.title = state.tag` in `syncUrl()` before `history.replaceState`,
  so change, restore, clear and filter resets stay in sync. Keep the server
  `<select data-tag-filter>` markup, label, options and `?tag=` serialization
  unchanged; make no tag-filter CSS/catalog change. To stay under the unchanged
  17,500 B client cap, use behavior-preserving compaction in the same
  tag-filter path: `[...tagFilter.options].map(...)`, chained restore assignment
  (`state.tag = tagFilter.value = parsed.tag`), and inline
  `serializeUrlState` into `history.replaceState?.(...)`. Run
  `npm run assets` (regenerates `src/render/client-bundle.ts`), verify
  `CLIENT_SCRIPT.length < 17_500` and record the measured size relative to the
  measured pre-change client baseline at implementation time (expected ~17,490
  B vs expected unchanged 17,492 B post-#43 baseline; verify) with no
  cap/guard change; run focused tag/render/client tests and the 320 px/200 % e2e
  test green.
- [x] 2.3 Commit slice locally after `npm run hygiene`: stage only
  `src/render/report-client.ts`, generated `src/render/client-bundle.ts`, and
  tag tests, conventional message (e.g. `fix(report): expose active tag title
  without changing tag state (change: report-filter-print-polish)`); no push.

## 3. Slice B — Slowest row print integrity

- [x] 3.1 RED (TDD-Red; max 2 h):
  - extend `test/render/render-print.test.ts`: assert the `@media print`
    `break-inside: avoid` selector list contains `.slowestItem` and does not
    add `.triageItem`; assert no screen rule styles `.slowestItem` (screen
    layout unchanged);
  - extend `test/render/slowest-s14.test.ts` / `test/cli/slowest-cli-s14.test.ts`
    markup assertions: slowest `<li>` carries `triageItem slowestItem`; ordinary
    triage rows still only `triageItem`; no-flag output has no `slowestItem`;
  - extend `test/e2e/slowest.spec.ts` print-media test: for every slowest row,
    computed `breakInside === 'avoid'` in print media; for an ordinary triage
    row, computed `breakInside === 'auto'`; assert screen media has default
    break behavior and 320 px/200 % panel layout unchanged. Confirm RED on
    pre-change tree.
- [x] 3.2 GREEN (Implementer; max 2 h): add `slowestItem` to the slowest list
  item class in `src/render/report.ts` `renderSlowestPanel()` and append
  `.slowestItem` to the existing print `break-inside: avoid` rule in
  `src/render/report.css` (no new screen rule). Run `npm run assets` to
  regenerate `src/render/styles.ts`; record the measured `REPORT_CSS` size/hash
  delta against the measured pre-change baseline at implementation time
  (expected +13 B for `.slowestItem` plus the Slice C count-container
  `overflow-wrap` selector addition; 0.9.2 baseline indicative 46,074 B) and
  verify `BASELINE_CSS` equals the measured baseline. Run focused
  slowest/print/responsive tests green. Add/keep a Chromium-only PDF smoke with
  `--slowest` (extend `test/e2e/helpers.ts` `writePdf` only if needed)
  confirming the PDF contains the slowest section; print-media computed style
  is the row-split assertion.
- [x] 3.3 Commit slice locally after `npm run hygiene`: stage only render/CSS
  sources, generated `styles.ts`, focused tests; no push.

## 4. Slice C — Copy, units and English plurals

- [x] 4.1 RED (TDD-Red; max 2 h):
  - catalog copy tests: pin `details.matrixHint` en/de exact new strings and
    old English absence; `format.megabytes` `{count} MiB` en/de and updated
    English description; `triage.lead` en exact ICU plural message and
    decision table `(need,total)` = `(1,1)`, `(1,2)`, `(2,2)`, `(2,3)`;
    `format.passedOfAttempted` en exact message and table `(passed,attempted)`
    = `(0,1)`, `(1,1)`, `(1,2)`, `(2,2)`; German values unchanged for both
    plural keys; no key/placeholder changes and `client.*` count stays 21;
  - report tests: update existing singular assertions
    (`render-empty-run.test.ts`, `render-triage.test.ts`,
    `input/featureless-messages-s8.test.ts`, `render-numbers.test.ts`, e2e
    `empty-runs.spec.ts`) and add `render-counts.test.ts` singular ratio case;
    update `test/render/render-report.test.ts:214` old
    `Executed scenarios only.` assertion to the new reported-results hint;
    update `size-diagnostics.test.ts`, `render-chunks.test.ts` and e2e
    `size-diagnostics.spec.ts` report rows to `MiB` (`1048576 bytes (1.0 MiB)`,
    German `1.048.576 Byte (1,0 MiB)`, below-1-MiB exact bytes unchanged),
    leaving CLI warning `MB` tests untouched;
  - count-label tests: add 320 px/200 % e2e assertions (existing responsive or
    new case) that `1 failed`/`1 skipped` in feature row, triage row, source
    card and count pill keep number+label on one line (Range/rect check) with
    no page overflow; German `1 Fehlgeschlagen` keeps `1` with the label's
    first line while the label wraps inside itself without overflow in every
    count container (`.counts`, `.featureCounts`, `.sourceCounts`,
    `.triageCounts`); add a CSS unit assertion that the shared
    `overflow-wrap:anywhere` rule covers `.counts`, `.featureCounts` and
    `.sourceCounts` (and `.triageCounts`); update unit HTML expectations for
    NBSP in `render-triage`, `render-empty-run`, `render-counts`,
    `render-feature-matrix`, `render-source-strip`, `render-numbers`; confirm
    RED.
- [x] 4.2 GREEN (Implementer; max 2 h):
  - edit `src/i18n/locales/en.json` and `de.json` only with the exact values in
    `design.md` D3/D4/D5; run `npm run assets` to regenerate
    `src/i18n/catalogs.ts`; run `npm run i18n:check`;
  - in `src/render/format.ts` change `attentionCounts()` to join
    count+label with `\u00a0`, `countPills()` to use `\u00a0` after `</b>`,
    and update the `sizeLabel`/`MIB` comment to `MiB`; keep binary division,
    1 MiB threshold, one-decimal formatting, NBSP unit join, exact-byte row
    and CLI warning code untouched;
  - in `src/render/report.css` add `.counts`, `.featureCounts` and
    `.sourceCounts` to an `overflow-wrap:anywhere` rule (grouped with
    `.triageCounts` or in a grouped selector) so count containers can wrap long
    localized labels; keep tokens, contrast and existing rules unchanged; run
    `npm run assets` to regenerate `src/render/styles.ts`;
  - run focused render/i18n/CLI tests green; verify `src/render/client-bundle.ts`
    is unchanged by `npm run assets` (no client catalog).
- [x] 4.3 Commit slice locally after `npm run hygiene`: stage catalogs,
  format source, focused tests; no push.

## 5. Intentional byte/pin re-pin and docs

- [x] 5.1 Asset and report hash re-pin (Implementer; max 2 h): after slices A–C
  and `npm run assets`, run `npm run build` and record all measured delta
  causes against the measured pre-change baseline at implementation time
  (post-#43 tree; 0.9.2 literals are historical/indicative only). Update in one
  inspected step:
  - `test/helpers/asset-pins.ts`: re-pin `REPORT_CSS_SHA256` (measured size
    includes `.slowestItem` print selector and count-container `overflow-wrap`
    rule; record bytes/delta against measured baseline) and
    `CLIENT_SCRIPT_SHA256` (measured build, expected ~17,490 B relative to
    expected 17,492 B baseline, still `<17,500 B`);
  - `test/render/render-characterization.test.ts`: re-pin the 9 fixture rows,
    the default two-run Trends row and the 10 option-variant rows (20 hashes);
    keep the summary-minus-example hash equal to the measured baseline; confirm
    every diff cause;
  - `test/fixtures/render-golden/minimal.html` and
    `attachments-presentation.html`: regenerate with
    `npx vitest run -u test/render/render-golden.test.ts` after inspecting
    the diff; no manual/other fixture edits (the two goldens are regenerated
    per the task above only);
  - `test/render/slowest-s14.test.ts` `PLAIN_REPORT_SHA256`,
    `test/cli/slowest-cli-s14.test.ts` `PLAIN_CLI_REPORT_SHA256`,
    `test/cli/pdf-format-cli-s17.test.ts` and
    `test/cli/pdf-header-cli-s18.test.ts` `DEFAULT_REPORT_SHA256`,
    `test/render/third-party-notice.test.ts` static report hash,
    `test/cli/logo-bounded-read-s7.test.ts` logo report hash and
    `test/report/s28-ci-url-parity.test.ts` three default HTML hashes;
  - keep unchanged relative to the measured pre-change baseline and verify:
    public declaration hashes (`dist/index.d.ts`, compat `.d.ts`/`.d.cts`),
    internal declaration hashes/manifest and counts, summary/CI/email/history/
    manifest/capabilities/help/version pins, static incident fragment, locale
    shell CSS, `BASELINE_CSS`/`BASELINE_SCRIPT` and summary-minus-example.
- [x] 5.2 Guarded parity update (Implementer; max 2 h): before running
  `npm run parity:update`, record the measured pre-change baseline (after #43):
  current `publicDeclarationHashes`, `declarationManifest.sha256`,
  `declarationCount`, `distEntries`/`tarballEntries` lengths and old
  `report.sha256`. Run
  `npm run parity:update -- "--baseline=report-filter-print-polish over incident density on 0.9.2 release on 0.9.1 on 0.9.0 baseline 2b57000"`
  (always via `npm run`, never direct `node scripts/update-build-parity.mjs`
  on Windows; keep the `2b57000`/`0.9.0` tokens). Diff `parity.json`: only
  `report.sha256`, bundle `preChangeBytes`/`ceilingBytes` and the `baseline`
  label may change; declarations/counts/public hashes must equal the measured
  pre-change baseline; if not, stop and report. Update
  `test/tooling/build-parity.test.ts` `EXPECTED_REPORT_SHA256` and
  `expectedPreChangeBytes` (leave `EXPECTED_MANIFEST_SHA256`,
  `EXPECTED_PUBLIC_HASHES`, counts equal to measured baseline) and
  `test/report/display-uri-hardening-s9.test.ts` report prefix and bundle
  ceilings (keep declaration manifest/public/`display-path` prefixes equal to
  measured baseline). Verify no old report-hash/ceiling assertions remain in
  those files; run
  `npx vitest run test/tooling/build-parity.test.ts
  test/report/display-uri-hardening-s9.test.ts test/tooling/report-surfaces.test.ts`
  green.
- [x] 5.3 Documentation and backlog (Implementer/DAR; max 2 h):
  - `docs/I18N.md`: update `format.megabytes` notes to MiB/binary 1 MiB and
    unchanged CLI MB wording; document `triage.lead`/`format.passedOfAttempted`
    English plural agreement, German unchanged, `details.matrixHint` copy and
    NBSP count-label separator in code; no new key/table row needed beyond
    clarifications; run i18n docs/catalog tests.
  - `docs/LIMITATIONS.md`: update Browser and accessibility coverage row
    (B-070 resolved via native `<select>` full active tag `title`/value with
    320 px/200 % no-overflow assertion; remove the deferred caveat), Slowest
    scenarios panel row (slowest rows `.slowestItem`/print `break-inside:
    avoid`; ordinary triage unchanged), Print and PDF row (slowest rows stay
    whole), and any stale report-size unit wording; keep CLI MB rows accurate.
  - `docs/PRODUCT.md`: mention report size MiB, slowest-row print integrity
    and tag-filter readability in the relevant Print/Tag overview/Print
    scope bullets without over-promising.
  - `docs/ARCHITECTURE.md`: update `src/render` module notes for tag title
    sync/client compaction and `CLIENT_SCRIPT` measured size/hash, slowest
    `.slowestItem` print rule, count-container `overflow-wrap` rule and
    `REPORT_CSS` measured size/hash, `format.ts` NBSP count labels and MiB
    unit, new characterization/pin values; keep historical notes factual.
  - `DESIGN.md`: update recorded `CLIENT_SCRIPT`/`REPORT_CSS` sizes/facts and
    count-label/overflow-wrap/MiB notes to the measured values relative to the
    measured pre-change baseline.
  - `docs/BACKLOG.md`: remove/move B-070 to Resolved with change reference;
    remove resolved triggers `Details matrix caption`, `MB label for 1024²
    units`, `English singular grammar in triage/health` and `Slowest row print
    breaks` from open/trigger lists and add resolved entries naming this
    change; do not rewrite historical dated quotes.
  - `docs/CHANGELOG.md` `[Unreleased]` entry only if the coordinator asks for
    it in the release-prep task; do not bump version/tag.
  - Run docs tests (`npx vitest run test/docs/` and any docs guard suites
    affected) and `npm run format:check`.
- [x] 5.4 Commit re-pin/docs locally after `npm run hygiene`; stage explicit
  files including `test/fixtures/build/parity.json`, generated files and docs;
  no push.

## 6. Evidence, gate and reviews

- [x] 6.1 Full local gate (max 2 h): run `npm run hygiene`, `npm run check`,
  `npm run test:e2e` (Chromium, Firefox, WebKit; 320/390/768/1024/1440 px plus
  320 px at 200 % text) and `npm run package:check`; record command results,
  measured pre-change and post-change `REPORT_CSS`/`CLIENT_SCRIPT` bytes and
  SHA-256, new parity report hash/bundle baselines/ceilings, golden/
  characterization summary and all intentional pin diffs in
  `openspec/changes/report-filter-print-polish/gate-evidence.md`.
- [x] 6.2 DROP-IN validation (max 2 h): because the report shell, print and PDF
  paths change, run the required five pinned host rows from
  `docs/DROP-IN-VALIDATION.md` (or record the protocol-permitted written
  exception in the change evidence) and record host, pin and result in
  `docs/DROP-IN-VALIDATION.md`/change evidence; compare report deltas and
  confirm summary/CI/email unchanged; no committed host screenshots/artifacts.
- [x] 6.3 Independent review set (coordinator; max 2 h): spawn blind reviewers
  over spec+diff: SCR, CR, DAR, STR plus triggered UXR (320 px/200 % and
  print), ILA (en/de copy/plurals/MiB), CMP (user-facing report parity/vision),
  SEC (inline script/CSP/title safety) and PCA (byte budgets if triggered).
  Record findings/verdicts and fixes in
  `openspec/changes/report-filter-print-polish/review-evidence.md`; a separate
  fixer resolves blockers; every finding is fixed, filed or recorded in
  `docs/BACKLOG.md`. Re-run affected checks after fixes.
- [x] 6.4 Final verification and handover (coordinator; max 1 h): confirm
  `openspec validate report-filter-print-polish --strict` has zero warnings,
  `npm run hygiene` and `npm run check` and `npm run test:e2e` and
  `npm run package:check` are green, no guard/pin/cap was weakened, public
  declarations and machine outputs are byte-identical, and no `#43` or
  dependency/refactor scope crept in. Prepare PR/approval packet; never
  close #42, archive, tag, stage or publish without explicit user approval.
