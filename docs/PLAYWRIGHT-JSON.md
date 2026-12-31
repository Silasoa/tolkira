# Playwright JSON (native adapter)

Tolkira reads the Playwright JSON reporter directly. This is a **basic** input
mode with real Playwright structure: projects, files, describe levels, retries,
nested steps, tags, annotations, attachments and run-level errors. It does not
replay Playwright's HTML report or open a trace viewer.

## Usage

```shell
PLAYWRIGHT_JSON_OUTPUT_NAME=report.json npx playwright test --reporter=json
tolkira report.json --out reports/report.html
```

You can mix Playwright JSON with Cucumber legacy JSON, Messages and JUnit XML in
one report:

```shell
tolkira reports/ --out report.html
```

A directory is scanned recursively; the same file passed explicitly and through
its directory is included once.

## Detection

`detectInput` stays pure. A JSON object is Playwright when all of these hold:

- it is a non-array object;
- `config` and `stats` are objects;
- it owns a `suites` key (even when the value is malformed) or has an `errors`
  array.

A report with `config` and `stats` but no `suites` key and no `errors` array is
still unsupported JSON. Malformed JSON keeps the existing parse error. A
malformed `suites` value is routed to the Playwright adapter and fails with a
file-specific `Invalid Playwright JSON in <file>` error, never as a generic
unsupported input and never with a partial report.

## Mapping

| Playwright | Report |
| --- | --- |
| project name | feature in the default `project` mode; falls back to `projectId`, then the file path when the report has no project |
| file + describe path | rule in the default `project` mode, for example `checkout.spec.ts › cart › payment`; in `file` mode rules are the describe path, falling back to the file |
| spec title (minus trailing `@tags`) | scenario name |
| one spec test in one project | one scenario |
| each result | one attempt, and every earlier result an earlier-attempts entry; the last result in array order is the final result when `retry` is missing or equal, otherwise the highest `retry` is final |
| `result.retry` | raw attempt index (zero-based); the HTML shows `Final attempt` for a retried scenario with earlier attempts and `Attempt: retry + 1` (for example `Attempt: 2`) for a single-attempt scenario without earlier attempts |
| nested result steps | flat steps in order, deeper levels prefixed with `›` |
| `result.error` / `errors` | failed step message, snippet and relative location |
| spec tags and known annotations | `@tag`, `@skip`, `@fixme`, `@fail`, `@slow` |
| every annotation | `Annotation: <type> - <description>`, or `Annotation: <type>` without one |
| `stdout` / `stderr` | `text/plain` and `application/octet-stream` attachments |
| run-level `errors` | one failed `Playwright` feature, one scenario per error |

In the default `project` mode, features use `playwright://<idPrefix>/<project>`
and a report with neither a project name nor a project id uses
`playwright://<idPrefix>/file/<normalised-file>`; `file` mode uses
`playwright://<idPrefix>/<project › file>/<file>` with a project and keeps the
`file/` route without one (see Grouping below). Playwright always creates
these real feature identities, so it is not affected by the featureless
Messages synthetic-feature fallback (Tolkira 0.9.0 or newer). Each scenario keeps the spec
file as its URI, so directory merging and provenance stay per file. The spec
(test) line, not the describe line, becomes render metadata: the scenario
summary shows `file:line` (`movie-list.spec.ts:3`), so a project feature that
spans several spec files still gives each test its own source. The feature
source label appends the line only when the feature has one file and every
scenario agrees on one positive line; otherwise it keeps the file, the file
count or nothing, and never a trailing colon. A missing or zero `spec.line` and
a run-level error pseudo-pickle have no line. Without `--details`, the line is
not part of the JSON summary, manifest, CI text or email; with `--details` the
JSON summary scenario, manifest failure rows and source-aware GitHub/generic CI
annotations add positive `line`/`column` when the test has them, while email
adds no source-location fields (by default it adds no filesystem paths;
`--email-errors` snippets are unredacted producer text by default and are
path-redacted only with `--redact-paths` / `EmailOptions.redactPaths` before
the 200-code-point cap; `--email-meta` metadata values remain unredacted and
may contain producer text with paths) and Azure/Markdown CI carry no source
line. When a
spec omits `file`, its scenario URI uses the enclosing suite's file and, in the
default `project` mode, so does its rule name; an explicit spec `file` still
wins.
In the default `project` mode, without a project the feature name follows that
inherited file and with a project the project is the feature grouping; `file`
mode is described under Grouping below.

### Grouping (`--playwright-group-by` / `playwrightGrouping`)

By default (`project`) one feature groups each Playwright project, or each file
when a test has no project; rules keep the `file › describe path` shape. The CLI
accepts `--playwright-group-by project|file` (exact lowercase; an invalid, empty
or missing value exits 2 before reading inputs or writing output). The file APIs
(`generateReport`, `renderReport`, `summarizeReport`) accept
`playwrightGrouping?: 'project' | 'file'` on `BaselineRenderOptions`;
`CucumberHtmlStream` and the compat shim do not accept it (the compat shim warns
that the unknown `playwrightGrouping` option is ignored). An invalid API value
rejects before inputs are read, and the option only affects Playwright inputs.

With `file`, each project+file pair becomes its own feature named
`project › file` (or just the file when there is no project), with a
deterministic feature URI keyed by both project and file. Rules use the describe
path joined by ` › ` (`cart › payment`), falling back to the file when there is
no describe. Specs without `file` inherit the enclosing suite file for the
feature name and scenario URI, an explicit spec `file` still wins, a spec run in
several projects yields one feature per project+file, and run-level errors stay
the Playwright errors feature. Scenario URI, file, line, tags and summary order
stay unchanged; summary `feature`, HTML feature grouping and baseline identity
reflect the chosen mode. Switching `--playwright-group-by`/`playwrightGrouping`
changes feature names and identity, so a baseline needs the same grouping mode
on both sides; re-baseline (regenerate the summary) when switching modes. Default
`project` mode output stays byte-identical.

### Status

The final result, together with `test.status` and `test.expectedStatus`, drives
the scenario. When `retry` values are missing or equal, the last result in array
order is the final one; with distinct retry values the highest retry is final.
A full attempt and timestamp tie between two starts for one scenario selects the
later start, so the report and summary use the same final attempt. A skip marker
never overrides a failed or passed final result.

- passed -> passed;
- failed, `timedOut` or `interrupted` -> failed; the status is never treated as
  passed;
- `test.status: "flaky"` with a passed final result -> passed, plus `@flaky`;
  the report (HTML/PDF) shows a localized `flaky` badge and the run metadata a
  separate count such as `1 tagged @flaky`, while the default JSON summary, CI
  text and email keep the passed status and only the tag. With `--details` the
  JSON summary adds the shared flaky-proxy fields (`flaky` run count and
  scenario `flaky: true`) plus the scenario `retries` detail count, without
  changing the status. This is a tagged `@flaky` count, not a computed flake
  rate or detection; a failed or unexecuted tagged scenario also counts, and
  inherited tags badge every affected row;
- `test.status: "expected"` (or `expectedStatus: "failed"`) with a failed,
  timed-out or interrupted final result -> an expected failure: all step results
  are passed, the error text sits in the scenario description, and the scenario
  carries `@expected-failure`;
- an unexpected pass -> one synthetic failed step and `@unexpected-pass`; a
  passed final result under `expectedStatus: "skipped"` also takes this branch;
- an expected skip does not take the expected-failure branch; a failed final
  result wins over the skip marker and renders failed with its error;
- a skipped final result -> one synthetic skipped step, so the scenario stays
  visible and counts as skipped; its summary entry has `executed: true` and
  `status: "skipped"`;
- a test marked `skipped` (in `test.status` or `test.expectedStatus`) with no
  result -> the same synthetic skipped step;
- a non-skipped test with no results -> an empty started attempt, visible as
  unexecuted, not passed and not skipped.

A zero `testRunStarted`, `testRunFinished` or per-scenario `startedAt` timestamp
is unknown; the report omits that date instead of showing 1970-01-01, and a real
non-zero timestamp keeps the existing localized date. The default JSON summary,
CI text and email carry no run date and are unchanged; with `--details` the
JSON summary adds input-derived `startedAt` (earliest start) and `finishedAt`
(latest finish), omitting absent, zero or malformed timestamps, while CI gains
only its normal source locations (GitHub/generic) and Markdown detail lines:
CI text still carries no run date and email stays unchanged.

A failed result with steps but no step error keeps the ordinary steps and appends
one synthetic failed `Error` step. A test with no steps gets one synthetic step
carrying the final status and `result.duration`. Step durations are exclusive:
a parent step's duration minus its children's durations. When the visible steps
sum to less than `result.duration`, one explicit `Playwright overhead` step
carries the residual, so the scenario duration equals `result.duration`. Hidden
Playwright time is never folded silently into a child step. The HTML report
labels the summed run value `Test time` and the matrix column `Scenario time`;
neither is wall-clock time.

### Errors

When `result.errors` is non-empty it is the failure source and every entry is
concatenated; otherwise `result.error` is used. Playwright often repeats the
same failure in both places, so this avoids showing it twice. Within an error
the message is `message`, then `value`, then `stack`. The snippet follows, then
a source location relative to the input file's directory or the process working
directory; a path outside both uses only its basename. A location line is
appended only when neither the message nor the snippet already contains that
location as a complete token, so `file:1` does not match inside `file:12`, and
two errors keep their own locations. ANSI and C0/C1 control
codes are stripped, and absolute local paths in the message, value, stack and
snippet are replaced by a relative path or basename. That includes common POSIX
roots (`/Users`, `/home`, `/tmp`, `/var`, `/opt`, `/etc`, `/usr`, `/private`,
`/mnt`, `/srv`, `/root`, `/workspace`, `/builds`, `/app`, `/data`, `/github`),
while normal text and URLs stay intact. No absolute local path under these
roots remains in Playwright error text; paths outside the list are not
scrubbed. Default Playwright error text keeps this existing scrub, and
annotation descriptions and `stdout`/`stderr` payloads stay raw user-supplied
text without path scrubbing.

With the opt-in report option `redactPaths: true` (CLI `--redact-paths`, off by
default), the shared presentation path redaction also applies to Playwright
failure/error step messages, earlier attempts and `stdout`/`stderr` attachments
at the model/summary boundary, without changing the default error scrub,
attachment bytes/counts/names/media or default report bytes. Playwright
annotation and scenario descriptions remain raw and out of scope. The opt-in
step is idempotent on already scrubbed error text and uses the same path-only
limits (no secrets/OCR; relative paths and network URLs with non-`file:`
schemes stay unchanged while `file:` URL paths are in scope; bare slash-led
tokens with at least two segments and space-continued path-like words are
shortened as documented in `SECURITY.md`).

## Attachments

Playwright attachments have `name`, `contentType` and either a base64 `body` or a
`path`.

- A non-empty `body` wins and is embedded with its declared content type.
- An empty `body` falls back to `path`.
- A relative `path` is resolved against the input file's directory first, then
  the process working directory. An absolute `path` is used as given. By default
  the allowed roots are those two directories (the input folder and cwd).
- `--attachment-root <dir>` (repeatable) on the CLI and
  `attachmentRoots: string[]` on the file APIs and compat shim replace those
  default roots. Each root must name an existing directory; it is resolved
  through `realpath`, relative roots resolve from cwd, and duplicate roots are
  deduplicated in first-seen order. `attachmentRoots: []` is valid and denies
  every path attachment while inline bodies still embed. Invalid root entries,
  a non-array value, or an empty `--attachment-root` CLI value fail before any
  input content is read and write nothing; CLI invalid values exit 2 and name
  `--attachment-root`.
- Only the final path component is `lstat`-checked. Parent symlinks are followed
  by `realpath`, and the resolved target must be a regular non-symlink file
  inside an allowed root by path segments (a sibling sharing a path prefix is not
  contained). A configured root that is itself a symlink resolves to its target
  directory. Relative candidates are lexically normalised with `path.resolve`
  before `lstat`/`realpath`; absolute candidates keep their spelling and follow
  OS `realpath` order, including `..` after a symlink component. Symlinks,
  missing files, non-regular files, URL schemes (`http:`, `https:`, `file:`) and
  UNC/device paths (`\\`, `//`) are skipped without reading; non-local paths are
  rejected before any filesystem access even when they spell inside a root.
- The file is opened, then sized and read through that descriptor, so a size
  check cannot be invalidated by a path change. A file above 50 MB fails
  generation; the running total is capped at 100 MB. No partial report is
  written.
- `text/markdown` becomes `text/plain`, so `error-context.md` renders as escaped
  readable text instead of a binary download.
- Playwright trace attachments (`name: "trace"`,
  `contentType: "application/zip"`) are skipped. Other zip bodies stay ordinary
  attachments.
- `stdout` and `stderr` text entries become `text/plain`; base64 buffer entries
  become `application/octet-stream` and are never interpreted as HTML.

The process working directory root supports the common CI layout where
`reports/results.json` and `test-results/` are siblings. It is taken from the
process, never from report data. By default, a report input controls the
attachment path, so any regular file under either default root can be embedded:
keep the input and its attachment tree trusted, or pass `--attachment-root` /
`attachmentRoots` to bound reads (or run generation in a container that limits
the roots). A layout where the JSON and the referenced files live in unrelated
trees needs an explicit root when they should be embedded; otherwise those path
attachments are skipped, while inline attachments still work. The one-file
decision and its revisit trigger are in
[ADR 0006](adr/0006-inline-attachments.md).

### Skipped attachment count, names and reasons

A final-attempt path attachment is skipped once when it is non-local (URL
scheme, UNC or device path), missing, unreadable, not a regular file (including
a symlink), or resolves outside every allowed root (by default the input file's
folder and the working directory; or only the configured
`--attachment-root`/`attachmentRoots` list when supplied). An explicit empty
API/compat root list (`[]`) makes every path attachment outside. The run-level
count is exposed as `skippedAttachments` by `generateReport` and written as one
stderr warning whenever the CLI generates a report. The count includes missing,
unreadable, non-regular and non-local paths.

The report shell shows the localized count notice and points to the affected
scenarios on the Report tab. An affected scenario's detail shows the same count
plus up to three sanitized attachment names with their own reasons, for example
`checkout.png - missing`, and states how many more were skipped. Names are
stripped of ANSI/OSC, bidi and control characters, then reduced to their last
path segment, whitespace-collapsed and capped at 120 characters with
`attachment` as the fallback. Playwright may give several attachments the same
automatic name, such as `screenshot`, so the list can repeat a name without
losing an entry. No absolute path is stored or rendered. The list is part of the
static HTML, prints, and fits at 320 px; no client JavaScript is involved.

Earlier attempts and synthetic Playwright error scenarios carry zero; only the
final attempt's path attachments are inspected for this notice. The
retry-evidence probe runs without skip diagnostics, so an earlier outside-root
path never raises the run-level count. The scenario notice appears only for a
positive count and leaves the run-level notice in place.

These never count:

- an attachment with a non-empty inline body;
- a trace zip or an earlier-attempt attachment, except the one retry-evidence
  image described below;
- a relative path that misses the input folder but resolves inside the working
  directory when the working directory is an allowed root; with explicit roots
  that exclude cwd it is skipped as outside and counted.

Multiple inputs are summed; a duplicate input removed by the content hash is
counted once. Without `--details` the JSON summary, CI text and exit codes are
unchanged; `--details` adds the count-only `warnings.skippedAttachments` field
to the JSON summary (no names, paths or configured roots).

### Earlier attempts

Every `testCaseStarted` stays in the index, but the final result remains the
scenario, summary and history result. A retried scenario renders a collapsed
`Earlier attempts` block with up to three executed earlier starts in input
order, each with status, duration and its first failure message. The summary
reads `3 of 5` when more exist. The block is native `<details>`, escaped,
printed with the other details and needs no client JavaScript. A retried
scenario's scenario detail and incident metadata show `Final attempt` instead
of `Attempt: <n>`; scenarios without earlier attempts keep `Attempt: <n>` and
earlier attempts keep their positional labels and order.

Earlier images are deliberately bounded:

- only a single-input Playwright report qualifies; merged reports show the
  text without an earlier image;
- final attachments are planned first across all scenarios;
- at most one image per report is read, from the first failed displayed earlier
  attempt, and only when the final attachments leave at least 10 MB of the
  100 MB attachment cap;
- the image must fit a separate 10 MB retry-evidence budget; an oversized or
  unreadable candidate is omitted without failing the run;
- the declared media type is re-applied after a path read and the normal root,
  symlink, media-type and size checks still run.

Earlier images are excluded from the summary attachment counts and bytes, the
JSON summary, CI text, email and history. Messages inputs expose no earlier
image, and earlier failure text is not part of the search index. Expected
failure retries can show their raw earlier failures.

## Run-level errors and empty runs

A report with no suites but a non-empty `errors` array becomes a failed
`Playwright` feature; this keeps a crashed or misconfigured run from looking
empty. A report with no suites, no errors and zero stats is a valid empty run
and renders zero scenarios.

## Basic-mode limits

- No trace viewer, Playwright HTML-report replay or trace zip reading. Trace zip
  attachments are skipped and do not count towards the attachment budget.
- An embedded video attachment uses the existing inline video element only.
- The final attempt is the visible scenario result; earlier attempts supply the
  attempt count and a report-only evidence block, not separate scenario rows.
  When `retry` values are missing or equal, the last result is final.
- The usual Tolkira limits apply: 100 MB total input, 50 MB per attachment and
  100 MB total attachments, plus the 10 MB retry-evidence budget described
  above.
- Playwright annotation descriptions are HTML-only. Playwright producer
  metadata (`Playwright <config.version>`) renders in HTML and, with
  `--details`, is exposed as `environment.producer` in the JSON summary; the
  schema stays version 2.
- Playwright's JSON schema is not a formal versioned contract. Missing optional
  fields are tolerated, but malformed `suites`, `specs`, `results` and
  attachment types fail with a file-specific error.

