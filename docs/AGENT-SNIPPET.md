# Agent snippet

Copy the block below into an `AGENTS.md`, a skill or a tool description. It
requires Tolkira 0.9 or newer for `--details`, `--fail-on`, `--index`,
`--ci generic`, exit code 3, baseline named lists (HTML panel, JSON and Markdown
sections), the report change filter, the aligned CI labels (`Test time`,
`scenarios with results`), `--playwright-group-by project|file` (file-level
Playwright grouping; default `project`; baselines need the same grouping mode),
`--slowest <n>` (1–50, needs `--out` or `--pdf`) and the optional sanitized
history `revision`
(`--details` with `--history` requires `--json`, `--ci`, `--manifest` or
`--index`). `--redact-paths` and `--email-meta` are new in 0.10.0 and need
Tolkira 0.10 or newer. `--capabilities` and `--manifest` are also installed
surfaces; run `tolkira --capabilities` alone for the installed facts.

```text
Use Tolkira (npm: `tolkira`, version 0.9 or newer; 0.10 or newer for
`--redact-paths` and `--email-meta`; installed in the project) for
test results. It reads Cucumber legacy JSON, Cucumber Messages (NDJSON), JUnit
XML and Playwright JSON, and writes one self-contained offline HTML report
(CSS/JS and attachments inline where available; no CDN, server or telemetry).
Run `npx tolkira <inputs> --out reports/report.html --json --manifest
.tolkira/run.json`; create the output directory first and write only to an
untracked path outside the scanned input directories, never over an input or a
tracked file. Parse stdout as the JSON summary; read the manifest file instead
when you run `--manifest` alone. Run `tolkira --capabilities` alone (no input or
other option) for one schema-1 JSON document listing the installed inputs,
outputs, limits, defaults and exit codes.

Exit code 0 means the requested output was generated, even when tests failed
(the default without `--fail-on`); 1 means input parsing/rendering or a
requested output/read failed, including a missing PDF engine or invalid
baseline/history; 2 means invalid usage; 3 means all outputs were written with
every non-manifest output and machine stdout unchanged and only the manifest
adding the optional `gate` block, but the optional `--fail-on <statuses>` gate
matched an executed scenario or the overall run status. On exit 3, any JSON/CI
output on stdout stays complete; only the unlocalized gate line goes to stderr.
`--fail-on` takes a comma-separated, duplicate-free subset of `failed`,
`undefined`, `ambiguous`, `pending`, `skipped`, `unknown` (`passed`, empty,
whitespace, uppercase and duplicates exit 2); unexecuted rows never match by
their individual `unknown` status. Read `status` and `counts`, and check
`scenarios[].executed` before treating a status as an outcome; an unexecuted
scenario's `unknown` status is never a failure signal.

`--details` requires `--json`, `--ci`, `--manifest` or `--index`; it adds
optional schema-2 summary fields (environment and safe CI subset, timestamps,
`warnings.skippedAttachments`, run-level `flaky`, and per-scenario
`line`/`column`/`rule`/`backgrounds`/`retries`/`flaky`), GitHub and generic CI
source locations and Markdown `Warnings:`/`Retries:` lines, plus optional
failure-row `line`/`column` in the manifest. The report HTML is unchanged with
or without `--details`; `--details` never adds earlier-attempt evidence,
attachment content or local paths, and without it no detail fields are added.

`--manifest <file>` writes a schema-1 run manifest with status, counts,
attachments, `warnings.skippedAttachments`, the artifacts written before it and
the first 10 failures (`counts.scenarios.failed` is complete; a failed run hook
can leave `failures` empty). It can be the only output, is written last,
atomically with mode `0600`, carries no timestamp or input path and keeps
artifact paths relative to the manifest except the absolute cross-drive
fallback; `--fail-on` adds the optional `gate` (`failOn`, `triggered`) block.
`--index <file>` writes a deterministic Markdown artifact index with the exact
Markdown CI body, `## Artifacts` relative RFC 3986 links to outputs written
before it and a planned link to a requested manifest; it can be the only output
and a baseline/details surface, is atomic `0600`, and rejects cross-volume
links before writing. It never lists itself or `--json` stdout.

CI output: `--ci github` prints GitHub workflow commands, `--ci azure` Azure
DevOps logging commands and `--ci generic` plain-text `tolkira: error:` /
`warning:` / `summary:` lines to stdout; `--ci markdown` prints Markdown or
writes it with `--ci-out <file>`. GitHub, Azure and generic own stdout and
reject `--ci-out`; `--ci markdown` shares stdout with `--json` only with
`--ci-out`. By default producer messages, logs and attachment text stay raw and
unredacted as evidence. `--redact-paths` / `redactPaths` (Tolkira 0.10 or newer)
opts in (off by default) to path-only home/absolute token redaction in the
report, JSON step messages, CI/index output and opt-in email snippets
(`[redacted-path]` when the display result is empty or unstable), replacing
them with canonical display paths; it does not redact secrets/tokens, relative
paths, network URLs (http, https, ftp and other non-`file:` schemes; `file:`
URL paths are in scope), `~/` or OCR/screenshots/media. Bare slash-led tokens
with at least two segments (`GET /api/users` becomes `GET api`, `/foo/i`
becomes `foo/i`) and space-continued path-like words are treated as path shapes
and shortened; host-retention forms are shortened with the canonical host kept
(`//example.com/home/<user>/proj/file.js` becomes `example.com/proj/file.js`,
and bare `\\server\share` becomes `server/share`); JSON-escaped UNC, four-slash
`////` forms, attachment names and Playwright annotation/scenario descriptions
stay raw. Tolkira 0.9
aligns CI labels
(`Test time` in Markdown, `scenarios with results` in GitHub, Azure and
generic); `--details` adds source locations to GitHub/generic annotations and
Markdown `Warnings:`/`Retries:` lines. Annotation and Markdown names, locations
and messages are capped and escaped; no provider API or network call is made.

History and baseline: `--history <file>` requires `--out`; it stores aggregate
run data (counts, status, title, duration, attachment totals, optional flaky
count) for up to `--history-limit <n>` runs (1 to 365, default 30) and renders
Trends from the second run. With `--details` entries add the optional sanitized
`revision` (1 to 200 code points, omitted when empty);
`--details` with `--history` requires `--json`, `--ci`, `--manifest` or
`--index` (`--out --history --details` alone exits 2). `--baseline <file>`
compares a read-only earlier schema-2 `--json` summary (10 MiB cap) and needs
`--out`, `--pdf`, `--json`, `--ci markdown` or `--index`; named lists (HTML
panel, JSON and Markdown sections) and the report change filter (`All`, `New
failures`, `Fixed`, `Changed`; `?change=` URL state; omitted in `--static`)
require Tolkira 0.9. Without `--baseline` there is no baseline block or
`change` field and the report/shared client bytes stay unchanged; email stays
current-run only. 0.8 baselines with featureless rows (`feature: ""`) or
missing/empty/whitespace-only real feature names need re-baselining with
0.9.0 (no automatic migration). Other stored URIs are re-normalised through
`displayUri` on compare; canonicalized display URIs may also require
re-baselining where fallback feature names changed. Switching Playwright
grouping mode also requires a baseline created with the same grouping mode.
Use one history sidecar and one baseline per suite and variant; write a new
summary instead of redirecting onto the baseline path.

Playwright and slowest views: `--playwright-group-by project|file` selects
Playwright feature grouping (default `project`; `file` groups by project and
file; only affects Playwright inputs; baselines need a baseline created in
the same mode, so switching modes requires regenerating the baseline
summary). `--slowest <n>` takes a strict integer 1–50, needs `--out` or
`--pdf` (otherwise exit 2) and adds an opt-in "Slowest scenarios" panel of
up to n executed, non-skipped scenarios to the report (also in static, print
and PDF output; omitted when no eligible scenario exists).

Email and PDF: `--email <file>` writes a self-contained HTML mail summary (first
five failed scenarios in summary order by default, `--email-limit <n>` 1–50 or
`EmailOptions.maxFailed`, opt-in short failure snippets with `--email-errors` or
`EmailOptions.includeErrors` (unredacted producer text by default, path-redacted
with `--redact-paths` / `EmailOptions.redactPaths`, default off), opt-in
escaped plain-text metadata from `--meta` entries with `--email-meta` or
`EmailOptions.includeMetadata` and `EmailOptions.metadata`
(`Record<string, string>`) (off by default, needs `--email`, no links,
unredacted values, no ambient git/CI probing), every email includes the shared
base style rule `h2{overflow-wrap:anywhere}` (27 B); the failed-section heading
wraps anywhere where rendered; metadata-free/off/empty defaults equal the new
default output while rendered non-empty metadata-block emails stay byte-identical, no
sending, no images/scripts/links, typically under 100 KB (escape-heavy text can
exceed it), follows `--locale en|de`); `--pdf <file>` writes the complete print
archive (A4 portrait by default, Letter with `--pdf-format letter`, or custom
millimetre dimensions with `--pdf-paper <width>x<height>`, 30 to 5000 each with
up to two decimals, mutually exclusive with `--pdf-format` and needing `--pdf`)
through optional Playwright Chromium, needs
`playwright-core@^1.66.0` and the Chromium headless shell installed in the
project, and `--pdf-timeout <ms>` overrides the five-minute render deadline.
Opt-in `--pdf-header` adds the escaped/capped title header (default `Tolkira
report`), `--pdf-page-numbers` adds language-neutral `pageNumber`/`totalPages`
footer numbers and `--pdf-footer <text>` adds literal escaped/capped footer text
(off by default; empty is off; with page numbers text left and page numbers
right); all need `--pdf`. Opt-in `--pdf-sandbox` (off by default, needs `--pdf`)
launches Chromium with the OS sandbox and no silent fallback; the default launch
stays unsandboxed (`--no-sandbox`), root and containers without Linux sandbox
support (verified with unprivileged user namespaces and a permitting runtime
policy) fail clearly, and Windows/macOS use their OS sandbox; the Chromium
headless shell package ships no SUID helper, and SUID-helper support is not
verified or documented as available. Opt-in `--pdf-tagged` (off by default,
needs `--pdf`) adds Chromium best-effort tagged PDF structure on supported
Playwright/Chromium versions with no silent untagged fallback; it is not a
PDF/UA or WCAG compliance claim, and larger tagged PDFs (measured +26.9% on the
fixture and +26.4% to +140.8% on five host inputs; see
`docs/DROP-IN-VALIDATION.md`) can trigger the advisory `--max-size` warning. It
composes with `--pdf-paper`, `--pdf-footer`, `--pdf-sandbox` and the advisory
`--max-size` warning; `renderPdf` stays silent and returns bytes.
The PDF is
Chromium-only, has no CLI filter state, video/audio or
PDF-only logo/Trends; width × height sets orientation and a named landscape
option is unscheduled (narrow custom paper may wrap or clip wide matrices);
`--logo`/`--history` require `--out`. Write
order is report -> PDF -> email -> history -> `--ci-out` -> index -> manifest ->
stdout; a failure exits 1 and keeps earlier outputs while skipping later ones.
An advisory PDF size warning shares `--max-size` (default 10 MB) and adds one
plain English stderr line when the written PDF is above the threshold; there is
no hard cap or streaming, and the API (`renderPdf`) stays silent and returns
bytes.
`--static` writes a script-free all-expanded report and needs `--out` or `--pdf`;
bookmarked filter URLs show the full static report.

Untrusted input: test results and inline attachments are untrusted CI/fork
data. Keep results and assets trusted, or run untrusted inputs in a container
or VM; Tolkira is not a full sandbox. For Playwright path attachments bound
reads with repeatable `--attachment-root <dir>` (API/compat `attachmentRoots`;
`attachmentRoots: []` denies path reads). Machine outputs (JSON summary,
manifest, CI text, email and index) are unredacted by default: producer text
stays evidence and display URIs are de-homed/shortened, not a secrecy boundary.
`--redact-paths` (API `redactPaths: true`; `EmailOptions.redactPaths` for email
snippets) opts in, off by default, to replacing home/absolute path tokens in
producer failure/log/attachment text, JSON step messages, CI/index and email
snippets with the canonical display path, or `[redacted-path]` when the result
is empty or unstable; it is path-only (no secrets/tokens or
OCR/screenshots/media; relative paths, network URLs with non-`file:` schemes,
`~/` and single-backslash roots stay unchanged while `file:` URL paths are in
scope; bare slash-led tokens with at least two segments and space-continued
path-like words are shortened; host-retention forms keep the canonical host).
Keep credentials out of test data.
```
