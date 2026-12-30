# Gate Evidence — `ci-browser-matrix`

Change: `ci-browser-matrix` (GitHub issue #46).
Base commit: `0883aaec8354f7b88e4089ed6c77cb5b4e991318` (`main`).

## 1. Pre-change baseline (tasks 1.1 and 1.3)

### Issue and starting state

- `gh issue view 46 --repo Silasoa/tolkira --json state,labels,title`:
  state `OPEN`; labels `accepted`, `area:build-release`, `priority:p2`;
  title `ci: run Linux browser projects in parallel and narrow macOS CI to
  WebKit`.
- Starting commit: `0883aaec8354f7b88e4089ed6c77cb5b4e991318`, branch `main`.
- `git diff 0883aae -- src test/e2e playwright.config.ts package.json package-lock.json .github/workflows/release.yml scripts/`:
  empty (0 lines).
- `git diff 0883aae -- .github/workflows/release.yml`: empty (0 lines).
- Working tree at start: only untracked `openspec/changes/*/` contract
  directories; no tracked modifications.

### Change-time Playwright collection

`npx playwright test --list --project=<project>` on the pre-change tree:

| Project | Tests | Spec files |
| --- | --- | --- |
| chromium | 290 | 43 |
| firefox | 290 | 43 |
| webkit | 290 | 43 |
| **Total** | **870** | **43 per project** |

Recorded as change-time evidence only; not frozen in maintained docs or
guard tests.

### Current `.github/workflows/ci.yml` shape

- Triggers: `push` on `branches: [main]`, `pull_request`,
  `workflow_dispatch`; no `paths`/`paths-ignore`.
- Permissions: `contents: read`; concurrency `ci-${{ github.ref }}` with
  `cancel-in-progress: true`.
- Jobs: `hygiene`, `check` (Node matrix 22/24/26, `fail-fast: false`),
  `check-windows`, `package` (`needs: check`), `e2e` (`needs: check`,
  `ubuntu-latest`, installs `chromium firefox webkit`, runs
  `npm run test:e2e`, uploads `playwright-visual-linux`),
  `e2e-macos` (`needs: check`, `macos-latest`, installs
  `chromium firefox webkit`, runs `npm run test:e2e` plus build/pack/install
  smoke, uploads `playwright-visual-macos`), `workflows` (actionlint 1.7.12 +
  zizmor 1.33.1).
- `hygiene`, `check-windows` and `workflows` have no `needs`.
- `.github/workflows/release.yml`: `gate-linux` and `gate-macos` both install
  `chromium firefox webkit` and run unfiltered `npm run test:e2e`; `package`
  needs `[gate-linux, gate-macos]`; `attest` needs `package`; `publish` needs
  `[package, attest]`.

### Pinned action SHAs

`ci.yml`:

- `actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1`
- `actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce # v7.2.0`
- `actions/upload-artifact@cf430e030ddbb5b0abf93d22962f4752f3646cd9 # v7.0.2`

`release.yml` (additional):

- `actions/download-artifact@9000827ccba6bdab643e8b6fd33ac0654aef8333 # v8.0.2`
- `actions/attest@1e69f48acb82d1966a394da916b4c1698aa569d6 # v4.2.2`

### Test pins at baseline

- Six workflow test `it(` counts (via `rg -c "^\s*it\("` and
  `governance-rules.test.ts` `WORKFLOW_TEST_SPLITS`): 26 / 13 / 14 / 19 / 17 /
  8 = 97 total.
- `test/tooling/tooling-config.test.ts`: 1,451 lines (`maxLines` pin 1,451).
- `test/tooling/scorecard-workflow.test.ts`: 1,981 lines (`maxLines` pin
  1,981).
- `test/tooling/workflow-config.test.ts`: 416 lines (soft 800 / hard 1200).
- `test/tooling/release-workflow.test.ts`: 788 lines (soft 800 / hard 1200).
- `test/tooling/workflow-config-scanner-shapes.test.ts`: 891 lines.

### OpenSpec validation

- `openspec validate ci-browser-matrix --strict`: exit 0,
  `Change 'ci-browser-matrix' is valid`, zero warnings.
- `openspec validate --specs`: exit 0, `10 passed, 0 failed (10 items)`;
  only pre-existing long-requirement warnings in other specs, none in
  `ci-browser-matrix`'s deltas.

### Local baseline gate

| Command | Result | Details | Duration |
| --- | --- | --- | --- |
| `npm run hygiene` | PASS (exit 0) | 1,254 tracked files, 1,027 commits; ratchet ok: 359 files checked, 14 allowlisted, 50 over soft | 0.8 s |
| `npm run check` | PASS (exit 0) | i18n check 1 file / 24 tests passed; coverage run 209 files passed, 4,370 passed, 64 skipped (4,434 total); coverage statements 96.47%, branches 92.24%, functions 97.32%, lines 97.51% | 87.4 s |

### Reference CI run for wall-time comparison

GitHub Actions run `51819096609` (issue #46 baseline on the pre-change
workflow):

- `e2e` (ubuntu-latest, all three engines): 19m50s
- `e2e-macos` (macos-latest, all three engines + package smoke): 13m43s

Later real Actions evidence (task 5.3) compares per-job statuses and wall
times against this run.

## 2. Slice 1 — task 2.1 RED evidence

Command: `npx vitest run test/tooling/workflow-config.test.ts`.

Result: FAIL (exit 1, 208 ms) as expected — `scripts/change-scope.mjs` does not
exist yet:

```
FAIL  test/tooling/workflow-config.test.ts [ test/tooling/workflow-config.test.ts ]
Error: Cannot find module '../../scripts/change-scope.mjs' imported from
test/tooling/workflow-config.test.ts
 ❯ test/tooling/workflow-config.test.ts:14:1
 Test Files  1 failed (1)
      Tests  no tests
```

Test additions (inside the existing `it` block for the workflow contract in
`test/tooling/workflow-config.test.ts`; no new `it` blocks):

- `isDocsOnly` decision table: true for `README.md`, `docs/guide.md`,
  `openspec/specs/x/spec.md`, `openspec/changes/c/tasks.md`,
  `openspec/changes/c/.openspec.yaml`, `openspec/.gitkeep` and a docs-only
  list; false for empty, `src/a.ts`, `scripts/a.mjs`,
  `test/tooling/a.test.ts`, `package.json`, `.github/workflows/ci.yml`,
  `docs/image.png`, root `openspec`, and a mixed Markdown + code list.
- Temp-git CLI integration via `spawnSync` with env-only inputs in a
  `mkdtempSync` repository (local git config, removed in `finally`):
  push docs-only -> true; pull_request docs-only -> true; push code commit,
  pull_request mixed docs+code, empty commit, zero SHA, non-40-hex base,
  missing base, unknown 40-hex commit, invalid head SHA, `workflow_dispatch`,
  unknown event and code-to-Markdown rename (`--no-renames`) -> false; every
  invocation must exit 0 with exactly one `true`/`false` line.

Pins after edit:

- `it(` count in `test/tooling/workflow-config.test.ts`: 26 (unchanged;
  `governance-rules.test.ts` `WORKFLOW_TEST_SPLITS` still 26/13/14/19/17/8,
  97 total).
- File length: 687 lines (under 800 soft / 1200 hard; formatted with oxfmt).

## 3. Slice 1 — tasks 2.2 and 2.3 GREEN evidence

Implementer added only `scripts/change-scope.mjs` (Node built-ins
`node:child_process` and `node:url`; exported `isDocsOnly(paths)` plus
env-driven fail-safe CLI) and `scripts/change-scope.d.mts` (strict
TypeScript/NodeNext declaration for the exported predicate). No npm script,
dependency, package `files` change or fixture was added; the Red test file
`test/tooling/workflow-config.test.ts` was not edited by the Implementer.

### Targeted tests and static checks

| Command | Result | Details |
| --- | --- | --- |
| `npx vitest run test/tooling/workflow-config.test.ts` | PASS (exit 0) | 1 file passed; 26 tests passed (26/26); 3.62 s |
| `npm run typecheck` | PASS (exit 0) | `tsc --noEmit` and `tsc --noEmit -p tsconfig.client.json` clean |
| `npm run lint` | PASS (exit 0) | `oxlint --type-aware --max-warnings=0 .` clean |
| `npx knip` | PASS (exit 0) | no unused files/exports/dependencies; only the two pre-existing config hints (`publint`, `src/compat` pattern) |
| `npm run hygiene` | PASS (exit 0) | 1,264 tracked files (staged new files counted), 1,027 commits; ratchet ok: 359 files checked, 14 allowlisted, 50 over soft |
| `npx oxfmt --check` on changed files | PASS (exit 0) | classifier, declaration and Red test file formatted |

Test count delta for `test/tooling/workflow-config.test.ts`: **0** (26 tests
before and after; Red and Implementer added assertions inside the existing
workflow-contract `it` block only). Pinned `it(` counts unchanged:
26 / 13 / 14 / 19 / 17 / 8 = 97 total; file length 687 lines.

### Task 2.3 publication and workspace verification

- `npm pack --dry-run --json --ignore-scripts`: 105 packed entries; no `.map`
  entry; no `scripts/` entry. Sorted entry set is exactly equal to the 105
  entries in `test/fixtures/build/parity.json` `tarballEntries`.
- `git diff --check`: clean (exit 0).
- Changed files (`scripts/change-scope.mjs`, `scripts/change-scope.d.mts`,
  `test/tooling/workflow-config.test.ts`): no model-name tokens found.
- No further code changes after task 2.2.

## 4. Slice 2 — task 3.1 RED evidence

Command: `npx vitest run test/tooling/workflow-config.test.ts test/tooling/release-workflow.test.ts`.

Result: FAIL (exit 1, 3.18 s) as expected — current `.github/workflows/ci.yml`
still has the pre-change `e2e`/`e2e-macos` jobs and no `changes` job:

```
FAIL test/tooling/workflow-config.test.ts > workflow contract across all workflow files >
  scans every YAML workflow under .github/workflows
AssertionError: expected '' to match /^ {4}timeout-minutes:[ \t]*[1-9]\d*…/m
  at expectCiBrowserMatrixContract test/tooling/workflow-config.test.ts:350:19
 Test Files  1 failed | 1 passed (2)
      Tests  1 failed | 53 passed (54)
```

`test/tooling/release-workflow.test.ts` passed 28/28 with the new gate
assertions (gate-linux and gate-macos must install all three engines and run
the unfiltered `npm run test:e2e`; current release.yml already satisfies it).

Test additions:

- `test/tooling/workflow-config.test.ts` (inside the existing workflow-contract
  `it` block; no new `it` blocks, helper called there):
  - `on` still has `push` with `branches: [main]`, `pull_request`,
    `workflow_dispatch`, and no `paths`/`paths-ignore`;
  - `changes` job has `timeout-minutes`, `outputs` with `docs_only` from
    `steps.filter.outputs.docs_only`, step `id: filter`, `$GITHUB_OUTPUT`,
    `node scripts/change-scope.mjs`, checkout `fetch-depth: 0` and
    `persist-credentials: false`, and env names `EVENT_NAME`, `PR_BASE_SHA`,
    `PUSH_BEFORE_SHA`, `HEAD_SHA`;
  - `e2e` has `needs: [check, changes]`,
    `if: needs.changes.outputs.docs_only != 'true'`, matrix projects exactly
    `chromium`, `firefox`, `webkit`, `fail-fast: false`, only
    `npx playwright install --with-deps ${{ matrix.project }}`, only
    `npm run test:e2e -- --project=${{ matrix.project }}`, and one
    `actions/upload-artifact` step named
    `playwright-visual-linux-${{ matrix.project }}` with `if: always()`,
    `path: test-results/` and `retention-days: 14`;
  - `e2e-macos` has `needs: [check, changes]`, the same fail-safe `if`, only
    `npx playwright install --with-deps webkit`, only
    `npm run test:e2e -- --project=webkit`, no `chromium`/`firefox`, keeps
    `npm run build`, `npm pack --pack-destination /tmp`, global tarball install,
    `Usage: tolkira` help check, `Package smoke test` / `Minimal feature` report
    smoke and the `playwright-visual-macos` upload with `if: always()`,
    `test-results/` and 14-day retention;
  - every job-level `needs` excludes `e2e`/`e2e-macos`; `package` needs only
    `check`; `hygiene`, `check-windows` and `workflows` have no `needs`;
  - existing pins for checkout v7.0.1, setup-node v7.2.0 and upload-artifact
    v7.0.2 stay exact with no other action used; `workflows` still runs
    actionlint 1.7.12 and zizmor 1.33.1.
- `test/tooling/release-workflow.test.ts` (inside both existing gate `it`
  blocks): each gate's browser commands are exactly
  `npx playwright install --with-deps chromium firefox webkit` and
  `npm run test:e2e` (no `--project`, path filter, extra browser command or
  bypass; existing `continue-on-error` / `|| true` checks stay).

Pins after edit:

- `it(` counts: `workflow-config.test.ts` 26; six pinned workflow test files
  26/13/14/19/17/8 = 97 total; `release-workflow.test.ts` 28 unchanged.
- File lengths: `workflow-config.test.ts` 797 lines (soft 800 / hard 1200);
  `release-workflow.test.ts` 800 lines (soft 800 / hard 1200).
- `npx oxfmt --check` on both changed test files: PASS.

## 5. Slice 2 — task 3.2 GREEN and task 3.3 static check

Task 3.2 edited only `.github/workflows/ci.yml` (no test/helper edits were
needed; the Red assertions passed as written):

- Added `changes` job before `package` (ubuntu-latest, timeout 5, output
  `docs_only` from `steps.filter.outputs.docs_only`, checkout `fetch-depth: 0`
  and `persist-credentials: false`, setup-node 22, env-driven
  `node scripts/change-scope.mjs` writing `$GITHUB_OUTPUT`).
- Replaced `e2e` with the three-project matrix (`chromium`, `firefox`,
  `webkit`), `needs: [check, changes]`,
  `if: needs.changes.outputs.docs_only != 'true'`, `fail-fast: false`, only
  `npx playwright install --with-deps ${{ matrix.project }}` and
  `npm run test:e2e -- --project=${{ matrix.project }}`, artifact
  `playwright-visual-linux-${{ matrix.project }}` with `if: always()`,
  `test-results/` and 14-day retention.
- Narrowed `e2e-macos` to `needs: [check, changes]`, the same fail-safe `if`,
  `npx playwright install --with-deps webkit` and
  `npm run test:e2e -- --project=webkit`, retaining the build, `npm pack`,
  global tarball install, `--help` check, minimal-fixture report smoke and
  `playwright-visual-macos` artifact.
- Left `on`, permissions, concurrency, `hygiene`, `check` (Node 22/24/26),
  `check-windows`, `package` (`needs: check`), `workflows` and all action pins
  unchanged; job order is `hygiene`, `check`, `check-windows`, `changes`,
  `package`, `e2e`, `e2e-macos`, `workflows`.

### Targeted suite (task 3.2)

Command:

```
npx vitest run test/tooling/workflow-config.test.ts \
  test/tooling/workflow-config-scanner.test.ts \
  test/tooling/workflow-config-scanner-shapes.test.ts \
  test/tooling/workflow-config-scanner-secrets.test.ts \
  test/tooling/workflow-config-attestation.test.ts \
  test/tooling/workflow-config-codeql.test.ts \
  test/tooling/release-workflow.test.ts \
  test/tooling/scorecard-workflow.test.ts \
  test/tooling/package-pdf.test.ts
```

Result: PASS (exit 0) — 9 test files passed, 157 tests passed (157/157),
3.24 s. Canonical workflow scan reports zero violations for all four workflow
files (`ci.yml`, `codeql.yml`, `release.yml`, `scorecard.yml`).

Additional checks:

- Classifier decision table dry-run in a temp git repo with the workflow env
  contract: 13/13 cases PASS (exit 0; one `true`/`false` line): push and
  pull_request docs-only -> `true`; push code, pull_request mixed, push
  config/workflow files, empty diff, zero SHA, missing/invalid/unknown base,
  invalid head, `workflow_dispatch` and code-to-Markdown rename -> `false`.
- `npm run typecheck`: PASS (exit 0).
- `npm run lint`: PASS (exit 0).
- `npx oxfmt --check test/tooling/workflow-config.test.ts
  test/tooling/release-workflow.test.ts`: PASS.
- `git diff --check`: clean (exit 0).
- `git diff 0883aae -- .github/workflows/release.yml`: empty (0 lines).
- Pinned workflow `it(` counts unchanged: 26 / 13 / 14 / 19 / 17 / 8 = 97
  total; `release-workflow.test.ts` stays at 28.

### Task 3.3 static security and workflow check

Static inspection of `.github/workflows/ci.yml`:

- No `secrets.` references and no `NPM_TOKEN`.
- No `pull_request_target`.
- Top-level permissions remain exactly `contents: read`; no job has a
  permissions block; no `id-token: write` / `attestations` / write permission.
- `${{ github.event... }}` appears only as `env:` values of the `changes`
  classifier step (`github.event_name`, `github.event.pull_request.base.sha`,
  `github.event.before`), never inside a `run:` command.
- `run:` expressions are only the designed `matrix.project` fields in the
  `e2e` install and test commands (`npx playwright install --with-deps
  ${{ matrix.project }}`, `npm run test:e2e -- --project=${{ matrix.project }}`);
  `steps.filter.outputs.docs_only` is used in `changes.outputs` only.
- Workflow directory still contains exactly four files (`ci.yml`, `codeql.yml`,
  `release.yml`, `scorecard.yml`); unique action set is still the three pinned
  actions (checkout v7.0.1, setup-node v7.2.0, upload-artifact v7.0.2);
  `release.yml` has no diff from `0883aae`.
- Local YAML/shell sanity: `yaml` parse clean; all 37 `run:` steps in
  `ci.yml` pass `bash -n` after substituting GitHub `${{ ... }}` expressions
  with placeholders (`0` failures).
- Local `actionlint` is not installed (`Get-Command actionlint` absent;
  `npx --no-install actionlint` has no local executable); the CI `workflows`
  job runs actionlint 1.7.12 + zizmor 1.33.1. At the time of this static check
  the result was pending the coordinator's real Actions run and task 3.3
  remained open; the later run (section 9) passed and closed task 3.3.

## 6. Slice 3 — task 4.1 RED evidence

Command: `npx vitest run test/tooling/governance-rules.test.ts test/tooling/workflow-config.test.ts test/docs/gate-docs.test.ts`.

Result: FAIL (exit 1, 3.95 s) as expected — maintained docs still carry
pre-change wording/missing notes:

```
FAIL test/tooling/governance-rules.test.ts > AGENTS.md browser gate contract >
  states the browser gate shape without freezing collected totals
AssertionError: expected gate section not to match
  /Linux and macOS run Chromium, Firefox and WebKit on every PR and push/i
FAIL test/tooling/workflow-config.test.ts > workflow contract across all workflow files >
  scans every YAML workflow under .github/workflows
AssertionError: expected Toolchain section to match
  /Linux[^.]{0,240}(?:matrix|parallel)/i
 Test Files  2 failed | 1 passed (3)
      Tests  2 failed | 68 passed (70)
```

- `test/tooling/governance-rules.test.ts`: 38 tests, 1 failed (new AGENTS
  browser-gate guard); remaining 37 pass.
- `test/tooling/workflow-config.test.ts`: 26 tests, 1 failed (existing
  workflow-contract host block now also runs CI contract + doc guards);
  remaining 25 pass.
- `test/docs/gate-docs.test.ts`: PASS (6/6); the `--ci` output contract text
  remains intact.

Test additions:

- `test/tooling/governance-rules.test.ts`: new
  `describe('AGENTS.md browser gate contract')` with one guard test (not a
  pinned workflow file) asserting the `Gate before merge` section:
  old "Linux and macOS run Chromium, Firefox and WebKit on every PR and push"
  wording absent; Linux runs Chromium/Firefox/WebKit as three parallel project
  jobs; macOS WebKit-only plus build, `npm pack` and tarball install smoke;
  docs-only changes (`**/*.md`, `openspec/**`) skip browser jobs while
  `hygiene` and `check` still run; `workflow_dispatch` runs the browser jobs;
  release tags full gates (`gate-linux`, `gate-macos`, all three engines,
  `npm run test:e2e`); existing viewport and WebKit/Chromium/Firefox coverage
  bullets stay. No collected totals or spec-file counts (290/870/43) appear in
  guard assertions or maintained AGENTS text; those stay change-time evidence
  in this file.
- `test/tooling/workflow-config.test.ts` (inside the existing workflow-contract
  `it` block only; no new `it` blocks): `docs/ARCHITECTURE.md` Toolchain section
  describes the Linux matrix with Chromium/Firefox/WebKit, WebKit-only macOS
  with smoke, `changes` + `scripts/change-scope.mjs`, docs-only skip and full
  release gates; `docs/CI.md` `## GitHub Actions` section carries the
  repository-CI note (Linux parallel/matrix, macOS WebKit + smoke/pack,
  docs-only skip, `hygiene` and `check`, full release gates) while existing
  `--ci` output text anchors (`GitHub only reads workflow commands`,
  `scenarios with results:`) stay intact.

Pins after edit:

- `it(` counts: `workflow-config.test.ts` 26; six pinned workflow test files
  26/13/14/19/17/8 = 97 total. `governance-rules.test.ts` 30 (was 29; not in
  `WORKFLOW_TEST_SPLITS`, new browser-gate guard test only).
- File lengths: `workflow-config.test.ts` 799 lines (soft 800 / hard 1200);
  `governance-rules.test.ts` 638 lines (soft 800 / hard 1200).
- `npx oxfmt` formatted both changed test files.

## 7. Slice 3 — task 4.2 GREEN evidence

Task 4.2 edited documentation only; the Implementer did not change the Red test
files (`test/tooling/governance-rules.test.ts`,
`test/tooling/workflow-config.test.ts`) — both passed as written, keeping the
Red worker's slice-2 assertion compactions intact.

Edits:

- `AGENTS.md` Browser gate paragraph: removed the old "Linux and macOS run
  Chromium, Firefox and WebKit on every PR and push" bullet; added gate-shape
  bullets (Linux Chromium/Firefox/WebKit as three parallel Playwright project
  jobs and macOS WebKit-only plus build/`npm pack`/global tarball install
  smoke; docs-only changes `**/*.md` or `openspec/**` skip browser jobs while
  `hygiene`/`check`/other jobs still run; `workflow_dispatch` always runs
  browsers; release tags not narrowed so `gate-linux`/`gate-macos` install all
  three engines and run full `npm run test:e2e`). Existing viewport and
  WebKit/Chromium/Firefox coverage bullets retained; no collected totals or
  spec-file counts frozen.
- `docs/ARCHITECTURE.md` Toolchain: added the CI browser-gate bullet (Linux
  three-project parallel matrix with `chromium`/`firefox`/`webkit`, WebKit-only
  macOS + smoke, `changes` job + `scripts/change-scope.mjs` docs-only skip with
  fail-safe default, full release gates on `gate-linux`/`gate-macos`); updated
  the workflow-test note to include the CI matrix/docs-only/release pins while
  keeping the release/scorecard pin statement.
- `docs/CI.md` `## GitHub Actions`: added the repository-CI paragraph (Linux
  parallel per-project matrix, macOS WebKit + `e2e-macos` smoke/pack, docs-only
  skip via `changes`/`scripts/change-scope.mjs` with `hygiene`/`check` still
  running, `workflow_dispatch` running browsers, full release gates) explicitly
  separate from the `--ci` output contract; existing GitHub annotations text
  stays intact.
- `docs/PDF.md`: corrected the browser-install sentence that implied a single
  CI job installing all browsers; it now states per-job engine installs (each
  Linux matrix project installs only its own engine; macOS installs WebKit
  only). PDF install guidance is unchanged.

### Doc/governance tests

Command:

```
npx vitest run test/docs test/tooling/governance-rules.test.ts \
  test/tooling/workflow-config.test.ts test/tooling/release-workflow.test.ts
```

Result: PASS (exit 0) — 18 test files passed, 179 tests passed (179/179),
3.93 s. Includes `test/docs/gate-docs.test.ts` (6/6) with the `--ci` output
contract anchors intact.

Pins and checks:

- Six workflow test `it(` counts unchanged: 26 / 13 / 14 / 19 / 17 / 8 = 97
  total; `workflow-config.test.ts` 799 lines.
- `test/tooling/tooling-config.test.ts`: 1,451 lines (unchanged; no new inline
  suppression); `test/tooling/scorecard-workflow.test.ts`: 1,981 lines
  (unchanged).
- `npx oxfmt --check` on changed files: PASS (the two edited TS test files
  checked; Markdown is ignored by the repo `*.md` format pattern).
- `git diff --check`: clean (exit 0).
- `npm run hygiene`: PASS (exit 0) — 1,264 tracked files, 1,029 commits;
  ratchet ok: 359 files checked, 14 allowlisted, 50 over soft.

### PDF and DROP-IN-VALIDATION decisions

- `docs/PDF.md` was updated as described above because the old sentence "The CI
  e2e job still installs the full browsers for its tests." implied one job
  installing all engines.
- `docs/DROP-IN-VALIDATION.md` CI summary wording was reviewed (lines 20-23:
  "Linux runs the browser gate and package smoke; macOS runs the browser and
  package checks"). It remains accurate at summary level, does not imply the
  old all-engine single job or docs-only filtering, and the host rows stay local
  and unaffected; no update needed now (re-verify after merge per the design).

## 8. Local gate, e2e and smoke evidence (tasks 5.1 and 5.2)

Lint-fix prerequisite commit `2202b54`: in
`test/tooling/workflow-config.test.ts` the Red-worker helper line
`.replaceAll(/\r\n/g, '\n')` became `.replaceAll('\r\n', '\n')` (equivalence
preserving, no assertion change) to satisfy
`unicorn(prefer-string-replace-all)`. `npx vitest run
test/tooling/workflow-config.test.ts` passed 26/26 (3.79 s) and `npm run lint`
passed (exit 0).

### Task 5.1 — full local gate

Host: Windows 11 Pro (Microsoft Windows NT 10.0.26300.0), Node v26.15.1,
npm 12.2.3.

| Command | Result | Details |
| --- | --- | --- |
| `npm run hygiene` | PASS (exit 0) | 1,264 tracked files, 1,031 commits (HEAD `2202b54`); ratchet ok: 359 files checked, 14 allowlisted, 50 over soft |
| `npm run check` | PASS (exit 0, 94.1 s total) | i18n check 1 file / 24 tests passed; assets `catalogs.ts` 231 keys / 2 locales, `styles.ts` 46074 + 1350 B, `client-bundle.ts` 17492 B (budget 17500); typecheck, lint, knip (2 pre-existing config hints only), format:check (407 files), build OK; coverage run 209 files passed, **4,371 passed / 64 skipped (4,435 total)**, 83.80 s test duration; coverage statements 96.47%, branches 92.24%, functions 97.32%, lines 97.51% |
| Targeted workflow/doc suites | PASS (exit 0, 6.16 s) | 12 files, 245/245 tests passed: `workflow-config*.test.ts` (6 files), `release-workflow.test.ts`, `scorecard-workflow.test.ts`, `tooling-config.test.ts`, `governance-rules.test.ts`, `package-pdf.test.ts`, `test/docs/gate-docs.test.ts` |

Unit test count delta vs the task 1.3 baseline (`209 files, 4,370 passed, 64
skipped, 4,434 total`): **+1 passed / +1 total** (4,371 passed, 64 skipped,
4,435 total), from the new `AGENTS.md browser gate contract` test in
`governance-rules.test.ts`; pinned workflow test `it` counts stay
26/13/14/19/17/8 = 97 and coverage percentages are unchanged.

### Task 5.2 — Playwright collection and per-project e2e

Host/tooling: Windows 11 Pro (NT 10.0.26300.0), Node v26.15.1, Playwright
1.66.1; Playwright used 6 workers per project (default list reporter).

Collection (`npx playwright test --list --project=<project>`):

| Project | Tests | Spec files |
| --- | --- | --- |
| chromium | 290 | 43 |
| firefox | 290 | 43 |
| webkit | 290 | 43 |
| **Total** | **870** | **43 per project** |

Per-project runs (`npm run test:e2e -- --project=<project>`):

| Project | Wall clock | Playwright summary | Passed | Skipped | Failed | Workers |
| --- | --- | --- | --- | --- | --- | --- |
| chromium | 59.1 s | `290 passed (52.8s)` | 290 | 0 | 0 | 6 |
| firefox | 143.1 s | `280 passed (2.4m)` + `10 skipped` | 280 | 10 | 0 | 6 |
| webkit | 94.7 s | `280 passed (1.5m)` + `10 skipped` | 280 | 10 | 0 | 6 |
| **Total** | — | — | **850** | **20** | **0** | — |

All three projects exited 0; 870 collected runs remain covered (850 passed +
20 conditional skips, no failures, no missing tests).

### macOS package-smoke mirror (local temp directories)

Ran from the repository root in a `mkdtemp`-style temp directory, then removed
the temp tree:

- `npm run build`: OK.
- `npm pack --pack-destination <temp>`: produced `tolkira-0.9.2.tgz`
  (411,320 B).
- `npm install -g --prefix <temp>\global <tarball>`: OK; `tolkira.cmd --help`
  output contains `Usage: tolkira`.
- Minimal fixture report:
  `node <prefix>\node_modules\tolkira\dist\cli.js
  test/fixtures/legacy/minimal.json --out <temp>\report.html --title
  "Package smoke test"` exited 0; report is 74,768 B and contains
  `Minimal feature`.
- Total smoke wall clock 27.2 s; temp directory cleaned. Playwright
  `test-results/` output from the e2e runs was removed; `git status --short`
  shows only the expected untracked `openspec/changes/*/` directories and no
  tracked modifications. `git diff 0883aae -- .github/workflows/release.yml`
  is empty (0 lines).

## 9. Real GitHub Actions evidence — code/config push run (tasks 3.3 and 5.3)

Run: CI run `52831841290` (run number 733, attempt 1), URL
`https://github.com/Silasoa/tolkira/actions/runs/52831841290`, event `push` to
`main`, head `bd435922044b4cab06bdb2da4f60093871dcd6c8`, conclusion `success`,
started 2026-12-30T20:17:08Z, completed 2026-12-30T20:25:01Z (wall **7m53s**).

### `changes` classifier job

- Job `changes` (id `163543267057`): completed/success, started 20:17:17Z,
  completed 20:17:25Z (**8 s**).
- Step log shows env `EVENT_NAME: push`, `PR_BASE_SHA:` empty,
  `PUSH_BEFORE_SHA: 0883aaec8354f7b88e4089ed6c77cb5b4e991318`,
  `HEAD_SHA: bd435922044b4cab06bdb2da4f60093871dcd6c8`, ran
  `node scripts/change-scope.mjs`, and logged `Set output 'docs_only'` (the
  command redirects the value to `$GITHUB_OUTPUT`, so the value is not echoed
  in the log).
- `docs_only` value: **`false`** — rerunning the classifier locally with the
  exact env contract and commit range prints `false` (the pushed range
  `0883aae..bd43592` mixes workflow, script, test, doc and `openspec/` changes,
  18 files), and all browser jobs executed rather than being skipped.

### Per-job results and wall times

| Job | Job ID | Result | Start → end (UTC, 2026-12-30) | Wall |
| --- | --- | --- | --- | --- |
| `hygiene` | 163543267066 | success | 20:17:15 → 20:17:20 | 5 s |
| `check (22)` | 163543267081 | success | 20:17:17 → 20:19:56 | 2m39s |
| `check (24)` | 163543266982 | success | 20:17:15 → 20:19:24 | 2m09s |
| `check (26)` | 163543267136 | success | 20:17:16 → 20:19:24 | 2m08s |
| `check-windows` | 163543266914 | success | 20:17:12 → 20:19:44 | 2m32s |
| `changes` | 163543267057 | success | 20:17:17 → 20:17:25 | 8 s |
| `package` | 163544838248 | success | 20:20:03 → 20:20:26 | 23 s |
| `workflows` | 163543267152 | success | 20:17:17 → 20:17:27 | 10 s |
| `e2e (chromium)` | 163544838302 | success | 20:20:02 → 20:21:14 | 1m12s |
| `e2e (firefox)` | 163544838457 | success | 20:20:02 → 20:22:40 | 2m38s |
| `e2e (webkit)` | 163544838226 | success | 20:20:04 → 20:23:39 | 3m35s |
| `e2e-macos` | 163544838173 | success | 20:20:00 → 20:25:01 | 5m01s |

The three Linux e2e jobs ran in parallel (20:20:02–20:23:39 span ≈ 3m37s).
Comparison against reference run `51819096609` (pre-change: `e2e` 19m50s on
one Linux job, `e2e-macos` 13m43s): Linux browser wall time dropped from 19m50s
to a longest matrix job of 3m35s; macOS dropped from 13m43s to 5m01s.

### Linux browser matrix execution

- `e2e (chromium)`: log `Running 290 tests using 2 workers`,
  `290 passed (46.8s)`; installed only
  `npx playwright install --with-deps chromium` and ran
  `npm run test:e2e -- --project=chromium`; artifact
  `playwright-visual-linux-chromium` uploaded.
- `e2e (firefox)`: log `Running 290 tests using 2 workers`, `10 skipped`,
  `280 passed (2.2m)`; installed only `firefox` and ran
  `--project=firefox`; artifact `playwright-visual-linux-firefox` uploaded.
- `e2e (webkit)`: log `Running 290 tests using 2 workers`, `10 skipped`,
  `280 passed (2.7m)`; installed only `webkit` and ran `--project=webkit`;
  artifact `playwright-visual-linux-webkit` uploaded.
- Run artifacts API lists exactly `playwright-visual-linux-chromium`,
  `playwright-visual-linux-firefox`, `playwright-visual-linux-webkit` and
  `playwright-visual-macos`.

### `e2e-macos` execution

- Job `e2e-macos` (id `163544838173`): completed/success on runner label
  `["macos-latest"]`, started 20:20:00Z, completed 20:25:01Z — executed, not
  skipped or cancelled. Steps all success:
  - `Run npx playwright install --with-deps webkit` (only Playwright install
    step; no chromium/firefox).
  - `Run npm run test:e2e -- --project=webkit`; log
    `Running 290 tests using 1 worker`, `10 skipped`, `280 passed (4.4m)`.
  - `Run npm run build`; `Run npm pack --pack-destination /tmp`;
    `Install the freshly packed tarball`
    (`npm install -g --prefix /tmp/global /tmp/tolkira-*.tgz`);
    `/tmp/global/bin/tolkira --help | grep -q "Usage: tolkira"`;
    minimal-fixture report with
    `--out /tmp/report.html --title "Package smoke test"`;
    `test -s /tmp/report.html && grep -q "Minimal feature" /tmp/report.html`.
  - Artifact `playwright-visual-macos` uploaded.

### `workflows` job

- Job `workflows` (id `163543267152`): success, 20:17:17Z → 20:17:27Z. Log
  shows ShellCheck 0.11.0, actionlint 1.7.12 download with SHA-256 check
  (`OK`) and clean run, and zizmor `v1.33.1` (`--offline --persona=regular
  --format=plain .`) reporting `No findings to report. Good job!`
  (6 ignored, 18 suppressed).
- Static security check previously recorded in section 5 remains valid;
  task 3.3 is complete. `git diff 0883aae -- .github/workflows/release.yml` is
  empty (0 lines).

### Task 5.3 status

Code/config push run sub-bullets are verified and recorded above. The docs-only
run sub-bullet remains open: the next coordinator push (a commit touching only
`openspec/changes/ci-browser-matrix/`) must verify `docs_only=true`, skipped
`e2e`/`e2e-macos`, green `hygiene`/`check` (22/24/26)/`check-windows`/`package`/
`workflows`, and no skipped-job `needs` block. Task 5.3 stays open (`[ ]`) until
that follow-up is recorded.

## 10. Real GitHub Actions evidence — docs-only push run (task 5.3)

Run: CI run `52833599462` (run number 734, attempt 1), URL
`https://github.com/Silasoa/tolkira/actions/runs/52833599462`, event `push` to
`main`, head `ce67708bd5a4eff4f4941427f69402a5b0469b5c`, conclusion `success`,
started 2026-12-30T20:27:32Z, completed 2026-12-30T20:30:14Z (wall **2m42s**).

### `changes` classifier job

- Job `changes` (id `163549245625`): completed/success, started 20:27:47Z,
  completed 20:27:58Z (**11 s**).
- Step log shows env `EVENT_NAME: push`, `PR_BASE_SHA:` empty,
  `PUSH_BEFORE_SHA: bd435922044b4cab06bdb2da4f60093871dcd6c8`,
  `HEAD_SHA: ce67708bd5a4eff4f4941427f69402a5b0469b5c`, ran
  `node scripts/change-scope.mjs`, and logged `Set output 'docs_only'`.
- `docs_only` value: **`true`** — rerunning the classifier locally with the
  exact env contract and commit range prints `true` (the range
  `bd43592..ce67708` changes only
  `openspec/changes/ci-browser-matrix/gate-evidence.md` and
  `openspec/changes/ci-browser-matrix/tasks.md`), and both browser jobs were
  skipped cleanly.

### Per-job results and wall times

| Job | Job ID | Result | Start → end (UTC, 2026-12-30) | Wall |
| --- | --- | --- | --- | --- |
| `hygiene` | 163549245246 | success | 20:27:40 → 20:27:48 | 8 s |
| `check (22)` | 163549245791 | success | 20:27:39 → 20:29:45 | 2m06s |
| `check (24)` | 163549245684 | success | 20:27:39 → 20:29:25 | 1m46s |
| `check (26)` | 163549245795 | success | 20:27:39 → 20:29:06 | 1m27s |
| `check-windows` | 163549246283 | success | 20:27:35 → 20:30:08 | 2m33s |
| `changes` | 163549245625 | success | 20:27:47 → 20:27:58 | 11 s |
| `package` | 163550463778 | success | 20:29:53 → 20:30:13 | 20 s |
| `workflows` | 163549245661 | success | 20:27:39 → 20:27:48 | 9 s |
| `e2e` | 163550466751 | completed / **skipped** | 20:29:45 → 20:29:45 | 0 s (0 steps) |
| `e2e-macos` | 163550467090 | completed / **skipped** | 20:29:45 → 20:29:45 | 0 s (0 steps) |

- Both browser jobs skipped cleanly with zero steps (the
  `needs.changes.outputs.docs_only != 'true'` condition evaluated false; started
  and completed timestamps coincide at 20:29:45Z after the `check` matrix
  finished).
- No job was blocked by the skipped browser jobs: `hygiene`, `check-windows`
  and `workflows` have no `needs`, `package` needs only `check` and succeeded
  (20:29:53 → 20:30:13), all three `check` matrix jobs succeeded, and neither
  `e2e` nor `e2e-macos` has a downstream dependent. Overall run conclusion:
  `success`.
- Wall-time context: the docs-only push finished in 2m42s total (vs 7m53s for
  the code/config run `52831841290`) with the browser jobs skipped.

Task 5.3 is complete: both the code/config push run `52831841290` (section 9)
and this docs-only push run `52833599462` are verified and recorded.

## 11. Fixer pass — SCR/DAR review findings

A fixer worker addressed the blind review blockers without changing any
workflow, script or production file:

- `test/tooling/workflow-config.test.ts`: `changes` env variables pinned to
  their exact GitHub event expressions; `e2e` (`ubuntu-latest`, Node 22) and
  `e2e-macos` (`macos-latest`, Node 22) runner/Node asserted; docs-only gating
  pinned to `e2e`/`e2e-macos` only with `hygiene`, `check`, `check-windows`,
  `package` and `workflows` ungated, and `check` Node matrix `[22, 24, 26]`
  pinned.
- `test/tooling/governance-rules.test.ts`: AGENTS browser-gate guard rejects
  frozen change-time totals (`290`, `870`, `43` spec files).
- `docs/PDF.md`: browser-install wording now describes per-job engine installs
  in `ci.yml` and the full three-engine release gates.
- `docs/ARCHITECTURE.md`: removed frozen change-time counts and attributed the
  unfiltered release-gates pin to `test/tooling/release-workflow.test.ts`.
- This file: reordered Slice 2 GREEN before Slice 3 RED and renumbered sections
  (content preserved).

Review verdicts and findings stay in the coordinator's `review-evidence.md`.
Checks: targeted Vitest suites (20 files, 248 tests), `npm run typecheck`,
`npm run lint`, `npx oxfmt --check` on the changed TS files, `npm run hygiene`
and full `npm run check` (209 files, 4,371 passed / 64 skipped) all green.
Pinned `it` counts stay 26/13/14/19/17/8 = 97 (`release-workflow.test.ts` 28,
`governance-rules.test.ts` 30); `tooling-config.test.ts` 1,451 lines and
`scorecard-workflow.test.ts` 1,981 lines unchanged. `workflow-config.test.ts`
is 826 lines, above its 800-line soft limit (advisory only, hard limit 1,200 not
exceeded).

## 12. Final handoff — post-fix Actions run and closeout evidence (tasks 5.4 and 5.5)

### Post-fix GitHub Actions run

Run: CI run `52835805806` (run number 735, attempt 1), URL
`https://github.com/Silasoa/tolkira/actions/runs/52835805806`, event `push` to
`main`, head `f9230f006fba8cc652929aa2b4f844604a651465`, conclusion `success`,
started 2026-12-30T20:40:47Z, completed 2026-12-30T20:49:21Z (wall **8m34s**).

`changes` job (id `163556718540`): completed/success, started 20:40:54Z,
completed 20:41:01Z (**7 s**). Step log shows env `EVENT_NAME: push`,
`PR_BASE_SHA:` empty,
`PUSH_BEFORE_SHA: ce67708bd5a4eff4f4941427f69402a5b0469b5c`,
`HEAD_SHA: f9230f006fba8cc652929aa2b4f844604a651465`, ran
`node scripts/change-scope.mjs`, and logged `Set output 'docs_only'`.
`docs_only` value: **`false`** — rerunning the classifier locally with the exact
env contract and commit range prints `false` (the range changes
`docs/ARCHITECTURE.md`, `docs/PDF.md`, `gate-evidence.md` and two
`test/tooling/` files), and all browser jobs executed rather than being skipped.

### Per-job results and wall times

| Job | Job ID | Result | Start → end (UTC, 2026-12-30) | Wall |
| --- | --- | --- | --- | --- |
| `hygiene` | 163556718330 | success | 20:40:54 → 20:41:00 | 6 s |
| `check (22)` | 163556718579 | success | 20:41:06 → 20:43:09 | 2m03s |
| `check (24)` | 163556718649 | success | 20:40:56 → 20:43:31 | 2m35s |
| `check (26)` | 163556718637 | success | 20:40:55 → 20:42:50 | 1m55s |
| `check-windows` | 163556718597 | success | 20:40:51 → 20:42:55 | 2m04s |
| `changes` | 163556718540 | success | 20:40:54 → 20:41:01 | 7 s |
| `package` | 163558239489 | success | 20:43:38 → 20:43:59 | 21 s |
| `workflows` | 163556718560 | success | 20:40:54 → 20:41:03 | 9 s |
| `e2e (chromium)` | 163558239523 | success | 20:43:38 → 20:44:59 | 1m21s |
| `e2e (firefox)` | 163558239598 | success | 20:43:48 → 20:46:31 | 2m43s |
| `e2e (webkit)` | 163558239569 | success | 20:43:40 → 20:48:52 | 5m12s |
| `e2e-macos` | 163558239563 | success | 20:43:37 → 20:49:20 | 5m43s |

Browser execution confirmation from job logs:

- `e2e (chromium)`: `Running 290 tests using 2 workers`,
  `290 passed (50.2s)`; installed only
  `npx playwright install --with-deps chromium` and ran
  `npm run test:e2e -- --project=chromium`.
- `e2e (firefox)`: `Running 290 tests using 2 workers`, `10 skipped`,
  `280 passed (2.1m)`; installed only `firefox` and ran `--project=firefox`.
- `e2e (webkit)`: `Running 290 tests using 2 workers`, `10 skipped`,
  `280 passed (4.4m)`; installed only `webkit` and ran `--project=webkit`.
- `e2e-macos`: success on `macos-latest`; log shows
  `Running 290 tests using 1 worker`, `10 skipped`, `280 passed (5.0m)`; all
  steps success including `npx playwright install --with-deps webkit`,
  `npm run test:e2e -- --project=webkit`, `npm run build`,
  `npm pack --pack-destination /tmp`, global tarball install, `--help` check,
  `Package smoke test` / `Minimal feature` report check and artifact upload.
- `workflows`: success; all steps success including ShellCheck print,
  actionlint 1.7.12 install/run and zizmor 1.33.1 run.
- Overall run conclusion: `success`.

### Final change state

- `git diff 0883aae -- .github/workflows/release.yml`: empty (0 lines). No new
  workflow added: `.github/workflows/` contains exactly `ci.yml`, `codeql.yml`,
  `release.yml`, `scorecard.yml`.
- No version/package/dependency change: `git diff 0883aae -- package.json
  package-lock.json` is empty; version stays `0.9.2`; no dependency added or
  removed.
- Changed tracked paths vs `0883aae` are intended only: `.github/workflows/ci.yml`,
  `AGENTS.md`, `docs/ARCHITECTURE.md`, `docs/CI.md`, `docs/PDF.md`,
  `openspec/changes/ci-browser-matrix/**` (including this evidence and
  `review-evidence.md`), `scripts/change-scope.mjs`,
  `scripts/change-scope.d.mts`, and the three edited `test/tooling/` suites.
- Docs/DROP-IN verification: `docs/DROP-IN-VALIDATION.md` is unchanged from
  `0883aae`; its CI summary remains accurate and the host rows stay local and
  unaffected (section 7). `docs/PDF.md` CI browser-install wording was corrected
  by the fixer pass (section 11).
- Final `openspec validate ci-browser-matrix --strict`: exit 0,
  `Change 'ci-browser-matrix' is valid`, zero warnings.
- Final `openspec validate --specs`: exit 0, `Totals: 10 passed, 0 failed
  (10 items)`; only pre-existing long-requirement warnings in other specs, none
  in `ci-browser-matrix` deltas.
- Final `git status --short`: after committing this evidence, only the expected
  untracked sibling `openspec/changes/*/` directories remain; no tracked
  modifications and no generated/tracked artifacts (local `dist/`, `coverage/`
  and `.vitest/` outputs remain ignored).
- Review verdicts and non-blocking dispositions: see `review-evidence.md`.
- Issue #46 and this OpenSpec change remain open for coordinator archive/release
  closeout; no archive, tag, stage or publish was performed.
