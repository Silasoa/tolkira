# Spec Delta

## ADDED Requirements

### Requirement: Run container smoke off the pull-request path

`.github/workflows/container-smoke.yml` SHALL run container install smoke on `push` to `main` and `workflow_dispatch` only, never on `pull_request` and with no `schedule` trigger. It SHALL build and check the package, run the shared smoke script on the checked tarball, and keep least-privilege permissions, pinned actions, concurrency and a job timeout.

#### Scenario: Triggers and permissions stay least privilege

- **WHEN** `.github/workflows/container-smoke.yml` is inspected
- **THEN** its only triggers are `push` to `main` and `workflow_dispatch`
- **AND** it declares top-level `contents: read`, top-level concurrency, and one `ubuntu-latest` job with a positive `timeout-minutes`
- **AND** it has no secrets, no write permissions, no `id-token: write`, no `pull_request_target`, and no `continue-on-error` or `|| true`
- **AND** every `uses:` is a 40-hex commit with a version comment and checkout sets `persist-credentials: false`

#### Scenario: The job checks the package before running the smoke

- **WHEN** the container-smoke job runs
- **THEN** it installs with `npm ci`, runs `TOLKIRA_PACK_DIR=/tmp/pack npm run package:check`, and resolves `TOLKIRA_VERSION` from `package.json`
- **AND** it runs `node scripts/container-smoke.mjs --tarball "/tmp/pack/tolkira-$TOLKIRA_VERSION.tgz"` with the absolute tarball path quoted as one shell word
- **AND** a non-zero smoke exit fails the job with the script's image and phase message

#### Scenario: No hot PR path and no browser job change

- **WHEN** the change is compared with `main`
- **THEN** `.github/workflows/ci.yml` and its browser and e2e jobs are unchanged
- **AND** `.github/workflows/release.yml` gains only the package-job container smoke step, with no new job, permission, secret, action or artifact
- **AND** the standalone workflow does not run on pull requests or on a schedule, keeping new weekly jobs off per B-073

### Requirement: Document the container smoke and its limits

Documentation SHALL describe the container smoke workflow, shared script, pinned images, non-PDF scope and local-run command in `docs/CI.md`, add a dated smoke-tested limitation row in `docs/LIMITATIONS.md`, note the workflow and release package step in `docs/ARCHITECTURE.md` and `CONTRIBUTING.md`, and record the green run evidence in `docs/DROP-IN-VALIDATION.md`. README and compatibility support claims SHALL remain unchanged by this change.

#### Scenario: CI and limitation docs are accurate

- **WHEN** `docs/CI.md` and `docs/LIMITATIONS.md` are read after a green smoke run
- **THEN** `docs/CI.md` names `.github/workflows/container-smoke.yml`, `scripts/container-smoke.mjs`, both pinned image references, the local-run command and the no-PDF/no-browser scope
- **AND** `docs/LIMITATIONS.md` records the verified `node:22-alpine` (musl) and `node:22-slim` smoke date, the checked fixtures and the explicit limits (no Chromium/PDF, no native binary dependency, no general Alpine/musl support claim beyond the recorded smoke)
- **AND** `README.md` and compatibility docs make no new container support claim in this change

#### Scenario: Evidence and infrastructure docs match the workflow

- **WHEN** the change is handed over after a green workflow run
- **THEN** `docs/DROP-IN-VALIDATION.md` contains the recorded container smoke evidence (date, commit, run, tarball SHA-256, both image digests, Node/npm versions and per-fixture exit results)
- **AND** `docs/ARCHITECTURE.md` and `CONTRIBUTING.md` describe the standalone smoke workflow, the release `package` job step after digest recording and the shared script
- **AND** a test asserts the documented workflow, script, image references and local-run command so doc drift fails the unit suite
