# Tolkira 0.11.1 final host-matrix evidence

Date: 2027-01-02. Scope: required five host rows from
`docs/DROP-IN-VALIDATION.md` on the packed 0.11.1 release candidate tarball,
covering seven input variants (row 1 Seed-Test story + group-mode, row 2
Cucumber legacy JSON + Messages, row 3 Playwright JSON, row 4 Surefire
directory, row 5 Cucumber-JVM JSON), the Seed-Test CJS/ESM compat shim,
report/email/browser/API checks, and the expected version literals.

**This ran on the final candidate tarball built from clean HEAD `21c6174`
(`21c6174f31ee55badb2f4f527a50302be1d39a5b`, `main` = `origin/main`).**
Result: **all five required rows and seven variants PASSED, plus the compat
shim, browser smoke and API checks; no exception was requested or needed.**

## Candidate tarball provenance and environment

- Local pack from clean HEAD `21c6174` with `npm pack --pack-destination
  <temp>` (npm `12.2.3`): `tolkira-0.11.1.tgz`, **458,098 B**, **108 entries**,
  **0 `.map`**, SHA-256
  `ab1794f9daeb7d291b45bb32c56886331f22624a7b4a63bf66415f2428f14260`, shasum
  `071726ec866191bd5a770544a83825349d171bef`, `package.json` version `0.11.1`,
  `package/README.md`, `package/dist/cli.js` and
  `package/THIRD-PARTY-NOTICES.md` present. Matches the release-prep measured
  pack size (458,098 B, 108 entries).
- Packed runtime entries are byte-identical to the working tree and release-prep
  measured values: `dist/cli.js` 517,728 B SHA-256
  `1398345b1a6f0a9f9bbef1c0af79f2bb05c758d37fc60870791e3925f6e6b6de`,
  `dist/index.js` 441,660 B
  `7ad26b6f39262ff13e494673fc805955cbe5a7a6ded46d158bedfae9c29b0766`,
  compat ESM `dist/compat/cucumber-html-reporter.js` 18,761 B
  `8278d0da009fbfa8f4449246004c745c28acf9827300f95012be52a66df7df60`, compat CJS
  `dist/compat/cucumber-html-reporter.cjs` 300 B
  `9b06de9cca8471d62d8e13a3cde0848f6149ce7f97b48301f36f85de0aa32f64`,
  `dist/version.d.ts` 85 B
  `defff4eefd7d156e08aac013016e6122f86db48e5312c9532395296bda6672e9`.
- Candidate sandbox: isolated temp dir, offline clean install
  `npm install <tarball> --ignore-scripts --no-audit --no-fund --offline`
  (17 packages, no repo link; `tolkira@0.11.1`). Runtime deps resolved:
  `@cucumber/messages@35.0.0`, `fast-xml-parser@5.12.2`, `markdown-it@15.3.0`
  and their transitive packages (no new package names).
- CLI surface: `--version` 7 B `0.11.1\n` SHA-256
  `fe8b23410c0d9003e70c141ca726f3c669bbc0bf7e3acb7ba35f23cf7260332b`;
  `--help` 4,168 B SHA-256
  `8fb22b03970fdab8b2796c638005564668e42dc8e8e24fc82d1f3b5d037c968c`; bare
  usage exits 2 with empty stdout and the identical 4,168 B stderr;
  `--capabilities` 1,464 B SHA-256
  `371eeb787f781fe6208724b98808460c69bf463946358d1fa0e672d7b5a322fe`
  (`version` `0.11.1`, schema 1, summary schema 2, locales `en`/`de`; replacing
  only `0.11.1` with `0.11.0` reproduces the 0.11.0 `6efc95e8…` bytes);
  `--capabilities --max-size 5` and `--capabilities --pdf-footer x` exit 2 with
  empty stdout.
- Host: Windows 11 Pro `10.0.26300` x64 (`win32`), Node `v26.15.1`, npm
  `12.2.3`, Playwright/`playwright-core` `1.66.1`, Chromium `161.0.8219.4`.
  Host suites, Maven and Docker were **not re-invoked**: the pinned native host
  inputs were reused read-only and hash/byte-verified before and after every
  run, as in the 0.11.0 host-matrix precedent. The 105 stored 0.10.0 candidate
  reference files under `%TEMP%\tolkira-0100-host-matrix-20261231\out-final`
  were hash-verified against its `results-final.json` (105/105, 0 mismatches).
- Temporary evidence root `%TEMP%\tolkira-0111-host-matrix-20270102` (scripts,
  sandbox, outputs, 17 screenshots, `results.json`, `browser-smoke.json`; never
  committed) was removed after recording. No host repository was modified. This
  worker changed only release evidence docs in a local commit; no source, test,
  pin, version, package or task file was edited.

## Pinned host inputs (read-only, verified before and after)

| Row / variant | Input | Bytes | SHA-256 |
| --- | --- | ---: | --- |
| 1 story | Seed-Test `reporting_507f1f77bcf86cd799439011_1795375101243.json` | 9,782 | `6bf468020d7d59af5de1889ecb4a2f2149841b18c575c08592cbc59d8e11584c` |
| 1 group | Seed-Test `group-mode/` (2 JSONs) | 8,956 + 9,033 | `fb673660d4a05f56f385907b60cab70038f4f8e068aeb0387abb5b9bde5fea58` + `91554b1e1e002fa7784645ed712dc38afb603e4b6aa24886bf5fd01dcd22f1bf` |
| 1 old sidecar | old reporter `group-mode.html.json` | 21,580 | `e5d74788957142dd5b619c8e1ddf1cd361349aa12f8d5ce630f0169209d53bf9` |
| 1 baseline | host `baseline.json` | 2,963 | `f447578f2a91d2ac41bb45aafd10543a5c053a87f73c6f7a9ebcf73a00b68479` |
| 2 legacy | `@cucumber/cucumber@13.3.0` `out.json` | 3,302 | `6a76cacc6a7119c2ab17832100cd4d9d15dd8ddaa013d24c8e21d0c693cebc66` |
| 2 Messages | `@cucumber/cucumber@13.3.0` `out.ndjson` | 9,974 | `765ba5049f56fef25fa3a88e64632a1b32090ed6d9d4c025cf3d729de31e1de6` |
| 2 baseline | derived baseline summary | 2,191 | `d0dc05eab64977110303130cc2db370650ad25d0c878f785b6906b93d28ea306` |
| 3 Playwright | movies-app `playwright.json` | 234,816 | `03ecec3b4156befa286560b4b8cb813cf352dbc532317573dd898b500a84de9b` |
| 3 baseline | movies-app `baseline.json` | 73,877 | `166667313e50aa95ecf994a2acdd1e092ffaa5c82453b37b9a397c3f7504ebc3` |
| 4 JUnit XML | PetClinic `surefire-reports/` | 18 XML = 938,743; 36 files = 945,561 | all 36 files byte-identical to the pinned 0.10.0 snapshot |
| 4 baseline | PetClinic `baseline.json` | 30,999 | `d23ccaea56e2cbd90b68c495724afa8d9608dd9639f87db543b04fe53e9ab420` |
| 5 Cucumber-JVM | `calculator-java-junit-jupiter` `cucumber.json` | 14,774 | `186394cc85e5fb2100eee95b7b9af31b80b65e8b761e90d23da09b78c9c03095` |
| 5 baseline source | `baseline-source.json` | 30,440 | `61b89536cdf8bb5f307de61110982f99cda83e0c4304b6d1acd7e39ce85fb1aa` |
| 5 baseline summary | derived baseline summary | 11,167 | `b57cd001788ccd3cace05ac8cf4a02d8206b00340f5969eecd6bc517bcf07b6d` |

Host pins: Seed-Test branch `AI-integration-prototype` at
`ce2cad890bfda23f49cb9b2c47182f49df846f20`; `@cucumber/cucumber@13.3.0`;
`debs-obrien/playwright-movies-app` at
`5d2cdf08e12a454132b6c86b3f72718d257ca460`; `spring-projects/spring-petclinic`
at `500158f732419217507c7656904b8e6aa1bcc0d6`;
`cucumber/cucumber-jvm-examples` at
`f71480fba12239cc10c8d1a87fab69cfcf31686c`. Counts matched the pins: row 1
story 1 feature / 3 scenarios (2 passed, 1 failed) / 12 steps / 1 attachment
5,234 B; group 2 / 4 (3 passed, 1 failed) / 16 steps / 2 attachments 10,468 B;
row 2 both 1 / 2 (1 passed, 1 failed) / 5 steps / 2 attachments 140 B; row 3
3 / 123 (121 passed, 2 skipped) / 236 steps / 4 attachments 161 B; row 4 20 /
79 (77 passed, 2 skipped) / 79 steps / 28 attachments 69,184 B (zero-test
`PostgresIntegrationTests` renders no feature); row 5 3 / 8 (8 passed) / 54
steps / 18 attachments 498 B.

## Commands

Run from the installed candidate sandbox (`node dist/cli.js ...`); `<input>`
is the pinned input, `<dir>` the per-variant temp output dir.

- Baseline matrix per variant:
  `node dist/cli.js <input> --out <dir>\report.html --json --details --ci
  markdown --ci-out <dir>\ci.md --index <dir>\report.md --manifest
  <dir>\manifest.json`;
  static `--static --out <dir>\static.html --json`; German `--locale de --out
  <dir>\de.html --json`; fixed-clock email
  `node -r <preload> dist/cli.js <input> --out <dir>\email-report.html --email
  <dir>\email.html --json --title "Host email"`; baseline `--out
  <dir>\baseline.html --baseline <baseline> --json --ci markdown --ci-out
  <dir>\ci-baseline.md`; history
  `--out <dir>\history-1.html --history <dir>\history.json --title "Host
  history A" --json` then the same with `history.html` and title `Host history
  B`; slowest `--slowest 3 --out <dir>\slowest.html --json`; gate
  `--fail-on failed --out <dir>\gate.html --json --manifest
  <dir>\gate-manifest.json`; redaction `--redact-paths --out
  <dir>\redacted.html --json --details --ci markdown --ci-out
  <dir>\ci-redacted.md --index <dir>\index-redacted.md --manifest
  <dir>\manifest-redacted.json`; row 2 details misuse `--out
  <dir>\details-bad.html --details` and composition `--details --manifest
  <dir>\details-manifest.json`.
- Compat shim: CJS `require('tolkira/compat/cucumber-html-reporter')` and ESM
  `import ... from 'tolkira/compat/cucumber-html-reporter'` scripts using
  Seed-Test's exact options (`theme: 'bootstrap'`, `reportSuiteAsScenarios:
  true`, `launchReport: false`, `storeScreenshots: false`,
  `screenshotsDirectory`, metadata App Version 1.8.1 / Test Environment
  STAGING / Parallel Scenarios / Executed Remote / Platform
  `process.platform`, story `jsonFile`/`output`/`name` and group
  `jsonDir`/`output`/`name`), plus an ESM rerun with the `output + '.json'`
  sidecar present.
- API and browser: imported installed `dist/index.js`
  (`summarizeReport(input)` for all seven variants; `renderEmail(summary,
  { title: 'Host email', now: fixed, reportName: 'email-report.html' })`) and
  ran Chromium via repo Playwright `1.66.1` / Chromium `161.0.8219.4` over the
  candidate outputs (7 variants default 1440x900 + 390x844, static 390x844,
  baseline 1440x900 with all change-filter options, German row 1 390x844,
  compat story/group 390x844; search no-match/restore and first-scenario
  match; 17 full-page screenshots kept only in the removed temp root).

## Required-row results (all PASS)

Every compared default/static/German/baseline/email-report HTML, plain/details/
baseline/German/email/history/slowest/gate/redacted summary, CI Markdown,
baseline CI, index Markdown and compat output is byte-identical to the stored
0.10.0 baseline and the recorded 0.11.0 expectations; manifests have the same
byte length and are normalized-equal except the required `tool.version`
`0.11.1`; history HTML/JSON differ only by run ids/timestamps (normalized-equal,
same byte lengths); default email matches the recorded 0.11.0 values and the
0.11.0 +27 B wrap rule over 0.10.0 (rule-removed bytes equal 0.10.0). CLI runs
exited 0 with empty stderr except the intentional `--fail-on failed` exits 3 on
rows 1–2 (both variants) and 0 on rows 3–5; row 2 `--details` misuse exits 2
without output and `--details --manifest` exits 0.

| Variant (row) | Result | Default report B / SHA-256 | Plain summary B / SHA-256 | Static / German / baseline B | Default email B (0.11.0 expectation) |
| --- | --- | --- | --- | --- | --- |
| row1-story (1) | **PASS** | 100,212 / `82b77fdefaa2b50564dbed177ef5b3109a9d67de67319c07e9c7da957cbf58b2` | 3,497 / `114398c08b7d4c08b44d2e1ad646d67962aa44680823dfa70a1a040015dc542c` | 77,231 / 102,266 / 106,258 | 4,962 (`a6a3a05f11d1fd3cee59ec2269e45d912b5d2d7102776c1cc8cf9e6a405a85a9`) |
| row1-group (1) | **PASS** | 118,911 / `f580da38431e5dc3b802fb331d20467aeed8b32ffddc126209a4b2f4842b2d80` | 4,446 / `94ae7bd7ad97030cf95c914d20ba021f04c397a7428d83b931f96ff7266d896f` | 95,698 / 121,014 / 124,977 | 4,961 (`7887008aa35ef5e9a306041aa83b691c41fa3e44b4057d0d7666a5b148cf73fd`) |
| row2-legacy (2) | **PASS** | 82,035 / `fcb331ff2320eb5ae407c4c17f70c5ed439b23e64e4616ed5e258210a4221390` | 2,191 / `d0dc05eab64977110303130cc2db370650ad25d0c878f785b6906b93d28ea306` | 59,188 / 83,936 / 87,468 | 4,996 (`94341ed340fa4690a02c57aaa99bdec90fcf4e4faaaa9e380fd3e77cbf94e93a`) |
| row2-messages (2) | **PASS** | 82,311 / `202b2db149cc442177e7a14d49a3550ad83c84f9d8f9d985de0043ec146db338` | 2,191 / `d0dc05eab64977110303130cc2db370650ad25d0c878f785b6906b93d28ea306` | 59,464 / 84,234 / 87,744 | 4,996 (`94341ed340fa4690a02c57aaa99bdec90fcf4e4faaaa9e380fd3e77cbf94e93a`) |
| row3-playwright (3) | **PASS** | 292,547 / `78a0a3ba67f7cbd7a0fd20b2007fff1a5376425cf600beaad6e9d99c956f48da` | 73,582 / `ffcf5697e8b6fd8b86f09ecd18ee1bee22a8a0c0b6f9299f0c4bfb292e419623` | 270,571 / 297,061 / 298,742 | 4,732 (`7720caf08e8e1685c3f4a23fd6d2a01b16b87d75bf8ec9ea1ea873812ee1d985`) |
| row4-junit (4) | **PASS** | 287,648 / `5edb25c23271c2797326542e6108ad694d41a99fabfdb0f250b9d653e1413395` | 44,080 / `77559d167e158acc11d26b5575c346502935d79971f1a2c53fa19d9290ddfb2b` | 266,039 / 290,476 / 301,188 | 4,730 (`0575967c781833d2d33a3d02fd8ef79e40612a54a131a5208dbc26cf873831be`) |
| row5-cucumber-jvm (5) | **PASS** | 104,762 / `d7cd8603e8f92eba292e5f5f9eb0c0da19c1a3622f142b1b3df23b84ce7bd4ea` | 11,166 / `808c41c04c084a52d22acfc7f2dbb335fbf803783359e942fa61668ecdbce212` | 82,764 / 106,813 / 110,708 | 4,509 (`c57b9456d416f7a7b2779ee193013a95d595f89d8289a2f6d4effa3de6adbf79`) |

Per-row observations:

- **Row 1 — Seed-Test (`ce2cad8`, AI branch), PASS.** Story 1 feature / 3
  scenarios (2 passed, 1 failed) / 12 steps / 1 attachment 5,234 B; group
  2 / 4 (3 passed, 1 failed) / 16 steps / 2 attachments 10,468 B. Default
  reports and summaries match stored 0.10.0 bytes; gate exits 3 on both
  variants. Compat CJS/ESM exited 0 with empty stderr, are byte-identical to
  each other and to stored 0.10.0, and expose exactly the three ignored-option
  warnings (`theme`, `reportSuiteAsScenarios`, `screenshotsDirectory`). Story
  HTML **100,795 B** `ae0bdac27c3e66b1c6774de294bc3a4eff069bdf1b268b4ee19664402d04d9da`;
  group HTML **119,380 B**
  `c8a0aeeb991408f6f600fa1bb13257dc144f541d87c06687634ec743e33d6eb0`;
  group sidecar **21,579 B**
  `f2dcd170bd40f69f028ad33d94e372df91b4b22f6bc75954de66b30e39eff05b`
  (JSON-deep-equal to old reporter 21,580 B apart from one trailing LF).
  Sidecar-present ESM rerun kept 2/4 scenarios, 16 steps, 2 attachments and
  byte-identical group HTML/sidecar.
- **Row 2 — official `@cucumber/cucumber@13.3.0`, PASS.** Legacy `out.json`
  and Messages `out.ndjson` both 1 feature / 2 scenarios (1 passed, 1 failed) /
  5 steps / 2 attachments 140 B. Existing baseline 0 new / 0 fixed / 1 still
  failing / 1 other; gate exits 3. Details summaries differ only by format
  (2,350 vs 2,582 B); non-detail summaries, CI, baseline CI, index and default
  email are identical across both formats. Default producer-payload path tokens
  remain the documented exception (2 in report; 1 each in JSON, CI and index);
  `--redact-paths` removes them to 0 with summary shape unchanged.
- **Row 3 — Playwright movies-app (`5d2cdf0`), PASS.** 3 features / 123
  scenarios (121 passed, 2 skipped) / 236 steps / 4 attachments 161 B. The
  host input has no retried attempts (`Final attempt` labels are covered by the
  fixture e2e gate). Baseline filters: Fixed 2 / New failures 0 / Changed 2 /
  All 123 of 123; gate exits 0.
- **Row 4 — Spring PetClinic (`500158f`), PASS.** 18 Surefire XMLs / 36 files
  (938,743 B XML / 945,561 B total) render 20 features / 79 scenarios (77
  passed, 2 skipped) / 79 steps / 28 attachments 69,184 B; zero-test
  `PostgresIntegrationTests` renders no feature. Baseline: 0 new failures /
  77 fixed / 2 other; Fixed 77 / New failures 0 / Changed 77 / All 79 of 79;
  gate exits 0. Default `system-out` producer path tokens remain 28 in report;
  `--redact-paths` removes them to 0 and matches the stored redacted baseline.
- **Row 5 — Cucumber-JVM examples (`f71480f`, `calculator-java-junit-jupiter`),
  PASS.** 3 features / 8 scenarios (8 passed) / 54 steps / 18 hook attachments
  498 B. Baseline-source summary is 11,167 B
  `b57cd001788ccd3cace05ac8cf4a02d8206b00340f5969eecd6bc517bcf07b6d`
  (`matchesStored` true); baseline 0 new / 2 fixed / 2 other / 1 ambiguous
  group; gate exits 0.

## Self-contained, attachments and browser behavior (PASS)

- **HTML/CSP/offline:** 70 candidate HTML form checks (7 variants × default,
  static, German, baseline, email-report, history-1, history, slowest, gate,
  redacted) plus 2 compat HTML checks passed 0 problems: one `<main>`, matching
  `<html lang>`, CSP `default-src 'none'`, `connect-src 'none'`,
  `object-src 'none'`, `base-uri 'none'`, `form-action 'none'`, every inline
  executable script hash present, static 0 scripts / `script-src 'none'` / all
  details open, no `<link>`, external resource URL, `@import` or external CSS
  `url()`, inline screenshots present for rows 1–2, and no temp/repo path
  leaks. Default reports have no baseline panel or change filter; baseline
  reports have the panel and filter.
- **Version literals:** the only version strings in generated outputs are
  `tool.version: "0.11.1"` in the 22 generated manifests (7 × 3 + row 2
  `details-manifest.json`); every compared report/summary/CI/index/email output
  carries no `0.10.0`/`0.11.0`/`0.11.1` literal, so the byte-identity to 0.10.0
  baselines is unchanged. `--version` and `--capabilities` carry `0.11.1`.
- **Browser smoke (Chromium 161.0.8219.4, 0 failures, 17 full-page screenshots
  temp-only):** every one of the 7 variants at 1440x900 and 390x844 loaded with
  0 console/page errors and 0 non-local requests (one `file://` request per
  page), `[data-scenario]` count equal to the expected total (3 / 4 / 2 / 2 /
  123 / 79 / 8) and all rows visible, search no-match reduced visible rows to 0
  (`0 of N scenarios visible`), restore returned the total, first-scenario
  search matched ≥1 row, inline images loaded on rows 1–2, and no horizontal
  overflow (document `-15 px` scrollbar gutter, body `0`). Static reports had 0
  scripts, 0 closed details and all rows visible at 390x844. Baseline change
  options `all` / `new-failure` / `fixed` / `changed` matched the expected row
  counts on every variant (e.g. row 1 story 3/1/1/3, row 4 79/0/77/77) and
  reset restored totals. German row 1 at 390x844 had `lang="de"` with no
  overflow; compat story/group at 390x844 rendered 3/4 scenarios with loaded
  inline images and no leaks/errors.
- **API:** installed `summarizeReport(input)` equals the CLI plain summary for
  all seven variants (schema 2, expected counts) and installed `renderEmail`
  with fixed clock equals the CLI default email; installed package version is
  `0.11.1`.
- **Gate/redaction/slowest/details/history:** `--fail-on failed` exits 3 rows
  1–2 and 0 rows 3–5 with `gate.triggered` matching and trigger stderr only on
  exit 3; `--redact-paths` summary shape unchanged and all redacted report/
  JSON/CI/index path tokens 0; `--slowest 3` adds 2–3 slowest rows and equals
  the stored baseline, default reports contain no slowest rows; row 2
  `--details` misuse exits 2 without output and `--details --manifest` exits 0;
  history reports/sidecars normalized-equal (same byte lengths) and
  `summary-history.json` equals `summary-static.json`.

## Deviations and limitations

- Host suites, Maven and producer Java/Docker hosts were not re-invoked: the
  pinned native captures were reused read-only and hash/byte-verified before and
  after (row 4's 36 files are byte-identical to the pinned 0.10.0 snapshot).
  This matches the 0.11.0 host-matrix precedent; no input-adapter, report-shell,
  print/PDF, email or compatibility-shim change is in 0.11.1.
- Browser checks are Chromium-only on Windows (the three-engine fixture e2e
  gate is separate). Row 3's pinned input has no retried attempts. No PDF or
  email-metadata composition rows were re-run because 0.11.1 touches neither
  PDF nor email; default email output was verified against the recorded 0.11.0
  expected values and rule-removed equality to 0.10.0.
- The approved producer-payload path exception remains for default row 2
  failure stack (2 report path tokens, 1 each in JSON/CI/index) and row 4
  `system-out` (28 report path tokens); opt-in `--redact-paths` removes them to
  0 and display URIs stay clean.
- Temp evidence root `%TEMP%\tolkira-0111-host-matrix-20270102` and its sandbox,
  outputs, screenshots, scripts and JSON results were removed after recording;
  no host-generated artifact, tarball or local path was committed.
