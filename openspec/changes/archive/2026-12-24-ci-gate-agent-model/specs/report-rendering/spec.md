# Spec Delta

## ADDED Requirements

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
- **AND** an unknown `change` value is ignored/removed without breaking other
  parameters

#### Scenario: No baseline and static mode

- **WHEN** a report has no baseline
- **THEN** no change-filter control, CSS hook or baseline script is present
- **AND** the HTML and client bundle bytes equal 0.8.0
- **WHEN** a baseline report is rendered with `--static`
- **THEN** the change-filter control is absent and all rows remain visible
- **AND** the static report needs no script for its content

#### Scenario: Keyboard and narrow viewport

- **WHEN** the change filter is used by keyboard or viewed at 320 px and 200 %
  text zoom
- **THEN** every option is reachable/activatable with visible focus
- **AND** the toolbar wraps without horizontal page overflow

### Requirement: Show slowest scenarios when requested

With `--slowest <n>` (or API `slowest: n`), the Report view SHALL render a localized section of at most `n` executed, non-skipped scenarios by `durationMs` descending (ties summary URI/name), with rank, feature, scenario label, status, duration, source and anchor links; `{count}` is rows shown. It SHALL escape text, need no new script and work in static/print/320 px; without it no slowest markup or option CSS is emitted.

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

- **WHEN** the report is static, printed or opened without JavaScript at 320 px
  with 200 % text zoom
- **THEN** the section is visible with its entries and links
- **AND** the page does not overflow horizontally

#### Scenario: No option and no executed scenarios

- **WHEN** `--slowest` is absent
- **THEN** no slowest section or option-specific CSS is emitted; report bytes use the pinned shared report-shell CSS (equal to 0.8.0 only at the S14 baseline; later shared-shell CSS revisions re-pin default report bytes)
- **WHEN** `--slowest 5` is used on a run with no executed scenarios or only
  skipped-status scenarios
- **THEN** the section is omitted rather than rendering an empty list
- **WHEN** `--slowest 5` is used on a run with two executed scenarios
- **THEN** the localized note reports `{count}` = 2 (shown rows), not 5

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

When a shared client-side filter hides the incident row, the report SHALL hide `#incident` with that row and restore it when visible. Server markup, static/no-JS markup and `renderIncident` static bytes stay unchanged; unfiltered print keeps the panel expanded and visible, while a filter-hidden panel stays hidden in print. Baseline change filter (`BASELINE_SCRIPT`) is excluded.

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

#### Scenario: Empty results, anchors and existing controls stay consistent

- **WHEN** active filters hide every scenario row including the incident row
- **THEN** the `#incident` panel is hidden, the existing empty-results message is
  visible and the live count reports zero
- **WHEN** active filters hide the incident row but leave other rows visible
- **THEN** the `#incident` panel is hidden while the remaining rows, live count,
  search note and empty state keep their existing behavior
- **AND** triage and source-strip hiding, search highlighting, expand/collapse
  and `#incident` anchor/hash reveal do not force a hidden panel visible or
  point at a hidden panel
- **AND** when the panel is visible, its anchors, links and controls behave as
  before

#### Scenario: Static, no-JS and unfiltered reports

- **WHEN** the report is static, opened without JavaScript or opened with no
  active filter
- **THEN** the server-rendered `#incident` panel stays visible with unchanged
  markup and `renderIncident(..., staticMode=true)` output stays byte-identical
  to HEAD
- **AND** no new script file is added beyond the existing shared client bundle
- **AND** static and no-JavaScript behavior and unfiltered print behavior are unchanged
  (print expands the detail of a visible panel, while a filter-hidden `#incident`
  stays hidden under `[hidden]`)

#### Scenario: Narrow viewport, text zoom and dark mode

- **WHEN** the `#incident` panel is hidden and restored at 320 px, at 200 % text
  zoom and in dark mode
- **THEN** the page does not overflow horizontally, no empty panel gap or layout
  collapse remains and hidden content is not focusable
- **AND** the restored panel keeps its existing dark-mode styles and contrast

#### Scenario: Intentional client bundle and byte pin update

- **WHEN** the fix is implemented and the shared client bundle is rebuilt
- **THEN** no server markup or new script file is added and the client bundle
  stays under its then-current 17,000-byte budget (historical for S24; the cap
  was raised from 16,000 B on 2026-12-22 and later stepwise to 17,500 B for the
  S26 review fix; 15,812 B at S14; S24 landed at 15,977 B, +165 B)
- **AND** default report/client-script byte pins and embedded golden HTML copies
  are updated intentionally; this is the first of three intentional default report
  byte changes in 0.9.0 (S24, then S25, then S26)
- **AND** static report, summary, CI, email, history, manifest, capabilities,
  help and version bytes stayed unchanged at S24 (historical slice scope; S26
  shared-CSS revisions later re-pinned static and non-static report HTML)
- **AND** the 2026-12-22 user-approved 0.9.0 bundle ceilings 487,500 B
  (`dist/cli.js`) and 416,800 B (`dist/index.js`), compat unchanged at
  18,715/306 B, applied to S24/S14 (historical; S16 later raised only
  `dist/cli.js` stepwise to 489,500 B, S17 raised both stepwise to the
  historical 490,500/417,500 B and S18 raised both stepwise to
  493,000/419,000 B under the recorded 2026-12-22 lead budget decision;
  post-S18 measured sizes (historical) are `dist/cli.js` 491,892/493,000 B
  (1,108 B) and `dist/index.js` 418,079/419,000 B (921 B), compat 18,696/300 B
  under 18,715/306 B ceilings, 19/6 B)

### Requirement: Collapse and expand the incident panel

The incident panel SHALL open expanded by default and offer a localized header
toggle (`aria-expanded`, `aria-controls`, accessible name containing the visible
label) that collapses it to a compact header/status line and expands it again.
Static/no-JS/print/PDF stay expanded; toggle state is in-memory only. In
`staticMode` the toggle, wrapper attributes, detail-region id and other new
attributes are omitted (`renderIncident(..., staticMode=true)` bytes unchanged);
interactive mode emits them.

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
- **AND** the `client.*` count pin in `test/render-print.test.ts` is updated
  from 19 to 21
- **AND** the toggle is reachable and operable by keyboard with visible focus
  at 320 px and 200 % text zoom without horizontal overflow or a layout
  collapse

#### Scenario: Static, no-JS, print and PDF stay expanded

- **WHEN** the report is static or opened without JavaScript
- **THEN** the incident panel shows its full detail expanded with no visible
  dead toggle control and no script required
- **AND** in `staticMode` the toggle, wrapper attributes, detail-region id and
  any other new attributes are omitted so `renderIncident(..., staticMode=true)`
  output remains byte-identical to HEAD, while interactive mode emits the
  server-hidden toggle and the detail-region id
- **WHEN** the panel is collapsed on screen and the report is printed or
  exported to PDF
- **THEN** the printed/PDF incident shows the expanded content and no visible
  toggle, and the screen state is unchanged afterwards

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

- **WHEN** S25 is implemented
- **THEN** no new script file is added, the shared client bundle stays under
  its then-current 17,000-byte budget (historical for S25; raised from 16,000 B
  on 2026-12-22 and later stepwise to 17,500 B for the S26 review fix; 15,812 B
  at S14, 15,977 B at S24; S24+S25 candidate +754 B, 16,566 B) and
  the client/markup change stays within the 2026-12-22 user-approved ceilings
  (487,500 B cli, 416,800 B index; compat unchanged; historical for S25 — S16
  later raised only `dist/cli.js` stepwise to 489,500 B and S17 raised both
  stepwise to 490,500/417,500 B under the recorded lead budget decision, with
  historical post-S17 measured sizes cli 489,823/490,500 B (677 B) and index
  416,989/417,500 B (511 B))
- **AND** `renderIncident(..., staticMode=true)` static markup bytes stay
  byte-identical to HEAD, and default non-static report/client-script/golden
  pins are intentionally re-pinned after S24 as the second of three intentional
  default report byte changes in 0.9.0 (followed by S26); static reports carry no toggle or new
  attributes (shared `REPORT_CSS`/`styles.ts` and chunk/golden pins were
  re-pinned only for intentional incident CSS at S25; later S26 shared-CSS
  revisions re-pin static and non-static report HTML)
- **AND** summary, CI, email, history, manifest, capabilities, help and version
  bytes stay unchanged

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

The report client SHALL defer its initial `revealHash()` until the window `load` event when `document.readyState !== 'complete'`, using `window.addEventListener('load', revealHash)`, and run it immediately when `'complete'`. Fresh-load `#scenario-*` deep links leave focus on the target summary; hidden targets stay skipped; static/no-JS unchanged.

#### Scenario: Fresh-load scenario deep links keep focus

- **WHEN** a new page opens a report URL with `#scenario-*` for a closed passed scenario, an open failed scenario or a baseline scenario
- **THEN** after `load` the target opens if needed, scrolls below the sticky bar and `document.activeElement` is the target `<summary>` (fresh-load focus stays on the target summary)
- **AND** the behavior is consistent with in-page links in Chromium, Firefox and WebKit

#### Scenario: Incident and hidden targets preserve S24/S25 behavior

- **WHEN** a fresh page opens `#incident` while the panel is visible (expanded or collapsed)
- **THEN** after `load` the panel is focused/expanded per S25 rules
- **AND** when URL filters hide the target (`?hide=failed#scenario-*`, `?query=...#scenario-*`, `?change=fixed#scenario-*`) or hide `#incident`, restored state and the conditional baseline script have applied before `load`, so the target stays hidden, is not focused and no conflicting state is cleared (UI-6 deferred)

#### Scenario: Hash changes and static reports stay unchanged

- **WHEN** the hash changes after load, an in-page link is clicked or the report is static/no-JS
- **THEN** `hashchange`/in-page focus and scrolling keep existing behavior
- **AND** static/no-JS reports remain script-free with unchanged server markup

### Requirement: Keep shared filter URL state canonical

After restoring shared filter state on load, the report client SHALL synchronize the URL with `syncUrl`: recognized lowercase `hide`, `tag` and `query` params with an empty effective state are removed and duplicates collapse to canonical form; unrelated params, case-variant keys (`HIDE`, `TAG`, `QUERY`) and the hash stay untouched. `replaceState` failures stay non-fatal; static/no-JS unchanged.

#### Scenario: Invalid and irrelevant parameters are cleaned

- **WHEN** the report opens with `?hide=unknown&hide=&tag=@missing&tag=&query=%20%20&HIDE=passed&utm=mail#scenario-1-1`
- **THEN** the URL has no `hide`, `tag` or `query` filter parameters after load
- **AND** `HIDE=passed`, `utm=mail` and the hash are preserved untouched
- **AND** the controls and filter state stay empty and all rows remain visible

#### Scenario: Valid state stays canonical and duplicates collapse

- **WHEN** the URL contains `?hide=passed&hide=unknown&hide=passed&tag=@a&query=%20alpha%20&utm=mail&TAG=@b&QUERY=beta#scenario-1-1`
- **THEN** the canonical URL keeps one `hide=passed`, `tag=@a`, `query=alpha`, `utm=mail`, `TAG=@b`, `QUERY=beta` and the hash
- **AND** the failed-only sentinel is kept only for the exact preset state and unknown `change` cleanup still belongs to the baseline script

#### Scenario: Blocked replaceState and no-JS stay safe

- **WHEN** `history.replaceState` throws or JavaScript is disabled
- **THEN** filtering and URL cleanup failures stay non-fatal and no-JS behavior is unchanged

### Requirement: Hide the slowest panel under shared filters

While any shared client filter state is active (non-empty normalized query, tag filter or hidden status/preset state), the client SHALL hide the opt-in S14 slowest-scenarios panel (located through its existing `#slowest-heading` section) like triage and sources, and restore it when cleared. Static/no-JS/unfiltered print stay visible; no new server markup/CSS is required. `?change=` alone leaves it visible; combined shared filters hide it.

#### Scenario: Active shared filters hide and clearing restores

- **WHEN** any shared filter state is active by search hit/no-match, tag filter, status chip, failed-only preset, combination or URL-restored state (including combined with `?change=`)
- **THEN** the slowest panel section is hidden like triage and sources while scenario rows/live count keep their existing behavior
- **AND** clearing the shared filter state shows the slowest panel again

#### Scenario: Static, no-JS, print and unfiltered stay visible

- **WHEN** the report is static, opened without JavaScript, printed unfiltered or opened with no shared filter active (including `?change=` alone)
- **THEN** the server-rendered slowest panel stays visible with unchanged markup
- **AND** reports without `--slowest` emit no slowest markup; `?change=` alone leaves the slowest panel visible while a combined active shared filter hides it, and independent baseline change-filter awareness remains excluded per `docs/BACKLOG.md`

### Requirement: Preserve S26 markup scope and update client/CSS pins

S26 fixes SHALL stay client-first: server/static markup (`renderIncident(..., staticMode=true)`), summary, CI, email, history, manifest, capabilities, help and version stay unchanged; no new catalog key or script file; shared `REPORT_CSS` is 46,074 B final (post-S26 CI fix 45,979 B historical, CSS hardening +95 B). `CLIENT_SCRIPT` stays under 17,500 B; pins are re-pinned once; ceilings follow the 2026-12-22 lead decision and stay unchanged.

#### Scenario: Static markup and CSS-free bytes stay identical

- **WHEN** S26 is implemented
- **THEN** `renderIncident(..., staticMode=true)`, summary, CI, email, history, manifest, capabilities, help and version bytes stay unchanged, and no new catalog key is added (21 `client.*` keys stay; the existing `client.searchNote` plural copy/description is updated in en/de and catalogs regenerated)
- **AND** static/server markup has no new attributes; static report HTML embeds the shared `REPORT_CSS` and is intentionally re-pinned with non-static reports on shared CSS revisions (post-S26 CI fix +23 B to 45,979 B historical; CSS hardening +95 B to 46,074 B, SHA-256 `45e90718…`: `.triage h2`/`.triageLead` wrap, shrinkable `.triageStatus`/`.triageScenarios a`; see `s26-evidence.md`)
- **AND** no new script file is added and `BASELINE_SCRIPT` stays unchanged

#### Scenario: Intentional client-script, CSS and golden pins

- **WHEN** `CLIENT_SCRIPT` or shared `REPORT_CSS` is rebuilt with `npm run assets`
- **THEN** default non-static report/client-script/hash/golden/parity/display-URI/chunk/S14 pins are intentionally re-pinned once as the third default report byte change in 0.9.0 (and post-S26 shared CSS re-pins static and non-static report HTML/pins)
- **AND** `CLIENT_SCRIPT` stays under 17,500 B (S26 review fix 16,999 B, 501 B headroom, +4 B over the 16,995 B implementation, +395 B over S25; pre-S26 post-S19 baseline 16,604/17,000 B, 396 B headroom; the post-S18 491,892/418,079 B bundle sizes are historical), with measured cli/index/compat sizes recorded against the current ceilings (S15, S16, S17 then S18 interleaved after S25; pre-S26 post-S19 baseline `dist/cli.js` 492,132/493,000 B, 868 B; `dist/index.js` 418,319/419,000 B, 681 B; S26 review-fix/pre-CI-fix historical `dist/cli.js` 492,611/493,000 B, 389 B; `dist/index.js` 418,798/419,000 B, 202 B; `REPORT_CSS` 45,956 B at `31f10ac`; post-S26 CI fix historical/pre-hardening `dist/cli.js` 492,634/493,000 B, 366 B; `dist/index.js` 418,821/419,000 B, 179 B; `REPORT_CSS` 45,979 B; current final post-hardening `dist/cli.js` 492,729/493,000 B, 271 B; `dist/index.js` 418,916/419,000 B, 84 B; `REPORT_CSS` 46,074 B; compat 18,696/18,715 B and 300/306 B, 19/6 B; no bundle or compat ceiling was changed in S26 or the follow-ups)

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

## MODIFIED Requirements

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

### Requirement: Lead the Report view with the first incident

The Report view SHALL render an incident panel when at least one executed
scenario has final status `failed`, `undefined`, `ambiguous` or `pending`. The
panel SHALL resolve the first such scenario in the ordered feature/scenario
list used by the triage and the index. It SHALL be absent when no scenario is
in that set.

#### Scenario: One failed scenario

- **WHEN** one executed scenario has final status `failed`
- **THEN** the panel renders below the toolbar and above the baseline panel and
  the triage block
- **AND** it names the feature and scenario, shows the `Failed` status and the
  first failing step or hook with the first line of its message
- **AND** the triage block and the feature index still render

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
- **AND** no new server selector attribute and no new script are added; the
  shared client changes are the failure copy scope, scenario-scoped
  expand/collapse, the list-scoped empty copy, the row highlight guard and the
  incident-panel visibility follow (S24 locates the incident row through the
  existing `a[href="#incident"]` link), followed by S25's collapsible panel
  (behaviour preserved: the incident row is no longer an open `<details>`, so
  the guard follows the markup)

#### Scenario: Mixed skipped and failed rows

- **WHEN** the run contains failed, skipped and unknown rows
- **THEN** the panel selects the first incident in the set and the remaining
  count covers the incident set only
- **AND** the triage keeps its broader attention list, including skipped

#### Scenario: Incident row is a link

- **WHEN** the panel resolves a scenario
- **THEN** that scenario's row in the index keeps its status, name, tags,
  thumbnail, duration and `scenarioId` anchor
- **AND** its disclosure is replaced by a link to the panel labelled
  `Shown above`, wherever the grouping places it (standalone, under a rule or a
  nested outline/example row)
- **AND** its detail is not rendered a second time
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
- **AND** server markup and static/no-JavaScript behavior are unchanged

#### Scenario: Expand and collapse controls

- **WHEN** the visitor uses the toolbar's expand or collapse control
- **THEN** it scopes to the scenario rows
- **AND** the incident panel's own state is unchanged: a default-open panel
  stays open, a user-collapsed panel stays collapsed, and its `aria-expanded`
  and label do not change (covered by an explicit e2e check)
- **AND** the controls' copy names the scenario rows, not the panel

#### Scenario: Static and print

- **WHEN** the report renders in static, print or PDF form
- **THEN** the panel renders with the same content and no controls
- **AND** the row link prints as text

#### Scenario: Run-level hook failure

- **WHEN** a BeforeAll or AfterAll hook fails without a scenario in the
  incident set
- **THEN** no incident panel renders
- **AND** the existing run hooks section shows the error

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
