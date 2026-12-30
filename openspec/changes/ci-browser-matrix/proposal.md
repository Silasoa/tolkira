# Proposal — CI browser matrix and docs-only fast path

## Why

GitHub issue
[#46](https://github.com/Silasoa/tolkira/issues/46) (maintainer decision
2026-12-25) records that `.github/workflows/ci.yml` runs two full three-browser
Playwright gates on every push and pull request: `e2e` on `ubuntu-latest` (870
tests, 290 per engine; measured 19m50s wall time in run `51819096609`) and
`e2e-macos` on `macos-latest` (the same 870 tests plus build, pack and install
smoke; measured 13m43s). Running Chromium and Firefox on macOS adds little
signal beside their Linux runs, while splitting Linux by Playwright project
cuts wall-clock time without losing coverage. Docs-only changes still need
`check` and `hygiene`, but not the browser suites.

## What Changes

- Linux runs the browser gate as three parallel Playwright project jobs
  (`chromium`, `firefox`, `webkit`); each installs only its engine and runs its
  project's full collected test set, so all collected runs still execute (290
  per project, 870 total across 43 spec files measured at change time; recorded
  as evidence, not frozen in maintained docs).
- macOS (`e2e-macos`) runs WebKit only (the full collected WebKit set, 290 runs
  at change time, installing only WebKit) and keeps the existing build,
  `npm pack`, global tarball install and CLI report smoke.
- Docs-only changes (only `**/*.md` or `openspec/**`) skip the browser jobs on
  both pushes to `main` and pull requests while `hygiene`, `check`,
  `check-windows`, `package` and `workflows` still run; code, configuration,
  mixed or unknown diffs run every browser job. Branch protection remains off
  (prior decision), so no required-check context is lost.
- `release.yml` stays unchanged: `gate-linux` and `gate-macos` keep installing
  all three browsers and running the full `npm run test:e2e` gate before
  publish.
- Workflow policy tests and documentation are updated to pin the new gate;
  existing action pins stay and no new dependency or workflow is added. New
  assertions go inside existing `it` blocks of the six pinned
  `workflow-config*.test.ts` files (26/13/14/19/17/8 `it` blocks, 97 total) so
  their counts stay unchanged. `AGENTS.md` and its guard assert the gate shape
  (three Linux engine projects, WebKit-only macOS, docs-only skip, full release
  gates) without freezing collected totals or spec-file counts; 290/870/43 stay
  change-time evidence only.

## Scope

In scope: `.github/workflows/ci.yml`, the CI docs-only scope check, workflow
policy and documentation guard tests under `test/tooling/`, `AGENTS.md`,
`docs/ARCHITECTURE.md`, `docs/CI.md`, and browser-install wording in
`docs/PDF.md` if it becomes inaccurate. No runtime or product behavior changes.

## Out of Scope

- No changes to `src/`, report HTML/CSS/client script, summary, CLI/API, package
  entries, version or runtime behavior.
- No changes to `.github/workflows/release.yml` and no weakening of release
  gates.
- No changes to Playwright specs, `playwright.config.ts`, fixtures or the
  pre-change collected run set (no browser test deleted, skipped or moved; 290
  per project / 870 total / 43 files are change-time evidence only).
- No runner label changes (`ubuntu-latest` and `macos-latest` stay).
- No new runtime or dev dependency, no new GitHub Action or workflow file, and
  no changes to existing pinned action SHAs.
- No branch-protection or ruleset changes; no version bump, tag, stage or
  publish; no re-run of the DROP-IN host rows (they run locally and are
  unaffected).
- `test/tooling/tooling-config.test.ts` stays at or below its 1,451-line pin
  with no new inline suppression, and `test/tooling/scorecard-workflow.test.ts`
  stays at or below its 1,981-line pin.

## Capabilities

### New Capabilities

- None.

### Modified Capabilities

- `test-infrastructure`: adds the Linux per-engine browser matrix, the
  WebKit-only macOS browser job with package smoke, the docs-only browser-job
  skip, and the workflow-test and documentation pins for the CI gate.
- `release`: keeps the release `gate-linux` and `gate-macos` browser gates at
  the full three-engine matrix.

## Impact

- CI: `ci.yml` gains a docs-only change check, a three-project Linux browser
  matrix and a WebKit-only macOS browser job. Linux browser wall-clock time and
  docs-only runner usage drop; no browser coverage is lost.
- Tests and docs: workflow policy tests and doc guards gain assertions;
  `AGENTS.md`, `docs/ARCHITECTURE.md`, `docs/CI.md` and optional
  `docs/PDF.md`/`docs/DROP-IN-VALIDATION.md` wording updates describe the gate.
- No runtime, report, package, schema, dependency or release workflow change.

## Dependencies

- Depends on #44, whose codebase structure ratchet landed on `main` at `0883aae`
  (historical context; the pre-change tree is measured at implementation time).
  The next release is 0.10.0, but this change bumps no version and performs no
  release action.
- Sequence in the agreed 0.10.0 implementation order: this change (#46) first;
  then `container-install-smoke` (#45) after #46; `seam-template-doc-wording`
  (docs-only, independent) any time; then `email-metadata`,
  `opt-in-path-redaction`, `strip-ansi-cr-fast-path`, `incident-panel-density`
  (#43), and `report-filter-print-polish` (#42) last. Never run
  parity/report-pin-changing changes concurrently.
- Requires maintainer spec approval after PIR and DXR review before any code or
  workflow change.
- Uses the existing pinned GitHub Actions and hosted runner tooling (Node and
  git); no new dependency, action or external service.
