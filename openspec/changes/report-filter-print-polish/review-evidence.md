# Review evidence — report-filter-print-polish (#42)

Date: 2026-12-31. Change `report-filter-print-polish`, tracking issue **GitHub
#42**. Branch `main`, final HEAD
`494f9b40e80a98f3f782c2e057930b6a8a3d99b8` (`494f9b4`, CSS wrap follow-up
after review fixer `249ead5`). Baseline pre-change commit
`4cc58ca3d5408482728ecb56a453cc64dcfa89a0` (`4cc58ca`, after #43). No model
names in files.

The implementation diff reviewed was `4cc58ca..2069b34`; review fixer `249ead5`
closed the initial blockers. The CSS wrap follow-up commit `494f9b4` closed the
one Linux Chromium `matrix-hint` failure and re-pinned the affected bytes and
docs. Measurements at `249ead5` (46,371 B CSS / `b14c9866…`, report
`2d977a76…`, bundles 511,657/521,890 and 438,861/447,638, goldens
75,055/79,365 B) and its failed CI run `52914482896` are **historical**;
current final values and the green CI on `494f9b4` are recorded below.

## Review inputs and outcome

Blind independent reviewers received the contract (`proposal.md`, `design.md`,
`tasks.md`, `specs/**`) and the implementation diff `4cc58ca..2069b34`.
Triggered reviewer set: SCR, CR, DAR, STR plus UXR, ILA, CMP, SEC and PCA.

- Initial review round: SCR and DAR initially failed; fixer `249ead5` fixed
  all blockers and SCR/DAR re-reviewed **PASS**.
- Delta re-review after CSS wrap fix `494f9b4`: **SCR PASS**, **CR PASS**; DAR
  returned **FAIL with one blocker only** because the untracked
  `review-evidence.md` still presented `249ead5` as final (unlabelled 46,371 /
  `b14c9866…` / `2d977a76…` / old bundles and declared CI failed/matrix-hint
  unresolved). DAR confirmed the code/docs changes in `494f9b4` are consistent
  and docs tests green; this file is corrected here. Final verdicts: **all
  PASS**.

## Role findings and dispositions

### SCR — Spec-Compliance

- Initial verdict: **FAIL**, 2 blockers:
  1. Filter-reset title clearing was untested on the `clearAllFilters()`
     hash-reveal path.
  2. The 320 px/200 % text `.matrixHint` e2e assertion was missing.
- Fixer `249ead5`:
  - added `test/e2e/tags.spec.ts:361` (filter-reset title clearing test): loads
    the long-tag fixture with `?tag=@scenario-tag-1#<long tag scenario
    anchor>`, waits for the `clearAllFilters()` hash-reveal reset, and asserts
    the select value/title are empty, `?tag=` is removed, and the target row is
    visible; runs on Chromium, Firefox and WebKit.
  - added focused `test/e2e/matrix-hint.spec.ts` (en/de Details hint at
    320 px/200 %): exact localized reported-results copy, visibility, bounds,
    wrapping within the container, no document horizontal overflow, zero
    console/page errors and zero non-file/data requests; runs on all three
    engines.
- Re-review: **PASS**; 34 focused docs/i18n tests passed and the new tests were
  verified as genuinely drift-catching.
- Delta re-review after `494f9b4`: **PASS** — the CSS `overflow-wrap:anywhere`
  fix satisfies the existing 320 px/200 % matrix-hint assertion without
  weakening it; `matrix-hint.spec.ts` passes on Chromium, Firefox and WebKit.

### CR — Code Review

- Verdict: **PASS**, no blockers.
- Deep verification recorded at `249ead5`: tag compaction equivalence via
  in-memory Chromium checks (13/13 checks including hostile tag values,
  `clearAllFilters()` and `replaceState` edge cases); in-memory esbuild/CSS
  outputs matched the committed assets; all 83 declaration hashes, manifest
  `13e5e7d1…` and counts 83/90/106 matched baseline; 20 characterization
  hashes, the two goldens and parity pins verified; binary math, NBSP, English
  plurals and CLI `MB` wording intact.
- Delta re-review after `494f9b4`: **PASS** — the `.matrixHint`
  `overflow-wrap:anywhere` addition at `src/render/report.css:392`, generated
  styles, re-pinned asset/characterization/golden/report/parity pins and docs
  are consistent; declarations/manifest/public hashes/counts remain unchanged
  and no guard or cap was weakened.
- Non-blocking notes accepted and recorded:
  - `test/e2e/count-labels.spec.ts` English `labelRects.length === 1`
    strengthening was not applied because cross-engine determinism at
    320 px/200 % text was not proven.
  - `src/render/format.ts` exported JSDoc still says `MB` deliberately to keep
    declaration-manifest/byte identity (the behavior and catalog use `MiB`).
  - Red-test corrections were justified: markup-specific slowest absence
    assertion, fixed-point `1048599` byte expectation, and `locate()` text-node
    boundary handling in `count-labels.spec.ts`.

### DAR — Documentation & Agent-Readability

- Initial verdict: **FAIL**, 3 blockers at `249ead5`:
  1. `docs/AGENT-INTERFACE.md:1011-1012` report-size row still said `MB`.
  2. `DESIGN.md:332-338` opening current-state sentence still showed
     `17,492 / 8 B / 7 B` instead of `17,490 / 10 B / 9 B`.
  3. `docs/COMPARISON.md:65-66` still showed `53,193 / 46,298` instead of
     measured `53,275 / 46,371` (the `249ead5` values; final CSS-fix values are
     `53,300 / 46,394`).
- Fixer `249ead5` corrected all three docs and updated the corresponding docs
  pin (`test/docs/incident-density-docs.test.ts`); re-review **PASS**;
  `npx vitest run test/docs` 18 files / 121 tests passed; historical `MB`
  quotes/JSDoc kept deliberately; I18N, DROP-IN and evidence precision fixes
  verified.
- Delta re-review after `494f9b4`: **FAIL with one blocker only** — the
  untracked `review-evidence.md` still presented the superseded `249ead5`
  measurements and failed CI as final. The `494f9b4` doc changes
  (`DESIGN.md`, `ARCHITECTURE.md`, `COMPARISON.md`, `LIMITATIONS.md`,
  `DROP-IN-VALIDATION.md`, docs pin and final values 53,300/46,394 / 46,394 B
  CSS / 511,680/521,913 + 438,884/447,661 / `72ef10f5…`) were confirmed
  consistent and docs tests green. This file now records the final state;
  blocker resolved.

### STR — Structure/Test-Health

- Verdict: **PASS**, no blockers.
- Notes disposition:
  - Evidence arithmetic typos were corrected by the fixer: `test/e2e/helpers.ts`
    is 511 lines = 111 over helper soft 400 / 89 under hard 600;
    `render-incident.test.ts` baseline 1,057 -> 1,059; `count-labels.spec.ts`
    final 348 lines (252 under soft / 652 under hard).
  - Over-soft advisories accepted: `slowest-s14.test.ts` 830 lines,
    `render-incident.test.ts` 1,059, `render-report.test.ts` 816,
    `e2e/helpers.ts` 511 (advisory; all under hard limits), and
    `featureless-messages-s8.test.ts` 1,243 at its unchanged allowlist ceiling.
  - Fixture 172 preserved: only three fixture files changed in the final
    cascade (`parity.json` + the two render-golden HTML files); DROP-IN
    past-change precedent accepted.

### UXR — UI/UX

- Verdict: **PASS**, no blockers.
- Notes disposition: count-label rect-length strengthening not applied
  (accepted with reason); keyboard tag assertion using focus + native select
  accepted; stale `MB` comments accepted for declaration parity; I18N NBSP
  clarification fixed; slowest whole-row `break-inside: avoid` is best-effort
  for a row taller than a page (accepted and recorded). The matrix-hint wrap
  fix closes the real 320 px/200 % overflow without changing copy.

### ILA — i18n/Localization

- Verdict: **PASS**, no blockers.
- `docs/AGENT-INTERFACE.md` `MB` fixed by DAR fixer; `format.ts`/`details.ts`
  comments deliberately remain `MB` accepted; i18n check 29 tests passed;
  232/232 keys in en/de; `client.*` 21 keys unchanged.

### CMP — Competitor/Parity

- Verdict: **PASS**, no blockers.
- Matrix-hint e2e gap closed by SCR fixer and the Linux Chromium wrap overflow
  closed by `494f9b4`; PDF smoke text-presence and best-effort `break-inside`
  description accurate; generic `%TEMP%` DROP-IN evidence root accepted;
  narrative `+1 B` singular delta corrected; tag selected-label visual
  clipping/title-tooltip under approved D1 accepted (native options remain
  usable).

### SEC — Security

- Verdict: **PASS**, no blockers.
- Generic `%TEMP%` DROP-IN reference accepted; `format.megabytes` ASCII catalog
  space with render-time NBSP accepted/documented; CSP hashes and client pin
  verified; no new network, dependency or executable surface.

### PCA — Performance/Complexity

- Verdict: **PASS**, no blockers.
- Final measured budgets on `494f9b4`: `CLIENT_SCRIPT` **17,490 B**
  (`ce8f86cf…`, -2 B, 10 B headroom under 17,500 B, unchanged by the CSS fix),
  `REPORT_CSS` **46,394 B** (`6b31180c…`, +23 B vs `249ead5` 46,371 B, +96 B
  vs post-#43 46,298 B; `46,371` / `b14c9866…` historical at `249ead5`),
  source `report.css` 53,300 B; bundles `dist/cli.js` **511,680 / 521,913** and
  `dist/index.js` **438,884 / 447,661** (+23 B each vs `249ead5`; +201 B each
  vs pre-change 511,479/438,683, ceilings `floor(x * 1.02)` and well inside the
  2 % stop); report SHA-256 `72ef10f5…`; goldens `minimal.html` 75,078 B /
  `a106e0de…` and `attachments-presentation.html` 79,388 B / `c9139ff7…`;
  20 characterization hashes re-pinned, summary-minus-example 6,152 B /
  `88c7fb25…`; declarations/manifest `13e5e7d1…`/public hashes/counts 83/90/106
  unchanged; `format.ts` JSDoc `MB` accepted; no silent cap raise or dependency.

### Trigger assessment

SCR/CR/DAR/STR plus UXR/ILA/CMP/SEC/PCA **PASS** after fixer `249ead5`; delta
re-review after `494f9b4` **PASS** for SCR and CR, with DAR's sole blocker on
the stale review-evidence file resolved by this update. All findings were
fixed, accepted with recorded rationale, or recorded in `gate-evidence.md`; no
open review blocker remains.

## CSS fix round and CI verification (2026-12-31)

### Historical CI on earlier commits

- CI run **52910986952** on `2069b34`: completed **success** (created
  2026-12-31T05:47:12Z, updated 05:55:52Z, ~8m40s); all 12 jobs success
  (`workflows`, `changes`, `hygiene`, `check (22)`, `check (24)`,
  `check (26)`, `check-windows`, `package`, `e2e (chromium)`,
  `e2e (firefox)`, `e2e (webkit)`, `e2e-macos`). Container smoke
  **52910986908** success; CodeQL **52910986845** success.
- CI run **52914482896** on `249ead5`: completed **failure** (created
  06:16:04Z, updated 06:29:01Z, ~12m57s); 11 of 12 jobs success, only
  `e2e (chromium)` failed 06:18:31-06:20:01 at
  `test/e2e/matrix-hint.spec.ts:105` (`hint overflow` expected `<= 1`, received
  `12` on initial run and retry; 312 passed, 1 failed) for the 320 px/200 %
  `.matrixHint` check under Linux Chromium fonts; Firefox, WebKit and
  `e2e-macos` passed. Container smoke **52914482890** success. This failure is
  historical and was fixed by `494f9b4`.

### CSS wrap fix (`494f9b4`) and re-pin cascade

- Root cause: the `.matrixHint` base rule (`display:none`, shown at
  `max-width:560px`) lacked `overflow-wrap:anywhere`, so a long hint word could
  overflow the narrow panel on Linux Chromium metrics.
- Fix: `src/render/report.css:392` `.matrixHint { display:none;
  overflow-wrap:anywhere; }`; source `report.css` 53,275 -> **53,300 B**;
  assets regenerated. `REPORT_CSS` **46,394 B** / SHA-256
  `6b31180c13d49a138044659802901b3346b8a5fc6db89e441c18873a50fcea35`
  (+23 B vs 46,371 B; +96 B vs post-#43 46,298 B: `.slowestItem` +13 B,
  grouped count wrap +60 B, `.matrixHint` wrap +23 B); `CLIENT_SCRIPT`
  17,490 B / `ce8f86cf…` unchanged; `BASELINE_CSS` 1,350 B and
  `BASELINE_SCRIPT` 3,353 B unchanged.
- Re-pins: `REPORT_CSS_SHA256` `b14c9866…` -> `6b31180c…`; goldens
  `minimal.html` 75,055 -> **75,078 B** / `a106e0de9844ed6b15b94db594e0de3c181a2698f0cf27c791edfc4895fb5289`;
  `attachments-presentation.html` 79,365 -> **79,388 B** /
  `c9139ff74650a1807bcc0c5d1cdb8fad4ef4c670d12b1c40710a0d1790135d95`; 20
  characterization hashes re-pinned (summary-minus-example stays 6,152 B /
  `88c7fb25…`); report pins slowest/CLI `5dc4cc8a…` -> `2a2990e0…`, PDF S17
  `f9715e54…` -> `d2310dab…`, PDF S18 `76a755a3…` -> `613aa280…`, third-party
  `e13043e6…` -> `1fdc2584…`, logo `49ba61e6…` -> `6f3a5727…`, S28 `ci-full`
  `1725c6e1…` -> `ba6bd79a…`, `ci-url-only` `49f01de2…` -> `6e9441a2…`,
  `ci-unsafe` `904e4426…` -> `eceb0eed…`, redaction baseline 80,721 B /
  `2f753fa3…` -> **80,744 B** / `943e20f2…` and CSS pin 46,394 B.
- Guarded parity update (`npm run parity:update` with baseline label): only
  allowed fields changed — report SHA-256 `2d977a76…` -> `72ef10f5…`, cli
  511,657/521,890 -> **511,680/521,913**, index 438,861/447,638 ->
  **438,884/447,661**, compat 18,761/300 under 19,136/306 unchanged;
  declarations/manifest/public hashes/counts 83/90/106 unchanged.
  `build-parity` + `display-uri-hardening-s9` + `report-surfaces`: 3 files,
  387 tests passed.
- Docs updated in `494f9b4`: `DESIGN.md`, `docs/ARCHITECTURE.md`,
  `docs/COMPARISON.md` (53,300/46,394), `docs/LIMITATIONS.md`,
  `docs/DROP-IN-VALIDATION.md` (wrap-fix addendum +23 B derived honestly; host
  rows were not re-rendered), docs pin, and `gate-evidence.md` (fixer section
  retained as history plus final CSS-fix section). Only three fixtures changed
  (`parity.json` + two goldens); 172 fixtures preserved.

### Final green CI on `494f9b4`

- CI run **52967647790**: completed **success** (created 2026-12-31T12:49:47Z,
  updated 13:02:25Z, ~12m38s); **all 12 jobs success**:
  - `hygiene` 12:49:50-12:49:59;
  - `changes` 12:49:51-12:50:02; `workflows` 12:49:50-12:50:01;
  - `check (22)` 12:49:54-12:52:08; `check (24)` 12:49:55-12:52:33;
    `check (26)` 12:49:54-12:51:52; `check-windows` 12:49:50-12:51:43;
  - `package` 12:52:39-12:52:57;
  - `e2e (chromium)` 12:52:40-12:54:17; `e2e (firefox)` 12:52:36-12:56:20;
    `e2e (webkit)` 12:52:39-12:57:01; `e2e-macos` 12:57:37-13:02:24.
- Container smoke run **52967647728**: completed **success** (12:49:47Z to
  12:50:26Z, ~39s).
- CodeQL run **52967647795**: completed **success** (12:49:47Z to 12:52:04Z,
  ~2m17s).

### Local final gates on `494f9b4`

- `npm run check`: exit 0 — i18n 29 passed; assets 232 keys / 2 locales,
  styles 46,394 + 1,350 B (53,300 + 1,830 source), client 17,490 B / baseline
  3,353 B; typecheck; lint; knip 2 pre-existing hints; format:check 437 files;
  build; `test:coverage` **228 files passed, 4650 passed / 64 skipped (4714)**,
  coverage 96.54 / 92.67 / 97.41 / 97.56.
- `npm run test:e2e`: exit 0 — **939 tests: 913 passed, 26 skipped (4.6 m)**
  across Chromium, Firefox and WebKit; `matrix-hint.spec.ts:105` passed on all
  three engines (Chromium 0.6 s, Firefox 2.2 s, WebKit 1.7 s). First full run
  after the fix hit 5 unrelated Firefox timeout flakes; targeted rerun
  12/12 (13.8 s) and second full run green.
- `npm run package:check`: exit 0 — build, pack 106 entries, publint good, attw
  green (expected node10 ignore), no forbidden paths.
- `npm run hygiene`: exit 0 — `checked 1346 tracked files and 1069 commits`,
  `ratchet: ok (386 files checked, 14 allowlisted, 55 over soft)`.
- `npx vitest run test/docs --reporter=dot`: **18 files passed, 121 tests
  passed**.
- `openspec validate report-filter-print-polish --strict`: exit 0, change
  valid, zero warnings; `openspec validate --specs`: exit 0, **10 passed /
  0 failed** (same 16 pre-existing long-requirement warnings).
- `git diff --check`: exit 0; changed files formatting clean.

## 6.4 final verification and handover notes

- Default machine outputs and declarations are byte-identical to the measured
  post-#43 baseline: summary JSON, CI, email, history, manifest, capabilities,
  help/version, public declarations (`dist/index.d.ts`, compat `.d.ts`/`.d.cts`),
  internal declaration hashes, manifest `13e5e7d1…` and counts 83/90/106.
  DROP-IN host summaries/CI/email remain byte-identical; host HTML deltas are
  derived from the original measurements plus the shared +23 B CSS delta (host
  rows were not re-rendered, honestly recorded in `docs/DROP-IN-VALIDATION.md`).
- No guard, pin or cap was weakened: `CLIENT_SCRIPT` 17,490 B under the
  unchanged 17,500 B cap, `BASELINE_SCRIPT` 3,353 B <= 6,000 B, `BASELINE_CSS`
  1,350 B <= 6,000 B, parity ceilings `floor(preChangeBytes * 1.02)`, all
  intentional report/CSS/client/parity pins updated in one inspected pass, Red
  tests retained, and justified test-side corrections documented.
- No #43, dependency or refactor scope crept in: only the bounded report polish
  seams (tag title sync/compaction, slowest `.slowestItem` print rule, count
  wrap/NBSP/MiB/English plural copy and `.matrixHint` wrap), pins, tests and
  docs changed; no new dependency, script, workflow or package change;
  `docs/CHANGELOG.md` untouched (release-prep handles it); issue #42 remains
  open until 0.10.0 release closeout.
- Handover status: **ready for coordinator release-prep approval**. Final CI
  `52967647790`, Container smoke `52967647728` and CodeQL `52967647795` are all
  green on `494f9b4`; local gates are green; historical `249ead5` Chromium
  matrix-hint failure is resolved by the CSS wrap fix and its re-pin. No tag,
  stage, publish, archive, issue close or push was performed by this evidence
  pass.
