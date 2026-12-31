# Spec Delta

## MODIFIED Requirements

### Requirement: Keep the PDF A4 and header-free

By default the PDF SHALL use `format: 'A4'`, 12 mm `@page` margins, `printBackground`, `preferCSSPageSize` and no header/footer/URL/page number, keeping the default print state and bytes. Opt-in options SHALL be additive: the sandbox changes only the Chromium launch mode, never HTML, print options or PDF archive, and preserves landed sibling options and defaults. This block SHALL be rebased on landed 0.11.0 siblings and SHALL NOT close the option list or declare siblings unsupported.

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
- **AND** an invalid paper/format value exits 2 or rejects in the API as
  specified by the landed paper/format requirement
- **AND** the sandbox adds no paper or layout limit and preserves landed
  paper/format behavior

#### Scenario: Sandbox launch keeps the print state

- **WHEN** `renderPdf(html, { chromiumSandbox: true, format: 'letter', header:
  true, pageNumbers: true, title, timeoutMs })` runs and the CLI uses the same
  options with `--pdf-sandbox`
- **THEN** Chromium launches with the OS sandbox enabled and `page.setContent`
  receives the same HTML and `page.pdf` receives the same paper, header, footer
  and timeout behavior as the same call without the sandbox
- **AND** every landed 0.11.0 sibling print option/value present at rebase
  (paper, custom footer, tagged PDF as landed) maps identically and is
  preserved, not dropped
- **AND** the resulting PDF has the same archive content, paper and
  header/footer as the same options without the sandbox
- **AND** the CLI-only PDF size warning remains a post-write behavior (not a
  `renderPdf`/print option) and is unchanged by the sandbox option
- **AND** default A4/header-free options, sibling defaults and bytes stay
  unchanged when the sandbox option is absent or `false`

### Requirement: Keep the PDF API small

`renderPdf(html, options)` SHALL return PDF bytes without writing files or starting a server using the same optional engine. Options SHALL include `timeoutMs`, `format?` (default `a4`), `header?`, `pageNumbers?`, `title?` (default `Tolkira report`), `chromiumSandbox?: boolean` (default `false`) and every landed sibling option; this list is additive and SHALL NOT drop siblings. Invalid values reject before launch; defaults preserve behavior and CLI/API PDFs match for the same HTML/engine.

#### Scenario: Library use

- **WHEN** a caller passes rendered report HTML
- **THEN** it receives the PDF bytes
- **AND** no output file is written by the function

#### Scenario: Defaults and option validation

- **WHEN** a caller omits the new options
- **THEN** the call uses the existing default A4/header-free print state, no OS
  sandbox launch option, landed sibling defaults and the existing timeout
  default
- **AND** `title` is ignored without `header`
- **WHEN** a caller passes an invalid format/header/pageNumbers/title,
  `chromiumSandbox`, or landed sibling option value
- **THEN** the call rejects with a clear error naming the option
- **AND** no file, server or browser launch occurs for the rejected call
- **AND** `chromiumSandbox: false` behaves exactly like an omitted value with
  unchanged launch config and bytes

#### Scenario: Sandbox option validation and parity

- **WHEN** `renderPdf(html, { chromiumSandbox: true })` runs with the same
  HTML and options as CLI `--pdf --pdf-sandbox`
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

The sandbox option SHALL change only the Chromium launch mode and SHALL compose unchanged with existing and landed sibling options. It SHALL NOT change CSP, escaping, attachment handling or offline guarantees (HTTP(S) subresources aborted; inline `data:` images render). Documentation on canonical current-doc surfaces SHALL state the default boundary, opt-in model, no-fallback rule, root/container limits and Windows/macOS behavior without documenting unproven helpers as available.

#### Scenario: Option composition and invariants

- **WHEN** `--pdf-sandbox` or `chromiumSandbox: true` is combined with
  `--pdf-header`, `--pdf-page-numbers`, `--pdf-format a4|letter`,
  `--pdf-timeout`, `--title`, `--locale`, `--out`, `--email`, `--json`,
  `--ci`/`--ci-out`, `--history`, `--manifest`, `--index`, `--static`,
  `--baseline`, `--slowest`, `--redact-paths` and any landed 0.11.0 sibling
  option (paper dimensions, custom footer, tagged PDF, email wrap as landed);
  the CLI-only PDF size warning remains a post-write behavior, not an option
- **THEN** only the launch mode changes; report HTML, email, JSON summary, CI,
  history, manifest, index and stdout stay equal to the same run without the
  sandbox flag
- **AND** format, paper, header, footer, page-number, timeout, locale, title
  and landed sibling mappings stay exactly as without the flag, and the PDF
  archive content/paper/header/footer match the same options without the
  sandbox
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
  sibling paper/footer/tagged claims), `docs/LIMITATIONS.md`,
  `docs/PRODUCT.md`, `docs/ARCHITECTURE.md`, `DESIGN.md`, `docs/BACKLOG.md`,
  `docs/DROP-IN-VALIDATION.md`, `docs/adr/0007-optional-pdf-engine.md`,
  `GLOSSARY.md` (stale-list/term check only; exact new-claim assertions exclude
  it) and `SECURITY.md`, with packaged docs noted; comparisons exclude
  historical `docs/CHANGELOG.md` sections and `docs/research/**`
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
- **AND** a stale-list scan over those surfaces (including `docs/CI.md`,
  `docs/COMPATIBILITY.md` and `GLOSSARY.md`) finds no open-B-029,
  "not OS-sandboxed", "no opt-in OS sandbox", "custom paper unsupported",
  "no custom paper", "no custom footer" or "only deviations" claims while the
  default remains documented as unsandboxed
