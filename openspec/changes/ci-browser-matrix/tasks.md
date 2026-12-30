# Tasks

Worker handover rule (applies to every task below): workers run as the AGENTS
TDD pair (TDD-Red, then Implementer) on one sequential slice at a time; each
worker commits locally only with explicit path staging, never pushes, never
adds `Co-authored-by`, never uses model names in files, never weakens, skips
or deletes a Red test, and runs `npm run hygiene` before every commit. Workers
never write `Closes #46` or `Fixes #46` in commit messages or PR bodies, and
never close issues, archive, merge, tag, stage or publish. The coordinator
pushes and records real GitHub Actions evidence. No production `src/` or
browser-spec change is expected; do not touch `src/`, `test/e2e/`,
`playwright.config.ts`, `test/fixtures/**`, `package.json`,
`package-lock.json`, `.github/workflows/release.yml` or the size-ratchet
allowlist.

## 1. Governance, pre-implementation gates and baseline evidence

Sequence: this change (#46) is first in the agreed 0.10.0 order, before
`container-install-smoke` (#45). Later steps: `seam-template-doc-wording`
(docs-only, independent), `email-metadata`, `opt-in-path-redaction`,
`strip-ansi-cr-fast-path`, `incident-panel-density` (#43), and
`report-filter-print-polish` (#42) last. Never run parity/report-pin-changing
changes concurrently.

- [x] 1.1 Confirm the pre-change state at implementation start before any edit:
  issue #46 is open with `accepted`, `area:build-release` and `priority:p2`;
  `HEAD` is on `main` at or after `0883aae` (record the exact starting commit)
  with empty
  `git diff 0883aae -- src test/e2e playwright.config.ts package.json
  package-lock.json .github/workflows/release.yml scripts/`; record
  `npx playwright test --list --project=<p>` counts as change-time evidence
  (expected 290 per project, 43 files, 870 total) and the current `ci.yml` job
  list in `openspec/changes/ci-browser-matrix/gate-evidence.md`. Run
  `openspec validate ci-browser-matrix --strict` (exit 0, zero warnings) and
  `openspec validate --specs` (clean). No code or workflow edit in this task.
- [x] 1.2 Coordinator runs PIR (parity & vision) and DXR (developer experience
  & integration) as two parallel blind reviewers over
  `openspec/changes/ci-browser-matrix/{proposal.md,design.md,specs/**/spec.md}`;
  blockers are resolved in the artifacts and re-reviewed until both PASS.
  Record findings, verdicts and the explicit maintainer spec approval (covering
  the docs-only filter on both push and pull request, branch protection staying
  off, `workflow_dispatch` always running, fail-safe rules, the small
  `scripts/change-scope.mjs` seam, unchanged release gates and no new
  dependency/action) in
  `openspec/changes/ci-browser-matrix/pir-dxr-evidence.md`. No code or
  workflow edit starts before this file records PASS plus approval.
- [x] 1.3 Capture the pre-change test baseline for comparison in
  `gate-evidence.md`: run
  `npx playwright test --list --project=chromium`,
  `--project=firefox`, `--project=webkit` and record 290 / 290 / 290 (43 spec
  files each, 870 total); record the pinned action SHAs and
  `git diff 0883aae -- .github/workflows/release.yml` empty; record local
  `npm run hygiene` and `npm run check` baseline results. Reference issue #46
  baseline CI run `51819096609` (`e2e` 19m50s, `e2e-macos` 13m43s) for the
  later wall-time comparison. This task is measurement only; no assertions
  or tests change.

## 2. Slice 1 — docs-only change classifier (test-first)

- [x] 2.1 RED (TDD-Red worker; test file only; max 2 h): add failing Vitest
  assertions inside existing `it` blocks in `test/tooling/workflow-config.test.ts`
  (no new `it` blocks; keep the six pinned workflow test counts at
  26/13/14/19/17/8, 97 total):
  - pure `isDocsOnly` decision table from `../../scripts/change-scope.mjs`:
    `true` for `README.md`, nested `docs/guide.md`, `openspec/specs/x/spec.md`,
    `openspec/changes/c/tasks.md`, `openspec/changes/c/.openspec.yaml`,
    `openspec/.gitkeep`; `false` for empty list, `src/a.ts`, `scripts/a.mjs`,
    `test/tooling/a.test.ts`, `package.json`, `.github/workflows/ci.yml`,
    `docs/image.png`, root `openspec`, and a mixed Markdown + code list;
  - temp-git CLI integration cases spawning `node scripts/change-scope.mjs`
    with `spawnSync` and env-only inputs in a `mkdtempSync` git repository
    (configured locally, cleaned up in `finally`): push docs-only commit
    prints `true`; pull_request docs-only commit prints `true`; code commit,
    mixed docs+code commit, empty commit, zero SHA, non-40-hex/missing base,
    `workflow_dispatch` and a code-to-Markdown rename (`--no-renames`) all
    print `false`; every invocation exits 0 with one `true`/`false` line.
  Run `npx vitest run test/tooling/workflow-config.test.ts` and record the RED
  failure (module/script missing).
- [x] 2.2 GREEN (Implementer; max 2 h): add `scripts/change-scope.mjs` and
  `scripts/change-scope.d.mts` only. Export `isDocsOnly(paths)` (non-empty and
  every path `endsWith('.md')` or `startsWith('openspec/')`). CLI reads
  `EVENT_NAME`, `PR_BASE_SHA`, `PUSH_BEFORE_SHA`, `HEAD_SHA` from env, accepts
  only `push`/`pull_request` with valid non-zero 40-hex base/head commits,
  verifies commits with `git cat-file -e`, reads
  `git diff --no-renames --name-only <base> <head>`, and prints `true` or
  `false`; every error path or unknown input prints `false` (fail-safe). Use
  Node built-ins only; no npm script, dependency, package `files` change or
  new fixture. Run the targeted workflow-config test, `npm run typecheck`,
  `npm run lint`, `npx knip`, and `npm run hygiene`; commit locally.
- [x] 2.3 GREEN verification (TDD-Red/Implementer pair; max 1 h): verify the
  script is not published (`npm pack --dry-run` still lists the same
  map-free entry set and no scripts), verify `git diff --check` and no model
  names; add no further code. Run
  `npx vitest run test/tooling/workflow-config.test.ts` green and record the
  test count delta in `gate-evidence.md`.

## 3. Slice 2 — CI matrix, macOS WebKit and docs-only gating (test-first)

- [x] 3.1 RED (TDD-Red worker; test files only; max 2 h): add failing assertions
  inside existing `it` blocks in `test/tooling/workflow-config.test.ts` (no new
  `it` blocks; add at most a scanner fixture inside an existing `it` block if
  needed) that pin:
  - `on` still has `push: branches: [main]`, `pull_request`,
    `workflow_dispatch` and no `paths`/`paths-ignore`;
  - `changes` job exists with `timeout-minutes`, `outputs.docs_only` from step
    `filter`, checkout `fetch-depth: 0` and `persist-credentials: false`, the
    four env names (`EVENT_NAME`, `PR_BASE_SHA`, `PUSH_BEFORE_SHA`,
    `HEAD_SHA`), and `node scripts/change-scope.mjs`;
  - `e2e` has `needs: [check, changes]`,
    `if: needs.changes.outputs.docs_only != 'true'`, matrix projects exactly
    `chromium`, `firefox`, `webkit`, `fail-fast: false`, installs only
    `${{ matrix.project }}`, runs
    `npm run test:e2e -- --project=${{ matrix.project }}`, and uploads
    `playwright-visual-linux-${{ matrix.project }}` with `if: always()` and
    14-day retention;
  - `e2e-macos` has `needs: [check, changes]`, the same fail-safe `if`,
    installs only `webkit`, runs `npm run test:e2e -- --project=webkit`, and
    keeps `npm run build`, `npm pack --pack-destination /tmp`, global tarball
    install, `Usage: tolkira` help check, `Package smoke test` /
    `Minimal feature` report smoke and `playwright-visual-macos` upload;
  - no job's `needs` contains `e2e` or `e2e-macos`, and `package` still needs
    only `check`;
  - existing pins (`actions/checkout` v7.0.1, `actions/setup-node` v7.2.0,
    `actions/upload-artifact` v7.0.2) are unchanged and the `workflows` job
    still runs actionlint 1.7.12 and zizmor 1.33.1.
  Also extend `test/tooling/release-workflow.test.ts` gate tests to require
  `gate-linux` and `gate-macos` to run
  `npx playwright install --with-deps chromium firefox webkit` and unfiltered
  `npm run test:e2e` (no `--project`, no path filter, no bypass). Run
  `npx vitest run test/tooling/workflow-config.test.ts
  test/tooling/release-workflow.test.ts` and record RED (current `ci.yml` has
  no matrix/changes job/macOS narrowing; macOS release test lacks the install
  assertion). If a new `it` block in a pinned workflow test file is unavoidable,
  add a task to update `WORKFLOW_TEST_SPLITS`/total in
  `test/tooling/governance-rules.test.ts` and coordinate
  `container-install-smoke`; prefer keeping the 26/13/14/19/17/8 counts.
- [x] 3.2 GREEN (Implementer; `.github/workflows/ci.yml` only; max 2 h): edit
  `ci.yml` per the design: add `changes` before `package`; replace `e2e` with
  the three-project matrix gated on `needs.changes.outputs.docs_only !=
  'true'`; narrow `e2e-macos` to WebKit-only install/run plus the retained
  build/pack/install/help/report smoke and docs-only gate; leave `hygiene`,
  `check`, `check-windows`, `package`, `workflows`, `on`, permissions,
  concurrency and all action SHAs unchanged; do not touch `release.yml`. Run
  targeted tests:
  `npx vitest run test/tooling/workflow-config.test.ts
  test/tooling/workflow-config-scanner.test.ts
  test/tooling/workflow-config-scanner-shapes.test.ts
  test/tooling/workflow-config-scanner-secrets.test.ts
  test/tooling/workflow-config-attestation.test.ts
  test/tooling/workflow-config-codeql.test.ts
  test/tooling/release-workflow.test.ts
  test/tooling/scorecard-workflow.test.ts test/tooling/package-pdf.test.ts`
  — all green; the scanner must report zero violations for all four workflows
  without adding a new workflow or touching scorecard/tooling-config files.
  Dry-run the classifier against the decision table using temp git repos (same
  env contract as the workflow); run `npm run hygiene`; commit locally.
- [ ] 3.3 GREEN security/workflow check (Implementer/coordinator; max 1 h):
  verify the edited `ci.yml` has no secrets or `NPM_TOKEN`, no job write
  permissions or `id-token: write`, no `pull_request_target`, no
  `${{ github.event... }}` expression interpolated into a `run:` command, and
  no new action/workflow file; run a local shell/YAML sanity check and, when
  available locally, `actionlint`; record the static check plus the CI
  `workflows` result in `gate-evidence.md`. If any scanner test reports a new
  shape, fix only the test/helper needed without weakening existing scanner
  assertions and keep `test/tooling/workflow-config-scanner-shapes.test.ts`
  below its 1,200-line hard limit.

## 4. Slice 3 — documentation and governance guard (test-first)

- [x] 4.1 RED (TDD-Red worker; test files only; max 2 h): add failing doc
  guards:
  - in `test/tooling/governance-rules.test.ts`, assert the `AGENTS.md` Browser
    gate section states the gate shape: Linux runs Chromium, Firefox and WebKit
    as three parallel project jobs, macOS runs WebKit only plus the
    build/pack/install smoke, docs-only changes (`**/*.md`, `openspec/**`) skip
    browser jobs while `hygiene` and `check` still run, `workflow_dispatch`
    runs browsers, and release tags keep full three-engine gates; do not freeze
    collected totals or spec-file counts (290/870/43 stay change-time evidence
    in `gate-evidence.md`); assert the old "Linux and macOS run Chromium,
    Firefox and WebKit on every PR and push" wording is absent;
  - in `test/tooling/workflow-config.test.ts` (inside existing `it` blocks; no
    new `it` blocks), assert `docs/ARCHITECTURE.md` describes the Linux matrix,
    WebKit-only macOS job, docs-only skip and full release gates, and
    `docs/CI.md` carries the repository-CI note with those facts (while `--ci`
    output text stays intact).
  Record the change-time 290/290/290 (870 total, 43 files) collection in
  `gate-evidence.md`, not in maintained docs or guard assertions. Run these
  targeted tests and record RED.
- [x] 4.2 GREEN (Implementer; docs only; max 2 h): update `AGENTS.md` Browser
  gate paragraph (gate shape only; no frozen collected totals or spec-file
  counts), `docs/ARCHITECTURE.md` Toolchain/CI notes (include
  `scripts/change-scope.mjs`, `changes` job, matrix, WebKit-only macOS,
  docs-only skip, release gates unchanged and test-pin notes), and `docs/CI.md`
  `## GitHub Actions` repository-CI note. Check `docs/PDF.md` browser-install
  wording and correct it if it implies one job installs all engines; check
  `docs/DROP-IN-VALIDATION.md` CI summary wording and record whether an update
  is needed (host matrix stays local and unaffected). Run the doc/governance
  tests plus `test/docs/gate-docs.test.ts` green; verify the six workflow test
  files keep 26/13/14/19/17/8 `it` counts (97 total),
  `tooling-config.test.ts` <= 1,451 lines, `scorecard-workflow.test.ts`
  <= 1,981 lines, and no new inline suppressions; run `npm run hygiene`; commit
  locally.

## 5. Gate, real Actions verification, review and evidence

- [x] 5.1 Local full gate (Implementer/coordinator; max 2 h): run
  `npm run hygiene`, `npm run check`, and the targeted workflow/doc suites
  (`test/tooling/workflow-config*.test.ts`, `release-workflow.test.ts`,
  `scorecard-workflow.test.ts`, `tooling-config.test.ts`,
  `governance-rules.test.ts`, `package-pdf.test.ts`, `test/docs/gate-docs.test.ts`);
  record results and unit test count delta. Run `npm run check` on the host;
  `check-windows` behavior is covered by `npm run check` on Windows CI.
- [x] 5.2 Local browser and macOS-smoke equivalents (Implementer; max 2 h):
  run `npx playwright test --list --project=chromium|firefox|webkit` (change-time
  evidence: expect 290 in 43 files each, 870 total) and run
  `npm run test:e2e -- --project=chromium`, `--project=firefox` and
  `--project=webkit` on the host; record pass/skip/fail, wall clock, host OS,
  Node and Playwright versions and worker count. Mirror the `e2e-macos`
  package smoke locally in temp directories (`npm run build`,
  `npm pack --pack-destination <temp>`, global install to a temp prefix,
  `--help` check, minimal fixture report with title `Package smoke test` and
  `Minimal feature`); clean temp outputs and leave no tracked artifacts. No
  source or test change in this task.
- [ ] 5.3 Real GitHub Actions verification (coordinator; max 2 h): on a
  non-release push/PR run, verify:
  - a docs-only change (only `**/*.md` and/or `openspec/**`) makes `changes`
    report `docs_only=true`, skips `e2e` and `e2e-macos` cleanly, keeps
    `hygiene`, `check` (Node 22, 24, 26), `check-windows`, `package` and
    `workflows` running and green, and finishes with no skipped-job `needs`
    block;
  - a code/config/mixed change (the change itself is sufficient) runs the
    three Linux matrix jobs and `e2e-macos` green, with `chromium`/`firefox`/
    `webkit` each collecting the full project run set (290 each at change time)
    and `e2e-macos` running WebKit only plus the build/pack/install smoke;
  - the `workflows` job (actionlint 1.7.12 + zizmor 1.33.1) is green;
  - record run IDs, per-job statuses and wall times against run `51819096609`
    (`e2e` 19m50s, `e2e-macos` 13m43s) in `gate-evidence.md`, and verify
    `git diff 0883aae -- .github/workflows/release.yml` is empty.
- [ ] 5.4 Reviews (coordinator; max 2 h): run the blind standard review set
  SCR (spec compliance), CR (code/workflow), DAR (docs/agent readability) and
  STR (structure/test health) over the spec and diff; record verdicts and
  findings in `openspec/changes/ci-browser-matrix/review-evidence.md`; spawn a
  fixer worker for findings, re-review until PASS, re-run the gate. Record
  trigger assessment: no report/UI/i18n change (no CMP/UXR/ILA), release-only
  MKT not applicable, no dependency/input-adapter change (SEC limited to
  workflow security checks already covered).
- [ ] 5.5 Evidence and handoff (coordinator; max 1 h): complete
  `gate-evidence.md` (change-time pre/post collected counts, local hygiene/check, local
  per-project e2e results, Actions run IDs/statuses/wall times, docs/DROP-IN
  verification, release workflow diff empty, no version/package/dependency
  change, no new workflow), tick tasks, re-run
  `openspec validate ci-browser-matrix --strict` (exit 0, zero warnings) and
  `openspec validate --specs` (clean), verify `git status` contains only
  intended files and no generated artifacts; leave issue #46 open for the
  coordinator to close after merge/archive approval. Do not archive, tag,
  stage or publish.
