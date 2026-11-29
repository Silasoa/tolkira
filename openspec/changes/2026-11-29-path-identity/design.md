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
  by `src/cli/plan.ts:2,291-292` (the `same` helper; its call is at `:295`), by
  `src/cli/paths.ts:3,9,22-24,39-45` (`isInside`, `conflictsWithInputs`,
  `pathConflicts`) and by `src/compat/cucumber-html-reporter.ts:4,96,135`
  (sidecar collision checks). Three modules import it from `output.js` besides
  `output.ts` itself, which is the fourth user.
- `isInside` (2) has exactly one caller: `conflictsWithInputs`
  (`src/cli/paths.ts:24`), after `stat(input)` proved a directory.
- `canonicalPath` (3) has two call sites inside `resolveInputFiles`
  (`src/input/load.ts:66` for every file, `:78` for a scanned directory). Its
  return value **is** the stored input path: map key, dedupe key, explicit
  flag aggregation, sort key via `compareText`, the `file` handed to the
  loader, and the per-input provenance and messages built from it (the
  summary records a count, not the names; the manifest deliberately records no
  inputs).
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

The module imports only `node:fs` (`realpathSync`), `node:fs/promises`
(`realpath`) and `node:path`, so every consumer sits above it and no cycle is
possible.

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
| `src/input/playwright.ts` | drop local `isInside`; import `isContained`; rename its declaration and the two call sites | 614-622, 928, 1008 |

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

Every row uses an absolute fixture built from one fresh `mkdtemp` root. The
layout is part of the contract, so the Red worker cannot invent a different
one:

```text
<root>/
  alias                 -> <root>/real/sub     junction on win32, dir symlink on posix
  filelink              -> <root>/real/x.txt   file symlink (posix; win32 probe)
  dangling              -> <root>/missing.txt  file symlink to a missing target
  nested/                                      empty directory
  real/
    x.txt
    sub/
      leaf.txt
  x.txt                                        created for the alias/.. row
```

`T` = true, `F` = false. Probed on Windows 11, Node 26.13.1, 2026-11-29; POSIX
answers follow from the bodies, `path.posix` and the kernel's `..` order.
"resolved" means `path.resolve`; "realpath" means `await realpath` from
`node:fs/promises`.

| Case (exact arguments) | `samePath` | `isInside` | `isContained` | `realPathOf` |
| --- | --- | --- | --- | --- |
| `<root>/real/x.txt` vs itself | T | T for parent `<root>/real` | T | the realpath |
| `<root>/nested/../x.txt` vs `<root>/x.txt` | T | T for `<root>` | T | the realpath of `<root>/x.txt` |
| `<root>/real/x.txt/` vs `<root>/real/x.txt` | T | T | T | n/a (assert the spelling without the separator; `realpath` is `ENOTDIR` with it on POSIX) |
| `<root>/real` vs `<root>/real2` | F | F for `<root>/real2/x.txt` | F | n/a |
| `<root>/real` vs `<root>/nested/x.txt` | F | F | F | n/a |
| `file` equals `parent` (`<root>/real`) | T | T | T | the realpath |
| `samePath(<root>/filelink, <root>/real/x.txt)` | T | T for parent `<root>`; F for `<root>/real` (the walk follows the link's own spelling, not its target) | never called (leaf `lstat` refuses) | the realpath of the target |
| `samePath(<root>/alias, <root>/real/sub)` | T | T for `<root>/alias/leaf.txt` with parent `<root>/real/sub`; F with parent `<root>/real` | T for the realpath'ed leaf with root `<root>/real/sub` | `<root>/real/sub` for the alias; the realpath of `<root>/real/sub/leaf.txt` for the leaf |
| `<root>/alias/missing.txt` vs `<root>/real/sub/missing.txt` | T | T for root `<root>/real/sub` | n/a (callers pass existing files) | `resolved` alias spelling (realpath fails) |
| `samePath(<root>/dangling, <root>/missing.txt)` | F | T for `<root>` | never called | `resolved` link spelling |
| case variant, `win32`: `<root>/real/X.TXT` vs `<root>/real/x.txt` | T (fold) | T for both `<root>/real` and `<root>/REAL` | T for both (`path.relative` ignores case) | the realpath: canonical long form and on-disk case |
| case variant, `darwin` | T (fold) | T for both (fold) | T for `<root>/real`; F for `<root>/REAL` | the realpath: on-disk case |
| case variant, `linux` | F | T for `<root>/real` (lexical containment); F for `<root>/REAL` | T for `<root>/real`; F for `<root>/REAL` | `resolved` spelling (realpath fails) |
| UNC, `win32`: `\\server\share\H.json` vs `//server/share/h.json` | T (fold) | T for `\\server\share` | T | n/a |
| different drive, `win32`: `C:\a\x` vs `D:\a\x` | F | F | F | n/a |
| `<root>/alias/../x.txt` vs `<root>/x.txt` | **T** (lexical: resolved to `<root>/x.txt`) | T for `<root>`, F for `<root>/real` | T for `<root>` | **split**: `win32` → `<root>/x.txt`; posix → `<root>/real/x.txt` |
| `<root>/real/sub/../../outside` | n/a | F for `<root>/real` | F | n/a |

The `alias/../x.txt` row needs both files: create `<root>/x.txt` and
`<root>/real/x.txt`. On Windows the OS normalises `..` before touching the
junction, so `realpath` returns `<root>/x.txt` (probed). On POSIX the kernel
follows `alias` to `<root>/real/sub`, then `..` to `<root>/real`, so
`realpath` returns `<root>/real/x.txt`. Both are today's answers; the row
exists to pin the split, not to endorse it.

Rows already pinned by an existing suite: dot-dot without a link
(`test/cli-plan-paths.test.ts:104`), symlinked/junctioned parents
(`:132`, `:947`), case on `win32`/`darwin` (`:159`), UNC and trailing
separator on `win32` (`:176`), symlinked input directory dedupe
(`test/input-resolve-scan.test.ts:100`), attachment outside/missing/directory/
symlink (`test/playwright.test.ts:821,857,942,1191`).

### What changes for the edge cases

**No answer changes.** What changes is their status: the answers move from
implicit and caller-scattered to explicit, documented and pinned in one table.
The only newly documented difference is the alias+`..` row, which is **not**
fixed here. Only `realPathOf` shows the OS split today; the other three
predicates are lexical by construction:

- `samePath`/`isInside` resolve a spelling lexically (`path.resolve`) before
  canonicalizing, so `<root>/alias/../x.txt` is compared as `<root>/x.txt`;
- `realPathOf` asks the OS, and POSIX resolves `..` **after** the symlink, so
  the same spelling names `<root>/real/x.txt`;
- on Windows the OS normalises `..` lexically too, so the split is POSIX-only
  (probed: `realpath` of the alias+`..` spelling returns `<root>/x.txt`).

The consequence is narrow and pre-existing, but it is a real miss: on POSIX,
`--out <root>/alias/../run.json` where `<root>/real/run.json` is a scanned input
is checked as `<root>/run.json` (which does not exist, so
`outputOverwritesInput` allows it) and then written to `<root>/real/run.json`,
replacing the input. Changing it would change `samePath` for every caller — a
CLI behaviour change, explicitly out of scope and forbidden by the audit's row
("never inside a behaviour change"). It is recorded as backlog row B-089 with
the trigger "the next change that touches the CLI output-path policy or the
attachment-root policy (B-058), or the next edit to the `docs/CI.md`
containment wording", including this concrete example. No `docs/CI.md` edit
here: its sentence is about a missing target hidden by an alias, which is true
for every spelling without a `..`; the false case needs the alias+`..` pair and
belongs to B-089, not to a silent wording change inside a refactor.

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

- No `src/cli/{args,execute,logo}.ts` and no `src/cli.ts` edit. `src/cli/plan.ts`
  changes by one import line only (the `same` helper and every validation stay
  byte-identical); `src/cli/paths.ts` drops its local predicate and imports it.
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
  lexical `isContained`; `src/output.ts` declares no `function foldCase`,
  `function existingRealPath`, `function canonicalPath` or `function samePath`;
  `src/cli/paths.ts` declares no `function isInside`; `src/input/load.ts`
  declares no `function canonicalPath`; `src/input/playwright.ts` declares no
  `function isInside`. (The `..` guard that stays inside `relativeFile` is a
  display-path rule, not a copy; the `samePath` identifier in `output.ts` is an
  import.) `git diff -M` shows the moved function bodies unedited; the
  declaration lines themselves change because each moved function gains
  `export` and two are renamed (`canonicalPath` → `realPathOf`, Playwright's
  `isInside` → `isContained`). Proof: the structural pin in
  `test/path-identity.test.ts` plus the diff review.
- **AC2 — The existing path and attachment suites stay byte-identical.**
  `test/cli-plan-paths.test.ts`, `test/playwright.test.ts`,
  `test/playwright-retry-evidence.test.ts`,
  `test/playwright-source-line.test.ts`, `test/input-resolve-scan.test.ts`,
  `test/inputs.test.ts`, `test/compat.test.ts`, `test/compat-sidecar.test.ts`,
  `test/compat-attachments.test.ts`, `test/compat-cjs.test.ts`,
  `test/attachment.test.ts`, `test/attachment-diagnostics.test.ts`,
  `test/render-attachments.test.ts`, every `test/cli-*.test.ts` and
  `test/cli-equivalence.test.ts` pass unmodified: no edit, no skip, no
  snapshot or golden regenerated, no fixture changed. Proof: those suites run
  green and `git status` shows only the new test file, the seven source files
  (one new, six rewired), the docs edits and this change directory.
- **AC3 — A table test covers symlink, junction, case and dot-dot on Windows
  and Linux.** `test/path-identity.test.ts` runs the exact fixture and table
  above against the four exports with platform-conditional expectations:
  - directory alias: a **junction** on `win32` (probed unprivileged on this
    host), a directory **symlink** on `posix`; both must make `samePath`,
    `isInside` and (for the resolved string) `isContained` true, including a
    missing tail under the alias;
  - file symlink and dangling link: `posix` rows; on `win32` each row uses a
    visible `context.skip` when `symlink(..., 'file')` raises `EPERM` (probed
    on this host), and the skip never covers the junction row;
  - case: folded on `win32` (and `darwin` by the same predicate), not folded on
    `linux`, for `samePath`/`isInside`; `isContained` follows
    `path.relative` (case-insensitive only on `win32`); `realPathOf` asserts
    the async `realpath` string on `win32`/`darwin` and the `resolved` spelling
    on `linux`;
  - dot-dot: a plain `nested/../x` equals `x` on both platforms; the
    `alias/../x` row pins the lexical answer for `samePath` (T against
    `<root>/x.txt`, F against `<root>/real/x.txt`) and for `isInside` (T for
    `<root>`, F for `<root>/real`), plus the platform split for `realPathOf`
    (`<root>/x.txt` on `win32`, `<root>/real/x.txt` on `posix`); the
    `..`-escape row is outside both roots;
  - boundary rows: equal, sibling prefix, outside, trailing separator, UNC and
    different drive (`win32` only) and the dangling link.
  The test also carries the structural pin. Red state: on the unmodified tree
  the file cannot be collected at all because `src/path-identity.js` does not
  exist (an unresolved static import). The expectations are derived from the
  four current bodies and are validated before the move by the AC2 caller
  suites and the probe commands recorded in `gate.md`; after the module is
  created and before the six imports are rewired (a checkpoint inside task
  3.1) the table is green and only the structural pin fails. No expectation is
  edited after the move.
- **AC4 — No caller changes semantics.** The per-caller proof above holds:
  same booleans, same resolved strings, same order, same messages, same exit
  codes, same skip reasons and counts. Proof: the AC2 suites unmodified, plus
  `test/input-resolve-scan.test.ts:234-248` (resolution happens once) and the
  new table's `realPathOf` rows (the exact resolved string, not just equality).
- **AC5 — No bundling with a CLI or input-pipeline change.** The diff's source
  surface is exactly `src/path-identity.ts` (new) plus import-line rewiring in
  `src/output.ts`, `src/cli/paths.ts`, `src/cli/plan.ts`,
  `src/compat/cucumber-html-reporter.ts`, `src/input/load.ts` and
  `src/input/playwright.ts`. No other `src/` file changes. The `cli/plan.ts`
  and compat edits are import-only and part of the seam, not a bundled CLI or
  shim change: no argument, default, collision order, message, exit code, shim
  option or output byte moves. No new option, flag, root, allowlist, cap or
  default; B-058's trust model is unchanged as argued above; the input
  pipeline is untouched. Nothing from B-065, B-078, B-079 or the deferred
  B-057 set rides along.
- **AC6 — Public surface unchanged.** `src/index.ts` untouched; no new public
  export; `dist/index.d.ts` byte-identical (hash recorded in `gate.md`); the
  `exports` map and `package.json` untouched.
- **AC7 — Package and bundle as required.** `npm run package:check` green; the
  tarball goes 98 → 99 entries, gaining exactly `dist/path-identity.d.ts`;
  `dist/output.d.ts` loses exactly the `samePath` declaration. Bundle
  expectation per bundle, not one range (B-088): `dist/index.js` is near-flat
  (it carries `input/load.ts` but not `output.ts`/`samePath`); `dist/cli.js` and
  `dist/compat/cucumber-html-reporter.js` each carry the moved bodies and may
  move in either direction because esbuild renames and reorders declarations.
  ±500 B per bundle is the diagnostic trigger, not a hard range: a delta
  outside it is diagnosed line by line and recorded in `gate.md`; above 2 %
  stops and triggers PCA. Precedents: −579 B status vocabulary on
  `dist/index.js`, +79 B report view split, −874 B sidecar on `dist/cli.js`.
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
  four former sites imports the leaf and declares none of the four bodies,
  matched as declarations (`function samePath`, `function isInside`,
  `async function canonicalPath`) rather than by idiom — `relativeFile` keeps
  its `..` guard and `output.ts` keeps the `samePath` identifier as an import.
- **The table** above, direct calls against the four exports, with a
  `tempDir()` helper and the existing probe pattern
  (`test/input-resolve-scan.test.ts:100-121`,
  `test/cli-plan-paths.test.ts:132-157`), using a visible `context.skip` when
  the host refuses a file symlink. Platform-conditional expectations are
  computed from `process.platform`, so the same file runs on Linux and Windows
  CI without per-platform files.
- **`realPathOf` rows** assert `await realPathOf(spelled)` against
  `await realpath(file)` (the same API) for an existing file and
  `path.resolve(file)` for a missing one. Never `realpathSync` and never a
  `tempDir()`-built `===`: on Windows the async `realpath` returns the
  long-form canonical case while `realpathSync` keeps the given spelling and
  the 8.3 prefix (probed).
- **`isContained` rows** pass absolute strings only, as the production callers
  do; the sibling-prefix, equal and `..`-escape rows are the boundary cases.

Why no per-caller duplication in the new file: the callers already have byte
suites (AC2), and the b2/sidecar precedent is not to duplicate caller-level
coverage at module level. The one exception is the structural pin, because the
target shape is the deliverable.

Red state on the unmodified tree: the file is not collectable because
`src/path-identity.js` does not exist (an unresolved static import). That is
the Red state; there is no "table passes against today's helpers" claim because
three of the four bodies are private and the fourth is exported from
`output.ts` only. The expectations are validated before the move by the AC2
caller suites (which exercise all four answers through `planCli`,
`resolveInputFiles` and `parsePlaywright`) and by the probe commands recorded
in `gate.md`. After the module is created and before the six imports are
rewired (a checkpoint inside task 3.1) the table is green and only the
structural pin fails; after the rewiring everything is green. The Red worker
records both runs in `gate.md`.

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
  `realpathSync` of an upper-cased spelling returns the **upper-cased** string
  (and the 8.3 short prefix), not the on-disk case, so removing `foldCase`
  "because realpath canonicalizes" would break `Report.html` vs
  `report.html` and the two pinned CLI cases. `samePath` keeps the fold
  exactly; `realPathOf` keeps its absence exactly.
- **The two realpath APIs diverge on Windows.** `fs/promises.realpath` returns
  the long form and the on-disk case; `realpathSync` keeps the given spelling
  and the 8.3 prefix (both probed). The table and the tests must compare
  `realPathOf` with the async API or with `samePath`, never with
  `realpathSync` or a `tempDir()`-built `===`; otherwise the row fails on
  Windows CI for a reason that has nothing to do with identity.
- **The POSIX `..`-after-symlink split.** Documented above, pinned in the table
  and recorded as backlog row B-089. Do not "fix" it in this change: it
  changes `samePath` for every caller and would make AC4 unprovable.
- **Attachment hot path.** `isContained` must not gain I/O or a fold; the
  adapter can see many attachments per run. The per-attachment syscall profile
  is part of the equivalence argument, not an optimisation opportunity.
- **Missing-target semantics.** `samePath`/`isInside` must keep accepting a
  file that does not exist yet; tightening them to existing paths would break
  `--out`/`--pdf`/`--email` validation and the `nested/../x` case.
- **Dangling links.** A symlink to a missing target keeps its own name in the
  canonical key (the parent resolves, the link does not), so it is **not** equal
  to the missing target. The table pins that answer; do not "helpfully" resolve
  the link's target text.
- **Two containment functions are intentional.** A later "simplification" to
  one body either adds `realpathSync` per attachment or drops missing-target
  resolution. The design comment in the module must say which question each
  answers, or the next agent will merge them.
- **Windows symlink rights.** `EPERM` on `symlink(..., 'file')` is real on this
  host (probed). The row must skip visibly, not fail, and the junction row must
  not be gated behind the symlink probe — junction creation is unprivileged and
  is the Windows coverage the audit asks for. This is the third test that needs
  a symlink probe, so B-087's trigger fires; the hoist is deferred to a
  test-only hygiene pass because this contract keeps every existing test file
  byte-identical (recorded in `gate.md`).
- **esbuild declaration order.** The four moved bodies are distinct; each
  already appears once in `dist/cli.js`, so the bundle delta is a rename and
  reorder, not a removal of four copies (the sidecar precedent: −874 B, a
  rename cascade). `dist/index.js` carries the input resolver but not
  `output.ts`/`samePath`, so it is expected near-flat; the compat bundle is the
  third measured artefact. ±500 B per bundle is the diagnostic trigger (B-088),
  not a hard range.
- **`test/cli-execute.test.ts` mocks `../src/output.js` with `writeAtomic`
  only.** If a future change routes `execute` through a new `output.js` export,
  that mock breaks; this change does not, and `samePath` leaving `output.ts`
  must not be "fixed" by re-exporting it there.
- **knip.** All four exports have production consumers on day one
  (`output.ts`, `cli/plan.ts`, `cli/paths.ts`, `compat`; `cli/paths.ts`;
  `input/load.ts`; `input/playwright.ts`); the private helpers stay private.

## Estimate

TDD-Red ≈ 2 h (new table file with platform rows and the structural pin),
implementer ≈ 2 h (move ~50 lines, six rewired files, no body edits), proofs
and docs ≈ 2-3 h (AC2/AC4 suites, AC6 hash, AC7 bundle/package, AC9 docs),
review-fixer ≈ 1-2 h. One implementer day in total (6-8 h), two workers, no new
dependency. Diff direction: source ≈ +100/−86 (new leaf minus the four local
bodies), one new test file ≈ 250 lines, three doc lines.

## ADRs

No new ADR. The change follows the recorded B-057 decision (2026-11-26), the
audit's §3.10 candidate and plan row b4, ADR 0002 (single package, ESM) and
ADR 0006 (inline attachments, which owns the attachment trust model) — it does
not alter either. It follows the `2026-11-26-report-pipeline-seam`,
`2026-11-28-status-vocabulary`, `2026-11-28-report-view-split` and
`2026-11-28-sidecar-reader` internal-seam precedents: behaviour-identical
refactor, `skip_specs`, acceptance criteria in this file, verdicts in
`gate.md`.

## Decisions and confirmations

All author-side decisions are closed; two need the coordinator's explicit
acceptance because they set a gate classification.

1. **Module name — decided: `src/path-identity.ts`.** The earlier §3.10
   candidate's `src/paths.ts` would collide with `src/cli/paths.ts` in the same
   way the two `PRODUCT.md` files do (audit §2.1); the interface is unaffected.
2. **`src/cli.ts` `isMainModule` — decided: leave unfolded.** It is
   entry-point identity for this process, and folding it would inherit the case
   fold and change when the CLI self-executes on Windows/macOS.
3. **POSIX dot-dot divergence — decided: file B-089 at implementation.** It is
   a real, narrow, pre-existing overwrite-hazard class; b4 must not change
   `samePath` behaviour. The row's trigger names the next CLI output-path or
   attachment-root (B-058) change.
4. **macOS unit coverage — decided: accept the gap.** CI runs `npm run check`
   (unit tests) on Linux and Windows only. The `darwin` fold is unchanged code
   shared with today's `foldCase`; a `process.platform` stub would combine
   darwin's fold with the host's `path` flavour and pin a hybrid that no real
   host has, so no stub is used.
5. **Changelog — decided: none.** Internal seam precedent; no public surface
   change.
6. **DROP-IN classification — coordinator confirmation needed.** The change
   edits `src/input/playwright.ts` and `src/compat/cucumber-html-reporter.ts`
   by import-line rewiring only, so no host row runs now;
   `docs/DROP-IN-VALIDATION.md` permits recording the reason instead. The
   substitute suites are `playwright`, `playwright-retry-evidence`,
   `playwright-source-line`, `compat`, `compat-sidecar`, `compat-cjs` and
   `cli-plan-paths`. If the coordinator does not accept the classification,
   rows 1 (Seed-Test/compat) and 3 (Playwright) run before merge and the result
   is recorded; the next tag re-runs the full matrix regardless.

## Stop conditions

- Any caller answer, message, exit code, skip reason, count or output byte
  differs → stop, diagnose, never adjust a test to match new output.
- Any of the four bodies needs an edit beyond the declaration line (the gained
  `export` and the two renames) and the import lines → the seam is wrong;
  re-open this design.
- A fifth file-target identity copy is introduced (including a re-export of
  `samePath` from `output.ts`) → stop.
- `dist/index.d.ts` differs, a public export changes, or the `exports` map
  changes.
- The attachment roots, `lstat` refusal, cap values or skip-reason precedence
  move at all.
- Any `src/cli/{args,execute,logo}.ts` or `src/cli.ts` change, any
  `src/cli/plan.ts` change beyond its single import line, any
  `src/input/{detect,legacy,messages,junit,files}.ts` change, or any render file
  in the diff → stop.
- The table test can only pass by loosening, skipping or deleting an existing
  assertion.
- A bundle delta outside the ±500 B diagnostic trigger → diagnose and record
  before continuing; above 2 % → stop.
