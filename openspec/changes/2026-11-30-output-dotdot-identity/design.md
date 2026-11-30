# Design — output identity through a `..` after a link

## Context

B-089 is fired. Two separate steps collapse the `..` before the OS sees it:

```ts
// src/path-identity.ts:30 — the shared identity walk
function canonicalPath(file: string): string {
  const resolved = path.resolve(file);   // "alias/.." becomes the parent
  ...
}

// src/path-identity.ts:58 — directory containment
export function isInside(parent: string, file: string): boolean {
  let current = path.resolve(file);      // same collapse
  ...
}

// src/output.ts:22-24 — the --out/--ci-out and shim gate
const outputPath = path.resolve(output);
const outputInfo = await stat(outputPath).catch(() => undefined);
if (!outputInfo?.isFile()) return false;
```

In the B-089 layout the lexical output path is missing, so
`outputOverwritesInput` returns **before** it looks at any input. Fixing only
`samePath` would still leave the primary `--out`/`--ci-out` overwrite open. Both
steps must speak the OS's path:

- `canonicalPath` must start from the spelling, not from a pre-collapsed
  `path.resolve`, so the nearest existing ancestor is resolved with the kernel's
  `..` order.
- `isInside` must walk the target's resolved parent, not the lexical ancestor
  string.
- `outputOverwritesInput` must `stat` and compare the spelling; the OS follows
  the link and applies `..` to the write target. Its lexical `path.resolve` is
  needed only for the exact-spelling branch.

`writeAtomic` (`src/output.ts:55-77`) does `mkdir(dirname(output), { recursive:
true })` and `rename(temp, output)` with the spelling, so the check must use the
same path the OS will write.

The consumers, from the actual code:

| Check | File and line | Predicates | Writable flag |
| --- | --- | --- | --- |
| `outputOverwritesInput` | `src/output.ts:16-53` | `stat` + `samePath` for the logo, an explicit file and every scanned directory file | `--out`, `--ci-out`; the compat shim's output |
| `pathConflicts` | `src/cli/paths.ts:18-35` | `samePath` for `--out`, `--pdf`, `--ci-out`, `--email`, the peer and the logo, then `conflictsWithInputs` | `--history`, `--baseline`, `--manifest` |
| `conflictsWithInputs` | `src/cli/paths.ts:6-16` | `samePath` for an explicit input, `isInside` for a directory input | `--pdf`, `--email`, `--history`, `--baseline`, `--manifest` |
| `planCli` `same` | `src/cli/plan.ts:293-294` | `samePath` on two spellings | every peer-output pair |

## Decision: resolve `..` through the OS at the check

Chosen: **fix the two identity bodies and the `outputOverwritesInput` gate**.
Rejected: **reject the unsafe spelling early with a new message**.

Why this shape:

1. **The primary guard is gated before the predicate.** In the B-089 layout the
   lexical output is missing; `outputOverwritesInput` returns false before the
   input loop. The stat and the comparisons must use the spelling. This is the
   `--out`/`--ci-out` and shim half; the predicate half alone is not enough.
2. **Call-site coverage.** Seven writable spellings reach the two predicates
   through four functions. A planner-level rejection would have to be inserted
   for the CLI flags and again in the shim, or it would leave the shim open. One
   corrected gate plus one corrected predicate pair covers every present and
   future caller, including the logo and peer checks.
3. **The write target is the OS answer.** `rename` does not normalise `..`; the
   kernel does. `canonicalPath` already resolves the nearest existing ancestor
   through symlinks; the only wrong step is `path.resolve` before that walk.
4. **A new target still works.** The guard fires when the OS target exists: an
   input on the first run of the B-089 layout, or a previous output. When the
   target is genuinely new, `stat` fails and the function returns false before
   the input scan, preserving the cheap first run. "The first run works" means a
   new target, not a missing lexical spelling; the B-089 first run is the
   data-loss run and must be caught.
5. **Existing messages and exit 2 are sufficient.** The user already knows the
   per-flag collision message. A new message needs its own contract, tests and
   docs, and it would not explain the write target better than the existing
   "must not overwrite an input file".
6. **B-058 is untouched.** The attachment boundary is `isContained`, not
   `samePath`/`isInside`/`outputOverwritesInput`; it stays lexical and I/O-free.
   Output paths are explicit and trusted under the documented model; this is a
   data-loss guard on the user's own write target, not a new trust boundary. No
   root, allowlist or cap moves.

A spelling that resolves to a safe non-input target keeps working, including a
`..` after a link. That is the difference from "reject the spelling": the fix is
about the target, not the syntax.

## Target shape

Three production files; no other caller changes.

### `src/path-identity.ts`

```ts
// Canonicalizes a path even when the file itself is missing. Windows
// pre-normalises `..` lexically before the walk (its order before a reparse
// point); POSIX keeps the spelling because the kernel applies `..` after a
// link. Each existing component then resolves in order, so a link after a
// missing segment is still resolved; the missing tail is lexical only until an
// existing component is reached. Case folds on Windows and macOS.
export function canonicalPath(file: string): string {
  // Windows `path.resolve` also handles a drive-relative C:foo against the
  // per-drive cwd.
  const spelled =
    process.platform === 'win32'
      ? path.resolve(file)
      : path.isAbsolute(file)
        ? file
        : `${process.cwd()}${path.sep}${file}`;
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
}

export function samePath(a: string, b: string): boolean {
  return canonicalPath(a) === canonicalPath(b);
}

// The rename target: the parent is resolved through the OS, the leaf is kept
// because `rename` replaces the leaf entry. This is deliberately not
// `canonicalPath(file)`.
function targetPath(file: string): string {
  return path.join(canonicalPath(path.dirname(file)), path.basename(file));
}

export function isInside(parent: string, file: string): boolean {
  let current = targetPath(file);
  for (;;) {
    if (samePath(current, parent)) return true;
    const next = path.dirname(current);
    if (next === current) return false;
    current = next;
  }
}
```

`foldCase`, `pathKey`, `isContained` and `realPathOf` stay byte-identical.
`existingRealPath` changes one call: it uses `realpathSync.native`, not
`realpathSync`, because Node's JS `realpathSync` collapses a `..` after a link
lexically on POSIX before following the symlink (Linux 22.22.0 probe: JS
`realpathSync` returns ENOENT while `.native` and `stat` hit the real input).
The helper's signature, try/catch and `undefined` answer stay. `samePath`'s body
is unchanged; its private walk changes. `absoluteSpelling` is removed:
`canonicalPath` owns the spelling form and is exported for the output gate;
`targetPath` stays private to `isInside`. The `direct` whole-path fast path is
removed so the compat bundle stays under the B-088 2 % stop; every existing
component resolves in order.

### `src/output.ts`

```ts
const outputPath = path.resolve(output); // exact-spelling branch only
// The spelled stat is the fast path; a missing intermediate makes it fail, so
// stat the rename target (canonical parent + kept leaf), which is what `mkdir`
// + `rename` produce. A genuinely new target returns false before the input
// scan; the canonical walk runs only on the fallback.
const outputInfo =
  (await stat(output).catch(() => undefined)) ??
  (await stat(
    path.join(canonicalPath(path.dirname(output)), path.basename(output)),
  ).catch(() => undefined));
if (!outputInfo?.isFile()) return false;

if (logo) {
  const logoInfo = await stat(logo).catch(() => undefined);
  if (logoInfo?.isFile() && samePath(logo, output)) return true;
}
...
if (inputInfo.isFile() && samePath(input, output)) return true;
...
if (!samePath(file, output)) continue;
if (
  options.isWrittenOutput !== undefined &&
  (await options.isWrittenOutput(file))
) {
  if (path.resolve(file) === outputPath) break;
  continue;
}
```

The only change is the lazily computed rename-target stat and the three
`samePath` second arguments; the operator order, the early return and the
exact-spelling comparison stay. The shim calls the same function, so its
report-output collision is corrected without a shim edit.

Why not a separate exported `writeTarget`/`targetPath` helper for the gate? The
gate computes the rename target from the exported `canonicalPath` only on the
fallback; a separate exported helper adds a function to the compat bundle and
pushes it over the B-088 2 % stop. The partial `path-identity` mock in
`test/cli-output-scan.test.ts` now spreads the actual module and overrides only
`samePath`. `isInside` keeps its private `targetPath` with the same
canonical-parent + kept-leaf rule.

### `src/cli/execute.ts`

Add `export` to the existing `withoutWrittenOutputs` and a "Test seam" comment;
the body is unchanged. The keeper branch stays as defence in depth for a planner
miss or a post-check swap.

### Why `isInside` keeps the leaf

`rename(temp, output)` replaces the leaf entry; the parent is the part the OS
follows. `samePath` canonicalises the whole path because two spellings of the
same stat target are the same file. That is the existing asymmetry in the b4
table (`samePath(filelink, target)` is true; `isInside(real, filelink)` is false)
and it stays. Starting `isInside` from `canonicalPath(file)` would resolve the
leaf and change the filelink row for a write that replaces the link, not the
target. The JSDoc must state the rule so a future merge does not remove it.

The same-file check in `outputOverwritesInput` stays conservative and resolves
the leaf: a `--out`/`--ci-out`/`--email`/shim output that is a link to an input
is still rejected, as today. The containment check keeps the leaf: a
`--pdf`/`--history`/`--manifest` output whose *parent* resolves outside every
input is allowed even when the leaf link points back in, because the write
replaces the link entry and leaves the target untouched. The design does not ask
the two predicates to agree on the leaf; the b4 table and the existing
`--out link` rejection are the proof.

### Why the walk is correct for a missing target

`writeAtomic` creates the parent recursively and then renames. A spelling can
contain a missing component before a `..` that returns to an existing
directory, and a later component can be an existing link; the write target is
therefore resolved component by component, not just at the longest existing
prefix:

- `<root>/alias/../run.json` (missing file): the full spelling fails; the
  component walk resolves `alias` → `<root>/real/sub`, applies `..` →
  `<root>/real` and appends `run.json`. Windows applies `..` lexically before
  the junction; Windows pre-normalises `..` before the component walk, so it
  yields `<root>/run.json`.
- `<root>/alias/../sub/../run.json`: every existing component resolves in order,
  so the OS order is preserved for every link the kernel traverses.
- `<root>/missing/../run.json` (missing `missing`, `run.json` an input): the
  spelled stat fails, but the rename-target stat sees `<root>/run.json`; the
  POSIX component walk reaches `<root>/run.json` after the lexical `missing`, so
  the input is rejected. `mkdir` + `rename` produce the same write target.
- `<root>/missing/../link/run.json` (missing `missing`, `link` → `<root>/outside`):
  the component walk creates `missing` lexically, applies `..`, resolves `link`
  and reaches `<root>/outside/run.json`. Stopping at the first existing prefix
  would have kept `link` literal and missed the explicit input.
- On Windows, pre-normalising `..` with `path.resolve` before the component
  walk is correct because the OS applies `..` lexically before a reparse point;
  the table pins both splits.
- relative spellings: the walk starts at the spelling and resolves each
  component from the cwd, so the result is absolute and cwd-correct.
- a drive-relative `C:foo` is resolved by `path.resolve` on Windows against the
  per-drive cwd; there is no dedicated fixture (test gap, not a behaviour
  residual).

## Call-site impact

| Call site | Old answer | New answer | User-visible |
| --- | --- | --- | --- |
| `outputOverwritesInput` `--out` | lexical stat misses the OS target → false | spelled stat sees the input; `samePath` matches → true → `--out must not overwrite an input file`, exit 2 | the fix |
| `outputOverwritesInput` `--out` over a previous output | lexical stat misses or matches | spelled stat matches; the prefix allows; the exact-spelling branch continues the scan as today | exit 0, equal bytes |
| `outputOverwritesInput` `--ci-out` | same miss | same fix → `--ci-out must not overwrite an input file or the logo` | the fix |
| `outputOverwritesInput` logo | lexical comparison | spelling comparison → the logo at the OS target is caught | stricter, same policy |
| `conflictsWithInputs` `--pdf`/`--email` | alias/`..` into an input dir → false | `isInside` true → the existing per-flag message | stricter, same policy as the ordinary spelling |
| `pathConflicts` `--history`/`--manifest` | alias/`..` inside an input dir → false | `isInside` true → the existing per-flag message | stricter, same policy as the ordinary spelling |
| `planCli` `same` peer pair | `--ci-out alias/../report.html` vs `--out real/report.html` → false | `samePath` true → `--ci-out must not overwrite --out` | stricter, same policy as the ordinary spelling |
| `outputOverwritesInput` `--out` with a missing intermediate | lexical stat misses the OS target → false | spelled stat fails, the rename-target stat sees the input; the component walk matches → true → exit 2 | the fix |
| `conflictsWithInputs`/peer with a missing segment before a link | the first-prefix walk keeps the link literal → false | the component walk resolves the link → true → the existing per-flag message | the fix |
| compat shim report output | same lexical miss | same correction through `outputOverwritesInput` | a `compat` row; no option/format/byte change |
| target through a link that points outside the input dir | lexical `isInside` true → rejected | resolved target outside → allowed, like its ordinary spelling | a deliberate loosening, pinned |
| ordinary spelling, no link | unchanged | unchanged | none |

No `src/cli/plan.ts`, `src/cli/paths.ts` or `src/compat/**` edit.

## Edge-case table change

The table in `test/path-identity.test.ts` is the contract. Four cases change and
one row is added; every other row is byte-identical. `win32` is the key, not
`folds`: Darwin is POSIX for `..` order even though it folds case.

| Case | Old expectation | New expectation | Why |
| --- | --- | --- | --- |
| `samePath(<root>/alias/../x.txt, <root>/x.txt)` | true | `win32` true, POSIX false | POSIX applies `..` after the link; Windows normalises before the junction |
| `samePath(<root>/alias/../x.txt, <root>/real/x.txt)` | false | `win32` false, POSIX true | same |
| `isInside(<root>/real, <root>/alias/../x.txt)` | false | `win32` false, POSIX true | the target is `real/x.txt` on POSIX |
| `isInside(<root>/real, <root>/alias/leaf.txt)` | false | true on both | the target is `real/sub/leaf.txt`; the old walk jumped from `alias` to the root and skipped `real` |
| **new:** `isInside(<root>/real, <root>/real/outlink/leaf.txt)` with `outlink -> <root>/outside` | true (old lexical walk) | false on both | the resolved target is `<root>/outside/leaf.txt`; a write there does not replace an input |

The alias-leaf row is a deliberate widening, not a side effect of the `..` row:
a missing leaf under a symlinked parent lands inside the link target's parent at
every depth. The ordinary spelling `--pdf real/sub/leaf.txt` is already
rejected; `--pdf alias/leaf.txt` was the same write spelled through the link. It
is closed in the same predicate. The CLI row for it runs on both platforms
because the link resolution is not split.

The out-link row is the matching loosening: a target that resolves outside every
input is allowed, exactly as its ordinary resolved spelling is. The new table
row and a CLI row pin both sides.

Unchanged rows that look adjacent, pinned so a future reader does not "fix" them:

- `isInside(<root>, alias/../x)` is true on both: the target is under the root,
  whatever the platform's `..` order.
- `samePath(alias/missing.txt, real/sub/missing.txt)` is true on both: the
  missing tail is appended to the resolved link target.
- `samePath(alias, real/sub)` is true on both.
- `samePath(filelink, x)` is true and `isInside(real, filelink)` is false on both
  (the leaf is not followed by `isInside`).
- `samePath(dangling, missing)` is false on both.
- the case, trailing-separator, sibling-prefix, UNC and drive rows are unchanged.
- `realPathOf(alias/../x)` keeps its platform split; it is the async OS answer,
  not the predicate answer.

### Proof of the new cells

Windows 11 Pro 10.0.26300, Node 26.13.1, an unprivileged junction
`alias -> <root>/real/sub`, fixture `<root>/x.txt`, `<root>/real/x.txt`:
`samePath(alias/../x, root/x)` true, `samePath(alias/../x, real/x)` false,
`isInside(real, alias/../x)` false, and `isInside(real, alias/leaf)` false today
→ true after the parent walk. The trailing-separator and plain-`..` rows stayed
true. The POSIX cells follow from `realpath`'s component order: `alias` →
`real/sub`, then `..` → `real`. Linux CI runs the same file; the Windows cells
are the local proof for the junction half. `test/path-identity.test.ts` is the
only source of the table; the design's probe is reproduced by its fixture, not
by a committed script.

`realpathSync` and `fs/promises.realpath` differ on Windows (case and 8.3 form,
per the b4 design); the table's `realPathOf` rows keep using the async API, and
the predicate rows use `realpathSync.native` through `canonicalPath`, so the OS,
not Node's JS walk, applies `..` after a link.

## Acceptance criteria

- **AC1 — The POSIX alias/`..` overwrite is prevented for a scanned `--out`.**
  A new CLI row scans `<root>/real/` with a valid NDJSON input at
  `real/report.ndjson`, creates `alias -> real/sub`, runs
  `--out alias/../report.ndjson`, and asserts exit 2, the existing
  `--out must not overwrite an input file` message, a byte-identical input and
  no report at either the lexical or the resolved target. A second variant also
  creates a stale previous output at the lexical `<root>/report.ndjson`; the run
  must still reject, the real input and the stale file must both be unchanged.
  Red today (exit 0 and the input replaced).
- **AC2 — The POSIX alias/`..` overwrite is prevented for an explicit input.**
  The same layout with `real/report.ndjson` named explicitly exits 2 with the
  same message and leaves the input byte-identical. Red today.
- **AC3 — Every writable output uses the OS target.** POSIX rows for
  `--ci-out` with the target **equal to the real `run.ndjson`** (with `--out`
  outside and `--ci markdown`) exit 2 with
  `--ci-out must not overwrite an input file or the logo`. POSIX rows for
  `--pdf`, `--email`, `--history` (with `--out`) and `--manifest` (with `--out`)
  use a **new** target inside the scanned `real/` and exit 2 with the existing
  per-flag containment message; the scanned input is unchanged. A new or
  previous `--ci-out` inside the scanned directory remains an output (B-065), not
  an input. An explicit-input variant adds `--ci-out alias/../run.ndjson` and
  `--pdf alias/../run.ndjson` with `real/run.ndjson` named explicitly (exit 2,
  the same messages); the target and the explicit input are the same file. A
  POSIX peer row (`--out real/report.html --ci-out
  alias/../report.html`) exits 2 with `--ci-out must not overwrite --out`. A
  POSIX logo row (`--out real/logo.png --logo alias/../logo.png`) exits 2 with
  the existing report message. A POSIX relative spelling of the alias/`..`
  output rejects the same way. Red today.
- **AC4 — The alias-leaf widening is pinned.** A CLI row on **both** platforms
  uses a scanned `real/` and `--pdf alias/leaf.pdf` where `alias -> real/sub`;
  exit 2 with the existing `--pdf must not overwrite an input file or directory`
  message and the scanned input unchanged. Red today (exit 1 without the optional
  engine, or a write).
- **AC5 — The out-link loosening is pinned.** A table row for
  `isInside(real, real/outlink/leaf.txt)` with `outlink -> <root>/outside`
  expects false on both platforms; a CLI row (`--email
  real/outlink/mail.html`) exits 0, writes the email under `<root>/outside/`,
  and leaves the scanned input unchanged. Red today (the old `isInside` rejects).
- **AC6 — The Windows junction counterpart is pinned.** The scanned layout on a
  junction host runs twice with `--out alias/../report.ndjson`; both exit 0, the
  output is `<root>/report.ndjson` (the lexical parent), the real input at
  `real/report.ndjson` is loaded and byte-identical, and the second report and
  `--json` bytes equal the first. The table's Windows cells pin
  `samePath`/`isInside` as lexical. The row skips visibly only when the host
  refuses junction creation.
- **AC7 — A real input at an ordinary output path still exits 2.** The existing
  `test/cli-plan-paths.test.ts:295-313` stays green unmodified for `--out` and
  `--ci-out`; the new rows reuse the same messages. No new message.
- **AC8 — First-run and two-run bytes stay identical where no unsafe spelling is
  used.** The existing B-065 byte rows (`.ndjson` report, `.jsonl` CI, `.json`
  planner, relative/absolute/case/symlinked-parent spellings) stay green
  unmodified. A new row runs `--out results/report.ndjson --json` twice with a
  plain `nested/../` spelling (`results/nested/` exists) and asserts exit 0, the
  report at `results/report.ndjson`, byte-equal report and stdout, and the first
  report equals `generateReport` on the two explicit inputs in the resolver's
  sorted order. The alias/`..` previous-output row also asserts equal
  first/second bytes.
- **AC9 — The shim shares the correction (POSIX).** A `test/compat.test.ts` row
  with `jsonFile = <root>/real/report.json` and `output = <root>/alias/../report.json`
  rejects with `compat: output must not overwrite an input file` and leaves the
  input byte-identical. The row is POSIX-only with a visible skip (the Windows
  OS normalises `..` before a junction, so the shim writes `<root>/report.json`
  and the input is untouched; that split is pinned by the CLI and table rows).
  It needs a local directory-link probe and a `symlink` import; this is another
  probe copy, so B-087's note grows (the hoist stays deferred). Red today on
  POSIX (the shim writes the HTML over the input). No shim option, format or
  byte change.
- **AC10 — The path-identity table is intentionally changed with an exact diff.**
  The table diff is exactly the four changed cases plus the one new out-link
  row; the four names that describe the old answer change to say "on
  Windows"/"on POSIX"/"inside". Every other table row is byte-identical; the
  fixture gains `outside/` and `outlink` only. The file is green on Windows
  and Linux; the Windows cells are proven by the probe, the POSIX cells by Linux
  CI and the kernel order. **[diff proof, not a unit test]**
- **AC11 — No attachment-root, B-058 or default-scan change.**
  `src/input/playwright.ts`, `src/attachment.ts`, `src/input/load.ts`,
  `src/input/files.ts`, `src/cli/args.ts` and `src/index.ts` are not in the diff.
  `isContained` and `realPathOf` are byte-identical. The `playwright`,
  `playwright-retry-evidence`, `playwright-source-line` and `attachment` suites
  pass unmodified. `resolveInputFiles(dir)` still scans a supported file at an
  output path (the B-065 default-scan row).
- **AC12 — No new surface, option or message.** `--help` and `--capabilities`
  bytes are unchanged; no new CLI option, default, environment variable,
  dependency, package export or exit code exists. `src/cli/execute.ts` gains one
  `export` keyword on the existing `withoutWrittenOutputs` for a direct test; its
  body is unchanged, and the package `exports` map and `dist/index.d.ts` are
  untouched.
- **AC13 — The cli-api spec delta is coherent.** The delta states the OS-resolved
  output rule for every writable flag, flips the POSIX alias/`..` real-input
  scenario to exit 2 with the input unchanged, keeps the previous-output success
  for `--out`/`--ci-out`, keeps the ordinary real-input rejection, keeps the
  Windows lexical parent, adds the alias-leaf and out-link cases, and keeps the
  executor keeper as a defensive invariant. `openspec validate --strict` is
  green. **[CLI gate, not a unit test]**
- **AC14 — Gate green and no weakened test.** `npm run hygiene` and
  `npm run check` green; the suites in the test plan pass; the only test-file
  changes are the three named files; the flipped keeper row is a spec change,
  not a loosened assertion (exit 0 + overwrite → exit 2 + unchanged); no other
  assertion is deleted, skipped or loosened. Post-implementation reviewers: SCR,
  CR, DAR, STR and SEC (path handling); no CMP (no report feature).

## Test plan

`test/path-identity.test.ts` (four cases plus one new row; the fixture gains
`outside/` and `outlink -> outside`):

- `samePath`: alias/`..` vs `<root>/x.txt` and vs `<root>/real/x.txt`, expected
  with `process.platform === 'win32'`; names gain "on Windows"/"on POSIX".
- `isInside`: alias/`..` vs `<root>/real`, expected with
  `process.platform === 'win32'`; the alias-leaf case flips to true on both
  platforms and its name loses "not"; the new out-link row is false on both.
- No other table line changes. `realPathOf`, `isContained`, `pathKey`, the
  structural pin, the UNC/drive and case rows stay.

`test/cli-output-scan.test.ts` (the B-089 describe, one new allowed row, one
direct filter row):

1. **Previous output at alias/`..`** (existing, with `--json`): both runs exit 0
   and `againReport === firstReport`, `again.stdout === first.stdout`.
2. **Real scanned input at the POSIX alias/`..`** (replaces the keeper row):
   exit 2, `--out must not overwrite an input file`, input byte-identical, no
   report at either target. `skipIf(win32 || !DIRECTORY_LINKS)`.
3. **Stale lexical previous output + real input at the resolved target**:
   `<root>/report.ndjson` is a previous HTML; `real/report.ndjson` is a real
   NDJSON input; `--out alias/../report.ndjson` exits 2, both files
   byte-identical. This is the discriminator against a lexical `stat`/compare.
   `skipIf(win32 || !DIRECTORY_LINKS)`.
4. **Real explicit input at the POSIX alias/`..`**: same with the input named
   explicitly; exit 2, unchanged. `skipIf(win32 || !DIRECTORY_LINKS)`.
5. **Windows junction counterpart** (existing row, strengthened): both runs exit
   0 with `--json`, the output is `<root>/report.ndjson`, the `real/` input is
   unchanged, and the report and stdout bytes are equal. `skipIf(!win32 ||
   !DIRECTORY_LINKS)`.
6. **Writable flags at POSIX alias/`..`** (`it.each`): `--ci-out` with the
   target **equal to the real `run.ndjson`** (`--out outside.html --ci markdown
   --ci-out <spelling>`) and `--pdf`/`--email`/`--history`/`--manifest` with a
   new target inside the scanned `real/` (`<spelling>` for `summary.pdf`,
   `mail.html`, `history.json`, `manifest.json`; `--out outside.html` where the
   flag requires it); each over a scanned `real/` with a real `run.ndjson`; exit
   2 with the existing per-flag message, input unchanged. Add explicit-input
   variants for `--ci-out` and `--pdf` with `real/run.ndjson` named explicitly
   and `alias/../run.ndjson` as the target (the same file; exit 2, the same
   messages). `skipIf(win32 || !DIRECTORY_LINKS)`. `--pdf` is
   rejected before the engine, so the row does not need Chromium.
7. **Peer output at POSIX alias/`..`**: `--out <root>/real/report.html
   --ci markdown --ci-out <root>/alias/../report.html`; exit 2, `--ci-out must
   not overwrite --out`, neither file written. `skipIf(win32 ||
   !DIRECTORY_LINKS)`.
8. **Alias leaf** (both platforms, `!DIRECTORY_LINKS` skip): scanned `real/`,
   `--pdf alias/leaf.pdf`; exit 2, `--pdf must not overwrite an input file or
   directory`, input unchanged.
9. **Out-link allowed** (both platforms, `!DIRECTORY_LINKS` skip): scanned
   `real/` with `outlink -> <root>/outside`; `--email
   <root>/real/outlink/mail.html`; exit 0, the email is written under
   `<root>/outside/`, the input is unchanged.
10. **Relative alias/`..` `--out`**: build the relative path to `alias` plus
    `..${sep}report.ndjson` (do not pass it through `path.join`/`path.relative`,
    which normalise the `..`); exit 2 with the report message; input unchanged.
    `skipIf(win32 || !DIRECTORY_LINKS)`.
11. **Logo at alias/`..`**: `<root>/real/logo.png` is a file; `--out
    <root>/real/logo.png --logo <root>/alias/../logo.png`; exit 2 with the
    existing report message; the file is unchanged. `skipIf(win32 ||
    !DIRECTORY_LINKS)`.
12. **Plain `..` two-run bytes** (no link): `results/nested/` exists; `--out
    results/nested/../report.ndjson --json` twice; exit 0, report at
    `results/report.ndjson`, report and stdout byte-equal, first report equals
    `generateReport` on the sorted explicit inputs. Both platforms.
13. **Direct keeper/filter pin**: dynamically import `withoutWrittenOutputs`
    (so the file collects at Red); a temp `report.html` with `<!doctype html>`
    and a real `run.ndjson` at an excluded path → the HTML is dropped, the JSON
    is kept; a list with only real inputs returns the original object (`toBe`).
14. **Compat shim row** in `test/compat.test.ts`: the AC9 POSIX row, with a
    local directory-link probe and a `symlink` import; skip visibly on `win32`
    or when the host refuses the link (B-087's probe list grows; the Windows
    split is already pinned by the CLI and table rows).
15. **Previous CI output at alias/`..`** (POSIX, byte pin): scanned `real/`,
    `--out <root>/outside.html --ci markdown --ci-out alias/../summary.jsonl`
    twice; both exit 0, the second CI bytes equal the first, the real input is
    unchanged, and the previous CI file is not parsed. This pins the
    `--ci-out` half of the planner's prefix recognition; the `--out` half is
    item 1. `skipIf(win32 || !DIRECTORY_LINKS)`.
16. **Missing intermediate before `..`** (both platforms): scanned `results/`
    with a real `run.ndjson`; the `results/missing/` directory does not exist;
    `--out results/missing/../run.ndjson` exits 2 with
    `--out must not overwrite an input file`, the input is byte-identical and
    `results/missing` stays absent. This pins the lexical stat fallback.
17. **Missing segment before a link** (POSIX, `skipIf(win32 ||
    !DIRECTORY_LINKS)`): `root/outside/run.ndjson` is the explicit input,
    `link -> outside`, `missing/` absent; `--out` and `--pdf`
    `root/missing/../link/run.ndjson` exit 2 with the per-flag message and the
    input is byte-identical. This pins the POSIX component walk; the table diff
    stays frozen.

`test/cli-plan-paths.test.ts`, `test/cli-execute.test.ts`, `test/cli-edge.test.ts`,
`test/cli-ci.test.ts`, `test/cli-email.test.ts`, `test/cli-pdf.test.ts`,
`test/cli-history.test.ts`, `test/input-resolve-scan.test.ts`, `test/inputs.test.ts`,
`test/compat*.test.ts` (except the one new row), `test/playwright*.test.ts`,
`test/attachment*.test.ts` and `test/capabilities.test.ts` run unmodified. The
native B-065 real-input rows and the ordinary `nested/../` rows are the
regression net.

### Red state

On the unmodified tree:

- the four table expectations fail on the host that has the changed answer:
  `samePath`/`isInside` alias/`..` on POSIX, the alias-leaf `isInside` row on
  Windows and Linux; the new out-link row fails on both;
- the POSIX CLI rejection rows fail today with exit 0 and the input replaced
  (`--out`, `--ci-out`), exit 0 with a new output created inside `real/`
  (`--email`, `--history`, `--manifest`), or exit 1 without the optional engine
  / possibly exit 0 with Chromium (`--pdf`) instead of exit 2. The `--history`
  row's target is a **new** sidecar, not a malformed one, so its old exit is 0;
- the alias-leaf, out-link, logo and relative rows fail as described;
- the compat row fails today (the shim writes the HTML over the input);
- the direct filter row fails with a `TypeError` after the dynamic import (the
  export does not exist yet), while the file still collects;
- the previous-output rows, the Windows row, the plain `..` byte row and the
  existing B-065 rows are green at Red; they are the regression pins.

The POSIX rows skip on a Windows host. The Red worker records the POSIX red on
Linux CI or WSL (if available) and records the Windows skips plus the table's
Windows cell; if no POSIX host is available before implementation, state that
the POSIX red is derived from the kernel probe and is confirmed Green on Linux
CI. The b4 and B-065 gates already accept the Linux-only POSIX proof.

The Red worker records the exact run output in `gate.md`.

## B-058 and the trust model

- `src/input/playwright.ts` is not in the diff. The roots are still
  `[inputDir, process.cwd()]`, each `realpath`-or-`resolve`d; the leaf is still
  `lstat`-checked, the target still `realpath`ed and checked with `isContained`,
  the 50 MB/100 MB caps and the skip-reason order are untouched.
- `isContained` stays lexical and I/O-free: the attachment hot path gains no
  syscall, and `src/attachment.ts` is untouched. `docs/PLAYWRIGHT-JSON.md` stays
  literally true.
- Output paths are explicit and trusted under the documented model; the new
  syscalls are a planner-only identity walk, bounded by the path segment count
  and paid once per output flag and once per compared scanned file when the
  target exists. The `stat(output)` early return keeps a genuinely new target
  cheap: no input scan is added for a first run that writes a new file.
- It is a data-loss guard, not a security boundary; a file swapped after the
  check (TOCTOU) is unchanged.
- No root, allowlist, cap, skip reason or attachment option moves. B-058 stays
  open as it is.

## Default scan and output bytes

- `collectReportFiles`, `resolveInputFiles`, `loadInputs`, `scanInputBytes` and
  the library API are untouched. The default directory scan still includes a
  supported file at an output path; only the CLI planner's collision checks (and
  the executor's existing filter) use the new answer.
- The writers are untouched. A genuinely new output target returns false before
  the input scan; an ordinary `nested/../` spelling resolves the same; the
  report, summary, CI, PDF, email, history and manifest bytes are therefore
  unchanged. The alias/`..` first run over a real input now exits 2; the
  alias/`..` previous-output second run is the B-065 success path with equal
  bytes.
- The exact-spelling branch in `outputOverwritesInput` keeps its lexical
  `outputPath`: for a previous output at alias/`..` the canonical match is true,
  the prefix is true and `path.resolve(file) !== outputPath` continues the scan,
  as it does today for a symlinked parent; for a real input the prefix is false
  and the function returns true before that branch.

## Hard parts and risks

- **The early gate.** `outputOverwritesInput` must stat the spelling. Statting
  `path.resolve(output)` makes every B-089 `--out`/`--ci-out` row exit 0 before
  the predicate runs. A spelling with a missing intermediate makes the spelled
  stat fail, so the rename target (canonical parent + kept leaf) is stat'ed as
  the fallback, lazily; the comparisons still use the spelling. The
  stale-lexical and missing-segment rows are the guards against a partial fix.
- **The missing segment.** A missing component before or after a `..` can return
  to an existing directory, and a later component can be an existing link. The
  POSIX component walk resolves each existing component in order; the
  first-prefix walk would keep the later link literal, and the spelled/lexical
  stats would miss the write target. Windows pre-normalises `..` with
  `path.resolve` before the walk because its `..` order is lexical before a
  reparse point. B1/B2/B3 CLI rows pin these without changing the frozen table
  diff.
- **The alias-leaf widening.** `isInside(real, alias/leaf)` now rejects a
  `--pdf`/`--email` target that was previously allowed and writes into `real/`.
  It is the same write, spelled through the link, and the ordinary spelling is
  already rejected. AC4 pins it on both platforms.
- **The out-link loosening.** A target at `real/outlink/leaf` with `outlink`
  pointing outside `real/` is now allowed, because the resolved write is
  outside. The ordinary resolved spelling is allowed too; AC5 pins the table row
  and the CLI write. Confirm as part of the contract.
- **The leaf/parent asymmetry.** `samePath` resolves the leaf; `isInside` does
  not follow a leaf link. `rename` replaces the leaf entry, so this is correct,
  but a future "one predicate" simplification would change `--pdf <link>` and the
  b4 filelink row. The JSDoc must say it.
- **The table key.** Use `win32`, not the existing `folds` constant, for the
  `..`-after-link rows. Darwin is POSIX for `..` order; its case fold is a
  separate rule. CI has no macOS unit job (b4 accepted that gap); the POSIX cells
  run on Linux.
- **The realpath syscall.** Node's JS `fs.realpathSync` normalises `..`
  lexically on POSIX before following a link; only `realpathSync.native` (and
  `fs/promises.realpath`) follows the kernel. The 2026-11-30 Linux gate caught
  that the first implementation kept the byte-identical `existingRealPath` and
  therefore still allowed the overwrite. The helper changes one call;
  `foldCase`, `pathKey`, `isContained` and `realPathOf` stay byte-identical.
- **The previous-output branch.** The planner now recognises a previous output at
  the alias/`..` spelling through the spelled `stat`/`samePath` and the writer
  prefix. Do not turn that into a rejection: a previous output must stay
  runnable (B-065). The executor filter remains as defence in depth and the
  direct filter test pins the keeper.
- **The drive-relative spelling.** `C:foo` is resolved by `path.resolve` on
  Windows against the per-drive cwd, which is the OS answer. There is no
  dedicated fixture, so this branch is an untested gap, not a behaviour residual.
  No test changes.
- **Relative spellings.** `canonicalPath` uses the cwd string on POSIX, not
  `path.join`/`path.resolve`, so a relative `alias/../x` keeps its `..`; the new
  relative CLI row is the proof.
- **Performance.** The spelled `stat(output)` is the fast path; the rename-target
  walk runs only when it fails, and then one `realpathSync` attempt per
  component. The whole-path `direct` fast path was removed to keep the compat
  bundle under the B-088 2 % stop, so an existing path now resolves per
  component in the planner. The attachment path is unchanged.
- **The compat shim.** It shares `outputOverwritesInput`/`samePath`; its
  report-output collision and sidecar identity answer become OS-true. No shim
  option, format, artifact or normal-spelling byte changes; the B-065 shim
  residual (no `isWrittenOutput` opt-in, so a shim output with a supported
  extension still fails on the second run) stays documented. One `compat` row
  (AC9) covers the collision; no host row.
- **The partial `path-identity` mock.** `test/cli-output-scan.test.ts` mocks
  `../src/path-identity.js` for the case-folded sibling row; it now spreads the
  actual module and overrides only `samePath`, because `src/output.ts` imports
  `canonicalPath` for the lazy rename-target stat. Any other partial mock must
  do the same.
- **The writer's temporary directory.** `writeAtomic` computes
  `path.dirname(output)` from the spelling and `path.join`s the temp beside it;
  for a `..` after a link the temp can be normalized to the link's parent while
  the rename target resolves through the link. A cross-device target fails
  `EXDEV`, removes the temp and writes nothing. Pre-existing, writer unchanged.
- **Stale docs.** Besides the path-identity and CI sentences, update
  `docs/ARCHITECTURE.md`'s CLI bullet (`:505-509`, "ordinary output spelling")
  and the B-065 resolved row in `docs/BACKLOG.md:150-152`, which still lists the
  alias/`..` overwrite as a residual; when B-089 moves to Resolved, keep the
  "previous outputs not named by the current run are still scanned" residual and
  drop the alias/`..` one.
- **The executor test seam.** `withoutWrittenOutputs` gains `export`; knip counts
  `test/**/*.test.ts` as an entry, so the test consumer is not dead code. The
  package `exports` map and `dist/index.d.ts` are untouched; the internal
  declaration file is not a package export. Use a dynamic import in the test so
  the file collects at Red.
- **esbuild bundle.** `src/path-identity.ts` is carried by `dist/index.js`,
  `dist/cli.js` and `dist/compat/cucumber-html-reporter.js`; `src/output.ts` by
  `dist/cli.js` and the compat bundle. The walk is a small body change and the
  output function moves two arguments; per B-088 the diagnostic trigger is
  ±500 B per bundle, a leave is diagnosed and recorded, above 2 % stops (PCA).
  Measure all three bundles; no hard range.

## Data flow

- **CLI planning:** argv → `planCli` → `pathConflicts`/`outputOverwritesInput` →
  `samePath`/`isInside`/the spelled `stat` → the existing messages/exit 2 →
  `executePlan` writes to the same OS target the check used.
- **Inputs:** unchanged; `resolveInputFiles` → `realPathOf` → scan/load.
- **Attachments:** unchanged; `realpath` → `isContained` (lexical, no I/O added).
- **Outputs:** unchanged writers; only the planner's answer moves.

## ADRs

No new ADR. The change follows ADR 0002 (single package, ESM) and ADR 0006
(inline attachments / trust model), neither of which it alters. It follows the
2026-11-29 path-identity decision (the b4 seam, which deferred B-089), the
2026-11-30 output-scan-exclusion decision (exclude, do not fail early; first run
works) and the B-065 precedent for a user-visible narrow bug fix with a spec
delta. It is not a `skip_specs` internal seam: the CLI behaviour changes.

## Estimate

TDD-Red ≈ 2.5 h (the table cases and the out-link row, the B-089 suite rework
with the stale-lexical, explicit, four-flag, peer, alias-leaf, out-link, logo,
relative and byte rows, the direct filter row, the compat row, the red-state
record), implementer ≈ 1.5 h (one identity module, one output-function change,
one export, comments), proofs/docs ≈ 2 h (the table diff, the byte pins,
Windows + Linux, the spec delta, four doc edits, B-089 note, bundle), review-fixer
≈ 1 h. About 6-8 h in total, two workers, no new dependency and no fixture. Diff
direction: source ≈ +55/−25 across `src/path-identity.ts`, `src/output.ts` and
`src/cli/execute.ts`; test ≈ +220/−25 in three files; spec delta ≈ 150 lines;
docs ≈ 8 lines.

## Decisions and confirmations

1. **Fix — decided: resolve `..` through the OS at the check, not reject the
   spelling.** The gate, the call-site coverage, the new-target first run and
   the existing messages decide it; see "Decision" above.
2. **The early gate — decided: `outputOverwritesInput` stats and compares the
   spelling.** A predicate-only fix leaves `--out`/`--ci-out` and the shim open;
   the lexical `outputPath` stays for the exact-spelling branch, and the lazy
   rename-target stat (canonical parent + kept leaf) runs when a missing
   intermediate makes the spelled stat fail.
3. **`isInside` leaf — decided: parent canonical, leaf kept.** The rename target
   is the leaf; the filelink row and `--pdf <link>` stay unchanged. Confirm the
   alias-leaf widening (it now rejects a write under a symlinked input parent)
   and the out-link loosening (it now allows a write that resolves outside).
4. **Table change — decided: four cases plus one new out-link row, keyed on
   `win32`.** The alias-leaf row flips on both platforms; the two `samePath` and
   one `isInside` alias/`..` rows flip on POSIX only; the out-link row is false
   on both.
5. **Executor keeper — decided: keep the branch and export
   `withoutWrittenOutputs` for one direct test.** The CLI-reachable case is now
   the planner rejection; the branch covers a planner miss or a post-check swap.
6. **Messages — decided: reuse the existing per-flag messages and exit 2.** No new
   message, option or default.
7. **B-058 / default scan — decided: unchanged.** `isContained`, the attachment
   roots, caps and skip order stay; the default scan stays.
8. **DROP-IN — coordinator accepted on 2026-11-30.** No host row: CLI path
   policy and shared identity/output predicates; no input adapter, report
   shell, print/PDF/email writer or shim format/option change. One `compat`
   unit row covers the shim collision. Substitute suites: `cli-plan-paths`,
   `cli-output-scan` (the new rows), `cli-ci`, `cli-email`, `cli-pdf`,
   `cli-history`, `path-identity`, `input-resolve-scan`, `compat`,
   `compat-sidecar`, `compat-attachments`, `compat-cjs`, `cli-execute` and the
   full unit gate; the next tag re-runs the full matrix. If disputed, rows 1 and
   2 run before merge.
9. **Changelog — decided: none in this change.** Release prep adds one `Fixed`
   line: an output spelling with `..` after a symlink or junction now resolves
   the way the OS writes it, so a real input at that target exits 2 with the
   existing message; a target that resolves outside every input is allowed. No
   version bump, tag, stage or publish.
10. **macOS — decided: the POSIX expectation is correct for Darwin; no unit job.**
    The `..` order is POSIX; the case fold is separately pinned on Windows. The
    b4 macOS unit gap is unchanged.
11. **Review set — decided: SCR, CR, DAR, STR, SEC; no CMP.** No report shell or
    user-facing report feature.
12. **The realpath helper — corrected after the Linux gate.** Node's JS
    `realpathSync` collapses `..` lexically on POSIX; `existingRealPath`
    therefore uses `realpathSync.native`. This is a one-call deviation from the
    byte-identical list, proved by the failing Linux gate and the WSL probe;
    `isContained`, `pathKey`, `foldCase` and `realPathOf` remain byte-identical.
    User confirmation is requested at handover.
13. **The missing-segment walk — corrected after the CR/STR/SEC review.** The
    first-prefix walk left a link after a missing segment unresolved, and the
    raw spelled/lexical stats skipped the rename target when a missing segment
    sat before or after a link. POSIX now walks each existing component in
    order; `outputOverwritesInput` stats the lazy rename target (canonical
    parent + kept leaf) when the spelled stat fails. Windows pre-normalises `..`
    with `path.resolve` before the component walk because its `..` order is
    lexical before a reparse point. B1/B2/B3 CLI rows pin these; the frozen
    table diff stays four cells plus the out-link row. User confirmation is
    requested at handover.
14. **The compat bundle stop — B-088.** The precise rename-target stat first
    pushed the compat bundle to +2.35 %, over the 2 % stop. The gate now
    computes the target from the exported `canonicalPath` (no extra exported
    helper) and the whole-path `direct` fast path was removed, so compat is
    +1.754 % and `cli.js` +0.094 %. Trade-off: an existing path resolves per
    component in the planner; the table and the B1/B2/B3/full rows stay green.
    User confirmation is requested at handover.

## Residuals

- **Drive-relative Windows spellings.** `C:foo` is resolved by `path.resolve` on
  Windows against the per-drive cwd, which is the OS answer. No dedicated
  fixture exists; trigger: a per-drive cwd test host or a drive-relative output
  requirement. Record the untested branch in B-089's note.
- **`writeAtomic` temporary directory.** `path.dirname(output)` is lexical and
  `path.join` normalizes the temp beside the link (for example
  `<root>/.report.tmp`), while the rename target resolves through the link (for
  example `<root>/real/report.html`). A cross-device target fails `EXDEV`,
  removes the temp and writes nothing. Pre-existing, writer unchanged.
- **Windows UNC local-admin share.** A `\\localhost\C$\...` spelling and the
  `C:\...` spelling can name the same file, but `realpath` keeps the UNC prefix,
  so `samePath` does not unify them. Pre-existing, explicit self-spelling, not a
  new boundary; trigger: a UNC alias fixture or a mixed-spelling requirement.
  Record in B-089's note.
- **Shim second-run output.** The compat shim still does not opt into
  `isWrittenOutput`; a shim output with a supported extension still fails on the
  second run (the B-065 residual). The identity collision is corrected; the
  prefix policy is not.
- **Outputs not named by the current run.** A `--json`-only run after a report
  run still scans the report (the B-065 residual). This change does not widen the
  exclusion set.

## Stop conditions

- An ordinary-spelling answer, message, exit code, count or output byte changes
  → stop.
- The first run of a genuinely new target or a two-run ordinary spelling differs
  in bytes → stop.
- The table needs a change outside the four cases and one new out-link row →
  stop and re-open the design. The missing-segment B1/B2 rows are CLI-only and
  do not move the table.
- `isContained`, `realPathOf`, `pathKey`, `foldCase`, the structural pin, `src/input/playwright.ts`, `src/attachment.ts`,
  `src/input/load.ts`, `src/input/files.ts`, `src/cli/args.ts`, `src/index.ts`
  or any writer/render file appears in the diff → stop. `existingRealPath` may
  change only its `realpathSync.native` call. `canonicalPath` may walk
  components and pre-normalise `..` on Windows;
  `outputOverwritesInput` may stat the lexical path as a fallback.
  `src/output.ts` is in scope for the stat/compare arguments only; its writer
  and operator order stay.
- A real input at an ordinary output path is accepted, or a previous output at
  the alias/`..` spelling is rejected → stop.
- The executor keeper drops a real input → stop.
- The attachment roots, caps, `lstat` refusal, `isContained` or the skip-reason
  order move at all → stop.
- A new CLI option, default, environment variable, dependency, package export,
  message or exit code appears → stop.
- The package `exports` map or `dist/index.d.ts` changes → stop.
- A bundle delta outside the ±500 B diagnostic trigger → diagnose and record;
  above 2 % → stop (B-088/PCA).
