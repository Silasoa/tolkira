# TDD-Red record — S14 Slowest scenarios opt-in panel

Date: 2026-12-22
Scope: task 14.1 of `ci-gate-agent-model` (meta-issue #38).

No production code, docs, CLI help, existing test assertion or generated artifact
was changed in this Red slice. The new tests are written against the approved
S14 spec/design contract; items that need a deliberate decision are listed under
notes and ambiguities.

## Test-side files changed

New test/fixture files:

- `test/fixtures/legacy/slowest-s14.json` — synthetic legacy JSON fixture (not a
  producer capture) with nanosecond step durations: 50 ms rows across two URIs
  (`features/alpha.feature` and `features/beta.feature`), two 40 ms rows in one
  URI (`charlie forty` before `delta forty`), 30 ms, 10 ms, 2 ms and 0 ms rows,
  one zero-step unexecuted row, one 90 ms skipped row, and one hostile
  HTML/bidi feature/scenario pair. It contains no local path, secret or personal
  data.
- `test/fixtures/legacy/PROVENANCE.md` — documents the new synthetic fixture.
- `test/slowest-s14.test.ts` — 15 API/validation/type/panel/catalog/asset tests:
  API `slowest` boundaries 1 and 50, summary invariance, invalid-value rejection
  before input read, option type placement (`ReportFileOptions`,
  `GenerateReportOptions`; absent from `RenderReportOptions`,
  `BaselineRenderOptions`, `SummaryOptions`), stream/renderHtml/compat/
  summarizeReport ignore behavior, ordering/ties/cap, unexecuted/skipped/empty
  omission, shown-row note count, panel placement after incident/baseline and
  before triage, rank/feature/label/status/duration/source/anchor fields,
  outline label/example coordinates, German localization and verbatim test data,
  hostile HTML/bidi escaping, static report, no-flag report hash/CSS identity,
  conditional CSS/no-client-script/asset-size guards, and exact en/de catalog
  copy.
- `test/slowest-cli-s14.test.ts` — 5 CLI tests: boundaries/equals form/plan
  property absent when omitted, invalid and missing values exit 2 before
  reads/writes, `--out`/`--pdf` requirement against every summary-only surface,
  help/version precedence and `--capabilities` rejection, and default CLI report
  bytes versus `--slowest 3` (including unchanged `--json` stdout summary).
- `test/slowest-docs-s14.test.ts` — 5 help/docs pin tests for `--slowest` range
  and targets in `--help`, the CLI/API boundaries in `AGENT-INTERFACE.md`, the
  new catalog keys/copy in `I18N.md`, the server-rendered panel in
  `ARCHITECTURE.md` and the option limits in `LIMITATIONS.md`.
- `test/e2e/slowest.spec.ts` — 6 browser acceptance tests: top-three rows with
  rank/fields/anchors, full-report eligible rows/note/escaping, German labels at
  320 px and 200% text zoom plus viewport overflow checks, no-JS and static
  report, print media readability, and no-flag/no-eligible-scenario omission.

## Commands and results

Targeted Red run (Windows host, Node v26.15.1):

```text
npx vitest run test/slowest-s14.test.ts \
  test/slowest-cli-s14.test.ts \
  test/slowest-docs-s14.test.ts \
  --reporter=json --outputFile=.tmp/s14-red.json
```

Result: 3 files, 25 tests: **22 failed**, 3 passed (guards), 0 skipped.

| File | Failed | Passed | Total |
| --- | ---: | ---: | ---: |
| `test/slowest-s14.test.ts` | 12 | 3 | 15 |
| `test/slowest-cli-s14.test.ts` | 5 | 0 | 5 |
| `test/slowest-docs-s14.test.ts` | 5 | 0 | 5 |

Targeted browser Red run (Chromium; full Firefox/WebKit gate runs after
implementation):

```text
npx playwright test test/e2e/slowest.spec.ts --project=chromium --reporter=json
```

Result: 6 tests, **6 failed** in `beforeAll` (`writeReport` calls exit with
code 2 because `--slowest` is an unknown option). No browser page was reached.

Existing regression guard run (unmodified, all passing on this host):

```text
npx vitest run test/i18n-catalog.test.ts test/client-bundle.test.ts \
  test/styles.test.ts test/render-baseline-filter.test.ts \
  test/render-characterization.test.ts test/render-golden.test.ts \
  test/stream.test.ts test/summary.test.ts test/cli-plan.test.ts \
  test/cli-plan-options.test.ts test/render-locale.test.ts \
  test/render-baseline-lists.test.ts test/build-parity.test.ts --reporter=dot
# 13 files, 281 passed
```

The default `happy.json` report hash
`d941cd76accfc56927ecc68d4c548d2c4fdebcc9b5f80b72070246a7868b3701` is unchanged.
No existing pin, fixture, golden or characterization file was edited.

Other checks on this Red tree:

- `npx tsc --noEmit` — clean (boundary casts keep the Red tree typechecking;
  `@ts-expect-error` guards on `SummaryOptions`, `RenderReportOptions` and
  `CucumberHtmlStream` are used and stay valid while `slowest` is absent).
- `npx oxlint --type-aware --max-warnings=0` on the four new test files — clean.
- `npx oxfmt --check` on the new test/fixture files — clean.
- `npm run hygiene` — run after staging this Red commit.

## Failing tests (expected vs actual)

### CLI — `test/slowest-cli-s14.test.ts` (5 failed, 0 passed)

Expected: `--slowest <n>` parses strict integers 1–50 into an optional `CliPlan`
property (absent when the flag is absent), validates before reads/writes, needs
`--out` or `--pdf`, keeps help/version precedence and the `--capabilities`
combination rule, leaves default CLI report bytes equal to 0.8.0, and adds only
the report panel.

Actual: every valid use fails with `Unknown option '--slowest'` (exit 2 with
usage). Help with the flag exits 2 instead of 0.

- `maps boundaries 1 and 50 to the plan, accepts the equals form and stays absent by default` — `planCli` returns `Unknown option '--slowest'` instead of a plan.
- `rejects invalid values and a missing value before reads or writes` — fails because the current error is `Unknown option '--slowest'` (no value/range validation); the test requires a value error naming `--slowest` and its 1–50 range, not an unknown-option error.
- `requires --out or --pdf and rejects summary-only surfaces before reads` — current error does not contain the required `--slowest ... requires ... --out ... --pdf` message.
- `keeps help and version precedence and rejects the flag with --capabilities` — `--help --slowest nonsense` exits 2 (expected 0 with a `--slowest` help line).
- `keeps default CLI report bytes unchanged and adds only the report panel with --slowest` — `--slowest 3` is rejected, so no report is written.

### Docs/help — `test/slowest-docs-s14.test.ts` (5 failed, 0 passed)

Expected: `--help` lists `--slowest <n>` with 1–50 and `--out`/`--pdf`;
`AGENT-INTERFACE.md` documents the option/API boundaries and exclusions;
`I18N.md` documents the three slowest catalog keys and exact copy;
`ARCHITECTURE.md` describes the server-rendered panel; `LIMITATIONS.md` records
the option limits.

Actual: help has no `--slowest` line and none of the four docs contains the
slowest option/keys/panel contract yet.

- `lists --slowest with range and report targets in --help` — no help line.
- `documents the CLI option, API option surfaces and exclusions in AGENT-INTERFACE.md` — `--slowest` absent.
- `documents the slowest catalog keys and copy in I18N.md` — no slowest content.
- `documents the server-rendered slowest panel in ARCHITECTURE.md` — no slowest content.
- `documents the slowest option limits in LIMITATIONS.md` — `--slowest` absent.

### API/panel/assets/catalog — `test/slowest-s14.test.ts` (12 failed, 3 passed)

Expected: API option accepted only on file report APIs and validated before
reads; panel rendered with the exact ordering, cap, excluded rows, shown-row
note count, placement, fields, anchors, outline labels, German copy, escaping,
static behavior, no-flag byte identity and conditional CSS/no-script limits.

Actual: `slowest` is ignored by file APIs (HTML equals plain, broken input is
read), no `ReportFileOptions`/`GenerateReportOptions` declaration exists, and no
panel or catalog keys are rendered.

- `accepts slowest 1 and 50 on generateReport/renderReport without changing the summary` — generated HTML equals plain HTML; no panel.
- `rejects invalid slowest values on file APIs before reading the input` — broken input is read (`Invalid JSON ...`) instead of rejecting with a `slowest` error.
- `declares slowest only on the file report options and keeps it off summary and stream types` — `ReportFileOptions` block is absent/empty.
- `orders by duration descending with URI then name tie-breaks and caps to n` — `Top 1 by scenario duration.` absent.
- `excludes unexecuted and skipped rows and omits the panel without eligible scenarios` — `Top 8 by scenario duration.` absent.
- `reports shown rows in the note when fewer scenarios executed than requested` — `Top 2 by scenario duration.` absent.
- `sits after the incident and baseline panels and before triage` — slowest panel marker absent (`-1` after baseline).
- `includes outline labels and example coordinates in panel rows` — `These are passing #1.1` absent.
- `localizes heading, note, list label and statuses in German while keeping test data verbatim` — English report lacks `Slowest scenarios` and German catalog labels.
- `escapes hostile names inertly, strips bidi marks and renders them as text` — panel list absent.
- `keeps the panel in static reports with no scripts or toolbar controls` — panel absent.
- `ships the required English and German slowest keys with descriptions and parity` — `en['report.slowestHeading']` is `undefined`.

Passing guards (3):

- `ignores slowest on summarizeReport, renderHtml, the stream and the compat shim` — valid `slowest: 3` (and invalid `'bad'` on internal/stream paths) leaves summary/HTML unchanged; compat already warns that the unknown `slowest` option is ignored and writes identical bytes.
- `keeps no-flag report bytes equal to 0.8.0 and emits no slowest markup or CSS` — plain `slowest-s14.json` report SHA-256 is `2950381f7b0ae6a9108f7f54fc15708e1bf8f1eb0fab1020506f1843a226f2ca` (87,936 B); undefined `slowest` equals absent; `generateReport` HTML equals it; style block equals `REPORT_CSS`.
- `adds no client script and pins conditional CSS asset-size evidence` — client script/CSS hash pins, equal JS script arrays with the flag, no extra script in static mode, and an appended conditional CSS delta at or below `SLOWEST_CSS_CEILING` (currently zero because no panel is emitted).

## Asset/CSS-size baseline evidence

Measured on the pre-S14 tree (dist parity matched `HEAD` and the `happy.json`
report hash):

- Default new-fixture report/CLI output: 87,936 B, SHA-256
  `2950381f7b0ae6a9108f7f54fc15708e1bf8f1eb0fab1020506f1843a226f2ca`.
- `CLIENT_SCRIPT`: 15,812 B, SHA-256
  `3dbc7eba926ebb4201d1953ad050be8afa6ca9f50ee3eec8377411ee3020e75b`
  (unchanged 16,000 B budget).
- `REPORT_CSS`: 45,310 B, SHA-256
  `576d69fcac62a669bdacefddca8ac6dec974098d907a7d04254b8429e411cea0`.
- `BASELINE_CSS`: 1,350 B, SHA-256
  `adb8640706d16395ca56e66faf561ca3e706e51176051cc88c703753568062d1`
  (unchanged 6,000 B ceiling).
- `BASELINE_SCRIPT`: 3,133 B, SHA-256
  `d61082e09aa2a49c19b6eedc9b3e0d61666901331c468b5038e777aab5359b18`.
- Build bundle baselines: `dist/cli.js` 481,455 B (ceiling 481,500 B, headroom
  45 B), `dist/index.js` 410,986 B (ceiling 411,000 B, headroom 14 B), compat
  ESM 18,696 B (ceiling 18,715 B) / CJS 300 B (ceiling 306 B).

Red test expectation: without the flag the style block stays exactly
`REPORT_CSS` and the JS script list stays exactly as before; with the flag the
style block must start with `REPORT_CSS` and any appended conditional CSS must
be at most **4,000 B** (`SLOWEST_CSS_CEILING`). Reusing existing panel/list CSS
gives a 0 B delta. No new client script is allowed. The implementation must not
change `REPORT_CSS`/`CLIENT_SCRIPT` hashes or the default report hash; the
existing `happy.json` report hash and all ordinary pins stay unchanged.

## Planned implementer touchpoints

- `src/options.ts` — add exported
  `ReportFileOptions extends BaselineRenderOptions { slowest?: number }`; keep
  `slowest` off `RenderReportOptions`, `BaselineRenderOptions` and
  `SummaryOptions`. Add internal `RenderOptions.slowest` in
  `src/render/types.ts` only as needed for file renders.
- `src/index.ts` — export `ReportFileOptions`; type `renderReport` with
  `ReportFileOptions`; validate `slowest` on `generateReport` and `renderReport`
  before input resolution with a clear error naming `slowest` and range 1–50;
  keep `summarizeReport` without the option (valid value ignored, summary
  unchanged). `renderHtml`/stream/compat ignore an unknown `slowest` key.
- `src/run.ts` — add `slowest?: number` to `GenerateReportOptions` (explicit or
  via `ReportFileOptions`) and thread it to both chunked and buffered renders;
  summary stays identical without/with `slowest`.
- `src/cli/args.ts`, `src/cli/plan.ts`, `src/cli/execute.ts` — add `--slowest`
  string option; validate strict `^[1-9]\d*$` and 1–50 before reads/writes
  (empty, missing, leading zero, sign, fraction, exponent, spaces, non-numeric
  exit 2 naming `--slowest` and the range); require `--out` or `--pdf` with a
  message naming both; keep `plan.slowest` absent when flag absent; pass the
  number to `generateOptions`. `--capabilities` stays rejected with any other
  option; `--help`/`--version` precedence stays.
- `src/cli.ts` — add the `--slowest <n>` help line naming 1–50 and `--out`/
  `--pdf`.
- `src/render/report.ts` (and a new helper/module if preferred) — render the
  server-rendered section in the Report view after the incident and baseline
  panels and before triage, only when `slowest` is set and at least one executed,
  non-skipped scenario exists. Sort by `durationMs` descending, ties by summary
  URI then name; cap to `n`; show visible rank, feature, scenario label (reuse
  `scenarioLabel`, including outline examples label/coordinate), status
  (localized), duration (`t.duration`), source (`scenarioSourceLabel`, display
  URI + line) and links to the existing `#scenario-<feature>-<scenario>` anchor
  ids. Escape via `escapeHtml`; strip bidi; no unexecuted/skipped rows.
- `src/render/chunks.ts` — emit conditional slowest CSS only if a dedicated
  stylesheet is added (append after `REPORT_CSS`; keep no-flag style exactly
  `REPORT_CSS`; no new script, static has no scripts). Reusing existing CSS is
  preferred and keeps the delta at 0 B.
- `src/render/format.ts` / existing helpers — reuse `scenarioLabel`,
  `scenarioSourceLabel`, `durationLabel`, `statusLabel`, `statusClass`; the
  note uses `report.slowestNote` with `{count}` = rows actually shown
  (`min(n, eligible)`), heading `report.slowestHeading`, list accessible label
  `report.slowestList`.
- `src/i18n/locales/en.json`, `src/i18n/locales/de.json` — add sorted keys with
  exact copy and English descriptions; run `npm run assets` to regenerate
  `src/i18n/catalogs.ts` (never hand-edit it).
- `docs/AGENT-INTERFACE.md`, `docs/I18N.md`, `docs/ARCHITECTURE.md`,
  `docs/LIMITATIONS.md` — document CLI/API surfaces and exclusions, catalog
  copy, server-rendered panel and limits (pins in
  `test/slowest-docs-s14.test.ts`).
- Build/package pins: adding exported `ReportFileOptions`, catalog keys and
  declarations will intentionally move `dist/options.d.ts`, `dist/index.d.ts`,
  `dist/i18n/catalogs.d.ts`, declaration hashes/manifest and likely the
  `dist/cli.js`/`dist/index.js` bundle budgets. Measured headroom is only 45 B
  (CLI) and 14 B (index): run the PCA checkpoint, trim or obtain an explicit
  approved ceiling update per design, then deliberately re-pin build parity in
  14.2. Do not change the default report hash `d941cd76…` or the new fixture
  plain hash `2950381f…`.
- E2E/browser gate and host rows 1–5 (or approved exception) remain for 14.2;
  this Red run only ran Chromium.

## Deliberate Red correction (review round 1, 2026-12-22)

The Red test `reports shown rows in the note when fewer scenarios executed than
requested` (`test/slowest-s14.test.ts`) expected `Failing scenario` and `Second
scenario` from `second.ndjson`, which required an unspecced
`ReportScenario.sourceName` workaround (Gherkin AST node name prefixed to the
pickle label). The approved contract defines the scenario label as the scenario
name; both pickles in `second.ndjson` are named `Second scenario`, and the
Gherkin AST node name is not part of the scenario label. This Red assertion was
therefore corrected deliberately (not weakened): the test now asserts the `Top
2` note, two rows, `Second scenario` on both rows, duration-descending order
(`Failed` 10 ms then `Passed` 1.9 ms), distinct `#scenario-0-0`/`#scenario-0-1`
anchor targets with the existing `data-scenario-name`/`data-uri` attributes, and
that the non-label Gherkin names (`Failing scenario`, `Attach a screenshot`) do
not appear. `sourceName` was removed from `src/report/model.ts`,
`src/render/report.ts` and the test; no other Red assertion was changed or
removed.

## Notes and ambiguities

- **Skipped-status rows:** spec/design say the panel lists "executed scenarios"
  and excludes "unexecuted rows"; the summary model sets `executed: true` for a
  skipped step result. The coordinator's Red instruction explicitly says
  skipped/unexecuted rows are excluded. Tests therefore expect skipped-status
  rows excluded (the 90 ms `skipped slow` fixture row is absent; the skipped-only
  fixture omits the panel). If the intended contract is the summary `executed`
  flag only (include skipped-status rows), resolve this before 14.2 and adjust
  the Red assertions deliberately; otherwise filter `status !== 'skipped'` in
  addition to `executed`.
- **Panel DOM shape:** spec/design do not pin class names or ids. Tests expect a
  semantic `<section>` containing a localized `<h2>`–`<h4>` heading, a
  `<ol>`/`<ul aria-label="...">` list with `<li>` rows, visible rank at the start
  of each row, and at least one `<a href="#scenario-X-Y">` targeting the existing
  scenario row (`data-scenario`, matching `data-uri`/`data-scenario-name`).
  Class names and rank punctuation remain free. Notes/rows use exact localized
  catalog text.
- **Option type name:** design requires exported `ReportFileOptions` for
  `renderReport`; `GenerateReportOptions` may either declare `slowest?: number`
  or extend `ReportFileOptions` (test accepts both). If implementation chooses a
  different exported name, update the source/type test deliberately rather than
  weakening the exclusion guards.
- **Conditional CSS cap:** the 4,000 B conditional delta ceiling is a Red-selected
  measurable cap (design asks for measured conditional asset evidence and allows
  reusing existing panel/list styles). Reusing existing CSS gives a zero delta;
  adding a separate slowest CSS block must stay within that cap and after
  `REPORT_CSS`.
- **Error wording:** tests require exit 2 / rejection, the option name, the
  `--out`/`--pdf` requirement where applicable, and a 1–50 range for invalid
  values; exact prose beyond those tokens is not pinned. API errors must name
  `slowest` and reject before reading inputs.
- **PDF/print coverage:** Red unit/CLI tests verify `--pdf` plan acceptance and
  that the option reaches the report render path; the browser print test covers
  print CSS. Actual PDF generation/host rows are left to 14.2/gate.
- **Bundle budget risk:** current ceilings are effectively exhausted (45 B / 14 B
  headroom). This is recorded as a 14.2 gate decision, not changed in Red.
