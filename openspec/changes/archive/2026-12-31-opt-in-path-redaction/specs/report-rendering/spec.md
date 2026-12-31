# Spec Delta

## ADDED Requirements

### Requirement: Redact producer paths in report text on request

When `redactPaths` is true (`--redact-paths`), the report SHALL replace home and
absolute path tokens in producer failure, hook, earlier-attempt, log and
text-attachment text with the stable canonical display path, or
`[redacted-path]` when empty or unstable. Redacted text SHALL feed visible
errors, `data-search`, copy actions, static reports and PDFs. Default reports,
display URIs, names, tags, test data, media and secrets SHALL stay unchanged;
media is not OCR-scrubbed.

#### Scenario: Default report stays raw and byte-identical

- **WHEN** a report is rendered without `redactPaths`/`--redact-paths` from
  synthetic test input whose step/hook messages and text attachments contain
  `/home/<user>/...` and `C:\Users\<user>\...` paths
- **THEN** visible error blocks, `data-search`, attachment bodies and clipboard
  source text contain the raw producer text
- **AND** HTML bytes equal the measured pre-change baseline bytes at
  implementation time for the same input and options
- **AND** `CLIENT_SCRIPT` and `REPORT_CSS` bytes equal the measured pre-change
  baseline (stay unchanged)

#### Scenario: Failure, hook and earlier-attempt text is redacted

- **WHEN** redaction is enabled on failure, hook, run-hook and earlier-attempt
  messages containing POSIX home, Windows drive, `file:` URL, UNC, WSL
  `/mnt/c/Users` and quoted or unquoted paths with spaces, line/column suffixes
  and surrounding prose
- **THEN** visible error blocks, incident/triage excerpts, `data-search` and
  copied failure text contain canonical display paths, for example
  `/home/<user>/proj/steps/login.js:18:9` -> `proj/steps/login.js:18:9`,
  `C:\Users\<user>\proj\steps\login.js:18:9` -> `proj/steps/login.js:18:9` and
  `/home/<user>` -> `[redacted-path]`
- **AND** no synthetic user name, drive prefix, `/home/`, `/Users/` or
  `file://` marker from those tokens remains in those surfaces
- **AND** step/hook labels, scenario/feature names and display URIs stay
  unchanged

#### Scenario: Log and text attachment bodies are redacted and copyable

- **WHEN** redaction is enabled and an attachment is `text/plain`, `text/html`,
  `text/x.cucumber.log+plain`, `application/json` or `text/uri-list` with path
  tokens in its body
- **THEN** the visible attachment body and copy-log clipboard text contain the
  redacted text
- **AND** attachment count, byte totals, file name, media type and rendering
  mode stay unchanged
- **AND** ANSI log coloring and JSON/uri-list formatting still render the
  redacted body safely with HTML escaped and no script execution

#### Scenario: Copy failure and copy log use redacted DOM text

- **WHEN** the user activates `Copy failure` on a failed scenario or `Copy log`
  on a log attachment in a report rendered with redaction enabled
- **THEN** the clipboard receives the redacted failure or log text with the
  existing labels and display URI
- **AND** no client-script change is required; `CLIENT_SCRIPT` and the CSP
  inline-script hashes stay unchanged
- **AND** static/no-JS reports render no copy controls and show the same
  redacted visible text

#### Scenario: Static, print and PDF inherit the redaction

- **WHEN** redaction is enabled with `--static` or `--pdf`
- **THEN** static HTML, print output and the PDF source HTML contain the
  redacted producer text and no raw home/absolute token from it
- **AND** no new markup, stylesheet or script is added

#### Scenario: Free-text token rule, idempotence and no false positives

- **WHEN** redaction is enabled on mixed prose
- **THEN** only literal absolute/home path tokens at a token boundary (POSIX
  `/.../...`, Windows drive `X:\` or `X:/`, `file:` with an immediate `/` or
  `\`, UNC `\\server\share` or `//server/share`) are replaced using the shared
  display-path rules, and empty or non-stable display results become
  `[redacted-path]`
- **AND** relative paths (`features/login.feature`,
  `./features/login.feature`, `home/alice/proj/login.feature`), URLs
  (`http://host/path`, `https://example.com/home/<user>`), `and/or`, `1/2`,
  `2026/12/28`, `//comment` and prose without a path start stay byte-identical
- **AND** applying the transformation twice equals applying it once
  (idempotent), and a run is deterministic
- **AND** paths with spaces (`/Users/<user>/My Projects/file.js`,
  `C:\Users\<user>\My Projects\file.js`) and quoted paths are redacted while
  delimiters and punctuation (`(`, `)`, quotes, commas, semicolons, `<`, `>`)
  stay intact

#### Scenario: Out-of-scope surfaces stay unchanged

- **WHEN** redaction is enabled on a run with metadata, title, tags, Gherkin
  step text/descriptions/doc strings/data tables, definition patterns,
  suggestions, screenshot/video/binary attachments and custom metadata
- **THEN** those fields and media bytes stay unchanged
- **AND** screenshots and media are not OCR-scrubbed, secrets and tokens are
  not pattern-scrubbed, and only path-shaped tokens are replaced

#### Scenario: Linear and bounded transformation

- **WHEN** very long producer text or many path tokens are redacted
- **THEN** the scan is linear without backtracking regular expressions and does
  not change attachment byte accounting
- **AND** default (off) rendering performs no redaction work
