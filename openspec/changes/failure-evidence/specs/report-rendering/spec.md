# Spec Delta

## ADDED Requirements

### Requirement: Compute one canonical failure evidence per scenario

Report failure surfaces SHALL derive their failing event, diagnostic lead and
message from one rule. Steps and hooks SHALL be ordered by execution `order`
(steps before hooks on ties). The earliest `failed` event SHALL win over
earlier diagnostics; only when nothing failed SHALL the earliest
`undefined`/`ambiguous` step lead; otherwise evidence is status-only. Only that
event's own non-empty message SHALL be used, never a later or non-failed one.
Selection SHALL be deterministic.

#### Scenario: Before hook fails before a failed step

- **WHEN** a scenario's final attempt has a failed Before hook with message
  `Login setup failed` at order 0 and a failed step `a step fails` with message
  `Step boom` at order 1
- **THEN** the canonical failed event is the Before hook
- **AND** its label is `Before` (or `Before: <name>` when named)
- **AND** its message is `Login setup failed`
- **AND** the incident summary names `Before`
- **AND** a non-incident feature's triage excerpt names `Before` and the first
  line of `Login setup failed`
- **AND** the copy-failure action copies the hook label and `Login setup failed`
- **AND** CI and the opt-in email snippet use `Login setup failed`

#### Scenario: Step fails before a later hook

- **WHEN** a step fails at order 1 and an After hook fails at a later order
- **THEN** the canonical failed event is the failed step
- **AND** its label is the trimmed keyword plus step text and its message is
  the step message
- **AND** the incident summary, triage excerpt, copy action, CI and email all
  use that step event

#### Scenario: After-hook-only failure

- **WHEN** every step passes and only an After hook fails
- **THEN** the canonical failed event is that After hook
- **AND** its label and message follow the hook rules

#### Scenario: Multiple failed events

- **WHEN** several steps or hooks fail in one scenario
- **THEN** the earliest failed event by `order` is selected
- **AND** later failed events stay visible in the full scenario detail
- **AND** their messages are not used for the selected surface summary

#### Scenario: Failed event beats an earlier diagnostic step

- **WHEN** an `undefined` or `ambiguous` step appears before a failed hook or
  later failed step
- **THEN** the canonical evidence kind is failed, not diagnostic
- **AND** the selected failed event's label and message are used

#### Scenario: Diagnostic lead when nothing failed

- **WHEN** no step or hook has status `failed` and at least one step has status
  `undefined` or `ambiguous`
- **THEN** the canonical evidence kind is diagnostic
- **AND** the earliest such step by `order` is selected, hooks are ignored
- **AND** its diagnostic lead is the matching undefined or ambiguous lead
- **AND** its own message is used when present, otherwise no message

#### Scenario: Status-only evidence

- **WHEN** a scenario has no failed event and no undefined or ambiguous step
  (for example pending, skipped, unknown or unexecuted facts)
- **THEN** the canonical evidence kind is status
- **AND** surfaces keep their existing status fallbacks without inventing a
  failure label or message

#### Scenario: Equal execution order tie

- **WHEN** a step and a hook share the same execution `order`
- **THEN** the step is considered before the hook
- **AND** events of the same kind keep their source array order
- **AND** repeated calls give the identical event

#### Scenario: Message-less lead never borrows a later message

- **WHEN** the earliest failed event has no message and a later failed event,
  pending step or skipped step has one
- **THEN** the canonical evidence selects the earliest failed event
- **AND** its canonical message is absent
- **AND** triage renders no reason excerpt, CI uses its existing
  `Scenario failed` fallback, the email snippet is omitted and copy omits the
  `Error:` block rather than copying the later message

#### Scenario: Outline, rule and retry facts

- **WHEN** the failed scenario is a grouped outline example, sits under a rule,
  or was retried
- **THEN** evidence is computed from that row's final-attempt steps and hooks
  only
- **AND** earlier attempts do not supply the selected event or message
- **AND** rule label, example facts and row anchors stay unchanged

#### Scenario: Deterministic order

- **WHEN** the same scenario facts are evaluated or rendered repeatedly, or
  the input arrays hold the same ordered events in different array order
- **THEN** the selected event, label and message are identical every time
- **AND** no locale, host or time state affects the selection

### Requirement: Keep failure evidence server-rendered within the client budget

Failure-evidence alignment SHALL be server-rendered: copy-enabled non-static
failed details SHALL mark the selected failed event with `data-failure-event`;
the copy client SHALL read it; static reports SHALL have no marker or script.
No script file, CSS, catalog key, dependency or network call SHALL be added;
`CLIENT_SCRIPT` SHALL stay under 17,500 B. Non-static report pins SHALL be
re-pinned measured; static reports, summary JSON, default email, CSS and
public declarations SHALL stay unchanged.

#### Scenario: Client bundle, catalog and CSS stay within budget

- **WHEN** `npm run assets` rebuilds the bundles and catalogs
- **THEN** `CLIENT_SCRIPT` stays strictly under 17,500 B and its measured size
  and hash are recorded (pre-change 17,487 B, 13 B headroom)
- **AND** no new script file, CSS rule, catalog key or locale is added (21
  `client.*` keys and 232 total keys stay)
- **AND** `BASELINE_SCRIPT` and `REPORT_CSS` stay byte-identical
- **AND** a measured bundle at or above 17,500 B stops implementation for an
  explicit measured-need decision; no ceiling is raised silently

#### Scenario: Server-selected copy evidence

- **WHEN** a non-static copy-enabled failed scenario detail renders with a
  canonical failed event
- **THEN** exactly one `data-failure-event` attribute exists on that selected
  event's existing step or hook list item, with no duplicated label or error
  attribute and no new wrapper
- **AND** the copy action reads that marked event's label and error instead of
  querying failed steps before hooks
- **AND** when no failed event exists the copied text omits the step or hook
  line and error block

#### Scenario: Static and non-copy details carry no marker

- **WHEN** the report is rendered static, or a detail renders for a passed,
  non-copy or incident-row-only case
- **THEN** no `data-failure-event` attribute is emitted
- **AND** static reports still embed no client script and keep `script-src
  'none'`
- **AND** static characterization pins stay unchanged unless a measured
  canonical triage excerpt diff is recorded

#### Scenario: Intentional measured pin re-pin

- **WHEN** the server marker and client read are implemented
- **THEN** `CLIENT_SCRIPT_SHA256`, characterization hashes, golden HTML,
  chunk/CSP checks, `parity.json` report SHA/bundle baselines/ceilings and
  measured declaration counts/hashes are re-pinned from measured pre-change and
  post-change values only
- **AND** the parity diff contains no field outside the approved measured set
  and public declaration hashes stay identical
- **AND** no byte, hash or count pin is copied from an estimate

#### Scenario: Unchanged machine outputs and public API

- **WHEN** the built change is compared with the measured pre-change baseline
- **THEN** summary JSON, default email, history, manifest, capabilities, help,
  version, catalogs, `REPORT_CSS` and `BASELINE_SCRIPT` bytes are unchanged
- **AND** `dist/index.d.ts` and compat declaration hashes are unchanged
- **AND** CI and `--email-errors` bytes change only where the canonical message
  differs and report/e2e behavior for filters, anchors, toggle, print/PDF and
  log copy is unchanged
- **AND** no runtime or dev dependency, lockfile or package export changes

## MODIFIED Requirements

### Requirement: Copy a failure summary

The default report SHALL offer a copy action on failed scenarios that copies
the feature, scenario, URI, and the canonical failed step or hook label and
error message as plain text selected by the shared failure-evidence rule. The
selected failed event SHALL be marked once on the server and the copy client
SHALL read that marker; with no failed event the step/hook line and error SHALL
be omitted. The static report SHALL render no copy-failure control or
failure-event marker.

#### Scenario: Copy a failed scenario

- **WHEN** the user activates "Copy failure" on a failed scenario
- **THEN** the clipboard receives a readable text summary with the localized
  feature, scenario, optional example and examples name, URI, selected step or
  hook label and full error message
- **AND** the control confirms success without changing the failure content

#### Scenario: Hook before a failed step

- **WHEN** a failed Before hook precedes a failed step in the same scenario
- **THEN** the copy action copies the hook label and the hook's full error
  message, not the step's label or error

#### Scenario: Step before a later failed hook

- **WHEN** a failed step precedes a failed After hook
- **THEN** the copy action copies the step label and the step's full error
  message

#### Scenario: Failure without an error message

- **WHEN** the selected failed event carries no error message
- **THEN** the copied summary keeps the label line and omits the `Error:` block
- **AND** a message on a later or non-selected event is not copied

#### Scenario: No failed event

- **WHEN** a failed-status scenario carries no failed event in its facts
- **THEN** the copied summary keeps the feature, scenario and URI lines and
  omits the step/hook line and error block

#### Scenario: Passed scenario

- **WHEN** a scenario passed
- **THEN** no copy-failure control is rendered for it

#### Scenario: Clipboard is unavailable

- **WHEN** the clipboard API and the fallback both fail
- **THEN** the control reports failure politely and does not throw
- **AND** keyboard focus stays on the control

#### Scenario: Static copy control

- **WHEN** the static report contains a failed scenario
- **THEN** no copy-failure control is rendered and no failure-event marker is
  emitted
- **AND** the failure text stays visible

### Requirement: Show a needs-attention index

When any executed scenario is not passed, the Report view SHALL render a compact "Needs attention" index above the feature list: one row per feature with executed non-passing scenarios, worst executed status, counts, up to three links. A non-incident-lead feature SHALL show an escaped excerpt (selected label, first message line, 120-character cap) only when its canonical failed event has a message; no later message SHALL stand in. It SHALL NOT render when everything passed or nothing executed.

#### Scenario: Index lists non-passing features

- **WHEN** a run has one failed and one pending executed feature
- **THEN** the index lists both before any passed feature
- **AND** each row shows the status as text and the failures per status

#### Scenario: Failure reason

- **WHEN** a feature's failing scenario is the incident lead
- **THEN** its index row omits the failure-reason excerpt
- **WHEN** another feature has a failed scenario whose canonical failed event
  has a non-empty message
- **THEN** the row shows that selected step or hook label and the first line of
  its own message
- **AND** the excerpt is escaped and truncated to 120 characters

#### Scenario: Hook before a failed step

- **WHEN** a non-incident feature's failed scenario has a failed Before hook
  with message `Login setup failed` before a failed step with `Step boom`
- **THEN** the triage excerpt names the hook label and the first line of
  `Login setup failed`
- **AND** it does not name the step

#### Scenario: Lead failed event without a message

- **WHEN** a non-incident feature's failed scenario has a message-less earliest
  failed event and a later failed event with a message
- **THEN** the row renders no failure-reason excerpt

#### Scenario: Scenario links are capped

- **WHEN** a feature has five executed non-passing scenarios
- **THEN** the index renders three scenario links
- **AND** a "2 more" note points to the report list without extra links

#### Scenario: Nothing to triage

- **WHEN** every executed scenario passed, or the run has no executed scenarios
- **THEN** no needs-attention index is rendered
- **AND** the feature list is unchanged apart from ordering

#### Scenario: Only unexecuted scenarios

- **WHEN** every scenario in the run is unexecuted
- **THEN** no needs-attention index is rendered
- **AND** the unexecuted rows remain visible without an outcome

#### Scenario: Filters are active

- **WHEN** the user searches, selects a tag or turns off a status filter
- **THEN** the index and source strip are hidden while the list shows the
  filtered results
- **AND** clearing the filters shows them again

#### Scenario: Narrow viewport

- **WHEN** the report is opened at 560 px or narrower
- **THEN** the index is a collapsed disclosure with a one-line summary
- **AND** expanding it reveals the rows

### Requirement: Show hook identity and outcome

Each per-scenario hook SHALL show its type, name when available, status,
duration, error message and attachments. A named hook SHALL be labelled with its type and name, such as `Before: name`, and its canonical failure label SHALL obey the shared failure-evidence rule.

#### Scenario: Named hook

- **WHEN** a Messages hook has type `BEFORE_TEST_CASE` and name `seed database`
- **THEN** the hook row is labelled `Before: seed database`
- **AND** it shows its status and duration

#### Scenario: Unnamed hook

- **WHEN** a hook has a type but no name
- **THEN** the row falls back to the type label, such as `Before`

#### Scenario: Failed hook

- **WHEN** a hook fails with a message
- **THEN** the row is visible inline in the scenario
- **AND** it shows the error message
- **AND** the scenario remains non-passing and in the triage index
- **AND** the triage reason, copied failure, CI and email use the canonical
  failure evidence: the failed hook when it is the earliest failed event
  (including before a later failed step), or the failed step when the step
  precedes it; a message-less earliest hook yields no triage excerpt or
  later-event message

#### Scenario: Hook attachment

- **WHEN** a hook has an image or text attachment
- **THEN** the attachment is rendered with that hook
- **AND** it is not duplicated on another hook or in the run attachments

#### Scenario: Durations include hook time

- **WHEN** a scenario has hooks and steps
- **THEN** its duration includes both
- **AND** the feature and run durations include the hook time
