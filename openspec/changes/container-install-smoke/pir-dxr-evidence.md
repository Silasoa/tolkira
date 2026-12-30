# PIR + DXR and Maintainer Spec Approval Evidence — `container-install-smoke`

Change: `container-install-smoke` (GitHub issue #45, backlog `B-053`).
Base commit: `e46889e2952964a859c034b52293964c2fe307b0` (`main`; after issue
#46 merge, `ci-browser-matrix`).
Review recorded: 2026-12-30 (pre-implementation review over the approved
0.10.0 contract).

## Scope reviewed

Pre-implementation review over
`openspec/changes/container-install-smoke/{proposal.md,design.md,tasks.md,specs/release/spec.md,specs/test-infrastructure/spec.md}`.
No production, workflow, script or test edit was made before this record.

## PIR — Parity & Vision

Verdict: **PASS**, no blockers.

Verified facts at review time (tree at `e46889e`, after #46):

- Four workflows exist under `.github/workflows/`: `ci.yml`, `codeql.yml`,
  `release.yml`, `scorecard.yml`; no container smoke workflow yet.
- `test/fixtures/build/parity.json` pins **105** `tarballEntries` with **0**
  `.map` entries; `test/fixtures/**` has **172** tracked files.
- Frozen fixture summaries via the built CLI (`node dist/cli.js <fixture>
  --json`): legacy `test/fixtures/legacy/minimal.json` status `passed`,
  1 feature, 1 scenario (1 passed); Messages
  `test/fixtures/messages/all-statuses.ndjson` status `failed`, 1 feature,
  6 scenarios (1 passed, 1 failed, 1 skipped, 1 pending, 1 undefined,
  1 ambiguous); JUnit `test/fixtures/junit/basic.xml` status `failed`,
  2 features, 4 scenarios (2 passed, 1 failed, 1 skipped). Report markers:
  `Minimal feature`, `All statuses`, `checkout`.
- No schedule trigger is planned: the new workflow is `push` to `main` plus
  `workflow_dispatch` only (B-073 no-new-weekly-job preference; CodeQL keeps
  its recorded override). No `pull_request` trigger.
- Image digest format is valid (`node:22-(alpine|slim)@sha256:<64 lowercase
  hex>`) and must be re-resolved at implementation time; re-resolution on
  2026-12-30 with `docker buildx imagetools inspect` (Docker 29.10.2, buildx
  v0.39.0) returned the approved design values unchanged:
  `node:22-alpine@sha256:83d923b3c7447fd998cbada9d918d67f64efc7375a104f4ce681f0e8cd496400`
  and
  `node:22-slim@sha256:c88745c2d38bc82ba20d2bdfdb18423b1d2b8968dbcfc6dbae140044ed14b31e`.
- This is verification and workflow wiring only; no report parity or product
  behavior changes, no CMP review applies.

Non-blocking:

- The earlier cross-reference claiming issue #46 touched
  `test/tooling/tooling-config.test.ts` was corrected during spec fix; design
  D9 now states #46 leaves that file unchanged at its 1,451-line pin, and the
  measured tree confirms it (1,451 lines).

## DXR — Developer Experience & Integration

Verdict: **PASS**, no blockers.

Non-blocking notes:

- `test/tooling/scorecard-workflow.test.ts` is pinned at 1,981 lines in
  `scripts/size-ratchet-allowlist.json`; adding `container-smoke.yml` to its
  explicit clean-scan list requires line-neutral compaction and `oxfmt` check,
  never raising `maxLines` or the allowlist.
- The no-new-`it` rule for the six pinned workflow test files relies on the
  `test/tooling/governance-rules.test.ts` `WORKFLOW_TEST_SPLITS` counts
  26/13/14/19/17/8 (97 total) and the fixture count 172 staying unchanged; new
  assertions go inside existing `it` blocks.
- Run instructions and CI diagnostics name image, phase and failing command or
  status; local runs need Docker with Linux containers and unit tests never
  invoke Docker.

## Explicit maintainer spec approval

Recorded via card `spec-approval-010` on 2026-12-28; user choice:
**"Alle 8 Specs freigeben (Empfohlen)"**. The approval covers all eight 0.10.0
OpenSpec contracts, including `container-install-smoke` (#45).

Approved decisions for `container-install-smoke`:

- New `.github/workflows/container-smoke.yml` triggers on `push` to `main` and
  `workflow_dispatch` only (no `pull_request`, no `schedule`; B-073 no-schedule
  trigger set).
- One release `package`-job step after digest recording and before
  SBOM/upload; no new release job, permission, secret, action or artifact.
- Shared `scripts/container-smoke.mjs` uses Node built-ins only.
- `node:22-alpine` and `node:22-slim` are referenced only as pinned multi-arch
  index digests; pins are refreshed at implementation by re-resolving the
  multi-arch index digest (`docker buildx imagetools inspect node:22-alpine`,
  `docker buildx imagetools inspect node:22-slim`) and, if moved, pins and
  tests are updated together in the same commit.
- Install phase is networked; verification phase runs with `--network none`.
- No PDF, Playwright, Chromium or browser in either container.
- No new npm dependency or GitHub Action; `package.json` and the lockfile stay
  unchanged.
- `.github/workflows/ci.yml` is untouched; fixture set stays unchanged
  (existing frozen fixtures only; `test/fixtures/**` stays at 172 tracked
  files).
- Sequencing: #46 (`ci-browser-matrix`) first, then #45
  (`container-install-smoke`).

## Contract validation

- `openspec validate container-install-smoke --strict`: exit 0,
  `Change 'container-install-smoke' is valid`, zero warnings.
- `openspec validate --specs`: exit 0, `Totals: 10 passed, 0 failed (10 items)`
  (only pre-existing long-requirement warnings in unchanged specs).
- Production diff before Red tests:
  `git diff --exit-code -- src test scripts .github package.json
  package-lock.json` exited 0 (clean); only the expected untracked sibling
  `openspec/changes/*/` contract directories are present.

## Gate result

Task 1.2 complete: PIR PASS, DXR PASS, maintainer spec approval recorded,
contract validated and the pre-Red production tree clean. Red tests may start.
