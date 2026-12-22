# Spec Delta

## ADDED Requirements

### Requirement: Use CodeQL advanced configuration for JavaScript/TypeScript and Actions

The repository SHALL commit `.github/workflows/codeql.yml` as its advanced configuration for `javascript-typescript` and `actions`: strongest query suite, buildless extraction (default `none`; no `build-mode` on the combined-language job), push/PR/weekly/dispatch, least-privilege permissions and SHA pins. Default setup SHALL be disabled (`state: not-configured`, verified 2026-12-22), an advanced run SHALL succeed with SARIF uploaded, and the weekly schedule overrides B-073 (S20 updates it).

#### Scenario: Advanced CodeQL workflow triggers, languages and permissions

- **WHEN** `.github/workflows/codeql.yml` is inspected
- **THEN** it runs on `push` to `main`, `pull_request` to `main`, a weekly
  `schedule` and `workflow_dispatch`
- **AND** it analyzes `javascript-typescript` and `actions`
- **AND** both languages use buildless extraction (the default `none`) without
  an explicit `build-mode` input on the combined-language job
- **AND** it selects `security-and-quality` if supported, otherwise
  `security-extended`, at the verified upstream action version
- **AND** top-level permissions contain only `contents: read`
- **AND** the analysis job has only `contents: read`, `security-events: write`
  and (where required) `actions: read`
- **AND** it contains no `pull_request_target`, secret reference or
  `id-token: write`

#### Scenario: Default setup disabled

- **WHEN** the advanced workflow lands and the default-setup admin switch is
  recorded
- **THEN** documentation states the admin switch to disable default setup via
  GitHub settings/API and records the verified disabled state (`state:
  not-configured`, verified 2026-12-22) and the green advanced workflow run
  with SARIF uploaded (`50934069483` on `3e815ed`)
- **AND** no upstream action SHA/version is guessed; pins are verified at
  implementation time

#### Scenario: Pinned, linted actions and the B-073 override

- **WHEN** the workflow config test scans all workflows and the CI workflows
  job runs actionlint/zizmor
- **THEN** every CodeQL `uses:` line is a 40-hex pin with an accurate version
  comment
- **AND** checkout uses `persist-credentials: false` and the job has a timeout
  and concurrency
- **AND** actionlint and zizmor pass without an unreasoned suppression
- **AND** the weekly schedule override of B-073 is recorded and updated in S20

### Requirement: Document the open code-scanning alert inventory

Documentation SHALL record the complete open code-scanning alert inventory (32 open on 2026-12-22), separating inherited default-setup alerts from advanced-run alerts, with group dispositions and no claim that unfixed alerts are resolved.

#### Scenario: Open alert inventory documented and scoped

- **WHEN** the CodeQL documentation is reviewed after advanced run
  `50934069483` on `3e815ed`
- **THEN** inherited default-setup alerts #1/#3/#6 are separated from
  advanced-run alerts #7–#36: #1 (logo ReDoS) fixed by S7 (verified fixed
  2026-12-20); #3 (CSP script end-tag parser, `src/render/chunks.ts:32`) open
  until S21; #6 (`js/bad-tag-filter` at `test/baseline-s4-helpers.ts:52`) open
  test-only to dismiss as used-in-tests or fix alongside S21 (not fixed by
  S21's `src` change); #2/#4/#5 dismissed test-only
- **AND** advanced-run #7–#36 (created 2026-12-22T00:23:08Z, `security-and-quality`
  suite) are recorded as open trigger-gated follow-ups: source #12/#13 triaged
  to B-095, scripts #7–#11 to B-096, and tests/fixtures #14–#36 (23 findings)
  to B-097 as candidates for dismiss-as-used-in-tests or the next
  maintenance/security pass, none fixed or dismissed

### Requirement: Publish OpenSSF Scorecard results publicly

The repository SHALL run OpenSSF Scorecard on push to main and
`workflow_dispatch` only (no weekly cron; B-073 kept) with top `contents: read`,
one job holding `contents: read`, `security-events: write` and
`id-token: write`, `publish_results: true`, SHA pins and SARIF upload. Results
publish publicly to the OpenSSF Scorecard API/badge with no secrets; only that
job has `id-token: write`, upstream restrictions verified before pins/tests, and
the Branch-Protection finding is documented.

#### Scenario: Upstream Scorecard publishing requirements verified

- **WHEN** implementation begins, before pinning tests or action SHAs
- **THEN** official upstream Scorecard publishing docs/action metadata are
  checked and evidence recorded for exact top-level and job permissions
  (including whether `actions: read` is required and job-scoped
  `id-token: write`), trigger restrictions (including experimental
  `workflow_dispatch`), allowed actions and runner/env restrictions
- **AND** if verification requires a different trigger or permission set, the
  evidence and B-073 impact are recorded before changing this contract

#### Scenario: Scorecard triggers, permissions and workflow restrictions

- **WHEN** the Scorecard workflow is inspected
- **THEN** it runs on `push` to `main` and `workflow_dispatch`, with no
  `schedule` trigger
- **AND** top-level permissions are only `contents: read`, with no top-level
  env/defaults or write permissions
- **AND** the single Ubuntu-hosted analysis job has `contents: read`,
  `security-events: write` and `id-token: write`, and no other job has
  `id-token: write`
- **AND** it has no secrets, `pull_request_target`, job env/defaults,
  containers or services, uses only approved actions (checkout,
  scorecard-action, upload-sarif), and keeps timeout/concurrency
- **AND** `workflow_dispatch` is upstream-experimental for Scorecard;
  publishing there is verified and any limitation documented without adding a
  weekly cron

#### Scenario: Public results, SARIF upload and branch-protection finding

- **WHEN** the Scorecard action runs with `publish_results: true`
- **THEN** results publish publicly to the OpenSSF Scorecard API, enabling the
  public badge/viewer, and docs/comments state that results are public
- **AND** it writes `results.sarif` with `results_format: sarif` and the
  upload-sarif action uploads it to code scanning
- **AND** publish-failure handling is verified/documented and Scorecard
  findings alone do not fail CI
- **AND** docs/gate record state that Branch-Protection may flag the currently
  unprotected `main` branch while the release-tags ruleset stays unchanged
- **AND** actionlint/zizmor accept `publish_results` and the job-scoped
  `id-token: write` without an unreasoned suppression

#### Scenario: Workflow pin and lint coverage

- **WHEN** workflow config tests and the CI workflows lint job run
- **THEN** Scorecard actions are SHA-pinned with version comments
- **AND** checkout credentials are disabled and the job has a timeout
- **AND** all workflow files are covered by the pin/checkout/permission/secret
  tests and by actionlint/zizmor

### Requirement: Cover every workflow in workflow contract tests

Workflow tests SHALL scan every YAML workflow under `.github/workflows/` for 40-hex action pins with version comments, `persist-credentials: false` on checkouts, least-privilege top-level permissions and approved token/secret scopes only (`NPM_TOKEN` only in release publish; `id-token: write` only in release publish and Scorecard jobs). New security workflows SHALL test triggers/jobs/permissions; existing release gate/package/digest/SBOM/publish isolation tests SHALL stay green.

#### Scenario: New workflow drift fails tests

- **WHEN** a workflow adds an unpinned action, a pin without a version comment,
  a checkout with persisted credentials, or a write permission/secrets at the
  wrong scope
- **THEN** the workflow config tests fail
- **AND** the failure names the workflow/file/line context

#### Scenario: Approved token and secret scopes

- **WHEN** workflow contract tests scan every workflow for secrets and token
  permissions
- **THEN** only the release publish job references `NPM_TOKEN`/secrets and
  receives `id-token: write`
- **AND** the Scorecard analysis job receives `id-token: write` solely for
  public result publishing and has no secrets
- **AND** every other workflow/job has no `id-token: write` or secret reference

#### Scenario: Release workflow contract preserved

- **WHEN** the release workflow is inspected after adding the security
  workflows
- **THEN** its Linux/macOS gates, package/publish job split, digest
  verification, SBOM/signature checks and `id-token: write` scope in publish
  are unchanged
- **AND** all existing release workflow tests pass

## MODIFIED Requirements

### Requirement: Pin and lint the workflow dependencies

Every `uses:` in a workflow SHALL reference a 40-hex commit with a version comment. Dependabot SHALL keep the pins current with a cooldown of at least seven days. CI SHALL run actionlint and zizmor; a finding SHALL fail the job unless it has a written suppression reason. Checkouts SHALL set `persist-credentials: false`, `id-token: write` SHALL be scoped only to the release publish and Scorecard analysis jobs, and the release workflow SHALL NOT restore a package-manager cache.

#### Scenario: An unpinned action fails the config test

- **WHEN** a workflow adds `uses: owner/action@v1`
- **THEN** the workflow config test fails
- **AND** the same holds for a pin without a version comment

#### Scenario: A workflow finding fails CI

- **WHEN** actionlint or zizmor reports a finding
- **THEN** the workflows job fails
- **AND** a suppression without a reason does not pass review

#### Scenario: Pins stay current

- **WHEN** Dependabot opens an action update
- **THEN** it updates the commit SHA and the version comment
- **AND** the workflow config test still passes

#### Scenario: Approved workflow token scopes

- **WHEN** all workflows are scanned for secrets and token permissions
- **THEN** `id-token: write` appears only in the release publish job and the
  Scorecard analysis job
- **AND** only the release publish job references `NPM_TOKEN` or other secrets
- **AND** the Scorecard analysis job has no npm token or secrets

### Requirement: Keep the npm token out of the build job

Only the release `publish` job SHALL map `NPM_TOKEN`; `id-token: write` SHALL be allowed only in the release `publish` job and the Scorecard analysis job. The `package` job SHALL run with `contents: read`, SHALL NOT receive the npm token or `id-token: write`, and SHALL be the only release-workflow job that checks out the repository, installs dependencies, builds, packs or smokes the package. The `publish` job SHALL reference the `release` environment.

#### Scenario: The token-bearing job has no build inputs

- **WHEN** the release workflow is inspected
- **THEN** the `publish` job has no checkout, `npm ci`, build, pack, package
  check, smoke, signature check or SBOM step
- **AND** it downloads the `tolkira-release` artifact and verifies its digest
- **AND** it is the only job with `NPM_TOKEN`
- **AND** `id-token: write` appears only in this publish job and the Scorecard
  analysis job

#### Scenario: The package job cannot deploy

- **WHEN** the `package` job is inspected
- **THEN** its permissions are `contents: read` only
- **AND** it does not reference `secrets.NPM_TOKEN` or `id-token: write`

#### Scenario: The Scorecard job has no npm token or secrets

- **WHEN** the Scorecard analysis job is inspected
- **THEN** it has job-scoped `id-token: write` for public result publishing only
- **AND** it has no `NPM_TOKEN`, secrets or persisted checkout credentials
