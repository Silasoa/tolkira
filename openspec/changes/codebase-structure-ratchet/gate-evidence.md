# Gate evidence — codebase-structure-ratchet (#44)

Baseline tree: `main` at `3dee7d4` (`docs(openspec): record maintainer spec
approval for structure ratchet (#44)`), clean working tree before any
production/test change. All measurements below were captured on that tree with
no `src/`, `test/`, `scripts/` or `package.json` edits. Gitignored working data
and extraction scripts live in `research-internal/structure-ratchet-baseline/`.

Machine/tool baseline: AMD Ryzen 5 5600 6-Core Processor (12 logical CPUs),
Windows 11 Pro `10.0.26300` (`win32`/`x64`), Node `v26.15.1`, npm `12.2.3`,
Playwright `1.66.1`, Vitest `5.1.2`, esbuild `0.28.2` (used only for the
temporary hash-verification bundle), oxfmt `0.84.0`.

## Task 1.3 — Pre-change baseline (commit `3dee7d4`)

### Public declarations, manifest, dist and parity

`npm run build` exit 0 (81 files in `dist/`, 74 declarations: 73 `.d.ts` + 1
`.d.cts`). `test/fixtures/build/parity.json` matches the measured build in
every field checked (`declarationCount`, all 74 `declarationHashes`,
`declarationManifest.sha256`, 81 `distEntries`, 3
`publicDeclarationHashes`, `report.sha256`, and all 4 bundle sizes).

| Public declaration | SHA-256 |
| --- | --- |
| `dist/index.d.ts` | `1a222efaa19b32559f98f3431dd4faccaaca251e91d3578c057034e7066c6d0d` |
| `dist/compat/cucumber-html-reporter.d.ts` | `cfc766937702a216ea5b566f73b3c5704a804b3ed2ff8f3091220d48bf43c723` |
| `dist/compat/cucumber-html-reporter.d.cts` | `eaf9f492d13e945e54972cedb884b6f757ee8a9edeebb70045afd27f4426f4bd` |

- `declarationCount`: **74**; full 74-entry `declarationHashes` map is in
  `research-internal/structure-ratchet-baseline/hashes-baseline.json` (equal
  to `parity.json`).
- `declarationManifest.sha256`: `d94aa702b79ef2dcaad0f8537bf5a31099d3af58d50543b7631f2509cf330192`
  (algorithm per `parity.json`: POSIX-normalized dist-relative paths, sorted
  `"<path> <sha256>"` lines joined by newline, no trailing newline, UTF-8).
- `distEntries`: 81 (74 declarations + 4 JS bundles + 3 `.js.map`); tarball
  entries: 97 with 0 `.map` packed.

### Built CLI report

Command (built CLI, output written to a temp dir outside the repo and deleted
after hashing):

```text
node dist/cli.js test/fixtures/legacy/happy.json --title Characterization --out <temp>/report.html
```

- Output size: **96,428 bytes**.
- SHA-256: `b4418979791fc19d392a0ee82e025f9e0d73b98dbf8adf8a89d1bf0b9cc204ad`
  (`EXPECTED_REPORT_SHA256`; equals `parity.json` `report.sha256` and the
  characterization `legacy happy` row).

### Characterization and chunk-option hashes (21 total)

Rendered title `Characterization`; fixture paths relative to `test/fixtures/`.
Matching pins in `test/render-characterization.test.ts`; actual output verified
by the passing test suites below.

| Fixture | Bytes | SHA-256 |
| --- | ---: | --- |
| `messages/screenshot.ndjson` | 104,508 | `2bd2dd92150954bdf379ccb03ff0054b73170c43136716b3962e8a57c50e06f8` |
| `messages/all-statuses.ndjson` | 91,084 | `e0f874b93b83510932dc31e5fc8224b37c1b14bab2a641266cbb23b3c82ae5fd` |
| `messages/empty-statuses.ndjson` | 79,916 | `87a1d2ef650ec65d9f86c4333fa7d66d72bf80141af2db68b79bfbde0a674149` |
| `messages/examples-tables.ndjson` | 97,838 | `92122f590dd14a3f093046c7645703e223beda04e8617577741e3b00751b261e` |
| `legacy/happy.json` | 96,428 | `b4418979791fc19d392a0ee82e025f9e0d73b98dbf8adf8a89d1bf0b9cc204ad` |
| `legacy/failed.json` | 99,661 | `8e6837159ba9d196be76945a66da8bbe8a615f6db0cafd751a2c45dfbaf0fb7d` |
| `playwright/real-run.json` | 116,111 | `cbc3c9c9fe9dc68aecb20286252b10d5ed85475f63e90a688ae37037cf75fd16` |
| `playwright/two-files.json` | 80,291 | `6c638526102b3984f5b5ac77de088611bae4bc97b9ceb5e3639a74a3d601c350` |
| `playwright/skipped-no-steps.json` | 82,612 | `2c4c9744fc4dcc02758e60787d49c8334f079bfbe15c8858ef734cb3dc5150a4` |

Additional characterization pins (2 of the 21):

- Outline summary minus example (`messages/examples-tables.ndjson`, bytes
  **6,152**, `JSON.stringify(summary, null, 2) + '\n'`):
  `88c7fb2528ac1647267ab8cc141ab5ad8427797aab87418480c7916a21d1c6b4`.
- Default two-run Trends HTML (`messages/screenshot.ndjson` with
  `history/two-runs.json`, title `Characterization`): 108,259 bytes, one
  `<main>`; SHA-256
  `c72ef3afe66fa43ae44821c98b7a64d69a02a9d84b57e7f89a1b0b202c9442cf`.

Chunk-option hashes (10 of the 21; `CHUNK_OPTION_MATRIX` in
`test/chunk-fixtures.ts`, rendered with title `Chunk parity`; all equal to
the matrix pins):

| Case | Fixture (under `test/fixtures/messages/`) | Options | Bytes | SHA-256 |
| --- | --- | --- | ---: | --- |
| default | `screenshot.ndjson` | none | 104,496 | `d0a91ae3f5692bfbd59efe47d8fb393cf57255e40f0de29c218eda44237c2794` |
| static | `screenshot.ndjson` | `static` | 81,696 | `d4a7cd4ca622ae0d32382a1c5be965f93203bf7a68e82ba4b18deefb5b0fee12` |
| German locale | `screenshot.ndjson` | `locale: 'de'` | 106,540 | `74ae11e4904ade9483c2c97579a47d2b8ffc6eaf686282510997b1741269eba9` |
| baseline | `screenshot.ndjson` | `baseline` | 109,929 | `d60835c0ed915ee48773f08214031bd0e5a4434948d1f1bb88a60126cb9218fb` |
| history and Trends | `screenshot.ndjson` | `history` | 108,247 | `f5a442486b2ddf5f6f14d283458c4454c82607bfb54bc416faa34ae7bf5d1d5a` |
| attachments | `attachments-presentation.ndjson` | none | 78,748 | `e6f474fd0c3f6d5a4919b8f05ad2b97cd45ef9fa5cbe67bd16c6a284a2560945` |
| empty run | `empty.ndjson` | none | 75,067 | `1d1349cf31a99a0c7f073ece8dda9e9921ffde27d6531708f687fd578906ba85` |
| static + locale | `screenshot.ndjson` | `static`, `locale: 'de'` | 83,429 | `d97ceea86f2417c199fb2f136ae9aead76b44bb11b024a7bb2ce1b7809134c60` |
| baseline + history | `screenshot.ndjson` | `baseline`, `history` | 113,680 | `c14921c18cef88ff132624e5b7d43b9eb94c73e018d7b23ee5e383c8b90137c2` |
| static + attachments | `attachments-presentation.ndjson` | `static` | 56,443 | `24f5c4d22f676a8d00a87fe03ac1755f332963193b17f67530b0f9f778176dbf` |

Targeted verification command (all pass, 9 files / 78 tests):

```text
npx vitest run test/render-characterization.test.ts test/render-golden.test.ts test/render-chunks.test.ts test/report-chunks-cli.test.ts test/render-incident-html.test.ts test/render-baseline-filter.test.ts test/slowest-s14.test.ts test/styles.test.ts test/build-parity.test.ts
```

### Golden HTML files

Both match freshly rendered output (`matchesRendered: true`) and
`test/render-golden.test.ts` passes.

| File | Bytes | SHA-256 |
| --- | ---: | --- |
| `test/fixtures/render-golden/minimal.html` | 74,756 | `2075faf37b2973c53e044f348779e69654ce0d407d6c2389a84381e5e11fe8e5` |
| `test/fixtures/render-golden/attachments-presentation.html` | 79,040 | `d493bdfe757cbf253d68f9cced310bb24b4f8f5c620ab5d01c2894ef1ae44113` |

### Summary, CI, email, manifest and history hashes

From `test/render-incident-html.test.ts` (`unchanged artifacts`, fixture
`messages/screenshot.ndjson`); independently recomputed equal and the test
suite passes.

| Artifact | Bytes | SHA-256 |
| --- | ---: | --- |
| summary JSON (`JSON.stringify(summary, null, 2) + '\n'`) | 1,519 | `09c4be0d7b20f5f9981521956e94d3b7cffc7a932856850090d49c3cce9b2da8` |
| CI markdown (`formatMarkdownSummary`) | 481 | `0897dcedd73399f5c24056d64c7e6b0c501349582434eec12095152a8137e8ca` |
| email (`now: 2026-01-01T00:00:00.000Z`) | 4,922 | `181a24b5bd5e9a79360c586000eceb5ac3b030786a82439669344c73cc3f0f17` |
| manifest (`run.json`, version `0.9.1`) | 791 | `352835b09fcde223112fbd6316846ab7654fd6d9c641353e89bda00b52fc3033` |
| history (`buildHistoryRun` title `Parity`, same timestamp) | 847 | `25b0d65a4d88d4b72086ddc602ecab4855919a2dd4a94f25dc4179950e6c3416` |

### Asset pins and lengths

`test/helpers/asset-pins.ts` does not exist at baseline (introduced in Slice 4);
current pins live in `test/render-baseline-filter.test.ts`,
`test/slowest-s14.test.ts` and `test/render-incident-html.test.ts`. Constants
were read from built/generated `src/render/client-bundle.ts` and
`src/render/styles.ts`; all values match those pins/ceilings and the `assets`
step output (`styles.ts 46074 + 1350 bytes`, `client-bundle.ts 17492 bytes
(budget 17500), baseline 3353 bytes (budget 6000)`).

| Constant | Characters | UTF-8 bytes | SHA-256 |
| --- | ---: | ---: | --- |
| `CLIENT_SCRIPT` | 17,492 | 17,492 | `68d10a207e1b519218acc68fcdc3234e4049cabaa4ae333872d3982451c45604` |
| `REPORT_CSS` | 46,074 | 46,074 | `45e9071847cc5be5ada5ed7cf61b1623bb39ea8a5cbf7732ba9827f9cc25c492` |
| `BASELINE_SCRIPT` | 3,353 | 3,353 | `90da237bb9ad652b65f4cfc700bb7bfb9070a332459fbdaa70f089570b6ef03b` |
| `BASELINE_CSS` | 1,350 | 1,350 | `adb8640706d16395ca56e66faf561ca3e706e51176051cc88c703753568062d1` |

### Runtime JS bundle sizes (vs pre-change and +2% ceilings)

| Bundle | Measured bytes | `preChangeBytes` | Ceiling `floor(old * 1.02)` |
| --- | ---: | ---: | ---: |
| `dist/cli.js` | 495,890 | 495,890 | 505,807 |
| `dist/index.js` | 422,077 | 422,077 | 430,518 |
| `dist/compat/cucumber-html-reporter.js` | 18,696 | 18,696 | 19,069 |
| `dist/compat/cucumber-html-reporter.cjs` | 300 | 300 | 306 |

### Packed tarball

Command: `npm pack --ignore-scripts --json --pack-destination <temp dir
outside repo>`; tarball deleted afterwards.

- File: `tolkira-0.9.1.tgz`; **418,338 bytes** (npm-reported `size` 418,338;
  97 entries); SHA-256
  `be9a59086f65ffe079c8ec6f87294019fd043fea0f8d57e125ecd9e7077a987d`;
  npm `12.2.3`.
- Housekeeping baseline is 416,596 B with a 10% growth limit (458,255.6 B);
  418,338 B is **+1,742 B (+0.42%)**, within the limit.

### Five-run build wall-time median

Command per run: `npm run build` (foreground, sequential, all exit 0).

| Run | Wall ms |
| --- | ---: |
| 1 | 2,669 |
| 2 | 1,674 |
| 3 | 1,653 |
| 4 | 1,643 |
| 5 | 1,641 |

- Runs: `[2669, 1674, 1653, 1643, 1641]` ms; **median 1,653 ms**. Per-run logs
  and JSON: `research-internal/structure-ratchet-baseline/build-timings.json`.

### Playwright collected baseline

Command: `npx playwright test --list --reporter=json`.

- Collected: **870 tests in 38 spec files**; 290 test definitions × 3 projects;
  870 distinct project-qualified title arrays; errors 0.
- Per-project collected: chromium 290, firefox 290, webkit 290.
- Normalization (no file path/location): recursive walk of `suites`; the
  top-level suite title (spec file name) is omitted; each entry is
  `[test.projectName, ...nestedSuiteTitles, spec.title]` (describe chain then
  test title; trailing `file:line:col` stripped if present — none matched at
  baseline); sorted multiset preserving duplicates by UTF-16 code-unit order
  using a NUL-joined array comparator.
- Saved: `research-internal/structure-ratchet-baseline/playwright-titles.json`
  (exact sorted array + metadata), raw list in `playwright-list-raw.json`.

### Real Playwright three-engine baseline run

- Command (counted as the task 1.4 `npm run test:e2e` execution; only extra
  CLI args are reporters, config/projects/workers unchanged):
  `npm run test:e2e -- --reporter=dot,json` with environment
  `PLAYWRIGHT_JSON_OUTPUT_FILE=research-internal/structure-ratchet-baseline/playwright-results-raw.json`.
- Exit 0; **wall clock 201,659 ms** (includes `pretest:e2e` assets and the
  Playwright CLI); raw Playwright `stats.duration` 200,416.718 ms; retries 0
  (local config `retries: process.env.CI ? 1 : 0`).
- Worker count: **6** (Playwright default 50% of 12 logical CPUs; matches
  `config.workers: 6` in the list/config JSON).
- Machine/tools: see header above (same host for all slices); Playwright
  `1.66.1`, Node `v26.15.1`, npm `12.2.3`.

| Project | Collected | Passed | Skipped | Failed | Flaky | Sum of test durations (ms) | Executed-only sum (ms) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| chromium | 290 | 290 | 0 | 0 | 0 | 139,525 | 139,525 |
| firefox | 290 | 280 | 10 | 0 | 0 | 502,442 | 498,326 |
| webkit | 290 | 280 | 10 | 0 | 0 | 314,551 | 313,445 |
| **Total** | **870** | **850** | **20** | **0** | **0** | **956,518** | **951,296** |

- Raw Playwright stats: `expected` 850, `skipped` 20, `unexpected` 0,
  `flaky` 0; run title multiset equals the `--list` multiset (870 entries,
  870 distinct).
- Duration formulas: `sumTestDurationsMs` = sum of the last result `duration`
  across all 870 collected tests (includes the 20 skipped tests, whose results
  carry 5,222 ms total); `sumExecutedTestDurationsMs` = same sum excluding
  last-result status `skipped` (passed/failed/timedOut only).
- Saved: `research-internal/structure-ratchet-baseline/playwright-results.json`
  (summary, per-project stats, per-test title -> duration/status) plus
  `playwright-results-raw.json`, `playwright-run-meta.json`,
  `playwright-run.log`.

### Vitest collected baseline

Command: `npx vitest run --reporter=json
--outputFile=research-internal/structure-ratchet-baseline/vitest-raw.json`
(exit 0, wall clock 71,533 ms).

- Test files: **197** (197 passed files); `numTotalTestSuites` 658 passed,
  0 failed.
- Collected tests: **4265** total — **4201 passed**, **0 failed**,
  **64 skipped** (`numPendingTests` 64, assertion status `skipped`), **0
  todo**; `success: true`. `npm run check` (`test:coverage`) independently
  reported `197 passed (197)` files and `4201 passed | 64 skipped (4265)`.
- Title normalization (no file path): for each assertion result,
  `[...assertionResult.ancestorTitles, assertionResult.title].join(' > ')`
  (`testResults[].name` file path omitted); sorted multiset preserving
  duplicates (4,265 entries; 21 duplicate full-title strings preserved) by
  UTF-16 code-unit order with an explicit comparator.
- Reusable script: `research-internal/structure-ratchet-baseline/extract-vitest-titles.mjs`
  (task 4.3 should reuse it unchanged); exact sorted array saved to
  `research-internal/structure-ratchet-baseline/vitest-titles.json`.

### Saved baseline files

All under `research-internal/structure-ratchet-baseline/` (gitignored):

- `hashes-baseline.json` — combined machine-readable baseline: 74 declaration
  hashes/count, manifest, 3 public declaration hashes, dist entries, 4 bundle
  sizes/ceilings, built report hash/size, tarball bytes/SHA-256/npm version,
  all 21 characterization/chunk hashes, both golden hashes, summary/CI/email/
  manifest/history hashes, 4 asset constants lengths/bytes/hashes, parity
  cross-check flags.
- `playwright-titles.json`, `playwright-results.json` (+ raw list/result and
  meta/log files), `vitest-raw.json`, `vitest-titles.json`,
  `extract-vitest-titles.mjs`, `extract-playwright-titles.mjs`,
  `build-timings.json`.

## Task 1.4 — Pre-change gate verification (commit `3dee7d4`)

All commands ran foreground/sequential on the clean baseline tree. Only
gitignored `research-internal/` evidence files were created during measurement;
no tracked file changed until this evidence/tasks documentation commit.

| Command | Exit | Wall ms | Recorded result |
| --- | ---: | ---: | --- |
| `npm run hygiene` | 0 | 682 | `hygiene: checked 1213 tracked files and 998 commits`; `hygiene: ok` |
| `npm run check` | 0 | 83,460 | `i18n:check` 24 passed; `assets`; `typecheck`; `lint`; `knip` (exit 0, 2 configuration hints only); `format:check` (365 files); `build`; `test:coverage` 197 files passed, 4201 passed / 64 skipped (4265), coverage 96.5% statements / 92% branches / 97.34% functions / 97.54% lines (thresholds 93/86/95/95) |
| `npm run test:e2e -- --reporter=dot,json` (counts as `npm run test:e2e`) | 0 | 201,659 | Chromium/Firefox/WebKit, 6 workers: 870 tests, 850 passed / 20 skipped / 0 failed / 0 flaky; per-project chromium 290/0/0, firefox 280/10/0, webkit 280/10/0; see real baseline run above. Executed during baseline capture before the remaining gate commands on the same clean tree; reporter args/env only redirect JSON outside tracked dirs. |
| `npm run package:check` | 0 | 4,703 | build + package-check; 97 entries; publint `All good!`; attw green for node16 (CJS/ESM) and bundler (node10 ignored); temp tarball cleaned |
| `npm run build` | 0 | 1,805 | clean + assets + tsdown + `tsc -p tsconfig.build.json`; 81 dist files |
| `npm run release:housekeeping` | 0 | 1,445 | `tarball: 97 entries, 418338 bytes; tracked files: 1213`; `release:housekeeping: ok` |

Post-gate tree verification:

- `git status --porcelain`: empty (before this evidence/tasks documentation
  edit).
- `test/fixtures/**`: `git diff --stat -- test/fixtures` empty; `git ls-files
  test/fixtures` returns **172** tracked files, equal to the baseline list.
- After all builds, public declaration hashes, all 74 declaration hashes and
  all 4 bundle sizes still equal the baseline values.
- Generated `coverage/` and `test-results/` directories appeared during the
  gate (`git check-ignore` confirms both are ignored) and were removed; no
  untracked report directories remain. `dist/` remains gitignored.

Note for later slices: after Slice 2 adds internal modules, the four
parity-consuming suites (`test/tooling/build-parity.test.ts`,
`test/compat/compat-cjs.test.ts`, `test/tooling/package-manifest.test.ts`,
`test/report/display-uri-hardening-s9.test.ts` at their post-move paths)
intentionally go stale until Slice 5; intermediate commits use the targeted
gate list in `tasks.md` and Slice 5 restores full green `npm run check`.

## Slice evidence (appended by later workers)

### Slice 1 — deterministic size ratchet and governance rules (tasks 2.1–2.4)

TDD-Red (task 2.1) evidence:

- `npx vitest run test/tooling/size-ratchet.test.ts test/tooling/governance-rules.test.ts --reporter=dot`:
  96 tests, 94 failed, 2 pre-existing baseline passes
  (`test/tooling/size-ratchet.test.ts` 67 failed; `test/tooling/governance-rules.test.ts`
  27 failed / 2 passed). Expected failures only: 64 size-ratchet module tests
  (`Cannot find module .../scripts/size-ratchet.mjs`), 2 real-allowlist
  snapshot tests (ENOENT `scripts/size-ratchet-allowlist.json`), 1 real-tree
  hygiene integration test (exit 0 but missing `ratchet:` output), 15 AGENTS
  doc tests, 3 CONTRIBUTING doc tests, and 9 dependency-guard tests
  (`Cannot find module .../scripts/dependency-guard.mjs`).

Slice 1 green verification (pre-commit, foreground/sequential):

| Command | Result |
| --- | --- |
| `npx vitest run test/tooling/size-ratchet.test.ts test/tooling/governance-rules.test.ts test/tooling-config.test.ts test/release-housekeeping.test.ts` | 4 files passed, 173 tests passed |
| `npm run typecheck` | pass (`tsc --noEmit` and `tsc --noEmit -p tsconfig.client.json`) |
| `npm run lint` | pass (`oxlint --type-aware --max-warnings=0 .`, 0 warnings) |
| `npm run lint:dead` | pass (knip exit 0; same 2 pre-existing configuration hints) |
| `npm run format:check` | pass (372 files) |
| `npm run assets` | pass (`catalogs.ts 231 keys, 2 locales`; `styles.ts 46074 + 1350 bytes`; `client-bundle.ts 17492 bytes (budget 17500)`) |
| `npm run hygiene` | pass (`hygiene: checked 1216 tracked files and 999 commits`; `ratchet: ok (326 files checked, 22 allowlisted, 52 over soft)`; `hygiene: ok`) |
| `npm run check` | exit 0: `i18n:check` 24 passed; assets; typecheck; lint; knip; format; build (dist bytes unchanged from baseline); `test:coverage` 199 files passed, 4297 passed / 64 skipped (4361); coverage 96.5% statements / 92% branches / 97.34% functions / 97.54% lines |

Allowlist (`scripts/size-ratchet-allowlist.json`) was generated mechanically
from `git ls-files src test` with the exact `countLines` formula: 25 sorted
unique `rootEntries.src` basenames, 214 sorted unique `rootEntries.test`
basenames, and 22 sorted unique `overLimit` entries whose `maxLines` equal the
measured physical counts and match `INITIAL_OVER_LIMIT_CEILINGS`.

Post-gate tree: only the expected Slice 1 source/doc/test/evidence files
changed; `dist/` and `coverage/` remain gitignored; no untracked build noise.
No Red test assertion was edited, skipped or weakened.

### Slice 2 — internal refactors, seams and moves (tasks 3.1–3.11)

#### Task 3.2 — Implementer A1

- New shared modules: `src/report/facts.ts` (74 physical lines) exports
  `StatusCounts`, `statusOf`, `durationMs`, `finiteDuration`,
  `emptyStatusCounts`, `countStatus`, `scenarioStatus`, `outlineCoordinate`;
  `src/report/types.ts` (186 physical lines) exports all 14 report interfaces
  and imports `StatusCounts`, `ReportStatus`, `AttachmentKind`,
  `AttachmentTextFormat`, `BaselineChange` and `SkippedAttachment` (still
  `'../attempt-diagnostics.js'` until task 3.10). `types.ts` has no
  `./model.js` import or pass-through.
- `src/report/model.ts` is now 756 physical lines (below the 900 hard limit)
  and was removed from the `overLimit` allowlist in the same commit before
  `npm run hygiene` (now 21 entries). `src/summary.ts` is 588 physical lines
  (under 600 soft), uses the shared facts and re-exports `StatusCounts`;
  `dist/index.d.ts` bytes are unchanged. `outlineCoordinate` replaces the four
  inline `examplesIndex + 1` labels in `index-run.ts`, `format.ts`,
  `incident.ts`, `scenarios.ts`; no file was added under `src/render/`.
- All `report/model.js` type importers (12 render modules + 7 test/helper
  files) now import `report/types.js`. No test assertion was edited; the 7
  test/helper files only changed type-import specifiers.
- Targeted suite (9 files: `report/report-facts`, `report-status`, `model`,
  `model-summary-cross-check`, `render-characterization`, `render-golden`,
  `render-incident-html`, `summary`, `summary-details`): 9 files passed, 328
  tests passed.
- Full vitest after build (200 files): 198 passed, 2 failed; 4315 passed / 4
  failed / 64 skipped (4383). The only failed files are the expected
  stale-parity suites: `test/build-parity.test.ts` (3 assertions: cli bundle
  pin 495890 vs 494830, 81-file dist set vs 83 with the new
  `dist/report/facts.d.ts` and `dist/report/types.d.ts`, and declaration hash
  mismatch e.g. `dist/render/attachments.d.ts`) and `test/compat-cjs.test.ts`
  (1 assertion: 97 tarball entries vs 99). `test/package-manifest.test.ts` and
  `test/display-uri-hardening-s9.test.ts` still pass because they assert the
  stale fixture values and will need updating when `parity.json` is repinned
  in Slice 5. Zero non-parity tests failed.
- Gates: `npm run typecheck`, `npm run lint`, `npm run lint:dead` (knip exit 0,
  same 2 pre-existing configuration hints), `npm run format:check`, `npm run
  hygiene` (`ratchet: ok (327 files checked, 21 allowlisted, 51 over soft)`)
  all pass.
- Temporary local build + reusable
  `research-internal/structure-ratchet-baseline/check-byte-hashes.mjs`:
  99/99 checks PASS — 3 public declaration hashes (`1a222efa...`,
  `cfc76693...`, `eaf9f492...`), built CLI report (`96428` B, `b4418979...`),
  9 characterization hashes, summary-minus-example, trends, 10 chunk-option
  hashes, 2 golden files, summary/CI/email/manifest/history artifacts and all 4
  asset constants (`CLIENT_SCRIPT` 17,492 B `68d10a20...`) unchanged.
- Bundle sizes after build: `dist/cli.js` 494,830 B (ceiling 505,807),
  `dist/index.js` 421,017 B (ceiling 430,518),
  `dist/compat/cucumber-html-reporter.js` 18,696 B (ceiling 19,069), `.cjs`
  300 B (ceiling 306); all within the +2% ceilings.
- `test/report/report-facts.test.ts` Red file untouched; no new
  `eslint-disable`/`oxlint-disable` comments anywhere.

#### Task 3.4 — Implementer A2

- Split `src/input/playwright.ts` (1,870 lines) into five internal modules
  under `src/input/playwright/` with verbatim function bodies and a slim entry.
  Physical line counts: entry `src/input/playwright.ts` **265**,
  `types.ts` **171**, `validate.ts` **347**, `paths.ts` **367**,
  `attachments.ts` **359**, `plan.ts` **457** (all <= 600 soft).
- Entry keeps `export async function parsePlaywrightJson` and re-exports
  `PlaywrightJsonOptions`/`PlaywrightParseResult` from `./playwright/types.js`
  without redeclaring them; `load.ts`, `detect.ts` and all 11 entry-importing
  tests are unchanged. Internal modules never import `../playwright.js`;
  dependency order is `types` <- `validate`/`paths` <- `attachments` <- `plan`
  <- entry. `attachments.ts` imports `isContained` from
  `'../../path-identity.js'`; `paths.ts` keeps the linear
  `escapeRegExp`/`rootPattern` bodies verbatim; `PlannedAttempt` stays
  non-exported in `types.ts` so knip reports zero unused exports.
- `scripts/size-ratchet-allowlist.json`: removed the `src/input/playwright.ts`
  `overLimit` pin (1,870) in the same commit before hygiene; 20 `overLimit`
  entries remain, sorted.
- Targeted Playwright suite (9 files: `input/playwright-split`,
  `playwright`, `playwright-attachment-roots`, `playwright-retry-evidence`,
  `playwright-source-line`, `playwright-grouping-s13`,
  `root-pattern-redos-s28`, `path-identity`, `parser-properties-s22`):
  9 files passed, 206 passed / 12 skipped (218).
- Full vitest after build (201 files): 199 passed, 2 failed; 4323 passed / 4
  failed / 64 skipped (4391). Only the stale-parity files failed:
  `test/build-parity.test.ts` (3 assertions: cli bundle pin 495890 vs 495008,
  81-file dist set vs 88 with the new A1/A2 declarations, declaration hash
  mismatch first shown at `dist/input/playwright.d.ts`) and
  `test/compat-cjs.test.ts` (1 assertion: 97 tarball entries vs 104).
  `test/package-manifest.test.ts` and `test/display-uri-hardening-s9.test.ts`
  still pass on stale fixture values; no non-parity test failed.
- Gates: `npm run typecheck`, `npm run lint`, `npm run lint:dead` (knip exit 0,
  same 2 pre-existing configuration hints), `npm run format:check`, `npm run
  hygiene` (`ratchet: ok (330 files checked, 20 allowlisted, 50 over soft)`)
  all pass.
- Temporary build + `check-byte-hashes.mjs`: **99/99 checks PASS** — 3 public
  declaration hashes (`1a222efa...`, `cfc76693...`, `eaf9f492...`), built CLI
  report (`96428` B, `b4418979...`), all characterization/chunk/golden and
  summary/CI/email/manifest/history hashes, `CLIENT_SCRIPT` 17,492 B
  (`68d10a20...`) unchanged.
- Bundle sizes after build: `dist/cli.js` 495,008 B (ceiling 505,807),
  `dist/index.js` 421,195 B (ceiling 430,518),
  `dist/compat/cucumber-html-reporter.js` 18,702 B (ceiling 19,069), `.cjs`
  300 B (ceiling 306); all within +2% ceilings.
- Red files `test/input/playwright-split.test.ts`,
  `test/root-pattern-redos-s28.test.ts`, `test/path-identity.test.ts` and
  `test/tooling-config.test.ts` untouched; no fixtures or `parity.json`
  changed; no new disable comments.

#### Task 3.6 — Implementer A3

- New `src/cli/options.ts` (291 physical lines) exports `CliOptions`,
  `CliOptionsResult`, `CliFailure`, `fail`, `fromError` and `planOptions`;
  imports `resolveLocale` directly from `../render/i18n.js`.
- `src/cli/plan.ts` is 326 physical lines and keeps `CliOutputKind`,
  `CliConfirmationKind`, `CliPlan`, `CliAction`, `CliPlanResult` and `planCli`;
  it imports `{ fail, fromError, planOptions }` from `./options.js` and drops
  `resolveLocale` plus the moved parse imports. No local
  `function planOptions`/`fail`/`fromError` remains. `CliPlan.json` and
  `CliPlan.writes` are unchanged.
- `src/cli/execute.ts` is 583 physical lines (below 600 soft): the write
  wrappers are merged into `writeOutput(file, content, label, includeCode =
  true)` preserving every exact message and `{ cause: error }` (manifest passes
  `includeCode = false` and keeps no `(EACCES)` suffix); email remains
  render-then-write; PDF keeps its render-error catch before writing bytes. The
  duplicated manifest artifact loops are merged into `fileArtifactsFor` and
  `writeManifestFor`, `indexArtifactsFor` reuses `fileArtifactsFor`; artifact
  order and manifest JSON bytes are unchanged.
- Targeted CLI suite (14 files): 14 passed, 372 tests passed.
- Full vitest after build (202 files): 200 passed, 2 failed; 4338 passed / 4
  failed / 64 skipped (4406). Only the stale-parity files failed:
  `test/build-parity.test.ts` (3 assertions: cli bundle pin 495890 vs 493673,
  81-file dist set vs 89 with the A1/A2/A3 declarations, declaration hash
  mismatch first shown at `dist/cli/plan.d.ts`) and `test/compat-cjs.test.ts`
  (1 assertion: 97 tarball entries vs 105).
  `test/package-manifest.test.ts` and `test/display-uri-hardening-s9.test.ts`
  still pass on stale fixture values; zero non-parity failures.
- Gates: `npm run typecheck`, `npm run lint`, `npm run lint:dead` (knip exit 0,
  same 2 pre-existing configuration hints), `npm run format:check`, `npm run
  hygiene` (`ratchet: ok (336 files checked, 20 allowlisted, 48 over soft)`)
  pass; no allowlist change in this task.
- Temporary build + `check-byte-hashes.mjs`: **99/99 checks PASS** — 3 public
  declaration hashes (`1a222efa...`, `cfc76693...`, `eaf9f492...`), built CLI
  report (`96428` B, `b4418979...`), all characterization/chunk/golden and
  summary/CI/email/manifest/history hashes, `CLIENT_SCRIPT` 17,492 B
  (`68d10a20...`) unchanged. `dist/cli.d.ts` equals parity `39d03902...`;
  `dist/cli/execute.d.ts` and `dist/cli/args.d.ts` are unchanged;
  `dist/cli/plan.d.ts` and new `dist/cli/options.d.ts` drift as expected for
  Slice 5 re-pin (82 declarations / 89 dist entries).
- Bundle sizes after build: `dist/cli.js` 493,673 B (ceiling 505,807),
  `dist/index.js` 421,195 B (ceiling 430,518),
  `dist/compat/cucumber-html-reporter.js` 18,702 B (ceiling 19,069), `.cjs`
  300 B (ceiling 306); all within +2% ceilings.
- Red files `test/cli/cli-options-execute.test.ts`,
  `test/cli-plan-options.test.ts`, `test/cli-attachment-roots.test.ts` and
  `test/tooling-config.test.ts` untouched; no fixtures or `parity.json`
  changed; no new disable comments.

#### Task 3.8 — Implementer A4

- `src/text.ts` (278 lines) exports `firstLine(message)` (first line, trimmed,
  no fall-through); `render/incident.ts` (159 lines) and `render/triage.ts`
  (168 lines) import it and their local split/first-line helpers are removed.
  Triage computes `reasonFirstLine = firstLine(reasonMessage)` and keeps the
  `.slice(0, 120)` / `length > 120` ellipsis behavior; render bytes unchanged.
- `src/validation.ts` (27 lines) exports inclusive `isRecord`; `src/baseline.ts`
  (520 lines), `src/history.ts` (441 lines) and `src/render/trends.ts` (229
  lines) import it and drop their local copies. `src/input/legacy.ts` keeps
  its array-excluding guard untouched.
- `src/report/status.ts` (99 lines): `REPORT_STATUS_SET` is private with a
  single-line JSDoc immediately above the column-0 declaration; `isReportStatus`
  JSDoc/overload comment unchanged; no runtime export remains.
- `src/render/trends.ts`: `STATUS_CLASSES` typed `Record<ReportStatus, string>`
  and keeps `STATUS_CLASSES[status] ?? 'unknown'` — both `npm run typecheck`
  (`noUncheckedIndexedAccess`) and type-aware `npm run lint` pass with the `??`
  fallback, so no `Object.hasOwn` rewrite or disable was needed. The
  `TRENDS_SHELL_CSS` comment now names the shared inline client script; all CSS
  strings unchanged.
- `positiveLine` pass-through removed: `src/report/model.ts` (752 lines) uses
  `positiveInteger` directly and `src/render/format.ts` (316 lines) imports
  `positiveInteger` from `../validation.js` for both line computations; no
  `../report/model.js` import remains in format.
- Targeted suite (13 files): 13 passed, 427 passed.
- Full vitest after build (203 files): 201 passed, 2 failed; 4351 passed / 4
  failed / 64 skipped (4419). Only the stale-parity files failed:
  `test/build-parity.test.ts` (3 assertions: cli bundle pin 495890 vs 493671,
  81-file dist set vs 89, declaration hash mismatch first shown at
  `dist/cli/plan.d.ts`) and `test/compat-cjs.test.ts` (1 assertion: 97 tarball
  entries vs 105). `test/package-manifest.test.ts` and
  `test/display-uri-hardening-s9.test.ts` pass; zero non-parity failures.
- Gates: `npm run typecheck`, `npm run lint`, `npm run lint:dead` (knip exit 0,
  same 2 pre-existing configuration hints), `npm run format:check` (384 files),
  `npm run hygiene` (`ratchet: ok (338 files checked, 20 allowlisted, 48 over
  soft)`) all pass; no allowlist change.
- Temporary build + `check-byte-hashes.mjs`: **99/99 checks PASS** — 3 public
  declaration hashes (`1a222efa...`, `cfc76693...`, `eaf9f492...`), built CLI
  report (`96428` B, `b4418979...`), all characterization/chunk/golden and
  summary/CI/email/manifest/history hashes, `CLIENT_SCRIPT` 17,492 B
  (`68d10a20...`) unchanged; `dist/text.d.ts`, `dist/validation.d.ts`,
  `dist/report/status.d.ts`, `dist/report/model.d.ts` drifted as expected for
  Slice 5 re-pin (82 declarations / 89 dist entries).
- Bundle sizes after build: `dist/cli.js` 493,671 B (ceiling 505,807),
  `dist/index.js` 421,281 B (ceiling 430,518),
  `dist/compat/cucumber-html-reporter.js` 18,757 B (ceiling 19,069), `.cjs`
  300 B (ceiling 306); all within +2% ceilings.
- Red files `test/render/render-cleanups.test.ts`,
  `test/report-status.test.ts` and `test/tooling-config.test.ts` untouched; no
  fixtures or `parity.json` changed; no new disable comments.

### Slice 2 handover (tasks 3.1–3.11)

Slice 2 implementation commits (local, unpushed): `f2bcd7c` (3.2 report
facts/types), `cf12e17` (3.4 Playwright split), `aa1ef4c` (3.6 CLI options and
execute lean pass), `d1e38e4` (3.8 render/type cleanups) and `113cc2a` (3.10
internal module moves), following Red commits `8e45670`, `973d966`, `6c3bf25`,
`011c940` and `d66bf1b`.

#### Task 3.10 — internal moves

- All five moves used `git mv` and preserved history:
  `src/result-message.ts` -> `src/report/result-message.ts`,
  `src/artifacts.ts` -> `src/report/artifacts.ts`,
  `src/attempt-diagnostics.ts` -> `src/report/attempt-diagnostics.ts`,
  `src/capabilities.ts` -> `src/cli/capabilities.ts`,
  `src/warnings.ts` -> `src/cli/warnings.ts`.
- All internal imports in the moved modules and every `src/`/`test/` importer
  were re-relativized; fresh grep confirmed no old root specifiers remain
  (only the intentional old-path assertions in untouched
  `test/tooling/module-layout.test.ts`). `test/cli-execute.test.ts` was
  compacted by three blank lines around its import blocks to stay at its
  1,503-line pin after `oxfmt` wrapped the longer artifacts import; no test
  title or assertion changed.
- `scripts/size-ratchet-allowlist.json`: five moved root entries removed;
  `rootEntries.src` is the exact sorted 20-entry final list (physical root
  matches via `git ls-files src`), `rootEntries.test` remains 214 and
  `overLimit` remains 20 entries. `src/input/playwright.ts` and
  `src/report/model.ts` are absent from `overLimit` (removed in 3.4/3.2); all
  20 over-limit files are `<= maxLines` (`ratchet: ok (339 files checked, 20
  allowlisted, 48 over soft)`).
- `npx vitest run test/tooling/module-layout.test.ts`: 6 passed. Full vitest
  after build (204 files): 202 passed, 2 failed; 4357 passed / 4 failed / 64
  skipped (4425); only stale-parity files failed.
- Gates: `npm run typecheck`, `npm run lint`, `npm run lint:dead` (knip exit 0,
  same 2 pre-existing configuration hints), `npm run format:check`,
  `npm run hygiene` all pass.

#### Task 3.11 — fresh build handover verification

- Fresh `npm run build` + `node research-internal/structure-ratchet-baseline/check-byte-hashes.mjs`:
  **99/99 checks PASS** (exit 0):
  - Public declarations: `dist/index.d.ts` `1a222efaa19b32559f98f3431dd4faccaaca251e91d3578c057034e7066c6d0d`,
    `dist/compat/cucumber-html-reporter.d.ts`
    `cfc766937702a216ea5b566f73b3c5704a804b3ed2ff8f3091220d48bf43c723`,
    `dist/compat/cucumber-html-reporter.d.cts`
    `eaf9f492d13e945e54972cedb884b6f757ee8a9edeebb70045afd27f4426f4bd`.
  - Built CLI report: 96,428 B, SHA-256
    `b4418979791fc19d392a0ee82e025f9e0d73b98dbf8adf8a89d1bf0b9cc204ad`.
  - All 9 characterization renders, summary-minus-example, trends, 10
    chunk-option cases, both golden files, summary/CI/email/manifest/history
    artifacts and all four asset constants unchanged (`CLIENT_SCRIPT` 17,492 B
    `68d10a20...`).
  - `render-characterization.test.ts` and `render-golden.test.ts` passed again
    on the fresh build (4-file run with size-ratchet/module-layout: 86 passed).
- Runtime JS bundle sizes vs baseline and ceilings:

  | Bundle | Handover bytes | Baseline bytes | Delta | +2% ceiling | Result |
  | --- | ---: | ---: | ---: | ---: | --- |
  | `dist/cli.js` | 493,700 | 495,890 | -2,190 | 505,807 | PASS |
  | `dist/index.js` | 421,295 | 422,077 | -782 | 430,518 | PASS |
  | `dist/compat/cucumber-html-reporter.js` | 18,761 | 18,696 | +65 | 19,069 | PASS |
  | `dist/compat/cucumber-html-reporter.cjs` | 300 | 300 | 0 | 306 | PASS |

- Declaration inventory after Slice 2: **82 declarations** (74 baseline + 8 net
  new: `report/facts`, `report/types`, five `input/playwright/*` modules,
  `cli/options`; five moved declaration paths replaced their root paths),
  **89 dist entries** (82 declarations + 4 JS + 3 maps). All public declaration
  hashes are byte-identical; internal declaration drift and fixture pins wait
  for the Slice 5 re-pin.
- Full vitest on the fresh build (204 files): **202 passed / 2 failed; 4357
  passed / 4 failed / 64 skipped (4425)**. Every failure is a stale-parity pin:
  - `test/build-parity.test.ts` (3 assertions):
    - `build parity fixture > pins the approved pre-change baseline without local paths`
      — CLI bundle pin expected 495890, got 493700.
    - `built dist parity > emits the exact 81-file dist set with no chunks`
      — expected 81 entries, got 89.
    - `built dist parity > keeps all 74 declarations byte-identical and pins the manifest hash`
      — stale fixture path `dist/artifacts.d.ts` missing (ENOENT; it moved to
      `dist/report/artifacts.d.ts`).
  - `test/compat-cjs.test.ts` (1 assertion):
    - `compat package build > packs the CJS wrapper, declarations and bundles`
      — expected 97 tarball entries, got 105.
  - `test/package-manifest.test.ts` and
    `test/display-uri-hardening-s9.test.ts` currently pass because they assert
    only the stale `parity.json` fixture values; all four parity-consuming
    suites will be aligned in Slice 5 with the parity re-pin. Zero behavior or
    non-parity failures; `test/tooling/module-layout.test.ts` 6 passed.
- `npm run hygiene` exits 0 (`ratchet: ok (339 files checked, 20 allowlisted,
  48 over soft)`); `npm run format:check` passes (385 files); `typecheck`,
  `lint` and `lint:dead` (knip exit 0, 2 pre-existing configuration hints) are
  green. No fixtures, `parity.json`, `docs/ARCHITECTURE.md` or Red tests were
  edited; no new disable comments were added. No e2e run in Slice 2 (`npm run
  check`/full DROP-IN matrix remains for later slices after the Slice 5
  parity re-pin).

#### Task 4.2 — helper moves, workflow helper split and workflow test split

- Two local commits on `main`: `e49bcef`
  (`test(tooling): split workflow config tests into six files (#44)`) and this
  commit (`refactor(test): move helpers and split workflow config helpers
  (#44)`); nothing pushed.
- Workflow test split (intermediate commit while the helper was still one
  module): `test/workflow-config.test.ts` (3,601 lines, 97 `it`, 425
  `expect(`) split into six files under `test/tooling/`, removing the old file
  and its `rootEntries.test`/`overLimit` entries. Post-`oxfmt` physical lines,
  `it(` and `expect(` counts exactly match `workflow-inventory.json`:
  - `workflow-config.test.ts` 416 lines / 26 `it` / 90 `expect`
  - `workflow-config-scanner.test.ts` 584 / 13 / 52
  - `workflow-config-scanner-shapes.test.ts` 891 / 14 / 72
  - `workflow-config-scanner-secrets.test.ts` 968 / 19 / 103
  - `workflow-config-codeql.test.ts` 317 / 17 / 64
  - `workflow-config-attestation.test.ts` 464 / 8 / 44
  - totals preserved: **97 `it`, 425 `expect(`**; all six `<= 1200` hard.
    `test/helpers/workflow/samples.ts` (23 lines) exports `fixtureFile` and
    `compliantWorkflow` lifted verbatim (leading two-space describe indentation
    stripped); all three scanner files reopen `describe('workflow contract
    scanner')` and import both from `../helpers/workflow/samples.js`. Sorted
    full workflow title snapshot equals `vitest-workflow-titles-pre-slice3.json`
    (97/97 titles identical, targeted run 122/122 tests passed including
    scorecard).
- 16 non-workflow helpers were moved with `git mv` to `test/helpers/` per
  `test-domain-map.json`; helper-internal targets stay identical (checked by a
  temporary `verify-helper-paths.mjs` script: module targets preserved for all
  16, `fixturesRoot` resolves to `test/fixtures/`, `logo-child.ts` and
  `display-uri-perf-child-s9.ts` resolve the same `src/` files).
  `test/workflow-config-helpers.ts` was split into
  `test/helpers/workflow/{source,yaml,scan,queries,policy}.ts` with
  `samples.ts` already in place and the old module removed (no barrel).
  Post-`oxfmt` module lines: source 128, yaml 476, scan 576, queries 224,
  policy 377 — all `<= 600` hard. DAG is acyclic (`source <- yaml <- scan <-
  queries`; `policy -> source/yaml/scan`); `jobPermissionBlockOf` lives as an
  internal helper in `queries.ts` because only `jobPermissionBlock` uses it
  (avoids a queries -> policy import), and the YAML parser core/duplicate-key/
  anchor/merge/comment checks are byte-identical moves.
- All module-specifier positions in 145 files under `test/` (root tests, e2e
  specs, six split tooling files, scorecard, moved helpers, sibling workflow
  modules) were rewritten with an AST-based temporary script
  (`research-internal/structure-ratchet-baseline/rewrite-helper-imports.mjs`);
  no old helper imports remain outside intentional path-string assertions in
  the untouched Red/ratchet/tooling-config files. The six workflow test files
  and `scorecard-workflow.test.ts` import from `source`/`queries`/`policy`
  only; `type WorkflowJob` comes from `source.js`. One redundant blank line
  was removed in `scorecard-workflow.test.ts` so its formatted count stays at
  its **1,981** pin after import growth (titles/assertions untouched).
- `scripts/size-ratchet-allowlist.json`: `rootEntries.test` = **196** sorted
  unique entries (197 original tests minus the split `workflow-config.test.ts`;
  all 17 helper basenames removed), `overLimit` = **18** entries (2 `src` + 12
  unit tests + 4 e2e specs; `test/workflow-config-helpers.ts` removed). Every
  `overLimit` file is `<= maxLines` after `oxfmt`; `test/scorecard-workflow.test.ts`
  is 1,981/1,981. `test/tooling/size-ratchet.test.ts`,
  `test/tooling/governance-rules.test.ts`, `test/tooling-config.test.ts`,
  `parity.json` and `test/fixtures/**` were not edited (fixtures diff empty).
- Targeted verification: six workflow files + `test/scorecard-workflow.test.ts`
  + `test/tooling/size-ratchet.test.ts` all pass; `governance-rules.test.ts`
  is **35 passed / 2 failed**, with both remaining failures strictly caused by
  task 4.3 not being done yet:
  - `removes every unit test and helper from the test root` (196 root unit
    tests still at `test/` root; helpers are gone)
  - `has every domain test folder and the shared folders` (e.g. missing
    `test/attachment/`)
  All workflow-helper/workflow-split Red assertions now pass (helpers moved,
  six bounded modules, six bounded test files, scanner describe reopen/samples/
  module imports).
- Full `npx vitest run --reporter=json` after `npm run build`: **209 files /
  4,433 collected tests** (204 + 5 net split files), **4,363 passed / 6 failed
  / 64 skipped**. Sorted full title multiset is **100% identical** to
  `vitest-titles-pre-slice3.json` (4,433/4,433, zero added/removed); workflow
  97-title multiset identical. Only 3 failing suites, all expected:
  - `test/build-parity.test.ts` (3 stale parity pins: CLI bundle 495890 vs
    493700, 81 vs 89 dist entries, missing `dist/artifacts.d.ts`)
  - `test/compat-cjs.test.ts` (1 stale parity pin: 97 vs 105 tarball entries)
  - `test/tooling/governance-rules.test.ts` (2 task-4.3 blockers listed above)
  Zero other failures; `test/package-manifest.test.ts` and
  `test/display-uri-hardening-s9.test.ts` still pass. Build left `src/`
  byte-identical (no diff).
- Gates: `npm run hygiene` exits 0 (`ratchet: ok (349 files checked, 18
  allowlisted, 50 over soft)`), `npm run typecheck`, `npm run lint`,
  `npm run lint:dead` (knip exit 0, same 2 pre-existing hints),
  `npm run format:check` (395 files) all exit 0. No new disable comments, no
  model names, no push; e2e suite not run in 4.2.

#### Task 4.3 — unit domain moves with deterministic AST codemod

- `git mv` moved all **196** tracked root `*.test.ts` files into their mapped
  `test/<domain>/` folders from `test-domain-map.json` (`test/` now has zero
  tracked direct `.ts` files; `test/workflow-config.test.ts` is absent and the
  split files stay under `test/tooling/`). No destination collisions.
- Pre-move reference snapshot (`pre43-targets.json`, temporary script) and
  post-move verification (`verify-post-43.mjs`): **0 mismatches** across 196
  files. Module specifiers: `findModuleSpecifiers` count preserved **196/196**
  vs `pre43-module-specifiers.json` (1,620 entries); robust AST extraction
  including the extra `vi.importActual<typeof import(...)>('...')` arg in
  `test/cli/cli-output-scan.test.ts` found **32/32 relative vi-mock
  specifiers across 15 root tests** (the helper's first-SyntaxList lookup
  missed that one type-arg call; codemod used the last argument SyntaxList).
  Total robust specifiers after move = **1,621** (1,620 reference + that one
  extra vi-mock arg), all resolved targets identical after mapping. Path
  bases: **214** static `new URL(..., import.meta.url)` literals, **27**
  template heads, **1** `path.resolve(import.meta.dirname, ...)` base
  (`test/tooling/s28-dependency-pins.test.ts` line 15 now
  `'..', '..'`), **2** indirect `path:` fixture literals in
  `test/input/messages-producers.test.ts` (`./fixtures/...` ->
  `../fixtures/...`), **0** relative read-helper literal args; every
  replacement asserted identical absolute resolution before/after. Codemod:
  **1,110 edits across 196 files** (866 module specifiers, 214 static URLs,
  27 templates, 1 dirname base insertion, 2 path-property literals), using
  the verified `ts7-ast-lib.mjs` + temporary `codemod-43-lib.mjs` / `codemod-43.mjs`
  (gitignored); no raw-text regex replacement. Untouched script-like strings
  verified: `test/compat/compat-cjs.test.ts` `'./summary.js'` /
  `'./input/load.js'` and `test/tooling/tooling-config.test.ts` `'./measured.ts'`
  remain present.
- `test/tooling/tooling-config.test.ts` (moved to `test/tooling/`): `new
  URL('..', import.meta.url)` auto-rebased to `new URL('../..',
  import.meta.url)`; suppression map root paths (9 root-path lines: 8 distinct
  paths incl. duplicate `output-chunks`) remapped to their domain paths;
  `i18n:check` pin changed to `vitest run test/i18n/i18n-catalog.test.ts`
  (also updated `package.json`); smoke probe path changed to
  `test/render/smoke.test.ts` and local `matched` renamed to `hit` on lines
  1367-1370; missing probe and historical `test/baseline-helpers.ts` assertion
  unchanged. File stays at **1,451** physical lines after `oxfmt`;
  `tooling-config.test.ts` passes.
- `scripts/size-ratchet-allowlist.json`: `rootEntries.test` = **`[]`**;
  `rootEntries.src` stays 20; `overLimit` = **18** entries (2 `src` + 12
  remapped unit tests with same initial ceilings + 4 unchanged e2e specs),
  sorted; every file is `<= maxLines` after `oxfmt`. `size-ratchet.test.ts`
  added `OVER_LIMIT_ORIGIN_BY_DEST` (12 destinations -> initial paths) and the
  integer snapshot test resolves `ceilings` via that map; title and
  `INITIAL_OVER_LIMIT_CEILINGS` length 22 untouched. `test/input/playwright.test.ts`
  was compacted by four top-level blank lines (2,195 -> **2,191** pin) after
  the longer `../../src/index.js` import wrapped; titles/assertions unchanged.
- Post-codemod grep checks (196 moved files): single-level `new URL('../src/`,
  `from '../src/`, `import('../src/`, `typeof import('../`, single-level
  `vi.*('../`, `path: './fixtures/`, `from './helpers/` all **0 matches**;
  `import.meta.dirname` only at `test/tooling/s28-dependency-pins.test.ts`
  with `'..', '..'`; `test/fixtures/**` zero diff (status and `git diff HEAD`
  empty); `src/`, `docs/`, `parity.json`, `test/e2e/` untouched.
- Gate results: `npx tsc --noEmit`, `npm run lint`, `npm run format:check`
  (395 files), `npm run lint:dead` (knip exit 0, 2 pre-existing hints),
  `npm run assets` (src unchanged), `npm run i18n:check` (24 passed),
  `npm run build`, `npm run hygiene` (`ratchet: ok (349 files checked, 18
  allowlisted, 51 over soft)`) all exit 0. Target suites
  `test/tooling/governance-rules.test.ts` (**37/37 passed**),
  `test/tooling/size-ratchet.test.ts`, `test/tooling/tooling-config.test.ts`:
  **3 files / 148 tests passed**.
- Full `npx vitest run --reporter=json` after build: **209 files / 4,433
  collected tests**; **4,365 passed / 4 failed / 64 skipped**. Sorted full
  title multiset is **100% identical** to `vitest-titles-pre-slice3.json`
  (4,433/4,433). Versus task 1.3 baseline (`vitest-titles.json`, 4,265
  entries): **0 baseline titles missing/renamed**, **+168 added entries**,
  100% claimed by the 7 enumerated new files — size-ratchet 67,
  governance-rules 37, report-facts 22, playwright-split 8,
  cli-options-execute 15, render-cleanups 13, module-layout 6 (= 168). Only 2
  failing suites, both stale parity pins: `test/tooling/build-parity.test.ts`
  (3 assertions: CLI bundle 495890 vs 493700, 81 vs 89 dist entries, missing
  `dist/artifacts.d.ts`) and `test/compat/compat-cjs.test.ts` (1 assertion:
  97 vs 105 tarball entries). `test/tooling/package-manifest.test.ts` and
  `test/report/display-uri-hardening-s9.test.ts` pass; zero other failures.
  No new disable comments, no docs/parity edits, no push.

#### Task 4.4 — Slice 3 handover

- Layout/contract suites green after the 4.3 commit:
  `test/tooling/module-layout.test.ts`, `test/tooling/governance-rules.test.ts`,
  `test/tooling/size-ratchet.test.ts` — **3 files / 110 tests passed**
  (`governance-rules.test.ts` 37/37); `npm run hygiene` exits 0 (`ratchet: ok
  (349 files checked, 18 allowlisted, 51 over soft)`).
- Allowlist invariants verified programmatically:
  - `rootEntries.test` = `[]`.
  - `rootEntries.src` = exact sorted 20 final entries.
  - `overLimit` = **18** entries (sorted, unique), all `maxLines <=` their
    initial ceiling: the **14 final non-e2e entries** (2 `src` +
    `test/tooling/bench-compare.test.ts` 1399, `test/ci/ci.test.ts` 1258,
    `test/cli/cli-execute.test.ts` 1503,
    `test/input/featureless-messages-s8.test.ts` 1243,
    `test/input/parser-properties-s22.test.ts` 2053,
    `test/input/playwright.test.ts` 2191,
    `test/report/display-uri-hardening-s9.test.ts` 2069,
    `test/report/model.test.ts` 1665,
    `test/summary/summary-details.test.ts` 2177,
    `test/tooling/scorecard-workflow.test.ts` 1981,
    `test/tooling/tooling-config.test.ts` 1451,
    `test/tooling/visual-gallery-s27.test.ts` 1788 — exactly
    `overlimit-unit-remap.json.expectedFinalAllowlistPaths`) plus the **4 e2e
    entries** (`baseline-filter.spec.ts` 1401, `incident.spec.ts` 1223,
    `slowest.spec.ts` 1008, `ui-audit-s26.spec.ts` 1982) which remain until
    Slice 4 tasks 5.2–5.4 split/remove them. Note for Slice 4: task 4.4 prose
    says "overLimit exactly the 14 final entries" (the post-e2e-split state);
    at Slice 3 handover the 4 e2e specs are still tracked over-limit files and
    deleting their pins now would fail the ratchet, so the handover state is 18
    entries = the exact final 14 + the 4 e2e entries. Tasks 5.2–5.4 remove the
    e2e entries as those specs drop under 1000 lines.
- Fresh `npm run build` + `node research-internal/structure-ratchet-baseline/check-byte-hashes.mjs`:
  **99/99 checks PASS** (exit 0) — public declaration SHA-256s, built CLI
  report SHA `b4418979...`/96,428 B, all characterization/chunk-option/golden
  renders, summary/CI/email/manifest/history artifacts and all four asset
  constants are unchanged; `src/` has zero diff after build. Bundle sizes:
  `dist/cli.js` 493,700 B (ceiling 505,807), `dist/index.js` 421,295 B
  (430,518), compat ESM 18,761 B (19,069), compat CJS 300 B (306) — all PASS.
- Unit title evidence (from task 4.3 full JSON run, preserved at handover):
  **209 files / 4,433 collected tests**, **4,365 passed / 4 failed / 64
  skipped**; sorted full-title multiset **100% identical** to
  `vitest-titles-pre-slice3.json` (4,433/4,433); baseline `vitest-titles.json`
  (4,265) has **0 missing/renamed** titles and **+168** added titles, all from
  the 7 enumerated new files (67 + 37 + 22 + 8 + 15 + 13 + 6). Only failing
  suites are the stale-parity pins `test/tooling/build-parity.test.ts` (3) and
  `test/compat/compat-cjs.test.ts` (1); `package-manifest` and
  `display-uri-hardening-s9` pass; zero other failures.
- `npm run format:check` and `npm run hygiene` green after the handover edits;
  `test/fixtures/**` has zero diff (172 tracked fixture files), `parity.json`,
  `src/`, docs and e2e specs untouched; no new disable comments and no push.
  Slice 3 local commit series: `e49bcef` (workflow test split), `a5e0ad4`
  (helper moves + workflow helper split), `526c70a` (unit domain moves with
  AST codemod), and this handover commit.

### Slice 4 — tasks 5.1–5.2 (e2e pre-split evidence and shared helpers)

Tasks 5.1–5.2 pre-split verification (clean tree on `main` at `351a947`):

- `npx playwright test --list --reporter=json` with
  `PLAYWRIGHT_JSON_OUTPUT_FILE=research-internal/structure-ratchet-baseline/pw-list-pre-slice4.json`
  wrote the JSON file (exit 0): **870 tests in 38 spec files**, per-project
  chromium 290 / firefox 290 / webkit 290. Extracted with the baseline
  `extract-playwright-titles.mjs`: sorted `[projectName, describeChain...,
  testTitle]` multiset **100% identical** to `playwright-titles.json`
  (870/870, 38 files, zero missing/added/renamed).
- Pre-split Chromium sanity run:
  `npx playwright test test/e2e/ui-audit-s26.spec.ts test/e2e/baseline-filter.spec.ts test/e2e/incident.spec.ts test/e2e/slowest.spec.ts --project=chromium`
  (foreground, 6 workers): **94 passed / 0 skipped / 0 failed**, Playwright
  reported 9.5s, wall **10,860 ms**; per file: `ui-audit-s26.spec.ts` 34,
  `baseline-filter.spec.ts` 21, `incident.spec.ts` 21, `slowest.spec.ts` 18.
  Raw JSON: `slice4-pre-sanity-chromium.json` (gitignored).
- `test/e2e/helpers.ts` physical lines: **509** (<=600 hard, untouched);
  target after split 38 - 4 + 9 = **43** spec files.

Task 5.2 helper extraction (four flat `*-helpers.ts` modules):

| Helper | Physical lines | Hard 600 / target 400 |
| --- | ---: | --- |
| `test/e2e/ui-audit-s26-helpers.ts` | 371 | <=400 soft |
| `test/e2e/baseline-filter-helpers.ts` | 271 | <=400 soft |
| `test/e2e/incident-helpers.ts` | 226 | <=400 soft |
| `test/e2e/slowest-helpers.ts` | 49 | <=400 soft |

- Extracted shared run builders/constants and DOM/filter/scroll/toggle
  helpers from the four specs with every test title, hook and assertion body
  unchanged; post-extraction spec physical lines (after `oxfmt`):
  `ui-audit-s26.spec.ts` **1639**, `baseline-filter.spec.ts` **1176**,
  `incident.spec.ts` **1020**, `slowest.spec.ts` **969**.
- `scripts/size-ratchet-allowlist.json`: `overLimit` lowered to the exact new
  counts (`ui-audit-s26.spec.ts` 1982 -> **1639**, `baseline-filter.spec.ts`
  1401 -> **1176**, `incident.spec.ts` 1223 -> **1020**) and the
  `slowest.spec.ts` entry removed (now 969 <= 1000 hard); 17 entries remain
  (2 src + 12 unit + 3 e2e), sorted. `test/e2e/helpers.ts` unchanged at 509.
- Gates after extraction: `npm run typecheck` exit 0, `npm run lint` exit 0
  (0 warnings), `npm run lint:dead` exit 0 (knip, same 2 configuration hints),
  `npm run hygiene` exit 0 (`ratchet: ok (349 files checked, 17 allowlisted,
  51 over soft)` before staging the four new helpers).
- Post-extraction collection: `npx playwright test --list --reporter=json`
  still **870 tests in 38 files** (chromium 290, firefox 290, webkit 290),
  sorted title multiset **100% identical** to baseline `playwright-titles.json`.
- Post-extraction Chromium run of the four specs: **94 passed / 0 skipped /
  0 failed**, Playwright reported 9.2s, wall **10,493 ms**; per file identical
  to pre-split (34 / 21 / 21 / 18). Raw JSON:
  `slice4-post-52-chromium.json`. No `src/`, `test/fixtures/**`, `parity.json`,
  `test/tooling/*` ratchet/governance/tooling files or disable comments changed.

#### Task 5.3 — split `ui-audit-s26.spec.ts` into search, deeplink and reveal

- Before split: target files absent; post-5.2 collection was 870 tests / 38
  files identical to baseline; `ui-audit-s26.spec.ts` had 34 Chromium tests
  (all passing).
- Split by test identity (the file had no `test.describe`/modifier wrappers;
  all tests were top-level `test(...)`), moving blocks verbatim:
  - `ui-audit-s26-search.spec.ts` **483** lines / 12 tests (6 search/URL-state
    + 6 cleanup/static; `beforeAll` builds `whitespace`, `whitespaceStatic`,
    `germanWhitespace`, `tagReport`, `capReport`, `baselineReport`).
  - `ui-audit-s26-deeplink.spec.ts` **873** lines / 15 tests (`beforeAll`
    builds `tagReport`, `deepReport`, `baselineReport`).
  - `ui-audit-s26-deeplink-reveal.spec.ts` **432** lines / 7 tests
    (`beforeAll` builds `deepReport`, `baselineReport`; tests at source lines
    1459/1504/1676 keep their inline report builds untouched).
  - Total 12 + 15 + 7 = **34** tests, same full-title multiset; old
    `ui-audit-s26.spec.ts` removed with `git rm`.
- Fixture reference checker (`check-split-references.mjs`, TS7 AST, gitignored)
  PASS for all three files: declared fixture vars equal test references and
  `afterAll` cleanup refs, and every `beforeAll`-assigned fixture is referenced
  by at least one test; no split file references an unbuilt fixture in the
  group union:
  - search: declared = testRefs = afterAllRefs =
    `baselineReport,capReport,germanWhitespace,tagReport,whitespace,whitespaceStatic`
  - deeplink: `baselineReport,deepReport,tagReport`
  - reveal: `baselineReport,deepReport`
- All three files <= 1000 hard (no `overLimit` entries); removed the
  `test/e2e/ui-audit-s26.spec.ts` allowlist entry -> `overLimit` = **16**
  entries (2 src + 12 unit + 2 e2e), allowlist unchanged elsewhere.
- Gates: `npm run typecheck`, `npm run lint` (0 warnings), `npm run lint:dead`
  (knip exit 0, same 2 configuration hints), `npm run format:check` (401 files),
  `npm run hygiene` exit 0 (`ratchet: ok (355 files checked, 16 allowlisted, 51
  over soft)`) all pass.
- Collection after split: `npx playwright test --list --reporter=json` ->
  **870 tests in 40 files** (38 - 1 + 3), chromium 290 / firefox 290 / webkit
  290; sorted `[projectName, describeChain..., testTitle]` multiset **100%
  identical** to baseline `playwright-titles.json`.
- Chromium runtime run of the three split files (6 workers, foreground):
  **34 passed / 0 skipped / 0 failed**, Playwright reported 4.2s, wall
  **5,510 ms**; per file `search` 12 passed, `deeplink` 15 passed,
  `reveal` 7 passed (= pre-split `ui-audit-s26.spec.ts` 34 passed). Raw JSON:
  `slice4-post-53-chromium.json`.

#### Task 5.4 — split baseline-filter, incident and slowest specs

- All test blocks moved verbatim; describe titles, `test.use` modifiers and
  in-test `test.skip` modifiers preserved:
  - `baseline-filter.spec.ts` **809** lines / 14 tests (13 filter/UI/URL/
    keyboard/responsive/print/German tests + `static baseline change filter`
    describe with its `test.use({ javaScriptEnabled: false })`);
    `baseline-filter-incident.spec.ts` **415** lines / 7 incident-panel tests
    reopening `test.describe('baseline change filter')` so full titles stay
    identical. 14 + 7 = 21 = pre-split baseline-filter Chromium tests.
    `beforeAll` partition: core builds `mainReport`, `staticReport`,
    `noBaselineReport`, `rulesReport`, `outlineReport`, `retryReport`,
    `germanReport`, `multiReport`, `manyReport`; incident builds `mainReport`
    and `sameBaselineReport`; `baselineFile` is local to each `beforeAll`;
    each `afterAll` removes exactly its built reports/temp dirs.
  - `incident.spec.ts` **408** lines / 11 tests (panel render, row link, copy,
    collapse scoping, static/print, German, dark, wrap, plural, no-evidence);
    `incident-toggle.spec.ts` **647** lines / 10 tests (toggle keyboard/labels/
    static+JS, hash/deep links/reload, filters, expand-all, clipboard+lightbox).
    11 + 10 = 21 = pre-split incident Chromium tests. Both PDF tests keep their
    `test.skip(browserName !== 'chromium', ...)` modifier verbatim. Fixture
    partition: core builds `main`, `long`, `longSeven`, `german`,
    `staticReport`; toggle builds `main`, `german`, `staticReport`, `filtered`,
    `evidence`; reference scan confirmed `evidence` is used only in toggle.
  - `slowest.spec.ts` **462** lines / 7 tests (top three/full rows/hostile/
    German/plural/print/no-flag/empty/skipped); `slowest-filters.spec.ts`
    **548** lines / 11 tests (shared filters describe, unfiltered baseline
    print test, change-filter-hidden print test, no-scripting describe with
    `test.use({ javaScriptEnabled: false })`, feature style). 7 + 11 = 18 =
    pre-split slowest Chromium tests. Fixture partition: core builds `top`,
    `full`, `german`, `germanOne`, `germanSingle`, `plain`, `empty`, `skipped`;
    filters builds `top`, `staticReport`, `baselineReport`,
    `staticBaselineReport`, `tagged` (+ local `baselineDir` tracked in its
    cleanup list); baseline reports are built ONLY in the filter file, so the
    baseline-dependent unfiltered print test (source line 751) moved to the
    filter file while the plain print test stays in core.
- Fixture AST/reference checker (`check-split-references.mjs`, TS7 AST,
  gitignored) PASS for all three pairs; declared fixture vars equal test refs
  and `afterAll` refs, and no file references a fixture built only in its
  sibling:
  - baseline-filter core declared/ref =
    `germanReport,mainReport,manyReport,multiReport,noBaselineReport,outlineReport,retryReport,rulesReport,staticReport` (14 tests);
    incident = `mainReport,sameBaselineReport` (7 tests).
  - incident core = `german,long,longSeven,main,staticReport` (11 tests);
    toggle = `evidence,filtered,german,main,staticReport` (10 tests).
  - slowest core = `empty,full,german,germanOne,germanSingle,plain,skipped,top`
    (7 tests); filters =
    `baselineReport,staticBaselineReport,staticReport,tagged,top` (11 tests).
- All six files <= 1000 hard (no `overLimit` entries); removed the remaining
  e2e allowlist entries (`baseline-filter.spec.ts`, `incident.spec.ts`;
  `slowest.spec.ts` removed at 5.2) -> `overLimit` = **14** entries (2 src +
  12 unit), sorted, `rootEntries.src` 20 / `rootEntries.test` `[]` unchanged.
- Gates: `npm run typecheck`, `npm run lint` (0 warnings), `npm run lint:dead`
  (knip exit 0, same 2 configuration hints), `npm run format:check` (404
  files), `npm run hygiene` exit 0 (`ratchet: ok (358 files checked, 14
  allowlisted, 50 over soft)`; 1253 tracked files) all pass.
- Collection after split: `npx playwright test --list --reporter=json` ->
  **870 tests in exactly 43 spec files** (38 - 4 + 9), per-project chromium 290
  / firefox 290 / webkit 290; sorted `[projectName, describeChain...,
  testTitle]` multiset **100% identical** to baseline `playwright-titles.json`
  (zero missing / added / renamed).
- Real three-engine run of all 9 split files (Chromium, Firefox, WebKit; 6
  workers; foreground): **282 tests, 278 passed / 4 skipped / 0 failed / 0
  flaky**, Playwright `stats.duration` 81,300 ms, wall **82,641 ms** (reported
  1.4m). Per-project vs baseline for the same 94 pre-split tests (from
  `playwright-results-raw.json`):
  - chromium: baseline 94 passed / 0 skipped / 0 failed; post-split 94 / 0 / 0
  - firefox: baseline 92 passed / 2 skipped / 0 failed; post-split 92 / 2 / 0
  - webkit: baseline 92 passed / 2 skipped / 0 failed; post-split 92 / 2 / 0
  Post-split per-file pass/skip: baseline-filter 14/0, baseline-filter-incident
  7/0, incident 10/1 (firefox/webkit) + 11/0 chromium, incident-toggle 9/1
  (firefox/webkit) + 10/0 chromium, slowest 7/0, slowest-filters 11/0,
  ui-audit search/deeplink/reveal 12/0, 15/0, 7/0 on all engines. Skips are
  exactly the two Chromium-only PDF tests per non-Chromium engine. Raw JSON:
  `slice4-post-54-all-engines.json`.

#### Task 5.5 — B-084 canonical render byte pins

- Created `test/helpers/asset-pins.ts` (6 physical lines, helper soft 400)
  exporting the canonical asset SHA-256 pins:
  - `CLIENT_SCRIPT_SHA256 = '68d10a207e1b519218acc68fcdc3234e4049cabaa4ae333872d3982451c45604'`
  - `REPORT_CSS_SHA256 = '45e9071847cc5be5ada5ed7cf61b1623bb39ea8a5cbf7732ba9827f9cc25c492'`
  All 3 Red consumers (`test/render/render-baseline-filter.test.ts`,
  `test/render/slowest-s14.test.ts`, `test/render/render-incident-html.test.ts`)
  import the shared constants; both values equal the baseline
  `hashes-baseline.json` assets and `check-byte-hashes.mjs` PASS entries; knip
  reports 0 unused exports.
- `test/render/render-characterization.test.ts` holds the 10 option-row pins
  (all `CHUNK_OPTION_CASES` names exactly once, checked in one coverage
  `expect` plus one per-row hash `expect`) in the new canonical test full title
  `render characterization > keeps the option variants at the pinned pre-change bytes`;
  the file's 9 fixture rows + outline summary + Trends + 10 option rows = 21
  canonical pinned render rows, all hash values preserved.
- Dropped exactly the 3 duplicate `row.sha256` static `expect(` lines:
  `test/render/render-chunks.test.ts` (1) and
  `test/cli/report-chunks-cli.test.ts` (2). Cleaned newly unused locals: local
  `sha256()` helper removed from both files; `createHash` import removed from
  `report-chunks-cli.test.ts`; `createHash` kept in `render-chunks.test.ts` for
  `scriptHash`. All other assertions and test titles unchanged; Red test
  changes untouched.
- Static `expect(` inventory (regex `\bexpect\(`), before HEAD -> after Red ->
  after Implementer:
  - `test/render/render-characterization.test.ts`: 5 -> 7 -> **7** (+2)
  - `test/render/render-chunks.test.ts`: 87 -> 87 -> **86** (−1)
  - `test/cli/report-chunks-cli.test.ts`: 10 -> 10 -> **8** (−2)
  - `test/render/render-baseline-filter.test.ts`: 49 -> 49 -> **49** (0)
  - `test/render/slowest-s14.test.ts`: 142 -> 142 -> **142** (0)
  - `test/render/render-incident-html.test.ts`: 54 -> 54 -> **54** (0)
  - Net across the 3 B-084 hash-table/chunk files: 102 -> **101** (**−1**).
- Targeted Vitest: 7 files (characterization, render-chunks,
  report-chunks-cli, render-baseline-filter, slowest-s14,
  render-incident-html, render-golden), **63 passed / 0 failed**.
- Gates: `npm run typecheck` exit 0, `npm run lint` exit 0 (0 warnings),
  `npm run lint:dead` (knip) exit 0 (same 2 configuration hints),
  `npm run format:check` pass (405 files), `npm run hygiene` exit 0.
- Full unit suite (`npm run build` exit 0, then
  `npx vitest run --reporter=json
  --outputFile=research-internal/structure-ratchet-baseline/vitest-post-55.json`):
  **209 test files, 4,434 tests collected = 4,366 passed / 4 failed / 64
  skipped**. Failing assertions are ONLY the known stale-parity pins:
  `test/compat/compat-cjs.test.ts` (1: tarball length 97 vs 105) and
  `test/tooling/build-parity.test.ts` (3: `dist/cli.js` 495,890 vs 493,700;
  dist set 81 vs 89; missing `dist/artifacts.d.ts`). `test/tooling/package-manifest.test.ts`
  and `test/report/display-uri-hardening-s9.test.ts` PASS.
- Unit title multiset: sorted 4,433 pre-slice3 titles (`vitest-titles-pre-slice3.json`)
  plus the exact 1 new title
  `render characterization > keeps the option variants at the pinned pre-change bytes`
  equals the 4,434 current sorted titles (multiset equality true, 0 other
  additions/removals).
- `node research-internal/structure-ratchet-baseline/check-byte-hashes.mjs`:
  **PASS (99 checks)** — all public declarations, report/summary/CI/email/
  manifest/history/characterization/golden/chunk-option/asset bytes unchanged;
  4 bundle sizes within ceilings. `git diff --stat -- test/fixtures` empty.

#### Task 5.6 — full three-engine browser suite verification

- Fresh `npm run build` exit 0 (dist unchanged). Host: AMD Ryzen 5 5600
  6-Core Processor (12 logical CPUs), 15.92 GB, Windows 11 Pro
  10.0.26300 x64, Node v26.15.1, npm 12.2.3, Playwright 1.66.1
  (`@playwright/test` `^1.66.1`). Workers **6** (raw report
  `config.workers = 6`, same as baseline). Exact command:
  `npm run test:e2e -- --reporter=dot,json` with
  `PLAYWRIGHT_JSON_OUTPUT_FILE=research-internal/structure-ratchet-baseline/pw-56-results.json`;
  exit code 0.
- Collection: `npx playwright test --list --reporter=json` (`pw-56-list.json`)
  reports **870 tests in 43 spec files** (per-project chromium 290 / firefox
  290 / webkit 290; 290 test definitions, 870 distinct titles). Sorted
  `[projectName, describeChain..., testTitle]` multiset **100% identical** to
  baseline `playwright-titles.json` (0 missing / 0 added / 0 renamed); the
  actual executed-run multiset (`pw-56-results.json`) is also **100%
  identical** to baseline.
- Per-project results vs baseline (identical):
  - chromium: **290 passed / 0 skipped / 0 failed**
  - firefox: **280 passed / 10 skipped / 0 failed**
  - webkit: **280 passed / 10 skipped / 0 failed**
  - total: **850 passed / 20 skipped / 0 failed / 0 flaky** (0 failures/
    flakes, so no isolated re-runs needed; per-test status equivalence
    verified against baseline: all 870 titles have the same pass/skip status
    and the 20-test skipped set is identical).
- Wall clock: **190,917 ms** vs baseline **201,659 ms** = **0.9467x**
  (**−5.33%**, −10,742 ms). The +20% stop threshold (241,991 ms) was not
  reached, so no repeat run was required. Raw Playwright `stats.duration`:
  189,647.513 ms vs baseline 200,416.718 ms.
- Sum of per-test last-result durations (same formula as baseline
  `playwright-results.json`): **907,255 ms including skipped result entries**
  (baseline 956,518 ms) and **904,651 ms excluding skipped** (passed/failed/
  timedOut only; baseline 951,296 ms). Per project incl skipped: chromium
  134,599 ms (baseline 139,525), firefox 455,828 ms (baseline 502,442),
  webkit 316,828 ms (baseline 314,551).
- Cleanup: removed ignored `test-results/`; `playwright-report/` and
  `blob-report/` were not created; `git status --porcelain` clean and
  `git diff --stat -- test/fixtures` empty. Gitignored artifacts:
  `pw-56-list.json`, `pw-56-titles.json`, `pw-56-results.json`,
  `pw-56-meta.json`, `pw-56-run.log`, `pw-56-summary.json`,
  `run-pw-56.mjs`, `analyze-pw-56.mjs`.

### Slice 5 — tasks 6.1 and 6.2 (build re-check and guarded parity re-pin)

#### Task 6.1 — build, bundle sizes, build median and byte/hash invariants

- Fresh `npm run build` exit 0 (clean build, no warnings beyond the standard
  asset/tsdown logs). Bundle sizes vs pre-change baseline and +2% ceilings:

  | Bundle | Measured bytes | Baseline bytes | Delta | +2% ceiling | Result |
  | --- | ---: | ---: | ---: | ---: | --- |
  | `dist/cli.js` | 493,700 | 495,890 | -2,190 | 505,807 | PASS |
  | `dist/index.js` | 421,295 | 422,077 | -782 | 430,518 | PASS |
  | `dist/compat/cucumber-html-reporter.js` | 18,761 | 18,696 | +65 | 19,069 | PASS |
  | `dist/compat/cucumber-html-reporter.cjs` | 300 | 300 | 0 | 306 | PASS |

- Five sequential foreground `npm run build` wall times:
  `[1642, 1634, 1631, 1638, 1619]` ms; **median 1,634 ms** vs baseline
  1,653 ms = **0.9885x** (well under the 1.2x limit of 1,983.6 ms). Raw
  timings: `research-internal/structure-ratchet-baseline/build-timings-post-61.json`.
- `node research-internal/structure-ratchet-baseline/check-byte-hashes.mjs`:
  **PASS (99 checks)** — 3 public declaration hashes (`1a222efa...`,
  `cfc76693...`, `eaf9f492...`), built CLI report 96,428 B
  `b4418979...`, all 9 characterization renders, summary-minus-example,
  trends, 10 chunk-option cases, both golden files, summary/CI/email/
  manifest/history artifacts, all four asset constants (`CLIENT_SCRIPT`
  17,492 B `68d10a20...`) and all 4 bundle ceilings unchanged.
- `npx vitest run test/render/render-characterization.test.ts
  test/render/render-golden.test.ts`: **2 files / 14 passed**.

#### Task 6.2 — guarded parity re-pin

- Pre-`parity:update` snapshot (`parity-pre-62.json`): 74 declarations,
  81 dist entries, 97 tarball entries, manifest
  `d94aa702...`; saved `publicDeclarationHashes` and `report.sha256`.
- Ran `npm run build` (clean tree verified) then
  `npm run parity:update -- "--baseline=structure ratchet over 0.9.1 on 0.9.0
  release baseline 2b57000"`. `git status --porcelain` after the run showed
  **only** `test/fixtures/build/parity.json` modified.
- `node research-internal/structure-ratchet-baseline/verify-parity.mjs`
  **PASS** (all assertions):
  - `declarationCount` **82** (81 `.d.ts` + 1 `.d.cts`), equal to
    `declarationHashes` key count, `distEntries` declaration count, and the
    exact sorted set emitted by a fresh single
    `npx tsc -p tsconfig.build.json --outDir <temp>` pass (temp dir deleted).
  - `declarationManifest.sha256` `06d946ce2d56203ed5ba18b0182760d49ee99a9be941c6dec427879d71cca4bb`
    (prefix `06d946ce`), recomputed equal from the 82 declaration hashes.
  - `distEntries` **89** = 82 declarations + 4 JS bundles + 3 `.js.map`
    (non-map dist **86**), exactly equal to the sorted local `dist/` listing.
  - `tarballEntries` **105** (19 non-dist literal files + `package.json` +
    86 non-map dist), 0 `.map`, exactly equal to real
    `npm pack --dry-run --json --ignore-scripts` output.
  - `baseline` = `structure ratchet over 0.9.1 on 0.9.0 release baseline
    2b57000` (contains both `2b57000` and `0.9.0`).
  - `publicDeclarationHashes` (all 3) and `report.sha256` (`b4418979...`)
    byte-identical to pre-6.2 and to `EXPECTED_PUBLIC_HASHES` /
    `EXPECTED_REPORT_SHA256` in `test/tooling/build-parity.test.ts`;
    `dist/display-path.d.ts` still starts with `24047463`.
  - Bundles (`preChangeBytes` / `ceilingBytes`): `dist/cli.js`
    493,700 / 503,574; `dist/index.js` 421,295 / 429,720;
    `dist/compat/cucumber-html-reporter.js` 18,761 / 19,136;
    `dist/compat/cucumber-html-reporter.cjs` 300 / 306.
- Pinned-test updates:
  - `test/tooling/build-parity.test.ts`: manifest hash
    `06d946ce...`; counts 89/105/86/19/82 (`.d.ts` 81); 4
    `expectedPreChangeBytes`. `EXPECTED_PUBLIC_HASHES`,
    `EXPECTED_REPORT_SHA256` and both legacy `it` titles
    (`emits the exact 81-file dist set with no chunks`, `keeps all 74
    declarations byte-identical and pins the manifest hash`) kept unchanged
    to preserve the Vitest title multiset.
  - `test/compat/compat-cjs.test.ts`: packed/dist counts derived from
    `parityFixture.tarballEntries.length` and non-map `distEntries`.
  - `test/tooling/package-manifest.test.ts`: renamed exactly one title
    `rejects packed source maps and accepts the 97-entry map-free list` ->
    `rejects packed source maps and accepts the map-free parity list`;
    78/97 assertions derived from `parity.json` (`tarballEntries`);
    `clean97` -> `cleanList`; `toHaveLength(18)` literal files, the 80-entry
    synthetic filler test and the 12-file `distFiles` sample (all 12 paths
    verified present in `distEntries`) unchanged.
  - `test/report/display-uri-hardening-s9.test.ts`: counts 82/89/105,
    manifest prefix `/^06d946ce/`, ceilings `503_574`, `429_720`,
    `19_136`, `306`; `/^24047463/`, full `dist/index.d.ts` hash and
    `/^b4418979/` unchanged.
  - `test/tooling/tooling-config.test.ts` checked by grep: no reference to
    `test/build-parity.test.ts`, left untouched (1,451 physical lines);
    `test/input/playwright.test.ts` untouched (2,191).
  - Task 6.2 stale-count grep over the 4 files for
    `toHaveLength(81|97|78|74)`, `toBe(74|81|97|78)`, `78-entry`,
    `97-entry`, `^d94aa702` and `clean97`: **0 matches**.
- Verification on the re-pinned tree:
  - `npx oxfmt` on the 4 files; `npm run hygiene` exit 0 (`ratchet: ok
    (359 files checked, 14 allowlisted, 50 over soft)`); `typecheck`, `lint`
    (0 warnings), `lint:dead` (knip exit 0, same 2 configuration hints),
    `format:check` (405 files) all exit 0.
  - 4 parity suites: **4 files / 413 passed**.
  - `package-pdf`, `report-surfaces`, `tooling-config`, `governance-rules`,
    `size-ratchet`, `release-workflow`: **6 files / 186 passed**
    (`package-pdf` and `report-surfaces` unchanged and green).
  - Full `npx vitest run --reporter=json --outputFile=.../vitest-post-62.json`:
    **209 files, 4,434 collected = 4,370 passed / 0 failed / 64 skipped**
    (exit 0; zero failures anywhere).
  - Title multiset vs baseline `vitest-titles.json` (4,265): **170 added**
    (168 from the 7 enumerated new contract files: 67 + 37 + 22 + 8 + 15 +
    13 + 6; 1 B-084 title
    `render characterization > keeps the option variants at the pinned pre-change bytes`;
    1 renamed `map-free parity list` title) and **1 removed** (the old
    `97-entry` title) = 4,265 + 170 - 1 = **4,434**. Vs
    `vitest-titles-pre-slice3.json` (4,433): only that 1 rename + 1 B-084
    addition, net +1.

#### Task 6.3 — documentation, backlog and stale comment updates

- `docs/ARCHITECTURE.md`:
  - Moved module paths and headings updated: `src/report/artifacts.ts`
    (overview and `### src/report/artifacts` section), `src/cli/capabilities.ts`
    (overview and `### src/cli/capabilities` section).
  - Added `### src/input/playwright` subsection: 265-line entry preserving
    `parsePlaywrightJson` and option/result types plus the one-way five-module
    internal seam (`types.ts` 171, `validate.ts` 347, `paths.ts` 367,
    `attachments.ts` 359 using `isContained` from `src/path-identity.ts`,
    `plan.ts` 457; all `<= 600` soft).
  - Added `### src/report` facts/types bullets: 14 interfaces in
    `src/report/types.ts`; shared `src/report/facts.ts`
    (`StatusCounts`, `statusOf`, `durationMs`, `finiteDuration`,
    `emptyStatusCounts`, `countStatus`, `scenarioStatus`,
    `outlineCoordinate`) used by `model.ts`, `summary.ts`,
    `report/index-run.ts` and renderers; `result-message.ts` and
    `attempt-diagnostics.ts` ownership notes; `buildReportModel` in
    `model.ts` 752 lines and `summary.ts` 588 lines re-exporting
    `StatusCounts`.
  - CLI module tree and dependency-direction bullet now show
    `src/cli/capabilities.ts`, `src/cli/options.ts` (`CliOptions`,
    `planOptions`, `fail`/`fromError`, imports `../render/i18n.js`),
    `src/cli/warnings.ts` and `src/cli/execute.ts` importing
    `src/report/artifacts.ts`; verified against current `src/cli/` imports.
  - `## Testing` now opens with the final test layout (15 domain folders;
    `test/helpers/` + `test/helpers/workflow/`; flat `test/e2e/` 43 spec
    files / 870 runs across 3 projects; `test/e2e/helpers.ts` and
    `*-helpers.ts`; frozen `test/fixtures/`; no root tests/helpers) and the
    size-ratchet table (source 600/900, unit 800/1200, e2e 600/1000, helper
    400/600; soft advisory, hard fails, exact hard passes; root allowlists
    20 src / 0 test; 14 `overLimit` pins with removable/lowerable-only
    `maxLines` ceilings; exemption list) and the canonical characterization
    note (9 `Characterization` rows + 10 `Chunk parity` option rows +
    summary-minus-example + two-run Trends; shared
    `test/helpers/asset-pins.ts`; targeted golden/incident pins).
  - Updated the `all 74 declarations` line to `all 82 declarations`.
  - Rewrote 29 moved test/helper paths via `test-domain-map.json` (all
    Testing-section and tooling-config references now point to
    `test/<domain>/...` and `test/tooling/...`); workflow scanner paragraph
    now names the six `test/tooling/workflow-config*.test.ts` files, the
    `test/helpers/workflow/*.ts` modules, `test/tooling/release-workflow.test.ts`
    and `test/tooling/scorecard-workflow.test.ts`.
  - Historical dated alert snapshots intentionally left as written:
    `docs/ARCHITECTURE.md:1336` (`test/baseline-s4-helpers.ts:52`, S23
    2026-12-22 snapshot) and `docs/ARCHITECTURE.md:1353`
    (`test/pdf-header-s18.test.ts:94`, 2026-12-23 S20-B re-check snapshot).
- `CONTRIBUTING.md`:
  - `test/build-parity.test.ts` -> `test/tooling/build-parity.test.ts`;
    `test/pdf-header-s18.test.ts:94` -> `test/pdf/pdf-header-s18.test.ts:94`
    (line 94 still the templateText strip loop); six
    `test/tooling/workflow-config*.test.ts` files + `test/helpers/workflow/*.ts`
    named; `test/tooling/release-workflow.test.ts` and
    `test/tooling/scorecard-workflow.test.ts` updated; added a concise
    test-layout and size-ratchet sentence in the `npm run hygiene` guidance
    linking `AGENTS.md` `Code health and test layout`. Dependency currency
    section preserved intact. Historical S23 snapshot line
    `test/baseline-s4-helpers.ts:52` (now `CONTRIBUTING.md:87`) intentionally
    left as dated history.
- `docs/BACKLOG.md`:
  - Removed rows B-051, B-079, B-081, B-082 and B-084 from `## Open work`.
  - Added 5 resolved bullets at the top of `## Resolved` (2026-12-25 in #44
    `codebase-structure-ratchet`) with no archive-bound `openspec/changes/...`
    paths.
  - Added the structure-ratchet allowlist follow-up bullet at the top of
    `## Decisions (do not re-open without a trigger)`: 14 remaining
    `overLimit` pins (`src/display-path.ts` 1118, `src/input/legacy.ts` 1062
    and 12 unit tests), non-growing `maxLines` ceilings, lower/remove only,
    `display-path.ts` split deferred. Historical dated blocks untouched.
- Packed docs (grepped for moved `src/` and root `test/` paths; updated genuine
  current internal-path references only):
  - `DESIGN.md`: `src/cli/capabilities.ts`, `src/report/artifacts.ts`.
  - `SECURITY.md`: alert-inventory paths `test/helpers/baseline-s4-helpers.ts`
    and `test/pdf/pdf-header-s18.test.ts`.
  - `docs/CUCUMBER-COMPATIBILITY.md`: 6 producer test paths (including the
    runnable `npx vitest run` example) mapped to `test/input/`.
  - `docs/I18N.md`: `test/render/render-print.test.ts`.
  - `docs/JUNIT-XML.md`: `test/input/junit-producers.test.ts`,
    `test/input/junit.test.ts`.
  - Tarball contents change because packed docs changed; list/count unchanged
    (105 entries) and 6.4 re-measures packed bytes/SHA-256.
- `AGENTS.md`: unchanged (no stale moved paths).
- Stale comments updated (comment-only):
  - `src/render/third-party-notice.ts:3` `test/third-party-notice.test.ts` ->
    `test/render/third-party-notice.test.ts`.
  - `scripts/update-build-parity.mjs:5` `test/build-parity.test.ts` ->
    `test/tooling/build-parity.test.ts`.
- Post-comment rebuild verification: `npm run build` exit 0;
  `check-byte-hashes.mjs` **PASS (99 checks)**; `verify-parity.mjs` **PASS**
  (all 82 declaration hashes, dist/tarball inventory, public hashes and
  report sha unchanged).
- Stale-path scan: `check-docs-paths.mjs` reports **0** moved-path hits in
  packed docs, `AGENTS.md`, `CONTRIBUTING.md` and `docs/ARCHITECTURE.md` under
  exact backtick paths; broader grep finds only the 3 intentional dated
  historical lines above plus untouched `docs/research/**`. No absolute home
  paths in any edited doc.
- Verification:
  - `npx openspec validate codebase-structure-ratchet --strict`:
    `Change 'codebase-structure-ratchet' is valid` (exit 0).
  - Targeted run (test/docs, governance-rules, size-ratchet, tooling-config,
    build-parity, package-manifest, release-housekeeping, report-surfaces,
    scorecard-workflow, visual-gallery-s27, incident-collapse-s25):
    **25 files / 358 passed / 1 skipped** (359 collected).
  - `npm run typecheck`, `npm run lint`, `npm run lint:dead`,
    `npm run format:check` (405 files) and `npm run hygiene` all exit 0.
  - Full `npx vitest run --reporter=json
    --outputFile=research-internal/structure-ratchet-baseline/vitest-post-63.json`:
    **209 files, 4,434 collected = 4,370 passed / 0 failed / 64 skipped**
    (exit 0); title multiset identical to post-6.2 (`compare`: 4,434/4,434),
    baseline math 4,265 + 170 added - 1 removed = 4,434.

## Tasks 6.4 and 6.5 — Full local gate, 5-host DROP-IN and final evidence

Consolidated by the coordinator after tasks 6.1–6.3, task 6.4 full gate + 5-host
DROP-IN, task 6.6 blind reviews and fixer commit `96686d9`. All measurements
below were verified against command outputs and JSON result files. Machine
paths use `%TEMP%\...` notation (never absolute home paths, per hygiene).

### Full local gate before blind review (commit `0709d55`, 2026-12-25)

Host/tools: AMD Ryzen 5 5600 (6 cores / 12 logical CPUs), Windows 11 Pro
`10.0.26300` x64, Node `v26.15.1`, npm `12.2.3` (both release-pinned and
host-default npm), Playwright `1.66.1`, Vitest `5.1.2`. All commands ran
sequentially in foreground.

| Gate command | Exit | Wall (ms) | Verified result |
| --- | ---: | ---: | --- |
| `npm run hygiene` | 0 | 644 | `hygiene: checked 1254 tracked files and 1024 commits`; `ratchet: ok (359 files checked, 14 allowlisted, 50 over soft)`; `hygiene: ok` |
| `npm run check` | 0 | 81,770 | All stages green (i18n:check 24 passed, assets, typecheck, lint 0 warnings, knip exit 0 with the same 2 pre-existing hints, format:check 405 files, build, coverage). Unit suite: **209 files, 4,370 passed / 64 skipped (4,434 total), 0 failed**. |
| `npm run test:e2e` (run as `npm run test:e2e -- --reporter=dot,json` with `PLAYWRIGHT_JSON_OUTPUT_FILE` into gitignored folder) | 0 | 203,202 | **870 tests in 43 spec files**, **850 passed / 20 skipped / 0 failed / 0 flaky**; 6 workers; sorted title multiset 100% identical to baseline (870/870). |
| `npm run package:check` | 0 | 4,317 | Build green, **105 entries**, publint v0.3.25 strict `All good!`, attw v0.18.6 green (node16 CJS/ESM + bundler green; node10 ignored per existing config). |
| `npm run release:housekeeping` | 0 | 1,348 | `release:housekeeping: tarball: 105 entries, 420256 bytes; tracked files: 1254`; `release:housekeeping: ok`. |

- Coverage (thresholds 93 statements / 86 branches / 95 functions / 95 lines):
  statements **96.47%** (6,614/6,856), branches **92.24%** (5,565/6,033),
  functions **97.32%** (1,093/1,123), lines **97.51%** (5,898/6,048).
- Browser per-project results (unchanged vs baseline):
  chromium **290 / 0 / 0**, firefox **280 / 10 / 0**, webkit **280 / 10 / 0**
  (passed / skipped / failed). Viewports (320, 390, 768, 1024, 1440 px) and
  320 px at 200% text zoom run inside specs and passed in all three engines.
  Wall **203,202 ms** vs baseline **201,659 ms** = **1.0077x (+0.77%)** (isolated
  run in task 5.6 measured **190,917 ms**, −5.33%). Per-test duration sum:
  **938,812 ms** incl. skipped (baseline 956,518 ms) / **934,250 ms**
  executed-only (baseline 951,296 ms). 0 flakes, 0 retries.
- Post-gate tree clean (`git status --porcelain` empty, `test/fixtures/**` zero
  diff with 172 tracked fixture files).

### DROP-IN validation — five packed host rows (task 6.4, NO exception)

Maintainer explicitly approved running the five packed host rows (recorded in
`pir-dxr-evidence.md` and spec approval); no byte-identity exception was
requested or used. Verdict: **PASS — all 5 host rows pass with byte identity.**

- Method:
  - Pre-change baseline source exported via `git archive` of
    **`848e4588b6173060418427e93253818b514f6daa`** (`848e458`, pre-#44 code
    baseline, `package.json` version `0.9.1`).
  - Candidate source exported via `git archive` of **`0709d55972c2cc816e8cf87d133e2f06163df753`**
    (also version `0.9.1` — version bump deliberately excluded from #44).
  - `package-lock.json` byte-identical between ctrl and cand (SHA-256
    `4296e589…a38c`). Each extracted into a separate directory under
    `%TEMP%\tolkira-44-dropin-20261225\`, installed with `npm ci --ignore-scripts`
    and built with `npm run build`.
  - Both packed with **npm 12.2.3** (`npm pack --ignore-scripts`; host-default
    `npm --version` is also `12.2.3`, so no variance between release-pinned and
    host-default npm). Tarballs installed with `npm install --ignore-scripts`
    into two fresh isolated environments (`ctrl-env`, `cand-env`; 17 packages
    each, all installed package versions identical; optional peer
    `playwright-core` not auto-installed and absent in both — CLI/report runs
    unaffected, PDF out of scope).
- Tarballs:
  - **Control (`848e458`)**: `tolkira-0.9.1.tgz`, **418,338 B**, **97 entries**, **0 `.map`**, SHA-256 **`be9a59086f65ffe079c8ec6f87294019fd043fea0f8d57e125ecd9e7077a987d`** — byte-identical to the published `0.9.1` npm tarball.
  - **Candidate (`0709d55`)**: `tolkira-0.9.1.tgz`, **420,256 B**, **105 entries**, **0 `.map`**, SHA-256 **`baad6bdf9461f81cc18dd8755b1b035be1a073c215f2c664a68db5ff529137cd`** (after fixer `96686d9` tarball is 420,260 B / 105 entries / SHA-256 `ee7465da…9d`, see below — only packed doc changed).
- Input corpora (pinned host captures, no host/Maven/Docker re-run):
  fresh copy from `%TEMP%\tolkira-091-matrix-20261224\cand\inputs` to
  `%TEMP%\tolkira-44-dropin-20261225\inputs`. **46/46 input files verified by
  SHA-256 and byte size** against `evidence-inputs.json` (`copiedIdentically:
  true`, aggregate `640a64e939f4a2d89e7015da2130d8d24ff57fce0f4d81c7ce26f1fd456dd664`).
- Host pins and per-row results (all 9 cases across the 5 rows run in both
  packed packages with identical CLI argument strings and identical relative
  working-directory output paths, comparing `Buffer.compare === 0`):

| Row | Host and pin | Cases run | Compared files (default `report.html`, `static.html`, `summary.json` from `--json --details`, `ci.md` from `--ci markdown --ci-out`, `report.md` from `--index`) | Result |
| --- | --- | ---: | ---: | --- |
| 1 | Seed-Test `adessoSE/Seed-Test` `ce2cad890bfda23f49cb9b2c47182f49df846f20` | 2 (`row1-story`, `row1-group`) | 10 | **Pass** — 10/10 byte-identical ctrl vs cand (and match cached 0.9.1 candidate); exits 0, stderr empty/equal. Compat shim `tolkira/compat/cucumber-html-reporter` (ESM `import` and CJS `require`) also byte-identical on `shim-story.html` (100,404 B), `shim-group.html` (119,102 B) and group sidecar `.json` (21,579 B, `f2dcd170…`). |
| 2 | Official `@cucumber/cucumber@13.3.0` (`13.3.0`) | 4 (`row2-legacy`, `row2-messages`, `row2-alt-legacy`, `row2-alt-messages`) | 20 | **Pass** — 20/20 byte-identical; exits 0, stderr empty/equal. |
| 3 | `debs-obrien/playwright-movies-app` `5d2cdf08e12a454132b6c86b3f72718d257ca460` | 1 (`row3-playwright`) | 5 | **Pass** — 5/5 byte-identical; exit 0, stderr empty/equal. |
| 4 | `spring-projects/spring-petclinic` (JUnit XML) `500158f732419217507c7656904b8e6aa1bcc0d6` | 1 (`row4-junit`) | 5 | **Pass** — 5/5 byte-identical; exit 0, stderr empty/equal. |
| 5 | `cucumber/cucumber-jvm-examples` `f71480fba12239cc10c8d1a87fab69cfcf31686c` | 1 (`row5-cucumber-jvm`) | 5 | **Pass** — 5/5 byte-identical; exit 0, stderr empty/equal. |

- Total **45/45 output files byte-identical** across all 5 host rows. Additional
  CLI parity checks: `--version` identical (`0.9.1`, 6 B) and `--capabilities`
  identical (1,463 B). Per-file SHA-256 values recorded in gitignored
  `research-internal/structure-ratchet-baseline/dropin-44/dropin-results.json`.

### Final parity inventory and pinned invariants (task 6.2 re-pinned, unchanged after 6.3/fix)

- `declarationCount` = **82** (81 `.d.ts` + 1 `.d.cts`) — matches
  `declarationHashes` keys, declaration entries in `distEntries` and the exact
  sorted set emitted by a single clean `npx tsc -p tsconfig.build.json
  --outDir <temp>` pass (verified via `research-internal/structure-ratchet-baseline/verify-parity.mjs`).
  The +8 declarations vs baseline 74 are the new internal modules:
  `src/report/facts.ts`, `src/report/types.ts`, the five new Playwright internal
  modules under `src/input/playwright/` and `src/cli/options.ts` (entry files
  unchanged count).
- `distEntries` = **89** (82 declarations + 4 JS/CJS bundles + 3 `.js.map`
  files; non-map dist entries **86**), equals local `dist/`.
- `tarballEntries` = **105** (86 non-map dist entries + 19 non-dist entries
  including `package.json`), **0 `.map`**, exact match to real
  `npm pack --dry-run --json --ignore-scripts`.
- `declarationManifest.sha256` = **`06d946ce2d56203ed5ba18b0182760d49ee99a9be941c6dec427879d71cca4bb`**
  (prefix `06d946ce`).
- `baseline` = `"structure ratchet over 0.9.1 on 0.9.0 release baseline 2b57000"` (contains `2b57000` and `0.9.0`).
- Unchanged hard invariants (asserted programmatically before and after
  `parity:update` and after task 6.3 comment-only edit):
  - `publicDeclarationHashes` byte-identical to baseline and pinned in
    `EXPECTED_PUBLIC_HASHES`:
    `dist/index.d.ts` `1a222efaa19b32559f98f3431dd4faccaaca251e91d3578c057034e7066c6d0d`,
    `dist/compat/cucumber-html-reporter.d.ts` `cfc766937702a216ea5b566f73b3c5704a804b3ed2ff8f3091220d48bf43c723`,
    `dist/compat/cucumber-html-reporter.d.cts` `eaf9f492d13e945e54972cedb884b6f757ee8a9edeebb70045afd27f4426f4bd`.
  - `report.sha256` = `b4418979791fc19d392a0ee82e025f9e0d73b98dbf8adf8a89d1bf0b9cc204ad` (`EXPECTED_REPORT_SHA256` unchanged).
  - `dist/display-path.d.ts` hash still starts with `24047463`.
  - Reusable byte checker `check-byte-hashes.mjs`: **99/99 checks PASS** (all
    9 fixture + 10 chunk-option + summary-minus-example + two-run Trends
    hashes, both goldens, summary/CI/email/manifest/history, `CLIENT_SCRIPT`
    17,492 B `68d10a20…`, `REPORT_CSS` 46,074 B, `BASELINE_SCRIPT`/`BASELINE_CSS`).
- Bundles (`preChangeBytes` / new `ceilingBytes` vs old baseline and old ceiling):
  - `dist/cli.js`: **493,700** / **503,574** (old 495,890 / old ceiling 505,807)
  - `dist/index.js`: **421,295** / **429,720** (old 422,077 / old ceiling 430,518)
  - `dist/compat/cucumber-html-reporter.js`: **18,761** / **19,136** (old 18,696 / old ceiling 19,069)
  - `dist/compat/cucumber-html-reporter.cjs`: **300** / **306** (old 300 / old ceiling 306)
- Build wall-time medians: baseline 5-run median **1,653 ms**; post 5-run times
  `[1642, 1634, 1631, 1638, 1619]` ms -> median **1,634 ms** = **0.9885x** (limit
  1.2x = 1,983.6 ms). Independent interleaved temp builds by PCA: 1,938.9 ms vs
  2,009.0 ms baseline (both −3.5% and task 1.3 same-host medians consistent).

### Final packed tarball evidence (post-fixer commit `96686d9`, npm 12.2.3)

Measured after review fixer (only packed doc `docs/CUCUMBER-COMPATIBILITY.md`
changed in fixer relative to `0709d55`; `dist/` unchanged):

- Size: **420,260 B** (npm-reported `size` matches actual `.tgz` byte length).
- Entries: **105** (all unique), **0 `.map`**, entry set 100% equal to
  `parity.json` `tarballEntries` (82 declarations + 4 JS/CJS bundles = 86 non-map
  `dist/` entries, plus 19 non-dist entries).
- SHA-256: **`ee7465daac1c88bdcdc5a659ce7106d1d55fdf49ecdfcd49ee1b522fdc9c839d`**
  (deterministic on repeated `npm pack` of the same tree with npm 12.2.3).
- Growth vs published 0.9.0 baseline 416,596 B: **+3,664 B (+0.88%)** — well
  under the +10% limit (**458,255 B** max). Growth vs task 1.3 baseline 418,338 B:
  **+1,922 B (+0.46%)**, explained by the +8 net new `.d.ts` files plus updated
  moved test paths in packed docs.
- `package:check` on `96686d9`: **PASS** (publint `All good!`, attw green,
  105 entries). `release:housekeeping` on `96686d9`: **PASS**
  (`105 entries, 420260 bytes`, growth within 10%).

### Unit title-multiset evidence (task 1.3 baseline -> final)

Using `[...assertionResult.ancestorTitles, assertionResult.title].join(' > ')`
(without file path, sorted UTF-16 multiset) via reusable gitignored extractor
`extract-vitest-titles.mjs`:

- Task 1.3 baseline: **197 files, 4,265 tests** (4,201 passed + 64 skipped).
- After Slice 1 and Slice 2 additions, before Slice 3 moves (task 4.1):
  **4,433 tests** — **0 baseline titles missing or renamed**, **+168 added**
  titles, all belonging to exactly the **7 enumerated new contract test
  files**: `size-ratchet.test.ts` (67), `governance-rules.test.ts` (37 — final
  count after 4.1 additions), `report-facts.test.ts` (22),
  `playwright-split.test.ts` (8), `cli-options-execute.test.ts` (15),
  `render-cleanups.test.ts` (13), `module-layout.test.ts` (6) = 67+37+22+8+15+13+6
  = **168**.
- After task 4.2 (helper move + workflow split): sorted title multiset
  **4,433/4,433 identical** to pre-Slice-3 snapshot.
- After task 4.3 (AST move of 196 root tests into domain folders): sorted
  title multiset **4,433/4,433 identical** to pre-Slice-3 snapshot (and
  `findModuleSpecifiers` count preserved per file 196/196).
- Workflow split title & assertion preservation: old
  `test/workflow-config.test.ts` had **97 tests / 97 distinct full titles**
  and **97 `it(` / 425 `expect(`** static counts. The six files in
  `test/tooling/` have per-file `it(` counts **26 / 13 / 14 / 19 / 17 / 8** (= 97)
  and `expect(` counts **90 / 52 / 72 / 103 / 64 / 44** (= 425); the 3 scanner
  files reopen `describe('workflow contract scanner')` holding 13+14+19 = 46
  distinct titles. Vitest run of the 6 files: **97 passed, 97 distinct titles,
  0 duplicates**, sorted multiset **100% identical** to the pre-split 97
  titles.
- B-084 (task 5.5) and task 6.2 mandated title rename:
  - +1 new test title: `render characterization > keeps the option variants at the pinned pre-change bytes` (10 option hashes now canonical in one row loop).
  - Exactly 1 mandated test title rename in `package-manifest.test.ts`:
    `rejects packed source maps and accepts the 97-entry map-free list` ->
    `rejects packed source maps and accepts the map-free parity list` (only
    title removed from baseline multiset; its replacement title is 1 added).
  - Final collected unit count after all slices and fixer: **209 files, 4,434
    tests** (4,370 passed + 64 skipped, **0 failed** — full suite green after
    parity re-pin, including all 4 parity suites). Multiset reconciliation vs
    1.3 baseline (4,265): 4,265 − 1 (renamed-away `97-entry` title) + 168 (7
    new files) + 1 (B-084 new title) + 1 (new `map-free parity list` title) =
    **4,434**; zero unexplained missing or changed baseline titles.
  - `test/tooling/tooling-config.test.ts` is exactly **1,451** formatted
    lines (`overLimit` pin 1,451, suppression map updated for moved paths).
  - Allowlist final state: `rootEntries.src` = 20 entries, `rootEntries.test` = `[]`, `overLimit` = **14** entries (2 `src` + 12 unit tests), all with
    `maxLines` equal to or below initial ceilings (all at margin 0, never raised).

### Playwright counts, assertion inventories and e2e runtime

- Collection: **870 tests in 43 spec files** (38 − 4 + 9), per project
  chromium 290 / firefox 290 / webkit 290. Sorted project-qualified title
  multiset `[projectName, describeChain..., testTitle]` (file:line stripped)
  is **100% identical** to the 870-entry task 1.3 baseline multiset at every
  checkpoint (`--list` post 5.2, 5.3, 5.4, post 5.5, task 6.4 gate and
  post-fixer run, and executed-run JSON).
- E2E static `expect(` totals across the 4 split groups (incl. extracted
  helper assertions where moved): SCR independently verified preservation:
  ui-audit 358 -> 128+162+54+14 = 358; baseline-filter 220 -> 86+134 = 220;
  incident 337 -> 91+245+1 = 337; slowest 245 -> 95+150 = 245. Test callback
  bodies AST-verified identical by CR (94/94 test bodies across the 4 original
  groups preserved ignoring whitespace/comments/trailing commas).
- `test/e2e/helpers.ts` unchanged at **509** lines (hard limit 600).
- E2E wall-time before vs after on same machine and workers (6 workers):
  baseline **201,659 ms**; isolated post runs **190,917 ms** (task 5.6, −5.33%)
  and **203,202 ms** (task 6.4 gate, +0.77%, duration sum 938,812 ms incl.
  skipped vs baseline 956,518 ms). After fixer `96686d9` (test/doc-only
  changes, no browser code changes): **224,290 ms** (+11.2% vs baseline) —
  measured while two parallel review subagents were running Vitest and temp
  worktree checks on the same host (contention; result quality still 850
  passed / 20 skipped / 0 failed / 0 flaky, 0 retries, title multiset 100%
  identical, duration sum 1,011,400 ms). All wall measurements are below the
  +20% stop threshold (**241,991 ms**); clean isolated CI runs verify again.

### B-084 static `expect(` inventory (recorded after task 5.5)

Static `expect(` counts (regex `\bexpect\(`):

| File | Baseline (pre-5.5) | Final | Delta |
| --- | ---: | ---: | ---: |
| `test/render/render-characterization.test.ts` | 5 | 7 | +2 (row coverage + per-row hash) |
| `test/render/render-chunks.test.ts` | 87 | 86 | −1 (removed duplicate `row.sha256` line) |
| `test/cli/report-chunks-cli.test.ts` | 10 | 8 | −2 (removed 2 duplicate `row.sha256` lines) |
| **Net across 3 B-084 files** | **102** | **101** | **−1** |
| `test/render/render-baseline-filter.test.ts` | 49 | 49 | 0 |
| `test/render/slowest-s14.test.ts` | 142 | 142 | 0 |
| `test/render/render-incident-html.test.ts` | 54 | 54 | 0 |

All 10 option hashes (`name`, `fixture`, `static`, `locale`, `history`,
`baseline` flags unchanged, rendered with title `'Chunk parity'`) are
preserved verbatim in the canonical table and pass. `test/helpers/asset-pins.ts`
holds `CLIENT_SCRIPT_SHA256` (`68d10a20…`) and `REPORT_CSS_SHA256` (`45e90718…`),
shared by the 3 consumer suites without dropping any of their assertions.

### Post-fix gate re-verification (fixer commit `96686d9`)

- `npm run check` (run by fixer): exit 0 — 209 files, **4,370 passed / 64
  skipped / 0 failed** (4,434), coverage 96.47 / 92.24 / 97.32 / 97.51.
- `npm run package:check` and `npm run release:housekeeping` (coordinator):
  both exit 0 (results and tarball SHA `ee7465da…` above).
- Full `npm run test:e2e` on `96686d9`: exit 0 — 870 in 43 files, **850
  passed / 20 skipped / 0 failed / 0 flaky**, title multiset 100% identical,
  `build-parity.test.ts` 11/11 before and after, tree clean.
- `npm run hygiene` and `npx openspec validate codebase-structure-ratchet
  --strict`: exit 0 (0 warnings). Review re-runs and verdicts in
  `review-evidence.md`.

### Final task 6.7 handover packet

- Local commits only by all workers; **nothing pushed by workers**, no
  `Co-authored-by`, no `Closes #44` / `Fixes #44`, no model names in files.
- `npm run hygiene` and `npm run format:check` green before the task 6.7
  commit (coordinator). Full review set PASS (PSA initial FAIL resolved in
  `96686d9` and verified PASS on re-review; SCR/CR/DAR/STR/PCA/SEC PASS;
  CMP not triggered, UXR/ILA applicability notes and MKT release timing
  recorded in `review-evidence.md`).
- Coordinator next steps (outside worker scope): push once to `origin/main`,
  verify GitHub CI (all jobs including an actually executed `e2e-macos` and
  CodeQL with 0 new open alerts) on the exact pushed commit, then present the
  release decision to the maintainer (patch `0.9.2` vs minor `0.10.0`).
  No tag, stage, publish, issue close or archive without maintainer decision.
