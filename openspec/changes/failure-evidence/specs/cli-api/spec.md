# Spec Delta

## ADDED Requirements

### Requirement: Select one canonical failure message for every CI format

Every CI format SHALL select its failure message from the shared
failure-evidence rule over the summary's ordered `steps` (hook entries with
`keyword: "Hook"` keep their test-step position). The earliest failed event's
own non-empty message SHALL win, else the earliest `undefined`/`ambiguous`
step's; absent messages SHALL use the existing `Scenario failed` fallback,
never a later message. Summary bytes, caps, sanitization, escaping and
redaction SHALL stay unchanged.

#### Scenario: Hook message before a failed step

- **WHEN** a summary scenario projects a failed Before hook with message
  `Login setup failed` before a failed step with message `Step boom`
- **THEN** GitHub, Azure, generic and Markdown CI formats all use
  `Login setup failed` for that scenario

#### Scenario: Step message before a failed hook

- **WHEN** a summary scenario projects a failed step with message `Step boom`
  before a failed After hook with message `Cleanup failed`
- **THEN** every CI format uses `Step boom`

#### Scenario: Message-less lead keeps the fallback

- **WHEN** the earliest failed event has no message and a later failed or
  pending event has one
- **THEN** the error annotation/line and Markdown failed fence use the existing
  `Scenario failed` fallback
- **AND** the later message is not used

#### Scenario: Failed event beats an earlier diagnostic message

- **WHEN** a summary scenario projects an undefined or ambiguous step with a
  message before a failed event with its own message
- **THEN** every CI format uses the failed event's message

#### Scenario: Diagnostic message only when nothing failed

- **WHEN** a scenario has no failed event and projects an undefined or ambiguous
  step with a message
- **THEN** every CI format uses that earliest diagnostic step's own message
- **AND** a later diagnostic message is not borrowed when the earliest has none

#### Scenario: Skipped, passed and pending messages are never failure messages

- **WHEN** a failed scenario also projects skipped, passed or pending steps
  with messages
- **THEN** those messages never appear as the failure message
- **AND** the canonical failed or diagnostic event's own message (or the
  `Scenario failed` fallback) is used

#### Scenario: Summary contract unchanged

- **WHEN** `--json` or `summarizeReport` outputs the summary
- **THEN** schema version 2, fields, key order, step messages and bytes stay
  unchanged
- **AND** no failure-evidence field is added

## MODIFIED Requirements

### Requirement: Emit GitHub Actions annotations

Tolkira SHALL emit GitHub Actions workflow commands for the summary: errors for failed/undefined/ambiguous, notices for skipped/pending/unknown, unexecuted counts separately, and a final notice with every non-zero status bucket. Error messages SHALL use the canonical failure message (or `Scenario failed` when absent). ANSI/OSC/bidi and C0/C1 except CR/LF and line separators SHALL be stripped; per-field escaping (`%`, CR, LF, `:`, `,`) and unchanged-selection bytes SHALL stay as before.

#### Scenario: Failed scenario annotation

- **WHEN** the summary contains a failed scenario with a feature, name and URI
- **THEN** the output contains an error annotation with that identity
- **AND** the canonical failure message is included when present, otherwise
  `Scenario failed`
- **AND** the annotation is not treated as HTML

#### Scenario: Hook before a failed step

- **WHEN** the summary scenario's earliest failed event is a Before hook with
  message `Login setup failed` before a failed step with `Step boom`
- **THEN** the error annotation message is `Login setup failed`

#### Scenario: Message-less lead

- **WHEN** the earliest failed event has no message and a later failed event
  has one
- **THEN** the error annotation message is `Scenario failed`
- **AND** the later event's message is not used

#### Scenario: Skipped and empty runs

- **WHEN** the summary contains skipped scenarios or no scenarios
- **THEN** skipped scenarios produce notice annotations
- **AND** an empty run produces a single "No scenarios" notice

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
- **AND** ordinary text output bytes stay identical for fixtures whose
  canonical failure message is unchanged
- **AND** no `file=`, `line=` or `col=` property is emitted

### Requirement: Emit a Markdown CI summary

Tolkira SHALL format the summary as deterministic Markdown with counts, failed
scenarios, skipped counts and an empty-run message. Dynamic text SHALL be inert
code spans or fenced blocks, never active links, images or raw HTML. Failure
messages SHALL use the canonical failure message (or `Scenario failed` when
absent), verbatim and unredacted by default, or path-redacted with
`--redact-paths`/redacted summaries. Secret redaction is out of scope; docs
SHALL state that CI providers handle secrets.

#### Scenario: Failed and skipped counts

- **WHEN** the summary has passed, failed and skipped scenarios
- **THEN** the Markdown contains the scenario counts and the failed scenarios
- **AND** dynamic names, URIs and messages are inert code, not active markup
- **AND** `--title` controls the heading

#### Scenario: Canonical failed-list message

- **WHEN** a failed scenario's earliest failed event is a hook with a message
  before a failed step with a message
- **THEN** its Markdown failed fenced block contains the hook message
- **WHEN** the earliest failed event has no message and a later event has one
- **THEN** the fenced block contains `Scenario failed`
- **AND** the later message is not used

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

### Requirement: Add a generic CI annotation format

The CLI SHALL accept `--ci generic` as deterministic stdout: `tolkira: error:` for failures, `tolkira: warning:` for skipped/pending/unknown, optional location, run-level error, caps (50 errors/20 warnings) with omission line, and final `tolkira: summary:` line. Errors SHALL use the canonical failure message (or `Scenario failed` when absent). Text SHALL be sanitized, single-line and code-point capped; generic SHALL own stdout, reject `--ci-out`/`--json` on stdout and make no network call.

#### Scenario: Generic lines with and without location

- **WHEN** `--ci generic --details` runs with a failed scenario at
  `features/checkout.feature:6:3` and a skipped scenario without a line
- **THEN** the error line starts with `tolkira: error:
  features/checkout.feature:6:3: `
- **AND** the warning line starts with `tolkira: warning: ` without a location
- **AND** the file ends with the summary line and complete counts

#### Scenario: Canonical generic message

- **WHEN** a failed scenario's earliest failed event is a hook with a message
  before a failed step with a message
- **THEN** the generic error line includes the hook message
- **WHEN** the earliest failed event has no message and a later event has one
- **THEN** the generic error line includes `Scenario failed`
- **AND** the later message is not used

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

### Requirement: Emit Azure DevOps annotations

The CLI SHALL accept `--ci azure` and emit Azure DevOps commands: `##vso[task.logissue type=error]` for executed failed/undefined/ambiguous scenarios, `type=warning` for executed skipped/pending/unknown, and a final `##[section]Tolkira: ...` line with exact counts. Error messages SHALL use the canonical failure message (or `Scenario failed` when absent). Exit SHALL stay 0 with no `##vso[task.complete]`; `type=error` may still fail the step. Unexecuted scenarios SHALL be counted only.

#### Scenario: Failure annotation

- **WHEN** an executed scenario fails
- **THEN** the output contains an Azure error logging command with the feature,
  scenario and canonical failure message (or `Scenario failed` when absent)

#### Scenario: Hook before a failed step

- **WHEN** the earliest failed event is a Before hook with a message before a
  failed step with a message
- **THEN** the Azure error command carries the hook message
- **WHEN** the earliest failed event has no message and a later event has one
- **THEN** the Azure error command carries `Scenario failed`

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
