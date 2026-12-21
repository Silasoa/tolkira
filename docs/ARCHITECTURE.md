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
`src/artifacts.ts` copies the summary status, counts and attachments, adds the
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

`--capabilities` is the discoverability door: `src/capabilities.ts` prints one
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
  keeps its own per-file stat guard before reading, its content dedupe and the
  100 MB total-input cap over unique loaded content after dedupe and skip.
- The early input warning is advisory: it can overcount identical content that
  the loader later dedupes and never replaces the loader's real error.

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

### `src/render`

- Server-renders the report model into one HTML file; no React runtime.
- Default Report tab: title, run metadata, pass-rate health panel, search,
  status filters, exception-first feature and scenario order, a triage index, a
  source strip for multi-file runs with unambiguous provenance, feature
  counts/proportion bars, fixed thumbnail gutter and scenario details. Scenario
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
  The separate measured scroll-offset script adds 170 B to every non-static
  report.
- Renderer module map (top to bottom; a module imports only lower layers, and
  same-layer modules never import each other — `report.ts`, `details.ts` and
  `trends.ts` are peers, as are `incident.ts`, `triage.ts`, `matrix.ts`,
  `tags.ts` and `ci.ts`; below them `scenarios.ts`, `steps.ts` and the
  `attachments.ts`/`baseline.ts` pair sit on three further layers, in that
  order): `html.ts` is the thin shell entry (`renderRun`, `renderHtml` and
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
  selection (`INCIDENT_STATUSES`), the cause classification and the incident
  panel, reusing the shared scenario detail builder exported by
  `scenarios.ts` and wrapping it in a copy scope; `scenarios.ts` owns the
  feature-row tree: backgrounds, rule blocks, outlines with their examples
  blocks, scenario rows, the shared detail builder and the row search text;
  `steps.ts` owns the step and hook leaf renderers — diagnostics, step
  parameter highlighting, data tables and run hooks; `triage.ts` owns the
  needs-attention index and source strip, taking the selected incident id as a
  parameter so its first incident link points at the panel; `matrix.ts` owns the
  feature-by-status matrix; `tags.ts` owns the tag overview rows, sort/cap and
  panel; `attachments.ts` owns image/text/video/log/file rendering; `ci.ts` owns
  the CI header and detail rows; `baseline.ts` owns the comparison panel
  (counts, New failures, Fixed and Not in this run lists) and the row badges,
  escaping untrusted text through `panelText`, and joins the precomputed change
  map by pickle id; `format.ts` owns
  status, duration, date, bar, count, health, pass-rate, tag and shared
  `scenarioLabel` helpers;
  `types.ts` owns the view-facing `RenderOptions` (`renderRun` fills
  `comparison` and both input counts from the loaded run), `DisplayStatus` and
  `OrderedFeature`.
  Two shared foundation modules carry localisation:
  `i18n.ts` owns locale resolution, the catalog translator and locale-aware
  number/percent/duration/date helpers, caching `Intl` formatters per translator;
  `client-i18n.ts` owns the browser formatter for the embedded `client.*` block,
  with every `Intl.PluralRules` category and numeric `#` parameters. `escape.ts`,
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
  type) and the incident panel live here; no new stylesheet. The baseline
  panel, named lists, badges and change-filter control live in
  `src/render/baseline.css`, minified into a second `BASELINE_CSS` constant and
  appended only when a comparison is supplied, so adding it does not change
  `report.css` or a report without a baseline; the 0.6.1 shell rules are
  separate.
- `src/render/search.ts` carries the tag-expression, URL-state and open-state
  helpers; `src/render/report-client.ts` is the browser script. Its incident
  change resolves the nearest `data-copy-scope` only for the failure text; the
  log copy keeps its attachment `details`. Expand/collapse scopes to scenario
  rows.
  `src/render/print-script.ts` is the static print lifecycle, imported only by
  `src/render/chunks.ts` and embedded as a CSP-hashed inline script after the
  client and conditional baseline script.
  `src/render/dom-contract.ts` owns the scenario data attributes, the shared IDs
  and the pure visibility decisions used by both the templates and the client.
  The report template adds `data-change` to classified scenario rows only when a
  baseline comparison is supplied and renders the localized baseline change
  `<select>` in the toolbar; the shared default client ignores both.
  `scripts/build-search.mjs` bundles `report-client.ts` and its helpers into
  one `CLIENT_SCRIPT` artifact in `src/render/client-bundle.ts`, and bundles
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
  adapter. Before scheme or path analysis a URL-specific normalizer removes
  literal BOMs and other `Cf`, ANSI/OSC/bidi and all `Cc`/line controls
  including tab, LF and CR (rather than replacing them with spaces), trims and
  normalises backslashes, so a prefixed or controlled `file:`/home/drive form
  cannot hide the scheme, root, drive or home segment. Analysis decodes and
  sanitizes in at most four bounded decode+sanitize passes plus up to four
  gap-only cleanup rounds (at most eight decode iterations): each pass removes ANSI/OSC escapes
  and `Cc`/`Cf`/`Zl`/`Zp` controls, including non-BMP `Cf` surrogate pairs as
  one unit, while retaining raw-start/end boundary maps; segments split only
  after ANSI/OSC removal so separators inside encoded OSC/CSI payloads cannot
  split mid-escape. Mixed literal/encoded escape components are paired in one
  pass when an encoded escape/terminator/separator component is present: the
  pre-decode trigger (`EI`) matches encoded `%07`, `%1B`, `%2F` and `%5C`,
  encoded C1 forms `%C2%9[08BCDEF]` (ST/C1 introducers), nested `%25` layers of
  those, literal ESC followed by an encoded ESC continuation (`%5B`, `%5C`,
  `%5D`, `%5E`, `%5F`, `%50`, `%58`; literal, mixed or adjacent
  percent-encoded bytes such as `%25%35%44`, or nested `%25` layers up to four
  passes), and literal ESC `[` or C1 CSI `0x9B` followed by any encoded CSI
  byte (`%[2-7][0-9A-F]` excluding `%7F`, so 0x20-0x7E) before the first
  literal CSI final byte (`0x40`-`0x7E`) or `%` (including an
  encoded final byte); the introducer `0x9B` is excluded from the interior so
  starts cannot overlap (linear scan); literal C1 `0x90`, `0x98`, `0x9B`,
  `0x9D`-`0x9F` or `ESC ]` alone does not trigger pre-decode. Thus an encoded OSC/CSI introducer with a literal slash/BEL/ST
  terminator and a literal introducer with encoded slash/terminator stay one
  escape span (`file:///home/a%C2%9D/\u0007lice/proj/login.feature` and
  `file:///home/a\u009D/%2F%07lice/proj/login.feature` display
  `proj/login.feature`), and literal ESC plus encoded continuations
  (`\u001b%5D`, nested `\u001b%255D`, `%C2%259D`), nested introducers,
  CSI-embedded encoded parameters/finals and sandwiched literal separators
  de-home the same way. Encoded C1 ST `%C2%9C` and nested `%C2%259C` pair
  literal introducers like other encoded terminators. A 7-bit ESC-introduced OSC
  terminates on BEL, ST (`0x9C`) or ESC `\`; 7-bit ESC-introduced DCS, APC, PM
  and SOS require ST or ESC `\` (BEL is payload), so an unterminated encoded
  DCS/APC/PM/SOS consumes the remainder and de-homes to an empty URI (UNC shows
  only its server), and an unterminated 7-bit ESC OSC (`%1B%5D`) likewise
  consumes the remainder (`file:///home/alice%1B%5D/proj/login.feature` displays
  empty). An 8-bit C1 introducer (`0x90`, `0x98`, `0x9B`, `0x9D`-`0x9F`; literal or
  encoded `%C2%90`/`%C2%9D`, etc.) without a terminator removes only its introducer
  byte and leaves the following text, so
  `file:///home/alice%C2%90foo/proj/login.feature` displays `proj/login.feature`
  and `//server/Users/alice%C2%90foo/proj/login.feature` displays
  `server/proj/login.feature`; an unterminated encoded `%C2%9D` OSC likewise
  removes only its introducer (`file:///home/alice%C2%9Dfoo/proj/login.feature`
  displays `proj/login.feature` and the UNC form displays
  `server/proj/login.feature`), while an unterminated 7-bit ESC OSC `%1B%5D`
  consumes the remainder (`file:///home/alice%1B%5D/proj/login.feature` displays
  empty and its UNC form displays `server`). Sanitizing between passes rebuilds
  per-unit maps so a decoded control/`Cf`/ANSI sequence removed from inside a
  `%XX` escape lets newly adjacent `%XX` units decode on a later pass within
  the four-pass cap; a decoded control that splits a percent escape
  (`file:///%6%078ome/<user>/proj/login%25252541.feature`) triggers that
  sanitize immediately so the restored `%XX` decodes within the same cap even
  when a four-layer decoy follows, while nested encoded escape introducers
  still batch their layers before the escape is paired; an escape span or
  partial introducer that splits a `%HH` candidate (`%6%1B8ome`,
  `%6%1B[0m8ome`, `%6%1B]0;x%078ome`, `%6%C2%9D8ome%07`, `%6%C2%9B;m8ome`)
  triggers the same immediate sanitize and preserves candidate hex digits: a
  minimal generic ESC with a hex final byte keeps that final byte (the
  introducer is removed), and a C1 escape whose leading bytes would otherwise
  consume the candidate hex digits is truncated to its introducer only when
  removing it whole would not complete a printable token byte; complete C1
  CSI/OSC and generic multi-byte escape spans are otherwise removed wholly, and
  a pass-cap sanitize that joins or removes raw pieces into a new decodable
  `%XX` runs up to four bounded gap-only cleanup rounds tracked independently of
  compact raw offsets, so `%25252541%\u001bx07%07` displays `%25252541`
  and `C:/Users/<user>/proj/%25252541%\u001bx07%07login.feature` displays
  `proj/%25252541login.feature` idempotently,
  residual percent encodings after the cap are emitted from kept raw spans to
  stay re-parse-stable (every authority-remainder segment still containing any
  syntactically valid `%HH` also uses kept raw slicing, a remote authority host
  slice with any residual `%HH` also uses kept raw spans so
  `file://x%2525252541y/a/b` displays `x%2525252541y/a/b`, a residual `%3A` colon
  that could complete a scheme or drive token is classification-changing and
  emits its kept raw span too),
  while `%FF` and other permanently invalid bytes/sequences stay opaque; an
  invalid fragment can decode on a later pass once removal makes its bytes
  adjacent valid `%XX` units (for example
  `file://alice%40localhost%2F%C3%07%A9/login.feature` displays
  `é/login.feature`). Separator insertion uses one linear precomputation of
  complete kept-token runs from kept, decoded, sanitized characters only,
  excluding removed spans and re-evaluating raw `%XX` text after decoding; an
  escape/control span containing `/` or `\` contributes a separator only when
  removal would merge kept non-separator text and never increments an existing
  separator run (`//`, `///` and `file:/span/` are guarded while a
  `file:<span>/userinfo@` marker is preserved). It joins `file:` and
  `[A-Za-z]:` tokens across spans and authority `localhost` hosts, and inside
  the authority token drops a span that reaches `@` before the next kept
  separator without inserting a separator so userinfo stays a unit (only in
  authority context, never path context; no fixed lookahead window or
  raw-slice lookahead for separator decisions). Span candidates inside a kept
  `%HH` escape join the token so the next bounded pass decodes the restored
  `%XX`; boundary slash candidates stay provisional and re-evaluate after all
  passes, adjacent slash-bearing removed spans preserve separator multiplicity,
  a span beside one adjacent kept separator forms `//` without extending
  existing `//`, `///` or `file:/span/` runs, and leading candidates needed for
  authority or a root are kept. A span inside an authority token's home prefix
  joins before the `@`/`localhost` exception, and trailing whitespace after
  `file:` does not block that token rule. Synthetic separators are zero-width
  in raw maps in both literal-base and decoded views; a post-home user token
  suppresses every contributed-separator candidate at every length and in
  every state until the region's next true kept separator, so no user suffix
  can leak through this contributed-separator suppression path (the separate
  malformed CSI-internal abort residual documented below is outside this path)
  at any prefix length or with dots, and a boundary gap directly after
  the user name over-drops the following segment as a deliberate privacy-first
  trade-off limited to malformed gap inputs (`file:///home/alice%1B%2F%07proj/login.feature`
  displays `login.feature`, `file:///home/alice%1B%2F%07login.feature` displays
  an empty URI, likewise for `Users`, drive, UNC and authority forms); a whole
  separator/whitespace run between removed escape/control spans (and a trailing
  separator run after an already swallowed separator) stays inside the removed
  gap instead of acting as a kept separator, so
  `file:///home/a\u001b[0m/\u0007lice/...`,
  `file:///home/a\u001b[0m//\u0007lice/...`,
  `file:///home/a\u001b[0m/ \u0007lice/...`,
  `file:///home/a\u001b[0m/\u0007/lice/...`,
  `file:///home/a\u001b[0m%2F%2F\u0007lice/...` and CSI-embedded encoded
  parameter/final forms (`\u001b[%30m/\u0007`, `\u001b[\u001b%6D/\u0007`, C1
  `\u009b%30m/\u0007`) cannot expose a post-home suffix through this
  contributed-separator path (the documented malformed CSI-internal abort
  residual remains separate); a swallowed separator
  after a complete pre-gap home marker still splits the marker from a following
  `.user`/` space+user` suffix (`file:///Users\u0007/\u0007.alice/proj/login.feature`
  de-homes) so `HP` cannot extend past the gap; a lone ESC, C1 CSI or
  malformed escape prefix does not consume the first ASCII
  letter of a `file:` or drive or home/`Users` token, with a bounded
  percent-aware token-start guard classifying `file:`, `Users`, `home` and
  `Documents and Settings`, and a drive-token base form `[A-Za-z]:[\\/]` whose
  letters, colon and separator may each be literal or percent-encoded (`%HH`;
  literal, single-layer, nested, adjacent and mixed percent chains are resolved
  up to the four-pass cap, including splits across controls or removable
  escapes; drive separators encoded `%2F`/`%5C`), matching per effective
  character: its literal and single-`%HH` fast path is allocation-free, while
  complex suffix resolution decodes a bounded 81-code-point window (at most 8
  kept characters per named-token letter, capped by the 81-code-unit raw slice)
  and may allocate, so mixed forms like `h%6fme`,
  `f%69le:`, `U%73ers`, `C%3A/` and
  `D%6f%63uments%20and%20Settings` keep their letter too; case folding is
  ASCII-letter only so controls and UTF-8 characters are compared exactly.
  Token-start and drive-predecessor decisions evaluate on the effective
  kept/decoded stream: controls, removable escape spans and fully consumed
  escapes are skipped (a consumed escape never supplies a predecessor), percent
  chains resolve up to four layers including adjacent `%HH` bytes and `%HH`
  splits across controls or escapes, and the decision follows the same
  canonical kept stream as sanitization (`a\u0007\u001b[a:/home/<user>/...`
  and `a%07%1B[a:/...` de-home, `x\u0007\u001b[0m%3A/...` matches
  `x\u001b[0m%3A/...`, `\u001b[0z\u001b[0m%3A/...` de-homes,
  `file:///\u001b[0h\u0007%6fme/...` de-homes, and marker tokens match across
  control, OSC/CSI and adjacent-percent splits); the preceding-unit fast path
  does not allocate on ordinary non-percent suffixes and complex decode uses a
  bounded 81-code-point window, and
  leading candidates are suppressed before a `file:` or drive token or an
  existing separator run of two or more. The escape scanner consumes a CSI final byte
  only in `0x40`-`0x7E` (a C0/C1 control or ESC aborts the CSI and the next
  escape is scanned separately; a non-BMP astral code point at the final
  position keeps its two-unit malformed consume), stops before a valid `%HH`
  percent escape instead of consuming `%` or a hex digit, and stops the
  parameter list before a colon immediately followed by `/` or `\`, so literal,
  C1 and malformed CSI prefixes preserve a following encoded scheme, drive,
  home, `Users` or leading-separator token (including
  `a\u001b[%3A/Users/...`, `a%1B%5B%3A/Users/...` and literal/encoded
  introducers before `/Users` or `/home`). The CSI final-byte retention matrix
  is explicit: named-token matches (`file:`, `Users`, `home`, `Documents and
  Settings`, literal, single-layer, nested, adjacent or mixed percent-encoded,
  including splits across controls or removable escapes) retain a matched
  letter final for bare CSI, C1 CSI, parameterized CSI and generic ESC alike
  only at a real token boundary: the final is not retained when the effective
  preceding stream continues an ASCII letter/token (duplicate-letter forms such
  as `h\u001b[0home` and `f\u001b[0fi\u001b[0fle:` do not duplicate letters), and
  retained finals of inner escapes are not visible to outer token-start matching; a
  drive-token match (`[A-Za-z]` followed by literal/encoded colon and
  literal/encoded `%2F`/`%5C`) consumes the final byte whenever the effective
  preceding unit — resolved through the same up-to-four-layer percent-decode
  chain (literal, single-layer, nested, adjacent or mixed `%HH`, including
  control/escape splits) — is an ASCII letter
  (`a\u001b[0m%3A/x` displays `x` as drive `a%3A/x`, `a\u001b[0m://host/path`
  displays `host/path`, `a\u001b[a:/home/<user>/proj/login.feature`,
  `a\u009ba:/Users/...`, `a\u001ba:/Users/...` and nested
  `%2561\u001b[0m%3A/home/<user>/...` de-home), and retains the final byte when
  no preceding effective ASCII letter exists so a token at path start still
  forms (`\u001b[0C%3A/Users/...`, `\u001b[0f%69le:/...` de-home). Non-letter
  final bytes, including `@`, are consumed with the escape span; a trailing `@`
  is not retained unconditionally, and a removed authority span containing `@`
  (for example an OSC payload or a `\u001b@`/`\u001b[0@`/`\u009b@` userinfo gap)
  is tracked by the authority position bitset (`AS`) and emits a synthetic `@`
  so userinfo stays a unit and its host split sees the delimiter; a synthetic
  authority `@` selects the compact literal raw base so literal authority maps
  stay aligned. Relative
  `path` and display raw slices follow
  final kept-character boundaries excluding removed raw spans, dropped
  separator gaps and trimmed edge bytes while preserving internal surviving
  encoded chunks. Internal control spans that contributed no separator are
  excluded from emitted raw slices too; every decoded escape checks raw
  contiguity, including single-byte decodes, so a decoded code point formed from
  non-contiguous raw bytes stitches only kept raw chunks or falls back to the
  decoded character. For an
  absolute path or file URL it consumes repeated leading `file:` prefixes (also
  encoded) with one cursor, removes an optional drive and a `/mnt/<drive>`
  mount, and removes the authority whenever the decoded sanitized leading prefix
  is `//` (literal UNC, `file://`, repeated-scheme, encoded or mixed
  slash/backslash forms). Authority parsing splits the decoded authority at the
  first decoded `/` or `\` into host and remainder, strips userinfo only from
  the host part (encoded separators directly before `@` remain userinfo),
  removes empty/`localhost`, turns a remote decoded host into the first path
  segment, and decoded backslashes in the authority count as separators before
  absolute checks and splitting; authority and path segments share the same
  single decoded representation and raw-start/end boundary map, so
  authority-derived text is not decoded a second time. Scheme, leading-root and
  drive-absolute status come
  from the full decoded and sanitized analysis text (the former first 65,536
  raw code units decoded classification window is removed, so tokens that fit,
  straddle or start beyond 65,536 raw code units behind an encoded-ignored
  prefix still classify): percent-encoded scheme characters, encoded prefix
  controls/whitespace/BOM, encoded leading authority separators and encoded
  drive colons/separators classify like literal forms while raw slices stay for
  display, and an encoded drive colon with a literal separator is
  drive-absolute. A compact manual, bounded, linear percent decoder uses
  typed-array raw-start/end boundary maps (`b` raw starts with
  wide/provisional bits, `a` raw ends) instead of per-group unit
  objects, a pre-scan that requires a syntactically valid `%XX` escape that
  actually decodes before allocating output (so `%FF`/`%C3`-only inputs
  allocate no offset map), one shared fatal UTF-8 decoder (BOM-preserving so
  sanitizer removal stays explicit) and a bounded 256-entry short raw-URI
  cache, runs at most four regular passes for analysis plus up to four
  gap-only cleanup rounds (at most eight decode iterations): invalid `%` escapes and invalid
  UTF-8 stay raw/literal on that pass, an invalid UTF-8 sequence freezes only its invalid leading
  bytes (in `%C3%28` only `%C3` freezes while `%28` can still decode, raw
  slices preserve `%C3%28` after literal separators and an encoded-separator
  authority remainder can render `%C3(`; permanently invalid `%FF`, overlong
  `%E0%80%80` and standalone continuation bytes that never gain a valid
  leading byte stay opaque while invalid fragments
  can decode later once removal makes valid `%XX` bytes adjacent) and resumes
  the following valid
  escapes so `%2F`/`%5C`/`%40` still resolve, `%2F`/`%5C` count as separators at every pass including a leading
  one, and `.`/`..` (also encoded and double-encoded, with trailing Windows
  dot/space canonicalized; all-dot+space segments skipped) are resolved before
  the home rule while a parent segment cannot cancel a home root. Each decoded
  segment is sanitized with the same ANSI/OSC/bidi/Cf/Cc removal and trimmed
  before emptiness, dot/`..`, home, drive and `file:` checks, so a
  control-only decoded segment is skipped instead of absorbing the home rule;
  raw slices are preserved only for display. Each segment classifies its kind
  once and reuses it in the dot guard and final home pass, keeping repeated
  `..` after a large home-like segment linear. It then drops every `Users`,
  `home` or `Documents and Settings` segment plus the following non-home
  segment wherever it occurs, repeatedly, including a trailing home segment;
  home matching canonicalizes trailing Windows dot or space characters, and
  adjacent home segments drop all adjacent home segments plus the next non-home
  segment. Display segments are sanitized and trimmed before joining;
  empty-display segments and drive-token or `file:`-prefix segments are dropped
  before joining so output is not re-parsed as a drive, scheme or absolute root
  and a relative result cannot begin with a scheme, drive or absolute marker.
  `displayUri` uses the `/features/` marker or the last three remaining
  segments, never a drive prefix, and is empty when nothing remains; the legacy
  adapter uses the marker or the last segment and `features/legacy-N.feature`
  when no URI or segment remains. Display text keeps its original encoding for
  surviving chunks after literal separators, an encoded-separator authority uses
  its single-decoded remainder, split separators render as `/`, and ordinary
  relative paths stay unchanged; `analyzePath` returns
  `{ absolute: false, path, parts: [] }` for a relative URI and `displayUri`
  single-line-sanitizes `path`; the result is idempotent and linear; memory and
  time ceilings run in fresh coverage-free child processes: each test case or
  `runPerfChild` call starts a new child, paired small/large timing measurements
  share one child where `__measured` warms once and reports the median of five
  runs, and only single-call rows (post-home splits and memory rows) are cold;
  timing ratios use a 100 ms floor under parallel/coverage load while absolute
  ceilings still bound regressions, mixed-undecodable guards use a same-child
  same-length map-cost control prefix without `%HH` and keep a ratio only for
  the overlong row (`%FF` ratio was non-discriminating and dropped), and raised
  ceilings carry inline cold-envelope and revert/mutation reasoning. A
  five-pass encoded home name stays raw under the four-pass cap and its
  following user segment can remain visible; a five-pass encoded authority home
  name or userinfo separator is likewise not recognized because authority text
  is not decoded twice; a malformed CSI aborted inside its parameters by a
  C0/C1/ESC control (`file:///home/a\u001b[%1b%30m/\u0007lice/proj/login.feature`)
  is scanned as the aborted CSI plus the next escape, so the following segment
  stays visible (`lice/proj/login.feature`); the scanner abort contract keeps
  this bounded and idempotent, and revisiting it requires a separate scanner
  redesign (all documented residuals in `LIMITATIONS.md`). Changed
  edge display URIs can differ from 0.8.0, so old baselines using one for
  repeated-row identity need re-baselining with 0.9.0. The report
  model keeps raw URIs for provenance and uses the display URI for an unnamed
  feature's heading; the renderer uses it for display URIs, the per-feature
  source label and copied failure text, suppresses a feature, matrix or triage
  source label or tooltip identical to the feature name, and shows the
  localized `report.unnamedScenario` fallback for an empty or whitespace-only
  scenario name.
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
  preheader or remote assets, so it makes no request and a standard summary stays
  under 100 KB.
- Shows the title/status, generation time, attempted pass rate as a percentage
  with a full-sentence note that skipped scenarios are not attempts, every
  non-zero status plus unexecuted, counts, feature/step/duration totals and the
  inline-attachment count labelled `Attachments in the run`, then the first five
  failed scenarios in summary order. The empty and all-unexecuted states are
  distinct. The heading, note and failed names wrap
  anywhere, and displayed names are capped at 200 characters with an ellipsis.
  The report note keeps only the basename, or states that no full report is
  attached.
- Uses the report translator for labels, percentages, dates and locale number
  formatting; email-local helpers render grouped digits (`8,509 bytes`) and
  durations as `12 ms`, `12.3 s`, `1 min 5 s` or `1 h 2 min`, leaving the report
  helpers unchanged. A validated accent becomes a border and invalid values are
  ignored. Exported as `renderEmail` with `EmailOptions`; the CLI and API produce
  identical HTML for the same summary, options and clock.

### `src/pdf`

- Opt-in PDF export: `renderPdf(html, { timeoutMs? })` returns the PDF bytes for
  already rendered report HTML; it writes no file and starts no server.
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
  every detail without a manual dispatch. Print options are `format: 'A4'`,
  `printBackground`, `preferCSSPageSize` and `displayHeaderFooter: false`. The
  load uses the `setContent` timeout; the font/image wait and the print are each
  bounded by an explicit five-minute deadline (`--pdf-timeout`/
  `PdfOptions.timeoutMs`), because `page.pdf` has no timeout option. The browser
  is closed in `finally` with a short close deadline.
- A fresh page has no CLI filter state; the browser print remains the filtered
  and landscape route. Chromium-only, A4 portrait in this slice. The accepted
  `--no-sandbox` risk is documented in `docs/PDF.md`; B-029 tracks the OS
  sandbox. See `docs/PDF.md`.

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
  read; the resolved seam receives already normalized roots.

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

### `src/capabilities`

- Owns the schema-1 capabilities document that `--capabilities` prints: name,
  version, Node range, accepted input kinds in detection order, outputs (report,
  PDF, email, JSON summary, history, manifest, index and the `CiFormat` union),
  summary schema, locales, limits, defaults and exit codes.
- Limits and schema values come from the modules that enforce them; the version
  and Node range are pinned to `package.json` by tests, and the input and output
  lists are proven against the detector and the `CiFormat` union. The document
  is deterministic, has no timestamp or local path and stays under 4,096 bytes.

### `src/artifacts`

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
  `[--pdf-timeout <ms>] [--email <file>] [--json] [--details]`
  `[--fail-on <statuses>]`
  `[--ci github|azure|generic|markdown] [--ci-out <file>] [--history <file>]`
  `[--history-limit <n>] [--baseline <file>] [--manifest <file>] [--index <file>]`
  `[--attachment-root <dir>] [--capabilities] [--locale <tag>] [--title <title>]`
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
  border, even standalone. The order is report, PDF, email, history, `--ci-out`,
  index, manifest, stdout. An email write failure exits 1, names the email path, keeps
  the report and skips later outputs; no temporary file remains.
- `--pdf <file>` is an output and can be the only one; the report HTML is then
  generated in memory. It composes with `--out`, `--email`, `--json`,
  `--ci`/`--ci-out`, `--history`, `--manifest` and `--index`. `--pdf-timeout <ms>`
  requires `--pdf` and accepts a positive integer up to 2,147,483,647; the value
  is passed to `renderPdf` as `timeoutMs`. The PDF is written atomically after
  the report and before the email, history, CI file, index and manifest; the
  path is validated against inputs, the logo, `--out`, `--ci-out`, `--history`,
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
- Warns when the report HTML (also on a PDF-only run) exceeds 10 MB.
- `node:util parseArgs`; no CLI framework dependency.

The CLI is a thin entry over one planning step and one execution step:

```text
src/cli.ts                  entry: USAGE, DEFAULT_IO, CliIO re-export, runCli, main guard
  ├── src/cli/plan.ts       planCli + CliPlan
  │     ├── src/cli/args.ts     parseArgs + scalar parsers
  │     ├── src/cli/paths.ts    collision checks + manifest expressibility
  │     └── src/cli/logo.ts     logo handle/bounded read/type/content -> data URI
  └── src/cli/execute.ts    executePlan + CliIO + writers + stdout
        └── src/cli/plan.ts (type import only)
```

- Dependency direction: `cli.ts -> {plan, execute}`, `plan -> {args, paths,
  logo}`, `execute -> plan` (type only). `plan` and `execute` are peers and never
  import each other's implementation.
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
called; it accepts `PdfOptions` (`timeoutMs`) and writes no file. The CLI
resolves inputs once and drives the internal resolved entry points
(`generateReportChunksFromResolved`, `generateReportFromResolved` and
`summarizeRunFromResolved`) instead of re-resolving through the path-based
public functions; the report-only CLI path uses the chunk writer and never
joins `html`.

`BaselineRenderOptions extends RenderReportOptions` with
`baseline?: BaselineSummary` and `attachmentRoots?: string[]`; `generateReport`,
`renderReport` and `summarizeReport` accept both, build one comparison and never
read a baseline file. `SummaryOptions extends BaselineRenderOptions` with
`details?: boolean` (default false) and is the `summarizeReport` option type;
`GenerateReportOptions extends BaselineRenderOptions` with `historyLimit?` and
`details?: boolean` for `generateReport`. `renderReport` has no `details`
option, and `CucumberHtmlStream` keeps `RenderReportOptions`, so `details` never
changes HTML bytes. `attachmentRoots` is validated before input resolution
(`undefined` keeps defaults, `[]` denies all path attachments) and `CucumberHtmlStream`
keeps `RenderReportOptions`, so a fresh stream literal rejects the field. The
internal `renderRun` and the `renderHtml` wrapper take `RenderCallOptions`
(extends `RenderReportOptions`, run facts typed `never`); `CucumberHtmlStream`
keeps `RenderReportOptions`. All ignore a `baseline` key, so the stream's
same-input-same-HTML contract is unchanged. The package exports
`BaselineSummary`, `BaselineRenderOptions`, `SummaryOptions`,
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
- The email summary escapes the title, feature/scenario names and report name,
  ignores an invalid accent, wraps and caps long names, and contains no script,
  image, link or remote URL. Its path is contained: it cannot overwrite an input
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

- Unit tests: Vitest. Attachment byte counting, cap boundaries, the allowlist,
  fallback names, kinds and text presentation are pinned in
  `test/attachment.test.ts` and `test/sanitize.test.ts`; the model/summary
  cross-check keeps both consumers equal. `test/history.test.ts` pins the
  sidecar schema, validation, dedupe, retention and atomic write;
  `test/history-window.test.ts` and `test/cli-history-window.test.ts` pin the
  configurable window, schema 1/2 choice, 1 MiB prune and the CLI errors;
  `test/cli-history.test.ts` and `test/render-trends.test.ts` cover the
  `--history` flow and the Trends view; `test/e2e/trends.spec.ts` covers the
  two-run browser flow at 320, 390, 1440 and 200 % text zoom.
  `test/baseline-reader.test.ts`, `test/baseline-matcher.test.ts`,
  `test/baseline-summary.test.ts`, `test/baseline-lists.test.ts`,
  `test/ci-baseline.test.ts`, `test/ci-baseline-lists.test.ts`,
  `test/cli-baseline.test.ts`, `test/render-baseline.test.ts`,
  `test/render-baseline-lists.test.ts`, `test/render-baseline-filter.test.ts`
  and `test/e2e/baseline.spec.ts`/`test/e2e/baseline-filter.spec.ts` pin the
  untrusted reader, two-pass identity, classification and reconciliation, JSON
  block and named lists, Markdown CI line and inert lists, panel/badges,
  conditional assets, change filter and the two-run browser flows. `test/email.test.ts`,
  `test/cli-email.test.ts`, `test/email-catalog.test.ts` and
  `test/e2e/email.spec.ts` pin the email template, metrics, escaping, locale,
  size, CLI composition and 600/320 px rendering. `test/pdf.test.ts` mocks
  `playwright-core` and pins the print options, deadline, eager lazy images,
  HTTP(S) abort, cwd fallback, fonts/images, browser close and install errors
  without launching a browser; `test/cli-pdf.test.ts` pins `--pdf`/
  `--pdf-timeout`, order, paths, atomic binary write and failure; the
  Chromium-only `test/e2e/pdf.spec.ts` asserts the real `%PDF`, page count, A4
  MediaBox, 12 mm
  inset, German text and embedded screenshots.
- `test/path-identity.test.ts` pins the file-identity leaf directly: symlink,
  junction, case, dot-dot, alias-leaf, out-link and missing-tail rows on Windows
  and Linux, plus a structural pin that each of the four declarations exists
  only in `src/path-identity.ts`.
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
  compatibility shim and the CJS compatibility wrapper) and emits all 74
  declarations in one `tsc -p tsconfig.build.json` pass. `esbuild` remains a
  development dependency for the style/search asset generators,
  `scripts/bench-ansi.mjs` and test harnesses; runtime dependencies and the
  optional `playwright-core` peer stay external and explicit.
- oxlint with the maximal config: correctness as error, suspicious, performance
  and pedantic as warning, type-aware rules through the pinned
  `oxlint-tsgolint`, and `--max-warnings=0`. Global exceptions are named in
  `.oxlintrc.json`; a per-line suppression carries its rule and a reason and is
  pinned by `test/tooling-config.test.ts`, so a silent weakening fails the
  suite.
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
  no npm token or OIDC. The token-bearing `publish` job downloads that artifact,
  verifies the tarball against the package job's digest output immediately
  before `npm stage publish` and stages that exact file with provenance. It has
  no project checkout or dependency install (`npm ci`) and no build, pack or
  SBOM step, and it waits on the `release` environment before it can use the
  token. An active `release-tags` ruleset
  blocks deleting or moving a `v*` tag, so a bad release needs a new patch
  version; runs for one tag queue instead of cancelling. npm 12.2.3 is pinned in
  both jobs, and no step packs a second tarball. The tag-on-main guard resolves
  `refs/heads/main` explicitly. The SBOM comes from the lockfile production tree
  (`npm sbom --sbom-format cyclonedx --omit=dev --package-lock-only`) and does
  not cover bundled code (B-075).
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
- [ADR 0003](adr/0003-name-tolkira.md) — name origin and preliminary
  clearance.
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
