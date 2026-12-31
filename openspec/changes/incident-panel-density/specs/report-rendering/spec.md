# Spec Delta

## ADDED Requirements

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
- **AND** the summary contains no error preview, stack line, `Feature:` line,
  `Attempt:` line or `Started:` line
- **AND** the reused incident detail contains no `.detailMeta` block and no
  repeated feature, attempt, start or grouped-scenario metadata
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

## MODIFIED Requirements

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
