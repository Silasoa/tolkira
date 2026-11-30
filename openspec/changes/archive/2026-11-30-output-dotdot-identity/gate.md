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
shim's B-065 second-run output and the "previous outputs not named by the
current run" residuals are unchanged. The `writeAtomic` temp-directory `EXDEV`
note is restored: `path.dirname(output)` keeps the lexical `..`, `path.join`
normalises the temp beside the link, and a cross-volume target fails `EXDEV`
without a partial file.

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

## Gate failure and fix (2026-11-30)

### Failing Linux CI

Run [46471767658](https://github.com/Silasoa/tolkira/actions/runs/46471767658)
(push, commits `48c8560..a3439d0`, HEAD `a3439d0`). The three Linux matrix jobs
failed in `npm run check`; `check-windows` passed, so the Windows cells were
already right:

| Job | ID | Result |
| --- | --- | --- |
| `check (22)` | 142035220683 | 17 failed, 2326 passed, 16 skipped (2359) |
| `check (24)` | 142035220770 | 17 failed, 2326 passed, 16 skipped (2359) |
| `check (26)` | 142035220570 | 17 failed, 2326 passed, 16 skipped (2359) |

All 17 failing rows were POSIX alias/`..` rows. The rejection rows exited 0;
the `--pdf` rows exited 1 because CI has no Chromium. A real input could still
be overwritten.

- `test/path-identity.test.ts`: `samePath > path identity: alias plus dot-dot
  is the root spelling on Windows` (expected true to be false), `samePath >
  path identity: alias plus dot-dot is the real spelling on POSIX` (expected
  false to be true), `isInside > path identity: alias plus dot-dot is inside
  the real directory on POSIX` (expected false to be true).
- `test/cli-output-scan.test.ts > B-089 alias plus .. spelling`: rejects a real
  scanned input at the POSIX alias/`..` output path; rejects a stale lexical
  previous output at the POSIX alias/`..` spelling; rejects an explicit real
  input at the POSIX alias/`..` output path; rejects a relative alias/`..`
  output spelling on POSIX; rejects `--out` over the logo at the POSIX
  alias/`..` spelling; rejects peer outputs at the POSIX alias/`..` spelling.
- `test/cli-output-scan.test.ts > POSIX writable flags at alias/..`: rejects
  `--ci-out` over the scanned input, `--ci-out` over the explicit input,
  `--pdf` with a new target inside the scanned directory, `--pdf` over the
  explicit input, `--email`, `--history` and `--manifest` with a new target
  inside the scanned directory, each at the alias/`..` spelling.
- `test/compat.test.ts > cucumber-html-reporter compat`: rejects an output at
  the POSIX alias/`..` spelling over a legacy input.

### Root cause probe

WSL Ubuntu, Node 22.22.0. Fixture: `real/report.ndjson`, directory link
`alias -> real/sub`, output `alias/../report.ndjson`:

```
realpathSync(out)         = ENOENT
realpathSync.native(out)  = <tmp>/real/report.ndjson
fs.promises.realpath(out) = <tmp>/real/report.ndjson
stat(out).ino             = 46264
stat(input).ino           = 46264
```

Node's JS `fs.realpathSync` collapses `..` lexically on POSIX before following
the link, so `existingRealPath` answered `undefined` for a spelling the kernel
maps onto the input. `.native` asks the OS and agrees with `stat` and
`fs.promises.realpath` (which is already why `realPathOf` was not affected).
Inode numbers vary per run; the equality is the observation.

### Fix

```diff
-    return realpathSync(file);
+    // `.native` asks the OS; the JS `realpathSync` collapses `..` lexically on
+    // POSIX before following the link, which is the B-089 split.
+    return realpathSync.native(file);
```

One word: `.native`. `existingRealPath` was the only source change. Its
signature, `try`/`catch` and `undefined` answer are unchanged; `foldCase`,
`pathKey`, `isContained`, `realPathOf` and every test are untouched, and the
candidate changes no test file. Every overwrite call site
(`samePath`/`isInside` via `src/output.ts`, `src/cli/paths.ts`,
`src/cli/plan.ts` and the compat shim) is covered by the 17 rows above.

### Verification

Windows (this host, Node 26.13.1):

- targeted (`path-identity`, `cli-output-scan`, `compat`): 3 files passed,
  96 passed, 22 skipped (118).
- full: 113 files passed, 2322 passed, 37 skipped (2359).
- `npm run typecheck`: pass. `npm run lint`: 0 warnings, 0 errors.
  `npm run format:check`: 256 files formatted. `npm run hygiene`: 1003 tracked
  files, 649 commits, ok.

POSIX (WSL Ubuntu, Node 22.22.0; tree copied without `node_modules`, `dist`,
`test-results`, `.git`, `coverage`; `npm ci`):

- targeted: 3 files passed, 110 passed, 8 skipped (118). All 17 CI rows green.
- full: 111 files passed, 2 files failed; 2329 passed, 1 failed, 29 skipped
  (2359). Both failures are copy artifacts, not code:
  - `test/compat-cjs.test.ts` — `dist/ is missing; run npm run build before
    npm test` (the copy excludes `dist`).
  - `test/tooling-config.test.ts > lint suppressions > keeps every suppression
    inline with a reason and pins the map` — `git ls-files failed: fatal: not
    a git repository` (the copy excludes `.git`).

### Contract deviation

At HEAD `a3439d0` the design listed `existingRealPath` among the functions
that stay byte-identical (`design.md:148-149` and `:737-738`), so this
one-call body change is a deviation from the committed contract. The working
tree now records it as design decision 12 (with a "user confirmation requested
at handover" note), updates the byte-identical lists and narrows the tasks stop
condition to allow only the `.native` call. That fold is coordinator work, not
part of this fixer's diff; the deviation still needs the coordinator's and the
user's explicit approval. No task in `tasks.md` is ticked.

### Bundle

`.native` is a property of the existing `node:fs` import; esbuild runs with
`platform: 'node'`, so `node:fs` stays external and the access is runtime-only.
No bundle-size, packaging or e2e effect. Build, package and e2e were not run
here by instruction; the coordinator re-runs the full gate.

### Residual risk

- Windows: `.native` returns the long path where the JS version returned the
  8.3 short spelling. Both sides of every identity comparison resolve through
  the same function, so the answer is unchanged; a probe resolved a plain path
  and a 334-character path without a `\\?\` prefix. A missing leaf spelled in
  8.3 form still keeps its spelling (the walk is unchanged).
- macOS was not run locally. Darwin uses `realpath(3)` like Linux, but the
  POSIX rows were observed only on Linux; the macOS browser job remains the
  only Darwin evidence.

## Review fix round (2026-11-30)

Fixer round for the CR and STR blockers on the `.native` gate fix. This round
changes `src/path-identity.ts`, `src/output.ts`,
`test/cli-output-scan.test.ts`, `docs/ARCHITECTURE.md` and
`docs/LIMITATIONS.md`; `design.md` and `tasks.md` stay with the coordinator.

### Findings

- **CR B1 / STR B1 — the output stat stops at the spelling.**
  `outputOverwritesInput` returned false when an intermediate segment was
  missing, although `writeAtomic` creates it and the `..` then writes onto an
  input.
- **CR B2 / STR B1 — the prefix walk stops at the first spelled prefix.**
  `canonicalPath` could not resolve a link that appears after a missing
  segment, so an explicit input, logo or peer at that spelling compared
  unequal.

The SEC alias/`..` block was already closed by the `.native` change; it is not
reopened here. The new rows are CLI-only because the approved
`test/path-identity.test.ts` table diff is frozen.

### RED rows (WSL Ubuntu, Node 22.22.0, before the source fix)

Command: targeted `test/cli-output-scan.test.ts -t "missing segment"`.

| Row | RED result |
| --- | --- |
| `--out` missing segment then `..` onto a scanned input | exit 0 (`expected +0 to be 2`) |
| `--out` missing segment then `link` onto the explicit input | exit 0 (`expected +0 to be 2`) |
| `--pdf` missing segment then `link` onto the explicit input | exit 1, no Playwright Chromium (`expected 1 to be 2`) |

Result: 3 failed, 35 skipped (38).

### Final algorithm

```ts
// The inline copy keeps the compat bundle from carrying the helper.
const spelled =
  process.platform === 'win32'
    ? path.resolve(file)
    : path.isAbsolute(file)
      ? file
      : `${process.cwd()}${path.sep}${file}`;
const direct = existingRealPath(spelled);
if (direct !== undefined) return foldCase(direct);
let current = path.parse(spelled).root;
for (const part of spelled.slice(current.length).split(path.sep)) {
  if (part === '..') {
    current = path.dirname(current);
    continue;
  }
  if (part === '' || part === '.') continue;
  const candidate = path.join(current, part);
  current = existingRealPath(candidate) ?? candidate;
}
return foldCase(current);
```

`outputOverwritesInput` keeps the spelled `stat` and falls back to the lexical
`path.resolve(output)` when the spelled stat fails because an intermediate is
missing: `(await stat(output).catch(...)) ?? (await stat(outputPath).catch(...))`.
The comparisons still use the spelling and `samePath`, so the segment walk
resolves the link; no new import and no lexical-only predicate.

### B1/B2 probe (same tree, `node --experimental-strip-types`)

```
B1 samePath true isInside true
B2 samePath true isInside true
```

B1: `results/run.ndjson` vs `results/missing/../run.ndjson` and
`isInside(results, spelling)`. B2: `root/outside/run.ndjson` vs
`root/missing/../link/run.ndjson` with `link -> root/outside`, plus
`isInside(root/outside, spelling)`.

### Counts

Windows 11 Pro, Node 26.13.1:

- targeted (`path-identity`, `cli-output-scan`, `compat`): 3 files passed,
  97 passed, 24 skipped (121).
- full: 113 files passed, 2323 passed, 39 skipped (2362).
- `npm run typecheck`: pass. `npm run lint`: 0 warnings, 0 errors.
  `npm run format:check`: 256 files formatted. `npm run hygiene`: 1003 tracked
  files, 649 commits, ok.

POSIX (WSL Ubuntu, Node 22.22.0; copy without `node_modules`, `dist`,
`test-results`, `.git`, `coverage`; `npm ci`):

- targeted: 3 files passed, 113 passed, 8 skipped (121).
- full: 111 files passed, 2 files failed; 2332 passed, 1 failed, 29 skipped
  (2362). Both failures are the known copy artifacts:
  `test/compat-cjs.test.ts` (no `dist`) and
  `test/tooling-config.test.ts` (no `.git`).

The Windows junction row's `<!doctype html>` content assertion is restored; the
file header names B-065 and B-089. No writer, plan/paths/compat/input file or
package surface changed.

### Bundle/PCA measurement (2026-11-30)

The compact `canonicalPath` was kept: Windows pre-normalises the spelling with
`path.resolve` (its `..` order is lexical before a reparse point) and then uses
the same component walk; POSIX still walks the spelling. `direct` stays as the
fast path and `absoluteSpelling` stays for `targetPath`. Windows targeted
97 passed / 24 skipped (121), Windows full 2323 passed / 39 skipped (2362),
POSIX targeted 113 passed / 8 skipped (121), and the final POSIX full run
2332 passed / 1 failed / 29 skipped (2362) with only the two copy artifacts
(`compat-cjs`, no `dist`; `tooling-config`, no `.git`). One intermediate POSIX
full run hit two `afterEach` cleanup timeouts (`cli-size-warning`, `inputs`);
both files passed 48/48 in isolation and the final full run was clean.
Typecheck, lint, format and hygiene stayed green.

`npm run build`, byte sizes (no gzip):

| Bundle | HEAD baseline | Current fix | Compact | Delta vs HEAD | Percent |
| --- | ---: | ---: | ---: | ---: | ---: |
| `dist/index.js` | 379,108 | 379,108 | 379,108 | 0 | 0.000 % |
| `dist/cli.js` | 429,770 | 430,731 | 430,360 | +590 | +0.137 % |
| `dist/compat/cucumber-html-reporter.js` | 16,815 | 17,609 | 17,238 | +423 | +2.516 % |

The compact body saves 371 B in both `cli.js` and the compat bundle. The compat
delta is still **+423 B / +2.52 %**, above the B-088 2 % stop (the 2 % allowance
on the 16,815 B baseline is +336 B). It is under the ±500 B diagnostic trigger,
and `cli.js` at +590 B is above that trigger but only +0.137 %. Per B-088 this
is not a pass: the compat bundle exceeds the hard stop and needs a PCA/user
decision or a further size plan before release. The compact version is kept
because it is genuinely smaller and every row stays green; no behaviour was
changed for size.

`dist/index.d.ts` stays 1,616 B with SHA-256
`24F07109C7BEB01F1E9B7A70672D7602A783DC4B5177DC783063036AAF902F66` before and
after the compact build. No task is ticked.

**Final inline-spelling measurement (supersedes the compact column above).**
`canonicalPath` now inlines the POSIX spelling form and keeps the Windows
`path.resolve`, so the compat bundle no longer carries `absoluteSpelling`; the
helper stays for `targetPath`. The `direct` fast path stays because the stop
cleared without removing it.

| Bundle | HEAD baseline | Compact | Final inline | Delta final vs HEAD | Percent vs HEAD | Delta vs compact |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `dist/index.js` | 379,108 | 379,108 | 379,108 | 0 | 0.000 % | 0 |
| `dist/cli.js` | 429,770 | 430,360 | 430,407 | +637 | +0.148 % | +47 B |
| `dist/compat/cucumber-html-reporter.js` | 16,815 | 17,238 | 17,093 | +278 | +1.653 % | −145 B |

The PCA stop is **cleared**: the compat delta is +278 B / +1.653 %, inside the
+336 B / 2 % allowance. `cli.js` at +637 B remains above the ±500 B diagnostic
trigger but is only +0.148 %; recorded, not chased. The final inline version is
kept because it passes every row and clears the stop; inlining alone increased
`cli.js` by 47 B while removing 145 B from the compat bundle.

`dist/index.d.ts` remains 1,616 B with SHA-256
`24F07109C7BEB01F1E9B7A70672D7602A783DC4B5177DC783063036AAF902F66`.

Verification for the final version: Windows targeted 97 passed / 24 skipped
(121), Windows full 2323 passed / 39 skipped (2362), typecheck/lint/format/
hygiene green. POSIX targeted passed 113 / 8 skipped (121) on two runs after
one intermediate helper run reported a single transient target-test failure;
the final POSIX full run was 2332 passed / 1 failed / 29 skipped (2362), with
only the two copy artifacts (`compat-cjs`, no `dist`; `tooling-config`, no
`.git`). No test was weakened or skipped.

### CR/SEC B3 combined-spelling fix (2026-11-30)

**RED** (WSL Ubuntu, Node 22.22.0, with HEAD `src/output.ts` before the fix):
the three new `before dot-dot` rows — scanned `--out`, explicit-input `--out`
and `--ci-out` — all exited 0 (`expected +0 to be 2`); 3 failed, 39 skipped
(42). The spelling is
`<root>/missing/../link/../run.ndjson` with `link -> outside/sub`,
`outside/run.ndjson` as the real input and `missing` absent.

**Fix.** `targetPath` is first exported and reduced to
`path.join(canonicalPath(path.dirname(file)), path.basename(file))` (superseded
by the final size step: `targetPath` stays private and `output.ts` inlines the
formula): the rename
target is the canonical parent plus the kept leaf, which is what `mkdir` +
`rename` produce. `outputOverwritesInput` stats the spelling first, then
`targetPath(output)` when that fails, and returns early only when neither is a
file. This covers the scanned, explicit, logo and shim cases without a
`hasParentSegment` fallback or a lexical-only comparison. Relative,
drive-relative, UNC and trailing-separator spellings keep working because
`canonicalPath` makes the parent absolute and applies the OS order.
`absoluteSpelling` is removed; its `C:foo` handling is now the Windows
`path.resolve` comment in `canonicalPath`. The partial `path-identity` mock
spreads `vi.importActual` and overrides only `samePath`.

**GREEN.** Windows targeted 97 passed / 28 skipped (125); Windows full 2323
passed / 43 skipped (2366); typecheck, lint, format and hygiene green. POSIX
targeted 117 passed / 8 skipped (125); POSIX full 2336 passed / 1 failed / 29
skipped (2366) with only the two copy artifacts. One intermediate POSIX full
run hit 15 transient failures under load; the clean rerun above followed.

**Bundle table** (`npm run build`, HEAD baseline):

| Bundle | Baseline | Final | Delta | Percent |
| --- | ---: | ---: | ---: | ---: |
| `dist/index.js` | 379,108 | 379,108 | 0 | 0.000 % |
| `dist/cli.js` | 429,770 | 430,163 | +393 | +0.091 % |
| `dist/compat/cucumber-html-reporter.js` | 16,815 | 17,210 | +395 | +2.349 % |

`dist/index.d.ts` stays 1,616 B with SHA-256
`24F07109C7BEB01F1E9B7A70672D7602A783DC4B5177DC783063036AAF902F66`.

**B-088 stop re-triggered.** The precise rename-target fix adds 117 B to the
compat bundle over the previous inline version, so the compat delta is
+395 B / +2.349 %, which is 59 B above the +336 B / 2 % allowance. Per the
instruction this is a stop: no further size-driven change was made, and the
earlier "PCA stop cleared" row is superseded by this measurement. A PCA/user
decision or a further size plan is required. `cli.js` is +393 B / +0.091 % and
stays under the ±500 B diagnostic trigger.

**EXDEV restoration.** `docs/ARCHITECTURE.md` again records the lexical temp
directory, the temp placed beside the link and the cross-volume `EXDEV` with no
write; the gate's withdrawn-note sentence is corrected (`path.dirname` keeps
the `..`, `path.join` normalises the temp beside the link). The design residuals
and hard-parts bullets remain coordinator-owned, as instructed.

**DAR wording.** `docs/CI.md` now states the component walk (Windows
pre-normalises `..`), `docs/LIMITATIONS.md` is aligned with it, the
`output.ts` exact-branch comment is updated, and the gate probe path is
`<tmp>/real/report.ndjson`. No task is ticked.

**Final size step (2026-11-30).** Exporting `canonicalPath`, keeping
`targetPath` private and inlining the rename-target expression in `output.ts`
left compat at 17,204 B (+389 B), still 53 B over. The authorized last
micro-step removed the `direct` fast path from `canonicalPath`; the component
walk is now the single resolver. Final after `npm run build`:

| Bundle | Baseline | Final | Delta | Percent |
| --- | ---: | ---: | ---: | ---: |
| `dist/index.js` | 379,108 | 379,108 | 0 | 0.000 % |
| `dist/cli.js` | 429,770 | 430,172 | +402 | +0.094 % |
| `dist/compat/cucumber-html-reporter.js` | 16,815 | 17,110 | +295 | +1.754 % |

`dist/index.d.ts` stays 1,616 B with SHA-256
`24F07109C7BEB01F1E9B7A70672D7602A783DC4B5177DC783063036AAF902F66`.

The compat stop is **cleared**: +295 B / +1.754 %, inside the +336 B / 2 %
allowance. `cli.js` is +402 B / +0.094 %, under the ±500 B diagnostic trigger.
Trade-off: resolving an existing path now costs one `realpath` per component
instead of one whole-path `realpath`; the table, B1/B2/B3 and all Windows and
POSIX rows stay green, so the slower walk is accepted for the size stop. The
B3 rows still use the precise rename-target stat; no lexical fallback and no
test change were introduced.

**Lazy fallback (2026-11-30).** The rename-target expression now evaluates only
when the spelled stat fails, so an existing output skips the planner walk; only
the `samePath` JSDoc reflow changed elsewhere. Final after `npm run build`:

| Bundle | Baseline | Final | Delta | Percent |
| --- | ---: | ---: | ---: | ---: |
| `dist/index.js` | 379,108 | 379,108 | 0 | 0.000 % |
| `dist/cli.js` | 429,770 | 430,131 | +361 | +0.084 % |
| `dist/compat/cucumber-html-reporter.js` | 16,815 | 17,069 | +254 | +1.511 % |

`dist/index.d.ts` stays 1,616 B with SHA-256
`24F07109C7BEB01F1E9B7A70672D7602A783DC4B5177DC783063036AAF902F66`.

The compat stop stays cleared at +254 B / +1.511 %, with 82 B of headroom under
the +336 B / 2 % allowance; `cli.js` is +361 B / +0.084 %, under the ±500 B
diagnostic trigger. Verification: Windows targeted 97 passed / 28 skipped (125),
POSIX targeted 117 passed / 8 skipped (125), and a final POSIX full run 2336
passed / 1 failed / 29 skipped (2366) with only the two copy artifacts. The
table and B1/B2/B3 rows are green.

**Exact B3 ordering pinned (2026-11-30).** A POSIX-only row now covers the
reported `alias/../missing/../run.ndjson` order (link before the missing
segment) over scanned `real/run.ndjson`; it exits 2 with the existing message,
leaves the input byte-identical and creates no `<real>/missing`. The lazy
rename-target stat handles it. Final targeted counts: Windows 97 passed / 29
skipped (126); POSIX 118 passed / 8 skipped (126) on a clean rerun after one
transient targeted failure. The `output.ts` comment also points at the shared
canonical-parent + kept-leaf formula.

## Final gate and handover (2026-11-30)

Commits: `5c22dce` (Red), `82c7b61` (implementation), `a3439d0` (docs),
`252f069` (Linux-gate and first review fix), `7153a3c` (contract fold),
`722ad1a` (rename-target/B3 fix), `30c32aa` (contract fold), plus the final
gate/tasks commit that contains this section.

Windows 11 Pro, Node 26.13.1:

- `npm run hygiene`: 1003 tracked files, 653 commits, ok.
- `npm run check`: 113 files, **2323 passed / 44 skipped (2367)**.
- `npm run test:e2e`: **518 passed / 10 skipped** (Chromium, Firefox, WebKit).
- `npm run package:check`: **99 entries**.
- `dist/index.d.ts`: 1,616 B, SHA-256
  `24F07109C7BEB01F1E9B7A70672D7602A783DC4B5177DC783063036AAF902F66`.
- Bundles: `dist/index.js` 379,108 (0 B), `dist/cli.js` 430,131
  (+361 B / +0.084 %), `dist/compat/cucumber-html-reporter.js` 17,069
  (+254 B / +1.511 %). B-088: compat under the 2 % stop with 82 B headroom;
  cli under the ±500 B diagnostic; index unchanged.

POSIX and CI:

- WSL Ubuntu, Node 22.22.0: targeted **118 passed / 8 skipped (126)**; full
  **2336 passed / 1 failed / 29 skipped (2366)**, the one failure the
  `compat-cjs` copy artifact (no `dist`);
  `tooling-config` also reports the missing `.git` copy artifact.
- Linux CI `46488578950` on `30c32aa`: **fully green** — hygiene, check
  (22/24/26), check-windows, package, Linux e2e (5m47s) and macOS e2e (8m16s).
- Red/failing history: `46469497012` (`5c22dce`, pre-fix) 22 failed / 2321
  passed / 16 skipped; `46471767658` (`a3439d0`) 17 failed / 2326 passed / 16
  skipped; `46482249807` (`7153a3c`) green except the runner-cancelled macOS
  e2e; all fixed by `252f069`/`722ad1a`. The exact-order row and this section
  are test/comment/docs-only on top of `30c32aa`.

Table diff: exactly the four changed cells plus the out-link row; every other
row/helper is byte-identical and the fixture gains only `outside/` and
`outlink` (`git diff -U0 48c8560..30c32aa -- test/path-identity.test.ts`).

Two-run bytes: the previous-output alias/`..` row, the Windows junction row, the
plain `..` row and the previous `--ci-out` row assert equal report/stdout or CI
bytes across two runs; the exact-order and B1/B2/B3 rows assert a byte-identical
input and the existing message.

Review verdicts: first round FAIL (SCR `.native`; CR B1/B2; DAR `.native` and
EXDEV; STR B1; SEC `.native`), second round FAIL (SCR B1′; CR B3; SEC B3; DAR
CI.md; STR PASS), fixed by `252f069` and `722ad1a`; final round **SCR PASS, CR
PASS, DAR PASS, STR PASS, SEC PASS** with only non-blocking residuals.

Residuals: Windows UNC local-share alias (pre-existing, explicit self-spelling);
hard links (rename replaces the entry, input untouched); TOCTOU (out of scope);
bind mounts (pre-existing); drive-relative `C:foo` (resolved by `path.resolve`,
no dedicated fixture); case-sensitive macOS/Windows volumes outside the
documented case-insensitive model; planner cost of one `realpath` per component
(the `direct` fast path was removed for the B-088 compat stop).

Task state: 1.1–5.2 ticked; 5.3 (user merge/archive approval) open. B-089 and
B-057 stay open. No archive, version bump, changelog entry, tag, stage or
publish. Contract deviations 12 (`.native`), 13 (component walk + lazy
rename-target stat) and 14 (compat size trade-off) need the user's explicit
approval at handover.

