# Design

## Context

See `proposal.md` - Why. B-028 asks for a PDF size cap, warning or streaming;
this change delivers the advisory warning only.

Evidence from the current tree:

- `src/cli/warnings.ts` defines `DEFAULT_MAX_SIZE_MB = 10` and
  `formatMegabytes(bytes) = (bytes / 1024 / 1024).toFixed(1)`, a one-decimal
  MiB value labelled `MB` by every warning. `parseMaxSize` in
  `src/cli/args.ts` accepts any positive finite `Number` and throws
  `Invalid --max-size "<value>". Use a positive number of MB.` otherwise.
  One-decimal rounding is display-only: `formatMegabytes(1_048_577)` is
  `'1.0'`, so 1,048,577 bytes with `--max-size 1` prints `PDF is 1.0 MB, above
  the 1 MB threshold` even though the exact byte comparison `1,048,577 >
  1,048,576` triggered. The existing report/early warnings use the same
  convention.
- `src/cli/execute.ts` emits the existing report HTML warning after the
  report/PDF/email/history writes and before `--ci-out`, index, manifest and
  stdout: it compares report bytes (`reportBytes ?? Buffer.byteLength(html)`)
  against `maxSizeMb * 1024 * 1024` with a strict `>` and prints
  `tolkira: warning: report HTML is <size> MB (input <size> MB, attachments
  <size> MB decoded), above the <threshold> MB threshold; large screenshots or
  videos inflate the HTML and the PDF.\n`. On a PDF-only run it measures the
  in-memory report HTML, not the PDF. The skipped-attachment warning follows in
  the same block; the early input warning is written before parsing at 50 MiB
  (`INPUT_WARN_BYTES = 52_428_800`, `>=`).
- `src/pdf.ts` loads Chromium, prints with `page.pdf(printOptions)` and returns
  `new Uint8Array(pdf.buffer, pdf.byteOffset, pdf.byteLength)`; `page.pdf`
  buffers the whole PDF in memory. `writePdf` in `src/cli/execute.ts` calls
  `renderPdf` and writes the bytes atomically through `writeOutput`; it
  currently returns nothing, so the CLI never learns the produced PDF length.
- The CLI has no quiet, silent, no-warning or disable flag. Warnings and errors
  go to stderr (`docs/AGENT-INTERFACE.md`); machine stdout (`--json`,
  `--ci markdown`) must stay byte-identical. CLI warnings stay plain English
  in every locale; `--locale` applies to the report, email and PDF content,
  not CLI text, and `client.*` stays at 21 catalog keys.
- `--capabilities` is schema 1 with `defaults.reportWarnMb: 10` and
  `defaults.pdfTimeoutMs: 300000`; it is pinned byte-for-byte by several tests
  and the `docs/AGENT-INTERFACE.md` example.
- Stale claims in current docs at HEAD `615bf8a` include `docs/PDF.md` lines
  290-291 ("measures the report HTML, not the PDF file"), 374-375 ("The 10 MB
  report warning is not a PDF size cap") and 482-483 ("a PDF size cap is
  B-028"); `docs/LIMITATIONS.md` line 43 ("There is no separate PDF size cap",
  "There is no print cap beyond the normal 10 MB size warning");
  `docs/PRODUCT.md` line 305 ("a size cap (B-028)"); `README.md` line 319
  ("10 MB report warning"); `GLOSSARY.md` lines 28-30 (post-render `--max-size`
  wording); `docs/AGENT-SNIPPET.md` lines 134-151 (PDF paragraph); `llms.txt`
  PDF link summary and rule lines 35-40 and 115-132; `docs/README.md` line 17;
  `DESIGN.md` PDF/CLI bullets lines 392-424 and 528-533;
  `docs/adr/0007-optional-pdf-engine.md` later-slices note lines 85-94. Locate
  by content/tokens after any later edits.
- Landed sibling state at HEAD `615bf8a` (the implementation-start baseline
  after `pdf-paper-size` (B-030) and `pdf-footer-text` (B-022)): landed PDF
  flags in `--help` order are `--pdf-format`, `--pdf-paper`, `--pdf-timeout`,
  `--pdf-header`, `--pdf-page-numbers` and `--pdf-footer`; `--max-size <mb>`
  stays in its existing Options-block position (`Warn when the report exceeds
  this size (default 10)`). Docs already carry the landed custom-paper
  validation/conflict/orientation/narrow-paper facts (30 mm minimum, 6 mm
  content box), opt-in literal footer sanitization/cap/escape, literal
  caller-text caveat (no path redaction), 12 mm-inset combined footer row,
  header/page-number behavior, `--capabilities` schema-1 prose/rejection
  semantics and resolved B-030/B-022 backlog entries; all of these stay
  preserved. Measured baseline: `--help`/bare usage 3,922 B / `401aa092…`,
  `--capabilities` 1,464 B / `fa405b04…` (its JSON block in
  `docs/AGENT-INTERFACE.md` is byte-equal), `--version` 7 B / `dc24feb5…`;
  bundles `dist/cli.js` 515,145 B / ceiling 525,447 B, `dist/index.js` 440,425
  B / ceiling 449,233 B, compat 18,761/300 B; declaration manifest
  `6c30b2d7…`; report `eba3e404…`; declaration/dist/tarball counts 83/90/106.
  Current parity baseline label: `pdf-footer-text over pdf-paper custom paper
  on 0.10.0 release on 0.9.0 baseline 2b57000`.
- Sequence and shared-file ownership (canonical for all six 0.11.0
  PDF-delivery siblings): implementation/archive order is `pdf-paper-size` →
  `pdf-footer-text` → `pdf-size-warning` → `pdf-os-sandbox` → `tagged-pdf` →
  `email-default-wrap`, never concurrent; all pin-changing changes are
  sequential. Shared files have a single writer at a time (`src/pdf.ts`,
  `src/cli.ts`, `src/cli/args.ts`, `src/cli/options.ts`, `src/cli/plan.ts`,
  `src/cli/execute.ts`, `test/e2e/helpers.ts`, `test/cli/
  cli-equivalence.test.ts`, parity fixture/build-parity/display-uri/
  report-surfaces pins, `docs/PDF.md`, `docs/AGENT-INTERFACE.md`,
  `docs/LIMITATIONS.md`, `docs/BACKLOG.md`, `docs/DROP-IN-VALIDATION.md`,
  help/docs surfaces). This change is third: its pre-implementation rebase on
  the landed `pdf-paper-size` and `pdf-footer-text` changes (docs/help text,
  stale-claim locations, capability rejection facts and parity plan) is
  complete; before archive it re-checks that every landed sibling option/status
  is preserved and no delta drops one.

Data flow: CLI argv -> `src/cli/args.ts`/`options.ts`/`plan.ts` (unchanged
`--max-size` parsing into `plan.maxSizeMb`) -> `src/cli/execute.ts`
(`generateReportFromResolved` builds HTML -> `writePdf` calls `renderPdf` ->
atomic PDF write -> `writePdf` returns `bytes.byteLength`) -> existing
post-write warning block emits report HTML warning (if any), then PDF size
warning (if any), then skipped-attachment warning (if any) -> `--ci-out`,
index, manifest, stdout. The API path `renderPdf(html, options)` returns the
`Uint8Array` directly and never prints a warning or writes a file.

Relevant ADRs: ADR 0002 (single package, ESM, Node >= 22), ADR 0005
(server-rendered shell, no new client script), ADR 0006 (single self-contained
report file, inline assets only), ADR 0007 (optional Chromium PDF engine,
buffered `page.pdf`, not OS-sandboxed). No new dependency: existing
`formatMegabytes`, `plan.maxSizeMb` and the `Uint8Array` returned by
`renderPdf` cover the feature.

## Goals / Non-Goals

**Goals:**

- Add one default-on advisory PDF size warning line on stderr when a
  successfully written PDF's exact byte length is strictly above the shared
  `--max-size` threshold.
- Reuse the existing threshold, parsing, default, MiB arithmetic, one-decimal
  MB label and post-write warning placement so there is no new option, API
  field, catalog key or capability field.
- Keep the PDF, all other outputs, stdout, exit codes, write order and
  default PDF print options byte-identical; the warning never blocks or alters
  the write.
- Document the behavior per canonical current-doc surface, remove stale
  "HTML only"/no-warning claims, and cover boundary, rounding, format, ordering,
  suppression, stream/exit, API-silence and docs contracts with deterministic
  tests.

**Non-Goals:**

- No hard cap, abort, discard, refusal, compression, image-quality change or
  PDF rewrite; no streaming/constant-memory PDF generation.
- No separate `--pdf-max-size` flag, `PdfOptions` field, API warning callback
  or stream, quiet/silent/disable flag, new catalog key, localization of CLI
  warnings, or capabilities schema change.
- No change to the report HTML size warning, early input warning, report HTML,
  email, JSON summary, CI, history, manifest, index, `renderPdf` behavior or
  default PDF bytes/options.
- No new runtime or dev dependency, source file, fixture or release decision.

## Decisions

### D1 - Shared threshold, boundary, rounding and API contract

- Reuse the existing `--max-size <mb>` option (`DEFAULT_MAX_SIZE_MB = 10`,
  parsed by unchanged `parseMaxSize` into `plan.maxSizeMb`) as the threshold
  for both the report HTML warning and the new PDF size warning. No new flag,
  constant, option type or plan field is added. The byte threshold is
  `plan.maxSizeMb * 1024 * 1024` (1024² bytes per MB), matching the report
  warning exactly.
- The PDF warning fires only when the produced PDF byte length is strictly
  greater than the threshold (`pdfBytes > maxSizeMb * 1024 * 1024`). Exactly at
  the threshold (for example `--max-size 1` with a 1,048,576-byte PDF) does not
  warn. This mirrors the existing report HTML warning's strict `>` and gives a
  deterministic boundary (`below`: quiet, `at`: quiet, `above`: one warning).
  The early input warning's `>=` is unchanged and unrelated.
- Display rounding is documented explicitly: actual size uses
  `formatMegabytes(bytes)` (one-decimal MiB arithmetic labelled MB), threshold
  uses the raw configured number. With `--max-size 1`, a 1,048,577-byte PDF
  warns `PDF is 1.0 MB, above the 1 MB threshold` (rounded display equals the
  threshold label while the exact byte comparison triggered); a 2 MiB + 1 byte
  PDF shows `2.0 MB`. Docs include this example so rounding is not mistaken
  for a boundary bug.
- PDF byte length is the exact length of the `Uint8Array` returned by
  `renderPdf` and written by `writePdf` (`bytes.byteLength`, no re-encoding or
  UTF-8 conversion). `writePdf` returns that length after the atomic write
  succeeds. A render or PDF write failure throws as before (exit 1, names the
  PDF path, no partial PDF) and the PDF warning is never emitted for it.
- No API change: `renderPdf` keeps its signature, options and return type and
  emits no warning or stdout/stderr output. `PdfOptions` and `src/pdf.ts` are
  unchanged and add no size/warning option. API callers can compare
  `pdf.byteLength` against their own threshold; this is documented, not
  enforced. The CLI is the only writer of stderr warnings, matching the
  existing report-size warning (`docs/AGENT-INTERFACE.md` "not applicable; the
  API returns HTML/PDF bytes").
- Default threshold rationale: the report size warning already establishes a
  single 10 MB delivery budget knob (`--max-size`), default and configurable.
  A PDF above 10 MB is already a plausible CI artifact, mail or memory concern;
  reusing 10 MB keeps one user-facing value and needs no new constant or
  convention. The 50 MiB early input warning measures resolved input size to
  predict parse/render cost, not the delivered artifact, so it is not the right
  default here. A separate PDF threshold (for example 50 MiB or a new
  `--pdf-max-size`) is rejected under D5.
- Users silence the PDF and HTML size warnings by raising `--max-size` above
  the artifact size (no upper bound beyond positive finite `Number`); there is
  no separate disable or quiet flag. Invalid `--max-size` values keep the
  existing exit 2 before any read or write. `--capabilities` stays schema 1
  byte-identical: no new limit/default key and `reportWarnMb` stays 10; the
  surrounding docs prose describes `reportWarnMb` as the shared `--max-size`
  default now governing both the report HTML and PDF warnings while the
  capabilities JSON example stays byte-identical.
- Help/rebase: change only one usage line in `src/cli.ts`, keeping the
  `--max-size <mb>` spelling, indentation and existing Options-block position
  after the landed sibling PDF option lines:
  `      --max-size <mb>  Warn when the report or PDF exceeds this size (default 10)`
  (aligned with adjacent lines). The landed `pdf-paper-size` and
  `pdf-footer-text` help lines stay intact in order (`--pdf-format`,
  `--pdf-paper`, `--pdf-timeout`, `--pdf-header`, `--pdf-page-numbers`,
  `--pdf-footer`); relative to the rebased pre-change help output (3,922 B /
  `401aa092…`) only the `--max-size` line differs. Existing help-line guards
  (for example the `--pdf*` help assertions in `test/cli/cli-pdf.test.ts` /
  docs PDF tests) stay green. `--help` and bare usage pins in
  `test/cli/cli-equivalence.test.ts` are intentionally re-pinned from measured
  bytes; `--version`, capabilities and inventory are unchanged. The main
  `pdf-export` requirement `Generate an opt-in PDF` will list the `--pdf`
  option and landed sibling print flags after 0.11.0 spec sync; this change
  adds no PDF flag and emits no MODIFIED delta that could drop them, only a
  rebase verification that all landed flags remain in help/docs and no delta
  drops them. `--capabilities` remains schema-1 byte-identical (1,464 B /
  `fa405b04…`) and rejects `--capabilities --max-size 5` with exit 2 and the
  capabilities-alone message.

### D2 - Warning line, stream, ordering, suppression and invariants

- Exact PDF warning line (one line plus `\n`, emitted through `io.stderr`):
  `tolkira: warning: PDF is ${formatMegabytes(pdfBytes)} MB, above the ${maxSizeMb} MB threshold; large screenshots or attachments inflate the PDF and can exceed CI artifact, mail or memory limits. Reduce scope or attachments, or use browser print for a filtered view.`
  `formatMegabytes` gives the one-decimal MiB arithmetic labelled `MB`;
  `${maxSizeMb}` is the raw configured number as in the report warning (for
  example `1` or `0.001`). The hint names the delivery limits, reducing scope
  or attachments, and the existing filtered browser-print route. No
  input/output path, HTML, attachment content or locale data enters the line.
  This line is one warning among any other warnings stderr may carry; tests
  assert exactly one PDF size warning line, not that stderr has only one line.
- Plain English in every locale; no catalog key, no `src/i18n` change, no
  `client.*` change and no client bundle change. `--locale de` still renders
  the report/email/PDF in German but keeps the CLI warning English, matching
  the existing CLI contract. The line is not localized and adds no
  internationalization surface.
- Placement and order: the existing post-write warning block in `executePlan`
  runs after successful report/PDF/email/history writes and before `--ci-out`,
  index, manifest and stdout. The early input warning remains before parsing.
  Within the block the order is: report HTML size warning (if any), then PDF
  size warning (if any), then skipped-attachment warning (if any). Both size
  warnings may appear in one run and measure different artifacts; a report HTML
  warning can appear on a PDF-only run (in-memory HTML) alongside the PDF
  warning; a report below threshold with a PDF above threshold emits only the
  PDF warning. Skipped-attachment warning still follows.
- Later write failures: if the email or history write fails after the PDF was
  written, `executePlan` throws before the warning block, exits 1 with the
  existing error line and suppresses the PDF warning (same as the existing
  report HTML warning). If `--ci-out`, index or manifest write fails, that
  happens after the warning block, so the PDF warning has already been emitted
  on stderr and the existing exit 1/later-output behavior is unchanged. Tests
  cover both sides so the warning is not promised after a failed earlier write.
- Advisory invariants: the PDF bytes written, print options, PDF path checks,
  write order, PDF confirmations, machine stdout (`--json`, `--ci markdown`),
  `--ci-out`, index, manifest, history, email, report HTML, exit codes and
  `--fail-on` gate precedence (2 > 1 > 3 > 0) are unchanged. Landed sibling PDF
  options (`--pdf-paper`, `--pdf-footer`, `--pdf-format`, `--pdf-header`,
  `--pdf-page-numbers`, `--pdf-timeout`) and their default print options/bytes
  are unchanged. The warning does not discard, truncate, compress, retry or
  rewrite the PDF; it is written before the warning is emitted and stays
  exactly the rendered bytes. No warning without `--pdf`, and no warning for a
  failed PDF render/write.
- No quiet/silent mode exists in the CLI today and none is added; raising
  `--max-size` is the documented silence knob for both size warnings. The
  warning does not run on `--help`, `--version`, `--capabilities` or usage
  errors because those return before `executePlan`.

### D3 - Test strategy and deterministic evidence

- CLI tests never launch a browser: mock `../../src/pdf.js` `renderPdf` as the
  existing CLI PDF tests do and return synthetic `Uint8Array` lengths. Choose
  thresholds that make exact boundary bytes integral: `--max-size 1` is
  1,048,576 bytes; below = 1,048,575, at = 1,048,576, above = 1,048,577.
  Assert no PDF warning line below/at (stderr empty when no other warning),
  exactly one PDF size warning line above with the full exact copy and trailing
  newline (including `PDF is 1.0 MB, above the 1 MB threshold; ...` and the
  rounding explanation case), stdout confirmation unchanged, exit 0 and the
  written PDF bytes byte-identical to the mocked bytes. Add a readable
  actual-size case (2 MiB + 1 byte with `--max-size 1` shows `2.0 MB, above the
  1 MB threshold`), a default-threshold case (`--max-size` omitted: 10 MiB =
  10,485,760 bytes silent; 11 MiB warns `11.0 MB` against `10 MB`), and a
  default 10 MB exact-at-boundary case.
- Invariance tests compare a warning run against the same run with
  `--max-size` raised above the PDF size: identical report HTML, PDF, email,
  history, manifest, index bytes and identical stdout (`--json` and
  `--ci markdown` machine stdout; confirmation lines when free), exit 0;
  `--locale de` keeps the warning English and all outputs unchanged;
  `--fail-on` triggered still exits 3 with the warning on stderr; stderr may
  also hold a report HTML warning. PDF-only route gets both warnings when both
  HTML and PDF exceed and only the PDF warning when HTML is below; without
  `--pdf` no PDF warning appears even with tiny `--max-size`.
- Failure tests reuse the mocked `renderPdf` rejection / write failure paths:
  exit 1, existing error line, no PDF size warning and no partial PDF. Ordering
  tests cover email/history failure suppressing the warning (exit 1, no PDF
  warning) and `--ci-out`/index/manifest failure after the warning block
  (warning already emitted, exit 1).
- Deterministic muted-engine API test (`test/pdf/pdf-size-warning-api.test.ts`):
  reuse the `vi.doMock('playwright-core', …)` fake-engine pattern from
  `test/pdf/pdf.test.ts`, with a fake `page.pdf()` returning fixed bytes; call
  `renderPdf(html, options)` and assert it returns exactly those bytes, writes
  nothing to stdout/stderr (spy on `process.stdout.write`/`process.stderr.write`
  and assert no calls), writes no file, emits no warning, and keeps the same
  option set. Also assert `PdfOptions`/`src/pdf.ts` expose no size or warning
  option (inspect the interface source and the built `dist/pdf.d.ts`
  `cdbf0562…`/declaration manifest `6c30b2d7…` stay unchanged), and that the
  CLI warning remains CLI-only. Unit CLI tests with mocked/fake engine bytes may
  assert written bytes byte-equal; real Chromium host runs must not assert
  byte-identical/SHA equality. Landed sibling PDF tests (`test/pdf/pdf-paper`,
  `pdf-footer`, CLI/doc siblings) stay green.
- Ordering test extends `test/cli/cli-execute.test.ts` (or adds a focused
  `executePlan` case) with a PDF above threshold and a skipped attachment plus
  early input warning: assert exact event order — early input warning before
  generate/parse; after report/PDF/email/history writes: report HTML warning,
  PDF warning, skipped-attachment warning; then `--ci-out`, index, manifest,
  stdout. Also assert the HTML-below/PDF-above case emits only the PDF warning,
  PDF-below emits none, and the later-write-failure suppression/timing cases.
- Docs test `test/docs/pdf-size-warning-docs.test.ts` uses per-document
  assertions matching D4 (not all facts in every doc): `docs/PDF.md` owns full
  behavior/line/rounding/ordering/suppression/limits while preserving landed
  paper/footer/header/page-number facts; `docs/AGENT-INTERFACE.md` owns contract
  table/PDF section/capabilities prose (`reportWarnMb` shared, JSON example
  byte-identical, `--capabilities --max-size` rejection)/Current limits while
  preserving landed option wording; `docs/LIMITATIONS.md` owns the Print and PDF
  row (preserving footer/paper/narrow-paper/12 mm inset facts); `docs/PRODUCT.md`
  owns Size warnings + Deferred/later; `docs/ARCHITECTURE.md` owns
  CLI/PDF/test-layout notes; `docs/I18N.md` owns plain English MB/no
  catalog/rounding; `README.md`, `llms.txt`, `docs/README.md`,
  `docs/AGENT-SNIPPET.md`, `GLOSSARY.md`, `DESIGN.md` and
  `docs/adr/0007-optional-pdf-engine.md` own their summary/agent/glossary/design
  facts (preserving landed sibling options and resolved B-030/B-022 status);
  `docs/BACKLOG.md` and `docs/CHANGELOG.md` `[Unreleased]` own B-028
  resolution/the entry. Stale-claim scan covers current canonical surfaces at
  the measured current lines/tokens and excludes historical `docs/CHANGELOG.md`
  sections and `docs/research/**`. Existing doc guards stay intact; only
  intentionally changed assertions are updated without weakening unrelated
  guards.
- No huge fixture, browser or dependency is needed for the warning path. The
  existing mocked-engine `test/pdf/*` and Chromium `test/e2e/pdf.spec.ts`
  remain green (no print-option/HTML change); host rows 1–5 cover the built CLI
  warning with an actual `page.pdf` result (D4).

### D4 - Documentation, pins, parity, rebase and DROP-IN rows

- Canonical current-doc surfaces and per-document assignments (exclude
  historical `docs/CHANGELOG.md` sections and `docs/research/**`; preserve all
  landed `pdf-paper-size`/`pdf-footer-text` options and facts in every
  surface):
  - `docs/PDF.md`: full behavior — replace the "measures the report HTML, not
    the PDF file" note (current lines 290-291) with both warnings; exact line;
    shared `--max-size` default 10 MB and strict-above rule; one-decimal
    MiB-as-MB rounding example (`1,048,577 B` -> `1.0 MB` above `1 MB`);
    advisory no-cap/discard/compression/no exit-output-stdout change;
    stderr-only English; ordering and email/history suppression/later failure
    timing; `renderPdf` returns bytes without warning; raising `--max-size`
    silences; replace "The 10 MB report warning is not a PDF size cap" (current
    lines 374-375) and remove "a PDF size cap is B-028" (current line 482) in
    favor of the advisory slice with no hard cap/streaming. Keep the landed
    paper/narrow-paper, header/page-number and footer text/literal caveat/
    12 mm inset wording intact.
  - `docs/AGENT-INTERFACE.md`: PDF export bullet; size-warning contract table
    row (current line 1227: `--max-size` default 10 warns for report HTML or
    written PDF; API "not applicable; the API returns HTML/PDF bytes");
    capabilities defaults prose explaining `reportWarnMb` is the unchanged
    schema-1 key now governing both warnings while the JSON example stays
    byte-identical; Current limits PDF bullet (current lines 2327-2337); CLI
    warnings plain English; preserve landed `--pdf-paper`/`--pdf-footer`
    contract/requirement/rejection prose.
  - `docs/LIMITATIONS.md`: Print and PDF row (line 43) gains advisory warning,
    threshold/format/boundary/rounding, no cap or streaming, unchanged
    bytes/exit and silent API; replace "There is no separate PDF size cap" and
    "There is no print cap beyond the normal 10 MB size warning"; preserve the
    landed footer/paper facts in that row (including footer wrapping/clipping,
    30 mm narrow paper/6 mm content, 12 mm inset, narrowed scope); Early input
    warning row stays accurate (report HTML warning vs written PDF warning);
    update Last verified date when implemented.
  - `docs/PRODUCT.md`: Size warnings section adds the PDF advisory warning;
    Deferred/later removes open "a size cap (B-028)" (current line 305) and
    notes the advisory slice with hard cap/streaming unsupported while keeping
    the landed B-030 custom-paper/footer availability wording.
  - `docs/ARCHITECTURE.md`: CLI warning bullet (current line 1122) covers report
    HTML (also on PDF-only) and written PDF above `--max-size` default 10 MB;
    src/pdf/CLI PDF export note adds advisory warning/unchanged print options
    while preserving landed `renderPdf` options/CLI flag synopsis (current lines
    723, 947-953); test-layout (current lines 1413-1427) names the new CLI/API
    tests; recorded bundle sizes only if parity changes.
  - `docs/I18N.md`: PDF/size warnings keep plain English `MB` text and
    one-decimal rounding, no catalog key, `client.*` unaffected (current lines
    146-147).
  - `README.md`: limits line 319 becomes 10 MB report/PDF warning; PDF section
    notes the advisory warning/shared `--max-size`/no cap/API silent; preserve
    landed PDF flag/limit wording.
  - `llms.txt`: PDF link summary (current lines 34-40) and agent rule PDF bullet
    (current lines 115-132) add advisory warning/shared `--max-size` default
    10 MB/no cap/API silent; preserve landed landing-paper/footer flags and
    limits.
  - `docs/README.md`: PDF entry line mentions the advisory size warning.
  - `docs/AGENT-SNIPPET.md`: PDF paragraph (current lines 134-151) adds
    advisory summary/shared threshold/no cap/API silent; preserve landed
    paper/footer/header/page-number wording.
  - `GLOSSARY.md`: post-render `--max-size` text in the Early input warning
    entry (current lines 28-30) distinguishes report HTML warning (report +
    input) from the PDF size warning (written PDF bytes); add/clarify PDF size
    warning terminology with no path/HTML content.
  - `DESIGN.md`: PDF export bullet (current lines 392-424) and CLI
    options/behavior bullet (current lines 528-533) note the advisory PDF size
    warning sharing `--max-size` default 10 MB and unchanged default
    bytes/options while preserving landed sibling options/inset/footer facts.
  - `docs/adr/0007-optional-pdf-engine.md`: later-slices note (current lines
    85-94) records the advisory PDF size warning (shared threshold, no
    engine/flag/API change) while preserving landed B-030/B-022 entries.
  - `docs/BACKLOG.md`: B-028 row resolved as advisory warning slice (current
    line 48), Resolved entry, PDF slice paragraph (current lines 70-72 and
    1245-1249) notes hard cap/discard/abort/streaming remain unsupported while
    preserving landed B-030/B-022 resolved entries.
  - `docs/DROP-IN-VALIDATION.md`: append the new host row check with pins and
    results during task 5.2 (not stale-claim editing before the run).
  - `docs/CHANGELOG.md`: one `[Unreleased]` bullet only (current `[Unreleased]`
    has the landed footer bullet at lines 6-15; add the B-028 bullet beside it,
    never edit historical sections).
- Pins/rebase: only `--help`/bare usage bytes and SHA-256 in
  `test/cli/cli-equivalence.test.ts` are re-pinned from the measured new
  output after the completed rebase on landed `pdf-paper-size`/
  `pdf-footer-text` help lines; keep `--max-size <mb>` in its existing Options
  block position after the landed PDF lines and verify relative to the rebased
  pre-change baseline (3,922 B / `401aa092…`) only that line differs and
  existing help-line guards stay green. `--capabilities` (bytes/SHA 1,464 B
  `fa405b04…` schema 1), `--version` (7 B `dc24feb5…`), the
  `docs/AGENT-INTERFACE.md` capabilities JSON block and all capabilities pins
  in `test/cli/*`/`test/docs/pdf-*` remain equal to the measured pre-change
  baseline; no new option is defined, so `--capabilities --max-size 5` stays
  exit 2 with the capabilities-alone message. No catalog key is added;
  `npm run i18n:check`, catalog parity (232 × 2) and client-bundle
  (17,487 B `fb906f80…`) pins must stay green. `pdf-export` `Generate an opt-in
  PDF` lists the PDF print flag after 0.11.0 spec sync; this change adds no flag
  and emits no MODIFIED delta that could drop landed sibling options — verify
  at implementation and archive that help output and `docs/PDF.md` still
  contain every landed sibling option (`--pdf-format`, `--pdf-paper`,
  `--pdf-header`, `--pdf-page-numbers`, `--pdf-footer`, plus all landed
  changes) before re-pinning.
- Build parity: `src/cli/execute.ts` and `src/cli.ts` change `dist/cli.js`
  size; declarations, manifest hash, public hashes, report sha, `dist/index.js`
  and compat bundles are expected unchanged. The implementation-start baseline
  after landed siblings is recorded in `evidence.md` at HEAD `615bf8a`:
  `dist/cli.js` 515,145 B / ceiling 525,447 B, `dist/index.js` 440,425 B /
  449,233 B, compat 18,761/300 B, declaration manifest `6c30b2d7…`, report
  `eba3e404…`, public hashes unchanged. After `npm run build`, run
  `npm run parity:update -- "--baseline=pdf-size-warning over pdf-footer-text over pdf-paper custom paper on 0.10.0 release on 0.9.0 baseline 2b57000"`
  (through npm, keeping the `2b57000` and `0.9.0` tokens asserted by
  `test/tooling/build-parity.test.ts` and the landed sibling-label
  convention), inspect that only `dist/cli.js` `preChangeBytes`/`ceilingBytes`
  changed relative to that baseline (standard +2% rule
  `floor(preChangeBytes * 1.02)`; never raise a ceiling manually), then update
  `expectedPreChangeBytes['dist/cli.js']` and any changed four-bundle ceiling
  pins in `test/report/display-uri-hardening-s9.test.ts` (line-neutral, stays
  at 2,069 lines); keep `EXPECTED_REPORT_SHA256`, declaration hashes/prefixes,
  manifest hash and public hashes equal to the baseline. Record measured bundle
  sizes/headroom in evidence. `npm run package:check` and `git diff --exit-code
  package.json package-lock.json THIRD-PARTY-NOTICES.md` confirm no package/
  dependency/tarball-entry change.
- DROP-IN rows 1–5: the change touches the print/PDF CLI delivery surface, so
  run the print/PDF checks on all five required host rows from
  `docs/DROP-IN-VALIDATION.md` using the pinned inputs reused from
  `%TEMP%\tolkira-0.8.0-host-row1`..`row5` (or the latest pinned captures):
  row 1 Seed-Test legacy JSON + compat shim (story/group), row 2 official
  Cucumber-js legacy JSON + Messages, row 3 Playwright movies-app JSON, row 4
  Spring PetClinic Surefire directory, row 5 Cucumber-JVM JSON. Use the built
  `dist/cli.js` with the optional `playwright-core`/Chromium engine pin
  recorded. State which host suites, Maven and Docker were not re-invoked
  because producer artifacts did not change (re-run them if an artifact
  changed); do not modify host repos and do not commit outputs. Default host
  PDFs must stay valid with the same shape/page count/MediaBox/default print
  options and byte length compared with the implementation-start baseline; real
  Chromium PDFs are not byte-deterministic across runs, so DO NOT assert
  byte-identical or SHA-256 equality for real engine output (mocked/fake-engine
  unit tests may stay byte-equal). Force the warning with a tiny `--max-size`
  (for example `0.001`): because both in-memory HTML and the PDF exceed that
  threshold, stderr contains the report HTML warning line first and then the
  PDF size warning line in that order — assert ordered lines, never a single
  stderr line (or choose a threshold between the HTML and PDF sizes if a
  PDF-only warning is the goal). Verify exit 0, valid PDF with unchanged
  shape/length/pages/MediaBox versus the default run, machine stdout unchanged,
  capabilities unchanged. Record host pins, engine pin, findings and results in
  `evidence.md` and append them to `docs/DROP-IN-VALIDATION.md`; or record a
  written approved exception per the documented protocol for a narrower row
  set. Run the CMP parity comparison reviewer for the user-facing PDF/CLI
  delivery behavior.
- Alternatives considered and rejected: separate `--pdf-max-size` flag/constant
  and/or `PdfOptions.maxSizeMb` API option (more surface, help/capabilities
  drift, two overlapping size knobs; existing `--max-size` is sufficient);
  hard cap/abort/discard on excess size (breaks existing successful PDF runs,
  data loss, exit-code change, explicitly out of scope); streaming PDF
  generation (Chromium `page.pdf` buffers; engine/architecture redesign, out
  of scope); PDF compression/quality rewrite (changes artifact bytes, out of
  scope); 50 MiB standalone PDF threshold (would invent a second numeric
  convention and leave a second knob; 10 MB shared budget is already
  documented and configurable); API warning callback/stderr side effect (API
  returns bytes and writes nothing; callers inspect `byteLength`);
  localized/catalog warning (CLI stays English, avoids new key/client changes);
  quiet/silent flag (none exists; raising `--max-size` already silences both).
- Risks and mitigations: existing large PDF runs above 10 MB now emit a new
  default-on stderr line (deliberate advisory behavior, documented; pipelines
  that assert empty stderr can raise `--max-size`; exit 0 and outputs
  unchanged); reusing `--max-size` ties both warnings to one knob (documented
  as intended); rounded display can show `10.0 MB` for 10 MB + 1 byte above a
  `10 MB` threshold and `1.0 MB` above a `1 MB` threshold (existing convention,
  documented and tested with exact bytes); `formatMegabytes` is MiB arithmetic
  labelled MB (existing convention); the warning is suppressed when an earlier
  email/history write fails and retained when a later `--ci-out`/index/manifest
  write fails (documented and tested); stale docs in summary/glossary/ADR
  surfaces or help line placement breaking guards (per-doc assignments, stale
  scan, rebase check before re-pin; preserve landed sibling wording/facts);
  later sibling changes landing in shared files (single-writer sequential
  order and rebase rule; rebase on landed `pdf-paper-size`/`pdf-footer-text`
  completed; never archive a delta that drops sibling options); parity/help
  pin mistakes (measured baseline at `615bf8a` after siblings, re-pin only
  expected rows, inspect diffs); PDF bytes are not deterministic across
  Chromium/fonts/OS (host check compares shape/page count/MediaBox/byte
  length/default options, not cross-run SHA).
- Migration/rollback: additive CLI stderr line only; no file/schema/data
  migration. Reverting code, help/docs and pins together restores the previous
  silent behavior. Release notes: add one `[Unreleased]` bullet; the next
  release is not authorized by this change, and version bump/tag/stage/publish
  require explicit per-version user approval.

## Open Questions

None required for implementation. Spec approved 2027-01-01 (card
`spec-approval-011`, "Alle 6 Specs freigeben (Empfohlen)"): D1's reuse of
`--max-size` (default 10 MB, strict above, no separate flag/API option/quiet
mode, shared threshold silence knob, `reportWarnMb` shared prose,
capabilities unchanged), D2/D3 warning line/stream/order/suppression/API
silence/tests, D4 per-document doc assignments, rows 1–5 host checks and the
intentional help/`dist/cli.js` parity re-pins; pre-implementation rebase on
landed `pdf-paper-size` and `pdf-footer-text` complete. No version bump, tag,
stage or publish is authorized.
