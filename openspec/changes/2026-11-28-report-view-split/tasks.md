# Tasks — report view split

## 1. Contract and pre-implementation review

- [ ] 1.1 Finish the change contract: `proposal.md`, this file and
  `design.md`, including AC1-AC8, the module map with exact boundaries and
  line ranges, the layer-map extension proof and the stop conditions.
- [ ] 1.2 Run PIR and DXR in parallel before any production code. PIR checks
  parity and vision: no user-visible change is claimed, no parity work is
  promised, the scope names the out-of-scope surface (markup, CSS,
  client script, B-081, the render-context candidate), and the change does
  not absorb b3/b4. DXR checks the developer and integrator view: the
  per-module import lists are verified against the real file, the layer-map
  renumbering breaks no existing edge, the bundle/package claims in AC5/AC6
  are coherent with the build (`tsconfig.build.json` per-file declarations,
  esbuild single-file bundles), and the migration is a mechanical move with
  no body edits.
- [ ] 1.3 Fold every PIR/DXR blocker into `proposal.md`/`design.md` before
  implementation; record the verdicts in `gate.md`.

## 2. TDD-Red

- [ ] 2.1 Extend `test/render-modules.test.ts` only: add `incident: 2`,
  `scenarios: 3`, `steps: 4`, renumber `attachments`/`baseline` to 5,
  `format` to 6, `types` to 7, and add the `report.ts` trigger pin
  (`< 801` lines). The file's own comments (the rule and the foundation
  set) stay as they are; the peer sentences live in the docs (task 4.4).
  No other test file is touched.
- [ ] 2.2 Record the red state: the module-set assertion fails (three files
  missing) and the trigger pin fails (1,076 lines). No existing assertion
  is deleted, skipped or loosened; the strictly-lower and foundation
  invariants keep their exact semantics.
- [ ] 2.3 Confirm the byte harness is the safety net: run
  `test/render-characterization.test.ts`, `test/render-golden.test.ts`,
  `test/render-incident-html.test.ts` green on the unmodified tree and note
  the runtime; these suites are the regression proof for every slice.

## 3. Implementation (one module per slice, each green and committed)

- [ ] 3.1 Extract `src/render/steps.ts`: move
  `renderDiagnostic`/`renderStepText`/`renderStep`/`renderHook`/
  `renderRunHooks` with their imports; export exactly
  `renderStep`/`renderHook`/`renderRunHooks`; `report.ts` imports them.
  Byte suites green; commit.
- [ ] 3.2 Extract `src/render/scenarios.ts`: move the row-tree functions,
  `RenderItem`/`RuleBlock`, `SEARCH_MESSAGE_LIMIT`, `SKIP_REASON_KEYS`,
  `UNDEFINED_LEAD`/`AMBIGUOUS_LEAD`; export exactly `renderFeature`,
  `renderScenarioDetail` and the two leads; `report.ts` imports
  `renderFeature` (the incident block may import the detail builder
  in-module until slice 3.3). Byte suites green; commit.
- [ ] 3.3 Extract `src/render/incident.ts`: move `Incident`,
  `selectIncident`, `IncidentCause`, `firstLine`, `incidentCause`,
  `incidentSummary`, `renderIncident` and `INCIDENT_STATUSES`; `report.ts`
  imports `selectIncident`/`renderIncident`, `incident.ts` imports
  `renderScenarioDetail` and the leads from `scenarios.js`. `report.ts` is
  now the ~130-line shell; the trigger pin and module-set test go green.
  Byte suites green; commit.
- [ ] 3.4 Make Red green without deleting, skipping or loosening an
  assertion; every moved function body is byte-identical (verify with
  `git diff -M` on each slice — moved blocks must show no intra-block edit).

## 4. Proofs, browser and docs

- [ ] 4.1 Byte-identity proof (AC1): full unit suite plus the characterisation
  suites from task 2.3; `npm run check` green at the existing coverage
  thresholds; no golden or hash regenerated.
- [ ] 4.2 Bundle and package proofs (AC5/AC6): `npm run package:check`;
  `dist/index.d.ts` byte-identical (record the hash comparison); measure
  and record the `dist/index.js` and `dist/cli.js` deltas against the
  AC5 range; confirm the tarball entry count 94 → 97 with exactly the three
  new `dist/render/*.d.ts`; record all numbers in `gate.md`.
- [ ] 4.3 Browser gate (report-level change): `npm run test:e2e` green on
  Chromium, Firefox and WebKit at the standard viewport matrix. No DROP-IN
  host row: no input adapter, entry point or output byte changes — the
  `2026-11-28-status-vocabulary` precedent for byte-identical internal
  seams; if a reviewer disputes this, it is a blocker to fold, not an
  assumption.
- [ ] 4.4 Docs (AC8): update the renderer module map and peer sentence in
  `docs/ARCHITECTURE.md` and the Renderer modules section in `DESIGN.md`;
  `GLOSSARY.md` stays unchanged (product terms only).

## 5. Review and handover

- [ ] 5.1 Run the reviewer set (SCR, CR, DAR, STR; PCA additionally if the
  bundle delta leaves the AC5 range or the change counter reaches three),
  fix findings through a separate fixer, re-run the gate.
- [ ] 5.2 Run `npm run hygiene` before every commit; one logical change per
  commit with a conventional prefix and the change reference.
- [ ] 5.3 Handover: the user approves archive; workers never close, archive
  or publish.

## Stop conditions

- Any output byte, hash or golden differs → stop, diagnose, do not
  regenerate.
- `dist/index.d.ts` differs or a public export changes.
- A moved function needs a body or signature edit to compile → the seam is
  wrong, re-open the design.
- A bundle delta outside the AC5 range → stop and diagnose before continuing.
- `report.ts` can only get under the trigger by compacting rather than
  moving a concern → stop, re-open the design (the B-079 lesson).
