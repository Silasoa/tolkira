# Spec Delta

## MODIFIED Requirements

### Requirement: Expose renderPdf

`renderPdf(html, options)` SHALL return PDF bytes without files or a server, using the optional engine. It SHALL accept `timeoutMs`, `format?` (`a4`/`letter`, default `a4`), `header?`, `pageNumbers?`, `title?` (default `Tolkira report`), `chromiumSandbox?: boolean` (default `false`) and every landed sibling option; this list is additive and SHALL NOT drop siblings. Defaults preserve behavior; invalid values reject before launch. Sandboxed launch uses `pdf-export` guidance and no fallback.

#### Scenario: API and CLI parity

- **WHEN** the CLI writes a PDF and `renderPdf` is called with the same HTML
- **THEN** the PDFs are equivalent for the same engine
- **AND** no file is written by the API

#### Scenario: Default print state unchanged

- **WHEN** `renderPdf(html)` is called without new options
- **THEN** it uses A4, no header/footer/page numbers, no OS sandbox launch
  option, landed sibling defaults and the existing timeout default
- **AND** output matches the existing default contract

#### Scenario: Opt-in print state parity

- **WHEN** the CLI uses `--pdf-format letter --pdf-header --pdf-page-numbers`
  and any landed sibling options, and `renderPdf` is called with the matching
  `format: 'letter'`, `header: true`, `pageNumbers: true`, landed sibling
  options, title and the same HTML
- **THEN** both produce equivalent PDFs for the same engine with no sibling
  option dropped
- **AND** invalid option values reject/exit 2 before writes as specified in
  `pdf-export`

#### Scenario: Sandbox option validation and parity

- **WHEN** `renderPdf` receives a non-boolean `chromiumSandbox` (null, number,
  string, object, array or function)
- **THEN** it rejects with an error naming `chromiumSandbox` before importing
  or launching the engine
- **AND** `chromiumSandbox: false` and an omitted value both keep the existing
  launch config and bytes
- **WHEN** the CLI uses `--pdf --pdf-sandbox` and `renderPdf` is called with
  `chromiumSandbox: true` for the same HTML and engine
- **THEN** both produce equivalent PDFs on a supported host and both reject/
  exit 1 with the sandbox guidance when the sandbox cannot start
- **AND** no silent fallback launch occurs

### Requirement: Keep default outputs and opt-in boundaries

Without new opt-in flags or `--baseline`, default report HTML, JSON summary, CI, email, PDF, history, manifest and stream HTML SHALL remain byte-identical to 0.8.0 except listed security/bug/label fixes and version surfaces. No new runtime/peer dependency, network call, telemetry or attachment policy change is introduced. Without the sandbox flag, default launch, print options and PDF outputs SHALL equal the measured baseline; the opt-in inventory is additive, rebased on landed siblings.

#### Scenario: Default matrix

- **WHEN** representative fixtures run with `--out`, `--json`, `--ci github`,
  `--ci azure`, `--ci markdown`, `--email`, `--pdf`, `--manifest`, `--history`
  and report API calls without new flags/baseline
- **THEN** all characterisation/golden/hash tests for those surfaces pass
  unchanged except the documented CI/GitHub label/security pins
- **AND** default PDF launch uses no new sandbox key and default PDF options/
  bytes equal the measured pre-change baseline, preserving landed sibling
  defaults
- **AND** no new dependency appears in package metadata
- **AND** no network call is made

#### Scenario: Opt-in flag inventory

- **WHEN** the new opt-in flags (including `--pdf-sandbox` and every landed
  0.11.0 sibling flag such as `--pdf-paper`, `--pdf-footer` and `--pdf-tagged`
  when landed, plus existing `--details`, `--fail-on`, `--index`,
  `--details`-gated locations, `--slowest`, `--email-limit`, `--email-errors`,
  `--pdf-format`, `--pdf-header`, `--pdf-page-numbers`, `--playwright-group-by`
  and `--redact-paths`) are absent
- **THEN** no corresponding new field, line, file, panel, annotation property,
  redaction marker, launch option, warning or exit code appears in default
  outputs
- **AND** the inventory is additive and rebased on landed siblings, including
  `--pdf-sandbox`; no landed sibling flag or option is dropped

## ADDED Requirements

### Requirement: Add the PDF sandbox option

`--pdf-sandbox` SHALL be an off-by-default CLI boolean requiring `--pdf`. Value forms or missing `--pdf` SHALL exit 2 before reads/writes naming `--pdf-sandbox` and `--pdf`; `--capabilities` use exits 2 with the capabilities-alone message. With it, the plan carries `pdfSandbox: true` and forwards `chromiumSandbox: true`; without it, no keys. `--help` SHALL list it; `--capabilities` SHALL stay schema-1 byte-identical and omit it. Landed siblings stay; it joins the additive opt-in inventory.

#### Scenario: Flag validation

- **WHEN** `--pdf-sandbox` is used without `--pdf` (with no other output,
  `--out`, `--email`, `--json`, `--ci github`, `--ci markdown --ci-out`,
  `--manifest`, `--index` or `--baseline`)
- **THEN** the CLI exits 2, writes nothing and names `--pdf-sandbox` and
  `--pdf`
- **WHEN** `--pdf-sandbox=false`, `--pdf-sandbox=true`, `--pdf-sandbox=1` or
  `--pdf-sandbox=` is used
- **THEN** the CLI exits 2 naming `--pdf-sandbox`, not an unknown option, and
  writes nothing
- **WHEN** a broken input, an existing report path and `--out` are combined
  with `--pdf-sandbox` without `--pdf`
- **THEN** the CLI exits 2 before reading the input or replacing the existing
  file, with no parse error and the existing file untouched
- **WHEN** `--pdf '' --pdf-sandbox` is used
- **THEN** the CLI exits 2 with the existing empty-path error naming `--pdf`

#### Scenario: Plan and forwarding

- **WHEN** the plan is built for `--pdf run.pdf`
- **THEN** the plan has no `pdfSandbox` property and `renderPdf` receives no
  `chromiumSandbox` key, with exactly the previous options (including
  `timeoutMs`, `format`, `header`, `pageNumbers` and `title` combinations)
- **WHEN** the plan is built for `--pdf run.pdf --pdf-sandbox`
- **THEN** the plan has `pdfSandbox: true` and `renderPdf` receives
  `{ chromiumSandbox: true }`
- **WHEN** `--pdf-format letter --pdf-timeout 1000 --pdf-header
  --pdf-page-numbers --title "Nightly" --pdf-sandbox` is used, including with
  landed sibling options (paper, custom footer, tagged PDF as landed)
- **THEN** `renderPdf` receives `format: 'letter'`, `timeoutMs: 1000`,
  `header: true`, `title: 'Nightly'`, `pageNumbers: true`,
  `chromiumSandbox: true` and every landed sibling option/value without dropping
  any
- **AND** the PDF is written normally
- **WHEN** only `--pdf run.pdf --pdf-sandbox` is used
- **THEN** the execute-time option guard builds `{ chromiumSandbox: true }`
  (not `undefined`) and with the flag absent no `chromiumSandbox` key is passed
  even when landed sibling options are enabled

#### Scenario: Sandbox failure write order

- **WHEN** `renderPdf` rejects with the sandbox guidance in a run with
  `--out report.html --pdf run.pdf --email email.html --history history.json
  --ci markdown --ci-out summary.md --manifest manifest.json --index index.md
  --pdf-sandbox`
- **THEN** the CLI exits 1, stdout is empty and stderr is one
  `tolkira: Cannot render PDF for run.pdf: <guidance>` line naming the
  sandbox/host requirements
- **AND** the already written report stays
- **AND** the email, history, `--ci-out`, index, manifest and stdout outputs
  are skipped
- **AND** no `run.pdf` or temporary/partial PDF remains and no fallback launch
  is attempted

#### Scenario: Help, capabilities and precedence

- **WHEN** `--help` is requested
- **THEN** the usage text lists `--pdf-sandbox`, states that it is off by
  default and needs `--pdf`, and mentions the OS sandbox
- **WHEN** `tolkira --capabilities` runs
- **THEN** the schema-1 document has the same bytes, SHA-256, outputs, keys
  and values as the measured pre-change baseline, under 4,096 bytes and
  deterministic
- **AND** no `--pdf-sandbox` string and no `pdfSandbox` field appears
- **WHEN** `--capabilities --pdf-sandbox` is used
- **THEN** the CLI exits 2 with the
  `--capabilities takes no input and no other option` message
- **AND** `--help --pdf-sandbox` and `--version --pdf-sandbox` keep their
  precedence

#### Scenario: Composition and default outputs unchanged

- **WHEN** `--pdf report.pdf --pdf-sandbox` runs with `--out`, `--email`,
  `--json`, `--ci`, `--history`, `--manifest`, `--index`, `--locale`,
  `--static`, `--baseline`, `--slowest`, `--redact-paths` and any landed
  0.11.0 sibling option
- **THEN** the report, email, JSON summary, CI text, history, manifest, index
  and machine stdout bytes equal the same run without `--pdf-sandbox`
- **AND** the PDF keeps the complete archive and paper/header/footer/tagged
  and other landed options of the same run without the flag; the CLI-only PDF
  size warning remains a post-write behavior and is unchanged; only the launch
  mode changes
- **WHEN** representative runs use `--pdf` without `--pdf-sandbox`
- **THEN** default report/PDF/JSON/CI/email/history/manifest/index bytes equal
  the measured pre-change baseline and no `chromiumSandbox` option is forwarded
