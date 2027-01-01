# Implementation evidence — pdf-os-sandbox (B-029, issue #51)

Date: 2027-01-01. Branch `main`, implementation-start HEAD `1f38c60`
(`docs(openspec): record pdf-os-sandbox PIR/DXR PASS and task 1.3 (B-029)`),
with the TDD-Red tests from `red-run.md` uncommitted in the working tree. Host:
Windows `win32`/x64, Node `v26.15.1`, npm `12.2.3`, Vitest `5.1.2`,
Playwright/`playwright-core` `1.66.1`. Tasks 3.1–4.4 implemented and
verified; tasks 5.1–5.5 are complete and verified (5.1–5.3 in
`sandbox-evidence.md`, 5.4 host rows below and in `docs/DROP-IN-VALIDATION.md`,
5.5 in `gate-evidence.md`). Tasks 6.x remain coordinator-open (reviews,
pre-archive rebase, handover, archive, release). `baseline-evidence.md` is
preserved unchanged; `red-run.md` keeps its Red-time record with line counts
marked historical.

## Implementation summary

- **3.1 `src/pdf.ts`:** added `chromiumSandbox?: boolean` to `PdfOptions`
  (`/** Enable the Chromium OS sandbox; off by default. */`) after `footer`;
  non-boolean values reject with `Invalid chromiumSandbox: use true or false.`
  before `loadChromium()`; omitted/`false` launches exactly `{ headless: true }`
  with no `chromiumSandbox` key; `true` launches exactly
  `{ headless: true, chromiumSandbox: true }` once; the single launch's
  missing-browser error keeps `INSTALL_GUIDANCE`; other sandboxed launch
  failures use the fixed one-line `SANDBOX_GUIDANCE` with `{ cause: error }`
  (non-root, Linux sandbox support/user namespaces, container, omit option; no
  raw detail); no retry/fallback; print/HTML/wait/bytes/close/call-order and
  landed sibling options unchanged; default no-sandbox failure path unchanged.
- **3.2 CLI plumbing:** `src/cli/args.ts` adds boolean `pdf-sandbox`;
  `src/cli/options.ts` adds `CliOptions.pdfSandbox?: boolean`, the
  `--pdf-sandbox requires --pdf` presence check (after the empty `--pdf` path
  check and before reads/writes), parse-error one-lining naming the option, and
  `pdfSandbox: true` only when enabled; `src/cli/plan.ts` adds
  `CliPlan.pdfSandbox?: boolean` only when enabled; `src/cli/execute.ts`
  `writePdf` guard uses `sandbox === undefined` (i.e. treats
  `sandbox !== undefined` as enabled) alongside `timeoutMs`, `format`, `paper`,
  `footer`, `header`, `pageNumbers` (never `title`) and forwards
  `chromiumSandbox: true` only when enabled; `src/cli.ts` adds the help line
  after `--pdf-footer`:
  `      --pdf-sandbox    Launch Chromium with the OS sandbox (no silent fallback); off by default, needs --pdf`.
  `src/cli/capabilities.ts` untouched; capabilities stays 1,464 B /
  `fa405b04…` and rejects `--capabilities --pdf-sandbox` with the
  capabilities-alone message.
- **3.3 evidence:** focused API/CLI suites, the gated Chromium sandbox smoke on
  this Windows host (`TOLKIRA_PDF_SANDBOX_E2E=1`, non-Chromium skip intact) and
  the unchanged `test/e2e/pdf.spec.ts` matrix on Chromium all passed; details
  below.
- **4.1 docs:** updated every canonical current-doc surface (`README.md`,
  `llms.txt`, `docs/README.md`, `docs/AGENT-SNIPPET.md`, `docs/PDF.md`,
  `docs/AGENT-INTERFACE.md`, `docs/CI.md`, `docs/COMPATIBILITY.md`,
  `docs/LIMITATIONS.md`, `docs/PRODUCT.md`, `docs/ARCHITECTURE.md`, `DESIGN.md`,
  `docs/BACKLOG.md`, `docs/DROP-IN-VALIDATION.md` pending-row note,
  `docs/adr/0007-optional-pdf-engine.md`, `SECURITY.md`, `docs/CHANGELOG.md`
  `[Unreleased]`) per D3/D4. Default stays `chromiumSandbox: false`
  (`--no-sandbox`) with CSP + escaped-attachment boundary and container/VM
  advice; opt-in `--pdf-sandbox`/`chromiumSandbox: true` is defense-in-depth
  with no silent fallback, root/container limits, Linux sandbox support (user
  namespaces/verified host-supported mechanism and runtime/seccomp policy),
  Windows/macOS OS sandbox, and provisional SUID-helper wording not presented as
  available until the non-root Linux proof (task 5.1; later updated to the
  verified no-SUID-helper wording per `sandbox-evidence.md`). `PdfOptions`
  sentences in `docs/PDF.md` and `docs/AGENT-INTERFACE.md` were reworded to drop
  `is unchanged`/`unchanged` while retaining "adds no size or warning option",
  silent `renderPdf` and CLI-only warning. `GLOSSARY.md` and `docs/I18N.md`
  needed no edit (stale-list/term checks clean; existing "PDF size warning" term
  preserved). Landed paper/footer/header/page-number/size-warning facts and
  resolved B-022/B-028/B-030 entries preserved; B-029 resolved in BACKLOG/ADR.
  At task 4.1 time, `docs/DROP-IN-VALIDATION.md` recorded only that the
  `--pdf-sandbox` host-row check was pending task 5.4 (not 5.2); no host row
  result was claimed then. Task 5.4 later replaced that pending note with the
  host-row record below.
- **4.2 help pin:** `--help` and bare usage are both 4,038 B / SHA-256
  `4cd58bbcfbe0da0ae3cd18f971c90ff36598043235a58f2444e405ce2ff366a7`
  (baseline 3,929 B / `22252241…`; +109 B from the single new `--pdf-sandbox`
  help line after `--pdf-footer`, landed sibling lines/order and `--max-size`
  unchanged). `--version` stays 7 B / `dc24feb5…`, `--capabilities` stays
  1,464 B / `fa405b04…`; `test/cli/cli-equivalence.test.ts` updated only those
  two help/usage pins and verified the help diff vs baseline is the one new
  line.
- **4.3 parity re-pin:** ran `npm run build` and guarded
  `npm run parity:update -- "--baseline=pdf-os-sandbox over pdf-size-warning over
  pdf-footer-text over pdf-paper custom paper on 0.10.0 release on 0.9.0 baseline
  2b57000"`. Diff vs the landed `pdf-size-warning` fixture is limited to:
  baseline label; declaration manifest hash; `dist/pdf.d.ts`,
  `dist/cli/args.d.ts`, `dist/cli/options.d.ts`, `dist/cli/plan.d.ts` hashes;
  `dist/cli.js` and `dist/index.js` `preChangeBytes`/`ceilingBytes`. Public
  declaration hashes, report hash, counts, compat bundles and
  `dist/cli/execute.d.ts` are unchanged (measured and equal to baseline).
- **4.4 packaging:** `npm run package:check` passed (publint good, tarball 106
  entries, attw only the pre-existing ignored node10 compat resolution),
  `git diff --exit-code -- package.json package-lock.json
  THIRD-PARTY-NOTICES.md` exited 0; no new source/dist/tarball/declaration entry
  and no catalog/client/CSS change.

## Test defect corrected (transparent record)

The TDD-Red help assertions in `test/cli/pdf-sandbox-cli.test.ts:391` and
`test/docs/pdf-sandbox-docs.test.ts:214` used `/^\s*--email <file>\b/`; a word
boundary after `>` before a space cannot match any valid help line (current or
baseline), making the intended "email line after `--pdf-sandbox`" assertion
unsatisfiable. Changed only the boundary to `/^\s*--email <file>(?=\s|$)/` in
both files; the assertion's semantics (exactly one email help line after the
sandbox line) are unchanged, not weakened. No other Red assertion was edited
except the sanctioned measured pins/title in
`test/pdf/pdf-size-warning-api.test.ts` (task 4.3).

## Measured CLI surface (post-change)

Measured from the fresh `npm run build` tree (`node dist/cli.js`):

| Invocation | Exit | Stream | Bytes | SHA-256 |
| --- | ---: | --- | ---: | --- |
| `--help` | 0 | stdout | **4,038** | `4cd58bbcfbe0da0ae3cd18f971c90ff36598043235a58f2444e405ce2ff366a7` |
| bare usage (`[]`) | 2 | stderr | **4,038** | `4cd58bbcfbe0da0ae3cd18f971c90ff36598043235a58f2444e405ce2ff366a7` |
| `--version` | 0 | stdout | **7** | `dc24feb5bd35084d8ae32a4eafbec12352707d4662401fcbcc9bbd696cde77a9` |
| `--capabilities` | 0 | stdout | **1,464** | `fa405b0483a90f8f23a6e55b3485968c8064d890998b377275e07ca0647f6e28` |

- `--capabilities` stays schema 1, byte-identical to baseline, free of
  `pdf-sandbox`/`pdfSandbox`, and rejects `--capabilities --pdf-sandbox` with
  exit 2 and the capabilities-alone message; AGENT-INTERFACE JSON block stays
  byte-equal.

## Measured bundles, declarations and parity fixture

| Surface | Bytes | Ceiling | Headroom | SHA-256 |
| --- | ---: | ---: | ---: | --- |
| `dist/cli.js` | **516,719** (+1,157 vs 515,562) | 527,053 (`floor(1.02×)`) | 10,334 | `c37980d5abb0f231b76c187bd9e97c3baa247e849ff4fa8da2bf500fc1e8d7bc` |
| `dist/index.js` | **441,094** (+669 vs 440,425) | 449,915 (`floor(1.02×)`) | 8,821 | `f218bdf605cdb17a2df0b98b4a22ceb738ce40aef59b8b3105ea30814f009bde` |
| `dist/compat/cucumber-html-reporter.js` | 18,761 (unchanged) | 19,136 | 375 | `8278d0da009fbfa8f4449246004c745c28acf9827300f95012be52a66df7df60` |
| `dist/compat/cucumber-html-reporter.cjs` | 300 (unchanged) | 306 | 6 | `9b06de9cca8471d62d8e13a3cde0848f6149ce7f97b48301f36f85de0aa32f64` |

Ceilings are the fixture values (`floor(preChangeBytes * 1.02)`), never raised
manually. Counts unchanged: **83 declarations** (82 `.d.ts` + 1 `.d.cts`),
**90 dist entries**, **106 tarball entries**; source maps and shebang unchanged.
Declaration manifest SHA-256:
`c86b8236827edd98a0136b375d62b752f6a32688a59fbf9ea8b23e27f6653968` (was
`6c30b2d7…`).

Changed declaration hashes (fixture and built match):
- `dist/pdf.d.ts` 1,343 B
  `53167a13741f020bb8c50655e6edda7a8a4e6c47ea5bf247c44eb677605c8d8b`
  (adds `chromiumSandbox?: boolean`; keeps landed `paper`/`footer`/header/
  page-number fields).
- `dist/cli/args.d.ts` 2,416 B
  `0838bb56dae7c43bc00f9327cad300bf90c6e8d3b9790617790944c93dd20bcd`
  (adds `'pdf-sandbox'`; keeps landed paper/footer option types).
- `dist/cli/options.d.ts` 1,651 B
  `cb7ada56924ef32dcde512a200af7331e957f9cecdfc64aa38cbf72dd4645a12`
  (adds `pdfSandbox?`; keeps landed `pdfPaper?`/`pdfFooter?`).
- `dist/cli/plan.d.ts` 3,121 B
  `eacc0585583c1aba2f817d65cbd1c70361bdea7719f1dac70866e0d1878d52c6`
  (adds `pdfSandbox?`; keeps landed `pdfPaper?`/`pdfFooter?`).
- Unchanged: `dist/cli/execute.d.ts` 403 B
  `6b5e1189fdcff9c220a010444c4f212800e1715a9e5f0fe821533d4675517de0`;
  public hashes `dist/index.d.ts` 1,684 B `1a222efa…`,
  `dist/compat/cucumber-html-reporter.d.ts` 453 B `cfc76693…`,
  `dist/compat/cucumber-html-reporter.d.cts` 466 B `eaf9f492…`.
- Parity report fixture hash unchanged:
  `eba3e40494b60c50c1ff557daa2191e91156ba9d7ebe24810582d946563b79a3`;
  parity baseline label:
  `pdf-os-sandbox over pdf-size-warning over pdf-footer-text over pdf-paper
  custom paper on 0.10.0 release on 0.9.0 baseline 2b57000`.
- Pins updated: `test/tooling/build-parity.test.ts`
  (`EXPECTED_MANIFEST_SHA256`, cli/index `expectedPreChangeBytes`);
  `test/report/display-uri-hardening-s9.test.ts` (manifest prefix `c86b8236`,
  cli ceiling `527_053`, index ceiling `449_915`; line count stays **2,069**);
  `test/cli/cli-equivalence.test.ts` (help/bare usage 4,038 B / `4cd58bbc…`);
  `test/pdf/pdf-size-warning-api.test.ts` (measured `pdf.d.ts`/manifest pins +
  title; keys/no-size-guard already updated by TDD-Red, kept intact).
  `test/tooling/package-pdf.test.ts` needed no pin change (built declaration
  guard green after build; public hash unchanged). No landed sibling pin or
  option was dropped. `docs/DESIGN.md`/`docs/ARCHITECTURE.md` only carry
  historical slice bundle measurements, not a current parity baseline, so no
  recorded bundle-size value there needed updating.

## Focused test runs (post-change)

- API/CLI focused batch:
  `npx vitest run test/pdf test/cli/pdf-sandbox-cli.test.ts test/cli/cli-equivalence.test.ts test/cli/capabilities.test.ts test/cli/pdf-header-cli-s18.test.ts test/cli/pdf-format-cli-s17.test.ts test/cli/pdf-paper-cli.test.ts test/cli/pdf-footer-cli.test.ts test/cli/pdf-size-warning.test.ts test/cli/pdf-size-warning-order.test.ts test/cli/cli-pdf.test.ts test/cli/cli-plan-options.test.ts test/cli/cli-options-execute.test.ts test/cli/cli-execute.test.ts`
  — **20 files passed, 329 passed | 1 skipped (330 tests)** (the skip is the
  existing POSIX-only mode test on Windows).
- Parity/pins/docs batch (`build-parity`, `package-pdf`,
  `display-uri-hardening-s9`, `report-surfaces`, `pdf-size-warning-api`,
  `cli-equivalence`, `capabilities`, `pdf-sandbox-docs`) — **8 files passed,
  431 passed | 1 skipped (432 tests)**.
- `npx vitest run test/docs` — **22 files passed, 150 passed**.
- `npx vitest run test/docs/pdf-sandbox-docs.test.ts
  test/docs/pdf-format-docs-s17.test.ts test/docs/pdf-header-docs-s18.test.ts
  test/docs/pdf-paper-docs.test.ts test/docs/pdf-footer-docs.test.ts
  test/docs/pdf-size-warning-docs.test.ts test/docs/agent-interface-docs.test.ts`
  — **7 files passed, 40 passed**.
- Gated Chromium sandbox e2e:
  `TOLKIRA_PDF_SANDBOX_E2E=1 npx playwright test test/e2e/pdf-sandbox.spec.ts --project=chromium --reporter=line`
  — **1 passed, 1 skipped** (positive smoke passed on Windows: valid A4 PDF,
  12 mm insets, embedded screenshots, German archive text, report kept, no
  temporary files; negative control skipped because the gate is `1`, not
  `negative`). Non-Chromium projects skip even when enabled (covered by the
  Red run; test unchanged).
- Default PDF matrix:
  `npx playwright test test/e2e/pdf.spec.ts --project=chromium --reporter=line`
  — **7 passed** (unchanged default unsandboxed path); unused
  `test-results/` generated by Playwright removed.
- `npm run typecheck` — passed before docs edits; `npm run format:check` — all
  453 files clean after edits.
- `npm run package:check` — passed; tarball **106 entries**, publint
  `All good!`.
- `git diff --exit-code -- package.json package-lock.json
  THIRD-PARTY-NOTICES.md` — exited 0.
- `npm run hygiene` and `git diff --check` — run before the local commit; no
  bypass.

## Later verification tasks (5.x complete; 6.x open)

At the time of the 3.x/4.x implementation record above, tasks 5.1–5.5 were
still open. They are now complete and verified:

- Task 5.1 non-root Linux sandbox proof and 5.2 root/sandbox-restricted
  negative control recorded in `sandbox-evidence.md` (verified unprivileged
  user namespaces with a permitting runtime/seccomp policy; the Chromium
  headless shell ships no SUID helper and current docs carry no SUID-helper
  availability claim). Task 5.3 Windows/macOS behavior record in
  `sandbox-evidence.md` (Windows rerun passed; macOS not run, no host
  available, expected behavior noted as unverified; supplementary only).
- Task 5.4 DROP-IN host rows recorded in the section below and
  `docs/DROP-IN-VALIDATION.md`; task 5.5 full local gate recorded in
  `gate-evidence.md`.
- Tasks 6.x (reviews, pre-archive sibling rebase, final handover/archive/
  release) remain coordinator-open. No push/tag/stage/archive/publish; no
  `openspec/specs/**` or sibling change edits; no dependency/tooling changes.

## DROP-IN host validation (task 5.4, 2027-01-01)

Date: 2027-01-01. Branch `main`, HEAD
`daff065` (production code `596df0e` + docs/parity `dcb8b11`; `daff065` is the
test-only type-aware lint fix in the sandbox tests; clean tracked tree before
these docs edits). Host: Windows 11 Pro `10.0.26300` x64 (`win32`, version
`10.0.26300.10251`), Node `v26.15.1`, npm `12.2.3`,
Playwright/`playwright-core` `1.66.1`, Chromium headless shell `161.0.8219.4`
(installed `chromium_headless_shell-1260`). Built artifact state (same build as
`dcb8b11`; `daff065` changed tests only): `dist/cli.js` **516,719 B** (SHA-256
`c37980d5abb0f231b76c187bd9e97c3baa247e849ff4fa8da2bf500fc1e8d7bc`, ceiling
527,053 B), `dist/index.js` 441,094 B (SHA-256
`f218bdf605cdb17a2df0b98b4a22ceb738ce40aef59b8b3105ea30814f009bde`), built
compat `dist/compat/cucumber-html-reporter.js` 18,761 B (SHA-256
`8278d0da009fbfa8f4449246004c745c28acf9827300f95012be52a66df7df60`, unchanged),
compat CJS 300 B unchanged; built CLI, not a packed tarball.

Evidence root: `%TEMP%\tolkira-0110-pdf-os-sandbox-hosts` (temporary; per-variant
outputs, copied `pdf-analysis.mjs` mirroring `readPdf` from
`test/e2e/helpers.ts`, `validate-host-rows.mjs` and `results.json` not
committed; temporary root removed after recording). Host inputs were reused
read-only on disk; host repos were not modified; no production code, tests,
scripts or pins were edited for this record; no generated PDFs/reports/artifacts
were committed.

### Protocol, pinned inputs, commands and result

All five required rows from `docs/DROP-IN-VALIDATION.md` (rows 1–5), six input
variants (row 1 Seed-Test story JSON, row 2 `out.json` and `out.ndjson`, row 3
Playwright JSON, row 4 Surefire directory, row 5 Cucumber-JSON), ran on the
built `dist/cli.js` with the pinned 0.8.0 host inputs reused read-only from
`%TEMP%\tolkira-0.8.0-host-row1` through `%TEMP%\tolkira-0.8.0-host-row5`.
**Host suites, Maven and Docker were not re-invoked because the pinned producer
artifacts are unchanged**; inputs were hash/byte-verified before each run and
re-checked unchanged after (row 4 directory counts/sizes included). Input
verification:

| Variant | Pinned input | Bytes | Verified SHA-256 |
| --- | --- | ---: | --- |
| `row1-story` | `row1\artifacts\reporting_507f1f77bcf86cd799439011_1795375101243.json` | 9,782 | `6bf468020d7d59af5de1889ecb4a2f2149841b18c575c08592cbc59d8e11584c` |
| `row2-out-json` | `row2\cases\cucumber-js-json\input\out.json` | 3,302 | `6a76cacc6a7119c2ab17832100cd4d9d15dd8ddaa013d24c8e21d0c693cebc66` |
| `row2-out-ndjson` | `row2\cases\cucumber-js-ndjson\input\out.ndjson` | 9,974 | `765ba5049f56fef25fa3a88e64632a1b32090ed6d9d4c025cf3d729de31e1de6` |
| `row3-playwright` | `row3\report-check\playwright.json` | 234,816 | `03ecec3b4156befa286560b4b8cb813cf352dbc532317573dd898b500a84de9b` |
| `row4-surefire` | `row4\host\target\surefire-reports\` | 18 XML = 938,743 (36 files = 945,561) | count/sum verified |
| `row5-cucumber` | `row5\input\cucumber.json` | 14,774 | `186394cc85e5fb2100eee95b7b9af31b80b65e8b761e90d23da09b78c9c03095` |

Commands per variant (all with `--title "Host <PDF>"` to match the landed
sibling host-row baseline; outputs written inside the temporary evidence root;
`<input>` is the variant input path above):

1. baseline report and summary:
   `node dist/cli.js <input> --out report.html --json`;
2. default PDF:
   `node dist/cli.js <input> --out report-default.html --pdf default.pdf --json`;
3. opt-in sandbox PDF:
   `node dist/cli.js <input> --out report-sandbox.html --pdf sandbox.pdf --json --pdf-sandbox`;
4. fixed-clock email check from built `dist/index.js`:
   `renderEmail(parsedSummary, { title: 'Host email', reportName: 'report.html', now: new Date('2026-11-20T09:30:00.000Z') })`
   on the parsed `--json` summary stdout of each variant.

`results.json`: **0 failures** across all six variants. All 18 CLI runs exited 0
with empty stderr. Every variant output directory contained exactly five
expected files (`report.html`, `report-default.html`, `default.pdf`,
`report-sandbox.html`, `sandbox.pdf`) with no `.tmp`, partial or extra files.

Default `--pdf` was compared against the recorded baseline: the recorded
implementation-start `pdf-size-warning` host record (HEAD `259f61a`, same tree
as implementation start) and the recorded default A4 PDFs and report HTML from
the landed `pdf-paper-size` host row (`%TEMP%\tolkira-0110-pdf-paper-hosts`,
generated at `3e8de19`, same default tree as implementation start) read
read-only. Every default PDF was valid (`%PDF-`/`%%EOF`) with A4 MediaBox
**595.91998×842.88 pt** and content insets left/bottom **33.75 pt**, right
**34.1817 pt**, top **34.1456 pt** (12 mm nominal 34.0157 pt; all within ±2 pt
and within 0.05 pt of the baseline PDF insets). Page count, image count,
MediaBox, insets, byte length and normalized extracted text (whole text and
per-page) matched the recorded baseline PDF exactly on every variant; Chromium
PDF SHA-256 is not byte-deterministic across launches and was recorded for
information only, never asserted equal.

| Variant (row) | Report HTML | JSON summary | Fixed-clock email | Default A4 PDF (bytes · pages/images · normalized text SHA-256 · PDF SHA-256 info) | Sandbox PDF (bytes · pages/images · text SHA-256 · PDF SHA-256 info) | Outputs |
| --- | --- | --- | --- | --- | --- | ---: |
| `row1-story` (1) | 100,218 B / `5c646464819fdbc8c6b1cf1aadfcdb7ebc780c51962f3197b3282965746b9ea3` | 3,497 B / `114398c08b7d4c08b44d2e1ad646d67962aa44680823dfa70a1a040015dc542c` | 4,929 B / `6c807ba61f69361af08d996ac6257968031c59b0a154a7675d39343b46f9433a` | **124,538** · 5/2 · `f4d4dd4555910bb909ffe7a3b213f401eaa7e4d2b8c2cae0d419741919961f62` · `630c5de1b496…` | **124,538** · 5/2 · `f4d4dd455591…` · `f84800d4f6f8…` | 5 |
| `row2-out-json` (2) | 82,041 B / `c0aec98983be648a0e60b88872fba85b210783b87a832bae06b594104bbdd3fb` | 2,191 B / `d0dc05eab64977110303130cc2db370650ad25d0c878f785b6906b93d28ea306` | 4,963 B / `b6b4a9c86287b7cb326452b62bc7ea93ef3a31bb22ee9111f0df2cfcc2f75995` | **117,264** · 4/1 · `f9bf521ddee14ac755515fbc303ee352905c1b848bd096e6e16af9c1ea71b9f7` · `c9621f593308…` | **117,264** · 4/1 · `f9bf521ddee1…` · `e10cdd6e7d8d…` | 5 |
| `row2-out-ndjson` (2) | 82,317 B / `0f6229f34244b37997289d4d1dd26ba75ece4a51ea34938a0557398394d99d8a` | 2,191 B / `d0dc05eab64977110303130cc2db370650ad25d0c878f785b6906b93d28ea306` | 4,963 B / `b6b4a9c86287b7cb326452b62bc7ea93ef3a31bb22ee9111f0df2cfcc2f75995` | **118,027** · 4/1 · `464a07299fc6ed94752e912199a2aa05894ec8b107e92dfa316dede67c64282e` · `89570c73106a…` | **118,027** · 4/1 · `464a07299fc6…` · `f229dee0e4f6…` | 5 |
| `row3-playwright` (3) | 292,553 B / `c24e818c100b40c13d62b5662e47eb60e9c64a3cd0141758f4ef496c1c570e8e` | 73,582 B / `ffcf5697e8b6fd8b86f09ecd18ee1bee22a8a0c0b6f9299f0c4bfb292e419623` | 4,699 B / `8a43b7eea5fe1950bfec4c5de723f591d3b0ecb16b67affc59c8a32242d70c70` | **286,131** · 45/0 · `4269e25c7b8cd3f7ab5c911d7f01be4d6ccb8e8867aba0deeadbef01af671328` · `8e10a0b95e66…` | **286,131** · 45/0 · `4269e25c7b8c…` · `1cccf13a8a23…` | 5 |
| `row4-surefire` (4) | 287,654 B / `100bc0b629e848693e957fabad341867e0bf38a662b7afcfd9ce4fc31f13eee7` | 44,080 B / `77559d167e158acc11d26b5575c346502935d79971f1a2c53fa19d9290ddfb2b` | 4,697 B / `24c37590102f89e707ff64f1647a488da813534e4f6896aa34c32ccfd012d3e1` | **363,256** · 63/0 · `1471ef9d556ac70704837bc3053d540351035a55e44ee85d037bccb74dfa4606` · `bae38505bfe0…` | **363,256** · 63/0 · `1471ef9d556a…` · `319c53207a70…` | 5 |
| `row5-cucumber` (5) | 104,768 B / `9dd4494e83c6e07a8916fe1ce260dc2d30820a26691f6a252d6f6b7d83482d97` | 11,166 B / `808c41c04c084a52d22acfc7f2dbb335fbf803783359e942fa61668ecdbce212` | 4,476 B / `17ae046c90f49eb43ac4f87eb4954d3a7f90dd04475c287b56dc53b628f53e47` | **148,942** · 10/0 · `07be4c80e83ae7bdfddcc6438efc60db9fb060a3d851439441fa5769c6c0828e` · `fa1471094915…` | **148,942** · 10/0 · `07be4c80e83a…` · `66b88594d2d9…` | 5 |

Every report HTML and `--json` summary size/SHA-256 above was identical across
the baseline, default-PDF and sandbox runs and equal to the recorded
implementation-start/landed size-warning baseline. Email sizes/SHA-256 matched
the recorded S16 host baseline full hashes byte-for-byte. Sandbox runs used the
supported Windows OS sandbox path (no Linux root/user-namespace constraint):
all six exited 0 with empty stderr, valid PDFs, same pages/images/MediaBox/
insets/byte length and normalized text as default, report/summary bytes equal
to baseline, and no fallback (single launch, no retry path; exit 0 with the
sandbox requested). Sandbox PDF SHA-256 differs from default only by Chromium
metadata/IDs (informational, never asserted). Linux non-root proof and negative
control were separate tasks 5.1/5.2 recorded in `sandbox-evidence.md`, not part
of this host-row record.

Surface invariants: `--version` stayed `0.10.0` (7 B); `--capabilities` exited
0 with 1,464 B / SHA-256
`fa405b0483a90f8f23a6e55b3485968c8064d890998b377275e07ca0647f6e28` (byte-
identical to baseline). `docs/DROP-IN-VALIDATION.md` pending section replaced
with this host-row record; task 5.4 ticked in `tasks.md` only after all rows
passed. Checks after the docs edits:
`npx vitest run test/docs/pdf-sandbox-docs.test.ts test/docs/pdf-size-warning-docs.test.ts`
— **2 files passed, 15 passed**; `git diff --check` — clean; `npm run hygiene`
and `npm run format:check` — green (run before commit). Local commit only; no
push, tag, stage, archive or publish; no host screenshots/artifacts/local paths
committed; temporary evidence root removed. Full per-row commands/results were
in the uncommitted `results.json` before removal; all measured values are
recorded above.
