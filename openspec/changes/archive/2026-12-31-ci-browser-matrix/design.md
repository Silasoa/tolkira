# Design

## Context

Implements GitHub issue
[#46](https://github.com/Silasoa/tolkira/issues/46), the maintainer decision of
2026-12-25 split out of #44 (whose codebase structure ratchet is on `main` at
`0883aae`, package version `0.9.2`; next release `0.10.0`, no release action in
this change).

Current measured state on `main`:

- `npx playwright test --list` collects **870 runs**: **290 chromium / 290
  firefox / 290 webkit** across **43 spec files**.
- `.github/workflows/ci.yml` runs `e2e` on `ubuntu-latest` (installs Chromium,
  Firefox and WebKit and runs `npm run test:e2e` on one runner; measured 19m50s
  in run `51819096609`) and `e2e-macos` on `macos-latest` (same three engines
  and full run plus build, `npm pack` and global tarball install smoke; 13m43s
  in the same run).
- `release.yml` has independent `gate-linux` and `gate-macos` jobs that each
  install all three engines and run unfiltered `npm run test:e2e`; `package`
  needs both gates.
- `on:` in `ci.yml` is `push: branches: [main]`, `pull_request` and
  `workflow_dispatch`; top-level permissions are `contents: read`; every
  action is a 40-hex pin with a version comment (`checkout` v7.0.1,
  `setup-node` v7.2.0, `upload-artifact` v7.0.2); `workflows` runs
  actionlint 1.7.12 and zizmor 1.33.1 without suppressions.
- `main` is unprotected (branch protection stays off per the prior decision),
  so no required status-check context depends on the browser job names.

Relevant ADRs: ADR 0002 (single package, ESM, Node 22; CI stays on Node 22 for
the browser jobs) and ADR 0007 (optional PDF engine; the Chromium install
boundary is unchanged and the PDF docs note is checked for accuracy). No report
rendering ADR (0001, 0004, 0005, 0006) changes: the product path from input
files through adapters, sanitized Messages, `RunIndex`, `LoadedRun` /
`ReportModel`, and the single self-contained HTML output is untouched, as are
all report, summary, CI, email, history and manifest bytes.

Agreed 0.10.0 implementation order: `ci-browser-matrix` (#46, this change)
first -> `container-install-smoke` (#45, after #46) ->
`seam-template-doc-wording` (docs-only, independent, any time) ->
`email-metadata` -> `opt-in-path-redaction` -> `strip-ansi-cr-fast-path` ->
`incident-panel-density` (#43) -> `report-filter-print-polish` (#42, last).
Never run parity/report-pin-changing changes concurrently. Each pre-change
baseline is measured on the tree at implementation start; the 0.9.2 values
quoted here are historical/indicative context.

The 290/870/43 collection is change-time evidence only: sibling 0.10.0 changes
add e2e tests, so maintained docs and guard tests assert the gate shape without
freezing collected totals or spec-file counts.

## Goals / Non-Goals

**Goals**

- Run all three Linux browser projects in parallel jobs without losing a
  single collected run or test.
- Narrow macOS CI to the unique platform coverage (WebKit/Safari and the macOS
  build/pack/install smoke) without downloading Chromium or Firefox there.
- Skip only the browser jobs for docs-only changes on pushes to `main` and
  pull requests, keeping `hygiene`, `check` (Node 22/24/26), `check-windows`,
  `package` and `workflows` running everywhere.
- Keep `release.yml` and its full three-engine gates byte-identical; keep
  action pins unchanged; add no workflow, action or dependency.
- Pin the workflow and documentation contract in tests and update the docs,
  without growing any pinned file.

**Non-Goals**

- No change to `src/`, report markup/CSS/client bundle, CLI/API, summary
  schema, package content or version.
- No change to Playwright specs, `playwright.config.ts`, fixtures or the
  pre-change collected run set (290 per project / 870 total / 43 files measured
  at change time; recorded as evidence, not frozen in maintained docs).
- No runner label change, branch protection/ruleset change, new workflow file,
  new GitHub Action, new npm script or new package dependency.
- No change to `test/tooling/tooling-config.test.ts` (pinned at 1,451 lines,
  currently exactly at the ceiling) or `test/tooling/scorecard-workflow.test.ts`
  (pinned at 1,981 lines, currently exactly at the ceiling); no new inline
  lint suppressions.
- No release action (no version bump, changelog release entry, tag, stage or
  publish). No DROP-IN host-row re-run (those checks run locally and are
  unaffected; wording is verified after merge).

## CI data flow and decision model

The CI decision path is separate from the product path:

```
GitHub event (push main / pull_request / workflow_dispatch)
  -> changes job: checkout (fetch-depth 0, persist-credentials false)
  -> scripts/change-scope.mjs reads EVENT_NAME, PR_BASE_SHA, PUSH_BEFORE_SHA,
     HEAD_SHA from env, validates 40-hex SHAs, runs
     git cat-file -e <sha>^{commit} and
     git diff --no-renames --name-only <base> <head>
  -> isDocsOnly(paths): paths.length > 0 AND every path
     endsWith('.md') OR startsWith('openspec/')
  -> step output docs_only=true|false -> job output needs.changes.outputs.docs_only
  -> e2e (3-project matrix) and e2e-macos only:
     if: needs.changes.outputs.docs_only != 'true'
  -> check / hygiene / check-windows / package / workflows are not gated
```

The browser gate then runs `npx playwright install --with-deps <project>` and
`npm run test:e2e -- --project=<project>` (Playwright's existing
`pretest:e2e` asset step still runs through npm). The release path is
untouched: tag -> `gate-linux` and `gate-macos` (all three engines, full
`npm run test:e2e`) -> `package` -> `attest` -> `publish`.

### Decision: apply the docs-only skip to both push to `main` and pull request

Branch protection is off (prior decision), so no required check contexts are
tied to `e2e` or `e2e-macos`. Applying the filter to both events keeps
`hygiene`, `check`, `check-windows`, `package` and `workflows` reporting on
every push and PR while letting docs-only PRs and pushes skip the expensive
browser jobs. `workflow_dispatch` never uses the docs-only skip; it always
runs the full browser jobs. If branch protection is enabled later and browser
jobs become required checks, the trigger to revisit is that configuration
change: either run the browser jobs on PRs unconditionally or add a gating
result job. This trigger is recorded in the design and gate evidence, not as a
workflow change now.

### Decision: job-level gating with a computed diff, not workflow-level paths filters

`on.push.paths-ignore` / `on.pull_request.paths-ignore` would skip the whole
`ci.yml` workflow, including `hygiene` and `check`, which must keep running on
docs-only changes. Instead:

- `on` stays exactly `push: branches: [main]`, `pull_request`,
  `workflow_dispatch` with no `paths` or `paths-ignore`.
- A small `changes` job computes `docs_only` and exposes it as a job output.
- Only the browser jobs depend on the output and carry the `if` condition.

### Decision: small Node classifier script instead of inline shell

`scripts/change-scope.mjs` (plus `scripts/change-scope.d.mts` for the exported
predicate) keeps the decision table unit-testable on Windows, Linux and macOS
without relying on bash, while the workflow step is a one-line wrapper:

- No new dependency (Node built-ins `node:child_process` and `node:url` only),
  no npm script, no package `files` change (scripts are not published), and the
  existing `knip.json` entry `scripts/*.mjs` already covers it.
- Pure `isDocsOnly(paths)` predicate: `paths.length > 0` and every path
  satisfies `path.endsWith('.md') || path.startsWith('openspec/')`. Markdown
  anywhere (root `README.md`, `docs/CI.md`, nested) counts; every path under
  `openspec/` counts regardless of extension (spec Markdown, `.openspec.yaml`,
  `.gitkeep`); any other extension, mixed path set, or empty list is not
  docs-only.
- CLI reads only env vars (`EVENT_NAME`, `PR_BASE_SHA`, `PUSH_BEFORE_SHA`,
  `HEAD_SHA`), validates base/head as non-zero 40-hex commit SHAs, runs
  `git cat-file -e` and `git diff --no-renames --name-only`, and always prints
  `true` or `false` and exits 0 for valid CLI invocation. Every error path
  (unknown event, invalid/zero commit, missing commit, `git` failure, empty
  diff) prints `false` (fail-safe: run browser jobs). `--no-renames` ensures a
  rename from a non-doc path to a doc path lists both sides and is not treated
  as docs-only.
- The workflow step writes the result to `$GITHUB_OUTPUT`:
  `echo "docs_only=$(node scripts/change-scope.mjs)" >> "$GITHUB_OUTPUT"`.
  It passes event payload values through `env:` so no untrusted
  `${{ github.event... }}` expression is interpolated into the shell command.
  The `changes` job has no secrets, no write permissions and no `NPM_TOKEN`;
  checkout sets `persist-credentials: false`.

Decision table for `isDocsOnly` / `docs_only`:

| Event | Base | Changed paths | `docs_only` | Browser jobs |
| --- | --- | --- | --- | --- |
| `push` to `main` | `before` | `README.md`, `docs/x.md`, `openspec/**` only | `true` | skipped |
| `push` to `main` | `before` | `src/a.ts`, `scripts/a.mjs`, `test/**` non-md, `package.json`, `.github/**` | `false` | run |
| `pull_request` | `base.sha` | docs-only | `true` | skipped |
| `pull_request` | `base.sha` | code or mixed docs + code | `false` | run |
| push / PR | valid | empty diff (empty commit or same tree) | `false` | run |
| push / PR | zero, missing, invalid or unknown commit | any | `false` | run |
| `workflow_dispatch` | n/a | n/a | `false` | run |
| rename code -> `.md` | valid | old + new path via `--no-renames` | `false` | run |

The browser jobs' condition is deliberately `!= 'true'`: a missing or empty
output runs the browser jobs; only an explicit `true` skips them.

## Exact workflow design

File: `.github/workflows/ci.yml`. Keep the existing top-level `name`, `on`,
`permissions: contents: read`, `concurrency`, and the `hygiene`, `check`
(Node 22/24/26), `check-windows`, `package`, `workflows` jobs unchanged.
Job order: `hygiene`, `check`, `check-windows`, `changes`, `package`, `e2e`,
`e2e-macos`, `workflows` (keeping `changes` before `package` preserves the
existing `package-pdf.test.ts` slice from `package:` to `e2e:`).

Add `changes`:

```yaml
  changes:
    runs-on: ubuntu-latest
    timeout-minutes: 5
    outputs:
      docs_only: ${{ steps.filter.outputs.docs_only }}
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with:
          fetch-depth: 0
          persist-credentials: false
      - uses: actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce # v7.2.0
        with:
          node-version: 22
      - name: Classify changed paths
        id: filter
        env:
          EVENT_NAME: ${{ github.event_name }}
          PR_BASE_SHA: ${{ github.event.pull_request.base.sha }}
          PUSH_BEFORE_SHA: ${{ github.event.before }}
          HEAD_SHA: ${{ github.sha }}
        run: echo "docs_only=$(node scripts/change-scope.mjs)" >> "$GITHUB_OUTPUT"
```

Replace `e2e` with the three-project matrix (same timeout and artifact
retention; unique per-project artifact name; fail-fast off):

```yaml
  e2e:
    runs-on: ubuntu-latest
    timeout-minutes: 20
    needs: [check, changes]
    if: needs.changes.outputs.docs_only != 'true'
    strategy:
      fail-fast: false
      matrix:
        project: [chromium, firefox, webkit]
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with:
          persist-credentials: false
      - uses: actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce # v7.2.0
        with:
          node-version: 22
          cache: npm
      - run: npm ci
      - run: npx playwright install --with-deps ${{ matrix.project }}
      - run: npm run test:e2e -- --project=${{ matrix.project }}
      - uses: actions/upload-artifact@cf430e030ddbb5b0abf93d22962f4752f3646cd9 # v7.0.2
        if: always()
        with:
          name: playwright-visual-linux-${{ matrix.project }}
          path: test-results/
          retention-days: 14
```

Narrow `e2e-macos` (same runner, timeout, build/pack/install/help/report smoke
and artifact name; only the Playwright install and test command change, plus
the docs-only gate):

```yaml
  e2e-macos:
    runs-on: macos-latest
    timeout-minutes: 30
    needs: [check, changes]
    if: needs.changes.outputs.docs_only != 'true'
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with:
          persist-credentials: false
      - uses: actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce # v7.2.0
        with:
          node-version: 22
          cache: npm
      - run: npm ci
      - run: npx playwright install --with-deps webkit
      - run: npm run test:e2e -- --project=webkit
      - run: npm run build
      - run: npm pack --pack-destination /tmp
      - name: Install the freshly packed tarball # zizmor: ignore[adhoc-packages] -- the packed tarball is the smoke-test input
        run: npm install -g --prefix /tmp/global /tmp/tolkira-*.tgz
      - run: |
          /tmp/global/bin/tolkira --help | grep -q "Usage: tolkira"
      - run: node "$(npm root -g --prefix /tmp/global)/tolkira/dist/cli.js" test/fixtures/legacy/minimal.json --out /tmp/report.html --title "Package smoke test"
      - run: test -s /tmp/report.html && grep -q "Minimal feature" /tmp/report.html
      - uses: actions/upload-artifact@cf430e030ddbb5b0abf93d22962f4752f3646cd9 # v7.0.2
        if: always()
        with:
          name: playwright-visual-macos
          path: test-results/
          retention-days: 14
```

Job graph invariant: `hygiene`, `check-windows`, `workflows` have no `needs`;
`package` needs only `check`; `e2e` and `e2e-macos` need `[check, changes]` and
nothing needs them. A skipped browser job therefore cannot block or skip any
other job. `workflows` stays unchanged so actionlint 1.7.12 + zizmor 1.33.1
lint the edited workflow in CI.

`release.yml` is not edited. Its `gate-linux` and `gate-macos` keep
`npx playwright install --with-deps chromium firefox webkit` and the
unfiltered `npm run test:e2e`; `package` still needs both gates.

## File seams

| File | Change |
| --- | --- |
| `.github/workflows/ci.yml` | Add `changes`; gate and matrix `e2e`; gate and narrow `e2e-macos`; leave other jobs/triggers/pins unchanged. |
| `.github/workflows/release.yml` | No change (byte-identical). |
| `scripts/change-scope.mjs` | New small Node CLI + exported `isDocsOnly`; git diff env contract; fail-safe false. |
| `scripts/change-scope.d.mts` | New declaration for the exported predicate (strict TS test import). |
| `test/tooling/workflow-config.test.ts` | Add docs-only decision table tests, CLI temp-git integration tests, CI matrix/macOS/gating/trigger/needs-graph tests, and docs assertions inside existing `it` blocks only; no new `it` blocks (`governance-rules.test.ts` pins 26/13/14/19/17/8, 97 total). |
| `test/tooling/workflow-config-scanner-shapes.test.ts` | Keep canonical workflow scan clean; add a focused scanner fixture only if needed for matrix/needs-output `if` shapes inside existing `it` blocks only; no new `it` blocks (14-`it` pin stays; file stays <= 1,120 lines). |
| `test/tooling/workflow-config-scanner*.test.ts`, `workflow-config-attestation.test.ts`, `workflow-config-codeql.test.ts` | No assertion weakening; scanner suites stay green against the edited `ci.yml`. |
| `test/tooling/release-workflow.test.ts` | Strengthen both gate tests to assert all three engines installed and unfiltered `npm run test:e2e`, no `--project`/path filter; release workflow tests stay green. |
| `test/tooling/scorecard-workflow.test.ts` | No edit required; still scans `ci.yml` clean and stays <= 1,981 lines. |
| `test/tooling/tooling-config.test.ts` | No edit; stays <= 1,451 lines and keeps the inline suppression map unchanged. |
| `test/tooling/package-pdf.test.ts` | No edit; package/job slice still works with `changes` before `package`. |
| `test/tooling/governance-rules.test.ts` | Add AGENTS.md browser-gate guard assertions (parallel Linux matrix, WebKit-only macOS + smoke, docs-only skip, full release gate; old wording absent) that assert the gate shape without freezing collected totals or file counts. |
| `AGENTS.md` | Replace the browser gate bullet (currently "Linux and macOS run Chromium, Firefox and WebKit on every PR and push"). |
| `docs/ARCHITECTURE.md` | Update Toolchain/CI notes with the matrix, WebKit-only macOS, docs-only skip, release full gates, classifier script and test pins. |
| `docs/CI.md` | Add a short repository-CI note under `## GitHub Actions`; the `--ci` output contract itself is unchanged. |
| `docs/PDF.md` | Correct the browser-install sentence if it still implies full three-engine installs in a single CI job. |
| `docs/DROP-IN-VALIDATION.md` | Verify after merge; update the CI summary wording only if it becomes misleading; host rows stay local and unaffected. |

No changes to `src/`, `test/e2e/`, `playwright.config.ts`, `package.json`,
`package-lock.json`, `scripts/size-ratchet-allowlist.json`, `knip.json`,
fixtures, release workflow or version.

## Invariants and pins

- `playwright.config.ts` projects remain exactly `chromium`, `firefox`,
  `webkit`. The change-time measurement is 43 spec files / 870 collected runs =
  290 per project; record it as evidence and do not freeze these totals or file
  counts in maintained docs or guard tests because sibling 0.10.0 changes add
  e2e tests. No e2e test or fixture changes; `--list` per project is the
  evidence.
- The six pinned workflow test files keep their `it` block counts
  (26/13/14/19/17/8, 97 total; `governance-rules.test.ts` `WORKFLOW_TEST_SPLITS`)
  by adding new assertions inside existing `it` blocks. If a new `it` is
  unavoidable, update `WORKFLOW_TEST_SPLITS` and the total in
  `governance-rules.test.ts` and coordinate `container-install-smoke`; prefer
  keeping counts.
- `test/tooling/tooling-config.test.ts` stays at or below its 1,451-line pin
  with no new inline suppression; `test/tooling/scorecard-workflow.test.ts`
  stays at or below its 1,981-line pin. Do not grow either file.
- Action pins in `ci.yml` stay:
  `actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1`,
  `actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce # v7.2.0`,
  `actions/upload-artifact@cf430e030ddbb5b0abf93d22962f4752f3646cd9 # v7.0.2`.
- No new workflow file: `workflowSources()` expected list stays
  `ci.yml`, `codeql.yml`, `release.yml`, `scorecard.yml` (no test edits needed
  for the list).
- `release.yml` diff against `0883aae` stays empty.
- `test/tooling/tooling-config.test.ts` <= 1,451 physical lines
  (`countLines`), no new inline suppression; `test/tooling/scorecard-workflow.test.ts`
  <= 1,981 lines. Neither file is grown. Run `npm run hygiene` after
  formatting.
- `npm run check` stays on Node 22/24/26; `check-windows` stays on Node 22;
  no report/package bytes change; version stays `0.9.2`; no dependencies.
- New unit test files: none (tests extend existing workflow/governance suites);
  no e2e tests added/removed.
- The `workflows` job must stay green: actionlint 1.7.12 + zizmor 1.33.1 with
  no unreasoned suppression. New `changes` job has no secrets, no write
  permissions and no `${{ github.event... }}` interpolation in `run`.

## Hard parts and risks

- **Path-filter accuracy vs. fail-safe:** an unknown/empty/renamed diff must
  run browser jobs rather than skip them. The env-driven script, 40-hex SHA
  validation, `--no-renames`, empty-list check and `!= 'true'` job condition
  all bias toward running browsers. Tests cover the full decision table.
- **Skipped-job `needs` behavior:** browser jobs are leaves; a future job that
  needs `e2e` would be skipped with it. The policy test asserts no job needs
  `e2e` or `e2e-macos`; changing `package`'s `needs` is out of scope.
- **Artifact names change on Linux:** `playwright-visual-linux` becomes
  `playwright-visual-linux-chromium|firefox|webkit`. The repo's only reference
  is the `playwright-visual-*` glob in `docs/BACKLOG.md`, which still matches;
  no test or doc pins the old single name. If an external consumer relies on
  the old exact name, revisit; not a current contract.
- **Branch protection trigger:** docs-only PRs will not report `e2e`/`e2e-macos`
  checks. This is accepted because branch protection is off; if required
  checks are enabled later, revisit the predicate/gating and record the
  trigger in the change evidence/backlog.
- **New script surface:** `scripts/change-scope.mjs` is dev-only, uses only
  Node built-ins and git, and is not published. Keep it small and covered by
  unit/CLI tests; no fixture files are added.
- **Pinned files at their ceilings and counts:** `tooling-config.test.ts`
  (1,451) and `scorecard-workflow.test.ts` (1,981) are exactly at their
  `maxLines` pins; do not grow them. The six `workflow-config*.test.ts` files
  also have pinned `it` counts (26/13/14/19/17/8, 97 total), so put workflow
  assertions inside existing `it` blocks of `workflow-config.test.ts` (currently
  ~416 lines) and scanner assertions inside existing `it` blocks of
  `workflow-config-scanner-shapes.test.ts`; add the AGENTS guard to
  `governance-rules.test.ts`. If a new `it` is unavoidable, update
  `WORKFLOW_TEST_SPLITS`/total in `governance-rules.test.ts` and coordinate
  `container-install-smoke`.

## Docs wording

- `AGENTS.md` Browser gate:
  - Linux runs Chromium, Firefox and WebKit as three parallel Playwright
    project jobs on every push to `main` and pull request except docs-only
    changes; macOS runs WebKit only plus the build, `npm pack` and global
    tarball install smoke.
  - Docs-only changes (`**/*.md` or `openspec/**`) skip the browser jobs while
    `hygiene`, `check`, `check-windows`, `package` and `workflows` still run;
    `workflow_dispatch` always runs the browser jobs.
  - Release tags are not narrowed: `release.yml` `gate-linux` and `gate-macos`
    install all three engines and run full `npm run test:e2e`.
  - Keep the existing viewport and WebKit/Chromium/Firefox coverage bullets.
  - Do not freeze collected totals or spec-file counts in maintained text (290
    per project / 870 total / 43 files are change-time evidence only in
    `gate-evidence.md`); the guard test asserts the gate shape only.
- `docs/ARCHITECTURE.md` Toolchain: add the CI browser-gate bullet (matrix,
  WebKit-only macOS + smoke, docs-only diff check via `changes` /
  `scripts/change-scope.mjs`, full release gates) and update the workflow-test
  note (workflow-config tests pin the CI matrix/filter; release/scorecard pins
  unchanged).
- `docs/CI.md` `## GitHub Actions`: add one short repository-CI paragraph
  (Linux parallel per-project jobs, macOS WebKit-plus-package-smoke, docs-only
  skip with `check`/`hygiene` running, full release gates), explicitly separate
  from the `--ci` output contract.
- `docs/PDF.md` CI example: say browser jobs install per-engine/per-job rather
  than all browsers in one job; PDF install guidance unchanged.

## Test and pin impact

- `test/tooling/workflow-config.test.ts`: add `isDocsOnly` decision-table cases
  (`true` for Markdown anywhere and `openspec/**`; `false` for empty, code,
  scripts, non-md tests, package files, workflow files, mixed, non-md docs and
  root `openspec` file), temp-git CLI cases (push/PR docs-only true; code,
  mixed, empty commit, invalid/zero base, dispatch false; rename false), and
  ci.yml contract cases (triggers/no paths, `changes` job/env/output, matrix
  values/fail-fast/installs/runs/artifacts, WebKit-only macOS + smoke, needs
  graph, pins, docs text) inside existing `it` blocks only; no new `it` blocks
  (keep its 26-`it` pin). Stays below the 800-line soft limit.
- `test/tooling/workflow-config-scanner-shapes.test.ts` (891 lines): add at
  most a small fixture case inside an existing `it` block if needed; no new
  `it` blocks (keep its 14-`it` pin). Canonical workflow scan already validates
  the edited `ci.yml`.
- `test/tooling/release-workflow.test.ts` (788 lines): add assertions in the
  existing Linux/macOS gate tests for all three engines and unfiltered
  `npm run test:e2e`; keep under the 800 soft advisory where practical.
- `test/tooling/governance-rules.test.ts` (599 lines): add the AGENTS browser
  gate guard assertions (gate shape only, no frozen totals/file counts). The
  six pinned workflow test files keep 26/13/14/19/17/8 `it` blocks (97 total);
  if a new `it` is unavoidable, update `WORKFLOW_TEST_SPLITS`/total and
  coordinate `container-install-smoke`.
- Unchanged suites that must stay green against the edited workflow:
  `workflow-config-scanner*.test.ts` (scanner returns zero violations for all
  four workflows), `workflow-config-attestation.test.ts`,
  `workflow-config-codeql.test.ts`, `scorecard-workflow.test.ts`,
  `tooling-config.test.ts`, `package-pdf.test.ts`,
  `test/docs/gate-docs.test.ts`.
- No new fixture files, no e2e test edits, no assertion removals or matcher
  weakenings.

## Acceptance mapping (issue #46)

1. Linux 3-project parallel matrix preserving the measured change-time
   collection (290/290/290; 870 total; 43 files) without freezing totals in
   maintained docs/guards: `Split the Linux browser gate into per-engine
   parallel jobs` + workflow policy tests + local `--list` evidence + real
   Actions run.
2. macOS WebKit-only (full collected WebKit set; 290 at change time) +
   build/pack/install smoke + WebKit-only install: `Narrow the macOS CI browser
   job to WebKit with package smoke` + tests + Actions run.
3. Docs-only push/PR skips browser jobs cleanly, `check` + `hygiene` green, no
   skipped-job deadlock; code/config pushes always run browsers:
   `Skip browser jobs only for docs-only changes` + classifier/workflow tests
   + real Actions docs-only and code runs.
4. Release gates unchanged full matrix: `Keep the release gates at the full
   browser matrix` + `release-workflow.test.ts` + empty `release.yml` diff.
5. Workflow policy/tooling pins and docs accurate: `Pin the CI browser gate
   and docs in workflow policy tests` + governance/doc guard tests + 1,451 /
   1,981 line checks + unchanged six workflow `it` counts (26/13/14/19/17/8,
   97 total) + gate-shape guard without frozen run totals.
