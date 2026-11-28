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

## Implementation record, 2026-11-28

Slices, each byte-verified and pushed before the next: Red pin `ab737e4`,
`steps.ts` `af6d7c9`, `scenarios.ts` `9174b8c`, `incident.ts` `33607ef`.
`src/render/report.ts` measured 1,076 -> 119 `split('\n')` lines;
`steps.ts` 150, `scenarios.ts` 702, `incident.ts` 156. The per-slice
line-multiset proof against the pre-slice tree shows `steps.ts` and
`scenarios.ts` add only import lines; `incident.ts` adds import lines
plus one formatter reflow of the `selectIncident` declaration line (the
added `export` keyword pushes it past the print width, so oxfmt wraps
the parameter list; the signature tokens are unchanged). No moved
function body or template literal was edited.

Gate numbers:

- `npm run check` green in a single run: i18n catalog check, typecheck
  (both projects), oxlint, knip, oxfmt, build, coverage 2,212 passed |
  11 skipped. A first run had eight `TestTimeoutError` failures under
  the 109-worker coverage load (history and size-diagnostics files,
  untouched by this change); the full coverage suite passed on
  immediate re-run and in the recorded green run.
- Byte suites green at every slice and at the end: characterisation +
  goldens + incident-html 22/22, `render-incident` 38/38,
  `render-modules` 31/31 (module set 15, trigger pin 119 < 801); zero
  snapshots updated, no golden or hash regenerated, no fixture changed.
- `npm run package:check` green: publint `--strict` and attw pass,
  97 tarball entries.
- Bundle deltas (AC5), measured against the same-tree baseline build:
  `dist/index.js` 378,487 -> 378,566 B (+79 B, +0.021 %);
  `dist/cli.js` 428,620 -> 428,699 B (+79 B, +0.018 %). Both inside the
  |Δ| ≤ 500 B range; the 2 % PCA hard stop is not reached, so no PCA
  run is triggered.
- Declaration proofs (AC5/AC6): `dist/index.d.ts` byte-identical
  (sha256 24f07109c7beb01f1e9b7a70672d7602a783dc4b5177dc783063036aaf902f66);
  `dist/render/report.d.ts` byte-identical (sha256
  4d434346084648660382f9e5c005de26d1f423233f5d225539e188c64cfedccb);
  tarball 94 -> 97 entries, gaining exactly `dist/render/steps.d.ts`,
  `dist/render/scenarios.d.ts` and `dist/render/incident.d.ts`.
- Browser gate (task 4.3): `npm run test:e2e` green on Chromium,
  Firefox and WebKit — 518 passed, 10 skipped, 2.2 m at the standard
  viewport matrix. No DROP-IN host row: output bytes are identical and
  no input adapter, entry point or output byte changed (the
  `2026-11-28-status-vocabulary` precedent for byte-identical internal
  seams).

Docs (task 4.4): `docs/ARCHITECTURE.md` renderer module map and peer
sentence, `DESIGN.md` Renderer modules list and peer note;
`GLOSSARY.md` unchanged.

## Reviewer set (task 5.1), 2026-11-28

SCR, CR, DAR and STR ran blind, read-only and in parallel over
`6b62ea5..ad7812d`; each re-verified the load-bearing claims with its
own commands, treating this record as claims, not evidence. All four
verdicts PASS with no blocker, so no fixer pass was required; every
non-blocking finding is folded or recorded below.

- **SCR — PASS.** AC1-AC8 re-verified, including a red-state
  reproduction on the pre-split tree (5 failed / 26 passed, exactly the
  recorded failures), mutation checks that the suite has teeth (padding
  report.ts to 819 lines fails the pin; an unmapped file and a
  layer-violating import each fail their case), and a partition proof
  that every moved block is byte-for-byte at its recorded old range
  with forward and reverse coverage complete. The disclosed
  `selectIncident` print-width reflow is judged within AC2/AC3 (same
  tokens, body untouched). Notes: the pre-change bundle baselines and
  the 94-to-97 tarball count are the coordinator's own pre-change
  measurements (taken on the unmodified tree before the Red worker
  started); `scenarios.ts` at 702 lines is the disclosed residue with
  its recorded trigger.
- **CR — PASS.** All 41 old top-level declarations moved exactly once
  (38 byte-identical, 7 modulo the added `export` keyword, 1 the
  disclosed reflow); typecheck of both projects, knip, oxlint, oxfmt
  and the 91/91 byte proof re-run green; the moved module-level
  constants are pure literals, so no import-order or initialisation
  hazard hides behind the byte identity. Two no-action observations
  (the repo documents no import-order rule; the reflow is disclosed).
- **DAR — PASS.** Both docs sections match the code, every checkable
  gate number matches measured reality, and commit prefix, reference
  and trailer rules hold; out-of-scope compliance confirmed. Five
  non-blocking findings: the stale `scenarioBody` wording and the
  agent-workflow reading list are folded in the handover commit; the
  `design.md` edge overstatement is folded; the pre-existing missing
  `baseline.ts` bullet becomes B-083; the handover reminders (tick
  tasks.md, append the B-057 slice record) are followed.
- **STR — PASS.** All 27 render modules' import edges re-enumerated by
  hand: the renumbering breaks no pre-existing edge, no same-layer
  edge, no cycle. The no-new-direct-unit-tests judgement re-endorsed
  suite by suite, every moved path named to a suite that asserts its
  bytes. The 801 pin judged healthy: it fires the next extraction
  decision instead of inviting compaction. Findings: the false
  `tasks.md` cross-reference in design.md is folded; the pin's
  below-trigger headroom is the standing decision's own semantics (the
  B-079 lesson), recorded, no action; the pre-existing byte-suite
  overlap becomes B-084.

Folded in the handover commit: design.md's Test-migration
cross-reference (STR), the stale `scenarioBody` symbol and the
agent-workflow reading list (DAR), and the "all new modules import
format/types" overstatement (DAR). Recorded as decisions: the pin
headroom (no action — the recorded trigger's own semantics), and
B-083/B-084 for the two out-of-scope findings. The change awaits the
user's archive approval; workers never close, archive or publish.
