# Tolkira — Architecture

## Shape

```
CLI / API
   │
   ├── Messages adapter ───────────────┐
   │   (NDJSON, validated)             │
   │                                    ▼
   └── Legacy JSON adapter ───────► Cucumber Messages
       (Cucumber JSON, embeddings)      │
                                        ▼
                              Report view model
                                        │
                                        ▼
                              Server-rendered shell
                                        │
                                        ▼
                              One self-contained HTML file
```

One package. One CLI. One report file, plus an optional email summary. No
monorepo, no server, no database.

An optional aggregate history sidecar (`--history <file>`) sits beside the
report: the CLI validates and reads it, then drives
`generateReportFromResolved`, which appends one aggregate entry and returns the
list, and the renderer adds a Trends view when the list has two or more entries.
`--history-limit <n>` (1 to 365, default 30) bounds that path; `renderReport`
renders the list it is given and never prunes. It holds no scenario, step or
path data and stays opt-in.

An optional baseline (`--baseline <file>`) is a read-only earlier schema-2
summary: the CLI validates and reads it, `src/baseline.ts` builds one comparison
(the summary block with capped named lists plus a change map keyed by the report
model's pickle id), and the summary, renderer and Markdown CI formatter read
that result. The Report toolbar adds a baseline-only change filter whose CSS and
separate client script are conditional assets; `?change=` keeps URL state. It
stays opt-in; without the flag the one-file report, CI, email and shared default
client bundle bytes are unchanged.

An optional HTML email summary (`--email <file>`) is a second output derived from
the same `ReportSummary`: no logo, scripts, images, network or SMTP, one 600 px
table with inline styles. It stays opt-in; without the flag the one-file report
default is unchanged.

An opt-in run manifest (`--manifest <file>`) is the run's trail:
`src/report/artifacts.ts` copies the summary status, counts and attachments, adds the
skipped-attachment count and the artifacts written before it, and lists the first
10 failed rows. The CLI writes it last, after report, PDF, email, history,
`--ci-out` and `--index`, through the same atomic `0600` writer; it stays opt-in
and adds no file to a run without the flag. `--manifest` alone is a valid
summary-only run.

An opt-in Markdown artifact index (`--index <file>`) embeds the exact Markdown
CI body plus a `## Artifacts` section with relative RFC 3986-encoded links in
write order and a planned manifest link; it is written atomically with mode
`0600` after `--ci-out` and before the manifest, works as the sole output and
as a `--baseline`/`--details` surface, and rejects cross-volume links and path
collisions at plan time before any read or write.

`--capabilities` is the discoverability door: `src/cli/capabilities.ts` prints one
schema-1 JSON document with the installed version, Node range, accepted inputs,
outputs, summary schema, locales, limits, defaults and exit codes. Limits and
schema values come from the modules that enforce them, so the document cannot
drift from the runtime; the version and Node range are pinned to `package.json`
by tests. It takes no input and no other option.

## Components

### `src/input/messages`

- Reads NDJSON.
- Parses and validates each line with a strict envelope validator.
- Rejects malformed input with a clear error and no partial output.
- Merges multiple message streams; IDs are expected to be unique per run.

### `src/input/legacy`

The hard part. It normalises Cucumber JSON from cucumber-js, cucumber-jvm,
cucumber-ruby and Behave into Messages:

- Gherkin documents, features, scenarios, background steps, expanded outline
  rows, steps and hooks;
- test cases, test steps, hooks, statuses, durations;
- tags, data tables, doc strings;
- **embeddings → attachments**, including base64 screenshots and MIME types.

The canonical `@cucumber/json-to-messages` converter is a useful reference but
does not preserve embeddings. The focused adapter preserves them, accepts the
2.x-13.x cucumber-js shape, Behave (seconds normalised) and cucumber-jvm 7.x,
and is covered by real producer fixtures.

### `src/input/junit`

- Basic JUnit XML mode for non-Cucumber frameworks.
- `<testsuite>` -> feature, `<testcase>` -> scenario with one synthetic step,
  `failure`/`error`/`skipped` -> status, `time` -> duration,
  `system-out`/`system-err` -> text attachments.
- Uses `fast-xml-parser`, loaded on demand only for XML input. A pre-parse XML
  entity check accepts only the five named entities and numeric character
  references; a bare `&`, an unknown name and a non-XML numeric code fail.
- No Gherkin steps or screenshots; this is breadth, not Cucumber depth.

### `src/input/load`

- Resolves explicit files and directory scans once into one ordered,
  deduplicated file list (`resolveInputFiles`). The CLI filters previous outputs
  at its explicit `--out`/`--ci-out` paths after resolution and hands the
  filtered list to the advisory stat-only size scan (`scanInputBytes`) and the
  loader, so a directory scan or `realpath` cannot see two different trees. The
  list is ordered by the shared UTF-16 code-unit comparator in `src/text`, not
  by the host locale. That order is the report model's feature order (the Details
  matrix order) and the stable tie-break inside the Report's status-first
  feature grouping; the top-level Report list itself sorts by status first.
- The real-path resolver is `realPathOf` in `src/path-identity`; this module
  still resolves each requested path once and stores the returned string.
- The scan reads no content and returns the summed `stat` sizes; the loader
  reads each resolved file through one non-blocking handle (`handle.stat()`
  regular-file and per-file cap checks, bounded read loop, close in `finally`,
  shared with the sidecars through `readCappedText` with `stripBom: false` and
  `onSize`), then applies its content dedupe and the 100 MB total-input cap
  over unique loaded content after dedupe and skip. The compat
  `ignoreBadJsonFile` scan uses the same non-blocking single-handle bounded
  read path with the existing warning order, valid-file selection and
  total-cap rejection before reading a later file.
- The early input warning is advisory: it can overcount identical content that
  the loader later dedupes and never replaces the loader's real error.
- Playwright grouping (`playwrightGrouping` / `--playwright-group-by project|file`)
  travels on `ResolvedInputs.grouping` and is forwarded only to
  `parsePlaywrightJson`. `project` (default) keeps today's project grouping;
  `file` groups each project+file into its own feature, keys the feature URI by
  both, uses describe-path rules and leaves scenario identity unchanged. Summary
  feature names, HTML grouping and baseline identity follow the chosen mode; a
  baseline needs the same grouping mode, otherwise re-baseline.

### `src/input/playwright`

- Entry `src/input/playwright.ts` (265 lines) exports `parsePlaywrightJson` and
  the option/result types and normalises one Playwright JSON reporter file
  into Cucumber Messages; retries stay separate attempts and the latest attempt
  is rendered. The adapter is split one-way into five internal modules under
  `src/input/playwright/`: `types.ts` (171 lines) holds option/result and plan
  types, `validate.ts` (347) holds object guards and validators, `paths.ts`
  (367) holds the linear root pattern and URI/status/timestamp helpers,
  `attachments.ts` (359) resolves path attachments through `isContained` from
  `src/path-identity.ts`, and `plan.ts` (457) walks suites, errors and retry
  evidence into the ordered plan. The entry imports all five; no internal
  module imports the entry, and every file stays within the 600-line soft
  budget.

### `src/attachment`

- Shared leaf module used by the input layer, the report model, the summary and
  the renderer. It imports only Messages attachment types and no project module.
- Owns decoded attachment byte accounting, the 50 MB per-attachment and 100 MB
  total attachment caps, the MIME allowlist, fallback naming, attachment kind and
  the JSON/URI-list/ANSI/plain text presentation lookup.
- The encoded base64 length and padding are counted without decoding the body.

### `src/path-identity`

- One leaf for the file-identity vocabulary: `samePath` (two spellings name the
  same file: POSIX resolves each existing component in order and Windows
  pre-normalises `..` lexically before the walk, because its `..` order is
  lexical before a reparse point, so a `..` after a link and a link after a
  missing segment follow the OS; the missing tail is lexical only until an
  existing component is reached and case folds on Windows and macOS), the
  ancestor-walk `isInside` (a target that may not exist yet sits under the given
  parent; the parent resolves through the OS, the leaf is kept because a write
  replaces the leaf entry), the lexical `isContained` (an already-realpath'ed
  target against a real root), the async `realPathOf` (the OS real path, or the
  resolved spelling when the OS cannot resolve it), `pathKey` (the case-folded
  key of an already-resolved path, used by the executor's output-exclusion set)
  and `normalizeAttachmentRoots` (explicit attachment-root validation: array of
  non-empty strings, realpath-resolved existing directories, relative from cwd,
  first-seen deduplication, one-lined invalid values, `undefined` vs `[]`
  distinction).
- `samePath` resolves the leaf (two spellings of one stat target are the same
  file); `isInside` keeps it (a `rename` replaces the link, not its target).
  `isInside` and `isContained` stay two functions on purpose: the first resolves
  the target's ancestors, the second is lexical and adds no I/O to the
  attachment hot path. Merging them would change a caller.
- The output writer, the CLI planner, the compat shim and the input/Playwright
  layers consume this leaf; no layer keeps its own copy.

### `src/report`

- `src/report/status.ts` owns the status vocabulary: the `ReportStatus` type,
  the canonical `REPORT_STATUSES` tuple and set, the `isReportStatus` guard,
  the `status.*` label keys, the display order and the severity ranking. Every
  other module derives its status sets, pair lists and orders from it; only
  `src/input/legacy.ts` adds its three legacy-only input statuses on top.
- `src/report/types.ts` owns the 14 report view-model interfaces
  (`ReportModel`, `ReportFeature`, `ReportScenario`, `ReportStep`,
  `ReportAttachment`, `ReportHook`, `ReportRunHook`, `ReportOutline`,
  `ReportBackground`, `ReportRule`, `ReportEarlierAttempt`, `ReportCounts`,
  `ReportCi` and `ReportEnvironment`); `src/report/facts.ts` owns the shared
  facts used by `model.ts`, `summary.ts`, `report/index-run.ts` and the
  renderers (`StatusCounts`, `statusOf`, `durationMs`, `finiteDuration`,
  `emptyStatusCounts`, `countStatus`, `scenarioStatus` and
  `outlineCoordinate`). `src/report/result-message.ts` owns the shared
  step-result error-message selection and
  `src/report/attempt-diagnostics.ts` owns the WeakMap/WeakSet Playwright
  skip-attachment and retry-evidence marks. `src/report/model.ts` keeps
  `buildReportModel` (770 lines) and `src/summary.ts` builds the summary (594
  lines) on the same facts and re-exports `StatusCounts`.
- Builds a `ReportModel` from Messages: features, scenarios, steps, statuses,
  durations, tags, descriptions, doc strings, data tables, errors and
  attachments. Messages pickles without a feature document get the shared
  synthetic feature from `featurelessSource` in `src/report/index-run.ts`:
  keyed by raw pickle URI or one shared fallback key when missing or empty,
  named by `displayUri(uri)` or `Feature` when the display URI is empty,
  appended after real features in model order (the HTML Report view applies its
  exception-first order); real features win for a shared URI (first document)
  and a duplicate scenario AST id uses the last definition. `featureDocumentUris`
  maps each real feature to its first feature-document URI and
  `featureNameForPickle` uses the feature document URI once for every row of a
  real feature, so missing, empty or whitespace-only real feature names keep
  the same fallback across the model heading, detail meta, summary and baseline
  identity even for mixed-URI pickles, while a named real feature keeps its
  name.
- Selects the latest attempt per scenario and normalises attachment payloads
  into data URIs or decoded text. Attachment bytes, names, kinds and text
  presentation come from `src/attachment`.
- Keeps the report view model separate from the machine-readable summary.
- `src/report/redact-text.ts` is the shared internal presentation redaction leaf
  for opt-in `redactPaths` / `--redact-paths`: it imports `displayUri` from
  `src/display-path.ts` (which stays unchanged at its pinned size), scans
  producer-written text in bounded deterministic linear passes with no
  backtracking regular expressions, and replaces home/absolute path tokens with
  the canonical relative display path or `[redacted-path]` when that result is
  empty or unstable. A bounded fixed-point closure (at most eight stabilisation
  passes plus a verified sentinel fallback, at most about ten linear passes)
  guarantees repeated application is a no-op. The transformations are applied at presentation boundaries: `src/summary.ts`
  redacts `steps[].message` after `stripAnsi` (CI and `--index` inherit the
  redacted summary), `buildReportModel` redacts step/hook/run-hook/
  earlier-attempt messages and text attachment bodies after decoding base64
  text (model, HTML, `data-search`, copy actions, static/print/PDF), and
  `src/email.ts` redacts opt-in failure snippets after sanitize/collapse and
  before the 200-code-point cap. Raw envelopes, structured display URIs, names,
  tags, test data, media bytes/counts/names, compatibility shims and default
  (off) output bytes stay unchanged; path shapes only, no secrets/OCR/relative
  paths or network URLs (`file:` URL paths are in scope). Each application is
  idempotent and no option reaches the client bundle, CSS or locale catalogs.

### `src/render`

- Server-renders the report model into one HTML file; no React runtime.
- Default Report tab: title, run metadata, pass-rate health panel, search,
  status filters, exception-first feature and scenario order, a compact
  incident panel (summary plus reused `incidentCompact` detail without repeated
  `.detailMeta`; the incident row links to it), a triage feature index that
  omits the incident-lead feature's failure-reason excerpt, a source strip for
  multi-file runs with unambiguous provenance, feature counts/proportion bars,
  fixed thumbnail gutter and scenario details. Default scripted non-screenshot
  incident text/JSON/URI-list/log attachments are closed native disclosures
  while screenshots stay inline; scripted logs carry a visible `.logBox` copy
  button, static opens all disclosures without wrappers/controls, default no-JS
  keeps the same closed native incident disclosures operable, and print opens
  closed disclosures via the lifecycle. Scenario
  counts, bars, triage entries and matrix cells cover reported (executed)
  scenarios, including skipped; unexecuted rows stay visible without an outcome,
  except that the failed-only preset's `hide=unexecuted` sentinel hides them
  while the preset chip state is active.
  The run percentage and feature pass text use attempted (non-skipped)
  scenarios. Below 560 px the triage collapses and the source strip hides.
- Details tab: feature-by-status matrix, status distribution, Run / environment
  panels, tag overview and the agent summary. The tag overview counts executed
  scenario rows per tag, sorts failing tags first and caps at 50 rows with the
  complete tag count; it is server-rendered and ignores the toolbar filter.
- Trends tab (only with two or more history runs): newest-first table of the
  recorded runs with attempted pass rate, flaky count and flaky share, and a
  decorative pass-rate sparkline oldest to newest. One `passRate` helper in
  `format.ts` feeds both the health panel and the table, so `attempted === 0`
  states the same thing in both. The flaky share is a flagged share, not a
  probability; a positive share below 0.1% shows a less-than boundary and an old
  run without the field shows `—` for both flaky cells. A note below the table
  explains the tag-or-retry proxy, the run-meta tagged-count difference and the
  legacy `attempt: 0` limit.
- Static report (`static: true`, CLI `--static`): `html.ts` resolves the flag
  once and passes it to the three views. It omits all inline scripts (client,
  conditional baseline filter and print), the client-message block, the tab bar,
  the lightbox and the toolbar/copy/image buttons; sets `script-src 'none'`
  while keeping `connect-src 'none'`; opens
  every `<details>`; and renders Report, Details and Trends as stacked visible
  sections, each a plain container inside a panel that keeps the same `tabPanel`
  class and view IDs. Both forms render exactly one `<main>` around all three
  views; it starts before `#report-view` and closes after the last present panel,
  the site header is the only banner and each view's run header sits inside main.
  The print page-break rule still applies. The flag controls scripts, controls,
  `open`, `hidden` and ARIA, not the landmark, and the mode stays opt-in.
- The history-only Trends shell fixes (wrapped tab strip, capped table with a
  sticky header, whole-word print headers, the `Current` tag on the date line
  and a ratio-correct sparkline) ship in `TRENDS_SHELL_CSS`, appended only when
  Trends renders. The no-history default HTML therefore gains no Trends CSS;
  the fixes apply to every report that has a Trends section, default or static.
  The default non-static report carries the shared inline client script; the
  static form omits every inline script.
- Renderer module map (top to bottom; a module imports only lower layers, and
  same-layer modules never import each other — `report.ts`, `details.ts` and
  `trends.ts` are peers, as are `incident.ts`, `triage.ts`, `matrix.ts`,
  `tags.ts` and `ci.ts`; below them `scenarios.ts`, `feature-layout.ts`,
  `steps.ts` and the `attachments.ts`/`baseline.ts` pair sit on four further
  layers, in that order): `html.ts` is the thin shell entry (`renderRun`, `renderHtml` and
  the re-exported `renderRunChunks`/`inlineScriptHashes` from `chunks.ts`);
  `chunks.ts` owns the buffered shell and chunk assembly (document-order
  shell head/topbar/copy-live notice, report/analysis/trends producer calls
  and tail); `report.ts` owns the report header, toolbar, metadata
  line and the `renderReportChunks` producer list with `renderReportView` as
  its `.join('')` wrapper; `details.ts` owns the Details header,
  run/environment panels, analysis layout and the `renderAnalysisChunks`
  producer list with `renderAnalysisView` as its join wrapper; `trends.ts` owns
  the Trends header, the recorded-runs table, the sparkline and the
  `renderTrendsChunks` producer list with `renderTrendsView` as its join
  wrapper; `incident.ts` owns lead
  selection (`INCIDENT_STATUSES`), the cause classification and the compact
  incident summary (identity, metadata including the rule label, failing
  step/hook label or diagnostic/status lead with no error preview), reusing the
  shared scenario detail builder exported by `scenarios.ts` in a copy scope with
  `openAttachments=false` and the `scenarioDetail incidentCompact` marker; in
  interactive mode it emits the server-hidden header toggle
  (`aria-expanded="true"`, `aria-controls="incident-detail"`, visible label from
  `client.incidentToggleCollapse`) and the detail-region id, while `staticMode`
  omits the toggle, detail id, wrapper attributes and any other new attributes
  (static bytes intentionally re-pinned for incident density); `scenarios.ts`
  owns the feature-row markup tree: backgrounds, rule blocks, outlines with
  their examples blocks, scenario rows, the shared detail builder and the row
  search text, calling `planFeature` from `feature-layout.ts` for outline/rule
  order and `idIndex`, and omits `.detailMeta` only when `detailClass` contains
  `incidentCompact` (scenario rows keep their meta); `feature-layout.ts` owns
  the pure per-feature layout plan (`planFeature`: outline/rule groups,
  examples/status ordering, `idIndex` and `topItems`) consumed by
  `scenarios.ts`. `steps.ts` owns the step and hook leaf renderers —
  diagnostics, step
  parameter highlighting, data tables and run hooks; `triage.ts` owns the
  needs-attention feature index and source strip, taking the selected incident id as a
  parameter so its first incident link points at the panel and the lead
  feature omits its failure-reason excerpt (other rows keep it); `matrix.ts` owns the
  feature-by-status matrix; `tags.ts` owns the tag overview rows, sort/cap and
  panel; `attachments.ts` owns image/text/video/log/file rendering, wrapping
  scripted logs in `<div class="logBox">` with the hidden sibling `.logTools`
  copy button outside `<details class="attachmentText">` and emitting only the
  open details (no wrapper/tools) in `staticMode`; `ci.ts` owns
  the CI header and detail rows; `baseline.ts` owns the comparison panel
  (counts, New failures, Fixed and Not in this run lists) and the row badges,
  escaping untrusted text through `panelText`, and joins the precomputed change
  map by pickle id; `format.ts` owns
  status, duration, date, bar, count, health, pass-rate, tag and shared
  `scenarioLabel` helpers, joins count/status pairs with U+00A0 in
  `attentionCounts()`/`countPills()` and labels binary report sizes `MiB`
  through `format.megabytes` (1 MiB threshold, one decimal; CLI `MB` wording
  stays separate);
  `types.ts` owns the view-facing `RenderOptions` (`renderRun` fills
  `comparison` and both input counts from the loaded run), `DisplayStatus` and
  `OrderedFeature`.
  Three localisation modules carry the shared message path:
  `src/i18n/message-format.ts` owns the message grammar, `formatMessage` and
  `analyzeMessage`; `i18n.ts` owns locale resolution, the catalog translator and
  locale-aware number/percent/duration/date helpers, caching `Intl` formatters
  per translator; `client-i18n.ts` owns the browser formatter for the embedded
  `client.*` block, with every `Intl.PluralRules` category and numeric `#`
  parameters. `escape.ts`,
  `dom-contract.ts`, `markdown.ts`, `ansi.ts`, `styles.ts`, `client-bundle.ts`,
  `third-party-notice.ts`, `search.ts`, `report-client.ts`, `i18n.ts` and
  `client-i18n.ts` are shared foundation, importable from every layer.
  `src/attachment.ts` is a shared leaf below the renderer;
  `render/attachments.ts` reads the `textFormat` it produced.
- `src/i18n/locales/<tag>.json` are the catalog sources; `en.json` carries a
  description per key and is the fallback. `scripts/build-i18n.mjs` derives each
  tag from its file name and generates `src/i18n/catalogs.ts` (a `MessageKey`
  union plus `Record<MessageKey, string>` catalogs, no runtime JSON import);
  `npm run assets` runs it. Adding a left-to-right locale is mostly a data step:
  drop in the JSON file, then update the CLI usage line and any test that names
  the supported list; an RTL locale also needs a `DIRECTIONS` entry. `renderRun`
  resolves `options.locale` once, sets `<html lang>`/`dir`, passes one translator
  to every view and always embeds the active `client.*` messages as an inert JSON
  block. The browser bundle contains no non-English catalog. See
  [`docs/I18N.md`](I18N.md).
- `src/render/report.css` is the stylesheet source; `scripts/build-styles.mjs`
  minifies it into `src/render/styles.ts` for the inline report. The 0.7
  Incident review tokens (paper/ink, 6 px radius, one-pixel rules, compact
  type), the compact `.incidentCause` summary and the `.logBox`/`.logTools`
  log layout live here (`.logBox` wraps to keep summary and copy control side
  by side at narrow widths/200 % text, with an `.attachmentText` margin reset;
  shared `REPORT_CSS` was 46,298 B, SHA-256 `0bba59d6…` after incident density
  and is 46,394 B, SHA-256 `6b31180c…` after report polish (+96 B: the
  `.slowestItem` print selector +13 B, grouped
  `.counts`/`.featureCounts`/`.sourceCounts` `overflow-wrap:anywhere` rule
  +60 B and `.matrixHint` `overflow-wrap:anywhere` +23 B)); no new stylesheet.
  The baseline
  panel, named lists, badges and change-filter control live in
  `src/render/baseline.css`, minified into a second `BASELINE_CSS` constant and
  appended only when a comparison is supplied, so adding it does not change
  `report.css` or a report without a baseline; the 0.6.1 shell rules are
  separate.
- The opt-in slowest-scenarios panel (`--slowest <n>` / `slowest`) is
  server-rendered in the Report view after the incident and baseline panels and
  before triage, only when the option is set and at least one executed,
  non-skipped scenario exists. It lists at most `n` rows by `durationMs`
  descending (ties display URI, then raw scenario name) with rank, feature,
  scenario label (pickle name; outline examples include label and coordinate),
  localized status, duration and `displayUri(uri):line` source, linking to the
  existing `#scenario-<feature>-<scenario>` anchors. `{count}` in the note is
  the shown row count; no eligible rows omit the section. It reuses existing
  triage/list styles (the feature name uses the always-available muted
  `triageMore` class, so it stays visually distinct without `BASELINE_CSS`;
  shared `.triage h2`/`.triageLead`/`.triageCounts`/`.triageFeature`/
  `.scenarioSource` rules wrap anywhere, `.triageStatus` shrinks/wraps and
  `.triageScenarios a` uses a shrinkable status column), marks every slowest
  row `triageItem slowestItem` and adds `.slowestItem` to the shared `@media
  print` `break-inside: avoid` list (so slowest rows stay whole in print/PDF
  while ordinary `.triageItem` rows keep default print breaks; no screen rule),
  adds no new client script, stylesheet or client state, is visible in static,
  unfiltered print and PDF reports (a filter-hidden slowest panel stays hidden
  in print via `[hidden]`), and appends no markup or option-specific CSS when
  the option is absent; the option-independent shared report-shell CSS is
  pinned with the
  default report, so no-flag report bytes change only on an intentional
  shared-shell/CSS revision (post-S26 CI fix and CSS hardening). The shared
  client hides the
  whole panel (the `<section>` ancestor of `#slowest-heading`) under any active
  shared search/tag/status/preset/URL filter and restores it when cleared,
  matching triage/sources; `BASELINE_SCRIPT` also hides it for any non-`all`
  change filter (including `?change=` alone) and restores it on `All` when no
  shared filter is active, while static/no-JS reports ignore `?change=`.
- `src/render/search.ts` carries the tag-expression, URL-state and open-state
  helpers, including the single query-normalization rule (`trim`, whitespace-only
  becomes empty) reused by the client and `rowsToOpen`/`serializeUrlState`; it
  normalizes queries for parse/serialize and the client uses the normalized
  value for matching, tag-expression evaluation, highlighting, live count,
  empty state, note, triage/sources/slowest visibility and URL state. The client
  tracks all `[data-scenario]` rows for visibility/live counts and only real
  `details[data-scenario]` rows for `rowsToOpen`, `searchOpened`, `hiddenOpen`,
  the 20-row cap and the note (the incident `div` never receives `open` or
  counts against the cap/note). The note is derived from current visible
  open/closed detail rows and recomputed after apply, Expand/Collapse all and
  manual toggles. URL restore canonicalizes recognized lowercase
  `query`/`hide`/`tag` via `syncUrl` (empty/unknown removed, duplicates
  collapsed, case-variant/unrelated/hash preserved; `replaceState` failures
  non-fatal), while `?change=` cleanup stays in `BASELINE_SCRIPT`. `syncUrl()`
  also sets `tagFilter.title = state.tag` before `replaceState` so the full raw
  active tag (empty when no tag is active) stays in sync across select, URL
  restore, clear and filter resets; the server `<select data-tag-filter>`
  markup, option values, localized label and `?tag=` serialization are
  unchanged. Client budget compaction stays in that tag-filter path
  (`[...tagFilter.options]`, chained `tagFilter.value` restore and inline
  `serializeUrlState` call into `history.replaceState`).
  `src/render/report-client.ts` is the browser script. Its incident
  change resolves the nearest `data-copy-scope` only for the failure text; the
  log copy reads the full `<pre>` from the nearest `.logBox` wrapper (the
  equal-length selector swap lets the visible button copy the closed
  disclosure). Expand/collapse scopes to currently
  visible scenario rows: hidden rows keep their prior/bookkept open state and
  hidden groups stay closed. Tabs initialize roving `tabindex` on the client
  (`0` active, `-1` inactive) without changing server markup. Fresh-load
  `revealHash()` defers to window `load` unless `document.readyState` is
  `complete`; `hashchange` stays synchronous. When a hash targets an existing
  `[data-scenario]` row hidden by shared filters and/or `?change=`, the client
  clears `query`/`hide`/`tag`/`change` together in one pass (updating controls
  and `<select>` via `replaceState`, never `pushState`), then reveals, opens,
  focuses and scrolls the target. Already-visible scenario targets keep active
  filters; repeated same-hash navigation performs no extra `replaceState`;
  unrelated/case-variant parameters and the hash stay intact. `#incident` and
  other non-scenario targets hidden by filters stay hidden and untouched and
  never clear filters; missing, malformed or unfilterable hashes are no-ops.
  Targets inside an inactive hidden tabpanel are skipped without clearing
  filters, and a pending WebKit incident re-scroll timer is cancelled by the
  next reveal.
  `<details>` targets focus the target summary across engines; the
  non-`<details>` incident scenario `<div>` row hash focuses `#incident`,
  expanding a visible panel and scrolling it below the sticky bar, and is
  skipped when the panel is absent or hidden (never force-shown). The incident panel follows its scenario row under shared search, tag,
  status-chip, failed-only preset, URL-restored filters and baseline
  `?change=` (the baseline script sets `#incident.hidden` from its row for
  non-`all` change filters; shared `apply()` restores it on `All`): `apply()`
  locates the row through the existing `a[href="#incident"]` link inside
  `[data-scenario]` and toggles `#incident.hidden` after the scenario loop (no
  server markup change; no-op when panel or row is absent), and `revealHash()`
  skips hidden non-scenario targets so a filtered-out panel stays hidden and
  unfocusable. The incident
  panel is collapsible (S25): default expanded with its full detail, a
  localized header toggle revealed by the client from the server-hidden button
  (`client.incidentToggleCollapse` / `client.incidentToggleExpand`; the
  state-dependent visible label is the accessible name with `aria-expanded` and
  `aria-controls`, no static `aria-label`) collapses it to the compact
  header/status summary and hides the non-focusable detail, keeping focus on
  the toggle. Toggle state is in-memory only (reload and deep links start
  expanded; no URL or localStorage persistence), survives S24 filter hide/show,
  and is left unchanged by Expand all/Collapse all scenarios. A visible `#incident`
  hash change, incident row link, triage link or same-hash `a[href="#incident"]`
  click expands a collapsed panel while hidden filtered panels stay hidden;
  print CSS hides the toggle and forces the detail visible (collapsed screen
  state restored after print). Static reports stay fully expanded with no
  visible dead toggle; default no-JS reports keep the incident panel expanded
  and its native text/log disclosures closed and operable with no visible dead
  toggle. `BASELINE_SCRIPT` handles the `?change=` filter
  for both panels (`#incident` follows its row and the slowest panel hides for
  non-`all` change filters).
  `src/render/print-script.ts` is the static print lifecycle, imported only by
  `src/render/chunks.ts` and embedded as a CSP-hashed inline script after the
  client and conditional baseline script.
  `src/render/dom-contract.ts` owns the scenario data attributes, the shared IDs
  and the pure visibility decisions used by both the templates and the client.
  The report template adds `data-change` to classified scenario rows only when a
  baseline comparison is supplied and renders the localized baseline change
  `<select>` in the toolbar; the shared default client ignores both.
  `scripts/build-search.mjs` bundles `report-client.ts` and its helpers into
  one `CLIENT_SCRIPT` artifact in `src/render/client-bundle.ts` under the
  17,500-byte client budget (user-approved 2026-12-22, raised from 16,000 B to
  17,000 B for S24/S25 and stepwise to 17,500 B for the S26 review fix under
  the recorded lead budget decision and fresh public-safe market comparison;
  current 0.11.1 17,487 B, 13 B to the 17,500 B cap (12 B strict margin below
  < 17,500 B; pre-#120 historical 17,490 B / `ce8f86cf…`), SHA-256
  `fb906f80…` (0.9.1 `68d10a20…`, historical);
  incident density kept 17,492 B with 0 B growth and SHA-256 `c1800e45…`,
  and report polish adds the tag-title sync while staying 2 B below that
  baseline; baseline 3,353 B;
  shared `REPORT_CSS` 46,394 B, SHA-256 `6b31180c…` after the
  post-S26 CI `.triageCounts` wrapping fix (+23 B to 45,979 B, historical),
  post-S26 CSS hardening (+95 B: `.triage h2`/`.triageLead` wrap,
  `.triageStatus` shrink/wrap, shrinkable `.triageScenarios a` column) and
  incident density (+224 B: compact `.incidentCause` + `.logBox` layout),
  plus report polish (+96 B: `.slowestItem` print selector +13 B, grouped
  `.counts`/`.featureCounts`/`.sourceCounts` wrap rule +60 B and `.matrixHint`
  wrap +23 B), re-pinning static and non-static report bytes), and bundles
  the conditional typed `scripts/baseline-client.ts` entry into a separate
  `BASELINE_SCRIPT` export there with its own size ceiling. `chunks.ts` embeds
  `CLIENT_SCRIPT` before `BASELINE_SCRIPT` and embeds `BASELINE_SCRIPT` only
  for a non-static report with a comparison; the baseline script listens in the
  document bubble phase so the shared client filters run first. It hashes the
  exact final inline script chunks in document order (`inlineScriptHashes`,
  skipping non-JS types, deduping in first-seen order, static
  `script-src 'none'`). A scripted report appends the bundled component's MIT
  notice as one comment after the last script; a static report embeds no client
  script and carries none. `npm run assets` regenerates the generated modules.
  `test/fixtures/build/parity.json` pinned the incident-density baseline (report
  SHA-256 `01e91040…`, `dist/cli.js` 511,479 B, `dist/index.js` 438,683 B) and
  now pins the report-filter-print-polish baseline over incident density with
  report SHA-256 `eba3e404…`; the 0.10.0 version bump (+1 B) and the pre-release
  CodeQL #120 copy-helper cleanup (−3 B) re-pin the version-bearing surface
  values: `dist/cli.js` 511,678 B (ceiling 521,911 B), `dist/index.js`
  438,882 B (ceiling 447,659 B), compat 18,761/300 B under 19,136/306 B,
  declaration manifest `b72678b5…` (version literal only), public declaration
  hashes unchanged; report polish measured +201 B each over the pre-change
  bundles (+0.039 % cli, +0.046 % index, well inside the 2 % stop rule); 17 of
  the 20 characterization hash values and two golden snapshots are re-pinned
  for the #120 script cleanup (the 3 static option hashes stay unchanged:
  `minimal.html` 75,075 B / `56074ccf…`, `attachments-presentation.html`
  79,385 B / `2cf87707…`); the summary-minus-example pin stays 6,152 B /
  `88c7fb25…`. The 0.11.0 PDF delivery controls and shared email heading wrap
  re-baseline the current parity bundles to `dist/cli.js` 517,307 B (ceiling
  527,653 B) and `dist/index.js` 441,239 B (ceiling 450,063 B), compat unchanged
  18,761/300 B under 19,136/306 B; the email move measures −60 B on each bundle
  with the shared 27 B heading rule in every email and rendered non-empty
  metadata-block emails byte-identical. The 0.11.0 version bump re-pins only
  version-bearing outputs: declaration manifest `0d536bd2…` (version literal
  only), `--version` 7 B / `795d6bc7…`, `--capabilities` 1,464 B /
  `6efc95e8…`; bundle sizes `dist/cli.js` 517,307 B and `dist/index.js`
  441,239 B, public declaration hashes and report SHA `eba3e404…` unchanged.
  The 0.11.1 message-format-leaf and feature-layout-planner refactors
  re-baseline the current parity bundles to `dist/cli.js` 517,728 B (ceiling
  528,082 B) and `dist/index.js` 441,660 B (ceiling 450,493 B), compat
  unchanged 18,761/300 B under 19,136/306 B; the 0.11.1 version bump re-pins
  only version-bearing outputs: declaration manifest `49016604…` (version
  literal only), `--version` 7 B / `fe8b2341…`, `--capabilities` 1,464 B /
  `371eeb78…`; bundle sizes, public declaration hashes and report SHA
  `eba3e404…` unchanged.
- Adds a small shell: visible title, optional logo and accent colour, system
  dark mode.
- No CDN, no external fonts, no network requests.
- Injects a restrictive Content-Security-Policy meta tag.
- Optional external-attachments mode is a later change.

### `src/baseline`

- Owns the read-only baseline reader, matcher and classification. The CLI is the
  only file reader; the API accepts the validated `BaselineSummary` projection.
- The reader is read-only, `O_NONBLOCK` where available, checks the target before
  and after opening, caps it at 10 MiB (10,485,760 bytes), decodes strict UTF-8,
  strips a BOM, rejects a history sidecar, prototype keys, values deeper than 64
  levels and malformed entries, and applies `displayUri` to every baseline URI.
  The open, handle-stat, cap, bounded-read, strict-decode and one-BOM-strip
  mechanics are the shared `src/sidecar.ts` leaf (`readCappedText`); the
  pre-open stat and every `Invalid baseline`/`Cannot read baseline` message
  stay here.
  It trusts only identity, status and `executed` (plus optional `example`);
  steps, tags, counts, attachments and a nested `baseline` block are ignored.
- `compareBaseline(baseline, current)` groups by feature + scenario name, matches
  a unique key, then pairs a repeated group in two passes: the example coordinate
  when every row on both sides carries it, then display URI for the genuinely
  unmatched remainder. A group that cannot be reduced to unique rows is
  ambiguous and makes no claim. Both passes use a key-to-index map, so the
  matcher is linear in the rows; a 20,000 by 20,000 repeated outline compares in
  well under a second (the test bounds it at 500 ms to tolerate slow CI hosts). It
  returns one comparison: the seven-count summary block, the newFailures/fixed/
  notInThisRun lists (each capped at 50 and sorted by feature, name, example
  coordinate then display URI) and a change map keyed by pickle id.
- `src/summary.ts` type-imports the comparison type only; the comparison is
  built once in `src/run.ts`. `src/baseline.ts` imports `displayUri` from the
  summary module, so the runtime dependency points one way and there is no
  runtime cycle.

### `src/summary`

- Builds a renderer-independent, stable JSON summary from Messages.
- Reports overall status, executed scenario/step counts, durations, attachments
  and per-scenario step results with failure messages. With a comparison it adds
  the `baseline` block and a per-scenario `change`; Messages outline rows carry
  an unconditional `example` coordinate. Tolkira 0.9.0 or newer counts and
  names featureless Messages rows through the same `featurelessSource`,
  `featureForPickle`, `featureDocumentUris` and `featureNameForPickle` helpers
  as the model, so
  `counts.features`, `scenarios[].feature` and baseline identity agree with
  the HTML feature rows, including missing, empty or whitespace-only real
  feature names resolved from their feature document (named real features keep
  their names); old 0.8 `feature: ""` featureless or blank-named real-feature
  baselines need re-baselining with 0.9.0. The HTML report also shows a
  localized `(unnamed)` fallback for an empty or whitespace-only scenario name
  while summary `name` stays raw.
- Opt-in `--details` enriches the same schema-2 summary only when requested:
  `summarizeIndex`/`summarizeReport` adds count-only skipped attachments, sanitized
  environment and safe CI subset, input-derived timestamps, the shared
  `countFlakyScenarios` proxy (also used by `buildHistoryRun`), and per-scenario
  line/column, rule, real backgrounds, earlier-executed retry count and
  `flaky: true`. Locations come only from positive integer pickle locations
  (legacy line-only, no JUnit invention); legacy synthetic backgrounds are
  skipped; no earlier attempt evidence leaks. Default calls perform no extra
  projection and keep key order and bytes unchanged.
- `displayUri` shares `analyzePath` from `src/display-path.ts` with the legacy
  adapter as one shared canonicalize-then-redact pipeline: a linear, stateless
  (no global mutable state), idempotent canonical stream of visible code points
  plus internal `GAP` tokens (never emitted) feeds one gap-aware redaction pass.
  Percent decoding reaches a fixed point with strict UTF-8 and
  gap-transparent `%HH` recognition/absorption; a terminal/control state
  machine handles 7-bit/8-bit escapes, CSI drive-colon guard, OSC/DCS/APC/PM/
  SOS termination, lone surrogates, noncharacters and controls; redaction
  covers repeated `file:` prefixes, authority userinfo, scoped authority `@`
  folding with a home-marker discriminator preserving ordinary path `@`,
  accepted privacy-first over-drops, hidden authority home-root preservation
  through a synthetic home segment before the path pipeline (with a visible
  `@` as a marker boundary), drive/file and
  `mnt`+letter order, dot/`..` home-root protection, gap-aware home markers
  and relative paths that are never home/drive/file/dot-redacted. Absolute
  display output is canonical decoded visible text with no user name, no
  controls and no raw fallback; relative output is canonical visible text
  trimmed at both ends (byte-identical only when canonical visible text
  equals the input, with scheme-like relative output not passed through the
  absolute leading-marker guard). `ReportModel` raw URIs, attachment or log
  bodies and compatibility sidecar raw URIs stay unchanged. Stored baseline
  URIs are re-normalised through `displayUri`, so mismatches arise where the
  fallback feature changed or the old display text differs after
  re-normalisation; old baseline fallbacks may still render stale user-name
  text until re-baselined with 0.9.0 (no automatic migration). Display-path is
  not exported as a standalone package API. The report model keeps raw URIs for
  provenance and uses the display URI for an unnamed feature's heading; the
  renderer uses it for display URIs, the per-feature source label and copied
  failure text, suppresses a feature, matrix or triage source label or tooltip
  identical to the feature name, and shows the localized
  `report.unnamedScenario` fallback for an empty or whitespace-only scenario
  name.
- One comparator in `src/text` orders every deterministic text sort by UTF-16
  code units: summary scenarios, resolved input files, baseline not-in-run rows
  and report tags. No `Intl`, `localeCompare`, host locale or ICU collation
  participates, so the same input gives byte-identical `--json`, CI Markdown and
  report order across hosts. The visible order for non-ASCII names differs from
  locale-aware order.
- Pure: it builds from an index or envelope list and owns no file reading. The
  CLI always drives `summarizeRunFromResolved` in `src/run.ts`, the single
  summary seam, even without a baseline.
- Exposed as `summarizeReport(inputs, options?)`.
- Schema version 2 is documented in `docs/AGENT-INTERFACE.md`; breaking changes
  bump the version.

### `src/ci`

- Formats the summary as GitHub Actions workflow commands, Azure DevOps logging
  commands, deterministic generic `tolkira:` lines or Markdown for GitLab and
  step summaries. Pure and offline: no network, report-model access, source-file
  read or schema change.
- All GitHub annotations strip ANSI/OSC/bidi and C0/C1 controls except CR/LF
  and line separators before truncation, escape properties/messages separately
  and cap identity/file at 200 and messages at 4,000 code points without
  splitting surrogates; under `--details` GitHub adds source `file`/`line`/`col`
  properties from the display URI. Generic lines use the same location rules,
  collapse whitespace to one inert line and cap at 50 errors/20 warnings plus a
  summary line. Azure stays location-less.
- Caps annotations and lists while keeping the exact counts. Markdown adds one
  `Baseline:` line after the counts table only when the summary carries a
  baseline block, then non-empty `### New failures`/`### Fixed` sections capped
  at 20 inert code-span entries each with an omitted-count `--json` note, and
  under `--details` count-only `Warnings:`/`Retries:` lines after it; ordinary
  Markdown, GitHub, Azure and generic bytes are unchanged.

### `src/email`

- Renders one self-contained HTML email summary from a `ReportSummary`; pure and
  synchronous, writing nothing and sending nothing.
- A 600 px table (`width: 100%`, `max-width: 600px`) with an inline system font
  stack, inline styles and a small `<style>` block that applies below 480 px, so
  600 px keeps the 2 by 2 metric grid; no scripts, images, links, hidden
  preheader or remote assets, so it makes no request and a standard summary
  with typical names stays under 100 KB; escape-heavy names or messages can
  exceed it. Every email includes exactly one shared base style rule
  `h2{overflow-wrap:anywhere}` (27 B); the failed-section heading wraps
  anywhere where rendered in all locales, metadata on/off and failed or
  all-passed runs (an all-passed run keeps its no-failure heading). Only an
  empty run (no scenario rows) has no failed-section heading. A metadata-free
  empty run has no `<h2>` and carries the rule alone, while a rendered
  non-empty metadata heading uses the same rule;
  metadata-free, metadata-off and empty/omitted-metadata default
  emails gain only those 27 B and equal each other, while emails rendering a
  non-empty metadata block stay byte-identical to the pre-change baseline with
  one shared rule.
- Shows the title/status, generation time, attempted pass rate as a percentage
  with a full-sentence note that skipped scenarios are not attempts, every
  non-zero status plus unexecuted, counts, feature/step/duration totals and the
  inline-attachment count labelled `Attachments in the run`, then the first
  `EmailOptions.maxFailed` failed scenarios in summary order (default 5, strict
  integer 1–50, validated before rendering; invalid values throw naming
  `maxFailed`, and the default 5 output is unchanged relative to the default
  email). `--email-errors` /
  `EmailOptions.includeErrors` (boolean, default false, validated before
  rendering) adds one short failure snippet per listed failed row, unredacted by
  default:
  shared failure-message selection, ANSI/OSC/C0/C1/bidi stripped, whitespace
  collapsed, 200-code-point cap with an ellipsis, HTML-escaped under the
  localized `email.errorLabel`, no attachment content or step bodies; adds no
  bytes relative to the default email. Opt-in `--redact-paths` / `EmailOptions.redactPaths`
  (boolean, default false, validated before rendering) applies the shared
  `redactTextPaths` presentation leaf to those snippets after sanitize/collapse
  and before the cap, using `[redacted-path]` when the display result is empty
  or unstable; it is path-only and idempotent on already redacted summaries.
  `--email-meta` / `EmailOptions.includeMetadata`
  (boolean, default false, validated before rendering with `metadata` as a
  `Record<string, string>`) adds one block between the metrics and failed list
  under the localized `email.metadataLabel` heading (`Metadata` / `Metadaten`):
  `key: value` rows in map order, sanitized with `sanitizeSingleLineText`
  (ANSI/OSC/C0/C1/bidi stripped, whitespace collapsed), capped at 200 code
  points with an ellipsis without splitting surrogate pairs, and HTML-escaped
  as plain text with no links even for http(s) values; empty entries are
  omitted, invalid `includeMetadata`/`metadata` throw before rendering, and
  with the flag off or no entries remaining the email equals the new default
  output with the same shared 27 B rule, while rendered non-empty metadata
  blocks stay byte-identical. The empty and all-unexecuted states are distinct.
  The failed-section heading, note and failed names wrap anywhere, and displayed
  names are capped at 200 characters with an ellipsis. The 27 B move and
  removal of the conditional metadata branch measure −60 B each on the built
  bundles (`dist/cli.js` 517,307 B, ceiling 527,653 B; `dist/index.js` 441,239 B,
  ceiling 450,063 B; compat unchanged 18,761/300 B under 19,136/306 B).
  The report note keeps only the basename, or states that no full report is
  attached.
- Uses the report translator for labels, percentages, dates and locale number
  formatting; email-local helpers render grouped digits (`8,509 bytes`) and
  durations as `12 ms`, `12.3 s`, `1 min 5 s` or `1 h 2 min`, leaving the report
  helpers unchanged. A validated accent becomes a border and invalid values are
  ignored. Exported as `renderEmail` with `EmailOptions`; the CLI and API produce
  identical HTML for the same summary, options and clock.

### `src/pdf`

- Opt-in PDF export: `renderPdf(html, { timeoutMs?, format?, paper?, header?, pageNumbers?, title?, footer?, chromiumSandbox?, tagged? })`
  returns the PDF bytes for already rendered report HTML; it writes no file and
  starts no server. `header`/`pageNumbers` are booleans (default off), `title`
  is a string (default `Tolkira report`, ignored without header) and `footer`
  is an optional literal footer string (off by default; empty or sanitized-empty
  text is off); invalid types reject before engine launch, including a defined
  non-string `footer` (`Invalid footer: use a string.`). `paper?: { widthMm: number; heightMm:
  number }` is validated before launch: a non-null, non-array object with own
  numeric finite `widthMm`/`heightMm` from 30 to 5000 mm with at most two
  decimals; `format` combined with `paper` rejects naming both before validating
  either value (mutually exclusive, no precedence), otherwise invalid `paper`
  rejects with the fixed paper error. `tagged?: boolean` defaults to `false`; a
  defined non-boolean rejects with `Invalid tagged: use true or false.` after
  `chromiumSandbox` validation and before engine import/launch, and `true` adds
  `tagged: true` to `page.pdf` only (Chromium best-effort tagged structure on
  supported Playwright/Chromium versions, no silent untagged fallback, no
  runtime PDF-structure validation); omitted or `false` adds no key.
- `playwright-core` is imported dynamically inside the call, with a
  `createRequire(cwd/package.json)` fallback for globally installed or npx-cached
  Tolkira, launched headless, and marked external in the shared tsdown config.
  It is an optional peer: the default install and runtime dependency surface
  stay unchanged (the package gains the PDF docs), and a missing package or
  Chromium browser becomes one install error.
- The page receives the HTML with `page.setContent` (no temporary report or
  `file://` page). Before loading, HTTP(S) routes are aborted; every
  `img.loading` is set to `eager` so below-the-fold lazy thumbnails decode. Then
  the engine awaits `document.fonts.ready` and best-effort `img.decode()`. The
  native `page.pdf` lifecycle fires `beforeprint`, so the print script opens
  every detail without a manual dispatch. Print options use `format: 'A4'` by
  default or `format: 'Letter'` with `--pdf-format letter`/`format: 'letter'`,
  or `width`/`height` mm strings with no `format` key for opt-in custom paper
  (`--pdf-paper`/`paper`, dimensions used as given so orientation follows width
  × height, landscape is not a named option), plus `printBackground`,
  `preferCSSPageSize` and `displayHeaderFooter: false` by default.
  `preferCSSPageSize` only lets a declared CSS `size` take priority; the report
  declares none, so the selected paper applies. Opt-in `--pdf-header`/`header` (default title `Tolkira report`,
  controls/bidi stripped, whitespace collapsed, 200-code-point cap with
  ellipsis, HTML-escaped), `--pdf-footer`/`footer` (literal footer text using
  the same shared sanitize/cap/escape helper, no placeholder expansion and no
  auto title/URL/date/path; centered span alone, full-width flex row inset 12 mm
  left and right with escaped text left and unbroken page numbers right when
  page numbers are on, with long/wide text wrapping upward into content or
  clipping and narrow-paper clipping/overflow of text/page numbers as an
  accepted limit; keep footer text short) and
  `--pdf-page-numbers`/`pageNumbers` (language-neutral
  `pageNumber`/`totalPages` spans) set `displayHeaderFooter: true` and
  `headerTemplate`/`footerTemplate` with the disabled template empty; Tolkira
  never auto-adds a URL/date/path or report title, and caller-supplied
  header/footer text is literal after sanitization/escaping (including any
  path/URL/date/secret in it) and is not path-redacted; header empty-enablement
  (`header: true`, `title: ''`) differs from sanitized-empty footer text, which
  is off; default options/bytes stay unchanged. The load uses the `setContent` timeout; the font/image wait and
  the print are each
  bounded by an explicit five-minute deadline (`--pdf-timeout`/
  `PdfOptions.timeoutMs`), because `page.pdf` has no timeout option. The browser
  is closed in `finally` with a short close deadline.
- A fresh page has no CLI filter state; the browser print remains the filtered
  route. Chromium-only; A4 default, opt-in Letter or opt-in custom paper
  dimensions (`--pdf-paper`/`paper`, millimetres 30 to 5000 with two decimals,
  width × height sets orientation) while landscape is not a named option; narrow
  custom paper may wrap or clip wide matrices and footer text. Opt-in
  `--pdf-sandbox`/`chromiumSandbox?: boolean` (off by default; invalid
  non-boolean values reject with `Invalid chromiumSandbox: use true or false.`
  before launch) launches Chromium once with `chromiumSandbox: true` and no
  silent fallback: the default launch stays unsandboxed
  (`--no-sandbox`/`chromiumSandbox: false`), root lacks sandbox privileges and
  fails clearly, and a container needs a non-root user with Linux sandbox
  support (verified with unprivileged user namespaces) and a permitting runtime
  policy; Windows/macOS use their OS sandbox; the Chromium headless shell package
  ships no SUID helper, and SUID-helper support is not verified or documented as
  available. Opt-in `tagged`/`--pdf-tagged` keeps Chromium-only best-effort
  structure (markers, page/MediaBox/text/image parity, no PDF/UA or WCAG
  compliance claim, no silent untagged fallback) composing with custom paper,
  footer text, sandbox and the shared advisory `--max-size` PDF size warning.
  The CLI measures
  the written PDF byte length and emits the advisory PDF size warning when it is
  strictly above the shared `--max-size` (default 10 MB) threshold; `renderPdf`
  itself returns bytes without a warning and the print options/bytes stay
  unchanged. See `docs/PDF.md`.

### `src/history`

- Owns the opt-in aggregate history sidecar: schema version 1 or 2, a window of
  1 to 365 runs on the CLI/`generateReport` path and a 1 MiB size cap checked on
  the open descriptor before reading. The open, handle-stat, cap, bounded-read,
  lossy-decode and one-BOM-strip mechanics are the same shared `src/sidecar.ts`
  leaf; the ENOENT-to-empty rule and every `Invalid history file`/`Cannot read
  history file`/`Cannot write history file` message stay here.
- The seam is read → append unless dedupe → keep the newest n. `readHistory`
  returns the newest `limit` runs without rewriting the file; `appendHistory`
  appends one run and slices to the window; `writeHistory` slices, caps titles
  and writes atomically with a trailing newline. An omitted limit is 30 in all
  three; an invalid limit throws `Use an integer from 1 to 365`.
- Schema 1 is the default for a default run on a schema-1 file. Schema 2 is
  written when the limit is above 30 or the file already used it, and is never
  downgraded; it only marks a file that may hold more than 30 runs and changes
  no run field. Readers accept both and `HISTORY_SCHEMA_VERSION_MAX` is the
  highest accepted version; a 0.5 reader rejects schema 2 with its
  unsupported-version error and leaves the file untouched. The write decision
  reads the target through the same bounded read at every limit, so a malformed
  or oversized target is an error, not a silent downgrade.
- The writer validates every stored run with the reader's field rules, caps
  titles at 200 code points and rejects an id longer than `HISTORY_MAX_ID` (128
  UTF-16 code units; the reader keeps accepting longer ids from older files). It
  then prunes the oldest entries until the serialized file is at or below
  1,048,576 bytes and always keeps the newest entry. A result still above the cap
  is rejected, so it never writes a file the reader would reject. A hand-made file
  above the cap is still rejected on read. The cap is a safety bound: a realistic
  365-run file measured 297,151 bytes (367,596 with 200-code-point titles) on
  Windows 11 Pro 10.0.26300, Node v26.13.1, and was not pruned; a maximal valid
  window can exceed the cap and is pruned through the public API, while the
  single-entry guard is not reachable through it.
- `buildHistoryRun` and `generateReport({ details: true, history })` share the
  entry builder. Under `--details` it derives an optional `revision` from
  `summary.environment?.ci?.revision`, sanitizes it through the shared
  single-line text helper (trim, strip ANSI/OSC sequences, controls and bidi
  marks), omits it when empty and caps it at 200 code points without splitting
  a surrogate pair. It hashes the aggregates, including optional `flaky` and
  `revision`, and the resolved title (capped at 200 characters), excluding the
  recorded time; it uses the shared `countFlakyScenarios` proxy from
  `src/summary.ts`. `appendHistory` keeps one copy of an identical last run and
  the old timestamp. Reader and writer share the field validation: every
  documented field, cross-field count totals, the optional `flaky` bound and
  `revision` (non-empty string within 200 code points) are checked and unknown
  fields are ignored; `readHistory` rejects non-regular files and never writes.
- Stores only id, recorded time, title, status, feature/scenario/step counts,
  duration, attachment totals and the optional flaky count and sanitized
  revision. Old entries without `flaky` or `revision` stay valid on read and
  append; `flaky` stays absent and renders as `—`, while `revision` is part of
  the aggregate id only when present, so default history ids and bytes are
  unchanged. There is no scenario-level history, and the CLI is the only
  automatic writer, so concurrent processes can still lose an update.
- Exported through `src/index`; `generateReport` appends the current run,
  `renderReport` and `CucumberHtmlStream` render the list they are given.

### `src/run`

- Internal load/render/history assembly for a list the caller already resolved:
  `loadResolvedInputs` reads and parses the resolved files, then one
  `buildLoadedRun` (`src/loaded-run.ts`) sanitises the envelopes once, builds
  the report index and the summary and applies the optional baseline
  comparison. Attachment totals, provenance and the input counts travel on the
  loaded run.
- `buildLoadedRun` is the sole producer: `LoadedRun` carries a non-exported
  brand, so no other module can build one. `renderRun` (`src/render/html.ts`)
  trusts that run and never sanitises, indexes or summarises again. From the
  run, `comparison`, `inputFiles` and `inputBytes` flow through
  `runRenderOptions` to the view, `provenance` to `buildReportModel` and the
  skipped-attachment count to the notice; none comes through caller options.
- `generateReportChunksFromResolved`, `generateReportFromResolved`,
  `renderReportFromResolved`, `summarizeRunFromResolved` and
  `summarizeReportFromResolved` are the internal entry points for a resolved
  list. `generateReportChunksFromResolved` builds the run once, returns the
  ordered `chunks`, summed UTF-8 `bytes`, summary, skipped-attachment count,
  input counts and optional appended history; `generateReportFromResolved`
  joins those same chunks once and never reloads or re-renders. The CLI drives
  `generateReportChunksFromResolved` for the report-present/PDF-absent path
  and `generateReportFromResolved` for PDF/string runs, and
  `summarizeRunFromResolved` for summaries. The normalized `attachmentRoots`
  list is threaded through `loadRun`/`loadResolvedInputs` to
  `parsePlaywrightJson`'s `allowedRoots` (absent computes the defaults, `[]`
  denies every path attachment), and the opt-in `details` flag reaches
  `buildLoadedRun` facts so the summary is enriched at the one load seam without
  reaching the renderer; `summarizeRunFromResolved(resolved, baseline?,
  attachmentRoots?, details?)` stays the explicit summary seam. `renderReport`
  and the stream never pass `details`.
- The public `generateReport`, `renderReport` and `summarizeReport` stay
  path-based and resolve first; the resolved list is not a package type. The
  public path APIs validate and normalize `attachmentRoots` before
  `resolveInputFiles`, so invalid values reject before any input content is
  read; the resolved seam receives already normalized roots. The Playwright
  grouping mode is validated before resolution and carried on
  `ResolvedInputs.grouping`; switching `project`/`file` grouping changes feature
  and baseline identity, so baselines require the same mode or re-baselining.

### `src/render/chunks` and `src/output`

- `src/render/chunks.ts` is the one new internal render-layer module under
  `src/` and owns the buffered chunk assembly (not a public export; its
  declaration `dist/render/chunks.d.ts` is in the tarball). `renderRunChunks`
  builds one complete-string chunk array in document order from named
  producers: shell head/topbar/copy-live notice (`chunks.ts`), report header/
  toolbar/live-search/incident/baseline/triage/source strip, one complete
  chunk per feature, run hooks and footer (`report.ts`), analysis wrapper/
  header/matrix/status+run panel carrying the single report-size marker/
  environment/tags/run attachments/agent summary (`details.ts`), trends
  wrapper/header/table/notes/sparkline (`trends.ts`), then tail `</main>`,
  lightbox, i18n JSON script, exact inline client/baseline/print script chunks,
  third-party notice and `</body>\n</html>`. It is an in-memory array,
  explicitly not true streaming; retained chunk bytes equal the final report
  size. Feature chunks are flattened at creation (lone-surrogate-preserving
  UTF-16 code-unit round-trip) so the later UTF-8 byte sum does not hold both
  V8 cons-string pieces and flat copies at peak. The shared CSP helper hashes
  exact final inline script chunks in order; the shared fixed-point helper
  `reportSizeResult` in `details.ts` solves the size once, chunk assembly
  sums UTF-8 chunk bytes in one pass and replaces the sole marker once,
  matching the pre-change single-string `applyReportSize` oracle at digit, MiB
  and marker-in-user-content boundaries. Existing string views remain
  `.join('')` wrappers; the chunk path never calls them or builds full view/
  body/html strings. `CucumberHtmlStream` pushes the same chunks in order
  without joining; string APIs and `--pdf` join the same chunks once.
- `src/output.ts` keeps `writeAtomic` for string/byte outputs and adds
  `writeAtomicChunks(output, chunks)` for the CLI report-only path (predicate:
  `plan.report !== undefined && plan.pdf === undefined`, regardless of side
  outputs). It creates the output parent recursively, opens a same-directory
  `.<basename>.<uuid>.tmp` with `wx` and mode `0600`, converts each chunk to a
  UTF-8 `Buffer`, awaits writes serially and loops short writes until every
  byte is written (rejecting zero progress and wrapping it as a report write
  error), closes in `finally` before cleanup, removes the temp only after it
  was opened (suppressing close/cleanup errors to preserve the primary error),
  uses an explicit failure flag so thrown/rejected `undefined` still cleans up
  and rejects untouched, and renames on success. Only mkdir/open/write/close/
  rename filesystem errors are wrapped as `Cannot write report to <one-lined
  path>` plus optional code with `{ cause }`. On failure the previous report
  stays intact, no temp remains and later outputs are skipped; `--pdf` and
  string APIs receive joined identical HTML bytes.

### `src/cli/capabilities`

- Owns the schema-1 capabilities document that `--capabilities` prints: name,
  version, Node range, accepted input kinds in detection order, outputs (report,
  PDF, email, JSON summary, history, manifest, index and the `CiFormat` union),
  summary schema, locales, limits, defaults and exit codes.
- Limits and schema values come from the modules that enforce them; the version
  and Node range are pinned to `package.json` by tests, and the input and output
  lists are proven against the detector and the `CiFormat` union. The document
  is deterministic, has no timestamp or local path and stays under 4,096 bytes.

### `src/report/artifacts`

- Owns the schema-1 run manifest: the summary status, counts and attachments,
  the skipped-attachment count, the artifacts written before it (including
  `index` when `--index` is set) and the first 10 failed rows with their display
  URI and optional example coordinate; under
  `--details` rows may add the summary's optional positive `line`/`column`
  after `uri` while default manifest bytes stay unchanged.
- Relative paths are computed against the manifest file's directory and joined
  with `/`; an absolute artifact path is recorded as given only when no relative
  path exists, such as across Windows drives, and a relative one that cannot be
  expressed is a usage error before any write. The builder writes no file; the
  CLI validates the path, keeps the artifact ledger in write order and writes the
  manifest last through the shared atomic `0600` writer.

### `src/cli`

- `tolkira <input...> [--out <file>] [--static] [--pdf <file>]`
  `[--pdf-format a4|letter] [--pdf-paper <width>x<height>] [--pdf-timeout <ms>] [--pdf-header] [--pdf-page-numbers] [--pdf-footer <text>] [--pdf-sandbox] [--pdf-tagged] [--email <file>] [--email-limit <n>] [--email-errors] [--email-meta] [--json] [--details]`
  `[--fail-on <statuses>]`
  `[--ci github|azure|generic|markdown] [--ci-out <file>] [--history <file>]`
  `[--history-limit <n>] [--baseline <file>] [--manifest <file>] [--index <file>]`
  `[--attachment-root <dir>] [--playwright-group-by project|file] [--slowest <n>] [--redact-paths] [--capabilities] [--locale <tag>] [--title <title>]`
  `[--meta key=value] [--logo <file>] [--accent <hex>] [--max-size <mb>]`.
- Auto-detects Messages and legacy JSON by content, not by file extension.
- Directories are scanned for `.json`, `.jsonl`, `.ndjson` and `.xml`, then
  sniffed by content; duplicate paths are resolved and read once.
- A directory input excludes a previous output at the current run's explicit
  `--out` or `--ci-out` path, recognized by the tool's report/CI prefix, while a
  real supported input at the OS-resolved output target still blocks, including
  a `..` after a symlink or junction. The executor also filters `--pdf`,
  `--email`, `--history`, `--manifest` and `--index` defensively; those five
  are rejected before the scan when their resolved target is inside an input
  directory or equals a file input.
- `--details` is a boolean modifier validated before reads: it requires
  `--json`, `--ci`, `--manifest` or `--index` (else exit 2 naming the supported
  surfaces). The plan carries `details: true` only when set; summary and
  generate entry points receive it, while report, PDF, email and the stream do
  not render differently. Default paths and exit codes stay unchanged.
- Exit codes: 0 success (including failing tests without `--fail-on`), 1
  parse/render/input/write error, 2 usage error, 3 all outputs written but the
  `--fail-on` gate matched; precedence 2 > 1 > 3 > 0.
- Failing tests do not fail report generation; malformed input does.
- Writes atomically through a temporary file in the lexical output directory;
  a `..` after a link can place the temp beside the link, so a cross-device
  rename fails `EXDEV` and writes nothing.
- `--ci` may run without `--out`; `--ci-out` is a standalone atomic Markdown
  file and is rejected for GitHub, Azure and generic annotations. GitHub and
  generic annotations accept `--details` source locations; Markdown adds
  detail lines under the same flag.
- `--history` requires `--out`. It is validated like an output path (inputs,
  logo, `--out`, `--pdf`, `--ci-out`, `--email`, `--baseline`, `--manifest`,
  `--index` and input directories, even when missing), read once before
  generation and written after the HTML. `--history-limit <n>` requires `--history` and accepts a
  decimal integer from 1 to 365 (default 30); the same limit goes to read,
  generate and write. A history read or write failure exits 1 and names the
  file; a written HTML stays in place.
- `--baseline <file>` reads one earlier schema-2 summary, needs `--out`,
  `--pdf`, `--json`, `--ci markdown` or `--index`, and is validated against every input and
  output path before any read. A missing, unreadable, non-regular, oversized,
  invalid or wrong-schema baseline exits 1, names the file and writes nothing.
  The reader never rewrites it and the report and summary never embed its path.
- `--email` is an output: alone, with `--out`, `--json`, `--ci` or `--ci-out`
  (`--ci-out` still requires `--ci markdown`). It is validated like an output
  path and must not collide with an input, the logo, `--out`, `--ci-out`,
  `--history`, `--pdf`, `--manifest` or `--index`, and must not be written inside an input
  directory. `--title` sets the heading/suggested subject and `--accent` the top
  border, even standalone. `--email-limit <n>` accepts a strict integer from 1 to
  50 (default 5), requires `--email`, and invalid or missing values exit 2 before
  reads or writes; the plan carries `emailLimit` only when supplied, and
  `executePlan` passes `maxFailed` only when defined in both summary and
  generate modes. `--email-errors` is a boolean flag that requires `--email`
  and invalid usage exits 2 before reads or writes; the plan carries
  `emailErrors: true` only when enabled, and `executePlan` passes
  `includeErrors` only when enabled. `--email-meta` is a boolean modifier that
  requires `--email` (else exit 2 before reads/writes); the plan carries
  `emailMeta: true` only when enabled, and `executePlan` passes
  `includeMetadata: true` and `metadata: plan.metadata` only when enabled.
  `--redact-paths` is a boolean modifier (off by default) that works with every
  output surface, rejects value forms (`=false`/`=true`/`=1`/`=`) and
  `--capabilities --redact-paths` with exit 2 before reads/writes, and is
  forwarded to `generateOptions`, summary-only `summarizeRunFromResolved` and
  email options. Both `--email-meta` and `--redact-paths` are modifiers:
  `--capabilities` stays schema-1 byte-identical (neither flag is enumerated),
  and `--capabilities --email-meta` / `--capabilities --redact-paths` exit 2.
  The order is report, PDF, email, history, `--ci-out`,
  index, manifest, stdout. An email write failure exits 1, names the email path, keeps
  the report and skips later outputs; no temporary file remains.
- `--pdf <file>` is an output and can be the only one; the report HTML is then
  generated in memory. It composes with `--out`, `--email`, `--json`,
  `--ci`/`--ci-out`, `--history`, `--manifest` and `--index`. `--pdf-format
  a4|letter` selects the paper format (exact lowercase, default `a4`) and
  requires `--pdf`; invalid or missing values exit 2 before reads or writes.
  `--pdf-paper <width>x<height>` selects custom paper in millimetres (30 to
  5000 each, up to two decimals, lowercase `x`), requires `--pdf` and cannot be
  combined with `--pdf-format` (mutually exclusive, message names both, checked
  before value parsing, reads or writes, no precedence). Missing, option-followed
  or ambiguous argument values fail in `parseArgs`/`planCli` (plan message names
  `--pdf-paper` without syntax/bounds wording; full stderr appends `USAGE`);
  values reaching `parsePdfPaper` exit 2 with the exact syntax and bounds
  message, one-lined and before reads/writes. The plan carries `pdfPaper` only
  when set; `writePdf` forwards `{ paper }` and the no-option guard stays
  `undefined` when absent. Dimensions are used as given (orientation follows
  width × height; landscape is not a named option), narrow custom paper may wrap
  or clip wide matrices, and `preferCSSPageSize` keeps its semantics: the report
  declares no CSS page size, so the selected paper applies while caller HTML
  declaring `@page { size: ... }` still takes priority. `--pdf-timeout <ms>` requires `--pdf` and accepts a positive integer up to
  2,147,483,647; the value is passed to `renderPdf` as `timeoutMs`. `--pdf-header`
  and `--pdf-page-numbers` are booleans requiring `--pdf`; invalid/value forms or
  missing `--pdf` exit 2 before reads/writes, the plan carries `pdfHeader`/
  `pdfPageNumbers` only when enabled, header forwards `{ header: true, title }`
  with the resolved `--title` or `Tolkira report`, page numbers forward
  `{ pageNumbers: true }`, and no flags pass no new option keys.
  `--pdf-footer <text>` is a string option requiring `--pdf`: presence
  (including `--pdf-footer=`) is checked as `--pdf-footer requires --pdf` and
  exits 2 before reads/writes; missing, option-followed or ambiguous values fail
  in `parseArgs`/`planCli` with exit 2 naming `--pdf-footer` even with bare
  `--help` or `--version` (value-bearing help/version keep precedence). Empty,
  whitespace-only or sanitized-empty text is accepted with `--pdf` and treated
  as off; the plan carries own `pdfFooter` only when the flag is present
  (including `''`), and `writePdf` tests `footer !== undefined` so it forwards
  `{ footer }` without a truthy check and keeps default/undefined options when
  absent. The footer template is sanitized/capped/escaped like the header and
  never auto-adds a URL/date/path/title (caller-supplied text is literal and not
  path-redacted); `--capabilities` stays schema-1 byte-identical and rejects
  `--pdf-footer` with exit 2. `--pdf-sandbox` is an opt-in boolean modifier
  requiring `--pdf`: `--pdf-sandbox requires --pdf` exits 2 before reads/writes,
  value forms exit 2 naming `--pdf-sandbox`, and `--capabilities --pdf-sandbox`
  exits 2 with the capabilities-alone message. The plan carries `pdfSandbox`
  only when enabled; the `writePdf` guard tests `sandbox !== undefined` (plus
  `timeoutMs`/`format`/`paper`/`footer`/`header`/`pageNumbers`/`!tagged`, never
  `title`)
  and forwards `chromiumSandbox: true` only when enabled, so a lone flag builds
  `{ chromiumSandbox: true }` and the absent flag adds no key. The default launch
  stays unsandboxed (`--no-sandbox`); a sandboxed launch failure has no silent
  fallback and uses fixed single-line guidance naming non-root, Linux sandbox
  support (for example user namespaces), container and the omit option
  (root/container limits); raw Chromium detail stays on `cause`.
  `--pdf-sandbox` composes with `--pdf-paper`, `--pdf-footer`, `--max-size` and
  the post-write PDF size warning unchanged. `--pdf-tagged` is an opt-in boolean
  modifier requiring `--pdf` (`--pdf-tagged requires --pdf`, exit 2 before
  reads/writes); value forms exit 2 naming `--pdf-tagged`, and
  `--capabilities --pdf-tagged` exits 2 with the capabilities-alone message.
  The plan carries `pdfTagged` only when enabled; `writePdf` forwards
  `{ tagged: true }` only when enabled and a lone `--pdf-tagged` builds
  `{ tagged: true }` (absent adds no key), preserving every landed sibling
  option. A tagged render failure exits 1 with no silent untagged fallback and
  no second print; larger tagged PDFs use the unchanged post-write PDF size
  warning with no new cap or compression. The PDF is
  written atomically after the report and before the email, history, CI file,
  index and manifest; the path is validated against inputs, the logo, `--out`,
  `--ci-out`, `--history`,
  `--email`, `--manifest`, `--index` and input directories. A
  render or write failure exits 1, names the PDF path, keeps the report and
  skips later outputs; no partial PDF remains and a raw engine error is capped at
  one 500-character line. A missing optional engine exits 1 with install
  guidance. `--logo` and `--history` still require `--out`; the PDF-only route
  has no logo or Trends.
- `--manifest <file>` writes the schema-1 run manifest and can be the only
  output, so it satisfies the at-least-one-output check alone. It is validated
  against inputs, the logo, `--out`, `--pdf`, `--email`, `--history`, `--ci-out`,
  `--baseline`, `--index` and input directories before any write; an empty path exits 2.
  It is written last, after `--ci-out` and the index, through the shared atomic `0600` writer.
  A write failure exits 1, names the manifest path, keeps earlier outputs, skips
  later stdout and leaves no partial file.
- `--index <file>` writes a deterministic Markdown artifact index as a
  standalone output and can be the only output, a `--baseline` surface and a
  `--details` surface. Its body is the exact `--ci markdown` text for the same
  options plus `## Artifacts`; files requested before it are listed in write
  order (report, PDF, email, history, `--ci-out`) and a requested manifest is
  appended as a planned manifest link. Links are relative to the index directory
  with `/` separators and RFC 3986 percent-encoding for bytes outside unreserved
  characters; labels are escaped basenames capped at 200 code points. Write
  order is report, PDF, email, history, `--ci-out`, index, manifest, stdout;
  the index is atomic with mode `0600`. A cross-volume target (such as a
  different drive or UNC path) exits 2 naming `--index` before any read or
  write; collisions with inputs, the logo, `--out`, `--pdf`, `--email`,
  `--history`, `--ci-out`, `--baseline` or `--manifest` exit 2 before any write
  and an empty path exits 2 with `--index requires a file path`. A failed index
  write exits 1 with `Cannot write index to <path>` and optional code, keeps
  earlier outputs, skips manifest/stdout and leaves no temp or partial file. A
  later manifest write failure keeps the earlier index with its planned link
  and exits 1. `Index written to <path>` prints only when stdout is free.
- `--attachment-root <dir>` is repeatable, satisfied by any output surface, and
  bounds Playwright path-attachment reads to the validated real directories
  (replacing the default input-folder and cwd roots). Actions `--help`,
  `--version` and `--capabilities` return before validation; in the run branch
  empty values exit 2 with `--attachment-root requires a directory path` and
  other invalid values exit 2 with `Invalid --attachment-root "<one-lined
  value>". Use an existing directory.` right after option parsing, before
  conflict checks or `readLogo` and before any input content is read or output
  written. The normalized roots sit on `CliPlan.attachmentRoots` only when the
  flag was supplied; `executePlan` passes them to the resolved entry points only
  when present, so default calls and output bytes stay unchanged.
- `--capabilities` prints the schema-1 capabilities document and exits 0. It is
  handled after `--help`/`--version` and before every input or output check; an
  input or any other option exits 2 with the usage text and writes nothing.
- `--playwright-group-by project|file` accepts exact lowercase values; an
  invalid, empty or missing value exits 2 before any input read or output write.
  The value is validated with option parsing, stored on
  `CliPlan.playwrightGrouping` only when supplied, set on
  `ResolvedInputs.grouping` on the resolved inputs, and forwarded only to
  `parsePlaywrightJson`. Default `project` mode bytes stay unchanged; file mode
  changes feature grouping, and baselines need the same grouping mode or
  re-baselining.
- `--locale <tag>` requires `--out`, `--pdf` or `--email`, defaults to `en` and
  validates exact then primary-subtag matches (`de-AT` -> `de`) before
  generation. Unknown or empty tags exit 2 with `en, de`. The requested canonical
  tag reaches `<html lang>`; the JSON summary and CI text stay English.
- Warns before parsing, after option and path validation, when the filtered
  resolved inputs total at least 50 MiB. The resolved list is filtered first and
  the only pre-parse read is the 16-byte output-prefix check on an output
  candidate; the stat-only scan reads no content, and the filtered list goes to
  the scan and the loader. The warning is advisory, names no path and changes no
  output or exit code; a later parse or cap error still reports its own message.
- Warns when the report HTML (also on a PDF-only run) exceeds the shared
  `--max-size` threshold (default 10 MB), and after a successful PDF write warns
  when the written PDF exceeds the same threshold; the post-write block order is
  report HTML warning, PDF size warning, skipped-attachment warning.
- `node:util parseArgs`; no CLI framework dependency.

The CLI is a thin entry over one planning step and one execution step:

```text
src/cli.ts                  entry: USAGE, DEFAULT_IO, CliIO re-export, runCli, main guard
  ├── src/cli/capabilities.ts  capabilitiesJson (+ warnings.ts)
  ├── src/cli/plan.ts       planCli + CliPlan
  │     ├── src/cli/options.ts  CliOptions, planOptions, fail/fromError -> ../render/i18n.js
  │     ├── src/cli/args.ts     parseArgs + scalar parsers
  │     ├── src/cli/paths.ts    collision checks + manifest expressibility
  │     └── src/cli/logo.ts     logo handle/bounded read/type/content -> data URI
  └── src/cli/execute.ts    executePlan + CliIO + writers + stdout
        ├── src/cli/plan.ts (type import only)
        ├── src/cli/warnings.ts  warning thresholds and copy
        └── src/report/artifacts.ts  manifest builder and artifact ledger
```

- Dependency direction: `cli.ts -> {plan, execute, capabilities}`,
  `plan -> {options, args, paths, logo}`, `options -> {args, render/i18n}`,
  `execute -> {plan (type only), args, warnings, report/artifacts}`; `args` and
  `capabilities` read `warnings` constants, and `cli/warnings.ts` is a leaf.
  `plan` and `execute` are peers and never import each other's implementation.
- `planCli` turns argv and the process cwd into a validated `CliPlan` or a
  structured usage failure. It never writes, prints, mutates argv or uses the
  network. It reads filesystem metadata and the logo because the usage contract
  needs those checks; moving them behind execution would reorder observable
  errors. It also resolves `--help`, `--version` and `--capabilities`; `cli.ts`
  prints those bytes without a `CliPlan`.
- `executePlan` owns all reads, writes, warnings, stdout and the post-write
  `--fail-on` gate. It resolves the inputs once, reads history and baseline
  before the first write, writes the fixed sequence (summary: email, CI file,
  index, manifest; generate: report, PDF, email, history, CI file, index,
  manifest), builds
  the manifest ledger from the writes that actually happened, computes the
  optional `--fail-on` gate decision from the summary before writing the
  manifest `gate` block (`failOn`, `triggered`) when the flag is set, then after
  all outputs and stdout succeed writes the single unlocalized stderr line and
  returns 3 on a match (otherwise `plan.exitCodes.success`/0). `plan.writes`
  declares that order and must mirror it; the permanent tests pin the
  declared order and the executed order independently. Usage formatting stays
  in `cli.ts`.
- Usage and validation failures (exit 2) are planned in `plan.ts`; input,
  history/baseline read, render and write failures (exit 1) are caught in
  `execute.ts` and override the gate.
- Adding an output means: add the plan slot and usage checks, add the write
  call in `execute.ts` in the fixed sequence, add it to `plan.writes` in
  writing order, add its confirmation policy to `plan.stdout.confirmations`,
  add it to the manifest ledger, then extend the plan/execute and equivalence
  test matrix.

### `src/index`

Programmatic API:

```ts
renderReport(inputs, options): Promise<string>
generateReport(inputs, options): Promise<{
  html, summary, skippedAttachments, inputFiles, inputBytes, history?
}>
renderEmail(summary, options): string
renderPdf(html, options?): Promise<Uint8Array>
summarizeReport(inputs, options?): Promise<ReportSummary>
```

`generateReport` accepts `history`, appends the current aggregate run and returns
the appended list; `historyLimit` bounds that list (default 30, range 1 to 365)
and is passed to `appendHistory`. `renderReport` renders `options.history`
without recording a run and has no `historyLimit` option. `inputFiles` and
`inputBytes` are the unique report files that formed loader groups (including
validation-only files with no envelopes) and their total size on disk; inline
media inside a report file is part of that file, while external path attachments
are not counted. `RenderReportOptions.locale` is optional and reaches the
renderer through `renderOptions`; `de-AT` keeps its tag and uses the `de`
catalog. `RenderReportOptions.static` (default false) reaches the renderer the
same way and selects the script-free stacked form; `--static` needs `--out` or
`--pdf`. `CucumberHtmlStream` accepts the same options. `renderEmail` is the
synchronous email renderer; it takes a `ReportSummary` and validated options,
writes nothing and shares the translator. `renderPdf` takes rendered
report HTML, returns PDF bytes and launches the optional engine only when
called; it accepts `PdfOptions` (`timeoutMs`, `format`, `paper`, `header`,
`pageNumbers`, `title`) and writes no file. The CLI
resolves inputs once and drives the internal resolved entry points
(`generateReportChunksFromResolved`, `generateReportFromResolved` and
`summarizeRunFromResolved`) instead of re-resolving through the path-based
public functions; the report-only CLI path uses the chunk writer and never
joins `html`.

`BaselineRenderOptions extends RenderReportOptions` with
`baseline?: BaselineSummary`, `attachmentRoots?: string[]` and
`playwrightGrouping?: 'project' | 'file'`; `generateReport`, `renderReport` and
`summarizeReport` accept them, build one comparison and never read a baseline
file. `SummaryOptions extends BaselineRenderOptions` with `details?: boolean`
(default false) and is the `summarizeReport` option type.
`ReportFileOptions extends BaselineRenderOptions` adds `slowest?: number` for
`renderReport`; `GenerateReportOptions extends ReportFileOptions` adds
`historyLimit?` and `details?: boolean` for `generateReport`. `renderReport` takes
`ReportFileOptions` and has no `details` option; `CucumberHtmlStream` keeps
`RenderReportOptions`, so `details` and `slowest` never change stream HTML.
`attachmentRoots` is validated before input resolution (`undefined` keeps
defaults, `[]` denies all path attachments) and `CucumberHtmlStream` keeps
`RenderReportOptions`, so a fresh stream literal rejects the field; `slowest`
is validated before input resolution on the file APIs only. The internal
`renderRun` and the `renderHtml` wrapper take `RenderCallOptions` (extends
`RenderReportOptions`, run facts typed `never`); `CucumberHtmlStream` keeps
`RenderReportOptions`. All ignore a `baseline` key, so the stream's
same-input-same-HTML contract is unchanged. The package exports `BaselineSummary`,
`BaselineRenderOptions`, `ReportFileOptions`, `SummaryOptions`,
`GenerateReportOptions`, `SummaryEnvironment` and `SummaryCi`.

## Security

Test names, metadata, file names and attachments are untrusted input.

- Escape all text injected into the shell.
- Do not execute HTML/SVG attachments; render them as text or in a sandboxed
  viewer.
- Reject remote attachment URLs and external attachments; strip remote Markdown
  images. Reports must stay offline.
- Parse JUnit XML without DTD/external entity resolution; parser errors fail
  closed and `system-out`/`system-err` remain text attachments.
- Validate attachment media type and size fields, and enforce input/attachment
  limits (100 MB input, 50 MB per attachment, 100 MB total attachments). Decoded
  attachment byte accounting and both attachment caps are owned in
  `src/attachment.ts` and enforced by the sanitizer and Playwright adapter; the
  loader keeps its separate total-input cap.
- No network requests, telemetry or remote fonts.
- No path traversal when writing output or external attachments. Playwright
  path attachments are read only when their OS-resolved regular non-symlink
  target stays inside an allowed root (`--attachment-root`/`attachmentRoots`
  replaces the default input-folder and cwd roots; `[]` denies); non-local
  paths are rejected before filesystem access and the existing caps still
  abort.
- Logo reading (`--logo`) validates the extension, opens the path once
  read-only and non-blocking where supported, `fstat`s the opened descriptor as
  a regular file, rejects a known size over 2 MB, reads at most
  `MAX_LOGO_BYTES + 1` bytes in a loop (rejecting post-open growth), checks
  magic bytes on the bounded buffer, and closes the handle on every path. SVG
  uses a linear, backtracking-free prefix scanner over the first 1,024 bytes
  (optional XML declaration, optional DOCTYPE with quote and internal-subset
  tracking, repeated comments, then `<svg` with a word boundary) instead of a
  regex (CodeQL alert #1). A post-open path swap cannot change the opened
  handle. Directories, FIFOs, devices and non-regular symlink targets exit 2
  with `Logo is not a regular file.`; on POSIX, a socket fails closed at open
  with the OS error.
- The history sidecar is validated before use (schema version, field types,
  finite non-negative numbers, ISO 8601-shaped time with a zone, count totals),
  opened as a regular file, capped at 1 MiB on the descriptor and rewritten
  atomically. It stores aggregates only, so it cannot leak scenario names, step
  text, paths, tags or attachment content.
- The baseline summary is untrusted: strict UTF-8, a regular-file check before
  and after opening, a 10 MiB cap, prototype-key and depth rejection, no file
  reads, links or rewrites from its content, and escaped, control-stripped
  feature/name/example text in the panel. The path is never embedded.
- The email summary escapes the title, feature/scenario names, report name and
  opt-in metadata keys/values, ignores an invalid accent, wraps and caps long
  names, and contains no script, image, link or remote URL (metadata values
  stay escaped plain text, no links, with no ambient git/CI probing). Its path is contained: it cannot overwrite an input
  or the logo, or land inside an input directory. It is opt-in, written atomically
  and never sent.
- A restrictive CSP is injected into every report; `inlineScriptHashes` hashes
  the exact final inline script chunks in document order (skipping non-JS
  types, deduping first-seen, `'none'` for static reports), so escaped user
  script-like text cannot alter the hashes.

## Performance

- Messages are accumulated and validated before rendering; the renderer builds
  the view model once and the CLI report-only path writes an ordered array of
  complete HTML chunks through `writeAtomicChunks` without joining full view,
  body or html strings. This is buffered chunk assembly, not constant-memory
  streaming: the retained chunk buffer equals the final report bytes and is
  covered by the peak-RSS budget. String APIs and `--pdf` join the same chunks
  once; `CucumberHtmlStream` pushes the same chunks in order without joining.
- On the 2026-12-18 Windows/PowerShell reference host (Node v26.15.1,
  Playwright 1.65.1, Chromium 159.0.8154.6) the benchmark on commit `1aac2c9`
  against the approved §6 targets (protocol baseline `d7e3f11`; fixed-harness
  re-capture `eee6e6d` as the `--baseline` JSON) is byte-identical to the
  pre-change single-string renderer and meets every target: 5,000 Messages
  peak RSS 213.0 MiB (re-capture baseline 307.1 MiB; protocol baseline
  305.8 MiB), generation 571.9 ms, load 1,546.5 ms; 5,000 legacy 217.6 MiB,
  552.7 ms, 1,538.6 ms; 10,000 Messages 312.3 MiB (re-capture baseline
  452.6 MiB; protocol 447.5 MiB), 943.1 ms, 4,461.9 ms; 10,000 legacy
  310.1 MiB, 921.8 ms, 4,468.9 ms; all report SHA-256 values match and external
  requests are 0. Browser load is a no-regression ceiling because HTML bytes stay
  identical; see [`docs/research/performance-2026-12.md`](research/performance-2026-12.md)
  for the re-capture differences, samples, profile phases, the stop-rule check
  and review-fix bundle deltas on `c40431e` (+0.568 %, +1.082 % and +0.144 %,
  all within the 2 % stop).
- Attachment sizes are counted without decoding: base64 by encoded length and
  padding, identity by UTF-8 length, and Playwright path attachments by `stat`
  size before they are read.
- Legacy JSON is parsed once; inputs above 100 MB fail with a useful message
  rather than exhausting memory.
- The early input warning is one `stat` per filtered resolved file and reads no
  content; the resolved list is filtered first, the only pre-parse read is the
  16-byte output-prefix check on an output candidate, and the filtered list goes
  to the scan and the loader. It does not alter the loader's accounting. The
  loader keeps its per-file stat guard before reading, its content dedupe and the
  100 MB total cap on unique loaded content after dedupe and skip.
- Stress baseline: 1,000 scenarios / 3,000 steps render in about 0.15–0.2 s to
  1.4 MB; 5,000 / 15,000 in about 0.4–0.5 s to 7.0 MB. Timings vary with host
  load.
- The CLI/`generateReport` history path is capped at 1 MiB and a window of 1 to
  365 runs (default 30), so trend rendering is linear in at most 365 aggregate
  entries there; `renderReport` accepts the given list as-is. On the 2026-11-24
  reference host (Windows 11 Pro 10.0.26300, Node v26.13.1) the
  `test/fixtures/messages/second.ndjson` report was 184,775 bytes at 365 runs
  against 84,484 bytes at the default 30, a 100,291-byte difference, measured
  with `scripts/history-window.mjs`. Both are well below the 10 MB
  (10,485,760-byte) default `--max-size` threshold, so no size warning fires.
- `npm run bench:ansi` bundles `src/text.ts` with esbuild, strips fixed
  2,000-message clean and escape-laden corpora of about 2 KiB per message, and
  reports medians plus scan-only and character-append reference ratios. The
  fast-path ratio is the scan-only median divided by the production median; the
  slicing ratio is the character-append median divided by the production median.
  Higher is better for both. On the 2026-11-19 reference host (Windows, Node
  26.13.1) a coherent full run measured a 27.7 ms combined production median
  against the 500 ms budget, a 9.6x clean fast-path ratio (roughly 7-10x), and
  `outputIdentical: true`. Across the full runs on this host, including phases
  under heavy local load, the combined median ranged 23.4-78.9 ms and the clean
  ratio 6.3-9.6x (one noisier run 4.2x). The slicing ratio ranged 0.65-1.21x
  (one noisier run 3.47x) and is evidence only. A fast-path ratio of at least
  1.5x reports `keep`; below reports `review` without failing CI. A budget
  failure is investigated, never raised silently, and a budget change or
  fast-path removal is a separate change with its own reason. A full-mode
  combined median below 0.75x the largest corpus median fails the benchmark as
  an incoherent measurement (re-run once; if it persists, investigate the
  measurement order or host load); quick mode skips the check.
- Warn when the generated file exceeds 10 MB.
- External attachments are the escape hatch for large screenshots/videos.

## Testing

- Test layout and size ratchet: unit tests live under `test/<domain>/` mirroring
  `src/` (`attachment`, `baseline`, `ci`, `cli`, `compat`, `docs`, `email`,
  `history`, `i18n`, `input`, `pdf`, `render`, `report`, `summary`, `tooling`);
  non-e2e helpers live in `test/helpers/` (with workflow scanner helpers split
  under `test/helpers/workflow/`), Playwright specs are flat in `test/e2e/`
  with e2e-local `test/e2e/helpers.ts` and `*-helpers.ts` modules, and
  `test/fixtures/` stays frozen. No unit test or helper sits at the `test/`
  root. The size ratchet in
  `npm run hygiene` applies first-match soft/hard limits:

  | Class | Soft | Hard |
  | --- | ---: | ---: |
  | source (`src/**/*.ts`, `.cts`) | 600 | 900 |
  | unit `*.test.ts` | 800 | 1200 |
  | e2e `test/e2e/**/*.spec.ts` | 600 | 1000 |
  | helpers (`test/helpers/`, e2e helpers, stray specs) | 400 | 600 |

  Soft limits are advisory; hard limits fail hygiene (a file exactly at its
  hard limit passes). The pure ratchet lives in `scripts/size-ratchet.mjs`
  (wired into `scripts/check-hygiene.mjs`) with the allowlist data in
  `scripts/size-ratchet-allowlist.json`. `rootEntries.src` pins the 20
  allowed `src/` root basenames, `rootEntries.test` is empty, and generated
  `src/render/client-bundle.ts`, `src/i18n/catalogs.ts`,
  `src/render/styles.ts`, `src/i18n/locales/*.json`, `test/fixtures/**` and
  `package-lock.json` are exempt. `overLimit` pins the 14 tracked files still
  above their hard limit (`src/display-path.ts`, `src/input/legacy.ts` and 12
  unit tests) with `maxLines` ceilings that may only be lowered or removed;
  when a pinned file moves, also add its new-to-old path entry in
  `OVER_LIMIT_ORIGIN_BY_DEST` in `test/tooling/size-ratchet.test.ts` in the
  same commit and keep `maxLines` at or below its original ceiling.
- Unit tests: Vitest. Attachment byte counting, cap boundaries, the allowlist,
  fallback names, kinds and text presentation are pinned in
  `test/attachment/attachment.test.ts` and `test/input/sanitize.test.ts`; the
  model/summary cross-check keeps both consumers equal.
  `test/history/history.test.ts` pins the sidecar schema, validation, dedupe,
  retention and atomic write; `test/history/history-window.test.ts` and
  `test/cli/cli-history-window.test.ts` pin the configurable window, schema
  1/2 choice, 1 MiB prune and the CLI errors; `test/cli/cli-history.test.ts`
  and `test/render/render-trends.test.ts` cover the `--history` flow and the
  Trends view; `test/e2e/trends.spec.ts` covers the two-run browser flow at
  320, 390, 1440 and 200 % text zoom.
  `test/baseline/baseline-reader.test.ts`,
  `test/baseline/baseline-matcher.test.ts`,
  `test/baseline/baseline-summary.test.ts`,
  `test/baseline/baseline-lists.test.ts`, `test/ci/ci-baseline.test.ts`,
  `test/ci/ci-baseline-lists.test.ts`, `test/cli/cli-baseline.test.ts`,
  `test/render/render-baseline.test.ts`,
  `test/render/render-baseline-lists.test.ts`,
  `test/render/render-baseline-filter.test.ts` and
  `test/e2e/baseline.spec.ts`/`test/e2e/baseline-filter.spec.ts` pin the
  untrusted reader, two-pass identity, classification and reconciliation, JSON
  block and named lists, Markdown CI line and inert lists, panel/badges,
  conditional assets, change filter and the two-run browser flows.
  `test/email/email.test.ts`, `test/cli/cli-email.test.ts`,
  `test/email/email-catalog.test.ts` and `test/e2e/email.spec.ts` pin the
  email template, metrics, escaping, locale, size, CLI composition and
  600/320 px rendering. `test/pdf/pdf.test.ts`,
  `test/pdf/pdf-header-s18.test.ts`, `test/pdf/pdf-paper.test.ts`,
  `test/pdf/pdf-footer.test.ts`, `test/pdf/pdf-size-warning-api.test.ts`,
  `test/pdf/pdf-sandbox.test.ts` and `test/pdf/pdf-tagged.test.ts` mock
  `playwright-core` and pin the print options, sandbox launch/guidance, tagged validation/structure option, header/footer templates
  (including the 12 mm-inset combined footer row), title/footer
  escaping/sanitization/cap, validation, deadline, eager lazy images, HTTP(S)
  abort, cwd fallback, fonts/images, browser close, install errors and the muted
  byte-returning API without launching a browser;
  `test/cli/cli-pdf.test.ts`, `test/cli/pdf-header-cli-s18.test.ts`,
  `test/cli/pdf-paper-cli.test.ts`, `test/cli/pdf-footer-cli.test.ts`,
  `test/cli/pdf-size-warning.test.ts`, `test/cli/pdf-sandbox-cli.test.ts`,
  `test/cli/pdf-tagged-cli.test.ts` and
  `test/cli/pdf-size-warning-order.test.ts` pin
  `--pdf`/`--pdf-format`/`--pdf-paper`/`--pdf-timeout`/`--pdf-header`/`--pdf-page-numbers`/`--pdf-footer`/`--pdf-sandbox`/`--pdf-tagged`,
  order, paths, atomic binary write, option forwarding, failure and the post-write
  PDF size warning and its ordering; the
  Chromium-only `test/e2e/pdf.spec.ts`, `test/e2e/pdf-paper.spec.ts`,
  `test/e2e/pdf-footer.spec.ts`, the gated `test/e2e/pdf-sandbox.spec.ts` and
  `test/e2e/pdf-tagged.spec.ts`
  assert the real `%PDF`, page count, A4/Letter/custom
  MediaBox, 12 mm inset, German text and embedded screenshots, plus footer text,
  header/page-number footers, tagged structure markers and API/CLI parity.
- `test/input/path-identity.test.ts` pins the file-identity leaf directly:
  symlink, junction, case, dot-dot, alias-leaf, out-link and missing-tail rows
  on Windows and Linux, plus a structural pin that each of the four
  declarations exists only in `src/path-identity.ts`.
- `test/render/render-characterization.test.ts` holds the canonical
  full-document byte table: 9 fixture rows titled `Characterization`, the 10
  option-row hashes titled `Chunk parity`, the outline summary-minus-example
  pin and the default two-run Trends pin; `test/helpers/asset-pins.ts` shares
  the `CLIENT_SCRIPT_SHA256` and `REPORT_CSS_SHA256` pins, while
  `test/render/render-golden.test.ts` and
  `test/render/render-incident-html.test.ts` keep targeted golden, artifact
  and summary pins.
- Fixtures: cucumber-js legacy JSON, Behave 1.3.3 real runs (statuses, doc
  strings, tables and inline images), cucumber-jvm and cucumber-ruby real runs,
  and a hand-built Messages stream with passing/failing scenarios and
  attachments.
- Browser test per critical flow: render, search, open a screenshot, verify an
  HTML attachment does not execute, and open the email at 600 and 320 px.
- Security tests: XSS payloads in names/metadata, malicious attachment names,
  remote attachments, HTML attachments, CSP and offline asset checks.
- ISTQB-inspired edge cases: equivalence classes, boundaries, decision tables
  for statuses, state transitions for multiple runs.

## Toolchain

- Node.js 22, 24 and 26 in CI.
- TypeScript 7, ESM, with eleven strict checks and two programs: the
  server/test program with Node types and `tsconfig.client.json` for the browser
  graph with `types: []` and DOM only. `npm run typecheck` runs both.
- Build: `npm run build` cleans `dist`, runs the asset generators
  (`scripts/build-i18n.mjs` is pure Node; `scripts/build-styles.mjs` and
  `scripts/build-search.mjs` use esbuild), bundles the four JavaScript entry
  points with tsdown 0.23.11 (`dist/index.js`, `dist/cli.js`, the ESM
  compatibility shim and the CJS compatibility wrapper) and emits one
  declaration per `src` module in one `tsc -p tsconfig.build.json` pass. `esbuild` remains a
  development dependency for the style/search asset generators,
  `scripts/bench-ansi.mjs` and test harnesses; runtime dependencies and the
  optional `playwright-core` peer stay external and explicit.
- oxlint with the maximal config: correctness as error, suspicious, performance
  and pedantic as warning, type-aware rules through the pinned
  `oxlint-tsgolint`, and `--max-warnings=0`. Global exceptions are named in
  `.oxlintrc.json`; a per-line suppression carries its rule and a reason and is
  pinned by `test/tooling/tooling-config.test.ts`, so a silent weakening fails
  the suite.
- Oxfmt 0.80.0 for formatting, landed in isolated formatting-only commits;
  `format:check` ignores generated sources, the report CSS, fixtures, goldens,
  Markdown and `openspec/`.
- Vitest with a v8 coverage floor of 93 statements, 86 branches, 95 functions
  and 95 lines over `src/**/*.ts` minus the embedded browser entry; an empty
  test selection fails.
- Playwright for browser-level checks.
- LF checkout policy (`* text=auto eol=lf` in `.gitattributes`).
- `npm run check` runs i18n:check, assets, typecheck, lint, lint:dead,
  format:check, build and the coverage suite, in that order; CI and the release
  workflow call it unchanged.
- CI browser gate: Linux runs the Playwright matrix as three parallel project
  jobs (`chromium`, `firefox`, `webkit`), each installing only its own engine;
  macOS runs WebKit-only (`npx playwright install --with-deps webkit`) over the
  full WebKit project plus the build, `npm pack`, global tarball install and
  CLI report smoke. A `changes` job runs `scripts/change-scope.mjs` and exposes
  `docs_only`; docs-only changes (`**/*.md` or `openspec/**`) skip the browser
  jobs while `hygiene`, `check` and the other jobs still run, with fail-safe
  behavior otherwise, and `workflow_dispatch` always runs the browsers. Release
  tags are not narrowed: `release.yml` keeps the full release gates on
  `gate-linux` and `gate-macos` with all three engines and unfiltered
  `npm run test:e2e`.
- Container install smoke: `.github/workflows/container-smoke.yml` runs on
  `push` to `main` and `workflow_dispatch` only, without pull requests or a
  schedule (B-073), with `contents: read`, concurrency, pinned actions and one
  bounded Ubuntu job; it checks the packed tarball and runs the shared smoke in
  digest-pinned `node:22-alpine` and `node:22-slim` containers, with network
  access only for the install container and `--network none` for verification,
  non-PDF and no browser engine.
- Release package container smoke: the release `package` job runs
  `scripts/container-smoke.mjs` on the checked tarball after recording its
  SHA-256 digest and before SBOM generation and artifact upload, so an install
  or report failure stops the job before staging; no new job, permission,
  secret, action or artifact is added.
- CI security tooling: `.github/workflows/codeql.yml` is the committed CodeQL
  advanced configuration (`javascript-typescript` and `actions`,
  `security-and-quality`) on push and pull requests to `main`, a weekly Monday
  schedule and `workflow_dispatch`; both languages use buildless extraction
  (the default `none`) without the explicit `build-mode` input, which upstream
  `codeql-action` only supports for single-language-per-job workflows;
  top-level `contents: read`, job `contents: read`/`security-events: write`/
  `actions: read`, no secrets or `id-token`, and verified SHA pins
  (`actions/checkout` v7.0.1, `github/codeql-action` v4.39.7). The weekly
  schedule is the recorded B-073 override (kept as the only weekly job beyond
  Dependabot's existing weekly schedule); alerts appear
  under **Security > Code scanning**. GitHub default setup is a repository
  setting outside version control and cannot coexist with the advanced
  workflow; it is disabled for this repository (`state: not-configured`,
  verified by `GET /repos/Silasoa/tolkira/code-scanning/default-setup` on
  2026-12-22; see `SECURITY.md`). The advanced workflow run `50934069483` on
  `3e815ed` and S23 run `51088208895` on `d5908ac` succeeded with SARIF
  uploaded (an earlier run, `50931169267` on `d712cdc`, had failed SARIF
  processing while default setup was enabled). Current CodeQL alert inventory
  (GitHub API, 2026-12-22 after S23; 2 open CodeQL alerts): #3
  (`js/bad-tag-filter`, security severity high, `src/render/chunks.ts:32`, S21
  fix) and #6 (same rule, `test/helpers/baseline-s4-helpers.ts:52`, S23 fix)
  remain open only on the stale disabled default-setup dynamic instance from
  `d712cdc`; both current advanced-run instances are fixed and neither was
  dismissed. S23 fixed #7–#23/#34/#48–#50; #2/#4/#5 remain dismissed
  test-only; #1 (SVG logo ReDoS) remains fixed from S7; the 12 user-approved
  golden-fixture alerts #24–#33/#35–#36 were dismissed as `used in tests` with
  the recorded comment after post-push verification. Separately, Scorecard
  SARIF uploads added 11 open Scorecard code-scanning alerts #37–#47 (created
  2026-12-22T12:17:23Z: BranchProtection, PinnedDependencies ×6, Fuzzing,
  Maintained, CodeReview, CIIBestPractices); they remain separate Scorecard
  findings, not CodeQL/B-097 findings. Full paths and dispositions are in
  `SECURITY.md`, `docs/BACKLOG.md` (B-073/B-097) and
  `openspec/changes/ci-gate-agent-model/s23-evidence.md`. That is the
  2026-12-22 S23 snapshot: the 2026-12-23 S20-B read-only API re-check found
  15 open CodeQL alerts (stale default-setup #3/#6, twelve new
  golden-fixture numbers #88–#91/#93/#94/#96–#101 from S24–S26 fixture line
  shifts not covered by the prior dismissal approval, and high test-helper
  alert #87 on `test/pdf/pdf-header-s18.test.ts:94`) plus 10 open Scorecard
  alerts (#37–#43/#45–#47; FuzzingID #44 `state: fixed` after S22 fast-check
  tests). Full current inventory: `SECURITY.md` and `docs/BACKLOG.md` (B-073).
  `test/tooling/workflow-config.test.ts` and its five sibling
  `test/tooling/workflow-config-*.test.ts` files (the workflow contract scanner
  split into six bounded files, importing `test/helpers/workflow/*.ts`) scan
  every workflow for pins, checkout credentials, permissions and approved
  secret/token scopes and pin the CI browser matrix and docs-only skip; release
  job boundaries and the unfiltered full-matrix release gates live in
  `test/tooling/release-workflow.test.ts` and the Scorecard contract in
  `test/tooling/scorecard-workflow.test.ts` (folded out in S20 per the S11
  trigger; both pins stay unchanged); the CI `workflows` job runs actionlint
  1.7.12 and zizmor 1.33.1.
- OpenSSF Scorecard: `.github/workflows/scorecard.yml` runs on push to `main`
  and `workflow_dispatch` only (upstream-experimental for publishing; dispatch
  on `main`, enforced by the default-branch job guard) with no weekly cron
  (B-073 kept). `publish_results: true` publishes public results to the
  OpenSSF Scorecard API
  (`https://api.scorecard.dev/projects/github.com/Silasoa/tolkira`), viewer
  (`https://scorecard.dev/viewer/?uri=github.com/Silasoa/tolkira`) and badge
  (`https://api.scorecard.dev/projects/github.com/Silasoa/tolkira/badge`).
  Top-level permissions are `contents: read`; the single `ubuntu-latest`
  analysis job has `contents: read`, `security-events: write` and
  `id-token: write` (publishing OIDC only; no `actions: read` for this public
  repository), no secrets, env, defaults, containers, services or run steps,
  and uses only the approved verified pins (`actions/checkout` v7.0.1 with
  `persist-credentials: false`, `ossf/scorecard-action` v2.6.0 and
  `github/codeql-action/upload-sarif` v4.39.7) to upload `results.sarif` to code
  scanning. `fail_on_publish_error: false` keeps publish failures as warnings
  and Scorecard findings alone do not fail CI. Branch-Protection is expected to
  be reported while `main` is unprotected; no ruleset or branch-protection
  setting is changed.
- The package surface is checked from the packed tarball: `npm run
  package:check` builds, packs once, validates the required, unexpected and
  forbidden paths, then runs `publint --strict` and `attw` with the node16
  profile (the one `cjs-resolves-to-esm` ignore covers the ESM-only root). It
  runs in the CI package job and in the release, not in the local gate.
  `THIRD-PARTY-NOTICES.md` is a required root file in the tarball; it records
  the MIT notice of `@cucumber/tag-expressions`, bundled into the report
  client, `dist/index.js` and `dist/cli.js`, while the SBOM stays the external
  runtime tree.
- Release integrity: the non-privileged `package` job packs once, smokes that
  tarball, records its SHA-256, uploads the tarball plus digest as
  `tolkira-release` and uploads the SBOM; it runs with `contents: read` and has
  no npm token or OIDC. A separate non-build `attest` job after `package`
  (`needs: package`) runs with only `contents: read`, job-scoped
  `id-token: write` and `attestations: write` (no `artifact-metadata: write`;
  that scope is only needed for registry storage records with
  `push-to-registry`, which is not set) and has no checkout, `npm ci`, build,
  pack, package check, smoke, SBOM generation, secrets or `NPM_TOKEN`. It
  downloads the same-run `tolkira-release` and `tolkira-sbom` artifacts with
  pinned `actions/download-artifact` v8.0.2, verifies the tarball against the
  `package` job's digest output with `sha256sum -c -`, runs pinned
  `actions/attest` v4.2.2 twice with `subject-path` only for per-asset
  provenance (tarball and CycloneDX SBOM), copies each `bundle-path` output to
  `tolkira-<version>.tgz.sigstore.json` and
  `tolkira-sbom.cdx.json.sigstore.json`, and uploads both as
  `tolkira-provenance` (`if-no-files-found: error`, 14-day retention). The
  token-bearing `publish` job needs both `package` and `attest`, downloads that
  release artifact, verifies the tarball against the package job's digest
  output immediately before `npm stage publish` and stages that exact file
  with provenance. It has no project checkout or dependency install (`npm ci`)
  and no build, pack or SBOM step, keeps only `contents: read`,
  `id-token: write` and `NPM_TOKEN`, and waits on the `release` environment
  before it can use the token. An active `release-tags` ruleset
  blocks deleting or moving a `v*` tag, so a bad release needs a new patch
  version; runs for one tag queue instead of cancelling. npm 12.2.3 is pinned in
  both jobs, and no step packs a second tarball. The tag-on-main guard resolves
  `refs/heads/main` explicitly. The SBOM comes from the lockfile production tree
  (`npm sbom --sbom-format cyclonedx --omit=dev --package-lock-only`) and does
  not cover bundled code (B-075). The workflow never creates a GitHub Release;
  after explicit per-version approval the maintainer downloads
  `tolkira-provenance` and attaches the checked tarball, `.sha256`, SBOM and
  both `.sigstore.json` bundles, verifies online or offline with
  `gh attestation verify`, and attaches every asset to the manual draft
  before publishing. GitHub immutable releases are enabled (user-approved
  2026-12-22, executed by the coordinator on 2026-12-23 after release-workflow
  asset-before-publish ordering/read-back verification; post-enablement GET
  `{"enabled":true,"enforced_by_owner":false}` and applies only to releases
  published after enablement, not retroactively to existing releases). Live
  post-approval attestation verification remains task 21.5.
- Dev-only exact pins: oxlint 1.94.0, oxlint-tsgolint 7.0.2008, Oxfmt 0.80.0,
  vitest 5.1.1, @vitest/coverage-v8 5.1.1, knip 6.48.0, publint 0.3.25,
  @arethetypeswrong/cli 0.18.5 and tsdown 0.23.11 (development Node floor
  22.18+; its exact engines range is `^22.18.0 || ^24.11.0 || >=26.0.0`).
- Publish authentication: provenance comes from GitHub OIDC; the stage
  authenticates with a granular `NPM_TOKEN` and the maintainer approves with
  2FA. npm trusted publishing is not used for staged publishes and remains a
  future option.

## Key decisions

- [ADR 0001](adr/0001-hybrid-report-engine.md) — use official Cucumber
  components, build adapters and shell; superseded for rendering by ADR 0005.
- [ADR 0002](adr/0002-single-package-esm-node22.md) — one package, ESM,
  Node 22+.
- [ADR 0003](adr/0003-name-tolkira.md) — name origin and non-affiliation.
- [ADR 0004](adr/0004-normalize-to-messages.md) — normalise legacy JSON to
  Messages instead of maintaining two renderers.
- [ADR 0005](adr/0005-server-rendered-shell.md) — own the report shell; render
  server-side from a view model.

## Open questions

- How much metadata can be injected without forking the official template?
- Attachment externalisation for oversized reports in v0.1.1?
- Which legacy implementations are v0.1 must-haves vs. fixtures-only?
- Legacy outline `examples` reconstruction: needed for agents, or are expanded
  scenarios enough?
