# Spec Delta

## ADDED Requirements

### Requirement: Forward attachment roots from the compat shim

`CucumberHtmlReporterOptions` SHALL accept optional `attachmentRoots?:
string[]`. The compatibility shim SHALL validate it with the API rules and
forward it to report generation so the same Playwright path-attachment
containment applies to any input the shim loads, including Playwright JSON via
`jsonFile`. The option SHALL be handled and SHALL NOT be reported as ignored.
When absent, the shim's warnings and output bytes SHALL be unchanged.

#### Scenario: Handled option without warning

- **WHEN** the shim is called with a valid `attachmentRoots` array and a legacy
  JSON input
- **THEN** generation succeeds and the report and sidecar bytes are unchanged
- **AND** no warning names `attachmentRoots`

#### Scenario: Forwarded to Playwright path resolution

- **WHEN** the shim loads a Playwright JSON through `jsonFile` with one
  attachment inside a configured root and one outside every root
- **THEN** the in-root attachment is embedded
- **AND** the out-of-root attachment is skipped without being read

#### Scenario: Empty array denies Playwright path attachments

- **WHEN** the shim loads a Playwright JSON through `jsonFile` with
  `attachmentRoots: []` and the input has a path attachment and an inline-body
  attachment
- **THEN** the path attachment is skipped without being read
- **AND** the inline attachment body is still embedded
- **AND** legacy JSON, which has no path attachments, is unaffected

#### Scenario: Absent option unchanged

- **WHEN** `attachmentRoots` is omitted
- **THEN** existing ignored-option warnings and output bytes are unchanged
- **AND** the existing default roots apply as before

### Requirement: Fail closed on invalid compat attachment roots

Invalid `attachmentRoots` in the compat shim SHALL fail generation with an
error naming `attachmentRoots` before input content is read, running the
shared validator at the top of `run()` before input resolution or sidecar
planning. Emitted values SHALL be one-lined. It SHALL write no report, never
warn-and-ignore or fall back to defaults, and reject the promise (or pass the
error to the callback).

#### Scenario: Invalid value fails closed

- **WHEN** `attachmentRoots` is not an array, contains a non-string or empty
  entry, or names a missing or non-directory path
- **THEN** generation rejects (the callback receives an error) with a clear
  error naming `attachmentRoots` and any emitted value one-lined
- **AND** no input content is read and no output is written
- **AND** the shim does not warn and ignore the option or fall back to the
  default roots
