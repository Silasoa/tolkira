# Spec Delta

## ADDED Requirements

### Requirement: Split the Linux browser gate into per-engine parallel jobs

On every non-docs-only push, pull request and `workflow_dispatch`, CI SHALL run the Linux browser gate as three parallel `ubuntu-latest` Node 22 jobs, one per Playwright project (`chromium`, `firefox`, `webkit`). Each job SHALL install only its own engine, run `npm run test:e2e -- --project=<project>`, keep fail-fast off and upload a project-named results artifact. The three jobs together SHALL preserve the full collected run set with no browser test deleted, skipped or moved.

#### Scenario: Three engines run as parallel Linux jobs

- **WHEN** `.github/workflows/ci.yml` runs for a non-docs-only push or pull
  request
- **THEN** the `e2e` job expands to a three-project matrix
  `chromium`, `firefox`, `webkit` on `ubuntu-latest` with Node 22
- **AND** each matrix job installs only its own engine with
  `npx playwright install --with-deps <project>`
- **AND** each matrix job runs `npm run test:e2e -- --project=<project>`
- **AND** `fail-fast` is `false` and each matrix job uploads `test-results/` as
  `playwright-visual-linux-<project>`
- **AND** no single job runs all three engines

#### Scenario: Collected runs match the three-engine baseline

- **WHEN** `npx playwright test --list --project=<project>` runs for chromium,
  firefox and webkit
- **THEN** each project reports its full collected set (the change-time
  measurement is 290 tests in 43 spec files per project and 870 total, recorded
  as evidence in `gate-evidence.md`, not frozen in maintained docs or guards)
- **AND** `playwright.config.ts` still defines only the three projects
- **AND** no browser test is deleted, skipped or moved

#### Scenario: A failing engine still reports the others

- **WHEN** one Linux matrix job fails
- **THEN** the other two matrix jobs still run to completion because
  `fail-fast` is `false`
- **AND** the workflow fails overall

### Requirement: Narrow the macOS CI browser job to WebKit with package smoke

The `e2e-macos` job on `macos-latest` with Node 22 SHALL install only WebKit (`npx playwright install --with-deps webkit`) and run `npm run test:e2e -- --project=webkit` over the full collected WebKit set (290 runs at change time). It SHALL keep the build, `npm pack`, global tarball install, `--help` check and minimal-fixture report smoke (`Package smoke test`, `Minimal feature`), and the `playwright-visual-macos` artifact upload. It SHALL NOT install or run Chromium or Firefox.

#### Scenario: macOS CI runs WebKit only

- **WHEN** the `e2e-macos` job runs for a non-docs-only push or pull request
- **THEN** it runs on `macos-latest` with Node 22
- **AND** its only Playwright install command is
  `npx playwright install --with-deps webkit`
- **AND** it runs `npm run test:e2e -- --project=webkit`, collecting the full
  WebKit set (290 runs at change time)
- **AND** it does not install or run Chromium or Firefox

#### Scenario: macOS package and smoke steps stay

- **WHEN** `e2e-macos` completes the WebKit run
- **THEN** it still runs `npm run build`, `npm pack --pack-destination /tmp`, a
  global install of the packed tarball, a `tolkira --help` check containing
  `Usage: tolkira`, and the `test/fixtures/legacy/minimal.json` report smoke
  with title `Package smoke test` producing `Minimal feature`
- **AND** it still uploads `test-results/` as `playwright-visual-macos` with
  `if: always()` and 14-day retention

### Requirement: Skip browser jobs only for docs-only changes

CI SHALL keep `hygiene`, `check` (Node 22/24/26), `check-windows`, `package` and `workflows` running on every push to `main` and pull request. The Linux browser matrix and `e2e-macos` SHALL skip only when a CI diff check finds every changed path is Markdown (`*.md`) or under `openspec/`; other, mixed or empty diffs, unknown bases and `workflow_dispatch` SHALL run them. The filter applies to push and pull request, uses no workflow-level `paths`/`paths-ignore`, and fails safe.

#### Scenario: Docs-only push and pull request skip browser jobs

- **WHEN** a push to `main` or a pull request changes only Markdown files
  (`*.md`) and/or paths under `openspec/`
- **THEN** the change check outputs `docs_only=true`
- **AND** the Linux browser matrix and `e2e-macos` jobs are skipped
- **AND** `hygiene`, `check` (Node 22, 24, 26), `check-windows`, `package` and
  `workflows` still run
- **AND** the workflow succeeds when those jobs pass, with no skipped-job
  `needs` failure blocking any job

#### Scenario: Code, config or mixed changes run all browser jobs

- **WHEN** the diff changes any path outside Markdown and `openspec/`,
  including `src/`, `scripts/`, non-Markdown `test/`, `package.json`,
  `package-lock.json` or `.github/workflows/`
- **THEN** the change check outputs `docs_only=false`
- **AND** all three Linux matrix jobs and `e2e-macos` run
- **AND** a mixed change (Markdown or `openspec/**` plus any other path) also
  runs all browser jobs

#### Scenario: Fail-safe on unknown diffs and workflow dispatch

- **WHEN** the changed-path list is empty, the base or head commit is missing
  or invalid, or the event is `workflow_dispatch`
- **THEN** the change check outputs `docs_only=false` and all browser jobs run
- **AND** the browser jobs run unless the docs-only output is exactly `true`
- **AND** a failed change check job fails the workflow instead of skipping the
  browser jobs silently

#### Scenario: No skipped-job needs deadlock

- **WHEN** the browser jobs are skipped for docs-only changes
- **THEN** no job needs `e2e` or `e2e-macos`
- **AND** `package` still needs only `check`, so `hygiene`, `check`,
  `check-windows`, `package` and `workflows` start and report normally

#### Scenario: Triggers stay unfiltered

- **WHEN** `.github/workflows/ci.yml` triggers are inspected
- **THEN** `on` still declares `push` to `branches: [main]`, `pull_request`
  and `workflow_dispatch`
- **AND** `on` has no `paths` or `paths-ignore` filter; the docs-only skip
  happens only on the browser jobs
- **AND** branch protection stays off, as recorded by the prior decision

### Requirement: Pin the CI browser gate and docs in workflow policy tests

Workflow policy tests SHALL pin the three-project Linux matrix, WebKit-only macOS job with package smoke, docs-only decision and gating, unfiltered triggers, no downstream dependency on browser jobs, and full three-engine release gates. Existing action pins SHALL stay with no new workflow, action or dependency. `AGENTS.md`, `docs/ARCHITECTURE.md` and `docs/CI.md` SHALL describe the gate; `test/tooling/tooling-config.test.ts` SHALL stay within its 1,451-line pin and add no inline suppression.

#### Scenario: Policy tests pin the workflow shape

- **WHEN** `test/tooling/workflow-config*.test.ts`,
  `test/tooling/release-workflow.test.ts`,
  `test/tooling/scorecard-workflow.test.ts` and
  `test/tooling/package-pdf.test.ts` run
- **THEN** they assert the Linux matrix projects and per-project install/run
  commands, WebKit-only macOS install/run with retained build, pack, install,
  help and report smoke, docs-only gating with fail-safe cases, unfiltered
  `on` triggers, and that no job needs `e2e` or `e2e-macos`
- **AND** the docs-only decision table covers Markdown, `openspec/**`, code,
  config, workflow, mixed, empty, invalid-base and dispatch cases
- **AND** the workflow scanner reports zero violations for every workflow,
  including the changed `ci.yml`

#### Scenario: Pinned actions and lint job stay

- **WHEN** `.github/workflows/ci.yml` actions and jobs are inspected
- **THEN** checkout, setup-node and upload-artifact keep their existing 40-hex
  commit pins and version comments
- **AND** no new workflow file, action or package dependency is added
- **AND** the `workflows` job still runs actionlint 1.7.12 and zizmor 1.33.1
  and must stay green

#### Scenario: Docs and size pins stay accurate

- **WHEN** `AGENTS.md`, `docs/ARCHITECTURE.md`, `docs/CI.md` and the test tree
  are inspected
- **THEN** the docs describe the Linux per-engine parallel matrix, the
  WebKit-only macOS job with package smoke, the docs-only skip with `check`
  and `hygiene` still running, and the full three-engine release gates
- **AND** an `AGENTS.md` browser-gate guard test fails if the paragraph
  reverts to the old all-engines-on-both-OSes wording
- **AND** `test/tooling/tooling-config.test.ts` is at or below 1,451 lines
  with no new inline suppression, and
  `test/tooling/scorecard-workflow.test.ts` stays at or below its 1,981-line
  pin

### Requirement: Keep workflow test counts and gate-shape docs

New assertions in the six pinned `workflow-config*.test.ts` files SHALL go inside existing `it` blocks, keeping counts 26/13/14/19/17/8 (97 total); any unavoidable new `it` SHALL update `WORKFLOW_TEST_SPLITS` and total in `governance-rules.test.ts`, coordinated with `container-install-smoke`. `tooling-config.test.ts` and `scorecard-workflow.test.ts` SHALL not grow past 1,451 and 1,981 lines. `AGENTS.md` and its guard SHALL assert gate shape without freezing collected totals or spec-file counts.

#### Scenario: Pinned workflow test counts stay unchanged

- **WHEN** the six `test/tooling/workflow-config*.test.ts` files are inspected
- **THEN** their `it` counts remain 26, 13, 14, 19, 17 and 8 (97 total) with new
  assertions inside existing `it` blocks
- **AND** `test/tooling/tooling-config.test.ts` and
  `test/tooling/scorecard-workflow.test.ts` stay at or below 1,451 and 1,981
  lines with no new inline suppression
- **AND** if a new `it` block was unavoidable, `WORKFLOW_TEST_SPLITS` and the
  total in `governance-rules.test.ts` were updated with
  `container-install-smoke` coordinated

#### Scenario: AGENTS guard asserts gate shape without frozen totals

- **WHEN** `AGENTS.md` and the governance guard test are inspected
- **THEN** the guard asserts three parallel Linux engine projects, WebKit-only
  macOS with package smoke, docs-only skip and full release gates
- **AND** neither the maintained `AGENTS.md` text nor the guard freezes
  collected run totals or spec-file counts
- **AND** 290/870/43 appear only as change-time evidence in the change
  evidence file
