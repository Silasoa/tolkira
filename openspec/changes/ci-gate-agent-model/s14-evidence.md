# S14 implementer evidence

Date: 2026-12-22
Status: implementation integrated, round-1 review blockers fixed and re-verified; re-review pending (not a final PASS).
Meta-issue: #38.

## Commits

- `a694aa7` test(s14): add failing slowest panel tests (#38) (Red record
  [`red-run-s14.md`](red-run-s14.md); 22 failed / 3 guard passed in 25 unit
  tests; Chromium browser Red 6/6 failed before page load; later deliberately
  corrected the `sourceName` Red assertion to the actual contract).
- `be8ae5c` feat(s14): add slowest scenarios panel (#38).
- `6cae4a5` docs(ci-gate): add S24/S25 incident panel slices (#38) and
  `529e357` chore(ci-gate): fix S24/S25 contract blockers and raise client
  budget (#38) added/synchronized the shared S24/S25/S20 budget paragraphs
  (ceilings 487,500/416,800 B, 17,000 B client cap, market wording) after the
  S14 implementation; the S14 evidence acknowledges that shared budget sync
  rather than claiming the S24/S25 contract stayed untouched.
- Review round-1 fixer follow-up (this commit references #38; final SHA
  recorded by the coordinator): removes the unspecced `ReportScenario.sourceName`
  workaround and corrects the mistaken Red assertion to the actual contract
  (`red-run-s14.md` deliberate Red correction); uses the always-available muted
  `triageMore` class for the feature name so it is distinct without baseline
  CSS; precomputes display-URI sort keys and derives rows/anchors from ordered
  features without the `scenarioId(0, index)` fallback; names non-skipped rows
  in `--slowest` help; normalizes dash-prefixed `--slowest` values before
  `parseArgs`; completes the docs/evidence/residuals and re-runs parity, gate,
  browser and host rows.

## What was implemented

- CLI `--slowest <n>`: strict `^[1-9]\d*$`, 1–50, requires `--out` or
  `--pdf`, rejects missing/invalid/negative-zero parse failures before
  reads/writes, absent from `CliPlan` when unused, wired into execute options,
  help line names executed non-skipped scenarios, range and report targets.
  Dash-prefixed values (`--slowest -0`) are normalized to the equals form
  before `parseArgs` instead of matching a parse-error message string.
- API: exported `ReportFileOptions` with `slowest?: number`; `renderReport`
  and `generateReport` (`GenerateReportOptions` extends `ReportFileOptions`)
  validate before input resolution; `summarizeReport`, `renderHtml`,
  `CucumberHtmlStream` and the compat shim ignore `slowest`; no-flag report
  bytes unchanged; default report hashes untouched.
- Server-rendered Slowest section after incident/baseline and before triage,
  only when the option is set and eligible rows exist; duration descending,
  tie-break display URI then raw scenario name, cap `n`; rank/feature/scenario
  label/status/duration/source; links to existing `#scenario-X-Y` anchors;
  executed, non-skipped rows only; escaped text (bidi stripped via escapeHtml);
  no new client script or CSS (reuses existing triage/list styles; the feature
  name uses the always-available muted `triageMore` class, not baseline-only
  `.baselineFeature`; 0 B conditional delta); static/print/no-JS/320 px/200%
  text verified in Chromium, Firefox and WebKit. Rows and anchors are derived
  together from the ordered feature list (no `scenarioId(0, index)` fallback),
  and display-URI sort keys are precomputed before sorting.
- Catalog keys `report.slowestHeading`, `report.slowestNote`,
  `report.slowestList` in en/de with exact copy/descriptions; assets rebuilt.
- Docs updated: `docs/AGENT-INTERFACE.md`, `docs/I18N.md`,
  `docs/ARCHITECTURE.md`, `docs/LIMITATIONS.md`, `docs/COMPATIBILITY.md`,
  `docs/BACKLOG.md`, `README.md`.
- Contract clarification: eligible rows are executed, non-skipped scenarios;
  `{count}` is shown rows; the panel is omitted when no eligible row exists.
- Red correction: the earlier ambiguity note is resolved by removing
  `ReportScenario.sourceName`; both pickles in `second.ndjson` carry the label
  `Second scenario` (Gherkin AST node names are not scenario labels) and the
  mistaken Red assertion was deliberately rewritten to the contract as recorded
  in `red-run-s14.md`.
- Integration note: candidate patch applied cleanly on `6cae4a5` with no
  conflicts; the S24/S25 contract sections added after `a694aa7` were
  preserved, and the S14 clarification was merged into the S14 spec/design/
  tasks sections. Shared S24/S25/S20 budget notes were later synchronized in
  `529e357` (ceilings and 17,000 B client cap); this evidence records the
  current final sizes and market wording. `oxfmt` adjusted import formatting in
  `src/index.ts` and `src/run.ts`; the help byte pin now holds 2,982 B for the
  non-skipped help wording.

## Budget decision and measured bundles

- 2026-12-22 user-approved 0.9.0 ceilings: `dist/cli.js` 487,500 B,
  `dist/index.js` 416,800 B; compat unchanged 18,715/306 B;
  `preChangeBytes` stay 423,054/370,611 B; S20 re-baselines final 0.9.0 sizes.
- S14 candidate need measured before the raise: 484,868 B (`cli`) and
  413,617 B (`index`).
- S14 review-fixer final measured bundles (after `npm run package:check`
  build):

| Bundle | Measured | Ceiling | Headroom |
| --- | ---: | ---: | ---: |
| `dist/cli.js` | 484,802 B | 487,500 B | 2,698 B |
| `dist/index.js` | 413,284 B | 416,800 B | 3,516 B |
| `dist/compat/cucumber-html-reporter.js` | 18,696 B | 18,715 B | 19 B |
| `dist/compat/cucumber-html-reporter.cjs` | 300 B | 306 B | 6 B |

- Original S14 implementation measured bundles (at `be8ae5c`): `dist/cli.js`
  484,868 B (headroom 2,632 B) and `dist/index.js` 413,617 B (headroom
  3,183 B); compat unchanged 18,696/300 B. The fixer reduced both bundles while
  keeping no-flag report bytes unchanged.

- Public-safe fresh market check on 2026-12-22: no peer matched or exceeded
  Tolkira across all tested axes (peers can lead on specific axes); Tolkira
  remains the smallest feature-rich single-file offline report on the tested
  shared fixtures (qualified tested-fixtures claim, not an unqualified
  equal-feature claim; the bundle ceiling is an engineering budget, not a
  market-relative requirement).
- Parity fixture regenerated with `parity:update -- --baseline="0.8.0 release
  tree at 4248020 with version literal 0.8.0"`: 74 declarations, 81 dist
  entries, 100 tarball entries; declaration manifest
  `54394f00f3fb4d5e737f0fcd41d9b3d86a4bee4562f5273e8c0154f381a249db`
  (`dist/report/model.d.ts`
  `797c5fbb384586111f7e787611981d905b9d147be048d7d71feb53ef292bcee2`);
  `dist/index.d.ts`
  `1a222efaa19b32559f98f3431dd4faccaaca251e91d3578c057034e7066c6d0d`
  unchanged; default report hash `d941cd76…` unchanged. Pins updated in
  `test/build-parity.test.ts`, `test/display-uri-hardening-s9.test.ts`,
  `test/cli-equivalence.test.ts` (help 2,982 B) and
  `test/fixtures/build/parity.json`.

## Verification

- S14 targeted Vitest: 25/25 passed (after the deliberate Red correction;
  originally 22 failing + 3 guards).
- S14 browser spec: 7/7 passed on Chromium, 7/7 Firefox and 7/7 WebKit
  (21/21); viewports 320/390/768/1024/1440, 320 px at 200% text zoom,
  static/no-JS, print, plus computed-style checks that the feature name is
  visually distinct (muted color, smaller size, `triageMore` class) from the
  scenario label with and without baseline CSS, in dark mode, print and at
  320 px. No committed S14 screenshots exist; the browser assertions pin the
  computed style distinction across those states.
- Full gate: `npm run check` green — 172 files, 3,860 passed, 63 skipped;
  coverage 96.46% statements / 91.58% branches / 97.33% functions / 97.54%
  lines; typecheck, lint, knip, format check and build green.
- `npm run package:check`: 100 entries, publint/attw green.
- Pre-commit `npm run hygiene`: ok (1,132 tracked files, 868 commits; this
  fixer commit is the next commit).
- `npx openspec validate ci-gate-agent-model --strict`: valid.
- `npm audit`: 0 vulnerabilities.
- Host rows 1–5 (report shell): all five re-run on the built `dist/cli.js`
  with the pinned 0.8.0 host inputs/references; `ROW 1 OK` through `ROW 5 OK`,
  34/34 compared no-baseline outputs byte-identical and baselines passed
  content/count/CSP/HTML checks. Opt-in `--slowest 3` on every host input
  (row 1 story, row 2 `out.json`/`out.ndjson`, row 3 Playwright JSON, row 4
  Surefire directory, row 5 Cucumber-JSON) rendered the English panel
  heading/note/list with the `triageMore` feature class while keeping the
  `--json` summary byte-identical to the no-flag run; no-flag reports had no
  slowest markup. Evidence root `%TEMP%\tolkira-s14-fixer-hosts` (not
  committed); new slowest hashes/sizes in `docs/DROP-IN-VALIDATION.md`.
  Limitations: host suites, Maven and Docker were not re-invoked; no packed
  tarball matrix (S20 runs it); host slowest runs are default English and no
  PDF host row was run (German/visual/print coverage is the fixture browser
  spec).

## Residuals

- Independent review round 1 found STR, UXR and DAR blockers plus residuals;
  this fixer commit addresses them. Re-review is pending; S14 tasks remain
  unticked until reviews complete.
- S24/S25 contract/tasks remain unticked and their implementation and pin
  updates are separate slices; their shared budget paragraphs were synchronized
  in `529e357` and are acknowledged above rather than counted as S14
  implementation.
- Recorded with triggers in `docs/BACKLOG.md`: slowest panel does not follow
  client search/status/tag filters (next report-filter slice, candidate S26, or
  user report); incident row focus target lacks `tabindex` (next incident/
  anchor-focus change); slowest `.triageItem` rows are not print
  `break-inside: avoid` (next print CSS change); German singular slowest note
  (next German copy/pluralisation change); global C0/C1 control escaping in
  `escapeHtml` (next report escaping change).
- Full packed host matrix, release version bump, changelog and final parity
  re-baseline remain S20.
