# Spec Delta

## ADDED Requirements

### Requirement: Add the opt-in path-redaction option

The CLI SHALL accept boolean `--redact-paths` (off by default). The file APIs
and `CucumberHtmlStream` SHALL accept `redactPaths?: boolean` on
`RenderReportOptions` (inherited by `BaselineRenderOptions`, `SummaryOptions`,
`ReportFileOptions` and `GenerateReportOptions`); `EmailOptions` SHALL accept
`redactPaths?: boolean`. The compat shim SHALL warn and ignore the unknown
option, `--capabilities` SHALL stay schema 1 and reject the flag, and default
outputs SHALL stay byte-identical.

#### Scenario: CLI flag parsing and validation

- **WHEN** `--redact-paths` is passed with any valid output surface (`--out`,
  `--pdf`, `--json`, `--ci`, `--email`, `--manifest` or `--index`)
- **THEN** the run is accepted and the plan carries `redactPaths: true` only
  when the flag is present
- **AND** a run without the flag has no plan `redactPaths` field and
  byte-identical outputs
- **WHEN** `--redact-paths=false`, `--redact-paths=true`,
  `--redact-paths=1` or `--redact-paths=` is passed
- **THEN** the CLI exits 2 before reads or writes, names `--redact-paths` and
  rejects the value form
- **AND** `--help` lists `--redact-paths` as off by default; `--help` and
  `--version` keep precedence
- **AND** `--capabilities --redact-paths` exits 2 with the existing
  capabilities-alone message, while `--capabilities` output stays schema-1
  byte-identical because this is a modifier, not an enumerated output or default
  (`--email-meta` and `--redact-paths` are not enumerated in capabilities)

#### Scenario: API option plumbing and validation

- **WHEN** `generateReport`, `renderReport`, `summarizeReport` or
  `CucumberHtmlStream` receives `redactPaths: true`
- **THEN** the HTML and/or summary match the CLI result for the same input and
  options
- **AND** `renderEmail` with `includeErrors: true, redactPaths: true` redacts
  raw-summary snippets and stays idempotent on an already redacted summary
- **AND** a defined non-boolean `redactPaths` is rejected or throws an error
  naming `redactPaths` before input content is read or email is rendered, and
  the stream constructor rejects it
- **AND** no new runtime export is added
- **AND** the compat shim with `redactPaths: true` generates its default report
  and warns that the unknown option is ignored

#### Scenario: Default bytes stay unchanged

- **WHEN** any representative fixture runs with the flag absent, `undefined` or
  `false`
- **THEN** default report HTML, JSON summary, CI (all modes), email, PDF,
  history, manifest, index and stream HTML bytes equal the measured pre-change
  baseline at implementation time (after `email-metadata`)
- **AND** raw producer text remains available as evidence in every default
  surface
- **AND** `report.sha256`, `CLIENT_SCRIPT` and `REPORT_CSS` pins equal the
  measured pre-change baseline

### Requirement: Redact paths in summary, CI and index outputs

With `redactPaths: true` / `--redact-paths`, `--json`/`summarizeReport` SHALL
redact home and absolute path tokens in `steps[].message` (including hook
pseudo-steps), and all CI modes plus `--index` SHALL render those redacted
failure messages. Schema 2, key order, counts, names, tags, display URIs,
truncation, escaping, manifest and history SHALL stay unchanged.

#### Scenario: JSON summary step messages

- **WHEN** `--json --redact-paths` or
  `summarizeReport(inputs, { redactPaths: true })` runs on synthetic input with
  a Cucumber failure stack and a hook message containing synthetic
  home/absolute paths
- **THEN** each `steps[].message` carries the shared redacted text
  (`proj/...` or `[redacted-path]`) with no synthetic user name, home root or
  drive prefix
- **AND** summary schema stays 2, key order and non-message fields stay
  unchanged, and non-path messages are byte-identical to the default summary
- **AND** applying redaction to the message again produces the same text and
  deterministic output

#### Scenario: CI formats and index

- **WHEN** `--ci github`, `--ci azure`, `--ci generic`, `--ci markdown`,
  `--ci-out` or `--index` runs with `--redact-paths`
- **THEN** every failure message in the annotation, Markdown or index output
  uses the redacted summary message
- **AND** the index body equals the corresponding Markdown CI body; counts,
  labels, caps, escaping, locations, baseline lists, detail lines and artifact
  links stay unchanged
- **AND** without the flag all CI and index bytes equal the measured pre-change
  baseline at implementation time (messages stay raw and unredacted)

#### Scenario: Manifest, history and other machine fields stay unchanged

- **WHEN** `--manifest` or `--history` runs with `--redact-paths`
- **THEN** manifest and history bytes are unchanged because they carry no
  producer failure or log text
- **AND** manifest failure identities use display URIs, summary schema stays 2,
  and no redaction marker or path is added to structured fields

## MODIFIED Requirements

### Requirement: Emit a Markdown CI summary

Tolkira SHALL format the summary as deterministic Markdown with counts, failed
scenarios, skipped counts and an empty-run message. Dynamic text SHALL be inert
code spans or fenced blocks, never active links, images or raw HTML. Failure
messages SHALL stay verbatim and unredacted by default; with `--redact-paths` or
a redacted summary they SHALL carry the shared path-redacted message. Secret
redaction is out of scope; docs SHALL state that CI providers handle secrets.

#### Scenario: Failed and skipped counts

- **WHEN** the summary has passed, failed and skipped scenarios
- **THEN** the Markdown contains the scenario counts and the failed scenarios
- **AND** dynamic names, URIs and messages are inert code, not active markup
- **AND** `--title` controls the heading

#### Scenario: Empty run

- **WHEN** the summary has no scenarios
- **THEN** the Markdown says that no scenarios were reported
- **AND** it still contains zero counts

#### Scenario: Bounded output

- **WHEN** many scenarios fail or a message is very long
- **THEN** the Markdown failed list is capped at 50 scenarios and 500 raw
  characters per message, with the omission stated
- **AND** the GitHub mode caps at 50 error and 20 notice annotations with a
  notice for the remainder
- **AND** the counts remain complete
- **AND** truncation happens on raw text before escaping

#### Scenario: Opt-in path redaction

- **WHEN** `--ci markdown --redact-paths` runs on a summary whose failure
  message contains synthetic home/absolute paths
- **THEN** the fenced failure message contains the redacted text and no raw
  user name, home root or drive prefix from that token
- **AND** a run without the flag keeps the message verbatim and unredacted
- **AND** counts, caps, escaping and the heading stay unchanged

### Requirement: Keep default outputs and opt-in boundaries

Without new opt-in flags or `--baseline`, default report HTML, JSON summary, CI,
email, PDF, history, manifest and stream HTML SHALL remain byte-identical to
0.8.0 except listed security/bug/label fixes and version surfaces. No new
runtime/peer dependency, network call, telemetry or attachment policy change is
introduced.

#### Scenario: Default matrix

- **WHEN** representative fixtures run with `--out`, `--json`, `--ci github`,
  `--ci azure`, `--ci markdown`, `--email`, `--manifest`, `--history` and report
  API calls without new flags/baseline
- **THEN** all characterisation/golden/hash tests for those surfaces pass
  unchanged except the documented CI/GitHub label/security pins
- **AND** no new dependency appears in package metadata
- **AND** no network call is made

#### Scenario: Opt-in flag inventory

- **WHEN** the new flags (`--details`, `--fail-on`, `--index`, `--details`-gated
  locations, `--slowest`, `--email-limit`, `--email-errors`, `--pdf-format`,
  `--pdf-header`, `--pdf-page-numbers`, `--playwright-group-by`,
  `--redact-paths`) are absent
- **THEN** no corresponding new field, line, file, panel, annotation property,
  redaction marker or exit code appears in default outputs
