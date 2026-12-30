# Spec Delta

## ADDED Requirements

### Requirement: Add the email metadata option

The CLI SHALL accept `--email-meta` boolean, off by default, and SHALL require `--email`; using it without `--email`, with a value such as `--email-meta=false`, or with `--capabilities` SHALL exit 2 before any read or write. With the flag the CLI SHALL pass the parsed `--meta` map with `includeMetadata: true`; without it `--meta` SHALL NOT enter the email. `--help` SHALL list the flag; `--capabilities` SHALL stay schema 1 byte-identical and not enumerate `--email-meta` or any modifier field.

#### Scenario: Flag validation

- **WHEN** `--email-meta` is used without `--email` (with no other output,
  `--out`, `--pdf`, `--json`, `--ci github`, `--ci markdown --ci-out`,
  `--manifest` or `--index`)
- **THEN** the CLI exits 2, writes nothing and names `--email-meta` and
  `--email`
- **WHEN** `--email-meta=false`, `--email-meta=true`, `--email-meta=1` or
  `--email-meta=` is used
- **THEN** the CLI exits 2 naming `--email-meta`, not an unknown option, and
  writes nothing
- **WHEN** a broken input, an existing report path and `--out` are combined
  with `--email-meta` without `--email`
- **THEN** the CLI exits 2 before reading the input or replacing the existing
  file, with no parse error
- **WHEN** `--email '' --email-meta` is used
- **THEN** the CLI exits 2 with the existing empty-path error naming `--email`

#### Scenario: Flag composes with outputs

- **WHEN** `--email email.html --email-meta --meta Branch=main --meta Build=42`
  runs with `--out`, `--pdf`, `--json`, `--ci`, `--manifest`, `--index` or
  `--email-errors`/`--email-limit`
- **THEN** the email contains the metadata block
- **AND** stdout confirmation or machine stdout behaves as before
- **AND** the report, PDF, JSON summary, CI text, history, manifest and index
  bytes equal the same run without `--email-meta`
- **WHEN** `--email email.html --out report.html --meta Branch=main` runs
  without `--email-meta`
- **THEN** the report still renders its metadata as before
- **AND** the email bytes equal the same run without `--meta`

#### Scenario: Help lists the option and capabilities stays byte-identical

- **WHEN** `--help` is requested
- **THEN** the usage text lists `--email-meta`, states that it is off by
  default and that it needs `--email`, and mentions metadata
- **WHEN** `tolkira --capabilities` runs
- **THEN** the schema-1 document has the same bytes, SHA-256, outputs, keys and
  values as the measured pre-change baseline, under 4,096 bytes and
  deterministic
- **AND** no `--email-meta` string and no `modifiers` field appears
- **WHEN** `--capabilities --email-meta` is used
- **THEN** the CLI exits 2 with the
  `--capabilities takes no input and no other option` message
- **AND** `--help --email-meta` and `--version --email-meta` keep their
  precedence

#### Scenario: Default outputs stay unchanged

- **WHEN** representative fixtures run with `--out`, `--json`, `--ci github`,
  `--ci azure`, `--ci generic`, `--ci markdown`, `--email`, `--manifest`,
  `--history` and report API calls without `--email-meta`
- **THEN** default report HTML, JSON summary, CI, email, PDF, history, manifest
  and index bytes equal the measured pre-change baseline at implementation
  start
- **AND** no metadata block, `email.metadataLabel` copy or `--email-meta`
  inventory/field appears in default outputs
- **AND** the existing main-spec opt-in boundaries remain true without a delta
  change
