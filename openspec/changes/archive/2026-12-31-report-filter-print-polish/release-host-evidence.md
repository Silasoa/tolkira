# Tolkira 0.10.0 candidate host-matrix evidence

Date: 2026-12-31. Scope: five required host rows from `docs/DROP-IN-VALIDATION.md`
on the 0.10.0 release candidate (six host input variants plus the Seed-Test
compat shim), reference comparison against the pinned published `0.9.2`
package, report/browser/PDF/email checks, and the candidate-tarball container
install smoke. Temporary evidence root:
`%TEMP%\tolkira-0100-host-matrix-20261231` (scripts, inputs copy, sandboxes,
outputs, screenshots, PDFs and JSON results not committed). All rows passed;
no exception was requested or needed.

## Candidate provenance

- HEAD/commit: `cc34c3b` (docs-only wording fixes on top of `5d5e23b`; no code,
  assets, pins, version or runtime change).
- Final candidate tarball: `tolkira-0.10.0.tgz`, **436,969 B**, **106 entries**,
  **0 `.map`**, SHA-256
  `7ccd7a786e20599afbbe897f9b9a25f8285d34122472d293b1a3f98720786996`, shasum
  `efabbfbcb5e160840e6d004a34cac743e2e79eff`, `package.json` version `0.10.0`,
  `package/README.md` and `package/dist/cli.js` present, `--version` prints
  `0.10.0` and `--help` starts `Usage: tolkira`.
- Also validated honestly on the earlier `5d5e23b` pack (`tolkira-0.10.0.tgz`,
  **436,550 B**, **106 entries**, 0 `.map`, SHA-256
  `1635c396380389fe3b8b8875f6ee65e100db914e976b2b56a08283d4897c57fc`, shasum
  `fb188be32b4f024a8e27bbe6dc361c56dd6f937b`). Extracted pack diff: 103/106
  entries byte-identical, including every `dist/` file, `package.json`,
  `LICENSE`, `THIRD-PARTY-NOTICES.md`, `README.md` and all other docs. Only
  three packed docs changed: `package/DESIGN.md` (38,614 -> 38,831 B),
  `package/GLOSSARY.md` (28,624 -> 29,536 B), `package/SECURITY.md` (26,191 ->
  26,436 B). Both packs were installed in identical fresh sandboxes.
- Reproduction check (`5d5e23b` outputs vs `cc34c3b` outputs): 251 of 265
  compared case files are byte-identical (all reports, static/German/baseline
  HTML, summaries, CI, index, email, manifest, redacted/slowest/gate/meta
  outputs and shim HTML/sidecar); the 14 differing files are the two-run
  history `history.html`/`history.json` pairs, whose run-specific ids and
  timestamps differ by design. `compat/cjs/result.json` and
  `compat/esm/result.json` differ only in the temporary output path string.
  All PDF page counts, MediaBoxes and image counts match; screenshots were
  re-captured.

## Environment, installs and reference

- Host: Windows 11 Pro `10.0.26300` x64 (`win32`), Node `v26.15.1`, npm
  `12.2.3`, Playwright `1.66.1` / Chromium `161.0.8219.4`.
- Candidate sandbox: clean `npm install <final tarball> --ignore-scripts
  --no-audit --no-fund`, 17 packages, no repo link, `--version` `0.10.0`.
  Optional peer `playwright-core@1.66.1` was installed only after all
  non-PDF rows, for the PDF checks; it was absent during report, email,
  browser, compat and container-install matrix rows.
- Reference sandbox: pinned published `tolkira-0.9.2.tgz` release artifact
  (`410,903 B`, SHA-256
  `d8f73a508cee5829f423f489ca89429b34a580474c25140350d89aa0c494d5e1`, shasum
  `4546dd583b0296a2e4b4075811e8daef189ada2d`; matches the documented
  `0.9.2` reference shasum), installed fresh in an isolated second sandbox
  (17 packages, no repo link, `--version` `0.9.2`).
- Both sandboxes resolved identical dependency versions apart from the
  Tolkira package version: `@cucumber/messages@35.0.0`, `fast-xml-parser@5.12.2`,
  `markdown-it@15.3.0`, `linkify-it@6.1.3`, `argparse@0.3.5`, `anynum@1.0.1`,
  `entities@8.1.0`, `fast-xml-builder@1.3.4`, `is-unsafe@2.0.4`,
  `mdurl@2.1.0`, `path-expression-matcher@1.6.2`, `punycode.js@2.3.1`,
  `strnum@2.5.1`, `uc.micro@3.0.0`, `xml-naming@0.3.1`,
  `@nodable/entities@3.1.0`. No new package names were added; the repo
  lockfile pins the earlier `markdown-it`/`linkify-it`/`argparse` patch
  versions, while both fresh consumer installs resolved the same newer
  patch versions today (controlled comparison, equal on both sides).
- Candidate `--capabilities` (schema 1, summary schema 2, locales `en`/`de`)
  equals the `0.9.2` document except `version` (`0.10.0` vs `0.9.2`).
- API smoke from the installed candidate `dist/index.js`: `summarizeReport`
  equals both CLI plain summary and installed `0.9.2`; `renderEmail` with
  fixed clock equals both CLI fixed-clock email and installed `0.9.2`.

## Pinned host inputs (reused and hash-verified)

Host suites, Maven and the producer Java/Docker hosts were not re-run (Maven
absent, host Java 25 only); the pinned native captures from the
`%TEMP%\tolkira-0.8.0-host-row1`..`row5` roots were copied and verified:

| Row / variant | Input | Bytes | SHA-256 |
| --- | --- | ---: | --- |
| 1 story | `reporting_507f1f77bcf86cd799439011_1795375101243.json` | 9,782 | `6bf468020d7d59af5de1889ecb4a2f2149841b18c575c08592cbc59d8e11584c` |
| 1 group | 2 JSONs in `group-mode/` | 8,956 + 9,033 | `fb673660d4a05f56f385907b60cab70038f4f8e068aeb0387abb5b9bde5fea58` + `91554b1e1e002fa7784645ed712dc38afb603e4b6aa24886bf5fd01dcd22f1bf` |
| 2 legacy | `out.json` | 3,302 | `6a76cacc6a7119c2ab17832100cd4d9d15dd8ddaa013d24c8e21d0c693cebc66` |
| 2 Messages | `out.ndjson` | 9,974 | `765ba5049f56fef25fa3a88e64632a1b32090ed6d9d4c025cf3d729de31e1de6` |
| 3 Playwright | `playwright.json` | 234,816 | `03ecec3b4156befa286560b4b8cb813cf352dbc532317573dd898b500a84de9b` |
| 4 JUnit XML | `surefire-reports/` (18 `TEST-*.xml` + 18 `.txt`) | 938,743 XML (945,561 total) | 36 files, 18 XML |
| 5 Cucumber-JVM | `cucumber.json` | 14,774 | `186394cc85e5fb2100eee95b7b9af31b80b65e8b761e90d23da09b78c9c03095` |

Pinned baselines: row 1 host baseline 2,963 B; row 2 baseline derived from the
plain default summary (2,191 B; same bytes for both formats); row 3 baseline
73,877 B; row 4 baseline 30,999 B; row 5 baseline generated from
`baseline-source.json` 30,440 B -> summary 11,167 B / `b57cd001...`.
Old-reporter Seed-Test sidecar: 21,580 B,
`e5d74788957142dd5b619c8e1ddf1cd361349aa12f8d5ce630f0169209d53bf9`.

## Per-row results (final `cc34c3b` tarball)

All default, static, German, baseline, email, history, slowest, redaction and
compat runs exited 0 with empty stderr, except the intentional `--fail-on`
gate exits (`3` on row 1 story/group and row 2 both; manifest
`gate: { failOn: ["failed"], triggered: true }`; rows 3-5 exit `0` with
`triggered: false`). Every candidate default/static/German/baseline summary,
CI Markdown, index and fixed-clock default email is byte-identical to the
installed pinned `0.9.2` reference for all seven variants; manifests differ
only in `tool.version` (+1 B, normalized equal); HTML reports carry the
intended 0.10.0 shell deltas and differ from reference bytes.

| Row / variant | Default HTML / SHA-256 | Static / German / baseline HTML (B) | Plain summary / details summary (B) | Baseline summary / CI / index (B) | Fixed-clock email (B / SHA-256) |
| --- | --- | --- | ---: | ---: | --- |
| 1 story | 100,212 / `82b77fde...` | 77,231 / 102,266 / 106,258 | 3,497 (`114398c0...`) / 3,675 | 4,257 / 512 / 637 | 4,935 / `8a50ccd9...` |
| 1 group | 118,911 / `f580da38...` | 95,698 / 121,014 / 124,977 | 4,446 (`94ae7bd7...`) / 4,641 | 5,231 / 513 / 638 | 4,934 / `220c1523...` |
| 2 legacy | 82,035 / `fcb331ff...` | 59,188 / 83,936 / 87,468 | 2,191 (`d0dc05ea...`) / 2,350 | 2,504 / 664 / 789 | 4,969 / `fd83a37e...` |
| 2 Messages | 82,311 / `202b2db1...` | 59,464 / 84,234 / 87,744 | 2,191 (`d0dc05ea...`) / 2,582 | 2,504 / 664 / 789 | 4,969 / `fd83a37e...` |
| 3 Playwright | 292,547 / `78a0a3ba...` | 270,571 / 297,061 / 298,742 | 73,582 (`ffcf5697...`) / 87,129 | 74,539 / 483 / 608 | 4,705 / `3f22cb4c...` |
| 4 JUnit XML | 287,648 / `5edb25c2...` | 266,039 / 290,476 / 301,188 | 44,080 (`77559d16...`) / 44,195 | 61,322 / 541 / 666 | 4,703 / `08b63288...` |
| 5 Cucumber-JVM | 104,762 / `d7cd8603...` | 82,764 / 106,813 / 110,708 | 11,166 (`808c41c0...`) / 11,432 | 11,934 / 342 / 467 | 4,482 / `0c60455e...` |

Reference default HTML bytes (pinned `0.9.2`): row 1 story 100,209, group
118,907; row 2 legacy 82,034, Messages 82,352; row 3 292,220; row 4 287,322;
row 5 104,441. Candidate counts match the documented pins on every row:

- Row 1 story: 1 feature / 3 scenarios (2 passed, 1 failed) / 12 steps / 1
  attachment 5,234 B. Row 1 group: 2 features / 4 scenarios (3 passed, 1
  failed) / 16 steps / 2 attachments 10,468 B.
- Row 2 both formats: 1 feature / 2 scenarios (1 passed, 1 failed) / 5 steps
  / 2 attachments 140 B. Plain summaries, German/email/baseline summaries, CI
  and index are byte-identical between legacy JSON and Messages; the
  `--details` summary differs by format (2,350 vs 2,582 B, as documented).
- Row 3: 3 features / 123 scenarios (121 passed, 2 skipped) / 236 steps / 4
  attachments 161 B.
- Row 4: 20 features / 79 scenarios (77 passed, 2 skipped) / 79 steps / 28
  attachments 69,184 B; the zero-test `PostgresIntegrationTests` XML renders
  no feature and appears in neither HTML nor summary.
- Row 5: 3 features / 8 scenarios (8 passed) / 54 steps (30 scenario + 6
  background + 18 hooks) / 18 attachments 498 B; baseline-source summary
  11,167 B equals the reference.

### Seed-Test compatibility shim

Both CJS `require('tolkira/compat/cucumber-html-reporter')` and ESM
`import ... from 'tolkira/compat/cucumber-html-reporter'` ran the host's exact
options (bootstrap theme, `reportSuiteAsScenarios`, `launchReport: false`,
`storeScreenshots: false`, `screenshotsDirectory`, host metadata) from the
installed candidate sandbox. CJS and ESM byte-identical: story HTML 100,795 B
(`ae0bdac27c3e66b1c6774de294bc3a4eff069bdf1b268b4ee19664402d04d9da`), group HTML
119,380 B (`c8a0aeeb991408f6f600fa1bb13257dc144f541d87c06687634ec743e33d6eb0`),
group sidecar `group-mode.html.json` 21,579 B (`f2dcd170...`). The sidecar is
JSON-deep-equal to the host old-reporter sidecar (21,580 B), differing only by
one trailing LF. Warnings were the expected three ignored options (`theme`,
`reportSuiteAsScenarios`, `screenshotsDirectory`); a rerun with the sidecar
present kept counts 2 features / 4 scenarios (3 passed, 1 failed) / 16 steps /
2 attachments 10,468 B and byte-identical group HTML and sidecar.

### Redaction, email metadata, details, history and slowest

- `--redact-paths` (all seven variants, with the full default output set):
  summary shape/counts unchanged; row 1/3/5 reports byte-identical (0 path
  tokens before/after); row 2 legacy report 82,035 -> 81,861 B
  (`fa352cd4...`) and Messages 82,311 -> 82,137 B (`1842ff26...`), report path
  tokens 2 -> 0 and JSON/CI/index 1 -> 0; row 4 report 287,648 -> 286,416 B
  (`0de5113d...`), 28 -> 0 tokens with JSON/CI/index 0 -> 0. Row 2
  `--email-errors` snippet 1 path token -> 0 with the redacted email keeping
  the `Error` label.
- `--email-meta --meta Branch=main --meta Build=42 --meta
  'Hostile=<b>B</b> & "q"'` (row 1 story, row 2 legacy, row 4): fixed-clock
  email 4,935 -> 5,511 B / German 5,603 B (row 1), 4,969 -> 5,545 B / 5,638 B
  (row 2), 4,703 -> 5,279 B / 5,375 B (row 4); escaped plain
  `Metadata`/`Metadaten` block, no raw `<b>`, no links, under 100 KB; without
  `--email-meta` or without `--meta` the email stayed byte-identical to
  default; report and `--json` stdout unchanged by the flag.
- `--details` misuse with only `--out` exited 2 without writing output;
  `--details --manifest` exited 0. Two-run `--history` produced 2-run sidecars
  (1,665-1,685 B) with unchanged plain summaries. `--slowest 3` added 2-3
  `triageItem slowestItem` rows and unchanged plain summaries; default reports
  contained no slowest rows.
- HTML validation (all 7 variants x default/static/German/baseline/email
  report = 35 files, 0 problems): one `<main>`, matching `<html lang>`, CSP
  `default-src 'none'` / `connect-src 'none'` / `object-src 'none'` /
  `base-uri 'none'` / `form-action 'none'`; every inline executable script hash
  present in `script-src`; static reports 0 scripts, `script-src 'none'` and
  all details open; no `<link>`, external resource URL, `@import` or external
  CSS `url()`; inline screenshot images present for rows 1-2; no temporary
  evidence-root path in any candidate output.

### Browser smoke (Chromium only, Windows)

Playwright `1.66.1` / Chromium `161.0.8219.4`, 42 checks with 0 failures:

- 21 default-report checks (7 variants at 1440x900, 390x844 and 320x700 with
  200% text zoom): no console/page errors, no non-file/data requests, max
  horizontal overflow 0, one `<main>`, `data-total` and rendered scenario rows
  match each summary, inline images loaded; search for a no-match token left 0
  visible rows, a scenario name left >=1 and clearing restored all rows
  (row 1 story 3/1/3, row 1 group 4/1/4, row 2 2/1/2, row 3 123/1/123, row 4
  79/3/79, row 5 8/6/8).
- 7 static reports (390x844): 0 scripts, 0 closed details, all rows visible,
  no errors/requests/overflow. 7 baseline reports (1440x900): panel and
  `data-change-filter` present with `all`/`new-failure`/`fixed`/`changed`,
  initial `all`; row 1 `new-failure` showed 1 row; rows 2-5 showed 0 (no new
  failures); reset restored 3/4/2/2/123/79/8 visible rows. German row 1 at
  390x844: `lang="de"`, no overflow/errors. 2 compat shim reports at 390x844:
  rows 3/4, inline images loaded, no errors/requests/overflow.
- Print media emulation on rows 1, 2, 4 at 1440x900: no overflow, topbar and
  toolbar `display: none`. Slowest report: slowest rows `breakInside: auto`
  on screen and `avoid` in print; ordinary triage row `auto` in both.
- 16 full-page screenshots (7 default x 1440x900 and 390x844, plus 2 shim at
  390x844) captured in the temporary evidence root; not committed.

### PDF

Candidate CLI with optional `playwright-core@1.66.1`
(`--pdf <file> --out <report> --pdf-header --pdf-page-numbers --title
"Host PDF"`, default A4): all 7 variants exited 0 with empty stderr, valid
`%PDF-` files, MediaBox `595.91998x842.88` pt and embedded images where the
host has screenshots:

| Variant | Pages | PDF bytes | Images |
| --- | ---: | ---: | ---: |
| 1 story | 5 | 138,195 | 2 |
| 1 group | 6 | 149,264 | 2 |
| 2 legacy | 4 | 130,875 | 1 |
| 2 Messages | 4 | 131,645 | 1 |
| 3 Playwright | 45 | 305,705 | 0 |
| 4 JUnit XML | 63 | 385,282 | 0 |
| 5 Cucumber-JVM | 10 | 165,006 | 0 |

Row 2 legacy with `--pdf-format letter` exited 0, 4 pages, Letter MediaBox
`612x792` pt, 131,988 B. PDF bytes vary with Chromium metadata and are not
byte-pinned; page counts and MediaBoxes matched between `5d5e23b` and
`cc34c3b`.

### Candidate tarball container install smoke

Local Docker Desktop `29.10.2` Linux engine (started for this check, stopped
afterwards), `node scripts/container-smoke.mjs --tarball <final candidate
tarball>` passed with both pinned images (`node v22.24.0`, npm `10.9.9`):

| Image digest | Node | npm | legacy-minimal | messages-all-statuses | junit-basic | Messages `--fail-on failed` |
| --- | --- | --- | --- | --- | --- | --- |
| `node:22-alpine@sha256:83d923b3c7447fd998cbada9d918d67f64efc7375a104f4ce681f0e8cd496400` | v22.24.0 | 10.9.9 | exit 0 | exit 0 | exit 0 | exit 3 |
| `node:22-slim@sha256:c88745c2d38bc82ba20d2bdfdb18423b1d2b8968dbcfc6dbae140044ed14b31e` | v22.24.0 | 10.9.9 | exit 0 | exit 0 | exit 0 | exit 3 |

The smoke is non-PDF, installs no browser engine, uses network only in the
install container, runs verification containers with `--network none` and
removes its named volumes. The same smoke also passed on the `5d5e23b` pack.

## Limitations

- Host suites, Maven and the producer Java/Docker hosts were not re-executed;
  pinned native captures were reused (Maven absent, host Java 25 only). The
  Docker Desktop Linux engine was used for the candidate tarball container
  smoke, not for producer host suites.
- Browser and PDF checks are Chromium-only on Windows; the three-engine fixture
  browser gate is separate.
- Row 3's pinned input has no retried attempts; `Final attempt` labels are
  covered by the fixture e2e gate.
- Fresh installs resolved identical newer patch transitive versions in both
  sandboxes (`markdown-it@15.3.0`, `linkify-it@6.1.3`, `argparse@0.3.5`); the
  repo lockfile pins older patch versions. No new package names; optional
  `playwright-core` absent during the non-PDF matrix.
- The approved producer-payload exception remains for default row 2 (failure
  stack; 2 report path tokens and 1 each in JSON, CI and index) and row 4
  (`system-out`; 28 report path tokens); opt-in `--redact-paths` removes them
  to 0 and display URIs are clean.
- History reports/sidecars and PDF bytes move with run-specific
  ids/timestamps/Chromium metadata; manifests differ from `0.9.2` only in
  `tool.version`.
- Host outputs, screenshots, PDFs and result JSON stay in the temporary
  evidence root; nothing host-generated is committed.
