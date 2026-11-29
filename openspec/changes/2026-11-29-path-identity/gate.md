# Gate

## Pre-implementation review (PIR + DXR), 2026-11-29

Both reviewers ran blind and read-only before any production code, per tasks
1.2-1.3, against HEAD `d893356` and the contract in this directory. Two
closure rounds followed the fixes below; every verdict quoted here is the
reviewer's own.

### PIR (parity/vision) — FAIL on the first pass, PASS after folding

Blockers, all folded:

1. **`src/cli/plan.ts` was required, forbidden and a stop condition at once.**
   Folded: `proposal.md` "What Changes"/"Out of scope", `design.md` "CLI
   defaults and input pipeline", AC5 and both stop-condition lists now allow
   exactly one import line in `src/cli/plan.ts` and one in the compat shim;
   `args`/`execute`/`logo`/`cli.ts` and every other CLI file stay forbidden.
2. **Two edge-matrix rows were unbound and the audit's `..`-escape class was
   missing.** Folded: the table now fixes the fixture
   (`<root>/alias -> <root>/real/sub`, `filelink`, `dangling`, `nested/`,
   `real/x.txt`, `real/sub/leaf.txt`, `<root>/x.txt`), gives exact expected
   strings per function, and adds `<root>/real/sub/../../outside`.
3. **The Red plan was self-contradictory.** Folded: the new file is
   import-red on the unmodified tree (the module does not exist); expectations
   are validated through the AC2 caller suites and the probes below, and the
   table is green only between module creation and rewiring (a checkpoint
   inside task 3.1).
4. **AC7 repeated the B-088 defect and omitted the compat bundle.** Folded:
   per-bundle expectations for `dist/index.js`, `dist/cli.js` and
   `dist/compat/cucumber-html-reporter.js`, ±500 B is a diagnostic trigger
   (B-088), the 2 % PCA stop stays.

Non-blocking, folded: the b4 "home it inside b2 or the next CLI-adjacent
change" clause is reconciled in `proposal.md` (b2 archived 2026-11-28, B-079 is
the unrelated surviving CLI-adjacent item, the 2026-11-26 no-bundling decision
governs); "the OS split exists in all four implementations" corrected to
`realPathOf` only (the other three are lexical); AC3's boundary list now names
UNC, trailing separator, different drive and the dangling link; the module name,
B-089, the changelog and the macOS gap are closed as decisions.

Non-blocking, rejected with reason: the claim that `docs/CI.md`'s
"a symlinked or junctioned directory cannot hide a target that does not exist
yet" is now false. It is false only for the alias+`..` spelling, which needs
the POSIX `..`-after-symlink split; the missing-tail case the sentence
describes remains true. No `docs/CI.md` edit in a behaviour-free change; the
concrete `--out <root>/alias/../run.json` overwrite example and the doc-wording
trigger are recorded in B-089 instead.

### DXR (developer experience / integration) — FAIL on the first pass, PASS after folding

Blockers, all folded:

1. **Red state could not be "only the structural pin".** Folded as PIR 3.
2. **The dot-dot row was self-contradictory and unpinnable.** Folded: exact
   fixture and expected strings (`samePath` T vs `<root>/x.txt`, F vs
   `<root>/real/x.txt`; `realPathOf` `<root>/x.txt` on `win32`,
   `<root>/real/x.txt` on `posix`).
3. **The `realPathOf` Windows case claim was false.** Probed: `realpathSync`
   keeps the given spelling and the 8.3 prefix; `fs/promises.realpath` returns
   the long-form canonical case. Folded: the table says async realpath, the
   test plan compares with `await realpath(file)` or `samePath`, never
   `realpathSync` or a `tempDir()`-built `===`, and a hard-parts bullet records
   the divergence.

Non-blocking, folded: importer count (three importers, four users); the third
builtin (`node:fs/promises`); seven source files (one new, six rewired); bundle
wording per bundle incl. the compat bundle; the regression net adds
`compat-cjs`, `playwright-retry-evidence`, `playwright-source-line` and
`inputs`; provenance wording (no manifest/summary names); the structural pin
matches declarations, not idioms; the moved functions gain `export` and two are
renamed; tasks 3.1/3.2 merged with the 2.1 table as the check; B-087's fired
trigger and the deferred hoist; the DROP-IN record and substitute suites;
`plan.ts:295` citation.

Not folded, by design: the DROP-IN coordinator acceptance is recorded here
(see "Conventions"), not in `design.md`.

### Closure rounds

- Round 1: PIR closed blockers 1, 3, 4 and kept 2 open (two `isInside` cells
  were wrong: `isInside(<root>/real, <root>/filelink)` and
  `isInside(<root>/real, <root>/alias/leaf.txt)` are F, because the walk follows
  the spelling's own ancestors). DXR closed all three and named the same two
  cells plus `realPathOf(<root>/alias)`.
- Fix: the filelink row now reads T for `<root>`, F for `<root>/real`; the
  alias row reads T with parent `<root>/real/sub`, F with `<root>/real`, and
  `realPathOf(<root>/alias)` = `<root>/real/sub`. The three case rows were
  re-derived with that correction: `isInside` is lexical and T for
  `<root>/real` on every platform, only the `<root>/REAL` parent varies (T on
  `win32`/`darwin` via fold, F on `linux`); `isContained` is T for both on
  `win32`, T/F on `darwin`/`linux`; `realPathOf` on `linux` is the resolved
  spelling. The trailing-separator row marks `realPathOf` n/a (`realpath` is
  `ENOTDIR` with the separator on POSIX), and the Red checkpoint wording now
  matches the merged task.
- Final: PIR "B2 CLOSED — no remaining blocker"; DXR "all blockers CLOSED — no
  remaining blocker". **Both verdicts PASS after folding. No blocker remains.**

## Host probes and residual risk

Probes ran 2026-11-29 on Windows 11 Pro, Node 26.13.1, in the approved temporary
directory; no repo file was touched. Probed: an unprivileged directory junction
is created and `realpath`-resolved; `symlink(..., 'file')` fails with `EPERM`
without Developer Mode; `realpathSync` keeps the given case and the 8.3 prefix
while `fs/promises.realpath` returns the long-form canonical case;
`path.win32.relative` ignores case; `path.resolve` collapses `..` before a
junction is touched, so the alias+`..` split is POSIX-only. The POSIX answers in
the table are derived from the bodies, `path.posix` and the kernel's
`..`-after-symlink order, not probed on Linux here; Linux and Windows CI both
run `npm run check`, so the table executes on both, and the file-symlink rows use
a visible `context.skip` where the host refuses the link. The junction row is
never behind that probe.

One implementation-time measurement remains, bounded by AC7: the three bundle
deltas, the `dist/index.d.ts` hash and the tarball 98 → 99 entries. A bundle
delta outside ±500 B is diagnosed line by line and recorded here; above 2 %
stops and triggers PCA.

## Decisions carried into implementation

- **B-087 trigger fired (third symlink probe).** The hoist is deferred to a
  test-only hygiene pass because this contract keeps every existing test file
  byte-identical; the new test uses a local, visible probe. Recorded in
  `tasks.md` 5.2 and to be noted on the B-087 row.
- **B-089 to file at implementation** with the alias+`..` overwrite example and
  the trigger naming the next CLI output-path or attachment-root (B-058)
  change, or the next `docs/CI.md` containment-wording edit.
- **DROP-IN classification (coordinator acceptance needed).** The change edits
  `src/input/playwright.ts` and `src/compat/cucumber-html-reporter.ts` by
  import-line rewiring only; no adapter, shim, root, cap or output behaviour
  moves. Per `docs/DROP-IN-VALIDATION.md` ("record in the change why the host
  rows were not run"), no host row runs now; the substitute suites are
  `playwright`, `playwright-retry-evidence`, `playwright-source-line`,
  `compat`, `compat-sidecar`, `compat-cjs` and `cli-plan-paths`. If the
  coordinator does not accept this, rows 1 and 3 run before merge and block.
- **No changelog entry**, **no macOS unit job** (the `darwin` fold is unchanged
  code; a platform stub would pin a hybrid no host has), **module name
  `src/path-identity.ts`**, **`isMainModule` stays unfolded** — all recorded as
  decisions in `design.md`.

Open for implementation: no blocker remains. No production code has been
written; the change awaits user approval of the spec.

## Implementation and gate, 2026-11-29

Contract commit: `0811238`. Implementation history on `main`:

- `600b13a` — `test(path): pin the path-identity seam contract red (B-057)`.
  Red state on the unmodified tree: `npx vitest run test/path-identity.test.ts`
  fails collection with `Cannot find module '../src/path-identity.js'`
  (0 tests collected, exit 1). The Red state is import-red, not
  "only the structural pin", as the design states.
- `0431243` — `refactor(path): extract the shared path-identity leaf (B-057)`.
  Eight files: the new `src/path-identity.ts`, the six import rewires, and the
  Red test's one-line lint title fix.

The Red test was lint-red at HEAD after its own commit: `vitest/valid-title`
rejected `it(row.name, …)`. The owning Red worker changed only the title
expression to ``it(`path identity: ${row.name}`, …)``; a bare template literal
failed `typescript(no-unnecessary-template-expression)`, so the static prefix
is the minimal form that satisfies both rules with `--max-warnings=0`. No
expectation, assertion, fixture, skip condition or import changed. This is the
only edit to the new test file after 600b13a.

### TDD checkpoint (task 3.1)

After creating `src/path-identity.ts` and before rewiring the six imports,
`npx vitest run test/path-identity.test.ts` was
`6 failed | 49 passed | 7 skipped (62)`: the table was green and only the
structural-pin tests failed. (`adds src/path-identity.ts` necessarily passes
once the module exists; six, not seven, pins can fail.) After rewiring:
`55 passed | 7 skipped (62)`. The 7 skips are the file-symlink/dangling rows
(`symlink(..., 'file')` is `EPERM` on this Windows host); the junction rows
ran.

### Gate numbers

- `npm run hygiene`: `checked 981 tracked files and 618 commits`, `ok`.
- `npm run check`: green. Typecheck (both projects), oxlint `--max-warnings=0`,
  knip (all four exports have a production consumer), oxfmt, build, and
  coverage at the existing thresholds:
  statements 95.3 % (4933/5176), branches 88.68 % (4114/4639),
  functions 97.38 % (931/956), lines 96.63 % (4477/4633).
- Unit suite: 111 files, 2279 passed, 22 skipped (7 new host skips + 15
  pre-existing host/platform skips); no existing test edited, skipped or
  loosened.
- `npm run test:e2e` (required by the coordinator for this change): 518 passed,
  10 skipped, three engines (chromium, firefox, webkit), 2.5 min.
- Verbatim move proof: brace-matched bodies from `git show 600b13a:<file>`
  compared with the new module are byte-identical for all seven moved bodies
  (`foldCase` 113 B, `existingRealPath` 80 B, `canonicalPath` 390 B, `samePath`
  51 B, CLI `isInside` 204 B, loader resolver 91 B, Playwright predicate
  197 B), including the two-line `canonicalPath` comment. The only
  declaration-line edits are the gained `export`s and the two renames.

### Byte and package proofs (AC6/AC7)

Baseline built at `0811238` before the move; after built from `0431243` with
`npm run package:check` (build + pack + publint + attw).

| Artifact | Before | After | Delta | % |
| --- | --- | --- | --- | --- |
| `dist/index.js` | 379,001 B | 379,092 B | +91 B | +0.0240 % |
| `dist/cli.js` | 427,825 B | 427,914 B | +89 B | +0.0208 % |
| `dist/compat/cucumber-html-reporter.js` | 16,544 B | 16,600 B | +56 B | +0.3385 % |
| `dist/index.d.ts` | 1,616 B | 1,616 B | 0 B | 0 % |

All three bundle deltas are inside the ±500 B diagnostic trigger and far below
the 2 % stop, so no PCA trigger. `dist/index.d.ts` SHA-256 is
`24f07109c7beb01f1e9b7a70672d7602a783dc4b5177dc783063036aaf902f66` before
and after — byte-identical (AC6).

`npm run package:check`: `99 entries` (98 → 99). `dist/path-identity.d.ts`
(1,076 B) appears; `dist/output.d.ts` no longer declares `samePath`; no other
source module was added, so no other declaration file can be new.

### DROP-IN classification (approved)

The coordinator/lead approved the written exception in
`docs/DROP-IN-VALIDATION.md` ("record in the change why the host rows were not
run"): `src/input/playwright.ts` and `src/compat/cucumber-html-reporter.ts`
change by import-line rewiring only — no adapter, shim, root, cap, skip-reason
or output behaviour moves. Rows 1 (Seed-Test/compat) and 3 (Playwright) were
not run. The substitute suites are `playwright`, `playwright-retry-evidence`,
`playwright-source-line`, `compat`, `compat-sidecar`, `compat-cjs` and
`cli-plan-paths`, all green. The next tag re-runs the full host matrix.

### Platform table status

- Windows (this host, Windows 11, Node 26.13.1): 55 passed, 7 skipped. The
  junction and every non-symlink edge row ran; the file-symlink and dangling
  rows skipped visibly because `symlink(..., 'file')` raises `EPERM` without
  Developer Mode.
- Linux: the table runs in CI `check` (Linux, Node 22/24/26). Result recorded
  below once the run for `0431243` completes.
