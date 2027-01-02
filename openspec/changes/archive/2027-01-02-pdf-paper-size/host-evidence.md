# Host validation and CMP parity evidence - pdf-paper-size (B-030)

Date: 2027-01-01. Task 5.2 (PDF DROP-IN validation and parity comparison).
Branch `main`, HEAD `3e8de19cb3b855152b3d9578f13584be83df84ab` (`3e8de19`,
`docs(pdf): record pdf-paper-size gate evidence (B-030)`), tracked tree clean
before and after this evidence run. Host: Windows 11 Pro `10.0.26300` x64
(`win32`), Node `v26.15.1`, npm `12.2.3`, Playwright/`playwright-core` `1.66.1`,
Chromium `161.0.8219.4` (installed `chromium-1260` headless shell), OpenSpec
`2.5.0`.

Built artifact state: `npm run build` at HEAD `3e8de19` (fresh build, exit 0)
produced the built CLI used for every row: `dist/cli.js` **513,982 B** (SHA-256
`3888790f17f2b46483c56089df18b1cdda27da4bd2ea6baf9630c3ae3bcd2a4f`) and
`dist/index.js` **439,792 B** (SHA-256
`11332342422f28bb498d7e5403c9c627d0ad2d85e61afe156697be4e628e28a3`). This is
the **built CLI**, not a packed tarball; the full packed host matrix belongs to
release preparation. No production code, tests, scripts or pins were edited.

Evidence root: `%TEMP%\tolkira-0110-pdf-paper-hosts` (uncommitted; contains the
PDF analysis scripts, per-variant output directories, `result-*.json` and merged
`results.json`; scripts: `pdf-analysis.mjs` mirroring `readPdf` from
`test/e2e/helpers.ts` with per-page text, `validate.mjs`, `merge.mjs`,
`probe.mjs`, `gen-fragment.mjs`). Nothing under the evidence root is committed
and no committed artifacts were produced.

## Protocol and pinned host inputs

The five required rows were run per the `docs/DROP-IN-VALIDATION.md` protocol in
six input variants (row 1 story JSON, row 2 `out.json` and `out.ndjson`, row 3
Playwright JSON, row 4 Surefire directory, row 5 Cucumber-JSON) on the pinned
0.8.0 host inputs reused from `%TEMP%\tolkira-0.8.0-host-row1` through
`%TEMP%\tolkira-0.8.0-host-row5`. Host suites, Maven and Docker were not
re-invoked (host inputs reused on disk). Input existence, bytes and SHA-256 were
verified before any Tolkira run:

| Variant | Pinned input path | Bytes | Measured SHA-256 | Pinned reference check |
| --- | --- | ---: | --- | --- |
| `row1-story` | `row1\artifacts\reporting_507f1f77bcf86cd799439011_1795375101243.json` | 9,782 | `6bf468020d7d59af5de1889ecb4a2f2149841b18c575c08592cbc59d8e11584c` | matches full hash in `docs/DROP-IN-VALIDATION.md` (0.9.1 table) |
| `row2-out-json` | `row2\cases\cucumber-js-json\input\out.json` | 3,302 | `6a76cacc6a7119c2ab17832100cd4d9d15dd8ddaa013d24c8e21d0c693cebc66` | matches pinned `3,302 B / 6a76cacc…` |
| `row2-out-ndjson` | `row2\cases\cucumber-js-ndjson\input\out.ndjson` | 9,974 | `765ba5049f56fef25fa3a88e64632a1b32090ed6d9d4c025cf3d729de31e1de6` | matches pinned `9,974 B / 765ba504…` |
| `row3-playwright` | `row3\report-check\playwright.json` | 234,816 | `03ecec3b4156befa286560b4b8cb813cf352dbc532317573dd898b500a84de9b` | matches pinned `234,816 B / 03ecec3b…` |
| `row4-surefire` | `row4\host\target\surefire-reports\` | 18 XML = 938,743 (36 files = 945,561) | per-file hashes not pinned | matches pinned `18 TEST-*.xml, 938,743 B`; directory has 18 `.xml` + 18 `.txt`; the 0.9.1 table's `946,919 B / 222a6085…` is a different `host-petclinic-0.5.1` corpus, not this reused 0.8.0 root |
| `row5-cucumber` | `row5\input\cucumber.json` | 14,774 | `186394cc85e5fb2100eee95b7b9af31b80b65e8b761e90d23da09b78c9c03095` | matches pinned `14,774 B / 186394cc…` |

All five roots exist; the six input variants match the pinned bytes and hash
prefixes/full hash. No input was missing or mismatched.

## Per-variant CLI runs and measured PDF facts

For every variant the built CLI ran with `--title "Host <PDF>"` (to exercise
title escaping and keep report HTML identical across runs):

1. `--out report.html --json` (summary parsed for markers and feature/scenario
   counts; report bytes recorded);
2. `--out report-default.html --pdf default.pdf` (default A4);
3. `--pdf explicit-a4.pdf --pdf-format a4`;
4. `--pdf letter.pdf --pdf-format letter`;
5. `--out report-100x150.html --pdf custom-100x150.pdf --pdf-paper 100x150`;
6. `--pdf custom-100.5x150.25.pdf --pdf-paper 100.5x150.25`;
7. `--pdf custom-header.pdf --pdf-paper 100x150 --pdf-header --pdf-page-numbers`;
8. API parity: `renderPdf(html, { paper: { widthMm: 100, heightMm: 150 } })` from
   built `dist/index.js` on the `report.html` HTML, writing `api-100x150.pdf`.

All CLI runs exited 0 with empty stderr. Every PDF had a `%PDF-` header, 12 mm
insets within ±2 pt, archive text markers, no `about:blank`, no `chrome://`, no
`Page N of M` browser footer, no output-path/file-name leak and no evidence-root
path leak. Report HTML bytes were identical between the report-only run, the
default-PDF run and the `--pdf-paper 100x150 --out` run for every variant
(paper/PDF options do not change report HTML). Appending the 2-character longer
escaped title `Host <PDF>` explains the +6 B report sizes against the 0.10.0
candidate matrix row defaults (e.g. row 1 100,212 -> 100,218 B; all six
variants show exactly +6 B, confirming unchanged default report shell bytes).

Per-variant page/image counts and report sizes:

| Variant | Row | Report HTML | A4 default pages/images | Letter pages/images | 100x150 pages/images | Fractional pages/images | Header custom pages/images | API 100x150 pages/images | CLI/API parity |
| --- | ---: | --- | --- | --- | --- | --- | --- | --- | --- |
| `row1-story` | 1 | 100,218 B / `5c646464819f` | 5/2 | 5/2 | 12/2 | 12/2 | 12/2 | 12/2 | match / same length, hash differs |
| `row2-out-json` | 2 | 82,041 B / `c0aec98983be` | 4/1 | 4/1 | 10/1 | 10/1 | 10/1 | 10/1 | match / same length, hash differs |
| `row2-out-ndjson` | 2 | 82,317 B / `0f6229f34244` | 4/1 | 4/1 | 10/1 | 10/1 | 10/1 | 10/1 | match / same length, hash differs |
| `row3-playwright` | 3 | 292,553 B / `c24e818c100b` | 45/0 | 48/0 | 141/0 | 141/0 | 141/0 | 141/0 | match / same length, hash differs |
| `row4-surefire` | 4 | 287,654 B / `100bc0b629e8` | 63/0 | 66/0 | 233/0 | 226/0 | 233/0 | 233/0 | match / same length, hash differs |
| `row5-cucumber` | 5 | 104,768 B / `9dd4494e83c6` | 10/0 | 10/0 | 24/0 | 24/0 | 24/0 | 24/0 | match / same length, hash differs |

### Default A4/Letter baseline comparison (S17/S18 pinned rows)

- Default `--pdf` and explicit `--pdf-format a4`: MediaBox **595.91998 ×
  842.88 pt** on all six variants; page counts and embedded image counts match
  the pinned S17/S18 rows exactly (row 1 5 pages / 2 images; row 2 JSON and
  NDJSON 4 pages / 1 image; row 3 45 pages / 0 images; row 4 63 pages / 0
  images; row 5 10 pages / 0 images). Explicit A4 shape equals default A4 shape
  on every variant (`pages`, `MediaBox`, images, insets). Default A4 MediaBox
  matches the 0.10.0 gate probe (595.91998 × 842.88 pt).
- `--pdf-format letter`: MediaBox **612 × 792 pt** on all six variants; page
  counts and image counts match S17/S18: row 1 5/2, row 2 both 4/1, row 3 48/0,
  row 4 66/0, row 5 10/0. Letter MediaBox matches the baseline probe
  (612 × 792 pt).
- Insets: left and bottom measured 33.7500 pt on all 42 PDFs; right ranged
  34.1817–34.3856 pt and top 34.1456–34.2656 pt (12 mm nominal 34.0157 pt;
  all four sides within ±2 pt on every PDF). No inset regression from baseline.
- No byte identity is claimed against S17/S18 PDFs (different report shell,
  Chromium output is not byte-deterministic; S17 itself recorded differing
  SHA-256 with equal byte lengths). Shape comparison is exact on pages, images,
  MediaBox and insets.

### Custom paper MediaBox, insets, screenshots and text

| Paper | Nominal mm→pt | Measured MediaBox (pt) | Difference (pt) | Within ±2 pt | Pages row 1/2J/2N/3/4/5 | Images |
| --- | --- | --- | --- | --- | --- | --- |
| `100x150` | 283.46 × 425.20 | **283.91998 × 426** | +0.455 / +0.803 | yes | 12/10/10/141/233/24 | same as default (2/1/1/0/0/0) |
| `100.5x150.25` | 284.88 × 425.91 | **285.12 × 426** | +0.238 / +0.094 | yes | 12/10/10/141/226/24 | same as default (2/1/1/0/0/0) |

- 12 mm insets verified from the PDF page clip transform on every custom PDF
  (left/bottom 33.7500 pt, right 34.1817 pt, top 34.2656 pt; within ±2 pt of
  34.0157 pt).
- Screenshots preserved: custom `100x150`, fractional `100.5x150.25`, header
  custom and API PDFs keep the default image counts (row 1 2, row 2 1, rows 3–5
  0).
- Archive text markers: feature/scenario names from each host input are
  extractable in all PDFs (row 1 `Login` / `Locked account`; row 2 `Inline
  screenshot evidence` / `Failing scenario with a screenshot`; row 3
  `logged-in chrome` / `Manage List Pages Require Authentication`; row 4
  `org.springframework.samples.petclinic.MySqlIntegrationTests` / `findAll`;
  row 5 `Basic Arithmetic` / `Addition`). Text extraction is from the PDF
  content streams via the shared CMap helper; narrow paper wraps text but keeps
  archive content present (row 4 fractional `100.5x150.25` wraps to 226 pages
  vs 233 at `100x150`; both are above the A4 63 pages, a narrow-paper volume
  difference, not lost text).
- No `about:blank`, no `chrome://`, no browser footer `Page N of M`, no temp
  output path or PDF file name in extracted text/raw PDF strings; `leaks` array
  empty for all 42 PDFs.

### Header and page-number composition on custom paper

`--pdf-paper 100x150 --pdf-header --pdf-page-numbers --title "Host <PDF>"`:
MediaBox stays 283.91998 × 426 pt, page count equals the corresponding custom
`100x150` run on every variant (12/10/10/141/233/24), insets stay 12 mm, image
counts stay unchanged. Every page's text contains the escaped title literally
as `Host <PDF>` (no double-escaped `&lt;`/`&gt;` entities) and the `N/M` footer
for that page (`1/12` … `12/12`, etc.). No browser footer, URL, date or output
path leaked. Report HTML is unaffected by `--pdf-header`/`--pdf-page-numbers`
(options only reach Chromium print templates, as pinned by the S18 tests).

### CLI/API parity

`renderPdf(html, { paper: { widthMm: 100, heightMm: 150 } })` from built
`dist/index.js` on the same `report.html` produced the same shape as the built
CLI `--pdf-paper 100x150` on all six variants: same page count (12/10/10/141/
233/24), same MediaBox (283.91998 × 426 pt), same image counts, identical insets
and the same text markers. PDF byte lengths were identical per variant but
SHA-256 differed in every case (Chromium metadata/IDs are not byte-deterministic
across separate launches; same observation as S17/S18). Shape parity was
compared, not byte identity.

### Per-PDF bytes and full SHA-256

```
row1-story:
  report 100218 B 5c646464819fdbc8c6b1cf1aadfcdb7ebc780c51962f3197b3282965746b9ea3
  defaultA4 5p 2i 595.91998x842.88 124538 B 39164b83a57acebbd67b744e0cbde7d1e980946669585fbaac3c2139b7022251
  explicitA4 5p 2i 595.91998x842.88 124538 B 9f4e917e34e24ae58487760678f6940a7505c6a5855aa9b242f2246f5d6d21da
  letter 5p 2i 612x792 125222 B 146a6849f38430bed139074ab35500effa945b621138de108f98d6c13eaf8eb7
  custom100x150 12p 2i 283.91998x426 133513 B ae8ccde2853b069032d791412eddfbb4b4f48187e52c4a5a15f8e35e8d5c054a
  customFractional 12p 2i 285.12x426 134497 B 4bd4a138bc2f854a36de65dfa6c9af0470a754372a6a387ae03d654919a671a0
  headerCustom 12p 2i 283.91998x426 150843 B 4717a0a5bb5967fd271f1d704a76017bf2818e3419d5d7c624c07a439c6c2296
  api100x150 12p 2i 283.91998x426 133513 B edf9ef6599a8926a9b80717a43ad0decc251d7e95e41875458b33afff4c88b01
row2-out-json:
  report 82041 B c0aec98983be648a0e60b88872fba85b210783b87a832bae06b594104bbdd3fb
  defaultA4 4p 1i 595.91998x842.88 117264 B 0aa8cf3edd1fad716c2c0e7fc2b555c938b39063e931f1786f1f3ffd9b18c961
  explicitA4 4p 1i 595.91998x842.88 117264 B 13a72e26c5112f241bc0ca2add8065c27ecdb1fc756685d0444155bcd6b94ba5
  letter 4p 1i 612x792 117258 B a07f694c5cc89fc45ed9d9180fde04a56515de39367e66d4f3d11bf91328d100
  custom100x150 10p 1i 283.91998x426 125470 B a951b9edbce18f9d91f613e1a2d8321963ec3cbef0a2a60e54868e39a80b6c9e
  customFractional 10p 1i 285.12x426 125384 B baedeb58885c28f5d3fade03833dddee15c2eca9c9da7c2105bdd0124e65875c
  headerCustom 10p 1i 283.91998x426 142709 B fae4e871672536c4d9d0d9a606cf2ea05308f53a58aa3eb26d1c92527117e78a
  api100x150 10p 1i 283.91998x426 125470 B 916607d133ffee4f5b0cddfc6a7f0b1a675015dc5e1c37a6fba592a623617972
row2-out-ndjson:
  report 82317 B 0f6229f34244b37997289d4d1dd26ba75ece4a51ea34938a0557398394d99d8a
  defaultA4 4p 1i 595.91998x842.88 118027 B de53c9090a048e6c23fd0ccacc7187814e49da9a6f53bb0a90ef324d8605aeff
  explicitA4 4p 1i 595.91998x842.88 118027 B ef455c2261acfcd01e65b95b1ae0ff2225ef63ce43a4854af0f63af87a85e19b
  letter 4p 1i 612x792 117950 B a3ac8e944766faccc16c2901a441314ecd25d06eb60cd10081697c2790036a22
  custom100x150 10p 1i 283.91998x426 125139 B 6ff2f1bb98cd15b6294e84a16c4dc4c38e8b1fe34111e6407c8172a3f7cafa25
  customFractional 10p 1i 285.12x426 125126 B 08b6fc6109eb6558d4e97d1b6696aba48c284da5d4d8f8950287ea96bec78a44
  headerCustom 10p 1i 283.91998x426 142248 B 85a7870102f98646f5bc9a6ae91cbf5f345d183f32d4887bea6846bcb14250e7
  api100x150 10p 1i 283.91998x426 125139 B 52d7fe32e5094c1eb821106e959154b06f11feb74e3bad1305d4099c5df328ae
row3-playwright:
  report 292553 B c24e818c100b40c13d62b5662e47eb60e9c64a3cd0141758f4ef496c1c570e8e
  defaultA4 45p 0i 595.91998x842.88 286131 B ea4978f14e39bf35e36751cba7ab20b037a2faab5edab7b78c1039c3f59ac893
  explicitA4 45p 0i 595.91998x842.88 286131 B 8a33e05e018f0d3ccec7bd21cdc705ccc65a303f9a0b517672d2ff4cf8522544
  letter 48p 0i 612x792 290195 B 279d69e0b9c4c9d548b7aec68d28106dea35d70749bf87f16058c9e6b24c47db
  custom100x150 141p 0i 283.91998x426 405812 B 56d881200a3912ab2ca447e7a505590238c2177e310990076740c2bf370e2fff
  customFractional 141p 0i 285.12x426 405566 B 06422ae9a7161a2949487a4726c930b8a70047aeb317017b9956618a9db37132
  headerCustom 141p 0i 283.91998x426 437479 B eb777671b0a369e80253daa24dcf8edb0bc01e8ae8b6cffa8bcb2f7591754ea1
  api100x150 141p 0i 283.91998x426 405812 B 7331871050528a2a69858d325505da3c50a99d90175a8beeeed87aff03e4e193
row4-surefire:
  report 287654 B 100bc0b629e848693e957fabad341867e0bf38a662b7afcfd9ce4fc31f13eee7
  defaultA4 63p 0i 595.91998x842.88 363256 B dd9255c10ba94915f5340b46d0840640b583a52bc8278deddada696bd7fe3d6f
  explicitA4 63p 0i 595.91998x842.88 363256 B 32e5b79537fb99ea20321c0ad02969b6df2f40544656d9da2df26c70415ad5a0
  letter 66p 0i 612x792 365815 B 557b702515262f7d5b326f1bb78676edd13660a89690cde3ddb7737853d1e788
  custom100x150 233p 0i 283.91998x426 547676 B 2f0158d0653843324c54459f541f40356985f92fd2e5fd7bda94a3f7176515e8
  customFractional 226p 0i 285.12x426 541221 B d5931f5070f482850fc57cb917ea0af0f1a51e241428bf7bd5df5bc2ee46dd98
  headerCustom 233p 0i 283.91998x426 590932 B db1e4f446eae1a909bce4077fd03cd760dc97adf4602608622c3a21e00937696
  api100x150 233p 0i 283.91998x426 547676 B 42a466e81b5ca4a368f4aedaab3340d0c49628549544b0b67545746e07d6fa01
row5-cucumber:
  report 104768 B 9dd4494e83c6e07a8916fe1ce260dc2d30820a26691f6a252d6f6b7d83482d97
  defaultA4 10p 0i 595.91998x842.88 148942 B a4f3240567b9c1118bd4365a2624081c396f65e5928afad0a3a64528bf319b26
  explicitA4 10p 0i 595.91998x842.88 148942 B a5e6ac8b0aacb39c54f0ea83dbb05601ffd9d3412a8b43f454d8dbbfa983b960
  letter 10p 0i 612x792 148868 B 99cda86f9a957d5195778b958e9ba5a1c5949b8c25d945e009cf804c74dcbfdd
  custom100x150 24p 0i 283.91998x426 167451 B fd29e7698b9800aa278f96c321ddd82be11574dbe0c24e7ed981d4e30a41501e
  customFractional 24p 0i 285.12x426 167370 B e044b086b9e462603bebe4047f2e421fa54a1e63f596d2b10037cecd612779a3
  headerCustom 24p 0i 283.91998x426 186034 B 916e904aa5dd8fb46b736d24e07725e83eb4b2537c8e3fb7af9c11c9105ec01b
  api100x150 24p 0i 283.91998x426 167451 B a0cf3cc93cf21237d0bbdadaa06a6419f63b1f15bcc30c3e63a7bd6f130861af
```

### Temp-file and artifact check

Each variant output directory contains exactly the ten expected files
(`report.html`, `report-default.html`, `report-100x150.html`, `default.pdf`,
`explicit-a4.pdf`, `letter.pdf`, `custom-100x150.pdf`,
`custom-100.5x150.25.pdf`, `custom-header.pdf`, `api-100x150.pdf`); no
`.tmp`/partial files or unexpected leftovers. All outputs, PDFs, scripts and
`results.json` stayed under the uncommitted evidence root; `git status` showed
no committed artifacts from the run.

## CMP parity comparison (user-facing PDF option)

Per `docs/agents/review.md` CMP, compare the shipped `--pdf-paper` /
`PdfOptions.paper` with the official Cucumber HTML formatter first, then MCHR,
Allure 3, Playwright and legacy `cucumber-html-reporter`. Sources used are local
repo research notes (`docs/research/cucumber-html-parity.md`,
`docs/research/pdf-engine-options.md`, `research-internal/report-tools.md`,
`research-internal/reporting-feature-requests.md`,
`research-internal/reporter-compatibility.md`,
`research-internal/reporter-users.md`) and the installed
`node_modules/playwright-core/types/types.d.ts` (`page.pdf` options); no
dependency was added and no network/package install was used.

| Peer | Built-in PDF / paper surface | Shipped Tolkira PDF option comparison | Gaps, overclaims and what not to copy |
| --- | --- | --- | --- |
| Official `@cucumber/html-formatter` 24.2.0 (research notes; 24.4.0 in `parity-2026-11.md`) | HTML report only (Messages); no CLI since v19; **no built-in PDF export** (research notes `pdf-engine-options.md` "Competitor practice", `cucumber-html-parity.md`) | Tolkira adds local opt-in PDF with `--pdf-format a4|letter` and custom `--pdf-paper <w>x<h>` / `PdfOptions.paper`; the PDF reuses the same report HTML/print view | Not a parity gap: no official built-in PDF or paper option to match. Do not claim pixel/DOM parity; do not copy the ~920 KB React runtime, client-side search index, external attachment URLs or lazy mounting (`cucumber-html-parity.md` "Never copy"). |
| MCHR (`multiple-cucumber-html-reporter` 4.5/4.6 research notes; 4.7.0 in `parity-2026-11.md`) | Folder/dashboard HTML (legacy JSON + Messages), metadata, optional email report; **no built-in PDF export**; PDF is left to host/browser print (Seed-Test uses jsPDF; MCHR #101 request is thin) | Tolkira PDF is a single file from the same HTML, with A4/Letter presets and opt-in mm dimensions; paper choice is exposed in CLI and ESM API | No MCHR PDF/paper parity gap. Do not copy MCHR's folder/dashboard delivery, CDN/custom-style/custom-script options, `externalizeMedia` split assets or browser auto-open; those conflict with Tolkira's one-file/offline/CSP contract (`report-tools.md`, `reporter-compatibility.md`). |
| Allure 3 | Static report site/folder (single-file via Awesome plugin); **no built-in PDF generator** (exports CSV; PDF via browser print/host; `pdf-engine-options.md` "Competitor practice") | Tolkira's PDF is one local file with explicit paper options; no server, plugin or online report | Not a parity gap and no overclaim: docs/PDF.md keeps PDF opt-in/local, not a hosted report. Do not copy Allure's folder/server defaults, plugin marketplace, history/retries infrastructure or Analytics/GA defaults (`report-tools.md`; Allure analytics issue #476). |
| Playwright `page.pdf` 1.66.1 (`playwright-core` types) | `format` preset string (defaults Letter; **takes priority over width/height**), `width`/`height` labeled values, `landscape` boolean, `margin` object, `displayHeaderFooter`/header/footer templates, `outline`, `pageRanges`, `tagged`, `preferCSSPageSize`; CLI `playwright pdf --paper-format A4` (1.65) | Tolkira maps `--pdf-paper` to Chromium `width`/`height` mm strings with **no `format` key**; keeps `printBackground`, `preferCSSPageSize`, `displayHeaderFooter`/templates; `--pdf-format a4|letter` keeps `format: 'A4'/'Letter'`; conflict with `--pdf-paper` is rejected explicitly (no silent precedence); dimensions determine orientation; fixed 12 mm `@page` inset; strict 30–5000 mm, up to 2 decimals | Deliberate narrower surface, not an overclaim: Tolkira exposes no `landscape` boolean, named preset registry, arbitrary unit strings, `margin`, `outline`, `pageRanges` or `tagged` (tagged is B-027; margins are the report CSS contract; landscape/presets are unscheduled non-goals). Bounds/precision rationale: 30 mm leaves 6 mm content inside the fixed 12 mm margins; 5000 mm stays below PDF 1.7's 14,400 pt (5080 mm) ceiling; two decimals are ~0.028 pt, finer than PDF point resolution. Conflict rejection is preferable to Playwright's silent `format`-over-width/height precedence. Do not copy Playwright's folder/server report, landscape flag or arbitrary page sizes in this slice. |
| Legacy `cucumber-html-reporter` 7.2.0 | Legacy Cucumber JSON only; HTML with Bootstrap/jQuery/Charts from CDNs (or external screenshots); **no built-in PDF export** | Tolkira provides the compat shim for report migration and a separate opt-in PDF with A4/Letter/custom paper | No parity gap; do not copy Bootstrap themes/charts, CDN assets, `launchReport` browser launch, LambdaTest rerun metadata or its unmaintained dependency surface (`cucumber-html-parity.md`, `reporter-compatibility.md`). |

### CMP findings and limits

- **No real new parity gap requiring a follow-up issue/backlog item.** The
  remaining differences are already documented product boundaries or committed
  sibling/backlog items: no named landscape option and no paper preset registry
  (unscheduled non-goals in `design.md`), custom footer text
  (B-022), tagged PDF (B-027), PDF size cap/streaming (B-028), Chromium OS
  sandbox (B-029), and the browser print filtered view. Coordinator
  can treat this as input to the 5.3 CMP reviewer; do not open a GitHub issue
  for these documented non-goals.
- **Narrow-paper print/delivery limit (measured and documented):** custom paper
  is a print/delivery artifact, not a mobile/report-shell layout target. On the
  host rows, `100x150` paginates much more than A4 (row 3 141 vs 45 pages, row
  4 233 vs 63, row 5 24 vs 10, row 2 10 vs 4, row 1 12 vs 5); row 4 fractional
  `100.5x150.25` gives 226 pages vs 233 at `100x150` due to wrapping. The docs
  state that narrow custom paper leaves a 6 mm content box inside 12 mm margins
  and may wrap or clip wide matrices; use wider paper or browser print for wide
  runs. UXR remains not triggered (no report shell/CSS/mobile UI change; e2e
  checks archive text and screenshots on `100x150`, not readability of every
  custom paper).
- **Chromium-only:** PDF output uses Playwright Chromium `page.pdf`; Firefox and
  WebKit are not PDF engines here (the e2e PDF specs skip non-Chromium projects;
  this host run was Chromium 161.0.8219.4 on Windows). Docs already state
  Chromium-only and that PDF output is not byte-deterministic across Chromium,
  font and OS versions; measured API/CLI PDFs have equal byte lengths but
  differing SHA-256 hashes.
- **Conflict semantics vs Playwright:** Playwright's installed type docs say
  `format` takes priority over `width`/`height`; Tolkira rejects combining
  `--pdf-paper`/`paper` with `--pdf-format`/`format` with exit 2/API error and
  no precedence. This is intentional (D1), documented in `docs/PDF.md` and
  `docs/AGENT-INTERFACE.md`; no parity overclaim.
- **No overclaims found in the shipped docs for this option:** `docs/PDF.md`,
  `docs/AGENT-INTERFACE.md`, `docs/LIMITATIONS.md` describe opt-in millimetres,
  bounds/precision, conflict, narrow-paper wrap/clip, `preferCSSPageSize`
  behavior, Chromium-only and non-deterministic PDF bytes; capabilities stays
  baseline. The CMP reviewer (5.3) should confirm at diff scope; no new durable
  follow-up is filed here per the worker boundary.

## Limitations

- Built `dist/cli.js`/`dist/index.js` at HEAD `3e8de19`, not a packed tarball;
  full packed five-row matrix belongs to release preparation (next release).
- Host suites, Maven and Docker were not re-invoked; the pinned native 0.8.0
  host inputs were reused and hash-verified on disk.
- Host inputs are English; the German PDF locale is covered by the gate/e2e
  fixture tests rather than these host rows.
- Row 4 directory contains 18 `.xml` + 18 `.txt` files (945,561 B total); the
  18 XML input files and their 938,743 B sum match the pinned 0.8.0-row record.
  The `docs/DROP-IN-VALIDATION.md` 0.9.1 table's 946,919 B aggregate refers to a
  different `host-petclinic-0.5.1` corpus, not this reused 0.8.0 root.
- Browser/report-shell smoke at 1440/390 is not repeated in this PDF-focused
  row; no report HTML/CSS/client asset changed, report HTML bytes are identical
  with/without paper options and the green gate covers browsers.
- PDF geometry/screenshots/insets are compared by shape (MediaBox, page/image
  counts, insets, text markers), not byte identity; Chromium PDF metadata/IDs
  differ across launches.
- Narrow custom paper on large host rows produces many pages (row 4 233 pages
  at `100x150`); print volume/CPU cost follows the documented print-volume
  limits and `--pdf-timeout`.

## Documentation checks (task 5.2)

- `npx vitest run test/docs`: **19 test files passed, 127 tests passed**.
- `npm run hygiene`: exit 0 (`hygiene: checked 1411 tracked files and 1084
  commits`; ratchet ok: 390 files checked, 14 allowlisted, 55 over soft).
- `git diff --check`: exit 0.
- Files changed: `docs/DROP-IN-VALIDATION.md` (new dated host-row block
  appended, no history rewrite), `openspec/changes/pdf-paper-size/
  host-evidence.md` (new per-row and CMP evidence), and
  `openspec/changes/pdf-paper-size/tasks.md` (only task `5.2` ticked; tasks
  `5.3` and `5.4` remain unticked). Local commit only; no push, tag, stage,
  archive or GitHub issue.
