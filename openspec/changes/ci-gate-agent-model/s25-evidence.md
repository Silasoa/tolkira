# S25 implementer evidence

Date: 2026-12-22
Status: implementation complete; reviews pending (SCR, CR, DAR, STR, UXR, ILA,
SEC, CMP); PIR/DXR re-review remains pending in the contract; no release, tag,
stage or publish; S25's contract addition made no CLI/API/help/version change.
Meta-issue: #38.

## Commits

- `890a630` test(s25): add collapsible incident panel red tests (#38) — Red
  record [`red-run-s25.md`](red-run-s25.md); 8 new unit/render/catalog/docs
  tests (7 failed, 1 passed) and 10 new Playwright incident tests (10 failed,
  13 existing passed) on Chromium; static `renderIncident(..., staticMode=true)`
  pin green (`f9eb01e6…`).
- S25 implementation commit (on top of `890a630`) — markup/client/CSS/i18n,
  generated assets, intentional pins, docs and this evidence.

## What was implemented

- `src/render/incident.ts`: interactive mode emits one server-hidden header
  `<button class="incidentToggle" type="button" hidden aria-expanded="true"
  aria-controls="incident-detail">` whose visible localized label is
  `client.incidentToggleCollapse` (`Hide details` / `Details ausblenden`), with
  no static `aria-label`, and gives the detail region `id="incident-detail"`.
  `staticMode` omits the toggle, detail id, wrapper attributes and any other
  new attributes, so `renderIncident(..., staticMode=true)` bytes stay
  byte-identical to HEAD (existing static SHA-256 pin `f9eb01e6…` green).
- `src/render/report-client.ts`: reveals the toggle on init; click/Enter/Space
  toggles the detail region, updates `aria-expanded` and the catalog label
  (`client.incidentToggleExpand` when collapsed), retains focus on the toggle
  (explicit `focus()` also covers WebKit click behavior), and hides the
  non-focusable detail. State is in-memory only (no URL/localStorage/session
  storage), starts expanded on reload/deep link, survives S24 filter hide/show,
  and is left untouched by Expand all/Collapse all scenarios. A visible
  `#incident` hash change, incident row/triage link or same-hash
  `a[href="#incident"]` click expands a visible collapsed panel; S24-hidden
  rows/panels stay hidden and unfocusable. `syncLive()` initializes the live
  count on load without changing filter/empty state. No new script file;
  existing triage, clipboard, lightbox, search, scenario and source-strip
  behavior stays unchanged when expanded.
- `src/render/report.css` and generated `src/render/styles.ts`: compact
  `.incidentToggle` styling (wrap-safe at 320 px/200 %, visible focus, dark
  variables), print rules hiding `.incidentToggle` and forcing
  `.incidentDetail[hidden]` visible (stronger than `[hidden]{display:none!important}`),
  and `.lightbox` `min-width: min(8rem, 94vw)` so the close control of a
  1×1-image lightbox remains clickable (found by the S25 evidence e2e).
- `src/i18n/locales/en.json`/`de.json` and generated `src/i18n/catalogs.ts`:
  added `client.incidentToggleCollapse` (`Hide details` / `Details ausblenden`)
  and `client.incidentToggleExpand` (`Show details` / `Details einblenden`)
  with English descriptions; `test/render-print.test.ts` client-key count pin
  moved 19 → 21.
- Docs: `DESIGN.md`, `GLOSSARY.md`, `docs/ARCHITECTURE.md`, `docs/I18N.md`,
  `docs/BACKLOG.md` (S25 status, baseline change-filter exclusion, measured
  sizes) and `docs/DROP-IN-VALIDATION.md` S25 host-row evidence.

## Intentional byte changes and pins

- `CLIENT_SCRIPT` 16,655 B (+678 B over S24 15,977 B; SHA-256
  `ff658274c6894677b77179e30a919d1df71d18e6f551bfb5d0b617141b0f8b92`), under
  the 17,000 B cap (345 B headroom). The contract's S24+S25 candidate was
  16,566 B; the actual is +89 B over the candidate (live-count initializer and
  explicit WebKit click focus).
- `REPORT_CSS` 45,713 B (+403 B over 45,310 B; SHA-256
  `698796fd9dc6eea0a7f811ca5346ab2c0fa032e3273c1b147a2015b6a97fa9ee`).
- `src/i18n/catalogs.ts` 229 keys (+2); `dist/i18n/catalogs.d.ts` is the only
  changed declaration (hash `aaeec50a…`), declaration manifest changed from
  `54394f00…` to `e5c0bc04…`; public declarations unchanged (74 declarations).
- Updated pins deliberately:
  - `test/render-characterization.test.ts` (nine fixture hashes plus default
    Trends hash; summary hash unchanged);
  - `test/fixtures/render-golden/minimal.html` and
    `test/fixtures/render-golden/attachments-presentation.html` (updated via
    `npx vitest run -u test/render-golden.test.ts`);
  - `test/render-incident-html.test.ts` (client bundle hash);
  - `test/render-baseline-filter.test.ts` (client bundle and `REPORT_CSS`
    hashes);
  - `test/chunk-fixtures.ts` (all non-static and static report hashes, since
    the shared stylesheet is embedded in both; static markup itself unchanged);
  - `test/slowest-s14.test.ts` (`PLAIN_REPORT_SHA256`, `CLIENT_SCRIPT_SHA256`,
    `REPORT_CSS_SHA256`) and `test/slowest-cli-s14.test.ts`
    (`PLAIN_CLI_REPORT_SHA256`);
  - `test/logo-bounded-read-s7.test.ts` (valid-logo report hash);
  - `test/third-party-notice.test.ts` (static report hash changed only by the
    shared stylesheet);
  - `test/build-parity.test.ts` and `test/fixtures/build/parity.json`
    (`report.sha256` = `9c79213084be20e1f19ce73d346c119a619b2c31a7732f09407eb7892448b279`,
    declaration manifest `e5c0bc04…`, `catalogs.d.ts` hash);
  - `test/display-uri-hardening-s9.test.ts` (report hash prefix `9c792130` and
    declaration manifest prefix `e5c0bc04`).
- Unchanged: `renderIncident(..., staticMode=true)` static markup bytes, summary,
  CI, email, history, manifest, capabilities, help and version bytes; the
  embedded static report markup has no toggle, detail id, new attributes or
  script (static full-report bytes changed only by the shared `REPORT_CSS`
  bytes, as allowed by the S25 design). `BASELINE_SCRIPT`/`BASELINE_CSS` and
  `PRINT_SCRIPT` are unchanged. This is the second of two intentional default
  report byte changes in 0.9.0 (S24, then S25).

## Budget and measured bundles

- 2026-12-22 user-approved ceilings: `dist/cli.js` 487,500 B, `dist/index.js`
  416,800 B; compat unchanged 18,715/306 B; `preChangeBytes` stay
  423,054/370,611 B; S20 re-baselines final 0.9.0 sizes.
- Measured after the S25 build:

| Bundle | Measured | Ceiling | Headroom |
| --- | ---: | ---: | ---: |
| `dist/cli.js` | 486,588 B | 487,500 B | 912 B |
| `dist/index.js` | 415,070 B | 416,800 B | 1,730 B |
| `dist/compat/cucumber-html-reporter.js` | 18,696 B | 18,715 B | 19 B |
| `dist/compat/cucumber-html-reporter.cjs` | 300 B | 306 B | 6 B |

- `CLIENT_SCRIPT` 16,655 B against the 17,000 B client cap (345 B headroom);
  `REPORT_CSS` 45,713 B; `BASELINE_CSS` 1,350 B and `BASELINE_SCRIPT` 3,133 B
  unchanged.

## Verification

- Focused S25 unit/render/catalog/docs tests: `test/incident-collapse-s25.test.ts`
  8/8; existing S24/incident/print/client/i18n/style/dom-contract guards green.
- S25 fixture browser spec (`test/e2e/incident.spec.ts`): Chromium 23/23,
  Firefox 21 passed + 2 skipped (Chromium-only PDF tests), WebKit 21 passed +
  2 skipped. S24 `incident-filters.spec.ts` remains green.
- Full `npm run test:e2e` across Chromium/Firefox/WebKit: 657 passed, 12 skipped
  (expected Chromium-only PDF skips on Firefox/WebKit); no failures after the
  WebKit click-focus fix.
- `npm run check` green: 174 test files, 3,869 passed, 63 skipped; coverage
  96.46% statements / 91.58% branches / 97.33% functions / 97.54% lines;
  i18n check, assets, typecheck, lint, knip, format, build all green.
- `npm run package:check`: 100 tarball entries.
- `npm run hygiene`: ok; `openspec validate ci-gate-agent-model --strict`:
  valid; `npm audit`: 0 vulnerabilities.
- Report-shell host rows 1–5: all five passed (`ROW 1 OK` through `ROW 5 OK`)
  on the built `dist/cli.js` with pinned 0.8.0 host inputs/references reused
  from `%TEMP%\tolkira-0.8.0-host-row1`…`row5`; evidence root
  `%TEMP%\tolkira-s25-hosts` (outputs/results not committed). Of 34 no-baseline
  comparisons, 16 were byte-identical (all summaries and the row 1 shim
  sidecar) and 18 HTML reports differed only by the intended S25 shared
  CSS/client/CSP/messages/toggle-id and report-size changes (12 non-static, 6
  static CSS-only + report-size digits). Baselines passed content, count, CSP
  and baseline-HTML checks. Host suites/Maven/Docker were not re-invoked and no
  packed tarball was used; full packed matrix remains at S20.

## Residuals and gates

- Reviews SCR, CR, DAR, STR, UXR, ILA, SEC, CMP are pending (blind review after
  commit); no PASS claim is made here.
- The S25 PIR/DXR re-review remains recorded as pending in the contract; no
  PASS claim is made here.
- Baseline change-filter combined case (row hidden while panel visible) and
  baseline-filter awareness of the S25 toggle state stay out of scope and are
  recorded in `docs/BACKLOG.md` with their trigger.
- No issue closure, merge, archive, tag, stage or publish was performed.
