# Changelog

All notable changes to Tolkira are recorded here. The format follows
Keep a Changelog and the project uses semantic versioning.

## [Unreleased]

### Added

- Opt-in PDF footer text via `--pdf-footer <text>` and `PdfOptions.footer`
  (B-022, `pdf-footer-text`, issue #49): literal footer text, sanitized and
  HTML-escaped with the header-title 200-code-point cap, off by default and
  empty treated as off; composes with `--pdf-page-numbers` (text left, page
  numbers right), existing `--pdf-paper`/`--pdf-header` and existing output options
  without changing default outputs.
- Advisory PDF size warning for `--pdf` output (B-028, `pdf-size-warning`,
  issue #50): after a successful PDF write, a PDF above the shared `--max-size`
  threshold (default 10 MB) adds one plain English stderr warning with its
  actual size and a reduction hint, without a cap, exit-code or output change;
  raising `--max-size` silences it.
- Opt-in Chromium OS sandbox for PDF renders via `--pdf-sandbox` and
  `PdfOptions.chromiumSandbox` (B-029, `pdf-os-sandbox`, issue #51): off by
  default with the default launch unchanged and unsandboxed (`--no-sandbox`), no
  silent fallback, fixed failure guidance, root/container limits and
  Windows/macOS OS-sandbox behavior; composes with `--pdf-paper`, `--pdf-footer`
  and the advisory PDF size warning without changing default outputs.
- Opt-in tagged PDF structure via `--pdf-tagged` and `PdfOptions.tagged`
  (B-027, `tagged-pdf`, issue #52): off by default and needs `--pdf`; Chromium
  best-effort tagged structure on supported Playwright/Chromium versions with no
  PDF/UA or WCAG compliance claim, no silent untagged fallback and no report HTML
  remediation; larger tagged PDFs can trigger the advisory `--max-size` PDF size
  warning; composes with `--pdf-paper`, `--pdf-footer`, `--pdf-sandbox` and
  existing outputs without changing default outputs.

### Fixed

- Shared email heading wrap (B-099, `email-default-wrap`): every rendered email
  now includes the shared base style rule `h2{overflow-wrap:anywhere}` (27 B);
  the failed-section heading wraps anywhere where rendered (including the
  German metadata-free default at 320 px/200 % text under wide DejaVu-like
  metrics) across locales, metadata states and failed or all-passed runs (an
  all-passed run keeps its no-failure heading). Only an empty run (no scenario
  rows) has no failed-section heading. A metadata-free empty run has no `<h2>`
  and carries the rule alone, while a rendered non-empty metadata heading uses
  the same rule. Metadata-free,
  metadata-off and empty/omitted-metadata default emails intentionally grow by
  the measured 27 B and equal the new default output; emails rendering a
  non-empty metadata block stay byte-identical to the pre-change baseline. No
  CLI flag, API option, catalog key or schema change; report, PDF, JSON, CI,
  history, manifest, index and capabilities bytes stay unchanged.

## [0.10.0] - 2026-12-31

Pre-1.0 minor release. JSON summary `schemaVersion` stays `2` and
`--capabilities` stays schema 1. Default report HTML bytes change intentionally
through the incident-density and report-polish markup, CSS, catalog copy and
client-script updates (characterization and golden snapshots re-pinned);
message text containing CR now strips CR consistently (CRLF becomes LF). Inputs
without CR or terminal controls keep their bytes; other machine surfaces stay
unchanged apart from version-bearing `--version`/capabilities/manifest outputs,
the documented CR normalization and opt-in fields when enabled. The local
packed release tarball measured **436,969 B** (106 entries, 0 `.map` files;
+4.89 % over the 416,596 B 0.9.0 baseline and +6.34 % over the 410,903 B 0.9.2
tarball, below the 10 % housekeeping limit).

### Added

- Opt-in email metadata block via `--email-meta` and
  `EmailOptions.includeMetadata` / `metadata` (#48, B-025): off by default,
  requires `--email`, renders explicit `--meta` entries between the metrics and
  failed list as sanitized, 200-code-point-capped, HTML-escaped plain text with
  no links under the localized `email.metadataLabel` (`Metadata` / `Metadaten`);
  empty entries are omitted, duplicate keys keep the last value and no git/CI
  ambient metadata is read. Default outputs stay byte-identical and
  `--capabilities` stays schema-1 byte-identical (the flag is a modifier, not
  enumerated); a typical 50-row email with typical metadata stays under 100 KB.
  The pre-existing German metadata-free default email 320 px/200 % overflow
  stays open under B-099.
- Opt-in producer-text path redaction via `--redact-paths` and `redactPaths`
  (B-068, `opt-in-path-redaction`): off by default; replaces home and absolute
  path tokens in failure/hook/run-hook/earlier-attempt messages, plain/text/
  log/HTML/JSON/uri-list/CSV attachment bodies, HTML `data-search` and copy
  actions, `--json` step messages, CI/GitHub/Azure/generic/Markdown and
  `--index` output and opt-in `--email-errors` snippets with the canonical
  display path or `[redacted-path]` when empty or unstable. Default
  report/JSON/CI/email/PDF/history/manifest/index bytes, raw envelopes,
  attachment counts/bytes/names/media and `--capabilities` stay unchanged. Path
  shapes only: no secret/token/credential redaction or OCR/media scrubbing;
  relative paths, network URLs (http, https, ftp and other non-`file:` schemes),
  `~/`, single-backslash roots and percent-encoded leading separators stay out
  of scope; host-retention forms are shortened with the canonical host kept
  while `file:` URL paths are in scope. The transformation is deterministic,
  idempotent and linear. Measured bundle growth for the redaction leaf moved
  `dist/cli.js` to 510,935 B (+3.06 % over the 495,783 B pre-change baseline;
  ceiling 521,153 B) and `dist/index.js` to 438,139 B (+3.59 % over the
  422,955 B pre-change baseline; ceiling 446,901 B); the maintainer approved
  that measured ceiling exception on 2026-12-31. Later 0.10.0 changes (CR
  stripping, incident density and report polish) moved the bundles to
  511,680/521,913 B (`cli`) and 438,884/447,661 B (`index`); the 0.10.0
  version bump adds 1 B and the pre-release CodeQL #120 copy-helper cleanup
  removes 3 B, for final release bundles 511,678/521,911 B and
  438,882/447,659 B.
- CI browser matrix and docs-only fast path (#46): Linux runs the browser gate
  as three parallel `chromium`, `firefox` and `webkit` jobs, each installing
  only its engine and running its project's full collected set; macOS
  `e2e-macos` runs WebKit only and keeps build, `npm pack`, global install,
  `--help` and the minimal-fixture smoke; docs-only changes (`**/*.md` or
  `openspec/**`) skip the browser jobs while `hygiene`, `check`,
  `check-windows`, `package` and `workflows` still run, and code, config, mixed,
  empty or unknown diffs plus `workflow_dispatch` run every browser job.
  No browser test is deleted, skipped or moved; `.github/workflows/release.yml`
  keeps the full three-engine `gate-linux` and `gate-macos` gates, and no new
  workflow, action or dependency is added.
- Container install smoke (B-053, #45): `scripts/container-smoke.mjs` (Node
  built-ins only) installs the checked `tolkira-<version>.tgz` into clean
  projects inside digest-pinned `node:22-alpine` and `node:22-slim` containers
  and verifies installed-CLI legacy JSON, Messages and JUnit reports with
  `--network none`, non-empty HTML markers, matching schema-2 summaries and
  Messages `--fail-on failed` exit 3. The release `package` job runs the smoke
  after digest recording and before artifact/SBOM upload; the standalone
  `.github/workflows/container-smoke.yml` runs on `push` to `main` and
  `workflow_dispatch` only. The non-PDF/no-browser scope is documented; no new
  dependency, action or tarball change was added by the change.
- Incident panel density (#43): the Report view gives the incident panel,
  needs-attention triage and scenario row distinct roles. The compact incident
  summary keeps identity, metadata (including the rule label when present),
  attempt/start/baseline facts and the failing step or hook label (or
  diagnostic/status lead) with no duplicate error preview; the reused
  `incidentCompact` detail keeps chronological steps/hooks, full errors once,
  diagnostics, tables, earlier attempts and copy actions without repeated
  `.detailMeta`. The triage stays a compact feature index (only features other
  than the incident lead keep the escaped 120-character failure-reason excerpt)
  and the incident row stays a compact `Shown above` link. Scripted non-
  screenshot text/JSON/URI-list/log incident attachments default to closed
  native `<details>` (screenshots/video/audio stay inline); scripted logs keep
  a visible sibling copy control; `--static`/print open disclosures and hide
  controls, and default no-JS keeps native closed disclosures operable. No new
  catalog key, script or dependency is added: `client.*` stays 21, the client
  bundle stayed 17,492 B (0 B growth at that change) and `REPORT_CSS` became
  46,298 B (+224 B); report/golden/asset pins were re-pinned from that measured
  pre-change baseline.
- Report filter, print and unit polish (#42, B-070): the native tag `<select>`
  keeps option values, `?tag=` state and the localized `report.tag` accessible
  name while exposing the full active tag via `title` (empty when inactive,
  synced on select, URL restore, clear and resets) and staying inside the
  viewport with no page overflow at 320 px / 200 % text; slowest rows carry
  `.slowestItem` with print `break-inside: avoid` while ordinary triage rows
  keep default print breaks; count/status pairs use a non-breaking separator and
  shared count containers wrap long labels; report-shell binary sizes label
  `MiB` (`format.megabytes`, `{count} MiB`, non-breaking space, 1 MiB threshold;
  exact bytes below and CLI `MB` wording unchanged); English `triage.lead` and
  `format.passedOfAttempted` use ICU plural grammar (German values unchanged);
  and `details.matrixHint` uses the reported-results copy with 320 px/200 %
  wrapping. Measured `CLIENT_SCRIPT` 17,487 B after the pre-release #120
  cleanup (17,490 B at polish, −2 B vs the 17,492 B pre-polish baseline; final
  −5 B vs that baseline and 13 B below the 17,500 B budget, 12 B strict
  margin), `REPORT_CSS` 46,394 B (+96 B: slowest print selector +13 B, grouped
  count wrap +60 B, matrix-hint wrap +23 B); no catalog key or declaration is
  added; at polish all 20 characterization hashes, both golden snapshots and
  report pins were re-checked and re-pinned in one inspected pass, and the
  later #120 cleanup changes 17 characterization values while the 3 static
  option hashes stay unchanged.
- Internal-seam template wording (B-088, docs only): added the maintained
  `docs/agents/internal-seam-template.md` (linked from `AGENTS.md` and
  `docs/README.md`) with the corrected per-bundle bundle-delta expectation:
  state the expected direction per bundle (a consumer bundle shrinks only if it
  carried both copies of the deduplicated code; esbuild rename cascades can move
  unrelated bytes), treat ±500 B per bundle as a diagnostic trigger (diagnose
  and record any leave; PCA runs) and a delta above 2 % per bundle as a hard
  stop. Acceptance criteria remain in `design.md` with `skip_specs: true`; no
  runtime, test, package or frozen archive changed.

### Fixed

- Copy helper unused result initializer (CodeQL #120): the legacy clipboard
  fallback in `src/render/report-client.ts` now declares `let ok: boolean;`
  (instead of an initial `false` overwritten in both `try` and `catch`), so the
  copy result is assigned before return with identical behavior: `execCommand`
  returns its boolean, any throw returns `false`, and `finally` still removes
  the textarea and restores focus. Fixed at the source, not dismissed.
  `CLIENT_SCRIPT` shrinks 17,490 -> 17,487 B (−3 B, SHA-256 `ce8f86cf…` ->
  `fb906f80…`); `REPORT_CSS` (46,394 B / `6b31180c…`) and `BASELINE_SCRIPT`
  stay unchanged; both consumer bundles shrink 3 B to final 511,678/521,911 B
  (`cli`) and 438,882/447,659 B (`index`), compat unchanged; parity report
  SHA-256 moves `72ef10f5…` -> `eba3e404…`, and both golden snapshots re-pin
  (`minimal.html` 75,075 B / `56074ccf…`, `attachments-presentation.html`
  79,385 B / `2cf87707…`), with 17 characterization hash values changed (the
  3 static option hashes stay unchanged), report/redaction pins and
  current-state docs updated. Alert #120 stays open from the prior
  analysis until the next CodeQL analysis on push; this source change is
  expected to close it.
- Consistent CR stripping (B-098, `strip-ansi-cr-fast-path`): the `stripAnsi`
  no-control fast-path probe (`ANSI_CONTROLS`) now includes CR (U+000D), so
  CR-only and CRLF/mixed text take the scan path and CR is stripped without a
  space like other C0 controls (CRLF becomes LF; tab, LF, the escape grammar,
  `renderAnsiLog` and public exports stay unchanged). Clean text stays
  byte-identical on the fast path and inputs without CR or terminal controls
  keep their bytes across HTML, JSON summary, CI and email. Deliberate pin
  updates: `Rule\rX` summary text becomes `RuleX` and Azure CRLF escaping
  becomes `%0A` (GitHub `%0D%0A` stays). `docs/AGENT-INTERFACE.md`, `docs/CI.md`
  and `docs/EMAIL.md` document the rule; `npm run bench:ansi` reports
  `outputIdentical: true`, `decision: "keep"` and a production median within
  the 500 ms budget; each bundle grew 43 B for the probe change (included in
  the measured 0.10.0 bundles above). The archive-time spec sync reconciles the
  main `cli-api` Azure wording with this behavior.

### Security

- Opt-in path redaction for shared reports (B-068): `--redact-paths` /
  `redactPaths` (file/summary/stream APIs and `EmailOptions.redactPaths` for
  snippets) limits home/absolute path leakage in producer text while keeping raw
  producer text the default evidence; path-only, no secret redaction and no
  media scrubbing.

## [0.9.2] - 2026-12-28

Patch release with internal structure work behind a deterministic size ratchet
and a refreshed README; no runtime or report behaviour changes.

### Added

- Deterministic file-size ratchet in `npm run hygiene` behind an internal
  `src/` and `test/` reorganization (#44): zero runtime behavior change; public
  TypeScript declarations, HTML report bytes, JSON summary, static output and
  browser script remain byte-identical.
- Explicit maintainer approval plus a written alternatives analysis for every
  new runtime or dev dependency package name in `AGENTS.md`, `CONTRIBUTING.md`
  and `openspec/config.yaml`.
- Refreshed README with a Node API quick start, shorter package description
  without a trailing period, and updated screenshots showing the current shell
  (#47).

## [0.9.1] - 2026-12-24

Patch release fixing the 0.9.0 report UX follow-ups and refreshing dependencies.
JSON summary `schemaVersion` stays `2`; static/server report markup and CSS are
unchanged, and default report HTML bytes change only through the updated
inline client script (and its CSP script hash and derived report-size footer),
not through the external dependency updates; summary JSON, CI, email and static
report HTML are byte-identical to 0.9.0.

### Fixed

- Baseline `?change=` filter awareness for both panels: the incident panel
  (`#incident`) now hides whenever its incident scenario row is hidden and the
  slowest panel hides under any non-`all` change filter, restoring on `All` when
  shared search/tag/status filters allow; static, no-JavaScript and unfiltered
  print output stay unchanged.
- Scenario deep links to a filter-hidden row (UI-6) clear conflicting `query`,
  `hide`, `tag` and `change` parameters once (preserving the hash and
  unrelated/case-variant parameters via `replaceState`), then reveal and focus
  the target row. Non-scenario hashes such as `#incident` never auto-clear
  filters, and links inside inactive tab panels never wipe filters.
- Deep-linking to the non-`<details>` incident scenario `<div>` row focuses the
  expanded `#incident` panel below the sticky top bar without adding `tabindex`
  to server markup.
- Report tabs initialize roving `tabindex` client-side so `Tab` enters the
  active tabpanel; Expand all and Collapse all act only on visible detail rows;
  static and server HTML and CSS are unchanged.
- German `report.slowestNote` singular is now
  `Das 1 langsamste Szenario nach Szenariodauer.` (ICU plural `one`/`other`);
  English is unchanged.

### Security

- Runtime dependency `fast-xml-parser` updated to `^5.12.2` (lockfile `5.12.2`,
  external and not bundled; CycloneDX SBOM components updated to
  `fast-xml-parser` 5.12.2, `fast-xml-builder` 1.3.4, `is-unsafe` 2.0.4 and
  `xml-naming` 0.3.1). The tarball keeps 97 entries with 0 source maps and
  `THIRD-PARTY-NOTICES.md` unchanged.
- Playwright `1.66.1` dev/optional-peer refresh: `playwright` and
  `@playwright/test` `^1.66.1`, optional `playwright-core` peer widened to
  `^1.65.0 || ^1.66.0`, the Playwright `>=1.66.0` Dependabot ignore removed, and
  a WebKit-only 120 s timeout for the 262 KB `<pre>` boundary test.
- Dev dependency `fast-check` updated to `5.0.1`; Dependabot groups only
  `minor` and `patch` **dev** updates (major updates open individual PRs;
  runtime dependencies are not grouped) with no version `ignore` rules;
  `npm audit` reports 0 vulnerabilities and 0 open Dependabot alerts.
  The local packed tarball measured 418,338 B (1,477,850 B unpacked, 97
  entries; +0.42% over the 416,596 B 0.9.0 baseline); the verified published
  release tarball is 418,347 B with 97 entries and 0 `.map` files.

## [0.9.0] - 2026-12-24

Pre-1.0 minor release. Per SemVer for pre-1.0 software, a minor release may
carry breaking changes; the breaking display-URI change below is listed
explicitly with its migration notes. JSON summary `schemaVersion` stays `2`.

### Breaking

- Display-URI analysis now follows the canonicalize-then-redact rule: absolute,
  `file:`, drive, UNC and authority display URIs emit canonical decoded visible
  text, and relative URIs with valid percent escapes, backslashes, controls or
  edge whitespace are canonicalized instead of staying byte-identical. Stored
  baseline URIs are re-normalised through `displayUri` when compared, so not
  every old baseline becomes a different identity: mismatches arise where the
  fallback feature changed or the old stored display text differs after
  re-normalisation. Old baseline fallbacks may still render stale user-name
  text until re-baselined with 0.9.0. Review and re-baseline affected baselines
  with 0.9.0; there is no automatic migration.
  - Migration: regenerate affected `--json` baseline summaries with 0.9.0 (write
    to a new path and pass it via `--baseline`; baselines are read-only and never
    rewritten automatically). Raw `ReportModel` URIs, attachment/log bodies and
    compatibility sidecar raw URIs do not change. Pre-1.0 minor versioning allows
    this breaking display change; `displayUri` is not exported as a standalone
    package API.

### Added

- `--details` and API `SummaryOptions.details?: boolean` opt in to additive
  schema-2 summary fields: count-only `warnings.skippedAttachments`, sanitized
  `environment` with a safe `ci` subset (`name`, credential-free http(s) `url`,
  `revision`, `branch`, `tag`; `remote` and `buildNumber` omitted), input-derived
  ISO timestamps, run-level `flaky`, and per-scenario `line`/`column` (where the
  input supplies them), `rule`, real `backgrounds`, `retries` and `flaky`. It
  also adds source locations to GitHub and generic CI annotations, `Warnings:`
  and `Retries:` lines to Markdown CI, and optional positive `line`/`column` on
  manifest failure rows. `--details` requires `--json`, `--ci`, `--manifest` or
  `--index` (otherwise exit 2 before reads/writes); with `--history` it also
  requires one of those four surfaces, because it adds the optional sanitized
  history `revision` described below. Without `--details` default summary, manifest and HTML bytes are
  unchanged; `--details` never redacts producer text.
- CLI-only `--fail-on <statuses>` gates CI on test outcome without a new API
  option: a comma-separated, duplicate-free subset of `failed`, `undefined`,
  `ambiguous`, `pending`, `skipped`, `unknown` (canonical order; `passed`, empty,
  whitespace, uppercase, unknown or duplicate tokens exit 2 before reads or
  writes). When an executed scenario's status or the overall run status matches,
  all outputs are written first, one unlocalized `tolkira: fail-on gate
  triggered (...)` line is written to stderr and the CLI exits 3. Non-manifest
  outputs and stdout are byte-identical to the same run without `--fail-on`;
  only the schema-1 manifest adds optional `gate: { failOn, triggered }`.
  Unexecuted rows never match by their individual `unknown` status alone.
  Exit-code precedence is 2 (usage) > 1 (input/write failure) > 3 (gate) > 0;
  without `--fail-on` test failures still exit 0. Capabilities `exitCodes`
  adds `gate: 3` under schema 1.
- Source-aware CI and `--ci generic`: with `--details`, `--ci github` error and
  warning commands add `file` (best-effort de-homed display URI relative to the
  report, not a guaranteed local file path), `line` and `col` properties when a
  positive source line exists, and `--ci generic` prefixes lines with
  `<display URI>:<line>[:<column>]: `. The new `--ci generic` format writes
  deterministic plain-text `tolkira: error:`, `tolkira: warning:` (capped at 50
  errors and 20 warnings with an omitted-count line) and one `tolkira: summary:`
  line to stdout; it is provider-neutral, always owns stdout, rejects `--ci-out`
  (Markdown-only) and rejects `--json` without `--ci-out` like GitHub/Azure CI.
  Capabilities schema-1 `outputs` adds kinds `ci-generic` and `index`, and
  manifest `artifacts[].kind` adds `ci-markdown` and `index` (schema stays 1).
- Baseline named lists and report change filter (`--baseline <file>`): schema-2
  summaries with `--baseline` add a `baseline` block (`status`, `counts`,
  `newFailures`, `fixed`, `notInThisRun` — lists sorted and capped at 50 — and
  per-scenario `change`). HTML adds localized named lists in the baseline panel
  (capped at 10 with an honest more note), new-failure/fixed row badges and a
  Baseline change filter (`All`, `New failures`, `Fixed`, `Changed`; `?change=`
  URL state combined by AND with search/status/tag; omitted in `--static`).
  Markdown CI adds `### New failures` and `### Fixed` sections after the
  `Baseline:` line (capped at 20 code-span entries each with a more note).
  `--baseline` requires `--out`, `--pdf`, `--json`, `--ci markdown` or `--index`.
  Without `--baseline` there is no baseline block, `change` field or baseline
  markup. Email stays current-run only (baseline email depth deferred).
- `--index <file>` writes a deterministic Markdown artifact index: the exact
  Markdown CI body plus `## Artifacts` with relative RFC 3986-encoded links to
  outputs written before it and a planned link to a requested `--manifest`.
  It can be the only output and is a baseline/`--details` surface, is written
  atomically with mode `0600` between `--ci-out` and the manifest, never lists
  itself or `--json` stdout, and rejects path collisions and cross-volume
  links at plan time before reads or writes.
- Additive schema-1/schema-2 contract fields: history schemas 1 and 2 accept an
  optional `revision` (1–200 code points; sanitized by the shared builder from
  `--details` environment/CI data, omitted when empty; the entry id includes it
  only when present, so default history ids and bytes stay unchanged).
  `readHistory`/`writeHistory` validate stored `revision` as a non-empty
  1–200-code-point string and preserve it verbatim (sanitizing on read is a
  deferred decision with a trigger). Capabilities and manifest stay schema 1
  with only the additive optional fields/kinds above.
- `--playwright-group-by <project|file>` on the CLI and `playwrightGrouping?:
  'project' | 'file'` in `BaselineRenderOptions` (`generateReport`,
  `renderReport`, `summarizeReport`) select Playwright feature grouping. Default
  `project` is unchanged; opt-in `file` groups each project+file pair into one
  feature named `project › file` (or the file without a project) with the
  describe path as rule labels and file fallback when there is no describe.
  Scenario URI, file, line, tags and order stay unchanged; summary `feature`,
  HTML grouping and baseline identity follow the mode. `CucumberHtmlStream` and
  the compatibility shim do not accept it (the shim warns and ignores an unknown
  `playwrightGrouping` option). Baselines require the same grouping mode on both
  sides.
- `--slowest <n>` on the CLI (strict integer 1–50, requires `--out` or `--pdf`)
  and API `ReportFileOptions.slowest` / `GenerateReportOptions.slowest` render an
  opt-in "Slowest scenarios" panel in the Report view (after incident and
  baseline panels, before triage): at most `n` executed, non-skipped scenarios
  sorted by duration descending, ties by display URI then raw scenario name,
  linking to the scenario anchors. It is omitted when no eligible row exists,
  stays visible in static, print and PDF, and is hidden by the shared client
  while a shared search/tag/status/preset filter is active. It is not a
  `summarizeReport`, stream, `renderHtml` or compat option.
- Email failure cap and error snippets: `--email-limit <n>` and
  `EmailOptions.maxFailed` (integer 1–50, default 5, `--email-limit` requires
  `--email`) set the listed failed-scenario count with existing localized
  `email.moreFailures` overflow text. `--email-errors` and
  `EmailOptions.includeErrors` (default off) add one unredacted producer failure
  snippet per listed row (ANSI/OSC/controls/bidi stripped, whitespace collapsed,
  200-code-point cap with ellipsis, HTML-escaped under localized `Error`/`Fehler`,
  empty messages omitted). Default email bytes are unchanged by this option
  itself and match 0.8.0 on inputs unaffected by S8/S9: S8 fallback feature
  names apply to featureless pickles or real features with a missing, empty or
  whitespace-only name and change `counts.features` (feature metric) and
  `scenario.feature` text, while S9 canonicalized `displayUri` changes email
  text where that fallback feature name derives from `displayUri`; 50 rows with
  typical long names/snippets stay under the 100 KB budget while escape-heavy
  names or messages can exceed it. Email still never sends mail and has no `.eml` draft,
  `--meta` content, image or logo.
- PDF paper format, header and page numbers: `--pdf-format <a4|letter>` and
  `PdfOptions.format?: 'a4' | 'letter'` (CLI exact lowercase, default `a4`,
  requires `--pdf`) map to Chromium A4 or US Letter with existing margins.
  Opt-in `--pdf-header` (`PdfOptions.header`, `PdfOptions.title`) adds a centered
  8 px escaped/sanitized title header (default `Tolkira report`, controls/bidi
  stripped, capped at 200 code points with ellipsis) and `--pdf-page-numbers`
  (`PdfOptions.pageNumbers`) adds a language-neutral `pageNumber`/`totalPages`
  footer. Both require `--pdf`, are off by default with unchanged default PDF
  options/bytes and never expose URL, date or local path. Custom paper size and
  custom footer text remain deferred.
- Collapsible "What happened" incident panel (S25): scripted non-static reports
  render a localized toggle button in the incident panel header (default
  expanded, in-memory expanded/collapsed state, keyboard-accessible, `aria-expanded`
  synced). `--static`, no-JavaScript, print and PDF views stay expanded. Server
  markup adds the toggle button to non-static reports, so non-static HTML bytes
  change while the default expanded appearance and static-mode markup stay
  unchanged.

### Changed

- Display-URI analysis now canonicalizes and then redacts once on a canonical
  stream of visible code points plus internal GAP tokens: fixed-point strict
  UTF-8 percent decoding with gap absorption, a terminal/control state
  machine (including the CSI drive-colon guard, unterminated 7-bit/8-bit
  strings consuming the remainder, and stripping controls, noncharacters and
  lone surrogates), and one gap-aware redaction pass shared by `displayUri`
  and `analyzePath`. Absolute, `file:`, drive, UNC and authority display URIs
  emit canonical decoded visible text
  (`file:///home/<user>/proj/caf%C3%A9.feature` -> `proj/café.feature`,
  `file:///home/<user>/proj/login%20x.feature` -> `proj/login x.feature`,
  invalid bytes stay literal). Relative paths are never
  home/drive/file/dot-redacted; they emit canonical visible text trimmed
  at both ends and return byte-identical only when the canonical visible text
  equals the input (including scheme-like `http://host/path`), for example
  `features/caf%C3%A9.feature` -> `features/café.feature`. Hidden
  authority home markers keep home-root meaning through the synthetic home
  pipeline, and an authority `@` fold is scoped with ordinary path `@`
  preserved where a home marker appears earlier (accepted privacy-first
  over-drops are documented in `LIMITATIONS.md`). Stored baseline URIs are
  re-normalised through `displayUri`, so mismatches arise where the fallback
  feature changed or the old display text differs after re-normalisation; old
  baseline fallbacks may still render stale user-name text until re-baselined,
  and there is no automatic migration. Raw model URIs, attachment/log bodies
  and compatibility sidecar raw URIs stay unchanged. The pipeline is linear
  (O(n) including malformed input), stateless and idempotent, with no pass cap,
  cache or recursion.
- Default CI text labels align across formats (S6): Markdown CI's counts table
  uses `Test time` instead of `Duration`, and GitHub, Azure and generic final
  count lines say `scenarios with results` (replacing `<total> scenarios:` and
  `0 executed scenarios`; also for empty and run-failed runs). Counts, caps and truncation are
  unchanged. Scripts matching exact CI text lines must update these labels.
  GitHub error title/message and notice text now strip ANSI/OSC and bidi
  controls and escape CR/LF as `%0D`/`%0A` (U+2028/U+2029/U+0085 as `%0A`) to
  prevent `::`/newline workflow-command injection; ordinary clean no-details
  GitHub bytes stay identical to 0.8.0.
- Featureless and blank-name fallback behavior (S8/B-069): Messages pickles
  without a `gherkinDocument` feature get one deterministic synthetic feature
  per source named `displayUri(uri)` or `Feature` when the display URI is empty
  (keyword `Feature`, no tags/backgrounds/description). A real feature with a
  missing, empty or whitespace-only name uses the same `displayUri(uri)`/`Feature`
  fallback resolved from its feature document's URI across HTML heading,
  detail meta, summary `scenarios[].feature` and baseline identity; named real
  features keep their name. Summary `counts.features` and `scenarios[].feature`
  include synthetic features. Empty or whitespace-only scenario names render
  localized `(unnamed)`/`(unbenannt)` in the scenario row, incident panel,
  triage, copy metadata and search while summary `name` stays raw. Ordinary
  named real-feature inputs with non-blank scenario names keep their behavior;
  old featureless/blank-name baselines need re-baselining (see Migration notes).
- Retried-scenario attempt label (S19/B-076): scenarios with rendered earlier
  attempts show localized `Final attempt` / `Letzter Versuch` in scenario detail
  and incident metadata instead of `Attempt: <n>`. Earlier attempts keep their
  positional labels and order; scenarios without rendered earlier attempts keep
  `Attempt: <n>` bytes; summary `attempt` stays the raw producer index.
- History I/O error details are flattened to one line (S23/B-085): history read
  errors and the reachable stored-schema write-peek I/O catch pass both the
  file path and error detail through `oneLine` (whitespace/control single-line
  form) instead of embedding raw newlines. Ordinary single-line messages are
  unchanged and the target history file is left untouched.
- Default non-static report HTML, shared CSS and client script bytes change for
  S24, S25 and S26 (plus their shared CSS): `CLIENT_SCRIPT` is 16,999 B
  (SHA-256 `a93999cb…`, cap 17,500 B) and `REPORT_CSS` is 46,074 B (SHA-256
  `45e90718…`); `BASELINE_CSS` (1,350 B) and `BASELINE_SCRIPT` (3,133 B) are
  unchanged. `renderIncident(..., staticMode = true)` markup is unchanged.
  Report HTML still embeds no package version string; the characterization
  report hash and default JSON summary/history/email pins without `--details`
  stay unchanged from their S26 values. Scripts or snapshot harnesses comparing
  full report HTML byte-for-byte must re-baseline to 0.9.0.
- Package surface and build budgets: `dist` has 74 declarations, 81 local
  `dist` entries and 97 packed tarball entries (source maps excluded), with no
  local files added or deleted versus the 0.8.0 release. Public type additions in
  `dist/index.d.ts` export `SummaryEnvironment`, `SummaryCi`, `SummaryOptions`
  and `ReportFileOptions` and widen `renderReport`/`summarizeReport` option
  types to additive `ReportFileOptions`/`SummaryOptions`; runtime exports are
  unchanged. Bundles at S20-B release preparation were `dist/cli.js` 492,729 B
  and `dist/index.js` 418,916 B (unchanged in size by the version literal bump;
  0.8.0 baselines were 423,054 B / 370,611 B) and compat bundles 18,696 B / 300 B.
  Temporary S14–S26 ceiling overrides (493,000/419,000 B over pinned 0.8.0
  `preChangeBytes`) are retired: all four bundle baselines re-baseline to the
  measured 0.9.0 sizes with standard `floor(preChangeBytes * 1.02)` ceilings
  (502,583 B cli, 427,294 B index, 19,069 B compat ESM, 306 B compat CJS).
  S28 pre-tag hardening re-baselined the measured build to `dist/cli.js`
  494,975 B / `dist/index.js` 421,162 B with ceilings 504,874 B / 429,585 B,
  then to the final post-CodeQL-#102-fixer values `dist/cli.js` 495,084 B /
  `dist/index.js` 421,271 B with ceilings 504,985 B / 429,696 B
  (compat baselines/ceilings unchanged; the S28 hard non-regression bounds
  502,583 B / 427,294 B were not exceeded).
  Runtime dependency package names and the bundled dependency set are
  unchanged (the external `markdown-it` range moved from `^15.0.3` in 0.8.0 to
  `^15.2.0`: `6c8b8ab` moved it to `^15.1.1`, then `5404900` to `^15.2.0`,
  then `^15.2.1` in S28 for the upstream nested-image/bracket ReDoS patch); new
  exact dev-only pins are `fast-check` 4.11.1,
  `@fast-check/vitest` 0.6.2 and `yaml` 2.9.1, so bundled components and
  `THIRD-PARTY-NOTICES.md` are unchanged.
- npm tarball excludes dev-only source maps (S28, 2026-12-24): `package.json`
  `files` replaces `dist` with the positive globs `dist/**/*.js`,
  `dist/**/*.cjs`, `dist/**/*.d.ts`, `dist/**/*.d.cts`, so the published
  package omits the three `dist/*.map` files (97 entries vs 100; ~416.6 kB
  local candidate vs 884,259 B, about 43% smaller than 0.8.0's 736,314 B;
  final published 0.9.0 tarball: 416,596 B, SHA-256
  `3272bd096d9971e7f05a62847aa24ed3e2b68b5dbe17dc6d079b695e2f39fa72`) with zero change to
  runtime bundles, declarations, `bin`, `exports` or report bytes. Local
  `npm run build` still emits all three maps and the `//# sourceMappingURL=...`
  comments, and stack traces behave the same in Node with or without
  `--enable-source-maps` (no warning when a map is absent). No separate GitHub
  Release source-map debug zip is published; sources are public on GitHub.

### Fixed

- Incident panel follows active filters (S24): in scripted reports the incident
  panel now hides whenever its scenario row is hidden by search, tag, status or
  failed-only preset filters (including combinations and URL-restored filter
  state) and reappears when that row is visible again. Static/no-JavaScript
  output keeps the server-rendered panel.
- UI audit bug-fix pass (S26): shared client behavior now normalizes whitespace
  in search queries, derives the detail-row search cap note from actual shown
  counts (pluralizing the existing `client.searchNote` English/German copy
  without adding catalog keys), focuses visible `<details>` summary deep-link
  targets correctly on fresh load without fighting reveal order, canonicalizes
  filter URL state without stray parameters or hashes (keeping unknown
  parameters and the hash), and hides the slowest panel while shared filters
  are active. Independent baseline `?change=` awareness in the baseline script
  and UI-6 auto-reveal of filter-hidden deep-link targets stay deferred with
  recorded triggers. CSS wrapping rules (`.triageCounts`, `.triage h2`,
  `.triageLead`, `.triageStatus`, `.triageScenarios a`) fix 320 px / 200% text
  overflow (including German slowest/triage headings and status labels).
- S22 parser property tests (`fast-check`) found and fixed real edge crashes
  without changing valid/default output bytes: malformed legacy JSON tag,
  argument, row, table or keyword shapes now fail with the legacy adapter error
  prefix (`Invalid legacy JSON in <source>: ...`) instead of a raw `TypeError`
  (and hook keyword probing stringifies safely), and Playwright feature-URI
  construction replaces lone UTF-16 surrogates in project/file names with
  U+FFFD before `encodeURIComponent`, preventing a `URIError`.
- S21 CSP inline-script hashing uses an HTML-compliant script end-tag scanner
  (`src/render/chunks.ts`) instead of a naive tag-filter regex, fixing CodeQL
  alert #3 (`js/bad-tag-filter`) so embedded script text cannot misbound the
  hashed script span. Existing default report and CSP hash bytes are unchanged.
- S28 pre-tag hardening: HTML `ci.url` and `--details` `environment.ci.url` now
  share one `safeCiUrl` rule (credential-free absolute `http(s)` URL without raw
  control or line-break characters; rejected URLs never appear in `href` or
  visible text, plain escaped `ci.name`, CI name row omitted when neither name
  nor safe URL exists, first raw non-empty CI block freeze kept); definition
  `source` is formatted once by shared `definitionSourceOf`
  (`${displayUri(uri)}:${line}` only for a positive safe integer line, else
  bare display URI, omitted when empty) across the report model, summary, HTML
  `.definitionSource` and scenario `data-search`; malformed legacy `arguments`
  entries/`content`, camelCase `docString.content`/`value` and step/element
  `keyword` now fail with clean `Invalid legacy JSON in <source>: ...` errors
  (no `TypeError:` prefix), exit 1 and write no output files.
- Dependabot (S28) ignores Playwright `>=1.66.0 <2.0.0` updates for `playwright`
  and `@playwright/test` only (no `playwright-core` ignore; `github-actions`
  entry untouched), keeping the existing 7-day cooldown and the `playwright`
  `^1.65.0` / `@playwright/test` `^1.64.1` / `playwright-core` `^1.65.0`
  manifest ranges and lockfile `1.65.x` versions.
- Test-only PDF header helper hygiene (S23 follow-up, `b51099a`): `templateText`
  in `test/pdf-header-s18.test.ts` replaces its tag-stripping regex with an exact
  linear `<`..`>` scan (plus a regression test for span wrappers and escaped
  markup text), fixing high-severity CodeQL alert #87
  (`js/incomplete-multi-character-sanitization`). Alert #87 was verified via
  read-only GET as `state: fixed` at `2026-12-23T20:56:02Z` after CodeQL run
  `51435711274` succeeded on `0164f68`; it was fixed in code, never dismissed via
  API. Test helper and test code only — no `src/`, runtime, report, summary or
  package runtime bundle change.

### Security

- Bounded logo reader and linear SVG prefix scanner (S7/B-078): `--logo` opens
  the logo once read-only and non-blocking where supported, `fstat`s the handle,
  rejects directories, FIFOs, devices and non-regular symlink targets with
  `Logo is not a regular file.` (POSIX sockets fail closed at open), rejects
  known size over 2 MB (`MAX_LOGO_BYTES` = 2,097,152 B; exactly 2 MB accepted),
  reads at most `MAX_LOGO_BYTES + 1` bytes in a loop (catching post-open growth),
  checks magic bytes on the bounded buffer and closes the handle on every path.
  The 1,024-byte SVG prefix check is a linear, backtracking-free scanner
  (optional XML declaration, DOCTYPE with quote/internal-subset tracking,
  repeated comments, `<svg` word boundary) replacing the ReDoS-prone regex and
  fixing CodeQL alert #1 (verified `state: fixed` on 2026-12-20). Valid logos and
  their report bytes are unchanged. A rare SVG internal-subset comment/PI
  containing an unmatched quote or `]` can be rejected conservatively (accepted
  limit in BACKLOG with a trigger).
- Display-URI privacy hardening (S9/B-067) closes encoded/control-obfuscated
  home-path leaks (`file:`, `Users`, `home`, `Documents and Settings`, mnt/drive
  markers, percent-encoded separators, CSI/OSC/DCS escapes, hidden authority
  home markers) while keeping producer failure/log/attachment bodies and
  compatibility raw URIs unredacted (B-068 still applies — review reports before
  sharing externally). GitHub annotation control sanitisation (above) blocks
  workflow-command injection from untrusted producer names/messages.
- CodeQL advanced configuration landed in S10 (`.github/workflows/codeql.yml`,
  `javascript-typescript` and `actions`, `security-and-quality`, buildless
  extraction, push/PR to `main`, `workflow_dispatch` and a weekly Monday
  schedule that explicitly overrides B-073's no-new-weekly-job preference).
  GitHub CodeQL default setup is disabled (`state: not-configured`, verified by
  API on 2026-12-22 and re-read on 2026-12-23); advanced and default setup
  cannot run together. OpenSSF Scorecard landed in S11
  (`.github/workflows/scorecard.yml`) on pushes to `main` and manual
  `workflow_dispatch` only with **no weekly cron**, top-level `contents: read`
  and one job with `contents: read`, `security-events: write` and job-scoped
  `id-token: write` (OIDC publishing only, no secrets), `publish_results: true`,
  `fail_on_publish_error: false`, SARIF upload to code scanning and the public
  OpenSSF Scorecard badge in README.
- S22 added bounded, fixed-seed property tests with `fast-check` 4.11.1 and
  `@fast-check/vitest` 0.6.2 (devDependencies only, runtime dependencies
  unchanged) for all four parsers: legacy JSON, Messages NDJSON, JUnit XML and
  Playwright JSON.
- `markdown-it` security refresh to `15.2.1` (S28; range `^15.2.1` in
  `package.json` and lockfile root, lockfile integrity
  `sha512-PCYTS+RkUhupN3irJZ6xM2abuE0cBdG+Ppyxf+UTOd6t5m4zCS+iBcy2tkOSPmSxcpYRR7VvdIKP1HIf23GbrQ==`).
  Upstream 15.2.1 fixes slow parsing of deeply nested images and brackets,
  adds a 999-code-point reference label limit and a silent-mode linkify fix.
  `markdown-it` stays an external never-bundled dependency (bump alone changes
  bundles by 0 B); bounded ReDoS and output-safety acceptance guards cover
  nested image/bracket descriptions through `renderDescription`/`renderReport`.
- Published npm tarball surface reduction (S28): dev-only `dist/*.map` source
  maps are no longer shipped in the npm package (97 entries, ~416.6 kB; final
  published tarball 416,596 B, byte-identical to the CI `package` tarball) and
  `verifyPackList` fails `package:check` if any packed `.map` path appears;
  local builds still emit them for debugging. No separate source-map debug zip
  is published in GitHub Releases.
- S23 CodeQL security and test-hygiene pass: B-095 replaces path re-open races
  with handle-based bounded reads in `src/input/load.ts` (shared
  `readCappedText` single-handle helper) and `src/compat/options.ts`
  (non-blocking open, `handle.stat()` regular-file/cap checks, bounded
  `handle.read()`, close in `finally`), fixing CodeQL #12/#13 without changing
  raw bytes, BOM handling, cap order or warnings. B-096 hardens dev benchmark
  scripts (`scripts/bench-compare-contract.mjs` exclusive `wx` `0o600` fixture
  creation after stale-link removal; handle-based single-open reads in
  `bench-compare.mjs` static server and `scripts/stress.mjs`), fixing #7–#11 and
  follow-up #49/#50. B-097 refactored test-code file reads to single-handle
  snapshots (#14–#23), conditional `fillStyle` (#34), linear script/end-tag
  scanner in test helper #6, handle snapshots (#48) and `0o600` read-only open
  (#49/#50): fixes #7–#23, #34 and #48–#50 were verified post-push by CodeQL run
  `51088208895` on `d5908ac`. B-086 reconciled the exact 1 MiB history cap test
  (1,048,576 B accepted, +1 rejected, no duplicate row); B-087 hoisted shared
  filesystem probes into `test/fs-probes.ts` (residual probe copies keep a
  trigger); B-090 pinned zero filesystem I/O in `isContained` via passthrough
  `node:fs`/`node:fs/promises` mocks. After post-push verification and explicit
  user approval on 2026-12-22, the 12 golden-fixture alerts #24–#33/#35–#36 were
  dismissed via API as `used in tests` with the recorded comment and read back
  (`state=dismissed`); #2/#4/#5 remain dismissed as `used in tests`; golden
  fixtures were not edited for dismissal and no `paths-ignore` or CodeQL
  settings were changed.
  - Alert inventory S20-B snapshot (read-only GitHub API on 2026-12-23):
    **25 open code-scanning alerts** total — **15 CodeQL** and **10 Scorecard**
    (not covered by a blanket "all CodeQL alerts closed" claim):
    - CodeQL: #3 and #6 remain open only on the stale disabled default-setup
      dynamic instance from `d712cdc` (both fixed in the current advanced
      analysis and never dismissed). Twelve new golden-fixture alert numbers
      (#88–#91, #93, #94, #96–#101) on `test/fixtures/render-golden/minimal.html`
      and `attachments-presentation.html` (`js/use-before-declaration` ×4,
      `js/useless-assignment-to-local` ×6, `js/automatic-semicolon-insertion`
      ×2; #92 and #95 are `state=fixed`) appeared after S24–S26 client/markup
      byte changes regenerated line-shifted script content in those static
      HTML fixtures; they are not covered by the 12-alert dismissal approval
      above and were left open for explicit disposition. At the S20-B snapshot,
      advanced-workflow alert #87 (`js/incomplete-multi-character-sanitization`,
      security severity high) was also open on `test/pdf-header-s18.test.ts:94`
      (test-only `templateText` tag-stripping regex).
    - Scorecard: 10 open alerts — `BranchProtectionID` #37, `PinnedDependenciesID`
      #38–#43 (6), `MaintainedID` #45, `CodeReviewID` #46 and `CIIBestPracticesID`
      #47. `FuzzingID` #44 is now `state: fixed` (fixed at 2026-12-22T15:49:08Z)
      after S22's `fast-check` property tests landed; Scorecard's fuzzing probe
      recognizes `fast-check`. These are Scorecard findings, not CodeQL/B-097
      findings.
  - Alert inventory S20-C current re-check (fresh read-only GET
    `state=open&per_page=100` at `2026-12-23T21:07:42Z`, HEAD lineage through
    `b51099a`): **24 open code-scanning alerts** — **14 CodeQL** and **10
    Scorecard**. High-severity #87 is `state: fixed` (`fixed_at`
    `2026-12-23T20:56:02Z`, CodeQL run `51435711274` success on `0164f68`), fixed
    in test code by `b51099a` and not dismissed. The 12 open golden-fixture
    alerts (#88–#91, #93, #94, #96–#101; #92/#95 `fixed`), the 2 stale
    disabled-default-setup alerts #3 and #6 (advanced instances fixed, overall
    state open, never dismissed), and the 10 Scorecard alerts are unchanged.
    Alert disposition completed with explicit user approval on 2026-12-23:
    the 12 regenerated golden-fixture alerts (#88–#91, #93, #94, #96–#101)
    were dismissed with reason `used in tests` and the same explanatory comment
    pattern as the approved 12 S23 dismissals, and stale disabled-default-setup
    #3 and #6 were dismissed with reason `false positive` and an explicit
    comment that they were fixed in advanced CodeQL analysis and are stale
    instances from the disabled default setup. All 14 dismissals were read
    back individually via `gh api` (`state: dismissed`, expected
    `dismissed_reason` on every one) and a fresh `state=open` query returned
    **10 open code-scanning alerts total — 0 CodeQL and 10 Scorecard**
    (documented as expected/accepted open for 0.9.0 with per-check reasons:
    only `BranchProtectionID` #37 is due to unprotected `main`;
    `PinnedDependenciesID` #38–#43 (6 alerts on `ci.yml` and `release.yml`) are
    Scorecard `npmCommand` findings on `npm ci`/`npm install -g npm@12.2.3`/
    `npm pack`/`npm sbom` commands not pinned by an npm package integrity hash
    in Scorecard's model — versions pinned, hashes not; not unpinned action
    SHAs; acceptable/expected for 0.9.0; `MaintainedID` #45 is repository age
    under 90 days; `CodeReviewID` #46 is 0/30 reviewed/approved changesets in
    the solo-maintainer workflow; `CIIBestPracticesID` #47 is no maintained
    OpenSSF Best Practices badge; `FuzzingID` #44 remains `fixed`). None of #87
    or any other fixed alert was reopened.
- Release asset attestation/provenance (S20/D11, task 21.4): release workflow
  `.github/workflows/release.yml` adds a separate non-build `attest` job after
  `package` (`needs: package`) with only `contents: read`, job-scoped
  `id-token: write` and `attestations: write` (no `artifact-metadata: write`,
  no checkout, `npm ci`, build, pack, package check, smoke, SBOM generation,
  release step, secrets or `NPM_TOKEN`). It downloads the same-run
  `tolkira-release` and `tolkira-sbom` artifacts with pinned
  `actions/download-artifact` v8.0.2, verifies the tarball SHA-256 against the
  `package` job output with `sha256sum -c -`, runs pinned upstream-verified
  `actions/attest` v4.2.2 (`1e69f48acb82d1966a394da916b4c1698aa569d6`) twice
  with `subject-path` only (tarball and CycloneDX SBOM, per-asset provenance,
  no `sbom-path` or predicate inputs), copies `bundle-path` outputs to
  `tolkira-<version>.tgz.sigstore.json` and `tolkira-sbom.cdx.json.sigstore.json`
  and uploads them as `tolkira-provenance` (pinned `actions/upload-artifact`
  v7.0.2, `if-no-files-found: error`, 14-day retention). `publish` now has
  `needs: [package, attest]`, so npm staging waits for attestation and keeps
  its token-only boundary (`NPM_TOKEN` only in `publish`); `package` stays
  `contents: read` only. The workflow never creates a GitHub Release: after
  explicit per-version approval and maintainer 2FA approval of the staged npm
  package, the maintainer creates a manual GitHub Release draft and attaches
  the checked `.tgz`, `.sha256`, `tolkira-sbom.cdx.json` and both `.sigstore.json`
  bundles before publishing it, then verifies online (`gh attestation verify
  <file> --repo Silasoa/tolkira`) or offline (`--bundle <file>.sigstore.json`).
  Live verification is post-approval only (task 21.5 still open; never tag or
  create a release early to test it). A manual `npm publish` outside the
  workflow does not run these attestation steps. Workflow token-scope tests
  and the standalone `test/scorecard-workflow.test.ts` suite (folded out of
  `workflow-config.test.ts` per the S11 trigger) pin these boundaries;
  actionlint 1.7.12 and zizmor 1.33.1 pass without new suppressions (only the
  six pre-existing, justified `zizmor: ignore[adhoc-packages]` comments in
  `ci.yml` and `release.yml` remain).
- GitHub immutable releases were enabled on 2026-12-23 after verifying the
  release workflow's asset-before-publish ordering and prior setting read-back
  (`PUT /repos/Silasoa/tolkira/immutable-releases`; prior GET on 2026-12-22 was
  `{"enabled":false,"enforced_by_owner":false}`, post-enablement GET on
  2026-12-23 is `{"enabled":true,"enforced_by_owner":false}`). This applies
  only to GitHub Releases published after enablement — not retroactively to
  existing releases — and there is no retroactive signing or mutation of v0.7
  or v0.8. Attach and check every asset on the draft before publishing, because
  published immutable release assets cannot be changed.
  - Scorecard probe correction (verified against `ossf/scorecard` `main`
    sources on 2026-12-23): `probes/releasesAreSigned/impl.go`
    `signatureExtensions` already includes `.sigstore.json` (alongside `.asc`,
    `.minisig`, `.sig`, `.sign`, `.sigstore`), whereas `releasesHaveProvenance`
    (`provenanceExtensions`) looks for `.intoto.jsonl`. Scorecard's
    `Signed-Releases` evaluation scores over the last five releases with
    assets (`releaseLookBack = 5`), and `releasesAreImmutable` scores an
    immutable release at 10 (treated like provenance), so attached
    `.sigstore.json` bundles and immutable releases do earn credit without
    `.intoto.jsonl` assets. Improvement is still gradual over the last five
    releases as new compliant releases displace older unsigned releases in
    that window, and no immediate full-score promise is made.

**Migration notes (0.8.0 -> 0.9.0).**

- **Schemas and machine consumers.** Summary `schemaVersion` stays `2`; history
  sidecar `schemaVersion` selection is unchanged from 0.8.0 (`1` by default,
  `2` for a wider `--history-limit` window or an existing schema-2 sidecar, with
  readers accepting `1` and `2`); manifest `schemaVersion` stays `1`. Default
  (no-`--details`, no-`--baseline`, no `--fail-on`) summary JSON, history and
  manifest field shape is unchanged. For inputs unaffected by S8/S9 (named real
  features with non-blank names, canonical display URIs and canonical
  non-fallback URIs), default summary JSON bytes and default history bytes (for
  the same inputs and `recordedAt` timestamp) match 0.8.0 byte-for-byte, and
  manifest bytes differ only by `tool.version` (`0.8.0` -> `0.9.0`) plus any of
  the documented additive schema-1 fields actually triggered (default runs
  without `--details`, index/generic/markdown CI artifacts or `--fail-on` emit
  none of them). Default email bytes for such unaffected inputs also match
  0.8.0. For affected inputs the exact changed fields are:
  - S8 fallback feature names (featureless pickles, or real features with a
    missing, empty or whitespace-only name — resolved via `featureNameForPickle`
    / `featurelessSource` to `displayUri` of the feature-document URI or pickle
    URI, or `Feature` when empty) change `counts.features` in summary, history
    per-run `counts.features` and manifest `counts` (manifest `counts` is
    `summary.counts`), `scenarios[].feature` in summary, `failures[].feature` in
    manifest (copied from `scenario.feature` for up to 10 failed rows), HTML
    report feature headings/fallback feature text and email feature text
    (email renders `counts.features` in the feature metric and `scenario.feature`
    per failed row; email never renders scenario `uri`).
  - S9 canonicalize-then-redact `displayUri` changes `scenarios[].uri` in summary
    (built with `displayUri(pickle.uri)`), `failures[].uri` in manifest (copied
    from `scenario.uri`), report/CI/index display URIs, and email/report feature
    text where the S8 fallback feature name derives from `displayUri`. History
    stores only per-run aggregate fields (`id`, `recordedAt`, `title`, `status`,
    `counts` with `features`/`scenarios`/`steps`, `durationMs`, `attachments`
    totals `total`/`bytes`, `flaky` count and optional `revision`) and **no
    per-scenario URI field**, so S9 URI canonicalization alone does not change
    history bytes.
  Schema-2 summary additions (`--details` fields, `baseline.newFailures`/`fixed`
  and `change` when `--baseline` is set), history optional `revision` (history
  schemas 1 and 2) and manifest/capabilities schema-1 additions
  (`index`/`ci-generic`/`ci-markdown` kinds, optional failure `line`/`column`
  with `--details`, optional `gate`, `exitCodes.gate: 3` in capabilities) are
  additive, and older 0.8 schema-2 baseline readers ignore unknown additive
  fields. Consumers with strict/closed enum validation on manifest
  `artifacts[].kind` or capabilities `outputs[].kind` must accept the new
  kinds. With `--fail-on`, treat exit 3 as "outputs written, quality gate
  failed" distinct from exit 1 (input/write failure) and exit 2 (usage);
  without `--fail-on` exit codes are unchanged.
- **Baselines that must be regenerated.** (1) Old 0.8 featureless baselines with
  `feature: ""` and baselines for real features whose name was missing, empty or
  whitespace-only (`feature: ""` or whitespace) have different baseline
  identities under the 0.9.0 `displayUri(uri)`/`Feature` fallback and need
  re-baselining. (2) A baseline must use the same Playwright grouping mode
  (`project` or `file`) as the current run; switching grouping mode requires
  regenerating the baseline summary. (3) Because stored baseline URIs are
  re-normalised through `displayUri` when compared, not every old baseline
  becomes a different identity under canonicalize-then-redact: mismatches arise
  only where the fallback feature changed or the old stored display text,
  after re-normalisation, still differs from the current display text. Old
  baseline fallbacks may still render stale user-name text until re-baselined
  with 0.9.0; there is no automatic migration. Always generate a new summary to
  a separate path rather than redirecting `--json` onto the baseline path.
- **Baseline reader limits.** `--baseline` reads only a schema-2 summary (up to
  10 MiB), never rewrites it and embeds only baseline feature/scenario names and
  URIs, never the path. The `newFailures`/`fixed` arrays are capped at 50 and HTML
  lists at 10 (Markdown sections at 20); `notInThisRun` means absent from the
  current summary, not confirmed deletion. Email stays current-run only.
- **Default output changes to expect.** Canonical decoded display URIs on
  affected non-relative and non-canonical relative inputs; aligned CI labels
  (`Test time`, `scenarios with results`); GitHub annotation control/line-break
  escaping; featureless/blank-name fallback feature names and localized
  `(unnamed)`/`(unbenannt)` scenario labels; `Final attempt` label on retried
  scenarios with earlier attempts; logo non-regular rejection error text and
  linear SVG prefix check; single-line history I/O error details; and updated
  non-static report HTML/CSS/client script bytes from S24–S26. Static-mode
  incident markup, raw model URIs, attachment/log bodies and compat raw URIs
  are unchanged; producer error/log text remains unredacted by design (B-068).
- **Recorded overrides and deferred items.** S7 (B-078) was implemented inside
  the 0.9.0 Focus Bundle under user decision D7, explicitly overriding B-078's
  earlier backlog note that it should be a standalone dedicated OpenSpec
  change. CodeQL's weekly Monday schedule overrides B-073's no-new-weekly-job
  preference; Scorecard deliberately adds no weekly cron (push to `main` and
  `workflow_dispatch` only), and its `publish_results: true` plus job-scoped
  `id-token: write` publishing scope and `fail_on_publish_error: false` are
  intentional user-approved decisions. Dependency-review-action remains
  deferred (no approved licence/diff policy; D8). `B-070` (native tag
  `<select>` clipping long selected labels at 320 px with 200% text zoom) is
  explicitly deferred in 0.9.0 with its recorded trigger. GitHub immutable
  releases were enabled for new releases only on 2026-12-23, with no
  retroactive signing or release mutation; 0.9.0 was released with explicit
  maintainer per-version approval on 2026-12-24 and live post-approval
  attestation verification (task 21.5, online and offline for tarball and
  SBOM) PASSed on 2026-12-24 with `isImmutable: true` confirmed on `v0.9.0`.
- Playwright error-path ReDoS fix (S28 gate-fixer, CodeQL #102
  `js/polynomial-redos`): `rootPattern` now strips trailing `/` and `\` with a
  linear scan instead of the quantified `/[\\/]+$/` regex, removing quadratic
  backtracking on untrusted error text with identical scrubbing and report
  bytes.

## [0.8.0] - 2026-12-19

### Added

- Playwright path attachments can be bounded to explicit roots: repeatable CLI
  `--attachment-root <dir>` and `attachmentRoots?: string[]` on
  `generateReport`, `renderReport`, `summarizeReport` and the compatibility
  shim. Supplied roots replace the default input-folder and working-directory
  roots; `attachmentRoots: []` denies all path attachments while inline bodies
  still embed (the CLI has no deny-all flag). Each root must resolve through
  `realpath` to an existing directory; invalid values exit 2 or reject with an
  error naming the option before any input content is read or output written.
  A path attachment is read only when its OS-resolved regular non-symlink
  target lies inside an allowed root; out-of-root, unreadable, missing,
  non-regular and non-local attachments are skipped without being read and use
  the existing count, notices and `warnings.skippedAttachments`; caps still
  abort and retry evidence uses the same roots. `CucumberHtmlStream` reads no
  files and takes no such option. Without the option the defaults and every
  valid report, summary, CI, email, history, manifest and capabilities byte are
  unchanged; schemas are unchanged, there is no new export, the pinned public
  entry declarations stay byte-identical, and `dist/options.d.ts` and
  `dist/compat/options.d.ts` gain only the optional field; `--help` documents
  the flag (B-058).

### Changed

- Large reports take a buffered chunk renderer, an atomic chunk writer and
  single-pass UTF-8 size accounting. The CLI report-only path assembles an
  ordered in-memory chunk array and writes it atomically without joining full
  view, body and HTML strings; it is buffered assembly, not constant-memory
  streaming. On the 2026-12-18 reference host the 5,000 and 10,000 scenario
  benchmarks met the approved memory and generation targets with byte-identical
  reports (10,000 Messages: 312.3 MiB peak RSS, 943.1 ms generation); browser
  load stays a no-regression ceiling because the HTML bytes are unchanged.
  The renderer adds one internal module, `src/render/chunks.ts`, and its
  internal declaration `dist/render/chunks.d.ts` (580 B), so the packed 0.8.0
  package has 100 entries (81 under `dist`) versus 0.7.1's 99 (80 under `dist`;
  73 declarations then, 74 now). Every report, summary, CI, email, history,
  manifest, golden and public entry declaration byte is unchanged, and there is
  no new runtime dependency (B-056).
- The package JavaScript bundles are built with tsdown 0.23.10 and one `tsc`
  declaration pass. Relative to the pre-migration tree, the 81-file `dist`
  layout (4 JavaScript bundles, 3 source maps, 74 declarations, the same 74
  and byte-identical to that tree), the 100-entry tarball, the CLI shebang and
  all report and machine output bytes are unchanged; those 74 declarations are
  not identical to 0.7.1 because B-056 and B-058 add or change declarations.
  The old esbuild package-build files are removed while esbuild stays for
  style, search, benchmark and test-harness assets, and the bundles are
  slightly smaller. The development Node floor is now 22.18+ (the published
  `engines.node` stays `>=22`). This is an internal build change with no
  runtime change (B-072).

## [0.7.1] - 2026-11-30

### Fixed

- The German layout block is emitted only when the report locale's primary
  subtag is `de`, not for every non-English locale. The English and German
  reports are unchanged and the 1,168-byte block is unchanged; a future third
  locale no longer inherits CSS whose rules cannot match its document language
  (B-066).
- A rerun whose explicit `--out` or `--ci-out` path sits inside a scanned input
  directory no longer reads the previous output as an input. The current run's
  output paths are excluded after the single input scan when they carry the
  tool's report or CI prefix; a real input at an ordinary output path still
  exits 2 with the existing message, and the first run's report, CI and JSON
  bytes are unchanged (B-065).
- On POSIX, `--out <root>/alias/../run.json` no longer overwrites a scanned
  input reached through a symlink. Every output identity check now resolves the
  path the OS will write, so a real input behind the alias/`..` target exits 2
  with the existing message and stays byte-identical. Windows keeps its lexical
  parent result, and a previous output recognized by the prefix rule still
  proceeds (B-089).

### Changed

- The status vocabulary, the split report view, the capped sidecar reader and
  the path-identity helpers are single shared modules. No report, summary, CI,
  email, history or public-declaration byte changes (B-057).
- The agent-interface capabilities and manifest examples are pinned to the
  running package version by a test, so a version bump updates both examples
  before the gate passes (B-080).

## [0.7.0] - 2026-11-27

### Added

- The Report view resolves the first scenario that needs attention in an
  incident panel above the baseline and triage block. The panel carries that
  scenario's full detail — steps, hooks, diagnostics, doc strings, data tables,
  step/hook/extra attachments, earlier attempts and copy actions — and its
  summary names the feature, scenario, status, first failing step and first
  error line, or the diagnostic lead and baseline badge; further scenarios stay
  in the triage block and the index with one localized remaining count. The
  incident row links to the panel instead of rendering the detail twice. The
  panel renders in the default, static, print and PDF forms and does not react
  to the toolbar search or filters (B-057).
- A scripted report carries the full MIT notice of the bundled
  `@cucumber/tag-expressions` 11.2.0 as one HTML comment after the last script,
  and the package ships `THIRD-PARTY-NOTICES.md`, required by the package
  check. Static reports, the client script, the stylesheet and the SBOM scope
  are unchanged; a scripted report grows by about 1.2 kB (1,206 B on the
  measured fixture; B-075).
- The Details view gains a server-rendered tag overview: one row per tag with
  the executed scenario, failed and skipped counts, sorted by failed count then
  scenario count and capped at 50 rows with the complete tag count when the cap
  hides rows (B-059). It renders in the default, static and print forms, does not
  react to the toolbar filter, and adds no panel when no rendered row carries a
  tag. Report bytes change only for tagged runs; the summary, CI, email and
  history bytes are unchanged.
- `--capabilities` prints one deterministic schema-1 JSON document with the
  version, Node range, accepted inputs, outputs, summary schema, locales, limits,
  defaults and exit codes, each sourced from its single source and under
  4,096 bytes. `--manifest <file>` writes a schema-1 run manifest with the
  status, counts, attachments, skipped-attachment count, the artifacts written
  before it and the first 10 failures; it is written last, atomically as `0600`,
  uses relative paths and records an absolute one only when no relative path
  exists, such as across Windows drives; a relative path that cannot be expressed
  is a usage error, and it alone satisfies the at-least-one-output rule. The new
  `docs/AGENT-SNIPPET.md` ships in the package and is linked from `llms.txt`
  (B-062, B-063, B-064). Neither flag changes the summary schema, report, PDF,
  email or CI bytes.

### Changed

- The report shell uses the Incident review visual language: chart-neutral
  paper and ink, one system sans, mono for measurements, error text and paths,
  compact chips, one-pixel rules and no new cards or shadows, so the failure
  stays the loudest object on the page. Details, Trends and the static form
  inherit the tokens. A scripted report grows by 5,833 B, the static report by
  5,727 B and the client by 374 B (B-057).
- The quality gate compiles with eleven strict TypeScript checks in two
  programs: the server and test sources with Node types, and the browser graph
  with no Node declarations, so a Node global in browser code fails.
- Lint runs the maximal sensible oxlint set: correctness as error, suspicious,
  performance and pedantic as warnings, type-aware rules through the pinned
  `oxlint-tsgolint`, and `--max-warnings=0`. The 335 findings on the
  strict-fixed tree are fixed except 21: 14 in the browser sources embedded in
  every report (the bundle is pinned to the report bytes), one in the public CJS
  declaration, one on the gate test's JSON helper, and five e2e assertions that
  read computed CSS lengths or UTF-16 code units. All 26 inline suppressions in
  `src/` and `test/` carry a reason and are pinned by the gate test.
- Oxfmt 0.80.0 is the formatter (switched from Prettier before release), with a
  `format:check` step. The formatting changes touch no generated source, report
  CSS, golden or report byte; the only fixture edit, a `void` in the CJS compat
  fixture, is a lint fix.
- Unit coverage has a floor of 93 statements, 86 branches, 95 functions and 95
  lines over `src/**/*.ts` minus the embedded browser entry; `passWithNoTests`
  is gone, so an empty test selection fails.
- The repository enforces LF checkout line endings.
- `npm run package:check` builds, packs once and checks that exact tarball: the
  required, unexpected and forbidden manifest paths, `publint --strict` and
  `attw` with the node16 profile. `docs/README.md` is explicit in `files`, so
  npm 10 and npm 12 pack the same entries. It runs in the CI package job and
  before the staged publish.
- The release publishes the tarball it checked, in a split workflow (B-074).
  The non-privileged `package` job runs `npm audit signatures`, a pinned npm
  12.2.3, one `TOLKIRA_PACK_DIR=/tmp/pack` build and package check, smokes
  `tolkira-<version>.tgz`, records its bare-name SHA-256 and uploads the
  tarball plus digest as `tolkira-release` and the SBOM as `tolkira-sbom`; it
  runs with `contents: read` and no token or OIDC. The `publish` job downloads
  that artifact, verifies the tarball against the package job's digest output
  and stages that exact file with provenance behind the `release` environment
  approval; no step packs a second tarball. Runs for one tag queue instead of
  cancelling, an active `v*` tag ruleset blocks moving or deleting the tag, and
  a bad release needs a new tag and patch version.
- The CycloneDX SBOM is the production lockfile tree
  (`npm sbom --sbom-format cyclonedx --omit=dev --package-lock-only`), written
  to `tolkira-sbom.cdx.json` and uploaded as `tolkira-sbom`; it covers external
  runtime dependencies only, not bundled code (B-075). `prepublishOnly` also
  runs `package:check`, so a manual `npm publish` validates the packed tarball;
  the release workflow remains the release path.
- knip 6.48.0 runs as `lint:dead` after lint in the gate; the 17 unused exports
  and types are un-exported or removed, with no export reachable from the
  package or compat entry removed. The dev-only exact pins grow by knip,
  publint 0.3.25 and `@arethetypeswrong/cli` 0.18.5.
- Workflows are hardened: every Action is pinned to a commit with a version
  comment, checkouts persist no credentials, `id-token: write` is scoped to
  the publish job, the tag-on-main guard resolves `refs/heads/main` explicitly,
  the release drops its package cache, Dependabot waits seven days, and a new
  CI `workflows` job runs actionlint 1.7.12 and zizmor 1.33.1.
- `npm run check` remains the consolidated quality gate the check jobs call; the
  added steps run inside it. Dev-only dependencies: `oxlint-tsgolint` 7.0.2008,
  Oxfmt 0.80.0 and `@vitest/coverage-v8` 5.1.1, with `oxlint` pinned to 1.94.0
  and `vitest` to 5.1.1.
- The quality-tooling slice adds no runtime dependency, CLI/API option or
  package entry; its only manifest/file-set change is the explicit
  `docs/README.md` entry in `files`, and public entries, runtime dependencies and
  runtime bytes are unchanged there.
  Un-exporting the 17 knip findings changes some non-exported declaration files.
  Wrapped errors keep their `cause` internally, and the non-exported
  `renderOptions()` helper has a different inferred shape (five optional fields
  instead of required `T | undefined`); neither is public API. The workflow
  changes are CI- and release-only.

### Fixed

- The toolbar expand/collapse controls wrap inside the toolbar at 320 px /
  200 % text instead of widening the page (Linux CI run 45922069336, 63
  overflows in 21 tests × 3 engines); workflow commands quote the versioned
  tarball path and the CI `workflows` job prints the shellcheck version. Report
  bytes grow by 40 CSS bytes plus the derived "Report HTML" size label
  (B-057, B-074).

## [0.6.1] - 2026-11-25

### Fixed

- Both report forms render exactly one `<main>` that wraps Report, Details and
  (when present) Trends; it starts before `#report-view` and closes after the
  last present panel. The site header is the only banner and each view's run
  header sits inside main. Report, Details and Trends are plain containers. The
  default panels keep the `tabPanel` class, `role="tabpanel"`,
  `aria-labelledby`, `tabindex`, `hidden` and the
  `report-view`/`analysis-view`/`trends-view` IDs; the static panels keep the
  class, IDs and the `#analysis-view, #trends-view` print page break without tab
  roles. The default form was the last three-`<main>` document (B-048).
- The Details metadata list stacks each label above a start-aligned value at
  320 px with 200 % text, and a long unbroken URL wraps instead of forming a
  narrow ragged column. At 100 % text from 320 px, and at 768 px and wider at
  100 % text, the two-column, right-aligned layout is unchanged (B-039).
- `readHistory` and the schema peek used by `writeHistory` strip exactly one
  leading UTF-8 BOM before parsing, so a BOM-prefixed sidecar reads and appends
  instead of failing with `not valid JSON`; a read never rewrites the file. A
  BOM-only file and a BOM followed by invalid JSON keep that error. The writer
  emits no BOM, so its next successful write replaces a BOM-prefixed file with
  BOM-free bytes and keeps every run the append would keep (B-049).
- In the core loader, input accounting counts only files that produce a loader
  group, so skipped files, empty Messages shards and duplicate content do not
  count toward `inputFiles`, `inputBytes` or the 100 MB total cap. The per-file
  100 MB guard still runs before the read; the total cap applies to unique
  loaded content after dedupe and skip and reports `Inputs exceed 100 MB in
  total. Split the run into smaller inputs or reduce the attachment payload.`
- A directory scan skips an empty `.jsonl`/`.ndjson` shard (zero non-empty
  lines after an optional BOM and whitespace) without a group, count or
  warning, so one empty shard no longer aborts the scan. An explicitly named
  zero-byte or whitespace-only file still fails with `Input is empty`, and a
  directory with only empty shards fails with `No supported report files found.`
- `writeHistory` validates an existing target with the reader's full document
  and run rules before writing. A supported schema with a malformed `runs`
  value or entry is rejected with the existing `Cannot write history file`
  prefix and the target stays byte-identical; a missing target is written and a
  valid target is appended with its schema kept.
- The summary per-scenario attachment count now equals the attachments the
  report renders: those on a pickle or hook step with a result, plus those with
  no `testStepId`. Attachments on a resultless step, an absent test step or a
  missing run-hook start no longer count; the run total adds attachments on
  present run-hook starts and run-level attachments. `attachments.total`,
  `model.counts.attachments` and the Details count agree, and the schema stays
  version 2.
- Playwright results without a `retry` value or with equal values use the last
  array element as the final result; distinct retries still pick the highest.
  On a full attempt and timestamp tie the later start wins, so the report and
  summary agree, and a zero-seconds run or scenario timestamp renders no date
  instead of 1970-01-01. The later-start tie rule is inherited from the 0.6.1
  quality pass.
- A Playwright expected skip no longer hides a result: a failed final result
  renders failed with its error, and a passed final result under an expected
  skip renders as an unexpected pass (failed). A test is skipped only when its
  final result is skipped or it is marked skipped with no result.
- A Playwright spec without `file` uses its enclosing suite's file for the
  scenario URI and rule name. Without a project the feature name follows that
  file; with a project the project stays the feature grouping, and an explicit
  spec `file` still wins.
- A Messages `testCaseStarted.attempt` must be a non-negative safe integer when
  present; a non-finite, string, negative or fractional value fails with the
  existing line error naming the file, line and field. An absent attempt is 0,
  and `--json` never contains `null` for it.
- The GitHub annotation title (feature + scenario identity) and the Markdown
  heading, feature name, scenario name, URI and skipped identity cap at 200
  Unicode code points and add the existing `[truncated]` marker when cut, before
  escaping or code-span wrapping. A surrogate pair is never split; counts,
  failure-message limits, the 50/20 list limits and Azure's 4,000-code-point
  message cap are unchanged.
- A failed `--out` write reports `Cannot write report to <target> (<code>)` and
  a failed `--ci-out` write reports `Cannot write CI output to <target>
  (<code>)`, with the target one-lined and the Node error code when present. No
  `.tmp` name or UUID appears, the exit code stays 1, no partial file remains,
  and a failed report write writes no later output while a failed CI write
  keeps the report.
- With `ignoreBadJsonFile: true`, a `jsonDir` file whose JSON is not an array of
  legacy feature objects (`[1,2,3]` or an array of non-feature objects) is
  skipped with the existing warning and is not merged. Without the flag the
  same file fails with the compat legacy-array error. Both compat checks use the
  same feature-shape predicate as `detectInput`.
- Display URIs share one `analyzePath` rule between `displayUri` and the legacy
  adapter. For an absolute path or file URL it removes the `file:` scheme and
  authority (including userinfo), an optional drive and a `/mnt/<drive>` mount,
  turns a remote authority into the first path segment, treats `%2F`/`%5C` as
  separators including a leading one, decodes each segment once for the home
  comparison, and resolves `.`/`..` and their percent-encoded forms for the
  analysis only. It then drops every `Users`, `home` or `Documents and Settings`
  segment plus the next segment **wherever they occur** in the path, repeatedly,
  including a trailing home segment. `displayUri` uses the `/features/` marker
  or the last three remaining segments, never a drive prefix, and is empty when
  nothing remains instead of falling back to the raw path; the legacy adapter
  uses the marker or the last segment and `features/legacy-N.feature` when no
  URI or segment remains. Display text keeps its original encoding apart from
  `%2F`/`%5C`, which are treated as separators. The home comparison decodes
  once, so a double-encoded segment is not treated as home; relative paths stay
  unchanged. The report model keeps raw URIs for provenance and uses the
  display URI for an unnamed feature's heading; the summary `feature` field
  keeps its empty fallback.
- A non-base64 image or video body with an unpaired UTF-16 surrogate falls back
  to a base64 data URI built from its UTF-8 bytes instead of aborting with
  `URI malformed`. A normal UTF-8 body keeps its readable data URI, a BASE64
  body stays byte-identical, and an empty body renders no data URI. `audio/*`
  is not a supported media type: it becomes an `application/octet-stream`
  binary attachment, not an inline player; adding an audio MIME is a separate
  change.
- The compat merge appends duplicate features' elements one at a time instead
  of using a spread, so a one-element first feature plus a 200,000-element
  duplicate no longer throws `RangeError` and keeps input order and
  `retried: 0`; a 65,000 + 65,000 merge stays a shape and order test.
- A one-line Playwright report is parsed once: the Messages detector checks the
  trimmed first key against the envelope keys before parsing and leaves a
  non-envelope document to the Playwright sniffer. An escaped first key such as
  `{"\u006deta":...}` is decoded before the check, so it is still Messages.
  No other classification changes.
- Legacy JSON uses `options.startedAt` as its only date source. Without it the
  adapter emits zero timestamps and never reads the clock, so the report shows
  no run date and no scenario shows a 1970 date; an explicit non-zero pin still
  shows its date. The two legacy characterization hashes and `minimal.html` are
  re-pinned for the removed date.
- History reads accept an ISO 8601-shaped timestamp with a zone (`Z` or
  `±HH:MM`), optional seconds and optional fraction digits, and keep the
  original string. A zone-less or free-text value still fails with the
  malformed-entry error, and the CLI's newly recorded run keeps
  `YYYY-MM-DDTHH:mm:ss.sssZ`. Calendar-day validity follows `Date.parse`: a
  nonexistent day such as `2026-02-30` is accepted; `Date.parse` rolls it
  forward, while the stored string is unchanged. The pattern allows an offset up
  to `+23:59`.
- JUnit XML accepts only the five XML named entities and numeric character
  references. `htmlEntities: true` is replaced by an internal
  `xmlEntityDecoder`, because fast-xml-parser v5 gates numeric references
  behind that option; the five names come from one shared `XML_ENTITIES` map.
  One forward scan checks every text and quoted-attribute fragment: it rejects
  a bare `&` before a later entity as well as an unknown name of any length
  (including 33 characters), and a decimal or hex numeric reference must denote
  an XML character. The error echoes at most the first 64 characters of the
  entity **name** plus `...`. `&nbsp;` stays an invalid-entity error and no
  partial report is written.
- The release workflow contract is covered by `test/release-workflow.test.ts`:
  the Linux gate runs hygiene, check and the browser suite, the macOS gate runs
  the browser suite, publish needs both, and the tag/version and
  main-ancestor checks stay in place. `31dd112` added the gates and checks;
  `f448f60` replaced its shallow main fetch with the full fetch the ancestor
  check needs. The publish job now runs the build before `npm pack`, because
  `dist/` is not committed and a tag would otherwise pack a tarball without the
  CLI.

### Changed

- Deterministic sorts for summary scenarios, resolved input files, baseline
  not-in-run rows and report tags use one shared UTF-16 code-unit comparator.
  Host locale and ICU collation no longer participate, so the same input gives
  byte-identical `--json`, CI Markdown and report order; the visible order for
  non-ASCII names changes. No runtime dependency was added.
- Tolkira-written files stay owner-only (`0600`) on POSIX: report, email, PDF,
  CI Markdown (`--ci-out`), history sidecar and compat sidecar. Windows ignores
  the mode and inherits the destination ACL. Reports can contain secrets, so
  this is the safe default; on POSIX a shared artifact, service account or
  another user needs an explicit `chmod` or copy, and there is no mode option.
  On Windows the inherited ACL decides, so a folder that already grants read
  exposes the file without a permission change.

## [0.6.0] - 2026-11-24

### Added

- A script-free static report. `--static` (API `static: true`) writes one
  all-expanded report with no `<script>`, a `script-src 'none'` CSP, stacked
  Report/Details/Trends sections, inline images and no toolbar, copy, lightbox or
  tab bar. It needs `--out` or `--pdf`; the default report gains no static
  markup.
- A baseline comparison. `--baseline <file>` (API `baseline: BaselineSummary`
  on `generateReport`, `renderReport` and `summarizeReport`) reads a read-only
  earlier schema-2 summary and adds a server-rendered comparison panel,
  localized new-failure/fixed row badges, a seven-count JSON block with a
  per-scenario `change`, and one Markdown CI line. The reader caps the file at
  10 MiB, checks the descriptor for a regular file, strips a BOM and rejects
  prototype keys, deep nesting and malformed entries. Matching is name-first,
  then the outline example coordinate, then display URI; an unreducible group is
  ambiguous and makes no claim. Without the flag it adds nothing to the report,
  CI or email.
- A configurable history window. `--history-limit <n>` (requires `--history`)
  keeps the newest n aggregate runs, a decimal integer from 1 to 365, default
  30; the same limit bounds the runs read, appended, written and rendered in
  Trends. `generateReport` gains `historyLimit`, `readHistory`,
  `appendHistory` and `writeHistory` accept the optional limit and default to
  30, and `HISTORY_LIMIT_MAX`, `HISTORY_MAX_ID` and
  `HISTORY_SCHEMA_VERSION_MAX` are exported. The JSON summary, CI text and email
  gain no history field.
- An early input warning before parsing. The CLI resolves the input list once,
  stats the files without reading content, and writes one advisory stderr line
  when the total is at least 50 MiB (52,428,800 bytes); it names no path, adds
  no option or dependency, and changes no exit code or output byte. The same
  resolved list goes to the scan and the loader. The early total counts each
  resolved path once; identical content under two paths counts twice, so it can
  differ from the report-size warning's content-deduped `input` value. The
  100 MB input cap and the post-render `--max-size` warning are unchanged.

### Changed

- The JSON summary adds an `example` coordinate (`#<examples>.<example>`) after
  `attempt` to every Messages scenario-outline row, executed or unexecuted, so a
  later baseline can match it. The field is additive, `schemaVersion` stays 2,
  and plain, legacy JSON and JUnit rows have no key. It is the only default
  summary delta; it adds nothing to the default HTML, Markdown CI or email.
- The history sidecar writes schema 2 when the window is above 30 or the file
  already uses schema 2; a default run on a schema-1 file stays schema 1 and a
  schema-2 file is never downgraded. Readers accept schema 1 and 2, and a 0.5
  reader rejects schema 2 with `unsupported schema version "2"` without
  rewriting it. Lowering the window is destructive on the next successful write
  and raising it later cannot restore dropped runs.
- `writeHistory` now validates every run with the reader's field rules, rejects
  an id longer than 128 UTF-16 code units and a serialized file above 1,048,576
  bytes, and reads the target once through the bounded read at every limit so a
  malformed or oversized file is not overwritten with schema 1. A non-finite
  duration is rejected instead of serialized as `null`.
- The writer prunes to 1,048,576 bytes and always keeps the newest entry. On
  Windows 11 Pro 10.0.26300, Node v26.13.1, 2026-11-24, a 365-run report
  measured 184,775 bytes against 84,484 bytes at the default 30, a 100,291-byte
  difference, and a realistic 365-run schema-2 sidecar measured 297,151 bytes
  (367,596 with 200-code-point titles); neither pruned, and the report stays
  below the 10 MB default size-warning threshold. A maximal valid window can
  exceed the sidecar cap, and the writer then drops the oldest runs and keeps
  the newest. Reproduce with `node scripts/history-window.mjs` after
  `npm run build`. Trends markup appears only with `--history` and two or more
  runs.

### Fixed

- Trends shell fixes for reports with two or more history runs: the tab strip
  gets its own topbar row and wraps instead of clipping the third tab at 320 px
  / 200 % text, the table is capped with a sticky header, the print header keeps
  whole words, the `Current` tag stays on the date line and the sparkline keeps
  its aspect ratio. A no-history default report gains no Trends markup.
- An anchored scenario link now clears the sticky topbar at any wrapped height
  and text zoom. The offset is measured from the rendered bar instead of a fixed
  CSS reserve, which fell short when the three-tab strip wrapped onto a third
  row with wider fallback fonts; the CSS values stay as the no-JS fallback. The
  embedded client script grows by 170 B (15,268 to 15,438 B), so every
  non-static report is 170 B larger than in 0.5.1; a no-history report's markup
  and CSS are otherwise unchanged, while a report with two or more history runs
  also carries the Trends shell fixes above.

## [0.5.1] - 2026-11-23

### Fixed

- The German Details Run panel now stacks its label and value rows in one
  column at 560 px and below, so the exact byte count no longer splits
  mid-number at 320 px and 200 % text. Above 560 px and in A4 print (the CLI
  `--pdf` path) the German two-column layout is unchanged; narrower print page
  boxes follow the stacked layout, as English already does. The other German
  metadata lists are untouched.

- Byte counts now reach `format.bytes` as raw numbers in the report paths
  (report size, exact size and attachment rows), so a target catalog with a
  plural branch selects its category from the count instead of parsing a
  grouped string such as `1.048.576`. The default English and German byte text
  is unchanged, no catalog key or message changed, and the English
  `format.bytes` description now states that `count` is a raw number.

- A JUnit XML directory now skips a zero-test document (well-formed XML with no
  `<testcase>`) instead of failing the whole run. A real Maven run writes such a
  file for a suite skipped by a missing service (for example Docker), and one
  zero-test document previously hid every other result. The skip needs exactly
  one recognised `<testsuites>`, `<testsuite>` or `<testcase>` root and no
  `<testcase>` anywhere, so a wrapper root, a multi-root document and malformed
  XML still fail, as does a zero-test document named explicitly. A directory
  whose JUnit documents are all zero-test still fails, and reports for a
  directory without a zero-test document are unchanged.

## [0.5.0] - 2026-11-23

### Added

- Earlier-attempt evidence for retried scenarios. The input index keeps every
  `testCaseStarted`, and a retried scenario gets a collapsed, JavaScript-free
  `Earlier attempts` block with up to three executed earlier starts in input
  order: status, duration and the first failure message, plus `3 of 5` when
  capped. A single-input Playwright report adds at most one marked earlier
  image from the first failed displayed attempt, after all final attachments
  are planned, under a separate 10 MB budget and only when the final
  attachments leave at least 10 MB of the 100 MB cap; multi-input reports and
  Messages inputs show the block without an earlier image. An earlier probe
  never changes `skippedAttachments`, the summary counts/bytes, the summary
  schema 2, JSON, CI, email or history schema 1, and earlier text is not
  searchable. Legacy JSON exposes no earlier attempts.

- Skipped Playwright path attachments now carry a sanitized base name and one
  reason: outside the allowed roots, missing, unreadable, not a regular file or
  non-local. The scenario detail lists up to three entries and says how many
  more were skipped; the run-level notice stays a count and points to the
  scenarios. The run-level `skippedAttachments` count now includes the
  previously silent missing, unreadable, non-regular and non-local paths, and
  the CLI/compat warning is reason-neutral with no names. Names are stripped of
  ANSI/OSC, bidi and control characters before the base name is taken, so no
  path is persisted or rendered. Summary schema, CI, email, history,
  dependencies and the 50 MB/100 MB caps are unchanged; earlier attempts stay
  out of scope.
- Flaky trends. The history sidecar gains an optional `flaky` count: executed,
  non-skipped scenarios tagged `@flaky` (any final status) or passed after at
  least one retry. Trends adds `Flaky` and `Flaky share` columns after the pass
  rate. Both show `—` when nothing was attempted or an old entry has no count,
  and a positive share below 0.1% shows a less-than boundary; a note states that
  the tag-or-retry share is a proxy, not a flake probability. A present value
  must be a whole number no greater than attempted. The field is part of the
  aggregate id, and the history schema stays 1. The summary schema, report
  header, JSON, CI, email, dependencies and one-file rule are unchanged; print
  keeps 7 pt with fixed column widths and wrapping headers.
- Azure DevOps CI output and publishing recipes. `--ci azure` emits capped,
  escaped Azure logging commands and a final count section, emits no
  `##vso[task.complete]`, and keeps exit 0; `type=error` may still mark the
  Azure step failed, so publish artifacts in a later
  `condition: succeededOrFailed()` step. `--ci-out` stays Markdown-only and
  `--json --ci azure` names the Markdown alternative. `docs/CI.md` adds Azure
  DevOps, Jenkins HTML Publisher (stock CSP and the download-the-artifact
  default) and sharded-report recipes. GitHub, Markdown, JSON and report bytes
  are unchanged; no dependency, schema or locale change.
- Report size diagnostics. The Details Run panel now names the unique processed
  report files and their bytes, decoded attachment bytes, the exact final report
  HTML bytes and the three largest attachments by decoded bytes; a note states
  that these rows are contributors, not a sum.
  `GeneratedReport` gains additive `inputFiles` and `inputBytes`, and the
  `--max-size` warning names the report HTML, input and decoded attachment
  sizes. Input bytes come from the loader groups, so duplicate-content files are
  not counted. The report-size row is solved from one document measurement with
  an empty-element marker, so it shows the exact UTF-8 byte length without a
  second serialization or a CSP change. The Report HTML row leads with the exact
  locale-formatted byte count and, at 1 MiB and above, adds one-decimal MB in
  parentheses; below 1 MiB it stays the exact count alone. New English/German
  catalog keys, a `.sizeList` style and `.gitattributes` fixture normalization
  ship with the change; the summary schema, CI text, email,
  `RenderReportOptions`, one-file rule and dependencies are unchanged. Goldens
  change intentionally.
- Metadata links. Safe absolute `http` or `https` metadata values render as
  links in the HTML report (and the print/PDF derived from it): the Report
  header and Details, with the normalized URL as `href` and the value trimmed
  and stripped of the report's bidi-control set (U+202A–202E, U+2066–2069) as
  the label. Other schemes, scheme-less or malformed URLs, plain text and values
  containing an internal tab, line feed or carriage return stay escaped text.
  The same rule applies to `--meta` and the compatibility shim's `metadata`
  object. The JSON summary, CI text, email, summary schema, locale catalogs and
  dependencies are unchanged.

### Changed

- The embedded report stylesheet is minified at build time from the readable
  `report.css`. `REPORT_CSS` shrinks from 46.3 kB to 40.3 kB (6.1 kB, 13 %), so
  every report carries 6,054 fewer stylesheet bytes and both goldens shrink by
  6,054 bytes; the source file stays the source of truth. Selectors, declarations, layout, print rules, the client
  bundle and the email report are unchanged; no dependency, source map or
  runtime minifier is added.
- The CI gate adds a Windows Node 22 job that runs the full `npm run check`
  suite. Linux keeps the Node 22/24/26 matrix and the browser gate, macOS keeps
  its browser and package run; a Windows failure blocks the workflow.

## [0.4.0] - 2026-11-22

### Added

- JUnit XML nested-class split. When one `<testsuite>` has a nested-class shape
  — more than one distinct non-empty testcase `classname` plus a `$` classname
  or a dotted outer prefix — the report emits one feature per classname, named
  for the class alone with no suite prefix; a suite with one classname keeps its
  suite feature, and unclassed testcases stay in a suite-named feature.
  Classname-template suites, such as jest-junit's `"{classname} {title}"`, keep
  one suite feature instead of turning every test into a feature. Every testcase,
  status, duration and the source file is preserved, so Surefire's
  `Outer$Nested` class rows no longer fold into the outer feature. The JSON
  summary schema, CI and email surfaces and dependencies are unchanged; the
  feature total and `scenarios[].feature` names change.
- Legacy JSON hook output. A `before` or `after` hook with a non-null string or
  string-array `output` now renders a `text/plain` attachment named
  `Before hook output` or `After hook output`, with lines joined by `\n`. Null,
  empty strings/arrays and output on non-hook steps add none. The existing hook
  renderer shows it and the summary, CI and email attachment totals count it like
  any other attachment; there is no schema or locale change. This is better than
  cucumber-html-reporter 7.2.0, which ignores hook output, not a parity claim.
  The real 8.1.0 host fixture covers single-line outputs; the `\n` array join is
  covered by the synthetic hook-output test.

- Flaky visibility for `@flaky` scenarios. A scenario whose inherited tags
  include the lowercase `@flaky` tag shows a localized, decorative `flaky`
  badge in its summary row; when at least one exists, the run metadata adds a
  separate count such as `1 tagged @flaky`, distinct from the status counts. The
  badge uses the pending palette, wraps long labels, survives print and keeps
  the existing tag and status. The two new report catalog keys
  (`report.flakySummary`, `report.flakyBadge`) ship in English and German. The
  JSON summary, CI text, email, status model, counts, filters and dependency
  surface are unchanged, and there is no new schema field or flake-rate claim.

- Per-scenario skipped-attachment diagnostics for Playwright JSON. The final
  attempt carries the number of path attachments skipped outside the allowed
  roots, the report model copies a positive count to the scenario, and the
  scenario detail renders the existing `report.attachmentNotice` text with that
  count. The run-level count, shell notice and CLI warning stay; inline bodies,
  missing paths, trace zips, earlier attempts and synthetic error attempts do not
  count. The JSON summary, CI text, email and dependency surface are unchanged,
  and the existing locale keys are reused. Existing failed-hook attachment
  rendering stays and gains a regression test.

- Merged JSON sidecar for the `tolkira/compat/cucumber-html-reporter` shim. A
  `jsonDir` run without `jsonFile` writes the old reporter's merged legacy array
  to `<output>.json` after the HTML: features merge by `uri` (fallback
  `Feature: URI Not Present`), duplicate elements concatenate, every element
  gets `retried: 0` and the file uses two-space indentation. The write is
  atomic, creates missing parent directories and keeps input order; the old
  timestamp sort and filename-derived retry counter are not reproduced. A second
  run with the report and sidecar inside `jsonDir` excludes and replaces its own
  sidecar when every feature URI is represented by the other inputs. A file at
  that path that is not a valid feature array, or has a unique feature URI, is
  refused unchanged before the HTML is written. Sidecar runs preflight every
  input as a legacy feature array (an array of objects) before the report, with
  one leading UTF-8 BOM accepted; non-array, non-object or non-legacy content
  fails first with an error naming the file. `jsonFile` never writes a sidecar,
  and the core CLI/API, report bytes and dependency surface are unchanged.
- Opt-in HTML email summary (#13b). `--email <file>` writes one self-contained
  600 px table body from the stable summary: title and status, generation time,
  attempted pass rate as a percentage with a full-sentence note that skipped
  scenarios are not attempts, every non-zero scenario status plus unexecuted,
  the total as scenarios with results, feature/step/duration and
  inline-attachment totals, and the first five failed scenarios in summary
  order (feature, name, status and duration; further failures are a count). It
  composes with `--out`, `--json` and `--ci`/`--ci-out`, writes in the order
  report, email, history, `--ci-out`, stdout, and never changes the report, JSON
  or CI bytes. The email path is validated like an output and is written
  atomically; a write failure exits 1, names the email path, keeps the report and
  skips later outputs. `--locale` now also applies to the email and is accepted
  with `--email` without `--out`. The 17 `email.*` catalog keys ship in English
  and German. `renderEmail(summary, options)` is exported with title, locale,
  report name, validated accent and pinned `now`; there is no logo or image,
  script, link, hidden preheader or remote asset. The email names the report
  basename or states that no full report is attached, uses an inline system font
  stack, wraps long text and caps displayed names at 200 characters, labels the
  attachment count `Attachments in the run`, groups English digits
  (`8,509 bytes`) and renders human durations (`12 ms`, `12.3 s`, `1 min 5 s`,
  `1 h 2 min`). A standard summary stays under 100 KB, makes no request and is
  never sent by Tolkira. See [`docs/EMAIL.md`](EMAIL.md).
- Opt-in PDF export (#13c). `--pdf <file>`, `--pdf-timeout <ms>` and
  `renderPdf(html, options)` print the existing report print view through an
  optional Playwright Chromium engine: all present views and details,
  screenshots, the light palette, fitted tables, A4 portrait via
  `format: 'A4'`, 12 mm print CSS margins and no header, footer, URL or page
  number. The report HTML is loaded with `page.setContent` (no temporary file),
  lazy thumbnails are made eager, HTTP(S) subresources are aborted, fonts and
  images are awaited, the native `beforeprint` opens every detail, and an
  explicit five-minute deadline bounds the font/image wait and the print
  (`--pdf-timeout`/`PdfOptions.timeoutMs` override it; `page.pdf` has no timeout
  option and there is no 30 s browser print default). The write order is report
  → PDF → email → history → `--ci-out` → stdout; a PDF failure exits 1, names the
  path, keeps the report and skips later outputs, and a missing engine exits 1
  with a project-local install command. `--pdf` composes with `--out`, `--email`,
  `--json`, `--ci`, `--history` and `--locale`; without `--out`, `--logo`/
  `--history` still require the report and exit 2, and the email names the PDF.
  `playwright-core` is an optional peer (`^1.65.0`), resolved beside Tolkira or
  from the project working directory, imported dynamically only by `src/pdf.ts`
  and external in the bundle, so the default install and runtime dependency
  surface, report, JSON, CI and email bytes are unchanged; the package gains
  `docs/PDF.md`. Chromium-only, no CLI filter state, no video/audio, no
  Letter/custom paper, page numbers or tagged PDF. See
  [`docs/PDF.md`](PDF.md) and [ADR 0007](adr/0007-optional-pdf-engine.md).
- Print and Save as PDF. A `@media print` stylesheet hides the interactive
  chrome, repeats the light palette from dark mode, fits the report tables to the
  printable width (A4-compatible, not a fixed CSS paper setting), keeps
  screenshots and starts each present view on a new page. A
  `beforeprint`/`afterprint` handler prints the complete text and screenshot
  archive by default (all panels, every detail, eagerly requested thumbnails;
  an active filter still narrows the Report view). The active tab is never
  changed, and the details, lightbox and overflow state return where
  `afterprint` fires. The print-only reveal cannot stack panels on screen if
  `afterprint` does not fire. The failed-only filter plus print is the
  failures-only archival print; without JavaScript the active Report prints
  with closed details unchanged.
  There is no new string, dependency or delivery format, and browser
  headers/footers and page numbers stay user-controlled. See
  [`README.md`](../README.md#print-or-save-as-pdf).
- Report localisation. `--locale <tag>`, `RenderReportOptions.locale` and the
  stream option render the report shell, labels, status text and accessibility
  names from the active `en` or `de` catalog; `de-AT` keeps its `lang` tag and
  uses `de`. The CLI validates the request before generation and exits 2 with
  the supported list; the API throws instead. `--locale` requires
  `--out`, defaults to `en` and never uses host detection. All visible counts
  are locale-formatted (English keeps raw digits). Test data renders verbatim in
  every locale; Gherkin keywords, tags, errors, attachment content and names,
  metadata, URIs, the JSON summary, CI text and the default `Tolkira report`
  title stay unchanged. The report always embeds the active `client.*` messages
  as an escaped inert JSON block; the client uses that block as its only source,
  supports every `Intl.PluralRules` category and formats `#` and numeric
  parameters. The client bundle contains no non-English catalog. Catalogs live in
  `src/i18n/locales/`; `scripts/build-i18n.mjs` derives each tag from its file
  name, generates a `MessageKey` union plus `Record` maps, and
  `npm run i18n:check` validates each target with its own `Intl.PluralRules` tag,
  rejecting ASCII double quotes, `<`/`>`, messages over 2000 characters and `=N`
  branches. Adding a
  left-to-right locale is mostly a data step: add the JSON file, then update the
  CLI usage line and tests that name the supported list; RTL also needs a
  `DIRECTIONS` entry. One report carries one locale; there is no in-report
  switcher. See [`docs/I18N.md`](I18N.md).
- Opt-in run history and a Trends view. `--history <file>` reads, appends and
  atomically writes a schema-version-1 aggregate sidecar, keeps the newest 30
  runs, rejects invalid, oversized or unsupported files before writing, and
  dedupes an identical last run by its aggregate id while keeping the old
  timestamp. The report adds a third `Trends` tab from the second run with a
  newest-first table and a decorative pass-rate sparkline; the attempted
  pass-rate helper is now shared with the health banner, so a Trends row with no
  attempts shows `—` while the health banner keeps `No scenarios attempted`.
  `generateReport` accepts `history`, appends the current run and returns the
  list; `renderReport` only renders it as given. The sidecar stores counts,
  status, the resolved title (capped at 200 characters), duration and attachment
  totals only, and the tablist label is now `Report views`. See
  [`docs/AGENT-INTERFACE.md`](AGENT-INTERFACE.md#run-history).
- Behave 1.3.3 real-run verification. A recorded producer fixture covers a
  multiline doc string, a data table, an inline PNG, a multiline error message
  and the `error` status. Legacy Behave line-array `text` and `error_message`
  values are joined before rendering, invalid value shapes are rejected with a
  file/field error, and the `error` and `hook_error` step-result statuses map
  to failed, with `cleanup_error` accepted defensively. Dry-run/WIP statuses and
  scenario-level hook failures without a step result remain documented limits.
- `stripAnsi` benchmark. `npm run bench:ansi` measures fixed clean and
  escape-laden message corpora, compares production with scan-only and
  character-append references, enforces a 500 ms production median budget,
  reports a 1.5x fast-path `keep`/`review` decision and runs in the Node 22 CI
  check job.
- Failed-only preset. A `Failed only` toolbar toggle appears when the run has
  failures plus another present status or an unexecuted row; it keeps the failed
  chip on, hides other statuses and statusless rows, and is encoded as the other
  `hide` statuses plus `hide=unexecuted`. The `unexecuted` value is a
  pseudo-status without a chip, restored only with the preset chip state, and
  cleared by any manual chip change. Header counts and the `N unexecuted` label
  are unchanged.
- CI summary output. `--ci github` emits GitHub Actions annotations for failed,
  undefined and ambiguous scenarios, notices for skipped, pending and unknown
  scenarios, and a final notice with every non-zero bucket and the unexecuted
  count. `--ci markdown` emits deterministic Markdown with complete counts, an
  inert failed-scenario list and skipped names; `--ci-out` writes it to a
  standalone file. Output is offline and capped at 50 error / 20 notice
  annotations, 50 failed scenarios, 500 message characters and 20 skipped
  names, with omitted counts stated and exact totals kept. `--json` and
  `--ci` share stdout only with `--ci-out`. See [`docs/CI.md`](CI.md).
- Native Playwright JSON reporter input. Detection recognises a report with
  `config` and `stats` objects plus `suites` or `errors`; the adapter maps one
  feature per project, file/describe rules, one scenario per test and project,
  retries as separate attempts with the final attempt visible, nested steps,
  expected failures, unexpected passes and flaky outcomes. Inline base64
  attachments and safe in-tree path attachments are embedded, `stdout`/`stderr`
  become text attachments, `text/markdown` error context renders as escaped
  text, and run-level errors become a failed Playwright feature. Trace viewer
  and HTML-report replay are not claimed. See
  [`docs/PLAYWRIGHT-JSON.md`](PLAYWRIGHT-JSON.md).
- Skipped Playwright path attachments are surfaced. A path attachment that
  exists as a regular file but resolves outside the input file's folder and the
  working directory is counted once, summed across inputs and exposed as
  `generateReport().skippedAttachments`. The report renders one escaped notice
  in the shared shell, the CLI writes one stderr warning after a successful HTML
  write, and the compat shim adds the same notice and hint to its `warnings`
  array. The footer now says `Attachments are embedded when available.` for
  every report.
  Missing files, symlinks, URL/UNC paths, trace zips, earlier attempts, inline
  bodies and the working-directory fallback are not counted. Summary schema
  version 2, JSON keys, CI text and exit codes are unchanged.

### Changed

- Located pickles now show their source line in the scenario summary
  (`movie-list.spec.ts:3`), so every test keeps its own line even when a
  Playwright project feature spans several spec files. The feature source label
  adds the line only when a feature has one file and every scenario agrees on
  one positive line; mixed or absent lines keep the file only, multiple files
  keep `N spec files`, and no trailing colon is rendered. JUnit, line-less
  legacy input and Playwright run errors or missing lines stay line-less instead
  of inventing `:1`. The JSON summary, CI text and email are unchanged.
- PDF install guidance now uses `playwright-core` alone with
  `npx playwright-core install chromium-headless-shell`; the `playwright`
  package and the full Chromium build are not required. The documented cost is
  about 13 MB plus 285.8 MB unpacked for the headless shell.
- English report output changes only by `dir="ltr"` on `<html>`, the inert
  `tolkira-messages` JSON block, the generated client script and its CSP hash.
  Visible English text, numbers, percentages, durations, dates and CSS are
  unchanged. Non-English reports add a small style override so long status and
  toolbar labels wrap at 320 px and 200 % text zoom. Characterization hashes and
  goldens were updated intentionally for those changes.
- Test-only: the render unit suite is split by report flow and the browser
  report spec by user journey. Fixture paths, report creation, clipboard stubs
  and the hostile ANSI payload now have one shared helper. No product behaviour
  change.
- Attachment byte accounting, the 50 MB/100 MB attachment caps, fallback names,
  kind and JSON/URI-list/ANSI/plain text presentation now come from one shared
  `src/attachment` module. Caps, summary schema version 2, the summary values and
  the rendered HTML are unchanged. The separate 100 MB total-input cap and the
  stream entry point are unchanged.
- Report and Details pass rates now count attempted (non-skipped) scenarios
  while counts and bars still include skipped results. The header names
  `N scenarios with results` and any `N unexecuted` rows, a run with only
  skipped results states `No scenarios attempted`, multi-file features show
  `N spec files`, Playwright errors carry one location, and summed durations are
  labelled `Test time` and `Scenario time`. The Details environment heading is
  now `Run environment`.

## [0.3.0] - 2026-11-13

### Added

- `CucumberHtmlStream` is a shape-compatible Node `Transform` over Cucumber
  Messages envelopes. It buffers the run until flush and takes
  `RenderReportOptions`, emitting the same HTML as `renderReport` with the same
  title, metadata, logo and accent. It writes no files and emits no summary.
- Matched step parameters render inside `span.param` with their Cucumber
  parameter type from `stepMatchArgumentsLists`; all fragments are escaped and
  the step text sits in `span.stepText` so copy keeps the composed text. Steps
  without exactly one match list, or with invalid, truncated, mismatched or
  overlapping ranges, keep the full plain escaped text. Search, copy and the JSON summary
  are otherwise unchanged.
- JUnit XML producer fixtures for jest-junit, pytest and Gradle, with recorded
  provenance and coverage for suites, test cases, failures, errors, skipped
  cases, testcase-level output attachments and suite-level output tolerance.
  The adapter is unchanged; the fixtures characterise its existing behaviour.
- Feature, rule, background, scenario and examples descriptions render a safe
  GFM subset through `markdown-it`: headings, emphasis, code, links, lists,
  tables and blockquotes. Raw HTML stays escaped, links are limited to
  http(s)/mailto with `rel="noopener noreferrer nofollow"`, and images render
  as alt text only without a network request. Descriptions use a block
  container, headings stay within the report hierarchy (`h3`/`h4`), and tables
  use the focusable scroll region. JUnit `description` attributes are read as
  best-effort feature and scenario descriptions.
- Search accepts official Cucumber tag expressions (`and`, `or`, `not`,
  parentheses and escaped tags) through `@cucumber/tag-expressions`. A valid
  tag-shaped query filters by tags; mixed text/tags and invalid expressions fall
  back to substring search. Status filters and the tag dropdown combine with a
  valid expression using AND, and the 20-newly-opened cap applies to the final
  visible set.
- Search and filters persist in `?query=`, repeated lowercase `?hide=` and
  `?tag=`. A report restores them on load, synchronises the search box, status
  buttons and tag select, and updates the URL with `replaceState` while
  preserving the hash and unrelated parameters. `file://` and blocked
  `replaceState` keep filtering functional. Clearing the tag dropdown always
  applies immediately.
- `require('tolkira/compat/cucumber-html-reporter')` now works from CommonJS.
  A tracked `.cts` wrapper emits `.cjs` plus `.d.cts` declarations, dynamically
  imports the ESM shim and forwards `generate(options, callback?)` without a
  default export. The declarations export `CucumberHtmlReporterOptions` and
  `CompatResult`. Callback-only callers no longer leave an unhandled rejection
  when generation fails. The core, CLI and package root stay ESM-only.
- Messages `meta.ci` renders the CI name (or the URL when the name is absent)
  and http(s) job link, plus the git revision, branch and tag when present. A
  safe http(s), scp-like or `ssh://` GitHub remote links the 7-character commit
  to the full revision; other remotes and schemes keep the short revision as
  plain text. The first non-empty CI block wins in a mixed run, and
  legacy-synthesized meta cannot erase it. CI metadata is HTML-only and the
  summary stays schema version 2.
- Unnamed attachments use a deterministic `attachment.<ext>` fallback across
  Messages and legacy JSON. Known parameterised media types keep their
  extension; unknown types normalise to `application/octet-stream` and
  `attachment.bin`. JSON attachments are
  pretty-printed and escaped without losing big numbers or duplicate keys,
  `text/uri-list` entries link only for http(s), and
  `text/x.cucumber.log+plain` logs render theme-aware SGR, 256-colour and
  truecolour output with a copy action. JSON and logs above 262,144 UTF-8
  bytes fall back to escaped text without parsing; non-SGR control sequences
  and bidi controls are stripped.
- Messages rules render as sections with their keyword, name, description and
  tags, ordered by severity without moving scenarios across rule boundaries.
  Rule tags render once on the section; feature tags render once in the feature
  header. Standalone scenario rows show only their own tags; grouped example
  rows repeat neither outline nor examples tags. Inherited tags stay in the tag
  filter and search. A rule section hides when a filter leaves no
  visible scenario.
- Messages feature and rule backgrounds render their keyword, name and
  description once when either is present. Background steps stay in their
  scenario step lists and are not duplicated. Legacy normalisation marks its
  synthetic background, so legacy JSON never invents rule or background
  structure.
- Compatibility Kit fixtures for `rules`, `backgrounds` and
  `rules-backgrounds`, plus local tag and rule/outline/background compositions.
- Messages scenario outlines are grouped under one outline section with their
  examples blocks. Executed examples are numbered `#1.1`, `#1.2`, `#2.1` and
  keep their own outcome, attachments and anchor. The triage index and copied
  failures include the example number and examples block name.
- Legacy Cucumber JSON arrives with expanded examples and stays flat. Messages
  outlines without examples also stay flat as a deliberate fallback.
- Per-scenario hooks are shown separately from steps, with names, status,
  duration, errors and attachments. Passed hooks are collapsed; failed and
  skipped hooks stay visible.
- BeforeAll/AfterAll test-run hooks get a Hooks section below the feature list,
  with status, duration, errors and attachments.
- Messages undefined steps show "No step definition found." with every
  suggestion snippet, escaped as code and labelled with its language.
  Ambiguous steps show "Multiple matching step definitions found:" with the
  matching patterns and report-relative `uri:line` source references. The lead
  is shown even without suggestion or definition envelopes; diagnostics render
  only for undefined and ambiguous steps and are searchable.
- Executed features and scenarios whose status is not `passed` (undefined,
  ambiguous, pending, skipped, unknown) open by default. Passed scenarios stay
  collapsed unless they carry an image. Unexecuted rows stay collapsed and show
  no outcome; an all-unexecuted feature opens, while a mixed feature opens only
  for an executed non-passed or image scenario. The search cap still opens at
  most 20 rows, now counting only rows the search newly opens.
- The JSON summary gains optional `suggestions` and `definitions` fields on
  summary steps for undefined and ambiguous Messages steps. The fields are
  additive on top of the version-2 summary.
- Compatibility Kit fixtures for `undefined`, `undefined-multiple`,
  `ambiguous`, `all-statuses` and `empty`, plus a `non-passed` stress mode for
  1,000 auto-opened scenarios.
- Legacy JSON and JUnit keep status-only behaviour: undefined and ambiguous
  legacy steps show the lead but never invented snippets or definitions, and
  JUnit renders no diagnostics.

### Changed

- Test fixtures resolve through `test/fixtures.ts` helpers; the browser specs
  no longer repeat `fileURLToPath(new URL(...))` fixture constants.
- Empty and unexecuted scenarios now match the official formatter. A scenario
  whose selected test case started with zero raw step results, including a
  started-but-unfinished case, renders as an unexecuted row without an outcome
  and leaves the header, feature row and bar, triage index, source strip and
  Details matrix. Attachments emitted for an unexecuted attempt are dropped from
  the HTML and summary counts. Never-started pickles stay pruned. An
  all-unexecuted feature gets status `unknown`, stays visible and opens while
  its rows stay collapsed. The header reports executed `passed / total`, so an
  empty run shows `0 / 0`.
- **Breaking:** the JSON summary schema is version 2. Every scenario carries
  `executed`; scenario counts cover executed scenarios only, so
  `counts.scenarios.total` can be smaller than `scenarios.length`. Unexecuted
  entries keep `status: "unknown"` and add `executed: false`. The overall status
  ignores unexecuted scenarios. Legacy Cucumber JSON scenarios with no steps and
  no hooks are now unexecuted, so their scenario totals drop by one compared
  with version 1; legacy steps without a result and JUnit test cases remain
  executed.

### Security

- `--out` and the compatibility shim refuse to overwrite an input file and
  leave the original bytes untouched.
- The 100 MB total input cap is enforced from file metadata before a file is
  read, in the core loader and in `jsonDir` scanning.
- ANSI escape sequences, 8-bit C1 escapes and other C0/C1 controls are removed
  from step, hook and run-hook messages before HTML, JSON summary and clipboard
  copy. Newlines and tabs are kept; text without controls takes a fast path.
- Attachments only keep an explicit media-type allowlist. Unknown or forged
  types normalise to `application/octet-stream` (`attachment.bin`); `text/html`
  is escaped text and SVG is limited to an `<img>` data URI.
- JUnit XML rejects `<!DOCTYPE>` and `<!ENTITY>` declarations outside comments,
  CDATA sections and processing instructions, and reports the declaration kind.

## [0.2.0] - 2026-11-10

### Added

- In the Report view, features and scenarios with any non-passing status
  (including skipped and unknown) are listed first. The "Needs attention" index
  shows five features directly, up to fifteen more behind a disclosure, and up
  to three non-passing scenario links per feature. Details and the JSON summary
  keep their existing order.
- Feature rows show passed/total counts, non-passing counts and a proportion
  bar; the Details feature table is now a feature-by-status matrix with totals
  and durations.
- Feature and scenario anchors: opening a `#scenario-...` link expands the
  target and its ancestors, moves focus to the target summary, and scrolls it
  into view. A compact source strip appears for multi-file runs with per-input
  status, counts and a bar; it is omitted when a URI or file name is ambiguous.
- On viewports of 560 px or narrower the triage index collapses to a one-line
  summary and the source strip hides; the per-feature source badge remains.
- The run header shows the total duration, and each triage row names the first
  failing step with a truncated error excerpt.
- Search opens at most 20 matching scenarios at once and closes them when the
  query is cleared; failure text in the search index is capped per step.

### Fixed

- `--logo` without `--out` now fails with a usage error instead of silently
  ignoring the logo file.
- Non-finite or negative Messages durations are clamped to zero in the JSON
  summary and the HTML report.
- Explicit empty Messages files report the same “Input is empty” diagnostic as
  empty files found by directory scanning.
- Merging two JUnit XML files keeps both features; each input gets its own ID
  namespace.
- Source provenance also checks pickle URIs and ignores inputs without features
  when detecting duplicate file names.
- Large legacy feature files no longer hit the argument limit when expanding
  scenario envelopes.

## [0.1.2] - 2026-11-04

### Fixed

- The `tolkira` bin now runs when npm installs it as a symlink on Linux and
  macOS; previously the main-module check compared the symlink path and the
  resolved module path and silently did nothing.
- The tag filter no longer overflows at 320 px with 200 % text zoom in Firefox
  and WebKit.
- JUnit numeric character references are decoded in names and messages.

## [0.1.1] - 2026-11-04

### Added

- Tag filter in the Report toolbar, combined with text search and status
  filters.
- Search highlighting via the CSS Custom Highlight API, with a safe fallback.
- “Copy failure” action on failed scenarios, including a clipboard fallback
  and polite confirmation.
- Visual report screenshots in CI, uploaded as the `playwright-visual`
  artifact for desktop light/dark, Details, lightbox, 390 px and 320 px text
  zoom.
- JUnit XML edge-case coverage: nested suites, skipped/error cases, system
  output, entities, CDATA, empty suites, missing attributes and malformed XML.
- Strict JUnit XML validation before parsing; malformed documents now fail with
  a file-specific error and a line/column when available.

### Changed

- README rewritten for users: plain language, AI-generation disclosure,
  accessibility notes, Seed-Test link and a shorter internal documentation
  section.
- CI runs on pushes to `main` and uses `actions/checkout@v7` and
  `actions/setup-node@v7`.
- Fixture toolchains are documented as container/CI jobs; no host installs.
- Documentation truth pass for JUnit, the compatibility shim, the comparison
  notes and the remaining-work list.

### Fixed

- JUnit `<failure>` and `<error>` elements without attributes are now marked
  failed; text-only, CDATA-only and self-closing failures no longer report a
  false green.
- JUnit XML rejects unknown or invalid entity references and reports a usable
  line/column for malformed documents.
- Search highlighting preserves offsets for case mappings that change string
  length.
- Clipboard failure now announces “Copy failed”, keeps keyboard focus and does
  not duplicate hook labels or leave an empty `Error:` line.

## [0.1.0] - 2026-11-04

### Added

- Initial repository scaffold: product context, architecture, glossary,
  governance, review protocol, ADRs and OpenSpec bootstrap change.
- Toolchain: TypeScript 7 strict, oxlint, Vitest 5, esbuild, Playwright, CI
  matrix for Node 22/24/26 and npm release workflow.
- Cucumber Messages input and single-file HTML rendering with the Tolkira
  shell.
- Legacy Cucumber JSON adapter with features, scenarios, steps, tags, hooks,
  outlines, doc strings, data tables, statuses, durations and embeddings.
- Screenshot/text attachment preservation and a safe HTML attachment check.
- CLI and API: multiple inputs, directory input, content-based detection, title
  and repeated metadata.
- Stable JSON summary (`--json`, `summarizeReport`, `generateReport`) with
  status counts, durations, attachments and per-scenario failures.
- Visible report shell with title, summary counts, metadata, optional logo and
  accent colour, and system dark mode.
- Simple default report plus optional Details tab; no React runtime.
- Report shell refresh: warm paper surface, hairline sections, monospace
  measurements, fixed thumbnail gutter in scenario rows, chevrons, search that
  opens matching features, empty state, an environment block in Details, and a
  screenshot lightbox with Escape/close support.
- Report CSS now lives in `src/render/report.css` and is generated into
  `src/render/styles.ts`; agents edit real CSS, not a JSON string.
- `tolkira/compat/cucumber-html-reporter` (experimental): old options object,
  warnings for unsupported options, recursive `jsonDir`, `ignoreBadJsonFile`.
- JUnit XML basic mode: suites, test cases, statuses, durations, failures and
  `system-out`/`system-err`; suites map to features, no Gherkin steps or
  screenshots.
- Cucumber compatibility fixtures: cucumber-js 2.3.1-13.3.0, Behave 1.3.3
  (seconds normalised), cucumber-jvm 7.22.1 and cucumber-ruby 12.0.1, including
  Messages fixtures for jvm and ruby. Ruby Messages exceptions now merge
  `exception.message` with the stack trace.
- Removed `@cucumber/html-formatter`; runtime dependencies are
  `@cucumber/messages` and, loaded only for XML input, `fast-xml-parser`.
- Type and text-relative spacing use `rem`; the report reflows at 200 % page
  zoom and doubles cleanly with the browser's text-size setting.
- Independent production A11Y/UX pass: WebKit focus restoration and tabpanel
  entry, focusable table scroll regions, step status glyphs, search that opens
  matched scenarios, grouped Details environment/metadata, lightbox scroll lock,
  and 320 px text-zoom reflow without clipped content.
- Expand-all / collapse-all controls, automatic screenshot disclosure, and
  accessible status labels, permalinks, main landmark and live filter counts.
- Seed-Test comparison harness, screenshots and offline comparison.
- Escaped title/metadata/names, metadata bar, offline/no-CDN check.
- Restrictive CSP, remote attachment rejection, remote Markdown image
  stripping, atomic output writes and a 10 MB size warning.
- Fixtures for Messages (passing and failing), legacy JSON,
  failed/pending/undefined/skipped statuses, screenshots and HTML attachments.
- Unit and Playwright browser tests, including search and an HTML attachment
  execution check.

### Known gaps

- User-supplied custom CSS, external attachment mode, real Behave
  attachments/doc strings, and a broader edge-case matrix.
