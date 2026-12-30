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
