# Security Policy

## Supported versions

Tolkira is pre-1.0. Security fixes are applied to the latest released version.

## Reporting a vulnerability

Please do not open a public issue for a security problem. Use GitHub’s private
vulnerability reporting / Security Advisories for this repository, or contact
the maintainers privately.

Include:

- affected version or commit;
- a minimal reproduction;
- impact and suggested fix, if known.

## Scope

Tolkira processes untrusted test output. Security-relevant areas include:

- HTML/JS injection through test names, metadata, titles and attachment names;
- active HTML/SVG attachments;
- path handling for output and attachments;
- denial of service through very large reports or attachments;
- dependency vulnerabilities.

HTML attachments are always escaped text, and SVG attachments are only used as
`<img>` data-URI sources; neither is injected as markup or a document.

## Owner-only output files

Tolkira creates its report, email, PDF, CI Markdown (`--ci-out`), history
sidecar, run manifest (`--manifest`) and compat sidecar through an atomic
temporary-file rename with mode `0600`. The manifest repeats the summary status
and counts, the first 10 failure names and URIs, and the artifact paths, so it
is as sensitive as the report and inherits the same Windows ACL trade-off. On POSIX the final file is readable and writable only by the account
that ran Tolkira. Windows ignores the POSIX mode; there the inherited
destination ACL decides, so a shared folder that already grants read exposes
the file without any permission change.

Reports can contain tokens, private paths and screenshots, so owner-only is the
safe default. On POSIX, the trade-off is that a shared CI artifact, a service
account or another user cannot read the file until the mode or ACL is changed
explicitly. There is no option to select another mode: copy the file or run
`chmod` after generation when a broader POSIX reader is intended. On Windows,
change the destination ACL before generation if the inherited one is too broad.

### Playwright attachment paths

The report input controls a path attachment. By default the allowed roots come
from the process, never from report data: the input file's folder and
`process.cwd()`. Any regular file under either default root can therefore be
embedded in the report by an input that names it, so keep the input folder and
the working directory, and everything under them, trusted.

For untrusted report inputs, bound the reads with `--attachment-root <dir>`
(repeatable) or `attachmentRoots: [...]` on the file APIs and compat shim.
Supplied roots replace the default roots; an empty API/compat array denies every
path attachment. Each root must be an existing directory and resolves through
`realpath`; relative values resolve from the process working directory.
A path attachment is read only when its OS-resolved regular, non-symlink target
is contained inside a configured root by path segments (so a sibling prefix does
not match). Out-of-root, missing, unreadable, non-regular and non-local
attachments are skipped, not read and not embedded, never fail generation, and
are counted with the existing reasons and notices; the 50 MB per-attachment and
100 MB total attachment caps still abort. Leaf symlinks stay skipped as
non-regular, parent symlinks are followed and their real target checked, and a
configured root that is itself a symlink resolves to its target. Configured root
paths never appear in the report, summary, manifest, history, email, CI output
or capabilities. The option bounds attachment reads only; inputs, logo,
baseline, history and output paths keep their existing validation. A file swap
after classification remains the documented residual, not closed by this
option.

### Logo files

The `--logo <file>` input is read through one opened handle, not a pre-read
`stat` plus path read. The CLI validates the extension, opens the file once
read-only and non-blocking where supported, `fstat`s the opened descriptor,
requires a regular file (`Logo is not a regular file.` for directories, FIFOs,
devices and non-regular symlink targets; on POSIX, a socket fails closed at
open with the OS error), rejects a known size over 2 MB before reading, then
reads at most `MAX_LOGO_BYTES + 1` bytes in a loop and rejects the extra byte
(`Logo is larger than 2 MB.`). That bounds memory and rejects post-open growth;
a post-open path swap cannot change the opened handle, and the handle is closed
on every path. A leaf symlink to a regular file is read through the opened
handle; a symlink to a non-regular target is rejected. PNG, JPEG, GIF and WebP
magic bytes are checked on the bounded buffer; SVG checks the first 1,024 bytes
with a linear, backtracking-free prefix scanner (optional XML declaration,
optional DOCTYPE with quote and internal-subset tracking, repeated comments,
then `<svg` with a word boundary) instead of a regular expression. Invalid or
non-regular logos exit 2 before input content is parsed and leave no output or
temporary file.

### Producer payload is evidence

The display-URI rule shortens and de-homes the URIs Tolkira renders itself. Text
the producer wrote is not redacted: failure messages, stack traces,
`system-out`/`system-err`, log and attachment bodies can contain a local user
name or an absolute path, and Tolkira shows them as the evidence a failure is
debugged from (B-068). The one exception is the native Playwright adapter, which
replaces absolute local paths in Playwright error text with a relative path or
basename (`docs/PLAYWRIGHT-JSON.md`). A Cucumber failure stack reaches the HTML
error block and `data-search`, the `--json` step message, CI Markdown and the
copied failure text; a Spring Boot `system-out` line reaches the HTML attachment
body and its copy button. The attachment body and its copy button are not in
the `--json` summary or CI Markdown, which carry attachment counts only. Review
a report before it leaves the machine or workspace that produced it.

Tolkira does not send telemetry and does not make network requests. A report
should remain fully offline.

## Code scanning

`.github/workflows/codeql.yml` is the committed CodeQL advanced configuration
(workflow name `CodeQL`). It analyzes `javascript-typescript` and `actions`
with the `security-and-quality` query suite on pushes and pull requests to
`main`, a weekly Monday schedule and manual dispatch. Both languages use
buildless extraction (the default `none`); the combined-language job omits the
explicit `build-mode` input because upstream `codeql-action` only supports that
input for single-language-per-job workflows. Top-level permissions are
`contents: read`; the single analysis job receives
`contents: read`, `security-events: write` and `actions: read`, and the
workflow has no secret references, `NPM_TOKEN` or `id-token: write`. Actions
are SHA-pinned (`actions/checkout` v7.0.1, `github/codeql-action` v4.39.7),
checkouts set `persist-credentials: false`, and the CI `workflows` job runs
actionlint and zizmor over every workflow. The weekly schedule intentionally
overrides the no-new-weekly-job preference in `docs/BACKLOG.md` B-073 (user
decision 2026-12-19); S20 records the update. Results appear under
**Security > Code scanning**.

GitHub CodeQL default setup and the committed advanced workflow cannot coexist.
Default setup is a repository setting outside version control. It was disabled
for this repository via the admin API: `PATCH
/repos/Silasoa/tolkira/code-scanning/default-setup` with
`{"state":"not-configured"}` was executed with the repository owner's approval,
and a `GET` on 2026-12-22 confirmed `state: not-configured` (`updated_at: null`;
the previous language/action fields are retained in the response). The workflow
does not change that setting automatically; if default setup is re-enabled, a
repository owner must disable it again in **Settings > Security and quality >
Advanced Security > CodeQL analysis** (**Switch to advanced** then **Disable
CodeQL**) or with the same `PATCH` request before relying on the workflow. The
advanced workflow run `50934069483` on commit `3e815ed` succeeded (Analyze job
2m24s, Initialize CodeQL, Perform CodeQL Analysis and SARIF upload green); the
earlier run `50931169267` on `d712cdc` had failed SARIF processing while
default setup was still enabled.

CodeQL alert state (GitHub API, 2026-12-22 snapshot; 32 open CodeQL alerts):

- **Inherited default-setup alerts (#1/#3/#6).** #1 (SVG logo ReDoS) is fixed,
  verified fixed on 2026-12-20 by S7. #3 (`js/bad-tag-filter`, warning, security
  severity high; `inlineScriptHashes` end-tag regex in `src/render/chunks.ts:32`)
  is open until S21. #6 (`js/bad-tag-filter`, warning, security severity high,
  at `test/baseline-s4-helpers.ts:52`, created 2026-12-19) is an open test-only
  finding scheduled for fix in S23's test helper (S21's `src` change does not
  fix it). #2/#4/#5 were dismissed as test-only.
- **Advanced-run alerts (#7–#36).** Created 2026-12-22T00:23:08Z by the first
  successful advanced run `50934069483` on `3e815ed`
  (`analysis_key: .github/workflows/codeql.yml:analyze`, `security-and-quality`
  suite). All are open; S23 schedules the fixes below and golden-fixture
  dismissals later in S23 only after test-code fixes and post-push
  verification (user-approved 2026-12-22; none fixed or dismissed yet and no
  API calls made).
  - **Source #12–#13:** `js/file-system-race` (warning, security severity high,
    CWE-367) at `src/compat/options.ts:183` (#12) and `src/input/load.ts:152`
    (#13); scheduled in S23 as B-095 in `docs/BACKLOG.md`.
  - **Scripts #7–#11:** `js/insecure-temporary-file` (warning, security severity
    high, CWE-377/378) at `scripts/bench-compare-contract.mjs:601` (#7), `:602`
    (#8) and `:722` (#9); `js/file-system-race` (warning, security severity
    high, CWE-367) at `scripts/bench-compare.mjs:249` (#10) and
    `scripts/stress.mjs:328` (#11); scheduled in S23 as B-096 in
    `docs/BACKLOG.md`.
  - **Tests/fixtures #14–#36 (23 open):** #14–#23 `js/file-system-race`
    (warning, security severity high) in `test/cli-baseline.test.ts:112`,
    `test/cli-index.test.ts:926`, `test/compat-cjs.test.ts:298`, `:304`,
    `test/history-revision-s6.test.ts:381`, `:401`, `test/history.test.ts:533`,
    `:590`, `:635`, `:852`; #24–#27 `js/use-before-declaration` (warning) in
    `test/fixtures/render-golden/minimal.html:12` (#24/#25) and
    `test/fixtures/render-golden/attachments-presentation.html:43` (#26/#27);
    #28–#33 `js/useless-assignment-to-local` (warning) in the golden fixtures
    (#28 `attachments-presentation.html:41`, #29 `minimal.html:10`, #30/#31
    `minimal.html:12`, #32/#33 `attachments-presentation.html:43`); #34
    `js/useless-assignment-to-property` (warning) in
    `test/e2e/parity-metadata.spec.ts:208`; #35–#36
    `js/automatic-semicolon-insertion` (note) in `minimal.html:12` (#35) and
    `attachments-presentation.html:43` (#36). These are open test/fixture
    findings tracked as B-097 and scheduled in S23: #14–#23/#34 are fixed in
    test code, #6 is fixed in the test helper, and the 12 golden-fixture alerts
    #24–#33/#35–#36 are dismissed as `used in tests` later in S23 only after
    those test-code fixes are verified post-push (user-approved 2026-12-22);
    golden fixtures are not edited and no API dismissals were made yet.

Separately, Scorecard SARIF uploads added 11 open Scorecard code-scanning
alerts #37–#47 (created 2026-12-22T12:17:23Z: BranchProtection,
PinnedDependencies ×6, Fuzzing, Maintained, CodeReview, CIIBestPractices).
They are Scorecard findings, not CodeQL or B-097 findings.

## OpenSSF Scorecard

`.github/workflows/scorecard.yml` runs OpenSSF Scorecard on pushes to `main`
and manual `workflow_dispatch` only; `workflow_dispatch` publishing is
upstream-experimental, so dispatch it on `main` (the analysis job also asserts
`github.event.repository.default_branch == github.ref_name`). No weekly cron is
added; the CodeQL weekly schedule above is the only B-073 override.

With `publish_results: true`, results are published publicly to the OpenSSF
Scorecard API and enable the public badge and viewer. The published score is
Tolkira's own result; the viewer is
<https://scorecard.dev/viewer/?uri=github.com/Silasoa/tolkira>, the project API
endpoint is
<https://api.scorecard.dev/projects/github.com/Silasoa/tolkira> and the badge
is <https://api.scorecard.dev/projects/github.com/Silasoa/tolkira/badge>.

Top-level permissions are `contents: read` and the workflow sets top-level
concurrency. The single `ubuntu-latest` `analysis` job has `contents: read`,
`security-events: write` and `id-token: write` (OIDC for publishing only),
with no `actions: read` (not required for a public repository). It has no env,
defaults, containers, services or run steps, sets a timeout, and its steps use
only approved SHA-pinned actions: `actions/checkout` v7.0.1 with
`persist-credentials: false`, `ossf/scorecard-action` v2.6.0 writing
`results.sarif`, and `github/codeql-action/upload-sarif` v4.39.7 uploading that
SARIF to code scanning. The workflow uses no secrets and omits `cache-mode`
(actionlint 1.7.12 rejects that key). actionlint 1.7.12 and zizmor 1.33.1 lint
every workflow.

Publish failures are non-fatal (`fail_on_publish_error: false`): a rejected
publish is a warning annotation and the step succeeds, and network errors and
HTTP 408, 429 and 5xx are retried and warned. Scorecard findings alone do not
fail CI; only an action or scan error fails the job. `results.sarif` is written
before publishing, so a publish failure does not lose the SARIF upload.

Branch-Protection is expected to be reported while `main` remains unprotected:
the only ruleset here is `release-tags`, and this workflow changes no
branch-protection or ruleset setting. That is a repository-setting observation,
not a code defect, and it is not suppressed.
