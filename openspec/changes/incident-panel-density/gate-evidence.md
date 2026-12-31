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
| `test/render/incident-density.test.ts` | 799 | New focused unit suite (soft 800 / hard 1,200; 1 under soft, 401 under hard); 10 tests in `incident summary and detail roles` + 4 in locale/static/exports = 14 |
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
  `ratchet: ok (379 files checked, 14 allowlisted, 54 over soft)`.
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
  untouched)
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
