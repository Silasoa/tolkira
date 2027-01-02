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

### Input and compat reads

Resolved input files are read through one opened handle: non-blocking
read-only open, `handle.stat()` regular-file check, the 100 MB per-file cap
before any content read, a read loop bounded by the descriptor size, and close
in `finally`. The loader preserves raw bytes/BOM and duplicate/cap behavior;
the compat `ignoreBadJsonFile` scan preserves its exact warnings, warning
order, valid-file selection and total-cap rejection before a later file is
read. A path swap after open cannot change the opened handle. Raw syscall
wording for a vanished resolved path may say `open` instead of `stat`.

### Producer payload is evidence

The display-URI rule shortens and de-homes the URIs Tolkira renders itself.
Producer-written text is raw by default: failure and hook messages, stack
traces, `system-out`/`system-err`, log and attachment bodies can contain a local
user name or an absolute path, and Tolkira shows them as the evidence a failure
is debugged from (B-068). The native Playwright adapter still replaces absolute
local paths in its Playwright error text with a relative path or basename
(`docs/PLAYWRIGHT-JSON.md`), while its `stdout`/`stderr` payloads stay raw by
default. A Cucumber failure stack reaches the HTML error block and `data-search`,
the `--json` step message, CI Markdown and the copied failure text; a Spring Boot
`system-out` line reaches the HTML attachment body and its copy button, while
the `--json` summary and CI Markdown carry attachment counts only.

`--redact-paths` (CLI) and `redactPaths: true` (`RenderReportOptions` on the file
APIs and `CucumberHtmlStream`, plus `EmailOptions.redactPaths` for email
snippets) opt in, off by default, to replacing home and absolute path tokens in
producer text with the canonical display-path result or the fixed marker
`[redacted-path]` when that result is empty or unstable (would match the rule
again). The scope is failure, hook,
run-hook and earlier-attempt messages, text/log/HTML/JSON/uri-list/CSV
attachment bodies (base64 text decoded first), the HTML `data-search` and copy
actions, static/print/PDF HTML, `--json`/`summarizeReport` `steps[].message`, CI
(GitHub, Azure, generic, Markdown), `--ci-out`, the `--index` body and opt-in
`--email-errors` snippets. Snippets redact after controls/bidi are stripped and
whitespace collapsed and before the 200-code-point cap; applying the option to
an already redacted summary stays idempotent. Typical replacements shorten
`/home/<user>/proj/file.js:1:2` or `C:\Users\<user>\proj\file.js` to
`proj/file.js:1:2`, and home-only forms such as `/home/<user>` to
`[redacted-path]`; the rule covers POSIX, Windows drive, `file:`, UNC and the
`///` form. Default reports, JSON, CI, email, manifest, history and
`--capabilities` stay byte-identical and raw envelopes are never mutated.
`--redact-paths=false`/`=true`/`=1`/`=` exit 2 before reads/writes,
`--capabilities --redact-paths` exits 2, and non-boolean API `redactPaths` values
reject or throw naming `redactPaths` before inputs are read or email is rendered.

This is a best-effort path-shape filter, not a secrecy boundary: it does not
redact secrets, tokens, passwords or credentials and makes no guarantee that
sensitive text is removed; it does not OCR or scrub screenshots, images, video,
audio or binary attachments; relative paths, network URLs (http, https, ftp and
other non-`file:` schemes) stay unchanged while `file:` URL paths are in scope,
`~/` paths, single-backslash root paths and percent-encoded leading separators
in free prose are out of scope and stay unchanged; feature/scenario/step names,
tags, Gherkin descriptions, doc strings, data tables, metadata, titles,
environment strings, definitions, suggestions and test data are also out of
scope. Host-retention forms are shortened with the canonical host kept:
`//example.com/home/<user>/proj/file.js` becomes `example.com/proj/file.js`,
and bare `\\server\share` becomes `server/share`. Further residual out-of-scope
forms stay raw: JSON-escaped UNC strings (`\\\\server\\share...` in a JSON
string), four-slash `////...` forms, attachment `fileName` and attachment
names, and Playwright annotation and scenario descriptions. Accepted
trade-offs from the slash-led shape rule: bare slash-led tokens with at least
two segments (for example `GET /api/users` becomes `GET api` because `users` is
a home marker, and `/foo/i` becomes `foo/i`) and space-continued path-like words
are treated as path shapes and shortened; review output for those shapes. Review
a report before it leaves the machine or workspace that produced it.

Email failure snippets are opt-in only: without `--email-errors` /
`EmailOptions.includeErrors: true`, the email contains no failure text. When the
flag is enabled, each listed failed row adds one short producer failure snippet.
By default those snippets are unredacted producer failure text and can contain
paths, user names, tokens or other sensitive failure output; with
`--redact-paths` / `EmailOptions.redactPaths: true` the same path-token
redaction runs after controls, bidi marks and line breaks are stripped or
collapsed and before the 200-code-point cap, with HTML escaping after the cap.
Secrets, relative paths, network URLs (`file:` URL paths are in scope) and
other non-path text stay unredacted; enable snippets only when the recipient
may see the remaining text.

Email metadata is opt-in only: without `--email-meta` /
`EmailOptions.includeMetadata: true`, `--meta` entries never enter the email.
When enabled, the block renders explicit `--meta`/`metadata` keys and values as
HTML-escaped plain text with no links or URL normalization, stripping
ANSI/OSC/controls and bidi marks and capping at 200 code points. The values are
unredacted and can contain branch, build, PR, path or token text, so opt in
only when the recipient may see that text. Nothing ambient is read: no git
command, environment variable or CI environment probing runs; only the
explicit `--meta` map reaches the block.

### PDF footer text

The opt-in PDF footer text (`--pdf-footer`/`PdfOptions.footer`) is untrusted
input like other text: it is stripped of ANSI/OSC, control and bidi characters,
whitespace-collapsed, capped at 200 code points (without splitting a surrogate
pair), HTML-escaped and hardened against literal ` onerror=` before entering
Chromium's footer template. User text stays literal escaped text: markup,
attributes and placeholder-like syntax add no element, class or Chromium
placeholder. Template construction adds no network request, file read or
telemetry, and Tolkira never auto-adds a URL, date, local path or report title:
its own chrome adds only fixed `pageNumber`/`totalPages` spans when page numbers
are enabled, and browser chrome stays off. Caller-supplied header/footer text
is literal after sanitization and HTML escaping, including any path, URL, date
or secret in it, and `--redact-paths` does not redact it; keep footer text
short.

### PDF OS sandbox

The default PDF launch stays unsandboxed: Playwright keeps
`chromiumSandbox: false` (`--no-sandbox`) so root/container CI works. The
security boundary stays the report's Content Security Policy plus escaped
attachment content, and untrusted attachments belong in a container or VM.
Opt-in `--pdf-sandbox` (off by default) or `PdfOptions.chromiumSandbox: true`
enables the Chromium OS sandbox as defense-in-depth with no silent fallback:
root lacks sandbox privileges and fails clearly, and a container needs a
non-root user with Linux sandbox support (verified with unprivileged user
namespaces) and a runtime/seccomp policy that permits it; Windows and macOS use
their OS sandbox mechanisms. The Chromium headless shell package ships no SUID
sandbox helper, and SUID-helper support is not verified or documented as
available. A sandboxed launch failure
uses fixed single-line guidance (non-root, Linux sandbox support, container and
omit option) without raw Chromium command-line or local path detail; raw detail
stays on `cause` for API callers. Header/page-number escaping, literal footer
text sanitization and the offline HTTP(S)-abort/inline-data invariants stay
unchanged.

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
advanced workflow run `50934069483` on `3e815ed` and S23 run `51088208895` on
`d5908ac` succeeded (Analyze jobs 2m24s / 1m42s, Initialize CodeQL, Perform
CodeQL Analysis and SARIF upload green); the earlier run `50931169267` on
`d712cdc` had failed SARIF processing while default setup was still enabled.

CodeQL alert state at the 2026-12-22 S23 snapshot (GitHub API then: 2 open CodeQL alerts; current 2026-12-23 re-check follows below):

- **Remaining open (#3/#6).** #3 (`js/bad-tag-filter`, warning, security
  severity high, `src/render/chunks.ts:32`, S21 fix) and #6 (same rule,
  `test/helpers/baseline-s4-helpers.ts:52`, S23 fix) are fixed in the current
  advanced-run analysis; their overall alert state remains open only because
  the stale disabled default-setup dynamic instance from `d712cdc` is still
  open. Neither was dismissed; no settings or `paths-ignore` change was made.
- **Fixed (#1, #7–#23, #34, #48–#50).** #1 (SVG logo ReDoS) was fixed by S7
  and verified fixed on 2026-12-20. S23 fixed source #12–#13
  (`js/file-system-race` in `src/compat/options.ts` and `src/input/load.ts`),
  scripts #7–#11 (`js/insecure-temporary-file` in
  `scripts/bench-compare-contract.mjs`, `js/file-system-race` in
  `scripts/bench-compare.mjs` and `scripts/stress.mjs`), tests #14–#23 and #34,
  and follow-up #48–#50 created during the S23 pushes (test handle snapshot and
  bench serve read-only open mode `0o600`), verified by post-push run
  `51088208895` on `d5908ac`.
- **Dismissed (#2/#4/#5, #24–#33/#35–#36).** #2/#4/#5 remain dismissed
  test-only. After their files moved into domain folders in #44, CodeQL opened
  the same three unchanged test-only lines under new numbers #115/#116/#117 on
  ef2555b (2026-12-25); those three were dismissed the same day via API as used
  in tests with maintainer approval and GET read-back, pointing back to
  #2/#4/#5. On 2026-12-22, after the test-code fixes were verified post-push,
  the 12 user-approved golden-fixture alerts #24–#33/#35–#36 were dismissed via
  API with `state=dismissed`, `dismissed_reason=used in tests` and comment
  `Static render-golden HTML fixture containing the report's embedded client
  script; not shipped product code.`, each read back via GET. Golden fixtures
  were not edited; no CodeQL settings or `paths-ignore` changed.

Scorecard SARIF uploads originally created 11 code-scanning alerts #37–#47
(created 2026-12-22T12:17:23Z: BranchProtection, PinnedDependencies ×6,
Fuzzing, Maintained, CodeReview, CIIBestPractices).

**Open alert inventory after the approved 2026-12-23 dispositions (historical;
superseded for CodeQL #120 by the 2026-12-31 release-prep snapshot below; read
back via `gh api` per alert and fresh `state=open&per_page=100` query):**
**10 open code-scanning alerts total — 0 CodeQL and 10 Scorecard** (superseding
the S20-C pre-dismissal snapshot of 24 open = 14 CodeQL + 10 Scorecard and the
earlier S20-B snapshot of 25 open = 15 CodeQL + 10 Scorecard).

At the 2026-12-25 check after the #44 structure move and approved dismissal of
renumbered test-only alerts #115–#117, a fresh state=open read-back again
returned 0 open CodeQL alerts (10 Scorecard alerts remain); this predates the
2026-12-31 #120 snapshot below.

Release-prep audit snapshot (read-only API check, 2026-12-31): 0 open
secret-scanning alerts, 0 open Dependabot alerts, and 11 open code-scanning
alerts = 10 expected Scorecard alerts (unchanged set) + one CodeQL warning #120
(`js/useless-assignment-to-local` reported on the static test golden fixture
`test/fixtures/render-golden/attachments-presentation.html`). The finding's
root cause is shipped client code: the legacy copy helper in
`src/render/report-client.ts` initialized the result boolean and overwrote it
in both `try` and `catch`. The source was fixed by removing that unused
initializer (`let ok: boolean;`; behavior unchanged) rather than dismissing the
alert; #120 remains open from the prior analysis until the next CodeQL
analysis on push and is expected fixed by this change. `gh secret list` names
only `NPM_TOKEN`. No other open production-code CodeQL alert is in the set.

Post-release verification (2026-12-31, after push and publication): CodeQL run
52982313739 on `d9f06b0` succeeded and alert **#120** is `state: fixed`
(`fixed_at` `2026-12-31T14:33:40Z`), fixed in source and not dismissed. A
fresh `state=open` query returned **10 open code-scanning alerts, all expected
Scorecard** (0 open CodeQL, 0 open secret-scanning, 0 open Dependabot).

Release-prep audit snapshot (read-only API check, 2027-01-02): 0 open
secret-scanning alerts, 0 open Dependabot alerts, and 21 open code-scanning
alerts = 10 expected Scorecard alerts (unchanged set) + 11 open CodeQL alerts
from the 0.11.0 PDF tests (#121–#131: `js/incomplete-sanitization` in
`test/pdf/pdf-sandbox.test.ts` and `test/pdf/pdf-tagged.test.ts`,
`js/incomplete-multi-character-sanitization` in `test/pdf/pdf-paper.test.ts`,
and `js/file-system-race` in `test/cli/pdf-paper-cli.test.ts`). All 11 are in
test files, none is in shipped code or the package tarball, and none was
dismissed during this release prep; at that snapshot they remained open for
disposition. `gh secret list` names only `NPM_TOKEN`. No open production-code
CodeQL alert is in the set.

Post-fix verification (2027-01-02, after push): commit `02f3662` fixed the
test-only alerts in source (not dismissed), CodeQL run 53233816482 on `e7a6552`
succeeded, and alerts **#121–#131** are `state: fixed` (`fixed_at`
`2027-01-02T02:11:00Z`). A fresh `state=open` query returned **10 open
code-scanning alerts, all expected Scorecard** (0 open CodeQL, 0 open
secret-scanning, 0 open Dependabot).

Post-release verification (2027-01-02, tag `v0.11.0` on `74457ba`): CodeQL run
`53246165444` on `74457ba` succeeded and alerts **#121–#131** remain
`state: fixed` (fixed in source, not dismissed). Fresh live queries: **10 open
code-scanning alerts, all expected Scorecard** (#37–#43, #45–#47); 0 open
CodeQL; 0 open secret-scanning; 0 open Dependabot. `npm stage approve`
(stage `95313251-d383-46c6-8336-30e5845cb175`) was approved by the maintainer
with 2FA; `tolkira@0.11.0` is the npm `latest` and the GitHub Release
`v0.11.0` is immutable with five verified assets (live evidence:
`openspec/changes/archive/2027-01-02-email-default-wrap/release-live-evidence.md`).

Post-release verification (2027-01-02, tag `v0.11.1` on `0350b41`): release
workflow `53317247812` succeeded (`gate-linux`, `gate-macos` after a hosted
runner-capacity rerun, `package`, `attest`, `publish`); CodeQL run
`53316017362` on `0350b41` succeeded. Fresh live queries: **10 open
code-scanning alerts, all expected Scorecard** (#37–#43, #45–#47); 0 open
CodeQL; 0 open secret-scanning; 0 open Dependabot. `npm stage approve`
(stage `03c42fa1-be86-4f17-8cb1-9141da9e8188`) was approved by the maintainer
with 2FA; `tolkira@0.11.1` is the npm `latest` and the GitHub Release
`v0.11.1` is immutable with five verified assets (live evidence:
`openspec/changes/archive/2027-01-02-feature-layout-planner/release-live-evidence.md`).

- **CodeQL (0 open at the 2026-12-23 snapshot; #120 fixed after the 2026-12-31
  push analysis and #121–#131 fixed after the 2027-01-02 push analysis, as
  recorded above).** High-severity alert **#87**
  (`js/incomplete-multi-character-sanitization`) is **`state: fixed`**
  (`fixed_at` `2026-12-23T20:56:02Z`): test commit `b51099a` replaced the
  `templateText` tag-strip regex in `test/pdf/pdf-header-s18.test.ts` with an exact
  linear `<`..`>` scan and CodeQL run `51435711274` succeeded on `0164f68` —
  **fixed in code, not dismissed** via API. After explicit user approval on
  2026-12-23, the 12 regenerated golden-fixture alert numbers (#88–#91, #93,
  #94, #96–#101 on `test/fixtures/render-golden/minimal.html` and
  `attachments-presentation.html`, where S24–S26 script changes re-created
  line-shifted instances of the static embedded client script; related
  numbers #92/#95 were already `state=fixed`) were dismissed with reason
  `used in tests` and an explanatory comment, and stale disabled-default-setup
  alerts #3 (`src/render/chunks.ts`) and #6 (`test/helpers/baseline-s4-helpers.ts`) were
  dismissed with reason `false positive` and an explicit comment (`Fixed in
  advanced CodeQL analysis; stale instance from disabled default setup`).
  Every dismissal was read back individually (`state: dismissed`, expected
  `dismissed_reason`) and the fresh `state=open` query returned zero CodeQL
  alerts. No production code was changed to chase golden-fixture alerts and no
  CodeQL `paths-ignore` or analysis configuration was changed.
- **Scorecard (10 open, documented as expected/accepted open for 0.11.1).**
  Only `BranchProtectionID` #37 is due to unprotected `main` (accepted
  expectation). `PinnedDependenciesID` #38–#43 (6 alerts on `ci.yml` and
  `release.yml`) are Scorecard `npmCommand` findings: Scorecard's model flags
  npm commands (`npm ci`, `npm install -g npm@12.2.3`, `npm pack`/`npm sbom`)
  that are not pinned by a package integrity hash (versions are pinned, hashes
  are not) — these are not unpinned action SHAs; acceptable/expected for 0.11.1
  with a review trigger if the upstream model or workflow changes.
  `MaintainedID` #45 reflects a repository younger than 90 days (automatic
  over time). `CodeReviewID` #46 reflects 0/30 reviewed/approved changesets in
  the solo-maintainer workflow without PR approvals. `CIIBestPracticesID` #47
  reflects no maintained OpenSSF Best Practices badge. `FuzzingID` #44 is
  `state: fixed` (fixed at 2026-12-22T15:49:08Z) after S22's `fast-check`
  property tests landed. These remain separate Scorecard findings, not CodeQL
  or B-097 findings.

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
not a code defect, and it is not suppressed. Only alert #37
(`BranchProtectionID`) is due to unprotected `main`; the other open Scorecard
alerts (#38–#43, #45–#47) have the per-check reasons recorded in the current
open alert inventory above.

## Release asset attestation and provenance

The release workflow (`.github/workflows/release.yml`) attests the checked
release tarball and CycloneDX SBOM with Sigstore build provenance in a separate
non-build `attest` job that waits on `package` (`needs: package`). The job runs
with only `contents: read`, job-scoped `id-token: write` and
`attestations: write`; `artifact-metadata: write` is not granted because the
attestation does not use registry storage records (`push-to-registry` is not
set). It has no checkout, `npm ci`, build, pack, package check, smoke, SBOM
generation, release step, secrets or `NPM_TOKEN`. It downloads the same-run
`tolkira-release` and `tolkira-sbom` artifacts with pinned
`actions/download-artifact` v8.0.2, verifies the tarball against the `package`
job's SHA-256 output with `sha256sum -c -`, then runs pinned `actions/attest`
v4.2.2 (`1e69f48acb82d1966a394da916b4c1698aa569d6`) twice with `subject-path`
only (tarball and SBOM; no `sbom-path` or predicate inputs) for per-asset
provenance. Each step's `bundle-path` output is copied to
`tolkira-<version>.tgz.sigstore.json` and
`tolkira-sbom.cdx.json.sigstore.json`, and both are uploaded as
`tolkira-provenance` (pinned `actions/upload-artifact` v7.0.2, 14-day
retention, `if-no-files-found: error`).

The `publish` job needs both `package` and `attest`, so npm staging waits on
attestation; it keeps only `contents: read`, `id-token: write` and
`NPM_TOKEN`, with no checkout, build, pack, package check, smoke or SBOM
generation. The `package` job stays `contents: read` only.

The workflow does not create a GitHub Release. After explicit per-version
approval and staging, the maintainer downloads `tolkira-provenance` from the
release run and manually attaches the checked tarball, `.sha256`, SBOM and both
`.sigstore.json` bundles to the GitHub Release. Verify online with
`gh attestation verify tolkira-<version>.tgz --repo Silasoa/tolkira` (and the
same for `tolkira-sbom.cdx.json`), or offline with
`--bundle tolkira-<version>.tgz.sigstore.json` or
`--bundle tolkira-sbom.cdx.json.sigstore.json`. Live verification is a
post-approval check, never a reason to tag or create a release early.

Verified against upstream `ossf/scorecard` `main` source on 2026-12-23:
`probes/releasesAreSigned/impl.go` `signatureExtensions` already includes
`.sigstore.json` (and `.sigstore`, `.asc`, `.minisig`, `.sig`, `.sign`), whereas
`releasesHaveProvenance` (`provenanceExtensions`) looks for `.intoto.jsonl`.
Scorecard `Signed-Releases` (`checks/evaluation/signed_releases.go`) scores
over the last five releases with assets (`releaseLookBack = 5`), and
`releasesAreImmutable` scores an immutable release at 10 (treated like
provenance). So attached `.sigstore.json` bundles and immutable releases count
without `.intoto.jsonl` files, while Scorecard Signed-Releases still improves
gradually over the last five releases as newer releases displace older unsigned
ones — no immediate full score is promised. Older releases (including v0.7 and
v0.8) are not retroactively signed or mutated.

GitHub immutable releases were enabled by the coordinator on 2026-12-23 via
`PUT /repos/Silasoa/tolkira/immutable-releases` after verifying this workflow's
asset-before-publish ordering (step 7 above: manual draft with all assets
attached before publish; workflow never creates a release) and prior read-back
`{"enabled":false,"enforced_by_owner":false}` (2026-12-22). Post-enablement GET
read-backs on 2026-12-23 (coordinator and S20-B re-read at
2026-12-23T20:17:53Z) returned
`{"enabled":true,"enforced_by_owner":false}`. Enablement applies only to
releases published after enablement, not retroactively to existing releases,
and older releases are not retroactively signed. Because published immutable
release assets cannot be changed, attach and check all five assets (tarball,
`.sha256`, SBOM and both `.sigstore.json` bundles) on the manual draft before
publishing. Live post-approval attestation verification (task 21.5) remains
pending until explicit per-version maintainer approval.
