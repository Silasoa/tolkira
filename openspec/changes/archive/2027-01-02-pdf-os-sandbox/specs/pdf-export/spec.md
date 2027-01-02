# Spec Delta

## MODIFIED Requirements

### Requirement: Keep the PDF A4 and header-free

By default the PDF SHALL use A4, 12 mm `@page` margins, background printing and no header/footer/URL/page number. Opt-in format, paper, header, page-number, footer, sandbox and later options SHALL extend it without changing defaults or the 0.8.0 A4/header-free print state/bytes. Custom paper uses Chromium `width`/`height` mm without `format`; Chromium-only; landscape is not named. The sandbox changes only launch mode; the CLI-only size warning is not an option; the list stays additive.

#### Scenario: A4 and margins

- **WHEN** the PDF is generated without the new options
- **THEN** the A4 MediaBox and 12 mm @page inset are asserted in the PDF test
- **AND** no browser header, footer, URL or page number is added
- **AND** `displayHeaderFooter` is false
- **AND** Chromium receives `format: 'A4'`, `printBackground: true` and
  `preferCSSPageSize: true`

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
- **AND** A4 remains the default when `--pdf-format` and `--pdf-paper` are absent

#### Scenario: Chromium-only

- **WHEN** a PDF is exported
- **THEN** the engine is Chromium
- **AND** the documentation names the Chromium-only limits
- **AND** an invalid paper/format value exits 2 or rejects in the API as
  specified by the landed paper/format requirement
- **AND** invalid footer text exits 2 or rejects in the API naming the option
- **AND** landscape is not a named option; custom paper uses width × height
  dimensions
- **AND** footer template construction adds no network request, file read or
  telemetry and never auto-adds a URL, date or local path; caller-supplied
  footer text stays literal (including any path/URL/date in it) and is not
  path-redacted
- **AND** the sandbox adds no paper or layout limit and preserves landed
  paper/format/footer behavior

#### Scenario: Sandbox launch keeps the print state

- **WHEN** `renderPdf(html, { chromiumSandbox: true, format: 'letter', header:
  true, pageNumbers: true, title, timeoutMs })` runs and the CLI uses the same
  options with `--pdf-sandbox`
- **THEN** Chromium launches with the OS sandbox enabled and `page.setContent`
  receives the same HTML and `page.pdf` receives the same paper, header, footer
  and timeout behavior as the same call without the sandbox
- **AND** every landed sibling print option/value (`--pdf-paper`/`paper`,
  `--pdf-footer`/`footer`, `--pdf-format`/`format`, header/page numbers,
  `--title`, `--pdf-timeout`) and any later sibling that lands before
  implementation (for example tagged PDF when landed) maps identically and is
  preserved, not dropped
- **AND** the resulting PDF has the same archive content, paper and
  header/footer as the same options without the sandbox
- **AND** the CLI-only PDF size warning remains a post-write behavior (not a
  `renderPdf`/print option) with its shared `--max-size` threshold, exact line,
  ordering and unchanged outputs, and is unchanged by the sandbox option
- **AND** default A4/header-free options, sibling defaults and bytes stay
  unchanged when the sandbox option is absent or `false`
- **AND** the option list stays additive for later siblings (for example
  tagged PDF when landed) and is never closed or declares siblings unsupported

### Requirement: Keep the PDF API small

`renderPdf(html, options)` SHALL return PDF bytes without files or a server using the optional engine. Options SHALL include `timeoutMs`, `format?` (default `a4`), `paper?`, `header?`, `pageNumbers?`, `title?` (default `Tolkira report`), `footer?`, `chromiumSandbox?: boolean` (default `false`) and every landed sibling option; the list is additive and SHALL NOT drop siblings. Invalid values reject before launch; defaults preserve behavior; CLI/API PDFs match; the CLI size warning stays CLI-only.

#### Scenario: Library use

- **WHEN** a caller passes rendered report HTML
- **THEN** it receives the PDF bytes
- **AND** no output file is written by the function

#### Scenario: Defaults and option validation

- **WHEN** a caller omits the new options or passes `footer` absent, `''` or
  sanitized-empty text
- **THEN** the call uses the existing default A4/header-free print state
  (`format` default `a4`, no OS sandbox launch option), `title` default
  `Tolkira report`, `chromiumSandbox` default `false`, landed sibling defaults
  (`paper` 30–5000 mm with up to two decimals, `footer` off) and the existing
  timeout default
- **AND** `title` is ignored without `header`
- **WHEN** a caller passes an invalid format/paper/header/pageNumbers/title type
  or value, a non-string `footer`, `chromiumSandbox`, or landed sibling option
  value, or combines `format` with `paper`
- **THEN** the call rejects with a clear error naming the option (both options
  for the `format`/`paper` conflict; the footer error names `footer` and string)
- **AND** no file, server or browser launch occurs for the rejected call
- **AND** `chromiumSandbox: false` behaves exactly like an omitted value with
  unchanged launch config and bytes

#### Scenario: Sandbox option validation and parity

- **WHEN** `renderPdf(html, { chromiumSandbox: true })` runs with the same
  HTML and options as CLI `--pdf --pdf-sandbox`, including with landed sibling
  `--pdf-paper`/`paper` and `--pdf-footer`/`footer` options
- **THEN** both produce equivalent PDFs for the same HTML and engine and
  reject/exit 1 with the sandbox guidance on a host where the sandbox cannot
  start
- **WHEN** `renderPdf` receives a non-boolean `chromiumSandbox` (null, number,
  string, object, array or function)
- **THEN** it rejects with an error naming `chromiumSandbox` before importing
  or launching the engine
- **AND** no PDF bytes or file are produced

## ADDED Requirements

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
  siblings such as tagged PDF or email wrap when they land); the CLI-only PDF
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
  sibling paper/footer claims and any later landed sibling),
  `docs/LIMITATIONS.md`, `docs/PRODUCT.md`, `docs/ARCHITECTURE.md`, `DESIGN.md`,
  `docs/BACKLOG.md`, `docs/DROP-IN-VALIDATION.md`,
  `docs/adr/0007-optional-pdf-engine.md`, `GLOSSARY.md` (stale-list/term check
  only; exact new-claim assertions exclude it: the landed "PDF size warning"
  term is already defined and stays accurate, no new sandbox term is added,
  and no glossary edit is required unless flagged) and `SECURITY.md`, plus one
  `docs/CHANGELOG.md` `[Unreleased]` bullet consistent with sibling entries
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
