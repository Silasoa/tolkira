# Proposal

## Why

The maintainer decision recorded in `docs/BACKLOG.md` ("Post-0.9.0 governance
and structure decisions") and GitHub issue #44 queues one combined structure
release after Tolkira 0.9.1: `src/`, `test/`, governance rules and a
deterministic file-size ratchet, plus a bounded under-the-hood cleanup pass.
The repository has grown internal modules and test files beyond their review
thresholds (for example `src/input/playwright.ts` at 1,870 lines,
`test/workflow-config.test.ts` at 3,601 lines and four e2e specs above 1,000
lines), helper/test layout is flat, and no automated gate prevents new
oversized files or new root-level entry files. Doing this as one dedicated,
zero-behavior-change release follows `B-057` (never bundle a refactor with a
behavior or markup change).

## What Changes

- **Code-health and dependency governance:** add KISS/DRY/SOLID/YAGNI rules and
  the "split by seam, not by line count" deep-module contract to `AGENTS.md`,
  document the `test/` layout convention, and require recorded maintainer
  approval plus a written alternatives analysis in OpenSpec for every new
  runtime **and** dev dependency, coexisting with the current-stable/Dependabot
  currency policy in `CONTRIBUTING.md`.
- **Deterministic size ratchet in `npm run hygiene`:** physical-line soft/hard
  thresholds with a total, first-match precedence (`src` 600/900, unit tests
  800/1200, e2e specs 600/1000, helpers 400/600; soft is advisory, hard fails),
  no new root files in `src/` or `test/` beyond committed upper-bound root
  allowlists (stale root entries are advisory to prune), no new file over its
  hard limit, and a committed over-limit allowlist that pins each over-hard file
  to a `maxLines` ceiling (`current <= maxLines`; the path must stay tracked, in
  scope and over hard; stale entries fail) that may only be lowered or removed.
  Generated sources, locale JSON, `test/fixtures/**` and lockfiles are exempt.
- **Test layout, helper and e2e consolidation:** move all root helper files to
  `test/helpers/`, split `test/workflow-config-helpers.ts` by concern, move all
  197 unit tests into domain folders mirroring `src/` (`test/cli/`,
  `test/input/`, `test/render/`, `test/report/`, `test/tooling/`, `test/docs/`
  and sibling domain folders) with path-safe relative imports, split the four
  over-hard e2e specs into flat focused specs in `test/e2e/` without losing
  tests, split `test/workflow-config.test.ts` into focused files, and
  consolidate duplicate full-document render hash pins into one canonical table
  without weakening or dropping any coverage.
- **Source structure and under-the-hood cleanup:** keep public entry modules at
  the `src/` root, move a small set of internal-only modules into domain
  subfolders, extract shared report facts/types (`B-051`), split
  `src/input/playwright.ts` at its validation/path/attachment/plan seams, move
  `planOptions` to `src/cli/options.ts` and merge duplicate CLI write/manifest
  helpers while preserving every error string and exit code (`B-079`), and
  apply byte-identical type/dedupe cleanups (`B-081`, `B-082`, shared
  `firstLine`/`isRecord`, removal of the `positiveLine` pass-through). Public
  `dist/index.d.ts` and compat declaration bytes stay unchanged; internal
  declaration paths/hashes, tarball entry counts and parity pins are re-pinned
  deliberately (`npm run parity:update`).
- **Documentation and parity records:** update `docs/ARCHITECTURE.md` (module
  tree, size table, test layout), `docs/BACKLOG.md` closure notes, affected
  comments/doc references and the build-parity fixture/tests for the new
  internal declaration set.

**Out of scope / non-goals:**

- Zero user-visible behavior change: no CLI flag, summary JSON, HTML markup,
  CSS, catalog, client script, baseline script or public API/type change.
- No changes to `src/render/report-client.ts` (`CLIENT_SCRIPT` byte-identical),
  `scripts/baseline-client.ts` (`BASELINE_SCRIPT` byte-identical), `styles.ts`
  CSS, server markup output, or the frozen `test/fixtures/**` paths.
- No split of `src/display-path.ts`, `src/input/legacy.ts` or
  `src/render/report-client.ts`; the first two stay on the shrinking over-limit
  allowlist.
- No new runtime or dev dependencies; no schema change (`schemaVersion` stays
  2); no UX polish from #42, incident density redesign from #43 or container
  smoke from #45.
- No version bump, tag, stage or publish during implementation: the package
  stays at 0.9.1. Because the release has zero user-visible behavior change,
  the maintainer decides at release approval whether the next version is a
  patch (0.9.2) or a minor (0.10.0).

## Capabilities

### New Capabilities

- None (no new product capability; governance and test-layout rules extend the
  existing `test-infrastructure` capability).

### Modified Capabilities

- `test-infrastructure`: new code-health, test-layout, dependency-approval and
  deterministic size-ratchet requirements; updated moved test paths, helper
  paths, declaration/tarball/parity invariants and canonical characterization
  baseline wording.
- `input-formats`: moved source/test path references for the Playwright root
  pattern and the legacy validation pin.
- `pdf-export`: moved test path references for the CLI PDF and package PDF
  guard tests.
- `performance`: moved canonical characterization test path and wording.
- `report-rendering`: moved render-print test path reference.
- `release`: moved workflow test path, updated tarball count wording, moved
  CodeQL helper path and updated release ledger/B-079 closure wording.

## Impact

- Affected code: internal `src/` modules (splits, moves and dedupe only),
  `test/` layout and helper imports, `scripts/check-hygiene.mjs` plus a new
  pure ratchet module/allowlist, `AGENTS.md`, `CONTRIBUTING.md`,
  `docs/ARCHITECTURE.md`, `docs/BACKLOG.md`, `package.json` `i18n:check` path,
  and the build-parity fixture/tests.
- Public surface: `dist/index.d.ts`,
  `dist/compat/cucumber-html-reporter.d.ts` and
  `dist/compat/cucumber-html-reporter.d.cts` stay byte-identical; report
  `report.sha256`, summary, CI, email, history, manifest, capabilities, help
  and version bytes stay identical; `CLIENT_SCRIPT`/`REPORT_CSS` pins stay
  identical.
- Package layout: the added internal modules change the emitted declaration set
  and therefore the local `dist/` and packed tarball entry sets. The declaration
  manifest, `declarationCount`, `distEntries` and `tarballEntries` re-pin once
  from the single `tsc -p tsconfig.build.json` emit and real `npm pack` output
  via `npm run parity:update`, while public declaration bytes and
  `report.sha256` stay byte-identical and the tarball contains zero `.map`
  files; JS bundles may drift only within the approved B-088 2% stop rule and
  are re-pinned via `parity:update` with gate evidence.
- Dependencies: none added, removed or changed.
- Tracking: GitHub issue #44 (existing; no new tracking issue or remote).
