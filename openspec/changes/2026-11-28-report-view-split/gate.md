# Gate

## Pre-implementation review (PIR + DXR), 2026-11-28

Both reviewers ran before any production code, per tasks 1.2-1.3, and
verified the contract's claims against the actual files (read-only).

### PIR (parity/vision) — PASS

No blockers. Verified: the change promises byte identity only; the AC1
proof surface exists (characterisation suite, both goldens, incident HTML
suite); the scope is exactly audit plan row b2 and touches none of b1
(recorded done), b3, b4, B-081 or the deferred render-context candidate;
the edge-case matrix branches are covered by named existing suites
(run hooks, empty/featureless runs, pending-incident lead, de locale,
earlier-attempt cap, parameter fallback); the compat shim and CLI are
unreachable (sole importer `html.ts:13`; no test imports `render/report.js`);
the stop conditions are observable, not aspirational.

Non-blocking improvements, folded into the contract:

1. Task 2.1's "update the peer comment" pointed at a comment that does not
   exist in `test/render-modules.test.ts`; the peer sentences live in
   `docs/ARCHITECTURE.md`/`DESIGN.md` and are covered by task 4.4. Folded in
   task 2.1, the design's layer-map section and its test-migration section.
2. The `scenarios.ts` import inventory omitted `MessageKey` (`./i18n.js`,
   types `SKIP_REASON_KEYS`). Folded.
3. "ten further `format.js` helpers" was eleven. Folded with the list named.
4. The B-057 citation is now worded as "the standing decision recorded under
   the B-057 umbrella row" (the bullet itself is undated and unnumbered;
   the substance matched exactly). Folded in `proposal.md`.

### DXR (developer experience / refactor feasibility) — BLOCKED, blockers folded, now PASS

Every structural claim was verified true: all line ranges exact; the steps
and incident import lists complete; the leads confirmed dual-use
(`report.ts:275`/`report.ts:357`) and `renderIncident`→`renderScenarioDetail`
(`report.ts:414`) confirmed; `scenarioTags`→`compareText` confirmed; the
layer renumbering safe against every real import list (no layer-2 module
imports attachments/baseline today; every existing edge keeps
`from < to`; module set 12 → 15; no cycle); knip needs no config change
(`Incident` is a type used in exported signatures — not reported unused; the
project emits declarations); package claims coherent; precedent numbers
match (+0.301 % pipeline seam, −0.153 % status vocabulary; `dist/index.js`
on disk is 378,487 B); `tooling-config.test.ts` pins nothing on
`report.ts`.

Blockers, folded into the contract:

1. The change directory lacked `.openspec.yaml`, so
   `openspec validate 2026-11-28-report-view-split` failed ("must have at
   least one delta … set `skip_specs: true`"). Added per the two precedents:
   `schema: spec-driven`, `created: 2026-11-28`, `skip_specs: true`.
2. Import-list errors in `design.md`: `scenarios.ts` omitted `MessageKey`
   (also PIR finding 2); the kept-`report.ts` list included
   `OrderedFeature`, which no kept code names (`orderFeatures`' return is
   inferred) — a guaranteed typecheck failure under `noUnusedLocals`;
   "five functions" from the new modules is four (`renderRunHooks`,
   `renderFeature`, `selectIncident`, `renderIncident`). All three corrected.
3. AC6 claimed `dist/render/report.d.ts` "shrinks to the shell exports" —
   false: declaration emit contains only exported symbols, and `report.ts`
   exports exactly `renderReportView`, so the file is already shell-only and
   stays byte-identical. Corrected in `design.md` AC6 and `proposal.md`
   Impact; the observable claim (tarball 94 → 97 entries, exactly the three
   new `dist/render/*.d.ts`) is unaffected.

Non-blocking improvements, folded: the peer-comment mislocation (shared with
PIR finding 1); the `dist/cli.js` denominator corrected to the on-disk
428,620 B with re-measurement at gate time (AC5); the line-count convention
recorded below.

### Conventions and residual risk

- **Line counting:** the 1,076 figure is the audited number and matches the
  proposed pin's own convention (`source('report').split('\n').length`
  counts 1,076 today — the same convention as the existing `html.ts` cap);
  `Get-Content` counts 1,075 newline-terminated lines. The pin has ~275
  lines of headroom over the achieved ~130, so the convention question
  cannot change any verdict.
- **One implementation-time measurement:** the |Δ| ≤ 500 B bundle range
  assumes esbuild reorders but does not rewrite the moved declarations;
  plausible for a pure move, provable only at implementation. Task 4.2
  measures it; the 2 % PCA trigger is the stop condition.
- PIR noted the byte suites' current green state is taken from the recorded
  2026-11-28 gate, not re-executed (read-only reviews). Task 2.3 requires
  exactly that baseline run before the Red worker starts.

Open for implementation: no blocker remains. Both verdicts PASS after
folding. No production code has been written; the change awaits user
approval of the spec.

## TDD-Red (tasks 2.1-2.3), 2026-11-28

`test/render-modules.test.ts` now pins the target state: the layer map
covers 15 modules (`incident: 2`, `scenarios: 3`, `steps: 4`, with
`attachments`/`baseline` renumbered to 5, `format` to 6 and `types` to
7), and a new trigger pin requires `report.ts` to stay below 801
`split('\n')` lines. The suite is red on the production-unmodified tree,
exactly as intended: the module-set assertion fails because
`incident.ts`, `scenarios.ts` and `steps.ts` do not exist yet (12 actual
modules against 15 expected), the three new `it.each` import cases fail
on the same missing files (ENOENT from `source()`), and the trigger pin
fails at the audited 1,076 lines. The remaining 26 of 31 tests stay
green. No existing assertion was deleted, skipped, loosened or reworded,
and the file's own comments (the layering rule and the foundation set)
are untouched; only the `layers` record and the new pin block changed.

The baseline byte-harness run before Red was green: 22 tests across
`test/render-characterization.test.ts`, `test/render-golden.test.ts` and
`test/render-incident-html.test.ts` in 359 ms vitest duration, plus
`test/render-modules.test.ts` at 27/27 in 154 ms. Only two files changed
for this record: `test/render-modules.test.ts` and this gate.md entry.
No production code was written, and nothing was committed.
