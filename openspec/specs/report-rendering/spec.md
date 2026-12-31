# report-rendering Specification

## Purpose
Defines the single-file HTML report: its content, shell, offline behaviour,
attachment safety and user-visible security guarantees.

## Requirements

### Requirement: Produce one self-contained HTML file

Tolkira SHALL produce one HTML file that contains all required styles, scripts
and attachments by default. The report SHALL work offline and SHALL NOT load
external assets.

#### Scenario: Offline report
- **WHEN** the generated file is opened without a network connection
- **THEN** styles, scripts, test details and embedded attachments still render

#### Scenario: No external assets
- **WHEN** the generated HTML is inspected
- **THEN** it contains no CDN, remote font or remote asset URL

### Requirement: Show summary and detailed test results

The default report SHALL show pass/fail/skipped/pending counts, total duration,
features, scenarios, steps, hooks, errors and stack traces. Its default view
SHALL remain a single-column report; deeper details SHALL be available in a
separate Details view reached through the Details tab. The static report SHALL
show the same Report and Details content as stacked sections with no tab bar.

#### Scenario: Simple report is the default

- **WHEN** the generated report is opened
- **THEN** the Report tab shows the run summary and feature/scenario details
  without a permanent sidebar or detail pane

#### Scenario: Failed scenario is visible

- **WHEN** the input contains a failed scenario
- **THEN** its feature and scenario are open by default and the failure and
  screenshot are visible inline

#### Scenario: Hooks are visible

- **WHEN** the input contains before/after hooks
- **THEN** the report shows their results with the scenario

#### Scenario: Details are optional

- **WHEN** the user opens the Details tab in the default report
- **THEN** the report shows feature counts, status distribution, environment,
  run metadata and the agent summary without changing the Report tab

#### Scenario: Static Details

- **WHEN** the static report is opened
- **THEN** the Details content is visible as a stacked section
- **AND** no tab bar or Details tab is rendered

### Requirement: Search and filter results

The report SHALL allow the user to search by text and filter by status and tag
in the default report. The static report SHALL render every scenario with no
search box and no status or tag filter.

#### Scenario: Search finds a scenario

- **WHEN** the user searches for a scenario name
- **THEN** the matching scenario remains visible and non-matching scenarios are
  hidden

#### Scenario: Status filter

- **WHEN** the user filters to failed results
- **THEN** only failed scenarios remain visible

#### Scenario: Static full report

- **WHEN** the static report is opened
- **THEN** every scenario is visible
- **AND** no search box, status filter or tag filter is rendered

### Requirement: Render attachments safely

The report SHALL render supported images, videos and text attachments. It SHALL
NOT execute HTML or SVG attachments as active content. A non-base64 image or
video body that cannot be percent-encoded because it contains an unpaired
UTF-16 surrogate SHALL fall back to a base64 data URI built from its UTF-8
bytes. A normal UTF-8 image or video body SHALL keep a readable data URI, a
BASE64 body SHALL keep its existing data URI unchanged, and an empty body SHALL
render no data URI. No attachment SHALL abort the whole report. Every other
media type, including every `audio/*` type, SHALL be normalised to
`application/octet-stream` and shown as a binary attachment rather than inline
media; adding an `audio/*` MIME is a separate change.

#### Scenario: Screenshot is shown

- **WHEN** a step has a PNG attachment
- **THEN** the open scenario shows the image inline

#### Scenario: HTML attachment is not executed

- **WHEN** a step has an HTML attachment containing a script
- **THEN** the script does not execute and the content is shown as escaped text

#### Scenario: Lone surrogate in an image body

- **WHEN** a non-base64 image body contains an unpaired UTF-16 surrogate
- **THEN** the report renders
- **AND** the image uses a `data:<type>;base64,` source
- **AND** no partial report is written

#### Scenario: Lone surrogate in a video body

- **WHEN** a non-base64 video body contains an unpaired UTF-16 surrogate
- **THEN** the report renders
- **AND** the media uses a `data:<type>;base64,` source
- **AND** the run does not fail with `URI malformed`

#### Scenario: Audio media type is a binary attachment

- **WHEN** an attachment declares `audio/mpeg`
- **THEN** its media type is `application/octet-stream`
- **AND** it is shown as a binary attachment, not an inline player
- **AND** the report still renders

#### Scenario: Normal UTF-8 media body

- **WHEN** a non-base64 image or video body is valid UTF-8
- **THEN** its existing readable percent-encoded data URI is unchanged
- **AND** no base64 fallback is used

#### Scenario: BASE64 media body

- **WHEN** a media attachment is declared BASE64
- **THEN** its existing `data:<type>;base64,` source is unchanged
- **AND** it is not re-encoded

#### Scenario: Empty media body

- **WHEN** a media attachment has an empty body
- **THEN** no data URI is rendered
- **AND** the report still renders

### Requirement: Escape user-controlled content

All test names, tags, metadata, titles and attachment names SHALL be escaped
before they are inserted into the report shell.

#### Scenario: Script in a title
- **WHEN** the report title contains `<script>alert(1)</script>`
- **THEN** the text is displayed literally and no script executes

### Requirement: Support metadata, title, logo and theme

The report SHALL accept a title, metadata entries, a logo and basic theme
colours, and SHALL display them without requiring a code change.

#### Scenario: Custom title and metadata
- **WHEN** the user supplies a title and metadata entries
- **THEN** the report shows them in its header

### Requirement: No telemetry and no network requests

The report and the generator SHALL NOT send telemetry, analytics or test data to
any remote service.

#### Scenario: No telemetry
- **WHEN** the report is opened and the generator runs
- **THEN** no analytics, beacon or remote logging request is made

### Requirement: Keep status understandable without colour

The report SHALL label statuses with text or icons, not only colour, and SHALL
be usable with a keyboard.

#### Scenario: Status is not colour-only
- **WHEN** the user views a failed result
- **THEN** the failure is indicated by text or an accessible label as well as colour

### Requirement: Warn about very large reports

Tolkira SHALL warn when the generated report exceeds a configurable size limit
and SHALL still produce a valid file unless the user aborts.

#### Scenario: Large report warning
- **WHEN** the generated file exceeds the configured size threshold
- **THEN** Tolkira prints a warning that names the size and the threshold

### Requirement: Show screenshot thumbnails in scenario rows

The report SHALL show a small thumbnail in a scenario row when the scenario has
an image attachment, and the full image in the expanded body.

#### Scenario: Collapsed row with a screenshot
- **WHEN** a scenario has a PNG attachment and is collapsed
- **THEN** its row shows a thumbnail in a fixed thumbnail column

#### Scenario: Expanded row
- **WHEN** the scenario is expanded
- **THEN** the full image is shown inline in the detail body

### Requirement: Reveal matching features during search

Search and status filters SHALL open a collapsed feature when it contains a
matching scenario, and SHALL show an empty state when nothing matches.

#### Scenario: Match inside a collapsed feature
- **WHEN** the user searches for a scenario in a collapsed feature
- **THEN** the feature opens and the matching scenario is visible

#### Scenario: No matches
- **WHEN** the query or filters match no scenario
- **THEN** an empty state is visible and the live region reports zero

### Requirement: Show the run environment in Details

The Details view SHALL show the producer, runtime, OS, CPU and protocol version
from the Messages meta envelope when available, plus user metadata, under the
producer-neutral heading `Run environment`.

#### Scenario: Messages meta is present

- **WHEN** the input contains a meta envelope
- **THEN** Details lists the available runtime, OS, CPU and protocol values
- **AND** user metadata is listed below them

#### Scenario: Native-only input

- **WHEN** a Playwright run provides environment metadata
- **THEN** the environment heading is `Run environment`
- **AND** the available producer, runtime, OS, CPU and protocol rows are listed
- **AND** unavailable rows are omitted
- **AND** the text `Cucumber environment` does not appear

### Requirement: Filter scenarios by tag

The default report SHALL provide a native tag `<select>` in the Report toolbar when tags exist, combining with text search and status filters and updating the visible count and empty state without changing option values or `?tag=` state. The static report SHALL omit the toolbar and filter; tagged rows stay visible. At 320 px/200 % text the control SHALL stay in the viewport without page overflow and expose the full active tag via `title` and native selected value; clearing clears `title`.

#### Scenario: Filter by one tag

- **WHEN** the user selects a tag
- **THEN** only scenarios carrying that tag remain visible
- **AND** features with no matching scenario are hidden
- **AND** the live region reports the new visible count

#### Scenario: Combine tag and status filters

- **WHEN** a tag and a status filter are active
- **THEN** a scenario is visible only when it matches both

#### Scenario: Static tag filter

- **WHEN** the static report has tagged scenarios
- **THEN** no tag filter control is rendered
- **AND** every tagged row stays visible

#### Scenario: Long active tag at 320 px and 200 % text

- **WHEN** a tag whose label is wider than the native control is selected via the control or restored from `?tag=` at 320 px and 200 % text zoom
- **THEN** the selected value and `?tag=` URL state keep the full tag, the `<select>` stays inside the viewport, and the document has no horizontal overflow
- **AND** the control's `title` attribute equals the full selected tag and its accessible name stays the `report.tag` label
- **WHEN** the selection changes to another tag, the placeholder, or is cleared by a filter reset
- **THEN** the `title` attribute tracks the current selection (empty when no tag is active) and the option list is unchanged
- **AND** keyboard use of the native `<select>` and URL restoration keep working

### Requirement: Highlight search matches

The default report SHALL visually highlight matching text in visible scenarios
when a search query is active, and SHALL clear the highlight when the query is
empty. The static report SHALL have no search query and SHALL render no
highlight.

#### Scenario: Search finds visible text

- **WHEN** the user enters a query of at least two characters
- **THEN** matching text inside visible scenarios is highlighted
- **AND** the highlight is removed when the query is cleared

#### Scenario: Browser lacks the Highlight API

- **WHEN** the browser does not support `CSS.highlights`
- **THEN** the report still filters and opens matching scenarios without
  throwing an error

#### Scenario: Static highlight

- **WHEN** the static report is opened
- **THEN** no search highlight is rendered
- **AND** no script is present to apply one

### Requirement: Copy a failure summary

The default report SHALL offer a copy action on failed scenarios that copies
the feature, scenario, URI, failed step and error message as plain text. The
static report SHALL render no copy-failure control.

#### Scenario: Copy a failed scenario

- **WHEN** the user activates "Copy failure" on a failed scenario
- **THEN** the clipboard receives a readable text summary
- **AND** the control confirms success without changing the failure content

#### Scenario: Passed scenario

- **WHEN** a scenario passed
- **THEN** no copy-failure control is rendered for it

#### Scenario: Clipboard is unavailable

- **WHEN** the clipboard API and the fallback both fail
- **THEN** the control reports failure politely and does not throw
- **AND** keyboard focus stays on the control

#### Scenario: Static copy control

- **WHEN** the static report contains a failed scenario
- **THEN** no copy-failure control is rendered
- **AND** the failure text stays visible

### Requirement: Show run duration in the header

The Report view SHALL show the total run duration in the header metadata.

#### Scenario: Duration is visible

- **WHEN** a report is rendered
- **THEN** the header shows the total run duration

### Requirement: Order results exception-first

The Report view SHALL list features and, inside each feature, scenarios with
non-passing status before passed ones. Non-passing statuses SHALL use the
existing Cucumber severity order, worst first: failed, ambiguous, undefined,
pending, skipped, unknown. Input order SHALL be preserved within equal status.

#### Scenario: Mixed statuses in one feature

- **WHEN** a feature contains failed, pending and passed scenarios in that input
  order
- **THEN** the rendered order is failed, pending, passed
- **AND** the counts and content of each scenario are unchanged

#### Scenario: Stable order within a status

- **WHEN** two features share the same worst status
- **THEN** they keep their input order relative to each other

#### Scenario: All scenarios passed

- **WHEN** every scenario passed
- **THEN** the report keeps input order
- **AND** the Details view keeps input order in every case
- **AND** the JSON summary keeps its documented URI-then-name order

### Requirement: Show a needs-attention index

When at least one executed scenario is not passed, the Report view SHALL render a compact "Needs attention" feature index above the feature list. It SHALL list one row per feature with executed non-passing scenarios, with the worst executed status, counts and up to three links, and SHALL keep the failure-reason excerpt only for features whose failed scenario is not the incident lead. It SHALL NOT render when every executed scenario passed or none executed.

#### Scenario: Index lists non-passing features

- **WHEN** a run has one failed and one pending executed feature
- **THEN** the index lists both before any passed feature
- **AND** each row shows the status as text and the failures per status

#### Scenario: Failure reason

- **WHEN** a feature's failing scenario is the incident lead
- **THEN** its index row omits the failing-step message excerpt
- **WHEN** another feature has a failed scenario with a message
- **THEN** the row shows the failing step and the first message line
- **AND** the excerpt is escaped and truncated to 120 characters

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

### Requirement: Bound the needs-attention index

The index SHALL show at most five rows directly and place up to fifteen more
behind a disclosure. Above twenty features it SHALL state how many further
features are in the list.

#### Scenario: More than five features

- **WHEN** six features need attention
- **THEN** five rows are visible and one is behind a disclosure labelled
  "Show 1 more feature"

#### Scenario: Feature rows are capped

- **WHEN** more than 20 features need attention
- **THEN** the index renders 20 feature rows
- **AND** states how many further features are listed below

### Requirement: Jump from the index to a result

Index entries SHALL be ordinary links to stable anchors on the feature and
scenario rows. Following a link SHALL expand the target and its collapsed
ancestors, move focus to the target summary, and scroll the target into view so
the scenario and its steps are visible.

#### Scenario: Link to a collapsed pending scenario

- **WHEN** the user follows a scenario link whose feature and scenario are
  collapsed
- **THEN** both open, the URL hash names the target and the browser scrolls to
  it
- **AND** no other scenario is opened

#### Scenario: Link without scripting

- **WHEN** the inline script does not run
- **THEN** the links still name an existing anchor and the report remains
  readable

#### Scenario: Keyboard use

- **WHEN** the index is reached by keyboard
- **THEN** every entry is focusable and follows the link order of the rows

### Requirement: Show the shape of each feature

The Report view SHALL show on every feature row the passed/total attempted
scenario count and a segmented proportion bar using the run's status colours.
Attempted scenarios are reported results whose status is not `skipped`; skipped
scenarios still appear in the bar and are named as text. The non-passing counts
SHALL also be named as text. A feature with no attempt SHALL state
`0 of 0 passed`; a feature with no reported result SHALL omit the proportion bar
and name no status.

#### Scenario: Mixed feature

- **WHEN** a feature has passed, failed and unexecuted scenarios
- **THEN** its row states `1 passed of 2 attempted` and names the failed count
- **AND** the bar has one segment per present reported status in the same order
  as the run bar

#### Scenario: Feature without scenarios

- **WHEN** a feature contains no scenarios
- **THEN** the report omits it from the feature list and the matrix

#### Scenario: Only unexecuted scenarios

- **WHEN** every scenario in a feature is unexecuted
- **THEN** its row states `0 of 0 passed`
- **AND** no proportion bar and no status counts are rendered
- **AND** the feature stays visible

#### Scenario: Only skipped results

- **WHEN** every reported scenario in a feature is skipped
- **THEN** its row states `0 of 0 passed` and names `1 skipped`
- **AND** the bar has a skipped segment

### Requirement: Compare features in the Details matrix

The Details view SHALL render one row per feature with the total executed scenario count, one column per status present among executed scenarios, and the duration; status columns SHALL be ordered worst first, zero counts muted, and unexecuted scenarios excluded from totals and cells. The matrix hint SHALL read `Only scenarios with results. Scroll for all status columns.` in English and `Nur Szenarien mit Ergebnissen. Für alle Statusspalten scrollen.` in German.

#### Scenario: Mixed run

- **WHEN** the run contains failed, pending and passed executed scenarios
- **THEN** the matrix has failed, pending and passed columns
- **AND** every row's cells match the executed summary counts for that feature

#### Scenario: Clean run

- **WHEN** every executed scenario passed
- **THEN** the matrix has only the passed status column

#### Scenario: Only unexecuted scenarios

- **WHEN** a feature has no executed scenarios
- **THEN** its row total is 0
- **AND** its cells are muted zeros
- **AND** no status column appears unless an executed scenario in the run has that status

#### Scenario: Narrow viewport

- **WHEN** the matrix is wider than its container
- **THEN** it scrolls inside its labelled region
- **AND** the page itself does not scroll horizontally

#### Scenario: Reported-results hint

- **WHEN** the Details matrix renders in English or German
- **THEN** the hint above it uses the exact reported-results copy for that locale
- **AND** the old English `Executed scenarios only.` text is absent
- **AND** at 320 px and 200 % text the hint stays visible, wraps and causes no horizontal overflow

### Requirement: Show source provenance only when real

When at least two input files contribute features and every feature URI
belongs to exactly one input, the Report view SHALL render a compact source
strip above the feature rows, with one card per input file that contributes at
least one feature, carrying the file name and that input's aggregates over
executed scenarios. Otherwise it SHALL render a flat list. The report SHALL NOT
infer a source from a feature URI, tag, directory or name.

#### Scenario: Two input files

- **WHEN** two files are merged into one report
- **THEN** the strip shows one card per file
- **AND** cards are ordered by worst executed status, then input order
- **AND** scenario counts and bars cover executed scenarios only

#### Scenario: All-unexecuted input

- **WHEN** an input contributes only features whose scenarios are unexecuted
- **THEN** its card shows the feature count, `0 scenarios` and status `unknown`
- **AND** the card renders no proportion bar

#### Scenario: One contributing file

- **WHEN** two files are merged but only one contributes features
- **THEN** no source strip is rendered

#### Scenario: One input file

- **WHEN** a single file contains several features
- **THEN** no source strip is rendered

#### Scenario: Shared or missing provenance

- **WHEN** a feature URI appears in two inputs, or a Messages stream has no
  file boundary
- **THEN** the report renders a flat feature list
- **AND** no source name is derived from the URI

### Requirement: Bound and adapt the source strip

The strip SHALL show at most six cards and state how many further inputs exist
above that. Below 560 px it SHALL be hidden and each feature row SHALL keep its
source badge.

#### Scenario: More than six input files

- **WHEN** more than six input files contribute features
- **THEN** the strip shows six cards
- **AND** states how many further inputs exist

#### Scenario: Narrow viewport

- **WHEN** the report is opened at 560 px or narrower
- **THEN** the source strip is hidden
- **AND** each feature row keeps its source badge

### Requirement: Keep the triage index offline and safe

The index SHALL be rendered server-side from `ReportModel` with escaped names,
SHALL add no network request, inline data store or new dependency, and SHALL
keep the existing content security policy. The static report SHALL keep the
same policy with `script-src 'none'` and no client script.

#### Scenario: Untrusted names in the index

- **WHEN** a feature or scenario name contains HTML or a script payload
- **THEN** the index shows it as text and executes nothing

#### Scenario: Self-contained file

- **WHEN** the report is opened offline
- **THEN** the index, its links and the reveal behaviour work without a server

#### Scenario: Status without colour

- **WHEN** colour is unavailable
- **THEN** every index row still names its status as text

#### Scenario: Static policy

- **WHEN** the static report is inspected
- **THEN** the index is server-rendered and escaped
- **AND** the CSP uses `script-src 'none'` with `connect-src 'none'`

### Requirement: Group executed scenario-outline examples

For Cucumber Messages input, Tolkira SHALL group pickles from the same
scenario outline under one outline section. Each examples block with at least
one rendered row SHALL become a subsection, and each rendered example SHALL
become a numbered row. Examples and blocks whose test case never started SHALL
NOT be rendered. An example whose selected test case started with zero raw
test-step results SHALL render as an unexecuted row with its original numbering
and no outcome.

#### Scenario: Two outlines in one feature

- **WHEN** the input contains the Compatibility Kit `examples-tables` feature
  with two scenario outlines
- **THEN** the report shows two outline sections
- **AND** the first outline shows examples headings for `These are passing`
  and `These are failing` with rows `#1.1`, `#1.2`, `#2.1` and `#2.2`
- **AND** the second outline shows one unnamed examples heading with rows
  `#1.1`, `#1.2` and `#1.3`
- **AND** the second outline heading keeps the unsubstituted name
  `Eating cucumbers with <friends> friends`

#### Scenario: Unexecuted rows and blocks are omitted

- **WHEN** only the second examples block of a two-block outline was executed
- **THEN** only that block is rendered, with its original numbering starting
  at `#2.1`
- **AND** the never-started block and its heading are absent
- **WHEN** only the second row of a one-block outline was executed
- **THEN** only `#1.2` is rendered and `#1.1` is absent
- **WHEN** an empty examples block precedes an executed block
- **THEN** the executed block keeps its original numbering, such as `#2.1`

#### Scenario: Started example without results

- **WHEN** an outline example's selected test case started with zero raw
  test-step results
- **THEN** its numbered row is rendered without an outcome
- **AND** its examples block heading is visible
- **WHEN** that example never started instead
- **THEN** its row and any empty examples block are absent

#### Scenario: Outline and examples metadata appear once

- **WHEN** an outline has a description and tags and its examples block has
  tags and a description
- **THEN** the outline tags are shown above the outline heading and the outline
  description below it
- **AND** the examples tags are shown above the examples heading and the
  examples description below it
- **AND** neither description nor those tags is repeated on every example row
- **AND** an examples block with an empty name renders `Examples:`

#### Scenario: Example values remain visible in the steps

- **WHEN** an example row is opened
- **THEN** its steps show the values substituted for that example
- **AND** the examples table values are not rendered as a separate table
- **AND** the substituted scenario name remains available to search, the
  copy-failure text and assistive technology without being repeated as the
  visible row heading

#### Scenario: Row tags stay filterable but not visible

- **WHEN** an outline has examples tags
- **THEN** the tags appear on the examples heading, not on every row
- **AND** the row still carries the full pickle tags for the tag filter and
  `data-tags`

#### Scenario: Outline inside a Rule still groups

- **WHEN** a scenario outline is nested inside a Rule
- **THEN** its rendered examples are grouped under the outline
- **AND** the rule name remains visible in the scenario detail metadata

#### Scenario: Untrusted outline text is escaped

- **WHEN** an outline or examples keyword, name, description or tag contains
  HTML or script text
- **THEN** it is displayed as text and no markup or script executes

### Requirement: Preserve example outcomes and navigation

Grouping SHALL change presentation only. Each executed example SHALL keep its
own outcome, duration, steps, attachments and anchor, and SHALL remain part of
the existing counts, triage membership, status matrix and JSON summary. In the
static report every example row SHALL be open and an image attachment SHALL
render inline in the open detail body with no lightbox dialog.

#### Scenario: Failed example is visible

- **WHEN** one example fails and another passes in the same examples block
- **THEN** the failed row is open by default and shows its failed step, error
  and attachments
- **AND** the passed row remains collapsed

#### Scenario: Attachments stay with their example

- **WHEN** two examples in one outline each have an image attachment
- **THEN** each row shows only its own image and attachment count
- **AND** opening an image still uses the lightbox

#### Scenario: Counts still count every example

- **WHEN** an outline with four executed examples is rendered
- **THEN** the summary, feature bar, status matrix and triage index count four
  scenarios, not one outline
- **AND** the JSON summary counts are unchanged because they are computed from
  envelopes

#### Scenario: Triage identifies the example

- **WHEN** two failing examples share the same pickle name
- **THEN** each triage label includes its example number
- **AND** when the examples block has a name, the label includes that name
- **AND** each triage link opens the correct grouped example row

#### Scenario: Copy failure keeps the scenario identity

- **WHEN** the user copies a failure from a grouped example
- **THEN** the copied text contains the substituted scenario name, the example
  number and the examples block name when present
- **AND** it still contains the feature, URI, failed step and error message

#### Scenario: Anchor opens the grouped example

- **WHEN** the user opens a `#scenario-...` link for an example row
- **THEN** the feature, outline and examples ancestors are revealed
- **AND** the example row is focused and scrolled into view

#### Scenario: Retry keeps one row per example

- **WHEN** an example was retried
- **THEN** the report shows one row with the latest attempt
- **AND** it does not render duplicate `#1.1` headings

#### Scenario: Static passed example

- **WHEN** one example fails and another passes in the same examples block in
  the static report
- **THEN** both example rows are open
- **AND** the passed row shows its outcome without a click

#### Scenario: Static image

- **WHEN** the static report contains an example image
- **THEN** the image renders inline in the open example body
- **AND** no lightbox dialog or image button is rendered

### Requirement: Keep search and filters row-based

Search and filters SHALL operate on example rows. Outline and examples names
and tags SHALL be searchable, and headings with no visible row SHALL be hidden.

#### Scenario: Search finds an example by outline or examples name

- **WHEN** the user searches for the unsubstituted outline name or an examples
  block name
- **THEN** the matching example rows are visible and their outline and examples
  headings are visible
- **AND** non-matching example rows are hidden
- **AND** an outline or examples heading with no visible row is hidden

#### Scenario: Examples table values are not indexed

- **WHEN** the user searches for a value that appears only in the examples
  table and not in a substituted step
- **THEN** no example row matches solely because of the table value

#### Scenario: Status and tag filters keep grouping

- **WHEN** the user selects the `@failing` examples tag
- **THEN** the failing examples block and its outline heading remain visible
- **AND** the passing examples block is hidden
- **WHEN** the user selects the `@passing` examples tag
- **THEN** the reverse happens
- **AND** example numbering stays stable after filtering

#### Scenario: Search cap still applies

- **WHEN** a search matches more than 20 example rows
- **THEN** at most 20 rows are opened
- **AND** the visible note reports how many matches were expanded
- **AND** no empty outline or examples heading is left behind

### Requirement: Fall back to flat rendering without outline metadata

Tolkira SHALL keep the current flat scenario rendering when the input cannot
provide outline and examples structure.

#### Scenario: Legacy JSON stays flat

- **WHEN** the input is legacy Cucumber JSON with expanded outline examples
- **THEN** each example remains a normal scenario row
- **AND** Tolkira does not invent an outline or examples grouping

#### Scenario: Unlinked pickle falls back

- **WHEN** a Messages pickle cannot be linked to an outline and examples row
- **THEN** it is rendered as a normal scenario row
- **AND** the report still renders without an error

#### Scenario: Executed outline without examples falls back

- **WHEN** a Messages scenario outline has no examples but has an executed test
  case
- **THEN** it is rendered as a normal flat scenario row
- **AND** the report documents this deliberate difference from the official
  formatter

#### Scenario: Non-outline scenario is unchanged

- **WHEN** the input contains an ordinary scenario
- **THEN** it keeps its current heading, steps, status and anchor

### Requirement: Separate per-scenario hooks from steps

Tolkira SHALL render per-scenario hooks separately from steps. The scenario
subtitle SHALL count steps and hooks independently, and the report's step counts
SHALL NOT include hooks.

#### Scenario: Passed hooks do not inflate the step count

- **WHEN** a scenario has one step and two passed hooks
- **THEN** the scenario subtitle states one step and two hooks
- **AND** the step count for the run excludes both hooks

#### Scenario: Non-passing hooks keep their place among steps

- **WHEN** a scenario has before, step and after hooks
- **THEN** non-passing hooks render inline in their test-case order among the steps
- **AND** the ordinary steps keep their order
- **AND** a failed before hook is visible before the step it affected

### Requirement: Show hook identity and outcome

Each per-scenario hook SHALL show its type, name when available, status,
duration, error message and attachments. A named hook SHALL be labelled with
its type and name, such as `Before: name`.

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
- **AND** the triage reason and copied failure can use the failed hook when no
  step failed

#### Scenario: Hook attachment

- **WHEN** a hook has an image or text attachment
- **THEN** the attachment is rendered with that hook
- **AND** it is not duplicated on another hook or in the run attachments

#### Scenario: Durations include hook time

- **WHEN** a scenario has hooks and steps
- **THEN** its duration includes both
- **AND** the feature and run durations include the hook time

### Requirement: Collapse passed hooks

In the default report, passed per-scenario hooks SHALL be collapsed behind a
disclosure labelled with the number of hooks. Failed and other non-passing hooks
SHALL remain inline. The static report SHALL open the passed-hooks disclosure
with every other `<details>`.

#### Scenario: Passed hooks are collapsed

- **WHEN** a scenario has two passed hooks and no failed hook
- **THEN** the scenario shows one `2 hooks` disclosure
- **AND** the hook rows are hidden until the disclosure is opened

#### Scenario: Non-passing hooks stay visible

- **WHEN** a scenario has one passed and one failed hook
- **THEN** the failed hook is visible inline
- **AND** the passed hook remains behind the hooks disclosure

#### Scenario: Skipped hooks are kept

- **WHEN** a hook is skipped
- **THEN** it remains visible inline because it explains the skipped result
- **AND** this deliberate difference from the official step filter is
  documented

#### Scenario: Static passed hooks

- **WHEN** the static report contains a passed-hook group
- **THEN** the group's `<details>` carries `open`
- **AND** the hook rows are visible without a click

### Requirement: Show test-run hooks

Tolkira SHALL render test-run hooks in a separate Hooks section below the
feature list. Each row SHALL show the hook name when present, otherwise
BeforeAll/AfterAll, plus status, duration, error message and attachments. The
section SHALL be omitted when the run has no test-run hooks.

#### Scenario: BeforeAll and AfterAll

- **WHEN** the input contains a BeforeAll and an AfterAll hook
- **THEN** the Hooks section lists both with their status and duration
- **AND** a named run hook shows its name
- **AND** a failed test-run hook shows its error and attachments

#### Scenario: No test-run hooks

- **WHEN** the input has only per-scenario hooks
- **THEN** no test-run Hooks section is rendered
- **AND** the scenario hook groups are unchanged
- **AND** this omission is a documented deliberate difference from the
  official empty Hooks section

#### Scenario: Missing hook metadata

- **WHEN** a test-run hook start or finish has no matching Hook envelope
- **THEN** the row falls back to the hook type or a generic hook label
- **AND** the report still renders without an error

#### Scenario: Run-hook attachments are counted once

- **WHEN** a test-run hook has an attachment
- **THEN** the attachment is rendered in the Hooks section
- **AND** it is not repeated in the run attachments list
- **AND** the attachment totals count it once

### Requirement: Keep hook data searchable and safe

Hook names and error messages SHALL be searchable with their scenario. All hook
names, type labels, messages and attachment names SHALL be escaped, and the
report SHALL remain a single offline file with no new network request.

#### Scenario: Search finds a hook name

- **WHEN** the user searches for a hook name or a hook error
- **THEN** the matching scenario is visible and opened
- **AND** a matching passed-hook group opens so the hook row is visible
- **AND** the 20-match expansion cap still applies

#### Scenario: Untrusted hook text

- **WHEN** a hook name, type label or message contains HTML or script text
- **THEN** it is displayed as text and no markup or script executes

#### Scenario: Keyboard and no-JS

- **WHEN** the report is used by keyboard or without JavaScript
- **THEN** the hooks disclosure is operable and the run-hook rows remain
  readable
- **AND** no external asset or request is introduced

### Requirement: Preserve the summary and fallback contracts

The JSON summary SHALL use schema version 2. Hooks remain `steps` entries with
`keyword: "Hook"` and an optional name. Each scenario SHALL carry `executed`;
unexecuted scenarios SHALL have `executed: false`, `status: "unknown"` and
SHALL NOT count in `counts.scenarios`. A failed test-run hook SHALL make the
summary `failed`.

#### Scenario: Summary stays version 1

- **WHEN** a version-1 consumer reads the summary
- **THEN** it must check `schemaVersion` and reject version 2 instead of
  silently misreading the executed-only counts
- **AND** the hook entry shape itself keeps `keyword: "Hook"` and an optional
  name

#### Scenario: Hook entry shape is retained

- **WHEN** a version-2 Messages run with hooks is summarised
- **THEN** hook entries keep `keyword: "Hook"` and a named hook carries its name
- **AND** the HTML report still separates hooks from steps

#### Scenario: Summary is version 2

- **WHEN** a Messages run is summarised
- **THEN** `schemaVersion` is 2
- **AND** an executed scenario carries `executed: true`

#### Scenario: Unexecuted summary entry

- **WHEN** a scenario's selected test case started with zero raw test-step
  results
- **THEN** its summary entry has `executed: false` and `status: "unknown"`
- **AND** `counts.scenarios.total` excludes it and may be less than
  `scenarios.length`
- **AND** the overall summary `status` ignores it

#### Scenario: Failed run hook fails the summary

- **WHEN** a BeforeAll or AfterAll hook fails after otherwise passing scenarios
- **THEN** the JSON summary status is failed
- **AND** CI can detect the failure from the documented interface

#### Scenario: Two step totals are labelled

- **WHEN** the Details view shows the model step count and the embedded summary
- **THEN** the HTML count is labelled as excluding hooks
- **AND** the summary count is labelled as including hook entries
- **AND** a Hooks count is shown separately

#### Scenario: Legacy hooks

- **WHEN** the input is legacy Cucumber JSON with before/after hooks
- **THEN** the hooks render as per-scenario hook rows with status, duration,
  error and attachments
- **AND** no test-run Hooks section is invented
- **AND** the compatibility shim still returns the summary

#### Scenario: JUnit without hooks

- **WHEN** the input is JUnit XML
- **THEN** no hook rows or Hooks section are rendered

### Requirement: Show undefined-step snippets

For Cucumber Messages input, an undefined step SHALL show the lead "No step
definition found." and SHALL render every available suggestion snippet as
escaped code. The lead is shown even when no suggestion envelope exists; the
snippet sentence and code blocks are added only when snippets are present.

#### Scenario: One suggestion

- **WHEN** an undefined step has one suggestion
- **THEN** the step shows "No step definition found. Implement with the
  snippet(s) below:"
- **AND** the snippet code is shown in a code block

#### Scenario: Multiple suggestions

- **WHEN** an undefined step has more than one suggestion
- **THEN** every snippet is shown
- **AND** each snippet keeps its language label when present

#### Scenario: No suggestion envelope

- **WHEN** an undefined step has no suggestion envelope
- **THEN** the step shows "No step definition found."
- **AND** no snippet sentence or empty code block is rendered

#### Scenario: Legacy undefined step

- **WHEN** the input is legacy Cucumber JSON with an undefined step
- **THEN** the status is shown without snippets
- **AND** the report does not invent a definition

### Requirement: Show ambiguous-step definitions

For Cucumber Messages input, an ambiguous step SHALL show "Multiple matching
step definitions found:" and the matching patterns with their source
references. The lead is shown even when no definition metadata exists; the
pattern list is added only when definitions are present.

#### Scenario: Multiple matching definitions

- **WHEN** an ambiguous step matches two step definitions
- **THEN** both patterns are shown
- **AND** each pattern names its source file and line when available

#### Scenario: No matching definition metadata

- **WHEN** an ambiguous step has no step-definition envelopes
- **THEN** the step shows "Multiple matching step definitions found:"
- **AND** no empty definition list is rendered

#### Scenario: Legacy ambiguous step

- **WHEN** the input is legacy Cucumber JSON with an ambiguous step
- **THEN** the status is shown without patterns
- **AND** the report does not invent definitions

### Requirement: Open non-passed results by default

The default report SHALL open features and executed scenarios whose status is
not `passed` by default, including undefined, ambiguous, pending, skipped and
unknown results. A feature whose scenarios are all unexecuted SHALL open by
default, while its unexecuted rows SHALL remain collapsed and show no outcome.
The search auto-open cap SHALL remain in force. The static report SHALL open
every feature and every scenario, including passed and unexecuted rows; the
search auto-open cap does not apply because there is no search.

#### Scenario: Undefined scenario

- **WHEN** a feature contains an undefined scenario
- **THEN** the feature and the undefined scenario are open
- **AND** its diagnostic is visible without a click

#### Scenario: Pending and skipped scenarios

- **WHEN** a feature contains pending or skipped scenarios
- **THEN** those scenarios are open by default
- **AND** passed scenarios remain collapsed

#### Scenario: Unexecuted scenario

- **WHEN** a scenario has no raw test-step result
- **THEN** its row stays collapsed and shows no status label
- **AND** when every scenario in its feature is unexecuted, the feature opens

#### Scenario: Search cap

- **WHEN** a search matches more than 20 scenarios
- **THEN** at most 20 newly matched scenarios are opened by the search
- **AND** the existing "20 of N" note is shown only when 20 new rows were opened

#### Scenario: Static all rows open

- **WHEN** the static report contains a passed scenario and an unexecuted
  scenario
- **THEN** both scenario `<details>` elements carry `open`
- **AND** the unexecuted row still shows no outcome

### Requirement: Keep diagnostics safe and searchable

Snippets, patterns and source references SHALL be escaped, SHALL not execute
markup, and SHALL remain part of the single offline file. Source references
SHALL use the report-relative URI form. The step text and diagnostic text SHALL
be searchable.

#### Scenario: Untrusted snippet

- **WHEN** a suggestion snippet contains HTML or script text
- **THEN** it is displayed as code and no markup executes

#### Scenario: Search finds an undefined step

- **WHEN** the user searches for text in an undefined step or its diagnostic
- **THEN** the matching scenario is visible and open

#### Scenario: No network

- **WHEN** the report is opened offline
- **THEN** diagnostics render without an external request

### Requirement: Preserve counts and summary

Diagnostics SHALL not change scenario, step or attachment counts, executed
filtering, triage membership or the JSON summary schema version.

#### Scenario: Counts unchanged

- **WHEN** a report with undefined and ambiguous steps is rendered
- **THEN** its scenario counts match the summary scenario counts, using
  executed scenarios only
- **AND** the summary remains version 2
- **AND** undefined suggestions and ambiguous definitions are also exposed as
  optional summary-step fields, without changing the schema version

#### Scenario: JUnit without diagnostics

- **WHEN** the input is JUnit XML
- **THEN** no undefined or ambiguous diagnostics are rendered

### Requirement: Show feature and rule tags

The report SHALL render feature tags once in the feature header and rule tags
once in the rule section. Scenario rows SHALL display only their own scenario
tags; inherited feature, rule and examples tags SHALL remain available to the
tag filter and search but SHALL NOT be repeated on every row.

#### Scenario: Feature tags

- **WHEN** a feature has tags
- **THEN** the tags appear once in the feature header
- **AND** they remain available to the tag filter

#### Scenario: Rule tags

- **WHEN** a rule has tags
- **THEN** the tags appear once on the rule section
- **AND** scenarios under the rule do not repeat them

### Requirement: Render rule sections

For Cucumber Messages input, scenarios and outlines SHALL render under their
Gherkin rule with the rule keyword, name, description and tags. Features
without rules SHALL keep their current layout.

#### Scenario: Rule with scenarios

- **WHEN** a feature contains a rule with two scenarios
- **THEN** the rule heading, description and tags render once
- **AND** both scenarios render under the rule

#### Scenario: Rule with an outline

- **WHEN** a rule contains a scenario outline
- **THEN** the outline and its examples render inside the rule section

#### Scenario: Mixed feature-level and rule scenarios

- **WHEN** a feature has a scenario before a rule and a scenario inside it
- **THEN** feature-level and rule blocks are ordered by severity, then input
- **AND** scenarios do not move across rule boundaries

#### Scenario: Filtered rule

- **WHEN** a search, status or tag filter hides every scenario in a rule
- **THEN** the rule section is hidden
- **AND** a rule with a visible scenario keeps its heading and tags

#### Scenario: Rule tags in search

- **WHEN** the user searches for a rule name or tag
- **THEN** the matching scenarios remain visible
- **AND** the rule section is visible

### Requirement: Render background headings and descriptions

The report SHALL show the background keyword, name and description for
features and rules when the name or description is non-empty. Background steps
SHALL remain in their existing scenario step lists and SHALL NOT be duplicated
as a second step list. Synthetic backgrounds created by legacy normalisation
SHALL NOT be rendered.

#### Scenario: Feature background

- **WHEN** a feature has a background with a description
- **THEN** the background heading and description render once
- **AND** the scenario steps are unchanged

#### Scenario: Rule background

- **WHEN** a rule has a background
- **THEN** its heading and description render inside the rule section

### Requirement: Preserve counts, search and summary

Grouping by rule SHALL change presentation only. Counts, triage and the matrix
SHALL use executed scenarios; search and tag filtering SHALL use all rows.
Unexecuted rows stay visible and searchable but SHALL NOT count, except that the
failed-only preset's `unexecuted` sentinel MAY hide them. Search SHALL index
rule/background names and descriptions; a matching rule keeps its descendants
visible.

#### Scenario: Counts unchanged

- **WHEN** a feature with rules is rendered
- **THEN** scenario and step counts match the summary
- **AND** every executed scenario remains in the triage and status matrix
- **AND** unexecuted scenarios are absent from both
- **AND** the summary remains version 2

#### Scenario: Legacy fallback

- **WHEN** the input is legacy Cucumber JSON
- **THEN** no rule or background structure is invented
- **AND** feature and scenario tags remain best effort

### Requirement: Keep structure safe and accessible

Rule/background names, descriptions and tags SHALL be escaped, the report SHALL
remain one offline file, and the structure SHALL be readable without
JavaScript.

#### Scenario: Untrusted rule text

- **WHEN** a rule or background name, description or tag contains HTML
- **THEN** it is displayed as text and no script executes

#### Scenario: No-JS

- **WHEN** the report is opened without JavaScript
- **THEN** rule and background headings remain visible
- **AND** no external request is introduced

### Requirement: Mark executed and unexecuted scenarios

The model SHALL expose `executed` on every scenario row. A scenario is executed
when the runner reported a result: its selected test case has at least one raw
test-step result, including a hook result, or it was reported as skipped without
raw step results. Otherwise it is unexecuted and renders without an outcome. The
selected case is the latest started attempt; never-started pickles do not
produce a row.

#### Scenario: Scenario with no step results

- **WHEN** the selected test case for a scenario started with zero raw test-step
  results and was not reported as skipped
- **THEN** the row exists with `executed: false` and `status: "unknown"`
- **AND** the report shows it without an outcome
- **AND** it is not counted as passed, failed, skipped or unknown
- **AND** it is not listed in "Needs attention"

#### Scenario: Started but unfinished

- **WHEN** a test case started but has no finished step and no finish envelope
- **THEN** the scenario is rendered as unexecuted
- **AND** the row is not dropped

#### Scenario: Hook-only result is executed

- **WHEN** the selected test case produced a hook result and no pickle-step
  result
- **THEN** the scenario has `executed: true`
- **AND** its status comes from the worst raw test-step result, including the
  hook

#### Scenario: Reported skip

- **WHEN** a skipped scenario produced no raw step result
- **THEN** it has `executed: true` and `status: "skipped"`
- **AND** it stays visible with the skipped outcome

#### Scenario: Never-started pickle is pruned

- **WHEN** a pickle or outline example has no started test case
- **THEN** no scenario row is created for it
- **AND** counts and the summary do not include it

#### Scenario: Retry selection uses the latest attempt

- **WHEN** an earlier attempt has results and the latest started attempt has no
  results and was not reported as skipped
- **THEN** the latest attempt is selected
- **AND** the earlier retried attempt is ignored
- **AND** the scenario is unexecuted

### Requirement: Handle empty features and runs

A feature's status SHALL be the worst status among reported results, or
`unknown` when none was reported. Its unexecuted rows stay visible without an
outcome unless the failed-only preset is active. The header SHALL show the
attempted passed/total count. When results exist but none is an attempt, it
SHALL show `No scenarios attempted` and keep the status counts. An empty run
SHALL show `0 / 0` and `0%` and SHALL render no "Needs attention" index. In the
static report every unexecuted row SHALL be open and show no outcome.

#### Scenario: All-unexecuted feature

- **WHEN** every scenario in a feature is unexecuted
- **THEN** the feature status is `unknown`
- **AND** the feature is visible and open by default
- **AND** its rows are collapsed and show no outcome

#### Scenario: Mixed executed and unexecuted feature

- **WHEN** a feature has one passed reported scenario and one unexecuted
  scenario
- **THEN** the feature status is `passed`
- **AND** its passed/attempted count and bar cover only the reported scenario

#### Scenario: Empty run

- **WHEN** the input contains a feature with a blank scenario and no results
- **THEN** the header shows `0 / 0` and `0%`
- **AND** the feature and the blank row remain visible without an outcome
- **AND** no "Needs attention" index is rendered

#### Scenario: No scenario rows at all

- **WHEN** the input contains no scenario rows
- **THEN** the header shows `0 / 0`
- **AND** the existing "No scenarios in this report." empty state remains

#### Scenario: Only skipped results

- **WHEN** every reported scenario is skipped
- **THEN** the header shows `No scenarios attempted`
- **AND** the status counts remain visible

#### Scenario: Preset active

- **WHEN** the failed-only preset is active
- **THEN** unexecuted rows are hidden
- **AND** the feature status and header counts are unchanged

#### Scenario: Static unexecuted rows

- **WHEN** a static report contains an all-unexecuted feature
- **THEN** the feature and its rows are open
- **AND** the rows show no outcome

### Requirement: Count only executed scenarios on every count surface

Scenario counts and outcome aggregates SHALL use executed scenarios only on the
header, feature row and bar, triage index, source strip and Details matrix.
Unexecuted rows SHALL remain visible and searchable but SHALL NOT contribute to
counts, percentages, bars, triage membership or matrix cells, except that the
failed-only preset's `unexecuted` sentinel MAY hide them while the preset chip
state is active.

#### Scenario: Mixed run

- **WHEN** a run contains executed and unexecuted scenarios
- **THEN** the header, feature rows, triage, source strip and matrix include
  only executed scenarios
- **AND** the unexecuted rows remain visible and searchable unless the
  failed-only preset is active

#### Scenario: Header count

- **WHEN** a run has two executed scenarios and one is passed
- **THEN** the header shows `1 / 2` and `50 %`
- **AND** the status pills and status bar count only the two executed scenarios

#### Scenario: Feature bar

- **WHEN** a feature has one passed, one failed and one unexecuted scenario
- **THEN** the feature row states one of two passed and the failed count
- **AND** the bar has segments for passed and failed only

#### Scenario: Triage

- **WHEN** a run has a failed executed scenario and an unexecuted scenario
- **THEN** the triage index counts one of one executed scenario and links only
  the failed scenario
- **AND** the unexecuted row is absent from the index

#### Scenario: Source strip

- **WHEN** two input files contribute features and one scenario is unexecuted
- **THEN** each source card's scenario count, status and bar cover executed
  scenarios only
- **AND** a source that contributes only unexecuted features shows its feature
  count, `0 scenarios`, status `unknown` and no bar

#### Scenario: Details matrix

- **WHEN** a feature has one passed and one unexecuted scenario
- **THEN** its matrix row total is 1
- **AND** only the passed column is incremented for that row
- **AND** an all-unexecuted feature shows total 0 and muted zero cells

#### Scenario: Search

- **WHEN** the user searches for the name, source or tag of an unexecuted
  scenario and the failed-only preset is not active
- **THEN** the row remains visible
- **AND** it still shows no outcome

### Requirement: Summary schema version 2

The JSON summary SHALL set `schemaVersion` to 2 and add `executed` to each
scenario. A reported skip SHALL have `executed: true` and `status: "skipped"`
and SHALL be counted. An unexecuted scenario SHALL keep `status: "unknown"` and
`executed: false` and SHALL NOT be counted, so `counts.scenarios.total` MAY be
less than `scenarios.length`. The overall `status` SHALL use executed scenarios
and test-run hooks only. `counts.steps` and attachment counts keep their
meaning.

#### Scenario: Summary marks unexecuted

- **WHEN** a run contains an unexecuted scenario
- **THEN** its summary entry has `executed: false` and `status: "unknown"`
- **AND** `counts.scenarios.total` excludes it and is less than
  `scenarios.length`
- **AND** `schemaVersion` is 2

#### Scenario: Reported skip

- **WHEN** a skipped scenario produced no raw step result
- **THEN** its summary entry has `executed: true` and `status: "skipped"`
- **AND** `counts.scenarios.total` and `counts.scenarios.skipped` include it

#### Scenario: Executed scenario

- **WHEN** a scenario has at least one raw test-step result
- **THEN** its summary entry has `executed: true`
- **AND** it is counted as before

#### Scenario: Overall status ignores unexecuted

- **WHEN** a run has one passed executed scenario and one unexecuted scenario
- **THEN** the summary `status` is `passed`
- **AND** `counts.scenarios` reports one passed scenario

#### Scenario: Hook-only result is counted

- **WHEN** a scenario has a hook result and no pickle-step result
- **THEN** it has `executed: true`
- **AND** it is counted with the hook result's status

#### Scenario: Only unexecuted run

- **WHEN** every scenario in the run is unexecuted
- **THEN** the overall summary `status` is `unknown`
- **AND** `counts.scenarios.total` is 0
- **AND** every entry keeps `executed: false`

#### Scenario: Steps and attachments unchanged

- **WHEN** a run mixes an executed scenario with steps and attachments and an
  unexecuted scenario
- **THEN** `counts.steps` and the attachment counts cover the executed content
  only
- **AND** the unexecuted entry has no steps

#### Scenario: Never-started pickle is omitted

- **WHEN** a pickle never started
- **THEN** it has no `scenarios` entry and no count

### Requirement: Publish the version-2 migration contract

The documentation SHALL describe the version-2 summary contract: unexecuted
scenarios keep `status: "unknown"` and `executed: false`,
`counts.scenarios.total` may be less than `scenarios.length`, and agents SHALL
filter on `executed`. The version-1 tests and docs listed below SHALL be
updated.

#### Scenario: Agent guidance

- **WHEN** an agent reads `docs/AGENT-INTERFACE.md`
- **THEN** the examples show `schemaVersion: 2` and an `executed` field
- **AND** the field contract says to filter on `executed`

#### Scenario: Count relationship is documented

- **WHEN** the migration section is read
- **THEN** it states that `counts.scenarios.total` can be smaller than
  `scenarios.length`
- **AND** it states that an unexecuted scenario has `status: "unknown"` and
  `executed: false`

#### Scenario: No stale version-1 contract

- **WHEN** `test/cli`, `test/compat`, `test/render`, `test/summary`,
  `test/model`, `docs/AGENT-INTERFACE.md`, `docs/ARCHITECTURE.md` and
  `docs/CUCUMBER-COMPATIBILITY.md` are searched after the change
- **THEN** no assertion expects `schemaVersion` 1
- **AND** no documentation calls the summary version 1

### Requirement: Fallbacks and safety

Legacy JSON and JUnit SHALL use the same executed detection on normalized
results. A legacy scenario with no executable steps or hooks SHALL be
unexecuted and uncounted, while a legacy step without a result SHALL remain
executed. No outcome SHALL be invented for an unexecuted row; names SHALL stay
escaped and the report SHALL stay offline.

#### Scenario: Legacy zero-step row

- **WHEN** legacy JSON has a scenario with no steps and no hooks
- **THEN** it renders without an outcome
- **AND** the model and summary mark it `executed: false`
- **AND** the scenario totals drop by one compared with version 1

#### Scenario: Legacy step without a result

- **WHEN** legacy JSON has a scenario with a step but no result status
- **THEN** normalization still emits an unknown step result
- **AND** the scenario remains executed and counted

#### Scenario: Legacy attachments

- **WHEN** legacy JSON has step attachments
- **THEN** they still render inline and count once
- **AND** execution detection does not change their totals

#### Scenario: Legacy unexecuted row

- **WHEN** legacy JSON has a scenario without a usable result
- **THEN** it renders without an outcome
- **AND** no new status is invented

#### Scenario: JUnit

- **WHEN** the input is JUnit XML
- **THEN** execution detection follows the parsed test case
- **AND** no network request is made

### Requirement: Show CI metadata from Messages

When `meta.ci` is present, the report SHALL show CI name/link and git revision, branch and tag when available. Only a `safeCiUrl`-approved absolute `http:`/`https:` URL with no username/password and no raw control or line-break characters MAY become a link or URL label; rejected URLs SHALL NOT appear in `href` or link text. Linking the URL without a name, `ci.name` with a safe URL, commit links and escaping stay as today.

#### Scenario: CI job and git revision

- **WHEN** `meta.ci` has a name, safe http(s) URL and git revision
- **THEN** the header and Details show the CI name as a link
- **AND** the short revision is visible and branch and tag are shown when present

#### Scenario: Commit link

- **WHEN** `meta.ci.git.remote` is a safe GitHub https, ssh or scp-like remote and a revision exists
- **THEN** the 7-character revision links to the commit with the full revision as title
- **AND** other remotes or schemes render the revision as plain text

#### Scenario: CI URL without a name

- **WHEN** `meta.ci` has a safe http(s) URL and no name
- **THEN** the header and Details show the normalized URL as the link label

#### Scenario: Partial metadata

- **WHEN** `meta.ci` has no URL or no git fields
- **THEN** only the available safe fields render and no empty link or placeholder appears

#### Scenario: Legacy/JUnit

- **WHEN** the input is legacy JSON or JUnit
- **THEN** no CI metadata is invented

#### Scenario: Credentialed CI URL is neither linked nor shown

- **WHEN** `meta.ci` has `name: "BuildBot"` and `url: "https://user:pass@ci.example.com/run/1"` (or `"http://user@ci.example.com/run/1"`)
- **THEN** the header and Details show plain escaped `BuildBot` with no anchor for that CI name and no `href` containing `ci.example.com` or credentials
- **AND** neither `user:pass` nor the rejected URL appears as visible link text

#### Scenario: Non-http or control-bearing CI URL with no name renders no URL link

- **WHEN** `meta.ci` has no `name` and `url` is `javascript:alert(1)`, `ftp://ci.example/x` or `https://ci.example.com/run\n2`
- **THEN** neither the header nor Details creates an anchor for the CI URL or shows the rejected URL text
- **AND** safe `revision`, `branch` and `tag` rows still render when present
- **AND** when only an unsafe URL is present with no other safe CI field, no CI name row or placeholder is rendered

#### Scenario: HTML CI link matches details summary safeCiUrl

- **WHEN** a Messages input is rendered as HTML and summarized with `details: true`
- **THEN** for every accepted URL the HTML `href` equals `environment.ci.url` (normalized `url.href`)
- **AND** whenever `environment.ci.url` is omitted because the URL is unsafe, HTML also creates no CI URL link

### Requirement: Improve attachment naming

Attachment names SHALL use the Cucumber file name when present, otherwise a
deterministic `attachment.<extension>` fallback across all inputs. Media types
SHALL be normalised and checked against the renderer allowlist; known
parameterised media types strip parameters and keep their extension, while
unknown, XML, XHTML or comma-joined types become `application/octet-stream`
before any name or data URI is built.

#### Scenario: Named attachment

- **WHEN** an attachment has a file name
- **THEN** that name is used unchanged and escaped

#### Scenario: Unnamed attachment

- **WHEN** an attachment has no file name and a known media type
- **THEN** the name is `attachment.<extension>`
- **AND** the same input produces the same name

#### Scenario: Path-like name

- **WHEN** a file name contains path separators or traversal text
- **THEN** it is shown as text, not used as a filesystem path

#### Scenario: Unknown or forged media type

- **WHEN** an attachment declares `application/vnd.acme.widget`,
  `application/xhtml+xml`, `application/xml` or a comma-joined type
- **THEN** its media type is `application/octet-stream`
- **AND** its name is `attachment.bin` when unnamed
- **AND** the raw value never appears in a data URI

### Requirement: Render JSON and URI-list attachments

`application/json` attachments (including media-type parameters) SHALL be
pretty-printed and escaped; invalid JSON SHALL fall back to escaped raw text.
Only http(s) `text/uri-list` entries become links; other schemes remain text.
The report SHALL make no request when opened.

#### Scenario: Unknown media type

- **WHEN** an unnamed attachment has an unknown media type
- **THEN** its name is `attachment.bin`
- **AND** its media type is `application/octet-stream`
- **AND** the name is deterministic

#### Scenario: Parameterised media type

- **WHEN** an unnamed attachment is `application/json; charset=utf-8`
- **THEN** its name is `attachment.json`

#### Scenario: JSON attachment

- **WHEN** an attachment is `application/json`
- **THEN** the body is pretty-printed in a code block
- **AND** HTML inside the JSON is escaped

#### Scenario: Malformed JSON

- **WHEN** a JSON attachment cannot be parsed
- **THEN** its raw text is shown escaped
- **AND** the report still renders

#### Scenario: URI list

- **WHEN** an attachment is `text/uri-list`
- **THEN** http(s) URIs render as links with `rel="noopener noreferrer"`
- **AND** all other schemes render as escaped text
- **AND** the report itself makes no request

### Requirement: Render Cucumber ANSI logs safely

`text/x.cucumber.log+plain` attachments SHALL render SGR colours (including
256/truecolour) with a copy action. Non-SGR control sequences SHALL be stripped
or escaped, and large logs SHALL fall back to escaped text above 256 KB.

#### Scenario: ANSI log

- **WHEN** a log attachment contains SGR colour codes
- **THEN** the text renders with colours
- **AND** the raw escape sequences are not shown as markup
- **AND** a copy action copies the readable text

#### Scenario: Unsafe URI or CI URL

- **WHEN** a URI-list entry or CI URL uses a non-http(s) scheme
- **THEN** it renders as escaped text, not a link
- **AND** mixed case and leading whitespace are handled safely

#### Scenario: Large log

- **WHEN** an ANSI log exceeds 262,144 UTF-8 bytes
- **THEN** it renders as escaped text without colour parsing
- **AND** the report still renders

#### Scenario: Malicious control sequence

- **WHEN** a log contains non-SGR control sequences or HTML
- **THEN** they are stripped or escaped
- **AND** no script runs

#### Scenario: Escape sequences in messages

- **WHEN** a step, hook, run-hook or summary message contains OSC-8, OSC-52,
  DCS, APC, CSI or two-byte escape sequences
- **THEN** the sequences are removed before the text reaches HTML, the JSON
  summary or the clipboard
- **AND** the visible message text is preserved

### Requirement: Keep the offline and count contracts

CI metadata and attachment polish SHALL NOT change scenario/attachment counts, summary schema version or the no-network baseline; HTML step counts exclude hooks. Without `--details` CI metadata stays HTML-only with no summary CI field; with `--details` the summary MAY add the additive sanitized `environment.ci` subset defined in `cli-api` (no remote/buildNumber), while schema stays 2 and old readers ignore it.

#### Scenario: Counts unchanged

- **WHEN** a report with CI metadata and polished attachments is rendered
- **THEN** scenario/attachment counts match the summary baseline
- **AND** HTML step counts keep excluding hooks
- **AND** the summary schema version is 2

#### Scenario: CI metadata is HTML-only

- **WHEN** a Messages report with `meta.ci` is summarised with `--json` and
  without `--details`
- **THEN** no CI field appears in the summary
- **AND** `schemaVersion` stays 2

#### Scenario: Detail opt-in CI metadata

- **WHEN** the same report is summarised with `--json --details`
- **THEN** the additive `environment.ci` subset may appear
- **AND** unsafe URLs, remote credentials and buildNumber are omitted
- **AND** the summary schema stays 2

#### Scenario: Offline

- **WHEN** the report is opened offline
- **THEN** CI metadata, JSON, URI lists and ANSI logs render without an
  external request

### Requirement: Render safe GFM descriptions

The report SHALL render feature, rule, background, scenario and examples
descriptions as a safe GFM subset inside a block container: headings, emphasis,
code, links, lists, tables and blockquotes. Description heading level 1 SHALL
render as `h3` and levels 2-6 as `h4`. Raw HTML SHALL NOT be rendered and
images SHALL be omitted without becoming links.

#### Scenario: Markdown description

- **WHEN** a description contains a heading, list, table or blockquote
- **THEN** the formatted structure renders
- **AND** the underlying text is escaped where Markdown does not format it

#### Scenario: Raw HTML in Markdown

- **WHEN** a description contains a script or an HTML tag
- **THEN** it is shown as text or omitted
- **AND** no markup or script executes

#### Scenario: Links and images

- **WHEN** a description contains a link or image
- **THEN** only http(s)/mailto links become anchors with
  `rel="noopener noreferrer nofollow"`
- **AND** images render as alt text only, including reference and linked images
- **AND** the report makes no network request

#### Scenario: Legacy and JUnit descriptions

- **WHEN** legacy JSON or JUnit supplies a description
- **THEN** the same safe Markdown rendering applies
- **AND** JUnit uses its non-standard `description` attributes on `<testsuite>`
  and `<testcase>` as a best-effort feature and scenario description
- **AND** no external asset is loaded

### Requirement: Support tag-expression search

The search box SHALL accept the official tag-expression grammar (`not` before
`and` before `or`, parentheses, escaped tags, lowercase operators) when the
whole query is tag-shaped. Otherwise it uses substring search; mixed text and
tag input is text. Status filters and the tag dropdown combine with a valid
expression using AND.

#### Scenario: Tag expression

- **WHEN** the user enters `@a and not @b`
- **THEN** only scenarios whose tags satisfy the expression remain visible
- **AND** features, rules and examples with no match are hidden
- **AND** at most 20 newly opened rows are expanded

#### Scenario: Invalid expression

- **WHEN** the input is not a valid tag expression
- **THEN** the report falls back to the existing substring search
- **AND** no error is shown

#### Scenario: Mixed text and tags

- **WHEN** the query contains text and tag tokens together
- **THEN** the whole query is treated as substring text
- **AND** the visible count and empty state are accurate

### Requirement: Persist search and filters in the URL

The report SHALL restore `?query=`, repeated lowercase `?hide=` and `?tag=` on load and update them with `replaceState` when the user changes search or filters. Restore SHALL synchronize the inputs, select and status buttons and preserve the hash and unrelated URL parameters. The static report SHALL ignore these parameters, restore no state and show the full report. A filter-hidden scenario hash instead follows `Reveal filter-hidden scenario hashes deterministically`.

#### Scenario: Share a filtered view

- **WHEN** the user searches, hides a status or selects a tag
- **THEN** the URL contains the corresponding parameters
- **AND** opening that URL restores the same view

#### Scenario: Restore controls

- **WHEN** a URL contains query, hide and tag parameters
- **THEN** the search box, status buttons and tag select reflect them
- **AND** the search cap and empty state stay consistent

#### Scenario: URL update fails

- **WHEN** `replaceState` is unavailable or throws on `file://`
- **THEN** filtering still works
- **AND** the report does not throw

#### Scenario: No JavaScript

- **WHEN** the inline script does not run
- **THEN** the full static report remains readable
- **AND** URL state is not required

#### Scenario: Static URL

- **WHEN** a static report is opened with `?query=`, `?hide=` or `?tag=`
- **THEN** the parameters are ignored
- **AND** every row stays visible

### Requirement: Keep counts, summary and offline behavior

Markdown rendering, tag expressions and URL state SHALL NOT change scenario,
step or attachment counts, the summary schema or the no-network baseline.

#### Scenario: Counts unchanged

- **WHEN** a Markdown/tag-expression report is rendered
- **THEN** its counts match the summary baseline
- **AND** the summary schema version is 2

#### Scenario: Offline

- **WHEN** the report is opened offline
- **THEN** Markdown, tag expressions and restored filters work without a
  server or external request

### Requirement: Highlight matched step parameters

When a step has exactly one `stepMatchArgumentsLists` entry, the report SHALL
wrap each matched fragment in an escaped `span.param` with its parameter type
(`anonymous` when absent). Missing, multiple, empty, invalid or overlapping
ranges SHALL fall back to the full escaped step text. Highlighting SHALL NOT
change the plain text, summary, search or copy text.

#### Scenario: Typed parameters

- **WHEN** a step matches `I have 12 cucumbers` with an `int` argument for `12`
- **THEN** the report renders `12` inside `span.param` with parameter type `int`
- **AND** the surrounding words remain plain escaped text

#### Scenario: Unsafe parameter text

- **WHEN** a matched argument contains `<`, `>`, `&`, quotes or a script-like
  string
- **THEN** the characters render escaped inside `span.param`
- **AND** no markup or script executes

#### Scenario: No single match list

- **WHEN** a step has no match arguments, an empty argument list or more than
  one match list
- **THEN** the report renders the full escaped step text without `span.param`
- **AND** the step's `data-search` text still contains the original step text

#### Scenario: Invalid argument range

- **WHEN** an argument start is finite but out of range, truncated, does not
  match the step text or overlaps an earlier argument
- **THEN** the report renders the full escaped step text without `span.param`
- **AND** the original step text is emitted exactly once

### Requirement: Compute pass ratios over attempted scenarios

The Report and Details views SHALL compute the pass ratio over attempted
scenarios: reported results whose status is not `skipped`. Skipped scenarios
SHALL remain in counts, status pills, filters, proportion bars and the feature
text. A run with results but no attempt SHALL show `No scenarios attempted`
instead of a percentage or a passed fraction. An empty run SHALL keep the
existing `0%` and `0 / 0`.

#### Scenario: Mixed run with a skip

- **WHEN** one scenario passed, one failed and one skipped, all in one feature
- **THEN** the Report header shows `50%` and `1 / 2 attempted`
- **AND** the feature row shows `1 passed of 2 attempted` and names `1 failed`
  and `1 skipped`
- **AND** the Details health shows `1 / 2 attempted`
- **AND** the status pill still shows the skipped count
- **AND** the proportion bar keeps a skipped segment

#### Scenario: Only skipped results

- **WHEN** every reported scenario is skipped
- **THEN** the Report and Details views show `No scenarios attempted`
- **AND** neither shows a percentage or a passed fraction
- **AND** a screen-reader note states that skipped results are not pass attempts
- **AND** the skipped count stays visible

#### Scenario: Empty run

- **WHEN** no scenario has a result
- **THEN** the Report header keeps `0%` and `0 / 0`

### Requirement: Show reported scenario counts

The Report header SHALL show the number of scenarios with a reported result as
`N scenario with results` or `N scenarios with results` and SHALL NOT label that
count as executed. When the run also contains unexecuted rows, the header SHALL
name them as `N unexecuted`.

#### Scenario: Unexecuted row is named

- **WHEN** two scenarios have results and one started test case has no result
- **THEN** the header shows `2 scenarios with results` and `1 unexecuted`
- **AND** the unexecuted scenario remains in the list

#### Scenario: Every scenario has a result

- **WHEN** every scenario row has a result
- **THEN** no unexecuted label is shown

### Requirement: Name a multi-file feature source

For each feature, the Details matrix SHALL always show the source label. The
Report row and the triage title SHALL use the same label whenever they render a
source; the Report row hides its source below the existing 900 px breakpoint.
The label is the file path when the display URIs of the feature's scenarios
reduce to exactly one non-empty value, and `N spec files` when they reduce to
more than one. No surface SHALL show one arbitrary file for a multi-file
feature.

#### Scenario: Project feature across files

- **WHEN** a feature's scenarios come from two spec files
- **THEN** its Report row, triage title and Details matrix row show
  `2 spec files`
- **AND** none of them shows either file path as the source

#### Scenario: Narrow viewport

- **WHEN** the viewport is too narrow for the Report row source
- **THEN** the Report row may hide the source
- **AND** the Details matrix still shows `2 spec files`

#### Scenario: Single-file feature

- **WHEN** all scenarios of a feature come from one spec file
- **THEN** its Report row, triage title and Details matrix row show that file
  path

### Requirement: Label summed durations

The Details view SHALL label the run duration `Test time` and the
feature-matrix duration column `Scenario time`. It SHALL state that test time
sums the final attempt per scenario and test-run hooks, that scenario time sums
the final attempt per scenario, and that neither is wall-clock time. The Report
header SHALL label its duration `Test time` and expose that explanation as its
title.

#### Scenario: Details labels

- **WHEN** a report is rendered
- **THEN** Details uses `Test time` for the run duration
- **AND** the feature matrix column is `Scenario time`
- **AND** Details states that neither value is wall-clock time
- **AND** the header shows `Test time` and exposes the sum as a title

### Requirement: Show a skipped-attachment notice

When the run skipped path attachments, the report SHALL render one static,
escaped notice in the shared shell, visible on both the Report and Details
tabs. The notice SHALL name the count and point to the affected scenarios. It
SHALL NOT contain an absolute local path or claim that every skip is outside the
roots. The footer SHALL say that attachments are embedded when available and
SHALL NOT claim that every screenshot is embedded. The static report SHALL keep
the same notice with wording that points into the report rather than a tab; the
notice is visible in the stacked Report section.

#### Scenario: Singular notice

- **WHEN** exactly one path attachment was skipped
- **THEN** the notice says that one path attachment was skipped
- **AND** it points to the affected scenario
- **AND** it does not contain an absolute path

#### Scenario: Plural notice

- **WHEN** two or more path attachments were skipped
- **THEN** the notice names the count and uses the plural wording
- **AND** it points to the affected scenarios

#### Scenario: Both tabs

- **WHEN** the notice is rendered
- **THEN** it is visible on the Report tab and remains visible on Details
- **AND** it needs no JavaScript

#### Scenario: Alignment

- **WHEN** the notice is rendered at 1440 or 320 px
- **THEN** its left and right edges align with the run header

#### Scenario: Clean report

- **WHEN** no path attachment was skipped
- **THEN** no notice is rendered
- **AND** no warning markup appears in the body
- **AND** the footer keeps the neutral sentence
- **AND** the report differs from the previous bytes only by the shared
  stylesheet, the footer sentence and, in a scripted report, the third-party
  notice comment

#### Scenario: Narrow viewport and text zoom

- **WHEN** the report is viewed at 320 px or at 200 % text zoom
- **THEN** the notice wraps without horizontal page overflow

#### Scenario: Static notice

- **WHEN** the static report skipped path attachments
- **THEN** the notice names the count and points to the affected scenarios in
  the report
- **AND** it is visible in the stacked Report section without a tab

### Requirement: Provide a failed-only preset

When the run has failed plus another present status or an unexecuted row, the
Report toolbar SHALL render a `Failed only` toggle that reflects the preset
state in `aria-pressed`. The toggle SHALL apply the failed-only chip state plus
an `unexecuted` sentinel; the sentinel hides statusless rows. The preset SHALL
be encoded as `hide` statuses plus `hide=unexecuted` and survive a reload only
with the preset chip state. The static report SHALL render no Report toolbar and
no `Failed only` toggle.

#### Scenario: Toggle presence

- **WHEN** the run has failed plus another present status, or failed plus an
  unexecuted row
- **THEN** the toolbar renders a `Failed only` toggle with
  `aria-pressed="false"`
- **WHEN** the run has no failures, or failed with neither another status nor an
  unexecuted row
- **THEN** no toggle is rendered

#### Scenario: Activate

- **WHEN** the user presses `Failed only`
- **THEN** only the failed chip stays on
- **AND** scenarios with any other present status are hidden
- **AND** rows without a status are hidden
- **AND** the live count reflects the visible scenarios
- **AND** the header counts and the `N unexecuted` label are unchanged
- **AND** the triage index and source strip are hidden
- **AND** the URL contains the other statuses and `hide=unexecuted`
- **AND** the toggle is `aria-pressed="true"`

#### Scenario: Deactivate

- **WHEN** the user presses `Failed only` while it is active
- **THEN** every chip is on again
- **AND** statusless rows are visible again
- **AND** the triage index and source strip return
- **AND** the `hide` parameters are removed
- **AND** the live count is updated
- **AND** a previously hidden partial state is not restored

#### Scenario: Manual chip change

- **WHEN** the user changes any status chip while the preset is active
- **THEN** the `unexecuted` sentinel is removed
- **AND** statusless rows follow the chip-only behaviour again
- **AND** the toggle is pressed only for the exact preset state
- **AND** hiding every other chip without the sentinel leaves statusless rows
  visible

#### Scenario: Reload

- **WHEN** the report is opened with the other statuses and `unexecuted` in the
  `hide` parameters
- **THEN** the toggle is pressed
- **AND** the chip states match
- **AND** only failed and no statusless rows are visible
- **WHEN** the URL carries `unexecuted` without the preset chip state
- **THEN** the sentinel is dropped unless it is the exact preset state (failed
  plus unexecuted with no other present status)
- **AND** a pruned URL is rewritten without the stale sentinel
- **AND** statusless rows stay visible

#### Scenario: Search and tag combination

- **WHEN** a search query or tag is active with the preset
- **THEN** only failed scenarios matching both remain visible
- **AND** a matching unexecuted row stays hidden
- **AND** the empty state appears when nothing matches
- **AND** the empty state names the preset when it is active

#### Scenario: Keyboard and no JavaScript

- **WHEN** the toggle is reached with the keyboard
- **THEN** it shows focus and toggles with Enter or Space
- **WHEN** JavaScript is disabled
- **THEN** the static rows and chips remain
- **AND** the toggle is inert like the other filters

#### Scenario: Static preset

- **WHEN** the static report contains failed and other statuses
- **THEN** no `Failed only` toggle or Report toolbar is rendered
- **AND** every row stays visible

### Requirement: Show a Trends view

When at least two history entries are passed, the default shell SHALL render a
third `Trends` tab with a table of the latest runs (newest first) and an inline
SVG sparkline of the pass rate. The table SHALL carry the data accessibly; the
sparkline SHALL be decorative. With no history or one entry, no Trends tab
SHALL be rendered. The static report SHALL render the Trends table and
sparkline as a stacked section with no tab, visible without JavaScript; with no
history or one entry the section SHALL be absent.

#### Scenario: Two runs

- **WHEN** the history has two or more entries
- **THEN** the default report's tab bar shows Report, Details and Trends
- **AND** the Trends view lists the runs newest first
- **AND** the pass rate uses attempted (non-skipped) scenarios

#### Scenario: No attempt in a run

- **WHEN** a run has no attempted scenarios
- **THEN** its pass rate is shown as `—`
- **AND** the sparkline omits that point and draws no line with fewer than two
  points remaining

#### Scenario: Sparkline order

- **WHEN** the sparkline is rendered
- **THEN** it plots the runs by recorded time ascending, oldest to newest
- **AND** it uses a fixed viewBox and non-scaling strokes for 200 % zoom

#### Scenario: Table region

- **WHEN** the table is rendered
- **THEN** it sits in a labelled, focusable region and scrolls at narrow widths
- **AND** its header cells are scoped

#### Scenario: No or one run

- **WHEN** the history is absent or has one entry
- **THEN** no Trends tab is rendered in the default report
- **AND** the Report and Details tabs are unchanged

#### Scenario: Narrow viewport

- **WHEN** the Trends view is opened at 320 px
- **THEN** the table scrolls inside its region
- **AND** the page does not scroll horizontally

#### Scenario: No JavaScript

- **WHEN** the default report is opened without JavaScript
- **THEN** the Report view stays visible
- **AND** the Trends tab is inert like Details

#### Scenario: Static Trends

- **WHEN** the static report has two or more history runs and JavaScript is
  disabled
- **THEN** the Trends table and sparkline are visible
- **AND** no Trends tab is rendered

### Requirement: Localize the server-rendered shell

The default shell SHALL render its tabs, headings, toolbar, filters, buttons,
empty states, footer, status labels and accessibility names from the active
locale catalog. `<html>` SHALL carry the resolved `lang` and `dir`. Test data
SHALL render unchanged. The default no-JS report SHALL keep the localized Report
view. The static report SHALL keep every present section's headings, labels and
accessibility names localized and SHALL keep `<html lang>` and `dir`; test data
SHALL render unchanged.

#### Scenario: German shell

- **WHEN** the German report is opened
- **THEN** Report, Details and Trends, the toolbar, filters and footer are
  German
- **AND** the search and filter accessibility names are German
- **AND** feature and scenario text is unchanged

#### Scenario: Synthetic labels and input text

- **WHEN** a German report shows a feature, scenario, attempt or start time
- **THEN** the synthetic labels (`Feature:`, `Scenario:`, `Attempt:`,
  `Started:` and similar) are German
- **AND** the Gherkin keyword, feature/scenario name, step text and tags render
  verbatim
- **AND** a hostile name is escaped and never becomes markup

#### Scenario: No JavaScript

- **WHEN** the default German report is opened without JavaScript
- **THEN** the Report view is visible and German
- **AND** Details and Trends stay inert like today

#### Scenario: Static no JavaScript

- **WHEN** the static German report is opened without JavaScript
- **THEN** the Report, Details and present Trends sections are visible and
  German
- **AND** `<html lang>` is the resolved tag

### Requirement: Localize the client messages

Search, filter, copy, visible-count and empty-result messages in the client
script SHALL come from the active locale. Only those client messages SHALL be
embedded in the report; the catalog SHALL NOT ship in the client bundle. The
embedded messages SHALL be escaped and inert.

#### Scenario: Client messages

- **WHEN** the German report is searched or copied
- **THEN** the visible-count, no-result and copy messages are German
- **AND** filtering, tabs and clipboard behaviour are unchanged

#### Scenario: Escaped data block

- **WHEN** a translation contains `<`, `>` or `&`
- **THEN** the embedded client data cannot close its element or start a script
- **AND** the visible text renders literally

### Requirement: Keep German layout usable

German labels SHALL not clip or overflow at the gate viewports. Long status
labels SHALL wrap; this change does not introduce a short form. The page SHALL
not scroll horizontally at 320 px, including at 200 % text zoom. The Details Run
panel SHALL stack its label and value rows in one column at 560 px and below,
including in German, without splitting the exact byte count mid-number. Above
560 px and in A4 print (the CLI `--pdf` path) the German two-column Run panel
SHALL stay unchanged; narrower print page boxes SHALL follow the stacked layout,
as English already does.

#### Scenario: Narrow German report

- **WHEN** the German report is opened at 320 px and 200 % text zoom
- **THEN** the tabs, filters, status chips and Trends table stay usable
- **AND** the page has no horizontal overflow
- **AND** an anchored scenario is not hidden behind the sticky bar

#### Scenario: Stacked German Details rows

- **WHEN** the German Details Run panel is opened at 560 px or narrower
- **THEN** each label and value pair stacks in one column
- **AND** the exact byte count is not split mid-number
- **AND** the page has no horizontal overflow

#### Scenario: Wide German Details rows

- **WHEN** the German Details Run panel is opened above 560 px or rendered for
  A4 print (the CLI `--pdf` path)
- **THEN** the Run panel keeps its two-column label/value layout
- **AND** the first track keeps the German 2fr/3fr share

### Requirement: Print the complete report

With JavaScript, printing SHALL include the Report, Details and Trends panels
when present and open every closed `<details>`. The static report SHALL print
every present section and open detail with no tab bar and one `<main>`. The
default report without JavaScript or `beforeprint` support SHALL print the
active Report view with closed details unchanged.

#### Scenario: Complete print

- **WHEN** the report is printed with JavaScript
- **THEN** all present tab panels and all details are visible in the print
- **AND** the active panel remains unchanged and the previous detail state
  returns afterwards in browsers that fire `afterprint`

#### Scenario: Static print

- **WHEN** the static report is printed without JavaScript
- **THEN** every present section and open detail is included
- **AND** each present view starts on a new page
- **AND** no tab bar is printed

#### Scenario: No JavaScript

- **WHEN** the default report is printed without JavaScript
- **THEN** the active Report view prints
- **AND** Details and Trends stay hidden
- **AND** closed details stay closed

#### Scenario: No Trends panel

- **WHEN** the report has no history
- **THEN** printing includes Report and Details only
- **AND** no empty Trends page is produced

### Requirement: Restore the screen after printing

`beforeprint` SHALL add a print-only `printing` state that reveals every panel
without changing the active panel's `hidden` attribute and stores the originally
closed details, an open lightbox and the page overflow; `afterprint` SHALL
restore them. The reveal SHALL apply only in print media, so a missed
`afterprint` cannot change the screen. The static report SHALL have no print
script and no `beforeprint`/`afterprint` state; its print output is already
fully expanded.

#### Scenario: Print from an open lightbox

- **WHEN** a screenshot lightbox is open and the report is printed
- **THEN** the lightbox closes and the page overflow is reset for the print
- **AND** the lightbox and overflow state return afterwards in browsers that fire
  `afterprint`

#### Scenario: Lazy thumbnails

- **WHEN** an off-screen screenshot thumbnail is printed
- **THEN** its `loading` attribute is switched to eager so the browser fetches it
  for the print
- **AND** the lazy loading state is restored afterwards

#### Scenario: Static print state

- **WHEN** the static report is printed
- **THEN** no print script runs
- **AND** every present section and open detail prints
- **AND** the screen state is unchanged

### Requirement: Hide interactive chrome in print

`@media print` SHALL hide the tab bar, toolbar, search, tag filter, filter
buttons, copy controls, expand/collapse controls, chevrons and the lightbox
through explicit selectors, not by hiding every button. Screenshots SHALL stay
visible; video and audio attachments are documented as not printable. The print
SHALL repeat the full light palette, including status, soft and ANSI colours,
independent of the screen colour scheme, with prefixed and unprefixed
`print-color-adjust`.

#### Scenario: Chrome hidden, screenshots kept

- **WHEN** print media applies
- **THEN** the topbar, toolbar, filters, copy buttons, chevrons and lightbox are
  not rendered
- **AND** screenshot images and tags remain in the print

#### Scenario: Dark screen, light print

- **WHEN** the report is open in dark mode and printed
- **THEN** the printed page uses light surfaces and dark ink
- **AND** status chips, legends and logs use the light palette, including all 16
  ANSI foreground slots
- **AND** status colours remain distinguishable

### Requirement: Paginate the printed report

Each present view SHALL start on a new printed page. Long blocks SHOULD avoid
awkward breaks, but a block larger than a page SHALL break normally.

#### Scenario: Views on separate pages

- **WHEN** the complete report is printed
- **THEN** Report, Details and Trends each start on a new page

### Requirement: Fit the tables to the printed page

Tables inside `.tableWrap` SHALL not scroll horizontally in print. Every wrapped
table, including the matrix and the Trends table, SHALL fit the A4 printable
width for the standard fixtures at the A4 content width and 320 px with smaller
type, wrapping headers and reset child widths. The Trends table SHALL use
automatic layout in print, resetting the screen fixed columns, so its nowrap
labels and the A4 width do not clip. Unusually wide runs MAY use landscape; the
documentation names it.

#### Scenario: Printed tables

- **WHEN** the complete report is printed
- **THEN** every `.tableWrap` table, including the standard matrix and Trends
  table, is not clipped at the right edge

#### Scenario: Wide matrix

- **WHEN** a report with many status columns is printed
- **THEN** the matrix fits the A4 printable width with a smaller type
- **AND** the documentation names landscape as the fallback for unusually wide
  runs

### Requirement: Preserve the current filter state

The print SHALL reflect the current search and filter state in the Report view
and SHALL NOT silently clear it. It SHALL show the existing visible-count text
in print as a filter marker, without a new catalog key. Details and Trends
SHALL print in full; the triage index stays hidden while a filter is active.

#### Scenario: Failed-only print

- **WHEN** the failed-only filter is active and the report is printed
- **THEN** the Report view prints only the filtered rows
- **AND** the visible-count text is visible as a filter marker
- **AND** Details and Trends still print in full

### Requirement: Keep the print view single-file and dependency-free

The print view SHALL add no dependency, network request, catalog string or
delivery format. The report SHALL stay one self-contained file and the client
bundle SHALL stay under its 17.5 KB (17,500-byte) budget.

#### Scenario: Budget and offline

- **WHEN** the print change ships
- **THEN** the client bundle is under 17,500 B and contains no new catalog
- **AND** the report makes no request when opened offline and printed

### Requirement: Show an unambiguous source line

The report SHALL carry the Pickle location line into the scenario model and show `uri:line` when a positive integer. The feature source label SHALL show a line only when every scenario shares that URI and positive line; otherwise it shows the URI or file count. Without `--details`, the line SHALL NOT appear in JSON summary, CI, email or manifest; with `--details`, additive summary/CI/manifest location fields are allowed per `cli-api`/`input-formats` (email adds no source-location fields).

#### Scenario: Playwright project with multiple specs

- **WHEN** a Playwright project feature contains scenarios from two spec files
- **THEN** every scenario summary shows its own `file:line`
- **AND** the feature source label shows the file count or URI, not one invented
  line

#### Scenario: Mixed Cucumber lines

- **WHEN** scenarios share a source file but have different lines
- **THEN** each scenario summary shows its own line
- **AND** the feature source label shows the file only

#### Scenario: No line

- **WHEN** the Pickle has no positive location line
- **THEN** the scenario and feature labels stay the URI
- **AND** the report does not render a trailing colon

#### Scenario: Details-gated location fields

- **WHEN** a run with a positive source line is emitted with `--json --details`,
  `--manifest --details`, `--ci github --details` or `--ci generic --details`
  and again without `--details`
- **THEN** with `--details` the JSON summary may carry positive `line`/`column`,
  manifest failures may carry positive `line`/`column`, and GitHub/generic CI
  may include source location data as specified in `cli-api`
- **AND** without `--details` the summary, manifest and CI omit all location
  fields and location properties
- **AND** email adds no source-location fields (by default it adds no
  filesystem paths; opted-in `--email-errors` snippets may contain producer
  text with paths) and never includes the location line or new location fields
- **AND** a missing or non-positive location stays omitted and is never
  invented (for example JUnit)

### Requirement: Show skipped attachments on the scenario

When a scenario carries a positive skipped-attachment count, the scenario detail
SHALL show the localized notice with that count and up to three sanitized
attachment name/reason entries. A failed-hook attachment SHALL remain rendered
beside that hook. The notice SHALL be plain text, escaped and included in print.

#### Scenario: Scenario notice

- **WHEN** a rendered scenario has a skipped count of one
- **THEN** its detail shows the notice once with the entry
- **AND** the run-level notice still appears

#### Scenario: Entry cap

- **WHEN** a rendered scenario has five skipped entries
- **THEN** its detail lists three and states that two more were skipped

#### Scenario: Failed hook attachment

- **WHEN** a failed hook carries an attachment
- **THEN** the hook renders its attachment beside the hook
- **AND** the attachment remains in the scenario attachment list

### Requirement: Show flaky scenarios

When a scenario's tags include `@flaky`, the report SHALL show a localized flaky
badge on that scenario and the run metadata SHALL show a tagged `@flaky` count
(for example `1 tagged @flaky`), separate from the status counts, when the count
is positive. The scenario SHALL keep its existing status (normally `passed`) in
the report, JSON summary, CI and email; no new schema or field is introduced.
With no `@flaky` scenario, no badge or count SHALL appear.

#### Scenario: Playwright retry passed

- **WHEN** a Playwright test passes on a retry and the adapter adds `@flaky`
- **THEN** the scenario row shows the flaky badge
- **AND** the run metadata shows one tagged `@flaky`
- **AND** the status counts stay separate and the summary status remains passed

#### Scenario: No flaky

- **WHEN** no scenario has `@flaky`
- **THEN** the report shows no flaky badge or count

#### Scenario: Localized

- **WHEN** the report locale is German
- **THEN** the badge and count use the German catalog
- **AND** the tag text and test data stay unchanged

### Requirement: Link safe metadata URLs

When a custom metadata value passes the report's metadata link rule, the report
SHALL render it as a link in the Report header and in the Details custom
metadata list. The label SHALL be the value trimmed and stripped of the report's
bidi-control set (U+202A–202E, U+2066–2069), escaped, and the anchor SHALL carry
`rel="noopener noreferrer"`.

#### Scenario: Safe metadata URL

- **WHEN** metadata contains `CI run=https://github.com/acme/tolkira/actions/runs/42`
- **THEN** the header and Details show `CI run` with a link to that URL
- **AND** the link label is the URL

#### Scenario: Empty metadata

- **WHEN** a metadata key or value is empty
- **THEN** the entry is omitted as today

### Requirement: Reject ambiguous metadata URLs

The metadata link rule SHALL use the existing `safeHttpUrl` oracle, which
removes surrounding whitespace and the report's bidi-control set
(U+202A–202E, U+2066–2069) and accepts only absolute `http` or `https` URLs
normalized by the URL parser, and SHALL additionally reject a value with an
internal tab, line feed or carriage return. `safeHttpUrl` itself SHALL stay
unchanged for CI and attachment links. Rejected values SHALL stay escaped text
and SHALL NOT create an anchor.

#### Scenario: Normalized URL forms

- **WHEN** a value is `http:example.com`, `https:\\example.com` or
  `https://example.com/a b`
- **THEN** the report links the normalized destination
  (`http://example.com/`, `https://example.com/` and
  `https://example.com/a%20b`)
- **AND** the label stays the trimmed input

#### Scenario: Control-character URL

- **WHEN** a value contains an internal tab, line feed or carriage return
- **THEN** the value remains escaped text
- **AND** no anchor is created, so the label cannot misstate the destination

#### Scenario: Non-http value

- **WHEN** a metadata value is `javascript:alert(1)`, `data:text/html,...`,
  `ftp://example.com`, `www.example.com`, a malformed URL or plain text
- **THEN** the value remains escaped text
- **AND** no anchor is created

### Requirement: Keep metadata links and their surfaces consistent

The same link rule SHALL apply to `--meta` and the compatibility shim's
`metadata` object. Every other value SHALL stay escaped text. The JSON summary
and email SHALL keep their current bytes, and no locale key or dependency SHALL
be added.

#### Scenario: CLI and shim

- **WHEN** a run is rendered through `--meta` and through the compatibility shim
  with a URL metadata value
- **THEN** both reports show the link
- **AND** a numeric shim value still renders as text

### Requirement: Keep long metadata links readable and local

A long metadata URL SHALL wrap in the header and Details without horizontal
overflow at 320 px and 200 % text zoom. The report SHALL NOT fetch the URL or
add a network request when it is rendered.

#### Scenario: Long URL at 320 px

- **WHEN** a metadata value is a long Actions URL at 320 px and 200 % zoom
- **THEN** the header and Details wrap it without horizontal overflow
- **AND** no request is made until the user follows the link

### Requirement: Show report-size contributors

The Details Run panel SHALL show the unique processed report file count and
bytes, the attachment count and decoded bytes, the final report HTML bytes and
the three largest attachments by decoded bytes. Values SHALL use the active
locale; the summary schema SHALL stay unchanged.

#### Scenario: Contributors are visible

- **WHEN** a report has inputs, attachments and a rendered HTML file
- **THEN** Details shows the report-file, attachment and report byte totals
- **AND** it lists the three largest attachments in descending byte order

#### Scenario: Step-level attachment appears once

- **WHEN** a step or hook attachment is also part of its scenario's attachment
  list
- **THEN** the largest-attachments list contains that attachment once
- **AND** the count matches the run's attachment count

### Requirement: Explain and omit size rows

The panel SHALL mark the rows as contributors, not an additive sum: inline media
inside a report file counts toward that file's bytes, while external path
attachments count only in the decoded attachment row. It SHALL omit the input
row without input bytes and the largest row without attachments.

#### Scenario: Contributor note

- **WHEN** the panel shows the size rows
- **THEN** it states that attachment bytes are decoded payloads from inline or
  external files and the rows are not additive

#### Scenario: No input bytes

- **WHEN** the stream or direct `renderHtml` path provides no input byte count
- **THEN** the input row is omitted
- **AND** the attachment and report rows still render

#### Scenario: No attachments

- **WHEN** the run has no attachments
- **THEN** the attachment row shows zero and the largest-attachments row is
  omitted

### Requirement: Show the exact report HTML size

The report-size row SHALL show the exact UTF-8 byte length of the final HTML file with the same units as contributor rows: below 1 MiB exact bytes only; at 1 MiB and above the exact locale-formatted byte count plus one-decimal locale-formatted MiB (`format.megabytes`, non-breaking space before the unit) in parentheses. It SHALL use one full-document byte measurement and an empty-element marker, and SHALL NOT alter CSP, script hashes or offline behaviour.

#### Scenario: Size label is exact

- **WHEN** the final HTML is written
- **THEN** the leading byte count equals the file's UTF-8 byte length

#### Scenario: Size label matches the contributor units

- **WHEN** the final HTML is 1 MiB or larger
- **THEN** the row shows the exact byte count followed by one-decimal MiB in parentheses
- **AND** the leading byte count equals the file's UTF-8 byte length

#### Scenario: Small report keeps exact bytes

- **WHEN** the final HTML is below 1 MiB
- **THEN** the row shows the exact byte count and no MiB value

#### Scenario: Locale formatting

- **WHEN** the active locale is German and the report is 1 MiB or larger
- **THEN** the MiB value and the byte count use German separators and the `format.megabytes` / `format.bytes` units

#### Scenario: Marker token in escaped content

- **WHEN** an attachment or test name contains the marker token
- **THEN** the escaped content renders unchanged
- **AND** only the report-size element is replaced

### Requirement: Explain large-report warnings

The CLI `--max-size` warning SHALL name the final report HTML size, the report
file bytes and the decoded attachment bytes in one warning. It SHALL keep the
existing threshold and still write the report. The JSON summary, CI text and
email SHALL not gain size fields.

#### Scenario: Report above the threshold

- **WHEN** the report exceeds `--max-size`
- **THEN** the warning names the report, report-file and attachment sizes
- **AND** the report is still written

#### Scenario: Report below the threshold

- **WHEN** the report is below the threshold
- **THEN** no size warning is printed

### Requirement: Count flaky scenarios per history run

A new history run SHALL store optional `flaky` counting executed non-skipped scenarios tagged `@flaky` or passed with `attempt > 0` (a retried failure counts only when tagged). History schema stays 1 by default and 2 above limit 30 or existing 2. Without `--details` summary schema stays 2 with no flaky field; with `--details` additive run-level `flaky` and per-scenario `flaky: true` MAY appear using the same proxy, schema staying 2 and default bytes unchanged.

#### Scenario: Tagged flaky scenario

- **WHEN** an executed, non-skipped scenario has the `@flaky` tag
- **THEN** the new history run counts it once, including when its final status
  failed

#### Scenario: Retried and passed

- **WHEN** an executed scenario has `attempt > 0` and its final status is passed
- **THEN** the new history run counts it once
- **AND** a scenario that is both tagged and retried is still counted once

#### Scenario: Retried and failed

- **WHEN** a scenario retried but its final status is not passed
- **THEN** the retry branch does not count it
- **AND** the `@flaky` tag can still count it when present

#### Scenario: Unexecuted or skipped

- **WHEN** a tagged scenario is unexecuted or its final status is skipped
- **THEN** the flaky count does not include it

#### Scenario: Default summary has no flaky field

- **WHEN** a run is summarized without `--details`
- **THEN** `schemaVersion` is 2 and no summary-level or scenario-level `flaky`
  field is emitted
- **AND** existing default summary bytes are unchanged

#### Scenario: Detail opt-in flaky aggregate

- **WHEN** the same run is summarized with `--details`
- **THEN** the run-level `flaky` count and per-scenario `flaky: true` match the
  history proxy
- **AND** history schema remains 1/2 with unchanged default entries

### Requirement: Keep old history entries field-less

Reading a history file SHALL NOT materialize `flaky` on old entries; appending a
new run SHALL leave them without it. An old entry SHALL render `—` for Flaky and
Flaky share, not 0. A present count SHALL be a whole number no greater than
attempted (total minus skipped); an invalid value SHALL reject the file without
a rewrite.

#### Scenario: Old history file

- **WHEN** an existing history file has runs without `flaky`
- **THEN** those rows show `—` for Flaky and Flaky share
- **AND** appending a new run leaves those entries without the field

#### Scenario: Invalid count

- **WHEN** a history file has a negative, fractional or above-attempted `flaky`
- **THEN** the file is rejected without a rewrite

### Requirement: Show flaky count and share in Trends

The Trends table SHALL show a `Flaky` count and a `Flaky share` per run. The
share SHALL be `flaky / attempted` (attempted = total - skipped) and SHALL render
`—` when attempted is 0 or the field is absent. A positive share below 0.1%
SHALL render `<0.1%` (locale-formatted). The displayed count SHALL be clamped to
attempted.

#### Scenario: Share with attempts

- **WHEN** a run has 2 flaky scenarios and 40 attempted scenarios
- **THEN** the row shows 2 and `5%`

#### Scenario: No attempts

- **WHEN** every scenario is skipped or the run is empty
- **THEN** the flaky share is `—`

#### Scenario: No flaky scenarios

- **WHEN** a run has attempts and no tagged or passed-after-retry scenario
- **THEN** the row shows 0 and `0%`

#### Scenario: Tiny share

- **WHEN** a run has 1 flaky scenario and more than 1,000 attempted scenarios
- **THEN** the share renders `<0.1%`, not `0%`

#### Scenario: Above-attempted API history

- **WHEN** an API-supplied history run has more flaky scenarios than attempted
- **THEN** the displayed count and share are clamped to attempted

### Requirement: Explain the flaky proxy

A Trends note SHALL state that the count is executed non-skipped scenarios
tagged `@flaky` or passed after a retry; a tagged final failure counts, while a
retried final failure does not count unless tagged. It SHALL state that the
share is not a flake probability, that the run-meta tagged count can differ in
either direction, and that legacy JSON is tag-only.

#### Scenario: Contributor note

- **WHEN** the Trends table renders
- **THEN** the note explains the tag/final-pass rule, the non-probability, the
  run-meta difference and the legacy limit

### Requirement: Show skipped attachment names and reasons

When a scenario has skipped path attachments, its detail SHALL show a localized
notice with the count and up to three entries of the form `name - reason`. Names
and reasons SHALL be escaped, included in print and readable without JavaScript.
When more than three entries exist, the notice SHALL state the remaining count.

#### Scenario: One skipped attachment

- **WHEN** a scenario skipped `checkout.png` because it was missing
- **THEN** the scenario notice shows the count and `checkout.png - missing`

#### Scenario: Mixed reasons

- **WHEN** a scenario skipped one outside-root and one unreadable attachment
- **THEN** its notice lists both names with their own reasons

#### Scenario: More than three

- **WHEN** a scenario skipped five attachments
- **THEN** its notice lists the first three
- **AND** states that two more were skipped

#### Scenario: Escaping and print

- **WHEN** a skipped attachment name contains HTML, OSC or bidi characters
- **THEN** the rendered name is escaped and sanitized
- **AND** the notice is included in the print stylesheet

### Requirement: Show earlier attempts in the scenario detail

A scenario with executed earlier attempts SHALL render a collapsed
`Earlier attempts` block in its detail. The summary SHALL state the shown and
total count (`3 of 5` when capped). Each item SHALL show attempt number,
localized status, duration and, when present, the first failure message. The
block SHALL be native `<details>`, escaped, included in print and usable without
JavaScript. An earlier-attempt image SHALL use the existing attachment renderer,
alt text and lightbox. In the static report the block SHALL be open and an
earlier-attempt image SHALL render inline with no lightbox button.

#### Scenario: Failed then passed

- **WHEN** a scenario failed on attempt 1 and passed on attempt 2
- **THEN** its detail shows `Earlier attempts (1)`
- **AND** opening it shows attempt 1 as failed with the error and any image
- **AND** the final passed attempt stays the visible scenario result

#### Scenario: More than three earlier attempts

- **WHEN** a scenario has five executed earlier attempts
- **THEN** the summary says `Earlier attempts (3 of 5)`
- **AND** the block shows the first three
- **AND** the final attempt remains the scenario result

#### Scenario: Escaping and print

- **WHEN** an earlier failure message or attachment name contains HTML, ANSI or
  bidi characters
- **THEN** the rendered text is escaped and sanitized
- **AND** the block is included in the print stylesheet

#### Scenario: No earlier attempts

- **WHEN** a scenario has one start or legacy input
- **THEN** no earlier-attempt block is rendered

#### Scenario: Static earlier attempts

- **WHEN** a static report contains earlier attempts
- **THEN** the `Earlier attempts` block is open
- **AND** every attempt is visible without a click

### Requirement: Add an opt-in static report mode

The CLI SHALL accept `--static` and the render API SHALL accept `static: true`.
The mode SHALL require `--out` or `--pdf`, SHALL default off, and SHALL NOT
itself change the default report's content, markup or CSS. The default form of
the same release MAY carry the changes of another change in that release (0.6.1
changes the tab containers and the narrow Details metadata rule), so byte
identity with an earlier release is not part of this mode. The default form
SHALL carry the release-wide measured scroll-offset script; a default report
with two or more history runs also carries the documented Trends shell CSS. The
static form SHALL contain no script. JSON, CI and email bytes SHALL stay
unchanged.

#### Scenario: Static report with HTML

- **WHEN** `--static --out report.html` is used
- **THEN** the report is written and the process exits 0
- **AND** the report is the static form

#### Scenario: Static mode without a report surface

- **WHEN** `--static` is used with `--json`, `--ci` or `--email` and without
  `--out` or `--pdf`
- **THEN** the CLI exits 2 and names `--out` or `--pdf`
- **AND** nothing is written

#### Scenario: Static PDF

- **WHEN** `--static --pdf report.pdf` is used
- **THEN** the PDF is rendered from the static HTML
- **AND** the HTML source used for the PDF contains no `<script>`

#### Scenario: Help lists the option

- **WHEN** `--help` is requested
- **THEN** the usage text lists `--static`

### Requirement: Render the static report without scripts

The static report SHALL contain no `<script>` element, no client-message block
and no print script. Its CSP SHALL use `script-src 'none'` and SHALL keep
`connect-src 'none'` with no allowed source, `default-src 'none'`,
`img-src data: blob:`, `media-src data: blob:`, inline styles and
`font-src data:`.

#### Scenario: No scripts

- **WHEN** the static report is inspected
- **THEN** it contains no `<script>` element
- **AND** the CSP contains `script-src 'none'`
- **AND** it contains no client-message JSON block
- **AND** the CSP contains `connect-src 'none'` with no allowed source

#### Scenario: Hostile text does not execute

- **WHEN** a scenario, feature or attachment name contains a script payload
- **THEN** the text renders escaped
- **AND** no script or markup executes

#### Scenario: Offline

- **WHEN** the static report is opened with the network disabled
- **THEN** every label, table, image and open detail renders
- **AND** no request is made

### Requirement: Expand every detail and stack every view

The static report SHALL open every `<details>` element, render Report, Details
and Trends as visible stacked sections, omit the tab bar and every
`role="tab"`/`role="tabpanel"`, and contain exactly one `<main>`. It SHALL keep
the `report-view`, `analysis-view` and `trends-view` IDs so the print page-break
rule still applies.

#### Scenario: All details open

- **WHEN** a static report contains a passed scenario, an unexecuted row, a hook
  group, an earlier-attempts block, a text attachment and a triage rest list
- **THEN** every one of those `<details>` elements carries `open`
- **AND** the passed scenario content is visible without a click

#### Scenario: Stacked views with history

- **WHEN** a static report has two or more history runs
- **THEN** the Report, Details and Trends sections are all visible
- **AND** the document has no tab bar, no `role="tab"` or `role="tabpanel"` and
  exactly one `<main>`
- **AND** the `report-view`, `analysis-view` and `trends-view` IDs are present

#### Scenario: No Trends without history

- **WHEN** the static report has no history or one run
- **THEN** the Trends section is absent
- **AND** Report and Details are visible

#### Scenario: Bookmarked filter URL

- **WHEN** the static report is opened with `?query=`, `?hide=` or `?tag=`
- **THEN** every row stays visible
- **AND** no filter or highlight is applied
- **AND** no script is needed to show the full report

### Requirement: Remove dead controls and dangling ARIA

The static report SHALL omit the lightbox dialog, the image lightbox buttons,
the copy-failure and log-copy buttons and the search/filter toolbar. It SHALL
have no `aria-labelledby` or `aria-controls` that points at a removed element.

#### Scenario: No lightbox and no dead controls

- **WHEN** the static report contains an image attachment and a failed scenario
- **THEN** the image is visible inline in the open detail body
- **AND** it is not wrapped in a lightbox button and no lightbox dialog is
  rendered
- **AND** no copy-failure or log-copy button is rendered
- **AND** no `[data-search]`, `[data-tag-filter]`, `[data-filter-status]` or
  `[data-filter-preset]` control is rendered

#### Scenario: No dangling ARIA

- **WHEN** the static document is inspected
- **THEN** every `aria-labelledby` and `aria-controls` value resolves to an
  element ID in the document

### Requirement: Keep the static report readable and safe

The static report SHALL keep escaped test text, inline images, counts, tables
and localized labels; SHALL make no network request; and SHALL not scroll
horizontally at 320 px or 200 % text.

#### Scenario: German static report

- **WHEN** `--static --locale de` is used
- **THEN** the report labels, counts and headings are German
- **AND** test data and Gherkin keywords are unchanged

#### Scenario: Narrow viewport

- **WHEN** the static report is opened at 320 px and 200 % text
- **THEN** the page has no horizontal overflow
- **AND** the sections and open detail text are visible

### Requirement: Render the baseline comparison panel

When a baseline is supplied, the Report view SHALL render one "Compared with
baseline" panel before the needs-attention index. It SHALL show the baseline
status, the four tracked counts, the ambiguous-group count when positive and a
"Not in this run" list of at most 10 entries; beyond 10 it SHALL state the
remaining count and point to `--json`. The panel SHALL be escaped, printable,
visible without JavaScript, stay visible with a filter active, and use a
conditional CSS string.

#### Scenario: Panel position

- **WHEN** a report with a baseline is rendered
- **THEN** the panel sits after the toolbar and live region and before the
  needs-attention index

#### Scenario: Panel counts and list

- **WHEN** the comparison has two new failures, one fixed, three still failing
  and one not in this run
- **THEN** the panel shows those four counts and the baseline status
- **AND** it lists the not-in-this-run scenario under "Not in this run" with its
  feature, scenario, optional example and baseline status
- **AND** no entry is a link

#### Scenario: Capped list

- **WHEN** 15 baseline scenarios are not in this run
- **THEN** the panel lists 10
- **AND** it states that 5 more are in the JSON summary and names `--json`
- **AND** the count remains 15
- **AND** no dead "more" control is rendered

#### Scenario: Filter active

- **WHEN** a search, status filter or tag filter is active
- **THEN** the comparison panel stays visible with its whole-run counts
- **AND** the triage index and source strip still hide

#### Scenario: Localized

- **WHEN** the report locale is German
- **THEN** the panel heading, counts, list label and badges use the German
  catalog
- **AND** the JSON keys and CI text stay English

#### Scenario: No JavaScript and print

- **WHEN** the report is opened with JavaScript disabled or printed
- **THEN** the panel, list and badges are visible
- **AND** no script is needed to read them

#### Scenario: Hostile baseline text

- **WHEN** a baseline name, feature or URI contains HTML, script text, control
  characters or an absolute path
- **THEN** it renders as escaped text
- **AND** an absolute URI is reduced by the display-URI rule
- **AND** no link, file path or script is created
- **AND** the report still makes no network request

#### Scenario: Narrow viewport

- **WHEN** the panel is rendered at 320 px and 200 % text zoom
- **THEN** it wraps without horizontal page overflow

#### Scenario: No baseline bytes

- **WHEN** a report is rendered without a baseline
- **THEN** no baseline panel, badge or baseline CSS rule is present
- **AND** the HTML is byte-identical to before the change apart from the
  measured scroll-offset script

#### Scenario: Baseline CSS

- **WHEN** a report is rendered with a baseline
- **THEN** the baseline CSS is appended to the report's style block
- **AND** the default `report.css` bytes are unchanged

### Requirement: Mark baseline row changes

New-failure and fixed rows SHALL carry a localized text badge; still-failing and
added rows SHALL not. The renderer SHALL join each scenario row by the report
model's pickle id.

#### Scenario: Row join

- **WHEN** a current scenario has a `new-failure` or `fixed` change
- **THEN** its row carries the matching badge
- **AND** a row with no change-map entry carries no badge

#### Scenario: No badge for other classes

- **WHEN** a row is still failing or added
- **THEN** it carries no change badge
- **AND** its existing status chrome stays unchanged

### Requirement: Keep anchored targets clear of the sticky topbar

The report client SHALL measure the rendered `.topbar` height on load and on
every hash change and SHALL set the root `scroll-padding-top` to that height
plus 8 px before it scrolls an anchored target into view. The static CSS
`scroll-padding-top` values SHALL stay as the no-JS fallback. The measured
offset SHALL hold at every gate viewport and at 200 % text zoom, including a
three-row bar with wider fallback fonts, and SHALL keep the client bundle under
its 17.5 KB (17,500-byte) budget.

#### Scenario: Wrapped three-row bar

- **WHEN** the Trends report is opened at 320 px and 200 % text zoom and the tab
  strip wraps the topbar onto three rows
- **THEN** an anchored scenario's top edge sits at least 8 px below the bar's
  bottom edge

#### Scenario: Hash change

- **WHEN** the hash changes while the report is open
- **THEN** the offset is re-measured before the target scrolls into view

#### Scenario: No JavaScript

- **WHEN** the report is opened with JavaScript disabled
- **THEN** the static CSS `scroll-padding-top` values still apply
- **AND** the report remains readable without the measurement

#### Scenario: Budget

- **WHEN** the client bundle is built
- **THEN** it stays under 17,500 B

### Requirement: Render one main landmark around the report views

The default report SHALL contain exactly one `<main>` around `#report-view`,
`#analysis-view` and (when present) `#trends-view`; the static report SHALL use
the same wrapper. No panel SHALL contain a `<main>`, and the site
`<header class="topbar">` SHALL remain the only banner. Tab roles, heading
order, content and the gate-viewport layout SHALL stay unchanged, apart from
the Details metadata rule owned by this change.

#### Scenario: Default report without Trends

- **WHEN** a default report with no history is inspected
- **THEN** it contains exactly one `<main>`
- **AND** the `<main>` starts before `#report-view` and closes after
  `#analysis-view`
- **AND** the Report and Details panels are inside it
- **AND** `#analysis-view` exists and has no `<main>`
- **AND** no `#trends-view` is rendered
- **AND** the site header is the only banner and each present view's runHead is
  inside the one `<main>`
- **AND** the tab list still renders Report and Details

#### Scenario: Default report with Trends

- **WHEN** a default report with two history runs is inspected
- **THEN** it contains exactly one `<main>`
- **AND** the `<main>` starts before `#report-view` and closes after
  `#trends-view`
- **AND** the Report, Details and Trends panels are inside it
- **AND** `#analysis-view` and `#trends-view` each exist once, without a
  `<main>`
- **AND** the site header is the only banner and every view's runHead is inside
  the one `<main>`
- **AND** the three tabpanels keep their roles, labels and document order

#### Scenario: Static report keeps one main

- **WHEN** a static report with two history runs is inspected
- **THEN** it contains exactly one `<main>` with the same wrapper as the
  default report
- **AND** Report, Details and Trends stay visible with no tab bar or tab roles
- **AND** the `report-view`, `analysis-view` and `trends-view` IDs are present
- **AND** the site header is the only banner and every view's runHead is inside
  the one `<main>`

#### Scenario: Landmarks and headings stay ordered

- **WHEN** a default report with two history runs is inspected in document
  order
- **THEN** the one `<main>` precedes the Details and Trends panels and starts
  before the Report panel
- **AND** the site header is the only banner and each view's runHead sits inside
  the one `<main>`
- **AND** the heading levels and their order inside each view are unchanged
- **AND** no new landmark is introduced and no existing tabpanel role is lost

#### Scenario: No visual change at the gate viewports

- **WHEN** the default report is compared before and after the change at 320,
  390, 768, 1024 and 1440 px and at 320 px with 200 % text
- **THEN** the rendered position and size of the report header, health block,
  feature rows, matrix and Trends table are unchanged
- **AND** no viewport scrolls horizontally

### Requirement: Keep the panel contract inside the one main

In both forms the panels SHALL sit inside the one `<main>` and SHALL keep their
`tabPanel` class and view IDs. Each default panel SHALL also keep
`role="tabpanel"`, `aria-labelledby`, `tabindex` and `hidden`; the static panels
SHALL have no tab roles or attributes. Both forms SHALL keep the
`#analysis-view, #trends-view` print page-break rule.

#### Scenario: Panel contract

- **WHEN** a default report is inspected
- **THEN** each panel keeps its role, label, tabindex, `hidden` state and ID
- **AND** each panel sits inside the one `<main>`
- **AND** no panel contains a `<main>`

#### Scenario: Print page breaks still apply

- **WHEN** the complete report is printed
- **THEN** the `#analysis-view, #trends-view` rule still starts each present
  view on a new page
- **AND** the rule stays keyed by the view IDs and is unaffected by the one-main
  wrapper

### Requirement: Keep the Details metadata list readable at 320 px and 200 % text

The Details metadata lists SHALL stack each label above a start-aligned value at
320 px with 200 % text, without squeezing the label or overflowing the page. A
long unbroken URL SHALL wrap inside the value column. At 100 % text and at wider
viewports the existing two-column, right-aligned layout SHALL remain unchanged.

#### Scenario: Exact 320 px at 200 % boundary

- **WHEN** the Details view is opened at 320 px with 200 % text
- **THEN** each metadata label and value pair is stacked in one column
- **AND** the value is start-aligned
- **AND** the label keeps its full readable width rather than a squeezed track
- **AND** the page does not scroll horizontally

#### Scenario: Long unbroken metadata URL

- **WHEN** a metadata value is a long unbroken Actions URL at 320 px and 200 %
  text
- **THEN** the link label wraps inside the stacked value column
- **AND** the link keeps its destination and `rel="noopener noreferrer"`
- **AND** the page does not scroll horizontally

#### Scenario: Normal text keeps the two-column layout

- **WHEN** the Details view is opened at 320 px or 390 px at 100 % text
- **THEN** the metadata list keeps two tracks and right-aligned values
- **AND** the rendered layout matches the pre-change report

#### Scenario: Wider viewports are unchanged

- **WHEN** the Details view is opened at 768, 1024 or 1440 px
- **THEN** the metadata list keeps two tracks and right-aligned values
- **AND** the rendered layout matches the pre-change report

#### Scenario: German labels at the boundary

- **WHEN** the German Details view is opened at 320 px with 200 % text
- **THEN** the longer German labels stack above their values
- **AND** no label or value overflows horizontally

### Requirement: Keep the default report budgets and no-JS behaviour

Without the flag, a default report SHALL keep its no-JS behaviour, its client bundle under 17.5 KB (17,500 bytes) and its no-network baseline. The committed characterization hashes and golden HTML SHALL be re-pinned deliberately for each approved report-markup or client-script change within budget and ceiling rules; the one-main wrapper and narrow metadata rule are S14/S26 history. No runtime dependency SHALL be added.

#### Scenario: Default characterization

- **WHEN** the standard fixtures are rendered without `--static`
- **THEN** the committed characterization hashes and golden HTML match the
  re-pinned baseline document (one-main at S14/S26; later approved report-
  markup or client-script changes re-pin deliberately)
- **AND** the client bundle stays under 17,500 B

#### Scenario: Default no-JS

- **WHEN** the default report is opened without JavaScript
- **THEN** the active Report view is visible
- **AND** Details and Trends stay inert like today
- **AND** closed details stay closed, including default-closed incident text
  and log disclosures which open natively without script

#### Scenario: No-history default bytes

- **WHEN** a default report without a Trends section is rendered
- **THEN** its bytes match the re-pinned characterization hash
- **AND** at the S14/S26 one-main baseline the only diff from the previous hash
  is the wrapper move (the one `<main>` around the present panels and the
  `<div class="shell">` inside `#report-view`), the narrow metadata CSS and the
  matched closing tags; later approved report-markup or `CLIENT_SCRIPT` changes
  (including incident density and 0.9.1 client fixes) re-pin default report
  hashes/bytes within the budget and ceiling rules

#### Scenario: History default bytes

- **WHEN** a default report with two history runs is rendered
- **THEN** it contains the Trends shell CSS
- **AND** its bytes match the re-pinned history characterization hash (later
  approved report-markup or client-script changes re-pin it within the
  budget/ceiling rules)
- **AND** it contains exactly one `<main>` around the three panels

#### Scenario: Dependency surface

- **WHEN** the change is complete
- **THEN** no runtime dependency is added
- **AND** the report still makes no network request

### Requirement: Agree on attachment counts between the report and the summary

The JSON summary per-scenario count SHALL equal the attachments the report
renders: those whose `testStepId` belongs to a pickle step or hook with a
result, plus those without a `testStepId`. An attachment on an unrendered or
resultless step, or on a missing run-hook start, SHALL NOT count.
`attachments.total` SHALL be the union of rendered-scenario, present-run-hook
and run-level attachments, and SHALL match `model.counts.attachments` and the
Details count. The schema SHALL stay version 2.

#### Scenario: Orphan step attachment

- **WHEN** an attachment names a `testStepId` that is absent from the selected
  test case and it is the scenario's only attachment
- **THEN** its summary scenario count is 0
- **AND** `attachments.total` is 0
- **AND** `model.counts.attachments` and the Details count are 0
- **AND** the HTML shows no attachment for that scenario

#### Scenario: Step without a result

- **WHEN** an attachment names a test step that has no test-step result
- **THEN** it is not counted in the scenario or the run total
- **AND** the HTML does not render it

#### Scenario: Missing run-hook start

- **WHEN** an attachment names a `testRunHookStartedId` with no matching start
  in the stream and it is the run's only attachment
- **THEN** `attachments.total` is 0
- **AND** `model.counts.attachments` and the Details count are 0
- **AND** no run-hook row is created for it

#### Scenario: Normal step attachment

- **WHEN** an attachment belongs to a rendered pickle step that has a result
  and it is the scenario's only attachment
- **THEN** the summary scenario count is 1
- **AND** `attachments.total` is 1
- **AND** the model, Details and HTML show the same one attachment

#### Scenario: Attachment without a test step id

- **WHEN** an attachment has no `testStepId` and belongs to an executed
  selected scenario
- **THEN** it is counted with the selected scenario
- **AND** the HTML renders it as a scenario attachment
- **AND** the run total counts it once

#### Scenario: Screenshot fixture cross-check

- **WHEN** `test/fixtures/messages/screenshot.ndjson` is summarised and
  rendered
- **THEN** the summary scenario attachment count equals the rendered scenario
  attachments
- **AND** `attachments.total` equals `model.counts.attachments` and the Details
  count
- **AND** the HTML shows the screenshot

### Requirement: Omit an unknown run date

When no usable run start time exists, the report SHALL omit the run date
instead of rendering a 1970-01-01 date. The model SHALL treat a zero-seconds
`testRunStarted`, `testRunFinished` or per-scenario `startedAt` timestamp as
unknown, so no scenario renders an epoch date. A real non-zero timestamp SHALL
render the existing localized date. The JSON summary, CI text and email SHALL be
unchanged.

#### Scenario: Zero run timestamp

- **WHEN** the only run timestamp is `{ "seconds": 0, "nanos": 0 }`
- **THEN** the model has no run start time
- **AND** the report shows no run date
- **AND** the text `1970` does not appear as the run date

#### Scenario: Real run timestamp

- **WHEN** the run carries a real non-zero start timestamp
- **THEN** the report shows the existing localized date
- **AND** the date matches the timestamp

#### Scenario: Zero finish timestamp

- **WHEN** a `testRunFinished` timestamp has zero seconds
- **THEN** the model treats it as unknown
- **AND** the report does not render an epoch finish date

#### Scenario: Zero scenario start

- **WHEN** a scenario's selected start carries a zero-seconds timestamp
- **THEN** the scenario shows no start time or `1970` date
- **AND** a real scenario timestamp still renders the existing value

#### Scenario: Machine outputs unchanged

- **WHEN** a run has no usable start time
- **THEN** the JSON summary, CI text and email are unchanged
- **AND** they gain no date field or placeholder

### Requirement: Use the later start on a full attempt tie

When two `testCaseStarted` envelopes for one pickle have the same attempt number
and the same timestamp, the report and the JSON summary SHALL use the later
envelope in input order. A higher attempt number or a later timestamp SHALL keep
the existing precedence. The selected start SHALL supply the rendered status,
attempt, timestamps, attachments and summary row.

#### Scenario: Equal attempt and empty timestamps

- **WHEN** a pickle has two starts with attempt 0 and empty timestamps, the
  first failed and the second passed
- **THEN** the report shows the scenario as passed
- **AND** the summary entry is passed
- **AND** the selected start is the second one

#### Scenario: Distinct attempt

- **WHEN** two starts have different attempt numbers
- **THEN** the higher attempt wins as before
- **AND** the tie rule does not apply

#### Scenario: Distinct timestamp

- **WHEN** two starts have the same attempt and different timestamps
- **THEN** the later timestamp wins as before
- **AND** the tie rule does not apply

#### Scenario: Three starts on a tie

- **WHEN** three starts share the same attempt and timestamp
- **THEN** the last start in input order is selected
- **AND** the report and summary agree

### Requirement: Keep local user paths out of display URIs

For an absolute path or file URL, the display URI in the report, JSON summary
and copied failure text SHALL NOT contain a local user name that follows a
plain or percent-encoded `Users`, `home` or `Documents and Settings` segment.
The analysis SHALL drop every matching home segment plus the next segment
wherever they occur, including a trailing home segment, and SHALL use the
`/features/` marker or the last three remaining segments without a drive prefix.

#### Scenario: POSIX file URL

- **WHEN** a scenario URI is `file:///home/<user>/proj/features/login.feature`
- **THEN** the display URI is `features/login.feature`
- **AND** the HTML, the `--json` `uri` field and the copied failure text contain
  no `<user>`

#### Scenario: Single-slash and localhost file URLs

- **WHEN** a scenario URI is `file:/home/<user>/proj/login.feature` or
  `file://localhost/home/<user>/proj/login.feature`
- **THEN** the display URI is `proj/login.feature`
- **AND** no surface contains the user name

#### Scenario: Remote file URL and UNC path

- **WHEN** a scenario URI is `file://server/share/home/<user>/proj/login.feature`
  or `//server/share/Users/<user>/proj/login.feature`
- **THEN** the display URI is `share/proj/login.feature`
- **AND** no surface contains the user name

#### Scenario: WSL mount path

- **WHEN** a scenario URI is `/mnt/c/Users/<user>/proj/login.feature`
- **THEN** the display URI is `proj/login.feature`
- **AND** no surface contains the user name

#### Scenario: Windows file URL

- **WHEN** a scenario URI is `file:///C:/Users/<user>/proj/login.feature`
- **THEN** the display URI is `proj/login.feature`
- **AND** no surface contains the user name or the `C:` drive prefix

#### Scenario: Home segment below another directory

- **WHEN** a scenario URI is `/srv/home/<user>/proj/login.feature`
- **THEN** the display URI is `srv/proj/login.feature`
- **AND** no surface contains the user name

#### Scenario: Absolute path without a features marker

- **WHEN** a scenario URI is `/home/<user>/work/proj/login.feature`
- **THEN** the home segment and `<user>` are dropped
- **AND** the remaining last-three path segments are shown
- **AND** no surface contains the user name

#### Scenario: Legacy adapter applies the home rule

- **WHEN** a legacy JSON feature URI is `file:///home/<user>/proj/login.feature`
- **THEN** the normalised URI does not contain `<user>`
- **AND** the report, `--json` and copied text use that normalised URI

#### Scenario: Shortened URI remains escaped and offline

- **WHEN** a shortened URI contains HTML-like text
- **THEN** it renders as escaped text
- **AND** the report makes no network request

### Requirement: Resolve encoded and dot path forms before the home rule

Display-URI analysis SHALL canonicalize then redact once through fixed-point strict-UTF-8 decoding with gap transparency (`%HH` and leading-GAP retention), a terminal/control state machine, and one scheme/authority/path and `file:`/drive/UNC/dot/home pass. It SHALL be linear, idempotent, stateless and shared by `displayUri`/`analyzePath`; relative paths are never home/drive/file/dot-redacted, absolute forms emit canonical decoded visible text, and raw log/model/compat URIs stay unchanged.

#### Scenario: Percent-encoded separators

- **WHEN** a scenario URI is `file:///home/<user>%2Fproj%2Flogin.feature` or
  `file:///C:%5CUsers%5C<user>%5Cproj/login.feature`
- **THEN** the display URI is `proj/login.feature`
- **AND** no surface contains the user name
- **AND** `displayUri(displayUri(uri))` equals the display URI

#### Scenario: Leading encoded separator

- **WHEN** a scenario URI is
  `file:%2Fhome%2F<user>%2Fproj%2Flogin.feature` or
  `file:%5Chome%5C<user>%5Cproj%5Clogin.feature`
- **THEN** the display URI is `proj/login.feature`
- **AND** no surface contains the user name

#### Scenario: Percent-encoded home segment

- **WHEN** a scenario URI is `file:///%68ome/<user>/proj/login.feature`,
  `file:///%55sers/<user>/proj/login.feature` or
  `file:///C:/Documents%20and%20Settings/<user>/proj/login.feature`
- **THEN** the display URI is `proj/login.feature` for the home forms
- **AND** a surviving encoded segment in an absolute URI is decoded
  (`file:///home/<user>/proj/%68ello.feature` displays `proj/hello.feature`)

#### Scenario: Dot segments before the home pair

- **WHEN** a scenario URI is `file:///home/./<user>/proj/login.feature`,
  `file:///home/%2e/<user>/proj/login.feature` or
  `file:///home/<user>/%2e%2e/<user>/proj/login.feature`
- **THEN** the display URI is `proj/login.feature`
- **AND** no surface contains the user name
- **AND** a `..` segment cannot cancel a home root or restore a dropped user
- **AND** an all-dot+space segment is skipped when its first visible non-gap
  token after trimming is `.` (exact visible whitespace set in `design.md`
  §5.3.2; tab/LF/CR are removed controls, not trim whitespace)

#### Scenario: Relative paths are never redacted

- **WHEN** a relative URI contains gaps, dots, home/drive/file-looking
  segments or valid escapes, for example `home/alice/\u0007proj/login.feature`,
  `home/\u0007alice/./proj/../login.feature`,
  `C:Users/\u0007alice/proj/login.feature`,
  `features/file:\u0007home/alice/proj/login.feature`,
  `features\login.feature`, `.\features\login.feature`,
  `features/caf%C3%A9.feature`, `features/login%20x.feature`,
  `a\u0007/b` or `a\u0007/Users/alice/proj/login.feature`
- **THEN** the display URI is canonical visible text trimmed at both ends
  (`home/alice/proj/login.feature`, `home/alice/./proj/../login.feature`,
  `C:Users/alice/proj/login.feature`,
  `features/file:home/alice/proj/login.feature`, `features/login.feature`,
  `./features/login.feature`, `features/café.feature`,
  `features/login x.feature`, `a/b`,
  `a/Users/alice/proj/login.feature`)
- **AND** no home/drive/file/dot redaction is applied and `parts` is `[]`;
  `a\u0007/b` is not a drive token because the colon must be visible
- **AND** `analyzePath` returns `{ absolute: false, path: emitted, parts: [] }`
  (for example `features\login.feature` -> `{ absolute: false, path:
  'features/login.feature', parts: [] }`, `a\u0007/b` ->
  `{ absolute: false, path: 'a/b', parts: [] }`)
- **AND** a relative URI whose canonical visible text equals the input
  (`features/login.feature`, `./features/login.feature`,
  `home/<user>/proj/login.feature`, `features/%FF.feature`,
  `http://host/path`, `""`) stays byte-identical (scheme-like relative input is
  not guard-stripped) with `analyzePath` `{ absolute: false, path: input,
  parts: [] }`
- **AND** a `file:` scheme form without a slash is an absolute/file form:
  `file:home/<user>` displays `""` and
  `file:home/<user>/proj/login.feature` displays `proj/login.feature`

#### Scenario: Authority userinfo

- **WHEN** a scenario URI is
  `file://<user>@localhost/home/<user>/proj/login.feature`, a gap-bearing
  authority/userinfo form such as
  `file://alice\u001b[0@localhost/home/<user>/proj/login.feature` or
  `file://<user>\u001b[0@localhost/home/<user>/proj/login.feature`, a hidden
  home-root authority such as
  `file://Use\u0007rs/alice/proj/login.feature`,
  `file://h\u0007ome/alice/proj/login.feature`,
  `//Use\u0007rs/alice/proj/login.feature`,
  `file://Use/rs\u0007@localhost/alice/proj/login.feature`,
  `file://alice@h\u0007ome/alice/proj/login.feature`,
  `@`-boundary `file://Use\u0007rs@localhost/alice/proj/login.feature`,
  `file://h\u0007ome@localhost/alice/proj/login.feature`,
  `//Use\u0007rs@localhost/alice/proj/login.feature`,
  `file://alice@h\u0007ome@localhost/alice/proj/login.feature`,
  `file://Use\u0007rs@localhost/alice`,
  `file://h\u0007ome/proj/login.feature`,
  `file://Use\u0007rs/share/proj/login.feature`,
  `file://Use\u0007rs/../alice/proj/login.feature`,
  `file://Use\u0007rs/./alice/proj/login.feature`,
  `file://Use\u0007rs/C:/alice/proj/login.feature`,
  `file://Use\u0007rs/\u0007/alice/proj/login.feature`,
  `file://Use\u0007rs@localhost/../alice/proj/login.feature`,
  `file://Use\u0007rs` or `file://Use\u0007rs/alice`, an
  encoded-separator userinfo form such as
  `file://alice%5C%40localhost%5Chome%5Calice%5Cproj`,
  `file://alice%2F%40localhost%2Fhome%2Falice%2Fproj%2Flogin.feature`,
  `file://alice%2Fbob%40localhost/login.feature`,
  `file://alice%2Fbob%40localhost/home/alice/proj/login.feature` or
  `file://alice%5Cbob%5C%40localhost`, or an ordinary path contains `@` such as
  `file:///home/alice/proj/login%40x.feature`,
  `file:///home/alice/proj/@scope/pkg/login.feature` or
  `file://localhost%5Chome%5C<user>%5Cproj/login%40x.feature`
- **THEN** literal `userinfo@host` in authority segment `0` is ignored, the
  gap-bearing authority region is dropped without emitting its tokens, and the
  encoded-separator fold
  applies when segment `0` is non-empty and the first later segment `k >= 1`
  containing a visible `@` exists (folding segments `0..k` through the last `@`
  into userinfo and host and dropping the userinfo), unless a home/Users/
  Documents marker appears among segments `0..k-1` (then the `@` is ordinary
  path), so no credentials/user name are emitted as host or first path segment;
  any `GAP` in the authority region drops the whole region, and if the joined
  authority-region tokens (segments `0..k` ignoring separators, edge visible
  whitespace trimmed) or the host tokens contain a home/homePrefix
  marker (`home`, `Users`, `Documents and Settings`, trailing visible
  dots/spaces ignored), with a visible `@` treated as a marker boundary (split
  the joined authority-region tokens and host tokens on every visible `@` and
  test each resulting part gap-tolerantly as a standalone candidate: part edge
  ends the marker, trailing dots/spaces and `GAP` tokens allowed, empty parts
  ignored, so marker matching ignores surrounding userinfo), the hidden
  authority still counts as a home root: a
  synthetic home segment is prepended after the dropped authority, before the
  path tokens, so empty/GAP-only/whitespace/dot segment skipping, `..`
  resolution with home-root protection and drive/file + `mnt`+letter removal
  run first, and the home-pair rule then drops the synthetic home, any
  immediately following home/homePrefix segments and the next surviving path
  segment as the user (surviving = after segment skipping, dot/`..` resolution
  and removal passes; privacy-first over-drop)
- **AND** the hidden home-root examples display `proj/login.feature` with
  `absolute: true` and parts `['proj','login.feature']`
  (`file://Use\u0007rs/alice/proj/login.feature`,
  `file://h\u0007ome/alice/proj/login.feature`,
  `//Use\u0007rs/alice/proj/login.feature`,
  `file://Use/rs\u0007@localhost/alice/proj/login.feature`,
  `file://alice@h\u0007ome/alice/proj/login.feature`,
  `@`-boundary `file://Use\u0007rs@localhost/alice/proj/login.feature`,
  `file://h\u0007ome@localhost/alice/proj/login.feature`,
  `//Use\u0007rs@localhost/alice/proj/login.feature`,
  `file://alice@h\u0007ome@localhost/alice/proj/login.feature`,
  pipeline-order `file://Use\u0007rs/../alice/proj/login.feature`,
  `file://Use\u0007rs/./alice/proj/login.feature`,
  `file://Use\u0007rs/C:/alice/proj/login.feature`,
  `file://Use\u0007rs/\u0007/alice/proj/login.feature`,
  `file://Use\u0007rs@localhost/../alice/proj/login.feature`), with
  `file://h\u0007ome/proj/login.feature` -> `login.feature` (`absolute: true`,
  parts `['login.feature']`), `file://Use\u0007rs`,
  `file://Use\u0007rs/alice` and `file://Use\u0007rs@localhost/alice` ->
  `""` (`absolute: true`, parts `[]`), and
  privacy-first over-drop `file://Use\u0007rs/share/proj/login.feature` ->
  `proj/login.feature`;
  the existing hidden-authority examples
  `file://alice\u001b[0@localhost/home/<user>/proj/login.feature` and
  `file://<user>\u001b[0@localhost/home/<user>/proj/login.feature` stay
  `proj/login.feature` because the CSI consumes `@`, no visible `@` boundary
  applies, and their authority tokens/host do not match a home
  marker
- **AND** ordinary path `@` is preserved: the three ordinary examples display
  `proj/login@x.feature`, `@scope/pkg/login.feature` and
  `proj/login@x.feature`
- **AND** the authority/fold examples display `proj/login.feature` (or `proj`
  for the shorter example); the split pre-`@` repros display `login.feature`
  (`parts: ['login.feature']`), `proj/login.feature` (`parts:
  ['proj','login.feature']`) and `""` (`parts: []`), all with `absolute: true`
  and no `alice`, `bob` or `@localhost`

#### Scenario: CSI drive-colon guard and gap-aware drive matching

- **WHEN** a scenario URI is `a\u001b[%3A/Users/alice/proj/login.feature`,
  `a\u001b[%3A/home/alice/proj/login.feature`,
  `a\u001b[0%3A/Users/alice/proj/login.feature`,
  `a%1B[%3A/Users/alice/proj/login.feature`,
  `a%1B[%3A%5CUsers/alice/proj/login.feature`,
  `a\u001b[0C%3A/Users/alice/proj/login.feature`,
  `\u001b[0C%3A/Users/alice/proj/login.feature`,
  `a\u001b[%3A%5CUsers%5Calice%5Cproj%5Clogin.feature`,
  `a\u001b[%3A\u0007/Users/alice/proj/login.feature`,
  `a\u001b[%3A\u001b[0m/Users/alice/proj/login.feature` or
  `\u001b[0f%69le:/home/<user>/proj/login.feature`, or relative
  `a\u0007/b` / `a\u0007/Users/alice/proj/login.feature`
- **THEN** a visible `:` inside CSI followed gap-transparently by `/` or `\`
  (skipping removable controls/escape spans between `:` and the separator)
  aborts before `:`, a completed CSI before `:/`/`:\` leaves a gap that
  supplies the drive letter gap-tolerantly, and a leading `GAP` is retained to
  supply a swallowed drive or `file:` letter; `GAP` substitution for
  `[A-Za-z]:`/`file:` is restricted to swallowed letters with a visible colon
- **AND** the CSI/`file:` examples display `proj/login.feature` with
  `absolute: true`, `parts: ['proj','login.feature']` and no `alice`
- **AND** relative `a\u0007/b` displays `a/b` and
  `a\u0007/Users/alice/proj/login.feature` displays
  `a/Users/alice/proj/login.feature`, both with `absolute: false` and
  `parts: []`

#### Scenario: Multi-layer decoding and canonical decoded display

- **WHEN** a URI uses five or more encoded layers or an encoded absolute
  segment (for example `file:///%2525252568ome/<user>/proj/login.feature`,
  `file://<user>%2525252540localhost/home/<user>/proj/login.feature`,
  `file:///home/<user>/proj/caf%C3%A9.feature`,
  `file:///home/<user>/proj/login%20x.feature`)
- **THEN** all valid layers resolve to a fixed point and the display URI is
  canonical decoded visible text (`proj/login.feature`, `proj/café.feature`,
  `proj/login x.feature`)
- **AND** `analyzePath` returns `{ absolute: true, path, parts }` with redacted
  parts and canonical analysis path (`file:///home/<user>/proj/login.feature` ->
  `{ absolute: true, path: '///home/<user>/proj/login.feature', parts:
  ['proj','login.feature'] }`)
- **AND** no user name remains and invalid literal bytes stay literal

#### Scenario: Drive, mount and WSL removal order

- **WHEN** a URI combines a drive token and a WSL mount, for example
  `file:///C:/mnt/c/Users/<user>/proj/login.feature`,
  `/C:/mnt/c/Users/<user>/proj/login.feature`,
  `//mnt/c/Users/<user>/proj/login.feature` or
  `file:/mnt/c/Users/<user>/proj/login.feature`
- **THEN** drive/file segments are removed before the `mnt`+letter check, then
  the home pair is removed
- **AND** every example displays `proj/login.feature` with parts
  `['proj','login.feature']` and no user name

#### Scenario: Controls and unterminated terminal sequences

- **WHEN** an absolute URI contains ANSI/OSC/C1/C0/Cf/Cs/bidi controls, a
  hidden marker across escape spans (`file:///ho\u001b[0me/<user>/...`), a
  malformed CSI aborted by a control, a lone UTF-16 surrogate, a gap-absorbed
  UTF-8 sequence (`%C3%07%A9`, `%C3%07%28`) or GAP-split escape
  (`%4\u00071`, `%C3%\u0007A9`) or an unterminated 7-bit/8-bit string
  introducer
- **THEN** complete escapes/controls are removed, lone surrogates are removed,
  gap-aware matching restores hidden markers and drops user fragments, and
  malformed abort cases do not leak a suffix (`proj/login.feature`)
- **AND** `%C3%07%A9` displays `é`, `%C3%07%28` displays `%C3(`, `%4\u00071`
  displays `A` (inside a path/segment), `%C3%\u0007A9` displays `é`, and
  unterminated string sequences consume the remainder (`""` for the home form,
  `server` for the UNC form)

#### Scenario: Clean relative byte identity

- **WHEN** a relative URI is analyzed whose canonical visible text equals the
  input, such as `features/login.feature`, `features/%FF.feature`,
  `./features/login.feature`, `home/<user>/proj/login.feature`,
  `http://host/path` or `""`
- **THEN** the display URI is byte-identical to the input and idempotent
  (scheme-like `http://host/path` is relative and not guard-stripped)
- **AND** `analyzePath` returns `{ absolute: false, path: input, parts: [] }`
- **AND** relative URIs with valid escapes/backslashes/controls emit canonical
  visible text without home/drive/file/dot redaction (see the relative scenario)

#### Scenario: Gap transparency inside percent escapes and malformed input

- **WHEN** a URI has a GAP inside a `%HH` escape or between escape triples
  (`features/%4\u00071.feature`, `features/%\u000741.feature`,
  `%C3%\u0007A9`, `%C3%07%A9`, `%C3%07%28`)
- **THEN** `%HH` recognition is gap-transparent and the internal/between GAPs
  are absorbed, yielding `features/A.feature`, `features/A.feature`, `é`, `é`
  and `%C3(` respectively with fixed-point decoding
- **AND** invalid escapes/UTF-8 remain literal and stable and every result is
  idempotent (no GAP remains inside or between triples)

#### Scenario: Linear cost and unchanged evidence

- **WHEN** a URI of many malformed `%` segments, nested encodings or repeated
  escape spans is analyzed
- **THEN** analysis stays within the linear-time/memory budget and deterministic
  (pending percent/UTF-8 buffers bounded; token stack O(n) may hold long `GAP`
  runs)
- **AND** attachment/log bodies, raw model URIs and compatibility raw URIs
  remain unchanged

#### Scenario: Baseline migration

- **WHEN** an existing baseline contains old encoded, edge or
  relative-canonical display URIs
- **THEN** stored baseline URIs are re-normalised through `displayUri` when
  compared, so some old encoded URIs still match; mismatches arise only where
  the fallback feature changed or the old stored display text differs after
  re-normalisation
- **AND** old baseline fallbacks may still render stale user-name text until
  re-baselined with 0.9.0; there is no automatic migration

### Requirement: Empty display URI for a home-only absolute path

An absolute path that contains only a home directory SHALL have an empty display
URI. A trailing home segment with no segment after it SHALL be dropped too. The
display URI SHALL NOT fall back to the raw path or URI.

#### Scenario: Path that is only a home directory

- **WHEN** a scenario URI is `/home/<user>` or `/mnt/c/Users/<user>`
- **THEN** the display URI is empty
- **AND** no surface falls back to the raw path or contains the user name

#### Scenario: Trailing bare home segment

- **WHEN** a scenario URI is `/srv/home`
- **THEN** the trailing home segment is dropped
- **AND** the display URI is `srv`
- **AND** no surface contains the user name

### Requirement: Keep relative paths and the features marker stable

A relative URI SHALL stay unchanged, and the `/features/` marker and the
last-three fallback SHALL stay where they already apply. A relative path that
starts with a home segment is outside the no-user-name rule.

#### Scenario: Relative path is unchanged

- **WHEN** a scenario URI is `features/login.feature`
- **THEN** the display URI is `features/login.feature`
- **AND** the legacy normalised URI is `features/login.feature`

#### Scenario: Relative home-segment path stays out of scope

- **WHEN** a scenario URI is `home/<user>/proj/login.feature`
- **THEN** the display URI is unchanged
- **AND** the no-user-name rule does not apply to it

### Requirement: Use the display URI for the model feature name

The report model and summary SHALL use `displayUri` for source URIs and feature-name fallback: a featureless Messages input uses the display URI or stable `Feature` when the display URI is empty; a named real feature keeps its name; ordinary named real-feature inputs stay byte-identical to 0.8.0; a real feature whose name is missing, empty or whitespace-only uses its feature document's display URI or `Feature` fallback.

#### Scenario: Model feature-name fallback

- **WHEN** the input is featureless (no AST feature) and its pickle URI is a
  file URL with a local user name
- **THEN** the report model feature row/name uses the display URI
- **AND** the summary `uri` uses the display URI and `feature` uses the same
  display-URI fallback (not `""`)
- **AND** `counts.features` includes the synthetic feature
- **AND** neither contains the local user name

#### Scenario: Empty URI fallback and named real inputs

- **WHEN** a featureless scenario has an empty URI
- **THEN** both HTML and summary use the stable `Feature` label
- **WHEN** an input has an ordinary named real Gherkin feature document
- **THEN** its feature name is unchanged from 0.8.0
- **AND** its report bytes are equal to 0.8.0

#### Scenario: Named real feature byte exceptions

- **WHEN** a named real feature contains an empty or whitespace-only scenario
  name
- **THEN** its feature name is kept
- **AND** the report bytes may differ from 0.8.0 only by the documented
  localized fallback for empty or whitespace-only scenario names (scenario
  row, incident panel, triage links, search and inline copy metadata)
- **WHEN** a named real feature has a display-URI edge handled by S9 hardening
- **THEN** its feature name is kept
- **AND** changed edge display URIs may change report bytes

#### Scenario: Nameless real feature consistency

- **WHEN** a real feature has a missing, empty or whitespace-only name,
  including pickles that resolve to it with a different URI or a duplicate
  scenario AST id
- **THEN** the model heading, HTML detail meta, summary `feature` and baseline
  identity all use the feature document's display URI, or `Feature` when that
  display URI is empty
- **AND** the first feature document wins for a duplicate URI and the last
  definition wins for a duplicate scenario AST id

#### Scenario: Old baseline re-baseline

- **WHEN** a 0.8-style baseline contains `feature: ""` for a featureless
  Messages scenario, or `feature: ""` or whitespace for a real feature whose
  name was missing, empty or whitespace-only
- **THEN** 0.9 treats it as a different feature identity
- **AND** docs/changelog instruct regenerating the baseline with 0.9.0
- **AND** there is no automatic baseline migration

### Requirement: Show a tag overview with counts

The Details view SHALL render a tag overview when at least one rendered
scenario row carries a tag. Each row SHALL show the tag, its scenario count,
its failed count and its skipped count. The overview SHALL NOT react to the
toolbar filter and SHALL be absent when no row carries a tag.

#### Scenario: Counts per tag

- **WHEN** three executed rows carry `@smoke`, two failed and one skipped
- **THEN** the `@smoke` row shows `3` scenarios, `2` failed and `1` skipped

### Requirement: Count executed rows and each tag once

The scenario and status counts SHALL cover executed rows only, matching every
other scenario count in the report; failed and skipped count those statuses
only. A tag on an unexecuted row only SHALL render with zero counts. Inherited
and duplicate tags SHALL count each affected row once.

#### Scenario: Inherited tags

- **WHEN** a feature carries `@team` and three executed scenario rows sit under
  it
- **THEN** the `@team` row shows `3` scenarios
- **AND** an outline example tag counts each executed rendered example row once

#### Scenario: Unexecuted row

- **WHEN** only an unexecuted row carries `@wip`
- **THEN** the `@wip` row shows `0` scenarios, `0` failed and `0` skipped
- **AND** the tag still appears in the tag filter

#### Scenario: No tags

- **WHEN** no rendered scenario row carries a tag
- **THEN** the tag overview heading and table are absent

#### Scenario: German report

- **WHEN** the report locale is `de`
- **THEN** the heading, note, aria-label, column labels and remainder sentence
  are German
- **AND** counts use the locale number format and tag names render verbatim

#### Scenario: Overview is not a filter

- **WHEN** a toolbar search, status filter or tag filter hides scenarios
- **THEN** the tag overview keeps its complete counts
- **AND** the tag filter keeps its option set and behaviour

### Requirement: Order and bound the tag overview

Tag rows SHALL sort by failed count descending, then by scenario count
descending, then by tag in the fixed UTF-16 code-unit order, so a failing tag is
hidden by the 50-row cap only when more than 50 tags have a failed row. The
table SHALL be capped at 50 rows and SHALL state the complete distinct tag
count when the cap hides rows.

#### Scenario: Sort order

- **WHEN** one tag has 1 failed of 2 and another has 40 passed of 40
- **THEN** the failing tag comes first
- **AND** equal failed and scenario counts order by tag in the fixed UTF-16
  code-unit order

#### Scenario: Large tag set

- **WHEN** 60 distinct tags carry scenarios and fewer than 50 have a failed row
- **THEN** the table shows 50 rows
- **AND** one sentence states `Showing 50 of 60 tags` with the complete count
- **AND** every tag with a failed row stays in the visible 50

#### Scenario: More failing tags than rows

- **WHEN** 60 tags have a failed row
- **THEN** the table shows the 50 with the highest failed count, then scenario
  count, then code-unit tag order
- **AND** the remainder sentence states the complete count

### Requirement: Render the tag overview in every form

The table SHALL render in the default, static and print forms, and the static
form SHALL need no script. At 320 px with 200 % text the table SHALL scroll
inside its panel without overflowing the page.

#### Scenario: Static report

- **WHEN** the report is rendered with `--static`
- **THEN** the tag overview is visible without a script
- **AND** the table keeps its heading, columns and counts

#### Scenario: Narrow viewport and print

- **WHEN** the report is viewed at 320 px with 200 % text zoom
- **THEN** the table scrolls inside its panel and the page does not overflow
- **AND** the print form repeats the header row and does not split a row

### Requirement: Lead the Report view with the first incident

The Report view SHALL render an incident panel when at least one executed scenario has final status `failed`, `undefined`, `ambiguous` or `pending`, resolving the first such scenario in the ordered feature/scenario list used by the triage and the index. The panel SHALL be absent when no scenario is in that set. It leads with failure context and evidence; the triage stays a compact feature index and the incident row stays a link.

#### Scenario: One failed scenario

- **WHEN** one executed scenario has final status `failed`
- **THEN** the panel renders below the toolbar and above the baseline panel and
  the triage block
- **AND** the summary names the feature and scenario, shows the `Failed` status
  and the failing step or hook label, and the reused detail renders the full
  error once
- **AND** the triage block and the feature index still render, with the triage
  acting as a compact index and omitting the duplicate lead failure excerpt

#### Scenario: All passed

- **WHEN** every executed scenario has final status `passed`
- **THEN** the panel is absent
- **AND** no empty panel or placeholder is rendered

#### Scenario: Skipped or unknown only

- **WHEN** the only non-passing scenarios are `skipped` or `unknown`
- **THEN** the panel is absent
- **AND** the triage keeps its existing attention list

#### Scenario: Undefined or ambiguous

- **WHEN** the first incident has status `undefined` or `ambiguous`
- **THEN** the panel shows the diagnostic lead in the summary
- **AND** the full detail renders the existing diagnostics

#### Scenario: Several incidents

- **WHEN** three executed scenarios are in the incident set
- **THEN** the panel resolves the first
- **AND** a localized plural line states that two more are in the incident set
  and in the list
- **AND** the triage's first-incident link points at the panel and the rest at
  their rows; the triage may list additional skipped rows beyond the incident
  set
- **AND** the others stay reachable through the triage block and the index
- **AND** no new script file is added; the existing shared client and baseline
  script behavior for filters, copy, expand/collapse, empty state, search note
  and deep-link reveal stays unchanged

#### Scenario: Mixed skipped and failed rows

- **WHEN** the run contains failed, skipped and unknown rows
- **THEN** the panel selects the first incident in the set and the remaining
  count covers the incident set only
- **AND** the triage keeps its broader attention list, including skipped

#### Scenario: Incident row is a link

- **WHEN** the panel resolves a scenario
- **THEN** that scenario's row in the index keeps its status, name, tags,
  thumbnail, duration, attachment count and `scenarioId` anchor
- **AND** its disclosure is replaced by a link to the panel labelled
  `Shown above`, wherever the grouping places it (standalone, under a rule or a
  nested outline/example row)
- **AND** its detail is not rendered a second time and its row carries no
  failure message or error block
- **AND** other rows keep their existing disclosure

#### Scenario: Filters

- **WHEN** a toolbar search, tag filter, status filter or failed-only preset
  hides the incident scenario's row
- **THEN** the client-side report hides the incident panel until its row is
  visible again
- **AND** the panel keeps rendering the incident when the active filters keep
  its row visible or when no filter is active
- **AND** the triage and source strip keep their existing client hiding
- **AND** the filtered empty state is scoped to the feature index and says no
  scenarios in the list match
- **AND** filtering does not rewrite server markup; static/no-JavaScript
  reports keep the server-rendered incident density content and ignore URL
  filters

#### Scenario: Expand and collapse controls

- **WHEN** the visitor uses the toolbar's expand or collapse control
- **THEN** it scopes to the scenario rows
- **AND** the incident panel's own state is unchanged: a default-open panel
  stays open, a user-collapsed panel stays collapsed, and its `aria-expanded`
  and label do not change (covered by an explicit e2e check)
- **AND** the controls' copy names the scenario rows, not the panel

#### Scenario: Static and print

- **WHEN** the report renders in static, print or PDF form
- **THEN** the panel renders with the same summary and detail content, static
  and print forms open every non-screenshot attachment disclosure, and no
  interactive control (toggle, copy failure or log copy) is rendered
- **AND** the row link prints as text

#### Scenario: Run-level hook failure

- **WHEN** a BeforeAll or AfterAll hook fails without a scenario in the
  incident set
- **THEN** no incident panel renders
- **AND** the existing run hooks section shows the error

### Requirement: Reuse the scenario detail as the incident evidence

The panel SHALL reuse the shared scenario detail builder for the incident scenario, keeping chronological steps and hooks, passed-hook grouping, diagnostics, doc strings, data tables, step/hook/extra attachments, earlier attempts and copy actions; it SHALL NOT introduce a parallel evidence renderer. Incident-reused detail SHALL omit repeated feature, attempt, start and grouped-scenario metadata, render each full step or hook error once, and follow the incident attachment default.

#### Scenario: Chronological detail

- **WHEN** the incident has hooks and steps
- **THEN** the detail orders them by their existing `order`
- **AND** a failed After hook appears after the steps
- **AND** passed hooks stay in the existing collapsed group

#### Scenario: Copy actions

- **WHEN** the incident detail renders the copy failure or copy log controls
- **THEN** the failure control copies the failure text from the panel scope
- **AND** the copied failure text keeps the feature title, scenario name,
  example facts and full error message
- **AND** the log control stays visible beside its collapsed log disclosure and
  copies the log from that wrapper, not the panel's first error block
- **AND** the existing client resolves the panel copy scope only for the
  failure text

#### Scenario: Failed step

- **WHEN** a step fails with a message
- **THEN** the summary names the failing step and the detail marks that step
  and renders the full message once
- **AND** passed steps keep their markers and durations

#### Scenario: Step without a message

- **WHEN** a failed step carries no message
- **THEN** the summary shows the step text and status
- **AND** no empty error block renders

#### Scenario: No evidence

- **WHEN** the incident scenario has no attachments
- **THEN** the panel renders the localized no-evidence line above the detail
- **AND** no empty attachment block renders

#### Scenario: Screenshot evidence

- **WHEN** the scenario has an image attachment and text or log attachments
- **THEN** the panel renders the image inline through the existing safe
  attachment path
- **AND** non-screenshot text, JSON, URI-list and log attachments follow the
  collapsed-by-default incident contract
- **AND** video and skipped path attachments keep their existing rendering and
  notices

#### Scenario: Long scenario

- **WHEN** the scenario has many steps
- **THEN** the summary (feature, scenario, status, step count, metadata, first
  failing step or hook label, diagnostic or status lead and baseline badge) is
  the above-the-fold minimum
- **AND** the full detail follows in the existing order with the full error
  text in the failed step
- **AND** passed hooks stay collapsed

#### Scenario: Baseline badge

- **WHEN** the scenario carries a baseline change
- **THEN** the panel shows the existing change badge and label

#### Scenario: Outline example

- **WHEN** the incident is an outline example
- **THEN** the panel names the example row and the row anchor still works
- **AND** the reused detail omits the repeated grouped-scenario metadata line

#### Scenario: Escaping

- **WHEN** the scenario name, step text, error, tag or source contains HTML
- **THEN** the panel escapes it and renders it verbatim

#### Scenario: German report

- **WHEN** the report locale is `de`
- **THEN** the heading, badges, row label, no-evidence line and remaining count
  are German
- **AND** plurals use the existing ICU convention
- **AND** test data stays verbatim and no catalog key is added or changed

### Requirement: Apply the Incident review visual language

The report shell SHALL use the Incident review visual language: chart-neutral
paper and ink, one system sans for UI, mono for measurements, timestamps,
error text, paths, source, tags and code, compact chips, one-pixel rules, and
no new elevated or shadowed containers. The Report, Details, Trends, static and
print forms SHALL inherit the same tokens.

#### Scenario: Shared tokens

- **WHEN** the report renders any view
- **THEN** the shell, Details panels, Trends, baseline and tag styles use the
  shared tokens
- **AND** no new elevated or shadowed container is added
- **AND** existing full-border panels keep a full border and the shared 6 px
  radius, with the lightbox exempt from the radius/shadow assertion

### Requirement: Present the incident panel as a bordered block

The incident panel SHALL be a full-border tinted block with the reused detail,
not a one-sided accent bar.

#### Scenario: Bordered incident panel

- **WHEN** the incident panel renders
- **THEN** it has a full border and a tinted background
- **AND** no one-sided accent bar is used

#### Scenario: Light, dark and print

- **WHEN** the report renders in light, dark or print
- **THEN** the same roles map to contrast-safe values on paper, surface-2 and
  surface-3, including the status text
- **AND** status remains readable without colour

#### Scenario: Narrow viewport and zoom

- **WHEN** the report renders at 320 px or 200 % text zoom
- **THEN** the panel and the reused detail wrap without horizontal page scroll
- **AND** the row link and the panel are keyboard reachable

#### Scenario: Offline

- **WHEN** the report is opened offline
- **THEN** the panel and its styles load from the single file
- **AND** no network request is made

### Requirement: Carry the bundled component notice in the report

A report that embeds the client script SHALL carry the full MIT notice of every
third-party component bundled into that script as exactly one HTML comment at
the end of `<body>`, after the last element and outside every `<script>`. A
static report SHALL NOT carry the notice because it embeds no client script.
The notice SHALL name the component and its version and SHALL contain the
copyright and permission text of the installed license.

#### Scenario: A scripted report carries the notice

- **WHEN** a report is rendered without `--static`
- **THEN** the HTML contains one comment with the bundled component name,
  version, copyright line and the full MIT permission text
- **AND** the comment sits after the last element and outside every script
  element, so the CSP hashes are unchanged

#### Scenario: A static report stays clean

- **WHEN** a report is rendered with `--static`
- **THEN** it contains no third-party notice comment
- **AND** its characterization hash is the same as before the change

#### Scenario: A dependency bump cannot leave a stale notice

- **WHEN** the installed bundled component version or license text changes
  without the notice text and the package notice file changing with it
- **THEN** the unit test fails
- **AND** the failure names the component

#### Scenario: The rendered notice is the guarded constant

- **WHEN** the notice block is extracted from a rendered report
- **THEN** it equals the exported notice constant exactly
- **AND** the constant and the package notice file both contain the installed
  license text and the component line with the installed version

### Requirement: Keep the toolbar controls inside the shell

At 320 px with 200 % text the toolbar expand and collapse controls SHALL wrap
inside the toolbar, and the page SHALL NOT overflow horizontally. At 1440 px
both controls SHALL stay on the toolbar line, end-aligned. The existing
sub-900 px layout is unchanged.

#### Scenario: Narrow screen with 200 % text

- **WHEN** the report is viewed at 320 px with 200 % text
- **THEN** the expand block's left and right edges stay inside the toolbar's
  content box
- **AND** the document's scroll width does not exceed the window width by more
  than one pixel

#### Scenario: Desktop layout unchanged

- **WHEN** the report is viewed at 1440 px with 100 % text
- **THEN** both controls stay on one line at the end of the toolbar
- **AND** their top edges are equal and the last control's right edge aligns
  with the toolbar's right edge

#### Scenario: Static report

- **WHEN** the report is rendered with `--static`
- **THEN** no toolbar or expand markup is rendered
- **AND** the only expected byte change is in the inlined stylesheet

### Requirement: Show configured-root skips through the existing notice

When explicit roots skip final-attempt path attachments, the HTML report SHALL
show them through the existing run-level and per-scenario skipped-attachment
notices with their existing reasons, including the localized
`outside the allowed roots` reason. It SHALL add no markup, CSS, catalog key or
client bytes.

#### Scenario: Out-of-root attachment notice

- **WHEN** a final-attempt attachment is skipped because its target is outside
  every configured root
- **THEN** the scenario detail shows the existing notice and an entry naming
  the sanitized attachment and the reason `outside the allowed roots`
- **AND** the run-level skipped-attachment notice shows the count
- **AND** the notice is present in print and static forms

#### Scenario: No report byte change when all read attachments lie in both root sets

- **WHEN** every path attachment resolves inside both the explicit roots and the
  default roots, so both the explicit-roots run and the default-roots run read
  the same attachment set
- **THEN** the report HTML bytes equal the same run using the default roots
- **AND** no new markup, style, catalog key or client script is present

#### Scenario: Different root sets change only attachments and skip notices

- **WHEN** an explicit-roots run reads a different attachment set than the
  default-roots run
- **THEN** only the embedded attachments and the existing skip notices differ

### Requirement: Never render configured root paths

The HTML report and its search data SHALL NOT render, embed or persist
configured root paths introduced by this option. This option SHALL introduce no
configured root paths into any output. Existing handling of producer-written
report text (B-068) is unchanged. Skip entries SHALL carry only sanitized
attachment names and existing reasons.

#### Scenario: Root path is not rendered

- **WHEN** an explicit configured root path is used and a skip occurs
- **THEN** the configured root path introduced by the option does not appear in
  the HTML or its search data
- **AND** only the sanitized attachment name and existing reason appear

### Requirement: Keep skipped-attachment accounting consistent under explicit roots

Outside-root skips under explicit roots SHALL keep existing accounting:
`skippedAttachments`, the HTML notice and manifest `warnings.skippedAttachments`
SHALL agree; summary attachment counts/bytes, CI text, email and history
aggregate totals SHALL include only embedded final attachments. Schemas SHALL
stay unchanged and SHALL contain no new skip or root field.

#### Scenario: Counts agree across surfaces

- **WHEN** a run with configured roots skips one final-attempt attachment
- **THEN** the HTML notice, the manifest `warnings.skippedAttachments` and the
  API's `skippedAttachments` report the same count
- **AND** the summary attachment counts/bytes exclude the skipped attachment
- **AND** the history aggregate excludes it and contains no root path

#### Scenario: No new machine fields

- **WHEN** a summary, manifest, email, CI text or history file is produced with
  configured roots
- **THEN** its schema version and keys are unchanged
- **AND** no configured root path, skipped-attachment name or new skip field is
  added to it

### Requirement: Show named new failures and fixed scenarios in the baseline panel

When a baseline is supplied, the Report comparison panel SHALL render localized `New failures` and `Fixed` lists in addition to existing counts and `notInThisRun`, showing at most 10 entries each from the summary arrays (escaped text, no links) with remaining-count/`--json` note, complete counts unchanged, no-JS/static/print support, 320 px/200% wrapping, and conditional CSS; no-baseline HTML SHALL stay byte-identical.

#### Scenario: Named lists are shown

- **WHEN** a baseline comparison has new failures and fixed rows
- **THEN** the panel lists the new failures under the localized "New failures"
  heading and fixed rows under "Fixed"
- **AND** each row shows feature, name, optional example and current status
- **AND** entries are escaped text and not links
- **AND** the existing counts and "Not in this run" list remain unchanged

#### Scenario: Caps and ordering

- **WHEN** there are 15 new failures and 12 fixed rows
- **THEN** each panel list shows 10 entries in the summary array order
- **AND** it states how many more are in the JSON summary and names `--json`
- **AND** the counts list still shows 15 and 12
- **AND** no dead "more" control is rendered

#### Scenario: Static, print, no-JS and narrow viewport

- **WHEN** the report is static, printed, opened without JavaScript or rendered
  at 320 px with 200 % text zoom
- **THEN** both lists and their remaining-count notes are visible
- **AND** the page does not overflow horizontally
- **AND** no client script is required to read the lists

#### Scenario: Localized and hostile text

- **WHEN** the locale is German and a baseline feature/name/URI contains HTML,
  script text, controls or bidi marks
- **THEN** the headings use the German catalog
- **AND** dynamic text is control-stripped and escaped as inert text
- **AND** no path, link or script is created

#### Scenario: Baseline absent

- **WHEN** a report is rendered without a baseline
- **THEN** no new-failure/fixed list markup or baseline CSS appears
- **AND** the HTML is byte-identical to 0.8.0

### Requirement: Offer a baseline change filter

When a baseline is supplied, the Report toolbar SHALL offer a localized change filter (All default, New failures, Fixed, Changed) where Changed matches any scenario with a `change` value. It SHALL combine with existing filters by AND, hide empty groups, update the live count, persist via `?change=` (invalid removed), be omitted in static mode and work by keyboard at 320 px/200%. Its assets SHALL be baseline-conditional so no-baseline bytes/client bundle stay identical.

#### Scenario: Filter options and AND semantics

- **WHEN** a user selects New failures on a baseline report
- **THEN** only scenarios whose change is `new-failure` and that pass the active
  search/status/tag filters remain visible
- **AND** features, rules and outlines with no remaining rows are hidden
- **AND** the live count reports the matching scenario count
- **AND** the comparison panel keeps its whole-run counts and lists

#### Scenario: Changed option

- **WHEN** Changed is selected
- **THEN** scenarios with `new-failure`, `fixed`, `still-failing` or `added`
  remain visible
- **AND** scenarios with no `change` value are hidden

#### Scenario: URL state and reload

- **WHEN** the filter is set to `fixed` and the page is reloaded with
  `?change=fixed`
- **THEN** the Fixed filter is restored
- **AND** combining with `query`, `tag` and `hide` parameters works
- **AND** when the URL also contains a scenario hash hidden by that `?change=`
  filter, the D1 scenario-hash conflict carve-out in `Reveal filter-hidden
  scenario hashes deterministically` applies
- **AND** an unknown `change` value is ignored/removed without breaking other
  parameters

#### Scenario: No baseline and static mode

- **WHEN** a report has no baseline
- **THEN** no change-filter control, CSS hook or baseline script is present
- **AND** the HTML and client bundle bytes matched 0.8.0 at the 0.9.0
  baseline-slice introduction; later approved shared-client script changes
  (including 0.9.1 client fixes) re-pin report/client bundle hashes under the
  byte-scope rules
- **WHEN** a baseline report is rendered with `--static`
- **THEN** the change-filter control is absent and all rows remain visible
- **AND** the static report needs no script for its content

#### Scenario: Keyboard and narrow viewport

- **WHEN** the change filter is used by keyboard or viewed at 320 px and 200 %
  text zoom
- **THEN** every option is reachable/activatable with visible focus
- **AND** the toolbar wraps without horizontal page overflow

### Requirement: Show slowest scenarios when requested

With `--slowest <n>` (or `slowest: n`), the Report SHALL render at most `n` executed non-skipped scenarios by `durationMs` descending with rank, feature, label, status, duration, source, anchors. It SHALL add no script, work in static/print/320 px and keep rows whole in print/PDF without changing screen/triage layout. Without it no slowest markup or option-specific CSS is emitted; shared report-shell CSS changes (including `.slowestItem`) are in `REPORT_CSS` per report and re-pin default bytes.

#### Scenario: Top slowest ordering

- **WHEN** five executed scenarios have durations 10, 50, 50, 30 and 0 ms and
  `--slowest 3` is used
- **THEN** the section lists the 50 ms rows (in summary order for the tie),
  then the 30 ms row
- **AND** the 10 ms, unexecuted and skipped-status rows are absent
- **AND** each entry links to its existing scenario anchor and shows feature,
  scenario label, status, duration and source

#### Scenario: German and hostile text

- **WHEN** the locale is German and a feature/scenario contains HTML/controls
- **THEN** the heading, note and accessibility labels are German
- **AND** dynamic text is escaped inertly and rendered verbatim as text

#### Scenario: Static, print, no-JS and narrow viewport

- **WHEN** the report is static, printed unfiltered or opened without JavaScript at 320 px with 200 % text zoom
- **THEN** the section is visible with its entries and links
- **AND** a filter-hidden slowest panel (active shared filter or non-`all` `change` filter) stays hidden in print via `[hidden]` styling
- **AND** the page does not overflow horizontally

#### Scenario: No option and no executed scenarios

- **WHEN** `--slowest` is absent
- **THEN** no slowest section or option-specific CSS is emitted; shared
  report-shell CSS changes (including the `.slowestItem` print selector) are
  part of `REPORT_CSS` in every report and re-pin default report bytes
- **WHEN** `--slowest 5` is used on a run with no executed scenarios or only
  skipped-status scenarios
- **THEN** the section is omitted rather than rendering an empty list
- **WHEN** `--slowest 5` is used on a run with two executed scenarios
- **THEN** the localized note reports `{count}` = 2 (shown rows), not 5

#### Scenario: Slowest rows avoid print page breaks

- **WHEN** a report with `--slowest` is printed in print media or exported with `--pdf`
- **THEN** every slowest row is marked with the slowest-scoped class and has computed `break-inside: avoid`
- **AND** a slowest row does not split across printed pages
- **AND** ordinary triage rows keep their default print break behavior and screen layout is unchanged

### Requirement: Render featureless Messages scenarios as a visible feature

The Report view SHALL render featureless Messages scenarios under the synthetic feature from `input-formats`: feature row with display-URI/`Feature` name, status, counts and bar over executed scenarios, with scenario rows (including failures) visible. Exception-first order, tags, matrix, tag overview, triage, incident panel and anchors SHALL include it consistently without duplicating real features; ordinary fixtures SHALL keep byte-identical HTML.

#### Scenario: Failed featureless scenario visible

- **WHEN** a featureless Messages input contains a failed and a passed scenario
- **THEN** the Report view shows one feature row and both scenarios
- **AND** the failed scenario is open/visible without a missing feature
- **AND** the feature counts, matrix, tag overview and triage include the
  executed scenarios

#### Scenario: Featureless incident and anchors

- **WHEN** the first incident belongs to a featureless scenario
- **THEN** the incident panel, triage link and scenario row anchor all resolve
- **AND** the incident metadata and row source display the de-homed URI fallback
- **AND** no absolute local path or user name is shown

#### Scenario: Empty URI fallback

- **WHEN** a featureless scenario has an empty URI
- **THEN** it renders under the stable `Feature` fallback name
- **AND** summary and HTML agree on the fallback

### Requirement: Label the final attempt for retried scenarios

For a scenario with rendered earlier attempts, the scenario detail metadata and
the incident panel metadata SHALL show the localized "Final attempt" label
instead of the raw `Attempt: <index>` label; earlier attempts SHALL keep their
existing order/labels. A scenario without earlier attempts SHALL keep the
existing `Attempt: <index>` output unchanged. The summary `attempt` field stays
the raw producer attempt index.

#### Scenario: Retried scenario label

- **WHEN** a scenario has two earlier attempts and a final attempt
- **THEN** the detail and incident metadata show the localized Final attempt
  label (English `Final attempt`, German `Letzter Versuch`)
- **AND** the Earlier attempts disclosure still lists its positional attempts
- **AND** the summary `attempt` value is unchanged

#### Scenario: Single attempt unchanged

- **WHEN** a scenario has no earlier attempts
- **THEN** its metadata keeps the existing `Attempt: <n>` label and bytes
- **AND** default characterization outputs without retries stay byte-identical

### Requirement: Parse inline script end tags like HTML for CSP hashes

`inlineScriptHashes` SHALL scan inline `<script>` with HTML-compliant case-insensitive start/end tag recognition: attributes end at an unquoted `>` respecting quotes; content ends at the first `</script` followed by whitespace, `/` or `>` then `>`, not `</scriptx>` or a later script. Non-JS types stay skipped; exact content hashes keep document order/dedupe; scanning is linear. Existing CSP hashes and static `script-src 'none'` stay unchanged.

#### Scenario: HTML-compliant end tags

- **WHEN** `inlineScriptHashes` scans a script markup ending with `</script >`,
  `</script foo>`, `</script/>` or `</SCRIPT>`
- **THEN** it hashes the exact inner content ending at that tag
- **AND** it does not over-capture into a later script

#### Scenario: Near-miss end tags and later real end tag

- **WHEN** content contains `</scriptx>` or contains `<script>` text before the
  real end tag
- **THEN** the near-miss does not end the script
- **AND** scanning ends at the first HTML-compliant end tag
- **AND** quoted `>` inside a start-tag attribute does not end the start tag

#### Scenario: Existing CSP unchanged

- **WHEN** existing report/golden/static reports are rendered
- **THEN** CSP hashes, meta bytes and script-src directives equal 0.8.0
- **AND** non-JS script types remain skipped and duplicate hashes deduped

### Requirement: Localize empty scenario names in the HTML report

The HTML report SHALL use the localized `report.unnamedScenario` label (`(unnamed)` in English, `(unbenannt)` in German) for an empty or whitespace-only scenario name in the scenario row, incident panel, triage links, inline failure copy and search. The JSON summary and CLI `name` SHALL stay the raw empty or whitespace-only scenario name.

#### Scenario: Empty or whitespace-only scenario name

- **WHEN** a scenario has an empty or whitespace-only name
- **THEN** the scenario row, incident panel, triage links and search use the
  localized `(unnamed)`/`(unbenannt)` fallback
- **AND** inline failure copy copies the localized fallback instead of the raw
  empty or whitespace-only name; whitespace-only names also carry it in inline
  copy metadata while empty names keep empty metadata for the client's
  rendered-title fallback
- **AND** the JSON summary and CLI `name` keep the raw empty or whitespace-only
  scenario name unchanged

### Requirement: Incident panel follows active filters

When a filter (shared search/tag/status/preset filter OR active baseline change filter) hides the incident row in a scripted report, the report SHALL hide `#incident` with that row and restore it when visible. Filtering SHALL NOT rewrite server markup; static/no-JS markup keeps the incident density rules; unfiltered print keeps the panel expanded and visible, while a filter-hidden panel stays hidden in print.

#### Scenario: Failed status filter hides and restores the panel

- **WHEN** the user deselects the `Failed` status chip on a report whose
  incident scenario has status `failed`
- **THEN** the failed scenario row is hidden and the `#incident` panel is hidden
- **AND** the live count, triage/source-strip hiding and empty state keep their
  existing behavior
- **WHEN** the user selects the `Failed` status chip again
- **THEN** the failed scenario row and the `#incident` panel are visible again
- **AND** no layout gap, overlap or horizontal overflow is introduced

#### Scenario: Failed-only preset and status combinations

- **WHEN** the failed-only preset is active and the incident scenario is
  `failed`
- **THEN** the incident row and the `#incident` panel stay visible
- **WHEN** status chips hide a non-failed incident scenario's status (for example
  `undefined`, `ambiguous` or `pending` on a report without failed scenarios)
- **THEN** the incident row and the `#incident` panel are hidden and restore on
  re-selecting the chip (the failed-only preset itself is only rendered when a
  `failed` scenario exists, and status-sorted rendering then places that failed
  scenario ahead of non-failed leads, so the preset never hides the active lead
  incident's status in rendered reports)
- **WHEN** the preset is turned off or status chips are combined so the
  incident row becomes visible or hidden again
- **THEN** the `#incident` panel follows the incident row visibility each time
- **AND** status chips for other statuses do not hide the panel while the
  incident row remains visible

#### Scenario: Search and tag filters follow the incident row

- **WHEN** a text search query, tag-expression search or tag filter matches the
  incident scenario row (directly or through feature/rule/background group
  search)
- **THEN** the incident row and the `#incident` panel stay visible
- **WHEN** the query matches other rows but not the incident row, or the tag
  filter excludes its tags
- **THEN** the incident row and the `#incident` panel are hidden
- **WHEN** the query or tag filter is cleared
- **THEN** the `#incident` panel is visible again when its row is visible
- **WHEN** `?query=`, `?tag=` or `?hide=` URL state hides the incident row on
  load
- **THEN** the `#incident` panel is hidden after state restoration and restored
  when the filter state is cleared

#### Scenario: Baseline change filter hides and restores the incident panel

- **WHEN** a scripted non-static baseline report loads with `?change=fixed` or
  `?change=new-failure` or `?change=changed` and the change filter alone hides
  the incident scenario row (incident row has no matching `data-change` value)
- **THEN** the incident row and the `#incident` panel are both hidden
- **AND** the baseline change `<select>` reflects the active value
- **WHEN** the user changes the Baseline change `<select>` to `All` or to a
  value matching the incident row (or sets `?change=all` and reloads)
- **THEN** the incident row and the `#incident` panel become visible again
  (subject to any still-active shared filter), preserving the panel's in-memory
  collapsed/expanded toggle state

#### Scenario: Baseline and shared filters combine by AND for the incident panel

- **WHEN** a shared search/tag/status filter matches the incident row but an
  active `?change=` value does not, or `?change=` matches the incident row while
  a shared filter hides it
- **THEN** the incident row and `#incident` are both hidden
- **WHEN** active filters (alone or combined with `?change=`) hide every scenario
  row including the incident row
- **THEN** `#incident` is hidden, the empty-results state and live count reflect
  zero visible rows, and clearing the filters restores `#incident` when the row
  becomes visible

#### Scenario: Empty results, anchors and existing controls stay consistent

- **WHEN** active filters hide every scenario row including the incident row
- **THEN** the `#incident` panel is hidden, the existing empty-results message is
  visible and the live count reports zero
- **WHEN** active filters hide the incident row but leave other rows visible
- **THEN** the `#incident` panel is hidden while the remaining rows, live count,
  search note and empty state keep their existing behavior
- **AND** triage and source-strip hiding, search highlighting, expand/collapse
  and `#incident` anchor/hash reveal do not force a hidden panel visible or
  point at a hidden panel (a scenario-row hash `#scenario-*` hidden by filters
  is governed by the scenario deep-link reveal requirement, which reveals the
  row and therefore its incident panel when the incident row is targeted)
- **AND** when the panel is visible, its anchors, links and controls behave as
  before

#### Scenario: Static, no-JS and unfiltered reports

- **WHEN** the report is static, opened without JavaScript or opened with no
  active filter (with `?change=fixed` on a static report, all rows and `#incident`
  stay visible because baseline scripts are omitted)
- **THEN** the server-rendered `#incident` panel stays visible with the
  incident density content (compact summary, no repeated detail metadata, full
  error in detail); static reports open every attachment disclosure, and
  default no-JS reports keep the native attachment disclosures operable
- **AND** filtering does not rewrite the server markup
- **AND** no new script file is added beyond the existing conditional scripts
- **AND** unfiltered print and PDF behavior are unchanged (print/PDF expands
  the detail and attachment disclosures of a visible panel, while a
  filter-hidden `#incident` stays hidden under `[hidden]`)

#### Scenario: Narrow viewport, text zoom and dark mode

- **WHEN** the `#incident` panel is hidden and restored at 320 px, at 200 % text
  zoom and in dark mode (including restoration by clearing `?change=`)
- **THEN** the page does not overflow horizontally, no empty panel gap or layout
  collapse remains and hidden content is not focusable
- **AND** the restored panel keeps its existing dark-mode styles and contrast

#### Scenario: Intentional client bundle and byte pin update

- **WHEN** the incident density change is implemented and the bundles are rebuilt
- **THEN** no new script file is added, `CLIENT_SCRIPT` stays under its
  17,500-byte budget with 0 B growth from the measured pre-change client size
  (expected unchanged 17,492 B because earlier 0.10.0 changes do not touch
  report assets; verify) and `BASELINE_SCRIPT` stays under its 6,000-byte
  budget (combined `BASELINE_CSS + BASELINE_SCRIPT` under 12,000 bytes)
- **AND** `REPORT_CSS`, default and static report HTML, characterization/golden/
  chunk fixtures, asset hashes and parity report sha/bundle sizes are
  intentionally re-pinned from the measured pre-change baseline for the
  incident density markup and CSS
- **AND** summary, CI, email, history, manifest, capabilities, help and
  version bytes stay unchanged relative to that measured baseline, and
  declaration hashes stay unchanged because exported signatures do not change

### Requirement: Collapse and expand the incident panel

The incident panel SHALL open expanded by default and offer a localized header toggle (`aria-expanded`, `aria-controls`, accessible name containing the visible label) that collapses it to the compact header/status summary and expands it again; toggle state is in-memory only. Static, print and PDF keep the panel expanded; static mode omits the toggle, wrapper attributes and detail-region id while rendering the density markup; default no-JS attachment disclosures stay native and closed.

#### Scenario: Default expanded and toggle semantics

- **WHEN** the report opens with JavaScript enabled and no filter hiding the
  incident row
- **THEN** the incident panel is expanded with its detail visible and the
  server-hidden toggle is revealed with the localized visible label
  `client.incidentToggleCollapse` (`Hide details` / `Details ausblenden`),
  `aria-expanded="true"` and `aria-controls` pointing at the detail-region id
- **AND** the accessible name contains the visible label (Label in Name): the
  state-dependent visible label is the accessible name with `aria-expanded`,
  not a static `aria-label` that omits the visible text
- **WHEN** the user activates the toggle by click, Enter or Space
- **THEN** the panel collapses to a compact header/status line, the detail is
  hidden and not focusable, `aria-expanded="false"` and the visible/accessible
  label becomes `client.incidentToggleExpand` (`Show details` / `Details
  einblenden`) containing the visible label, and focus stays on the toggle
- **WHEN** the user activates the toggle again
- **THEN** the detail is visible and `aria-expanded="true"` with the expanded
  label restored
- **AND** the test asserts the accessible name contains the visible label in
  both states

#### Scenario: Localized labels, keyboard and narrow viewport

- **WHEN** the report locale is English or German
- **THEN** the toggle's visible label and accessible name come from the active
  catalog keys `client.incidentToggleCollapse` and `client.incidentToggleExpand`
  with key parity and descriptions, embedded by `clientMessages()` because they
  are `client.*` keys, and no untranslated fallback appears
- **AND** the `client.*` count pin in `test/render/render-print.test.ts` stays
  21 (no new catalog key)
- **AND** the toggle is reachable and operable by keyboard with visible focus
  at 320 px and 200 % text zoom without horizontal overflow or a layout
  collapse

#### Scenario: Static, no-JS, print and PDF stay expanded

- **WHEN** the report is static or opened without JavaScript
- **THEN** the incident panel shows its compact summary and full detail region
  expanded with no visible dead toggle control and no script required
- **AND** in `staticMode` the toggle, wrapper attributes and detail-region id
  are omitted, every attachment disclosure renders `open`, and the incident
  density markup is rendered without a script
- **AND** the default non-static report opened without JavaScript keeps the
  native text/log `<details>` disclosures closed and operable without script
- **WHEN** the panel is collapsed on screen and the report is printed or
  exported to PDF
- **THEN** the printed/PDF incident shows the expanded detail and open
  attachment disclosures with no visible toggle or copy controls, and the
  screen state is unchanged afterwards

#### Scenario: Deep links, same-hash clicks and in-memory state

- **WHEN** a `#incident` hash is opened or changed, or the incident row
  `Shown above` link or triage `#incident` link is activated while the panel is
  visible and collapsed
- **THEN** the panel expands and the existing focus/scroll behavior is
  preserved
- **WHEN** an `a[href="#incident"]` link is activated while the URL hash is
  already `#incident` (so no `hashchange` fires) and the visible panel is
  collapsed
- **THEN** the panel still expands and preserves the existing focus/scroll
  behavior
- **WHEN** S24 filters hide the incident row
- **THEN** the panel stays hidden and a `#incident` hash or same-hash click does
  not force it visible
- **WHEN** the user reloads or opens a deep link
- **THEN** the panel starts expanded (`aria-expanded="true"`, expanded label);
  the toggle state is in-memory only and no URL or localStorage persistence is
  added
- **AND** when expanded, triage links, clipboard copy, lightbox, scenario
  expand/collapse and search behavior are unchanged; collapsed detail controls
  are not reachable or focusable

#### Scenario: Filter interaction, Expand/Collapse all and layout

- **WHEN** S24 filters hide and restore the incident row while the panel is
  expanded or collapsed
- **THEN** the panel follows S24 visibility and keeps the in-memory user toggle
  state on restore
- **WHEN** the user activates the toolbar Expand all scenarios or Collapse all
  scenarios control while the incident panel is expanded or collapsed
- **THEN** only scenario rows change; a collapsed panel stays collapsed, an
  expanded panel stays expanded, and its `aria-expanded` and label stay
  unchanged (covered by an explicit e2e check)
- **AND** toggling the panel does not change row visibility, filter state,
  live count or empty state
- **AND** collapsed and restored panels have no overlap, gap, horizontal
  overflow or dark-mode contrast regression

#### Scenario: Intentional markup, client bundle and byte pins

- **WHEN** the incident density change is implemented
- **THEN** no new script file is added, the shared client bundle stays under
  its 17,500-byte budget with 0 B growth from the measured pre-change client
  size (expected unchanged 17,492 B because earlier 0.10.0 changes do not touch
  report assets; verify) and the measured build stays within the current
  `parity.json` +2% ceilings updated via `npm run parity:update` under the
  recorded lead budget decision (historical 2026-12-22 ceilings 487,500 B cli
  and 416,800 B index are non-normative context only)
- **AND** `renderIncident(..., staticMode=true)` static markup is intentionally
  re-pinned for the incident density content from the measured pre-change
  baseline, and default non-static report/client-script/CSS/golden/chunk/parity
  pins are intentionally re-pinned once from that baseline
- **AND** summary, CI, email, history, manifest, capabilities, help and
  version bytes stay unchanged relative to that measured pre-change baseline

### Requirement: Normalize report search queries consistently

The report client SHALL trim the search query once at the input and URL boundaries and use that normalized value for matching, tag-expression evaluation, highlighting, URL state, live count, empty state, search note and triage/source visibility. All-whitespace queries behave like empty/unfiltered state; live-region updates occur only when `apply()` runs. Static/no-JS markup stays unchanged.

#### Scenario: Whitespace-only input behaves like empty

- **WHEN** the user enters `" "`, `"   "` or a tab/newline-only query in the search box on a report containing a row whose `data-search` lacks three consecutive spaces
- **THEN** all scenario rows remain visible; after the input event runs `apply()` the live count reports all scenarios
- **AND** triage and sources remain visible, `#tolkira-search-note` is hidden and no search highlight remains
- **AND** the URL has no `query` parameter after the input event

#### Scenario: Whitespace-only URL is normalized on load

- **WHEN** the report opens with `?query=%20%20` or `?query=+`
- **THEN** the search input and state are normalized to empty, all rows/triage/sources are visible, and the note/highlights are absent
- **AND** the normalized empty query behaves like a normal unfiltered load: the live region stays empty on fresh load (no initial sync), and a later input or filter event runs `apply()` and reports the full count
- **AND** URL synchronization removes the `query` parameter while preserving unrelated parameters and the hash

#### Scenario: Trimming preserves text and tag-expression matching

- **WHEN** the query is `"  alpha  "` or `"  @a and not @b  "`
- **THEN** it matches like the trimmed query, internal whitespace is preserved, highlighting and URL state use the same trimmed value
- **AND** an all-whitespace value never triggers tag-expression or highlight behavior

### Requirement: Count only detail rows for search auto-open

The search auto-open cap of 20 SHALL consider only real `details[data-scenario]` rows. Non-DETAILS rows such as the incident `div.scenario` remain filterable and count as visible matches but SHALL NOT be opened, tracked, counted against the cap or included in search-note expanded counts. The open-row helper accepts only detail rows or an explicit detail flag; update existing off-by-one expectations.

#### Scenario: Incident row plus more than 20 matches

- **WHEN** a report has one non-DETAILS incident row and 24 closed detail rows all matching the query
- **THEN** exactly 20 visible detail rows open and 4 remain closed
- **AND** the incident row gets no open state and is not counted against the cap
- **AND** `#tolkira-search-note` reports `20 of 25 matches expanded` with the existing copy

#### Scenario: Partly open rows and the cap

- **WHEN** 4 detail rows are already open and 25 matching detail rows are closed (with one non-DETAILS incident row among 30 matches)
- **THEN** the search opens 20 closed detail rows, giving 24 open details and 5 closed details
- **AND** the note reflects the current open/visible counts (`24 of 30`)
- **AND** an all-passed 30-row report without an incident row still caps at 20 open details (`20 of 30`)

#### Scenario: All real details already open

- **WHEN** 9 details are pre-opened and 20 newly opened details reach the cap on a 30-scenario report whose other row is the incident `div`
- **THEN** 29 real detail rows are open and no visible detail row remains closed
- **AND** the search note is hidden instead of claiming a remaining-rest instruction

#### Scenario: Open helper boundaries

- **WHEN** the open-row helper runs over real `details[data-scenario]` rows plus a non-DETAILS incident row (detail-only input or explicit detail flag) with default, zero or negative caps
- **THEN** it returns only closed visible real detail rows up to the cap, never returns or counts a non-DETAILS row, and returns nothing for non-positive caps

### Requirement: Keep the search cap note current

While a normalized query is active, the client SHALL derive `#tolkira-search-note` from current DOM state using the existing `client.searchNote` copy (no new key) only when a visible detail row is closed: `{expanded}` = open visible detail rows, `{visible}` = visible scenario rows (including non-expandable rows). Hide/clear when the query is empty or no closed visible detail remains; recompute after apply, Expand/Collapse all, manual toggles and `revealHash()` opening a target.

#### Scenario: Expand all and Collapse all recompute the note

- **WHEN** a search over 25 matches (one incident row and 24 details) opens 20 details and shows `20 of 25 matches expanded`
- **THEN** clicking Expand all opens 24 details and hides the note
- **AND** clicking Collapse all leaves 0 details open and updates the note to `0 of 25 matches expanded` with no stale `20` count

#### Scenario: Manual expansion changes update the note

- **WHEN** the user manually opens or closes a scenario `<details>` while a query is active
- **THEN** the note count and visibility are recomputed from the current open/closed detail rows (hidden when none remain closed)
- **AND** clearing the query hides and clears the note

#### Scenario: Deep-link target opened beyond the cap updates the note

- **WHEN** a 25-match report with an active query opens 20 details on load and the hash targets a closed detail beyond the cap
- **THEN** `revealHash()` opens and focuses the target and the note updates to `21 of 25 matches expanded` (or hides when no closed visible detail remains)
- **AND** German singular wording uses the `one` plural branch (`0 von 1 Treffer erweitert ...` when one match is collapsed)

### Requirement: Focus fresh-load deep-link targets after load

The client SHALL defer initial `revealHash()` to window `load` when `document.readyState !== 'complete'`, else run immediately. After baseline and shared filters have applied, filter-hidden scenario targets are revealed before focusing: `<details>` targets focus `<summary>` and the incident `<div>` row focuses `#incident`. Non-scenario targets hidden by filters stay skipped; static/no-JS unchanged.

#### Scenario: Fresh-load scenario deep links keep focus

- **WHEN** a new page opens a report URL with `#scenario-*` for a closed passed scenario, an open failed scenario or a baseline scenario that is already visible
- **THEN** after `load` the target opens if needed, scrolls below the sticky bar and `document.activeElement` is the target `<summary>` (fresh-load focus stays on the target summary, and the search-cap note recomputes per S26)

#### Scenario: Fresh-load scenario hash hidden by filters is revealed before focus

- **WHEN** a fresh page opens with a scenario hash (`#scenario-...`) that is hidden by restored shared filters (`?query=`, `?hide=`, `?tag=`, failed-only preset) and/or `?change=new-failure|fixed|changed`, including the case where `?change=` alone hides the row on initial load (baseline script has applied before window `load`)
- **THEN** after `load` the four filter parameters `query`/`hide`/`tag`/`change` are removed synchronously via `history.replaceState` (one or two idempotent calls, never `pushState`), the row is visible, its ancestor `<details>` chain is open, and focus and scroll land on the target (`<summary>` for `<details>` rows, `#incident` for the incident `<div>` row when `#incident` is visible)
- **AND** inline screenshots and attachments belonging to the revealed scenario render inertly inside the scenario detail without any network request

#### Scenario: Incident and hidden targets preserve S24/S25 behavior

- **WHEN** a fresh page opens `#incident` while the panel is visible (expanded or collapsed)
- **THEN** after `load` the panel is focused/expanded per S25 rules
- **AND** when non-scenario targets such as `#incident` or `#feature-*` are hidden by restored URL filters (`?hide=failed#incident`, `?query=...#incident`, `?change=fixed#incident`), restored state and the conditional baseline script have applied before `load`, so that hidden non-scenario target stays hidden, is not focused and no conflicting filter state is auto-cleared

#### Scenario: Focus the incident div scenario row hash on the incident panel

- **WHEN** the hash targets the non-`<details>` incident scenario row `<div id="scenario-...">` on a visible incident (either already unfiltered or after scenario-hash conflict clearing makes its row visible)
- **THEN** after D1 visibility resolution, when the target is that non-`<details>` `data-scenario` row and `incidentPanel` exists and is not `hidden`, `expandIncident()` expands it, `focusTarget = incidentPanel` and `scrollTarget = incidentPanel`, and `revealHash()` runs the existing `syncScrollPadding()` -> `scrollTarget.scrollIntoView()` -> `focusTarget.focus({ preventScroll: true })` path using those shared variables so `#incident` (already `tabindex="-1"`) receives focus with its top below the sticky `.topbar`
- **AND** if `incidentPanel` is null or still `.hidden` after visibility resolution, focus and scroll are skipped for that target (a panel hidden by S24 is never force-shown)
- **AND** the `<div class="scenario">` row's server HTML and `tabindex` attribute are unchanged (no `tabindex` added to `<div>`), and unrelated URL parameters and the hash stay intact

#### Scenario: Hash changes and static reports stay unchanged

- **WHEN** the hash changes after load to a scenario target that is already visible, or the report is static/no-JS
- **THEN** `hashchange` focus and scrolling keep their existing behavior for visible targets, and static/no-JS reports remain script-free with unchanged server markup and visible rows even with a query string

### Requirement: Keep shared filter URL state canonical

After restoring shared filter state on load, the report client SHALL synchronize the URL with `syncUrl`: recognized lowercase `hide`, `tag` and `query` params with an empty effective state are removed and duplicates collapse to canonical form; unrelated params, case-variant keys (`HIDE`, `TAG`, `QUERY`) and the hash stay untouched. `replaceState` failures stay non-fatal; static/no-JS unchanged. A filter-hidden scenario hash follows `Reveal filter-hidden scenario hashes deterministically`.

#### Scenario: Invalid and irrelevant parameters are cleaned

- **WHEN** the report opens with `?hide=unknown&hide=&tag=@missing&tag=&query=%20%20&HIDE=passed&utm=mail#scenario-1-1`
- **THEN** the URL has no `hide`, `tag` or `query` filter parameters after load
- **AND** `HIDE=passed`, `utm=mail` and the hash are preserved untouched
- **AND** the controls and filter state stay empty and all rows remain visible

#### Scenario: Valid state stays canonical and duplicates collapse

- **WHEN** the URL contains `?hide=passed&hide=unknown&hide=passed&tag=@a&query=%20alpha%20&utm=mail&TAG=@b&QUERY=beta#feature-list`
- **THEN** the canonical URL keeps one `hide=passed`, `tag=@a`, `query=alpha`, `utm=mail`, `TAG=@b`, `QUERY=beta` and the `#feature-list` hash
- **AND** the failed-only sentinel is kept only for the exact preset state and unknown `change` cleanup still belongs to the baseline script

#### Scenario: Blocked replaceState and no-JS stay safe

- **WHEN** `history.replaceState` throws or JavaScript is disabled
- **THEN** filtering and URL cleanup failures stay non-fatal and no-JS behavior is unchanged

#### Scenario: Scenario-hash conflict carve-out and non-scenario anchors

- **WHEN** the URL hash names an existing `[data-scenario]` scenario row that is hidden by active filter state, or names a non-scenario anchor such as `#feature-list`
- **THEN** for the hidden scenario row, the scenario-hash conflict rule in `Reveal filter-hidden scenario hashes deterministically` applies: `query`, `hide`, `tag` and `change` are cleared once and the target is revealed and focused
- **AND** for a non-scenario anchor, canonical filter parameters are kept unchanged and canonicalized per this requirement

### Requirement: Hide the slowest panel under shared filters

While any shared client filter state is active (non-empty normalized query, tag filter or hidden status/preset state) OR a baseline change filter other than `all` is active, the client SHALL hide the opt-in slowest-scenarios panel (the `<section>` holding `#slowest-heading`, found via `document.getElementById('slowest-heading')?.closest('section')`; no element has `id="slowest"`). It restores only when both are inactive; static/no-JS/unfiltered print stay visible.

#### Scenario: Active shared filters hide and clearing restores

- **WHEN** any shared filter state is active by search hit/no-match, tag filter, status chip, failed-only preset, combination or URL-restored state (including combined with `?change=`)
- **THEN** the slowest panel section is hidden like triage and sources while scenario rows/live count keep their existing behavior; no new server markup/CSS is required
- **AND** clearing the shared filter state shows the slowest panel again only if no non-`all` baseline change filter is active

#### Scenario: Non-all baseline change filter alone hides and All restores

- **WHEN** a scripted baseline report with `--slowest` loads with `?change=new-failure`, `?change=fixed` or `?change=changed` and no shared filter
- **THEN** the slowest panel section is hidden even though some baseline-matching scenario rows are visible
- **WHEN** the user switches the Baseline change `<select>` to `All` (or opens `?change=all` / a URL without `change` with no shared filter)
- **THEN** the slowest panel section becomes visible again
- **AND** when both a shared filter and `?change=` are active, clearing only one keeps the slowest panel hidden and clearing both restores it

#### Scenario: Static, no-JS, print and unfiltered stay visible

- **WHEN** the report is static (including with a `?change=` query parameter), opened without JavaScript, printed unfiltered or opened with no shared and no non-`all` change filter active
- **THEN** the server-rendered slowest panel stays visible with unchanged markup and its `{count}` note text is unchanged by filtering
- **AND** reports without `--slowest` emit no slowest markup and never create a slowest element

### Requirement: Preserve S26 markup scope and update client/CSS pins

S26 fixes SHALL stay client-first: server/static markup (`renderIncident(..., staticMode=true)`), summary, CI, email, history, manifest, capabilities, help and version stay unchanged; no new catalog key or script file; `REPORT_CSS` is 46,074 B final (45,979 historical). `CLIENT_SCRIPT` stays under 17,500 B. S26 sizes/pins are its baseline; later approved changes re-pin under `Preserve 0.9.1 server markup, CSS and machine-output byte scope`; ceilings hold the 2026-12-22 decision, no silent raise.

#### Scenario: Static markup and CSS-free bytes stay identical

- **WHEN** S26 is implemented
- **THEN** `renderIncident(..., staticMode=true)`, summary, CI, email, history, manifest, capabilities, help and version bytes stay unchanged, and no new catalog key is added (21 `client.*` keys stay; the existing `client.searchNote` plural copy/description is updated in en/de and catalogs regenerated)
- **AND** static/server markup has no new attributes; static report HTML embeds the shared `REPORT_CSS` and is intentionally re-pinned with non-static reports on shared CSS revisions (post-S26 CI fix +23 B to 45,979 B historical; CSS hardening +95 B to 46,074 B, SHA-256 `45e90718…`: `.triage h2`/`.triageLead` wrap, shrinkable `.triageStatus`/`.triageScenarios a`; see `s26-evidence.md`)
- **AND** at the S26 baseline no new script file is added and `BASELINE_SCRIPT` stays unchanged; later approved baseline-script changes are permitted by `Incident panel follows active filters` and `Keep baseline filter overlays loop-free with shared client state`

#### Scenario: Intentional client-script, CSS and golden pins

- **WHEN** `CLIENT_SCRIPT` or shared `REPORT_CSS` is rebuilt with `npm run assets`
- **THEN** default non-static report/client-script/hash/golden/parity/display-URI/chunk/S14 pins are intentionally re-pinned once as the third default report byte change in 0.9.0 (and post-S26 shared CSS re-pins static and non-static report HTML/pins)
- **AND** at the S26 baseline `CLIENT_SCRIPT` stays under 17,500 B (S26 review fix 16,999 B, 501 B headroom, +4 B over the 16,995 B implementation, +395 B over S25; pre-S26 post-S19 baseline 16,604/17,000 B, 396 B headroom; the post-S18 491,892/418,079 B bundle sizes are historical), with measured cli/index/compat sizes recorded against the current ceilings (S15, S16, S17 then S18 interleaved after S25; pre-S26 post-S19 baseline `dist/cli.js` 492,132/493,000 B, 868 B; `dist/index.js` 418,319/419,000 B, 681 B; S26 review-fix/pre-CI-fix historical `dist/cli.js` 492,611/493,000 B, 389 B; `dist/index.js` 418,798/419,000 B, 202 B; `REPORT_CSS` 45,956 B at `31f10ac`; post-S26 CI fix historical/pre-hardening `dist/cli.js` 492,634/493,000 B, 366 B; `dist/index.js` 418,821/419,000 B, 179 B; `REPORT_CSS` 45,979 B; current final post-hardening `dist/cli.js` 492,729/493,000 B, 271 B; `dist/index.js` 418,916/419,000 B, 84 B; `REPORT_CSS` 46,074 B; compat 18,696/18,715 B and 300/306 B, 19/6 B; no bundle or compat ceiling was changed in S26 or the follow-ups); later approved client-script, catalog or release changes re-measure and re-pin report/client bundle sizes and hashes via `npm run parity:update` under `Preserve 0.9.1 server markup, CSS and machine-output byte scope`, never raising ceilings silently

#### Scenario: Budget overrun stops or follows recorded lead decision

- **WHEN** the S26 client bundle would exceed the 17,500 B cap (raised stepwise from 17,000 B after the measured 16,999 B need had only 1 B headroom; documented with the fresh 2026-12-22 public-safe market comparison: no equal/superset peer; qualified smallest feature-rich single-file report on tested fixtures)
- **THEN** the implementer stops and reports measured sizes and options for an explicit user decision
- **WHEN** a bundle ceiling would be exceeded after reuse/compaction
- **THEN** the implementer may apply the recorded 2026-12-22 lead budget decision under user autonomy (after reuse/compaction, stepwise `dist/cli.js` raise; `dist/index.js` only on measured overrun, within sensible measured bounds, no separate user approval), record the 2026-12-22 fresh market comparison (no equal/superset peer; qualified smallest feature-rich single-file report on tested fixtures) and measured before/after sizes in `docs/BACKLOG.md`/design/tasks/evidence, and update the parity fixture explicitly; compat ceilings stay unchanged, S20 re-baselines final 0.9.0 sizes
- **AND** no ceiling is ever changed silently

### Requirement: Format step definition sources from raw URI and line

Model step definitions, summary `steps[].definitions[].source`, HTML `definitionSource` and `data-search` SHALL use one shared formatter on raw `uri` and `line`: compute `displayUri(uri)` once, append `:<line>` only for a positive safe integer `line` (else bare display URI), and omit `source` when the display URI is empty. `displayUri` MUST NOT be applied to an already formatted `uri:line` string.

#### Scenario: Canonical absolute definition URI matches across surfaces

- **WHEN** an ambiguous step matches a definition whose raw URI contains a home path (such as `file:///home/alice/steps.ts`) and positive integer line `12`
- **THEN** the model definition `source`, summary `steps[].definitions[].source`, HTML `.definitionSource` label and `data-search` text all equal `${displayUri(uri)}:12`
- **AND** no surface shows the local user name `alice` or applies `displayUri` to an assembled `uri:line` string

#### Scenario: Non-positive, fractional or missing line omits the colon

- **WHEN** a definition has a non-empty display URI and line `0`, `-1`, `1.5`, `1e20` (not a safe integer) or missing
- **THEN** `source` is exactly `displayUri(uri)` with no trailing colon on model, summary, HTML and search surfaces

#### Scenario: Empty display URI omits definition source

- **WHEN** a definition raw URI formats to an empty `displayUri`
- **THEN** the definition entry omits `source` on both model and summary
- **AND** HTML renders the pattern without a `definitionSource` span

#### Scenario: Clean relative URI bytes stay unchanged

- **WHEN** a definition has relative URI `features/ambiguous.ts` and line `12`
- **THEN** model, summary, HTML and search show `features/ambiguous.ts:12`
- **AND** default report hash, golden HTML and summary bytes stay unchanged

### Requirement: Reveal filter-hidden scenario hashes deterministically

When a hash resolves to an existing `data-scenario` row hidden by shared filters and/or `?change=` after both scripts applied, the client SHALL remove `query`/`hide`/`tag`/`change` synchronously via `history.replaceState` (one or two idempotent calls, never `pushState` or reload), sync filter state/controls, then reveal, focus and scroll the target. Unrelated/case-variant params and hash SHALL stay intact; static/no-JS SHALL NOT clear filters.

#### Scenario: Hashchange reveals a filter-hidden scenario row once

- **WHEN** the user changes location hash (link click, `location.hash = ...` or browser back/forward) to `#scenario-2-3` while `?query=nomatch` and `?change=fixed` are active and `#scenario-2-3` is currently hidden
- **THEN** `query`, `hide`, `tag` and `change` parameters are removed synchronously via `history.replaceState` (never `pushState` or `location.reload`), shared filter UI (search input value `''`, status chip `aria-pressed="true"`, tag `<select>` value `''`) and Baseline change `<select>` value `'all'` are synchronized, the target row is visible, and it is opened, focused and scrolled into view
- **AND** any synthetic change/input events used to drive the baseline `<select>` handler re-run shared `apply()` with empty state and never re-hide the target, re-add a filter parameter or cause a loop.

#### Scenario: Single deterministic clearing scope and unrelated parameter preservation

- **WHEN** a scenario target row is hidden by filters — whether hidden by `?change=fixed` alone (even if `?tag=@smoke` also matches), by `?hide=passed` alone, or by a combination of shared filters and `?change=` — the client uses one fixed rule: clear all four filter keys (`query`, `hide`, `tag`, `change`) together and reset all shared filter state to empty
- **THEN** the resulting URL keeps unrelated parameters (`utm_source`, `utm_campaign`), case-variant keys (`HIDE`, `TAG`, `QUERY`) and the exact hash string untouched, and contains none of lowercase `query`, `hide`, `tag`, `change`
- **AND** subsequent shared filter `apply()` or URL `syncUrl()` calls do not re-add removed parameters (they remain absent until the user sets a filter again), and repeated `hashchange` to the same now-visible target performs zero further `replaceState` calls

#### Scenario: Missing, non-scenario or unfilterable targets never loop or clear state

- **WHEN** the hash is empty, malformed percent-encoding, missing from the DOM (`#scenario-99-99`), or targets an element without `data-scenario` (such as `#incident`, `#report-view` or `#feature-1`)
- **THEN** no filter state is cleared because of the hash and `revealHash()` applies its existing non-scenario handling (`#incident` expands/focuses only if visible)
- **AND** at most one conflict-clearing pass happens per navigation/hashchange event, with zero additional `hashchange` events fired by `replaceState` and no further `replaceState` calls once the target row is visible on a repeated hash navigation

#### Scenario: Scenario reveal respects attachments, CSP and offline rules

- **WHEN** a revealed scenario row contains inline images, `<pre>` logs or hostile markup strings (`<script>`, `<img src=x onerror=...>`)
- **THEN** scenario text and markup remain escaped and inert, embedded data-URI images display as before, and opening the target triggers zero network requests (CSP `connect-src 'none'` and `img-src data: blob:` remain intact)

### Requirement: Keep baseline filter overlays loop-free with shared client state

`BASELINE_SCRIPT` SHALL apply `?change=` after shared filtering (never un-hiding shared-hidden rows) and, when `change` is not `'all'`, sync `#incident` to its row and hide slowest, triage, sources, search note, empty groups, live count and empty state, with no `replaceState` or event dispatch inside `apply()`. Returning `change` to `'all'` restores rows/panels through shared filtering via the existing baseline `<select>` change flow without loops.

#### Scenario: Baseline select change, shared input and initial URL agree

- **WHEN** `select[data-change-filter]` changes to `fixed` (or back to `all`), shared search/tag/status/preset filters fire `input`/`change`/`click` while `change` is `fixed`, or `?change=fixed` is present on initial load
- **THEN** baseline filtering runs after shared filtering and leaves row `hidden` flags, empty groups and `#incident`/slowest panels consistent with both filters' AND result
- **AND** choosing `All` on the Baseline change `<select>` re-runs shared filtering once so shared active filters (and `#incident` per S24) remain correctly applied while baseline-only hiding and `?change=` are removed
- **AND** programmatic search `input` dispatch from the baseline `<select>` change handler never causes infinite recursion (baseline bubble listeners ignore `event.target === select` and `apply()` itself dispatches no DOM events and performs no URL writes)

#### Scenario: Baseline script stays within conditional asset budgets

- **WHEN** `npm run assets` bundles `scripts/baseline-client.ts` and the report is rendered with or without a baseline
- **THEN** `BASELINE_SCRIPT` minified size is `<= 6,000` bytes and `BASELINE_CSS.length + BASELINE_SCRIPT.length` is `<= 12,000` bytes
- **AND** reports without a baseline embed neither `BASELINE_SCRIPT` nor baseline CSS, and `--static` reports embed no scripts at all, with no new runtime dependency

### Requirement: Scope Expand and Collapse all to visible detail rows

Activating toolbar `button[data-expand]` (`all` or `none`) SHALL set `open` only on `<details data-scenario>` scenario rows that are currently visible (`!row.hidden` and with no ancestor having `hidden`), leaving hidden scenario rows' open state unchanged and never opening rows inside hidden features/groups. Existing `client.searchNote` recomputation, opening non-hidden feature `<details>` groups (leaving `[hidden]` feature groups closed), and incident panel collapse state SHALL be preserved.

#### Scenario: Failed hidden then Expand all does not open hidden failed rows

- **WHEN** the user deselects the `Failed` status chip (or enters a query/tag filter that hides failed rows), then clicks `Expand all scenarios` and afterwards re-selects `Failed` to clear the filter
- **THEN** rows that were visible at Expand-all time are open and rows hidden at Expand-all time keep their prior (closed or search-tracked) open state rather than being force-opened while hidden
- **AND** while the filter is active, `document.querySelectorAll('details.scenario[open]')` contains no row inside a `[hidden]` feature/rule/outline/examples container and no `[hidden]` scenario row

#### Scenario: Collapse all, zero visible rows and incident panel toggle

- **WHEN** 0 scenario rows are visible and the user clicks Expand all or Collapse all, or some visible and some hidden rows exist and the user clicks Collapse all
- **THEN** neither button throws an error; Collapse all closes every currently visible scenario `<details>` row (and leaves hidden rows' state to existing hidden-row bookkeeping), and updates `#tolkira-search-note` immediately from current visible open/closed detail counts
- **AND** Expand all opens all currently visible scenario `<details>` rows (including ones not opened by the search auto-open cap), tracks which ones it opened consistently with the existing `searchOpened` note/auto-close behavior so clearing a query does not leave stale tracked state, and leaves the incident panel's collapse/expand state and `aria-expanded` unchanged

### Requirement: Initialize roving tabindex on report view tabs in the client

On scripted reports with a tablist, the client SHALL initialize `[role="tab"]` buttons so the selected tab (`aria-selected="true"`, Report on load) has `tabindex="0"` and all other tabs have `tabindex="-1"`, and keep `tabindex`, `aria-selected` and focus synchronized on tab clicks and ArrowLeft/ArrowRight/Home/End keydown. Server-rendered tab markup and static markup stay byte-identical.

#### Scenario: Client initialization and keyboard roving focus

- **WHEN** a scripted report loads (including with a 2+ history run so the Trends tab exists)
- **THEN** `#view-report` has `tabindex="0"` and `aria-selected="true"`, while `#view-analysis` (and `#view-trends` when present) have `tabindex="-1"` and `aria-selected="false"`, and server HTML strings for tab buttons are unchanged before JavaScript runs
- **WHEN** the user focuses a tab and presses ArrowRight, ArrowLeft, End or Home (wrapping at ends per existing handler), or clicks another tab
- **THEN** focus, `aria-selected`, `tabindex` (active tab `0`, others `-1`) and the visible panel (`hidden` on `aria-controls` panels) move together and the window scrolls to the top as before

#### Scenario: Tab key leaves the tablist from the active tab

- **WHEN** focus is on the active tab (Report after load, or Details after keyboard/click activation) and the user presses `Tab`
- **THEN** focus moves into the active tab's panel (`#report-view` or `#analysis-view` focusable target) rather than onto an inactive tab button, and Shift+Tab from the first tabbable inside the panel returns to the active tab

### Requirement: Preserve 0.9.1 server markup, CSS and machine-output byte scope

0.9.1 client UX fixes SHALL keep server-rendered markup outside the embedded client script/CSP hash and dynamic report-size footer text unchanged: `REPORT_CSS`, `BASELINE_CSS`, `renderIncident` markup, scenario row HTML/attributes, tab button HTML/attributes and summary/JSON/CI/email/history output (version-literal exceptions only in summary/manifest/capabilities) stay unchanged. `CLIENT_SCRIPT` stays < 17,500 B and `BASELINE_SCRIPT` <= 6,000 B; caps are never raised silently.

#### Scenario: Static HTML and server markup remain byte-identical

- **WHEN** `--static` reports and server markup fragments (`renderIncident(..., staticMode=true)`, scenario rows, `tabBar` output) are compared before and after 0.9.1 client changes
- **THEN** `renderIncident(..., staticMode=true)`, scenario row HTML and tab button server markup are byte-identical to `main` before 0.9.1, and static report HTML is byte-identical to 0.9.0 output (verify by diff: static reports embed no `CLIENT_SCRIPT`, no CSP script hashes and no version literal)
- **AND** non-static golden HTML snapshots and characterization hashes are re-pinned in one intentional commit with their exact diffs recorded (embedded `CLIENT_SCRIPT`, derived CSP `<meta>` hash and report-size footer digits if bytes changed)

#### Scenario: Offline single-file and security invariants hold

- **WHEN** reports with new client scripts are rendered and tested under the existing CSP
- **THEN** every executable inline script's SHA-256 appears in `script-src` via the runtime `inlineScriptHashes` computation (no hardcoded hash constants), `connect-src 'none'`, `default-src 'none'` and attachment escaping are unchanged, and zero external network requests are made during deep-link reveal, filtering, tab keyboard navigation or Expand/Collapse all

### Requirement: Strip terminal controls consistently from message text

`stripAnsi` SHALL remove ANSI/OSC escape sequences and C0/C1 terminal controls, including carriage return (U+000D), consistently on its fast path and scan path while keeping tab (U+0009) and line feed (U+000A). Text without CR or terminal controls SHALL be returned byte-identical. Documentation SHALL state that CR is stripped without a space while tabs, LF and U+2028/U+2029 collapse to single spaces.

#### Scenario: Carriage return is stripped like other controls

- **WHEN** `stripAnsi` receives CR-only text (`"\r"`, `"a\rb"`), CRLF or mixed
  CR/LF/tab text, or CR together with another control
- **THEN** every CR is removed with the same output as the scan path
- **AND** tab and LF are preserved and CRLF becomes LF
- **AND** CR together with an ANSI escape sequence removes both and preserves
  the visible text

#### Scenario: Empty and plain text keep the fast path

- **WHEN** text is empty or contains no CR, escape sequence or C0/C1 control
- **THEN** `stripAnsi` returns it byte-identical
- **AND** `npm run bench:ansi` reports output equivalence and a production
  median within its 500 ms budget

#### Scenario: Consumers receive the same normalized text

- **WHEN** message or label text with CR reaches the report HTML, JSON summary,
  CI text or email through the shared text helpers
- **THEN** CR is removed there too, while inputs without CR or terminal
  controls keep their bytes unchanged

#### Scenario: Documentation matches CR handling

- **WHEN** `docs/AGENT-INTERFACE.md` and
  `test/docs/display-uri-docs-s9.test.ts` are inspected
- **THEN** the rule prose states that CR is deleted without a space like other
  C0 controls and that tabs, LF and U+2028/U+2029 collapse to single spaces
- **AND** lone CR is no longer listed among whitespace that collapses to a
  space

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
- **AND** a non-incident feature with a failed scenario keeps its escaped,
  120-character failure-reason excerpt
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

### Requirement: Keep incident panel content once

Inside `#incident`, the summary SHALL carry identity, metadata and a compact failure lead, and the reused detail SHALL carry failure evidence without repeating them. The summary SHALL keep the failing step or hook label (or diagnostic or status lead) and all panel metadata; the reused detail SHALL omit feature, attempt, start and grouped-scenario metadata while keeping chronological steps and hooks, full errors, diagnostics, tables, attachments, earlier attempts and copy actions.

#### Scenario: Failed incident summary and detail split

- **WHEN** the incident scenario has a failed step with a multi-line error
- **THEN** the summary names the feature, scenario, status, step count,
  duration, tags, source basename/URI, attempt or final-attempt label, start
  date, baseline badge when present and the failing step or hook label
- **AND** the summary contains no error preview, stack line or `Feature:`
  detail-meta line
- **AND** the reused incident detail contains no `.detailMeta` block and omits
  the repeated `Feature:`, `Attempt:`, `Started:` and grouped-scenario metadata
- **AND** the detail shows the chronological steps and hooks with the full
  error message and stack once

#### Scenario: Hook and diagnostic incidents

- **WHEN** a failed before or after hook is the incident cause
- **THEN** the summary names the hook label and the detail renders the full
  hook error once
- **WHEN** the incident status is `undefined`, `ambiguous` or `pending`
- **THEN** the summary keeps the diagnostic lead or status label and the
  detail keeps the full diagnostic block or pending evidence
- **AND** non-failed incidents never show the `First failure` label

#### Scenario: Rule, outline and metadata placement

- **WHEN** the incident scenario belongs to a rule or a grouped outline example
- **THEN** a ruled incident shows the localized rule label in the summary
  metadata and an outline incident keeps its example label and anchor
- **AND** the reused detail omits the grouped-scenario metadata line
- **AND** the summary carries the reason label, no-evidence line and remaining
  incident line in the active locale

#### Scenario: Failed step without a message

- **WHEN** the first failed step or hook has no error message
- **THEN** the summary shows the failing step or hook label and status
- **AND** the detail renders no empty error block

#### Scenario: Long error

- **WHEN** the failed step error contains a long stack trace
- **THEN** the summary stays compact with the failing step label only
- **AND** the detail contains the complete error text once without truncation
- **AND** the copy-failure action copies that complete error text

#### Scenario: German report and escaping

- **WHEN** the report locale is `de` or test data contains HTML or script text
- **THEN** the heading, badges, cause label, row link, no-evidence line,
  remaining-incident plural and toggle labels come from the existing catalog
  keys with no new key or catalog value
- **AND** names, steps, errors, tags, sources and attachment labels are escaped
  and rendered verbatim

### Requirement: Preserve incident evidence, copy and anchor behavior

The incident panel SHALL keep copy-failure scope/clipboard text, log copy, screenshot lightbox, row/triage links, the `#incident` anchor, basename/URI display, escaping, S24 filter following, the S25 collapse toggle and static/print/PDF semantics. Incident failure copy SHALL keep feature, scenario, example, URI, failed step or hook and the full error message; in scripted reports copy controls SHALL stay keyboard reachable, while static, print and no-JS states omit or keep them hidden/inert.

#### Scenario: Copy failure from the incident

- **WHEN** the user activates Copy failure in `#incident`
- **THEN** the clipboard receives the localized feature, scenario, optional
  example and examples name, URI, failed step or hook and full error message
- **AND** an incident without an error message omits the error block
- **AND** success, failure, live-region feedback, 2-second label reset and
  focus retention stay unchanged

#### Scenario: Lightbox, row link and anchors

- **WHEN** the incident scenario has a screenshot
- **THEN** the image renders inline and opens the existing lightbox dialog in
  scripted reports, closing back to the trigger
- **AND** the incident row `Shown above` link, triage `#incident` link, hash and
  same-hash activation focus/expand a visible panel as before
- **AND** S24 filters hide and restore the panel, S25 collapse state stays
  in-memory and survives filter hide/show, and `?change=` follows the incident
  row

#### Scenario: Log copy while the log body is collapsed

- **WHEN** a scripted report shows a log attachment inside `#incident` or a
  scenario detail
- **THEN** its log copy control is visible and keyboard focusable beside the
  collapsed log disclosure
- **AND** activating it copies the full log body from the closed disclosure
  and shows the existing copied feedback
- **AND** opening the disclosure keeps the same control and log content
- **AND** static reports render no log copy control and print hides it

#### Scenario: No network, no external asset and safe output

- **WHEN** a report with hostile names, errors, tags or attachment labels is
  opened offline
- **THEN** content is escaped, no script executes and no external resource or
  network request is introduced
- **AND** the existing CSP hashes are recomputed only from the changed inline
  script bytes and static reports keep `script-src 'none'`

### Requirement: Default incident text attachments to collapsed

In default scripted reports, non-screenshot text/JSON/URI-list/log attachments inside `#incident` SHALL render as closed native `<details>`; image/video/audio evidence SHALL stay inline. Static reports SHALL open every attachment disclosure; print/PDF SHALL print them open via print lifecycle; default no-JS reports SHALL keep native disclosures operable. In scripted reports, log copy SHALL stay visible and keyboard reachable while collapsed; static/no-JS copy controls SHALL stay hidden or inert.

#### Scenario: Screenshot and log evidence

- **WHEN** the incident scenario has a PNG screenshot and a text log attachment
- **THEN** the screenshot and video/audio evidence render inline and the
  screenshot keeps its lightbox button in scripted reports
- **AND** the log renders as `details.attachmentText` without `open`
- **AND** the log body is hidden until its summary is activated by click,
  Enter or Space
- **AND** the log copy control remains visible outside the closed details

#### Scenario: JSON and other text attachments stay collapsed

- **WHEN** the incident scenario has JSON, URI-list, plain text, hook or extra
  scenario attachments
- **THEN** every non-screenshot attachment disclosure is closed by default in
  default scripted markup with its file name and media type visible as the
  summary
- **AND** opening a disclosure reveals its formatted, escaped or ANSI log body
- **AND** scenario rows outside the incident panel keep their existing
  disclosure rules and static reports open every disclosure

#### Scenario: Static, print and PDF forms

- **WHEN** the report is rendered with `--static`, printed with JavaScript or
  exported to PDF
- **THEN** static mode renders every incident attachment disclosure with `open`
  and no script, toggle or copy control
- **AND** the print lifecycle opens closed text and log disclosures, the print
  media hides copy controls and toggle, and `afterprint` restores the screen
  open state
- **AND** a filter-hidden incident panel stays hidden in print and an
  unfiltered panel prints expanded

#### Scenario: Default report without JavaScript

- **WHEN** the default non-static report is opened without JavaScript
- **THEN** the incident detail and full error and screenshot remain visible
- **AND** text and log disclosures stay closed native `<details>` that open
  without script
- **AND** the copy controls stay hidden and inert as before

#### Scenario: Narrow viewport, zoom and dark mode

- **WHEN** the incident with collapsed and opened text/log attachments is
  viewed at 320 px, 200 % text zoom and in dark mode
- **THEN** the log summary, copy control and opened body wrap without
  horizontal page overflow
- **AND** the copy control is keyboard reachable with visible focus and meets
  the existing contrast tokens
- **AND** opening or closing attachments does not change panel visibility,
  filter state, live count or S25 toggle state

### Requirement: Keep incident density changes server-rendered within the client budget

Incident density changes SHALL be server-rendered markup and shared CSS only, with no new script file, catalog key, dependency or network request; CLIENT_SCRIPT SHALL stay under 17,500 bytes. Client-script, shared-CSS, report, golden and parity pins SHALL be re-pinned from the measured pre-change baseline; summary, CI, email, history, manifest, capabilities, help and version bytes SHALL equal that baseline, and declaration hashes SHALL stay unchanged unless a public type changes.

#### Scenario: Client bundle and catalog stay within budget

- **WHEN** `npm run assets` rebuilds the bundles and catalogs
- **THEN** `CLIENT_SCRIPT` stays under the strict 17,500-byte budget with 0 B
  growth from the measured pre-change client size (expected unchanged 17,492 B
  because earlier 0.10.0 changes do not touch report assets; verify)
- **AND** no new script file, catalog key, locale or dependency is added, the
  existing 21 `client.*` keys keep English/German parity and descriptions, and
  static reports still embed no script
- **AND** a measured bundle at or above 17,500 B stops implementation for an
  explicit measured-need ceiling decision with a fresh public-safe market
  comparison and documentation; no ceiling is raised silently

#### Scenario: Intentional pin re-pin

- **WHEN** the incident density markup and CSS are implemented
- **THEN** `REPORT_CSS_SHA256`, `CLIENT_SCRIPT_SHA256`, characterization hashes,
  golden HTML, chunk fixtures and `parity.json` `report.sha256` are re-pinned
  deliberately from the measured pre-change baseline at implementation time
- **AND** parity bundle `preChangeBytes` and +2% ceilings are updated from the
  measured build, `test/tooling/build-parity.test.ts` and the display-URI s9
  report/ceiling pins match them
- **AND** `test/fixtures/build/parity.json` declaration manifest, per-file
  declaration hashes and public declaration hashes equal the measured
  pre-change baseline because no exported signature changes

#### Scenario: Unchanged machine outputs

- **WHEN** the default and static reports are rendered after the change
- **THEN** summary JSON, CI, email, history, manifest, capabilities, help and
  version bytes equal the measured pre-change baseline
- **AND** report counts, triage membership, anchors, attachment counts and
  static script-free/CSP guarantees stay unchanged
- **AND** no runtime or dev dependency, lockfile or tarball entry differs from
  the measured pre-change baseline

### Requirement: Keep status count pairs readable at narrow widths

Status count summaries SHALL keep each numeric count attached to its following status label with a non-breaking separator in feature rows, triage rows, source cards and Report/Details count pills. Count containers (`.counts`, `.featureCounts`, `.sourceCounts`, `.triageCounts`) SHALL allow wrapping inside long localized labels in shared report CSS, and the page SHALL NOT overflow horizontally at 320 px and 200 % text zoom. Counts, sorting, labels and summary data SHALL stay unchanged.

#### Scenario: Narrow English count pair

- **WHEN** a report renders `1 failed` or `1 skipped` in a feature row, triage row, source card or count pill at 320 px and 200 % text zoom
- **THEN** the number and its status label share one line
- **AND** the document has no horizontal overflow

#### Scenario: Narrow German long status label

- **WHEN** German `1 Fehlgeschlagen` appears in a count summary at 320 px and 200 % text zoom
- **THEN** the number stays attached to the first line of its status label
- **AND** the count containers (`.counts`, `.featureCounts`, `.sourceCounts`,
  `.triageCounts`) allow wrapping inside the word in shared report CSS so it
  stays within its container with no page overflow
- **AND** the assertion covers feature row, triage row, source card and
  Report/Details count pill containers, not only the triage row

#### Scenario: Count data stays unchanged

- **WHEN** the rendered count summaries and JSON summary are inspected
- **THEN** the numeric counts, sort order, status labels and summary values are unchanged
- **AND** the non-breaking separator is presentation text, not a catalog key or data change
