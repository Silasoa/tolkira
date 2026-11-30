# Proposal

## Why

`docs/BACKLOG.md` B-089 records a POSIX-only split between where an output is
**checked** and where it is **written**:

> The POSIX kernel resolves `..` after a symlink, so
> `--out <root>/alias/../run.json` is checked as `<root>/run.json` by
> `samePath`/`isInside` but written to `<root>/real/run.json`, where it can
> replace a scanned input; Windows normalises `..` before the junction, so the
> split is POSIX-only.

The reproducible layout is a scanned `real/` with a real input at
`real/run.ndjson` and `alias -> real/sub` (a directory symlink on POSIX, a
junction on Windows). `tolkira real --out <root>/alias/../run.ndjson`:

- **today, POSIX:** `samePath` collapses the spelling to `<root>/run.ndjson` and
  `outputOverwritesInput` stats that collapsed path; both are the wrong file, so
  the planner allows the run. The write lands on `real/run.ndjson` and replaces
  the input. Exit 0. The first run is the data-loss run.
- **today, Windows:** the OS normalises `..` before the junction, so the output
  is `<root>/run.ndjson`; the input is untouched. Exit 0.
- **after this change, POSIX:** the check sees `real/run.ndjson`, matches the
  input, and exits 2 with the existing message. The input is byte-identical.
- **after this change, Windows:** unchanged: lexical parent, input untouched.

Two defects compose: the identity walk collapses `..` before the OS
(`src/path-identity.ts`), and `outputOverwritesInput` stats and compares the
already-collapsed spelling (`src/output.ts`). Fixing only the predicate would
still return early because the lexical output path is missing, so the primary
`--out`/`--ci-out` guard needs both.

The other writable flags reach the same identity answer through
`pathConflicts`/`conflictsWithInputs` in `src/cli/paths.ts`: `--pdf`, `--email`,
`--history`, `--baseline`, `--manifest` and the peer/logo checks. The
compatibility shim shares `outputOverwritesInput` and `samePath`.

The 2026-11-29 path-identity change deliberately pinned the split instead of
fixing it (AC4, design §"What changes for the edge cases"), because changing
`samePath` inside a byte-identical refactor would have made its equivalence
proof impossible. The 2026-11-30 output-scan-exclusion change fired B-089's
trigger, pinned the "loaded, not dropped" keeper row and recorded that the
explicit-input overwrite stayed open. This change is the follow-up the trigger
asked for; the trigger is fired again and closed here.

No remote tracking issue is open. The tracker is the local backlog row B-089 and
the two archived change records above.

## What Changes

- The two identity predicates resolve a `..` after a symlink or junction the way
  the OS does: the canonical walk starts from the spelled path instead of
  `path.resolve`, and `isInside` walks the resolved parent plus the leaf. This
  is the shared correction for `--pdf`, `--email`, `--history`, `--baseline`,
  `--manifest` and the peer checks.
- `outputOverwritesInput` stats and compares the **spelled** output, not the
  collapsed path, and keeps the lexical absolute path only for its
  exact-spelling branch. This is the `--out`/`--ci-out`, logo and compat-shim
  half; it is required because the lexical path is missing in the B-089 layout.
- The executor's existing filter is exported for one direct test. Its body is
  unchanged; the keeper branch stays as defence in depth.
- Tests: the four named path-identity table cases change, one new out-link row
  is added, and the B-089 CLI suite gains the rejection rows, the stale-lexical
  discriminator, the logo and relative spellings, the alias-leaf and out-link
  cases, the Windows junction byte pin and the plain-`..` two-run byte pin. One
  compat row pins the shim's report-output collision; one direct filter row pins
  the keeper.
- A formal `cli-api` delta: every writable output is compared by the path the OS
  resolves for the write; a real input at that path exits 2 with the existing
  message; a previous output recognised by the prefix rule still proceeds.
- Four docs (`docs/ARCHITECTURE.md`, `docs/CI.md`, `docs/AGENT-INTERFACE.md`,
  `docs/LIMITATIONS.md`) and the B-089 note; no version, changelog or archive.

Out of scope, deliberately:

- B-058 (attachment root/allowlist), the Playwright attachment roots,
  `isContained`, `src/input/playwright.ts`, the 50/100 MB caps, the `lstat` leaf
  refusal, the skip-reason order and `docs/PLAYWRIGHT-JSON.md`;
- the default scan: `collectReportFiles`, `resolveInputFiles`, `loadInputs`, the
  library API (`generateReport`, `renderReport`, `summarizeReport`) and the
  executor filter's shape do not change;
- the writers and their output bytes: report, summary, CI, PDF, email, history
  and manifest output for an ordinary spelling is byte-identical; the change is
  in the planner and the shared identity output check only;
- a new CLI option, flag, default, environment variable, message, exit code,
  package export or runtime dependency; the existing messages and exit 2 are
  reused;
- the compatibility shim's options, formats and bytes; only its shared
  report-output collision check and sidecar identity answer change for a `..`
  after a link;
- a Windows drive-relative spelling (`C:foo`): it keeps today's lexical answer
  and gets a `shortcut:` comment;
- the executor's `isWrittenOutput` prefix policy and the writer prefix list;
- a version bump, changelog entry, tag, stage or publish; the release prep adds
  one `Fixed` line.

## Capabilities

### Modified Capabilities

`cli-api`. The output-collision requirements now state that the comparison uses
the path the OS resolves for the write, including a `..` after a symlink or
junction; a real input at that resolved path is rejected with the existing
message. The previous-output rule covers the resolved spelling for `--out` and
`--ci-out`, the executor's keeper rule is narrowed to the defensive filter, and
a target that resolves outside every input is allowed like its ordinary
spelling.

`input-formats` is not modified: the library scan, the public API and the
default directory scan accept no output paths and are untouched.

`compatibility` is not modified: the shim's options, formats and bytes are
unchanged; it shares the corrected output/identity predicates. No host row
applies.

## Impact

- **POSIX alias/`..` over a real input:** exit 2 with the existing
  `--out must not overwrite an input file` (or the per-flag message); the input
  is byte-identical; no report is written. This is the user-visible fix.
- **POSIX alias/`..` over a previous output:** still exit 0; the planner now
  recognises it through the same prefix rule, and the second run's report and
  `--json` bytes equal the first run's. The executor filter stays as defence.
- **Windows junction counterpart:** unchanged; the output is the lexical parent
  (`<root>/report.ndjson`), the real input under `real/` is loaded and not
  replaced, and two runs are byte-identical.
- **A real input at an ordinary output path:** still exit 2 with the existing
  message; `test/cli-plan-paths.test.ts:295-313` stays green unmodified.
- **A target that resolves outside every input:** allowed, like its ordinary
  spelling; a write through a link that points out of the input directory is no
  longer rejected merely because the spelling is under it.
- **First run and ordinary two-run bytes:** unchanged when the OS target is new;
  the first run's data-loss layout now exits 2. An ordinary `nested/../` (no
  link) resolves the same as today. The byte pins are the existing B-065 rows
  plus a new plain-`..` two-run row.
- **Path-identity table:** four named cells change and one out-link row is
  added; every other row is byte-identical. `realPathOf`, `isContained`,
  `pathKey` and the structural pin are untouched.
- **Public API:** unchanged. `src/index.ts` and the package `exports` map are
  untouched; `dist/index.d.ts` stays byte-identical. The
  `withoutWrittenOutputs` export is internal to the CLI module and is not
  reachable through the package `exports`.
- **B-058 and default scan:** unchanged; `isContained` stays lexical and I/O-free
  on the attachment hot path, and the default resolver still scans a supported
  file at an output path.
- **DROP-IN:** no host row applies. This is CLI path policy and a shared
  identity/output predicate, not an input adapter, report shell, print/PDF/email
  writer or compatibility-shim format change. The substitute suites are
  `cli-plan-paths`, `cli-output-scan`, `cli-ci`, `cli-email`, `cli-pdf`,
  `cli-history`, `path-identity`, `input-resolve-scan`, `compat`,
  `compat-sidecar`, `compat-attachments`, `compat-cjs`, `cli-execute` and the
  full unit gate; the next tag re-runs the full matrix. If the coordinator
  disputes the classification, rows 1 (Seed-Test/compat) and 2 (official
  Cucumber-js) run before merge.
