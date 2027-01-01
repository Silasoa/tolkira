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

## Host validation and CMP parity evidence (task 5.2, 2027-01-01)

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
| Official `@cucumber/html-formatter` | `24.4.0` in `%TEMP%\cmp-official`; `official.html` and `main.css` had no `@page`, no `@media print`, no `print()`/`window.print`, no `headerTemplate`/`footerTemplate`/`pageNumber`/`totalPages`, no `.pdf(`; CSS only `prefers-color-scheme` media; messages embedded in `window.CUCUMBER_MESSAGES` | HTML report only; no built-in PDF export, footer option or print stylesheet. Browser printing is user-controlled, so browser headers/footers can expose URL/date/title. No PDF footer to transport paths. | Not a parity gap: Tolkira adds local opt-in PDF footer text; host PDFs contain only fixed `pageNumber`/`totalPages` spans and escaped literal text. Do not copy the ~2 MB React/message payload, external attachment URLs or client-side search index. |
| MCHR (`multiple-cucumber-html-reporter`) | `4.6.0` in `%TEMP%\cmp-mchr`; README and 94 `dist` files (19 rendered report files) had no `@page`, `@media print`, `window.print`, `footerTemplate` or PDF export; `pageNumber`/`totalPages` only in client-side dashboard table pagination, `fa-file-pdf` only a Font Awesome icon | Folder/dashboard HTML (legacy JSON + Messages), metadata, optional email; no built-in PDF or footer option. Browser print headers/footers remain user-controlled. | Not a parity gap. Do not copy folder/dashboard delivery, CDN/Bootstrap/custom script options, `externalizeMedia` split assets or browser auto-open (one-file/offline/CSP contract). |
| Allure | `3.22.1` in `%TEMP%\cmp-allure`; CLI commands include `csv`, `awesome`, `classic`, `dashboard`, `generate`, `history`, no `pdf` command; generated report 142 files / `index.html` 9,662 B had no `pdf`, `@page` or `@media print` | Static report site/folder; CSV export, no built-in PDF generator, header/footer or print stylesheet. Browser print headers/footers remain user-controlled. | Not a parity gap. Do not copy folder/server defaults, plugin marketplace, history/retries infrastructure or analytics defaults. |
| Playwright `page.pdf` | `playwright-core@1.66.1` local types lines 4133–4168: `displayHeaderFooter` defaults `false`; `headerTemplate`/`footerTemplate` accept arbitrary HTML with Chromium-injected classes `date`, `title`, `url`, `pageNumber`, `totalPages`; scripts not evaluated/page styles not visible; `format` defaults `Letter` | Only peer with built-in footer templates; `url`/`date`/`title` classes are exactly the URL/date/title/path-leak surface Tolkira avoids. Tolkira never uses those classes and exposes no arbitrary template option. | Deliberate narrower surface, not an overclaim: Tolkira provides fixed `pageNumber`/`totalPages` spans, sanitized/escaped literal footer, default A4, no URL/date/title auto-fill or arbitrary HTML template. Do not copy Playwright's arbitrary templates with `url`/`date`/`title`, default Letter or format precedence; landscape/margin/tagged remain documented non-goals/backlog (tagged PDF is B-027). |
| Legacy `cucumber-html-reporter` | `7.2.0` reference from `docs/research/cucumber-html-parity.md` and prior 0.8.0 host records | Legacy JSON HTML with CDN Bootstrap/jQuery/3D charts; no built-in PDF or footer; host Seed-Test uses jsPDF separately. | No parity gap; do not copy CDN assets, themes/charts, `launchReport` or LambdaTest rerun metadata. |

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
  (task 5.2 PASS `a91dd95`); `5.1`/`5.3`/`5.4` remain coordinator scope.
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
  `npm run test:e2e` gate and re-recording of task 5.1 remain coordinator scope;
  host rows were not re-run after the inset change (built CLI changed by 37 B),
  so a fresh host-row run remains coordinator scope if required before archive.
  Local commits only; no push, tag, stage, archive, issue close or publish.
