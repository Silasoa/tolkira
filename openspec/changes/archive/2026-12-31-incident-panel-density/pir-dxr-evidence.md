# PIR and DXR evidence — incident-panel-density (#43)

Change: `incident-panel-density`, tracking issue **GitHub #43**
(`feat: reduce first-incident panel repetition and open log overload`, state
`OPEN`, labels `priority:p3`, `accepted`, `area:report`). Branch `main`, HEAD
`2dd248c`, 2026-12-31. Earlier 0.10.0 changes (`ci-browser-matrix` #46,
`container-install-smoke` #45, `seam-template-doc-wording`, `email-metadata`,
`opt-in-path-redaction`, `strip-ansi-cr-fast-path`) are complete.

## Task 1.1 — Pre-change baseline and issue state (HEAD `2dd248c`)

- `git status --short`: clean tracked tree; only the two untracked sibling
  contract folders `openspec/changes/incident-panel-density/` and
  `openspec/changes/report-filter-print-polish/`.
- `git rev-parse --short HEAD`: `2dd248c`.
- Issue #43 confirmed via
  `gh issue view 43 --repo Silasoa/tolkira --json number,title,state,labels`:
  number 43, title `feat: reduce first-incident panel repetition and open log
  overload`, state `OPEN`, labels `priority:p3`, `accepted`, `area:report`.
  Labels left unchanged.
- No other active change touches incident/triage density files.
  `report-filter-print-polish` (#42) is a later, sequential change that
  explicitly runs after #43 and is reference only; it must not run
  concurrently with this change.
- Baseline capture was read-only (no production diff, no asset regeneration).
  Host: Windows `win32`/x64, Node `v26.15.1`.

### Measured pre-change baseline

Measured and read from the current tree at HEAD `2dd248c` (not hardcoded 0.9.2
literals):

| Fact | Measured baseline value |
| --- | --- |
| `CLIENT_SCRIPT` bytes | **17,492 B**; budget strict `< 17,500 B`, headroom **7 B** |
| `CLIENT_SCRIPT` SHA-256 | `68d10a207e1b519218acc68fcdc3234e4049cabaa4ae333872d3982451c45604` (matches `test/helpers/asset-pins.ts`) |
| `BASELINE_SCRIPT` bytes | **3,353 B**; budget 6,000 B |
| `BASELINE_SCRIPT` SHA-256 | `90da237bb9ad652b65f4cfc700bb7bfb9070a332459fbdaa70f089570b6ef03b` |
| `REPORT_CSS` bytes | **46,074 B** |
| `REPORT_CSS` SHA-256 | `45e9071847cc5be5ada5ed7cf61b1623bb39ea8a5cbf7732ba9827f9cc25c492` (matches `test/helpers/asset-pins.ts`) |
| `renderIncident(..., staticMode=true)` SHA-256 | `f9eb01e64bda17bb2d4a28fe962399ce4e39a79488a5abe99bb02326dc72c99f` (1,549 B; matches `test/render/incident-filter-s24.test.ts`) |
| `screenshot.ndjson` default report SHA-256 (`title: 'Characterization'`) | `2bd2dd92150954bdf379ccb03ff0054b73170c43136716b3962e8a57c50e06f8` (matches `test/render/render-characterization.test.ts`) |
| `screenshot.ndjson` static report SHA-256 (`title: 'Chunk parity'`, characterization `static` option) | `d4a7cd4ca622ae0d32382a1c5be965f93203bf7a68e82ba4b18deefb5b0fee12` (matches `test/render/render-characterization.test.ts`); with `title: 'Characterization'`: `2c2085472e9fbeabb145f91a87bc92d27819e12ecf9df4240679f4ef10c0dce8` |
| `test/fixtures/build/parity.json` `report.sha256` | `b4418979791fc19d392a0ee82e025f9e0d73b98dbf8adf8a89d1bf0b9cc204ad` (legacy `happy.json`, `title: 'Characterization'`; measured identical) |
| `client.*` catalog keys | **21** in both `en` and `de` (`232` total `en` keys) |

Baseline checks before any test edit:

- Focused suites
  `npx vitest run test/render/render-incident.test.ts test/render/render-triage.test.ts test/report/final-attempt-s19.test.ts test/render/incident-filter-s24.test.ts test/render/render-characterization.test.ts test/tooling/build-parity.test.ts test/render/incident-collapse-s25.test.ts`:
  exit 0, **7 files passed / 94 tests passed**.
- `npm run hygiene`: exit 0 — `checked 1330 tracked files and 1057 commits`,
  `ratchet: ok (379 files checked, 14 allowlisted, 54 over soft)`.
- `openspec validate incident-panel-density --strict`: exit 0,
  `Change 'incident-panel-density' is valid`, zero warnings.
- `openspec validate --specs`: exit 0, **10 passed / 0 failed (10 items)**;
  only the 16 pre-existing long-requirement (>500 characters) warnings in
  unchanged main specs remain (cli-api 3, compatibility 1, input-formats 3,
  report-rendering 9).

## Task 1.2 — PIR + DXR verdicts and maintainer spec approval

### PIR (Parity & Vision)

- Initial verdict: **FAIL** with 3 blockers, all fixed in the contract before
  code:
  1. Stale pre-#42/0.9.2 baseline and pin wording (hardcoded 17,492 B /
     46,074 B / old hashes) — fixed to measured pre-change baseline wording
     taken from the tree at implementation start, with 0.9.2 values marked
     historical/indicative only.
  2. Stale ceilings sentence — fixed to the current parity `+2%` ceilings
     updated via `npm run parity:update` under the recorded lead budget
     decision.
  3. Contradictory no-JS copy visibility — fixed to scripted-only copy control
     visibility while static/no-JS controls stay hidden and inert (default
     markup keeps native closed disclosures operable without script; `--static`
     opens all disclosures and emits no copy controls).
- Spec fixer applied the blockers; blind re-review: **PASS 8/8**, no blockers.
- Verified renderer seams on HEAD `2dd248c`:
  - `renderIncident` passes `openAttachments=true` and
    `detailClass='scenarioDetail'` (`src/render/incident.ts:158`);
    `scenarioBody` emits `.detailMeta` including feature/attempt/final-attempt
    /started/rule/grouped-scenario metadata (`src/render/scenarios.ts:247`;
    rule span at lines 243-245, scenario meta at lines 289-292).
  - `report.ts` passes `incidentId` to `renderTriage` (`src/render/report.ts:181`),
    so the lead feature row can be identified by scenario id.
  - Log tools currently render inside `<details class="attachmentText">`
    (`src/render/attachments.ts:130-131,162`).
  - Client log-copy reader has one selector occurrence,
    `target.closest('details')` (`src/render/report-client.ts:722`);
    `'details'` and `'.logBox'` are both 7 characters (0 B expected growth).
  - 21 `client.*` keys in both locales; no new catalog key is needed.
  - `.incidentErrorLead`, `.detailMeta`, `detailMeta`, and `triageReason`
    seams confirmed; `test/e2e/parity-metadata.spec.ts` log-copy locators
    (`details.attachmentText`) need a deliberate update to the `.logBox`
    wrapper in the implementation slice.
  - Aligned with the official Cucumber HTML formatter/print promise; no
    over-promise found.

### DXR (Developer Experience & Integration)

- Verdict: **PASS**, no blockers.
- Notes recorded:
  - Overlaps with `report-filter-print-polish` (#42) on `report.css`,
    `report-client.ts`, generated assets, pins and parity fixture; sequential
    order is required, **#43 before #42**, never concurrent.
  - Hardcoded 0.9.2 baseline numbers must be treated as measured pre-change
    values at implementation time (verified in task 1.1).
  - Task 1.1 files are free at implementation start; sibling contract folders
    are untracked and not part of this change.
  - Measured-growth/ceiling fallback is implementable: 0 B expected growth from
    the same-length selector swap; at or above 17,500 B stops implementation
    for the recorded measured-need ceiling decision, never a silent raise.
  - Verified single client selector occurrence, 21 `client.*` keys, and the
    `parity-metadata.spec.ts` log locator update.

### Explicit maintainer spec approval

- OpenChamber user card **`spec-approval-010`** on **2026-12-28**: picked
  **"Alle 8 Specs freigeben (Empfohlen)"**. The approval covers all eight
  0.10.0 contracts, including `incident-panel-density` (#43), and its four
  design decisions:
  1. Triage remains a pure unfiltered feature index; only the lead feature
     omits the failure-reason excerpt (other features keep the escaped
     120-character reason); the incident scenario row is a compact
     non-`<details>` summary with the `Shown above` link and no detail.
  2. The incident summary drops the failed error preview; the expanded detail
     keeps the full error/stack once and omits repeated feature/attempt/started
     meta; the rule label moves to the summary.
  3. Default markup uses closed native attachment disclosures for interactive
     text/JSON/URI-list/log attachments (screenshots stay inline); `--static`
     and print/PDF open them, no-JS stays native operable; log copy uses a
     visible `.logBox` wrapper sibling outside `<details>`, with an equal-length
     client selector swap and static omitting controls.
  4. Expected 0 B client growth at 17,492 B and must stay `< 17,500 B`; if the
     measured bundle is `>= 17,500 B` or growth is unexpectedly non-zero, stop
     and report the measured delta/options for a recorded measured-need ceiling
     decision (never raise silently).
- Approval status: **APPROVED (2026-12-28)**. The approval precedes every
  production commit in this change.

### Validation recorded before any test edit

- `openspec validate incident-panel-density --strict`: exit 0,
  `Change 'incident-panel-density' is valid`, zero warnings.
- `openspec validate --specs`: exit 0, **10 passed / 0 failed (10 items)**
  (same 16 pre-existing long-requirement warnings as baseline).

Tasks 1.1 and 1.2 are complete.
