# S11 upstream evidence — OpenSSF Scorecard publishing (task 11.1 pre-step)

Retrieval date: 2026-12-22. All values below were read from the listed
official sources on that date; no action SHA, version comment, input or
permission in this file is guessed. This file records evidence only and does
not change the spec, design or tasks.

## Sources checked (2026-12-22)

- `ossf/scorecard-action` latest release: <https://github.com/ossf/scorecard-action/releases/tag/v2.6.0> (GitHub API `releases/latest`, release id `450919236`)
- `ossf/scorecard-action` action metadata: <https://github.com/ossf/scorecard-action/blob/main/action.yaml> (note: the file is `action.yaml`, not `action.yml`; `action.yml` returns 404)
- `ossf/scorecard-action` README: <https://github.com/ossf/scorecard-action/blob/main/README.md>
- `ossf/scorecard-action` official public workflow example: <https://github.com/ossf/scorecard-action/blob/main/examples/scorecard.yml>
- `ossf/scorecard-action` official private workflow example: <https://github.com/ossf/scorecard-action/blob/main/examples/scorecard-private.yml>
- `ossf/scorecard-action` tag ref and annotated tag object for `v2.6.0`: GitHub API `git/ref/tags/v2.6.0` and `git/tags/56eaeac26fc540dfface1f07f79b9426f1956b4d`
- `ossf/scorecard-action` source inspected for publish/trigger behavior: <https://github.com/ossf/scorecard-action/blob/main/main.go>, <https://github.com/ossf/scorecard-action/blob/main/options/options.go>, <https://github.com/ossf/scorecard-action/blob/main/internal/publication/publication.go>
- `ossf/scorecard-webapp` API workflow verification code at the commit linked from the README's Workflow Restrictions section: <https://github.com/ossf/scorecard-webapp/blob/9c2f66d5f6ff56ca4a4ac2fba6ec8dcc5379d31c/app/server/verify_workflow.go> and <https://github.com/ossf/scorecard-webapp/blob/9c2f66d5f6ff56ca4a4ac2fba6ec8dcc5379d31c/app/server/post_results.go> (the current `main` tree no longer contains `app/server`; the pinned commit is the source the README links to)
- `actions/checkout` latest release: <https://github.com/actions/checkout/releases/tag/v7.0.1> (GitHub API `releases/latest`)
- `github/codeql-action` releases and tags: <https://github.com/github/codeql-action/releases/tag/v4.39.7> and GitHub API `git/ref/tags/v4.39.7` / `git/tags/faf3e3d1797bc5b1e86869552ce4a683cbc8d678`
- Scorecard checks documentation: <https://github.com/ossf/scorecard/blob/main/docs/checks.md#branch-protection>
- Scorecard README (REST API and badge): <https://github.com/ossf/scorecard/blob/main/README.md#scorecard-rest-api> and `#scorecard-badges`
- GitHub Docs, uploading SARIF: <https://docs.github.com/en/code-security/code-scanning/integrating-with-code-scanning/uploading-a-sarif-file-to-github> (also served as `/en/code-security/how-tos/find-and-fix-code-vulnerabilities/integrate-with-existing-tools/upload-sarif-file`)
- GitHub Docs, OIDC reference: <https://docs.github.com/en/actions/reference/security/oidc>
- GitHub Docs, workflow syntax: <https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax>
- Scorecard public API/badge spot check: `GET https://api.scorecard.dev/projects/github.com/ossf/scorecard-action` returned HTTP 200 JSON; `GET https://api.scorecard.dev/projects/github.com/ossf/scorecard-action/badge` returned HTTP 200 SVG
- Repository state: GitHub API `GET /repos/Silasoa/tolkira` returned `default_branch: main`, `visibility: public`, `private: false`

No listed source was unreachable. The only path correction was
`action.yaml` (not `action.yml`), and the restriction implementation is read
from the README-linked `scorecard-webapp` commit because `app/server` is no
longer on that repository's current `main`.

## 1. `ossf/scorecard-action` release, pin, inputs and publish failure behavior

### Latest stable release and commit SHA

- Latest stable release: `v2.6.0`, published `2026-11-19T05:31:48Z`, `draft: false`, `prerelease: false`.
- `v2.6.0` is an annotated tag. The Git ref `refs/tags/v2.6.0` points to tag object `56eaeac26fc540dfface1f07f79b9426f1956b4d`; the tag object's `object.sha` is commit `23f22cd43608bae7a1f1fa2603d7314dee9538a5`.
- The official public example pins the peeled commit, not the tag-object SHA:

```yaml
uses: ossf/scorecard-action@23f22cd43608bae7a1f1fa2603d7314dee9538a5  # v2.6.0
```

- Release notes state: "This release moves the action to Scorecard v5.7.0, built with Go 1.27.4." They also describe the new `fail_on_publish_error` input (default `false`) and new outputs `results_published` and `publication_status`.
- Use `ossf/scorecard-action@23f22cd43608bae7a1f1fa2603d7314dee9538a5 # v2.6.0` (40-hex commit SHA). Do not pin the annotated tag-object SHA.

### Action metadata (`action.yaml`)

- `runs.using: "docker"`, `runs.image: "docker://ghcr.io/ossf/scorecard-action:v2.6.0"`.
- Inputs (exact required/default values):
  - `results_file`: `required: true` — "OUTPUT: Path to file to store results"
  - `results_format`: `required: true` — "OUTPUT: format of the results [json, sarif, intoto]"
  - `repo_token`: `required: false`, `default: ${{ github.token }}`
  - `publish_results`: `required: false`, `default: false` — "INPUT: Publish results"
  - `file_mode`: `required: false`, `default: archive`
  - `fail_on_publish_error`: `required: false`, `default: false` — "Fail the step when the Scorecard API rejects published results. Network errors, 408, 429 and 5xx responses are retried and only produce a warning."
  - `internal_publish_base_url`: `required: false`, `default: "https://api.scorecard.dev"` (internal testing only)
  - `internal_default_token`: `required: false`, `default: ${{ github.token }}` (internal purpose only)
- Outputs: `results_published` ("true or false"), `publication_status` ("HTTP status code of the final publish attempt, `error` if no response was received, or `skipped` if publishing was not attempted").

### Required inputs for publishing

The README Inputs table marks `results_file` and `results_format` as required,
and `publish_results` as "recommended" (needed for public API/badge/code
scanning publication). The official public example uses:

```yaml
with:
  results_file: results.sarif
  results_format: sarif
  publish_results: true
  fail_on_publish_error: true   # optional; default is false
```

No other input is required. `repo_token` defaults to `${{ github.token }}`;
`file_mode` defaults to `archive`. The `internal_*` inputs are testing-only
and must not be set.

### `fail_on_publish_error` behavior

Exact README statements:

- "By default, a failed publish is reported as a warning annotation, and the step still succeeds."
- "Set `fail_on_publish_error: true` to fail the step when the Scorecard API rejects the results. Network errors, 408, 429 and 5xx responses still produce only a warning, so an outage of the Scorecard API doesn't fail your workflow."
- "The results file is written before publishing, so add `if: always()` to the steps that upload it"
- "The action retries publishing on network errors and on HTTP 408, 429 and 5xx responses. It attempts other 4xx responses, such as a workflow restriction rejection, only once, because retrying won't change the result."

Source confirms this in `main.go` (`reportPublishError`): the action exits 1
only when `fail_on_publish_error` is true and the publish error is a rejected
4xx response (4xx other than retryable 408/429); otherwise a failed publish
prints a warning annotation and the step succeeds. Scorecard findings
themselves (score, check results, SARIF alerts) never fail the action step;
only a rejected publish with `fail_on_publish_error: true` (or an actual
action/scan error) fails it.

Implication for S11: the spec requires publish-failure handling to be
verified/documented and Scorecard findings alone not to fail CI. Leaving
`fail_on_publish_error` at its default `false` (or explicitly setting
`fail_on_publish_error: false`) keeps a rejected publish non-fatal and needs
no `if: always()` for that case; the official v2.6.0 example instead sets
`true` and puts `if: ${{ always() }}` on the upload steps. If S11 sets `true`,
it must add `if: always()` to the SARIF upload step and document that only an
API 4xx rejection fails the step (network/408/429/5xx remain warnings). Either
choice is compatible with the spec; recommend default/`false` for a
non-blocking security workflow and document the behavior.

## 2. Permissions and workflow restrictions

### Official README Workflow Restrictions (quoted)

"If publishing results, our API enforces certain rules on the producing
workflow, which may reject the results. With `fail_on_publish_error: true`, a
rejection fails the Scorecard Action step."

Global workflow restrictions:

- "The workflow can't contain top level env vars or defaults."
- "No workflow level write permissions."
- "Only the job with `ossf/scorecard-action` can use `id-token: write` permissions."

Restrictions on the job containing `ossf/scorecard-action`:

- "No job level env vars or defaults"
- "No containers or services"
- "The job should run on one of the Ubuntu hosted runners."
- "The steps running in this job must belong to this approved list of GitHub actions:"
  - `actions/checkout`
  - `actions/upload-artifact`
  - `github/codeql-action/upload-sarif`
  - `ossf/scorecard-action`
  - `step-security/harden-runner`

### Exact API enforcement (`verify_workflow.go` at README-linked commit)

The API parses the workflow with `actionlint.Parse` and rejects on these exact
errors:

- `workflow contains global env vars or defaults` — `workflow.Env != nil || workflow.Defaults != nil`
- `global perm is set to write-all` — top-level `permissions: write-all`
- `global perm is set to write` — any top-level permission scope set to `write` (including `id-token`)
- `workflow has no job that calls ossf/scorecard-action`
- `workflow has a non-scorecard job with id-token permissions` — any job other than the first scorecard job with `id-token: write`
- `job contains container or service`
- `scorecard job should have exactly 1 'Ubuntu' virtual environment` / `scorecard job has invalid runner label` — accepted labels are exactly `ubuntu-latest`, `ubuntu-22.04`, `ubuntu-20.04`, `ubuntu-18.04`
- `job has unallowed step` — step names limited to the README list above, plus `gcr.io/openssf/scorecard-action` for the project's e2e tests
- `scorecard job contains env vars` — `job.Env != nil`
- `scorecard job must not have defaults set` — `job.Defaults != nil`
- `scorecard job must only have steps with uses` — every step must be an `ExecAction` (`uses:`), so no `run:` steps in the scorecard job

`post_results.go` additionally verifies that the publishing branch equals the
repository's default branch (`scorecardResult.Branch` must be the default
branch or `refs/heads/<default>`), fetches the workflow file at the certificate
commit/workflow ref, and verifies it with the rules above before saving results
to the public bucket.

### Top-level and job permissions: exact verified answer

- `id-token: write` is required for `publish_results: true` and must be
  job-scoped on the scorecard job. README: "Starting from scorecard-action:v2,
  `GITHUB_TOKEN` permissions or job permissions needs to include `id-token:
  write` for `publish_results: true`. This is needed to access GitHub's OIDC
  token which verifies the authenticity of the result when publishing it."
  GitHub Docs OIDC reference: "Without `id-token: write`, the OIDC JWT ID
  token cannot be requested. This setting only enables fetching and setting
  the OIDC token; it does not grant write access to other resources." It can
  be set for a single job.
- Top-level permissions: any read-only permission is allowed; no top-level
  write permission is allowed. The official public example uses
  `permissions: {}` at workflow level and `security-events: write` +
  `id-token: write` at job level. The project spec's top-level
  `permissions: contents: read` is read-only and allowed by the API (the
  restriction only forbids top-level write permissions). The repository's
  existing workflow contract scanner also requires top-level
  `contents: read` only, so `contents: read` is the consistent choice.
- Job permissions:
  - `security-events: write` — required by GitHub code scanning for
    `github/codeql-action/upload-sarif`; present in the official public and
    private examples.
  - `id-token: write` — required for publishing (OIDC); only the scorecard
    job may have it.
  - `contents: read` — required for `actions/checkout` per GitHub OIDC docs
    ("This is required for actions/checkout"); read-only and allowed. The
    official public example omits it at job level, but the README lists it as
    a recommended read for private repositories and it is not forbidden by
    the API restrictions. Keeping it in the job is compatible with upstream.
  - `actions: read` — NOT required for this public repository. The official
    public example omits it; the private example includes it (`actions: read
    # Read the workflow runs of a private repository`); the README lists
    `contents`, `issues`, `pull-requests` and `checks` reads under "Additional
    permissions for private repositories"; GitHub Docs for `upload-sarif`
    mark `actions: read` as "only required for workflows in private
    repositories". Tolkira is public (`private: false`), so omit
    `actions: read` and assert its absence in tests. (The spec already says
    `actions: read` only if verified required.)
- No other permission is required or forbidden by the Scorecard API checks.
  The job must not have env/defaults/containers/services/run steps; workflow
  must not have top-level env/defaults or write permissions; no other job may
  have `id-token: write`.

## 3. Triggers

Exact README statement:

"The following GitHub triggers are supported: `push`, `schedule` (default
branch only).

The `pull_request` and `workflow_dispatch` triggers are experimental.

Running the Scorecard action on a fork repository is not supported.

GitHub Enterprise repositories are not supported."

- Official public example triggers: `branch_protection_rule`, weekly
  `schedule` (`cron: '15 14 * * 0'`), `push: branches: ['main']`, and it has
  job guard `if: ${{ github.event.repository.default_branch == github.ref_name }}`.
- The official `v2.6.0` example does not include `workflow_dispatch`, but the
  README documents it as supported-but-experimental. `main.go` attempts
  publish for any event except `pull_request` (when `publish_results: true`),
  and `options.go` `Validate()` requires `GITHUB_REF == refs/heads/<default>`
  for non-PR events; a manual dispatch on `main` therefore satisfies the
  default-branch check. `post_results.go` independently rejects a non-default
  branch.
- No upstream requirement forces a weekly schedule. `push` to the default
  branch is the supported publishing trigger; `workflow_dispatch` is
  experimental. Tolkira's `main` is the verified default branch, so `push:
  branches: [main]` + `workflow_dispatch` (no `schedule`) is compatible with
  upstream and preserves B-073. Document that `workflow_dispatch` is
  experimental and should be run on `main`; the official default-branch job
  guard is optional but recommended so a manual dispatch on another branch
  fails fast instead of failing inside the action.

## 4. Approved action allowlist, exact pins and upload wiring

### Upstream allowlist vs project allowlist

- Upstream enforced allowlist (README + `verify_workflow.go`): `actions/checkout`,
  `actions/upload-artifact`, `github/codeql-action/upload-sarif`,
  `ossf/scorecard-action`, `step-security/harden-runner` (plus the e2e-only
  `gcr.io/openssf/scorecard-action` in the server verifier).
- Project spec allowlist: checkout, scorecard-action, upload-sarif. This is a
  strict subset of the upstream allowlist and is accepted. `actions/upload-artifact`
  is optional in the README ("Uploading Artifacts ... To disable the upload,
  comment out the `Upload Artifact` value"); omit it and `harden-runner` to
  match the project allowlist.

### Verified pins and version comments

| Action | Upstream latest | Verified 40-hex commit | Version comment | Keep repo pin? |
| --- | --- | --- | --- | --- |
| `actions/checkout` | `v7.0.1` (published `2026-07-20T15:10:05Z`) | `3d3c42e5aac5ba805825da76410c181273ba90b1` (lightweight tag `v7.0.1` points directly to this commit) | `# v7.0.1` | Yes — matches repo pin and official v2.6.0 example |
| `ossf/scorecard-action` | `v2.6.0` (published `2026-11-19T05:31:48Z`) | `23f22cd43608bae7a1f1fa2603d7314dee9538a5` (annotated tag object `56eaeac26fc540dfface1f07f79b9426f1956b4d` peels to this commit) | `# v2.6.0` | New pin; matches official v2.6.0 example |
| `github/codeql-action/upload-sarif` | `v4.39.7` (action release published `2026-12-14T18:03:27Z`) | `536ab0cf61cdc964bbc218ac93b5274e7c297b2c` (annotated tag object `faf3e3d1797bc5b1e86869552ce4a683cbc8d678` peels to this commit) | `# v4.39.7` | Yes — matches repo pin; newer than the v4.39.3 in the official example on `main` |

Use the repository's existing single-space version-comment format
`uses: owner/action@<40-hex> # vX.Y.Z` (existing workflow tests pin this
format; the upstream example uses two spaces before `#`, which is cosmetic).
All three pins are 40-hex commit SHAs, not tag objects.

### Wiring

- Official upload wiring:

```yaml
- name: 'Upload to code scanning'
  if: ${{ always() }}
  uses: github/codeql-action/upload-sarif@<pin> # v4.39.7
  with:
    sarif_file: results.sarif
```

- `github/codeql-action/upload-sarif` input `sarif_file` is the path relative
  to the repository root; GitHub Docs confirm `sarif_file` is the main input
  and `category` is optional. The official Scorecard example uses
  `sarif_file: results.sarif` and omits `category` (one SARIF upload per
  commit/tool).
- `if: ${{ always() }}` on the upload step is used by the official example
  and is specifically recommended when `fail_on_publish_error: true` because
  the results file is written before publishing. With the default `false` it
  is optional, but matching the official example is safe as long as tests
  pin the intended behavior.
- The official example also adds top-level `cache-mode: none` (new GitHub
  Actions key from September 2026). The README Workflow Linters section says:
  "actionlint v1.7.12 and earlier report `unexpected key "cache-mode"`. On
  those versions, `actionlint -ignore 'unexpected key "cache-mode"'`
  suppresses only this finding; other unknown keys are still reported.
  actionlint.kjanat.dev v1.17.0 and later, zizmor, and yamllint accept it."
  CI pins actionlint `1.7.12`, and `cache-mode` is not required by the
  upstream workflow restrictions, so omit `cache-mode` (adding it would
  require a suppression). zizmor `1.33.1` accepts it per the README.

## 5. Public results, badge/API, Branch-Protection and linters

### Public publication and endpoints

- README: "Setting `publish_results: true` replaces the results of the team's
  weekly scans with your own scan results... This option is also needed to
  enable badges on the repository."
- Scorecard README: "To query pre-calculated scores of OSS projects, use the
  [REST API](https://api.scorecard.dev)." "To enable your project to be
  available on the REST API, set `publish_results: true` in the Scorecard
  GitHub Action setting."
- Official badge markdown from both READMEs:

```markdown
[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/{owner}/{repo}/badge)](https://scorecard.dev/viewer/?uri=github.com/{owner}/{repo})
```

- For Tolkira (`Silasoa/tolkira`):
  - Badge SVG: `https://api.scorecard.dev/projects/github.com/Silasoa/tolkira/badge`
  - Viewer: `https://scorecard.dev/viewer/?uri=github.com/Silasoa/tolkira`
  - Project REST endpoint: `https://api.scorecard.dev/projects/github.com/Silasoa/tolkira` (same pattern verified against `ossf/scorecard-action`: HTTP 200 JSON; badge endpoint HTTP 200 SVG)
- `publish_results: true` means results are public; docs must state that and
  make no claim about replacing an upstream scan. The action's
  `internal_publish_base_url` default is `https://api.scorecard.dev`.

### Expected Branch-Protection finding

Scorecard `docs/checks.md` (`## Branch-Protection`):

- Risk: `High` (vulnerable to intentional malicious code injection)
- "This check determines whether a project's default and release branches are protected with GitHub's branch protection or repository rules settings."
- "Note: The following settings queried by the Branch-Protection check require an admin token: `DismissStaleReviews`, `EnforceAdmins`, `RequireLastPushApproval`, `RequiresStatusChecks` and `UpToDateBeforeMerge`. If the provided token does not have admin access, the check will query the branch settings accessible to non-admins and provide results based only on these settings."

Tolkira's `main` is currently unprotected (the release-tags ruleset exists),
so Branch-Protection is expected to be reported. This is a repository
setting, not a code defect; S11 does not change branch protection or
rulesets, and the finding is documented rather than suppressed.

### Linter handling (`publish_results` / OIDC)

- No upstream documentation was found describing a special actionlint or
  zizmor rule for `publish_results` or job-scoped `id-token: write`;
  `publish_results` is an action input, not a workflow key, and the official
  v2.6.0 example is itself linted in `ossf/scorecard-action` CI with
  actionlint, zizmor and yamllint.
- The only documented linter caveat is `cache-mode: none` (actionlint
  `<=1.7.12` reports `unexpected key "cache-mode"`; zizmor accepts it). Omit
  `cache-mode` to avoid a suppression with the pinned actionlint `1.7.12`.
- The project's CI runs actionlint `1.7.12` and zizmor `1.33.1 --offline
  --persona=regular`; S11 11.2 must verify both accept the new workflow and
  the job-scoped `id-token: write` without an unreasoned suppression.

## 6. Reconciliation and implications for S11 tests/workflow

### Discrepancies vs design/tasks expectations (no blocking contradiction)

1. **Top-level permissions:** design/spec expect top-level `contents: read`.
   The official v2.6.0 public example uses `permissions: {}`. Both are
   read-only and accepted by the API; upstream restrictions only forbid
   top-level write permissions. Keep `contents: read` because the project's
   workflow scanner requires top-level `contents: read` only. No spec change
   required.
2. **Job `contents: read` / `actions: read`:** the official public example
   job has only `security-events: write` and `id-token: write`; the README
   recommends `contents`/`issues`/`pull-requests`/`checks` reads for private
   repositories, and GitHub Docs say `actions: read` is only required for
   private repositories. Verified answer: `actions: read` is NOT required for
   public Tolkira — omit it. `contents: read` at job level is allowed and
   needed for checkout per GitHub docs; keep it as the spec expects. No
   spec change required.
3. **`fail_on_publish_error`:** default is `false` (failed publish is a
   warning and the step succeeds); `true` fails only on a rejected 4xx API
   response (network/408/429/5xx stay warnings) and requires `if: always()`
   on upload steps. The official v2.6.0 example sets `true`; the spec only
   requires verified/documented publish-failure handling and that findings
   alone do not fail CI. Recommend leaving it `false`/omitted (document the
   behavior) or, if following the example's `true`, add `if: always()` to the
   upload step. No spec change required, but document the chosen behavior.
4. **Triggers:** upstream supports `push` and `schedule` (default branch
   only); `workflow_dispatch` is explicitly experimental; `pull_request` is
   also experimental. Upstream does not require a schedule. `push` to `main`
   + `workflow_dispatch` only is compatible with upstream and preserves B-073.
   Document the experimental status; consider the official job guard
   `if: ${{ github.event.repository.default_branch == github.ref_name }}` so
   manual dispatch on a non-main branch fails fast. No spec change required.
5. **Official example extras:** `schedule`, `branch_protection_rule`,
   `actions/upload-artifact`, `cache-mode: none`, and `fail_on_publish_error:
   true` are in the official example but not required by the restrictions or
   the project spec. S11 intentionally uses only `push`/`workflow_dispatch`
   and the three approved actions; omit `cache-mode` because actionlint
   `1.7.12` rejects it and it is not required.
6. **Upload-sarif pin:** the official example on `main` pins `v4.39.3`, while
   the repository already pins the newer latest release `v4.39.7`
   (`536ab0cf61cdc964bbc218ac93b5274e7c297b2c`). Keep the repository pin;
   it is verified against upstream release/tag data.

### Exact values for S11 workflow and contract tests

- Triggers: `push: branches: [main]`, `workflow_dispatch`; no `schedule`, no
  `pull_request`/`pull_request_target`.
- Top-level permissions: `contents: read` only; top-level `concurrency`; no
  top-level env/defaults.
- Job: one Ubuntu job (`runs-on: ubuntu-latest`), job-level `timeout-minutes`,
  no job env/defaults/container/services, no `run:` steps (concurrency stays
  workflow-level, not job-level).
- Job permissions: `contents: read`, `security-events: write`,
  `id-token: write`; no `actions: read`; no other job with `id-token: write`;
  no secrets/`NPM_TOKEN`.
- Actions and pins:
  - `actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1`
    with `persist-credentials: false`
  - `ossf/scorecard-action@23f22cd43608bae7a1f1fa2603d7314dee9538a5 # v2.6.0`
    with `results_file: results.sarif`, `results_format: sarif`,
    `publish_results: true`; `fail_on_publish_error` default/false (or `true`
    with documented `if: always()` upload behavior)
  - `github/codeql-action/upload-sarif@536ab0cf61cdc964bbc218ac93b5274e7c297b2c # v4.39.7`
    with `sarif_file: results.sarif`
- Existing `test/workflow-config.test.ts` fixtures already accept this
  Scorecard shape (top-level `contents: read`; job `contents: read`,
  `security-events: write`, `id-token: write`; `ossf/scorecard-action`
  present; no `actions: read`). The 11.2 implementation still needs the
  explicit Scorecard contract tests for triggers, restrictions, pins/inputs
  and upload wiring, plus actionlint/zizmor and a post-merge public API/badge
  check (`https://api.scorecard.dev/projects/github.com/Silasoa/tolkira` and
  `/badge`).
- `workflow_dispatch` publishing is upstream-experimental; verify the manual
  run on `main` in 11.2 and record any limitation without adding a weekly
  cron. Expected Branch-Protection finding is documented, not fixed.
