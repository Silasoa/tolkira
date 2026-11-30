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
  - "no new option" contradicted the internal `allowWrittenOutput` option;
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
  resolved list. "No new CLI option" is used consistently; `allowWrittenOutput`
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
must be proven on a POSIX host; neither assertion was loosened.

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
