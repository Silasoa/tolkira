# Baseline evidence — report-filter-print-polish (#42)

Date: 2026-12-31. Change `report-filter-print-polish`, tracking issue
**GitHub #42**. Branch `main`, exact starting commit
`4cc58ca3d5408482728ecb56a453cc64dcfa89a0` (`4cc58ca`,
`docs(report): record incident density review evidence and finalize handoff
(#43)`). All prior 0.10.0 changes including `incident-panel-density` (#43) are
complete; this change is last in the agreed order. Host: Windows `win32`/x64,
Node `v26.15.1`, OpenSpec `2.5.0`.

This baseline is the measured post-#43 tree at implementation start. Values
from 0.9.2 are historical/indicative only and were not used as normative
literals.

## Clean tree at implementation start

- `git diff --exit-code -- src test scripts package.json package-lock.json`:
  exit 0 (empty diff; no production, test, script, package or lockfile change).
- `git status --short`: only the untracked contract folder
  `?? openspec/changes/report-filter-print-polish/`; tracked tree clean.
- Baseline capture was read-only: no asset regeneration, no production edit.

## Measured asset baseline

Measured by importing the current generated modules
(`src/render/styles.ts` and `src/render/client-bundle.ts`) with Node and
hashing the exact string values, not by copying old literals:

| Asset | Measured bytes | Measured SHA-256 | Budget / pin |
| --- | ---: | --- | --- |
| `REPORT_CSS` | **46,298 B** | `0bba59d69dddc184416ada7fb1f4dcf86b49229bc44ed41bab422c65342e2750` | matches `REPORT_CSS_SHA256` in `test/helpers/asset-pins.ts` |
| `CLIENT_SCRIPT` | **17,492 B** | `c1800e457db7837d53406807916230cf9f3ea03a45067ac71ffab2eb4d119309` | strict `< 17,500 B` (7 B headroom); matches `CLIENT_SCRIPT_SHA256` in `test/helpers/asset-pins.ts` |
| `BASELINE_SCRIPT` | **3,353 B** | `90da237bb9ad652b65f4cfc700bb7bfb9070a332459fbdaa70f089570b6ef03b` | ceiling 6,000 B (strictly under) |
| `BASELINE_CSS` | **1,350 B** | `adb8640706d16395ca56e66faf561ca3e706e51176051cc88c703753568062d1` | ceiling 6,000 B (strictly under) |

Catalog baseline: 232 total keys in each of `en` and `de`, 21 `client.*` keys
in each locale. Current target values before this change:

- `details.matrixHint` en `Executed scenarios only. Scroll for all status columns.`,
  de `Nur ausgeführte Szenarien. Für alle Statusspalten scrollen.`
- `format.megabytes` en/de `{count} MB` (report shell only; CLI `MB` text is
  separate and untouched).
- `triage.lead` en `{need} of {total, plural, one {# scenario needs} other {# scenarios need}} attention.`;
  `format.passedOfAttempted` en
  `{passed} of {attempted} attempted scenarios passed` (no English plural
  branches yet). German values already agree both noun and verb (`triage.lead`)
  and the attempted-scenario noun (`format.passedOfAttempted`).

## Measured `test/fixtures/build/parity.json` baseline

Read from the current fixture and verified by
`npx vitest run test/tooling/build-parity.test.ts` (exit 0, **1 file passed,
11 tests passed**):

- `baseline`:
  `0.10.0 incident density over strip-ansi CR fast path on 0.9.2 release on 0.9.0 baseline 2b57000`
  (contains `0.9.0` / `2b57000` tokens).
- `report.fixture`: `test/fixtures/legacy/happy.json`;
  `report.title`: `Characterization`;
  `report.sha256`:
  `01e91040100c16df452291b6498115e1fec1030bf2b348d8ad35539388c4551d`.
- Bundle budgets (`preChangeBytes` / `ceilingBytes`):
  - `dist/cli.js`: **511,479 / 521,708**
  - `dist/index.js`: **438,683 / 447,456**
  - `dist/compat/cucumber-html-reporter.js`: **18,761 / 19,136**
  - `dist/compat/cucumber-html-reporter.cjs`: **300 / 306**
- Declaration manifest SHA-256:
  `13e5e7d172cb561a403a7310118b847252f1087f094872c1968372e39a5a5653`
  (algorithm: POSIX-normalized dist-relative paths, sorted
  `"<path> <sha256>"` lines joined by newline, no trailing newline, UTF-8
  SHA-256).
- Public declaration hashes:
  - `dist/index.d.ts`:
    `1a222efaa19b32559f98f3431dd4faccaaca251e91d3578c057034e7066c6d0d`
  - `dist/compat/cucumber-html-reporter.d.ts`:
    `cfc766937702a216ea5b566f73b3c5704a804b3ed2ff8f3091220d48bf43c723`
  - `dist/compat/cucumber-html-reporter.d.cts`:
    `eaf9f492d13e945e54972cedb884b6f757ee8a9edeebb70045afd27f4426f4bd`
- Counts: declaration hashes `declarationCount` **83**, `distEntries`
  **90**, `tarballEntries` **106** (counted in the fixture; build-parity test
  confirms the dist tree matches).
- `sourceMaps`: `dist/cli.js.map`, `dist/compat/cucumber-html-reporter.js.map`,
  `dist/index.js.map`.
- `shebang`: `dist/cli.js` line `#!/usr/bin/env node`.

## Validation before any test edit

- `openspec validate report-filter-print-polish --strict`: exit 0,
  `Change 'report-filter-print-polish' is valid`, zero warnings.
- `openspec validate --specs`: exit 0, **10 passed / 0 failed (10 items)**;
  only the 16 pre-existing long-requirement (>500 characters) warnings in
  unchanged main specs remain (cli-api 3, compatibility 1, input-formats 3,
  report-rendering 9).

Task 1.1 is complete.
