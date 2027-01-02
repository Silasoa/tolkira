# Design — feature-layout-planner

## Context

Measured on `main` at `37209ce` (0.11.0 release, 2027-01-02), using the size
ratchet's line-count convention (newline-terminated lines):

- `src/render/scenarios.ts` is 713 lines, above the 600-line source soft
  budget (hard 900). It exports `renderFeature` and
  `renderScenarioDetail` plus the two diagnostic leads. Internal layout code:

  | Lines | Content |
  | --- | --- |
  | 452-460 | `RenderItem` interface |
  | 462-468 | `RuleBlock` interface |
  | 470-503 | `renderFeatureItem` markup consumer |
  | 505-529 | `renderRuleBlock` markup consumer |
  | 531-561 | `featureShape` markup helper |
  | 563-569 | `featureSummary` markup helper |
  | 571-713 | `renderFeature`: layout block 590-687, then markup 688-713 |

- The layout block computes `idIndex` from the passed ordered `scenarios`
  array (590-592), `inputIndex` from `feature.scenarios` (593-595), outline
  groups keyed by `scenario.outline.id` with first-occurrence order and rule
  id (596-625), row sort by `examplesIndex` then `exampleIndex` (626-635),
  outline items with `worstExecutedStatus(group.rows)` (636-644), top-level
  sort by `compareStatus` then order (645-648), rule blocks keyed by
  `rule.id` with minimum order and flattened worst status (650-683), and the
  final top-level sort (684-687). `compareStatus` lives in
  `src/render/format.ts:81-84`; `worstExecutedStatus` in
  `src/report/status.ts`.
- `test/render/render-modules.test.ts` pins the exact render module set and
  layer ordering (`html 0`, `chunks 1`, `report/details/trends 2`,
  `incident/triage/matrix/tags/ci 3`, `scenarios 4`, `steps 5`,
  `attachments/baseline 6`, `format 7`, `types 8`) and the foundation set;
  `test/tooling/module-layout.test.ts` pins the exact 28-file `src/render/`
  file set (lines 37-66, assertion 128-134).
- `src/render/html.ts` is a 21-line shell; `chunks.ts` is 216 lines;
  `report.ts` is 216 lines. None is touched.
- Byte pins: report characterization 9 fixture hashes + 10 option rows +
  Trends + summary pin (`test/render/render-characterization.test.ts`), two
  goldens (`minimal.html` 75,075 B, `attachments-presentation.html`
  79,385 B), report parity SHA
  `eba3e40494b60c50c1ff557daa2191e91156ba9d7ebe24810582d946563b79a3`,
  `CLIENT_SCRIPT` 17,487 B / SHA `fb906f80…`, `REPORT_CSS_SHA256`
  `6b31180c…`.
- Package parity fixture pins 90 dist entries, 106 tarball entries, 83
  declarations, 87 non-map dist entries, declaration hashes and manifest
  hash. `tsconfig.build.json` emits one declaration per `src/**/*.ts` file.
  Current bundle sizes/ceilings: `dist/cli.js` 517,307 / 527,653 B,
  `dist/index.js` 441,239 / 450,063 B,
  `dist/compat/cucumber-html-reporter.js` 18,761 / 19,136 B,
  `dist/compat/cucumber-html-reporter.cjs` 300 / 306 B.

Review target: `docs/BACKLOG.md` B-057;
`docs/research/architecture-2026-11.md` §2.10/§3.7;
`docs/research/repo-layout-audit-2026-11.md` §3.1.

## Goals / Non-Goals

**Goals**

- One pure layout planner for one feature, testable without HTML.
- `src/render/scenarios.ts` keeps the same exported interface and markup and
  drops below the 600-line soft budget (expected ~595 lines after moving the
  interfaces, layout block, comment and now-unused imports).
- The renderer layer map, exact module set and package declaration pins are
  updated deliberately and remain honest.
- Every observable output byte and every existing render/model/e2e assertion
  stays identical.

**Non-Goals**

- No markup, class, attribute, ARIA, CSS, client-script, catalog or option
  change.
- No render-context or static-parameter refactor; no changes to
  `steps.ts`, `attachments.ts`, `format.ts`, `report.ts`, `details.ts`,
  `trends.ts`, `incident.ts`, `triage.ts` or the client.
- No change to report model shapes, summary, baseline, history, email, PDF,
  CLI or compatibility shim.
- No dead-field cleanup in `report/model.ts` or `report/types.ts`.
- No other B-057 candidate and no release work.

## Target shape

### `src/render/feature-layout.ts` (new internal module, ~130 lines, layer 5)

Imports: `ReportFeature`, `ReportOutline`, `ReportRule`, `ReportScenario`
types from `../report/types.js`; `type ReportStatus`,
`worstExecutedStatus` from `../report/status.js`; `compareStatus` from
`./format.js`. No escape, HTML, translator, DOM, client or summary import.

```ts
export interface LayoutItem {
  kind: 'scenario' | 'outline';
  status: ReportStatus;
  order: number;
  ruleId?: string;
  scenario?: ReportScenario;
  outline?: ReportOutline;
  rows?: ReportScenario[];
}

export interface LayoutRuleBlock {
  kind: 'rule';
  status: ReportStatus;
  order: number;
  rule: ReportRule;
  items: LayoutItem[];
}

export interface FeatureLayout {
  idIndex: Map<string, number>;
  topItems: Array<LayoutItem | LayoutRuleBlock>;
}

/**
 * Pure feature-row plan: stable row ids, outline groups ordered by examples,
 * rule blocks and status-first top-level order. Does not mutate its inputs.
 */
export function planFeature(
  feature: ReportFeature,
  scenarios: ReportScenario[],
): FeatureLayout;
```

The layout algorithm is moved verbatim from `scenarios.ts:590-687`:
copy the `RenderItem`/`RuleBlock` interfaces as `LayoutItem`/
`LayoutRuleBlock` (same fields and optional spreads), keep the same Map
insertion order, same `worstExecutedStatus` calls, same `compareStatus`
sort, same `Math.min` rule-block order, and return `{ idIndex, topItems }`.
`idIndex` is built from the passed `scenarios` array exactly as today, so
triage anchors and row ids do not change. The function has no module state
and allocates only local collections.

### `src/render/scenarios.ts`

- Delete the `RenderItem` and `RuleBlock` interfaces and the layout block in
  `renderFeature` (lines 590-687).
- Import `planFeature` and the `FeatureLayout`, `LayoutItem`,
  `LayoutRuleBlock` types from `./feature-layout.js`.
- `renderFeature` computes the document-level `open` value and markup
  (`description`, `backgroundSearch`, `featureSummary`, `backgroundMarkup`,
  the `<details>` template) exactly as today; it calls
  `const layout = planFeature(feature, scenarios);` once and renders
  `layout.topItems` with `layout.idIndex` and the existing
  `renderFeatureItem` / `renderRuleBlock` helpers (now typed with the
  imported layout types).
- Change the `displayUri` import from `../summary.js` to
  `../display-path.js` (same leaf function; removes a renderer import of the
  summary module). No other line in the file's markup changes.
- Exports stay `renderFeature`, `renderScenarioDetail`, `UNDEFINED_LEAD` and
  `AMBIGUOUS_LEAD` with unchanged signatures.

### Layer map and module pins

`test/render/render-modules.test.ts` changes to:

```
html 0, chunks 1, report/details/trends 2, incident/triage/matrix/tags/ci 3,
scenarios 4, feature-layout 5, steps 6, attachments/baseline 7, format 8,
types 9
```

Check every existing edge against the new numbers: scenarios 4 imports
feature-layout 5, steps 6, attachments 7, format 8 and types 9; feature-layout
5 imports format 8; steps 6 imports attachments 7 and format 8; attachments
7 and baseline 7 import format 8; format 8 imports types 9; all higher views
keep `from < to`. `feature-layout` imports no layered peer. Add the
`feature-layout` entry to the module set via the layer map; add a pin that
`src/render/scenarios.ts` stays at or below 600 ratchet lines
(`source('scenarios').split('\n').length <= 601` given the trailing newline,
matching the existing report.ts trigger pin convention).

`test/tooling/module-layout.test.ts` adds `feature-layout.ts` to
`RENDER_MODULES` in sorted position. `test/tooling/build-parity.test.ts` and
`test/fixtures/build/parity.json` get the new declaration and re-pinned
manifest/counts.

## Data flow (input to single HTML file — unchanged)

```
Messages -> sanitise/index/summary -> renderRunChunks
  -> renderReportChunks -> orderFeatures(model.features)
     -> renderFeature(feature, index, t, staticMode, incidentId)
        -> planFeature(feature, scenarios) -> { idIndex, topItems }
        -> markup iterates topItems in the same order with the same ids
  -> one self-contained HTML file
```

The planner only transforms the ordered feature/scenario lists into the
existing layout record; no byte, order, id or status crosses a new boundary
except the same values now returned as a plain object.

## File-level scope

| File | Change |
| --- | --- |
| `src/render/feature-layout.ts` | New pure module: `LayoutItem`, `LayoutRuleBlock`, `FeatureLayout`, `planFeature`; ~130 lines |
| `src/render/scenarios.ts` | Import planner/types; remove interfaces and layout block; render from `layout.topItems`/`layout.idIndex`; direct `display-path` import; expected ~595 lines |
| `test/render/feature-layout.test.ts` | New pure layout tests |
| `test/render/render-modules.test.ts` | Layer map gains `feature-layout: 5`, lower layers renumbered, exact module set follows, add `scenarios.ts` ≤ 600-line pin |
| `test/tooling/module-layout.test.ts` | `RENDER_MODULES` adds `feature-layout.ts` |
| `test/fixtures/build/parity.json` | Re-recorded for one new declaration and the new manifest hash (approved build-contract change) |
| `test/tooling/build-parity.test.ts` | Counts 90/106/83/87 → 91/107/84/88; declaration manifest hash constant; fixture shape expectations |
| `docs/ARCHITECTURE.md` | Renderer module map gains `feature-layout.ts`; layer sentence/order updated; scenarios description points to planner |
| `DESIGN.md` | Renderer module bullet/order adds `feature-layout.ts` |

Forbidden in this change: `src/render/html.ts`, `chunks.ts`, `report.ts`,
`details.ts`, `trends.ts`, `incident.ts`, `triage.ts`, `matrix.ts`, `tags.ts`,
`steps.ts`, `attachments.ts`, `baseline.ts`, `format.ts`, `types.ts`,
`report-client.ts`, `client-i18n.ts`, `client-bundle.ts`, `styles.ts`,
`report.css`, `dom-contract.ts`, `search.ts`; `src/report/**`; `src/summary.ts`;
`src/index.ts`; `src/cli/**`; `package.json`; `README.md`; `docs/CHANGELOG.md`;
`test/fixtures/render-golden/**`; any characterization hash or golden; any e2e
spec.

## Acceptance criteria

- **AC1 — Pure planner module.** `src/render/feature-layout.ts` exists,
  exports exactly `planFeature` and the three layout types (all consumed by
  `scenarios.ts`), imports only report types/status and `./format.js`, and
  contains no HTML, escape, translator, DOM, summary or client import.
  `planFeature` mutates neither input array nor any scenario/outline/rule
  object. Proof: structural/behaviour tests in
  `test/render/feature-layout.test.ts` plus diff review; the test cannot
  collect before the module exists (Red).
- **AC2 — Layout behavior matches today.** Pure tests pin:
  1. `idIndex` maps `scenarios` array order to indexes and is unaffected by
     `feature.scenarios` order or status sorting;
  2. standalone scenario items use `feature.scenarios` order for `order`,
     keep `ruleId` only when `scenario.rule` exists, and sort by
     `compareStatus` then `order`;
  3. outline rows group by `outline.id` (not `examplesId`), use the first
     row's `order`/`ruleId`, sort rows by `examplesIndex` then `exampleIndex`,
     and take `worstExecutedStatus(group.rows)`;
  4. rule blocks group items with the same rule id when the rule object
     exists, preserve item order, take `Math.min` of item orders, and take
     `worstExecutedStatus` over all flat scenarios/rows;
  5. top-level items are the final status-then-order sort over feature items
     and rule blocks;
  6. empty `feature.scenarios`/`scenarios` returns empty `topItems` and an
     empty `idIndex`; ties keep stable order; rule blocks can contain an
     outline item; no mutation of inputs.
- **AC3 — Scenarios keeps its interface and drops below soft.** `scenarios.ts`
  declares no `RenderItem`/`RuleBlock`, no `idIndex`/`inputIndex`/`groups`/
  `ruleBlocks` layout construction and no `topItems.sort`; `renderFeature`,
  `renderScenarioDetail`, `UNDEFINED_LEAD` and `AMBIGUOUS_LEAD` keep their
  exports and signatures; the file is ≤ 600 size-ratchet lines (expected
  ~595). Its only import cleanup is `displayUri` from `../display-path.js`.
- **AC4 — Every output byte unchanged.** Existing report characterization
  (9 fixtures + 10 option rows + Trends), both golden snapshots, report parity
  SHA `eba3e404…`, incident/density/attachment/HTML suites, model tests,
  summary/CI/email/history/manifest/index/capabilities/help/version pins,
  `CLIENT_SCRIPT` (17,487 B, `fb906f80…`), `BASELINE_SCRIPT` (3,353 B),
  `REPORT_CSS_SHA256` and catalogs are unchanged. No fixture or golden is
  regenerated; no existing render/model/e2e assertion is edited except the
  structural pins named in AC5. Proof: the full unit suite plus byte pins and
  the browser gate.
- **AC5 — Structural pins updated honestly.** `test/render/render-modules.test.ts`
  has the exact new layer map and module set, all existing edges still satisfy
  `from < to`, foundation purity is intact, and the scenarios ≤ 600-line pin
  passes; `test/tooling/module-layout.test.ts` has the exact new
  `RENDER_MODULES` list (28 → 29 files). No other structural test is loosened.
- **AC6 — Package and bundle contract.** `npm run package:check` is green.
  Dist entries 90 → 91, tarball 106 → 107, declarations 83 → 84, non-map dist
  87 → 88; the only new declaration is `dist/render/feature-layout.d.ts`;
  `dist/render/scenarios.d.ts`, `dist/index.d.ts` and public declaration
  hashes stay byte-identical; the declaration manifest hash is re-pinned once
  through the approved build-parity update path and
  `test/tooling/build-parity.test.ts` counts/hash updated. Measure
  `dist/index.js`, `dist/cli.js`, both compat bundles; each stays within its
  ceiling; ±500 B per bundle is diagnosed and recorded; above 2 % stops.
- **AC7 — Gate green.** `npm run hygiene` and `npm run check` are green
  (typecheck, lint, knip, format, build, coverage thresholds, no new
  suppression directive); `npm run test:e2e` passes on Chromium, Firefox and
  WebKit because this is a report-level change. No new dependency, config
  entry, allowlist entry or suppress comment.
- **AC8 — Docs current and boundaries held.** `docs/ARCHITECTURE.md` and
  `DESIGN.md` describe the new module and layer order; no README, changelog,
  package, spec, backlog, `docs/I18N.md` or other B-057 candidate is touched.
  B-073/B-091/B-092/B-020/B-023/B-024/B-100 remain untouched.

## Proof and verification plan

1. **Red:** write `test/render/feature-layout.test.ts` and update the two
   structural pins first. On the pre-change tree the new test cannot collect
   (missing module) and the module-set assertion fails (`feature-layout`
   absent); record both. Validate the expected layout rows against the current
   `renderFeature` behavior through the existing characterization/golden
   suites before moving code.
2. **Green/refactor:** create the module with the layout block moved verbatim,
   rewire `scenarios.ts`, and run the new pure tests plus the full render
   suites. `git diff -M` confirms moved logic has no intra-block edits.
3. **Byte proof:** run `npm run check` and confirm the full unit suite,
   characterization hashes, goldens, report parity SHA and generated assets
   are unchanged (`npm run assets` output files byte-identical).
4. **Package/bundle proof:** `npm run package:check`; re-pin the build-parity
   fixture and constants; record all bundle deltas, declaration manifest hash
   and tarball count in the change gate evidence.
5. **Browser gate:** `npm run test:e2e` on all three engines (no DROP-IN host
   row required: no adapter, report-shell markup/CSS, print, PDF, email,
   compatibility-shim or output-byte change; record the classification and
   let the coordinator accept or run relevant rows if disputed).
6. **Reviews:** SCR, CR, DAR, STR; add PCA if a bundle delta leaves ±500 B or
   the change counter reaches three. UXR, SEC, CMP, ILA are not triggered (no
   markup/CSS/client change, no untrusted-input boundary, no user-facing
   feature, no catalog text). Every reviewer check includes the layer/module
   pins and placement of the new module.

## Hard parts and risks

- **Byte-pinned renderer.** Eleven characterization hashes, two goldens,
  report parity SHA and the e2e suite pin the feature order, ids, classes and
  whitespace. Mitigation: no markup line changes; move the exact layout body
  and let the existing suites prove it; new pure tests pin the layout itself.
- **`idIndex` is load-bearing.** Triage links (`renderTriage(ordered, ...,
  incidentId)`) and scenario anchors share `idIndex` built from the
  `scenarios` array, not from `feature.scenarios`. Keeping it returned from
  `planFeature(feature, scenarios)` preserves every anchor; a test pins that
  reordering by status never changes ids.
- **Layer map and module-set pins.** `test/render/render-modules.test.ts`
  rejects any module-set change and any same-or-higher import; the new module
  requires a deliberate renumber. Check every existing edge before editing;
  the layer test will fail on any mistake. `module-layout.test.ts` must list
  the new file exactly or fail.
- **New declaration and parity fixture.** `tsconfig.build.json` emits
  `dist/render/feature-layout.d.ts`; the build-parity fixture pins the exact
  file set and every declaration hash. Treat this as an approved
  build-contract change: update through the parity script and update the hard
  counts/hash in the build-parity test in the same commit; never drop files or
  loosen assertions.
- **esbuild rename cascade.** Moving the layout logic can change minified
  locals in both server bundles despite identical output. Measure all bundles;
  ±500 B is a diagnostic trigger and above 2 % is a hard stop.
- **Coverage.** Pure layout branches (outline/no outline, rule/no rule,
  ties, empty) need coverage in the new test; keep existing thresholds.
- **Potential scope creep.** Do not pull dead report model fields
  (`ReportFeature.id`/`attachments`, `ReportModel.finishedAt`), render-context
  flags or `incident`/`format` display-path imports into this change; they
  touch other files and are recorded in the audit note with triggers.

## Rollback

The change is one pure module extraction, one consumer rewire, test/pin
updates and docs. Revert its commits; there is no schema, data, public API,
option, catalog or dependency migration. The golden/fixture/parity baselines
return to their pre-change values with the revert.

## ADRs and references

- ADR 0002 (one package, ESM, Node 22+) — unchanged.
- ADR 0005 (server-rendered shell) — layout planning stays inside the
  server-rendered report renderer; no client or renderer architecture change.
- `docs/agents/internal-seam-template.md` — skip specs, acceptance criteria in
  this design, per-bundle expectation and ±500 B / 2 % stop rule.
- Archived precedents: `2026-11-28-report-view-split` (render module split and
  layer-map update), `2026-11-29-path-identity` (structural pin and bundle
  diagnostic rule), `2026-11-26-report-pipeline-seam`.

## Estimate

TDD-Red ≈ 2 h (pure layout tests + structural pins, record Red); implementer
≈ 2 h (module + rewire + green); proofs/browser/docs ≈ 2 h (byte, package,
bundle, e2e, docs); review-fixer ≈ 1-2 h. About 7-8 h, one implementer day,
two workers, no dependency, no new fixture.

## Stop conditions

- Any report, summary, CI, email, history, manifest, capabilities, help,
  version or client/CSS/catalog byte differs → stop; never re-pin here.
- A golden, characterization hash or existing render/model/e2e expectation
  needs editing → stop.
- `src/render/scenarios.ts` remains above 600 ratchet lines, or the planner
  imports a forbidden module or starts to include markup/i18n → stop.
- A layout rule cannot be moved without changing logic beyond the type/
  interface rename and `idIndex`/`topItems` return → re-open the design.
- The render layer map or exact module set cannot be updated without
  weakening an existing edge/assertion → stop.
- `dist/index.d.ts` or public declaration hash changes, a dependency or
  package export moves, or a bundle delta exceeds 2 % (or leaves ±500 B
  without diagnosis) → stop/diagnose.
- A new allowlist/root entry, suppression directive or dependency is needed
  → stop; new files live in the existing render subfolder.
