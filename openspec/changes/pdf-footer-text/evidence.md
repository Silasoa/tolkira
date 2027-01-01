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
