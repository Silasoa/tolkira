# Tasks — sidecar reader

## 1. Contract and pre-implementation review

- [x] 1.1 Finish the change contract: `proposal.md`, this file and
  `design.md`, including AC1-AC9, the policy table, the duplication
  ledger with exact line ranges, the probe-verified six-case matrix and
  the stop conditions.
- [x] 1.2 Run PIR and DXR in parallel before any production code. PIR
  checks parity and vision: no user-visible change is claimed, no parity
  work is promised, the scope names the out-of-scope surface (caps,
  policies, CLI, b1/b2 done, b4, B-078, the input loader, B-081/B-082,
  the compat sidecar), and the change absorbs none of the other deferred
  duplications. DXR checks the developer and integrator view: the
  call-site sketches compile against the real signatures and error
  classes, the line ranges and ledger are exact at HEAD, the six-case
  coverage map matches the named suites, the knip/bundle/package claims
  are coherent with the build, and the Red plan is actually red on the
  unmodified tree.
- [x] 1.3 Fold every PIR/DXR blocker into the contract before
  implementation; record the verdicts in `gate.md`.

## 2. TDD-Red

- [x] 2.1 Write `test/sidecar-reader.test.ts` only: the structural pin
  (`src/sidecar.ts` exists; `src/baseline.ts` and `src/history.ts`
  import `./sidecar.js`) and the six-case table over `readBaseline` and
  `readHistory` (direct calls), reusing `baselineOfSize` from
  `test/baseline-helpers.ts` and the `symlinkSupported` probe pattern
  from `test/baseline-reader.test.ts`. No existing test file is touched.
- [x] 2.2 Record the red state: on the unmodified tree exactly the
  structural pin fails while every six-case row passes against today's
  readers; append the numbers to `gate.md`. No existing assertion is
  deleted, skipped or loosened.
- [x] 2.3 Confirm the net: `test/baseline-reader.test.ts`,
  `test/history.test.ts`, `test/history-window.test.ts`,
  `test/cli-baseline.test.ts`, `test/cli-history.test.ts` and
  `test/cli-history-window.test.ts` green on the unmodified tree; note
  the runtime. These suites are the regression proof for every slice.

## 3. Implementation (one slice, green and committed)

- [x] 3.1 Extract `src/sidecar.ts`: move the bounded-read loop, the
  `open`/handle-stat/regular-file/cap flow, the two decodes and the
  one-BOM strip with their comments; export exactly `readCappedText`,
  `RejectSidecar`, `SidecarDecoding` and `ReadCappedTextOptions`; move
  `excerpt` to `src/text.ts`. Rewire `readText` in `baseline.ts` (keep
  the pre-open stat) and `readSidecar` in `history.ts` (keep the ENOENT
  catch) per the design sketches. No other file changes.
  (AC8 knip deviation, commit `5f22f4d`, `gate.md`: `RejectSidecar` and
  `SidecarDecoding` stay module-private; re-exporting breaks the knip gate.)
- [x] 3.2 Make Red green without deleting, skipping or loosening an
  assertion; verify with `git diff -M` that moved blocks show no
  intra-block edit beyond import lines; full unit suite green; commit.

## 4. Proofs and docs

- [x] 4.1 Behaviour proof (AC1-AC3): full unit suite plus the contract
  file; zero snapshots updated; spot-check the AC1 message table against
  CLI output for the missing and directory cases (the design's probe
  commands).
- [x] 4.2 Byte and package proofs (AC4/AC6/AC7): `npm run check` green at
  the existing coverage thresholds; `npm run package:check`;
  `dist/index.d.ts` byte-identical (record the hash comparison); measure
  and record the `dist/index.js` and `dist/cli.js` deltas against the
  |Δ| ≤ 500 B range; confirm the tarball 97 → 98 entries gaining exactly
  `dist/sidecar.d.ts`; record all numbers in `gate.md`.
- [x] 4.3 Browser gate: not a report-level change — no render, markup,
  CSS or client byte is touched — so the required gate is
  `npm run hygiene` + `npm run check` (AGENTS.md). Run the two
  sidecar-adjacent specs, `test/e2e/trends.spec.ts` and
  `test/e2e/baseline.spec.ts`, as a targeted confirmation; a full e2e run
  is the coordinator's call if a reviewer disputes the classification.
  No DROP-IN host row: no input adapter, report shell, print/PDF/email
  or compatibility-shim change — the `2026-11-28-status-vocabulary` and
  `2026-11-28-report-view-split` precedents for byte-identical internal
  seams; if a reviewer disputes this, it is a blocker to fold, not an
  assumption.
- [x] 4.4 Docs (AC9): one sentence each in the `src/baseline` and
  `src/history` sections of `docs/ARCHITECTURE.md` naming the shared
  leaf; `GLOSSARY.md` and `DESIGN.md` stay unchanged.

## 5. Review and handover

- [ ] 5.1 Run the reviewer set (SCR, CR, DAR, STR; PCA additionally if a
  bundle delta leaves the AC6 range or the change counter reaches
  three), fix findings through a separate fixer, re-run the gate.
- [ ] 5.2 Run `npm run hygiene` before every commit; one logical change
  per commit with a conventional prefix and the change reference.
- [ ] 5.3 Handover: the user approves archive; workers never close,
  archive or publish.

## Stop conditions

- Any error message differs from the AC1 texts → stop, diagnose, never
  adjust a test to match new output.
- Any cap value, cap message or decode behaviour drifts.
- `dist/index.d.ts` differs or a public export changes.
- A moved helper needs a body edit beyond import lines → re-open the
  design.
- The contract test can only pass by loosening an existing assertion.
- Any `src/cli/` file appears in the diff.
- A bundle delta outside the |Δ| ≤ 500 B range → diagnose before
  continuing; above 2 % → stop.
