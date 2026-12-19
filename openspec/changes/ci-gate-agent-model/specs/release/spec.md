# Spec Delta

## ADDED Requirements

### Requirement: Use CodeQL advanced configuration for JavaScript/TypeScript and Actions

The repository SHALL use a committed `.github/workflows/codeql.yml` CodeQL advanced configuration (not default setup) for `javascript-typescript` and `actions`, with the strongest supported built-in query suite, push/PR/weekly/dispatch triggers, least-privilege permissions, verified SHA pins and documented admin switch to disable default setup. The weekly schedule overrides B-073 and S20 updates it; existing alerts #1/#3 persist until S7/S21.

#### Scenario: Advanced CodeQL workflow triggers, languages and permissions

- **WHEN** `.github/workflows/codeql.yml` is inspected
- **THEN** it runs on `push` to `main`, `pull_request` to `main`, a weekly
  `schedule` and `workflow_dispatch`
- **AND** it analyzes `javascript-typescript` and `actions`
- **AND** it selects `security-and-quality` if supported, otherwise
  `security-extended`, at the verified upstream action version
- **AND** top-level permissions contain only `contents: read`
- **AND** the analysis job has only `contents: read`, `security-events: write`
  and (where required) `actions: read`
- **AND** it contains no `pull_request_target`, secret reference or
  `id-token: write`

#### Scenario: Default setup coexistence and existing alerts

- **WHEN** the advanced workflow is added while GitHub default setup is enabled
- **THEN** documentation states the admin switch to disable default setup via
  GitHub settings/API before relying on the workflow
- **AND** existing open alerts #1 (logo ReDoS, fixed by S7) and #3 (CSP script
  end-tag parser, fixed by S21) are documented as persisting until those slices
  land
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

### Requirement: Run OpenSSF Scorecard without external publication

The repository SHALL provide an OpenSSF Scorecard workflow on pushes to main and `workflow_dispatch` only by default (no weekly cron unless the recorded D8 override updates B-073), with top `contents: read`, job `security-events: write`, no `id-token`/secrets, `publish_results: false`, verified SHA pins, timeout/concurrency and SARIF upload to code scanning. The expected main Branch-Protection finding is documented, not fixed by changing branch protection.

#### Scenario: Scorecard triggers and least privilege

- **WHEN** the Scorecard workflow is inspected under the default decision
- **THEN** it runs on `push` to `main` and `workflow_dispatch`, with no
  `schedule` trigger
- **AND** top-level permissions are only `contents: read`
- **AND** the job has only `contents: read` and `security-events: write`
- **AND** it has no `id-token: write`, no secrets, no `pull_request_target` and
  sets `publish_results: false`
- **WHEN** the user selects the D8 weekly-scorecard alternative
- **THEN** the schedule + B-073 override and S20 backlog update are recorded

#### Scenario: SARIF upload and expected branch-protection finding

- **WHEN** the Scorecard action runs
- **THEN** it writes `results.sarif` with `results_format: sarif`
- **AND** the upload-sarif action uploads that file to code scanning
- **AND** the workflow docs/gate record state that Branch-Protection may flag
  the currently unprotected `main` branch while the release-tags ruleset stays
  unchanged

#### Scenario: Workflow pin and lint coverage

- **WHEN** workflow config tests and the CI workflows lint job run
- **THEN** Scorecard actions are SHA-pinned with version comments
- **AND** checkout credentials are disabled and the job has a timeout
- **AND** all workflow files are covered by the pin/checkout/permission/secret
  tests and by actionlint/zizmor

### Requirement: Cover every workflow in workflow contract tests

Workflow tests SHALL scan every YAML workflow under `.github/workflows/` for 40-hex action pins with version comments, `persist-credentials: false` on checkouts, least-privilege top-level permissions and secret/token occurrences only in the approved release publish mapping. New security workflows SHALL have focused trigger/job/permission tests; existing release gate/package/digest/SBOM/publish isolation tests SHALL stay unchanged and green.

#### Scenario: New workflow drift fails tests

- **WHEN** a workflow adds an unpinned action, a pin without a version comment,
  a checkout with persisted credentials, or a write permission/secrets at the
  wrong scope
- **THEN** the workflow config tests fail
- **AND** the failure names the workflow/file/line context

#### Scenario: Release workflow contract preserved

- **WHEN** the release workflow is inspected after adding the security
  workflows
- **THEN** its Linux/macOS gates, package/publish job split, digest
  verification, SBOM/signature checks and `id-token: write` scope in publish
  are unchanged
- **AND** all existing release workflow tests pass
