# Changelog

All notable changes to Tolkira are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
semantic versioning.

How to read: entries use stable `## [version] - YYYY-MM-DD` headings, newest
first, with Keep a Changelog categories (`Added`, `Changed`, `Fixed`,
`Security`, plus `Breaking` or `Removed` where needed). Canonical docs and
archived OpenSpec evidence hold full contracts; canonical links where relevant
point to user-facing details for humans and agents. Newest release notes are also
linked from [README.md](../README.md), [docs/README.md](README.md) and
[llms.txt](../llms.txt).

## [Unreleased]

## [0.11.1] - 2027-01-02

Patch release with two internal architecture refactors and no user-facing change.
Report, CLI, JSON summary, CI, history, email, PDF, manifest, capabilities and help
outputs, options, formats, defaults and public API are unchanged; version-bearing
outputs carry `0.11.1`. See the [January 2027 architecture audit](research/architecture-2027-01.md).

### Changed

- Share one internal ICU message parser and formatter between runtime
  translation and catalog validation, replacing the duplicate test scanner; a
  parity pin covers every shipped English and German catalog key against the
  compact browser formatter. Evidence:
  [proposal](../openspec/changes/archive/2027-01-02-message-format-leaf/proposal.md),
  [review evidence](../openspec/changes/archive/2027-01-02-message-format-leaf/review-evidence.md).
- Extract a pure feature layout planner from the scenario renderer so row,
  rule-block and anchor ordering are testable without HTML; report markup stays
  unchanged. Evidence:
  [proposal](../openspec/changes/archive/2027-01-02-feature-layout-planner/proposal.md),
  [review evidence](../openspec/changes/archive/2027-01-02-feature-layout-planner/review-evidence.md).

## [0.11.0] - 2027-01-02

Pre-1.0 minor release. New PDF options are opt-in, need `--pdf`, and compose with
existing outputs, except `--pdf-paper` cannot combine with `--pdf-format`. Default report, JSON, CI,
history and index bytes are unchanged, default PDF size/shape is unchanged, and default email gains
only the shared wrap rule; version-bearing outputs carry the 0.11.0 literal (`--capabilities` schema 1
stays unchanged in shape). See [PDF.md](PDF.md) and [EMAIL.md](EMAIL.md).

### Added

- Custom PDF paper via `--pdf-paper <width>x<height>` (`PdfOptions.paper`, B-030): 30 to 5000 mm
  each, up to two decimals, needs `--pdf`, not with `--pdf-format`; width x height sets orientation
  (landscape is not a named option) and narrow paper may wrap or clip wide matrices.
- Literal PDF footer text via `--pdf-footer <text>` (`PdfOptions.footer`, B-022): sanitized,
  escaped, capped at 200 code points, literal only (no placeholders or auto title/URL/date/path),
  off by default and empty off; with `--pdf-page-numbers`, text left and unbroken page numbers
  right; long text may wrap or clip on narrow paper.
- Opt-in Chromium OS sandbox via `--pdf-sandbox` (`PdfOptions.chromiumSandbox`, B-029): off by
  default, no silent fallback; default stays unsandboxed (`chromiumSandbox: false` /
  `--no-sandbox`), root and containers without Linux sandbox support (non-root user, verified
  unprivileged user namespaces, permitting runtime policy) fail clearly, Windows/macOS use their OS
  sandbox; the headless shell ships no SUID helper (SUID support is not verified or documented as
  available).
- Opt-in tagged PDF structure via `--pdf-tagged` (`PdfOptions.tagged`, B-027): off by default, needs
  `--pdf`; Chromium best-effort structure on supported Playwright/Chromium versions, no silent
  untagged fallback, not a PDF/UA or WCAG compliance claim; report HTML is not remediated and
  manual reading-order and screen-reader checks are still required. Tagged PDFs are larger and may
  trigger the advisory `--max-size` PDF size warning with no new cap; see [PDF.md](PDF.md).
- Advisory PDF size warning for `--pdf` output (B-028): a written PDF above the shared `--max-size`
  threshold (default 10 MB) adds one plain English stderr warning with its one-decimal MiB-labelled
  MB size and a hint, without changing bytes, stdout or exit code; raising `--max-size` silences
  it, there is no hard cap or streaming, and `renderPdf` returns bytes silently (CLI-only).

### Fixed

- Shared email heading wrap (B-099): every rendered email carries the shared wrap rule; the
  failed-section heading wraps anywhere where rendered across locales, metadata states, narrow
  widths and failed or all-passed runs (an all-passed run keeps its no-failure heading). Only an
  empty run has no failed-section heading. A metadata-free empty run carries the rule alone and a
  rendered non-empty metadata heading uses the same rule. Default emails include the shared wrap
  rule while emails with a non-empty metadata block stay unchanged. No CLI flag, catalog key, API
  or schema change. See [EMAIL.md](EMAIL.md).

## [0.10.0] - 2026-12-31

Pre-1.0 minor release. Summary schema 2, capabilities schema 1 and default machine outputs stay
unchanged apart from version-bearing outputs, CR normalization and opt-in fields; default report
HTML, CSS and client script changed intentionally for incident panel density and report polish.
Message text containing CR now strips CR (CRLF becomes LF).

### Added

- Opt-in email metadata via `--email-meta` (`EmailOptions.includeMetadata`/`metadata`, #48, B-025):
  off by default, needs `--email`; explicit `--meta` entries render as sanitized escaped plain text
  with no links, 200-code-point cap, unredacted values and no ambient git/CI probing. Typical
  50-row emails stay under 100 KB; escape-heavy names or entries can exceed it; the German
  metadata-free default email 320 px/200 % overflow stays open under B-099. See [EMAIL.md](EMAIL.md).
- Opt-in producer-text path redaction via `--redact-paths`/`redactPaths` (B-068): off by default;
  replaces home/absolute path tokens in producer text, HTML copy/search, JSON step messages,
  CI/index and email snippets with the canonical display path or `[redacted-path]` when empty or
  unstable; path-only (no secrets/OCR/media scrubbing), relative paths and network URLs stay
  unchanged while `file:` URL paths are in scope. See [SECURITY.md](../SECURITY.md).
- Report incident panel density (#43): compact incident summary/triage, closed native text/log
  disclosures in scripted reports, open disclosures in static/print; default no-JS keeps closed
  disclosures operable. See [DESIGN.md](../DESIGN.md).
- Report filter, print and unit polish (#42, B-070): full active tag via title inside the viewport,
  slowest print breaks, grouped count wrapping, `MiB` size labels, ICU plurals and 320 px/200 % wrapping.
- CI browser matrix and docs-only fast path (#46): Linux runs Chromium, Firefox and WebKit as three
  parallel jobs, macOS runs WebKit plus package smoke, docs-only changes skip browser jobs while
  `hygiene`, `check`, `check-windows`, `package` and `workflows` still run; release gates stay three-engine.
- Container install smoke (B-053, #45): digest-pinned `node:22-alpine` and `node:22-slim` install
  and run the checked tarball offline on release and CI.

### Fixed

- Consistent CR stripping (B-098): CR-only and CRLF/mixed producer text now has CR stripped like
  other controls (CRLF becomes LF); clean inputs and inputs without CR or terminal controls keep
  their bytes.

### Security

- Path redaction for shared reports (B-068): `--redact-paths` limits home/absolute path leakage
  while raw producer text remains the default evidence; path-only, no secret redaction/media scrubbing.

Evidence and host checks: [DROP-IN-VALIDATION.md](DROP-IN-VALIDATION.md), [BACKLOG.md](BACKLOG.md)
and archived OpenSpec changes under
[`../openspec/changes/archive/`](../openspec/changes/archive) (`2026-12-31-*`).

## [0.9.2] - 2026-12-28

Patch release with internal structure work and documentation updates; no runtime or report behaviour change.

### Added

- Deterministic file-size ratchet in `npm run hygiene` behind an internal `src/`/`test/` reorganization;
  public declarations, report HTML, JSON summary, static output and browser script stay unchanged. Evidence:
  [proposal](../openspec/changes/archive/2026-12-28-codebase-structure-ratchet/proposal.md).
- Explicit maintainer approval and a written alternatives analysis required for every new runtime or dev
  dependency package name; see [CONTRIBUTING.md](../CONTRIBUTING.md).
- Refreshed README with a Node API quick start and updated screenshots.

## [0.9.1] - 2026-12-24

Patch release fixing 0.9.0 report UX follow-ups and refreshing dependencies. Summary schema 2 stays; default
report HTML changes only through client-script updates, not the external dependency refreshes; summary JSON,
CI, email and static report HTML stay byte-identical to 0.9.0.

### Fixed

- Baseline `?change=` awareness for both panels: the incident panel hides when its scenario row is hidden
  and the slowest panel hides under any non-`all` change filter, restoring on `All` when shared filters
  allow; static/no-JS/print unchanged.
- Deep links to filter-hidden rows clear conflicting `query`/`hide`/`tag`/`change` state once, then reveal
  and focus the row; non-scenario hashes and inactive-tab links never clear filters. Report tabs set roving
  `tabindex`; Expand/Collapse act on visible rows; expanded incident-panel focus clears the sticky bar.
- German `report.slowestNote` singular uses ICU plural (`Das 1 langsamste Szenario nach Szenariodauer.`);
  English unchanged.

### Security

- Runtime `fast-xml-parser` updated to `^5.12.2` with SBOM refreshed; Playwright test/optional-peer packages
  refreshed to 1.66.1 and `fast-check` to 5.0.1; Dependabot groups minor/patch dev updates only; `npm audit`
  reports 0 vulnerabilities.

Evidence: [0.9.1 proposal](../openspec/changes/archive/2026-12-25-report-ux-091-patch/proposal.md).

## [0.9.0] - 2026-12-24

Pre-1.0 minor release; breaking display-URI/fallback changes and migrations below. Schema 2, history schemas
1/2 and manifest schema 1 stay; additive fields are opt-in.

### Breaking

- Display-URI analysis canonicalizes then redacts (`display-uri`): absolute, `file:`, drive, UNC and
  authority display URIs emit canonical decoded visible text; relative URIs with percent escapes,
  backslashes, controls or edge whitespace are canonicalized. Examples:
  `file:///home/<user>/proj/caf%C3%A9.feature` -> `proj/café.feature`; `features/caf%C3%A9.feature` ->
  `features/café.feature`. Stored baseline URIs are re-normalised through `displayUri`, so not every old
  baseline becomes a different identity; old baseline fallbacks may still render stale user-name text until
  re-baselined with 0.9.0. No automatic migration: regenerate affected `--json` baselines with 0.9.0 to a
  new path and pass via `--baseline` (read-only); raw model/attachment URIs stay.
- Featureless/blank-name fallback: Messages pickles without a `gherkinDocument` feature, or blank real
  feature names, use synthetic/fallback features named `displayUri(uri)` or `Feature` when the display URI
  is empty; named real features keep names; old baselines need re-baselining with 0.9.0 (no automatic
  migration). See [AGENT-INTERFACE.md](AGENT-INTERFACE.md).
- Playwright grouping (`--playwright-group-by`/`playwrightGrouping`, `project` default, `file` opt-in)
  affects baseline identity: both sides need the same mode; switching requires a new baseline.

### Added

- `--details` adds extended schema-2/CI fields; `--fail-on <statuses>` exits 3 with manifest `gate`.
- `--ci generic` adds plain-text annotations and aligned CI labels (`Test time`, `scenarios with results`);
  GitHub/Azure sanitize controls/line breaks against injection. See [CI.md](CI.md).
- `--baseline` named lists and `?change` filter (omitted in `--static`); `--index` deterministic Markdown
  artifact index; optional history `revision`; `--slowest <n>` panel (1–50, needs `--out`/`--pdf`).
- Email `--email-limit`/`--email-errors`; PDF `--pdf-format`, `--pdf-header`, `--pdf-page-numbers`;
  collapsible incident panel toggle. See [EMAIL.md](EMAIL.md), [PDF.md](PDF.md) and
  [ADR 0007](adr/0007-optional-pdf-engine.md).

### Changed

- Synthetic features count in summary; blank scenario names show `(unnamed)`/`(unbenannt)` (summary raw);
  retries show `Final attempt`; report HTML/CSS/client changed (full-HTML snapshots re-baseline).

### Fixed

- Incident panel follows filters; search/deep-link/URL/wrapping fixes; parser property tests fix malformed
  legacy JSON and Playwright surrogate errors; CSP scanner and linear ReDoS fix.

### Security

- Bounded `--logo` reader (2 MB cap) and linear SVG prefix scanner; display-URI privacy hardening; GitHub
  annotation sanitization; `markdown-it` 15.2.1 ReDoS fix; raw producer bodies are unredacted by default.
- CodeQL/Scorecard workflows, handle-based reads, no dev source maps in the npm tarball, release
  attestation/immutable releases (new only). See [SECURITY.md](../SECURITY.md),
  [COMPATIBILITY.md](COMPATIBILITY.md), [DROP-IN-VALIDATION.md](DROP-IN-VALIDATION.md) and
  [0.9.0 archive](../openspec/changes/archive/2026-12-24-ci-gate-agent-model/proposal.md).

## [0.8.0] - 2026-12-19

### Added

- Playwright path attachments can be bounded with repeatable `--attachment-root <dir>` or `attachmentRoots`
  API option: supplied roots replace input-folder and working-directory defaults; empty array denies all
  path attachments (inline bodies still embed); roots must be existing directories, and
  out-of-root/unreadable/missing/non-regular/non-local paths are skipped and counted. See
  [PLAYWRIGHT-JSON.md](PLAYWRIGHT-JSON.md).

### Changed

- Large reports use a buffered chunk renderer, atomic chunk writer and single-pass UTF-8 size accounting
  (buffered, not streaming); valid report bytes stay identical. Evidence:
  [proposal](../openspec/changes/archive/2026-12-18-large-report-performance/proposal.md).
- Package JavaScript bundles build with tsdown and one `tsc` declaration pass; development Node floor rises
  to 22.18+ while published `engines.node` stays `>=22`; no runtime change. Evidence:
  [proposal](../openspec/changes/archive/2026-12-19-tsdown-build/proposal.md).

## [0.7.1] - 2026-11-30

### Fixed

- German layout CSS is emitted only for the `de` primary locale, not every non-English locale.
- A rerun with `--out`/`--ci-out` inside a scanned input directory no longer reads its previous output as
  input; POSIX `--out <root>/alias/../...` resolves the OS write target and refuses to overwrite a scanned
  input reached through a symlink.

### Changed

- Status vocabulary, split report view, capped sidecar reader and path-identity helpers are shared modules;
  capabilities and manifest doc examples are pinned to the running package version. No
  report/summary/CI/email/history output changes. Evidence: [0.7.1
  archive](../openspec/changes/archive/2026-11-30-output-dotdot-identity/proposal.md).

## [0.7.0] - 2026-11-27

### Added

- Report view shows the first scenario needing attention in an incident panel above baseline and triage,
  with full steps/hooks/diagnostics/doc strings/tables/attachments/earlier attempts/copy actions and a
  compact summary; renders in default, static, print and PDF. See [DESIGN.md](../DESIGN.md) and
  [proposal](../openspec/changes/archive/2026-11-27-report-incident-review/proposal.md).
- Details view adds a server-rendered tag overview (executed/failed/skipped counts per tag, sorted by failed
  then scenario count, capped at 50 rows with complete count).
- `--capabilities` prints deterministic schema-1 JSON (version, Node range, inputs, outputs, schemas,
  locales, limits, defaults, exit codes); `--manifest <file>` writes a schema-1 run manifest atomically
  (status, counts, attachments, skipped count, written artifacts, first 10 failures, relative paths, can be
  the only output). `docs/AGENT-SNIPPET.md` ships and links from `llms.txt`. See
  [AGENT-INTERFACE.md](AGENT-INTERFACE.md).
- Scripted reports carry the bundled `@cucumber/tag-expressions` MIT notice after the last script; package
  ships `THIRD-PARTY-NOTICES.md`.

### Changed

- Report shell uses the Incident review visual language (neutral paper/ink, system sans, mono measurements,
  compact chips, rules; details/trends/static inherit tokens).
- Quality tooling and release hardening: strict TypeScript/oxlint/Oxfmt/coverage floor/knip gate,
  single-tarball `package:check` and split release workflow publishing the checked artifact with SBOM,
  pinned Action SHAs and workflow lint. See [CONTRIBUTING.md](../CONTRIBUTING.md) and
  [AGENTS.md](../AGENTS.md).

### Fixed

- Toolbar expand/collapse controls wrap at 320 px/200 % text instead of widening the page; workflow commands
  quote the versioned tarball path.

Evidence: [0.7.0 archive](../openspec/changes/archive/2026-11-26-0.7-agent-surface/proposal.md) and sibling
2026-11-26..27 entries.

## [0.6.1] - 2026-11-25

### Fixed

- Both report forms render one `<main>` landmark wrapping Report, Details and Trends; Details metadata
  stacks at 320 px/200 % text and wraps long URLs; header/view semantics stay intact.
- History reads strip one leading UTF-8 BOM and writers emit BOM-free files; `writeHistory` validates full
  documents before writing; loader input accounting counts only loaded groups, skips empty Messages shards,
  and keeps the 100 MB total cap on unique content.
- Summary per-scenario attachment counts now match report rendering; deterministic shared UTF-16 sorting
  makes JSON/CI/report order independent of host locale.
- Playwright fixes: final result picks the last/equal retry or highest distinct retry (later start wins
  ties; zero timestamps render no 1970 date), expected skips no longer hide failed/unexpected-pass results,
  specs without `file` inherit suite file; Messages `attempt` must be non-negative safe integer.
- GitHub/Markdown identity strings cap at 200 code points with `[truncated]`; failed `--out`/`--ci-out`
  writes report clean one-lined paths and Node error codes with no temp/UUID leaks; compat
  `ignoreBadJsonFile` skips non-feature arrays like detection.
- Shared display-URI `analyzePath` rule handles absolute/file URLs, drives, `/mnt/<drive>`, encoded
  separators, home segments and relative paths consistently; UTF-16 surrogate fallback data URIs work;
  compat duplicate merge avoids spread `RangeError`; one-line Playwright detection avoids double parse.
- Legacy JSON uses `options.startedAt` only (no clock read, no invented dates); history accepts ISO-8601
  zoned timestamps; JUnit accepts only the five XML names plus valid numeric references and rejects
  unknown/malformed entities; release workflow tests/build/pack ordering covered.

### Changed

- Tolkira-written files stay owner-only (`0600`) on POSIX; Windows inherits destination ACL. Evidence:
  [0.6.1 hardening](../openspec/changes/archive/2026-11-25-0.6.1-hardening/proposal.md).

## [0.6.0] - 2026-11-24

### Added

- `--static` (API `static: true`) writes one script-free, all-expanded report with `script-src 'none'` CSP,
  stacked Report/Details/Trends, inline images and no toolbar/copy/lightbox/tab bar; needs `--out` or
  `--pdf`; default report gains no static markup.
- `--baseline <file>` reads a read-only earlier schema-2 summary (10 MiB cap, regular-file check, BOM,
  prototype/nesting/malformed rejection) and adds a comparison panel, localized new-failure/fixed badges,
  seven-count JSON block with per-scenario `change` and one Markdown CI line; matching is name-first then
  example coordinate then display URI; without flag nothing changes.
- `--history-limit <n>` (1–365, default 30) bounds runs read/appended/written/rendered and exports history
  helpers; sidecar uses schema 2 when window >30 or file already schema 2, readers accept 1/2, lowering the
  window drops older runs.
- Early input warning before parsing when inputs total ≥50 MiB: one advisory stderr line without paths, exit
  code or output changes; 100 MB cap and `--max-size` warning unchanged.

### Changed

- JSON summary adds optional Messages outline `example` coordinate (`#<examples>.<example>`) after `attempt`
  (schema 2; no HTML/CI/email change).
- `writeHistory` validates runs, rejects ids over 128 UTF-16 units, serialized files over 1 MiB and
  non-finite durations, prunes oldest while keeping newest; anchor targets clear the sticky topbar at
  wrapped heights; Trends shell wraps tabs and keeps headers/sparkline stable.

Evidence: [0.6.0 archive](../openspec/changes/archive/2026-11-24-0.6-baseline-comparison/proposal.md) and
sibling 2026-11-24 entries.

## [0.5.1] - 2026-11-23

### Fixed

- German Details Run panel stacks label/value rows at ≤560 px so byte counts do not split at 320 px/200 %
  text; A4 print stays two-column.
- Byte counts reach `format.bytes` as raw numbers for plural selection; default copy unchanged.
- A JUnit XML directory skips well-formed zero-test documents instead of failing the whole run; wrapper,
  multi-root, malformed and explicitly named zero-test files still fail.

## [0.5.0] - 2026-11-23

### Added

- Retried scenarios show a collapsed JavaScript-free `Earlier attempts` block (up to three earlier starts
  with status/duration/first failure, `3 of 5` cap); single-input Playwright reports may add one earlier
  failed screenshot under a separate 10 MB budget. Legacy JSON has no earlier attempts;
  summary/JSON/CI/email/history unchanged.
- Skipped Playwright path attachments show a sanitized base name and reason
  (out-of-root/missing/unreadable/non-regular/non-local), listed up to three per scenario while the run
  count includes all skipped paths; CLI warning names no paths.
- History sidecar gains optional `flaky` count (`@flaky` tag or passed after retry); Trends adds Flaky/Flaky
  share columns with a proxy note; history schema stays 1.
- `--ci azure` emits capped escaped Azure logging commands and a final count line without
  `##vso[task.complete]`, keeping exit 0; docs add Azure DevOps, Jenkins HTML Publisher and sharded-report
  recipes.
- Details Run panel adds size diagnostics (unique input files/bytes, decoded attachments, exact HTML bytes,
  largest attachments); `GeneratedReport` adds `inputFiles`/`inputBytes`; `--max-size` warning names report
  HTML/input/attachment sizes.
- Metadata values that are safe absolute `http(s)` URLs render as links in report, print/PDF and compat
  metadata; other schemes/malformed values stay escaped text.

### Changed

- Embedded report CSS is minified at build time from `report.css` (every report carries fewer stylesheet
  bytes; selectors/layout unchanged); CI adds a Windows Node 22 full-check job.

Evidence: [0.5.0 archive](../openspec/changes/archive/2026-11-22-retry-evidence/proposal.md) and sibling
2026-11-19..23 entries.

## [0.4.0] - 2026-11-22

### Added

- JUnit XML nested-class split: multiple classnames with `$`/dotted classes emit one feature per class;
  classname-template suites keep one; feature totals/names change. See [JUNIT-XML.md](JUNIT-XML.md).
- Legacy JSON hook `output` renders text attachments; `@flaky` gets a badge/run count; Playwright final
  attempts add skipped-attachment diagnostics.
- Compatibility `jsonDir` runs write a merged `<output>.json` sidecar (merge by URI, duplicate elements
  concatenated, `retried: 0`, atomic; invalid/conflicting targets refused). See
  [COMPATIBILITY.md](COMPATIBILITY.md).
- Opt-in HTML email summary `--email <file>`/`renderEmail`: 600 px table with title/status, pass rate,
  counts, durations, attachments and first five failed scenarios; `--locale` applies; no sending or remote
  assets/logo. See [EMAIL.md](EMAIL.md).
- Opt-in PDF export `--pdf <file>`, `--pdf-timeout <ms>` and `renderPdf(html, options)` via optional
  `playwright-core` Chromium: prints the report print view (A4, 12 mm margins, print view, all
  details/images); before email; failures exit 1 and keep report. See [PDF.md](PDF.md), [ADR
  0007](adr/0007-optional-pdf-engine.md).
- Browser print/Save as PDF stylesheet and beforeprint/afterprint detail reveal; without JavaScript
  the active Report prints with closed details unchanged.
- Report localisation `--locale en|de`: translated shell/status/accessibility text, locale counts/plurals;
  test data/JSON/CI/English unchanged; one locale, no switcher. See [I18N.md](I18N.md).
- Opt-in history `--history <file>` and Trends tab: schema-1 aggregate sidecar (newest 30 runs) with
  pass-rate sparkline. See [AGENT-INTERFACE.md](AGENT-INTERFACE.md).
- Real Behave 1.3.3 fixture (error statuses map to failed); `bench:ansi` budget; `Failed only` preset
  (`hide=unexecuted`); `--ci github`/`--ci markdown`/`--ci-out` output. See [CI.md](CI.md).
- Native Playwright JSON input: projects/rules/retries/final attempt, nested steps, expected failures, flaky
  outcomes, inline/safe path attachments, stdout/stderr, run-level errors. See
  [PLAYWRIGHT-JSON.md](PLAYWRIGHT-JSON.md).
- Skipped Playwright path attachments surface as `skippedAttachments`, report notice and CLI/compat
  warnings.

### Changed

- Playwright located pickles show `file:line` in scenario summaries; feature source labels include a line
  only when unambiguous (`N spec files` for multi-file features).
- PDF install uses `playwright-core` and `chromium-headless-shell` only; English report adds `dir="ltr"`,
  inert messages block and client script/CSP hash.
- Pass rates count attempted non-skipped scenarios; labels use `Test time`, `Scenario time`, `Run
  environment`, `scenarios with results` and `N unexecuted`.

Evidence: [0.4.0 archive](../openspec/changes/archive/2026-11-20-add-email-summary/proposal.md) and sibling
2026-11-19..22 entries.

## [0.3.0] - 2026-11-13

### Breaking

- JSON summary schema version 2: every scenario has `executed`; scenario counts cover executed
  rows only (`counts.scenarios.total` can be smaller than `scenarios.length`); unexecuted rows keep
  `status: "unknown"` and `executed: false`; overall status ignores unexecuted scenarios. Legacy JSON
  scenarios with no steps/hooks become unexecuted (totals drop by one vs v1); legacy steps without
  result and JUnit cases remain executed. Migration: schema-2 consumers must accept `executed`;
  legacy no-step scenarios become unexecuted, so `counts.scenarios.total` can be smaller than
  `scenarios.length`.

### Added

- `CucumberHtmlStream` Node Transform over Messages envelopes: buffers the run and emits the same HTML as
  `renderReport` (title/metadata/logo/accent), writes no files or summary.
- Matched Messages step parameters render with their Cucumber parameter type in `span.param`;
  ambiguous/unmatched/overlapping ranges stay plain escaped text.
- JUnit producer fixtures for jest-junit, pytest and Gradle with provenance; adapter unchanged.
- Safe GFM descriptions via `markdown-it` for feature/rule/background/scenario/examples (raw HTML escaped;
  http(s)/mailto links with rel; images alt text only); JUnit description attributes best-effort.
- Search accepts Cucumber tag expressions (`and`, `or`, `not`, parentheses, escaped tags; invalid/mixed
  falls back to substring; combines by AND); search/filter state persists in `?query=`, repeated `?hide=`,
  `?tag=` via `replaceState`.
- CommonJS `require('tolkira/compat/cucumber-html-reporter')` via `.cts` wrapper to `.cjs`/`.d.cts` with
  `generate(options, callback?)`; core stays ESM-only. Messages `meta.ci` renders CI name/URL, job link and
  git revision/branch/tag (HTML-only).
- Attachments: deterministic `attachment.<ext>` names, pretty JSON, http(s) URI-list links, cucumber ANSI
  logs; JSON/logs over 262,144 bytes fall back to escaped text; non-SGR controls stripped.
- Messages rules, backgrounds, outlines with numbered examples (`#1.1`), hooks sections; undefined/ambiguous
  steps show suggestions/definitions (optional summary fields).
- Executed non-passed/unknown scenarios open by default; unexecuted rows stay collapsed without outcome;
  search opens at most 20 matches; fixtures cover all statuses/empty/stress.

### Changed

- Empty/unexecuted scenarios match the official formatter: zero-result started cases render unexecuted with
  attachments dropped; never-started pickles stay pruned; all-unexecuted features merge as `unknown` and
  open; header shows `passed / total` (`0 / 0` empty).

### Security

- `--out` and compat shim refuse to overwrite inputs; 100 MB total input cap checked from metadata before
  reads in loader and `jsonDir` scanning.
- ANSI/C0/C1 controls stripped from step/hook/run-hook messages before HTML/JSON/copy (newlines/tabs kept);
  attachment media allowlist (unknown/forged -> `application/octet-stream`, `text/html` escaped, SVG only as
  `<img>` data URI); JUnit rejects `<!DOCTYPE>`/`<!ENTITY>` outside comments/CDATA/PIs.

Evidence: [0.3.0 archive](../openspec/changes/archive/2026-11-13-parity-final/proposal.md) and sibling
2026-11-10..13 entries.

## [0.2.0] - 2026-11-10

### Added

- Exception-first Report view: non-passing features/scenarios (including skipped/unknown) list first; Needs
  attention index shows five features plus up to fifteen behind a disclosure, with up to three non-passing
  links per feature; Details/JSON summary order unchanged.
- Feature rows show passed/total and non-passing counts with proportion bars; Details feature table becomes
  a feature-by-status matrix with totals/durations.
- Feature/scenario anchors expand target and ancestors, focus and scroll; multi-file source strip shows
  per-input status/counts/bar (omitted when names ambiguous); narrow viewports collapse triage and hide
  source strip.
- Run header shows total duration; triage rows name first failing step with truncated error; search opens at
  most 20 matching scenarios and closes on clear.

### Fixed

- `--logo` without `--out` fails with usage error; non-finite/negative Messages durations clamp to zero;
  explicit empty Messages files get the same “Input is empty” diagnostic.
- Merging two JUnit XML files keeps both features with separate ID namespaces; source provenance checks
  pickle URIs and ignores featureless inputs when detecting duplicate names; large legacy feature expansion
  avoids argument-limit errors.

## [0.1.2] - 2026-11-04

### Fixed

- `tolkira` bin runs when installed as a symlink on Linux/macOS (main-module check compares symlink path and
  resolved module path).
- Tag filter no longer overflows at 320 px/200 % text in Firefox/WebKit; JUnit numeric character references
  decode in names and messages.

## [0.1.1] - 2026-11-04

### Added

- Tag filter in Report toolbar combined with text search and status filters; search highlighting via CSS
  Custom Highlight API with fallback; “Copy failure” action on failed scenarios with clipboard fallback and
  polite confirmation.
- Visual report screenshots uploaded as `playwright-visual` CI artifact (desktop light/dark, Details,
  lightbox, 390 px/320 px text zoom); JUnit edge-case coverage and strict validation with file-specific
  line/column errors.

### Changed

- README rewritten in plain language with AI-generation disclosure, accessibility notes and Seed-Test link;
  CI runs on pushes to `main`; fixture toolchains documented as container/CI jobs.

### Fixed

- JUnit `<failure>`/`<error>` elements without attributes mark failed (text/CDATA/self-closing no longer
  false green); unknown/invalid entity references rejected; search highlighting preserves offsets for case
  mappings; clipboard failure announces “Copy failed”, keeps focus and avoids duplicate hook labels/empty
  `Error:`.

## [0.1.0] - 2026-11-04

Initial release. Known gaps at the time: user-supplied custom CSS, external attachment mode, real Behave
attachments/doc strings and a broader edge-case matrix.

### Added

- Initial repository scaffold: product context, architecture, glossary, governance, review protocol, ADRs
  and OpenSpec bootstrap; toolchain TypeScript strict, oxlint, Vitest, esbuild, Playwright, Node 22/24/26 CI
  matrix and npm release workflow.
- Cucumber Messages input and single-file HTML rendering with the Tolkira shell; legacy Cucumber JSON
  adapter (features, scenarios, steps, tags, hooks, outlines, doc strings, data tables, statuses, durations,
  embeddings); screenshot/text attachment preservation and safe HTML attachment check.
- CLI/API: multiple inputs, directory input, content-based detection, title and repeated metadata; stable
  JSON summary (`--json`, `summarizeReport`, `generateReport`) with counts, durations, attachments and
  per-scenario failures.
- Visible report shell with title, summary counts, metadata, optional logo, accent colour and system dark
  mode; simple default report plus Details tab without React; warm paper refresh, monospace measurements,
  search, environment block and screenshot lightbox; CSS source in `src/render/report.css`.
- Experimental `tolkira/compat/cucumber-html-reporter` shim (legacy options, unsupported-option warnings,
  recursive `jsonDir`, `ignoreBadJsonFile`); JUnit XML basic mode (suites/test
  cases/statuses/durations/failures, `system-out`/`system-err`); producer fixtures for cucumber-js
  2.3.1–13.3.0, Behave 1.3.3, cucumber-jvm 7.22.1 and cucumber-ruby 12.0.1 (Messages fixtures; Ruby
  exceptions merge message and stack).
- Runtime dependencies `@cucumber/messages` and `fast-xml-parser` (XML input only);
  `@cucumber/html-formatter` removed. Report uses `rem` spacing, 200 % zoom reflow and text-size scaling;
  accessibility pass adds WebKit focus restoration, tabpanel entry, focusable scroll regions, status glyphs,
  lightbox scroll lock and 320 px reflow; expand/collapse controls, permalinks, live filter counts.
- Security baseline: escaped title/metadata/names, remote attachment rejection, remote Markdown image
  stripping, restrictive CSP, atomic output writes and 10 MB size warning; offline/no-CDN checks, Seed-Test
  comparison harness and screenshots; unit and Playwright tests.

Evidence: [0.1.0 archive](../openspec/changes/archive/2026-11-04-bootstrap-tolkira-core/proposal.md) and
sibling 2026-11-04 entries.

[Unreleased]: https://github.com/Silasoa/tolkira/compare/v0.11.1...HEAD
[0.11.1]: https://github.com/Silasoa/tolkira/compare/v0.11.0...v0.11.1
[0.11.0]: https://github.com/Silasoa/tolkira/compare/v0.10.0...v0.11.0
[0.10.0]: https://github.com/Silasoa/tolkira/compare/v0.9.2...v0.10.0
[0.9.2]: https://github.com/Silasoa/tolkira/compare/v0.9.1...v0.9.2
[0.9.1]: https://github.com/Silasoa/tolkira/compare/v0.9.0...v0.9.1
[0.9.0]: https://github.com/Silasoa/tolkira/compare/v0.8.0...v0.9.0
[0.8.0]: https://github.com/Silasoa/tolkira/compare/v0.7.1...v0.8.0
[0.7.1]: https://github.com/Silasoa/tolkira/compare/v0.7.0...v0.7.1
[0.7.0]: https://github.com/Silasoa/tolkira/compare/v0.6.1...v0.7.0
[0.6.1]: https://github.com/Silasoa/tolkira/compare/v0.6.0...v0.6.1
[0.6.0]: https://github.com/Silasoa/tolkira/compare/v0.5.1...v0.6.0
[0.5.1]: https://github.com/Silasoa/tolkira/compare/v0.5.0...v0.5.1
[0.5.0]: https://github.com/Silasoa/tolkira/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/Silasoa/tolkira/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/Silasoa/tolkira/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/Silasoa/tolkira/compare/v0.1.2...v0.2.0
[0.1.2]: https://github.com/Silasoa/tolkira/compare/v0.1.1...v0.1.2
[0.1.1]: https://github.com/Silasoa/tolkira/compare/v0.1.0...v0.1.1
[0.1.0]: https://github.com/Silasoa/tolkira/releases/tag/v0.1.0
