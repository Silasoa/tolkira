# Spec Delta

## MODIFIED Requirements

### Requirement: Generate an opt-in PDF

The CLI SHALL accept `--pdf <file>` and `renderPdf(html, options)` SHALL return bytes; without the flag no PDF is created and HTML default stays unchanged. Default PDF SHALL contain the complete archive (all views/details, screenshots, light palette, fitted tables, A4 portrait, 12 mm margins, no header/footer); opt-in format/paper, header, page-number and footer-text options extend it while defaults stay unchanged.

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

- **WHEN** opt-in PDF options such as format, custom paper dimensions
  (`--pdf-paper <width>x<height>`/`paper: { widthMm, heightMm }`), header,
  page numbers and footer text (`--pdf-footer <text>`/`footer`) are combined
  with a PDF-only run
- **THEN** the options apply to the in-memory HTML archive
- **AND** the footer text renders in the generated PDF
- **AND** custom paper, format, header and page-number options keep their
  landed contracts (custom paper maps to Chromium `width`/`height` mm without
  `format`; format and paper remain mutually exclusive; defaults unchanged)
- **AND** no report file is created

### Requirement: State the PDF content limits

PDF SHALL use a fresh page with no CLI filter; browser print stays the filtered route. Default paper is A4 portrait, 12 mm margins; opt-in format selects Letter, opt-in paper selects millimetre dimensions (orientation follows width × height), and landscape is not named. Video/audio do not print; wide matrices may need landscape or wider paper; narrow paper can wrap or clip. Optional header/page numbers/footer add only requested escaped text and never auto-add URL/date/path or unrequested title.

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

- **WHEN** `--pdf-format` has an unsupported value, `--pdf-paper` is malformed,
  outside 30–5000 mm, has more than two decimals or is combined with
  `--pdf-format`, or the caller requests an unsupported landscape paper option
  through the CLI or API
- **THEN** the CLI exits 2 or the API rejects as invalid usage naming the option
  (both options for the paper/format conflict)
- **AND** default A4 and Letter printing remain portrait with no browser
  URL/date header or footer
- **AND** `--pdf-paper 150x100` is accepted as a landscape-shaped page because
  dimensions are used as given, without a named landscape option
- **AND** narrow custom paper (for example 30 mm width leaves a 6 mm content box
  after 12 mm margins) can wrap or clip wide matrices
- **WHEN** `--pdf-footer`/`footer` is combined with `--pdf-page-numbers`/
  `pageNumbers` or `--pdf-header`/`header`
- **THEN** the footer shows only the requested literal escaped footer text
  and/or the page numbers, and the header shows only the requested title
- **AND** no URL, date, local path or report title is auto-added to the footer,
  while caller-supplied footer text stays literal after escaping (paths, URLs
  or dates in it are not path-redacted)
- **WHEN** footer text is a non-string API value or an invalid CLI value
- **THEN** the API rejects naming `footer` and the CLI exits 2 naming
  `--pdf-footer` as specified in the footer requirements

### Requirement: Keep the PDF A4 and header-free

By default the PDF SHALL use `format: 'A4'`, 12 mm `@page` margins, `printBackground`, `preferCSSPageSize` and no header/footer/URL/page number. Opt-in format, custom paper, header, page-number, footer and later options SHALL extend it without changing defaults; without them the 0.8.0 A4/header-free print state and bytes stay unchanged. Custom paper passes Chromium `width`/`height` mm without `format`; Chromium-only; landscape is not a named option.

#### Scenario: A4 and margins

- **WHEN** the PDF is generated without the new options
- **THEN** the A4 MediaBox and 12 mm @page inset are asserted in the PDF test
- **AND** no browser header, footer, URL or page number is added
- **AND** `displayHeaderFooter` is false

#### Scenario: Opt-in Letter and header/footer

- **WHEN** `--pdf-format letter` is used
- **THEN** Chromium receives `format: 'Letter'` and the Letter page box is
  asserted in the PDF test
- **WHEN** `--pdf-header` or `--pdf-page-numbers` is enabled without non-empty
  footer text
- **THEN** `displayHeaderFooter` is true and only the requested title/page
  number templates are populated (the other template stays empty)
- **WHEN** non-empty `--pdf-footer`/`footer` text is enabled
- **THEN** `displayHeaderFooter` is true and the footer template contains only
  the requested escaped/capped literal footer text and, when page numbers are
  also enabled, the fixed `pageNumber`/`totalPages` spans
- **AND** the header template stays empty unless `--pdf-header`/`header` is
  enabled
- **AND** A4 remains the default when `--pdf-format` and `--pdf-paper` are
  absent

#### Scenario: Chromium-only

- **WHEN** a PDF is exported
- **THEN** the engine is Chromium
- **AND** the documentation names the Chromium-only limits
- **AND** an unsupported paper/format value exits 2 or rejects in the API
- **AND** invalid footer text exits 2 or rejects in the API naming the option
- **AND** landscape is not a named option; custom paper uses width × height
  dimensions
- **AND** footer template construction adds no network request, file read or
  telemetry and never auto-adds a URL, date or local path; caller-supplied
  footer text stays literal (including any path/URL/date in it) and is not
  path-redacted

### Requirement: Add optional PDF header title and page numbers

The CLI SHALL accept `--pdf-header` and `--pdf-page-numbers` (booleans requiring `--pdf`; else exit 2 before writes); `renderPdf` SHALL accept `header?`, `pageNumbers?` and `title?`, all default off. Enabled options SHALL set `displayHeaderFooter: true` with a centered escaped/capped title header and/or language-neutral pageNumber/totalPages footer, composing with footer text per `Add optional PDF footer text`; no template SHALL auto-add URL, date or path; otherwise options/bytes stay unchanged.

#### Scenario: Default unchanged

- **WHEN** `--pdf run.pdf` runs without any opt-in PDF chrome option (no
  header, page numbers or footer text)
- **THEN** Chromium receives `displayHeaderFooter: false` with existing options
- **AND** existing PDF behavior and tests are unchanged

#### Scenario: Header and page-number templates

- **WHEN** `--pdf run.pdf --title "Nightly <Checkout>" --pdf-header
  --pdf-page-numbers` is used
- **THEN** Chromium receives `displayHeaderFooter: true`
- **AND** the header template contains the escaped title text (no raw markup)
  and the footer template contains pageNumber/totalPages spans
- **AND** without footer text, enabling only one of the two options leaves the
  other template empty
- **AND** no URL, date or column number is auto-added to either template;
  caller-supplied title/footer text stays literal and is not path-redacted

#### Scenario: Hostile title and API

- **WHEN** a title contains HTML/script, ANSI/bidi controls, newlines or more
  than 200 code points (CLI or API `title`)
- **THEN** the template contains only sanitized escaped text capped at 200
  code points with an ellipsis, without splitting a surrogate
- **AND** the API defaults to `Tolkira report` when `header: true` and no
  title is given
- **AND** `title` is ignored without `header` and the header template stays
  empty unless header is enabled
- **AND** no injected element or attribute is possible

#### Scenario: Validation and composability

- **WHEN** either flag is used without `--pdf`
- **THEN** the CLI exits 2 naming the option and writes nothing
- **AND** the flags compose with other PDF and output options (including
  report/email/JSON/CI/index/manifest, locale, `--pdf-format`/`--pdf-paper`,
  timeout and footer text as supported) without changing their contracts or
  dropping landed sibling behavior

### Requirement: Keep the PDF API small

`renderPdf(html, options)` SHALL return PDF bytes without writing files or launching a server using the same optional engine. Options SHALL include `timeoutMs` and additive `format?: 'a4'|'letter'` (default `a4`), `paper?: { widthMm: number; heightMm: number }`, `header?`, `pageNumbers?` (default false), `title?` (default `Tolkira report`) and `footer?: string`; invalid values, non-string `footer` and `format` with `paper` reject before launch; defaults preserve 0.8.0; CLI/API PDFs SHALL match.

#### Scenario: Library use

- **WHEN** a caller passes rendered report HTML
- **THEN** it receives the PDF bytes
- **AND** no output file is written by the function

#### Scenario: Defaults and option validation

- **WHEN** a caller omits the new options or passes `footer` absent, `''` or
  sanitized-empty text
- **THEN** the call uses A4, no header/footer/page numbers and the existing
  timeout default
- **AND** `title` is ignored without `header`
- **AND** absent or sanitized-empty footer leaves the default print options and
  deterministic fake-engine bytes unchanged (Chromium e2e compares text and page
  shape, not raw PDF hashes)
- **WHEN** a caller passes an invalid format/paper/header/pageNumbers/title type
  or value, a non-string `footer`, or combines `format` with `paper`
- **THEN** the call rejects with a clear error naming the option (both options
  for the `format`/`paper` conflict; the footer error names `footer` and string)
- **AND** no file, server or browser launch occurs for the rejected call

## ADDED Requirements

### Requirement: Add optional PDF footer text

The CLI SHALL accept `--pdf-footer <text>` and `renderPdf` SHALL accept `footer?: string` as opt-in PDF-only literal footer text, default off. Use the header-title sanitize/cap/escape rules; no placeholder expands, no catalog key is added, and a defined non-string `footer` rejects before launch. Without footer text, defaults and existing templates stay unchanged; non-empty text sets `displayHeaderFooter: true` and composes with landed sibling PDF options; CLI/API PDFs SHALL match.

#### Scenario: Footer text alone

- **WHEN** `--pdf run.pdf --pdf-footer "Confidential – nightly build"` or
  `renderPdf(html, { footer: 'Confidential – nightly build' })` runs without
  `--pdf-page-numbers`/`pageNumbers`
- **THEN** Chromium receives `displayHeaderFooter: true` and a centered 8px
  footer template containing only the escaped/capped literal footer text
- **AND** the footer template contains no `pageNumber` or `totalPages` span
- **AND** the PDF contains the footer text on every page and no page number,
  URL, date, local path or report title is auto-added
- **AND** the header template stays empty unless `header` is enabled
- **AND** the footer text is literal user text, the same in English and
  German locales, with no catalog key
- **AND** CLI and API produce equivalent PDFs for the same HTML and engine

#### Scenario: Footer text composes with page numbers and header

- **WHEN** `--pdf-footer "Confidential"` is combined with
  `--pdf-page-numbers` and/or `--pdf-header` (or API
  `footer: 'Confidential'` with `pageNumbers: true` and/or `header: true`)
- **THEN** Chromium receives `displayHeaderFooter: true`
- **AND** the footer template is one full-width 8px flex row inset 12 mm left
  and right (`width:100%;box-sizing:border-box;padding:0 12mm`) with the footer
  text left (`min-width:0`, `overflow-wrap:anywhere`) and the unbroken
  `pageNumber` / `totalPages` spans right (`flex:none`, `white-space:nowrap`)
  in that order, so the two template regions do not overlap and stay inside
  the 12 mm left/right print margins on A4/Letter
- **AND** realistic footer text fits A4/Letter, while Chromium renders footer
  templates at the paper width so very long or wide text may wrap at that
  width and extend upward into page content; on narrow custom paper from landed
  sibling `pdf-paper-size` (for example 30 mm width) footer text may clip or
  overflow and unbroken page numbers clip or overflow rather than wrap
  (accepted limit, checked in UXR/evidence; keep footer text short)
- **AND** page-number order and format, and the centered `/` footer when only
  page numbers are enabled, stay unchanged
- **WHEN** footer text is enabled without `pageNumbers`
- **THEN** no `pageNumber` or `totalPages` span appears
- **WHEN** header text is also enabled
- **THEN** the header keeps only the escaped/capped title template and footer
  text never duplicates or replaces it
- **WHEN** footer text is composed with landed `--pdf-paper <width>x<height>`
  or `paper: { widthMm, heightMm }`
- **THEN** custom paper keeps its width/height mm mapping without `format`, its
  30–5000 mm/two-decimal validation, its conflict with format and its
  orientation-follows-dimensions behavior

#### Scenario: Footer off and empty stay unchanged

- **WHEN** `--pdf-footer`/`footer` is absent, or supplied as `''`,
  whitespace-only, control-only or bidi-only text that sanitizes empty
- **THEN** no footer text is rendered; when header and pageNumbers are also off,
  Chromium receives the default print options with `displayHeaderFooter:
  false` (or the requested A4/Letter/custom-paper options with `width`/`height`
  mm and no `format`), no template keys and unchanged A4/Letter/custom-paper
  print options and deterministic fake-engine bytes (Chromium e2e compares
  text and page shape, not raw PDF hashes)
- **AND** when `pageNumbers` is enabled, the footer template equals the existing
  page-number-only template
- **AND** when `header` is enabled, the header-only output is unchanged
- **WHEN** `--pdf-header --title ''` is used (existing header behavior)
- **THEN** `displayHeaderFooter` is true with an empty header template, showing
  that header empty-enablement differs from sanitized-empty footer text (which
  is footer off and leaves defaults unchanged when no other chrome option is on)
- **WHEN** `--pdf-footer ''` or a whitespace-only value is passed on the CLI
- **THEN** it is accepted as a valid string value, still requires `--pdf`, and
  behaves as footer off

#### Scenario: Sanitization, escaping and injection hardening

- **WHEN** footer text contains ANSI/OSC sequences, C0/C1 controls, bidi
  marks, tabs, newlines, CRLF, repeated spaces, U+2028/U+2029, markup, quotes,
  ampersands, `</span><img src=x onerror="alert(1)">`, `<script>`,
  `<span class="pageNumber"></span>`, `${page}`, `{page}`, `%p` or a local path
- **THEN** the ANSI/OSC/controls/bidi are stripped, remaining whitespace
  collapses to single spaces and edges are trimmed
- **AND** the result is HTML-escaped and hardened so the raw footer template
  contains no injected element, attribute, comment or ` onerror=` sequence
- **AND** markup, placeholder-like syntax and path text render as literal text;
  no Chromium placeholder is added from user text and no `${...}`, `{...}` or
  `%...` is expanded
- **AND** the footer template contains only Tolkira's own `pageNumber`/
  `totalPages` spans when pageNumbers is enabled; Tolkira never auto-adds a
  URL, date or local path, while caller-supplied footer text stays literal
  after sanitization/escaping (including any path/URL/date in it) and is not
  path-redacted
- **AND** footer template construction adds no network request, file read or
  telemetry

#### Scenario: Cap and Unicode boundaries

- **WHEN** footer text has exactly 200 Unicode code points (ASCII, accented
  non-ASCII characters, CJK or emoji)
- **THEN** it renders unchanged without an ellipsis
- **WHEN** footer text has 201 or more code points, including an ASCII tail, a
  surrogate-pair emoji at the cap boundary or markup that escapes to longer
  HTML
- **THEN** it renders the first 200 code points plus `…` (201 rendered code
  points including the ellipsis, matching the header title), without splitting
  a surrogate pair
- **AND** no U+FFFD, lone surrogate or tail text appears
- **WHEN** footer text contains non-ASCII Unicode such as German umlauts, CJK
  or emoji
- **THEN** it is preserved as literal UTF-8 text without transliteration or
  normalization in the same form for English and German locales

#### Scenario: API validation and parity

- **WHEN** `renderPdf` receives `footer` as null, a number, boolean, object,
  array or function, with or without other chrome options
- **THEN** it rejects with an error naming `footer` and string before launching
  the Chromium engine, browser or print
- **AND** no PDF is returned or written
- **WHEN** the CLI uses `--pdf-footer <text>` and `renderPdf` is called with
  `footer: <text>`, the same HTML, other options and engine
- **THEN** the resulting PDFs are equivalent
