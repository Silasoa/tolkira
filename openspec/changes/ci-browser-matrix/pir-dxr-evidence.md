# PIR + DXR and Maintainer Spec Approval Evidence — `ci-browser-matrix`

Change: `ci-browser-matrix` (GitHub issue #46).
Date: 2026-12-28.
Base commit: `0883aaec8354f7b88e4089ed6c77cb5b4e991318` (`main`).

## Scope reviewed

Blind pre-implementation review over
`openspec/changes/ci-browser-matrix/{proposal.md,design.md,specs/release/spec.md,specs/test-infrastructure/spec.md}`.

## PIR — Parity & Vision

Verdict: **PASS**, no blockers.

Verified facts at review time:

- 43 e2e spec files and 290 collected tests per Playwright project
  (`chromium`, `firefox`, `webkit`), 870 total (change-time measurement; not
  frozen in maintained docs or guards).
- Current `.github/workflows/ci.yml` triggers: `push` to `branches: [main]`,
  `pull_request`, `workflow_dispatch`; no `paths`/`paths-ignore`.
- Current `ci.yml` jobs: `hygiene`, `check` (Node 22/24/26, fail-fast false),
  `check-windows`, `package` (`needs: check`), `e2e` (`needs: check`,
  ubuntu-latest, all three engines), `e2e-macos` (`needs: check`,
  macos-latest, all three engines plus build/pack/install smoke), `workflows`
  (actionlint 1.7.12 + zizmor 1.33.1). `hygiene`, `check-windows` and
  `workflows` have no `needs`.
- Action pins: `actions/checkout` v7.0.1
  (`3d3c42e5aac5ba805825da76410c181273ba90b1`), `actions/setup-node` v7.2.0
  (`8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce`), `actions/upload-artifact`
  v7.0.2 (`cf430e030ddbb5b0abf93d22962f4752f3646cd9`).
- `.github/workflows/release.yml` keeps full three-engine gates: `gate-linux`
  and `gate-macos` both run
  `npx playwright install --with-deps chromium firefox webkit` and unfiltered
  `npm run test:e2e`; `package` needs both gates. No release workflow change.
- Pinned line counts: `test/tooling/tooling-config.test.ts` 1,451 lines
  (`maxLines` 1,451); `test/tooling/scorecard-workflow.test.ts` 1,981 lines
  (`maxLines` 1,981). Neither file grows in this change.
- `isDocsOnly` treats every path under `openspec/` as docs-only regardless of
  extension (e.g., `.md`, `.openspec.yaml`, `.gitkeep`); all other files are
  docs-only only when they end in `.md`.
- Branch protection is off (prior decision); the trigger to revisit the
  docs-only skip/gating is recorded: if branch protection is enabled later and
  browser jobs become required checks, either run browser jobs on PRs
  unconditionally or add a gating result job.
- The change affects only CI/docs/tooling tests; no report parity or product
  behavior change. No CMP review applies.

## DXR — Developer Experience & Integration

Initial verdict: **FAIL**, 2 blockers. Both blockers were fixed in the spec
and design by a fixer worker and confirmed **PASS** by an independent
re-reviewer.

1. **Pinned `it(` counts in workflow test files.** `test/tooling/governance-rules.test.ts`
   pins `WORKFLOW_TEST_SPLITS` 26/13/14/19/17/8 (97 total) for the six
   `workflow-config*.test.ts` files. Adding new `it` blocks would break the
   guard.
   Resolution: no new `it(` blocks in the six pinned workflow test files;
   new assertions go inside existing `it` blocks. If a new `it` becomes
   unavoidable, update `WORKFLOW_TEST_SPLITS` and the total in
   `governance-rules.test.ts` and coordinate with `container-install-smoke`.
   `test/tooling/tooling-config.test.ts` (1,451 lines) and
   `test/tooling/scorecard-workflow.test.ts` (1,981 lines) pins do not grow.
2. **Exact-count guards in AGENTS/docs.** An AGENTS/guard assertion freezing
   the 290/870/43 collected totals or spec-file counts would break when
   sibling 0.10.0 changes add e2e tests.
   Resolution: 290/290/290 per project (870 total, 43 files) is change-time
   evidence only in `gate-evidence.md`. Maintained `AGENTS.md` and its guard
   assert the gate shape (three Linux engine project jobs, WebKit-only macOS
   plus package smoke, docs-only skip, `workflow_dispatch` runs browsers,
   release tags keep full three-engine gates) without freezing collected
   totals or spec-file counts.

Re-review verdict after fixes: **PASS**, no open blockers.

## Explicit maintainer spec approval

Recorded via card `spec-approval-010` on 2026-12-28; user choice:
**"Alle 8 Specs freigeben (Empfohlen)"**. The approval covers all 8 0.10.0
OpenSpec contracts, including `ci-browser-matrix` (#46).

Approved decisions for `ci-browser-matrix`:

- Docs-only filter applies to both `push` to `main` and `pull_request`.
- Branch protection stays off; the trigger to revisit if required checks are
  added is recorded.
- `workflow_dispatch` always runs the browser jobs (classifier returns
  `false`).
- Fail-safe rules: browser jobs skip only when
  `needs.changes.outputs.docs_only == 'true'`; empty/mixed/unknown diffs,
  invalid or zero SHAs, missing commits and git errors produce `false`.
- Small testable `scripts/change-scope.mjs` seam (Node built-ins + git only)
  with exported pure `isDocsOnly(paths)` predicate.
- `release.yml` gates stay unchanged (full three-engine Linux and macOS gates).
- No new dependency, GitHub Action or workflow file; existing action pins
  stay.

## Agreed implementation sequence

`ci-browser-matrix` (#46) first, then `container-install-smoke` (#45);
`seam-template-doc-wording` (docs-only) in parallel at any time; then
`email-metadata` (B-025) -> `opt-in-path-redaction` (B-068) ->
`strip-ansi-cr-fast-path` (B-098) -> `incident-panel-density` (#43) ->
`report-filter-print-polish` (#42) last. Never run parity/report-pin-changing
changes concurrently.

## Gate result

Task 1.2 complete: PIR PASS, DXR PASS after blocker fixes, maintainer spec
approval recorded. Implementation may start.
