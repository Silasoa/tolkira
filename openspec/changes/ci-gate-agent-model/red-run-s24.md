# TDD-Red record — S24 Incident panel follows active filters

Date: 2026-12-22
Scope: task 25.1 of `ci-gate-agent-model` (meta-issue #38).

No production code, docs, CLI help, generated artifact or existing byte pin was
changed in this Red slice. The new tests are written against the approved S24
spec/design contract; the two legacy incident filter tests were rewritten
deliberately under S24 ownership as task 25.1 requires. A passing unit pin
guards `renderIncident(..., staticMode=true)` byte identity.

## Test-side files changed

- `test/e2e/incident.spec.ts` — rewrote the two old tests named in task 25.1:
  - `keeps the panel and its triage link under an active filter` ->
    `hides the panel with its incident row under a search filter and restores
    both`: no-match search hides the incident row and `#incident`, keeps the
    existing empty-results copy visible with live count zero, hides triage and
    its `#incident` triage link while the link stays in the DOM; clearing
    restores row, panel, triage, link, live count and empty-state visibility.
  - `keeps the panel under the failed-only and tag filters` ->
    `follows the failed-only preset and tag filters and hides a non-failed
    incident panel`: failed-only preset keeps the failed incident row/panel
    visible and restores on preset off; a matching tag keeps the panel, a tag
    mismatch hides incident row/panel while other rows stay visible, and
    clearing restores; a separate pending-incident report hides its panel when
    the Pending chip hides its row and restores on re-select.
  - Added the `filterRun()` and `pendingRun()` fixtures and their report setup
    and cleanup alongside the existing fixtures.
- `test/e2e/incident-filters.spec.ts` — new focused Playwright e2e file with 10
  tests:
  - Failed status chip off hides the incident row and `#incident`, other status
    chips keep the panel while the incident row remains visible, chip
    combinations follow it, and all-chips-off shows the empty-results copy with
    live count zero.
  - Failed-only preset keeps a failed incident panel visible and restores on
    preset off (guards the visible-case arm of the preset contract).
  - Search covers text match (incident row visible), text mismatch (incident
    hidden while the matching row stays visible, live count 1, empty state
    hidden), tag-expression match (`@billing`) and tag-expression mismatch
    (`@does-not-exist`, empty state + live count zero), then clearing.
  - Group search uses a Messages fixture with a feature background description
    and a rule background description: feature group token matches both rows,
    rule group token matches the incident row inside the rule, a non-matching
    token hides the incident row/panel with empty state, and clearing restores.
  - Tag filter match/mismatch/clear.
  - URL-restored `?query=`, `?tag=`, `?hide=failed` and failed-only preset
    `?hide=passed&hide=pending&hide=unexecuted` hide/show the panel, survive
    `page.reload()`, and clear their URL state after the visitor clears the
    filter.
  - `#incident` hash deep link on a filtered-out load / hash change does not
    force the hidden panel visible or focused, hidden content cannot take
    focus, and clearing then following the incident row link focuses the
    visible panel as before.
  - Expand/Collapse all remain scenario-row scoped while a search hides the
    incident row and panel (both controls leave the panel hidden until the
    filter clears).
  - Static report opened with filter query/hide/hash stays script-free with no
    toolbar, all rows and the panel visible; a JavaScript-disabled context
    opened with `?query=...&hide=failed&tag=#incident` keeps all rows, empty
    state, controls and panel server-rendered/visible.
  - 320 px / 200 % text zoom / dark mode: panel visible before, hidden row and
    panel with zero box height/offsetParent and no overflow, hidden panel and
    copy control not focusable, then restored with the same computed dark-mode
    colours and no overflow.
- `test/incident-filter-s24.test.ts` — new unit guard pinning the English
  `renderIncident(incident, t, true)` static markup for the `failedIncident()`
  fixture to SHA-256
  `f9eb01e64bda17bb2d4a28fe962399ce4e39a79488a5abe99bb02326dc72c99f`
  (passing on HEAD; any server-markup change in static mode breaks it).

## Commands and results

Targeted Red run (Windows host, Node v26.15.1, Chromium only; full
Firefox/WebKit matrix belongs to the implementation gate):

```text
npx playwright test test/e2e/incident.spec.ts \
  test/e2e/incident-filters.spec.ts --project=chromium \
  --reporter=json --output=.tmp/pw-s24 > .tmp/s24-red.json
```

Result: 2 files, 23 tests: **10 failed**, 13 passed, 0 skipped.

| File | Failed | Passed | Total |
| --- | ---: | ---: | ---: |
| `test/e2e/incident.spec.ts` | 2 | 11 | 13 |
| `test/e2e/incident-filters.spec.ts` | 8 | 2 | 10 |

Every failure has the same missing behavior: on the active filter/preset/badge/
URL/hash/dark-mode step that hides the incident scenario row, the test expects
locator `#incident` to be hidden, but the current client leaves it visible.

Unit guard run:

```text
npx vitest run test/incident-filter-s24.test.ts \
  test/render-incident-html.test.ts --reporter=dot
# 2 files, 10 passed
```

Existing unrelated guard run (Chromium, unmodified specs on HEAD):

```text
npx playwright test test/e2e/triage.spec.ts \
  test/e2e/failed-only.spec.ts test/e2e/search-state.spec.ts \
  test/e2e/static.spec.ts test/e2e/no-js.spec.ts --project=chromium \
  --reporter=json --output=.tmp/pw-s24-guards > .tmp/s24-guards.json
# 5 files, 38 passed, 0 failed, 0 skipped
```

Other checks on this Red tree:

- `npx tsc --noEmit` — clean.
- `npx oxlint --type-aware --max-warnings=0` on the three changed/new test
  files — clean.
- `npx oxfmt --check` on the three changed/new test files — clean.
- `npm run hygiene` — run before staging this Red commit.

## Failing tests (expected vs actual)

Expected: the server-rendered `#incident` panel follows its incident scenario
row (`#scenario-1-1` / equivalent row), hiding with the row when a shared
filter hides it and returning when the row is visible again.

Actual: client `apply()` hides scenario rows, triage and sources but never
toggles `#incident`; in every failing case the panel stays visible while its
row is hidden.

| # | File / test | Trigger reached before failure | Expected | Actual |
| --- | --- | --- | --- | --- |
| 1 | `incident.spec.ts` — hides the panel with its incident row under a search filter and restores both | search `no-such-scenario-matches` hides all rows | `#incident` hidden | visible |
| 2 | `incident.spec.ts` — follows the failed-only preset and tag filters and hides a non-failed incident panel | tag `@receipt` hides failed incident row while passed row stays | `#incident` hidden | visible |
| 3 | `incident-filters.spec.ts` — hides and restores the panel with the Failed status chip and leaves other chip states visible | Failed chip off hides failed incident row | `#incident` hidden | visible |
| 4 | `incident-filters.spec.ts` — hides the panel for a non-matching search and shows it for text and tag-expression matches | search `checkout receipt` hides incident while matching row stays | `#incident` hidden | visible |
| 5 | `incident-filters.spec.ts` — keeps the panel visible when feature or rule group search matches the incident row | search `no-such-group-token` hides all rows | `#incident` hidden | visible |
| 6 | `incident-filters.spec.ts` — hides the panel when the tag filter excludes the incident row and restores on clear | tag `@receipt` hides incident row | `#incident` hidden | visible |
| 7 | `incident-filters.spec.ts` — restores hidden rows and panel visibility from the URL and across reloads | `?query=checkout%20receipt` restores a hidden incident row | `#incident` hidden | visible |
| 8 | `incident-filters.spec.ts` — does not force a filtered-out panel visible or focusable through the `#incident` hash | `?query=checkout%20receipt#incident` restores state and `revealHash` runs | `#incident` hidden | visible |
| 9 | `incident-filters.spec.ts` — keeps expand and collapse controls scoped to rows while a filter hides the panel | search `checkout receipt` hides incident row | `#incident` hidden | visible |
| 10 | `incident-filters.spec.ts` — hides and restores the panel without overflow, layout gap or focusable hidden content at 320 px, 200 % text and dark mode | search `checkout receipt` hides incident row in dark 320 px / 200 % mode | `#incident` hidden | visible |

Passing guards in the Red run (13): the two S24 guards (`keeps the panel under
the failed-only preset for a failed incident and restores on preset off`,
`keeps the server-rendered panel visible and unchanged in static and
no-JavaScript reports`) and 11 existing incident tests (above-the-fold panel
and row/triage links, failure/log copy, scenario-scoped expand/collapse, row
link viewport fit, static form without controls, print/PDF panel, German
labels, dark-mode contrast, long-panel 320 px/200 % wrap, plural, German
no-evidence line).

## Deliberate rewrite of the two old tests

The old tests asserted the known bug (`panel` stayed visible under a no-match
search, failed-only preset and `@billing` tag filter). S24 task 25.1 explicitly
assigns rewriting them; they were not deleted, skipped or loosened. They now
assert the new contract plus the preserved empty-state copy, live count,
triage/row hiding, tag match/mismatch/clear, failed-only on/off and a
non-failed (pending) incident panel hiding with its row.

## Notes and ambiguities

- **Failed-only preset and non-failed incident lead:** the spec wording says
  an active failed-only preset can hide a non-failed incident panel. In the
  current report, the failed-only preset button is only rendered when
  `counts.scenarios.failed > 0`, and `selectIncident(orderFeatures(...))`
  always picks a failed scenario ahead of `pending`/`undefined`/`ambiguous`
  when any failed scenario exists (severity ordering). A report with only a
  pending/undefined/ambiguous incident therefore has no preset control. The
  tests keep the feasible contract coverage: preset on a failed incident
  (panel stays visible; off restores) and a pending-incident report whose
  Pending status chip hides its row/panel (restored on re-select). If the
  desired product behavior is a synthetic preset on a non-failed incident,
  clarify before implementation; no test pins impossible preset state.
- **Baseline change filter excluded:** per S24 task/design 6.7,
  `BASELINE_SCRIPT`/`scripts/baseline-client.ts` is out of scope and unchanged.
  No test pins new baseline-filter behavior; the existing
  `docs/BACKLOG.md` combined-case trigger wording remains for the implementer
  docs pass. Baseline-only rows may still leave `#incident` visible; do not
  read these tests as covering that combined case.
- **Hidden mechanism:** tests assert native HTML `hidden` semantics (Playwright
  visibility, zero box height, non-focusable hidden content, restored dark-mode
  colours) rather than a specific selector constant. They locate the panel by
  `#incident` and the row by its existing `a[href="#incident"]`/scenario anchor,
  so the implementer can follow the design's link lookup without server markup
  changes.
- **Static byte pin:** the SHA-256 pin in `test/incident-filter-s24.test.ts`
  was computed from the current HEAD static `renderIncident` output with the
  `failedIncident()` fixture. It intentionally passes in Red and must stay
  green in implementation; S25's interactive toggle/responsive markup must
  likewise keep static mode unchanged.
- **URL-restored state / anchors:** no whitespace-only query behavior was
  added (out of S24 scope). Keep `revealHash()` from unhiding/focusing a
  filtered-out panel; the tests cover both the initial deep link and a
  hashchange while filtered, plus the visible-link focus behavior after
  clearing.

## Planned implementer touchpoints

- `src/render/report-client.ts` `apply()`: find the incident scenario row from
  the existing `a[href="#incident"]` inside `[data-scenario]` (no server
  markup/data attribute expected) and set `#incident.hidden` from whether that
  row is visible after the scenario loop; keep it a no-op when panel/row is
  absent (all passed, run-level hook failure, static). Preserve triage/sources/
  empty-state/live-count/search-note/highlighting/expand-collapse behavior,
  and ensure `revealHash()` never shows/focuses a filtered-out panel.
- Regenerate `src/render/client-bundle.ts` via `npm run assets`; do not edit
  generated files by hand. Keep client script under the 17,000 B cap and
  measure cli/index/compat against the approved 487,500/416,800 B ceilings.
- Update the intentional client-script/default-report/golden/parity/chunk/
  S14 pins listed in task 25.2 only after implementation (not in Red).
- Update the stale English catalog descriptions for `client.empty` and
  `report.noMatches` in `src/i18n/locales/en.json` (messages/catalogs
  unchanged; `npm run i18n:check`) and docs per task 25.2
  (`DESIGN.md`/`GLOSSARY.md`/`docs/ARCHITECTURE.md`/`docs/I18N.md`/
  `docs/BACKLOG.md`/`docs/DROP-IN-VALIDATION.md`), then run the focused tests,
  full gate and review set.
