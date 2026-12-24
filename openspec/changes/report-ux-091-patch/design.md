# Design

## Context

Tolkira renders one self-contained HTML file server-side (`src/render/chunks.ts`
assembles `REPORT_CSS` + conditional `BASELINE_CSS`, view markup and optional
inline scripts). For scripted non-static reports, chunk order in
`src/render/chunks.ts` (lines 199–204) is:

1. `CLIENT_SCRIPT` (`src/render/report-client.ts`, bundled with
   `@cucumber/tag-expressions` into `src/render/client-bundle.ts` by
   `scripts/build-search.mjs`, current minified length **16,999 B** against the
   strict `< 17_500` limit (`MAX_BYTES = 17_500`, asserted as
   `expect(CLIENT_SCRIPT.length).toBeLessThan(17_500)` in
   `test/client-bundle.test.ts:13`) — only **501 B headroom**);
2. `BASELINE_SCRIPT` (`scripts/baseline-client.ts`, only embedded when
   `viewOptions.comparison` is present and `static` is false; current minified
   length **3,133 B** vs `MAX_BASELINE_BYTES = 6_000`, plus
   `BASELINE_ASSETS_CEILING = 12_000` combined with `BASELINE_CSS` in
   `test/render-baseline-filter.test.ts`);
3. `PRINT_SCRIPT` (not touched here).

Existing 0.9.0 facts (verified in code, do not re-implement):

- S24: `apply()` in `src/render/report-client.ts` hides `#incident` when the
  incident scenario row (`[data-scenario]` containing `a[href="#incident"]`) is
  `hidden`, and restores it when visible. It also toggles `triage`, `sources`
  and `slowest` (`#slowest-heading` `.closest('section')`) `hidden` whenever
  `filtered` (`Boolean(query || tag || state.hidden.size)`).
- S25: `incidentCollapsed` is an in-memory flag with
  `setIncidentCollapsed()`; collapse state is preserved across filter hide/show.
  Expand/Collapse all only iterate `scenarios` (`<details>` rows) and do not
  touch the incident panel toggle.
- S26: `revealHash()` opens ancestor `<details>`, expands `#incident` if its id
  matches, focuses `target.tagName === 'DETAILS' ? target.querySelector('summary') : target`
  and scrolls below sticky bar. Initial `revealHash` is deferred to `window`
  `load` unless `document.readyState === 'complete'`, and is also bound to
  `window.addEventListener('hashchange', revealHash)`.
  `restoreUrlState()` calls `apply()` (if filters active) and `syncUrl()`
  (`serializeUrlState` in `src/render/search.ts` touches only lowercase
  `query`, `hide`, `tag`, preserving `change`, unrelated params and hash).
  `revealHash()` is registered on `load`, which fires after `BASELINE_SCRIPT`
  has synchronously run its top-level `?change=` restore code.
- Baseline `apply()` in `scripts/baseline-client.ts`: when `change !== 'all'`,
  hides non-matching rows (`scenario.hidden = true`), hides empty groups and
  `triage`/`sources`, hides `searchNote`, updates live count and `empty`.
  When `change === 'all'`, `apply()` is currently a **no-op** (`if (change === 'all') return;`)
  and relies on dispatching `input` on `input[data-search]` to make the shared
  client re-run its `apply()`. Its document listeners skip events whose
  `event.target === select` (`select[data-change-filter]`). That existing
  `<select>` change flow cleanly restores shared state on `All` (pinned by
  `baseline-filter.spec.ts`), but while `change !== 'all'` baseline `apply()`
  hides rows without updating `#incident` (S24 ran earlier on shared rows only)
  or the slowest section.
- Slowest markup: `<section class="triage" aria-labelledby="slowest-heading">`
  (no `data-triage` attribute — triage details box has `[data-triage]`, so
  querying `[data-triage]` never hits slowest). Its `<p class="triageLead">`
  holds `report.slowestNote` rendered server-side; `renderSlowestPanel`
  returns `''` when `options.slowest === undefined` or eligible rows = 0.
- Tabs: server `tabBar()` in `src/render/chunks.ts` emits `<button class="view" id="view-report" type="button" role="tab" data-view="report" aria-selected="true" aria-controls="report-view">` etc. with NO `tabindex` attribute today. `report-client.ts` `showView(name)` toggles `aria-selected` and panel `hidden`, and keydown handler on `[role="tablist"]` already handles `ArrowLeft`, `ArrowRight`, `Home`, `End` and calls `views[next]?.focus()` + `showView(...)`. `#report-view` and `#analysis-view` tabpanels already have `tabindex="0"` in interactive markup (`report.ts` line 169, `details.ts` line 141).
- Scenario ids: `scenarioId(featureIndex, scenarioIndex)` in
  `src/render/dom-contract.ts` returns `scenario-${featureIndex+1}-${scenarioIndex+1}`.
  `src/render/scenarios.ts` line 377–381 renders the incident's row as
  `<div class="scenario" id="${id}" data-scenario ...>` (a `<div>`, no
  `tabindex`, with `Shown above` link to `#incident`) and every other scenario
  row as `<details class="scenario" id="${id}" data-scenario ...>`.
  `#incident` itself is `<section class="incident ..." id="incident" tabindex="-1" aria-labelledby="incident-heading">`
  (`src/render/incident.ts` line 160).
- `t.clientMessages()` embeds ONLY `client.*` catalog keys in the inert JSON
  `<script type="application/json" id="tolkira-messages">` block. Therefore the
  slowest note is server-rendered only and is NOT part of `CLIENT_SCRIPT`/`BASELINE_SCRIPT`
  strings; updating `report.slowestNote` affects the slowest lead `<p>` bytes
  (and only for `--slowest` reports with German locale when branches differ,
  or English description only in `en.json`). `src/i18n/catalogs.ts` itself is
  imported by server i18n and bundled into `dist/cli.js` and `dist/index.js`,
  so German catalog growth (~70 B each) changes parity bundle sizes and must be
  re-baselined in Slice B (see D6).

Relevant ADRs: ADR 0001 (hybrid report engine — Tolkira owns shell/adapters),
ADR 0002 (single package, ESM, Node 22+), ADR 0004 (normalize to Messages; here
only external `fast-xml-parser` JUnit parser boundary), ADR 0005 (server-rendered
shell — keep HTML server-rendered, client script progressive enhancement only),
ADR 0006 (inline attachments — data URIs only, offline/CSP invariants), ADR 0007
(optional PDF engine via dynamic `playwright-core` peer). No custom Gherkin
renderer and no fork of legacy reporter templates.

Data flow unchanged: input files → adapters/normalize to Messages →
`buildReportModel` → `renderRunChunks` (server HTML chunks + optional inline
`CLIENT_SCRIPT`/`BASELINE_SCRIPT`) → single HTML file written atomically. In the
browser, inline scripts progressively enhance the already-rendered DOM and
sync URL state via `history.replaceState`. Dependencies:
`fast-xml-parser` (`src/input/junit.ts` dynamic import, external in tsdown via
`tsdown.config.mjs` `deps.neverBundle`), `fast-check` (dev-only property tests),
`playwright`/`@playwright/test` (dev e2e) and `playwright-core` (optional peer
for PDF, external via tsdown and `peerDependenciesMeta.optional`).

## Goals / Non-Goals

**Goals:**

- Close the six 0.9.0 deferred UX items cleanly with client-only changes and
  zero server markup/CSS byte deltas.
- Keep shared-client/baseline-client coordination loop-free and deterministic,
  and land all three dependency bumps on current stable versions with
  Dependabot minor/patch grouping and no version ignores.
- Keep test strength: never delete, skip or weaken assertions; update old
  contract pins only to the new explicitly approved behavior and add stronger
  replacement coverage in the same TDD slice.

**Non-Goals:**

- Any structural refactor or helper/file split (B-057 deferred to structure
  release), server markup/CSS redesign, slowest print `break-inside` rule,
  B-070 tag-select clipping fix, incident overload/noise redesign, new locales,
  B-068 producer-text redaction, Playwright prereleases, or `@fast-check/vitest`
  version change.

## Decisions

### D1 — UI-6 hidden scenario deep-link rule: clear the four filter params in one pass on scenario-row hashes only

**Decision:** On `revealHash()` (both initial deferred/immediate run and
`hashchange`), decode `location.hash.slice(1)` safely (`try/catch` for
`decodeURIComponent`), look up `document.getElementById(id)`, and check:

1. Target exists AND `target.hasAttribute('data-scenario')` (equivalent to
   matching `id` starting with `scenario-` in this DOM — checking the attribute
   is more robust and matches `SCENARIO_ATTRIBUTE`).
2. Target is currently hidden by filter state (`target.hidden` OR
   `target.closest('[hidden]')` — note: if a feature `<details>` is closed
   `[open]` false, that is NOT `[hidden]` and is already handled by opening
   ancestor `<details>` without clearing filters; `[hidden]` ancestors on
   features are set by `apply()`/`baseline apply()` when groups become empty).
3. Only in that case: clear `query`, `hide`, `tag` and `change` once.

To clear deterministically with ZERO new listeners and ZERO recursion:
Add a tiny internal helper `clearAllFilters()` inside `report-client.ts`:
1. Reset shared state and DOM controls:
   `state.query = ''; state.hidden.clear(); state.tag = '';`
   `if (search) search.value = ''; if (tagFilter) tagFilter.value = ''; syncFilterUi();`
   (guard nullable `search`/`tagFilter` before assigning `.value`).
2. Update baseline state by driving its **already-existing** `<select>` change
   handler, written without assignment-in-condition or nullable dereference:
   ```ts
   const cs = document.querySelector<HTMLSelectElement>(
     'select[data-change-filter]',
   );
   if (cs) {
     cs.value = 'all';
     cs.dispatchEvent(new Event('change'));
   }
   if (!search || !cs) {
     apply();
     syncUrl();
   }
   ```
   (non-bubbling is enough because baseline's handler is attached directly to
   `select`, and non-bubbling guarantees document-level listeners never fire).
   When `cs` and `search` both exist (normal baseline report), the baseline
   handler already runs shared `apply()` + `syncUrl()` via its `search` `input`
   dispatch, so the guard does nothing extra. If `select[data-change-filter]`
   exists but `input[data-search]` is absent (not reachable in current markup),
   `clearAllFilters()` falls back to shared `apply()` + `syncUrl()` through
   `if (!search || !cs)`, so the defensive edge still restores shared row/panel
   state; the shared `if (search)` guard prevents nullable dereferences.
   That existing baseline `select` change listener (measured trace verified in
   code):
   - sets its closure `change = 'all'`;
   - dispatches `search.dispatchEvent(new Event('input', { bubbles: true }))`
     which runs shared `search` `input` handler (`state.query = ''` → `apply()`
     → resets all rows from `state` so all rows now satisfy shared filters,
     syncs `#incident` and `slowest` via S24/S26, calls `syncUrl()`), then
     baseline's document bubble `input` listener calls baseline `apply()` which
     early-returns for `change === 'all'` (leaving shared's clean state intact!),
     then the select handler runs baseline `syncUrl()`;
   - runs baseline `syncUrl()` which deletes `change` from the URL via
     `history.replaceState` (preserving hash and unrelated params).
   Both `syncUrl()` implementations preserve the hash: `search.ts:136-147`
   builds `new URL(current)` and `scripts/baseline-client.ts:72-81` builds
   `new URL(location.href)`; `history.replaceState` never fires `hashchange`;
   and `CLIENT_SCRIPT`'s `load`-deferred `revealHash` runs AFTER the synchronous
   top-level `BASELINE_SCRIPT` `?change=` restore (both verified in code).
   If `cs` is absent (non-baseline report), call shared `apply()` + `syncUrl()`
   directly (already in scope).
Result: after `clearAllFilters()` returns, all rows/panels match empty shared
filter state, baseline closure `change` is `'all'`, `<select>` value is `'all'`,
and the URL has zero lowercase `query`, `hide`, `tag`, `change` parameters while
preserving unrelated params (like `utm`, `HIDE`) and `location.hash`. The four
filter parameters are removed synchronously via `history.replaceState` (one or
two idempotent calls, never `pushState`), no `hashchange` is fired. On
`revealHash()` after `clearAllFilters()`, re-read `target` visibility
(`target.hidden` is now false), then open ancestor `<details>` and focus/scroll
as usual. Since target is now visible, a subsequent `hashchange` to the same
hash finds `!hidden` and performs zero `replaceState` calls — provably
loop-free.

**Budget discipline (all client slices):** `CLIENT_SCRIPT` is currently 16,999 B
against a hard strict `< 17_500` limit (`MAX_BYTES = 17_500`, asserted as
`expect(CLIENT_SCRIPT.length).toBeLessThan(17_500)` in
`test/client-bundle.test.ts:13`; ~501 B headroom, very tight). Keep every addition
inside existing helpers/variables — reuse `state`, `search`, `tagFilter`,
`syncFilterUi`, `apply`, `syncUrl`, `SCENARIO_ATTRIBUTE`, `incidentPanel`,
`expandIncident`, the already-existing `slowest` const and `revealHash()`'s
existing `focusTarget`/`scrollTarget` variables (see D3; do NOT add a new slowest
selector or a second focus/scroll branch; for the change `<select>` use the
single short lookup inside the helper). Run `npm run assets` after each GREEN
step, record the exact `CLIENT_SCRIPT` byte count from
`src/render/client-bundle.ts`, and STOP and report to the coordinator if it is
`>= 17,500` B (NEVER raise the cap silently, NEVER weaken tests to fit).

**Alternatives considered:**
- *Clear only on initial load, show a notice on in-page `hashchange` (or clear on
  neither and only show notice):* rejected — inconsistent between load and
  in-page link click (e.g. triage/slowest/filtered links or hash edits), adds a
  new localized notice string (`client.*` key and bundle bytes on a 501 B budget)
  and leaves the user on an unfocused page. Explicit deep link to `#scenario-*`
  expresses unambiguous intent to view that scenario.
- *Clear only the minimal conflicting subset (e.g. drop `?change=` only if
  shared filters already match the target):* rejected for spec ambiguity —
  testing which subset suffices depends on matching semantics (tag expression
  search, group search text) and duplicates shared client matching logic inside
  another script. One deterministic rule ("scenario hash target hidden by active
  filter state ⇒ clear `query`/`hide`/`tag`/`change` together") is O(1) to
  reason about, small in bytes and 100 % testable.
- *Clear for every hash including `#incident` or `#feature-1`:* rejected —
  violates S24/S25 guarantee (`test('does not force a filtered-out panel visible or focusable through the #incident hash', ...)` at `test/e2e/incident-filters.spec.ts:517` and the S24/S26 `#incident` filter-hidden checks in `ui-audit-s26.spec.ts`).

**Interaction with existing tests (must be deliberately updated, never weakened):**
`test/e2e/ui-audit-s26.spec.ts:526` (`'keeps S24-hidden deep-link targets hidden and unfocused on fresh load'`)
currently asserts that `?hide=failed#${openId}`, `?query=no-such-match#${closedId}`
and `?change=fixed#${staysId}` leave `#scenario-*` hidden. Under D1 these exact
three cases become RED and are rewritten in the same TDD-Red task into the new
approved assertions (row visible, `summary` focused after `load`, filter params
cleared from URL while hash and unrelated params preserved, unrelated
`#incident`-when-hidden non-scenario cases still hidden/unfocused — add explicit
`#incident` hidden-hash preservation assertions so S24 safety coverage is
REPLACED, not reduced). D1 also changes results in three existing regression
tests that navigate to `#scenario-1-1` (passed scenario `alpha one`) with
filters that hide it, so they are deliberately rewritten in the same RED task:
`test/e2e/search-state.spec.ts:262-296`
(`'restores query, hide and tag after a reload'`),
`test/e2e/search-state.spec.ts:298-337`
(`'restores query, repeated hide and tag parameters and syncs controls'`) and
`test/e2e/ui-audit-s26.spec.ts:606-641`
(`'canonicalizes valid filter URL state and collapses duplicates across reloads'`).
Change their `#scenario-1-1` hash to the real non-scenario anchor `#feature-list`
(`src/render/report.ts:185`) and update hash expectations so URL
restoration/canonicalization coverage stays intact; add new fresh-load, reload
and `hashchange` conflict-clearing tests covering hidden scenario hashes. Also
check `test/e2e/incident-filters.spec.ts:517` (`#incident` hash, then the
visible `#scenario-1-3` under `?query=checkout receipt`) — `#incident` targets
`#incident`, NOT the scenario `<div>` id, and `#scenario-1-3` is visible, so it
stays untouched and green.

### D2 — Baseline-client coordination seam and panel visibility rules (verified minimal)

**Key observation from code (`scripts/baseline-client.ts` lines 82–151):**
1. Shared filter handlers (`search` `input`, `tagFilter` `change`, status/preset
   `click`) are attached to their target elements in `report-client.ts` and run
   `apply()` + `syncUrl()` BEFORE `document` bubble listeners run. Baseline's
   document `input`/`change`/`click` listeners (lines 138–152) therefore always
   run `apply()` AFTER shared `apply()` on every shared filter change (baseline's
   `document` `click` listener covers status/preset buttons via `closest(...)`).
2. Baseline's `apply()` early-returns on `change === 'all'`. That is safe and
   **must be kept**: on Baseline `<select>` change to `All`, the existing
   `select` change handler dispatches `search` `input` (running shared `apply()`
   which un-hides shared-matching rows, restores `triage`/`sources`/`slowest`
   per shared `filtered`, recomputes `searchNote` — verified by
   `baseline-filter.spec.ts:789–795` which expects `20 of 30 matches expanded`
   restored on `All` — and updates `#incident` per S24), and then baseline
   `apply()` early-return leaves that clean shared state intact. If baseline
   `apply()` ran destructive row/group logic for `'all'`, it would clobber
   `searchNote` or group state. Keeping `if (change === 'all') return;` means
   ZERO new `searchNote`/live-count/triage restoration logic is needed!
3. When `change !== 'all'` (initial `?change=new-failure|fixed|changed` or via
   `<select>` or shared filter events bubbling to document): baseline `apply()`
   already hides non-matching rows (`scenario.hidden = true` — it NEVER sets
   `scenario.hidden = false`, so shared-hidden rows stay hidden — AND
   semantics!), hides empty groups, hides `triage`/`sources` and `searchNote`,
   updates `live` and `empty`. The ONLY missing pieces are two lines at the end
   of the `change !== 'all'` branch of baseline `apply()`:
   - `#incident`: compute the incident scenario row with the exact S24 lookup
     (`document.querySelector('[data-scenario] a[href="#incident"]')?.closest('[data-scenario]')`
     using the existing `SCENARIO_ATTRIBUTE` constant already imported) and set
     `incidentPanel.hidden = incidentRow.hidden` when both exist.
   - slowest panel: `const slowest = document.getElementById('slowest-heading')?.closest('section')`
     and set `slowest.hidden = true` (since `change !== 'all'` is true here; when
     `change` later returns to `'all'`, shared `apply()` from the `search` `input`
     dispatch already sets `slowest.hidden = filtered` so slowest restores iff
     no shared filter is active — exact spec rule!).
   Cost in `BASELINE_SCRIPT`: ~200–260 B minified → ~3,400 B vs 6,000 B budget
   (and combined `BASELINE_CSS + BASELINE_SCRIPT` still well under 12,000 B).

**Why predicate `change !== 'all'` for slowest rather than row-level `<li>` hiding:**
Slowest `<li class="triageItem">` items contain links `href="#scenario-..."` and
never receive `hidden` toggles from either script. Mirroring S26's panel-level
rule (hide the whole panel whenever `change !== 'all'` OR shared filters active)
is exact, consistent with triage/sources, and matches the modified
`Hide the slowest panel under shared filters` spec.

**Loop-freedom proof:**
- Baseline `apply()` dispatches NO DOM events and calls NO `replaceState`
  (`syncUrl()` is only called at startup URL canonicalization and in the
  `select` `change` listener, never inside `apply()`).
- Baseline `select` `change` handler dispatches ONE `input` event on `search`;
  shared `search` `input` handler does NOT re-dispatch `input`, and baseline's
  document `input` listener calls `apply()` which early-returns for `'all'` or
  runs its idempotent DOM writes without dispatching events. Max listener depth
  is 1 (select change → search input → shared apply + baseline bubble apply →
  return → baseline apply → syncUrl). Zero infinite loops.
- D1 `clearAllFilters()` calls `cs.dispatchEvent(new Event('change'))`
  (non-bubbling), reusing that exact non-recursive path.

**Budget impact on `CLIENT_SCRIPT` (16,999 B now, strict `< 17_500` limit, only 501 B headroom — very tight):**
1. Roving tabindex: add `button.tabIndex = active ? 0 : -1;` inside existing
   `showView()` loop (~18 B minified) — runs on load via existing `showView('report')`.
2. Visible-scoped Expand/Collapse all: skip `scenario.hidden || scenario.closest('[hidden]')`
   and guard feature opening with `!feature.hidden` (~45 B minified).
3. D1 `clearAllFilters()` + D3 `<div>` row focus: reuse `revealHash()`'s existing
   `focusTarget`/`scrollTarget` variables and existing focus/try-catch/scroll
   path. Measured via esbuild prototype: **Variant B ~17,408 B** (**+409 B over
   16,999 B**, ~90 B margin under `test/client-bundle.test.ts:13`'s strict
   `< 17_500`), whereas a duplicated focus/scroll branch (Variant A) measured
   ~17,490 B. Keep every addition inside existing helpers/variables (`state`,
   `search`, `tagFilter`, `syncFilterUi`, `apply`, `syncUrl`, `SCENARIO_ATTRIBUTE`,
   `incidentPanel`, `expandIncident`, existing `focusTarget`/`scrollTarget`, and
   the already-existing `slowest` const; do NOT add a new slowest selector; for
   the change `<select>` use one short lookup inside the helper). Run
   `npm run assets` after each GREEN step, print the exact `CLIENT_SCRIPT` byte
   count from `src/render/client-bundle.ts`, and STOP and report to the
   coordinator if it is `>= 17,500` B (NEVER raise the cap silently, NEVER weaken
   tests to fit).

### D3 — Incident `<div>` row hash focus: reuse `revealHash()` focus/scroll path on `#incident`

In `revealHash()`, after D1 visibility resolution, if the target is a
non-`<details>` `data-scenario` row (the incident row
`<div class="scenario" id="scenario-...">`) and `incidentPanel` exists and
`!incidentPanel.hidden`:
- expand it via `expandIncident()` (so collapsed panel content is reachable when
  the user navigated to its incident row);
- set `focusTarget = incidentPanel` and `scrollTarget = incidentPanel`, reusing
  `revealHash()`'s existing `focusTarget` and `scrollTarget` variables rather
  than writing a second copy of the focus/try-catch/scroll/focus code path;
- run the existing `syncScrollPadding()` -> `scrollTarget.scrollIntoView()` ->
  `focusTarget.focus({ preventScroll: true })` path (keeping
  `scrollTarget = incidentPanel` so the focused element is visible below
  `.topbar`).
If `incidentPanel` is null or still `.hidden` after visibility resolution, skip
focus and scroll for that target (never force-show a panel hidden by S24). Keep
`target.tagName === 'DETAILS'` focusing its `<summary>` unchanged, and
non-scenario non-DETAILS targets (such as `#incident` itself or headings) on the
existing path (`target` focused if focusable — `#incident` already has
`tabindex="-1"`). Zero changes to `src/render/scenarios.ts` or
`src/render/incident.ts`.

Budget: Variant B (shared `focusTarget`/`scrollTarget`) was measured via an
esbuild prototype at **~17,408 B** (+409 B over 16,999 B), ~90 B margin under
`test/client-bundle.test.ts:13`'s strict `< 17_500` limit; Variant A (duplicated
focus/scroll branch) measured ~17,490 B. Run `npm run assets` after each GREEN
step, print the exact `CLIENT_SCRIPT` byte count from
`src/render/client-bundle.ts`, and stop if it is `>= 17_500` (never raise the
cap).

### D4 — Roving tabindex and Tab-key behavior on view tabs

- Initialize and update via `showView(name)`: inside the existing loop over
  `views`, set `button.tabIndex = active ? 0 : -1;` alongside
  `button.setAttribute('aria-selected', ...)`.
- Server `tabBar()` in `src/render/chunks.ts` is NOT changed → server HTML byte
  pins for tab markup, static reports (which omit tab bar entirely) and golden
  static HTML are unaffected.
- On load `showView('report')` already runs at the bottom of `report-client.ts`,
  setting `#view-report` `tabindex="0"` and inactive tabs `tabindex="-1"`.
- ArrowLeft/ArrowRight/Home/End handler already calls `views[next]?.focus()`
  and `showView(...)` → updates focus, `aria-selected`, `tabindex` and panel
  visibility atomically. `window.scrollTo(0, 0)` in `showView` is preserved.
- Clicking a tab calls `showView(...)` → `tabIndex` follows selection.
- Budget: keep this inside the existing `showView()` loop/variables; run
  `npm run assets`, record the measured client byte count, and STOP if
  `CLIENT_SCRIPT` reaches or exceeds 17,500 B (it must stay `< 17,500` B per
  `test/client-bundle.test.ts:13`; see D1 budget discipline; never raise the cap
  silently or weaken tests).

### D5 — Visible-scoped Expand / Collapse all

In the `[data-expand]` click handler of `src/render/report-client.ts`:
- Compute visibility predicate for a detail row: `!scenario.hidden && !scenario.closest('[hidden]')`
  (in case its group/feature is hidden; `Element.prototype.closest` is already
  used in this bundle). Note closed ancestor `<details>` (e.g. feature collapsed
  manually while row not `[hidden]`) still counts as visible for filter purposes —
  `apply()` hides empty features via `feature.hidden`, and Expand all sets
  non-hidden features `open = true` (`if (open) for (const feature of features) if (!feature.hidden) feature.open = true;`),
  so rows inside features get opened and revealed. Do NOT treat an *unfiltered*
  closed `<details class="feature">` as a "hidden group" — only `[hidden]`
  groups exclude rows from Expand/Collapse-all (matches spec wording "not
  `[hidden]` rows and not rows inside hidden groups" and keeps existing
  `if (open) ... feature.open = true` behavior).
- For `open === true` (Expand all): iterate `scenarios`, skip `scenario.hidden || scenario.closest('[hidden]')`,
  open the rest, and push newly opened detail rows into `searchOpened` when
  `state.query` is active and `!searchOpened.includes(scenario)` (preserving the
  S26 note contract that Expand all over query-opened rows is tracked in
  `searchOpened` so subsequent `apply()` resets non-matching tracked rows).
- For `open === false` (Collapse all): iterate visible `scenarios` (same
  predicate) and set `scenario.open = false`; ALSO close all currently tracked
  `searchOpened` rows? Per spec: hidden rows keep their prior/bookkept state —
  but check existing S26 behavior pinned by `ui-audit-s26.spec.ts:430`:
  `Collapse all` then clicking a passed chip updates note to `20 of 25 matches expanded`
  (line 450: after Collapse all, line 450 expects 20 open again once query auto-open re-applies? Let's look: lines 444–451 deselect `passed` chip (only incident row visible, note hidden), then re-select `passed` chip → `apply()` runs `rowsToOpen` (20 rows) which are currently closed → opens 20. That works because `searchOpened` was cleared inside `apply()`.)
  So Collapse all simply sets `scenario.open = false` for visible details, calls
  `syncSearchNote()`, and leaves `searchOpened` array handling identical to today
  (existing code does not clear `searchOpened` on Collapse-all click — `apply()`
  clears it later; preserving that avoids breaking `ui-audit-s26.spec.ts:430–451`).
- Hidden rows: when `apply()` later un-hides a row that was hidden at Expand-all
  time, existing `hiddenOpen` WeakMap logic restores its pre-hide open state
  (which was `false` after filter hid it), so hidden failed rows do NOT pop open.
  Tests must first close detail rows (Collapse all) so hidden failed rows start
  closed, plus assert a second case where a row opened before hiding (user or
  active-query auto-open) restores `open=true` via `hiddenOpen`.
- Budget: keep this inside the existing `[data-expand]` handler and `scenarios`/
  `features` loops; run `npm run assets`, record the measured client byte count,
  and STOP if `CLIENT_SCRIPT` reaches or exceeds 17,500 B (it must stay
  `< 17,500` B per `test/client-bundle.test.ts:13`; see D1 budget discipline;
  never raise the cap silently or weaken tests).

**Existing tests checked:**
- `test/e2e/incident-filters.spec.ts:575` (`keeps expand and collapse controls scoped to rows while a filter hides the panel`):
  search `'checkout receipt'` hides panel, Expand all → panel stays hidden,
  Collapse all → panel stays hidden, clear search → panel visible. With D5:
  `incidentRow` is a `<div>` (not `<details>`) so it is never in `scenarios`
  anyway; Expand all only touches visible `<details>` rows — panel behavior
  unchanged → **stays green without edits**.
- `test/e2e/ui-audit-s26.spec.ts:425` and `test/e2e/search.spec.ts:279` use
  query-only auto-open (all 24 detail rows visible) → Expand all still opens 24
  details → **stays green**.
- Add NEW e2e tests for status-chip-hidden Failed rows + Expand all / Collapse all
  (0 visible rows, subset hidden, inside hidden feature group).

### D6 — German `slowestNote` ICU plural and catalog regeneration

**Catalog changes:**
- `src/i18n/locales/de.json`:
  `"report.slowestNote": "{count, plural, one {Das # langsamste Szenario nach Szenariodauer.} other {Die # langsamsten nach Szenariodauer.}}"`
- `src/i18n/locales/en.json`:
  keep `"message": "Top {count} by scenario duration."` (English grammar is
  already fine with `Top 1 by ...` and `Top {count}` placeholder — keeping English
  string identical avoids breaking English byte expectations beyond client
  scripts), update `"description"` to mention singular/plural German branch and
  shown-row count, e.g. `"Note above the slowest list; count is the number of shown rows (German localizes singular/plural)"`.
- Run `npm run assets` (runs `scripts/build-i18n.mjs`, `build-styles.mjs`, `build-search.mjs`).
  `src/i18n/catalogs.ts` is generated and committed; never edit by hand.
- Server formatting (`src/render/i18n.ts`): `parse` supports `plural` with `one`
  and `other` (non-nested, `#` replaced by locale-formatted value — for `de`,
  `#` = `Intl.NumberFormat('de').format(count)`), no double quotes or `<`/`>` or
  `=N`. Branch length fine (<2000 chars). Placeholder scanner in
  `test/i18n-catalog.test.ts` extracts `count` from both `en` and `de` messages
  and requires `other` plus active categories (`Intl.PluralRules('de')` has
  `['one', 'other']`).
- Note: `one` branch uses literal `1` (`Das 1 langsamste Szenario...`) or `#`
  (`Das # langsamste Szenario nach Szenariodauer.`)? Both produce `1` for
  `count=1` in German. **Use `Das # langsamste Szenario nach Szenariodauer.`**
  for `one` so the branch consistently formats via `#` like `other` (verified
  output for `count=1` is still exactly `Das 1 langsamste Szenario nach Szenariodauer.`).
  Update spec literal to use `#` in `one` (rendered output identical). Let's
  align `specs/localisation/spec.md` catalog table with the exact message
  `{count, plural, one {Das # langsamste Szenario nach Szenariodauer.} other {Die # langsamsten nach Szenariodauer.}}`
  (rendered text unchanged: `Das 1 langsamste Szenario nach Szenariodauer.`).
- Client formatter compatibility: `report.slowestNote` is NOT a `client.*` key so
  it never enters `tolkira-messages`, but its plural syntax (`{count, plural, one {...} other {...}}`)
  is also 100 % valid in `client-i18n.ts` (`PLURAL` regex supports `{param}`
  placeholders and `#`, `one`/`other` branches, `Intl.PluralRules`).

**Docs and tests to update in the same slice:**
- `docs/I18N.md` lines ~224–232 ("Slowest panel labels"): remove the sentence
  saying "The note is a fixed sentence without plural branches, so German `1`
  reads `Die 1 langsamsten ...` (recorded follow-up)" and update the German table
  cell to the new ICU string and note `1` renders `Das 1 langsamste Szenario ...`
  and `2` renders `Die 2 langsamsten ...`.
- `test/slowest-s14.test.ts` lines 739–761: update the expected German value in
  `required` (line ~743) to `{count, plural, one {Das # langsamste Szenario nach Szenariodauer.} other {Die # langsamsten nach Szenariodauer.}}`;
  keep line 756 `expect(en['report.slowestNote']?.message).toContain('{count}')`
  unchanged; update line ~757 for `de` to assert the new ICU plural template
  `'{count, plural, one {Das # langsamste Szenario nach Szenariodauer.} other {Die # langsamsten nach Szenariodauer.}}'`
  (exact match or `toContain` of its `one` branch — no literal `{count}`
  substring exists in `{count, ...}`); placeholder parity (`count` in both `en`
  and `de`) is verified by `test/i18n-catalog.test.ts` (`npm run i18n:check`,
  stays 24 tests). Add explicit 1-row German render assertion
  (`withSlowest({ title: 'Eins', locale: 'de' }, 1)` and `cap = 5` on a
  1-executed-scenario fixture) asserting `Das 1 langsamste Szenario nach Szenariodauer.`
  and `not.toContain('Die 1 langsamsten')`. Lines 612/632 (`Die 3 ...`, `Die 2 ...`)
  stay unchanged.
- `test/slowest-docs-s14.test.ts` line 87: update expected docs string to the
  new German ICU string (and add `Das # langsamste` or rendered singular check).
- `test/e2e/slowest.spec.ts` line 256 asserts `'Die 3 langsamsten nach Szenariodauer.'`
  — stays valid; add a 1-slowest German browser case (in `slowest.spec.ts`) and
  verify 320 px / 200 % zoom without horizontal overflow. Run full
  `npm run test:e2e` green before any review verdict; per `docs/agents/review.md`
  the standard review set `SCR` + `CR` + `DAR` runs alongside `ILA`, or Slice B
  is explicitly reviewed together with the full-diff review batch before any
  push.

**Slice B bundle / parity impact:** `src/i18n/catalogs.ts` is bundled into
`dist/cli.js` and `dist/index.js` (not into `CLIENT_SCRIPT`/`BASELINE_SCRIPT`,
which stay byte-identical), so the German catalog growth (~70 B each) grows both
dist bundles and must be re-baselined after editing catalogs: run
`npm run assets` and `npm run build`, then
`npm run parity:update -- "--baseline=0.9.1 slowest plural catalog over 0.9.0 release tree at 2b57000"`
(preserves the `2b57000` and `0.9.0` tokens for `test/build-parity.test.ts:180-181`;
never call `node scripts/update-build-parity.mjs` directly on Windows, no
`--force` flag exists), update `test/build-parity.test.ts`
`expectedPreChangeBytes` and `test/display-uri-hardening-s9.test.ts`
`ceilingBytes` pins from the new `parity.json` (compat ceilings unchanged),
update `DESIGN.md`/`docs/ARCHITECTURE.md` recorded bundle bytes/SHAs if changed,
then run `npm run check` green.

### D7 — Dependency bumps, lockfile facts, peer range and SBOM impact

Verified npm metadata and temp-dir dry run on 2026-12-24 (`npm install --package-lock-only`
in an isolated temp copy of `package.json`/`package-lock.json`, repo working tree
untouched — `git status` showed only `openspec/changes/report-ux-091-patch/`):

| Package | Current `package.json` | New `package.json` | Lockfile old → new | Integrity (sha512, verified via `npm install`/`npm view`) | Scope / tsdown |
| --- | --- | --- | --- | --- | --- |
| `fast-xml-parser` | `^5.12.1` | `^5.12.2` | 5.12.1 → **5.12.2** | `sha512-41m7UgssYJpDLS/25I6IS+4ESRp3Qc4MJUKhTKM/nRw9mBvSvu+/VkwAFW7rSrpMNF9ZrEZC3zcZMf7wsgd65Q==` | runtime `dependencies`, external (`neverBundle`) |
| `fast-xml-builder` (transitive) | — | — | 1.3.2 → **1.3.4** | `sha512-BKUAe8H4sxOXpBILAojILqaAyQnqHvBRajhRAO+in9Qojq/4Moq4X3r8e29XcU+0rbyohDkflx7K4QZHtB9gpg==` | transitive of `fast-xml-parser` (`^1.3.4` now required) |
| `is-unsafe` (transitive) | — | — | 2.0.3 → **2.0.4** | `sha512-H9vAIRrT2wGRwuNu3aj9L7RbsMfNT5tFa0UdnXs+hEedXa6Ai8WiXlqdeRsp6KMrH111S+NwyBlYEwDpSgXhlQ==` | transitive (`^2.0.4` now required) |
| `xml-naming` (transitive) | — | — | 0.3.0 → **0.3.1** | `sha512-EJ9yNAfjrIz2z7chbVlj4CD3HkPxXNPD6U6LzhKEfIFlRmEHtl7CN6C0qdPGL4hplTuj2wePPgIZN8aklE/2Og==` | transitive (`^0.3.1` now required) |
| `fast-check` | `4.11.1` | `5.0.1` | 4.11.1 → **5.0.1** | `sha512-QhqzI5HwDBlYie0+RelgFvb/M8vadSaq23nAGsVU8KDYrVAog+2xMJ7OOLLhQEsCR4hjQ+UMSNMXaBBnKjZ7fA==` | dev-only, `pure-rand ^8.0.0` (lockfile already 8.4.2) |
| `playwright` | `^1.65.0` | `^1.66.1` | 1.65.1 → **1.66.1** | `sha512-dc9JMi1mUPTn0lNKkxLZQBFbFV3pU2xJjjCKx6mNi20ipII36WjWGsf+Yh/J7HrL5dxl4QtR3G892K/FLabMPw==` | dev-only |
| `@playwright/test` | `^1.64.1` | `^1.66.1` | 1.65.1 → **1.66.1** | `sha512-JDVkFvGJAOGyod8pCw6ts/Xz/IWaL0zo9VFLMRwZhrHocq2jEohmLJo1urZBTISHj2OGodaJX9y+O5Jpi85TgA==` | dev-only |
| `playwright-core` | peer `^1.65.0` | peer **`^1.65.0 \|\| ^1.66.0`** | 1.65.1 → **1.66.1** | `sha512-lP5efAl+gYWinAxY57w9Nmrx84KG5xTxwNkMp+wygEFVXHLLjSIoVqRqW0DgJlLcTdr4qOKjyiyMb3tLHxJBAg==` | `devOptional: true` in lockfile; optional peer, external in tsdown |

Notes on metadata and dry run:
- `fast-xml-parser` v5.12.2 GitHub release (verified via webfetch of
  `https://github.com/NaturalIntelligence/fast-xml-parser/releases/tag/v5.12.2`,
  tag commit `dc32173`, released 2026-12-24): only 3 Dependabot PRs (#940, #941,
  #942) bumping `.github` workflow actions (`github/codeql-action/init` and
  `/analyze` 4.39.1→4.39.4, `zizmorcore/zizmor-action` 0.8.0→0.9.2). Zero
  runtime source diff — though its `package.json` dependency ranges tightened
  minimums (`fast-xml-builder ^1.3.4`, `is-unsafe ^2.0.4`, `xml-naming ^0.3.1`),
  which is why a plain lockfile-only bump pulls those three transitive patches
  up. Those three transitive libraries DO change lockfile/SBOM versions (and
  runtime node_modules when users install), so do NOT claim "zero lockfile
  transitive delta" — state exactly these 4 package version changes.
- Lockfile `package-lock.json` root `version` becomes `0.9.1` in the version-bump
  task; `packages[""].version` becomes `0.9.1` too.
- `THIRD-PARTY-NOTICES.md` lists ONLY code bundled into `dist` (`@cucumber/tag-expressions`),
  explicitly noting CycloneDX SBOM covers external runtime dependencies. So
  `THIRD-PARTY-NOTICES.md` stays byte-identical.
- CycloneDX SBOM (`release.yml` line 101: `npm sbom --sbom-format cyclonedx --omit=dev --package-lock-only`):
  in our dry run produced 16 components — `fast-xml-parser@5.12.2`,
  `fast-xml-builder@1.3.4`, `is-unsafe@2.0.4`, `xml-naming@0.3.1` updated;
  `fast-check` (`dev: true`) and `playwright-core`/`playwright` (`devOptional: true`)
  were NOT present. The SBOM file hash changes and gets attested normally by CI;
  no SBOM hash pin exists in tests.

**Peer range decision (`^1.65.0 || ^1.66.0` vs `^1.66.0`):**
Widen to `^1.65.0 || ^1.66.0` rather than dropping 1.65.0 consumers, because
Playwright PDF rendering (`src/pdf.ts` uses `chromium.launch`, `newPage`,
`page.pdf`) works on both and the maintainer wants users on current Playwright
without breaking projects pinned at 1.65 (`^1.66.0` also works, but widening
keeps compatibility non-breaking for a patch release). Update missing-engine
install guidance string from `playwright-core@^1.65.0` to `playwright-core@^1.66.0`
(single recommended current stable install command). Changing `src/pdf.ts`
`INSTALL_GUIDANCE` changes `dist/cli.js` and `dist/index.js` bytes by +3 B per
copy of the guidance string (re-pin `dist` sizes in `parity.json` / `build-parity.test.ts`
in the dependency commit or measure combined — note: `src/pdf.ts` guidance change
does NOT change `docs/CHANGELOG.md` or `--help` output, only the missing-PDF-engine
stderr message and `dist` bundle bytes).
**`src/pdf.ts` guidance length delta:** `^1.65.0` → `^1.66.0` is **0 bytes** (same
character count!). So guidance string edit is byte-neutral for report HTML and
zero byte-length delta for `dist/cli.js`/`dist/index.js` (byte content hash still
changes — parity checks measure byte size for bundles and content hash only for
report `happy.json` which has no PDF guidance; `DEFAULT_REPORT_SHA256` hashes
report HTML and stays unchanged by `src/pdf.ts`!).

**`test/parser-properties-s22.test.ts` audit against `fast-check@5.0.1`:**
- Uses `import { test } from '@fast-check/vitest'` and `import * as fc from 'fast-check'`.
- Distinct `fc.*` symbols used (verified via AST/regex scan): `Arbitrary` (type),
  `array`, `boolean`, `constant`, `constantFrom`, `dictionary`, `double`,
  `integer`, `oneof`, `record`, `string` with `unit: 'grapheme-ascii'` and
  `unit: 'binary'`. Verified `fast-check@5.0.1` unpacked `.d.ts` from npm tarball:
  `'grapheme-ascii' | 'binary'` remain valid `unit` values. `test()` wrapper from
  `@fast-check/vitest@0.6.2` is the tested API (CI job `159075785167` ran 4,194
  passing tests on PR #40 with `fast-check` 5.0.1 — only failure was
  `test/workflow-config.test.ts` expecting `@playwright/test` `^1.64.1` while PR
  bumped it to `^1.65.2`).
- Exact `4.11.1` pin occurrences in repo: `package.json` line 130,
  `package-lock.json` root `packages[""].devDependencies["fast-check"]` + entry
  `node_modules/fast-check` version/resolved/integrity (plus `pure-rand` —
  8.4.2 unchanged), and spec/backlog/changelog text (`openspec/specs/test-infrastructure/spec.md:746` handled by this delta; `docs/BACKLOG.md` B-073 row line 59 and S22 provenance note line 1759, `docs/CHANGELOG.md` lines 245 & 354 historical 0.9.0 text stay historical — add 0.9.1 changelog entry stating the bump rather than rewriting 0.9.0 release history). `test/visual-gallery-s27.test.ts:348` only checks the string `'fast-check'` is in `Object.keys(devDependencies).sort()`, so it stays green.

**Playwright 1.65.1 pin / 1.66.1 test pins (exact list to update deliberately):**
1. `test/workflow-config.test.ts:271–326` — rewrite the two Dependabot tests:
   - Replace `'ignores Playwright >=1.66.0 <2.0.0 updates for playwright and @playwright/test only (S28)'`
     with `'keeps Dependabot free of version ignore rules and groups only minor/patch dev updates'`:
     assert `npmEntry.ignore` is undefined/empty, `npmEntry.groups['dev-dependencies']`
     `update-types` equals `['minor', 'patch']` and `dependency-type` `'development'`,
     `github-actions` entry has no `ignore` and unchanged cooldown 7, and `actionsIgnores`
     Playwright filter stays `[]`.
   - Update `'keeps Playwright manifest ranges and lockfile 1.65.x versions unchanged (guard)'`
     → `'keeps Playwright manifest ranges and lockfile 1.66.x versions unchanged (guard)'`
     asserting `pkg.devDependencies.playwright === '^1.66.1'`,
     `pkg.devDependencies['@playwright/test'] === '^1.66.1'`,
     `pkg.peerDependencies['playwright-core'] === '^1.65.0 || ^1.66.0'`, and lockfile
     `playwright`/`@playwright/test`/`playwright-core` all equal `'1.66.1'`.
   - Check `test/workflow-config.test.ts` for `ci.yml` lines containing
     `playwright-core@^1.65.0` (grep found `package-pdf.test.ts:221` and `.github/workflows/ci.yml:112`;
     update `ci.yml` `grep -qF "In your project: npm i -D playwright-core@^1.66.0"`).
     Line 125 of `ci.yml` mock `package.json` `"version":"1.65.0"` for fake
     `playwright-core`: leave it unchanged — it is a synthetic peer stub to test
     missing-engine guidance, NOT an installed version pin, and no test asserts
     its version (`package-pdf.test.ts` only asserts `FAKE_PEER_LOADED`).
2. `test/package-pdf.test.ts:122,126,144,148,153,221` — update peer/devDep
   literals to `^1.65.0 || ^1.66.0` and `^1.66.1`, lockfile `toMatch(/^1\.65\./)`
   → `toMatch(/^1\.66\./)` (or exact `'1.66.1'`), and guidance string to
   `playwright-core@^1.66.0`.
3. `test/build-parity.test.ts:618` and `test/report-surfaces.test.ts:54` — update
   `peerDependencies` expectation to `{ 'playwright-core': '^1.65.0 || ^1.66.0' }`;
   `test/build-parity.test.ts:615` and `test/report-surfaces.test.ts:51` — update
   `fast-xml-parser` expectation to `'^5.12.2'`.
4. `test/cli-pdf.test.ts:48` — update expected stderr guidance to
   `In your project: npm i -D playwright-core@^1.66.0`.
5. Docs/JS surfaces with `playwright-core@^1.65.0` → `^1.66.0`:
   `README.md` (lines 165, 238), `llms.txt` (line 101),
   `docs/AGENT-INTERFACE.md` (line 678), `docs/AGENT-SNIPPET.md` (line 115),
   `docs/PDF.md` (lines 28, 41, 255, 276). Leave `docs/research/pdf-engine-options.md`
   (historical research note) and archived OpenSpec files unchanged. Check
   `test/pdf-*` docs tests for any `^1.65.0` literal: grep found none beyond
   `package-pdf`/`cli-pdf`.
6. `test/visual-gallery-s27.test.ts:188,791,840,875` and
   `test/bench-compare.test.ts:909–910` — these are **synthetic fixture inputs**
   (`host` objects with hardcoded `playwright: '1.65.1'` passed into manifest
   validation/measurement formatters), not assertions about installed
   `node_modules/playwright`! Verify `test/visual-gallery-s27.test.ts:840` calls
   a builder with those mock inputs — they do NOT need to change when Playwright
   is bumped, and keeping them avoids churn (unlike `bench-compare.mjs` live
   runs which read actual installed Playwright version). Document this finding
   in tasks so the implementer does NOT blindly edit fixture literals.
7. Historical docs (`docs/LIMITATIONS.md` line 46 reference-host benchmark tuple
   `Playwright 1.65.1, Chromium 159.0.8154.6`, `docs/ARCHITECTURE.md:1082`,
   `docs/DROP-IN-VALIDATION.md` historical run records) refer to a specific past
   measurement run and MUST stay `1.65.1` — only add NEW validation records with
   Playwright `1.66.1` / new Chromium build for the new runs.
8. `docs/BACKLOG.md` line 1468–1488 (`Playwright 1.65.1 pin` item): update to
   record that 1.66.1 was adopted in 0.9.1 (range `^1.66.1`, optional peer
   `^1.65.0 || ^1.66.0`), ignore rules removed, targeted WebKit-only timeout added
   for the ~26 s/expansion `<pre>` layout cost on 1.66.x WebKit, with lift trigger
   (upstream WebKit layout fix verified in CI on Chromium/Firefox/WebKit).

**Playwright 1.66.1 WebKit timeout fix (exact test and mechanism):**
Test: `falls back above the ANSI byte boundary` in
`test/e2e/parity-metadata.spec.ts` lines 148–168 (clicks `summary` of
`boundary-262144.log` and `boundary-262145.log` and checks ANSI `<pre span>`).
Change signature from `async ({ page }) =>` to
`async ({ page }, testInfo) =>` and inside at top:
```ts
if (testInfo.project.name === 'webkit') {
  // WebKit on Playwright 1.66.x spends ~26 s per expansion laying out the
  // 262 KB <pre> (measured ~54 s total on 1.66.1 vs ~1.5 s on 1.65.1);
  // Chromium and Firefox keep the default timeout. See docs/BACKLOG.md.
  test.setTimeout(120_000);
}
```
- CI `e2e` job has `timeout-minutes: 20` (and macOS job similar — verify in
  `ci.yml` line ~165–185; a single +60–90 s test stays well inside).
- `playwright.config.ts` `retries: process.env.CI ? 1 : 0`: a WebKit run that
  takes ~54–84 s on first pass stays under 120 s without retry; if it did time
  out once, 2 × 120 s = 240 s still fits CI job budget (record CI runtime).
- Assertions (lines 162–164) are completely unchanged.

### D8 — Dependabot config: no ignores, `update-types: ['minor', 'patch']`, separate majors, PR #40

Verified GitHub Dependabot options reference (webfetch 2026-12-24,
`configuration-options-for-the-dependabot.yml-file`):
- Group exclusion key is `exclude-patterns` (not `exclude`, which is a
  `cooldown` subkey — important catch: the original brief guessed `exclude` on
  groups; docs confirm `exclude-patterns` and `update-types`). Since the
  maintainer now wants NO `fast-check` exclusion or ignore, we don't use
  `exclude-patterns` at all.
- `update-types` inside `groups` takes values `'minor'`, `'patch'`, `'major'`
  (NOT `version-update:semver-minor` — those long strings are for `allow`/`ignore`!).

Resulting `.github/dependabot.yml`:
```yaml
version: 2

updates:
  - package-ecosystem: npm
    directory: /
    schedule:
      interval: weekly
    cooldown:
      default-days: 7
    open-pull-requests-limit: 5
    groups:
      dev-dependencies:
        dependency-type: development
        update-types: ['minor', 'patch']

  - package-ecosystem: github-actions
    directory: /
    schedule:
      interval: weekly
    cooldown:
      default-days: 7
    open-pull-requests-limit: 3
```
- Why `update-types` alone (without `ignore` or `patterns`): Dependabot docs
  state "Any outdated dependencies that do not match a rule are updated in
  individual pull requests." So with group matching only `minor`/`patch` dev
  updates, a `fast-check` 5→6 or `playwright` 2.x major update matches no group
  rule and gets its own individual PR, never holding back minor/patch group PRs.
- Dependabot cooldown (`cooldown.default-days: 7`) applies to version updates
  (not security updates) — unchanged.

PR #40 verified state (read-only `gh` inspection 2026-12-24):
- Open, branch `dependabot/npm_and_yarn/dev-dependencies-a9c172df66`, title
  `chore(deps-dev): bump the dev-dependencies group across 1 directory with 3 updates`,
  diff bumps `fast-check` 4.11.1→5.0.1 and Playwright 1.65.1→1.65.2.
- CI run `51613710953` job `159075785167` (`check (24)`): decoded logs show
  `Test Files 1 failed | 194 passed (195)`, `Tests 1 failed | 4194 passed | 19 skipped (4214)`,
  sole failure `test/workflow-config.test.ts > dependabot > keeps Playwright manifest ranges and lockfile 1.65.x versions unchanged (guard)` with
  `AssertionError: expected '^1.65.2' to be '^1.64.1'`.
- Open Dependabot alerts: **0** (verified via `gh api repos/Silasoa/tolkira/dependabot/alerts?per_page=100` parsed with Node → `0`).
- Closure plan (coordinator only, AFTER the dependency/Dependabot commit is on
  `main` and Dependabot has had a chance to re-index — or right after landing):
  `gh pr close 40 --comment "Superseded by 0.9.1 dependency updates: Playwright 1.66.1 and fast-check 5.0.1 are now installed directly, and Dependabot now groups only minor/patch dev updates (separate major PRs) with no version ignores. Closing this stale grouped PR."`
  Optionally also `gh api -X DELETE repos/Silasoa/tolkira/git/refs/heads/dependabot/npm_and_yarn/dev-dependencies-a9c172df66` only if needed — prefer leaving branch cleanup to Dependabot or keep minimal (`gh pr close` suffices; Dependabot auto-deletes branches on closed PRs or next run). Never close meta-issue #38 (already closed).

### D9 — Build parity, CSP hashes, byte budgets and version 0.9.1 pins

**CSP hashes (verified):**
- `src/render/chunks.ts` lines 85–93 compute SHA-256 hashes from the exact inline
  script content (`markup.slice(contentStart, endTag)`) of the `messages`
  JSON script (skipped for `script-src` because `type="application/json"` is
  filtered out by lines 86–88), `clientScript`, `baselineScript` and `printScript`.
  `csp(hashes)` builds `script-src` dynamically per report. There are NO
  hardcoded CSP hash strings in source or tests. `test/csp-inline-script-s21.test.ts`
  and `test/render-baseline-filter.test.ts` compute `scriptHash(script)` from the
  script bytes and assert membership — they pass automatically.
- `inlineScript(code)` escapes `</script` → `<\/script` inside the `<script>` tag;
  `chunks.ts` hashes the escaped inline markup slice (`markup.slice(...)`) —
  unchanged behavior, no new CSP directive, no inline event handlers, no `eval`
  or `new Function` introduced by our client code (SEC check item!).

**Where `BASELINE_SCRIPT` lives in built output (verified):**
- `scripts/build-search.mjs` bundles `scripts/baseline-client.ts` with esbuild
  into the string constant `BASELINE_SCRIPT` inside `src/render/client-bundle.ts`
  (committed generated file) and `CLIENT_SCRIPT` likewise.
- `src/render/chunks.ts` imports both from `./client-bundle.js`, so **tsdown**
  bundles `client-bundle.ts` into `dist/cli.js` and `dist/index.js` (they are
  imported by `renderReport`/`renderRunChunks` and `cli.ts` paths — measured
  current `parity.json` sizes `dist/cli.js` 495,084 B and `dist/index.js` 421,271 B).
- Therefore any `CLIENT_SCRIPT` or `BASELINE_SCRIPT` byte change increases
  `dist/cli.js` and `dist/index.js` by roughly the sum of script growth (+3 B
  growth over 0.9.0 ceilings is tiny vs `+2%` ceilings, but `preChangeBytes`
  equality check in `test/build-parity.test.ts:222` (`expect(budget.preChangeBytes).toBe(measuredSize)`)
  requires updating `preChangeBytes` and `expectedPreChangeBytes` to the new
  exact measured sizes and `parity.json` regenerated via `npm run parity:update`).

**Exact parity pins affected by client script changes (complete inventory, non-static HTML only):**
- `CLIENT_SCRIPT` hash copies — THREE identical copies, keep all equal to new
  `sha256(CLIENT_SCRIPT)`: `test/render-baseline-filter.test.ts:21-22`,
  `test/slowest-s14.test.ts:36-37` and `test/render-incident-html.test.ts:439-441`.
  `REPORT_CSS_SHA256` stays unchanged.
- `test/fixtures/render-golden/minimal.html` and `attachments-presentation.html`
  → re-generate via `npx vitest run -u test/render-golden.test.ts` and inspect
  diff: diff MUST contain ONLY `<meta ... Content-Security-Policy ... script-src ...>`,
  the `<script>...CLIENT_SCRIPT...</script>` line, and possibly the footer
  report-size text (if script byte length changes and footer includes byte
  count). Confirm no DOM/markup lines differ (`git diff --stat` and manual diff
  check recorded in change evidence).
- `test/render-characterization.test.ts` **10 pins**: the 9 fixture `sha256`
  values (lines 16–57) plus the default two-run Trends HTML hash (line 106);
  all embed `CLIENT_SCRIPT` so all 10 change. Re-pin all 10 in one commit and
  record old→new mapping with reason ("embedded CLIENT_SCRIPT and derived CSP
  hash only; CSS/markup unchanged"); the static outline-summary byte/hash check
  stays unchanged. Note `test-infrastructure` spec requirement `Keep the
  characterization baseline` explicitly allows intentional re-pins when recorded
  with reasons — no MODIFIED delta needed for that requirement.
- `test/chunk-fixtures.ts`: 7 of 10 rows are non-static and change; leave the
  3 static rows (`static` line 35, `static + locale` line 70, `static +
  attachments` line 83) unchanged.
- Other non-static report pins:
  - `test/slowest-s14.test.ts:34-35` (`PLAIN_REPORT_SHA256`);
  - `test/slowest-cli-s14.test.ts:12-13` (`PLAIN_CLI_REPORT_SHA256`);
  - `test/logo-bounded-read-s7.test.ts:103`;
  - `test/s28-ci-url-parity.test.ts:377,382,407`;
  - `test/render-incident-html.test.ts` client-script hash only (lines 439–441,
    also in 5.1); its summary JSON/CI/email/manifest/history hashes are unchanged
    by client-script changes (the manifest hash changes only at the 0.9.1 version
    bump in 8.3; history stays unchanged) — do NOT edit its summary/CI/email/
    history/manifest hashes in the client re-pin slice.
- Baseline/no-baseline byte checks: no test pins non-static no-baseline report or
  client bytes to 0.8.0 (`test/render-baseline-filter.test.ts` asserts the
  conditional script list `[CLIENT_SCRIPT, PRINT_SCRIPT]`, `styleBlock` equals
  `REPORT_CSS`, `CLIENT_SCRIPT.length < 17_500`, and the separate re-pinned
  `CLIENT_SCRIPT_SHA256`/`REPORT_CSS_SHA256`; `test/render-baseline-lists.test.ts`
  asserts only absent baseline markup/CSS; `test/client-bundle.test.ts:13`
  asserts strict `< 17_500`). The `0.8.0` equality in `Offer a baseline change
  filter` is historical baseline-only.
- `test/build-parity.test.ts:30` `EXPECTED_REPORT_SHA256` (CLI on `happy.json`
  non-static report — line 540 checks CLI output matches): changes because
  non-static report HTML embeds `CLIENT_SCRIPT` and CSP hash. Update it.
- `DEFAULT_REPORT_SHA256` in `test/pdf-format-cli-s17.test.ts:39-40` and
  `test/pdf-header-cli-s18.test.ts:36-37`: both are non-static
  `screenshot.ndjson` reports, so both WILL change (re-pin to the new default
  HTML hash; no "if" hedge).
- After the parity update, re-pin `test/display-uri-hardening-s9.test.ts:1936-1944`:
  the report-sha prefix (`/^79bfda0b/` → new `report.sha256` prefix from
  `parity.json`/`EXPECTED_REPORT_SHA256`) and the new `ceilingBytes` for
  `dist/cli.js`/`dist/index.js` from `parity.json` (the compat ceilings
  `19_069`/`306` stay unchanged; the manifest prefix `/^bb66aef7/` at line 1929
  is re-pinned only at the version bump in 8.3).
- `parity.json` `baseline` field, `expectedPreChangeBytes` and `ceilingBytes`:
  - **Invocation (Windows-safe, required everywhere):** always run
    `npm run build` first (the script requires `dist/`), then
    `npm run parity:update -- "--baseline=<text>"`. NEVER call
    `node scripts/update-build-parity.mjs ...` directly — it exits on Windows
    without `npm_execpath` and accepts only `--baseline=`; there is **no
    `--force` flag**.
  - The script's default `baseline` string includes only `version literal 0.9.1`
    and would DROP `'2b57000'` and `'0.9.0'`, failing
    `test/build-parity.test.ts:180–181`. **Two valid options — choose option (a)
    to minimize test logic churn:**
    (a) `npm run parity:update -- "--baseline=0.9.1 re-baseline over 0.9.0 release tree at 2b57000 (version literal 0.9.1): embedded client script bytes + dist version literal"` so `fixture.baseline` still contains BOTH `'2b57000'` and `'0.9.0'`, and keep `test/build-parity.test.ts:180–181` intact (still meaningful historical provenance) — or
    (b) Update lines 180–181 assertions to `toContain('0.9.1')` and drop `2b57000`.
    Choose **(a)** (keeps historical baseline anchor AND records 0.9.1) and
    update `expectedPreChangeBytes` in `test/build-parity.test.ts:211–216` to
    the new measured 4 bundle sizes, with `ceilingBytes = floor(preChangeBytes * 1.02)`
    preserved by the script; then update the `ceilingBytes` assertions in
    `test/display-uri-hardening-s9.test.ts:1937-1938` for `dist/cli.js` /
    `dist/index.js` (compat ceilings stay unchanged). Slice A grows
    `CLIENT_SCRIPT` and `BASELINE_SCRIPT`, both bundled into `dist/cli.js` and
    `dist/index.js` (`src/render/chunks.ts` imports `./client-bundle.js`), so
    both bundles grow by the sum of the script deltas. Slice B grows them again
    by the `catalogs.ts` delta (~70 B each); task 6.2 repeats this exact
    `npm run build` → `npm run parity:update -- ...` sequence and updates the
    same pins.
  - `EXPECTED_MANIFEST_SHA256` (`test/build-parity.test.ts:20`) stays unchanged
    in Slices A/B: `dist/render/client-bundle.d.ts` declares
    `export declare const CLIENT_SCRIPT: string;` and the same `string` type for
    `BASELINE_SCRIPT` (no literal type), and `report-client.ts`/`baseline-client.ts`
    emit no `.d.ts` in `dist` (`tsconfig.build.json` builds `src/` only;
    `scripts/baseline-client.ts` is not a tsc entry).
    At the 0.9.1 version bump `src/version.ts` literal `'0.9.0'` → `'0.9.1'`
    changes `dist/version.d.ts` (`export declare const version = "0.9.1";`),
    which changes `declarationHashes['dist/version.d.ts']` inside `parity.json`
    and therefore `EXPECTED_MANIFEST_SHA256` (task 8.3, which also updates the
    `/^bb66aef7/` prefix assertion at `test/display-uri-hardening-s9.test.ts:1929`).
    `EXPECTED_PUBLIC_HASHES` (`dist/index.d.ts`, compat `.d.ts`/`.d.cts`) do
    NOT change (`index.d.ts` re-exports `version` without literal). Bundle byte
    sizes do not change from `0.9.0`→`0.9.1` because both are 5 ASCII chars
    (version literal byte-size delta is **0 B**); only JS byte *content* (hash)
    changes.
- Version literal pins (`0.9.0` → `0.9.1`):
  - `src/version.ts` `export const version = '0.9.1';`
  - `package.json` `"version": "0.9.1"` and `package-lock.json` top-level
    `"version": "0.9.1"` + `packages[""].version` (run `npm install --package-lock-only --ignore-scripts` or edit both root version fields cleanly and verify with `npm ls` — script `npm version 0.9.1 --no-git-tag-version` is cleanest and updates both automatically!).
  - `test/smoke.test.ts:7` (`expect(version).toBe('0.9.1')`) and
    `test/build-parity.test.ts:566` (`expect(pkg.version).toBe('0.9.1')`).
  - `test/cli-equivalence.test.ts:601–625`: `--version` row bytes stays `6`
    (`"0.9.1\n"`), sha256 changes; `--capabilities` row bytes/sha256 changes
    because `src/capabilities.ts` sets `version: version` in the document.
  - `test/cli-attachment-roots.test.ts:56–58` `CAPABILITIES_BYTES` (re-measure
    the new byte length — `0.9.0`→`0.9.1` is 5→5 chars so likely stays 1463,
    never assume) and `CAPABILITIES_SHA`; duplicate copies at
    `test/pdf-format-docs-s17.test.ts:153` and
    `test/pdf-header-docs-s18.test.ts:185` (grep all `42d636da` sha occurrences
    across tests with `git grep -n "42d636da" -- test/`).
  - `docs/AGENT-INTERFACE.md`: JSON example after `## Capabilities` is asserted
    **byte-identical to live `capabilitiesJson()`** by
    `test/agent-interface-docs.test.ts:25` (its regex
    `/```json\n([\s\S]*?)```/` captures everything before the closing backticks,
    and `capabilitiesJson()` ends with a single `\n`), and manifest example
    `tool.version` must equal `version` (`0.9.1`, line 33). Node 26 cannot import
    `./src/capabilities.ts` with `.js` specifiers, so after editing
    `src/version.ts` and running `npm run build`, run
    `node dist/cli.js --capabilities` and capture stdout **verbatim including its
    single trailing newline**; paste it between the `json` opening fence newline
    and the closing ```` ``` ```` fence so the closing backticks sit on the next
    line directly after the JSON's trailing newline (add no blank line and strip
    no newline). Update the manifest example `tool.version` to `'0.9.1'` in the
    `## Run manifest` block and run `npx vitest run test/agent-interface-docs.test.ts`
    (keep other historical `Tolkira 0.9.0 or newer` migration notes at `0.9.0` —
    tests pin them!). Check `docs/AGENT-SNIPPET.md` / other JSON examples via
    running tests.
  - `test/render-incident-html.test.ts:423-425` manifest hash (`tool.version`) and
    `test/cli-equivalence.test.ts` — grep all `sha256` pins failing on release
    bump using same method as 0.9.0 commit `2b57000` (which touched
    `cli-attachment-roots`, `pdf-format-docs-s17`, `render-incident-html`,
    `smoke` + docs — use `git show 2b57000 -- test/` as the exact checklist
    of version-bearing hashes!). Note 0.9.0 `2b57000` also re-pinned
    `docs/DROP-IN-VALIDATION.md`, `SECURITY.md`, `docs/AGENT-INTERFACE.md`,
    `README.md` (`Current release: **v0.9.1**` and Tolkira comparison table row
    `Competitor rows last checked ...; Tolkira row updated for the 0.9.1 release.`),
    `docs/ARCHITECTURE.md`, `docs/LIMITATIONS.md` where the doc's current-version
    prose expects latest. Check `featureless-messages-docs-s8.test.ts` and
    `display-uri-docs-s9.test.ts` assertions that pin `'Tolkira 0.9.0 or newer'`
    and `'0.9.0'` migration strings — those refer to the version that introduced
    the breaking feature and MUST stay `0.9.0` (tests stay green because we
    don't touch those sentences).
  - Changelog `[0.9.1]` placement vs `test/display-uri-docs-s9.test.ts:463–465`:
    That test slices `changelog.indexOf('## [Unreleased]')` to
    `changelog.indexOf('## [0.8.0]', start)`. That slice ALREADY spans
    `[0.9.0]` today (since `[0.9.0]` sits between `[Unreleased]` and `[0.8.0]`).
    Inserting `## [0.9.1] - <release date>` between `## [Unreleased]` and
    `## [0.9.0]` keeps `### Breaking` inside the slice (from `0.9.0`) and keeps
    `unreleased.indexOf('### Breaking') < unreleased.indexOf('### Changed')` —
    **watch out:** if the `[0.9.1]` section has its own `### Changed` BEFORE
    `0.9.0`'s `### Breaking`, then `indexOf('### Breaking')` (found in 0.9.0)
    would be GREATER than `indexOf('### Changed')` (found in 0.9.1) and FAIL
    line 469–471! **Avoid entirely:** in `[0.9.1]` use headings `### Fixed`,
    `### Dependencies` (or `### Security` / `### Changed` AFTER — no, simplest:
    use ONLY `### Fixed` and `### Dependencies` (Keep a Changelog custom or
    standard `### Changed` avoided before 0.9.0 Breaking — use `### Fixed` and
    `### Dependency updates` or `### Chore` — Keep a Changelog standard types
    are `Added`, `Changed`, `Deprecated`, `Removed`, `Fixed`, `Security`; use
    `### Fixed` for all UX/dep fixes and `### Security` for dependency/SBOM
    notes — neither `Changed` nor `Breaking` so `indexOf('### Breaking')` and
    `indexOf('### Changed')` both still land inside the `0.9.0` block in original
    order!). Also mention `0.9.0` text is present later in slice. This keeps
    `display-uri-docs-s9.test.ts` green without touching it.

### D10 — Dependency policy docs, host validation and review/release governance

**Policy addition (`CONTRIBUTING.md` + `docs/BACKLOG.md`):**
Add a short "Dependency currency and Dependabot" paragraph in `CONTRIBUTING.md`
(near its existing CI/dependency guidance) and a maintained note in
`docs/BACKLOG.md` (updating the `Playwright 1.65.1 pin` item and B-073 fast-check
pin note so backlog no longer states 4.11.1/1.65.1 as current policy while
leaving historical provenance sentences intact).

**DROP-IN host validation (`docs/DROP-IN-VALIDATION.md`):**
- AGENTS.md gate rule: "Input-adapter, report-shell, print/PDF/email or
  compatibility-shim changes also run the relevant rows in
  `docs/DROP-IN-VALIDATION.md` and record the host, pin and result."
- 0.9.1 touches:
  - report shell client behavior (not server markup) → run rows covering
    report browser interaction on baseline/shared filters (`Row 2` Cucumber
    legacy JSON and Messages `@cucumber/cucumber@13.3.0` and `Row 1` Seed-Test
    shim for baseline regression where applicable — minimum `Row 2` with
    default/static/German/baseline HTML and browser checks);
  - `fast-xml-parser` (JUnit XML parser runtime dependency) → run **Row 4**
    (JUnit XML, `spring-projects/spring-petclinic` at
    `500158f732419217507c7656904b8e6aa1bcc0d6`, Surefire XMLs in Maven container,
    18 XMLs / 79 tests) comparing counts/artifacts against recorded values
    (report bytes on static input may differ by embedded `CLIENT_SCRIPT` bytes
    vs older 0.8/0.9.0 pins — compare against the **parent commit of the Slice C
    commit**, not `main`, as primary control so diff isolates dependency effects
    only). Docker/Maven is a prerequisite on this Windows host: check the Docker
    daemon first and follow the `docs/DROP-IN-VALIDATION.md` recorded written
    approved-exception procedure if unavailable rather than faking PASS;
  - Playwright 1.66.1 + `playwright-core` peer range/guidance (PDF optional
    peer) → run **PDF optional-peer validation** (temp host directory:
    `npm i -D playwright-core@1.66.1` then
    `npx playwright-core install chromium-headless-shell`, run built
    `dist/cli.js --pdf` on a pinned host and check missing-engine guidance) and
    relevant PDF rows of `docs/DROP-IN-VALIDATION.md`.
  - Per AGENTS.md **Release** section, full host matrix must run green before
    tag (or written user-approved exception). Record host pins and results in
    `docs/DROP-IN-VALIDATION.md` (new dated 0.9.1 block; never rewrite historical
    0.7/0.8/0.9.0 evidence rows).

**Reviews and release gates:**
- Pre-implementation PIR + DXR (`docs/agents/review.md`) must pass on this
  proposal + spec deltas + design before any code. User approves spec before
  production code.
- Two-worker TDD per slice (TDD-Red then Implementer; implementer never weakens
  Red tests; test changes to old contract pins happen in the RED task with
  explicit new assertions so they fail on old code for the right reason, not
  by relaxing).
- Merge gate: `npm run hygiene` and `npm run check` and `npm run test:e2e`
  (full matrix: Chromium, Firefox, WebKit at 320/390/768/1024/1440 + 320 @ 200%),
  `npx openspec validate report-ux-091-patch --strict`. `npm run i18n:check`
  (24 tests) green and ILA review for German copy. Package gate
  `npm run package:check` (publint strict + attw + 97-entry tarball smoke) and
  `npm audit` / SBOM check.
- Reviews: SCR, CR, DAR, STR standard; triggered UXR (tabs/tabs keyboard,
  focus, Expand-all, incident/slowest panels, mobile/print), ILA (German
  plural copy, `docs/I18N.md` checklist item 1–7), SEC (mandatory for dependency
  changes AND inline script/CSP safety — XSS payloads in scenario hashes, no
  `eval`, CSP hashes auto-derived), PCA (byte budgets strict `< 17,500` B / `<= 6,000` B / `<= 12,000` B,
  bundle sizes and runtime non-regression), CMP (user-facing report change
  parity preservation — compare with official Cucumber HTML formatter behavior
  for filter/deep-link sanity, verify no regressions against peers). MKT before
  release (non-blocking for merge). Fixers are separate workers, never the
  implementer of record.
- Separate commits with conventional prefixes and issue/change reference,
  `npm run hygiene` before every commit, no `Co-authored-by` trailers, never
  push/close issues/archive/publish without coordinator/user action.

## Risks / Trade-offs

- **[Risk] `CLIENT_SCRIPT` reaches the strict `< 17_500` limit (only ~501 B headroom; esbuild prototype measures Variant B ~17,408 B, +409 B, ~90 B margin; duplicated Variant A ~17,490 B, very tight)** → Mitigation: reuse `revealHash()`'s existing `focusTarget`/`scrollTarget` variables (Variant B) and make minimal minified additions inside existing helpers/functions (`showView`, `[data-expand]` loop, `revealHash`), reuse already-in-scope identifiers (`state`, `search`, `tagFilter`, `syncFilterUi`, `apply`, `syncUrl`, `SCENARIO_ATTRIBUTE`, `incidentPanel`, `slowest` const, `expandIncident`), run `npm run assets` after each GREEN step and print the exact `CLIENT_SCRIPT` byte count from `src/render/client-bundle.ts`, and STOP and report to the coordinator if it is `>= 17,500` B (NEVER raise the cap silently, NEVER weaken tests to fit).
- **[Risk] D1 clears filters at initial load only inside `load` handler while `document.readyState === 'complete'` runs `revealHash()` synchronously — on that fast-cache path `BASELINE_SCRIPT` already ran before `revealHash` (since scripts appear in body order `CLIENT_SCRIPT` then `BASELINE_SCRIPT` and `'complete'` only occurs after all parsing/deferred scripts finish)** → Mitigation: because `CLIENT_SCRIPT` is synchronous non-defer at end of `<body>` and `BASELINE_SCRIPT` is the very next `<script>`, at the moment `CLIENT_SCRIPT` top-level executes `document.readyState` can only be `'complete'` in already-complete documents (never before `BASELINE_SCRIPT` has executed — actually if `readyState === 'complete'`, all body scripts already executed!). If tests simulate `readyState` override, verify baseline has applied before asserting; keep `load` path as primary real-browser case.
- **[Risk] D1 auto-reveals scenario rows when user clicks a filtered in-page link (e.g. slowest/triage link when filters are active)** → Triage is hidden under active shared filters anyway; slowest links clicking to `#scenario-*` when `?change=` hides the target intentionally reveal that scenario — desired UX, documented in spec and `DESIGN.md`.
- **[Risk] Existing S26 tests (`ui-audit-s26.spec.ts:526`) assert the old UI-6 skip behavior and will fail until rewritten** → Mitigation: rewrite those three scenario-hash cases in TDD-Red with STRONGER assertions (visible + focused summary + clean URL + hash/unrelated params preserved) AND add explicit hidden non-scenario `#incident` deep-link tests so hidden-target safety coverage is not reduced. SCR reviewer verifies tests fail on pre-0.9.1 code.
- **[Risk] Baseline `apply()` re-shows rows hidden by shared filters or vice versa** → Mitigation: baseline `apply()` NEVER sets `scenario.hidden = false` (only `scenario.hidden = true` for non-matching baseline rows — shared `apply()` already computed `hidden` flags from shared filters before baseline bubble handler runs). On `change === 'all'`, baseline `apply()` early-returns and shared `apply()` (triggered via `search` `input` dispatch on `<select>` change) owns row/panel restoration, preserving `baseline-filter.spec.ts` search-note and triage restoration tests.
- **[Risk] Playwright 1.66.1 WebKit 262 KB `<pre>` layout takes longer on slower CI runners than local measurement (120 s timeout insufficient)** → Mitigation: WebKit-only 120,000 ms budget (~1.5–2.2× measured 54–84 s; isolated worst measured 84 s), keep 1 CI retry, record actual WebKit duration in e2e logs/evidence, and never weaken `toBeVisible()`/`toHaveCount(0)` assertions. If CI still times out consistently on WebKit, options are `120_000`→`180_000` WebKit-scoped timeout (documented measured run) OR an explicitly separate approved report CSS containment fix — never global timeout inflation.
- **[Risk] Playwright 1.66.1 Chromium/Firefox binary changes alter PDF byte snapshots or visual layout tests** → `pdf-export` tests mock engine or check PDF magic/structure; `pdf.spec.ts` renders real PDFs (PDFs are explicitly non-byte-deterministic across engine versions per `LIMITATIONS.md` — tests assert structure/pages/offline behavior, not PDF SHA). Run `test:e2e` including `pdf.spec.ts` before merge; if PDF tests need Playwright 1.66 browser binaries locally, run `npx playwright install chromium firefox webkit` after bump.
- **[Risk] `display-uri-docs-s9.test.ts` unreleased slice breaks if `0.9.1` adds `### Changed` or `### Breaking` before `0.9.0`'s `### Breaking`** → Mitigation: `[0.9.1]` section uses only `### Fixed` and `### Security` subsections (no `### Breaking`/`### Changed`), preserving `Breaking < Changed` indices in the slice.
- **[Risk] Dependabot `update-types` YAML syntax misunderstood (`version-update:semver-minor` used instead of `minor`)** → Mitigation: pinned to `['minor', 'patch']` (verified from official `groups` docs) and asserted by parsed YAML `toEqual(['minor', 'patch'])` in `test/workflow-config.test.ts` (plus `actionlint`/`zizmor` unaffected because `dependabot.yml` is validated by YAML parse tests).
- **[Risk] Lockfile-only / partial npm updates pull unexpected transitive bumps** → Mitigation: dry-run already enumerated exact transitive changes (`fast-xml-builder` 1.3.4, `is-unsafe` 2.0.4, `xml-naming` 0.3.1; `pure-rand` 8.4.2 unchanged); implementer runs `git diff package-lock.json` and asserts ONLY expected entries (`fast-xml-parser` + those 3, `fast-check`, `playwright`, `@playwright/test`, `playwright-core`, root version/ranges) changed; fail review if unrelated packages churn.

## Migration Plan

1. **PIR + DXR** on this change's proposal, deltas and design (parallel
   independent reviewers). Fix any blocker in artifacts and re-validate with
   `npx openspec validate report-ux-091-patch --strict`. Obtain explicit user
   spec approval (including D1 conflict-clear rule and optional peer range
   `^1.65.0 || ^1.66.0`). Coordinator opens tracking issue via IR check.
2. **Slice A — Client UX (`report-client.ts` + `baseline-client.ts`)**, separate
   TDD-Red + Implementer cycles run strictly sequentially with Slices B/C/D
   (2 → 3 → 4 → 5 → 6 → 7 → 8; never concurrent; commit(s) `fix(report): ...`
   with change ref):
   - Slice A1: visible-scoped Expand/Collapse all + roving tabindex + D3 `<div>`
     incident hash focus (`report-client.ts` only) → smallest e2e + unit
     boundary tests, byte check.
   - Slice A2: baseline `?change=` awareness for `#incident` and slowest panel +
     loop-free sync seam (`scripts/baseline-client.ts` only, task 3.3; unless
     task 4.3 discovers a tested D1/baseline coordination bug, which then updates
     `report-client.ts` sequentially).
   - Slice A3: UI-6 scenario hash conflict reveal on load/hashchange + D3 focus
     for revealed `<div>` incident row, update `ui-audit-s26.spec.ts:526`, the
     three `#scenario-1-1` regression tests (`search-state.spec.ts:262-296`,
     `search-state.spec.ts:298-337`, `ui-audit-s26.spec.ts:606-641` → anchor
     `#feature-list`), and docs (`DESIGN.md` lines 242–253, `docs/LIMITATIONS.md`
     rows 28/40/44, `docs/BACKLOG.md` closed follow-up notes, `docs/I18N.md` S26
     note if it mentions deep-link exclusions — check).
   - Re-pin client-script/golden/characterization/chunk/report/parity hashes once
     after the client bundle stabilizes (tasks 5.1–5.3; three `CLIENT_SCRIPT`
     copies plus the full D9 inventory; `npm run build` then
     `npm run parity:update -- ...`; update `DESIGN.md` ~276–288 and
     `docs/ARCHITECTURE.md` ~392–402 measured bytes; commit re-pin deliberately
     with diff record). Stage generated `src/render/client-bundle.ts` in each
     client slice commit (never hand-edited); WIP commits before 5.2 may leave
     known-failing byte-pin suites.
3. **Slice B — German slowest note** (separate commit): `de.json`, `en.json`
   description, `npm run assets` (regenerates `catalogs.ts` — note `npm run assets`
   also rewrites `client-bundle.ts` deterministically, so it stays identical if
   client code unchanged), catalog/docs tests, full `npm run test:e2e` green,
   standard review set SCR + CR + DAR alongside ILA (or Slice B reviewed in the
   full-diff review batch before any push). Commit `fix(i18n): ...`.
   *(Note: `src/i18n/catalogs.ts` changes do not enter `CLIENT_SCRIPT`/
   `BASELINE_SCRIPT` bytes, but `catalogs.ts` IS bundled into `dist/cli.js` and
   `dist/index.js`, growing each by ~70 B. After editing catalogs run
   `npm run assets` and `npm run build`, re-run
   `npm run parity:update -- "--baseline=0.9.1 slowest plural catalog over 0.9.0 release tree at 2b57000"`,
   update `test/build-parity.test.ts` `expectedPreChangeBytes` and
   `test/display-uri-hardening-s9.test.ts` `ceilingBytes` pins from the new
   `parity.json`, update `DESIGN.md`/`docs/ARCHITECTURE.md` measured bytes if
   changed, then `npm run check` green.)*
4. **Slice C — Dependencies and Dependabot** (separate commit from UX slices,
   `chore(deps): ...` / `build(deps): ...`): `package.json` ranges (`fast-xml-parser`
   `^5.12.2`, `fast-check` `5.0.1`, `playwright`/`@playwright/test` `^1.66.1`,
   optional peer `playwright-core` `^1.65.0 || ^1.66.0`) + `npm install --package-lock-only`
   then `npm install` (or `npm ci`) locally so tests run on 1.66.1 + 5.0.1;
   `npx playwright install` for 1.66.1 browsers locally; `src/pdf.ts` guidance,
   `.github/workflows/ci.yml` grep, `.github/dependabot.yml`, `parity-metadata.spec.ts`
   WebKit timeout, manifest/workflow/pdf test pins and docs (`CONTRIBUTING.md`,
   `docs/BACKLOG.md` policy + Playwright item, `README.md`, `llms.txt`, `docs/PDF.md`,
   `docs/AGENT-INTERFACE.md`, `docs/AGENT-SNIPPET.md`). Run property suite, unit
   suite, full `test:e2e` (all 3 browsers, checking WebKit `parity-metadata` time),
   `npm ls` and `npm audit`. Run relevant drop-in host rows and record in
   `docs/DROP-IN-VALIDATION.md`.
5. **Slice D — Version 0.9.1 and release-prep docs** (after Slices A–C green):
   - Run `npm version 0.9.1 --no-git-tag-version` (updates `package.json` and
     `package-lock.json` without git tag), edit `src/version.ts` to `'0.9.1'`.
   - Update `README.md` `Current release: **v0.9.1**` and comparison-table note,
     `docs/AGENT-INTERFACE.md` `## Capabilities` JSON block + manifest `tool.version`
     example (verified by `agent-interface-docs.test.ts`), `docs/CHANGELOG.md`
     `## [0.9.1]` section with ONLY `### Fixed` and `### Security` subsections
     (empty `[Unreleased]` above it) + any docs version-bearing strings required
     by docs tests, `SECURITY.md` / `docs/DROP-IN-VALIDATION.md` current-version
     notes if pinned by tests.
   - Rebuild `npm run build`, then run `npm run parity:update -- "--baseline=0.9.1 release prep over 0.9.0 release tree at 2b57000; version literal 0.9.1 and 0.9.1 client/dep updates"` (never call `node scripts/update-build-parity.mjs` directly on Windows; no `--force` flag exists) and update `expectedPreChangeBytes`, `EXPECTED_MANIFEST_SHA256` (version.d.ts change, including `/^bb66aef7/` in `test/display-uri-hardening-s9.test.ts:1929`), report/ceiling pins in `test/build-parity.test.ts` and `test/display-uri-hardening-s9.test.ts:1936-1944`, plus `smoke`, `cli-equivalence`, `cli-attachment-roots`, `pdf-format-docs-s17`/`pdf-header-docs-s18` capabilities hash, `render-incident-html` manifest hash (use `git show 2b57000 -- test/` + grep `42d636da` to catch all copies; verify no stale `79bfda0b`/`bb66aef7`/`504_985`/`429_696` pins via `git grep -n ... -- test/`). Check `test/build-parity.test.ts:180` `'2b57000'` still satisfied by our `--baseline` string.
   - Run full gates: `npm run hygiene`, `npm run check`, `npm run test:e2e`, `npm run package:check`, `npx openspec validate report-ux-091-patch --strict` and `npm run i18n:check`.
6. **Reviews:** blind parallel reviewers (`SCR`, `CR`, `DAR`, `STR`, `UXR`, `ILA`,
   `SEC`, `PCA`, `CMP`) on spec + diff (never implementer self-report). Separate
   fixer worker for findings; coordinator re-runs gates and re-reviews until
   PASS. STR reviews structure without starting B-057 refactor.
7. **Coordinator post-merge tasks (not done by workers, and PR #40 close gated on merge to `main`):**
   - Merge to `main` only with green CI on exact merge commit (including
     `e2e` and `e2e-macos` — macOS WebKit validates the WebKit-scoped timeout too —
     and CodeQL 0 open alerts, `gh secret list` names only `NPM_TOKEN`).
   - Close PR #40 with comment (`gh pr close 40 --comment ...`) after Slice C is on `main`.
8. **Release `0.9.1` (gated on explicit user per-version approval for `0.9.1` specifically):**
   - Pre-release audit per `AGENTS.md` (author identities, secret scans current
     tree + full history, `gh api repos/Silasoa/tolkira/secret-scanning/alerts`
     no open alerts, `gh secret list` only `NPM_TOKEN`, `npm view tolkira maintainers`
     project address, committed screenshots/changed images check, version
     identity and ADR 0003 non-affiliation/name check in local
     `research-internal/` still valid).
   - Run full required host matrix in `docs/DROP-IN-VALIDATION.md` and record host
     pins + results. Run `npm run build` then `npm run release:housekeeping`
     (new `AGENTS.md` rule; baseline 416,596 B tarball size +10% check) and
     `npm run hygiene` with clean git status and no untracked tool scratch folders.
   - Present local release prep (version 0.9.1, changelog, green gate, green
     reviews, host results) to user. Do NOT create tag `v0.9.1` until user says
     yes explicitly to `0.9.1`.
   - Tag `v0.9.1` from exact green commit on `main` (push tag only after approval),
     verify CI on exact tag commit is green including executed green `e2e` and
     `e2e-macos` and CodeQL 0 open alerts; release workflow runs package checks,
     `npm audit signatures`, CycloneDX SBOM (`fast-xml-parser@5.12.2` + transitive
     versions in components) and attestations.
   - Maintainer approves `release` environment deployment in GitHub Actions;
     `publish` stages via `npm stage publish` with provenance. Maintainer
     approves staged package with **2FA**. Download `tolkira-provenance` artifacts,
     create GitHub Release as **draft** first with all **5 assets**
     (`tolkira-0.9.1.tgz`, `tolkira-0.9.1.sha256`, `tolkira-sbom.cdx.json`,
     `tolkira-0.9.1.tgz.sigstore.json`, `tolkira-sbom.cdx.json.sigstore.json`),
     verify digests, publish (immutable release enabled), confirm
     `npm view tolkira@0.9.1 version` and run online and offline
     `gh attestation verify` for both tarball and SBOM per `CONTRIBUTING.md`.
9. **Archive (coordinator, after release and explicit approval):**
   - Follow `docs/BACKLOG.md` archive convention (~line 1976): if docs tests bind
     to the active change folder path (`openspec/changes/report-ux-091-patch`),
     decouple them in a test-only commit immediately after the release-evidence
     commit and before archive (or archive straight into `openspec/specs/` via
     `openspec archive report-ux-091-patch` once green — inspect whether repo
     uses OpenSpec CLI archive and verify `npm test` green post-archive).
   - Only the coordinator/user closes the tracking issue and archives; workers
     never close issues, merge, tag, publish or archive.

Rollback strategy: each slice is an independent conventional commit. Rolling
back client UX reverts `report-client.ts` / `baseline-client.ts` / `de.json` plus
their pins (generated `client-bundle.ts` and `catalogs.ts` rebuilt with
`npm run assets`); rolling back dependencies reverts `package.json`,
`package-lock.json` and pins (no data migration, schema versions unchanged).
No persistent state or migration format changes exist.
