# Spec Delta

## ADDED Requirements

### Requirement: Share the size warning threshold with PDF output

The `--max-size <mb>` option (default 10, parsing unchanged) SHALL govern both the report HTML size warning and the advisory PDF size warning; no new flag, quiet mode or capability field SHALL be added. `--capabilities` SHALL stay schema-1 byte-identical; its `reportWarnMb` key stays 10 and SHALL be documented as the shared default. The `--max-size <mb>` help line SHALL stay in the Options block, cover report or PDF, and be re-pinned with bare usage.

#### Scenario: Shared threshold and validation

- **WHEN** `--max-size` is omitted
- **THEN** both the report HTML and PDF size warnings use the 10 MB default
  (10,485,760 bytes threshold) while valid PDFs under or exactly at it stay
  silent
- **WHEN** `--max-size 2.5` is supplied
- **THEN** both warnings use 2.5 MB and the existing positive-number parsing
  rules are unchanged
- **WHEN** `--max-size 1` writes a 1,048,577-byte PDF
- **THEN** the strict byte comparison (1,048,577 > 1,048,576) warns while the
  displayed size rounds to `PDF is 1.0 MB, above the 1 MB threshold`; docs
  explain the one-decimal MiB-labelled-MB rounding
- **WHEN** `--max-size` is invalid (for example `0`, negative or non-numeric)
- **THEN** the CLI still exits 2 naming `--max-size` before any input read or
  output write
- **WHEN** an unknown PDF size flag such as `--pdf-max-size` is used
- **THEN** the CLI still rejects it as an unknown option and no new flag,
  option type or quiet/disable mode exists

#### Scenario: Help and capabilities

- **WHEN** `--help` is requested
- **THEN** the `--max-size <mb>` line stays in its existing Options block and
  states that it warns when the report or PDF exceeds the size and keeps the
  default 10
- **AND** relative to the rebased pre-change help text measured at HEAD
  `615bf8a` after landed `pdf-paper-size`/`pdf-footer-text` (3,922 B /
  `401aa092…`), only that line's wording changes, every landed sibling PDF flag
  line (`--pdf-format`, `--pdf-paper`, `--pdf-timeout`, `--pdf-header`,
  `--pdf-page-numbers`, `--pdf-footer`) stays intact in existing order,
  existing help-line guards stay green, and `--help`/bare usage bytes are
  intentionally re-pinned
- **WHEN** `tolkira --capabilities` runs
- **THEN** the schema-1 document keeps the same bytes, SHA-256, keys and values
  as the measured pre-change baseline (1,464 B / `fa405b04…`, including
  `defaults.reportWarnMb: 10`) and adds no PDF size field or modifier; prose
  documents `reportWarnMb` as the shared default for report HTML and PDF
  warnings
- **AND** it does not enumerate `--max-size` or landed sibling flags
- **AND** `--capabilities --max-size 5` still exits 2 with the
  `--capabilities takes no input and no other option` message
- **AND** `--version` stays unchanged (7 B / `dc24feb5…`)

#### Scenario: Landed sibling PDF options preserved

- **WHEN** help output, docs or spec deltas are checked for regression
- **THEN** the landed `pdf-paper-size` and `pdf-footer-text` options
  (`--pdf-paper`, `--pdf-footer`, `--pdf-format`, `--pdf-header`,
  `--pdf-page-numbers`, `--pdf-timeout`), their validation/conflict,
  narrow-paper, literal-footer caveat/12 mm inset facts and `--capabilities`
  byte-identity/rejection semantics remain intact
- **AND** no delta drops a landed sibling option or resolved B-030/B-022
  status

### Requirement: Place the PDF size warning after the report warning

The PDF size warning SHALL be plain English on stderr in every locale, appear after the report HTML size warning and before the skipped-attachment warning in the post-write warning block, and leave stdout, exit codes and all output bytes unchanged. The block runs after report/PDF/email/history writes and before `--ci-out`/index/manifest/stdout: an email/history write failure exits 1 and suppresses the warning, while `--ci-out`/index/manifest failures occur after it.

#### Scenario: Warning order and both warnings

- **WHEN** a run has a large input, report HTML above the threshold, written
  PDF above the threshold and skipped path attachments
- **THEN** the early input warning is written before parsing
- **AND** after report/PDF/email/history writes and before
  `--ci-out`/index/manifest/stdout, stderr carries the report HTML warning,
  then exactly one PDF size warning line, then the skipped-attachment warning
  in that order
- **AND** both size warnings may appear in one run and measure different
  artifacts
- **WHEN** the report HTML is below the threshold but the PDF is above it
- **THEN** only the PDF size warning appears among the size warnings
- **WHEN** `--pdf` is not used
- **THEN** no PDF size warning appears

#### Scenario: Later write failures

- **WHEN** the email or history write fails after the PDF was written above the
  threshold
- **THEN** the CLI exits 1 with its existing error line and suppresses the PDF
  size warning (the warning block is not reached)
- **WHEN** `--ci-out`, index or manifest write fails after the warning block
- **THEN** the PDF size warning has already been emitted on stderr, the CLI
  exits 1 with its existing error line, and later outputs/stdout follow the
  existing failure behavior

#### Scenario: Machine stdout, gate and locale unchanged

- **WHEN** the warning fires with `--json`, `--ci markdown` on stdout,
  `--fail-on` triggered, or `--locale de`
- **THEN** JSON and CI stdout bytes equal the same run whose stderr has no
  warning, and the exit code stays 0 or 3 according to the existing gate
- **AND** the warning stays plain English under `--locale de` and is one PDF
  size warning line among any other warnings
- **AND** report, PDF, email, CI, history, manifest and index bytes are
  unchanged; a failed PDF/email or later write keeps its existing exit 1 and
  stdout behavior
- **AND** landed sibling PDF options, default print options and their outputs
  remain unchanged whether the warning fires or stays silent
