# Proposal: Container install smoke

## Why

Backlog item `B-053` and GitHub issue #45 record a verification gap: CI runs the
check gate on hosted Linux, Windows and macOS runners (glibc Linux, Node
22/24/26), but never installs the published tarball or runs the CLI in a minimal
`node:22-alpine` (musl) or `node:22-slim` (Debian slim) container. Tolkira's
runtime has no native dependencies, yet that promise is unproven for the exact
packed artifact users install in containers and minimal CI images.

The maintainer asked for install-plus-report smoke verification as a useful
roadmap investment. This change closes the gap without changing product
behaviour, report bytes or the hot pull-request path.

## What Changes

- Add a container smoke that installs the exact checked package tarball into a
  clean project inside `node:22-alpine` and `node:22-slim` and runs the
  installed `tolkira` CLI on legacy Cucumber JSON, Cucumber Messages (NDJSON)
  and JUnit XML fixtures with `--json` summaries.
- Assert exit codes, non-empty self-contained HTML output, matching summary
  counts, and that the CLI verification phase makes no network requests; the
  only network use is the container's `npm install`.
- Run the same smoke in the release `package` job against the checked tarball
  after its digest is recorded and before the tarball or SBOM is uploaded, so a
  container install or render failure blocks staging.
- Run the smoke off the hot PR path from a dedicated workflow on pushes to
  `main` and manual `workflow_dispatch`, reusing the shared smoke logic and
  pinned image digests; no weekly cron is added.
- Pin both base images to multi-architecture index digests and extend the
  workflow contract, scanner and release workflow tests so mutable tags,
  permission drift or workflow wiring drift fail CI.
- Record a green smoke run (image digests, Node/npm versions, tarball digest,
  exit results) in `docs/DROP-IN-VALIDATION.md` and document the smoke,
  local-run command and its limits in `docs/CI.md`, `docs/LIMITATIONS.md` and
  `docs/ARCHITECTURE.md`.

## Capabilities

### New Capabilities

- None. This is a verification and release-workflow change; no product
  capability or user-facing report feature is added.

### Modified Capabilities

- `release`: the release `package` job smokes the checked tarball inside
  digest-pinned `node:22-alpine` and `node:22-slim` containers before upload;
  failing install, HTML, summary or exit-code checks stop the package job and
  block staging; image digests and shared smoke wiring are pinned by tests.
- `test-infrastructure`: a dedicated container smoke workflow runs on `push`
  to `main` and `workflow_dispatch` only (no pull request, no schedule),
  builds and checks the package, runs the shared smoke script, and leaves the
  existing CI browser jobs untouched.

## Out of Scope / Non-Goals

- No product, CLI, summary schema, report markup, CSS, catalog, client script
  or public API/type change; report and machine output bytes stay identical.
- No PDF or browser smoke inside `node:22-alpine` or `node:22-slim`: PDF needs
  the optional Playwright Chromium engine and Alpine musl browser support is
  not promised; the default smoke is non-PDF only.
- No new runtime or dev npm dependency, no native binary dependency and no new
  GitHub Action; the smoke uses Node built-ins and the existing pinned actions.
- No change to the CI browser matrix or Linux/macOS browser jobs (`ci.yml`);
  issue #46 (`ci-browser-matrix`) owns those edits and lands first.
- No weekly or scheduled job (B-073 keeps no new weekly job beyond the recorded
  CodeQL override), no secrets, no new release job or permission.
- No README or compatibility claim of general musl/Alpine support; only the
  recorded smoke result is documented. No version bump, tag, stage, publish or
  archive during implementation.
- No change to `package.json` dependencies/scripts, the lockfile or the packed
  tarball contents; `test/fixtures/**` stays frozen.

## Dependencies and Sequencing

- Tracking issue: GitHub #45 (backlog `B-053`), label `accepted`; maintainer
  spec approval is required before production or workflow code starts, then
  PIR and DXR pre-implementation reviews run over this contract.
- Sequence after issue #46 (`ci-browser-matrix`): #46 edits `.github/workflows/ci.yml`
  browser jobs and workflow tests; this change does not edit `ci.yml` and adds
  a new workflow plus one release `package` step, so landing #46 first keeps
  conflicts to the workflow-list assertions and avoids rebasing #46. Agreed
  0.10.0 implementation order: `ci-browser-matrix` (#46) first, then this change
  (#45), `seam-template-doc-wording` (docs-only, independent, any time),
  `email-metadata`, `opt-in-path-redaction`, `strip-ansi-cr-fast-path`,
  `incident-panel-density` (#43), and `report-filter-print-polish` (#42) last.
  Never run parity/report-pin-changing changes concurrently. Measure the
  pre-change baseline on the tree at implementation start; 0.9.2 values are
  historical/indicative only.
- Verification evidence depends on a real GitHub Actions run after the
  workflow lands; recording it in `docs/DROP-IN-VALIDATION.md` and closing
  `B-053` happen after that green run (coordinator closes issue #45).
- Relevant decisions: ADR 0002 (single package, ESM, Node 22+) and ADR 0007
  (optional PDF engine) bound the scope.

## Impact

- New files: `.github/workflows/container-smoke.yml`,
  `scripts/container-smoke.mjs` plus its declaration file, and
  `test/tooling/container-smoke.test.ts`.
- Modified workflow files: `.github/workflows/release.yml` only (one package
  job step); `.github/workflows/ci.yml` is untouched.
- Modified tests: `test/tooling/workflow-config.test.ts`,
  `test/tooling/workflow-config-scanner-shapes.test.ts`,
  `test/tooling/scorecard-workflow.test.ts` and
  `test/tooling/release-workflow.test.ts` (workflow lists, wiring and pins).
- Modified docs: `docs/CI.md`, `docs/LIMITATIONS.md`,
  `docs/ARCHITECTURE.md`, `docs/DROP-IN-VALIDATION.md`, `CONTRIBUTING.md`
  release notes and the `B-053` closure note in `docs/BACKLOG.md`.
- Public/package surface unchanged: no runtime dependency, entry point,
  declaration, version or tarball entry changes; packed tarball stays the
  map-free set pinned in `test/fixtures/build/parity.json` as measured at
  implementation time (0 `.map`; record the measured entry count from that
  pre-change baseline; issue #45's 97-entry figure is historical and predates
  earlier declaration additions).
