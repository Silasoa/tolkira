# Tasks — path identity

Estimate: 6-8 h total (TDD-Red ≈ 2 h, implementer ≈ 2 h, proofs/docs ≈ 2-3 h,
fixer ≈ 1-2 h), two workers, no new dependency, no fixture.

## 1. Contract and pre-implementation review

- [x] 1.1 Finish the change contract: `proposal.md`, this file and
  `design.md`, including AC1-AC9, the four-site context with exact line
  ranges, the duplication ledger, the per-caller equivalence proof, the
  edge-case matrix (symlink, junction, case, dot-dot, missing target,
  sibling prefix, outside, equal) and the stop conditions.
- [ ] 1.2 Run PIR and DXR in parallel before any production code. PIR checks
  parity and vision: no user-visible change is claimed, no parity work is
  promised, the scope is exactly audit plan row b4 and absorbs none of B-058,
  B-065, B-078, B-079 or the deferred B-057 set, and the older §3.10
  "not a standalone drive-by" caution is answered by behaviour-freedom and
  proof, not by bundling. DXR checks the developer and integrator view: the
  call-site sketches compile against the real signatures, every cited line
  range and suite is exact at HEAD, the four imports and the mock surface are
  coherent with the build, the table's platform gating matches the CI matrix
  (Linux and Windows run `npm run check`; macOS runs browser/package only),
  and the Red plan is actually red on the unmodified tree.
- [ ] 1.3 Fold every PIR/DXR blocker into the contract before implementation;
  record the verdicts in `gate.md`.

## 2. TDD-Red

- [ ] 2.1 Write `test/path-identity.test.ts` only: the structural pin
  (`src/path-identity.ts` exists; `src/output.ts`, `src/cli/paths.ts`,
  `src/input/load.ts` and `src/input/playwright.ts` import it and declare none
  of the four bodies) and the edge-case table over `samePath`, `isInside`,
  `isContained` and `realPathOf` with platform-conditional expectations.
  Reuse the `tempDir` pattern and the junction/symlink probe pattern from
  `test/input-resolve-scan.test.ts:100-121` and
  `test/cli-plan-paths.test.ts:132-157`; no existing test file is touched.
- [ ] 2.2 Record the red state: on the unmodified tree exactly the structural
  pin fails while every behavioural row passes against today's helpers
  (through their importers); append the numbers to `gate.md`. No existing
  assertion is deleted, skipped or loosened.
- [ ] 2.3 Confirm the regression net green on the unmodified tree:
  `cli-plan-paths`, `playwright`, `input-resolve-scan`, `compat`,
  `compat-sidecar`, `compat-attachments`, `attachment`,
  `attachment-diagnostics`, `render-attachments`, all `cli-*` and
  `cli-equivalence`; note the runtime. These suites are the proof for AC2/AC4.

## 3. Implementation (one slice, green and committed)

- [ ] 3.1 Create `src/path-identity.ts`: move `foldCase`, `existingRealPath`,
  `canonicalPath` and `samePath` verbatim from `src/output.ts:35-73`; move
  `isInside` verbatim from `src/cli/paths.ts:5-14`; move the async resolver
  verbatim from `src/input/load.ts:46-52` as `realPathOf`; move the lexical
  predicate verbatim from `src/input/playwright.ts:614-622` as `isContained`.
  Export exactly the four functions; keep the three helpers module-private.
  No body edit beyond names; carry the existing comments.
- [ ] 3.2 Rewire the importers: `src/output.ts` (drop the block and the
  `realpathSync` import, import `samePath`), `src/cli/paths.ts` (drop the local
  `isInside`, import `samePath`/`isInside`), `src/cli/plan.ts` (split the
  `output.js` import), `src/compat/cucumber-html-reporter.ts` (same),
  `src/input/load.ts` (drop the local resolver and the `realpath` import, import
  `realPathOf`, rename the two call sites), `src/input/playwright.ts` (drop the
  local predicate, import `isContained`, rename the two call sites). No other
  file changes.
- [ ] 3.3 Make Red green without deleting, skipping or loosening an assertion;
  verify with `git diff -M` that the four moved blocks show no intra-block edit
  beyond import lines and the two renames; full unit suite green; commit.

## 4. Proofs and docs

- [ ] 4.1 Behaviour proof (AC2/AC4): full unit suite plus the regression net
  from 2.3; zero snapshots updated; no golden or fixture changed;
  `test/input-resolve-scan.test.ts` still proves resolution happens once;
  spot-check the CLI messages for a case variant, a symlinked parent and a
  dot-dot spelling (the design's probe commands) against the fresh build.
- [ ] 4.2 Byte and package proofs (AC6/AC7): `npm run check` green at the
  existing coverage thresholds; `npm run package:check`; `dist/index.d.ts`
  byte-identical (record the hash comparison); measure and record the
  `dist/index.js` and `dist/cli.js` deltas against the |Δ| ≤ 300 B / 500 B
  ranges; confirm the tarball 98 → 99 entries gaining exactly
  `dist/path-identity.d.ts` and `dist/output.d.ts` losing exactly the
  `samePath` declaration; record all numbers in `gate.md`.
- [ ] 4.3 Security and gate classification (AC5): prove the attachment boundary
  is unchanged (roots construction, `lstat` refusal, `realpath` check, handle
  read, caps, skip-reason order — all untouched, diff-visible); no new root,
  allowlist, option or default; B-058 stays open as is. No DROP-IN host row:
  the change touches `src/input/playwright.ts` and
  `src/compat/cucumber-html-reporter.ts` by **import-line rewiring only**, with
  no adapter, shim, root, cap or output behaviour change, so the fixture and
  adapter suites are the gate — record this as the written exception
  `docs/DROP-IN-VALIDATION.md` allows ("record in the change why the host rows
  were not run"). If a reviewer disputes the classification, rows 1
  (Seed-Test/compat) and 3 (Playwright) run before merge; that is a blocker to
  fold, not an assumption.
- [ ] 4.4 Docs (AC9): one short `src/path-identity` section in
  `docs/ARCHITECTURE.md`, one sentence in the `src/input/load` section (the
  resolver lives in the leaf) and a corrected CLI tree line for
  `src/cli/paths.ts` (collision/expressibility, not identity). `GLOSSARY.md`,
  `DESIGN.md`, `docs/PDF.md` and `docs/PLAYWRIGHT-JSON.md` stay unchanged.
- [ ] 4.5 Browser gate: not a report-level change — no render, markup, CSS or
  client byte is touched — so the required gate is `npm run hygiene` +
  `npm run check`. Run `test/e2e/incident.spec.ts` only if the coordinator
  wants a smoke confirmation; a full e2e run is the coordinator's call if a
  reviewer disputes the classification.

## 5. Review and handover

- [ ] 5.1 Run the reviewer set (SCR, CR, DAR, STR, plus SEC because the change
  touches path handling and the attachment boundary; PCA additionally if a
  bundle delta leaves the AC7 range or the change counter reaches three), fix
  findings through a separate fixer, re-run the gate.
- [ ] 5.2 Record the POSIX `..`-after-symlink divergence as backlog row B-089
  (next free ID) with the trigger "the next change that touches the CLI
  output-path policy or the attachment-root policy (B-058)", unless the
  coordinator chooses to keep it in `gate.md` only.
- [ ] 5.3 Run `npm run hygiene` before every commit; one logical change per
  commit with a conventional prefix and the change reference.
- [ ] 5.4 Handover: the user approves archive; workers never close, archive or
  publish. B-057 stays open (b1-b3 are done, b4 is this change).

## Stop conditions

- Any caller answer, message, exit code, skip reason, count or output byte
  differs → stop, diagnose, never adjust a test to match new output.
- A moved helper needs a body edit beyond imports or the caller-side rename →
  re-open the design.
- A fifth file-target identity copy appears, including a `samePath` re-export
  from `output.ts` → stop.
- `dist/index.d.ts` differs, a public export changes, or the `exports` map
  changes.
- The attachment roots, `lstat` refusal, cap values or skip-reason precedence
  move at all.
- Any `src/cli/{plan,args,execute,logo}.ts`, `src/cli.ts`,
  `src/input/{detect,legacy,messages,junit,files}.ts` or render file appears in
  the diff.
- The table test can only pass by loosening, skipping or deleting an existing
  assertion.
- A bundle delta outside the AC7 range → diagnose before continuing; above
  2 % → stop.
