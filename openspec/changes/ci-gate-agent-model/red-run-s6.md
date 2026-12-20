# TDD-Red record — S6 CI label alignment and history revision

Date: 2026-12-20
Scope: task 6.1 of `ci-gate-agent-model` (meta-issue #38).
No production code, docs, config, fixture file or existing test was changed or
weakened. Three new test-side files were added:

- `test/ci-labels-s6.test.ts` — `Test time` Markdown row, `scenarios with
  results` final lines for GitHub/Azure/generic across normal, single,
  skipped-only, all-status, all-unexecuted, hook-only failed, run-failed, empty
  and failed-empty runs; `--details` parity, caps/truncation, CLI stdout, the
  `--fail-on` interaction and the embedded `--index` body.
- `test/history-revision-s6.test.ts` — default history id/bytes pin, builder
  sanitisation/trim/strip/cap/omit rules and key order, revision hash/id effect,
  schema 1/2 reader/writer validation, old entries/unknown fields, astral
  boundaries, `generateReport({details:true, history})` and `buildHistoryRun`
  parity, CLI detail/plain/empty-revision history, `--details`+`--history`
  surface rules and CLI invalid-history rejection.
- `test/ci-history-s6-docs.test.ts` — `--help` surface note, `AGENT-INTERFACE.md`
  history revision schema/example/contract and `docs/CI.md` aligned labels and
  examples.

## Commands and results

Targeted Red run (Windows host):

```text
npx vitest run test/ci-labels-s6.test.ts test/history-revision-s6.test.ts \
  test/ci-history-s6-docs.test.ts --reporter=json --outputFile=.tmp/s6-red.json
```

Result: 3 files (7 suites), 52 tests: **46 failed**, 6 passed, 0 skipped.

| File | Failed | Passed | Total |
| --- | ---: | ---: | ---: |
| `test/ci-history-s6-docs.test.ts` | 3 | 0 | 3 |
| `test/ci-labels-s6.test.ts` | 6 | 0 | 6 |
| `test/history-revision-s6.test.ts` | 37 | 6 | 43 |

Passing guards: default history id/schema-1 bytes without details or revision;
builder omission of whitespace-only/controls-only/empty values; CLI omission of
a controls-only detail revision; and CLI rejection of `--out --history --details`
without a machine/CI surface. The omission/rejection guards pass today because
no revision is emitted or the S1 validator already rejects that surface; they
pin the S6 no-regression boundary.

Existing regression check (unmodified suites, unchanged default pins):

```text
npx vitest run test/ci.test.ts test/ci-generic.test.ts \
  test/ci-source-annotations.test.ts test/ci-s3-extra.test.ts \
  test/ci-s3-docs.test.ts test/ci-markdown-details.test.ts \
  test/ci-baseline.test.ts test/ci-baseline-lists.test.ts \
  test/history.test.ts test/cli-history.test.ts \
  test/cli-history-window.test.ts test/cli-details.test.ts \
  test/cli-gate.test.ts test/cli-ci.test.ts test/cli-index.test.ts \
  test/cli-index-paths.test.ts test/index-docs.test.ts \
  test/agent-interface-docs.test.ts test/capabilities.test.ts \
  test/gate-docs.test.ts test/baseline-docs.test.ts \
  test/cli-equivalence.test.ts --reporter=dot
# 22 files, 403 tests: 396 passed, 7 skipped

npx vitest run test/render-characterization.test.ts \
  test/summary-details.test.ts test/cli-history.test.ts \
  test/cli-details.test.ts --reporter=dot
# 4 files, 112 passed
```

Other gates:

- `npm run typecheck` — clean.
- `npm run lint` — clean.
- `npm run format:check` — clean.
- `npm run lint:dead` — clean (only the two existing knip configuration hints).
- `npm run hygiene` — clean before commit.

## Why the failures are RED

- **CI labels (6 failures):** `src/ci.ts` still renders the Markdown counts row
  as `Duration` and the GitHub/Azure/generic final count lines as
  `N scenarios:` / `0 executed scenarios`. Every new label assertion fails on
  the first expected `Test time` or `scenarios with results` string, including
  the CLI format loop and embedded index body.
- **History revision (37 failures):** `HistoryRun` has no `revision` field, the
  builder never derives one, and `readHistory`/`writeHistory` ignore it as an
  unknown field. Builder/sanitisation/parity/CLI tests see `undefined` instead
  of the expected revision; reader/writer rejection cases resolve instead of
  rejecting; key-order and schema round-trip tests see no `revision` key; CLI
  invalid-history tests exit 0 instead of 1.
- **Docs/help (3 failures):** `--help` lacks the `--details`+`--history`
  machine-surface note, `AGENT-INTERFACE.md` has no revision in the history
  schema/example/contract, and `docs/CI.md` still lacks `Test time` /
  `scenarios with results` and keeps the old generic summary example.
- No syntax, type, lint, format or missing-module failures: all failures are
  missing S6 behavior or missing documentation content.

## Exact RED failures

Grouped by file; observed in `.tmp/s6-red.json`.

### `test/ci-history-s6-docs.test.ts` (3 failed)

- `documents in --help that --details with --history requires a machine or CI
  surface` — normalized help output does not mention `--details` and `--history`
  together in the option/usage text.
- `documents history revisions, validation, derivation and the details surface
  in AGENT-INTERFACE.md` — the `## Run history` section contains no `revision`
  contract, example field or `--details` surface note.
- `documents aligned CI labels and examples in docs/CI.md` — the GitHub section
  lacks `scenarios with results`; Azure still says `0 executed scenarios`;
  generic still shows `2 scenarios:`; Markdown lacks `Test time`.

### `test/ci-labels-s6.test.ts` (6 failed)

- `uses Test time and never Duration in Markdown counts tables` — emitted row is
  `| Duration | 1234.5 ms |` instead of `| Test time | 1234.5 ms |`.
- `uses scenarios with results in GitHub final notices for every run state` —
  first notice is `::notice title=Tolkira::3 scenarios: ...` instead of
  `3 scenarios with results: ...`.
- `keeps GitHub labels identical with --details while preserving source
  properties and caps` — plain/detailed notices both still use `1 scenarios:`.
- `uses scenarios with results in Azure final sections for every run state` —
  final section is `##[section]Tolkira: 2 scenarios: ...` instead of
  `2 scenarios with results: ...`.
- `uses scenarios with results in generic summary lines for every run state` —
  final line is `tolkira: summary: 2 scenarios: ...` instead of
  `2 scenarios with results: ...`.
- `keeps aligned labels in CLI output, gate stdout and the embedded index body`
  — CLI `--ci markdown` still emits the `Duration` row (and later assertions
  expect the new provider labels and embedded index row).

### `test/history-revision-s6.test.ts` (37 failed, 6 passed)

- `derives revision only when present and changes the aggregate id only then` —
  `buildHistoryRun(detailsSummary('abc123'), ...)` has no `revision` property.
- Builder sanitisation rows (9 failed): `trims surrounding whitespace`,
  `strips ANSI CSI`, `strips an OSC sequence`, `strips C1 CSI sequences`,
  `strips bidi marks`, `strips C0 and C1 controls`, `strips tabs and line
  breaks`, `keeps exactly 200 code points`, `keeps exactly 200 astral code
  points` — each has `hasRevision(run) === false`. The three omission rows
  (`whitespace only`, `controls only`, `empty string`) pass as guards.
- `caps revision at 200 code points without splitting surrogates` —
  `overRevision` is `undefined`.
- `reads valid revision values, preserves old entries and ignores unknown
  fields` — parsed newer entry loses `revision` as an unknown field.
- Reader rejection rows (8 failed): `a number`, `null`, `a boolean`, `an
  object`, `an array`, `empty string`, `201 code points`, `201 astral code
  points` — `readHistory` resolves with the entry instead of rejecting.
- Writer rejection rows (8 failed): the same 8 invalid values —
  `writeHistory` resolves instead of rejecting and leaves the target changed.
- `writes valid revisions, keeps their field order and preserves schema 1/2` —
  written entry keys omit `revision`.
- `shares the entry builder between generateReport({details:true,history}) and
  buildHistoryRun` — generated history entry has no revision.
- `writes the sanitized revision through the CLI history sidecar, matching
  buildHistoryRun` — CLI details sidecar has no revision.
- `accepts --out --history --details with --json`, `--ci markdown`,
  `--manifest`, `--index` (4 failed) — accepted and write files, but the history
  entry has no revision.
- `rejects a history file with an empty string revision through the CLI` and
  `with an over-cap value revision` (2 failed) — CLI exits 0 instead of 1.
- Passing guards: `pins the default history id and bytes without details or
  revision`; builder omission rows; `omits revision through the CLI when the
  details summary sanitizes it to empty`; `rejects --out --history --details
  without a machine or CI surface before reads or writes`.

## Requirement → test mapping (S6 criteria)

| S6 criterion / spec scenario | Test(s) |
| --- | --- |
| Markdown counts row `Test time`, no `Duration` row, every run state and `--details` | `test/ci-labels-s6.test.ts`: `uses Test time and never Duration in Markdown counts tables`; CLI loop and `--index` body in `keeps aligned labels in CLI output...`; accepted `--ci markdown` combo in `test/history-revision-s6.test.ts` |
| GitHub final notice uses `scenarios with results` (normal, single, skipped-only, all-status, all-unexecuted with `0 scenarios with results`, hook-only failed, run-failed, empty/failed-empty `No scenarios` guard), `--details` parity, 50-error cap/omitted line unchanged | `test/ci-labels-s6.test.ts`: `uses scenarios with results in GitHub final notices for every run state`, `keeps GitHub labels identical with --details while preserving source properties and caps` |
| Azure final section uses `scenarios with results` (all states, `0 scenarios with results`, hook-only, run-failed, empty/failed-empty guard) and 50/20 caps unchanged | `test/ci-labels-s6.test.ts`: `uses scenarios with results in Azure final sections for every run state` |
| Generic `tolkira: summary:` line uses `scenarios with results` (single, skipped-only, all statuses, all-unexecuted, hook-only, run-failed, empty/failed-empty guard), 50/20 caps and 4,000/200 truncation unchanged | `test/ci-labels-s6.test.ts`: `uses scenarios with results in generic summary lines for every run state` |
| CLI provider stdout, `--fail-on` gate preserves stdout bytes/label and writes stderr gate line only; embedded index body carries updated `Test time`; S5 index body stays live-output-equivalent | `test/ci-labels-s6.test.ts`: `keeps aligned labels in CLI output, gate stdout and the embedded index body`; existing `test/cli-index.test.ts` / `test/index-docs.test.ts` verified green now |
| Shared builder derives optional sanitized `revision` only when details summary has it; trim/strip ANSI/OSC/C0/C1/bidi; omit whitespace-only/controls-only/empty; cap 200 code points with surrogate safety | `test/history-revision-s6.test.ts`: `derives revision only when present...`, 12-row `builder ...` table, `caps revision at 200 code points without splitting surrogates` |
| Deterministic placement/key order and aggregate hash includes revision only when present; default history id/bytes unchanged | `test/history-revision-s6.test.ts`: `pins the default history id and bytes...` (id `b22030ea...`, schema-1 bytes), `derives revision only...`, `writes valid revisions, keeps their field order...` |
| Reader/writer accept valid 1-200 code-point revision (including 200 astral), preserve it, support old entries without it, ignore unknown fields, keep schemas 1/2; reject non-string, `""`, over-cap with existing error path and no rewrite/partial file | `test/history-revision-s6.test.ts`: `reads valid revision values...`, 8-row reader rejection table, 8-row writer rejection table, `writes valid revisions...`, CLI invalid-history rows |
| `generateReport({details:true, history})` / `buildHistoryRun` parity; CLI plain history no revision and equal to 0.8.0 builder; CLI details history sanitized and matches builder; empty sanitized revision omitted through CLI | `test/history-revision-s6.test.ts`: `shares the entry builder...`, `writes the sanitized revision through the CLI...`, `omits revision through the CLI...` |
| `--out --history --details` exits 2 before reads/writes; accepted with `--json`, `--ci markdown`, `--manifest`, `--index` and writes revision through each surface | `test/history-revision-s6.test.ts`: `rejects --out --history --details without a machine or CI surface...`, 4-row `accepts --out --history --details with ...` table |
| Help note and `AGENT-INTERFACE.md` history schema/example/revision derivation/validation/surface docs; `docs/CI.md` aligned labels/examples | `test/ci-history-s6-docs.test.ts` (3 tests) |
| Default report hash `d941cd76…` and manifest/capabilities unaffected; no S7+ scope | Existing `test/render-characterization.test.ts` / `test/build-parity.test.ts` report hash `d941cd76...`; `test/summary-details.test.ts`; `test/capabilities.test.ts`; `test/cli-equivalence.test.ts` capabilities row; targeted suites above |

## Intentional re-pins and notes for the implementer

Existing tests/docs pins deliberately left untouched in Red; 6.2 must re-pin
only the listed copy/contract changes, never weaken assertions:

- **Old CI label pins to update intentionally:**
  - `test/ci.test.ts` (`0 executed scenarios`, Azure section lines 733/757/770/789/854,
    Markdown `Duration` row line 1049; the run-failed regex at line 391 stays a
    negative guard but may be re-pinned for clarity).
  - `test/ci-generic.test.ts` (every `tolkira: summary:` expectation using the
    old `N scenarios:` / `0 executed scenarios:` wording, including cap and CLI
    rows).
  - `test/ci-s3-extra.test.ts` lines 27, 94, 110.
  - `test/ci-source-annotations.test.ts` lines 100, 213, 260, 268, 304, 330,
    385, 401.
  - `test/cli-ci.test.ts` line 509 (Azure 6-scenario final section).
  - `test/cli-equivalence.test.ts` `--help` and bare-usage byte/SHA rows
    (currently 2701 bytes, `2e35aa45...`) change when the help note lands; the
    `--version` and `--capabilities` rows must stay unchanged.
- **History contract re-pin:** `test/history.test.ts` `ignores unknown fields
  inside schema version 1` currently injects `revision: 'abc123'` as an
  "unknown" field and expects it dropped. Once `revision` is documented and
  preserved, replace that fixture field with a genuinely unknown field (and
  keep/add a revision-preservation assertion); the new `history-revision-s6`
  tests already pin revision preservation and unknown-field ignoring.
- **S5 index-body/help re-verification:** `test/cli-index.test.ts`,
  `test/cli-index-paths.test.ts` and `test/index-docs.test.ts` pass now and
  compare index bodies against live `--ci markdown` output (label-resilient),
  so no test edit is expected; re-run them after 6.2. The new docs/help note
  must keep the pinned `--details`, `--baseline` and `--index` help lines and
  bottom sentence roles intact.
- **Build/declaration pins:** adding optional `revision?: string` to exported
  `HistoryRun` changes `dist/index.d.ts` and therefore
  `test/fixtures/build/parity.json` declaration manifest/public declaration
  hashes and `test/build-parity.test.ts` `EXPECTED_MANIFEST_SHA256` /
  `EXPECTED_PUBLIC_HASHES` intentionally after build; the report hash
  `d941cd76...` must remain unchanged. S5 bundle headroom is cli 4,667 B and
  index 15,250 B; watch the cli ceiling.
- **Markdown zero-executed body unchanged:** `test/ci-baseline.test.ts`,
  `test/ci-baseline-lists.test.ts` and `test/ci-markdown-details.test.ts` pin
  Markdown `0 executed scenarios; N unexecuted.`; S6 changes only the Markdown
  counts-row label `Test time` and the GitHub/Azure/generic final lines, so
  keep those tests green without re-pinning.
- **Docs tests:** `test/ci-history-s6-docs.test.ts` pins the required contract,
  not exact prose; satisfy it with accurate `--help`, `AGENT-INTERFACE.md`
  history schema/example/derivation/surface text and `docs/CI.md` provider
  sections. `test/agent-interface-docs.test.ts` capabilities and extended
  details key-order examples must stay unchanged.
- **Deferred / out of scope in Red:** `README.md`, `llms.txt`,
  `docs/AGENT-SNIPPET.md` and public positioning refresh remain S12/S20;
  history without HTML and scenario-level history remain deferred; capabilities
  and manifest schemas/bytes are unchanged; no host matrix rows are required
  for S6 per design; no new fixture files or runtime dependencies were added.
- **No source/docs edits:** only the three new test files and this Red record
  are committed; `.tmp/s6-red.json` is local gitignored evidence.

## Red corrections during implementation

- **2026-12-20 — Azure warning-cap count (minor test correction).** In
  `test/ci-labels-s6.test.ts` (`uses scenarios with results in Azure final
  sections for every run state`), the warning-line filter counted every
  `##vso[task.logissue type=warning]` line, including the omission line
  `##vso[task.logissue type=warning]Tolkira: 10 more annotations omitted`
  that the same test asserts two lines later. Existing Azure behavior and
  `test/ci.test.ts` exclude that omission line from the warning count (the
  approved spec keeps caps and the omission-line format unchanged). The filter
  now excludes lines containing `annotations omitted`, matching
  `test/ci.test.ts`; the S6 label assertions, caps assertion and omission-line
  assertion are unchanged and not weakened.

## Fixer addendum (2026-12-20)

Review findings were fixed without weakening any Red assertion; all 52 Red tests
remain intact with the same test count. Changes:

- **Docs (DAR):** documented the optional sanitized history `revision`
  (detail-mode derivation from `environment.ci.revision`, trim/strip/200
  code-point cap, empty omission, reader/writer validation, conditional
  aggregate id, old-entry compatibility) in `docs/LIMITATIONS.md`,
  `docs/ARCHITECTURE.md`, `GLOSSARY.md`, `README.md`, `llms.txt`,
  `docs/COMPATIBILITY.md`, `docs/AGENT-SNIPPET.md`, `docs/CI.md` and
  `docs/AGENT-INTERFACE.md`; added 0.9 floors for the aligned CI labels
  (`Test time`, `scenarios with results`) and history `revision`; removed the
  stale "ordinary CI bytes unchanged"/"default CI text unchanged" claims and
  noted older readers ignore and drop `revision` on rewrite.
- **Tests (DAR/STR/SCR/CR):** `test/ci-history-s6-docs.test.ts` now scopes the
  `--help` and `AGENT-INTERFACE.md` surface checks to the `--details` +
  `--history` sentence (not the collision list), pins the `docs/CI.md` 0.9
  floor, surface/revision note and whole-document stale-label absence, and
  guards the updated LIMITATIONS/ARCHITECTURE/GLOSSARY/README/llms/
  COMPATIBILITY/SNIPPET claims plus absence of stale CI-unchanged phrases.
  Test count stays 3 in this file; no Red file was weakened.
- **Backlog and evidence:** resolved the CI summary labels and history
  `revision?` entries in `docs/BACKLOG.md` with S6 commit/gate evidence,
  updated the S5/S6 ordering notes in `design.md`/`tasks.md` to closed and
  ticked 6.1/6.2 with Done evidence.
- **SEC Low decision:** the reader/writer keep validating a stored `revision`
  only as a non-empty string within 200 code points and preserve it verbatim
  (no render surface); only the shared builder sanitizes. Recorded a BACKLOG
  decision with trigger to sanitize/reject on read when a surface renders the
  stored value or untrusted history crosses a higher trust boundary. No
  production code or spec behavior changed.
- **Deferred:** duplicated test helpers in `test/history-revision-s6.test.ts`
  were left unchanged (low-risk dedupe not needed for this fixer pass).
