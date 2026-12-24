# S25 implementer evidence

Date: 2026-12-22
Status: implementation complete and ALL reviews passed (CR/STR/UXR/ILA/SEC
initial PASS; SCR/DAR/CMP re-review PASS on `e176e24`); PIR/DXR re-review
PASSed on 2026-12-22 (PIR `529e357`, DXR `2beeba1`); tasks 26.1 and 26.2
closed. No release, tag, stage or publish; S25's contract addition made no
CLI/API/help/version change. Meta-issue: #38.

## Commits

- `529e3579edced316098bf99f5f1199d265165a78` chore(ci-gate): fix S24/S25
  contract blockers and raise client budget (#38) — contract/approval commit:
  fixes the S24/S25 contract blockers and records the user-approved 17,000 B
  client cap and 487,500/416,800 B bundle ceilings.
- `2beeba114ba8250fd2ee1244e9b436eb97d97ce9` docs(s24-s25): narrow incident
  panel filter contract (#38) — contract/approval commit: excludes the
  baseline change filter from the S24/S25 incident-visibility requirement
  (backlog follow-up).
- `890a630154e185d5825417f3be82e2d8eabe7364` test(s25): add collapsible
  incident panel red tests (#38) — Red record [`red-run-s25.md`](red-run-s25.md);
  8 new unit/render/catalog/docs tests (7 failed, 1 passed) and 10 new
  Playwright incident tests (10 failed, 13 existing passed) on Chromium;
  static `renderIncident(..., staticMode=true)` pin green (`f9eb01e6…`).
- `9c566a08b076a746af1fcc3e3c134ec33d2742b4` feat(s25): add collapsible
  incident panel (#38) — initial markup/client/CSS/i18n, generated assets,
  intentional pins, docs and evidence.
- `e176e246bf33ab96647c5ab54fbd0a4fb14c03de` fix(s25): resolve review round 1
  findings (#38) — review round-1 fixer: removes the uncontracted live-count
  load initializer, fixes the Red assertion to test live-region invariance and
  adds print/PDF no-count assertions, fixes collapsed-summary padding and
  header/toggle layout CSS, reuses the module-level incident panel, updates
  docs/pins, and re-runs the gate and host rows.

Order: contract/approval (`529e357` → `2beeba1`) → Red (`890a630`) →
implementation (`9c566a0`) → fixer (`e176e24`); the S25 commits are not
contiguous because S24 commits interleave (`890a630`'s parent is `5a46f08`,
`9c566a0`'s parent is `b45583e`, `e176e24`'s parent is `9c566a0`).

## Reviews and pre-implementation gates

- PIR and DXR blind re-review of the S25 contract addition PASSed on
  2026-12-22 (PIR on `529e357`, DXR on `2beeba1`).
- Round 1 (on `9c566a0`): SCR, DAR, CMP FAIL; CR, STR, UXR, ILA, SEC PASS with
  residuals. The separate fixer `e176e24` addressed every blocker and residual.
- Final result: ALL PASS — CR, STR, UXR, ILA, SEC initial PASS; SCR, DAR, CMP
  re-review PASS on `e176e24`.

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
  rows/panels stay hidden and unfocusable. The live region stays empty on load
  and is updated only by `apply()` when a filter runs (no uncontracted load
  initializer), so print/PDF output has no `N of N scenarios visible` line. The
  S24 filter check reuses the module-level `incidentPanel` instead of a second
  `getElementById`. No new script file; existing triage, clipboard, lightbox,
  search, scenario and source-strip behavior stays unchanged when expanded.
- `src/render/report.css` and generated `src/render/styles.ts`: compact
  `.incidentToggle` styling with `margin-left: auto` so the heading and badge
  stay left and the toggle sits right (wrap-safe at 320 px/200 %, visible focus,
  dark variables), collapsed-summary bottom padding when
  `.incidentDetail[hidden]` is present (with a mobile 1rem override and a print
  reset), print rules hiding `.incidentToggle` and forcing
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

## Review round-1 fixes

- **SCR — live-count initializer:** removed `syncLive(scenarios.length)` from
  the client load path (kept `syncLive(visible)` in `apply()` only); the
  screen-reader live region stays empty on load and print/PDF no longer shows
  `N of N scenarios visible`. The mistaken Red assertion (`2 of 2 scenarios
  visible` after toggling with no filter) was corrected to capture the empty
  live text before the toggle and assert it is unchanged after (the filtered
  `1 of 2 scenarios visible` check remains); print/PDF tests assert the live
  region stays empty on load and the PDF text has no `scenarios visible` line.
  The deliberate Red-test correction and corrected per-file Red counts are
  recorded in [`red-run-s25.md`](red-run-s25.md).
- **DAR/SCR/CMP — stale docs:** `DESIGN.md` now records the final S25 client
  bundle size/headroom/hash, the print rules hiding the toggle and forcing the
  detail visible, the lightbox min-width rationale and the actual stylesheet
  size; `docs/ARCHITECTURE.md`, `docs/BACKLOG.md` and `tasks.md` record the
  final sizes/hashes.
- **CMP — Red counts and host framing:** the Red table now matches the recorded
  JSON (`render-incident-html` 9, `render-print` 14, `i18n-catalog` 24; totals
  unchanged); static byte-change wording says `REPORT_CSS` bytes and derived
  report-size digits; the host-row notes distinguish the S25 increment over S24
  (+627 B client / +646 B CSS) from the total client-script diff against the
  reused 0.8.0 references (+792 B, including S24's +165 B).
- **UXR — incident CSS:** collapsed summary bottom padding and right-aligned
  toggle layout added; dark, print and 320 px/200 % coverage remains green in
  the e2e suite.
- **Residuals:** module-level `incidentPanel` reuse; `scripts/build-search.mjs`
  comment records the landed numbers; PIR/DXR claims in the contract and
  evidence record PASS (PIR `529e357`, DXR `2beeba1`); 26.2 closed after all
  reviews passed on `e176e24`.

## Intentional byte changes and pins

- `CLIENT_SCRIPT` 16,604 B (+627 B over S24 15,977 B; −51 B from the initial
  S25 16,655 B; +38 B over the 16,566 B S24+S25 candidate; SHA-256
  `c13386d1e1ddfc342f7c07a279342de83385e4804cc5333e7ebdaf24d5cacb76`), under
  the 17,000 B cap (396 B headroom).
- `REPORT_CSS` 45,956 B (+646 B over S24 45,310 B; +243 B from the initial S25
  45,713 B; SHA-256
  `a36e72d517b1b137f976101cd407ee66863a1d2125175cb73e96f42b9c006b97`).
- `src/i18n/catalogs.ts` 229 keys (+2); `dist/i18n/catalogs.d.ts` remains the
  only changed declaration (hash `aaeec50a…`), declaration manifest remains
  `e5c0bc04…`; public declarations unchanged (74 declarations).
- Updated pins deliberately:
  - `test/render-characterization.test.ts` (nine fixture hashes plus default
    Trends hash; summary hash unchanged);
  - `test/fixtures/render-golden/minimal.html` and
    `test/fixtures/render-golden/attachments-presentation.html` (updated via
    `npx vitest run -u test/render-golden.test.ts`);
  - `test/render-incident-html.test.ts` (client bundle hash);
  - `test/render-baseline-filter.test.ts` (client bundle and `REPORT_CSS`
    hashes);
  - `test/chunk-fixtures.ts` (all ten option-matrix report hashes, since the
    shared stylesheet/client is embedded in both; static markup itself
    unchanged);
  - `test/slowest-s14.test.ts` (`PLAIN_REPORT_SHA256`, `CLIENT_SCRIPT_SHA256`,
    `REPORT_CSS_SHA256`) and `test/slowest-cli-s14.test.ts`
    (`PLAIN_CLI_REPORT_SHA256`);
  - `test/logo-bounded-read-s7.test.ts` (valid-logo report hash);
  - `test/third-party-notice.test.ts` (static report hash changed only by the
    shared stylesheet and report-size digits);
  - `test/build-parity.test.ts` and `test/fixtures/build/parity.json`
    (`report.sha256` =
    `df1f7203e14fc4609b158bb4974e80b5365875c345a0e8249a7ddd6f2f10c088`,
    declaration manifest and `catalogs.d.ts` unchanged);
  - `test/display-uri-hardening-s9.test.ts` (report hash prefix `df1f7203` and
    unchanged declaration manifest prefix `e5c0bc04`).
- Unchanged: `renderIncident(..., staticMode=true)` static markup bytes
  (`f9eb01e64bda17bb2d4a28fe962399ce4e39a79488a5abe99bb02326dc72c99f`),
  summary, CI, email, history, manifest, capabilities, help and version bytes;
  the embedded static report markup has no toggle, detail id,
  new attributes or script (static full-report bytes changed only by the shared
  `REPORT_CSS` bytes and derived report-size digits, as allowed by the S25
  design). `BASELINE_SCRIPT`/`BASELINE_CSS` and `PRINT_SCRIPT` are unchanged.
  This is the second of two intentional default report byte changes in 0.9.0
  (S24, then S25).

## Budget and measured bundles

- 2026-12-22 user-approved ceilings: `dist/cli.js` 487,500 B, `dist/index.js`
  416,800 B; compat unchanged 18,715/306 B; `preChangeBytes` stay
  423,054/370,611 B; S20 re-baselines final 0.9.0 sizes.
- Measured after the S25 round-1 fixer build:

| Bundle | Measured | Ceiling | Headroom |
| --- | ---: | ---: | ---: |
| `dist/cli.js` | 486,778 B | 487,500 B | 722 B |
| `dist/index.js` | 415,260 B | 416,800 B | 1,540 B |
| `dist/compat/cucumber-html-reporter.js` | 18,696 B | 18,715 B | 19 B |
| `dist/compat/cucumber-html-reporter.cjs` | 300 B | 306 B | 6 B |

- `CLIENT_SCRIPT` 16,604 B against the 17,000 B client cap (396 B headroom);
  `REPORT_CSS` 45,956 B; `BASELINE_CSS` 1,350 B and `BASELINE_SCRIPT` 3,133 B
  unchanged.

## Verification

- S25 tests: new Red tests 18/18 green (8 unit/render/catalog/docs, including
  `test/incident-collapse-s25.test.ts` 8/8, plus 10 e2e; 17 failed in Red, 1
  docs pin passed as a Red guard); existing S24/incident/print/client/i18n/
  style/dom-contract guards green.
- S25 fixture browser spec (`test/e2e/incident.spec.ts`): Chromium 23/23,
  Firefox 21 passed + 2 skipped (Chromium-only PDF tests), WebKit 21 passed +
  2 skipped. S24 `incident-filters.spec.ts` remains green.
- Full `npm run test:e2e` across Chromium/Firefox/WebKit: 657 passed, 12 skipped
  (expected Chromium-only PDF skips on Firefox/WebKit); no failures.
- `npm run check` green: 174 test files, 3,869 passed, 63 skipped; coverage
  96.46% statements / 91.58% branches / 97.33% functions / 97.54% lines;
  i18n check, assets, typecheck, lint, knip, format, build all green.
- `npm run package:check`: 100 tarball entries.
- `npm run hygiene`: ok; `openspec validate ci-gate-agent-model --strict`:
  valid; `npm audit`: 0 vulnerabilities.
- Report-shell host rows 1–5: all five passed (`ROW 1 OK` through `ROW 5 OK`)
  on the final built `dist/cli.js` with pinned 0.8.0 host inputs/references
  reused from `%TEMP%\tolkira-0.8.0-host-row1`…`row5`; evidence root
  `%TEMP%\tolkira-s25-fixer-hosts` (outputs/results not committed). Of 34
  no-baseline comparisons, 16 were byte-identical (all summaries and the row 1
  shim sidecar) and 18 HTML reports differed only by the intended S25 shared
  asset/markup changes. The reused 0.8.0 references carry the S14 client
  (15,812 B) and CSS (45,310 B): the final `CLIENT_SCRIPT` is +792 B over those
  references (S24 +165 B plus S25 +627 B) and `REPORT_CSS` is +646 B over S24.
  The 12 non-static HTML reports differed by shared `REPORT_CSS` (+646 B),
  shared `CLIENT_SCRIPT` (+792 B total), matching CSP hash, the two new
  `client.*` messages, the interactive incident toggle/detail id where an
  incident panel exists, and the embedded report-size digits; the 6 static HTML
  reports differed only by shared `REPORT_CSS` (+646 B) and report-size digits
  (static incident markup stays byte-identical, no toggle/id/script). All
  baselines passed content, count, CSP and baseline-HTML checks (non-static
  baseline HTML sizes: row 1 104,996 B, row 2 86,208 B, row 3 297,156 B, row 4
  299,603 B, row 5 109,128 B). Host suites/Maven/Docker were not re-invoked and
  no packed tarball was used; full packed matrix remains at S20.
- GitHub runs observed for `e176e246bf33ab96647c5ab54fbd0a4fb14c03de` on
  2026-12-22 at 20:03 UTC: CodeQL run `51155071057` completed/success;
  Scorecard run `51155071148` completed/success; CI run `51155071161`
  observed in progress/queued with `check (22)`, `check (24)`, `check (26)`,
  `check-windows`, `hygiene`, `workflows` and `package` jobs completed/success,
  `e2e` in progress and `e2e-macos` queued. The post-docs bookkeeping commit on
  top of `e176e24` starts a fresh CI run; if pending it is coordinator-updated.

## Residuals and gates

- All reviews PASS: CR/STR/UXR/ILA/SEC (initial) and SCR/DAR/CMP (re-review on
  `e176e24`); PIR/DXR re-review PASSed earlier (PIR `529e357`, DXR `2beeba1`).
  Round-1 blockers and residuals were fixed in `e176e24`; tasks 26.1 and 26.2
  are ticked.
- Deferred non-blocking incident UX follow-ups remain recorded in
  `docs/BACKLOG.md` with their trigger: the repeated error/meta block and
  triple one-incident presentation, and the baseline change-filter combined
  case (row hidden while panel visible, `BASELINE_SCRIPT`; out of S24/S25
  scope and S25 adds no baseline-filter awareness to the toggle state).
- No issue closure, merge, archive, tag, stage or publish was performed.
