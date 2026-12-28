# performance Specification

## Purpose

The performance capability defines the reproducible benchmarks and budgets that
keep Tolkira's hot paths honest across releases. It currently covers ANSI
stripping over large message sets and its fast-path comparison.

## Requirements

### Requirement: Benchmark ANSI stripping over message sets

Tolkira SHALL provide a reproducible benchmark for `stripAnsi` over large step
and hook message sets. The benchmark SHALL use deterministic, in-memory corpora,
SHALL exercise the production implementation and SHALL report per-corpus
measurements and the fast-path comparison.

#### Scenario: Fixed corpora

- **WHEN** `npm run bench:ansi` runs
- **THEN** it generates a clean corpus and an escape-laden corpus from fixed
  parameters, without fixtures, network access or random seeds
- **AND** every message is stripped with the production `stripAnsi`
- **AND** it reports message count, UTF-8 size, median time and throughput for
  each corpus

#### Scenario: Fast-path comparison

- **WHEN** the benchmark compares the production implementation with an
  otherwise identical scan-only reference on the clean corpus
- **THEN** both produce identical output
- **AND** it reports the fast-path ratio (scan-only median divided by production
  median, higher is better)
- **AND** it reports `keep` when the ratio is at least 1.5 and `review` below
- **AND** a `review` decision does not fail the benchmark by itself

#### Scenario: Chunked-slicing evidence

- **WHEN** the benchmark compares the production implementation with a
  character-append reference on the escape-laden corpus
- **THEN** both produce identical output
- **AND** it reports the chunked-slicing ratio as evidence

### Requirement: Enforce an ANSI stripping budget

The benchmark SHALL enforce a documented wall-clock budget for the fixed
production workload and SHALL fail with a clear message when the budget is
exceeded.

#### Scenario: Budget met

- **WHEN** `npm run bench:ansi` runs with the full corpus
- **THEN** the median of nine measured passes, each pass stripping both corpora
  once, completes within 500 ms
- **AND** the full-mode coherence guard passes
- **AND** the command exits 0 and prints the measurement document

#### Scenario: Budget exceeded

- **WHEN** the measured production median exceeds the documented budget
- **THEN** the benchmark exits non-zero and names the budget and the measured
  time
- **AND** it does not change the report HTML, JSON summary, CI text, CLI or the
  `npm run check` command

#### Scenario: Incoherent full-mode measurement

- **WHEN** the full-mode combined production median is below 0.75x the largest
  corpus median
- **THEN** the benchmark exits non-zero and names the combined median and the
  largest corpus median
- **AND** quick mode skips the check because its corpus is too small for a
  stable component comparison

#### Scenario: CI gate

- **WHEN** the Node 22 Linux check job runs
- **THEN** it runs the benchmark after the stress run
- **AND** a budget failure fails that job

### Requirement: Keep message stripping behavior unchanged

The benchmark change SHALL NOT alter `stripAnsi` output, the report HTML, the
JSON summary, the CI text or the CLI.

#### Scenario: Output equivalence

- **WHEN** the production fast path and the scan-only reference strip the clean
  and escape-laden corpora
- **THEN** their outputs are identical

#### Scenario: Existing contract

- **WHEN** the change is complete
- **THEN** the existing ANSI escape-family, control and fast-path tests stay
  green
- **AND** `npm run check` and `npm run test:e2e` stay green

### Requirement: Minify the embedded report stylesheet

The asset build SHALL minify `src/render/report.css` before writing
`src/render/styles.ts`. The generated `REPORT_CSS` SHALL be smaller than the
source, SHALL remain one embedded stylesheet and SHALL NOT require a runtime
minifier, network request, new dependency or split asset. The source stylesheet
SHALL stay the readable source of truth.

#### Scenario: Build output is smaller

- **WHEN** `npm run styles` or `npm run assets` runs
- **THEN** `REPORT_CSS` is minified and shorter than `report.css`
- **AND** it is semantically equivalent (selectors, declarations and rules
  preserved apart from minifier-safe merges)

#### Scenario: Layout unchanged

- **WHEN** the browser gate renders the report at 320, 390, 768, 1024 and
  1440 px, 200 % text and print
- **THEN** the layout and overflow behaviour are unchanged
- **AND** no console error is introduced

#### Scenario: Source remains authoritative

- **WHEN** a developer edits `report.css`
- **THEN** `npm run styles` regenerates the minified `styles.ts`
- **AND** the generated file is not edited by hand

### Requirement: Benchmark large report generation and browser load

Tolkira SHALL provide a reproducible benchmark for 5,000- and 10,000-scenario
reports using deterministic fixtures from `scripts/bench-compare.mjs`, a built
`dist/cli.js`, and the recorded Windows/PowerShell reference-host protocol. It
SHALL report generation wall time, peak RSS, output bytes and SHA-256, browser
load and context metrics with host identity, exact pins, built commit/version,
selected tools and fixture metadata.

#### Scenario: Deterministic 5,000 and 10,000 fixtures

- **WHEN** the benchmark prepares the 5,000- and 10,000-scenario Messages and
  legacy fixtures
- **THEN** the Messages fixture `meta` stays host-dependent (records the
  executing host's architecture, platform, OS release and Node version); no
  fixed cross-host Messages fixture hash is required, and fixture/report
  SHA-256 values are host-qualified and recorded in the host-qualified baseline
  manifest
- **AND** the 2026-12-18 capture on the Node v26.15.1 reference host records
  Messages fixture SHA-256
  `f619e84abd65f207da8b5b032236554b6ca65e4653dc6e9b5e144e1d5c9a0798` (5,000) and
  `fd98e1774026e68323e05bdaa41efd98544c7e87e0c451b6abe2f174e64b5a4a` (10,000)
- **AND** legacy fixture hashes are host-independent:
  `056a8f816dc9be0663ef02b1c20a7386d61f1c2e5df857ed6975dbefbca7802e` (5,000)
  and
  `026c4a73dfacded77f5b3df569c44a9a3f6a7879afd4eeb5472f82f4feb3dcf2` (10,000)
- **AND** the 10,000 fixtures record their feature/scenario/step/attachment
  counts and hashes (host-qualified for Messages, host-independent for legacy)
  before implementation
- **AND** fixtures stay in a temp workdir and are never committed

#### Scenario: Tolkira-only selection before setup and recorded metadata

- **WHEN** the benchmark runs a Tolkira-only selection (for example
  `--only=tolkira-messages,tolkira-legacy` or `npm run bench:report`)
- **THEN** the selected tool keys are resolved after argument parsing and
  before fixture/competitor setup
- **AND** a Tolkira-only run does not install competitors, does not write
  competitor runners and does not read competitor package versions
- **AND** competitor installation and runner writes happen only for selected
  competitor tools
- **AND** the benchmark records built Tolkira version and commit, selected tool
  keys, host identity fields, exact lockfile-resolved `playwright` and
  `playwright-core` versions, exact Chromium version from `browser.version()`,
  Node/npm versions, protocol run counts, and fixture counts and host-qualified
  fixture/report SHA-256 values (legacy fixture hashes host-independent)
- **AND** the results JSON parent directory is created recursively before
  writing `--out`
- **AND** the harness rejects non-Windows or non-PowerShell hosts before setup
  rather than producing incomparable measurements

#### Scenario: Tolkira-only generation measurement

- **WHEN** the benchmark runs the built CLI for each size and input format with
  one warmup and five measured runs
- **THEN** each run uses a fresh output directory and reports median and
  min–max wall time from process start to exit (including Node startup, input
  parsing, rendering and file write), with all five samples retained in the
  local results JSON
- **AND** peak RSS is `Process.PeakWorkingSet64` polled every 20 ms; output
  bytes are the final report file size; the per-run report file SHA-256 is
  recorded and deterministic Tolkira runs at one size/input hash the same bytes
- **AND** a Tolkira-only selection makes no network call during measured runs

#### Scenario: Browser load measurement

- **WHEN** the benchmark measures the generated report in Chromium
- **THEN** it serves the file from a local `127.0.0.1` server with
  `Cache-Control: no-store`, uses headless Chromium at 1440x900 with
  `--enable-precise-memory-info`, and records exact lockfile-resolved
  Playwright/Chromium pins
- **AND** it runs one warmup and five measured loads, each in a fresh incognito
  context with a warm browser, aborting and counting non-local requests
  (`externalRequests === 0` required for acceptance)
- **AND** time to finish loading is median Navigation Timing `loadEventEnd`,
  with first contentful paint, DOM content loaded, DOM node count, JS heap
  after load plus 500 ms, request count and all five samples also reported
- **AND** `transferBytes` is not a required metric, not validated by target
  evaluation and not part of the baseline manifest schema (known harness
  limitation); `externalRequests === 0` remains the network check
- **AND** `--skip-browser` is only for generation-only diagnostics and is
  rejected (exit 2) in target-evaluation/acceptance mode

#### Scenario: Recorded reference-host identity and another host

- **WHEN** the pre-change baseline and post-change benchmark results are
  recorded
- **THEN** the reference host identity tuple is exactly `software.cpu` (CPU
  model), `software.cores`, `software.totalMemoryBytes`, `software.os`
  (`os.version()` + `os.release()`), `software.platform` (`os.platform()` +
  `os.arch()`), `software.node`, `software.npm`, `software.playwright`,
  `software.playwrightCore` and `software.chromium`, with built Tolkira
  version/commit and selected tools recorded alongside
- **AND** the 2026-11-24 note is treated as historical 0.6.0 evidence only and
  is not used as the current baseline or target source; the fresh 2026-12-18
  baseline is captured on current HEAD and the recorded Windows/PowerShell host
  for both 5,000 and 10,000 and both input formats
- **AND** summary results, host identity, pins, host-qualified fixture/report
  SHA-256 (legacy fixture hashes host-independent) and
  sample ranges are recorded in `docs/research/` and reflected in the
  architecture/comparison docs; benchmark JSON/results with local paths or
  hostnames are not committed
- **AND** any host outlier keeps all five samples and a separate confirmation
  run may be recorded alongside but does not silently replace the protocol run
- **AND** on any Windows/PowerShell host whose identity tuple differs from the
  recorded reference host, the actual host and its own same-host pre-change
  baseline are recorded and comparison uses only the explicit relative ceilings
  in this spec at both 5,000 and 10,000; cross-host comparisons and non-Windows
  hosts are rejected

#### Scenario: Target-evaluation contract

- **WHEN** `--baseline=<json>` is passed with the benchmark
- **THEN** the baseline JSON is validated for protocol (`runs = 5`,
  `warmup = 1`, 1440x900 viewport, no-store server), 5,000 and 10,000 sizes,
  host identity tuple, fixture counts and host-qualified fixture/report hashes,
  report SHA-256 per evaluated fixture/size, built version, and exact
  Playwright/playwright-core/Chromium pins; validation failures (including
  `--skip-browser`) exit 2 before setup where possible
- **AND** an exact host-identity tuple match with the baseline selects the
  embedded approved reference-host target table; a mismatch fails evaluation
  (exit 1) and requests a same-host baseline
- **AND** browser results with five measured samples and `externalRequests === 0`
  are mandatory for every evaluated fixture/size; missing/error browser
  metrics or any external request fail evaluation
- **AND** post-change report SHA-256 equals the baseline report SHA-256 for
  each evaluated fixture/size (size alone is not byte identity)
- **AND** the results JSON contains an `evaluation` object with per-check
  baseline/target/observed/pass rows and failures, and per-check pass/fail plus
  overall `PASS`/`FAIL` lines are printed; exit code is 0 only when all checks
  pass, 1 for any missed target/hash mismatch/missing browser metric/external
  request, and 2 for usage/validation failures

### Requirement: Meet the approved 5,000 and 10,000 scenario targets

On the recorded Windows/PowerShell reference host using the 2026-12-18
same-host baseline, post-change results SHALL meet the approved target table in
`design.md` §6 for 5,000 and 10,000 Messages input; legacy JSON SHALL meet the
same no-regression ceilings, and report SHA-256 values SHALL equal the baseline.

#### Scenario: Target derivation rule

- **WHEN** a target is derived from the 2026-12-18 five-sample baseline
- **THEN** baseline median/min/max use the five measured samples; Messages peak
  RSS raw-byte derivation is `ceil(0.75 × baseline median bytes)` rounded up to
  whole MiB, and the whole-MiB table values in `design.md` §6 are the binding
  evaluation ceilings (evaluator converts `ceilingMiB × 2^20` bytes); Messages
  generation and browser-load targets are `max(ceil(1.10 × baseline median
  ms), ceil(baseline max ms))`
- **AND** legacy peak RSS uses the same raw-byte formula
  `max(ceil(1.10 × baseline median bytes), ceil(baseline max sample bytes))`
  rounded up to whole MiB as a binding evaluation ceiling (evaluator
  `ceilingMiB × 2^20` bytes); legacy generation and browser load use
  `max(ceil(1.10 × baseline median), ceil(baseline max))` in ms; report bytes
  must match same-host baseline SHA-256

#### Scenario: Targets met at 5,000 scenarios

- **WHEN** the post-change benchmark runs at 5,000 scenarios on the same host
  identity as the 2026-12-18 baseline for Messages input
- **THEN** the recorded peak RSS median is at most the §6 binding whole-MiB
  ceiling 230 MiB (raw-byte derivation `ceil(0.75 × baseline median bytes)`
  rounded up to whole MiB; evaluator compares against 230 MiB × 2^20 bytes)
- **AND** the browser load median is at most 1,742 ms (`max(ceil(1.10 ×
  baseline median), ceil(baseline max))` ms) with browser metrics present and
  `externalRequests === 0`
- **AND** the generation wall median is at most 1,171 ms (`max(ceil(1.10 ×
  baseline median), ceil(baseline max))` ms)
- **AND** the report file SHA-256 equals the 5,000 baseline report SHA-256
- **AND** the legacy 5,000 run is recorded with peak RSS at most the binding
  whole-MiB ceiling 340 MiB, generation wall at most 1,668 ms and browser load
  at most 1,784 ms (its own sample-aware ceilings) and report SHA-256 equal to
  its baseline

#### Scenario: Targets met at 10,000 scenarios

- **WHEN** the post-change benchmark runs at 10,000 scenarios on the same host
  identity as the 2026-12-18 baseline for Messages input
- **THEN** the recorded peak RSS median is at most the §6 binding whole-MiB
  ceiling 336 MiB (raw-byte derivation `ceil(0.75 × baseline median bytes)`
  rounded up to whole MiB; evaluator compares against 336 MiB × 2^20 bytes)
- **AND** the browser load median is at most 5,180 ms (`max(ceil(1.10 ×
  baseline median), ceil(baseline max))` ms) with browser metrics present and
  `externalRequests === 0`
- **AND** the generation wall median is at most 1,463 ms (`max(ceil(1.10 ×
  baseline median), ceil(baseline max))` ms)
- **AND** the report file SHA-256 equals the 10,000 baseline report SHA-256
- **AND** the legacy 10,000 run is recorded with peak RSS at most the binding
  whole-MiB ceiling 543 MiB, generation wall at most 1,164 ms and browser load
  at most 5,093 ms (its own sample-aware ceilings) and report SHA-256 equal to
  its baseline

#### Scenario: Target missed

- **WHEN** a recorded median misses an approved target
- **THEN** the shortfall is reported with the sample values and host evidence
- **AND** the change does not silently lower the target, weaken the measurement
  or claim success
- **AND** implementation follows the stop rule in the profile requirement
  instead of shipping a partial writer

#### Scenario: Another host

- **WHEN** the benchmark runs on a Windows/PowerShell host whose identity tuple
  differs from the recorded reference host
- **THEN** the actual host identity is recorded and compared only with its own
  same-host pre-change baseline and its own host-qualified fixture/report
  hashes using the explicit relative and whole-MiB rounded ceilings at both
  5,000 and 10,000 (including the 5,000 relative ceilings; no absolute
  reference target is applied)
- **AND** cross-host comparisons are rejected, and non-Windows/non-PowerShell
  hosts are unsupported and fail before setup

### Requirement: Profile before choosing the writer

Before adopting a production renderer change, Tolkira SHALL profile 5,000 and
10,000 scenarios and compare an in-memory buffered chunk-array prototype
(explicitly not true streaming) with the single-string renderer on the same
fixtures and host. The prototype SHALL be adopted only when bytes are equal,
all approved targets are met at both sizes, and the concrete complexity
criterion holds; otherwise the single-string renderer stays.

#### Scenario: Concrete complexity criterion

- **WHEN** the prototype complexity is assessed
- **THEN** there is no new runtime/peer dependency, public export/declaration,
  CLI flag, output schema, catalog, markup or CSS change; production changes
  stay in the existing internal renderer/output/run/CLI seam with at most one
  new internal module
- **AND** `dist/index.js`, `dist/cli.js` and
  `dist/compat/cucumber-html-reporter.js` each grow by no more than 2 % against
  pre-change build sizes (B-088 rule: diagnose expected-delta departures, hard
  stop above 2 %)

#### Scenario: Profile and prototype recorded

- **WHEN** profiling and the prototype comparison are completed
- **THEN** the record names phase timings (load/parse, index/summary, model
  build, view rendering, CSP/size post-processing, write), the dominant retained
  objects (input envelopes/index, view model, document strings) and prototype
  vs single-string medians for peak RSS, generation, browser load and retained
  chunk-buffer bytes (equal to final report bytes)
- **AND** the prototype comparison verifies byte-identical output on the same
  fixture before trusting its measurements and states that the chunk array is
  buffered rather than constant-memory streaming
- **AND** bundle sizes for the three built bundles are measured against the
  pre-change build with the expected per-bundle delta and 2 % stop recorded

#### Scenario: Stop instead of partial writer

- **WHEN** the byte-identical prototype fails byte identity, misses any
  approved target (peak RSS, generation wall or browser load) at either 5,000
  or 10,000, or fails the concrete complexity criterion
- **THEN** no partial writer is merged and the single-string renderer stays
- **AND** the profile, measurements and options (keep/rescope or separately
  approve a byte or model-lifetime change) are recorded in `docs/research/` and
  `docs/BACKLOG.md` and returned to the user

#### Scenario: No runtime dependency added

- **WHEN** the benchmark, profiling or writer implementation is complete
- **THEN** `package.json` runtime dependencies and peer dependencies are
  unchanged and the benchmark uses Node built-ins and the existing Playwright
  dev dependency only
- **AND** no CLI flag, public export, schema or new report feature is
  introduced
- **AND** built bundle growth stays within the 2 % stop rule for
  `dist/index.js`, `dist/cli.js` and `dist/compat/cucumber-html-reporter.js`

### Requirement: Keep existing report bytes and surfaces unchanged

Unless the user explicitly approves a report-byte change, the renderer/writer
change SHALL produce HTML byte-identical to pre-change output for every existing
input and option. All hashes in `test/render/render-characterization.test.ts`
(including the summary minus-example, two-run Trends and absorbed
option-variant rows) and both golden
HTML files SHALL stay unchanged; CSP script hashes and the
report-size marker value SHALL match current output.

#### Scenario: Characterization unchanged

- **WHEN** the change is complete without an approved report-byte change
- **THEN** all hashes in `test/render/render-characterization.test.ts` (including the
  summary minus-example, two-run Trends and absorbed option-variant rows) and both golden HTML files
  are unchanged and `git diff` shows no re-pin
- **AND** the default, static, German locale, baseline, history/Trends,
  attachment, empty-run and pairwise `static+locale`, `baseline+history`,
  `static+attachments` outputs are byte-identical to pre-change output

#### Scenario: Chunk producers and buffered chunk sequence equivalence

- **WHEN** the same run is rendered through the buffered chunk sequence,
  `renderReport`, `generateReport`, `CucumberHtmlStream` and the CLI report
  output
- **THEN** all outputs are byte-for-byte equal to each other, to the pre-change
  output and to the pre-change report SHA-256
- **AND** chunks are produced in document order by named producers covering the
  shell head/topbar/notice/main; report header/toolbar/live-search/incident/
  baseline/triage/source strip; each feature; run hooks; analysis
  wrapper/header/matrix/status+run panel/environment/tags/run attachments/agent
  summary; trends wrapper/header/table/notes/sparkline; and tail
  lightbox/messages/scripts/notice/close
- **AND** existing string views are `.join('')` wrappers over chunk producers,
  the chunk/CLI path does not call those join wrappers or build full view,
  `body` or `html` strings, and each chunk is a complete fragment that never
  splits a surrogate pair
- **AND** the chunk sequence is buffered in an in-memory array before writing
  with an explicit retained-buffer memory budget (final report bytes covered by
  the peak-RSS target), with no constant-memory/true-streaming claim

#### Scenario: CSP hashes and report-size marker

- **WHEN** CSP hashes are computed for a report
- **THEN** the shared helper hashes the exact final inline script content from
  the emitted `inlineScript()` chunks in document order, preserves non-JS type
  skipping, dedupe and first-seen order, and yields `script-src 'none'` in
  static mode
- **AND** escaped `</script`, script-like user content and non-JS JSON scripts
  cannot alter the CSP hashes, and CSP meta bytes stay unchanged
- **AND** the report-size label is computed from the summed UTF-8 byte lengths
  of all chunks plus the same five-round fixed-point rule and replacement as
  `applyReportSize`, replacing only the real marker once in the analysis chunk
- **AND** summed final chunk byte lengths equal the pre-change `applyReportSize`
  output byte length and the 10 MB warning uses that exact byte count

#### Scenario: Marker, scripts and UTF-8 boundaries

- **WHEN** user-controlled names, steps, descriptions or attachments contain
  the report-size marker text, `<script>`/`</script>` text, emoji or multi-byte
  UTF-8, CRLF line endings or lone surrogates, including across chunk
  boundaries and feature boundaries
- **THEN** dynamic text stays escaped/sanitised and only the real report-size
  marker is replaced once
- **AND** no chunk boundary splits a surrogate pair and the output bytes equal
  the single-string reference and `Buffer.byteLength(joined, 'utf8')` exactly
- **AND** report-size label fixed-point boundary cases (digit and MB boundaries)
  produce the identical value

#### Scenario: Surfaces and declarations unchanged

- **WHEN** the change is complete
- **THEN** summary JSON, CI, email, history, manifest, `--capabilities`,
  `--help`, `--version` and all error messages/exit codes are unchanged
- **AND** `dist/index.d.ts`, public export names/signatures and package runtime
  dependencies are unchanged
- **AND** no markup, CSS, catalog key, client bundle byte or report feature
  changes

### Requirement: Preserve atomic write and security boundaries for chunked output

When the CLI report-only path or a chunk-writer caller writes buffered HTML
chunks, it SHALL preserve the existing atomic temp-file semantics, cleanup and
error contract, and unchanged error text, exit codes, output order, warnings,
escaping and offline boundaries.

#### Scenario: Chunk write predicate and internal result shape

- **WHEN** the CLI executes a generate run
- **THEN** the chunked write path is used exactly when a report output is
  present and `--pdf` is absent, regardless of side outputs (`--email`,
  `--history`, `--ci-out`, `--manifest`, `--json`, `--ci`, `--max-size`,
  `--baseline`, `--locale`, `--static`, `--title`, metadata,
  `--attachment-root`)
- **AND** when `--pdf` is present or no report output exists, the existing
  joined-string path is used; `--pdf` and string consumers receive the joined
  chunks with byte-identical HTML
- **AND** the internal chunk result carries the chunk sequence, exact report
  bytes, summary, history, skipped-attachment count, input file count and input
  byte count; the string result joins the same chunks once with no duplicate
  load/render
- **AND** CLI mocks and tests cover the chunk result/writer alongside the
  existing string path, the report-present/PDF-absent predicate, side-output
  ordering and the 10 MB warning using the recorded report bytes

#### Scenario: Successful atomic chunk write

- **WHEN** the CLI generates a report through the buffered chunk path
- **THEN** the temp file is created in the output directory with mode `0600`
  and exclusive creation, receives chunks in document order via serialized
  awaited writes, is closed before rename, and is renamed to the output
- **AND** no temp file remains, the report SHA-256 matches the pre-change
  report bytes, and report size warnings, skipped-attachment warnings, output
  order and exit code are unchanged

#### Scenario: Writer failure cleanup and error contract

- **WHEN** rendering/chunk iteration fails after some chunks, or the filesystem
  open, write, close or rename fails
- **THEN** the temp file is created and removed only after it was opened; the
  handle is closed in `finally` before any unlink; the primary error is
  preserved and cleanup errors are suppressed
- **AND** render/iteration errors are rethrown untouched, while only filesystem
  errors are wrapped as `Cannot write report to <path> (<code>)` (existing
  optional-code format with cause) and exit 1
- **AND** no partial report is written and an existing report at the output
  path is unchanged
- **AND** output order is preserved with no later outputs (PDF, email,
  history, CI file, manifest) written

#### Scenario: PDF and string consumers get identical bytes

- **WHEN** a run includes `--pdf` or a caller uses the string-returning API or
  stream
- **THEN** the HTML string is materialised from the same buffered chunk
  sequence and is byte-identical to the pre-change HTML
- **AND** PDF rendering, mock arguments, paths, errors and output order are
  unchanged

#### Scenario: Escaping and offline boundary unchanged

- **WHEN** the existing XSS, malicious attachment, CSP and offline browser
  tests run after the change
- **THEN** escaping, attachment handling, no external requests, no telemetry
  and the single-file CSP remain unchanged
- **AND** no new network or file-read path is introduced by the writer
