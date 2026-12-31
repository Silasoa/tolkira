# Gate evidence — report-filter-print-polish (#42)

Date: 2026-12-31. Branch `main`, pre-change baseline HEAD
`4cc58ca3d5408482728ecb56a453cc64dcfa89a0` (`4cc58ca`, after #43). The opening
slice records below (Slice A RED; Slice A GREEN `fa3e401`; Slice B RED
uncommitted on `fa3e401`) are historical snapshots; later sections record the
slice commits, re-pin, docs, full gate and DROP-IN evidence, and the final
review-fixer section records the post-review state. No production code,
workflow, package, dependency or parity / pin fixture was edited by the Red
work. No model names.

## Task 1.1 / 1.2 — baseline and PIR/DXR evidence

- [`baseline-evidence.md`](baseline-evidence.md) records the measured post-#43
  baseline verified on HEAD `4cc58ca`: clean `git diff --exit-code -- src test
  scripts package.json package-lock.json`; `REPORT_CSS` **46,298 B** /
  `0bba59d6…`, `CLIENT_SCRIPT` **17,492 B** / `c1800e45…`, `BASELINE_SCRIPT`
  **3,353 B**, `BASELINE_CSS` **1,350 B**; parity `report.sha256` `01e91040…`,
  bundles cli **511,479 / 521,708**, index **438,683 / 447,456**, compat
  18,761 / 19,136 and 300 / 306; declaration manifest `13e5e7d1…`; counts
  declaration/dist/tarball **83 / 90 / 106**; public declaration hashes;
  `test/tooling/build-parity.test.ts` 11 passed. 0.9.2 values were not used as
  normative literals.
- [`pir-dxr-evidence.md`](pir-dxr-evidence.md) records PIR final **PASS** after
  blocker fixes (slowest requirement wording contradiction; stale 0.9.2
  literals) and DXR final **PASS** after blocker fixes (missing grouped
  `overflow-wrap:anywhere` for `.counts`/`.featureCounts`/`.sourceCounts`;
  hardcoded 0.9.2 declaration/pin literals), plus non-blocking updates
  (`test/render/render-report.test.ts:214` old hint assertion; `DESIGN.md`
  docs task) and explicit maintainer spec approval card `spec-approval-010`
  (2026-12-28, "Alle 8 Specs freigeben (Empfohlen)").
- Validation: `openspec validate report-filter-print-polish --strict` exit 0,
  zero warnings; `openspec validate --specs` exit 0, 10 passed / 0 failed
  (same 16 pre-existing long-requirement warnings).

## Task 2.1 — TDD-Red Slice A failures (uncommitted test/evidence edits)

Files edited or created (line counts after formatting):

| File | Lines | Change |
| --- | ---: | --- |
| `test/e2e/tags.spec.ts` | 479 | +119 lines (e2e soft 600 / hard 1,000; 121 under soft, 521 under hard): added `tagFilterValues`, `currentTag`, `expectTagSelectInViewport` helpers and two 320 px / 200 % text tests on the existing `wideInput` / `LONG_TAG` fixture: select `LONG_TAG` via the native control then change to `@scenario-tag-1` then clear; and direct `?tag=${encodeURIComponent(LONG_TAG)}` restore. Assertions: no document horizontal overflow (`scrollWidth - innerWidth <= 1`), select bounding box within viewport, `inputValue`/`toHaveValue` full tag, `title` attribute equals full tag, URL `?tag=` keeps full tag, option values unchanged (placeholder + exact 7-tag set; before/after equality), accessible name stays localized `report.tag`, focus on the native `<select>`, visible scenario counts, and empty title on clear. Runs in all three projects via the normal Playwright config, no skips. |
| `test/render/render-tags.test.ts` | 595 | +13 lines (unit soft 800 / hard 1,200; 205 under soft, 605 under hard): extended the existing unexecuted-tag filter test to pin unchanged server markup (`<label class="tagFilter">` + localized `report.tag` span + `<select data-tag-filter>` with no extra attributes, localized `All tags` placeholder) and exact option set `['@smoke', '@wip']`; existing table/tag assertions kept. |
| `openspec/changes/report-filter-print-polish/baseline-evidence.md` | 95 | New task 1.1 baseline evidence. |
| `openspec/changes/report-filter-print-polish/pir-dxr-evidence.md` | 133 | New task 1.2 PIR/DXR evidence. |
| `openspec/changes/report-filter-print-polish/gate-evidence.md` | this file | RED slice evidence. |

Run commands and results:

1. `npx vitest run test/render/render-tags.test.ts --reporter=dot` — exit 0,
   **1 file passed (1); 17 tests passed (17)**. The unit extension pins
   unchanged option set/server markup and is expected to pass on the
   pre-change tree.
2. `npx playwright test test/e2e/tags.spec.ts --reporter=line` — exit 1,
   **30 tests total (10 per project); 24 passed / 6 failed (25.7 s)**. Exactly
   the two new tests fail in each project:
   - `[chromium] › exposes a long active tag title without overflow at 320px
     with 200% text`
   - `[firefox] › exposes a long active tag title without overflow at 320px
     with 200% text`
   - `[webkit] › exposes a long active tag title without overflow at 320px
     with 200% text`
   - `[chromium] › restores a long active tag title from the URL at 320px with
     200% text`
   - `[firefox] › restores a long active tag title from the URL at 320px with
     200% text`
   - `[webkit] › restores a long active tag title from the URL at 320px with
     200% text`

   Failure detail: all six fail at the `title` assertion
   (`test/e2e/tags.spec.ts:297` and `:350`) —
   `expect(locator).toHaveAttribute('title', LONG_TAG)`; expected the full
   101-character `LONG_TAG`, received `""` with attribute `null` on
   `<select data-tag-filter="">`. The assertions before the title check (option
   set, accessible name `Tag`, focus, initial empty title, 320 px / 200 %
   overflow `<= 1`, select bounds within viewport, selected value and
   `inputValue` equal the full tag) passed on Chromium, Firefox and WebKit,
   confirming the RED cause is specifically the missing client `title` sync.

Hygiene checks on the Red edits:

- `npx oxfmt --check test/e2e/tags.spec.ts test/render/render-tags.test.ts`:
  exit 0 (`All matched files use the correct format`).
- `git diff --check`: exit 0.
- `npx tsc --noEmit`: exit 0.
- `git diff --exit-code -- src scripts package.json package-lock.json`: exit 0
  (no production, script, package or lockfile diff).
- `npm run hygiene`: exit 0 — `checked 1343 tracked files and 1063 commits`,
  `ratchet: ok (384 files checked, 14 allowlisted, 55 over soft)`.
- `git status --short`: only the two modified test files and the untracked
  contract folder `openspec/changes/report-filter-print-polish/`. Edits are
  left uncommitted for the implementer.

Task 2.1 is complete.

## Tasks 2.2–2.3 — Slice A GREEN (tag-filter title sync + budget compaction)

Implementation in `src/render/report-client.ts` (no server markup, label,
option or `?tag=` serialization change; no CSS/catalog/cap/guard change):

- `syncUrl()` sets `if (tagFilter) tagFilter.title = state.tag;` before the
  `history.replaceState?.` call, so tag change, `?tag=` restore, clear and
  every other `syncUrl()` path keep the `title` in sync.
- Behavior-preserving D1 compaction in the tag-filter path:
  `[...tagFilter.options].map((option) => option.value).filter(Boolean)`
  (replaces `Array.from(...)`); chained restore
  `if (parsed.tag && tagFilter) state.tag = tagFilter.value = parsed.tag;`;
  and the `serializeUrlState(...)` call is inlined directly as the
  `history.replaceState?.(null, '', serializeUrlState(...))` third argument
  (the intermediate `const next` temp and its assignment were removed). No
  behavior, escaping or URL semantics changed.

Asset regeneration (`npm run assets`): `catalogs.ts` 232 keys / 2 locales and
`styles.ts` unchanged (`git diff --exit-code -- src/render/styles.ts
src/i18n/catalogs.ts` empty). Measured client bundle:

| Asset | Measured bytes | Measured SHA-256 | Delta vs baseline |
| --- | ---: | --- | --- |
| `CLIENT_SCRIPT` | **17,490 B** | `ce8f86cf1cb678d114e5b5dd3e5a123c3231207812993bc6215b47728836844f` | **-2 B** vs 17,492 B / `c1800e45…` |
| `BASELINE_SCRIPT` | **3,353 B** | `90da237bb9ad652b65f4cfc700bb7bfb9070a332459fbdaa70f089570b6ef03b` | unchanged |

`CLIENT_SCRIPT` is 10 B under the unchanged strict `< 17,500 B` cap; no cap or
guard edit.

Focused tests and gates:

- `npx vitest run test/render/render-tags.test.ts
  test/render/client-bundle.test.ts test/render/search.test.ts
  test/render/client-i18n.test.ts --reporter=dot` — **4 files passed, 77 tests
  passed**. (`test/render/render-client.test.ts` does not exist in the tree;
  the existing client tests are `client-bundle.test.ts` and
  `client-i18n.test.ts`.)
- `npx playwright test test/e2e/tags.spec.ts --reporter=line` — **30 passed
  (12.1 s)**, 10 tests per engine across Chromium, Firefox and WebKit; both
  new 320 px / 200 % long-tag tests (control select/change/clear and direct
  `?tag=` restore) are green on all three engines.
- Deferred hash-pin drift verified: `npx vitest run
  test/render/csp-inline-script-s21.test.ts
  test/render/render-incident-html.test.ts --reporter=dot` — 33 passed / 1
  failed; the only failure is the stale `CLIENT_SCRIPT_SHA256` pin at
  `test/render/render-incident-html.test.ts:443` (expected `c1800e45…`,
  received `ce8f86cf…`), deferred to task 5.1 re-pin. No behavioral failure.
- `npx tsc --noEmit` and `npx tsc --noEmit -p tsconfig.client.json` — exit 0.
- `npm run lint` — exit 0; `npm run lint:dead` (knip) — exit 0 with only the
  2 pre-existing configuration hints (`publint` ignoreDependencies, redundant
  compat `.cts` entry pattern).
- `npx oxfmt --check src/render/report-client.ts
  src/render/client-bundle.ts test/e2e/tags.spec.ts
  test/render/render-tags.test.ts` — exit 0.
- `npm run hygiene` — exit 0: `checked 1343 tracked files and 1063 commits`,
  `ratchet: ok (384 files checked, 14 allowlisted, 55 over soft)`.

Local commit (staged only `src/render/report-client.ts`, generated
`src/render/client-bundle.ts`, `test/e2e/tags.spec.ts`,
`test/render/render-tags.test.ts`; change folder left untracked):

- `fa3e401e8f5af8dc0be61e2246bc830be7e9467a` (`fa3e401`) —
  `fix(report): expose active tag title without changing tag state (#42)`.
  No push, no Co-authored-by/Closes/Fixes trailers.

Tasks 2.2 and 2.3 are complete.

## Task 3.1 — TDD-Red Slice B failures (uncommitted test/evidence edits on HEAD `fa3e401`)

Files edited (line counts after formatting):

| File | Lines | Change |
| --- | ---: | --- |
| `test/render/render-print.test.ts` | 322 | +17 lines (unit soft 800 / hard 1,200; 478 under soft, 878 under hard): added `keeps slowest rows whole in print without styling them on screen` — the `@media print` `break-inside: avoid` selector list contains `.scenario` and `.slowestItem`, does not contain `.triageItem`; no screen rule selects `.slowestItem`. Uses generated `REPORT_CSS` from `src/render/styles.ts`. |
| `test/render/slowest-s14.test.ts` | 830 | +29 lines (unit soft 800 / hard 1,200; **30 over soft, 370 under hard**; file was already 801 lines before this slice, soft is advisory): added `listItemTags` helper; new test asserts every slowest `<li>` carries `class="triageItem slowestItem"` and ordinary triage rows keep exactly `class="triageItem"`; existing no-flag test asserts plain output has no `slowestItem`. |
| `test/cli/slowest-cli-s14.test.ts` | 291 | +5 lines (unit soft 800 / hard 1,200; 509 under soft, 909 under hard): existing CLI byte test now asserts plain output has no `slowestItem`, flagged `--slowest 3` output has 3 `<li class="triageItem slowestItem">` rows and still has an ordinary `<li class="triageItem">` row. |
| `test/e2e/slowest.spec.ts` | 520 | +60/-2 lines (e2e soft 600 / hard 1,000; 80 under soft, 480 under hard): print test now loads in screen media first and asserts every slowest row computes `breakInside: auto` on screen, then switches to print media and asserts every slowest row computes `breakInside: avoid` while an ordinary `[data-triage] li.triageItem` row computes `breakInside: auto`; all original print assertions retained. 320 px/200 % German test adds screen `breakInside: auto` checks for every slowest row and an ordinary triage row (existing panel geometry checks unchanged). Added Chromium-only PDF smoke using `writePdf(..., { extraArgs: ['--slowest', '3'] })`: `readPdf` text contains `Slowest scenarios`, `Top 3 by scenario duration.` and `zulu tie`; Firefox/WebKit skip with the existing `the PDF engine is Chromium` pattern. |
| `test/e2e/helpers.ts` | 511 | +2 lines (helper soft 400 / hard 600; 111 over soft, 89 under hard; advisory): `writePdf` accepts optional `extraArgs?: string[]` and appends them to the CLI argv. Existing callers unchanged. |

No existing assertion was removed, skipped or weakened; the print test's
media emulation moved from before `page.goto` to after the screen check, with
all original print assertions preserved. No pins were updated here (task 5.1
re-pins all intentional report bytes in one inspected pass).

Run commands and results:

1. `npx vitest run test/render/render-print.test.ts
   test/render/slowest-s14.test.ts test/cli/slowest-cli-s14.test.ts
   --reporter=dot` — exit 1, **3 files failed (3); 5 failed / 33 passed
   (38 tests)**:
   - New Slice B RED failures (**2**):
     - `render-print.test.ts` `keeps slowest rows whole in print without
       styling them on screen` fails at line 283: `expect(avoidSelectors)
       .toContain('.slowestItem')` — print avoid selectors are `.scenario`,
       `.legendRow`, `.featureTable tr`, `.trendsTable tr`, `summary`,
       `.step`, `.earlierAttempts` only (no `.slowestItem`); no screen rule
       passes.
     - `slowest-s14.test.ts` `marks slowest rows with slowestItem and leaves
       ordinary triage rows unchanged` fails at line 518: slowest `<li>` is
       `<li class="triageItem">`, expected `class="triageItem slowestItem"`.
   - Pre-existing deferred Slice A pin drift (**3**, recorded in the Slice A
     section and deferred to task 5.1; no test assertion was changed by this
     Red slice):
     - `slowest-s14.test.ts` `keeps no-flag report bytes at the pinned
       default...` line 745: `PLAIN_REPORT_SHA256` expects `fffb029a…`,
       received `c8270f76d5ee6873c605dafe9272dac57addf9f4729c140e066a7f3916aa66d8`
       from the Slice A unchanged-length report bytes.
     - `slowest-s14.test.ts` `adds no client script and pins conditional CSS
       asset-size evidence` line 770: `CLIENT_SCRIPT_SHA256` expects
       `c1800e45…`, received `ce8f86cf1cb678d114e5b5dd3e5a123c3231207812993bc6215b47728836844f`
       (the measured 17,490 B Slice A client bundle).
     - `slowest-cli-s14.test.ts` `keeps default CLI report bytes at the pinned
       default...` line 264: `PLAIN_CLI_REPORT_SHA256` expects `fffb029a…`,
       received `c8270f76d5ee6873c605dafe9272dac57addf9f4729c140e066a7f3916aa66d8`.
2. `npx playwright test test/e2e/slowest.spec.ts --reporter=line` — exit 1,
   **24 tests total (8 per project); 19 passed / 3 failed / 2 skipped
   (10.6 s)**:
   - All three failures are `keeps the panel readable in print media` on
     Chromium, Firefox and WebKit at line 473:
     `expect(printBreaks.every((value) => value === 'avoid')).toBe(true)`
     received `false` (all 8 slowest rows still compute `auto` in print).
     Screen-media `breakInside: auto` checks passed before the print switch on
     all engines.
   - The Chromium-only PDF smoke passed on Chromium; Firefox and WebKit
     skipped it (`the PDF engine is Chromium`), which accounts for the 2
     skipped tests.
   - The 320 px / 200 % German test (with new screen `breakInside: auto`
     assertions for slowest rows and an ordinary triage row) passed on all
     three engines, confirming panel layout and screen behavior are unchanged
     pre-change.

Hygiene checks on the Slice B Red edits:

- `npx oxfmt --check test/render/render-print.test.ts
  test/render/slowest-s14.test.ts test/cli/slowest-cli-s14.test.ts
  test/e2e/slowest.spec.ts test/e2e/helpers.ts`: exit 0 (`All matched files
  use the correct format`).
- `git diff --check`: exit 0.
- `npx tsc --noEmit`: exit 0.
- `git diff --exit-code -- src scripts package.json package-lock.json`: exit 0
  (no production, script, package or lockfile diff).
- `npm run hygiene`: exit 0 — `checked 1343 tracked files and 1064 commits`,
  `ratchet: ok (384 files checked, 14 allowlisted, 55 over soft)`.
- `git status --short`: only the 5 modified test files and the untracked
  contract folder `openspec/changes/report-filter-print-polish/`. Edits are
  left uncommitted for the implementer.

Task 3.1 is complete.

## Task 4.1 — TDD-Red Slice C failures (uncommitted test/evidence edits on HEAD `aee2333`)

No production code, workflow, package, dependency or pin fixture was edited.
No existing assertion was removed, skipped or weakened; existing expectations
were updated to the new contract (singular grammar, NBSP count pairs, `MiB`
report units, reported-results matrix hint) and new assertions/tests were
added.

Files edited or created (line counts after formatting; budgets unit
800/1,200, e2e 600/1,000, helper 400/600):

| File | Lines | Change |
| --- | ---: | --- |
| `test/i18n/i18n-catalog.test.ts` | 580 | +97/-1 (220 under unit soft, 620 under hard): new `report polish catalog copy` block pinning `details.matrixHint` en/de and old English absence, `format.megabytes` `{count} MiB` en/de + exact new English description, `triage.lead` exact English ICU message + `(need,total)` table `(1,1)`, `(1,2)`, `(2,2)`, `(2,3)` with unchanged German message/table, `format.passedOfAttempted` exact English message/table `(0,1)`, `(1,1)`, `(1,2)`, `(2,2)` with unchanged German message, and unchanged total keys 232 / `client.*` 21 in both locales. |
| `test/render/render-counts.test.ts` | 144 | +40/-4 (656 under soft, 1,056 under hard): existing expectations use NBSP count pairs (`1\u00a0failed`, `1\u00a0skipped`, `<b>1</b>\u00a0skipped`); new singular ratio case on one passed scenario (`1 of 1 attempted scenario passed`); new CSS unit assertion that a shared screen `overflow-wrap:anywhere` rule covers `.counts`, `.featureCounts`, `.sourceCounts`, `.triageCounts`. |
| `test/render/render-triage.test.ts` | 316 | +4/-4 (484 under soft): NBSP in triage counts (`1\u00a0failed`, `2\u00a0undefined, 1\u00a0pending`, `1 passed of 2 attempted · 1\u00a0unknown`) and singular `1 of 3 scenarios needs attention.` |
| `test/render/render-empty-run.test.ts` | 265 | +2/-2 (535 under soft): singular `1 of 2 scenarios needs attention.` and NBSP feature counts `1\u00a0failed`. |
| `test/render/render-feature-matrix.test.ts` | 119 | +4/-2 (681 under soft): NBSP feature counts pairs in both feature-row assertions. |
| `test/render/render-source-strip.test.ts` | 215 | +1/-1 (585 under soft): NBSP source counts `1 feature · 6 scenarios · 1\u00a0failed`. |
| `test/render/render-numbers.test.ts` | 112 | +3/-3 (688 under soft): NBSP German count pill/triage (`<b>1.234</b>\u00a0fehlgeschlagen`, `1.234\u00a0fehlgeschlagen`) and English `<b>1234</b>\u00a0failed`. |
| `test/render/render-incident.test.ts` | 1,059 | +4/-2 (over soft by 259, 141 under hard; was 1,057): NBSP triage counts `2\u00a0failed, 1\u00a0skipped` and `3\u00a0failed, 1\u00a0skipped, 1\u00a0unknown`. |
| `test/render/render-report.test.ts` | 816 | +4/-1 (over soft by 16, 384 under hard; was 813): matrix hint assertion updated to `Only scenarios with results. Scroll for all status columns.` plus old English absence. |
| `test/render/render-locale.test.ts` | 340 | +2/-1: German Details matrix hint updated to `Nur Szenarien mit Ergebnissen. Für alle Statusspalten scrollen.` plus old German absence. |
| `test/render/size-diagnostics.test.ts` | 721 | +19/-17 (79 under soft, 479 under hard): report rows and helper seams to `MiB` (`MEGABYTES_MESSAGE = '{count} MiB'`, `1048576 bytes (1.0\u00a0MiB)`, `1.048.576 Byte (1,0\u00a0MiB)`, fixed markup `1048598 bytes (1.0\u00a0MiB)`, MiB sweep regex/fence, below-1-MiB exact bytes no MiB/MB); CLI warning `MB` assertions left untouched. |
| `test/render/render-chunks.test.ts` | 620 | +2/-2 (180 under soft, 580 under hard): report-size row MiB regex and below-threshold no-MiB check; CLI wording untouched. |
| `test/input/featureless-messages-s8.test.ts` | 1,243 | +2/-2 (line count unchanged; existing allowlisted over-hard file): singular `1 of 4 scenarios needs attention.` and NBSP `1\u00a0failed`. |
| `test/e2e/empty-runs.spec.ts` | 241 | +4/-4 (359 under soft): singular `1 of 2 scenarios needs attention.` and NBSP feature counts/count pill expectations. |
| `test/e2e/size-diagnostics.spec.ts` | 437 | +11/-3 (163 under soft): English report row `MiB` and German report row exact `grouped Byte (mib\u00a0MiB)` assertion; size-list layout tests unchanged. |
| `test/e2e/count-labels.spec.ts` | 348 | New focused e2e spec (252 under soft, 652 under hard) with two temp inputs (Mixed feature: 1 failed + 1 skipped; Passing feature: 1 passed) rendered in en/de. Both tests run at 320 px / 200 % text in all three projects: report count pill, feature row, triage row, source card (revealed locally because the strip is hidden by design below 560 px) and Details count pill. English checks `1 failed` and `1 skipped`; German checks `1 fehlgeschlagen`; each uses a TreeWalker + Range client-rect check that the pair uses NBSP, computed `overflow-wrap:anywhere`, number shares the label's first line, label fragments stay inside the container/parent and no container or page horizontal overflow appears. No skips. |

Run commands and results:

1. `npx vitest run test/i18n/i18n-catalog.test.ts
   test/render/render-triage.test.ts test/render/render-empty-run.test.ts
   test/render/render-counts.test.ts test/render/render-feature-matrix.test.ts
   test/render/render-source-strip.test.ts test/render/render-numbers.test.ts
   test/render/render-incident.test.ts test/render/render-report.test.ts
   test/render/render-locale.test.ts test/render/size-diagnostics.test.ts
   test/render/render-chunks.test.ts test/input/featureless-messages-s8.test.ts
   --reporter=dot` — exit 1, **13 files failed (13); 28 failed / 194 passed
   (222 tests)**. Per-file breakdown:
   - `i18n-catalog.test.ts`: 4 failed / 25 passed — matrix hint, MiB copy/description, triage.lead message/table, passedOfAttempted message/table pins (all receive pre-change catalog copy).
   - `render-triage.test.ts`: 2 failed / 9 passed — NBSP `1 failed` / `2 undefined, 1 pending`; NBSP `1 unknown` / singular `needs`.
   - `render-empty-run.test.ts`: 1 failed / 8 passed — singular `needs` (NBSP assertion in same test after it).
   - `render-counts.test.ts`: 4 failed / 3 passed — NBSP feature counts, NBSP count pill, singular ratio (`1 of 1 attempted scenario passed` absent), CSS wrap assertion missing `.counts` (and `.featureCounts`/`.sourceCounts`).
   - `render-feature-matrix.test.ts`: 2 failed / 2 passed — NBSP in both feature-row count assertions.
   - `render-source-strip.test.ts`: 1 failed / 5 passed — NBSP `1 failed` in source card counts.
   - `render-numbers.test.ts`: 2 failed / 2 passed — NBSP German count pill/triage and English count pill.
   - `render-incident.test.ts`: 1 failed / 37 passed — NBSP `2 failed, 1 skipped` in triage counts (second assertion in same test after it).
   - `render-report.test.ts`: 1 failed / 31 passed — new English matrix hint absent.
   - `render-locale.test.ts`: 1 failed / 17 passed — new German matrix hint absent.
   - `size-diagnostics.test.ts`: 7 failed / 23 passed — report rows, fixed markup, sweep regex, German `1,0 MiB`, exactSizeLabel English/German still show `MB`.
   - `render-chunks.test.ts`: 1 failed / 12 passed — report-size row still `(1.0 MB)` vs MiB regex.
   - `featureless-messages-s8.test.ts`: 1 failed / 20 passed — singular `needs` absent.
   - **Deferred hash-pin drift note:** none of these 13 focused unit files contains an asset/report hash pin, so no deferred pin failure surfaced here; all 28 failures are the new Slice C expectations. The known Slice A/B pin drift remains untouched for task 5.1 in the pin suites (`CLIENT_SCRIPT` 17,490 B / `ce8f86cf…` vs stale pin `c1800e45…`; `REPORT_CSS` 46,311 B / `5061cec8…` vs stale pin `0bba59d6…` in `test/helpers/asset-pins.ts` and the characterization/golden/CLI/report pin files), not re-pinned in this Red slice.
2. `npx playwright test test/e2e/empty-runs.spec.ts
   test/e2e/size-diagnostics.spec.ts test/e2e/count-labels.spec.ts
   --reporter=line` — exit 1, **30 tests total (10 per project); 15 passed /
   15 failed (20.4 s)**. Each project (Chromium, Firefox, WebKit) fails the
   same 5 tests; the other 5 pass per project:
   - `count-labels.spec.ts` `keeps English count pairs on one line at 320px
     with 200% text`: fails at `expectCountPair` line 216 (`measure.found`
     false; report count pill has a space, not `\u00a0`).
   - `count-labels.spec.ts` `wraps German long failed count labels inside
     every count container at 320px with 200% text`: same failure (`1
     fehlgeschlagen` pre-change, not `1\u00a0fehlgeschlagen`).
   - `empty-runs.spec.ts` `counts only executed scenarios in a mixed-status
     run`: fails at line 141 — expected `1 of 2 scenarios needs attention.`,
     received `1 of 2 scenarios need attention.`.
   - `size-diagnostics.spec.ts` `shows exact bytes with MiB above 1 MiB
     without overflow`: fails at line 280 — expected `(1.1\u00a0MiB)`,
     received `1181699 bytes (1.1\u00a0MB)`.
   - `size-diagnostics.spec.ts` `stacks the German Details run panel and
     keeps the wide layout`: fails at line 414 — expected
     `1.183.378 Byte (1,1\u00a0MiB)`, received
     `1.183.378 Byte (1,1\u00a0MB)`.

Hygiene checks on the Slice C Red edits:

- `npx oxfmt --check` on all 16 edited/new test files: exit 0 (`All matched
  files use the correct format`).
- `git diff --check`: exit 0.
- `npx tsc --noEmit`: exit 0.
- `git diff --exit-code -- src scripts package.json package-lock.json`: exit 0
  (no production, script, package or lockfile diff).
- `npm run hygiene`: exit 0 — `checked 1343 tracked files and 1065 commits`,
  `ratchet: ok (384 files checked, 14 allowlisted, 55 over soft)`.
- `git status --short`: 15 modified test files, the new
  `test/e2e/count-labels.spec.ts`, and the untracked contract folder
  `openspec/changes/report-filter-print-polish/`. Edits are left uncommitted
  for the implementer.

Task 4.1 is complete.

## Tasks 3.2–3.3 — Slice B GREEN (slowest row print integrity)

Implementation (no new screen rule, ordinary triage rows unchanged):

- `src/render/report.ts` `renderSlowestPanel()` slowest `<li>` class is now
  `class="triageItem slowestItem"`; the ordinary triage-list renderer in
  `src/render/triage.ts` is untouched (`class="triageItem"`).
- `src/render/report.css` appended `.slowestItem` to the existing `@media print`
  `break-inside: avoid` selector list
  (`.scenario, .legendRow, .featureTable tr, .trendsTable tr, summary, .step,
  .earlierAttempts, .slowestItem { break-inside: avoid; }`).
- Red-test lint fix (no assertion or behavior change):
  `test/render/render-print.test.ts` `.flatMap(selectorParts)` became
  `.flatMap((rule) => selectorParts(rule))` to satisfy
  `unicorn/no-array-callback-reference` under `--max-warnings=0`.

Asset regeneration (`npm run assets`): `catalogs.ts` unchanged; generated
`src/render/styles.ts` updated, `src/render/client-bundle.ts` unchanged
(`git diff --exit-code -- src/render/client-bundle.ts` empty). Measured assets:

| Asset | Measured bytes | Measured SHA-256 | Delta vs baseline |
| --- | ---: | --- | --- |
| `REPORT_CSS` | **46,311 B** | `5061cec8ed713ad612f2c67950dd8df976f3921384cbef667ab3da811876bc8d` | **+13 B** vs 46,298 B / `0bba59d6…` (`.slowestItem` selector) |
| `BASELINE_CSS` | **1,350 B** | `adb8640706d16395ca56e66faf561ca3e706e51176051cc88c703753568062d1` | unchanged (= baseline) |
| `CLIENT_SCRIPT` | **17,490 B** | `ce8f86cf1cb678d114e5b5dd3e5a123c3231207812993bc6215b47728836844f` | unchanged from Slice A (-2 B vs baseline) |
| `BASELINE_SCRIPT` | **3,353 B** | `90da237bb9ad652b65f4cfc700bb7bfb9070a332459fbdaa70f089570b6ef03b` | unchanged |

Focused tests and gates:

- `npx vitest run test/render/render-print.test.ts
  test/render/slowest-s14.test.ts test/cli/slowest-cli-s14.test.ts
  --reporter=dot` — **35 passed / 3 failed (38 tests)**; all three failures are
  the known deferred hash pins to be re-pinned in task 5.1, no behavioral
  failure:
  - `test/render/slowest-s14.test.ts:745` `PLAIN_REPORT_SHA256`: expected
    `fffb029a…`, received
    `82e9e5dcb32ec324611b2a1154986598731960ade349d7e0b76bb027e01ee941`
    (now includes Slice A client and Slice B CSS shared report bytes);
  - `test/cli/slowest-cli-s14.test.ts:264` `PLAIN_CLI_REPORT_SHA256`: same
    stale pin, same received `82e9e5dc…`;
  - `test/render/slowest-s14.test.ts:770` `CLIENT_SCRIPT_SHA256`: expected
    `c1800e45…`, received `ce8f86cf…` (Slice A 17,490 B bundle).
- After the lint-wrapper edit: `npx vitest run test/render/render-print.test.ts
  --reporter=dot` — **15 passed (15)**; `npx vitest run
  test/docs/slowest-docs-s14.test.ts --reporter=dot` — **5 passed (5)**.
- `npx playwright test test/e2e/slowest.spec.ts --reporter=line` — **24 tests:
  22 passed, 2 skipped (9.9 s)**:
  - Chromium **8/8 passed**, including print-media slowest rows computed
    `breakInside: avoid`, ordinary triage row `auto`, screen `auto`, 320 px /
    200 % German layout, and the new Chromium-only PDF smoke with
    `--slowest 3` (`Slowest scenarios`, `Top 3 by scenario duration.`,
    `zulu tie`).
  - Firefox **7 passed / 1 skipped** (PDF smoke skips with `the PDF engine is
    Chromium`).
  - WebKit **7 passed / 1 skipped** (same PDF-engine skip).
- `npx tsc --noEmit` and `npx tsc --noEmit -p tsconfig.client.json` — exit 0.
- `npm run lint` — exit 0 (after the test lint-wrapper edit);
  `npm run lint:dead` (knip) — exit 0 with only the 2 pre-existing
  configuration hints.
- `npx oxfmt --check` on all 8 changed files — exit 0; `git diff --check` —
  exit 0.
- `npm run hygiene` — exit 0: `checked 1343 tracked files and 1064 commits`,
  `ratchet: ok (384 files checked, 14 allowlisted, 55 over soft)`.

Local commit (staged only `src/render/report.ts`, `src/render/report.css`,
generated `src/render/styles.ts`, `test/render/render-print.test.ts`,
`test/render/slowest-s14.test.ts`, `test/cli/slowest-cli-s14.test.ts`,
`test/e2e/slowest.spec.ts`, `test/e2e/helpers.ts`; change folder left
untracked):

- `aee2333780a62f1458e64cc13c5a482678fe5db0` (`aee2333`) —
  `fix(report): keep slowest rows whole in print (#42)`. No push, no
  Co-authored-by/Closes/Fixes trailers.

No report/CSS/CLI/asset pins were re-pinned here; all stale hash pins remain
deferred to task 5.1. Tasks 3.2 and 3.3 are complete.

## Tasks 4.2–4.3 — Slice C GREEN (copy, units and English plurals)

Locale sources (`src/i18n/locales/en.json`, `de.json`) edited with exact design
D3/D4/D5 values; generated `src/i18n/catalogs.ts` regenerated by
`npm run assets` (232 keys / 2 locales; `MessageKey`, `catalogs.d.ts` and the
21 `client.*` keys unchanged):

- `details.matrixHint`: en `Only scenarios with results. Scroll for all status
  columns.`; de `Nur Szenarien mit Ergebnissen. Für alle Statusspalten
  scrollen.`; en description updated to `Hint above the feature status matrix
  for reported results`.
- `format.megabytes`: en/de `{count} MiB`; en description exact
  `Mebibyte (binary 1 MiB) size with one decimal; count is already
  locale-formatted`.
- `triage.lead` (en): `{need} of {total, plural, one {# scenario} other {#
  scenarios}} {need, plural, one {needs} other {need}} attention.`
  (description updated); German value unchanged.
- `format.passedOfAttempted` (en): `{passed} of {attempted, plural, one {#
  attempted scenario} other {# attempted scenarios}} passed` (description
  updated); German value unchanged.
- German locale value changes are limited to `details.matrixHint` and
  `format.megabytes`.

Implementation:

- `src/render/format.ts`: `attentionCounts()` joins count and lowercased status
  label with `\u00a0`; `countPills()` uses `</b>\u00a0`; contributor/report size
  comments updated MB -> MiB; binary division (`MIB = 1024 * 1024`), 1 MiB
  threshold, one-decimal locale formatting, NBSP unit join and exact-byte row
  unchanged; CLI warning code untouched.
- `src/render/report.css`: added grouped rule
  `.counts, .featureCounts, .sourceCounts { overflow-wrap: anywhere; }`; the
  existing `.triageCounts` rule and all tokens/contrast/rules unchanged.
- Generated assets: `src/render/client-bundle.ts` unchanged
  (`git diff --exit-code` empty; 17,490 B / `ce8f86cf…`, 21 `client.*` keys).
  `REPORT_CSS` **46,371 B** /
  `b14c986631348e97c643c63450d5562274a08cea0aad9472af5b2bb66a362b6f`,
  **+60 B** vs Slice B 46,311 B (`+73 B` vs measured pre-change baseline
  46,298 B / `0bba59d6…`), from the 60-byte grouped wrap rule;
  `BASELINE_CSS` unchanged 1,350 B / `adb86407…` (= baseline).

Test-side corrections needed to keep the new contract assertions honest (no
assertion weakened, skipped or deleted; no pins updated):

- `test/render/render-report.test.ts`: two stale count-pill assertions updated
  from `>1</b> passed|failed` to `>1</b>\u00a0passed|failed`.
- `test/render/size-diagnostics.test.ts`: fixed-point markup expectation
  updated `1048598` -> `1048599` bytes because the `MiB` unit adds one byte to
  the rendered output length.
- `test/input/playwright.test.ts` and `test/render/flaky-visibility.test.ts`:
  stale old-space count-pill assertions updated to NBSP (both files were not in
  the Red file list but exercise the changed `countPills()` separator).
- `test/e2e/count-labels.spec.ts`: `locate()` helper fixed to be edge-correct
  at text-node boundaries (start chooses the next node, end chooses the current
  node) so Chromium/WebKit `Range.getClientRects()` measures the number/label
  glyphs instead of spanning the previous/next pill; measurement assertions and
  thresholds unchanged.

Focused tests and gates:

- `npx vitest run` on the 13 Slice-C files — initial run **220 passed /
  2 failed**: only the two stale expectations above; after corrections
  (including `flaky-visibility.test.ts`) **14 files passed, 229 tests passed**
  (all 13 Slice-C files plus `flaky-visibility.test.ts`). No deferred hash-pin
  failure is present in these files; stale Slice A/B pins remain untouched for
  task 5.1.
- `npx vitest run test/input/playwright.test.ts --reporter=dot` — **59 passed /
  3 skipped (62 tests)**.
- `npm run i18n:check` — exit 0, 29 tests passed.
- Slice-C e2e
  `npx playwright test test/e2e/empty-runs.spec.ts
  test/e2e/size-diagnostics.spec.ts test/e2e/count-labels.spec.ts
  --reporter=line` — initial run exposed only the `count-labels` helper boundary
  bug (26 passed / 4 failed on Chromium/WebKit); after helper fix **30 passed
  (13.8 s)**: Chromium **10/10**, Firefox **10/10**, WebKit **10/10**, including
  both 320 px / 200 % count-label tests and German wrapping.
- `npx tsc --noEmit` and `npx tsc --noEmit -p tsconfig.client.json` — exit 0.
- `npm run lint` — exit 0; `npm run lint:dead` (knip) — exit 0 with the 2
  pre-existing configuration hints.
- `npx oxfmt --check` on all 24 changed files — exit 0; `git diff --check` —
  exit 0.
- `npm run hygiene` — exit 0: `checked 1343 tracked files and 1065 commits`,
  `ratchet: ok (384 files checked, 14 allowlisted, 55 over soft)`.

Local commit (staged only the locale JSONs, generated catalogs/styles, format
source, report CSS and the Slice-C test files; change folder left untracked):

- `704366a4be60f43c2b353e5df77e497bcc33a5bc` (`704366a`) —
  `fix(report): use MiB, English plurals and readable count labels (#42)`.
  24 files changed (575 insertions, 76 deletions). No push, no
  Co-authored-by/Closes/Fixes trailers.

No report/CSS/CLI/asset pins were re-pinned here; all stale Slice A/B/C hash
pins remain deferred to task 5.1. Tasks 4.2 and 4.3 are complete.

## Tasks 5.1-5.4 - re-pin, guarded parity and docs

### 5.1 Asset and report hash re-pin (measured against post-#43 baseline)

After `npm run assets` and `npm run build`, measured assets are:

| Asset | Pre-change baseline | Post-change measured | Delta / cause |
| --- | --- | --- | --- |
| `REPORT_CSS` | 46,298 B / `0bba59d6…` | **46,371 B** / `b14c9866…` | **+73 B** = `.slowestItem` print selector (+13 B, Slice B) + grouped `.counts`/`.featureCounts`/`.sourceCounts` `overflow-wrap:anywhere` (+60 B, Slice C) |
| `CLIENT_SCRIPT` | 17,492 B / `c1800e45…` | **17,490 B** / `ce8f86cf…` | **-2 B** tag title sync + same-path compaction; 10 B below unchanged `<17,500 B` cap |
| `BASELINE_SCRIPT` | 3,353 B / `90da237b…` | 3,353 B / `90da237b…` | unchanged |
| `BASELINE_CSS` | 1,350 B / `adb86407…` | 1,350 B / `adb86407…` | unchanged |

Declaration/bundle corrections and pins updated in one inspected pass:

- `src/render/format.ts` exported JSDoc restored to the baseline `MB` wording:
  changing it in Slice C had altered the emitted internal
  `dist/render/format.d.ts` hash (`2b67dc38…` -> `130da1cd…`) and manifest;
  baseline declaration hashes, manifest `13e5e7d1…`, counts 83/90/106 and public
  declaration hashes (`dist/index.d.ts` `1a222efa…`, compat `.d.ts`
  `cfc76693…`/`.d.cts` `eaf9f492…`) are now unchanged. Behavior, NBSP count
  joins and MiB catalog copy are unchanged; the comment correction is recorded
  as a deliberate deviation from the comment-only Slice C instruction to keep
  the hard declaration-parity invariant.
- `test/helpers/asset-pins.ts`: `REPORT_CSS_SHA256` `0bba59d6…` ->
  `b14c9866…`; `CLIENT_SCRIPT_SHA256` `c1800e45…` -> `ce8f86cf…`.
- `test/render/render-characterization.test.ts`: re-pinned 9 fixture rows
  (`messages screenshot` `5e318b0b…` -> `8d5c6893…`, `messages all statuses`
  `98dc01ba…` -> `ed6f2062…`, `messages empty statuses` `64af35e6…` ->
  `b7747b74…`, `messages examples tables` `880b1f34…` -> `d5424eec…`, `legacy
  happy` `01e91040…` -> `2d977a76…`, `legacy failed` `f2afb2a7…` ->
  `7c31b5f7…`, `playwright real run` `aef53d4b…` -> `7bd76b53…`, `playwright
  two files` `8c056582…` -> `953fa8d9…`, `playwright skipped no steps`
  `b9a48292…` -> `fc76f108…`), the default two-run Trends row
  `0abbb663…` -> `e2d67364…`, and all 10 option rows (`default` `a0665bf7…`
  -> `f468ef01…`, `static` `cfb0762d…` -> `e84d7158…`, `German locale`
  `6c811da1…` -> `51cc48e9…`, `baseline` `fafe9bd9…` -> `1f3dbe57…`,
  `history and Trends` `d082d616…` -> `756efb29…`, `attachments` `daa95f7a…`
  -> `02c9c750…`, `empty run` `fd39112e…` -> `e44adca3…`, `static + locale`
  `1a94ef78…` -> `c91d3ab7…`, `baseline + history` `57968d20…` -> `9ace6e09…`,
  `static + attachments` `e2ff9ea2…` -> `d36fc781…`); the outline
  summary-minus-example pin stays 6,152 B / `88c7fb25…`.
- `npx vitest run -u test/render/render-golden.test.ts`: only
  `test/fixtures/render-golden/minimal.html` (74,980 -> **75,055 B**, sha
  `2c7841d3866d60e2a6520ede05e8a12dc551b533e55baa88a5e67b18783a7a34`) and
  `attachments-presentation.html` (79,290 -> **79,365 B**, sha
  `637c8a3a2488eee7b8589d53d0ac9204353b9c131930ff7e38bb631adbbbed6d`) changed;
  inspected changes are the shared CSS, hint/NBSP copy and client-script/CSP
  updates only (both +75 B).
- Report pins: `slowest-s14` / `slowest-cli-s14` `PLAIN_*_REPORT_SHA256`
  `fffb029a…` -> `5dc4cc8a…`; PDF S17 `DEFAULT_REPORT_SHA256` `d9a5ccdd…` ->
  `f9715e54…`; PDF S18 `DEFAULT_REPORT_SHA256` `4b96ca8b…` -> `76a755a3…`;
  third-party static report `0a7e7c1d…` -> `e13043e6…`; logo report
  `47b21cb8…` -> `49ba61e6…`; S28 CI URL parity `ci-full`
  `ad2cd4d6…` -> `1725c6e1…`, `ci-url-only` `b59b56d3…` -> `49f01de2…`,
  `ci-unsafe` `c0a51eb1…` -> `904e4426…`; redaction baseline report
  80,644 B / `2f05b09e…` -> **80,721 B** / `2f753fa3…` (+77 B) with asset
  sizes pinned to 17,490 / 46,371 B.
- Full unit suite (`npx vitest run` during the re-pin work) also caught two
  stale Slice-B assertions: `slowest-s14.test.ts` and `slowest-cli-s14.test.ts`
  asserted `plainHtml`/`plain` did not contain `slowestItem`, which is false
  because shared `REPORT_CSS` intentionally contains the `.slowestItem` print
  selector. Both were corrected to the markup-specific
  `<li class="triageItem slowestItem">` absence assertion (no coverage
  weakening; contract says shared CSS is in every report). Other unchanged
  pins verified by the full suite: summary JSON, CI, email, history, manifest,
  capabilities, help/version, static incident fragment, locale shell CSS,
  `BASELINE_CSS`/`BASELINE_SCRIPT` and summary-minus-example.

### 5.2 Guarded parity update

Pre-change `test/fixtures/build/parity.json`: baseline
`0.10.0 incident density over strip-ansi CR fast path on 0.9.2 release on 0.9.0 baseline 2b57000`;
report SHA-256 `01e91040…`; bundles cli 511,479/521,708, index
438,683/447,456, compat 18,761/19,136 and 300/306; declaration manifest
`13e5e7d1…`; declaration/dist/tarball counts 83/90/106; public declaration
hashes unchanged.

Ran `npm run parity:update -- "--baseline=report-filter-print-polish over
incident density on 0.9.2 release on 0.9.1 on 0.9.0 baseline 2b57000"`. Diff
of `parity.json` contained only allowed fields:

- `baseline`: `report-filter-print-polish over incident density on 0.9.2
  release on 0.9.1 on 0.9.0 baseline 2b57000`;
- `report.sha256`: `01e91040…` -> `2d977a762c2efb59c949f3c07bf640db9ac3fc1e0fb2747b967baf50c68038c4`;
- `bundles["dist/cli.js"]`: 511,479/521,708 -> **511,657 / 521,890**
  (+178 B / +0.0348 %, within the 2 % stop);
- `bundles["dist/index.js"]`: 438,683/447,456 -> **438,861 / 447,638**
  (+178 B / +0.0406 %, within the 2 % stop);
- compat unchanged 18,761/19,136 and 300/306.

Declaration hashes/manifest/public hashes/counts were byte-identical to the
measured baseline; `test/tooling/build-parity.test.ts`
`EXPECTED_REPORT_SHA256`/`expectedPreChangeBytes` updated (manifest/public/
counts left baseline), and `test/report/display-uri-hardening-s9.test.ts`
report prefix updated to `2d977a76` + bundle ceilings to 521,890/447,638 (public
declaration and display-path prefixes unchanged). `npx vitest run
test/tooling/build-parity.test.ts test/report/display-uri-hardening-s9.test.ts
test/tooling/report-surfaces.test.ts` - **3 files passed, 387 tests passed**.

### 5.3 Documentation and backlog

Edited: `docs/I18N.md` (MiB report units/CLI MB boundary, NBSP count separator,
English plural agreement, `details.matrixHint`, 232/21 key parity),
`docs/LIMITATIONS.md` (B-070 resolved and removed deferral, slowest
`.slowestItem` print rule, Print/PDF slowest rows, updated incident-density
historical/current asset sizes), `docs/PRODUCT.md` (tag filter readability,
slowest print integrity, report size MiB), `docs/ARCHITECTURE.md` (tag title
sync/compaction + 17,490 B/`ce8f86cf…`, `.slowestItem`/overflow-wrap and
46,371 B/`b14c9866…`, `format.ts` NBSP/MiB, parity and characterization/golden
pins), `DESIGN.md` (component/measured size notes, count/overflow-wrap/MiB and
report polish facts), `docs/BACKLOG.md` (B-070 moved to Resolved; removed
Details matrix caption, MB label, English singular grammar and slowest row
print break triggers; added resolved entries naming the change; historical
dated quotes untouched). `docs/CHANGELOG.md` was not edited.

`npx vitest run test/docs/` - **18 files passed, 121 tests passed**;
`npm run format:check` - passed (436 files). Historical incident-density pins
(`46,298 B`, `0bba59d6…`, `c1800e45…`, `01e91040…`, `17,492 B`) were preserved
alongside new measured facts.

### 5.4 Local commit

- `c7512fd26e8c8a0d5c60209c35d45109aa54ff52` (`c7512fd`) -
  `chore(report): re-pin report polish assets, parity and docs (#42)`.
  22 files changed (218 insertions, 113 deletions): locales/generated
  catalogs/styles were already committed in slices A-C; this commit staged
  explicit re-pin tests, `parity.json`, two goldens, `src/render/format.ts`,
  `DESIGN.md` and six docs files. Hygiene passed before commit; no push, no
  trailers.

## Tasks 6.1-6.2 - full local gate and DROP-IN validation

### 6.1 Full local gate (all green, 2026-12-31)

- `npm run hygiene` - exit 0: `checked 1344 tracked files and 1067 commits`,
  `ratchet: ok (385 files checked, 14 allowlisted, 55 over soft)`.
- `npm run check` - exit 0: i18n check 29 passed; assets regenerated
  (catalogs 232 keys/2 locales, styles 46,371 + 1,350 B, client 17,490 B /
  baseline 3,353 B); typecheck; lint; knip exit 0 with 2 pre-existing config
  hints; format:check; build; `test:coverage` **228 files passed, 4650 passed /
  64 skipped (4714)**, coverage statements 96.54%, branches 92.67%, functions
  97.41%, lines 97.56% (floors 93/86/95/95).
- `npm run test:e2e` - exit 0: **933 tests: 907 passed, 26 skipped (3.5 m)**
  across Chromium, Firefox and WebKit at 320/390/768/1024/1440 px plus 320 px
  at 200 % text zoom; all 30 `tags.spec.ts`, 24 `slowest.spec.ts` (PDF
  Chromium-only smoke passed, 2 engine skips), 30 Slice-C specs (empty-runs,
  size-diagnostics, count-labels) and full matrix green.
- `npm run package:check` - exit 0: build, pack 106 entries, `publint` all
  good, `attw` node16/bundler green (expected node10 ignore), no forbidden
  paths.
- `openspec validate report-filter-print-polish --strict` - exit 0,
  `Change 'report-filter-print-polish' is valid`, zero warnings.
- `openspec validate --specs` - exit 0, **10 passed / 0 failed** (same 16
  pre-existing long-requirement warnings in unchanged main specs).
- Measured post-change `REPORT_CSS` 46,371 B / `b14c9866…`, `CLIENT_SCRIPT`
  17,490 B / `ce8f86cf…`; parity report `2d977a76…`, bundles 511,657/521,890
  and 438,861/447,638, compat 18,761/300 under 19,136/306; goldens
  75,055 B/`2c7841d3…` and 79,365 B/`637c8a3a…`; characterization 20 hashes
  re-pinned; declarations/manifest/counts unchanged.

### 6.2 DROP-IN validation (five pinned host rows + fixtures)

Built `dist/cli.js` from the final tree; host evidence root
`%TEMP%\tolkira-report-filter-print-polish-hosts` (script under
`%TEMP%\opencode\report-polish-host-finalize.mjs`; `results.json` and outputs
not committed). Host: Windows 11 Pro `10.0.26300`, Node `v26.15.1`, npm
`12.2.3`, Playwright `1.66.1` / Chromium `161.0.8219.4`. Inputs reused from
`%TEMP%\tolkira-0.8.0-host-row1..5` (six variants: row 1 story JSON; row 2
`out.json` + `out.ndjson`; row 3 Playwright JSON; row 4 Surefire directory; row
5 Cucumber-JVM JSON) plus `display-uri-s9.ndjson`, `tags.ndjson` and
`all-statuses.ndjson` fixtures; host suites/Maven/Docker/shim sidecar/pack not
re-invoked.

All passed (`failures: []`):

- Summary JSON (default/static/German/baseline) and baseline CI Markdown were
  byte-identical to post-#43 `tolkira-incident-density-hosts` references on all
  six variants and the fixture; default fixed-clock emails were byte-identical
  to fixed-clock references for all six variants (4,929 / 4,963 / 4,963 / 4,699
  / 4,697 / 4,476 B).
- HTML default deltas +77..+83 B, static +79..+85 B, German +76..+82 B,
  baseline +77..+83 B vs post-#43 references; after normalizing shared CSS
  (+73 B), scripted client (-2 B) + CSP, report-size footer digits, matrix hint
  (+4 B), singular English `triage.lead` (+1 B per occurrence, where 1 of 2),
  `format.passedOfAttempted` singular and NBSP count-pair bytes (2-6 B), all 27
  host/fixture HTML files were byte-identical to post-#43; no MiB row was
  triggered on the host corpus (<1 MiB) and no unexpected diff was found.
- Chromium browser smoke: 21 host/fixture page checks (six host defaults at
  1440x900, 390x844, 320x700 at 200% plus fixture default/static/de at
  390x844): zero errors/requests, overflow 0/<=1 px, counts matched summaries,
  CSP/client/static script checks, NBSP count pills and new hint present.
- Tag fixture (`tags.ndjson`) at 390 and 320/200%: initial `title` empty,
  selecting `@feature-tag` set value/title/`?tag=@feature-tag`, accessible name
  `Tag`, option values unchanged, `?tag=` restore matched, clear emptied both,
  select stayed within viewport with 0 overflow.
- Slowest fixture (`all-statuses.ndjson`, `--slowest 3`): 3
  `triageItem slowestItem` rows; Chromium screen `breakInside: auto` for slowest
  and ordinary triage rows, print `avoid` for slowest and `auto` for ordinary;
  CLI `--pdf --pdf-header --pdf-page-numbers --title "Report polish HOST"`
  produced valid 6-page A4 PDF 595.91998x842.88 pt / 152,241 B (report
  92,467 B).

Detailed host-row record appended to `docs/DROP-IN-VALIDATION.md` dated
2026-12-31; no screenshots or host artifacts committed. Tasks 5.1, 5.2, 5.3,
5.4, 6.1 and 6.2 are complete; 6.3 reviews and 6.4 handover remain for the
coordinator.

## Review fixer — post-review blockers, docs and final gate (2026-12-31)

Starting HEAD `2069b3415877599b6655b835c59798b106748afa` (`2069b34`). Only
tests, docs and this evidence file changed; no production, CSS, catalog,
asset, workflow, package, pin, parity or fixture change (verified
`git diff --exit-code -- src scripts test/fixtures/build/parity.json
test/helpers/asset-pins.ts package.json package-lock.json` empty).

### Blockers fixed

- **SCR 1 — filter-reset title clearing:** added
  `test/e2e/tags.spec.ts:361` `clears the active tag title when a hash reveal
  resets filters`. It loads the existing `wideReport` with
  `?tag=@scenario-tag-1#<Long tag scenario 2 id>`, waiting for the
  `clearAllFilters()`/hash-reveal reset, and asserts the select value is `''`,
  `select.title` is `''`, `?tag=` is removed (`currentTag` null), the hash
  remains and the revealed scenario is visible. Runs on Chromium, Firefox and
  WebKit with no new fixture. `test/e2e/tags.spec.ts` is now 505 lines (95 under
  e2e soft 600).
- **SCR 2 — 320 px/200 % matrix-hint assertion:** added
  `test/e2e/matrix-hint.spec.ts:105` (new focused spec, 138 lines; 462 under e2e
  soft). It renders the existing `legacy/happy.json` fixture in English and
  German, opens Details at 320 px/200 % text and asserts the `.matrixHint` has
  the exact localized reported-results copy, is visible, stays inside the
  viewport and its container, wraps to multiple line rects within the container
  (`scrollWidth - clientWidth <= 1`), the document has no horizontal overflow
  (`<= 1`) and no console/page errors or non-file/data requests occur. Runs on
  Chromium, Firefox and WebKit.

### DAR stale-doc fixes

- `docs/AGENT-INTERFACE.md:1012` — report row unit changed from one-decimal `MB`
  to one-decimal `MiB` with non-breaking space before the unit, plus the
  report-shell `MiB` vs CLI `MB` boundary.
- `DESIGN.md:332` — opening current-state sentence now records measured
  `CLIENT_SCRIPT` 17,490 B / 10 B to the 17,500 B cap / 9 B strict margin; the
  post-#43 baseline `17,492 bytes` (8 B to cap / 7 B strict) is labelled
  historical in the incident-density clause.
- `docs/COMPARISON.md:65` — measured stylesheet source `53,275 B` (verified
  `src/render/report.css` length 53,275) and embedded minified `46,371 B`
  (verified `REPORT_CSS`); `test/docs/incident-density-docs.test.ts:71` current
  size pins updated accordingly (no assertion weakened or removed).
- `docs/DROP-IN-VALIDATION.md:2251` and this file — default report delta range
  corrected to `+77..+83 B` (enumerated minimum is row 5 at `+77`); singular
  English `triage.lead` delta corrected from `+2 B` to `+1 B` per occurrence
  (`+1 B per occurrence, where 1 of 2`).
- This file opening snapshot marked as historical slice records (Slices A/B)
  with later sections and this fixer section recording the final state; STR
  arithmetic corrected (`test/e2e/helpers.ts` 511 lines = 111 over helper soft
  400 / 89 under hard 600; `render-incident.test.ts` baseline 1,057 -> 1,059;
  `count-labels.spec.ts` final 348 lines = 252 under soft / 652 under hard).
- `docs/I18N.md:144` and `:331` — `format.megabytes` catalog uses an ASCII
  space and `sizeLabel()` inserts the non-breaking space at render time;
  `:323` clarifies all four English values change, only
  `details.matrixHint` and `format.megabytes` change German values, while the
  German plural messages stay unchanged.

### Optional test strengthening (item 7)

- Not applied: `test/e2e/count-labels.spec.ts` remains 348 lines with its
  existing bounds/overflow assertions; stronger `labelRects.length` exact
  per-container counts were not proven deterministic across all engines at
  320 px/200 % text. Recorded as an accepted non-blocking note.

### Accepted non-blocking notes (no code change)

- `src/render/format.ts` exported JSDoc and `src/render/details.ts` comment
  still say `MB` deliberately to keep declaration-manifest/byte identity
  (documented; resolve only when a declaration change is allowed).
- Slowest print `break-inside: avoid` is best-effort for a row taller than a
  page, the same caveat as `.scenario`.
- The tag `<select>` selected label is still visually clipped at 320 px/200 %
  text; its `title` tooltip is synced by JavaScript, native options remain
  accessible, and no-JS reports have no title (acceptable under approved D1).
- DROP-IN evidence root `%TEMP%` reference is generic and not a committed
  artifact path.
- `count-labels` source-card measurement locally injects
  `display:block!important` (documented in the test) because the strip is
  hidden by design below 560 px.
- Tag keyboard use is checked by focus + native select; there is no
  programmatic keyboard-change e2e.
- English descriptions for the four updated catalog keys are description-only
  pins except the exact-pinned `format.megabytes` description.
- No committed >=1 MiB attachment report-row fixture; unit tests cover
  `sizeLabel`/`exactSizeLabel`.

### Focused and final gate results (all green, 2026-12-31)

- `npx playwright test test/e2e/tags.spec.ts test/e2e/matrix-hint.spec.ts
  --reporter=line` — **36 passed (15.2 s)**, 12 per engine (11 `tags.spec.ts`
  + 1 `matrix-hint.spec.ts`) on Chromium, Firefox and WebKit.
- `npx vitest run test/docs --reporter=dot` — **18 files passed, 121 tests
  passed**.
- `npm run check` — exit 0: i18n 29 passed; assets regenerate 232 keys / 2
  locales, styles 46,371 + 1,350 B (53,275 + 1,830 source), client 17,490 B /
  baseline 3,353 B; typecheck; lint; knip exit 0 with 2 pre-existing config
  hints; format:check 437 files; build; `test:coverage` **228 files passed,
  4650 passed / 64 skipped (4714)**, coverage 96.54% statements / 92.67%
  branches / 97.41% functions / 97.56% lines.
- `npm run test:e2e` — exit 0: **939 tests: 913 passed, 26 skipped (3.3 m)**
  across Chromium, Firefox and WebKit (previous final 933: 907 passed / 26
  skipped; +6 passed = two new tests per engine); includes all 33
  `tags.spec.ts` tests, all 3 `matrix-hint.spec.ts` tests, `performance.spec.ts`
  3/3 passed (one budget test per engine) and the full viewport matrix.
- `npm run hygiene` — exit 0: `checked 1344 tracked files and 1068 commits`,
  `ratchet: ok (385 files checked, 14 allowlisted, 55 over soft)`.
- `npm run package:check` — exit 0: build, pack 106 entries, publint all good,
  attw green (expected node10 ignore), no forbidden paths.
- `openspec validate report-filter-print-polish --strict` — exit 0, change
  valid, zero warnings; `openspec validate --specs` — exit 0, **10 passed /
  0 failed** (same 16 pre-existing long-requirement warnings).
- `npx oxfmt --check` on changed test files — exit 0; `git diff --check` —
  exit 0; pins/assets/default bytes unchanged (46,371 B CSS, 17,490 B client,
  report/parity hashes unchanged).

## CI fix follow-up — matrix hint wrap at 320 px/200 % (2026-12-31)

All values in the sections above (`REPORT_CSS` 46,371 B / `b14c9866…`, source
53,275 B, report SHA `2d977a76…`, bundles 511,657/521,890 and 438,861/447,638,
goldens 75,055/79,365 B, etc.) are historical measurements at `249ead5` before
this follow-up; current values are recorded below.

### CI failure and product CSS fix

- CI run **52914482896** on `249ead5`: only `e2e (chromium)` failed, at
  `test/e2e/matrix-hint.spec.ts:105` (`hint overflow` expected `<= 1`, received
  `12`) for the 320 px/200 % `.matrixHint` check on Chromium Linux fonts;
  Firefox, WebKit and `e2e-macos` passed. Cause: the base `.matrixHint` rule
  (`display:none`, shown at `max-width:560px` with `font-size:0.75rem`) had no
  `overflow-wrap:anywhere`, so a long hint word could overflow the narrow
  panel. The existing test stays unchanged.
- Fix in `src/render/report.css:392`:
  `.matrixHint { display: none; overflow-wrap: anywhere; }` (minimal; hint
  wording unchanged). Source `src/render/report.css` 53,275 -> **53,300 B**
  (+25 B); `npm run assets` regenerated `src/render/styles.ts`.
- Assets after regeneration: `REPORT_CSS` **46,394 B** / SHA-256
  `6b31180c13d49a138044659802901b3346b8a5fc6db89e441c18873a50fcea35`
  (+23 B vs 46,371 B, +96 B vs post-#43 46,298 B: `.slowestItem` +13 B,
  grouped count wrap +60 B, `.matrixHint` wrap +23 B);
  `CLIENT_SCRIPT` **17,490 B** / `ce8f86cf…` unchanged (10 B under the 17,500 B
  cap); `BASELINE_CSS` 1,350 B / `adb86407…` and `BASELINE_SCRIPT` 3,353 B /
  `90da237b…` unchanged.

### Re-pin cascade (measured, inspected)

- `test/helpers/asset-pins.ts`: `REPORT_CSS_SHA256` `b14c9866…` ->
  `6b31180c13d49a138044659802901b3346b8a5fc6db89e441c18873a50fcea35`.
- Goldens regenerated with `npx vitest run -u test/render/render-golden.test.ts`
  (only the two golden files changed): `minimal.html` 75,055 -> **75,078 B**
  (+23 B) / `a106e0de9844ed6b15b94db594e0de3c181a2698f0cf27c791edfc4895fb5289`;
  `attachments-presentation.html` 79,365 -> **79,388 B** (+23 B) /
  `c9139ff74650a1807bcc0c5d1cdb8fad4ef4c670d12b1c40710a0d1790135d95`.
  Normalized diff verified the only changes are the `.matrixHint`
  `overflow-wrap:anywhere` CSS addition (+23 B) and the footer report-size
  digits (`75055 -> 75078`, `79365 -> 79388`).
- `test/render/render-characterization.test.ts`: re-pinned 20 hashes (9 fixture
  rows, Trends two-run row, 10 option rows); summary-minus-example stays
  6,152 B / `88c7fb25…`. New hashes:
  - fixtures: screenshot `b3c03880…`, all statuses `1a8fc0a7…`, empty statuses
    `5a8a6770…`, examples tables `69a07dac…`, legacy happy `72ef10f5…`,
    legacy failed `ba9d7181…`, playwright real run `bddb3b13…`, playwright two
    files `4260595e…`, playwright skipped no steps `1128342c…`;
  - Trends: `268ca8a1…`;
  - options: default `2373165c…`, static `6bb55e7f…`, German locale
    `b04b5618…`, baseline `7921a510…`, history and Trends `61751bd2…`,
    attachments `f98aaf94…`, empty run `8ef2865a…`, static + locale
    `afd09542…`, baseline + history `901a7e81…`, static + attachments
    `55f234f4…`.
- Report hash pins: `slowest-s14` / `slowest-cli-s14` `PLAIN_*_REPORT_SHA256`
  `5dc4cc8a…` -> `2a2990e0…`; PDF S17 `DEFAULT_REPORT_SHA256` `f9715e54…` ->
  `d2310dab…`; PDF S18 `76a755a3…` -> `613aa280…`; third-party
  static `e13043e6…` -> `1fdc2584…`; logo report `49ba61e6…` -> `6f3a5727…`;
  S28 `ci-full` `1725c6e1…` -> `ba6bd79a…`, `ci-url-only` `49f01de2…` ->
  `6e9441a2…`, `ci-unsafe` `904e4426…` -> `eceb0eed…`;
  `redact-paths-report.test.ts` baseline 80,721 B / `2f753fa3…` -> **80,744 B**
  (+23 B) / `943e20f2…` and CSS pin 46,371 -> 46,394 B.
- Guarded parity update via
  `npm run parity:update -- "--baseline=report-filter-print-polish over incident
  density on 0.9.2 release on 0.9.1 on 0.9.0 baseline 2b57000"`: diff only
  allowed fields — `report.sha256` `2d977a76…` -> `72ef10f5…` (legacy happy),
  `dist/cli.js` **511,680 / 521,913** (+23 B vs 511,657/521,890; +201 B vs
  pre-change 511,479), `dist/index.js` **438,884 / 447,661** (+23 B vs
  438,861/447,638; +201 B vs pre-change 438,683), compat unchanged
  18,761/300 under 19,136/306; declarations/manifest `13e5e7d1…`/public hashes/
  counts 83/90/106 unchanged. `test/tooling/build-parity.test.ts`
  `EXPECTED_REPORT_SHA256`/`expectedPreChangeBytes` and
  `test/report/display-uri-hardening-s9.test.ts` report prefix `72ef10f5` +
  ceilings 521,913/447,661 updated; targeted
  `build-parity.test.ts` + `display-uri-hardening-s9.test.ts` +
  `report-surfaces.test.ts` **3 files, 387 tests passed**.

### Docs and evidence updated

- `DESIGN.md`: report-polish paragraph and styling-policy/decision notes now
  record 46,394 B / `6b31180c…` (+96 B), bundles 511,680/521,913 and
  438,884/447,661, parity report `72ef10f5…`, goldens 75,078/79,388 B and
  `.matrixHint` wrap.
- `docs/ARCHITECTURE.md`: both `REPORT_CSS` notes now 46,394 B / `6b31180c…`
  (+96 B breakdown), parity report `72ef10f5…`, bundles 511,680/438,884 B
  (+201 B over pre-change) with ceilings 521,913/447,661, goldens 75,078/79,388
  B.
- `docs/COMPARISON.md`: source stylesheet 53,300 B (+25), embedded minified
  46,394 B (+23); `test/docs/incident-density-docs.test.ts` pins updated to
  `53,300 B` / `46,394 B`.
- `docs/LIMITATIONS.md`: current report-polish `REPORT_CSS` 46,394 B.
- `docs/DROP-IN-VALIDATION.md` 2026-12-31 row: added the wrap-fix addendum
  (46,371 -> 46,394 B adds exactly 23 B to every report HTML; default deltas
  +100..+106 B, static +102..+108 B, German +99..+105 B, baseline +100..+106 B;
  listed absolute sizes +23 B; summary/CI/email unchanged; host rows were not
  re-run, derived from the original measurement plus the 23 B shared-CSS
  delta).
- `review-evidence.md` and `tasks.md` were not edited by this fixer.

### Final gate results after CSS fix (all green, 2026-12-31)

- `npm run check` — exit 0: i18n 29 passed; assets 232 keys / 2 locales, styles
  46,394 + 1,350 B (53,300 + 1,830 source), client 17,490 B / baseline 3,353 B;
  typecheck; lint; knip exit 0 with 2 pre-existing config hints; format:check
  437 files; build; `test:coverage` **228 files passed, 4650 passed / 64 skipped
  (4714)**, coverage 96.54 / 92.67 / 97.41 / 97.56.
- `npm run test:e2e` — exit 0: **939 tests: 913 passed, 26 skipped (4.6 m)**
  across Chromium, Firefox and WebKit; `matrix-hint.spec.ts:105` passed on all
  three engines (Chromium 0.6 s, Firefox 2.2 s, WebKit 1.7 s in the run). The
  first full run after the fix hit 5 Firefox timeout flakes in unrelated
  `clipboard.spec.ts`/`count-labels.spec.ts` tests; a targeted Firefox rerun of
  those specs plus `matrix-hint.spec.ts` passed 12/12 (13.8 s) and the second
  full run was green.
- `npm run hygiene` — exit 0: `checked 1346 tracked files and 1069 commits`,
  `ratchet: ok (386 files checked, 14 allowlisted, 55 over soft)`.
- `npm run package:check` — exit 0: build, pack 106 entries, publint all good,
  attw green (expected node10 ignore), no forbidden paths.
- `npx vitest run test/docs --reporter=dot` — **18 files passed, 121 tests
  passed**.
- `openspec validate report-filter-print-polish --strict` — exit 0, change
  valid, zero warnings; `openspec validate --specs` — exit 0, **10 passed /
  0 failed** (same 16 pre-existing long-requirement warnings).
- `npx oxfmt --check` on changed files and `git diff --check` — exit 0. Only
  three fixture files changed (`parity.json`, `minimal.html`,
  `attachments-presentation.html`; 172 fixtures preserved); no dependency,
  package or lockfile change; pins updated only to measured intentional report
  bytes.
