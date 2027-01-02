# Proposal

## Why

`src/render/scenarios.ts` is 713 lines, above the 600-line source soft budget
and the largest hand-written server render module outside the browser client.
`renderFeature` (`src/render/scenarios.ts:571-713`) mixes two concerns in one
function: pure row/rule layout calculation and final HTML markup. It builds
the outline groups, row sort, rule blocks, top-level ordering and `idIndex`
(lines 590-687) and then interpolates all the feature markup (lines 688-713)
in the same scope.

That layout is currently observable only through rendered strings. The
feature-row ordering, outline grouping, rule-block membership, rule-block
status/order and shared anchor index cannot be tested without HTML, and a
reader cannot tell from the interface which parts are layout policy and which
are markup. The 2026-11 architecture review lists the feature layout planner
as a standalone candidate (`docs/research/architecture-2026-11.md` §3.7); the
report-view split (`2026-11-28-report-view-split`) split `report.ts` into
`scenarios.ts`/`steps.ts`/`incident.ts` but deliberately left this planner
inside `scenarios.ts`.

This slice extracts the pure layout plan behind one function and keeps all
markup in `scenarios.ts`. It is a `skip_specs` internal seam with zero
observable byte change: every report, summary, CLI, email, PDF, history and
client byte stays identical.

No remote tracking issue exists for this slice; the tracker is the local
backlog row B-057 and the audit note
`docs/research/architecture-2027-01.md`. If an issue is opened for this work,
one independent IR (Issue Review) runs before it is posted.

## What Changes

- Add `src/render/feature-layout.ts`: one pure internal module exporting
  `planFeature(feature, scenarios)` and its layout types. It owns the outline
  grouping, examples ordering, status ordering, rule-block aggregation and
  `idIndex` calculation moved verbatim from `renderFeature`.
- `src/render/scenarios.ts` imports the planner, deletes its private layout
  interfaces and computation, and keeps only feature markup, feature
  summary/shape, item/rule rendering and scenario detail rendering. The
  module drops below the 600-line soft budget (expected ~595 lines);
  `renderFeature` and the other exported functions keep their names and
  signatures.
- Fold the small leaf-import cleanup in the touched file: `scenarios.ts`
  imports `displayUri` from `../display-path.js` instead of re-exporting it
  through `../summary.js`.
- Add `test/render/feature-layout.test.ts`: pure layout tests for id
  stability, outline/rule grouping, example order, status/order sorting,
  rule-block status and order, empty input and input non-mutation.
- Extend the structural tests deliberately: `test/render/render-modules.test.ts`
  adds the planner layer, renumbers the lower layers and pins `scenarios.ts`
  below the 600-line soft budget; `test/tooling/module-layout.test.ts` adds
  `feature-layout.ts` to the exact render module set.
- Update the renderer module map in `docs/ARCHITECTURE.md` and `DESIGN.md`.

Out of scope, deliberately:

- any markup, class, ARIA, CSS, client-script, catalog, option or behavior
  change; any regenerated golden, characterization hash, report hash or
  fixture;
- the render context/static-flag candidate, filter seam, ICU parser, output
  path plan, attachment ledger, input registry, dead report model fields or
  other B-057 items; B-073 verification work; B-091, B-092, B-020, B-023,
  B-024 or B-100;
- a new dependency, a public export, a version bump, changelog entry, tag,
  stage or publish.

## Capabilities

No spec delta: the change is an internal, byte-identical seam, so
`skip_specs` is set, following the archived
`2026-11-26-report-pipeline-seam`, `2026-11-28-status-vocabulary`,
`2026-11-28-report-view-split`, `2026-11-28-sidecar-reader` and
`2026-11-29-path-identity` precedents. Acceptance criteria AC1-AC8 live in
`design.md` and are exercised by the tests named in `tasks.md`.

## Impact

- Public API: unchanged. `src/index.ts`, `src/render/html.ts`,
  `src/render/chunks.ts` and the remaining renderer views are untouched;
  `dist/index.d.ts` and public declaration hashes stay byte-identical.
- Output bytes: unchanged and pinned. All report characterization hashes,
  both goldens, report parity SHA, summary, CI, email, history, manifest,
  capabilities, help and version bytes stay identical; the client script
  (17,487 B / `fb906f80…`), baseline script, CSS and catalogs stay untouched.
- Package: one new internal declaration `dist/render/feature-layout.d.ts`;
  tarball entries 106 → 107, dist entries 90 → 91, declarations 83 → 84
  (87 → 88 non-map dist entries). The build-parity fixture and its counts and
  manifest hash are re-recorded as an approved build-contract change.
  `dist/render/scenarios.d.ts` keeps its exported signatures; only the new
  declaration and the manifest hash change.
- Bundles: `dist/cli.js` and `dist/index.js` carry the moved layout code;
  expected near-flat with possible esbuild rename-cascade shifts; the compat
  bundle is expected near-flat. Per-bundle ±500 B is the diagnostic trigger;
  above 2 % is a hard stop. Existing ceilings apply (527,653 / 450,063 /
  19,136 / 306 B).
- Test surface: one new pure test file; two structural pins and the
  build-parity pins updated deliberately; no existing render, model, CLI,
  email, PDF, history or e2e expectation changes.
