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
