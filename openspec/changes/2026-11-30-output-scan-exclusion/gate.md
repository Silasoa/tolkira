# Gate

## Pre-implementation review (PIR + DXR), 2026-11-30

Both reviewers ran blind and read-only before any production code, per
`AGENTS.md` and `docs/agents/review.md`, against HEAD `fb08201` and the contract
in this directory. The first pass returned FAIL for both; the blockers were
folded into the contract and the reviewers confirmed the closure.

### PIR (parity/vision) — FAIL on the first pass

The first pass accepted the core decision (exclude, not fail early) and the
content-prefix boundary, but found four blockers:

1. **The executor change broke an existing test.** The first draft changed
   `resolveInputFiles` to take an options argument. `test/cli-execute.test.ts:263`
   asserts `resolveInputFiles` is called with exactly `['input.ndjson']`, and
   `:264-265` assert the exact `ResolvedInputs` object and `files` array. AC4
   and the stop conditions forbid editing that test.
2. **The `.json` fixtures hid the executor half.** A scanned `.json` with HTML
   content is `skip` in `src/input/detect.ts:124-134`, so the second run passes
   even if the executor is not fixed. Only `.ndjson`/`.jsonl` reaches
   `messages-validation` and throws.
3. **The alias/`..` row was the wrong layout.** With `alias -> results`,
   `alias/../report.json` resolves to the parent of `results`, not to
   `results/report.json`. The true B-089 layout is a scanned `real/` with
   `alias -> real/sub`; the first draft did not exercise it and a content-blind
   exclusion could silently drop a real input.
4. **The case-insensitive claim was not delivered.** `realPathOf` is a plain
   `realpath` with no case fold; `samePath` folds on Windows and macOS. A
   case-variant output spelling could miss the exclusion on macOS.

Non-blocking findings: no writer-prefix pin; the prefix is exact and
case-sensitive; the `--json`-only residual was understated; an empty
pre-created output still blocks; the six-output filter includes four
unreachable families; the proposal lacked the "no remote issue" line and the
B-058 split note; tasks 1.2/1.3 were ticked before the verdicts; the JUnit
claim was too broad; the compat-shim residual was not named; the
`generateReport` assertion must use the resolver's sorted order.

### DXR (developer experience / integration) — FAIL on the first pass

The first pass confirmed the call sites, the prefix/writer match, the existing
real-input guard and the no-default-scan/no-API/no-shim/no-B-058 claims, but
found four blockers:

1. **POSIX `alias/../` could drop a real input.** The content-blind exclusion
   could remove a real input that the planner's lexical `samePath` did not
   recognise, then write the report over it. The spec still promised the input
   blocks.
2. **The end-to-end tests did not exercise the executor exclusion** (the same
   `.json` skip as PIR 2).
3. **The alias/`..` row passed without proving the exclusion** and the
   "passes on both platforms" claim was false/ambiguous.
4. **The spec's case-insensitive requirement was unconditional**; Linux is
   case-sensitive.

Non-blocking findings: the prefix disjointness needed a four-format guard
table; the proposal needed the no-remote-issue line and ADR 0006; the B-065
trigger's B-058 split needed recording; B-089's trigger needed a decision; the
helper citation was imprecise; the tasks/design real-input row contradicted
each other; the estimate was too low; the docs headings and LIMITATIONS rows
needed naming; "no public export" should say "no package export"; the
TOCTOU/`shortcut:` comment; the ESM API and shim residuals.

### Fold

| Blocker | Folded into |
| --- | --- |
| PIR 1 / `resolveInputFiles` signature | The executor filters the resolved list after the existing one-argument call; `withoutWrittenOutputs` returns the original `ResolvedInputs` when it removes nothing, so `test/cli-execute.test.ts:262-265` stays untouched. The prefix helper moved to `src/input/files.ts` to avoid the partial `../src/output.js` mock. |
| PIR 2 / DXR 2 / `.json` hides the loader | End-to-end rows use `--out results/report.ndjson` and `--ci-out results/summary.jsonl`; a `.json` row remains as the planner-only pin. The Red state now fails in `parseMessages` without the executor filter. |
| PIR 3 / DXR 1 / DXR 3 / alias/`..` | The test row uses the true B-089 layout (scanned `real/`, `alias -> real/sub`, first run `real/report.ndjson`, second run `alias/../report.ndjson`), POSIX-only for the success assertion, with a Windows lexical counterpart. The executor filter is content-aware: a real input at an excluded path is loaded, not dropped. The spec carves out B-089's overwrite; the design records it. |
| PIR 4 / DXR 4 / case | `pathKey` in `src/path-identity.ts` folds an already-resolved path with the same `foldCase` as `samePath`; the spec says "case variants on a case-insensitive host (Windows and macOS)"; the test gates the row and asserts the report and `--json` bytes. |
| Writer pin | AC9 and test row 11: the generated report HTML and CI Markdown return true from `hasWrittenOutputPrefix`; the legacy JSON, NDJSON, JUnit XML and Playwright JSON fixtures return false. |
| Four-format guard | Test row 4: legacy JSON, NDJSON, JUnit XML and Playwright JSON at the output path still exit 2. |
| Residuals | `docs/LIMITATIONS.md` names the `--json`-only/different-output residual, the empty pre-created output, the library API and shim, and the 16-byte output read. |
| Proposal conventions | "No remote tracking issue is open; the tracker is `docs/BACKLOG.md` B-065"; the B-058 split is recorded; ADR 0002/0005/0006 are cited in the design. |
| Estimate | Re-based to 6-8 h, test ≈ 260 lines, spec delta ≈ 150 lines. |

### Closure rounds

- **Round 1:** both reviewers returned FAIL. The four blockers above were
  folded.
- **Round 2:** both returned FAIL on contract issues that survived the first
  fold:
  - the spec said both "a supported input at the output path is rejected" and
    "a real input at an excluded path is loaded", which contradicts itself for
    an ordinary spelling;
  - the content-aware "keep a real input" branch had no acceptance test;
  - "no new option" contradicted the internal `isWrittenOutput` option;
  - the Windows B-089 expected result was undefined (the second run's output is
    the lexical parent, so the old `real/report.ndjson` is a different file and
    would fail in the loader);
  - AC5/test row 7 asserted the private resolved list, which the CLI does not
    expose;
  - two spec scenarios over-promised the alias/`..` behaviour.
- **Fix:** the spec is split into "Exclude explicit output paths from the
  directory scan" (input list), "Recognize a previous output at an output path"
  (ordinary spelling) and "Keep a real input at an excluded path" (alias/`..`,
  B-089). AC10 and test row 10 pin the keep branch on POSIX and the Windows
  lexical counterpart. The Windows B-089 row uses both runs with
  `alias/../report.ndjson` and asserts the platform-specific written path.
  AC5/test row 7 use `.ndjson` and the report/`--json` bytes, not the private
  resolved list. "No new CLI option" is used consistently; `isWrittenOutput`
  is explicitly internal. The scenarios are qualified for ordinary vs
  alias/`..`. The tasks are split into ≤2 h chunks and the source estimate is
  +90/−5.
- **Round 3:** PIR returned PASS with no remaining blockers. DXR returned FAIL
  on one remaining normative wording conflict: the spec said a real input at an
  ordinary output path was "not included", "excluded", "kept" and "rejected" at
  the same time. Fixed: the directory-input and exclude rules now say "a
  previous output at" the explicit output path; the keep rule is scoped to the
  executor-excluded POSIX alias/`..` path; the ordinary spelling remains the
  planner-qualified rejection.
- **Round 4:** DXR returned PASS with no remaining blockers. The only note was
  bookkeeping: the TDD headline said 2-3 h while the three chunks summed to
  3.5 h. Fixed: task 2.1 is ≤1.5 h, so 1.5 + 1 + 0.5 = 3 h.

### Final verdicts

- **PIR — PASS, no remaining blocker.** The spec split (input-list exclusion,
  ordinary-spelling rejection, alias/`..` keep) is coherent; the executor test
  survives the one-argument call and the original-object return; the
  `.ndjson`/`.jsonl` rows are red in the loader; the alias/`..` previous-output
  and real-input rows are the true B-089 layout; the case rule uses `pathKey`;
  the non-blocking findings are folded.
- **DXR — PASS, no remaining blocker.** The ordinary-vs-alias spec conflict is
  gone; AC3 ordinary rejection, AC5 no private resolved-list assertion, AC9
  writer pin and AC10 keep branch are aligned; the Windows B-089 row uses both
  runs with the alias/`..` spelling; no new CLI option; the helper home avoids
  the partial `src/output.js` mock; `pathKey` reuses `foldCase`.

The remaining B-089 alias/`..` explicit-input overwrite is intentional, out of
scope and pinned by AC10: the filter loads the real input instead of dropping
it, and the write still replaces it on POSIX. The user/coordinator must accept
that carve-out or expand the scope to change `samePath`.

## Host probes

The reproduction ran on 2026-11-30 on Windows 11 Pro, Node 26.13.1, with the
built `dist/cli.js` from HEAD `fb08201` and
`test/fixtures/messages/screenshot.ndjson`. The temporary root was the approved
temporary directory; no repository file was touched.

| Probe | Command (abridged) | Result |
| --- | --- | --- |
| First `.json` run | `node dist/cli.js results --out results/report.json --json` | exit 0, report written |
| Second `.json` run | same | exit 2, `--out must not overwrite an input file` |
| First `.ndjson` run | `node dist/cli.js results --out results/report.ndjson --json` | exit 0, report written |
| Second `.ndjson` run | same | exit 2, `--out must not overwrite an input file` |
| Loader half | `node dist/cli.js results --out <root>/report.html --json` with the previous `results/report.ndjson` present | exit 1, `Invalid Cucumber Messages on line 1 of ...report.ndjson: Unexpected token '<', "<!doctype html>" is not valid JSON` |
| First `.json` CI run | `node dist/cli.js results --out <root>/report.html --ci markdown --ci-out results/summary.json` | exit 0 |
| Second `.json` CI run | same | exit 2, `--ci-out must not overwrite an input file or the logo` |

The `.ndjson` loader probe is the proof that a `.json`-only fixture would not
exercise the executor half.

## Validation and hygiene

- `openspec validate 2026-11-30-output-scan-exclusion --strict`: valid, five
  deltas (two MODIFIED, three ADDED) in `cli-api`.
- `npm run hygiene`: `checked 996 tracked files and 634 commits`, `ok` (the
  seven new contract files are staged and included).

## Decisions carried into implementation

- **Exclude, not fail early.** The first run works today; the prefix guard
  keeps the real-input test and the existing message.
- **Prefix set `<!doctype html>` and `## `.** The PDF prefix is not needed
  because `--pdf` inside a directory is rejected before the scan.
- **Helper home `src/input/files.ts`.** It avoids the partial `src/output.js`
  mock in `test/cli-execute.test.ts`; `src/output.ts` already imports from it.
- **`pathKey` in `src/path-identity.ts`.** It reuses `foldCase`; `samePath`
  and the four existing functions are untouched.
- **B-089 stays open.** The executor filter loads a real input instead of
  dropping it; the planner's alias/`..` overwrite remains; the spec carves it
  out; the backlog row records the fired trigger at implementation.
- **DROP-IN classification (coordinator acceptance needed).** No host row
  applies: this is CLI path policy, not an input adapter, report shell,
  print/PDF/email or compat-shim change. The substitute suites are the CLI and
  input suites plus the new test. If the coordinator does not accept this, rows
  1 and 2 run before merge and the result is recorded; the next tag re-runs the
  full matrix regardless.
- **No changelog in this change.** The release prep adds one `Fixed` line
  naming B-065.
- **No package export.** `pathKey` and `hasWrittenOutputPrefix` are internal
  module exports; `src/index.ts` and the `exports` map are untouched.

Implementation is committed at `88dfbea`; the Green gate and review record
follow.

## Red state (TDD-Red), 2026-11-30

New file `test/cli-output-scan.test.ts` only; no existing test, suite, fixture
or snapshot was edited, skipped or loosened. Host: Windows 11 Pro, Node
26.13.1, HEAD `2b43cc1`.

`npx vitest run test/cli-output-scan.test.ts`:

```text
 RUN  v5.1.1 <repo root>

 ❯ test/cli-output-scan.test.ts (15 tests | 8 failed | 1 skipped) 183ms
   ❯ previous outputs beside real inputs (3)
     × excludes a previous report from the next directory run 37ms
     × excludes a previous CI Markdown file from the next directory run 22ms
     × excludes a previous .json report from the planner guard 13ms
   ❯ output spelling matrix (4)
     × excludes the previous report through a relative spelling 11ms
     × excludes the previous report through a literal .. spelling 14ms
     × excludes the previous report through a case variant 12ms
     × excludes the previous report through a linked parent 12ms
   ❯ default scan and writer prefixes (2)
     × pins the written-output prefixes to the report and CI writers 8ms

 Test Files  1 failed (1)
      Tests  8 failed | 6 passed | 1 skipped (15)
```

Failure headlines (all second runs exit 2 at the planner; the message is the
existing collision text):

```text
FAIL  ... > excludes a previous report from the next directory run
  AssertionError: tolkira: --out must not overwrite an input file
FAIL  ... > excludes a previous CI Markdown file from the next directory run
  AssertionError: tolkira: --ci-out must not overwrite an input file or the logo
FAIL  ... > excludes a previous .json report from the planner guard
  AssertionError: tolkira: --out must not overwrite an input file
FAIL  ... > excludes the previous report through a relative spelling
  AssertionError: tolkira: --out must not overwrite an input file
FAIL  ... > excludes the previous report through a literal .. spelling
  AssertionError: tolkira: --out must not overwrite an input file
FAIL  ... > excludes the previous report through a case variant
  AssertionError: tolkira: --out must not overwrite an input file
FAIL  ... > excludes the previous report through a linked parent
  AssertionError: tolkira: --out must not overwrite an input file
FAIL  ... > pins the written-output prefixes to the report and CI writers
  AssertionError: expected 'undefined' to be 'function' // Object.is equality
```

The writer pin fails because `src/input/files.ts` does not export
`hasWrittenOutputPrefix` yet; it is imported dynamically so the missing export
fails that row alone, not module collection for the file.

Rows that pass as guards on this host: the three new real-input table rows
(legacy JSON, JUnit XML, Playwright JSON; exit 2, input bytes unchanged), the
default resolver scan, and the Windows AC10 keep row. The B-089 previous-output
row passes on Windows with the platform-specific written path
(`<root>/report.ndjson`); its POSIX success path cannot run on this host. The
POSIX AC10 keep row is visibly skipped by `it.skipIf`.

Deviation from the planned Red grouping: row 8 (linked parent) is red on HEAD,
not a passing guard. The planner's `samePath` resolves the junction, so the
second run is rejected before the executor; AC5 requires the prefix check at the
planner and the row stays as written. Row 9's POSIX half and row 10's POSIX half
are proven on the Linux CI host (see the CI and Green sections); neither
assertion was loosened.

Regression net on the unmodified tree, exact suites named in `design.md`
(`cli-plan`, `cli-plan-options`, `cli-plan-paths`, `cli-execute`, `cli-edge`,
`cli-ci`, `cli-artifacts`, `cli-history`, `cli-history-window`, `cli-baseline`,
`cli-email`, `cli-pdf`, `cli-static`, `cli-locale`, `cli-size-warning`,
`cli-equivalence`, `input-resolve-scan`, `inputs`, `path-identity`,
`playwright`, `playwright-retry-evidence`, `playwright-source-line`,
`attachment`, `attachment-diagnostics`, `compat`, `compat-sidecar`,
`compat-attachments`, `capabilities`):

```text
 Test Files  28 passed (28)
      Tests  744 passed | 14 skipped (758)
   Duration  5.32s (tests 81%, import 15%, transform 3%, worker 1%)
```

The 14 skips are the pre-existing platform/host skips; no existing assertion
was deleted, skipped or loosened.

### CI proof for the POSIX rows

CI run `46421915174` on `7770a24` (before the fixer commit) was fully green:
`check` on Node 22/24/26, `check-windows`, `hygiene`, `package`, `e2e` and
`e2e-macos`. The Linux `check` log shows
`test/cli-output-scan.test.ts (15 tests | 2 skipped)`. On Linux the only skips
are the `win32`/`darwin` case row and the Windows-only AC10 row, so the POSIX
B-089 previous-output row and the POSIX AC10 keep row ran and passed. The
Windows `check-windows` log shows the same file with two skips: the POSIX-only
keep row and the cross-drive relative row; the case, junction and Windows AC10
rows ran.

## Green gate, 2026-11-30

Host: Windows 11 Pro, Node 26.13.1, npm 10.8.2, HEAD `65d99f4` (final code).

| Gate | Result |
| --- | --- |
| `npm run hygiene` | `checked 997 tracked files and 643 commits`, `ok` |
| `npm run check` | green: i18n 24 tests, assets, typecheck, lint, knip, format, build; unit 113 files / 2,317 passed / 23 skipped (2,340); coverage statements 95.28 %, branches 88.7 %, functions 97.3 %, lines 96.61 % |
| `npm run test:e2e` | 518 passed, 10 skipped, 176 tests on each of chromium, firefox and webkit, 2.0 min |
| `npm run package:check` | 99 tarball entries |
| `openspec validate ... --strict` | valid, five deltas (two MODIFIED, three ADDED) |
| `git diff 2b43cc1..HEAD -- test/cli-execute.test.ts test/cli-plan-paths.test.ts test/cli-edge.test.ts test/fixtures` | empty |

### Behaviour proof (AC1-AC3, AC5, AC10)

`test/cli-output-scan.test.ts` is the committed contract: 18 tests, on Windows
17 passed and 1 skipped (the POSIX-only keep row). It covers the two-run
`.ndjson` report, the two-run `.jsonl` CI Markdown, the `.json` planner row, the
four real-input guard formats, relative/absolute/`.`/literal `..`/case/linked
spellings, the POSIX and Windows B-089 rows, the default resolver scan, the
writer-prefix table (true for the generated report/CI bytes and the exact
prefixes; false for 0 bytes, uppercase doctype, BOM, a short prefix, the four
input fixtures and a missing path) and the case-folded sibling regression row
(an approved previous output at a case variant followed by a real input still
returns `true`).

The same rows were replayed against the built `dist/cli.js` in a fresh temporary
root per scenario:

```text
report.ndjson: run1 exit=0 reportSHA=C67FEDFE...A204 jsonSHA=d7a4329b...1c58
report.ndjson: run2 exit=0 reportSHA=C67FEDFE...A204 jsonSHA=d7a4329b...1c58
report.ndjson: reportEqual=True jsonEqual=True stderr2empty=True
summary.jsonl: run1 exit=0 ciSHA=53A0CC31...0EB51 jsonSHA=d7a4329b...1c58
summary.jsonl: run2 exit=0 ciSHA=53A0CC31...0EB51 jsonSHA=d7a4329b...1c58
summary.jsonl: ciEqual=True jsonEqual=True stderr2empty=True
report.json: run1 exit=0 run2 exit=0 reportEqual=True stderr2empty=True
legacy JSON: exit=2 unchanged=True stderr=tolkira: --out must not overwrite an input file
NDJSON: exit=2 unchanged=True stderr=tolkira: --out must not overwrite an input file
JUnit XML: exit=2 unchanged=True stderr=tolkira: --out must not overwrite an input file
Playwright JSON: exit=2 unchanged=True stderr=tolkira: --out must not overwrite an input file
```

The first run's report and `--json` bytes are also asserted equal to
`generateReport` on the same explicit inputs in the resolver's sorted order
(`test/cli-output-scan.test.ts:154-160`).

### Byte and package proof (AC4, AC6)

- The 28-suite regression net stays green; no existing test, fixture, snapshot
  or golden changed.
- `dist/index.js`: 379,092 -> 379,108 B (+16 B, +0.004 %).
- `dist/cli.js`: 427,914 -> 429,770 B (+1,856 B, +0.434 %), outside the ±500 B
  soft range; diagnosed as the new prefix helper, the executor filter, the
  predicate wiring and the exact-path guard (B-088 per-bundle rule). It is far
  below the 2 % PCA stop.
- `dist/compat/cucumber-html-reporter.js`: 16,600 -> 16,815 B (+215 B, +1.29 %
  against pre-B-065; +271 B / +1.64 % since b3), under both the ±500 B soft
  range and the 2 % stop. The first B-065 build had pulled the prefix helper
  into this bundle (17,358 B, +4.57 %); the predicate fix removed it. See the
  PCA section for the pre-fix over-stop and its closure.
- No hot path, streaming or memory change.
- `dist/index.d.ts` is byte-identical: SHA-256
  `24F07109C7BEB01F1E9B7A70672D7602A783DC4B5177DC783063036AAF902F66`.
- `dist/input/files.d.ts` gains `hasWrittenOutputPrefix`;
  `dist/path-identity.d.ts` gains `pathKey`; no new tarball entry (99).
- `--help` and `--capabilities` stdout are byte-identical to the CLI built at
  `2b43cc1` (SHA-256 `85185F21...8FDA` and `664BC86E...3FAC`).

## DROP-IN classification (accepted)

No DROP-IN host row applies: this is CLI path policy, not an input adapter, the
report shell, print/PDF/email or the compatibility shim. The substitute suites
are every `cli-*` suite, `input-resolve-scan`, `inputs`, `path-identity`,
`playwright*`, `attachment*`, `compat*`, `capabilities` and the new
`test/cli-output-scan.test.ts`; the full three-engine e2e ran as well. The
written exception follows `docs/DROP-IN-VALIDATION.md` ("record in the change
why the host rows were not run"). The next tag re-runs the full host matrix.

## Post-implementation review, 2026-11-30

Five reviewers ran blind and read-only in one parallel batch over the spec and
`git diff 2b43cc1..HEAD`.

| Reviewer | Verdict | Main outcome |
| --- | --- | --- |
| SCR — Spec-Compliance | PASS | AC1-AC10 are met and exercised; the Red file is byte-identical at `7770a24`; no stop condition fired; Linux CI proves the POSIX rows. |
| CR — Code Review | PASS | Correctness, FileHandle lifecycle, UTF-8 boundary, false fallback, object identity, ordering, performance and public surface are sound; no code blocker. |
| DAR — Docs & Agent-Readability | FAIL (closed) | The docs still claimed six recognized output families, omitted "ordinary spelling" in `ARCHITECTURE`, and kept stale "stats without reading content" claims; one local path in this gate. All closed by `fe15fd4` and `65d99f4`; final DAR PASS. |
| STR — Structure/Test-Health | PASS | Helper homes, module layout and the 15-test matrix reviewed here (17 after the DAR fixer, 18 after the CR fixer) are proportionate; the fourth symlink probe is honestly recorded; the exact-object test pin is a future test-hygiene item. |
| SEC — Security | PASS | The prefix is disjoint from every loadable input; explicit inputs are never excluded; B-058 roots/caps/lstat/realpath are untouched; TOCTOU is a data-loss guard, not a trust boundary. |

Fixer `fe15fd4` (separate worker) folded the DAR blockers and the cheap
non-blockers: the spec and docs now name `--out`/`--ci-out` as the recognized
families and keep the four-family executor filter as defensive; the POSIX
alias/`..` residual for PDF/history/manifest is documented; the stale
"no content read" claims in `ARCHITECTURE`, `AGENT-INTERFACE` and `GLOSSARY`
are corrected; the local path and the delta count in this gate are fixed; the
case row is gated to `win32`/`darwin` and uppercases only the basename; the
writer-prefix table now pins 0/uppercase/BOM/short/missing cases; `.` and
empty-pre-created-output rows are added; B-087 names the fourth probe; two
source comments are clarified. No production behaviour, `samePath`, B-089 or
the executor's six-family filter changed. The full gate above was re-run after
the fixer.

Recorded, not changed:

- **Directory with only the previous output.** The second run now exits 1 with
  `No supported report files found.` and leaves the output untouched, instead
  of the old exit 2 collision. The output is correctly not an input; documented
  in `docs/LIMITATIONS.md`, not pinned, because it is an incidental empty-input
  outcome rather than a promised rejection.
- **macOS `foldCase` branch.** No macOS unit job exists; `e2e-macos` is browser
  only. The design records this; the Windows case row and the shared `samePath`
  fold are the executed proof.
- **Explicit-input alias/`..`.** The executor's explicit branch is a defensive
  second guard; the planner rejects ordinary explicit inputs and B-089's
  remaining overwrite is unchanged.
- **Reference-identity pin.** `test/cli-execute.test.ts` uses `toBe(resolved)`
  and `toBe(resolved.files)`; the original-object return exists for that test.
  A future test-hygiene pass can move it to deep equality (B-057 area), not
  this change.

### DAR closure

The DAR re-review on `a58ce41` found one remaining gate wording error (it said
four output families were unrecognized at the alias/`..` spelling; `--email`
shares the `<!doctype html>` prefix, so only PDF, history and manifest are
unrecognized) and two record labels. Fixer `65d99f4` corrected the residual to
three families, the STR test count, the `LIMITATIONS` planner-only wording and
the alias claims in the design/proposal. The final DAR re-review on `65d99f4`
returned **PASS**: the prior four DAR blockers and the three follow-up fixes are
closed. The final test matrix is 18 rows.

## PCA (accumulated), 2026-11-30

The PCA counter reached 3 since the last PCA (b3 sidecar reader, PCA PASS):
b4 path identity, B-066 locale gate, B-065 output scan.

**Verdict: FAIL on B-065** on the two findings below; b4 and B-066 PASS.

**Final verdict: PASS** after the B1/B2 fixer (`0a4999b`) and the CR
conditional-break fixer (`65d99f4`); the counter is reset to 0. The exact
spelling keeps the scan gain, the case-folded sibling is safe, and the compat
bundle is back under the 2 % stop.

- **B1 — directory scan after an approved output.** `src/output.ts` used
  `continue` after `hasWrittenOutputPrefix` approved a previous output, so the
  loop canonicalised every remaining file in that directory. Measured with
  1,001 files and the previous output first: the second run made 10,002
  `realpathSync` calls and took 1,622–1,645 ms, against 895–999 ms on the first
  run. The first fix `break`s out of the directory scan after an approved match.
  The CR closure re-check then found the unconditional `break` order-dependent
  on a case-sensitive volume: a case-folded sibling can be a real input, and
  when it is yielded after the approved case variant the `break` skips it, the
  planner allows, and the write replaces it. The fix stops only when the
  approved match is the exact output spelling
  (`path.resolve(file) === outputPath`) and otherwise continues scanning, so a
  case-folded sibling still returns true and the planner rejects. For the common
  exact/relative-normalised spelling the measurement is preserved: the PCA
  closure re-check measured 913–997 ms second run with 2 sync calls, matching
  the first run; the case-variant spelling keeps the pre-existing bounded O(N)
  scan (1,657 ms, 2,002 sync calls) and is the correctness price, not a new hot
  path. External behaviour is unchanged for the ordinary and AC10 rows: the
  second run succeeds with identical bytes, a real input at an ordinary output
  path exits 2, a case-folded real input is kept and included by the executor,
  and AC10 still loads the real input at the POSIX alias/`..` spelling. The
  remaining B-089 overwrite is unchanged and documented.
- **B2 — prefix helper in the compat bundle.**
  `dist/compat/cucumber-html-reporter.js` imported `outputOverwritesInput`,
  and `src/output.ts` imported `hasWrittenOutputPrefix`; the compat bundle grew
  from 16,600 to 17,358 B (+758 B, +4.57 %, above the 2 % stop). The boolean
  option is replaced by an `isWrittenOutput` predicate supplied by
  `src/cli/plan.ts`, so `src/output.ts` no longer imports the helper. The helper
  was already in the CLI bundle, so `dist/cli.js` stays near its current size.
  Final: 16,815 B (+215 B / +1.29 % against pre-B-065; +271 B / +1.64 % since
  b3), under the 2 % stop; the helper body and prefix strings are absent from
  the compat bundle. It still carries an unused `open` import (~6 B, no call,
  no I/O); harmless cleanup note.

Bundle measurements:

| Build | `dist/index.js` | `dist/cli.js` | `dist/compat/cucumber-html-reporter.js` |
| --- | --- | --- | --- |
| b3 (last PCA) | 379,001 B | 427,825 B | 16,544 B |
| pre-B-065 | 379,092 B | 427,914 B | 16,600 B |
| pre-fixer `a58ce41` | 379,108 B | 429,683 B | 17,358 B |
| B1/B2 fixer `0a4999b` | 379,108 B | 429,710 B | 16,755 B |
| CR fixer / HEAD `65d99f4` | 379,108 B | 429,770 B | 16,815 B |

`dist/index.d.ts` stays byte-identical; the tarball keeps 99 entries; the unit
suite is 2,317 passed / 23 skipped; e2e is 518 passed / 10 skipped; the stress
bytes are identical. B1/B2 fixer `0a4999b`; CR conditional-break fixer
`65d99f4`. **Final PCA verdict: PASS; counter reset to 0.**

## CR closure, 2026-11-30

**Final verdict: PASS.** The CR closure re-check returned FAIL on one data-loss
edge introduced by the PCA B1 fix; the conditional break below closes it. The unconditional `break` after an approved previous output is
order-dependent on a case-sensitive macOS APFS volume (or a per-directory
case-sensitive Windows directory): a real input at the ordinary output spelling
and a previous HTML output at a case variant both match `samePath`; if the case
variant is yielded first, `break` skips the real input, the planner allows, and
the write replaces it. The old unconditional `continue` was order-independent
but caused the PCA B1 scan cost.

Fix (`src/output.ts`): after `options.isWrittenOutput` approves the matched
file, stop the directory scan only for the exact output spelling
(`path.resolve(file) === outputPath`); otherwise continue scanning, so a
case-folded sibling that is a real input still returns `true` and the planner
rejects with the existing message. The false-predicate branch, the outer inputs
loop, the logo/explicit-input checks and the `--email` call are unchanged. The
common exact/relative-normalised spelling still stops, so the PCA B1 gain is
preserved.

Regression test (`test/cli-output-scan.test.ts`, last row): mocks
`collectReportFiles` to yield `REPORT.NDJSON` (approved previous output) then
`report.ndjson` (real input), mocks `samePath` to `true`, and asserts
`outputOverwritesInput` returns `true`. It fails with the unconditional `break`
(returns `false`) and passes with the conditional one; the other 17 rows and
the existing suite are unchanged.

Gate re-run on the CR fixer: `test/cli-output-scan.test.ts` 17 passed / 1
skipped (18); full unit 2,317 passed / 23 skipped (2,340); typecheck, lint,
`format:check`, build and hygiene green. Bundle sizes are in the PCA table
above: index flat, CLI +60 B, compat +60 B versus the B1/B2 fixer, and the
compat bundle is back below the 2 % stop at 16,815 B versus the 16,600 B
pre-B-065 baseline.

Coordinator record: the final CR re-review on `65d99f4` returned **PASS** and
closed the prior CR FAIL. The exact-spelling break is a scan difference, not a
data-loss path: a case-folded real sibling is kept and included by the executor,
while the only remaining data-loss path is the documented B-089 alias/`..`
overwrite. No new blocker.

## Residuals and handover

- **B-089 remains open.** A real input at the POSIX alias/`..` spelling is
  loaded (not dropped) and then replaced; AC10 pins both platforms. The
  explicit-input overwrite is not fixed here.
- **Current-run-only.** A previous output not named by this run is still
  scanned; `.ndjson`/`.jsonl` then fails in the loader and an HTML `.json` is
  skipped. Three output families (PDF, history, manifest) at the alias/`..`
  spelling are not recognized.
- **B-058 stays open.** Attachment roots, caps, the `lstat` leaf refusal, the
  `realpath` containment and the skip-reason order are untouched.
- **Case-variant/alias spellings.** The planner still pays the pre-existing
  O(N) synchronous directory scan when the approved output spelling is not the
  exact scanned path; exact and relative-normalised spellings keep the PCA
  gain. This is correctness-driven and not a new hot path.
- **Compat residue.** The compat bundle no longer carries the prefix helper
  body or strings; it keeps an unused `open` import (~6 B, no call, no I/O).
- **PCA counter.** The accumulated b4 + B-066 + B-065 review plus both fix
  rounds is complete; the counter is reset to 0.
- **B-065 stays open until archive.** B-057 is untouched. No version bump,
  changelog entry, tag, stage or publish.
- **Tasks remaining:** 5.4 (user approval of archive). All other tasks are
  complete; the change is handed over, not archived.
