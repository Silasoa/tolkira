# Spec Delta

## ADDED Requirements

### Requirement: Accept explicit Playwright attachment roots

Tolkira SHALL accept explicit attachment roots to bound path-attachment reads:
repeatable CLI `--attachment-root <dir>`; `generateReport`, `renderReport` and
`summarizeReport` accept `attachmentRoots?: string[]`, not on the stream's
option type. Public `inputs` signatures SHALL remain `string | string[]`.
Default roots stay the input folder and working directory; supplied roots
replace them.

#### Scenario: CLI explicit root bounds reads

- **WHEN** a Playwright input has one path attachment under the input folder
  and one under a separately configured `--attachment-root` directory
- **THEN** the run exits 0 and embeds only the attachment inside the configured
  root
- **AND** the out-of-root attachment is skipped without being read
- **AND** the report shows the existing skipped-attachment count/entry

#### Scenario: CLI repeated roots form a union

- **WHEN** `--attachment-root` is passed twice with two directories and the
  input references one attachment in each plus one outside both
- **THEN** the two in-root attachments are embedded
- **AND** the outside attachment is skipped

#### Scenario: Default unchanged

- **WHEN** the option is absent and a valid Playwright input references a file
  under the input folder or the process working directory
- **THEN** the existing behavior applies with no new validation or option
- **AND** report, summary, CI, email, history, manifest and capabilities
  outputs are byte-identical to the pre-change behavior

#### Scenario: API root option on all file APIs

- **WHEN** a caller passes `attachmentRoots` to `generateReport`,
  `renderReport` or `summarizeReport`
- **THEN** the API applies the supplied roots to path attachments
- **AND** a file inside a root is read while a file outside every root is
  skipped without being read

#### Scenario: Stream option type excludes path roots

- **WHEN** a caller tries to pass `attachmentRoots` to `CucumberHtmlStream` in
  a fresh object literal
- **THEN** the type rejects the excess option because the stream receives
  envelopes and reads no paths
- **AND** structural typing still allows a typed variable carrying extra
  properties, which the stream ignores

### Requirement: Validate attachment roots before reading input

Attachment roots SHALL be validated before input content is read or output is
written. Each root SHALL be a non-empty string resolving through `realpath` to
an existing directory. Invalid roots SHALL be CLI usage errors (exit 2, naming
`--attachment-root`) or API rejections naming `attachmentRoots`, with emitted
values one-lined. API/compat `[]` is valid and denies all path attachments.
Roots govern attachment reads only, not inputs, logo, baseline, history or
outputs.

#### Scenario: CLI invalid values

- **WHEN** `--attachment-root` is empty, missing, a file path or otherwise not
  an existing directory
- **THEN** the CLI exits 2, names `--attachment-root` with any emitted value
  one-lined and writes nothing
- **AND** a pre-existing output is unchanged and no input content is parsed
- **AND** invalid roots are reported before output-conflict or logo errors

#### Scenario: API invalid roots reject before reading

- **WHEN** `attachmentRoots` is not an array, contains a non-string or empty
  entry, or contains a missing or non-directory path
- **THEN** the API rejects with a clear error naming `attachmentRoots`
- **AND** no input content is read and no output is written

#### Scenario: API empty array denies all path attachments

- **WHEN** a caller passes `attachmentRoots: []`
- **THEN** every path attachment is skipped and not read, including files
  under the input folder or working directory
- **AND** inline Playwright bodies are still embedded
- **AND** generation does not fail for the skipped attachments

### Requirement: Keep root configuration out of machine outputs and capabilities

Summary schema 2, manifest schema 1, history schema 1/2 and capabilities schema
1 SHALL remain unchanged with or without explicit roots. Capabilities stdout
SHALL stay byte-identical, under 4,096 bytes and omit `--attachment-root`; help
and docs SHALL document it. This option SHALL NOT introduce a configured root
path into any output; existing handling of producer-written report text (B-068)
is unchanged.

#### Scenario: Summary and manifest schemas stay fixed

- **WHEN** a Playwright run with an out-of-root attachment uses
  `--attachment-root`, `--json` and `--manifest`
- **THEN** the summary has schema version 2 and its existing keys only
- **AND** the manifest has schema version 1 and its existing keys only
- **AND** `warnings.skippedAttachments` counts the out-of-root skip

#### Scenario: No root path is emitted

- **WHEN** configured roots cause an out-of-root skip
- **THEN** no configured root path introduced by the option appears in the HTML
  report, summary JSON, manifest, history sidecar, email, CI text or
  capabilities document

#### Scenario: Capabilities bytes stay unchanged

- **WHEN** `tolkira --capabilities` is run after the change
- **THEN** stdout is the schema-1 document with no new key and the same bytes
  as before
- **AND** `tolkira --help` documents `--attachment-root`

#### Scenario: Caps still fail

- **WHEN** an attachment inside an allowed root exceeds 50 MB or the run
  exceeds the 100 MB total attachment cap
- **THEN** generation still fails with the existing error and no partial report

### Requirement: Use existing skip bookkeeping under explicit roots

Out-of-root skips SHALL use existing skip bookkeeping only (count, notices,
manifest count, report/PDF CLI warning, attachment sums), with no schema or
exit-code change.

#### Scenario: Existing skip bookkeeping only

- **WHEN** an explicit-root CLI run generates a report or PDF and skips one
  out-of-root attachment
- **THEN** the existing count-only CLI warning appears and the exit code stays
  0
- **AND** summary attachment sums exclude the skipped attachment and manifest
  `warnings.skippedAttachments` equals the run count
- **AND** no schema version, key or new field changes
