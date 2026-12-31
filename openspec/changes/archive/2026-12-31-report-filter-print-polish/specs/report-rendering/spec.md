# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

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
