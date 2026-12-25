# Spec Delta

## MODIFIED Requirements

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
- **AND** the `client.*` count pin in `test/render/render-print.test.ts` is updated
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
