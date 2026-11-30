# Design — output scan exclusion

## Context

B-065 is a planner/executor split bug. The planner's
`outputOverwritesInput` (`src/output.ts:8-33`) scans every directory input and
compares each collected file with the output path. The executor's
`resolveInputFiles` (`src/input/load.ts:48-88`) scans the same directory again
and loads every supported file. Neither call knows that the path is the file the
current run is about to write.

At HEAD `fb08201`:

| Run | `results/` contents | Result |
| --- | --- | --- |
| 1 | `run.ndjson` | exit 0, writes `results/report.json` (HTML) |
| 2 | `run.ndjson`, `report.json` | exit 2, `--out must not overwrite an input file` |
| 1 | `run.ndjson` | exit 0, writes `results/summary.json` (Markdown) |
| 2 | `run.ndjson`, `summary.json` | exit 2, `--ci-out must not overwrite an input file or the logo` |
| 1 | `run.ndjson` | exit 0, writes `results/report.html` |
| 2 | `run.ndjson`, `report.html` | exit 0, because `.html` is not scanned |

The reproduction used the built `dist/cli.js` and
`test/fixtures/messages/screenshot.ndjson`; the first and second runs are in
`gate.md` as host evidence. The planner block is at plan time (exit 2), before
the loader, and it is extension-dependent: `.json`, `.jsonl`, `.ndjson` and
`.xml` are the scan's supported extensions (`src/input/files.ts:4`).

The loader half is separate. A previous report named `.json` with HTML content
is silently skipped by `detectInput`'s scanned-file fallback
(`src/input/detect.ts:124-134`: a scanned non-Messages `.json` returns `skip`),
so a `.json` fixture alone cannot prove the executor change. A previous report
named `.ndjson` or `.jsonl` is classified as `messages-validation`
(`src/input/detect.ts:134-140`) and `parseMessages` throws. The end-to-end rows
therefore use `.ndjson`/`.jsonl`; a `.json` row pins the planner half.

The existing suite already separates the two jobs the scan does:

- `test/cli-plan-paths.test.ts:211-230` allows a **missing** `--out`/`--ci-out`
  inside an input directory;
- `test/cli-plan-paths.test.ts:295-313` **rejects** `--out`/`--ci-out` naming
  the real input `results/run.ndjson` inside the scanned directory;
- `test/cli-plan-paths.test.ts:315-324` allows `--out` to replace a non-report
  file (`existing.html`) inside the directory;
- `test/cli-edge.test.ts:528-535` allows rerunning a `.html` report into the
  directory;
- `test/cli-execute.test.ts:262-265` asserts the exact one-argument
  `resolveInputFiles(['input.ndjson'])` call and the exact `ResolvedInputs`
  object that reaches the run seam. The implementation must not change either.

A blanket "exclude the output path from the scan" would break the second row:
the real `run.ndjson` at the output path would be excluded and overwritten.
The fix therefore needs to distinguish a **previous output** from a **real
input** at the same path. The path alone cannot do it; the file's first bytes
can. The tool's own outputs start with prefixes no supported input uses.

## Output path inventory

Every explicit file output of the CLI, its planner guard today, whether it can
be written inside a scanned directory on the first run, and whether the second
run scans it:

| Family | Flag | Written bytes | Planner guard today | Inside a scanned dir, run 1 | Run 2 scans it? | In this change |
| --- | --- | --- | --- | --- | --- | --- |
| Report | `--out` | HTML, starts `<!doctype html>` (`src/render/html.ts:90`) | `outputOverwritesInput` (`src/cli/plan.ts:329`) | allowed when the path is new | yes for a supported extension → exit 2 | **excluded by prefix** |
| CI Markdown | `--ci-out` | Markdown, starts `## ` (`src/ci.ts:412`) | `outputOverwritesInput` (`src/cli/plan.ts:334`) | allowed when the path is new | yes for a supported extension → exit 2 | **excluded by prefix** |
| PDF | `--pdf` | PDF, starts `%PDF-` | `conflictsWithInputs` (`src/cli/plan.ts:353`) | rejected exit 2 | never at an ordinary spelling | no; guard unchanged; the executor includes the path in its defensive filter but the previous `%PDF-` bytes are not recognized (B-089) |
| Email | `--email` | HTML, starts `<!doctype html>` (`src/email.ts:204`) | `conflictsWithInputs` (`src/cli/plan.ts:341`) | rejected exit 2 | never at an ordinary spelling | no; guard unchanged; the executor includes the path in its defensive filter, and the HTML prefix is recognized if a previous email is there |
| History | `--history` | JSON sidecar | `pathConflicts` → `conflictsWithInputs` (`src/cli/plan.ts:317`) | rejected exit 2 | never at an ordinary spelling | no; guard unchanged; the executor includes the path in its defensive filter but the JSON sidecar bytes are not recognized (B-089) |
| Manifest | `--manifest` | JSON | `pathConflicts` → `conflictsWithInputs` (`src/cli/plan.ts:296`) | rejected exit 2 | never at an ordinary spelling | no; guard unchanged; the executor includes the path in its defensive filter but the JSON bytes are not recognized (B-089) |
| Summary | `--json` | stdout | none | n/a | n/a | no |
| CI annotations | `--ci github/azure` | stdout | none | n/a | n/a | no |
| Baseline | `--baseline` | read-only input | `pathConflicts` (`src/cli/plan.ts:323`) | rejected exit 2 | n/a | no; it is an input |
| Logo | `--logo` | read-only input | `pathConflicts`/`outputOverwritesInput` | allowed; not a supported extension | n/a | no; it is an input |
| Compat report | `output` | HTML | `outputOverwritesInput` (`src/compat/cucumber-html-reporter.ts:158`) | allowed when new | only if named `.json` etc.; shim reads legacy JSON | no; shim stays unchanged |
| Compat sidecar | `<output>.json` | legacy JSON array | `planSidecar`/`isPreviousSidecar` (`src/compat/cucumber-html-reporter.ts:84-128`) | allowed | already recognized as a previous sidecar | no; already handled |

The CLI can therefore only reach the scan with `--out` and `--ci-out` inside a
directory. The other four file families are rejected on the first run by
`conflictsWithInputs` (`src/cli/paths.ts:6-16`), which returns true for any path
inside an existing input directory, or by the pairwise output checks in
`planCli`. That is why the planner change is limited to the two calls at
`src/cli/plan.ts:329` and `:334`; the `--email` call at `:344` is unreachable
for a path inside a directory and stays as it is.

The executor, by contrast, filters the resolved list by all six file outputs of
the plan. The filter is content-aware, so a real input at an excluded path is
never dropped, and an unreachable family at an ordinary spelling never reaches
it. At the POSIX alias/`..` spelling the executor can see a previous PDF,
history or manifest output when the extension is scanned; it includes the path
in the defensive filter but
the `%PDF-` or JSON bytes are not recognized, so the file is kept and may fail
in the loader (B-089 residual). A previous email is HTML and matches the report
prefix.

## Target shape

### 1. `src/input/files.ts`: the written-output prefix

Add one export beside `collectReportFiles`; the scan body is untouched:

```ts
import { open, readdir, type FileHandle } from 'node:fs/promises';

const WRITTEN_OUTPUT_PREFIXES = ['<!doctype html>', '## '] as const;
const OUTPUT_PREFIX_BYTES = 16;

/**
 * True when the first bytes are a prefix this tool writes. A scanned file at an
 * explicit output path with this prefix is a previous output, not an input.
 */
export async function hasWrittenOutputPrefix(file: string): Promise<boolean> {
  let handle: FileHandle;
  try {
    handle = await open(file, 'r');
  } catch {
    return false;
  }
  try {
    const buffer = Buffer.alloc(OUTPUT_PREFIX_BYTES);
    const { bytesRead } = await handle.read(buffer, 0, OUTPUT_PREFIX_BYTES, 0);
    const prefix = buffer.toString('utf8', 0, bytesRead);
    return WRITTEN_OUTPUT_PREFIXES.some((value) => prefix.startsWith(value));
  } catch {
    return false;
  } finally {
    await handle.close().catch(() => undefined);
  }
}
```

The helper reads at most 16 bytes; the longest prefix is 15 bytes. It is
called only when a file already matches an explicit output path. An unreadable
file returns `false`, so the existing collision rejection is the safe fallback.

Home: `src/input/files.ts` rather than `src/output.ts` because
`test/cli-execute.test.ts:56` mocks `../src/output.js` with `writeAtomic` only;
importing a new symbol from there into `src/cli/execute.ts` would make the mock
partial. `src/input/files.ts` is not mocked by the executor test, and
`src/output.ts` already imports `collectReportFiles` from it, so the direction
is unchanged.

### 2. `src/output.ts`: an opt-in written-output branch

```ts
export interface OutputOverwriteOptions {
  /**
   * Recognizes a previous output at the output path; supplied by the CLI so the
   * compat shim does not bundle the prefix helper.
   */
  isWrittenOutput?: (file: string) => Promise<boolean>;
}

export async function outputOverwritesInput(
  inputs: string[],
  output: string,
  logo?: string,
  options: OutputOverwriteOptions = {},
): Promise<boolean> {
  // ... existing stat, logo and explicit-file checks ...
  if (inputInfo.isDirectory()) {
    for (const file of await collectReportFiles(input)) {
      if (!samePath(file, outputPath)) continue;
      if (
        options.isWrittenOutput !== undefined &&
        (await options.isWrittenOutput(file))
      ) {
        // The write replaces only the exact output spelling; on a
        // case-sensitive volume a case-folded sibling can be a real input,
        // so scan on unless this is the exact output path.
        if (path.resolve(file) === outputPath) break;
        continue;
      }
      return true;
    }
  }
  return false;
}
```

When `isWrittenOutput` is absent, the compatibility shim
(`src/compat/cucumber-html-reporter.ts:158`) and any other caller keep their
current answer and message. The CLI supplies `hasWrittenOutputPrefix`; the
`samePath` branch is the existing check, and the new option only skips a match
that is a previous output. An approved match stops the directory scan only when
it is the exact output spelling (`path.resolve(file) === outputPath`). The
common exact and relative-normalised spellings stop there, keeping the PCA gain.
A case-folded sibling keeps scanning: on a case-sensitive volume it can be a
real input, so the CR closure fix rejected the previous unconditional `break`,
which was order-dependent and could skip that input and let the write replace
it. The outer inputs loop still checks other directories and explicit inputs. A
real input at the output path still returns true. The `stat(outputPath)` and the
explicit-input check are unchanged.

**PCA fold.** The option is a predicate supplied by the CLI rather than a
boolean plus a helper import inside `src/output.ts`: a boolean had pulled the
prefix helper into `dist/compat/cucumber-html-reporter.js` (+758 B, +4.57 %,
over the 2 % stop). With the predicate the compat bundle stays near its B1/B2
size (16,815 B measured after the CR fix; see `gate.md`) and the helper stays
in the CLI bundle. An approved match `break`s out of the
directory scan only when it is the exact output spelling; a case-folded sibling
keeps scanning, because on a case-sensitive volume it can be a real input (CR
closure finding, fixed by the CR fixer).

### 3. `src/path-identity.ts`: a case-folded key

`realPathOf` is a plain `realpath` with no case fold; `samePath` folds case on
Windows and macOS (`src/path-identity.ts:5-9`). The executor's exclusion set
must use the same case rule, or a case-variant output spelling would not match
the scan's on-disk spelling on a case-insensitive host. Add one export; the
four existing functions are untouched:

```ts
/**
 * The case-folded key of an already-resolved path: lowercase on Windows and
 * macOS, unchanged elsewhere. Use with `realPathOf` for identity sets.
 */
export function pathKey(file: string): string {
  return foldCase(file);
}
```

The path-identity structural pin in `test/path-identity.test.ts` scans for the
four existing declarations; `pathKey` is a new helper outside that four-name
list and does not affect the pin. The case row is its behavioural pin.
`dist/path-identity.d.ts` gains one declaration; no new tarball entry.

### 4. `src/cli/plan.ts`: two call sites supply the predicate

```ts
import { hasWrittenOutputPrefix } from '../input/files.js';

if (
  report &&
  (await outputOverwritesInput(inputs, report, logo, {
    isWrittenOutput: hasWrittenOutputPrefix,
  }))
) {
  return fail('--out must not overwrite an input file');
}
// ...
if (
  await outputOverwritesInput(inputs, ciOut, logo, {
    isWrittenOutput: hasWrittenOutputPrefix,
  })
) {
  return fail('--ci-out must not overwrite an input file or the logo');
}
```

The `--email` call at `src/cli/plan.ts:344` and every other path check are
untouched. The CLI owns the helper import, so the compat shim bundle does not
carry it. The messages, order and exit codes do not move.

### 5. `src/cli/execute.ts`: filter the resolved list

The `resolveInputFiles` call stays one argument, so the existing
`test/cli-execute.test.ts:263` assertion is untouched. The filter runs after
resolution and before the stat-only size scan:

```ts
function explicitOutputs(plan: CliPlan): string[] {
  return [
    plan.report,
    plan.pdf,
    plan.email,
    plan.history,
    plan.ciOut,
    plan.manifest,
  ].filter((file): file is string => file !== undefined);
}

async function withoutWrittenOutputs(
  resolved: ResolvedInputs,
  outputs: readonly string[],
): Promise<ResolvedInputs> {
  if (outputs.length === 0) return resolved;
  const excluded = new Set(
    await Promise.all(
      outputs.map(async (file) => pathKey(await realPathOf(file))),
    ),
  );
  const files: ResolvedInputs['files'] = [];
  for (const input of resolved.files) {
    if (input.explicit) {
      files.push(input);
      continue;
    }
    if (!excluded.has(pathKey(input.file))) {
      files.push(input);
      continue;
    }
    // Only a previous output is dropped; a real input at the path is kept.
    if (await hasWrittenOutputPrefix(input.file)) continue;
    files.push(input);
  }
  return files.length === resolved.files.length ? resolved : { files };
}

// ...
const resolvedInputs = await withoutWrittenOutputs(
  await resolveInputFiles(plan.inputs),
  explicitOutputs(plan),
);
```

The filter returns the original `ResolvedInputs` object when it removes
nothing. In `test/cli-execute.test.ts`, the plan's outputs (`email.html`,
`ci.md`, `manifest.json`) do not match the mocked `input.ndjson`, so the
original object and array reach `summarizeRunFromResolved` and
`scanInputBytes`; the exact-object and exact-array assertions stay green
without an edit. The explicit branch is a second guard; the planner rejects an
explicit input at an output path before execution.

The exclusion is applied once, before the stat-only size scan, so the early
input warning and the loader receive the same filtered list
(`src/cli/execute.ts:177-186` today). No write order changes.

## Why exclude, not fail early

The first run that works today must keep working: `--out results/report.json`
with a new `results/report.json` is a successful first run, and failing early
on a supported extension would break it. The second run is the one that blocks;
the fix must make the second run behave like the first, not turn both into a
different usage error. The B-065 row offers both options; the evidence favours
exclusion because:

- the first run's bytes are already the report the user wants; a fail-early
  rule would make the same command succeed once and then refuse forever, which
  is a worse contract than "the output is not an input";
- the existing `test/cli-plan-paths.test.ts:295-313` already defines the
  boundary: a **real input** at the output path is a usage error; a
  **previous output** is not;
- the content prefix is exact and cheap: the tool writes the prefixes, and no
  supported input starts with either (`src/input/detect.ts:43-55,88-102`;
  `src/input/junit.ts:412-415` requires `<testsuites?` somewhere, but a real
  JUnit file starts with `<?xml` or `<testsuites`). The guard cannot silently
  drop a usable JSON/NDJSON/XML input.

## How spellings are matched

The scan produces OS real paths: the directory is `realPathOf`'d
(`src/input/load.ts:71`) and every collected file is `realPathOf`'d in `add`
(`:59`). The executor builds the exclusion keys as
`pathKey(await realPathOf(output))` and compares `pathKey(input.file)`. That
gives:

| Spelling | Example | Match |
| --- | --- | --- |
| Absolute | `<root>/results/report.ndjson` | `realPathOf` returns the same real path as the scan |
| Relative | `results/report.ndjson` from the project cwd | `realPathOf` resolves against the same cwd the CLI uses |
| Duplicate `.` | `results/./report.ndjson` | `path.resolve` normalises before the OS call |
| Duplicate `..` (same file) | `results/nested/../report.ndjson` (with `nested/` present) | the OS resolves `..` to `results/report.ndjson` |
| Case variant | `RESULTS/REPORT.NDJSON` on Windows/macOS | `pathKey` folds both sides on win32/darwin; Linux is case-sensitive and a different path is a different file |
| Symlinked/junctioned parent | `alias/report.ndjson` where `alias -> results` | `realpath` resolves the parent; the scan's directory is already resolved |
| Symlinked output file | `link.ndjson -> report.ndjson` | `realpath` resolves the target; the scan skips the symlink entry itself (`src/input/files.ts:22`) and sees the target under its real name |
| Duplicate output flags | `--out a --out b` (last wins) | only the effective plan path is in the list |
| Different file | `results/other.ndjson` | not in the set; still scanned and still a real input |

The planner's prefix check uses `samePath(file, outputPath)` to find the
candidate and then reads its first 16 bytes; the executor uses the real-path
key set plus the same prefix check. For an ordinary spelling the two agree on
the file. For the POSIX alias/`..` spelling the planner's lexical `samePath`
does not match and allows the run; the executor's real-path key matches, reads
the prefix, and drops the file only when it is a previous output. A real input
at that spelling is kept and loaded (see B-089 below). The planner's
explicit-input check keeps `samePath` and is not changed.

## No default scan, attachment root or B-058 change

- **Default scan.** `collectReportFiles` is untouched. `resolveInputFiles` is
  untouched; `loadInputs` and the public `generateReport`/`renderReport`/
  `summarizeReport` call it with one argument and are unchanged. The filter is
  a CLI-local step after resolution; when `explicitOutputs(plan)` is empty or
  removes nothing, the original `ResolvedInputs` object flows on unchanged.
- **Planner scan.** The `outputOverwritesInput` directory branch is unchanged
  when `isWrittenOutput` is absent; the shim and every non-CLI caller keep
  today's answer. The two CLI calls supply the predicate; a real input at the
  output path still returns true.
- **Attachment roots.** `src/input/playwright.ts` is not in the diff. The roots
  are still `[inputDir, process.cwd()]`, each `realpath`-or-`resolve`d
  (`src/input/playwright.ts:1643-1653`); the leaf is still `lstat`-checked, the
  target still `realpath`ed and checked with `isContained`, the 50 MB/100 MB
  caps and the skip-reason order are untouched. `docs/PLAYWRIGHT-JSON.md:169-178`
  remains literally true: the input still controls attachment paths, and any
  regular file under either root can still be embedded. B-058 stays open as it
  is. ADR 0006 owns the attachment trust model and is not altered.
- **Output bytes.** The report, summary, CI, PDF, email, history and manifest
  writers are untouched. The first run's output does not exist at scan time, so
  the exclusion is a no-op; the second run's input set is the same as the first
  run's, so the deterministic report, summary and CI bytes are equal.

## B-089 and the path-identity contract

B-089 records the POSIX `..`-after-symlink split: `samePath`/`isInside` resolve
`<root>/alias/../run.json` lexically to `<root>/run.json`, while the kernel
writes `<root>/real/run.json`. The 2026-11-29 path-identity change pinned that
answer in `test/path-identity.test.ts` and deliberately did not change
`samePath`.

B-089's trigger is "the next change that touches the CLI output-path policy".
This change does. It does **not** change `samePath`; it adds an OS-resolved
key for the executor filter (`realPathOf` + `pathKey`). The consequences:

- **Previous output at the alias/`..` spelling.** Both runs use the alias/`..`
  spelling. On POSIX the first run writes `real/report.ndjson`; the second
  run's planner lexical check misses the file and allows the run, the executor's
  real key matches, the prefix check sees the previous output, and the file is
  excluded. The second run succeeds. On Windows the first run writes the
  lexical parent `<root>/report.ndjson`, so the scan of `real/` has no previous
  output and the second run succeeds without an exclusion. The test asserts the
  platform-specific written path. This is the exclusion half of B-089.
- **Real input at the alias/`..` spelling.** The planner misses it and allows
  the write; the executor's real key matches but the prefix check fails, so the
  input is kept and loaded. The report includes it; the write then replaces it
  after the render. That is B-089's pre-existing overwrite hazard, not a silent
  omission. Fixing it would change `samePath` for every caller and require
  editing the path-identity table, which the byte-identical requirement
  forbids. The AC10 POSIX/Windows row is the behavioural pin for the keep
  branch.
- **Windows.** The OS normalises `..` before the junction, so
  `alias/../report.ndjson` names the parent, not `real/report.ndjson`; the
  split is POSIX-only (`docs/BACKLOG.md` B-089). The POSIX success row is
  skipped on Windows; a Windows row asserts the lexical answer instead.

B-089 stays open with its trigger re-armed; the implementation records the
fired trigger and this decision in the backlog row. The spec delta does not
promise the alias/`..` real-input rejection; it says the real-input guard is
the ordinary spelling and that the filter loads, not drops, a real input at an
excluded path.

## Acceptance criteria

- **AC1 — The second run succeeds and the previous output is not an input.**
  A new test creates a scanned directory with two real inputs and runs
  `--out results/report.ndjson` twice; both exit 0, the second stderr is empty,
  and the second report and `--json` bytes equal the first run's. The same
  holds for `--ci markdown --ci-out results/summary.jsonl`. A `.json` row pins
  the planner half. Without the executor filter the `.ndjson`/`.jsonl` rows
  fail in the loader (`messages-validation`), so the Red state covers both
  halves.
- **AC2 — The first run is unchanged.** The first run's report and summary
  bytes equal `generateReport` on the same explicit inputs in the resolver's
  sorted order; the exclusion is a no-op when the output does not exist; the
  existing `.html` rerun test (`test/cli-edge.test.ts:528-535`) stays green.
- **AC3 — A real input at the output path is still rejected for an ordinary
  spelling.** The existing `test/cli-plan-paths.test.ts:295-313` stays green
  unmodified for `--out` and `--ci-out`. A new table row proves the same for
  legacy JSON, JUnit XML and Playwright JSON, so the prefix list is disjoint
  from every supported input. The alias/`..` spelling is the separate AC10
  keep case.
- **AC4 — Existing CLI and input suites stay byte-identical.**
  `test/cli-execute.test.ts` is not edited: its exact `resolveInputFiles`
  call, exact `ResolvedInputs` object and exact `files` array assertions pass
  because the filter returns the original object when it removes nothing. The
  suites named in the test plan pass unmodified; no snapshot, golden or fixture
  changes; the only new test file is `test/cli-output-scan.test.ts`.
- **AC5 — Spellings match.** The new test covers relative, absolute, duplicate
  `..` (same file), case variants on Windows/macOS, and
  symlinked/junctioned-parent spellings; the previous output is excluded in
  every row. The case row uses `.ndjson` and asserts the second run exits 0
  with the report and `--json` bytes equal to the first run; a kept previous
  `.ndjson` would fail in `parseMessages`, so the row discriminates. The
  resolved-list filter is internal; do not assert it from the CLI test.
- **AC6 — No new CLI option or default and no default scan change.** No
  `src/cli/args.ts` edit; `--help` and `--capabilities` bytes unchanged; the
  internal `OutputOverwriteOptions.isWrittenOutput` predicate is a design
  detail, not a CLI option; a new row proves `resolveInputFiles(dir)` without
  the filter still scans a supported file at an output path.
- **AC7 — No attachment root or B-058 change.** `src/input/playwright.ts`,
  `src/attachment.ts` and `docs/PLAYWRIGHT-JSON.md` are not in the diff; the
  `playwright`, `playwright-retry-evidence`, `playwright-source-line` and
  `attachment` suites pass unmodified.
- **AC8 — Gate green and docs current.** `npm run hygiene` and `npm run check`
  green (typecheck, lint, knip, build, unit, coverage); the `cli-api` spec delta
  is coherent with the design; `docs/ARCHITECTURE.md`,
  `docs/AGENT-INTERFACE.md` and `docs/LIMITATIONS.md` name the rule and its
  limits; B-065, B-089 and B-087 notes are updated at implementation.
- **AC9 — The prefix list is tied to the writers.** A test writes the
  generated report HTML and CI Markdown and asserts
  `hasWrittenOutputPrefix` returns true for both, and false for the legacy
  JSON, NDJSON, JUnit XML and Playwright JSON fixtures. A writer change that
  changes the prefix fails the pin instead of silently reintroducing B-065.
- **AC10 — A real input at an excluded path is kept.** A POSIX test puts a
  valid NDJSON input at `real/report.ndjson`, uses `alias/../report.ndjson` as
  the output, and asserts the report/summary includes that input (the filter
  kept it) and the file is replaced afterwards (B-089 unchanged). The Windows
  counterpart asserts the input is loaded and not replaced because the output
  is the lexical parent. This is the behavioural pin for the "loaded, not
  dropped" rule; the filter is internal and is not asserted directly.

## Test plan

One new file, `test/cli-output-scan.test.ts`, importing `runCli` from
`src/cli.ts` and copying the capture wrapper at
`test/cli-edge.test.ts:47-59`, with a fresh `mkdtemp` root per test. No existing
test file is edited.

1. **Previous report beside real inputs.** `results/run.ndjson` and
   `results/second.ndjson`; `--out results/report.ndjson --json` twice. First
   exit 0; capture report bytes and stdout; second exit 0, stderr empty, report
   and stdout byte-equal. The first report equals `generateReport` on the two
   explicit files in the resolver's sorted order. Without the executor filter,
   the second run fails in `parseMessages`.
2. **Previous CI Markdown beside real inputs.** Same layout, `--out` outside
   the directory, `--ci markdown --ci-out results/summary.jsonl --json` twice;
   both exit 0, second CI bytes equal the first, stdout equal. Without the
   filter, the second run fails in `parseMessages`.
3. **Previous `.json` output.** `results/report.json` twice; both exit 0. This
   is the planner half; the loader would skip the HTML `.json` anyway.
4. **Real input at the output path, every format.** Legacy JSON, NDJSON, JUnit
   XML and Playwright JSON at `results/report.ndjson` / `results/summary.jsonl`
   (or the matching output extension) still exit 2 with the existing message;
   the input bytes are unchanged. The NDJSON row is the existing
   `test/cli-plan-paths.test.ts:295-313`; the other three are new table rows.
5. **Relative spelling.** `path.relative(process.cwd(), output)` on the second
   run; skip only when the relative path is absolute (cross-drive Windows).
6. **Duplicate `..` spelling (same file).** A literal
   `${results}${path.sep}nested${path.sep}..${path.sep}report.ndjson` (not
   `path.join`, which normalises it), with `results/nested/` created.
7. **Case variant.** `output.toUpperCase()` on `win32`/`darwin`; skip on
   `linux`; the second run exits 0 with the report and `--json` bytes equal to
   the first run; a kept previous `.ndjson` would fail in `parseMessages`.
8. **Symlinked/junctioned parent.** `alias -> results` (junction on `win32`,
   directory symlink on `posix`); second run uses `alias/report.ndjson`. Use a
   local probe and a visible `context.skip` when the host refuses the link;
   this is the fourth probe copy, so B-087's note grows (the hoist stays
   deferred because existing test files are byte-identical).
9. **B-089 alias plus `..`, previous output.** Scanned `real/`,
   `alias -> real/sub`; both runs use `--out alias/../report.ndjson` (HTML). On
   POSIX the first run writes `real/report.ndjson`, the second run's executor
   filter excludes it, and the run exits 0. On Windows the first run writes
   `<root>/report.ndjson`, the scan of `real/` has no previous output, and the
   run exits 0. Assert the platform-specific written path and that the run
   exits 0 on both.
10. **B-089 alias plus `..`, real input.** Scanned `real/` with a valid NDJSON
    input at `real/report.ndjson` and another real input; `--out
    alias/../report.ndjson`. On POSIX the filter keeps the NDJSON input (no
    prefix), the report/summary includes it, and the write replaces it
    afterwards; on Windows the output is the lexical parent, so the input is
    loaded and not replaced. This is the AC10 keep branch.
11. **Default scan unchanged.** `resolveInputFiles(results)` still returns a
    supported `report.ndjson`; the filter is not part of the resolver.
12. **Writer prefix pin.** Write the generated report HTML and CI Markdown to
    temp files; `hasWrittenOutputPrefix` is true for both and false for the
    legacy JSON, NDJSON, JUnit XML and Playwright JSON fixtures.

The real-input guard for NDJSON is already pinned by
`test/cli-plan-paths.test.ts:295-313`; do not duplicate it, but add the other
three formats.

Existing suites that are the regression net and must run unmodified:
`cli-plan`, `cli-plan-options`, `cli-plan-paths`, `cli-execute`, `cli-edge`,
`cli-ci`, `cli-artifacts`, `cli-history`, `cli-history-window`, `cli-baseline`,
`cli-email`, `cli-pdf`, `cli-static`, `cli-locale`, `cli-size-warning`,
`cli-equivalence`, `input-resolve-scan`, `inputs`, `path-identity`,
`playwright`, `playwright-retry-evidence`, `playwright-source-line`,
`attachment`, `attachment-diagnostics`, `compat`, `compat-sidecar`,
`compat-attachments` and `capabilities`.

## Hard parts and risks

- **The prefix guard is a content rule, not a path rule.** It must stay
  disjoint from every supported input: `[`/`{` (legacy, Messages, Playwright),
  `<?xml`/`<testsuites` (JUnit), a BOM followed by one of those. The two
  prefixes are the exact first bytes of the report/email HTML and the CI
  Markdown. The AC9 pin ties them to the writers. The PDF prefix is not
  included because `--pdf` inside an input directory is rejected before the
  scan at ordinary spellings. At the POSIX alias/`..` spelling the executor
  includes the previous PDF in its defensive filter but keeps it, because the
  `%PDF-` bytes are not recognized; the run may then fail in the loader
  (B-089 residual).
- **The prefix is exact and case-sensitive.** The writers emit lowercase
  `<!doctype html>` and `## `; a user-edited report with `<!DOCTYPE html>` or a
  leading BOM is not recognised and keeps the current rejection. The AC9 pin
  makes a writer change visible; do not grow the guard into a content
  classifier.
- **The loader's `.json` skip hides the executor half.** A previous HTML `.json`
  is skipped by `detectInput`, so the end-to-end rows must use `.ndjson`/
  `.jsonl` to fail without the filter. The `.json` row is a planner-only pin.
- **`test/cli-execute.test.ts` is a partial mock of `src/output.js`.** The new
  prefix helper lives in `src/input/files.ts`, and the filter returns the
  original `ResolvedInputs` object when it removes nothing, so the exact-call
  and exact-object assertions stay green. Do not import a new symbol from
  `src/output.js` into `execute.ts`.
- **TOCTOU between the planner read and the write.** The planner reads 16
  bytes, then the executor writes later. The output path is explicit and the
  write is atomic; this guard is a data-loss protection, not a security
  boundary. A file swapped from HTML to JSON after the check would be excluded
  and replaced; the user named the output. Add the `shortcut:` comment from
  task 3.1.
- **The compatibility shim stays on the old path.** `outputOverwritesInput`
  without the option is byte-identical, and the shim's `<output>.json` sidecar
  keeps `isPreviousSidecar`. A shim output named with a supported extension
  still fails on the second run; that is a separate entry point and is out of
  scope, not silently changed. Record it in `docs/LIMITATIONS.md`.
- **A `--json`-only run after a report run still scans the report.** The
  report is not an explicit output of that run. For `.ndjson`/`.jsonl` it
  fails in the loader. This is the boundary of the fix: only the current run's
  explicit outputs are excluded. Record it in `docs/LIMITATIONS.md`.
- **A pre-created empty output file still blocks.** An empty
  `results/report.ndjson` has no prefix, so the planner rejects it as an input.
  The tool never writes an empty target; record it in `docs/LIMITATIONS.md`.
- **The alias/`..` real-input overwrite remains (B-089).** The filter keeps
  the input (no silent omission), but the planner's explicit-input check does
  not resolve the OS spelling. Do not "fix" `samePath` here; the path-identity
  table and AC4 forbid it. The spec delta carves the spelling out.
- **Windows and macOS case.** `pathKey` folds on both; the scan's real paths
  use the on-disk case. Linux is case-sensitive and a case variant is a
  different file. The test gates the case row on the platform; the macOS unit
  job does not exist, but `foldCase` is the same code `samePath` uses and is
  pinned on Windows.
- **Fourth symlink probe.** `test/cli-output-scan.test.ts` adds another
  `symlinkSupported` shape. B-087's hoist is still deferred to a test-only
  hygiene pass; the new file uses a local, visible probe.

## ADRs

No new ADR. The change follows ADR 0002 (single package, ESM), ADR 0005
(server-rendered shell) and ADR 0006 (inline attachments and the trust model),
none of which it alters. It follows the `2026-11-23-junit-empty-documents`
user-visible bug-fix precedent (a spec delta, a narrow input-scan change and a
host-recorded exception), not the `skip_specs` internal-seam precedent.

## Estimate

TDD-Red ≈ 2-3 h in three chunks (new test file with `.ndjson`/`.jsonl`, the
four-format guard table, the platform rows and the first-run byte capture),
implementer
≈ 1.5-2 h (four source files, ~90 lines, the prefix helper, the case key and
the executor filter), proofs and docs ≈ 1.5-2 h (existing suites, spec delta,
three doc edits, B-065/B-089/B-087 notes), review-fixer ≈ 1-1.5 h. About
6-8 h in total, two workers, no new dependency. Diff direction: source ≈
+90/−5, one new test file ≈ 260 lines, spec delta ≈ 150 lines, docs ≈ 6 lines.

## Decisions and confirmations

1. **Exclude, not fail early — decided.** The first run works today; failing
   early on a supported extension would break it. The content prefix keeps the
   real-input guard and the existing test.
2. **Output prefix set — decided: `<!doctype html>` and `## `.** These are the
   exact first bytes of the report/email and CI Markdown writers, and no
   supported input starts with either. The PDF prefix is not needed because
   `--pdf` inside a directory is rejected before the scan. The list is private
   to `src/input/files.ts` and pinned by AC9.
3. **Helper home — decided: `src/input/files.ts`.** It avoids the partial
   `src/output.js` mock in `test/cli-execute.test.ts`; `src/output.ts` already
   imports from it.
4. **Case key — decided: `pathKey` in `src/path-identity.ts`.** It reuses the
   same `foldCase` as `samePath` without changing `samePath`.
5. **Compat shim — decided: out of scope, unchanged.** It does not supply
   `isWrittenOutput`; its sidecar already has `isPreviousSidecar`.
6. **B-089 — decided: trigger recorded, not fixed.** The executor filter keeps
   a real input (AC10); the planner's alias/`..` overwrite stays open; the spec
   splits the ordinary rejection from the alias/`..` keep rule.
7. **DROP-IN — coordinator confirmation needed.** No host row applies: this is
   CLI path policy, not an input adapter, report shell, print/PDF/email or
   compat-shim change. The substitute suites are the CLI and input suites plus
   the new test. If the coordinator does not accept this, rows 1 and 2 run
   before merge and the result is recorded; the next tag re-runs the full
   matrix regardless.
8. **Changelog — decided: at release prep, not in this change.** The patch is
   batched; the release prep adds one `Fixed` line naming B-065.
9. **Package export — decided: none.** `pathKey` and `hasWrittenOutputPrefix`
   are internal module exports; `src/index.ts` and the `exports` map are
   untouched. The internal declarations change; the tarball entry count stays.

## Stop conditions

- The first run's report or summary bytes differ from `generateReport` on the
  same inputs → stop.
- `test/cli-plan-paths.test.ts:295-313`, `test/cli-execute.test.ts` or any
  existing CLI/input test needs an edit, skip, snapshot or fixture change →
  stop; the filter or the prefix guard is wrong.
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
