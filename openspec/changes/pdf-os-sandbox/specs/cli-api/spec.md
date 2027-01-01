# Spec Delta

## MODIFIED Requirements

### Requirement: Expose renderPdf

`renderPdf(html, options)` SHALL return PDF bytes without files or a server with the optional engine, accepting `timeoutMs`, `format?` (`a4`/`letter`), `paper?`, `header?`, `pageNumbers?`, `title?`, `footer?`, `chromiumSandbox?: boolean` and every landed sibling option; the list is additive and SHALL NOT drop siblings. Defaults preserve behavior; invalid values reject before launch; CLI/API parity covers landed paper/footer; sandbox uses `pdf-export` guidance with no fallback.

#### Scenario: API and CLI parity

- **WHEN** the CLI writes a PDF (including with `--pdf-footer <text>`, landed
  sibling `--pdf-paper <width>x<height>`, `--pdf-sandbox`, or their combinations)
  and `renderPdf` is called with the same HTML, equivalent options and engine
- **THEN** the PDFs are equivalent for the same engine
- **AND** no file is written by the API

#### Scenario: Default print state unchanged

- **WHEN** `renderPdf(html)` is called without new options, or with `footer`
  absent or sanitized-empty
- **THEN** it uses A4, no header/footer/page numbers, no OS sandbox launch
  option, landed sibling defaults and the existing timeout default
- **AND** output matches the existing default contract

#### Scenario: Opt-in print state parity

- **WHEN** the CLI uses `--pdf-format letter --pdf-header --pdf-page-numbers`
  and any landed sibling options (`--pdf-paper`/`paper`, `--pdf-footer`/`footer`),
  and `renderPdf` is called with the matching `format: 'letter'`,
  `header: true`, `pageNumbers: true`, landed sibling options, title and the
  same HTML
- **THEN** both produce equivalent PDFs for the same engine with no sibling
  option dropped
- **AND** invalid option values (including a non-string `footer`) reject/exit 2
  before writes as specified in `pdf-export`
- **AND** out-of-range, non-finite, over-precision or wrongly typed paper
  values reject/exit 2 naming `paper`/`--pdf-paper`, and `format` with `paper`
  rejects/exits 2 naming both before launch or writes

#### Scenario: Sandbox option validation and parity

- **WHEN** `renderPdf` receives a non-boolean `chromiumSandbox` (null, number,
  string, object, array or function)
- **THEN** it rejects with an error naming `chromiumSandbox` before importing
  or launching the engine
- **AND** `chromiumSandbox: false` and an omitted value both keep the existing
  launch config and bytes
- **WHEN** the CLI uses `--pdf --pdf-sandbox` and `renderPdf` is called with
  `chromiumSandbox: true` for the same HTML and engine, including with landed
  sibling paper/footer/header/page-number options
- **THEN** both produce equivalent PDFs on a supported host and both reject/
  exit 1 with the sandbox guidance when the sandbox cannot start
- **AND** no silent fallback launch occurs

### Requirement: Keep default outputs and opt-in boundaries

Without new opt-in flags or `--baseline`, default report, summary, CI, email, PDF, history, manifest and stream HTML SHALL remain byte-identical to 0.8.0 except listed fixes/version surfaces. No new runtime/peer dependency, network, telemetry or attachment policy change is introduced. Without the sandbox flag, default outputs, landed sibling behavior and the CLI-only PDF size warning SHALL equal the measured baseline; schema-1 `--capabilities` stays byte-identical and the inventory additive.

#### Scenario: Default matrix

- **WHEN** representative fixtures run with `--out`, `--json`, `--ci github`,
  `--ci azure`, `--ci markdown`, `--email`, `--pdf`, `--manifest`, `--history`
  and report API calls without new flags/baseline
- **THEN** all characterisation/golden/hash tests for those surfaces pass
  unchanged except the documented CI/GitHub label/security pins
- **AND** default PDF launch uses no new sandbox key and default PDF options/
  bytes equal the measured pre-change baseline, preserving landed sibling
  defaults and the CLI-only post-write PDF size warning behavior
- **AND** no new dependency appears in package metadata
- **AND** no network call is made

#### Scenario: Opt-in flag inventory

- **WHEN** the new opt-in flags (including `--pdf-sandbox` and every landed
  0.11.0 sibling flag such as `--pdf-paper` and `--pdf-footer`, plus later
  siblings such as `--pdf-tagged` or email wrap when landed, and existing
  `--details`, `--fail-on`, `--index`, `--details`-gated locations, `--slowest`,
  `--email-limit`, `--email-errors`, `--pdf-format`, `--pdf-header`,
  `--pdf-page-numbers`, `--playwright-group-by` and `--redact-paths`) are
  absent
- **THEN** no corresponding new field, line, file, panel, annotation property,
  redaction marker, launch option, warning or exit code appears in default
  outputs, while landed sibling options, the CLI-only PDF size warning behavior
  and resolved sibling statuses stay preserved
- **AND** the inventory is additive and rebased on landed siblings, including
  `--pdf-sandbox` alongside `--pdf-paper` and `--pdf-footer`; no landed sibling
  flag or option is dropped and later siblings can extend it

## ADDED Requirements

### Requirement: Add the PDF sandbox option

`--pdf-sandbox` SHALL be an off-by-default CLI boolean requiring `--pdf`; value forms or missing `--pdf` exit 2 before reads/writes, and `--capabilities --pdf-sandbox` exits 2 with the capabilities-alone message. With it the plan carries `pdfSandbox: true` and forwards `chromiumSandbox: true`; without it no keys. `--help` lists it after landed sibling PDF flags; `--capabilities` stays schema-1 byte-identical and omits it. Landed siblings and the additive inventory stay.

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
- **AND** landed sibling flags keep their validation and capabilities
  rejection semantics (`--pdf-paper` format conflict, `--pdf-footer`
  missing-value/empty-as-off, `--capabilities --pdf-paper`/`--pdf-footer` and
  `--capabilities --max-size 5` rejections)

#### Scenario: Plan and forwarding

- **WHEN** the plan is built for `--pdf run.pdf`
- **THEN** the plan has no `pdfSandbox` property and `renderPdf` receives no
  `chromiumSandbox` key, with exactly the previous options (including
  `timeoutMs`, `format`, `paper`, `header`, `pageNumbers`, `footer`
  combinations and `title` only with `header`; `--title` alone creates no
  options)
- **WHEN** the plan is built for `--pdf run.pdf --pdf-sandbox`
- **THEN** the plan has `pdfSandbox: true` and `renderPdf` receives
  `{ chromiumSandbox: true }`
- **WHEN** `--pdf-format letter --pdf-timeout 1000 --pdf-header
  --pdf-page-numbers --title "Nightly" --pdf-sandbox` is used, including with
  landed sibling options (`--pdf-paper`/`paper`, `--pdf-footer`/`footer`; later
  landed siblings such as tagged PDF when landed)
- **THEN** `renderPdf` receives `format: 'letter'`, `timeoutMs: 1000`,
  `header: true`, `title: 'Nightly'`, `pageNumbers: true`,
  `chromiumSandbox: true` and every landed sibling option/value (paper,
  footer and their validation/conflict/literal facts) without dropping any
- **AND** the PDF is written normally, the CLI-only PDF size warning keeps its
  post-write behavior (not a `renderPdf` option) and capabilities/help
  behavior stays as specified
- **WHEN** only `--pdf run.pdf --pdf-sandbox` is used
- **THEN** the execute-time option guard builds `{ chromiumSandbox: true }`
  (not `undefined`) and the guard/forwarding also covers every landed sibling
  option (`paper !== undefined`, `footer !== undefined`, timeout, format,
  header, page numbers); `title` is NOT in the guard, is unchanged and is
  forwarded only with `header` (adding `title !== undefined` would violate
  unchanged option behavior); with the flag absent no `chromiumSandbox` key is
  passed even when landed sibling options are enabled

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
- **AND** no `run.pdf` or temporary/partial PDF remains, no fallback launch is
  attempted and no PDF size warning line is emitted (the warning is post-write
  and requires a successful PDF write)

#### Scenario: Help, capabilities and precedence

- **WHEN** `--help` is requested
- **THEN** the usage text lists `--pdf-sandbox` after the landed sibling PDF
  flag lines (`--pdf-footer` last), states that it is off by default and needs
  `--pdf`, mentions the OS sandbox and preserves every landed sibling help line
  (`--pdf-format`, `--pdf-paper`, `--pdf-timeout`, `--pdf-header`,
  `--pdf-page-numbers`, `--pdf-footer`) and the `--max-size` line in existing
  order
- **WHEN** `tolkira --capabilities` runs
- **THEN** the schema-1 document has the same bytes, SHA-256, outputs, keys
  and values as the measured pre-change baseline, under 4,096 bytes and
  deterministic, with `defaults.reportWarnMb: 10` preserved and documented as
  the shared default for report HTML and PDF warnings
- **AND** no `--pdf-sandbox` string and no `pdfSandbox` field appears
- **WHEN** `--capabilities --pdf-sandbox` is used
- **THEN** the CLI exits 2 with the
  `--capabilities takes no input and no other option` message
- **AND** `--capabilities --max-size 5` keeps exiting 2 with the same message
  and `--help --pdf-sandbox` and `--version --pdf-sandbox` keep their
  precedence
- **AND** `--version` stays at its measured baseline (7 B / `dc24feb5…`)

#### Scenario: Composition and default outputs unchanged

- **WHEN** `--pdf report.pdf --pdf-sandbox` runs with `--out`, `--email`,
  `--json`, `--ci`, `--history`, `--manifest`, `--index`, `--locale`,
  `--static`, `--baseline`, `--slowest`, `--redact-paths` and any landed 0.11.0
  sibling option (`--pdf-paper`/`paper`, `--pdf-footer`/`footer`; later landed
  siblings such as tagged PDF when landed)
- **THEN** the report, email, JSON summary, CI text, history, manifest, index
  and machine stdout bytes equal the same run without `--pdf-sandbox`
- **AND** the PDF keeps the complete archive and paper/header/footer and other
  landed options of the same run without the flag; the CLI-only PDF size
  warning remains a post-write behavior with its shared `--max-size` threshold,
  exact line, ordering, plain English in every locale and unchanged outputs;
  only the launch mode changes
- **AND** `--capabilities` stays schema-1 byte-identical
- **WHEN** representative runs use `--pdf` without `--pdf-sandbox`
- **THEN** default report/PDF/JSON/CI/email/history/manifest/index bytes equal
  the measured pre-change baseline, landed sibling defaults and the CLI-only
  post-write PDF size warning behavior are preserved, and no `chromiumSandbox`
  option is forwarded
