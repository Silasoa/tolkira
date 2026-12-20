# TDD-Red record — S4 baseline named lists + report change filter (B-050)

Date: 2026-12-19
Scope: task 4.1 of `ci-gate-agent-model` (meta-issue #38).
No production code, docs or existing test was weakened or skipped. Test-side
changes:

- `test/baseline-lists.test.ts` — new summary matcher, CLI and no-baseline
  byte tests for `baseline.newFailures` / `baseline.fixed`.
- `test/ci-baseline-lists.test.ts` — new Markdown CI named-list tests, caps,
  inert escaping, no-baseline bytes and GitHub/Azure/email guards.
- `test/render-baseline-lists.test.ts` — new panel named-list tests (rows,
  caps, JSON pointer, localization, hostile text, static, no-baseline).
- `test/render-baseline-filter.test.ts` — new localized catalog copy, toolbar
  control, conditional asset/CSP/size-ceiling and shared-asset identity tests.
- `test/baseline-s4-helpers.ts` — test-only readers/builders for the new
  lists and script extraction.
- `test/e2e/baseline-filter.spec.ts` — new browser acceptance tests for filter
  semantics, URL state, AND filtering, empty groups, keyboard, 320 px/200%,
  print, retry and static/no-JS/no-baseline behavior.
- Intentional test-side re-pins/anchor updates for the approved contract:
  - `test/baseline-summary.test.ts` — baseline block key order now expects
    `status, counts, newFailures, fixed, notInThisRun` (fails RED until 4.2).
  - `test/render-baseline.test.ts` — badge-run emptiness assertion narrowed
    from "no `<h3>` at all" to "no Not in this run heading" so the new named
    lists can exist; direct panel fixture carries empty lists.
  - `test/render-seam.test.ts` — smuggled comparison fixture carries empty
    lists.
  - `test/baseline-helpers.ts` — `summaryWithBaseline` accepts optional named
    lists (defaults empty), preserving existing callers.

## Commands and results

Targeted Red run:

```text
npx vitest run test/baseline-lists.test.ts test/ci-baseline-lists.test.ts \
  test/render-baseline-lists.test.ts test/render-baseline-filter.test.ts \
  --reporter=json --outputFile=.tmp/s4-red.json
```

Result: 4 files, 38 tests: **30 failed**, 8 passed, 0 skipped.

| File | Failed | Passed | Total |
| --- | ---: | ---: | ---: |
| `test/baseline-lists.test.ts` | 11 | 1 | 12 |
| `test/ci-baseline-lists.test.ts` | 6 | 3 | 9 |
| `test/render-baseline-lists.test.ts` | 8 | 1 | 9 |
| `test/render-baseline-filter.test.ts` | 5 | 3 | 8 |

Intentional existing re-pin RED:

```text
npx vitest run test/baseline-summary.test.ts
# 11 tests: 1 failed, 10 passed
# FAIL: baseline JSON block appears only with a baseline, stays schema 2 and
# keeps the block position — block keys are still status, counts, notInThisRun
```

Browser Red run (Chromium; full Firefox/WebKit matrix remains the later gate):

```text
PLAYWRIGHT_JSON_OUTPUT_NAME=.tmp/s4-e2e-red.json \
  npx playwright test test/e2e/baseline-filter.spec.ts --project=chromium
# 10 tests: 9 failed, 1 passed (the no-baseline guard)
```

Existing regression check (unmodified suites, unchanged default pins):

```text
npx vitest run test/baseline-matcher.test.ts test/baseline-reader.test.ts \
  test/ci-baseline.test.ts test/ci.test.ts test/ci-markdown-details.test.ts \
  test/render-baseline.test.ts test/render-characterization.test.ts \
  test/render-golden.test.ts test/render-chunks.test.ts test/styles.test.ts \
  test/client-bundle.test.ts test/i18n-catalog.test.ts test/search.test.ts \
  test/dom-contract.test.ts test/render-seam.test.ts test/cli-baseline.test.ts
# 16 files, 316 passed, 3 skipped
```

Other gates:

- `npm run typecheck` — clean.
- `npm run lint` — clean.
- `npm run format:check` — clean.
- `npm run hygiene` — clean before commit.

## Exact RED failures

### Summary matcher/CLI (`test/baseline-lists.test.ts`, 11 failed)

- `adds newFailures and fixed in fixed block and entry key order` — block keys
  are `status, counts, notInThisRun`.
- `decides membership across statuses, unexecuted rows and baseline failures`
  — `baseline.newFailures is missing`.
- `keeps ambiguous groups out of both lists` — `baseline.newFailures is missing`.
- `sorts by feature, name, numeric example, missing example then URI` —
  `baseline.newFailures is missing`.
- `sorts fixed rows with the same comparator` — `baseline.newFailures is missing`.
- `caps newFailures at 50 and fixed at 50 for 50 rows while counts stay
  complete` — `baseline.newFailures is missing`.
- `... for 51 rows ...` — `baseline.newFailures is missing`.
- `... for 60 rows ...` — `baseline.newFailures is missing`.
- `emits one fixed entry for a retried scenario by its final attempt` —
  `baseline.newFailures is missing`.
- `accepts old baselines and ignores nested named lists in new baseline
  documents` — `baseline.newFailures is missing`.
- `emits the named lists through the CLI --json with schema 2 and no baseline
  path` — block keys are `status, counts, notInThisRun`.

### Markdown CI (`test/ci-baseline-lists.test.ts`, 6 failed)

- `adds New failures and Fixed sections after the baseline line in array order`
  — `### New failures` missing (`-1`).
- `omits empty sections and keeps the baseline line unchanged` — expected
  `### New failures` for the non-empty list.
- `puts both named sections before the empty-run and zero-executed returns` —
  sections missing.
- `caps New failures and Fixed at 20 and states the omitted count with --json`
  — no list entries (`new 00` missing).
- `keeps hostile feature, name and example text inert inside code spans` — no
  code-span entry.
- `caps each identity at 200 code points before escaping` — no list entry.

### HTML panel (`test/render-baseline-lists.test.ts`, 8 failed)

- `renders New failures and Fixed rows in summary array order with status and
  example` — no `<h3>New failures</h3>`.
- `caps each list at ten entries and states how many more are in --json` — no
  `new 00` row.
- `states the JSON cap honestly when the summary arrays are capped at 50` — no
  `entry 00` row.
- `omits empty list headings and uses localized German labels` — no
  `<h3>Neue Fehler</h3>`.
- `escapes hostile text as inert panelText and strips controls, bidi and ansi`
  — no named-list row.
- `shows the lists beside the existing counts and notInThisRun rows` — no
  headings in the report panel.
- `localizes report headings in German while keeping test data verbatim` — no
  English/German named-list headings.
- `keeps the lists in static mode without scripts or toolbar controls` — no
  named-list headings in the static panel.

### Catalog/control/assets (`test/render-baseline-filter.test.ts`, 5 failed)

- `ships the required baseline list and filter keys in English and German` —
  `baseline.newFailuresList` is `undefined` in `en.json`.
- `renders the localized filter labels in order only when a baseline exists` —
  toolbar lacks `Baseline change`.
- `uses the German catalog labels in the toolbar` — toolbar lacks
  `Baseline-Änderung`.
- `adds a separate baseline script and baseline CSS only with a baseline` — 2
  JS scripts instead of 3 (no conditional baseline script).
- `keeps the baseline script conditional on a baseline report` — no distinct
  baseline script exists.

### Browser filter (`test/e2e/baseline-filter.spec.ts`, 9 failed)

- `applies New failures, Fixed and Changed to the scenario rows` — no filter
  option `New failures`.
- `combines with search, status and tag filters using AND and keeps empty copy`
  — no filter option `New failures`.
- `restores ?change=fixed and removes invalid values while preserving other
  params` — `?change=fixed` leaves all 9 rows visible.
- `treats a retried passing scenario as Fixed and keeps it in Changed` — no
  filter option `Fixed`.
- `hides features, rules and outlines with no remaining rows` — `?change=new-
  failure` leaves all 4 rule rows visible.
- `supports keyboard operation and visible focus for every option` — no
  toolbar change control.
- `wraps at 320 px and 200% text without overflow and keeps lists visible` — no
  filter option `Changed`.
- `keeps the panel named lists readable in print media` — no panel
  `New failures` heading.
- `omits the change filter and keeps every row visible` (static, JS off) — no
  panel `New failures` heading.

## Passing guards

- Default no-baseline summary bytes (`legacy/failed.json`, 8,112 B, SHA-256
  `d73149989b1b3c8a889a23784da964f2f5f20eead3fff9b56a3c6e49e669a4f0`) and
  absence of baseline/list keys.
- No-baseline Markdown bytes (`legacy/failed.json`, SHA-256
  `36e67a4b094f6407f8995b9a23f62278fba184700cc48f35bd6c815b0b0d147b`).
- GitHub and Azure annotation bytes unchanged with named lists present.
- Email bytes unchanged with named lists present.
- Shared default asset identity: `CLIENT_SCRIPT` 15,812 B, SHA-256
  `3dbc7eba926ebb4201d1953ad050be8afa6ca9f50ee3eec8377411ee3020e75b`
  (<16,000 B budget); `REPORT_CSS` 45,310 B, SHA-256
  `576d69fcac62a669bdacefddca8ac6dec974098d907a7d04254b8429e411cea0`.
- Static baseline control omission and static asset shape (no scripts, baseline
  CSS appended only with baseline); no-baseline report has no named lists and
  no baseline CSS.
- Browser no-baseline report ignores `?change=fixed` and has no filter control.
- Existing report/summary/CI/email/history default characterization, golden,
  build-parity and chunk pins are untouched and pass (the two baseline rows in
  `CHUNK_OPTION_MATRIX` remain old pins and will need intentional re-pinning
  when 4.2 changes baseline-present HTML).

## Requirement → test mapping (S4 criteria)

| S4 criterion / spec scenario | Test(s) |
| --- | --- |
| Summary block fixed key order `status, counts, newFailures, fixed, notInThisRun`; entry shape `feature, name, uri, status, executed[, example]`; schema 2; no id/path/extra claim | `test/baseline-lists.test.ts`: `adds newFailures and fixed in fixed block and entry key order`, `emits the named lists through the CLI --json with schema 2 and no baseline path`; `test/baseline-summary.test.ts` re-pin |
| Membership rules: current failing statuses new-failure (matched and unmatched), baseline failure executed only, fixed requires matched executed baseline failure and current passed, still-failing/added/unchanged/skipped/pending/unexecuted/ambiguous excluded | `test/baseline-lists.test.ts`: `decides membership across statuses, unexecuted rows and baseline failures`, `keeps ambiguous groups out of both lists` |
| Retries use the final attempt only (one fixed entry) | `test/baseline-lists.test.ts`: `emits one fixed entry for a retried scenario by its final attempt`; e2e `treats a retried passing scenario as Fixed and keeps it in Changed` |
| Sort feature, name, numeric example (`#1.2` before `#1.10`), missing example last, then UTF-16 display URI | `test/baseline-lists.test.ts`: `sorts by feature, name, numeric example, missing example then URI`, `sorts fixed rows with the same comparator` |
| 50-entry cap for both arrays with complete counts at boundary 50/51/60 | `test/baseline-lists.test.ts`: `caps newFailures at 50 and fixed at 50 for {50,51,60} rows while counts stay complete` |
| Old baselines without arrays valid; new baseline documents with nested arrays ignored; reader unchanged | `test/baseline-lists.test.ts`: `accepts old baselines and ignores nested named lists in new baseline documents` |
| No-baseline summary bytes unchanged and additive optional fields | `test/baseline-lists.test.ts`: `keeps the default summary bytes and carries no baseline lists`; existing summary/characterization pins |
| Markdown CI sections only when non-empty, after `Baseline:` line and before failed/empty/zero-executed returns, array order, code-span feature/name/example/status | `test/ci-baseline-lists.test.ts`: `adds New failures and Fixed sections after the baseline line in array order`, `omits empty sections and keeps the baseline line unchanged`, `puts both named sections before the empty-run and zero-executed returns` |
| Markdown caps 20 each and states omitted count with `--json` (incl. counts beyond summary 50 cap) | `test/ci-baseline-lists.test.ts`: `caps New failures and Fixed at 20 and states the omitted count with --json` |
| Markdown inert escaping/injection: HTML, script, links/images, backticks, newlines/headings; 200 code-point identity cap before escaping | `test/ci-baseline-lists.test.ts`: `keeps hostile feature, name and example text inert inside code spans`, `caps each identity at 200 code points before escaping` |
| Markdown no-baseline bytes, exact `Baseline:` line, GitHub/Azure unchanged, email unchanged | `test/ci-baseline-lists.test.ts`: all guards in section above |
| HTML panel named lists in summary order, existing entry rendering with feature/name/example/current status, escaped text/no links, existing counts/notInThisRun preserved | `test/render-baseline-lists.test.ts`: `renders New failures and Fixed rows in summary array order with status and example`, `shows the lists beside the existing counts and notInThisRun rows` |
| Panel caps 10 each, remaining-count JSON pointer / capped pointer, no dead more control, counts complete | `test/render-baseline-lists.test.ts`: `caps each list at ten entries and states how many more are in --json`, `states the JSON cap honestly when the summary arrays are capped at 50` |
| Panel escaped `panelText`, control/ANSI/bidi stripping, no links/path/script | `test/render-baseline-lists.test.ts`: `escapes hostile text as inert panelText and strips controls, bidi and ansi` |
| Panel German headings/status labels, test data verbatim; catalog keys exact en/de copy and descriptions | `test/render-baseline-lists.test.ts`: `omits empty list headings and uses localized German labels`, `localizes report headings in German while keeping test data verbatim`; `test/render-baseline-filter.test.ts`: `ships the required baseline list and filter keys in English and German` |
| Panel static/no-JS/print/narrow viewport; no-baseline byte/CSS identity | `test/render-baseline-lists.test.ts`: `keeps the lists in static mode without scripts or toolbar controls`, `renders no named lists and no baseline CSS without a baseline`; e2e print, static and 320 px/200% tests |
| Toolbar change filter localized All/New failures/Fixed/Changed in order only with baseline, omitted static/default; German labels | `test/render-baseline-filter.test.ts`: `renders the localized filter labels in order only when a baseline exists`, `uses the German catalog labels in the toolbar`, `omits the control in static baseline reports` |
| Filter decision table: New failures, Fixed, Changed (new-failure/fixed/still-failing/added), unchanged/skipped/unexecuted hidden, live count, empty copy, panel stays whole-run | e2e: `applies New failures, Fixed and Changed to the scenario rows`, `combines with search, status and tag filters using AND and keeps empty copy` |
| Filter AND with search/status/tag, hide empty features/rules/outlines/examples groups | e2e: `combines with search, status and tag filters using AND and keeps empty copy`, `hides features, rules and outlines with no remaining rows` |
| URL state `?change=new-failure|fixed|changed` restore, invalid removed, other params (`query`/`tag`/`hide`/hash) preserved | e2e: `restores ?change=fixed and removes invalid values while preserving other params` |
| No-baseline filter absent/ignored; static no-JS filter absent and all rows visible | e2e: `ignores ?change when the report has no baseline`, static `omits the change filter and keeps every row visible`; unit no-baseline tests |
| Keyboard/visible focus and 320 px/200% wrapping; print readability | e2e: `supports keyboard operation and visible focus for every option`, `wraps at 320 px and 200% text without overflow and keeps lists visible`, `keeps the panel named lists readable in print media` |
| Conditional assets: separate baseline script only with baseline; baseline CSS appended; CSP hashes all scripts; size ceilings; shared client bundle/CSS byte identity and <16 KB budget | `test/render-baseline-filter.test.ts`: `keeps the shared default client bundle and stylesheet byte-identical`, `adds a separate baseline script and baseline CSS only with a baseline`, `keeps the default script and CSS shape for baseline static mode`, `keeps the baseline script conditional on a baseline report`; `test/client-bundle.test.ts` |

Asset-size evidence pinned by the Red tests:

- Shared default client budget unchanged: `CLIENT_SCRIPT.length < 16_000`
  (currently 15,812 B); default `CLIENT_SCRIPT`/`REPORT_CSS` SHA-256 pins above.
- Conditional baseline CSS ceiling: `BASELINE_CSS.length <= 6_000` (currently
  1,058 B before S4 styles).
- Conditional baseline script ceiling: extracted baseline script `<= 6_000` B;
  combined conditional `BASELINE_CSS + baseline script <= 12_000` B.

## Notes, intentional re-pins and deferrals

- `test/chunk-fixtures.ts` baseline option matrix hashes (`baseline`,
  `baseline + history`) will intentionally need re-pinning in 4.2 when
  baseline-present HTML gains lists/filter/script; the no-baseline matrix rows
  and report hash `d941cd76…` must stay unchanged. Not re-pinned in Red because
  the new bytes do not exist yet.
- If implementation adds a new module under `src/render/` for the conditional
  baseline client, `test/render-modules.test.ts`'s exact layer/foundation set
  must be updated intentionally (and default bundle bytes must still match the
  hash pin).
- Conditional integration stop point: if integrating the baseline filter
  requires changing `src/render/report-client.ts`/shared client bundle or
  `REPORT_CSS` so `CLIENT_SCRIPT`/`REPORT_CSS` hashes or no-baseline HTML bytes
  change, stop and ask the user per design §4.4 before altering default report
  bytes.
- Task 4.3 documentation updates (`AGENT-INTERFACE.md`, `CI.md`,
  `ARCHITECTURE.md`, `LIMITATIONS.md`, `I18N.md`, README examples, help/version
  pins if needed) are not Red-tested here beyond the catalog copy; they belong
  to 4.2/4.3 implementation.
- Host rows 1–5 are recording tasks for 4.2/4.3; they were not faked or run in
  this Red step.
- Email baseline depth remains deferred; the email guard only pins current
  no-baseline-depth behavior.
- The browser Red run used Chromium only; the full browser gate (Chromium,
  Firefox, WebKit and viewports) runs after implementation.
- No production code, docs, local paths, secrets or generated artifacts were
  added; `.tmp` JSON evidence and Playwright `test-results` output are ignored.

## Red corrections / 4.2 re-pins

- **Tooling suppression pin:** `d4b37e6` added
  `test/render-baseline-lists.test.ts no-control-regex` to the pinned lint
  suppression inventory in `test/tooling-config.test.ts`.
- **4.2 intentional re-pins:** `d4b37e6` re-pinned the two baseline rows in
  `CHUNK_OPTION_MATRIX` (`baseline` and `baseline + history`), the
  `test/fixtures/build/parity.json` declaration hashes/manifest and the
  authoritative declaration manifest hash (`dist/baseline.d.ts`,
  `dist/i18n/catalogs.d.ts`, `dist/render/client-bundle.d.ts`) for the new
  baseline columns and generated client bundle comment. Declaration count stays
  74, dist entries 81 and tarball entries 100.
- **S4 fixer re-pins:** moving the conditional script to typed
  `scripts/baseline-client.ts` (bundled by `scripts/build-search.mjs`, checked
  by the client/server typecheck and knip) and integrating the change filter
  changed only the conditional `BASELINE_SCRIPT`/`BASELINE_CSS`; default
  report/client pins stay unchanged. Re-pinned only the two baseline chunk
  hashes: `baseline` `f55ebc805459829c48a2ef520dccdc4312d3bc16582cc40aca6b6b6ea3a88337`
  and `baseline + history`
  `cac6194b321e83f7de7dc59aacc38279b823b9abad94044b6261c1bae03e42e5`.
- **Follow-up print fragmentation re-pin:** adding the print rules to
  `baseline.css` changed only the conditional CSS (`BASELINE_CSS` 1,267 → 1,350
  B, combined with `BASELINE_SCRIPT` 3,133 B = 4,483 B, under the
  6,000/6,000/12,000 B ceilings) and re-pinned the two baseline chunk hashes:
  `baseline`
  `60a27994ae1c4de85581c903c50559366c90328fef1ec90f1bebc18d7e7e328f` and
  `baseline + history`
  `8df2ca1ea545fc1fa93720f044014e18b92478e0e610e91f6e607e1dae8276d6`
  (superseding `f55ebc80…` and `cac6194b…`). `CLIENT_SCRIPT` 15,812 B, its
  SHA-256 `3dbc7eba926ebb4201d1953ad050be8afa6ca9f50ee3eec8377411ee3020e75b`,
  `REPORT_CSS` 45,310 B, its SHA-256
  `576d69fcac62a669bdacefddca8ac6dec974098d907a7d04254b8429e411cea0` and
  the default report hash `d941cd76…` stay unchanged. Current bundles: cli
  447,595 B (ceiling 456,898, headroom 9,303), index 385,009 B (ceiling
  400,259, headroom 15,250) under the 2026-12-20 user-approved +8% 0.9.0
  exception (`8a9a05e`; compat stays +2%). Host rows were refreshed on final
  build `8a9a05e` in `961d205` (`docs/DROP-IN-VALIDATION.md`, task 4.3,
  B-050); baseline HTML and static baseline HTML are +83 B from the inline
  print CSS, gates 139 files / 2,750 passed / 47 skipped and e2e 560 passed /
  10 skipped.
- **Asset sizes at 4.2 follow-up:** `CLIENT_SCRIPT` 15,812 B (unchanged,
  SHA-256 `3dbc7eba926ebb4201d1953ad050be8afa6ca9f50ee3eec8377411ee3020e75b`),
  `REPORT_CSS` 45,310 B (unchanged, SHA-256
  `576d69fcac62a669bdacefddca8ac6dec974098d907a7d04254b8429e411cea0`),
  `BASELINE_CSS` 1,350 B, `BASELINE_SCRIPT` 3,133 B (combined 4,483 B under
  the 6,000/6,000/12,000 B ceilings). Current bundles: cli 447,595 B (ceiling
  456,898, headroom 9,303), index 385,009 B (ceiling 400,259, headroom 15,250)
  under the 2026-12-20 +8% 0.9.0 exception (`8a9a05e`; compat stays +2%).
- **Narrow Red wording correction (finding B):** the 60-new-failures case in
  `test/ci-baseline-lists.test.ts` pinned `omittedNote(sixty)` matching `40`,
  the over-promising "40 more ... not listed. Use --json" wording that ignored
  the 50-entry summary cap. It now asserts the honest capped note mirroring the
  HTML `baseline.moreCapped` copy (`30 more new failures are in the JSON summary
  of 60 (up to 50); 10 are only counted. Use --json for the summary.`), plus the
  matching fixed-list case. The 25/21 uncapped assertions are unchanged; the
  spec and design still require the omitted-count note to point to `--json`.
- **Fixer test hardening:** `visibleScenarioNames` now uses Playwright real
  visibility (`filter({ visible: true })`) so rows in collapsed passed-only
  features are not counted; e2e covers opening those features under
  Fixed/Changed, hiding/restoring triage/sources/search note, URL write/remove/
  reload/preserve-params, all-four-option keyboard cycling with a computed focus
  outline, German 320 px/200% live-count/empty text and preset AND change.
  `test/render-baseline.test.ts` restores the list-absence guarantee (a
  zero-change panel asserts no `<h3>` and no `class="baselineList"`, and
  `badgeRun` pins exactly its two legitimate named lists), and
  `test/baseline-s4-helpers.ts` reads the typed lists directly.
- Host rows 1–5, task 4.3 and B-050 are complete; final host evidence is in
  `docs/DROP-IN-VALIDATION.md` (refresh `961d205`, build `8a9a05e`).
