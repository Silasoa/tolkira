# CI output

Tolkira can format the same stable summary it uses for `--json` as CI text.
The formatter is offline and deterministic: it reads the in-memory summary,
makes no HTTP, Git or telemetry request, and emits the same bytes for the same
input and options. `--ci generic`, source-aware `--details` annotations, Markdown
`--details` detail lines, baseline named lists (HTML panel, JSON and Markdown
sections), the report change filter and the Markdown artifact index require
Tolkira 0.9 or newer. The aligned CI labels (`Test time` in Markdown,
`scenarios with results` in GitHub, Azure and generic) and the history
`revision` field also require Tolkira 0.9 or newer.

```shell
# GitHub Actions annotations on stdout
tolkira test-results/ --ci github

# Azure DevOps logging commands on stdout
tolkira test-results/ --ci azure

# Generic plain-text annotation lines on stdout
tolkira test-results/ --ci generic

# Markdown on stdout
tolkira test-results/ --ci markdown

# Markdown in a standalone file, with or without HTML
tolkira test-results/ --ci markdown --ci-out tolkira-summary.md
tolkira test-results/ --out report.html --ci markdown --ci-out tolkira-summary.md

# Write all outputs, then exit 3 when failed, undefined or ambiguous matched
tolkira test-results/ --out report.html --fail-on failed,undefined,ambiguous

# Report, PDF and CI file in one run; confirmations go to stdout
tolkira test-results/ --out report.html --pdf report.pdf \
  --ci markdown --ci-out tolkira-summary.md

# Markdown artifact index, alone or with other outputs
tolkira test-results/ --index index.md
tolkira test-results/ --out report.html --manifest run.json --index index.md
```

| Option | Meaning |
| --- | --- |
| `--ci github` | Print GitHub Actions workflow commands to stdout. |
| `--ci azure` | Print Azure DevOps logging commands to stdout. |
| `--ci generic` | Print deterministic generic `tolkira:` annotation lines to stdout (0.9 or newer). |
| `--ci markdown` | Print a deterministic Markdown summary to stdout or `--ci-out`. |
| `--ci-out <file>` | Write the Markdown summary to a standalone file instead of stdout. Requires `--ci markdown`. |
| `--index <file>` | Write a Markdown artifact index with the Markdown CI body and relative RFC 3986 links to the run's outputs, including a requested manifest. |
| `--fail-on <statuses>` | Write all non-manifest outputs and stdout unchanged (the manifest alone gains optional `gate`), then exit 3 when a listed status matches an executed scenario or the overall run status. |
| `--title <text>` | Report title; also the Markdown heading, escaped so it stays one inert heading. |
| `--logo <file>` | Embed a logo in the HTML report. Requires `--out`. |

`--ci` does not require `--out`. Without `--ci-out`, the CI text is the only
thing on stdout, so a redirect or a step summary receives clean output.
`--json` and `--ci markdown` share stdout only with `--ci-out`; GitHub, Azure
and generic annotations always own stdout and reject `--ci-out`.

## GitHub Actions

Repository CI (this repository's `.github/workflows/ci.yml`, separate from the
`--ci` output contract): Linux runs the browser gate as three parallel
Playwright project jobs (`chromium`, `firefox`, `webkit`), each installing only
its own engine; macOS runs WebKit in `e2e-macos` plus the build, `npm pack` and
global tarball install smoke. Docs-only changes skip the browser jobs
(`**/*.md` or `openspec/**`) through the `changes` job and
`scripts/change-scope.mjs` while `hygiene`, `check`, `check-windows`, `package`
and `workflows` still run;
`workflow_dispatch` always runs the browsers. Release tags keep the full
release gates in `.github/workflows/release.yml` (all three engines, unfiltered
`npm run test:e2e`). A dedicated container install smoke runs on the checked
tarball off the pull-request path; see
[Container install smoke](#container-install-smoke).

GitHub only reads workflow commands from stdout. Run `--ci github` as a normal
step and do not redirect its stdout:

```yaml
- name: Cucumber annotations
  if: always()
  run: npx tolkira test-results/ --ci github

- name: Cucumber job summary
  if: always()
  run: npx tolkira test-results/ --ci markdown >> "$GITHUB_STEP_SUMMARY"
```

The first step adds an error annotation for every failed, undefined and
ambiguous scenario and a notice for executed skipped, pending and unknown
scenarios. A final `::notice title=Tolkira::` line reports the exact scenario
counts and the unexecuted count with the wording `N scenarios with results:`
(for example `3 scenarios with results: 1 passed, 1 failed, 1 skipped, 0
unexecuted`; a run with only unexecuted scenarios says `0 scenarios with
results: 2 unexecuted`). An empty run produces one `No scenarios` notice; when
the run status is failed, the run error is emitted before it.
Unexecuted scenarios are counted, never annotated individually. When the run
status is failed but no scenario produced an error, for example because a
global hook failed, Tolkira emits one
`::error title=Tolkira::Run failed: ...` annotation and marks the final notice
as `run failed`.

The second step appends Markdown to the job summary. Use `>>`, not `>`, so the
content from earlier steps survives. Do not point `--ci-out` at
`$GITHUB_STEP_SUMMARY`: `--ci-out` replaces the whole file atomically, while
`>>` appends. `--ci-out` is for a dedicated Markdown file, a GitLab artifact or
a later upload step.

GitHub mode caps at 50 error annotations and 20 notice annotations. When a cap
is hit, one `::notice title=Tolkira::<N> more annotations omitted` line states
the remainder, and the final count notice keeps the exact totals. GitHub
Enterprise Server applies its own limits to notice annotations; individual
annotations can be dropped there, but the final count notice still carries the
exact numbers.

Without `--details`, annotations carry no `file=`, `line=` or `col=` property:
the feature, scenario name and first failure message provide the identity, and
scenarios that share a feature and name are indistinguishable in annotations.
Featureless Messages scenarios use the synthetic feature fallback from the JSON
summary (grouped by raw pickle URI or one shared fallback key, named
`displayUri(uri)` or `Feature` when the display URI is empty, Tolkira 0.9.0 or
newer), so annotations, Markdown and the summary agree and never carry an empty
feature name. A real feature with a missing, empty or whitespace-only name uses
the same fallback resolved from its feature document, so its annotations also
never carry an empty feature name.
With `--details`, a scenario that has a non-empty display URI and a positive
line adds source properties in fixed order
`file=<display URI>,line=<line>[,col=<column>],title=<title>` for both errors
and notices (`col` only when the producer supplied a positive column). The
`file=` value is the report-relative, de-homed display URI, never an absolute or
cwd path. Decoded display URIs may contain spaces or Unicode; GitHub's
workspace file mapping from that display URI is best-effort, and a shortened,
spaced or outside path may not resolve to a file in the workspace. Scenarios
without a valid positive line or with an empty URI keep the location-less bytes.
JUnit inputs never invent a line.

The feature + scenario identity in an annotation title and the `file=` property
are each capped at 200 Unicode code points and followed by a literal `[truncated]`
marker outside the escaped data when cut; the first failure message is capped at
4,000 code points, before GitHub escaping, and a surrogate pair is never split.
The exact counts stay complete. All GitHub annotations strip ANSI/OSC sequences,
bidi marks and C0/C1 controls except CR/LF and the Unicode line separators
U+2028, U+2029 and U+0085 before truncation. Property values escape `%` as
`%25`, CR as `%0D`, LF and those line separators as `%0A`, `:` as `%3A` and `,`
as `%2C`; message text escapes `%` as `%25`, CR as `%0D` and LF or line
separators as `%0A`. A `::` or newline in untrusted text therefore cannot start
a second workflow command; ordinary text bytes stay unchanged.

## Azure DevOps

Azure Pipelines reads logging commands from stdout. Run `--ci azure` in a step
that also runs after a failure, and let the command own stdout:

```yaml
- script: npx tolkira test-results/ --ci azure
  condition: succeededOrFailed()
  displayName: Cucumber annotations
```

Tolkira emits `##vso[task.logissue type=error]` for every executed failed,
undefined and ambiguous scenario, with the feature, scenario and first failure
message (`Feature: Scenario — message`). Executed skipped, pending and unknown
scenarios become `##vso[task.logissue type=warning]Feature: Scenario was
<status>`. A failed run status without a scenario-level error adds one
`##vso[task.logissue type=error]Run failed: ...` command. The final
`##[section]Tolkira:` line states the exact counts and the unexecuted total
using `N scenarios with results:` (for example `2 scenarios with results: 1
passed, 1 failed; 0 unexecuted`); an all-unexecuted run says `0 scenarios with
results; 2 unexecuted`, an empty run says `No scenarios`, and a run-level
failure appends `; run failed`.

Unexecuted scenarios are counted, never annotated. Azure mode caps error
commands at 50 and warnings at 20; one warning line states the total omitted.
All emitted commands (up to 50 errors and 20 warnings) reach the job log, but
Azure's Issues view may list at most 10 issues per severity; use the log, the
final section or the JSON summary for the complete picture. Each complete
dynamic message first has ANSI sequences and C0/C1 controls including CR
stripped, is truncated at 4,000 code points, and then has the remaining `%`,
`]`, LF and Unicode line separators (U+2028/U+2029) escaped as `%AZP25`, `%5D`
and `%0A`, so every command stays one inert line. A message of many `%`
characters can grow to roughly 24 KB after escaping; Azure's per-line limit is
provider-specific, so the 4,000 limit counts code points, not bytes.

Tolkira emits no `##vso[task.complete]` command and no `sourcepath`: the summary
URI is report-relative and would mislead Azure's file mapping. Azure annotations
stay location-less under `--details`. It emits no task-result command itself,
but Azure may still mark the step failed because
`type=error` logging commands can fail a step. Without `--fail-on`, the CLI
exit code stays 0 even when tests fail. Publish the report and other artifacts
in a later step with
`condition: succeededOrFailed()` so a failed annotation step cannot skip them,
and read the final section, the annotations or the JSON summary for the test
outcome.

Azure DevOps Server versions can parse logging commands differently; stdout is
the contract. The format is documented and unit-tested, not live-tested against
an Azure pipeline. `--ci-out` is Markdown-only, so `--ci azure --ci-out` is a
usage error, and `--json --ci azure` is rejected because both write to stdout.

## Generic annotations

`--ci generic` prints one deterministic plain-text line per executed non-passing
scenario and a final summary line. It is provider-neutral for CI systems without
a dedicated workflow-command syntax:

```text
tolkira: error: features/checkout.feature:6:3: Checkout: pays by card: Expected 200, got 500
tolkira: warning: Checkout: webhook skip was skipped
tolkira: summary: 2 scenarios with results: 1 failed, 1 skipped, 0 unexecuted
```

- `tolkira: error:` lines cover failed, undefined and ambiguous scenarios as
  `tolkira: error: <location><identity>: <message>`, where `<identity>` is
  `Feature: name` or `name` and `<message>` is the first failure message (or
  `Scenario failed`). A failed run status without a scenario error adds one
  `tolkira: error: Run failed: ...` line.
- `tolkira: warning:` lines cover skipped, pending and unknown scenarios as
  `tolkira: warning: <location><identity> was <status>`. Unexecuted rows are
  counted in the summary, never annotated individually.
- `<location>` is `<display URI>:<line>[:<column>]: ` only under `--details`
  when the scenario has a non-empty display URI and a positive line (`col` only
  when positive). Without `--details` or a valid location it is omitted. No
  provider API, network request or source-file read is used.
- Dynamic text strips ANSI/OSC sequences, bidi marks and controls; tabs, CR/LF
  and U+2028/U+2029/U+0085 are replaced by spaces and whitespace is collapsed, so
  every annotation is one inert `tolkira: ` line and `::error` cannot begin one.
  Identity text and the display URI are each capped at 200 Unicode code points,
  and failure messages at 4,000 code points, with literal `[truncated]` appended
  when cut and surrogate pairs never split.
- Caps are at most 50 errors and 20 warnings; when any are omitted, one line
  reads `tolkira: warning: <N> more annotations omitted`. The final
  `tolkira: summary:` line uses the same counts wording as GitHub's final notice
  (including empty and run-failed runs) and keeps the exact totals.
- `--ci generic` always owns stdout, rejects `--ci-out` (which is only for
  `--ci markdown`), and rejects `--json` without `--ci-out` like GitHub and
  Azure. The same input and options produce identical bytes and no network or
  source-file access.

## GitLab

GitLab does not understand GitHub workflow commands. Keep the Markdown summary
as an artifact:

```yaml
cucumber:
  script:
    - npx tolkira test-results/ --out report.html --ci markdown --ci-out tolkira-summary.md
  artifacts:
    when: always
    paths:
      - report.html
      - tolkira-summary.md
```

A GitLab job that only runs Tolkira stays green even when tests failed, because
the report command exits 0 by design unless `--fail-on` is used. Do not read
the job status as the test outcome: read the counts from the artifact, or let
the test runner fail the job separately.

Or without HTML, keep only the summary as the artifact:

```yaml
cucumber-summary:
  script:
    - npx tolkira test-results/ --ci markdown --ci-out tolkira-summary.md
  artifacts:
    when: always
    paths:
      - tolkira-summary.md
```

Markdown mode writes a heading, a complete counts table including the overall
status, the `Test time` duration row, the failed scenarios and the skipped
scenario names. Dynamic names,
URIs and messages are rendered as inert code spans or fenced blocks, never as
links, images or raw HTML; line breaks in a name, URI or feature collapse to a
space after C0/C1 controls including CR are stripped without a space (CRLF
becomes LF and then a space; lone CR is removed), so they cannot start a new
Markdown block. The heading (`--title`
included), each failed feature name, scenario name and URI, and each skipped
identity are capped at 200 Unicode code points, followed by the literal
`[truncated]` marker when cut; the cap applies before escaping or code-span
wrapping, and a surrogate pair is never split. The failed list is capped at
50 scenarios, each failure message at 500 raw characters before formatting, and
the skipped name list at 20 names. The counts stay complete and every omitted
count is stated.

Under `--details`, Markdown adds two deterministic count-only detail lines after
the baseline line and before the failed/skipped sections or the empty-run and
zero-executed returns:

- `Warnings: 1 skipped attachment` (plural `skipped attachments`) when the
  summary's `warnings.skippedAttachments` is greater than zero.
- `Retries: 1 retried scenario · 1 flagged flaky` when any scenario has
  `retries > 0` or the run-level `flaky` count is above zero; two or more
  retried scenarios use `retried scenarios`, while `flagged flaky` is invariant.

Both lines contain no dynamic names or paths and are absent without `--details`.

## Baseline comparison

`--baseline <file>` reads an earlier `--json` summary and compares it with the
current run. Markdown gets one deterministic `Baseline:` line after the counts
table, plus `### New failures` and `### Fixed` sections when their summary
arrays are non-empty:

```text
Baseline: 2 new failures · 1 fixed · 3 still failing · 1 not in this run
```

All four counts appear, including zeros, and the line appears before the
empty-run and zero-executed messages. A positive ambiguous-group count is
appended as ` · 1 ambiguous group`; `added` and `other` stay JSON-only. The line
is English and contains no dynamic names. GitHub, Azure and generic annotation
bytes do not change with a baseline. New failure means the row fails now and did not fail
in the baseline, including a scenario new to the suite; not in this run means
absent from this summary (deleted, never started, filtered or another shard),
not a claim of deletion.

After the `Baseline:` line and a blank line, Markdown appends `### New failures`
and `### Fixed` sections only when the corresponding summary array is
non-empty, in that order. Each section lists at most 20 entries in the summary
array order as inert code spans for the feature, scenario name and optional
example with the current status (`failed`, `undefined`, `ambiguous` for new
failures; `passed` for fixed). Identities are capped at 200 Unicode code points
before escaping, followed by a literal `[truncated]` marker when cut; controls
and line breaks cannot start a new Markdown block, and no raw HTML, link or
image is created. When the complete counts exceed the shown entries, a note
states the omitted count and points to `--json`; when the total is above the
50-entry JSON summary cap it separates entries available in `--json` from
those only counted. The `Baseline:` line stays byte-identical. The HTML
report's comparison panel shows the same lists capped at 10 entries with
localized headings and a no-JS
`--json` note, and a baseline-only toolbar filter switches the scenario rows
between All, New failures, Fixed and Changed (`?change=new-failure`, `fixed` or
`changed`; invalid values are removed). The filter combines with search, status
and tag filters by AND, hides empty groups, updates the live count, is omitted
in static reports, and relies on baseline-conditional CSS and script assets so
no-baseline report bytes and the shared client bundle stay identical. Email
stays current-run only; baseline depth in email is deferred. Without
`--baseline` there are no baseline lists and Markdown bytes are unchanged.

A baseline needs a surface that shows it: `--out`, `--pdf`, `--json`,
`--ci markdown` or `--index`. `--email` alone, `--ci github` alone,
`--ci azure` alone and `--ci generic` alone are usage errors. The baseline path
must not collide with an input, the logo, `--out`, `--pdf`, `--email`,
`--history`, `--ci-out`, `--manifest`, `--index` or a resolved target inside an
input directory (including a `..` after a symlink or junction); a collision
exits 2 before any read. A missing, unreadable,
non-regular, invalid or wrong-schema baseline exits 1 and writes nothing. The
cap is 10 MiB (10,485,760 bytes); a summary larger than that cannot be a
baseline.

Write the current summary to a **new** path. Do not reuse the baseline path with
a shell redirect:

```shell
# Wrong: the shell truncates baseline.json before Tolkira starts
npx tolkira test-results/ --json --baseline baseline.json > baseline.json

# Right: write the next baseline separately, then cache or copy it
npx tolkira test-results/ --json --baseline baseline.json > summary.json
cp summary.json baseline.json
```

The CLI cannot detect a shell truncation. Keep one baseline per suite and
variant; comparing a mixed or different suite produces spurious counts, not a
crash. For sharded runs, compare the merged run on both sides: generate the
baseline from the merged result of the previous run and the current summary from
the merged result of this run. The report becomes a two-run artifact (baseline
plus current), so keep the baseline in the CI cache or artifact store. The API
accepts the `BaselineSummary` projection; `renderHtml` and `CucumberHtmlStream`
keep their current-run options.

## Jenkins HTML Publisher

Jenkins can archive the one-file report and publish it from a `post` block that
also runs after a failed test step. Generate the report inside that block,
before `archiveArtifacts` and `publishHTML`: a failed test step stops later
normal steps, so generation belongs in `post { always { ... } }`. This recipe is
documented, not live-tested:

```groovy
post {
  always {
    catchError(buildResult: 'SUCCESS', stageResult: 'FAILURE') {
      sh 'npx tolkira test-results/ --out report/report.html ' +
        '--ci markdown --ci-out report/tolkira-summary.md'
    }
    archiveArtifacts artifacts: 'report/report.html', allowEmptyArchive: true
    publishHTML(target: [
      allowMissing: true,
      alwaysLinkToLastBuild: true,
      reportDir: 'report',
      reportFiles: 'report.html',
      reportName: 'Tolkira'
    ])
  }
}
```

`reportDir` is resolved inside the job workspace, so keep it relative and
workspace-safe (`report/`, not an absolute agent path). `allowMissing: true` and
`allowEmptyArchive: true` handle missing files, but they do not keep the post
block going after a failed generation; `catchError` (or
`sh(returnStatus: true)`) does. `alwaysLinkToLastBuild: true` keeps the last
successful report linked from the job page. On Windows agents, use a `bat` step
with the same arguments.

Stock Jenkins serves published HTML with a restrictive CSP
(`sandbox allow-same-origin; default-src 'none';`) that blocks the report's
inline CSS, `data:` images and scripts. The published view is therefore
archive-only: unstyled HTML with no screenshots and no interactivity. The safe
default is to download the archived HTML artifact and open it locally, where
the report's own [hash-based CSP](AGENT-INTERFACE.md#current-limits) and inline
assets apply. An admin can relax `hudson.model.DirectoryBrowserSupport.CSP`, but
the setting is controller-wide and weakens every published artifact on that
controller; require admin approval and a trusted controller before using it.
The alternative is to keep the Markdown summary as the Jenkins-visible
artifact.

Without JavaScript the active Report still displays and native `<details>` rows
open, including the triage box, which is rendered open. Tabs, filters, search,
the lightbox and some client-side views need JavaScript. For an archive that
shows the whole run without scripts, generate with `--static --out report.html`
(or `--static --pdf`): it opens every view and detail and removes the inert
controls. It does not fix CSS or `data:` images blocked by Jenkins, does not
restore scripts and does not bypass the host CSP.

## Sharded runs

Shards produce one result file per shard. Split the producer itself, upload each
shard's result file (and its screenshots) as a job artifact, download them in a
later job into separate producer directories, and run Tolkira once over the
parent directory. This recipe is documented, not live-tested.

```shell
# Cucumber 12.2 or newer: quote the json:path value
npx cucumber-js --shard "${SHARD}/${TOTAL}" \
  --format "json:shard-${SHARD}.json"

# Playwright: native JSON reporter and the same shard split
PLAYWRIGHT_JSON_OUTPUT_NAME=playwright-shard-${SHARD}.json \
  npx playwright test --shard=${SHARD}/${TOTAL} --reporter=json
```

Keep every shard's `shard-N.json` side by side rather than overwriting one file,
so every shard is counted once. Download the artifacts into separate producer
roots, for example:

```yaml
# GitHub Actions
- uses: actions/download-artifact@v4
  with:
    name: cucumber-shard-${{ matrix.shard }}
    path: shards/cucumber
- uses: actions/download-artifact@v4
  with:
    name: playwright-shard-${{ matrix.shard }}
    path: shards/playwright
```

```yaml
# Azure Pipelines, one job after the matrix jobs
- task: DownloadPipelineArtifact@2
  inputs:
    buildType: current
    patterns: 'cucumber-shard-*/**'
    targetPath: 'shards/cucumber'
- task: DownloadPipelineArtifact@2
  inputs:
    buildType: current
    patterns: 'playwright-shard-*/**'
    targetPath: 'shards/playwright'
```

```groovy
// Jenkins, Copy Artifact plugin, one call per shard
copyArtifacts(
  projectName: 'cucumber-shards',
  selector: specific("${BUILD_NUMBER}"),
  filter: 'shard-*.json',
  target: 'shards/cucumber'
)
```

Then run one report over the parent directory:

```shell
npx tolkira shards/ --out report.html
```

Keep Cucumber and Playwright files in separate directories for clarity and
attachment handling, not because mixing them is unsupported: Tolkira detects
each file by content and can read both adapters from one directory, but separate
producer roots keep each shard's screenshot base unambiguous. Native Playwright
JSON records attachment paths from the shard workspace, so upload the screenshot
directories alongside the JSON; those paths must still resolve after download.
Use the blob path below when those paths cannot be uploaded or resolved.

Tolkira reads native Playwright JSON, not the Playwright blob archive.
`--reporter=blob` writes a zip that must first be merged, and the merged JSON
must be written under the directory Tolkira scans:

```shell
npx playwright merge-reports --reporter=json blob-report \
  > shards/playwright/merged.json
npx tolkira shards/ --out report.html
```

Merge-reports with blob input carries each shard's attachments through the merge
step, so upload each shard's blob report and merge in the later job instead of
uploading screenshot trees. The merge recipe is documented, not live-tested.

## stdout contract

`--json` and CI text both target stdout, so they combine only when CI goes to a
file:

| `--ci` | `--json` | `--ci-out` | `--email` | stdout |
| --- | --- | --- | --- | --- |
| yes (github, generic or markdown) | no | no | any | CI text only |
| yes (azure) | no | no | any | Azure logging commands only |
| markdown | no | yes | no | `Report written to ...`, or nothing without `--out` |
| markdown | no | yes | yes | `Report written to ...` and `Email written to ...`, or the email line alone without `--out` |
| markdown | yes | yes | any | JSON summary only |
| yes | yes | no | any | usage error |

`--ci-out` exists only for `--ci markdown`; GitHub, Azure and generic
annotations always own stdout, so `--ci azure --ci-out` and `--ci generic
--ci-out` are usage errors. Without `--fail-on`, a
failed test run still exits 0 in every row; with a triggered gate every
non-manifest output and stdout is unchanged, the manifest alone adds `gate`, and
the CLI exits 3. Without `--out`, the two `--ci-out` rows also print `Index written to ...` and
`Manifest written to ...` in write order (or those lines alone) when `--index`
or `--manifest` is set. Neither adds a row: they write their files last and
print their confirmations only when stdout is free, so the JSON and CI bytes
are unchanged.

The human confirmation lines (`Report written to ...`,
`PDF written to ...`, `Email written to ...`, `Index written to ...` and
`Manifest written to ...`) are suppressed whenever CI text or the JSON summary
owns stdout, so annotations, Markdown and JSON are never mixed with other
output. `--email`, `--pdf`, `--index` and `--manifest` write their files
whenever the command is accepted and change neither the CI text nor the JSON
bytes. Their own confirmations appear only when stdout is free; `--json
--ci-out` suppresses the PDF line too. The PDF is written after the report and
before the email, history, CI file, index and manifest, so a PDF failure keeps
the report and skips the later outputs; `PDF written to` appears between the
report and email lines. `--pdf-format a4|letter` selects A4 (default) or Letter
and requires `--pdf`; `--pdf-paper <width>x<height>` selects custom paper in
millimetres (30 to 5000 each, up to two decimals), requires `--pdf` and
conflicts with `--pdf-format`; `--pdf-timeout` overrides the PDF render deadline;
`--pdf-header` (escaped/capped title, default `Tolkira report`),
`--pdf-page-numbers` (language-neutral `pageNumber`/`totalPages` footer),
`--pdf-footer <text>` (literal escaped/capped footer text, off by default),
`--pdf-sandbox` (off by default: opt-in Chromium OS sandbox with
`chromiumSandbox: true` and no silent fallback; the default launch stays
unsandboxed, and root or containers without Linux sandbox support fail clearly)
and `--pdf-tagged` (off by default, needs `--pdf`: Chromium best-effort tagged
structure on supported Playwright/Chromium versions with no silent untagged
fallback and no compliance claim; larger tagged PDFs can trigger the advisory
`--max-size` warning)
are opt-in options requiring `--pdf` and do not change any CI output.

`--history-limit <n>` is orthogonal to the stdout rows: it needs `--history`,
accepts 1 to 365 (default 30) and changes only how many aggregate runs are read,
appended, written and rendered in Trends. An invalid value or a missing
`--history` exits 2 before anything is written. `--details` with `--history`
also requires `--json`, `--ci`, `--manifest` or `--index`; `--out --history
--details` alone is a usage error and exits 2 before reads or writes. Under
`--details`, a new history entry also carries the optional sanitized `revision`
(1 to 200 code points, omitted when empty; Tolkira 0.9 or newer). CI text and
JSON never include history data.

Report warnings, such as skipped path attachments, go to stderr when HTML or a
PDF is written. The advisory report HTML and PDF size warnings share
`--max-size <mb>` (default 10 MB, strict above) and stay on stderr. The stderr
warning never enters stdout or the CI text; the
default JSON summary has no warning field, while `--details` adds only the
count-only `warnings.skippedAttachments` to the JSON summary and the count-only
`Warnings:` line to Markdown CI. The early input warning is
written on any run that resolves large inputs, including `--json` and `--ci`-
only runs, and stays on stderr.

`--ci-out` must not overwrite an input file, the logo, the `--out` file, the
`--pdf` file, the `--email` file, the `--history` file, the `--baseline` file,
the `--index` file or the `--manifest` file. The check resolves
each existing component in order (Windows pre-normalises `..` before the walk),
so a symlinked or junctioned directory cannot hide a target that does not exist
yet, a `..` after a link is applied in kernel order, and a link after a missing
segment is still resolved; the missing tail is lexical only until an existing
component is reached, and paths are the same file regardless of case on Windows
and macOS.
It runs before report generation, so a rejected combination writes neither HTML
nor the CI file. The CI file is written atomically as a standalone file: the
contents are replaced, not appended.

## Artifact index (`--index <file>`)

`--index <file>` writes a deterministic Markdown artifact index as a standalone
file (Tolkira 0.9 or newer). It can be the only requested output, composes with
report, PDF, email, history, `--ci-out` and `--manifest`, and is a baseline and
details surface: `--baseline ... --index` and `--details --index` are valid.
The body is the exact Markdown CI text for the same options, including
`--title`, baseline lists and detail lines, followed by `## Artifacts`:

```markdown
<Markdown CI body>

## Artifacts

- report: [report.html](report.html)
- manifest: [run.json](run.json)
```

- Artifacts are listed in write order for the files written before the index:
  report, PDF, email, history, `--ci-out`. A requested manifest is appended as a
  planned manifest link because it is written immediately after the index. The
  index never lists itself or `--json` stdout; with no file artifacts it writes
  `No file artifacts were written before this index.`
- Links are relative to the index directory with `/` separators; `.` and `..`
  are kept and all other bytes outside RFC 3986 unreserved characters are
  percent-encoded as uppercase `%HH`. Labels are inert escaped basenames capped
  at 200 code points with a literal `[truncated]` marker outside. Output is
  deterministic with no cwd, absolute path, timestamp or host separator.
- Write order is report, PDF, email, history, `--ci-out`, index, manifest,
  stdout. The index is written atomically with mode `0600` after `--ci-out`
  and before the manifest. If the later manifest write fails, the CLI exits 1,
  keeps the earlier index with its planned manifest link, skips stdout and
  leaves no partial manifest.
- Any target whose relative link cannot be expressed (cross-volume,
  different-drive or UNC path) exits 2 naming `--index` before any read or
  write. `--index` collides (OS-resolved, including symlinked directories) with
  inputs, the logo, `--out`, `--pdf`, `--email`, `--history`, `--ci-out`,
  `--baseline` or `--manifest` and exits 2 before any write; an empty value
  exits 2 with `--index requires a file path`.
- `Index written to <path>` is printed only when stdout is free; `--json`/`--ci`
  machine stdout stays byte-identical and the line is suppressed. A failed index
  write exits 1 with `Cannot write index to <path>` and the optional Node error
  code, keeps earlier outputs, skips the manifest and stdout, leaves no temporary
  or partial file, and takes precedence over a triggered gate's exit 3.

## Failure gate (`--fail-on`)

`--fail-on <statuses>` turns test outcomes into a CI exit code after all
requested outputs have been written:

```shell
npx tolkira test-results/ --out report.html --manifest run.json \
  --fail-on failed,undefined,ambiguous
```

- The value is one comma-separated, duplicate-free list of lowercase statuses
  from `failed`, `undefined`, `ambiguous`, `pending`, `skipped`, `unknown`.
  `passed`, empty values, whitespace, uppercase, unknown names, and empty or
  duplicate tokens exit 2 before inputs are read or outputs are written.
- The gate triggers when any executed scenario has a listed status **or** the
  overall summary `status` is listed. Unexecuted rows never match by their
  individual `unknown` status. A failed test-run hook has overall status
  `failed`, so `--fail-on failed` triggers and `--fail-on unknown` does not; a
  run with zero executed scenarios and no failed hook has overall status
  `unknown`, so `--fail-on unknown` triggers and `--fail-on failed` does not.
- All requested non-manifest files, CI output and machine stdout are written
  byte-identically to the same run without `--fail-on`; the manifest alone adds
  the optional `gate` block. When everything succeeds and the gate triggers,
  the CLI writes one unlocalized stderr line
  `tolkira: fail-on gate triggered (<matched statuses>)` with matched statuses
  in canonical order (`failed, undefined, ambiguous, pending, skipped, unknown`),
  reports every matched status once, and exits 3. When the gate does not
  trigger, no line is written and the exit code stays 0.
- With `--fail-on`, the manifest adds `gate: { "failOn": [...], "triggered":
  boolean }` after `warnings` and before `artifacts`; `failOn` is in canonical
  order and `triggered` is `true` exactly when the gate matched. Without the
  flag the manifest bytes and schema are unchanged.
- Precedence is 2 (usage), then 1 (input/render/PDF-engine/write failure), then
  3 (triggered gate), then 0. A malformed input or failed write exits 1 and
  does not report the gate as 3. The flag is CLI-only and is not an output
  surface.

## Exit codes

Without a triggered `--fail-on` gate, CI output does not change the exit codes:

| Code | Meaning |
| --- | --- |
| 0 | Requested output generated (report, CI text, manifest or another file); tests may still have failed |
| 1 | An input could not be parsed or rendered, or a file could not be written |
| 2 | Invalid usage, including an invalid `--ci` combination or `--fail-on` value |
| 3 | All requested outputs were written, but `--fail-on` matched an executed scenario or the overall run status |

Without `--fail-on`, failing tests still exit 0 so the report and annotations
can be published. With `--fail-on`, every non-manifest output and stdout is
still written unchanged, the manifest only adds `gate`, and only the final exit
code is 3; a usage error or an input/write failure takes precedence. Use the
annotations, the Markdown counts, the JSON summary or the exit code for the
test outcome. A status mail step must derive its subject from
the summary status, not from the job status, for the same reason. A `--ci-out`
write failure exits 1 after the HTML report has been written.

## Producer text and path redaction

By default failure messages, scenario names and URIs are copied from the summary
raw and verbatim as evidence without additional redaction. The native Playwright
adapter already replaces absolute local paths in Playwright error text, as
documented in [`PLAYWRIGHT-JSON.md`](PLAYWRIGHT-JSON.md). `--redact-paths` opts
in (off by default) to replacing home and absolute path tokens in `--json`
`steps[].message` before the summary feeds GitHub, Azure, generic and Markdown
CI, `--ci-out` and the `--index` artifact index body (the index body is the same
Markdown CI text plus `## Artifacts` links and labels, which stay unchanged).
Redaction uses the shared display-path rules (canonical relative display path or
`[redacted-path]` when empty or unstable) and runs before truncation, capping
and escaping, so counts, names, locations, caps, escaping and links stay
unchanged and default CI bytes stay identical. It is a path-only filter:
Tolkira does not redact secrets, tokens, passwords or credentials, and does not
OCR media; relative paths, network URLs (http, https, ftp and other non-`file:`
schemes; `file:` URL paths are in scope), `~/` and single-backslash roots stay
unchanged. Do not rely on CI masking for annotations:
keep credentials out of test data. GitLab does not mask them, a local Markdown
file never does, GitHub masking applies to registered secrets in the job log,
and Azure DevOps masking also covers only registered secrets; none is a
guarantee for every annotation. If a message may contain secret
material, write the CI output to a restricted artifact instead of the job log.

The formatter never fetches a remote asset and never calls a CI provider API.
The text is derived from the in-memory summary only.

## Container install smoke

Repository CI also runs a container install smoke from
`.github/workflows/container-smoke.yml` and as a step in the release
`.github/workflows/release.yml` `package` job. The standalone workflow runs
only on `push` to `main` and `workflow_dispatch`, never on pull requests (PRs),
and has no `schedule` trigger (B-073 keeps new weekly jobs off the repository;
CodeQL keeps its recorded override). The release `package` job runs the same
smoke on the checked tarball after digest recording and before SBOM generation
and artifact upload, so an install or report failure blocks staging.

Both places call the shared Node-built-ins script
`scripts/container-smoke.mjs` on the tarball checked by `package:check`. It
installs the tarball into a clean project inside the pinned multi-architecture
images `node:22-alpine@sha256:83d923b3c7447fd998cbada9d918d67f64efc7375a104f4ce681f0e8cd496400`
(musl) and
`node:22-slim@sha256:c88745c2d38bc82ba20d2bdfdb18423b1d2b8968dbcfc6dbae140044ed14b31e`;
the install container has network access for `npm install` only. Each
verification container then runs with `--network none`, mounts the fixtures
read-only and runs the installed CLI on legacy JSON, Messages and JUnit
fixtures with `--json`, checking exit codes, summary schema/counts and
non-empty HTML markers; a Messages `--fail-on failed` run must exit 3. A
failure prints the image, phase and failing command/status. The smoke is
non-PDF: it installs no browser engine, launches no Chromium and makes no PDF
or general Alpine/musl support claim.

Run it locally with Docker and its Linux container engine on Linux, macOS,
WSL or Docker Desktop:

```shell
npm ci
TOLKIRA_PACK_DIR=/tmp/pack npm run package:check
node scripts/container-smoke.mjs --tarball "/tmp/pack/tolkira-$(node -p "require('./package.json').version").tgz"
```

On Windows, Docker Desktop alone does not run the POSIX shell syntax above;
run the recipe from WSL or another POSIX shell with Docker Desktop's Linux
containers. Unit tests cover the script helpers and never invoke Docker.
