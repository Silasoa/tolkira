# Tasks — output scan exclusion

Estimate: 6-8 h total (TDD-Red ≈ 2-3 h in three chunks, implementer ≈ 1.5-2 h,
proofs/docs ≈ 1.5-2 h, fixer ≈ 1-1.5 h), two workers, no new dependency, no
fixture.

## 1. Contract and pre-implementation review

- [x] 1.1 Finish the change contract: `proposal.md`, this file,
  `design.md` and `specs/cli-api/spec.md`, including the output-path inventory,
  the exclude-not-fail-early decision, the prefix guard, the case key, the
  spelling matrix, AC1-AC10, the B-058/B-089 proofs and the stop conditions.
- [x] 1.2 Run PIR and DXR in parallel before any production code. PIR checks
  parity and vision: the fix matches B-065, the first run stays successful, the
  second run is the only behaviour that changes, no parity work is promised and
  no scope from B-058/B-089/B-087 rides along. DXR checks the developer and
  integrator view: the exact call sites and signatures compile against HEAD, the
  executor filter keeps the `test/cli-execute.test.ts` call and object
  assertions, the prefix helper is disjoint from every supported input, the
  `.ndjson`/`.jsonl` rows exercise the loader, the true B-089 layout is pinned,
  the spec delta and the DROP-IN record are coherent, and the Red plan is
  actually red on the unmodified tree.
- [x] 1.3 Fold every PIR/DXR blocker into the contract before implementation;
  record the verdicts in `gate.md`. Two rounds: the first found the
  `resolveInputFiles` signature change breaking `test/cli-execute.test.ts`, the
  `.json` fixture hiding the executor half, the wrong alias/`..` layout, the
  unconditional case-insensitive claim and the undefined Windows B-089 row; the
  second found the spec's ordinary-vs-alias real-input contradiction, the
  untested keep branch and the "no new option" wording. All are folded.

## 2. TDD-Red

- [x] 2.1 Write the first half of `test/cli-output-scan.test.ts`: the
  `.ndjson` previous-report and `.jsonl` previous-CI end-to-end rows, the
  `.json` planner-only row, and the first-run byte capture (report and `--json`
  equal `generateReport` on the same explicit inputs in the resolver's sorted
  order; the second run equals the first). Use `runCli` from `src/cli.ts` and
  copy the capture wrapper at `test/cli-edge.test.ts:47-59`; use a fresh
  `mkdtemp` root. No existing test file is touched. This is ≤ 1.5 h.
- [x] 2.2 Write the second half: the four-format real-input guard table (legacy
  JSON, NDJSON, JUnit XML, Playwright JSON), the relative/absolute/`..`/case/
  symlink spelling rows, the POSIX B-089 previous-output row, the AC10
  alias/`..` real-input keep row and its Windows lexical counterpart, the
  default-scan row and the writer-prefix pin. The NDJSON real-input guard is
  the existing `test/cli-plan-paths.test.ts:295-313`; do not duplicate it, but
  add the other three formats. This is ≤ 1 h.
- [x] 2.3 Record the red state and confirm the regression net on the unmodified
  tree: the `.ndjson`/`.jsonl` rows fail at the second run with the current
  `--out must not overwrite an input file` / `--ci-out must not overwrite an
  input file or the logo` message (exit 2), the bypassed-planner probe fails in
  `parseMessages` (exit 1), and the writer-prefix pin fails because
  `hasWrittenOutputPrefix` does not exist. Paste the output in `gate.md`. Run
  the suites named in `design.md` (all `cli-*`, `input-resolve-scan`, `inputs`,
  `path-identity`, `playwright*`, `attachment*`, `compat*`, `capabilities`) and
  note the runtime. No existing assertion is deleted, skipped or loosened.
  This is ≤ 0.5 h.

## 3. Implementation (one slice, green and committed)

- [x] 3.1 `src/input/files.ts`: add the 16-byte `hasWrittenOutputPrefix` helper
  and the two-prefix list; `collectReportFiles` stays byte-identical.
  `src/output.ts`: add the internal `isWrittenOutput` predicate option (not a
  CLI option) and the prefix skip; when the option is absent the answer is
  unchanged, so the compat shim does not bundle the helper. An approved match
  stops the directory scan only when it is the exact output spelling; a
  case-folded sibling keeps scanning because on a case-sensitive volume it can
  be a real input (CR closure fix). `src/path-identity.ts`:
  add `pathKey` (the existing `foldCase` on an already-resolved path); the four
  existing functions stay byte-identical. `src/cli/plan.ts`: supply
  `hasWrittenOutputPrefix` at the `--out` and `--ci-out` calls only.
  `src/cli/execute.ts`: add
  `explicitOutputs` and `withoutWrittenOutputs`, call the one-argument
  `resolveInputFiles` and filter the resolved list before `scanInputBytes`;
  return the original object when nothing is removed. Add the `shortcut:`
  comment: "the planner reads 16 bytes of the named output to recognize a
  previous output; a file swapped after the check can still be replaced, which
  is the explicit output path; revisit if output paths become untrusted."
  Check: the 2.1/2.2 test plus the full unit suite; no other source file
  changes.
- [x] 3.2 Make Red green without deleting, skipping or loosening an assertion;
  confirm `test/cli-execute.test.ts` is unmodified and green (the exact
  `resolveInputFiles` call, the exact `ResolvedInputs` object and the exact
  `files` array); confirm the NDJSON real-input guard still exits 2 with the
  unchanged message; confirm the AC10 keep row includes the input; full unit
  suite green; commit.

## 4. Proofs and docs

- [x] 4.1 Behaviour proof (AC1-AC3, AC5, AC10): the new test green; the first
  run's report and summary equal `generateReport`; the second `.ndjson`/`.jsonl`
  run's report, summary and CI bytes equal the first; the `.json` planner row
  green; the four-format guard table green; the case row asserts the report and
  `--json` bytes; the AC10 row proves the alias/`..` real input is included and
  then replaced on POSIX, and loaded but not replaced on Windows;
  `test/cli-plan-paths.test.ts:295-313` and `test/cli-edge.test.ts:528-535`
  unmodified and green; the AC9 writer pin is green.
- [x] 4.2 Byte and package proofs (AC4/AC6): the regression net from 2.3 green;
  no snapshot, golden or fixture changed; `--help` and `--capabilities` bytes
  unchanged; `npm run check` green at the existing coverage thresholds;
  `npm run package:check` green; record the bundle deltas (expected near-flat
  for `dist/index.js` and `dist/cli.js`; B-088 per-bundle diagnostic, ±500 B
  trigger, 2 % stop) and the tarball entry count in `gate.md`; `dist/index.d.ts`
  byte-identical; `dist/path-identity.d.ts` gains `pathKey` and
  `dist/input/files.d.ts` gains `hasWrittenOutputPrefix`, with no new entry.
- [x] 4.3 Security and gate classification (AC7): prove the attachment boundary
  is unchanged (`src/input/playwright.ts` not in the diff; roots, `lstat`,
  `realpath`, caps and skip-reason order untouched); no new root, allowlist,
  CLI option or default; B-058 stays open. No DROP-IN host row: record the
  written exception from `docs/DROP-IN-VALIDATION.md` ("record in the change why
  the host rows were not run") and have the coordinator accept the
  classification in `gate.md`. If disputed, rows 1 and 2 run before merge.
- [x] 4.4 Docs (AC8): one sentence in `docs/ARCHITECTURE.md` (`src/cli` and
  `src/input`; fix the pre-existing missing `.xml` in the scan list on line
  500), one sentence in `docs/AGENT-INTERFACE.md` in the CLI section after the
  exit-code table (`docs/AGENT-INTERFACE.md:44-62`) covering both `--out` and
  `--ci-out`, and the `docs/LIMITATIONS.md` table: update the
  `Early input warning` row to distinguish the stat-only input scan from the
  16-byte output-prefix check, and add an `Output scan exclusion` row for the
  current-run-only boundary, the `.ndjson`/`.jsonl` residual, the empty
  pre-created output, the library API and the compat shim. `docs/CI.md` and
  `docs/PLAYWRIGHT-JSON.md` stay unchanged because their claims remain true.
- [x] 4.5 Browser gate: the coordinator asked for the full three-engine run
  even though this is not a report-level change (no render, markup, CSS or
  client byte). `npm run test:e2e` passed on chromium, firefox and webkit
  (518 passed, 10 skipped, 176 tests per engine); `npm run hygiene` and
  `npm run check` are also green.

## 5. Review and handover

- [x] 5.1 Run the reviewer set (SCR, CR, DAR, STR, plus SEC because the change
  touches path handling and file output), fix findings through a separate
  fixer, re-run the gate. Verdicts and the fixer pass are recorded in
  `gate.md`.
- [x] 5.2 Record B-089's fired trigger, the AC10 "loaded, not dropped" decision
  and the remaining explicit-input alias/`..` overwrite in `docs/BACKLOG.md`;
  note the fourth symlink probe on B-087 (the hoist stays deferred to a
  test-only hygiene pass); mark B-065 done at archive, not before.
- [x] 5.3 Run `npm run hygiene` before every commit; one logical change per
  commit with a conventional prefix and the change reference.
- [ ] 5.4 Handover: the user approves archive; workers never close, archive or
  publish. No version bump, changelog entry, tag or stage in this change.

## Stop conditions

- The first run's report or summary bytes differ from `generateReport` on the
  same inputs → stop.
- `test/cli-plan-paths.test.ts:295-313`, `test/cli-execute.test.ts` or any
  existing CLI or input test needs an edit, skip, snapshot or fixture change
  → stop; the filter or the prefix guard is wrong.
- A real input at an ordinary output path is accepted → stop.
- A real input at an excluded path is dropped instead of loaded → stop; the
  filter is not content-aware.
- `resolveInputFiles`, `collectReportFiles` or `loadInputs` changes its
  signature or default answer → stop.
- The attachment roots, caps, `lstat` refusal, `realpath` containment or
  skip-reason order move at all → stop.
- Any of `src/cli/args.ts`, `src/cli/paths.ts`, `src/cli/logo.ts`,
  `src/cli.ts`, `src/index.ts`, `src/input/load.ts`, `src/input/playwright.ts`,
  `src/compat/**` or `src/render/**` appears in the diff → stop.
- A new CLI option, default, environment variable, dependency or package
  export appears → stop.
- The exclusion cannot be expressed without changing `samePath` → stop and
  re-open B-089 instead of weakening the path-identity contract.
