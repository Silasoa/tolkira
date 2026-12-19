# Red run — B-056 large-report performance (renderer/writer slice)

Date: 2026-12-19
Host: Windows/PowerShell, Node v26.15.1
Scope: tasks.md section 2.1 (TDD-Red worker). No production code changed.

## Command

```bash
npx vitest run test/render-chunks.test.ts test/output-chunks.test.ts test/cli-execute.test.ts test/report-chunks-cli.test.ts test/report-surfaces.test.ts
```

Result: **45 failed | 40 passed | 1 skipped (86 tests, 5 files)**.

- `test/render-chunks.test.ts`: 11 failed, 2 passed
- `test/output-chunks.test.ts`: 15 failed, 0 passed, 1 skipped
- `test/cli-execute.test.ts`: 17 failed, 33 passed
- `test/report-chunks-cli.test.ts`: 2 failed, 0 passed
- `test/report-surfaces.test.ts`: 0 failed, 5 passed

The one skip is the POSIX-only `mode 0600` assertion; it runs on
Linux and macOS CI. The existing characterization, golden, incident-HTML,
stream, seam and size-diagnostic suites stay green:

```bash
npx vitest run test/render-characterization.test.ts test/render-golden.test.ts test/render-incident-html.test.ts test/stream.test.ts test/render-seam.test.ts test/size-diagnostics.test.ts
```

Result: **77 passed (6 files)**.

Post-correction verdict (2026-12-19, after the implementer and fixer pass):
**45 red tests green, 77 regression pins green** (the review pass also added
three writer hardening tests for short writes, zero progress and an undefined
failure).

## Lead decisions after implementation (2026-12-19)

Six Red-test defects were corrected minimally with lead approval; no
assertion was loosened, and the byte-identical golden/newline and the writer
error contract are preserved.

1. `test/render-chunks.test.ts`: the producer-order marker and final-chunk
   suffix expected `</body></html>`, but the pre-change document (golden and
   pinned hashes) ends `</body>\n</html>`. Changed the expected tail to
   `</body>\n</html>`; byte identity is still asserted in full by the option
   matrix and golden files.
2. `test/output-chunks.test.ts` (sync and async write tests): the assertions
   compared decoded UTF-8 file contents against JS strings containing lone
   surrogates. UTF-8 encodes lone surrogates as U+FFFD, so equality is
   impossible; the tests now compare the written bytes with
   `Buffer.from(chunks.join(''), 'utf8')` via `Buffer.equals`, keeping the
   exact-byte intent stronger than decoded-string equality.
3. `test/output-chunks.test.ts` ("exposes the temporary name pattern and
   keeps no temp file after cleanup"): the fake `open` handle never creates
   the temp file, so the real `rename` rejected with `ENOENT` while the test
   awaited success. The test now mocks the rename rejection explicitly and
   asserts the wrapped `EPERM` error, preserving the rename-error contract.
4. `test/report-chunks-cli.test.ts`: the static and localized CLI rows built
   argv without the matching `--static` / `--locale` flags while expecting
   those option-variant hashes. The rows now pass the flags that belong to
   the tested option variant.
5. `test/chunk-fixtures.ts`: removed the unnecessary `export` from
   `ChunkFixtureAttachment` so the knip dead-code gate stays green; the
   helper's shape and fixtures are unchanged.
6. `test/render-chunks.test.ts`: the one-feature producer row built the
   legacy JSON fixture through `loadedRunFor`, whose `parseFile` helper always
   uses the Messages NDJSON parser. It now builds the same one-feature run
   through `legacyEnvelopes('minimal.json', 'minimal')` and keeps the
   `features === 1` assertion; production parsers are untouched.

## Task 1.2 harness fast tests (lead-approved Red-test addition)

The blind reviews found that the benchmark harness contract had no fast tests.
With lead approval, `test/bench-compare.test.ts` was added as a Red-test
addition before extracting `scripts/bench-compare-contract.mjs` and keeping
`scripts/bench-compare.mjs` `main()` behind an `import.meta.url` guard. The
new tests cover argument/selection, Tolkira-only selection with no competitor
install/runner writes/version reads, deterministic fixture counts/hashes,
Windows/PowerShell host guard, host identity matching, baseline validation
(finite non-negative numbers and exact fixture counts; `--baseline` requires
both Tolkira tools selected, exit 2 before setup), whole-MiB target arithmetic
(230/336/340/543 MiB x 2^20) and evaluation, `--skip-browser` rejection with
`--baseline`, unknown `--only`, recursive `--out`, and `bench:report` is
asserted in `test/tooling-config.test.ts`. The file is red against the
pre-split harness (no importable contract helpers) and green after extraction
(16 tests).

## Failing tests and why they fail now

### `test/render-chunks.test.ts`

| Test | Why it fails |
| --- | --- |
| buffered chunk renderer > keeps all option variants byte-identical to the pinned pre-change bytes | `renderRunChunks` is not exported from `src/render/html.ts` yet (default/static/localized/baseline/history/Trends/attachments/empty and pairwise static+locale, baseline+history, static+attachments rows). |
| buffered chunk renderer > returns the internal chunk result shape and joins to generateReport bytes once | `generateReportChunksFromResolved` is not exported from `src/run.ts` yet. |
| buffered chunk renderer > carries appended history and Trends chunks in the internal result | `generateReportChunksFromResolved` is not exported from `src/run.ts` yet. |
| buffered chunk renderer > orders named chunk producers and emits one complete chunk per feature | `renderRunChunks` is not exported from `src/render/html.ts` yet. |
| buffered chunk renderer > covers run hooks, source strips and the skipped-attachment notice chunks | `renderRunChunks` / `generateReportChunksFromResolved` are not exported yet. |
| buffered chunk renderer > builds no full view, body or html strings on the chunk path | `renderRunChunks` is not exported yet. |
| buffered chunk renderer > streams the chunk sequence without calling the string view or document builders | `CucumberHtmlStream` still emits one joined HTML chunk (got 1 chunk, expected >1) and calls the string renderer/view path. |
| buffered chunk renderer > keeps report-size fixed point, marker and UTF-8 boundaries across chunks | `generateReportChunksFromResolved` is not exported yet (emoji/lone-surrogate/CRLF/script/marker fixture, static variant, chunk byte sum and applyReportSize round-trip). |
| buffered chunk renderer > matches applyReportSize at digit and MiB fixed-point boundaries | `generateReportChunksFromResolved` is not exported yet (100,000 byte and 1 MiB boundary sweeps). |
| buffered chunk renderer > keeps string report and generateReport bytes equal to the chunk sequence | `renderRunChunks` is not exported yet. |
| CSP helper and report meta > hashes exact inline script chunks in order, deduping and skipping non-JS types | `inlineScriptHashes` is not exported from `src/render/html.ts` yet (and currently takes an HTML string rather than the exact script chunks). |

Passing now (regression pins kept green): CSP meta bytes/order and static
`'none'`, and user script-like text escaping/CSP stability.

### `test/output-chunks.test.ts`

All 15 runnable tests fail with `TypeError: expected writeAtomicChunks to be
exported as a function` because `src/output.ts` has no `writeAtomicChunks` yet:

- writes sync chunks through a same-directory temp file and creates parents recursively
- writes async iterables in chunk order with exact UTF-8 bytes
- writes empty sync and async chunk sequences as an empty report
- serializes awaited writes and closes the handle before rename
- rethrows sync iterator errors untouched and suppresses close and cleanup errors
- rethrows async iterator errors untouched and cleans up after close
- wraps mkdir errors with the one-lined path, optional code and cause without opening
- wraps open errors and does not remove a temp file that was never opened
- wraps write errors, stops writing, closes before cleanup and keeps the previous report
- wraps close errors, still removes the temp file and does not rename
- wraps rename errors, keeps the previous report intact and cleans up temp
- wraps rename failures without a code using the existing message format
- removes the real temp file and keeps the directory target when rename fails on disk
- preserves the primary error when close and cleanup fail together
- exposes the temporary name pattern and keeps no temp file after cleanup

(1 skipped: `creates the report with mode 0600 on POSIX` on Windows.)

### `test/cli-execute.test.ts`

| Test | Why it fails |
| --- | --- |
| executePlan generate branch > passes only metadata when no optional value exists and writes chunks | Current executor still calls `generateReportFromResolved` + `writeAtomic`; the new path must call `generateReportChunksFromResolved` + `writeAtomicChunks`. |
| executePlan chunked report path > uses the chunk writer exactly for report present and PDF absent: report only | Current report-only path uses the joined string path, not `generateReportChunksFromResolved`/`writeAtomicChunks`. |
| ... report + email | Same. |
| ... report + history | Same. |
| ... report + ci markdown file | Same. |
| ... report + manifest | Same. |
| ... report + json | Same. |
| ... report + ci stdout | Same. |
| ... report + max-size | Same. |
| ... report + baseline | Same. |
| ... report + static, locale, title, metadata and accent | Same. |
| ... report + attachment roots | Same. |
| executePlan chunked report path > passes the full generate option object on the chunk path | Same; chunk generator is not called with the existing option object. |
| executePlan chunked report path > writes the report chunks first and keeps later side-output order | No `writeAtomicChunks` call; current path calls `writeAtomic` for the report. |
| executePlan chunked report path > uses the recorded chunk bytes for the size warning without joining html | Current path derives the size from joined HTML, so no 2.0 MB warning is printed for the chunk bytes result. |
| executePlan chunked report path > keeps chunk write failures wrapped once and skips all later outputs | Current path never calls the rejecting `writeAtomicChunks`, so the run exits 0 and writes later outputs. |
| executePlan chunked report path > keeps a chunk generation render error untouched and skips writes | Current path calls the successful string generator instead of the rejecting chunk generator, so the run exits 0. |

The `report + pdf` and `pdf only` rows pass today (they stay on the joined-string
path), as do all existing summary/failure/manifest tests.

### `test/report-chunks-cli.test.ts`

| Test | Why it fails |
| --- | --- |
| CLI chunk report bytes > keeps every option variant byte-identical to the pre-change report | `generateReportChunksFromResolved` is not exported from `src/run.ts` yet. |
| CLI chunk report bytes > keeps history and baseline+history CLI reports byte-identical to the string path | `generateReportChunksFromResolved` is not exported from `src/run.ts` yet. |

### `test/report-surfaces.test.ts`

All 5 pass today (summary JSON/CI/email/manifest/history bytes, `--help`/
`--version`/`--capabilities` bytes, runtime export list, runtime/peer
dependencies, and built `dist/index.d.ts` hash).
