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

## Tasks 5.4-5.6 - review fixer, final verification and pre-archive rebase

- **Task 5.4 (blind reviews):** recorded in `review-evidence.md`. SCR, CR,
  STR, SEC, PCA PASS; CMP FAIL (docs negation blocker + doc notes) and DAR
  FAIL (stale change-artifact status text) -> separate fixer `f57d51e` ->
  CMP and DAR re-reviews PASS. All seven engaged roles PASS; UXR explicitly
  addressed (structure-only change, visual parity e2e/host rows, reading
  order manual audit; no report-shell/CSS/HTML change); ILA and PSA not
  triggered.
- **Task 5.5 (post-fix final verification):**
  - `f57d51e` touches docs/evidence/change artifacts and one docs test
    (`test/docs/pdf-tagged-docs.test.ts`; 1,017 lines, under hard 1,200) only;
    no `src/**`, production tests, pins, bundles or build config changes
    (built artifacts identical to `a8f96f1`).
  - `test/docs`: 23 files, 157 passed; focused tagged docs test 7 passed;
    `npm run hygiene`, `format:check` and `openspec validate tagged-pdf
    --strict` (zero warnings) green.
  - Full coverage suite under the default parallel workers hit only
    environment-induced timeouts (15 `TestTimeoutError`/`HookTimeoutError`
    across 7 unrelated files, no assertion failures) while an unrelated local
    game process loaded the CPU; the same coverage suite with
    `--maxWorkers=4` passed **244 files, 4,799 passed | 64 skipped (4,863)**.
    The full `npm run check` chain passed at `a8f96f1` (244 files, 4,798
    passed/64 skipped); `test:e2e` passed at `a8f96f1`/`28efda4` (931 passed,
    65 skipped) and carries over to `f57d51e` because build/output code is
    unchanged; `package:check` passed (106 entries).
  - No guard/pin/cap weakened; declarations/default outputs/capabilities
    unchanged from measured baseline; landed paper/footer/size-warning/sandbox
    options/statuses preserved; docs disclaimers/non-claims, `llms.txt` size/
    reading-order guidance and manual audit limits accurate; B-027 resolved in
    BACKLOG with historical B-019 and sibling resolutions intact; B-100 trigger
    recorded; no unrelated/report-markup-remediation scope added.
- **Task 5.6 (pre-archive sibling rebase gate):**
  - Canonical archive order confirmed: `tagged-pdf` precedes
    `email-default-wrap`; all four preceding siblings (`pdf-paper-size`,
    `pdf-footer-text`, `pdf-size-warning`, `pdf-os-sandbox`) landed and their
    MODIFIED blocks/docs/help/parity pins preserved (`--pdf-paper`,
    `--pdf-footer`/12 mm inset/literal/narrow facts, `--max-size` shared
    advisory warning ordering/English/API-silent/`reportWarnMb`, `--pdf-sandbox`
    default false/no fallback/verified userns/no SUID helper, resolved
    B-022/B-028/B-029/B-030); `--pdf-tagged` remains additive before future
    `email-default-wrap`.
  - `openspec validate tagged-pdf --strict` exit 0 zero warnings;
    `openspec validate --specs` 10 passed/0 failed (only pre-existing
    main-spec requirement-length warnings in unchanged main specs); help
    lists all landed sibling flags + `--pdf-tagged` after `--pdf-sandbox`;
    capabilities byte-identical (1,464 B/`fa405b04…`); focused docs/pin/PDF
    tests green; no sibling option/status dropped, no stale claim.
  - No archive/close/tag/stage/publish action; change folder and issue #52
    remain open until 0.11.0 release closeout.

### GitHub Actions evidence (2027-01-02)

- Push of `ef5634e` (B-027 implementation/docs/verification/handover): CI run
  [53213654161](https://github.com/Silasoa/tolkira/actions/runs/53213654161)
  — **all 13 jobs success**: changes, hygiene, check (22/24/26),
  check-windows, workflows, package, e2e chromium/firefox/webkit, e2e-macos.
  Container smoke
  [53213654351](https://github.com/Silasoa/tolkira/actions/runs/53213654351)
  success; CodeQL
  [53213654306](https://github.com/Silasoa/tolkira/actions/runs/53213654306)
  success; Scorecard
  [53213654540](https://github.com/Silasoa/tolkira/actions/runs/53213654540)
  success. Local full gate (`check` chain/coverage suite with limited workers
  after environmental timeout note) recorded above; CI confirms full
  `npm run check` and three-engine `npm run test:e2e` on a clean runner.
- Tasks `5.4`, `5.5`, `5.6` ticked.
