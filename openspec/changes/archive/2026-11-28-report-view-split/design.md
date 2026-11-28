# Design — report view split

## Context

Current shape (2026-11-28, HEAD `692bf5a`):

- `src/render/report.ts` is 1,076 lines and exports exactly one function,
  `renderReportView(model, options, t, staticMode)` (`report.ts:1046`). The
  only production caller is `src/render/html.ts:13`; **no test imports
  `render/report.js`** — every render test goes through `renderReport` /
  `renderHtml`, so the module is reachable only through its one export.
- The file owns five concerns: step/hook leaf rendering (lines 89-219), the
  feature-row tree (221-293 and 417-992), the incident panel (295-415), and
  the shell — header, toolbar, metadata (83-87, 994-1044) plus the
  `renderReportView` assembly (1046-1075). Five constants sit at the top
  (64-81).
- `test/render-modules.test.ts` pins the renderer layer map: exact module set,
  strictly-lower imports (`from < to`), foundation purity, and a shell cap for
  `html.ts`. Adding any file to `src/render/` fails the module-set assertion
  until the map is extended, so the layer map is part of this change's
  contract, not an afterthought.
- Template coupling is byte-pinned from the outside: the characterisation
  hashes (`test/render-characterization.test.ts`), both goldens
  (`test/render-golden.test.ts` +
  `test/fixtures/render-golden/{minimal,attachments-presentation}.html`) and
  the incident HTML suite assert the emitted bytes; the CSS
  (`report.css`, `baseline.css`), the client script (`report-client.ts`,
  `search.ts`, `print-script.ts`, generated `client-bundle.ts`/`styles.ts`)
  and `dom-contract.ts` are untouched by this change.

Review target: `docs/BACKLOG.md` B-057 standing decision;
`docs/research/repo-layout-audit-2026-11.md` §1.3, §3.1, plan row b2.

## Target shape

### `src/render/steps.ts` (new, internal, ~145 lines, layer 4)

Moves (bodies unchanged, byte for byte): `renderDiagnostic` (89-117),
`renderStepText` (119-148), `renderStep` (150-184), `renderHook` (186-210),
`renderRunHooks` (212-219).

```ts
export function renderStep(step: ReportStep, scenarioName: string,
  t: Translator, staticMode?: boolean, openAttachments?: boolean): string;
export function renderHook(hook: ReportHook | ReportRunHook,
  scenarioName: string, t: Translator, bareName?: boolean,
  staticMode?: boolean, openAttachments?: boolean): string;
export function renderRunHooks(model: ReportModel, t: Translator,
  staticMode?: boolean): string;
```

Receives per call: the model node, the scenario name (attachment context), the
translator, static/open flags. No module state, no options object. Internal
and never exported: `renderDiagnostic`, `renderStepText`.

Imports (verified against the current import block): model types
(`ReportHook`, `ReportRunHook`, `ReportStep`, `ReportModel`),
`displayUri` (`../summary.js`, for ambiguous-definition sources),
`renderAttachment` (`./attachments.js`), `escapeHtml`, and from `./format.js`
`STEP_GLYPHS`, `durationLabel`, `hookLabel`, `statusClass`, `statusLabel`;
`Translator` from `./i18n.js`.

Why deep: three functions hide ~130 lines of leaf presentation — undefined
suggestion snippets, ambiguous definition lists, the parameter-highlight
matcher with its validity fallback, docString, dataTable, error `<pre>`,
attachment delegation and glyph/duration chrome. A caller hands over a node
and gets HTML.

### `src/render/scenarios.ts` (new, internal, ~690 lines, layer 3)

Moves: `backgroundText` (221-223), `backgroundMarkup` (225-237),
`ruleSearchText` (239-246), `scenarioText` (248-293), `scenarioSummary`
(417-446), `skippedAttachmentNotice` (448-468), `renderEarlierAttempts`
(470-505), `scenarioBody` (507-542), `renderScenarioDetail` (544-603),
`renderScenario` (605-665), `renderExamples` (667-694), `renderOutline`
(696-734), `RenderItem` (736-744), `RuleBlock` (746-752), `renderFeatureItem`
(754-787), `renderRuleBlock` (789-813), `featureShape` (815-840),
`featureSummary` (842-848), `renderFeature` (850-992); plus the constants
`SEARCH_MESSAGE_LIMIT` (64) and `SKIP_REASON_KEYS` (75-81), and the shared
diagnostic leads `UNDEFINED_LEAD`/`AMBIGUOUS_LEAD` (65-66).

```ts
export function renderFeature(feature: OrderedFeature,
  featureIndex: number, t: Translator, staticMode?: boolean,
  incidentId?: string): string;
export function renderScenarioDetail(scenario: ReportScenario,
  t: Translator, staticMode?: boolean, grouped?: boolean,
  openAttachments?: boolean, detailClass?: string): string;
export const UNDEFINED_LEAD: string;   // 'No step definition found.'
export const AMBIGUOUS_LEAD: string;   // 'Multiple matching step definitions found:'
```

Receives per call: the already-ordered `OrderedFeature` rows, the feature
index for stable ids, the translator, static mode, and the incident id used
to link the panel's row. Everything else is internal: the two exports exist
only because `incident.ts` reuses the detail builder (the reuse the
2026-11-27 incident review introduced) and shares the two lead constants with
`scenarioText`. The leads stay here because their primary consumer is the
search index; exporting them beats re-shaping `incidentCause`'s string
comparison, which would be logic churn with zero payoff.

Imports (verified): model types (`ReportBackground`, `ReportFeature`,
`ReportOutline`, `ReportRule`, `ReportScenario`), `SkippedAttachment`
(`../attempt-diagnostics.js`), `ReportStatus` + `worstExecutedStatus`
(`../report/status.js`), `displayUri` (`../summary.js`), `renderAttachment`
(`./attachments.js`), `baselineBadge` (`./baseline.js`),
`SCENARIO_ATTRIBUTE`, `encodeScenario`, `featureId`, `scenarioId`
(`./dom-contract.js`), `escapeHtml`, from `./format.js`
`attentionCounts`, `compareStatus`, `dateLabel`, `durationLabel`,
`executedOnly`, `featureBar`, `featureSourceLabel`, `isFlakyScenario`,
`scenarioLabel`, `scenarioSourceLabel`, `statusClass`, `statusLabel`,
`tagsMarkup`, `renderDescription` (`./markdown.js`), `Translator` and
`MessageKey` (`./i18n.js` — `MessageKey` types `SKIP_REASON_KEYS`),
`OrderedFeature` (`./types.js`), and `renderStep`/`renderHook` from
`./steps.js`.

Why deep: one entry point hides ~650 lines of row-tree assembly — outline
grouping, rule blocks, severity ordering, examples blocks, search-attribute
construction, open-state policy, thumb selection and tag policy. The
interface-to-hidden ratio is the point: `report.ts` says "render this ordered
feature" and gets the whole tree.

### `src/render/incident.ts` (new, internal, ~150 lines, layer 2)

Moves: `Incident` (295-300), `selectIncident` (302-316), `IncidentCause`
(318-321), `firstLine` (323-325), `incidentCause` (327-361), `incidentSummary`
(363-393), `renderIncident` (395-415), and the `INCIDENT_STATUSES` product
decision (69-74 with its comment).

```ts
export interface Incident { … }   // feature, scenario, count
export function selectIncident(ordered: OrderedFeature[]): Incident | undefined;
export function renderIncident(incident: Incident, t: Translator,
  staticMode?: boolean): string;
```

Receives: the same `OrderedFeature[]` the triage index uses, then the
selected incident plus translator and static mode. Owns the four-status
incident subset (status-vocabulary site 7). Imports (verified): model types
(`ReportFeature`, `ReportScenario`), `ReportStatus` (`../report/status.js`),
`baselineBadge` (`./baseline.js`), `escapeHtml`, from `./format.js`
`dateLabel`, `durationLabel`, `hookLabel`, `scenarioLabel`,
`scenarioSourceLabel`, `statusClass`, `statusLabel`, `tagsMarkup`,
`Translator`, `OrderedFeature` (`./types.js`), `displayUri`
(`../summary.js`), and from `./scenarios.js` `renderScenarioDetail`,
`UNDEFINED_LEAD`, `AMBIGUOUS_LEAD`.

Why deep: two functions hide lead selection, the failed/diagnostic/status
cause classification, the summary meta and the copy-facts scope. The module
is the 0.7 incident feature with its own fixture and test families
(`render-incident*.test.ts`, `e2e/incident.spec.ts`); giving it a file makes
that boundary navigable.

### `src/render/report.ts` (kept, internal, ~130 lines, layer 1)

Keeps: `scenarioTags` (83-87), `metadataLine` (994-1002), `reportHeader`
(1004-1022), `toolbar` (1024-1044) and `renderReportView` (1046-1075) with
its exact template and assembly order. Its imports become: `ReportModel`,
`compareText` (`../text.js`), `applyBaselineChanges`/`renderBaselinePanel`
(`./baseline.js`), `ciHeaderMarkup` (`./ci.js`), `DOM_IDS`,
`FILTER_PRESET_ATTRIBUTE`, `FILTER_STATUS_ATTRIBUTE` (`./dom-contract.js`),
`escapeHtml`, from `./format.js` `countPills`, `dateLabel`, `displayStatuses`,
`durationLabel`, `flakyScenarioCount`, `healthMarkup`, `metadataText`,
`metadataValueHtml`, `orderFeatures`, `statusBar`, `statusLabel`,
`Translator`, `renderSourceStrip`/`renderTriage` (`./triage.js`),
`RenderOptions` (`./types.js` — no kept code names `OrderedFeature`; the
`ordered` value stays inferred from `orderFeatures`), and the four functions
the new modules export to the shell: `renderRunHooks` (`./steps.js`),
`renderFeature` (`./scenarios.js`), `selectIncident` and `renderIncident`
(`./incident.js`). Dropped entirely: the eight model-node types,
`SkippedAttachment`, `ReportStatus`, `worstExecutedStatus`, `displayUri`,
`renderAttachment`, `baselineBadge`, `SCENARIO_ATTRIBUTE`, `encodeScenario`,
`featureId`, `scenarioId`, `STEP_GLYPHS` and eleven further `format.js`
helpers (attentionCounts, compareStatus, executedOnly, featureBar,
featureSourceLabel, hookLabel, isFlakyScenario, scenarioLabel,
scenarioSourceLabel, statusClass, tagsMarkup), `renderDescription`,
`MessageKey` — all of which now belong to the moved code.

`report.ts` is now the peer of `details.ts` and `trends.ts` in both size and
role: a view orchestrator that assembles header, toolbar, panels and rows.

### Layer map

`test/render-modules.test.ts` gains three entries; four targets move deeper
(importer layers are unchanged, so every existing edge stays valid — moving a
target deeper never breaks `from < to`):

```ts
const layers: Record<string, number> = {
  html: 0,
  report: 1, details: 1, trends: 1,
  incident: 2, triage: 2, matrix: 2, tags: 2, ci: 2,
  scenarios: 3,
  steps: 4,
  attachments: 5, baseline: 5,
  format: 6,
  types: 7,
};
```

New edges: report→{incident, scenarios, steps} (1<2,3,4),
incident→scenarios (2<3), scenarios→steps (3<4), scenarios→{attachments,
baseline} (3<5), steps→attachments (4<5), incident→baseline (2<5), and the
new modules→format (`scenarios.ts` and `incident.ts` also→types). No same-layer edge exists; no cycle exists (the
chain report→incident→scenarios→steps is strictly descending). The test
file carries no peer comment to update (its two comments state the rule and
the foundation set, both still true); the peer sentences that name the
module sets live in `docs/ARCHITECTURE.md` and `DESIGN.md` and are updated
by task 4.4.

The map edit is an extension, not a loosening: the module-set, strictly-lower
and foundation-purity assertions keep their exact semantics and cover three
more modules. A second new assertion pins the standing decision so it can no
longer drift silently:

```ts
it('keeps report.ts below the split trigger', () => {
  expect(source('report').split('\n').length).toBeLessThan(801);
});
```

The pin targets the recorded trigger (800), not the achieved size, so it
fires the next extraction decision instead of inviting compaction — the
B-079 lesson from `plan.ts`.

### Why deep modules, not line-shuffling

1. Each new module hides much behind little: steps (3 exports / ~130 hidden
   lines), scenarios (2 functions + 2 constants / ~650), incident (2 exports /
   ~120). `report.ts` goes from one export over ~1,000 lines of five mixed
   concerns to a ~130-line orchestrator issuing four calls into the three new
   modules plus the unchanged triage, source-strip, baseline and header calls.
2. The seams follow data flow, not line numbers: leaf nodes (steps) → row
   tree (ordered features) → lead selection (same ordered rows) → shell. Each
   module receives only what its layer already holds; no parameter is added,
   no context object is introduced, no state is threaded. That is precisely
   why byte identity is provable: every moved function keeps its signature
   and its body.
3. The rejected alternative — splitting at a 400-line mark inside the
   `RenderItem`/`RuleBlock` flow, or relocating helpers into `format.ts` —
   would widen a shared leaf or scatter one data structure across files
   without hiding anything behind a new interface. That is line-shuffling,
   and it is named out of scope.
4. Honesty about the residue: `scenarios.ts` lands at ~690 lines, above the
   audit's 400-line smell line but under the report trigger, and is
   single-purpose (the feature-row tree over one data structure). Recorded
   trigger: split it only when it gains a second responsibility (for example
   a new row kind), never to chase a number.

## Acceptance criteria

- **AC1 — Byte-identical outputs.** All characterisation hashes
  (`test/render-characterization.test.ts`), both HTML goldens
  (`test/render-golden.test.ts`), the incident HTML suite
  (`test/render-incident-html.test.ts`) and every other byte suite
  (`render-incident`, `ci*`, `cli-email`, `history*`, `render-trends`,
  `summary`, `model-summary-cross-check`, `cli-equivalence`) pass with zero
  snapshots updated and no golden or hash regenerated; `git status` shows no
  fixture change.
- **AC2 — Size trigger met and pinned.** `src/render/report.ts` is measured
  below the 800-line trigger (expected ~130; hard target ≤ 200) with no
  function body edited; the new layer-test pin asserts `< 801` and is red
  before the split (1,076) and green after.
- **AC3 — Untouched presentation bytes.** `report.css`, `baseline.css`,
  `report-client.ts`, `search.ts`, `print-script.ts`, `dom-contract.ts` and
  the generated `client-bundle.ts`/`styles.ts` are byte-identical (untouched
  in the diff); no template literal in the moved code is edited; the only
  `src/` files in the diff are `src/render/{report,steps,scenarios,incident}.ts`.
- **AC4 — Layer test passes, map extended.** `test/render-modules.test.ts`
  passes with the three new entries and the renumbered targets; the
  module-set, strictly-lower-import and foundation-purity invariants are
  unchanged; every new import edge is listed in this design.
- **AC5 — Public surface and bundle.** `renderReportView` keeps its export
  and signature; `src/render/html.ts` and `src/index.ts` are untouched;
  `dist/index.d.ts` is byte-identical; `dist/index.js` and `dist/cli.js`
  change only by the moved declarations — expected |Δ| ≤ 500 B each
  (≤ 0.14 % of `dist/index.js` at 378,487 B and ≤ 0.12 % of `dist/cli.js`
  at 428,620 B, both re-measured at gate time; a pure move adds no runtime
  code, and the precedents measured +0.301 % for a new builder and
  −0.153 % for collapsed declarations); the measured deltas are recorded in
  `gate.md`, and the 2 % PCA trigger is the hard stop.
- **AC6 — Package contents as required.** `npm run package:check` green; the
  tarball gains exactly `dist/render/steps.d.ts`,
  `dist/render/scenarios.d.ts` and `dist/render/incident.d.ts`
  (94 → 97 entries) and nothing else changes;
  `dist/render/report.d.ts` is already shell-only (report.ts exports only
  `renderReportView`) and stays byte-identical.
- **AC7 — Gate green, no weakened tests.** `npm run hygiene` and
  `npm run check` green (typecheck both projects, oxlint, knip, oxfmt,
  build, coverage at the existing thresholds); `npm run test:e2e` green on
  Chromium, Firefox and WebKit at the standard viewport matrix; no test is
  deleted, skipped or loosened — `test/render-modules.test.ts` is the only
  edited test file (map extension, renumbering, comment, new pin).
- **AC8 — Docs current.** `docs/ARCHITECTURE.md` (renderer module map and
  the peer sentence) and `DESIGN.md` (Renderer modules section and the
  peer note) describe the new map and module responsibilities;
  `GLOSSARY.md` unchanged.

## Edge-case matrix (ISTQB-inspired)

The moved code is exercised by the existing suites; the matrix states which
combination each byte suite must cover (all already covered today):

| Dimension | Classes |
| --- | --- |
| Entry | `renderReport`; `generateReport`; `summarizeReport`; `renderHtml`; `renderRun`; stream |
| Mode | static true/false × steps, hooks, earlier-attempts `open`, incident panel |
| Locale | en and de across every moved template (characterisation + locale suites) |
| Incident | absent (all passed); failed lead; undefined/ambiguous diagnostic lead; pending status lead; retries with earlier attempts; outline lead row |
| Rows | featureless run; empty run; rules; outlines with multiple examples blocks; grouped rows with inherited tags; flaky and baseline-change badges |
| Boundaries | attachment skip notice at cap; earlier-attempt cap; search text 2,000-char message slices |

Pairwise focus: (static × incident), (outline lead × grouped detail),
(baseline badge × incident summary), (empty run × run hooks), (de locale ×
rule blocks).

## Test migration

Only `test/render-modules.test.ts` changes: the layer map, the renumbered
targets and the new `report.ts` trigger pin; the file's own comments (the
rule and the foundation set) need no edit, and the peer sentences live in
the docs (task 4.4). No render test
moves or edits — they all call the public entries. New direct unit tests for
the three modules are deliberately not written: the characterisation, golden,
incident, locale, static and e2e suites already assert every byte these
modules emit, and duplicating that coverage at module level would be bloat
(STR judgement recorded in this Test-migration section).

## Data flow

Unchanged end to end: `buildLoadedRun` → `renderRun` (`html.ts`, untouched) →
`buildReportModel` → `renderReportView` (`report.ts`) which now calls
`selectIncident`/`renderIncident` (`incident.ts`), `renderFeature` per
ordered feature (`scenarios.ts`), which calls `renderScenarioDetail` →
`renderStep`/`renderHook` (`steps.ts`) → `renderAttachment`
(`attachments.ts`, untouched) — plus the unchanged `renderTriage`,
`renderSourceStrip`, header and toolbar. Only the call graph inside the
Report view deepens; the only data crossing a new boundary is the incident
object between `selectIncident` and `renderIncident`, and the already-shared
detail builder and lead constants between `scenarios.ts` and `incident.ts`.

## Hard parts and risks

- **esbuild declaration order.** Moving functions between bundled modules
  shifts their position in `dist/index.js`/`dist/cli.js`; the bytes are the
  same declarations in a different order. The range in AC5 bounds this;
  a delta outside the range means something else moved — stop and diagnose.
- **Layer renumbering is visible.** Four targets move deeper; this is
  provably safe (no importer changes layer), but the diff of the layer test
  must be read as an extension. AC4 states the invariants; the reviewer set
  re-checks them.
- **Compaction temptation.** The 800 pin is the trigger, not a style budget;
  if the implementer finds themselves squeezing lines instead of moving a
  concern, the seam is wrong — stop condition, per B-079.
- **The leads cross one boundary.** `UNDEFINED_LEAD`/`AMBIGUOUS_LEAD` travel
  scenarios→incident. The alternative (re-deriving the lead from step status
  inside `incidentSummary`) changes logic shape for zero output gain;
  rejected.
- **`scenarios.ts` size.** ~690 lines, single-purpose, trigger recorded
  above; not split further in this change.

## ADRs

No new ADR. The change follows the recorded B-057 decision (2026-11-26) and
the `2026-11-26-report-pipeline-seam` / `2026-11-28-status-vocabulary`
internal-seam precedents: byte-identical refactor, `skip_specs`, acceptance
criteria in this file, verdicts in `gate.md`.

## Stop conditions

- Any characterisation hash, golden or byte-suite output differs → stop,
  diagnose, never regenerate.
- `dist/index.d.ts` changes, or a public export changes.
- A moved function needs a signature or body edit to compile → the boundary
  is wrong; stop and re-open this design.
- The layer map cannot express an edge without a same-layer import.
- A bundle delta outside the AC5 range → diagnose before continuing (PCA
  trigger); above 2 % → stop.
- `report.ts` cannot get under the trigger by moving concerns (only by
  compacting) → stop and re-open the design.
