# Tolkira

**One self-contained, offline HTML report for Cucumber legacy JSON, Cucumber Messages, JUnit XML and Playwright JSON.**

Tolkira turns test results into one offline HTML file for tickets or CI artifacts. Attachments and
screenshots embed where available, skipped ones are named, and there is no server, CDN or telemetry.
Opt-in `--pdf` reuses the print view via optional Playwright Chromium, with a Node.js API; not a test
manager, live server or trace viewer.

![Tolkira report with incident panel and inline screenshot](docs/comparison/tolkira-report.png)

Current release: **v0.11.0** - [npm](https://www.npmjs.com/package/tolkira) -
[Changelog](https://github.com/Silasoa/tolkira/blob/main/docs/CHANGELOG.md)

[![OpenSSF Scorecard][scorecard-badge]][scorecard]

[scorecard-badge]: https://api.scorecard.dev/projects/github.com/Silasoa/tolkira/badge
[scorecard]: https://scorecard.dev/viewer/?uri=github.com/Silasoa/tolkira

Migrating from `cucumber-html-reporter`? [Keep your existing JSON](#migrating-from-cucumber-html-reporter).

> **How this is built:** Tolkira is human-directed and largely AI-generated. The maintainer sets direction,
> reviews the release gate and approves releases. Code, tests and docs are drafted with large language
> models, then checked by automated tests and AI-assisted review; AI output can be wrong, so check reports
> against your own results.

## Install
Tolkira requires Node.js 22 or newer.
```shell
npm install --global tolkira      # one-off CLI
npm install --save-dev tolkira    # recommended for CI
npx tolkira --help
```
`npx tolkira --help` works without install; on Windows, avoid parentheses in the folder path for `npx`.

## Quick start
```shell
tolkira test-results/ --out report.html --title "Checkout acceptance"
tolkira test-results/ --out report.html --static
tolkira test-results/ --out report.html --history .history/history.json
```
Inputs auto-detect Cucumber legacy JSON, Messages (NDJSON), JUnit XML and Playwright JSON; directories are
scanned recursively and merged into one report (`--title`, `--meta`, `--accent`, `--logo` for branding).
For scripts, `renderReport` returns HTML, `generateReport` writes files and `CucumberHtmlStream` streams
Messages envelopes:
```js
import { writeFile } from 'node:fs/promises'; import { renderReport } from 'tolkira';
const html = await renderReport('test-results', { title: 'Checkout acceptance' });
await writeFile('report.html', html, 'utf8');
```

## What you get
- **One offline file.** Inline CSS, JavaScript and attachments; no network, CDN, analytics or telemetry.
- **Failure first.** Failed scenarios open by default; a collapsible "What happened" panel and triage
  index show details. Hide details/Show details collapses it; static, no-JavaScript, print and PDF views keep the panel
  expanded; static and print open attachment disclosures, while a default no-JavaScript report
  keeps those disclosures closed but operable.
- **Evidence inline.** Screenshots, text, video/audio and files; skipped paths named; retries show Earlier attempts.
- **Search and filters.** Search scenarios, features, steps, tags; filter by status/tag expression;
  `Failed only`; GFM descriptions; shareable URLs.
- **Parameter highlighting.** Matched step arguments show their Cucumber parameter type.
- **History and baselines.** `--history` adds aggregate Trends; `--baseline` compares an earlier `--json`
  summary and adds change labels and filters.
- **Static and print.** Browser print/Save as PDF captures the archive; `--static` is script-free and all-expanded.
- **Optional email.** `--email <file>` writes a small HTML mail body (never sent); the failed-section
  heading wraps anywhere where rendered and default emails gain 27 B. See [docs/EMAIL.md](docs/EMAIL.md).
- **Accessible and local.** Keyboard navigation, visible focus, dark mode, 200% reflow, `--locale de`, branding.

## Agents and CI
`--json` prints one stable schema-2 summary; `--capabilities`, `--manifest` and `--index` expose the
installed surface and outputs; `--email` writes the optional mail body; `--ci` writes annotations or a
step summary; `--fail-on` gates CI exit status. See [`docs/AGENT-INTERFACE.md`](docs/AGENT-INTERFACE.md),
[`docs/CI.md`](docs/CI.md) and [`docs/AGENT-SNIPPET.md`](docs/AGENT-SNIPPET.md); [`llms.txt`](llms.txt) is
the short entry point for AI agents.

## Print or Save as PDF
Use the browser's print dialog and choose **Save as PDF**; clear filters first. Video and audio do not print.
### PDF file with `--pdf`
Opt-in `--pdf <file>` prints the full archive through Playwright Chromium (install `playwright-core` and
`chromium-headless-shell`): A4/Letter (`--pdf-format`), custom millimetres (`--pdf-paper`), optional header
and page numbers (`--pdf-header`, `--pdf-page-numbers`) and literal `--pdf-footer` text. `--pdf-sandbox`
(off by default; default stays unsandboxed) enables the Chromium OS sandbox with no silent fallback; root
and unsupported containers fail, Windows/macOS use their OS sandbox. `--pdf-tagged` (off by default)
requests best-effort tagged structure with no silent untagged fallback; not a PDF/UA or WCAG compliance
claim, needs manual reading-order checks, and can make PDFs larger. An advisory PDF size warning shares
`--max-size` (default 10 MB) with no hard cap or streaming. See [PDF export](docs/PDF.md).

## Privacy and limits
- Test results/attachments are untrusted data; producer text stays raw by default. `--redact-paths` (off
  by default) opts in to path-only home/absolute redaction of producer text and `--email-errors` snippets,
  never secrets, OCR/media or relative paths; network URLs stay unchanged. See [SECURITY.md](SECURITY.md).
- No network requests, telemetry or CDN; every report embeds a restrictive Content Security Policy.
  Limits: 100 MB input, 50 MB per attachment, 100 MB total attachments, 10 MB report/PDF size warning.
- History and baselines are opt-in; `--email-meta` metadata values are never path-redacted
  (`--redact-paths` applies only to producer text, including `--email-errors` snippets). Tolkira never
  sends mail; PDF is opt-in and Chromium-only; one report is one file. See
  [docs/LIMITATIONS.md](docs/LIMITATIONS.md).

## Migrating from cucumber-html-reporter
Keep the JSON your run already writes: `npx tolkira reports/cucumber.json --out reports/report.html`.
Node.js 22+ is required; old themes, charts and CDN assets do not carry over. A CommonJS shim covers
existing `generate` calls; `multiple-cucumber-html-reporter` users map `jsonDir` to the input folder.
See [docs/COMPATIBILITY.md](docs/COMPATIBILITY.md).

## Why Tolkira exists
[`cucumber-html-reporter`](https://github.com/gkushang/cucumber-html-reporter) loads CDN themes, reads only
legacy JSON and carries heavy runtime dependencies. Tolkira keeps that input working with one offline file,
four input families, embedded attachments, a stable JSON summary and a small reviewed dependency surface.
See [docs/COMPARISON.md](docs/COMPARISON.md).

## Documentation
See [`docs/README.md`](docs/README.md) for the docs map and [`llms.txt`](llms.txt) for the agent entry. Key docs:
[`docs/AGENT-INTERFACE.md`](docs/AGENT-INTERFACE.md), [`docs/PDF.md`](docs/PDF.md), [`docs/EMAIL.md`](docs/EMAIL.md),
[`docs/CI.md`](docs/CI.md), [`docs/LIMITATIONS.md`](docs/LIMITATIONS.md) and [`SECURITY.md`](SECURITY.md).

## Development
Development requires Node.js 22.18 or newer (knip needs 22.12+; tsdown raises the floor to 22.18+; finish
with Node 24.11+ or 26 for the full gate). Published runtime floor stays Node.js 22+. Run `npm run check`,
`npm run test:e2e`, `npm run hygiene`, `npm run package:check`; see [CONTRIBUTING.md](CONTRIBUTING.md).

## Contributing and feedback
Bug reports, accessibility feedback and sanitized fixtures are welcome. Start code work with
[AGENTS.md](AGENTS.md), [CONTRIBUTING.md](CONTRIBUTING.md) and the [openspec/](openspec) change contracts.

## License
MIT. See [LICENSE](LICENSE). Independent project, not an official Cucumber, SmartBear or Seed-Test
product; the maintainer also contributes to Seed-Test. Cucumber and Gherkin are used descriptively; the
project uses the MIT-licensed Cucumber Messages format and package.
