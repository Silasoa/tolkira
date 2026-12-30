# Spec Delta

## ADDED Requirements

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
