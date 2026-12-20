# TDD-Red record — S8 B-069 featureless Messages grouping

Date: 2026-12-20
Scope: task 8.1 of `ci-gate-agent-model` (meta-issue #38).

No production code, docs, config, generated artifact or existing test was
changed, weakened or skipped. Test-side changes:

- `test/fixtures/messages/featureless.ndjson` — local Messages fixture with no
  `gherkinDocument` envelope: two scenarios (one passed, one failed with an
  inline PNG attachment and `@smoke`/`@regression` tags) for
  `features/featureless/checkout.feature`, one passed scenario for
  `features/featureless/search.feature`, and one passed scenario with an empty
  URI (`Feature` fallback, `@orphan` tag).
- `test/fixtures/messages/README.md` — documents the new fixture.
- `test/featureless-messages-helpers.ts` — deterministic Messages builder for
  featureless pickles (statuses, tags, pickled locations, attempts/retries,
  no-result and never-started rows, no-step rows, attachments) using no
  production changes.
- `test/featureless-messages-s8.test.ts` — model, summary, HTML, static,
  history, status, ordering, real-feature precedence and hostile/long-name
  acceptance and edge tests.
- `test/featureless-messages-cli-s8.test.ts` — CLI/API parity, `--details`,
  baseline identity/migration, BOM/CRLF ordering and multi-file source tests.
- `test/featureless-messages-docs-s8.test.ts` — documentation pins for the
  fallback contract and the old `feature: ""` baseline migration note.

The fixture and tests contain no local paths or secrets.

## Commands and results

Targeted Red run (Windows host, Node v26.15.1):

```text
npx vitest run test/featureless-messages-s8.test.ts \
  test/featureless-messages-cli-s8.test.ts \
  test/featureless-messages-docs-s8.test.ts \
  --reporter=json --outputFile=.tmp/s8-red.json
```

Result: 3 files, 21 tests: **20 failed**, 1 passed, 0 skipped, 0 todo.

| File | Failed | Passed | Total |
| --- | ---: | ---: | ---: |
| `test/featureless-messages-cli-s8.test.ts` | 6 | 0 | 6 |
| `test/featureless-messages-docs-s8.test.ts` | 2 | 0 | 2 |
| `test/featureless-messages-s8.test.ts` | 12 | 1 | 13 |

The one passing row is a guard: a featureless pickle sharing a real feature's
URI already resolves to that real feature and must stay free of a duplicate
synthetic row.

Existing regression suites covering ordinary fixtures, report surfaces and
the current featureless pins (unmodified, all passing on this host):

```text
npx vitest run test/render-characterization.test.ts test/render-golden.test.ts \
  test/render-baseline.test.ts test/render-tags.test.ts test/render-triage.test.ts \
  test/render-feature-matrix.test.ts test/model-summary-cross-check.test.ts \
  test/model.test.ts test/cli-edge.test.ts --reporter=dot
# 9 files, 232 passed, 1 skipped
```

The default legacy report hash
`d941cd76accfc56927ecc68d4c548d2c4fdebcc9b5f80b72070246a7868b3701`,
the golden files, characterization hashes and current ordinary pins are
unchanged. No ordinary fixture pin needs re-pinning.

Other checks on this Red commit:

- `npm run typecheck` — clean.
- `npm run lint` — clean.
- `npm run format:check` — clean.
- `npm run lint:dead` — clean apart from the two pre-existing knip
  configuration hints.
- `npm run hygiene` — clean after staging.

## Why the failures are RED

- **Model/HTML grouping (12 failures):** `buildReportModel` creates no
  `ReportFeature` without a `gherkinDocument` feature, so `model.features` is
  empty and the HTML has zero feature rows, no incident panel and no triage row
  even though model scenarios exist. Summary `counts.features` is `0` and
  `scenarios[].feature` is `""`, so summary/model/HTML disagree. The new fixture
  expects three synthetic rows in first-appearance order (checkout, search,
  `Feature` for the empty URI), failed/undefined/ambiguous/skipped/passed/
  unknown rows visible, tags/matrix/triage/incident/anchors populated, and
  attachments retained. The mixed-input test expects synthetic rows appended
  after real features in the model and exception-first ordering in the HTML.
- **Fallback/identity edges:** display-URI fallback (`file:///home/<user>/...`
  and Windows drive/home forms) produces `featureName` already but no synthetic
  feature row/summary name; the empty URI currently stays `""` instead of the
  stable `Feature` label. Distinct raw sources that both display as empty must
  remain separate synthetic identities, while multiple empty-URI scenarios share
  the single stable fallback key.
- **Unexecuted/retry/hook/nameless edges:** started-but-unexecuted featureless
  pickles need one visible unknown synthetic feature (summary count included),
  never-started pickles stay pruned, hook-only failed scenarios and retries stay
  under the synthetic feature, and a missing scenario name / missing AST ids
  remains visible without an outline.
- **CLI/API/baseline parity (6 failures):** `--json`/`--out --details` summaries
  currently report `counts.features: 0` and empty `feature` fields; old 0.8
  baselines with `feature: ""` currently match current featureless rows instead
  of being treated as a different identity; BOM/CRLF input and multi-file input
  also report zero synthetic features. The expected baseline behaviour is
  `added`/`notInThisRun` (old `""`) and `new-failure`/`notInThisRun` for a failed
  old row, while a baseline carrying the new display-URI fallback matches as
  `other` with `--details` parity.
- **Docs pins (2 failures):** `docs/AGENT-INTERFACE.md` still says the summary
  `feature` field stays `""` for a featureless scenario and neither
  `AGENT-INTERFACE.md` nor `docs/LIMITATIONS.md` documents the fallback or the
  old-baseline re-baselining migration yet.

## Requirement → test mapping (S8 criteria)

| S8 criterion / spec scenario | Test(s) |
| --- | --- |
| Featureless Messages without a feature document gets one synthetic feature per source; HTML feature row and summary agree; failed scenario visible; counts.features = visible rows; no `feature: ""` | `test/featureless-messages-s8.test.ts`: `builds one synthetic feature per source in HTML and summary`; `test/featureless-messages-cli-s8.test.ts`: `keeps CLI JSON and HTML in agreement with --details fields`, `keeps API summary and HTML agreement for featureless input` |
| Synthetic feature metadata: deterministic id, `Feature` keyword, empty tags/backgrounds/description, `displayUri(uri)` or `Feature` name; raw source identity groups same source and separates distinct sources | `test/featureless-messages-s8.test.ts`: `builds one synthetic feature per source in HTML and summary`, `uses displayUri fallback and the stable Feature label without leaking users`, `groups matching raw sources and separates distinct raw sources with the same fallback label` |
| Failed scenario visible/open without missing feature; incident panel, triage link, row anchors and source de-homed | `test/featureless-messages-s8.test.ts`: `keeps failed rows, incident, anchors, tags, matrix and triage consistent`, `keeps a hook-only failed featureless scenario visible and failed`; `test/featureless-messages-cli-s8.test.ts`: CLI parity test |
| Tags on featureless pickles, tag filter/overview, feature matrix, triage and attachments/screenshots retained and consistent | `test/featureless-messages-s8.test.ts`: `keeps failed rows, incident, anchors, tags, matrix and triage consistent` |
| All executed statuses (passed/failed/skipped/pending/undefined/ambiguous/unknown) visible under one synthetic feature; unexecuted-only visible and never-started pruned; retries/details | `test/featureless-messages-s8.test.ts`: `keeps every executed status visible under one synthetic feature`, `keeps unexecuted-only synthetic features visible and prunes never-started ones`, `keeps retries under the same synthetic feature and reports details` |
| Real features win; real fixture precedence; mixed real + featureless model append order and HTML exception-first order | `test/featureless-messages-s8.test.ts`: `appends synthetic rows after real features in the model and orders exceptions first in HTML`, `does not duplicate a real feature when a featureless pickle shares its URI` |
| Multiple/same/different/empty URIs, Windows and POSIX display-URI de-homing, missing scenario name, missing AST/outline ids, hostile controls/HTML escaping and very long names | `test/featureless-messages-s8.test.ts`: `uses displayUri fallback and the stable Feature label without leaking users`, `keeps a featureless scenario with a missing name and unlinked AST ids visible`, `sanitizes and escapes hostile featureless fallbacks and long names`, `groups matching raw sources and separates distinct raw sources with the same fallback label` |
| CLI/API parity, `--details`, BOM/CRLF NDJSON ordering, multi-file distinct sources, static report, history aggregate counts | `test/featureless-messages-cli-s8.test.ts`: all six tests; `test/featureless-messages-s8.test.ts`: `renders featureless rows in static mode and keeps history counts aligned` |
| Baseline identity uses the same synthetic feature key; old 0.8 `feature: ""` baselines no longer match and need re-baselining; no automatic migration | `test/featureless-messages-cli-s8.test.ts`: `treats old feature: "" baselines as a different synthetic feature identity`, `matches a new fallback baseline with --details and CLI/API parity` |
| Documented fallback contract and migration note in `AGENT-INTERFACE.md`/`LIMITATIONS.md`; old empty-feature contract removed | `test/featureless-messages-docs-s8.test.ts`: both tests |
| Ordinary inputs byte-identical; no synthetic rows/pins changes | Existing unmodified `test/render-characterization.test.ts`, `test/render-golden.test.ts`, `test/render-baseline.test.ts`, `test/render-tags.test.ts`, `test/render-triage.test.ts`, `test/render-feature-matrix.test.ts`, `test/model-summary-cross-check.test.ts` all green; report hash `d941cd76…` unchanged |

## Intentional existing pin updates for the implementer (not weakened)

These existing rows encode the old `feature: ""`/empty-fallback contract and
must be updated deliberately in 8.2 (the Red commit leaves them untouched):

- `test/model.test.ts` — `keeps an empty URI fallback empty` expects
  `model.scenarios[0].featureName === ''`; the new contract is `Feature`, and
  the test should also assert the synthetic feature row/summary fallback. The
  `home-only two-segment path` row (`/home/<user>`) also expected the old empty
  featureName and now expects the stable `Feature` fallback while its display URI
  stays empty.
- `test/cli-edge.test.ts` — the five
  `keeps a featureless Messages $name URI free of the user name and the feature
  empty` rows expect `summary.scenarios[0].feature === ''`; update them to
  expect the same de-homed display URI already asserted for `uri`, with a
  non-empty/`Feature` assertion (never weaken the no-user-name privacy checks).
- `docs/AGENT-INTERFACE.md` line describing the summary `feature` field staying
  `""`, and `docs/LIMITATIONS.md` featureless coverage, are intentionally
  changed by 8.2; the new docs test pins the fallback and the re-baselining
  note.

No ordinary fixture, golden, characterization hash, build-parity or declaration
pin is expected to move. If an implementation changes one, stop and treat it as
a contract deviation instead of re-pinning it.

## Red test corrections (8.2, documented)

Three Red assertions were technically incompatible with existing approved and
pinned contracts; they were corrected without weakening their intent:

- `test/featureless-messages-s8.test.ts` (nameless row): `toMatchObject({ outline:
  undefined })` and `toMatchObject({ example: undefined })` require an own key
  holding `undefined`, while the contract is an absent optional field. Replaced
  with explicit `toBeUndefined()` assertions; the same visibility and metadata
  checks stay.
- `test/featureless-messages-cli-s8.test.ts` (BOM/CRLF): exact HTML string
  equality is impossible because the report's Details tab shows the on-disk
  input size and BOM + CRLF add 19 bytes. The test now normalizes only the
  `Input data` byte count before comparing HTML bytes; summary equality and the
  feature order assertions remain exact.
- `test/featureless-messages-cli-s8.test.ts` (multi-file): `resolveInputFiles`
  deterministically sorts resolved input paths by UTF-16 code units, and
  `test/input-resolve-scan.test.ts` / `test/render-report.test.ts` pin that order
  as the report feature order. Reversing `[fileB, fileA]` therefore still yields
  `shared-a` then `shared-b`; the assertion now pins that fixed order instead of
  argv order while keeping the distinct-source and determinism checks.

## Notes and deferrals

- **Fallback rule pinned from spec/design:** synthetic identity key is the raw
  pickle URI first, otherwise the display URI, otherwise a stable fallback key
  (superseded by the fixer addendum: raw pickle URI, else one shared fallback
  key); display name is `displayUri(uri)` when non-empty, otherwise `Feature`.
  Synthetic rows append after known features in first-appearance order; the
  existing Report ordering remains exception-first. Real feature documents win
  for their URI/scenario id; a started unexecuted featureless row still forms a
  visible feature, while a never-started pickle stays pruned.
- **Migration:** old 0.8/previous featureless baselines carrying `feature: ""`
  and old baselines with a missing, empty or whitespace-only real-feature name
  (`feature: ""` or whitespace) are different identities under 0.9 and must be
  regenerated/re-baselined with 0.9.0; there is no automatic baseline
  migration. Documentation/changelog updates belong to 8.2/S20.
- **Downstream surfaces:** S8's spec change is HTML and summary; the shared
  summary drives email/CI/manifest/history. No separate email/CI byte pins were
  added for featureless input (ordinary inputs remain covered by existing
  pins); history aggregate `counts.features` is asserted against the synthetic
  features.
- **Deferred to 8.2 / gate:** implementation of the shared seam, docs updates,
  browser/e2e coverage, host rows 1–5 (or written exception), review set and S8
  commit. No S9+ display-URI edge hardening is included or tested here.

## Implementer addendum (8.2)

- **Implementation:** `featurelessSource` in `src/report/index-run.ts` is the
  shared seam (key = raw URI, else display URI, else one stable fallback
  (superseded by the fixer addendum: raw URI, else one shared fallback key);
  name = display URI or `Feature`). `src/report/model.ts` builds synthetic
  `ReportFeature` rows after real features and uses the same name for
  `featureName`; `src/summary.ts` counts synthetic keys in `counts.features`,
  populates `scenarios[].feature` and uses the same fallback in
  `scenarioIdentities` so baseline identity matches the new rows.
- **Intentional existing pin updates:** `test/model.test.ts` (`keeps an empty
  URI fallback empty` → stable `Feature` with synthetic feature/summary
  assertions, and the `/home/<user>` row now expects `Feature`),
  `test/cli-edge.test.ts` (featureless privacy rows expect the de-homed display
  URI in `feature` plus `counts.features === 1`), and
  `test/fixtures/build/parity.json` + `test/build-parity.test.ts` for the
  internal `dist/report/index-run.d.ts` declaration hash and manifest
  `64abcb4e…` (public `dist/index.d.ts` and compat declarations unchanged).
- **Added coverage:** `test/e2e/featureless.spec.ts` checks the synthetic
  feature rows, incident, triage links, tag filter, failed row visibility and
  Details matrix/tag overview in the browser across all three engines. Docs
  updated in `AGENT-INTERFACE.md`, `LIMITATIONS.md`, `ARCHITECTURE.md`,
  `CI.md`, `CUCUMBER-COMPATIBILITY.md`, `PLAYWRIGHT-JSON.md`, `GLOSSARY.md` and
  `BACKLOG.md` (B-069 resolved); tasks 8.1/8.2 checkboxes stay for the fixer
  pass, and host rows 1–5 remain for the separate host worker.
- **Gate:** `npm run check` green (153 files / 2,949 passed / 58 skipped,
  95.68 % statements), `npm run test:e2e` green (563 passed / 10 skipped on
  Chromium, Firefox and WebKit), `npm run package:check` (100 entries),
  `openspec validate ci-gate-agent-model --strict` and `npm run hygiene` green;
  default report hash `d941cd76…` unchanged; bundles `dist/cli.js` 457,599 B
  (ceiling 465,359, headroom 7,760) and `dist/index.js` 387,662 B (ceiling
  407,672, headroom 20,010), compat ESM 18,367 B / CJS 300 B unchanged.

## Fixer addendum (S8 review findings)

All S8 review findings (SEC, STR, UXR, CMP, CR, DAR, SCR pending host rows)
were resolved without weakening Red tests or default bytes:

- **Shared feature seam:** `featurelessSource` now uses the raw pickle URI or
  one shared fallback key (the unreachable display-URI key rung and wording are
  gone). `featureForPickle` picks scenario AST first and the first feature
  document per raw URI for model, summary and baseline identity; `featureNameFor`
  resolves the feature name once for model/summary/identity (superseded by the
  second fixer addendum: a real feature with a missing, empty or whitespace-only
  name maps to `displayUri(uri)` or `Feature` when the display URI is empty, so
  the HTML heading, detail meta, summary and baseline identity agree).
  Regression tests cover a missing-name real feature baseline roundtrip and
  duplicate-URI feature docs with an unmatched pickle (HTML and summary agree
  and stay stable).
- **Featureless UI polish:** a source label equal to the feature name is
  suppressed in `.featureUri`/`.matrixUri` and the triage `title` tooltip (see
  the second fixer addendum for the triage tooltip); empty scenario names render the
  localized `report.unnamedScenario` fallback (`(unnamed)`/`(unbenannt)`) in
  rows, incident, triage, copy metadata and search while summary `name` stays
  raw. Duplicate visible headings from distinct raw sources that collapse to the
  same display fallback are documented as an accepted `LIMITATIONS.md` limit
  with a user-report trigger. The uncapped synthetic display name is recorded
  as a `BACKLOG.md` decision with trigger (B-067 stays in S9).
- **Docs and pins:** `CUCUMBER-COMPATIBILITY.md` gains its own
  `## Messages without a Gherkin document` section before `## Scenario outlines`
  with the official-formatter difference, date and verified reference updated;
  `AGENT-INTERFACE.md`, `ARCHITECTURE.md`, `CI.md`, `I18N.md`,
  `PLAYWRIGHT-JSON.md`, `GLOSSARY.md`, `LIMITATIONS.md`, `BACKLOG.md`,
  `design.md` and `proposal.md` align wording, floors (`Tolkira 0.9.0 or
  newer`), model-order vs HTML exception-first order, key chain, the new
  catalog key and the untranslated `Feature` fallback. `featureless-messages-docs-s8.test.ts`
  now pins each doc separately plus whole-doc stale-phrase guards.
- **Tests/e2e:** helper options were trimmed to what tests use, `featureNames`,
  `tableRow`, `cells`, `tagTable` moved to shared render helpers (also reused
  by `render-tags.test.ts`), the model extracts one feature-row builder, and
  `test/e2e/featureless.spec.ts` adds anchors/counts, mixed real+featureless
  order, matrix/tag numeric counts, empty-URI `Feature`, a `--static` pass and
  a German `320 px`/`200 %` long-heading overflow pass.
- **Gate:** `npm run check` green (153 files / 2,960 passed / 58 skipped,
  95.68 % statements), `npm run test:e2e` green (569 passed / 10 skipped on
  Chromium, Firefox and WebKit), `npm run package:check` (100 entries),
  `openspec validate ci-gate-agent-model --strict` and `npm run hygiene` green;
  report hash `d941cd76…` unchanged. Intentional pin moves: internal
  `dist/report/index-run.d.ts` `e078bc00…`, `dist/render/format.d.ts`
  `2c76d2c6…`, `dist/i18n/catalogs.d.ts` `034026e7…` and declaration manifest
  `5248234d…`; public declarations/compat unchanged. Bundles `dist/cli.js`
  458,112 B (ceiling 465,359, headroom 7,247) and `dist/index.js` 388,177 B
  (ceiling 407,672, headroom 19,495). Tasks 8.1 ticked; task 8.2 left open
  only for host rows 1–5 pending the separate host worker.

## Second fixer addendum (S8 second review round)

The seven re-reviews on `cd86c97` found one gate-breaking docs pin and several
doc/tooltip consistency items. Fixed on `2173cd4` without weakening Red tests
or ordinary-input byte identity:

- **Gate pin:** `test/featureless-messages-docs-s8.test.ts` now pins
  `Tasks 8.1 and 8.2 ticked` instead of the stale `8.1 ticked` phrase; full
  `npm run check` is green on final HEAD.
- **Single fallback policy:** `featureNameFor` keeps any non-blank real
  feature name and uses `displayUri(uri)` or `Feature` when the display URI is
  empty for missing, empty or whitespace-only real feature names, exactly like
  synthetic rows. The model feature heading now calls the same helper, so HTML
  heading, detail meta, model `featureName`, summary `feature` and baseline
  identity agree. Tests cover missing, empty, whitespace-only, empty-URI and
  named real features plus baseline roundtrips; the existing generic-CI
  expectation for an empty-name real feature now includes the display URI.
- **Triage tooltip:** `renderTriageRow` computes the source label once and
  omits `title` when it equals the feature name; tests pin omitted and retained
  tooltips.
- **Docs and pins:** `LIMITATIONS.md` qualifies duplicate URI (first document)
  and duplicate scenario id (last definition); `CI.md` and
  `CUCUMBER-COMPATIBILITY.md` say `Feature` applies when the display URI is
  empty; `BACKLOG.md`, `AGENT-INTERFACE.md`, `ARCHITECTURE.md`, `GLOSSARY.md`,
  `design.md` and `proposal.md` describe the shared fallback, last definition
  and triage tooltip. `featureless-messages-docs-s8.test.ts` now guards
  `DROP-IN-VALIDATION.md` and the change contract docs, pins the S8 host block
  and task/B-069 closure consistency, and checks the superseded notes below.
- **Host proof:** a fresh packed tarball from `2173cd4` re-ran all five host
  rows (`ROW 1 OK`..`ROW 5 OK`); all 69 host output files are byte-identical to
  the `1eeaa5f` outputs, default report hash `d941cd76…` unchanged. Recorded in
  the `docs/DROP-IN-VALIDATION.md` addendum.
- **Gate:** `npm run check` green (153 files / 2,963 passed / 58 skipped,
  95.68 % statements), `npm run test:e2e` green (569 passed / 10 skipped on
  Chromium, Firefox and WebKit), `npm run package:check` (100 entries),
  `openspec validate ci-gate-agent-model --strict` and `npm run hygiene` green.
  Intentional pins: internal `dist/report/index-run.d.ts` `e1e12032…` and
  declaration manifest `e63e5a2b…`; public declarations/compat unchanged.
  Bundles `dist/cli.js` 458,389 B (ceiling 465,359, headroom 6,970) and
  `dist/index.js` 388,454 B (ceiling 407,672, headroom 19,218). Tasks 8.1 and
  8.2 ticked on `cd86c97`/`2173cd4`.

## Third fixer addendum (S8 third review round)

The third re-review on `c3220a6` left DAR and CR findings; all were resolved on
`7f65b6b` without weakening Red tests or ordinary-input byte identity:

- **Feature-document fallback:** `featureDocumentUris` and
  `featureNameForPickle` resolve every real-feature row (model heading, detail
  meta, summary and baseline identity) from the feature document URI, so a
  nameless real feature with mixed-URI pickles or a duplicate scenario AST id
  agrees even when pickles carry other URIs; a dedicated test asserts all four
  surfaces and a baseline comparison with no drift.
- **Whitespace-only copy fallback:** a whitespace-only scenario name emits the
  rendered localized fallback in `data-scenario-name` (empty names keep `""`),
  so inline failure copy uses `(unnamed)`/`(unbenannt)` rather than raw
  whitespace without changing the client bundle bytes; unit and three-engine
  e2e copy tests cover it.
- **Specs, docs and guard:** both S8 delta specs now state the named real-feature
  byte qualification, document-URI fallback, duplicate-URI first-document /
  duplicate-scenario-id last-definition precedence and blank-named real-feature
  baseline migration; the `report-rendering` delta spec states the empty and
  whitespace-only scenario-name fallback and inline failure-copy behavior. The
  docs guard reads both specs and forbids the false "Non-featureless inputs keep
  existing feature names" / "feature names and bytes are unchanged from 0.8.0"
  claims.
  `GLOSSARY.md` and `proposal.md` include nameless-real-feature fallback,
  last-definition and triage-tooltip clauses; `tasks.md` says
  "HTML feature/matrix source-label" and documents the final SHA; migration
  notes in all listed docs now cover blank/whitespace-only real-feature
  baselines.
- **Retention and tests:** the hostile fixture now uses a 2,050-character
  synthetic feature name segment and asserts >2,000-character retention; an
  old-baseline roundtrip test covers `feature: ""`/whitespace real-feature
  baselines as different identities.
- **Pins and gate:** `npm run check` green (153 files / 2,967 passed / 58
  skipped, 95.68 % statements), `npm run test:e2e` green (572 passed / 10
  skipped on Chromium, Firefox and WebKit), `npm run package:check` (100
  entries), `openspec validate ci-gate-agent-model --strict` and
  `npm run hygiene` green. Default report hash `d941cd76…` unchanged. New
  intentional pins: internal `dist/report/index-run.d.ts` `f3c1e8f2…` and
  declaration manifest `98da55b3…`; public declarations/compat unchanged.
  Bundles `dist/cli.js` 459,101 B (ceiling 465,359, headroom 6,258) and
  `dist/index.js` 389,166 B (ceiling 407,672, headroom 18,506).
- **Host parity:** a fresh packed `tolkira-0.8.0.tgz` from `7f65b6b` (799,418 B,
  100 entries, SHA-256 `C8AEB322...`) clean-installed in a temp tool ran all
  five pinned host rows (`ROW 1 OK`..`ROW 5 OK`); all 69 host output files are
  byte-identical to the `1eeaa5f` outputs (`docs/DROP-IN-VALIDATION.md`
  addendum).

## Fourth fixer addendum (S8 fourth review round)

The fourth re-review on `aa8989f` left only Low CMP/DAR/STR/UXR findings; all
were resolved on `560db59` with docs, spec and test changes only — no `src/`
change, no weakened Red test and no ordinary-input byte change:

- **Spec contract:** the `report-rendering` delta spec now qualifies the
  byte-identity guarantee as ordinary named real-feature inputs, separates
  feature-name equality from byte identity, and adds the `Named real feature
  byte exceptions` scenario (localized empty or whitespace-only scenario-name
  fallback and S9 display-URI edge changes). It also adds the `Localize empty scenario names in the HTML
  report` requirement and scenario covering the localized
  `(unnamed)`/`(unbenannt)` fallback in the scenario row, incident, triage,
  inline failure copy and search while summary/CLI `name` stays raw.
- **Docs and guard:** `ARCHITECTURE.md`, `BACKLOG.md`, `design.md` and
  `tasks.md` name the shared `featureDocumentUris` and `featureNameForPickle`
  helpers (no bare `featureNameFor`); `featureless-messages-docs-s8.test.ts`
  pins the new spec clauses and exact helper names.
- **E2E:** `test/e2e/featureless.spec.ts` puts a named failed scenario in the
  incident and clicks the non-incident `details.scenario[data-status="failed"]`
  inline copy button for a whitespace-only scenario in English and German,
  asserting the localized copied fallback on all three engines.
- **Gate on `560db59`:** `npm run check` green (153 files / 2,967 passed / 58
  skipped, 95.68 % statements; typecheck/lint/knip/format/build),
  `npm run test:e2e` green (572 passed / 10 skipped on Chromium, Firefox and
  WebKit), `npm run package:check` (100 entries),
  `openspec validate ci-gate-agent-model --strict` and `npm run hygiene` green.
  Default report hash
  `d941cd76accfc56927ecc68d4c548d2c4fdebcc9b5f80b72070246a7868b3701` unchanged;
  bundles `dist/cli.js` 459,101 B (ceiling 465,359, headroom 6,258),
  `dist/index.js` 389,166 B (ceiling 407,672, headroom 18,506), compat ESM
  18,367 B / CJS 300 B and all build pins unchanged.
- **Host evidence:** round 4 changed no production code, so the packed
  `tolkira-0.8.0.tgz` and all five host-row results from `7f65b6b` remain valid
  and were not re-run.

## Fifth fixer addendum (S8 fifth review round)

The fifth re-review on `0f8f040` left only Low CMP/DAR wording findings; both
were resolved on `6516e03` with docs, spec and test changes only — no `src/`
change, no weakened Red test and no ordinary-input byte change; production code
is unchanged since `7f65b6b`:

- **Spec and guard:** the `report-rendering` delta spec's `Named real feature
  byte exceptions` scenario now covers an empty or whitespace-only scenario
  name and states that bytes may differ from 0.8.0 only by the documented
  localized fallback (scenario row, incident panel, triage links, search and
  inline copy metadata); the docs guard pins the new wording.
- **Drop-in note:** the fourth-round `docs/DROP-IN-VALIDATION.md` note now
  records that `560db59` changed docs, the `report-rendering` delta spec, the
  docs-guard test and tests/e2e, and that evidence-only `0f8f040` changed docs
  plus 11 guard assertions (23 added test lines) with the docs test re-run
  afterward; the fifth-round
  note records this docs/spec/test-only round.
- **Gate on `6516e03`:** `npm run check` green (153 files / 2,967 passed / 58
  skipped, 95.68 % statements; typecheck/lint/knip/format/build),
  `openspec validate ci-gate-agent-model --strict` and `npm run hygiene` green;
  docs-guard test re-run after the evidence update. Default report hash
  `d941cd76accfc56927ecc68d4c548d2c4fdebcc9b5f80b72070246a7868b3701` unchanged;
  bundles `dist/cli.js` 459,101 B (ceiling 465,359, headroom 6,258),
  `dist/index.js` 389,166 B (ceiling 407,672, headroom 18,506), compat ESM
  18,367 B / CJS 300 B and all build pins unchanged.
- **Host evidence:** round 5 changed no production code (unchanged since
  `7f65b6b`), so the packed `tolkira-0.8.0.tgz` and all five host-row results
  from `7f65b6b` remain valid and were not re-run.

## Sixth fixer addendum (S8 sixth review round)

The final confirmations on `d2ae4f2` left only one Low wording finding; it was
resolved on `1c2fefb` with a docs-only change — no `src/` change, no weakened
Red test and no ordinary-input byte change; production code is unchanged since
`7f65b6b`:

- **Wording fix:** the fourth-round DROP-IN note and the fifth fixer addendum
  now record that evidence-only `0f8f040` added 11 guard assertions (23 added
  test lines) to `test/featureless-messages-docs-s8.test.ts` (193 -> 204
  `expect(...)` calls across 23 inserted lines), not 23 guard assertions.
- **Gate on `1c2fefb`:** `npm run check` green (153 files / 2,967 passed / 58
  skipped, 95.68 % statements; typecheck/lint/knip/format/build),
  `openspec validate ci-gate-agent-model --strict` and `npm run hygiene` green;
  the docs-guard test (`test/featureless-messages-docs-s8.test.ts`) passed.
  Default report hash
  `d941cd76accfc56927ecc68d4c548d2c4fdebcc9b5f80b72070246a7868b3701` unchanged;
  bundles `dist/cli.js` 459,101 B (ceiling 465,359, headroom 6,258),
  `dist/index.js` 389,166 B (ceiling 407,672, headroom 18,506), compat ESM
  18,367 B / CJS 300 B and all build pins unchanged.
- **Host evidence:** round 6 changed no production code (unchanged since
  `7f65b6b`), so the packed `tolkira-0.8.0.tgz` and all five host-row results
  from `7f65b6b` remain valid and were not re-run.
