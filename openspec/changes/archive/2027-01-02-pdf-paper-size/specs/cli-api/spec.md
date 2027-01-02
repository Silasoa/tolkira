# Spec Delta

## MODIFIED Requirements

### Requirement: Expose renderPdf

The package SHALL export `renderPdf(html, options)`, returning PDF bytes without writing files or launching a server, using the same optional engine. It SHALL accept `timeoutMs` and additive PDF options including `format?: 'a4'|'letter'` (default `a4`), `paper?: { widthMm: number; heightMm: number }`, `header?`, `pageNumbers?` (default false) and `title?` (default `Tolkira report`). Defaults SHALL preserve 0.8.0; invalid values and `format` with `paper` reject before rendering.

#### Scenario: API and CLI parity

- **WHEN** the CLI writes a PDF and `renderPdf` is called with the same HTML
- **THEN** the PDFs are equivalent for the same engine
- **AND** no file is written by the API

#### Scenario: Default print state unchanged

- **WHEN** `renderPdf(html)` is called without new options
- **THEN** it uses A4, no header/footer/page numbers and the existing timeout
  default
- **AND** output matches the 0.8.0 contract

#### Scenario: Opt-in print state parity

- **WHEN** the CLI uses `--pdf-format letter --pdf-header --pdf-page-numbers`
  and `renderPdf` is called with `format: 'letter', header: true,
  pageNumbers: true`, title and the same HTML
- **THEN** both produce equivalent PDFs for the same engine
- **WHEN** the CLI uses `--pdf-paper 100x150` and `renderPdf` is called with
  `paper: { widthMm: 100, heightMm: 150 }`, header/pageNumbers and the same
  HTML
- **THEN** both produce equivalent PDFs for the same engine
- **AND** invalid option values reject/exit 2 before writes as specified in
  `pdf-export`
- **AND** out-of-range, non-finite, over-precision or wrongly typed paper
  values reject/exit 2 naming `paper`/`--pdf-paper`, and `format` with `paper`
  rejects/exits 2 naming both before launch or writes

### Requirement: Keep default outputs and opt-in boundaries

Without new opt-in flags or `--baseline`, default report HTML, JSON summary, CI, email, PDF, history, manifest and stream HTML SHALL remain byte-identical to 0.8.0 except listed security/bug/label fixes and version surfaces. No new runtime/peer dependency, network call, telemetry or attachment policy change is introduced.

#### Scenario: Default matrix

- **WHEN** representative fixtures run with `--out`, `--json`, `--ci github`,
  `--ci azure`, `--ci markdown`, `--email`, `--manifest`, `--history` and report
  API calls without new flags/baseline
- **THEN** all characterisation/golden/hash tests for those surfaces pass
  unchanged except the documented CI/GitHub label/security pins
- **AND** no new dependency appears in package metadata
- **AND** no network call is made

#### Scenario: Opt-in flag inventory

- **WHEN** the new flags (`--details`, `--fail-on`, `--index`, `--details`-gated
  locations, `--slowest`, `--email-limit`, `--email-errors`, `--pdf-format`,
  `--pdf-paper`, `--pdf-header`, `--pdf-page-numbers`, `--playwright-group-by`,
  `--redact-paths`) are absent
- **THEN** no corresponding new field, line, file, panel, annotation property,
  redaction marker or exit code appears in default outputs

## ADDED Requirements

### Requirement: Add the PDF paper size option

The CLI SHALL accept `--pdf-paper <width>x<height>` in millimetres only with `--pdf`, mutually exclusive with `--pdf-format`. Malformed, zero, negative, non-finite, over-precision or out-of-range values (outside 30–5000 mm), a missing `--pdf`, or both options together SHALL exit 2 before reads/writes and write nothing. `--help` SHALL list the flag; `--capabilities` SHALL stay schema-1 byte-identical and not enumerate it.

#### Scenario: Flag validation and boundaries

- **WHEN** `--pdf-paper` is `100x150`, `30x30`, `5000x5000`, `100.5x150.25`,
  `215.9x279.4`, `100.00x150.0` or the equals form `--pdf-paper=100x150` with
  `--pdf`
- **THEN** the CLI exits 0 and passes the parsed `{ widthMm, heightMm }` paper
  dimensions to `renderPdf`
- **WHEN** a value reaches `parsePdfPaper` and is malformed (`100`, `100x`,
  `x150`, `100x150x200`, `100X150`, `100 x 150`, `100,5x150`, `.5x150`,
  `100.123x150`, `+100x150`, `1e2x150`, empty or an invalid equals form), zero
  or negative (`0x150`, `100x0`, `--pdf-paper=-100x150`,
  `--pdf-paper=-1x150`), non-finite (`NaNx150`, `Infinityx150`), out of range
  (`29.99x150`, `100x5000.01`, `5001x100`) or hostile control/newline text
- **THEN** the CLI exits 2 naming `--pdf-paper` with its syntax and 30–5000 /
  two-decimal bounds, rendering the value one-lined with no raw control or
  newline, before reading input or writing files
- **WHEN** `parseArgs` fails before value parsing: a missing value (`--pdf-paper`
  at the end), an option-followed value (`--pdf-paper --pdf ...`, ambiguous),
  a space-form leading-dash value (`--pdf-paper -100x150`, ambiguous), or bare
  `--help --pdf-paper`
- **THEN** the CLI exits 2 before reads/writes; the `parseArgs` error message
  (`planCli` failure message / first `tolkira: ...` stderr line) names
  `--pdf-paper` without the syntax/bounds wording, while full `runCli` stderr
  appends `USAGE` containing the `--pdf-paper` help line with
  millimetres/bounds; `--pdf-paper -100x150` is parse-time, while
  `--pdf-paper=-100x150` reaches `parsePdfPaper` and carries the syntax/bounds
  message
- **AND** tests assert the `planCli` message / first error line, not
  whole-stderr absence of syntax/bounds wording
- **WHEN** a broken input and an existing output file are combined with an
  invalid `--pdf-paper` value
- **THEN** the CLI exits 2 before parsing the input or replacing the existing
  file, naming `--pdf-paper`, not an input parse error
- **AND** no PDF or other output is created and `renderPdf` is not called

#### Scenario: Requires PDF and conflicts with --pdf-format

- **WHEN** `--pdf-paper 100x150` is used without `--pdf` (with no other output,
  `--out`, `--json`, `--email`, `--ci github`, `--ci markdown --ci-out`,
  `--manifest` or `--index`)
- **THEN** the CLI exits 2 naming `--pdf-paper` and the missing `--pdf`, writes
  nothing and does not satisfy the at-least-one-output rule
- **WHEN** both raw option values `--pdf-paper 100x150` and `--pdf-format a4`
  (or `letter` or any other value) are present with `--pdf`
- **THEN** the CLI exits 2 naming both options and that they cannot be
  combined, before value parsing or reads/writes, with no silent precedence for
  either value
- **AND** `--pdf-format a4` or `--pdf-format letter` without `--pdf-paper`
  keeps its existing plan, options and output
- **AND** value-bearing `--help --pdf-paper nonsense` and
  `--version --pdf-paper nonsense` keep precedence and exit 0, while bare
  `--help --pdf-paper` (missing value) exits 2 from `parseArgs`

#### Scenario: Plan and output composition

- **WHEN** `--pdf-paper 100x150` is used with `--pdf` and any of `--out`,
  `--email`, `--json`, `--ci`/`--ci-out`, `--manifest`, `--index`, `--locale`,
  `--static`, `--title`, `--pdf-header`, `--pdf-page-numbers` or
  `--pdf-timeout`
- **THEN** `planCli` carries `pdfPaper: { widthMm: 100, heightMm: 150 }` and no
  `pdfFormat`, and `renderPdf` receives `{ paper: { widthMm: 100, heightMm: 150 } }`
  composed with the other requested PDF options, including when `--pdf-paper`
  is the only PDF option (the `writePdf` undefined-options guard includes
  `paper !== undefined`)
- **AND** the report, JSON summary, CI, email, history, manifest, index and
  stdout confirmation bytes equal the same run without `--pdf-paper`
- **AND** no paper field appears in the manifest or summary and the write order
  stays report → PDF → email → history → `--ci-out` → index → manifest → stdout
- **WHEN** `--pdf-paper` is absent
- **THEN** `planCli`/`CliPlan` has no `pdfPaper` property and the default
  `renderPdf` call options and PDF bytes equal the measured pre-change baseline

#### Scenario: Help lists the option and capabilities stays byte-identical

- **WHEN** `--help` is requested
- **THEN** the usage text lists `--pdf-paper <width>x<height>` immediately after
  the `--pdf-format` line, with millimetres, the 30–5000 bounds and two-decimal
  limit, the `--pdf` requirement and that it cannot be combined with
  `--pdf-format`
- **WHEN** `tolkira --capabilities` runs
- **THEN** the schema-1 document has the same bytes, SHA-256, outputs, keys and
  values as the measured pre-change baseline, under 4,096 bytes and
  deterministic
- **AND** no `--pdf-paper`/`pdfPaper` string or modifier field appears
- **WHEN** `--capabilities --pdf-paper 100x150` is used
- **THEN** the CLI exits 2 with the
  `--capabilities takes no input and no other option` message

#### Scenario: Default outputs stay unchanged

- **WHEN** representative fixtures run with `--pdf`, `--pdf-format a4|letter`,
  `--out`, `--json`, `--ci`, `--email`, `--manifest`, `--history`,
  `--index` and PDF API calls without `--pdf-paper`/`paper`
- **THEN** default A4/Letter PDF print options and bytes, report HTML, JSON
  summary, CI, email, history, manifest and index bytes equal the measured
  pre-change baseline at implementation start
- **AND** `--pdf-paper` is never added to `capabilities`, default options,
  report HTML, summaries, manifests, CI, email or history
- **AND** existing S17/S18 PDF format, header, timeout, path and offline
  behavior stays unchanged
