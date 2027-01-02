# Design — compat-bounded-read-leaf

## Context

Measured on `main` at `7c7eb99` (0.11.1 release, 2027-01-02), using the size
ratchet's newline-terminated line-count convention:

- `src/compat/options.ts` is 214 lines. It currently imports `constants` from
  `node:fs` (line 1) and `open, type FileHandle` from `node:fs/promises`
  (line 2), and `addInputBytes, MAX_TOTAL_INPUT_BYTES` from `../input/load.js`
  (line 7). `resolveInputs` (lines 136-214) owns the `ignoreBadJsonFile` scan:
  `if (!options.ignoreBadJsonFile) return files;` (line 159), setup (161-166),
  and the hand-rolled loop at lines 167-209 (43 lines). The loop:

  | Lines | Policy it owns |
  | --- | --- |
  | 168-179 | one handle: `open(f, O_RDONLY \| O_NONBLOCK)`, `handle.stat()`, `isFile()` check, descriptor `size`, close in `finally` (206-208) |
  | 180-183 | per-file cap: `size > MAX_TOTAL_INPUT_BYTES` (104,857,600 B) warns `skipped oversized JSON file ${f}: over 100 MB` and never reads |
  | 184 | pre-read cumulative cap: `totalBytes = addInputBytes(totalBytes, size)` throws the exact 100 MB `Inputs exceed 100 MB in total. Split the run into smaller inputs or reduce the attachment payload.` error before reading |
  | 185-195 | `Buffer.alloc(size)`, bounded `handle.read()` loop, lossy `buffer.toString('utf8', 0, pos)`, `stripBom(...)`, then `JSON.parse` |
  | 196-208 | feature-array predicate (`isFeatureLike` over every entry), warnings via `bad(file, error)`, valid-file push, handle close in `finally` |

  Warning strings today:
  - `skipped invalid JSON file ${file}: ${message}` for open/stat/read errors,
    `not a regular file`, parse errors and `not a feature array`;
  - `skipped oversized JSON file ${file}: over 100 MB` for a descriptor larger
    than the cap;
  - `No valid JSON reports in ${jsonDir}.` after the loop when `valid` is empty;
  - `addInputBytes` throws the exact 100 MB total error, aborting the scan
    (not downgraded to a per-file warning) before reading the next file.

  `stripBom` remains exported at `src/compat/options.ts:131-134` and is still
  imported by `src/compat/cucumber-html-reporter.ts:49` (`readFeatures`, the
  merge path). The scan itself will no longer call `stripBom`; the merge path
  is untouched.

- `src/sidecar.ts` is 72 lines. Its internal option shape
  (`ReadCappedTextOptions` lines 10-23) already has exactly what the compat scan
  needs: `reject(reason)` (shape/cap policy with caller prefix),
  `cap`/`capReason`, `decoding: 'strict' | 'lossy'`, `stripBom?` (default
  strips one leading U+FEFF) and `onSize?(size)` (called after shape/cap checks
  and before reading; `readCappedText` lines 29-72 closes the handle in
  `finally` even when a callback throws). Existing callers:
  - `src/history.ts:296-313` (`readSidecar` calls `readCappedText` at :301,
    cap `HISTORY_MAX_BYTES` 1,048,576, `decoding: 'lossy'`, default BOM strip,
    ENOENT-to-empty stays in history);
  - `src/baseline.ts:80-102` (`readText` calls `readCappedText` at :92, cap
    `BASELINE_MAX_BYTES` 10,485,760, strict decoding, pre-open stat stays here);
  - `src/input/load.ts:155-170` (`loadResolvedInputs` calls `readCappedText`
    with `decoding: 'lossy'`, `stripBom: false`, `onSize` captures `size`,
    cap `MAX_TOTAL_INPUT_BYTES`; `addInputBytes` and `INPUT_CAP_ERROR` live at
    :15-24).

  No `src/sidecar.ts` code or comment change is required or allowed: keeping
  the file byte-identical keeps `dist/sidecar.d.ts` and the `dist/cli.js` /
  `dist/index.js` bundle bytes unchanged. `readCappedText`'s `onSize` callback
  may throw to abort before reading; the existing `finally` closes the handle
  and the thrown error propagates raw, which preserves compat's pre-read total
  cap. The compat scan learns the descriptor size from `onSize`, exactly where
  `addInputBytes` already runs today (after shape/per-file-cap checks and
  before the read).

- Tests and current coverage at `7c7eb99`:
  - `test/compat/compat-ignore-bad-handle-s23.test.ts` is 485 lines and mocks
    `node:fs/promises` `open`, `readFile` and `stat` through `vi.mock`. It pins
    one open/stat/read handle per candidate, close once, no `readFile`/top-level
    `stat`, order and exact warnings for valid/BOM/malformed/non-feature/100 MB+1
    files (:237-293), open failure (:295-337), non-regular opened handle
    (:339-384), exact oversized warning with zero reads (:386-417), pre-read
    total cap with both handles closed and one unread (:419-453), and warn
    order plus generated HTML/sidecar output (:455-484). Its `fakeHandle`
    helper already exposes `statError`/`readError` options (:140-219) but no
    current test uses them; it has no chunked-read helper.
  - `test/compat/compat.test.ts` (409 lines) and
    `test/compat/compat-sidecar.test.ts` (589 lines) pin compat directory scans,
    BOM merge, non-feature arrays, oversized skip, total cap and sidecar
    replacement; none need edits.
  - `test/baseline/sidecar-reader.test.ts` (234 lines) has the shared-leaf
    structural pin at :37-47 (sidecar exists; `baseline.ts` and `history.ts`
    import `./sidecar.js`) and the shared reader behavior rows for missing file,
    directory/symlink, per-file cap, one BOM and strict/lossy decode.

- Build/parity facts at `7c7eb99` (`test/fixtures/build/parity.json`):
  baseline label
  `0.11.1 release on feature-layout-planner over message-format-leaf over 0.11.0 release on email-default-wrap over tagged-pdf over pdf-os-sandbox over pdf-size-warning over pdf-footer-text over pdf-paper custom paper on 0.10.0 release on 0.9.0 baseline 2b57000`;
  92 dist entries, 108 tarball entries, 85 declarations (84 `.d.ts` + 1
  `.d.cts`), 89 non-map dist entries, declaration manifest SHA-256
  `49016604ba7fdfa438a013b93113b16d9ad58c910f2b1b36fcfa94382e6fe684`;
  public declaration hashes `dist/index.d.ts`
  `1a222efaa19b32559f98f3431dd4faccaaca251e91d3578c057034e7066c6d0d`,
  compat `.d.ts` `cfc76693…`, compat `.d.cts` `eaf9f492…`; report SHA-256
  `eba3e40494b60c50c1ff557daa2191e91156ba9d7ebe24810582d946563b79a3`;
  `dist/sidecar.d.ts` hash `be49e78d…`, `dist/compat/options.d.ts` hash
  `44dc2263…`; bundle pairs `dist/cli.js` 517,728/528,082 B,
  `dist/index.js` 441,660/450,493 B, `dist/compat/cucumber-html-reporter.js`
  18,761/19,136 B, `dist/compat/cucumber-html-reporter.cjs` 300/306 B.
  `src/compat/options.ts` is runtime-imported only by
  `src/compat/cucumber-html-reporter.ts` (compat ESM entry; the CJS wrapper only
  type-imports its option types); the built compat ESM bundle contains the
  hand-rolled loop and does not contain `readCappedText` (`dist/index.js` and
  `dist/cli.js` each carry one copy).

Review target: `docs/BACKLOG.md` row B-107; the 2027-01-02 architecture review
candidate 2 (`research-internal/architecture-review-2027-01-02.html`, local
gitignored note already referenced from B-107); `docs/agents/internal-seam-template.md`.

## Goals / Non-Goals

**Goals**

- Make `readCappedText` (`src/sidecar.ts`) the single owner of the bounded
  open/stat/read/decode/BOM mechanics for all four callers: Baseline, History,
  input loader and compat `ignoreBadJsonFile` scan.
- Delete the compat scan's duplicate open/stat/read/decode/BOM loop while
  preserving its exact warning text/order, valid-file selection, per-file
  oversized warning, pre-read total-cap rejection, lossy decoding, one-BOM
  strip, feature-shape predicate and generated output bytes.
- Keep `src/sidecar.ts`, compat merge logic, all declarations and all report,
  summary, CI, email, history, manifest, capability, help, version, client,
  CSS and catalog bytes unchanged.
- Pin the shared seam structurally and cover the compat scan's remaining edge
  classes; handle the compat bundle budget explicitly through the template
  rules and the parity path.

**Non-Goals**

- No behaviour change for `ignoreBadJsonFile`, no new option, no cap or message
  change, no different UTF-8/BOM policy, no merge/sidecar writer change.
- No new module, dependency, config, root allowlist entry or public export.
- No touch to `src/sidecar.ts`, `src/input/load.ts`, `src/history.ts`,
  `src/baseline.ts`, `src/compat/cucumber-html-reporter.ts` or the CJS wrapper.
- No report/markup/client/PDF/email/CI/i18n work, no release work and no other
  backlog item.

## Target shape

### `src/compat/options.ts` (only production source change)

Imports: drop `node:fs` (`constants`) and `node:fs/promises` (`open`,
`FileHandle`); keep `node:path`, the `ReportSummary` type, `isFeatureLike`,
`collectReportFiles` and `addInputBytes, MAX_TOTAL_INPUT_BYTES`; add
`import { readCappedText } from '../sidecar.js';`. Keep `stripBom` and every
other export, interface and signature unchanged.

`resolveInputs` keeps the same pre-loop logic (`jsonFile`/`jsonDir` checks,
`collectReportFiles` + `.json` filter, empty-list error, early return when
`ignoreBadJsonFile` is falsy) and the same `valid`/`totalBytes`/`bad` setup.
The loop body becomes one `readCappedText` call per candidate with this
responsibility split:

```ts
const skipped = new Error('skipped');
for (const f of files) {
  let capped = false;
  try {
    const content = await readCappedText(f, {
      reject: (reason) => {
        if (reason === 'over 100 MB') {
          warnings.push(`skipped oversized JSON file ${f}: ${reason}`);
          throw skipped;
        }
        throw new Error(reason);
      },
      cap: MAX_TOTAL_INPUT_BYTES,
      capReason: 'over 100 MB',
      decoding: 'lossy',
      onSize: (size) => {
        try {
          totalBytes = addInputBytes(totalBytes, size);
        } catch (error) {
          capped = true;
          throw error;
        }
      },
    });
    const parsed: unknown = JSON.parse(content);
    if (
      !Array.isArray(parsed) ||
      !parsed.every((entry) => isFeatureLike(entry))
    ) {
      throw new Error('not a feature array');
    }
    valid.push(f);
  } catch (error) {
    if (capped) throw error;
    if (error !== skipped) bad(f, error);
  }
}
```

The exact code shape may be compacted during implementation, but the
responsibilities are fixed:

- `reject` handles the leaf's `not a regular file` and `over 100 MB` reasons:
  the cap reason pushes the exact oversized warning once and aborts via a
  private sentinel; any other reason throws `Error(reason)` so the shared catch
  routes it through `bad(file, error)` with the exact `skipped invalid JSON
  file` text.
- Open/stat/read I/O failures are thrown raw by `readCappedText`; the catch
  sends them through the same `bad(file, error)` and continues with the next
  file. The leaf already closed the handle in `finally`.
- `onSize` calls `addInputBytes(totalBytes, size)` before the leaf reads
  content. Its throw is marked `capped` and rethrown unchanged, so the total
  cap aborts the scan with the exact 100 MB error and never becomes a per-file
  warning; successful `onSize` updates `totalBytes` even if the later JSON
  parse fails, matching today. The leaf closes the handle on the thrown cap
  error.
- After the leaf returns the decoded, one-BOM-stripped text, the scan parses
  it, applies `isFeatureLike` to every entry, pushes `f` in scan order on
  success, or emits `bad(f, error)` on parse/shape failure.
- `valid.length === 0` still throws `No valid JSON reports in ${jsonDir}.`
  after all candidates were processed and their warnings recorded.
- `stripBom` stays exported unchanged for `readFeatures` in
  `src/compat/cucumber-html-reporter.ts`.

Target size: delete the 43-line loop at :167-209 and the two fs imports; the
replacement is ~32 lines plus one import, so `src/compat/options.ts` lands at
roughly 205-215 lines (at or below the 600-line source soft budget; always
measure).

### `src/sidecar.ts` (unchanged)

Byte-identical; no code or comment edit. Its existing option hooks (`reject`,
`cap`, `capReason`, `decoding`, default BOM strip, `onSize`) already express
the compat policy. `readCappedText` continues to own `O_RDONLY | O_NONBLOCK`,
`handle.stat()`, regular-file/cap checks, bounded `handle.read()`, lossy/strict
decode, one-BOM strip and close in `finally`.

### Merge path (unchanged)

`src/compat/cucumber-html-reporter.ts` (`readFeatures` at :44-60 using
`readFile` + `stripBom`, `planSidecar`, `writeMergedJson`, `generate`) is not
touched. The scan continues to hand it the same ordered `valid` file list.

## Data flow (input to single HTML file — unchanged)

```
compat generate(options)
  -> resolveInputs(options, warnings)
       -> collectReportFiles(jsonDir) -> .json filter -> ordered candidates
       -> if ignoreBadJsonFile: for each candidate
            readCappedText(file, { reject, cap, capReason, decoding: 'lossy', onSize })
              -> open non-blocking / handle.stat / regular-file + per-file cap
              -> onSize: addInputBytes pre-read total cap
              -> bounded handle.read / lossy decode / strip one BOM / close
            -> JSON.parse -> every entry isFeatureLike -> valid[]
            -> warnings in candidate order, or exact total-cap abort
  -> planSidecar(inputs, <output>.json) (merge unchanged)
  -> generateReport(...) -> one self-contained HTML file
  -> atomic HTML write, then merged <output>.json sidecar (unchanged)
```

Only the module boundary that performs the candidate read moves behind
`readCappedText`; inputs, warnings, valid-file order, report and sidecar bytes
are identical.

## File-level scope

| File | Change |
| --- | --- |
| `src/compat/options.ts` | Only production source change: import `readCappedText`, delete the 43-line handle loop and the `node:fs`/`node:fs/promises` imports, preserve all warnings/order/caps/selection and `stripBom`/exports; ~205-215 lines |
| `test/baseline/sidecar-reader.test.ts` | Extend the shared-leaf structural pin (:37-47) to assert Baseline, History, `input/load` and `compat/options` all import `readCappedText` from the sidecar leaf and that `src/compat/options.ts` has no private fs handle loop (`node:fs`/`node:fs/promises` imports, `O_NONBLOCK`, `Buffer.alloc`, `handle.stat/read/close`); keep existing behavior rows unchanged |
| `test/compat/compat-ignore-bad-handle-s23.test.ts` | Add edge tests (see test plan): stat error, read error, chunked/short reads, growth bounded to descriptor size, lossy invalid UTF-8, exactly-one-BOM/double BOM, all-invalid final error, close-on-error/cleanup and open-flag/warning-order assertions; keep existing tests and exact strings unchanged; expect file to stay under the 800-line unit soft budget (~630-660 lines) |
| `test/fixtures/build/parity.json` | Approved re-record only if the compat ESM bundle size changes: baseline label adds `compat-bounded-read-leaf over 0.11.1 release on ...` preserving `0.9.0`/`2b57000` lineage and existing tokens; only `bundles['dist/compat/cucumber-html-reporter.js']` `preChangeBytes`/`ceilingBytes` change; declarations/dist/tarball counts, manifest/public/report hashes and other bundles stay identical |
| `test/tooling/build-parity.test.ts` | Only if re-baselined: add `compat-bounded-read-leaf` baseline token assertion next to :180-183; update `expectedPreChangeBytes['dist/compat/cucumber-html-reporter.js']` at :220 and the comment at :211-216; counts/hashes/public/report/other bundle pins unchanged |
| `test/report/display-uri-hardening-s9.test.ts` | Only if re-baselined: update the compat ESM ceiling pin at :1940-1941 (and only that ceiling) line-neutral within the exact 2,069-line `maxLines` pin; keep counts :1925-1929, manifest prefix :1929, display-path prefix, public hash :1933-1935, report prefix :1936 and other ceilings unchanged |
| `docs/ARCHITECTURE.md` | Replace the compat scan sentence at :124-127 with the shared-leaf wording below; if compat bundle is re-baselined, append one measured sentence to the 0.11.1 bundle paragraph at :562-569 |
| Change evidence under `openspec/changes/compat-bounded-read-leaf/` | `red-run.md`, `gate-evidence.md`, and review/verification evidence created by the workers as required by `docs/agents/review.md` and `docs/agents/internal-seam-template.md` |

Exact `docs/ARCHITECTURE.md` replacement at :124-127:

> The compat `ignoreBadJsonFile` scan calls the same `readCappedText` leaf
> (`decoding: 'lossy'`, default one-BOM strip) and keeps its warning order,
> valid-file selection and pre-read total-cap rejection in `onSize` before
> reading a later file.

If the compat ESM bundle changes and the baseline is approved, append after
the `0.11.1 message-format-leaf and feature-layout-planner ...` sentence at
:562-569:

> The `compat-bounded-read-leaf` seam re-baselines only
> `dist/compat/cucumber-html-reporter.js` to `<measured> B` (ceiling
> `<measured ceiling> B`), leaving `dist/cli.js` 517,728 B, `dist/index.js`
> 441,660 B, compat CJS 300 B, declaration manifest `49016604…`, public
> declaration hashes and report SHA `eba3e404…` unchanged.

(with the measured integers, not placeholders).

Forbidden in this change: `src/sidecar.ts`, `src/input/load.ts`,
`src/history.ts`, `src/baseline.ts`, `src/compat/cucumber-html-reporter.ts`,
`src/compat/cucumber-html-reporter.cts`, `src/index.ts`, `package.json`,
`package-lock.json`, `scripts/**`, `knip.json`, `.oxlintrc.json`,
`openspec/specs/**`, `src/**` other than `src/compat/options.ts`, `test/**`
other than the three named test files/parity fixture above, `docs/BACKLOG.md`,
`docs/CHANGELOG.md`, `README.md`, `DESIGN.md`, `llms.txt`, `docs/COMPATIBILITY.md`,
`docs/LIMITATIONS.md`, every other doc, every fixture/golden other than the
approved `test/fixtures/build/parity.json` re-record, and any new root file or
dependency. The approved test edits are exactly the files in the table above.

## Bundle expectation and budget (decision point)

The internal-seam template's per-bundle rule applies: measure
`dist/index.js`, `dist/cli.js` and
`dist/compat/cucumber-html-reporter.js` before and after; ±500 B is a
diagnostic trigger (diagnose and record, run PCA), and a delta above 2 % for any
bundle is a hard stop.

Measured today: `dist/cli.js` 517,728 B (ceiling 528,082 B), `dist/index.js`
441,660 B (ceiling 450,493 B), `dist/compat/cucumber-html-reporter.js` 18,761 B
(ceiling 19,136 B, i.e. floor(18,761 × 1.02) = +375 B), and
`dist/compat/cucumber-html-reporter.cjs` 300 B (ceiling 306 B).

- `dist/cli.js`, `dist/index.js` and the compat CJS wrapper are expected
  byte-identical because `src/compat/options.ts` is imported only by the compat
  ESM entry and `src/sidecar.ts` is unchanged. Any delta in those three is
  unexpected → stop and diagnose.
- `dist/compat/cucumber-html-reporter.js` currently carries its own scan loop
  and tree-shakes `readCappedText` out (verified in the built bundle: no
  `readCappedText`; the loop is about 1.0 KB of the bundle). After the change it
  carries the shared leaf instead of its private loop; a static slice
  comparison of the built bundle suggests the replacement plus shared leaf can
  grow this bundle by roughly 0.8–1.1 KB (about 4–6 %), which would exceed the
  existing ceiling by more than the 2 % rule. The exact delta MUST be measured
  after `npm run build`; do not assume it fits.

Decision required before implementation (record in `gate-evidence.md` before
building past the Red/Green step):

- If the measured compat ESM delta is zero or fits within the existing +2 %
  ceiling and pin rules, proceed; if it is nonzero within +2 %, re-record per
  the approved policy below and keep the standard ±2 % ceiling (diagnose and
  run PCA if the delta leaves ±500 B).
- If the measured compat ESM delta exceeds +2 % (top of the existing 19,136 B
  ceiling), stop before committing and ask the user/coordinator explicitly:
  - **Option A (requested exception):** approve a one-time compat bundle
    ceiling re-baseline through the approved `npm run parity:update` path with
    the measured old→new delta and PCA diagnosis recorded; the new baseline
    gets its own `floor(measured × 1.02)` ceiling, and only the compat pins in
    the scope table change. This is the user's build-budget decision, not an
    implicit change approval.
  - **Option B (keep the hard stop):** do not ship the refactor; return to the
    user for a smaller design (for example a narrower shared reader/decode
    surface) or defer B-107. Do not weaken the parity test or raise a ceiling
    by hand.

The parity re-record policy (only when the measured compat bundle changes and
is approved under the rule above): record pre-update facts in
`gate-evidence.md` (baseline label, counts 92/108/85, manifest
`49016604…`, public hashes, report SHA `eba3e404…`, four bundle
`preChangeBytes`/`ceilingBytes` pairs, current `dist/sidecar.d.ts` and
`dist/compat/options.d.ts` hashes); run `npm run build` and
`npm run package:check`; update through npm only (never the script directly on
Windows) with:

`npm run parity:update -- "--baseline=compat-bounded-read-leaf over 0.11.1 release on feature-layout-planner over message-format-leaf over 0.11.0 release on email-default-wrap over tagged-pdf over pdf-os-sandbox over pdf-size-warning over pdf-footer-text over pdf-paper custom paper on 0.10.0 release on 0.9.0 baseline 2b57000"`

(use the exact landed label spelling `pdf-os-sandbox` from the current fixture;
preserve the `0.9.0`/`2b57000` lineage tokens). Inspect the fixture diff:
confirm public hashes/report SHA/declarations/counts/other bundles are
unchanged and only the baseline label and compat ESM bundle pair moved. If
anything else moves, stop and revert the fixture re-record. Update the pins
enumerated in the scope table; keep `test/report/display-uri-hardening-s9.test.ts`
at exactly 2,069 lines. Never delete/skip/loosen an assertion.

## Acceptance criteria

- **AC1 — One bounded-read seam, compat loop deleted.** `src/compat/options.ts`
  imports `readCappedText` from `../sidecar.js`; it declares no import from
  `node:fs` or `node:fs/promises`, contains no `O_NONBLOCK`, `Buffer.alloc`,
  `handle.stat`, `handle.read` or `handle.close`, and still imports
  `addInputBytes, MAX_TOTAL_INPUT_BYTES` from `../input/load.js`. All four
  bounded text readers — `src/baseline.ts`, `src/history.ts`,
  `src/input/load.ts` and `src/compat/options.ts` — call `readCappedText` from
  `src/sidecar.ts`. `src/sidecar.ts` is byte-unchanged. `stripBom` and every
  other `src/compat/options.ts` export/signature stays unchanged. Proof:
  structural pin in `test/baseline/sidecar-reader.test.ts` (fails on the
  pre-change tree: compat/options imports fs `open`/`constants` and the loop
  symbols) plus `git diff` review; `src/compat/options.ts` lands at ~205-215
  lines, below the 600-line soft budget.
- **AC2 — Compat scan behavior, warnings, order, caps and selection
  preserved.** Every existing compat assertion passes unmodified; added edge
  tests pin the decision table below. Proof: `test/compat/compat*.test.ts`
  suites green plus new tests:
  - per-file outcomes: valid feature array (plain and single-BOM) accepted in
    scan order; malformed JSON, empty file and double-BOM parse failures warn
    `skipped invalid JSON file <file>: <JSON.parse message>`; non-array or
    non-feature entries warn with `not a feature array`; non-regular opened
    handle warns with `not a regular file` and performs zero reads; open
    failure (ENOENT), `stat` failure and `read` failure warn with the raw error
    message and continue; oversized descriptor (> 100 MB) warns exactly
    `skipped oversized JSON file <file>: over 100 MB` with zero reads and no
    total-byte increment; all-invalid candidates throw
    `No valid JSON reports in <jsonDir>.` after their warnings;
  - ordering: warnings follow the candidate order from `collectReportFiles`;
    valid files keep candidate order; earlier warnings survive a later fatal
    total-cap error;
  - caps: `handle.stat()` happens once before read; per-file `size > cap`
    rejects before read; exact cap boundary uses the shared `>` check
    (already pinned for the leaf by `test/input/input-handle-read-s23.test.ts:367-391`);
    cumulative `totalBytes + size > 100 MB` throws the exact
    `Inputs exceed 100 MB in total. Split the run into smaller inputs or reduce
    the attachment payload.` error from `onSize` before the later file reads,
    closes every opened handle (including the capped handle), and keeps
    `totalBytes` incremented for a content-invalid earlier file;
  - decoding/BOM: lossy decode turns an in-string invalid byte into U+FFFD and
    still accepts the feature array; exactly one leading BOM is stripped
    (double BOM fails parse); `readCappedText` still gets `decoding: 'lossy'`
    and default BOM strip;
  - read dynamics/handles: short/chunked `handle.read()` calls accumulate to
    descriptor size; content beyond the descriptor size is not read; `close`
    runs once on success, parse failure, reject and thrown `onSize`; close
    errors stay suppressed; every existing tracked-open expectation
    (`open` once per candidate, no `readFile`, no top-level `stat`) stays
    green. Where a boundary needs a synthetic huge descriptor, use
    `fakeHandle`/sparse files as the existing tests do, not real 100 MB
    payloads.
- **AC3 — Zero observable byte change.** All report characterization hashes
  (9 fixtures + 10 option rows + Trends), both goldens, report parity SHA
  `eba3e40494b60c50c1ff557daa2191e91156ba9d7ebe24810582d946563b79a3`,
  summary/CI/email/history/manifest/index/capabilities/help/version bytes,
  `CLIENT_SCRIPT` (17,487 B / `fb906f80…`), `BASELINE_SCRIPT`, CSS and catalogs
  stay unchanged; compat `generate` HTML and merged `<output>.json` sidecar
  bytes and warnings stay identical for the same input fixtures; generated
  `src/render/client-bundle.ts`, `src/render/styles.ts` and
  `src/i18n/catalogs.ts` stay byte-identical after `npm run assets`; no fixture
  or golden is regenerated except the approved compatibility parity fixture
  re-record. Proof: full unit suite, pinned hashes/goldens, assets check and
  browser gate.
- **AC4 — Package declarations unchanged; bundle/baseline contract honest.**
  `npm run package:check` is green; dist entries stay 92, tarball entries 108,
  declarations 85 (84 `.d.ts` + 1 `.d.cts`), non-map dist 89; declaration
  manifest stays
  `49016604ba7fdfa438a013b93113b16d9ad58c910f2b1b36fcfa94382e6fe684`;
  public declaration hashes stay `1a222efa…` / `cfc76693…` / `eaf9f492…`;
  `dist/sidecar.d.ts` stays `be49e78d…` and `dist/compat/options.d.ts` stays
  `44dc2263…`. All four JS bundles are measured pre/post; `cli.js`, `index.js`
  and compat CJS are expected byte-identical and any delta there stops the
  change; the compat ESM delta is diagnosed and recorded (±500 B diagnostic,
  >2 % hard stop unless the explicitly approved exception in "Bundle
  expectation and budget" is recorded in `gate-evidence.md`); if re-baselined
  through the approved npm path, only the compat bundle pair and baseline
  label change and the pins in the scope table match measured values. Never
  claim old ceilings apply unconditionally.
- **AC5 — Docs current and boundaries held.** The exact `docs/ARCHITECTURE.md`
  compat-scan sentence names `readCappedText` as the shared leaf and keeps the
  warning-order/valid-selection/pre-read-total-cap statement; if the compat
  baseline is re-recorded, the measured bundle sentence is added to the 0.11.1
  parity paragraph. No README, changelog, package, spec, `docs/BACKLOG.md`,
  `DESIGN.md` or other doc edit occurs. Compat merge logic, `src/sidecar.ts`,
  load/history/baseline and the public options interface are untouched. No new
  dependency, module, root allowlist entry, option or suppression directive.
  The DROP-IN no-host-row exception is accepted and recorded in
  `gate-evidence.md` (or the relevant/full five-row host matrix is run if
  revoked). Proof: diff file list against the scope table, docs tests and
  `gate-evidence.md`.
- **AC6 — Gate green and tests not weakened.** `npm run hygiene`,
  `npm run check` (typecheck both projects, lint at zero warnings, knip, format
  check, build, coverage at existing thresholds with no new suppression),
  `npm run test:e2e` on Chromium, Firefox and WebKit and
  `npm run package:check` are green in the explicit final full-gate task after
  any docs/pin updates and fixer pass; commit only after that gate. No existing
  assertion is deleted, skipped or loosened; the only test edits are the two
  named test files (structural pin extension + edge tests) and the approved
  parity pins/ fixture when a compat re-baseline is approved. `test/report/
  display-uri-hardening-s9.test.ts` stays exactly 2,069 lines if edited.
- **AC7 — Evidence, Red state and validation recorded.** `red-run.md` records
  the pre-change structural failure (compat scan still imports fs handle code
  and does not import `readCappedText`) and baseline behavior probes for the
  edge table; `gate-evidence.md` records PIR/DXR verdicts, the `skip_specs`
  decision, the bundle delta/decision (including any explicit user exception),
  parity re-record facts/diff, DROP-IN disposition, coverage and the final
  four-command gate outputs. `openspec validate compat-bounded-read-leaf
  --strict --no-interactive` passes on the change folder. No worker closes,
  archives or publishes; B-107 remains for coordinator archival.

## Proof and verification plan

1. **Red (`openspec/changes/compat-bounded-read-leaf/red-run.md`):** before
   production edits, run the existing compat/baseline/input handle suites and
   record the baseline behavior probes (current warning strings/order, total
   cap pre-read, lossy/BOM acceptance, all-invalid error) and current bundle
   sizes/parity facts. Extend `test/baseline/sidecar-reader.test.ts` with the
   four-caller seam pin and the compat/options absence assertions, and add the
   edge tests above. On the pre-change tree the structural pin fails (no
   `../sidecar.js` import; `node:fs`/`node:fs/promises` present; loop symbols
   present); record the failure. The behavior edge rows characterize existing
   behavior and must pass pre-change; if any fails, stop and report a
   pre-existing behavior gap instead of changing behavior.
2. **Green/refactor:** replace the compat loop with the `readCappedText` call as
   specified, keeping `src/sidecar.ts` and merge logic untouched; run
   `vitest run test/compat test/baseline/sidecar-reader.test.ts test/input/input-handle-read-s23.test.ts`
   and confirm every old and new test is green without weakening assertions;
   inspect `git diff` to confirm only `src/compat/options.ts` changed in
   production source and line count is ~205-215. Do not commit yet.
3. **Record pre-update facts, build and package check:** record pre-update
   parity facts in `gate-evidence.md`, run `npm run build` and
   `npm run package:check`, compare all four bundle sizes and declarations with
   the recorded pre-change values; apply the bundle decision policy above
   (stop and ask if compat >2 % without approval; never touch ceilings by hand).
4. **Parity re-record and pins (if compat bundle shifted):** follow the
   approved npm path and inspect the fixture diff; update only the baseline
   token/expected compat bytes/comment in `test/tooling/build-parity.test.ts`
   and the compat ceiling in `test/report/display-uri-hardening-s9.test.ts`
   line-neutral at exactly 2,069 lines; keep all other pins unchanged and
   record the diff/deltas/hashes in `gate-evidence.md`.
5. **Docs (AC5):** apply the exact `docs/ARCHITECTURE.md` replacement and, if
   re-baselined, the measured parity sentence; confirm no other docs changed.
6. **Pre-review byte/coverage/browser gate:** run `npm run hygiene`,
   `npm run assets` (confirm generated modules byte-identical), `npm run check`
   (confirm characterization 21 pins, goldens, report SHA, summary/CI/email/
   history/manifest/capabilities/help/version, client/CSS/catalog pins
   unchanged and coverage thresholds met), and `npm run test:e2e` on all three
   engines; record outputs, coverage and the accepted DROP-IN no-host-row
   reason (all observable bytes identical; the compat scan read mechanics move
   to the shared leaf with identical warnings/order/caps/output; fallback full
   five-row host matrix if revoked). Optionally `npm run package:check`.
7. **Final full gate and commit:** after docs/pins and any fixer pass, run
   `npm run hygiene`, `npm run check`, `npm run test:e2e`,
   `npm run package:check` in the foreground plus
   `openspec validate compat-bounded-read-leaf --strict --no-interactive`;
   record all results in `gate-evidence.md`; commit only after green, with
   explicit path staging, a conventional prefix referencing B-107/change and no
   Co-authored-by trailer. If any fixer changes files, repeat the full gate.

## Test design (ISTQB-inspired edge cases)

Equivalence classes and boundaries for one candidate in the compat scan:

| Class / boundary | Input | Expected outcome |
| --- | --- | --- |
| valid feature array | ASCII or one leading BOM `[feature]` | accepted, added to `valid` in order, no warning |
| malformed JSON | `{not json`, empty file, double BOM after one strip | `skipped invalid JSON file <file>: <JSON.parse message>`; no valid entry |
| JSON shape | `[1,2,3]` or non-feature objects | `skipped invalid JSON file <file>: not a feature array` |
| non-regular descriptor | directory/FIFO/symlink-to-directory or fake `isFile() === false` | `skipped invalid JSON file <file>: not a regular file`; zero reads; closed |
| I/O error at open/stat/read | ENOENT on open, throwing `stat`, throwing `read` | one `skipped invalid JSON file <file>: <raw message>`; closed; later files continue |
| per-file size boundary | size ≤ 100 MB (including exact cap) | sent to `onSize`/read; exact cap allowed (leaf proves `>` boundary at `input-handle-read-s23:367-391`) |
| per-file over cap | descriptor size > 100 MB (sparse or fake) | exact `skipped oversized JSON file <file>: over 100 MB`; zero reads; total unchanged; closed |
| cumulative total cap | earlier sizes sum plus next size > 100 MB | fatal exact 100 MB error from `onSize` before next read; all handles closed; earlier warnings retained; total not rolled back on earlier parse failure |
| read dynamics | short reads (5-byte chunks); content larger than descriptor size | accumulate to descriptor size, never beyond; accepted if valid; closed once |
| decode/BOM | invalid UTF-8 byte inside JSON string; exactly one vs two BOMs | lossy U+FFFD accepted; one BOM stripped; two BOMs fail parse with warning |
| aggregate | no valid candidates after warnings | `No valid JSON reports in <jsonDir>.` |
| handle cleanup | close throws; reject/parse failure; thrown `onSize` | one close attempt per opened handle; close error suppressed; handle not leaked |

Existing tests already cover the main valid/BOM/malformed/non-feature/oversize,
open-failure, non-regular, pre-read total cap and warning-order/output rows;
the add task fills the remaining `stat`/`read` failure, short-read, growth,
lossy, double-BOM, all-invalid and cleanup rows so the shared-leaf switch
cannot silently alter any class.

## Hard parts and risks

- **Compat bundle budget (primary risk).** The compat ESM bundle is small
  (18,761 B) and currently carries only its own loop; adding the shared leaf
  may grow it by roughly 0.8–1.1 KB (~4–6 %), above its 375 B (+2 %) ceiling.
  This is a build-budget decision, not a behavior risk. Mitigation: measure
  after build, record the exact delta and diagnose line-by-line, run PCA if
  the delta leaves ±500 B, and stop for explicit user approval (Option A/B in
  "Bundle expectation and budget") before committing or touching parity pins.
  Never hide growth by weakening tests or hand-raising ceilings.
- **Warning/error mapping across the leaf boundary.** The leaf separates
  policy (`reject`) from raw I/O errors; the compat scan must keep the three
  warning formats, the oversized warning (not `bad`) and the fatal total-cap
  throw distinct. Mitigation: explicit responsibility split in the target
  shape, exact-warning existing tests and new stat/read/cleanup tests; the
  `capped` marker rethrows the exact `addInputBytes` error.
- **Pre-read total cap timing.** `onSize` must update/throw before the leaf
  reads content; moving the check after `readCappedText` returns would read a
  later file before rejecting. Mitigation: existing test at
  `compat-ignore-bad-handle-s23.test.ts:419-453` asserts exactly one read and
  one unread handle, and it remains unmodified.
- **No declaration/byte drift.** `src/sidecar.ts` must stay byte-identical;
  editing its code or comments changes `dist/cli.js`/`dist/index.js` bundle
  bytes and possibly `dist/sidecar.d.ts`. `src/compat/options.ts` runtime
  import must not leak into `dist/compat/options.d.ts`. Mitigation: scope
  table/forbidden list, declaration-manifest/public-hash checks, exact
  `package:check`/parity diffs.
- **Tests retaining full behavior.** The existing compat handle suite mocks
  `node:fs/promises`; after the refactor the mocked `open` is called by
  `sidecar.ts`, not `options.ts`, but the module mock covers both. Verify the
  existing assertions (open once, no readFile, no top-level stat, close once,
  zero read on cap) stay green unchanged; do not move or fake internals in
  production code to satisfy tests.
- **DROP-IN decision.** The change edits the compatibility shim's read path.
  All observable bytes stay identical, so the coordinator can record the
  no-host-row exception; if not accepted, the fallback is the full five-row
  host matrix (the compat `ignoreBadJsonFile` read path is exercised by the
  shim story/group rows). Record the decision in `gate-evidence.md`.
- **Coverage and lint.** New branch paths (`reject` oversize vs other,
  `capped` rethrow vs bad) need test coverage so the existing thresholds stay
  green; `throw skipped` uses an Error instance, and no suppression directive
  may be added.

## Rollback

Single coherent change: one loop replacement in `src/compat/options.ts`, two
test additions, optional approved compat bundle parity pins/fixture, one doc
sentence. Revert the change commits; there is no schema, data, public API,
option, declaration, dependency or output migration. If the parity fixture was
re-recorded, it returns with the code revert; no report or user data is
touched. If the bundle-budget decision blocks implementation, no production
file has been committed and the working tree returns to the pre-change
baseline.

## ADRs and references

- ADR 0002 (one package, ESM, Node 22+) — unchanged package layout, exports and
  runtime floor; no new module.
- ADR 0004 (normalize to Messages) — the compat scan still selects valid legacy
  feature arrays for the unchanged merge/normalisation path; no renderer or
  normalisation change.
- `docs/agents/internal-seam-template.md` — `skip_specs`, ACs in this design,
  per-bundle expectation and ±500 B / >2 % stop rule.
- `openspec/specs/test-infrastructure/spec.md` "Keep all emitted declarations
  byte-identical" and "Prove build parity with tests and budgets" — approved
  `npm run parity:update` only after confirming public hashes and report SHA
  unchanged; parity tests pin each JS bundle within pre-change +2 %.
- `openspec/specs/compatibility/spec.md` "Skip bad files when asked" — the
  warning, oversized, non-feature and strict behavior this seam preserves.
- `CONTRIBUTING.md` — build-parity re-baseline needs lead approval; this
  change's approval covers only the measured compat update recorded in
  `gate-evidence.md`.
- Archived precedents: `2026-11-28-sidecar-reader` (shared leaf extraction with
  policy callers and structural pin), `2027-01-02-message-format-leaf` and
  `2027-01-02-feature-layout-planner` (byte-identity, parity pins, PIR/DXR,
  evidence and DROP-IN handling).

## Estimate

TDD-Red ≈ 1 h (structural pin + edge tests + Red evidence); implementer ≈ 1 h
(loop replacement + focused suites + diff check); parity/pins/docs/browser gate
≈ 1.5 h; review-fixer ≈ 1 h. About 4-5 h, two workers, no new dependency, no
new fixture file; an explicit bundle-budget decision may pause before parity
re-baseline.

## Stop conditions

- Any report, summary, CI, email, history, manifest, index, capabilities, help,
  version, client, CSS, catalog or compat output byte differs → stop; never
  re-pin here.
- Any compat warning text, warning order, valid-file selection, per-file
  oversized warning, pre-read total-cap timing/error, BOM stripping or lossy
  decode behavior changes → stop.
- The total-cap error is swallowed into a per-file warning, or a later file is
  read before the total-cap check → stop.
- `src/sidecar.ts`, `src/compat/cucumber-html-reporter.ts`, the merge path,
  `stripBom` export/behavior or another production file is touched → stop;
  `src/compat/options.ts` still imports `node:fs`/`node:fs/promises` or carries
  a private open/stat/read loop → stop.
- `dist/index.js`, `dist/cli.js` or compat CJS bundle size changes, a
  declaration path/hash/manifest/public hash or report SHA changes,
  `display-uri-hardening-s9.test.ts` leaves 2,069 lines, a dependency/export
  moves, or a new root allowlist entry/suppression is needed → stop/diagnose.
- `dist/compat/cucumber-html-reporter.js` delta exceeds 2 % without an explicit
  recorded user approval of the bundle exception, or the fixture diff contains
  any unexpected declaration/file/count/hash/option change → stop.
- Any existing assertion is deleted, skipped or loosened, or an unapproved
  test/fixture/golden is edited → stop.
- DROP-IN no-host-row exception is rejected and the required host matrix does
  not pass → stop.
- Any commit is attempted before the final full-gate task (and explicit
  bundle-budget decision if needed) is green → stop and run the gate first.
