# TDD-Red record — S25 Collapsible "What happened" incident panel

Date: 2026-12-22
Scope: task 26.1 of `ci-gate-agent-model` (meta-issue #38).

No production code, docs, CLI help, generated artifact or existing byte pin was
changed in this Red slice. The new tests are written against the approved S25
spec/design contract; the static `renderIncident(..., staticMode=true)` pin and
the existing 19-key `client.*` pin remain untouched passing guards for the
implementation step.

## Test-side files changed

- `test/incident-collapse-s25.test.ts` — new focused Vitest file with 8 tests:
  - Interactive server markup: one localized header toggle button
    (`type="button"`, server-`hidden`, `aria-expanded="true"`, `aria-controls`
    resolving to an expanded detail region id, visible `Hide details`, no
    conflicting `aria-label`) emitted by default `renderHtml`.
  - Localization: English and German reports render the active catalog copy
    (`Hide details`/`Show details`, `Details ausblenden`/`Details einblenden`),
    embed both `client.*` keys in `#tolkira-messages`, and never show the other
    locale's copy.
  - Static mode: `renderIncident(..., staticMode=true)` in both locales omits
    the toggle, `aria-expanded`/`aria-controls`, buttons, new detail id and
    toggle labels while keeping the detail expanded; static report bytes remain
    covered by the existing `test/incident-filter-s24.test.ts` SHA-256 pin.
  - Catalog: exact English/German messages for
    `client.incidentToggleCollapse`/`client.incidentToggleExpand`, non-empty
    English descriptions, parity, generated catalogs, `clientMessages()` JSON,
    and the 21-key `client.*` count contract.
  - Client bundle: contains both catalog key names, no hardcoded English toggle
    copy and stays under the 17,000-byte cap.
  - Print unit guard: `@media print` CSS or `PRINT_SCRIPT` handles the incident
    panel (CSS-only and print-lifecycle implementations both accepted).
  - Docs pins: `docs/I18N.md` exact keys/copy (already documented, passing
    guard) and `docs/ARCHITECTURE.md` toggle keys/static-mode/collapsible
    description (currently missing, failing).
- `test/e2e/incident.spec.ts` — extended after S24 with 10 new Playwright tests
  and one `evidenceRun()` fixture (PNG + log attachments):
  - Default expanded panel with visible detail and toggle; click, Enter and
    Space collapse/expand; state-dependent visible/accessible label in both
    states (`Hide details`/`Show details`, German
    `Details ausblenden`/`Details einblenden`); `aria-expanded`/`aria-controls`;
    hidden detail not focusable; focus retained on the toggle; compact
    header/status line remains visible and the panel shrinks without focus loss.
  - German locale toggle and accessible names in both states.
  - Static report and JavaScript-disabled interactive report: no visible dead
    toggle, full detail expanded; no-JS interactive markup still emits the
    server-hidden toggle and detail id.
  - Collapsed screen state printed/PDF: `beforeprint` + print media shows the
    detail and hides the toggle; PDF text includes the detail-only stack line
    and omits toggle copy; `afterprint` + screen media restores the collapsed
    state (`aria-expanded="false"`, `Show details`, detail hidden).
  - `#incident` hash changes/deep link, incident row `Shown above` link, triage
    `#incident` link and same-hash `a[href="#incident"]` click expand a visible
    collapsed panel; existing focus behavior is asserted where it already
    existed (hash change, row/triage link, visible panel focus).
  - S24 filter interaction with the panel collapsed: filtering the incident row
    out hides the panel and keeps collapsed state; `#incident` hash/deep link
    and a same-hash row-link click cannot force the hidden panel visible or
    focusable; clearing restores the panel still collapsed; same-hash click then
    expands the visible panel; expanded state also survives filter hide/show;
    toggling does not change row visibility, live count, filter input or empty
    state.
  - Reload and `#incident` deep-link loads start expanded; toggling changes
    neither URL search/hash nor localStorage/sessionStorage; no persistence.
  - Expand all / Collapse all scenarios change only scenario rows and leave the
    incident panel expanded/collapsed state, `aria-expanded` and label unchanged
    in both states.
  - 320 px / 200 % text zoom (32 px root) / dark mode in English and German:
    toggle reachable by Tab, visible focus outline, fits the 320 px viewport,
    panel stays visible and dark-mode text contrast stays >= 4.5:1 before,
    collapsed and after restoring; no horizontal overflow or layout collapse.
  - Evidence fixture: clipboard failure/log copy, lightbox open/close and focus
    restoration still work after collapsing and re-expanding the pane.

## Commands and results

Targeted unit Red run (Windows host, Node v26.15.1):

```text
npx vitest run test/incident-collapse-s25.test.ts \
  test/incident-filter-s24.test.ts test/render-incident-html.test.ts \
  test/render-print.test.ts test/client-bundle.test.ts \
  test/i18n-catalog.test.ts --reporter=json --outputFile=.tmp/s25-unit-red.json
```

Result: 6 files, 58 tests: **7 failed**, 51 passed, 0 skipped.

| File | Failed | Passed | Total |
| --- | ---: | ---: | ---: |
| `test/incident-collapse-s25.test.ts` | 7 | 1 | 8 |
| `test/incident-filter-s24.test.ts` | 0 | 1 | 1 |
| `test/render-incident-html.test.ts` | 0 | 9 | 9 |
| `test/render-print.test.ts` | 0 | 14 | 14 |
| `test/client-bundle.test.ts` | 0 | 2 | 2 |
| `test/i18n-catalog.test.ts` | 0 | 24 | 24 |

Targeted browser Red run (Chromium only; full Firefox/WebKit matrix belongs to
the implementation gate):

```text
npx playwright test test/e2e/incident.spec.ts --project=chromium \
  --reporter=json --output=.tmp/pw-s25-red > .tmp/s25-e2e-red.json
```

Result: 1 file, 23 tests: **10 failed**, 13 passed, 0 skipped.
All 13 unmodified existing incident tests stayed green (including static form,
print/PDF panel, German labels, dark mode and 320 px/200 % wrapping).

## Failing tests (expected vs actual)

Expected: interactive reports render a server-hidden, default-expanded incident
header toggle with state-dependent localized visible/accessible labels,
`aria-expanded`, `aria-controls`, and a collapsible detail region; static/no-JS
and print/PDF remain expanded; the two catalog keys exist in English and German
and the browser bundle uses them; documentation and print handling are wired.

Actual: no S25 toggle, detail id, catalog keys, client behavior, print handling
or ARCHITECTURE note exists yet.

| # | File / test | Expected | Actual |
| --- | --- | --- | --- |
| 1 | `incident-collapse-s25.test.ts` — emits a server-hidden toggle with expanded state, controls and detail id | one toggle with `aria-expanded="true"`, hidden attr, `aria-controls` detail id, `Hide details`, expanded detail | no button with `aria-expanded`; `[]` found |
| 2 | `incident-collapse-s25.test.ts` — renders both locales from their catalogs and embeds both client keys | toggle with English/German label and both keys in embedded messages | no toggle; embedded messages lack both keys |
| 3 | `incident-collapse-s25.test.ts` — omits toggle, new attributes and the detail id in static mode while keeping detail expanded | interactive detail id exists and static mode omits toggle/id/new attrs | interactive mode has no detail id/toggle (static-mode omission assertions are guards for the implementation) |
| 4 | `incident-collapse-s25.test.ts` — ships both incident toggle keys in en and de with descriptions, parity and the 21-key client catalog | keys present with exact copy/descriptions; `client.*` count 21 | keys absent; `en['client.incidentToggleCollapse']` is `undefined`; current count 19 |
| 5 | `incident-collapse-s25.test.ts` — uses both catalog keys in the client bundle without hardcoded English toggle copy | bundle references `client.incidentToggleCollapse`/`client.incidentToggleExpand` | bundle lacks both key names (no hardcoded English copy passes) |
| 6 | `incident-collapse-s25.test.ts` — keeps the collapsed incident expanded in print through CSS or the print lifecycle | print CSS or `PRINT_SCRIPT` mentions incident handling | neither print block nor `PRINT_SCRIPT` mentions incident |
| 7 | `incident-collapse-s25.test.ts` — documents the collapsible incident panel and static-mode omission in ARCHITECTURE.md | `docs/ARCHITECTURE.md` contains both toggle keys, `staticMode` and collapsible/toggle wording | keys/description absent (`docs/I18N.md` pin already passes) |
| 8 | `e2e/incident.spec.ts` — opens expanded and toggles the incident details by click, Enter and Space with focus retained | `#incident button[aria-expanded]` count 1 and all state/keyboard assertions | locator count 0 (no toggle) |
| 9 | `e2e/incident.spec.ts` — localizes the incident toggle in German with accessible names in both states | German toggle visible and toggles | locator not found |
| 10 | `e2e/incident.spec.ts` — keeps static and no-JavaScript incident panels expanded with no visible toggle | static has no toggle (passes); no-JS interactive report has one server-hidden toggle (`aria-expanded`) and expanded detail | no-JS interactive `[aria-expanded]` count 0, expected 1 |
| 11 | `e2e/incident.spec.ts` — shows expanded incident detail in print and PDF while collapsed on screen and restores the screen state | toggle visible to collapse, then print/PDF expands | locator not found |
| 12 | `e2e/incident.spec.ts` — expands a visible collapsed panel from the hash, row link, triage link and same-hash click | toggle visible to collapse first | locator not found |
| 13 | `e2e/incident.spec.ts` — keeps S24 filter hiding authoritative and preserves collapsed state in memory | toggle visible to collapse first | locator not found |
| 14 | `e2e/incident.spec.ts` — starts expanded after reload and deep links and keeps toggle state only in memory | toggle visible to collapse first | locator not found |
| 15 | `e2e/incident.spec.ts` — leaves incident panel state, aria and label unchanged under Expand all and Collapse all scenarios | toggle visible with expanded state | locator not found |
| 16 | `e2e/incident.spec.ts` — keeps the incident toggle keyboard operable with visible focus at 320 px, 200 % text and dark mode | toggle visible at 320 px/200 %/dark in en and de | locator not found |
| 17 | `e2e/incident.spec.ts` — keeps incident clipboard copy and lightbox working after toggling details | toggle visible to collapse/expand | locator not found |

Passing guards in the Red run:

- Unit (51): static `renderIncident(..., staticMode=true)` SHA-256 byte pin
  (`test/incident-filter-s24.test.ts`), existing incident render/form/CSS/
  contrast/unchanged-artifact suite (`test/render-incident-html.test.ts`),
  existing print-script/CSS suite including `test/render-print.test.ts`'s
  current 19-key `client.*` count pin, client bundle budget/fallback guard,
  catalog validation, and the `docs/I18N.md` S25 docs pin.
- Browser (13): all existing `incident.spec.ts` tests, including the old S24
  filter tests in that file, static/no-JS basics, print/PDF panel, German labels
  and 320 px/dark-mode checks.

Other checks on this Red tree:

- `npx tsc --noEmit` — clean.
- `npx oxlint --type-aware --max-warnings=0` on the two changed test files —
  clean.
- `npx oxfmt --check` on the two changed test files — clean.
- `npm run hygiene` — run before staging this Red commit.

## Notes and ambiguities

- **Authored markup, not implementation details:** tests locate the toggle as
  `#incident button[aria-expanded]` and resolve the detail region through the
  toggle's `aria-controls` value; they do not pin the detail id, wrapper class
  or toggle class. `aria-expanded` and `aria-controls` remain the contract
  hooks. Label-in-Name is asserted as accessible name containing the visible
  catalog label via `toHaveAccessibleName` and a visible-label text check in
  both states and both locales.
- **Static bytes stay pinned:** `test/incident-filter-s24.test.ts` keeps its
  SHA-256 `f9eb01e64bda17bb2d4a28fe962399ce4e39a79488a5abe99bb02326dc72c99f`
  guard green. The new static-mode test asserts interactive mode has the toggle
  and detail id while static mode omits toggle, `aria-expanded`,
  `aria-controls`, buttons, new detail id and toggle labels in en/de. The
  implementation must not add wrapper attributes/ids/labels in `staticMode`.
- **Print mechanics are deliberately not over-pinned:** the unit test accepts
  either `@media print` CSS or the existing `PRINT_SCRIPT` lifecycle mentioning
  incident handling. The browser test exercises both `beforeprint` and print
  media, checks detail visibility, hidden toggle and PDF text
  (`atcheckout.ts:42`, no `Showdetails`/`Hidedetails`), then `afterprint` plus
  screen media restores the collapsed screen state. Because the stylesheet has
  `[hidden]{display:none!important}`, a pure-print CSS implementation needs a
  print rule strong enough to show a hidden/collapsed detail; a lifecycle
  implementation must restore collapsed state and focus/aria/label afterward.
  The PDF check is Chromium-only like the existing incident print test; full
  PDF/host coverage remains in the implementation gate.
- **Client key count:** `test/render-print.test.ts:303` stays at 19 in Red as a
  passing guard; the new catalog test asserts the intended 21-key contract and
  both new keys. The implementer must add the two en/de keys with English
  descriptions, regenerate `src/i18n/catalogs.ts` via `npm run assets`, and move
  the existing pin to 21.
- **Docs pins:** `docs/I18N.md` already contains the S25 toggle section from the
  contract/docs pass, so its pin passes in Red; `docs/ARCHITECTURE.md` still
  lacks the incident toggle/staticMode contract and its pin fails until 26.2
  updates it. S25 adds no CLI option or API, so no `--help` or
  `AGENT-INTERFACE.md` pin is expected. `DESIGN.md`, `GLOSSARY.md`,
  `docs/BACKLOG.md` and `docs/DROP-IN-VALIDATION.md` are prose/host-evidence
  updates in 26.2 and are not pinned here.
- **Same-hash and focus behavior:** row/triage link activations that change the
  hash keep the existing panel focus expectation (`#incident` is focused by
  `revealHash()`); a same-hash `a[href="#incident"]` click asserts expansion and
  visibility without forcing a new focus model. Hidden (S24-filtered) panels
  must stay hidden and unfocusable even when the hash is already/set to
  `#incident` or a hidden row link is clicked programmatically.
- **In-memory only:** the reload/deep-link test checks URL search/hash and
  localStorage/sessionStorage stay empty. The S24 filter test checks collapsed
  state survives hide/show in memory and that toggling never alters row
  visibility, live count, search value or empty state.
- **Responsive/dark coverage:** the new browser test loops `main` (English) and
  `german` (German) at 320 px, 32 px root font (200 %) and dark mode, asserting
  visible keyboard focus outline, toggle inside the viewport, compact collapsed
  height, no horizontal overflow and >= 4.5:1 panel text contrast in all states.
  The existing German long-label wrapping and dark-mode tests remain untouched.
- **Evidence fixture:** `test/e2e/incident.spec.ts` adds an `evidenceRun()`
  legacy fixture with `PNG_1X1` and `LOG_BODY`; it writes only to temp dirs and
  is cleaned up in `afterAll`.
- **Plan order:** current client bundle is below the 17,000 B cap and the
  measured S24+S25 plan is 16,566 B; this Red slice adds no script file and no
  source changes, so existing bundle/report hashes stay untouched.

## Planned implementer touchpoints

- `src/render/incident.ts`: emit the interactive header toggle with native
  `<button type="button">`, server-`hidden`, `aria-expanded="true"`,
  `aria-controls` matching a stable detail-region id, localized
  `client.incidentToggleCollapse` visible label (no conflicting `aria-label`),
  and default-expanded detail. Omit toggle, wrapper attributes, detail id and
  any new attributes in `staticMode` so `renderIncident(..., true)` bytes remain
  identical to the pinned SHA-256.
- `src/render/report-client.ts`: reveal the toggle on init; toggle collapse/expand
  on click/Enter/Space (native button semantics), update `aria-expanded` and
  label via `translate('client.incidentToggleCollapse' | ...Expand)`, hide/show
  the detail region while keeping compact header/status visible and focus on the
  toggle; default expanded with no URL/localStorage persistence; keep in-memory
  state across S24 `apply()` hide/show; expand on visible `#incident`
  hash/deep link, row/triage link clicks including same-hash clicks; never
  override S24 hidden state; leave Expand all/Collapse all handlers scenario-row
  scoped; ensure hidden detail controls are not focusable; preserve existing
  copy/lightbox/search behavior.
- `src/render/report.css` and generated `src/render/styles.ts`: header toggle
  layout/wrapping/focus at 320 px and 200 % text, compact collapsed spacing,
  dark-mode-safe colors and print rules (force expanded detail and hide toggle,
  accounting for `[hidden]{display:none!important}`) or extend the print
  lifecycle; regenerate with `npm run assets` and keep `PRINT_SCRIPT` /
  `CLIENT_SCRIPT` budgets.
- `src/i18n/locales/en.json`, `src/i18n/locales/de.json`: add sorted
  `client.incidentToggleCollapse` / `client.incidentToggleExpand` entries with
  exact copy (`Hide details`/`Show details`,
  `Details ausblenden`/`Details einblenden`) and non-empty English
  descriptions; regenerate `src/i18n/catalogs.ts` via `npm run assets`.
- `test/render-print.test.ts:303`: move `client.*` count pin 19 -> 21.
- `docs/ARCHITECTURE.md`: document the interactive toggle, default-expanded
  behavior, static/no-JS/print expanded, `staticMode` omission and in-memory
  state; keep `docs/I18N.md` section; complete 26.2 docs/evidence updates.
- Intentional implementation pins to re-pin only after code lands, not in this
  Red commit: `CLIENT_SCRIPT`, default report/golden/characterization/parity/
  chunk/S14 pins and any shared `REPORT_CSS` styles in the established S24
  list; keep summary/CI/email/history/manifest/capabilities/help/version bytes
  unchanged and `renderIncident(..., staticMode=true)` byte-identical.
- Run focused tests, then the full gate (`hygiene`, `check`, `test:e2e`,
  `package:check`, strict OpenSpec), report-shell host rows 1–5 (or approved
  exception) and the S25 review set (SCR, CR, DAR, STR, UXR, ILA, SEC, CMP).

## Review round-1 fixer addendum (2026-12-22)

Historical Red facts stay as recorded: unit 58 tests / 7 failed / 51 passed;
Chromium 23 tests / 10 new failed / 13 existing passed. The per-file passing
counts in the table above were corrected to the recorded Red JSON
(`render-incident-html` 9, `render-print` 14, `i18n-catalog` 24); the totals are
unchanged.

Deliberate Red-test correction: the Red Playwright test `keeps S24 filter hiding
authoritative and preserves collapsed state in memory` asserted `2 of 2
scenarios visible` after toggling with no active filter, assuming the
implementation would populate the live region on load. Review round 1 removed
the uncontracted `syncLive(scenarios.length)` load initializer because it
changed print/PDF output and announced a count on every interactive load. The
test now captures the empty live text before the toggle and asserts it is
unchanged after (the filtered `1 of 2 scenarios visible` assertion remains),
and the print/PDF tests assert the live region stays empty on load and no
`scenarios visible` line appears in the PDF. This corrects a mistaken new Red
assertion without weakening any existing assertion or changing the historical
Red failure facts.
