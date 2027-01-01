# Gate evidence - tagged-pdf (B-027)

Date: 2027-01-01. Change `tagged-pdf` (backlog **B-027**, issue #52). Branch
`main`, HEAD `a8f96f1` (implementation `96ab9c7`, docs/pins `a8f96f1`; clean
tree; version stays `0.10.0`).

## Task 5.2 - full local gate

- **`npm run hygiene`:** PASS (ratchet ok, 406 files checked, 14 allowlisted,
  60 over soft).
- **`npm run check`:** PASS - `i18n:check`, `assets`, `typecheck`, `lint`
  (type-aware, zero warnings), `lint:dead`, `format:check`, `build`,
  `test:coverage`; unit tests **244 files, 4,798 passed | 64 skipped (4,862)**.
- **`npm run test:e2e`:** PASS - **931 passed | 65 skipped** (7.7 min;
  Chromium/Firefox/WebKit 320/390/768/1024/1440 px and 320 px at 200% text;
  Chromium-only PDF tests skip on Firefox/WebKit as before; gated sandbox
  composition case skipped by default). Run note: the first full attempt had
  two unrelated `baseline-filter-incident` temp-path ENOENT flakes
  (`current.json`); the focused spec passed 7/7 standalone and a clean full
  rerun passed without changes. No test was skipped or weakened.
- **`npm run package:check`:** PASS - `tolkira-0.10.0.tgz`, 106 entries,
  publint all good; `git diff --exit-code package.json package-lock.json
  THIRD-PARTY-NOTICES.md` empty.
- **Measured pins:** `dist/cli.js` **517,367 B** (+648 B) / ceiling **527,714**
  (headroom 10,347 B); `dist/index.js` **441,299 B** (+205 B) / ceiling
  **450,124** (headroom 8,825 B); compat 18,761 B ESM / 300 B CJS unchanged;
  `--help` and bare usage **4,168 B** / SHA
  `8fb22b03970fdab8b2796c638005564668e42dc8e8e24fc82d1f3b5d037c968c`
  (baseline 4,038 B / `4cd58bbc…`, +130 B exactly the one new `--pdf-tagged`
  line after `--pdf-sandbox`); `--capabilities` **1,464 B** / `fa405b04…` and
  `--version` **7 B** / `dc24feb5…` unchanged; declaration manifest
  `03fd8038…`; changed declarations `dist/pdf.d.ts`, `dist/cli/args.d.ts`,
  `dist/cli/options.d.ts`, `dist/cli/plan.d.ts` (measured hashes in
  `evidence.md`); public/compat/report `eba3e404…`/asset hashes unchanged;
  counts **83/90/106**; catalog/client/styles hashes equal baseline; default
  report and landed sibling PDF/fake-engine options/bytes equal baseline
  (focused parity/pin tests green).
- **Parity diff causes:** baseline label
  (`tagged-pdf over pdf-os-sandbox over pdf-size-warning over pdf-footer-text
  over pdf-paper custom paper on 0.10.0 release on 0.9.0 baseline 2b57000`),
  `dist/cli.js`/`dist/index.js` pre-change/ceiling bytes, measured declaration
  hashes/manifest, and allowed line-neutral declaration-hash pin updates;
  `display-uri-hardening-s9.test.ts` remains 2,069 lines; `cli-execute.test.ts`
  remains 1,503; `test/e2e/helpers.ts` 521; no allowlist edit.
- **Marker/parity e2e evidence:** Chromium `test/e2e/pdf-tagged.spec.ts`
  4 passed / 1 gated sandbox skip; untagged output marker-free, tagged output
  carries structure markers with page/MediaBox/text/image parity, CLI/API
  parity on same HTML/engine, Letter/custom-paper/header/footer composition and
  offline zero-request inline-image case green; existing Chromium PDF specs
  19 passed / 2 gated sandbox skips. Fixture delta tagged 141,442 B vs untagged
  111,447 B (+29,995 B, +26.9%) recorded in `evidence.md`.
- **Manual reading-order audit (task 5.1):** recorded in `manual-audit.md`:
  Windows 11, Chromium 161.0.8219.4, Foxit PDF Reader 2026.2.2.39862, Edge
  159.0.4402.78 PDFium accessibility tree/TextPattern, Poppler 24.04.0
  (`pdfinfo -struct`, `pdfinfo -struct-text`, `pdftotext`, `pdfimages`,
  `pdftoppm`) and a temporary read-only Node structure parser. EN/DE tagged
  PDFs (12 pages each, 357,030 B / 387,529 B) have `/MarkInfo /Marked true`,
  `/StructTreeRoot`, `/ParentTree`, `/StructParents` on all pages, `/Lang`
  en/de, `/Title`, `/ViewerPreferences /DisplayDocTitle true`; tables
  (`TR`/`TH`/`TD`), lists (`L`/`LI`), links, headings H1-H4 counts match the
  printed report; reading order follows logical report flow and Edge
  UIA/TextPattern order; screenshots present with descriptive `/Alt` values
  (German UTF-16BE decoded); untagged outputs have zero markers and identical
  HTML/pages/MediaBox/images/normalized text. Honest limits: Narrator process
  starts but spoken output could not be observed/captured, NVDA/JAWS absent;
  **no screen-reader validation claimed**; best-effort spot-check only, not a
  certification; Chromium/reader quirks recorded as residual notes (trigger
  B-100 in `docs/BACKLOG.md`); no proven report-markup semantic defect, no
  GitHub issue filed.
- **DROP-IN host rows (task 5.3):** all five rows / six variants PASS in a
  temporary offline sandbox with built CLI + optional `playwright-core` 1.66.1
  / Chromium 161.0.8219.4; 44/44 CLI runs exit 0; default PDFs match landed
  baseline with zero tagged markers; tagged PDFs add `/StructTreeRoot`
  (2), `/MarkInfo` (2) with `/Marked true` (1), `/ParentTree` (3) plus
  `/StructParents`/`/StructElem`, same pages/MediaBox/insets/images/normalized
  text; bytes 167,568 / 148,236 / 151,218 / 689,000 / 640,301 / 249,748 B
  (+26.4% to +140.8%); `--pdf-paper 100x150`/`30x150`, header/footer/page
  numbers, `--pdf-sandbox` compositions preserved; report/summary hashes
  unchanged; no temp leftovers. Details in `docs/DROP-IN-VALIDATION.md`
  (`tagged-pdf` section) and `evidence.md`.
- Tasks `5.1`, `5.2`, `5.3` ticked.
