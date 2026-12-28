# pdf-export Specification

## Purpose
Opt-in PDF export of the complete report print archive through an optional
Playwright Chromium engine: the same views, details, screenshots and locale as
the HTML report, A4 with 12 mm margins, no browser header/footer and no second
layout.

## Requirements

### Requirement: Generate an opt-in PDF

The CLI SHALL accept `--pdf <file>` and `renderPdf(html, options)` SHALL return bytes; without the flag no PDF is created and HTML default stays unchanged. Default PDF SHALL contain the complete archive (all views/details, screenshots, light palette, fitted tables, A4 portrait, 12 mm margins, no header/footer); opt-in format/header/page-number options extend it while defaults stay unchanged.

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

- **WHEN** opt-in format/header/page-number options are combined with a
  PDF-only run
- **THEN** the options apply to the in-memory HTML archive
- **AND** no report file is created

### Requirement: State the PDF content limits

The PDF SHALL use a fresh report page with no CLI filter state; browser print remains the filtered route. Default paper is A4 portrait with 12 mm margins; Letter is available only via opt-in format; custom paper and landscape remain unsupported. Video/audio are not printable; wide matrices may need browser landscape. Optional header/page numbers add only the requested escaped title/page numbers, never URL/date/path.

#### Scenario: Complete archive

- **WHEN** a report has screenshots and a wide matrix
- **THEN** the PDF contains the screenshots and fits the standard matrix at the
  selected A4/Letter paper
- **AND** video/audio are documented as not printable

#### Scenario: No CLI filter

- **WHEN** the browser report has an active filter and the PDF is generated
- **THEN** the PDF contains the complete archive
- **AND** the browser print remains the filtered route

#### Scenario: Paper and header limits

- **WHEN** `--pdf-format` has an unsupported value or the caller requests a
  custom paper/landscape through an API option
- **THEN** the CLI exits 2 or the API rejects as invalid usage
- **AND** default/Letter printing remains portrait with no browser URL/date
  header or footer

### Requirement: Use an optional Chromium engine

The PDF SHALL use Playwright Chromium through an optional `playwright-core` peer (range `^1.65.0 || ^1.66.0`, `peerDependenciesMeta.optional: true`), imported dynamically and excluded from the default bundle and production SBOM. The default install and runtime dependency surface SHALL stay unchanged. A missing engine SHALL exit 1 with install instructions naming `npm i -D playwright-core@^1.66.0`.

#### Scenario: Missing engine

- **WHEN** `--pdf` runs without `playwright-core` or a Chromium browser
- **THEN** the CLI exits 1 with the install guidance containing `In your project: npm i -D playwright-core@^1.66.0` and `Then: npx playwright-core install chromium-headless-shell` (matching `.github/workflows/ci.yml` `grep -qF` and `test/cli/cli-pdf.test.ts` / `test/tooling/package-pdf.test.ts`)
- **AND** no partial PDF remains

#### Scenario: Default install

- **WHEN** Tolkira is installed without the PDF peer
- **THEN** the default install and the HTML report work as before (`playwright-core` is optional and `npm install --omit=optional` / default consumers without the peer are not broken)
- **AND** the PDF feature is unavailable until the peer is installed

#### Scenario: Project-local engine

- **WHEN** Tolkira is installed globally or run through npx and the peer is only
  in the project working directory
- **THEN** the engine is resolved from that project
- **AND** no browser is launched by the unit/CLI test suite

#### Scenario: Peer range and lockfile alignment on Playwright 1.66.1

- **WHEN** `package.json` and `package-lock.json` are checked
- **THEN** `peerDependencies['playwright-core']` equals `'^1.65.0 || ^1.66.0'`, `peerDependenciesMeta['playwright-core']` is `{ optional: true }`, `devDependencies['playwright']` is `'^1.66.1'` and lockfile `node_modules/playwright-core` resolves to `1.66.1` with matching version in `node_modules/playwright` and `node_modules/@playwright/test` (`1.66.1`)
- **AND** `test/tooling/package-pdf.test.ts` lockfile alignment checks (`engine === core === testRunner` and matching family `1.66`) pass without reintroducing a `1.65.x` lockfile regex, and project-local peers on either 1.65.x or 1.66.x satisfy the declared optional peer range

### Requirement: Keep the PDF render offline

The PDF SHALL make no network request. HTTP(S) subresource requests from caller
HTML SHALL be aborted before the report loads, while inline `data:` URIs render;
the Chromium render itself SHALL be local.

#### Scenario: External image

- **WHEN** caller HTML references an HTTP(S) image
- **THEN** the request is aborted before the report loads
- **AND** inline `data:` images still render in the PDF

### Requirement: Render the print state

The PDF engine SHALL load the report HTML with `page.setContent` (no temporary
file), make lazy images eager, wait for fonts and images, and print with the
print stylesheet and the native `beforeprint` lifecycle. No manual event dispatch
SHALL be required.

#### Scenario: Screenshots and dark palette

- **WHEN** a report with screenshots is exported from a dark screen
- **THEN** the PDF contains the screenshots and the light print palette

#### Scenario: No temporary file

- **WHEN** `renderPdf` renders the HTML
- **THEN** the report content is set directly on the page
- **AND** no report/temp file is written by the function

#### Scenario: Lazy screenshots

- **WHEN** a report has below-the-fold `loading="lazy"` screenshots
- **THEN** the engine sets them eager before waiting for fonts and images
- **AND** a 40-screenshot report completes instead of waiting forever

### Requirement: Bound the PDF render

`page.pdf` SHALL NOT be relied on for a timeout. `page.setContent` SHALL receive
the load timeout; the font/image wait and the print SHALL each be raced against an
explicit deadline. The deadline SHALL default to 300,000 ms and be overridable
through `PdfOptions.timeoutMs` and the CLI's `--pdf-timeout`.

#### Scenario: Large report deadline

- **WHEN** a large report needs more than the default page-load allowance
- **THEN** the five-minute default deadline (or `--pdf-timeout`/`timeoutMs`)
  bounds the font/image wait and the print
- **AND** the print does not fail early

#### Scenario: Stuck font or image wait

- **WHEN** the font/image wait never settles
- **THEN** the deadline rejects the render and closes the browser
- **AND** the CLI exits 1 without a partial PDF

### Requirement: Keep the PDF A4 and header-free

By default the PDF SHALL use `format: 'A4'`, 12 mm `@page` margins, `printBackground`, `preferCSSPageSize` and no header/footer/URL/page number. Opt-in Letter, header and page-number options SHALL be the only deviations; without them the 0.8.0 A4/header-free print state and bytes stay unchanged. The engine SHALL remain Chromium-only; browser print remains the landscape/custom-paper route; custom paper beyond A4/Letter is unsupported.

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
- **AND** A4 remains the default when `--pdf-format` is absent

#### Scenario: Chromium-only

- **WHEN** a PDF is exported
- **THEN** the engine is Chromium
- **AND** the documentation names the Chromium-only limits
- **AND** an unsupported paper/format value exits 2 or rejects in the API
- **AND** custom paper beyond A4/Letter and landscape remain unsupported
  engine/browser-print limits

### Requirement: Write the PDF safely

The PDF path SHALL NOT equal an input, the logo, `--out`, `--ci-out`, `--history`
or `--email`, or lie inside an input directory (canonicalized, case-aware). The
PDF SHALL be written atomically after the report/PDF and before the email,
history, `--ci-out` and stdout. A PDF failure SHALL exit 1 with the PDF path,
keep the report and skip the email/history/`--ci-out`/stdout and leave no
partial PDF.

#### Scenario: Path collision

- **WHEN** `--pdf` resolves to an input, the logo, `--out`, `--ci-out`,
  `--history`, `--email` or a path inside an input directory
- **THEN** the CLI exits 2
- **AND** nothing is written

#### Scenario: PDF failure

- **WHEN** the PDF cannot be written or rendered
- **THEN** the CLI exits 1 and names the PDF path
- **AND** the report stays
- **AND** the email, history, `--ci-out` and stdout outputs are skipped
- **AND** no partial PDF remains

### Requirement: Keep the PDF API small

`renderPdf(html, options)` SHALL return PDF bytes without writing files or launching a server and SHALL use the same optional engine. Options SHALL include optional `timeoutMs` plus additive `format?: 'a4'|'letter'` (default `a4`), `header?`, `pageNumbers?` and `title?` (default `Tolkira report`); invalid values reject before launch/render, defaults preserve 0.8.0, and CLI/API PDFs SHALL match for the same HTML/engine.

#### Scenario: Library use

- **WHEN** a caller passes rendered report HTML
- **THEN** it receives the PDF bytes
- **AND** no output file is written by the function

#### Scenario: Defaults and option validation

- **WHEN** a caller omits the new options
- **THEN** the call uses A4, no header/footer/page numbers and the existing
  timeout default
- **AND** `title` is ignored without `header`
- **WHEN** a caller passes an invalid format/header/pageNumbers/title type
- **THEN** the call rejects with a clear error naming the option
- **AND** no file, server or browser launch occurs for the rejected call

### Requirement: Select A4 or Letter paper for PDF

The CLI SHALL accept `--pdf-format a4|letter` (exact lowercase, default `a4`) only with `--pdf`; invalid values or missing `--pdf` exit 2 before reads/writes. `renderPdf(html, options)` SHALL accept `format?: 'a4' | 'letter'` default `'a4'` and reject invalid values. The format SHALL map to Chromium `A4`/`Letter` with existing margins/print options/offline behavior; without the option PDF options/bytes SHALL remain unchanged.

#### Scenario: Default stays A4

- **WHEN** `--pdf run.pdf` or `renderPdf(html)` runs without the option
- **THEN** Chromium receives `format: 'A4'` with the existing print options
- **AND** output bytes/behavior are unchanged from 0.8.0

#### Scenario: Letter selection

- **WHEN** `--pdf-format letter --pdf run.pdf` is used
- **THEN** Chromium receives `format: 'Letter'`
- **AND** the PDF renders the same complete archive and print palette
- **AND** the API `format: 'letter'` produces the equivalent PDF for the same
  HTML/engine

#### Scenario: Validation

- **WHEN** `--pdf-format A4`, `--pdf-format custom`, an empty value or
  `--pdf-format letter` without `--pdf` is used
- **THEN** the CLI exits 2 naming the option and writes nothing
- **WHEN** the API receives an invalid `format`
- **THEN** `renderPdf` rejects with a clear error naming `format`

### Requirement: Add optional PDF header title and page numbers

The CLI SHALL accept `--pdf-header` and `--pdf-page-numbers` (booleans requiring `--pdf`; else exit 2 before writes); `renderPdf` SHALL accept `header?`, `pageNumbers?` and `title?` (default `Tolkira report`; ignored without header), all default off. Enabled options SHALL set `displayHeaderFooter: true` with a centered escaped/capped title header and/or language-neutral pageNumber/totalPages footer, empty for disabled ones, no URL/date/path; otherwise options/bytes SHALL stay unchanged.

#### Scenario: Default unchanged

- **WHEN** `--pdf run.pdf` runs without `--pdf-header` and
  `--pdf-page-numbers`
- **THEN** Chromium receives `displayHeaderFooter: false` with existing options
- **AND** existing PDF behavior and tests are unchanged

#### Scenario: Header and page-number templates

- **WHEN** `--pdf run.pdf --title "Nightly <Checkout>" --pdf-header
  --pdf-page-numbers` is used
- **THEN** Chromium receives `displayHeaderFooter: true`
- **AND** the header template contains the escaped title text (no raw markup)
  and the footer template contains pageNumber/totalPages spans
- **AND** enabling only one option leaves the other template empty
- **AND** no URL, date or column number appears in either template

#### Scenario: Hostile title and API

- **WHEN** a title contains HTML/script, ANSI/bidi controls, newlines or more
  than 200 code points (CLI or API `title`)
- **THEN** the template contains only sanitized escaped text capped at 200
  code points with an ellipsis, without splitting a surrogate
- **AND** the API defaults to `Tolkira report` when `header: true` and no
  title is given
- **AND** no injected element or attribute is possible

#### Scenario: Validation and composability

- **WHEN** either flag is used without `--pdf`
- **THEN** the CLI exits 2 naming the option and writes nothing
- **AND** the flags compose with `--out`, `--email`, `--json`, `--ci`/
  `--ci-out`, `--manifest`, `--index`, `--locale`, `--pdf-format` and
  `--pdf-timeout` without changing their contracts
