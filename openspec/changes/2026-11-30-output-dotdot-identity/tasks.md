# Tasks â€” output identity through a `..` after a link

Estimate: 6-8 h total (TDD-Red â‰ˆ 2.5 h, implementer â‰ˆ 1.5 h, proofs/docs â‰ˆ 2 h,
fixer â‰ˆ 1 h), two workers, no new dependency, no fixture.

## 1. Contract and pre-implementation review

- [x] 1.1 Write the change contract: `proposal.md`, this file, `design.md`,
  `specs/cli-api/spec.md` and `README.md`, including the fired B-089 trigger,
  the call-site inventory, the OS-resolved decision and its rejected
  alternative, the `outputOverwritesInput` gate, the four changed table cells
  and the new out-link row, AC1-AC14, the B-058/default-scan proofs and the stop
  conditions.
- [x] 1.2 Run PIR and DXR in parallel, blind and read-only, over the proposal,
  design and delta. PIR checks parity/vision: the fix is the B-089 follow-up, no
  parity feature is promised, the first run and ordinary bytes stay untouched,
  and no B-058/B-065/B-087 scope rides along. DXR checks the developer and
  integrator view: every call site and the `outputOverwritesInput` gate compile
  against HEAD, the `isInside` leaf rule, the relative and drive-relative
  spelling, the table's platform key, the Windows probe, the spec delta and the
  test plan's Red state, the DROP-IN record and the docs.
- [x] 1.3 Fold every PIR/DXR blocker into the contract before implementation;
  record the verdicts and folds in `gate.md`. Tick 1.2/1.3 only when the closure
  round is recorded.

## 2. TDD-Red

- [x] 2.1 `test/path-identity.test.ts`: change only the four cases named in
  `design.md` ("Edge-case table change") and add the one out-link row: the two
  alias/`..` `samePath` rows and the alias/`..` `isInside` row become
  `process.platform === 'win32'` conditional; the alias-leaf `isInside` row
  flips to true and loses "not" in its name; the new
  `isInside(real, real/outlink/leaf)` row is false. Add `outside/` and
  `outlink -> outside` to the fixture. No other table line, helper or skip
  changes. Record the red state on Windows and note which cells are POSIX-only
  for Linux CI. â‰¤ 0.5 h.
- [x] 2.2 `test/cli-output-scan.test.ts`, B-089 describe: replace the POSIX
  keeper row with the rejection row (exit 2, `--out must not overwrite an input
  file`, input byte-identical, no report at either target); add the stale
  lexical previous-output variant (both files unchanged), the explicit input
  row, the `--ci-out` row with the target **equal to the real `run.ndjson`**,
  the `--pdf`/`--email`/`--history`/`--manifest` rows with a new target inside
  the scanned `real/`, the explicit `--ci-out` and `--pdf` variants with
  `real/run.ndjson` named explicitly and `alias/../run.ndjson` as the target, the
  POSIX peer row, the POSIX relative alias/`..` row, the logo row, the
  alias-leaf
  `--pdf` row on both platforms, the out-link `--email` allowed row on both
  platforms, the previous-output `--ci-out` byte row, the strengthened Windows
  row, the previous-output `--out` byte equality and the plain `nested/../`
  two-run byte row. After the CR/STR/SEC review, add the
  missing-intermediate `--out` row (both platforms), the
  missing-segment-before-link `--out` and `--pdf` rows (POSIX), and the
  missingâ†’linkâ†’`..` scanned/explicit/`--ci-out` rows (POSIX); the frozen table
  diff stays four cells plus the out-link row. Reuse `tempDir`, `cli`,
  `DIRECTORY_LINKS` and
  `generateReport`; no new helper beyond a small layout
  builder. â‰¤ 1.5 h.
- [x] 2.3 `test/cli-output-scan.test.ts`: add the direct `withoutWrittenOutputs`
  row with a **dynamic** import (like the writer-prefix row) and a `typeof`
  guard: a previous-output HTML is dropped, a real JSON input at an excluded
  path is kept, and a list with no previous output returns the same object. This
  is the keeper-branch pin after the CLI row becomes a rejection; the dynamic
  import keeps the file collectable at Red. â‰¤ 0.25 h.
- [x] 2.4 `test/compat.test.ts`: add the AC9 row (`jsonFile` in `real/`, output
  `alias/../report.json`; reject with `compat: output must not overwrite an
  input file`; input byte-identical). The row is POSIX-only with a visible skip
  and a local directory-link probe (`symlink` import); this is another probe
  copy, so B-087's note grows. The Windows split is covered by the CLI/table
  rows. â‰¤ 0.25 h.
- [x] 2.5 Record the red state and the regression net on the unmodified tree:
  the POSIX rejection rows fail (exit 0 with the input replaced for `--out`/
  `--ci-out`; exit 0 with a new output inside `real/` for `--email`,
  `--history`, `--manifest`; `--pdf` exits 1 without the engine
  or 0 with Chromium), the table's alias-leaf and out-link rows fail, the
  compat row writes over the input, the dynamic-import row fails with a
  `TypeError`, and the previous-output, Windows, plain-`..` and existing B-065
  rows are green. The POSIX rows skip on Windows: record the POSIX red via Linux
  CI/WSL, or state it is unobserved and confirmed Green on Linux CI. Run the
  suites named in `design.md`; paste the output in `gate.md`. â‰¤ 0.5 h.

## 3. Implementation (one slice, green and committed)

- [x] 3.1 `src/path-identity.ts`: add the private `targetPath` helper and
  export `canonicalPath`; remove `absoluteSpelling`; change `canonicalPath` to
  walk each existing component and pre-normalise `..` on Windows with
  `path.resolve` (its `..` order is lexical before a reparse point); change
  `isInside` to walk `targetPath(file)`'s ancestors. Update the `canonicalPath`,
  `samePath` and `isInside` JSDoc/comments to state the OS order, the
  leaf/parent rule and the drive-relative `path.resolve` handling. `foldCase`,
  `pathKey`, `isContained` and `realPathOf` stay byte-identical.
  `existingRealPath` changes `realpathSync` to `realpathSync.native` so the OS
  applies `..` after a link (Linux gate finding, design decision 12).
  `src/output.ts`: in `outputOverwritesInput`, keep the lexical
  `path.resolve(output)` for the exact-spelling branch, pass the **spelling** to
  `stat` and the three `samePath` calls, and lazily stat the rename target
  (`canonicalPath(path.dirname(output))` + leaf) when a missing segment makes
  the spelled stat fail (design decision 13); import `canonicalPath` and update
  the partial `path-identity` mock in `test/cli-output-scan.test.ts` to spread
  the actual module. `src/cli/execute.ts`: add the `export` and the "Test seam"
  comment to the existing `withoutWrittenOutputs`; the body is unchanged. Check:
  the 2.1-2.4 tests plus
  the full unit suite; no other source file changes. â‰¤ 1.5 h.
- [x] 3.2 Make Red green without deleting, skipping or loosening an assertion;
  confirm the ordinary `test/cli-plan-paths.test.ts:295-313` and the B-065 byte
  rows are unmodified and green; confirm the previous output at alias/`..` still
  exits 0 with equal bytes; full unit suite green; commit.

## 4. Proofs and docs

- [x] 4.1 Behaviour proof (AC1-AC9): the new CLI rows green; the POSIX rejection
  rows leave the input byte-identical and write nothing; the stale lexical row
  leaves both files unchanged; the missing-intermediate,
  missing-segment-before-link and missingâ†’linkâ†’`..` rows reject the real input
  on POSIX; the Windows row loads the real input and is
  byte-identical across two runs; the plain-`..` two-run report and stdout equal
  the first run and `generateReport` on the sorted explicit inputs; the ordinary
  real-input guard is unchanged; the alias-leaf and out-link rows pin both
  sides; the direct filter row proves the keeper and the original-object return;
  the compat row proves the shim rejection.
- [x] 4.2 Table and package proof (AC10, AC12): `git diff -U0` on
  `test/path-identity.test.ts` shows exactly the four changed cases plus the new
  out-link row; every other table row is byte-identical and the fixture gains
  `outside/` and `outlink` only; the table is green on Windows and Linux (Linux
  CI for the POSIX cells); `dist/index.d.ts` byte-identical and the `exports`
  map unchanged; the tarball entry count does not change; record the bundle
  deltas for `dist/index.js`, `dist/cli.js` and
  `dist/compat/cucumber-html-reporter.js` (B-088 per-bundle diagnostic, Â±500 B
  trigger, 2 % stop) in `gate.md`.
- [x] 4.3 Security and gate classification (AC11, AC14): prove `isContained`,
  the attachment roots, `lstat`, `realpath`, caps and skip order are untouched;
  B-058 stays open; no root, allowlist, option or default is added. No DROP-IN
  host row: record the written exception ("shared identity predicate + output
  collision gate; no adapter, shell, print/PDF/email writer or shim format
  change; one compat unit row") and have the coordinator accept it; if
  disputed, rows 1 and 2 run before merge. No browser gate: no render, markup,
  CSS or client byte changes.
- [x] 4.4 Docs (AC13): `docs/ARCHITECTURE.md` path-identity bullets and the
  stale CLI bullet ("ordinary output spelling"); `docs/CI.md` containment
  sentence; `docs/AGENT-INTERFACE.md` one sentence next to the B-065 note (a
  previous output at the spelling is excluded for `--out`/`--ci-out`, while the
  other writable flags reject a target inside an input directory) and the
  existing email/PDF/history/manifest/baseline lines that say "no path inside an
  input directory" become "no resolved target inside an input directory";
  `docs/LIMITATIONS.md` Output scan exclusion row (close the B-089 residual,
  state that a previous PDF/history/manifest at the alias/`..` spelling is
  rejected before the scan when the resolved target is inside an input
  directory or equals an input, keep the shim's B-065 residual and add that its
  collision checks share the OS-resolved predicate; soften the writeAtomic
  temp-directory sentence). Add the new `test/compat.test.ts` directory-link
  probe to B-087's "next test-only hygiene pass" list. Update B-089's note at
  implementation; move it to
  Resolved only at archive, not before, and drop the alias/`..` residual from
  the B-065 resolved row while keeping the "previous outputs not named by this
  run" residual. No changelog entry; the release prep adds one `Fixed` line.

## 5. Review and handover

- [x] 5.1 Run SCR, CR, DAR, STR and SEC (path handling) blind; fix findings
  through a separate fixer; re-run the gate. Record the verdicts in `gate.md`.
  No CMP: no user-facing report feature.
- [x] 5.2 Run `npm run hygiene` before every commit; one logical change per
  commit with a conventional prefix and the B-089/change reference.
- [ ] 5.3 Handover: the user approves merge and archive; workers never close,
  archive or publish. No version bump, changelog entry, tag, stage or publish in
  this change.

## Stop conditions

- An ordinary-spelling answer, message, exit code, count or output byte changes
  â†’ stop.
- The first run of a genuinely new target or a two-run ordinary spelling differs
  in bytes â†’ stop.
- The table needs a change outside the four cases and one new out-link row â†’
  stop and re-open the design.
- `isContained`, `realPathOf`, `pathKey`, `foldCase`, the attachment roots, the
  caps, the `lstat` refusal or the skip-reason order move at all â†’ stop.
  `existingRealPath` may change only its `realpathSync.native` call.
- `src/input/playwright.ts`, `src/attachment.ts`, `src/input/load.ts`,
  `src/input/files.ts`, `src/cli/args.ts`, `src/index.ts`, a writer or a render
  file appears in the diff â†’ stop. `src/output.ts` is in scope for the
  stat/compare arguments only; `writeAtomic` and the operator order stay.
- A real input at an ordinary output path is accepted, or a previous output at
  the alias/`..` spelling is rejected â†’ stop.
- The executor keeper drops a real input â†’ stop.
- A new CLI option, default, environment variable, dependency, package export,
  message or exit code appears â†’ stop.
- `dist/index.d.ts` or the `exports` map changes â†’ stop.
- A bundle delta outside the Â±500 B diagnostic trigger â†’ diagnose and record;
  above 2 % â†’ stop.
- The spec delta and the design disagree on the POSIX/Windows split or the
  alias-leaf/out-link direction â†’ stop.
