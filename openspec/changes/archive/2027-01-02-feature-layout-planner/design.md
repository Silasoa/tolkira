# Design — feature-layout-planner

## Context

Measured on `main` at `37209ce` (0.11.0 release, 2027-01-02), using the size
ratchet's line-count convention (newline-terminated lines):

- `src/render/scenarios.ts` is 713 lines, above the 600-line source soft
  budget (hard 900). It exports `renderFeature` and
  `renderScenarioDetail` plus the two diagnostic leads. Internal layout code:

  | Lines | Content |
  | --- | --- |
  | 452-468 | `RenderItem` (452-460) and `RuleBlock` (462-468) interfaces |
  | 470-529 | `renderFeatureItem` (470-503) and `renderRuleBlock` (505-529) markup consumers |
  | 531-569 | `featureShape` (531-561) and `featureSummary` (563-569) markup helpers |
  | 571-713 | `renderFeature`: setup/comment 588-589, layout block 590-687, markup 688-713 |

- The layout block computes `idIndex` from the passed ordered `scenarios`
  array (590-592), `inputIndex` from `feature.scenarios` (593-595), outline
  groups keyed by `scenario.outline.id` with first-occurrence order and rule
  id (596-625), row sort by `examplesIndex` then `exampleIndex` (626-635),
  outline items with `worstExecutedStatus(group.rows)` (636-644), top-level
  sort by `compareStatus` then order (645-648), rule blocks keyed by
  `item.ruleId` with minimum order and flattened worst status (650-683), and
  the final top-level sort (684-687). `compareStatus` lives in
  `src/render/format.ts:81-84`; `worstExecutedStatus` in
  `src/report/status.ts` ignores unexecuted rows (returns `unknown` when none
  executed, otherwise the worst executed status, `passed` if all executed
  passed).
- Exact move arithmetic: 713 − 17 (interfaces 452-468) − 98 (layout
  590-687) − 2 (status type/import lines 10-11) − 1 (`compareStatus` import
  line 24) − 2 (severity comment 588-589 moved verbatim into the planner) =
  593; adding `import { planFeature } from './feature-layout.js';` (+1), the
  one-line type import `import type { LayoutItem, LayoutRuleBlock } from
  './feature-layout.js';` (+1, 71 columns) and
  `const layout = planFeature(feature, scenarios);` (+1) gives **596** lines
  (or 595 if deleting interfaces 452-468 collapses one adjacent blank line;
  ~595-598 with any wrapped formatting). `FeatureLayout` is consumed by
  `test/render/feature-layout.test.ts` (not imported by `scenarios.ts`) so
  knip sees every export used. The `displayUri` import line changes from
  `../summary.js` to `../display-path.js` at the same line count. Target:
  at or below 600 ratchet lines; if oxfmt wraps an import or the count
  exceeds 600, compact imports and stop if still >600.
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
  declarations (82 `.d.ts` + 1 `.d.cts`), 87 non-map dist entries, manifest
  hash `0d536bd2…`, declaration hashes and public hashes. Current bundle
  sizes/ceilings: `dist/cli.js` 517,307 / 527,653 B, `dist/index.js`
  441,239 / 450,063 B, `dist/compat/cucumber-html-reporter.js` 18,761 /
  19,136 B, `dist/compat/cucumber-html-reporter.cjs` 300 / 306 B.
  `test/report/display-uri-hardening-s9.test.ts` is exactly 2,069 lines
  (`maxLines: 2069`) and pins parity counts/manifest prefix/ceilings;
  `test/pdf/pdf-size-warning-api.test.ts` pins the full manifest hash.

Review target: `docs/BACKLOG.md` B-057;
`docs/research/architecture-2026-11.md` §2.10/§3.7;
`docs/research/repo-layout-audit-2026-11.md` §3.3 (the planner is listed
open there).

## Goals / Non-Goals

**Goals**

- One pure layout planner for one feature, testable without HTML.
- `src/render/scenarios.ts` keeps the same exported interface and markup and
  lands at or below 600 ratchet lines (expected ~595-598), with the two-line
  severity comment moved verbatim into the planner and compact one-line
  imports.
- The renderer layer map, exact module set and package declaration pins are
  updated deliberately and remain honest.
- Every observable output byte and every existing render/model/e2e assertion
  stays identical; only the approved parity-pin files and structural tests
  change.

**Non-Goals**

- No markup, class, attribute, ARIA, CSS, client-script, catalog or option
  change.
- No render-context or static-parameter refactor; no changes to
  `steps.ts`, `attachments.ts`, `format.ts`, `report.ts`, `details.ts`,
  `trends.ts`, `incident.ts`, `triage.ts` or the client.
- No change to report model shapes, summary, baseline, history, email, PDF,
  CLI or compatibility shim.
- No dead-field cleanup in `report/model.ts` or `report/types.ts`.
- No other B-057 candidate and no release work. `message-format-leaf` is the
  sibling first slice; this change rebases on it.

## Target shape

### `src/render/feature-layout.ts` (new internal module, 143 lines, layer 5)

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

The layout algorithm is moved verbatim from `scenarios.ts:590-687`. Keep the
two original comment lines verbatim above the layout computation inside
`planFeature`:

```ts
  // Triage and row anchors share this severity order; grouping only changes
  // the display order, never the ids.
```

Do not put old line numbers in the JSDoc. Copy the `RenderItem`/`RuleBlock`
interfaces as `LayoutItem`/`LayoutRuleBlock` (same fields and optional
spreads), keep the same Map insertion order, same `worstExecutedStatus`
calls, same `compareStatus` sort, same `Math.min` rule-block order, and
return `{ idIndex, topItems }`. `idIndex` is built from the passed `scenarios`
array exactly as today, so triage anchors and row ids do not change. The
function has no module state and allocates only local collections.

### `src/render/scenarios.ts`

- Delete the `RenderItem` and `RuleBlock` interfaces and the layout block in
  `renderFeature` (lines 588-687, including the comments).
- Import `planFeature` from `./feature-layout.js` and
  `LayoutItem`, `LayoutRuleBlock` on one 71-column `import type` line;
  consume `FeatureLayout` in the pure test so all exports stay kept by knip.
- `renderFeature` computes the document-level `open` value and markup
  (`description`, `backgroundSearch`, `featureSummary`, `backgroundMarkup`,
  the `<details>` template) exactly as today; it calls
  `const layout = planFeature(feature, scenarios);` once and renders
  `layout.topItems` with `layout.idIndex` and the existing
  `renderFeatureItem` / `renderRuleBlock` helpers (typed with the imported
  layout types). It still owns `scenarioText` (row search text), the feature
  `open` policy, `backgroundSearch`, feature summary/shape and the scenario
  detail renderer.
- Change the `displayUri` import from `../summary.js` to
  `../display-path.js` (same leaf function; previously imported through
  `summary.ts`). No other line in the file's markup changes.
- Exports stay `renderFeature`, `renderScenarioDetail`, `UNDEFINED_LEAD` and
  `AMBIGUOUS_LEAD` with unchanged signatures. Exact target ~595-598 lines (596
  before any collapsed blank line), at or below 600.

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
`RENDER_MODULES` in sorted position. The approved build-parity pins are
updated as specified below.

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
| `src/render/feature-layout.ts` | New pure module: `LayoutItem`, `LayoutRuleBlock`, `FeatureLayout`, `planFeature`; 143 lines; includes the two original comment lines from scenarios.ts:588-589 verbatim above the layout block |
| `src/render/scenarios.ts` | Import `planFeature` + one-line type import; remove interfaces/comment/layout block (452-468, 588-687); render from `layout.topItems`/`layout.idIndex`; direct `display-path` import; expected ~595-598 lines, at or below 600 |
| `test/render/feature-layout.test.ts` | New pure layout tests incl. edge rows, AC1/AC3 source-pin assertions (planner import whitelist; scenarios.ts uses `planFeature`, imports `displayUri` from `../display-path.js` not `../summary.js`, no `RenderItem`/`RuleBlock`, no `inputIndex`/`groups`/`ruleBlocks` construction, no `topItems.sort`, no moved comment; does not ban legitimate `layout.idIndex`/helper params), minimal fixture/order table; consumes `FeatureLayout` type |
| `test/render/render-modules.test.ts` | Layer map gains `feature-layout: 5`, lower layers renumbered (steps 6, attachments/baseline 7, format 8, types 9), exact module set follows, add `scenarios.ts` ≤ 600-line pin; preserve the sibling `message-format-leaf` i18n import-list assertion unchanged |
| `test/tooling/module-layout.test.ts` | `RENDER_MODULES` adds `feature-layout.ts` (28 → 29 files) |
| `test/fixtures/build/parity.json` | Approved re-record: one new declaration and new manifest hash; baseline label preserves `0.9.0`/`2b57000` lineage tokens and names the landed sibling |
| `test/tooling/build-parity.test.ts` | Update enumerated pins: `EXPECTED_MANIFEST_SHA256` (:20-21), baseline tokens (:180-181), dist (:182,184,247,249), tarball (:185,187), non-map (:193), declarations/hash count (:198-199,252,290), `.d.ts` sub-count (:253-255), `expectedPreChangeBytes` (:212-217) and ceiling consistency (:224-226) only if any bundle shifts; public hashes and report SHA stay unchanged. Values are current→single-slice (90→91, 106→107, 83→84, 82→83, 87→88) or post-`message-format-leaf` base→target (91→92, 107→108, 84→85, 83→84, 88→89), always re-measured |
| `test/report/display-uri-hardening-s9.test.ts` | Line-neutral within 2,069/2,069 `maxLines`: update :1925-1929 counts (declarations/hash count, dist, tarball) and measured manifest prefix; update :1937-1944 ceilings only if a bundle shifts; keep `dist/display-path.d.ts` prefix, public `dist/index.d.ts` hash and report prefix unchanged |
| `test/pdf/pdf-size-warning-api.test.ts` | Update :198-199 full declaration manifest hash to the measured new hash; keep `dist/pdf.d.ts` hash :195-197 unchanged |
| `docs/ARCHITECTURE.md` | Renderer module map sentence "below them `scenarios.ts`, `steps.ts` and the `attachments.ts`/`baseline.ts` pair sit on three further layers, in that order" becomes "below them `scenarios.ts`, `feature-layout.ts`, `steps.ts` and the `attachments.ts`/`baseline.ts` pair sit on four further layers, in that order"; add one-line `feature-layout.ts` description ("`feature-layout.ts` owns the pure per-feature layout plan (`planFeature`: outline/rule groups, examples/status ordering, `idIndex` and `topItems`) consumed by `scenarios.ts`."); replace the `scenarios.ts` description at :327-331 "`scenarios.ts` owns the feature-row tree: backgrounds, rule blocks, outlines with their examples blocks, scenario rows, the shared detail builder and the row search text, and omits `.detailMeta` only when `detailClass` contains `incidentCompact` (scenario rows keep their meta);" with "`scenarios.ts` owns the feature-row markup tree: backgrounds, rule blocks, outlines with their examples blocks, scenario rows, the shared detail builder and the row search text, calling `planFeature` from `feature-layout.ts` for outline/rule order and `idIndex`, and omits `.detailMeta` only when `detailClass` contains `incidentCompact` (scenario rows keep their meta);"; replace stale "emits all 82 declarations" at :1540-1542 with "emits one declaration per `src` module in one `tsc -p tsconfig.build.json` pass" |
| `DESIGN.md` | Renderer module list adds a `feature-layout.ts` bullet ("`feature-layout.ts` - pure per-feature layout plan (`planFeature`): outline/rule grouping, example/status ordering, `idIndex` and `topItems`, no markup; consumed by `scenarios.ts`."); peer/layer sentence "below them `scenarios.ts`, `steps.ts` and the `attachments.ts`/`baseline.ts` pair sit on three further layers, in that order" becomes "below them `scenarios.ts`, `feature-layout.ts`, `steps.ts` and the `attachments.ts`/`baseline.ts` pair sit on four further layers, in that order" |

Forbidden in this change: `src/render/html.ts`, `chunks.ts`, `report.ts`,
`details.ts`, `trends.ts`, `incident.ts`, `triage.ts`, `matrix.ts`, `tags.ts`,
`steps.ts`, `attachments.ts`, `baseline.ts`, `format.ts`, `types.ts`,
`report-client.ts`, `client-i18n.ts`, `client-bundle.ts`, `styles.ts`,
`report.css`, `dom-contract.ts`, `search.ts`; `src/report/**`; `src/summary.ts`;
`src/index.ts`; `src/cli/**`; `package.json`; `README.md`; `docs/CHANGELOG.md`;
`test/fixtures/render-golden/**`; any characterization hash or golden; any e2e
spec; any fixture other than the approved `test/fixtures/build/parity.json`
re-record. The approved test edits are exactly the files in the table above.

## Sequencing and build-parity re-record policy

This change lands **after** `message-format-leaf`. Always re-measure at the
implementation base and state both values in `gate-evidence.md`:

- current `main` baseline: dist 90, non-map 87, tarball 106, declarations 83
  (82 `.d.ts` + 1 `.d.cts`);
- expected base after `message-format-leaf`: dist 91, non-map 88, tarball
  107, declarations 84 (83 `.d.ts` + 1 `.d.cts`), with that slice's measured
  manifest hash and passed baseline label;
- if landed alone (not the plan): 90/106/83/87 → 91/107/84/88;
- expected post-`message-format-leaf` target: 91/107/84/88 → 92/108/85/89
  (declarations 84 → 85, `.d.ts` 83 → 84, non-map 88 → 89).

The build-parity re-record is part of this change's approval; record the
approval in `gate-evidence.md` before running the update. Use the approved
path only — through npm, never direct script on Windows, after `npm run
build`:

1. **Record pre-update facts** in
   `openspec/changes/feature-layout-planner/gate-evidence.md`: current
   baseline label (expected
   `message-format-leaf over 0.11.0 release on email-default-wrap over
   tagged-pdf over pdf-os-sandbox over pdf-size-warning over pdf-footer-text
   over pdf-paper custom paper on 0.10.0 release on 0.9.0 baseline 2b57000`),
   counts, manifest hash, public declaration hashes, report SHA
   `eba3e40494b60c50c1ff557daa2191e91156ba9d7ebe24810582d946563b79a3` and
   all four bundle `preChangeBytes`/`ceilingBytes` pairs.
2. **Update through npm** with the lineage tokens preserved and the landed
   sibling named:
   `npm run parity:update -- "--baseline=feature-layout-planner over message-format-leaf over 0.11.0 release on email-default-wrap over tagged-pdf over pdf-os-sandbox over pdf-size-warning over pdf-footer-text over pdf-paper custom paper on 0.10.0 release on 0.9.0 baseline 2b57000"`.
   If `message-format-leaf` is not yet landed (unexpected; re-sequence and
   rebase), adapt the label to the actual base while keeping `0.9.0` and
   `2b57000`.
3. **Inspect the fixture diff** before accepting it. Confirm public hashes and
   report SHA unchanged (a change stops the re-pin), exactly
   `dist/render/feature-layout.d.ts` added, `dist/render/scenarios.d.ts`
   unchanged, expected counts, and the measured manifest hash.
4. **Bundle outcome policy**: if all four measured JS bundles are
   byte-identical to their pre-change sizes, keep the existing
   `preChangeBytes`/`ceilingBytes` numbers and update only counts, hashes,
   manifest and baseline-label pins. If any bundle shifts, use the approved
   path's re-baseline result; diagnose and record old→new deltas per bundle in
   `gate-evidence.md` (±500 B diagnostic, above 2 % hard stop) and update
   `expectedPreChangeBytes` in `test/tooling/build-parity.test.ts:212-217`,
   its ceiling assertions `:224-226` and
   `test/report/display-uri-hardening-s9.test.ts:1937-1944` consistently in
   the same commit. Never hand-edit ceilings outside the approved path or
   claim old ceilings apply unconditionally.
5. **Pinned expectations**: update every pin enumerated in the file table,
   including `.d.ts` (`:253-255`), baseline tokens (`:180-181`), all count
   assertions, and the line-neutral display-URI and PDF manifest-hash pins;
   keep `EXPECTED_PUBLIC_HASHES`, `EXPECTED_REPORT_SHA256`, the display-path
   prefix, public index hash and report prefix unchanged. Keep
   `test/report/display-uri-hardening-s9.test.ts` at exactly 2,069 lines. No
   assertion is deleted, skipped or loosened.

## Acceptance criteria

- **AC1 — Pure planner module.** `src/render/feature-layout.ts` exists,
  exports exactly `planFeature`, `FeatureLayout`, `LayoutItem` and
  `LayoutRuleBlock`; `FeatureLayout` is consumed by the new pure test and the
  other exports by `scenarios.ts` so knip stays clean. It imports only report
  types/status and `./format.js`, and contains no HTML, escape, translator,
  DOM, summary or client import. `planFeature` mutates neither input array
  nor any scenario/outline/rule object. Proof: source-pin assertion in
  `test/render/feature-layout.test.ts` checks the planner's import whitelist
  (`../report/types.js`, `../report/status.js`, `./format.js` only; no
  `escape`/`i18n`/`dom-contract`/`summary`/client import), plus
  structural/behaviour tests and diff review; the test cannot collect before
  the module exists (Red).
- **AC2 — Layout behavior matches today.** Pure tests pin:
  1. `idIndex` maps `scenarios` array order (passed ordered display list) to
     indexes and is unaffected by `feature.scenarios` order or status
     sorting;
  2. standalone scenario items use `feature.scenarios` order for `order`,
     keep `ruleId` only when `scenario.rule` exists, and sort by
     `compareStatus` then `order`;
  3. outline rows group by `outline.id` (not `examplesId`), the group keeps
     the first-encountered row's outline metadata, `order` and `ruleId`
     before the examples/status sort (`scenarios.ts:608-612`), rows sort by
     `examplesIndex` then `exampleIndex`, and the outline status is
     `worstExecutedStatus` of its rows;
  4. `worstExecutedStatus` ignores unexecuted outline/rule rows: an outline
     or rule block whose rows are all unexecuted is `unknown`, unexecuted
     rows never worsen an executed result, and executed `passed` only wins
     when every executed row passed;
  5. rule blocks group items with the same `item.ruleId` when the rule object
     exists, preserve item order, take `Math.min` of item orders, and take
     `worstExecutedStatus` over all flat scenarios/rows; the defensive
     branch where `item.ruleId` is present without a matching `rule` object
     (`scenarios.ts:656-660`) keeps the item top-level rather than creating a
     rule block. Use the plain fixture shape: in one outline group make the
     first-encountered `feature.scenarios` row carry `rule` while the
     sorted-first row (`examplesIndex`/`exampleIndex` lower) has no `rule`.
     `scenarios.ts:608-613` sets the group `ruleId` from that first-encountered
     row, `:656-660` finds `item.rows[0].rule` absent and keeps the outline
     top-level, and the row sort still orders the rule-less row first; this
     also pins first-encountered outline metadata/order/ruleId before the
     examples sort;
  6. top-level items are the final status-then-order sort over feature items
     and rule blocks;
  7. empty `feature.scenarios`/`scenarios` returns empty `topItems` and an
     empty `idIndex`; ties keep stable order; multiple outlines/rules,
     outline-within-rule and input non-mutation are pinned.
  Include a minimal fixture/order table in the test (see tasks 2.1).
- **AC3 — Scenarios keeps its interface and stays at or below 600.**
  `scenarios.ts` declares no `interface RenderItem`/`interface RuleBlock`, no
  `inputIndex`/`groups`/`ruleBlocks` layout construction, no `topItems.sort`
  and no moved comment; it uses `planFeature` and the one-line type import,
  renders `layout.topItems`/`layout.idIndex`, imports `displayUri` from
  `../display-path.js` (not `../summary.js`), and keeps `renderFeature`,
  `renderScenarioDetail`, `UNDEFINED_LEAD` and `AMBIGUOUS_LEAD` with unchanged
  exports and signatures. The file is at or below 600 size-ratchet lines
  (expected ~595-598, arithmetic in Context). Proof: source-pin assertions in
  `test/render/feature-layout.test.ts` check these relationships and absences
  via semantic named-import assertions (`importSpecifiers`/`namedImports`)
  where imports are involved: planner import whitelist; `scenarios.ts` uses
  `planFeature`, imports `LayoutItem`/`LayoutRuleBlock` from
  `./feature-layout.js` (the import stays a single 71-column line under
  oxfmt), imports `displayUri` from `../display-path.js` not
  `../summary.js`, uses `layout.topItems`/`layout.idIndex`, declares no
  `interface RenderItem`/`interface RuleBlock`, no `const inputIndex`/`const
  groups`/`const ruleBlocks`, no `topItems.sort`, and no moved comment lines
  (the two verbatim commented lines are pinned by exact indented text and
  placement); do not ban legitimate `layout.idIndex` or helper parameters;
  plus the 600-line pin and diff review.
- **AC4 — Every output byte unchanged.** Existing report characterization
  (9 fixtures + 10 option rows + Trends), both golden snapshots, report parity
  SHA `eba3e404…`, incident/density/attachment/HTML suites, model tests,
  summary/CI/email/history/manifest/index/capabilities/help/version pins,
  `CLIENT_SCRIPT` (17,487 B, `fb906f80…`), `BASELINE_SCRIPT` (3,353 B),
  `REPORT_CSS_SHA256` and catalogs are unchanged. No fixture or golden is
  regenerated; no existing render/model/e2e assertion is edited except the
  structural pins in AC5 and the approved parity-pin files in AC6. Proof:
  the full unit suite plus byte pins and the browser gate.
- **AC5 — Structural pins updated honestly.** `test/render/render-modules.test.ts`
  has the exact new layer map and module set, all existing edges satisfy
  `from < to`, foundation purity is intact, and the scenarios ≤ 600-line pin
  passes; it preserves the landed `message-format-leaf` i18n import-list
  assertion (`['../i18n/catalogs.js', '../i18n/message-format.js']`)
  unchanged while adding the layer map, module set and scenarios pin;
  `test/tooling/module-layout.test.ts` has the exact new `RENDER_MODULES`
  list (28 → 29 files). No other structural test is loosened.
- **AC6 — Package and bundle contract.** `npm run package:check` is green.
  Re-measure at the implementation base: current baseline 90/106/83/87 →
  single-slice 91/107/84/88 (declarations 83 → 84, `.d.ts` 82 → 83, non-map
  87 → 88); expected post-`message-format-leaf` base 91/107/84/88 →
  92/108/85/89 (declarations 84 → 85, `.d.ts` 83 → 84, non-map 88 → 89). The
  only new declaration is `dist/render/feature-layout.d.ts`;
  `dist/render/scenarios.d.ts`, `dist/index.d.ts` and public declaration
  hashes stay byte-identical; report SHA is unchanged. Re-record the fixture
  through the approved npm path with the lineage-preserving baseline label
  after recording pre-update facts and inspecting the diff; update every
  enumerated pin in `test/tooling/build-parity.test.ts` (:20-21, :180-181,
  :182,184,185,187,193,198-199,212-227,247,249,252-255,290),
  `test/report/display-uri-hardening-s9.test.ts` (:1925-1929 and ceilings
  :1937-1944 only per outcome, line-neutral at 2,069 lines) and
  `test/pdf/pdf-size-warning-api.test.ts` (:198-199, keep `dist/pdf.d.ts`
  hash). Per-bundle expected direction: `dist/cli.js` and `dist/index.js`
  each carry one moved copy (near-flat or small plumbing growth; tsdown/
  bundler rename-cascade possible); `dist/compat/cucumber-html-reporter.js`
  (externalizes `../index.js`, pinned at
  `test/tooling/build-parity.test.ts:471-478`) and
  `dist/compat/cucumber-html-reporter.cjs` are expected byte-identical.
  Measure all four JS bundles: if byte-identical keep existing
  baselines/ceilings; if any shifts, record and diagnose the per-bundle
  old→new delta (±500 B diagnostic, above 2 % hard stop), update
  `expectedPreChangeBytes` and all ceiling assertions consistently, and
  never claim old ceilings apply unconditionally.
- **AC7 — Gate green.** `npm run hygiene`, `npm run check` (typecheck, lint,
  knip, format, build, coverage thresholds, no new suppression directive),
  `npm run test:e2e` on Chromium, Firefox and WebKit and
  `npm run package:check` are all green in the explicit final full-gate task
  after the docs/pin updates and any fixer pass; commit only after that gate
  passes. No new dependency, config entry, allowlist entry or suppress
  comment. No assertion is deleted, skipped or loosened.
- **AC8 — Docs current, evidence named and boundaries held.** Update the exact
  sentences: `docs/ARCHITECTURE.md` renderer module-map sentence at :301-306
  "below them `scenarios.ts`, `steps.ts` and the `attachments.ts`/
  `baseline.ts` pair sit on three further layers, in that order" becomes
  "below them `scenarios.ts`, `feature-layout.ts`, `steps.ts` and the
  `attachments.ts`/`baseline.ts` pair sit on four further layers, in that
  order"; add one-line `feature-layout.ts` description "`feature-layout.ts`
  owns the pure per-feature layout plan (`planFeature`: outline/rule groups,
  examples/status ordering, `idIndex` and `topItems`) consumed by
  `scenarios.ts`."; replace the `scenarios.ts` description at :327-331
  "`scenarios.ts` owns the feature-row tree: backgrounds, rule blocks, outlines
  with their examples blocks, scenario rows, the shared detail builder and the
  row search text, and omits `.detailMeta` only when `detailClass` contains
  `incidentCompact` (scenario rows keep their meta);" with "`scenarios.ts` owns
  the feature-row markup tree: backgrounds, rule blocks, outlines with their
  examples blocks, scenario rows, the shared detail builder and the row search
  text, calling `planFeature` from `feature-layout.ts` for outline/rule order
  and `idIndex`, and omits `.detailMeta` only when `detailClass` contains
  `incidentCompact` (scenario rows keep their meta);"; replace stale "emits all
  82 declarations" at :1540-1542 with the count-free sentence "emits one
  declaration per `src` module in one `tsc -p tsconfig.build.json` pass".
  `DESIGN.md` renderer list adds the
  `feature-layout.ts` bullet "`feature-layout.ts` - pure per-feature layout
  plan (`planFeature`): outline/rule grouping, example/status ordering,
  `idIndex` and `topItems`, no markup; consumed by `scenarios.ts`." and the
  peer sentence at :185-188 "below them `scenarios.ts`, `steps.ts` and the
  `attachments.ts`/`baseline.ts` pair sit on three further layers, in that
  order" becomes "below them `scenarios.ts`, `feature-layout.ts`, `steps.ts`
  and the `attachments.ts`/`baseline.ts` pair sit on four further layers, in
  that order". PIR/DXR verdicts, Red state, coverage, parity measurements and
  the coordinator-accepted DROP-IN no-host-row reason will be recorded in
  `openspec/changes/feature-layout-planner/gate-evidence.md` (and the Red
  state in `openspec/changes/feature-layout-planner/red-run.md`); the
  fallback if the DROP-IN exception is revoked is the full five-row host
  matrix, because this renderer seam affects every host report. No README,
  changelog, package, spec, backlog, `docs/I18N.md` or other B-057 candidate
  is touched. B-073/B-091/B-092/B-020/B-023/B-024/B-100 remain untouched.

## Proof and verification plan

1. **Red (`openspec/changes/feature-layout-planner/red-run.md`):** write
   `test/render/feature-layout.test.ts` (with the minimal fixture/order table,
   edge rows and AC1/AC3 source-pin assertions) and update the two structural
   pins first. On the current tree the new test cannot collect (missing
   module) and the module-set assertion fails (`feature-layout` absent);
   record both. Validate the expected layout rows against the current
   `renderFeature` behavior through the existing characterization/golden
   suites before moving code. Confirm the implementation base includes
   `message-format-leaf` and record its counts/manifest/baseline label.
2. **Green/refactor:** create the module with the layout block and the two
   original comment lines (588-589) moved verbatim above the layout
   computation, rewire `scenarios.ts` with the compact imports, and run the
   new pure tests plus the full render suites. `git diff -M` confirms moved
   logic has no intra-block edits. Verify `scenarios.ts` is at or below 600
   ratchet lines (expected ~595-598) and knip sees all four leaf exports used.
   Do not commit yet.
3. **Record pre-update facts, build and package check:** record the
   pre-update parity facts in
   `openspec/changes/feature-layout-planner/gate-evidence.md` (landed sibling
   base counts/manifest/baseline label, public/report hashes, bundle pairs),
   then run `npm run build` and `npm run package:check` before touching the
   parity fixture.
4. **Parity re-record, pins and docs:** run the approved
   `npm run parity:update` invocation from the policy above; inspect the
   fixture diff, confirm public hashes/report SHA unchanged and the expected
   declaration/counts, update every enumerated pin, keep the display-URI test
   at exactly 2,069 lines, update docs, and record the facts/deltas/manifest/
   counts in `gate-evidence.md`.
5. **Byte/coverage/browser gate:** run `npm run assets` and confirm generated
   modules are byte-identical; run `npm run check` and confirm
   characterization hashes (21 pins: 9 fixtures + 10 option rows + outline
   summary + Trends), goldens, report parity SHA and summary/CI/email/
   history/manifest/capabilities/help/version/client/CSS/catalog pins are
   unchanged; run `npm run test:e2e` on all three engines. Record coverage
   and the coordinator-accepted DROP-IN no-host-row reason (all observable
   output bytes identical; no adapter, report-shell markup/CSS, print, PDF,
   email, compatibility-shim or output-byte change) in
   `gate-evidence.md`; the fallback if revoked is the full five-row host
   matrix.
6. **Reviews:** SCR, CR, DAR, STR; add PCA if a bundle delta leaves ±500 B or
   the change counter reaches three. UXR, SEC, CMP, ILA are not triggered (no
   markup/CSS/client change, no untrusted-input boundary, no user-facing
   feature, no catalog text). Every reviewer check includes the layer/module
   pins and placement of the new module; fold any fixer findings and repeat
   affected checks.
7. **Final full gate and commit:** after docs and any fixer pass, run the
   explicit full gate in the foreground — `npm run hygiene`, `npm run check`,
   `npm run test:e2e`, `npm run package:check` — record the results in
   `gate-evidence.md`, and commit only after the full gate is green.

## Hard parts and risks

- **Byte-pinned renderer.** The 21 characterization hash pins (9 fixtures +
  10 option rows + outline summary pin + Trends), two goldens, report parity
  SHA and the e2e suite pin the feature order, ids, classes and whitespace.
  Mitigation: no markup line changes; move the exact layout body and the two
  comment lines verbatim and let the existing suites prove it; new pure tests
  pin the layout and source-pin assertions.
- **Tight line budget.** `scenarios.ts` lands at ~595-598 lines with a small
  margin under 600; the two-line comment moves verbatim to the planner and
  the type import must stay one 71-column line (`LayoutItem,
  LayoutRuleBlock`), with `FeatureLayout` consumed by the test. Deleting
  452-468 may collapse one adjacent blank line (595); verify the count after
  every formatting run and stop if >600.
- **`idIndex` is load-bearing.** Triage links (`renderTriage(ordered, ...,
  incidentId)`) and scenario anchors share `idIndex` built from the
  `scenarios` array, not from `feature.scenarios`. Keeping it returned from
  `planFeature(feature, scenarios)` preserves every anchor; a test pins that
  reordering by status never changes ids.
- **Defensive/unexecuted edge branches.** The ruleId-without-rule branch and
  unexecuted rows in `worstExecutedStatus` must stay pinned; the tasks name
  explicit fixtures for both, plus first-row outline metadata retention.
- **Layer map and module-set pins.** `test/render/render-modules.test.ts`
  rejects any module-set change and any same-or-higher import; the new module
  requires a deliberate renumber. Check every existing edge before editing;
  the layer test will fail on any mistake. `module-layout.test.ts` must list
  the new file exactly or fail.
- **New declaration and parity pins.** `tsconfig.build.json` emits
  `dist/render/feature-layout.d.ts`; the approved parity re-record also
  touches `build-parity.test.ts`, the line-neutral display-URI test and the
  PDF test. Follow the policy above, preserve lineage tokens, keep 2,069
  lines and never weaken assertions.
- **tsdown/bundler rename or shift cascade.** Moving the layout logic can
  change tsdown/bundler output names in both server bundles despite identical
  output. Measure all bundles; ±500 B is a diagnostic trigger and above 2 %
  is a hard stop; re-baseline only through the approved parity path.
- **Sequencing with `message-format-leaf`.** That sibling lands first and
  changes the same parity fixture/pins (expected base 91/107/84/88 →
  92/108/85/89). Re-measure, rebase the baseline label on the landed sibling
  and never assume the old counts.
- **Coverage.** Pure layout branches (outline/no outline, rule/no rule,
  defensive ruleId-without-rule, unexecuted statuses, ties, empty) need
  coverage in the new test; keep existing thresholds.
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

- ADR 0002 (one package, ESM, Node 22+) and the tsdown/role notes in
  `CONTRIBUTING.md` — unchanged.
- ADR 0005 (server-rendered shell) — layout planning stays inside the
  server-rendered report renderer; no client or renderer architecture change.
- `docs/agents/internal-seam-template.md` — skip specs, acceptance criteria in
  this design, per-bundle expectation and ±500 B / 2 % stop rule.
- `openspec/specs/test-infrastructure/spec.md` "Keep all emitted declarations
  byte-identical" — approved `npm run parity:update` only, after confirming
  public hashes and report SHA unchanged.
- `CONTRIBUTING.md` — build-parity re-baseline needs lead approval; this
  change's approval covers it.
- Archived precedents: `2026-11-28-report-view-split` (render module split and
  layer-map update), `2026-11-29-path-identity` (structural pin, DROP-IN
  record and bundle diagnostic rule), `2027-01-02-tagged-pdf` (approved
  `parity:update` invocation preserving `0.9.0`/`2b57000`, line-neutral
  display-URI pin), `2026-11-26-report-pipeline-seam`.

## Estimate

TDD-Red ≈ 2 h (pure layout tests + fixture/order table + structural pins,
record Red); implementer ≈ 2 h (module + rewire + green); proofs/parity/
browser/docs ≈ 2 h (byte, package, bundle, e2e, docs); review-fixer ≈ 1-2 h.
About 7-8 h, one implementer day, two workers, no dependency, no new fixture.

## Stop conditions

- Any report, summary, CI, email, history, manifest, capabilities, help,
  version or client/CSS/catalog byte differs → stop; never re-pin here.
- A golden, characterization hash or non-approved render/model/e2e
  expectation needs editing → stop (only the approved parity-pin files and
  structural pins listed in the file table may change, and only their
  measured pins).
- `src/render/scenarios.ts` remains above 600 ratchet lines, or the planner
  imports a forbidden module or starts to include markup/i18n → stop.
- A layout rule cannot be moved without changing logic beyond the type/
  interface rename and `idIndex`/`topItems` return → re-open the design.
- The render layer map or exact module set cannot be updated without
  weakening an existing edge/assertion → stop.
- `dist/index.d.ts`, `dist/render/scenarios.d.ts`, a public declaration hash
  or report SHA changes, a dependency or package export moves,
  `display-uri-hardening-s9.test.ts` leaves 2,069 lines, or a bundle delta
  exceeds 2 % or leaves ±500 B without diagnosis → stop/diagnose.
- The approved parity path cannot produce the expected counts/hashes or the
  fixture diff contains an unexpected declaration/file/option change → stop.
- A new root allowlist entry, suppression directive or dependency is needed →
  stop; the new file lives in `src/render/`.
