# Spec Delta

## MODIFIED Requirements

### Requirement: Include optional short failure snippets in the email

`--email-errors` / `EmailOptions.includeErrors` (needs `--email`; boolean, default false) SHALL add one escaped failed-row snippet under `email.errorLabel` using the selected event's own non-empty message (no fallback), controls/bidi stripped, spaces collapsed, 200-code-point capped, absent omitted. `--redact-paths` / `EmailOptions.redactPaths` (boolean, default false) SHALL redact home/absolute tokens pre-cap, else unredacted. Adds no default-email bytes; docs state limits.

#### Scenario: Snippets off by default

- **WHEN** `--email email.html` or `renderEmail(summary, options)` runs without
  `--email-errors`/`includeErrors`
- **THEN** no failure snippet or error label appears
- **AND** the email bytes equal the default email output for this build
  (including the shared failed-heading wrap rule) for the same summary, options
  and clock
- **WHEN** `--email-errors` is used without `--email`
- **THEN** the CLI exits 2 and writes nothing

#### Scenario: Sanitized short snippet

- **WHEN** `--email-errors` is used on a failed scenario whose canonical
  failure message contains HTML/script markup, ANSI/OSC sequences, bidi marks,
  newlines and more than 200 code points
- **THEN** the email shows exactly one escaped snippet line/prefixed block for
  that scenario, capped at 200 code points plus ellipsis
- **AND** controls/bidi are removed and newlines collapse to single spaces
- **AND** no markup executes and no raw newline breaks the row
- **AND** no canonical message present leaves the row without an empty snippet

#### Scenario: Hook before a failed step

- **WHEN** a listed failed scenario's earliest failed event is a Before hook
  with message `Login setup failed` before a failed step with message
  `Step boom`
- **THEN** the email snippet contains `Login setup failed`
- **AND** it does not contain `Step boom`

#### Scenario: Step before a failed hook

- **WHEN** a listed failed scenario's earliest failed event is a failed step
  before a failed After hook
- **THEN** the email snippet contains the step's message

#### Scenario: Message-less lead omits the snippet

- **WHEN** the earliest failed event has no message and a later failed,
  pending or skipped event has one
- **THEN** the email renders no snippet or `email.errorLabel` line for that
  scenario
- **AND** the later message is not used

#### Scenario: Failed event beats an earlier diagnostic message

- **WHEN** a listed failed scenario projects an undefined or ambiguous step
  with a message before a failed event with its own message
- **THEN** the email snippet contains the failed event's message

#### Scenario: API parity and size budget

- **WHEN** the CLI and API use the same summary, options, locale and clock with
  include errors enabled
- **THEN** both produce identical email HTML
- **AND** a maximal list of typical long names and 200-code-point snippets
  stays under 100 KB (escape-heavy names or messages can exceed it)
- **AND** the email remains inline-only with no link, image, script or network
  request

#### Scenario: Path-redacted snippets

- **WHEN** `--email-errors --redact-paths` or
  `renderEmail(summary, { includeErrors: true, redactPaths: true })` runs on a
  failed scenario message containing synthetic home/absolute path tokens
- **THEN** the snippet redacts those tokens before the 200-code-point cap
  (`proj/...` or `[redacted-path]`), escaped under `email.errorLabel`
- **AND** no synthetic user name, home root, drive prefix or `file://` marker
  from those tokens remains
- **AND** without the flag or with `redactPaths: false`, snippets stay
  unredacted and bytes equal the same email output without redaction, with the
  shared failed-heading wrap rule still present
- **AND** a non-boolean `redactPaths` throws an error naming `redactPaths`;
  with `includeErrors` false or `redactPaths: false` email bytes stay unchanged
- **AND** applying `renderEmail(..., { includeErrors: true, redactPaths: true })`
  to an already redacted summary produces identical snippets (idempotent)
