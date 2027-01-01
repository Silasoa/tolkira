# Implementation, docs and pin evidence — tagged-pdf (B-027)

Date: 2027-01-01. Change `tagged-pdf` (backlog **B-027**, tracking issue #52).
Branch `main`; measured pre-change baseline on the tree at `1c9cc72` (same
source, tests, scripts and pins as the exact starting commit `1c504ff`; only
preparation OpenSpec docs and the B-027 issue link changed in between;
`baseline-evidence.md` is preserved). Implementation slice committed locally
at `96ab9c7`; docs/pins/evidence slices at `a8f96f1` and `28efda4`
(verification/gate). No push, tag, stage, archive or publish. Tasks 1.1–5.3 are
ticked; 5.4–5.6 remain open for coordinator handover (no 6.x tasks in this
change).

## Implementation summary

- `src/pdf.ts`: `PdfOptions.tagged?: boolean` with a short best-effort/off-by-
  default JSDoc; defined non-boolean values reject with
  `Invalid tagged: use true or false.` after landed `chromiumSandbox`
  validation and before engine import/launch; `tagged: true` adds only
  `tagged: true` to `page.pdf` print options (no outline/unknown key, no
  runtime PDF-structure parsing); omitted/`false` adds no key and keeps all
  print options, launch config, templates, wait/route, bytes view, close and
  no-fallback failure behavior unchanged.
- `src/cli/args.ts`, `src/cli/options.ts`, `src/cli/plan.ts`,
  `src/cli/execute.ts`: strict boolean `pdf-tagged`; parse-time value forms
  exit 2 naming the flag; `--pdf-tagged requires --pdf` is checked beside the
  landed PDF flags after the empty-path checks and before reads/writes; plan
  carries `pdfTagged: true` only when enabled; `writePdf` guard includes
  `!tagged` and forwards `{ tagged: true }` only when enabled; every landed
  sibling option/value and post-write PDF size-warning ordering is preserved.
- `src/cli.ts`: one aligned short `--pdf-tagged` help line placed after
  `--pdf-sandbox` and before `--email`; all landed help lines and
  `--max-size <mb>` stay in existing order. `src/cli/capabilities.ts` is
  untouched.
- Primary docs (`docs/PDF.md`, `docs/LIMITATIONS.md`,
  `docs/AGENT-INTERFACE.md`) state the full best-effort scope/non-claims, CLI/API
  contract, validation order, composition, failure/no-fallback and size-warning
  limits; canonical surfaces (`README.md`, packed `llms.txt`, `docs/README.md`,
  `docs/AGENT-SNIPPET.md`, `docs/CI.md`, `docs/COMPATIBILITY.md`,
  `docs/PRODUCT.md`, `docs/ARCHITECTURE.md`, `DESIGN.md`, ADR 0007,
  `docs/BACKLOG.md`, `docs/CHANGELOG.md` `[Unreleased]`, `docs/I18N.md`) were
  updated; `GLOSSARY.md` and `SECURITY.md` were checked and left unchanged
  (no new shared term/security model). Landed sibling docs/statuses
  (B-022/B-028/B-029/B-030, paper/footer/size-warning/sandbox facts) are
  preserved; B-027 is recorded resolved in the branch and stale absence claims
  are removed. `docs/DROP-IN-VALIDATION.md` host-row evidence, the manual
  reading-order/screen-reader audit (`manual-audit.md`) and the full gate
  (`gate-evidence.md`) record completed tasks 5.1–5.3.

## Focused test results

- `test/pdf/pdf-tagged.test.ts` + landed PDF API tests (`pdf.test.ts`,
  `pdf-format-s17`, `pdf-header-s18`, `pdf-paper`, `pdf-footer`, `pdf-sandbox`):
  7 files passed, **76 passed**.
- `test/cli/pdf-tagged-cli.test.ts` + landed CLI PDF/execute tests (including
  `cli-execute.test.ts` at 1,503 lines): 10 files passed, **163 passed**.
- Docs/capability/pin suite (`test/docs` + new tagged CLI/PDF/PIN tests):
  34 files passed, **624 passed | 1 skipped (625)**; includes
  `build-parity`, `display-uri-hardening-s9` (2,069 lines), `report-surfaces`,
  `render-characterization`, `package-pdf`, `cli-equivalence`,
  `capabilities`, `pdf-size-warning-api`, `pdf-sandbox`,
  `pdf-tagged-docs`, and all landed sibling docs guards.
- Chromium-only tagged e2e: `npx playwright test test/e2e/pdf-tagged.spec.ts
  --project=chromium --reporter=line` — **4 passed | 1 skipped** (the
  `TOLKIRA_PDF_SANDBOX_E2E=1` gated sandbox composition). Existing Chromium PDF
  specs (`pdf.spec.ts`, `pdf-paper.spec.ts`, `pdf-footer.spec.ts`,
  `pdf-sandbox.spec.ts`): **19 passed | 2 skipped** (existing gated sandbox
  cases).
- `npm run typecheck`, `npm run lint`, `npm run format:check`,
  `git diff --check`: green. `test/e2e/helpers.ts` 521 lines, new tests 612 / 938
  / 970 / 378 lines (within hard budgets).

## Measured CLI surface (built `dist/cli.js`, raw stream bytes)

| Invocation | Exit | Stream | Bytes | SHA-256 | vs baseline |
| --- | ---: | --- | ---: | --- | --- |
| `--help` | 0 | stdout | **4,168** | `8fb22b03970fdab8b2796c638005564668e42dc8e8e24fc82d1f3b5d037c968c` | +130 B (one new line) |
| bare usage (`[]`) | 2 | stderr | **4,168** | `8fb22b03970fdab8b2796c638005564668e42dc8e8e24fc82d1f3b5d037c968c` | +130 B (same usage) |
| `--version` | 0 | stdout | **7** | `dc24feb5bd35084d8ae32a4eafbec12352707d4662401fcbcc9bbd696cde77a9` | unchanged |
| `--capabilities` | 0 | stdout | **1,464** | `fa405b0483a90f8f23a6e55b3485968c8064d890998b377275e07ca0647f6e28` | unchanged, byte-identical |

`test/cli/cli-equivalence.test.ts` re-pins only the help/bare-usage rows;
`--version` and `--capabilities` keep the measured baseline pins. Capabilities
remain schema-1 byte-identical, free of `pdf-tagged`/`pdfTagged`/`modifiers`,
with `reportWarnMb: 10` shared-default prose, landed rejections and
`--capabilities --pdf-tagged` exit 2.

## Measured bundles, declarations and parity

Parity label:
`tagged-pdf over pdf-os-sandbox over pdf-size-warning over pdf-footer-text over
pdf-paper custom paper on 0.10.0 release on 0.9.0 baseline 2b57000`
(updated through `npm run parity:update -- "--baseline=..."`; keeps `0.9.0` and
`2b57000`).

| Bundle | Before | After | Ceiling (+2%) | Headroom | Growth |
| --- | ---: | ---: | ---: | ---: | ---: |
| `dist/cli.js` | 516,719 | **517,367** | 527,714 | 10,347 | +648 B / +0.125% |
| `dist/index.js` | 441,094 | **441,299** | 450,124 | 8,825 | +205 B / +0.046% |
| `dist/compat/cucumber-html-reporter.js` | 18,761 | 18,761 | 19,136 | 375 | 0 |
| `dist/compat/cucumber-html-reporter.cjs` | 300 | 300 | 306 | 6 | 0 |

Ceilings are `floor(measured * 1.02)`; no ceiling was raised manually above
the rule. `dist/cli.js` SHA-256
`a0796b0e77ce3a1cc636b4a26b9232063d8850ae4b7f6cded3ff6b46738d9832`;
`dist/index.js` SHA-256
`e3e7540c80bba1d06d606f9cb323317498e165bcd30fd571a252563c1f30b603`.

Counts unchanged: **83** declarations (82 `.d.ts` + 1 `.d.cts`), **90** dist
entries (87 non-map + 3 source maps), **106** tarball entries (19 non-dist).
Declaration manifest SHA-256 changed from `c86b8236…` to
`03fd803840993a52fee6e603494e4c61c10977c1af007c6dcd7bfe379b5ee289`.
Inspectable `parity.json` diff contains only the baseline label, manifest hash,
four changed declaration hashes and the cli/index bundle baselines/ceilings:

- `dist/pdf.d.ts`: 1,449 B, `689d7e5e9e29e6ed8f12dd4f427eb9fdc705cda6f125433df8dfcf2cefe74cf4` (was 1,343 B / `53167a13…`).
- `dist/cli/args.d.ts`: 2,448 B, `6fc162b5695e14761105ab7b67b636bb0e589044056cd6b3d4ed3da3a15e2adc` (was 2,416 B / `0838bb56…`).
- `dist/cli/options.d.ts`: 1,676 B, `98d4cc61851561f3a64e02f268914223fe45fe488900d02a79d6fad08a04de03` (was 1,651 B / `cb7ada56…`).
- `dist/cli/plan.d.ts`: 3,230 B, `dfd6715b5c07280837c6d08e7bf73cab40124f83506d8c8d641ddeae0afec63f` (was 3,121 B / `eacc0585…`).
- `dist/cli/execute.d.ts` stays 403 B / `6b5e1189…`.

Unchanged public/contract pins verified green: `dist/index.d.ts` `1a222efa…`,
compat `.d.ts`/`.d.cts` `cfc76693…`/`eaf9f492…`, report SHA-256 `eba3e404…`,
`REPORT_CSS`/`CLIENT_SCRIPT`/`BASELINE_CSS`/`BASELINE_SCRIPT` and generated
assets (232 keys × 2 locales, 46,394 B CSS, 17,487 B client + 3,353 B baseline),
`dist/display-path.d.ts` prefix `24047463`. `test/report/display-uri-hardening-s9.test.ts`
is line-neutral at 2,069 lines (manifest prefix and cli/index ceiling pins only).
`test/pdf/pdf-size-warning-api.test.ts` re-pins the measured `dist/pdf.d.ts` and
manifest hashes and keeps the additive `tagged` key in `PDF_OPTION_KEYS` and its
no size/warning-option guard. `test/tooling/package-pdf.test.ts` and
`test/tooling/report-surfaces.test.ts` needed no edits.

## Tagged vs untagged fixture measurement (Chromium)

Fixture `test/fixtures/messages/attachments-presentation.ndjson`, title
`Tagged size probe`, `--locale de`, built CLI on the installed Playwright
`1.66.1` / Chromium headless shell `161.0.8219.4` (temporary outputs removed):

- untagged: **111,447 B**, 0 structure markers (`/StructTreeRoot`, `/MarkInfo`,
  `/Marked true`, `/StructParents`, `/ParentTree`, `/StructElem` all 0).
- tagged: **141,442 B** (+29,995 B / **+26.9%**), markers: `/StructTreeRoot` 2,
  `/MarkInfo` 2, `/Marked true` 1, `/StructParents` 4, `/ParentTree` 3,
  `/StructElem` 248.

No size cap or compression was added; the landed advisory `--max-size` warning
fires above the threshold only. The Chromium e2e specs assert markers, page
count, MediaBox, insets, text/image parity, CLI/API parity, composition,
report HTML equality and zero network requests (4 passed | 1 gated skip).

## Packaging and dependency surface

- `npm run package:check`: PASS (`publint` and types green; tarball **106**
  entries).
- `git diff --exit-code -- package.json package-lock.json THIRD-PARTY-NOTICES.md`:
  empty (no dependency/metadata/file change).
- No new source/test root file (new tests live under `test/{pdf,cli,docs,e2e}/`),
  no new dist/tarball entry, `llms.txt` still in `files`, no generated/local
  artifact tracked, `git status` clean except intended docs/pin/evidence edits.
- Playwright's existing optional peer range `^1.65.0 || ^1.66.0` provides
  `tagged`; no new dependency or approval is needed.

## Red-test corrections (non-weakening)

Three Red-test corrections were needed for runtime/lint only; no assertion was
deleted, skipped, loosened or redirected:

1. `test/pdf/pdf-tagged.test.ts`: `expect(Buffer.from(tagged)).toEqual(large)`
   compared a `Buffer` with a plain `Uint8Array` (Vitest type inequality); it
   now compares `Buffer.from(large)` bytes. Byte content and all identity
   assertions (`buffer`/`byteOffset`/`byteLength`) stay intact.
2. `test/e2e/pdf-tagged.spec.ts`: the offline tagged heading assertion used the
   helper's naive `readPdf` text extractor, which inserts spaces between Tj
   runs in tagged PDFs (`T agged offline`); it now uses the spec's existing
   `compact()` whitespace-stripping helper, matching the other heading checks
   in the same spec.
3. `test/e2e/pdf-tagged.spec.ts`: both Promise executors returned
   `server.close(...)` (oxlint `no-promise-executor-return`); braces were added
   without changing the close behavior.

## Open items left for coordinator (5.4–5.6)

Completed 5.1–5.3 evidence is recorded in `manual-audit.md`, `gate-evidence.md`,
`docs/DROP-IN-VALIDATION.md` and the sections below.

- Blind review batch (5.4), fixer round/final contract verification (5.5) and
  pre-archive sibling gate (5.6).
- Coordinator updates/archives the tracking issue and change after merge and
  approval; no version bump, tag, stage, archive or publish was performed here.

## DROP-IN host validation (task 5.3, 2027-01-01)

Date: 2027-01-01. Branch `main`, HEAD `a8f96f1` (production code `96ab9c7`,
docs/pins `a8f96f1`; version stays `0.10.0`). Built artifact state used for
every row:
`dist/cli.js` **517,367 B**, SHA-256
`a0796b0e77ce3a1cc636b4a26b9232063d8850ae4b7f6cded3ff6b46738d9832` (ceiling
527,714 B); `dist/index.js` 441,299 B, SHA-256
`e3e7540c80bba1d06d606f9cb323317498e165bcd30fd571a252563c1f30b603`; built
compat `dist/compat/cucumber-html-reporter.js` 18,761 B, SHA-256
`8278d0da009fbfa8f4449246004c745c28acf9827300f95012be52a66df7df60` unchanged;
built CLI, not a packed tarball.

Host: Windows 11 Pro `10.0.26300` x64 (`win32`, build 26300), Node
`v26.15.1`, npm `12.2.3`, OpenSpec `2.5.0`, Playwright/`playwright-core`
`1.66.1`, Chromium headless shell `161.0.8219.4` (installed
`chromium_headless_shell-1260`; `chromium.launch({ headless: true })` reported
version `161.0.8219.4` and the DEBUG launch line showed
`ms-playwright\chromium_headless_shell-1260\chrome-headless-shell-win64\chrome-headless-shell.exe`;
`chromium.executablePath()` separately reports the installed full Chromium
build `ms-playwright\chromium-1260\chrome-win64\chrome.exe`).

Evidence root: `%TEMP%\tolkira-0110-tagged-pdf-hosts` (temporary; per-variant
outputs, copied `pdf-analysis.mjs` mirroring `readPdf` from
`test/e2e/helpers.ts`, `validate-tagged.mjs`, `sandbox-facts.json`,
`result-*.json`, merged `results.json`, and the sandbox were not committed and
the temporary root was removed after recording). No production code, tests,
scripts, pins or host repos were edited; this worker edited only
`docs/DROP-IN-VALIDATION.md` and this `evidence.md`; no commit was made by this
worker. Task 5.3 was subsequently ticked in `tasks.md` on integration
(`28efda4`).

### Host sandbox, offline peer install and run isolation

- Sandbox: `%TEMP%\tolkira-0110-tagged-pdf-hosts\sandbox`. An offline
  `npm install --offline --no-audit --no-fund --omit=dev` installed Tolkira's
  runtime dependencies plus the optional peer: **17 packages**, pinned
  `@cucumber/messages` `35.0.0`, `fast-xml-parser` `5.12.2`, `markdown-it`
  `15.3.0`, `playwright-core` `1.66.1` (cached registry tarballs; no network).
- The built `dist/` and `package.json` were copied into
  `sandbox\node_modules\tolkira`; the copy's `dist\cli.js` was **517,367 B** /
  SHA-256 `a0796b0e…` equal to the repo built CLI, and all runs used
  `node node_modules\tolkira\dist\cli.js` with cwd in the sandbox (never the
  repo); `node -e "console.log(require.resolve('playwright-core'))"` from the
  sandbox resolved `sandbox\node_modules\playwright-core\index.js` (inside the
  temp sandbox). Headless shell was reused from the shared pinned Playwright
  browser cache (`chromium_headless_shell-1260`, Chromium `161.0.8219.4`); no
  browser download was needed.
- All outputs stayed under
  `%TEMP%\tolkira-0110-tagged-pdf-hosts\<slug>`; scripts and results stayed in
  the temp root; no input file or host repo was modified (inputs hash-verified
  before and after; inputs read-only on disk). No artifacts, PDFs or
  screenshots were committed.

### Pinned host inputs (reused read-only, hash/byte-verified)

| Variant (row) | Pinned input path under `%TEMP%\tolkira-0.8.0-host-row*` | Bytes | Verified full SHA-256 |
| --- | --- | ---: | --- |
| `row1-story` (1) | `row1\artifacts\reporting_507f1f77bcf86cd799439011_1795375101243.json` | 9,782 | `6bf468020d7d59af5de1889ecb4a2f2149841b18c575c08592cbc59d8e11584c` |
| `row2-out-json` (2) | `row2\cases\cucumber-js-json\input\out.json` | 3,302 | `6a76cacc6a7119c2ab17832100cd4d9d15dd8ddaa013d24c8e21d0c693cebc66` |
| `row2-out-ndjson` (2) | `row2\cases\cucumber-js-ndjson\input\out.ndjson` | 9,974 | `765ba5049f56fef25fa3a88e64632a1b32090ed6d9d4c025cf3d729de31e1de6` |
| `row3-playwright` (3) | `row3\report-check\playwright.json` | 234,816 | `03ecec3b4156befa286560b4b8cb813cf352dbc532317573dd898b500a84de9b` |
| `row4-surefire` (4) | `row4\host\target\surefire-reports\` | 18 XML = 938,743 (36 files = 945,561) | sorted name/per-file-SHA aggregate `bbb609ad8245d443923e2ece8244cc128fef494a89df750a0dec4fc1dd459ba6` |
| `row5-cucumber` (5) | `row5\input\cucumber.json` | 14,774 | `186394cc85e5fb2100eee95b7b9af31b80b65e8b761e90d23da09b78c9c03095` |

All inputs matched and were byte-identical before and after every variant.
Host suites, Maven and Docker were not re-invoked because the pinned producer
artifacts are unchanged and were hash/byte-verified. The read-only landed
`%TEMP%\tolkira-0110-pdf-paper-hosts` baseline files were additionally verified
against their recorded hashes before comparison: each variant's `default.pdf`
matched the recorded `pdf-paper-size` default PDF SHA-256, each `report.html`
matched the recorded report SHA-256, and each `custom-100x150.pdf` matched the
recorded paper-host custom-paper SHA-256.

### Commands and run counts

From the sandbox cwd, with `<input>` the pinned variant input, `<dir>` =
`%TEMP%\tolkira-0110-tagged-pdf-hosts\<slug>`, and `--title "Host <PDF>"` on
every command:

1. `node node_modules\tolkira\dist\cli.js <input> --out <dir>\report.html --json --title "Host <PDF>"`;
2. `... --out <dir>\report-default.html --json --title "Host <PDF>" --pdf <dir>\default.pdf`;
3. `... --out <dir>\report-tagged.html --json --title "Host <PDF>" --pdf <dir>\tagged.pdf --pdf-tagged`;
4. `... --out <dir>\report-100x150.html --json --title "Host <PDF>" --pdf <dir>\paper-100x150.pdf --pdf-paper 100x150`;
5. `... --out <dir>\report-100x150-tagged.html --json --title "Host <PDF>" --pdf <dir>\paper-100x150-tagged.pdf --pdf-paper 100x150 --pdf-tagged`;
6. `... --out <dir>\report-footer-tagged.html --json --title "Host <PDF>" --pdf <dir>\footer-tagged.pdf --pdf-footer "Confidential Host <PDF>" --pdf-header --pdf-page-numbers --pdf-tagged`;
7. `... --out <dir>\report-sandbox-tagged.html --json --title "Host <PDF>" --pdf <dir>\sandbox-tagged.pdf --pdf-sandbox --pdf-tagged`.
8. Row 2 `out.json` only: `... --out <dir>\report-30x150.html --json --title "Host <PDF>" --pdf <dir>\narrow-30x150.pdf --pdf-paper 30x150`;
9. Row 2 `out.json` only: `... --out <dir>\report-30x150-tagged.html --json --title "Host <PDF>" --pdf <dir>\narrow-30x150-tagged.pdf --pdf-paper 30x150 --pdf-tagged`.

**44/44 CLI runs** across the six variants exited **0** with **0-byte stderr**
and stdout equal to the variant's recorded summary JSON bytes/SHA-256 (and to
its own baseline report `--json` stdout); every report file written by every
run matched the recorded baseline report bytes/SHA-256 and the baseline
`report.html`. `results.json`: six variants, `ok: true`, **0 failures**; no
`.tmp`, partial, extra or missing files (13 expected files per variant, 17 on
row 2 `out.json`); 38 PDFs generated and analyzed, every one valid
`%PDF-`/`%%EOF` with 12 mm insets within ±2 pt and zero leaks (`about:blank`,
`chrome://`, browser `Page N of M`, evidence root/output path/file name).

### Default baseline and tagged results

Recorded report/summary baseline (identical on every run and equal to the
landed baseline):

| Variant | Report HTML | JSON summary |
| --- | --- | --- |
| `row1-story` | 100,218 B / `5c646464819fdbc8c6b1cf1aadfcdb7ebc780c51962f3197b3282965746b9ea3` | 3,497 B / `114398c08b7d4c08b44d2e1ad646d67962aa44680823dfa70a1a040015dc542c` |
| `row2-out-json` | 82,041 B / `c0aec98983be648a0e60b88872fba85b210783b87a832bae06b594104bbdd3fb` | 2,191 B / `d0dc05eab64977110303130cc2db370650ad25d0c878f785b6906b93d28ea306` |
| `row2-out-ndjson` | 82,317 B / `0f6229f34244b37997289d4d1dd26ba75ece4a51ea34938a0557398394d99d8a` | 2,191 B / `d0dc05eab64977110303130cc2db370650ad25d0c878f785b6906b93d28ea306` |
| `row3-playwright` | 292,553 B / `c24e818c100b40c13d62b5662e47eb60e9c64a3cd0141758f4ef496c1c570e8e` | 73,582 B / `ffcf5697e8b6fd8b86f09ecd18ee1bee22a8a0c0b6f9299f0c4bfb292e419623` |
| `row4-surefire` | 287,654 B / `100bc0b629e848693e957fabad341867e0bf38a662b7afcfd9ce4fc31f13eee7` | 44,080 B / `77559d167e158acc11d26b5575c346502935d79971f1a2c53fa19d9290ddfb2b` |
| `row5-cucumber` | 104,768 B / `9dd4494e83c6e07a8916fe1ce260dc2d30820a26691f6a252d6f6b7d83482d97` | 11,166 B / `808c41c04c084a52d22acfc7f2dbb335fbf803783359e942fa61668ecdbce212` |

Default A4 PDFs matched the read-only landed paper-host baseline PDFs on byte
length, pages/images, MediaBox 595.91998×842.88 pt, insets (left/bottom
33.74999859375 pt, right 34.18171540576202 pt, top 34.14564969726598 pt; within
±2 pt of 34.0157 pt), raw extracted text/page texts byte-for-byte, and had zero
structure markers. Tagged A4 PDFs had markers `/StructTreeRoot`,
`/MarkInfo` with `/Marked true` (verified `/MarkInfo <<... /Marked true>>`),
`/StructParents`, `/ParentTree`, `/StructElem`, the same pages/MediaBox/insets/
images and whitespace-normalized whole/per-page text as default (raw extracted
text also equal for these variants), and larger bytes. Chromium PDF SHA-256 is
non-deterministic and was recorded for information only, not asserted.

| Variant | Default A4 PDF (bytes · pages/images · MediaBox · text SHA-256) | Tagged A4 PDF (bytes · +Δ · pages/images · MediaBox · text SHA-256) | Tagged marker counts (TreeRoot/MarkInfo/Marked true/StructParents/ParentTree/StructElem) |
| --- | --- | --- | --- |
| `row1-story` | 124,538 B · 5/2 · A4 · `fe386af7dfa9a74878191b8a1e696b9dbb9a074e78ba3523b1f8fe7cbd0e3128` | 167,568 B · +43,030 (+34.6%) · 5/2 · A4 · same | 2/2/1/5/3/353 |
| `row2-out-json` | 117,264 B · 4/1 · A4 · `a6d9541072ec2f1d128c6d6205e6df78502ee5bae5cfad526142e22ef3e90b9e` | 148,236 B · +30,972 (+26.4%) · 4/1 · A4 · same | 2/2/1/4/3/258 |
| `row2-out-ndjson` | 118,027 B · 4/1 · A4 · `6fa67af5cbbf3a029da72e7ba9e04b9566c790badd33f5c9c14444caed1952e4` | 151,218 B · +33,191 (+28.1%) · 4/1 · A4 · same | 2/2/1/4/3/278 |
| `row3-playwright` | 286,131 B · 45/0 · A4 · `8dd438c27c96f3218a93d2d67781b4956aee5443d61598f832e003184fe1a58f` | 689,000 B · +402,869 (+140.8%) · 45/0 · A4 · same | 2/2/1/45/3/3371 |
| `row4-surefire` | 363,256 B · 63/0 · A4 · `aa29b2aaa97f0f29dc5fe7f90958154e27006725b77435c506fbd78ee9a092b3` | 640,301 B · +277,045 (+76.3%) · 63/0 · A4 · same | 2/2/1/63/3/2222 |
| `row5-cucumber` | 148,942 B · 10/0 · A4 · `3520aeea2885d4f912154864615e3bd6371390c0d400220101904db873ba10c6` | 249,748 B · +100,806 (+67.7%) · 10/0 · A4 · same | 2/2/1/10/3/824 |

Default marker counts were `0/0/0/0/0/0` on all six variants and `/MarkInfo
/Marked true` was absent; archive text markers from the landed host record were
present in every default/tagged PDF (`Login`/`Locked account`; `Inline
screenshot evidence`/`Failing scenario with a screenshot`; `logged-in
chrome`/`Manage List Pages Require Authentication`;
`org.springframework.samples.petclinic.MySqlIntegrationTests`/`findAll`;
`Basic Arithmetic`/`Addition`). No tagged PDF reached the default 10 MB
advisory warning threshold, so all runs had empty stderr (no size warning);
warning composition is covered by the landed neighbor tests and e2e fixture
spec.

### Landed sibling options preserved with `--pdf-tagged`

- **`--pdf-paper 100x150` (all six variants, untagged/tagged pair):** untagged
  matched the landed paper-host baseline `custom-100x150.pdf` in
  shape/pages/images/normalized text and byte lengths; tagged pair had identical
  pages/images/MediaBox 283.91998×426 pt/insets (left/bottom 33.75 pt, right
  34.1817 pt, top 34.2656 pt)/normalized text as untagged, markers present only
  in tagged, untagged zero markers. Pages/images match paper host baseline
  12/2, 10/1, 10/1, 141/0, 233/0, 24/0. Byte pairs: 133,513->176,185;
  125,470->155,904; 125,139->157,835; 405,812->819,192; 547,676->844,771;
  167,451->270,386 B. Normalized text SHA-256 (same untagged/tagged):
  `2a92595c…`/`473e8d6b…`/`4ad3aeb5…`/`e7f0beb2…`/`71fb993e…`/`76c227cc…`.
  Tagged marker counts (TreeRoot/MarkInfo/Marked true/StructParents/
  ParentTree/StructElem): 2/2/1/12/3/341; 2/2/1/9/3/246; 2/2/1/10/3/266;
  2/2/1/140/3/3348; 2/2/1/233/3/2143; 2/2/1/24/3/826.
- **`--pdf-paper 30x150` (row 2 `out.json` only, untagged/tagged pair):**
  untagged 131,634 B and tagged 164,214 B, both **40 pages / 1 image** (matches
  the landed narrow host record), MediaBox **85.919998×426 pt**, insets
  left/bottom 33.75 pt, right 34.2052 pt, top 34.2891 pt (within ±2 pt of 12 mm),
  same normalized text SHA-256 `267ad8545ccd18b0f77d1a252127f3064a5fc759359f4993960d9605501ed4c6`;
  untagged zero markers, tagged markers 2/2/1/38/3/221 + `/Marked true`.
  This is the documented narrow-paper accepted limit, not broad narrow coverage.
- **`--pdf-footer "Confidential Host <PDF>" --pdf-header --pdf-page-numbers
  --pdf-tagged` (all six, A4):** pages/images equal default; per-page normalized
  text was exactly
  `<default page text>Host<PDF>ConfidentialHost<PDF><N>/<M>` on every page
  (header title, literal footer text and page number present once; no
  `&lt;`/`&gt;` double-escaping; no browser footer/path leak); markers present;
  report/summary unchanged. Bytes/pages: 185,695/5, 165,882/4, 168,873/4,
  714,369/45, 668,931/63, 270,568/10; marker counts 2/2/1/5/3/353,
  2/2/1/4/3/258, 2/2/1/4/3/278, 2/2/1/45/3/3371, 2/2/1/63/3/2222,
  2/2/1/10/3/824; footer-composed normalized text SHA-256:
  `1c0ba283…`, `62f23e6d…`, `0a559f56…`, `1b474820…`, `972fd9f2…`, `3d349768…`.
- **`--pdf-sandbox --pdf-tagged` (all six, Windows OS sandbox):** every run
  exited 0 with empty stderr, identical pages/MediaBox/insets/images and
  normalized text as its default PDF, markers present, report/summary equal to
  baseline; byte sizes equal the tagged A4 sizes (167,568; 148,236; 151,218;
  689,000; 640,301; 249,748 B); no fallback/retry observable (single run, exit 0
  with sandbox requested; the landed sandbox proof/negative control remains
  `pdf-os-sandbox/sandbox-evidence.md`).
- Report HTML and `--json` summary bytes/SHA-256 were unchanged by every
  composition flag and stayed equal to baseline; all outputs/inputs clean as
  above.

### Limitations and readiness

- Built `dist/cli.js` in a temporary sandbox copy, not a packed tarball; host
  suites, Maven and Docker were not re-invoked and pinned native 0.8.0 inputs
  were reused and hash-verified; host inputs are English (German/API parity is
  covered by the e2e fixture specs). Chromium-only on Windows (Windows OS
  sandbox path); the Linux non-root sandbox proof is separate in
  `pdf-os-sandbox/sandbox-evidence.md`.
- `--pdf-tagged` is best-effort Chromium structure on supported
  Playwright/Chromium versions, not a PDF/UA, WCAG or Section 508 compliance
  claim, with no guarantee of complete/correct reading order, alt text,
  headings, lists, tables, links, attachments or screen-reader behavior and no
  automatic report-HTML remediation; manual reading-order/screen-reader
  validation remains required (task 5.1 evidence). An engine that accepts but
  ignores `tagged` is not runtime-detected (Tolkira parses no PDF structure),
  and marker assertions apply to the supported versions pinned above.
- Chromium PDF SHA-256 is not byte-deterministic across launches (metadata/IDs);
  shape/pages/MediaBox/insets/images/byte lengths/normalized text were compared,
  never cross-run hashes. Default baseline was compared against the read-only
  landed `pdf-paper-size` host default PDFs and recorded baseline values, not a
  fresh pre-change Chromium render. Narrow `30x150` composition was run only on
  row 2 `out.json`; host tagged files stayed below the default 10 MB warning
  threshold so host runs did not emit the advisory `--max-size` warning; no host
  screenshots/browser smoke were re-run for this PDF-focused row (report HTML
  bytes unchanged; three-engine e2e gate covers browsers); temporary evidence
  root removed and no host artifacts/screenshots/local paths committed.
- **Readiness:** task 5.3 host-row checks are **PASS on all five rows / six
  variants**; recorded in `docs/DROP-IN-VALIDATION.md` and here. `tasks.md` was
  not edited by this worker (task 5.3 was subsequently ticked at integration,
  `28efda4`); no commit by this worker, push, tag, stage, archive or publish was
  performed.
