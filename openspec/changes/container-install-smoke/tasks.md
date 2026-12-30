# Tasks

Worker handover rules: implementation follows AGENTS.md (TDD pair: TDD-Red
writes failing tests from this approved spec, then Implementer makes them green
without weakening, skipping or deleting Red tests). One change, one
implementer; workers never close issues, archive, merge, tag, stage or publish
and never add `Co-authored-by` or model names to files or commits. Run
`npm run hygiene` before every commit and reference issue #45 / this change in
commit bodies. No production code starts before task 1.2 records maintainer
approval plus PIR/DXR verdicts.

## 1. Contract, sequencing and pre-flight

Sequence: this change (#45) runs second in the agreed 0.10.0 order, directly
after `ci-browser-matrix` (#46). Later steps: `seam-template-doc-wording`
(docs-only, independent), `email-metadata`, `opt-in-path-redaction`,
`strip-ansi-cr-fast-path`, `incident-panel-density` (#43), and
`report-filter-print-polish` (#42) last. Never run parity/report-pin-changing
changes concurrently. Measure the pre-change baseline on the tree at
implementation start; 0.9.2 values are historical/indicative only.

- [x] 1.1 Confirm sequencing and baseline before any edit: verify issue #46
  (`ci-browser-matrix`) is merged or that this work is rebased after it; check
  the clean pre-change tree at implementation start (HEAD on `main` at or after
  historical `0883aae`; record the exact starting commit); confirm no open
  change modifies the same files; record the measured baseline in the change
  evidence file:
  `npx vitest run test/tooling/workflow-config.test.ts
  test/tooling/workflow-config-scanner-shapes.test.ts
  test/tooling/workflow-config-scanner.test.ts
  test/tooling/workflow-config-scanner-secrets.test.ts
  test/tooling/workflow-config-attestation.test.ts
  test/tooling/workflow-config-codeql.test.ts
  test/tooling/scorecard-workflow.test.ts
  test/tooling/release-workflow.test.ts test/tooling/governance-rules.test.ts`
  passes; record the current `test/fixtures/build/parity.json` tarball entry
  count (expected unchanged from the pre-change tree because #46 changes no
  package bytes; 0.9.2 baseline indicative 105) with 0 `.map`;
  `test/fixtures/**` has 172 tracked files; `package.json` and
  `package-lock.json` are unchanged. Test/fixture: the pinned workflow suites
  and measured parity counts recorded before edit.
- [x] 1.2 Maintainer spec approval and pre-implementation review: run PIR and
  DXR over `proposal.md`, both spec deltas and `design.md`; fix blockers in the
  spec; record verdicts, blockers, resolutions and explicit maintainer approval
  (including no-schedule trigger set and image-pin refresh rule) in the change
  evidence file. No code or workflow edit before this is recorded. Test/fixture:
  `openspec validate container-install-smoke --strict` and
  `openspec validate --specs` run and recorded; no production diff
  (`git diff --exit-code -- src test scripts .github package.json package-lock.json`
  clean before Red tests).

## 2. TDD-Red: smoke, pin and workflow contracts

- [x] 2.1 Write the failing new unit suite `test/tooling/container-smoke.test.ts`
  (unit bucket; keep <=800 lines; no new fixtures under `test/fixtures/**`):
  exact two pinned images (`node:22-alpine@sha256:<64hex>` and
  `node:22-slim@sha256:<64hex>` from a single exported source), mutable/tag-only
  and malformed/63/65-hex/non-lowercase reference rejection, `parseSmokeArgs`
  usage failures, Docker argv builders (install has default network;
  verification has `--network none`; read-only tarball/fixture mounts; named
  volume; `--rm`), expected fixture table (legacy minimal, Messages
  all-statuses, JUnit basic counts/status/markers), `verifySummary` accept and
  mismatch/wrong-schema failures, script imports only `node:` built-ins, no
  `--pdf`/Playwright/browser tokens, and doc assertions for the strings required
  by task 6.1. Test/fixture: existing frozen fixtures only; the new suite fails
  because the script does not exist yet.
- [x] 2.2 Write failing workflow contracts (in `container-smoke.test.ts` and
  existing workflow suites, without adding `it` blocks to the six
  `workflow-config*.test.ts` files): `.github/workflows/container-smoke.yml`
  triggers only `push` to `main` and `workflow_dispatch`, top-level
  `contents: read`, concurrency, one bounded Ubuntu job, pinned
  checkout/setup-node with `persist-credentials: false`, `npm ci`,
  `TOLKIRA_PACK_DIR=/tmp/pack npm run package:check`, version resolution and
  quoted `node scripts/container-smoke.mjs --tarball
  "/tmp/pack/tolkira-$TOLKIRA_VERSION.tgz"`; no secrets/`continue-on-error`/`|| true`.
  In `test/tooling/workflow-config.test.ts` add `container-smoke.yml` to the
  exact workflow list and extend the bare-tarball-path check inside existing
  `it` blocks (no new `it` blocks); in
  `test/tooling/workflow-config-scanner-shapes.test.ts` add it to the exact
  list inside existing `it` blocks (no new `it` blocks); in
  `test/tooling/scorecard-workflow.test.ts` add it to the explicit
  clean-scan list while keeping the file <= 1,981 formatted lines (compact
  lines, never raise `maxLines`); in `test/tooling/release-workflow.test.ts`
  assert the new package-job step runs after digest recording and before
  SBOM/upload with the quoted path and no new job/permission/secret/action.
  Keep `it` counts at 26/13/14/19/17/8 (97 total) and fixtures at 172. If a new
  `it` is unavoidable, add a task to update `WORKFLOW_TEST_SPLITS`/total in
  `test/tooling/governance-rules.test.ts` and coordinate `ci-browser-matrix`;
  prefer keeping counts. Test/fixture: targeted runs fail (missing
  workflow/step/script) and are recorded as Red.

## 3. Implement the shared smoke script (GREEN)

- [x] 3.1 Add `scripts/container-smoke.mjs` and
  `scripts/container-smoke.d.mts` (Node built-ins only; exports
  `PINNED_IMAGES`, `FIXTURE_CASES`, `assertPinnedImage`, `parseSmokeArgs`,
  `buildInstallArgs`, `buildVerifyArgs`, `verifySummary`, `runContainerSmoke`;
  main guard like `scripts/package-check.mjs`): resolve and verify the current
  Node 22 multi-arch index digests with
  `docker buildx imagetools inspect node:22-alpine` and `node:22-slim`
  (2026-12-28 values in `design.md`; update pins/tests together if moved), run
  install in each pinned image into a fresh named volume, run verification
  containers with `--network none`, capture JSON stdout and assert schema
  status/counts, assert non-empty HTML marker in-container, run the
  `--fail-on failed` exit-3 check on Messages, clean the volume in `finally`,
  print image/phase/command/status on failure, exit 2 for usage and 1 for
  smoke/invariant failures. Make `test/tooling/container-smoke.test.ts` green
  without weakening Red assertions. Test/fixture: new unit suite, `npx tsc
  --noEmit`, `npm run lint`, `npm run lint:dead` (scripts/*.mjs entry), and
  `npm run format:check` pass; `package.json`/lockfile unchanged.
- [x] 3.2 Exercise the script's failure diagnostics with unit-observable paths:
  missing `--tarball` exits 2, a missing tarball file exits 1 with a clear
  message before Docker runs, and `assertPinnedImage` rejects a mutable tag
  before Docker; record the checked exit codes in the change evidence file. Do
  not add skip guards or commit probe files. Test/fixture: `node
  scripts/container-smoke.mjs` usage probe plus the Red/Green unit assertions.

## 4. Workflow wiring and release gate (GREEN)

- [x] 4.1 Add `.github/workflows/container-smoke.yml` exactly as specified in
  `design.md` D6 and add the `Run container install and report smoke` step to
  `.github/workflows/release.yml` `package` job after the existing package
  smoke and before SBOM generation/upload. Do not edit `.github/workflows/ci.yml`.
  Reuse the existing pinned checkout/setup-node SHAs (no new action) and quote
  `/tmp/pack/tolkira-$TOLKIRA_VERSION.tgz` as one shell word in both files.
  Test/fixture: the workflow suites from 2.2, `test/tooling/governance-rules.test.ts`
  and `test/tooling/package-pdf.test.ts` pass; `workflow-config*.test.ts` `it`
  counts stay 26/13/14/19/17/8, total 97; `scorecard-workflow.test.ts` stays
  <= 1,981 lines; `npm run hygiene` passes.
- [x] 4.2 Run the workflow linter proof: run actionlint 1.7.12 with shellcheck
  and zizmor 1.33.1 over all workflows locally if available, or verify the CI
  `workflows` job output on the pull request is green before merge; record
  tool versions and result. Test/fixture: `scanWorkflow` over every workflow
  reports no violations and the lint output is recorded.

## 5. Real container verification

- [x] 5.1 Run the real smoke on a Docker host (Linux, macOS, WSL or Docker
  Desktop Linux containers): `npm ci`, `TOLKIRA_PACK_DIR=/tmp/pack npm run
  package:check`, then
  `node scripts/container-smoke.mjs --tarball "/tmp/pack/tolkira-<version>.tgz"`.
  Capture per image: image digest, `node --version`, `npm --version`, tarball
  SHA-256 and entry count/0 `.map`, legacy/Messages/JUnit exit results, HTML
  non-empty status and `--fail-on failed` exit 3. Confirm both containers pass
  and no generated artifacts enter the working tree. Test/fixture: the three
  existing fixtures executed in both containers; output recorded as ephemeral
  evidence for task 6.2 (not committed artifacts).
- [x] 5.2 After the change is pushed by the coordinator, trigger
  `workflow_dispatch` on `main` and confirm a green `container-smoke` workflow
  run; capture run URL/id, commit, image digests, Node/npm versions and exit
  results for task 6.2. Verify the `push` to `main` trigger also ran or is
  scheduled on the merge commit; do not create a tag or run a release without
  explicit maintainer approval. Test/fixture: real workflow run green for both
  containers; failure-path script probes from 3.2 recorded.

## 6. Documentation and evidence

- [x] 6.1 Update documentation: `docs/CI.md` "Container install smoke" section
  (placement, triggers, shared script, pinned image digests, `--network none`
  verification, non-PDF/no-browser scope, local-run command, Docker
  requirement); `docs/LIMITATIONS.md` dated `Container smoke` row with verified
  limits and no broad musl claim; `docs/ARCHITECTURE.md` CI/release notes for
  the standalone workflow and release package step; `CONTRIBUTING.md` release
  steps naming the container smoke step (keep the "six workflow-config*.test.ts"
  sentence accurate); leave `README.md` and compatibility docs unchanged. Test/fixture:
  doc-string assertions in `test/tooling/container-smoke.test.ts` pass; `npm
  run hygiene` passes.
- [x] 6.2 Record evidence and closure: add the green run record to
  `docs/DROP-IN-VALIDATION.md` (date, commit, workflow run, tarball SHA-256,
  entry count/0 maps, both image digests, Node/npm versions, per-fixture exit
  results, non-PDF/no-browser note), set the `docs/LIMITATIONS.md` verified date
  to that run, update the `B-053` resolution note in `docs/BACKLOG.md`, and
  leave issue #45 closure to the coordinator after merge/evidence (workers do
  not close issues or archive). Test/fixture: doc assertions and `npm run
  hygiene` pass; evidence matches the recorded workflow run and local smoke.

## 7. Gate, review and handover

- [x] 7.1 Run the full gate and record results in the change evidence file:
  `npm run hygiene`, `npm run check` (typecheck, lint, knip, format, build,
  unit/coverage), `npm run package:check`, `openspec validate
  container-install-smoke --strict`, `openspec validate --specs`. Confirm no
  `src/` or report-byte change and no browser gate change (browser suite not
  required for this tooling-only change, but existing CI browser jobs must stay
  untouched and green); confirm `package.json`/lockfile/tarball entry set and
  all pinned budgets unchanged; no version bump, tag, stage or publish. Test/fixture:
  the full gate output and all pinned workflow/ratchet/fixture counts recorded.
- [ ] 7.2 Blind review round and fixer: run SCR (spec compliance: every
  acceptance criterion exercised by a failing-on-drift test), CR (code review),
  DAR (docs/agent readability), plus triggered SEC (Docker mounts, network
  isolation, pinned images, shell hygiene) and STR (structure/test health and
  pinned budgets); CMP is not triggered because no user-facing report feature
  changed. Findings go to a separate fixer who re-runs tests/gate; record
  verdicts and fixes in the change folder. Coordinator closes issue #45 and
  archives the change only after user approval. Test/fixture: review re-run of
  targeted workflow suites, new unit suite, `npm run hygiene` and `npm run
  check` on the final tree.
