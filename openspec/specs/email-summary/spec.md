# email-summary Specification

## Purpose

The email-summary capability defines the opt-in HTML email digest generated from
the stable `ReportSummary`: its content and failed-scenario list, the 600 px
inline email template, the `--email`/`renderEmail` contract, localization, the
report note and the single-file/no-SMTP/no-network output safety.

## Requirements

### Requirement: Generate an opt-in email summary

The CLI SHALL accept `--email <file>` and write one self-contained HTML email
summary. Without the flag no email file SHALL be created. The report and its
one-file default SHALL stay unchanged. The email SHALL use no SMTP, network
request, script or new dependency.

#### Scenario: Email next to a report

- **WHEN** `--email summary.html` is used with `--out report.html`
- **THEN** the report and the email are written
- **AND** the email names `report.html` as the full report

#### Scenario: Standalone summary

- **WHEN** `--email summary.html` is the only output
- **THEN** the email is written from the summary
- **AND** it tells the recipient that no full report is attached

#### Scenario: No flag

- **WHEN** `--email` is absent
- **THEN** no email file is read or written
- **AND** the report and summary are unchanged

### Requirement: Summarize the run counts

The email SHALL show the report title, overall status, attempted pass rate as a
percentage with a full-sentence note, feature/step/duration/attachment totals,
every non-zero scenario status plus the unexecuted count, and the total as
executed scenarios with results. The empty and all-skipped runs SHALL be
distinct. English digits SHALL be grouped and durations SHALL use a human form.

#### Scenario: Counts add up

- **WHEN** a run has undefined, ambiguous or unexecuted scenarios
- **THEN** every non-zero status and the unexecuted count are shown
- **AND** the total is labelled as executed scenarios with results

#### Scenario: Failed run counts

- **WHEN** a run has failures
- **THEN** the email shows the failed count and the attempted pass rate
- **AND** the feature/step/duration/attachment totals
- **AND** the attachment count is labelled `Attachments in the run`

#### Scenario: English formatting

- **WHEN** an English email shows counts and durations
- **THEN** digits are grouped (`8,509`) and durations read `12 ms`, `12.3 s`,
  `1 min 5 s` or `1 h 2 min`

#### Scenario: All scenarios skipped

- **WHEN** scenarios exist but every one was skipped
- **THEN** the email says no scenarios were attempted
- **AND** it shows the unexecuted count and `0 scenarios with results`
- **AND** it does not present a zero-percent success

#### Scenario: Empty run

- **WHEN** the run has no scenarios
- **THEN** the email shows the empty state and zero counts
- **AND** it does not show the all-skipped copy

### Requirement: List the failed scenarios

The email SHALL list failed scenarios in summary order (first five by default) with feature, scenario, status, duration and a localized further-failures count; long text and the failed-scenario heading wrap anywhere, names cap at 200 characters. `--email-limit <n>` (1-50, default 5; needs `--email`; invalid exits 2) and `EmailOptions.maxFailed` (same range/default; invalid throws) set the cap; it adds no default-email bytes. A typical summary stays under 100 KB; escape-heavy text can exceed it.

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

#### Scenario: Failed heading wraps at narrow widths

- **WHEN** a German email with failed scenarios is opened at 320 px and 200 %
  text under DejaVu/Linux-like wide glyph metrics
- **THEN** the failed-scenario heading wraps inside the email card (the word
  `Fehlgeschlagene` breaks internally) without horizontal document overflow
- **AND** the listed failed rows, counts and report note remain visible
  unchanged

### Requirement: Name the full report without a server

With `--out`, the email SHALL name the report basename and state that it is
attached or shared separately. Without `--out`, it SHALL say no full report is
attached. It SHALL contain no remote URL, tracking pixel, external font,
stylesheet, script or image, use an inline system font stack, wrap long text and
cap displayed names. A standard summary SHOULD stay under 100 KB.

#### Scenario: Report reference

- **WHEN** `--out reports/run.html` is used
- **THEN** the email names `run.html`
- **AND** no local directory path or remote URL is included

#### Scenario: No remote assets

- **WHEN** the email is opened offline
- **THEN** it renders with inline styles only
- **AND** it makes no request
- **AND** a standard summary stays under 100 KB

### Requirement: Write the email safely

The email path SHALL be required, SHALL be written atomically after the
report/summary, and SHALL NOT collide with an input, the logo, `--out`,
`--ci-out` or `--history`, or be inside an input directory. On a write failure the
CLI SHALL exit 1, name the file and leave an already written report in place.

#### Scenario: Path collision

- **WHEN** `--email` points at an input, the logo, `--out`, `--ci-out`, the
  history file or a path inside an input directory
- **THEN** the CLI exits 2
- **AND** nothing is written

#### Scenario: Write failure

- **WHEN** the email cannot be written after a successful report
- **THEN** the CLI exits 1 and names the file
- **AND** the report stays in place
- **AND** no partial email is left behind

### Requirement: Expose the email API

`renderEmail(summary, options)` SHALL be exported and return the email HTML from
a `ReportSummary`. The options SHALL include the resolved title, locale and
optional report name, a validated accent colour and a generated `Date`; the
first slice SHALL NOT accept a logo. The function SHALL NOT write files or send
mail. An invalid accent SHALL be ignored or throw a clear error; no unvalidated
style input SHALL reach the output.

#### Scenario: Library use

- **WHEN** a caller passes a summary and options with a pinned clock
- **THEN** it receives the same HTML the CLI writes
- **AND** the CLI and API produce identical output for the same inputs

#### Scenario: Hostile options

- **WHEN** a caller passes an invalid accent or a markup report name
- **THEN** the email ignores or rejects the accent
- **AND** the report name is escaped inertly

### Requirement: Include optional short failure snippets in the email

`--email-errors` / `EmailOptions.includeErrors` (needs `--email`; boolean, default false) SHALL add one escaped failed-row snippet under localized `email.errorLabel` (controls/bidi stripped, spaces collapsed, 200-code-point cap, empty omitted). `--redact-paths` / `EmailOptions.redactPaths` (boolean, default false) SHALL redact home/absolute tokens pre-cap; else unredacted. Adds no default-email bytes; typical bodies under 100 KB; escape-heavy names/messages can exceed it; docs state limits.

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
  unredacted and bytes equal the same email output without redaction, with the
  shared failed-heading wrap rule still present
- **AND** a non-boolean `redactPaths` throws an error naming `redactPaths`;
  with `includeErrors` false or `redactPaths: false` email bytes stay unchanged
- **AND** applying `renderEmail(..., { includeErrors: true, redactPaths: true })`
  to an already redacted summary produces identical snippets (idempotent)

### Requirement: Include optional metadata in the email

`--email-meta` SHALL require `--email`; `renderEmail` SHALL accept `includeMetadata?: boolean` (default false) and `metadata?: Record<string, string>`. Enabled with entries, it SHALL render one escaped metadata block under localized `email.metadataLabel` between metrics and failures; otherwise it SHALL equal default output. Emails rendering a non-empty metadata block SHALL stay byte-identical to the pre-change baseline with one heading wrap rule; typical 50-row metadata bodies stay under 100 KB.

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
- **AND** the email keeps exactly one shared `h2{overflow-wrap:anywhere}` rule
  with no duplicate or inline copy
- **AND** for the same summary, options and clock the email bytes equal the
  measured pre-change baseline
- **WHEN** `renderEmail(summary, { includeMetadata: true, metadata: { Branch:
  'main', Build: '42' }, locale, now })` is called with the same summary,
  options and clock as the CLI run
- **THEN** the API and CLI produce identical email HTML

#### Scenario: Metadata off and empty

- **WHEN** `--email email.html` or `--email email.html --meta Branch=main` runs
  without `--email-meta`
- **THEN** no metadata label, heading, block or empty row appears
- **AND** the email bytes equal the default email output for this build
  (including the shared heading wrap rule) for the same summary, options and
  clock
- **WHEN** `renderEmail` is called with `includeMetadata` absent or `false`,
  with or without `metadata`
- **THEN** no metadata label, heading, block or empty row appears
- **AND** the email bytes equal the metadata-free default output for this build
  (including the shared heading wrap rule)
- **WHEN** `--email-meta` is used with no `--meta`, or every `--meta` entry has
  an empty, whitespace-only or control-only key or value (for example
  `--meta Empty=`), or `renderEmail` runs with `includeMetadata: true` and
  `metadata` is absent, `{}` or has only omitted entries
- **THEN** no metadata heading or block is rendered
- **AND** the email bytes equal the metadata-free default output for this build
  (including the shared heading wrap rule), not the pre-change metadata-free
  baseline (+27 B rule only)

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

### Requirement: Wrap the failed-scenario heading in every email

Every rendered email SHALL include exactly one `h2{overflow-wrap:anywhere}` rule in its base `<style>` block, for every locale, metadata on or off, with or without failed or metadata sections. The failed-scenario heading SHALL wrap at 320 px and 200 % text without horizontal overflow. Only this rule and measured email-byte re-pins SHALL change; emails that render a non-empty metadata block and non-email outputs SHALL stay byte-identical.

#### Scenario: Narrow German metadata-free default email

- **WHEN** a German metadata-free default email (`--email email.html --locale de`,
  no `--email-meta`) with failed scenarios renders and is opened at 320 px
  viewport width with 200 % text and DejaVu/Linux-like wide glyph metrics
- **THEN** the failed-scenario heading `Fehlgeschlagene Szenarien` computes
  `overflow-wrap:anywhere` and wraps inside the email card
- **AND** the word `Fehlgeschlagene` breaks internally (not only at the space
  between words)
- **AND** the document has no horizontal overflow
  (`scrollWidth - innerWidth <= 1`)
- **AND** the title, counts, listed failed scenario name and report note remain
  visible and unchanged

#### Scenario: Shared rule across locales and metadata states

- **WHEN** `renderEmail` renders English and German emails with metadata
  absent, `includeMetadata: false`, enabled with entries, or enabled with empty
  metadata, and with failed scenarios, all-passed scenarios, or no scenarios
  (empty run)
- **THEN** the `<style>` block contains exactly one
  `h2{overflow-wrap:anywhere}` rule in every email
- **AND** no second h2 rule, conflicting declaration or inline duplicate is
  emitted
- **AND** an empty run has no failed-section heading while still carrying
  exactly one rule (a metadata-free empty run renders no h2 and carries the
  rule alone, while a rendered non-empty metadata heading uses that rule), and
  an all-passed run's no-failure state keeps its no-failure heading with
  exactly one rule without a conflicting rule
- **AND** emails that render a non-empty metadata block keep their previous
  single-rule behavior, and both the failed heading and a rendered metadata
  heading wrap anywhere
- **AND** metadata-off and enabled-with-empty, absent or all-omitted metadata
  equal the new metadata-free default output (the added rule only), not the
  pre-change baseline

#### Scenario: Deliberate default-email bytes

- **WHEN** a metadata-free email (metadata off, or metadata enabled with
  absent/empty/no remaining entries) rendered from the same summary, options
  and pinned clock is compared with the measured pre-change baseline (unchanged
  from 0.10.0 across the five landed PDF siblings)
- **THEN** the only HTML difference is the added shared heading rule inside
  `<style>` (about 27 UTF-8 bytes; exact bytes and sizes are measured during
  implementation)
- **AND** emails that render a non-empty metadata block for the same summary,
  options and clock stay byte-identical to that baseline
- **AND** affected default-email size/SHA pins and measured parity bundle
  values are re-pinned only to measured values

#### Scenario: Non-email surfaces stay unchanged

- **WHEN** the built change is compared with the measured pre-change baseline
- **THEN** `--capabilities`, `--help`, `--version`, JSON summary, CI text, HTML
  report, PDF, history, manifest, index, client script, report CSS, report
  goldens and generated catalogs are byte-identical
- **AND** no catalog key, CLI flag, API option, schema version, dependency or
  network behavior is added
- **AND** the landed PDF sibling options and outputs (`--pdf-paper`,
  `--pdf-footer`, the shared `--max-size` advisory PDF warning, `--pdf-sandbox`,
  `--pdf-tagged`) stay unchanged from the measured pre-change baseline
- **AND** report footer size digits do not change because report bytes do not
  change
