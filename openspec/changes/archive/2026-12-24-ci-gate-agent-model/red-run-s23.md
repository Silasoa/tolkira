# TDD-Red record — S23 CodeQL security pass and test hygiene

Date: 2026-12-22
Scope: task 24.1 of `ci-gate-agent-model` (meta-issue #38).
No production code (`src/input/load.ts`, `src/compat/options.ts`,
`src/history.ts`, `src/path-identity.ts`, `scripts/*`), no golden HTML fixture
and no CodeQL API dismissal was changed in this Red slice.

## Test-side files changed

New helpers/tests:

- `test/fs-probes.ts` — shared sync/async fs capability probes
  (`symlinkSupported`, `directoryLinksSupported`, `tryFileSymlink`,
  `tryDirectorySymlink`), preserving the existing skip semantics.
- `test/fs-snapshot.ts` — one-handle snapshot helper
  (`open` -> `handle.stat()` + `handle.readFile()`, close in `finally`) for
  B-097 alerts #14–#23.
- `test/input-handle-read-s23.test.ts` — B-095 loader tests: read-only,
  non-blocking single-handle open, handle close on success/parse error/cap/
  non-regular, exact 100 MB cap accepted and +1 rejected, bounded growth
  after `fstat`, short-read accumulation, duplicate content, BOM, vanished
  resolved path error (no `stat`/`open` wording pinned), POSIX FIFO/device
  and symlink-swap guards, and CLI error prefixes. Uses real temp files plus
  cross-platform passthrough `node:fs/promises` mocks consistent with S7.
- `test/compat-ignore-bad-handle-s23.test.ts` — B-095 compat
  `ignoreBadJsonFile` tests: valid/BOM/malformed/non-feature/oversized files
  through handles with exact warning strings and scan order, open failure,
  non-regular handle without read, total-cap rejection before the second read
  with both handles closed, and warning order/generated output parity.
- `test/history-error-detail-s23.test.ts` — B-085 read I/O detail and
  reachable stored-schema write-peek I/O detail flattening via `oneLine`,
  preserving prefixes, no raw controls, ordinary messages unchanged and no
  target rewrite.
- `test/baseline-s4-script-scanner.test.ts` — B-097 alert #6 tests for the
  HTML-compliant linear script scanner (`</script >`, `</script foo>`,
  `</script/>`, `</SCRIPT>`, `</scriptx>` near-miss, quoted `>` start-tag
  attributes, `<script>` text in content, non-JS type skipping, many
  near-misses).

Existing test files changed:

- `test/bench-compare.test.ts` — B-096 tests: deterministic fixture
  bytes/hashes and rerun, POSIX mode `0600`, exclusive-create race (EEXIST)
  for `ensureFixtures`/`writeRunners`, stale hard-linked fixture/runner
  replacement without victim overwrite, guarded stale-symlink replacement,
  exported `serve` behavior with module `stat`/`readFile` mocked and asserted
  unused (opened handle used), and a stress script source probe for the
  removed `stat(output)` before the read.
- `test/baseline-reader.test.ts`, `test/sidecar-reader.test.ts`,
  `test/cli-output-scan.test.ts`, `test/compat.test.ts`,
  `test/cli-plan-paths.test.ts`, `test/logo-bounded-read-s7.test.ts` —
  B-087 probe copies hoisted to `test/fs-probes.ts`; skip guards unchanged.
- `test/path-identity.test.ts` — B-087 `makeFileLink` replaced by
  `tryFileSymlink`; B-090 zero-fs `isContained` test using a passthrough
  `vi.mock` for `node:fs`/`node:fs/promises` (no `vi.spyOn` on the ESM
  namespace), preserving and spying `realpathSync.native`; existing table
  rows intact.
- `test/cli-baseline.test.ts`, `test/cli-index.test.ts`,
  `test/compat-cjs.test.ts`, `test/history-revision-s6.test.ts`,
  `test/history.test.ts` — B-097 alerts #14–#23 refactored to
  `snapshotFile`; assertions (`mtime`, bytes, mode `0600`, bundle source
  pins) unchanged.
- `test/e2e/parity-metadata.spec.ts` — B-097 alert #34: conditional
  `fillStyle` assignment keeping the `#010203` fallback.
- `test/baseline-s4-helpers.ts` — B-097 alert #6 test-helper fix (allowed
  test-code change): replaced the regex with a linear HTML-compliant
  script/end-tag scanner preserving `scriptBlocks`/`javascriptScripts`
  outputs for generated reports. The new scanner tests were first observed
  RED against the old regex (4 failures listed below), then the helper fix
  made them green. Golden fixtures (`test/fixtures/render-golden/*.html`)
  were not touched; the 12 fixture alerts #24–#33/#35–#36 remain untouched.
  Dismissals were user-approved 2026-12-22 (recorded in `134f914` before this
  Red commit); dismissal API calls wait until the test-code fixes are verified
  post-push (no API calls in this Red slice).

## Command and result

Targeted Windows-host Red run over all 18 touched suites:

```text
npx vitest run test/input-handle-read-s23.test.ts test/compat-ignore-bad-handle-s23.test.ts test/history-error-detail-s23.test.ts test/baseline-s4-script-scanner.test.ts test/bench-compare.test.ts test/baseline-reader.test.ts test/sidecar-reader.test.ts test/path-identity.test.ts test/cli-output-scan.test.ts test/compat.test.ts test/cli-plan-paths.test.ts test/logo-bounded-read-s7.test.ts test/cli-baseline.test.ts test/cli-index.test.ts test/compat-cjs.test.ts test/history-revision-s6.test.ts test/history.test.ts test/history-window.test.ts --reporter=json --outputFile=.tmp/s23-red.json
```

Result: 18 files, 579 tests: **22 failed**, 505 passed, 52 skipped.
All 14 refactor/hygiene suites are green; the failures are the remaining new
Red tests listed below (the #6 scanner tests were 4 of the initial 26 failures
and are now green after the allowed test-helper fix). No flakes observed in
this run.

Additional baseline probe:
`node scripts/stress.mjs 100` passed at HEAD as a guard (`scenarios: 100`,
`steps: 300`, `elapsedMs: 116`, `htmlBytes: 236546`, `status: "passed"`).
The static serve probe is represented by the failing
`serve` export test until the implementer fixes/exports it.

## Failing tests (expected vs actual)

### B-095 loader — `test/input-handle-read-s23.test.ts` (9 failed, 2 passed, 3 skipped)

Expected: `loadResolvedInputs` opens each resolved file read-only/non-blocking
once, checks the handle with `stat`, performs a bounded handle read, closes
the handle on every path, preserves bytes/BOM/duplicates/cap/error prefixes,
and never calls path `readFile`/`stat`.

Actual: current `stat` + `readFile` path is used; `readFile` is called,
`open` is never used, sparse/fake-handle cases fail with path `stat`/`ENOENT`,
growth reads past the opened size (1300 vs 940 bytes), and handle-close
assertions cannot run.

- `opens a regular input once read-only and reads through the handle` —
  `readFile` called once instead of one opened handle.
- `closes the handle on a parse error and keeps the parser prefix` — parse
  error works (`Invalid JSON in ...`) but no opened handle/close is used
  (`readFile` still called).
- `rejects a non-regular opened handle with Unsupported input without reading`
  — got `ENOENT` from path `stat` instead of `Unsupported input`.
- `rejects one byte over the per-file cap from the handle without reading and
  closes it` — cap rejects, but via path `stat`; no handle opened/closed.
- `accepts exactly the 100 MB cap from the handle and reports its size` —
  got `ENOENT` from path `stat` on the fake-handle file.
- `bounds a handle that grows after fstat to the reported size` — read full
  1300 bytes instead of bounded 940 bytes.
- `accumulates short handle reads until the reported size` — got `ENOENT`
  from path `stat` on the fake-handle file.
- `keeps duplicate content deduplication and closes every handle` — dedupe
  works, but `readFile` called twice and no handles.
- `reads a BOM-prefixed input through the handle and counts its bytes` —
  behavior works, but `readFile` called instead of one handle.

Passing Red guards: vanished resolved path error keeps `ENOENT` and names
the resolved file without pinning `stat` vs `open`; CLI malformed/missing
input errors keep `tolkira: ` prefixes and write no output.

Skipped on Windows (POSIX-only): FIFO rejection without blocking, device node
rejection, symlink-swap-after-open handle read. These run on POSIX hosts.

### B-095 compat — `test/compat-ignore-bad-handle-s23.test.ts` (5 failed, 1 passed)

Expected: `ignoreBadJsonFile` scans each JSON file through one opened handle,
emits the existing warnings in scan order, skips oversized/non-regular/open
failures before reading, enforces the total cap before the second read, and
closes every handle.

Actual: current `stat` + `readFile` path is used; no handles are opened;
open-failure/non-regular hooks are bypassed; total-cap tracker sees zero
handles. Warning order/strings and generated output already match the
existing contract (the warning/output parity test passes).

- `scans valid, BOM, malformed, non-feature and oversized files through
  handles in order` — warnings/valid list match, but `readFile` called 4
  times and no handles opened.
- `warns with the skipped prefix on open failure and keeps the valid files` —
  mock open failure never reached; vanished file still selected as valid.
- `warns on a non-regular opened handle without reading it` — mock
  non-regular handle never reached; file still selected as valid.
- `reports the exact oversized warning without reading the huge handle` —
  warning exact, but no opened handle/close.
- `enforces the total cap before reading the second file and closes both
  handles` — cap error works, but tracker has 0 handles.

### B-085 history error detail — `test/history-error-detail-s23.test.ts` (2 failed, 3 passed)

Expected: `readError` and the reachable `storedSchema` write-peek I/O catch
apply `oneLine` to the detail, keeping prefixes and leaving ordinary messages
unchanged.

Actual: raw `\n` and `\u0007` from the I/O detail appear in both messages.

- `flattens the read error detail and keeps the prefix` — actual message
  contains raw newline/BEL in the detail.
- `flattens the stored-schema write-peek I/O detail and leaves the file
  untouched` — actual write-peek message contains raw newline/BEL in the
  detail; target remains untouched.

Passing Red guards: ordinary read error detail unchanged; ordinary write-peek
invalid-JSON validation message unchanged; real open/missing-file read still
returns `[]`.

### B-096 scripts — `test/bench-compare.test.ts` (6 failed, 21 passed, 2 skipped)

Expected: fixtures/runners use exclusive mode-`0600` creates replacing stale
links without touching victims; `serve` is testable/exported and serves
through one opened handle without module `stat`/`readFile`; stress reads the
output without a path `stat` before the read.

Actual: current `writeFile` follows hard links and overwrites victims; race
tests resolve instead of rejecting `EEXIST`; `serve` is not exported; stress
still calls `stat(output)`.

- `fails closed when a fixture target appears before exclusive creation` —
  resolved instead of rejecting `EEXIST`.
- `fails closed when a runner target appears before exclusive creation` —
  resolved instead of rejecting `EEXIST`.
- `replaces stale hard-linked fixtures without overwriting the victim` —
  victim was overwritten with fixture bytes.
- `replaces stale hard-linked runners without overwriting the victim` —
  victim was overwritten with runner bytes.
- `serves static files through opened handles with the existing headers and
  404 behavior` — `serve` export is `undefined`.
- `reads the stress output without a path stat before the read` — source
  still contains `stat(output)` and imports `stat`.

Passing guards: deterministic fixture bytes/hashes and rerun; POSIX mode test
and stale-symlink test skipped on this Windows host (2 skips; run on POSIX
hosts).

### B-097 #6 test helper — `test/baseline-s4-script-scanner.test.ts` (initial 4 failed, now 9 passed)

Pre-fix expected: the test-helper scanner recognizes HTML-compliant end tags
and quoted `>` inside start-tag attributes.

Pre-fix actual: old regex in `test/baseline-s4-helpers.ts` returned no blocks
for `</script >`, `</script foo>`, `</script/>` and truncated attributes at a
quoted `>`.

- `closes a script at an HTML-compliant space before > end tag` — expected
  one block, got `[]`.
- `closes a script at an HTML-compliant attribute before > end tag` — expected
  one block, got `[]`.
- `closes a script at an HTML-compliant slash before > end tag` — expected one
  block, got `[]`.
- `keeps quoted > characters inside start-tag attributes` — attributes
  truncated at `data-x="a` and content starts at `b">...`.

After the allowed test-helper fix, all 9 scanner tests pass, including guards
for uppercase `</SCRIPT>`, `</scriptx>` near-miss + later real end tag,
`<script>` text in content, JSON type skipping/document order, and linear
many-near-miss scan. The dependent baseline/render baseline suites
(`baseline-s4-edges`, `baseline-lists`, `render-baseline-filter`,
`render-baseline-lists`) were also run green (43 tests).

## Passing refactors and established guards

- B-086 reconciled: `test/history-window.test.ts:486-503` was verified intact
  and green (`accepts exactly 1,048,576 bytes and rejects one byte more`); it
  pins accepted exact `HISTORY_MAX_BYTES` (1,048,576) and +1 rejected. No
  duplicate row was added to `test/history.test.ts`.
- B-087: `baseline-reader`, `sidecar-reader`, `path-identity`,
  `cli-output-scan`, `compat`, `cli-plan-paths` and `logo-bounded-read-s7`
  now share `test/fs-probes.ts`; each suite's skip condition is preserved and
  all suites are green (Windows skips unchanged).
  Remaining out-of-scope probe copies (not hoisted; revisit trigger: the next
  change touching any listed file or adding another probe copy, then hoist into
  `test/fs-probes.ts` preserving skip guards):
  `test/playwright-attachment-roots.test.ts` (`makeFileLink`), plus inline
  junction/symlink try-catch copies in `test/input-resolve-scan.test.ts`,
  `test/cli-pdf.test.ts`, `test/cli-ci.test.ts`, `test/cli-email.test.ts`,
  `test/cli-history.test.ts`, `test/cli-index-paths.test.ts`,
  `test/cli-attachment-roots.test.ts` and `test/attachment-roots.test.ts`.
- B-090: `isContained` zero-fs test is green using passthrough module mocks
  (no ESM namespace `vi.spyOn`); `realpathSync.native` remains wired and
  verified for `samePath`; all path-identity table rows pass.
- B-097 #14–#23: snapshot refactors keep `mtime`, byte equality, mode `0600`
  and bundle source-pin assertions and are green across all five suites.
- B-097 #24–#33/#35–#36: golden HTML fixtures untouched; dismissals
  user-approved 2026-12-22 (recorded in `134f914` before this Red commit);
  dismissal API calls wait until the test-code fixes are verified post-push
  (no API calls in this Red slice).

## Intentional implementer handoff notes

- `test/bench-compare.test.ts` expects `serve` to be exported from
  `scripts/bench-compare.mjs` for the behavioral handle-based static server
  test; exporting it is a dev-script change only.
- The exclusive-create race tests expect the open-helper path
  (`open(..., 'wx', 0o600)`-style) so a target appearing between cleanup and
  create fails closed (`EEXIST`) instead of overwriting; hard-link and POSIX
  mode tests pin the same security contract.
- `test/input-resolve-scan.test.ts` mocks should be aligned to the handle
  behavior during implementation (existing `readFile`-not-called assertions
  remain valid for stat-only paths; the loader path now uses handles).
- Open-failure details may say `open` instead of `stat`; tests intentionally
  assert prefixes/cap/warnings and not raw Node syscall wording.
