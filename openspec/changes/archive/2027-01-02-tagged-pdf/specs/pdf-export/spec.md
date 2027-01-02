# Spec Delta

## ADDED Requirements

### Requirement: Add opt-in tagged PDF output

`--pdf-tagged`/`tagged?: boolean` SHALL be off by default; off SHALL leave print options and fake/mocked default bytes unchanged (real Chromium compared by shape/markers/pages/MediaBox/text/images). Enabled, on supported Playwright/Chromium versions it SHALL produce best-effort tagged structure with page/MediaBox/text/image parity. It SHALL compose with existing options/outputs without dropping landed siblings and fail without untagged fallback. No PDF/UA or WCAG compliance is claimed.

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

- **WHEN** `--pdf-tagged` is combined with any of `--pdf-format`, `--pdf-paper`/custom `paper` (30–5000 mm each, up to two decimals, mutually exclusive with `--pdf-format`/`format`; never both; orientation follows width × height; narrow 30 mm leaves a 6 mm content box), `--pdf-header`/title, `--pdf-page-numbers`/`pageNumbers`, `--pdf-footer`/`footer` (literal sanitized/escaped/capped text with literal caller-text caveat and no path redaction, centered alone and 12 mm-inset combined row with page numbers, long/wide/narrow wrapping/clipping accepted limit), `--pdf-sandbox`/`chromiumSandbox` (default `chromiumSandbox: false`/`--no-sandbox`; opt-in OS sandbox launch once with no fallback, root/container limits, verified non-root Linux user namespaces and permitting policy, no SUID helper shipped or documented as available, Windows/macOS OS sandbox), `--pdf-timeout`, `--locale` and the `--out`/`--email`/`--json`/`--ci`/`--manifest`/`--index` outputs
- **THEN** the tagged PDF keeps its structure markers and parity, and the format, custom paper, header, page-number, footer-text, sandbox launch mode, locale and timeout options apply as they do without `--pdf-tagged`, preserving the 12 mm `@page` margins/insets
- **AND** a larger tagged PDF triggers the shared landed advisory PDF size warning from `--max-size` (default 10 MB, strict-above exact bytes, one-decimal MiB-as-MB display, plain English in every locale) on a successful CLI write, emitted post-write after the report HTML warning and before the skipped-attachment warning (email/history write failure suppresses it; later `--ci-out`/index/manifest failure occurs after it); there is no new cap, abort, discard, compression, streaming, fallback or API warning, `renderPdf` stays silent and adds no size/warning option, and raising `--max-size` silences both warnings
- **AND** the report HTML and the other outputs keep their bytes and contracts from the same run without `--pdf-tagged`; landed sibling validation, defaults, help lines, docs facts/statuses (B-022/B-028/B-029/B-030 resolved), capabilities byte-identity (1,464 B / `fa405b04…` at prep baseline, schema-1 JSON block byte-equal, `reportWarnMb` shared-default prose, landed rejections) and option inventory stay preserved and additive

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

`docs/PDF.md`, `docs/LIMITATIONS.md` and `docs/AGENT-INTERFACE.md` SHALL state that `--pdf-tagged`/`tagged` is Chromium-only best-effort structure, not a PDF/UA/WCAG compliance claim, with no guaranteed reading order, alt text, tables, links, attachments or screen-reader behavior, no report HTML remediation and required manual validation; they SHALL preserve landed sibling docs/statuses. `--help` SHALL list only the short flag line. A manual spot-check SHALL be recorded before merge.

#### Scenario: Documentation states full scope and non-claims

- **WHEN** `docs/PDF.md`, `docs/LIMITATIONS.md` and `docs/AGENT-INTERFACE.md` are read for `--pdf-tagged`/`tagged`
- **THEN** each states that the option is off by default and produces Chromium-only best-effort tagged structure on supported Playwright/Chromium versions, not a PDF/UA, WCAG or accessibility compliance claim
- **AND** each states that complete reading order, alt text, headings, lists, tables, links, attachments and screen-reader behavior are not guaranteed and that report HTML markup is not remediated
- **AND** `docs/PDF.md` and `docs/AGENT-INTERFACE.md` describe the CLI flag, the API option, composition with landed PDF options (custom paper, footer text, sandbox and advisory size warning), failure behavior without fallback, and that tagged PDFs can be larger
- **AND** stale statements that tagged PDF is only a backlog item (`B-027`) or remains absent are removed from the PDF limits documentation while landed sibling facts/statuses are preserved: `--pdf-paper`/`paper` (30–5000 mm, two decimals, format conflict, orientation, narrow 30 mm = 6 mm content box), `--pdf-footer`/`footer` (literal sanitize/cap/escape and caller-text caveat/no path redaction, centered alone, 12 mm-inset combined row, long/wide/narrow limits), shared `--max-size` CLI-only advisory PDF size warning (default 10 MB, strict-above, ordered post-write, plain English in every locale, API silent), `--pdf-sandbox`/`chromiumSandbox` (default `false`/`--no-sandbox`, no silent fallback, root/container limits, verified non-root user namespaces/no SUID helper, Windows/macOS OS sandbox), `--capabilities` byte-identity/rejections/`reportWarnMb` shared-default prose and resolved B-022/B-028/B-029/B-030 entries; no absence claim for a landed sibling remains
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

The CLI SHALL accept `--pdf <file>` and `renderPdf(html, options)` SHALL return bytes; without the flag no PDF is created and HTML default stays unchanged. Default PDF SHALL contain the complete archive (all views/details, screenshots, light palette, fitted tables, A4 portrait, 12 mm margins, no header/footer, tagged off); opt-in paper/format/header/page-number/footer-text/tagged/sandbox options extend it while defaults and landed sibling options/statuses stay unchanged; the list is additive.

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

By default the PDF SHALL use `format: 'A4'`, 12 mm `@page` margins, `printBackground`, `preferCSSPageSize`, no header/footer/URL/page number and tagged off. Opt-in Letter, custom paper, header, page-number, footer-text, tagged and sandbox options SHALL extend it without changing defaults, landed sibling defaults/statuses or bytes and the list stays additive. Chromium-only; no named landscape option; tagged adds `tagged: true` only.

#### Scenario: A4 and margins

- **WHEN** the PDF is generated without the new options
- **THEN** the A4 MediaBox and 12 mm @page inset are asserted in the PDF test
- **AND** no browser header, footer, URL or page number is added
- **AND** `displayHeaderFooter` is false
- **AND** `page.pdf` receives no `tagged` property, no custom paper dimensions and no footer text; the default output contains no tagged structure markers and launches with the existing unsandboxed Chromium config (`chromiumSandbox: false`/`--no-sandbox` semantics)
- **AND** the landed defaults (12 mm `@page` insets, A4/Letter mapping, paper validation/conflict/orientation, footer literal/sanitize/12 mm-inset limits, sandbox default false/no fallback, shared `--max-size` warning) stay unchanged and no sibling option is dropped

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

- **WHEN** `--pdf-paper 100x150`/`paper` (or fractional/orientation/narrow 30x150 variants) is used or `--pdf-footer`/`footer` is supplied
- **THEN** custom paper passes Chromium `width`/`height` in mm without `format` (30–5000 mm, up to two decimals, orientation as given, narrow 30 mm = 6 mm content box accepted limit), and footer text uses the literal sanitized/escaped/capped footer template with literal caller-text caveat/no path redaction, centered alone or one full-width 12 mm left/right inset flex row with escaped text left and unbroken page numbers right, with existing 12 mm margins/print options and header/page numbers preserved; long/wide footer text may wrap into content and narrow paper may clip/overflow as accepted limits
- **AND** without those options A4, 12 mm insets and empty footer templates stay unchanged
- **AND** `--pdf-paper` requires `--pdf` and with `--pdf-format` rejects/exits 2 naming both before reads or writes without silent precedence
- **AND** `footer` absent/empty/sanitized-empty stays off and non-string API values reject naming `footer` before launch; invalid paper values reject/exit 2 naming `paper`/`--pdf-paper`

#### Scenario: Tagged deviation

- **WHEN** `--pdf-tagged` or `tagged: true` is enabled
- **THEN** the PDF is tagged with the selected A4, Letter or custom paper and the existing margins, footer-text, header/page-number and sandbox options compose unchanged
- **AND** without the option the A4/header-free default, launch config and default bytes stay unchanged

#### Scenario: Sandbox launch keeps the print state

- **WHEN** `renderPdf(html, { chromiumSandbox: true, format: 'letter', header: true, pageNumbers: true, title, timeoutMs })` runs and the CLI uses the same options with `--pdf-sandbox`
- **THEN** Chromium launches once with the OS sandbox enabled (`{ headless: true, chromiumSandbox: true }`) and `page.setContent` receives the same HTML and `page.pdf` receives the same format, header, footer and timeout behavior as the same call without the sandbox
- **AND** the resulting PDF has the same archive content, paper, 12 mm insets and header/footer as the same options without the sandbox; no silent fallback/retry launch occurs
- **AND** a sandboxed launch failure rejects with the landed fixed single-line guidance naming non-root/Linux sandbox support/container/omit option (install guidance takes precedence for a missing engine/browser), the CLI exits 1 naming the PDF path, keeps the report, skips later outputs, leaves no partial PDF and emits no post-write PDF size warning; root lacks sandbox privileges and fails clearly, Linux/container verification uses unprivileged user namespaces with a permitting runtime policy, the headless shell ships no SUID helper and SUID-helper support is not verified or documented as available, and Windows/macOS use their OS sandbox
- **AND** default A4/header-free options, landed sibling defaults and bytes stay unchanged when the sandbox option is absent or `false`, with no `chromiumSandbox` key
- **AND** the landed CLI-only advisory PDF size warning keeps shared `--max-size` (default 10 MB), strict-above/one-decimal MiB-as-MB copy, order after report HTML warning before skipped-attachment warning, plain English in every locale, unchanged bytes/stdout/exit and silent `renderPdf`; `--capabilities` stays schema-1 byte-identical with `reportWarnMb: 10` shared-default prose and landed rejections; the option inventory stays additive for tagged PDF and later siblings and no landed sibling option/status is dropped

#### Scenario: Chromium-only

- **WHEN** a PDF is exported
- **THEN** the engine is Chromium
- **AND** the documentation names the Chromium-only limits
- **AND** an unsupported paper/format value exits 2 or rejects in the API
- **AND** landscape is not a named option; custom paper uses width × height
  dimensions

### Requirement: Keep the PDF API small

`renderPdf(html, options)` SHALL return PDF bytes without writing files or starting a server via the optional engine. Options SHALL include `timeoutMs`, `format?` (`a4`/`letter`, default `a4`), `paper?`, `header?`, `pageNumbers?`, `title?` (default `Tolkira report`), `footer?`, `tagged?` (default false) and `chromiumSandbox?` (default false), plus landed sibling options; the list is additive. Invalid values reject before launch, defaults preserve existing bytes, and CLI/API PDFs SHALL match.

#### Scenario: Library use

- **WHEN** a caller passes rendered report HTML
- **THEN** it receives the PDF bytes
- **AND** no output file is written by the function

#### Scenario: Defaults and option validation

- **WHEN** a caller omits the options
- **THEN** the call uses A4, 12 mm `@page` insets, no custom paper, no header/footer/page numbers, no footer text, tagged off, no OS sandbox launch option (`chromiumSandbox: false`/`--no-sandbox` semantics, no key) and the existing timeout default
- **AND** `title` defaults to `Tolkira report` and is ignored without `header`; `footer` absent/empty/sanitized-empty, `tagged` absent/false, `chromiumSandbox` absent/false and `paper` absent keep defaults; `renderPdf` emits no size warning and adds no size/warning option
- **AND** `page.pdf` receives no `tagged` property and rendered PDFs remain silent on size; landed sibling defaults (`paper` 30–5000 mm/two decimals/conflict/orientation, `footer` sanitize/cap/escape/literal caveat/12 mm-inset row/narrow limits, header/page numbers, `title` default `Tolkira report`, `chromiumSandbox` default false/no fallback) stay unchanged
- **WHEN** a caller passes an invalid format/paper/header/pageNumbers/title/footer/tagged/chromiumSandbox value, or combines `format` with `paper`
- **THEN** the call rejects with a clear error naming the option (both options for the conflict; `tagged`/`chromiumSandbox` must be boolean, `footer` a string, `paper` valid dimensions)
- **AND** invalid values are checked in landed validation order (format/paper conflict first, format, paper, header, pageNumbers, title, footer, chromiumSandbox, then `tagged` after `chromiumSandbox` and before engine import/launch), so combined-invalid precedence is pinned
- **AND** no file, server or browser launch occurs for the rejected call
- **AND** `--capabilities` bytes/SHA stay at the measured pre-change baseline (1,464 B / `fa405b04…` at prep; schema-1 JSON block in `docs/AGENT-INTERFACE.md` byte-equal; `reportWarnMb` shared-default prose and landed rejections preserved; no `tagged`/`pdf-tagged`/`modifiers`)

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
