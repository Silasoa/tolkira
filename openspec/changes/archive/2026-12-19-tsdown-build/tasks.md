# Tasks

Each task is a small vertical slice of at most about 2 hours. Implementation
starts only after the user approves this change and runs as a TDD-Red worker
then the implementer; no production code is written during spec authoring.
Decisions D1-D5 in `proposal.md` must be confirmed before implementation.

## 1. Approval, reviews and baseline evidence

- [x] 1.1 Resolve D1-D5 with the user: exact tsdown version/development Node
  floor, parity scope/declaration approach, revert handling, build-time and
  bundle-size budgets, and host-validation approach. Record the answers in
  `proposal.md`/`design.md` if they change the proposed defaults.
- [x] 1.2 Run PIR + DXR blind over `proposal.md`,
  `specs/test-infrastructure/spec.md`, `design.md` and these tasks; fold
  blockers into the spec before any production code. Confirm the hybrid
  declaration decision (or the approved relaxation), the retained esbuild
  devDependency, unchanged package metadata/schemas/report bytes and the
  no-version-bump/no-release boundary.
- [x] 1.3 Capture the pre-change baseline on the 2026-12-19 reference host
  (Windows 11 Pro 10.0.26300, Node v26.15.1, npm 10.8.2; or the agreed host):
  record the sorted 81 `dist` relative paths, 74 declaration hashes and
  manifest hash (POSIX-normalized relative paths, sorted `<path> <sha256>`
  lines joined by newline, no trailing newline, UTF-8 SHA-256), 19 root/docs +
  100 tarball entries (baseline label: 0.8 working tree at `8379a83`, version
  literal still `0.7.1`; released 0.7.1 recorded 99 entries), the four JS
  bundle sizes, and the median of five `npm run build` wall times. Store the
  fixture as `test/fixtures/build/parity.json` with no local paths or
  hostnames. No production code change.

## 2. Red (TDD-Red worker)

- [x] 2.1 Add `test/build-parity.test.ts` reading
  `test/fixtures/build/parity.json`: exact 81-file `dist` set, declaration
  manifest hash `29f165e7...` (algorithm above), public hashes (`index.d.ts`
  `24f07109...`, compat `.d.ts` `cfc76693...`, compat `.d.cts`
  `eaf9f492...`), built-artifact report bytes (invoke the built CLI or packed
  bin on `test/fixtures/legacy/happy.json` with
  `--title Characterization` and assert the report SHA-256 is
  `d941cd76accfc56927ecc68d4c548d2c4fdebcc9b5f80b72070246a7868b3701`),
  CLI-only `#!/usr/bin/env node` first line exactly once, three `.js.map`
  validity/sources/`sourcesContent` and no `.cjs.map`/`.d.ts.map`, import
  audit (runtime deps + `playwright-core` only, compat `../index.js` and
  `./cucumber-html-reporter.js` literals, no chunks, no build-tool/src
  imports, no bundled runtime deps), bundle-size ceilings and no legal-marker
  comments. Tests pin the bundle-size ceilings, not wall-time medians (those
  live in the gate record). Built checks skip cleanly only when `dist/` is
  absent; the gate builds before tests. Confirm the test fails for the current
  esbuild tree on config/build assertions and later catches intentional drift.
- [x] 2.2 Add the build-parity fixture expectations to
  `test/tooling-config.test.ts`: exact `tsdown` `0.23.10` dev pin and retained
  `esbuild` pin; `build` script string; no `postbuild`/`prepack`; unchanged
  `package:check`/`prepublishOnly`; import/inspect `tsdown.config.mjs` for the
  four entries, ESM/CJS formats, Node/node22 target, dist/src, `fixedExtension:
  false`, `minify: false`, `clean: false`, CLI-only banner, `dts: false`,
  `exports: false`, sourcemaps per job, runtime/peer externals and compat
  relative externals; `tsconfig.build.json` include `.ts`/`.cts` and
  declaration-only flags; old build files absent. Keep existing config/script
  pins green.
- [x] 2.3 Update the affected existing test sources without weakening
  assertions: `test/package-pdf.test.ts` reads `tsdown.config.mjs` to assert
  `playwright-core` and compat `../index.js` external (keep declaration and
  missing-engine smoke pins); `test/compat-cjs.test.ts` updates its
  "esbuild bundles" title/comment and extends the existing pack test to
  assert the exact 100 tar entries / 81 `dist` files and no unexpected path,
  normalizing both npm 10 array and npm 12 object-keyed `npm pack --json`
  shapes (for example via `Object.values`/`packEntries`) so the exact assertion
  cannot silently skip; keep the pack-disabled stage-publish fallback.
  Run these alongside the new tests and record the Red failures.
- [x] 2.4 Confirm the existing report characterization hashes, goldens,
  attachment/baseline/history/CI/email/manifest/capabilities tests and the
  browser suite stay untouched; no Red test may weaken or delete an existing
  assertion. Record the Red run (failed tests and intended missing behavior).

## 3. Implementation (Implementer)

- [x] 3.1 Add `tsdown` exactly `0.23.10` to devDependencies and update
  `package-lock.json` (lockfile-resolved; no runtime/peer/dependency change).
  Tasks 3.1–3.3 form one single migration commit and must not be committed
  separately.
  Keep `esbuild` `^0.28.2` for assets/tests. Run `npm ci` clean; confirm
  `test/package-pdf.test.ts`, `test/report-surfaces.test.ts` and the dev-pin
  tests remain consistent.
- [x] 3.2 Add `tsdown.config.mjs` with the four JS jobs from `design.md` §2.3:
  explicit runtime externals plus `playwright-core`, exact relative external
  specifiers for compat ESM/CJS, fixed extension false, Node target/platform,
  unminified, clean false, no dts/exports/package lint, CLI banner only,
  sourcemaps for the three ESM jobs only, and a narrowed handling of the known
  `.cts` `COMMONJS_VARIABLE_IN_ESM` warning. Verify emitted file names, imports
  and absence of chunks; make the config-based tests green.
- [x] 3.3 Replace the build wiring: `package.json` `build` becomes
  `npm run clean && npm run assets && tsdown && tsc -p tsconfig.build.json`;
  remove `postbuild`; keep `package:check`, `prepublishOnly`, `check` and
  other scripts unchanged; do not add `prepack`. Update
  `tsconfig.build.json` include to `src/**/*.ts` and `src/**/*.cts`; delete
  `esbuild.mjs`, `tsconfig.compat-cjs.json` and `scripts/copy-compat-cjs.mjs`.
  Verify one declaration pass emits all 74 declarations byte-identically and
  the build succeeds with no unexplained warnings.
- [x] 3.4 Make parity tests green and pin the final evidence: 81 dist files,
  100 tarball entries, 74 declaration hashes/manifest, three public hashes,
  built CLI report hash (`d941cd76...`), shebang/source-maps/import audit,
  bundle-size ceilings and recorded pre/post five-run build-time medians
  within the approved budget (tests pin the ceilings; medians go in the gate
  record). Confirm `test/package-pdf.test.ts`
  and `test/compat-cjs.test.ts` pass against the built tree; update `knip.json`
  only if the new config/script requires an explicit entry (never ignore a real
  runtime dependency or add an undocumented ignore).
- [x] 3.5 Verify behavior and security boundaries on the built artifacts:
  `node dist/cli.js --help`, `--version`, minimal fixture report/summary to a
  temp path, missing optional `playwright-core` PDF exit 1 smoke, compat
  ESM/CJS fixture paths, dynamic import literal, no build-tool/runtime
  dependency leakage, and report output equals the pinned pre-change hashes
  and goldens. Build and smoke a packed working-tree tarball
  (`TOLKIRA_PACK_DIR` temp directory) without committing it: match the CI
  package smoke (installed bin `--help` contains `Usage: tolkira`; minimal
  fixture report `test/fixtures/legacy/minimal.json` with title
  `Package smoke test`) and record the packed-smoke report SHA-256.

## 4. Documentation and evidence

- [x] 4.1 Update docs: `docs/ARCHITECTURE.md` build/tooling section,
  `playwright-core` external line (~line 400) and exact dev-pin list
  (~lines 944-946, adding tsdown 0.23.10); ADR 0002 amendment; ADR 0007
  `playwright-core` external line (~line 27); `README.md` development Node
  line (~lines 727-728, Node 22.12 -> 22.18); `CONTRIBUTING.md` development
  Node floor (approved D1 value, proposed 22.18+; note tsdown's exact engines
  range `^22.18.0 || ^24.11.0 || >=26.0.0` excludes early 24.x and Node 23/25
  while admitting 26+ including odd lines above 26) and build note;
  `docs/DROP-IN-VALIDATION.md` exception or host row record (approved D5);
  `docs/BACKLOG.md` B-072 status/evidence and
  deferred PCA/host notes. Keep `docs/research/*` historical and do not add a
  changelog release line or version bump.
- [x] 4.2 Record in the change gate record: reference host, Node/npm/tsdown
  versions including lockfile-resolved tsdown subtree versions (nested
  `rolldown@1.5.1`, `rolldown-plugin-dts@0.31.3`, not the root `rolldown@1.2.19`),
  the exact `tsdown` `0.23.10` pin, pre/post five-run build wall-time medians
  with the post median ≤1.2× pre-change, bundle sizes/deltas, declaration
  manifest/public hashes, tarball entry count and set proof, built CLI and
  packed-smoke report SHA-256, CLI/package smoke and gate results. Commit no
  generated dist, tarball, local path, hostname or temporary file; run
  `npm run hygiene`.

## 5. Reviews, gate and archive

- [x] 5.1 Run independent blind reviewers in parallel with spec/design + diff
  only: SCR, CR, DAR, STR and SEC (new dev dependency/build scripts/runtime
  surface). Record PCA applicability (not mandated; build-only, counter reset
  by B-056); do not run CMP/UXR/ILA/PSA (not applicable) or MKT (release-only).
  Fold findings through a separate fixer, re-run the gate and re-review
  affected reviewers; no finding is dropped silently.
- [x] 5.2 Run `npm run hygiene`, `npm run check`, `npm run package:check` and
  the full `npm run test:e2e` browser gate (Chromium, Firefox, WebKit;
  320/390/768/1024/1440 px and 320 px at 200 % text zoom) green. Verify all
  report characterization hashes (eleven SHA-256 literals), goldens and
  existing suites unchanged, and the built CLI report hash; run the packed
  CLI smoke as CI does (installed bin `--help`; minimal-fixture report via the
  installed package's `dist/cli.js`) and record its report SHA-256; package metadata fields
  unchanged; no version bump, tag, stage or publish.
- [x] 5.3 After user approval of the implemented change, the coordinator
  syncs specs and archives the change. Workers never archive, close issues,
  tag, stage or publish. Revert remains the single migration commit revert
  selected in D3 (all wiring, config deletion and old-file deletion; `git
  revert 509b69b` restores the old build while the docs commit `7934825` and
  the Red tests from `99c2e6e` remain in the tree and would need their own
  revert/retire).

## Gate and review record (2026-12-19)

- Approval: spec `3da87d4` (D1-D5 approved); PIR/DXR completed before code.
  Red `99c2e6e`: 4 files, 74 tests, 12 failed / 62 passed; contract in
  `red-run.md`. Migration `509b69b` (tasks 3.1-3.3 in one commit: wiring,
  config, lockfile and old-file deletions); docs commit `7934825`; fixer round
  follows. No version bump, tag, stage or publish.
- Reference host: Windows 11 Pro 10.0.26300, Node v26.15.1, npm 10.8.2.
- Dependency: `tsdown` `0.23.10` exact in `package.json` and
  `package-lock.json`; lockfile-resolved nested `rolldown@1.5.1` and
  `rolldown-plugin-dts@0.31.3` under `tsdown`, root `rolldown@1.2.19`
  unchanged; `esbuild` `^0.28.2` retained; runtime dependencies, optional peer
  and `engines.node >= 22` unchanged; clean `npm ci` (180 packages, 0
  vulnerabilities).
- Build wall time (re-measured 2026-12-19 after fixer on the reference host).
  Rule: one untimed warmup `npm run build`, then five timed runs; each timed
  run starts from a clean `dist/` because `npm run build` begins with `npm run
  clean` (cold dist, warm OS/Node caches after the warmup; no other jobs
  running), and wall time includes the full `npm run build` invocation (assets,
  tsdown, one tsc declaration pass). Exact PowerShell command from the repo
  root:

  ```powershell
  npm run build *> $null
  if ($LASTEXITCODE -ne 0) { throw 'warmup build failed' }
  $samples = 1..5 | ForEach-Object {
    $sw = [System.Diagnostics.Stopwatch]::StartNew()
    npm run build *> $null
    if ($LASTEXITCODE -ne 0) { throw 'build failed' }
    $sw.Stop()
    [math]::Round($sw.Elapsed.TotalSeconds, 3)
  }
  ```

  Pre-change (`99c2e6e` worktree with the same `node_modules`): 2.162 / 2.100
  / 2.110 / 2.272 / 2.256 s, median **2.162 s**. Post-change: 1.827 / 1.783 /
  1.807 / 1.839 / 1.823 s, median **1.823 s** (0.843x; budget <= 1.2x). An
  earlier post batch under transient host load (2.013-2.787 s) was discarded
  and pre/post re-measured back-to-back; the earlier pre-fixer probe recorded
  ~2.03 s pre / 1.671 s post.
- Bundles: `dist/index.js` 370,611 B (-12,749 B / -3.33 %, ceiling 391,027);
  `dist/cli.js` 423,054 B (-14,212 B / -3.25 %, ceiling 446,011);
  `dist/compat/cucumber-html-reporter.js` 18,349 B (-441 B / -2.35 %, ceiling
  19,165); `dist/compat/cucumber-html-reporter.cjs` 300 B (-257 B / -46.14 %,
  ceiling 568). No chunks; no build warnings (narrow
  `COMMONJS_VARIABLE_IN_ESM` suppression on the CJS job only).
- Parity: `dist` 81 files = 74 declarations + 4 JS bundles + 3 ESM maps; all
  74 declaration hashes and manifest `29f165e7...` byte-identical; public
  hashes `dist/index.d.ts` `24f07109...`, compat `.d.ts` `cfc76693...`,
  compat `.d.cts` `eaf9f492...`; built CLI report for
  `test/fixtures/legacy/happy.json` with title `Characterization` SHA-256
  `d941cd76...`; packed tarball 100 entries (19 root/docs + 81 `dist`, exact
  set); packed smoke: installed bin `--help` contains `Usage: tolkira`,
  minimal-fixture report title `Package smoke test` 72,199 B SHA-256
  `1a7d1e486450fc6bc2799b4888e5b5576771eb85f051c13dd1933084e6f3c73b`;
  missing-PDF-peer exit 1 guidance smoke OK.
- Gates: `npm run check` green (i18n, assets, typecheck, lint, knip, format,
  build, coverage: 124 files / 2,503 passed / 47 skipped; coverage 95.34 /
  88.76 / 96.94 / 96.62; targeted Red suite 4 files / 74 passed);
  `npm run hygiene` ok; `npm run package:check` green (publint --strict, attw
  all good, 100 entries); `npm run test:e2e` green (528 tests: 518 passed / 10
  skipped; Chromium, Firefox, WebKit; viewports 320/390/768/1024/1440 px plus
  320 px at 200 % text zoom).
- D5: build-only DROP-IN exception recorded in `docs/DROP-IN-VALIDATION.md`;
  full five-row matrix reruns at the next release. PCA not mandated
  (build-only; counter reset by B-056). Tests pin bundle-size ceilings only;
  wall-time medians recorded here.
- Review round 1 (blind, spec + diff): SCR PASS (1 Low), CR PASS (3 Low),
  DAR FAIL (2 Medium + 3 Low), STR FAIL (1 High + 7 Low), SEC PASS (no
  findings). Fixer round applied all findings: checked `parity:update`
  generator (`scripts/update-build-parity.mjs`) + re-baseline/retire rule;
  exact build-wall record; asset-generator wording and ADR 0002 list and
  byte-identity fix; accurate Node floor attribution and engine gloss; task ticks;
  tests tightened (`sourcesContent` equals the real source file, structured
  tsdown externals/plugins/`suppressWarnings`, package-pdf structured config,
  package-derived runtime externals) and `parity:update` pinned;
  `openspec/config.yaml` stack updated; revert note for `7934825` and the Red
  tests. Re-review pending.
- Fixer gates (2026-12-19): `npm run check` green (124 files / 2,504 passed /
  47 skipped; coverage 95.34 / 88.76 / 96.94 / 96.62; targeted parity/tooling/
  pdf/compat suite 4 files / 75 passed); `npm run hygiene` ok (1,031 files /
  688 commits); `npm run package:check` green (publint --strict, attw all good,
  100 entries). Browser e2e not rerun: no `src/`, report or emitted output
  changed after the recorded green e2e run (528 tests: 518 passed / 10
  skipped).
- Re-review round 2 (2026-12-19): SCR PASS, CR PASS, DAR PASS (confirmed after
  `4c29d36`), STR PASS, SEC PASS. Round-2 doc sync `4c29d36`; CI run 50432679088
  on `4c29d36` green (all jobs). Task 5.1 complete; task 5.3 open for the
  user's merge/archive approval. Revert path is a single `git revert 509b69b`; the
  docs commit `7934825`, the fixer commits `741cd34`/`f71020b` (which touch
  `tsdown.config.mjs`, `package.json` (`parity:update`), tests and add
  `scripts/update-build-parity.mjs`) and the Red tests `99c2e6e` remain in
  the tree and need their own revert/retire; resolving the modify/delete
  conflict on `tsdown.config.mjs` is required if a fully green old tree is
  wanted.
