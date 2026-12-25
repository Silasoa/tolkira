# Tasks

Worker handover rule (applies to every task below): workers run as the AGENTS
TDD pair (TDD-Red, then Implementer) on one sequential slice at a time; each
worker commits locally only with explicit path staging, never pushes, never
adds `Co-authored-by`, never uses model names in files, never weakens, skips
or deletes a Red test, and runs `npm run hygiene` before every commit. Workers
never write `Closes #44` or `Fixes #44` in commit messages or PR bodies, and
never close issues, archive, merge, tag, stage or publish. The coordinator's
configured subagent model is chosen at dispatch time, not in this document.

Full `npm run check` includes build-parity pins that are intentionally
re-pinned only in Slice 5. Slice 1 (`npm run check` at 2.4) MUST be fully green
because it adds no `src` module and changes no `dist` output. After Slice 2
adds the A1/A2/A3 internal modules (`src/report/facts.ts`,
`src/report/types.ts`, `src/input/playwright/*`, `src/cli/options.ts`), the
four parity-consuming suites intentionally fail on stale `parity.json` until
Slice 5: `test/tooling/build-parity.test.ts`,
`test/compat/compat-cjs.test.ts`, `test/tooling/package-manifest.test.ts` and
`test/report/display-uri-hardening-s9.test.ts` (root paths during Slice 2
until task 4.3 moves them). Intermediate commits run the targeted gate list
(`npm run hygiene`, typecheck, lint, knip, format check, assets, relevant unit
suites and a temporary local build byte comparison); full `npm run check` must
be green after Slice 5 before any push/merge.

**Single-owner / sequential-only files** (never edited concurrently; one
worker owns each at a time): `scripts/size-ratchet-allowlist.json`,
`package.json`, `package-lock.json`, `test/tooling-config.test.ts` (pinned at
1,451 lines), `test/fixtures/build/parity.json`, the four post-move parity-pin
test files, `AGENTS.md`, `CONTRIBUTING.md`, `docs/ARCHITECTURE.md`,
`docs/BACKLOG.md`, and `pir-dxr-evidence.md` / `gate-evidence.md` /
`review-evidence.md` in this change folder.

**Formatting/pin discipline (repeated in move/split tasks):** after running
`oxfmt` on touched files in ANY slice, run `npm run hygiene` and for EVERY
file in `overLimit` verify its physical line count is `<= maxLines`; if
formatting pushed a pinned file above its pin (never raise `maxLines`!),
compact its imports or redundant blank lines (preserving test titles and
assertions) until the formatted line count is `<= maxLines` (known wrap risks:
`test/input/playwright.test.ts` at pin 2,191 and
`test/tooling/scorecard-workflow.test.ts` at pin 1,981). Never bypass
with comments. Hidden files are owned in `scripts/size-ratchet-allowlist.json`
only (never in code). Do not add new inline `oxlint-disable` comments in
`src/` or `test/` files covered by the inline suppression map in
`test/tooling-config.test.ts` (pinned map around lines 520–577); refactor
instead or update the map only if the file still fits `<= 1,451` formatted
lines.

## 1. Governance, linkage, review and baseline evidence

- [x] 1.1 Confirm planning state before code: repository on `main` with clean
  tree; the code baseline is `848e458` while `HEAD` may be `ee86dfb` (the
  proposal commit) or later docs/approval commits — verify
  `git merge-base --is-ancestor 848e458 HEAD` and that
  `git diff --exit-code 848e458..HEAD -- src/ test/ package.json
  package-lock.json scripts/` is empty (no production diff before
  implementation). Check annotated tag `v0.9.1` peels to `1a6cf42` with
  `git rev-list -n 1 v0.9.1` (PowerShell-safe; `git rev-parse v0.9.1` prints
  the tag object `363339cb...`, not the commit) and confirm the tag is
  untouched. Record that GitHub issue #44 already exists (no new tracking
  issue); task 1.1 does NOT change GitHub labels — the coordinator changes
  #44 from `accepted` to `ready-for-agent` (removing `accepted` per label
  exclusivity) ONLY after the maintainer spec approval in task 1.2 is
  recorded and pushed. Verify with `git status`, `gh issue view 44 --repo
  Silasoa/tolkira --json title,labels,state`.
- [x] 1.2 Run PIR and DXR blind reviews over this proposal, spec deltas and
  design; record findings, resolutions, reviewer verdicts and the explicit
  maintainer spec approval in
  `openspec/changes/codebase-structure-ratchet/pir-dxr-evidence.md`. Approval
  explicitly covers the zero-behavior scope, the invariant-based
  declaration/tarball parity re-pin (no forced absolute counts), the
  workflow-config test split, the allowlist contract (upper-bound root sets
  with advisory stale entries, strict `overLimit` ceiling pins) and the
  DROP-IN decision: the five packed host rows are the default; using the
  written byte-identity exception requires explicit maintainer approval
  surfaced by the coordinator at 1.2 (or at latest before 6.4) and recorded
  in `pir-dxr-evidence.md` (approving this spec covers the option, not
  automatic exception approval). No production code, TDD-Red tests, moves or code changes start before this file records
  PASS plus approval and the coordinator has pushed it and updated the label.
- [x] 1.3 Capture the pre-change baseline evidence before any code edit, in
  `openspec/changes/codebase-structure-ratchet/gate-evidence.md`: build once
  and record the three public declaration SHA-256 hashes, built CLI report
  SHA-256 (`b4418979...`, legacy happy `--title Characterization`), all 21
  characterization/chunk hashes, both golden files, summary/CI/email/history
  hashes, `CLIENT_SCRIPT`/`REPORT_CSS`/`BASELINE_SCRIPT`/`BASELINE_CSS`
  hashes and lengths, bundle sizes, packed tarball bytes and SHA-256 (record
  the npm version), five-run build wall-time median, Playwright baseline from
  `npx playwright test --list --reporter=json` parsed to the sorted multiset
  of `[projectName, describeChain..., testTitle]` (strip `file:line:col`)
  plus per-project totals (870 tests in 38 files), a real baseline run on
  Chromium/Firefox/WebKit recording per-project passed/skipped/failed (local
  Windows baseline verified: 870 tests, 850 passed / 20 skipped) plus wall
  clock and sum of per-test durations (machine, OS, Node, Playwright
  versions, worker count, exact command), and the collected Vitest total and
  sorted multiset of test full titles from `npx vitest run --reporter=json`.
  Verify every recorded number by re-reading the artifact/test output.
- [x] 1.4 Verify the pre-change gate is green on `main` with `npm run
  hygiene`, `npm run check`, `npm run test:e2e`, `npm run package:check` and
  `npm run release:housekeeping`; record results (or note that later slices
  use targeted gates while parity pins stay stale until Slice 5). Verify
  `test/fixtures/**` tracked paths equal the baseline list (`git status`
  clean after commands and no fixture path changes).

## 2. Slice 1 — deterministic ratchet and governance rules first

- [x] 2.1 TDD-Red: add `test/tooling/size-ratchet.test.ts` covering the
  physical-line formula (LF, CRLF, missing trailing newline, empty file),
  first-match threshold precedence and every class at soft-1/soft/soft+1 and
  hard-1/hard/hard+1 (`src` 600/900, unit `*.test.ts` 800/1200 including a
  `.test.ts` placed under `test/e2e/`, e2e `test/e2e/**/*.spec.ts` 600/1000,
  helpers incl. `test/e2e/helpers.ts`, e2e `*-helpers.ts` and stray `.spec.ts`
  outside `test/e2e/` 400/600), generated-source (`src/render/client-bundle.ts`,
  `src/i18n/catalogs.ts`, `src/render/styles.ts`)/locale JSON/lockfile/
  fixture exemptions, root allowlist behavior (unlisted root file fails;
  nonexistent root entry is non-fatal advisory; duplicates/unsorted fail),
  `overLimit` cases (valid pin at/below `maxLines` above hard passes; growth
  above `maxLines` fails; shrink below pin passes; file now at/below hard
  fails as stale; untracked/nonexistent path fails; duplicate entry fails;
  out-of-scope/exempt path fails; `maxLines <= hard` fails), the
  `INITIAL_OVER_LIMIT_CEILINGS` snapshot invariant (every current entry is one
  of the initial 22 paths with `maxLines <= initialMaxLines`), and a real-tree
  integration test asserting `node scripts/check-hygiene.mjs` exits 0 plus
  structural allowlist invariants (sorted, unique, in-scope) — NEVER
  asserting the initial 22-entry snapshot. Add
  `test/tooling/governance-rules.test.ts` asserting AGENTS/CONTRIBUTING state
  KISS/DRY/SOLID/YAGNI, split-by-seam, deep modules/no pass-through wrappers,
  the layout and ratchet thresholds/precedence/allowlist contract, the
  new-dependency approval + alternatives rule and the current-stable currency
  coexistence; add exact sorted runtime, peer, optional and dev dependency
  name-set guards through the pure `scripts/dependency-guard.mjs`
  (`dependencyNameSets`, `evaluateDependencyNames`): current `package.json`
  passes and a synthetic new package name must fail. Verify the Red run fails
  for missing `scripts/size-ratchet.mjs`, `scripts/dependency-guard.mjs`,
  allowlist data and docs rules (record failures).
- [x] 2.2 Implementer: add pure `scripts/size-ratchet.mjs` (`LINE_LIMITS`,
  `countLines`, `evaluateSizeRatchet`), add pure
  `scripts/dependency-guard.mjs` (`dependencyNameSets`,
  `evaluateDependencyNames`), add `scripts/size-ratchet-allowlist.json` with
  sorted, unique initial root allowlists generated from `git ls-files src
  test` single-segment paths (25 src, 214 test) and the sorted initial
  22-entry `overLimit` list measured at this commit with exact `maxLines`
  ceilings, wire the ratchet into `scripts/check-hygiene.mjs` without
  changing the `FORBIDDEN_TOOL_DIRS` import, and keep exit 0 on the clean
  tree. Verify `npx vitest run test/tooling/size-ratchet.test.ts` and the
  dependency-guard tests pass, `npm run hygiene` passes, and existing
  `test/release-housekeeping.test.ts` and `test/tooling-config.test.ts`
  hygiene expectations stay green (governance doc assertions may stay Red
  until 2.3).
- [x] 2.3 Update `AGENTS.md` (code-health, split-by-seam/deep-module,
  test-layout with non-e2e helpers in `test/helpers/` and e2e-local helpers
  in `test/e2e/`, ratchet precedence/thresholds/allowlist contract and
  dependency-approval rules) and `CONTRIBUTING.md` (new-dependency approval +
  alternatives mirrored beside the existing currency/Dependabot section, no
  ignore-rule conflict). Verify `npx vitest run
  test/tooling/governance-rules.test.ts` and the doc tests pass; verify `npm
  run hygiene` reports no absolute home path in the new docs (keep doc tests
  green).
- [x] 2.4 Run `npm run hygiene`, `npm run typecheck`, `npm run lint`, `npm
  run lint:dead`, `npm run format:check`, `npm run assets`, and the full `npm
  run check` (must be green at Slice 1: no `dist`/parity change yet); stage
  explicit paths (including `pir-dxr-evidence.md` if the approval record is
  not already committed) and commit locally (`test(hygiene): add
  deterministic size ratchet and governance rules (#44)`). Verify `git show
  --stat` contains only the expected files and no push occurred.

## 3. Slice 2 — `src/` internal refactors, seams and moves

- [x] 3.1 TDD-Red A1: add `test/report/report-facts.test.ts` importing
  `../../src/report/facts.js` (missing → Red) and pinning status mapping
  (`unknown` fallback), duration rounding/bounds (undefined, NaN, negative,
  sub-ms rounding), empty counts, `countStatus` totals/buckets, scenario
  worst-status including empty results and `outlineCoordinate` (`#a.b`); add
  a structural assertion that `src/report/types.ts` exists and
  `src/report/model.ts` uses the shared facts/types without re-export
  pass-through. Verify Red failure.
- [x] 3.2 Implementer A1: create `src/report/facts.ts` and
  `src/report/types.ts` (importing `SkippedAttachment` from
  `'../attempt-diagnostics.js'` during Slice 2 — task 3.10 re-relativizes it
  to `'./attempt-diagnostics.js'` after moving the module); re-export
  `StatusCounts` from `src/summary.ts` so `dist/index.d.ts` stays identical;
  update `model.ts`, `summary.ts`, `index-run.ts` `exampleCoordinateFor`,
  `render/format.ts`, `render/incident.ts`, `render/scenarios.ts` and all
  `report/model.js` type importers to `report/types.js`. Because `model.ts`
  drops to ~730 lines (below 900 hard), remove `src/report/model.ts` from
  the `overLimit` allowlist in `scripts/size-ratchet-allowlist.json` in the
  SAME commit before `npm run hygiene` (a stale entry at/below hard fails).
  Verify `npx vitest run test/report/report-facts.test.ts
  test/report-status.test.ts test/model.test.ts
  test/model-summary-cross-check.test.ts test/render-characterization.test.ts
  test/render-golden.test.ts test/render-incident-html.test.ts
  test/summary.test.ts test/summary-details.test.ts` green; run `npm run
  typecheck`, `npm run lint`, `npm run hygiene`; run a temporary build and
  confirm public declaration hashes, report SHA and summary hashes equal
  baseline.
- [x] 3.3 TDD-Red A2: add `test/input/playwright-split.test.ts` asserting
  `src/input/playwright/{types,validate,paths,attachments,plan}.ts` exist and
  are each <=600 physical lines, entry `src/input/playwright.ts` still
  exports `parsePlaywrightJson` and option/result types, and the validation /
  attachment-root / linear `rootPattern` guards are present; update
  `test/root-pattern-redos-s28.test.ts` (still at root in Slice 2) to read
  `new URL('../src/input/playwright/paths.ts', import.meta.url)` and
  `test/path-identity.test.ts` to assert
  `importedNames('src/input/playwright/attachments.ts', '../../path-identity.js')`
  contains `isContained` (explicit specifier assertion) and that file does
  not define `isInside`. Verify Red failure (missing files).
- [x] 3.4 Implementer A2: split Playwright into the five internal modules
  and entry per design, preserving export surface, error strings, envelope
  order, budget order, skip/retry marks, containment guards and the linear
  root pattern; update internal/test importers via the module map. Because
  `src/input/playwright.ts` is replaced by a ~265-line entry, remove its
  `overLimit` entry in the SAME commit before `npm run hygiene`; run `oxfmt`
  on touched files and apply the format-pin rule (every `overLimit` file
  `<= maxLines`, compact instead of raising pins). Verify with the test
  files at their CURRENT root paths (they move only in 4.3): `npx vitest run
  test/playwright.test.ts test/playwright-attachment-roots.test.ts
  test/playwright-retry-evidence.test.ts test/playwright-source-line.test.ts
  test/playwright-grouping-s13.test.ts test/root-pattern-redos-s28.test.ts
  test/path-identity.test.ts test/parser-properties-s22.test.ts` green; new
  files stay <=600 soft; `npm run typecheck`, `npm run lint`, `npm run
  hygiene`; report/summary hashes unchanged via temporary build.
- [x] 3.5 TDD-Red A3: update ONLY `test/cli-plan-options.test.ts` and
  `test/cli-attachment-roots.test.ts` (still at the `test/` root in Slice 2)
  to import `planOptions` / `CliOptionsResult` from
  `../src/cli/options.js` (missing → Red); `test/cli-index-paths.test.ts`
  imports only `planCli` from `plan.js` and is NOT changed. Add
  `test/cli/cli-options-execute.test.ts` pinning that every write wrapper
  keeps its exact message (`Cannot write report/PDF/email/CI output/index to
  <file> (CODE)`, `Cannot write manifest to <file>` without code suffix),
  render-error and cause behavior, manifest artifact order in summary and
  generate modes, index artifact order with manifest last, and unchanged
  manifest JSON bytes. Verify Red failure.
- [x] 3.6 Implementer A3: extract `src/cli/options.ts` exporting
  `CliOptions`, `CliOptionsResult`, `CliFailure`, `fail`, `fromError` and
  `planOptions`; `options.ts` imports `resolveLocale` from
  `../render/i18n.js` directly (no duplicated locale logic; its only caller
  was `planOptions` at `plan.ts:240`). Keep `planCli`, `CliOutputKind`,
  `CliConfirmationKind`, `CliPlan`, `CliAction` and `CliPlanResult` in
  `plan.ts`; `plan.ts` imports `{ planOptions, fail, fromError }` from
  `./options.js` because `planCli` still calls `fail`/`fromError`. `CliPlan`
  stays internal (not in `src/index.ts`). Merge execute write wrappers via
  one message-preserving helper, dedupe manifest artifact loops with
  `fileArtifactsFor`/`writeManifestFor` and reuse it in `indexArtifactsFor`;
  keep `CliPlan.json` and `CliPlan.writes` (no production reader, both
  asserted by plan-shape/write-order tests; documented in design). Verify
  `npx vitest run test/cli-execute.test.ts test/cli-plan.test.ts
  test/cli-plan-options.test.ts test/cli-plan-paths.test.ts
  test/cli-attachment-roots.test.ts test/cli-index-paths.test.ts
  test/cli-gate.test.ts test/cli-details.test.ts
  test/email-errors-cli-s16.test.ts test/email-limit-cli-s15.test.ts
  test/pdf-format-cli-s17.test.ts test/pdf-header-cli-s18.test.ts
  test/slowest-cli-s14.test.ts` and report/summary/CI/email/history bytes
  unchanged; run `npm run typecheck`, `npm run lint`, `npm run hygiene`.
- [x] 3.7 TDD-Red A4: add `test/render/render-cleanups.test.ts` (or extend
  existing render/text tests) asserting `firstLine` behavior from
  `src/text.ts` (LF, CRLF, no newline, empty, whitespace trim), shared
  `isRecord` export from `src/validation.ts` (objects accepted, arrays
  included for shared guard, legacy guard still rejects arrays),
  `STATUS_CLASSES` typed `Record<ReportStatus, string>` with `unknown`
  fallback semantics, and the updated `report-status` black-box guard tests
  without importing `REPORT_STATUS_SET` (missing exports → Red compile);
  include a source assertion that `src/report/status.ts` no longer exports the
  set and still has its JSDoc and that `src/render/incident.ts`/`triage.ts`
  share `firstLine` while markup byte tests stay green.
- [x] 3.8 Implementer A4: apply `B-081` typed map + corrected stale comment
  (run `npm run typecheck` and `npm run lint`; if type-aware lint flags
  `?? 'unknown'` as unnecessary on the typed lookup, use
  `Object.hasOwn(STATUS_CLASSES, status) ? STATUS_CLASSES[status] : 'unknown'`
  for identical runtime output and NO new inline `oxlint-disable` — the
  suppression map is pinned), `B-082` private set + JSDoc and test rewrite,
  `firstLine` sharing in `src/text.ts`, shared inclusive `isRecord` in
  `src/validation.ts` for baseline/history/trends (legacy array-excluding
  guard untouched), remove the `positiveLine` export from
  `src/report/model.ts` and use `positiveInteger` directly in `model.ts` and
  `render/format.ts`. Verify the new cleanups test,
  `test/report-status.test.ts`, `test/legacy.test.ts`,
  `test/parser-properties-s22.test.ts`, render incident/triage/trends tests,
  golden/byte suites and `npm run lint` / `npm run hygiene` green.
- [x] 3.9 TDD-Red internal moves + root ratchet: add
  `test/tooling/module-layout.test.ts` asserting
  `src/report/result-message.ts`, `src/report/artifacts.ts`,
  `src/report/attempt-diagnostics.ts`, `src/cli/capabilities.ts` and
  `src/cli/warnings.ts` exist, their old root paths are absent, the final
  20-entry `src/` root allowlist is enforced with sorted unique entries and
  no new file was added under `src/render/`; verify the Red failure (files
  still at root).
- [x] 3.10 Implementer internal moves: `git mv` the five modules, update
  their internal imports and re-relativize imports in every moved `src/`
  module and every `src/`/`test/` importer still at the `test/` root. In
  `src/report/types.ts` change `'../attempt-diagnostics.js'` to
  `'./attempt-diagnostics.js'` (and update other importers to the moved
  paths). Remove the five moved root entries from `rootEntries.src` in
  `scripts/size-ratchet-allowlist.json` in the same commit (stale root entries
  are advisory only, but prune them now) and update any `overLimit` entry for
  a moved over-limit file (none of these five is over-limit). Run `oxfmt` on
  touched files and apply the mandatory format-pin rule: run `npm run
  hygiene`, check every `overLimit` file's physical lines `<= maxLines`, and
  if formatting pushed a pinned file above its pin compact imports or
  redundant blank lines (preserving titles and assertions), never raising
  `maxLines` or bypassing with comments. Update `docs/ARCHITECTURE.md`
  references only in Slice 5. Verify `npm run typecheck`, `npm run lint`, `npm
  run lint:dead`, `test/tooling/module-layout.test.ts`, full relevant unit
  suites (report, input, render, cli, compat), `npm run hygiene` exit 0; the
  four parity-consuming suites (currently at root paths
  `test/build-parity.test.ts`, `test/compat-cjs.test.ts`,
  `test/package-manifest.test.ts`, `test/display-uri-hardening-s9.test.ts`)
  are expected to fail on stale parity pins until Slice 5 while all other
  suites pass. Commit locally with explicit staging (logical commits,
  message prefix `refactor:`/`chore:` with `Refs #44`, no push).
- [x] 3.11 Slice 2 handover: run `npm run build` and compare the three public
  declaration hashes, `report.sha256`, summary/CI/email/history hashes,
  characterization/golden pins and all four bundle sizes against the old
  values/2% ceilings; record measurements in `gate-evidence.md`. Only VERIFY
  that `src/input/playwright.ts` and `src/report/model.ts` are already absent
  from the `overLimit` allowlist (removed in the 3.2/3.4 commits) and that
  `npm run hygiene` exits 0; confirm only the four expected stale-parity
  suites fail and record that list. Commit locally with explicit staging; no
  push.

## 4. Slice 3 — helper moves, workflow split, unit test domain moves

- [x] 4.1 TDD-Red layout and split contracts: extend
  `test/tooling/governance-rules.test.ts` with tracked-tree assertions (no
  unit `*.test.ts` or helper `.ts` at `test/` root, domain folders present,
  non-e2e helpers in `test/helpers/`, e2e-local helpers under `test/e2e/`,
  fixtures unchanged under `test/fixtures/**`, e2e specs under `test/e2e/`,
  Playwright config/knip recursive globs unchanged) and add failing contract
  assertions for the planned workflow helper modules
  `test/helpers/workflow/{source,yaml,scan,queries,policy,samples}.js` and
  the six planned `test/tooling/workflow-config*.test.ts` files (including
  three scanner files reopening `describe('workflow contract scanner')`).
  Verify the Red failures and record the existing workflow test
  title/`it(`/`expect(` assertion inventory (97 `it` blocks: 26 + 46 + 17 + 8)
  for parity.
- [x] 4.2 Implementer helper moves, workflow helper split AND workflow-config
  test split in one ordered subsequence (one logical commit, or ordered
  commits with `npm run hygiene` green after each; `git mv` keeps history):
  1. FIRST split `test/workflow-config.test.ts` (while
     `workflow-config-helpers.ts` is still one module) into the six files
     directly under `test/tooling/` per the design table:
     `workflow-config.test.ts` (1–423), `workflow-config-scanner.test.ts`
     (424–1026, first 13 `it` blocks), `workflow-config-scanner-shapes.test.ts`
     (1027–1907, next 14), `workflow-config-scanner-secrets.test.ts`
     (1908–2867, remaining 19), `workflow-config-codeql.test.ts` (2869–3151)
     and `workflow-config-attestation.test.ts` (3152–3601). Each of the three
     scanner files reopens `describe('workflow contract scanner')` so full
     test titles are preserved; move `fixtureFile` and `compliantWorkflow`
     out of the describe body into `test/helpers/workflow/samples.ts` and
     import them in the scanner files. Remove `test/workflow-config.test.ts`
     from `rootEntries.test` and its 3,601 `overLimit` entry in the same
     step.
  2. THEN `git mv` the 16 non-workflow root helper files to `test/helpers/`,
     split `test/workflow-config-helpers.ts` into
     `test/helpers/workflow/{source,yaml,scan,queries,policy}.ts` and
     `samples.ts` without changing the YAML `parseDocument`/duplicate-key/
     anchor/merge/comment scanner semantics, and update all helper importers.
     Remove `test/workflow-config-helpers.ts` (1,692) from `overLimit` and all
     16 moved helpers from `rootEntries.test` in the same step. Update the
     six workflow test files to import from the specific workflow modules
     (all are under 1200 hard) and `test/helpers/workflow/samples.js`. Update
     `test/scorecard-workflow.test.ts` (still at root; pinned at 1,981) to
     import from `source`, `queries`, `policy` (+ `type WorkflowJob` from
     `source`) as compact imports; after `oxfmt` apply the mandatory
     format-pin rule: its formatted line count must stay `<= 1,981` — compact
     imports/redundant blank lines preserving titles and assertions, NEVER
     raise `maxLines`, NEVER bypass with comments. Helper-internal URLs use
     `../fixtures/` and the workflow modules use
     `new URL('../../..', import.meta.url)` for repo root. Keep
     `test/e2e/helpers.ts` in place (509 lines, hard 600, no growth target).
  3. Run `oxfmt` on touched files, apply the format-pin rule, and verify
     `npm run hygiene` exits 0; verify `npm run typecheck`, `npm run lint`,
     `npx knip`, and `npx vitest run test/tooling/workflow-config*.test.ts
     test/scorecard-workflow.test.ts` green; preserve every workflow title,
     fixture and assertion (compare sorted title multiset and
     `it(`/`expect(` counts before/after, no weakening/skipping); helper
     files stay <=600 hard (target <=400 soft where possible). Commit locally
     with explicit staging before 4.3.
- [x] 4.3 Implementer unit domain moves with the deterministic TypeScript-AST
  codemod:
  1. Move the remaining 196 root unit tests into the mapped folders from
     design using `git mv` (the 6 workflow split files already live under
     `test/tooling/`; the 197 original tests are all accounted for).
  2. Apply the design codemod rules with the installed `typescript` AST
     (`ts.createSourceFile`): rewrite ONLY AST module-specifier positions:
     real import/export declarations, literal dynamic imports,
     `ts.ImportTypeNode` literals (`typeof import('...')`, including in
     generic type arguments) and string-literal module arguments to
     `vi.mock`/`vi.doMock`/`vi.unmock`/`vi.doUnmock`/`vi.importActual`/
     `vi.importMock` (32 relative mock specifiers in 15 root tests, e.g.
     `vi.mock` of `../src/render/report.js` becomes `../../src/render/report.js`
     after the move); never regex over raw text (leave strings like
     `test/compat-cjs.test.ts:301-307` `'./summary.js'`/`'./input/load.js'`
     and `test/tooling-config.test.ts:1399` `'./measured.ts'` untouched);
     resolve `.js` specifiers to `.ts`/`.tsx`/`.cts`/`index.ts` twins via
     `ts.resolveModuleName` or equivalent candidates; fail hard on genuinely
     unresolvable relative imports (file + specifier); handle path bases
     (`repoRoot` in 12 root tests, the workflow helper and
     `test/tooling-config.test.ts:15` becomes `new URL('../..',
     import.meta.url)`; `test/s28-dependency-pins.test.ts:12`
     `path.resolve(import.meta.dirname, '..')` → `'..', '..'` at
     `test/tooling/`; `test/logo-child.ts` and
     `test/display-uri-perf-child-s9.ts` add `'..'` before `'src'` at
     `test/helpers/`); handle `new URL(..., import.meta.url)` static and
     dynamic template paths and multiline calls by static-prefix resolution
     without requiring `${...}` targets to exist; handle relative
     string-literal `readFileSync`/`existsSync`/`readDoc`/`readText` args; rewrite
      indirect fixture object-property literals in
      `test/messages-producers.test.ts:15,20` (`path: './fixtures/messages/...'`)
      to `'../fixtures/messages/...'` at its mapped `test/input/` path.
     Update `src` module import targets in moved tests. Update
     `test/tooling-config.test.ts` (now `test/tooling/tooling-config.test.ts`):
     suppression map paths for all moved test files, the `i18n:check` pin,
     the missing probe path (unchanged
     `test/__tolkira_missing_probe__.test.ts`) and the smoke probe path:
     replace `test/smoke.test.ts` with `test/render/smoke.test.ts` AND rename
     the local `matched` variable to `hit` on lines 1367–1371 so the line
     stays at 75 columns and the file stays at 1,451 formatted lines.
     Update `package.json` `i18n:check` to
     `vitest run test/i18n/i18n-catalog.test.ts`.
  3. Update `scripts/size-ratchet-allowlist.json`: remove all remaining
     test-root entries (`rootEntries.test` becomes `[]`; `rootEntries.src`
     stays the 20 final entries) and update ALL 12 remaining over-limit unit
     test paths from root to their mapped domain paths with the SAME
     `maxLines` ceilings (never raise): `test/input/playwright.test.ts` 2191,
     `test/summary/summary-details.test.ts` 2177,
     `test/report/display-uri-hardening-s9.test.ts` 2069,
     `test/input/parser-properties-s22.test.ts` 2053,
     `test/tooling/scorecard-workflow.test.ts` 1981,
     `test/tooling/visual-gallery-s27.test.ts` 1788,
     `test/report/model.test.ts` 1665, `test/cli/cli-execute.test.ts` 1503,
     `test/tooling/tooling-config.test.ts` 1451,
     `test/tooling/bench-compare.test.ts` 1399, `test/ci/ci.test.ts` 1258,
     `test/input/featureless-messages-s8.test.ts` 1243. (The 13th initial
     over-limit unit path, `test/workflow-config.test.ts` at 3,601, was
     already split into six `test/tooling/workflow-config*.test.ts` files and
     removed from `overLimit` in task 4.2, together with
     `test/workflow-config-helpers.ts`; it never lands as a 3,601 pinned file
     at the new path, so only the 12 remaining paths are remapped here.)
     Lower a `maxLines` if a file's new
     formatted count is lower, or keep the initial ceiling; never exceed it.
     After `oxfmt` on changed files apply the mandatory format-pin rule: run
     `npm run hygiene`, every `overLimit` file physical lines `<= maxLines`,
     compact imports/redundant blank lines instead of raising pins, never add
     new inline `oxlint-disable` comments.
  4. Post-codemod verification immediately in this task: `npx tsc --noEmit`,
     `npm run lint`, `npm run format:check`, `npm run hygiene`, grep checks in
     the moved folders for stale single-level bases (`import.meta.dirname, '..')`
     without a following `'..'` or `new URL('../src/` inside `test/<domain>/`),
     unrebased mock specifiers starting with `'../` (or `"../`) in
     `vi.mock`/`vi.doMock`/`vi.unmock`/`vi.importActual`, unrebased
     `typeof import('../` type imports, and leftover `path: './fixtures/`
     literals in moved domain tests such as
     `test/input/messages-producers.test.ts` (expect 0 matches each), and
     confirm `test/fixtures/**` has zero diff. Run the full unit suite
     with `npx vitest run --reporter=json`: compare the sorted multiset of
     test full titles (file path stripped) before vs after the move — must be
     identical (every moved title exactly once); relative to the task 1.3
     baseline the only additions are the 7 enumerated new test files
     (`test/tooling/size-ratchet.test.ts`,
     `test/tooling/governance-rules.test.ts`,
     `test/report/report-facts.test.ts`,
     `test/input/playwright-split.test.ts`,
     `test/cli/cli-options-execute.test.ts`,
     `test/render/render-cleanups.test.ts`,
     `test/tooling/module-layout.test.ts`). Vitest `include` is
     `test/**/*.test.ts` (recursive; covers subfolders). `dist/` is unchanged
     from Slice 2, so the full run must show ONLY the 4 expected
     stale-parity-pin files failing (`test/tooling/build-parity.test.ts`,
     `test/compat/compat-cjs.test.ts`,
     `test/tooling/package-manifest.test.ts`,
     `test/report/display-uri-hardening-s9.test.ts`) and ZERO other failures.
     Run `test/tooling/governance-rules.test.ts`, typecheck, lint, lint:dead,
     format check, assets and hygiene; commit locally with explicit staging
     before 4.4.
- [x] 4.4 Slice 3 handover: verify layout tests green, `rootEntries.test`
  empty, `rootEntries.src` exactly the 20 final entries and `overLimit`
  exactly the 14 final entries (2 src + 12 unit tests) with every `maxLines`
  `<=` its initial ceiling; record unit title-multiset evidence in
  `gate-evidence.md`; commit any remaining explicit paths (`test: reorganize
  test layout and split workflow tests (#44)`); no push.

## 5. Slice 4 — e2e splits and canonical render byte pins (B-084)

- [x] 5.1 Record e2e pre-split evidence again if not already fresh:
  `npx playwright test --list --reporter=json` parsed to the sorted multiset
  of `[projectName, describeChain..., testTitle]` (strip `file:line:col`)
  plus per-project totals (870 tests in 38 files), runtime machine/worker
  data, current e2e helper sizes; verify `test/e2e/helpers.ts` is at or below
  600 lines (509) and the target split count is 43 spec files (4 original
  specs → 9 files).
- [x] 5.2 Extract shared e2e helper modules
  (`test/e2e/ui-audit-s26-helpers.ts`, `baseline-filter-helpers.ts`,
  `incident-helpers.ts`, `slowest-helpers.ts`) with test fixtures/builders
  moved out of the specs, keeping every current spec green on Chromium and
  each helper <=600 hard (target <=400 soft). After extraction, immediately
  update each of the four e2e `overLimit` entries to the new `maxLines`
  ceilings (equal to the new physical count for specs still >1000 — i.e.
  at or above the new physical count and never above the previous pin;
  never lower below the current count and never raise above the previous pin;
  remove any spec now <=1000 - `slowest.spec.ts` is expected to drop at/below
  1000 and its entry removed) in
  the same step, run `oxfmt` + the mandatory format-pin rule, and run `npm
  run hygiene`. Verify the four specs still collect the same title multiset
  and `test/e2e/helpers.ts` did not grow (<=509 target, hard 600).
- [x] 5.3 Split e2e contract: verify the collected title multiset/count
  checks before the split and confirm the target filenames are not yet
  present; then split `test/e2e/ui-audit-s26.spec.ts` into
  `ui-audit-s26-search.spec.ts`, `ui-audit-s26-deeplink.spec.ts` and
  `ui-audit-s26-deeplink-reveal.spec.ts` with this exact fixture partition:
  - `ui-audit-s26-search.spec.ts`: source lines 488–676 (search/URL-state)
    and 1809–1982 (cleanup/static); `beforeAll` builds `whitespace`,
    `whitespaceStatic`, `germanWhitespace`, `tagReport`, `capReport`,
    `baselineReport` (line 1901 uses `baselineReport`).
  - `ui-audit-s26-deeplink.spec.ts`: lines 678–1335
    (focus/incident/hash/filter/back/hashchange); `beforeAll` builds
    `deepReport`, `baselineReport`, `tagReport` (line 909 uses `tagReport`).
  - `ui-audit-s26-deeplink-reveal.spec.ts`: lines 1459–1558 and 1639–1769
    (rich attachment/reveal/hostile/overflow/hash-preservation); `beforeAll`
    builds `deepReport`, `baselineReport` (line 1558 uses `baselineReport`;
    lines 1639/1736/1769 use `deepReport`; lines 1459, 1504 and 1676 build
    local reports inline).
  Each `beforeAll` builds ONLY fixtures referenced by its tests and its
  `afterAll` removes exactly those; no split spec references an unbuilt
  fixture; move every describe wrapper and block modifier. Verify each file
  <=1000 hard, collected title multiset identical, no duplicate expensive
  report build beyond the documented partition (`deepReport` in deeplink +
  reveal; `baselineReport` in all three), remove the old allowlist entry and
  run `npx playwright test --list --reporter=json` plus `npm run hygiene`.
- [x] 5.4 Split `baseline-filter.spec.ts` into `baseline-filter.spec.ts` +
  `baseline-filter-incident.spec.ts`, `incident.spec.ts` into
  `incident.spec.ts` + `incident-toggle.spec.ts`, and `slowest.spec.ts` into
  `slowest.spec.ts` + `slowest-filters.spec.ts` using the planned fixture
  partition (each `beforeAll` builds only fixtures referenced by its tests);
  preserve `test.describe` wrappers, `test.use`, `test.slow`,
  `test.setTimeout`/`test.skip` modifiers and every test title. Verify each
  file <=1000 hard, `npx playwright test --list --reporter=json` reports the
  identical project-qualified title multiset, 870 tests in **43** files
  (38 - 4 + 9), remove the three allowlist entries (any still present after
  5.2), and run `npm run hygiene`.
- [x] 5.5 TDD-Red B-084: add canonical option-variant rows to
  `test/render/render-characterization.test.ts` covering all
  `CHUNK_OPTION_CASES` exactly once (rename `CHUNK_OPTION_MATRIX` →
  `CHUNK_OPTION_CASES` in `test/helpers/chunk-fixtures.ts` and both consumer
  files `test/render/render-chunks.test.ts` and
  `test/cli/report-chunks-cli.test.ts`); the canonical option rows use the
  `'Chunk parity'` title and the option construction (`static`, `locale`,
  `history`, `baseline`) matching the former `CHUNK_OPTION_MATRIX` loop (NOT
  `'Characterization'`); introduce missing `test/helpers/asset-pins.ts`
  import in `test/render/render-baseline-filter.test.ts`,
  `test/render/slowest-s14.test.ts` and
  `test/render/render-incident-html.test.ts` (Red compile) and update
  `test/helpers/chunk-fixtures.ts` to drop `sha256` fields while keeping
  option cases. Implementer: move the 10 option hashes into the canonical
  table (2 new static `expect(` lines: row-coverage assertion + per-row hash
  assertion), keep `render-golden` snapshots and chunk/CLI equality
  assertions, drop exactly the 3 duplicate `row.sha256` static `expect(`
  lines (`test/render/render-chunks.test.ts` line 176;
  `test/cli/report-chunks-cli.test.ts` lines 109 and 111 — net −1 static
  `expect(` line), share `CLIENT_SCRIPT_SHA256`/`REPORT_CSS_SHA256` via the
  asset-pins module. Verify every pinned hash value is preserved (21
  canonical rows + asset pins), no hash coverage dropped, the render suites
  pass, and record before/after static `expect(` counts in
  `gate-evidence.md` with the B-084 delta.
- [ ] 5.6 Run the full browser suite on Chromium, Firefox and WebKit and
  record wall clock + per-test duration sum + per-project
  passed/skipped/failed totals on the same machine/workers vs the task 1.3
  baseline; any >20% wall-time increase on the same host/workers stops the
  slice for the coordinator (investigate/write up, do not silently accept);
  verify 870 tests in 43 files collected, identical project-qualified title
  multiset and no skipped/silent test loss; commit locally with explicit
  paths (`test(e2e): split oversized specs and consolidate render byte pins
  (#44)`); no push.

## 6. Slice 5 — parity re-pin, docs, full gate, reviews and evidence

- [ ] 6.1 Build and record the new bundle sizes vs old 495,890 / 422,077 /
  18,696 / 300 and the 2% ceilings (505,807 / 430,518 / 19,069 / 306); if
  any exceeds, diagnose/shrink before continuing. Run post five-run build
  wall-time median and compare with baseline (<=1.2x recorded). Verify all
  report/summary/CI/email/history/characterization/golden/public declaration
  hashes still equal baseline.
- [ ] 6.2 Guarded parity re-pin: BEFORE
  `npm run parity:update -- "--baseline=structure ratchet over 0.9.1 on 0.9.0 release baseline 2b57000"`,
  record the 3 current `publicDeclarationHashes` values and current
  `report.sha256` (`b4418979...`) from
  `test/fixtures/build/parity.json`. Run `parity:update`, then
  programmatically diff `parity.json` and assert those 4 values are
  byte-identical to before — if any changed, STOP and report (never overwrite
  `EXPECTED_PUBLIC_HASHES` or `EXPECTED_REPORT_SHA256`). Verify `parity.json`
  invariants: declaration set equals the exact set emitted by a single
  `tsc -p tsconfig.build.json` pass and equals `declarationHashes` keys;
  `declarationCount` equals that set's size; `tarballEntries` equals actual
  `npm pack --dry-run --json --ignore-scripts` output with 0 `.map`;
  `distEntries` equals local `dist/` (declarations + 4 JS bundles + 3 maps);
  baseline string contains `2b57000` and `0.9.0`; `update-build-parity.mjs`
  wrote ONLY `parity.json`. Then update constants from the freshly measured
  `parity.json` (never force the design sanity estimate): in
  `test/tooling/build-parity.test.ts` (`EXPECTED_MANIFEST_SHA256`,
  `declarationCount`/`declarationHashes`, `distEntries`/`tarballEntries`
  lengths, non-map dist/tarball counts, the `.d.ts` count assertion,
  `expectedPreChangeBytes` and ceilings); in `test/compat/compat-cjs.test.ts`
  the packed/dist counts; in `test/tooling/package-manifest.test.ts` rename
  the stale `97-entry` test title to `rejects packed source maps and accepts
  the map-free parity list` and replace hardcoded `78`/`97` length assertions
  with values derived from `parity.json` (the 12-file `distFiles` sample
  stays because none of its paths disappears; if one did, replace it from
  `parity.json` `distEntries`; exact count pins live in
  `build-parity.test.ts`); in
  `test/report/display-uri-hardening-s9.test.ts` the declaration/dist/tarball
  counts, the manifest prefix regex (today `/^d94aa702/`, replace with the
  first 8 hex characters of the new measured
  `declarationManifest.sha256`) and bundle ceilings, keeping
  `dist/display-path.d.ts` prefix `/^24047463/` and the three public hashes
  unchanged. Keep `test/tooling/package-pdf.test.ts` and
  `test/tooling/report-surfaces.test.ts` unchanged unless their checks depend
  on counts. Grep only the four post-move pin files for exact old count
  assertion patterns (`toHaveLength(81|97|78|74)`, `toBe(74|81|97|78)`,
  `78-entry`, `97-entry`, `^d94aa702`) — no broad count grep. Run those four
  suites green.
- [ ] 6.3 Update documentation and comments: `docs/ARCHITECTURE.md` module tree
  (facts/types, Playwright split modules, CLI options, moved internal
  modules), test layout and size table, moved test paths and canonical
  characterization note; `docs/BACKLOG.md` current closure notes for B-051,
  B-079, B-081, B-082, B-084 and allowlist follow-up; `CONTRIBUTING.md` moved
  test paths and dependency rule; `AGENTS.md` only if stale paths remain.
  Update stale comments/script references: `src/render/third-party-notice.ts:3`
  (`test/third-party-notice.test.ts` → `test/render/third-party-notice.test.ts`,
  comment-only; run build/parity check) and
  `scripts/update-build-parity.mjs:5` (`test/build-parity.test.ts` →
  `test/tooling/build-parity.test.ts`). Check `docs/AGENT-INTERFACE.md` and
  other packed docs only if a grep finds moved internal paths. Do NOT rewrite
  historical entries in `docs/CHANGELOG.md`, `docs/research/**` or historical
  dated blocks of `docs/BACKLOG.md` / `docs/DROP-IN-VALIDATION.md`. Verify doc
  tests and `npm run hygiene` pass (no absolute home paths); targeted grep
  finds no moved-path reference in current packed docs/AGENTS/CONTRIBUTING.
- [ ] 6.4 Run the full local gate and DROP-IN validation: `npm run hygiene`,
  `npm run check` (typecheck, lint, knip, format, build, coverage), `npm run
  test:e2e` (Chromium/Firefox/WebKit, existing viewports incl. 320px/200%
  text), `npm run package:check` (measured map-free entries, 0 `.map`,
  publint/attw) and `npm run release:housekeeping`; record results. DROP-IN:
  because the input adapter (`src/input/playwright.ts`), compat shim import
  (`src/compat/cucumber-html-reporter.ts`) and report model/render modules are
  touched, run the five packed host rows (or re-use the documented local
  pinned host input corpora in `%TEMP%` exactly like the 0.9.1 pre-tag matrix)
  for the five pinned hosts — Seed-Test
  `ce2cad890bfda23f49cb9b2c47182f49df846f20`, `@cucumber/cucumber@13.3.0`,
  `debs-obrien/playwright-movies-app`
  `5d2cdf08e12a454132b6c86b3f72718d257ca460`, PetClinic
  `500158f732419217507c7656904b8e6aa1bcc0d6`, `cucumber-jvm-examples`
  `f71480fba12239cc10c8d1a87fab69cfcf31686c` — comparing summary/static/default
  outputs against the pre-change baseline build (committed `main` parent) for
  byte identity; record host/pin/result plus packed tarball bytes/SHA-256
  under release-pinned npm 12.2.3 (record host-default npm smoke version and
  any variance if tested; npm 10.8.2 is not required or installed). Run the
  five packed host rows by default; use the written byte-identity exception
  instead ONLY if the coordinator surfaced this choice to the maintainer and
  the maintainer explicitly approved the exception (either recorded at 1.2 or
  at latest before 6.4), with that explicit approval recorded in
  `pir-dxr-evidence.md` — do not treat the 1.2 'option' approval alone as
  exception approval. Strict OpenSpec validation for this change is the
  coordinator's step.
- [ ] 6.5 Finalize `gate-evidence.md` (after 6.4) with every result verified
  against command output: actual measured parity inventory
  (declarations/dist/tarball counts, manifest hash prefix), bundle sizes and
  ceilings, build wall-time medians, packed tarball bytes/SHA-256 under npm
  12.2.3 and host-default npm (version noted) vs 416,596 B baseline and 10%
  limit, unit title-multiset evidence (baseline + exactly the 7 enumerated
  new contract test files; workflow split preserves titles), Playwright
  870 tests in 43 spec files with identical project-qualified title multiset
  and per-project passed/skipped/failed totals vs baseline, e2e runtime
  before/after, assertion inventory evidence for workflow/e2e splits and
  B-084 (3 duplicate `row.sha256` lines removed, 2 canonical lines added,
  net −1 static `expect(`), DROP-IN host rows/pins/results or the written
  maintainer-approved byte-identity exception, and `release:housekeeping`
  result.
- [ ] 6.6 Blind reviewer batch over the full diff: SCR, CR, DAR, STR, PCA, SEC
  and **PSA** (`AGENTS.md`/`CONTRIBUTING.md` edits); CMP is explicitly not
  triggered (zero user-facing report feature; report markup/CSS/client bytes
  unchanged), MKT applies only before a public release, and UXR/ILA
  applicability notes are recorded. Record findings/verdicts in
  `review-evidence.md`; a separate Fixer worker resolves every blocker and
  every finding is fixed, filed or recorded, then re-run the affected checks;
  no worker pushes or archives.
- [ ] 6.7 Slice 5 local commit and final coordinator handover packet: stage
  explicit paths (including `test/fixtures/build/parity.json`, the four
  post-move parity-pin test files, `package.json`, updated docs/scripts/comment
  files, `pir-dxr-evidence.md`, `gate-evidence.md` and `review-evidence.md`),
  run `npm run format:check` and `npm run hygiene`, and commit locally
  (`chore(build): re-pin declarations and finalize structure ratchet (#44)` —
  no push, no `Co-authored-by`). Confirm `git status` clean, all slice commits
  local only, `npm run hygiene` and `npm run check` green, reviews PASS and
  `gate-evidence.md` / `review-evidence.md` / `pir-dxr-evidence.md` complete;
  coordinator pushes once green and confirms CI (including the executed
  `e2e-macos` job). Workers never write `Closes #44` / `Fixes #44`; the
  coordinator closes issue #44 only at release closeout after merge and green
  CI (or on maintainer release approval), never automatically from a commit
  title, and archives this change when `npm run check` proves no docs tests
  bind to the change folder.

## Workflow follow-up

- Coordinator runs PIR/DXR and obtains explicit maintainer spec approval
  before any implementation worker starts; pushes the approval record and
  then updates issue #44 label from `accepted` to `ready-for-agent` (removing
  `accepted`).
- Workers never push, close issues, archive, merge, tag, stage or publish;
  coordinator pushes the green series to `main` once and confirms CI
  (including the executed `e2e-macos` job) is green.
- Maintainer decides at release approval whether the next version is 0.9.2
  (patch) or 0.10.0 (minor); no tag, stage or publish happens without
  explicit per-version approval. No version bump is part of implementation.
- After green main (and the release decision/closeout per maintainer
  preference), coordinator closes issue #44 and archives this OpenSpec change
  once `npm run check` proves no docs tests bind to the change folder.
