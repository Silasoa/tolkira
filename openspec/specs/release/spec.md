# release Specification

## Purpose

The release pipeline proves and publishes exactly the artifact that passed the
gate: it packs once, checks the manifest, types and CLI surface, smokes the same
tarball, records and verifies its digest, and stages it with provenance. It
also verifies dependency signatures, attaches a CycloneDX SBOM and keeps the
workflow dependencies pinned and linted.

## Requirements

### Requirement: Publish the artifact that was checked

The release SHALL pack once in a non-privileged `package` job and upload the
tarball plus its SHA-256 as one artifact. The token-bearing `publish` job SHALL
download that artifact, verify the digest immediately before
`npm stage publish` and stage that exact file. `publish` SHALL NOT pack,
build, run `npm ci`, check the package or smoke it. Both jobs SHALL use the
same pinned npm, and runs for one tag SHALL be serialized.

#### Scenario: The staged file is the checked file

- **WHEN** the package check passes and the smoke test runs in the package job
- **THEN** the smoke test installs the tarball from the pack directory
- **AND** the package job records the tarball's SHA-256 and uploads the tarball
  and digest as `tolkira-release`
- **AND** the publish job downloads that artifact, verifies the digest and
  passes the exact path to `npm stage publish`
- **AND** no step runs `npm stage publish .`

#### Scenario: A check failure blocks staging

- **WHEN** the manifest, publint, attw or the CLI smoke fails
- **THEN** the package job stops
- **AND** no release artifact is uploaded and nothing is staged

#### Scenario: Tag guards still run first

- **WHEN** the tag does not match the package version or is not on
  `refs/heads/main`
- **THEN** the package job fails before any install or pack
- **AND** the guard resolved the full `refs/heads/main` ref, not a short name
- **AND** the existing gate jobs still have to be green

#### Scenario: A tampered artifact cannot be staged

- **WHEN** the downloaded tarball's SHA-256 differs from the digest the package
  job reported
- **THEN** the publish job stops
- **AND** nothing is staged

#### Scenario: One run per tag stages

- **WHEN** two workflow runs exist for the same tag
- **THEN** they queue instead of staging concurrently
- **AND** no run is cancelled between the digest check and the stage

### Requirement: Verify dependency signatures and attach an SBOM

The release SHALL run `npm audit signatures` and generate a CycloneDX SBOM in
the `package` job, after `npm ci` and before the tarball upload. The SBOM SHALL
cover the lockfile's external runtime tree, not bundled code (B-075), and SHALL
be uploaded as `tolkira-sbom` with `if-no-files-found: error`.

#### Scenario: A bad signature blocks the release

- **WHEN** an installed dependency fails signature verification
- **THEN** the package job stops
- **AND** no release artifact is uploaded and nothing is staged

#### Scenario: The SBOM is available

- **WHEN** the package job reaches the SBOM step
- **THEN** the CycloneDX file `tolkira-sbom.cdx.json` is written from the
  lockfile production tree for the package version
- **AND** it is uploaded as the `tolkira-sbom` artifact
- **AND** the upload fails if the file is missing

#### Scenario: No scheduled maintenance job

- **WHEN** the workflows are inspected
- **THEN** no schedule runs the signature check or the SBOM
- **AND** both run only in the release workflow

### Requirement: Keep the release surface unchanged

A release-surface change SHALL NOT add a runtime dependency, change a package
entry point, change a public declaration or bump the version outside its
approved release. A change that adds a package file or changes report bytes
SHALL do so in its own specification change with the report gate.

#### Scenario: Entry points unchanged

- **WHEN** `package.json`, `exports` and the packed compat files are inspected
- **THEN** `bin`, `exports` and the runtime dependency names are unchanged

#### Scenario: The notice change is scoped

- **WHEN** the bundled-license-notice change is archived
- **THEN** `files` gains only `THIRD-PARTY-NOTICES.md`
- **AND** report bytes change only by the notice comment and its displayed size
- **AND** no runtime dependency, entry point, public declaration or version
  changed

#### Scenario: No version change in the tooling change

- **WHEN** a tooling change is archived
- **THEN** the version is unchanged
- **AND** no tag, stage or publish happened

### Requirement: Keep the npm token out of the build job

Only the release `publish` job SHALL map `NPM_TOKEN`; `id-token: write` SHALL
be allowed only in release `publish`, release `attest` and Scorecard analysis.
The `package` job SHALL run with `contents: read`, receive no npm token,
`id-token: write` or `attestations: write`, and be the only release job that
checks out, installs, builds, packs or smokes. The `attest` job SHALL be
non-build with no secrets and download only same-run artifacts; `publish`
SHALL reference the `release` environment.

#### Scenario: The token-bearing job has no build inputs

- **WHEN** the release workflow is inspected
- **THEN** the `publish` job has no checkout, `npm ci`, build, pack, package
  check, smoke, signature check or SBOM step
- **AND** it downloads the `tolkira-release` artifact and verifies its digest
- **AND** it is the only job with `NPM_TOKEN`
- **AND** `id-token: write` appears only in the publish job, the attest job and
  the Scorecard analysis job

#### Scenario: The package job cannot deploy

- **WHEN** the `package` job is inspected
- **THEN** its permissions are `contents: read` only
- **AND** it does not reference `secrets.NPM_TOKEN`, `id-token: write` or
  `attestations: write`

#### Scenario: The attest job has no build inputs

- **WHEN** the `attest` job is inspected
- **THEN** it has no checkout, `npm ci`, build, pack, `NPM_TOKEN` or secrets
- **AND** it downloads the same-run `tolkira-release` and `tolkira-sbom`
  artifacts, verifies the tarball digest and runs only the pinned attestation
  action(s)
- **AND** it holds job-scoped `id-token: write` and `attestations: write` (plus
  `artifact-metadata: write` only if upstream-verified required)
- **AND** it does not create a GitHub Release or publish a package
- **AND** `publish` needs both `package` and `attest`, so no package is staged
  unless attestation succeeds

#### Scenario: The Scorecard job has no npm token or secrets

- **WHEN** the Scorecard analysis job is inspected
- **THEN** it has job-scoped `id-token: write` for public result publishing only
- **AND** it has no `NPM_TOKEN`, secrets or persisted checkout credentials

### Requirement: Protect release tags and gate the publish

The repository SHALL protect `refs/tags/v*` with an active ruleset that blocks
deletion, updates and non-fast-forward changes. It SHALL define a `release`
environment that only accepts `v*` tags and requires the maintainer as
reviewer. The `publish` job SHALL reference that environment. Self-review MAY
stay allowed while the project has one maintainer; the setting and the trigger
to disable it SHALL be recorded.

#### Scenario: A release tag cannot be moved or deleted

- **WHEN** a ruleset on the repository is read back
- **THEN** an active tag ruleset covers `refs/tags/v*`
- **AND** it blocks deletion, update and non-fast-forward
- **AND** no bypass actor is configured

#### Scenario: The publish waits for approval

- **WHEN** a `v*` tag starts the release workflow and both gates pass
- **THEN** the publish job waits on the `release` environment
- **AND** the maintainer approves the deployment before the npm token is used
- **AND** a tag outside `v*` cannot deploy to that environment

#### Scenario: The settings are recorded

- **WHEN** a release is prepared
- **THEN** the ruleset and environment read-back is in the change gate record
- **AND** the self-review decision names its trigger to change

### Requirement: Ship third-party notices with the package

The published package SHALL include `THIRD-PARTY-NOTICES.md` with the full MIT
notice of every third-party component bundled into `dist`. The package check
SHALL require the file in the tarball. The CycloneDX SBOM SHALL remain the
external runtime dependency tree only and SHALL NOT be extended to bundled
code in this change.

#### Scenario: The notice file is in the tarball

- **WHEN** the package check inspects the packed tarball
- **THEN** `THIRD-PARTY-NOTICES.md` is required and listed as a root file
- **AND** a tarball without it fails the check

#### Scenario: The SBOM scope is unchanged

- **WHEN** the release generates the CycloneDX SBOM
- **THEN** it still covers the lockfile's external runtime tree only
- **AND** the bundled component is documented in the notice file instead

### Requirement: Quote versioned paths in workflow commands

Every workflow `run:` command that interpolates the absolute
`/tmp/pack/tolkira-$TOLKIRA_VERSION.tgz` path SHALL quote the complete path as
one shell word. The CI and release workflow files SHALL both be covered.
actionlint with shellcheck SHALL report no `SC2086` finding, and the CI
workflows job SHALL print the shellcheck version so the integration cannot
vanish silently.

#### Scenario: The package jobs install the quoted path

- **WHEN** the CI package job or the release package job installs the checked
  tarball
- **THEN** the absolute tarball path is quoted as a single shell word
- **AND** no `run:` command contains the bare absolute path word

#### Scenario: The linter proof is visible

- **WHEN** the CI workflows job runs actionlint
- **THEN** it prints the shellcheck version it uses
- **AND** any `SC2086` finding fails the job

#### Scenario: The staged file stays checked

- **WHEN** the release stages the tarball
- **THEN** the quoted path still points at the digest-verified
  `tolkira-<version>.tgz`
- **AND** no second tarball is packed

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

Documentation SHALL separate the 32 open CodeQL alerts (2026-12-22 snapshot:
open inherited default-setup #3/#6 and advanced-run #7–#36; inherited #1 is
fixed by S7 and verified fixed 2026-12-20) from 11 open Scorecard
code-scanning alerts #37–#47 created by Scorecard SARIF uploads
(2026-12-22T12:17:23Z), which are not CodeQL or B-097 findings. It SHALL
record group dispositions without claiming unfixed alerts are resolved.

#### Scenario: Open alert inventory documented and scoped

- **WHEN** the CodeQL documentation is reviewed after advanced run
  `50934069483` on `3e815ed`
- **THEN** inherited default-setup alerts #1/#3/#6 are separated from
  advanced-run alerts #7–#36, with the 32 open alerts being #3/#6 and #7–#36,
  and the separate 11 Scorecard code-scanning alerts #37–#47 are listed as
  Scorecard findings, not CodeQL/B-097 findings
- **AND** inherited #1 (logo ReDoS) is fixed by S7 (verified fixed 2026-12-20);
  #3 (CSP script end-tag parser, `src/render/chunks.ts:32`) is open until S21;
  #6 (`js/bad-tag-filter` at `test/helpers/baseline-s4-helpers.ts`) is open test-only
  and scheduled for fix in S23 (not fixed by S21's `src` change); #2/#4/#5 are
  dismissed test-only
- **AND** advanced-run #7–#36 (created 2026-12-22T00:23:08Z,
  `security-and-quality` suite) are recorded as open follow-ups scheduled in
  S23: source #12/#13 to B-095, scripts #7–#11 to B-096, and tests/fixtures
  #14–#36 (23 findings) to B-097 with #14–#23/#34 fixed in test code, #6 fixed
  in the test helper, and golden-fixture #24–#33/#35–#36 dismissed as
  `used in tests` later in S23 (user-approved 2026-12-22) only after those
  test-code fixes are verified post-push; none fixed or dismissed yet and no
  API calls made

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

### Requirement: Attest release assets with a pinned action

Every approved release SHALL create SLSA build provenance attestations for the
checked tarball and CycloneDX SBOM with a pinned upstream-verified
`actions/attest` action in a separate non-build `attest` job using job-scoped
`id-token: write` and `attestations: write` (plus `artifact-metadata: write`
only if verified required). `publish` SHALL wait on `attest` so no package is
staged unless attestation succeeds.

#### Scenario: Tag release run attests tarball and SBOM

- **WHEN** the release workflow runs on an approved `v*` tag
- **THEN** the `attest` job waits on `package` and downloads `tolkira-release`
  and `tolkira-sbom` from the same run
- **AND** it verifies the tarball SHA-256 against the package job output
- **AND** it runs pinned upstream-verified `actions/attest` for both the
  tarball and SBOM and uploads the resulting Sigstore bundle file(s) as
  `tolkira-provenance` for Release attachment after maintainer approval
- **AND** the action's upstream metadata/peeled SHA and version comment were
  verified before pinning; if upstream verification fails, the contract is
  updated and approved before any fallback (such as cosign/Sigstore `sign-blob
  --bundle`), with no silent fallback
- **AND** the `publish` job waits on `attest` as well as `package`
- **AND** the job has no checkout, `npm ci`, build, pack, `NPM_TOKEN` or
  secrets, and only the verified minimal permissions
- **AND** the workflow does not create/tag/publish a GitHub Release or npm
  package from the attest job

#### Scenario: Verification and post-approval attachment

- **WHEN** the maintainer approves the staged npm package and creates/publishes
  the GitHub Release for 0.9.0
- **THEN** the release assets include the checked tarball, `.sha256`, SBOM and
  the Sigstore bundle file(s)
- **AND** docs give `gh attestation verify tolkira-<version>.tgz --repo
  Silasoa/tolkira` and the `--bundle` offline variant for both assets
- **AND** live attestation/verification is recorded after the approved release,
  never by creating a tag or release early
- **AND** no older release is retroactively signed or altered

### Requirement: Document release verification and immutability gates

Docs SHALL give online/offline `gh attestation verify` commands, state older
releases are not retroactively signed, and require explicit per-version
approval before tag/release/stage/publish. The immutable-release setting SHALL
be read back (`enabled: false`, 2026-12-22) and enabled (approved 2026-12-22)
only in S20 after release-workflow asset-before-publish and read-back checks,
for new releases only. Scorecard Signed-Releases docs SHALL state gradual
improvement over the last five releases.

#### Scenario: Immutable releases are enabled after workflow and read-back verification

- **WHEN** S20 prepares and enables the release setting
- **THEN** the repository immutable-release setting is read back and recorded
  before and after enablement (2026-12-22: `enabled: false`,
  `enforced_by_owner: false`; not yet enabled and no API call made)
- **AND** enablement happens only after the release-workflow
  asset-before-publish ordering check and read-back verification, and applies
  only to new releases published after enablement; no retroactive change is
  made
- **AND** Scorecard Signed-Releases documentation states improvement is
  gradual over the last five releases and does not promise an immediate score

### Requirement: Cover every workflow in workflow contract tests

Workflow tests SHALL scan every YAML workflow for 40-hex action pins with version comments, `persist-credentials: false`, least-privilege top-level permissions and approved token/secret scopes only (`NPM_TOKEN` only release publish; `id-token: write` only release publish, release attest and Scorecard analysis; `attestations: write` and optional `artifact-metadata: write` only release attest). Release attest isolation tests SHALL be added and existing release workflow tests SHALL stay green.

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
  receives `NPM_TOKEN`
- **AND** the Scorecard analysis job receives `id-token: write` solely for
  public result publishing and has no secrets
- **AND** the release attest job receives job-scoped `id-token: write` and
  `attestations: write` (plus `artifact-metadata: write` only if
  upstream-verified required), has no secrets or `NPM_TOKEN`, and has no
  checkout/build steps
- **AND** every other workflow/job has no `id-token: write`,
  `attestations: write` or secret reference

#### Scenario: Release workflow contract preserved

- **WHEN** the release workflow is inspected after adding the security
  workflows and release attestation
- **THEN** its Linux/macOS gates, package/publish/attest job split, digest
  verification, SBOM/signature checks and token scopes in publish and attest
  are unchanged from the approved contract
- **AND** all existing release workflow tests pass

### Requirement: Explain open Scorecard alerts with accurate per-check reasons

`SECURITY.md`, `docs/BACKLOG.md` and `docs/CHANGELOG.md` SHALL document the 10 accepted-open Scorecard alerts with per-check reasons: only #37 (`BranchProtectionID`) is caused by unprotected `main`; #38-#43 (`PinnedDependenciesID`) are `npmCommand` steps without an npm package integrity hash (not unpinned action SHAs); #45 is repo age <90 days; #46 is no reviewed/approved PR changesets; #47 is no OpenSSF Best Practices badge. Update #38 checklist post-S28 gate via coordinator `gh`.

#### Scenario: Only branch protection cites unprotected main as its cause

- **WHEN** the current Scorecard alert explanation is read in `SECURITY.md` and the maintained section of `docs/BACKLOG.md`/`docs/CHANGELOG.md`
- **THEN** unprotected `main` is stated only as the cause of #37 (`BranchProtectionID`) and not as the blanket cause of #38-#43 or #45-#47
- **AND** all 10 alerts are still documented as expected/accepted open for 0.9.0 and `FuzzingID` #44 stays `fixed`

#### Scenario: Each remaining Scorecard check reason matches Scorecard rules

- **WHEN** #38-#43, #45, #46 and #47 are described
- **THEN** #38-#43 are described as `npmCommand` usage without npm integrity hash (not unpinned GitHub Action SHAs)
- **AND** #45 mentions repository age under 90 days, #46 mentions absent reviewed/approved PR changesets (solo maintainer workflow), and #47 mentions the missing OpenSSF Best Practices badge

### Requirement: Keep the release ledger and tracker notes accurate

`docs/BACKLOG.md` open-table IDs and maintained closure/release notes SHALL be unique and current after S28 without rewriting frozen archive history, and tracker notes SHALL reflect the recorded post-0.9.0 decisions.

#### Scenario: Open backlog and tracker identifiers are unique and closure notes are current

- **WHEN** `docs/BACKLOG.md` open-table IDs and maintained release status notes are inspected after S28
- **THEN** CR-only text has a unique unused ID (`B-098`) distinct from legacy-shape `B-018`, and B-001/B-002 state their `0.4.0` release while B-007 states its archive and B-079 records its resolution (the options/action block moved to `src/cli/options.ts`)
- **AND** the 2026-12-23 post-0.9.0 governance-ratchet and one combined structure release decisions are recorded as post-0.9.0 items (not S28 code), with the archive-time doc-test path decoupling note recorded and closure notes for B-051, B-079, B-081, B-082 and B-084 recorded

#### Scenario: Legacy-shape B-018 keeps an explicit S28 target and residual trigger

- **WHEN** the `B-018` backlog note is read after S28
- **THEN** it distinguishes legacy-shape validation from CR-only `B-098` and names the S28 target/commit reference plus remaining unvalidated field triggers

### Requirement: Keep dependencies current and lint the workflows

Every `uses:` SHALL use a 40-hex commit with a version comment. Dependabot SHALL keep a 7-day cooldown, no version `ignore` rules and `minor`/`patch`-only grouped dev updates (majors separate). CI SHALL run actionlint and zizmor; findings SHALL fail without a written reason. Checkouts SHALL set `persist-credentials: false` and least-privilege token scopes; no package-manager cache in release.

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
- **THEN** `id-token: write` appears only in the release publish job, the
  release attest job and the Scorecard analysis job
- **AND** `attestations: write` (and `artifact-metadata: write` only if
  upstream-verified required) appears only in the release attest job
- **AND** only the release publish job references `NPM_TOKEN` or other secrets
- **AND** the Scorecard analysis and release attest jobs have no npm token or
  secrets

#### Scenario: Dependabot keeps current dependencies without ignore rules and isolates majors from minor/patch groups

- **WHEN** `.github/dependabot.yml` is parsed by `test/tooling/workflow-config.test.ts`
- **THEN** the npm update entry (`package-ecosystem: npm`, `directory: /`) has `ignore` omitted or an empty array (`expect(npmEntry.ignore ?? []).toEqual([])`), with neither `playwright`/`@playwright/test` nor `fast-check` ignore rules present, and its `groups['dev-dependencies']` contains `dependency-type: development` and `update-types` equal to `['minor', 'patch']`
- **AND** the 7-day cooldown (`default-days: 7`) on both the npm and `github-actions` entries and the `github-actions` update entry structure remain unchanged

### Requirement: Reflect runtime patch bumps in the CycloneDX SBOM without bundling them

The release CycloneDX SBOM generated from the production lockfile tree SHALL record the exact bumped `fast-xml-parser` lockfile component versions (`fast-xml-parser` `5.12.2` and transitive lock versions), while `fast-xml-parser` remains an external runtime dependency (not bundled into `dist` JS and not listed in `THIRD-PARTY-NOTICES.md` unless its code is bundled) and dev-only packages stay excluded from the production SBOM.

#### Scenario: SBOM components and external boundary match the bumped lockfile

- **WHEN** `npm sbom --sbom-format cyclonedx --omit=dev --package-lock-only` runs on the release lockfile and `dist` bundles are audited for external imports
- **THEN** the SBOM `components` list includes `fast-xml-parser` at `5.12.2` and its resolved transitive versions (`fast-xml-builder` `1.3.4`, `is-unsafe` `2.0.4`, `xml-naming` `0.3.1` per the recorded lockfile, or exact lockfile-resolved values if npm deduplication changes before release — always asserted equal to lockfile `node_modules/<pkg>.version`), with zero dev-only components (`fast-check`, `playwright-core`, `@playwright/test`, `playwright`)
- **AND** `dist/index.js` and `dist/cli.js` import `fast-xml-parser` as a bare external package (not inlined) and `THIRD-PARTY-NOTICES.md` is unchanged by the dependency bump
- **AND** packed tarball contents keep the map-free entry set pinned in `test/fixtures/build/parity.json` `tarballEntries` (measured from real pack output, 0 `.map` files) and version literals match the package version

#### Scenario: Stale grouped PR #40 is closed only after the superseding changes land

- **WHEN** the 0.9.1 dependency and Dependabot configuration commits have landed on `main`
- **THEN** the coordinator closes PR #40 with `gh pr close 40 --comment ...` explaining that 1.66.1, `fast-check` 5.0.1 and `fast-xml-parser` 5.12.2 landed directly and that minor/patch grouping now separates major updates, and confirms no stale `dev-dependencies` branch blocks new Dependabot runs
- **AND** closing PR #40 never closes tracking issue #38 or any unrelated issue and is never performed by implementation workers

### Requirement: Keep the release gates at the full browser matrix

The release workflow SHALL NOT be narrowed by the CI browser-matrix change. `gate-linux` and `gate-macos` SHALL keep installing Chromium, Firefox and WebKit (`npx playwright install --with-deps chromium firefox webkit`) and running the unfiltered `npm run test:e2e` over the full collected run set before `package`, and `package` SHALL keep needing both gates. `.github/workflows/release.yml` SHALL remain unchanged by this change.

#### Scenario: Release gates stay full on both operating systems

- **WHEN** `.github/workflows/release.yml` is inspected after this change
- **THEN** `gate-linux` and `gate-macos` still run
  `npx playwright install --with-deps chromium firefox webkit` and
  `npm run test:e2e` without `--project` or a path filter
- **AND** `release.yml` has no diff from the pre-change tree
- **AND** `package` still needs both gates, so a tag cannot publish on narrowed
  browser coverage

#### Scenario: Release workflow tests pin the full gates

- **WHEN** `test/tooling/release-workflow.test.ts` runs
- **THEN** it asserts both gates install all three engines and run unfiltered
  `npm run test:e2e`, with no `continue-on-error` or `|| true` bypass
- **AND** the existing release workflow contract, digest, attestation and
  publish tests stay green

### Requirement: Smoke the checked tarball in pinned Node containers

The release `package` job SHALL run a container install smoke on the checked tarball after its SHA-256 digest is recorded and before the tarball or SBOM is uploaded. The smoke SHALL install that tarball with `npm install` into a clean project inside one digest-pinned `node:22-alpine` container and one digest-pinned `node:22-slim` container.

#### Scenario: Both containers install the exact checked tarball

- **WHEN** the release `package` job reaches the container smoke step
- **THEN** the smoke installs `/tmp/pack/tolkira-$TOLKIRA_VERSION.tgz` into a clean project directory inside `node:22-alpine` and `node:22-slim`
- **AND** the tarball is the exact map-free artifact produced and checked by `package:check` whose entry set is pinned in `test/fixtures/build/parity.json` (0 `.map` files)
- **AND** no project devDependencies and no second package are installed in either container

#### Scenario: A container smoke failure blocks upload and staging

- **WHEN** install, report generation, summary matching, exit-code checking or network isolation fails in either container
- **THEN** the smoke prints the container image, phase and failing command or status and exits non-zero
- **AND** the `package` job stops before uploading `tolkira-release` or `tolkira-sbom`
- **AND** nothing is staged and the `publish` job does not run

#### Scenario: Evidence records both containers

- **WHEN** a green container smoke run completes
- **THEN** `docs/DROP-IN-VALIDATION.md` records the date, commit, workflow run, tarball SHA-256, both image digests, Node and npm versions, and the exit results for legacy JSON, Messages and JUnit XML for each container
- **AND** the recorded run states that the smoke is non-PDF and installs no browser engine

### Requirement: Verify container CLI outputs and network isolation

Inside each pinned container the installed `tolkira` CLI SHALL run with the verification container at `--network none` on legacy Cucumber JSON, Messages NDJSON and JUnit XML fixtures, emit `--json` summaries, and write self-contained HTML reports. The smoke SHALL assert exit codes, non-empty HTML and matching summary counts; it SHALL NOT run `--pdf` or launch a browser.

#### Scenario: All three fixtures render with matching summaries

- **WHEN** the installed CLI runs in each container on `test/fixtures/legacy/minimal.json`, `test/fixtures/messages/all-statuses.ndjson` and `test/fixtures/junit/basic.xml`
- **THEN** every default invocation exits 0 and writes a non-empty HTML report
- **AND** the emitted schema-2 `--json` summary matches the fixture: legacy JSON 1 feature / 1 passed scenario; Messages 1 feature / 1 passed, 1 failed, 1 skipped, 1 pending, 1 undefined and 1 ambiguous scenario; JUnit 2 features / 2 passed, 1 failed and 1 skipped scenario
- **AND** each HTML report contains the expected fixture title or feature marker, proving it is the report for that input

#### Scenario: Exit codes and network isolation are enforced

- **WHEN** a failing fixture runs with `--fail-on failed` in either container
- **THEN** the CLI exits 3 after writing non-empty HTML and its summary
- **AND** every verification container runs with `--network none`, so no verification step can make a network request beyond the container's `npm install`
- **AND** no invocation uses `--pdf`, installs Playwright or launches a browser in `node:22-alpine` or `node:22-slim`

#### Scenario: Failure names the container and phase

- **WHEN** a fixture run returns an unexpected exit code, empty HTML or mismatched counts
- **THEN** the smoke fails with a message naming the image, the fixture or phase and the observed versus expected result
- **AND** the workflow step fails without `continue-on-error` or `|| true`

### Requirement: Pin container image digests and cover the smoke in workflow tests

The container smoke SHALL use only digest-pinned base images, `node:22-alpine@sha256:<64 lowercase hex>` and `node:22-slim@sha256:<64 lowercase hex>`, as a single source shared by the release `package` job and the standalone container-smoke workflow. The pins SHALL be resolved and verified at implementation time, enforced by workflow contract tests, and the script SHALL use Node built-ins only with no new npm dependency or GitHub Action.

#### Scenario: Image references are immutable digests

- **WHEN** `scripts/container-smoke.mjs`, the workflows and the smoke tests are inspected
- **THEN** both required images appear only as multi-architecture index digests in the `node:22-alpine@sha256:<64 hex>` and `node:22-slim@sha256:<64 hex>` form
- **AND** no mutable tag-only `node:22-alpine` or `node:22-slim` reference is used at runtime
- **AND** the script rejects a missing, tag-only, malformed or non-64-hex image reference before invoking Docker

#### Scenario: Drift fails the contract tests

- **WHEN** a workflow or the smoke script changes an image pin to a tag, a malformed or 63/65-hex digest, drops one of the two images or adds an unpinned action
- **THEN** `test/tooling/container-smoke.test.ts` or the workflow contract suites fail naming the offending reference
- **AND** `test/tooling/workflow-config.test.ts`, `test/tooling/workflow-config-scanner-shapes.test.ts` and `test/tooling/scorecard-workflow.test.ts` include `.github/workflows/container-smoke.yml` in their scanned workflow set
- **AND** `test/tooling/release-workflow.test.ts` asserts the container smoke runs after digest recording and before artifact upload in the release `package` job

#### Scenario: No new dependency, action or package change

- **WHEN** the change is compared with `main`
- **THEN** `scripts/container-smoke.mjs` imports only `node:` built-ins and the existing pinned `actions/checkout` and `actions/setup-node` are the only actions used by the new workflow
- **AND** `package.json` dependencies, `package-lock.json` and the packed tarball entry set are unchanged
- **AND** no PDF, Chromium or browser package is added to either container image
