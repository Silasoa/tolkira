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
| Adversarial `<!--`/`-->`/`<?xml`/nested XML/DOCTYPE/unterminated prefixes complete in bounded time and are not accepted bypass | `test/logo-svg-scanner-s7.test.ts`: 9-row hostile child table (repeated opener/closer pile, valid comments + trailing whitespace, nested XML declaration + comment pile, nested DOCTYPE + comment pile, repeated closers, repeated unclosed XML declarations, unterminated comment and DOCTYPE across prefix, 100 valid repeated comments); each asserts no 1,500 ms timeout, `outcome.ms < 250` and deterministic accept/reject; plus invalid nested pile row |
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
