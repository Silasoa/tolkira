# Spec Delta

## ADDED Requirements

### Requirement: Include optional short failure snippets in the email

The CLI SHALL accept `--email-errors`; `renderEmail` SHALL accept `includeErrors?: boolean` (default false); the flag requires `--email` (else exit 2 before writes). When enabled, each listed failed scenario SHALL show one escaped shared-failure snippet (controls/bidi stripped, whitespace collapsed, 200-code-point cap) under localized `email.errorLabel`, omitting empty messages. Default bytes stay unchanged; typical bodies stay under 100 KB, and docs state snippets are unredacted.

#### Scenario: Snippets off by default

- **WHEN** `--email email.html` or `renderEmail(summary, options)` runs without
  `--email-errors`/`includeErrors`
- **THEN** no failure snippet or error label appears
- **AND** the email bytes equal 0.8.0 for the same summary/options/clock
- **WHEN** `--email-errors` is used without `--email`
- **THEN** the CLI exits 2 and writes nothing

#### Scenario: Sanitized short snippet

- **WHEN** `--email-errors` is used on a failed scenario whose message contains
  HTML/script markup, ANSI/OSC sequences, bidi marks, newlines and more than
  200 code points
- **THEN** the email shows exactly one escaped snippet line/prefixed block for
  that scenario, capped at 200 code points plus ellipsis
- **AND** controls/bidi are removed and newlines collapse to single spaces
- **AND** no markup executes and no raw newline breaks the row
- **AND** no message present leaves the row without an empty snippet

#### Scenario: API parity and size budget

- **WHEN** the CLI and API use the same summary, options, locale and clock with
  include errors enabled
- **THEN** both produce identical email HTML
- **AND** a maximal list of typical long names and 200-code-point snippets
  stays under 100 KB (escape-heavy names or messages can exceed it)
- **AND** the email remains inline-only with no link, image, script or network
  request

## MODIFIED Requirements

### Requirement: List the failed scenarios

The email SHALL list failed scenarios in summary order (default first five) with feature, scenario, status, duration and a localized further-failures count; long text wraps and names cap at 200 characters. The CLI SHALL accept `--email-limit <n>` (1-50, default 5; requires `--email`; invalid exits 2 before writes) and `EmailOptions.maxFailed` (same range/default; invalid throws). Default bytes stay unchanged; a typical summary stays under 100 KB; escape-heavy text can exceed it.

#### Scenario: Default five and configurable cap

- **WHEN** an email has 8 failed scenarios and no limit option is used
- **THEN** it lists the first 5 in summary order and states 3 more failed
  scenarios
- **WHEN** `--email-limit 3` or `maxFailed: 3` is used
- **THEN** it lists the first 3 and states 5 more
- **WHEN** `--email-limit 50` or `maxFailed: 50` is used on 50 failures with
  typical names
- **THEN** all 50 rows are listed, no "more" sentence appears, and the file
  stays under 100 KB

#### Scenario: Validation

- **WHEN** `--email-limit 0`, `51`, `01`, `1.5`, non-numeric or
  `--email-limit 3` without `--email` is used
- **THEN** the CLI exits 2 naming the option and writes no file
- **WHEN** the API receives an invalid `maxFailed`
- **THEN** `renderEmail` throws a clear error naming `maxFailed`

#### Scenario: Further failures

- **WHEN** more scenarios failed than the configured cap
- **THEN** the email lists the first `maxFailed` in summary order and
  summarizes the rest as a count
- **AND** the rest count uses the localized plural for the active locale

#### Scenario: Non-passing without failures

- **WHEN** a run has no failed scenarios but the status is undefined, pending or
  unknown
- **THEN** the email shows that status
- **AND** it does not call the run successful

#### Scenario: Hostile names

- **WHEN** a feature or scenario name contains markup
- **THEN** the email shows the literal text
- **AND** no markup or attribute is created
