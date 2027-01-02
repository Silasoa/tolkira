# Tolkira

**One self-contained, offline HTML report for Cucumber legacy JSON, Cucumber Messages, JUnit XML and Playwright JSON.**

Tolkira turns test results into one HTML file you can open offline, attach to a
ticket or keep as a CI artifact; screenshots and attachments are embedded where
available, skipped ones are named, and there is no server, CDN or telemetry. An
opt-in PDF export reuses the print view when the optional Playwright Chromium
engine is installed.

![Tolkira report showing the collapsible What happened panel with the failed scenario, its error and an inline screenshot](docs/comparison/tolkira-report.png)

Current release: **v0.10.0** - [npm](https://www.npmjs.com/package/tolkira) - [Changelog](https://github.com/Silasoa/tolkira/blob/main/docs/CHANGELOG.md)

[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/Silasoa/tolkira/badge)](https://scorecard.dev/viewer/?uri=github.com/Silasoa/tolkira)

Migrating from `cucumber-html-reporter`? [Keep your existing JSON and follow the migration section](#migrating-from-cucumber-html-reporter).

> **How this is built:** Tolkira is human-directed and largely AI-generated.
> The maintainer sets direction, reviews the release gate and approves releases.
> Most code, tests and docs are drafted with large language models, then checked
> by automated tests and AI-assisted review. AI output can be wrong: check a
> report against your own results and open an issue if something looks off.

## Install

Tolkira requires Node.js 22 or newer.

```shell
npm install --global tolkira      # one-off CLI
npm install --save-dev tolkira    # recommended for CI
npx tolkira --help
```

`npx tolkira --help` also works without a local install. On Windows, `npx` can
fail when the current folder contains parentheses in its path; use the global
install or a folder without parentheses.

## Quick start

```shell
# one file, --static archive, branding and history
tolkira test-results/ --out report.html --title "Checkout acceptance"
tolkira test-results/ --out report.html --static
tolkira test-results/ --out report.html --title "Checkout acceptance" \
  --meta "Environment=Staging" --accent "#1b5e20"
tolkira test-results/ --out report.html --history .history/history.json
```

A directory is scanned recursively for supported files; pass several inputs to
merge them into one report. For a script, render the same HTML directly:

```js
import { writeFile } from 'node:fs/promises';
import { renderReport } from 'tolkira';

const html = await renderReport('test-results', { title: 'Checkout acceptance' });
await writeFile('report.html', html, 'utf8');
```

`renderReport(inputs, options)` returns the HTML string; `generateReport` writes
files and returns a `GeneratedReport`. `CucumberHtmlStream` streams the same
HTML from Messages envelopes.

## Print or Save as PDF

Use the browser's print dialog and choose **Save as PDF**. Printing captures the
whole archive (Report, Details and Trends), opens closed features and scenarios,
loads thumbnails and uses the light palette; clear filters first. Interactive
chrome is hidden, tables fit the print width and browser headers/footers stay
off unless enabled. `--static` gives a script-free print; video/audio cannot
print.

### PDF file with `--pdf`

For CI and headless workflows, `--pdf <file>` prints the same archive through
the optional Playwright Chromium engine (`page.pdf`; opt-in, Chromium-only):

```shell
npm i -D playwright-core@^1.66.0
npx playwright-core install chromium-headless-shell
tolkira test-results/ --out report.html --pdf report.pdf
```

The PDF is A4 portrait by default (`--pdf-format a4|letter` selects Letter, and
`--pdf-paper <width>x<height>` opts in to custom paper in millimetres from 30 to
5000 each with up to two decimals, mutually exclusive with `--pdf-format` and
needing `--pdf`; width × height sets orientation, landscape is not a named
option, and narrow custom paper may wrap or clip wide matrices),
follows the report locale, and has no browser header/footer or CLI filter
state. `--pdf-header` adds an escaped header (default `Tolkira report`, capped
at 200 code points), `--pdf-page-numbers` adds language-neutral page numbers and
`--pdf-footer <text>` adds literal escaped/capped footer text (off by default;
empty is off; with page numbers it is text left and unbroken page numbers
right); all need `--pdf`. Opt-in `--pdf-sandbox` (off by default, needs `--pdf`)
enables the Chromium OS sandbox (`chromiumSandbox: true`) with no silent
fallback; the default launch stays unsandboxed (`chromiumSandbox: false` /
`--no-sandbox`), root and containers without Linux sandbox support (for example
unprivileged user namespaces and a permitting runtime policy) fail clearly, and
Windows/macOS use their OS sandbox. `--pdf-sandbox` composes with `--pdf-paper`,
`--pdf-footer` and the `--max-size` warning without changing default outputs.
Opt-in `--pdf-tagged` (off by default, needs `--pdf`) asks Chromium for
best-effort tagged PDF structure on supported Playwright/Chromium versions with
no silent untagged fallback; it is not a PDF/UA or WCAG compliance claim, and
tagged PDFs add Chromium structure data and are often substantially larger
(measured +26.9% on the fixture and +26.4% to +140.8% on five host inputs; see
[DROP-IN-VALIDATION.md](docs/DROP-IN-VALIDATION.md)), so they can trigger the
same `--max-size` advisory PDF size warning with no cap.
`--pdf-timeout <ms>` sets the
render deadline; the optional engine is a dynamic import, and default install,
runtime dependencies, report, JSON and CI bytes are unchanged. The write order
is report → PDF → email → history → `--ci-out` → index → manifest → stdout; a
PDF failure exits 1, keeps the report and skips later outputs. The advisory PDF
size warning shares `--max-size` (default 10 MB): a written PDF above the
threshold adds one plain English stderr warning with its one-decimal MiB-labelled
MB size, while PDF bytes, stdout and exit codes stay unchanged; raising
`--max-size` silences it. There is no hard cap, abort, discard or streaming; the
API (`renderPdf`) returns bytes without a warning. See
[PDF export](docs/PDF.md) for install, API (`renderPdf`), costs and limits.

## For agents and CI

Install as a project dependency and write report, optional email body and JSON
summary:

```shell
npm install --save-dev tolkira
npx tolkira test-results/ --out report.html --email email.html --title "CI run" --json > summary.json
```

On Windows PowerShell 5.1, `>` writes UTF-16; use PowerShell 7 or `cmd /c`.
`--json` writes one schema-2 JSON document to stdout; parse `status`, `counts`
and `scenarios[].executed`. `--capabilities` prints the installed inputs,
outputs, limits and exit codes as schema-1 JSON without an input;
`--manifest run.json` adds status, counts, written files and the first 10
failures and can be the only output; `--index <file>` (0.9.0 or newer) writes a
deterministic Markdown artifact index. See
[`docs/AGENT-INTERFACE.md`](docs/AGENT-INTERFACE.md).

Without `--fail-on`, exit code 0 means the requested output was generated, not
that tests passed; 1 means input or write failure; 2 means invalid usage.
`--fail-on <statuses>` (0.9 or newer) takes a comma-separated subset of
`failed`, `undefined`, `ambiguous`, `pending`, `skipped`, `unknown`, writes
non-manifest outputs unchanged and exits 3 on a matched scenario or run status.
Read `status` from `summary.json` for a mail subject. `--email` writes an
optional small HTML mail body and never sends mail. By default the email adds
no source-location fields; `--email-errors` / `EmailOptions.includeErrors` opts
in to one short unredacted producer failure snippet per listed failed row,
which may contain paths or tokens by default. `--redact-paths` / `EmailOptions.redactPaths` opts in (off
by default) to home/absolute path-token redaction of those failure snippets
before the 200-code-point cap (`[redacted-path]` when empty or unstable;
path-only, not secrets/OCR/relative paths/network URLs; `file:` URL paths are
in scope). `--email-meta` / `EmailOptions.includeMetadata`
with `EmailOptions.metadata` (`Record<string, string>`) opts in (off by default)
to one sanitized, escaped plain-text metadata block between the metrics and
failed scenarios from explicit `--meta` entries (no links, 200-code-point cap,
unredacted values, no git or CI probing); typical emails stay under 100 KB
while escape-heavy or many entries can exceed it. Every email includes the
shared 27 B `h2{overflow-wrap:anywhere}` base style rule; the failed-section
heading wraps anywhere where rendered; metadata-off or empty metadata equals the
default email, while emails rendering a non-empty metadata block stay
byte-identical to the pre-B-099 output. See
[`docs/EMAIL.md`](docs/EMAIL.md).

### CI annotations and step summaries

```shell
npx tolkira test-results/ --ci github
npx tolkira test-results/ --ci azure
npx tolkira test-results/ --ci generic
npx tolkira test-results/ --ci markdown >> "$GITHUB_STEP_SUMMARY"
npx tolkira test-results/ --out report.html --ci markdown --ci-out tolkira-summary.md
```

`--ci github`, `--ci azure` and `--ci generic` write to stdout only; generic
output is plain text. `--ci-out` requires `--ci markdown`, is atomic and must
not overwrite an input, the logo, `--out`, `--pdf`, `--email`, `--history`,
`--baseline`, `--index` or `--manifest`. Tolkira 0.9 aligns CI labels in every
mode (`Test time` in Markdown, `scenarios with results` in GitHub, Azure and
generic). With `--details` (0.9 or newer), GitHub and generic annotations add
source locations from the summary and Markdown adds `Warnings:`/`Retries:`
lines. With `--fail-on <statuses>`, non-manifest outputs and stdout stay
unchanged and only the manifest adds `gate`. See [`docs/CI.md`](docs/CI.md).

A longer copy-paste block for 0.9 or newer (`--redact-paths` and `--email-meta`
need 0.10 or newer), for an `AGENTS.md`, a skill or a tool description, is in
[`docs/AGENT-SNIPPET.md`](docs/AGENT-SNIPPET.md);
[`llms.txt`](llms.txt) is the short entry point for agents.

## What you get

- **One file that works offline.** CSS, JavaScript and attachments are inline;
  no network requests, remote fonts, analytics or CDN.
- **Script-free archive.** `--static` writes one all-expanded report with no
  JavaScript: all details open, Report/Details/Trends stacked, images inline,
  and no toolbar, copy or lightbox controls. It needs `--out` or `--pdf`.
- **The failure first.** Failed scenarios are open by default; a collapsible
  "What happened" incident panel shows the failure, evidence and copy action,
  and a triage index lists non-passing rows first. Hide details/Show details
  collapses the panel; static, no-JavaScript, print and PDF views keep the panel
  expanded, while static and print open attachment disclosures and a default
  no-JavaScript report keeps those disclosures closed but operable.
- **Screenshots and attachments.** Images, text, video, audio and files stay
  embedded where available; skipped path attachments are named with a reason,
  and retried scenarios get a collapsed Earlier attempts block.
- **Search and descriptions.** Search scenarios, features, steps and tags, filter
  by status and tag, use `Failed only`, and render safe GFM descriptions from
  all inputs; tags accept Cucumber expressions (`@a and not @b`).
- **Shareable filtered views.** Search, hidden statuses (including the
  failed-only preset's `hide=unexecuted`) and tag filters live in `?query=`,
  repeated `?hide=` and `?tag=`, so a URL reproduces the same view. A baseline
  report also supports the baseline-only change filter in
  `?change=new-failure|fixed|changed` (invalid values removed), omitted in
  `--static`.
- **Parameter highlighting.** Matched step arguments render with their Cucumber
  parameter type from Messages; ambiguous or unmatched steps stay plain.
- **A Details view.** Feature-by-status matrix, status distribution, metadata,
  Run environment (producer, runtime, OS, CPU, protocol), size contributors and
  a tag overview capped at 50 rows.
- **Opt-in run trends.** `--history <file>` keeps the newest 30 aggregate runs
  and adds a Trends tab from the second run (table, flaky count and share,
  sparkline); `--history-limit <n>` sets 1 to 365 runs. The sidecar holds
  counts, status, title, duration and attachments, plus—only with `--details`
  (0.9 or newer)—the sanitized `revision` (1 to 200 code points, omitted when
  empty), never names or paths. `--details` with `--history` requires `--json`,
  `--ci`, `--manifest` or `--index`. A report embeds its runs.
- **Baseline comparison.** `--baseline previous-summary.json` compares with an
  earlier `--json` summary: the panel shows escaped New failures, Fixed and Not
  in this run lists (remainder note names the 50-entry `--json` cap and how many
  rows are only counted), rows get localized badges, and a Baseline change
  filter (`All`, `New failures`, `Fixed`, `Changed`) joins search/status/tags.
  Baseline named lists (HTML panel, JSON and Markdown sections) and the report
  change filter require Tolkira 0.9 or newer. Without the flag bytes stay
  unchanged; the baseline is read-only, capped at 10 MiB, never linked.
- **A stable summary for agents.** `--json` and `summarizeReport()` return a
  versioned schema with counts, durations, scenarios, steps and failure
  messages. `--capabilities` describes the installed surface and `--manifest`
  records the run's files and first failures.
- **Accessible and local.** Keyboard navigation, visible focus, text status
  labels, dark mode, 200% reflow, German `--locale de`, and branding options.

### Supported inputs

| Input | What works |
| --- | --- |
| **Legacy Cucumber JSON** | cucumber-js 2.3.1–13.3.0, Behave 1.3.3, cucumber-jvm 7.22.1 and cucumber-ruby 12.0.1 fixtures; other producers often work. |
| **Cucumber Messages (NDJSON)** | cucumber-js 11.2, cucumber-jvm 7.22.1 and cucumber-ruby 12.0.1 fixtures. |
| **JUnit XML** | Basic mode: suites, test cases, statuses, durations, failures, skipped cases and system output; each test case is one synthetic step. |
| **Playwright JSON** | Projects, file/describe rules, retries, nested steps, outcomes, tags, annotations, inline and bounded path attachments, stdout/stderr and run-level errors. |

Multiple files and mixed formats merge into one run; see
[`docs/CUCUMBER-COMPATIBILITY.md`](docs/CUCUMBER-COMPATIBILITY.md),
[`docs/JUNIT-XML.md`](docs/JUNIT-XML.md) and
[`docs/PLAYWRIGHT-JSON.md`](docs/PLAYWRIGHT-JSON.md).

## Why Tolkira exists

[`cucumber-html-reporter`](https://github.com/gkushang/cucumber-html-reporter)
has a large user base (91 open issues verified 2026-12-19), but its default
themes load CDNs, it reads only legacy JSON, and its runtime dependencies hurt
offline use. Tolkira keeps that input working with one offline file, all four
input families, embedded attachments, a stable JSON summary and a small
reviewed dependency surface.

"Parity" means content and navigation (steps, tags, statuses, durations,
descriptions, search, tag expressions, filter URLs), not theme parity, a
report folder or external attachments. The visual comparison uses
[Seed-Test](https://github.com/adessoSE/Seed-Test) report options; see
[`docs/COMPARISON.md`](docs/COMPARISON.md) and
[`docs/COMPATIBILITY.md`](docs/COMPATIBILITY.md).

## Migrating from cucumber-html-reporter

Keep the JSON your run already writes and point the CLI at it:

```shell
npx tolkira reports/cucumber.json --out reports/report.html --title "Checkout acceptance"
```

Node.js 22 or newer is required; the core and CLI are ESM-only and the
compatibility subpath also loads from CommonJS through an async wrapper. Without
`--fail-on`, exit codes describe generation, not test status. Old themes,
charts and CDN assets do not carry over. For a Node script, move to the shim
(`npm i -D tolkira`):

```js
import { generate } from 'tolkira/compat/cucumber-html-reporter';

await generate({ jsonFile: 'reports/cucumber.json', output: 'reports/report.html',
  brandTitle: 'Checkout acceptance', metadata: { Browser: 'Chrome' } });
```

`generate` returns a `Promise<CompatResult>` with `output`, `warnings` and
`summary`; `jsonFile` or `jsonDir` is required, errors reject with an `Error`,
and a callback receives that error while the promise still rejects. CommonJS
can `const { generate } = require('tolkira/compat/cucumber-html-reporter');` and
await. `jsonDir` merges features by `uri` and writes the sidecar. `theme`,
`reportSuiteAsScenarios`, `scenarioTimestamp`, `columnLayout` and
`failedSummaryReport` are ignored in `CompatResult.warnings`. The shim has no
core flags (`--static`, `--history`/`--history-limit`, `--baseline`,
`--playwright-group-by`/`playwrightGrouping`, `--slowest`/`slowest`,
`--capabilities`, `--details`, `--fail-on`) or outputs (`--json`, `--ci`,
`--email`, `--pdf`, `--manifest` or `--index` from 0.9.0). See
[`docs/COMPATIBILITY.md`](docs/COMPATIBILITY.md).

### From multiple-cucumber-html-reporter

There is no MCHR shim; use the core CLI:
`npx tolkira path/to/jsonDir --out reports/index.html --title "My report"`.
Map `jsonDir` to the input directory, `reportPath`/`reportName` to `--out`,
`metadata` to `--meta key=value`, `brandLogo` to `--logo`, and
`language`/`--language`/`--lang` to `--locale`. MCHR's `--email` is a boolean;
Tolkira's takes a file path. See
[`docs/COMPATIBILITY.md`](docs/COMPATIBILITY.md#multiple-cucumber-html-reporter).

## Privacy and limits

- Test results and attachments are untrusted data; keep inputs trusted or run
  them in a container or VM. Producer failure, hook, earlier-attempt,
  `system-out`/`system-err`, log and text-attachment bodies stay raw by default
  as evidence and display URIs are de-homed, not a secrecy boundary.
  `--redact-paths` (API `redactPaths: true` / `EmailOptions.redactPaths`) opts
  in, off by default, to home and absolute path-token redaction through the
  shared display-path rules (`[redacted-path]` when empty or unstable) across
  the HTML report including `data-search` and copy actions, `--json` step
  messages, CI, index and opt-in `--email-errors` snippets. It does not redact
  secrets, tokens, passwords or credentials and does not OCR screenshots or
  media; relative paths, `~/` paths, single-backslash roots and percent-encoded
  leading separators in prose stay unchanged; network URLs (http, https, ftp
  and other non-`file:` schemes) stay unchanged while `file:` URL paths are in
  scope. Bare slash-led tokens
  with at least two segments (for example `GET /api/users` becomes `GET api`,
  and `/foo/i` becomes `foo/i`) and space-continued path-like words are treated
  as path shapes and shortened. Host-retention forms are shortened with the
  canonical host kept (`//example.com/home/<user>/proj/file.js` becomes
  `example.com/proj/file.js`, and bare `\\server\share` becomes
  `server/share`). JSON-escaped UNC strings, four-slash `////` forms,
  attachment names and Playwright annotation/scenario descriptions stay raw.
  See [`SECURITY.md`](SECURITY.md).
- No network requests, telemetry or CDN; every report embeds a restrictive
  Content Security Policy. Limits: 100 MB input, 50 MB per attachment, 100 MB
  total attachments, 10 MB report/PDF size warning.
- Playwright path attachments default to the input folder and working
  directory; `--attachment-root <dir>` (repeatable) or `attachmentRoots`
  replaces them with existing directories (empty denies all). Out-of-root,
  missing, unreadable, non-regular or non-local paths are skipped and counted.
- History is opt-in and aggregate-only. `--history <file>` stores counts, status,
  title (capped at 200 characters), duration, attachment totals, optional flaky
  count and—only with `--details` (0.9 or newer)—the sanitized `revision` (1 to
  200 code points, omitted when empty) for up to 365 runs; `--details` with
  `--history` requires `--json`, `--ci`, `--manifest` or `--index`. Use one
  sidecar per suite; no names, steps, paths, tags or attachment content.
- Baseline comparison is opt-in and file-only. The report and summary embed the
  baseline's feature and scenario names, URIs, statuses and example coordinates,
  never its path; the file is read-only and capped at 10 MiB. Use one per suite;
  `renderHtml` and `CucumberHtmlStream` keep their current-run options.
- The opt-in email summary contains feature and scenario names, statuses, counts,
  durations, title and basename; with `--email-meta` it also contains explicit
  `--meta` keys/values as sanitized escaped plain text with no links
  (unredacted, off by default, no ambient git/CI metadata). `--email-errors`
  snippets are unredacted by default and path-redacted only with
  `--redact-paths` / `EmailOptions.redactPaths`. Tolkira never sends mail or
  makes network requests. PDF export is opt-in and Chromium-only via
  `playwright-core`.
  One report is one file; see [`docs/LIMITATIONS.md`](docs/LIMITATIONS.md).

## Documentation

- [`docs/README.md`](docs/README.md) — documentation map; [`llms.txt`](llms.txt) — short entry point for AI agents.
- [`docs/PRODUCT.md`](docs/PRODUCT.md), [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md), [`GLOSSARY.md`](GLOSSARY.md) — product, system shape and terms.
- [`docs/AGENT-INTERFACE.md`](docs/AGENT-INTERFACE.md) — JSON schema, CLI contract and exit codes.
- [`docs/AGENT-SNIPPET.md`](docs/AGENT-SNIPPET.md) — copy-paste block for an `AGENTS.md`, skill or tool description.
- [`docs/CI.md`](docs/CI.md) — GitHub, Azure and generic annotations, `--details`, Markdown, Jenkins, sharded and GitLab recipes.
- [`docs/EMAIL.md`](docs/EMAIL.md) — opt-in HTML email summary, CLI/API and CI mail step.
- [`docs/PDF.md`](docs/PDF.md) — opt-in PDF export, engine install, CLI/API, write order and limits.
- [`docs/LIMITATIONS.md`](docs/LIMITATIONS.md) — dated limitations table.
- [`docs/COMPATIBILITY.md`](docs/COMPATIBILITY.md) — migration from `cucumber-html-reporter`.
- [`docs/CUCUMBER-COMPATIBILITY.md`](docs/CUCUMBER-COMPATIBILITY.md), [`docs/JUNIT-XML.md`](docs/JUNIT-XML.md), [`docs/PLAYWRIGHT-JSON.md`](docs/PLAYWRIGHT-JSON.md) — producers and input adapters.
- [`docs/I18N.md`](docs/I18N.md) — report locales, catalog rules and glossary.
- [`docs/COMPARISON.md`](docs/COMPARISON.md) — Seed-Test comparison and remaining parity gaps.
- [`SECURITY.md`](SECURITY.md) — security policy and alerts.

## Development

Development requires Node.js 22.18 or newer (knip needs 22.12+ and tsdown
raises the floor to 22.18+; finish with Node 24.11+ or 26 for the full gate).
The published package keeps the Node.js 22 or newer runtime floor.

```shell
npm install
npx playwright install chromium firefox webkit
npm run check
npm run test:e2e
npm run hygiene
```

`npm run check` runs i18n checks, assets, typecheck, lint, dead-code check,
format check, build and coverage. `npm run test:e2e` runs Chromium, Firefox and
WebKit browser tests. `npm run hygiene` checks tracked artifacts, local paths,
commit trailers and the deterministic file-size ratchet. `npm run package:check`
builds, packs and checks the tarball; see [`CONTRIBUTING.md`](CONTRIBUTING.md)
and [`AGENTS.md`](AGENTS.md).

## Contributing and feedback

Bug reports, accessibility feedback and fixtures are welcome; attach a small
sanitized fixture without secrets or private data. For code work, start with
[`AGENTS.md`](AGENTS.md), [`CONTRIBUTING.md`](CONTRIBUTING.md) and the
[`openspec/`](openspec) change contracts; product and architecture notes are in
[`docs/PRODUCT.md`](docs/PRODUCT.md) and [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## License

MIT. See [`LICENSE`](LICENSE).

Tolkira is an independent project, not an official Cucumber, SmartBear or
Seed-Test product. The maintainer also contributes to Seed-Test; the visual
comparison uses Seed-Test's report setup. Cucumber and Gherkin are used
descriptively; the project uses the MIT-licensed Cucumber Messages format and
package.
