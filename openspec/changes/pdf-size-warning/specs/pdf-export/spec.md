# Spec Delta

## ADDED Requirements

### Requirement: Warn when the PDF exceeds the advisory size threshold

The CLI SHALL emit one plain English PDF size warning on stderr after a successful PDF write when the produced PDF byte length is strictly above the `--max-size` threshold (default 10 MB, 1024² bytes per MB). It SHALL show the actual size in one-decimal MiB-as-MB format, the threshold and a reduction hint. It SHALL be advisory: no cap, discard, compression, exit-code, output-byte or stdout change, and `renderPdf` SHALL NOT warn.

#### Scenario: Below or at the threshold

- **WHEN** `--pdf run.pdf` writes a PDF whose byte length is below the
  threshold, or exactly equal to it (for example `--max-size 1` and a
  1,048,576-byte PDF)
- **THEN** no PDF size warning is written to stderr
- **AND** the CLI exits 0 (unless an existing gate matches) and the PDF file is
  written with the exact produced bytes
- **AND** stdout confirmation is unchanged

#### Scenario: Above the threshold

- **WHEN** `--pdf run.pdf --max-size 1` writes a PDF one byte above the
  threshold (1,048,577 bytes), or the default 10 MB threshold is exceeded
- **THEN** stderr contains exactly one PDF size warning line with this copy
  (other warning lines such as the report HTML warning may also appear):
  `tolkira: warning: PDF is <size> MB, above the <threshold> MB threshold; large screenshots or attachments inflate the PDF and can exceed CI artifact, mail or memory limits. Reduce scope or attachments, or use browser print for a filtered view.`
- **AND** `<size>` is the one-decimal MiB arithmetic value labelled MB and
  `<threshold>` is the raw configured MB value; for 1,048,577 bytes and
  `--max-size 1` the line reads `PDF is 1.0 MB, above the 1 MB threshold; ...`
  (one-decimal rounding can display the size equal to the threshold while the
  exact strict byte comparison triggered)
- **AND** the CLI exits 0 and writes the PDF unchanged; nothing is discarded,
  compressed or rewritten

#### Scenario: Advisory output, stream and exit invariants

- **WHEN** the warning fires on a PDF-only run and on a combined run with
  `--out`, `--email`, `--history`, `--json`, `--ci`/`--ci-out`, `--manifest`,
  `--index` and `--locale de`
- **THEN** stderr carries one plain English PDF size warning line (alongside
  any report HTML or skipped-attachment warnings) even under `--locale de`,
  with no catalog key or localization
- **AND** report, PDF, email, history, `--ci-out`, index, manifest and machine
  stdout bytes equal the same run without the warning
- **AND** exit code, write order, stdout confirmations and skipped-attachment
  warning behavior are unchanged
- **AND** an email or history write failure after the PDF write exits 1 and
  suppresses the PDF warning, while `--ci-out`/index/manifest failures occur
  after the warning block so an emitted warning stays
- **AND** no quiet or disable flag is added; raising `--max-size` silences the
  warning

#### Scenario: No warning without a successful PDF write

- **WHEN** no `--pdf` is used, or the PDF render or write fails
- **THEN** no PDF size warning is written
- **AND** a PDF failure keeps its existing exit 1, error line and no partial
  PDF

#### Scenario: API stays silent and optionless

- **WHEN** `renderPdf` runs with a deterministic fake/muted engine returning
  fixed bytes
- **THEN** it returns those bytes without writing files, stdout, stderr or a
  warning
- **AND** `PdfOptions` and `src/pdf.ts` add no size or warning option
- **AND** the CLI warning remains CLI-only; callers can inspect `byteLength`
  themselves

### Requirement: Document the advisory PDF size warning

The documentation SHALL describe the advisory PDF size warning with the shared `--max-size` threshold (default 10 MB), strict-above comparison, one-decimal MiB-as-MB actual size and rounding example, exact stderr line, reduction hint, plain English behavior, unchanged PDF bytes/stdout/exit code, and no cap, abort, discard, compression, streaming, quiet flag or API option. Required facts SHALL be covered collectively with the per-document assignments in the scenarios.

#### Scenario: Detail documents own the full contract

- **WHEN** `docs/PDF.md` is read
- **THEN** it owns the full behavior: shared `--max-size` default 10 MB,
  strict-above comparison, one-decimal MiB-as-MB rounding example (1,048,577 B
  displays `1.0 MB` above a `1 MB` threshold), exact warning line and hint,
  stderr-only plain English in every locale, ordering after the report HTML
  warning and before the skipped-attachment warning, email/history failure
  suppression and later `--ci-out`/index/manifest timing, advisory no-cap/
  discard/compression/no exit-output-stdout change, raising `--max-size`
  silence, silent byte-returning `renderPdf` with no option, and limits
- **AND** it preserves the landed custom-paper/narrow-paper, header/page-number
  and literal footer text/12 mm inset wording
- **WHEN** `docs/AGENT-INTERFACE.md` is read
- **THEN** it states the CLI/API contract and warning ordering in the PDF export
  section and size-warning contract table row (API "not applicable; the API
  returns HTML/PDF bytes"), documents `defaults.reportWarnMb` as the schema-1
  shared default now governing both report HTML and PDF warnings while its JSON
  example stays byte-identical, updates the Current limits PDF bullet and notes
  CLI warnings stay English
- **AND** it preserves the landed `--pdf-paper`/`--pdf-footer` contract and
  rejection wording and `--capabilities --max-size` rejection
- **WHEN** `docs/LIMITATIONS.md`, `docs/PRODUCT.md`, `docs/ARCHITECTURE.md` and
  `docs/I18N.md` are read
- **THEN** `docs/LIMITATIONS.md` Print and PDF row covers the advisory warning,
  threshold, strict/rounding rule, no cap/streaming, unchanged bytes/exit and
  silent API while the Early input warning row stays accurate;
  `docs/PRODUCT.md` Size warnings adds the PDF warning and Deferred/later drops
  the open size-cap item; `docs/ARCHITECTURE.md` updates its CLI warning and
  PDF export/test-layout notes; `docs/I18N.md` states PDF/size warnings stay
  plain English `MB` text with no catalog key
- **AND** landed custom-paper, narrow-paper (30 mm/6 mm content box), footer
  text/literal caveat/12 mm inset facts and resolved B-030/B-022 entries stay
  preserved in those rows/sections

#### Scenario: Summary, agent, glossary and design surfaces stay consistent

- **WHEN** `README.md`, `llms.txt`, `docs/README.md`, `docs/AGENT-SNIPPET.md`,
  `GLOSSARY.md`, `DESIGN.md` and `docs/adr/0007-optional-pdf-engine.md` are
  read
- **THEN** each states as applicable the advisory PDF size warning, shared
  `--max-size` default 10 MB, repeated `MB` one-decimal convention, no cap or
  streaming, silent API returning bytes without warning, and no `--pdf` size
  flag
- **AND** `GLOSSARY.md` distinguishes the report HTML warning and the written
  PDF size warning in the post-render `--max-size` text, `docs/README.md` and
  `llms.txt` list the warning with the PDF export, and the ADR records the
  advisory slice without adding an engine feature
- **AND** each surface preserves the landed `pdf-paper-size` and
  `pdf-footer-text` options/status (`--pdf-paper`, `--pdf-footer`,
  header/page numbers, narrow-paper and 12 mm inset facts, resolved
  B-030/B-022 entries) alongside the new warning
- **AND** `docs/DROP-IN-VALIDATION.md` records the host row result with its
  pins when task 5.2 runs (or the approved exception)

### Requirement: Remove stale PDF size claims and record B-028

Stale PDF size documentation SHALL be removed and B-028 recorded as resolved: no current doc or snippet SHALL say the size warning only measures report HTML and never the PDF, that the 10 MB report warning is not a PDF size cap, or that no print-size statement applies. `docs/BACKLOG.md` SHALL record the advisory warning slice with hard cap, abort and streaming unsupported, and `docs/CHANGELOG.md` `[Unreleased]` SHALL note it; historical changelog sections and `docs/research/**` are excluded.

#### Scenario: Stale claims removed

- **WHEN** the current documentation surfaces at the implementation-start tree
  (after landed `pdf-paper-size` and `pdf-footer-text`) are scanned
- **THEN** stale claims are removed or corrected in `docs/PDF.md` (the
  "measures the report HTML, not the PDF file" note, the "10 MB report warning
  is not a PDF size cap" sentence and the "a PDF size cap is B-028" line),
  `docs/LIMITATIONS.md` ("There is no separate PDF size cap", "There is no print
  cap beyond the normal 10 MB size warning"), `docs/PRODUCT.md` ("a size cap
  (B-028)"), `README.md` (the 10 MB report-warning limit line),
  `GLOSSARY.md` (post-render `--max-size` paragraph), `docs/AGENT-SNIPPET.md`
  (PDF paragraph), `llms.txt`, `docs/README.md`, `DESIGN.md` and
  `docs/adr/0007-optional-pdf-engine.md`
- **AND** no current doc says there is no PDF size warning or that the warning
  measures only HTML; historical `docs/CHANGELOG.md` sections and
  `docs/research/**` are not required to change
- **AND** landed custom-paper/narrow-paper facts, literal footer caveat/12 mm
  inset, header/page-number and resolved B-030/B-022 wording remain intact in
  those surfaces
- **AND** existing documentation guards stay intact; only assertions for
  intentionally changed copy are updated without weakening unrelated guards

#### Scenario: B-028 resolution and machine surfaces

- **WHEN** `docs/BACKLOG.md`, `docs/CHANGELOG.md`,
  `docs/AGENT-INTERFACE.md` and the catalogs are checked
- **THEN** `docs/BACKLOG.md` marks B-028 resolved as the advisory warning slice
  (row, Resolved entry, PDF slice paragraph) with hard cap, abort, discard and
  streaming still unsupported, and `docs/CHANGELOG.md` has one `[Unreleased]`
  bullet without editing historical sections
- **AND** `docs/BACKLOG.md` preserves the landed B-030 custom-paper and B-022
  footer-text resolved entries and the existing `[Unreleased]` footer bullet
- **AND** the `docs/AGENT-INTERFACE.md` capabilities JSON example stays
  byte-identical to `capabilitiesJson()` and no catalog key is added
