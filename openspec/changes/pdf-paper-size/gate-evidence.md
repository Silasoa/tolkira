# Full local gate evidence — pdf-paper-size (B-030)

Date: 2027-01-01. Branch `main`, HEAD
`fe66336ce9b8b69bf102a000c0c245200532420d` (`fe66336`,
`fix(pdf): re-pin measured bundle sizes after lint fix (B-030)`). Gate slice
commits: `edf453e` (implementation), `c5f1934` (docs and help/parity pins),
`ef28b87` (type-aware lint fix), `667598d` (args.ts formatting),
`fe66336` (measured bundle re-pin after the lint fix). Tracked tree clean
before and after the gate (`git status --porcelain` empty, `git diff --check`
exit 0). Host: Windows `win32`/x64, Node `v26.15.1`, npm `12.2.3`,
Playwright `1.66.1`, Chromium `161.0.8219.4`, OpenSpec `2.5.0`.

## Task 5.1 — full local gate (foreground, sequential)

| Command | Exit | Result |
| --- | ---: | --- |
| `npm run hygiene` | 0 | PASS — 1410 tracked files and 1083 commits checked; ratchet ok (390 files checked, 14 allowlisted, 55 over soft) |
| `npm run check` | 0 | PASS — i18n:check **1 file / 29 tests passed**; assets `catalogs.ts` 232 keys × 2 locales, `styles.ts` 46,394 + 1,350 B, `client-bundle.ts` 17,487 B (budget 17,500) + baseline 3,353 B (budget 6,000); typecheck; lint (0 warnings); knip (exit 0, 2 informational configuration hints); format:check (441 files clean); build; test:coverage **231 test files passed, 4,674 passed | 64 skipped (4,738 tests)**, 77.00 s |
| `npm run test:e2e` | 0 | PASS — **948 tests, 918 passed, 30 skipped, 0 failed**, 4.0 m; per project: **chromium 316 passed / 0 skipped**, **firefox 301 passed / 15 skipped**, **webkit 301 passed / 15 skipped**. Viewports 320/390/768/1024/1440 px plus 320 px at 200 % text zoom included; Chromium PDF custom cases in `test/e2e/pdf-paper.spec.ts` (3 tests) and existing `test/e2e/pdf.spec.ts` (7 tests) passed; Chromium-only PDF tests skipped on Firefox/WebKit with the existing message |
| `npm run package:check` | 0 | PASS — `publint` all good; `@arethetypeswrong/cli` all green (ignored `cjs-resolves-to-esm` rule and `node10` resolution); tarball `tolkira-0.10.0.tgz` **106 entries** |
| `git diff --check` | 0 | clean |
| `openspec validate pdf-paper-size --strict` | 0 | `Change 'pdf-paper-size' is valid`, zero warnings |

Coverage summary from `npm run check`:

| Metric | Coverage |
| --- | ---: |
| Statements | 96.56 % (7,027 / 7,277) |
| Branches | 92.71 % (6,062 / 6,538) |
| Functions | 97.42 % (1,135 / 1,165) |
| Lines | 97.57 % (6,249 / 6,404) |

Focused pin/PDF batch re-run during evidence collection (`build-parity`,
`display-uri-hardening-s9`, `report-surfaces`, `render-characterization`,
`cli-equivalence`, `capabilities`, `pdf-format-cli-s17`,
`pdf-header-cli-s18`, `redact-paths-ci`, `redact-paths-summary`,
`pdf-paper`, `pdf-paper-cli`, `pdf-paper-docs`): **13 files passed,
474 passed | 1 skipped (475)**, 2.42 s.

### Retries and incidents

- No retries and no transient reruns during this final gate run.
- Earlier gate attempts on this change were deterministic failures, each
  fixed by a separate commit before this run: `oxlint` warnings at `c5f1934`
  (fixed in `ef28b87`), `oxfmt --check` on `src/cli/args.ts` (fixed in
  `667598d`) and measured bundle drift vs the parity fixture (re-pinned in
  `fe66336`, manifest/declarations/report hash unchanged). No B-031
  performance transient occurred: `performance.spec.ts` passed on Chromium
  and WebKit within its budget.

## Measured CLI surface (built `node dist/cli.js`)

| Invocation | Exit | Stream | Bytes | SHA-256 | Baseline status |
| --- | ---: | --- | ---: | --- | --- |
| `--help` | 0 | stdout | **3,823** | `eb50e0dd4e56de873f89db35004832ac9f7d7e5f38e537aab807cb670e001f7f` | new, intentionally re-pinned in `test/cli/cli-equivalence.test.ts` |
| bare usage (`[]`) | 2 | stderr | **3,823** | `eb50e0dd4e56de873f89db35004832ac9f7d7e5f38e537aab807cb670e001f7f` | new, intentionally re-pinned in `test/cli/cli-equivalence.test.ts` |
| `--capabilities` | 0 | stdout | **1,464** | `fa405b0483a90f8f23a6e55b3485968c8064d890998b377275e07ca0647f6e28` | **equal to baseline** (`baseline-evidence.md`) |
| `--version` | 0 | stdout | **7** | `dc24feb5bd35084d8ae32a4eafbec12352707d4662401fcbcc9bbd696cde77a9` | **equal to baseline** |

`--capabilities` output contains no `paper`/`pdfPaper` term and
`--capabilities --pdf-paper 100x150` exits 2 with the existing
`--capabilities takes no input and no other option; run tolkira --capabilities
alone` first stderr line. `--pdf-paper` sits immediately after the
`--pdf-format` help line; value-bearing `--help --pdf-paper nonsense` and
`--version --pdf-paper nonsense` exit 0; bare `--help --pdf-paper` exits 2.
All capability pins in `test/cli/*` and `test/docs/*` stayed at baseline.

## Bundles and B-088 2 % headroom

| Bundle | Pre-change baseline | Measured post-change | Delta | +2 % ceiling | Headroom |
| --- | ---: | ---: | ---: | ---: | ---: |
| `dist/cli.js` | 511,678 | **513,982** | +2,304 (+0.450 %) | 524,261 | 10,279 |
| `dist/index.js` | 438,882 | **439,792** | +910 (+0.207 %) | 448,587 | 8,795 |
| `dist/compat/cucumber-html-reporter.js` | 18,761 | **18,761** | 0 | 19,136 | 375 |
| `dist/compat/cucumber-html-reporter.cjs` | 300 | **300** | 0 | 306 | 6 |

Measured from `dist/` after `npm run check`/`npm run package:check` and
matching `test/fixtures/build/parity.json` (`preChangeBytes` and
`floor(preChangeBytes * 1.02)` ceilings). Both changed bundles stay well under
the B-088 2 % stop rule; values and ceilings match `evidence.md` sections
"Measured bundles, declarations and pins" and `baseline-evidence.md` baseline
row.

## Parity, declarations and pinned surfaces

- `test/fixtures/build/parity.json` measured counts unchanged from baseline:
  **83 declarations** (82 `.d.ts` + 1 `.d.cts`), **90 dist entries** (87
  non-map: 4 JS bundles + 83 declarations; 3 source maps), **106 tarball
  entries** (19 non-dist). Baseline label `pdf-paper custom paper over 0.10.0
  release on 0.9.0 baseline 2b57000`; declaration manifest SHA-256
  `eb7a190db65a9f643591f266e9ff69a47f9e20f012682fe813b67e90bdff6324`
  (unchanged). Built-dist `build-parity` tests confirm all 83 declaration
  hashes and 90 entry list match the fixture; only `dist/pdf.d.ts` and
  `dist/cli/{args,options,plan}.d.ts` differ from pre-change as recorded in
  `evidence.md`.
- `dist/index.d.ts`: **1,684 B** / `1a222efaa19b32559f98f3431dd4faccaaca251e91d3578c057034e7066c6d0d`
  — baseline unchanged (public re-export only).
- Compat declarations unchanged from baseline:
  `dist/compat/cucumber-html-reporter.d.ts` 453 B /
  `cfc766937702a216ea5b566f73b3c5704a804b3ed2ff8f3091220d48bf43c723`;
  `dist/compat/cucumber-html-reporter.d.cts` 466 B /
  `eaf9f492d13e945e54972cedb884b6f757ee8a9edeebb70045afd27f4426f4bd`.
- `test/tooling/report-surfaces.test.ts` passed at baseline unchanged.
- `test/report/display-uri-hardening-s9.test.ts` is **2,069 lines**
  (line-neutral, `overLimit` 2069/2069, allowlist untouched); report/public
  prefixes stay baseline: manifest prefix `eb7a190d`, report prefix
  `eba3e404`, public hash `1a222efa`, `dist/display-path.d.ts` prefix
  `24047463`; bundle ceiling pins updated to the measured 524,261 / 448,587
  in `fe66336`.
- Default report HTML, JSON summary, email, CI, history, index and manifest
  pins all stayed at the measured baseline (pinned tests passed in the full
  `test:coverage` suite; values recorded in `baseline-evidence.md`):
  - parity report `eba3e40494b60c50c1ff557daa2191e91156ba9d7ebe24810582d946563b79a3`;
  - S17 screenshot fixture report `d34196f5…`, summary `09c4be0d…`; S18 report
    `52b49cbe…`;
  - email default `74fb89bb…`;
  - CI defaults github 212 B `5a4d3008…`, azure 226 B `578d237c…`, generic
    206 B `bbcd0ce7…`, markdown 539 B `b38e89ad…`, no-baseline Markdown
    `008bd39c…`; CI fixture reports `e82aa4f9…`, `04a101e5…`, `ba1e1c50…`;
  - manifest 796 B `0bada12e…`, index 621 B `4b276439…`, summary 1,373 B
    `3efe28ed…`, history 854 B `0c58479b…`.
  No `--pdf-paper` field was added to manifest/summary/index/CI outputs.

## Default A4/Letter print options, MediaBoxes and PDF probe

Default and Letter print options are unpinned from baseline in passing unit
tests (`test/pdf/pdf-format-s17.test.ts`, `test/pdf/pdf-paper.test.ts`):
omitted options/`{}`/`{ format: undefined }`/`{ format: 'a4' }` ->
`{ format: 'A4', printBackground: true, preferCSSPageSize: true,
displayHeaderFooter: false }`; `{ format: 'letter' }` -> the same object with
`format: 'Letter'`; no margin object (12 mm comes from report CSS `@page`);
no `timeoutMs` by default (`writePdf` keeps `renderPdf(html, undefined)`);
header/page-number composition templates unchanged.

A fresh probe ran 2027-01-01 with the built `dist/index.js` `renderPdf` and
Chromium `161.0.8219.4` (simple HTML with `@page{margin:12mm}`), plus the built
CLI on `test/fixtures/legacy/happy.json`:

| Case | Observed MediaBox (pt) | Bytes | SHA-256 |
| --- | --- | ---: | --- |
| default (`renderPdf(html)`) | `0 0 595.91998 842.88` | 27,623 | `5d1d5ae248d793f6960894893b8d570cac55e2a02c92aacd4a0e998d44fcafff` |
| `{ format: 'a4' }` | `0 0 595.91998 842.88` | 27,623 | `5d1d5ae2…` (byte-identical to default in the same run) |
| `{ format: 'letter' }` | `0 0 612 792` | 27,610 | `c44e0592548ca24912f8366146af0c2e776e84c214fd4f37d21c935667410b91` |
| built CLI default (`--out … --pdf …`) | `0 0 595.91998 842.88` | 125,276 | `8fc249373a5126189ffbec78d349e0ae0cd31f2a9a7561fa743338279871f0ba` |

Observed A4 MediaBox 595.91998 × 842.88 pt and Letter 612 × 792 pt match the
baseline observed values in `baseline-evidence.md` exactly. No fixed baseline
real-PDF SHA pin exists (Chromium output is engine-dependent); the unit tests
pin the engine-byte passthrough view and CLI synthetic `PDF_BYTES` writes,
which passed. Within the probe, default and explicit `{ format: 'a4' }` were
byte-identical (`Buffer.compare` 0).

## Custom paper MediaBox evidence

`test/e2e/pdf-paper.spec.ts` passed on Chromium in the gate (custom
`100x150` with header/page-numbers and CLI/API page-count/MediaBox parity;
fractional `100.5x150.25`, `215.9x279.4` and landscape-shaped `150x100`;
12 mm insets ±2 pt; embedded screenshots/archive text; no
`about:blank`/URL/temp path/browser footer; non-engine invalid/conflict/
parse-time exit-2/no-file assertions). The same built API probe observed:

| Paper | Observed MediaBox (pt) | Nominal (mm × 72 / 25.4) | Difference (pt) | Within ±2 pt |
| --- | --- | --- | --- | --- |
| `100x150` | `0 0 283.91998 426` | 283.46 × 425.20 | +0.46 / +0.80 | yes |
| `100.5x150.25` | `0 0 285.12 426` | 284.88 × 425.91 | +0.24 / +0.09 | yes |
| `215.9x279.4` | `0 0 612.95996 792.95996` | 612 × 792 | +0.96 / +0.96 | yes |
| `150x100` | `0 0 426 283.91998` | 425.20 × 283.46 | +0.80 / +0.46 | yes (width > height) |

Custom paper bytes observed: `100x150` 27,619 B / `8e0f441b…`;
`100.5x150.25` 27,612 B / `4120c62b…`; `215.9x279.4` 27,624 B /
`8df073d6…`; `150x100` 27,622 B / `0e40ddf9…`.

## UXR narrow-paper decision

Recorded in `design.md` D2 and `red-run.md` "UXR decision (recorded)": narrow
custom paper is a print/delivery limit, not a mobile/report-shell layout
target. The 30 mm lower bound leaves a 6 mm content box inside the fixed 12 mm
print margins, so wide matrices may wrap or clip; docs state that limitation
and point to wider paper or browser print. No report HTML, CSS or mobile UI
change is made, so no separate UXR review is triggered; e2e asserts archive
text and embedded screenshots on `100x150`, not mobile readability of every
custom paper size.

## Tree and gate hygiene

- No production code, tests, pins or docs were edited during the gate run;
  this evidence file and the task 5.1 tick are the only files in the
  documentation commit.
- `git diff --check` exit 0; working tree clean modulo gitignored `dist/`,
  `coverage/` and `test-results/`.

## Post-review docs fix re-run (c4e6d5a)

Date: 2027-01-01. HEAD
`c4e6d5a58a2b59076b3edf99f0bba9fe688c215e` (`c4e6d5a`,
`docs(pdf): resolve custom-paper review contradictions and doc gaps (B-030)`).
The fixer commit changed only docs/evidence files (`DESIGN.md`,
`docs/AGENT-INTERFACE.md`, `docs/CI.md`, `docs/DROP-IN-VALIDATION.md`,
`docs/PDF.md`, `openspec/changes/pdf-paper-size/{evidence,host-evidence,red-run}.md`)
— no `src/`, `test/`, assets, parity fixture or pins — so all measurements in
the `3e8de19` gate section above remain valid.

| Command | Exit | Result |
| --- | ---: | --- |
| `npm run hygiene` | 0 | PASS — 1412 tracked files and 1086 commits; ratchet ok (390 files checked, 14 allowlisted, 55 over soft) |
| `npm run check` | 0 | PASS — i18n:check **1 file / 29 tests passed**; assets/typecheck/lint/knip/format:check/build clean; test:coverage **231 test files passed, 4,674 passed | 64 skipped (4,738 tests)**, 75.73 s; coverage unchanged at 96.56 % statements / 92.71 % branches / 97.42 % functions / 97.57 % lines |
| `npm run test:e2e` | 0 | PASS — **948 tests, 918 passed, 30 skipped, 0 failed**, 3.6 m; per project: chromium 316 passed / 0 skipped, firefox 301 passed / 15 skipped, webkit 301 passed / 15 skipped |
| `npm run package:check` | 0 | PASS — built and publint/attw all green; tarball `tolkira-0.10.0.tgz` **106 entries** |
| `npx vitest run test/docs` | 0 | PASS — **19 files, 127 tests passed**, 921 ms |
| `git diff --check` | 0 | clean |

No retries, transient failures or incidents in this re-run. Task boxes were
left unchanged.
