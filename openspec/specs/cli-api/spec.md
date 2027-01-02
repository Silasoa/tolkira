# cli-api Specification

## Purpose
Defines the command-line and programmatic entry points for generating a Tolkira
report and their error and exit-code behaviour.

## Requirements

### Requirement: Generate a report from the CLI

The CLI SHALL accept one or more input files or directories and at least one
output surface, and SHALL produce the requested outputs. It SHALL also accept
`--help`, `--version` and `--capabilities` without an input or output. With
`--static`, the CLI SHALL require `--out` or `--pdf`; `--json` alone SHALL NOT
be a report surface. A directory input SHALL include every supported report file
except a previous output at an explicit `--out` or `--ci-out` path of the
current run.

#### Scenario: Single input

- **WHEN** the user runs the CLI with one supported input and an output path
- **THEN** the CLI writes the HTML report to that path

#### Scenario: Multiple inputs

- **WHEN** the user runs the CLI with multiple supported inputs
- **THEN** the CLI writes one report containing all results

#### Scenario: Directory input

- **WHEN** the user runs the CLI with a directory
- **THEN** the CLI includes every supported report file in that directory
  except a previous output at an explicit `--out` or `--ci-out` path of the
  current run
- **AND** a previous output at an explicit `--out` or `--ci-out` path is not
  read as an input

#### Scenario: Static report surface

- **WHEN** `--static` is used with `--json` and without `--out` or `--pdf`
- **THEN** the CLI exits 2 and names `--out` or `--pdf`
- **AND** nothing is written

### Requirement: Use stable exit codes

The CLI SHALL return 0 on successful generation without a triggered gate, 1 on parse/read/render/engine/write failure, 2 on usage errors, and 3 when all outputs succeed but `--fail-on` triggers. Failing tests SHALL NOT fail generation without `--fail-on`. Precedence SHALL be 2, then 1, then 3, then 0; exit 3 SHALL preserve all non-manifest output and stdout bytes; the manifest alone adds the optional `gate` block.

#### Scenario: Failing tests still generate a report

- **WHEN** the input contains failed test results and `--fail-on` is absent
- **THEN** the CLI writes the report and exits with code 0

#### Scenario: Malformed input

- **WHEN** the input cannot be parsed
- **THEN** the CLI exits with code 1 and writes no partial report

#### Scenario: Missing arguments

- **WHEN** the user omits a required argument
- **THEN** the CLI exits with code 2 and prints usage

#### Scenario: Gate exit code

- **WHEN** a valid run triggers `--fail-on` and all outputs succeed
- **THEN** the CLI exits with code 3
- **AND** a remaining input or write failure exits 1 instead

### Requirement: Expose a programmatic API

Tolkira SHALL expose a programmatic API that accepts the same inputs as the CLI
and returns the generated HTML or summary. The API SHALL NOT write files.

#### Scenario: API returns HTML
- **WHEN** a caller invokes the API with a supported input
- **THEN** the API returns the report HTML without requiring a file write

#### Scenario: API reports errors
- **WHEN** a caller invokes the API with malformed input
- **THEN** the API rejects with a clear error

### Requirement: Provide a machine-readable summary

The CLI SHALL support `--json` and print exactly one stable JSON document to
stdout. The summary SHALL contain the overall status, status counts, duration,
attachments and per-scenario results. The programmatic API SHALL expose the
same summary without writing HTML. With `--static`, the JSON summary SHALL still
print when `--out` or `--pdf` is present; `--static --json` without either SHALL
be a usage error (2).

#### Scenario: JSON summary without HTML

- **WHEN** the user runs the CLI with one or more supported inputs and `--json`
  without `--out`
- **THEN** the CLI prints the JSON summary and writes no HTML file

#### Scenario: JSON summary with HTML

- **WHEN** the user runs the CLI with `--out` and `--json`
- **THEN** the CLI writes the HTML report and prints only the JSON summary to
  stdout

#### Scenario: Failing tests in the summary

- **WHEN** the input contains failed scenarios
- **THEN** the summary reports `status: "failed"`, the failing scenario and its
  step messages, and the CLI still exits with code 0

#### Scenario: Stable schema

- **WHEN** the input is summarized more than once
- **THEN** scenarios are ordered deterministically and every status key is
  present with a numeric value, including zero counts

#### Scenario: Static JSON

- **WHEN** `--static --out report.html --json` is used
- **THEN** the JSON stdout is unchanged
- **AND** the report is the static form

#### Scenario: Static JSON without a report surface

- **WHEN** `--static --json` is used without `--out` or `--pdf`
- **THEN** the CLI exits 2 and names `--out` or `--pdf`
- **AND** nothing is written

### Requirement: Support title, metadata and output options

The CLI SHALL support a report title, repeated metadata entries, a logo, an accent colour, a size warning threshold, help, version and capabilities output. The API SHALL support title, metadata, logo and accent. The CLI SHALL require at least one of `--out`, `--pdf`, `--email`, `--json`, `--ci`, `--manifest` or `--index`. With `--static`, the CLI SHALL require `--out` or `--pdf` instead of accepting `--json` alone.

#### Scenario: Title and metadata

- **WHEN** the user supplies a title and metadata entries
- **THEN** the generated report contains the escaped title and metadata

#### Scenario: Help

- **WHEN** the user requests help
- **THEN** the CLI prints usage and exits successfully

#### Scenario: Static output surface

- **WHEN** `--static` is used with only `--json`
- **THEN** the CLI exits 2 and names `--out` or `--pdf`

#### Scenario: Index as sole output

- **WHEN** `--index index.md` is used with no other output surface
- **THEN** the CLI exits 0 and writes the index
- **AND** no report, PDF, email, JSON or CI output is written

### Requirement: Do not leave partial output

On failure, the CLI SHALL remove or avoid a partial output file.

#### Scenario: Render failure
- **WHEN** rendering fails after the output path was opened
- **THEN** no partial report remains at the output path

### Requirement: Stream Cucumber Messages into a report

The package SHALL export `CucumberHtmlStream`, a Node `Transform` that accepts
Cucumber Messages `Envelope` objects in object mode. It SHALL collect the
envelopes, render one HTML document on flush and emit it as a string chunk. It
SHALL accept the same `RenderReportOptions` as `renderReport` and SHALL
produce the same HTML for the same envelopes and options. It SHALL NOT write
files.

#### Scenario: Stream output matches the file API

- **WHEN** a caller pipes the envelopes of one Messages input through
  `CucumberHtmlStream` with a title
- **THEN** the collected output equals `renderReport` for that input and title

#### Scenario: Stream options

- **WHEN** a caller passes title, metadata, logo or accent to the constructor
- **THEN** the rendered HTML contains the same escaped values as the file API
- **AND** missing options use the API defaults

#### Scenario: Streaming error

- **WHEN** rendering fails during flush
- **THEN** the stream emits that error
- **AND** no partial HTML is presented as a complete report

### Requirement: Warn on stderr about skipped attachments

When the CLI writes HTML or a PDF and the run skipped path attachments, the CLI
SHALL write one warning line to stderr after the file write succeeds, next to
the size warning. It SHALL keep stdout content, the JSON document, the CI text
and exit codes unchanged. `generateReport` SHALL expose the count as
`skippedAttachments`. With `--json --details` the summary carries the count-only
warning flag without printing the stderr warning on the summary-only path.

#### Scenario: HTML with skipped attachments

- **WHEN** the CLI writes an HTML report and the run skipped path attachments
- **THEN** stderr contains one warning line with the count and a placement hint
- **AND** stdout keeps its normal report confirmation

#### Scenario: HTML with JSON

- **WHEN** the CLI writes HTML with `--out` and also prints `--json`
- **THEN** the warning goes to stderr
- **AND** stdout contains only the JSON summary

#### Scenario: JSON only

- **WHEN** the CLI runs with `--json` and no HTML and without `--details`
- **THEN** stdout contains only the JSON summary
- **AND** the summary shape is unchanged
- **AND** no warning is written
- **WHEN** `--json --details` is used
- **THEN** the summary warning count is present and stderr still has no skipped
  attachment warning

#### Scenario: No skipped attachments

- **WHEN** no path attachment was skipped
- **THEN** no warning is written

### Requirement: Emit GitHub Actions annotations

Tolkira SHALL emit the report summary as GitHub Actions workflow commands: failed/undefined/ambiguous errors, skipped/pending/unknown notices, unexecuted counts separately, and a final notice with every non-zero status bucket and unexecuted count. All modes strip ANSI/OSC/bidi and C0/C1 except CR/LF and line separators U+2028/U+2029/U+0085; properties escape `%`, CR, LF, `:`, `,`; messages escape `%`, CR/LF and line separators as `%0D`/`%0A`; ordinary text bytes stay unchanged.

#### Scenario: Failed scenario annotation

- **WHEN** the summary contains a failed scenario with a feature, name and URI
- **THEN** the output contains an error annotation with that identity
- **AND** the first failure message is included when present
- **AND** the annotation is not treated as HTML

#### Scenario: Skipped and empty runs

- **WHEN** the summary contains skipped scenarios or no scenarios
- **THEN** skipped scenarios produce notice annotations
- **AND** an empty run produces a single “No scenarios” notice

#### Scenario: Non-passing status coverage

- **WHEN** the summary contains undefined, ambiguous, pending or unexecuted
  scenarios
- **THEN** undefined and ambiguous are error annotations
- **AND** pending is a notice annotation
- **AND** unexecuted scenarios are counted in the final notice
- **AND** the final notice contains every non-zero status bucket

#### Scenario: Escaping

- **WHEN** a scenario name or failure message contains `%`, `:`, `,`, CR, LF,
  ANSI/OSC/bidi, another C0/C1 control or U+2028/U+2029/U+0085
- **THEN** property values escape `%`, CR, LF, `:` and `,`
- **AND** message text escapes `%`, CR and LF and renders line separators as
  `%0A`
- **AND** ANSI/OSC/bidi and other C0/C1 controls except CR/LF and the line
  separators are stripped before truncation/escaping
- **AND** the output remains one workflow command per line

#### Scenario: Annotation injection is data

- **WHEN** a scenario name or message contains `\n::error title=x::`
- **THEN** it remains part of the original annotation
- **AND** it cannot create a second workflow command

#### Scenario: Annotation cap

- **WHEN** more than 50 error scenarios (failed, undefined or ambiguous) are
  present
- **THEN** at most 50 error annotations are emitted
- **AND** a notice states how many more were omitted
- **AND** the final count notice keeps the exact failure count

#### Scenario: All-mode sanitisation and default bytes

- **WHEN** a summary is formatted with `--ci github` without `--details`
- **THEN** ANSI/OSC/bidi and C0/C1 controls are stripped and CR/LF or line
  separators in message text are escaped as `%0D`/`%0A`
- **AND** ordinary text output bytes remain identical to 0.8.0
- **AND** no `file=`, `line=` or `col=` property is emitted

### Requirement: Emit a Markdown CI summary

Tolkira SHALL format the summary as deterministic Markdown with counts, failed
scenarios, skipped counts and an empty-run message. Dynamic text SHALL be inert
code spans or fenced blocks, never active links, images or raw HTML. Failure
messages SHALL stay verbatim and unredacted by default; with `--redact-paths` or
a redacted summary they SHALL carry the shared path-redacted message. Secret
redaction is out of scope; docs SHALL state that CI providers handle secrets.

#### Scenario: Failed and skipped counts

- **WHEN** the summary has passed, failed and skipped scenarios
- **THEN** the Markdown contains the scenario counts and the failed scenarios
- **AND** dynamic names, URIs and messages are inert code, not active markup
- **AND** `--title` controls the heading

#### Scenario: Empty run

- **WHEN** the summary has no scenarios
- **THEN** the Markdown says that no scenarios were reported
- **AND** it still contains zero counts

#### Scenario: Bounded output

- **WHEN** many scenarios fail or a message is very long
- **THEN** the Markdown failed list is capped at 50 scenarios and 500 raw
  characters per message, with the omission stated
- **AND** the GitHub mode caps at 50 error and 20 notice annotations with a
  notice for the remainder
- **AND** the counts remain complete
- **AND** truncation happens on raw text before escaping

#### Scenario: Opt-in path redaction

- **WHEN** `--ci markdown --redact-paths` runs on a summary whose failure
  message contains synthetic home/absolute paths
- **THEN** the fenced failure message contains the redacted text and no raw
  user name, home root or drive prefix from that token
- **AND** a run without the flag keeps the message verbatim and unredacted
- **AND** counts, caps, escaping and the heading stay unchanged

### Requirement: Add a CI CLI mode

The CLI SHALL accept `--ci github|azure|generic|markdown` and `--ci-out <file>`, valid only with `markdown`. Without `--ci-out`, CI text owns stdout; exit codes stay unchanged except `--fail-on`; `--ci-out` SHALL NOT overwrite inputs, logo or `--out`. `generic` SHALL follow GitHub/Azure stdout rules and reject `--ci-out` or `--json` on stdout.

#### Scenario: CI without HTML

- **WHEN** the user passes `--ci github`, `--ci azure` or `--ci generic`
  without `--out`
- **THEN** the CLI summarises the inputs and writes annotations to stdout
- **AND** no HTML file is written

#### Scenario: CI with HTML

- **WHEN** the user passes `--out report.html --ci markdown`
- **THEN** the HTML report is written
- **AND** the Markdown summary is written to stdout or `--ci-out`

#### Scenario: Output-file safety

- **WHEN** `--ci-out` is used
- **THEN** the CI text is written atomically to a standalone file
- **AND** the path must not overwrite an explicit input, the logo or the `--out`
  file
- **AND** the collision is rejected even when neither file exists yet
- **AND** a file at the same path that starts with `## ` is a previous CI output
  and is not read as an input

#### Scenario: CI text is not mixed with human output

- **WHEN** `--ci` is used without `--json` and without `--ci-out`
- **THEN** stdout contains only the CI text
- **AND** the human “Report written to …” line is not printed

#### Scenario: Ambiguous stdout is rejected

- **WHEN** `--json` and `--ci` are combined without `--ci-out`
- **THEN** the CLI exits with a usage error
- **AND** for `azure`, `github` or `generic` the error does not suggest
  `--ci-out`
- **AND** no partial output or report is written

#### Scenario: Invalid combination

- **WHEN** `--ci` has an unknown value, a case-mismatched value, `--ci-out` is
  used without `--ci markdown`, or `github`/`azure`/`generic` is combined with
  `--ci-out`
- **THEN** the CLI exits with a usage error
- **AND** the error names the invalid option
- **AND** validation happens before any HTML, CI or index file is written

### Requirement: Keep CI formatting offline and deterministic

The formatter SHALL make no network request, read no remote asset and emit the
same text for the same summary and options. It SHALL not change the report
summary schema or the HTML report.

#### Scenario: Repeatable output

- **WHEN** the same inputs and `--ci` mode run twice
- **THEN** the CI text is byte-identical

#### Scenario: No network

- **WHEN** `--ci` runs
- **THEN** it uses only the in-memory summary
- **AND** it makes no HTTP, Git or telemetry request

### Requirement: Document CI usage

The repository SHALL document GitHub Actions and GitLab examples, including
stdout annotations and `$GITHUB_STEP_SUMMARY`/`--ci-out` usage.

#### Scenario: Copyable examples

- **WHEN** a CI engineer opens `docs/CI.md`
- **THEN** the GitHub and GitLab commands are copyable
- **AND** the exit-code and no-network behavior is stated

### Requirement: Keep an opt-in run history

The CLI SHALL accept `--history <file>` and `--history-limit <n>` and keep an
aggregate run history in that sidecar. It SHALL read, append and write
atomically, keep the newest configured number of runs (default 30, range 1 to
365), and reject corrupt, oversized or unsupported files before writing. The
reader SHALL accept schema version 1 and 2; the writer SHALL write schema 1 for a
default run on a schema-1 file and schema 2 when the limit is above 30 or the
file already uses schema 2. A missing file starts empty. An identical last run
SHALL NOT be duplicated. Without the flag no history is read or written and no
history data enters the report.

#### Scenario: First run creates the sidecar

- **WHEN** `--history` points to a missing file, `--out` is set and the limit is
  the default 30
- **THEN** the file is created with schema version 1 and one run entry
- **AND** the report is written normally
- **AND** the first run has no Trends tab

#### Scenario: Second run appends

- **WHEN** the sidecar already has entries and another report is generated with
  the same flag
- **THEN** the new run is appended
- **AND** the Trends view receives both entries

#### Scenario: Identical last run is not duplicated

- **WHEN** the last entry has the same aggregate id as the current run, even
  with a different recorded time
- **THEN** the file keeps one copy with the old timestamp
- **AND** the report still renders

#### Scenario: Retention

- **WHEN** the file already has more entries than the configured window, or 30
  entries with the default
- **THEN** the newest configured number of runs is read
- **AND** the current run is appended unless it dedupes
- **AND** the newest configured number of runs is kept, so 31 entries with a
  limit of 40 store 32 and 40 entries with a limit of 40 store 40
- **AND** the file never grows past the configured window

#### Scenario: Configured window

- **WHEN** `--history-limit 5` is used with seven existing entries
- **THEN** the newest five are read
- **AND** the current run is appended unless it dedupes
- **AND** the report renders five Trends rows and the file stores five

#### Scenario: Missing and invalid files

- **WHEN** the file is missing
- **THEN** generation succeeds with an empty history
- **WHEN** the file is not valid JSON, has a schema version other than 1 or 2,
  exceeds the sidecar size cap, or has a malformed entry (bad ISO time,
  non-finite or negative count)
- **THEN** the CLI exits with code 1 and a message naming the file
- **AND** the file is not overwritten

#### Scenario: History requires HTML

- **WHEN** `--history` is used without `--out`
- **THEN** the CLI exits with a usage error naming both options
- **AND** nothing is written

#### Scenario: Path safety

- **WHEN** `--history` resolves to an input, the logo, `--out`, `--pdf`,
  `--email`, `--ci-out`, `--baseline`, or a path inside an input directory
  (even when the file does not exist yet)
- **THEN** the CLI exits with a usage error
- **AND** nothing is written

`--baseline` is owned by the `0.6-baseline-comparison` change. Until that flag
lands the CLI cannot receive it; the row names the final 0.6.0 state, and the
same note is kept in both changes' tasks.

#### Scenario: History write failure

- **WHEN** the sidecar cannot be written after a successful report
- **THEN** the CLI exits with code 1 and a message naming the file
- **AND** the already written HTML file stays in place
- **AND** no partial sidecar is left behind

#### Scenario: No history flag

- **WHEN** `--history` is absent
- **THEN** no history file is read or written
- **AND** no history data or Trends tab enters the report
- **AND** the Report and Details views are unchanged (only the shared client
  bundle and stylesheet may differ)

### Requirement: Document the history schema

The sidecar SHALL use schema 1 by default and 2 above limit 30 or when existing is 2; readers accept 1/2. Entries SHALL carry `id`, `recordedAt`, capped `title`, `status`, `counts`, `durationMs`, `attachments`, optional `flaky` and optional sanitized `revision` (1-200 code points, omit empty, reject non-string/empty/over-cap). No scenario/path data; reader ignores unknown fields; writer validates and caps at 1 MiB; shared builder derives `revision`.

#### Scenario: Aggregate-only entry

- **WHEN** a run is recorded
- **THEN** the entry contains only the documented aggregate fields
- **AND** old entries may omit `flaky` and `revision`
- **AND** a detail-mode entry may carry sanitized `revision`
- **AND** the documentation shows the schema, the retention/dedupe rules, the
  revision derivation rule and that a shared report embeds the prior-run
  aggregates it was generated with

#### Scenario: Writer matches the reader

- **WHEN** `writeHistory` receives a run with a field the reader rejects
  (including empty `""` or over-cap `revision`), an id longer than 128 UTF-16
  code units, or a serialized result above 1,048,576 bytes
- **THEN** it throws `Cannot write history file <file>: ...` and writes nothing
- **AND** the target file, if any, keeps its bytes

#### Scenario: Schema 2 is readable by 0.6 and rejected by 0.5

- **WHEN** a schema-2 sidecar is read by 0.6
- **THEN** it is accepted and the run fields are unchanged
- **WHEN** a 0.5 reader opens the same file
- **THEN** it exits 1 with `unsupported schema version "2"` and the file is not
  rewritten

### Requirement: Add a report locale option

The CLI SHALL accept `--locale <tag>` for the HTML report. It SHALL require
`--out`, default to `en`, and apply to the report only. `--json`, `--ci` and
their outputs SHALL stay English and byte-identical. An empty or unsupported tag
SHALL be a usage error naming the supported locales.

#### Scenario: Locale with HTML

- **WHEN** `--locale de --out report.html` is used
- **THEN** the report is German
- **AND** the process exits 0

#### Scenario: Locale without HTML

- **WHEN** `--locale de` is used with `--json` or `--ci` and no `--out`
- **THEN** the CLI exits 2 and says the option needs `--out`
- **AND** stdout and files are unchanged

#### Scenario: Unsupported tag

- **WHEN** `--locale fr` is used
- **THEN** the CLI exits 2 with the supported list
- **AND** no report or history file is written

### Requirement: Expose the locale on the render API

`RenderReportOptions` and `RenderOptions` SHALL accept an optional `locale`.
`renderReport` and `CucumberHtmlStream` SHALL render the given locale and
`generateReport` SHALL pass it through. The default SHALL be `en`. The summary,
JSON keys and CI text SHALL not change.

#### Scenario: API parity

- **WHEN** `renderReport` and `CucumberHtmlStream` receive the same model and
  `locale: 'de'`
- **THEN** both produce German report HTML
- **AND** neither changes the summary or CI output

#### Scenario: Default

- **WHEN** the option is omitted
- **THEN** the HTML is English
- **AND** the existing English goldens stay valid apart from `dir="ltr"`, the
  documented client-message block, the generated script and its CSP hash

#### Scenario: Unsupported API locale

- **WHEN** `renderReport` or `CucumberHtmlStream` receives an unknown locale
- **THEN** it throws an error naming the supported locales
- **AND** no partial HTML is returned

### Requirement: Add the email output option

The CLI SHALL accept `--email <file>` and count it as an output. It SHALL
require a non-empty path and at least one input. Without `--out` it SHALL still
write the summary-only email. `--json`, `--ci` and their text SHALL stay
English and unchanged; `--ci-out` SHALL still require `--ci markdown`.

#### Scenario: Email alone

- **WHEN** `--email summary.html` is used without `--out`, `--json` or `--ci`
- **THEN** the email is written from the summary
- **AND** no report is generated
- **AND** the process exits 0

#### Scenario: Email with JSON or CI

- **WHEN** `--email summary.html --json` is used without `--out`
- **THEN** the JSON summary is printed as today
- **AND** the email is written in addition
- **AND** the JSON bytes do not change

#### Scenario: Empty path

- **WHEN** `--email ''` is used
- **THEN** the CLI exits 2 and names the missing path
- **AND** nothing is written

### Requirement: Extend the locale scope to email

`--locale` SHALL apply to the email as well as the report and SHALL be accepted
with `--email` even without `--out`. With only `--json` or `--ci`, `--locale`
SHALL stay a usage error. The CLI, JSON and CI text SHALL stay English.

#### Scenario: Localized email

- **WHEN** `--email summary.html --locale de` is used without `--out`
- **THEN** the email labels and number/date formatting are German
- **AND** no report is generated

#### Scenario: JSON-only locale

- **WHEN** `--locale de --json` is used without `--out` or `--email`
- **THEN** the CLI exits 2
- **AND** stdout is unchanged

### Requirement: Validate email paths and writes

The email path SHALL NOT equal an input, the logo, `--out`, `--ci-out`,
`--history` or `--manifest`, or be inside an input directory even
when the target does not exist. The CLI SHALL write in the order report, email,
history, `--ci-out`, manifest, stdout, with the PDF between report and
email when present. On an email write failure it SHALL exit 1 with the email
path (not the temporary name), keep an already written report, and SHALL NOT
write the history/`--ci-out`/manifest or print the JSON/CI stdout. No
partial email SHALL remain.

#### Scenario: Collision

- **WHEN** `--email` resolves to an input, the logo, `--out`, `--ci-out`, the
  history file, the manifest or a path inside an input directory
- **THEN** the CLI exits 2
- **AND** nothing is written

#### Scenario: Email write failure

- **WHEN** the email cannot be written after the report or summary
- **THEN** the CLI exits 1 and names the email path
- **AND** the report stays
- **AND** the history, `--ci-out` and manifest are not written and the
  JSON/CI stdout is not printed
- **AND** no partial email remains

### Requirement: Apply the email appearance options

`--title` SHALL set the email heading and suggested subject. A validated
`--accent` SHALL set the top border even without `--out`; an invalid value SHALL
be ignored.

#### Scenario: Appearance options

- **WHEN** `--email summary.html --title "Nightly" --accent #1b5e20` is used
  without `--out`
- **THEN** the email heading and suggested subject use `Nightly`
- **AND** the validated accent is the top border
- **AND** no report is generated

### Requirement: Confirm the email output

When stdout is free (the email alone or with `--out`), the CLI SHALL print
`Email written to <path>` alongside the report confirmation. When `--json` or
`--ci` uses stdout, the machine output SHALL stay unchanged and no extra email
line SHALL be added.

#### Scenario: Email alone

- **WHEN** `--email summary.html` is the only output
- **THEN** stdout says the email was written
- **AND** exits 0

#### Scenario: Machine stdout

- **WHEN** `--email summary.html --json` is used
- **THEN** stdout contains only the JSON summary
- **AND** the email is written

### Requirement: Expose renderEmail

The package SHALL export `renderEmail(summary, options)`, returning the email
HTML for a `ReportSummary`. The options SHALL include the resolved title, locale
and optional report name, a validated accent colour and the generated `Date`;
the first slice SHALL NOT accept a logo. It SHALL NOT write files, send mail or
make requests.

#### Scenario: API and CLI parity

- **WHEN** the CLI writes an email and `renderEmail` is called with the same
  summary and options and a pinned clock
- **THEN** the HTML is identical

### Requirement: Add the PDF output option

The CLI SHALL accept `--pdf <file>` as an output. It SHALL require a non-empty
path and at least one input. The PDF SHALL compose with `--out`, `--email`,
`--json`, `--ci`, `--history` and `--manifest`, and SHALL follow the
order report → PDF → email → history → `--ci-out` → manifest → stdout
(the PDF is written before the email that names it). A missing optional engine
SHALL exit 1 with install instructions; the report remains and the
email/later outputs are skipped.

#### Scenario: PDF alone

- **WHEN** `--pdf run.pdf` is the only output
- **THEN** the report HTML is rendered in memory for the PDF without being written
- **AND** the PDF is written and the process exits 0
- **AND** stdout says the PDF was written

#### Scenario: Composition

- **WHEN** `--out report.html --email summary.html --pdf run.pdf` is used
- **THEN** the report, PDF and email are written in that order
- **AND** a PDF failure keeps the report and skips email, history, `--ci-out`,
  manifest and stdout

#### Scenario: Missing engine

- **WHEN** the optional Playwright/Chromium engine is absent
- **THEN** the CLI exits 1 with the install instructions
- **AND** the report (if already written) stays
- **AND** no email/PDF is left partial

### Requirement: Override the PDF render deadline

The CLI SHALL accept `--pdf-timeout <ms>` only together with `--pdf`. The value
SHALL be a positive decimal integer of at most 2,147,483,647; `0`, negative
values, fractions, leading-zero forms and non-numeric values SHALL exit 2 with a
message naming `--pdf-timeout`. The value SHALL be passed to `renderPdf` as
`timeoutMs` and SHALL replace the five-minute default. `--help` and the usage
text SHALL list the option.

#### Scenario: Timeout override

- **WHEN** `--pdf run.pdf --pdf-timeout 120000` is used
- **THEN** `renderPdf` receives `{ timeoutMs: 120000 }`
- **AND** the PDF is written normally

#### Scenario: Invalid timeout

- **WHEN** `--pdf-timeout` is `0`, negative, fractional, non-numeric or above
  2,147,483,647
- **THEN** the CLI exits 2
- **AND** no PDF is written

#### Scenario: Timeout without a PDF

- **WHEN** `--pdf-timeout 1000` is used without `--pdf`
- **THEN** the CLI exits 2 and names the missing `--pdf`
- **AND** nothing is written

### Requirement: State the PDF-only scope limits

Without `--out`, the PDF-only route SHALL still export the complete archive, but
`--logo` and `--history` SHALL remain usage errors (they require a report file)
and no report HTML file SHALL be written. The email with `--pdf` and no `--out`
SHALL name the PDF as the full artifact; the PDF is written before the email.

#### Scenario: PDF-only logo or history

- **WHEN** `--pdf run.pdf --logo favicon.svg` or `--history runs.json` is used
  without `--out`
- **THEN** the CLI exits 2 and names the missing `--out`
- **AND** nothing is written

#### Scenario: Email names the PDF

- **WHEN** `--email summary.html --pdf run.pdf` is used without `--out`
- **THEN** the PDF is written before the email
- **AND** the email names `run.pdf`
- **AND** no report HTML is written

### Requirement: Extend the locale scope to the PDF

`--locale` SHALL be accepted with `--pdf` even without `--out` or `--email`.
The PDF SHALL use the report locale for text, numbers and dates; the CLI, JSON
and CI text SHALL stay English. No new catalog keys SHALL be added for the PDF.

#### Scenario: German PDF

- **WHEN** `--pdf run.pdf --locale de` is used without `--out`
- **THEN** the PDF is German
- **AND** no report file is written

#### Scenario: JSON-only locale

- **WHEN** `--locale de --json` is used without `--out`, `--email` or `--pdf`
- **THEN** the CLI exits 2
- **AND** stdout is unchanged

### Requirement: Validate PDF paths and writes

The PDF path SHALL NOT equal an input, the logo, `--out`, `--ci-out`,
`--history`, `--email` or `--manifest`, or lie inside an input
directory (canonicalized/case-aware). It SHALL be written atomically after the
report and before the email. A write or render failure SHALL exit 1 with the
PDF path, keep the report, skip the email, history, `--ci-out`, manifest and
stdout, and leave no partial PDF.

#### Scenario: Collision

- **WHEN** `--pdf` resolves to an input, the logo, `--out`, `--ci-out`,
  `--history`, `--email`, the manifest or a path inside an input directory
- **THEN** the CLI exits 2
- **AND** nothing is written

#### Scenario: Write or render failure

- **WHEN** the PDF cannot be written or rendered
- **THEN** the CLI exits 1 and names the PDF path
- **AND** the report stays
- **AND** the email/history/`--ci-out`/manifest/stdout outputs are skipped
- **AND** no partial PDF remains

### Requirement: Expose renderPdf

`renderPdf(html, options)` SHALL return PDF bytes without writing files or a server via the optional engine. Options SHALL include `timeoutMs`, `format?` (`a4`/`letter`, default `a4`), `paper?`, `header?`, `pageNumbers?`, `title?` (default `Tolkira report`), `footer?`, `tagged?` (default false) and `chromiumSandbox?` (default false), plus landed sibling options; the list is additive. Defaults preserve behavior; invalid values reject before launch; tagged/sandbox follow `pdf-export`; no fallback.

#### Scenario: API and CLI parity

- **WHEN** the CLI writes a PDF with supported opt-in PDF options (including landed `--pdf-format` or `--pdf-paper` as valid alternatives, never together, plus `--pdf-header`, `--pdf-page-numbers`, `--pdf-footer`, `--pdf-sandbox` and `--pdf-tagged`) and `renderPdf` is called with the same HTML, equivalent options and engine
- **THEN** the PDFs are equivalent for the same engine
- **AND** no file is written by the API
- **AND** every landed sibling option/value (paper dimensions/conflict/orientation, literal footer text/12 mm inset row/narrow facts, sandbox launch mode/no fallback, header/page numbers/timeout) is preserved, not dropped

#### Scenario: Default print state unchanged

- **WHEN** `renderPdf(html)` is called without any new options, or with `paper`, `footer`, `tagged` or `chromiumSandbox` absent or off/default
- **THEN** it uses A4, no custom paper, no header/footer/page numbers or footer text, tagged off, no OS sandbox launch option (`chromiumSandbox: false`/`--no-sandbox` semantics, no key) and the existing timeout default, with the 12 mm `@page` insets
- **AND** `page.pdf` receives no `tagged` property and output matches the existing default contract and deterministic fake/mocked engine bytes; landed sibling defaults stay unchanged, including `title` default `Tolkira report` and ignored without `header`
- **AND** `renderPdf` emits no PDF size warning and adds no size/warning option

#### Scenario: Opt-in print state parity

- **WHEN** the CLI uses `--pdf-format letter --pdf-header --pdf-page-numbers --pdf-footer "<text>" --pdf-tagged` (format Letter without `--pdf-paper`) and `renderPdf` is called with equivalent `format`, `header`, `pageNumbers`, `title`, `footer`, `tagged` and same HTML
- **THEN** both produce equivalent PDFs for the same engine
- **WHEN** the CLI uses `--pdf-paper <w>x<h> --pdf-header --pdf-page-numbers --pdf-footer "<text>" --pdf-tagged` (custom paper without `--pdf-format`) and `renderPdf` is called with equivalent `paper`, `header`, `pageNumbers`, `title`, `footer`, `tagged` and same HTML
- **THEN** both produce equivalent PDFs for the same engine
- **AND** `--pdf-format` and `--pdf-paper` are never passed together; combining them is a validation error (exit 2/reject naming both) per `pdf-export`
- **AND** `paper` stays 30–5000 mm with up to two decimals, maps to Chromium width/height mm without `format`, and orientation follows width × height; `footer` stays literal sanitized/escaped/capped with literal caller-text caveat/no path redaction, centered alone or 12 mm-inset row with page numbers, long/wide/narrow accepted limits
- **WHEN** the CLI uses `--pdf --pdf-sandbox` and `renderPdf` is called with `chromiumSandbox: true` for the same HTML and engine
- **THEN** both produce equivalent PDFs on a supported host and both reject/exit 1 with sandbox guidance when the sandbox cannot start, with no silent fallback/retry; default launch stays unsandboxed, root/container limits, verified non-root user namespaces/permitting policy and no SUID helper shipped/documented as available stay preserved
- **AND** invalid option values (including non-string `footer`, bad `paper`, `format` with `paper`, non-boolean `tagged` or `chromiumSandbox`) reject/exit 2 before writes, checked in landed validation order (format/paper conflict first, format, paper, header, pageNumbers, title, footer, chromiumSandbox, then `tagged` after `chromiumSandbox` and before engine import/launch), so combined-invalid precedence is pinned, as specified in `pdf-export`
- **AND** `--capabilities` stays schema-1 byte-identical (1,464 B / `fa405b04…` at prep; JSON block byte-equal; `reportWarnMb` shared-default prose and landed rejections preserved; no `tagged`/`modifiers`)

#### Scenario: Sandbox option validation and parity

- **WHEN** `renderPdf` receives a non-boolean `chromiumSandbox` (null, number, string, object, array or function)
- **THEN** it rejects with an error naming `chromiumSandbox` before importing or launching the engine
- **AND** no PDF bytes or file are produced
- **AND** `chromiumSandbox: false` and an omitted value both keep the existing launch config and bytes

#### Scenario: Tagged API parity

- **WHEN** `renderPdf(html, { tagged: true })` is called with the same HTML and engine as the CLI `--pdf-tagged` run, including composition with landed paper/footer/sandbox options
- **THEN** both produce equivalent tagged PDFs on supported Playwright/Chromium versions with the same structure markers, page count, MediaBox, extracted text and embedded images
- **AND** `tagged: false` leaves the default options and bytes unchanged and preserves landed sibling options/statuses

### Requirement: Emit Azure DevOps annotations

The CLI SHALL accept `--ci azure` and emit Azure DevOps logging commands to
stdout: `##vso[task.logissue type=error]` for executed failed, undefined and
ambiguous scenarios, `##vso[task.logissue type=warning]` for executed skipped,
pending and unknown scenarios, and a final `##[section]Tolkira: ...` line with
the exact scenario counts. It SHALL keep exit 0 and SHALL NOT emit
`##vso[task.complete]`; `type=error` commands may still fail the Azure step.
Unexecuted scenarios SHALL be counted only.

#### Scenario: Failure annotation

- **WHEN** an executed scenario fails
- **THEN** the output contains an Azure error logging command with the feature,
  scenario and first failure message

#### Scenario: Warning and final counts

- **WHEN** an executed scenario is skipped, pending or unknown
- **THEN** the output contains an Azure warning logging command with the actual
  status
- **AND** the final section line states the exact counts and unexecuted total

#### Scenario: Unexecuted run

- **WHEN** every scenario is unexecuted
- **THEN** no scenario-level warning is emitted
- **AND** the final section counts them as unexecuted

#### Scenario: Run failed without a scenario error

- **WHEN** the run status is failed but no scenario-level error was emitted
- **THEN** one Azure error command names the run failure
- **AND** the final section is marked run failed

#### Scenario: Empty run

- **WHEN** the run has no scenarios
- **THEN** the final section says no scenarios were reported

### Requirement: Keep Azure annotations bounded and inert

Azure mode SHALL cap error annotations at 50 and warning annotations at 20,
adding one omitted warning line when a cap is reached. Every dynamic annotation
message SHALL have ANSI sequences and C0/C1 controls including CR stripped and
be truncated to 4000 code points before escaping. The remaining `%`, `]`, LF and
Unicode line separators SHALL be escaped so every command stays one inert line
(the internal CR `%0D` branch stays as unreachable defence; CR is already
stripped). `--ci-out` SHALL remain Markdown-only.

#### Scenario: Annotation cap

- **WHEN** more than 50 failed scenarios exist
- **THEN** at most 50 error commands are emitted
- **AND** one omitted warning line states the remainder

#### Scenario: Newline or bracket in data

- **WHEN** a scenario name or failure message contains a newline, `%` or `]`
- **THEN** the annotation remains one command line
- **AND** the text is still visible as escaped data after the agent unescapes it

#### Scenario: Long identity

- **WHEN** a feature or scenario identity is longer than 4000 code points
- **THEN** the complete dynamic annotation message is truncated before escaping

#### Scenario: ci-out rejection

- **WHEN** `--ci azure --ci-out summary.md` is requested
- **THEN** the CLI exits 2 with a usage message

#### Scenario: JSON remediation

- **WHEN** `--json --ci azure` is requested without `--ci-out`
- **THEN** the usage error says to drop one, or to use `--ci markdown` with
  `--ci-out`; it SHALL NOT suggest `--ci-out` for azure

### Requirement: Document CI packaging recipes

The CI documentation SHALL include Azure DevOps, Jenkins HTML Publisher and
sharded-report recipes. The Jenkins recipe SHALL state the stock CSP behavior
(inline CSS and `data:` images are blocked), the download-the-artifact default
and the current no-JS limit. The shard recipe SHALL show downloading shard
artifacts into separate producer directories and one Tolkira run; it SHALL warn
against mixing Cucumber and Playwright files in one directory.

#### Scenario: Jenkins recipe

- **WHEN** a reader opens the CI documentation
- **THEN** it shows a `post { always { ... } }` HTML Publisher step with
  `allowMissing`, a workspace-safe `reportDir`, the stock-CSP limitation and the
  download alternative
- **AND** it does not call a live Jenkins run tested

#### Scenario: Sharded reports

- **WHEN** a reader runs Cucumber or Playwright shards
- **THEN** the documentation shows downloading their artifacts into separate
  producer directories and one Tolkira run over them
- **AND** it distinguishes native Playwright JSON from blob `merge-reports`

### Requirement: Warn before parsing about large inputs

The CLI SHALL, after option and path validation and before parsing or rendering,
resolve the input file list once, stat the resolved files, and write one stderr
warning when their total is at least 50 MiB (52,428,800 bytes). The same
resolved list SHALL go to the scan and the loader. The warning SHALL name the
total at one decimal and the 50 MB threshold, name no path, and change no exit
code or output byte.

#### Scenario: At the threshold

- **WHEN** a valid run resolves 50 MiB of input
- **THEN** stderr contains exactly one line
  `tolkira: warning: input files total 50.0 MB, at or above the 50 MB early-warning threshold; parsing and rendering may take a while.`
- **AND** the report or summary is produced normally
- **AND** the process exits 0

#### Scenario: Below the threshold

- **WHEN** the resolved inputs total 50 MiB minus one byte
- **THEN** no early-warning line is written

#### Scenario: Directory total

- **WHEN** a directory resolves several files whose sizes sum to at least
  50 MiB
- **THEN** the warning names the summed total at one decimal
- **AND** the scan and the loader receive the same resolved file list

#### Scenario: Malformed large input

- **WHEN** a 50 MiB input cannot be parsed
- **THEN** the early input warning is written before the parse error
- **AND** the CLI exits 1 with the parse error
- **AND** no partial output remains

#### Scenario: JSON-only run

- **WHEN** `--json` is used with a large input and no report
- **THEN** stdout contains only the JSON summary
- **AND** the warning is on stderr

#### Scenario: Usage error

- **WHEN** an invalid option or a path rejected by option/path validation
  (for example an invalid `--max-size` or an output that would overwrite an
  input)
- **THEN** no early-warning line is written
- **AND** the CLI exits 2 with its usage error

A missing input is not a usage error: the loader reports it with its existing
ENOENT message and exit 1.

### Requirement: Keep the scan cheap and the limits unchanged

The scan SHALL read no file content, SHALL use the one resolved file list that
the loader also receives, and SHALL count each resolved path once. It SHALL add
no option, dependency or network request. The per-file 100 MB guard SHALL run
before the read. The total 100 MB cap SHALL apply to unique loaded content
after content dedupe and skip decisions, and its error SHALL read
`Inputs exceed 100 MB in total. Split the run into smaller inputs or reduce the attachment payload.`
The post-render report-size warning SHALL stay, and both the early warning and
the report-size warning MAY appear in one run. The early total and the
report-size warning's `input` value measure different sets (resolved file sizes
versus content-deduped loader bytes) and MAY differ.

#### Scenario: Stat-only scan

- **WHEN** the scan reads a large file whose content cannot be read
- **THEN** it reports the file size without a content read
- **AND** no parse or render is started by the scan

#### Scenario: Repeated path

- **WHEN** the same input path is passed twice
- **THEN** the scan counts it once
- **AND** the loader still reads it once

#### Scenario: Hard cap

- **WHEN** the unique loaded content exceeds 100 MB
- **THEN** the input-cap error exits 1 with
  `Inputs exceed 100 MB in total. Split the run into smaller inputs or reduce the attachment payload.`
- **AND** the early input warning does not replace that message

#### Scenario: Two identical large files

- **WHEN** two resolved files contain identical 51 MiB content and the unique
  content is below 100 MB
- **THEN** generation succeeds
- **AND** the content is loaded once
- **AND** the loader counts one input file and one copy of the bytes

#### Scenario: Skipped files do not count toward the cap

- **WHEN** a directory contains a valid report and two different 51 MiB files
  that the loader skips
- **THEN** generation succeeds
- **AND** neither skipped file counts toward the cap, `inputFiles` or
  `inputBytes`

#### Scenario: Single file over the cap before read

- **WHEN** one resolved file is larger than 100 MB, even when its content is
  malformed
- **THEN** generation fails with the input-cap error before the content is
  parsed
- **AND** no report is written

#### Scenario: Both warnings

- **WHEN** a large input also produces a report above `--max-size`
- **THEN** the early input warning and the report-size warning both appear
- **AND** the two totals may differ because they measure different sets
- **AND** the report is still written

#### Scenario: No new surface

- **WHEN** the change is complete
- **THEN** no new CLI option or dependency exists
- **AND** the scan changes no report, JSON, CI, email or history byte

### Requirement: Document the early input warning

The documentation SHALL state the 50 MiB threshold, the exact warning line and
its MB unit, that the warning is advisory, that it names no path, and that it
does not change the exit code or any output byte. It SHALL also state that the
early total and the report-size warning's `input` value can differ.

#### Scenario: Agent guide

- **WHEN** a reader opens the CLI or limits documentation
- **THEN** the early input warning, its threshold, its exact line and its
  advisory nature are stated
- **AND** the two-number difference from the report-size warning is stated
- **AND** the existing 100 MB input cap and report-size warning are still
  documented separately

### Requirement: Make the history window configurable

The CLI SHALL accept `--history-limit <n>` only with `--history`. `n` SHALL be a
decimal integer from 1 to 365; the default SHALL be 30. The limit SHALL bound
the runs read, appended, written and rendered in Trends. An invalid value SHALL
exit 2 naming the range; without `--history` it SHALL exit 2 naming both
options. Without the flag the 30-run behaviour SHALL be unchanged.

#### Scenario: Smaller window

- **WHEN** `--history-limit 5` is used with a sidecar that holds seven runs
- **THEN** the newest five runs are read, written and rendered in Trends
- **AND** the report is generated normally
- **AND** the process exits 0

#### Scenario: Larger window

- **WHEN** `--history-limit 40` is used with a sidecar that holds 40 runs and a
  new current run
- **THEN** the current run is appended and the newest 40 of the 41 runs are kept
- **AND** all 40 kept runs are rendered in Trends
- **AND** the file does not grow past 40 runs

#### Scenario: One run

- **WHEN** `--history-limit 1` is used
- **THEN** the sidecar keeps one run
- **AND** no Trends tab is rendered

#### Scenario: Default

- **WHEN** `--history` is used without `--history-limit`
- **THEN** the window is 30
- **AND** the CI bytes match the previous release
- **AND** the report differs from the previous release only by the 170 B
  measured scroll-offset script and, with two or more history runs, the
  documented Trends shell CSS
- **AND** the email matches except its generated timestamp
- **AND** the JSON matches apart from the additive outline `example` field,
  which is owned by the baseline change

#### Scenario: Invalid value

- **WHEN** `--history-limit` is `0`, `366`, `1.5`, `abc`, `05` or empty
- **THEN** the CLI exits 2 and names the range 1 to 365
- **AND** no report or sidecar is written

#### Scenario: Missing history option

- **WHEN** `--history-limit 10` is used without `--history`
- **THEN** the CLI exits 2 and names both options
- **AND** nothing is written

#### Scenario: Missing HTML

- **WHEN** `--history --history-limit 10` is used without `--out`
- **THEN** the existing `--history` requires `--out` error exits 2
- **AND** nothing is written

#### Scenario: Help lists the option

- **WHEN** `--help` is requested
- **THEN** the usage text lists `--history-limit <n>`

### Requirement: Keep the sidecar schema and cap

The reader SHALL accept schema version 1 and 2. The writer SHALL write schema 1
unless the limit is above 30 or the file is already schema 2, then schema 2. The
writer SHALL prune the oldest entries until the serialized file is at or below
1,048,576 bytes and SHALL never write a file the reader would reject. A file
above 1 MiB or with an invalid entry SHALL be rejected without a rewrite.

#### Scenario: Default schema

- **WHEN** a schema-1 file is written with the default limit
- **THEN** the file stays schema version 1

#### Scenario: Extended schema

- **WHEN** a file is written with `--history-limit 40`, or the read file was
  already schema 2
- **THEN** the file is schema version 2
- **AND** no run field changes

#### Scenario: Writer stays under the cap

- **WHEN** a schema-2 file's serialized form would exceed 1,048,576 bytes
- **THEN** the writer drops the oldest entries until the bytes are at or below
  the cap
- **AND** the newest entry remains
- **AND** the written file re-reads successfully

#### Scenario: Oversized or invalid file

- **WHEN** the sidecar is above 1 MiB or has an invalid entry
- **THEN** the CLI exits 1 and names the file
- **AND** the file is not rewritten

### Requirement: Prune to the configured window

A lower limit SHALL prune on the next successful write; a higher limit SHALL NOT
recover dropped runs. A 0.5 reader SHALL reject a schema-2 file with its visible
unsupported-version error and leave it untouched.

#### Scenario: Prune on write

- **WHEN** a 31-entry sidecar is read with `--history-limit 10` and a new current
  run is generated
- **THEN** the newest 10 runs are read and the report shows 10
- **AND** the current run is appended unless it dedupes
- **AND** the next successful write stores the newest 10 runs
- **AND** the 21 runs older than the read window are gone

#### Scenario: Raise within the file

- **WHEN** a 31-entry sidecar is read with `--history-limit 40` and a new current
  run is generated
- **THEN** all 31 runs are read
- **AND** the current run is appended unless it dedupes
- **AND** the next write stores 32 runs, not 40

#### Scenario: Dedupe

- **WHEN** the last run is identical to the current run
- **THEN** it is not appended
- **AND** the old timestamp stays
- **AND** the window still bounds the list

#### Scenario: Dropped runs stay dropped

- **WHEN** a window was lowered and the file was written
- **THEN** raising the limit later does not restore the dropped runs
- **AND** the report renders the runs that remain

#### Scenario: Older reader

- **WHEN** a 0.5 reader opens a schema-2 sidecar
- **THEN** it exits 1 with its unsupported-version error
- **AND** the file is not rewritten or truncated

### Requirement: Expose the limit on the API

`readHistory`, `appendHistory` and `writeHistory` SHALL accept an optional
limit and SHALL default an omitted limit to 30; `generateReport` SHALL accept
`historyLimit` with the same default; an invalid limit SHALL throw a clear error.
`renderReport` and `CucumberHtmlStream` SHALL render the list they are given and
SHALL NOT prune it.

#### Scenario: History functions

- **WHEN** `readHistory`, `appendHistory` or `writeHistory` receives a limit of
  5
- **THEN** it keeps the newest five runs
- **AND** the same validation range applies

#### Scenario: Default limit

- **WHEN** an API function is called without a limit
- **THEN** it uses exactly 30
- **AND** `generateReport` returns at most 30 runs

#### Scenario: generateReport

- **WHEN** `generateReport` receives `historyLimit: 5`
- **THEN** the returned history has at most five runs
- **AND** the report's Trends view renders those five

#### Scenario: renderReport as given

- **WHEN** `renderReport` receives a 40-entry history list
- **THEN** it renders all 40 runs
- **AND** it does not prune the list

#### Scenario: Invalid API limit

- **WHEN** an API function receives `0`, `366`, `1.5` or a non-number
- **THEN** it throws an error naming the range 1 to 365
- **AND** it writes no file

### Requirement: Read an explicit baseline summary

The CLI SHALL accept `--baseline <file>` as a read-only schema-2 summary and SHALL require `--out`, `--pdf`, `--json`, `--ci markdown` or `--index`. A colliding path SHALL exit 2; a missing, unreadable, non-regular, oversized, invalid or wrong-schema baseline SHALL exit 1, writing nothing.

#### Scenario: Baseline with a report

- **WHEN** `--out report.html --baseline previous.json` is used with a valid
  schema-2 baseline
- **THEN** the report contains the comparison panel
- **AND** the baseline file's bytes and modification time are unchanged

#### Scenario: Static report with a baseline

- **WHEN** `--static --baseline previous.json --out report.html` is used with a
  valid schema-2 baseline
- **THEN** the process exits 0
- **AND** the report is the static form
- **AND** the baseline comparison panel is visible without JavaScript
- **AND** the document has one `<main>` and no `<script>`

#### Scenario: Missing baseline

- **WHEN** `--baseline missing.json` is used
- **THEN** the CLI exits 1 and names the file
- **AND** no report, JSON, CI text, email or index is written

#### Scenario: Wrong schema

- **WHEN** the baseline is a history sidecar (any schema version) or any version
  other than 2
- **THEN** the CLI exits 1 and names the supported version
- **AND** no output is written

#### Scenario: Baseline surface required

- **WHEN** `--baseline previous.json` is used with only `--email`, or with only
  `--ci github` or `--ci azure`
- **THEN** the CLI exits 2 and names the surfaces that show the comparison
- **AND** nothing is written

#### Scenario: Baseline path collision

- **WHEN** `--baseline` names an input, the logo, `--out`, `--pdf`, `--email`,
  `--history`, `--ci-out`, `--manifest`, `--index`, or a path inside an input
  directory, even when the baseline file does not exist
- **THEN** the CLI exits 2 and writes nothing

#### Scenario: Oversized or non-regular baseline

- **WHEN** the baseline is larger than 10,485,760 bytes, a directory, a symlink
  to a directory or another non-regular file
- **THEN** the CLI exits 1 and names the file and the limit
- **AND** a summary larger than 10 MiB cannot be a baseline
- **AND** no output is written

#### Scenario: BOM and `..` URI

- **WHEN** the baseline starts with a UTF-8 BOM or carries a `..` segment in a
  scenario URI
- **THEN** the BOM is stripped before parsing
- **AND** the URI is passed through the canonical display-URI rule (percent
  fixed point, terminal stripping, in-memory dot/`..` resolution with home-root
  protection), never resolved against the file system

#### Scenario: Encoded baseline identity

- **WHEN** a baseline scenario or current row has an absolute/file/drive/UNC/
  authority or relative URI
- **THEN** the comparison uses the canonical decoded display URI for identity,
  re-normalising stored baseline URIs through `displayUri` when read
- **AND** some old encoded URIs still match; mismatches arise only where the
  fallback feature changed or the old stored display text differs after
  re-normalisation, and old baseline fallbacks may still render stale user-name
  text until re-baselined with 0.9.0 (no automatic migration)

#### Scenario: Help lists the option

- **WHEN** `--help` is requested
- **THEN** the usage text lists `--baseline <file>`

#### Scenario: Index is a baseline surface

- **WHEN** `--baseline previous.json --index index.md` is used with a valid
  schema-2 baseline
- **THEN** the CLI exits 0 and writes the index with baseline comparison
  Markdown
- **AND** no report, PDF, JSON or CI output is required

### Requirement: Reject hostile baseline shapes

The reader SHALL reject a non-object scenario entry, a missing required field, a
missing `executed`, a wrong field type, an unknown status, a value nested deeper
than 64 levels and a `__proto__`, `constructor` or `prototype` own key on the
document or a scenario entry with exit 1 and no write.

#### Scenario: Hostile invalid shapes

- **WHEN** the baseline has a non-object scenario entry, a missing required
  field, a missing `executed`, a wrong field type, an unknown status or a value
  nested deeper than 64 levels
- **THEN** the CLI exits 1 and names the file and the reason
- **AND** nothing is written

#### Scenario: Prototype keys

- **WHEN** the baseline has a `__proto__`, `constructor` or `prototype` own key
  on the document or a scenario entry
- **THEN** the CLI exits 1 and names the file
- **AND** nothing is written
- **AND** `Object.prototype` is unchanged

#### Scenario: Symlink to a regular file

- **WHEN** the baseline path is a symlink to a regular file
- **THEN** the reader reads the target file
- **AND** the comparison succeeds

### Requirement: Match baseline scenarios by stable identity

The comparison SHALL group by feature name + scenario name, match a unique base
key, then pair a repeated group in two passes: by the example coordinate when
every row on both sides carries it, then by display URI when exactly one
genuinely unmatched row on each side carries it. Any remaining unpaired row
SHALL make the whole group ambiguous and count it once. No pickle id, position,
line, tags, step text, status or order SHALL be used.

#### Scenario: Reordered run

- **WHEN** the current run has the same scenarios in a different order
- **THEN** every scenario matches its baseline row
- **AND** the new-failure, fixed and still-failing counts are all zero

#### Scenario: Renamed feature file

- **WHEN** a `*.feature` file is renamed but the feature and scenario names are
  unchanged and the base key is unique
- **THEN** its scenarios match their baseline rows
- **AND** none is reported as new or not in this run

#### Scenario: Renamed scenario

- **WHEN** a scenario name changes
- **THEN** the baseline row is reported as not in this run
- **AND** the current row is reported as a new failure or added
- **AND** no row is reported as modified

#### Scenario: Repeated name in a renamed file

- **WHEN** a repeated non-outline name appears in a renamed `*.feature` file
- **THEN** the URI no longer matches and the group is ambiguous
- **AND** no row in it is reported as new, fixed or not in this run

#### Scenario: Outline examples

- **WHEN** two outline rows share a feature and scenario name but carry
  different example coordinates
- **THEN** each current row matches its baseline row by coordinate
- **AND** no row is ambiguous

#### Scenario: 0.5 baseline with repeated names

- **WHEN** a 0.5 baseline without `example` has repeated names in different
  display URIs
- **THEN** each row pairs by URI
- **AND** repeated names in the same URI make the group ambiguous instead of
  pairing by order

#### Scenario: Ambiguous duplicate names

- **WHEN** a base-key group has repeated names without usable coordinates or
  unique URIs on both sides
- **THEN** the whole group is excluded from the tracked counts
- **AND** none of its baseline rows is listed as not in this run
- **AND** `ambiguous` counts the group once
- **AND** no row is paired by order or status

### Requirement: Classify matched pairs

The comparison SHALL classify each matched pair by the table, with F = failing
(`failed`, `undefined`, `ambiguous`), P = passing (`passed`), O = other
(`skipped`, `pending`, `unknown`) and U = unexecuted:

| Baseline | Current | Class |
| --- | --- | --- |
| F | F | still failing |
| F | P | fixed |
| F | O, U | `other` |
| P | F | new failure |
| P | P, O, U | `other` |
| O | F | new failure |
| O | P, O, U | `other` |
| U | F | new failure |
| U | P, O, U | `other` |

#### Scenario: Status classes

- **WHEN** a matched pair is classified
- **THEN** `failed`, `undefined` and `ambiguous` are failing
- **AND** `passed` is passing
- **AND** `skipped`, `pending` and `unknown` are other
- **AND** an unexecuted current row is unexecuted

#### Scenario: New failure

- **WHEN** a scenario passed, was unexecuted, or was another status in the
  baseline and fails now, or is absent from the baseline and fails now
- **THEN** it is counted once as a new failure
- **AND** it is not counted as added

#### Scenario: Fixed

- **WHEN** a scenario failed in the baseline and passes now
- **THEN** it is counted once as fixed

#### Scenario: Still failing

- **WHEN** a scenario failed in the baseline and still fails now
- **THEN** it is counted once as still failing

#### Scenario: No claim

- **WHEN** a scenario failed in the baseline and is skipped, pending, unknown or
  unexecuted now
- **THEN** it is counted once as `other`
- **AND** it is not counted as fixed, still failing or not in this run
- **AND** it has no per-scenario change

#### Scenario: Added

- **WHEN** an executed scenario is absent from the baseline and does not fail
- **THEN** it is counted as added
- **AND** it has no new-failure claim

#### Scenario: Not in this run

- **WHEN** a baseline scenario has no current match
- **THEN** it is counted as not in this run
- **AND** the report uses the wording "Not in this run"

#### Scenario: Unexecuted current row

- **WHEN** a baseline scenario has a current row that is present but unexecuted
- **THEN** it is not reported as not in this run
- **AND** it makes no status claim

### Requirement: Reconcile baseline counts

The comparison SHALL have one count set: `newFailures`, `fixed`,
`stillFailing`, `other`, `notInThisRun`, `added` and `ambiguous`. Every baseline
row outside an ambiguous group SHALL fall into exactly one of new failure, fixed,
still failing, `other` or not in this run; `added` counts current rows and
`ambiguous` counts groups.

#### Scenario: Unmatched current row

- **WHEN** a current row has no baseline match because its feature + name group
  has no baseline row at all
- **THEN** an executed failing row is a new failure
- **AND** an executed non-failing row is added
- **AND** an unexecuted row makes no claim and is not a baseline row
- **AND** a row in a repeated group that gains an extra current row is not
  unmatched; the whole group is ambiguous instead

#### Scenario: Count reconciliation

- **WHEN** the baseline has 10 rows outside ambiguous groups, with two new
  failures, one fixed, three still failing and one not in this run
- **THEN** `other` is 3
- **AND** `2 + 1 + 3 + 3 + 1` equals 10
- **AND** `added` and `ambiguous` are not part of that sum

### Requirement: Add the comparison to the JSON summary

With `--baseline`, the summary SHALL add a `baseline` object after `attachments`
and before `scenarios`, and a `change` field to each classified scenario. The
block SHALL carry the baseline status, seven counts and a capped `notInThisRun`
list; the counts stay complete. The schema stays 2 and no summary `id` field is
added. Without the flag there SHALL be no `baseline` or `change` key.

#### Scenario: Baseline block

- **WHEN** a run with a baseline is summarized
- **THEN** `schemaVersion` is 2
- **AND** `baseline.status` is the baseline overall status
- **AND** `baseline.counts` carries `newFailures`, `fixed`, `stillFailing`,
  `other`, `notInThisRun`, `added` and `ambiguous`
- **AND** every `notInThisRun` entry carries `feature`, `name`, `uri`, `status`,
  `executed` and optional `example`
- **AND** every classified scenario carries `change` after `executed`, with the
  value `new-failure`, `fixed`, `still-failing` or `added`
- **AND** unchanged, unexecuted and ambiguous rows carry no `change`
- **AND** no scenario or baseline entry carries an `id` field

#### Scenario: No baseline

- **WHEN** the same run is summarized without `--baseline`
- **THEN** no `baseline` or `change` key appears
- **AND** the Markdown CI bytes are identical to before the change
- **AND** the HTML is byte-identical to before the change apart from the
  measured scroll-offset script
- **AND** the only JSON delta is the additive outline `example`

#### Scenario: Nested baseline block

- **WHEN** the baseline file contains its own `baseline` block
- **THEN** the run succeeds
- **AND** the nested block is ignored

### Requirement: Cap and sort the not-in-this-run list

The `notInThisRun` array SHALL be capped at 50 entries and sorted by feature,
then name, then the example coordinate (examples then example, numeric, rows
without `example` last), then URI. `counts.notInThisRun` SHALL stay complete.

#### Scenario: Not-in-this-run order

- **WHEN** the capped list contains `#1.2`, `#1.10`, a row without `example`,
  and rows from two features
- **THEN** rows are grouped by feature, then name
- **AND** within one feature and name, `#1.2` sorts before `#1.10`
- **AND** the row without `example` sorts after every row with an `example` in
  the same feature and name
- **AND** ties use URI

#### Scenario: Capped not-in-this-run list

- **WHEN** the baseline has 60 scenarios not in this run
- **THEN** `counts.notInThisRun` is 60
- **AND** the `notInThisRun` array has 50 entries
- **AND** the entries are sorted deterministically

### Requirement: Expose the outline example coordinate in the summary

Every summary row for a Messages scenario-outline example SHALL carry `example`
as `#<examples>.<example>` with 1-based numbers, matching the report label,
whether or not a baseline is supplied. A plain, legacy JSON or JUnit scenario
SHALL NOT carry it. The field is additive, stays schema 2 and appears after
`attempt`.

#### Scenario: Outline rows

- **WHEN** a Messages outline with two examples blocks is summarized
- **THEN** each example row carries its `example` coordinate
- **AND** the report and summary labels agree

#### Scenario: Non-outline row

- **WHEN** a plain scenario, a legacy JSON scenario or a JUnit scenario is
  summarized
- **THEN** it has no `example` key

#### Scenario: Old baseline

- **WHEN** a 0.5 baseline without `example` is compared
- **THEN** unique scenario names still match
- **AND** repeated names in different URIs pair by URI
- **AND** repeated names in the same URI become ambiguous instead of pairing by
  order

### Requirement: Expose the baseline comparison on the API

The package SHALL export the `BaselineSummary` type and a
`BaselineRenderOptions` type that extends `RenderReportOptions` with
`baseline?: BaselineSummary`. `generateReport`, `renderReport` and
`summarizeReport` SHALL accept `options.baseline` as that projection.
`renderHtml` and `CucumberHtmlStream` SHALL NOT accept a baseline in 0.6.0 and
SHALL keep `RenderReportOptions`/`RenderOptions`; the stream's
same-input-same-HTML contract is unchanged. The API SHALL accept the projection,
never a path.

#### Scenario: API projection

- **WHEN** `generateReport`, `renderReport` or `summarizeReport` receives a
  `BaselineSummary`
- **THEN** the output contains the comparison
- **AND** no file is read by the API

#### Scenario: Stream limit

- **WHEN** a caller passes a `baseline` to `CucumberHtmlStream` or the internal
  `renderHtml`
- **THEN** the option is not part of the accepted type
- **AND** the stream output stays the same for the same envelopes and options

#### Scenario: Type export

- **WHEN** a TypeScript caller imports from `tolkira`
- **THEN** `BaselineSummary` and `BaselineRenderOptions` are exported

### Requirement: Emit one Markdown baseline line

With `--baseline` and `--ci markdown`, the summary SHALL include one line after
the counts table's trailing blank line and before the empty-run and
zero-executed returns, followed by one blank line:
`Baseline: <n> new failure(s) · <n> fixed · <n> still failing · <n> not in this run`,
with all four counts including zeros, plus ` · <n> ambiguous group(s)` only when
positive. `added` SHALL NOT appear. Without the flag there SHALL be no line.

#### Scenario: Mixed counts

- **WHEN** the comparison has two new failures, one fixed, three still failing
  and one not in this run
- **THEN** the Markdown contains exactly
  `Baseline: 2 new failures · 1 fixed · 3 still failing · 1 not in this run`
- **AND** one blank line separates it from the next block

#### Scenario: Zero counts

- **WHEN** the comparison has no tracked changes
- **THEN** the line reads
  `Baseline: 0 new failures · 0 fixed · 0 still failing · 0 not in this run`

#### Scenario: Singular new failure

- **WHEN** the comparison has one new failure and no other tracked change
- **THEN** the line reads
  `Baseline: 1 new failure · 0 fixed · 0 still failing · 0 not in this run`

#### Scenario: Ambiguous groups

- **WHEN** the comparison has one ambiguous group
- **THEN** the line ends with ` · 1 ambiguous group`

#### Scenario: Empty or all-unexecuted run

- **WHEN** the current run is empty or has zero executed scenarios and a
  baseline is supplied
- **THEN** the baseline line appears before `No scenarios in this report.` or
  `0 executed scenarios; ...`

#### Scenario: No baseline

- **WHEN** `--ci markdown` runs without `--baseline`
- **THEN** no baseline line appears
- **AND** the Markdown bytes are unchanged

#### Scenario: Other CI formats

- **WHEN** `--ci github` or `--ci azure` runs with a baseline and another
  comparison surface
- **THEN** the annotation bytes are unchanged

### Requirement: Keep the baseline read-only and offline

The baseline SHALL be read once, never written, and SHALL add no network
request, telemetry or runtime dependency. The report and summary SHALL NOT embed
the baseline file path. The comparison SHALL be deterministic: the same inputs,
baseline and options SHALL produce byte-identical report, summary and CI text.

#### Scenario: Read-only

- **WHEN** a run reads a baseline
- **THEN** the file's bytes and modification time are unchanged
- **AND** no temporary or rewritten baseline file remains

#### Scenario: Offline and deterministic

- **WHEN** the same run is repeated
- **THEN** the report, JSON and CI text are byte-identical
- **AND** no network request is made
- **AND** no dependency is added

### Requirement: Accept a UTF-8 BOM before the history sidecar

Both `readHistory` and the schema peek used by `writeHistory` SHALL remove
exactly one leading U+FEFF from the bounded sidecar text before `JSON.parse`
and SHALL otherwise keep the existing validation and error text. The strip
SHALL live in the shared bounded read path. A read SHALL NOT rewrite the file.
`writeHistory` SHALL NOT emit a BOM, and its next successful write SHALL
replace a BOM-prefixed file with BOM-free bytes while keeping the runs the
append would otherwise keep.

#### Scenario: BOM-prefixed valid sidecar

- **WHEN** a valid history sidecar starts with one UTF-8 BOM
- **THEN** `readHistory` returns the documented runs
- **AND** the result equals the same file read without the BOM
- **AND** the file bytes and modification time are unchanged

#### Scenario: BOM-only file

- **WHEN** the sidecar contains only a UTF-8 BOM
- **THEN** `readHistory` rejects with
  `Invalid history file <file>: not valid JSON`
- **AND** the file is not rewritten

#### Scenario: BOM followed by invalid JSON

- **WHEN** the sidecar starts with one UTF-8 BOM and the rest is not valid JSON
- **THEN** `readHistory` rejects with the same `not valid JSON` error
- **AND** the file is not rewritten

#### Scenario: Two leading BOMs

- **WHEN** the sidecar starts with two U+FEFF characters followed by valid JSON
- **THEN** exactly one is stripped and the remaining U+FEFF is not valid JSON
- **AND** `readHistory` rejects with the same `not valid JSON` error
- **AND** the file is not rewritten

#### Scenario: Append to a BOM-prefixed sidecar

- **WHEN** a valid BOM-prefixed sidecar holds existing runs and a new run is
  written through the history append path
- **THEN** the schema peek accepts the file and keeps its stored schema version
- **AND** `readHistory` returns the documented runs
- **AND** the append and write succeed
- **AND** the rewritten file starts with `{` and contains no BOM
- **AND** its bytes equal the same append against the same sidecar without the
  BOM, so no run is lost

#### Scenario: No-BOM regression

- **WHEN** a valid sidecar has no BOM
- **THEN** `readHistory` returns exactly the runs it returned before this change
- **AND** the existing schema, size, regular-file and entry validation is
  unchanged

#### Scenario: Writer output is unchanged

- **WHEN** `writeHistory` writes a schema-1 or schema-2 sidecar
- **THEN** the file starts with `{` and contains no BOM
- **AND** the schema, validation, pruning and bytes are unchanged

### Requirement: Reject a malformed history target before writing

`writeHistory` SHALL validate an existing target with the reader's full
document and run rules before writing. A target with a supported schema but a
malformed `runs` value or entry SHALL be rejected with the existing
`Cannot write history file <file>: ...` prefix, and the target SHALL remain
byte-identical. A missing target SHALL still be written. A valid target SHALL
still be appended to and SHALL keep its schema. No partial file SHALL remain
after a rejection.

#### Scenario: Runs is not an array

- **WHEN** a schema-1 target contains `"runs": "not-an-array"` and
  `writeHistory` is called with a valid run
- **THEN** the call rejects with `Cannot write history file <file>: ...`
- **AND** the target bytes and modification time are unchanged
- **AND** no temporary file remains

#### Scenario: One bad run entry

- **WHEN** a schema-2 target contains one valid run and one entry that fails
  the reader's run rules
- **THEN** the call rejects with the `Cannot write history file` prefix and a
  reason naming the entry
- **AND** the target bytes are unchanged
- **AND** no temporary file remains

#### Scenario: Valid target appends

- **WHEN** a valid schema-1 target holds existing runs and a new run is written
  through the read-then-append path
- **THEN** the write succeeds
- **AND** the file keeps schema 1
- **AND** the existing runs and the new run are present

#### Scenario: Missing target writes

- **WHEN** the target does not exist
- **THEN** the write succeeds with schema 1 and the supplied runs
- **AND** no validation error is raised for the absent file

#### Scenario: Rejected target stays byte-identical

- **WHEN** a malformed supported-schema target is rejected
- **THEN** its bytes, size and modification time are unchanged
- **AND** the file bytes equal the pre-call bytes

### Requirement: Keep CI identity text bounded

GitHub annotation titles and Markdown headings and code spans SHALL cap the
original feature name, scenario name, URI and `--title` heading at 200 Unicode
code points and SHALL append the existing `[truncated]` marker when the text is
cut. The cap SHALL apply before escaping or code-span wrapping and SHALL NOT
split a surrogate pair. Counts, the full report, the failure-message limits,
the 50/20 list limits and the Azure annotation limits SHALL stay unchanged.

#### Scenario: GitHub title

- **WHEN** a failed scenario has a feature and name longer than 200 code points
- **THEN** the GitHub error title is built from at most 200 code points of the
  identity followed by `[truncated]`
- **AND** the annotation stays one escaped workflow command
- **AND** the exact failure count is unchanged

#### Scenario: Markdown heading, name and URI

- **WHEN** a failed scenario has a feature, name and URI longer than 200 code
  points and `--title` is also longer than 200 code points
- **THEN** the Markdown heading and each identity code span are built from at
  most 200 original code points followed by `[truncated]`
- **AND** the counts and the failure message limits are unchanged

#### Scenario: Exactly 200 code points

- **WHEN** a feature name, scenario name, URI or title has exactly 200 Unicode
  code points
- **THEN** the CI output contains the complete text
- **AND** no `[truncated]` marker is added

#### Scenario: 201 code points

- **WHEN** an identity has 201 Unicode code points
- **THEN** the CI output contains the first 200 code points followed by
  `[truncated]`

#### Scenario: Surrogate pair at the boundary

- **WHEN** the 200th code point is a surrogate pair
- **THEN** the pair is kept whole
- **AND** no lone surrogate appears in the output

### Requirement: Name the requested output on a write failure

A failed `--out` write SHALL report
`Cannot write report to <target> (<code>)`. A failed `--ci-out` write SHALL
report `Cannot write CI output to <target> (<code>)`. The target SHALL be
one-lined, and the Node error code SHALL be included when present. No `.tmp`
name and no UUID SHALL appear. The exit code SHALL stay 1, and no partial file
SHALL remain.

#### Scenario: Directory target

- **WHEN** `--out` names an existing directory
- **THEN** the CLI exits 1 and reports `Cannot write report to <target>` with
  the error code
- **AND** the message contains no `.tmp` name and no UUID
- **AND** no partial report remains

#### Scenario: Permission failure

- **WHEN** `--ci-out` cannot be written because the target is not writable
- **THEN** the CLI exits 1 and reports `Cannot write CI output to <target>` with
  the error code
- **AND** the already written report stays
- **AND** no partial CI file remains

#### Scenario: No temporary path

- **WHEN** a report or CI write fails
- **THEN** the error names the requested target
- **AND** it neither names the atomic temporary file nor contains a UUID

#### Scenario: Exit code and partial output

- **WHEN** a report or CI write fails
- **THEN** the process exits 1
- **AND** no partial file is left at the requested target
- **AND** a failed report write writes no later output

### Requirement: Accept ISO 8601-shaped history timestamps

The history reader SHALL accept a timestamp with a zone (`Z` or `±HH:MM`),
optional seconds and optional fractional seconds, and a finite `Date.parse`.
It SHALL keep the original string. It SHALL reject a zone-less or free-text
value with the existing malformed-entry error. The CLI's newly recorded
`recordedAt` SHALL keep the existing `YYYY-MM-DDTHH:mm:ss.sssZ` form. A read
SHALL NOT rewrite the file.

#### Scenario: Writer form is accepted

- **WHEN** a sidecar contains `2026-11-19T08:00:00.000Z`
- **THEN** the reader accepts the run
- **AND** the stored string is unchanged

#### Scenario: Z without milliseconds

- **WHEN** a sidecar contains `2026-11-19T08:00:00Z`
- **THEN** the reader accepts the run
- **AND** the stored string keeps its original form

#### Scenario: Positive offset

- **WHEN** a sidecar contains `2026-11-19T08:00:00+02:00`
- **THEN** the reader accepts the run
- **AND** `recordedAt` keeps the offset rather than being converted to `Z`

#### Scenario: Negative offset and optional seconds

- **WHEN** a sidecar contains `2026-11-19T08:00-05:30` or a fraction such as
  `2026-11-19T08:00:00.123456789Z`
- **THEN** the reader accepts the run into the same validation path

#### Scenario: Zone-less value is rejected

- **WHEN** a sidecar contains `2026-11-19T08:00:00`
- **THEN** the CLI exits 1 with the existing malformed-entry error naming the
  file
- **AND** the file is not rewritten

#### Scenario: Free text is rejected

- **WHEN** a sidecar contains `yesterday` or another non-ISO value
- **THEN** the reader rejects it with the existing malformed-entry error
- **AND** the file is not rewritten

#### Scenario: Read is byte-identical

- **WHEN** a valid sidecar with any accepted ISO form is read
- **THEN** its bytes and modification time are unchanged

### Requirement: Report capabilities as JSON

The CLI SHALL accept `--capabilities` without an input and print one schema-1
JSON document to stdout, exiting 0. `--capabilities` SHALL reject positional
inputs and every other option with exit 2 before any write; `--help` and
`--version` keep precedence.

#### Scenario: Capabilities alone

- **WHEN** `tolkira --capabilities` runs
- **THEN** stdout is one JSON document and the exit code is 0
- **AND** it carries `schemaVersion`, `name`, `version`, `node`, `inputs`,
  `outputs`, `summarySchemaVersion`, `locales`, `limits`, `defaults` and
  `exitCodes`

#### Scenario: Combined with anything else

- **WHEN** `--capabilities` is combined with an input, `--out`, `--json` or
  another option
- **THEN** the CLI exits 2, prints the usage text and writes no output

### Requirement: Source every capability value once

Every capability value SHALL come from its single source: the constant that
enforces a limit, the package metadata for the version and Node range, proven
equal by a test, or the type union that defines the CI kinds. Overridable
option defaults SHALL be grouped and named as defaults, not as limits. The exit
codes SHALL match the documented behaviour, proven by runs that produce each
code.

#### Scenario: Values match the installed runtime

- **WHEN** the document reports the version, summary schema, locales, limits,
  defaults and exit codes
- **THEN** each equals the value the runtime enforces
- **AND** a success run, a usage error and an input error return the documented
  codes
- **AND** two runs produce identical bytes

### Requirement: Keep capabilities stable and bounded

The document SHALL be deterministic, free of timestamps, local paths and
environment values, and under 4,096 bytes.

#### Scenario: Bounded and deterministic

- **WHEN** `--capabilities` runs twice
- **THEN** both runs print identical bytes under 4,096 bytes
- **AND** neither carries a timestamp, a local path or an environment value

### Requirement: Write a run manifest

The CLI SHALL accept `--manifest <file>` and write a deterministic schema-1 JSON document with status, counts, attachments, skipped-attachment count, files written before it, and first 10 failed rows (each `uri` using the shared canonical display URI); under `--details` rows add optional `line`/`column`, under `--fail-on` add `gate`, under `--index` artifacts include `index`. No timestamp/input path/duplicates; atomic `0600`; write failure exits 1 with no partial file.

#### Scenario: Summary-only run

- **WHEN** `--json --manifest run.json` is used without a report file
- **THEN** the manifest has an empty `artifacts` array
- **AND** it still carries the status, counts and first failures
- **AND** the default manifest has no `gate` key and no failure `line`/`column`

#### Scenario: Failure list

- **WHEN** 12 rows failed
- **THEN** `failures` has 10 rows in summary order
- **AND** each row `uri` is the shared canonical display URI (no user name,
  idempotent) and `counts.scenarios.failed` is 12
- **AND** an outline row carries its `example` coordinate

#### Scenario: Detail failure locations

- **WHEN** `--manifest --details` is used with 12 failed rows
- **THEN** `failures` has 10 rows in summary order
- **AND** rows with source locations carry optional positive `line`/`column`
- **AND** detail environment metadata de-homes or omits path-like values and
  leaks no user name
- **AND** `counts.scenarios.failed` is 12

#### Scenario: Gate fields

- **WHEN** `--manifest run.json --fail-on failed` is used on a failed run
- **THEN** manifest keys keep order with `gate` after `warnings` and before
  `artifacts`
- **AND** `gate` is `{ "failOn": ["failed"], "triggered": true }`
- **AND** `gate.failOn` uses canonical status order

#### Scenario: Hook-only failure

- **WHEN** a failed run hook leaves `status: failed` without a failed scenario
- **THEN** `failures` is an empty array
- **AND** the status and counts stay authoritative

#### Scenario: Manifest index artifact

- **WHEN** a failed run hook leaves `status: failed` and `--index` is also used
- **THEN** `failures` is an empty array and status/counts remain authoritative
- **AND** `artifacts` includes `{ "kind": "index", "path": "..." }` before the
  manifest is complete

#### Scenario: Collision and empty path

- **WHEN** `--manifest` names an input, the logo, another output, a path inside
  an input directory, or an empty path
- **THEN** the CLI exits 2 and nothing is written

#### Scenario: Write failure

- **WHEN** the manifest cannot be written after the report
- **THEN** the CLI exits 1 and names the manifest path
- **AND** the report stays and no partial manifest remains
- **AND** all later stdout, including `--json`/`--ci`, are skipped

#### Scenario: Machine stdout stays identical

- **WHEN** `--json` or `--ci` owns stdout and `--manifest` is also used
- **THEN** the machine bytes are unchanged

### Requirement: Order and path the manifest artifacts

Only `report`, `pdf`, `email`, `history`, `ci-markdown` and `index` files SHALL
appear in the manifest, in write order. Each `path` SHALL be relative to the
manifest file; an absolute artifact path SHALL be recorded as given only when no
relative path exists. A relative artifact path that cannot be expressed relative
to the manifest SHALL be a usage error before any write. The manifest file itself
SHALL be omitted. `--manifest` alone SHALL satisfy the at-least-one-output
requirement.

#### Scenario: Artifact list

- **WHEN** `--out`, `--pdf`, `--email`, `--history`, `--ci markdown
  --ci-out`, `--index` and `--manifest` are used together
- **THEN** the manifest lists report, PDF, email, history, `ci-markdown` and
  `index` once each, in that order
- **AND** its status, counts and attachments equal the summary values
- **AND** its paths are relative to the manifest file

#### Scenario: No index flag

- **WHEN** `--manifest` is used without `--index`
- **THEN** the artifact set and bytes are unchanged from 0.8.0

### Requirement: Exclude explicit output paths from the directory scan

The CLI SHALL exclude a previous output at the current run's explicit `--out`
or `--ci-out` path from the input list. An explicitly named input SHALL never
be excluded. Matching SHALL compare the path the operating system resolves for
the write, including a `..` that follows a symlink or junction, not only the
lexical spelling. Relative, absolute, duplicate `.`/`..`, case variants on a
case-insensitive host and symlinked spellings SHALL match.

#### Scenario: Previous report beside real inputs

- **WHEN** the first run writes an HTML report to `results/report.ndjson` inside
  the scanned `results` directory
- **THEN** the next run with the same arguments exits 0
- **AND** the report is generated from the real inputs only
- **AND** the report and JSON summary bytes equal the first run's

#### Scenario: Previous CI Markdown beside real inputs

- **WHEN** the first run writes Markdown to `results/summary.jsonl` with
  `--ci markdown --ci-out`
- **THEN** the next run with the same arguments exits 0
- **AND** the CI file is not parsed as an input
- **AND** the CI bytes equal the first run's

#### Scenario: Relative, absolute and duplicate spellings

- **WHEN** the previous output is spelled relatively, absolutely, with a
  duplicate `.` or `..` segment that resolves to the same file, with a case
  variant on a case-insensitive host, or through a symlinked or junctioned
  parent
- **THEN** every spelling of an `--out` or `--ci-out` path is excluded from the
  input list
- **AND** for a `..` that follows a symlink or junction, the exclusion uses the
  path the operating system resolves for the write
- **AND** the next run exits 0

#### Scenario: No new surface

- **WHEN** the change is complete
- **THEN** `--help` and `--capabilities` bytes are unchanged
- **AND** no new CLI option, default, environment variable, dependency or
  package export exists
- **AND** the default scan without explicit output paths is unchanged

#### Scenario: Defensive executor filter

- **WHEN** the plan also has `--pdf`, `--email`, `--history` or `--manifest`
- **THEN** the executor also filters those paths defensively
- **AND** only `<!doctype html>` or `## ` mark a previous output
- **AND** those four paths are rejected before the scan at ordinary spellings
  and at a spelling the operating system resolves into an input directory
- **AND** the executor filter remains defence in depth

### Requirement: Recognize a previous output at an output path

A file at an `--out` or `--ci-out` path inside a scanned directory SHALL be a
previous output only when it starts with `<!doctype html>` (report) or `## `
(CI Markdown). A file at that path that is a supported input (JSON, JSONL,
NDJSON or XML) SHALL still be rejected with the existing collision message and
exit 2 when the planner resolves the spelling to the output path, including a
spelling the operating system resolves through a `..` after a symlink or
junction.

#### Scenario: Real input at the output path

- **WHEN** `--out` or `--ci-out` names a file inside a scanned directory that is
  a supported input and the planner resolves the spelling to that file
- **THEN** the CLI exits 2 with the existing collision message
- **AND** the input file is not replaced

#### Scenario: Previous output prefix

- **WHEN** the file at the output path starts with `<!doctype html>` or `## `
- **THEN** the planner treats it as a previous output for an ordinary spelling
  and for a spelling the operating system resolves to that file
- **AND** the output file is replaced atomically

### Requirement: Keep a real input at an excluded path

The executor SHALL keep a real input at an executor-excluded path in the input
list and SHALL NOT silently drop it, so a planner miss or a post-check swap
cannot become a silent omission. The planner SHALL reject a real input at a
writable output path before execution with the existing collision message. The
POSIX alias/`..` overwrite is closed by the planner, not kept.

#### Scenario: Alias/`..` real input on POSIX

- **WHEN** the POSIX alias/`..` output spelling resolves to a real NDJSON input
- **THEN** the CLI exits 2 with the existing collision message before any write
- **AND** the input is not replaced

#### Scenario: Alias/`..` real input on Windows

- **WHEN** the same spelling runs on Windows
- **THEN** the output is the lexical parent path
- **AND** the real input is loaded and not replaced

#### Scenario: Defensive executor keep

- **WHEN** the executor's exclusion set matches a scanned file that is a real
  input, after a planner miss or a post-check swap
- **THEN** the file is kept in the input list and loaded
- **AND** it is not silently dropped

### Requirement: Resolve an output path the way the OS writes it

The CLI SHALL compare every writable output path (`--out`, `--pdf`, `--email`,
`--history`, `--ci-out`, `--manifest`) with the inputs and the other outputs by
the path the operating system resolves for the write, including a `..` after a
symlink or junction. An output that resolves to an input SHALL exit 2 with the
existing collision message and SHALL NOT replace it. For `--out` and `--ci-out`,
a previous output recognised by the prefix rule SHALL proceed.

#### Scenario: POSIX alias/`..` over a scanned input

- **WHEN** the scanned `real/` directory holds a real NDJSON input at
  `real/report.ndjson`, `alias` links to `real/sub`, and the run uses
  `--out alias/../report.ndjson`
- **THEN** the CLI exits 2 with `--out must not overwrite an input file`
- **AND** the input file is byte-identical afterwards
- **AND** no report is written at the lexical or the resolved target

#### Scenario: POSIX alias/`..` over an explicit input

- **WHEN** `real/report.ndjson` is named explicitly and the run uses
  `--out alias/../report.ndjson`
- **THEN** the CLI exits 2 with the same message
- **AND** the input file is byte-identical afterwards

#### Scenario: POSIX alias/`..` for `--ci-out`

- **WHEN** `--out` names a file outside the scanned `real/`, `--ci markdown`
  and `--ci-out alias/../run.ndjson` name the real scanned input as the
  resolved target
- **THEN** the CLI exits 2 with
  `--ci-out must not overwrite an input file or the logo`
- **AND** the scanned input is not replaced
- **AND** a new or previous CI file inside the scanned directory is still an
  output, not an input (the exclusion rule above)

#### Scenario: POSIX alias/`..` for the containment flags

- **WHEN** `--pdf`, `--email`, `--history` or `--manifest` uses the alias/`..`
  spelling and the resolved target is inside a scanned input directory
- **THEN** the CLI exits 2 with the existing message for that flag
- **AND** the scanned input is not replaced

#### Scenario: Alias leaf resolves inside an input directory

- **WHEN** `alias` links to `real/sub`, the scanned `real/` holds a real input,
  and `--pdf alias/leaf.pdf` names a new leaf
- **THEN** the CLI exits 2 with
  `--pdf must not overwrite an input file or directory`
- **AND** the scanned input is not replaced

#### Scenario: Link out of the input directory

- **WHEN** `real/outlink` links to `<root>/outside`, the scanned `real/` holds a
  real input, and `--email real/outlink/mail.html` names a new target
- **THEN** the CLI exits 0 and writes the email under `<root>/outside/`
- **AND** the scanned input is not replaced

#### Scenario: POSIX alias/`..` peer outputs

- **WHEN** `--out` spells `real/report.html` and `--ci-out` spells
  `alias/../report.html` with the same resolved target
- **THEN** the CLI exits 2 with `--ci-out must not overwrite --out`
- **AND** neither file is written

#### Scenario: Windows junction counterpart

- **WHEN** `alias` is a junction to `real/sub` and the same
  `--out alias/../report.ndjson` spelling runs on Windows
- **THEN** the output is the lexical parent `<root>/report.ndjson`
- **AND** a real input at `real/report.ndjson` is loaded and not replaced
- **AND** two runs exit 0 with byte-identical report and JSON summary

#### Scenario: Ordinary spelling stays unchanged

- **WHEN** a real input sits at an ordinary output path, or a plain
  `nested/../report.ndjson` spelling is used twice without a link
- **THEN** the ordinary real input still exits 2 with the existing collision
  message
- **AND** the two plain `..` runs exit 0 with byte-identical report and JSON
  summary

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

Summary schema 2, manifest schema 1, history schema 1/2 and capabilities schema 1 SHALL remain the schema versions with or without attachment roots or 0.9 flags. Capabilities SHALL stay deterministic under 4,096 bytes, omit `--attachment-root`, equal bytes with/without roots, and additively include `ci-generic`, `index` and `exitCodes.gate: 3`. Without 0.9 flags summary/manifest keys stay 0.8.0-identical; no root path in any output.

#### Scenario: Summary and manifest schemas stay fixed

- **WHEN** a Playwright run with an out-of-root attachment uses
  `--attachment-root`, `--json` and `--manifest` without 0.9 opt-in flags
- **THEN** the summary has schema version 2 and its 0.8.0 keys only
- **AND** the manifest has schema version 1 and its 0.8.0 keys only
- **AND** `warnings.skippedAttachments` counts the out-of-root skip

#### Scenario: No root path is emitted

- **WHEN** configured roots cause an out-of-root skip
- **THEN** no configured root path introduced by the option appears in the HTML
  report, summary JSON, manifest, history sidecar, email, CI text or
  capabilities document
- **AND** no root path appears even with `--details`, `--index` or
  `--fail-on`

#### Scenario: Capabilities bytes stay unchanged

- **WHEN** `tolkira --capabilities` is run
- **THEN** stdout is one deterministic schema-1 document under 4,096 bytes with
  the 0.9 additive outputs/gate exit code and no `--attachment-root` key
- **AND** its bytes equal a run with no explicit roots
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

### Requirement: Add an opt-in extended summary model

The CLI SHALL accept `--details` to add optional fields to the schema-2 JSON summary; summary/generate APIs SHALL accept `details?: boolean` default false. `--details` SHALL require `--json`, `--ci`, `--manifest` or `--index` (else exit 2 before reads/writes). Without it, summary bytes, key order and schema 2 SHALL be unchanged; schema SHALL NOT bump to 3.

#### Scenario: Default summary unchanged

- **WHEN** `--json` runs without `--details` on any supported fixture
- **THEN** the summary has `schemaVersion: 2`
- **AND** it has no new keys or changed key order compared with 0.8.0
- **AND** the bytes are identical to the 0.8.0 default for the same input and
  options
- **AND** the API default (omitted or `details: false`) produces the same
  summary shape and bytes

#### Scenario: Detail summary shape

- **WHEN** `--json --details` runs
- **THEN** the summary is valid JSON with `schemaVersion: 2`
- **AND** it includes `warnings.skippedAttachments`, optional `environment`,
  optional `startedAt`/`finishedAt`, `flaky` and optional per-scenario
  `line`/`column`/`rule`/`backgrounds`/`retries`/`flaky`
- **AND** keys appear in the documented fixed order
- **AND** repeating the same run produces byte-identical JSON

#### Scenario: API parity

- **WHEN** `summarizeReport` or `generateReport` receives `details: true`
- **THEN** the returned summary equals the CLI `--details --json` summary for
  the same inputs and options
- **AND** neither `renderReport` nor `CucumberHtmlStream` accepts a `details`
  option; their HTML is unchanged
- **AND** the option type is exported from the package

#### Scenario: Invalid or absent detail surface

- **WHEN** `--details` is used with only `--out`, `--pdf`, `--email` or
  `--out --history`, or with no surface
- **THEN** the CLI exits 2 with a message naming the supported machine/CI
  surfaces
- **AND** nothing is read from input content and nothing is written

#### Scenario: Old readers and baselines accept the fields

- **WHEN** a detail summary is compared as a `--baseline` file or read by an
  existing schema-2 reader
- **THEN** the comparison and reader succeed
- **AND** they ignore the additive optional fields without changing identity or
  status classification

### Requirement: Expose source locations, rules and backgrounds under details

With `--details`, summary scenarios SHALL optionally include positive safe integer `line`, `column` only with line, non-empty `rule`, and real `backgrounds` labels in feature-then-rule order; missing/zero/fractional/non-numeric/unsafe locations and synthetic legacy backgrounds SHALL be omitted. `uri` SHALL stay the display URI; extraction SHALL follow the input-formats delta and JUnit SHALL NOT invent locations.

#### Scenario: Adapters with locations

- **WHEN** a Messages, Playwright or legacy input with a positive scenario line
  is summarized with `--details`
- **THEN** `line` is that positive integer
- **AND** `column` is present only when the producer supplied a positive column
  (Messages/Playwright)
- **AND** `uri` is the existing display URI with no local user name or drive
  prefix

#### Scenario: Missing locations

- **WHEN** a scenario has no line, line `0`, a fractional line or a JUnit input
- **THEN** no `line` or `column` key is added
- **AND** no `:1` or other placeholder is invented
- **AND** the scenario keeps its existing `uri`, name and status

#### Scenario: Rules and backgrounds

- **WHEN** a Messages scenario is nested under a Rule and real backgrounds
- **THEN** `rule` carries the sanitized non-empty rule name (omitted when empty
  after sanitization)
- **AND** `backgrounds` lists real feature-then-rule labels in order, using the
  background name or description when unnamed
- **AND** labels are single-line sanitized of ANSI/OSC/bidi/control characters
  and line breaks, capped at 200 code points without splitting surrogates,
  and empty labels are omitted
- **AND** legacy synthetic backgrounds and empty structures are omitted
- **AND** at most 20 background labels are emitted per scenario

#### Scenario: Untrusted source text

- **WHEN** a source URI or environment string contains absolute, prefixed,
  relative or encoded home paths, HTML, control characters or bidi marks
- **THEN** the source fields use the canonical display-URI rule (fixed-point
  percent decoding, terminal/control stripping and one de-homing pass) or the
  single-line rule for non-URI metadata, plus JSON escaping
- **AND** path-like metadata values are omitted
- **AND** no raw local absolute or home path, HTML document or live script is
  emitted
- **AND** legacy screenshots, attachments and embedding semantics are unchanged

#### Scenario: Canonical display URI on summary surfaces

- **WHEN** a scenario has an absolute/file/drive/UNC/authority URI with
  encoded, multi-layer or control-bearing content, or a relative URI (with or
  without harmless percent escapes, backslashes, controls or gaps)
- **THEN** the summary `uri`, manifest failure row `uri`, CI locations (GitHub
  `file=`, generic location prefix, Markdown URI; Azure stays location-less),
  report display URI, copied failure URI, step-definition `source` labels
  (report `definitionSource` and summary step `source`) and `--index` Markdown
  body all use the shared canonical display result: absolute forms emit
  canonical decoded visible text with no controls, lone surrogates or user name
  (empty instead of a raw fallback), including gap-transparent `%HH`
  (`%4\u00071` -> `A`, `%C3%\u0007A9` -> `é`) and ordinary path `@` preserved
  (`file:///home/alice/proj/login%40x.feature` -> `proj/login@x.feature`,
  `file:///home/alice/proj/@scope/pkg/login.feature` ->
  `@scope/pkg/login.feature`), split pre-`@` authority userinfo de-homed
  (`file://alice%2Fbob%40localhost/login.feature` -> `login.feature`,
  `file://alice%2Fbob%40localhost/home/alice/proj/login.feature` ->
  `proj/login.feature`, `file://alice%5Cbob%5C%40localhost` -> `""`, never
  `alice`/`bob`/`@localhost`), while relative paths are never
  home/drive/file/dot-redacted and emit canonical visible text (byte-identical
  only when canonical visible text equals the input, including scheme-like
  `http://host/path` which is not guard-stripped), with idempotence on every
  surface
- **AND** hidden authority home roots stay fail-closed: if the joined
  authority-region tokens (segments `0..k` ignoring separators, edge visible
  whitespace trimmed) or the host tokens of a gap-bearing authority region
  contain a home/homePrefix marker (`home`, `Users`,
  `Documents and Settings`, trailing visible dots/spaces ignored), with a
  visible `@` treated as a marker boundary (split the joined authority-region
  tokens and host tokens on every visible `@` and test each resulting part
  gap-tolerantly as a standalone candidate: edge visible whitespace trimmed,
  the part edge ends a marker allowing trailing visible dots/spaces and `GAP`
  tokens, empty parts ignored, `@` never matches marker text, so marker
  matching ignores surrounding userinfo), the
  authority is dropped without emitting its tokens and still counts as a home
  root: a synthetic home segment is prepended after the dropped authority,
  before the path tokens, so empty/GAP-only/whitespace/dot segment skipping,
  `..` resolution with home-root protection and drive/file + `mnt`+letter
  removal run first, and the home-pair rule then drops the synthetic home, any
  immediately following home/homePrefix segments and the next surviving path
  segment as the user (surviving = after segment skipping, dot/`..` resolution
  and removal passes) with `absolute: true` and parts
  `['proj','login.feature']` for `file://Use\u0007rs/alice/proj/login.feature`
  -> `proj/login.feature`,
  `file://h\u0007ome/alice/proj/login.feature` -> `proj/login.feature`,
  `//Use\u0007rs/alice/proj/login.feature` -> `proj/login.feature`, fold
  `file://Use/rs\u0007@localhost/alice/proj/login.feature` ->
  `proj/login.feature`, `file://alice@h\u0007ome/alice/proj/login.feature` ->
  `proj/login.feature`, `@`-boundary
  `file://Use\u0007rs@localhost/alice/proj/login.feature` ->
  `proj/login.feature`,
  `file://h\u0007ome@localhost/alice/proj/login.feature` ->
  `proj/login.feature`,
  `//Use\u0007rs@localhost/alice/proj/login.feature` ->
  `proj/login.feature`,
  `file://alice@h\u0007ome@localhost/alice/proj/login.feature` ->
  `proj/login.feature`, pipeline-order
  `file://Use\u0007rs/../alice/proj/login.feature` -> `proj/login.feature`,
  `file://Use\u0007rs/./alice/proj/login.feature` -> `proj/login.feature`,
  `file://Use\u0007rs/C:/alice/proj/login.feature` -> `proj/login.feature`,
  `file://Use\u0007rs/\u0007/alice/proj/login.feature` -> `proj/login.feature`,
  `file://Use\u0007rs@localhost/../alice/proj/login.feature` ->
  `proj/login.feature`,
  `file://h\u0007ome/proj/login.feature` -> `login.feature` (`absolute: true`,
  parts `['login.feature']`), `file://Use\u0007rs` -> `""`,
  `file://Use\u0007rs/alice` -> `""` and
  `file://Use\u0007rs@localhost/alice` -> `""` (`absolute: true`, parts `[]`),
  and over-drop `file://Use\u0007rs/share/proj/login.feature` ->
  `proj/login.feature`;
  existing hidden-authority
  `file://alice\u001b[0@localhost/home/<user>/proj/login.feature` and
  `file://<user>\u001b[0@localhost/home/<user>/proj/login.feature` stay
  `proj/login.feature` because the CSI consumes `@`, no visible `@` boundary
  applies, and their authority tokens/host do not match a home
  marker
- **AND** `analyzePath` returns `{ absolute: false, path, parts: [] }` for
  relative forms and `{ absolute: true, path, parts }` for absolute forms
  (path = canonical visible text after scheme removal/backslash normalization/
  trimming; parts = redacted segments)
- **AND** `--details` environment metadata (producer/runtime/os/cpu/protocol and
  CI name/url/revision/branch/tag) de-homes or omits path-like values through
  the same display rule with no user name, and an encoded compatibility-shim
  case keeps the sidecar raw URI unchanged while report/summary display is
  hardened
- **AND** raw model URIs, attachment/log bodies and the compatibility sidecar
  raw URI stay unchanged
- **AND** stored baseline URIs are re-normalised through `displayUri` when
  compared, so some old encoded URIs still match; mismatches arise only where
  the fallback feature changed or the old stored display text differs after
  re-normalisation, and old baseline fallbacks may still render stale user-name
  text until re-baselined with 0.9.0 (no automatic migration)

### Requirement: Expose retries, warnings and run metadata under details

With `--details`, the summary SHALL carry `warnings.skippedAttachments` (count only, 0 allowed), optional sanitized `environment` including safe CI subset (no remote/buildNumber), optional input-derived `startedAt`/`finishedAt`, run-level `flaky`, optional per-scenario `retries` and `flaky: true` (omitted when absent/false), with no earlier-attempt detail and no invented metadata. The first raw non-empty `meta.ci` block SHALL be frozen before filtering.

#### Scenario: Summary-only skipped warning

- **WHEN** a Playwright run skips a path attachment and uses `--json --details`
- **THEN** `warnings.skippedAttachments` is the full skipped count
- **AND** the count equals `GeneratedReport.skippedAttachments` and the manifest
  `warnings.skippedAttachments`
- **AND** no skip name, path or root appears in the summary
- **AND** no stderr warning is added by the summary-only path

#### Scenario: Retries and flaky

- **WHEN** a Playwright or Messages scenario has earlier executed starts and a
  passed final retry
- **THEN** `retries` is the earlier executed start count
- **AND** the run-level `flaky` count and `flaky: true` follow the documented
  proxy
- **AND** the summary scenario remains the final attempt and exposes no earlier
  message, status or attachment

#### Scenario: Legacy and JUnit do not invent metadata

- **WHEN** a legacy JSON, JUnit XML or the provided Playwright input has no CI
  block or timestamp
- **THEN** absent `environment.ci`, `startedAt` and `finishedAt` keys are
  omitted
- **AND** no 1970 timestamp, empty CI link or guessed revision is emitted

#### Scenario: Safe CI subset and timestamps

- **WHEN** `meta.ci` has a non-http(s) URL, a remote with credentials, a
  revision, branch and tag, and the run has valid non-zero timestamps
- **THEN** `environment.ci` has the name, revision, branch and tag
- **AND** it omits the unsafe URL, remote and build number
- **AND** `startedAt`/`finishedAt` are ISO strings derived only from input
  timestamps

#### Scenario: First raw non-empty CI block is frozen

- **WHEN** the first `meta.ci` block has only an omitted or sanitized-away raw
  field, such as `buildNumber` or a control-only name, and a later block is
  valid
- **THEN** the first block wins before filtering
- **AND** an empty safe subset emits no `ci` object
- **AND** the later block is ignored in the summary and report model

### Requirement: Add an opt-in CI failure gate

The CLI SHALL accept `--fail-on <statuses>`, a comma-separated lowercase subset of `failed`, `undefined`, `ambiguous`, `pending`, `skipped`, `unknown` (invalid: exit 2 before reads/writes). It SHALL trigger when any executed scenario or overall summary status is listed; unexecuted rows never match alone. Non-manifest outputs and stdout SHALL stay byte-identical; the manifest alone gains the optional `gate` block. Successful triggered runs exit 3, else 0, with precedence 2 > 1 > 3 > 0. CLI-only.

#### Scenario: Default exit 0 preserved

- **WHEN** the input has failed tests and `--fail-on` is absent
- **THEN** the CLI generates outputs and exits 0 exactly as in 0.8.0
- **AND** output bytes and stderr are unchanged

#### Scenario: Matching statuses

- **WHEN** scenarios have `[passed, skipped]` and `--fail-on skipped` is used
- **THEN** the gate triggers
- **WHEN** `--fail-on failed` is used with the same run
- **THEN** the gate does not trigger

#### Scenario: Hook-only, empty and unexecuted runs

- **WHEN** a run-level hook fails with no failed scenario and `--fail-on failed`
  is used
- **THEN** the gate triggers because overall status is `failed`
- **AND** `--fail-on unknown` alone does not trigger on that hook-only failed run
- **WHEN** a run has zero executed scenarios, no failed hook and `--fail-on
  unknown` is used
- **THEN** the gate triggers because overall status is `unknown`
- **WHEN** the same run uses `--fail-on failed`
- **THEN** the gate does not trigger
- **AND** unexecuted scenario rows never trigger a status match by themselves

#### Scenario: Multiple statuses and precedence

- **WHEN** executed scenarios have `failed` and `skipped` statuses and
  `--fail-on failed,skipped` is used
- **THEN** the gate triggers once and reports both matched statuses in
  canonical order (`failed, skipped`)
- **AND** if another requested output write fails, exit 1 overrides the gate's
  exit 3

#### Scenario: Exit 3 writes everything first

- **WHEN** a triggered `--fail-on` run writes HTML, JSON, CI, manifest or index
- **THEN** every requested non-manifest output is written and machine stdout is
  emitted byte-identically to the same run without `--fail-on`
- **AND** the CLI exits 3
- **AND** one stderr line reads
  `tolkira: fail-on gate triggered (<matched statuses in canonical order>)`
- **AND** the manifest, when requested, differs only by the optional
  `gate: { failOn, triggered: true }` in canonical status order
  (`failed, undefined, ambiguous, pending, skipped, unknown`)

#### Scenario: Precedence

- **WHEN** a triggered gate run has a malformed input or a failed write
- **THEN** the CLI exits 1, not 3
- **AND** the failed-write error and partial-output rules are unchanged
- **WHEN** `--fail-on` has an invalid value
- **THEN** the CLI exits 2 before any input read or write

#### Scenario: Documentation example

- **WHEN** the CI docs examples are inspected by tests
- **THEN** they show `--fail-on failed,undefined,ambiguous` with exit 3 and the
  default failing-tests-exit-0 contract remains documented

### Requirement: Emit source-aware GitHub annotations under details

With `--details`, `--ci github` SHALL add `file=<display uri>,line=<line>[,col=<column>],title=<title>` only when display URI and positive line exist; otherwise keep location-less bytes. In all modes annotation text SHALL strip ANSI/OSC/bidi and C0/C1 controls except CR/LF and line separators U+2028/U+2029/U+0085, escape properties/messages (CR `%0D`, LF/line separators `%0A`), truncate by code point, and prevent command injection.

#### Scenario: Source properties present

- **WHEN** a failed scenario has `uri = "features/checkout.feature"`, `line =
  6`, `column = 3` and `--details` is set
- **THEN** the GitHub error line begins with
  `::error file=features/checkout.feature,line=6,col=3,title=` and ends with
  the escaped message after the command separator
- **AND** a notice for a skipped scenario with the same source includes the
  same file/line/col properties before its status title

#### Scenario: Source properties absent

- **WHEN** `--details` is set but a scenario has no positive line or an empty
  display URI, or `--details` is omitted
- **THEN** the annotation has no `file=`, `line=` or `col=` property
- **AND** ordinary annotation bytes remain identical to 0.8.0

#### Scenario: File property caveat and control escaping

- **WHEN** a location's display URI is shortened/de-homed or contains commas,
  colons, `%`, spaces, Unicode, CR/LF, ANSI or bidi controls
- **THEN** the `file` property is the sanitized display URI, not an absolute or
  cwd path, and is escaped by the property rules
- **AND** CR/LF/U+2028/U+2029/U+0085 in message text become `%0D`/`%0A`
  escapes while other C0/C1 controls are stripped
- **AND** documentation states that decoded display URIs may contain spaces or
  Unicode and GitHub's workspace file mapping is best-effort for the display
  URI (`docs/CI.md` note)

#### Scenario: Escaping and injection

- **WHEN** a title, message or file property contains `%`, `:`, `,`, newlines,
  ANSI/OSC sequences, bidi marks or `::error title=x::`
- **THEN** property and message separators are escaped
- **AND** ANSI/OSC/bidi/other controls are removed before truncation/escaping,
  while CR/LF are escaped as `%0D`/`%0A` (and U+2028/U+2029/U+0085 as `%0A`)
- **AND** the output remains one command line per annotation and cannot create
  an extra annotation

#### Scenario: Truncation boundary

- **WHEN** a title or message is longer than its code-point limit and contains a
  surrogate pair at the boundary
- **THEN** the value is cut at the limit and `[truncated]` is appended outside
  the escaped data
- **AND** no lone surrogate is emitted

### Requirement: Add a generic CI annotation format

The CLI SHALL accept `--ci generic` as a deterministic stdout annotation format: `tolkira: error:` for failing statuses, `tolkira: warning:` for skipped/pending/unknown, optional `<uri>:<line>[:<column>]: ` prefix, run-level error, caps (50 errors/20 warnings) with omission line, and a final `tolkira: summary:` line. Text SHALL be sanitized, single-line, code-point capped; generic SHALL own stdout, reject `--ci-out` and `--json` on stdout, and make no network call.

#### Scenario: Generic lines with and without location

- **WHEN** `--ci generic --details` runs with a failed scenario at
  `features/checkout.feature:6:3` and a skipped scenario without a line
- **THEN** the error line starts with `tolkira: error:
  features/checkout.feature:6:3: `
- **AND** the warning line starts with `tolkira: warning: ` without a location
- **AND** the file ends with the summary line and complete counts

#### Scenario: Generic sanitisation and caps

- **WHEN** a message contains newlines, `::error`, ANSI/bidi controls or is
  longer than 4,000 code points, and more than 50 errors exist
- **THEN** each annotation is one inert `tolkira:` line with whitespace
  collapsed and controls removed
- **AND** at most 50 errors and 20 warnings are emitted with an omitted count
  line
- **AND** the summary line keeps the complete counts

#### Scenario: Stdout combinations

- **WHEN** `--ci generic` is combined with `--ci-out` or with `--json` without
  `--ci-out`
- **THEN** the CLI exits 2 with the same stdout-conflict behavior as GitHub and
  Azure
- **AND** nothing is written

#### Scenario: Determinism and offline

- **WHEN** the same inputs and options run twice with `--ci generic`
- **THEN** the output bytes are identical
- **AND** no network, provider API or source-file read occurs

### Requirement: Show warnings and retries in Markdown CI under details

With `--details` and `--ci markdown` (or `--index` body), the formatter SHALL add after counts/baseline lines: `Warnings: <n> skipped attachment(s)` when skippedAttachments > 0, and `Retries: <r> retried scenario(s) · <f> flagged flaky` when r or f > 0 (`scenario` singular at 1, `flagged flaky` invariant; middle dot separator). Both lines SHALL be absent without `--details`.

#### Scenario: Detail lines

- **WHEN** a run with one skipped attachment, one retried scenario and one
  flagged-flaky scenario is formatted with `--ci markdown --details`
- **THEN** the output contains `Warnings: 1 skipped attachment` and
  `Retries: 1 retried scenario · 1 flagged flaky` in that order before the
  failed list or empty-run return
- **WHEN** two scenarios were retried, it uses `2 retried scenarios`
- **AND** repeating the run gives identical bytes

#### Scenario: Zero values omitted

- **WHEN** `skippedAttachments` is 0 and both `r` and `f` are 0 under
  `--details`
- **THEN** neither warnings nor retries line is emitted
- **WHEN** `--details` is absent
- **THEN** neither line is emitted even if the run has skips or retries

### Requirement: List named baseline changes in summary and Markdown CI

With `--baseline`, the summary `baseline` block SHALL add `newFailures` and `fixed` arrays after `counts` and before `notInThisRun`, each capped at 50 current-row entries sorted by feature, name, numeric/missing example, then URI; counts stay complete. Markdown CI SHALL add inert `### New failures`/`### Fixed` sections capped at 20 entries with omitted-count note; schema stays 2 and no-baseline/GitHub/Azure bytes stay unchanged.

#### Scenario: Summary baseline arrays

- **WHEN** a run with a baseline has two new failures (including a new
  scenario), one fixed row and one absent row
- **THEN** `baseline.newFailures` has the two current rows in sorted order
- **AND** `baseline.fixed` has the fixed current row
- **AND** `baseline.counts` stays complete and unchanged in meaning
- **AND** `schemaVersion` remains 2 and no `id` or baseline path is present

#### Scenario: Caps and ordering

- **WHEN** 60 rows are new failures with examples `#1.2`, `#1.10` and rows
  without `example`
- **THEN** `baseline.newFailures` has 50 entries sorted by feature, name,
  numeric example (missing last), then URI
- **AND** `counts.newFailures` is 60
- **AND** Markdown lists at most 20 entries and states the omitted count

#### Scenario: Inert Markdown lists

- **WHEN** a baseline feature/name contains HTML, backticks, newlines or
  Markdown links
- **THEN** the Markdown list renders it as inert code spans with line breaks
  collapsed
- **AND** no raw HTML, active link or image is created
- **AND** the existing `Baseline:` line stays byte-identical

#### Scenario: No baseline and other CI formats

- **WHEN** `--ci markdown` runs without `--baseline`
- **THEN** no baseline arrays or sections exist
- **AND** Markdown bytes are unchanged from 0.8.0
- **WHEN** `--ci github` or `--ci azure` runs with a baseline and another
  comparison surface
- **THEN** annotation bytes do not gain baseline lists

### Requirement: Align CI labels and add an optional history revision

`--ci markdown` SHALL use `Test time`; GitHub, Azure and generic final lines SHALL use `scenarios with results`. History SHALL accept optional `revision` (schema 1/2 unchanged) derived by the shared entry builder for `buildHistoryRun`/`generateReport({details:true,history})`: trim/strip controls/bidi, omit if empty, cap 200 code points; readers reject non-string, empty `""` or over-cap values. `--details`+`--history` requires a machine/CI surface.

#### Scenario: CI label alignment

- **WHEN** `--ci markdown` formats any run
- **THEN** the counts table row is `Test time` and no `Duration` row is emitted
- **WHEN** `--ci github`, `--ci azure` or `--ci generic` formats an empty or normal run
- **THEN** its final count line uses `scenarios with results`
- **AND** counts, caps and truncation limits are unchanged

#### Scenario: History revision copied and sanitized only with details

- **WHEN** a detail-mode run with `environment.ci.revision` also writes history
  through the CLI, `buildHistoryRun` or `generateReport({ details: true,
  history })`
- **THEN** the new history entry carries sanitized `revision`
- **AND** reading it back preserves the value
- **WHEN** the revision is empty/whitespace-only or controls-only after trim/strip
- **THEN** the entry has no `revision` key
- **WHEN** no detail revision exists or history is written without details
- **THEN** the entry has no `revision` key and the file bytes/id equal 0.8.0

#### Scenario: History revision validation and history/details surface

- **WHEN** a history file contains a non-string, empty (`""`) or over-cap
  `revision`
- **THEN** the reader refuses it with the existing file/reason error path and
  does not rewrite it
- **WHEN** `--out report.html --history history.json --details` is run without
  a machine/CI surface
- **THEN** the CLI exits 2 and writes nothing
- **AND** help and AGENT-INTERFACE document the required machine surface

### Requirement: Add a Markdown artifact index output

The CLI SHALL accept `--index <file>` as a validated atomic `0600` sole or additional output, written after ci-out and before manifest, with confirmation only when stdout is free and `Cannot write index to <target>` on failure. It SHALL contain the Markdown CI body plus `## Artifacts` with relative RFC 3986 links (including a requested manifest); cross-volume links exit 2 before writes; `--index` is a baseline surface and collides with inputs/baseline/outputs; manifest lists `index`.

#### Scenario: Complete index

- **WHEN** `--out report.html --pdf run.pdf --email email.html --ci markdown
  --ci-out summary.md --manifest run.json --index index.md` runs successfully
- **THEN** the index starts with the exact Markdown CI body
- **AND** `## Artifacts` lists report, pdf, email, ci-markdown and manifest in
  that order with relative links that resolve to the written files
- **AND** the manifest artifacts list includes `index` after `ci-markdown` and
  before the manifest's own end
- **AND** the confirmation order includes `Index written to ...` before
  `Manifest written to ...`
- **AND** JSON/CI stdout bytes are unchanged when they own stdout

#### Scenario: Encoding and POSIX/Windows paths

- **WHEN** artifact names contain spaces, Unicode, `#`, `%`, parentheses or a
  sibling/parent directory component on Windows or POSIX
- **THEN** links use `/` separators, keep `.`/`..` path segments, and
  percent-encode other UTF-8 bytes per RFC 3986
- **AND** artifact labels are inert escaped basenames capped at 200 code points
- **AND** two repeated runs produce byte-identical index files

#### Scenario: Cross-volume and collisions

- **WHEN** any index-linked artifact cannot be expressed relative to the index
  (for example another Windows drive/UNC)
- **THEN** the CLI exits 2 naming `--index` before any write
- **WHEN** `--index` is empty or names an input, baseline, logo, other output
  or path inside an input directory
- **THEN** the CLI exits 2 and nothing is written

#### Scenario: Index write failure and partial state

- **WHEN** writing the index fails after earlier outputs
- **THEN** the CLI exits 1 with `Cannot write index to <target>` and optional
  error code, no temp/UUID name and no partial index
- **AND** earlier outputs stay and manifest/stdout are skipped

#### Scenario: Index body with baseline and details

- **WHEN** `--index` is combined with `--baseline` and/or `--details`
- **THEN** the embedded Markdown CI body matches the same run's `--ci markdown`
  output including baseline lists/details lines
- **AND** the embedded body uses the shared canonical display URI (edge user
  name absent, idempotent) and no-baseline/no-details behavior remains the
  standard CI body

#### Scenario: Index as sole output and baseline surface

- **WHEN** `--index index.md` is the only output, or
  `--baseline previous.json --index index.md` is used with a valid schema-2
  baseline
- **THEN** the CLI exits 0 and writes the index
- **AND** the index contains the Markdown CI body, including baseline sections
  when a baseline is supplied
- **AND** `--static --index` without `--out` or `--pdf` still exits 2

### Requirement: Extend capabilities for the new outputs and gate exit

`--capabilities` SHALL remain schema 1 and include additive entries for
`ci-generic` (`--ci generic`) and `index` (`--index`) in the outputs list and
`exitCodes.gate: 3`, while keeping existing keys, values, deterministic order,
under-4,096-byte bound and pinned documentation example. It SHALL continue to
source every value from the module/type that enforces it.

#### Scenario: Capabilities document

- **WHEN** `tolkira --capabilities` runs
- **THEN** the outputs include `ci-github`, `ci-azure`, `ci-generic`,
  `ci-markdown` (with `fileFlag: --ci-out`), `history`, `manifest` and `index`
- **AND** `exitCodes` contains `generated: 0`, `inputOrWriteFailure: 1`,
  `usage: 2`, `gate: 3`
- **AND** the document is under 4,096 bytes and identical across repeated runs
- **AND** the `AGENT-INTERFACE.md` example equals the live document by test

### Requirement: Keep default outputs and opt-in boundaries

Without new opt-in flags or `--baseline`, default report HTML, JSON summary, CI, email, PDF, history, manifest and stream HTML SHALL remain byte-identical to 0.8.0 except listed fixes/version surfaces. No new runtime/peer dependency, network, telemetry or attachment policy change is introduced. Without `--pdf-tagged`, default outputs, landed sibling behavior and capabilities stay equal to the measured baseline; the opt-in inventory stays additive.

#### Scenario: Default matrix

- **WHEN** representative fixtures run with `--out`, `--json`, `--ci github`, `--ci azure`, `--ci markdown`, `--email`, `--pdf`, `--manifest`, `--history` and report API calls without new flags/baseline
- **THEN** all characterisation/golden/hash tests for those surfaces pass unchanged except the documented CI/GitHub label/security pins
- **AND** default PDF print options/fake-engine bytes equal the measured pre-change baseline with landed sibling defaults preserved (A4/Letter/custom paper, header/page numbers, literal footer text/12 mm inset, unsandboxed default launch, CLI-only post-write PDF size warning) and `renderPdf` silent
- **AND** no new dependency appears in package metadata, no network call is made, and no `tagged` property, `pdf-tagged` capabilities entry, tagged structure marker or telemetry appears
- **AND** no existing main-spec opt-in boundary, landed sibling behavior or sibling status (B-022/B-028/B-029/B-030) is removed, weakened or reopened

#### Scenario: Opt-in flag inventory

- **WHEN** the new opt-in flags (`--pdf-tagged` and landed 0.11.0 sibling flags `--pdf-paper`, `--pdf-footer`, `--pdf-sandbox`; existing `--details`, `--fail-on`, `--index`, `--details`-gated locations, `--slowest`, `--email-limit`, `--email-errors`, `--pdf-format`, `--pdf-header`, `--pdf-page-numbers`, `--playwright-group-by`, `--redact-paths`) are absent; the landed additive sibling `email-default-wrap` adds no CLI flag or API option
- **THEN** no corresponding new field, line, file, panel, annotation property, redaction marker, `tagged` print option, tagged marker, launch option, warning or exit code appears in default outputs
- **AND** the inventory is additive and rebased on landed siblings, including `--pdf-tagged` alongside `--pdf-paper`, `--pdf-footer`, `--pdf-sandbox`; no landed sibling flag/option/status (B-022/B-028/B-029/B-030) is dropped and no closed option list is introduced; the landed `email-default-wrap` remains an additive sibling (no opt-in flag or API option); `--capabilities` stays schema-1 byte-identical with `reportWarnMb` shared-default prose and landed rejections

### Requirement: Read a logo through one bounded handle

Logo reading SHALL validate extension, open once, `fstat` as a regular file, read at most `MAX_LOGO_BYTES + 1` bytes, reject extra bytes and non-regular handles, validate magic with a linear/backtracking-free SVG prefix scanner, close in all paths, and preserve valid data URIs/errors. Non-regular/oversized/invalid logos exit 2 before input reads and leave no output.

#### Scenario: Size and growth boundaries

- **WHEN** a logo is exactly 2 MB and valid
- **THEN** it is accepted and produces the same data URI as before
- **WHEN** a logo is one byte over 2 MB or grows after the handle is opened
- **THEN** reading stops at `MAX_LOGO_BYTES + 1`, the logo is rejected with the
  size error and the CLI exits 2 with no output/report written

#### Scenario: SVG prefix check is linear and matches valid prefixes

- **WHEN** an SVG logo starts with an XML declaration, optional DOCTYPE and
  repeated comments before `<svg>` within the 1,024-byte prefix
- **THEN** it is accepted with the same data URI
- **WHEN** a hostile SVG prefix repeats `<!--`/`-->`/`<?xml` or unterminated
  comment/doctype text near the first 1,024 bytes
- **THEN** the check completes in linear time without backtracking (bounded
  regression time/iteration assertion) and rejects or accepts deterministically
  and safely
- **AND** MAX_LOGO_BYTES + 1 read bound still applies to all logo sizes

#### Scenario: Non-regular and race fixtures

- **WHEN** the logo path is a directory, FIFO, device node, or is swapped
  before open to a non-regular target or after open to different contents
- **THEN** a non-regular opened handle is rejected without blocking or
  unbounded memory use and a post-open swap/growth cannot bypass the read cap
- **AND** the existing valid extension/magic checks still reject mismatches
- **AND** no partial output or temp file remains

#### Scenario: Platform coverage

- **WHEN** tests run on POSIX
- **THEN** FIFO/device/symlink-swap cases run; on Windows those fixtures skip
  cleanly with the file-based cases still run
- **AND** valid PNG/JPEG/GIF/WebP/SVG logo bytes and existing CLI logo tests
  stay green

### Requirement: Accept the slowest-scenarios option

The CLI SHALL accept `--slowest <n>`, strict positive decimal 1-50, requiring `--out` or `--pdf`; invalid values or missing report surface exit 2 before reads/writes. `renderReport` and `generateReport` file options SHALL accept `slowest?: number` (not stream or summarize APIs); invalid API values reject before rendering. `--slowest` only adds the report panel.

#### Scenario: Valid and invalid values

- **WHEN** `--slowest 10 --out report.html` is used
- **THEN** the command is accepted and the report contains the slowest panel
- **WHEN** `--slowest 0`, `--slowest 51`, `--slowest 01`, `--slowest 1.5` or
  `--slowest 10 --json` is used
- **THEN** the CLI exits 2, names the option and writes nothing
- **WHEN** the API receives an invalid `slowest`
- **THEN** it rejects with a clear error before rendering

### Requirement: Flatten history I/O error detail

`readHistory`'s `Cannot read history file <file>: <detail>` error and
`writeHistory`'s stored-schema peek I/O error (`Cannot write history file
<file>: <detail>`) SHALL each apply `oneLine` to both the file name and the
underlying I/O detail, so attacker-chosen path controls cannot echo. The
flattened messages are accepted; other history messages stay unchanged.

#### Scenario: History I/O errors have no raw control characters

- **WHEN** a history read or stored-schema write-peek fails with an I/O error
  whose path contains control characters or line breaks
- **THEN** the thrown message contains no raw control characters
  (`oneLine(detail)`), names the file, and no file is rewritten
- **AND** the read error keeps its `Cannot read history file` prefix and the
  write-peek error keeps its `Cannot write history file` prefix
- **AND** existing message tests except these explicit flattenings stay
  unchanged

### Requirement: Align summary CI URL and definition source with HTML

With `--details`, `environment.ci.url` SHALL use the same shared `safeCiUrl` result that HTML CI links use, while summary key order and schema 2 stay unchanged and default (no-`--details`) summary bytes stay identical. Summary `steps[].definitions[].source` SHALL use the same shared definition-source formatter as model and HTML.

#### Scenario: Credentialed or non-http CI URL omitted identically

- **WHEN** the first raw non-empty `meta.ci` block has a URL with credentials or a non-`http(s)` scheme plus a safe `name`, `revision`, `branch` and `tag`
- **THEN** `--details` summary `environment.ci` omits `url` and keeps only safe fields in existing key order (`name`, `revision`, `branch`, `tag`)
- **AND** HTML also omits the URL link without exposing credentials or URL text, and default summary JSON bytes are unchanged

#### Scenario: Safe CI URL is the normalized href on both surfaces

- **WHEN** `meta.ci.url` is `HTTP://CI.example.com/run 1` (an acceptable http(s) URL without credentials or controls)
- **THEN** both `--details` summary `environment.ci.url` and HTML CI `href` use the exact same normalized `url.href` (`http://ci.example.com/run%201`)

#### Scenario: Summary definition source uses the shared formatter

- **WHEN** an ambiguous step has a `stepDefinition` with a non-relative raw URI and line `9`
- **THEN** summary `steps[].definitions[].source` equals `${displayUri(uri)}:9`, matching the HTML definition source label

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

### Requirement: Add the opt-in path-redaction option

The CLI SHALL accept boolean `--redact-paths` (off by default). The file APIs
and `CucumberHtmlStream` SHALL accept `redactPaths?: boolean` on
`RenderReportOptions` (inherited by `BaselineRenderOptions`, `SummaryOptions`,
`ReportFileOptions` and `GenerateReportOptions`); `EmailOptions` SHALL accept
`redactPaths?: boolean`. The compat shim SHALL warn and ignore the unknown
option, `--capabilities` SHALL stay schema 1 and reject the flag, and default
outputs SHALL stay byte-identical.

#### Scenario: CLI flag parsing and validation

- **WHEN** `--redact-paths` is passed with any valid output surface (`--out`,
  `--pdf`, `--json`, `--ci`, `--email`, `--manifest` or `--index`)
- **THEN** the run is accepted and the plan carries `redactPaths: true` only
  when the flag is present
- **AND** a run without the flag has no plan `redactPaths` field and
  byte-identical outputs
- **WHEN** `--redact-paths=false`, `--redact-paths=true`,
  `--redact-paths=1` or `--redact-paths=` is passed
- **THEN** the CLI exits 2 before reads or writes, names `--redact-paths` and
  rejects the value form
- **AND** `--help` lists `--redact-paths` as off by default; `--help` and
  `--version` keep precedence
- **AND** `--capabilities --redact-paths` exits 2 with the existing
  capabilities-alone message, while `--capabilities` output stays schema-1
  byte-identical because this is a modifier, not an enumerated output or default
  (`--email-meta` and `--redact-paths` are not enumerated in capabilities)

#### Scenario: API option plumbing and validation

- **WHEN** `generateReport`, `renderReport`, `summarizeReport` or
  `CucumberHtmlStream` receives `redactPaths: true`
- **THEN** the HTML and/or summary match the CLI result for the same input and
  options
- **AND** `renderEmail` with `includeErrors: true, redactPaths: true` redacts
  raw-summary snippets and stays idempotent on an already redacted summary
- **AND** a defined non-boolean `redactPaths` is rejected or throws an error
  naming `redactPaths` before input content is read or email is rendered, and
  the stream constructor rejects it
- **AND** no new runtime export is added
- **AND** the compat shim with `redactPaths: true` generates its default report
  and warns that the unknown option is ignored

#### Scenario: Default bytes stay unchanged

- **WHEN** any representative fixture runs with the flag absent, `undefined` or
  `false`
- **THEN** default report HTML, JSON summary, CI (all modes), email, PDF,
  history, manifest, index and stream HTML bytes equal the measured pre-change
  baseline at implementation time (after `email-metadata`)
- **AND** raw producer text remains available as evidence in every default
  surface
- **AND** `report.sha256`, `CLIENT_SCRIPT` and `REPORT_CSS` pins equal the
  measured pre-change baseline

### Requirement: Redact paths in summary, CI and index outputs

With `redactPaths: true` / `--redact-paths`, `--json`/`summarizeReport` SHALL
redact home and absolute path tokens in `steps[].message` (including hook
pseudo-steps), and all CI modes plus `--index` SHALL render those redacted
failure messages. Schema 2, key order, counts, names, tags, display URIs,
truncation, escaping, manifest and history SHALL stay unchanged.

#### Scenario: JSON summary step messages

- **WHEN** `--json --redact-paths` or
  `summarizeReport(inputs, { redactPaths: true })` runs on synthetic input with
  a Cucumber failure stack and a hook message containing synthetic
  home/absolute paths
- **THEN** each `steps[].message` carries the shared redacted text
  (`proj/...` or `[redacted-path]`) with no synthetic user name, home root or
  drive prefix
- **AND** summary schema stays 2, key order and non-message fields stay
  unchanged, and non-path messages are byte-identical to the default summary
- **AND** applying redaction to the message again produces the same text and
  deterministic output

#### Scenario: CI formats and index

- **WHEN** `--ci github`, `--ci azure`, `--ci generic`, `--ci markdown`,
  `--ci-out` or `--index` runs with `--redact-paths`
- **THEN** every failure message in the annotation, Markdown or index output
  uses the redacted summary message
- **AND** the index body equals the corresponding Markdown CI body; counts,
  labels, caps, escaping, locations, baseline lists, detail lines and artifact
  links stay unchanged
- **AND** without the flag all CI and index bytes equal the measured pre-change
  baseline at implementation time (messages stay raw and unredacted)

#### Scenario: Manifest, history and other machine fields stay unchanged

- **WHEN** `--manifest` or `--history` runs with `--redact-paths`
- **THEN** manifest and history bytes are unchanged because they carry no
  producer failure or log text
- **AND** manifest failure identities use display URIs, summary schema stays 2,
  and no redaction marker or path is added to structured fields

### Requirement: Add the PDF paper size option

The CLI SHALL accept `--pdf-paper <width>x<height>` in millimetres only with `--pdf`, mutually exclusive with `--pdf-format`. Malformed, zero, negative, non-finite, over-precision or out-of-range values (outside 30–5000 mm), a missing `--pdf`, or both options together SHALL exit 2 before reads/writes and write nothing. `--help` SHALL list the flag; `--capabilities` SHALL stay schema-1 byte-identical and not enumerate it.

#### Scenario: Flag validation and boundaries

- **WHEN** `--pdf-paper` is `100x150`, `30x30`, `5000x5000`, `100.5x150.25`,
  `215.9x279.4`, `100.00x150.0` or the equals form `--pdf-paper=100x150` with
  `--pdf`
- **THEN** the CLI exits 0 and passes the parsed `{ widthMm, heightMm }` paper
  dimensions to `renderPdf`
- **WHEN** a value reaches `parsePdfPaper` and is malformed (`100`, `100x`,
  `x150`, `100x150x200`, `100X150`, `100 x 150`, `100,5x150`, `.5x150`,
  `100.123x150`, `+100x150`, `1e2x150`, empty or an invalid equals form), zero
  or negative (`0x150`, `100x0`, `--pdf-paper=-100x150`,
  `--pdf-paper=-1x150`), non-finite (`NaNx150`, `Infinityx150`), out of range
  (`29.99x150`, `100x5000.01`, `5001x100`) or hostile control/newline text
- **THEN** the CLI exits 2 naming `--pdf-paper` with its syntax and 30–5000 /
  two-decimal bounds, rendering the value one-lined with no raw control or
  newline, before reading input or writing files
- **WHEN** `parseArgs` fails before value parsing: a missing value (`--pdf-paper`
  at the end), an option-followed value (`--pdf-paper --pdf ...`, ambiguous),
  a space-form leading-dash value (`--pdf-paper -100x150`, ambiguous), or bare
  `--help --pdf-paper`
- **THEN** the CLI exits 2 before reads/writes; the `parseArgs` error message
  (`planCli` failure message / first `tolkira: ...` stderr line) names
  `--pdf-paper` without the syntax/bounds wording, while full `runCli` stderr
  appends `USAGE` containing the `--pdf-paper` help line with
  millimetres/bounds; `--pdf-paper -100x150` is parse-time, while
  `--pdf-paper=-100x150` reaches `parsePdfPaper` and carries the syntax/bounds
  message
- **AND** tests assert the `planCli` message / first error line, not
  whole-stderr absence of syntax/bounds wording
- **WHEN** a broken input and an existing output file are combined with an
  invalid `--pdf-paper` value
- **THEN** the CLI exits 2 before parsing the input or replacing the existing
  file, naming `--pdf-paper`, not an input parse error
- **AND** no PDF or other output is created and `renderPdf` is not called

#### Scenario: Requires PDF and conflicts with --pdf-format

- **WHEN** `--pdf-paper 100x150` is used without `--pdf` (with no other output,
  `--out`, `--json`, `--email`, `--ci github`, `--ci markdown --ci-out`,
  `--manifest` or `--index`)
- **THEN** the CLI exits 2 naming `--pdf-paper` and the missing `--pdf`, writes
  nothing and does not satisfy the at-least-one-output rule
- **WHEN** both raw option values `--pdf-paper 100x150` and `--pdf-format a4`
  (or `letter` or any other value) are present with `--pdf`
- **THEN** the CLI exits 2 naming both options and that they cannot be
  combined, before value parsing or reads/writes, with no silent precedence for
  either value
- **AND** `--pdf-format a4` or `--pdf-format letter` without `--pdf-paper`
  keeps its existing plan, options and output
- **AND** value-bearing `--help --pdf-paper nonsense` and
  `--version --pdf-paper nonsense` keep precedence and exit 0, while bare
  `--help --pdf-paper` (missing value) exits 2 from `parseArgs`

#### Scenario: Plan and output composition

- **WHEN** `--pdf-paper 100x150` is used with `--pdf` and any of `--out`,
  `--email`, `--json`, `--ci`/`--ci-out`, `--manifest`, `--index`, `--locale`,
  `--static`, `--title`, `--pdf-header`, `--pdf-page-numbers` or
  `--pdf-timeout`
- **THEN** `planCli` carries `pdfPaper: { widthMm: 100, heightMm: 150 }` and no
  `pdfFormat`, and `renderPdf` receives `{ paper: { widthMm: 100, heightMm: 150 } }`
  composed with the other requested PDF options, including when `--pdf-paper`
  is the only PDF option (the `writePdf` undefined-options guard includes
  `paper !== undefined`)
- **AND** the report, JSON summary, CI, email, history, manifest, index and
  stdout confirmation bytes equal the same run without `--pdf-paper`
- **AND** no paper field appears in the manifest or summary and the write order
  stays report → PDF → email → history → `--ci-out` → index → manifest → stdout
- **WHEN** `--pdf-paper` is absent
- **THEN** `planCli`/`CliPlan` has no `pdfPaper` property and the default
  `renderPdf` call options and PDF bytes equal the measured pre-change baseline

#### Scenario: Help lists the option and capabilities stays byte-identical

- **WHEN** `--help` is requested
- **THEN** the usage text lists `--pdf-paper <width>x<height>` immediately after
  the `--pdf-format` line, with millimetres, the 30–5000 bounds and two-decimal
  limit, the `--pdf` requirement and that it cannot be combined with
  `--pdf-format`
- **WHEN** `tolkira --capabilities` runs
- **THEN** the schema-1 document has the same bytes, SHA-256, outputs, keys and
  values as the measured pre-change baseline, under 4,096 bytes and
  deterministic
- **AND** no `--pdf-paper`/`pdfPaper` string or modifier field appears
- **WHEN** `--capabilities --pdf-paper 100x150` is used
- **THEN** the CLI exits 2 with the
  `--capabilities takes no input and no other option` message

#### Scenario: Default outputs stay unchanged

- **WHEN** representative fixtures run with `--pdf`, `--pdf-format a4|letter`,
  `--out`, `--json`, `--ci`, `--email`, `--manifest`, `--history`,
  `--index` and PDF API calls without `--pdf-paper`/`paper`
- **THEN** default A4/Letter PDF print options and bytes, report HTML, JSON
  summary, CI, email, history, manifest and index bytes equal the measured
  pre-change baseline at implementation start
- **AND** `--pdf-paper` is never added to `capabilities`, default options,
  report HTML, summaries, manifests, CI, email or history
- **AND** existing S17/S18 PDF format, header, timeout, path and offline
  behavior stays unchanged

### Requirement: Add the PDF footer text option

The CLI SHALL accept `--pdf-footer <text>` as an opt-in string option requiring `--pdf`; missing values or use without `--pdf` exit 2 before reads/writes. It SHALL be a default-off modifier listed in `--help` and not enumerated in `--capabilities` (schema-1 byte-identical). With `--pdf`, it forwards `footer` to `renderPdf` and composes with existing PDF/output options including landed `--pdf-paper`/`paper`; without it, no footer option is passed and defaults stay unchanged.

#### Scenario: Flag validation

- **WHEN** `--pdf-footer <text>` is used without `--pdf` (with no other output,
  `--out`, `--email`, `--json`, `--ci`, `--manifest`, `--index` or
  `--history` with `--out`)
- **THEN** the CLI exits 2, writes nothing, names `--pdf-footer` and `--pdf`,
  and does not read a broken input or replace an existing file
- **WHEN** `--pdf-footer` is used without a value at the end of the arguments
  or followed by another option such as `--out`
- **THEN** the CLI exits 2 naming `--pdf-footer`, not an unknown option, and
  writes nothing
- **WHEN** `--pdf-footer ''`, `--pdf-footer=` or `--pdf-footer` with only
  whitespace/control/bidi text is used
- **THEN** the CLI accepts the string value when `--pdf` is present and exits 0
  with the default PDF unchanged (footer off)
- **AND** without `--pdf` the same value still exits 2 with the
  `--pdf-footer requires --pdf` message
- **WHEN** `--pdf-footer=-Draft` equals-form text starting with a dash is used
  with `--pdf`
- **THEN** the value is accepted as literal text
- **WHEN** `--pdf-footer` composes with a broken input, existing output target
  or invalid other flag without `--pdf`
- **THEN** the CLI exits 2 before reading, writing or replacing anything

#### Scenario: Flag composes with outputs and plan

- **WHEN** `planCli` plans `--pdf run.pdf --pdf-footer "Nightly"`,
  `--pdf run.pdf --pdf-footer ""` and `--pdf run.pdf` without the flag
- **THEN** the plan has an own `pdfFooter` string property for the first two
  (including the empty string) and no `pdfFooter` property when absent
- **WHEN** the CLI executes `--pdf run.pdf --pdf-footer "Nightly"` or
  `--pdf-footer ""`
- **THEN** it forwards `{ footer: 'Nightly' }` or `{ footer: '' }` to
  `renderPdf` and writes the returned bytes
- **WHEN** `--pdf-footer` is combined with supported PDF and output options
  (for example `--pdf-header`, `--pdf-page-numbers`, `--pdf-format`/landed
  `--pdf-paper`, `--pdf-timeout`, `--title`, `--out`, `--email`, `--json`,
  `--ci markdown --ci-out`, `--history` with `--out`, `--manifest`, `--index`,
  `--locale de` and `--static`) in valid combinations
- **THEN** the footer option is forwarded and composes with those options,
  preserving every landed sibling PDF option
- **AND** stdout confirmations or machine stdout, report, email, JSON summary,
  CI, history, manifest, index and capability bytes equal the same run without
  `--pdf-footer`
- **AND** no manifest field, summary field or report markup is added

#### Scenario: Help lists the option and capabilities stays byte-identical

- **WHEN** `--help` is requested (including value-bearing `--help --pdf-footer
  x`, `--help --pdf-footer=x` and `--help --pdf-footer=`)
- **THEN** the usage text lists `--pdf-footer <text>`, describes custom literal
  footer text, states default/off and that it needs `--pdf`
- **AND** the landed `--pdf-paper` line stays immediately after `--pdf-format`
- **WHEN** `--version --pdf-footer x`, `--version --pdf-footer=x` or
  `--version --pdf-footer=` runs
- **THEN** version output and precedence are kept
- **WHEN** bare `--help --pdf-footer`, `--version --pdf-footer` or
  `--pdf-footer` without a value is used
- **THEN** argument parsing exits 2 naming `--pdf-footer` before help/version
  precedence applies, and writes nothing
- **WHEN** `tolkira --capabilities` runs
- **THEN** the schema-1 document has the same bytes, SHA-256, keys, values and
  outputs as the measured pre-change baseline at implementation start, stays
  under 4,096 bytes and deterministic
- **AND** no `--pdf-footer`, `pdfFooter`, `footer` token or `modifiers` field
  appears in it
- **WHEN** `--capabilities --pdf-footer x` or `--capabilities --pdf-footer=` is
  used
- **THEN** the CLI exits 2 with the
  `--capabilities takes no input and no other option` message and writes
  nothing

#### Scenario: Default outputs stay unchanged

- **WHEN** representative fixtures run across supported output options
  (including `--out`, `--json`, `--ci github`, `--ci azure`, `--ci generic`,
  `--ci markdown`, `--email`, `--pdf`, `--manifest`, `--history`, `--index`)
  and report/PDF API calls without `--pdf-footer`
- **THEN** default report HTML, JSON summary, CI, email, history, manifest,
  index, capabilities, `renderPdf` print options and deterministic fake-engine
  bytes (Chromium e2e compares text and page shape, not raw PDF hashes) equal
  the measured pre-change baseline at implementation start
- **AND** no footer text, `footer` option, `pdfFooter` field or catalog key
  appears in default outputs
- **AND** landed sibling `--pdf-paper`/`paper` defaults, validation, conflict
  and help behavior remain covered unchanged by this change
- **AND** the existing main-spec opt-in boundaries remain true without a delta
  change; any coordinator inventory update adds `--pdf-footer` without removing
  landed sibling flags (`--pdf-paper`, ...)

### Requirement: Share the size warning threshold with PDF output

The `--max-size <mb>` option (default 10, parsing unchanged) SHALL govern both the report HTML size warning and the advisory PDF size warning; no new flag, quiet mode or capability field SHALL be added. `--capabilities` SHALL stay schema-1 byte-identical; its `reportWarnMb` key stays 10 and SHALL be documented as the shared default. The `--max-size <mb>` help line SHALL stay in the Options block, cover report or PDF, and be re-pinned with bare usage.

#### Scenario: Shared threshold and validation

- **WHEN** `--max-size` is omitted
- **THEN** both the report HTML and PDF size warnings use the 10 MB default
  (10,485,760 bytes threshold) while valid PDFs under or exactly at it stay
  silent
- **WHEN** `--max-size 2.5` is supplied
- **THEN** both warnings use 2.5 MB and the existing positive-number parsing
  rules are unchanged
- **WHEN** `--max-size 1` writes a 1,048,577-byte PDF
- **THEN** the strict byte comparison (1,048,577 > 1,048,576) warns while the
  displayed size rounds to `PDF is 1.0 MB, above the 1 MB threshold`; docs
  explain the one-decimal MiB-labelled-MB rounding
- **WHEN** `--max-size` is invalid (for example `0`, negative or non-numeric)
- **THEN** the CLI still exits 2 naming `--max-size` before any input read or
  output write
- **WHEN** an unknown PDF size flag such as `--pdf-max-size` is used
- **THEN** the CLI still rejects it as an unknown option and no new flag,
  option type or quiet/disable mode exists

#### Scenario: Help and capabilities

- **WHEN** `--help` is requested
- **THEN** the `--max-size <mb>` line stays in its existing Options block and
  states that it warns when the report or PDF exceeds the size and keeps the
  default 10
- **AND** relative to the rebased pre-change help text measured at HEAD
  `615bf8a` after landed `pdf-paper-size`/`pdf-footer-text` (3,922 B /
  `401aa092…`), only that line's wording changes, every landed sibling PDF flag
  line (`--pdf-format`, `--pdf-paper`, `--pdf-timeout`, `--pdf-header`,
  `--pdf-page-numbers`, `--pdf-footer`) stays intact in existing order,
  existing help-line guards stay green, and `--help`/bare usage bytes are
  intentionally re-pinned
- **WHEN** `tolkira --capabilities` runs
- **THEN** the schema-1 document keeps the same bytes, SHA-256, keys and values
  as the measured pre-change baseline (1,464 B / `fa405b04…`, including
  `defaults.reportWarnMb: 10`) and adds no PDF size field or modifier; prose
  documents `reportWarnMb` as the shared default for report HTML and PDF
  warnings
- **AND** it does not enumerate `--max-size` or landed sibling flags
- **AND** `--capabilities --max-size 5` still exits 2 with the
  `--capabilities takes no input and no other option` message
- **AND** `--version` stays unchanged (7 B / `dc24feb5…`)

#### Scenario: Landed sibling PDF options preserved

- **WHEN** help output, docs or spec deltas are checked for regression
- **THEN** the landed `pdf-paper-size` and `pdf-footer-text` options
  (`--pdf-paper`, `--pdf-footer`, `--pdf-format`, `--pdf-header`,
  `--pdf-page-numbers`, `--pdf-timeout`), their validation/conflict,
  narrow-paper, literal-footer caveat/12 mm inset facts and `--capabilities`
  byte-identity/rejection semantics remain intact
- **AND** no delta drops a landed sibling option or resolved B-030/B-022
  status

### Requirement: Place the PDF size warning after the report warning

The PDF size warning SHALL be plain English on stderr in every locale, appear after the report HTML size warning and before the skipped-attachment warning in the post-write warning block, and leave stdout, exit codes and all output bytes unchanged. The block runs after report/PDF/email/history writes and before `--ci-out`/index/manifest/stdout: an email/history write failure exits 1 and suppresses the warning, while `--ci-out`/index/manifest failures occur after it.

#### Scenario: Warning order and both warnings

- **WHEN** a run has a large input, report HTML above the threshold, written
  PDF above the threshold and skipped path attachments
- **THEN** the early input warning is written before parsing
- **AND** after report/PDF/email/history writes and before
  `--ci-out`/index/manifest/stdout, stderr carries the report HTML warning,
  then exactly one PDF size warning line, then the skipped-attachment warning
  in that order
- **AND** both size warnings may appear in one run and measure different
  artifacts
- **WHEN** the report HTML is below the threshold but the PDF is above it
- **THEN** only the PDF size warning appears among the size warnings
- **WHEN** `--pdf` is not used
- **THEN** no PDF size warning appears

#### Scenario: Later write failures

- **WHEN** the email or history write fails after the PDF was written above the
  threshold
- **THEN** the CLI exits 1 with its existing error line and suppresses the PDF
  size warning (the warning block is not reached)
- **WHEN** `--ci-out`, index or manifest write fails after the warning block
- **THEN** the PDF size warning has already been emitted on stderr, the CLI
  exits 1 with its existing error line, and later outputs/stdout follow the
  existing failure behavior

#### Scenario: Machine stdout, gate and locale unchanged

- **WHEN** the warning fires with `--json`, `--ci markdown` on stdout,
  `--fail-on` triggered, or `--locale de`
- **THEN** JSON and CI stdout bytes equal the same run whose stderr has no
  warning, and the exit code stays 0 or 3 according to the existing gate
- **AND** the warning stays plain English under `--locale de` and is one PDF
  size warning line among any other warnings
- **AND** report, PDF, email, CI, history, manifest and index bytes are
  unchanged; a failed PDF/email or later write keeps its existing exit 1 and
  stdout behavior
- **AND** landed sibling PDF options, default print options and their outputs
  remain unchanged whether the warning fires or stays silent

### Requirement: Add the PDF sandbox option

`--pdf-sandbox` SHALL be an off-by-default CLI boolean requiring `--pdf`; value forms or missing `--pdf` exit 2 before reads/writes, and `--capabilities --pdf-sandbox` exits 2 with the capabilities-alone message. With it the plan carries `pdfSandbox: true` and forwards `chromiumSandbox: true`; without it no keys. `--help` lists it after landed sibling PDF flags; `--capabilities` stays schema-1 byte-identical and omits it. Landed siblings and the additive inventory stay.

#### Scenario: Flag validation

- **WHEN** `--pdf-sandbox` is used without `--pdf` (with no other output,
  `--out`, `--email`, `--json`, `--ci github`, `--ci markdown --ci-out`,
  `--manifest`, `--index` or `--baseline`)
- **THEN** the CLI exits 2, writes nothing and names `--pdf-sandbox` and
  `--pdf`
- **WHEN** `--pdf-sandbox=false`, `--pdf-sandbox=true`, `--pdf-sandbox=1` or
  `--pdf-sandbox=` is used
- **THEN** the CLI exits 2 naming `--pdf-sandbox`, not an unknown option, and
  writes nothing
- **WHEN** a broken input, an existing report path and `--out` are combined
  with `--pdf-sandbox` without `--pdf`
- **THEN** the CLI exits 2 before reading the input or replacing the existing
  file, with no parse error and the existing file untouched
- **WHEN** `--pdf '' --pdf-sandbox` is used
- **THEN** the CLI exits 2 with the existing empty-path error naming `--pdf`
- **AND** landed sibling flags keep their validation and capabilities
  rejection semantics (`--pdf-paper` format conflict, `--pdf-footer`
  missing-value/empty-as-off, `--capabilities --pdf-paper`/`--pdf-footer` and
  `--capabilities --max-size 5` rejections)

#### Scenario: Plan and forwarding

- **WHEN** the plan is built for `--pdf run.pdf`
- **THEN** the plan has no `pdfSandbox` property and `renderPdf` receives no
  `chromiumSandbox` key, with exactly the previous options (including
  `timeoutMs`, `format`, `paper`, `header`, `pageNumbers`, `footer`
  combinations and `title` only with `header`; `--title` alone creates no
  options)
- **WHEN** the plan is built for `--pdf run.pdf --pdf-sandbox`
- **THEN** the plan has `pdfSandbox: true` and `renderPdf` receives
  `{ chromiumSandbox: true }`
- **WHEN** `--pdf-format letter --pdf-timeout 1000 --pdf-header
  --pdf-page-numbers --title "Nightly" --pdf-sandbox` is used, including with
  landed sibling options (`--pdf-paper`/`paper`, `--pdf-footer`/`footer`; later
  landed siblings such as tagged PDF when landed)
- **THEN** `renderPdf` receives `format: 'letter'`, `timeoutMs: 1000`,
  `header: true`, `title: 'Nightly'`, `pageNumbers: true`,
  `chromiumSandbox: true` and every landed sibling option/value (paper,
  footer and their validation/conflict/literal facts) without dropping any
- **AND** the PDF is written normally, the CLI-only PDF size warning keeps its
  post-write behavior (not a `renderPdf` option) and capabilities/help
  behavior stays as specified
- **WHEN** only `--pdf run.pdf --pdf-sandbox` is used
- **THEN** the execute-time option guard builds `{ chromiumSandbox: true }`
  (not `undefined`) and the guard/forwarding also covers every landed sibling
  option (`paper !== undefined`, `footer !== undefined`, timeout, format,
  header, page numbers); `title` is NOT in the guard, is unchanged and is
  forwarded only with `header` (adding `title !== undefined` would violate
  unchanged option behavior); with the flag absent no `chromiumSandbox` key is
  passed even when landed sibling options are enabled

#### Scenario: Sandbox failure write order

- **WHEN** `renderPdf` rejects with the sandbox guidance in a run with
  `--out report.html --pdf run.pdf --email email.html --history history.json
  --ci markdown --ci-out summary.md --manifest manifest.json --index index.md
  --pdf-sandbox`
- **THEN** the CLI exits 1, stdout is empty and stderr is one
  `tolkira: Cannot render PDF for run.pdf: <guidance>` line naming the
  sandbox/host requirements
- **AND** the already written report stays
- **AND** the email, history, `--ci-out`, index, manifest and stdout outputs
  are skipped
- **AND** no `run.pdf` or temporary/partial PDF remains, no fallback launch is
  attempted and no PDF size warning line is emitted (the warning is post-write
  and requires a successful PDF write)

#### Scenario: Help, capabilities and precedence

- **WHEN** `--help` is requested
- **THEN** the usage text lists `--pdf-sandbox` after the landed sibling PDF
  flag lines (`--pdf-footer` last), states that it is off by default and needs
  `--pdf`, mentions the OS sandbox and preserves every landed sibling help line
  (`--pdf-format`, `--pdf-paper`, `--pdf-timeout`, `--pdf-header`,
  `--pdf-page-numbers`, `--pdf-footer`) and the `--max-size` line in existing
  order
- **WHEN** `tolkira --capabilities` runs
- **THEN** the schema-1 document has the same bytes, SHA-256, outputs, keys
  and values as the measured pre-change baseline, under 4,096 bytes and
  deterministic, with `defaults.reportWarnMb: 10` preserved and documented as
  the shared default for report HTML and PDF warnings
- **AND** no `--pdf-sandbox` string and no `pdfSandbox` field appears
- **WHEN** `--capabilities --pdf-sandbox` is used
- **THEN** the CLI exits 2 with the
  `--capabilities takes no input and no other option` message
- **AND** `--capabilities --max-size 5` keeps exiting 2 with the same message
  and `--help --pdf-sandbox` and `--version --pdf-sandbox` keep their
  precedence
- **AND** `--version` stays at its measured baseline (7 B / `dc24feb5…`)

#### Scenario: Composition and default outputs unchanged

- **WHEN** `--pdf report.pdf --pdf-sandbox` runs with `--out`, `--email`,
  `--json`, `--ci`, `--history`, `--manifest`, `--index`, `--locale`,
  `--static`, `--baseline`, `--slowest`, `--redact-paths` and any landed 0.11.0
  sibling option (`--pdf-paper`/`paper`, `--pdf-footer`/`footer`; later landed
  siblings such as tagged PDF when landed)
- **THEN** the report, email, JSON summary, CI text, history, manifest, index
  and machine stdout bytes equal the same run without `--pdf-sandbox`
- **AND** the PDF keeps the complete archive and paper/header/footer and other
  landed options of the same run without the flag; the CLI-only PDF size
  warning remains a post-write behavior with its shared `--max-size` threshold,
  exact line, ordering, plain English in every locale and unchanged outputs;
  only the launch mode changes
- **AND** `--capabilities` stays schema-1 byte-identical
- **WHEN** representative runs use `--pdf` without `--pdf-sandbox`
- **THEN** default report/PDF/JSON/CI/email/history/manifest/index bytes equal
  the measured pre-change baseline, landed sibling defaults and the CLI-only
  post-write PDF size warning behavior are preserved, and no `chromiumSandbox`
  option is forwarded

### Requirement: Add the tagged PDF option

The CLI SHALL accept `--pdf-tagged` as an off-by-default boolean requiring `--pdf`; invalid values, missing `--pdf` or `--capabilities` SHALL exit 2 before reads/writes. Enabled, it SHALL pass `tagged: true` to `renderPdf`; off/unset SHALL omit it and keep default options/bytes and other outputs unchanged, preserving landed sibling options/statuses. `--help` SHALL list it shortly after landed sibling flags; `--capabilities` SHALL stay schema-1 byte-identical without enumerating it.

#### Scenario: Flag validation

- **WHEN** `--pdf-tagged` is used without `--pdf` (with no other output, `--out`, `--json`, `--ci github`, `--ci markdown --ci-out`, `--email`, `--manifest`, `--index` or `--history`)
- **THEN** the CLI exits 2, writes nothing and names `--pdf-tagged` and `--pdf`
- **WHEN** `--pdf-tagged=false`, `--pdf-tagged=true`, `--pdf-tagged=1` or `--pdf-tagged=` is used
- **THEN** the CLI exits 2 naming `--pdf-tagged`, not an unknown option, and writes nothing
- **WHEN** a broken input, existing report/PDF paths and `--pdf-tagged` without `--pdf` are combined
- **THEN** the CLI exits 2 before reading the input or replacing the existing files, with no parse error
- **WHEN** `--pdf '' --pdf-tagged` is used
- **THEN** the CLI exits 2 with the existing empty-path error naming `--pdf`
- **AND** landed sibling validation/rejections stay intact (`--pdf-paper`/`--pdf-format` conflict and require `--pdf`, `--pdf-footer` missing-value/empty-as-off/require `--pdf`, `--pdf-sandbox` value-form/require `--pdf`, `--capabilities --pdf-paper`/`--pdf-footer x`/`=`/`--pdf-sandbox`/`--max-size 5`); `--pdf-tagged` is a modifier and does not satisfy the at-least-one-output rule

#### Scenario: Flag composes with landed PDF options and outputs

- **WHEN** `--pdf run.pdf --pdf-tagged` runs alone or with any valid combination of `--out`, `--email`, `--json`, `--ci`, `--manifest`, `--index`, `--locale`, `--pdf-format` or `--pdf-paper` (mutually exclusive; never both; 30–5000 mm/two decimals, orientation follows width × height, narrow 30 mm = 6 mm content box), `--pdf-header`, `--pdf-page-numbers`, `--pdf-footer` (literal sanitized/escaped/capped text with literal caller-text caveat/no path redaction, centered alone and 12 mm-inset combined row with page numbers, long/wide/narrow wrapping/clipping accepted limit), `--pdf-sandbox` (off by default; opt-in OS sandbox launch once with no silent fallback, root/container limits, verified non-root user namespaces/permitting policy, no SUID helper shipped/documented as available, Windows/macOS OS sandbox) or `--pdf-timeout`
- **THEN** `renderPdf` receives `{ tagged: true }` together with the other enabled PDF options; `--pdf-tagged` alone forwards `{ tagged: true }` (not `undefined`) and composes with landed sibling options without changing them, their defaults, validation or the 12 mm `@page` insets
- **AND** the tagged PDF is written; report HTML, JSON summary, CI text, email, history, manifest and index bytes equal the same run without `--pdf-tagged`
- **AND** a larger tagged PDF triggers the shared landed advisory `--max-size` PDF warning (default 10 MB, strict-above exact bytes, one-decimal MiB-as-MB, plain English in every locale) on a successful CLI write, emitted post-write after the report HTML warning and before the skipped-attachment warning; email/history failure suppresses it and later `--ci-out`/index/manifest failure occurs after it; there is no new cap, abort, compression, streaming, fallback or API warning, `renderPdf` stays silent, and raising `--max-size` silences both warnings
- **AND** stdout confirmation or machine stdout behaves as before (no new confirmation line; the PDF line is printed only when stdout is free)
- **WHEN** `--pdf run.pdf` runs without `--pdf-tagged`
- **THEN** `renderPdf` receives exactly the previous options with no `tagged` property, preserving landed sibling options/keys
- **AND** default PDF options, behavior and deterministic fake/mocked engine bytes stay unchanged

#### Scenario: Help lists the option and capabilities stays byte-identical

- **WHEN** `--help` is requested
- **THEN** the usage text lists `--pdf-tagged` after the landed sibling PDF flag lines (`--pdf-sandbox` last), states that it is off by default and needs `--pdf`, and describes Chromium best-effort tagged structure with no compliance claim
- **AND** the full documentation non-claim list is not required in the short help line; every landed sibling help line (`--pdf-format`, `--pdf-paper`, `--pdf-timeout`, `--pdf-header`, `--pdf-page-numbers`, `--pdf-footer`, `--pdf-sandbox`) and the `--max-size <mb>` line stay intact in existing order
- **WHEN** `tolkira --capabilities` runs
- **THEN** the schema-1 document has the same bytes, SHA-256, outputs, keys and values as the measured pre-change baseline (1,464 B / `fa405b04…` at prep), under 4,096 bytes and deterministic; its JSON block in `docs/AGENT-INTERFACE.md` stays byte-equal and `defaults.reportWarnMb: 10` stays documented as the shared default for report HTML and PDF warnings
- **AND** no `--pdf-tagged`/`pdfTagged` string and no `modifiers` field appears; landed rejections stay
- **WHEN** `--capabilities --pdf-tagged` is used
- **THEN** the CLI exits 2 with the `--capabilities takes no input and no other option` message while `--capabilities --pdf-paper`, `--pdf-footer x`/`=`, `--pdf-sandbox` and `--max-size 5` keep rejecting with the same message
- **AND** `--help --pdf-tagged` and `--version --pdf-tagged` keep their precedence, and `--version` stays 7 B / `dc24feb5…`

#### Scenario: Default outputs stay unchanged

- **WHEN** representative fixtures run with `--out`, `--pdf`, `--json`, `--ci github`, `--ci azure`, `--ci generic`, `--ci markdown`, `--email`, `--history`, `--manifest`, `--index` and report/PDF API calls without `--pdf-tagged`
- **THEN** default report HTML, JSON summary, CI, email, history, manifest, index, capabilities and `renderPdf` print options/fake-engine bytes equal the measured pre-change baseline at implementation start; real Chromium default output is compared by shape, markers, page count, MediaBox, text and images
- **AND** no `tagged` property, `pdf-tagged` capabilities entry, tagged structure marker, custom-paper/footer-text/sandbox/size-warning behavior regression or landed sibling pin loss appears in default outputs; landed sibling defaults and resolved statuses (B-022/B-028/B-029/B-030) stay preserved
- **AND** the additive opt-in boundaries in the MODIFIED `Keep default outputs and opt-in boundaries` block below remain true
