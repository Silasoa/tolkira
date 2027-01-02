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
  "version": "0.10.0",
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
  `historyLimit`) are overridable option defaults, not caps. `reportWarnMb`
  stays the unchanged schema-1 key and is the shared `--max-size` default
  (10 MB) now governing both the report HTML size warning and the PDF size
  warning; no PDF-specific default or field is added and the JSON example above
  stays byte-identical. `exitCodes` includes `gate: 3` for a run whose
  `--fail-on` gate triggered after all outputs were written.
- The document is deterministic: no timestamp, cwd, environment value or
  unbounded array. It stays under 4,096 bytes.
- `--static`, `--attachment-root`, `--details`, `--email-errors`, `--email-meta`,
  `--redact-paths`, `--slowest`, `--pdf-paper`, `--pdf-footer`, `--pdf-sandbox`,
  `--pdf-tagged`
  and the other
  modifiers are not enumerated in schema 1; `--help` and this document own them
  (stated, not enumerated, so capability bytes stay schema-1 byte-identical). A
  future additive schema can add them. `--capabilities --redact-paths`,
  `--capabilities --pdf-paper`, `--capabilities --pdf-footer x`/`=`,
  `--capabilities --pdf-sandbox` and `--capabilities --pdf-tagged` exit 2
  with the capabilities-alone message, and `--capabilities` output stays
  schema-1 byte-identical.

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
  "tool": { "name": "tolkira", "version": "0.10.0" },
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
- By default messages are copied verbatim and raw as evidence (the Playwright
  adapter already scrubs absolute local paths from its error text). With
  `--redact-paths` / `redactPaths: true`, `--json` and summary `steps[].message`
  are redacted through the shared display-path rule before GitHub, Azure,
  generic, Markdown, `--ci-out` and the `--index` body (the body is the exact
  Markdown CI text plus unchanged `## Artifacts` links); this is path-only (no
  secrets/OCR; relative paths and network URLs with non-`file:` schemes stay
  unchanged, while `file:` URL paths are in scope) and runs before caps and
  escaping. See [`CI.md`](CI.md).

GitHub mode caps at 50 error and 20 notice annotations and states the
remainder; the final count notice keeps the exact totals. A failed run status
without a scenario-level error produces one run-level error annotation. Azure
mode caps error commands at 50 and warnings at 20, strips ANSI sequences and
C0/C1 controls including CR first, then truncates each complete message at
4,000 code points and escapes the remaining `%`, `]`, LF and Unicode line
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
  panel's whole-run counts and lists. It also hides the `#incident` panel
  whenever its incident row is excluded and hides the opt-in slowest panel for
  any non-`all` change filter (alone or combined with shared filters); both
  restore on `All` when no active shared search/tag/status filter hides them.
  It is omitted in static reports, and static or no-JavaScript reports ignore
  `?change=`; the URL state uses `?change=new-failure`, `?change=fixed` or
  `?change=changed`, removes invalid/unknown values and preserves other
  parameters. The control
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
tolkira test-results/ --email email.html --email-meta --meta Branch=main --meta Build=42
```

- The file is a 600 px table with an inline system font stack and a small style
  block below 480 px, no scripts, images, links, remote assets or hidden
  preheader. Every email includes the shared base style rule
  `h2{overflow-wrap:anywhere}` (27 B); the failed-section heading wraps
  anywhere where rendered in all locales, metadata on/off and failed or
  all-passed runs (an all-passed run keeps its no-failure heading) and the
  metadata heading shares that rule. Only an empty run (no scenario rows) has
  no failed-section heading. A metadata-free empty run has no `<h2>` and
  carries the rule alone, while a rendered non-empty metadata heading uses the
  same rule; the note and failed names also wrap anywhere, and displayed
  feature, scenario and report-name
  strings are capped at 200 characters with an ellipsis. Emails rendering a
  non-empty metadata block stay byte-identical to the pre-change baseline with
  one shared rule; metadata-free, metadata-off and empty/omitted-metadata
  default emails gain only that 27 B rule and equal each other. A standard
  summary with typical names stays under 100 KB;
  escape-heavy names or messages can exceed it.
- It shows the title and status, generation time, attempted pass rate as a
  percentage with a full-sentence note that the rate counts only executed
  (non-skipped) scenarios, every non-zero scenario status plus unexecuted, the
  total as scenarios with results, feature/step/duration/attachment totals and,
  by default, the first five failed scenarios in summary order
  (feature, name, status, duration; no steps or error snippets by default). The
  attachment count is
  labelled `Attachments in the run`. English digits are grouped (`8,509 bytes`)
  and durations are human (`12 ms`, `12.3 s`, `1 min 5 s`, `1 h 2 min`). An
  empty run and an all-unexecuted run are distinct; further failures are a
  count.
- `--email-limit <n>` sets the failed list length: a strict integer from 1 to 50
  (default 5) that needs `--email`; invalid, empty or missing values exit 2
  before reads or writes. `EmailOptions.maxFailed` accepts the same 1–50 integer
  range and default 5 and throws on invalid values. With the default 5, this
  option itself leaves email bytes unchanged relative to the default email (the
  shared 27 B `h2{overflow-wrap:anywhere}` heading rule is in every email);
  the S8/S9 caveats still apply: S8 fallback feature names for featureless
  pickles or missing, empty or whitespace-only real feature names change
  `counts.features` and `scenario.feature` text, and S9 canonicalized
  `displayUri` changes email text where that fallback name derives from
  `displayUri`; 50 rows with typical long names stay under 100 KB
  (escape-heavy names can exceed it).
- `--email-errors` adds one short failure snippet per listed failed row. It is a
  boolean flag, off by default (opt-in), and needs `--email`; using it without
  `--email` or with a value exits 2 before reads or writes.
  `EmailOptions.includeErrors` is a boolean (default false); a non-boolean value
  throws an error naming `includeErrors` before rendering. Snippets use the
  shared failure-message selection, strip ANSI/OSC/C0/C1 controls and bidi
  marks, collapse whitespace, cap at 200 content code points with an ellipsis
  when truncated without splitting surrogate pairs, and HTML-escape under the localized
  `email.errorLabel` (`Error` / `Fehler`). By default they are unredacted
  producer failure text, can contain paths or tokens, and exclude step bodies,
  tags and attachment content; `--redact-paths` / `EmailOptions.redactPaths`
  opts in to path-token redaction before the cap. With the flag absent or `includeErrors: false`,
  this option itself leaves email bytes unchanged relative to the default email
  (the shared 27 B `h2{overflow-wrap:anywhere}` heading rule is in every
  email); the S8/S9 caveats still apply to fallback feature names,
  `counts.features` and display-URI fallback text; 50 long rows with
  typical snippets stay under the 100 KB budget (escape-heavy names or messages
  can exceed it).
- `--email-meta` adds one escaped metadata block to the email from the existing
  `--meta key=value` map. It is a boolean flag, off by default (opt-in), and
  needs `--email`; using it without `--email` or with a value exits 2 before
  reads or writes. Without the flag, `--meta` stays out of the email (the
  report still renders metadata). `EmailOptions.includeMetadata` is a boolean
  (default false) and `EmailOptions.metadata` is a `Record<string, string>`;
  non-boolean `includeMetadata` throws naming `includeMetadata`, and invalid
  `metadata` (null, array, non-object or non-string own value) throws naming
  `metadata` even when disabled. The block sits between the metrics and failed
  list under the localized `email.metadataLabel` heading (`Metadata` /
  `Metadaten`), renders `key: value` rows in map order as sanitized,
  HTML-escaped plain text with no links even for http(s) values, strips
  ANSI/OSC/bidi/C0/C1 controls, collapses whitespace and caps each key/value
  at 200 code points with an ellipsis without splitting surrogate pairs. Empty
  or whitespace/control-only entries are omitted; with no remaining entries no
  block is emitted and email bytes equal the default output (including the
  shared 27 B heading rule), while emails rendering a non-empty metadata block
  stay byte-identical to the pre-change baseline with one shared rule. Values are
  unredacted producer text, so opt in only when the recipient may see them;
  typical 50-row emails with typical metadata stay under 100 KB, while
  escape-heavy or many entries can exceed it. `--meta` keeps its last-wins
  duplicate behavior and preserves `=` in values; no git, environment or CI
  metadata is probed. `--capabilities` stays schema-1 byte-identical and does
  not enumerate `--email-meta`; `--capabilities --email-meta` exits 2.
- `--redact-paths` (CLI boolean, off by default) and `redactPaths` (boolean on
  `RenderReportOptions`, inherited by the file/summary options, and accepted by
  `CucumberHtmlStream`; `EmailOptions.redactPaths` for snippets) opt in to
  replacing home and absolute path tokens in producer text with the canonical
  display path, or `[redacted-path]` when that result is empty or unstable
  (would match the rule again). For email it redacts
  `--email-errors` snippets after controls/bidi/whitespace sanitisation and
  before the 200-code-point cap; scope and limits are the same path-only rule
  (no secrets/tokens, OCR/screenshots/media, relative paths or network URLs;
  `file:` URL paths are in scope). It works
  with `--out`, `--pdf`, `--json`, `--ci`/`--ci-out`, `--email`, `--manifest`
  and `--index`, does not satisfy the at-least-one-output rule itself, rejects
  `--redact-paths=false`/`=true`/`=1`/`=` with exit 2 before reads/writes, and a
  non-boolean API value rejects or throws naming `redactPaths` before inputs
  are read or the email is rendered. Bare slash-led tokens with at least two
  segments (for example `GET /api/users` becomes `GET api`, and `/foo/i`
  becomes `foo/i`), and space-continued path-like words, are treated as path
  shapes and shortened; network URLs (http, https, ftp and other non-`file:`
  schemes) stay unchanged while `file:` URL paths are in scope. `--redact-paths`
  is a modifier: `--capabilities` stays schema-1 byte-identical and does not
  enumerate it, while `--capabilities --redact-paths` exits 2.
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
  With `--email-errors`, the failure snippets are unredacted producer failure
  text by default and are path-redacted only with `--redact-paths` /
  `EmailOptions.redactPaths` before the 200-code-point cap. With
  `--email-meta`, the explicit `--meta` keys and values are sanitized, escaped
  plain text with no links and remain unredacted. See
  [`EMAIL.md`](EMAIL.md).

## PDF export

`--pdf <file>` prints the complete report archive through the optional
Playwright Chromium engine. It is another output, not a mode, and composes with
`--out`, `--email`, `--history`, `--json`, `--ci`/`--ci-out`, `--manifest` and
`--index`:

```shell
npm i -D playwright-core@^1.66.0
npx playwright-core install chromium-headless-shell
tolkira test-results/ --out report.html --pdf report.pdf
tolkira test-results/ --pdf report.pdf --json > summary.json
tolkira test-results/ --pdf report.pdf --locale de
tolkira test-results/ --pdf report.pdf --pdf-format letter
tolkira test-results/ --pdf report.pdf --pdf-paper 100x150
tolkira test-results/ --pdf report.pdf --pdf-paper 100.5x150.25
tolkira test-results/ --pdf report.pdf --pdf-timeout 600000
tolkira test-results/ --pdf report.pdf --title "Nightly <Checkout>" --pdf-header --pdf-page-numbers
tolkira test-results/ --pdf report.pdf --pdf-footer "Confidential – nightly build"
tolkira test-results/ --pdf report.pdf --pdf-sandbox
tolkira test-results/ --pdf report.pdf --pdf-tagged
```

On Windows PowerShell 5.1, `>` writes UTF-16; use PowerShell 7 or `cmd /c`
redirection before parsing the JSON.

- Run the install in the project where Tolkira runs; a project-local Tolkira
  install is recommended. The engine resolves beside Tolkira, then from the
  current project directory. Only `playwright-core` and the Chromium headless
  shell are needed; the `playwright` package and full Chromium are not.
- By default the PDF is A4 portrait (`format: 'A4'`) with 12 mm `@page` print CSS
  margins, the light print palette and no browser header, footer, URL or page
  number. `--pdf-format letter` (API `format: 'letter'`) selects Chromium
  `format: 'Letter'`; opt-in `--pdf-paper` selects custom paper dimensions in
  millimetres (30 to 5000 each, up to two decimals). The engine is
  Chromium-only; landscape is not a named option.
- `--pdf-format <a4|letter>` needs `--pdf`, accepts exact lowercase `a4` or
  `letter` (default `a4`), and rejects empty, missing, uppercase, mixed-case or
  other values with exit 2 before reads/writes. `a4` maps to Chromium
  `format: 'A4'` and `letter` to `format: 'Letter'`; without the flag the default
  A4 print options and bytes are unchanged. It composes with `--pdf-timeout` and
  the other outputs.
- `--pdf-paper <width>x<height>` opts in to a custom paper size in millimetres
  (30 to 5000 each, up to 2 decimals, one lowercase `x`; for example `100x150`,
  `100.5x150.25` or `215.9x279.4`). It needs `--pdf` (`--pdf-paper requires
  --pdf`) and cannot be combined with `--pdf-format` (`--pdf-paper and
  --pdf-format cannot be combined; use one.`); either condition exits 2 before
  reads/writes, and `--pdf-paper` does not satisfy the at-least-one-output rule.
  Dimensions are used as given, so width × height determines orientation
  (`150x100` and `297x210` are landscape-shaped) and landscape is not a named
  option. Valid values map to Chromium `width`/`height` mm strings without a
  `format` key, keeping the 12 mm `@page` margin, `printBackground`,
  `preferCSSPageSize` and the header/footer options; `preferCSSPageSize` keeps
  its semantics: the report declares no CSS page size, so the custom dimensions
  apply, while caller HTML declaring `@page { size: ... }` still takes priority.
  Missing, option-followed or ambiguous argument values (for example
  `--pdf-paper` at the end, `--pdf-paper --pdf ...` or space-form
  `--pdf-paper -100x150`) are parse-time failures from `parseArgs`: they exit 2,
  and the `planCli` failure message / first `tolkira:` stderr line names
  `--pdf-paper` without syntax/bounds wording, while full stderr appends `USAGE`
  containing the help line. Values reaching `parsePdfPaper` (ordinary space-form
  values, equals forms such as `--pdf-paper=-100x150`, `--pdf-paper=`,
  malformed, zero, non-finite, out-of-range, over-precision or hostile
  control/newline text) exit 2 naming `--pdf-paper` with the exact syntax and
  bounds message `Invalid --pdf-paper "<one-lined value>". Use <width>x<height>
  in millimetres (30 to 5000 each, up to 2 decimals), for example 100x150.`; the
  value is rendered one-lined with no raw control or newline. Both errors happen
  before reads or writes. Narrow custom paper (for example 30 mm) leaves a 6 mm
  content box inside the 12 mm margins and may wrap or clip wide matrices; use
  wider paper or browser print for wide runs. Without `--pdf-paper` the default
  A4/Letter print options and bytes are unchanged.
- `--pdf-header` is an opt-in boolean (off by default) that needs `--pdf`;
  invalid values or use without `--pdf` exit 2 with a usage error before
  reads/writes. It prints the title (`--title` or default `Tolkira report`) in
  the PDF header; ANSI/OSC, control and bidi characters and newlines are
  stripped or collapsed, the text is HTML-escaped and capped at 200 code points
  with an ellipsis. Without the flag the header template stays empty.
- `--pdf-page-numbers` is an opt-in boolean (off by default) that needs `--pdf`;
  invalid values or use without `--pdf` exit 2 with a usage error before
  reads/writes. It prints language-neutral page numbers in the PDF footer using
  the `pageNumber` and `totalPages` spans, with no catalog key and no auto-added
  URL, date or local path. Without the flag the footer template stays empty.
- `--pdf-footer <text>` opts in to literal footer text in the PDF and needs
  `--pdf` (`--pdf-footer requires --pdf`); it is off by default. Missing or
  ambiguous values (for example `--pdf-footer` at the end, `--pdf-footer --out
  ...` or space-form `--pdf-footer -Draft`; use `--pdf-footer=-Draft`) are
  parse-time failures from `parseArgs`: they exit 2 naming `--pdf-footer` before
  reads/writes, including bare `--help --pdf-footer` and `--version
  --pdf-footer`; value-bearing `--help --pdf-footer x`/`=` and `--version
  --pdf-footer x`/`=` keep help/version precedence. `--pdf-footer ''`,
  `--pdf-footer=` and whitespace/control/bidi-only values are accepted with
  `--pdf` and treated as footer off; without `--pdf` they still exit 2 with the
  usage error before reads/writes. Footer text is sanitized like the header
  title (ANSI/OSC, control and bidi characters stripped, whitespace collapsed,
  200-code-point cap with an ellipsis) and HTML-escaped so markup, attributes
  and placeholder-like syntax stay literal inert text; literals such as
  `${page}`, `{page}` or `%p` are not expanded and no placeholder is added. It
  never auto-adds a URL, date, local path or the report title, adds no catalog
  key and is the same in every locale (language-neutral literal data); its own
  chrome adds only fixed `pageNumber`/`totalPages` spans when page numbers are
  enabled, browser chrome stays off, and caller-supplied footer text is literal
  after sanitization/escaping (including any path/URL/date/secret in it) and is
  not path-redacted. Footer
  text alone uses a centered 8 px footer span; with `--pdf-page-numbers` it
  uses one full-width flex row inset 12 mm left and right with escaped text left
  and unbroken `pageNumber`/`totalPages` spans right, while the
  page-numbers-only template stays unchanged (identical). Chromium renders
  footer templates at the paper width, so very long or wide text may wrap and
  extend upward into page content; narrow custom paper (for example
  30 mm/`30x150`) may clip or overflow footer text, while unbroken page numbers
  clip or overflow rather than wrap; an accepted limit; keep footer text short.
  Empty, whitespace-only or sanitized-empty footer text is off and leaves the
  default print options and deterministic fake-engine bytes unchanged when no
  other chrome option is enabled; `--pdf-header --title ''` still enables an
  empty header template, unlike sanitized-empty footer text.
- Enabling `--pdf-header`, `--pdf-page-numbers` or non-empty `--pdf-footer` text
  sets `displayHeaderFooter: true` with `headerTemplate`/`footerTemplate`;
  enabling none keeps `displayHeaderFooter: false`, the default options and the
  default PDF bytes unchanged (identical).
- `--pdf-sandbox` is an opt-in boolean modifier (off by default) that needs
  `--pdf` (`--pdf-sandbox requires --pdf`); value forms (`--pdf-sandbox=false`,
  `=true`, `=1`, `=`) exit 2 naming `--pdf-sandbox` before reads/writes, and
  `--capabilities --pdf-sandbox` exits 2 with the capabilities-alone message.
  It enables the Chromium OS sandbox (`chromiumSandbox: true`) with no silent
  fallback or retry without it; without the flag the plan has no `pdfSandbox`
  property and `renderPdf` receives no `chromiumSandbox` key. The default launch
  stays unsandboxed (`chromiumSandbox: false`/`--no-sandbox`); root lacks sandbox
  privileges and fails clearly, and a container needs a non-root user with Linux
  sandbox support (verified with unprivileged user namespaces) and a permitting
  runtime/seccomp policy. Windows/macOS use their OS sandbox mechanisms; the
  Chromium headless shell package ships no SUID helper, and SUID-helper support
  is not verified or documented as available. On failure `renderPdf` rejects
  with fixed single-line guidance and the CLI exits 1 with
  `tolkira: Cannot render PDF for <path>: <guidance>`, keeping the report
  and skipping later outputs with no partial PDF.
- `--pdf-tagged` is an opt-in boolean modifier (off by default) that needs
  `--pdf` (`--pdf-tagged requires --pdf`); value forms (`--pdf-tagged=false`,
  `=true`, `=1`, `=`) exit 2 naming `--pdf-tagged` before reads/writes, use
  without `--pdf` exits 2 naming `--pdf-tagged` and `--pdf` before reads,
  writes or input parsing, and `--capabilities --pdf-tagged` exits 2 with the
  capabilities-alone message (`--help --pdf-tagged` and `--version --pdf-tagged`
  keep precedence). It passes Chromium `tagged: true` and produces best-effort
  tagged PDF structure on supported Playwright/Chromium versions
  (`/StructTreeRoot`, `/MarkInfo` with `/Marked true`, `/StructParents`/
  `/ParentTree` and `/StructElem`), keeping the same page count, MediaBox,
  extracted text and embedded images as the untagged render for the same HTML
  and engine. Without the flag the plan has no `pdfTagged` property, `renderPdf`
  receives no `tagged` key and default print options/bytes stay unchanged. It
  composes with `--pdf-paper`/`paper`, `--pdf-footer`/`footer`,
  `--pdf-sandbox`/`chromiumSandbox`, `--pdf-format`, `--pdf-header`/`title`,
  `--pdf-page-numbers`/`pageNumbers`, `--pdf-timeout` and the other outputs while
  preserving the 12 mm `@page` margins and existing option values; tagged PDFs
  add Chromium structure data and are often substantially larger (measured
  +26.9% on the fixture and +26.4% to +140.8% on the five host inputs; see
  `docs/DROP-IN-VALIDATION.md`), so they can trigger the advisory `--max-size`
  PDF size warning with no new cap or compression. A tagged render failure
  exits 1 naming the PDF path, keeps a written report and skips later outputs
  with no silent untagged fallback or second print.
- Tagged output is Chromium-only best-effort structure on supported
  Playwright/Chromium versions, not a PDF/UA, WCAG or accessibility compliance
  claim. It does not guarantee reading order, alt text, headings, lists, tables,
  links, attachments or screen-reader behavior; report HTML markup is not
  automatically remediated, and manual reading-order/screen-reader validation is
  required. An engine that accepts but ignores `tagged` is not detected at
  runtime; Tolkira does not parse or validate PDF structure and returns engine
  bytes as produced. `renderPdf` stays silent and adds no size or warning
  option.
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
- Size warning: the shared `--max-size <mb>` option (default 10 MB) covers both
  the report HTML warning and an advisory PDF size warning. After a successful
  PDF write, when the written PDF byte length is strictly above the threshold,
  one plain English warning line goes to stderr; CLI warnings stay plain English
  in every locale (also under `--locale de`, with no catalog key):
  `tolkira: warning: PDF is <size> MB, above the <threshold> MB threshold; large screenshots or attachments inflate the PDF and can exceed CI artifact, mail or memory limits. Reduce scope or attachments, or use browser print for a filtered view.`
  Size is one-decimal MiB arithmetic labelled MB and the threshold is the raw
  number; 1,048,577 bytes with `--max-size 1` displays `PDF is 1.0 MB, above the
  1 MB threshold`. The post-write warning block emits the report HTML size
  warning first (if any), then the PDF size warning, then the skipped-attachment
  warning, after the report/PDF/email/history writes and before
  `--ci-out`/index/manifest/stdout. An email or history write failure exits 1
  and suppresses the PDF size warning; a later `--ci-out`, index or manifest
  failure happens after the warning block, so the warning is already emitted.
  The warning is advisory: no hard cap, abort, discard, compression, rewrite or
  streaming, and PDF bytes, stdout, exit codes and other outputs stay unchanged;
  raising `--max-size` silences both size warnings. `renderPdf` does not warn and
  returns bytes without a warning; callers can inspect `byteLength` themselves.
  `PdfOptions` adds no size or warning option; the warning is CLI-only.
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
  maxFailed: 10,
  includeErrors: true,
  includeMetadata: true,
  metadata: { Branch: 'main', Build: '42', PR: '17' },
});
const pdf = await renderPdf(html, { timeoutMs: 300_000 });
```

`renderEmail(summary, options)` is synchronous and returns the same HTML the CLI
writes for the same summary, options and clock. `EmailOptions` has `title`,
`locale`, `reportName`, `accent`, `now`, `maxFailed`, `includeErrors`,
`redactPaths`, `includeMetadata` and `metadata`; there is no logo option.
`maxFailed` is an integer from 1 to 50 (default 5, same as `--email-limit`);
invalid values throw an error naming `maxFailed` and the range, and the default
5 output is unchanged relative to the default email. `includeErrors` is a
boolean (default false, same as `--email-errors`); any non-boolean throws naming
`includeErrors`, and `false` or `undefined` leaves the email equal to the
default output (with the shared heading rule). `redactPaths` is a boolean
(default false, same as `--redact-paths`); any non-boolean throws an error
naming `redactPaths` before rendering, and with `includeErrors: true` it redacts
home/absolute path tokens in snippets after sanitize/collapse and before the
200-code-point cap (`[redacted-path]` when the display result is empty or
unstable); the replacement is relative or the fixed marker, so an already
redacted summary
stays idempotent. `includeMetadata` is a boolean (default false, same as
`--email-meta`) and `metadata` is a `Record<string, string>`; non-boolean
`includeMetadata` throws naming `includeMetadata`, and invalid `metadata`
throws naming `metadata` even when metadata is disabled. Only own enumerable
string entries render; when `includeMetadata` is false/undefined or no entries
remain, the email equals the metadata-free default output (including the shared
27 B heading rule), and a rendered non-empty metadata block stays byte-identical
to the pre-change baseline. Rendered entries are sanitized,
200-code-point-capped, HTML-escaped plain `key: value` rows with no links (not
redacted; opt-in only). It writes nothing and sends nothing.
Invalid accents are ignored, an unrecognised summary status falls back to the
`Unknown` label and colour, and an invalid `now` omits the generated date. The
title, test names and report name are escaped; the report note keeps only the
basename. The CLI strips control characters from its `Email written to`
confirmation.

`renderPdf(html, options)` returns the PDF bytes for already rendered report
HTML. `PdfOptions` has optional `timeoutMs` (default five minutes),
`format?: 'a4' | 'letter'` (default `'a4'`), `paper?: { widthMm: number;
heightMm: number }`, boolean `header` and `pageNumbers` (both default off),
string `footer` (default off, literal footer text) and string `title` (default
`Tolkira report`, ignored without header), plus boolean `chromiumSandbox`
(default `false`; `true` launches Chromium once with the OS sandbox enabled and
no silent fallback, while a non-boolean rejects with `Invalid chromiumSandbox:
use true or false.` before the engine launches) and boolean `tagged` (default
`false`; `true` passes Chromium `tagged: true` for best-effort tagged PDF
structure on supported Playwright/Chromium versions with no silent untagged
fallback, while a non-boolean rejects with `Invalid tagged: use true or false.`
after `chromiumSandbox` validation and before the engine launches; omitted or
`false` adds no `tagged` key). `'a4'` maps to Chromium
`format: 'A4'` and `'letter'` to `format: 'Letter'`, keeping the other print
options unchanged; `paper` maps to Chromium `width`/`height` mm strings without a
`format` key, uses width × height as given (orientation follows it; landscape is
not a named option) and cannot be combined with `format` (including `'a4'`),
which rejects naming both before validating either value. `paper` must be a
non-null, non-array object with own numeric finite `widthMm`/`heightMm` values
from 30 to 5000 mm with at most two decimals; invalid `format`, `paper`,
`header`, `pageNumbers`, `title`, `footer`, `chromiumSandbox` or `tagged` values
reject with a clear error naming the option before the engine launches; a
defined non-string `footer` throws `Invalid footer: use a string.`. Narrow
custom paper may wrap or clip wide matrices. Enabling `header`, `pageNumbers` or non-empty footer text sets
`displayHeaderFooter: true` with the escaped/capped header and/or footer
template; otherwise the default options stay unchanged. Footer text is
sanitized, capped at 200 code points and HTML-escaped like the header title,
expands no placeholder and never auto-adds a URL, date, path or report title;
caller-supplied header/footer text is literal after sanitization/escaping
(including any path/URL/date/secret in it) and is not path-redacted; an empty or
sanitized-empty `footer` string is accepted and treated as off, leaving the
default options/bytes unchanged, while `header: true` with `title: ''` still
enables an empty header. Footer text alone uses a centered 8 px span; with
`pageNumbers` it is one full-width flex row inset 12 mm left and right with
escaped text left and unbroken `pageNumber`/`totalPages` spans right, while
page-number-only stays unchanged.
It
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
most one marked image under a 10 MB budget). For such a retried scenario, the
scenario detail and incident metadata show the localized `Final attempt` label
(`report.finalAttemptMeta`; German `Letzter Versuch`) instead of `Attempt: <n>`;
scenarios without earlier attempts keep `Attempt: <n>`. The summary `attempt`
field stays the raw producer attempt index. Without `--details`,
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

`RenderReportOptions` gains optional `redactPaths?: boolean` (default false,
off by default) for opt-in home/absolute path-token redaction of producer text.
It is inherited by `BaselineRenderOptions`, `SummaryOptions`,
`ReportFileOptions` and `GenerateReportOptions`, and accepted by
`CucumberHtmlStream`; `EmailOptions` gains the separate `redactPaths?: boolean`
for failure snippets. When true, the shared display-path rule (same
`display-path`/`displayUri` core, deterministic and idempotent) replaces
home/absolute tokens in failure/hook/run-hook/earlier-attempt messages, text
attachment bodies, HTML `data-search` and copy text, static/print/PDF, JSON
`steps[].message`, CI/index output and opt-in email snippets with the canonical
relative display path or `[redacted-path]` when empty or unstable. It is
path-only: secrets, tokens, OCR/screenshots/media, relative paths, network URLs
(`file:` URL paths are in scope) and `~/` stay unchanged out of scope. It works
with `--out`, `--pdf`, `--json`, `--ci`/`--ci-out`,
`--email`, `--manifest` and `--index`; CLI `--redact-paths=false`/`=true`/`=1`/
`=` exits 2 before reads/writes, and a defined non-boolean API value rejects or
throws an error naming `redactPaths` before inputs are read or email is
rendered. `--capabilities` stays schema-1 byte-identical and does not enumerate
the modifier; `--capabilities --redact-paths` exits 2. Default report, JSON, CI,
email, manifest, history, index and stream bytes stay raw and identical when the
option is absent, `false` or `undefined`; raw envelopes are never mutated.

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
adds one-decimal MiB in parentheses after the exact bytes (with a non-breaking
space before the unit); report-shell size labels use binary `MiB` while CLI
options, caps and warnings keep `MB` elsewhere. These are contributors, not a
sum. The public `RenderReportOptions` is unchanged;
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

`BaselineRenderOptions` also carries `playwrightGrouping?: 'project' | 'file'`
(default `project`) for Playwright feature grouping. The CLI equivalent is
`--playwright-group-by project|file` (exact lowercase; empty, missing or invalid
values exit 2 before reads or writes). The file APIs validate the option before
input resolution and reject an invalid value with an error naming
`playwrightGrouping`; it only changes Playwright inputs. `file` splits each
project+file into a feature named `project › file` (or the file without a
project), uses describe-path rules, keeps inherited and explicit files, scenario
URI/line/tags and run-level errors unchanged, and keys the feature URI
deterministically by project+file. `CucumberHtmlStream` and the compat shim do
not accept the option (the compat shim warns that an unknown
`playwrightGrouping` option is ignored). Summary feature names, HTML feature
grouping and baseline identity reflect the chosen mode; a baseline needs the
same grouping mode on both sides, so re-baseline (regenerate the summary) when
switching modes. Default `project` mode bytes are unchanged.

`ReportFileOptions` extends `BaselineRenderOptions` with `slowest?: number`
for the opt-in slowest-scenarios panel. The CLI equivalent is
`--slowest <n>` (strict decimal integer from 1 to 50; requires `--out` or
`--pdf`; invalid, empty or missing values exit 2 before reads or writes). The
file APIs validate `slowest` before input resolution and reject invalid values
with an error naming `slowest`; `renderReport` takes `ReportFileOptions`,
`GenerateReportOptions` extends `ReportFileOptions`, and `slowest` is not on
`RenderReportOptions`, `SummaryOptions`, `summarizeReport`, `renderHtml`,
`CucumberHtmlStream` or the compat shim (the shim warns that an unknown
`slowest` option is ignored). Without the option no slowest markup or
option-specific CSS is emitted; shared report-shell CSS is option-independent
and pinned with the default report, so no-flag report bytes change only on an
intentional shared-shell/CSS revision (see `s26-evidence.md`).

The panel lists at most `n` eligible rows: executed, non-skipped scenarios
sorted by `durationMs` descending, with ties broken by display URI then raw
scenario name. Each row shows rank, feature, scenario label (pickle name,
including outline example label/coordinate), localized status, duration and
`displayUri(uri):line` source, and links to the existing
`#scenario-<feature>-<scenario>` anchor. `{count}` in the note is the number of
shown rows (minimum of `n` and eligible rows); the section is omitted when no
eligible scenario exists. It is server-rendered in the Report view after the
incident and baseline panels and before triage, reuses the shared CSS (the
feature name uses the always-available muted `triageMore` class; heading/lead,
counts/status, labels, feature names and sources wrap anywhere and
`.triageStatus`/`.triageScenarios a` shrink in their flex/grid rows at narrow
widths and 200% text) with no new client script or stylesheet; it is visible in
buffered/static/no-JS reports and unfiltered print/PDF output (a panel hidden by
an active filter stays hidden in print). The panel markup is server-rendered
and static; the shared client hides the whole panel while any shared search,
tag, status, preset or URL filter is active and restores it when cleared. The
conditional baseline script also hides it for any non-`all` change filter
(`?change=` alone or combined with shared filters), restoring it on `All` when
no shared filter is active; static and no-JavaScript reports ignore `?change=`.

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
| Playwright grouping | `--playwright-group-by project\|file` (exact lowercase; invalid, empty or missing values exit 2 before reads/writes; affects Playwright inputs only) | `playwrightGrouping?: 'project' \| 'file'` on `BaselineRenderOptions` for `generateReport`, `renderReport` and `summarizeReport`; validated before input resolution; not on `RenderReportOptions`, `CucumberHtmlStream` or the compat shim; baselines need the same grouping mode/re-baseline |
| slowest panel | `--slowest <n>` (strict integer 1 to 50; needs `--out` or `--pdf`; invalid or missing values exit 2 before reads/writes) | `slowest?: number` on `ReportFileOptions` for `renderReport` and `GenerateReportOptions` for `generateReport`; eligible executed, non-skipped rows only; sort `durationMs` descending, ties display URI then name; cap `n`; rank/feature/label/status/duration/source; `#scenario` anchors; `{count}` = shown rows; omitted when no eligible row; server-rendered, no new script/stylesheet (shared CSS wraps heading/lead, counts/status, labels, feature names and sources, and shrinks/wraps row statuses and scenario-link columns at narrow widths/200% text), shared client hides the whole panel under active shared search/tag/status/preset/URL filters and restores when cleared; the conditional baseline script also hides it under any non-`all` change filter (`?change=` or toolbar select) and restores it on `All` when no shared filter is active; static/no-JS reports ignore `?change=`, visible in static/no-JS/unfiltered print/PDF (a filter-hidden panel stays hidden in print); validated before input resolution; not on `RenderReportOptions`, `SummaryOptions`, `summarizeReport`, `renderHtml`, `CucumberHtmlStream` or the compat shim; unset emits no slowest markup or option-specific CSS, while shared report-shell CSS is option-independent and pinned with the default report (so no-flag bytes change only on an intentional shared-shell/CSS revision) |
| static | `--static` renders the script-free all-expanded form; needs `--out` or `--pdf` | `static: true` |
| path redaction | `--redact-paths` (boolean, off by default; `=false`/`=true`/`=1`/`=` exit 2 before reads/writes; works with `--out`, `--pdf`, `--json`, `--ci`/`--ci-out`, `--email`, `--manifest`, `--index`; modifier not enumerated in schema 1, `--capabilities --redact-paths` exits 2) replaces home/absolute path tokens in producer failure/hook/run-hook/earlier-attempt/log/attachment text with the canonical display path or `[redacted-path]` when empty or unstable; path-only (no secrets/OCR/relative/network URLs; `file:` URL paths are in scope) | `redactPaths?: boolean` on `RenderReportOptions` (default false; inherited by `BaselineRenderOptions`, `SummaryOptions`, `ReportFileOptions` and `GenerateReportOptions`; accepted by `CucumberHtmlStream`) and `EmailOptions.redactPaths` for snippets; non-boolean rejects/throws naming `redactPaths` before reads/rendering; default bytes unchanged |
| locale | `--locale <tag>` (`en` or `de`; needs `--out`, `--pdf` or `--email`) | `locale` string; default `en` |
| email | `--email <file>` writes an HTML summary; `--email-limit <n>` (strict integer 1 to 50, default 5; needs `--email`; invalid or missing values exit 2 before reads/writes) bounds the failed list; `--email-errors` (boolean, off by default, needs `--email`) adds one short failure snippet per listed failed row (unredacted by default; `--redact-paths` path-redacts it); `--email-meta` (boolean, off by default, needs `--email`) adds one escaped plain-text metadata block from `--meta` entries (no links, unredacted; `--capabilities` stays schema-1 byte-identical) | `renderEmail(summary, options)`; `EmailOptions.maxFailed` (same 1–50 range and default; invalid throws); `EmailOptions.includeErrors` (boolean, default false; non-boolean throws); `EmailOptions.redactPaths` (boolean, default false; non-boolean throws; `[redacted-path]` when empty or unstable); `EmailOptions.includeMetadata` (boolean, default false; non-boolean throws) and `EmailOptions.metadata` (`Record<string, string>`; invalid throws); adds no bytes relative to the default email (shared 27 B `h2{overflow-wrap:anywhere}` heading rule in every email; rendered non-empty metadata-block emails byte-identical); 50 long rows with typical names/snippets/metadata stay under 100 KB, escape-heavy or many entries can exceed it |
| pdf | `--pdf <file>` prints the report with optional Playwright Chromium; `--pdf-format <a4\|letter>` selects the paper (default `a4`, needs `--pdf`); `--pdf-paper <width>x<height>` selects a custom paper size in millimetres (30 to 5000 each, up to 2 decimals, needs `--pdf`, cannot be combined with `--pdf-format`); `--pdf-timeout <ms>` (needs `--pdf`) overrides the deadline; `--pdf-header` and `--pdf-page-numbers` opt in to the escaped/capped title header (default `Tolkira report`) and language-neutral page numbers (needs `--pdf`); `--pdf-footer <text>` adds opt-in literal footer text (needs `--pdf`, off by default, sanitized/capped/escaped); `--pdf-sandbox` opts in to the Chromium OS sandbox (needs `--pdf`, off by default, no silent fallback); `--pdf-tagged` opts in to Chromium best-effort tagged PDF structure (needs `--pdf`, off by default, no compliance claim, no silent untagged fallback) | `renderPdf(html, { timeoutMs, format, paper, header, pageNumbers, title, footer })`; `renderPdf(html, { chromiumSandbox: true })`; `renderPdf(html, { tagged: true })` |
| capabilities | `--capabilities` prints the schema-1 machine document and exits; it takes no input and no other option | not applicable |
| manifest | `--manifest <file>` writes a schema-1 run manifest; alone it satisfies the at-least-one-output rule | not applicable; the CLI owns the run |
| details | `--details` adds optional detail fields to the schema-2 summary, source locations to GitHub/generic annotations and `Warnings:`/`Retries:` lines to Markdown CI; needs `--json`, `--ci`, `--manifest` or `--index`; manifest failure rows add optional `line`/`column` | `details: true` on `SummaryOptions` for `summarizeReport` and `GenerateReportOptions` for `generateReport`; not on `renderReport`, `renderHtml`, `RenderReportOptions` or `CucumberHtmlStream`; no HTML change |
| fail-on | `--fail-on <statuses>` writes all non-manifest outputs and machine stdout unchanged, adds only the optional manifest `gate`, and exits 3 on a match, else 0; invalid values exit 2 before reads/writes; not an output surface | not applicable; the CLI evaluates the summary |
| size warning | `--max-size <mb>` (default 10) warns after rendering when the report HTML or the written PDF is above the shared threshold (strictly above in exact bytes; report HTML and decoded attachment sizes in MB, PDF actual size in one-decimal MiB-labelled MB; raising `--max-size` silences both); an advisory early input warning appears before parsing when the resolved inputs total at least 50 MiB | not applicable; the API returns HTML/PDF bytes |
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
metadata, logo, accent, locale, the optional history list, `static` and
`redactPaths`) and produces the same HTML for the same envelopes and options. A supplied `history`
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

Without `--baseline` there is no `baseline` or `change` key; the report,
Markdown CI text, email and shared default client bundle are unchanged by the
comparison, and the outline `example` field described below is part of the
summary schema.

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
  optional `source` formatted once by the shared `definitionSourceOf` rule in
  `${displayUri(uri)}:${line}` form only when `line` is a positive safe integer
  (`1` to `2^53-1`), otherwise the bare `displayUri(uri)`, omitted when the
  display URI is empty. The report model (all `stepDefinitionIds`), default
  summary `steps[].definitions[].source` (ambiguous steps only), HTML
  `.definitionSource` text and scenario `data-search` use the same source
  string without re-running `displayUri` on an assembled `uri:line`. Both
  fields are additive, so `schemaVersion` stays 2;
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
  Only a credential-free absolute `http:` or `https:` `ci.url` without raw
  control or line-break characters becomes an HTML link or `--details`
  `environment.ci.url`; a rejected URL never appears in `href` or visible
  text. `ci.name` renders as plain escaped text; when neither `ci.name` nor a
  safe URL is present the CI name row is omitted while other safe CI fields
  (revision, branch, tag) still render, and when `ci.name` is missing a safe
  `ci.url` is the link text. CI Markdown and the manifest carry no `ci.url`
  field. In a mixed input the first raw non-empty CI block wins: any non-empty
  raw field counts, including `buildNumber` or a value that later sanitizes
  away. The block is frozen before safety filtering, an empty safe subset
  emits no `ci` object, later blocks do not replace it, and meta synthesized
  by the legacy adapter cannot erase it. Legacy JSON and JUnit never invent CI
  metadata; use the `metadata` option for a legacy path.
- Custom metadata values follow the same safe-URL rule: an absolute `http` or
  `https` value renders as a link in the Report header and Details, with the
  normalized URL as `href` and the value trimmed and stripped of the report's
  bidi-control set (U+061C, U+200E, U+200F, U+202A–202E, U+2066–2069) as the
  label. Other schemes,
  scheme-less hosts, malformed URLs, plain text and values with an internal tab,
  line feed or carriage return stay escaped text. Pass the full URL (for example
  under `CI run` or `Commit`), not a raw SHA. The summary keeps no metadata
  field; this link appears only in the HTML report (and the print/PDF derived
  from it), while the JSON summary and CI text stay unchanged. The email stays
  unchanged by `--meta` alone; only the opt-in `--email-meta` /
  `EmailOptions.includeMetadata` adds a metadata block, rendered as escaped
  plain text with no links (see Email summary).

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
  `Playwright <config.version>` from the Playwright adapter. Strings pass
  through the display-URI sanitizer: ANSI/OSC escape sequences, bidi marks,
  C0/C1/`Cf`/`Zl`/`Zp` controls, noncharacters and lone UTF-16 surrogates
  (including CR, LF, tabs, NUL, BEL, NEL and U+2028/U+2029) are deleted without
  a space, edge whitespace is trimmed, internal spaces are kept and
  backslashes normalize to `/`. Path-like metadata, including absolute or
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
  JSON exposes `line` only; JUnit exposes neither. `uri` stays the canonical
  display URI from the display-URI rule; relative URIs emit canonical visible
  text trimmed at both ends and return byte-identical only when the canonical
  visible text equals the input, so no raw absolute path or user name is
  added.
- `rule` is the non-empty Rule name when the scenario is under a Rule, after
  sanitisation (ANSI/OSC escape sequences and bidi controls are stripped; C0/C1
  controls other than tab and LF are deleted without a space when the escape
  strip runs, including CR, NUL, BEL and NEL; tabs, LF and U+2028/U+2029
  collapse to single spaces; edge whitespace is trimmed) and
  capped at 200 code points without splitting a surrogate pair. Labels that
  sanitise to empty are omitted.
  `backgrounds` lists real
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
  are unchanged. Email adds no source-location fields (by default it adds no
  filesystem paths; `--email-errors` snippets are unredacted producer text by
  default and are path-redacted only with `--redact-paths` /
  `EmailOptions.redactPaths` before the 200-code-point cap; `--email-meta`
  metadata values remain unredacted and may contain producer text with paths),
  and older schema-2
  baseline readers ignore all additive fields without changing comparison
  identity or output.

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

The summary does not expose absolute input paths. `displayUri` and
`analyzePath` share one canonicalize-then-redact analysis of the source URI:
`displayUri` returns the displayed string and `analyzePath` returns
`{ absolute, path, parts }` from that same result. Both functions are pure,
stateless (no global mutable state), linear in the input length and idempotent:
`displayUri(displayUri(x)) === displayUri(x)`. Canonicalization produces a
stream of visible Unicode code points plus internal `GAP` tokens, one per
removed control or terminal escape span; a `GAP` is never emitted:

- Percent decoding reaches a fixed point across all encoding layers with
  strict UTF-8 byte decoding (valid 1-4 byte sequences decode; invalid,
  overlong, truncated, surrogate or out-of-range bytes stay literal with their
  original `%HH` spelling and later valid escapes still decode). Recognition is
  gap-transparent: `GAP` tokens inside a `%HH` triple or between consecutive
  triples are absorbed, so `features/%4\u00071.feature` and
  `features/%\u000741.feature` become `features/A.feature`,
  `%C3%\u0007A9`, `%C3\u0007%A9` and `%C3%07%A9` become `é`,
  `%C3%07%28` becomes `%C3(`, and `%FF` and `%E0%80%80` stay literal. No
  Unicode normalization and no re-encoding are applied.
- A terminal/control state machine handles 7-bit ESC sequences, CSI
  parameters, finals and aborts, 8-bit C1 introducers (`0x9B` CSI, OSC, DCS
  `0x90`, APC, PM, SOS), OSC termination on BEL, ST or ESC `\`, and ST or ESC
  `\` termination for DCS, APC, PM and SOS. Every unterminated string sequence
  must consume the remainder, including 8-bit C1 `%C2%90` and `%C2%9D` forms
  (for
  example `file:///home/<user>%1B%5D/proj/login.feature` displays `""` and
  `//server/Users/<user>%1B%5D/proj/login.feature` displays `server`). C0/C1
  controls, `Cf`/`Zl`/`Zp` controls, noncharacters and lone UTF-16 surrogates
  are removed to a `GAP`, not replaced with spaces. The CSI drive-colon guard
  aborts a CSI before a visible `:` when the next visible code point,
  gap-transparently over removable controls and escape spans, is `/` or `\`:
  `a\u001b[%3A/Users/alice/proj/login.feature`,
  `a\u001b[%3A\u0007/Users/alice/proj/login.feature` and
  `a\u001b[%3A\u001b[0m/Users/alice/proj/login.feature` all display
  `proj/login.feature`. Leading `GAP` tokens are retained for matching so a
  gap can restore a swallowed letter
  (`\u001b[0f%69le:/home/alice/proj/login.feature` displays
  `proj/login.feature`), while a `GAP` never supplies a colon (`a\u0007/b`
  stays relative `a/b` and `a\u0007/Users/alice/proj/login.feature` stays
  relative `a/Users/alice/proj/login.feature`).
- Redaction runs once on the canonical stream: repeated leading `file:`
  prefixes; `//` authority parsing with userinfo stripping and empty or
  `localhost` host removal; remote hosts as the first path segment; and a
  scoped fail-closed authority `@` fold across segments `0..k` through the last
  visible `@` when segment `0` is non-empty and the first later `@`-bearing
  segment is `k`. The fold is skipped when a `home`, `Users` or
  `Documents and Settings` home marker appears among segments `0..k-1`, so
  ordinary path `@` is preserved:
  `file:///home/alice/proj/login%40x.feature` -> `proj/login@x.feature`,
  `file:///home/alice/proj/@scope/pkg/login.feature` ->
  `@scope/pkg/login.feature`, and
  `file://localhost%5Chome%5C<user>%5Cproj/login%40x.feature` ->
  `proj/login@x.feature`. Split pre-`@` userinfo folds across segments such as
  `file://alice%2Fbob%40localhost/login.feature` -> `login.feature`,
  `file://alice%2Fbob%40localhost/home/alice/proj/login.feature` ->
  `proj/login.feature`, and `file://alice%5Cbob%5C%40localhost` -> `""` never
  emit `alice`, `bob` or `@localhost`. Accepted privacy-first over-drops
  without an earlier home marker are `file://server/proj/login@x.feature` ->
  `x.feature` and `file://localhost/@scope/pkg` -> `scope/pkg`. A
  hidden-separator span removes its merged segment whole after home as a
  deterministic privacy-first over-drop
  (`file:///home/<user>%1B%2F%07proj/login.feature` -> `login.feature`).
- Any authority region containing a `GAP` is dropped without emitting its
  tokens. If the joined authority-region tokens or the host tokens
  gap-tolerantly match a home, `Users` or `Documents and Settings` home marker
  (including the homePrefix form ending before a `GAP` with remaining tokens),
  the hidden authority still counts as a home root: a visible `@` is a marker
  boundary, so split the joined authority-region tokens and host tokens on
  every visible `@` and test each part gap-tolerantly as a standalone candidate
  (trailing visible dots/spaces and `GAP` tokens allowed; empty parts ignored).
  A synthetic home segment is prepended after the dropped authority before the
  path tokens, so empty, `GAP`-only and whitespace segments are skipped, dot
  and `..` resolution runs with home-root protection, drive/file and
  `mnt`+letter removal run first, and the home pair then drops the next
  surviving path segment as the user.
  Examples: `file://Use\u0007rs/alice/proj/login.feature`,
  `file://h\u0007ome/alice/proj/login.feature`,
  `//Use\u0007rs/alice/proj/login.feature`,
  `file://Use/rs\u0007@localhost/alice/proj/login.feature`,
  `file://alice@h\u0007ome/alice/proj/login.feature`,
  `file://Use\u0007rs@localhost/alice/proj/login.feature`,
  `file://h\u0007ome@localhost/alice/proj/login.feature`,
  `//Use\u0007rs@localhost/alice/proj/login.feature` and
  `file://alice@h\u0007ome@localhost/alice/proj/login.feature` ->
  `proj/login.feature`; pipeline-order
  `file://Use\u0007rs/../alice/proj/login.feature`,
  `file://Use\u0007rs/./alice/proj/login.feature`,
  `file://Use\u0007rs/C:/alice/proj/login.feature`,
  `file://Use\u0007rs/\u0007/alice/proj/login.feature` and
  `file://Use\u0007rs@localhost/../alice/proj/login.feature` ->
  `proj/login.feature`; `file://h\u0007ome/proj/login.feature` ->
  `login.feature` with parts `['login.feature']`; `file://Use\u0007rs`,
  `file://Use\u0007rs/alice` and `file://Use\u0007rs@localhost/alice` -> `""`;
  and the accepted over-drop
  `file://Use\u0007rs/share/proj/login.feature` -> `proj/login.feature`. The
  existing hidden-authority forms
  `file://alice\u001b[0@localhost/home/alice/proj/login.feature` and
  `file://<user>\u001b[0@localhost/home/<user>/proj/login.feature` still
  display `proj/login.feature` because the CSI consumes `@`, so no visible `@`
  boundary applies and their authority tokens/host do not match a home marker.
- Dot and `..` resolution protects a home root; gap-aware home markers accept
  trailing Windows dots and spaces; adjacent home segments are removed;
  `mnt`+letter removal runs after drive/file removal (for example
  `file:///C:/mnt/c/Users/<user>/proj/login.feature` displays
  `proj/login.feature`); drive tokens require a visible colon.
- Absolute and `file:` forms emit canonical decoded visible text:
  `file:///home/<user>/proj/caf%C3%A9.feature` -> `proj/café.feature`,
  `file:///home/<user>/proj/login%20x.feature` -> `proj/login x.feature`,
  `file:///home/<user>/proj/%68ello.feature` -> `proj/hello.feature`,
  `file:///home/<user>/proj/%C3%28.feature` -> `proj/%C3(.feature`,
  `file:///%2525252568ome/<user>/proj/login.feature` ->
  `proj/login.feature`, and
  `file://alice%5C%40localhost%5Chome%5Calice%5Cproj` -> `proj`
  (`parts: ['proj']`). Invalid literal bytes stay literal (`%FF`,
  `%E0%80%80`; `%C3%28` becomes `%C3(`), and the emitted absolute display uses
  the last part equal to `features` or the last three redacted parts, drops
  leading scheme-like parts, joins with `/`, and is `""` when nothing remains;
  it is single-line with no controls.
- Relative paths are never home/drive/file/dot-redacted; they are
  canonicalized/trimmed (controls/escapes stripped, backslashes normalized,
  valid percent escapes decoded, edge whitespace trimmed), and return
  byte-identical only when the canonical visible text equals the input.
  Examples: `features/caf%C3%A9.feature` -> `features/café.feature`,
  `features/login%20x.feature` -> `features/login x.feature`,
  `features\login.feature` -> `features/login.feature`,
  `.\features\login.feature` -> `./features/login.feature`,
  `home/alice/\u0007proj/login.feature` -> `home/alice/proj/login.feature`,
  `home/\u0007alice/./proj/../login.feature` ->
  `home/alice/./proj/../login.feature`,
  `C:Users/\u0007alice/proj/login.feature` ->
  `C:Users/alice/proj/login.feature`,
  `features/file:\u0007home/alice/proj/login.feature` ->
  `features/file:home/alice/proj/login.feature`, `a\u0007/b` -> `a/b` and
  `a\u0007/Users/alice/proj/login.feature` ->
  `a/Users/alice/proj/login.feature` (the `GAP` never supplies a colon).
  Clean relative canonical text returns byte-identical, including
  `features/login.feature`, `./features/login.feature`,
  `home/<user>/proj/login.feature`, `features/%FF.feature`,
  `http://host/path` (scheme-like relative output is not passed through the
  absolute leading-marker guard) and `""`. Concrete `file:` scheme forms
  without a slash are absolute/file forms: `file:home/<user>` -> `""` and
  `file:home/<user>/proj/login.feature` -> `proj/login.feature`.
- `analyzePath` returns `{ absolute: false, path, parts: [] }` for relative
  forms and `{ absolute: true, path, parts }` for absolute forms, where `path`
  is the canonical visible text after repeated leading `file:` scheme removal,
  backslash normalization and trimming, and `parts` is the redacted segment
  list. For example `file:///home/<user>/proj/login.feature` returns
  `{ absolute: true, path: '///home/<user>/proj/login.feature', parts:
  ['proj', 'login.feature'] }`, and
  `file://alice%2Fbob%40localhost/login.feature` returns `path:
  '//alice/bob@localhost/login.feature'` with `parts: ['login.feature']`.
  The leading-marker guard applies only to absolute display output; relative
  output is never passed through it.
- The same display URI is used on every exposed surface: summary `uri`,
  manifest failure `uri`, GitHub `file=` and generic CI locations, Markdown
  and `--index` bodies, report display and copied-failure URIs, baseline URIs
  (re-normalised when read), step-definition `source` and HTML
  `definitionSource` labels, and `--details` environment de-homing. Decoded
  display URIs may contain spaces or Unicode; GitHub's workspace `file=`
  mapping is best-effort (see `CI.md`).
- `ReportModel` raw URIs and raw envelopes, manifest and history stay raw, and
  compatibility sidecar raw URIs stay unchanged. With `redactPaths` absent or
  false, attachment or log bodies are never scrubbed; with `redactPaths: true`,
  report presentation text and plain, log, HTML, JSON, uri-list and CSV
  attachment bodies are redacted only at the presentation boundary while raw
  envelopes and attachment bytes stay unchanged. Stored baseline URIs are
  re-normalised through `displayUri` when compared, so not every old baseline
  is a different identity: mismatches arise where the fallback feature changed
  or the old display text differs after re-normalisation, and old baseline
  fallbacks may still render stale user-name text until re-baselined with
  0.9.0; there is no automatic migration. Display-path extraction is not
  exported as a standalone package API.

The legacy adapter canonicalizes and redacts a URI through
`analyzePath` before the summary sees it, so the shared canonicalization,
terminal/control state machine, authority/UNC/backslash, encoded-drive and
home/dot rules apply first.
For an absolute path or file URL it applies the same analysis and `/features/`
marker, but an
absolute path without a `features` segment becomes its last segment
(`file:///home/<user>/proj/login.feature` becomes `login.feature`), and a
missing URI or a path with no remaining segment becomes
`features/legacy-N.feature` (N is the zero-based feature index). A relative URI
is already canonicalized relative text from the shared analysis; the adapter
removes a leading `./` and keeps the rest (falling back when empty). The
examples above therefore describe Messages input and `displayUri`; legacy
output is the display form of that normalised value. The report model keeps raw URIs for provenance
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
automatic baseline migration. Other stored baseline URIs are re-normalised
through `displayUri`, so a mismatch arises only where the fallback feature
changed or the old stored display text differs after re-normalisation; old
baseline fallbacks may still render stale user-name text until re-baselined.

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
  scheduling, `.eml` draft or logo; by default the report basename (or the
  no-report note) is the only path-like content. Every email carries the shared
  `h2{overflow-wrap:anywhere}` base style rule (27 B) so the failed-section
  heading wraps anywhere; metadata-free/off/empty defaults equal the new
  default output, while emails rendering a non-empty metadata block stay
  byte-identical. `--email-errors` /
  `includeErrors` opts in to one short unredacted failure snippet per listed
  failed row, which can contain paths or tokens by default; `--redact-paths` /
  `EmailOptions.redactPaths` opts in (off by default) to path-token redaction
  of them before the 200-code-point cap (`[redacted-path]` when empty or
  unstable; path-only, no secrets/OCR/relative paths or network URLs; `file:`
  URL paths are in scope).
  `--email-meta` / `includeMetadata` opts in to sanitized, escaped plain-text
  `--meta` entries with no links; those values remain unredacted too, and no
  git, environment or CI metadata is probed.
- PDF export is opt-in, Chromium-only and file-only. It is A4 portrait by
  default, Letter via `--pdf-format letter`/`format: 'letter'`, or custom paper
  dimensions via `--pdf-paper <width>x<height>`/`paper: { widthMm, heightMm }`
  (millimetres 30 to 5000 each, up to two decimals, mutually exclusive with
  format, orientation follows width × height; narrow custom paper may wrap or
  clip wide matrices), with opt-in `--pdf-header`/`header` (escaped/capped
  title, default `Tolkira report`), `--pdf-page-numbers`/`pageNumbers`
  (language-neutral `pageNumber`/`totalPages` footer) and `--pdf-footer <text>`/
  `footer` (literal escaped/capped footer text, off by default, empty treated as
  off, text left/page numbers right when composed), opt-in `--pdf-tagged`
  (off by default, needs `--pdf`, Chromium best-effort tagged PDF structure on
  supported Playwright/Chromium versions with no silent untagged fallback) and
  has no CLI filter, named landscape option, PDF-only logo or PDF-only Trends;
  it needs a separate project-local engine and browser install. `--pdf-tagged`/`tagged` is
  Chromium-only best-effort structure, not a PDF/UA, WCAG or accessibility
  compliance claim; it does not guarantee reading order, alt text, headings,
  lists, tables, links, attachments or screen-reader behavior, report HTML
  markup is not automatically remediated and manual reading-order/screen-reader
  validation is required; tagged PDFs add Chromium structure data and are often
  substantially larger (measured +26.9% on the fixture and +26.4% to +140.8% on
  the five host inputs; see `docs/DROP-IN-VALIDATION.md`), so they can trigger
  the advisory `--max-size` PDF size warning with no cap. A successful PDF
  write also gets the advisory PDF size warning when the written PDF is above
  the shared `--max-size`
  (default 10 MB) threshold, on stderr after the report HTML warning and before
  the skipped-attachment warning; there is no hard cap, abort, discard or
  streaming, and `renderPdf` stays silent and returns bytes.
  The default Chromium launch stays unsandboxed (`chromiumSandbox: false` /
  `--no-sandbox`); opt-in `--pdf-sandbox` / `chromiumSandbox: true` enables the
  Chromium OS sandbox as defense-in-depth with no silent fallback, fails clearly
  as root or in an unsupported container, and needs a non-root user with Linux
  sandbox support (verified with unprivileged user namespaces) and a permitting
  runtime policy; Windows/macOS use their OS sandbox. See [`PDF.md`](PDF.md).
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
