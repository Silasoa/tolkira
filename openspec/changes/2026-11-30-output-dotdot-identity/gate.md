# Gate

## Pre-implementation review (PIR + DXR), 2026-11-30

Both reviewers ran blind and read-only before any production code, per
`AGENTS.md` and `docs/agents/review.md`, against HEAD `37ec796` and the contract
in this directory. Both returned FAIL on the first pass. The blockers were
folded into the contract; the closure round is recorded below.

### PIR (parity/vision) — FAIL on the first pass

The first pass accepted the intent (the B-089 follow-up, the OS-resolved target,
the first-run/two-run contract) but found the fix surface incomplete:

1. **`--out`/`--ci-out` never reach the corrected predicate.** `outputOverwritesInput`
   stats `path.resolve(output)` and returns false before the input loop when the
   lexical output is missing — which is exactly the B-089 layout. The write still
   replaces the input. The design's "`src/path-identity.ts` only" claim, the
   stop condition forbidding writer files and the spec's planner claims were
   therefore false. The shim and the logo guard share the same gate.
2. **The first-run rationale was inverted.** "The output does not exist on the
   first run" is true only of the lexical spelling; the OS target is the input,
   and the first run is the data-loss run.
3. **The spec over-claimed the planner** for the same reason.
4. **The alias-leaf widening had no CLI row/AC.**
5. **Missing edge rows:** the stale lexical previous output, the logo, the
   relative alias/`..` spelling, the exact argv/prerequisites for the
   `--ci-out`/`--history` rows.
6. **The out-link loosening was unpinned.** A target through a link that points
   outside an input dir changed from rejected to allowed, with no table row or
   scenario.
7. **The shim correction was claimed but not delivered** (same gate as 1).

Non-blocking: the estimate/surface, AC labels, the static import breaking the
Red collection, the docs' "previous PDF/history/manifest" wording, the
`writeAtomic` temp directory, the proposal carrying implementation detail, the
tasks ticked before the verdict, the "four cases / two names" contradiction, the
delta's prefix-rule scope.

### DXR (developer experience/integration) — FAIL on the first pass

The first pass confirmed the proposed `absoluteSpelling`/`canonicalPath`/
`targetPath`/`isInside` bodies, the `win32` key, the leaf/parent rule, the four
table cells, the call-site coverage for the containment flags, the executor
seam, the spec delta's validity and the no-new-option claim. It blocked on:

1. **The same `outputOverwritesInput` gate.** It proposed exporting a
   `writeTarget` helper; the fold keeps the spelled `stat`/`samePath` because
   that preserves the existing leaf-following `--out link` behaviour and needs no
   new import (the partial `path-identity` mock stays complete). The B-089
   layout, the stale-lexical variant, the logo and the shim are reachable with
   the spelled stat.
2. **The direct executor-filter test would make the whole file uncollectable at
   Red** with a static import; use a dynamic import.

Non-blocking: the alias-leaf CLI row; the stale `docs/ARCHITECTURE.md` CLI
bullet and `writeAtomic` temp sentence; the B-065 residual row; the leaf wording;
the POSIX Red being unobservable on Windows; the `--history` red exit code; the
estimate/surface; the untested drive-relative branch; the compat bundle; the
DROP-IN record; the tasks ticks; the `--ci-out` previous-output row; the
`AGENT-INTERFACE` wording.

### Fold

| Blocker | Folded into |
| --- | --- |
| PIR 1 / DXR 1 / gate | `src/output.ts` is now in the production surface: `stat` and the logo/input/file `samePath` calls use the spelling; `path.resolve(output)` stays only for the exact-spelling branch. AC1-AC3, AC9 and test items 1-3, 6, 11, 14 cover the gate, the stale lexical file, the logo, the shim and the previous output. The stop condition allows `src/output.ts` for the stat/compare arguments only; `writeAtomic` stays. |
| PIR 2 | The design says the guard fires when the OS target exists (the first run is the data-loss run); a genuinely new target returns false before the input scan. |
| PIR 3 | The delta's previous-output sentence is scoped to `--out`/`--ci-out`; the planner claims are true with the gate. |
| PIR 4 / DXR 1 | AC4 and test item 8 add the `--pdf alias/leaf.pdf` row on both platforms; the four table names change. |
| PIR 5 / DXR 12 | AC1/test item 3 add the stale lexical file; AC3/test items 6, 10, 11 add the five flags, the relative alias/`..` and the logo; test item 15 adds the previous `--ci-out` byte row; the `--ci-out`/`--history` argv include `--ci markdown`/`--out`. |
| PIR 6 / DXR 4 | The table gains `isInside(real, real/outlink/leaf)` = false; AC5/test item 9 add the allowed `--email` write; the design states the same-file check stays conservative and the containment leaf is kept. |
| PIR 7 | AC9/test item 14 add the `compat` row; the DROP-IN record names the shim collision and the new row. |
| PIR 8 / DXR 7, 9 | Estimate 6-8 h; source +55/−25 across `src/path-identity.ts`, `src/output.ts`, `src/cli/execute.ts`; test +220/−25 in three files; all three bundles measured, including the compat bundle. |
| PIR 9 | AC10 is a diff proof and AC13 a CLI gate, labelled as such. |
| PIR 10 / DXR 2 | Test item 13 uses a dynamic import + `typeof` guard; the file collects at Red. |
| PIR 11 / DXR 2, 3, 13 | Task 4.4 names the `ARCHITECTURE` CLI bullet, the `writeAtomic` temp sentence, the B-065 residual and the `AGENT-INTERFACE` `--out`/`--ci-out` vs other-flag distinction; the `--history` row's new target exits 0 today (the sidecar is new, not malformed). |
| PIR 12 | The proposal's call-site table/source lines moved to the design; the proposal keeps the why/scope. |
| PIR 13 | "One module", "four cases / two names", "two private bodies" and the no-`output.ts` claims are corrected. |
| PIR 14 | The delta's previous-output sentence is scoped; the leaf rule is stated in the design. |
| DXR 5 | The Red state records the Windows skips and requires the POSIX red on Linux CI/WSL or an explicit unobserved note. |
| DXR 8 | The drive-relative `shortcut:` is a documented residual; no test row (per-drive cwd fixture out of scope). |
| DXR 10 | The DROP-IN substitute list adds `compat-cjs` and the new rows; coordinator confirmation stays. |
| DXR 11 | Tasks 1.2/1.3 are unticked until this closure is recorded. |

### Closure rounds

**Round 2 (both FAIL).** Both reviewers confirmed the `output.ts` gate, the
first-run correction, the predicate bodies, the four table cells, the leaf rule
(mostly), the dynamic import and the estimate. Two blockers remained:

1. **`--ci-out` was over-grouped with the containment flags.** The delta's
   scenario said any resolved target inside a scanned directory for `--ci-out`
   exits 2, which contradicts the B-065 previous/new CI output inside the
   directory (exit 0). `--ci-out` rejects only a real input (or the logo), not a
   new/previous output inside the directory.
2. **The compat row was not POSIX-gated and had no link probe.**
   `test/compat.test.ts` has no `symlink`/`DIRECTORY_LINKS`; on Windows the
   `alias/..` shim output is the lexical parent, so the "rejects" row would fail
   the Windows gate.

PIR also found: the delta lacked the alias-leaf and out-link scenarios while
AC13 claimed them; AC10's "every other line" conflicted with the fixture
addition; AC14's "no assertion deleted" conflicted with the flipped keeper row;
the explicit `--ci-out`/containment-flag branch was untested.

**Fold (round 2):**

| Finding | Folded into |
| --- | --- |
| DXR 1 / `--ci-out` | The delta splits "POSIX alias/`..` for `--ci-out`" (target equal to the real input, exit 2) from "for the containment flags" (`--pdf`/`--email`/`--history`/`--manifest`, new target inside the directory). AC3/test item 6 name the exact targets; test item 15 keeps the previous CI output at exit 0. |
| DXR 2 / PIR 1 / compat | AC9, test item 14 and task 2.4 are POSIX-only with a visible skip and a local directory-link probe; the Windows split is covered by the CLI/table rows; B-087's probe list grows. |
| PIR 2 / delta scenarios | The delta gains "Alias leaf resolves inside an input directory" and "Link out of the input directory"; AC13 is now true. |
| PIR 3 / AC10 | "Every other table row is byte-identical; the fixture gains `outside/` and `outlink` only." |
| PIR 4 / AC14 | "No other assertion is deleted, skipped or loosened" outside the deliberately flipped keeper row. |
| PIR 5 / explicit branches | AC3/test item 6 add the explicit `--ci-out` and `--pdf` rows through `outputOverwritesInput` and `conflictsWithInputs`. |
| DXR notes | `--json` equality is on test items 1 and 5; the `writeTarget` wording is corrected (stat/samePath follow the leaf regardless; the helper would only add an import and break the mock); `AGENT-INTERFACE`'s "no path inside an input directory" lines become "no resolved target"; the residuals are recorded in `design.md` §Residuals. |

**Round 3 (PIR FAIL, DXR PASS).** DXR confirmed the split `--ci-out`, the POSIX
compat probe, the `--json` equality, the corrected `writeTarget` rationale, the
resolved-target `AGENT-INTERFACE` wording, the B-087 probe list and
`design.md` §Residuals. PIR found two items: the explicit-input rows still
mismatched the target and the input (a stale read: the current AC3, test item 6
and task 2.2 already use `alias/../run.ndjson` with `real/run.ndjson`; the
DXR verified the same lines), and the Red state's `--history` row was described
as the invalid-sidecar exit even though the row uses a new target. The
`--history` Red state and task 2.5 were corrected to "exit 0 with a new output
inside `real/`".

**Round 4 (PIR PASS, DXR PASS).** PIR confirmed the explicit rows
(`design.md:331-333, 450-452`, `tasks.md:43-44`) and the `--history` new-sidecar
Red state; DXR's round-4 confirmation accepted the same fix. Both reviewers
returned PASS with no remaining blocker.

### Final verdicts

- **PIR: PASS** — the B-089 follow-up is the right scope; the first run and
  ordinary bytes stay untouched; the POSIX/Windows split, the table cells, the
  alias-leaf widening and the out-link loosening are pinned; no parity feature
  is promised and no B-058/B-065/B-087 scope rides along.
- **DXR: PASS** — the `output.ts` gate and the two predicate bodies compile and
  reach every writable flag and the shim; the partial mocks stay complete; the
  dynamic filter row is collectable at Red; the delta is valid and coherent;
  the DROP-IN classification is defensible with the recorded substitute suites.

Remaining residual recorded in `design.md` §Residuals and to be carried into the
B-089 resolution note: the Windows drive-relative spelling keeps the lexical
answer (trigger: drive-relative output support or a per-drive cwd fixture); the
`writeAtomic` temp directory for a `..` after a link can sit beside the link and
fail `EXDEV` with no partial file; the shim's B-065 second-run output and the
"previous outputs not named by the current run" residuals are unchanged.

## TDD-Red

Host: Windows 11 Pro (`win32`), Node 26.13.1, branch `main`, HEAD `48c8560`.
Command:

```
npx vitest run test/path-identity.test.ts test/cli-output-scan.test.ts test/compat.test.ts --reporter=verbose
```

Result: 5 failed, 91 passed, 22 skipped (118 tests); 2 test files failed, 1
passed.

| File | Passed | Failed | Skipped | Total |
| --- | --- | --- | --- | --- |
| `test/path-identity.test.ts` | 58 | 2 | 7 | 67 |
| `test/cli-output-scan.test.ts` | 18 | 3 | 14 | 35 |
| `test/compat.test.ts` | 15 | 0 | 1 | 16 |

### Failing (Windows-visible Red)

- `test/path-identity.test.ts > isInside > path identity: alias leaf is inside
  the real parent` — `expected false to be true`.
- `test/path-identity.test.ts > isInside > path identity: out-link leaf is
  outside the real directory` — `expected true to be false`.
- `test/cli-output-scan.test.ts > B-089 alias plus .. spelling > rejects --pdf
  at an alias leaf inside the scanned directory` — `expected +0 to be 2`; this
  host has the optional Chromium engine, so the old predicate wrote the PDF
  (exit 0) instead of rejecting.
- `test/cli-output-scan.test.ts > B-089 alias plus .. spelling > allows an email
  target through a link that leaves the input directory` — actual exit 2 with
  `--email must not overwrite an input file or directory`, expected 0.
- `test/cli-output-scan.test.ts > executor written-output filter > drops a
  previous output but keeps a real input at an excluded path` — `expected
  'undefined' to be 'function'`; the dynamic import collected, then the `typeof`
  guard threw the TypeError for the missing `withoutWrittenOutputs` export.

### Green at Red (observed here)

- `test/path-identity.test.ts > samePath > path identity: alias plus dot-dot is
  the root spelling on Windows` — Windows cell true.
- `test/path-identity.test.ts > samePath > path identity: alias plus dot-dot is
  the real spelling on POSIX` — Windows cell false.
- `test/path-identity.test.ts > isInside > path identity: alias plus dot-dot is
  inside the real directory on POSIX` — Windows cell false.
- `test/cli-output-scan.test.ts > B-089 alias plus .. spelling > excludes a
  previous output at the alias/.. spelling` — two `--json` runs, equal report
  and stdout bytes, input untouched.
- `test/cli-output-scan.test.ts > B-089 alias plus .. spelling > treats alias/..
  as the lexical parent on Windows` — two runs, real input untouched, equal
  report and stdout bytes.
- `test/cli-output-scan.test.ts > output spelling matrix > keeps plain dot-dot
  output bytes identical across two runs` — exit 0 twice, report equals
  `generateReport` on the sorted inputs.
- The existing B-065 exclusion, real-input, default-scan and writer-prefix rows
  stayed green.

### Skipped on this host

`test/path-identity.test.ts` (file symlinks refused here):
`path identity: symlinked file equals its target`, `path identity: dangling link
does not equal a missing file`, `path identity: symlinked file is inside the
root`, `path identity: symlinked file is not inside the real directory`, `path
identity: dangling link is inside the root`, `path identity: file symlink`,
`path identity: dangling link`.

`test/cli-output-scan.test.ts` (POSIX-only rows):
`rejects a real scanned input at the POSIX alias/.. output path`, `rejects a
stale lexical previous output at the POSIX alias/.. spelling`, `rejects an
explicit real input at the POSIX alias/.. output path`, `rejects a relative
alias/.. output spelling on POSIX`, `rejects --out over the logo at the POSIX
alias/.. spelling`, `rejects peer outputs at the POSIX alias/.. spelling`,
`keeps previous CI bytes and summary at the POSIX alias/.. spelling`, and the
seven `POSIX writable flags at alias/..` rows (`--ci-out` scanned, `--pdf`
scanned, `--email`, `--history`, `--manifest`, `--ci-out` explicit, `--pdf`
explicit).

`test/compat.test.ts`:
`rejects an output at the POSIX alias/.. spelling over a legacy input`.

### POSIX red is unobserved locally

All POSIX-only rows — test items 2, 3, 4, 6, 7, 10, 11, 14, 15 and the three
POSIX table cells (`samePath` root spelling, `samePath` real spelling,
`isInside` inside the real directory) — are **UNOBSERVED LOCALLY** on this
Windows host and are to be confirmed on Linux CI. The Windows-visible red set
above is the only locally observed red; the POSIX red follows from the kernel
`..`-after-link order in the design and is confirmed only by the Linux gate.
The alias-leaf and out-link rows are observed red here because their link
resolution is not split by platform.

### Regression net at Red

```
npx vitest run test/cli-plan-paths.test.ts test/cli-execute.test.ts test/compat-sidecar.test.ts --reporter=dot
```

Result: 3 files passed, 118 tests passed. The regression net stays green at Red.

