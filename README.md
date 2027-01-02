# Tolkira

**One self-contained, offline HTML report for Cucumber legacy JSON, Cucumber Messages, JUnit XML and Playwright JSON.**

Tolkira turns test results into one HTML file you can open offline, attach to a ticket or keep as a CI artifact. Screenshots and attachments are embedded where available, skipped ones are named, and there is no server, CDN or telemetry. An opt-in PDF export reuses the print view when the optional Playwright Chromium engine is installed. Tolkira is not a test manager, live server or trace viewer.

![Tolkira report showing the collapsible What happened panel with the failed scenario, its error and an inline screenshot](docs/comparison/tolkira-report.png)

Current release: **v0.10.0** - [npm](https://www.npmjs.com/package/tolkira) - [Changelog](https://github.com/Silasoa/tolkira/blob/main/docs/CHANGELOG.md)

[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/Silasoa/tolkira/badge)](https://scorecard.dev/viewer/?uri=github.com/Silasoa/tolkira)

Migrating from `cucumber-html-reporter`? [Keep your existing JSON and follow the migration section](#migrating-from-cucumber-html-reporter).

> **How this is built:** Tolkira is human-directed and largely AI-generated. The maintainer sets direction, reviews the release gate and approves releases. Most code, tests and docs are drafted with large language models, then checked by automated tests and AI-assisted review. AI output can be wrong: check a report against your own results and open an issue if something looks off.

## Install

Tolkira requires Node.js 22 or newer.

```shell
npm install --global tolkira      # one-off CLI
npm install --save-dev tolkira    # recommended for CI
npx tolkira --help
```

`npx tolkira --help` also works without a local install. On Windows, `npx` can fail when the current folder contains parentheses in its path; use the global install or a folder without parentheses.

## Quick start

```shell
tolkira test-results/ --out report.html --title "Checkout acceptance"
tolkira test-results/ --out report.html --static
tolkira test-results/ --out report.html --history .history/history.json
```

A directory is scanned recursively for supported files; pass several inputs to merge them into one report (`--title`, `--meta`, `--accent`, `--logo` for branding). For a script:

```js
import { writeFile } from 'node:fs/promises';
import { renderReport } from 'tolkira';

const html = await renderReport('test-results', { title: 'Checkout acceptance' });
await writeFile('report.html', html, 'utf8');
```

`renderReport(inputs, options)` returns the HTML string; `generateReport` writes files and returns a `GeneratedReport`; `CucumberHtmlStream` streams Messages envelopes.

## Print or Save as PDF

Use the browser's print dialog and choose **Save as PDF**; clear filters first. Printing captures the whole archive (Report, Details and Trends), opens closed features and scenarios, loads thumbnails and uses the light palette. `--static` gives a script-free print; video/audio cannot print.

### PDF file with `--pdf`

`--pdf <file>` prints the same archive through the optional Playwright Chromium engine (`page.pdf`; opt-in, Chromium-only):

```shell
npm i -D playwright-core@^1.66.0
npx playwright-core install chromium-headless-shell
tolkira test-results/ --out report.html --pdf report.pdf
```

A4 portrait by default, in the report locale, with no browser chrome or CLI filter state. `--pdf-format a4|letter` selects Letter; `--pdf-paper <width>x<height>` opts in to custom paper in millimetres (width x height sets orientation, not with `--pdf-format`); `--pdf-header`, `--pdf-page-numbers` and literal `--pdf-footer <text>` add an escaped title header, language-neutral page numbers and literal escaped footer text (all opt-in, need `--pdf`, no placeholder expansion); `--pdf-timeout <ms>` sets the render deadline. Opt-in `--pdf-sandbox` (off by default) enables the Chromium OS sandbox with no silent fallback: the default stays unsandboxed (`--no-sandbox`), root and containers without Linux sandbox support fail clearly, and Windows/macOS use their OS sandbox; it composes with `--pdf-paper`, `--pdf-footer` and `--max-size`. Opt-in `--pdf-tagged` (off by default, needs `--pdf`) asks Chromium for best-effort tagged PDF structure on supported versions with no silent untagged fallback; it is not a PDF/UA or WCAG compliance claim, manual reading-order and screen-reader checks are still required, and larger tagged PDFs (measured +26.9% on the fixture, +26.4% to +140.8% on host inputs; see [DROP-IN-VALIDATION.md](docs/DROP-IN-VALIDATION.md)) may trigger the advisory size warning. The advisory PDF size warning shares `--max-size` (default 10 MB): a PDF above it prints one plain English stderr warning without changing bytes, stdout or exit codes; raising `--max-size` silences it, there is no hard cap or streaming, and API `renderPdf` returns bytes silently. Write order: report → PDF → email → history → `--ci-out` → index → manifest → stdout; a PDF failure exits 1 and keeps the report. The engine is a dynamic import and default install, dependencies, report, JSON and CI bytes are unchanged. See [PDF export](docs/PDF.md).

## For agents and CI

Install as a project dependency and write report, optional email body and JSON summary:

```shell
npm install --save-dev tolkira
npx tolkira test-results/ --out report.html --email email.html --title "CI run" --json > summary.json
```

`--json` writes one schema-2 document to stdout; read `status`, `counts` and `scenarios[].executed` instead of scraping HTML. `--capabilities`, `--manifest run.json` and `--index <file>` expose the installed surface and run artifacts; see [`docs/AGENT-INTERFACE.md`](docs/AGENT-INTERFACE.md) for details. Without `--fail-on`, exit 0 means outputs were generated, not that tests passed; `--fail-on <statuses>` (0.9 or newer) exits 3 on a match without changing non-manifest outputs.

`--email` writes a small optional HTML mail body and never sends mail; by default the email adds no source-location fields. `--email-errors` adds one short unredacted producer failure snippet per listed failed row, which may contain paths or tokens (`--redact-paths` opts in to path-only redaction). `--email-meta` (off by default, needs `--email`) adds one unredacted, escaped plain-text metadata block from explicit `--meta` entries (no links, no ambient git/CI probing). Typical emails stay under 100 KB; escape-heavy names or entries can exceed it. Every email carries the shared `h2{overflow-wrap:anywhere}` rule; the failed-section heading wraps anywhere where rendered, default emails grow by 27 B, and metadata-rendering emails stay byte-identical to the pre-change baseline. See [`docs/EMAIL.md`](docs/EMAIL.md).

### CI annotations and step summaries

`--ci github`, `--ci azure` and `--ci generic` write to stdout only; generic output is plain text, and `--ci markdown` prints a step summary or writes `--ci-out`. `--ci-out` requires `--ci markdown` and must not overwrite an input, the logo, `--out`, `--pdf`, `--email`, `--history`, `--baseline`, `--index` or `--manifest`. Tolkira 0.9 aligns CI labels in every mode (`Test time` in Markdown, `scenarios with results` in GitHub, Azure and generic); with `--details` (0.9 or newer), GitHub and generic annotations add source locations and Markdown adds `Warnings:`/`Retries:` lines. With `--fail-on <statuses>`, non-manifest outputs and stdout stay unchanged and only the manifest adds `gate`. A longer copy-paste block for 0.9 or newer is in [`docs/AGENT-SNIPPET.md`](docs/AGENT-SNIPPET.md); [`llms.txt`](llms.txt) is the short entry point for agents, and [`docs/CI.md`](docs/CI.md) has recipes.

## What you get

- **One file that works offline.** Inline CSS, JavaScript and attachments; no network requests, remote fonts, analytics or CDN.
- **Script-free archive.** `--static` writes one all-expanded report with no JavaScript (details open, views stacked, images inline, no controls); it needs `--out` or `--pdf`.
- **The failure first.** Failed scenarios open by default with a collapsible "What happened" incident panel and triage index; Hide details/Show details collapses it; static, no-JavaScript, print and PDF views keep the panel expanded, while static and print open attachment disclosures and a default no-JavaScript report keeps those disclosures closed but operable.
- **Screenshots and attachments.** Images, text, video, audio and files stay embedded where available; skipped path attachments are named with a reason, and retried scenarios get a collapsed Earlier attempts block.
- **Search, filters and descriptions.** Search scenarios, features, steps and tags, filter by status and tag, use `Failed only`, render safe GFM descriptions and Cucumber tag expressions (`@a and not @b`).
- **Shareable filtered views.** Search, hidden statuses and tag filters live in `?query=`, repeated `?hide=` and `?tag=`, so a URL reproduces the same view; a baseline report also supports the baseline-only change filter in `?change=new-failure|fixed|changed` (invalid values removed), omitted in `--static`.
- **Parameter highlighting.** Matched step arguments show their Cucumber parameter type; ambiguous or unmatched steps stay plain.
- **A Details view.** Feature-by-status matrix, status distribution, metadata, Run environment, size contributors and a tag overview capped at 50 rows.
- **Opt-in run trends.** `--history <file>` keeps the newest 30 aggregate runs and adds a Trends tab from the second run; `--history-limit <n>` sets 1 to 365 runs. It stores counts, status, title, duration and attachments, plus—only with `--details` (0.9 or newer)—the sanitized `revision` (1 to 200 code points, omitted when empty), never names or paths. `--details` with `--history` requires `--json`, `--ci`, `--manifest` or `--index`.
- **Baseline comparison.** `--baseline previous-summary.json` compares with an earlier `--json` summary: New failures, Fixed and Not in this run lists (remainder note names the 50-entry `--json` cap and how many rows are only counted) and a change filter. Baseline named lists (HTML panel, JSON and Markdown sections) and the report change filter require Tolkira 0.9 or newer; the baseline is read-only, capped at 10 MiB, never linked.
- **A stable summary for agents.** `--json` and `summarizeReport()` return a versioned schema with counts, scenarios, steps and failure messages; `--capabilities` and `--manifest` expose the installed surface and run files.
- **Accessible and local.** Keyboard navigation, visible focus, text status labels, dark mode, 200% reflow, German `--locale de`, and branding options.

### Supported inputs

| Input | What works |
| --- | --- |
| **Legacy Cucumber JSON** | cucumber-js 2.3.1–13.3.0, Behave 1.3.3, cucumber-jvm 7.22.1 and cucumber-ruby 12.0.1 fixtures; other producers often work. |
| **Cucumber Messages (NDJSON)** | cucumber-js 11.2, cucumber-jvm 7.22.1 and cucumber-ruby 12.0.1 fixtures. |
| **JUnit XML** | Basic mode: suites, test cases, statuses, durations, failures, skipped cases and system output; each test case is one synthetic step. |
| **Playwright JSON** | Projects, file/describe rules, retries, nested steps, outcomes, tags, annotations, inline and bounded path attachments, stdout/stderr and run-level errors. |

Multiple files and mixed formats merge into one run; see [`docs/CUCUMBER-COMPATIBILITY.md`](docs/CUCUMBER-COMPATIBILITY.md), [`docs/JUNIT-XML.md`](docs/JUNIT-XML.md) and [`docs/PLAYWRIGHT-JSON.md`](docs/PLAYWRIGHT-JSON.md).

## Why Tolkira exists

[`cucumber-html-reporter`](https://github.com/gkushang/cucumber-html-reporter) is widely used, but its default themes load CDNs, it reads only legacy JSON and its runtime dependencies hurt offline use. Tolkira keeps that input working with one offline file, all four input families, embedded attachments, a stable JSON summary and a small reviewed dependency surface. See [`docs/COMPARISON.md`](docs/COMPARISON.md).

## Migrating from cucumber-html-reporter

Keep the JSON your run already writes and point the CLI at it:

```shell
npx tolkira reports/cucumber.json --out reports/report.html --title "Checkout acceptance"
```

Node.js 22 or newer is required; the core and CLI are ESM-only, and a CommonJS-compatible shim is documented in [`docs/COMPATIBILITY.md`](docs/COMPATIBILITY.md). Without `--fail-on`, exit codes describe generation, not test status; old themes, charts and CDN assets do not carry over. The shim has no core flags or outputs (`--json`, `--ci`, `--email`, `--pdf`, `--manifest` or `--index` from 0.9.0).

### From multiple-cucumber-html-reporter

There is no MCHR shim; use the core CLI and map `jsonDir` to the input directory, `reportPath`/`reportName` to `--out`, `metadata` to `--meta key=value`, `brandLogo` to `--logo`, and `language`/`--language`/`--lang` to `--locale`. See [`docs/COMPATIBILITY.md`](docs/COMPATIBILITY.md#multiple-cucumber-html-reporter).

## Privacy and limits

- Test results and attachments are untrusted data; keep inputs trusted or run them in a container or VM. Producer failure, hook, earlier-attempt, log and text attachment bodies stay raw by default as evidence. `--redact-paths` (off by default; API `redactPaths`) opts in to path-only home/absolute path-token redaction across the report, `--json`, CI, index and `--email-errors` snippets (`[redacted-path]` when empty or unstable); it does not redact secrets, OCR/screenshots/media, relative paths or network URLs, while `file:` URL paths are in scope. See [`SECURITY.md`](SECURITY.md).
- No network requests, telemetry or CDN; every report embeds a restrictive Content Security Policy. Limits: 100 MB input, 50 MB per attachment, 100 MB total attachments, 10 MB report/PDF size warning. Playwright path attachments default to the input folder and working directory and are bounded by `--attachment-root <dir>`; unreadable or out-of-root attachments are skipped and counted.
- History is opt-in and aggregate-only. `--history <file>` stores counts, status, title, duration and attachments for up to 365 runs, plus—only with `--details` (0.9 or newer)—the sanitized `revision` (1 to 200 code points, omitted when empty); `--details` with `--history` requires `--json`, `--ci`, `--manifest` or `--index`. No names, steps, paths, tags or attachment content.
- Baseline comparison is opt-in and file-only. The report and summary embed baseline names, URIs, statuses and example coordinates, never its path; the file is read-only and capped at 10 MiB. Use one per suite. The email summary contains names, statuses, counts and the report basename; `--email-meta` values and `--email-errors` snippets are unredacted unless `--redact-paths` is enabled. Tolkira never sends mail. PDF export is opt-in and Chromium-only via `playwright-core`. See [`docs/LIMITATIONS.md`](docs/LIMITATIONS.md).

## Documentation

- [`docs/README.md`](docs/README.md) — docs map; [`llms.txt`](llms.txt) — short agent entry; [`docs/AGENT-INTERFACE.md`](docs/AGENT-INTERFACE.md) — schema, CLI contract and exit codes; [`docs/AGENT-SNIPPET.md`](docs/AGENT-SNIPPET.md) — copy-paste agent block.
- [`docs/PDF.md`](docs/PDF.md) — PDF export and limits; [`docs/EMAIL.md`](docs/EMAIL.md) — email summary; [`docs/CI.md`](docs/CI.md) — CI annotations and recipes; [`docs/LIMITATIONS.md`](docs/LIMITATIONS.md) — dated limits.
- [`docs/COMPATIBILITY.md`](docs/COMPATIBILITY.md) — legacy migration; [`docs/CUCUMBER-COMPATIBILITY.md`](docs/CUCUMBER-COMPATIBILITY.md), [`docs/JUNIT-XML.md`](docs/JUNIT-XML.md), [`docs/PLAYWRIGHT-JSON.md`](docs/PLAYWRIGHT-JSON.md) — producers and adapters.
- [`docs/PRODUCT.md`](docs/PRODUCT.md), [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md), [`GLOSSARY.md`](GLOSSARY.md), [`SECURITY.md`](SECURITY.md), [`docs/I18N.md`](docs/I18N.md) — product, system shape, terms, security and locales.

## Development

Development requires Node.js 22.18 or newer (knip needs 22.12+ and tsdown raises the floor to 22.18+; finish with Node 24.11+ or 26 for the full gate). The published package keeps the Node.js 22 or newer runtime floor. Run `npm install`, `npm run check`, `npm run test:e2e` and `npm run hygiene` as in [`CONTRIBUTING.md`](CONTRIBUTING.md); `npm run package:check` builds, packs and checks the tarball; see [`AGENTS.md`](AGENTS.md).

## Contributing and feedback

Bug reports, accessibility feedback and fixtures are welcome; attach a small sanitized fixture without secrets or private data. For code work, start with [`AGENTS.md`](AGENTS.md), [`CONTRIBUTING.md`](CONTRIBUTING.md) and the [`openspec/`](openspec) change contracts.

## License

MIT. See [`LICENSE`](LICENSE). Tolkira is an independent project, not an official Cucumber, SmartBear or Seed-Test product. The maintainer also contributes to Seed-Test; the visual comparison uses Seed-Test's report setup. Cucumber and Gherkin are used descriptively; the project uses the MIT-licensed Cucumber Messages format and package.
