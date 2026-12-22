# TDD-Red record — S26 UI audit bug-fix pass

Date: 2026-12-23
Scope: task 27.1 of `ci-gate-agent-model` (meta-issue #38).
Contract: `openspec/changes/ci-gate-agent-model/specs/report-rendering/spec.md`
(S26 requirements), `design.md` §6.9, `tasks.md` §27.

No production code, generated artifact, docs, CLI/API, catalog or byte pin was
changed in this Red slice. Only test files were added/updated; the existing
client-bundle/style/static pins stay green as implementation guards. Current
measured sizes (unchanged in Red): `CLIENT_SCRIPT` 16,604/17,000 B (396 B
headroom); `dist/cli.js` 492,132/493,000 B (868 B headroom); `dist/index.js`
418,319/419,000 B (681 B headroom); compat 18,696/18,715 B and 300/306 B.

## Test-side files changed

- `test/search.test.ts` — 6 new unit tests and 1 deliberate extension:
  - `parseUrlState` trims the query at the URL boundary, treats spaces,
    `+`, tabs/newlines as empty, preserves internal whitespace, and trims tag
    expressions; uppercase `TAG`/`QUERY` remain ignored (existing unknown/
    uppercase test extended).
  - `serializeUrlState` serializes the trimmed query and drops a
    whitespace-only query while preserving unrelated params/hash.
  - `rowsToOpen` ignores explicit `detail: false` rows (incident row) and caps
    only closed detail rows; default cap over 24 detail + 1 non-detail opens 20
    detail indexes and never the non-detail index; zero/negative cap returns
    nothing for mixed detail/non-detail input. Existing detail-only tests
    without a flag stay as the detail-only-input boundary.
- `test/ui-audit-s26.test.ts` — new focused Vitest guard (1 test): the client
  source defers initial `revealHash()` via `readyState` + a `load` listener
  (`complete` immediate branch), per UI-5/design §6.9.
- `test/e2e/search.spec.ts` — deliberately updated the off-by-one cap test
  (`caps search auto-open at 20 newly opened rows`): 4 pre-open + 20 newly
  opened = 24 open details, 5 closed details, incident `div` has no `open`
  property, note `24 of 30 matches expanded. Use Expand all scenarios to open
  the rest.` (was 23 / 7 / `20 of 30`).
- `test/e2e/search-state.spec.ts` — deliberately updated:
  - `counts only newly opened rows against the search cap`: 9 pre-open + 20
    newly opened = 29 open details, 0 closed details, incident `div` has no
    `open` property, note hidden/empty (was 28 / `20 of 30`).
  - `cleans empty and unknown URL parameters and preserves uppercase ones`
    (was `ignores empty, unknown and uppercase URL parameters`): asserts empty/
    unknown lowercase `query`/`hide`/`tag` are removed on load while
    `HIDE=passed` stays untouched and has no filter effect.
- `test/e2e/ui-audit-s26.spec.ts` — new focused Playwright spec (12 tests):
  - UI-2: whitespace-only input (`' '`, `'   '`, tab/mixed) behaves like empty
    (all rows, triage, sources, full live count after input event, no `query`
    URL param, note hidden/empty, no highlight) on a fixture whose row
    `data-search` lacks three consecutive spaces; fresh-load `?query=%20%20`
    and `?query=+` normalize input/state/URL, keep live region empty until a
    later input/filter event, preserve `utm` and hash; trimmed text
    (`"  alpha  "`) and tag expression (`"  @a and not @b  "`) match/URL/
    highlight in agreement.
  - UI-3/UI-4: 25 matches (1 incident `div` + 24 details) opens exactly 20 real
    details, incident gets no `open` state, note `20 of 25`; Expand all opens
    24 and hides/clears note; Collapse all shows `0 of 25`; manual `<details>`
    toggle updates note `1 of 25` / `0 of 25`; hiding passed rows leaves only
    the incident row and hides note; restoring reopens 20 and restores note;
    clearing query hides/clears note.
  - UI-5: fresh-load `#scenario-*` deep links focus the target summary for a
    closed passed row, open failed row and baseline row; fresh-load `#incident`
    stays focused/expanded; fresh-load hidden targets (`?hide=failed`,
    `?query=...`, baseline `?change=fixed`) stay hidden, unfocused and the
    baseline target stays closed, with URL state/hash preserved.
  - UI-7: invalid/empty recognized params removed while `HIDE`, `utm` and hash
    survive; canonical valid state collapses duplicate `hide`/`tag`/`query`
    values, preserves `TAG`/`QUERY`/`utm`/hash and survives reload; failed-only
    sentinel kept only for exact preset state with duplicates cleaned;
    `?change=` cleanup stays in baseline script while shared cleanup works;
    `replaceState` throw on load is non-fatal (URL unchanged, no page errors);
    static report stays script-free with URL/rows unchanged.
- `test/e2e/slowest.spec.ts` — added 3 tests under
  `slowest panel under shared filters` plus extended the no-scripting guard:
  search hit/no-match, tag, status chip, failed-only preset, combination and
  URL-restored `?query=`/`?tag=`/`?hide=` hide the whole slowest section and
  clearing restores it; 320 px/200 % text hide/restore has no overflow;
  `?change=changed` alone (and UI change select) keeps slowest visible, combined
  with `query` hides it and clearing query restores it while `change` stays;
  static/no-JS filtered-URL reports keep the panel visible (unfiltered print
  guard already exists).

## Commands and results

Host: Windows, Node v26.15.1.

Targeted unit Red run:

```text
npx vitest run test/search.test.ts test/ui-audit-s26.test.ts \
  test/client-bundle.test.ts test/render-print.test.ts \
  test/render-baseline-filter.test.ts test/incident-filter-s24.test.ts \
  test/incident-collapse-s25.test.ts test/slowest-s14.test.ts \
  --reporter=json --outputFile=.tmp/s26-unit-red.json
```

Result: 8 files, 104 tests: **5 failed**, 99 passed, 0 skipped.

| File | Failed | Passed | Total |
| --- | ---: | ---: | ---: |
| `test/search.test.ts` | 4 | 50 | 54 |
| `test/ui-audit-s26.test.ts` | 1 | 0 | 1 |
| `test/client-bundle.test.ts` | 0 | 2 | 2 |
| `test/render-print.test.ts` | 0 | 14 | 14 |
| `test/render-baseline-filter.test.ts` | 0 | 9 | 9 |
| `test/incident-filter-s24.test.ts` | 0 | 1 | 1 |
| `test/incident-collapse-s25.test.ts` | 0 | 8 | 8 |
| `test/slowest-s14.test.ts` | 0 | 15 | 15 |

Targeted Chromium e2e Red run:

```text
PLAYWRIGHT_JSON_OUTPUT_NAME=.tmp/s26-e2e-chromium-red.json \
npx playwright test test/e2e/ui-audit-s26.spec.ts test/e2e/search.spec.ts \
  test/e2e/search-state.spec.ts test/e2e/slowest.spec.ts \
  --project=chromium --reporter=json --output=.tmp/pw-s26-red
```

Result: 43 tests: **17 failed**, 26 passed, 0 skipped.

| File | Failed | Passed | Total |
| --- | ---: | ---: | ---: |
| `test/e2e/ui-audit-s26.spec.ts` | 11 | 1 | 12 |
| `test/e2e/search.spec.ts` | 1 | 6 | 7 |
| `test/e2e/search-state.spec.ts` | 2 | 12 | 14 |
| `test/e2e/slowest.spec.ts` | 3 | 7 | 10 |

Cross-engine UI-5 deep-link Red run (all three projects, `--grep deep-link`):

```text
PLAYWRIGHT_JSON_OUTPUT_NAME=.tmp/s26-e2e-focus-red.json \
npx playwright test test/e2e/ui-audit-s26.spec.ts --grep deep-link \
  --reporter=json --output=.tmp/pw-s26-focus-red
```

Result: 6 tests: **6 failed** (2 per engine: fresh-load focus + hidden
baseline target) in Chromium, Firefox and WebKit; 0 passed.

S24/S25 regression guard run (Chromium):

```text
PLAYWRIGHT_JSON_OUTPUT_NAME=.tmp/s26-e2e-guards-red.json \
npx playwright test test/e2e/incident.spec.ts \
  test/e2e/incident-filters.spec.ts test/e2e/outlines.spec.ts \
  --project=chromium --reporter=json --output=.tmp/pw-s26-guards
```

Result: 36 tests, all 36 passed (incident 23, incident-filters 11, outlines 2).

Other checks on this Red tree: `npx tsc --noEmit`, `npx oxlint --type-aware
--max-warnings=0` on the 6 changed test files and `npx oxfmt --check` on them
are clean.

## Failing tests (expected vs actual)

Expected: one trimmed/normalized query rule at input and URL boundaries
(whitespace-only = unfiltered; fresh-load live region stays empty until
`apply()`); auto-open cap and note count only real `details[data-scenario]`
rows, note derived from current visible open/closed details and recomputed
after Expand/Collapse/manual toggles; fresh-load deep links defer
`revealHash()` to `load` so focus stays on the target summary and hidden
targets are skipped after baseline state applies; canonical recognized URL
params cleaned/collapsed on load while uppercase/unrelated/hash survive;
slowest panel hidden under any active shared filter and restored when cleared;
`?change=` alone leaves it visible.

Actual: raw query truthiness/matching disagrees with trim; incident `div`
consumes a cap slot and gets an expando `open`; note is static/stale; initial
`revealHash()` runs during parse and loses focus at load (and opens a baseline
target before the baseline script hides it); `restoreUrlState` only syncs URL
after sentinel pruning; slowest panel is never hidden by shared filters.

| # | File / test | Expected | Actual |
| --- | --- | --- | --- |
| 1 | `search.test.ts` — trims the query and treats whitespace-only values as empty | `parseUrlState` returns trimmed/empty query | returns `'  '` / raw whitespace |
| 2 | `search.test.ts` — serialises the trimmed query and drops a whitespace-only query | trimmed `query=alpha+one` / no query | `query=++alpha+one++` / `query=++%09+` |
| 3 | `search.test.ts` — ignores non-detail rows such as the incident row | `[1]` / `[1, 3]` | `[0]` / `[0, 1]` (includes `detail: false` row) |
| 4 | `search.test.ts` — caps only closed detail rows when a non-detail incident row is present | 20 detail indexes, none `0` | first 20 includes index `0` and stops at 19 |
| 5 | `ui-audit-s26.test.ts` — defers initial `revealHash` to load unless complete | source has `readyState`, `load` listener, `complete` | none present |
| 6 | `e2e/search.spec.ts` — caps search auto-open at 20 newly opened rows | 24 open details, 5 closed, note `24 of 30` | 23 open details (`details.scenario[open]` count 23) |
| 7 | `e2e/search-state.spec.ts` — counts only newly opened rows against the search cap | 29 open details, note hidden/empty | 28 open details |
| 8 | `e2e/search-state.spec.ts` — cleans empty and unknown URL parameters and preserves uppercase ones | lowercase params removed | `hide=["", "unknown"]`, `query`/`tag` still present |
| 9 | `ui-audit-s26.spec.ts` — whitespace-only input behaves like empty | rows/triage/sources visible, live full, no `query`, no note/highlight | triage hidden after `' '` (and rows filtered for `'   '`) |
| 10 | `ui-audit-s26.spec.ts` — whitespace-only URL normalized on fresh load | input `""`, all visible, URL query removed, live `""` until apply | input `"  "` (raw whitespace applied) |
| 11 | `ui-audit-s26.spec.ts` — trimmed text/tag-expression matching + highlight/URL agreement | `"  alpha  "` matches `alpha one`, URL `alpha` | 0 visible / heading not found (raw query used for matching) |
| 12 | `ui-audit-s26.spec.ts` — caps 20 real detail rows and note current | 20 open details, note `20 of 25`, Expand/Collapse/manual updates | 19 open details (incident row consumed slot) |
| 13 | `ui-audit-s26.spec.ts` — fresh-load `#scenario-*` focus (3 engines) | target summary focused after load | inactive (focus cleared at load) |
| 14 | `ui-audit-s26.spec.ts` — S24-hidden deep-link targets on fresh load | baseline hidden target stays hidden, closed, unfocused | baseline target hidden but `open=true` (revealed before baseline script) |
| 15 | `ui-audit-s26.spec.ts` — invalid recognized params cleaned on load | no lowercase `query`/`hide`/`tag`, `HIDE`/`utm`/hash kept | `query="  "`, `hide=["unknown",""]`, `tag="@missing"` kept |
| 16 | `ui-audit-s26.spec.ts` — canonical valid state + duplicates across reload | one `hide=passed`, one `tag=@a`, one `query=alpha` | duplicate/unknown `hide` values kept; raw query kept |
| 17 | `ui-audit-s26.spec.ts` — sentinel exact preset + duplicates cleaned | `hide=["passed","unexecuted"]`, no `query` | `hide=["passed","unexecuted","unknown","passed"]`, raw query kept |
| 18 | `ui-audit-s26.spec.ts` — `?change=` cleanup + shared cleanup | shared params removed, `change=bogus` removed by baseline, `change=fixed` kept | `hide=["unknown"]`, `query="  "` kept |
| 19 | `ui-audit-s26.spec.ts` — replaceState throw on load non-fatal | input normalized `""`, no page errors, URL unchanged | input `"  "` (raw query applied; no errors) |
| 20 | `slowest.spec.ts` — shared filters hide slowest and clearing restores | slowest section hidden under search/status/preset/tag/URL/combination | section stays visible |
| 21 | `slowest.spec.ts` — 320 px/200 % text hide/restore without overflow | hidden on search, visible after clear, overflow <= 1 | section stays visible |
| 22 | `slowest.spec.ts` — `?change=` alone visible, combined hides | visible for `?change=changed`, hidden for `?change=changed&query=alpha` | stays visible under combined query |

Passing guards in the Red run:

- Unit (99): existing `parseUrlState`/`serializeUrlState`/tag-expression/
  preset/`rowsToOpen` detail-only/zero-negative tests, current `CLIENT_SCRIPT`
  and `REPORT_CSS` SHA pins, 17,000 B client cap, 21 `client.*` key count,
  static incident SHA-256 pin (`renderIncident(..., staticMode=true)`), S14
  slowest pins, S25 collapse tests.
- Browser Chromium (26): all unmodified search/search-state tests (including
  all-passed 30-row cap `20 of 30`, tag-expression cap, reload/back/replaceState
  throw with filtering, no-JS/static search), all existing slowest tests plus
  the new static/no-JS filtered-URL guard, and the new static whitespace URL
  guard.
- Incident/outlines guards (36) and cross-engine existing focus tests passed as
  listed above.

## Notes and ambiguities

- **`rowsToOpen` explicit detail flag shape:** the mixed-row unit tests use
  `detail: true` / `detail: false` on row objects; the pre-existing tests pass
  detail-only rows without the flag. The natural contract is
  `detail?: boolean` where a missing flag means detail-only input is accepted
  and `detail: false` is skipped. An implementer may instead pass only
  `details[data-scenario]` rows from the client and keep an explicit flag; both
  shapes must satisfy the unit tests. No non-detail row may be returned or
  counted.
- **Query normalization location:** unit tests pin `parseUrlState` and
  `serializeUrlState` to trim/drop whitespace-only queries, matching design
  §6.9 "one normalization rule (`trim()` at the boundary)" used everywhere
  including URL serialization. If the implementer normalizes only in the client
  handler/restore path, these helper unit tests would still fail; putting the
  single normalization in `search.ts` (reused by the client) is the intended
  minimal route. Internal whitespace is preserved (`"alpha one"`).
- **UI-5 immediate branch:** fresh-load focus is exercised in all three engines
  and the baseline hidden-target test proves `revealHash()` runs after the
  baseline script; the `document.readyState === 'complete'` immediate branch is
  covered by a source-level guard only because inline script always parses
  while loading. The design names `window.addEventListener('load', revealHash)`
  explicitly; keep that mechanism.
- **Hidden baseline deep-link target stays closed:** the baseline hidden-target
  test asserts `open === false` in addition to hidden/unfocused, because a
  deferred `revealHash()` must skip the hidden target before its details-open
  loop (S24/UI-5: no forced visibility or conflicting-state cleanup).
- **Fresh-load live region:** whitespace-only URL and invalid-param cleanup
  both leave the effective state empty, so no `apply()` runs on load and the
  live region stays empty (S25 no load initializer); the full count appears
  only after a later input/filter event. The replaceState-throw test still
  expects the input value normalized to `""` on load (state normalization is
  independent of URL replacement success).
- **UI-4 note counts:** `{visible}` counts visible `[data-scenario]` rows
  including the non-expandable incident row (`25` for 24 details + 1 incident);
  hidden rows are excluded from both `visible` and open/closed counts. Manual
  toggle updates require listening for `<details>` `toggle` events (which do
  not bubble) or equivalent; note is cleared (`textContent = ''`) when hidden.
- **Slowest `?change=` interaction:** `?change=` alone is baseline-script-only,
  so the shared client leaves slowest visible; any active shared filter
  (`query`/`tag`/hidden statuses) hides it, including when combined with
  `?change=`. The baseline script is unchanged; `?change=` cleanup remains its
  responsibility (poll used in the combined-cleanup test because the baseline
  script runs after the shared client script).
- **Docs/pins:** no docs or byte pins were changed in Red. The implementer must
  update the intentional S26 pin set once `CLIENT_SCRIPT` changes (client/
  default-report/golden/characterization/build-parity/chunk/S14 pins and
  `render-baseline-filter.test.ts`/`slowest-s14.test.ts` client hash) while
  keeping static/no-JS bytes, `REPORT_CSS`, `BASELINE_SCRIPT`, catalogs,
  summary/CI/email/history/manifest/capabilities/help/version pins green;
  complete 27.2 docs/evidence (`DESIGN.md`, `GLOSSARY.md`,
  `docs/ARCHITECTURE.md`, `docs/I18N.md` only if copy changes,
  `docs/BACKLOG.md` deferred triggers, `docs/DROP-IN-VALIDATION.md` S26 rows,
  `s26-evidence.md`).

## Planned implementer touchpoints

- `src/render/search.ts`: add the single query normalization rule and apply it
  in `parseUrlState`/`serializeUrlState`; extend `OpenRow`/`rowsToOpen` to skip
  non-detail rows (`detail: false`) while preserving detail-only input and
  non-positive cap behavior; keep tag-expression helpers' existing trim tests.
- `src/render/report-client.ts`: normalize query at input/URL restore once and
  use it everywhere (matching, tag expression, highlight, URL, live, empty,
  note, triage/sources); call `syncUrl()` on load after restore so canonical
  cleanup/duplicates/empty params are applied non-fatally; track real
  `details[data-scenario]` rows only for `rowsToOpen`/`searchOpened`/`hiddenOpen`
  and never assign `open` to the incident `div`; derive/recompute the search
  note from current visible open/closed details after apply, Expand all,
  Collapse all, filter changes and manual `<details>` toggles; defer initial
  `revealHash()` to `window.addEventListener('load', revealHash)` when
  `document.readyState !== 'complete'` and run immediately when complete, keeping
  hashchange/in-page behavior synchronous; hide/restore the `#slowest-heading`
  section with the same shared-filter condition as triage/sources.
- Regenerate `src/render/client-bundle.ts` via `npm run assets`; measure
  `CLIENT_SCRIPT` against the fixed 17,000 B cap and `dist/cli.js`/`dist/index.js`
  against 493,000/419,000 B; stop/report if the client cap is exceeded.
- Update intentional client-script/default-report/golden/S14 pins once, keep
  `REPORT_CSS`/`BASELINE_SCRIPT`/static bytes/catalogs unchanged; complete 27.2
  docs/evidence and run focused tests plus full gate (`hygiene`, `check`,
  `test:e2e`, `package:check`, strict OpenSpec, report-shell host rows 1–5 or
  approved exception) and the S26 review set (SCR, CR, DAR, STR, UXR, ILA, SEC,
  PCA if bundle delta material).
