# S14 implementer evidence

Date: 2026-12-22
Status: complete; final reviews PASS (SCR/CR/SEC/ILA/CMP/PCA initial,
STR/UXR/DAR re-review on `e773bfc`); tasks 14.1/14.2 ticked; no
release/tag/publish.
Meta-issue: #38.

## Commits

- `a694aa7` test(s14): add failing slowest panel tests (#38) (Red record
  [`red-run-s14.md`](red-run-s14.md); 22 failed / 3 guard passed in 25 unit
  tests; Chromium browser Red 6/6 failed before page load; later deliberately
  corrected the `sourceName` Red assertion to the actual contract; after the
  fixer the targeted S14 Vitest suite is 25/25 and the expanded browser spec is
  7/7 per engine).
- `6cae4a5` docs(ci-gate): add S24/S25 incident panel slices (#38) is the parent
  of the S14 implementation and added the S24/S25 contract sections after the
  Red commit.
- `be8ae5c` feat(s14): add slowest scenarios panel (#38) implemented S14 on
  `6cae4a5`, with the S14 clarification (executed, non-skipped rows only; shown
  `{count}`) in the contract and tasks.
- `529e357` chore(ci-gate): fix S24/S25 contract blockers and raise client
  budget (#38) came after `be8ae5c` and synchronized the shared S24/S25/S20
  contract/budget text, including the user-approved client bundle cap raised
  from 16,000 B to 17,000 B (`scripts/build-search.mjs` `MAX_BYTES` and test
  pins); ceilings stay 487,500/416,800 B (compat 18,715/306 B). This evidence
  acknowledges the shared contract/budget sync rather than claiming the
  S24/S25 contract stayed untouched.
- `e773bfc` fix(s14): resolve round-1 review blockers (#38) — the review fixer
  (not the implementer of record) removes the unspecced
  `ReportScenario.sourceName` workaround and corrects the mistaken Red
  assertion to the actual contract (`red-run-s14.md` deliberate Red
  correction); uses the always-available muted `triageMore` class for the
  feature name so it is distinct without baseline CSS; precomputes display-URI
  sort keys and derives rows/anchors from ordered features without the
  `scenarioId(0, index)` fallback; names non-skipped rows in `--slowest` help;
  normalizes dash-prefixed `--slowest` values before `parseArgs`; completes the
  docs/evidence/residuals and re-runs parity, gate, browser and host rows.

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
  tasks sections. Shared S24/S25/S20 contract and budget text was later
  synchronized in `529e357` (client bundle cap raised to 17,000 B; ceilings
  487,500/416,800 B, compat 18,715/306 B); this evidence records the current
  final sizes and market wording. `oxfmt` adjusted import formatting in
  `src/index.ts` and `src/run.ts`; the help byte pin now holds 2,982 B for the
  non-skipped help wording.

## Budget decision and measured bundles

- 2026-12-22 user-approved 0.9.0 ceilings: `dist/cli.js` 487,500 B,
  `dist/index.js` 416,800 B; compat unchanged 18,715/306 B;
  `preChangeBytes` stay 423,054/370,611 B; S20 re-baselines final 0.9.0 sizes.
- Client bundle cap: user-approved 2026-12-22 raise from 16,000 B to 17,000 B
  (`scripts/build-search.mjs` `MAX_BYTES` and deliberate `< 17_000` pins) for
  S14/S24/S25; S14 adds no client script (`CLIENT_SCRIPT` remains 15,812 B).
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
- Pre-commit `npm run hygiene` at fixer `e773bfc`: ok (1,132 tracked files,
  868 commits; `e773bfc` was then the next commit). Pre-commit
  `npm run hygiene` at this final docs commit (after `2beeba1`): ok (1,132
  tracked files, 870 commits; this docs commit is the next commit).
- `npx openspec validate ci-gate-agent-model --strict`: valid.
  `npm run format:check`: clean (334 files).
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

## Reviews

- Final review set PASS on 2026-12-22: SCR, CR, SEC, ILA, CMP and PCA passed
  the initial review; STR, UXR and DAR found round-1 blockers that fixer
  `e773bfc` resolved and their re-review PASSed on `e773bfc`.

## CI evidence (observed 2026-12-22)

- Fixer `e773bfc`: CodeQL run `51133581210` success; Scorecard run
  `51133581276` success; CI run `51133581205` completed as cancelled — the
  workflow concurrency group (`ci-${{ github.ref }}`, `cancel-in-progress:
  true`) cancelled it when the following S24/S25 docs commit `2beeba1` was
  pushed. Before cancellation hygiene, check (22), check (24), check (26) and
  workflows were success; check-windows, package, e2e and e2e-macos were
  cancelled.
- Following S24/S25 docs commit `2beeba1`: CodeQL run `51134172475` success;
  Scorecard run `51134172370` success; CI run `51134172467` was still running
  at observation (hygiene, check-windows, check 22/24/26, workflows and package
  success; e2e in progress; e2e-macos queued). CI for this final docs commit
  triggers on push; if still pending, the coordinator records the post-docs
  run. No pending or unobserved run is claimed as passing.

## Residuals

- Review round-1 STR, UXR and DAR blockers were fixed in `e773bfc`; re-review
  PASSed on `e773bfc` and S14 tasks 14.1/14.2 are ticked. Remaining follow-ups
  below are non-blocking and recorded with triggers; no release/tag/publish was
  performed.
- S24/S25 contract/tasks remain unticked and their implementation and pin
  updates are separate slices; `6cae4a5` (parent of `be8ae5c`), `529e357`
  (client cap sync) and later docs-only `2beeba1` touch shared contract/budget
  text and are acknowledged above rather than counted as S14 implementation.
- Recorded with triggers in `docs/BACKLOG.md`: slowest panel does not follow
  client search/status/tag filters (next report-filter slice, candidate S26, or
  user report); incident row focus target lacks `tabindex` (next
  incident/anchor-focus or keyboard-report change); slowest `.triageItem` rows
  are not print `break-inside: avoid` (next print CSS change); German singular
  slowest note (next German copy/pluralisation change); global C0/C1 control
  escaping in `escapeHtml` (next report escaping change).
- Full packed host matrix, release version bump, changelog and final parity
  re-baseline remain S20.
