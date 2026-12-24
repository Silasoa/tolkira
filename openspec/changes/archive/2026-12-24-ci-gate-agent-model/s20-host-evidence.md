# S20-C Part A — Full five-row packed-tarball host matrix (0.9.0 candidate)

Meta-issue #38, task 21.3 Part A. Date: 2026-12-23. Host: Windows 11 (win32),
Node `v26.15.1`, Chromium `159.0.8154.6` via repo Playwright `1.65.1`.

All five required rows of `docs/DROP-IN-VALIDATION.md` were run against the
**installed packed `tolkira-0.9.0.tgz` tarball CLI and API** (global prefix
install of the tarball, package subpath imports for the compat shim, and
`dist/index.js` / `dist/cli.js` resolved inside that installed package — never
the main working tree's `dist/`). Main working tree tracked files were not
modified, built, packed, committed or pushed by this worker.

## 1. Source export, build and packing

- Candidate commit: `881a3fa728fdaf5f555f308f621a5ddcb26e569d` (`881a3fa`).
- Clean source export: `git archive HEAD` extracted to
  `%TEMP%\tolkira-s20-candidate-src`, with a directory junction
  `node_modules` -> main repo `node_modules` (no `npm ci` needed; main tree
  `package.json` version `0.9.0` matches exported `package.json` `0.9.0`).
- `npm run build` inside the export: exit 0 (`tsdown` + `tsc -p tsconfig.build.json`).
- npm 12.2.3 installed in isolation via `npm install -g npm@12.2.3 --prefix
  %TEMP%\tolkira-s20-npm12`, invoked as `node <prefix>/node_modules/npm/bin/npm-cli.js`.
  CI pins npm the same way (`npm install -g npm@12.2.3` in `ci.yml` and
  `release.yml`). Packing runtime: Node `v26.15.1`, npm `12.2.3`.
- Plain pack: `npm pack --pack-destination %TEMP%\tolkira-s20-pack-plain --json`
  (npm 12.2.3) -> `tolkira-0.9.0.tgz`, **878,807 B**, **100 entries**
  (`size` field and disk length both 878,807; `files.length` = 100).
- SHA-256: `e9ae455f9e5442d12d06f5b88d947bc09e77486d8d6d517cc23e282732597ede`
  (uppercase `E9AE455F9E5442D12D06F5B88D947BC09E77486D8D6D517CC23E282732597EDE`).
- `TOLKIRA_PACK_DIR=%TEMP%\tolkira-s20-pack-check npm run package:check` run via
  npm 12.2.3 (`npm-cli.js run package:check`): exit 0. It rebuilt, packed,
  passed `verifyPackList` with **100 entries**, publint `--strict` and attw
  (expected `node10` ignored; all node16/bundler resolutions green). That
  `package:check` tarball has the same **878,807 B** and the same SHA-256
  `e9ae455f...`.
- Comparison with the earlier host npm 10.8.2 pack (`s20-evidence.md`: 878,807 B,
  SHA-256 `e9ae455f...`): **byte-identical tarball**. npm 12.2.3 packing produced
  exactly the same bytes and SHA-256 as npm 10.8.2 on this tree.

### Post-`881a3fa` note for the final release re-pack

`git diff 881a3fa..HEAD -- src package.json package-lock.json scripts` is empty
(runtime code, build scripts and manifest unchanged; `dist/` bundles identical).
Commits after `881a3fa` touched `test/pdf-header-s18.test.ts` (test-only #87
helper fix `b51099a`), non-packed OpenSpec/docs files and packed docs
(`SECURITY.md`, `docs/AGENT-INTERFACE.md`, `docs/AGENT-SNIPPET.md`,
`docs/EMAIL.md`, `docs/LIMITATIONS.md`). Because packed docs are listed in
`package.json` `files`, a fresh pack has different tarball bytes/SHA-256 solely
from those packed doc edits — verified file-by-file in section 10 below. The
tag-commit pack must still record its own SHA-256 (CI verifies the staged
tarball against the `package` job digest and attestation).

## 2. Isolated prefix installs and package surface

- 0.9.0 candidate: `npm install -g --prefix %TEMP%\tolkira-s20-global090
  <pack-dir>\tolkira-0.9.0.tgz` -> exit 0 (17 packages).
- 0.8.0 reference from npm registry: `npm install -g --prefix
  %TEMP%\tolkira-s20-global080 tolkira@0.8.0` -> exit 0 (package.json version
  verified `0.8.0`).
- On Windows the global prefix layout is `<prefix>\tolkira.cmd` (plus `.ps1` and
  sh-less shim `tolkira`) and `<prefix>\node_modules\tolkira\dist\cli.js` —
  there is no `bin/` subfolder. Verified:
  - `node <prefix>\node_modules\tolkira\dist\cli.js --version` -> `0.9.0` (exit 0)
  - `<prefix>\tolkira.cmd --version` -> `0.9.0` (exit 0); 0.8.0 prefix reports `0.8.0`
  - `<prefix>\tolkira.cmd <row1-story.json> --out smoke.html` -> exit 0,
    99,715 B self-contained report rendered
  - `--help` starts with `Usage: tolkira` and lists `--details`, `--fail-on`,
    `--pdf-format`, `--pdf-header`, `--pdf-page-numbers`, `--email-limit`,
    `--email-errors`, `--baseline`, `--slowest`.
- Compat shim loaded from the installed package via package exports
  `tolkira/compat/cucumber-html-reporter`:
  - `createRequire` CJS resolves to `dist/compat/cucumber-html-reporter.cjs`
    (`generate` is a function).
  - ESM bare-specifier `import { generate } from 'tolkira/compat/cucumber-html-reporter'`
    executed from a probe `.mjs` inside the install prefix succeeded
    (and the ESM `.js` entry rendered story HTML too).

## 3. Per-row host results (packed 0.9.0 CLI and API)

Pinned native inputs reused from `%TEMP%\tolkira-0.8.0-host-row1` through
`...-row5` (captured from the 0.8.0 pinned host runs). Evidence root for this
run: `%TEMP%\tolkira-s20-candidate-hosts` (all HTML, JSON, PDFs, `results.json`,
`content-results.json`, `browser-pdf-results.json` and 16 full-page screenshots
live there only; none are committed).

Every row's `--json` summary was **deep-equal to both the stored 0.8.0 host
reference summary and the installed `tolkira@0.8.0` API `summarizeReport`**
on the same input (`schemaVersion` 2). Tolkira-rendered display URIs contained
no `file:` URL, drive prefix or user-profile path. Default HTML and static HTML
passed CSP SHA-256 hash/directive verification; static HTML had 0 `<script>`
tags and all scenario rows present.

| Row | Host and pin | Input (relative to `%TEMP%\tolkira-0.8.0-host-row<N>\`) | Features / scenarios (statuses) | Step/result rows (summary `counts.steps`) | Attempts (`scenario.attempt`) | Attachments (bytes) / DOM blocks | Default HTML / summary B | Result |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `adessoSE/Seed-Test` `AI-integration-prototype` `ce2cad890bfda23f49cb9b2c47182f49df846f20` | `artifacts\reporting_507f1f77bcf86cd799439011_1795375101243.json` (story, 9,782 B input) | 1 / 3 (2 passed, 1 failed) | 12 (11 passed, 1 failed) | 0 (`Attempt: 1` label for index 0) | 1 (5,234 B; 1 `figure.attachment` inline PNG + 1 incident thumb) | 99,715 / 3,497 | PASS |
| 1b (group cross-check) | same Seed-Test pin | `artifacts\group-mode\` (2 JSON files) | 2 / 4 (3 passed, 1 failed) | 16 (15 passed, 1 failed) | 0 | 2 (10,468 B; 2 attachment blocks) | 118,414 / 4,446 | PASS |
| 2 | official `@cucumber/cucumber@13.3.0` | `cases\cucumber-js-json\input\out.json` (legacy) | 1 / 2 (1 passed, 1 failed) | 5 (4 passed, 1 failed) | 0 | 2 (140 B; 2 inline PNGs, 2 thumbs) | 81,541 / 2,191 | PASS |
| 2b | official `@cucumber/cucumber@13.3.0` | `cases\cucumber-js-ndjson\input\out.ndjson` (Messages) | 1 / 2 (1 passed, 1 failed) | 5 (4 passed, 1 failed) | 0 | 2 (140 B; 2 inline PNGs, 2 thumbs) | 81,859 / 2,191 | PASS |
| 3 | `debs-obrien/playwright-movies-app` `5d2cdf08e12a454132b6c86b3f72718d257ca460` (host Playwright 1.62.1) | `report-check\playwright.json` | 3 / 123 (121 passed, 2 skipped, 0 failed) | 236 (234 passed, 2 skipped) | all `0` (host suite had 0 retries; retried-path evidence noted in limitations) | 4 (161 B; 4 rendered text/markdown/text attachments in `details.attachmentText`; 5th host attachment has empty body, not counted) | 291,727 / 73,582 | PASS |
| 4 | `spring-projects/spring-petclinic` `500158f732419217507c7656904b8e6aa1bcc0d6` | `host\target\surefire-reports` (**18** Surefire XMLs) | 20 / 79 (77 passed, 2 skipped, 0 failed) | 79 (77 passed, 2 skipped) | 0 | 28 (69,184 B; 28 `details.attachmentText` blocks in browser) | 286,829 / 44,080 | PASS |
| 5 | `cucumber/cucumber-jvm-examples` `f71480fba12239cc10c8d1a87fab69cfcf31686c` (module `calculator-java-junit-jupiter`) | `input\cucumber.json` | 3 / 8 (8 passed, 0 failed, 0 skipped) | summary `counts.steps.total` **54** (30 scenario + 6 background + 18 hook results); DOM `li.step` **36** scenario+background step rows, 18 hooks rendered in separate `hookGroup` blocks; 18 hook text attachments | 0 | 18 (498 B; 18 text attachment blocks) | 103,948 / 11,166 | PASS |

Row 4 zero-test check: `TEST-org.springframework.samples.petclinic.PostgresIntegrationTests.xml`
is present among the 18 XMLs with `<testsuite ... tests="0">`; `PostgresIntegrationTests`
appears in neither the JSON summary nor the report HTML, and renders no feature.

Row 2 legacy vs Messages: `out.json` and `out.ndjson` summaries are **byte-identical**
(2,191 B), matching the S9/0.8.0 reference.

Row 3 attempts/retries: all 123 scenarios carry `attempt: 0` and the JSON
contains no retried results; source lines and relative URIs match. Retried
`Earlier attempts`/`Final attempt` behaviour is not exercised by this host
input (same limitation recorded in S19; covered by `test/e2e/retry-evidence.spec.ts`).

### Row 1 compat shim, host options and sidecar

Ran the shim with the host's exact `setHtmlOptions` options from
`report.service.ts` (`theme: 'bootstrap'`, `reportSuiteAsScenarios: true`,
`launchReport: false`, `storeScreenshots: false`, `screenshotsDirectory`,
`name: 'Seed-Test Report: ...'`, `metadata` `App Version: 1.8.1`,
`Test Environment: STAGING`, `Parallel: Scenarios`, `Executed: Remote`,
`Platform: win32`), story `jsonFile` and group `jsonDir`:

- Shim story HTML: 100,299 B (ESM render byte-identical at 100,299 B);
  counts 1 feature / 3 scenarios (2 passed, 1 failed), 12 steps, 1 attachment;
  host metadata (`1.8.1`, `STAGING`) present in HTML.
- Shim group HTML: 118,883 B plus sidecar `<output>.json`; counts 2 features /
  4 scenarios (3 passed, 1 failed), 16 steps, 2 attachments.
- Sidecar `group-mode.html.json` is **21,579 B** and **deep-equal** to the old
  `cucumber-html-reporter@7.2.0` reference sidecar (21,580 B,
  SHA-256 `E5D74788957142DD5B619C8E1DDF1CD361349AA12F8D5CE630F0169209D53BF9`); the
  only difference is one trailing LF. Shim sidecar SHA-256:
  `F2DCD170BD40F69F028AD33D94E372DF91B4B22F6BC75954DE66B30E39EFF05B`.
- Feeding the generated sidecar back to the packed CLI renders 2 features /
  4 scenarios identically to the group summary. Expected shim warnings
  (theme/reportSuiteAsScenarios/screenshotsDirectory ignored by Tolkira)
  returned as strings, not failures.

## 4. Protocol step 4 — browser, responsive, attachments, search/filter

Playwright `1.65.1` Chromium `159.0.8154.6` checked 10 generated reports
(6 primary row variants + row 1 group + shim story + shim group + skipped-attachment
probe) at **1440x900 and 390x844** = **20/20 viewport checks PASS**:

- Exactly one `<main>`; `scrollWidth - clientWidth` = **-15 px** (scrollbar
  gutter, zero positive horizontal overflow; `scrollWidth - innerWidth <= 0`
  on every page); zero console errors, zero page errors, zero HTTP(S) requests.
- Every expected scenario row (`[data-scenario]`) is present and visible
  (3, 2, 2, 123, 79, 8, plus group 4 and shim 3/4) and every scenario carries
  non-empty `data-search` and `data-tags` attributes; status counts in DOM
  (`data-status`) match JSON counts on all rows.
- Attachment visibility: row 1 1 attachment block (+ inline PNG in incident
  panel and thumbnail), row 2 2 inline PNGs (+ 2 thumbs), row 3 4 text
  attachments, row 4 28 text attachments, row 5 18 text attachments.
- Search/filter interaction at 1440x900 on all 9 non-probe reports: typing a
  non-matching query hid all rows (`0` visible), clearing restored all rows,
  and the `failed` status filter toggle hid and restored failed rows where
  failed rows exist. Under `media: print` emulation all scenario rows stayed
  visible on all 9 reports.
- Full-page screenshots (16 PNGs, including static-free default variants at
  both widths and the skipped-attachment probe) were saved only in
  `%TEMP%\tolkira-s20-candidate-hosts\shots`. Two were visually inspected:
  no browser chrome, clean layout at 390 px and 1440 px. (Row 2 screenshots
  contain the producer's own failure stack string from the 0.6.0 host run with
  `<user profile>\AppData\Local\Temp\tolkira-release-0.6.0\...` — the known,
  maintainer-approved producer-payload exception in `DROP-IN-VALIDATION.md`;
  Tolkira's own display URIs and chrome are clean. Screenshots stay uncommitted.)

### Skipped-attachment notice probe (derived from row 3 input)

The pinned host inputs have 0 skipped attachments. To exercise the protocol's
skipped-attachment notice through the packed pipeline, one row 3 attachment was
rewritten to point at a nonexistent file inside `%TEMP%\tolkira-s20-candidate-hosts\skipped-probe`:
CLI exited 0, printed the count-only stderr warning (`1 path attachment was
skipped...`), reported `--details` `warnings.skippedAttachments: 1`, rendered
run-level and scenario-level `.attachmentWarning` notices (2 `.attachmentWarning`
elements visible in Chromium at both viewports, no overflow) and kept the other
4 attachment blocks intact.

## 5. PDF (print/PDF) coverage on the packed 0.9.0 tarball

Chromium on Windows (Playwright `1.65.1` / Chromium `159.0.8154.6`; Segoe UI
fonts, not Linux DejaVu). `playwright-core` resolved via the packed
`pdf.ts` cwd fallback from the repo cwd. PDFs were checked by parsing MediaBox,
page objects, 12 mm content clip insets, images and decoded ToUnicode page text.

All six primary input variants ran three CLI variants via the installed
tarball CLI: default `--pdf` (A4), `--pdf --pdf-header --pdf-page-numbers`
(A4, title `Host <PDF>`), and `--pdf --pdf-format letter --pdf-header
--pdf-page-numbers` (Letter, title `Host <PDF>`): **6/6 rows PASS**.

- Every PDF had 12 mm insets (~33.75-34.27 pt, 2-decimal rounding of 12 mm),
  no default `Page N of M` browser footer, no `about:blank` and no local
  directory path leak.
- Header/footer runs carried the escaped `Host <PDF>` title and exact `N/M`
  page numbers on **every** page (verified on every page of every file).
- Default A4 and header A4 page counts and image counts match; Letter image
  counts match A4.

| Input | Default A4 pages / bytes | Header A4 pages / bytes / images | Header Letter pages / bytes / images | MediaBox (A4 / Letter pt) |
| --- | --- | --- | --- | --- |
| Row 1 story | 5 / 151,096 | 5 / 166,451 / 2 | 5 / 166,240 / 2 | 595.92x842.88 / 612x792 |
| Row 2 `out.json` | 4 / 143,266 | 4 / 157,749 / 1 | 4 / 158,877 / 1 | 595.92x842.88 / 612x792 |
| Row 2 `out.ndjson` | 4 / 144,075 | 4 / 158,565 / 1 | 4 / 159,623 / 1 | 595.92x842.88 / 612x792 |
| Row 3 Playwright | 45 / 316,847 | 45 / 338,342 / 0 | 48 / 342,965 / 0 | 595.92x842.88 / 612x792 |
| Row 4 PetClinic | 63 / 392,315 | 63 / 416,538 / 0 | 66 / 419,413 / 0 | 595.92x842.88 / 612x792 |
| Row 5 Cucumber-JVM | 10 / 173,541 | 10 / 191,402 / 0 | 10 / 191,295 / 0 | 595.92x842.88 / 612x792 |

(Image counts match S18 references exactly; 0 PDF images on rows 3-5 is expected
because their attachments are text/markdown/plain-text, not images.)

Direct packed API `renderPdf(html, { format: 'letter', header: true, pageNumbers: true, title: 'API PDF Title' })`
on row 1 report HTML returned a `Uint8Array` PDF (164,726 B, 5 pages, 612x792 pt
MediaBox, 12 mm insets, 2 images, `API PDF Title` header and `N/5` footer on
every page) — PASS.

## 6. Email coverage on the packed 0.9.0 API and CLI

All six primary input variants (rows 1, 2 JSON, 2 NDJSON, 3, 4, 5) passed both
API and CLI checks:

- Default API `renderEmail(summary, { title: 'Host email', reportName: 'report.html', now })`
  on packed 0.9.0 was **byte-identical** to installed `tolkira@0.8.0`
  `renderEmail` on the same summary (and on 0.8.0's own summary):
  - Row 1: 4,908 B; Row 2 JSON and NDJSON: 4,942 B; Row 3: 4,678 B;
    Row 4: 4,676 B; Row 5: 4,455 B.
  (These sizes are a few bytes smaller than the S15 2026-11 fixed-title runs
  because this check passed `--title 'Host email'` / `reportName: 'report.html'`,
  a different fixed clock input than S15's; parity here is same-options 0.9.0
  vs 0.8.0, which is byte-exact.)
- CLI `--email` default, `--email-limit 1` and `--email-limit 50` all exited 0,
  produced expected row counts (`min(5, failed)`, `min(1, failed)`,
  `min(50, failed)`) and left `--json` stdout byte-identical across runs.
  Host rows 1-2 have 1 failed scenario each (1 row in every cap), and rows 3-5
  have 0 failed scenarios (0 rows).
- `--email-errors` opt-in snippets: default email had 0 `Error:` labels; with
  `--email-errors`, rows 1 and 2 added exactly one error snippet and grew
  4,908 -> 5,055 B (row 1) and 4,942 -> 5,221 B (row 2 JSON/NDJSON). With
  `--locale de --email-errors` rows 1-2 used `Fehler:` with no English prefix.
  Rows 3-5 (0 failures) had `--email-errors` byte-identical to default.
- Derived 12-failure summary probe (host rows have <= 1 failure each, so the
  >5 cap note is checked on a synthetic summary via packed API): default
  rendered 5 rows + rest note, `maxFailed: 1` rendered 1 row + rest note,
  `maxFailed: 50` rendered all 12 rows with no rest note, and `includeErrors: true`
  rendered 5 snippets.
- Chromium email checks (row 1 `Error:` email and row 2 German `Fehler:` email
  at 600 px and 320 px widths): 4/4 passed — zero horizontal overflow, snippet
  text visible, 0 `<script>` tags, 0 `<a>` links.

## 7. New / changed 0.9.0 flags exercised on real host inputs

- `--details` (all 7 row variants incl. row 1 group):
  - `--out <file> --json --details` exited 0 and kept report HTML
    **byte-identical** to the run without `--details`.
  - Summary stays `schemaVersion: 2` and adds `warnings.skippedAttachments`
    (`0` on all unmodified host inputs; `1` on the skipped-attachment probe)
    and `flaky` (`0` on all host inputs); default `--json` without `--details`
    contains neither key.
  - `--ci github --details` exited 0 on every variant; invalid usage
    `--out <file> --details` (without a machine/CI surface) exited **2** and
    wrote no file, as specified.
- `--fail-on <list>` (all 7 row variants):
  - Triggering gate (e.g. `--fail-on failed,unknown` on rows with failures,
    `skipped` on rows 3-4 which have skipped scenarios) exited **3**, wrote
    outputs, kept `--json` stdout and HTML **byte-identical** to the non-gate
    run, and printed the unlocalized stderr line
    `tolkira: fail-on gate triggered (...)`.
  - Non-matching gate (e.g. `--fail-on skipped` on rows without skipped
    scenarios, `--fail-on failed` on passing row 5) exited **0** and wrote
    byte-identical HTML and `--json`; `--manifest` gained `gate: { failOn, triggered: false }`.
  - Row 5 (`--fail-on failed` non-trigger) verified; invalid `--fail-on passed`
    exited **2** on every row variant.
- `--baseline <file>` (exercised on four host inputs: rows 1, 2, 3 and 4):
  - Row 1 (`reports\baseline.json`): `newFailures: 1, fixed: 1, stillFailing: 0, notInThisRun: 0, ambiguous: 0`.
  - Row 2 derived status-flip baseline: `newFailures: 1, fixed: 1` (HTML shows
    both `New failures` and `Fixed` headings and Markdown CI includes `Baseline:`).
  - Row 3 (`report-check\baseline.json`): `newFailures: 0, fixed: 2, notInThisRun: 1, ambiguous: 2`.
  - Row 4 (`proj\reports\baseline.json`): `newFailures: 0, fixed: 77` with the
    summary `fixed` list capped at 50 entries; baseline HTML panel and
    `data-change-filter` present on all; Markdown CI `--ci-out` includes `Baseline:`.
- Static (`--static`) and German/locale and `--ci` outputs exercised alongside
  the checks above.

## 8. Hygiene and workspace cleanliness

- `npm run hygiene` run read-only in the main repo after the evidence run:
  exit 0 (`hygiene: checked 1178 tracked files and 927 commits`, `hygiene: ok`).
- Main repo `git status --porcelain` was clean before creating this untracked
  file. No commit, push, build, pack or tracked-file edit was made by this
  worker in the main repo.

## 9. Limitations (explicit)

1. **Host test suites, Maven and Docker were NOT re-invoked.** Docker daemon is
   not running on this host; pinned native artifacts from the 2026-12-21 / 0.8.0
   host runs in `%TEMP%\tolkira-0.8.0-host-row1..5` were reused (Seed-Test
   per-story JSON is synthetic; row 2 `out.json` failure stack carries the
   producer's own 0.6.0-era path, approved producer-payload exception).
2. **Browsers:** responsive/interactive host checks ran on **Chromium only** on
   Windows (Firefox/WebKit coverage comes from the fixture e2e gate, not this
   host matrix).
3. **PDF font environment:** PDF was generated via Chromium on Windows (Segoe
   UI fonts), not Linux DejaVu; line breaks/page count can differ from Linux CI,
   though MediaBox, insets, headers, footers and page numbers all matched the
   expected 12 mm contract and matched S17/S18 page/image shapes.
4. **Host retry data:** row 3 host JSON has only `retry: 0` results, so host
   attempts prove non-retried handling only; retried `Final attempt`/`Earlier
   attempts` labels are covered by unit/e2e retry specs, not this host run.
5. **Host failure diversity for email caps:** host inputs have at most 1 failed
   scenario, so multi-row `--email-limit` rest-note behaviour was additionally
   verified on a derived 12-failure summary through the packed API.
6. **Candidate commit vs later tag commit:** the host matrix ran on the tarball
   packed from `881a3fa`. Section 10 verifies that the final S20-C candidate
   tarball has byte-identical `dist/` (and all other non-doc package files) and
   differs only in 5 packed documentation files; a tag-commit pack must still
   re-record its own tarball size and SHA-256. Linux/macOS packed host runs
   are CI/release-workflow territory, not covered by this Windows host run.

## 10. Final-candidate tarball re-pack and internal diff verification (S20-C)

Run after S20-C review fixes (commit `291497e24eec265be41b722d3da731149ab83b61`,
`291497e`) on 2026-12-23:

- Clean source export: `git archive HEAD` of `291497e` extracted to
  `%TEMP%\tolkira-s20c-final-src` with a directory junction `node_modules` to the
  main repo `node_modules` used only for build tooling (never packed).
  `npm run build` in the export: exit 0. `src`, `scripts`, `package.json` and
  `package-lock.json` have no diff versus `881a3fa`.
- Packed in the clean export with isolated npm **12.2.3** on Node `v26.15.1`
  (`node %TEMP%\tolkira-s20-npm12\node_modules\npm\bin\npm-cli.js pack
  --pack-destination %TEMP%\tolkira-s20c-final-pack --json`):
  - `tolkira-0.9.0.tgz`: **879,878 B** (`+1,071 B` vs `881a3fa` tarball's
    878,807 B), **100 entries**.
  - SHA-256:
    `3260c0365e6d1747db680a3784c843604854ed03cdeb0386a74ccb5ddbf5426d`
    (uppercase `3260C0365E6D1747DB680A3784C843604854ED03CDEB0386A74CCB5DDF5426D`).
- `npm run package:check` via npm 12.2.3 (`npm-cli.js run package:check`, with
  `TOLKIRA_PACK_DIR` outside the repo) on the same tree: exit 0 — 100-entry
  `verifyPackList`, publint `--strict` and attw pass (only the expected
  `node10` ignores); its tarball was byte-identical to the clean-export
  tarball (`879,878 B`, same SHA-256).
- Internal diff against the host-matrix-tested `881a3fa` tarball
  (`878,807 B`, SHA-256 verified on disk as
  `e9ae455f9e5442d12d06f5b88d947bc09e77486d8d6d517cc23e282732597ede`): unpacked
  both `.tgz` archives and compared SHA/content equality of every file under
  `package/`:
  - Entry set is **identical (100 vs 100 files)**; no entries added or removed.
  - Exactly **5 files differ** inside `package/`, all packed documentation:
    - `SECURITY.md`
    - `docs/AGENT-INTERFACE.md`
    - `docs/AGENT-SNIPPET.md`
    - `docs/EMAIL.md`
    - `docs/LIMITATIONS.md`
  - **Zero `dist/` diffs:** all **81/81** files under `package/dist/` are
    byte-identical. `package.json` and `README.md` are also byte-identical.
  - Conclusion: all packed runtime code, declarations, source maps, compat
    bundles and package metadata tested in the host matrix above are unchanged
    on the final candidate; only packed documentation bytes (and therefore
    tarball compression size/SHA-256) changed. The `docs/CHANGELOG.md` and
    `openspec/` updates are not in `package.json` `files` and are not packed.
- Bookkeeping note: the evidence-bookkeeping commit that adds this section and
  the audit evidence touches only non-packed `openspec/` files, and a post-commit
  clean-export re-pack of that HEAD is verified to reproduce the exact same
  879,878 B tarball and SHA-256 `3260c036…` (no new commit/tag is packed for
  release here; tagging remains post-approval only).
