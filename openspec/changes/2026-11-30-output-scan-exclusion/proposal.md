# Proposal

## Why

`docs/BACKLOG.md` B-065: "An `--out` file inside a scanned input directory with
a supported extension is picked up as an input on the next run and blocks it."
The row's trigger is "when the path policy is revisited with B-058; then exclude
the explicit output paths from the input scan or fail early with a clear
message, and add a directory-scan test." No remote tracking issue is open; the
tracker is the local backlog row B-065. The user split the B-058 path-policy
revisit from this CLI fix: B-058 (an attachment root/allowlist) stays open and
is not part of this change.

Reproduced at HEAD `fb08201` with the built CLI and
`test/fixtures/messages/screenshot.ndjson`:

```text
results/run.ndjson
$ tolkira results --out results/report.json --json
... report written, exit 0
$ tolkira results --out results/report.json --json
tolkira: --out must not overwrite an input file
exit 2
```

and the same for `--ci markdown --ci-out results/summary.json`
(`--ci-out must not overwrite an input file or the logo`). A `.html` report or
a `.md` CI file is not scanned, so the planner block is extension-dependent: a
supported extension (`.json`, `.jsonl`, `.ndjson`, `.xml`) makes the previous
output a scan candidate.

The planner block is only half the bug. A previous report named `.json` with
HTML content is silently skipped by the loader's `detectInput` fallback
(`src/input/detect.ts:124-134` returns `skip` for a scanned `.json` with unknown
content), so a `.json` fixture alone would pass even if the executor were not
fixed. A previous report named `.ndjson` or `.jsonl` is classified as
`messages-validation` and `parseMessages` throws, so the executor half needs a
`.ndjson`/`.jsonl` fixture to be proven.

The planner's directory scan is doing two jobs at once:

1. **Protecting a real input.** `test/cli-plan-paths.test.ts:295-313` pins that
   `--out results/run.ndjson` and `--ci-out results/run.ndjson` exit 2 when
   `run.ndjson` is a real input inside the scanned directory. That is a
   data-loss guard and must stay.
2. **Treating the output itself as an input.** The same scan finds the previous
   output at the output path and reports the collision. That is the bug.

The two jobs are indistinguishable by path alone. The fix separates them by the
file's content prefix: the tool's own report and CI Markdown prefixes are not
supported input formats, so a file at the explicit output path that starts with
one of them is a previous output; a file that starts like a supported input is
still a real input and still blocks. This keeps the existing test green and
fixes the rerun without a new option.

## What Changes

- `src/input/files.ts`: add `hasWrittenOutputPrefix`, a 16-byte prefix check for
  the tool's own report HTML (`<!doctype html>`) and CI Markdown (`## `). The
  existing `collectReportFiles` scan is untouched.
- `src/output.ts`: `outputOverwritesInput` gains an opt-in `isWrittenOutput`
  predicate option. When the CLI supplies it, a scanned file at the output path
  that carries a written-output prefix is a previous output, not an input. A
  file that is a supported input still blocks. The option is absent by default,
  so the compatibility shim keeps its current behaviour and does not bundle the
  prefix helper.
- `src/path-identity.ts`: add `pathKey`, the case-folded key of an
  already-resolved path (lowercase on Windows and macOS, unchanged elsewhere),
  so the executor's exclusion set uses the same case rule as `samePath`.
  `samePath`, `isInside`, `isContained` and `realPathOf` are untouched.
- `src/cli/plan.ts`: the `--out` and `--ci-out` calls supply
  `isWrittenOutput: hasWrittenOutputPrefix`. The `--email` call and every other
  path check are unchanged; `--pdf`, `--email`, `--history`, `--manifest` and
  `--baseline` inside an input directory stay rejected on the first run.
- `src/cli/execute.ts`: after the existing one-argument `resolveInputFiles`
  call, filter the resolved list by the plan's explicit output paths. A scanned
  file at an excluded path is dropped only when `hasWrittenOutputPrefix` says it
  is a previous output; an explicit input is never dropped. The filter returns
  the original `ResolvedInputs` object when it removes nothing, so the existing
  `test/cli-execute.test.ts` call and object assertions stay untouched.
- One new test file, a `cli-api` spec delta, and short doc edits. No new CLI
  flag, default, environment variable, dependency or package export.

Out of scope, deliberately:

- B-058 (attachment root/allowlist), the Playwright attachment roots, the
  50/100 MB caps, the `lstat` leaf refusal and the skip-reason order; ADR 0006
  owns the attachment trust model and is not altered;
- the `--pdf`, `--email`, `--history`, `--manifest` and `--baseline`
  inside-a-directory rejection: at ordinary spellings those paths are rejected
  on the first run by `conflictsWithInputs`/`pathConflicts`, so they do not
  reach the scan and no second run exists. The POSIX alias/`..` spelling can
  bypass the planner; the executor includes all six outputs in its defensive
  filter, but only the report/email HTML and CI Markdown prefixes are
  recognized, so a previous
  PDF, history or manifest at that spelling is not excluded (B-089 residual);
- the compatibility shim's `output`/`<output>.json` policy: the shim is a
  separate entry point, its previous sidecar is already recognized by
  `isPreviousSidecar`, and it does not supply `isWrittenOutput`;
- a previous output that the current run does not name as an output: a
  `--json`-only run after a report run still scans `report.ndjson`, because the
  file is not an explicit output of that run; content recognition of arbitrary
  old reports is a new contract, not B-065;
- B-089's explicit-input alias/`..` overwrite hazard: the executor's filter
  keeps a real input at the resolved path (so it is loaded, not silently
  dropped), but the planner's explicit-input check still uses `samePath` and
  can miss the alias/`..` spelling. Changing `samePath` would break the
  path-identity table and the byte-identical requirement, so B-089 stays open
  with its trigger recorded;
- a version bump, changelog entry, tag, stage or publish.

## Capabilities

### Modified Capabilities

`cli-api`. The directory-input scenario now excludes the current run's explicit
output paths, and a new requirement states the previous-output rule, the
real-input guard and the no-new-surface constraint.

`input-formats` is not modified: the library scan and the public API accept no
output paths; only the CLI filters the resolved list. The default
`collectReportFiles` scan is untouched.

## Impact

- **Second run:** `--out results/report.ndjson` and
  `--ci markdown --ci-out results/summary.jsonl` succeed after a first run
  wrote those files, with the same report, summary and CI bytes as the first
  run. The `.json` variants also succeed and pin the planner half.
- **First run:** unchanged. The output does not exist, so the exclusion is a
  no-op; the report and summary bytes equal `generateReport` on the same inputs.
  The PDF, email and history writers are not touched; their existing suites keep
  their existing timestamp normalisation.
- **Real input at the output path:** still rejected with the existing message
  and exit 2; `test/cli-plan-paths.test.ts:295-313` stays green unmodified.
  A real input at an alias/`..` spelling that the planner misses is loaded by
  the content-aware filter, not dropped; the B-089 overwrite remains open.
- **Default scan:** unchanged. `resolveInputFiles` and `collectReportFiles` are
  untouched; the filter is after resolution and returns the original object when
  it removes nothing.
- **B-058 trust model:** unchanged. `src/input/playwright.ts` is not in the
  diff; the roots `[inputDir, process.cwd()]`, the caps, the `lstat` refusal and
  the skip-reason order are untouched. `docs/PLAYWRIGHT-JSON.md` stays true.
- **Public API:** unchanged. `pathKey` and `hasWrittenOutputPrefix` are
  internal; `src/index.ts` is untouched and the package `exports` map blocks
  deep imports.
- **DROP-IN:** no host row applies. This is CLI path policy, not an input
  adapter, report shell, print/PDF/email or compatibility-shim change. The
  substitute suites are the CLI and input suites plus the new test; the next tag
  re-runs the full host matrix. The written exception follows
  `docs/DROP-IN-VALIDATION.md` ("record in the change why the host rows were not
  run").
