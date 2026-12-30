# Spec Delta

## ADDED Requirements

### Requirement: Include optional metadata in the email

The CLI SHALL accept `--email-meta` with `--email`; `renderEmail` SHALL accept `includeMetadata?: boolean` (default false) and `metadata?: Record<string, string>`. Only when enabled SHALL the email render one escaped metadata block under localized `email.metadataLabel`, after the metrics and before the failed list. Default bytes SHALL stay equal to the measured pre-change baseline; a typical 50-row body with typical metadata SHALL stay under 100 KB.

#### Scenario: Rendered metadata block

- **WHEN** `--email email.html --email-meta --meta Branch=main --meta Build=42`
  is used with `--locale en` and with `--locale de`
- **THEN** the email contains exactly one metadata block labelled `Metadata`
  in English or `Metadaten` in German
- **AND** the block appears after the metrics section and before the
  failed-scenarios section
- **AND** each entry renders as its key and value in provided order
  (`Branch: main`, `Build: 42`), HTML-escaped with no link even for http(s) or
  other URL-like values
- **WHEN** `renderEmail(summary, { includeMetadata: true, metadata: { Branch:
  'main', Build: '42' }, locale, now })` is called with the same summary,
  options and clock as the CLI run
- **THEN** the API and CLI produce identical email HTML

#### Scenario: Metadata off and empty

- **WHEN** `--email email.html` or `--email email.html --meta Branch=main` runs
  without `--email-meta`
- **THEN** no metadata label, heading, block or empty row appears
- **AND** the email bytes equal the measured pre-change baseline output for the
  same summary, options and clock
- **WHEN** `renderEmail` is called with `includeMetadata` absent or `false`,
  with or without `metadata`
- **THEN** no metadata label, heading, block or empty row appears
- **AND** the email bytes equal the default output
- **WHEN** `--email-meta` is used with no `--meta`, or every `--meta` entry has
  an empty, whitespace-only or control-only key or value (for example
  `--meta Empty=`), or `renderEmail` runs with `includeMetadata: true` and
  `metadata` is absent, `{}` or has only omitted entries
- **THEN** no metadata heading or block is rendered
- **AND** the email bytes equal the run without metadata enabled

#### Scenario: Metadata sanitization and cap

- **WHEN** a metadata key or value contains HTML/script markup, quotes,
  ampersands, ANSI/OSC sequences, bidi marks, C0/C1 controls including CR,
  tabs, CRLF/LF or repeated whitespace
- **THEN** the key and value are sanitized: ANSI/OSC sequences, bidi marks and
  C0/C1 controls including CR are stripped; remaining whitespace (tabs, LF,
  repeated spaces, U+2028/U+2029) collapses to single spaces; edges are
  trimmed; and the result is HTML-escaped
- **AND** no markup, attribute, script, link or raw control character reaches
  the output
- **WHEN** a key or value has exactly 200 Unicode code points
- **THEN** it renders unchanged with no ellipsis
- **WHEN** a key or value has 201 or more Unicode code points, including a
  surrogate pair at the truncation boundary
- **THEN** it renders at most 200 code points: the first 199 code points plus
  `…`, without splitting a surrogate pair
- **AND** no replacement character (U+FFFD) or lone surrogate appears

#### Scenario: Metadata API validation

- **WHEN** `renderEmail` receives `includeMetadata` as a non-boolean value
  (null, number, string, object, array or function)
- **THEN** it throws an error naming `includeMetadata` before rendering
- **WHEN** `renderEmail` receives `metadata` as null, an array, a non-object or
  a record with any non-string own value
- **THEN** it throws an error naming `metadata` before rendering
- **AND** `includeMetadata: false` with a valid metadata record renders the
  default email unchanged
- **AND** `includeMetadata` absent or `false` with `metadata` present does not
  render metadata

#### Scenario: Metadata CLI entry handling

- **WHEN** `--email-meta` is used with repeated `--meta branch=a --meta
  branch=b`, a value containing `=` such as `--meta Notes=x=y`, and an empty
  value such as `--meta Empty=`
- **THEN** duplicate keys keep the last value, values keep everything after
  the first `=`, empty values are omitted without an empty row, and entries
  render in the parsed map order
- **WHEN** `--meta` has an invalid entry (no `=`, or an empty key such as
  `=x`)
- **THEN** the CLI exits 2 before any input read or output write

#### Scenario: Metadata size budget and offline output

- **WHEN** an email lists 50 failed rows with typical long names
  (`maxFailed: 50`) and typical metadata entries (`Branch`, `Build`, `PR`) with
  metadata enabled
- **THEN** the email stays under 100 KB
- **AND** it remains inline-only with no script, image, link, external asset or
  network request
- **AND** escape-heavy keys/values, many metadata entries or escape-heavy
  scenario names can exceed the 100 KB budget

#### Scenario: No ambient metadata

- **WHEN** `--email-meta` is used with no `--meta` while the working directory
  is a git repository and CI environment variables (for example
  `GITHUB_ACTIONS`, `GITHUB_REF`, `BUILD_NUMBER`, `CI_COMMIT_BRANCH`) are set
- **THEN** no branch, build, PR or CI metadata is read or rendered
- **AND** no git command, environment probe or network request runs
- **AND** the email equals the run without `--email-meta`
