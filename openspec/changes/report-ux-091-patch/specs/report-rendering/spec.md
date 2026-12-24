# Spec Delta

## MODIFIED Requirements

### Requirement: Incident panel follows active filters

When a filter (shared search/tag/status/preset filter OR active baseline change filter) hides the incident row in a scripted report, the report SHALL hide `#incident` with that row and restore it when visible. Server markup, static/no-JS markup and `renderIncident` static bytes stay unchanged; unfiltered print keeps the panel expanded and visible, while a filter-hidden panel stays hidden in print.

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
- **THEN** the server-rendered `#incident` panel stays visible with unchanged
  markup and `renderIncident(..., staticMode=true)` output stays byte-identical
  to HEAD
- **AND** no new script file is added beyond the existing conditional scripts
- **AND** unfiltered print and PDF behavior are unchanged (print/PDF expands
  the detail of a visible panel, while a filter-hidden `#incident` stays hidden
  under `[hidden]`)

#### Scenario: Narrow viewport, text zoom and dark mode

- **WHEN** the `#incident` panel is hidden and restored at 320 px, at 200 % text
  zoom and in dark mode (including restoration by clearing `?change=`)
- **THEN** the page does not overflow horizontally, no empty panel gap or layout
  collapse remains and hidden content is not focusable
- **AND** the restored panel keeps its existing dark-mode styles and contrast

#### Scenario: Intentional client bundle and byte pin update

- **WHEN** the fix is implemented and the client bundles are rebuilt
- **THEN** no server markup, new script file or stylesheet rule is added,
  `CLIENT_SCRIPT` stays under its 17,500-byte budget and `BASELINE_SCRIPT` stays
  under its 6,000-byte budget (and combined `BASELINE_CSS + BASELINE_SCRIPT`
  under 12,000 bytes)
- **AND** default non-static report/client-script/hash/golden/parity pins are
  updated intentionally for the client-script delta only, while static report
  HTML bytes, summary, CI, email, history, help and server markup bytes stay
  unchanged (capabilities and manifest hashes change only where the version
  literal or `src/pdf.ts` guidance changed)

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

### Requirement: Keep the default report budgets and no-JS behaviour

Without the flag, a default report SHALL keep its no-JS behaviour, its client bundle under 17.5 KB (17,500 bytes) and its no-network baseline, except for the one-main wrapper and the narrow metadata rule owned by this change. The committed characterization hashes and golden HTML SHALL be re-pinned to the one-main document. The one-main diff is S14/S26 history; later approved client-script changes re-pin default hashes/bytes within budget/ceiling rules. No runtime dependency SHALL be added.

#### Scenario: Default characterization

- **WHEN** the standard fixtures are rendered without `--static`
- **THEN** the committed characterization hashes and golden HTML match the
  re-pinned baseline document (one-main at S14/S26; later approved client-script
  changes re-pin deliberately)
- **AND** the client bundle stays under 17,500 B

#### Scenario: Default no-JS

- **WHEN** the default report is opened without JavaScript
- **THEN** the active Report view is visible
- **AND** Details and Trends stay inert like today
- **AND** closed details stay closed

#### Scenario: No-history default bytes

- **WHEN** a default report without a Trends section is rendered
- **THEN** its bytes match the re-pinned characterization hash
- **AND** at the S14/S26 one-main baseline the only diff from the previous hash is the wrapper move (the one `<main>` around the present panels and the `<div class="shell">` inside `#report-view`), the narrow metadata CSS and the matched closing tags; later approved `CLIENT_SCRIPT` changes (including 0.9.1 client fixes) re-pin default report hashes/bytes within the budget and ceiling rules

#### Scenario: History default bytes

- **WHEN** a default report with two history runs is rendered
- **THEN** it contains the Trends shell CSS
- **AND** its bytes match the re-pinned history characterization hash (later approved client-script changes re-pin it within the budget/ceiling rules)
- **AND** it contains exactly one `<main>` around the three panels

#### Scenario: Dependency surface

- **WHEN** the change is complete
- **THEN** no runtime dependency is added
- **AND** the report still makes no network request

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

- **WHEN** the report is static, printed unfiltered or opened without JavaScript at 320 px with 200 % text zoom
- **THEN** the section is visible with its entries and links
- **AND** a filter-hidden slowest panel (active shared filter or non-`all` `change` filter) stays hidden in print via `[hidden]` styling
- **AND** the page does not overflow horizontally

#### Scenario: No option and no executed scenarios

- **WHEN** `--slowest` is absent
- **THEN** no slowest section or option-specific CSS is emitted; report bytes use the pinned shared report-shell CSS (equal to 0.8.0 only at the S14 baseline; later shared-shell CSS revisions re-pin default report bytes)
- **WHEN** `--slowest 5` is used on a run with no executed scenarios or only
  skipped-status scenarios
- **THEN** the section is omitted rather than rendering an empty list
- **WHEN** `--slowest 5` is used on a run with two executed scenarios
- **THEN** the localized note reports `{count}` = 2 (shown rows), not 5

## ADDED Requirements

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
