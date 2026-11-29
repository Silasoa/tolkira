# Design — path identity

## Context

Current shape (2026-11-29, HEAD `d893356`, clean tree). Four implementations,
four algorithms, one shared question:

| # | Site | Lines | Algorithm | I/O | Case | Missing target |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `src/output.ts` `foldCase`, `existingRealPath`, `canonicalPath`, `samePath` | 35-73 | `path.resolve` → nearest existing ancestor through `realpathSync` → join the missing tail → fold | sync `realpathSync` per ancestor | folds on `win32` and `darwin` | accepted; the tail is kept |
| 2 | `src/cli/paths.ts` `isInside` | 5-14 | walk `path.dirname` from `path.resolve(file)`; compare each step with `samePath` | sync, via 1 | folds via 1 | accepted |
| 3 | `src/input/load.ts` `canonicalPath` | 46-52 | `await realpath(file)`, catch → `path.resolve(file)` | async `realpath`, one call | never folds | only existing files; a race falls back to the literal path |
| 4 | `src/input/playwright.ts` `isInside` | 614-622 | `path.relative(root, target)`, then `relative === ''` or not `..`/absolute | none | whatever `path.relative` does (case-insensitive on `win32`, sensitive on `darwin`/`linux`) | only existing, already-realpath'ed files |

Callers and importers today:

- `samePath` (1) is used inside `outputOverwritesInput` (`src/output.ts:19,25,28`),
  by `src/cli/plan.ts:2,291-292` (`same` for `--manifest` vs `--baseline`), by
  `src/cli/paths.ts:3,9,22-24,39-45` (`isInside`, `conflictsWithInputs`,
  `pathConflicts`) and by `src/compat/cucumber-html-reporter.ts:4,96,135`
  (sidecar collision checks). Four modules import it from `output.js`.
- `isInside` (2) has exactly one caller: `conflictsWithInputs`
  (`src/cli/paths.ts:24`), after `stat(input)` proved a directory.
- `canonicalPath` (3) has two call sites inside `resolveInputFiles`
  (`src/input/load.ts:66` for every file, `:78` for a scanned directory). Its
  return value **is** the stored input path: map key, dedupe key, explicit
  flag aggregation, sort key via `compareText`, and the `file` handed to the
  loader, the manifest and the summary.
- `isInside` (4) has two call sites, both after `await realpath(candidate)`:
  `readAttachment` (`src/input/playwright.ts:928`) and `resolveAttachmentPath`
  (`:1008`). `context.roots` is built at `:1655-1662` from
  `[inputDir, process.cwd()]`, each `realpath`-or-`resolve`d.

No identity implementation is pinned directly today; each is only observable
through its caller. The suites that pin the answers:

| Suite | Pins |
| --- | --- |
| `test/cli-plan-paths.test.ts` | identity, containment, case, `..`, symlink and junction for the CLI (`103-208`, `210-326`, `327-765`, `946-973`) |
| `test/playwright.test.ts` | attachment roots: cwd, outside, missing, directory, symlink, non-local, skip reasons (`800-1215`) |
| `test/input-resolve-scan.test.ts` | dedupe incl. a symlinked directory (`88-121`); resolution happens once (`234-248`) |
| `test/compat*.test.ts`, `test/cli-*.test.ts`, `test/cli-equivalence.test.ts` | sidecar collisions, CLI messages, exit codes and bytes |
| `test/attachment*.test.ts`, `test/render-attachments.test.ts` | attachment bodies, caps and rendering |

Review target: `docs/BACKLOG.md` B-057; `docs/research/architecture-2026-11.md`
§3.10; `docs/research/repo-layout-audit-2026-11.md` §3.1, §3.3, plan row b4.

## Target shape

### `src/path-identity.ts` (new, internal, ~100 lines)

Home: the `src/` root, as a shared leaf beside `text.ts`, `output.ts`,
`attachment.ts`, `sidecar.ts`, `display-path.ts` and `validation.ts` (the
audit's module-map row for `src/`). Three alternatives rejected:

- **not `src/output.ts`**: that module owns atomic **writes** and the
  `outputOverwritesInput` policy. Keeping identity there forces the input
  layer and the Playwright adapter to import the writer to ask a read-only
  question, and keeps the four-way confusion alive.
- **not `src/cli/paths.ts`**: `src/input/**` importing from `cli/` is a layer
  inversion; `output.ts` would import `cli/` too. That file keeps the CLI
  **policy** (collision ordering, messages, expressibility).
- **not the name `src/paths.ts`**: the earlier §3.10 candidate proposed it, but
  the repository now has `src/cli/paths.ts` and the audit's own §2.1 records
  the two-`PRODUCT.md` trap as the canonical example of a same-name file pair
  that misleads agents. `src/path-identity.ts` names the concept, not the noun.

The module imports only `node:fs` and `node:path`, so every consumer sits
above it and no cycle is possible.

```ts
/**
 * True when both paths name the same file. Resolves symlinks and junctions
 * through the nearest existing ancestor, keeps a missing tail as spelled and
 * folds case on Windows and macOS.
 */
export function samePath(a: string, b: string): boolean;

/**
 * True when `file` names `parent` or sits inside it, even when `file` does not
 * exist yet. Canonicalizes each ancestor with `samePath`, so a symlinked or
 * junctioned parent resolves before the comparison.
 */
export function isInside(parent: string, file: string): boolean;

/**
 * True when absolute, already-resolved `target` names `root` or sits inside
 * it. Lexical only: no I/O, no symlink resolution, no case fold beyond the
 * platform's own `path.relative` rule. Callers pass realpath'ed strings.
 */
export function isContained(root: string, target: string): boolean;

/**
 * The OS real path of `file`, or the resolved path when the OS cannot resolve
 * it (missing file, unreadable ancestor). No case fold.
 */
export function realPathOf(file: string): Promise<string>;
```

The private helpers `foldCase`, `existingRealPath` and `canonicalPath` move
with `samePath` and stay module-private (the `2026-11-28-sidecar-reader` knip
precedent: an exported helper with no second consumer fails `lint:dead`).
Bodies are moved, not rewritten; the only edits allowed at move time are
imports and the caller-side identifier (`canonicalPath` → `realPathOf`,
playwright's `isInside` → `isContained`).

### Why the two containment predicates stay two functions

The module is one home and one vocabulary; it does not pretend the two
containment questions are one question. They differ in evidence and cost:

- `isInside` answers for a **target that may not exist yet** and compares
  **spellings**: the `--out` path may be relative, may sit under a symlinked
  input directory, may be written as `nested/../x`. It therefore needs the
  canonical key per ancestor and pays a `realpathSync` chain (bounded by the
  path depth, once per output flag).
- `isContained` answers for an **existing file whose real path is already
  known** (`readAttachment` calls `realpath` first, and `context.roots` are
  real paths). Adding the canonical walk there would add one syscall chain per
  attachment on the hot path, and would fold case on macOS where the
  attachment boundary is case-sensitive today. Both are behaviour or
  performance changes; AC4/AC5 forbid them.

Routing `isInside` through one lexical test would drop the missing-target and
symlinked-parent resolution the CLI relies on. Routing `isContained` through
`isInside` would change macOS attachment behaviour and add I/O. The truthful
merge is: one module, four documented answers, no fifth copy.

### What disappears — duplication ledger

| # | Implementation | Removed from | Lands in |
| --- | --- | --- | --- |
| 1 | `foldCase` + `existingRealPath` + `canonicalPath` + `samePath` | `src/output.ts:35-73` | `src/path-identity.ts` (private helpers + `samePath`) |
| 2 | `isInside` containment walk | `src/cli/paths.ts:5-14` | `src/path-identity.ts` (`isInside`) |
| 3 | `canonicalPath` async real-path resolver | `src/input/load.ts:46-52` | `src/path-identity.ts` (`realPathOf`) |
| 4 | `isInside` lexical root predicate | `src/input/playwright.ts:614-622` | `src/path-identity.ts` (`isContained`) |

Deliberately **not** folded, with reasons:

| Stay | Why |
| --- | --- |
| `src/cli.ts:78-86` `isMainModule` | entry-point identity for this process (both sides already real), not file-target identity. Folding it would inherit the macOS/Windows case fold and widen when the CLI self-executes — a behaviour change. |
| `src/input/playwright.ts:624-642` `relativeFile` | decides a **display** path, and its `relative` non-empty guard is part of that contract (a file equal to the root falls back to `basename`). Not an identity question. |
| `src/display-path.ts` | URI privacy/display analysis (B-067), no filesystem identity. |
| `src/cli/paths.ts:49-60` `cannotExpressRelative` | path **expressibility** for `--manifest`, not identity. |
| `src/input/files.ts` symlink refusal | input **scan** policy (loops, escape); it runs before identity and is not an equality test. |
| `src/output.ts:8-33` `outputOverwritesInput` | output **policy**: only rejects when the output exists as a file, only compares a logo that is a file, only compares existing inputs, scans directories. It is a consumer of `samePath`, not an identity implementation. |

### Call-site changes

| File | Change | Lines |
| --- | --- | --- |
| `src/path-identity.ts` | new module | — |
| `src/output.ts` | drop `foldCase`/`existingRealPath`/`canonicalPath`/`samePath`; import `samePath`; drop the `realpathSync` import | 35-73 |
| `src/cli/paths.ts` | drop local `isInside`; import `samePath` and `isInside` from the leaf instead of `samePath` from `output.js` | 3, 5-14 |
| `src/cli/plan.ts` | import `samePath` from the leaf; `outputOverwritesInput` stays from `output.js` | 2 |
| `src/compat/cucumber-html-reporter.ts` | import `samePath` from the leaf; `outputOverwritesInput`/`writeAtomic` stay from `output.js` | 4 |
| `src/input/load.ts` | drop local `canonicalPath`; import `realPathOf`; drop `realpath` from the `node:fs/promises` import | 2, 46-52, 66, 78 |
| `src/input/playwright.ts` | drop local `isInside`; import `isContained`; rename the two call sites | 614-622, 928, 1008 |

No re-export of `samePath` from `output.ts`: it would keep a second import path
alive for the same symbol and fail knip's unused-export rules once nobody uses
it. `samePath` was never exported from `src/index.ts`, and the package
`exports` map blocks deep imports, so no consumer can name it.

## Why every current caller is equivalent

The proof is per observable channel, not per file.

### 1. `samePath` — `outputOverwritesInput`, `planCli`, `pathConflicts`, compat

- **Body equality.** The move is verbatim: same `path.resolve`, same
  nearest-existing-ancestor walk, same `path.join(real, ...tail)`, same
  `process.platform` read at call time, same root fallback. `samePath(a,b)` is
  still exactly `canonicalPath(a) === canonicalPath(b)`.
- **Answer equality.** For every pair the four importers pass today, the
  boolean is identical by construction. That covers: two spellings of a missing
  output (`nested/../x`), an output under a symlinked/junctioned input
  directory, a case variant on `win32`/`darwin`, UNC spellings on `win32`, a
  symlinked file, and a path on another drive.
- **Consumer equality.** `outputOverwritesInput` keeps its own guards and its
  call order (`src/output.ts:13-31`); `planCli` keeps `same(manifest,
  baseline)` at `src/cli/plan.ts:295`; `pathConflicts` keeps its short-circuit
  order `--out → --pdf → --ci-out → --email → peer → logo → inputs`
  (`src/cli/paths.ts:39-45`); compat keeps its two collision checks
  (`src/compat/cucumber-html-reporter.ts:96,135`).
- **Mock surface.** `test/cli-execute.test.ts:56` mocks `../src/output.js` with
  `writeAtomic` only, and `src/cli/execute.ts` imports only `writeAtomic` from
  it; moving `samePath` cannot make that mock partial. No test mocks
  `src/cli/paths.ts` or `src/path-identity.ts`.

### 2. `isInside` — `conflictsWithInputs` only

- Body verbatim; the only caller still calls it after the same
  `stat(input).isDirectory()` guard (`src/cli/paths.ts:23-25`).
- For a file, `conflictsWithInputs` returns `samePath(file, input)` first, so
  the containment walk only runs for directories, as today.
- `pathConflicts` still returns `Promise.resolve(true)` for the six peer flags
  and falls through to `conflictsWithInputs`; the async shape is unchanged.
- Messages, order and exit 2 are produced by `planCli`, untouched.

### 3. `realPathOf` — `resolveInputFiles`

- Body verbatim: `await realpath(file)` in a `try`, `path.resolve(file)` in the
  `catch`. No fold is added (adding one would lowercase input names on Windows
  and change sort order and manifest paths).
- The stored value therefore stays byte-identical: the map key, the `file`
  field, the explicit-flag merge and the `compareText` sort all see the same
  strings.
- The "resolve once" contract stays: `loadResolvedInputs` does not call
  `realpath` again (`test/input-resolve-scan.test.ts:234-248` mocks
  `node:fs/promises.realpath`; the new module imports the same specifier, so
  the mock still observes the call).
- I/O order is unchanged: `stat` still runs before `realPathOf` for a requested
  input, and `realPathOf(directory)` still runs before `collectReportFiles`.

### 4. `isContained` — the two Playwright attachment call sites

- Body verbatim (rename only): `relative === ''` or a non-absolute relative
  that is not `..` and does not start with `..${path.sep}`.
- Both call sites still run after `await realpath(candidate)`; `context.roots`
  construction is untouched (`src/input/playwright.ts:1655-1662`).
- No I/O, no fold and no resolution is added, so the number and order of
  filesystem calls on the attachment path is unchanged. Skip reasons
  (`unreadable` → `outside` → `not-regular` → `missing`), counts, cap errors
  and the `lstat`/`open`/handle-`stat` sequence are untouched.
- The trust model is byte-for-byte the same check on the same inputs: see
  "B-058 and the trust model" below.

## Edge-case answers (today = after)

Probed on Windows 11, Node 26.13.1 on 2026-11-29; Linux answers follow from
`path.posix` and the bodies. `T` = true, `F` = false. "resolved" means
`path.resolve`.

| Case | `samePath` | `isInside` | `isContained` | `realPathOf` |
| --- | --- | --- | --- | --- |
| identical spelling | T | T | T | the real path |
| `nested/../x` vs `x` (no link) | T | T | T | real path of `x` |
| trailing separator | T | T | T | real path |
| relative spelling vs absolute | T (both resolved against cwd) | T | precondition excludes | absolute real path |
| sibling prefix (`a/b` vs `a/bc`) | F | F | F | n/a |
| outside the root | F | F | F | n/a |
| `file` equals `parent` | T | T | T | the real path |
| file symlink → file | T | T (link is inside the target's dir) | never called (leaf `lstat` refuses) | the target |
| directory symlink / junction, existing | T | T | T (caller passed real paths) | the target |
| missing tail under a directory alias | T | T | n/a (callers pass existing files) | `resolved` alias path (realpath fails) |
| case variant, `win32` | T (fold) | T (fold) | T (`path.relative` is case-insensitive) | OS string; Windows keeps the **given** case, so compare with `samePath`, not `===` |
| case variant, `darwin` | T (fold) | T (fold) | F (`path.relative` is case-sensitive) | OS string |
| case variant, `linux` | F | F | F | OS string |
| UNC `\\server\share\H` vs `//server/share/h`, `win32` | T | T | T | n/a |
| different drive, `win32` | F | F | F | n/a |
| `alias/../x` where `alias` → `dir/sub` | lexical: equal to `dir/x`, not `dir/sub/../x` | same lexical walk | lexical (if given those strings) | **platform split**: POSIX resolves to `dir/…/x` per component; Windows normalises `..` lexically first (probed) |

Rows that are pinned by an existing suite today: dot-dot without a link
(`test/cli-plan-paths.test.ts:104`), symlinked/junctioned parents
(`:132`, `:947`), case on `win32`/`darwin` (`:159`), UNC and trailing
separator on `win32` (`:176`), symlinked input directory dedupe
(`test/input-resolve-scan.test.ts:100`), attachment outside/missing/directory/
symlink (`test/playwright.test.ts:821,857,942,1191`).

### What changes for the edge cases

**No answer changes.** What changes is their status: the answers move from
implicit and caller-scattered to explicit, documented and pinned in one table.
The only newly documented difference is the last row — the POSIX
`..`-after-symlink split — which exists today in all four implementations and
is **not** fixed here:

- `samePath`/`isInside` resolve a spelling lexically (`path.resolve`) before
  canonicalizing, so `alias/../x` is compared as `dir/x`;
- `realPathOf` asks the OS, and POSIX resolves `..` **after** the symlink, so
  the same spelling names the alias target's parent;
- on Windows the OS normalises `..` lexically too, so the split is
  POSIX-only (probed: `realpath` of the alias+`..` spelling returns ENOENT
  for the lexical location, matching `path.resolve`).

The consequence is narrow and pre-existing: a CLI output spelled with a
symlinked component followed by `..` can be checked against one location and
written to another on POSIX. Changing it would change `samePath` for every
caller — a CLI behaviour change, explicitly out of scope and forbidden by the
audit's row ("never inside a behaviour change"). It is recorded as a candidate
backlog row (B-089, next free ID) with the trigger "the next change that
touches the CLI output-path policy or the attachment-root policy (B-058)".

## B-058 and the trust model

Nothing in the attachment boundary moves:

- `context.roots` is still `[inputDir, process.cwd()]`, each
  `realpath`-or-`resolve`d (`src/input/playwright.ts:1655-1662`);
- the leaf is still `lstat`-checked and a symlink is still refused before
  containment (`:924-925`, `:994-1002`);
- the target is still `realpath`ed and checked against every root (`:927-930`,
  `:1003-1011`);
- the file is still opened and sized/read through the descriptor, with the
  50 MB per-attachment and 100 MB total caps (`:934-964`);
- `isNonLocalPath` and the skip-reason precedence are untouched.

The predicate is the same body over the same strings, so this change neither
widens nor narrows what an attachment can read. B-058 (an explicit root or
allowlist) stays open as it is; the audit's trigger ("when report input can
come from an untrusted source") is unchanged and this change does not start
that work. `docs/PLAYWRIGHT-JSON.md` "Parent symlinks are followed by
`realpath`, and the resolved target must still be a regular file inside the
roots" remains literally true. `docs/BACKLOG.md` "Attachment containment"
("`realpath` blocks symlink and UNC escapes") remains true.

## CLI defaults and input pipeline

- No `src/cli/{plan,args,execute,logo}.ts` or `src/cli.ts` edit. The only CLI
  file touched is `src/cli/paths.ts`, and only to drop its local predicate.
  Flag parsing, defaults, validation order, messages, exit codes, write order
  and stdout bytes are untouched; the CLI suites below are the proof.
- No `src/input/{detect,legacy,messages,junit,files}.ts` edit. In
  `src/input/load.ts` only the resolver body and its name move; the input
  pipeline (detect → parse → validate → normalise → dedupe) is untouched.
- No new option, flag, root, allowlist, cap, message, skip reason or default
  anywhere. `outputOverwritesInput`, `pathConflicts` and the Playwright root
  construction keep their signatures and order.

## Acceptance criteria

- **AC1 — Four implementations collapse into one module; no fifth
  file-target copy appears.** `src/path-identity.ts` exists and is the only
  definition of `samePath`, the ancestor-walk `isInside`, `realPathOf` and the
  lexical `isContained`; `src/output.ts` declares no `foldCase`,
  `existingRealPath`, `canonicalPath` or `samePath`; `src/cli/paths.ts`
  declares no `isInside`; `src/input/load.ts` declares no `canonicalPath`;
  `src/input/playwright.ts` declares no `isInside`. `git diff -M` shows the
  moved bodies unedited beyond import lines and the two caller-side renames.
  Proof: the structural pin in `test/path-identity.test.ts` plus the diff
  review.
- **AC2 — The existing path and attachment suites stay byte-identical.**
  `test/cli-plan-paths.test.ts`, `test/playwright.test.ts`,
  `test/input-resolve-scan.test.ts`, `test/compat.test.ts`,
  `test/compat-sidecar.test.ts`, `test/compat-attachments.test.ts`,
  `test/attachment.test.ts`, `test/attachment-diagnostics.test.ts`,
  `test/render-attachments.test.ts`, every `test/cli-*.test.ts` and
  `test/cli-equivalence.test.ts` pass unmodified: no edit, no skip, no
  snapshot or golden regenerated, no fixture changed. Proof: those suites run
  green and `git status` shows only the new test file, the six source files,
  the docs edits and this change directory.
- **AC3 — A table test covers symlink, junction, case and dot-dot on Windows
  and Linux.** `test/path-identity.test.ts` runs the table above against the
  four exports with platform-conditional expectations:
  - directory alias: a **junction** on `win32` (probed unprivileged on this
    host), a directory **symlink** on `posix`; both must make `samePath`,
    `isInside` and (for the resolved string) `isContained` true, including a
    missing tail under the alias;
  - file symlink: `posix` row; on `win32` the row uses the existing
    probe-and-skip pattern when `symlink(..., 'file')` raises `EPERM`
    (probed on this host), and the skip never covers the junction row;
  - case: folded on `win32` (and `darwin` by the same predicate), not folded on
    `linux`, for `samePath`/`isInside`; `isContained` follows
    `path.relative` (case-insensitive only on `win32`);
  - dot-dot: a plain `nested/../x` equals `x` on both platforms; the
    alias+`..` row pins the lexical answer for `samePath`/`isInside` and the
    platform split for `realPathOf`;
  - plus identical, sibling-prefix, outside, equal and missing-tail rows.
  The test also carries the structural pin. It is red on the unmodified tree
  exactly at the structural pin (the module does not exist); every behavioural
  row passes against today's code, so the net is proven green before any
  production code moves.
- **AC4 — No caller changes semantics.** The per-caller proof above holds:
  same booleans, same resolved strings, same order, same messages, same exit
  codes, same skip reasons and counts. Proof: the AC2 suites unmodified, plus
  `test/input-resolve-scan.test.ts:234-248` (resolution happens once) and the
  new table's `realPathOf` row (the resolved string, not just equality).
- **AC5 — No bundling with a CLI or input-pipeline change.** The diff's source
  surface is exactly `src/path-identity.ts` (new), `src/output.ts`,
  `src/cli/paths.ts`, `src/cli/plan.ts`,
  `src/compat/cucumber-html-reporter.ts`, `src/input/load.ts`,
  `src/input/playwright.ts`. No other `src/` file changes. No new option,
  flag, root, allowlist, cap, message or default; B-058's trust model is
  unchanged as argued above; the input pipeline is untouched. Nothing from
  B-065, B-078, B-079 or the deferred B-057 set rides along.
- **AC6 — Public surface unchanged.** `src/index.ts` untouched; no new public
  export; `dist/index.d.ts` byte-identical (hash recorded in `gate.md`); the
  `exports` map and `package.json` untouched.
- **AC7 — Package and bundle as required.** `npm run package:check` green; the
  tarball goes 98 → 99 entries, gaining exactly `dist/path-identity.d.ts`;
  `dist/output.d.ts` loses exactly the `samePath` declaration; `dist/index.js`
  |Δ| ≤ 300 B, `dist/cli.js` |Δ| ≤ 500 B (precedents: −579 B status
  vocabulary, +79 B report view split, −874 B sidecar on `cli.js`); a delta
  outside the range is diagnosed before continuing, above 2 % stops (PCA).
- **AC8 — Gate green, no weakened tests.** `npm run hygiene` and
  `npm run check` green (typecheck both projects, oxlint, knip, oxfmt, build,
  coverage at the existing thresholds); knip reports no unused export (each of
  the four exports has at least one production consumer); the only test-file
  change in the whole diff is the new `test/path-identity.test.ts`.
- **AC9 — Docs current.** `docs/ARCHITECTURE.md` gains one short
  `src/path-identity` section, one sentence in `src/input/load` (the resolver
  lives in the leaf) and a corrected CLI tree line for `src/cli/paths.ts`
  (collision/expressibility, not identity). `GLOSSARY.md`, `DESIGN.md`,
  `docs/PDF.md` and `docs/PLAYWRIGHT-JSON.md` stay unchanged because their
  claims remain true.

## Test plan

One new file, no edits elsewhere. `test/path-identity.test.ts`:

- **Structural pin** (the same source-scan mechanism as
  `test/render-modules.test.ts`, root-relative reads as in
  `test/tooling-config.test.ts`): `src/path-identity.ts` exists; each of the
  four former sites imports the leaf and declares none of the four bodies.
  This is the only assertion that is red on the unmodified tree.
- **The table** above, direct calls against the four exports, with a
  `tempDir()` helper and the existing symlink/junction probe pattern
  (`test/input-resolve-scan.test.ts:100-121`,
  `test/cli-plan-paths.test.ts:132-157`). Platform-conditional expectations
  are computed from `process.platform`, so the same file runs on Linux and
  Windows CI without per-platform files.
- **`realPathOf` rows** assert the exact returned string where the OS is
  deterministic (`realpathSync` of a real file, `path.resolve` of a missing
  file) and assert `samePath(await realPathOf(spelled), expected)` where
  Windows keeps the given case (probed).
- **`isContained` rows** pass absolute strings only, as the production callers
  do; the sibling-prefix and equal rows are the boundary cases.

Why no per-caller duplication in the new file: the callers already have byte
suites (AC2), and the b2/sidecar precedent is not to duplicate caller-level
coverage at module level. The one exception is the structural pin, because the
target shape is the deliverable.

Red state on the unmodified tree: exactly the structural pin fails (module and
imports absent); every table row passes against today's helpers, which are
reachable through their importers. The Red worker records the run in
`gate.md` before any production code moves.

## Data flow

Unchanged end to end:

- **Input**: `generateReport`/`renderReport`/CLI → `resolveInputFiles` →
  `realPathOf` per requested file and per scanned directory → `collectReportFiles`
  → dedupe/sort → `loadResolvedInputs` → adapters → Messages → model.
- **CLI planning**: argv → `planCli` → `pathConflicts`/`outputOverwritesInput`
  → `samePath`/`isInside` → messages/exit 2 → `executePlan` writes.
- **Playwright attachments**: report JSON → `realpath(source)` → roots →
  `lstat` → `realpath(candidate)` → `isContained` → `open` → handle `stat` →
  caps → base64 envelope.
- **Output**: `writeAtomic` unchanged; `outputOverwritesInput` still guards
  it in the planner.

Only string answers cross the new boundary; no render code is reachable from
this change.

## Hard parts and risks

- **Case folding is load-bearing, not decorative.** Probed on Windows 11:
  `realpathSync` of an upper-cased spelling returns the **upper-cased** string,
  not the on-disk case, so removing `foldCase` "because realpath canonicalizes"
  would break `Report.html` vs `report.html` and the two pinned CLI cases.
  `samePath` keeps the fold exactly; `realPathOf` keeps its absence exactly.
- **The POSIX `..`-after-symlink split.** Documented above, pinned in the table
  and recorded as a backlog candidate. Do not "fix" it in this change: it
  changes `samePath` for every caller and would make AC4 unprovable.
- **Attachment hot path.** `isContained` must not gain I/O or a fold; the
  adapter can see many attachments per run. The per-attachment syscall profile
  is part of the equivalence argument, not an optimisation opportunity.
- **Missing-target semantics.** `samePath`/`isInside` must keep accepting a
  file that does not exist yet; tightening them to existing paths would break
  `--out`/`--pdf`/`--email` validation and the `nested/../x` case.
- **Two containment functions are intentional.** A later "simplification" to
  one body either adds `realpathSync` per attachment or drops missing-target
  resolution. The design comment in the module must say which question each
  answers, or the next agent will merge them.
- **Windows symlink rights.** `EPERM` on `symlink(..., 'file')` is real on this
  host (probed). The row must skip, not fail, and the junction row must not be
  gated behind the symlink probe — junction creation is unprivileged and is
  the Windows coverage the audit asks for.
- **esbuild declaration order.** Collapsing four copies into one module
  reorders declarations in `dist/cli.js` (the sidecar precedent: −874 B, a
  rename cascade). The |Δ| bounds in AC7 are the guard; a delta outside them
  means something else moved. `dist/index.js` carries the input resolver but
  not `output.ts`/`samePath`, so it is expected near-flat.
- **`test/cli-execute.test.ts` mocks `../src/output.js` with `writeAtomic`
  only.** If a future change routes `execute` through a new `output.js` export,
  that mock breaks; this change does not, and `samePath` leaving `output.ts`
  must not be "fixed" by re-exporting it there.
- **knip.** All four exports have production consumers on day one
  (`output.ts`, `cli/plan.ts`, `cli/paths.ts`, `compat`; `cli/paths.ts`;
  `input/load.ts`; `input/playwright.ts`); the private helpers stay private.

## Estimate

TDD-Red ≈ 2 h (new table file with platform rows and the structural pin),
implementer ≈ 2 h (move ~50 lines, seven import/call-site edits, no body
edits), proofs and docs ≈ 2-3 h (AC2/AC4 suites, AC6 hash, AC7 bundle/package,
AC9 docs), review-fixer ≈ 1-2 h. One implementer day in total (6-8 h), two
workers, no new dependency. Diff direction: source ≈ +100/−86 (new leaf minus
four copies), one new test file ≈ 250 lines, three doc lines.

## ADRs

No new ADR. The change follows the recorded B-057 decision (2026-11-26), the
audit's §3.10 candidate and plan row b4, ADR 0002 (single package, ESM) and
ADR 0006 (inline attachments, which owns the attachment trust model) — it does
not alter either. It follows the `2026-11-26-report-pipeline-seam`,
`2026-11-28-status-vocabulary`, `2026-11-28-report-view-split` and
`2026-11-28-sidecar-reader` internal-seam precedents: behaviour-identical
refactor, `skip_specs`, acceptance criteria in this file, verdicts in
`gate.md`.

## Open questions for the coordinator

1. **Module name.** `src/path-identity.ts` (recommended; avoids a second
   `paths.ts`) vs the earlier candidate's `src/paths.ts`. Small, reversible;
   the interface is unaffected.
2. **`src/cli.ts` `isMainModule`.** Left unfolded on purpose. Folding it would
   inherit the case fold and change when the CLI self-executes on
   Windows/macOS. Confirm "leave it".
3. **POSIX dot-dot divergence.** Record as a new backlog row B-089 now, or
   only in `gate.md` until the next path-policy change? Recommendation: file
   the row at implementation time; b4 must not fix it.
4. **macOS unit coverage.** CI runs `npm run check` (unit tests) on Linux and
   Windows only; the `darwin` fold branch is shared with the current code and
   unchanged, so the table's `darwin` expectation is asserted by the same
   platform predicate but not executed in CI. Accept, or add a macOS unit job
   in a separate change? Recommendation: accept.
5. **Changelog.** `dist/output.d.ts` loses an internal declaration and the
   tarball gains one file; no public surface changes. Recommendation: no
   changelog entry for this change (precedent: the four internal seams).

## Stop conditions

- Any caller answer, message, exit code, skip reason, count or output byte
  differs → stop, diagnose, never adjust a test to match new output.
- Any of the four bodies needs an edit beyond imports or the caller-side
  rename → the seam is wrong; re-open this design.
- A fifth file-target identity copy is introduced (including a re-export of
  `samePath` from `output.ts`) → stop.
- `dist/index.d.ts` differs, a public export changes, or the `exports` map
  changes.
- The attachment roots, `lstat` refusal, cap values or skip-reason precedence
  move at all.
- Any `src/cli/{plan,args,execute,logo}.ts`, `src/cli.ts`,
  `src/input/{detect,legacy,messages,junit,files}.ts` or render file appears in
  the diff.
- The table test can only pass by loosening, skipping or deleting an existing
  assertion.
- A bundle delta outside the AC7 range → diagnose before continuing; above
  2 % → stop.
