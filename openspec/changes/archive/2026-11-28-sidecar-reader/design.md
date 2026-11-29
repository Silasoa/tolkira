# Design — sidecar reader

## Context

Current shape (2026-11-28, HEAD `d6040f4`, clean tree):

- `src/baseline.ts` (530 lines) reads the baseline sidecar through
  `readText` (121-158): a **pre-open `stat`** (124-133) that rejects a
  non-regular file and an over-cap file and produces the missing-file
  error, then `open` with `O_RDONLY | O_NONBLOCK` (135-141), a second
  **handle `stat`** with the same two checks (143-150, the TOCTOU close),
  `readBounded(handle, size)` with the **pre-open size** (151-153), and
  `decodeText` (113-119), a fatal `TextDecoder('utf-8')` that reports
  `not valid UTF-8` through `fail`. `readBaseline` strips exactly one
  leading BOM after the read (230). `excerpt` (77-91) renders unexpected
  values in error messages; `readBounded` (93-107) is the bounded read
  loop returning a `Buffer`.
- `src/history.ts` (469 lines) reads through `readSidecar` (312-341):
  `open` with `O_RDONLY | O_NONBLOCK` where **ENOENT resolves to
  `undefined`** (325-327), one **handle `stat`** with the regular-file
  and cap checks (330-334), `readBounded(handle, info.size)` (335)
  returning a **lossy** `buffer.toString('utf8', 0, offset)` (296-310),
  and the same exactly-one-BOM strip (337). `excerpt` (68-82) is
  byte-identical to baseline's copy. Two callers share it:
  `readHistory` (379-395, `Invalid history file` prefix) and the
  `storedSchema` write peek (402-415, `Cannot write history file`
  prefix); both wrap unexpected I/O errors with their own
  `readError`/`cannotWrite`.
- The four duplicated functions and two flows differ only in policy.
  The audit (§1.5, §3.1) cites `baseline.ts:85,101` / `history.ts:77,309`
  at commit `96a9475`; at HEAD the same four functions sit at
  `baseline.ts:77,93` and `history.ts:68,296` — the finding is unchanged.

Policy differences that must survive the merge (all verified in source):

| Dimension | baseline | history |
| --- | --- | --- |
| Cap | `BASELINE_MAX_BYTES = 10_485_760` | `HISTORY_MAX_BYTES = 1024 * 1024` |
| Over-cap reason | ``file is larger than 10485760 bytes (10 MiB)`` | ``file is larger than 1048576 bytes`` |
| Decoding | strict: fatal `TextDecoder`, reason `not valid UTF-8` | lossy: `Buffer.toString('utf8')`, U+FFFD replacement |
| Missing file | throws `Cannot read baseline <file>: ENOENT … stat '<file>'` (pre-open stat) | `readHistory` → `[]`; write peek → schema 1 |
| Shape-rejection prefix | `Invalid baseline <file>: <reason>` | read: `Invalid history file <file>: <reason>`; write peek: `Cannot write history file <file>: <reason>` |
| I/O wrapper | `Cannot read baseline <file>: <detail>` | `Cannot read history file <file>: <detail>` / `Cannot write history file <file>: <detail>` |
| Stat count | two (pre-open + handle) | one (handle) |

Host facts probed 2026-11-28 (Node 26.13.1, Windows 11, direct
`readHistory` calls against the current build):

- a directory target rejects with
  `Invalid history file <dir>: not a regular file` — Windows permits the
  directory open and the handle `stat` catches it;
- symlinks are refused without Developer Mode — the existing probe
  pattern (`test/baseline-reader.test.ts:34-50`) is required;
- an invalid byte inside a JSON string parses through the lossy decode
  (resolves, replacement character) and a structural invalid byte rejects
  with the existing `not valid JSON`.

Six-case coverage today (all named suites green at HEAD):

| Case | baseline | history (direct read) |
| --- | --- | --- |
| missing file | `test/baseline-reader.test.ts:370` (CLI, exit 1, names file) | `test/history.test.ts:305` (`[]`) |
| directory | `test/baseline-reader.test.ts:393` (CLI, `not a regular file`) | **none** (write-path only: `test/history-window.test.ts:555`) |
| symlink | `test/baseline-reader.test.ts:436` (link to dir rejected), `:458` (link to file accepted) | **none** |
| over-cap | `test/baseline-reader.test.ts:474` (boundary 10,485,760 / +1) | `test/history.test.ts:370` (+1 padding file) |
| BOM | `test/baseline-reader.test.ts:568` | `test/history.test.ts:573-676` (seven cases, B-049) |
| invalid UTF-8 | `test/baseline-reader.test.ts:357` (CLI, `not valid UTF-8`) | **none** |

Review target: `docs/BACKLOG.md` B-057 standing decision;
`docs/research/repo-layout-audit-2026-11.md` §1.5, §3.1, plan row b3.

## Target shape

### `src/sidecar.ts` (new, internal, ~60 lines)

Home: the `src/` root, as a shared leaf beside `text.ts`, `output.ts`,
`attachment.ts`, `warnings.ts` and `validation.ts` (the audit's module
map row for `src/`). Not `text.ts` itself — that leaf is pure string
work with no `node:fs` import, and widening it with file I/O would change
its character for every render consumer. Not `output.ts` — that module
owns atomic **writes**; the capped reader is its read-side sibling, not a
member. The name follows the repo vocabulary: both files are already
called sidecars (`GLOSSARY.md` "History file / sidecar";
`docs/ARCHITECTURE.md` "aggregate history sidecar"; the baseline reader
"rejects a history sidecar").

One homing deviation from the audit's §3.2 wording ("merge
`readBounded`/`excerpt` into one sidecar leaf") is endorsed here: pure
string work (`excerpt`) homes in `src/text.ts`, keeping the sidecar leaf
fs-only. The audit's merge intent is honoured — one copy of each
duplicated function — with the split recorded in the ledger below.

The module imports only Node built-ins (`node:fs`,
`node:fs/promises`), so both consumers sit above it and no cycle is
possible. The audit's plan row b3 names this leaf `readCappedText`.

```ts
/** Reports a rejected sidecar shape; the message prefix is the caller's. */
export type RejectSidecar = (reason: string) => never;

/** 'strict' rejects invalid UTF-8; 'lossy' keeps U+FFFD replacement. */
export type SidecarDecoding = 'strict' | 'lossy';

export interface ReadCappedTextOptions {
  /** Rejects the file's shape or bytes with the caller's own prefix. */
  reject: RejectSidecar;
  /** The byte cap; a larger file is rejected before any content is read. */
  cap: number;
  /** The over-cap reason; each sidecar names its own cap (and suffix). */
  capReason: string;
  /** How the read bytes become text; the two sidecar policies differ. */
  decoding: SidecarDecoding;
}

/**
 * Opens a sidecar read-only and non-blocking, requires a regular file at
 * or below the cap, reads at most the descriptor's size and strips
 * exactly one leading U+FEFF. I/O failures — including ENOENT — are
 * thrown raw for the caller to wrap with its own prefix; shape and byte
 * rejections go through `reject`.
 */
export async function readCappedText(
  file: string,
  options: ReadCappedTextOptions,
): Promise<string>;
```

Body (mechanics moved, not rewritten): the `open` with
`O_RDONLY | O_NONBLOCK` (Windows comment carried over), the handle
`stat`, the `info.isFile()` check rejecting `not a regular file`, the
`info.size > cap` check rejecting `capReason`, the `readBounded` loop
(93-107 / 296-310 are one loop; the `Buffer` form is the primitive),
then per `decoding` either the fatal `TextDecoder` reporting
`not valid UTF-8` through `reject` or `buffer.toString('utf8', 0, offset)`,
and the exactly-one-BOM strip. Four options, no more: each is a policy
dimension in which the two callers genuinely differ today.

### `src/baseline.ts` after the change (~490 lines)

`readBounded`, `decodeText`, the open/stat/cap block inside `readText`
and the BOM strip in `readBaseline` disappear. The pre-open stat
(124-133) **stays exactly as is** — it is the source of the
missing-file error text (`… ENOENT: no such file or directory, stat
'<file>'`, probed via the CLI 2026-11-28) and of the pre-open
directory/over-cap rejection. `readText` becomes:

```ts
async function readText(file: string): Promise<string> {
  try {
    const info = await stat(file);
    if (!info.isFile()) fail(file, 'not a regular file');
    if (info.size > BASELINE_MAX_BYTES) {
      fail(file, `file is larger than ${BASELINE_MAX_BYTES} bytes (10 MiB)`);
    }
  } catch (error) {
    if (error instanceof BaselineValidationError) throw error;
    throw readError(file, error);
  }
  try {
    return await readCappedText(file, {
      reject: (reason) => fail(file, reason),
      cap: BASELINE_MAX_BYTES,
      capReason: `file is larger than ${BASELINE_MAX_BYTES} bytes (10 MiB)`,
      decoding: 'strict',
    });
  } catch (error) {
    if (error instanceof BaselineValidationError) throw error;
    throw readError(file, error);
  }
}
```

`readBaseline` keeps its `let text = await readText(file)` and drops its
own BOM strip (the leaf strips). One internal, recorded difference: the
bounded read now uses the **handle-stat size** instead of the pre-open
size. For every stable file the two are the same number; the only window
where they differ is a file growing between the two stats, where today's
baseline would truncate the read and then fail `not valid JSON`, and the
leaf reads the full (still under-cap) content. No fixture or test can
observe this; it is strictly the safer side. The check count is
unchanged: baseline still checks regular-file and cap twice (pre-open
stat + leaf's handle stat), history once (leaf's handle stat).

### `src/history.ts` after the change (~440 lines)

`readBounded` and the open/stat/cap/decode/BOM body of `readSidecar`
disappear; the ENOENT-to-empty rule moves one frame out, from inside
`readSidecar` to a catch around the leaf call (equivalent: only `open`
can raise ENOENT — the handle is already open for `stat`/`read`):

```ts
async function readSidecar(
  file: string,
  reject: Reject,
): Promise<string | undefined> {
  try {
    return await readCappedText(file, {
      reject,
      cap: HISTORY_MAX_BYTES,
      capReason: `file is larger than ${HISTORY_MAX_BYTES} bytes`,
      decoding: 'lossy',
    });
  } catch (error) {
    if (errorCode(error) === 'ENOENT') return undefined;
    throw error;
  }
}
```

`readHistory` and `storedSchema` keep their existing catch/wrap blocks
untouched; `writeHistory`, the prune loop and `serialize` are not
touched at all. Both modules drop their `excerpt` copy and import it
from `./text.js`.

### Duplication ledger — exactly what disappears

| # | Duplicated today | `baseline.ts` | `history.ts` | After |
| --- | --- | --- | --- | --- |
| 1 | `readBounded` bounded-read loop | 93-107 (`Buffer`) | 296-310 (lossy `toString`) | one loop inside `readCappedText`, decode by policy |
| 2 | `excerpt` error-value rendering (byte-identical) | 77-91 | 68-82 | one export in `src/text.ts` |
| 3 | `open O_RDONLY\|O_NONBLOCK` + handle `stat` + regular-file + cap checks | `readText` 135-153 | `readSidecar` 317-335 | one flow in `readCappedText` |
| 4 | exactly-one-leading-BOM strip | `readBaseline` 230 | `readSidecar` 337 | inside `readCappedText` |

What deliberately does **not** disappear (per-sidecar policy, kept at the
call sites): the error prefixes and both ValidationError classes with
their `readError`/`cannotWrite` wrappers; the caps and their message
suffixes; the strict/lossy decode; the missing-file policies; baseline's
pre-open stat; the write path; and all validation/parsing after the read
(`JSON.parse`, schema rules, run/scenario rules, `MAX_DEPTH`,
prototype-key guards).

### Why both call sites share it without changing behaviour

Three observable channels, each preserved:

1. **Success-path text.** Same bytes are read (at most the descriptor
   size; equal to today's size for every stable file), decoded with the
   same policy, with the same single BOM strip. `readBaseline`,
   `parseHistoryText` and `parseScenario` see byte-identical input, so
   report and summary output stay byte-identical on the fixture set.
2. **Rejection reasons.** The same checks run at the same layer (the
   handle `stat`) in the same order, reporting through each caller's
   `reject` — so `not a regular file`, both over-cap texts,
   `not valid UTF-8` and `not valid JSON` keep their exact messages and
   prefixes. Baseline additionally keeps its pre-open checks unchanged.
3. **I/O error wrapping.** The leaf throws raw; each caller wraps where
   it wraps today (`readText`'s `readError`, `readHistory`'s
   `readError`, `storedSchema`'s `cannotWrite`). The ENOENT catch stays
   inside history's `readSidecar` frame.

Callers outside the two modules are untouched: `src/cli/execute.ts`
(190, 195, 271), `src/index.ts` (24-36) and `src/capabilities.ts`
(5, 10, 107-108) import only names that do not move.

## Acceptance criteria

- **AC1 — Unchanged error messages.** Both modules keep their current
  messages byte for byte: `Invalid baseline <file>: <reason>` /
  `Cannot read baseline <file>: <detail>`;
  `Invalid history file <file>: <reason>` /
  `Cannot write history file <file>: <reason>` /
  `Cannot read history file <file>: <detail>` — with the reasons
  `not a regular file`, `file is larger than 10485760 bytes (10 MiB)`,
  `file is larger than 1048576 bytes`, `not valid UTF-8` (baseline only)
  and every existing validation reason unchanged. Proof: the existing
  baseline/history/CLI suites run unmodified and green, plus the new
  contract test asserts the read-path reasons on both sidecars.
- **AC2 — Unchanged caps and decoding policy.**
  `BASELINE_MAX_BYTES` (10,485,760) and `HISTORY_MAX_BYTES` (1,048,576)
  keep their values, export sites (`src/baseline.ts`, `src/history.ts`)
  and consumers (`src/capabilities.ts`, `src/index.ts`). The contract
  test pins both decode policies: baseline rejects the same invalid-UTF-8
  bytes with `not valid UTF-8`; history resolves an in-string invalid
  byte (lossy replacement, parse succeeds) and rejects a structural
  invalid byte with `not valid JSON`.
- **AC3 — Shared contract test, six cases, both sidecars.**
  `test/sidecar-reader.test.ts` runs missing file, directory, symlink,
  over-cap, BOM and invalid UTF-8 against both `readBaseline` and
  `readHistory` (direct calls, the existing Windows symlink probe
  pattern, the `baselineOfSize` helper), closing the three unpinned
  history cases (directory, symlink, invalid UTF-8). It is red on the
  unmodified tree exactly at its structural pin (the leaf does not
  exist; both import scans fail) and green after implementation; no
  existing test is edited, deleted, skipped or loosened to make it pass.
- **AC4 — Byte-identical outputs on the fixture set.** Report and
  summary output stay byte-identical: the baseline, history and CLI
  suites (`baseline-reader`, `baseline-summary`, `baseline-matcher`,
  `cli-baseline`, `history`, `history-window`, `cli-history`,
  `cli-history-window`), the render byte suites
  (`render-characterization`, `render-golden`, `render-incident-html`),
  `summary`, `model-summary-cross-check` and `cli-equivalence` pass with
  zero snapshots updated and no golden or hash regenerated; `git status`
  shows no fixture change.
- **AC5 — No CLI change, not bundled.** No `src/cli/` file appears in
  the diff; `src/cli/execute.ts` imports nothing new; exit codes,
  stdout/stderr shapes and the write order are unchanged (the CLI suites
  above are the proof, unedited). The change contract contains no CLI
  work and no change from the CLI backlog rides along.
- **AC6 — Public surface and bundle.** `src/index.ts` untouched;
  `dist/index.d.ts` byte-identical (hash comparison recorded in
  `gate.md`); `dist/index.js` and `dist/cli.js` change only by the
  collapsed duplicate declarations — expected small decrease, hard range
  |Δ| ≤ 500 B each (precedents: −579 B status vocabulary, +79 B report
  view split), re-measured at gate time; the 2 % PCA trigger is the hard
  stop.
- **AC7 — Package contents as required.** `npm run package:check` green;
  the tarball gains exactly `dist/sidecar.d.ts` (97 → 98 entries) and
  nothing else changes.
- **AC8 — Gate green, no weakened tests.** `npm run hygiene` and
  `npm run check` green (typecheck both projects, oxlint, knip, oxfmt,
  build, coverage at the existing thresholds); knip reports no unused
  export (the leaf and the `text.ts` `excerpt` export are each consumed
  by two modules); the only test-file change in the whole diff is the new
  `test/sidecar-reader.test.ts`.
- **AC9 — Docs current.** The `src/baseline` and `src/history` sections
  of `docs/ARCHITECTURE.md` each name the shared leaf in one sentence
  (what moved, what stayed); `GLOSSARY.md` and `DESIGN.md` unchanged
  (sidecar is already a glossary term; the DESIGN.md renderer list
  covers render only — its missing `baseline.ts` bullet is B-083, out of
  scope here).

## Edge-case matrix (ISTQB-inspired)

The contract test's table over both sidecars; expected values are
today's behaviour, probed on this host and pinned by the named suites:

| Case | `readBaseline` | `readHistory` |
| --- | --- | --- |
| missing file | rejects `Cannot read baseline <file>` (names file; ENOENT from the pre-open stat) | resolves `[]` |
| directory | rejects `Invalid baseline <dir>: not a regular file` (pre-open stat) | rejects `Invalid history file <dir>: not a regular file` (handle stat; verified on Windows and POSIX) |
| symlink → directory | rejects, names the link, `not a regular file` | same shape with its prefix |
| symlink → regular file | resolves (the handle stats the target) | resolves |
| over-cap | rejects `file is larger than 10485760 bytes (10 MiB)`; boundary 10,485,760 / +1 stays pinned by `baseline-reader.test.ts:474` | rejects `file is larger than 1048576 bytes`; file untouched |
| BOM | exactly one leading U+FEFF stripped, parses | same; a second BOM and a BOM-only file keep the existing `not valid JSON` errors (B-049 suite) |
| invalid UTF-8 | rejects `not valid UTF-8` | in-string byte: resolves (lossy U+FFFD, parse succeeds); structural byte: rejects `not valid JSON` |

Boundaries and classes beyond the six: cap accepted/rejected at ±1 byte
(existing suites); ENOENT race between baseline's two stats (today: raw
`open` error wrapped in `Cannot read baseline`; after: the leaf's raw
`open` error wrapped the same way); POSIX-only non-regular file
(`history.test.ts:346` FIFO, stays); Windows symlink refusal (probe
skips only the symlink rows, never the behaviour they guard).

Pairwise focus: (decode policy × invalid UTF-8 position), (missing-file
policy × ENOENT source), (cap × reason suffix), (symlink kind ×
regular-file check layer).

## Test migration

One new file, no edits elsewhere. `test/sidecar-reader.test.ts`:

- the **structural red pin**: `src/sidecar.ts` exists and both
  `src/baseline.ts` and `src/history.ts` import `./sidecar.js` — the
  source-scan mechanism of `test/render-modules.test.ts` (module-set
  assertion) over root-relative reads as in `test/tooling-config.test.ts`;
- the **six-case table** above, via direct `readBaseline`/`readHistory`
  calls, reusing `baselineOfSize` from `test/baseline-helpers.ts` and
  the `symlinkSupported` probe from `test/baseline-reader.test.ts:34-50`.

CLI-level propagation (exit 1, stderr, no write) is already pinned by
`test/cli-baseline.test.ts`, `test/cli-history.test.ts` and
`test/cli-history-window.test.ts`; the contract test does not duplicate
that layer. Direct unit tests of `readCappedText` options are
deliberately not written: the two public readers are its only production
callers and the table already exercises every option combination through
them (STR judgement — the b2 precedent of not duplicating byte coverage
at module level, with the one structural pin as the exception because
the target shape is the deliverable).

Red state on the unmodified tree: exactly the structural pin fails (the
leaf and its imports are absent); every six-case row passes against
today's readers — the characterisation net is proven green before any
production code moves, then stays green.

## Data flow

Unchanged end to end. Read: CLI `--baseline` / `--history`
(`src/cli/execute.ts:195,190`) or the public API (`src/index.ts`) →
`readBaseline` / `readHistory` → (baseline only: pre-open stat) →
`readCappedText` (`src/sidecar.ts`: open → handle stat → regular-file and
cap checks → bounded read → decode by policy → one-BOM strip) → the
caller's validation and parsing (untouched) → `BaselineSummary` /
`HistoryRun[]`. Write: `writeHistory` → `storedSchema` peek → the same
`readSidecar` → leaf; pruning and `writeAtomic` untouched. Only raw
decoded text crosses the new boundary; no render code is reachable from
this change.

## Hard parts and risks

- **The read-size source moves** (baseline: pre-open size → handle-stat
  size). Equivalent for every stable file; the only difference is a race
  window where today's reader truncates and fails `not valid JSON` and
  the shared reader reads the full under-cap content. Unobservable on
  static fixtures, strictly the safer side, recorded here so the
  implementer does not "restore" it.
- **The ENOENT catch widens one frame** (history): today `readSidecar`
  catches ENOENT at `open`; the sketch catches it around the whole leaf
  call. Equivalent because only `open` can raise ENOENT — the handle is
  already open for `stat`/`read` — but a later refactor narrowing that
  catch must re-open this design, not tidy it silently.
- **Windows directory descriptors.** Probed: the open succeeds and the
  handle stat rejects (`not a regular file`). If a future libuv refuses
  directory opens, the contract test records the drift as a failure
  rather than silently passing.
- **Symlink permission.** Hosts without symlink rights skip exactly the
  two symlink rows (existing probe pattern); POSIX CI runs them.
- **Bundle reorder.** The two `readBounded`/`excerpt` copies collapse
  into one leaf; esbuild reorders declarations. The |Δ| ≤ 500 B range in
  AC6 bounds it; outside the range means something else moved — stop and
  diagnose.
- **Option creep.** `readCappedText` has exactly four options because
  the callers differ in exactly four policy dimensions. Unifying any of
  them (one cap text, one decode, one missing-file meaning) would change
  a pinned message or behaviour and is out of scope; the pre-open stat
  and the ENOENT catch stay at the call sites because they *are* the
  per-sidecar policies.
- **knip.** An internal leaf nobody imports would fail `lint:dead`; both
  modules import it on day one, and `excerpt` from `text.ts` is
  likewise consumed twice.

## ADRs

No new ADR. The change follows the recorded B-057 decision (2026-11-26)
and the B-049 BOM rule, and the `2026-11-26-report-pipeline-seam`,
`2026-11-28-status-vocabulary` and `2026-11-28-report-view-split`
internal-seam precedents: byte-identical refactor, `skip_specs`,
acceptance criteria in this file, verdicts in `gate.md`.

## Stop conditions

- Any error message differs from the AC1 texts → stop, diagnose, never
  adjust a test to match new output.
- Any cap value, cap message or decode behaviour drifts.
- `dist/index.d.ts` differs or a public export changes.
- A moved helper needs a body edit beyond import lines → the seam is
  wrong; stop and re-open this design.
- The contract test can only pass by loosening or deleting an existing
  assertion.
- Any `src/cli/` file appears in the diff.
- A bundle delta outside the |Δ| ≤ 500 B range → diagnose before
  continuing (PCA trigger); above 2 % → stop.
