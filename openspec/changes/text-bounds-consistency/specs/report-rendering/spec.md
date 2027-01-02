# Spec Delta

## MODIFIED Requirements

### Requirement: Show a needs-attention index

When any executed scenario is not passed, the Report view SHALL render a compact "Needs attention" feature index: one row per feature with executed non-passing scenarios, worst executed status, counts and up to three links; non-incident-lead features keep the escaped first-message-line excerpt capped at 120 Unicode code points without splitting a surrogate pair, exact 120 unchanged. It SHALL NOT render when all executed passed or none executed.

#### Scenario: Index lists non-passing features

- **WHEN** a run has one failed and one pending executed feature
- **THEN** the index lists both before any passed feature
- **AND** each row shows the status as text and the failures per status

#### Scenario: Failure reason

- **WHEN** a feature's failing scenario is the incident lead
- **THEN** its index row omits the failing-step message excerpt
- **WHEN** another feature has a failed scenario with a message
- **THEN** the row shows the failing step and the first message line
- **AND** the excerpt is escaped and capped at 120 Unicode code points (the
  first 120 code points plus `…` only when longer)

#### Scenario: Failure-reason code-point boundary

- **WHEN** a non-incident feature's failed scenario has a first message line
  with exactly 120 Unicode code points, including astral emoji (for example 119
  `a` characters and one emoji)
- **THEN** the excerpt renders that line unchanged with no ellipsis
- **WHEN** the first message line has more than 120 code points and a surrogate
  pair at the 120-code-point boundary (for example 119 `a` characters, one
  emoji and trailing text)
- **THEN** the excerpt renders the first 120 code points followed by `…`
- **AND** the surrogate pair is kept whole and no lone surrogate or replacement
  character (U+FFFD) appears
- **AND** a multi-code-point grapheme (for example a combining mark or ZWJ
  sequence at the boundary) may be split between code points because the cap
  counts Unicode code points, not grapheme clusters
- **WHEN** the failed scenario has no message
- **THEN** the row renders no failure-reason excerpt
- **WHEN** the first message line is empty
- **THEN** the excerpt is empty and appends no ellipsis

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

### Requirement: Give the incident, triage and scenario row distinct roles

The Report view SHALL give the failure surfaces distinct roles: the `#incident` panel leads with failure context, evidence and actions; the needs-attention triage stays a compact feature index; the scenario row stays the filterable identity and anchor. A single failed scenario SHALL NOT render the same failure detail expanded in more than one surface, and the incident row SHALL keep its compact summary and `Shown above` link with no detail.

#### Scenario: Single failed scenario

- **WHEN** a run has one executed failed scenario with a step error, tags and screenshot
- **THEN** the failure detail is expanded only inside `#incident`
- **AND** the triage lists the feature, counts and scenario link without the
  failing step message excerpt
- **AND** the incident scenario row keeps only its compact summary and `Shown
  above` link with no error or detail
- **AND** the incident failure message and screenshot are visible in the first
  viewport without horizontal overflow

#### Scenario: Triage stays a pure index

- **WHEN** several features need attention, or a run has one incident plus
  skipped, pending or unexecuted rows
- **THEN** the triage still renders one row per feature with status text, counts
  and up to three scenario links
- **AND** the first incident link points at `#incident` and the rest at their
  row anchors
- **AND** a non-incident feature with a failed scenario keeps its escaped
  failure-reason excerpt capped at 120 Unicode code points, with a trailing `…`
  only when longer and no split surrogate pair
- **AND** the triage keeps its five-row cap, rest disclosure and hiding under
  active shared and baseline change filters

#### Scenario: Scenario rows keep their detail rules

- **WHEN** the incident scenario row is rendered standalone, under a rule or as
  an outline example
- **THEN** it remains a non-`<details>` `div.scenario` with status, name, tags,
  thumbnail, duration, attachment count and its `scenarioId` anchor
- **AND** its disclosure is replaced by the `Shown above` link to `#incident`
  and no second detail is rendered
- **AND** other non-passed rows keep their open-by-default detail, passed rows
  stay collapsed and the static report opens every row

#### Scenario: Roles hold in static and print forms

- **WHEN** the report is rendered static, printed or exported to PDF
- **THEN** the incident panel remains the single expanded failure detail and
  the triage keeps the compact index without the incident lead reason
- **AND** the incident row link prints as text and its detail is not rendered
  a second time
- **AND** no interactive control is rendered in the static form
