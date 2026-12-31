# Spec Delta

## MODIFIED Requirements

### Requirement: Include optional short failure snippets in the email

`--email-errors` (needs `--email`, else exit 2 before writes) and
`EmailOptions.includeErrors` (boolean, default false) SHALL add one escaped
failed-row snippet under localized `email.errorLabel` (controls/bidi stripped,
whitespace collapsed, 200-code-point cap, empty omitted). `--redact-paths` /
`EmailOptions.redactPaths` (boolean, default false) SHALL redact home/absolute
tokens before the cap; otherwise they stay unredacted. Defaults unchanged;
typical bodies under 100 KB; docs state limits.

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

#### Scenario: Path-redacted snippets

- **WHEN** `--email-errors --redact-paths` or
  `renderEmail(summary, { includeErrors: true, redactPaths: true })` runs on a
  failed scenario message containing synthetic home/absolute path tokens
- **THEN** the snippet redacts those tokens before the 200-code-point cap
  (`proj/...` or `[redacted-path]`), escaped under `email.errorLabel`
- **AND** no synthetic user name, home root, drive prefix or `file://` marker
  from those tokens remains
- **AND** without the flag or with `redactPaths: false`, snippets stay
  unredacted and bytes equal the pre-change option output
- **AND** a non-boolean `redactPaths` throws an error naming `redactPaths`;
  with `includeErrors` false or `redactPaths: false` email bytes stay unchanged
- **AND** applying `renderEmail(..., { includeErrors: true, redactPaths: true })`
  to an already redacted summary produces identical snippets (idempotent)
