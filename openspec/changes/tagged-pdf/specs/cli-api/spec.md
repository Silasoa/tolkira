# Spec Delta

## ADDED Requirements

### Requirement: Add the tagged PDF option

The CLI SHALL accept `--pdf-tagged` as an off-by-default boolean requiring `--pdf`; invalid values, missing `--pdf` or `--capabilities` SHALL exit 2 before reads/writes. Enabled, it SHALL pass `tagged: true` to `renderPdf`; off/unset SHALL omit it and keep default PDF options/fake-engine bytes and other outputs unchanged. `--help` SHALL list the flag, off default, `--pdf`, best-effort structure and no compliance claim; `--capabilities` SHALL stay schema 1 byte-identical without enumerating it.

#### Scenario: Flag validation

- **WHEN** `--pdf-tagged` is used without `--pdf` (with no other output, `--out`, `--json`, `--ci github`, `--ci markdown --ci-out`, `--email`, `--manifest`, `--index` or `--history`)
- **THEN** the CLI exits 2, writes nothing and names `--pdf-tagged` and `--pdf`
- **WHEN** `--pdf-tagged=false`, `--pdf-tagged=true`, `--pdf-tagged=1` or `--pdf-tagged=` is used
- **THEN** the CLI exits 2 naming `--pdf-tagged`, not an unknown option, and writes nothing
- **WHEN** a broken input, existing report/PDF paths and `--pdf-tagged` without `--pdf` are combined
- **THEN** the CLI exits 2 before reading the input or replacing the existing files, with no parse error
- **WHEN** `--pdf '' --pdf-tagged` is used
- **THEN** the CLI exits 2 with the existing empty-path error naming `--pdf`

#### Scenario: Flag composes with landed PDF options and outputs

- **WHEN** `--pdf run.pdf --pdf-tagged` runs alone or with any valid combination of `--out`, `--email`, `--json`, `--ci`, `--manifest`, `--index`, `--locale`, `--pdf-format` or `--pdf-paper` (mutually exclusive; never both), `--pdf-header`, `--pdf-page-numbers`, `--pdf-footer`, `--pdf-sandbox` or `--pdf-timeout`
- **THEN** `renderPdf` receives `{ tagged: true }` together with the other enabled PDF options; `--pdf-tagged` alone forwards `{ tagged: true }` (not `undefined`) and composes with landed sibling options without changing them
- **AND** the tagged PDF is written; report HTML, JSON summary, CI text, email, history, manifest and index bytes equal the same run without `--pdf-tagged`
- **AND** a larger tagged PDF triggers the landed advisory `--max-size` PDF warning on a successful CLI write when present; there is no new cap, abort, compression, fallback or API warning
- **AND** stdout confirmation or machine stdout behaves as before (no new confirmation line; the PDF line is printed only when stdout is free)
- **WHEN** `--pdf run.pdf` runs without `--pdf-tagged`
- **THEN** `renderPdf` receives exactly the previous options with no `tagged` property
- **AND** default PDF options, behavior and deterministic fake/mocked engine bytes stay unchanged

#### Scenario: Help lists the option and capabilities stays byte-identical

- **WHEN** `--help` is requested
- **THEN** the usage text lists `--pdf-tagged`, states that it is off by default and needs `--pdf`, and describes Chromium best-effort tagged structure with no compliance claim
- **AND** the full documentation non-claim list is not required in the short help line
- **WHEN** `tolkira --capabilities` runs
- **THEN** the schema-1 document has the same bytes, SHA-256, outputs, keys and values as the measured pre-change baseline, under 4,096 bytes and deterministic
- **AND** no `--pdf-tagged`/`pdfTagged` string and no `modifiers` field appears
- **WHEN** `--capabilities --pdf-tagged` is used
- **THEN** the CLI exits 2 with the `--capabilities takes no input and no other option` message
- **AND** `--help --pdf-tagged` and `--version --pdf-tagged` keep their precedence

#### Scenario: Default outputs stay unchanged

- **WHEN** representative fixtures run with `--out`, `--pdf`, `--json`, `--ci github`, `--ci azure`, `--ci generic`, `--ci markdown`, `--email`, `--history`, `--manifest`, `--index` and report/PDF API calls without `--pdf-tagged`
- **THEN** default report HTML, JSON summary, CI, email, history, manifest, index, capabilities and `renderPdf` print options/fake-engine bytes equal the measured pre-change baseline at implementation start; real Chromium default output is compared by shape, markers, page count, MediaBox, text and images
- **AND** no `tagged` property, `pdf-tagged` capabilities entry, tagged structure marker, custom-paper/footer-text/sandbox behavior regression or landed sibling pin loss appears in default outputs
- **AND** the existing main-spec opt-in boundaries remain true without a delta change

## MODIFIED Requirements

### Requirement: Expose renderPdf

`renderPdf(html, options)` SHALL return PDF bytes without writing files or launching servers via the optional engine. Options SHALL include `timeoutMs`, `format?` (`a4`/`letter`, default `a4`), `paper?` (mm width/height), `header?`, `pageNumbers?`, `title?`, `footer?` (literal text), `tagged?` (default false) and `chromiumSandbox?` (default false). Defaults SHALL preserve existing behavior; invalid values reject before launch; sandbox and tagged use `pdf-export` rules and no fallback.

#### Scenario: API and CLI parity

- **WHEN** the CLI writes a PDF with supported opt-in PDF options (including landed `--pdf-format` or `--pdf-paper` as valid alternatives, never together, plus `--pdf-header`, `--pdf-page-numbers`, `--pdf-footer`, `--pdf-sandbox` and `--pdf-tagged`) and `renderPdf` is called with the same HTML, equivalent options and engine
- **THEN** the PDFs are equivalent for the same engine
- **AND** no file is written by the API

#### Scenario: Default print state unchanged

- **WHEN** `renderPdf(html)` is called without any new options, or with `paper`, `footer`, `tagged` or `chromiumSandbox` absent or off/default
- **THEN** it uses A4, no custom paper, no header/footer/page numbers or footer text, tagged off, no OS sandbox launch option and the existing timeout default
- **AND** `page.pdf` receives no `tagged` property and output matches the existing default contract and deterministic fake/mocked engine bytes
- **AND** `renderPdf` emits no PDF size warning

#### Scenario: Opt-in print state parity

- **WHEN** the CLI uses `--pdf-format letter --pdf-header --pdf-page-numbers --pdf-footer "<text>" --pdf-tagged` (format Letter without `--pdf-paper`) and `renderPdf` is called with equivalent `format`, `header`, `pageNumbers`, `title`, `footer`, `tagged` and same HTML
- **THEN** both produce equivalent PDFs for the same engine
- **WHEN** the CLI uses `--pdf-paper <w>x<h> --pdf-header --pdf-page-numbers --pdf-footer "<text>" --pdf-tagged` (custom paper without `--pdf-format`) and `renderPdf` is called with equivalent `paper`, `header`, `pageNumbers`, `title`, `footer`, `tagged` and same HTML
- **THEN** both produce equivalent PDFs for the same engine
- **AND** `--pdf-format` and `--pdf-paper` are never passed together; combining them is a validation error (exit 2/reject naming both) per `pdf-export`
- **WHEN** the CLI uses `--pdf --pdf-sandbox` and `renderPdf` is called with `chromiumSandbox: true` for the same HTML and engine
- **THEN** both produce equivalent PDFs on a supported host and both reject/exit 1 with sandbox guidance when the sandbox cannot start, with no silent fallback
- **AND** invalid option values (including non-string `footer`, bad `paper`, `format` with `paper`, non-boolean `tagged` or `chromiumSandbox`) reject/exit 2 before writes as specified in `pdf-export`

#### Scenario: Sandbox option validation and parity

- **WHEN** `renderPdf` receives a non-boolean `chromiumSandbox` (null, number, string, object, array or function)
- **THEN** it rejects with an error naming `chromiumSandbox` before importing or launching the engine
- **AND** no PDF bytes or file are produced
- **AND** `chromiumSandbox: false` and an omitted value both keep the existing launch config and bytes

#### Scenario: Tagged API parity

- **WHEN** `renderPdf(html, { tagged: true })` is called with the same HTML and engine as the CLI `--pdf-tagged` run, including composition with landed paper/footer/sandbox options
- **THEN** both produce equivalent tagged PDFs on supported Playwright/Chromium versions with the same structure markers, page count, MediaBox, extracted text and embedded images
- **AND** `tagged: false` leaves the default options and bytes unchanged
