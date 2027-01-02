# Tolkira — Product Context

<!-- Human-readable product context for Tolkira. -->

## Vision

One embeddable, offline HTML report for every test result that matters —
starting with the two Cucumber formats teams actually have: legacy JSON and
modern Messages.

A good report answers five questions in under thirty seconds:

1. Did everything pass?
2. What failed, and why?
3. What did it look like? (screenshot, video, log)
4. Can I find the relevant scenario quickly?
5. Can I share one file with someone else?

Everything else is secondary.

## The problem

The de-facto open-source report for Cucumber JSON,
`cucumber-html-reporter`, was dormant for about two years:

- no release between October 2024 and the 7.2.1 patch on 2026-11-25;
- 91 open issues (verified 2026-12-19);
- old runtime dependencies, including a second copy of Cucumber 9;
- Bootstrap 3/jQuery/Google Charts loaded from CDNs;
- legacy JSON only.

The alternatives each solve one part:

- **Official Cucumber HTML formatter** - modern, Messages-only, single-file,
  good attachments/search/filter, but no legacy JSON, dashboard, metadata,
  history or branding.
- **multiple-cucumber-html-reporter** - active, dashboard, metadata, trends,
  i18n, multi-run; reads Messages since 4.6, but still folder-based, with
  single-file support only planned.
- **Allure 3** - powerful history/trends/retries/quality gates; can produce a
  single file through the Awesome plugin, but the default workflow is a heavier
  static site.

There is a gap for a **lightweight, Cucumber-native, one-small-file report that
accepts both legacy JSON and Messages, preserves screenshots, and adds an
agent-readable summary without a server or telemetry**. Single-file output alone
is no longer a differentiator - the official formatter and Allure both offer
it. The gap is the combination.

## Audience

- Teams with existing cucumber-js, cucumber-jvm, cucumber-ruby, Behave, Behat,
  Reqnroll or Karate pipelines.
- Consultancies and platforms that embed reports in their own UI (iframe,
  `srcdoc`, CI artefact).
- CI engineers who need one offline file and no server.
- Teams migrating from legacy JSON to Messages at their own pace.
- AI agents and CI tools that need the test outcome as structured data, not only
  as a human-readable page.

## Jobs to be done

- “Show me the failed scenario and its screenshot without opening five tools.”
- “Give me one HTML file I can attach to a ticket or CI run.”
- “Keep our old JSON reports working while we move to Messages.”
- “Add our logo, title and environment metadata without forking a UI.”
- "Do not send our test data to a third party."
- "Give my agent a stable summary it can read without scraping HTML."

## Scope

### v0.1 — hybrid report core

- CLI and API.
- Legacy JSON, Messages and JUnit XML (basic) input, auto-detected.
- Multiple inputs/directories merged into one report.
- Legacy JSON → Messages normalisation with attachments preserved.
- Single self-contained HTML, no CDN, no network requests.
- Official Cucumber Messages as the data model; Tolkira owns the report shell
  and the simple Gherkin/step presentation.
- Shell: title, metadata, summary, dark mode, logo, brand colours, basic CSS.
- Machine-readable JSON summary with a versioned schema for agents and CI.
- Search, status filters, tag filters.
- Security baseline: escaping, safe attachments, no telemetry.
- Tests with fixtures from several Cucumber implementations.

### v0.2 — triage overview

- Exception-first Report list: non-passing features and scenarios first.
- A "Needs attention" index with counts and links into the collapsed detail.
- Feature rows with passed/attempted counts and proportion bars.
- Feature-by-status matrix in Details.
- Source strip for multi-file runs with real provenance.
- Batched CLI edge fixes from the 0.1.2 audit.

### v0.4 — Playwright input

- Native Playwright JSON adapter: projects, file/describe rules, retries with
  the final attempt visible, nested steps, expected/unexpected outcomes,
  attachments and run-level errors.

### CI output

- `--ci github` annotations, `--ci azure` Azure DevOps logging commands,
  `--ci generic` plain-text annotation lines and `--ci markdown` summary text
  for stdout, `$GITHUB_STEP_SUMMARY`, a PR step or `--ci-out`.
  [`CI.md`](CI.md) also documents Jenkins HTML Publisher and
  sharded-report recipes (not live-tested).

### Size warnings

- An early input warning on stderr when the resolved input files total at least
  50 MiB, plus the existing post-render `--max-size` warning (default 10 MB).
  The post-render threshold is shared by the report HTML warning and the
  advisory PDF size warning: a successful PDF write above the threshold adds one
  plain English stderr line with the actual one-decimal MiB-labelled MB size,
  the raw threshold and a reduction hint, without a cap or output change. All
  warnings are advisory, name no input path and change no output or exit code.
  The early total counts each resolved path once; identical content under two
  paths counts twice, so it can differ from the report-size warning's
  content-deduped `input` value.

### History and trends

- Opt-in `--history <file>` sidecar with a configurable window of 1 to 365
  aggregate runs (`--history-limit <n>`, default 30) and a Trends tab from the
  second run; aggregate-only data, one CLI writer, no server and no
  scenario-level history. Lowering the window drops older runs on the next write.
  With `--details`, entries may add the optional sanitized `revision` (1 to 200
  code points, omitted when empty); `--details` with `--history` requires
  `--json`, `--ci`, `--manifest` or `--index`.

### Tag overview

- Details panel with executed scenario, failed and skipped counts per tag,
  failing tags first, then scenario count and fixed code-unit order, capped at
  50 rows with the complete tag count. It counts every executed row, including
  pending, undefined and ambiguous results; unexecuted-only tags show zeros.
- Server-rendered and independent of the toolbar filter; the tag filter still
  offers tags that only appear on unexecuted rows.
- The native tag `<select>` keeps its option values, `?tag=` state and
  localized accessible label, and exposes the full active tag through its
  `title` (empty when no tag is active). It stays inside the viewport with no
  horizontal page overflow at 320 px with 200 % text, even for a long active
  tag selected directly or restored from the URL.

### Agent surface

- `--details` (requires `--json`, `--ci`, `--manifest` or `--index`) adds
  optional detail fields to the schema-2 summary, source locations to GitHub
  and generic annotations and `Warnings:`/`Retries:` lines to Markdown CI.
- CLI-only `--fail-on <statuses>` writes all non-manifest outputs and machine
  stdout unchanged, adds only the manifest's optional `gate` block and exits 3
  when a listed status matches an executed scenario or the overall run status.
- `tolkira --capabilities` prints one deterministic schema-1 JSON document with
  the installed facts, without an input.
- Opt-in `--manifest <file>` writes a schema-1 run trail after the other files:
  status, counts, attachments, skipped-attachment count, the artifacts written
  before it and the first 10 failures. It is written last, atomic with mode
  `0600`, and carries no timestamp or input path.
- Opt-in `--index <file>` writes a deterministic Markdown artifact index with
  the exact Markdown CI body, relative RFC 3986 links to the files written
  before it and a planned link to a requested manifest; it is atomic with mode
  `0600`, can be the only output and rejects cross-volume links before reads or
  writes.
- A copy-paste agent block ships as `docs/AGENT-SNIPPET.md` and in the package.

### Baseline comparison

- Opt-in `--baseline <file>` compares the current run with an earlier schema-2
  `--json` summary: a server-rendered "Compared with baseline" panel with
  counts plus New failures, Fixed and Not in this run lists (10 each), localized
  new-failure/fixed row badges, a localized toolbar Baseline change filter
  (`All`, `New failures`, `Fixed`, `Changed`; `?change=` URL state; AND with
  search/status/tag), a seven-count JSON block with capped `newFailures`/`fixed`
  arrays and per-scenario `change`, and one Markdown CI baseline line plus
  non-empty `### New failures`/`### Fixed` sections. Its CSS and script are
  baseline-conditional, so without the flag the report, CI and email bytes and
  the shared default client bundle are unchanged; email baseline depth is
  deferred. The baseline is read-only, capped at 10 MiB and never embedded by
  path. There is no automatic writer, scenario-level history, run store or
  flaky trend; one baseline belongs to one suite and variant, and sharded runs
  compare the merged run. The report becomes a two-run artifact (baseline +
  current).

### Localisation

- `--locale en|de` localizes the report shell, labels and accessibility text;
  English is the default. Test data, Gherkin keywords, attachment content and
  names, metadata and URIs render unchanged in every locale; the JSON summary
  and CI text stay English. `de-AT` uses the German catalog and keeps its `lang`
  tag. One report is one locale: no detection, switcher or RTL layout.

### Print

- Browser print/Save as PDF for the complete text and screenshot archive: all
  present views and every detail with JavaScript, a light palette from dark
  mode, fitted tables and page breaks. Rows in the opt-in `--slowest` panel
  stay whole in print/PDF (`.slowestItem` print `break-inside: avoid`);
  ordinary triage rows keep their default print breaks. An active filter still
  narrows the Report view, so clear it for the whole run. Without JavaScript the
  active Report prints with closed details unchanged; use `--static` for a
  script-free all-expanded print. The failed-only filter plus print is the
  failures-only archival print. Browser headers/footers and page numbers stay
  user-controlled; video/audio do not print and unusually wide matrices may need
  landscape. Report size rows label binary 1024² values as `MiB` with the
  existing 1 MiB threshold and exact-byte row; CLI size warnings keep `MB`. The
  opt-in PDF export adds its own optional escaped title header, literal escaped
  footer text and language-neutral page numbers without browser chrome. No print
  button or custom page-number formatting.

### Static no-JS report

- Opt-in `--static` (API `static: true`) writes one script-free, all-expanded
  archive: every feature, scenario, hook group, earlier attempt, text attachment
  and the triage rest list is open; Report, Details and Trends are stacked
  visible sections with exactly one `<main>`. The tab bar, search/status/tag
  filters, baseline change filter, copy-failure and log-copy buttons, lightbox
  and image buttons are removed instead of left inert, and images render inline.
  The CSP is `script-src 'none'` with `connect-src 'none'`. The mode needs
  `--out` or `--pdf`; the default report without a Trends section gains no
  static or Trends markup; a default report with two or more history runs
  gains the Trends shell CSS. A bookmarked
  `?query=`/`?hide=`/`?tag=`/`?change=` URL shows the full report because no
  script restores it. Print/PDF include every present section and open detail. It is for hosts
  that block scripts and for archival copies; it does not repair CSS or `data:`
  images blocked by a host CSP and does not restore scripts. See
  [`CI.md`](CI.md#jenkins-html-publisher) for Jenkins.

### PDF export

- Opt-in `--pdf <file>` prints the same complete archive through optional
  Playwright Chromium: A4 portrait by default, 12 mm print CSS margins, light
  palette, fitted tables, no header/footer/URL/page numbers by default,
  Chromium-only; or US Letter with `--pdf-format letter` (exact lowercase, needs
  `--pdf`; API `format: 'letter'`). Opt-in `--pdf-header` (API `header`/`title`)
  prints an escaped, sanitized title header (default `Tolkira report`, capped at
  200 code points) and `--pdf-page-numbers` (API `pageNumbers`) prints
  language-neutral `pageNumber`/`totalPages` footer numbers; both need `--pdf`
  and are off by default with unchanged default options/bytes. Opt-in
  `--pdf-footer <text>` (API `footer`) adds literal escaped/capped footer text
  (off by default; empty or sanitized-empty treated as off; no placeholder
  expansion or auto title/URL/date/path; centered alone and with page numbers a
  full-width flex row inset 12 mm left and right with text left and unbroken
  page numbers right) and needs `--pdf`. Opt-in
  `--pdf-paper <width>x<height>` (API `paper`) selects custom paper dimensions
  in millimetres (30 to 5000 each, up to two decimals, mutually exclusive with
  `--pdf-format`, needs `--pdf`); width × height determines orientation, narrow
  custom paper may wrap or clip wide matrices and footer text (accepted limit),
  and landscape is not a named option. Opt-in `--pdf-sandbox` (off by default,
  needs `--pdf`) / `chromiumSandbox: true` enables the Chromium OS sandbox as
  defense-in-depth with no silent fallback; the default launch stays unsandboxed
  (`chromiumSandbox: false` / `--no-sandbox`), root and containers without Linux
  sandbox support (for example unprivileged user namespaces and a permitting
  runtime policy) fail clearly, and Windows/macOS use their OS sandbox.
  Opt-in `--pdf-tagged` (off by default, needs `--pdf`) adds Chromium
  best-effort tagged PDF structure on supported Playwright/Chromium versions
  with no silent untagged fallback; it is not a PDF/UA or WCAG compliance claim,
  and larger tagged PDFs can trigger the advisory `--max-size` PDF size warning.
  It composes with `--pdf-paper`, `--pdf-footer` and `--pdf-sandbox`.
  `--pdf-timeout <ms>`
  overrides the five-minute render deadline. It composes with the report, email, history, JSON, CI, index and
  manifest outputs and follows the report locale; a fresh page means no CLI
  filter state. The write order is report → PDF → email → history → `--ci-out` →
  index → manifest → stdout. A missing engine
  exits 1 with the install command. The PDF-only route has no logo or Trends
  (`--logo`/`--history` require `--out`). The default install and runtime
  dependency surface are unchanged; the package gains the PDF documentation. See
  [`PDF.md`](PDF.md).

### Producer path redaction

- `--redact-paths` / `redactPaths` (and `EmailOptions.redactPaths` for snippets)
  opt in, off by default, to replacing home and absolute path tokens in producer
  failure/hook/run-hook/earlier-attempt/log/attachment text, HTML
  `data-search`/copy text, JSON step messages, CI/index output and email
  snippets with the canonical display path or `[redacted-path]` when empty or
  unstable. Raw producer text stays the default evidence and default bytes stay
  unchanged; the filter is path-only (no secrets/tokens, OCR/screenshots/media,
  relative paths, network URLs with non-`file:` schemes, `~/` or
  single-backslash roots; `file:` URL paths are in scope). Bare slash-led
  tokens with at least two segments (`GET /api/users` becomes `GET api`,
  `/foo/i` becomes `foo/i`) and space-continued path-like words are treated as
  path shapes and shortened; host-retention forms are shortened with the
  canonical host kept (`//example.com/home/<user>/proj/file.js` becomes
  `example.com/proj/file.js`, and bare `\\server\share` becomes
  `server/share`); JSON-escaped UNC, four-slash `////`, attachment names and
  Playwright annotation/scenario descriptions stay raw.

### Email summary

- Opt-in `--email <file>` writes one self-contained HTML mail body from the
  summary: title/status, attempted pass rate (percentage with a full-sentence
  note), every non-zero status plus unexecuted, counts, duration, inline
  attachments and the first five failed scenarios in summary order by default.
  Every email includes the shared base style rule `h2{overflow-wrap:anywhere}`
  (27 B); the failed-section heading wraps anywhere where rendered in all
  locales, metadata on/off and failed or all-passed runs (an all-passed run
  keeps its no-failure heading) at 320 px and 200 % text under wide DejaVu-like
  metrics. Only an empty run (no scenario rows) has no failed-section heading.
  A metadata-free empty run has no `<h2>` and carries the rule alone, while a
  rendered non-empty metadata heading uses the same rule. Emails rendering a non-empty
  metadata block stay byte-identical to the pre-change baseline with one shared
  rule (no duplicate); metadata-free, metadata-off and empty/omitted metadata
  default emails gain only that 27 B rule and equal each other.
  `--email-limit <n>` / `EmailOptions.maxFailed` configure that failed-scenario
  cap from 1 to 50 (default 5; `--email-limit` needs `--email`), adds no bytes
  relative to the default email and keeps 50 rows with typical long names under
  the 100 KB budget (escape-heavy names or messages can exceed it).
  `--email-errors` / `EmailOptions.includeErrors` opt in to one short failure
  snippet per listed failed row, unredacted by default (controls/bidi stripped,
  whitespace collapsed, 200-code-point cap, HTML-escaped; default off, adds no
  bytes relative to the default email); `--redact-paths` / `EmailOptions.redactPaths` opts in to
  path-only home/absolute redaction of those snippets before the cap. `--email-meta` / `EmailOptions.includeMetadata` with
  `EmailOptions.metadata` (`Record<string, string>`) opt in (off by default,
  needs `--email`) to one metadata block from explicit `--meta` entries between
  the metrics and failed list, rendered as sanitized, escaped plain text with
  no links (200-code-point cap, unredacted values, empty entries omitted;
  metadata-off or empty/omitted metadata equals the default output with the
  same shared 27 B rule). It follows `--locale`,
  names the report basename or states that no full report is attached, has no
  image, script, link or remote asset, keeps a standard summary with typical
  names under 100 KB (escape-heavy or many metadata entries can exceed it) and
  never sends mail. The full report, when generated, is attached or shared
  separately.

### Deferred and later

- External attachments / split-assets mode: rejected for now (ADR 0006);
  revisit only when a user cannot share a report because of media size, and
  only as an explicitly approved new mode with a new ADR.
- Landscape as a named option is unscheduled. The Chromium engine, the
  A4/Letter archive, opt-in custom paper via `--pdf-paper`/`paper` (narrow
  custom paper may wrap or clip wide matrices), the opt-in header/page numbers,
  opt-in literal footer text via `--pdf-footer`/`footer` and opt-in tagged PDF
  via `--pdf-tagged` are available.
  The advisory PDF size warning (B-028) is available through the shared
  `--max-size` (default 10 MB); a hard cap, abort, discard and streaming remain
  unsupported (deferred).
- An `.eml` draft with a real subject (B-023) and a capped logo (B-024); short
  failure snippets use the opt-in `--email-errors` flag and metadata uses the
  opt-in `--email-meta` flag above.
- Deeper dashboard and custom themes.

### Non-goals

- Test management, live server, trace viewer, screenshot diffing, AI analysis.
- Sending mail: SMTP, recipients or scheduling are outside the local file
  baseline; Tolkira writes the summary and the user's mail step sends it. A
  local `.eml` draft is a follow-up (B-023), not a sending feature.
- A plugin marketplace or a SaaS.
- Posting PR comments or calling a CI provider API on the user's behalf.
- A 1:1 visual clone of the old Bootstrap themes.
- Owning a Gherkin parser. Messages remain the model; the report shell and
  presentation are ours.

## Principles

- **Single file, offline, no CDN.**
- **Screenshots are first-class.**
- **Few dependencies; prefer Node built-ins and official Cucumber packages.**
- **Adapters, view model and shell are ours; the input model is official
  Cucumber Messages.**
- **Security and privacy at the boundary.**
- **Spec first, tests first, small vertical slices.**
- **MIT; no telemetry; no lock-in.**

## Success signals

- A user can generate a report from a real legacy JSON file in one command.
- Screenshots survive the legacy adapter.
- A report contains no external asset requests and no telemetry.
- An agent can read the JSON summary and identify every failing scenario
  without parsing HTML.
- A group report can merge multiple runs without losing scenarios.
- The first external user can generate a report without reading the source.
- The package stays small and the dependency count stays low.

## Name

**Tolkira** is a coined name from the Scandinavian word **“tolk”**
(interpreter). A report interprets what happened; it bridges raw test events
and the people who need to understand them.

Tolkira is an independent project, not affiliated with Cucumber, SmartBear or
Seed-Test. Cucumber and Gherkin are used descriptively.
