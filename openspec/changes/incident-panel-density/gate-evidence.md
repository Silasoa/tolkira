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
