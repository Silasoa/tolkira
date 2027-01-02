# Implementation evidence — pdf-footer-text (B-022, issue #49)

Date: 2027-01-01. Branch `main`. Host: Windows `win32`/x64, Node
`v26.15.1`, npm `12.2.3`, Vitest `5.1.2`, Playwright `1.66.1`. Starting HEAD
`175d718`; implementation committed in `c212831`
(`feat(pdf): add opt-in literal footer text (B-022)`), lint cleanup in
`0b23efb` (`fix(pdf): satisfy type-aware lint in footer tests (B-022)`).

## Implementation summary (tasks 3.1–3.4)

- `src/pdf.ts`: `PdfOptions.footer?: string` with JSDoc; non-string `footer`
  rejects with `Invalid footer: use a string.` before `loadChromium()`; shared
  internal `bannerText(value)` helper now used by both header title and footer
  (same sanitize/cap/escape and ` onerror=` break rules); `hasFooter` computed
  from non-empty escaped text; `displayHeaderFooter`/templates built per D3
  including the exact page-number-only template, empty `templateSpan('')` and
  full-width flex row for footer + page numbers. Landed `paper` options,
  validation, conflict, width/height mapping and default print objects are
  unchanged. No catalog, client, CSS, report or dependency change.
- `src/cli/{args,options,plan,execute}.ts` and `src/cli.ts`: string
  `pdf-footer`; `CliOptions.pdfFooter`/`CliPlan.pdfFooter` present only when the
  flag is present including `''`; `--pdf-footer requires --pdf` runs before
  reads/writes; `writePdf` guard tests `footer !== undefined` and forwards
  `{ footer }` without a truthy check; help line `--pdf-footer <text>` placed
  after `--pdf-page-numbers` (landed `--pdf-paper` stays immediately after
  `--pdf-format`). `src/cli/capabilities.ts`, `parseMetadata`, `--title` and
  output order are untouched.
- `test/tooling/package-pdf.test.ts`: declaration guard asserts
  `PdfOptions.footer?: string` and landed `PdfOptions.paper?` in
  `dist/pdf.d.ts`, `dist/index.d.ts` re-exports `PdfOptions` by name and
  `renderPdf` and stays at the baseline SHA-256
  `1a222efaa19b32559f98f3431dd4faccaaca251e91d3578c057034e7066c6d0d`.
- Task 3.3: capabilities stayed untouched and schema-1 byte-identical; add-only
  rejection/help assertions live in the Red tests and existing capability pins
  remain equal to `baseline-evidence.md`.

## Test defect fixed during 3.5 (no weakening)

`test/e2e/pdf-footer.spec.ts` `expectNoBrowserChrome` originally applied the
browser-date regex `\b\d{1,2}[./]\d{1,2}[./]\d{2,4}\b` to the whole PDF text;
the German fixture report legitimately contains its own run date
(`02.11.2026`), so the footer-alone case failed on report content, not browser
chrome. Fixed in 3.5 by rendering the same default PDF in that case, asserting
every page adds only the footer text on top of the default page text (stronger
than before), and allowing date matches only when the default report text
contains them. The six other e2e cases and all contract assertions were
unchanged.

Lint/format cleanup `0b23efb` only removed now-unnecessary
`as FooterPdfOptions` casts after `PdfOptions.footer` landed, replaced the
surrogate test helper `charCodeAt` scan with an equivalent code-point loop, and
formatted `test/tooling/package-pdf.test.ts`; no assertion changed.

## Measured build, declarations and parity (tasks 4.2–4.4)

`npm run build` + `npm run parity:update -- "--baseline=pdf-footer-text over
pdf-paper custom paper on 0.10.0 release on 0.9.0 baseline 2b57000"` (via npm)
produced exactly the expected diff:

| Surface | Post-paper baseline | After footer | Delta |
| --- | ---: | ---: | ---: |
| `dist/cli.js` measured / ceiling | 513,982 / 524,261 | **515,108 / 525,410** | +1,126 B (+0.22 %); ceiling floor(+2 %) |
| `dist/index.js` measured / ceiling | 439,792 / 448,587 | **440,388 / 449,195** | +596 B (+0.14 %); ceiling floor(+2 %) |
| `dist/compat/cucumber-html-reporter.js` | 18,761 / 19,136 | unchanged | 0 |
| `dist/compat/cucumber-html-reporter.cjs` | 300 / 306 | unchanged | 0 |

Declarations (manifest `eb7a190d…` → `6c30b2d7d30fb979ac4bea0c531cb459ff29030798d65ba35a99644d48d3d955`):

| File | Bytes | SHA-256 |
| --- | ---: | --- |
| `dist/pdf.d.ts` | 1,253 | `cdbf05628a5030d28d5f64612e6ac20e0baf043e883f58ecabd807e18c7d607b` |
| `dist/cli/args.d.ts` | 2,383 | `a19cd257d960f5afc503226f6cd07ef720111bb4f07d801c330d7e37fd1e5c3f` |
| `dist/cli/options.d.ts` | 1,625 | `7b489ae228bfaaaf34fa358881e6185f332702fa64113dff8cb079aae8bb13a1` |
| `dist/cli/plan.d.ts` | 3,017 | `f1c96788eeca406db64a18ec4a9639abbbfc2a4e4dd8ec4230a541a12faa0093` |

Unchanged public surfaces: `dist/index.d.ts` 1,684 B
`1a222efaa19b32559f98f3431dd4faccaaca251e91d3578c057034e7066c6d0d`,
`dist/compat/cucumber-html-reporter.d.ts`
`cfc766937702a216ea5b566f73b3c5704a804b3ed2ff8f3091220d48bf43c723`,
`dist/compat/cucumber-html-reporter.d.cts`
`eaf9f492d13e945e54972cedb884b6f757ee8a9edeebb70045afd27f4426f4bd`.
Counts remain **83 declarations** (82 `.d.ts` + 1 `.d.cts`), **90 dist
entries**, **106 tarball entries**; no new source/dist/tarball file. Report
hash `eba3e404…`, declaration count/keys and compat bundles are unchanged.

`test/fixtures/build/parity.json` diff limited to the approved baseline label
(contains `0.9.0` and `2b57000`), declaration manifest hash, the four measured
declaration hashes above, and the two measured JS bundle baselines/ceilings.
Pins updated accordingly in `test/tooling/build-parity.test.ts`
(`EXPECTED_MANIFEST_SHA256`, `expectedPreChangeBytes`), and line-neutral in
`test/report/display-uri-hardening-s9.test.ts` (still 2,069 lines; manifest
prefix, cli/index ceilings). `test/tooling/report-surfaces.test.ts` needed no
change and `EXPECTED_PUBLIC_HASHES` stayed at the baseline.

## Measured CLI pins and package surface

| Invocation | Exit | Stream | Bytes | SHA-256 |
| --- | ---: | --- | ---: | --- |
| `--help` | 0 | stdout | **3,922** | `401aa092752f19f19485f86161c9ef15d416399d45d1c5e09dd011ea009f6a33` |
| bare usage (`[]`) | 2 | stderr | **3,922** | `401aa092752f19f19485f86161c9ef15d416399d45d1c5e09dd011ea009f6a33` |
| `--capabilities` | 0 | stdout | **1,464** | `fa405b0483a90f8f23a6e55b3485968c8064d890998b377275e07ca0647f6e28` |
| `--version` | 0 | stdout | **7** | `dc24feb5bd35084d8ae32a4eafbec12352707d4662401fcbcc9bbd696cde77a9` |

Only `--help`/bare usage re-pinned (`test/cli/cli-equivalence.test.ts`);
capabilities/version and capability pins stay at the measured baseline.
`--capabilities --pdf-footer x` and `--capabilities --pdf-footer=` exit 2 with
the capabilities-alone message. `docs/AGENT-INTERFACE.md` capability JSON block
remains byte-equal to `capabilitiesJson()`.

`npm run package:check` passed (build, publint "All good!", arethetypeswrong
node16/bundler green with the existing ignored rules, tarball 106 entries).
`git diff --exit-code package.json package-lock.json THIRD-PARTY-NOTICES.md`
exited 0; no dependency change. No catalog, client, CSS or generated-asset
change; `catalogs.ts` 232 keys × 2 locales, `styles.ts` 46,394 + 1,350 B,
`client-bundle.ts` 17,487 B unchanged. No new source or bare root test file;
`test/report/display-uri-hardening-s9.test.ts` stayed at 2,069 lines and the
allowlist was untouched.

## Focused verification

- Unit/CLI/docs/parity batch: **38 files passed, 702 passed | 1 skipped**
  (`test/pdf` all files, `pdf-footer-cli`, `pdf-paper-cli`, S17/S18 CLI and docs,
  `cli-pdf`, `test/docs` all 20 files, `package-pdf`, `build-parity`,
  `display-uri-hardening-s9`, `report-surfaces`, `render-characterization`,
  `cli-equivalence`, `capabilities`, `cli-attachment-roots`).
- Chromium PDF e2e: `test/e2e/pdf-footer.spec.ts` **9 passed**; combined
  `pdf-footer.spec.ts` + `pdf.spec.ts` + `pdf-paper.spec.ts` **19 passed**
  on Chromium. Hostile markup, non-ASCII, long footer, narrow `30x150`
  MediaBox/12 mm insets, Letter CLI/API parity, empty-off smoke and page-number-
  only cases were exercised against the real engine.
- `npm run typecheck`, `npm run lint`, `npm run format:check`: green.
- `npm run hygiene`: green before each commit.

Tasks `3.1`–`4.4` are ticked; `5.x` remain unticked for the coordinator gate,
host rows and reviews.

## Host validation and CMP parity evidence (task 5.2, 2027-01-01, pre-inset HEAD 435d90c; superseded by the 3d1ee38 re-check below)

Host: Windows 11 Pro `10.0.26300` x64 (`win32`), Node `v26.15.1`, npm `12.2.3`,
Playwright/`playwright-core` `1.66.1`, Chromium `161.0.8219.4`, OpenSpec
`2.5.0`. Built artifact: fresh `npm run build` tree at HEAD
`435d90cb5e83456ac61581732f66fb8cc8af2f9c` (`435d90c`); built
`dist/cli.js` **515,108 B** (SHA-256
`c7549655c9d874ce7e48fdd5cd2c304d024ff4a0840caccc483a2a400f792432`) and
`dist/index.js` **440,388 B** (SHA-256
`fc92ee2d926d843345e6c024f0daf2052159f48d9204d1487816867bb6e04328`). This is
the **built CLI**, not a packed tarball; the full packed host matrix belongs to
release preparation. No production code, tests, scripts or pins were edited.
Evidence root: `%TEMP%\tolkira-0110-pdf-footer-hosts` (temporary; PDFs, reports,
scripts and `results.json` were not committed and the temporary root was
removed after recording these facts).

### Protocol and pinned host inputs

The five required rows were run per the `docs/DROP-IN-VALIDATION.md` protocol in
six input variants (row 1 story JSON, row 2 `out.json` and `out.ndjson`, row 3
Playwright JSON, row 4 Surefire directory, row 5 Cucumber-JSON) on the pinned
0.8.0 host inputs reused from `%TEMP%\tolkira-0.8.0-host-row1` through
`%TEMP%\tolkira-0.8.0-host-row5`. Host suites, Maven and Docker were not
re-invoked (pinned native captures reused on disk; host is Java 25 / no Maven).
Input existence, bytes and SHA-256 were verified before any Tolkira run:

| Variant | Row | Pinned input path | Bytes | Measured SHA-256 |
| --- | ---: | --- | ---: | --- |
| `row1-story` | 1 | `row1\artifacts\reporting_507f1f77bcf86cd799439011_1795375101243.json` | 9,782 | `6bf468020d7d59af5de1889ecb4a2f2149841b18c575c08592cbc59d8e11584c` |
| `row2-out-json` | 2 | `row2\cases\cucumber-js-json\input\out.json` | 3,302 | `6a76cacc6a7119c2ab17832100cd4d9d15dd8ddaa013d24c8e21d0c693cebc66` |
| `row2-out-ndjson` | 2 | `row2\cases\cucumber-js-ndjson\input\out.ndjson` | 9,974 | `765ba5049f56fef25fa3a88e64632a1b32090ed6d9d4c025cf3d729de31e1de6` |
| `row3-playwright` | 3 | `row3\report-check\playwright.json` | 234,816 | `03ecec3b4156befa286560b4b8cb813cf352dbc532317573dd898b500a84de9b` |
| `row4-surefire` | 4 | `row4\host\target\surefire-reports\` | 18 XML = 938,743 (36 files = 945,561) | per-file hashes not pinned; matches pinned `18 TEST-*.xml, 938,743 B` |
| `row5-cucumber` | 5 | `row5\input\cucumber.json` | 14,774 | `186394cc85e5fb2100eee95b7b9af31b80b65e8b761e90d23da09b78c9c03095` |

All six inputs matched the pinned bytes and hash prefixes/full hashes. Host
pins: row 1 [`adessoSE/Seed-Test`](https://github.com/adessoSE/Seed-Test)
branch `AI-integration-prototype` at `ce2cad890bfda23f49cb9b2c47182f49df846f20`;
row 2 official `@cucumber/cucumber@13.3.0` host; row 3
[`debs-obrien/playwright-movies-app`](https://github.com/debs-obrien/playwright-movies-app)
at `5d2cdf08e12a454132b6c86b3f72718d257ca460`; row 4
[`spring-projects/spring-petclinic`](https://github.com/spring-projects/spring-petclinic)
at `500158f732419217507c7656904b8e6aa1bcc0d6`; row 5
[`cucumber/cucumber-jvm-examples`](https://github.com/cucumber/cucumber-jvm-examples)
at `f71480fba12239cc10c8d1a87fab69cfcf31686c` (`calculator-java-junit-jupiter`).

### Commands per variant

Every variant ran the built `dist/cli.js` with `--title "Host <PDF>"` (matching
the landed paper host rows and exercising escaping); the footer literal was
`Confidential Host <PDF>`, header title `Host <PDF>`, page numbers enabled where
stated:

1. report/summary baseline: `--out report.html --json --title "Host <PDF>"`;
2. default PDF: `--out report-default.html --pdf default.pdf --json --title
   "Host <PDF>"`;
3. footer alone A4: `--out report-footer.html --pdf footer-alone-a4.pdf --json
   --title "Host <PDF>" --pdf-footer "Confidential Host <PDF>"`;
4. composed A4: `--out report-composed.html --pdf composed-a4.pdf --json --title
   "Host <PDF>" --pdf-footer "Confidential Host <PDF>" --pdf-header
   --pdf-page-numbers`;
5. composed Letter: `--pdf composed-letter.pdf --pdf-format letter --title
   "Host <PDF>" --pdf-footer "Confidential Host <PDF>" --pdf-header
   --pdf-page-numbers`;
6. German baseline/composed A4: `--pdf german-default.pdf --locale de --title
   "Host <PDF>"`, then `--pdf german-a4.pdf --locale de --title "Host <PDF>"
   --pdf-footer "Confidential Host <PDF>" --pdf-header --pdf-page-numbers`;
7. narrow custom paper: `--out report-narrow.html --pdf narrow-30x150.pdf
   --json --title "Host <PDF>" --pdf-paper 30x150 --pdf-footer "Confidential
   Host <PDF>" --pdf-header --pdf-page-numbers`;
8. custom paper at the landed validated size: `--out report-100x150.html --pdf
   custom-100x150.pdf --json --title "Host <PDF>" --pdf-paper 100x150
   --pdf-footer "Confidential Host <PDF>" --pdf-header --pdf-page-numbers`.

Row 1 additionally ran long/wide footer inspection on A4, Letter and `30x150`:
`--pdf long-{a4,letter,narrow}.pdf --title "Host <PDF>" --pdf-footer <LONG>
--pdf-page-numbers` (plus `--pdf-format letter` or `--pdf-paper 30x150`) and
the same six runs for `<WIDE>`. `<LONG>` is the 188-code-point realistic build
banner (`Confidential nightly build for the checkout acceptance suite - branch
feature/pdf-footer-text - environment staging - do not distribute externally -
generated for PDF delivery verification`); `<WIDE>` is the 113-code-point
mixed-script banner (`机密 – 内部使用 – 构建 2027-01-01 – 分支
feature/pdf-footer-text – 环境 staging – Vertraulich – Überprüfung – 请勿外传
– PDF 交付验证`). Both are under the 200-code-point cap and were rendered
unchanged (no ellipsis). A paper-only probe `--pdf paper30-default.pdf
--pdf-paper 30x150 --title "Host <PDF>"` (no footer/header/page numbers) on
row 1 measured 50 pages, 0 images and the same missing `Locked account` marker,
confirming the narrow-paper clipping behavior is pre-existing.

### Per-variant results and measured values

All CLI runs exited 0 with empty stderr. All six variants passed (`PDF FOOTER
<slug> OK`, 0 failures each; expected files only, no `.tmp` or leftover files:
row 1 20 files including six inspection PDFs, rows 2–5 14 files each). Report
HTML bytes/hashes equal the landed `pdf-paper-size` host-row baseline for the
same `Host <PDF>` title and are identical across report-only, default PDF,
footer-alone, composed A4, narrow and 100x150 runs; `--json` summaries are
identical across those runs and equal the pinned 0.10.0 candidate/paper
baseline:

| Variant | Row | Report HTML | JSON summary | A4 default / footer / composed pages·images | Letter pages·images | German pages·images | 100x150 pages·images | 30x150 pages·images | Result |
| --- | ---: | --- | --- | --- | --- | --- | --- | --- | --- |
| `row1-story` | 1 | 100,218 B / `5c646464819fdbc8c6b1cf1aadfcdb7ebc780c51962f3197b3282965746b9ea3` | 3,497 B / `114398c08b7d4c08b44d2e1ad646d67962aa44680823dfa70a1a040015dc542c` | 5·2 / 5·2 / 5·2 | 5·2 | 5·2 | 12·2 | 50·0 (clipped) | **PASS** |
| `row2-out-json` | 2 | 82,041 B / `c0aec98983be648a0e60b88872fba85b210783b87a832bae06b594104bbdd3fb` | 2,191 B / `d0dc05eab64977110303130cc2db370650ad25d0c878f785b6906b93d28ea306` | 4·1 / 4·1 / 4·1 | 4·1 | 4·1 | 10·1 | 40·1 | **PASS** |
| `row2-out-ndjson` | 2 | 82,317 B / `0f6229f34244b37997289d4d1dd26ba75ece4a51ea34938a0557398394d99d8a` | 2,191 B / `d0dc05eab64977110303130cc2db370650ad25d0c878f785b6906b93d28ea306` | 4·1 / 4·1 / 4·1 | 4·1 | 4·1 | 10·1 | 43·1 (marker clipped) | **PASS** |
| `row3-playwright` | 3 | 292,553 B / `c24e818c100b40c13d62b5662e47eb60e9c64a3cd0141758f4ef496c1c570e8e` | 73,582 B / `ffcf5697e8b6fd8b86f09ecd18ee1bee22a8a0c0b6f9299f0c4bfb292e419623` | 45·0 / 45·0 / 45·0 | 48·0 | 45·0 | 141·0 | 330·0 (marker clipped) | **PASS** |
| `row4-surefire` | 4 | 287,654 B / `100bc0b629e848693e957fabad341867e0bf38a662b7afcfd9ce4fc31f13eee7` | 44,080 B / `77559d167e158acc11d26b5575c346502935d79971f1a2c53fa19d9290ddfb2b` | 63·0 / 63·0 / 63·0 | 66·0 | 63·0 | 233·0 | 1,685·0 | **PASS** |
| `row5-cucumber` | 5 | 104,768 B / `9dd4494e83c6e07a8916fe1ce260dc2d30820a26691f6a252d6f6b7d83482d97` | 11,166 B / `808c41c04c084a52d22acfc7f2dbb335fbf803783359e942fa61668ecdbce212` | 10·0 / 10·0 / 10·0 | 10·0 | 10·0 | 24·0 | 99·0 (marker clipped) | **PASS** |

PDF sizes for the new footer runs (bytes): default/composed A4 row 1
124,538/142,655, row 2 JSON 117,264/134,909, row 2 NDJSON 118,027/135,681, row
3 286,131/311,374, row 4 363,256/391,712, row 5 148,942/169,687; footer-alone A4
row 1 140,344, row 2 JSON 132,990, row 2 NDJSON 133,753, row 3 305,438, row 4
384,928, row 5 165,252; composed Letter row 1 143,340, row 2 JSON 134,879, row 2
NDJSON 135,576, row 3 315,891, row 4 394,634, row 5 169,606; German composed A4
row 1 149,055, row 2 JSON 139,684, row 2 NDJSON 141,024, row 3 314,793, row 4
393,748, row 5 172,853; 100x150 row 1 154,437, row 2 JSON 146,259, row 2 NDJSON
145,792, row 3 443,916, row 4 600,227, row 5 189,979; 30x150 row 1 176,615, row
2 JSON 157,334, row 2 NDJSON 161,822, row 3 614,429, row 4 1,929,137, row 5
257,042. Chromium PDF SHA-256 values differ per run and are not byte-pins; shape
(page count, MediaBox, insets, images, text) is compared.

### MediaBox, insets, text and screenshot findings

- **MediaBox** (all 54 PDFs): A4 `595.91998 × 842.88 pt`; Letter `612 × 792 pt`;
  custom `100x150` `283.91998 × 426 pt` (nominal `283.46 × 425.20`, within ±2
  pt); custom `30x150` `85.919998 × 426 pt` (nominal `85.04 × 425.20`, within
  ±2 pt). Every PDF had the `%PDF-` header.
- **12 mm insets**: nominal 12 mm = 34.0157 pt; measured left/bottom
  `33.7500 pt` and right/top `34.18–34.29 pt` on every PDF, all within ±2 pt of
  nominal (no paper/footer inset regression).
- **Footer alone A4** (exact per-page delta against the default PDF): each page
  compact text equals default page compact text + compact
  `Confidential Host <PDF>` exactly once; no page-number template is added and
  no header/URL/date/path/browser-chrome text is added.
- **Composed A4** (exact per-page delta against the default PDF): each page
  compact text equals default page compact text + compact `Host <PDF>` (header)
  + compact `Confidential Host <PDF>` (footer, once) + `${page}/${pages}`
  exactly, proving the literal escaped `Host <PDF>` footer and unbroken `N/M`
  page numbers appear on every page with no double-escaped `&lt;`/`&gt;`, no
  auto-added URL/date/path and no browser `Page N of M`. Page counts and
  screenshot counts are unchanged from default on every variant (row 1 5 pages /
  2 images, row 2 both 4/1, row 3 45/0, row 4 63/0, row 5 10/0).
- **Composed Letter**: MediaBox `612 × 792 pt`, expected Letter page counts
  (row 1 5, row 2 both 4, row 3 48, row 4 66, row 5 10), baseline image counts
  (2/1/1/0/0/0), and footer text once, escaped header `Host <PDF>` and `N/M`
  on every page; no added URL/date/path/browser-chrome tokens.
- **German locale A4**: German default and composed PDFs preserve
  `Laufdetails`; composed per-page text equals German default page compact text
  + header + literal English footer + `N/M` on every page (footer text is
  locale-independent), with baseline page/image counts. The German default has
  localized date tokens in report content; composed chrome counts equal the
  German default (no added date). Row 2 Messages German content has 3 localized
  date matches vs 0 in the English default; both German default and composed
  match, so this is report content, not footer chrome.
- **Custom `100x150` composed**: MediaBox `283.91998 × 426 pt`, 12 mm insets,
  footer text once + escaped header + `N/M` on every page on all variants,
  baseline screenshots preserved (row 1 2, row 2 both 1, rows 3–5 0) and all
  report markers present; pages 12/10/10/141/233/24.
- **Narrow `30x150` composed**: MediaBox `85.919998 × 426 pt`, 12 mm insets,
  footer text once + escaped header + `N/M` extracted on every page of every
  variant (50/40/43/330/1685/99 pages), no leaks. Report-content clipping at
  the 30 mm width / 6 mm content box is the pre-existing landed narrow-paper
  limit: row 1 loses both screenshots (2 -> 0) and the `Locked account` marker;
  row 2 NDJSON loses `Failing scenario with a screenshot`; row 3 loses `Manage
  List Pages Require Authentication`; row 5 loses `Addition`; row 4 keeps all
  markers. The paper-only `30x150` row 1 probe without any footer reproduced
  the same 50 pages / 0 images / missing `Locked account`, confirming this is
  not footer behavior. No screenshots or markers are lost on A4, Letter, German
  or 100x150 runs.
- **Long/wide footer inspection (row 1)**: `<LONG>` (188 code points) and
  `<WIDE>` (113 code points, CJK/wide glyphs) on A4, Letter and `30x150`:
  text-layer extraction found the complete escaped footer exactly once and
  `N/M` page numbers on every page (A4/Letter 5/5 pages, images 2; `30x150`
  50/50 pages, images 0 due to pre-existing narrow clipping), with no leaks or
  added chrome; A4/Letter byte sizes: long 148,106/148,808 B, wide
  164,400/165,087 B; narrow 191,174/208,198 B. This is a text-layer inspection,
  not an overlap-free or full-visibility claim: long/wide text may wrap or clip
  inside Chromium's fixed footer height and the `30x150` 6 mm content box is the
  documented accepted limit.
- **No leak/chrome tokens** in any PDF: `about:blank`, `chrome://`, browser
  `Page N of M`, evidence-root name/path, output file name and output directory
  were absent; URL/`file://`/date counts were never above the matching default
  baseline (English or German); no `.tmp` or unexpected files remained.
- **Default report/JSON bytes unchanged**: report HTML bytes/hashes match the
  landed `pdf-paper-size` host-row baseline and are identical with/without
  `--pdf`, `--pdf-footer`, header/page numbers, `--pdf-paper` and `--format`;
  summary JSON bytes/hashes match the pinned candidate/paper baseline
  (`114398C0…` row 1, `D0DC05EA…` row 2 both, `FFCF5697…` row 3, `77559D16…`
  row 4, `808C41C0…` row 5) and are identical across all `--json` runs.

### CMP parity comparison (user-facing PDF footer text)

Per `docs/agents/review.md` CMP, compare official Cucumber HTML formatter first,
then MCHR, Allure and Playwright (plus legacy reporter reference). Reference
tools checked locally (no dependency added, no network): official
`@cucumber/html-formatter@24.4.0` (`%TEMP%\cmp-official`, rendered
`official.html` 2,037,279 B + `main.css` 13,931 B);
`multiple-cucumber-html-reporter@4.6.0` (`%TEMP%\cmp-mchr`, 94 `dist` files and
rendered report 19 files); `allure@3.22.1` (`%TEMP%\cmp-allure`, 142 report files
and `allure-report/index.html` 9,662 B); local `playwright-core@1.66.1` types
(`node_modules/playwright-core/types/types.d.ts:4133-4168`); research notes
`docs/research/cucumber-html-parity.md`, `docs/research/pdf-engine-options.md`,
`research-internal/report-tools.md`.

| Peer | Local version / concrete check | PDF footer/print surface and path-leak posture | Tolkira comparison; gaps / what not to copy |
| --- | --- | --- | --- |
| Official `@cucumber/html-formatter` | `24.4.0` in `%TEMP%\cmp-official`; `official.html` and `main.css` had no `@page`, no `@media print`, no `print()`/`window.print`, no `headerTemplate`/`footerTemplate`/`pageNumber`/`totalPages`, no `.pdf(`; CSS only `prefers-color-scheme` media; messages embedded in `window.CUCUMBER_MESSAGES` | HTML report only; no built-in PDF export, no PDF/print footer option and no print stylesheet. Browser printing is user-controlled, so browser headers/footers can expose URL/date/title. No PDF footer to transport paths. | Not a parity gap: Tolkira adds local opt-in PDF footer text; host PDFs contain only fixed `pageNumber`/`totalPages` spans and escaped literal text. Do not copy the ~2 MB React/message payload, external attachment URLs or client-side search index. |
| MCHR (`multiple-cucumber-html-reporter`) | `4.6.0` in `%TEMP%\cmp-mchr`; README and 94 `dist` files (19 rendered report files) had no `@page`, `@media print`, `window.print`, `footerTemplate` or PDF export; `pageNumber`/`totalPages` only in client-side dashboard table pagination, `fa-file-pdf` only a Font Awesome icon | Folder/dashboard HTML (legacy JSON + Messages), metadata, optional email; no built-in PDF export, no PDF/print footer option and no print stylesheet. MCHR `pageFooter` is an HTML report-page option only (HTML/Tailwind), not a PDF footer — see `docs/COMPATIBILITY.md`. Browser print headers/footers remain user-controlled. | Not a parity gap. Do not copy folder/dashboard delivery, CDN/Bootstrap/custom script options, `externalizeMedia` split assets or browser auto-open (one-file/offline/CSP contract). |
| Allure | `3.22.1` in `%TEMP%\cmp-allure`; CLI commands include `csv`, `awesome`, `classic`, `dashboard`, `generate`, `history`, no `pdf` command; generated report 142 files / `index.html` 9,662 B had no `pdf`, `@page` or `@media print` | Static report site/folder; CSV export; no built-in PDF export, no PDF/print footer option and no print stylesheet. Browser print headers/footers remain user-controlled. | Not a parity gap. Do not copy folder/server defaults, plugin marketplace, history/retries infrastructure or analytics defaults. |
| Playwright `page.pdf` | `playwright-core@1.66.1` local types lines 4133–4168: `displayHeaderFooter` defaults `false`; `headerTemplate`/`footerTemplate` accept arbitrary HTML with Chromium-injected classes `date`, `title`, `url`, `pageNumber`, `totalPages`; scripts not evaluated/page styles not visible; `format` defaults `Letter` | Only peer with built-in footer templates; `url`/`date`/`title` classes are exactly the URL/date/title/path-leak surface Tolkira avoids. Tolkira never uses those classes and exposes no arbitrary template option. | Deliberate narrower surface, not an overclaim: Tolkira provides fixed `pageNumber`/`totalPages` spans, sanitized/escaped literal footer, default A4, no URL/date/title auto-fill or arbitrary HTML template. Do not copy Playwright's arbitrary templates with `url`/`date`/`title`, default Letter or format precedence; landscape/margin/tagged remain documented non-goals/backlog (tagged PDF is B-027). |
| Legacy `cucumber-html-reporter` | `7.2.0` reference from `docs/research/cucumber-html-parity.md` and prior 0.8.0 host records | Legacy JSON HTML with CDN Bootstrap/jQuery/3D charts; no built-in PDF export, no PDF/print footer option and no print stylesheet; host Seed-Test uses jsPDF separately. | No parity gap; do not copy CDN assets, themes/charts, `launchReport` or LambdaTest rerun metadata. |

**CMP findings:** no new parity gap or regression; no peer has built-in PDF
footer text except Playwright's arbitrary Chromium template surface, which
Tolkira intentionally narrows to a fixed safe contract (literal escaped text,
only `pageNumber`/`totalPages` spans, default A4, browser chrome off by default,
no URL/date/title/path classes). Path-leak posture is stronger than browser
print/browser-footer defaults and avoids Playwright's `url`/`date`/`title`
placeholders. Differences are documented product boundaries/non-goals; no
GitHub issue or `docs/BACKLOG.md` follow-up was filed. Coordinator can treat
this as input to the 5.3 CMP reviewer; no overclaims found in the shipped footer
docs (they describe the flex template guarantee and long/narrow wrapping/clipping
as accepted limits, not universal visibility).

### Limitations

- Built `dist/cli.js`/`dist/index.js` at HEAD `435d90c`, not a packed tarball;
  full packed five-row matrix belongs to release preparation.
- Host suites, Maven and Docker were not re-invoked; pinned native 0.8.0 host
  artifacts were reused and hash-verified on disk.
- Browser/PDF checks are Chromium `161.0.8219.4` on Windows; host inputs are
  English plus the German-locale variant (German/English fixture parity is
  covered by e2e/unit tests).
- Narrow `30x150` clipping of report content/screenshots (6 mm content box) is
  the pre-existing landed `pdf-paper-size` accepted limit and not caused by
  footer text; screenshot preservation is verified on A4, Letter, German and
  `100x150` custom runs.
- Long/wide footer inspection is text-layer extraction plus MediaBox/insets/
  images/page counts; it is not a pixel screenshot or overlap-free claim.
- Chromium PDF SHA-256 values are not byte-deterministic across launches; shape
  and text are compared, not raw PDF hashes.
- No generated PDFs, reports, scripts or `results.json` were committed; the
  temporary evidence root was removed after recording.

Documentation checks: `npm run hygiene`, `git diff --check` green; all six rows
PASS; task `5.2` ticked in `tasks.md`; tasks `5.1`, `5.3` and `5.4` remain
unticked. Local commit only; no push, tag, stage, archive or GitHub issue.

## Blind-review fixer round (2027-01-01, B-022, issue #49)

Fixer (not the implementer of record) addressed the blind SCR/CR/DAR/STR/UXR/CMP
findings in local commit `6ac43fa` (code/tests/pins) and the docs/evidence
commit that follows; no test, skip or pin was weakened, removed or loosened.

- **UXR footer-row geometry:** the combined footer+pageNumbers flex row in
  `src/pdf.ts` is now inset by the 12 mm print margins
  (`width:100%;box-sizing:border-box;padding:0 12mm`); the `margin:0 12mm`
  alternative was rejected because Chromium collapses `width:auto` there and
  left-aligns page numbers next to the text instead of at the right inset.
  Atom-level template expectations and an explicit inset assertion guard it in
  `test/pdf/pdf-footer.test.ts`; docs/spec/design wording now gives the
  conservative limit (footer templates render at paper width; very long/wide
  text may wrap and extend upward into page content; narrow paper may clip or
  overflow footer text; unbroken page numbers clip/overflow rather than wrap)
  and the `docs/CHANGELOG.md` `[Unreleased]` wording says "existing" instead of
  "landed".
- **Measured Chromium geometry (installed Chromium `161.0.8219.4`,
  Playwright/`playwright-core` `1.66.1`, built `dist/index.js` `renderPdf` with
  footer `Confidential` and page numbers, `pdftotext -bbox`):**
  - A4 (width 595.92 pt, 12 mm = 34.0157 pt): footer text starts at xMin
    **34.0078 pt** (delta -0.008 pt) and page number ends at xMax
    **561.993 pt** vs right content edge 561.904 pt (delta +0.089 pt); before
    the fix the row started at **0 pt** and page numbers ended at **596.001 pt**
    (paper edge). Both text and page numbers now sit on the 12 mm insets.
  - `30x150` (width 85.92 pt, 6 mm content box): footer text starts at xMin
    **34.0078 pt** and `1 / 2` page numbers end at xMax **51.993 pt** vs right
    content edge 51.904 pt (delta +0.089 pt); before the fix they started at
    **0 pt** and ended at **86.001 pt**. With 2-digit numbers (`11 / 12`,
    `12 / 12`) the unbroken page-number span ends at xMax **58.365 pt**, 6.46 pt
    past the 6 mm content edge but still 27.6 pt inside the paper edge, and
    footer text wraps one character per line upward into page content: this is
    the documented accepted narrow-paper limit, not an overlap-free claim.
- **CMP docs honesty:** public docs (`SECURITY.md`, `docs/PDF.md`,
  `docs/LIMITATIONS.md`, `DESIGN.md`, `docs/ARCHITECTURE.md`,
  `docs/AGENT-INTERFACE.md`, `docs/BACKLOG.md`) now say Tolkira never
  auto-adds a URL/date/local path/report title (Tolkira's own chrome adds only
  fixed `pageNumber`/`totalPages` spans when enabled; browser chrome stays off)
  and explicitly caveat that caller-supplied header/footer text is literal
  after sanitization/escaping — including any path/URL/date/secret in it — and
  is not path-redacted; footer text should stay short. The spec delta
  `pdf-export/spec.md` uses the same auto-added wording consistently.
  `docs/COMPATIBILITY.md` clarifies that MCHR `pageFooter` customises the HTML
  report page, not PDF pages, and Tolkira `--pdf-footer` is PDF-only literal
  text. `docs/DROP-IN-VALIDATION.md` keeps the PASS host rows measured at
  `435d90c` (pre-inset) and records that the inset fix is covered by Chromium
  e2e and this evidence.
- **DAR staleness:** `docs/ARCHITECTURE.md` `src/cli` synopsis includes
  `[--pdf-footer <text>]`, the CLI contract paragraph documents the footer
  option/presence check/exit 2/parse errors/empty-off/plan field/forwarding and
  `--capabilities` byte-identity, and the test map lists
  `pdf-footer.test.ts`, `pdf-footer-cli.test.ts` and
  `test/e2e/pdf-footer.spec.ts` with landed paper/S17/S18 tests. `test/docs/pdf-footer-docs.test.ts` now asserts the
  `src/cli` section, the `## Testing` map and the DROP-IN footer host row
  directly. `openspec/changes/pdf-footer-text/tasks.md` preamble and
  `proposal.md`/`design.md` status reflect issue #49 and completed tasks 1–4
  (task 5.2 PASS `a91dd95`; superseded by the inset re-check below); `5.1`,
  `5.3` and `5.4` remained coordinator scope at that point, with 5.1 and the
  inset host re-check recorded in the later sections below.
  `docs/BACKLOG.md:1239` drops the stale B-022 parenthetical and points to
  `docs/PDF.md`.
- **Test coverage (STR/SCR/CR):** `test/e2e/pdf-footer.spec.ts` parity now
  exercises Letter and custom `100x150` with `--pdf-header --pdf-page-numbers
  --pdf-footer` plus title end-to-end (CLI vs API header/footer/page-number
  text, MediaBox and image parity); the 30x150 test name was narrowed to its
  actual geometry/inset scope; the `FooterPdfOptions` redundant type alias was
  removed; `test/docs/pdf-footer-docs.test.ts` reads
  `docs/DROP-IN-VALIDATION.md`.
- **New measured pins after rebuild:** `dist/cli.js` **515,145 B** (ceiling
  525,447, floor(+2%); +37 B over 515,108), `dist/index.js` **440,425 B**
  (ceiling 449,233; +37 B over 440,388), compat bundles unchanged
  (18,761/300 B). Declaration hashes, manifest `6c30b2d7…`, counts
  (83/90/106), report hash, `dist/index.d.ts`/compat declarations, capabilities
  (1,464 B / `fa405b04…`), version (7 B / `dc24feb5…`) and `--help`/bare usage
  (3,922 B / `401aa092…`) are unchanged. `test/fixtures/build/parity.json` diff
  is only the two bundle baselines/ceilings (baseline label unchanged);
  `test/tooling/build-parity.test.ts` and line-neutral
  `test/report/display-uri-hardening-s9.test.ts` (still 2,069 lines) were
  re-pinned; `test/tooling/report-surfaces.test.ts` needed no change.
- **Verification run in this round:** focused unit/CLI/docs/parity batch
  **36 files passed, 674 passed | 1 skipped**; Chromium e2e
  `pdf-footer.spec.ts` + `pdf.spec.ts` + `pdf-paper.spec.ts` **19 passed**
  (pdf-footer 9/9); `npm run typecheck`, `npm run lint`, `npm run format:check`,
  `npm run build` and `npm run hygiene` green. The full `npm run check` /
  `npm run test:e2e` gate and host-row re-run after the inset change were
  subsequently completed and recorded in the task 5.1 full-gate and task 5.2
  inset re-check sections below. Local commits only; no push, tag, stage,
  archive, issue close or publish.

## Host validation re-check on inset build (task 5.2, 2027-01-01, HEAD 3d1ee38)

Date: 2027-01-01. Branch `main`, HEAD
`3d1ee38c57d533a9e810e697627004346ac1654e` (`3d1ee38`, clean tree). This
re-records the required DROP-IN rows 1–5 PDF checks on the current built
`dist/cli.js` after fixer commits `6ac43fa` + `3d1ee38` added
`width:100%;box-sizing:border-box;padding:0 12mm` to the combined
footer+pageNumbers flex row and re-pinned bundles. It supersedes the pre-inset
`435d90c` host-section measurements above (which remain historical; commit
`a91dd95` keeps that prior record) and resolves the fixer-round note that host
rows had not been re-run after the inset change. Built artifact at this HEAD:
`dist/cli.js` **515,145 B** (SHA-256
`da793351c9b1a5aaa7713185159fdbedc58e5350f25cf390175f4dc69db2c09d`), ceiling
525,447 B; `dist/index.js` **440,425 B** (SHA-256
`57cd06016745fb49be4c8a57f2283ec7a1b73d8f45c35b1cf0f1ad0d481814cd`), ceiling
449,233 B. Built CLI, not a packed tarball; no production code, tests, scripts
or pins were edited in this re-check. Host: Windows 11 Pro `10.0.26300` x64
(`win32`), Node `v26.15.1`, npm `12.2.3`, Playwright/`playwright-core`
`1.66.1`, Chromium `161.0.8219.4`, OpenSpec `2.5.0`. Evidence root:
`%TEMP%\tolkira-0110-pdf-footer-insets-hosts` (temporary; PDFs, reports,
scripts and `results.json` were not committed and the temporary root was
removed after recording).

### Protocol, pinned inputs and commands

The same pinned 0.8.0 host artifacts were reused from
`%TEMP%\tolkira-0.8.0-host-row1` through `%TEMP%\tolkira-0.8.0-host-row5` and
verified by bytes/SHA-256 before any run; host suites, Maven and Docker were
not re-invoked (pinned native captures reused; host is Java 25 / no Maven). Six
input variants: row 1 Seed-Test story JSON 9,782 B
(`6bf468020d7d59af5de1889ecb4a2f2149841b18c575c08592cbc59d8e11584c`); row 2
official `@cucumber/cucumber@13.3.0` `out.json` 3,302 B
(`6a76cacc6a7119c2ab17832100cd4d9d15dd8ddaa013d24c8e21d0c693cebc66`) and
`out.ndjson` 9,974 B
(`765ba5049f56fef25fa3a88e64632a1b32090ed6d9d4c025cf3d729de31e1de6`); row 3
Playwright movies-app `5d2cdf08e12a454132b6c86b3f72718d257ca460`
`playwright.json` 234,816 B
(`03ecec3b4156befa286560b4b8cb813cf352dbc532317573dd898b500a84de9b`); row 4
Spring PetClinic `500158f732419217507c7656904b8e6aa1bcc0d6` 18 Surefire XMLs /
938,743 B (36 files / 945,561 B); row 5 Cucumber-JVM examples
`f71480fba12239cc10c8d1a87fab69cfcf31686c` (`calculator-java-junit-jupiter`)
`cucumber.json` 14,774 B
(`186394cc85e5fb2100eee95b7b9af31b80b65e8b761e90d23da09b78c9c03095`). Row 1/3
pins are `adessoSE/Seed-Test` `ce2cad890bfda23f49cb9b2c47182f49df846f20` and
Playwright movies-app as above.

Every variant ran the built `dist/cli.js` with `--title "Host <PDF>"` and
footer literal `Confidential Host <PDF>`: report/`--json` baseline
(`--out report.html --json`); default A4 (`--out report-default.html --pdf
default.pdf --json`); footer alone (`--out report-footer.html --pdf
footer-alone-a4.pdf --json --pdf-footer "Confidential Host <PDF>"`); composed
A4 and Letter (`--out report-composed.html --pdf composed-a4.pdf --json` and
`--pdf composed-letter.pdf --pdf-format letter`, both with `--pdf-footer
"Confidential Host <PDF>" --pdf-header --pdf-page-numbers`); German default
and composed A4 (`--pdf german-default.pdf --locale de` and `--pdf
german-a4.pdf --locale de` with footer/header/page numbers); narrow custom
paper (`--out report-narrow.html --pdf narrow-30x150.pdf --json --pdf-paper
30x150` with footer/header/page numbers); and validated custom paper (`--out
report-100x150.html --pdf custom-100x150.pdf --json --pdf-paper 100x150` with
footer/header/page numbers). Row 1 also ran the six long/wide inspection PDFs
on A4, Letter and `30x150` with `--pdf-page-numbers` (188-code-point `<LONG>`
and 113-code-point mixed-script `<WIDE>` banners from the prior section, both
under the cap and unchanged).

### Per-row PASS, unchanged defaults and measured values

All CLI runs exited 0 with empty stderr; all six variants passed (`PDF FOOTER
INSET <slug> OK`, 0 failures; expected files only, no `.tmp`/leftover files:
row 1 20 files including six inspection PDFs, rows 2–5 variants 14 files each).
Report HTML bytes/hashes were identical across report-only, default PDF,
footer-alone, composed A4, narrow and 100x150 runs and matched the
landed `pdf-paper-size` host baseline and prior `435d90c` values; `--json`
summaries were identical across runs and matched the pinned baseline:

| Variant | Row | Report HTML | JSON summary | A4 / Letter / German / 100x150 / 30x150 pages·images | A4 combined L/R insets | Letter combined L/R insets | 30x150 combined L/R insets | Result |
| --- | ---: | --- | --- | --- | --- | --- | --- | --- |
| `row1-story` | 1 | 100,218 B / `5c646464819fdbc8c6b1cf1aadfcdb7ebc780c51962f3197b3282965746b9ea3` | 3,497 B / `114398c08b7d4c08b44d2e1ad646d67962aa44680823dfa70a1a040015dc542c` | 5·2 / 5·2 / 5·2 / 12·2 / 50·0 | 11.997 / 11.969 mm | 11.997 / 11.998 mm | 11.997 / 9.721–10.899 mm | **PASS** |
| `row2-out-json` | 2 | 82,041 B / `c0aec98983be648a0e60b88872fba85b210783b87a832bae06b594104bbdd3fb` | 2,191 B / `d0dc05eab64977110303130cc2db370650ad25d0c878f785b6906b93d28ea306` | 4·1 / 4·1 / 4·1 / 10·1 / 40·1 | 11.997 / 11.969 mm | 11.997 / 11.998 mm | 11.997 / 9.721–10.899 mm | **PASS** |
| `row2-out-ndjson` | 2 | 82,317 B / `0f6229f34244b37997289d4d1dd26ba75ece4a51ea34938a0557398394d99d8a` | 2,191 B / `d0dc05eab64977110303130cc2db370650ad25d0c878f785b6906b93d28ea306` | 4·1 / 4·1 / 4·1 / 10·1 / 43·1 | 11.997 / 11.969 mm | 11.997 / 11.998 mm | 11.997 / 9.721–10.899 mm | **PASS** |
| `row3-playwright` | 3 | 292,553 B / `c24e818c100b40c13d62b5662e47eb60e9c64a3cd0141758f4ef496c1c570e8e` | 73,582 B / `ffcf5697e8b6fd8b86f09ecd18ee1bee22a8a0c0b6f9299f0c4bfb292e419623` | 45·0 / 48·0 / 45·0 / 141·0 / 330·0 | 11.997 / 11.970 mm | 11.997 / 11.999 mm | 11.997 / 7.365–9.722 mm | **PASS** |
| `row4-surefire` | 4 | 287,654 B / `100bc0b629e848693e957fabad341867e0bf38a662b7afcfd9ce4fc31f13eee7` | 44,080 B / `77559d167e158acc11d26b5575c346502935d79971f1a2c53fa19d9290ddfb2b` | 63·0 / 66·0 / 63·0 / 233·0 / 1,685·0 | 11.997 / 11.970 mm | 11.997 / 11.999 mm | 11.997 / 5.014–8.545 mm | **PASS** |
| `row5-cucumber` | 5 | 104,768 B / `9dd4494e83c6e07a8916fe1ce260dc2d30820a26691f6a252d6f6b7d83482d97` | 11,166 B / `808c41c04c084a52d22acfc7f2dbb335fbf803783359e942fa61668ecdbce212` | 10·0 / 10·0 / 10·0 / 24·0 / 99·0 | 11.997 / 11.970 mm | 11.997 / 11.999 mm | 11.997 / 9.721–10.899 mm | **PASS** |

Current PDF byte sizes (default/footer-alone/composed A4): row 1
124,538/140,344/142,661; row 2 JSON 117,264/132,990/134,913; row 2 NDJSON
118,027/133,753/135,682; row 3 286,131/305,438/311,386; row 4
363,256/384,928/391,808; row 5 148,942/165,252/169,720. Composed Letter:
143,360 / 134,892 / 135,587 / 315,967 / 394,760 / 169,612. German default and
composed A4: 130,934 & 149,051; 122,025 & 139,678; 123,367 & 141,023; 289,523 &
314,786; 365,320 & 393,830; 152,117 & 172,873. Custom `100x150`: 154,455 /
146,275 / 145,811 / 444,432 / 601,228 / 189,991. Narrow `30x150`: 180,680 /
160,643 / 165,375 / 642,545 / 2,072,364 / 265,162. Default and footer-alone PDF
sizes/shape are unchanged from the pre-inset run; composed sizes move only by
template/stream layout, and Chromium PDF SHA-256 values are not byte-pins.

### Geometry, text, MediaBox and leak findings

- **MediaBox** (all 54 PDFs): A4 `595.91998×842.88 pt`; Letter `612×792 pt`;
  `100x150` `283.91998×426 pt`; `30x150` `85.919998×426 pt`. Report content clip
  insets remain 12 mm: left/bottom `33.75 pt`, right/top `34.18–34.29 pt` vs
  nominal `34.0157 pt`, all within ±2 pt on every PDF.
- **Combined footer-row geometry (current code, measured per page from the PDF
  content stream text matrices and font advance widths):** on **A4, Letter,
  German and `100x150`** the escaped footer text starts **11.997 mm** from the
  left paper edge on every page (all 131 A4, 137 Letter, 131 German and 430
  `100x150` pages), and the unbroken page-number spans end **11.969–11.999 mm**
  from the right paper edge (A4/German 11.969–11.970, Letter 11.998–11.999,
  `100x150` 11.970–11.971) — inside the 12 mm print margins within ~0.03 mm.
  Footer text, header title and page-number token geometry matched on every
  page. This matches the fixer-round `pdftotext -bbox` A4 measurement (text
  xMin 34.0078 pt, page-number xMax 561.993 pt = 11.969 mm from the right edge)
  and replaces the pre-inset paper-edge alignment.
- **Narrow `30x150` combined-row geometry:** left text starts **11.997 mm**
  from the left edge on every page across all six variants (2,247 pages total);
  footer text, header title and page-number text geometry still match on every
  page. Because the 6 mm content box cannot hold both the 8 px gap and an
  unbroken page-number span, page numbers overflow the 12 mm right padding:
  right-edge distance is **9.721–10.899 mm** on 1–2 digit page totals (rows 1,
  2 and 5), **7.365–9.722 mm** on row 3 (330 pages) and **5.014–8.545 mm** on
  row 4 (1,685 pages) — **1.10–6.99 mm overflow past the 12 mm right inset**,
  still **5.01 mm or more inside the paper edge**. This is the documented
  accepted narrow-paper overflow limit (unbroken page numbers clip/overflow
  rather than wrap; footer text wraps upward into page content), not an
  overlap-free or full-visibility claim; all short-footer `N/M` numbers remain
  present on every page.
- **Text/footer/page-number/header presence:** composed A4 per-page compact text
  still equals default page text + header `Host <PDF>` + footer `Confidential
  Host <PDF>` (once per page) + `${page}/${pages}` exactly; German composed
  equals German default page + the same literal chrome; no double-escaped
  `&lt;`/`&gt;`; footer alone equals default + footer only. No `about:blank`,
  `chrome://`, URL, `file://`, added date, local/evidence/output path or browser
  `Page N of M` in any PDF (URL/file/date counts never above the matching
  default); no `.tmp` or unexpected files. Screenshots preserved on A4, Letter,
  German and `100x150` (row 1 2 images, row 2 both 1, rows 3–5 0); markers all
  present there. Narrow `30x150` short-footer runs keep all footer/header/N/M
  text on every page but retain the pre-existing report clipping (row 1 0
  images + missing `Locked account`; row 2 NDJSON, row 3 and row 5 missing the
  same markers as before; row 4 all markers).
- **Long/wide inspection on the inset build:** on A4 and Letter the 188- and
  113-code-point banners still extract the complete escaped footer once and
  `N/M` on every page (5/5 pages, 2 images; A4 geometry L 11.997 / R 11.969 mm,
  Letter L 11.997 / R 11.998 mm; bytes long A4 148,117, Letter 148,832; wide
  A4 164,413, Letter 165,116), with no leaks. On `30x150` the inset 6 mm content
  box makes long/wide footer text wrap upward beyond the page top: only the
  trailing **61 characters** of `<LONG>` (`do not distribute externally -
  generated for PDF delivery verification`) and **60 characters** of `<WIDE>`
  (`f-footer-text – ... – PDF 交付验证`) remain on each of the 50 pages
  (`footerPages 0/50` full-match), and the page-number spans are clipped off
  the page (`pageNumberPages 0/50`, geometry has no page-number tokens); the
  visible tail lines still start at **11.997 mm** from the left edge. This is
  the documented narrow-paper wrapping/clipping accepted limit (the pre-inset
  run's full narrow extraction no longer applies); no overlap-free claim is
  made. A4/Letter remain fully present on every page.
- **Default report/JSON unchanged:** report HTML hashes and summary hashes are
  byte-identical to the pre-inset run and pinned baselines listed in the table
  (`5c646464…`/`114398C0…`, `c0aec989…`/`D0DC05EA…`, `0f6229f3…`/`D0DC05EA…`,
  `c24e818c…`/`FFCF5697…`, `100bc0b6…`/`77559D16…`, `9dd4494e…`/`808C41C0…`).

CMP parity findings are unchanged from the pre-inset section (local official
`@cucumber/html-formatter@24.4.0`, MCHR `4.6.0` and Allure `3.22.1` have no
built-in PDF export, no PDF/print footer option and no print stylesheet; MCHR
`pageFooter` is an HTML report-page option only (HTML/Tailwind), not a PDF
footer — see `docs/COMPATIBILITY.md`; Playwright `1.66.1` `page.pdf` exposes
`date`/`title`/`url`/`pageNumber`/`totalPages` templates that Tolkira
intentionally narrows to fixed safe spans and escaped literal footer text); the
inset fix only moves Tolkira's own fixed footer row onto the print margins on
A4/Letter and does not change path-leak posture or add a parity gap/follow-up.

### Limitations and checks

- Built `dist/cli.js`/`dist/index.js` at HEAD `3d1ee38`, not a packed tarball;
  host suites, Maven and Docker not re-invoked; pinned 0.8.0 native inputs
  reused and hash-verified.
- Chromium-only on Windows; host inputs English plus German-locale variant.
- Chromium PDF SHA-256 not byte-deterministic; shape, text and geometry
  compared.
- Long/wide footer text and narrow `30x150` clipping/overflow remain accepted
  printed limits (unbroken page numbers clip/overflow on narrow paper; footer
  text wraps upward); no pixel/overlap-free claim.
- No generated PDFs, reports, scripts or `results.json` committed; temporary
  evidence root removed after recording.
- Checks: `npx vitest run test/docs/pdf-footer-docs.test.ts` green;
  `npm run hygiene` and `git diff --check` green; task `5.2` remains ticked,
  tasks `5.1`, `5.3` and `5.4` untouched. Local commit only; no push, tag,
  stage, archive, issue close or publish.

## Full gate rerun after fixer (task 5.1, 2027-01-01)

- **HEAD:** `a4968a5` (code/docs `6ac43fa` + `3d1ee38`, host re-record
  `a4968a5`; clean working tree; version stays `0.10.0`).
- **`npm run hygiene`:** PASS (1,421 tracked files; ratchet ok, 394 files
  checked, 14 allowlisted, 55 over soft).
- **`npm run check`:** PASS — `i18n:check`, `assets`, `typecheck`, `lint`,
  `lint:dead`, `format:check`, `build`, `test:coverage`; unit tests **234 files,
  4,706 passed | 64 skipped (4,770)**; coverage statements 96.56%, branches
  92.74%, functions 97.42%, lines 97.58%.
- **`npm run test:e2e`:** PASS — **927 passed | 48 skipped** (7.3 min; PDF
  specs run on Chromium and skip Firefox/WebKit as existing). Run note: the
  first attempt after the machine resume hung inside a Firefox worker process
  (no test failure; process tree terminated) and the clean rerun passed. No
  test was skipped or weakened.
- **`npm run package:check`:** PASS — `tolkira-0.10.0.tgz`, **106 entries**,
  publint all good.
- **Measured pins on this HEAD:** bundles `dist/cli.js` **515,145 B** (ceiling
  525,447), `dist/index.js` **440,425 B** (ceiling 449,233), +37 B each from the
  12 mm inset; compat bundles `18,761`/`300` unchanged; declarations/dist/
  tarball counts **83/90/106**; `dist/index.d.ts`, compat declarations, report
  hash and manifest `6c30b2d7…` unchanged; `--help`/bare usage **3,922 B**
  (`401aa092…`), `--capabilities` **1,464 B** (`fa405b04…`), `--version`
  **7 B** (`dc24feb5…`) unchanged.
- **Host rows:** all five DROP-IN rows PASS on the current inset build
  (`a4968a5` record above); default report/`--json` hashes unchanged.
- Tasks `5.1` ticked; `5.3` (reviews) and `5.4` remain open.

## Post-docs-fix verification (final wording commit `f01f192`)

- **Scope:** `f01f192` touches only docs/evidence/tests
  (`docs/AGENT-INTERFACE.md`, `docs/DROP-IN-VALIDATION.md`, `llms.txt`,
  `openspec/changes/pdf-footer-text/{evidence,proposal,tasks}.md`,
  `test/docs/pdf-footer-docs.test.ts`, `test/pdf/pdf-footer.test.ts`); no
  `src/**`, report, CSS, client, build config or pin changes. The full
  three-engine e2e pass recorded above on `47c11f0` therefore carries over
  unchanged (same built artifacts, `dist/cli.js` 515,145 B / `dist/index.js`
  440,425 B).
- **`npm run hygiene`: PASS** (1,421 tracked files; ratchet ok).
- **`npm run check`: environment note.** The chain `i18n:check`/`assets`/
  `typecheck`/`lint`/`lint:dead`/`format:check`/`build` passed. In
  `test:coverage`, the pre-existing timing assertion in
  `test/report/redact-text-idempotence.test.ts` ("handles large malformed
  space-continued tokens in linear time", `bulk.ms < 4000`) measured
  4,099–4,723 ms under concurrent local CPU load (an unrelated game process
  was running); all other 233 files / 4,705 tests passed, and the test passes
  standalone (3 passed, 759 ms) and in the same coverage suite with
  `--maxWorkers=4` (**234 files, 4,706 passed | 64 skipped**). No assertion
  was changed or weakened. CI runs the full `npm run check` on a clean runner.
- **`npm run package:check`: PASS** — 106 entries, publint all good.

## Blind reviews and final contract check (tasks 5.3–5.4, 2027-01-01)

- **Round 1 at `435d90c`:** SCR FAIL (only task 5.1 full-gate evidence
  pending; implementation/docs/pins compliant), CR PASS, DAR FAIL (stale
  `ARCHITECTURE.md` CLI section/contract/test map, stale `tasks.md` preamble,
  stale `BACKLOG.md` B-022 parenthetical), STR PASS, SEC PASS, UXR FAIL
  (combined footer+page-number flex row rendered edge-to-edge outside the
  12 mm margins), CMP FAIL (absolute “no URL/date/path” doc claims misleading
  for literal caller-supplied footer/header text; MCHR `pageFooter` note).
  ILA not triggered (no catalog key or UI copy; literal footer same in every
  locale); PSA not triggered (no prompts/skills changes). PCA trigger
  decision: not run — the change is a small static template/CSS (+37 B) with
  no hot path, streaming or memory impact; counter below the run threshold.
- **Fixer round 1:** `6ac43fa` (12 mm `padding:0 12mm;box-sizing:border-box`
  inset on the combined row, Chromium/pdftotext-verified; parity e2e extended
  to Letter/`100x150` header+page numbers+footer+title; template/tests/spec
  updated; bundles re-pinned 515,145/440,425 B, ceilings 525,447/449,233) and
  `3d1ee38` (docs/spec/pin corrections incl. literal-text caveat, MCHR note,
  ARCHITECTURE CLI docs/guards, DROP-IN assertion, preamble/proposal/BACKLOG
  status). Host rows re-verified PASS on the inset build (`a4968a5`); full
  gate rerun green (`47c11f0`: check 234 files/4,706 passed/64 skipped, e2e
  927 passed/48 skipped, package 106 entries).
- **Re-review 1 at `47c11f0`:** SCR PASS, CR PASS, STR PASS, SEC PASS, UXR
  PASS (inset independently verified in Chromium: footer starts ~12 mm, page
  numbers end ~12 mm on A4; `30x150` starts at 12 mm); DAR FAIL (tasks preamble
  after 5.1 tick, `proposal.md` planning-time claims, `llms.txt` wrapping
  wording, `AGENT-INTERFACE.md` garbled clause); CMP FAIL (remaining MCHR “no
  footer option” wording in DROP-IN/evidence records).
- **Fixer round 2:** `f01f192` (docs/evidence/test-guard-only fixes: MCHR
  wording, status preambles, `llms.txt`, `AGENT-INTERFACE.md`, docs-test guard
  on current host-row re-check section, explicit literal URL/date/secret unit
  case) and `d305e68` (post-fix verification note: hygiene PASS; check chain
  PASS; `test:coverage` local timing flake in the pre-existing
  `redact-text-idempotence` 4 s assertion under unrelated CPU load, all other
  233 files/4,705 passed, standalone and `--maxWorkers=4` coverage run green
  234 files/4,706 passed/64 skipped; no assertion weakened; e2e carried over
  from unchanged build; package 106 entries).
- **Re-review 2 at `d305e68`:** CMP PASS, DAR PASS. **All seven review roles
  PASS** (SCR, CR, DAR, STR, SEC, UXR, CMP) with no blockers; non-blocking
  notes are recorded above or accepted (repeated caveat wording, historical
  pre-inset records).
- **Final contract check (5.4):** `openspec validate pdf-footer-text --strict`
  exit 0 `Change 'pdf-footer-text' is valid`, zero warnings;
  `openspec validate --specs` 10 passed, 0 failed (only pre-existing
  requirement-length warnings from unmodified main specs; no main spec
  edited). Parity baseline string keeps `pdf-footer-text over pdf-paper custom
  paper on 0.10.0 release on 0.9.0 baseline 2b57000` with `0.9.0`/`2b57000`
  tokens. Landed sibling `pdf-paper-size` options, validation/conflicts,
  narrow-paper facts, help placement (`--pdf-paper` immediately after
  `--pdf-format`) and pins are preserved across spec deltas, docs and tests.
  Tracking issue #49 updated and left open until 0.11.0 release closeout;
  change folder stays unarchived until then; no release/version/tag action.

## GitHub Actions evidence (2027-01-01)

- Push of `46d4a5d` (implementation + docs + review/final-check records):
  CI run
  [53171343879](https://github.com/Silasoa/tolkira/actions/runs/53171343879)
  — 12 of 13 jobs green (hygiene, checks 22/24/26, check-windows, package,
  workflows, changes, e2e Firefox/WebKit, e2e-macos); **e2e (chromium) failed**
  in 5 footer tests because Linux Chromium PDF extraction returns the `fi`
  ligature `ﬁ` (U+FB01) for rendered `fi` (e.g. `Conﬁdential` vs expected
  `Confidential`), reproducible only on the Linux runner. Test-extraction
  defect only; production output unchanged. Fixed in test-only commit
  `9207754` (`compact()` applies NFKC before whitespace removal in
  `test/e2e/pdf-footer.spec.ts`, no assertion weakened).
- Push of `9207754`: CI run
  [53172474738](https://github.com/Silasoa/tolkira/actions/runs/53172474738)
  — **all 13 jobs success** (changes, hygiene, check 22/24/26, check-windows,
  workflows, package, e2e chromium/firefox/webkit, e2e-macos);
  Container smoke
  [53172474742](https://github.com/Silasoa/tolkira/actions/runs/53172474742)
  success; CodeQL
  [53172474703](https://github.com/Silasoa/tolkira/actions/runs/53172474703)
  success; Scorecard
  [53172474797](https://github.com/Silasoa/tolkira/actions/runs/53172474797)
  success. Local Windows full gate had already passed on the same code
  (`47c11f0`; docs/test-only commits after it); CI confirms the full
  `npm run check` and three-engine `npm run test:e2e` on a clean runner.
