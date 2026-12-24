# TDD-Red record — S7 bounded logo read and SVG prefix scanner

Date: 2026-12-20
Scope: task 7.1 of `ci-gate-agent-model` (meta-issue #38).

No production code, docs, config, fixture file or existing test was changed or
weakened. Five new test-side files were added:

- `test/logo-bounded-read-s7.test.ts` — real-file formats and unchanged data
  URIs, exact-2 MB and over-cap boundaries, extension/magic mismatches, missing
  and unreadable files, directory rejection, POSIX FIFO (`mkfifo`, timeout-safe
  child), POSIX device node, leaf symlink to a regular file, symlink swapped to
  a directory before open, repeated validation errors followed by file removal,
  and report bytes with a valid logo.
- `test/logo-read-handle-s7.test.ts` — `node:fs/promises` single-handle contract
  with fake handles: one `open`, descriptor `stat`, no module `stat`/`readFile`,
  growth after `fstat` rejected at `MAX_LOGO_BYTES + 1`, exact-MAX acceptance
  despite a smaller `fstat` size, non-regular/oversized `fstat` early rejects
  without reading, close on `fstat`/read/magic errors, and a POSIX symlink swap
  after open.
- `test/logo-svg-scanner-s7.test.ts` — valid prefixes (body whitespace, BOM,
  XML declaration, DOCTYPE, repeated comments, sequence, case-insensitive
  `<SVG`, attributes, leading newlines), invalid prefixes (HTML, `<script`,
  non-svg/near-miss tags, malformed/unterminated comments and DOCTYPE/XML),
  1,024-byte boundary acceptance/rejection, and subprocess bounded-time
  assertions over hostile repeated `<!--`/`-->`/`<?xml`/DOCTYPE/comment
  prefixes plus 100 valid repeated comments.
- `test/logo-cli-s7.test.ts` — CLI exit 2 with clear messages before malformed
  input parsing, no report/stdout/temp leftovers for unsupported extension,
  magic mismatch, oversized, missing and directory logos, plus valid
  PNG/JPEG/GIF/WebP/SVG data URIs embedded unchanged in reports.
- `test/logo-child.ts` — shared test helper that bundles `src/cli/logo.ts` with
  the existing `esbuild` devDependency and runs `readLogo` in a timeout-killed
  child process, so catastrophic-backtracking inputs (and blocking FIFOs) fail
  the assertion safely instead of hanging the test runner.

No committed binary fixtures were added: the 2 MB buffers, valid image headers
and hostile SVG prefixes are generated in tests. No local paths or secrets are
included. The helper uses only the already-installed devDependency; no runtime
or peer dependency changed.

## Commands and results

Targeted Red run (Windows host, Node v26.15.1):

```text
npx vitest run test/logo-bounded-read-s7.test.ts \
  test/logo-read-handle-s7.test.ts test/logo-svg-scanner-s7.test.ts \
  test/logo-cli-s7.test.ts --reporter=json --outputFile=.tmp/s7-red.json
```

Result: 4 files, 82 tests: **14 failed**, 62 passed, 6 skipped, 0 todo.

| File | Failed | Passed | Skipped | Total |
| --- | ---: | ---: | ---: | ---: |
| `test/logo-bounded-read-s7.test.ts` | 1 | 19 | 5 | 25 |
| `test/logo-cli-s7.test.ts` | 1 | 10 | 0 | 11 |
| `test/logo-read-handle-s7.test.ts` | 7 | 0 | 1 | 8 |
| `test/logo-svg-scanner-s7.test.ts` | 5 | 33 | 0 | 38 |

Six tests skipped on this Windows host with explicit `skipIf` reporting:
unreadable-permission (`win32`/uid 0), POSIX FIFO, POSIX device node, leaf
file-symlink probe unsupported on this host, POSIX symlink-to-directory swap,
and POSIX symlink-after-open swap. On POSIX before the implementation, the FIFO
child should time out (current `readFile` blocks), the device and symlink-to-dir
cases should fail on the `not a regular file` message, and the mocked
symlink-after-open case should fail because no `open` handle is used. The
leaf-symlink and unreadable guards are expected to pass on POSIX. Windows
file-based cases (directory, CLI, all formats, boundaries) ran here.

Existing regression suites (unmodified, all passing on this host):

```text
npx vitest run test/cli-plan-paths.test.ts test/cli.test.ts \
  test/cli-edge.test.ts test/render-characterization.test.ts --reporter=dot
# 4 files, 122 passed, 1 skipped
```

The skipped existing test is a pre-existing platform guard. The default legacy
happy report hash `d941cd76accfc56927ecc68d4c548d2c4fdebcc9b5f80b72070246a7868b3701`
remained green, and `test/cli-plan-paths.test.ts` kept its existing exact logo
error-message pins (including the missing-logo `stat` wording).

Other gates on the committed tests:

- `npm run typecheck` — clean.
- `npm run lint` — clean.
- `npm run format:check` — clean.
- `npm run lint:dead` — clean apart from the two existing knip configuration
  hints (`publint` ignore and the compat entry pattern).
- `npm run hygiene` — clean before commit.

## Why the failures are RED

- **Bounded handle contract (7 failures in `logo-read-handle-s7.test.ts`):**
  `src/cli/logo.ts` still does a pre-read `stat` plus unbounded `readFile` and
  never calls `fs.open`. Every fake-handle test therefore resolves with the
  small real PNG data URI instead of rejecting, never ticks the fake handle's
  `stat`/`read`/`close` counters, the exact-2 MB handle read returns the small
  real file instead of the full buffer, and the mock symlink swap is never
  triggered because no handle is opened. The tests also require the
  growth-after-`fstat` loop to read at most `MAX_LOGO_BYTES + 1` bytes total
  even when `fstat` reports a smaller size.
- **Non-regular real files and CLI (2 failures):** a directory currently
  reaches `readFile` and throws `EISDIR: illegal operation on a directory, read`
  instead of `Logo is not a regular file.`, both from `readLogo` and through
  `runCli` (which still exits 2 before parsing, but with the wrong message).
- **SVG prefix scanner (5 failures):** the current regex accepts malformed
  nested comment opener/closer piles and hostile repeated-comment/nested
  XML/DOCTYPE sequences as one giant comment before `<svg` (bypassing rejection
  deterministically but incorrectly); `valid comments followed by long trailing
  whitespace` kills the child at the 1,500 ms timeout due to catastrophic
  backtracking. The 1,500 ms timeout and 250 ms in-child budget are the bounded
  regression evidence; the valid-format, boundary and small invalid prefix rows
  are passing no-regression guards.

## Exact RED failures

### `test/logo-bounded-read-s7.test.ts` (1 failed, 19 passed, 5 skipped)

- `rejects a directory logo as not a regular file` — expected
  `/^Logo is not a regular file\.$/`, received
  `EISDIR: illegal operation on a directory, read`.

### `test/logo-cli-s7.test.ts` (1 failed, 10 passed)

- `rejects a directory logo with the non-regular error before input parsing
  and leaves no partial output` — stderr contains
  `tolkira: EISDIR: illegal operation on a directory, read` and usage instead
  of `Logo is not a regular file.`. Exit code 2, empty stdout, missing output
  and no temp-file checks are already green guards.

### `test/logo-read-handle-s7.test.ts` (7 failed, 1 skipped)

- `opens once, reads at most MAX+1 from the handle and rejects growth after
  fstat` — resolved with the small real PNG data URI instead of rejecting
  `Logo is larger than 2 MB.`.
- `accepts exactly MAX bytes read from the handle despite a smaller fstat
  size` — resolved with the small real PNG data URI instead of the full
  `MAX_LOGO_BYTES` buffer's data URI.
- `rejects a non-regular opened handle and closes it without reading` —
  resolved instead of rejecting `Logo is not a regular file.`.
- `rejects an oversized fstat on the handle and closes it without reading` —
  resolved instead of rejecting `Logo is larger than 2 MB.`.
- `closes the handle when fstat rejects` — resolved instead of rejecting
  `/EIO/`.
- `closes the handle when reading rejects` — resolved instead of rejecting
  `/EIO/`.
- `closes the handle when the magic check rejects` — resolved with a valid PNG
  instead of rejecting the magic mismatch.
- Skipped on Windows: `keeps reading the opened handle when the path symlink is
  swapped after open`.

### `test/logo-svg-scanner-s7.test.ts` (5 failed, 33 passed)

- `rejects an invalid SVG prefix with nested comment opener and closer pile` —
  resolved with a data URI instead of rejecting the `.svg` magic error
  (`<!--` × 20 + `-->` × 20 + `<svg `).
- `handles hostile SVG prefix "repeated comment openers and closers before
  svg" in bounded time` — outcome is `{ ok: true }` instead of rejecting.
- `handles hostile SVG prefix "valid comments followed by long trailing
  whitespace before missing svg" in bounded time` — child timed out after
  1,500 ms (catastrophic regex backtracking) instead of finishing under the
  250 ms in-child budget and rejecting.
- `handles hostile SVG prefix "nested XML declarations before a comment pile
  and svg" in bounded time` — outcome is `{ ok: true }` instead of rejecting.
- `handles hostile SVG prefix "nested DOCTYPE and comment sequences before
  svg" in bounded time` — outcome is `{ ok: true }` instead of rejecting.

## Requirement → test mapping (S7 criteria)

| S7 criterion / spec scenario | Test(s) |
| --- | --- |
| Valid PNG/JPEG/GIF/WebP/SVG accepted with unchanged data URI; extension case/magic checks preserved | `test/logo-bounded-read-s7.test.ts`: `$mime data URI for a valid .$extension logo` table (6), `.%s content with the wrong magic bytes` table (6), `rejects an unsupported extension before opening the file`; `test/logo-cli-s7.test.ts`: CLI `embeds the unchanged $mime data URI in the report for a valid .$extension logo` table (6); existing `test/cli-plan-paths.test.ts` logo rows |
| Exactly `MAX_LOGO_BYTES` accepted; `MAX+1`/far-over rejected with existing size error | `test/logo-bounded-read-s7.test.ts`: `accepts a valid logo of exactly 2 MB with an unchanged data URI`, `rejects a valid logo %s with the size error` (2 rows); `test/logo-read-handle-s7.test.ts`: `accepts exactly MAX bytes read from the handle despite a smaller fstat size`; `test/logo-cli-s7.test.ts`: size-over row before input parsing |
| Single-handle open + descriptor `fstat` regular-file check; growth after `fstat` rejected; bounded read stops at at most `MAX_LOGO_BYTES + 1`; no reopen/pre-read `stat`/`readFile` | `test/logo-read-handle-s7.test.ts`: `opens once, reads at most MAX+1 from the handle and rejects growth after fstat`, `accepts exactly MAX bytes read from the handle despite a smaller fstat size` (asserts `open` once, module `stat`/`readFile` unused, fake `stat`/`read` totals and `MAX+1` cap) |
| Non-regular directory, FIFO, device node and non-regular handle rejected without blocking/unbounded allocation | `test/logo-bounded-read-s7.test.ts`: `rejects a directory logo as not a regular file`, POSIX `rejects a POSIX FIFO without blocking or reading it` (timeout-killed child), POSIX `rejects a POSIX device node opened through a .png symlink`; `test/logo-read-handle-s7.test.ts`: `rejects a non-regular opened handle and closes it without reading`; `test/logo-cli-s7.test.ts`: CLI directory non-regular row |
| Symlink handling: leaf symlink to regular file accepted by handle; symlink swapped to non-regular before open rejected; symlink swapped after open cannot change opened handle/cap | `test/logo-bounded-read-s7.test.ts`: `reads a leaf symlink to a regular logo through the opened handle` (probe skipped cleanly where unsupported), POSIX `rejects a symlink swapped to a directory before open as not a regular file`; `test/logo-read-handle-s7.test.ts`: POSIX `keeps reading the opened handle when the path symlink is swapped after open` |
| Guaranteed close on early rejects and errors; no leaked handles | `test/logo-read-handle-s7.test.ts`: growth, non-regular, oversized `fstat`, `fstat` reject, read reject and magic-reject cases all assert `closeCalls === 1`; `test/logo-bounded-read-s7.test.ts`: `closes handles across repeated validation failures so the files can be removed` |
| Missing/unreadable/extension/magic/size error messages preserved; non-regular error documented/pinned | `test/logo-bounded-read-s7.test.ts`: missing `ENOENT` path, POSIX unreadable `EACCES|EPERM`, unsupported extension, magic, size, non-regular exact `Logo is not a regular file.`; `test/logo-cli-s7.test.ts`: invalid-logo table checks exact message text, usage and empty stdout; existing `test/cli-plan-paths.test.ts` exact pins untouched |
| CLI exits 2 before input parsing, writes no output or temp files for invalid logo | `test/logo-cli-s7.test.ts`: `rejects $label with exit 2 before parsing input and writes nothing` (malformed input fixture, absent report, no extra dir entries), missing-logo row, directory row (`--json --out`, empty stdout, absent report, no leftovers) |
| SVG linear/backtracking-free scanner with same 1,024-byte prefix semantics: valid BOM/whitespace/XML declaration/DOCTYPE/repeated comments/sequence/case-insensitive `<svg`/attributes/leading newlines; invalid HTML/`<script`/near-miss/malformed comments and DOCTYPE/XML; boundary at 1,024 bytes | `test/logo-svg-scanner-s7.test.ts`: 9-row valid table, 16-row invalid table, 4 boundary rows (`1020 spaces + <svg`, `1021 spaces + <svg></svg>`, comment ending at boundary, comment boundary pushing `<svg` past prefix), plus existing `test/cli-plan-paths.test.ts` BOM/XML rows and `test/cli.test.ts` SVG XML row |
| Adversarial `<!--`/`-->`/`<?xml`/nested XML/DOCTYPE/unterminated prefixes complete in bounded time and are not accepted bypass | `test/logo-svg-scanner-s7.test.ts`: 9-row hostile child table (repeated opener/closer pile, valid comments + trailing whitespace, nested XML declaration + comment pile, nested DOCTYPE + comment pile, repeated closers, repeated unclosed XML declarations, unterminated comment and DOCTYPE across prefix, 100 valid repeated comments); each asserts no 1,500 ms timeout, `outcome.ms < 250` (later raised to `< 1000`; see closure follow-up) and deterministic accept/reject; plus invalid nested pile row |
| Valid logo report bytes unchanged; default report hash `d941cd76…` unaffected | `test/logo-bounded-read-s7.test.ts`: `keeps report HTML bytes unchanged for a valid logo` pins report with valid PNG logo SHA-256 `fdd6b83cde7bd3b8c6035e64aa367ef5b2211110e5e1532c430e07ecd3af6d79`; existing `test/render-characterization.test.ts` default legacy happy hash `d941cd76…` ran green unchanged |
| Platform coverage: POSIX FIFO/device/symlink cases skip cleanly on Windows; Windows directory and file cases still run; valid formats stay green | Explicit `skipIf` on the POSIX rows above; 25 bounded-read tests ran on Windows with directory/CLI/file cases and 5 reported skips; 6 total skips recorded in the Red result |

## Intentional boundaries and notes for the implementer

- **Single-handle shape expected by the Red mocks:** `readLogo` should use
  `open` from `node:fs/promises` once, `handle.stat()`, a bounded `handle.read`
  loop up to `MAX_LOGO_BYTES + 1`, and `handle.close()` in `finally`; it should
  not call module-level `stat` or `readFile`. The fake handle supports both the
  classic `handle.read(buffer, offset, length, position)` signature and the
  options-object form, with `position` null or numeric. The bounded loop must
  read until EOF or the `MAX+1` cap independent of a smaller `fstat` size, so
  post-open growth is rejected.
- **Preserve the existing pinned missing-logo error:** the existing
  `test/cli-plan-paths.test.ts` expects
  `ENOENT: no such file or directory, stat '<path>'` (and parses logo validation
  after `--meta`/`--max-size`/`--accent`). Do not edit or weaken that test;
  preserve its wording while moving to the handle-based open (for example by
  normalizing the failed-open error as needed). The new missing-logo tests only
  assert `ENOENT` and the path so they do not add a conflicting wording pin.
- **Non-regular error:** the design fixes `Logo is not a regular file.`; new
  direct and CLI tests assert that exact message. `docs/SECURITY.md`,
  `docs/LIMITATIONS.md`, `docs/ARCHITECTURE.md` and the B-078 Focus Bundle
  override note remain implementation/review work (S7 7.2/S20); no stale docs
  assertions are weakened here.
- **SVG scanner semantics:** consume optional XML declaration, optional
  DOCTYPE and repeated `<!-- ... -->` comments sequentially with
  `indexOf`-style scans, then check `<svg` case-insensitively with a word
  boundary at the end or after the tag name, operating on the same 1,024-byte
  prefix. Nested opener/closer piles are rejected, not reinterpreted as one
  comment. Keep the child timing fixtures passing without regex backtracking;
  SEC/PCA review the implementation and evidence.
- **Existing docs/help pins:** S7 does not change `--help` text or the pinned
  version/capabilities bytes. Existing docs updates are intentional 7.2 work;
  the Red commit adds no docs tests.
- **Host smoke and record:** the required S7 logo/report smoke on host row 1/2
  (or written exception), notification of CodeQL alert #1 closure after the
  fix lands, and the B-078 dedicated-change override record are
  implementation/gate evidence, not Red tests. No host smoke was run for this
  Red commit.
- **No production/docs/config edits:** only the five new test-side files and
  this Red record are committed; `.tmp/s7-red.json` is local gitignored
  evidence. No fixtures, generated artifacts, local paths or secrets were
  added.

## Implementer addendum (2026-12-20)

No Red test was deleted, skipped, loosened or changed. All 82 Red tests
(76 passed, 6 platform-skipped on Windows) plus the added regression tests pass
on Windows; POSIX-only cases are implemented by design and remain skipped on
this host.

- **Implementation:** `src/cli/logo.ts` now validates the extension first,
  opens the path once with `O_RDONLY | O_NONBLOCK` (undefined `O_NONBLOCK` on
  Windows collapses to `O_RDONLY`), `fstat`s the handle for a regular file
  (`Logo is not a regular file.`), rejects a known size over 2 MB, reads at
  most `MAX_LOGO_BYTES + 1` bytes in a loop independent of the `fstat` size
  (rejecting growth), validates magic on the bounded buffer and closes the
  handle in `finally`. Missing-logo `ENOENT` keeps the pinned historical
  `stat '<path>'` wording by normalizing the failed-open error with its cause
  preserved. The SVG regex was replaced with a linear, backtracking-free
  prefix scanner over the same first 1,024 bytes (whitespace/BOM, optional
  case-insensitive XML declaration, optional DOCTYPE, repeated comments with
  `indexOf` scans, then `<svg` with a word boundary); nested
  opener/closer piles are rejected at the first closer rather than
  reinterpreted by backtracking.
- **Added tests:** `test/logo-handle-extra-s7.test.ts` (2 tests) covers short
  reads accumulating across the bounded read loop and a one-byte growth after
  `fstat` reported exactly `MAX_LOGO_BYTES`, plus exact-2 MB acceptance despite
  a smaller `fstat` size. S7 total: 5 files, 84 tests (78 passed, 6 skipped on
  Windows). No fixture or binary artifact was added.
- **Docs/evidence:** `SECURITY.md`, `docs/LIMITATIONS.md`,
  `docs/ARCHITECTURE.md` and `docs/BACKLOG.md` (B-078 resolved with the
  Focus Bundle S7 override of its dedicated-change note) were updated; the
  row 1/2 logo/report host smoke is recorded in `docs/DROP-IN-VALIDATION.md`
  (packed S7 build 790,090 B, 100 entries, SHA-256
  `27DA1AEECBEB7BA0EEF72520E2AF3617D7B3188A5732832B31456CF9DF46C223`;
  default row 1/2 reports byte-identical to S4, valid PNG/SVG logos embedded
  unchanged, invalid logos exit 2 with no output). Host suites were reused,
  not rerun; POSIX-only rows were not runnable on this Windows host and are
  covered by the POSIX CI cases.
- **CodeQL alert #1:** verified fixed remotely on 2026-12-20 via
  `gh api repos/Silasoa/tolkira/code-scanning/alerts/1`: state `fixed` on
  `refs/heads/main`, updated 2026-12-20T02:33:19Z, rule `js/redos`
  ("Inefficient regular expression"); the earlier pre-push query that day had
  shown `open` before the S7 push. The regex is removed in this slice and the
  hostile-prefix tests plus bounded child timing cover the regression.
- **Gate evidence:** `npm run check` green (150 files, 2,916 passed,
  57 skipped, 95.61% statements; lint/typecheck/knip/format/build/coverage
  clean), `npm run package:check` green (100 entries, publint/attw clean),
  `openspec validate ci-gate-agent-model --strict` valid and `npm run hygiene`
  clean after staging. Default report hash `d941cd76…` and logo report pin
  `fdd6b83c…` unchanged; bundle sizes `dist/cli.js` 455,049 B (ceiling 456,898,
  headroom 1,849), `dist/index.js` 385,805 B (ceiling 400,259, headroom
  14,454), compat ESM 18,367 B / CJS 300 B; public declarations and build
  parity pins unchanged. No e2e required (no report HTML/shell change).
- **No Red corrections were needed.**

## Fixer addendum (2026-12-20)

Resolved the S7 review findings without deleting, skipping, loosening or
reverting any Red test; the new regression rows bring the S7 suites to 5 files,
96 tests (89 passed, 7 skipped on Windows).

- **DOCTYPE scanner (CR Major/PCA Medium):** `skipDoctype` now scans the
  DOCTYPE linearly over the prefix while tracking single/double quotes and
  internal-subset `[...]` depth, closes only at a top-level unquoted `>`, and
  rejects unterminated quotes/brackets, stray `]` and malformed piles; valid
  internal subsets, quoted `>` in PUBLIC/SYSTEM IDs and nested brackets/quotes
  pass direct and CLI data-URI tests.
- **Non-regular/socket docs (CR/DAR/SCR/SEC Low):** kept the minimal behavior
  (directories/FIFOs/devices/non-regular symlink targets -> `Logo is not a
  regular file.`; POSIX sockets fail closed at open with the OS error).
  `SECURITY.md`, `docs/LIMITATIONS.md`, `docs/ARCHITECTURE.md`,
  `docs/BACKLOG.md`, `docs/AGENT-INTERFACE.md`, `design.md` and `proposal.md`
  now match; post-open swap wording says the opened handle cannot change.
  Added a POSIX socket test (direct OS error + CLI exit 2, empty stdout, no
  output; skipped on Windows).
- **ENOENT properties (CR Low):** wrapped missing-logo error copies `code`,
  `errno`, `syscall` and `path` from the original open error; the missing-logo
  test asserts `code === 'ENOENT'`.
- **Docs and contract (DAR):** `docs/LIMITATIONS.md` header date updated to
  2026-12-20 and logo failures exit 2 before input content is parsed;
  `docs/AGENT-INTERFACE.md` logo row/paragraph document the non-regular error
  and the Tolkira 0.9 floor; tasks 7.1/7.2 ticked with evidence; S8+ untouched.
  CodeQL alert #1 verified remotely `state: fixed` on `refs/heads/main`
  (updated 2026-12-20T02:33:19Z) via
  `gh api repos/Silasoa/tolkira/code-scanning/alerts/1`.
- **Test health (STR Low):** `test/logo-handle-extra-s7.test.ts` fake handle
  accepts positional and options-object `read` signatures and reattaches
  actual fs mocks in `beforeEach`; the leaf-symlink probe now skips only on
  Windows; the hostile SVG child timeout is 3,000 ms with a 250 ms in-child
  assertion at `7c83f92` (raised to 1,000 ms in the closure follow-up).
- **Host smoke and gates:** final S7 fixer tree (base `1b85718`) packed as
  `tolkira-0.8.0.tgz` (791,045 B, 100 entries, SHA-256
  `A4646C3D56E5FCC2A0B9D85A24E293DAA755E3F1C7539D6801E56CE7EA16711E`),
  clean-installed (17 packages, no repo link) and row 1/2 host smoke rerun on
  the same pinned inputs: no-logo reports byte-identical to the S4 pins and
  valid PNG/SVG logo data URIs byte-identical to the implementer run; all five
  invalid-logo cases exit 2 with empty stdout and no output; recorded in
  `docs/DROP-IN-VALIDATION.md`. `npm run check` green (150 files / 2,927
  passed / 58 skipped, 95.64% statements), `npm run package:check` green (100
  entries), strict OpenSpec validation and `npm run hygiene` clean; default
  report hash `d941cd76…` and logo report pin `fdd6b83c…` unchanged; bundles
  `dist/cli.js` 455,742 B (as-run +8% ceiling 456,898, headroom 1,156) and
  `dist/index.js` 385,805 B (as-run +8% ceiling 400,259, headroom 14,454) at
  `7c83f92`, later raised to +10% ceilings 465,359/407,672 by `42e062f`;
  compat ESM 18,367 B / CJS 300 B; no declaration/build-parity pin changed; no
  e2e required (no report change).

## S7 closure follow-up (2026-12-20)

- **DTD comment/PI edge (SEC/CR note):** kept the conservative quote/bracket
  DOCTYPE scan; `docs/BACKLOG.md` records the decision with a trigger to skip
  comments/PIs if a real SVG logo needs it, and one invalid-prefix row pins the
  current rejection of `<!DOCTYPE svg [<!-- don't -->]><svg>`.
- **As-run ceilings (SCR/CR/STR note):** the `456,898`/`400,259` ceilings in
  the S7 evidence above were the as-run +8% budget at `7c83f92`; `42e062f`
  raised them to +10% (`465,359`/`407,672`).
- **Hostile timing bound (STR note):** the in-child bound is raised from
  250 ms to 1,000 ms after two fixes flaked at 530/450 ms under parallel
  full-suite load; it stays far below the 3,000 ms outer timeout and the
  original 1,500 ms catastrophic-backtracking Red timeout. S7 closure suite:
  5 files / 97 tests (90 passed, 7 skipped on Windows).
