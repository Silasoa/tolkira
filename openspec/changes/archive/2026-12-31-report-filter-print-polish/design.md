# Design

## Context

Issue #42 (`fix: tighten report filter and print polish follow-ups`) carries
three bounded report polish items recorded in `docs/BACKLOG.md`: B-070
(long tag `<select>` clipping at 320 px/200 % text), slowest-row print page
breaks, and small label/unit/English-singular wording fixes. `main` at
`v0.9.2` (`0883aae`) is historical context; the pre-change baseline is the tree
measured at implementation start after `incident-panel-density` (#43). The next
release is 0.10.0. This change is spec-only until maintainer approval and
PIR/DXR review. Sequence: this is last in the agreed 0.10.0 order:
`ci-browser-matrix` (#46) -> `container-install-smoke` (#45) ->
`seam-template-doc-wording` (docs-only, independent, any time) ->
`email-metadata` -> `opt-in-path-redaction` -> `strip-ansi-cr-fast-path` ->
`incident-panel-density` (#43) -> `report-filter-print-polish` (#42, this
change). Never run parity/report-pin-changing changes concurrently. Measure
report/CSS/client/declaration/parity baselines on that post-#43 pre-change
tree; 0.9.2 values are historical/indicative only.

Relevant ADRs: ADR 0001 (hybrid report engine — Tolkira owns adapters and
shell), ADR 0002 (single ESM package, Node 22+), ADR 0004 (normalize input to
Cucumber Messages; one renderer), ADR 0005 (server-rendered shell with
progressive-enhancement client), ADR 0006 (inline attachments; offline/CSP
invariants) and ADR 0007 (optional PDF engine). None of these decisions
changes; no custom Gherkin renderer or old-reporter template fork is involved.

## Data flow

The input-to-output pipeline is unchanged:

```
input files
  -> input loader/adapters -> sanitized Cucumber Messages envelopes
  -> buildReportModel + summary (src/report, src/summary)
  -> render chunks (src/render/chunks.ts): shell head/CSP, Report/Details/Trends
     views, inline JSON client messages, exact inline CLIENT_SCRIPT/BASELINE_SCRIPT/PRINT_SCRIPT
  -> optional PDF (same HTML + print stylesheet), email, JSON/CI/history/manifest
  -> one self-contained HTML file
```

All changes stay inside the report renderer, its CSS source, the client script
source and the en/de catalog sources plus tests/docs/pins; the JSON summary,
input adapters, CLI plan/execute, email, history, manifest, capabilities, help
and version paths are untouched.

## Goals / Non-Goals

**Goals:**

- Keep the native tag `<select>`, its option values and `?tag=` state; expose
  the full active tag in `title` and make no horizontal page overflow at
  320 px/200 % text while keeping keyboard/accessibility behavior.
- Keep each slowest row whole in print/PDF (`break-inside: avoid`) using a
  slowest-scoped class; leave screen layout and ordinary triage rows unchanged.
- Apply the bounded copy/unit/plural cleanup: matrix hint reported-results
  wording; count/status labels joined with NBSP; report size labels use binary
  `MiB`; English `triage.lead`/`format.passedOfAttempted` plural agreement;
  German values unchanged except the shared matrix hint copy and MiB unit.
- Keep `CLIENT_SCRIPT` under 17,500 B without raising any cap, and re-pin only
  the intentionally changed report bytes/pins while declarations and machine
  outputs stay byte-identical.

**Non-Goals:**

- No issue #43 incident-panel layout/attachment redesign.
- No new filter model, no multi-select tags, no custom dropdown/listbox, no
  new `client.*` key, no `schemaVersion`/summary field or count change.
- No CLI `MB` wording rename (`--max-size`, early warning, 50/100 MB caps,
  logo 2 MB message, PDF warning) and no unit/format change outside the report
  shell size labels.
- No new locale/RTL/switcher, dependency, script file, fixture, refactor or
  broad cleanup.
- No cap change: `CLIENT_SCRIPT < 17,500 B`, `BASELINE_SCRIPT <= 6,000 B`,
  `BASELINE_CSS <= 6,000 B` stay as in 0.9.2.

## Decisions

### D1 — Tag filter: native `<select>` + client-synced `title`

- **Seam:** `src/render/report.ts` `toolbar()` keeps the existing
  `<label class="tagFilter"><span>Tag label</span><select data-tag-filter>...
  options</select></label>` server markup. No server attribute is added; no
  tag-filter CSS change is needed because `.tagFilter select` already has
  `max-width: 100%; min-width: 0` and the label supplies the accessible name.
- **Behavior:** `src/render/report-client.ts` updates the control's `title`
  property on every filter-state sync. The single existing sync point is
  `syncUrl()`, called after URL restore, tag `change`, search/status/preset
  updates and clear/reset paths (including the baseline change-select dispatch
  path); set `tagFilter.title = state.tag` before the `history.replaceState`
  call so a restricted `replaceState` cannot skip the title. The title is the
  full raw tag while active and empty when the placeholder/clear state is
  selected. The selected option value, `?tag=` URL state and option set remain
  unchanged; the native select keeps its label-based accessible name and
  selected-option accessible value.
- **Budget:** the title assignment costs ~19 minified bytes. The same
  tag-filter state path is compacted behavior-identically to stay under the
  unchanged 17,500 B cap: collect known tags with spread
  (`[...tagFilter.options].map(...)`), chain the restore assignment
  (`state.tag = tagFilter.value = parsed.tag`) and inline `serializeUrlState`
  into the `history.replaceState?.` argument. Measure against the measured
  pre-change client size at implementation time (expected unchanged 17,492 B
  after #43 because #43 keeps client length unchanged; verify; 2 B below that
  baseline expected ~17,490 B; strict cap `< 17,500 B`); the final measured
  size and hash replace `CLIENT_SCRIPT_SHA256` and
  `test/helpers/asset-pins.ts`. Do not raise the cap.
- **Why not CSS wrapping/custom control:** native `<select>` clips its closed
  label in Firefox (and clips in Chromium/WebKit without a cross-engine wrap
  guarantee); a custom dropdown changes the filter model/accessibility and a
  horizontal scroll container still leaves the active tag off-screen.
- **Tests:** unit render tests keep option-set/URL-state assertions; a new
  e2e test on the long-tag fixture selects the long tag, checks no page
  overflow, select within viewport, value/title equal the full tag, URL
  `?tag=` preserved, title update on change and clear, direct `?tag=` restore,
  and label/accessible keyboard use across engines.

### D2 — Slowest row print integrity

- **Seam:** `src/render/report.ts` `renderSlowestPanel()` renders
  `<li class="triageItem slowestItem">`. `src/render/report.css` adds
  `.slowestItem` to the existing `@media print` `break-inside: avoid` selector
  list (`.scenario, .legendRow, .featureTable tr, .trendsTable tr, summary,
  .step, .earlierAttempts, .slowestItem`). No screen rule is added for
  `.slowestItem`; ordinary `.triageItem` rows are not added to the print list;
  triage rows remain `break-inside: auto` (default). The slowest panel's
  existing `[hidden]` behavior for filtered states is unchanged.
- **PDF:** `src/pdf.ts` prints the same report HTML with the same print media
  cascade, so the rule applies to `--pdf`; a Chromium PDF smoke with `--slowest`
  confirms the archive renders with the slowest section intact.
- **Bytes:** `REPORT_CSS` grows by `,.slowestItem` (expected +13 B over the
  measured post-#43 pre-change CSS size at implementation time; 0.9.2 baseline
  46,074 B is historical/indicative only; verify) plus, from Slice C, the
  count-container `overflow-wrap` selector addition; measure against the
  measured pre-change baseline and re-pin `REPORT_CSS_SHA256`. The class adds
  12 B per rendered slowest row only in `--slowest` reports; no slowest markup
  is added when the option is absent. Shared CSS revision intentionally changes
  every report's bytes (as with earlier shared-shell CSS revisions).
- **Tests:** unit CSS assertion in `test/render/render-print.test.ts` that the
  print block's avoid list includes `.slowestItem` and not `.triageItem`, and
  no screen `.slowestItem` rule exists; `test/e2e/slowest.spec.ts` print-media
  test asserts computed `breakInside === 'avoid'` for every slowest row and
  `auto` for an ordinary triage row, plus the existing screen/320 px checks.

### D3 — Matrix hint copy and status count label layout

- **Matrix hint:** `src/i18n/locales/en.json` `details.matrixHint` becomes
  `Only scenarios with results. Scroll for all status columns.` (description
  updated); `de.json` becomes
  `Nur Szenarien mit Ergebnissen. Für alle Statusspalten scrollen.` (+4 B per
  locale source). The hint uses the same reported-results vocabulary as
  `report.scenarioWithResults` and the matrix still counts executed scenarios
  including skipped (unchanged semantics).
- **Count/status pairs:** `src/render/format.ts` `attentionCounts()` joins the
  formatted count and lowercased status label with U+00A0 instead of a normal
  space; `countPills()` uses `</b>\u00a0` before the label. This covers feature
  row attention counts (via `report.featureCounts*` placeholders), triage rows,
  source cards and Report/Details count pills. In `src/render/report.css`
  `.triageCounts` already has `overflow-wrap:anywhere`, but `.counts`,
  `.featureCounts` and `.sourceCounts` do not; add `.counts`, `.featureCounts`
  and `.sourceCounts` (grouped with `.triageCounts` or in a grouped rule) to an
  `overflow-wrap:anywhere` rule so NBSP-joined count pairs on those surfaces can
  split inside a long German status word instead of overflowing at 320 px with
  200 % text under Linux DejaVu metrics, while the number stays attached to the
  label's first line (verified with Chromium: `1\u00a0Fehlgeschlagen` at 159 px
  stays on two lines with the break inside the word, never between `1` and
  `F`). Each rendered NBSP replaces one ASCII space and adds 1 UTF-8 byte;
  tests expecting `1 failed` update to the NBSP form where HTML is asserted. No
  catalog key change; shared report CSS changes, so `REPORT_CSS`,
  `REPORT_CSS_SHA256` and default report bytes re-pin.
- **Tests:** unit copy/layout assertions in `test/render/render-triage.test.ts`,
  `render-empty-run.test.ts`, `render-counts.test.ts`,
  `render-feature-matrix.test.ts`, `render-source-strip.test.ts`,
  `render-numbers.test.ts`, `test/render/render-report.test.ts` (update the
  `Executed scenarios only.` assertion at line 214 to the new hint) and a CSS
  assertion for the `overflow-wrap:anywhere` rule covering `.counts`,
  `.featureCounts` and `.sourceCounts`; e2e at 320 px/200 % text verifying
  number and status label share a line, these count containers (feature row,
  triage row, source card, count pill) wrap without horizontal overflow in
  English and German, and no page overflow appears.

### D4 — Binary size unit `MiB`

- **Decision:** keep the existing binary arithmetic (`MIB = 1024 * 1024`,
  threshold `bytes >= MIB`, one decimal via `Intl.NumberFormat`) and change the
  label to `MiB`; decimal `MB` would alter values/threshold/documentation more
  and is rejected. `src/render/format.ts` comment/`sizeLabel` logic otherwise
  unchanged (the `megabytes` local name is interior only; no refactor).
  `src/i18n/locales/en.json` and `de.json` `format.megabytes` become
  `{count} MiB`; English description becomes
  `Mebibyte (binary 1 MiB) size with one decimal; count is already
  locale-formatted`. `format.bytes` stays `{count} bytes` / `{count} Byte`.
- **Scope boundary:** the report shell rows (`details.inputData`,
  attachment size, report HTML size, largest attachments) use `format.megabytes`
  and become MiB; CLI `--max-size`, early input warning, 50/100 MB caps, logo
  2 MB message and PDF 10 MB warning keep their existing `MB` text and tests
  (explicit non-goal so CLI contracts and byte pins stay stable). `docs/I18N.md`
  notes the report MiB unit and the unchanged CLI MB wording.
- **Pins/tests:** `test/render/size-diagnostics.test.ts` report label
  expectations and custom-catalog seam (`MEGABYTES_MESSAGE = '{count} MiB'`),
  `test/render/render-chunks.test.ts` marker regex and
  `test/e2e/size-diagnostics.spec.ts` report row change from MB to MiB; CLI
  warning tests stay MB. `1048576 bytes` renders `1048576 bytes (1.0 MiB)` /
  `1.048.576 Byte (1,0 MiB)`; below 1 MiB remains exact bytes only.

### D5 — English plural agreement

- **Seams (English catalog only; German values stay unchanged):**
  - `triage.lead`:
    `{need} of {total, plural, one {# scenario} other {# scenarios}} {need, plural, one {needs} other {need}} attention.`
    (description updated). Decision table: `(1,1)` -> `1 of 1 scenario needs
    attention.`; `(1,2)` -> `1 of 2 scenarios needs attention.`; `(2,2)` ->
    `2 of 2 scenarios need attention.`; `(2,3)` -> `2 of 3 scenarios need
    attention.`
  - `format.passedOfAttempted`:
    `{passed} of {attempted, plural, one {# attempted scenario} other {# attempted scenarios}} passed`
    (description updated). Decision table: `(0,1)` -> `0 of 1 attempted
    scenario passed`; `(1,1)` -> `1 of 1 attempted scenario passed`; `(1,2)` ->
    `1 of 2 attempted scenarios passed`; `(2,2)` -> `2 of 2 attempted scenarios
    passed`.
  - German values unchanged: `triage.lead` already agrees `total` (noun) and
    `need` (verb); `format.passedOfAttempted` already pluralizes on
    `attempted`. No new placeholders; key sets stay equal.
- **Catalog regeneration:** edit only JSON sources, run `npm run assets` to
  regenerate `src/i18n/catalogs.ts` (never hand-edit), then run
  `npm run i18n:check`. `MessageKey` union and `catalogs.d.ts` stay unchanged.
  `client.*` key count stays 21 (no client string change).
- **Tests:** update existing singular assertions (`render-empty-run`,
  `render-triage`, `featureless-messages-s8`, e2e `empty-runs`) and add the
  boundary tables in unit tests for both messages in en/de.

### D6 — Byte scope, parity and re-pin rules

Expected deltas (measure against the measured pre-change baseline at
implementation time after #43; verify, never force estimates; 0.9.2 values are
historical/indicative only):

| Source of change | Scope | Expected delta |
| --- | --- | --- |
| Shared print rule `.slowestItem` in `REPORT_CSS` | every report HTML | adds `,.slowestItem` to the print avoid list; `REPORT_CSS` grows from the measured pre-change CSS size (0.9.2 baseline indicative 46,074 B; expected +13 B); SHA pin changes |
| Count-container `overflow-wrap` rule (`.counts`, `.featureCounts`, `.sourceCounts`, `.triageCounts`) in `REPORT_CSS` | every report HTML | adds a grouped selector to shared CSS; measured delta from the measured pre-change CSS size; SHA pin changes |
| `details.matrixHint` copy | every report HTML (Details hint in markup) | +4 B per locale source |
| `format.megabytes` MiB | catalog bundle; report HTML only when a >=1 MiB size row renders | +1 B per locale source |
| `triage.lead` / `format.passedOfAttempted` English plurals | report HTML when triage/health renders; `dist` bundles | +30 B / +46 B message sources; rendered when present |
| NBSP count/status separator | report HTML per rendered pair | +1 UTF-8 byte per pair |
| `slowestItem` class | `--slowest` report rows only | +12 B per row |
| Client tag-title sync + same-path compaction + CSP hash update | every scripted non-static report HTML and `CLIENT_SCRIPT`/CSP | measured fresh build; expected ~17,490 B relative to the measured pre-change client size (expected unchanged 17,492 B post-#43; verify) and <17,500 B; script hash + CSP base64 hash change |

- **Unchanged bytes:** relative to the measured pre-change parity/declaration
  state at implementation time (after #43): public declarations
  (`dist/index.d.ts`, compat `.d.ts`/`.d.cts`), all internal declaration hashes
  and the declaration manifest, dist/tarball entry counts (measured pre-change;
  expected unchanged because no new file is added), summary JSON, CI
  annotations/Markdown, email, history, manifest, capabilities, help, version;
  `BASELINE_CSS`, `BASELINE_SCRIPT`, `PRINT_SCRIPT`, `localeShellCss` block,
  static `renderIncident(..., true)` fragment hash, and the
  summary-minus-example pin. Drop fixed 0.9.2 declaration/count literals from
  normative text; measure the current pre-change tree. `dist/cli.js` and
  `dist/index.js` bundles change because `catalogs.ts`/styles/client code are
  bundled; compat bundle size stays equal to the measured pre-change baseline
  (verify).
- **Guarded re-pin sequence:** after implementation and `npm run assets`:
  1. Record the measured pre-change baseline at implementation start (after
     #43): public hashes, declaration manifest/counts, dist/tarball counts,
     `report.sha256`, client/CSS sizes/hashes, bundle baselines. Run
     `npm run build`; record pre-update public hashes/manifest and old
     `report.sha256`; run
     `npm run parity:update -- "--baseline=report-filter-print-polish over incident density on 0.9.2 release on 0.9.1 on 0.9.0 baseline 2b57000"`
     (never invoke the script directly on Windows; keep the `2b57000`/`0.9.0`
     tokens); inspect `parity.json` diff: only `report.sha256`, bundle
     `preChangeBytes`/`ceilingBytes` and the `baseline` label may change;
     declaration hashes/manifest/public hashes/counts must equal the measured
     pre-change baseline.
  2. Update `test/tooling/build-parity.test.ts` `EXPECTED_REPORT_SHA256` and
     `expectedPreChangeBytes`; keep `EXPECTED_MANIFEST_SHA256`,
     `EXPECTED_PUBLIC_HASHES` and counts unchanged.
  3. Update `test/report/display-uri-hardening-s9.test.ts` report-hash prefix
     and bundle `ceilingBytes`; keep declaration manifest/public/`display-path`
     prefixes unchanged.
  4. Update all affected report hash pins in one inspected pass:
     `test/helpers/asset-pins.ts` (`REPORT_CSS_SHA256`, `CLIENT_SCRIPT_SHA256`),
     `test/render/render-characterization.test.ts` (9 fixture rows + Trends
     two-run row + 10 option rows = 20 hashes; summary-minus-example stays),
     `test/fixtures/render-golden/minimal.html` and
     `attachments-presentation.html` (via
     `npx vitest run -u test/render/render-golden.test.ts`),
     `test/render/slowest-s14.test.ts` `PLAIN_REPORT_SHA256`,
     `test/cli/slowest-cli-s14.test.ts` `PLAIN_CLI_REPORT_SHA256`,
     `test/cli/pdf-format-cli-s17.test.ts` and
     `test/cli/pdf-header-cli-s18.test.ts` `DEFAULT_REPORT_SHA256`,
     `test/render/third-party-notice.test.ts` static report hash,
     `test/cli/logo-bounded-read-s7.test.ts` logo report hash and
     `test/report/s28-ci-url-parity.test.ts` three default HTML hashes. No pin
     removed, skipped or weakened; no assertion changed to a weaker matcher.
  5. Run `npm run hygiene` and `npm run check`; all pins, `package:check` and
     `npm run test:e2e` green. Record the inspected diff causes and measured
     values in change evidence (`gate-evidence.md`); update docs
     (`docs/I18N.md`, `docs/ARCHITECTURE.md`, `docs/LIMITATIONS.md`,
     `docs/PRODUCT.md`, `DESIGN.md`, `docs/BACKLOG.md`) with measured
     sizes/hashes/facts and closure notes.

## Risks and hard parts

- **Client budget is tight:** measured pre-change client size is expected
  unchanged 17,492 B post-#43 (verify) with only ~7 B strict headroom before
  this change. The title sync must fit via the same-path compaction described
  in D1; if the regenerated bundle reaches 17,500 B or more, stop and shrink
  further within the tag-filter path or reconsider the design, never raise the
  cap silently. Verify with `npm run assets` and `client-bundle.test.ts`.
- **NBSP and wrapping:** a plain nowrap span would overflow with German
  `Fehlgeschlagen` at 320 px/200 % text; NBSP plus `overflow-wrap:anywhere`
  (already on `.triageCounts`, added in shared CSS for `.counts`,
  `.featureCounts` and `.sourceCounts`) is the verified combination. Tests must
  assert both English no-split and German no-overflow across those count
  containers, not just one.
- **Shared CSS changes all report bytes:** the `.slowestItem` print rule and
  the count-container `overflow-wrap` rule change static and non-static reports
  plus report-size digits when a digit boundary is crossed; every pin re-pin
  must be inspected and the diff explained, never bulk-accepted blindly.
- **Tag title only when JavaScript runs:** the native filter is progressively
  enhanced; static reports omit it. A non-JS default report cannot filter and
  keeps the placeholder; accepted, same as the existing client-filter contract.
- **Wording scope:** report shell uses MiB while CLI messages keep MB; docs
  must state the boundary so reviewers do not treat CLI wording as missed.
  German remains correct for the two plural messages; only `details.matrixHint`
  and `format.megabytes` change German values.
- **PDF row-split verification:** print-media computed style is the direct
  deterministic assertion; PDF uses the same print stylesheet. Chromium PDF
  smoke covers the rendered archive, while exact PDF pagination remains
  field-dependent per `docs/PDF.md`.

## Verification plan

- Focused unit tests: `npx vitest run` for render tags/print/slowest/triage/
  matrix/counts/numbers/size-diagnostics/golden/characterization/baseline-filter
  /third-party/locale, i18n catalog/i18n check, CLI slowest, PDF S17/S18,
  logo, display-uri S9, CI URL parity, build parity.
- Browser tests: `npm run test:e2e` across Chromium/Firefox/WebKit at 320,
  390, 768, 1024, 1440 px plus 320 px/200 % text, including new tag-select,
  count-pair and count-container overflow assertions and slowest-print
  assertions.
- Gates: `npm run hygiene`, `npm run check`, `npm run package:check`, and the
  required `docs/DROP-IN-VALIDATION.md` host rows/recorded exception.
- Reviews: SCR, CR, DAR, STR, UXR (320 px/print), ILA (en/de copy/plurals/
  MiB), CMP (user-facing report parity), SEC (inline script/CSP change) and
  PCA where triggered by budget; PIR + DXR before any implementation.
