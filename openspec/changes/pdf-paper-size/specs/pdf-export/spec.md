# Spec Delta

## MODIFIED Requirements

### Requirement: Generate an opt-in PDF

The CLI SHALL accept `--pdf <file>` and `renderPdf(html, options)` SHALL return bytes; without the flag no PDF is created and HTML default stays unchanged. Default PDF SHALL contain the complete archive (all views/details, screenshots, light palette, fitted tables, A4 portrait, 12 mm margins, no header/footer); opt-in PDF options, including format, custom paper dimensions, header and page numbers, extend it while defaults stay unchanged.

#### Scenario: PDF next to a report

- **WHEN** `--pdf run.pdf` is used with `--out report.html`
- **THEN** the report and the PDF are written
- **AND** the PDF contains Report, Details and Trends as present and every detail
- **AND** default options remain A4, 12 mm margins and no browser header/footer

#### Scenario: PDF alone

- **WHEN** `--pdf run.pdf` is the only report output
- **THEN** the report HTML is rendered in memory for the PDF without being
  written
- **AND** the PDF is written
- **AND** no report file is left behind

#### Scenario: PDF option composition

- **WHEN** opt-in PDF options such as format, custom paper dimensions, header
  and page numbers are combined with a PDF-only run
- **THEN** the options apply to the in-memory HTML archive
- **AND** no report file is created

### Requirement: State the PDF content limits

PDF SHALL use a fresh page with no CLI filter state; browser print stays the filtered route. Default paper is A4 portrait, 12 mm margins; opt-in format selects Letter and paper dimensions select a custom page (orientation follows width × height); landscape is not a named option. Video/audio do not print; wide matrices may need landscape or wider paper; narrow custom paper can wrap or clip them. Optional header/page numbers add only the requested escaped title/page numbers, never URL/date/path.

#### Scenario: Complete archive

- **WHEN** a report has screenshots and a wide matrix
- **THEN** the PDF contains the screenshots
- **AND** the standard matrix fits the selected A4 or Letter paper; wider custom
  paper may fit it, while narrow custom paper (for example 30 mm) may wrap or
  clip the matrix and need a wider paper or browser print
- **AND** video/audio are documented as not printable

#### Scenario: No CLI filter

- **WHEN** the browser report has an active filter and the PDF is generated
- **THEN** the PDF contains the complete archive
- **AND** the browser print remains the filtered route

#### Scenario: Paper and header limits

- **WHEN** `--pdf-format` has an unsupported value, `--pdf-paper` is invalid or
  combined with `--pdf-format`, or the caller requests an unsupported landscape
  paper option through the CLI or API
- **THEN** the CLI exits 2 or the API rejects as invalid usage
- **AND** default A4 and Letter printing remain portrait with no browser
  URL/date header or footer
- **AND** `--pdf-paper 150x100` is accepted as a landscape-shaped page because
  dimensions are used as given, without a named landscape option

### Requirement: Keep the PDF A4 and header-free

By default the PDF SHALL use `format: 'A4'`, 12 mm `@page` margins, `printBackground`, `preferCSSPageSize` and no header/footer/URL/page number. Opt-in PDF options, including format, custom paper, header, page numbers and later siblings, SHALL extend it without changing defaults; without them the 0.8.0 A4/header-free print state and bytes stay unchanged. Custom paper SHALL pass Chromium `width`/`height` in mm without `format`; the engine is Chromium-only and landscape is not a named option.

#### Scenario: A4 and margins

- **WHEN** the PDF is generated without the new options
- **THEN** the A4 MediaBox and 12 mm @page inset are asserted in the PDF test
- **AND** no browser header, footer, URL or page number is added
- **AND** `displayHeaderFooter` is false

#### Scenario: Opt-in Letter and header/footer

- **WHEN** `--pdf-format letter` is used
- **THEN** Chromium receives `format: 'Letter'` and the Letter page box is
  asserted in the PDF test
- **WHEN** `--pdf-header` or `--pdf-page-numbers` is enabled
- **THEN** `displayHeaderFooter` is true and only the requested title/page
  number templates are populated (the other template stays empty)
- **AND** A4 remains the default when `--pdf-format` and `--pdf-paper` are
  absent

#### Scenario: Chromium-only

- **WHEN** a PDF is exported
- **THEN** the engine is Chromium
- **AND** the documentation names the Chromium-only limits
- **AND** an unsupported paper/format value exits 2 or rejects in the API
- **AND** landscape is not a named option; custom paper uses width × height
  dimensions

### Requirement: Keep the PDF API small

`renderPdf(html, options)` SHALL return PDF bytes without writing files or launching a server, using the same optional engine. Options SHALL include `timeoutMs` and additive options including `format?: 'a4'|'letter'` (default `a4`), `paper?: { widthMm: number; heightMm: number }`, `header?`, `pageNumbers?` and `title?` (default `Tolkira report`); invalid values reject before launch, `format` with `paper` rejects, defaults preserve 0.8.0, and CLI/API PDFs SHALL match for the same HTML/engine.

#### Scenario: Library use

- **WHEN** a caller passes rendered report HTML
- **THEN** it receives the PDF bytes
- **AND** no output file is written by the function

#### Scenario: Defaults and option validation

- **WHEN** a caller omits the new options
- **THEN** the call uses A4, no header/footer/page numbers and the existing
  timeout default
- **AND** `title` is ignored without `header`
- **WHEN** a caller passes an invalid format/paper/header/pageNumbers/title type
  or value, or combines `format` with `paper`
- **THEN** the call rejects with a clear error naming the option (both options
  for the conflict)
- **AND** no file, server or browser launch occurs for the rejected call

## ADDED Requirements

### Requirement: Select a custom PDF paper size

`--pdf-paper <width>x<height>` SHALL be accepted only with `--pdf` and not with `--pdf-format`; `renderPdf` SHALL accept `paper?: { widthMm: number; heightMm: number }` and reject it combined with `format`. Both dimensions SHALL be decimals from 30 to 5000 mm with at most two decimals and map to Chromium `width`/`height` in mm with existing margins, print options and header/footer. Width × height is used as given (orientation follows it); no named landscape option is added.

#### Scenario: Custom paper mapping

- **WHEN** `--pdf run.pdf --pdf-paper 100x150` or
  `renderPdf(html, { paper: { widthMm: 100, heightMm: 150 } })` runs
- **THEN** Chromium receives `width: '100mm'`, `height: '150mm'`, no `format`
  key, `printBackground: true`, `preferCSSPageSize: true` and the unchanged
  `displayHeaderFooter` state, with the existing 12 mm `@page` margins
- **AND** `preferCSSPageSize: true` keeps its semantics: the report declares no
  CSS page size, so the validated dimensions apply, while caller HTML that
  declares `@page { size }` still takes priority
- **AND** `--pdf-header`, `--pdf-page-numbers` and `--pdf-timeout` keep their
  existing templates, values and behavior
- **AND** the Chromium PDF MediaBox is about 283.46 × 425.20 pt (millimetres ×
  72 / 25.4) within ±2 pt, with 12 mm insets within ±2 pt, and includes the
  report text and screenshots
- **AND** the API and CLI produce equivalent PDFs for the same HTML and engine,
  including when `--pdf-paper` is the only requested PDF option (the CLI passes
  `{ paper: { widthMm, heightMm } }`, not undefined)

#### Scenario: Fractional dimensions and orientation

- **WHEN** `--pdf-paper 100.5x150.25` or `215.9x279.4` is used, or the API
  passes the same fractional `widthMm`/`heightMm` values
- **THEN** Chromium receives `width: '100.5mm'`, `height: '150.25mm'` or
  `width: '215.9mm'`, `height: '279.4mm'`, without trailing zeros or exponent
  notation
- **AND** the MediaBox is about 284.88 × 425.91 pt or 612 × 792 pt within
  ±2 pt
- **WHEN** `--pdf-paper 150x100` or `297x210` is used
- **THEN** the dimensions are used as given (width × height), so the MediaBox
  is landscape-shaped (width greater than height) without a landscape flag

#### Scenario: CLI paper validation boundaries

- **WHEN** `--pdf` is used with `--pdf-paper 100x150`, `30x30`, `5000x5000`,
  `100.5x150.25`, `215.9x279.4` or `100.00x150.0`
- **THEN** the CLI accepts the value and passes the parsed millimetre dimensions
  to `renderPdf`
- **WHEN** a value reaches `parsePdfPaper` and is malformed (`100`, `100x`,
  `x150`, `100x150x200`, `100X150`, `100 x 150`, `100,5x150`, `.5x150`,
  `100.123x150`, `+100x150`, `1e2x150`, empty, or an invalid equals form),
  zero or negative (`0x150`, `100x0`, `--pdf-paper=-100x150`,
  `--pdf-paper=-1x150`), non-finite (`NaNx150`, `Infinityx150`), out of range
  (`29.99x150`, `100x5000.01`, `5001x100`) or hostile control/newline text
- **THEN** the CLI exits 2 naming `--pdf-paper` with its millimetre syntax and
  30–5000/two-decimal bounds, rendering the value one-lined with no raw
  control or newline, before reading input or writing files
- **AND** `renderPdf` is not called and no PDF or other output is created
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
- **AND** value-bearing `--help --pdf-paper nonsense` and
  `--version --pdf-paper nonsense` keep precedence and exit 0

#### Scenario: Without PDF export and format conflict

- **WHEN** `--pdf-paper 100x150` is used without `--pdf` (alone, or with
  `--out`, `--json`, `--email`, `--ci`, `--manifest` or `--index`)
- **THEN** the CLI exits 2 naming `--pdf-paper` and `--pdf` before reads or
  writes, and nothing is written
- **WHEN** `--pdf-paper 100x150` and `--pdf-format a4` (or `letter`) are used
  together with `--pdf`
- **THEN** the CLI exits 2 naming both options and that they cannot be
  combined, before reads or writes, with no silent precedence
- **AND** neither option alone changes the default A4 options or bytes

#### Scenario: API paper validation

- **WHEN** `renderPdf` receives `paper` as null, an array, a non-object, a
  missing `widthMm` or `heightMm`, a non-number, `NaN`, `Infinity`, zero, a
  negative number, a value below 30 or above 5000 mm, or a value with more
  than two decimals (for example `{ widthMm: 100.123, heightMm: 150 }`)
- **THEN** it rejects with an error naming `paper` before launching the engine
- **WHEN** `renderPdf` receives both `format` and `paper` (including
  `format: 'a4'`)
- **THEN** it rejects with an error naming both `format` and `paper` before
  launching the engine
- **AND** `{ paper: undefined }` and `{ format: undefined, paper: valid }`
  follow the default or paper path without rejection

#### Scenario: Defaults, help and capabilities unchanged

- **WHEN** neither `--pdf-paper` nor `format`/`paper` is supplied (including
  `renderPdf(html)`, `{}`, `{ format: undefined }`, `{ format: 'a4' }` and
  `--pdf-format a4|letter`)
- **THEN** Chromium receives the same A4/Letter print options and the default
  PDF options and bytes equal the measured pre-change baseline
- **AND** `--pdf-paper`/`pdfPaper` is absent from `planCli`/`CliPlan` and every
  manifest, summary or schema unless passed, and its presence adds no manifest
  field
- **WHEN** `tolkira --capabilities` runs
- **THEN** the schema-1 document stays byte-identical to the measured
  pre-change baseline, does not enumerate `--pdf-paper`, and
  `--capabilities --pdf-paper 100x150` exits 2 with the no-other-option message
- **WHEN** `--help` is requested
- **THEN** it lists `--pdf-paper <width>x<height>` immediately after the
  `--pdf-format` line, with millimetres, the 30–5000 bounds and two-decimal
  limit, the `--pdf` requirement and its mutual exclusion with `--pdf-format`
