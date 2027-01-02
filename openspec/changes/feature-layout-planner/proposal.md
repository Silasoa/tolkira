# Proposal

## Why

`src/render/scenarios.ts` is 713 lines, above the 600-line source soft budget
and the largest hand-written server render module outside the browser client.
`renderFeature` (`src/render/scenarios.ts:571-713`) mixes two concerns in one
function: pure row/rule layout calculation and final HTML markup. It builds
the outline groups, row sort, rule blocks, top-level ordering and `idIndex`
(lines 590-687) and then interpolates all the feature markup (lines 688-713)
in the same scope. The two-line severity-order comment at lines 588-589 sits
with the layout algorithm and moves with it.

That layout is currently observable only through rendered strings. The
feature-row ordering, outline grouping, rule-block membership, rule-block
status/order and shared anchor index cannot be tested without HTML, and a
reader cannot tell from the interface which parts are layout policy and which
are markup. The 2026-11 architecture review lists the feature layout planner
as a standalone candidate (`docs/research/architecture-2026-11.md` §3.7), and
the repository-layout audit keeps it open in
`docs/research/repo-layout-audit-2026-11.md` §3.3; the report-view split
(`2026-11-28-report-view-split`) split `report.ts` into
`scenarios.ts`/`steps.ts`/`incident.ts` but deliberately left this planner
inside `scenarios.ts`.

This slice extracts the pure layout plan behind one function and keeps
markup, feature open policy, feature search text (`scenarioText`),
`backgroundSearch`, feature summary/shape and scenario detail rendering in
`scenarios.ts`. It is a `skip_specs` internal seam with zero observable byte
change: every report, summary, CLI, email, PDF, history and client byte stays
identical, including the approved parity-pin updates listed in `design.md`.

This change is sequenced **after** `message-format-leaf`: that change lands
first and this one rebases on it. Always re-measure at the implementation
base: on the current `main` baseline the single-slice values are
90/106/83/87 → 91/107/84/88 (declarations 83 → 84, `.d.ts` 82 → 83); on the
expected post-`message-format-leaf` base the values are
91/107/84/88 → 92/108/85/89 (declarations 84 → 85, `.d.ts` 83 → 84).

No remote tracking issue exists for this slice; the tracker is the local
backlog row B-057 and the audit note
`docs/research/architecture-2027-01.md`. If an issue is opened for this work,
one independent IR (Issue Review) runs before it is posted.

## What Changes

- Add `src/render/feature-layout.ts` (~130 lines): one pure internal module
  exporting `planFeature(feature, scenarios)`, `FeatureLayout`, `LayoutItem`
  and `LayoutRuleBlock`. It owns the outline grouping, examples ordering,
  status ordering, rule-block aggregation and `idIndex` calculation moved
  verbatim from `renderFeature`, plus the two original severity-order comment
  lines (588-589) moved verbatim above the layout block in `feature-layout.ts`.
- `src/render/scenarios.ts` imports the planner, deletes its private layout
  interfaces and computation, and keeps markup, feature shape/summary, item/
  rule rendering, `scenarioText`, the feature `open` policy,
  `backgroundSearch` and scenario detail rendering. The module lands at
  ~595-598 lines (at or below the 600-line soft budget); `renderFeature` and
  the other exported functions keep their names and signatures.
- Fold the small leaf-import cleanup in the touched file: `scenarios.ts`
  imports `displayUri` from `../display-path.js` instead of through
  `../summary.js` (it previously imported it from `summary.ts`).
- Add `test/render/feature-layout.test.ts`: pure layout tests for id
  stability, outline/rule grouping, example order, status/order sorting,
  rule-block status and order, the defensive `ruleId`-without-`rule` branch,
  unexecuted rows in `worstExecutedStatus`, first-row outline metadata, empty
  input and input non-mutation, including a minimal fixture/order table.
- Extend the structural tests deliberately: `test/render/render-modules.test.ts`
  adds the planner layer, renumbers the lower layers and pins `scenarios.ts`
  at or below the 600-line soft budget while preserving the landed
  `message-format-leaf` i18n import-list assertion;
  `test/tooling/module-layout.test.ts` adds `feature-layout.ts` to the exact
  render module set. Add AC1/AC3 source-pin assertions in the new pure test
  (exact pin strings as in AC3: planner import whitelist; `scenarios.ts` uses
  `planFeature` and the one-line type import, imports `displayUri` from
  `../display-path.js` not `../summary.js`, has no `interface RenderItem`/
  `interface RuleBlock`, no `const inputIndex`/`const groups`/
  `const ruleBlocks`, no `topItems.sort` and no moved comment).
- Update the renderer module map in `docs/ARCHITECTURE.md` and `DESIGN.md`
  (exact sentences in `design.md`), including the `feature-layout.ts`
  description, the four-layer ordering sentence and the stale
  "emits all 82 declarations" line replaced with the count-free sentence
  "emits one declaration per `src` module in one `tsc -p tsconfig.build.json`
  pass".
- Re-record the build-parity fixture (part of this change's approval) and the
  pinned declarations and test expectations listed in `design.md`; no runtime
  or report bytes change.

Out of scope, deliberately:

- any markup, class, ARIA, CSS, client-script, catalog, option or behavior
  change; any regenerated golden, characterization hash or report hash;
- any fixture change other than the approved `test/fixtures/build/parity.json`
  re-record; render/E2E fixtures and goldens stay frozen;
- the render context/static-flag candidate, filter seam, ICU parser
  (`message-format-leaf` is the sibling first slice), output path plan,
  attachment ledger, input registry, dead report model fields or other B-057
  items; B-073 verification work; B-091, B-092, B-020, B-023, B-024 or B-100;
- a new dependency, a public export, a version bump, changelog entry, tag,
  stage or publish.

## Capabilities

No spec delta: the change is an internal, byte-identical seam, so
`skip_specs` is set, accepted by the coordinator per
`docs/agents/internal-seam-template.md` and the archived
`2026-11-26-report-pipeline-seam`, `2026-11-28-status-vocabulary`,
`2026-11-28-report-view-split`, `2026-11-28-sidecar-reader` and
`2026-11-29-path-identity` precedents. Acceptance criteria AC1-AC8 live in
`design.md` and are exercised by the tests named in `tasks.md`.

## Impact

- Public API: unchanged. `src/index.ts`, `src/render/html.ts`,
  `src/render/chunks.ts` and the remaining renderer views are untouched;
  `dist/index.d.ts` and public declaration hashes stay byte-identical.
- Output bytes: unchanged and pinned. All report characterization hashes,
  both goldens, report parity SHA `eba3e404…`, summary, CI, email, history,
  manifest, capabilities, help and version bytes stay identical; the client
  script (17,487 B / `fb906f80…`), baseline script, CSS and catalogs stay
  untouched.
- Package: one new internal declaration `dist/render/feature-layout.d.ts`;
  `dist/render/scenarios.d.ts` keeps its exported signatures and stays
  byte-identical. Re-measure at the implementation base: single-slice from
  the current baseline is 90/106/83/87 → 91/107/84/88 (declarations 83 → 84,
  `.d.ts` 82 → 83; non-map dist 87 → 88); after `message-format-leaf` lands
  first, expected 91/107/84/88 → 92/108/85/89 (declarations 84 → 85,
  `.d.ts` 83 → 84; non-map dist 88 → 89). The build-parity re-record is part
  of this change's approval and uses the approved npm path only with the
  baseline label preserving `0.9.0`/`2b57000` lineage tokens.
- Pinned tests: the approved parity-pin files `test/tooling/build-parity.test.ts`,
  `test/fixtures/build/parity.json`,
  `test/report/display-uri-hardening-s9.test.ts` (line-neutral within its
  2,069-line pin) and `test/pdf/pdf-size-warning-api.test.ts` change only
  their measured count/manifest/ceiling pins; no assertion is weakened,
  skipped or deleted.
- Bundles: `dist/cli.js` and `dist/index.js` each carry one moved copy of the
  layout code (expected near-flat or small plumbing growth, with possible
  tsdown/bundler rename-cascade shifts);
  `dist/compat/cucumber-html-reporter.js` (which externalizes `../index.js`,
  pinned at `test/tooling/build-parity.test.ts:471-478`) and
  `dist/compat/cucumber-html-reporter.cjs` are expected byte-identical. There
  is no unconditional ceilings promise: if all measured JS bundles are
  byte-identical, existing baselines/ceilings keep their numbers; if any
  shifts, re-baseline only through the approved parity path, diagnose and
  record the old→new delta (±500 B diagnostic, above 2 % stop) and update the
  pinned expectations consistently.
- DROP-IN: coordinator accepted the no-host-row exception for this
  byte-identical renderer seam (all observable output bytes stay identical;
  no input adapter, report-shell markup/CSS, print, PDF, email or
  compatibility-shim behavior changes). The byte-identity reason will be
  recorded in `openspec/changes/feature-layout-planner/gate-evidence.md`; the
  fallback if revoked is the full five-row host matrix, because this renderer
  seam affects every host report.
