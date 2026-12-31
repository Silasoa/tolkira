# Gate evidence — incident-panel-density (#43)

Date: 2026-12-31. Branch `main`, pre-change baseline HEAD `2dd248c`.
Uncommitted TDD-Red slice; no production code, workflow, package, dependency or
pin fixture was edited. No model names.

## Task 2.1 — TDD-Red failures (uncommitted test/evidence edits)

Pre-change baseline values measured at HEAD `2dd248c` are recorded in
[`pir-dxr-evidence.md`](pir-dxr-evidence.md): `CLIENT_SCRIPT` 17,492 B /
`68d10a20…`, `BASELINE_SCRIPT` 3,353 B, `REPORT_CSS` 46,074 B /
`45e90718…`, `renderIncident(..., staticMode=true)` SHA
`f9eb01e6…`, default/static `screenshot.ndjson` report hashes, parity
`report.sha256` `b4418979…`, 21 `client.*` keys.

Files edited or created (line counts after formatting):

| File | Lines | Change |
| --- | ---: | --- |
| `test/render/incident-density.test.ts` | 799 | New focused unit suite (soft 800 / hard 1,200; 799 lines, 1 under soft, 401 under hard); 10 tests in `incident summary and detail roles` + 4 in locale/static/exports = 14 (the four documentation-pin tests added in task 4.3 were moved to `test/docs/incident-density-docs.test.ts` by the review fixer; see fixer section) |
| `test/docs/incident-density-docs.test.ts` | 81 | Documentation-pin tests moved from the render suite (unit/docs bucket, well under soft); 5 doc tests |
| `test/render/render-incident.test.ts` | 1,057 | Deliberate contract updates: summary drops error preview/meta duplicates, detail keeps full error/copy/attachments and omits `.detailMeta`, interactive incident text attachments closed (0 open of 3), earlier-attempt metadata moves to summary |
| `test/render/render-triage.test.ts` | 316 | Deliberate contract updates: lead feature reason omitted (no `.triageReason`/`First failure:`); added non-lead failed feature keeping escaped 120-character reason with ellipsis |
| `test/report/final-attempt-s19.test.ts` | 635 | Deliberate contract updates: `Final attempt`/`Letzter Versuch` in incident summary, incident detail `.detailMeta` omitted, incident retry row has no second detail; passed scenario row `detailMeta` stays pinned in the single-attempt/empty-earlier test |

`test/input/featureless-messages-s8.test.ts` was checked: all its
metadata/incident assertions either use all-passed fixtures (scenario-row
`detailMeta` stays) or assert the incident summary source/feature fields and
full error inside the panel (both retained), so no assertion was affected and
no edit was made.

Run command:

`npx vitest run test/render/incident-density.test.ts test/render/render-incident.test.ts test/render/render-triage.test.ts test/report/final-attempt-s19.test.ts`

Result: exit 1 — **4 files failed / 0 passed (4 files); 26 tests failed / 49
passed (75 total)**.

Per-file breakdown:

- `test/render/incident-density.test.ts`: **13 failed / 1 passed (14)**. The
  passing test is the runtime export/signature pin (`renderIncident` and
  `selectIncident` are the only runtime exports; `renderIncident.length` is
  2; omitted/`false` static argument match). Red themes from missing new
  behavior:
  - summary still renders `<span class="incidentErrorLead">` error previews
    (first failure, long stack, before/after hook, final attempt, hostile
    escaping, baseline, German, static tests);
  - incident detail still renders `<div class="detailMeta">` (diagnostics,
    failed step without message, compact marker seam via
    `renderScenarioDetail(..., 'scenarioDetail incidentCompact')`);
  - summary lacks the moved `Rule: Outline rule` metadata;
  - triage lead feature still renders `.triageReason` / `First failure:`;
  - interactive incident text attachments are still open (static/compact
    assertions run after the summary failure).
- `test/render/render-incident.test.ts`: **7 failed / 31 passed (38)**:
  summary error preview/`incidentErrorLead` still present; detail still has
  `.detailMeta` on single, hook, retry and no-message cases; 3 interactive
  incident text attachments still open instead of 0; long error still in
  summary.
- `test/render/render-triage.test.ts`: **2 failed / 9 passed (11)**:
  incident-lead triage row still has `.triageReason` (existing index test and
  new lead/non-lead reason test).
- `test/report/final-attempt-s19.test.ts`: **4 failed / 8 passed (12)**:
  incident retry still has one `.detailMeta` (en/de), `renderIncident` still
  contains `.detailMeta`, and the screenshot incident detail still contains
  `.detailMeta` while the passed scenario row keeps its meta.

Hygiene checks on the Red edits:

- `npx oxfmt --check` on the 4 edited/new test files: exit 0 (`All matched
  files use the correct format`).
- `git diff --check`: exit 0.
- `npx tsc --noEmit`: exit 0.
- `npm run hygiene`: exit 0 — `checked 1330 tracked files and 1057 commits`,
  `ratchet: ok (379 files checked, 14 allowlisted, 54 over soft)` (Red-stage
  count; the final tree is 55 over soft, see task 3.1/5.1 and the fixer
  section).
- `git diff --exit-code -- src scripts package.json package-lock.json`: exit
  0 (no production, script, package or lockfile diff).
- `git status --short`: only the 3 modified test files, the new
  `test/render/incident-density.test.ts`, and the two untracked sibling change
  folders (`incident-panel-density`, `report-filter-print-polish`). Edits are
  left uncommitted for the implementer.

Task 2.1 is complete.

## Task 2.2 — Slice 1 GREEN (surface roles and incident content once)

Date: 2026-12-31. Implemented on HEAD `2dd248c` without changing exported
signatures; Slice 2 (`.logBox` wrapper, log-copy client selector) and tasks
4.x/5.x were not started. The Slice 2 attachment work assigned to this slice
only passes `openAttachments=false` from `renderIncident` and adds the
`incidentCompact` detail marker; static attachments already open through the
existing `staticMode` branch in `attachments.ts`.

Files edited (production):

| File | Change |
| --- | --- |
| `src/render/incident.ts` | Summary drops the failed `incidentErrorLead` preview while keeping diagnostic/status leads; adds localized `report.ruleMeta` span when `scenario.ruleName`; `renderIncident` calls `renderScenarioDetail(..., false, 'scenarioDetail incidentCompact')`; copy facts, static toggle/id omissions and exports unchanged |
| `src/render/scenarios.ts` | `scenarioBody` omits `.detailMeta` only when `detailClass` contains `incidentCompact`; description, steps/hooks, earlier attempts, notices, attachments and copy actions unchanged |
| `src/render/triage.ts` | first-failure reason excerpt computed only when the first failed scenario id differs from `incidentId`; counts, links, caps, rest disclosure and exported signature unchanged |
| `src/render/report.css` | `.incidentCause` compacted from grid to one wrapping flex label + step/hook line; status-token `.incident.fail/.pending/.undefined/.ambiguous .incidentCause`, `.incidentErrorLead` role rules, contrast and focus rules untouched; no `.logBox` added |
| `src/render/styles.ts` | Regenerated with `npm run assets` (CSS only); `src/render/client-bundle.ts` and `src/i18n/catalogs.ts` unchanged (`git diff` empty for both) |

Test files: the new `test/render/incident-density.test.ts` and the deliberate
Red updates in `test/render/render-incident.test.ts`,
`test/render/render-triage.test.ts` and `test/report/final-attempt-s19.test.ts`
are included. No Red test was deleted, skipped or loosened; two assertions in
`incident-density.test.ts` were corrected equivalence-preservingly after GREEN:

- Row error-text check: `row` is the opening-tag markup and carries the
  required `data-search` index (error messages stay searchable per the main
  spec "Keep hook data searchable and safe"). The check now strips only
  `data-search` and still asserts no error text in the row markup and no
  `<pre class="error">`.
- Long stack trace: `stepResultMessage` trims the message (existing model
  behavior), so the expected full error block uses `message.trim()`; the
  complete 120-line stack is still compared exactly.

Measured generated assets after `npm run assets`:

| Fact | Pre-change (`2dd248c`) | Post-change (Slice 1) | Delta |
| --- | --- | --- | --- |
| `CLIENT_SCRIPT` bytes | 17,492 B | **17,492 B** | **0 B** (strict budget `< 17,500 B`, headroom 7 B) |
| `CLIENT_SCRIPT` SHA-256 | `68d10a207e1b519218acc68fcdc3234e4049cabaa4ae333872d3982451c45604` | `68d10a207e1b519218acc68fcdc3234e4049cabaa4ae333872d3982451c45604` | unchanged |
| `REPORT_CSS` bytes | 46,074 B | **46,116 B** | **+42 B** |
| `REPORT_CSS` SHA-256 | `45e9071847cc5be5ada5ed7cf61b1623bb39ea8a5cbf7732ba9827f9cc25c492` | `bab8144207c22cde016a563a8a7c4db81f4c37cc7195f9b089c7707f90848162` | changed (intentional, re-pin in task 4.1) |
| `BASELINE_SCRIPT` bytes | 3,353 B | 3,353 B | unchanged (budget 6,000 B) |
| `BASELINE_CSS` bytes | 1,350 B | 1,350 B | unchanged |

`npm run assets` output: `catalogs.ts 232 keys, 2 locales`;
`styles.ts 46116 + 1350 bytes (52978 + 1830 source)`;
`client-bundle.ts 17492 bytes (budget 17500), baseline 3353 bytes (budget 6000)`.

Focused tests (all green):

- `npx vitest run test/render/incident-density.test.ts test/render/render-incident.test.ts test/render/render-triage.test.ts test/report/final-attempt-s19.test.ts`: **4 files passed / 75 tests passed**.
- `npx vitest run test/render/render-incident-html.test.ts test/render/incident-collapse-s25.test.ts test/render/render-triage.test.ts`: **3 files passed / 28 tests passed**, including the `.incident` and `.incidentErrorLead` status-token/contrast tests (`render-incident-html.test.ts`).

Checks: `npx tsc --noEmit` exit 0; `npm run lint` exit 0; `npm run lint:dead` exit 0; `npx oxfmt --check` on all changed/new files exit 0; `git diff --check` exit 0; `npm run hygiene` exit 0 (recorded before commit). Broader report hash/golden/asset-pin tests remain red until the intentional re-pins in task 4.1 and were not re-pinned in this slice.

Task 2.2 is complete.

## Task 3.1 — Slice 2 TDD-Red failures (uncommitted test/evidence edits)

Date: 2026-12-31. Branch `main`, HEAD `7b37091` (Slice 1 GREEN committed;
nothing pushed). Only test and evidence edits; no production code, script,
package, lockfile, asset or fixture change. No model names.

Files created or edited (line counts after formatting):

| File | Lines | Change |
| --- | ---: | --- |
| `test/render/incident-attachments-density.test.ts` | 333 | New focused Slice 2 unit suite (soft 800 / hard 1,200; 867 under hard): 6 tests for closed interactive text/JSON/URI-list/log disclosures, inline screenshot with `.shotButton`, static open disclosures/no controls/no wrapper, scripted `.logBox` structure with hidden sibling button, log/JSON escaping, earlier-attempt text attachments, and client hidden-initializer/selector/budget |
| `test/e2e/incident-density.spec.ts` | 569 | New focused Slice 2 e2e suite (soft 600 / hard 1,000; 31 under soft): first-viewport failure/error/screenshot and absent triage reason; closed summaries; collapsed-log keyboard copy and live region; summary reveals body; JSON escaping; screenshot lightbox; static open/no controls/scripts; Chromium print/PDF expansion and afterprint restore; no-JS native closed disclosures; S24 filters/S25 toggle+deep links/baseline `?change=`; German labels/plural/copy feedback; 320 px/200 % text and dark overflow/contrast |
| `test/e2e/incident-density-helpers.ts` | 133 | New e2e-local fixtures (`densityRun`, `oldDensityRun`, `germanDensityRun`) and `.logBox`/contrast helpers (helper soft 400 / hard 600) |
| `test/e2e/parity-metadata.spec.ts` | 316 | Deliberate update: log locator moves to the `.logBox` wrapper; opens the summary, then resolves the copy button from the wrapper (copy from open log) |
| `test/e2e/redact-paths.spec.ts` | 384 | Deliberate update: first test opens the collapsed text/log attachment disclosures before asserting visible raw/redacted text; clipboard test moves the log copy locator to `.logBox` |
| `test/report/redact-paths-report.test.ts` | 412 | Deliberate update: `attachmentBlock` includes the `.logBox` wrapper for log attachments so the copy-log and `<pre class="ansiLog">` assertions remain valid; two pre-existing Slice 1 baseline pin assertions fail on current `HEAD` (see below) |
| `test/render/render-hooks.test.ts` | 117 | Deliberate update: stale Slice 1 assertion `Before — hook boom` (removed triage lead reason) replaced by incident cause label/step checks and absence of the old combined excerpt; passes now |

Existing-test checks: `render-incident.test.ts`, `render-incident-html.test.ts`,
`render-static.test.ts`, `render-retry-evidence.test.ts`, `render-print.test.ts`
and `attachments.spec.ts` were reviewed; their remaining attachment assertions
either match the approved collapsed default or are task 4.1 pin work, so no
further edit was needed in this task.

Unit RED command:

`npx vitest run test/render/incident-attachments-density.test.ts test/render/incident-density.test.ts test/render/render-incident.test.ts test/render/render-incident-html.test.ts test/render/render-static.test.ts test/render/render-hooks.test.ts test/render/render-print.test.ts test/render/render-retry-evidence.test.ts test/render/client-bundle.test.ts test/report/redact-paths-report.test.ts`

Result: exit 1 — **2 files failed / 8 passed (10 files); 5 tests failed /
112 passed (117 total)**.

- `test/render/incident-attachments-density.test.ts`: **3 failed / 3 passed
  (6)**:
  - `wraps scripted logs in a logBox with the hidden copy button outside details`: `logBox(detail, 'server.log')` is `''` (no `.logBox` wrapper; button currently inside `details.attachmentText`);
  - `follows the closed-default and static-open rules for earlier-attempt text attachments`: `logBox(interactive, 'earlier.log')` is `''` (no wrapper for earlier-attempt log; closed/static text assertions already pass via Slice 1);
  - `keeps the client copy-log hidden initializer and switches the selector to logBox within budget`: generated `CLIENT_SCRIPT` still contains `closest("details")` and lacks `closest(".logBox")`; the hidden-clearing regex, `data-copy-log` loop and `< 17,500 B` budget pass.
  - Passing invariants: interactive closed disclosures + inline `.shotButton` screenshot; log/JSON/URI-list escaping in scripted and static markup; static open disclosures with no `.logBox`/`.logTools`/copy controls/button; 2 of 3 earlier-attempt assertions.
- `test/report/redact-paths-report.test.ts`: **2 failed / 6 passed (8)** —
  pre-existing Slice 1 pin drift on current `HEAD` (`REPORT_BASELINE_BYTES`
  expected 80,790, measured 80,436; `REPORT_CSS` expected 46,074, measured
  46,116) which task 4.1 intentionally re-pins. All behavioral tests,
  including the updated log-block helper, pass; no production or pin edit was
  made here.
- The other 8 files passed (including `incident-density.test.ts`,
  `render-incident.test.ts`, `render-incident-html.test.ts`,
  `render-static.test.ts`, `render-hooks.test.ts`, `render-print.test.ts`,
  `render-retry-evidence.test.ts`, `client-bundle.test.ts`).

E2E RED command:

`npx playwright test test/e2e/incident-density.spec.ts test/e2e/incident.spec.ts test/e2e/incident-toggle.spec.ts test/e2e/incident-filters.spec.ts test/e2e/parity-metadata.spec.ts --reporter=line`

Result: exit 1 — **Running 135 tests across Chromium/Firefox/WebKit; 25
failed / 6 skipped / 104 passed**.

- **Chromium: 9 failed / 0 skipped / 36 passed** — 6 new
  `incident-density.spec.ts` failures (first viewport, copy/keyboard/lightbox,
  Chromium print/PDF, no-JS, German, 320/200 %/dark) + existing
  `incident.spec.ts` copy-log, `incident-toggle.spec.ts` copy-log and updated
  `parity-metadata.spec.ts` log locator; all fail because `.logBox` is absent
  (new locators resolve 0 elements) or the copy button is hidden inside the
  closed `details`/hidden detail.
- **Firefox: 8 failed / 3 skipped / 34 passed** — the same failures minus the
  Chromium-only print/PDF test (skipped); static, S24/S25/baseline and
  regression specs otherwise pass.
- **WebKit: 8 failed / 3 skipped / 34 passed** — same as Firefox; static,
  S24/S25/baseline and regression specs otherwise pass.
- `test/e2e/incident-filters.spec.ts` passed on all engines. New e2e static,
  S24/S25/baseline and (for Chromium) print-path assertions up to the missing
  `.logBox` locator passed; no unexpected regression outside the missing
  wrapper/log-copy visibility.
- Separate `redact-paths.spec.ts` Chromium run after the deliberate updates:
  the first test now passes after opening collapsed attachments; the clipboard
  test remains RED at `.logBox` count 0 as expected until Slice 2 GREEN (other
  4 tests pass).

Hygiene checks on the Red edits:

- `npx oxfmt --check` on the 7 edited/new test files: exit 0 (`All matched
  files use the correct format`).
- `git diff --check`: exit 0.
- `npx tsc --noEmit`: exit 0.
- `npm run hygiene`: exit 0 — `checked 1338 tracked files and 1058 commits`,
  `ratchet: ok (380 files checked, 14 allowlisted, 55 over soft; new untracked
  test files 333/569/133 are all under soft)`.
- `git diff --exit-code -- src scripts package.json package-lock.json`: exit
  0 (no production, script, package or lockfile diff).
- Edits are left uncommitted for the implementer; no push, commit, tag, stage,
  archive or close was performed.

Task 3.1 is complete.

## Task 3.2 — Slice 2 GREEN (collapsed incident attachments, reachable log copy)

Date: 2026-12-31. Implemented on HEAD `7b37091` without changing exported
signatures; Slice 2 only. Tasks 4.x/5.x were not started except the deliberate
3.2 asset build and evidence/pin notes. No model names.

Production files edited:

| File | Change |
| --- | --- |
| `src/render/attachments.ts` | Log branch: scripted mode emits `<div class="logBox"><details class="attachmentText" [open]><summary>...</summary><pre class="ansiLog">...</pre></details><div class="logTools"><button class="copyLog" type="button" data-copy-log aria-label="..." hidden>...</button></div></div>`; static mode emits only `<details class="attachmentText" open>...</details>` with no wrapper/tools. Text/JSON/URI-list/plain/media branches and exported `renderAttachment` signature unchanged; escaping intact |
| `src/render/report.css` | Added `.logBox` flex-wrap layout with `.attachmentText` flex `1 1 14rem`, `min-width: 0`, margin reset, and `.logTools` top-margin reset; existing tokens, focus and print `.copyLog` hide rules unchanged; no new colors/shadow |
| `src/render/report-client.ts` | Only log-copy selector literal `closest('details')` → `closest('.logBox')` (equal minified 7-character literal; no other client change) |
| `src/render/client-bundle.ts` | Regenerated by `npm run assets`; same length, new SHA |
| `src/render/styles.ts` | Regenerated by `npm run assets` |

Test files included from 3.1 Red plus one equivalence-preserving correction:

- `test/render/incident-attachments-density.test.ts` (new)
- `test/e2e/incident-density.spec.ts` (new): in the `without scripting` block
  only, three `toHaveJSProperty('open', ...)` assertions were replaced with
  equivalent `not.toHaveAttribute('open')` / `toHaveAttribute('open', '')`
  checks because Playwright Firefox hangs on `toHaveJSProperty` when
  `javaScriptEnabled: false` (isolated reproduction confirmed direct
  `evaluate` and attribute assertions work; open property is reflected by the
  `open` attribute). No coverage removed or loosened. Two
  `Number.parseFloat(style.outlineWidth)` lint warnings in the same new spec
  were kept because CSS widths carry units (a `Number(...)` coercion returned
  `NaN`); each got an inline `unicorn/prefer-number-coercion` suppression
  comment with reason. No assertion changed.
- `test/e2e/incident-density-helpers.ts` (new)
- `test/e2e/parity-metadata.spec.ts`
- `test/e2e/redact-paths.spec.ts`
- `test/report/redact-paths-report.test.ts` (worker edits kept; `visibleText`
  untouched by this slice — later rewritten as an equivalent manual tag scan
  in separate commit `d5381c3`, the CodeQL #118 fix)
- `test/render/render-hooks.test.ts`

Measured generated assets after `npm run assets`:

| Fact | Pre-change (`2dd248c`) | Slice 1 (`7b37091`) | Slice 2 post-change | Delta vs measured pre-change |
| --- | --- | --- | --- | --- |
| `CLIENT_SCRIPT` bytes | 17,492 B | 17,492 B | **17,492 B** | **0 B** (strict budget `< 17,500 B`, headroom 7 B) |
| `CLIENT_SCRIPT` SHA-256 | `68d10a207e1b519218acc68fcdc3234e4049cabaa4ae333872d3982451c45604` | same | `c1800e457db7837d53406807916230cf9f3ea03a45067ac71ffab2eb4d119309` | changed (selector literal) |
| `REPORT_CSS` bytes | 46,074 B | 46,116 B | **46,298 B** | **+224 B** (+182 B from Slice 1) |
| `REPORT_CSS` SHA-256 | `45e9071847cc5be5ada5ed7cf61b1623bb39ea8a5cbf7732ba9827f9cc25c492` | `bab8144207c22cde016a563a8a7c4db81f4c37cc7195f9b089c7707f90848162` | `0bba59d69dddc184416ada7fb1f4dcf86b49229bc44ed41bab422c65342e2750` | changed (intentional, re-pin in task 4.1) |
| `BASELINE_SCRIPT` bytes | 3,353 B | 3,353 B | 3,353 B | unchanged (budget 6,000 B; SHA `90da237b…` unchanged) |
| `BASELINE_CSS` bytes | 1,350 B | 1,350 B | 1,350 B | unchanged |

`npm run assets` output: `catalogs.ts 232 keys, 2 locales`;
`styles.ts 46298 + 1350 bytes (53193 + 1830 source)`;
`client-bundle.ts 17492 bytes (budget 17500), baseline 3353 bytes (budget 6000)`.

Targeted unit suites (Slice 2 GREEN):

- Command: `npx vitest run test/render/incident-attachments-density.test.ts test/render/incident-density.test.ts test/render/render-incident.test.ts test/render/render-incident-html.test.ts test/render/render-triage.test.ts test/report/final-attempt-s19.test.ts test/render/render-hooks.test.ts test/render/client-bundle.test.ts test/render/render-print.test.ts test/render/render-static.test.ts test/render/render-retry-evidence.test.ts test/render/incident-collapse-s25.test.ts`.
- Result: **11 files passed / 1 failed (12 files); 139 passed / 1 failed (140 tests)**.
  The only failure is the intentional `CLIENT_SCRIPT_SHA256` pin drift in
  `test/render/render-incident-html.test.ts` (`68d10a20…` expected vs
  `c1800e45…` measured), deferred to task 4.1 asset-pin re-pin; all behavioral
  tests in that file pass. No pin was edited in this slice.
- `npx vitest run test/report/redact-paths-report.test.ts`: **6 passed / 2
  failed (8)** — only the known Slice 1/2 pin drift deferred to task 4.1
  (`REPORT_BASELINE_BYTES` expected 80,790, measured 80,644;
  `REPORT_CSS` expected 46,074, measured 46,298). All behavior tests pass.

Focused e2e (Chromium/Firefox/WebKit):

- Command: `npx playwright test test/e2e/incident-density.spec.ts test/e2e/incident.spec.ts test/e2e/incident-toggle.spec.ts test/e2e/incident-filters.spec.ts test/e2e/parity-metadata.spec.ts --reporter=line`.
- Result: **135 tests: 129 passed / 6 skipped / 0 failed** — Chromium 45
  passed, Firefox 42 passed / 3 skipped, WebKit 42 passed / 3 skipped
  (print/PDF engine skips). No assertions weakened.

Additional e2e (Chromium/Firefox/WebKit):

- Command: `npx playwright test test/e2e/responsive.spec.ts test/e2e/static.spec.ts test/e2e/no-js.spec.ts test/e2e/print.spec.ts test/e2e/attachments.spec.ts test/e2e/redact-paths.spec.ts --reporter=line`.
- Result: **129 tests: 125 passed / 4 skipped / 0 failed** — Chromium 43
  passed, Firefox 41 passed / 2 skipped, WebKit 41 passed / 2 skipped.

Checks: `npm run typecheck` exit 0; `npm run lint` exit 0;
`npm run lint:dead` exit 0 (two pre-existing knip config hints only);
`npx oxfmt --check` on changed/new files exit 0; `git diff --check` exit 0;
`npm run hygiene` exit 0 (recorded before commit). Broader report
hash/golden/asset-pin tests remain intentionally red until the task 4.1
re-pins. Task 3.2 is complete.

## Task 4.1 — Intentional pin re-pin (report/CSS/client/golden/characterization)

Date: 2026-12-31. Baseline values measured at implementation start (`2dd248c`,
recorded in `pir-dxr-evidence.md`) and Slice 1/2 values from task 3.2 were used;
no 0.9.2 literal was assumed. No production behavior changed after task 3.2.
No Red test was deleted, skipped or weakened; `visibleText` in
`test/report/redact-paths-report.test.ts` was untouched by the density work
(it was later rewritten as an equivalent manual tag scan in separate commit
`d5381c3`, the CodeQL #118 fix).

Updated pins/files and measured values:

| Surface | Pre-change (`2dd248c`) | Slice 2 (`5953a9b`) | Post-change measured |
| --- | --- | --- | --- |
| `CLIENT_SCRIPT` | 17,492 B / `68d10a20…` | 17,492 B / `c1800e45…` | **17,492 B / `c1800e457db7837d53406807916230cf9f3ea03a45067ac71ffab2eb4d119309`** (0 B growth; 8 B to 17,500 cap, 7 B strict headroom) |
| `REPORT_CSS` | 46,074 B / `45e90718…` | 46,298 B / `0bba59d6…` | **46,298 B / `0bba59d69dddc184416ada7fb1f4dcf86b49229bc44ed41bab422c65342e2750`** (+224 B) |
| `BASELINE_SCRIPT` | 3,353 B / `90da237b…` | 3,353 B | 3,353 B / `90da237bb9ad652b65f4cfc700bb7bfb9070a332459fbdaa70f089570b6ef03b` (unchanged) |
| `BASELINE_CSS` | 1,350 B | 1,350 B | 1,350 B (unchanged) |

- `test/helpers/asset-pins.ts`: `CLIENT_SCRIPT_SHA256` and
  `REPORT_CSS_SHA256` re-pinned to the values above.
- `npx vitest run -u test/render/render-golden.test.ts` updated
  `test/fixtures/render-golden/minimal.html` and
  `attachments-presentation.html`. Diff inspection after normalizing style,
  script and CSP blocks: `minimal.html` changed only the embedded report-size
  digits; `attachments-presentation.html` changed only the log `.logBox`
  wrapper/sibling copy button plus report-size digits; both also carry the
  shared CSS/client-script/CSP-hash delta. No unrelated golden markup changed.
- `test/render/render-characterization.test.ts`: 9 fixture hashes, the two-run
  Trends hash and all 10 option-row hashes re-pinned from measured output
  (legacy happy `01e91040100c16df452291b6498115e1fec1030bf2b348d8ad35539388c4551d`
  matches the parity report SHA). `test/render/render-chunks.test.ts` computes
  its expected bytes from the live renderer, so no fixed hash existed there;
  it passed unchanged.
- Report hashes re-pinned only where rendered bytes changed:
  `test/render/incident-filter-s24.test.ts` static incident hash
  `631236e5821ebf1a8625ab674598e718704324721195314fd3bcfd34947ca702`;
  `test/render/slowest-s14.test.ts` and
  `test/cli/slowest-cli-s14.test.ts` plain report
  `fffb029ae205ad8f2f169e2f23bf303bf2a4e59ed48f755e53c2df99c78b3172`;
  `test/cli/pdf-format-cli-s17.test.ts` default report
  `d9a5ccddfbe49ff50cb4acbb652ed88fd0fe58ea14ca410e3deab525f1394b89`;
  `test/cli/pdf-header-cli-s18.test.ts` default report
  `4b96ca8b46435fcc1d08a210d3d52428700c98a9cda0654f3a6c1c019c9e7061`;
  `test/cli/logo-bounded-read-s7.test.ts` report
  `47b21cb84b69ca02c36565e655ab3dc4799e3655735169260bf91b0f681a6508`;
  `test/report/s28-ci-url-parity.test.ts` three HTML hashes
  `ad2cd4d6ee55d5bf1f0800d0b1561ef98ddc4399b82d5e13834bcddd2f250cfc`,
  `b59b56d3419c0fa2cb3e23d96a665da0dea8eb12e40f4fb627b8305a0abeb54b`,
  `c0a51eb139bf92d830771fbdb4ee328a9da414a0856075be16160d30f8679346`;
  `test/render/third-party-notice.test.ts` static report
  `0a7e7c1de376dbed31b23cac5111042ee39a2f09176b4a4189c2481004c8b4e5`;
  `test/report/redact-paths-report.test.ts` baseline bytes 80,644, SHA-256
  `2f05b09e2069cf4097716d0a0841a2c6a8d4c8d75b9723a094b6a5a3aa3d3c8d`, CSS bytes
  `46_298`. `test/render/render-baseline-filter.test.ts` uses shared pins and
  live values; no fixed report hash needed changing.
- Deliberate non-hash test updates for approved contract changes:
  - `test/report/parity-metadata.test.ts`: log block extraction now ends at the
    `.logBox` wrapper close (`</div></div>`) so the sibling hidden copy button
    is still asserted; all escaping/ANSI assertions unchanged.
  - `test/render/render-cleanups.test.ts`: `firstLine` source assertion now
    checks the shared leaf and triage (incident no longer renders the removed
    error preview and no longer imports it); no helper was moved.
  - `test/tooling/tooling-config.test.ts`: no diff in `2dd248c..0d7ff32`; it
    stays at its pinned 1,451-line ceiling (no over-limit pin was raised). The
    `parseFloat` lint suppressions existed only in intermediate commit
    `5953a9b`'s `test/e2e/incident-density.spec.ts`, and the final tree uses
    lint-clean `Number(style.outlineWidth.replace('px', ''))`, preserving the
    2 px outline assertion. This supersedes the Slice 2 suppression note
    above.
  - Slice 2's e2e no-JS attribute assertions remain as recorded (Firefox
    `toHaveJSProperty` hang); no coverage removed.
- Summary JSON, CI, email, history, manifest, capabilities, help and version
  pins were not edited; the 21 `client.*` key count and 232-key catalogs stay
  unchanged. Full unit suite after the re-pins: `npx vitest run test/` had
  only the stale `dist` source-map failure (resolved by task 4.2 build), then
  `npm run check` passed in task 5.1 (227 files, 4,640 passed, 64 skipped).

Task 4.1 is complete.

## Task 4.2 — Build parity and declaration re-baseline

Date: 2026-12-31. Commands: `npm run build`; `npm run parity:update --
"--baseline=0.10.0 incident density over strip-ansi CR fast path on 0.9.2
release on 0.9.0 baseline 2b57000"`. Parity fixture baseline token updated
verbatim (keeps `2b57000`/`0.9.0`). Measured parity changes:

| Fact | Measured pre-change (`2dd248c` baseline) | Post-change |
| --- | --- | --- |
| `report.sha256` | `b4418979791fc19d392a0ee82e025f9e0d73b98dbf8adf8a89d1bf0b9cc204ad` | `01e91040100c16df452291b6498115e1fec1030bf2b348d8ad35539388c4551d` |
| `dist/cli.js` preChangeBytes / ceiling | 510,978 B / 521,197 B | **511,479 B / 521,708 B** (+501 B, +0.098% vs baseline; 10,229 B under ceiling) |
| `dist/index.js` preChangeBytes / ceiling | 438,182 B / 446,945 B | **438,683 B / 447,456 B** (+501 B, +0.114%; 8,773 B under ceiling) |
| compat `cucumber-html-reporter.js` | 18,761 B / 19,136 B | 18,761 B / 19,136 B (unchanged) |
| compat `cucumber-html-reporter.cjs` | 300 B / 306 B | 300 B / 306 B (unchanged) |
| `declarationManifest.sha256` | `13e5e7d172cb561a403a7310118b847252f1087f094872c1968372e39a5a5653` | unchanged |
| `declarationHashes` | 83 entries | 83 entries unchanged |
| `publicDeclarationHashes` | 3 entries (`index.d.ts` `1a222e…`, compat `.d.ts` `cfc766…`, `.d.cts` `eaf9f4…`) | unchanged |
| `tarballEntries` / `distEntries` / `sourceMaps` | 106 / 90 / 3 | unchanged |

Both consumer bundles grew +501 B (well inside the +2 % stop rule; no ceiling
exception needed). `test/tooling/build-parity.test.ts`
`EXPECTED_REPORT_SHA256`/`expectedPreChangeBytes` and
`test/report/display-uri-hardening-s9.test.ts` report prefix + CLI/index
ceiling literals were updated from the fixture; compat ceilings stayed
19,136/306. `test/fixtures/build/parity.json` diff contains only the baseline
text, bundle size/ceiling rows and report SHA (declaration/public hashes,
entries and source maps unchanged). Focused tests
`npx vitest run test/tooling/build-parity.test.ts
test/report/display-uri-hardening-s9.test.ts
test/tooling/package-manifest.test.ts`: **3 files, 400 tests passed**.

Task 4.2 is complete.

## Task 4.3 — Documentation and doc assertions

Date: 2026-12-31. Documentation edited:
- `DESIGN.md`: incident/triage/attachment component rows (compact summary/detail
  split, rule label, lead triage reason omission, collapsed incident
  attachments, `.logBox` log copy, static/print/no-JS), renderer module notes
  (`incident.ts`, `scenarios.ts` `incidentCompact`, `triage.ts`,
  `attachments.ts`), incident behavior bullet, client/CSS/parity sizes and
  SHA notes (`CLIENT_SCRIPT` 17,492 B `c1800e45…`, `REPORT_CSS` 46,298 B
  `0bba59d6…`, `dist/cli.js` 511,479/521,708, `dist/index.js`
  438,683/447,456), styling size and current-status notes.
- `docs/ARCHITECTURE.md`: report-view role paragraph, incident/scenarios/
  triage/attachments seam, `.incidentCause`/`.logBox` CSS, client `.logBox`
  selector, client/CSS sizes/SHAs, and parity pin record (`01e91040…`,
  bundles, unchanged declarations/public hashes).
- `docs/LIMITATIONS.md`: Incident panel row (2026-12-31; compact summary/detail,
  lead triage omission, collapsed narrative/log attachments, visible log copy,
  static/print/PDF/lifecycle, default no-JS, unchanged filters/collapse,
  no new keys, 17,492 B/46,298 B, resolved backlog trigger); Print/PDF and
  Static report rows updated for incident disclosures/log wrappers/controls.
- `docs/I18N.md`: added Incident density labels (#43) section (no new keys,
  21 `client.*` keys / 232-key en/de parity, existing key reuse, S24/S25/S26
  unchanged, German/English layout checked at 320 px/200 %).
- `docs/BACKLOG.md`: appended resolution for "Incident panel UX follow-ups"
  with `incident-panel-density`, #43, `7b37091`, `5953a9b`, evidence reference
  and limits; historical quotes preserved verbatim.
- `test/render/incident-density.test.ts`: added 4 doc assertions covering the
  DESIGN/ARCHITECTURE/LIMITATIONS/BACKLOG/I18N density contract, measured
  assets, parity pins and resolution; `npx vitest run test/docs
  test/render/incident-collapse-s25.test.ts test/render/incident-density.test.ts`:
  **19 files, 142 tests passed**.

Task 4.3 is complete.

## Task 4.4 — Implementation evidence

Date: 2026-12-31. The red/green outputs from tasks 2.1/2.2/3.1/3.2 are recorded
above; the measured pre-change and post-change assets are in task 3.2/4.1;
parity, bundle sizes/ceilings and unchanged declaration/public hashes are in
task 4.2; deliberate test updates and reasons are in task 4.1 (including the
e2e no-JS attribute adaptation and lint-clean px coercion). No untracked
generated/scratch artifact is part of this change's commit; the only sibling
untracked folder remains the separate `openspec/changes/
report-filter-print-polish/` contract, not staged here. `gate-evidence.md` and
`tasks.md` are updated to match the committed tree.

Task 4.4 is complete.

## Task 5.1 — Final gate, OpenSpec validation and DROP-IN report-shell row

Date: 2026-12-31. Commands/results on the final tree:

- `npm run hygiene`: exit 0 — `checked 1341 tracked files and 1060 commits`,
  `ratchet: ok (383 files checked, 14 allowlisted, 55 over soft)`,
  `hygiene: ok` (rerun after final docs/tasks staging before commit).
- `npm run check`: exit 0 — i18n catalog 24 passed; assets unchanged
  (`catalogs.ts 232 keys, 2 locales`; `styles.ts 46298 + 1350 bytes`;
  `client-bundle.ts 17492 bytes (budget 17500), baseline 3353 bytes
  (budget 6000)`); typecheck, lint, knip, format:check and build passed;
  coverage tests **227 files, 4,640 passed, 64 skipped (4,704 tests)**;
  coverage 96.54 % statements / 92.67 % branches / 97.41 % functions / 97.56 %
  lines.
- `npm run test:e2e`: exit 0 — **918 tests, 894 passed, 24 skipped, 0 failed**
  in 3.7 min across Chromium/Firefox/WebKit (full viewport matrix including
  320 px/200 % text zoom).
- `npm run package:check`: exit 0 — build + publint/attw green, 106 entries,
  `tolkira v0.9.2`; no source maps/Sourcemap entries changed.
- `openspec validate incident-panel-density --strict`: exit 0 — `Change
  'incident-panel-density' is valid`, zero warnings.
- `openspec validate --specs`: exit 0 — **10 passed, 0 failed (10 items)**;
  only the 16 pre-existing long-requirement warnings remain.
- DROP-IN report-shell row (dated 2026-12-31, recorded in
  `docs/DROP-IN-VALIDATION.md`): Windows 11 Pro 10.0.26300, Node v26.15.1,
  npm 12.2.3, built `dist/cli.js` (not packed tarball), pinned host inputs
  `%TEMP%\tolkira-0.8.0-host-row1..5` + deterministic fixture
  `display-uri-s9.ndjson`; all six host input variants and fixture passed
  (`results.json` in `%TEMP%\tolkira-incident-density-hosts`, not committed).
  Default/static/German summaries and baseline summary/CI were byte-identical
  to the S26 references. Uniform evidence on all six host variants and the
  fixture: shared `REPORT_CSS` 46,298 B, matching scripted CSP
  hashes/directives (static `script-src 'none'`), self-size label, shared
  scripted client markup, and static forms with no scripts/controls/wrappers
  where every attachment disclosure is open. Incident-specific evidence only
  where an incident panel exists (rows 1, 2 and `display-uri-s9` fixture):
  compact incident summary/`incidentCompact` detail without `.detailMeta` or
  summary error preview, omitted triage lead reason, `Shown above`/`Oben
  angezeigt` row link, and closed scripted incident text/log disclosures with
  the inline screenshot where present (fixture: closed `.logBox` log; rows 1/2
  have no incident text/log attachment). Rows 3–5 are passed/attention-only
  outputs with no `#incident` panel, no triage lead-reason omission and no
  `Shown above` link (row 5 has no triage), exercising only shared
  CSS/client/static changes. Browser smoke (Playwright 1.66.1 / Chromium
  161.0.8219.4): 54 page checks with no errors/external requests and overflow
  <=1 px; German `lang` on every German output with incident labels/role
  checks where present, lightbox open/close/focus (row 1 story), log-copy
  keyboard/clipboard/live-region checks on the fixture (closed log copied full
  raw text), print lifecycle open/hide/restore and 6-page A4 PDFs (CLI
  148,597 B; browser print 129,562 B; PDF bytes non-deterministic).
  Limitations: built CLI, host suites/Maven/Docker/shim
  not re-invoked, host inputs lack log attachments (supplemental fixture
  used), Chromium-only browser smoke on this host; full e2e covers all three
  engines.

Task 5.1 is complete. Task 5.2 is recorded below and complete; no push, tag,
stage, archive or close was performed.

## Task 5.2 — Blind review findings fixer and macOS WebKit CI fix

Date: 2026-12-31. Fixer worker on HEAD `0d7ff32` (change baseline `2dd248c`),
not the implementer of record. Fixer commit edits tests, docs, change evidence
and the change spec only; no production, bundle, CSS, parity fixture or
declaration file changed.

Blockers fixed:

- **macOS WebKit CI failure** (`test/e2e/incident-density.spec.ts`): added
  `tabToCopyLog(page, summary, copyLog)` which focuses the summary, presses
  `Tab`, and on macOS WebKit where default keyboard navigation skips native
  buttons refocuses the summary and presses `Alt+Tab` (Option+Tab, the
  platform keyboard route to buttons); it is used by the keyboard copy test
  and the 320 px/200 %/dark loop. Visible focus outline, contrast and
  Enter-copy assertions are unchanged; the keyboard test now also activates
  the log disclosure with Enter before the click path in the German test, and
  the narrow loop asserts opening/closing a disclosure leaves panel visibility,
  filter state, live count, URL and S25 toggle state unchanged.
- **STR unit budget and false evidence**: moved the four documentation-pin
  tests from `test/render/incident-density.test.ts` to the new
  `test/docs/incident-density-docs.test.ts` (81 lines, 5 doc tests) and
  compacted the render suite from 858 lines/18 tests to **799 lines/14 tests**
  without dropping assertions (one-line ternary helper plus three blank-line
  compactions; no test consolidated or weakened). The e2e spec is 642 lines
  (soft 600 advisory, hard 1,000); final ratchet count is 55 over soft because
  the render suite left over-soft and the e2e spec entered it. Corrected this
  evidence: line/test counts, the `tooling-config.test.ts` note (no diff in
  `2dd248c..0d7ff32`; `parseFloat` suppressions existed only in intermediate
  `5953a9b`, final tree uses lint-clean `Number(...)`), and the `visibleText`
  note (untouched by density work; later rewritten as an equivalent manual tag
  scan in separate commit `d5381c3`, CodeQL #118 fix).
- **ILA + DAR German narrow coverage**: the 320 px/200 % text/dark test now
  loops over English `main` (`server.log`, `Copy log server.log`,
  `First failure:`) and German `german` (`kasse.log`,
  `Protokoll kasse.log kopieren`, `Erster Fehler:`), asserting for both
  `#incident` and log summary/copy visibility, no page overflow, `.logBox`
  summary/copy/`.incidentCause` bounds and no overlap, keyboard focus outline
  >= 1 px, contrast >= 4.5, opened `pre.ansiLog` and reopened bounds. Rewrote
  `docs/I18N.md` to state both locales are checked at 320 px/200 % in
  `test/e2e/incident-density.spec.ts`, the English remaining-incident plural
  is in `test/e2e/incident.spec.ts`, and the host smoke recorded no German
  overflow. Updated doc pins in the new docs test.
- **DAR stale docs**: `docs/COMPARISON.md` stylesheet source 53,193 B and
  embedded 46,298 B; `docs/ARCHITECTURE.md` report-view paragraph now names
  default no-JS closed native incident disclosures and the S25 paragraph
  distinguishes static fully expanded from default no-JS expanded panel with
  closed operable disclosures; `docs/BACKLOG.md` names commit `0d7ff32`;
  `README.md` narrows "stay expanded" to the panel and attachment rules.
- **CMP host-row prose**: `docs/DROP-IN-VALIDATION.md` and the task 5.1
  summary above split uniform evidence verified on all six host variants and
  fixture (shared `REPORT_CSS` 46,298 B, scripted CSP hashes/static
  `script-src 'none'`, self-size, shared client markup, static no
  scripts/controls/wrappers with open disclosures) from incident-specific
  evidence only where an incident panel exists (rows 1, 2 and
  `display-uri-s9`: compact summary/`incidentCompact` detail, omitted lead
  reason, row link, closed incident text/log where present). Rows 3–5 are
  passed/attention-only outputs with no `#incident`, no lead-reason omission
  and no `Shown above` link (row 5 has no triage), exercising only shared
  CSS/client/static changes. Added the recorded Playwright 1.66.1 / Chromium
  161.0.8219.4 browser-smoke pin.
- **SCR spec wording**: the change spec "Failed incident summary and detail
  split" now says the summary has no error preview, stack line or `Feature:`
  detail-meta line and the reused detail omits repeated `Feature:`,
  `Attempt:`, `Started:` and grouped-scenario metadata, matching lines 60–62
  and the design; main specs untouched.

Accepted non-blocking notes (skipped, recorded for coordinator):

- CR local rename `details` → `logBox` in `src/render/report-client.ts` and
  the `.logTools` margin leftover were not changed: both touch production
  client/CSS assets and pins; skipped as non-blocking.
- ILA aria-label label-in-name finding is pre-existing outside this change's
  new controls; skipped.
- UXR first-viewport screenshot is a 1x1 PNG fixture whose visible assertion
  is documented baseline; skipped.
- UXR no-JS Copy failure button stays visible/inert as pre-existing default
  markup behavior; skipped.
- UXR noted `.logTools` print spacing gap; CSS/print changes are out of scope
  for this fixer and accepted non-blocking.

Checks on the fixer tree (HEAD `0d7ff32` plus fixer edits, 2026-12-31):

- `npx vitest run test/render test/docs`: exit 0 — **74 files, 834 tests
  passed**.
- `npm run check`: exit 0 — i18n 24 passed; assets unchanged (`catalogs.ts 232
  keys, 2 locales`; `styles.ts 46298 + 1350 bytes (53193 + 1830 source)`;
  `client-bundle.ts 17492 bytes (budget 17500), baseline 3353 bytes (budget
  6000)`); typecheck, lint, knip, format:check, build passed; coverage tests
  **228 files, 4,641 passed, 64 skipped (4,705 tests)**, coverage 96.54 %
  statements / 92.67 % branches / 97.41 % functions / 97.56 % lines.
- `npm run test:e2e`: exit 0 — **918 tests, 894 passed, 24 skipped, 0 failed**
  in 3.5 min across Chromium/Firefox/WebKit.
- `npm run package:check`: exit 0 — build + publint/attw green, 106 entries,
  `tolkira v0.9.2`.
- `npm run hygiene`: exit 0 — `checked 1342 tracked files and 1061 commits`,
  `ratchet: ok (384 files checked, 14 allowlisted, 55 over soft)`,
  `hygiene: ok` (run after staging the new docs test; rerun before commit).
- `openspec validate incident-panel-density --strict`: exit 0 — `Change
  'incident-panel-density' is valid`, zero warnings.
- `openspec validate --specs`: exit 0 — **10 passed, 0 failed (10 items)**;
  only the 16 pre-existing long-requirement warnings remain.
- `npx oxfmt --check` on the three changed/new test files: exit 0; `git diff
  --check`: exit 0; `git diff --name-only -- src scripts package.json
  package-lock.json test/fixtures test/helpers`: empty (no production,
  bundle, CSS, parity-fixture or declaration change).

### Review verdicts, CI verification and final handoff (2026-12-31)

- Blind review round: SCR PASS; CR (independent second reviewer) PASS; DAR,
  STR, ILA and CMP initial FAIL blockers were resolved by one fixer commit
  `5e9ada3` and re-reviewed PASS (DAR docs tests 135, e2e Chromium 8; STR
  hygiene 55 over soft vs baseline 54, targeted 472 tests; ILA i18n check 24,
  71 targeted tests; CMP no remaining overstatement); UXR, SEC and PCA PASS;
  triggered set UXR/SEC/ILA/CMP/PCA all PASS. Full verdicts, notes and
  dispositions are in `review-evidence.md`. No blocker remains.
- CI run `52900868460` on `0d7ff32` failed only `e2e-macos`: 2 WebKit tests in
  `test/e2e/incident-density.spec.ts` (after `summary.focus()` + `Tab`, the
  copy button was not focused because Safari's default keyboard navigation
  skips native buttons). Fixed in `5e9ada3` by `tabToCopyLog` using `Alt+Tab`
  (Option+Tab) fallback on macOS WebKit, plus Enter opening and narrow-loop
  state assertions. All other jobs were green (Linux e2e three engines,
  check, package, workflows, hygiene).
- Final CI run `52903815193` on `5e9ada3`: success across all 13 jobs,
  including `e2e (chromium/firefox/webkit)` and `e2e-macos`. Container smoke
  run `52903815259` succeeded; CodeQL run `52903815140` succeeded. Local
  fixer-tree gate results remain as recorded above (`npm run check` 228
  files / 4,641 passed / 64 skipped; `npm run test:e2e` 918 tests / 894
  passed / 24 skipped; `npm run package:check` 106 entries; hygiene and
  OpenSpec validations green).
- CodeQL alert `#118` (`test/report/redact-paths-report.test.ts:72`
  `visibleText` regex) was fixed in the separate test-only commit `d5381c3`
  by replacing the regex with an equivalent manual scanner (exhaustive
  equivalence 488,281 cases). CodeQL runs `52900868427` and `52903815140`
  succeeded; alert state is `fixed` (`fixed_at` 2026-12-31T04:25:27Z).
  Cross-reference only: this is outside the #43 contract scope but lies inside
  the review diff range `2dd248c..0d7ff32`.
- Handoff validation (2026-12-31): `openspec validate incident-panel-density
  --strict` exit 0, zero warnings; `openspec validate --specs` exit 0, 10
  passed / 0 failed (16 pre-existing long-requirement warnings);
  `npx vitest run test/docs test/docs/incident-density-docs.test.ts` 18 files
  / 121 tests passed; `npm run hygiene` green (`checked 1343 tracked files and
  1062 commits`, ratchet ok); `git status --short` clean apart
  from the expected untracked sibling `openspec/changes/
  report-filter-print-polish/`. The DROP-IN report-shell row dated 2026-12-31
  is recorded in `docs/DROP-IN-VALIDATION.md` (built CLI on pinned 0.8.0 host
  rows; Chromium Windows smoke; packed host matrix still required
  pre-release). No spec-sync or other open density notes remain; issue #43
  stays open for release closeout. No push, tag, stage, archive or close was
  performed.
