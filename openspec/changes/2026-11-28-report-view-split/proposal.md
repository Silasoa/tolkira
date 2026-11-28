# Proposal

## Why

`src/render/report.ts` has crossed its own recorded size trigger. The
standing decision recorded under the B-057 umbrella row of
`docs/BACKLOG.md` (the 2026-11-26 scope decision) is to keep `report.ts`
under about 800 lines and to extract `scenarios.ts`/`steps.ts` when it
exceeds that.
The 2026-11-27 incident review grew the module from 839 to 1,076 lines
(measured at `96a9475`; HEAD `692bf5a`), and the repository-layout audit
(`docs/research/repo-layout-audit-2026-11.md` §1.3, §3.1, plan row b2) names it
the only module that both passed its trigger and mixes template with layout
logic: one file owns the report header, toolbar, incident panel and selector,
feature rows, scenarios, steps, hooks and the shell assembly.

The cost is concrete: a step-rendering change, an incident-panel change and a
shell change all land in the same 1,076-line file, every helper is visible to
every concern, and the module cannot be read as one responsibility. The
incubator layer test (`test/render-modules.test.ts`) pins the renderer layer
map, so the extraction must also extend that map deliberately rather than let
it drift.

This is the report-view split step of the deferred B-057 set (audit plan row
b2). It is an internal refactor with **no externally visible change**: every
report byte, the public API and all CLI-observable output stay identical.

No remote tracking issue is open for this slice; the tracker is the local
backlog row B-057 and the audit's plan row b2. If an issue is opened for this
work, one independent IR (Issue Review) runs before it is posted.

## What Changes

- Add `src/render/steps.ts`: the step/hook leaf renderers (diagnostics, step
  parameter highlighting, step, hook and run-hook sections) move there behind a
  three-function interface.
- Add `src/render/scenarios.ts`: the feature-row tree (backgrounds, rule
  blocks, outlines, examples, scenario rows, the shared scenario detail body,
  feature chrome and search text) moves there behind a one-function interface
  plus the shared detail builder.
- Add `src/render/incident.ts`: the incident panel (lead selection, cause
  classification, summary) moves there behind a two-function interface,
  including the `INCIDENT_STATUSES` product decision.
- `src/render/report.ts` keeps the report header, toolbar, metadata line and
  `renderReportView` shell assembly, imports the three new modules, and lands
  under the ~800-line trigger (expected ~130 lines).
- `renderReportView`'s export and signature are unchanged; `src/render/html.ts`
  is not touched.
- Extend `test/render-modules.test.ts`: the layer map gains the three modules
  (with the renumbering that keeps strictly-lower imports honest), and the
  recorded 800-line trigger is pinned as an assertion so the decision becomes
  mechanical, not prose.
- Update `docs/ARCHITECTURE.md` and `DESIGN.md` renderer module maps.

Out of scope: any markup, CSS, class-name, ARIA or client-script change; any
behaviour change in the incident panel, feature ordering, or step/hook
rendering; regenerating any golden or characterisation hash; the further split
of `scenarios.ts` (recorded trigger below); B-081 (`STATUS_CLASSES` retyping);
the deferred render-context/one-context-object candidate; status vocabulary
further work; sidecar reader (b3); path identity (b4); the B-056 performance
work; a version bump, changelog entry, tag, stage or publish.

## Capabilities

No spec delta: the change is internal and byte-identical, `skip_specs` is set,
following the `2026-11-26-report-pipeline-seam` and
`2026-11-28-status-vocabulary` precedents for byte-identical internal seams.
The acceptance criteria are AC1-AC8 in `design.md` and are exercised by the
tests named in `tasks.md`.

## Impact

- Public API: unchanged. `renderReportView` keeps its name and signature;
  `src/index.ts` and `src/render/html.ts` are untouched;
  `dist/index.d.ts` must stay byte-identical.
- Output bytes: unchanged and proven. The existing characterisation hashes,
  both HTML goldens, the incident HTML suite and the full render suites are
  the proof; nothing is regenerated.
- Bundle: `dist/index.js` and `dist/cli.js` change only by the moved
  declarations; the expected range is stated and measured in `design.md`
  (AC5) and recorded in `gate.md`.
- Package contents: only as required — the tarball gains exactly the three
  internal declaration files `dist/render/steps.d.ts`,
  `dist/render/scenarios.d.ts` and `dist/render/incident.d.ts`
  (94 → 97 entries); `dist/render/report.d.ts` is already shell-only and
  stays byte-identical (AC6).
- Test surface: `test/render-modules.test.ts` is the only edited test file
  (layer map extension, renumbering and the new size pin — no assertion is
  loosened); every other suite runs unmodified.
- Docs: `docs/ARCHITECTURE.md` and `DESIGN.md` renderer maps;
  `GLOSSARY.md` needs no change (it names product terms, not file internals).
