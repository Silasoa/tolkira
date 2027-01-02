# pdf-export Specification

## Purpose
Opt-in PDF export of the complete report print archive through an optional
Playwright Chromium engine: the same views, details, screenshots and locale as
the HTML report, A4 with 12 mm margins, no browser header/footer and no second
layout.

## Requirements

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

Stale PDF size documentation SHALL be removed and B-028 recorded as resolved: no current doc or snippet SHALL say the size warning only measures report HTML and never the PDF, that the 10 MB report warning is not a PDF size cap, or that no print-size statement applies. `docs/BACKLOG.md` SHALL record the advisory warning slice with hard cap, abort and streaming unsupported, and `docs/CHANGELOG.md` `[0.11.0]` SHALL note it; historical changelog sections and `docs/research/**` are excluded.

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
  streaming still unsupported, and `docs/CHANGELOG.md` has one `[0.11.0]`
  bullet without editing historical sections
- **AND** `docs/BACKLOG.md` preserves the landed B-030 custom-paper and B-022
  footer-text resolved entries and the existing `[0.11.0]` footer bullet
- **AND** the `docs/AGENT-INTERFACE.md` capabilities JSON example stays
  byte-identical to `capabilitiesJson()` and no catalog key is added

### Requirement: Opt in to the Chromium OS sandbox for PDF

CLI `--pdf-sandbox` (off-by-default boolean, only with `--pdf`) and `renderPdf` `chromiumSandbox?: boolean` (default `false`) SHALL be opt-in. Absent or `false` SHALL keep existing launch, print options, bytes and outputs unchanged. `true` SHALL launch Chromium once with `chromiumSandbox: true` and no fallback, retry or relaunch without it. Sandboxed failure SHALL use clear sandbox/host guidance; install guidance for a missing engine or browser SHALL take precedence, without retry or fallback.

#### Scenario: Default stays unsandboxed and unchanged

- **WHEN** `--pdf run.pdf` or `renderPdf(html)` runs with `--pdf-sandbox`
  absent or API `chromiumSandbox` omitted or `false`
- **THEN** Chromium launches with the existing `{ headless: true }` config and
  no new launch option key, keeping Playwright's default `chromiumSandbox:
  false` (`--no-sandbox`) semantics
- **AND** print options, report HTML, PDF bytes/outputs and all other outputs
  equal the measured pre-change baseline
- **AND** no sandboxed launch or fallback is attempted

#### Scenario: Sandboxed launch

- **WHEN** `--pdf run.pdf --pdf-sandbox` or `renderPdf(html, {
  chromiumSandbox: true })` runs on a host that supports the Chromium OS
  sandbox
- **THEN** Chromium is launched exactly once with `chromiumSandbox: true` and
  the existing headless mode (no `--no-sandbox` argument)
- **AND** `page.route` HTTP(S) aborts, `page.setContent`, lazy image/font wait
  and `page.pdf` options match the same call without the sandbox option
- **AND** the PDF is written or returned normally and no fallback launch
  occurs

#### Scenario: Sandbox launch fails without fallback or partial output

- **WHEN** the sandboxed Chromium launch fails (for example as root, without
  Linux sandbox support such as user namespaces, or in a container without
  sandbox privileges)
- **THEN** `renderPdf` rejects with a clear error naming the sandbox, the
  non-root user requirement, Linux sandbox support (user namespaces or another
  verified host-supported mechanism), container privileges and the omit option
  for the unsandboxed default
- **AND** Chromium is not relaunched without the sandbox, and no page or PDF is
  created
- **AND** the CLI exits 1 with `tolkira: Cannot render PDF for <path>:
  <sandbox guidance>` on stderr
- **AND** an already written report stays; email, history, `--ci-out`, index,
  manifest and stdout are skipped
- **AND** no partial or temporary PDF remains

#### Scenario: Missing engine or browser keeps install guidance

- **WHEN** `playwright-core` is missing, or the Chromium browser executable is
  missing while `--pdf-sandbox`/`chromiumSandbox: true` is requested
- **THEN** a missing `playwright-core` fails before any launch with the
  existing install-guidance error and exit 1 contract
- **AND** a missing Chromium browser is detected by the single sandboxed
  launch (launched once with `chromiumSandbox: true`) and maps to the existing
  install-guidance error and exit 1, not the sandbox guidance
- **AND** no retry, fallback or un-sandboxed launch occurs and no partial PDF
  remains

#### Scenario: Failure after a sandboxed launch

- **WHEN** a sandboxed Chromium launches but page load, font/image wait or
  printing fails or times out
- **THEN** the existing PDF error and timeout contract applies (exit 1, browser
  closed in `finally`, no partial PDF)
- **AND** no second launch without the sandbox and no retry occurs

### Requirement: Keep sandbox composition and security claims

The sandbox option SHALL change only the Chromium launch mode and compose unchanged with landed sibling options, preserving the CLI-only PDF size warning (shared `--max-size`, post-write) and schema-1 `--capabilities` byte-identity. It SHALL NOT change CSP, escaping, attachments or offline guarantees. Docs SHALL state the default boundary, opt-in model, no fallback, root/container limits and Windows/macOS behavior without claiming unproven helpers available; the list stays additive.

#### Scenario: Option composition and invariants

- **WHEN** `--pdf-sandbox` or `chromiumSandbox: true` is combined with
  `--pdf-header`, `--pdf-page-numbers`, `--pdf-format a4|letter`,
  `--pdf-paper <width>x<height>`/`paper`, `--pdf-footer <text>`/`footer`,
  `--pdf-timeout`, `--title`, `--locale`, `--out`, `--email`, `--json`,
  `--ci`/`--ci-out`, `--history`, `--manifest`, `--index`, `--static`,
  `--baseline`, `--slowest`, `--redact-paths` and any landed 0.11.0 sibling
  option (`--pdf-paper`/`paper`, `--pdf-footer`/`footer`; later landed
  siblings such as tagged PDF or email wrap); the CLI-only PDF
  size warning remains a post-write behavior sharing `--max-size`, not an
  option or `renderPdf` field
- **THEN** only the launch mode changes; report HTML, email, JSON summary, CI,
  history, manifest, index and stdout stay equal to the same run without the
  sandbox flag
- **AND** format, paper, header, footer, page-number, timeout, locale, title
  and landed sibling mappings stay exactly as without the flag, and the PDF
  archive content/paper/header/footer match the same options without the
  sandbox
- **AND** the CLI-only PDF size warning keeps its shared `--max-size` threshold
  (default 10 MB), exact line, ordering after the report HTML warning and
  before the skipped-attachment warning, unchanged bytes/stdout/exit and
  silent `renderPdf`, and `--capabilities` stays schema-1 byte-identical with
  `defaults.reportWarnMb: 10` described as the shared default and
  `--capabilities --max-size 5` still rejecting
- **AND** HTTP(S) subresources in caller HTML are still aborted before load,
  inline `data:` images still render, and escaped attachment content, CSP
  behavior and no-network/no-telemetry guarantees are unchanged

#### Scenario: Documented security model and host limits

- **WHEN** the canonical current-doc surfaces describe the PDF security model
- **THEN** every surface touched by PDF delivery or security claims is updated
  (not check-if-stale): `README.md`, `llms.txt`, `docs/README.md`,
  `docs/AGENT-SNIPPET.md`, `docs/PDF.md`, `docs/AGENT-INTERFACE.md` (including
  the `renderPdf` option table), `docs/CI.md` (PDF flags and write order),
  `docs/COMPATIBILITY.md` (PDF flags and limit summary, preserving landed
  sibling paper/footer claims and landed siblings),
  `docs/LIMITATIONS.md`, `docs/PRODUCT.md`, `docs/ARCHITECTURE.md`, `DESIGN.md`,
  `docs/BACKLOG.md`, `docs/DROP-IN-VALIDATION.md`,
  `docs/adr/0007-optional-pdf-engine.md`, `GLOSSARY.md` (stale-list/term check
  only; exact new-claim assertions exclude it: the landed "PDF size warning"
  term is already defined and stays accurate, no new sandbox term is added,
  and no glossary edit is required unless flagged) and `SECURITY.md`, plus one
  `docs/CHANGELOG.md` `[0.11.0]` bullet consistent with sibling entries
  (historical sections untouched), with packaged docs noted; comparisons
  exclude historical `docs/CHANGELOG.md` sections and `docs/research/**`
- **AND** they state that the default keeps `chromiumSandbox: false`
  (`--no-sandbox`) with the CSP plus escaped-attachment boundary and
  container/VM advice for untrusted attachments
- **AND** they state that `--pdf-sandbox`/`chromiumSandbox: true` enables the
  Chromium OS sandbox as defense-in-depth with no silent fallback, that root
  lacks sandbox privileges and fails clearly, and that a container needs a
  non-root user with Linux sandbox support (for example unprivileged user
  namespaces) and a permitting runtime policy
- **AND** any mention of the SUID sandbox helper SHALL be provisional and SHALL
  NOT present it as available until the non-root Linux proof verifies it
- **AND** they note Windows/macOS use their OS sandbox mechanisms and keep the
  option off by default
- **AND** they preserve the landed sibling docs facts/statuses: `--pdf-paper`/
  `paper` (30–5000 mm, two decimals, format conflict, orientation follows
  width × height, narrow 30 mm/6 mm content box), `--pdf-footer`/`footer`
  (sanitize/cap/escape, literal caller-text caveat without path redaction,
  centered alone, 12 mm-inset combined footer row, long/wide/narrow limits),
  header/page numbers, advisory PDF size warning (shared `--max-size`, exact
  line, order, rounding example, plain English in every locale including
  `--locale de`, silent API, no cap/streaming), `--capabilities`
  byte-identity/`reportWarnMb` shared prose and resolved B-030/B-022/B-028
  entries
- **AND** the landed size-warning text that "`PdfOptions` is unchanged and adds
  no size or warning option" (`docs/PDF.md`, `docs/AGENT-INTERFACE.md`) is
  reworded to drop `is unchanged`/`unchanged` while retaining that `PdfOptions`
  adds no size or warning option, the silent API and the CLI-only warning,
  keeping `test/docs/pdf-size-warning-docs.test.ts` green (its `:263` option
  guard covers `docs/PDF.md`; the AGENT-INTERFACE silent/warning assertions
  around `:290–293` cover that rewording)
- **AND** a stale-list scan over those surfaces (including `docs/CI.md`,
  `docs/COMPATIBILITY.md` and `GLOSSARY.md`) finds no open-B-029,
  "not OS-sandboxed", "no opt-in OS sandbox", "custom paper unsupported",
  "no custom paper", "no custom footer" or "only deviations" claims while the
  default remains documented as unsandboxed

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
