# Proposal

## Why

`src/baseline.ts` and `src/history.ts` each carry their own copy of the
security-sensitive sidecar read machinery. The repository-layout audit
(`docs/research/repo-layout-audit-2026-11.md` §1.5, §3.1, plan row b3)
records four duplicated functions — `excerpt` and `readBounded` exist in
both files (at HEAD `d6040f4`: `baseline.ts:77,93` and `history.ts:68,296`)
— plus two structurally identical open/stat/cap/BOM flows (`readText`,
`readSidecar`) that differ only in policy: cap size, cap message suffix,
decode strictness, missing-file meaning and error prefix. The audit's
2026-11-26 scope note already caught the two readers with different
UTF-8 policies; a fix to the bounded-read loop, the regular-file/TOCTOU
check or the BOM rule must today be made twice and can drift again.

The read path is also unevenly tested. The baseline reader has CLI-level
cases for a missing file, a directory, symlinks, the cap boundary, a BOM
and invalid UTF-8 (`test/baseline-reader.test.ts`); the history reader
has direct cases only for missing, over-cap and BOM
(`test/history.test.ts`) — a directory, a symlink and invalid UTF-8
through `readHistory` are unpinned (verified 2026-11-28 on this host:
a directory does reach the `not a regular file` check on Windows, and an
in-string invalid byte parses through the lossy decode).

This is the sidecar-reader step of the deferred B-057 set (audit plan row
b3). It is an internal refactor with **no externally visible change**:
every error message, both caps, both decoding policies, the missing-file
policies, the CLI behaviour and all output bytes stay identical. One
internal exception is recorded in `design.md`: baseline's bounded read
moves from the pre-open stat size to the handle-stat size — the same
number for every stable file, differing only in a grow-between-stats
race where the shared reader reads the full under-cap content instead of
truncating into `not valid JSON`.

No remote tracking issue is open for this slice; the tracker is the local
backlog row B-057 and the audit's plan row b3. If an issue is opened for
this work, one independent IR (Issue Review) runs before it is posted.

## What Changes

- Add `src/sidecar.ts`: one internal leaf exporting
  `readCappedText(file, options)` — the shared
  open/regular-file/cap/bounded-read/decode/BOM mechanics, with the two
  policies that genuinely differ (strict vs lossy decoding, and each
  sidecar's cap and over-cap reason) as explicit options. Error messages
  stay with the callers through a `reject` callback; raw I/O errors are
  thrown for the caller to wrap with its own prefix.
- `src/baseline.ts` and `src/history.ts` drop their `readBounded`,
  `decodeText`/inline-decode, open/stat/cap and BOM-strip code and call
  the leaf. The pre-open stat stays in `baseline.ts` (it is the source of
  the missing-file error text), and history's ENOENT-to-empty rule stays
  in `history.ts` at its `readSidecar` call site.
- Move the byte-identical `excerpt` helper to the shared `src/text.ts`
  export; both modules import it and drop their copies.
- Add `test/sidecar-reader.test.ts`: one shared contract test running the
  six hostile-read cases (missing file, directory, symlink, over-cap,
  BOM, invalid UTF-8) against both sidecars through their public readers,
  closing the three unpinned history cases, plus the structural red pin
  that the shared leaf exists and both modules import it.
- Update the `src/baseline` and `src/history` sections in
  `docs/ARCHITECTURE.md` to name the shared leaf (one sentence each).

Out of scope: any change to the caps (10,485,760 / 1,048,576 bytes), their
message texts, the decoding policies, the missing-file policies, the
validation and parsing rules, the write path (`writeHistory`, the prune
loop, the atomic write) or any error message; any CLI change — the change
is deliberately not bundled with one; the logo read (B-078 has its own
trigger); the input loader's validation-only re-parse (separate deferred
item); path identity (b4); the one ICU parser; the status vocabulary
(b1, done); the report view split (b2, done); B-081 and B-082; the
compat merged-JSON sidecar (a writer, not a capped reader); a version
bump, changelog entry, tag, stage or publish.

## Capabilities

No spec delta: the change is internal and byte-identical, `skip_specs` is
set, following the `2026-11-26-report-pipeline-seam`,
`2026-11-28-status-vocabulary` and `2026-11-28-report-view-split`
precedents for byte-identical internal seams. The acceptance criteria
are AC1-AC9 in `design.md` and are exercised by the tests named in
`tasks.md`.

## Impact

- Public API: unchanged. `src/index.ts` is untouched;
  `readHistory`/`writeHistory` and the `HISTORY_*` constants keep their
  signatures and homes; `BASELINE_MAX_BYTES` stays exported from
  `src/baseline.ts` for `src/capabilities.ts`; `dist/index.d.ts` must
  stay byte-identical.
- Output bytes: unchanged and proven — every existing byte suite
  (baseline, history, CLI, render characterisation and goldens) runs
  unmodified, and the new contract test pins today's read behaviour on
  both sidecars on the unmodified tree before any code moves.
- Bundle: `dist/index.js` and `dist/cli.js` change only by the collapsed
  duplicate declarations; the expected direction is a small decrease, the
  hard range |Δ| ≤ 500 B each is stated and measured in `design.md` (AC6)
  and recorded in `gate.md`.
- Package contents: the tarball gains exactly one internal declaration
  file, `dist/sidecar.d.ts` (97 → 98 entries).
- Test surface: one new test file (`test/sidecar-reader.test.ts`); no
  existing test is edited, deleted, skipped or loosened.
- Docs: two sentences in `docs/ARCHITECTURE.md`; `GLOSSARY.md` unchanged
  (sidecar is already a product term, the leaf is internal);
  `DESIGN.md` untouched (its Renderer modules list covers render only).
