# S24 implementer evidence

Date: 2026-12-22 (final review/bookkeeping update 2026-12-23)
Status: implementation and reviews complete after DAR/STR fixer and re-review
(recorded below); no release/tag/publish; S25-S27 subsequently landed.
Meta-issue: #38.

## Commits

- `24ac445` test(s24): add incident panel filter red tests (#38) — Red record
  [`red-run-s24.md`](red-run-s24.md); 23 targeted Chromium browser tests: 10
  failed, 13 passed; static `renderIncident(..., staticMode=true)` pin green
  (`f9eb01e6…`).
- `5a46f08` fix(s24): hide incident panel with its filtered row (#38) — client
  fix, generated bundle/assets, intentional pins, docs and this evidence (on
  top of `24ac445`).
- `b45583e` docs(s24): resolve DAR blockers and correct size references (#38).

## What was implemented

- `src/render/report-client.ts` `apply()` locates the incident scenario row
  through the existing `[data-scenario] a[href="#incident"]` row link (the
  triage link is outside scenario rows) and toggles `#incident.hidden` from the
  row's visibility after the scenario loop. It is a no-op when the panel or row
  is absent (all passed, run-level hook failure, static). No server markup change,
  no new selector constant, no new catalog key, no new script file.
- `revealHash()` returns for targets that are hidden or inside a hidden ancestor
  (`target.closest('[hidden]')`), so a filtered-out panel is not focused or
  scrolled into view; visible anchors keep their existing focus/scroll behavior.
- Triage/sources/empty-state/live-count/search-note/highlight/expand-collapse
  behavior stays unchanged. Static/no-JS reports keep the server-rendered panel
  visible, unfiltered print keeps it visible and expanded, and a filter-hidden
  `#incident` stays hidden in print under `[hidden]`; `renderIncident(...,
  staticMode=true)` stays byte-identical to pre-S24 (static pin `f9eb01e6…` green).
- English descriptions for `client.empty` and `report.noMatches` refreshed to
  describe the list-scoped empty state without claiming the incident panel stays
  visible; messages and generated catalogs unchanged (`npm run i18n:check`
  green).
- Docs updated: `DESIGN.md` (panel follows active filters; removed "no filter
  effect"/"unchanged by filters"), `GLOSSARY.md`, `docs/ARCHITECTURE.md`,
  `docs/I18N.md`, `docs/BACKLOG.md` ("Incident panel UX follow-ups": S24
  filter-visibility finding resolved; remaining three deferred findings kept;
  baseline change-filter combined-case trigger wording "row hidden while panel
  visible"; measured S24 bundle/client sizes) and
  `docs/DROP-IN-VALIDATION.md` (new S24 host-row evidence).

## Intentional byte changes and pins

- `CLIENT_SCRIPT` was rebuilt via `npm run assets`: 15,977 B (+165 B over
  15,812 B; SHA-256 `f214d1d745adbee536adf1caabe2bc267688fc5df89229924bd6abaf57191e50`),
  under the then-17,000 B cap (historical S24 value; current HEAD after S26 is
  16,999 B under the 17,500 B cap). At S24 time this was the first planned of two
  intentional default non-static report byte changes (S26 later added a third).
- Updated pins deliberately:
  - `test/render-characterization.test.ts` (nine fixture hashes plus default
    Trends hash; summary hash unchanged);
  - `test/fixtures/render-golden/minimal.html` and
    `test/fixtures/render-golden/attachments-presentation.html` (updated via
    `npx vitest run -u test/render-golden.test.ts`; only CSP hash, shared client
    script and embedded report-size digits changed);
  - `test/render-incident-html.test.ts` (client bundle hash);
  - `test/render-baseline-filter.test.ts` (client bundle hash);
  - `test/chunk-fixtures.ts` (non-static matrix hashes only; static,
    static+locale and static+attachments hashes unchanged);
  - `test/slowest-s14.test.ts` (`PLAIN_REPORT_SHA256`,
    `CLIENT_SCRIPT_SHA256`) and `test/slowest-cli-s14.test.ts`
    (`PLAIN_CLI_REPORT_SHA256`);
  - `test/logo-bounded-read-s7.test.ts` (valid-logo report hash);
  - `test/build-parity.test.ts` and `test/fixtures/build/parity.json`
    (`report.sha256` = `6cccd67af5d375063f367d59f53f3913e6fa1d2ef4133b8a2ffeee8dd2646a14`);
  - `test/display-uri-hardening-s9.test.ts` (report hash prefix `6cccd67a`).
- Unchanged: static report markup, summary, CI, email, history, manifest,
  capabilities, help and version bytes; declaration manifest/hashes (74
  declarations, manifest `54394f00…`, public declarations unchanged);
  `test/third-party-notice.test.ts` (static report) and
  `test/cli-attachment-roots.test.ts` (capabilities) needed no update;
  `BASELINE_SCRIPT` unchanged.

## Budget and measured bundles

- 2026-12-22 user-approved ceilings: `dist/cli.js` 487,500 B,
  `dist/index.js` 416,800 B; compat unchanged 18,715/306 B; `preChangeBytes`
  stay 423,054/370,611 B; S20 re-baselines final 0.9.0 sizes.
- Measured after the S24 build/package gate:

| Bundle | Measured | Ceiling | Headroom |
| --- | ---: | ---: | ---: |
| `dist/cli.js` | 484,973 B | 487,500 B | 2,527 B |
| `dist/index.js` | 413,455 B | 416,800 B | 3,345 B |
| `dist/compat/cucumber-html-reporter.js` | 18,696 B | 18,715 B | 19 B |
| `dist/compat/cucumber-html-reporter.cjs` | 300 B | 306 B | 6 B |

- `CLIENT_SCRIPT` 15,977 B against the 17,000 B client cap (1,023 B headroom;
  the contract's S24 candidate was 15,978 B and the S24+S25 candidate 16,566 B,
  leaving 434 B for S25).

## Verification

- Focused S24 Vitest: `test/incident-filter-s24.test.ts`,
  `test/client-bundle.test.ts`, `test/i18n-catalog.test.ts` and the 10 updated
  pin suites green (13 files, 123 passed, 6 skipped).
- S24 browser specs (`test/e2e/incident.spec.ts`,
  `test/e2e/incident-filters.spec.ts`): Chromium 23/23; Firefox 22/22 and
  WebKit 22/22 (Chromium-only PDF test skipped on those engines); 67 passed,
  2 skipped. Full `npm run test:e2e`: 629 passed, 10 skipped.
- `npm run check` green: 173 test files, 3,861 passed, 63 skipped; coverage
  96.46% statements / 91.58% branches / 97.33% functions / 97.54% lines;
  typecheck, lint, knip, format, assets and build green.
- `npm run package:check`: 100 tarball entries.
- `npm run hygiene`: ok; `openspec validate ci-gate-agent-model --strict`:
  valid; `npm audit`: 0 vulnerabilities.
- Report-shell host rows 1–5 (built `dist/cli.js`, pinned 0.8.0 host inputs and
  references, evidence root `%TEMP%\tolkira-s24-hosts`, outputs not committed):
  all five passed (`ROW 1 OK` through `ROW 5 OK`). Of 34 no-baseline comparisons,
  22 were byte-identical (static reports, summaries, CI output, shim sidecar);
  12 non-static HTML reports differed only by the intended shared client-script
  update, matching CSP hash and embedded report-size digits (+165 B). All
  baselines passed content, count, CSP and baseline-HTML checks. Static reports
  remained byte-identical. Host suites/Maven/Docker were not re-invoked and no
  packed tarball was used; filter interactions are covered by the fixture
  browser specs.

## Reviews and residuals

- S24/S25 contract PIR + DXR re-review PASSed on 2026-12-22 (PIR on `529e357`,
  DXR on `2beeba1`); the earlier note calling it pending was a snapshot from
  before the contract pass.
- Blind S24 slice reviews run on 2026-12-23 over S24 commits `5a46f08`/`b45583e`
  and current HEAD: SCR, CR, SEC and UXR PASS; initial DAR and STR FAIL with
  doc/spec and test-health findings, fixed by `d8281d4` and docs/spec commits
  `9563a30` and `b72e886`; DAR re-review PASS and STR re-review PASS on
  `b72e886` (task 25.2 ticked with this outcome in `tasks.md`).
  - DAR blocker fixed: print wording corrected in `docs/I18N.md`,
    `specs/report-rendering/spec.md` and here — filter-hidden `#incident` stays
    hidden in print (`[hidden]` wins); print CSS expands detail only inside a
    visible panel; static/no-JS and unfiltered print keep it visible. Added a
    print regression test in `test/e2e/incident-filters.spec.ts`.
  - STR blockers addressed by test consolidation commit `d8281d4`: duplicate S24
    tests removed from `incident.spec.ts` (search/preset/tag cases consolidated
    into `incident-filters.spec.ts` with preserved triage-link, empty-copy and
    live-count assertions; unused `search` param removed). STR's requested
    "failed-only preset hides a non-failed incident lead while a failed row
    stays visible" case was verified empirically unreachable in rendered
    reports: `orderFeatures` sorts by status severity (`failed` before
    `pending`/`undefined`/`ambiguous`), so whenever `failed` exists the lead
    incident is the failed scenario; spec wording updated accordingly and a
    `pending`-chip non-failed case plus preset-omission guard pinned instead.
  - Time-bound statements in the S24 implementation sections above (e.g. S25
    not yet implemented at implementation time) are historical snapshot notes.
- Baseline change-filter combined case (row hidden while panel visible) stays
  out of scope and is recorded in `docs/BACKLOG.md` with its trigger.
- No issue closure, merge, archive, tag, stage or publish was performed.
