# Tolkira for agents

Tolkira produces seven things from the same input:

- a self-contained HTML report for humans;
- a stable JSON summary for programs and AI agents;
- deterministic CI text: GitHub Actions, Azure DevOps or generic annotations,
  or a Markdown summary;
- an opt-in HTML email summary for a status mail or chat message;
- an opt-in PDF print archive when the optional Playwright Chromium engine is
  installed;
- an opt-in JSON manifest that lists the files written before it and the first
  failures;
- an opt-in Markdown artifact index that links the run's file outputs,
  including a requested manifest, with relative links.

The HTML report is the artifact. The JSON summary is the interface. The CI text
is a presentation of that same summary. Do not parse the HTML to decide whether
a test run passed. For a copy-paste block for an `AGENTS.md`, a skill or a tool
description, see [`AGENT-SNIPPET.md`](AGENT-SNIPPET.md).

## CLI

Generate HTML and print the JSON summary:

```shell
tolkira test-results/ --out report.html --json
```

Generate only the summary, without writing HTML:

```shell
tolkira test-results/ --json
```

Opt into the extended detail model (requires `--json`, `--ci`, `--manifest` or
`--index`; see [Extended details](#extended-details---details)):

```shell
tolkira test-results/ --json --details
```

Discover the installed machine surface and write a run manifest:

```shell
tolkira --capabilities
tolkira test-results/ --out report.html --manifest run.json
```

Bound Playwright path-attachment reads to explicit directories (repeatable):

```shell
tolkira playwright-results.json --out report.html --attachment-root test-results/assets
```

At least one of `--out`, `--pdf`, `--email`, `--json`, `--ci`, `--manifest` or
`--index` is required; `--manifest` or `--index` alone is a valid summary-only
run. `--details` requires a machine/CI surface (`--json`, `--ci`, `--manifest`
or `--index`); with only `--out`, `--pdf`, `--email`, `--out --history` or no
surface it exits 2 before reading input content or writing files.

`--json` writes exactly one JSON document to stdout. Warnings and errors go to
stderr. Without `--fail-on`, exit codes are about output generation, not test
status:

| Code | Meaning |
| ---- | ------- |
| 0    | Requested output generated (report, summary, manifest or another file); tests may still have failed |
| 1    | Input could not be parsed or rendered, or a requested output could not be written |
| 2    | Invalid usage, including an invalid flag value, logo file or attachment root |
| 3    | All requested outputs were written, but the optional `--fail-on` gate matched an executed scenario or the overall run status |

Read `status` from the JSON summary or the manifest for the test outcome.
Without `--fail-on`, a failed test suite is exit code 0 by design.

### Failure gate (`--fail-on`)

`--fail-on <statuses>` makes a CI step fail on selected test outcomes without
changing non-manifest outputs or machine stdout; only the manifest gains the
optional `gate` object:

```shell
tolkira test-results/ --out report.html --fail-on failed,undefined,ambiguous
```

- The value is one comma-separated, duplicate-free list of lowercase statuses
  from `failed`, `undefined`, `ambiguous`, `pending`, `skipped`, `unknown`.
  Empty values, whitespace, uppercase, unknown names, `passed`, and empty or
  duplicate tokens exit 2 before any input is read or output is written.
- The gate triggers when any executed scenario has a listed status **or** the
  overall summary `status` is listed. Unexecuted rows never match by their
  individual `unknown` status. A failed test-run hook makes the overall status
  `failed` (so `--fail-on failed` triggers and `--fail-on unknown` does not); a
  run with zero executed scenarios and no failed hook has overall status
  `unknown` (so `--fail-on unknown` triggers and `--fail-on failed` does not).
- Every non-manifest output (HTML, PDF, email, history, CI file, index) and
  machine stdout is written byte-identically to the same run without
  `--fail-on`; the manifest alone adds the optional `gate` object. When all outputs and stdout
  succeed and the gate triggers, the CLI writes one unlocalized stderr line
  `tolkira: fail-on gate triggered (<matched statuses>)` with matched statuses
  in canonical order (`failed, undefined, ambiguous, pending, skipped, unknown`)
  and exits 3. An untriggered run adds no line and exits 0.
- Precedence is 2 (usage), then 1 (input/render/PDF-engine/write failure), then
  3 (triggered gate), then 0. A failed output overrides the gate and is not
  reported as 3. The gate is CLI-only; no public API export is added.
- `--fail-on` is not an output surface and does not satisfy the at-least-one
  output rule.

With a directory input, the scan ignores a previous output at the current run's
explicit `--out` or `--ci-out` path when the file starts with `<!doctype html>`
(report) or `## ` (CI Markdown). Matching uses the path the OS resolves for the
write, including a `..` after a symlink or junction. A real JSON, JSONL, NDJSON
or XML input at that target still exits 2 with the existing collision message.
There is no new option.

A failed `--out` write exits 1 and reports
`Cannot write report to <target> (<code>)`; a failed `--ci-out` write reports
`Cannot write CI output to <target> (<code>)`. The target is one-lined, the Node
error code appears when present, no `.tmp` name or UUID appears, and no partial
file remains. A failed report write writes no later output; a failed CI write
keeps an already written report, skips the index and manifest and writes no
later stdout.

## Capabilities

`tolkira --capabilities` prints one schema-1 JSON document and exits 0. It takes
no input and no other option: a positional input or another valid flag exits 2
with `--capabilities takes no input and no other option; run tolkira
--capabilities alone`, followed by the usage text, and nothing is read or
written; an unknown flag keeps the normal unknown-option error. `--help` and
`--version` keep precedence.

```json
{
  "schemaVersion": 1,
  "name": "tolkira",
  "version": "0.8.0",
  "node": ">=22",
  "inputs": [
    "cucumber-legacy-json",
    "junit-xml",
    "cucumber-messages",
    "playwright-json"
  ],
  "outputs": [
    {
      "kind": "report",
      "flag": "--out"
    },
    {
      "kind": "pdf",
      "flag": "--pdf"
    },
    {
      "kind": "email",
      "flag": "--email"
    },
    {
      "kind": "json-summary",
      "flag": "--json"
    },
    {
      "kind": "ci-github",
      "flag": "--ci github"
    },
    {
      "kind": "ci-azure",
      "flag": "--ci azure"
    },
    {
      "kind": "ci-generic",
      "flag": "--ci generic"
    },
    {
      "kind": "ci-markdown",
      "flag": "--ci markdown",
      "fileFlag": "--ci-out"
    },
    {
      "kind": "history",
      "flag": "--history"
    },
    {
      "kind": "manifest",
      "flag": "--manifest"
    },
    {
      "kind": "index",
      "flag": "--index"
    }
  ],
  "summarySchemaVersion": 2,
  "locales": [
    "en",
    "de"
  ],
  "limits": {
    "inputTotalBytes": 104857600,
    "inputWarnBytes": 52428800,
    "attachmentBytes": 52428800,
    "totalAttachmentBytes": 104857600,
    "baselineBytes": 10485760,
    "historyBytes": 1048576,
    "historyLimitMax": 365
  },
  "defaults": {
    "reportWarnMb": 10,
    "pdfTimeoutMs": 300000,
    "historyLimit": 30
  },
  "exitCodes": {
    "generated": 0,
    "inputOrWriteFailure": 1,
    "usage": 2,
    "gate": 3
  }
}
```

- Top-level keys are exactly this order; each `outputs` entry has `kind`,
  `flag` and, for markdown, `fileFlag`.
- Every value has one source. Limits come from their enforcing modules;
  `summarySchemaVersion` and `locales` come from their constants. `version` is
  the running package version (`tolkira --version`) and `node` is the package's
  Node range, both pinned to `package.json` by tests. `inputs` lists the four
  accepted input kinds in detection order, each proven by a `detectInput`
  fixture. `outputs` lists report, PDF, email, JSON summary, history, manifest,
  the artifact `index` and the CI formats, including `ci-generic`;
  `ci-markdown` names `--ci-out` as its file form.
  `defaults` (`reportWarnMb`, `pdfTimeoutMs`,
  `historyLimit`) are overridable option defaults, not caps. `exitCodes`
  includes `gate: 3` for a run whose `--fail-on` gate triggered after all
  outputs were written.
- The document is deterministic: no timestamp, cwd, environment value or
  unbounded array. It stays under 4,096 bytes.
- `--static`, `--attachment-root`, `--details` and the other modifiers are not
  enumerated in schema 1; `--help` and this document own them. A future additive
  schema can add them.

## Run manifest

`tolkira <inputs> --manifest <file>` writes a schema-1 JSON manifest of the run.
It is opt-in and adds no file to a run without the flag. `--manifest` alone
satisfies the at-least-one-output rule, so a summary-only run is valid:

```shell
tolkira test-results/ --manifest run.json
tolkira test-results/ --out report.html --json --manifest run.json
```

```json
{
  "schemaVersion": 1,
  "tool": { "name": "tolkira", "version": "0.8.0" },
  "status": "failed",
  "counts": {
    "features": 1,
    "scenarios": {
      "total": 2,
      "passed": 1,
      "failed": 1,
      "skipped": 0,
      "pending": 0,
      "undefined": 0,
      "ambiguous": 0,
      "unknown": 0
    },
    "steps": {
      "total": 2,
      "passed": 1,
      "failed": 1,
      "skipped": 0,
      "pending": 0,
      "undefined": 0,
      "ambiguous": 0,
      "unknown": 0
    }
  },
  "attachments": { "total": 1, "bytes": 68 },
  "warnings": { "skippedAttachments": 0 },
  "artifacts": [
    { "kind": "report", "path": "report.html" },
    { "kind": "ci-markdown", "path": "summary.md" }
  ],
  "failures": [
    {
      "feature": "Checkout",
      "name": "pays by card",
      "example": "#1.2",
      "uri": "features/checkout.feature"
    }
  ]
}
```

- Keys are in this order: `schemaVersion`, `tool`, `status`, `counts`,
  `attachments`, `warnings`, `artifacts`, `failures`. With `--fail-on`, an
  optional top-level `gate` object is inserted after `warnings` and before
  `artifacts`: `{ "failOn": [...], "triggered": boolean }`. `gate.failOn` keeps
  the canonical status order (`failed, undefined, ambiguous, pending, skipped,
  unknown`), deduplicated, and `gate.triggered` is `true` exactly when the gate
  matched. Without `--fail-on` there is no `gate` key and the manifest bytes
  stay unchanged. `status`, `counts` and
  `attachments` are the summary values copied as-is, so counts cover executed
  rows only and every status key is present. `tool.version` is the running
  package version.
- `warnings.skippedAttachments` is the run's skipped-attachment count, whether
  or not that CLI path prints the stderr warning. The summary-only path does not
  print the skipped-attachment warning but still reports the true count; it is
  `0` when nothing was skipped.
- `failures` holds the first 10 failed scenario rows in summary order, with the
  display `uri` and the outline `example` coordinate when the row has one. With
  `--details`, rows may also carry the same optional positive `line` and
  `column` after `uri`; without `--details` the manifest bytes, keys and schema
  stay unchanged. `counts.scenarios.failed` carries the complete number. A
  failed run hook with no failed scenario leaves `failures` empty while `status`
  stays `failed`; the status and counts are authoritative.
- `artifacts` lists only files written before the manifest, once each, in write
  order: `report`, `pdf`, `email`, `history`, `ci-markdown`, `index`. The JSON summary on
  stdout and the manifest itself are not artifacts. Each `path` is relative to
  the manifest file's directory with `/` separators. An absolute artifact path
  is recorded as given only when no relative path exists, such as across Windows
  drives; a relative artifact path that cannot be expressed relative to the
  manifest is a usage error that exits 2 before any write. Beyond that absolute
  fallback, it never contains the cwd and never names an input.
- The document has no timestamp, attachment content or second copy of the
  scenario rows. It is deterministic for the same run and options.
- The path must be non-empty and is validated like every other output: it must
  not name an input, the logo, `--out`, `--pdf`, `--email`, `--history`,
  `--ci-out`, `--baseline` or `--index`, and its resolved target must not sit
  inside an input directory even when it does not exist (a `..` after a symlink
  or junction is applied in kernel order). A collision or empty path exits 2
  before any write. The file uses the same atomic `0600` writer as the other
  outputs.
- Write order is report → PDF → email → history → `--ci-out` → index →
  manifest → stdout. The manifest is the last file written. On a write failure
  the CLI exits 1 with `Cannot write manifest to <path>`, keeps earlier outputs,
  skips all later stdout including `--json`/`--ci`, and leaves no partial file.
  `Manifest written to <path>` appears only when stdout is free; with `--json`
  or `--ci` on stdout, the machine bytes are unchanged.

## CI output

Format the same summary for CI instead of, or alongside, HTML and JSON.
`--ci generic`, source-aware `--details` annotations, Markdown `--details`
detail lines and the aligned CI labels (`Test time` in Markdown, `scenarios
with results` in GitHub, Azure and generic) require Tolkira 0.9 or newer.

```shell
# GitHub Actions workflow commands on stdout; no HTML required
tolkira test-results/ --ci github

# Azure DevOps logging commands on stdout; no HTML required
tolkira test-results/ --ci azure

# Generic plain-text annotation lines on stdout; no HTML required
tolkira test-results/ --ci generic

# Markdown on stdout, or in a standalone file
tolkira test-results/ --ci markdown
tolkira test-results/ --out report.html --ci markdown --ci-out summary.md
```

- `--ci github` writes `::error` and `::notice` workflow commands. It needs no
  `--out` and rejects `--ci-out`: GitHub only reads workflow commands from
  stdout. 0.9 aligns CI labels in every mode (`Test time` in Markdown,
  `scenarios with results` in GitHub, Azure and generic). Without `--details`,
  annotations carry no `file=`, `line=` or `col=` property. With `--details`, a
  scenario with a non-empty display URI and a positive line adds
  `file=<display URI>,line=<line>[,col=<column>],title=<title>` in that fixed
  order. `file=` is the report-relative, de-homed display URI; GitHub workspace
  mapping from it is best-effort and shortened or outside paths may not resolve.
  All GitHub annotations strip ANSI/OSC/bidi and C0/C1 controls except CR/LF
  and line separators before truncation; properties escape `%`, CR, LF, `:`
  and `,`, messages escape `%` and CR/LF, and U+2028/U+2029/U+0085 become
  `%0A`, so untrusted text cannot start a second workflow command.
- `--ci azure` writes `##vso[task.logissue ...]` commands and a final
  `##[section]Tolkira:` count line for Azure Pipelines. It needs no `--out`,
  rejects `--ci-out`, emits no `##vso[task.complete]` and keeps exit 0 without
  a triggered `--fail-on`. It stays location-less under `--details`.
  `type=error` commands may still mark the Azure step failed, so publish
  artifacts in a later `condition: succeededOrFailed()` step.
- `--ci generic` writes deterministic plain-text annotations to stdout:
  `tolkira: error: <location><identity>: <message>` for failed, undefined and
  ambiguous scenarios, `tolkira: warning: <location><identity> was <status>`
  for skipped, pending and unknown scenarios, and a final
  `tolkira: summary: <counts>` line using GitHub's final-notice wording
  (including empty and run-failed runs). `<location>` is
  `<display URI>:<line>[:<column>]: ` only under `--details` with a valid
  location; `<identity>` is `Feature: name` or `name`. Dynamic text strips
  ANSI/OSC/bidi/controls, collapses tabs and line breaks to spaces, and caps
  identity and display URI at 200 each and message at 4,000 code points with
  literal `[truncated]`.
  At most 50 errors and 20 warnings are emitted, with
  `tolkira: warning: <N> more annotations omitted`. Generic always owns stdout,
  rejects `--ci-out` and rejects `--json` on stdout, and makes no network or
  source-file access.
- `--ci markdown` writes deterministic Markdown with complete counts, a failed
  list and skipped names. `--title` sets the heading. Under `--details`, it
  adds count-only `Warnings: <n> skipped attachment(s)` (when
  `skippedAttachments > 0`) and `Retries: <r> retried scenario(s) · <f>
  flagged flaky` (when retries or flaky are positive) after the baseline line
  and before the failed/empty sections; both lines are absent without
  `--details`.
- Without `--ci-out`, CI text is the only stdout and the human confirmation is
  suppressed. With `--ci-out`, the file receives the CI text and stdout keeps
  its normal confirmations (`Report written to ...`, `PDF written to ...`,
  `Email written to ...`, `Index written to ...`, `Manifest written to ...`);
  with `--json`, stdout stays JSON only.
- `--ci-out` requires `--ci markdown`, is written atomically as a standalone
  file, and must not overwrite an input, the logo, `--out`, `--pdf`, the
  `--email` file, `--history`, `--baseline`, the `--index` file or the
  `--manifest` file. To add to
  `$GITHUB_STEP_SUMMARY`, append stdout with `>>`; do not point `--ci-out` at a
  shared file.
- Exit codes are unchanged. A failed test run still exits 0 (unless
  `--fail-on` triggers exit 3 after all writes); invalid combinations exit 2
  before any file is written.
- Messages are copied without additional redaction (the Playwright adapter
  already scrubs absolute local paths from its error text). See
  [`CI.md`](CI.md).

GitHub mode caps at 50 error and 20 notice annotations and states the
remainder; the final count notice keeps the exact totals. A failed run status
without a scenario-level error produces one run-level error annotation. Azure
mode caps error commands at 50 and warnings at 20, truncates each complete
message at 4,000 code points and escapes `%`, `]`, CR, LF and Unicode line
separators into one inert command line. Markdown caps the failed list at 50
scenarios, each message at 500 raw characters and the skipped name list at 20,
while the counts and the overall `Status` row stay complete. The GitHub
annotation title (feature + scenario identity) and optional `file=` property,
the Markdown heading (`--title` included), feature name, scenario name, URI and
skipped identity, and the generic identity and display URI cap at 200 Unicode
code points before escaping or code-span wrapping. The `[truncated]` marker stays literal
when appended, and a surrogate pair is never split. The counts, the full
report, the failure-message limits, the 50/20 list limits and the Azure
4,000-code-point message cap are unchanged.

## Artifact index (`--index <file>`)

`--index <file>` (Tolkira 0.9 or newer) writes a deterministic UTF-8 Markdown
artifact index as a standalone output. `--index` can be the only output,
satisfies the
at-least-one-output rule, is a machine/CI surface for `--details`, and is a
baseline surface for `--baseline ... --index`; it never changes report, JSON,
CI, email or history bytes.

```markdown
<exact Markdown CI body for this run>

## Artifacts

- report: [report.html](report.html)
- manifest: [run.json](run.json)
```

- The body is the exact `--ci markdown` text for the same options, including
  `--title`, baseline lists and `--details` lines; without baseline or details
  it is the standard Markdown CI body. Then `## Artifacts` follows. Links are
  listed in write order for files requested before the index (`report`, `pdf`,
  `email`, `history`, `ci-markdown`); a requested manifest is appended as a
  planned manifest link because it is written immediately after the index. The
  index never lists `--json` stdout or itself. With no file artifacts it states
  `No file artifacts were written before this index.`
- Links are relative to the index directory with `/` separators; `.` and `..`
  segments are kept and every other UTF-8 byte outside RFC 3986 unreserved
  characters (`A-Z a-z 0-9 - . _ ~`) is percent-encoded with uppercase `%HH`.
  Labels are the inert Markdown-escaped basename capped at 200 code points with
  `[truncated]` appended outside; no raw HTML, cwd, absolute path or timestamp
  is emitted. The bytes are identical across repeated runs and host path
  spellings.
- If any listed target cannot be expressed relative to the index directory
  (a cross-volume or different-drive/UNC path), planning exits 2 naming
  `--index` before any read or write.
- `--index` is validated like every other output: an empty path exits 2 with
  `--index requires a file path`; a path that resolves (OS-resolved, including
  symlinks/junctions) to an input, input directory, the logo, `--out`, `--pdf`,
  `--email`, `--history`, `--ci-out`, `--baseline` or `--manifest` exits 2
  before any read or write.
- Write order is report → PDF → email → history → `--ci-out` → index →
  manifest → stdout. The index is written atomically with mode `0600`. If the
  later manifest write fails, the CLI exits 1, keeps the earlier index with its
  planned manifest link, skips stdout and leaves no partial manifest.
- `Index written to <path>` is printed only when stdout is free; machine stdout
  with `--json`/`--ci` stays byte-identical and suppresses the line. An index
  write failure exits 1 with `Cannot write index to <path>` and the optional
  Node error code, leaves earlier outputs in place, skips the manifest/stdout
  and leaves no temporary or partial index file; the failure overrides a
  triggered gate's exit 3.

## Baseline comparison

`--baseline <file>` reads an earlier schema-2 `--json` summary and compares it
with the current run. Baseline named lists (HTML panel and JSON), Markdown
sections and the report change filter require Tolkira 0.9 or newer. The
comparison appears in the HTML report, in the JSON summary and in Markdown CI
text:

```shell
# Report with the comparison panel and row badges
tolkira test-results/ --out report.html --baseline previous.json

# Comparison block and per-scenario change in the JSON summary
tolkira test-results/ --json --baseline previous.json

# Markdown baseline line plus New failures and Fixed lists
tolkira test-results/ --ci markdown --baseline previous.json
```

- The baseline is a read-only earlier `--json` document. It is never rewritten,
  and the report and summary never embed its path.
- It needs a surface that shows it: `--out`, `--pdf`, `--json`, `--ci markdown`
  or `--index`. `--email` alone, `--ci github` alone, `--ci azure` alone,
  `--ci generic` alone is a usage error (exit 2). GitHub, Azure and generic
  annotation bytes do not change; the email stays current-run only.
- A baseline path that names an input, the logo, `--out`, `--pdf`, `--email`,
  `--history`, `--ci-out`, `--manifest`, `--index` or a resolved target inside
  an input directory is a usage error (exit 2) before any read. A missing, unreadable,
  non-regular, oversized, invalid or wrong-schema baseline exits 1, names the
  file and writes nothing. The cap is 10 MiB (10,485,760 bytes).
- Match by feature name + scenario name. A unique key matches. A repeated group
  is paired in two passes: the outline example coordinate when every row on both
  sides carries `example`, then display URI for the genuinely unmatched remainder
  when exactly one unmatched row on each side carries it. A group that still
  cannot be reduced to unique rows is ambiguous: its rows make no claim and
  count once in `ambiguous`. Pickle id, order, line, tags, step text and status
  are never identity.
- Classify every baseline row outside an ambiguous group as new failure, fixed,
  still failing, `other` (no claim) or not in this run. An unmatched current row
  that fails is a new failure; an unmatched executed row that does not fail is
  `added`. New failure means the row fails now and did not fail in the baseline,
  including a scenario new to the suite; there is no separate regressed class.
  Not in this run means absent from this summary (deleted, never started,
  filtered or another shard), not a claim of deletion. A repeated group that
  gains an extra current row is ambiguous, not a new failure or added row. Use
  one baseline per suite and variant, and compare the merged run for shards. A
  wrong baseline produces spurious counts, not a crash.
- The summary `baseline` block carries `newFailures` and `fixed` arrays between
  `counts` and `notInThisRun`, each capped at 50 current-row entries while the
  counts stay complete. Both use the same sort order as `notInThisRun` (feature,
  name, numeric example with rows without `example` last, then display URI).
  Each entry is `feature`, `name`, `uri` (display), `status` (current status:
  failing statuses for new failures, `passed` for fixed), `executed: true` and
  optional `example`; no scenario id, baseline path or extra claim is added.
  Unmatched current failing rows are new failures, and fixed requires a matched
  executed baseline failure whose current row passed. Old baselines without
  arrays stay valid, and the reader ignores nested arrays in newer summaries.
- Markdown CI appends `### New failures` and `### Fixed` sections after the
  `Baseline:` line and a blank line only when the matching array is non-empty.
  Each section shows at most 20 entries in summary array order as inert code
  spans for feature, name and optional example with the current status; each
  identity is capped at 200 code points before escaping and followed by a
  literal `[truncated]` marker when cut. When `counts` exceed the shown rows, a
  note states the omitted count and points to `--json`; above the 50-entry JSON
  summary cap it separates entries available in `--json` from rows only
  counted. The existing `Baseline:` line stays exact; GitHub, Azure, generic and
  no-baseline Markdown bytes are unchanged.
- The HTML panel renders non-empty New failures and Fixed lists in addition to
  the existing counts and Not in this run list, at most 10 entries each in
  summary order. Rows reuse the escaped feature · name, optional example and
  current status rendering with no links; complete counts stay in the counts
  list, and beyond 10 a no-JS note states how many more are in the JSON summary
  and names `--json`. The lists work in static mode, print/PDF and without
  JavaScript, stay visible with filters active, wrap at 320 px and 200 % text,
  and use localized headings.
- With a baseline, the Report toolbar adds a localized Baseline change filter
  with options All (default), New failures, Fixed and Changed. Changed matches
  any scenario with a `change` value (`new-failure`, `fixed`, `still-failing`,
  `added`). The filter combines with search, status and tag filters by AND,
  hides features, rules, outlines and examples groups with no visible rows,
  updates the existing live count and empty-state copy, and keeps the comparison
  panel's whole-run counts and lists. It is omitted in static reports; the URL
  state uses `?change=new-failure`, `?change=fixed` or `?change=changed`,
  removes invalid/unknown values and preserves other parameters. The control
  works by keyboard with visible focus and at 320 px/200 %. Its baseline CSS is
  embedded only when a baseline is supplied, and its separate baseline script
  only in a non-static baseline report, so no-baseline HTML bytes and the shared
  default client bundle stay identical.
- The report and summary embed baseline feature/scenario names and URIs, escaped
  like current-run text, but never the baseline path. The file has no baseline
  title or timestamp; the two artifacts are linked by the command.
  `renderHtml`/`renderRun` and `CucumberHtmlStream` keep their current-run
  options. Email baseline depth remains deferred: email stays current-run only.
- Keep the baseline path separate from the current `--json` redirect:
  `--json > baseline.json` truncates the file before Tolkira starts when the
  same path is also passed to `--baseline`. The CLI cannot detect that shell
  truncation. Write the current summary to a new path, then copy or cache it for
  the next run.

## Email summary

`--email <file>` writes one self-contained HTML mail body from the same summary.
It is another output, not a mode, and composes with `--out`, `--history`,
`--json`, `--ci`/`--ci-out`, `--manifest`, `--index` and `--pdf` (`--ci-out`
still requires `--ci markdown`):

```shell
tolkira test-results/ --out report.html --email email.html
tolkira test-results/ --json --email email.html > summary.json
tolkira test-results/ --email email.html --locale de
```

- The file is a 600 px table with an inline system font stack and a small style
  block below 480 px, no scripts, images, links, remote assets or hidden
  preheader. The heading, note and failed names wrap anywhere; displayed feature,
  scenario and report-name strings are capped at 200 characters with an ellipsis.
  A standard summary stays under 100 KB.
- It shows the title and status, generation time, attempted pass rate as a
  percentage with a full-sentence note that the rate counts only executed
  (non-skipped) scenarios, every non-zero scenario status plus unexecuted, the
  total as scenarios with results, feature/step/duration/attachment totals and
  the first five failed scenarios in summary order
  (feature, name, status, duration; no steps or errors). The attachment count is
  labelled `Attachments in the run`. English digits are grouped (`8,509 bytes`)
  and durations are human (`12 ms`, `12.3 s`, `1 min 5 s`, `1 h 2 min`). An
  empty run and an all-unexecuted run are distinct; further failures are a
  count.
- `--title` sets the heading and suggested subject; `--accent` sets the top
  border even without `--out`. With `--out`, the report note names only the
  report basename and says to attach or share it separately. Without `--out`
  but with `--pdf`, it names the PDF basename because the PDF is the full
  artifact and is written first. With neither, it says that no full report is
  attached, so the mail never points at a file that does not exist.
- The email path is validated like an output: no collision with an input, the
  logo, `--out`, `--ci-out`, `--history`, `--pdf`, `--manifest` or `--index`,
  and no resolved target inside an input directory (including a `..` after a
  junction or symlink); an empty path exits 2 and writes nothing. The write
  order is report, PDF, email, history, `--ci-out`, index, manifest, stdout. A
  write failure exits 1, names the email path, keeps the report and skips the
  history, `--ci-out`, index, manifest and stdout.
- `Email written to <path>` is printed only when stdout is free. With `--json`
  or `--ci` on stdout, the machine bytes are unchanged and no email line is
  added; with `--ci-out` and no `--json`, the line is printed.
- Tolkira writes the file only. There is no SMTP, sending, scheduling or
  network access. Feature and scenario names, the title (which may carry a
  branch or build name) and the report basename are included and not redacted.
  See [`EMAIL.md`](EMAIL.md).

## PDF export

`--pdf <file>` prints the complete report archive through the optional
Playwright Chromium engine. It is another output, not a mode, and composes with
`--out`, `--email`, `--history`, `--json`, `--ci`/`--ci-out`, `--manifest` and
`--index`:

```shell
npm i -D playwright-core@^1.65.0
npx playwright-core install chromium-headless-shell
tolkira test-results/ --out report.html --pdf report.pdf
tolkira test-results/ --pdf report.pdf --json > summary.json
tolkira test-results/ --pdf report.pdf --locale de
tolkira test-results/ --pdf report.pdf --pdf-timeout 600000
```

On Windows PowerShell 5.1, `>` writes UTF-16; use PowerShell 7 or `cmd /c`
redirection before parsing the JSON.

- Run the install in the project where Tolkira runs; a project-local Tolkira
  install is recommended. The engine resolves beside Tolkira, then from the
  current project directory. Only `playwright-core` and the Chromium headless
  shell are needed; the `playwright` package and full Chromium are not.
- The PDF is A4 portrait (`format: 'A4'`) with 12 mm `@page` print CSS margins,
  the light print palette and no browser header, footer, URL or page number.
  Chromium only in this slice; Letter/custom paper and landscape are not exposed.
- It is the complete archive (all views and details, screenshots, fitted tables)
  from a fresh page: the CLI search/filter does not apply. The email is the
  concise summary; video/audio do not print. HTTP(S) images in caller HTML are
  aborted; inline `data:` images render.
- `--pdf-timeout <ms>` needs `--pdf`, is a positive integer up to 2,147,483,647
  and overrides the five-minute render deadline
  (`renderPdf(html, { timeoutMs })`). `page.pdf` has no timeout option and there
  is no 30 s browser print default; Tolkira bounds the font/image wait and the
  print explicitly.
- `--locale` is accepted with `--pdf` even without `--out` or `--email`; the PDF
  follows the report locale while CLI/JSON/CI stay English. `--accent` applies.
- Without `--out`, no report HTML is written. `--logo` and `--history` still
  require `--out` and exit 2.
- Write order: **report → PDF → email → history → `--ci-out` → index →
  manifest → stdout**. A PDF render or write failure exits 1, names the PDF
  path, keeps the report and skips the email/history/`--ci-out`/index/manifest/stdout;
  no partial PDF remains. A missing engine exits 1 with the install command.
- `PDF written to <path>` is printed only when stdout is free, like the report and
  email lines. JSON/CI stdout stays byte-identical; `--json --ci-out` also
  suppresses the PDF line.
- The PDF path is validated like an output: no collision with an input, the
  logo, `--out`, `--ci-out`, `--history`, `--email`, `--manifest` or `--index`,
  and no resolved target inside an input directory; a collision exits 2.
- The email with `--out` names the report; without `--out` it names the PDF
  because the PDF is written first.
- The engine is optional and dynamically imported; the default install and
  runtime dependency surface, report, JSON, email and CI bytes are unchanged;
  the package gains `docs/PDF.md`. See [`PDF.md`](PDF.md).

## Report locale

`--locale <tag>` localizes the HTML report, the optional email summary and the
PDF. It requires `--out`, `--pdf` or `--email`, defaults to `en`, and accepts
`en` or `de`;
`de-AT` keeps the regional tag for `<html lang>` and uses the German catalog. An
empty or unknown tag exits 2 with the supported list before anything is written;
the API throws instead. The JSON summary, CI text, exit codes, summary keys and
the default title `Tolkira report` are unchanged. Test data renders verbatim in
every locale. With only `--json` or `--ci`, `--locale` stays a usage error. See
[`I18N.md`](I18N.md).

## API

```ts
import { readFile } from 'node:fs/promises';
import {
  generateReport,
  readHistory,
  renderEmail,
  renderPdf,
  renderReport,
  summarizeReport,
  type BaselineRenderOptions,
  type BaselineSummary,
  type SummaryOptions,
} from 'tolkira';

const inputs = ['test-results/'];
const previous: BaselineSummary = JSON.parse(
  await readFile('baseline.json', 'utf8'),
);
const summary = await summarizeReport(inputs);
const compared = await summarizeReport(inputs, { baseline: previous });
const details: SummaryOptions = { title: 'Nightly', details: true };
const detailed = await summarizeReport(inputs, details);
const previousRuns = await readHistory('.history/history.json', 365);
const {
  html,
  summary: sameSummary,
  skippedAttachments,
  inputFiles,
  inputBytes,
  history,
} = await generateReport(inputs, {
  title: 'Nightly',
  locale: 'de',
  metadata: {
    'CI run': 'https://github.com/acme/tolkira/actions/runs/42',
    Commit:
      'https://github.com/acme/tolkira/commit/abcdef1234567890abcdef1234567890abcdef12',
  },
  logo: 'data:image/png;base64,...',
  accent: '#1b5e20',
  history: previousRuns,
  historyLimit: 365,
  baseline: previous,
});
const renderOptions: BaselineRenderOptions = {
  title: 'Nightly',
  locale: 'de',
  baseline: previous,
};
const htmlOnly = await renderReport(inputs, renderOptions);
const email = renderEmail(summary, {
  title: 'Nightly',
  locale: 'de',
  reportName: 'report.html',
  accent: '#1b5e20',
  now: new Date('2026-11-20T09:30:00.000Z'),
});
const pdf = await renderPdf(html, { timeoutMs: 300_000 });
```

`renderEmail(summary, options)` is synchronous and returns the same HTML the CLI
writes for the same summary, options and clock. `EmailOptions` has `title`,
`locale`, `reportName`, `accent` and `now`; there is no logo option. It writes
nothing and sends nothing. Invalid accents are ignored, an unrecognised summary
status falls back to the `Unknown` label and colour, and an invalid `now` omits
the generated date. The title, test names and report name are escaped; the report
note keeps only the basename. The CLI strips control characters from its
`Email written to` confirmation.

`renderPdf(html, options)` returns the PDF bytes for already rendered report
HTML. `PdfOptions` has only the optional `timeoutMs` (default five minutes). It
writes no file, starts no server, aborts HTTP(S) subresources and uses the same
optional Chromium engine as the CLI; a missing engine throws an install error.
The CLI and API produce equivalent PDFs for the same HTML and engine.

`skippedAttachments` is the number of Playwright path attachments skipped
on the final attempt because they resolve outside every allowed root (the input
file's folder and the working directory by default, or only the configured
attachment roots when supplied), are missing, unreadable, not a regular file or
non-local (a URL, UNC or device path). It is a plain number, additive to the
returned object; the run-level HTML count notice, up to three sanitized
attachment name/reason entries per affected scenario and the CLI stderr warning
use it. Without `--details` the summary document keeps schema version 2 and no
warning field; with `--details` it adds the count-only
`warnings.skippedAttachments` (no names or paths). An earlier-attempt probe
never changes this number.

Earlier attempts are report-only. The HTML adds a collapsed `Earlier attempts`
block for a retried scenario with up to three executed earlier starts (status,
duration, first failure message and, for a single-input Playwright report, at
most one marked image under a 10 MB budget). Without `--details`,
`ReportSummary` (schema 2), `--json`, CI text, the email summary, the history
sidecar (schema 1 or 2) and `ReportScenario` attachment counts/bytes stay
final-attempt-only; with `--details` the summary may add the aggregate
`retries` detail count and the flaky-proxy fields only, never earlier status,
message, duration or attachment evidence. Legacy JSON has no earlier data.

`SummaryOptions` extends `BaselineRenderOptions` with `details?: boolean`
(default `false`). `summarizeReport` takes `SummaryOptions`, and
`GenerateReportOptions` gains `details?: boolean` so
`generateReport(inputs, { details: true })` returns the rich report HTML with
an enriched summary while the HTML bytes stay unchanged. Neither
`renderReport` nor `CucumberHtmlStream` accepts `details`; an unknown `details`
key passed through a typed object is ignored and their HTML is unchanged.
The relationship is additive: `details: false` and an omitted flag produce the
same schema-2 bytes as before; `renderReport` keeps `BaselineRenderOptions`
(no `details`) and the stream keeps `RenderReportOptions`.

`inputFiles` and `inputBytes` are additive numbers on `GeneratedReport`: the
unique report files that formed loader groups (including validation-only files
that produced no envelopes) and their total size on disk. Inline media inside a
report file counts toward that file's bytes; Playwright path attachments are
external and are not added, so the attachment row covers their decoded payloads.
Duplicate-content files are not counted, and a `skip` decision or an empty
`.jsonl`/`.ndjson` shard skipped by a directory scan creates no group, so
`inputBytes` describes the files behind the report rather than every path on the
command line. A single resolved file above 100 MB fails the per-file guard
before it is read; the 100 MB total cap applies to the unique loaded content
after dedupe and skip and reports
`Inputs exceed 100 MB in total. Split the run into smaller inputs or reduce the attachment payload.`
The Details Run
panel shows the input row only when both values are present; a direct render
(`renderHtml`, or the internal `renderRun` over a run built without input
counts) and `CucumberHtmlStream` omit them, so their panel omits that row.
`renderRun` and the run facts it reads are internal builder details, not
package API. The same panel shows the exact final report HTML bytes and the
three largest attachments by decoded bytes. At 1 MiB and above the report row
adds one-decimal MB in parentheses after the exact bytes. These are
contributors, not a sum. The public `RenderReportOptions` is unchanged;
`renderReport` computes the values internally.

`history` is the aggregate run list the HTML was rendered with; it already
contains the current run. `generateReport` appends the current run to
`options.history` and returns the appended list; `historyLimit` bounds that list
(default 30, range 1 to 365) and is validated before the input is loaded.
`readHistory`, `appendHistory` and `writeHistory` accept the same optional limit
and default an omitted one to 30. `renderReport` and `CucumberHtmlStream` render
`options.history` exactly as given, never prune it and record nothing. Both
fields are additive.

`baseline` is the validated `BaselineSummary` projection, never a path; the CLI
is the only file reader. `generateReport`, `renderReport` and `summarizeReport`
accept it and build the comparison once. The exported `BaselineRenderOptions`
extends `RenderReportOptions` with that field. The internal render entries
(`renderRun` and the `renderHtml` wrapper) and `CucumberHtmlStream` keep their
current-run options: they accept the public render options, an unknown
`baseline` key is ignored, and the stream keeps its same-input-same-HTML
contract. Read a baseline with your own
file handling and validate it before passing the projection; the exported type
carries `schemaVersion`, the overall status and the scenario
identity/status/execution fields. The report and summary embed baseline
feature/scenario names and URIs, never the baseline path.

`BaselineRenderOptions` also carries the optional `attachmentRoots?: string[]`
field for Playwright path attachments. It is accepted by `generateReport`,
`renderReport` and `summarizeReport` before `resolveInputFiles`, so an invalid
value rejects naming `attachmentRoots` (with emitted values one-lined) before
any input content is read; no file is written. Each entry must be a non-empty
string naming an existing directory; entries resolve through `realpath`
(relative values from the process working directory), deduplicate in
first-seen order and replace the default roots (the input file's folder and
`process.cwd()`). `[]` is valid and denies every path attachment while inline
Playwright bodies still embed; `undefined` keeps the defaults. An out-of-root,
missing, unreadable, not-regular or non-local attachment is skipped without
reading, counted in `skippedAttachments` with the existing reason/notice
vocabulary, and never fails generation; over-cap in-root attachments still fail
with the existing 50 MB/100 MB errors. The CLI equivalent is repeatable
`--attachment-root <dir>`: empty values exit 2 with
`--attachment-root requires a directory path`, other invalid values exit 2 with
`Invalid --attachment-root "<value>". Use an existing directory.` right after
option parsing and before conflict/logo checks or any input read. The option is
not on `RenderReportOptions`, so a fresh `CucumberHtmlStream` literal rejects it
(and it reads no files). Configured roots never appear in the report, summary,
manifest, history, email, CI output or capabilities; summary schema 2, manifest
schema 1, history schema 1/2 and capabilities schema 1 stay unchanged, and the
option bounds attachment reads only (not inputs, logo, baseline, history or
output paths).

The package is ESM, Node.js 22 or newer, and has no network or telemetry code.

| Option | CLI | API |
| ------ | --- | --- |
| title | `--title` sets the report heading, Markdown CI heading and email heading/suggested subject | `title` |
| metadata | `--meta key=value` (repeatable); absolute http(s) values become links in the HTML report | `metadata` object |
| logo | `--logo <file>` reads a local image; Tolkira 0.9 or newer opens it once with a bounded read, requires a regular file (`Logo is not a regular file.`) and scans the SVG prefix linearly | `logo` base64 image data URI |
| accent | `--accent #rrggbb` | `accent` hex string; invalid values are ignored |
| history | `--history <file>` reads and appends a sidecar; needs `--out`; `--details` with `--history` also needs `--json`, `--ci`, `--manifest` or `--index`. `--history-limit <n>` sets the window (default 30, range 1 to 365) and needs `--history`; entries carry optional sanitized `revision` from a detail summary | `history` array and `historyLimit`; `generateReport` appends the current run and bounds the list, `renderReport` and the stream render it as given |
| baseline | `--baseline <file>` reads a read-only schema-2 summary and compares; needs `--out`, `--pdf`, `--json`, `--ci markdown` or `--index` | `baseline: BaselineSummary` on `BaselineRenderOptions` for `generateReport`, `renderReport` and `summarizeReport`; not on `renderHtml` or the stream |
| attachment roots | `--attachment-root <dir>` (repeatable) bounds Playwright path-attachment reads to existing directories; replaces the default input-folder and cwd roots; invalid root entries or an empty `--attachment-root` value exit 2 before conflict checks; bounds attachment reads only | `attachmentRoots: string[]` on `BaselineRenderOptions` for `generateReport`, `renderReport` and `summarizeReport`; `[]` denies all path attachments; validated before input resolution; not on `RenderReportOptions` or `CucumberHtmlStream` |
| static | `--static` renders the script-free all-expanded form; needs `--out` or `--pdf` | `static: true` |
| locale | `--locale <tag>` (`en` or `de`; needs `--out`, `--pdf` or `--email`) | `locale` string; default `en` |
| email | `--email <file>` writes an HTML summary | `renderEmail(summary, options)` |
| pdf | `--pdf <file>` prints the report with optional Playwright Chromium; `--pdf-timeout <ms>` (needs `--pdf`) overrides the deadline | `renderPdf(html, { timeoutMs })` |
| capabilities | `--capabilities` prints the schema-1 machine document and exits; it takes no input and no other option | not applicable |
| manifest | `--manifest <file>` writes a schema-1 run manifest; alone it satisfies the at-least-one-output rule | not applicable; the CLI owns the run |
| details | `--details` adds optional detail fields to the schema-2 summary, source locations to GitHub/generic annotations and `Warnings:`/`Retries:` lines to Markdown CI; needs `--json`, `--ci`, `--manifest` or `--index`; manifest failure rows add optional `line`/`column` | `details: true` on `SummaryOptions` for `summarizeReport` and `GenerateReportOptions` for `generateReport`; not on `renderReport`, `renderHtml`, `RenderReportOptions` or `CucumberHtmlStream`; no HTML change |
| fail-on | `--fail-on <statuses>` writes all non-manifest outputs and machine stdout unchanged, adds only the optional manifest `gate`, and exits 3 on a match, else 0; invalid values exit 2 before reads/writes; not an output surface | not applicable; the CLI evaluates the summary |
| size warning | `--max-size <mb>` (default 10) warns after rendering with the report HTML, report-file and decoded attachment sizes in MB; an advisory early input warning appears before parsing when the resolved inputs total at least 50 MiB | not applicable; the API returns HTML |
| CI output | `--ci github\|azure\|generic\|markdown`, `--ci-out <file>` | not applicable; format the summary yourself |

The CLI validates logo bytes and rejects unsupported types, a size over 2 MB,
post-open growth and non-regular targets; Tolkira 0.9 or newer reads through one
opened handle, rejects directories, FIFOs, devices and non-regular symlink
targets with `Logo is not a regular file.` (on POSIX, a socket fails closed at
open with the OS error), and scans the SVG prefix linearly. The API only
accepts a `data:image/...;base64,...` logo; anything else is omitted.

## Messages stream

`CucumberHtmlStream` is a shape-compatible Node `Transform` for callers that
already hold Cucumber Messages envelopes:

```ts
import { Readable } from 'node:stream';
import { CucumberHtmlStream } from 'tolkira';

const html = await new Promise<string>((resolve, reject) => {
  let output = '';
  Readable.from(envelopes)
    .pipe(new CucumberHtmlStream({ title: 'Nightly' }))
    .on('data', (chunk) => (output += chunk))
    .on('error', reject)
    .on('end', () => resolve(output));
});
```

The stream accepts `Envelope` objects in object mode, buffers the run and
renders one HTML document on flush. It takes `RenderReportOptions` (title,
metadata, logo, accent, locale, the optional history list and `static`) and
produces the same HTML for the same envelopes and options. A supplied `history`
is rendered exactly as given; only `generateReport` appends the current run. The
stream is not an incremental renderer, writes no files and emits no summary; use
`summarizeReport` or `generateReport` when you also need the stable JSON. The
whole run is held in memory, exactly like the file API.

## Run history

`--history <file>` keeps an aggregate sidecar of prior runs and renders a
`Trends` tab once the report is generated with two or more entries. It requires
`--out`; without the flag no history is read or written and the report contains
no history data or Trends tab. `--history-limit <n>` sets the window: a decimal
integer from 1 to 365, default 30, accepted only with `--history`. The same
number bounds the runs read, appended, written and rendered in Trends.

```shell
tolkira test-results/ --out report.html --history .history/history.json
tolkira test-results/ --out report.html --history .history/history.json \
  --history-limit 365
```

The sidecar is UTF-8 JSON with schema version 1 or 2:

```json
{
  "schemaVersion": 1,
  "runs": [
    {
      "id": "0a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f9",
      "recordedAt": "2026-11-19T06:00:00.000Z",
      "title": "Nightly",
      "status": "failed",
      "counts": {
        "features": 3,
        "scenarios": {
          "total": 10,
          "passed": 6,
          "failed": 2,
          "skipped": 1,
          "pending": 1,
          "undefined": 0,
          "ambiguous": 0,
          "unknown": 0
        },
        "steps": {
          "total": 42,
          "passed": 34,
          "failed": 3,
          "skipped": 2,
          "pending": 1,
          "undefined": 1,
          "ambiguous": 1,
          "unknown": 0
        }
      },
      "durationMs": 12345.678,
      "attachments": { "total": 2, "bytes": 4096 },
      "flaky": 2,
      "revision": "abcdef1234567890abcdef1234567890abcdef12"
    }
  ]
}
```

Contract:

- `schemaVersion` is `1` or `2`. Both are accepted on read; the two versions
  store the same run fields, and version 2 only marks a file that may hold more
  than 30 runs. A wrong version is rejected; unknown fields inside a supported
  version are ignored and the reader copies only the documented fields.
  `HISTORY_SCHEMA_VERSION` is the default write version (`1`);
  `HISTORY_SCHEMA_VERSION_MAX` is the highest accepted version (`2`).
- The writer writes version 1 for a default run on a version-1 file and version
  2 when the limit is above 30 or the read file already used version 2. A
  version-2 file is never downgraded, so a later default run keeps it at 2.
  `writeHistory` reads the target once through the same bounded, regular-file
  and 1 MiB checks as `readHistory` at every limit, both to preserve that schema
  and to reject a malformed, oversized or unreadable target instead of
  overwriting it with version 1. It validates an existing target with the
  reader's full document and run rules: a supported schema with a malformed
  `runs` value or entry is rejected with the existing
  `Cannot write history file <file>: ...` prefix and the target stays
  byte-identical, while a missing target is written and a valid target is
  appended with its schema kept. A 0.5 reader rejects version 2 with
  `unsupported schema version "2"`, exits 1 and leaves the file untouched; a
  default run on a version-1 file keeps that rollback path open, while a run
  above 30 or on a version-2 file does not. The 0.5.0 and 0.5.1 packages share
  the reader.
- `readHistory` and the schema peek behind `writeHistory` strip exactly one
  leading UTF-8 BOM (U+FEFF) from the bounded sidecar text before `JSON.parse`,
  and a read never rewrites the file. A BOM-only file and a BOM followed by
  invalid JSON keep the existing `not valid JSON` error; two leading BOMs leave
  one and still fail that way. The writer emits no BOM, so its next successful
  write replaces a BOM-prefixed file with BOM-free bytes and keeps every run the
  append would keep.
- `id` is the SHA-256 of the aggregates and the resolved title, excluding
  `recordedAt`. When the last entry has the same id, the new run is not
  appended and the old `recordedAt` stays.
- `recordedAt` accepts an ISO 8601-shaped timestamp with a zone (`Z` or
  `±HH:MM`), optional seconds and optional fraction digits
  (`YYYY-MM-DDTHH:mm[:ss[.fraction]]`), and a finite `Date.parse`. Calendar-day
  validity follows `Date.parse`, not a calendar check: a nonexistent day such
  as `2026-02-30` is accepted; `Date.parse` rolls it forward, while the stored
  string is never normalised. The pattern allows an offset up to `+23:59` and
  rejects `+25:00` or an offset without a colon. The tests pin 1, 3 and 9
  fraction digits. The original string is kept on read and on write; a
  `+02:00` value is not rewritten to `Z`. A zone-less value such as
  `2026-11-19T08:00:00` and free text such as `yesterday` fail with the existing
  `runs[i].recordedAt must be an ISO timestamp` error. The CLI's newly recorded
  run keeps the `YYYY-MM-DDTHH:mm:ss.sssZ` writer form.
- `flaky` is optional and new entries always carry it: the number of executed,
  non-skipped scenarios tagged `@flaky` (any final status) or whose final status
  is passed after at least one retry (`attempt > 0`). It is a flagged share
  input, not a flake probability. Old entries without the key stay absent on
  read and on append and show `—` for both flaky cells; a present value must be
  a whole number from 0 to the attempted scenarios (`scenarios.total -
  scenarios.skipped`), and a negative, fractional or above-attempted value
  rejects the file. The key is part of the aggregate id, so the first
  same-count run after an upgrade is appended once; later identical runs
  dedupe. The key itself does not change the schema version: a file stays
  version 1 until a write above 30 or on an already version-2 file. Older
  readers ignore the key but drop it if they rewrite the sidecar, so write a
  shared file with 0.5 only while it is version 1.
- `revision` is optional and additive in schema versions 1 and 2 (Tolkira 0.9
  or newer): old entries without it stay valid and the history schema stays
  unchanged (1 or 2). Older readers ignore the key but drop it if they rewrite
  the sidecar, so a shared file that must keep `revision` needs 0.9 or newer.
  The shared entry builder used by `buildHistoryRun` and
  `generateReport({ details: true, history })` derives it from
  `summary.environment?.ci?.revision` when the summary is a detail summary:
  it trims surrounding whitespace and strips ANSI/OSC sequences, controls and
  bidi marks, omits the field when the sanitized result is empty (the writer
  never writes `""`), and caps it at 200 Unicode code points without splitting
  a surrogate pair (a trailing `…` may replace the last code point). The key
  is part of the aggregate `id` only when present, so default history ids and
  bytes without a revision are unchanged. `readHistory` and `writeHistory`
  validate a present value as a non-empty string of at most 200 code points
  and preserve it verbatim (sanitization applies only when the builder derives
  it); they reject a non-string, empty (`""`) or over-cap `revision` with the
  existing `Invalid history file <file>: ...` or
  `Cannot write history file <file>: ...` error path, leaving the file
  untouched; unknown fields stay ignored and old entries without the key stay
  absent on read and append.
- `--details` with `--history` requires a machine or CI surface: `--json`,
  `--ci`, `--manifest` or `--index`. `--out report.html --history
  history.json --details` alone is a usage error and exits 2 before reading
  input content or writing any file. History without HTML and scenario-level
  history remain deferred.
- The retention rule is: read n, append the current run unless it dedupes, then
  keep the newest n. A lower limit is destructive on the next successful write:
  a 31-entry file read with `--history-limit 10` returns 10, and the next write
  stores 10, so the 21 older runs are gone. Raising the limit later cannot
  restore them. A 31-entry file read with 40 keeps 31 and stores 32 after the
  append; a 40-entry file with 40 stores the newest 40 of 41. Reading with a
  smaller limit does not rewrite the file by itself.
- The sidecar is capped at 1 MiB (1,048,576 bytes). A file above the cap is
  rejected before it is read. The writer validates every stored run with the
  reader's field rules, caps a title at 200 code points and rejects an id longer
  than `HISTORY_MAX_ID` (128 UTF-16 code units; the reader still accepts longer
  ids from older files), then prunes the oldest entries until the serialized
  file is at or below the cap and always keeps the newest entry. A serialized
  result still above the cap is rejected instead of written, so the writer never
  writes a file the reader would reject. The cap is a safety bound, not the
  retention policy: a realistic 365-run file with a 200-code-point title
  measured 367,596 bytes and was not pruned on 2026-11-23. A maximal valid window
  (128-code-unit ids, 200-code-point titles, large whole counters) can exceed
  the cap and is pruned through the public API; the single-entry guard is not
  reachable through it.
- Invalid values: `0`, `366`, `1.5`, `abc`, `05` and an empty value exit 2
  with `Invalid --history-limit "<value>". Use an integer from 1 to 365.`;
  `--history-limit` without `--history` exits 2 with `--history-limit requires
  --history` before the generic usage text. Nothing is written on a rejected
  run. `--history` without `--out` keeps its existing exit-2 error.
- `title` is the resolved report title (`Tolkira report` when `--title` is
  absent), capped at 200 code points including a trailing `…`; a longer title is
  truncated before it is hashed or written. `durationMs` is the summary
  duration, not wall-clock time.
- Only aggregates are stored: no scenario names, step text, paths, tags or
  attachment content. The report embeds the prior-run aggregates it was
  generated with, so anyone who receives the HTML can read the pass-rate and
  flaky-share history. Use one sidecar per suite and variant; mixing runs makes
  the trend meaningless.
- A missing file starts empty. Invalid JSON, a wrong schema version, an
  oversized file, a malformed entry or a write failure exits 1 and names the
  file. A bad file is never overwritten. The HTML is written first; a failed
  history write leaves it in place, leaves no partial sidecar and skips the
  later outputs including the index and manifest.
- `--history` follows the output-path rules: it must not name an input, the
  logo, `--out`, `--pdf`, `--ci-out`, `--email`, `--manifest`, `--index` or a
  resolved target inside an input directory, even when the history file does
  not exist yet. `--baseline` is part of that list.
- The CLI is the only automatic writer: it resolves inputs once and drives the
  internal `generateReportFromResolved` (report) and
  `summarizeRunFromResolved` (summary plus the skipped-attachment count) entry
  points. The public API stays
  path-based: `generateReport` resolves the paths and appends the current run
  itself. API callers write
  through `writeHistory`; `renderReport` and `CucumberHtmlStream` render a given
  list and record nothing. The writer reads, appends and writes atomically with a
  rename; that prevents a corrupt file, not lost updates from two concurrent
  processes. Run one generation per sidecar at a time.
- The window applies to the CLI and `generateReport` path: the CLI passes one
  limit to `readHistory`, `generateReport` and `writeHistory`, and
  `generateReport` passes it to `appendHistory`. `renderReport` and
  `CucumberHtmlStream` accept the list they are given and never prune it.
- The writer prunes only to the 1 MiB cap. A realistic 365-run sidecar stays
  below it (297,151 bytes with a short title, 367,596 bytes with a
  200-code-point title, measured 2026-11-23 with `scripts/history-window.mjs`), so
  the window usually decides retention. A maximal valid window can hit the cap;
  the writer then drops the oldest runs and keeps the newest.

The package exports `HistoryRun`, `HISTORY_SCHEMA_VERSION`,
`HISTORY_SCHEMA_VERSION_MAX`, `HISTORY_LIMIT`, `HISTORY_LIMIT_MAX`,
`HISTORY_MAX_BYTES`, `HISTORY_MAX_ID`, `HISTORY_MAX_TITLE`, `buildHistoryRun`,
`appendHistory`, `readHistory` and `writeHistory` for programmatic use.

## Static report

`--static` (API `static: true`) renders one script-free, all-expanded form of
the report. It needs `--out` or `--pdf`; a `--static` run with only `--json`,
`--ci`, `--email`, `--manifest` or `--index` exits 2 and writes nothing. Without a Trends section the
default report gains no static or Trends markup and remains the opt-in-free
form; a default report with two or more history runs gains the Trends shell CSS.
Every default report also carries the 170 B measured scroll-offset script.

The static document contains no `<script>` (including the conditional baseline
filter script), no client-message JSON block and no print script. Its CSP is `script-src 'none'` with `connect-src 'none'` and no
allowed source; `default-src 'none'`, `img-src data: blob:`, `media-src data:
blob:`, inline styles and `font-src data:` stay as in the default report. Every
`<details>` carries `open` (features, scenarios, hook groups, earlier attempts,
text attachments, the triage rest list). Report, Details and Trends are stacked
visible sections; Trends appears only with two or more history runs.

The tab bar, tab roles, lightbox dialog and image lightbox buttons, the
copy-failure and log-copy buttons and the search/status/tag toolbar are removed,
not left inert. Images render inline in the open detail body. The `report-view`,
`analysis-view` and `trends-view` IDs stay, so the print page-break rule still
puts each present view on a new page. Both report forms render exactly one
`<main>` that wraps Report, Details and (when present) Trends; it starts before
`#report-view` and closes after the last present panel. The site header is the
only banner and each view's run header sits inside main. The panels keep the
`tabPanel` class, `role="tabpanel"`, `aria-labelledby`, `tabindex` and `hidden`
in the default form and the class and IDs without tab roles or tab attributes in
the static form.

Print/PDF follow the existing print CSS: every present section and open detail
prints, with no tab bar. A bookmarked `?query=`, `?hide=`, `?tag=` or
baseline-only `?change=` URL shows the full static report because no script
restores the filter; the static report also omits the baseline change filter
control. The mode does not repair CSS or `data:` images blocked by a host CSP
and does not restore scripts; for Jenkins, see
[`CI.md`](CI.md#jenkins-html-publisher). `--static --baseline` keeps the
comparison panel server-rendered and visible without JavaScript while omitting
the change filter control.

## Summary schema, version 2

```json
{
  "schemaVersion": 2,
  "status": "failed",
  "durationMs": 12.4,
  "counts": {
    "features": 1,
    "scenarios": {
      "total": 2,
      "passed": 1,
      "failed": 1,
      "skipped": 0,
      "pending": 0,
      "undefined": 0,
      "ambiguous": 0,
      "unknown": 0
    },
    "steps": {
      "total": 2,
      "passed": 1,
      "failed": 1,
      "skipped": 0,
      "pending": 0,
      "undefined": 0,
      "ambiguous": 0,
      "unknown": 0
    }
  },
  "attachments": {
    "total": 1,
    "bytes": 68
  },
  "scenarios": [
    {
      "name": "Failing scenario",
      "uri": "features/screenshot.feature",
      "feature": "Screenshot attachment",
      "status": "failed",
      "executed": true,
      "durationMs": 10,
      "attempt": 0,
      "tags": ["@failing"],
      "attachments": 0,
      "steps": [
        {
          "keyword": "Then",
          "text": "the assertion fails",
          "status": "failed",
          "durationMs": 10,
          "message": "Expected 1 to equal 2"
        }
      ]
    }
  ]
}
```

This example is abridged: it shows only the failing scenario, not the passing
one that carries the screenshot. The totals reflect the whole input.

With `--baseline`, the summary adds a `baseline` block between `attachments` and
`scenarios` and a `change` field to classified scenario rows. This example is
abridged; the schema version stays 2:

```json
{
  "schemaVersion": 2,
  "baseline": {
    "status": "failed",
    "counts": {
      "newFailures": 2,
      "fixed": 1,
      "stillFailing": 3,
      "other": 1,
      "notInThisRun": 1,
      "added": 4,
      "ambiguous": 0
    },
    "newFailures": [
      {
        "feature": "Checkout",
        "name": "pays by card",
        "uri": "features/checkout.feature",
        "status": "failed",
        "executed": true,
        "example": "#1.2"
      },
      {
        "feature": "Checkout",
        "name": "refunds",
        "uri": "features/checkout.feature",
        "status": "failed",
        "executed": true
      }
    ],
    "fixed": [
      {
        "feature": "Checkout",
        "name": "pays by cash",
        "uri": "features/checkout.feature",
        "status": "passed",
        "executed": true
      }
    ],
    "notInThisRun": [
      {
        "feature": "Checkout",
        "name": "uses a coupon",
        "uri": "features/checkout.feature",
        "status": "passed",
        "executed": true
      }
    ]
  },
  "scenarios": [
    {
      "name": "refunds",
      "uri": "features/checkout.feature",
      "feature": "Checkout",
      "status": "failed",
      "executed": true,
      "change": "new-failure",
      "durationMs": 4,
      "attempt": 0,
      "tags": [],
      "attachments": 0,
      "steps": []
    }
  ]
}
```

Without `--baseline` there is no `baseline` or `change` key; the Markdown CI
text stays byte-identical, the HTML changes only by the 170 B measured
scroll-offset script, and the only unconditional summary delta is the outline
`example` field described below.

Undefined and ambiguous Messages steps add optional diagnostic fields:

```json
{
  "keyword": "Given",
  "text": "a list of 8 things",
  "status": "undefined",
  "durationMs": 0,
  "suggestions": [
    {
      "language": "typescript",
      "code": "Given(\"a list of {int} things\", (int: number) => {\n  return \"pending\"\n})"
    },
    {
      "language": "typescript",
      "code": "Given(\"a list of {float} things\", (float: number) => {\n  return \"pending\"\n})"
    }
  ]
}
```

```json
{
  "keyword": "Given",
  "text": "a step with multiple definitions",
  "status": "ambiguous",
  "durationMs": 0,
  "definitions": [
    {
      "pattern": "^a (.*?) with (.*?)$",
      "source": "samples/ambiguous/ambiguous.ts:3"
    },
    {
      "pattern": "^a step with (.*?)$",
      "source": "samples/ambiguous/ambiguous.ts:7"
    }
  ]
}
```

Field contract:

- `schemaVersion` is `2`. A breaking change increments it.
- `status` is one of `passed`, `failed`, `skipped`, `pending`, `undefined`,
  `ambiguous`, `unknown`.
- `status` is the worst executed scenario status, or `failed` when a test-run
  hook fails. A scenario is the worst step status, using the standard Cucumber
  severity order. When nothing executed, the run status is `unknown` unless a
  test-run hook failed.
- `counts.features` is the number of features with at least one scenario row,
  executed or unexecuted, matching the HTML feature list. A document whose
  pickles never started contributes no row and is not counted. Messages pickles
  without a Gherkin feature document (featureless Messages) form one
  deterministic synthetic feature per source (raw pickle URI, else one shared
  fallback key when the URI is missing or empty), named by `displayUri(uri)` or
  `Feature` when the display URI is empty; `counts.features` includes each
  synthetic feature and `scenarios[].feature` uses the same fallback, so HTML
  and JSON agree. A real feature with a missing, empty or whitespace-only name
  uses that same fallback in the model feature heading, summary, HTML detail
  meta and baseline identity; a named real feature keeps its name. A synthetic
  feature has keyword `Feature` with empty tags, backgrounds and description,
  appends after real features in model order and first-appearance order, and
  the HTML Report view then applies its existing exception-first order; it
  never duplicates a real feature for the same URI (the first feature document
  wins for a duplicate URI; a duplicate scenario AST id uses the last
  definition); a real feature's missing, empty or whitespace-only name resolves
  its fallback URI from that feature document so mixed-URI pickles agree. This fallback is populated from Tolkira 0.9.0;
  ordinary named real-feature inputs keep their bytes. Old 0.8 baselines with
  `feature: ""` for featureless rows, or with `feature: ""` or whitespace for a
  real feature whose name was missing, empty or whitespace-only, are different
  identities and need re-baselining with 0.9.0 (no automatic migration).
- `scenarios[].uri` is the display URI and `scenarios[].feature` is the feature
  name. For a featureless Messages scenario or a real feature with a missing,
  empty or whitespace-only name, `feature` is the shared `displayUri(uri)` or
  `Feature` fallback, matches the HTML feature heading and detail meta, and is
  never `""` (0.9.0 or newer). `scenarios[].name` stays the raw pickle name,
  including `""`; the HTML report shows a localized `(unnamed)` fallback for an
  empty or whitespace-only name.
- `counts.scenarios` counts executed scenarios only, so `total` can be smaller
  than `scenarios.length`. `counts.scenarios` and `counts.steps` always contain
  every status key, even when the value is `0`. `total` is the sum. The HTML
  pass rate and feature pass text use attempted (non-skipped) scenarios, while
  counts, pills and bars include skipped results.
- `scenarios[].executed` is `true` when the selected test case reported at
  least one raw step result, including a hook result. Adapters represent a
  reported skip without steps as a synthetic skipped step, so the summary
  reports it as executed. An unexecuted scenario keeps `status: "unknown"` and
  `executed: false`; it is not counted in `counts.scenarios`. A pickle that
  never started has no entry at all.
- With a baseline, `scenarios[].change` is `new-failure`, `fixed`,
  `still-failing` or `added`, placed after `executed`. Unchanged, no-claim,
  unexecuted and ambiguous rows have no `change`. No scenario row carries an
  `id` or `pickleId`.
- `baseline.status` is the earlier run's overall status. `baseline.counts` has
  all seven keys: `newFailures`, `fixed`, `stillFailing`, `other`,
  `notInThisRun`, `added` and `ambiguous`. Every baseline row outside an
  ambiguous group falls into exactly one of new failure, fixed, still failing,
  `other` or not in this run; `added` counts current rows and `ambiguous` counts
  base-key groups. An unmatched current failing row also counts as a new
  failure, so `newFailures` can exceed the matched baseline rows.
- The `baseline` block key order is `status`, `counts`, `newFailures`, `fixed`,
  `notInThisRun`. `baseline.newFailures` and `baseline.fixed` are each capped at
  50 current-row entries while their counts stay complete; both use the same
  sort order as `notInThisRun`. `newFailures[].status` is the current failing
  status (`failed`, `undefined` or `ambiguous`), `fixed[].status` is `passed`,
  and both entries carry `executed: true` plus optional `example`. Schema
  version stays 2; old baseline summaries without these arrays remain valid and
  the reader ignores nested arrays in new baseline documents.
- `baseline.notInThisRun` is capped at 50 entries while `counts.notInThisRun`
  stays complete. It is sorted by feature, then name, then the example
  coordinate (numeric; rows without `example` last), then URI; every text
  comparison uses the same fixed UTF-16 code-unit order, not the host locale.
  Each `newFailures`, `fixed` and `notInThisRun` entry has `feature`, `name`,
  `uri` (display), `status`, `executed` and optional `example`. Baseline URIs
  pass the same display-URI rule as current rows and are never links or file
  paths.
- `durationMs` is a number of milliseconds and sums the final attempt per
  scenario plus test-run hooks. It is not wall-clock time.
  `steps[].durationMs` is rounded to three decimals.
- `scenarios` is sorted by `uri`, then `name`, in fixed UTF-16 code-unit order,
  so output is stable across runs and independent of the host locale or ICU
  collation. The visible order for non-ASCII names can differ from earlier
  releases.
- `scenarios[].name` is the Cucumber pickle name. Examples of one scenario
  outline can share the same name. A Messages outline row carries `example` as
  `#<examples>.<example>` with 1-based numbers, matching the HTML label and
  placed after `attempt`. A plain, legacy JSON or JUnit row has no `example`
  key. The HTML report also shows the examples block name on the examples
  heading and in triage and copy-failure text; the summary does not expose that
  name.
- `scenarios[].tags` is the inherited pickle tag set, including feature, rule,
  scenario and examples tags. The HTML report uses the same set for its tag
  filter and search. Feature and rule tags render once at their section;
  scenario tags render on the scenario row or, for an outline, on the outline
  heading, and examples tags on the examples heading. Example rows repeat
  neither scenario nor examples tags. Without `--details` the summary does not
  expose rules, backgrounds or the own/inherited distinction; with `--details`
  each scenario may add `rule` and `backgrounds` as described below. A scenario
  whose pickle tag set (own or inherited) includes `@flaky` (lowercase, exact
  match) gets a report-only (HTML/PDF) badge, and when at least one exists the
  run metadata gets a separate count such as `1 tagged @flaky`, distinct from
  the status counts. Feature, rule and outline-level `@flaky` tags badge every
  affected row, including every outline example, so the count can exceed the
  number of visible tag labels; a failed or unexecuted tagged scenario also
  counts. The count is not a computed flake rate or detection, and without
  `--details` neither badge nor count appears in the summary, CI or email or
  changes a status. With `--details` the summary adds the documented run-level
  `flaky` and per-scenario `flaky: true` proxy using the same tag-or-passed-
  after-retry rule as history. The history sidecar's optional `flaky` count is
  a separate per-run field; see Run history.
- `attempt` is the latest started Cucumber attempt for that scenario, even when
  that attempt reported no result. An earlier retried attempt is ignored. Two
  starts with the same attempt number and timestamp resolve to the later
  envelope in input order, which supplies the status, timestamps, attachments
  and summary row. For a Playwright JSON input `attempt` is the Playwright retry
  index of the final result; earlier attempts are not exposed as scenario rows.
  A Messages `testCaseStarted.attempt` is optional; when present it must be a
  non-negative safe integer, otherwise the input fails with the existing line
  error naming the file, line and `testCaseStarted.attempt`. An absent attempt
  is 0 in the model and the summary, and `--json` never contains `null` for it.
- `attachments.bytes` is the decoded size, not the base64 length.
- `steps[].message` is present only when the step result has a message. For
  hooks, `keyword` is `"Hook"`, `text` is the hook type and `name` is present
  when Cucumber provides one. Summary step counts include hook entries; the
  HTML report counts steps and hooks separately. A failed test-run hook makes
  the overall summary `status` failed.
- `steps[].suggestions` is present only for an undefined Messages step with
  `suggestion` envelopes. Each entry has an optional `language` and the `code`
  to implement. `steps[].definitions` is present only for an ambiguous Messages
  step with `stepDefinition` envelopes. Each entry has the `pattern` and an
  optional `source` in `uri:line` form with absolute paths reduced to a
  relative form. Both fields are additive, so `schemaVersion` stays 2;
  a passed step never carries them.
- Attachment file names are not part of the summary. `scenarios[].attachments`
  is a count and is 0 for an unexecuted scenario; open the HTML report to see
  the image or file. The count is the rendered set: attachments with no
  `testStepId`, plus attachments on a pickle or hook step that has a result. An
  attachment on a resultless step, on a test step absent from the case or on a
  run-hook start missing from the stream is not counted. `attachments.total` is
  the union of the rendered scenario sets, attachments on present run-hook
  starts and run-level attachments, so it matches `model.counts.attachments`
  and the Details count. Unnamed attachments use a deterministic
  `attachment.<ext>` fallback in HTML; unknown media types normalise to
  `application/octet-stream` and `attachment.bin`.
- CI metadata from Messages `meta.ci` renders in the HTML report (and the
  print/PDF derived from it). It appears in the report header and Details; no
  CI field appears in the default summary and `schemaVersion` stays 2. With
  `--details` the summary may add the sanitized `environment.ci` subset
  described in Extended details (no `remote`, `buildNumber` or unsafe URL).
  When `ci.name` is missing, the http(s) `ci.url` is the link text. In a mixed
  input the first raw non-empty CI block wins: any non-empty raw field counts,
  including `buildNumber` or a value that later sanitizes away. The block is
  frozen before safety filtering, an empty safe subset emits no `ci` object,
  later blocks do not replace it, and meta synthesized by the legacy adapter
  cannot erase it. Legacy JSON and JUnit never invent CI metadata; use the
  `metadata` option for a legacy path.
- Custom metadata values follow the same safe-URL rule: an absolute `http` or
  `https` value renders as a link in the Report header and Details, with the
  normalized URL as `href` and the value trimmed and stripped of the report's
  bidi-control set (U+061C, U+200E, U+200F, U+202A–202E, U+2066–2069) as the
  label. Other schemes,
  scheme-less hosts, malformed URLs, plain text and values with an internal tab,
  line feed or carriage return stay escaped text. Pass the full URL (for example
  under `CI run` or `Commit`), not a raw SHA. The summary keeps no metadata
  field; this link appears only in the HTML report (and the print/PDF derived
  from it), while the JSON summary, CI text and email stay unchanged.

## Extended details (`--details`)

`--details` is opt-in and enriches the schema-2 summary, adds source locations
to GitHub and generic CI annotations, and adds `Warnings:`/`Retries:` lines to
Markdown CI. It requires a machine/CI surface (`--json`, `--ci`, `--manifest`
or `--index`);
using it with only `--out`, `--pdf`, `--email`, `--out --history` or no surface
exits 2 before reading input content or writing files. Without the flag, the
summary key order, schema version and bytes stay unchanged and CI adds no
source properties or detail lines; the 0.9 aligned labels (`Test time`,
`scenarios with results`) apply in every CI mode. The schema stays 2 (there is
no schema 3). `SummaryOptions` adds `details?: boolean`
(default `false`) for `summarizeReport`, and `GenerateReportOptions` accepts it
for `generateReport`; `renderReport` and `CucumberHtmlStream` do not accept
`details`, and HTML bytes are unchanged when it is used. The package also
exports the `SummaryEnvironment` and `SummaryCi` types used by `ReportSummary`.

Top-level keys insert `warnings`, `environment`, `startedAt`, `finishedAt` and
`flaky` after `attachments` and before `baseline`/`scenarios`. Optional keys
are omitted when absent; `warnings` and `flaky` are always present under
`--details` (0 is allowed). Scenario optional fields are inserted after
`example` and before `tags` in this fixed order: `line`, `column`, `rule`,
`backgrounds`, `retries`, `flaky`.

```json
{
  "schemaVersion": 2,
  "status": "failed",
  "durationMs": 12.4,
  "counts": { "...": "unchanged" },
  "attachments": { "total": 1, "bytes": 68 },
  "warnings": { "skippedAttachments": 1 },
  "environment": {
    "producer": "cucumber-js 11.2.0",
    "runtime": "node.js 22.0.0",
    "os": "linux 6.8",
    "cpu": "x64",
    "protocol": "27.0.2",
    "ci": {
      "name": "GitHub Actions",
      "url": "https://github.com/acme/tolkira/actions/runs/42",
      "revision": "abcdef1234567890abcdef1234567890abcdef12",
      "branch": "main",
      "tag": "v1.2.3"
    }
  },
  "startedAt": "2026-11-20T09:30:00.000Z",
  "finishedAt": "2026-11-20T09:30:12.400Z",
  "flaky": 1,
  "scenarios": [
    {
      "name": "pays by card",
      "uri": "features/checkout.feature",
      "feature": "Checkout",
      "status": "failed",
      "executed": true,
      "durationMs": 4,
      "attempt": 0,
      "line": 6,
      "column": 3,
      "rule": "Card rules",
      "backgrounds": ["Checkout background"],
      "retries": 1,
      "flaky": true,
      "tags": ["@smoke", "@flaky"],
      "attachments": 0,
      "steps": []
    }
  ]
}
```

- `warnings.skippedAttachments` is the run's full final-attempt skipped path
  attachment count and equals the manifest count and
  `GeneratedReport.skippedAttachments`; it never contains names, paths, roots
  or reasons. Summary-only runs add no stderr warning.
- `environment` comes from the report model's producer/runtime/OS/CPU/protocol
  and the first raw non-empty `meta.ci` block, in the key order `producer`,
  `runtime`, `os`, `cpu`, `protocol`, `ci`; the empty environment is omitted.
  `producer` is the implementation name/version, for example
  `Playwright <config.version>` from the Playwright adapter. Strings are
  trimmed and stripped of ANSI/OSC/control/bidi characters; CR/LF, tabs and
  U+2028/U+2029 collapse to spaces. Path-like metadata, including absolute or
  prefixed paths, drive/UNC roots, relative or embedded home/user segments and
  percent-encoded separators (`%2F`/`%5C`), is de-homed through the display-URI
  rule and omitted when any path-like segment remains. `ci` keeps only present
  safe fields in the order `name`, `url`, `revision`, `branch`, `tag`; `url`
  requires an absolute `http:` or `https:` URL without username or password,
  returns its normalized `href`, and is omitted when the raw value contains
  controls or invalid line breaks. `remote` and `buildNumber` are never
  exposed. The first raw non-empty CI block (any non-empty raw field counts,
  including `buildNumber`) is frozen before safety filtering: its projected
  safe subset may be empty, in which case no `ci` object is emitted and later
  blocks do not replace it. Legacy JSON and JUnit never invent CI metadata.
- `startedAt` and `finishedAt` are ISO strings from valid non-zero input
  timestamps only; absent or zero timestamps are omitted, never shown as 1970
  and never read from the generation clock. Repeating the same run produces
  byte-identical JSON.
- `flaky` is the run-level count of executed, non-skipped scenarios tagged
  `@flaky` or passed with `attempt > 0`, matching the history proxy; it is not a
  flake rate.
- `line` and `column` are positive safe integers from the producer's
  pickle/scenario location (column only when a line exists); missing, zero,
  fractional or non-numeric values are omitted and no line is invented. Legacy
  JSON exposes `line` only; JUnit exposes neither. `uri` stays the existing
  display URI; relative URIs also pass single-line sanitization
  (ANSI/OSC/bidi/controls and line characters removed or collapsed) while
  ordinary relative URIs stay byte-identical, and no raw absolute path or user
  name is added.
- `rule` is the non-empty Rule name when the scenario is under a Rule, after
  single-line sanitisation (ANSI/OSC/bidi/controls and line breaks removed or
  collapsed) and capped at 200 code points without splitting a surrogate pair.
  Labels that sanitise to empty are omitted. `backgrounds` lists real
  feature-then-rule background labels (their name, or the description when
  unnamed) in the same sanitised, 200-code-point form, omitting synthetic legacy
  backgrounds and empty structures; at most 20 labels are emitted per scenario
  and the array is omitted when empty.
- `retries` is the positive count of earlier executed starts for the selected
  pickle (same as the report model's earlier-attempt count); it is omitted at
  0. No earlier status, message, duration or attachment is exposed.
- `flaky: true` marks a scenario matching the run-level proxy and is omitted
  otherwise; `false` never appears. `scenario.flaky` and run `flaky` follow the
  same rule as `buildHistoryRun`.
- With `--details`, manifest failure rows may add optional positive safe `line`
  and `column` after `uri`; manifest schema stays 1 and default manifest bytes
  are unchanged. Email stays location-free and older schema-2 baseline readers
  ignore all additive fields without changing comparison identity or output.

## Migrating to schema version 2

Version 2 adds `executed` to every scenario and changes scenario counts to
cover executed scenarios only:

- `counts.scenarios.total` can be smaller than `scenarios.length`; use the
  counts for aggregate decisions.
- An unexecuted scenario has `status: "unknown"` and `executed: false`. That
  `unknown` is not a failure signal.
- Filter on `executed` (or use `counts.scenarios`) before treating a
  scenario's `status` as an outcome. A legacy Cucumber JSON scenario with no
  steps and no hooks is now unexecuted, so its scenario total drops by one
  compared with version 1.
- Never-started pickles remain absent from `scenarios` and the counts.

The summary does not expose absolute input paths. For Messages input, an
absolute `uri` is reduced by `displayUri`: before scheme and path analysis a
URL-specific normalizer removes literal UTF-8 BOMs and other `Cf` controls,
ANSI/OSC/bidi sequences and all `Cc`/line controls including tab, LF and CR
(rather than replacing them with spaces), trims the value and normalises
backslashes, so a whitespace, BOM, bidi, ANSI or control prefix or an embedded
control cannot hide a `file:` scheme, absolute root, drive or home segment.
Analysis then decodes and sanitizes in at most four bounded decode+sanitize passes
plus up to four gap-only cleanup rounds (at most eight decode iterations): each
pass percent-decodes valid escapes and removes ANSI/OSC escapes and
`Cc`/`Cf`/`Zl`/`Zp` controls including non-BMP `Cf` surrogate pairs as
one unit while keeping raw-start/end boundary maps. Sanitizing between passes
rebuilds the per-unit maps so a decoded control, `Cf` or ANSI sequence removed
from inside a `%XX` escape lets the newly adjacent `%XX` units decode on a
later pass within the four-pass cap. A decoded control that splits a percent
escape (`file:///%6%078ome/<user>/proj/login%25252541.feature`) triggers that
sanitize immediately so the restored `%XX` decodes within the same four-pass
cap even when a four-layer decoy follows, while nested encoded escape
introducers still batch their layers before the escape is paired. An escape
span or partial escape introducer that splits a `%HH` candidate
(`file:///%6%1B8ome/...`, `%6%1B[0m8ome/...`, `%6%1B]0;x%078ome/...`,
`%6%C2%9D8ome%07/...`, `%6%C2%9B;m8ome/...`) triggers the same immediate
sanitize and preserves the candidate hex digits: a minimal generic ESC with a
hex final byte keeps that final byte (the introducer is removed), and a C1
escape whose leading bytes would otherwise consume the candidate hex digits is
truncated to its introducer only when removing it whole would not complete a
printable token byte; complete C1 CSI/OSC and generic multi-byte escape spans
are otherwise removed wholly. A decoded `%`/`%HH` window resolves restored
bytes within the four-pass cap even with a four-layer `%25252541` decoy. At the
pass cap, a sanitize that joins or removes raw pieces into a new decodable
`%XX` runs up to four bounded gap-only cleanup rounds (tracked independently of
compact raw offsets), so `%25252541%\u001bx07%07` displays `%25252541` and
`C:/Users/<user>/proj/%25252541%\u001bx07%07login.feature` displays
`proj/%25252541login.feature`, both idempotent. Invalid `%`
escapes and invalid UTF-8 stay
raw/literal on that pass; an invalid UTF-8 sequence freezes only the invalid leading byte(s) it
consumed (`%FF` stays `%FF`; in `%C3%28` only `%C3` freezes while `%28`
can still decode, raw slices preserve `%C3%28` after literal separators and an
encoded-separator authority remainder can render `%C3(`) and resumes decoding
subsequent valid `%XX` groups, so `%2F`/`%5C`/`%40` still split and
resolve. Permanently invalid bytes or sequences (`%FF`, overlong `%E0%80%80`,
standalone continuation bytes that never gain a valid leading byte) stay
opaque and raw, while an invalid fragment can
decode on a later pass once a removed control makes its bytes adjacent valid
`%XX` units (for example
`file://alice%40localhost%2F%C3%07%A9/login.feature` displays
`é/login.feature`).

Separator insertion uses one linear precomputation of complete kept-token runs:
between true kept separators the token is built from kept, decoded and sanitized
characters only (removed escape/control spans are excluded, and raw `%XX`
text is re-evaluated after decoding rather than frozen into the token). An
escape/control span containing `/` or `\` contributes a separator only when
removing it would otherwise merge kept non-separator text; it never increments
an existing separator run (`//`, `///` and `file:/span/` are guarded while a
`file:<span>/userinfo@` authority marker is still preserved). The same complete
token logic joins `file:` and `[A-Za-z]:` tokens across removed spans and joins
an authority `localhost` host. Inside the authority token, a span that reaches
`@` before the next kept separator is dropped without inserting a separator so
userinfo stays a unit; this `@` exception applies only to authority userinfo
and not to path context. There is no fixed lookahead window or raw-slice
lookahead for separator decisions. A decoded segment is split only after its
ANSI/OSC sequences are removed, so separators inside encoded OSC/CSI payloads
cannot split mid-escape; raw display slices still preserve surviving encoded
chunks, and a separator that caused splitting renders as `/`.

Separator candidates inside a kept `%HH` escape join the token instead of
splitting it so the next bounded decode pass decodes the restored `%XX`; this
applies in the literal base pass and every decode pass. Leading and boundary
separator candidates are retained as provisional separators and re-evaluated
after all decode passes: adjacent slash-bearing removed spans preserve
separator multiplicity, a span next to a single adjacent kept separator forms
`//` (including a leading span before an empty-token separator) without
extending an existing `//`, `///` or `file:/span/` run, and a leading candidate
needed for `//` authority or a root is not suppressed unless it would precede a
`file:` or drive token or an existing separator run of two or more. A span
inside an authority-token home prefix (including trailing Windows dot/space)
joins the prefix before the `@`/`localhost` authority exception, and a
trailing-space `file:` scheme token still matches the repeated-prefix rule. A
post-home user token suppresses every contributed-separator candidate at every
length and in every state until the region's next true kept separator,
regardless of prefix length or dots, so no user suffix can leak through this
contributed-separator suppression path (the separate malformed CSI-internal
abort residual documented below is outside this path); a boundary gap
directly after the user name therefore over-drops the following segment as a
deliberate privacy-first trade-off limited to malformed gap inputs
(`file:///home/alice%1B%2F%07proj/login.feature` displays `login.feature`,
`file:///home/alice%1B%2F%07login.feature` displays an empty URI, and the same
applies to `Users`, drive, UNC and authority forms). A whole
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
de-homes) so `HP` cannot extend past the gap. A lone ESC, C1 CSI or
malformed escape prefix does not consume the first ASCII letter of a `file:` or
drive or home/`Users` token; the token-start guard matches `file:`,
`Users`, `home` and `Documents and Settings`, and a drive-token base form
`[A-Za-z]:[\\/]` whose letters, colon and separator may each be literal or
percent-encoded (`%HH`; literal, single-layer, nested, adjacent and mixed
percent chains are resolved up to the four-pass cap, including splits across
controls or removable escapes; drive separators encoded `%2F`/`%5C`), matching
per effective character in a bounded lookahead: the literal and single-`%HH`
fast path is allocation-free, while complex suffix resolution decodes a bounded
81-code-point window (at most 8 kept characters per named-token letter, capped
by the 81-code-unit raw slice, in the token-start scan) and
may allocate. Mixed literal/percent-encoded forms such as
`h%6fme`, `f%69le:`, `U%73ers`, `C%3A/` and
`D%6f%63uments%20and%20Settings` keep their first letter too; case folding is
ASCII-letter only so controls and UTF-8 characters are compared exactly.
Token-start and drive-predecessor decisions evaluate on the effective
kept/decoded stream: controls, removable escape spans and fully consumed
escapes are skipped (a consumed escape never supplies a predecessor), percent
chains resolve up to four layers including adjacent `%HH` bytes and `%HH`
splits across controls or escapes, and the retained/rejected final-byte or
drive-predecessor decision follows the same canonical kept stream as
sanitization (`a\u0007\u001b[a:/home/<user>/proj/login.feature` and
`a%07%1B[a:/home/<user>/proj/login.feature` de-home,
`x\u0007\u001b[0m%3A/home/<user>/proj/login.feature` matches
`x\u001b[0m%3A/home/<user>/proj/login.feature`,
`\u001b[0z\u001b[0m%3A/home/<user>/proj/login.feature` de-homes,
`file:///\u001b[0h\u0007%6fme/<user>/proj/login.feature` de-homes, and
`Users`/`home`/`Documents and Settings` match across control, OSC/CSI and
adjacent-percent splits). The preceding-unit fast path does not allocate on
ordinary non-percent suffixes; complex decode uses a bounded 81-code-point
window. Mixed
literal/encoded escape components are paired in one pass when an encoded
escape/terminator/separator component is present: the pre-decode trigger (`EI`)
matches encoded `%07`, `%1B`, `%2F` and `%5C`, encoded C1 forms
`%C2%9[08BCDEF]` (ST/C1 introducers), nested `%25` layers of those, literal ESC
followed by an encoded ESC continuation (`%5B`, `%5C`, `%5D`, `%5E`, `%5F`,
`%50`, `%58`; literal, mixed or adjacent percent-encoded bytes such as
`%25%35%44`, or nested `%25` layers up to four passes), and literal ESC `[` or
C1 CSI `0x9B` followed by any encoded CSI byte (`%[2-7][0-9A-F]` excluding
`%7F`, so 0x20-0x7E) before the first literal CSI final byte (`0x40`-`0x7E`) or
`%` (including an encoded final byte); the
introducer `0x9B` is excluded from the interior so starts cannot overlap
(linear scan); literal C1 `0x90`, `0x98`, `0x9B`, `0x9D`-`0x9F` or `ESC ]`
alone does not trigger pre-decode. For example
`file:///home/a%C2%9D/\u0007lice/proj/login.feature` and
`file:///home/a\u009D/%2F%07lice/proj/login.feature` display
`proj/login.feature`, and literal ESC plus encoded continuations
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
empty and its UNC form displays `server`).
The escape scanner consumes a CSI final byte only in `0x40`-`0x7E` (a C0/C1
control or ESC aborts the CSI and the next escape is scanned separately; a
non-BMP astral code point at the final position keeps its two-unit malformed
consume) and
stops before a valid `%HH` percent escape instead of consuming `%` or a hex
digit, and stops the parameter list before a colon immediately followed by `/`
or `\`, so literal, C1 and malformed CSI prefixes preserve a following encoded
scheme, drive, home, `Users` or leading-separator token (including
`a\u001b[%3A/Users/...`, `a%1B%5B%3A/Users/...` and literal/encoded
introducers before `/Users` or `/home`). The CSI final-byte retention matrix
is explicit: named-token matches (`file:`, `Users`, `home`, `Documents and
Settings`, literal, single-layer, nested, adjacent or mixed percent-encoded,
including splits across controls or removable escapes) retain a matched
letter final for bare CSI, C1 CSI, parameterized CSI and generic ESC alike only
at a real token boundary: the final is not retained when the effective
preceding stream continues an ASCII letter/token (so duplicate-letter forms such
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
no preceding effective ASCII letter exists so a token at path start still forms
(`\u001b[0C%3A/Users/...`, `\u001b[0f%69le:/...` de-home). Non-letter final
bytes, including `@`, are consumed with the escape span; a trailing `@` is not
retained unconditionally, and a removed authority span containing `@` (for
example an OSC payload or a `\u001b@`/`\u001b[0@`/`\u009b@` userinfo gap) is
tracked by the authority position bitset (`AS`) and emits a synthetic `@` so
userinfo stays a unit and its host split sees the delimiter; a synthetic
authority `@` also selects the compact literal raw base (`V.r`) so literal
authority maps stay aligned with zero-width synthetic units. Contributed
separators are zero-width in raw maps in both literal-base and
decoded views. Raw display slices exclude contributed separators (zero-width
boundaries) and all removed raw spans, including internal control spans that
contributed no separator: the literal base raw source omits synthetic layers,
relative `path` and display slices take final kept-character boundaries
excluding removed raw spans, dropped separator gaps and trimmed edge bytes
while preserving internal surviving encoded chunks; every decoded escape checks
raw contiguity, including single-byte decodes, so a decoded code point formed
from non-contiguous raw bytes stitches only kept raw chunks or falls back to the
decoded character instead of re-emitting a removed gap. Ordinary
relative URIs stay byte-identical. There is no 65,536 raw code-unit decoded
classification window: the former first 65,536 raw code units truncation is
removed, and scheme, leading-root and drive-absolute status are decided across
the full decoded and sanitized analysis text. Percent-encoded scheme characters
(`%66ile:`, `file%3A`), encoded prefix controls/whitespace/BOM, encoded leading
authority separators (`%2F%2F`, `%5C%5C`, mixed and `%20%2F%2F`), encoded drive
colons or separators (`C%3A/`, `%07C%3A/`, `%5C`) and tokens that fit, straddle
or start beyond 65,536 raw code units classify like their literal forms while
raw slices stay for display. Repeated leading `file:` prefixes (also encoded)
are consumed by a single cursor without re-cleaning or re-decoding the remaining
path; the rest is sanitized and trimmed, and a relative result cannot begin
with a scheme, drive or absolute marker. For a relative URI `analyzePath`
returns `{ absolute: false, path, parts: [] }`; `displayUri` single-line
sanitizes `path`, and ordinary relative URIs stay byte-identical.

Whenever the decoded sanitized leading prefix starts with `//` (literal UNC,
`file://`, repeated-scheme, decoded or encoded slash/backslash authorities,
including mixed and ignored-prefix forms), authority analysis runs even without
a `file:` scheme: the decoded authority is split at its first decoded `/` or
`\` into host and remainder, userinfo (`@`) is stripped only from the host
part (encoded separators directly before `@` stay part of userinfo), and the
single-decoded host is classified as empty/`localhost` (removed) or as a remote
host whose decoded text becomes the first path segment. Encoded authority forms
such as `%6cocalhost`, `%256cocalhost` and encoded userinfo (`%40`) follow the
same rule; decoded backslashes in the authority (`%5C`, `%255C`) count as path
separators before absolute checks and splitting. Authority and path segments
share the same single decoded representation and raw-start/end boundary map, so
authority-derived text is not decoded a second time. An authority whose host
separator is encoded displays that single-decoded remainder; after a literal
separator raw slice encoding is preserved. A remote authority host slice that
still contains any residual `%HH` after the four-pass cap is emitted from its
kept raw spans, so `file://x%2525252541y/a/b` displays `x%2525252541y/a/b` and
`file://ab%25252525FFcd/a/b` displays `ab%25252525FFcd/a/b`.

Each decoded segment is sanitized with the same ANSI/OSC/bidi/Cf/Cc removal
and trimmed before emptiness, dot/`..`, home, drive and `file:` checks, so a
control-only decoded segment is skipped instead of absorbing the home rule;
raw slices are kept only for display and surviving chunks preserve their
encoding. An encoded drive colon followed by a literal separator (`C%3A/...`,
`%43:/...`, `file:C%3A/...`) is drive-absolute and loses the drive token like
`C:/...`.
Analysis uses a compact manual, bounded, linear percent decoder with
typed-array raw-start/end boundary maps (`b` raw starts with
wide/provisional bits, `a` raw ends) instead of per-group unit objects, a pre-scan
that requires a syntactically valid `%XX` escape that actually decodes before
allocating the output map or pieces (so `%FF` or `%C3`-only inputs allocate no
offset map), at most four regular decode passes plus up to four gap-only
cleanup rounds (at most eight decode iterations), one shared fatal UTF-8 decoder
(BOM-preserving so sanitizer removal stays explicit) and a bounded 256-entry
short raw-URI cache: invalid `%` escapes and invalid UTF-8 stay raw/literal on
that pass, and an invalid UTF-8 sequence freezes only the invalid leading byte(s) it consumed
(`%FF` stays `%FF`; in `%C3%28` only `%C3` freezes while `%28` can still
decode, raw slices preserve `%C3%28` after literal separators and an
encoded-separator authority remainder can render `%C3(`) then resumes decoding
subsequent valid `%XX` groups, so `%2F`/`%5C`/`%40` still split and resolve.
`%2F` and `%5C` count as separators at every pass, including a leading one.
`.` and `..` (also encoded and double-encoded, and with Windows trailing
dot/space such as `. ` and `.. `) are resolved before the home rule; all-dot+space
segments such as `... ` are skipped, and a parent segment cannot cancel a home
root. A `Users`, `home` or `Documents and Settings` segment (case-insensitively,
trailing Windows dots/spaces canonicalized, for example `Users.` or `Users `)
and the next non-home segment after it are then dropped **wherever they occur**
in the absolute path, repeatedly, including a trailing home segment; adjacent
home segments (`home/home/<user>`) drop every adjacent home segment plus the
next non-home segment. Display segments are sanitized and trimmed before
joining; segments that sanitize to empty and drive-token or `file:`-prefix
segments are dropped before joining so an emitted result is not re-parsed as a
drive, scheme or absolute root and `displayUri` is idempotent:
`displayUri(displayUri(x)) === displayUri(x)`. Returning a sanitized view
rebuilds its unit maps so newly adjacent `%XX` units decode on a later pass
within the four-pass cap. Residual percent encodings after the four-pass cap
are emitted from their kept raw spans so the output stays re-parse-stable
instead of exposing a bare decodable `%XX`; at the cap up to four gap-only
cleanup rounds detect joins and removals independently of compact raw maps and
close newly decodable escapes, so
`%25252541%\u001bx07%07` and
`C:/Users/<user>/proj/%25252541%\u001bx07%07login.feature` stay idempotent;
every authority-remainder segment
still containing any syntactically valid `%HH` also uses kept raw slicing, and a
residual `%3A` colon that could complete a scheme or drive token is treated as
classification-changing and emits its kept raw span too. Display text keeps its original
encoding for surviving chunks, except separators that caused splitting are
rendered as `/`. The display URI joins the remaining segments with `/` and
never shows a drive prefix; when no segment remains it is empty instead of the
raw path. For example, `file:///C:/Users/<user>/proj/login.feature`,
`file:/home/<user>/proj/login.feature` and
`file://localhost/home/<user>/proj/login.feature` display as
`proj/login.feature`; `file://server/share/home/<user>/proj/login.feature` and
`//server/share/Users/<user>/proj/login.feature` as `share/proj/login.feature`;
`/srv/home/<user>/proj/login.feature` as `srv/proj/login.feature`; and a path
that is only a home directory (`/home/<user>`, `/mnt/c/Users/<user>`) shows an
empty display URI. Plain, encoded, double-encoded, decoded-control/segment,
encoded-prefix/scheme, nested-scheme, post-scheme-whitespace, adjacent-home,
trailing Windows dot/space, encoded-authority/backslash, invalid-UTF-8-resume,
encoded-drive, trailing-dot/space dot-segment, decoded-ANSI-separator,
complete-kept-token literal/percent-encoded ANSI/control separator handling,
decoded-control/`Cf` adjacency recovery, non-BMP control and `.`/`..`
cancellation forms are covered, together with mixed literal/percent-encoded
token starts, post-home over-drop and single-byte non-contiguous fallbacks: a
local user name does not appear in the HTML display URI, the summary `uri` or
copied failure text. `ReportModel` raw URIs
for provenance, attachment and log bodies (verbatim producer evidence, never
scrubbed; B-068) and the compatibility sidecar raw URIs stay unchanged.
`displayUri` is linear in the input length. Memory stays proportional to the
input (typed-array boundary maps and bounded structures; 4 MB long-segment and
malformed/undecodable heap, arrayBuffers/external/RSS and post-GC evidence are
recorded in `BACKLOG.md` and `tasks.md`; memory and time rows run in fresh
coverage-free child processes: each test case or `runPerfChild` call starts a
new child, paired small/large timing measurements share one child where
`__measured` warms once and reports the median of five runs, and only
single-call rows (post-home splits and memory rows) are cold; timing ratios use
a 100 ms floor under parallel/coverage load while absolute ceilings still bound
regressions, mixed-undecodable guards use a same-child same-length map-cost
control prefix without `%HH` and keep a ratio only for the overlong row
(`%FF` ratio was non-discriminating and dropped), and raised ceilings carry
inline cold-envelope and revert/mutation reasoning, so the recorded ceilings
are reproducible). Changed edge display URIs can differ
from 0.8.0, so old baselines whose repeated-row identity used such an edge
display URI no longer match and need re-baselining with 0.9.0; there is no
automatic migration. Relative URIs are single-line-sanitized (ANSI/OSC/bidi/
control and line characters removed or collapsed) and keep the existing
`/features/` marker and last-three fallback; ordinary relative and absolute
URIs stay byte-identical. A relative path that starts with a home segment is
outside the home-removal rule. Because the decoder is capped at four passes,
more than four nested encodings are not unwrapped: a five-pass encoded home
name is not recognized and the following user segment can remain visible
(`file:///%2525252568ome/<user>/proj/login.feature` displays
`<user>/proj/login.feature`; the unprefixed relative form stays unchanged),
and a five-pass encoded authority home name or userinfo separator is likewise
not recognized
(`file://%2525252568ome/<user>/proj/login.feature` displays
`<user>/proj/login.feature`;
`file://<user>%2525252540localhost/home/<user>/proj/login.feature` displays
`<user>%2525252540localhost/proj/login.feature`) because authority text is not
decoded a second time. One malformed escape residual remains: a CSI aborted
inside its parameters by a C0/C1/ESC control (for example
`file:///home/a\u001b[%1b%30m/\u0007lice/proj/login.feature`) is scanned as the
aborted CSI plus the next escape, so the following segment stays visible
(`lice/proj/login.feature`); the scanner abort contract keeps this bounded and
idempotent, and revisiting it requires a separate scanner redesign.
`LIMITATIONS.md` records these bounded residuals and `BACKLOG.md` records the
decode-cap decision; the former 65,536 raw code-unit classification window is
no longer a residual because classification covers the full decoded and
sanitized analysis.

The legacy adapter normalises a URI before the summary sees it. It shares
`analyzePath` with `displayUri`, so the prefix/control cleaning, full decoded
sanitized classification, nested-scheme stripping, single bounded decoding,
sanitized segment analysis, authority/UNC/backslash, encoded-drive and home/dot
rules apply first.
For an absolute path or file URL it applies the same analysis and `/features/`
marker, but an
absolute path without a `features` segment becomes its last segment
(`file:///home/<user>/proj/login.feature` becomes `login.feature`), and a
missing URI or a path with no remaining segment becomes
`features/legacy-N.feature` (N is the zero-based feature index). A relative URI
keeps the adapter's `./` removal and is otherwise unchanged. The examples above
therefore describe Messages input and `displayUri`; legacy output is the display
form of that normalised value. The report model keeps raw URIs for provenance
and uses the same display URI for an unnamed feature's heading. A featureless
Messages scenario uses `displayUri(uri)` or the stable `Feature` label when
that is empty for both the HTML synthetic feature row and the summary `feature`
field, and `counts.features` includes the synthetic feature; its synthetic key
is the raw pickle URI, else one shared fallback key for a missing or empty URI.
The HTML report shows a localized `(unnamed)` fallback for an empty or
whitespace-only scenario name while the summary `name` stays raw. A real
feature with a missing, empty or whitespace-only name resolves the shared
`displayUri(uri)`/`Feature` fallback from its feature document URI. Old 0.8
baselines with `feature: ""` for featureless rows, or with `feature: ""` or
whitespace for a real feature whose name was missing, empty or
whitespace-only, no longer match and need re-baselining with 0.9.0; there is no
automatic baseline migration.

## Recommended agent workflow

1. Run the tests and keep the raw Cucumber JSON or Messages.
2. Run `tolkira <inputs> --out report.html --json`; add `--email email.html`
   when a status mail or chat message is part of the job, and
   `--manifest run.json` when a later step must discover the written files.
3. Parse stdout once. Filter on `executed` (or use `counts`) and use `status`,
   counts and `scenarios[].steps[].message` for diagnosis.
4. If you need screenshots or the full Gherkin view, open `report.html`; do not
   scrape it for pass/fail data.
5. Attach or upload the HTML report as the human-facing artifact; use
   `email.html` as optional mail body, never as the only record.

## Current limits

- Remote attachments (`attachment.url`, `externalAttachment`) are rejected on
  purpose; the report must work offline. Inline the bytes.
- Description Markdown renders only in the HTML report. Remote image
  destinations are neutralised and images render as alt text, so the report
  loads no external asset. JUnit `description` attributes are a best-effort,
  non-standard mapping; they never appear in the summary.
- Tag-expression search, the tag dropdown, `?query=`/`?hide=`/`?tag=` URL state
  and the baseline-only `?change=new-failure`/`?change=fixed`/`?change=changed`
  state are HTML-only progressive enhancements. `?hide=` also accepts
  `unexecuted`, a pseudo-status for the failed-only preset that hides rows
  without an outcome; it is restored only with the preset chip state and a
  pruned value is removed from the URL. The summary schema and counts are
  unchanged. The static `--static` report removes the search, status, tag and
  baseline change filter controls and the copy/lightbox actions entirely, opens
  every row and detail, and ignores those bookmarked parameters: a
  `?query=`/`?hide=`/`?tag=`/`?change=` URL still shows the full report because
  no script restores them.
- Inputs are capped at 100 MB in total; attachments at 50 MB each and 100 MB
  total.
- Before parsing, the CLI resolves the input files once, filters previous
  outputs at the current run's `--out`/`--ci-out` paths (compared by the
  OS-resolved spelling, including a `..` after a symlink or junction) after a
  16-byte prefix check, stats the rest without reading content and writes one
  early input warning on stderr when their total is at least 50 MiB
  (52,428,800 bytes), including on `--json` and `--ci`-only runs:

  `tolkira: warning: input files total 50.0 MB, at or above the 50 MB early-warning threshold; parsing and rendering may take a while.`

  The total is MiB arithmetic shown at one decimal and labelled MB. The warning
  is advisory, names no path and changes no exit code or output byte. The same
  filtered list goes to the stat scan and the loader. The early total counts each
  resolved path once; identical content under two paths counts twice. The
  report-size warning's `input` value counts content-deduped loader bytes, so
  the two numbers can differ. Both warnings can appear in one run.
- The HTML report includes a hash-based CSP and never executes attachments.
- History is an opt-in aggregate sidecar (`--history`) with a window of 1 to 365
  runs (`--history-limit`, default 30); there is no scenario-level history,
  dashboard or server. Lowering the window drops older runs on the next write
  and they cannot be restored. Retries beyond the latest attempt
  and a trace viewer are not supported. Playwright JSON has a native adapter;
  the final attempt is the rendered one; the `@flaky` badge and run-meta tagged
  count are report-only (HTML/PDF), while the history `flaky` count is a separate
  per-run field and `--details` may add the aggregate `flaky`/`retries` summary
  fields: the summary keeps the final status and never exposes earlier
  messages, statuses or attachments. JUnit XML is a
  basic input mode; see
  [`LIMITATIONS.md`](LIMITATIONS.md). Playwright annotation descriptions are
  HTML-only; Playwright producer metadata (`Playwright <config.version>`) is
  rendered in HTML and, with `--details`, exposed as `environment.producer` in
  the JSON summary, whose schema still stays version 2.
- The baseline is explicit and file-only: there is no automatic writer,
  scenario-level history, run store or first/last-seen trend. A baseline summary
  larger than 10 MiB (10,485,760 bytes) cannot be a baseline. Use one baseline
  per suite and variant and compare the merged run for shards; a wrong baseline
  produces spurious counts, not a crash. Keep the baseline in a separate path
  from the current `--json` redirect and cache it as a CI artifact. The report
  becomes a two-run artifact (baseline + current). The render entries and
  `CucumberHtmlStream` keep their current-run options. The report panel's
  named lists, change filter and conditional CSS/script are opt-in with the
  baseline; email baseline depth stays deferred.
- `--capabilities` is input-free and read-only. The manifest is opt-in, has no
  timestamp or input path, and its artifact paths are relative to the manifest
  file; an absolute path is recorded as given only when no relative path exists,
  such as across Windows drives, and a relative path that cannot be expressed is
  a usage error before any write. It is not a second summary and carries no
  scenario rows beyond the first 10 failures.
- The email summary is opt-in and file-only. It has no sending, recipients,
  scheduling, `.eml` draft, logo, error snippets or redaction mode; the report
  basename (or the no-report note) is the only path-like content.
- PDF export is opt-in, Chromium-only and file-only. It is A4 portrait only
  (no Letter/custom paper), with no page numbers, custom header/footer, tagged
  PDF, CLI filter, forced landscape, PDF-only logo or PDF-only Trends; it needs a
  separate project-local engine and browser install. The default Chromium launch
  is not OS-sandboxed; see [`PDF.md`](PDF.md).
- Playwright path attachments are embedded only when the resolved regular file
  is inside an allowed root: by default the input file's directory and the
  process working directory; `--attachment-root`/`attachmentRoots` replace
  those defaults, and `attachmentRoots: []` denies all path attachments while
  inline base64 attachments still embed. Symlinked, missing, non-regular,
  unreadable, non-local and outside-tree paths
  are skipped and counted; inline base64 attachments are always preferred. The
  HTML names up to three sanitized attachment names and reasons per scenario and
  shows a run-level count notice; the CLI warning carries the count without
  names. The JSON summary, CI text, email and history carry no skip names;
  `--details` adds only the count-only `warnings.skippedAttachments`. Only
  final-attempt paths are counted; earlier attempts, trace zips and
  HTML-report replays are not counted. One marked earlier image from a
  single-input Playwright report may be read for the earlier-attempt block.
- Legacy Cucumber JSON outlines arrive as expanded scenarios; the original
  outline `examples` table is not reconstructed. Behave durations are seconds
  and are normalised to milliseconds; multiline doc strings and error messages
  arrive as line arrays and are joined with newlines. Behave's `error` and
  `hook_error` step-result statuses map to failed; `cleanup_error`, which Behave
  records on the scenario/feature during context cleanup, is accepted
  defensively as a failed step result.
- Without `--details`, rules and backgrounds are an HTML presentation feature:
  the version-2 summary keeps the flat scenario list and no rule/background
  keys; `scenarios[].tags` remains the inherited tag set. With `--details` a
  scenario may add the non-empty `rule` name and real feature-then-rule
  `backgrounds` labels. Legacy JSON and JUnit never invent rule or background
  structure, and legacy synthetic backgrounds are omitted.
- Legacy Cucumber JSON and JUnit have no suggestion or step-definition
  envelopes. An undefined or ambiguous legacy step still shows the status lead
  in HTML, but never invented snippets or definitions; JUnit renders no
  diagnostics.
- cucumber-js, Behave, cucumber-jvm, cucumber-ruby and Messages inputs are
  covered by fixtures.
