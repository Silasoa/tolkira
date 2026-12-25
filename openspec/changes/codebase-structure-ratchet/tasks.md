# Tasks

Worker handover rule (applies to every task below): workers run as the AGENTS
TDD pair (TDD-Red, then Implementer) on one sequential slice at a time; each
worker commits locally only with explicit path staging, never pushes, never
adds `Co-authored-by`, never uses model names in files, never weakens, skips
or deletes a Red test, and runs `npm run hygiene` before every commit. The
coordinator's configured subagent model is chosen at dispatch time, not in
this document. Full `npm run check` includes build-parity pins that are
intentionally re-pinned only in Slice 5; intermediate local commits run the
targeted gate list (`npm run hygiene`, typecheck, lint, knip, format check,
assets, relevant unit suites and a temporary local build byte comparison) and
the full `npm run check` must be green after Slice 5 before any push/merge.

## 1. Governance, linkage, review and baseline evidence

- [ ] 1.1 Confirm planning state before code: repository on `main` at
  `848e458`, clean tree, tag `v0.9.1` at `1a6cf42` untouched; record that
  GitHub issue #44 already exists (no new tracking issue) and that its label
  stays `accepted` until maintainer spec approval, switching to
  `ready-for-agent` only after approval. Verify with `git status`, `git
  rev-parse v0.9.1`, `gh issue view 44 --repo Silasoa/tolkira
  --json title,labels,state`.
- [ ] 1.2 Run PIR and DXR blind reviews over this proposal, spec deltas and
  design; record findings, resolutions, reviewer verdicts and the explicit
  maintainer spec approval (including the zero-behavior scope, 97→105
  tarball entry decision, 82 declarations, workflow-config test split and
  allowlist exceptions) in
  `openspec/changes/codebase-structure-ratchet/pir-dxr-evidence.md`. No
  production code, TDD-Red tests, moves or code changes start before this
  file records PASS plus approval.
- [ ] 1.3 Capture the pre-change baseline evidence before any code edit, in
  `openspec/changes/codebase-structure-ratchet/gate-evidence.md`: build once
  and record the three public declaration SHA-256 hashes, built CLI report
  SHA-256 (`b4418979...`, legacy happy `--title Characterization`), all 21
  characterization/chunk hashes, both golden files, summary/CI/email/history
  hashes, `CLIENT_SCRIPT`/`REPORT_CSS`/`BASELINE_SCRIPT`/`BASELINE_CSS`
  hashes and lengths, bundle sizes, packed tarball bytes, five-run build
  wall-time median, `npx playwright test --list` collected count (870 in 38
  files) with sorted title list, collected Vitest total/titles, and e2e
  baseline wall clock plus sum of per-test durations (machine, OS, Node,
  Playwright versions, worker count, exact command). Verify every recorded
  number by re-reading the artifact/test output.
- [ ] 1.4 Verify the pre-change gate is green on `main` with `npm run
  hygiene`, `npm run check`, `npm run test:e2e`, `npm run package:check` and
  `npm run release:housekeeping`; record results (or note that later slices
  use targeted gates while parity pins stay stale until Slice 5). Verify
  `test/fixtures/**` tracked paths equal the baseline list (`git status`
  clean after commands and no fixture path changes).

## 2. Slice 1 — deterministic ratchet and governance rules first

- [ ] 2.1 TDD-Red: add `test/tooling/size-ratchet.test.ts` covering the
  physical-line formula (LF, CRLF, missing trailing newline, empty file),
  every threshold class at soft-1/soft/soft+1 and hard-1/hard/hard+1, new
  root file rejection, stale root allowlist entry rejection, over-limit
  allowlist exact-pin/growth/shrink/stale-under-hard cases, duplicate entries
  and generated-source/fixture exemptions, plus a real-tree hygiene
  integration expectation. Add `test/tooling/governance-rules.test.ts`
  asserting AGENTS/CONTRIBUTING state KISS/DRY/SOLID/YAGNI, split-by-seam,
  deep modules/no pass-through wrappers, the layout and ratchet thresholds,
  the new-dependency approval + alternatives rule and the current-stable
  currency coexistence; add exact sorted runtime, peer and dev dependency
  name-set guards (a synthetic new package name must fail). Verify the Red
  run fails for missing `scripts/size-ratchet.mjs`, allowlist data and docs
  rules (record failures).
- [ ] 2.2 Implementer: add pure `scripts/size-ratchet.mjs`
  (`LINE_LIMITS`, `countLines`, `evaluateSizeRatchet`), add
  `scripts/size-ratchet-allowlist.json` with the initial root allowlists
  generated from `git ls-files src test` single-segment paths (25 src,
  214 test) and the initial 22-entry over-limit list measured at this commit
  with exact line pins, wire it into `scripts/check-hygiene.mjs` without
  changing the `FORBIDDEN_TOOL_DIRS` import, and keep exit 0 on the clean
  tree. Verify `npx vitest run test/tooling/size-ratchet.test.ts` and `npm
  run hygiene` pass; confirm existing `test/release-housekeeping.test.ts`
  and `test/tooling-config.test.ts` hygiene expectations stay green.
- [ ] 2.3 Update `AGENTS.md` (code-health, split-by-seam/deep-module,
  test-layout, ratchet thresholds/allowlist and dependency-approval rules)
  and `CONTRIBUTING.md` (new-dependency approval + alternatives mirrored
  beside the existing currency/Dependabot section, no ignore-rule conflict).
  Verify `npx vitest run test/tooling/governance-rules.test.ts` and the doc
  tests pass; verify `npm run hygiene` reports no absolute home path in the
  new docs (keep doc tests green).
- [ ] 2.4 Run `npm run hygiene`, `npm run typecheck`, `npm run lint`,
  `npm run lint:dead`, `npm run format:check`, `npm run assets` and the
  relevant ratchet/governance/tooling unit tests; stage explicit paths and
  commit locally (`test(hygiene): add deterministic size ratchet and
  governance rules (#44)`). Verify `git show --stat` contains only the
  expected files and no push occurred.

## 3. Slice 2 — `src/` internal refactors, seams and moves

- [ ] 3.1 TDD-Red A1: add `test/report/report-facts.test.ts` importing
  `../../src/report/facts.js` (missing → Red) and pinning status mapping
  (`unknown` fallback), duration rounding/bounds (undefined, NaN, negative,
  sub-ms rounding), empty counts, `countStatus` totals/buckets, scenario
  worst-status including empty results and `outlineCoordinate` (`#a.b`); add
  a structural assertion that `src/report/types.ts` exists and
  `src/report/model.ts` uses the shared facts/types without re-export
  pass-through. Verify Red failure.
- [ ] 3.2 Implementer A1: create `src/report/facts.ts` and
  `src/report/types.ts`; re-export `StatusCounts` from `src/summary.ts` so
  `dist/index.d.ts` stays identical; update `model.ts`, `summary.ts`,
  `index-run.ts` `exampleCoordinateFor`, `render/format.ts`,
  `render/incident.ts`, `render/scenarios.ts` and all `report/model.js` type
  importers to `report/types.js`. Verify `npx vitest run
  test/report/report-facts.test.ts test/report-status.test.ts
  test/model.test.ts test/model-summary-cross-check.test.ts
  test/render-characterization.test.ts test/render-golden.test.ts
  test/render-incident-html.test.ts test/summary.test.ts
  test/summary-details.test.ts` green; run a temporary build and confirm
  public declaration hashes, report SHA and summary hashes equal baseline.
- [ ] 3.3 TDD-Red A2: add `test/input/playwright-split.test.ts` asserting
  `src/input/playwright/{types,validate,paths,attachments,plan}.ts` exist and
  are each <=600 physical lines, entry `src/input/playwright.ts` still
  exports `parsePlaywrightJson` and option/result types, and the validation /
  attachment-root / linear `rootPattern` guards are present; update
  `test/root-pattern-redos-s28.test.ts` to read
  `src/input/playwright/paths.ts` and `test/path-identity.test.ts` to read
  `src/input/playwright/attachments.ts`. Verify Red failure (missing files).
- [ ] 3.4 Implementer A2: split Playwright into the five internal modules
  and entry per design, preserving export surface, error strings, envelope
  order, budget order, skip/retry marks, containment guards and the linear
  root pattern; update internal/test importers via the module map. Verify
  `npx vitest run test/input/playwright.test.ts
  test/input/playwright-attachment-roots.test.ts
  test/input/playwright-retry-evidence.test.ts
  test/input/playwright-source-line.test.ts
  test/input/playwright-grouping-s13.test.ts
  test/input/root-pattern-redos-s28.test.ts test/path-identity.test.ts
  test/parser-properties-s22.test.ts` green, files stay below 600 soft, and
  report/summary hashes are unchanged via temporary build.
- [ ] 3.5 TDD-Red A3: update CLI tests to import `planOptions` /
  `CliOptionsResult` from `../src/cli/options.js` (missing → Red) and add
  `test/cli/cli-options-execute.test.ts` pinning that every write wrapper
  keeps its exact message (`Cannot write report/PDF/email/CI output/index to
  <file> (CODE)`, `Cannot write manifest to <file>` without code suffix),
  render-error and cause behavior, manifest artifact order in summary and
  generate modes, index artifact order with manifest last, and unchanged
  manifest JSON bytes. Verify Red failure.
- [ ] 3.6 Implementer A3: extract `src/cli/options.ts` (`CliOptions`,
  `CliOptionsResult`, `fail`, `fromError`, `planOptions`), keep `planCli`
  and `CliPlan` in `plan.ts`; merge execute write wrappers via one
  message-preserving helper, dedupe manifest artifact loops with
  `fileArtifactsFor`/`writeManifestFor` and reuse it in `indexArtifactsFor`;
  keep `CliPlan.json` and `CliPlan.writes` (findings: no production reader,
  both asserted by plan-shape/write-order tests; documented in design).
  Verify `npx vitest run test/cli-execute.test.ts test/cli-plan.test.ts
  test/cli-plan-options.test.ts test/cli-plan-paths.test.ts
  test/cli-attachment-roots.test.ts test/cli-index-paths.test.ts
  test/cli-gate.test.ts test/cli-details.test.ts
  test/email-errors-cli-s16.test.ts test/email-limit-cli-s15.test.ts
  test/pdf-format-cli-s17.test.ts test/pdf-header-cli-s18.test.ts
  test/slowest-cli-s14.test.ts` and report/summary/CI/email/history bytes
  unchanged.
- [ ] 3.7 TDD-Red A4: add `test/render/render-cleanups.test.ts` (or extend
  existing render/text tests) asserting `firstLine` behavior from
  `src/text.ts` (LF, CRLF, no newline, empty, whitespace trim), shared
  `isRecord` export from `src/validation.ts` (objects accepted, arrays
  included for shared guard, legacy guard still rejects arrays), `STATUS_CLASSES`
  typed `Record<ReportStatus, string>` with `unknown` fallback, and the
  updated `report-status` black-box guard tests without importing
  `REPORT_STATUS_SET` (missing exports → Red compile); include a source
  assertion that `src/report/status.ts` no longer exports the set and still
  has its JSDoc and that `src/render/incident.ts`/`triage.ts` share
  `firstLine` while markup byte tests stay green.
- [ ] 3.8 Implementer A4: apply `B-081` typed map + corrected stale comment,
  `B-082` private set + JSDoc and test rewrite, `firstLine` sharing in
  `src/text.ts`, shared inclusive `isRecord` in `src/validation.ts` for
  baseline/history/trends (legacy array-excluding guard untouched), remove
  the `positiveLine` export from `src/report/model.ts` and use
  `positiveInteger` directly in `model.ts` and `render/format.ts`. Verify the
  new cleanups test, `test/report-status.test.ts`, `test/legacy.test.ts`,
  `test/parser-properties-s22.test.ts`, render incident/triage/trends tests
  and all byte/golden suites green.
- [ ] 3.9 TDD-Red internal moves + root ratchet: add
  `test/tooling/module-layout.test.ts` asserting
  `src/report/result-message.ts`, `src/report/artifacts.ts`,
  `src/report/attempt-diagnostics.ts`, `src/cli/capabilities.ts` and
  `src/cli/warnings.ts` exist, their old root paths are absent, the final 20
  entry root allowlist is enforced and no new file was added under
  `src/render/`; verify the Red failure (files still at root).
- [ ] 3.10 Implementer internal moves: `git mv` the five modules, update
  their internal imports and every `src/`/`test/` importer (use the mapped
  re-relativization for moved test files still at `test/` root), remove the
  moved root entries from `scripts/size-ratchet-allowlist.json`; update any
  `docs/ARCHITECTURE.md` references only in Slice 5. Verify `npm run
  typecheck`, `npm run lint`, `npm run lint:dead`, `test/tooling/module-layout.test.ts`,
  full relevant unit suites (report, input, render, cli, compat), and
  `npm run hygiene` with updated allowlists.
- [ ] 3.11 Slice 2 handover: run `npm run build` and compare the three public
  declaration hashes, `report.sha256`, summary/CI/email/history hashes,
  characterization/golden pins and all four bundle sizes against the old
  values/2% ceilings; record measurements in `gate-evidence.md`. Remove
  `src/input/playwright.ts` and `src/report/model.ts` from the over-limit
  allowlist (if not already removed) and confirm `npm run hygiene` exits 0;
  commit locally with explicit staging (split the A1–A4 and move commits
  logically, message prefix `refactor:`/`chore:` with `Refs #44` and change
  reference; no push).

## 4. Slice 3 — helper moves, workflow helper split, unit test domain moves

- [ ] 4.1 TDD-Red layout and split contracts: extend
  `test/tooling/governance-rules.test.ts` with tracked-tree assertions (no
  unit `*.test.ts` or helper `.ts` at `test/` root, domain folders present,
  helpers in `test/helpers/`, fixtures unchanged under `test/fixtures/**`,
  e2e specs under `test/e2e/`, Playwright config/knip recursive globs
  unchanged) and update workflow test imports to the planned
  `test/helpers/workflow/{source,queries,policy}.js` modules (missing → Red).
  Verify the Red failures and record the existing workflow test
  title/`it(`/`expect(` assertion inventory for parity.
- [ ] 4.2 Implementer helper moves and workflow split: `git mv` the 16
  non-workflow root helper files to `test/helpers/`, split
  `test/workflow-config-helpers.ts` into
  `test/helpers/workflow/{source,yaml,scan,queries,policy}.ts` and
  `samples.ts` without changing the YAML `parseDocument`/duplicate-key/
  anchor/merge/comment scanner semantics, update all helper importers and
  helper-internal fixture URLs (`../fixtures/`), keep `test/e2e/helpers.ts`
  in place. Verify workflow-config and scorecard-workflow helper-dependent
  suites run (via root test files until 4.3 moves them), `npx knip` and
  `npx vitest run test/workflow-config.test.ts
  test/scorecard-workflow.test.ts` green, and helper files stay <=600 hard
  (target <=400 soft where possible).
- [ ] 4.3 Implementer unit domain moves with the deterministic codemod:
  move all 197 unit tests into the mapped folders from design using `git mv`;
  apply the documented relative-specifier and `new URL(...)`/template-literal
  re-relativization (including `readDoc`/`readText` helpers, `repoRoot`
  declarations and fixture URLs) and update moved `src` module import targets;
  update `package.json` `i18n:check` to
  `vitest run test/i18n/i18n-catalog.test.ts`; update
  `test/tooling/tooling-config.test.ts` suppression map, i18n pin and
  vitest smoke/missing-probe paths without growing its line count; update
  `scripts/size-ratchet-allowlist.json` removing all moved test-root entries
  and updating the 12 remaining over-limit test paths (keep exact pins or
  lower only); ensure `test/` root allowlist is empty. Verify
  `test/tooling/governance-rules.test.ts`, `npm run typecheck`, `npm run
  lint`, `npm run lint:dead`, `npm run format:check`, `npm run assets`,
  `npm run hygiene`, and a unit test run whose collected total equals the
  baseline moved tests plus the documented new tests; confirm
  `test/fixtures/**` has zero diff.
- [ ] 4.4 Implementer workflow-config test split: split
  `test/workflow-config.test.ts` (now under `test/tooling/`) into the six
  planned files with shared samples; preserve every `it` title, fixture and
  assertion (compare sorted title multiset and `it(`/`expect(` counts
  before/after; no weakening/skipping). Remove the workflow test/helper
  over-limit allowlist entries; verify the split `test/tooling/workflow-config*.test.ts`,
  `scorecard-workflow.test.ts`, `release-workflow.test.ts` pass and all
  files are under 1200 hard; run `npm run hygiene`.
- [ ] 4.5 Slice 3 handover: run the targeted gate list, verify layout test
  green and root allowlists empty/shrunk, commit locally with explicit paths
  (`test: reorganize test layout and split workflow tests (#44)`); no push.

## 5. Slice 4 — e2e splits and canonical render byte pins (B-084)

- [ ] 5.1 Record e2e pre-split evidence again if not already fresh
  (`npx playwright test --list` title multiset 870/38 files, runtime
  machine/worker data, current e2e helper sizes); verify `test/e2e/helpers.ts`
  is at or below 600 lines.
- [ ] 5.2 Extract shared e2e helper modules
  (`test/e2e/ui-audit-s26-helpers.ts`, `baseline-filter-helpers.ts`,
  `incident-helpers.ts`, `slowest-helpers.ts`) with test fixtures/builders
  moved out of the specs, keeping every current spec green on Chromium and
  each helper <=600 hard. Verify the four specs still collect the same
  titles and `test/e2e/helpers.ts` did not grow.
- [ ] 5.3 Split e2e contract: verify the collected title multiset/count
  checks before the split and confirm the target filenames are not yet
  present; then split `ui-audit-s26.spec.ts` into
  `ui-audit-s26-search.spec.ts`, `ui-audit-s26-deeplink.spec.ts` and
  `ui-audit-s26-deeplink-reveal.spec.ts` with the fixture partition, moving
  describe wrappers and every block modifier. Verify each file <=1000 hard,
  no duplicate expensive report build beyond the documented partition, and
  all titles preserved; remove the old allowlist entry.
- [ ] 5.4 Split `baseline-filter.spec.ts` into `baseline-filter.spec.ts` +
  `baseline-filter-incident.spec.ts`, `incident.spec.ts` into
  `incident.spec.ts` + `incident-toggle.spec.ts`, and `slowest.spec.ts` into
  `slowest.spec.ts` + `slowest-filters.spec.ts` using the planned fixture
  partition; preserve `test.describe` wrappers, `test.use`, `test.slow`,
  `test.setTimeout`/`test.skip` modifiers and every test title. Verify each
  file <=1000 hard, collected total 870 with same sorted title multiset,
  remove the three allowlist entries, and run `npx playwright test --list`.
- [ ] 5.5 TDD-Red B-084: add canonical option-variant rows to
  `test/render/render-characterization.test.ts` covering all
  `CHUNK_OPTION_CASES` exactly once; introduce missing
  `test/helpers/asset-pins.ts` import in `render-baseline-filter.test.ts`,
  `slowest-s14.test.ts` and `render-incident-html.test.ts` (Red compile) and
  update `chunk-fixtures.ts` to drop `sha256` fields while keeping option
  cases. Implementer: move the 10 option hashes into the canonical table,
  keep `render-golden` snapshots and chunk/CLI equality assertions, share
  `CLIENT_SCRIPT_SHA256`/`REPORT_CSS_SHA256` via the asset-pins module.
  Verify every pinned hash value is preserved (21 canonical rows + asset
  pins), no hash coverage dropped, and the render suites pass.
- [ ] 5.6 Run the full browser suite on Chromium, Firefox and WebKit and
  record wall clock + per-test duration sum on the same machine/workers vs
  Slice 1 baseline; investigate/write up any >20% increase, verify 870
  tests collected and no skipped/silent test loss; commit locally with
  explicit paths (`test(e2e): split oversized specs and consolidate render
  byte pins (#44)`); no push.

## 6. Slice 5 — parity re-pin, docs, full gate, reviews and evidence

- [ ] 6.1 Build and record the new bundle sizes vs old 495,890 / 422,077 /
  18,696 / 300 and the 2% ceilings (505,807 / 430,518 / 19,069 / 306); if
  any exceeds, diagnose/shrink before continuing. Run post five-run build
  wall-time median and compare with baseline (<=1.2x recorded). Verify all
  report/summary/CI/email/history/characterization/golden/public
  declaration hashes still equal baseline.
- [ ] 6.2 Run
  `npm run parity:update -- "--baseline=structure ratchet over 0.9.1 on 0.9.0 release baseline 2b57000"`;
  verify `parity.json` contains 82 declarations (81 `.d.ts` + 1 `.d.cts`),
  89 `dist` entries, 105 tarball entries with zero `.map`, unchanged public
  declaration hashes and report SHA, and new measured bundle ceilings. Update
  count/hash/ceiling pins in `test/tooling/build-parity.test.ts`,
  `test/compat/compat-cjs.test.ts`,
  `test/tooling/package-manifest.test.ts` and
  `test/report/display-uri-hardening-s9.test.ts` (keep
  `dist/display-path.d.ts` hash prefix and public hashes); run those suites
  green and grep tests/scripts for stale `97`, `74`, `81`, `78` counts.
- [ ] 6.3 Update documentation: `docs/ARCHITECTURE.md` module tree
  (facts/types, Playwright split modules, CLI options, moved internal
  modules), test layout and size table, moved test paths and canonical
  characterization note; `docs/BACKLOG.md` closure notes for B-051, B-079,
  B-081, B-082, B-084 and allowlist follow-up; `CONTRIBUTING.md` moved test
  paths and dependency rule; stale comments/script references (e.g.
  `scripts/update-build-parity.mjs`). Verify doc tests and `npm run hygiene`
  pass (no absolute home paths); `git grep` finds no moved-path reference in
  packed docs/AGENTS/CONTRIBUTING.
- [ ] 6.4 Write `gate-evidence.md` with: actual final counts/pins, bundle
  sizes and ceilings, build wall-time medians, tarball bytes vs 416,596 B
  baseline and 10% limit, collected unit total change (baseline + new
  contract tests) and Playwright 870 count/title parity, e2e runtime before/
  after, assertion inventory evidence for workflow/e2e/B-084 splits, and
  `release:housekeeping` result. Verify every figure against command output.
- [ ] 6.5 Run the full local gate: `npm run hygiene`, `npm run check`
  (typecheck, lint, knip, format, build, coverage), `npm run test:e2e`
  (Chromium/Firefox/WebKit, existing viewports incl. 320px/200% text),
  `npm run package:check` (105 entries, 0 `.map`, publint/attw),
  `npm run release:housekeeping`; record results. Run relevant
  `docs/DROP-IN-VALIDATION.md` host rows for the internal input-adapter and
  compat-shim changes or record a written maintainer-approved exception in
  `gate-evidence.md` with byte-identity evidence; strict OpenSpec validation
  for this change is the coordinator's step.
- [ ] 6.6 Blind reviewer batch over the full diff: SCR, CR, DAR, STR, PCA and
  SEC (hygiene/CI scripts/security tests touched); include browser-test
  evidence for UXR when the report shell is untouched (no markup/CSS diff)
  and ILA/PSA applicability note. Record findings/verdicts in
  `review-evidence.md`; a separate Fixer worker resolves every blocker and
  finding is fixed, filed or recorded, then re-run the affected checks; no
  worker pushes or archives.
- [ ] 6.7 Final coordinator handover packet: confirm `git status` clean, all
  slice commits local only, `npm run hygiene` and `npm run check` green,
  reviews PASS and `gate-evidence.md`/`review-evidence.md`/
  `pir-dxr-evidence.md` complete; coordinator pushes once green.

## Workflow follow-up

- Coordinator runs PIR/DXR and obtains explicit maintainer spec approval
  before any implementation worker starts; updates issue #44 label to
  `ready-for-agent` only then.
- Workers never push, close issues, archive, merge, tag, stage or publish;
  coordinator pushes the green series to `main` once and confirms CI
  (including the executed `e2e-macos` job) is green.
- Maintainer decides at release approval whether the next version is 0.9.2
  (patch) or 0.10.0 (minor); no tag, stage or publish happens without
  explicit per-version approval. No version bump is part of implementation.
- After green main (and the release decision/closeout per maintainer
  preference), coordinator closes issue #44 and archives this OpenSpec change
  once `npm run check` proves no docs tests bind to the change folder.
