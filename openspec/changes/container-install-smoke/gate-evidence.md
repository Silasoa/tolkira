# Gate Evidence — `container-install-smoke`

Change: `container-install-smoke` (GitHub issue #45, backlog `B-053`).
Base commit: `e46889e2952964a859c034b52293964c2fe307b0` (`main`).

## 1. Pre-change baseline (tasks 1.1 and 1.2)

### Sequencing and starting state

- Issue #46 (`ci-browser-matrix`) is complete and merged before this change:
  HEAD is `e46889e2952964a859c034b52293964c2fe307b0` (`docs(ci): record blind
  review evidence and finalize #46 handoff`), on branch `main`, after historical
  base `0883aae`; the #46 workflow changes (`scripts/change-scope.mjs`, CI
  browser matrix) are present in the tree.
- Starting commit: `e46889e2952964a859c034b52293964c2fe307b0`.
- Working tree at start: only untracked sibling `openspec/changes/*/` contract
  directories (`container-install-smoke`, `email-metadata`,
  `incident-panel-density`, `opt-in-path-redaction`,
  `report-filter-print-polish`, `seam-template-doc-wording`,
  `strip-ansi-cr-fast-path`); no tracked modifications.
- No other open change modifies the same file surface: none of the sibling
  untracked contract folders reference `.github/workflows`, `workflow-config`,
  `release-workflow` or `scorecard-workflow`. Only #46 touched that surface and
  it is merged.
- `git diff --exit-code -- src test scripts .github package.json
  package-lock.json`: exit 0 (clean before Red tests).
- `git diff 0883aae -- package.json package-lock.json`: empty (0 lines);
  `package.json` and `package-lock.json` unchanged from `0883aae`.
- `.github/workflows/` contains exactly four files: `ci.yml`, `codeql.yml`,
  `release.yml`, `scorecard.yml`.
- Host: Windows 11, Node v26.15.1, npm 12.2.3; Docker 29.10.2, buildx v0.39.0.

### Targeted workflow suite at baseline (task 1.1)

Command:

```
npx vitest run test/tooling/workflow-config.test.ts \
  test/tooling/workflow-config-scanner-shapes.test.ts \
  test/tooling/workflow-config-scanner.test.ts \
  test/tooling/workflow-config-scanner-secrets.test.ts \
  test/tooling/workflow-config-attestation.test.ts \
  test/tooling/workflow-config-codeql.test.ts \
  test/tooling/scorecard-workflow.test.ts \
  test/tooling/release-workflow.test.ts \
  test/tooling/governance-rules.test.ts
```

Result: PASS (exit 0) — 9 test files passed, 188 tests passed (188/188),
5.14 s.

### Pins at baseline

- Six workflow test `it(` counts: 26 / 13 / 14 / 19 / 17 / 8 = 97 total.
- `test/tooling/scorecard-workflow.test.ts`: 1,981 lines (`maxLines` pin
  1,981).
- `test/tooling/workflow-config.test.ts`: 826 lines (soft 800 / hard 1200).
- `test/tooling/workflow-config-scanner-shapes.test.ts`: 891 lines.
- `test/tooling/release-workflow.test.ts`: 800 lines (soft 800 / hard 1200),
  28 `it(` blocks.
- `test/tooling/governance-rules.test.ts`: 642 lines.
- `test/fixtures/build/parity.json`: 105 `tarballEntries`, 0 `.map` entries.
- `test/fixtures/**`: 172 tracked files.
- Frozen fixture summaries via `node dist/cli.js <fixture> --json`:
  legacy minimal = status `passed`, 1 feature, 1 scenario (1 passed);
  Messages all-statuses = status `failed`, 1 feature, 6 scenarios (1 each
  passed/failed/skipped/pending/undefined/ambiguous, 0 unknown); JUnit basic =
  status `failed`, 2 features, 4 scenarios (2 passed, 1 failed, 1 skipped).

### Image digests re-resolved at start

`docker buildx imagetools inspect node:22-alpine` and
`docker buildx imagetools inspect node:22-slim` on 2026-12-30 returned the
approved design values unchanged (multi-arch index digests, 64 lowercase hex):

- `node:22-alpine@sha256:83d923b3c7447fd998cbada9d918d67f64efc7375a104f4ce681f0e8cd496400`
- `node:22-slim@sha256:c88745c2d38bc82ba20d2bdfdb18423b1d2b8968dbcfc6dbae140044ed14b31e`

### OpenSpec validation (task 1.2)

- `openspec validate container-install-smoke --strict`: exit 0,
  `Change 'container-install-smoke' is valid`, zero warnings.
- `openspec validate --specs`: exit 0, `Totals: 10 passed, 0 failed
  (10 items)`; only pre-existing long-requirement warnings in other specs, none
  in `container-install-smoke` deltas.
- PIR + DXR verdicts and maintainer spec approval (`spec-approval-010`):
  recorded in `pir-dxr-evidence.md` (PIR PASS, DXR PASS, no blockers).

## 2. TDD-Red tests (tasks 2.1 and 2.2)

No production, workflow or docs file was edited in this phase; only test
files and this change evidence/tasks were touched. The re-resolved image
digests from section 1 (unchanged from design) are pinned in the Red suite.

### Files

- New: `test/tooling/container-smoke.test.ts` — 779 lines after `oxfmt`
  (unit bucket soft limit 800 / hard 1200); no new files under
  `test/fixtures/**` (count stays 172).
  - Pins `PINNED_IMAGES` exact order/refs (`node:22-alpine@sha256:83d923b3…`,
    `node:22-slim@sha256:c88745c2…`) and `assertPinnedImage` acceptance and
    rejection decision table (tag-only, missing/empty, 63/65 hex, uppercase,
    non-hex, sha512, wrong major/variant, whitespace, registry-path, non-string).
  - `parseSmokeArgs` valid parse and usage-failure table (missing value, empty,
    unknown/extra flags, duplicate `--tarball`); `verifySummary` schema-2 accept
    per fixture table, status/features/each scenario-count mismatch with
    label/expected/observed messages, wrong schema, missing counts/keys and
    non-object summaries.
  - `FIXTURE_CASES` exact table (legacy minimal, Messages all-statuses, JUnit
    basic status/features/scenarios/markers) and existing frozen fixture check.
  - Docker builders: install argv has `run`, `--rm`, `-v <volume>:/work`,
    read-only tarball `--mount`, `-w /work`, version/npm-init/install commands
    and no `--network`; verify argv has `run`, `--rm`, `--network none`,
    named volume, read-only fixtures mount, `-w /work`, installed CLI
    invocation, title/out/json/test-s/includes marker check and no
    pdf/Playwright/browser tokens.
  - Script source: imports only `node:` specifiers; source has no
    `--pdf`/Playwright/Chromium/Firefox/WebKit/browser tokens; contains the
    `--fail-on failed`, `set +e`, `code=$?`, `-eq 3` check and `finally` path.
  - Workflow contracts: `.github/workflows/container-smoke.yml` triggers only
    `push` to `main` and `workflow_dispatch`, top-level keys/permissions/
    concurrency exact, no secrets/`continue-on-error`/`|| true`/browser tokens,
    one bounded `ubuntu-latest` job with pinned checkout/setup-node,
    `persist-credentials: false`, `node-version: 22`,
    `package-manager-cache: false`, exact run sequence (`npm ci` ->
    `TOLKIRA_PACK_DIR=/tmp/pack npm run package:check` -> version resolution ->
    quoted `node scripts/container-smoke.mjs --tarball
    "/tmp/pack/tolkira-$TOLKIRA_VERSION.tgz"`), no bare tarball path, scanner
    clean; release package job runs the smoke after digest recording and before
    SBOM/upload with quoted path, no new job/permission/secret/action.
  - Docs assertions for task 6.1: `docs/CI.md` `## Container install smoke`
    section (workflow/script/both pinned refs/triggers/no PR/no schedule/B-073/
    `--network none`/non-PDF no browser/local-run command/Docker), dated
    `Container smoke` row in `docs/LIMITATIONS.md`, `docs/ARCHITECTURE.md`
    Toolchain workflow and release after-digest-before-SBOM sentences, and
    `CONTRIBUTING.md` Releases container smoke step plus the six
    `workflow-config*.test.ts` sentence.
- `test/tooling/workflow-config.test.ts` — 830 lines, 26 `it` blocks
  (unchanged): added `container-smoke.yml` to the exact workflow-name list and
  extended the bare-tarball-path check inside existing `it` blocks (no new
  `it`); added the quoted smoke command lookalike.
- `test/tooling/workflow-config-scanner-shapes.test.ts` — 892 lines, 14 `it`
  blocks (unchanged): added `container-smoke.yml` to the exact clean-scan list
  inside the existing `it` block (no new `it`).
- `test/tooling/scorecard-workflow.test.ts` — 1,980 formatted lines (<= 1,981
  pin; six blank lines removed inside test bodies for line-neutral compaction;
  `maxLines`/allowlist untouched), 25 `it` blocks unchanged: added
  `container-smoke.yml` to the explicit clean-scan list inside the existing
  `it` block.
- `test/tooling/release-workflow.test.ts` — 845 lines (soft 800 advisory only;
  hard 1200), 28 `it` blocks unchanged: extended existing `it` blocks to assert
  the container smoke command after digest recording and before SBOM/upload,
  quoted path exactly once, five-job graph, exact package uses and workflow
  action-name set, only `NPM_TOKEN` secret, and package permissions unchanged.

### Targeted Red run

Command:

```
npx vitest run test/tooling/container-smoke.test.ts \
  test/tooling/workflow-config.test.ts \
  test/tooling/workflow-config-scanner-shapes.test.ts \
  test/tooling/scorecard-workflow.test.ts \
  test/tooling/release-workflow.test.ts
```

Result: FAIL (exit 1) as expected — `Test Files 5 failed (5)`,
`Tests 6 failed | 87 passed (93)`:

- `test/tooling/container-smoke.test.ts`: suite failed at import
  `Cannot find module '../../scripts/container-smoke.mjs'` (script does not
  exist yet; 0 tests collected).
- `test/tooling/workflow-config.test.ts`: 2 failed (missing
  `.github/workflows/container-smoke.yml`: `ENOENT` on the bare-path read and
  workflow-name list expected five, got four); 24 passed.
- `test/tooling/workflow-config-scanner-shapes.test.ts`: 1 failed (exact
  workflow-name list expected `container-smoke.yml`, got four); 13 passed.
- `test/tooling/scorecard-workflow.test.ts`: 1 failed
  (`Missing required workflow .github/workflows/container-smoke.yml` from the
  explicit clean-scan list); 24 passed (25 total in file).
- `test/tooling/release-workflow.test.ts`: 2 failed (`container smoke` command
  anchor `-1` in uploads/order assertions); 26 passed.

### Pins and checks after Red edit

- Six pinned workflow test `it(` counts: 26 / 13 / 14 / 19 / 17 / 8 = 97 total
  (unchanged); `release-workflow.test.ts` stays 28; `governance-rules.test.ts`
  38/38 passes (including 172 fixture files and the six-file split guard).
- `npx oxfmt --check` on the five edited/new test files: PASS (exit 0).
- `git diff --check`: clean (exit 0).
- New suite 779 lines <= 800 soft; `scorecard-workflow.test.ts` 1,980 <= 1,981
  formatted lines; no allowlist/maxLines change.
- Existing frozen fixtures only; no file added under `test/fixtures/**`.

## 3. Implementation slice GREEN (tasks 3.1, 3.2, 4.1; 4.2 local proof)

### Files added and edited

- New `scripts/container-smoke.mjs` (380 lines; hard limit 900, soft 600) with
  Node built-ins only (`node:child_process`, `node:crypto`, `node:fs`,
  `node:path`, `node:url`) and exports `PINNED_IMAGES`, `FIXTURE_CASES`,
  `assertPinnedImage`, `parseSmokeArgs`, `buildInstallArgs`, `buildVerifyArgs`,
  `verifySummary`, `runContainerSmoke`; realpath main guard like
  `scripts/package-check.mjs`.
- New `scripts/container-smoke.d.mts` typed declarations for the exported API
  (`assertPinnedImage` takes `string`; runtime validates non-strings).
- New `.github/workflows/container-smoke.yml` exactly per design D6: `push` to
  `main` + `workflow_dispatch` only, top-level `contents: read`, concurrency,
  one bounded `ubuntu-latest` job, pinned checkout/setup-node with
  `persist-credentials: false`, quoted tarball command; no secrets,
  `continue-on-error` or `|| true`.
- `.github/workflows/release.yml`: added `Run container install and report
  smoke` in the `package` job after the existing package smoke and before
  `Generate the CycloneDX SBOM`/artifact upload; no new job/permission/secret/
  action. `.github/workflows/ci.yml` untouched.
- `test/tooling/container-smoke.test.ts` (781 lines <= 800 soft): lint-only
  adjustments without weakening assertions — seven bare `.toThrow()` calls
  gained `/\S/` message checks, the `scanWorkflow(...).map(formatViolation)`
  callback was wrapped in an arrow. No assertion removed, skipped or loosened.
- Existing Red edits in `workflow-config.test.ts`,
  `workflow-config-scanner-shapes.test.ts`, `release-workflow.test.ts` and
  `scorecard-workflow.test.ts` committed unchanged in content; scorecard stays
  1,980 formatted lines (<= 1,981 pin; Red compaction of six blank lines, no
  allowlist/maxLines change).
- `package.json` and `package-lock.json` unchanged (`git diff --exit-code`
  clean).

### Image digest re-resolution

`docker buildx imagetools inspect node:22-alpine` and
`docker buildx imagetools inspect node:22-slim` re-run on 2026-12-30 returned
the approved multi-arch index digests unchanged (no pin/test update needed):

- `node:22-alpine@sha256:83d923b3c7447fd998cbada9d918d67f64efc7375a104f4ce681f0e8cd496400`
- `node:22-slim@sha256:c88745c2d38bc82ba20d2bdfdb18423b1d2b8968dbcfc6dbae140044ed14b31e`

### Verification

- `npx vitest run test/tooling/container-smoke.test.ts`: 21 tests, **17 passed
  / 4 failed**. All script, pin, argument, Docker-builder, fixture, summary,
  source-contract and workflow-contract tests pass; the four failures are only
  the `documentation contract` tests (`docs/CI.md`, `docs/LIMITATIONS.md`,
  `docs/ARCHITECTURE.md`, `CONTRIBUTING.md`), whose doc-string assertions are
  task 6.1's test/fixture and were not edited in this slice (design D8: the
  `docs/LIMITATIONS.md` date comes from the green recorded run in task 5.x).
  Not weakening/skipping them; recorded as the blocker for the later 6.x slice.
  Resolved in section 5 (task 6.1 docs); final run 21/21 green.
- Workflow/release suites
  (`workflow-config.test.ts`, `workflow-config-scanner.test.ts`,
  `workflow-config-scanner-shapes.test.ts`,
  `workflow-config-scanner-secrets.test.ts`,
  `workflow-config-attestation.test.ts`, `workflow-config-codeql.test.ts`,
  `release-workflow.test.ts`, `scorecard-workflow.test.ts`,
  `governance-rules.test.ts`, `package-pdf.test.ts`): 10 files passed, **195
  tests passed (195/195)**. Combined with `container-smoke.test.ts`: 11 files,
  216 tests, 212 passed / 4 doc-contract failed.
- `npx tsc --noEmit`: exit 0.
- `npm run lint`: exit 0 (no warnings/errors after the test lint adjustments
  and preserving caught error causes in the script).
- `npm run lint:dead` (knip): exit 0 (`scripts/*.mjs` entry recognized; only
  the two pre-existing configuration hints).
- `npm run format:check`: exit 0.
- `npm run hygiene`: exit 0 (`hygiene: ok`, ratchet ok, 359 files checked).
- `git diff --check`: exit 0.
- Pinned budgets unchanged: six `workflow-config*.test.ts` `it` counts
  26 / 13 / 14 / 19 / 17 / 8 = 97; `test/fixtures/**` 172 tracked files;
  `scorecard-workflow.test.ts` 1,980 <= 1,981 lines;
  `container-smoke.test.ts` 781 <= 800 soft; `scripts/container-smoke.mjs` 380
  lines.

### Failure diagnostics (task 3.2)

Unit-observable probes on the host (no probe files added, no skip guards):

- `node scripts/container-smoke.mjs` (missing `--tarball`): exit **2**,
  message `Usage: node scripts/container-smoke.mjs --tarball <path>`.
- `node scripts/container-smoke.mjs --tarball
  C:\nonexistent\tolkira-missing.tgz`: exit **1**, message `tarball not found:
  C:\nonexistent\tolkira-missing.tgz`, thrown by `validateTarball` before any
  Docker call.
- Mutable-tag probe (`assertPinnedImage('node:22-alpine')`): exit **1** with
  `Error: image reference must be a pinned Node 22 digest, got: node:22-alpine`
  before any Docker call (covered by the Red/Green rejection table too).

### Workflow linter proof (task 4.2 — local part, task stays open)

- Local host check: `actionlint`, `shellcheck` and `zizmor` are not installed
  (`not installed` for all three; tool versions therefore not available
  locally). The repository `workflows` CI job runs actionlint 1.7.12 with
  shellcheck and zizmor 1.33.1.
- Local scanner proof: the `workflow-config-scanner*` and workflow contract
  suites scan every workflow (including the new `container-smoke.yml`) with
  `scanWorkflow` and report **zero violations** (all 10 suites above pass; the
  explicit `scanWorkflow('.github/workflows/container-smoke.yml', ...)`
  assertion passes).
- Task 4.2 stayed open at this slice; closed in section 5 on the green CI
  `workflows` job result.

## 4. Local real container verification (task 5.1)

Run: 2026-12-30T22:17:29+01:00 on Windows 11, Docker Desktop 29.10.2 (linux
engine, x86_64), host Node v26.15.1 / npm 12.2.3. `node_modules` was already
present, so `npm ci` was not needed.

- Pack: `TOLKIRA_PACK_DIR=<host temp>/opencode/tolkira-container-smoke-51/pack
  npm run package:check` — exit 0 (`publint --strict` and `attw` green; tarball
  reported 105 entries). Host temp directory was removed afterwards; no
  tarball or artifact was committed.
- Checked tarball: `tolkira-0.9.2.tgz`, size 411,350 bytes, SHA-256
  `31f91a4b2b6b78d0b0256f20a646c3a596dc98ec5f3b6d6ba9a02b09df914497`;
  `tar -tzf` confirms **105 entries / 0 `.map`** entries (matches
  `test/fixtures/build/parity.json`).
- Smoke command: `node scripts/container-smoke.mjs --tarball
  "<host temp>/opencode/tolkira-container-smoke-51/pack/tolkira-0.9.2.tgz"` —
  exit 0. No script or test fix was required on this host.

| Image | Digest | Node | npm | legacy-minimal | messages-all-statuses | junit-basic | Messages `--fail-on failed` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `node:22-alpine` | `sha256:83d923b3c7447fd998cbada9d918d67f64efc7375a104f4ce681f0e8cd496400` | v22.24.0 | 10.9.9 | exit 0 | exit 0 | exit 0 | exit 3 |
| `node:22-slim` | `sha256:c88745c2d38bc82ba20d2bdfdb18423b1d2b8968dbcfc6dbae140044ed14b31e` | v22.24.0 | 10.9.9 | exit 0 | exit 0 | exit 0 | exit 3 |

For every fixture run in both images, the verification container ran with
`--network none` and passed the in-container non-empty HTML (`test -s`) and
marker assertions, and the host parsed the schema-2 `--json` summary and
verified status and exact feature/scenario counts with `verifySummary`. The
Messages `--fail-on failed` run exited 3 after non-empty HTML and JSON capture.

Post-run checks:

- `git status --short`: only the expected untracked sibling
  `openspec/changes/*/` directories; no generated artifacts in the tree.
- `docker volume ls --filter name=tolkira-smoke-` returned no volumes (both
  named volumes removed by the script's `finally` cleanup).

## 5. CI runs, docs, evidence and full gate (tasks 4.2, 5.2, 6.1, 6.2, 7.1)

### Workflow linter proof (task 4.2)

- CI run `52842054063` on `bced563` (push, `main`): `workflows` job
  `163577929219` completed **success**. Its steps printed ShellCheck **0.11.0**,
  installed pinned actionlint **1.7.12** (SHA-256 verified), and ran
  `pipx run --spec zizmor==1.33.1 ...` -> `zizmor v1.33.1` over
  `.github/dependabot.yml` and all five workflows including
  `.github/workflows/container-smoke.yml`, reporting `No findings to report.
  Good job! (6 ignored, 19 suppressed)`. The same CI run's `check` and
  `check-windows` jobs failed only on the four pre-docs container-smoke
  documentation assertions; `changes`, `hygiene` and `workflows` succeeded and
  `e2e`, `e2e-macos`, `package` were skipped. Those doc failures were resolved
  in this slice's docs edits; the next coordinator push re-runs CI.
- Local actionlint/shellcheck/zizmor are not installed on this host; the local
  `scanWorkflow` suites pass with zero violations (10 workflow suites / 195
  tests, included in `npm run check` below). Task 4.2 closed on the CI
  `workflows` job result.

### Green workflow run and push-run nuance (task 5.2)

- Green run: `Container smoke` workflow_dispatch run **52842081387**
  (https://github.com/Silasoa/tolkira/actions/runs/52842081387, job
  `container-smoke` **163578063002**) on commit
  `bced5630ed44e46d1a1a2f397044ddf6ce069dca`, created 2026-12-30T21:19:07Z and
  completed **success** 2026-12-30T21:19:55Z. Log: `package:check` packed
  `/tmp/pack/tolkira-0.9.2.tgz (105 entries)`; step `Run container install and
  report smoke` printed:
  - `node:22-alpine@sha256:83d923b3c7447fd998cbada9d918d67f64efc7375a104f4ce681f0e8cd496400 node v22.24.0 npm 10.9.9 legacy-minimal=0 messages-all-statuses=0 junit-basic=0 messages-all-statuses --fail-on failed=3`
  - `node:22-slim@sha256:c88745c2d38bc82ba20d2bdfdb18423b1d2b8968dbcfc6dbae140044ed14b31e node v22.24.0 npm 10.9.9 legacy-minimal=0 messages-all-statuses=0 junit-basic=0 messages-all-statuses --fail-on failed=3`
- The standalone workflow log does not print or upload a tarball SHA-256; the
  tarball digest record is the same-commit local smoke pack from section 4:
  411,350 B, SHA-256
  `31f91a4b2b6b78d0b0256f20a646c3a596dc98ec5f3b6d6ba9a02b09df914497`,
  105 entries / 0 `.map`; the workflow log independently confirms 105 entries.
  Versions and per-fixture exits match the local 5.1 smoke.
- Push-triggered run **52842054124** (event=push, same commit `bced563`)
  was created 2026-12-30T21:18:56Z, started its `container-smoke` job
  21:19:05Z, and was **cancelled** (job `163577928410`, updated 21:19:12Z;
  checkout cancelled, later steps skipped). Workflow_dispatch run 52842081387
  was created 21:19:07Z and started 21:19:19Z. Both runs share the workflow's
  concurrency group `container-smoke-${{ github.ref }}` with
  `cancel-in-progress: true`, so the newer workflow_dispatch run superseded
  and cancelled the in-flight push run. The push trigger was confirmed started;
  the dispatch run is the green evidence, not the cancelled push run. Task 5.2
  ticked.

### Documentation and evidence (tasks 6.1, 6.2)

- 6.1 docs updated:
  - `docs/CI.md`: new `## Container install smoke` section covering workflow
    and release placement, `push` to `main` + `workflow_dispatch` only with no
    pull requests or `schedule` per B-073, shared `scripts/container-smoke.mjs`,
    both full pinned digests, `--network none` verification, non-PDF/no
    browser/Chromium scope, failure diagnostics, local-run command, Docker
    Desktop/WSL requirement, and that unit tests never invoke Docker.
  - `docs/LIMITATIONS.md`: dated `Container smoke` row `2026-12-30` with the
    verified limits and no general Alpine/musl claim. The document header
    `Last verified: **2026-12-20**` stays pinned by
    `test/docs/featureless-messages-docs-s8.test.ts`; changing it failed the
    first full gate, so it was reverted and the container smoke verified date
    is its own row date (run date 2026-12-30).
  - `docs/ARCHITECTURE.md` Toolchain: standalone workflow bullet and release
    `package` container-smoke bullet; `CONTRIBUTING.md` Releases step 2 names
    the container smoke after digest recording and before SBOM/upload, keeping
    the six `workflow-config*.test.ts` sentence accurate. `README.md` and
    compatibility docs untouched.
  - `npx vitest run test/tooling/container-smoke.test.ts`: **21 tests passed
    (21/21)**, all four documentation-contract assertions pass as written; no
    Red assertion weakened or skipped.
- 6.2 evidence recorded: `docs/DROP-IN-VALIDATION.md` new
  `## Container smoke (2026-12-30, commit bced563)` record (not a producer host
  row) with run id/URL, commit, tarball entries/0 `.map` plus same-commit
  SHA-256 provenance, both image digests, Node v22.24.0 / npm 10.9.9,
  per-fixture exit results and `--fail-on failed` exit 3, non-PDF/no-browser
  note, local control consistency and the push-run concurrency nuance.
  `docs/BACKLOG.md`: B-053 removed from Open work and recorded under Resolved
  with the change, commits and run evidence; issue #45 closure stays with the
  coordinator.

### Full gate (task 7.1)

- `npx vitest run test/tooling/container-smoke.test.ts`: 1 file passed, **21
  tests passed (21/21)**.
- Workflow suites (`workflow-config.test.ts`,
  `workflow-config-scanner.test.ts`, `workflow-config-scanner-shapes.test.ts`,
  `workflow-config-scanner-secrets.test.ts`,
  `workflow-config-attestation.test.ts`, `workflow-config-codeql.test.ts`,
  `release-workflow.test.ts`, `scorecard-workflow.test.ts`,
  `governance-rules.test.ts`, `package-pdf.test.ts`): 10 files passed, **195
  tests passed (195/195)**.
- `npm run check`: **exit 0**. `i18n:check` 24/24 passed; assets, typecheck,
  lint (0 warnings), knip, format:check and build green; `test:coverage`: **210
  test files passed; 4,392 passed, 64 skipped (4,456 total)**; coverage 96.47 %
  statements, 92.24 % branches, 97.32 % functions, 97.51 % lines (floors
  93/86/95/95).
- `npm run package:check`: **exit 0**; 105 tarball entries, 0 `.map`
  (`verifyPackList` rejects source maps), publint `--strict` `All good!`, attw
  green; `test/fixtures/build/parity.json` still pins 105 entries / 0 `.map`.
- `npm run hygiene` (before commit): **exit 0**, `hygiene: ok`, ratchet ok
  (360 files checked, 14 allowlisted, 52 over soft), 1,277 tracked files /
  1,038 commits.
- `openspec validate container-install-smoke --strict`: exit 0, `Change
  'container-install-smoke' is valid`, zero warnings.
- `openspec validate --specs`: exit 0, `Totals: 10 passed, 0 failed (10
  items)`; only pre-existing long-requirement warnings in unchanged specs.
- Scope and pins unchanged: `git diff --exit-code -- src scripts test
  package.json package-lock.json .github README.md docs/COMPATIBILITY.md
  docs/CUCUMBER-COMPATIBILITY.md` exit 0; only the six documentation files
  plus this change folder changed; no version bump (0.9.2), tag, stage or
  publish; no browser gate
  change (`ci.yml` untouched); workflow test `it` counts
  26/13/14/19/17/8 = 97; `scorecard-workflow.test.ts` 1,980 <= 1,981 lines;
  `test/fixtures/**` 172 files; `package.json`/lockfile unchanged.
- Task 7.2 (blind reviews SCR, CR, DAR, SEC, STR plus fixer) remains open for
  the coordinator.

## 6. Fixer round — SCR blockers (task 7.2)

Fixer worker for the SCR blockers from the blind review of #45 (all other
reviews PASS); not the implementer of record. No task box ticked; 7.2 stays
coordinator-owned.

### Blockers fixed

1. **Driver and fail-on path untested:** `scripts/container-smoke.mjs` gained
   an optional injected Docker runner and image list on
   `runContainerSmoke(tarball, { docker, images })` (defaults stay the real
   Docker spawn and `PINNED_IMAGES`; CLI behaviour unchanged). Tests now
   exercise `buildVerifyArgs(..., { failOn: true })` (`--network none`,
   read-only mounts, `--fail-on failed`, `set +e`/`code=$?`/exit-3 check with
   expected-versus-observed message, non-empty HTML and JSON `test -s`, marker)
   and `runContainerSmoke` with a fake Docker runner covering both pinned
   images, install, all three fixture summaries, fail-on invocation,
   create-before-run/remove-after-run volume ordering and cleanup, summary
   mismatch diagnostics plus cleanup, failed container step diagnostics plus
   cleanup, and tag-only rejection through both builders and the driver
   entry before any Docker call.
2. **Failure diagnostics and CLI exit codes untested:** `formatFailure` is now
   exported and tested for image id/ref, phase, failing command, exit status,
   stderr detail (expected-versus-observed), empty-HTML exit status, no-exit
   signal, and spawn error message. `main(argv, options)` is exported and
   returns/sets exit 2 for invalid arguments and exit 1 for missing tarball,
   tag-only invariant failure and smoke failure (before/with Docker), plus a
   real CLI spawn check for process exit codes 2 and 1. The type declarations
   in `scripts/container-smoke.d.mts` cover the new exports and options.

### Files and pins

- `scripts/container-smoke.mjs`: 391 physical lines; Node built-ins only,
  existing exports and CLI behaviour intact, entry guard unchanged.
- `scripts/container-smoke.d.mts`: 85 physical lines.
- `test/tooling/container-smoke.test.ts`: 1,196 physical lines (over the 800
  soft advisory, <= 1,200 hard limit); 30 tests (was 21, +9), all green.
- Pinned budgets unchanged: six `workflow-config*.test.ts` `it` counts
  26 / 13 / 14 / 19 / 17 / 8 = 97; `test/fixtures/**` 172 tracked files;
  `scorecard-workflow.test.ts` 1,980 <= 1,981 physical lines;
  `package.json` and `package-lock.json` unchanged; no new fixtures.

### Fixer verification

- `npx vitest run test/tooling/container-smoke.test.ts`: 1 file passed,
  **30 tests passed (30/30)**.
- Workflow suites (`workflow-config.test.ts`,
  `workflow-config-scanner-shapes.test.ts`, `scorecard-workflow.test.ts`,
  `release-workflow.test.ts`, `governance-rules.test.ts`): 5 files passed,
  **131 tests passed (131/131)**.
- `npx tsc --noEmit`: exit 0.
- `npm run lint`: exit 0 (0 warnings).
- `npm run lint:dead`: exit 0 (only the two pre-existing configuration hints).
- `npm run format:check`: exit 0 (411 files).
- `npm run hygiene` (before commit): exit 0, `hygiene: ok`, ratchet ok
  (360 files checked, 14 allowlisted, 53 over soft; the container smoke unit
  suite is the advisory over-soft addition and stays under the 1,200 hard
  limit), 1,277 tracked files / 1,039 commits.
- `npm run check`: **exit 0** — `i18n:check` 24/24, assets, typecheck, lint,
  knip, format:check and build green; `test:coverage`: **210 test files
  passed; 4,401 passed, 64 skipped (4,465 total)**; coverage 96.47 % statements,
  92.24 % branches, 97.32 % functions, 97.51 % lines (floors 93/86/95/95).
- `npm run package:check`: **exit 0**; 105 tarball entries, 0 `.map`; publint
  `--strict` `All good!`, attw green; `test/fixtures/build/parity.json` still
  pins 105 entries / 0 `.map`.
- No real Docker or network used by the unit tests; no release/tag/push,
  issue close or archive performed.

## 7. Final real-path re-verification and handoff (task 7.2)

Re-verified the default real-Docker path on fixer commit `f3bf3ee` on
2026-12-30T22:45:40+01:00 (Windows 11, Docker Desktop 29.10.2 Linux engine,
x86_64, host Node v26.15.1 / npm 12.2.3):

- `TOLKIRA_PACK_DIR=<host temp>/opencode/tolkira-container-smoke-72/pack npm
  run package:check`: exit 0; build, 105-entry pack, publint `--strict`
  `All good!` and attw green. Tarball `tolkira-0.9.2.tgz`: 412,487 B, SHA-256
  `61a7bdad98bd7f565dfc556bb67ae8ba35ec2b819a56705c959c9bb436da3d5c`,
  `tar -tzf` 105 entries / 0 `.map` (the byte size/SHA differs from the
  `bced563` pack because the docs changed before this commit).
- `node scripts/container-smoke.mjs --tarball "<host temp>/.../tolkira-0.9.2.tgz"`:
  **exit 0**:
  - `node:22-alpine@sha256:83d923b3c7447fd998cbada9d918d67f64efc7375a104f4ce681f0e8cd496400 node v22.24.0 npm 10.9.9 legacy-minimal=0 messages-all-statuses=0 junit-basic=0 messages-all-statuses --fail-on failed=3`
  - `node:22-slim@sha256:c88745c2d38bc82ba20d2bdfdb18423b1d2b8968dbcfc6dbae140044ed14b31e node v22.24.0 npm 10.9.9 legacy-minimal=0 messages-all-statuses=0 junit-basic=0 messages-all-statuses --fail-on failed=3`
- In-container `--network none`, non-empty HTML/marker and host schema-2
  summary checks passed; named volumes were removed and `docker volume ls
  --filter name=tolkira-smoke-` is empty. Host temp directory removed; `git
  status --short` shows only the expected untracked sibling `openspec/changes/*`
  directories plus intended changes.
- Blind review evidence is recorded in `review-evidence.md`: SCR initial FAIL
  (2 blockers) -> fixer `f3bf3ee` -> SCR PASS (30/30 tests); CR PASS; DAR PASS
  with wording follow-ups fixed in this handoff; SEC triggered PASS; STR
  triggered PASS; CMP not triggered. All blockers fixed by the separate fixer;
  no new BACKLOG entries. DAR wording edits re-verified with `npx vitest run
  test/tooling/container-smoke.test.ts test/tooling/workflow-config.test.ts
  test/docs`: 17 files passed, 143 tests passed.
- Final validation commands: `openspec validate container-install-smoke
  --strict` exit 0 (`Change 'container-install-smoke' is valid`, zero
  warnings); `openspec validate --specs` exit 0 (`Totals: 10 passed, 0 failed
  (10 items)`); `npm run hygiene` exit 0. Task 7.2 ticked; issue #45 and the
  change folder remain open for coordinator closeout.
