# S14 implementer evidence

Date: 2026-12-22
Status: implementation integrated and verified; independent reviews pending (not a final PASS).
Meta-issue: #38.

## What was implemented

- CLI `--slowest <n>`: strict `^[1-9]\d*$`, 1–50, requires `--out` or
  `--pdf`, rejects missing/invalid/negative-zero parse failures before
  reads/writes, absent from `CliPlan` when unused, wired into execute options,
  help line naming range and report targets.
- API: exported `ReportFileOptions` with `slowest?: number`; `renderReport`
  and `generateReport` (`GenerateReportOptions` extends `ReportFileOptions`)
  validate before input resolution; `summarizeReport`, `renderHtml`,
  `CucumberHtmlStream` and the compat shim ignore `slowest`; no-flag report
  bytes unchanged; default report hashes untouched.
- Server-rendered Slowest section after incident/baseline and before triage,
  only when the option is set and eligible rows exist; duration descending,
  tie-break display URI then name, cap `n`; rank/feature/scenario label/
  localized status/duration/source; links to existing `#scenario-X-Y` anchors;
  executed, non-skipped rows only; escaped text (bidi stripped via escapeHtml);
  no new client script or CSS (reuses existing triage/list styles; 0 B
  conditional delta); static/print/no-JS/320 px/200% text verified in
  Chromium, Firefox and WebKit.
- Catalog keys `report.slowestHeading`, `report.slowestNote`,
  `report.slowestList` in en/de with exact copy/descriptions; assets rebuilt.
- Docs updated: `docs/AGENT-INTERFACE.md`, `docs/I18N.md`,
  `docs/ARCHITECTURE.md`, `docs/LIMITATIONS.md`.
- Contract clarification: eligible rows are executed, non-skipped scenarios;
  `{count}` is shown rows; the panel is omitted when no eligible row exists.
- Ambiguity note: existing `second.ndjson` has a non-outline failing pickle
  named `Second scenario` whose Gherkin scenario name is `Failing scenario`.
  The Red test expects both strings. The panel now shows
  `<Gherkin sourceName> · <scenarioLabel>` only when a non-outline Gherkin
  name differs from the pickle name (`ReportScenario.sourceName`, report-only).
- Integration note: candidate patch applied cleanly on `6cae4a5` with no
  conflicts; the S24/S25 contract sections added after `a694aa7` were
  preserved, and the S14 clarification was merged into the S14 spec/design/
  tasks sections. `oxfmt` adjusted import formatting in `src/index.ts` and
  `src/run.ts`; the help byte pin was updated for the new help line.

## Budget decision and measured bundles

- 2026-12-22 user-approved 0.9.0 ceilings: `dist/cli.js` 487,500 B,
  `dist/index.js` 416,800 B; compat unchanged 18,715/306 B;
  `preChangeBytes` stay 423,054/370,611 B; S20 re-baselines final 0.9.0 sizes.
- S14 candidate need measured before the raise: 484,868 B (`cli`) and
  413,617 B (`index`).
- Final measured bundles (after `npm run package:check` build):

| Bundle | Measured | Ceiling | Headroom |
| --- | ---: | ---: | ---: |
| `dist/cli.js` | 484,868 B | 487,500 B | 2,632 B |
| `dist/index.js` | 413,617 B | 416,800 B | 3,183 B |
| `dist/compat/cucumber-html-reporter.js` | 18,696 B | 18,715 B | 19 B |
| `dist/compat/cucumber-html-reporter.cjs` | 300 B | 306 B | 6 B |

- Public-safe fresh market check on 2026-12-22: no peer has a feature list
  equal to or a superset of Tolkira's; Tolkira remains the smallest
  feature-rich single-file offline report on the tested shared fixtures
  (qualified tested-fixtures claim, not an unqualified equal-feature claim;
  the bundle ceiling is an engineering budget, not a market-relative
  requirement).
- Parity fixture regenerated with `parity:update -- --baseline="0.8.0 release
  tree at 4248020 with version literal 0.8.0"`: 74 declarations, 81 dist
  entries, 100 tarball entries; declaration manifest
  `046474923e66040b1666afe040b1dc13c4fe689ef1fe50e6f48ba7edf3208a24`;
  `dist/index.d.ts`
  `1a222efaa19b32559f98f3431dd4faccaaca251e91d3578c057034e7066c6d0d`;
  default report hash `d941cd76…` unchanged. Pins updated in
  `test/build-parity.test.ts`, `test/display-uri-hardening-s9.test.ts`,
  `test/report-surfaces.test.ts` and `test/cli-equivalence.test.ts`.

## Verification

- S14 targeted Vitest: 25/25 passed (22 formerly failing + 3 guards).
- S14 browser spec: 6/6 passed on Chromium, 6/6 Firefox and 6/6 WebKit
  (18/18); viewports 320/390/768/1024/1440, 320 px at 200% text zoom,
  static/no-JS, print.
- Full gate: `npm run check` green — 172 files, 3,860 passed, 63 skipped;
  coverage 96.47% statements / 91.59% branches / 97.32% functions / 97.54%
  lines; typecheck, lint, knip, format check and build green.
- `npm run package:check`: 100 entries, publint/attw green.
- `npm run hygiene`: ok (1,131 tracked files, 866 commits).
- `npx openspec validate ci-gate-agent-model --strict`: valid.
- `npm audit`: 0 vulnerabilities.
- Host rows 1–5 (report shell): all five re-run on the built `dist/cli.js`
  with the pinned 0.8.0 host inputs/references; `ROW 1 OK` through `ROW 5 OK`,
  all compared no-baseline outputs byte-identical and baselines passed
  content/count/CSP/HTML checks. Opt-in `--slowest 3` on every host input
  (row 1 story, row 2 `out.json`/`out.ndjson`, row 3 Playwright JSON, row 4
  Surefire directory, row 5 Cucumber-JSON) rendered the panel heading,
  shown-row note and list while keeping the `--json` summary byte-identical
  to the no-flag run; no-flag reports had no slowest markup. Evidence root
  `%TEMP%\tolkira-s14-hosts` (not committed). Host suites, Maven and Docker
  were not re-invoked; no packed tarball matrix (S20 runs it).

## Residuals

- Independent review set (SCR, CR, DAR, STR, SEC, UXR, ILA, CMP, PCA) is
  pending; S14 tasks remain unticked until reviews complete.
- S24/S25 contract/tasks remain untouched and unticked; their implementation
  and pin updates are separate slices.
- Full packed host matrix, release version bump, changelog and final parity
  re-baseline remain S20.
