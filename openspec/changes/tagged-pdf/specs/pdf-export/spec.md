# Spec Delta

## ADDED Requirements

### Requirement: Add opt-in tagged PDF output

`--pdf-tagged`/`tagged?: boolean` SHALL be off by default; off SHALL leave print options and fake/mocked default bytes unchanged (real Chromium compared by shape, markers, pages, MediaBox, text and images). Enabled, on supported Playwright/Chromium versions it SHALL produce best-effort tagged structure with page/MediaBox/text/image parity to the untagged render. It SHALL compose with existing PDF options/outputs and fail without untagged fallback. No PDF/UA or WCAG compliance is claimed.

#### Scenario: Default stays untagged and unchanged

- **WHEN** `--pdf run.pdf` runs without `--pdf-tagged`, or `renderPdf(html)` / `renderPdf(html, { tagged: false })` is called
- **THEN** `page.pdf` receives the existing print options with no `tagged` property and the fixed fake/mocked engine bytes are returned/written unchanged
- **AND** with real Chromium, default behavior is compared by print options, absence of structure markers, shape, page count, MediaBox, extracted text and embedded images rather than cross-run byte hashes (Chromium PDF metadata/IDs vary)
- **AND** the default Chromium output on supported versions contains no `/StructTreeRoot`, `/MarkInfo` or `/StructElem` structure markers and keeps its existing content

#### Scenario: Tagged output has structure markers and content parity

- **WHEN** `--pdf run.pdf --pdf-tagged` or `renderPdf(html, { tagged: true })` runs on a report fixture with headings, lists, tables, links and images
- **THEN** on supported Playwright/Chromium versions Chromium receives `tagged: true` and the PDF contains `/StructTreeRoot`, `/MarkInfo` with `/Marked true`, `/StructParents`/`/ParentTree` entries and `/StructElem` elements
- **AND** the tagged PDF has the same page count, MediaBox, whitespace-normalized extracted text and embedded image count as the untagged render for the same HTML and engine
- **AND** the CLI and API produce equivalent tagged output (markers, page count, MediaBox, text and images) for the same HTML and engine
- **AND** the PDF remains the complete print archive with screenshots and present views/details

#### Scenario: Engine acceptance is not runtime structure validation

- **WHEN** the installed engine accepts `tagged: true` but emits no structure markers, or rejects the option
- **THEN** Tolkira does not parse or validate PDF structure at runtime: accepted output is returned/written as engine bytes with no fallback, and rejection follows the tagged print failure scenario
- **AND** marker assertions on supported Playwright/Chromium versions and manual validation cover this limit; runtime detection of a marker-less engine is out of scope

#### Scenario: Tagged composes with landed PDF options and outputs

- **WHEN** `--pdf-tagged` is combined with any of `--pdf-format`, `--pdf-paper`/custom `paper` (mutually exclusive with `--pdf-format`/`format`; never both), `--pdf-header`/title, `--pdf-page-numbers`/`pageNumbers`, `--pdf-footer`/`footer`, `--pdf-sandbox`/`chromiumSandbox`, `--pdf-timeout`, `--locale` and the `--out`/`--email`/`--json`/`--ci`/`--manifest`/`--index` outputs
- **THEN** the tagged PDF keeps its structure markers and parity, and the format, custom paper, header, page-number, footer-text, sandbox launch mode, locale and timeout options apply as they do without `--pdf-tagged`
- **AND** a larger tagged PDF triggers the advisory PDF size warning from `--max-size` when that landed sibling is present on a successful CLI write; there is no new cap, abort, compression, fallback or API warning
- **AND** the report HTML and the other outputs keep their bytes and contracts from the same run without `--pdf-tagged`

#### Scenario: Tagged print failure

- **WHEN** Chromium or Playwright rejects the `tagged` option or `page.pdf` fails while `tagged: true`
- **THEN** `renderPdf` rejects with the engine error and launches no second untagged print
- **AND** the CLI exits 1 naming the PDF path, keeps an already written report, skips the email, history, `--ci-out`, index, manifest and stdout outputs, and leaves no partial PDF
- **AND** no silent fallback to an untagged PDF is attempted

#### Scenario: Report HTML, assets and offline behavior stay unchanged

- **WHEN** reports are rendered with and without `--pdf-tagged` from a fixture with screenshots, inline data images and HTTP(S) link targets
- **THEN** the report HTML bytes and markup are identical
- **AND** no report CSS, client script, catalog key or locale string is added or changed for tagging
- **AND** HTTP(S) subresources are still aborted before load, inline data images render, the same screenshots are embedded, and no new network request, file read or HTML attribute is added
- **AND** any proven report-markup semantic defect is recorded as a separate follow-up rather than bundled into this change

### Requirement: State tagged PDF limits and manual validation

`docs/PDF.md`, `docs/LIMITATIONS.md` and `docs/AGENT-INTERFACE.md` SHALL state that `--pdf-tagged`/`tagged` is Chromium-only best-effort structure, not a PDF/UA/WCAG compliance claim, with no guaranteed reading order, alt text, tables, links, attachments or screen-reader behavior, no report HTML remediation and required manual validation. `--help` SHALL list only the flag, off default, `--pdf`, best-effort structure and no compliance claim. A manual spot-check SHALL be recorded before merge.

#### Scenario: Documentation states full scope and non-claims

- **WHEN** `docs/PDF.md`, `docs/LIMITATIONS.md` and `docs/AGENT-INTERFACE.md` are read for `--pdf-tagged`/`tagged`
- **THEN** each states that the option is off by default and produces Chromium-only best-effort tagged structure on supported Playwright/Chromium versions, not a PDF/UA, WCAG or accessibility compliance claim
- **AND** each states that complete reading order, alt text, headings, lists, tables, links, attachments and screen-reader behavior are not guaranteed and that report HTML markup is not remediated
- **AND** `docs/PDF.md` and `docs/AGENT-INTERFACE.md` describe the CLI flag, the API option, composition with landed PDF options (custom paper, footer text, sandbox and advisory size warning), failure behavior without fallback, and that tagged PDFs can be larger
- **AND** stale statements that tagged PDF is only a backlog item (`B-027`) or remains absent are removed from the PDF limits documentation while landed sibling statuses (B-022/B-028/B-029/B-030 as resolved by their changes) are preserved
- **AND** manual reading-order and screen-reader validation is stated as required

#### Scenario: Help line stays short

- **WHEN** `--help` is read
- **THEN** the `--pdf-tagged` line lists the flag, off default, the `--pdf` requirement, Chromium best-effort structure and no compliance claim
- **AND** the full documentation non-claim list (reading order, alt text, tables, links, attachments, report HTML remediation and manual validation) is not required in `--help`

#### Scenario: Manual reading-order and screen-reader spot-check

- **WHEN** a tagged PDF generated from a representative report fixture on supported Playwright/Chromium versions is manually checked before merge
- **THEN** the change evidence records the host, Playwright/Chromium version, PDF reader or screen-reader tool and fixture, the reading-order/text spot-check and screen-reader result, and residual limits
- **AND** the evidence explicitly states that the manual spot-check is a best-effort check and not a compliance certification
- **AND** automated marker/parity tests are recorded as necessary but not sufficient evidence for accessibility

## MODIFIED Requirements

### Requirement: Generate an opt-in PDF

The CLI SHALL accept `--pdf <file>` and `renderPdf(html, options)` SHALL return bytes; without the flag no PDF is created and HTML default stays unchanged. Default PDF SHALL contain the complete archive (all views/details, screenshots, light palette, fitted tables, A4 portrait, 12 mm margins, no header/footer); opt-in paper, format, header, page-number, footer-text, tagged and sandbox options extend it while defaults stay unchanged.

#### Scenario: PDF next to a report

- **WHEN** `--pdf run.pdf` is used with `--out report.html`
- **THEN** the report and the PDF are written
- **AND** the PDF contains Report, Details and Trends as present and every detail
- **AND** default options remain A4, 12 mm margins, tagged off and no browser header/footer

#### Scenario: PDF alone

- **WHEN** `--pdf run.pdf` is the only report output
- **THEN** the report HTML is rendered in memory for the PDF without being
  written
- **AND** the PDF is written
- **AND** no report file is left behind

#### Scenario: PDF option composition

- **WHEN** opt-in paper, format, header, page-number, footer-text, tagged or
  sandbox options are combined with a PDF-only run
- **THEN** the options apply when printing the in-memory report HTML
- **AND** no report file is created

### Requirement: Keep the PDF A4 and header-free

By default the PDF SHALL use `format: 'A4'`, 12 mm `@page` margins, `printBackground`, `preferCSSPageSize`, no header/footer/URL/page number and tagged off. Opt-in Letter, custom paper, header, page-number, footer-text, tagged and Chromium sandbox options compose as documented; sandbox changes only launch mode. Without them defaults and bytes stay unchanged. Chromium-only; no named landscape option; custom paper uses width/height mm without `format`; tagged adds `tagged: true` only.

#### Scenario: A4 and margins

- **WHEN** the PDF is generated without the new options
- **THEN** the A4 MediaBox and 12 mm @page inset are asserted in the PDF test
- **AND** no browser header, footer, URL or page number is added
- **AND** `displayHeaderFooter` is false
- **AND** `page.pdf` receives no `tagged` property, no custom paper dimensions and no footer text; the default output contains no tagged structure markers and launches with the existing unsandboxed Chromium config

#### Scenario: Opt-in Letter and header/footer

- **WHEN** `--pdf-format letter` is used
- **THEN** Chromium receives `format: 'Letter'` and the Letter page box is
  asserted in the PDF test
- **WHEN** `--pdf-header`, `--pdf-page-numbers` or `--pdf-footer` is enabled
- **THEN** `displayHeaderFooter` is true and only the requested header/footer
  templates are populated (unrequested templates stay empty, except footer
  text and page numbers compose when both are requested)
- **AND** A4 remains the default when `--pdf-format` and `--pdf-paper` are absent

#### Scenario: Custom paper and footer text stay opt-in

- **WHEN** `--pdf-paper 100x150`/`paper` is used or `--pdf-footer`/`footer` is supplied
- **THEN** custom paper passes Chromium `width`/`height` in mm without `format` and footer text uses the literal escaped/capped footer template, with existing margins/print options and header/page numbers preserved
- **AND** without those options A4 and empty footer templates stay unchanged
- **AND** `--pdf-paper` with `--pdf-format` rejects/exits 2 naming both before reads or writes

#### Scenario: Tagged deviation

- **WHEN** `--pdf-tagged` or `tagged: true` is enabled
- **THEN** the PDF is tagged with the selected A4, Letter or custom paper and the existing margins, footer-text, header/page-number and sandbox options compose unchanged
- **AND** without the option the A4/header-free default, launch config and default bytes stay unchanged

#### Scenario: Sandbox launch keeps the print state

- **WHEN** `renderPdf(html, { chromiumSandbox: true, format: 'letter', header: true, pageNumbers: true, title, timeoutMs })` runs and the CLI uses the same options with `--pdf-sandbox`
- **THEN** Chromium launches with the OS sandbox enabled and `page.setContent` receives the same HTML and `page.pdf` receives the same format, header, footer and timeout behavior as the same call without the sandbox
- **AND** the resulting PDF has the same archive content, paper and header/footer as the same options without the sandbox
- **AND** default A4/header-free options and bytes stay unchanged when the sandbox option is absent or `false`

#### Scenario: Chromium-only

- **WHEN** a PDF is exported
- **THEN** the engine is Chromium
- **AND** the documentation names the Chromium-only limits
- **AND** an unsupported paper/format value exits 2 or rejects in the API
- **AND** landscape is not a named option; custom paper uses width × height
  dimensions

### Requirement: Keep the PDF API small

`renderPdf(html, options)` SHALL return PDF bytes without writing files or starting a server via the optional engine. Options SHALL include `timeoutMs`, `format?` (`a4`/`letter`, default `a4`), `paper?` (mm width/height), `header?`, `pageNumbers?`, `title?`, `footer?` (literal text), `tagged?` (default false) and `chromiumSandbox?` (default false); invalid values reject before launch, defaults preserve existing bytes, and CLI/API PDFs SHALL match.

#### Scenario: Library use

- **WHEN** a caller passes rendered report HTML
- **THEN** it receives the PDF bytes
- **AND** no output file is written by the function

#### Scenario: Defaults and option validation

- **WHEN** a caller omits the options
- **THEN** the call uses A4, no custom paper, no header/footer/page numbers, no footer text, tagged off, no OS sandbox launch option and the existing timeout default
- **AND** `title` is ignored without `header`; `footer` absent or sanitized-empty, `tagged` absent/false, `chromiumSandbox` absent/false and `paper` absent keep defaults; `renderPdf` emits no size warning
- **AND** `page.pdf` receives no `tagged` property and rendered PDFs remain silent on size
- **WHEN** a caller passes an invalid format/paper/header/pageNumbers/title/footer/tagged/chromiumSandbox value, or combines `format` with `paper`
- **THEN** the call rejects with a clear error naming the option (both options for the conflict)
- **AND** no file, server or browser launch occurs for the rejected call

#### Scenario: Sandbox option validation and parity

- **WHEN** `renderPdf` receives a non-boolean `chromiumSandbox` (null, number, string, object, array or function)
- **THEN** it rejects with an error naming `chromiumSandbox` before importing or launching the engine
- **AND** no PDF bytes or file are produced
- **WHEN** the CLI uses `--pdf --pdf-sandbox` and `renderPdf` is called with `chromiumSandbox: true` for the same HTML and engine
- **THEN** both produce equivalent PDFs on a supported host and both reject/exit 1 with the sandbox guidance when the sandbox cannot start
- **AND** no silent fallback launch occurs

#### Scenario: Tagged API parity

- **WHEN** `renderPdf(html, { tagged: true })` is called with the same HTML and engine as the CLI `--pdf-tagged` run, including composition with landed paper/footer/sandbox options and `format`, `header`, `pageNumbers`, `title` and `timeoutMs`
- **THEN** both produce equivalent tagged PDFs on supported Playwright/Chromium versions with the same structure markers, page count, MediaBox, extracted text and embedded images
- **AND** `tagged: false` leaves the default options and bytes unchanged
