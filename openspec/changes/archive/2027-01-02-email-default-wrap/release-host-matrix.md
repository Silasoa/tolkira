# Tolkira 0.11.0 final host-matrix evidence

Date: 2027-01-02. Scope: required five host rows from
`docs/DROP-IN-VALIDATION.md` on the packed 0.11.0 release tarball, covering
seven input variants (row 1 Seed-Test story + group-mode, row 2 Cucumber
legacy JSON + Messages, row 3 Playwright JSON, row 4 Surefire directory, row 5
Cucumber-JVM JSON), the Seed-Test CJS/ESM compat shim, report/PDF/email/
browser/API checks, and the 0.11.0 PDF/email/size-warning surface. All rows and
variants passed in all runs; no exception was requested or needed.

**Status:** this file records three host-matrix checkpoints. The
**authoritative final-final tarball matrix** is at the end of this file,
section "Final-final tarball host-matrix validation (HEAD `0fc4d88`)" (tarball
**456,730 B**, 106 entries, 0 `.map`, SHA-256
`413a447c7a7b7ecfb8aae2f159bd81d606ba2c99c49b059f4a2ca267d49b66db`, shasum
`e16bfeec134149192199b9fe646e79ab821f9639`). Later release-doc-only commits
(`11dd87d` and the final fixer commit) change no packaged file: the same
456,730 B tarball bytes and this host matrix remain authoritative for 0.11.0.
Earlier runs are kept as history
and are superseded for the final tarball: the **Writer/audit final candidate**
at HEAD `2b97b9f` (tarball **456,579 B**, SHA-256 `1618df47…`, shasum
`f65c575e…`) and the **pre-Writer candidate** at HEAD `765abc2` (tarball
**459,199 B**, SHA-256 `7d5dbf64…`, shasum `6e731915…`). The intermediate
**456,683 B** tarball after `b31d687` (SHA-256 `b3a8cd28…`, shasum
`6f6a1ffd…`) was not host-matrixed and is also superseded by the final
456,730 B tarball. Runtime `dist/*` entries and all measured runtime outputs are
identical across these tarballs; packed deltas are docs-only (`README.md` /
`SECURITY.md` between `765abc2` and `2b97b9f`; `docs/README.md` and `llms.txt`
between `2b97b9f` and `0fc4d88`).

## Pre-Writer candidate provenance and environment (HEAD `765abc2`; superseded for final tarball)

Date: 2027-01-02. The temporary evidence root
`%TEMP%\tolkira-0110-host-matrix-20270102` (scripts, sandbox, outputs, PDFs,
screenshots and JSON results; never committed) was removed after recording.
It contained 860 output files: 158 PDFs + 702 non-PDF files, of which 700
product text files were leak-scanned and 2 were compat harness `result.json`
files (excluded from the product leak scan because they record temporary
sandbox paths); extension breakdown 530 HTML + 102 JSON + 35 MD + 35 TXT +
158 PDF. Host suites, Maven and Docker were not re-invoked; pinned native
inputs were reused read-only and hash/byte-verified before and after every
run.

- Branch `main`, HEAD `765abc2cc32feebe03ee153e5d492f4cfd1755ac`, clean working
  tree; local/unpushed release preparation. Local pack from the working tree
  with `npm pack --pack-destination <temp>` (npm 12.2.3): `tolkira-0.11.0.tgz`,
  **459,199 B**, **106 entries**, **0 `.map`**, SHA-256
  `7d5dbf6494c891ad61b4470e09092e3f8885e234b2115b7534aff4d67a0c7be6`, shasum
  `6e7319153e0f63defa34c25fcdc6ab7e225ea0b4`, `package.json` version `0.11.0`,
  `package/README.md`, `package/dist/cli.js` and
  `package/THIRD-PARTY-NOTICES.md` present. Matches the release-prep measured
  pack bytes and SHA.
- Host: Windows 11 Pro `10.0.26300` x64 (`win32`), Node `v26.15.1`, npm
  `12.2.3`, Playwright/`playwright-core` `1.66.1`, Chromium `161.0.8219.4`.
- Candidate sandbox: isolated temp dir, offline clean install
  `npm install <tarball> --ignore-scripts --no-audit --no-fund --offline`
  (17 packages, no repo link); `--version` `0.11.0`. Optional peer
  `playwright-core@1.66.1` was installed offline only after the non-PDF rows
  (`candHasPlaywrightCore: false` during report/email/browser/compat/API
  non-PDF checks; 18 packages for PDF rows). Runtime deps resolved identically
  in candidate and 0.10.0 reference sandboxes: `@cucumber/messages@35.0.0`,
  `fast-xml-parser@5.12.2`, `markdown-it@15.3.0`, `linkify-it@6.1.3`,
  `argparse@3.0.5` and their transitive packages (no new package names).
- Reference: installed 0.10.0 package in the isolated
  `%TEMP%\tolkira-0100-host-matrix-20261231\final-env` sandbox (read-only;
  `--version` `0.10.0`, `dist/cli.js` 511,678 B, SHA-256
  `6fe875971b3419aa5845d3c4ff9aa14717b987d2f2dc79d3677ecf4d05f7863c`,
  `dist/index.js` 438,882 B, SHA-256
  `7437e458dd780e9d1b14f66a42e67814d229e5e7aacfb76eb1e58082ca9ecc14`) plus
  the stored 0.10.0 candidate outputs in
  `%TEMP%\tolkira-0100-host-matrix-20261231\out-final`. The **105** stored
  files recorded in `results-final.json` were hash/byte-verified before
  comparison (0 mismatches). The landed 0.11 PDF baselines in
  `%TEMP%\tolkira-0110-pdf-paper-hosts` (six variants) and the 0.10.0
  `pdf-final` outputs (row 1 group) were reused read-only.
- CLI surface: `--version` 7 B `0.11.0\n` SHA-256
  `795d6bc79574d2aec03ad9cfec404bb95083c9dd210e6521e0d4199772d28d44`;
  `--help` 4,168 B SHA-256
  `8fb22b03970fdab8b2796c638005564668e42dc8e8e24fc82d1f3b5d037c968c`; bare
  usage exits 2 with empty stdout and identical 4,168 B stderr; `--capabilities`
  1,464 B SHA-256
  `6efc95e8791ac1ee0c0686a17f45cbd712d0fd6c886ea174dddba80a2eddb9a0`
  (`version` `0.11.0`, schema 1, summary schema 2, locales `en`/`de`; identical
  to installed 0.10.0 capabilities after replacing only the version literal,
  whose bytes are 1,464 B `fa405b0483a90f8f23a6e55b3485968c8064d890998b377275e07ca0647f6e28`);
  `--capabilities --max-size 5` and `--capabilities --pdf-footer x` exit 2 with
  empty stdout.

## Pinned host inputs (read-only, hash/byte-verified before and after)

| Row / variant | Input under `%TEMP%\tolkira-0.8.0-host-row*` | Bytes | SHA-256 |
| --- | --- | ---: | --- |
| 1 story | `row1\artifacts\reporting_507f1f77bcf86cd799439011_1795375101243.json` | 9,782 | `6bf468020d7d59af5de1889ecb4a2f2149841b18c575c08592cbc59d8e11584c` |
| 1 group | `row1\artifacts\group-mode\` (2 JSONs) | 8,956 + 9,033 | `fb673660d4a05f56f385907b60cab70038f4f8e068aeb0387abb5b9bde5fea58` + `91554b1e1e002fa7784645ed712dc38afb603e4b6aa24886bf5fd01dcd22f1bf` |
| 2 legacy | `row2\cases\cucumber-js-json\input\out.json` | 3,302 | `6a76cacc6a7119c2ab17832100cd4d9d15dd8ddaa013d24c8e21d0c693cebc66` |
| 2 Messages | `row2\cases\cucumber-js-ndjson\input\out.ndjson` | 9,974 | `765ba5049f56fef25fa3a88e64632a1b32090ed6d9d4c025cf3d729de31e1de6` |
| 3 Playwright | `row3\report-check\playwright.json` | 234,816 | `03ecec3b4156befa286560b4b8cb813cf352dbc532317573dd898b500a84de9b` |
| 4 JUnit XML | `row4\host\target\surefire-reports\` | 18 XML = 938,743; 36 files = 945,561 | aggregate (sorted name/bytes/SHA) `8d51c148d09366b83b9545d60783f555e66ac2d2e81628a2468bf728e6c5363c` |
| 5 Cucumber-JVM | `row5\input\cucumber.json` | 14,774 | `186394cc85e5fb2100eee95b7b9af31b80b65e8b761e90d23da09b78c9c03095` |

All 10 input snapshots matched before and after each phase and no host repo was
modified. Row counts match the landed records: row 1 story 1 feature / 3
scenarios (2 passed, 1 failed) / 12 steps / 1 attachment 5,234 B; group 2 / 4
(3 passed, 1 failed) / 16 steps / 2 attachments 10,468 B; row 2 both 1 / 2
(1 passed, 1 failed) / 5 steps / 2 attachments 140 B; row 3 3 / 123 (121
passed, 2 skipped) / 236 steps / 4 attachments 161 B; row 4 20 / 79 (77 passed,
2 skipped) / 79 steps / 28 attachments 69,184 B (zero-test
`PostgresIntegrationTests` renders no feature/summary entry); row 5 3 / 8 (8
passed) / 54 steps / 18 attachments 498 B. Pinned baselines used: row 1 host
baseline 2,963 B; row 2 derived baseline 2,191 B (same bytes both formats);
row 3 73,877 B; row 4 30,999 B; row 5 baseline-source summary 11,167 B
(`b57cd001…`).

## Commands

Run from the installed candidate sandbox unless noted; `<input>` is the pinned
input, `<dir>` the per-variant temp output dir, `<preload>` `fake-date.cjs`
fixing `2026-11-20T09:30:00.000Z` for fixed-clock email runs.

- Pack/install: `npm pack --pack-destination <temp>`; `npm install <tarball>
  --ignore-scripts --no-audit --no-fund --offline`; after non-PDF rows
  `npm install playwright-core@1.66.1 --ignore-scripts --no-audit --no-fund
  --offline`.
- Baseline matrix per variant:
  `node dist/cli.js <input> --out <dir>\report.html --json --details --ci
  markdown --ci-out <dir>\ci.md --index <dir>\report.md --manifest
  <dir>\manifest.json`;
  static `--static --out <dir>\static.html --json`;
  German `--locale de --out <dir>\de.html --json`;
  fixed-clock email `node -r <preload> dist/cli.js <input> --out
  <dir>\email-report.html --email <dir>\email.html --json --title "Host email"`;
  baseline `--out <dir>\baseline.html --baseline <baseline> --json --ci
  markdown --ci-out <dir>\ci-baseline.md`;
  history `--out <dir>\history-1.html --history <dir>\history.json --title
  "Host history A" --json`, then the same with `history.html` and title
  `Host history B`;
  slowest `--slowest 3 --out <dir>\slowest.html --json`;
  gate `--fail-on failed --out <dir>\gate.html --json --manifest
  <dir>\gate-manifest.json`;
  redaction `--redact-paths --out <dir>\redacted.html --json --details --ci
  markdown --ci-out <dir>\ci-redacted.md --index <dir>\index-redacted.md
  --manifest <dir>\manifest-redacted.json`;
  row 2 details misuse `--out <dir>\details-bad.html --details` and
  composition `--details --manifest <dir>\details-manifest.json`.
- Email metadata: 3-key metadata (`--meta Branch=main --meta Build=42 --meta
  'Hostile=<b>B</b> & "q"'`) sub-runs `noflag` (metadata only), `empty`
  (`--email-meta` only), `flag` (`--email-meta`), `flag-de` (`--locale de
  --email-meta`) on all seven variants with fixed clock; 6-key metadata
  (`Branch=main`, `Build=42`, `PR=17`, `Link=https://example.test/build/42`,
  `Hostile=<b>Build</b> & "q"`, `<i>Tag</i>=x & y`) sub-runs `default`,
  `meta-noflag`, `meta-flag`, `meta-flag-de`, `flag-empty`, `meta-flag-errors`
  (standalone `--email ... --email-errors --email-limit 1 --email-meta`) on all
  seven; row 2 legacy metadata-free `--email ... --email-errors --json` and with
  `--redact-paths`; German default email `--locale de --out
  de-email-report.html --email de-email.html --json --title "Host email"`.
  Each candidate run was compared with the identical installed 0.10.0 CLI run.
- Compat shim: CJS `require('tolkira/compat/cucumber-html-reporter')` and ESM
  `import ... from 'tolkira/compat/cucumber-html-reporter'` scripts in the
  candidate sandbox using Seed-Test's exact options (`theme: 'bootstrap'`,
  `reportSuiteAsScenarios: true`, `launchReport: false`,
  `storeScreenshots: false`, `screenshotsDirectory`, metadata App Version
  1.8.1 / Test Environment STAGING / Parallel Scenarios / Executed Remote /
  Platform `process.platform`, story `jsonFile`/`output`/`name` and group
  `jsonDir`/`output`/`name`), plus an ESM rerun with the `output + '.json'`
  sidecar present.
- PDF (all with `--title "Host <PDF>"` and `--json`, output names per flag):
  default A4 `--out report-default.html --pdf default.pdf`; explicit
  `--pdf-format a4`; Letter `--pdf-format letter`; tagged `--pdf-tagged`;
  `--pdf-paper 100x150` untagged/tagged; `--pdf-paper 100.5x150.25`; narrow
  `--pdf-paper 30x150` untagged/tagged on row 2 legacy; `--pdf-sandbox` and
  `--pdf-sandbox --pdf-tagged`; footer alone `--pdf-footer "Confidential Host
  <PDF>"`; composed `--pdf-footer "Confidential Host <PDF>" --pdf-header
  --pdf-page-numbers` on A4, Letter, 100x150 and with `--pdf-tagged`; German
  default and composed A4 (`--locale de`); row 1 long (188-code-point) and wide
  (113-code-point) banners on A4/Letter with `--pdf-page-numbers`. Warning runs
  with `--max-size 0.001`, `--max-size 1`, no-`--pdf` `--max-size 0.001`,
  PDF-only thresholds (`0.1` rows 1 story/2/5, `0.12` row 1 group, `0.3` row 4;
  row 3 skipped because HTML > PDF), and German forced warning
  `--locale de --max-size 0.001`.
- API: imported installed `dist/index.js`; `summarizeReport(input)` for all
  seven; `renderEmail(summary, opts)` default and 3-key/6-key metadata en/de
  with fixed clock and `reportName`; `renderPdf(html, options)` with
  `paper: { widthMm: 100, heightMm: 150 }` for all seven and row 1 story
  options default, `footer`, `tagged: true`, `chromiumSandbox: true`, and a
  combined `footer + header + pageNumbers + tagged + chromiumSandbox + paper`.
- Browser smoke: Chromium via repo Playwright 1.66.1/Chromium 161.0.8219.4 over
  the candidate outputs: 7 variants × default 1440x900 / 390x844 / 320x700 at
  200 % text, static 390x844, baseline 1440x900, German row 1 390x844, compat
  story/group 390x844, print-media emulation rows 1/2/4, slowest print
  behavior; screenshots stayed in the temp root.

## Non-PDF matrix results (PASS)

All compared candidate outputs are byte-identical to the stored 0.10.0
baseline unless explicitly noted: default/static/German/baseline/slowest/gate/
redacted reports, all plain/details/baseline/German/email/history/slowest/gate/
redacted summaries, CI Markdown (base and baseline), index Markdown, email-run
report HTML, `history-1.html`, and the compat shim outputs. All CLI runs exited 0
with empty stderr except the intentional `--fail-on failed` exits 3 on rows 1
(story/group) and 2 (both formats) with `gate: { failOn: ["failed"], triggered:
true }` and stderr `tolkira: fail-on gate triggered (failed)`; rows 3-5 exit 0
with `triggered: false` and empty stderr. `--details` misuse exits 2 without
output; `--details --manifest` exits 0; `--redact-paths` keeps summary shape
and removes all path tokens to 0 (default producer payload tokens: row 2
report 2, JSON/CI/index 1 each; row 4 report 28; rows 1/3/5 zero).

| Variant (row) | Default report B / SHA-256 | Static / German / baseline B | Details / plain / baseline summary B | CI / baseline CI / index B | Default email 0.10.0 → 0.11.0 B (SHA-256 new) | Emails |
| --- | --- | --- | --- | --- | --- | --- |
| row1-story (1) | 100,212 / `82b77fdefaa2b50564dbed177ef5b3109a9d67de67319c07e9c7da957cbf58b2` | 77,231 / 102,266 / 106,258 | 3,675 / 3,497 / 4,257 | 512 / 698 / 637 | 4,935 → **4,962** (`a6a3a05f11d1fd3cee59ec2269e45d912b5d2d7102776c1cc8cf9e6a405a85a9`) | +27 B |
| row1-group (1) | 118,911 / `f580da38431e5dc3b802fb331d20467aeed8b32ffddc126209a4b2f4842b2d80` | 95,698 / 121,014 / 124,977 | 4,641 / 4,446 / 5,231 | 513 / 699 / 638 | 4,934 → **4,961** (`7887008aa35ef5e9a306041aa83b691c41fa3e44b4057d0d7666a5b148cf73fd`) | +27 B |
| row2-legacy (2) | 82,035 / `fcb331ff2320eb5ae407c4c17f70c5ed439b23e64e4616ed5e258210a4221390` | 59,188 / 83,936 / 87,468 | 2,350 / 2,191 / 2,504 | 664 / 741 / 789 | 4,969 → **4,996** (`94341ed340fa4690a02c57aaa99bdec90fcf4e4faaaa9e380fd3e77cbf94e93a`) | +27 B |
| row2-messages (2) | 82,311 / `202b2db149cc442177e7a14d49a3550ad83c84f9d8f9d985de0043ec146db338` | 59,464 / 84,234 / 87,744 | 2,582 / 2,191 / 2,504 | 664 / 741 / 789 | 4,969 → **4,996** (`94341ed340fa4690a02c57aaa99bdec90fcf4e4faaaa9e380fd3e77cbf94e93a`) | +27 B |
| row3-playwright (3) | 292,547 / `78a0a3ba67f7cbd7a0fd20b2007fff1a5376425cf600beaad6e9d99c956f48da` | 270,571 / 297,061 / 298,742 | 87,129 / 73,582 / 74,539 | 483 / 715 / 608 | 4,705 → **4,732** (`7720caf08e8e1685c3f4a23fd6d2a01b16b87d75bf8ec9ea1ea873812ee1d985`) | +27 B |
| row4-junit (4) | 287,648 / `5edb25c23271c2797326542e6108ad694d41a99fabfdb0f250b9d653e1413395` | 266,039 / 290,476 / 301,188 | 44,195 / 44,080 / 61,322 | 541 / 3,042 / 666 | 4,703 → **4,730** (`0575967c781833d2d33a3d02fd8ef79e40612a54a131a5208dbc26cf873831be`) | +27 B |
| row5-cucumber-jvm (5) | 104,762 / `d7cd8603e8f92eba292e5f5f9eb0c0da19c1a3622f142b1b3df23b84ce7bd4ea` | 82,764 / 106,813 / 110,708 | 11,432 / 11,166 / 11,934 | 342 / 552 / 467 | 4,482 → **4,509** (`c57b9456d416f7a7b2779ee193013a95d595f89d8289a2f6d4effa3de6adbf79`) | +27 B |

- Plain summary hashes (same across static/German/email/history/slowest/gate/
  redacted runs; row 2 legacy and Messages parity identical): row 1 story
  3,497 B `114398c08b7d4c08b44d2e1ad646d67962aa44680823dfa70a1a040015dc542c`;
  group 4,446 B `94ae7bd7ad97030cf95c914d20ba021f04c397a7428d83b931f96ff7266d896f`;
  row 2 both 2,191 B `d0dc05eab64977110303130cc2db370650ad25d0c878f785b6906b93d28ea306`;
  row 3 73,582 B `ffcf5697e8b6fd8b86f09ecd18ee1bee22a8a0c0b6f9299f0c4bfb292e419623`;
  row 4 44,080 B `77559d167e158acc11d26b5575c346502935d79971f1a2c53fa19d9290ddfb2b`;
  row 5 11,166 B `808c41c04c084a52d22acfc7f2dbb335fbf803783359e942fa61668ecdbce212`.
  Row 2 legacy/Messages parity also holds for German/email/baseline summaries,
  CI, baseline CI, index, history/slowest/gate/redacted summaries and default
  email; details summaries differ only by format (2,350 vs 2,582 B).
- **Email byte proof:** every default email is exactly +27 B with one
  `h2{overflow-wrap:anywhere}\n` line immediately before `</style>`, no inline
  h2 wrap, and removing that line reproduces the stored 0.10.0 bytes exactly
  (old 0.10.0 emails have 0 rule occurrences). Metadata-off (`--meta` without
  `--email-meta`) and empty-metadata (`--email-meta` without `--meta`) emails
  equal the new default on all seven variants and pass the same rule-removed
  proof against 0.10.0; metadata-block emails (3-key and 6-key, en/de/errors,
  all seven variants; rows 1 story/2 legacy/4 also match stored 0.10.0 meta
  outputs) are **byte-identical (0 B delta, equal SHA-256)** to installed
  0.10.0 CLI, each with one shared rule and no duplicate/inline wrap; reports,
  `--json` stdout and `--email-meta` report identity stay unchanged vs 0.10.0;
  metadata blocks are escaped (`&lt;b&gt;`, `&lt;i&gt;`, `&amp;`), no `href`
  or script, under 100 KB. German metadata-free defaults also show +27 B with
  rule-removed bytes equal to installed 0.10.0: row1 story 5,029→**5,056**
  `bf4810674513…`; group 5,029→5,056 `99a84f0c0a8f…`; row2 both 5,064→**5,091**
  `d486bcba7bf1…`; row3 4,803→**4,830** `e3f34c1e423a…`; row4 4,801→**4,828**
  `aa2fc5d50161…`; row5 4,559→**4,586** `8a66ebdd1036…`; report/JSON unchanged.
  Row 2 legacy metadata-free `--email-errors` raw 5,221→**5,248** B
  `5e2539a6ba8fc5abafef1a3028858d5a91bff05ca346f0842b7f4e41ad3e61ca` and
  `--redact-paths` 5,134→**5,161** B
  `71a277e1b9bbf5f84335afe705cc5f39593e5f0cc14bd768663d781f3fc5a2eb`,
  both +27 B rule-removed-equal, raw path tokens 1 → 0, `Error:` label kept.
- **Manifests:** `manifest.json`, `manifest-redacted.json`,
  `gate-manifest.json` and row 2 `details-manifest.json` match stored 0.10.0
  byte lengths and are identical after normalizing `tool.version`; raw hashes
  differ only by the required release literal `0.10.0` → `0.11.0` (e.g. row1
  story manifest 1,006 B vs stored 1,006 B; details manifest 831 B; all
  normalized-equal).
- **History/index:** `history-1.html` and all summary/index/CI files are
  byte-identical to 0.10.0. Two-run `history.html` and `history.json` differ
  from stored 0.10.0 only in run-specific IDs and recorded-at timestamps
  (normalized-equal, same byte lengths 1,665–1,685 B sidecars); the rendered
  history HTML date strings are the only text difference (e.g. `2027-01-02
  01:46 UTC` vs `2026-12-31 14:25 UTC`), while `summary-history.json` equals
  `summary-static.json` and 0.10.0 exactly. History runs with the same input
  reproduced all non-date bytes.
- **Slowest/gate/details/redaction:** `--slowest 3` adds 2–3
  `triageItem slowestItem` rows, keeps plain `--json` unchanged and byte-equals
  stored 0.10.0; default reports have no slowest rows. `--fail-on failed`
  results above. Row 2 `--details` misuse/composition above. `--redact-paths`
  reports and summaries byte-equal stored 0.10.0 (row 2 legacy 81,861 B
  `fa352cd4…`, Messages 82,137 B `1842ff26…`, row 4 286,416 B `0de5113d…`);
  path tokens in report/JSON/CI/index are 0 after redaction.
- **HTML/offline:** all 35 candidate HTML files (7 variants × default/static/
  German/baseline/email report) pass one `<main>`, matching `<html lang>`,
  CSP `default-src 'none'`, `connect-src 'none'`, `object-src 'none'`,
  `base-uri 'none'`, `form-action 'none'`, every inline executable script hash
  present, static 0 scripts/`script-src 'none'`/all details open, no `<link>`,
  external resource URL, `@import` or external CSS `url()`, inline screenshots
  for rows 1–2, and no temp/repo/host path leaks. Accurate count: 860 files
  total = 158 PDFs + 702 non-PDF files, of which 700 product text files (530
  HTML, 100 JSON, 35 MD, 35 TXT) were scanned and 2 were compat harness
  `result.json` files excluded from the product leak scan (they record
  temporary sandbox paths); 0 forbidden evidence/host/repo path tokens and 0
  `.tmp` or extra leftovers.
- **API (non-PDF):** installed `summarizeReport` equals CLI plain summary and
  installed 0.10.0 for all seven variants; `renderEmail` equals CLI default
  email and 0.10.0 API plus the same single rule line; 3-key/6-key metadata
  en/de API render equals CLI metadata email and is 0 B identical to 0.10.0;
  disabled/empty metadata API equals the default new email.
- **Browser smoke:** 42 checks, 0 failures, 16 full-page screenshots captured
  in the temp root only and not committed: 21 default checks (7 variants ×
  1440x900, 390x844, 320x700 at 200 % text; 0 console/page errors, 0
  non-file/data requests, 0 horizontal overflow, one `<main>`, `data-total`/
  row counts match summaries, inline images loaded, search no-match 0 / match
  ≥ 1 / restore totals), 7 static checks (0 scripts, 0 closed details, all rows
  visible), 7 baseline checks (all/new-failure/fixed/changed options, initial
  `all`, new-failure row 1 = 1 and rows 2–5 = 0, reset restores totals), German
  row 1 (`lang="de"`), 2 compat reports (rows 3/4, inline images), print media
  on rows 1/2/4 (topbar/toolbar hidden, no overflow), slowest rows
  `breakInside` auto on screen and avoid in print with ordinary triage rows
  auto.

### Seed-Test compatibility shim (PASS)

CJS and ESM runs exited 0 with empty stderr and are byte-identical; both are
byte-identical to the stored 0.10.0 compat outputs. Story HTML **100,795 B**
SHA-256 `ae0bdac27c3e66b1c6774de294bc3a4eff069bdf1b268b4ee19664402d04d9da`;
group HTML **119,380 B**
`c8a0aeeb991408f6f600fa1bb13257dc144f541d87c06687634ec743e33d6eb0`;
group sidecar **21,579 B**
`f2dcd170bd40f69f028ad33d94e372df91b4b22f6bc75954de66b30e39eff05b`.
The sidecar is JSON-deep-equal to the host old-reporter sidecar (21,580 B,
`e5d74788957142dd5b619c8e1ddf1cd361349aa12f8d5ce630f0169209d53bf9`),
differing only by one trailing LF; rerun with the sidecar present kept 2
features / 4 scenarios (3 passed, 1 failed) / 16 steps / 2 attachments
10,468 B and byte-identical group HTML/sidecar. Warnings are exactly the three
ignored options (`theme`, `reportSuiteAsScenarios`, `screenshotsDirectory`); no
PDF warning or other stderr/stdout bytes.

## PDF results (PASS)

All 158 PDFs were valid `%PDF-`/`%%EOF` files, no leaks, no temp leftovers;
HTML reports in PDF runs match each other and the stored 0.11 pdf-paper
`report-default.html` exactly for the six recorded variants (row 1 story
100,218 B `5c646464…`, row 2 legacy 82,041 B `c0aec989…`, Messages 82,317 B
`0f6229f3…`, row 3 292,553 B `c24e818c…`, row 4 287,654 B `100bc0b6…`,
row 5 104,768 B `9dd4494e…`; row 1 group 118,917 B
`b7759e1c…`, valid offline HTML), and `--json` stdout equals the plain summary
on every run. Default A4 matched the stored 0.11 baseline for six variants on
pages, images, MediaBox 595.91998x842.88 pt, 12 mm insets (left/bottom 33.75,
right 34.18, top 34.15 pt), byte length and normalized whole/per-page text;
row 1 group matched the 0.10.0 `pdf-final` shape/pages/insets/images and
title/header-masked text parity. Default A4 has zero structure markers. Letter
matched the stored Letter baseline (612x792 pt, pages/bytes/images/insets and
normalized text); row 4 Letter whole-text difference from A4 (`0ms` token) is
pre-existing in both stored baselines, and candidate Letter matched stored
Letter exactly. Tagged PDFs keep pages/MediaBox/insets/images and normalized
whole/per-page text equal to default and add every marker (default zero); size
grows as below (Chromium PDF SHA-256 varies across launches; byte lengths are
stable and match baselines).

| Variant (row) | Default A4 B · p/i · text SHA-256 | Letter B · p | Tagged A4 B · +Δ / +% · markers `/StructTreeRoot`/`/MarkInfo`/`/Marked true`/`/StructParents`/`/ParentTree`/`/StructElem` | 100x150 untagged→tagged B · p | Sandbox B · p | Sandbox+tagged B |
| --- | --- | --- | --- | --- | --- | --- |
| row1-story (1) | 124,538 · 5/2 · `fe386af7dfa9a74878191b8a1e696b9dbb9a074e78ba3523b1f8fe7cbd0e3128` | 125,222 · 5 | 167,568 · +43,030 / +34.6% · 2/2/1/5/3/353 | 133,513→176,185 · 12 | 124,538 · 5 | 167,568 |
| row1-group (1) | 135,111 · 6/2 · `3327c9b2a72dcd5cfe95d9cccc37ed04e3078abfcd0f40db4229e4ac910a94b2` | 135,797 · 6 | 189,401 · +54,290 / +40.2% · 2/2/1/6/3/442 | 140,806→193,682 · 15 | 135,111 · 6 | 189,401 |
| row2-legacy (2) | 117,264 · 4/1 · `a6d9541072ec2f1d128c6d6205e6df78502ee5bae5cfad526142e22ef3e90b9e` | 117,258 · 4 | 148,236 · +30,972 / +26.4% · 2/2/1/4/3/258 | 125,470→155,904 · 10 | 117,264 · 4 | 148,236 |
| row2-messages (2) | 118,027 · 4/1 · `6fa67af5cbbf3a029da72e7ba9e04b9566c790badd33f5c9c14444caed1952e4` | 117,950 · 4 | 151,218 · +33,191 / +28.1% · 2/2/1/4/3/278 | 125,139→157,835 · 10 | 118,027 · 4 | 151,218 |
| row3-playwright (3) | 286,131 · 45/0 · `8dd438c27c96f3218a93d2d67781b4956aee5443d61598f832e003184fe1a58f` | 290,195 · 48 | 689,000 · +402,869 / +140.8% · 2/2/1/45/3/3371 | 405,812→819,192 · 141 | 286,131 · 45 | 689,000 |
| row4-junit (4) | 363,256 · 63/0 · `aa29b2aaa97f0f29dc5fe7f90958154e27006725b77435c506fbd78ee9a092b3` | 365,815 · 66 | 640,301 · +277,045 / +76.3% · 2/2/1/63/3/2222 | 547,676→844,771 · 233 | 363,256 · 63 | 640,301 |
| row5-cucumber-jvm (5) | 148,942 · 10/0 · `3520aeea2885d4f912154864615e3bd6371390c0d400220101904db873ba10c6` | 148,868 · 10 | 249,748 · +100,806 / +67.7% · 2/2/1/10/3/824 | 167,451→270,386 · 24 | 148,942 · 10 | 249,748 |

- Explicit `--pdf-format a4` matched default shape/pages/text and byte lengths
  on every variant. Fractional `--pdf-paper 100.5x150.25` produced
  285.12x426 pt nominal within ±2 pt with baselines matched for six variants
  (bytes 134,497 / 140,054 / 125,384 / 125,126 / 405,566 / 541,221 / 167,370;
  pages 12 / 14 / 10 / 10 / 141 / 226 / 24; row 1 group recorded 14 pages).
  Narrow `--pdf-paper 30x150` on row 2 legacy untagged 131,634→tagged 164,214 B,
  both 40 pages / 1 image, MediaBox 85.919998x426 pt, same normalized text,
  markers only tagged (documented narrow clipping limit unchanged); report HTML
  equals default. All 100x150/tagged pairs matched stored baseline
  pages/bytes/text/images/insets where recorded (row 1 group 15 pages, all
  summary content markers present).
- **Footer / header / page numbers:** every page of every variant was checked
  by exact normalized text suffix: footer alone page text = default page text +
  `Confidential Host <PDF>`; composed A4/Letter/100x150/tagged/German/narrow
  page text = control page text + header `Host <PDF>` + footer + unbroken `N/M`;
  no double-escaped entities, no browser `Page N of M`, no `about:blank`/
  `chrome://`/`file://` or path leaks. Sizes (bytes): footer alone A4
  140,344 / 151,005 / 132,990 / 133,753 / 305,438 / 384,928 / 165,252;
  composed A4 142,661 / 153,785 / 134,913 / 135,682 / 311,386 / 391,808 /
  169,720; composed Letter 143,360 / 154,482 / 134,892 / 135,587 / 315,967 /
  394,760 / 169,612; composed 100x150 154,455 / 162,138 / 146,275 / 145,811 /
  444,432 / 601,228 / 189,991; composed tagged A4 185,695 / 208,072 / 165,882 /
  168,873 / 714,369 / 668,931 / 270,568; German composed A4 149,051 / 160,494 /
  139,678 / 141,023 / 314,786 / 393,830 / 172,873; row 2 narrow composed
  160,643 B (40 pages/1 image). Row 1 long/wide banners on A4/Letter extracted
  completely once on every page with unbroken page numbers and no ellipsis:
  long A4/Letter 148,117/148,832 B (188 code points, 5 pages/2 images), wide
  A4/Letter 164,413/165,116 B (113 code points, 5 pages/2 images). German
  default PDFs (130,934 / 141,823 / 122,025 / 123,367 / 289,523 / 365,320 /
  152,117 B) matched recorded German sizes for the six recorded variants and
  preserve German status labels; German composed matches German default
  pages/MediaBox/insets/images (row 1 group German PDF contains 3 image
  XObjects vs 2 English, a Chromium print-layout difference; report HTML is
  byte-identical to stored 0.10.0 German report and no screenshot content was
  lost).
- **Shared `--max-size` warning:** forced `--max-size 0.001` with PDF exited 0
  on all seven with exactly two stderr lines in order (report HTML line first,
  PDF line second) and plain `--json` stdout, report bytes and PDF shape/pages/
  MediaBox/insets/text/byte length identical to default (Chromium metadata SHA
  varies). Example row 1 story: `tolkira: warning: report HTML is 0.1 MB (input
  0.0 MB, attachments 0.0 MB decoded), above the 0.001 MB threshold; large
  screenshots or videos inflate the HTML and the PDF.` then `tolkira: warning:
  PDF is 0.1 MB, above the 0.001 MB threshold; large screenshots or attachments
  inflate the PDF and can exceed CI artifact, mail or memory limits. Reduce
  scope or attachments, or use browser print for a filtered view.` Row 3 HTML
  adds input 0.2 MB / attachments 0.0 MB; row 4 adds input 0.9 MB / attachments
  0.1 MB; row 5 report 104,768 B / PDF 148,942 B. `--max-size 1` was silent on
  all seven with default outputs. No-`--pdf` `--max-size 0.001` emitted only
  the report HTML warning and created only the report file. PDF-only threshold
  runs triggered only the PDF line: 0.1 on rows 1 story/2 both/5; 0.12 on row 1
  group (report 118,917 B below 125,829 B; PDF 135,111 B above); 0.3 on row 4
  (report 287,654 B below 314,573 B; PDF 363,256 B above); row 3 skipped
  because HTML 292,553 B > PDF 286,131 B. German forced warning
  (`--locale de --max-size 0.001`) emitted the same plain English two lines
  while German report/PDF bytes matched German default. `--capabilities
  --max-size 5` rejected exit 2. Compat shim emitted zero stderr/stdout bytes
  and no PDF warning.
- **PDF API parity:** installed `renderPdf(html, { paper: { widthMm: 100,
  heightMm: 150 } })` matched CLI 100x150 on all seven variants on page count,
  MediaBox, images, insets, line/word normalized whole text and byte length
  (SHA differs only by Chromium metadata; e.g. row 1 story 133,513 B 12 pages,
  row 4 547,676 B 233 pages). Row 1 story option parity with CLI: default
  124,538 B; `footer` 140,344 B; `tagged: true` 167,568 B with markers
  2/2/1/5/3/353; `chromiumSandbox: true` 124,538 B; combined `footer + header +
  pageNumbers + tagged + chromiumSandbox + paper 100x150` 197,132 B, 12 pages,
  2 images, MediaBox 283.91998x426 pt, markers 2/2/1/12/2/341, exact page text
  = paper page text + header + footer + `N/M`.

## Deviations, limitations and notes

- Host suites, Maven and producer Java/Docker hosts were not re-executed
  (pinned native captures reused read-only and hash-verified; local host is
  Windows, Maven absent / Java 25 only). Pinned host inputs and the 0.10.0/0.11
  evidence roots were read-only and unchanged; no host repo was modified. The
  Docker container-install smoke from the 0.10.0 record was not repeated for
  0.11.0 (packed tarball CLI/API and package checks were run on Windows).
- Browser and PDF checks are Chromium-only on Windows; the three-engine fixture
  e2e gate is separate. Row 3's pinned input has no retried attempts (`Final
  attempt` labels are covered by the fixture e2e gate). Host inputs are
  English plus the German locale PDF/email variant.
- Fresh installs resolved identical newer patch transitive versions in both
  candidate and 0.10.0 sandboxes (`markdown-it@15.3.0`, `linkify-it@6.1.3`,
  `argparse@3.0.5`); no new package names.
- Manifest raw hashes differ only by the required 0.11.0 `tool.version`
  literal; history reports/sidecars differ only by run ids/timestamps
  (normalized-equal, same byte lengths); PDF SHA-256 and API PDF SHA-256 are
  not byte-deterministic across Chromium launches (shape/pages/MediaBox/insets/
  images/byte length/normalized text compared; byte lengths matched baselines).
- The approved producer-payload exception remains for default row 2 failure
  stack (2 report path tokens, 1 each in JSON/CI/index) and row 4 `system-out`
  (28 report path tokens); opt-in `--redact-paths` removes them to 0 and
  display URIs stay clean.
- Footer/header/page-number verification is text-layer/shape/inset proof (exact
  per-page normalized text suffix and 12 mm content insets); the exact footer
  row x-geometry in mm from the landed footer re-check was not re-measured
  here. Long/wide banners were checked on A4/Letter; narrow `30x150` long/wide
  wrapping/clipping remains the documented accepted limit (short-footer narrow
  composition was checked on row 2). Row 3 cannot produce a PDF-only
  `--max-size` warning (HTML > PDF).
- The temporary evidence root `%TEMP%\tolkira-0110-host-matrix-20270102` and its
  sandbox, outputs, PDFs, screenshots, scripts and JSON results were removed;
  no host-generated artifact, tarball or local path was committed. No test,
  source, pin or task files were edited by this validation worker.

## Earlier Writer-pass candidate host-matrix validation (HEAD `2b97b9f`; tarball 456,579 B `1618df47…`; superseded for final tarball)

Date: 2027-01-02. Rerun of the full required matrix on the earlier packed
`tolkira-0.11.0.tgz` from clean HEAD
`2b97b9ff8dc0489bd6dc608353780ab9dc0632b2` (`main`, local/unpushed release
prep). This earlier Writer/audit candidate run superseded the pre-Writer
section above for its tarball; it is kept as history and is superseded by the
final-final section at the end for the final tarball. Temporary evidence root
`%TEMP%\tolkira-0110-host-matrix-final-20270102` (scripts, sandbox, outputs,
PDFs, screenshots, result JSONs; never committed) was removed after recording.
No commit, tag, stage, archive, publish, or edit to source/tests/pins/package/
specs was made. Host suites, Maven and Docker were not re-invoked; pinned
native inputs were reused read-only and hash/byte-verified before and after
every phase.

### Final tarball provenance and comparison with the candidate

- Packed with `npm pack --pack-destination <temp>` (npm `12.2.3`) from the
  working tree: `tolkira-0.11.0.tgz`, **456,579 B**, **106 entries**, **0
  `.map`**, SHA-256
  `1618df4708941d2127309d1fff6517388f6c314b5a6e3789450db4354f8be319`, shasum
  `f65c575e4e746201ddd67862161af6ed58a71852`, `package.json` version `0.11.0`;
  `package/README.md`, `package/dist/cli.js` and
  `package/THIRD-PARTY-NOTICES.md` present. Matches the release-prep final
  re-measurement (456,579 B, housekeeping PASS +4.5 % over 436,975 B).
- **Delta vs pre-Writer candidate** (`765abc2`): the only changed files among
  packed entries are `README.md` and `SECURITY.md` (all other files changed
  since `765abc2` are docs/tests/evidence not packed). Packed `README.md`
  16,980 B `3b7c55be…` → 8,207 B `c12f7d48…` (-8,773 uncompressed bytes);
  `SECURITY.md` 29,738 B `b44266ec…` → 30,197 B `0fe53dc4…` (+459); compressed
  tarball size 459,199 → 456,579 B (-2,620 B; gzip compression makes the byte
  delta non-additive). Packed runtime entries are byte-identical to the
  candidate and the working tree: `dist/cli.js` 517,307 B SHA-256
  `5603ff0ee2cc0ef4bd621e0c756a1b64f1c8b1b2c48012346dcd5425451bfda5`,
  `dist/index.js` 441,239 B
  `f89ae1818899fa9089bb33a9dae8eb86e26ff02a33906253672139e63dbc1e1a`,
  compat 18,761 B
  `8278d0da009fbfa8f4449246004c745c28acf9827300f95012be52a66df7df60`, `dist/version.d.ts`
  85 B `b6b8854656dca48ff5b9140a28c8e639ca4ef535e08997dcf6c5e105f34410b0`.
  All measured runtime outputs below (reports, summaries, CI, index, email
  +27 B / metadata 0 B, PDF shapes/byte lengths/markers, warnings, CLI surface,
  API) equal the pre-Writer values and the stored 0.10.0 baselines.
- Environment and install identical to the prior run: Windows 11 Pro
  `10.0.26300` x64 (`win32`), Node `v26.15.1`, npm `12.2.3`,
  Playwright/`playwright-core` `1.66.1`, Chromium `161.0.8219.4`; isolated
  offline clean install (`npm install <tarball> --ignore-scripts --no-audit
  --no-fund --offline`, 17 packages, no repo link; `--version` `0.11.0`), then
  optional `playwright-core@1.66.1` installed offline only after non-PDF rows
  (18 packages). Runtime deps resolved identical in candidate and 0.10.0
  reference sandboxes (`@cucumber/messages@35.0.0`, `fast-xml-parser@5.12.2`,
  `markdown-it@15.3.0`, `linkify-it@6.1.3`, `argparse@3.0.5`). The 105 stored
  0.10.0 files in `%TEMP%\tolkira-0100-host-matrix-20261231\out-final` were
  hash-verified against `results-final.json` (0 mismatches); landed 0.11 PDF
  baselines in `%TEMP%\tolkira-0110-pdf-paper-hosts` and 0.10.0 `pdf-final`
  were reused read-only. All pinned host inputs matched bytes/SHA-256 before
  and after every phase (row 1 story 9,782 B `6bf46802…`; group 8,956 +
  9,033 B `fb673660…` + `91554b1e…`; row 2 3,302 B `6a76cacc…` / 9,974 B
  `765ba504…`; row 3 234,816 B `03ecec3b…`; row 4 18 XML = 938,743 B / 36
  files = 945,561 B aggregate `8d51c148…`; row 5 14,774 B `186394cc…`).
- CLI surface: `--version` 7 B `0.11.0\n` SHA-256 `795d6bc7…`; `--help`
  4,168 B SHA-256 `8fb22b03…` (`Usage: tolkira`); bare usage exit 2, empty
  stdout, identical 4,168 B stderr; `--capabilities` 1,464 B SHA-256
  `6efc95e8…` (version `0.11.0`, schema 1, summary schema 2, locales
  `en`/`de`; identical to installed 0.10.0 after replacing only the version
  literal, ref bytes `fa405b04…`); `--capabilities --max-size 5` and
  `--capabilities --pdf-footer x` exit 2 with empty stdout.

### Final required rows (all PASS)

All five required rows and seven variants plus the Seed-Test CJS/ESM compat
shim passed. Commands and comparison rules are exactly those in the pre-Writer
section above (same CLI options, fixed clock `2026-11-20T09:30:00.000Z`,
metadata 3-key/6-key compositions, German defaults, compat scripts, PDF flags,
warning thresholds, browser checks and API smokes), run from the final
tarball's temporary sandbox. Every compared default/static/German/baseline/
email-report HTML, plain/details/baseline/German/email/history/slowest/gate/
redacted summary, CI Markdown, baseline CI, index Markdown and compat output is
byte-identical to the stored 0.10.0 baseline; every measured value below matches
the pre-Writer final evidence tables.

| Variant (row) | Result | Default report B / SHA-256 | Plain summary B / SHA-256 | Default email 0.10.0 → final (SHA-256 new) | Default A4 → tagged PDF B |
| --- | --- | --- | --- | --- | --- |
| row1-story (1) | **PASS** | 100,212 / `82b77fdefaa2b50564dbed177ef5b3109a9d67de67319c07e9c7da957cbf58b2` | 3,497 / `114398c08b7d4c08b44d2e1ad646d67962aa44680823dfa70a1a040015dc542c` | 4,935→**4,962** (`a6a3a05f…`) | 124,538→167,568 |
| row1-group (1) | **PASS** | 118,911 / `f580da38431e5dc3b802fb331d20467aeed8b32ffddc126209a4b2f4842b2d80` | 4,446 / `94ae7bd7ad97030cf95c914d20ba021f04c397a7428d83b931f96ff7266d896f` | 4,934→**4,961** (`7887008a…`) | 135,111→189,401 |
| row2-legacy (2) | **PASS** | 82,035 / `fcb331ff2320eb5ae407c4c17f70c5ed439b23e64e4616ed5e258210a4221390` | 2,191 / `d0dc05eab64977110303130cc2db370650ad25d0c878f785b6906b93d28ea306` | 4,969→**4,996** (`94341ed3…`) | 117,264→148,236 |
| row2-messages (2) | **PASS** | 82,311 / `202b2db149cc442177e7a14d49a3550ad83c84f9d8f9d985de0043ec146db338` | 2,191 / `d0dc05eab64977110303130cc2db370650ad25d0c878f785b6906b93d28ea306` | 4,969→**4,996** (`94341ed3…`) | 118,027→151,218 |
| row3-playwright (3) | **PASS** | 292,547 / `78a0a3ba67f7cbd7a0fd20b2007fff1a5376425cf600beaad6e9d99c956f48da` | 73,582 / `ffcf5697e8b6fd8b86f09ecd18ee1bee22a8a0c0b6f9299f0c4bfb292e419623` | 4,705→**4,732** (`7720caf0…`) | 286,131→689,000 |
| row4-junit (4) | **PASS** | 287,648 / `5edb25c23271c2797326542e6108ad694d41a99fabfdb0f250b9d653e1413395` | 44,080 / `77559d167e158acc11d26b5575c346502935d79971f1a2c53fa19d9290ddfb2b` | 4,703→**4,730** (`0575967c…`) | 363,256→640,301 |
| row5-cucumber-jvm (5) | **PASS** | 104,762 / `d7cd8603e8f92eba292e5f5f9eb0c0da19c1a3622f142b1b3df23b84ce7bd4ea` | 11,166 / `808c41c04c084a52d22acfc7f2dbb335fbf803783359e942fa61668ecdbce212` | 4,482→**4,509** (`c57b9456…`) | 148,942→249,748 |

- **Checklist confirmations on the final tarball:** metadata-free email +27 B
  with one rule line immediately before `</style>` and rule-removed bytes
  equal to stored 0.10.0 (all seven; German defaults 5,056 / 5,056 / 5,091 /
  5,091 / 4,830 / 4,828 / 4,586 B; row 2 `--email-errors` 5,248 B raw / 5,161 B
  redacted, tokens 1→0); 70 three-key/six-key metadata composition checks
  (all seven variants en/de/errors, plus stored 3-key rows 1 story/2 legacy/4)
  all 0 B byte-identical to installed 0.10.0 with one shared rule, escaped
  metadata, no links/scripts and under 100 KB; metadata-off/empty equal new
  default; manifests 1,006 / 1,007 / 1,024 / 1,043 / 859 / 859 / 853 B and
  gate/redacted/details manifests same byte lengths as 0.10.0, normalized-equal
  except required `tool.version` `0.11.0`; `history-1.html` and summaries exact,
  two-run history normalized-equal/same lengths (dates/ids only); `--fail-on
  failed` exits 3 rows 1–2 / 0 rows 3–5 with trigger stderr only on exit 3;
  `--redact-paths` default tokens (row 2 report 2 / JSON, CI, index 1 each;
  row 4 report 28; others 0) → 0 with summary shape unchanged; row 2 `--details`
  misuse exits 2 without output and `--details --manifest` exits 0; slowest
  rows 2–3, default none; compat CJS/ESM byte-identical and byte-identical to
  stored 0.10.0 (story 100,795 B `ae0bdac2…`, group 119,380 B `c8a0aeeb…`,
  sidecar 21,579 B `f2dcd170…`, deep-equal old reporter 21,580 B apart from
  one trailing LF, rerun stable, three expected warnings, zero stderr); 35
  HTML files pass one `<main>`/CSP/static/offline checks; API
  `summarizeReport`/`renderEmail`/metadata parity passes; 42 Chromium browser
  checks pass with 16 temp-only screenshots.
- **PDF (158 files):** default A4/Letter/100x150/fractional/narrow/tagged/
  sandbox/footer/German/size-warning/API results match every value in the
  pre-Writer section: default A4 124,538 / 117,264 / 118,027 / 286,131 /
  363,256 / 148,942 B and row 1 group 135,111 B (5/4/4/45/63/10 pages, group
  6 pages; images 2/1/1/0/0/0, group 2); tagged markers and growth identical
  (row1 story 167,568 B +34.6% 2/2/1/5/3/353; group 189,401 B +40.2%; row2
  legacy 148,236 B +26.4%; Messages 151,218 B +28.1%; row3 689,000 B +140.8%;
  row4 640,301 B +76.3%; row5 249,748 B +67.7%); 100x150 pairs identical
  (133,513→176,185; 140,806→193,682; 125,470→155,904; 125,139→157,835;
  405,812→819,192; 547,676→844,771; 167,451→270,386 B); fractional 285.12x426
  pt; narrow row2 131,634→164,214 B 40p/1i; sandbox/sandbox+tagged match
  default/tagged byte lengths; footer alone/composed A4/Letter/100x150/tagged/
  German/narrow exact per-page text suffix, 12 mm insets, no double escaping/
  browser footer/path leaks; long/wide banners complete once/page A4/Letter;
  `--max-size 0.001` exact report+PDF stderr lines, `0.1`/`0.12`/`0.3`
  PDF-only thresholds, `--max-size 1` silent, no-PDF only report warning,
  German forced English copy with German byte identity; API paper parity all
  seven same shape/text/byte length (SHA differs by Chromium metadata) and
  options default/footer/tagged/sandbox/combined (combined 197,132 B 12p
  markers 2/2/1/12/2/341).
- **Final counts/leaks/leftovers:** evidence output tree = 860 files total =
  158 PDFs + 702 non-PDF; 700 product text files (530 HTML, 100 JSON, 35 MD,
  35 TXT) + 2 compat harness `result.json` files (excluded from the product
  leak scan because they record temp sandbox paths) + 158 PDFs. 0 forbidden
  evidence/host/repo path tokens; 0 `.tmp`/extra leftovers; all
  `results-*.json` files have 0 failures; host inputs unchanged; temp root
  removed.
- **Limitations:** same as the pre-Writer section: host suites/Maven/Docker not
  re-executed (pinned captures reused, hash-verified); browser/PDF
  Chromium-only on Windows; row 3 input has no retries; fresh installs
  resolved identical newer patch transitives (`markdown-it@15.3.0`,
  `linkify-it@6.1.3`, `argparse@3.0.5`); approved producer-payload path
  exception remains (redaction removes all); PDF/API SHA-256 not
  byte-deterministic across Chromium launches (shape/pages/MediaBox/insets/
  byte length/text compared, byte lengths matched); footer mm text x-geometry
  not re-measured (landed footer re-check remains geometry reference; exact
  per-page text additions and 12 mm insets checked); row 1 group German PDF
  has 3 image XObjects vs 2 English (Chromium print layout; report HTML
  byte-identical to stored 0.10.0 German); Docker container smoke not repeated.

## Final-final tarball host-matrix validation (HEAD `0fc4d88`; tarball 456,730 B `413a447c…`; authoritative for 0.11.0)

Date: 2027-01-02. Final re-confirmation of the full required matrix on the
final packed `tolkira-0.11.0.tgz` from clean HEAD
`0fc4d88a5f73f0f59980fec4f164a6080a0ba3f9` (`main`; local/unpushed
release-doc follow-ups `b31d687` and `0fc4d88` after pushed `3aa0d8f`). This
section supersedes all earlier candidate sections above for release gating;
they remain as history. Temporary evidence root
`%TEMP%\tolkira-0110-host-matrix-final3-20270102` (scripts, sandbox, outputs,
PDFs, screenshots, result JSONs; never committed) was removed after recording.
No commit, tag, stage, archive, publish, or edit to source/tests/pins/package/
README/SECURITY/llms/docs README/scripts/specs was made by this worker. Host
suites, Maven and Docker were not re-invoked; pinned native inputs were reused
read-only and hash/byte-verified before and after every phase.

### Final-final tarball provenance and delta

- `npm pack --pack-destination <temp>` (npm `12.2.3`) from clean HEAD `0fc4d88`:
  `tolkira-0.11.0.tgz`, **456,730 B**, **106 entries**, **0 `.map`**, SHA-256
  `413a447c7a7b7ecfb8aae2f159bd81d606ba2c99c49b059f4a2ca267d49b66db`, shasum
  `e16bfeec134149192199b9fe646e79ab821f9639`, `package.json` version `0.11.0`;
  `package/README.md`, `package/dist/cli.js` and
  `package/THIRD-PARTY-NOTICES.md` present. Matches the final release-prep pack
  re-measurement (housekeeping PASS, +4.5 % over the 436,975 B published 0.10.0
  baseline).
- **Delta vs earlier 456,579 B candidate (`2b97b9f`):** only two packed entries
  changed — `llms.txt` 10,627 B `a90f9c78…` → 10,832 B `8d83fb1f…` (+205
  uncompressed) and `docs/README.md` 2,822 B `2bebdcb4…` → 3,058 B
  `968c6989…` (+236); `README.md` (8,207 B `c12f7d48…`), `SECURITY.md` (30,197 B
  `0fe53dc4…`) and `DESIGN.md` are unchanged. Compressed tarball size
  456,579 → 456,730 B (+151 B; gzip delta is not the uncompressed sum). The
  intermediate **456,683 B** tarball after `b31d687` (SHA-256 `b3a8cd28…`,
  shasum `6f6a1ffd…`) differed only in packed docs (`llms.txt`/`docs/README.md`
  content; not separately host-matrixed); it is superseded by this 456,730 B
  tarball, whose only packed delta vs `2b97b9f` is the same two docs entries.
  All remaining changed files since `2b97b9f` (`AGENTS.md`, `CONTRIBUTING.md`,
  `docs/CHANGELOG.md`, `docs/agents/*`, release evidence, `scripts/*`,
  `test/tooling/*`) are outside the package `files` set. Packed runtime entries
  are byte-identical to the working tree and all earlier tarballs:
  `dist/cli.js` 517,307 B SHA-256
  `5603ff0ee2cc0ef4bd621e0c756a1b64f1c8b1b2c48012346dcd5425451bfda5`,
  `dist/index.js` 441,239 B
  `f89ae1818899fa9089bb33a9dae8eb86e26ff02a33906253672139e63dbc1e1a`,
  compat 18,761 B
  `8278d0da009fbfa8f4449246004c745c28acf9827300f95012be52a66df7df60`,
  `dist/version.d.ts` 85 B
  `b6b8854656dca48ff5b9140a28c8e639ca4ef535e08997dcf6c5e105f34410b0`.
  Every runtime output below equals the prior candidate values and stored
  0.10.0 baselines; only packed docs metadata changed.
- Environment/install/pins identical to prior runs: Windows 11 Pro `10.0.26300`
  x64 (`win32`), Node `v26.15.1`, npm `12.2.3`,
  Playwright/`playwright-core` `1.66.1`, Chromium `161.0.8219.4`; isolated
  offline clean install (`npm install <tarball> --ignore-scripts --no-audit
  --no-fund --offline`, 17 packages, no repo link; `--version` `0.11.0`), then
  optional `playwright-core@1.66.1` installed offline only after non-PDF rows
  (18 packages). Runtime deps resolved identically in candidate and 0.10.0
  reference sandboxes (`@cucumber/messages@35.0.0`, `fast-xml-parser@5.12.2`,
  `markdown-it@15.3.0`, `linkify-it@6.1.3`, `argparse@3.0.5`). The 105 stored
  0.10.0 files in `%TEMP%\tolkira-0100-host-matrix-20261231\out-final` were
  hash-verified against `results-final.json` (0 mismatches); landed 0.11 PDF
  baselines in `%TEMP%\tolkira-0110-pdf-paper-hosts` and 0.10.0 `pdf-final`
  were reused read-only. All pinned host inputs matched bytes/SHA-256 before and
  after every phase (row 1 story 9,782 B `6bf46802…`; group 8,956 + 9,033 B
  `fb673660…` + `91554b1e…`; row 2 3,302 B `6a76cacc…` / 9,974 B `765ba504…`;
  row 3 234,816 B `03ecec3b…`; row 4 18 XML = 938,743 B / 36 files = 945,561 B
  aggregate `8d51c148…`; row 5 14,774 B `186394cc…`).
- CLI surface: `--version` 7 B `0.11.0\n` SHA-256 `795d6bc7…`; `--help`
  4,168 B `8fb22b03…` (`Usage: tolkira`); bare usage exit 2, empty stdout,
  identical 4,168 B stderr; `--capabilities` 1,464 B `6efc95e8…` (0.11.0,
  schema 1, summary schema 2, locales `en`/`de`; identical to installed 0.10.0
  after replacing only the version literal, ref `fa405b04…`);
  `--capabilities --max-size 5` and `--capabilities --pdf-footer x` exit 2 with
  empty stdout.

### Final-final required rows (all PASS)

All five required rows and seven variants plus the Seed-Test CJS/ESM compat
shim passed using the exact same commands, fixed clock, metadata 3-key/6-key
compositions, German defaults, compat options, PDF flags, warning thresholds,
browser checks and API smokes as the prior sections, run from this tarball's
temporary sandbox. Every compared default/static/German/baseline/email-report
HTML, plain/details/baseline/German/email/history/slowest/gate/redacted
summary, CI Markdown, baseline CI, index Markdown and compat output is
byte-identical to stored 0.10.0 baselines; every measured value equals the
prior candidate tables.

| Variant (row) | Result | Default report B / SHA-256 | Plain summary B / SHA-256 | Default email 0.10.0 → final | Default A4 → tagged PDF B |
| --- | --- | --- | --- | --- | --- |
| row1-story (1) | **PASS** | 100,212 / `82b77fdefaa2b50564dbed177ef5b3109a9d67de67319c07e9c7da957cbf58b2` | 3,497 / `114398c08b7d4c08b44d2e1ad646d67962aa44680823dfa70a1a040015dc542c` | 4,935→**4,962** (`a6a3a05f…`) | 124,538→167,568 |
| row1-group (1) | **PASS** | 118,911 / `f580da38431e5dc3b802fb331d20467aeed8b32ffddc126209a4b2f4842b2d80` | 4,446 / `94ae7bd7ad97030cf95c914d20ba021f04c397a7428d83b931f96ff7266d896f` | 4,934→**4,961** (`7887008a…`) | 135,111→189,401 |
| row2-legacy (2) | **PASS** | 82,035 / `fcb331ff2320eb5ae407c4c17f70c5ed439b23e64e4616ed5e258210a4221390` | 2,191 / `d0dc05eab64977110303130cc2db370650ad25d0c878f785b6906b93d28ea306` | 4,969→**4,996** (`94341ed3…`) | 117,264→148,236 |
| row2-messages (2) | **PASS** | 82,311 / `202b2db149cc442177e7a14d49a3550ad83c84f9d8f9d985de0043ec146db338` | 2,191 / `d0dc05eab64977110303130cc2db370650ad25d0c878f785b6906b93d28ea306` | 4,969→**4,996** (`94341ed3…`) | 118,027→151,218 |
| row3-playwright (3) | **PASS** | 292,547 / `78a0a3ba67f7cbd7a0fd20b2007fff1a5376425cf600beaad6e9d99c956f48da` | 73,582 / `ffcf5697e8b6fd8b86f09ecd18ee1bee22a8a0c0b6f9299f0c4bfb292e419623` | 4,705→**4,732** (`7720caf0…`) | 286,131→689,000 |
| row4-junit (4) | **PASS** | 287,648 / `5edb25c23271c2797326542e6108ad694d41a99fabfdb0f250b9d653e1413395` | 44,080 / `77559d167e158acc11d26b5575c346502935d79971f1a2c53fa19d9290ddfb2b` | 4,703→**4,730** (`0575967c…`) | 363,256→640,301 |
| row5-cucumber-jvm (5) | **PASS** | 104,762 / `d7cd8603e8f92eba292e5f5f9eb0c0da19c1a3622f142b1b3df23b84ce7bd4ea` | 11,166 / `808c41c04c084a52d22acfc7f2dbb335fbf803783359e942fa61668ecdbce212` | 4,482→**4,509** (`c57b9456…`) | 148,942→249,748 |

- **Checklist confirmations:** metadata-free email +27 B with one
  `h2{overflow-wrap:anywhere}\n` line immediately before `</style>` and
  rule-removed bytes equal to stored 0.10.0 (all seven; German defaults 5,056 /
  5,056 / 5,091 / 5,091 / 4,830 / 4,828 / 4,586 B; row 2 `--email-errors`
  5,248 B raw / 5,161 B redacted, tokens 1→0); 70 3-key/6-key metadata
  composition checks (all seven en/de/errors; stored 3-key rows 1 story/2
  legacy/4) all 0 B byte-identical to installed 0.10.0 with one shared rule,
  escaped metadata, no links/scripts, under 100 KB; metadata-off/empty equal
  new default; manifests same byte lengths and normalized-equal except
  required `tool.version` 0.11.0; `history-1.html`/summaries exact and two-run
  history normalized-equal/same lengths; `--fail-on failed` exits 3 rows 1–2 /
  0 rows 3–5; `--redact-paths` default tokens (row 2 report 2 / JSON, CI,
  index 1 each; row 4 report 28; others 0) → 0; row 2 `--details` misuse exits
  2 without output and `--details --manifest` exits 0; slowest 2–3 rows,
  default none; compat CJS/ESM byte-identical to each other and stored 0.10.0
  (story 100,795 B `ae0bdac2…`, group 119,380 B `c8a0aeeb…`, sidecar 21,579 B
  `f2dcd170…`; deep-equal old reporter 21,580 B apart from one trailing LF;
  rerun stable; three expected warnings; zero stderr); 35 HTML files pass
  one `<main>`/CSP/static/offline checks; non-PDF API `summarizeReport`/
  `renderEmail`/metadata parity passes; 42 Chromium browser checks (16
  temp-only screenshots) pass.
- **PDF (158 files) / API:** all default A4/Letter/100x150/fractional/narrow/
  tagged/sandbox/footer/German/size-warning results match the prior tables
  exactly: default A4 124,538 / 117,264 / 118,027 / 286,131 / 363,256 /
  148,942 B and row 1 group 135,111 B (pages 5/4/4/45/63/10 and group 6; images
  2/1/1/0/0/0 and group 2), MediaBox 595.91998x842.88 pt, 12 mm insets;
  tagged markers/growth identical (row1 story 167,568 B +34.6%
  2/2/1/5/3/353; group 189,401 B +40.2%; row2 legacy 148,236 B +26.4%;
  Messages 151,218 B +28.1%; row3 689,000 B +140.8%; row4 640,301 B +76.3%;
  row5 249,748 B +67.7%); 100x150 pairs 133,513→176,185; 140,806→193,682;
  125,470→155,904; 125,139→157,835; 405,812→819,192; 547,676→844,771;
  167,451→270,386 B; fractional 285.12x426 pt; narrow row2 131,634→164,214 B
  40p/1i; sandbox/sandbox+tagged match default/tagged byte lengths; footer
  alone/composed A4/Letter/100x150/tagged/German/narrow exact per-page text
  suffix and 12 mm insets, no double escaping/browser footer/path leaks;
  long/wide banners complete once/page A4/Letter; `--max-size 0.001` exact
  report+PDF stderr lines, `0.1`/`0.12`/`0.3` PDF-only thresholds, `--max-size 1`
  silent, no-PDF only report warning, German forced English copy with German
  bytes; API `renderPdf` paper 100x150 parity all seven (same shape/text/byte
  length; SHA differs Chromium metadata) and options
  default/footer/tagged/sandbox/combined (combined 197,132 B 12p markers
  2/2/1/12/2/341).
- **Counts/leaks/leftovers:** 860 output files = 158 PDFs + 702 non-PDF files
  (700 scanned product text files: 530 HTML, 100 JSON, 35 MD, 35 TXT; 2 compat
  harness `result.json` files excluded from the product leak scan; plus 158
  PDFs). 0 forbidden evidence/host/repo path tokens; 0 `.tmp`/extra leftovers;
  all seven result JSONs have 0 failures; host inputs unchanged; temp root
  removed. `npm run hygiene`, `git diff --check` and
  `npm run release:housekeeping` all pass on the working tree (tarball stays
  106 entries, 456,730 B; growth +4.5 % over the 436,975 B published 0.10.0
  baseline); no packaged file was edited.
- **Limitations:** same as prior sections: host suites/Maven/Docker not
  re-executed (pinned captures reused, hash-verified); browser/PDF
  Chromium-only on Windows; row 3 input has no retries; fresh installs resolved
  identical newer patch transitives (`markdown-it@15.3.0`, `linkify-it@6.1.3`,
  `argparse@3.0.5`); approved producer-payload path exception remains
  (redaction removes all); PDF/API SHA-256 not byte-deterministic across
  Chromium launches (shape/pages/MediaBox/insets/byte length/text compared,
  byte lengths matched); footer mm text x-geometry not re-measured (landed
  footer re-check remains geometry reference; exact per-page text additions and
  12 mm insets checked); row 1 group German PDF has 3 image XObjects vs 2
  English (Chromium print layout; report HTML byte-identical to stored 0.10.0
  German); Docker container-install smoke not repeated.
