# Spec Delta

## MODIFIED Requirements

### Requirement: Expose renderPdf

The package SHALL export `renderPdf(html, options)`, returning PDF bytes without writing files/launching servers, using the same optional engine. It SHALL accept the existing print state/timeout plus additive PDF options defined by `pdf-export` (including `format`, `header`, `pageNumbers`, `title`, `footer?: string` for literal footer text, and landed sibling options such as `paper`). Defaults SHALL preserve 0.8.0; invalid values reject before rendering.

#### Scenario: API and CLI parity

- **WHEN** the CLI writes a PDF, including with `--pdf-footer <text>` or
  landed sibling PDF options, and `renderPdf` is called with the same HTML,
  equivalent options and engine
- **THEN** the PDFs are equivalent for the same engine
- **AND** no file is written by the API

#### Scenario: Default print state unchanged

- **WHEN** `renderPdf(html)` is called without new options, or with `footer`
  absent or sanitized-empty
- **THEN** it uses A4, no header/footer/page numbers and the existing timeout
  default
- **AND** output matches the 0.8.0 contract

#### Scenario: Opt-in print state parity

- **WHEN** the CLI uses supported opt-in PDF options (including `--pdf-format
  letter --pdf-header --pdf-page-numbers --pdf-footer "<text>"`, and landed
  sibling paper options once landed) and `renderPdf` is called with equivalent
  options, title and the same HTML
- **THEN** both produce equivalent PDFs for the same engine
- **AND** invalid option values (including a non-string `footer`) reject/exit 2
  before writes as specified in `pdf-export`
- **AND** landed sibling option parity assertions are preserved by rebasing
  this block before implementation and archive

## ADDED Requirements

### Requirement: Add the PDF footer text option

The CLI SHALL accept `--pdf-footer <text>` as an opt-in string option requiring `--pdf`; missing values or use without `--pdf` exit 2 before reads/writes. It SHALL be a default-off modifier listed in `--help` and not enumerated in `--capabilities`, which stays schema-1 byte-identical. With `--pdf`, it SHALL forward `footer` to `renderPdf` and compose with existing PDF/output options (including landed sibling options); without it, no footer option is passed and defaults stay unchanged.

#### Scenario: Flag validation

- **WHEN** `--pdf-footer <text>` is used without `--pdf` (with no other output,
  `--out`, `--email`, `--json`, `--ci`, `--manifest`, `--index` or
  `--history` with `--out`)
- **THEN** the CLI exits 2, writes nothing, names `--pdf-footer` and `--pdf`,
  and does not read a broken input or replace an existing file
- **WHEN** `--pdf-footer` is used without a value at the end of the arguments
  or followed by another option such as `--out`
- **THEN** the CLI exits 2 naming `--pdf-footer`, not an unknown option, and
  writes nothing
- **WHEN** `--pdf-footer ''`, `--pdf-footer=` or `--pdf-footer` with only
  whitespace/control/bidi text is used
- **THEN** the CLI accepts the string value when `--pdf` is present and exits 0
  with the default PDF unchanged (footer off)
- **AND** without `--pdf` the same value still exits 2 with the
  `--pdf-footer requires --pdf` message
- **WHEN** `--pdf-footer=-Draft` equals-form text starting with a dash is used
  with `--pdf`
- **THEN** the value is accepted as literal text
- **WHEN** `--pdf-footer` composes with a broken input, existing output target
  or invalid other flag without `--pdf`
- **THEN** the CLI exits 2 before reading, writing or replacing anything

#### Scenario: Flag composes with outputs and plan

- **WHEN** `planCli` plans `--pdf run.pdf --pdf-footer "Nightly"`,
  `--pdf run.pdf --pdf-footer ""` and `--pdf run.pdf` without the flag
- **THEN** the plan has an own `pdfFooter` string property for the first two
  (including the empty string) and no `pdfFooter` property when absent
- **WHEN** the CLI executes `--pdf run.pdf --pdf-footer "Nightly"` or
  `--pdf-footer ""`
- **THEN** it forwards `{ footer: 'Nightly' }` or `{ footer: '' }` to
  `renderPdf` and writes the returned bytes
- **WHEN** `--pdf-footer` is combined with supported PDF and output options
  (for example `--pdf-header`, `--pdf-page-numbers`, `--pdf-format`/landed
  `--pdf-paper`, `--pdf-timeout`, `--title`, `--out`, `--email`, `--json`,
  `--ci markdown --ci-out`, `--history` with `--out`, `--manifest`, `--index`,
  `--locale de` and `--static`) in valid combinations
- **THEN** the footer option is forwarded and composes with those options,
  preserving every landed sibling PDF option
- **AND** stdout confirmations or machine stdout, report, email, JSON summary,
  CI, history, manifest, index and capability bytes equal the same run without
  `--pdf-footer`
- **AND** no manifest field, summary field or report markup is added

#### Scenario: Help lists the option and capabilities stays byte-identical

- **WHEN** `--help` is requested (including value-bearing `--help --pdf-footer
  x`, `--help --pdf-footer=x` and `--help --pdf-footer=`)
- **THEN** the usage text lists `--pdf-footer <text>`, describes custom literal
  footer text, states default/off and that it needs `--pdf`
- **WHEN** `--version --pdf-footer x`, `--version --pdf-footer=x` or
  `--version --pdf-footer=` runs
- **THEN** version output and precedence are kept
- **WHEN** bare `--help --pdf-footer`, `--version --pdf-footer` or
  `--pdf-footer` without a value is used
- **THEN** argument parsing exits 2 naming `--pdf-footer` before help/version
  precedence applies, and writes nothing
- **WHEN** `tolkira --capabilities` runs
- **THEN** the schema-1 document has the same bytes, SHA-256, keys, values and
  outputs as the measured pre-change baseline at implementation start, stays
  under 4,096 bytes and deterministic
- **AND** no `--pdf-footer`, `pdfFooter`, `footer` token or `modifiers` field
  appears in it
- **WHEN** `--capabilities --pdf-footer x` or `--capabilities --pdf-footer=` is
  used
- **THEN** the CLI exits 2 with the
  `--capabilities takes no input and no other option` message and writes
  nothing

#### Scenario: Default outputs stay unchanged

- **WHEN** representative fixtures run across supported output options
  (including `--out`, `--json`, `--ci github`, `--ci azure`, `--ci generic`,
  `--ci markdown`, `--email`, `--pdf`, `--manifest`, `--history`, `--index`)
  and report/PDF API calls without `--pdf-footer`
- **THEN** default report HTML, JSON summary, CI, email, history, manifest,
  index, capabilities, `renderPdf` print options and deterministic fake-engine
  bytes (Chromium e2e compares text and page shape, not raw PDF hashes) equal
  the measured pre-change baseline at implementation start
- **AND** no footer text, `footer` option, `pdfFooter` field or catalog key
  appears in default outputs
- **AND** landed sibling PDF option defaults/behavior stay covered by rebasing
  this scenario before implementation and archive
- **AND** the existing main-spec opt-in boundaries remain true without a delta
  change; any coordinator inventory update adds `--pdf-footer` without removing
  landed sibling flags
