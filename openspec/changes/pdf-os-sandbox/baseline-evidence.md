# Baseline evidence — pdf-os-sandbox (B-029)

Date: 2027-01-01. Change `pdf-os-sandbox` (backlog **B-029**). Branch `main`,
exact starting commit
`85139411e24d3750f1aea14373ad3a915be4fdfa` (`8513941`,
`docs(openspec): record pdf-size-warning reviews and final check (B-028)`),
clean tracked tree. Host: Windows `win32`/x64, Node `v26.15.1`, npm `12.2.3`,
Vitest `5.1.2`, Playwright/`playwright-core` `1.66.1`, OpenSpec `2.5.0`. This
baseline is the measured implementation-start tree (2027-01-01) after the
landed `pdf-paper-size`, `pdf-footer-text` and `pdf-size-warning` siblings;
0.10.0 release values in older planning/design text are historical/indicative
only and are not used as normative literals.

`npm run build` regenerated only gitignored `dist/`; no production, test,
script, package or lockfile file was edited. `git diff --exit-code -- src test
scripts package.json package-lock.json THIRD-PARTY-NOTICES.md` exited 0 before
these prep edits and after them (prep writes only under
`openspec/changes/pdf-os-sandbox/`). No pin was modified by prep.

## Task 1.2 — canonical sequence and starting tree

- `git rev-parse HEAD`: `85139411e24d3750f1aea14373ad3a915be4fdfa`.
- `git status --short`: clean before these OpenSpec prep edits.
- Canonical six-change order for the 0.11.0 "PDF delivery controls" batch:
  `pdf-paper-size` → `pdf-footer-text` → `pdf-size-warning` →
  `pdf-os-sandbox` → `tagged-pdf` → `email-default-wrap`, never concurrent;
  all pin-changing changes are sequential.
- Landed sibling 1: `pdf-paper-size` (B-030) is complete and unarchived
  (all 22 tasks ticked; implementation/docs/pins/evidence through `64cd87d`
  plus CI evidence `8c0259e`). Its options/facts remain in the tree:
  `--pdf-paper <width>x<height>` / `PdfOptions.paper`, 30–5000 mm and up to two
  decimals, conflict with `--pdf-format`/`format`, dimensions as given with no
  named landscape option, narrow 30 mm paper = 6 mm content box, help line
  immediately after `--pdf-format`, resolved B-030 backlog entry.
- Landed sibling 2: `pdf-footer-text` (B-022, issue #49) is complete and
  unarchived (all 23 tasks ticked; implementation `c212831`, fixer
  `6ac43fa`/`3d1ee38`, final docs/evidence `f01f192`..`615bf8a`; CI run
  53172474738 all jobs green). Its options/facts remain in the tree:
  `--pdf-footer <text>` / `PdfOptions.footer`, sanitize/200-code-point cap/
  escape, literal caller-text caveat (no path redaction), centered alone and
  12 mm-inset combined footer row when composed with page numbers, help line
  after `--pdf-page-numbers`, resolved B-022 backlog entry.
- Landed sibling 3: `pdf-size-warning` (B-028, issue #50) is complete and
  unarchived (all 19 tasks ticked; implementation `2179246`, docs/help/parity
  `32fcf1b`, lint fix `259f61a`, host record `226fcad`, gate evidence `013be51`,
  final review/final check `8513941`; its CI rerun/evidence record on origin is
  separate and was not touched by prep). Its behavior/status remain in the
  tree: CLI-only advisory post-write PDF size warning sharing `--max-size`
  (default 10 MB, strict above, one-decimal MiB-as-MB, exact English stderr
  line after the report HTML warning and before the skipped-attachment warning),
  `renderPdf` silent with no size/warning option, no cap/abort/discard/
  compression/streaming, `--max-size` help line in its Options-block position,
  `--capabilities` byte-identical with `defaults.reportWarnMb: 10` shared
  prose, resolved B-028 backlog entry.
- No concurrent implementation: changes after `034bdc2` cover the proposal
  commit, `pdf-paper-size`, `pdf-footer-text`, `pdf-size-warning` and their
  prep/review/evidence commits only; no production/test code exists for
  `pdf-os-sandbox`, `tagged-pdf` or `email-default-wrap`. `git grep -n -E
  "pdf-sandbox|chromiumSandbox|pdfSandbox|pdf-tagged|pdfTagged" -- src test
  scripts package.json` finds no matches at HEAD `8513941`; `test/e2e/helpers.ts`
  has no sandbox helper yet.
- `openspec validate pdf-os-sandbox --strict`: exit 0,
  `Change 'pdf-os-sandbox' is valid`, zero warnings (before and after the
  rebase). `openspec validate --specs`: exit 0, totals 10 passed / 0 failed,
  only the pre-existing long-requirement (>500 characters) warnings in
  unchanged main specs remain.

## Measured CLI surface baseline

Measured from the fresh `npm run build` tree at `8513941` (`node dist/cli.js`):

| Invocation | Exit | Stream | Bytes | SHA-256 |
| --- | ---: | --- | ---: | --- |
| `--help` | 0 | stdout | **3,929** | `222522416d6fce015cba83edee7a2a2b2ec334363cdfc2a7bddcac4674d1ded2` |
| bare usage (`[]`) | 2 | stderr | **3,929** | `222522416d6fce015cba83edee7a2a2b2ec334363cdfc2a7bddcac4674d1ded2` |
| `--version` | 0 | stdout | **7** | `dc24feb5bd35084d8ae32a4eafbec12352707d4662401fcbcc9bbd696cde77a9` |
| `--capabilities` | 0 | stdout | **1,464** | `fa405b0483a90f8f23a6e55b3485968c8064d890998b377275e07ca0647f6e28` |

- The four rows match the current pins in `test/cli/cli-equivalence.test.ts`
  and the capabilities pins in `test/cli/capabilities.test.ts`, `test/cli/
  cli-attachment-roots.test.ts` and `test/docs/*`.
- `--capabilities` is schema 1: `schemaVersion: 1`, `name`, `version` `0.10.0`,
  `node` `>=22`, inputs (4), outputs (report, pdf, email, json-summary,
  ci-github, ci-azure, ci-generic, ci-markdown + `--ci-out`, history, manifest,
  index), `summarySchemaVersion: 2`, `locales` en/de, limits (input cap/warn,
  attachment, total attachments, baseline, history bytes/limit max), defaults
  (`reportWarnMb: 10`, `pdfTimeoutMs: 300000`, `historyLimit: 30`) and exit
  codes (0/1/2/3). `docs/AGENT-INTERFACE.md` lines 133–218 JSON block is
  byte-equal (1,464 B including trailing newline), and its prose describes
  `reportWarnMb` as the shared `--max-size` default for report HTML and PDF
  warnings; the document is free of `paper`/`footer`/`--max-size` enumeration
  and modifier fields.
- `--capabilities --max-size 5`: exit 2, stdout 0 B, stderr 4,023 B; first
  line `tolkira: --capabilities takes no input and no other option; run
  tolkira --capabilities alone`. Landed `--capabilities --pdf-paper 100x150`
  and `--capabilities --pdf-footer x`/`=` rejections are pinned by the existing
  paper/footer tests.
- `--capabilities --pdf-sandbox` at baseline (flag not implemented): exit 2,
  stdout 0 B, stderr 4,098 B, unknown-option error. After implementation the
  flag is parsed as a modifier and must exit 2 with the capabilities-alone
  message while `--capabilities` stays byte-identical.
- Current `--help` PDF flag order (lines 19–24): `--pdf-format`, `--pdf-paper`,
  `--pdf-timeout`, `--pdf-header`, `--pdf-page-numbers`, `--pdf-footer`.
  Current `--max-size` line (line 48, Options block after `--accent`, before
  `--capabilities`): `      --max-size <mb>  Warn when the report or PDF
  exceeds this size (default 10)`. The `--pdf-sandbox` help line in task 3.2
  goes after the last landed sibling PDF flag line (`--pdf-footer`).
- Intentional re-pins later: `--help`/bare usage (both to the same changed
  bytes/SHA), measured `dist/pdf.d.ts` and CLI declarations (`dist/cli/args.d.ts`,
  `dist/cli/options.d.ts`, `dist/cli/plan.d.ts`), declaration manifest, and
  measured `dist/cli.js`/`dist/index.js` bundle baselines/ceilings and baseline
  label. Capabilities, version, public declaration hashes, report hash,
  counts, landed sibling defaults and the CLI-only PDF size warning stay at
  this baseline.

## Landed sibling PDF option pins

Measured from the current tree/tests at `8513941` (focused tests green):

- `PdfOptions.paper?: { widthMm: number; heightMm: number }` in `src/pdf.ts`
  and `dist/pdf.d.ts`; `--pdf-paper <width>x<height>` CLI string option parsed
  by `parsePdfPaper`, with `CliOptions.pdfPaper`/`CliPlan.pdfPaper` present only
  when passed; no paper field in manifest/summary/index/CI/capabilities.
  Help line immediately after `--pdf-format`:
  `      --pdf-paper <width>x<height> Custom PDF paper in millimetres (30-5000 each, up to 2 decimals, e.g. 100x150); needs --pdf, not --pdf-format`.
  Values: lowercase `x`, unsigned plain decimals 30–5000 mm with at most two
  decimals; malformed/out-of-range/over-precision exit 2 naming `--pdf-paper`;
  API rejects `Invalid paper: use widthMm and heightMm as numbers from 30 to
  5000 mm with up to 2 decimals.` and `Invalid paper: cannot combine with
  format; use one.`; CLI `--pdf-paper requires --pdf` and
  `--pdf-paper and --pdf-format cannot be combined; use one.`; mapping to
  Chromium `width`/`height` mm strings with no `format` key, orientation
  follows width × height, landscape not named; narrow 30 mm width leaves 6 mm
  content box after 12 mm margins; `writePdf` guard includes
  `paper !== undefined`; `--capabilities` stays byte-identical and rejects
  `--capabilities --pdf-paper 100x150`.
- `PdfOptions.footer?: string` in `src/pdf.ts` and `dist/pdf.d.ts`;
  `--pdf-footer <text>` CLI string option with `CliOptions.pdfFooter`/
  `CliPlan.pdfFooter` present only when passed including `''`; `--pdf-footer
  requires --pdf`; missing values/ambiguous/`parseArgs` failures exit 2 naming
  `--pdf-footer`; empty/whitespace/sanitized-empty accepted with `--pdf` as
  footer off; sanitize/cap 200 code points/escape with ` onerror=` hardening;
  literal placeholders not expanded; no auto URL/date/path/title and literal
  caller-text caveat (no path redaction); centered 8 px span alone and one
  full-width 8 px flex row inset 12 mm left/right with page numbers; long/wide
  text may wrap upward and narrow paper clips/overflows (accepted limit);
  help line after `--pdf-page-numbers`:
  `      --pdf-footer <text> Print custom literal footer text in the PDF; off by default, needs --pdf`;
  `writePdf` guard includes `footer !== undefined`; `--capabilities` stays
  byte-identical and rejects `--capabilities --pdf-footer x`/`=`.
- `pdf-size-warning` (CLI-only): `writePdf` returns `bytes.byteLength`; after
  report/PDF/email/history writes and before `--ci-out`/index/manifest/stdout,
  the warning block emits report HTML warning (if any), then exactly one PDF
  size warning line (if the written PDF is strictly above
  `maxSizeMb * 1024 * 1024`), then skipped-attachment warning (if any). Exact
  copy: `tolkira: warning: PDF is <size> MB, above the <threshold> MB
  threshold; large screenshots or attachments inflate the PDF and can exceed CI
  artifact, mail or memory limits. Reduce scope or attachments, or use browser
  print for a filtered view.` Plain English in every locale, stderr-only, no
  path/HTML/input, advisory (no cap/abort/discard/compression/streaming), no
  API option and `renderPdf` silent; raising `--max-size` silences both size
  warnings; email/history write failure exits 1 and suppresses the warning;
  `--ci-out`/index/manifest failures occur after the warning block; no warning
  without a successful PDF write. `--capabilities` keeps
  `defaults.reportWarnMb: 10` as the shared default in prose without changing
  its JSON bytes. Help line: `      --max-size <mb>  Warn when the report or
  PDF exceeds this size (default 10)` in its Options-block position.
- Existing header/page-number/format/timeout options remain as in S17/S18:
  `--pdf-format a4|letter` maps to `A4`/`Letter`; `--pdf-header`/`header` and
  `--pdf-page-numbers`/`pageNumbers` set `displayHeaderFooter: true` with
  escaped/capped title (default `Tolkira report`) and language-neutral
  `pageNumber`/`totalPages` spans; `--pdf-timeout`/`timeoutMs` default 300000.

## Measured bundles, declarations, assets and parity fixture

Measured from the fresh build at `8513941`:

| Surface | Bytes | SHA-256 | Ceiling |
| --- | ---: | --- | ---: |
| `dist/cli.js` | **515,562** | `a7e591caad56dd7101a65065621c21fcd0b274dcd10bf6edbe6126c307b460d6` | 525,873 |
| `dist/index.js` | **440,425** | `57cd06016745fb49be4c8a57f2283ec7a1b73d8f45c35b1cf0f1ad0d481814cd` | 449,233 |
| `dist/compat/cucumber-html-reporter.js` | **18,761** | `8278d0da009fbfa8f4449246004c745c28acf9827300f95012be52a66df7df60` | 19,136 |
| `dist/compat/cucumber-html-reporter.cjs` | **300** | `9b06de9cca8471d62d8e13a3cde0848f6149ce7f97b48301f36f85de0aa32f64` | 306 |

Ceilings are the fixture values (`floor(preChangeBytes * 1.02)`); no ceiling
was manually raised. Source maps: `dist/cli.js.map`,
`dist/compat/cucumber-html-reporter.js.map`, `dist/index.js.map`; shebang
`dist/cli.js` `#!/usr/bin/env node`.

- `test/fixtures/build/parity.json`: baseline label
  `pdf-size-warning over pdf-footer-text over pdf-paper custom paper on 0.10.0
  release on 0.9.0 baseline 2b57000`; declaration manifest SHA-256
  `6c30b2d7d30fb979ac4bea0c531cb459ff29030798d65ba35a99644d48d3d955`;
  **83 declarations** (82 `.d.ts` + 1 `.d.cts`), **90 dist entries**, **106
  tarball entries**; report fixture `test/fixtures/legacy/happy.json` (22,542 B),
  title `Characterization`, SHA-256
  `eba3e40494b60c50c1ff557daa2191e91156ba9d7ebe24810582d946563b79a3`.
- Declaration hashes (fixture and built match):
  - `dist/pdf.d.ts` **1,253 B**
    `cdbf05628a5030d28d5f64612e6ac20e0baf043e883f58ecabd807e18c7d607b`
    (declares `timeoutMs`, `format?`, `paper?`, `header?`, `pageNumbers?`,
    `title?`, `footer?`; a re-measured `chromiumSandbox?: boolean` and the CLI
    option fields will change this file and the measured CLI declarations).
  - `dist/cli/args.d.ts` **2,383 B**
    `a19cd257d960f5afc503226f6cd07ef720111bb4f07d801c330d7e37fd1e5c3f`
    (includes `'pdf-paper'` and `'pdf-footer'` values and `parsePdfPaper`).
  - `dist/cli/options.d.ts` **1,625 B**
    `7b489ae228bfaaaf34fa358881e6185f332702fa64113dff8cb079aae8bb13a1`
    (includes `pdfPaper?`, `pdfFooter?`, `pdfFormat?`, `pdfHeader?`,
    `pdfPageNumbers?`, `pdfTimeout?`).
  - `dist/cli/plan.d.ts` **3,017 B**
    `f1c96788eeca406db64a18ec4a9639abbbfc2a4e4dd8ec4230a541a12faa0093`
    (includes `pdfPaper?`, `pdfFooter?`, `pdfHeader?`, `pdfPageNumbers?`).
- Public declaration hashes (`EXPECTED_PUBLIC_HASHES`; built match):
  `dist/index.d.ts` **1,684 B**
  `1a222efaa19b32559f98f3431dd4faccaaca251e91d3578c057034e7066c6d0d`
  (re-exports `PdfOptions`/`renderPdf` by name);
  `dist/compat/cucumber-html-reporter.d.ts` **453 B**
  `cfc766937702a216ea5b566f73b3c5704a804b3ed2ff8f3091220d48bf43c723`;
  `dist/compat/cucumber-html-reporter.d.cts` **466 B**
  `eaf9f492d13e945e54972cedb884b6f757ee8a9edeebb70045afd27f4426f4bd`.
- `test/tooling/build-parity.test.ts` matches manifest `6c30b2d7…`, public
  hashes, report `eba3e404…` and `expectedPreChangeBytes` `{ cli: 515562,
  index: 440425, compat.js: 18761, compat.cjs: 300 }`.
  `test/report/display-uri-hardening-s9.test.ts` is **2,069 lines** (allowlist
  `overLimit` max 2,069); manifest prefix `6c30b2d7`, report prefix `eba3e404`,
  display-path prefix `24047463`.
- Generated assets (fresh build): `catalogs.ts` 232 keys × 2 locales (file
  34,541 B, SHA-256
  `69208994be8e8a926ca9462258e2aadd811c4d597041e00f74162e096bbe2954`);
  `styles.ts` 47,944 B (SHA-256
  `06b8cc4940ea1199b40220910da435e8f445c1e147755d2390f5312d5be95387`);
  `client-bundle.ts` 21,837 B (SHA-256
  `011a125807d6dc1a8c8ab825e91bb65af3d3563df242ebe836df0039ce33f2f4`);
  asset pins in `test/helpers/asset-pins.ts`: `CLIENT_SCRIPT_SHA256`
  `fb906f8018980d7b439f09f474db05369c6009f1bc810c506090817a75950ed0`,
  `REPORT_CSS_SHA256`
  `6b31180c13d49a138044659802901b3346b8a5fc6db89e441c18873a50fcea35`.
- Package metadata hashes (unchanged at baseline): `package.json` version
  `0.10.0`, 4,542 B, SHA-256
  `978fbda67ee30a9dca419bca3762d846ef1718f2e5d52a8a469699edb1ebb416`;
  `package-lock.json` 181,780 B
  `4389a3e6d0afb3f1f3a1d06a3c754b5c7f64de2995bde572614469900a102ca5`;
  `THIRD-PARTY-NOTICES.md` 1,563 B
  `a6cc335ff96dd54c2e4aa967ab8ad57c5c1e4ff0c31913ed6d963bc0fe71a5d343`.

## Default report, PDF, summary, email, CI and history pins

Read from the current tests/pins and verified by the green focused baseline
batches at `8513941` (not copied from 0.10.0 release literals):

- Parity report HTML (`test/tooling/build-parity.test.ts`):
  `eba3e40494b60c50c1ff557daa2191e91156ba9d7ebe24810582d946563b79a3`.
- Screenshot fixture S17 (`test/cli/pdf-format-cli-s17.test.ts`): report SHA-256
  `d34196f503f97f0dbe1f3894698afcf6c9b2a85957f5c45040fcb1e6b6acb426`;
  summary SHA-256
  `09c4be0d7b20f5f9981521956e94d3b7cffc7a932856850090d49c3cce9b2da8`.
  S18 (`test/cli/pdf-header-cli-s18.test.ts`): report SHA-256
  `52b49cbec6369822594bdcead9ad64726261d0de8ac99427698d5c938a5d031f`;
  same summary SHA.
- Default `renderPdf` print options: `{ format: 'A4', printBackground: true,
  preferCSSPageSize: true, displayHeaderFooter: false }` (Letter uses
  `format: 'Letter'`; custom paper uses `width`/`height` mm without `format`;
  no margin object — the 12 mm inset comes from report CSS `@page`). Default
  launch call is exactly `chromium.launch({ headless: true })` (Playwright
  default `chromiumSandbox: false`). Default `writePdf` calls
  `renderPdf(html, undefined)`. Deterministic fake-engine bytes in tests are
  `PDF_BYTES` `%PDF-1.7\n%\xff\xfe\x00\x01\x80\x7f` passed through untouched.
  Real Chromium PDF SHA-256 is not byte-deterministic across launches; the
  recorded real-host baseline at the landed size-warning slice is A4 MediaBox
  595.91998 × 842.88 pt, 12 mm insets (33.75 pt left/bottom, 34.18–34.29 pt
  right/top within ±2 pt) and row 1 5 pages/2 images (default A4 PDF 124,538 B
  for row 1; same shape/byte length as the footer/paper host rows). No fixed
  real-Chromium PDF SHA pin exists.
- Email default (`test/cli/email-metadata-cli.test.ts`, frozen
  `2026-11-20T09:30:00.000Z`, fixture `email-errors-s16.json`): SHA-256
  `74fb89bbf30a79ee9c399c58260d13dfa5cbb881253ad9eff8ad4ef7def80f0e`.
- CI defaults (`test/ci/redact-paths-ci.test.ts` `CI_BASELINES`, title
  `Redaction synthetic`): github 212 B
  `5a4d30087c653c468df2b4dbaa5b8c2d8907e2c4f3886d4be5e1a035fb40d4a3`;
  azure 226 B
  `578d237c85265dd2197de8e1dd9361fd9bf58b07c1a9308f3a7336aa6c8aa2d6`;
  generic 206 B
  `bbcd0ce77a1e38c14696b6ff0ec3aa9288d7d7466f2011c7710c9b546a7b7cc0`;
  markdown 539 B
  `b38e89ad9a2ca1c4a669f440eed2bf6687de089a4104e705af1c7c253083c58b`;
  index 621 B
  `4b2764395dde4d4ab0c41c63c134fd1323e14f06cb5738e20c170b7b3a2b5874`.
  No-baseline Markdown SHA-256
  `008bd39c34932402c0b0b1bdfbe71d8c44453fa1284baf544d3bcef80c18ad9f`
  (`test/ci/ci-baseline-lists.test.ts`).
- Manifest baseline (`test/summary/redact-paths-summary.test.ts`, schema 1,
  redaction fixture, `run.json`): 796 B
  `0bada12eaa1eb34781300fd3f805a4dcb214040ba53cb483ced85d602d1baf3d`;
  summary baseline 1,373 B
  `3efe28eda13544630bc5f46c7845eafb57228381447b908a89fa543cfed2b626`;
  history baseline 854 B
  `0c58479bd2fdf4dbbbda93ef514a575aa483de1faba7e7598aac042382ecaa44`.
- Landed `docs/DROP-IN-VALIDATION.md` host rows already record PASS for
  `pdf-paper-size`, `pdf-footer-text` (inset re-check at `3d1ee38`) and
  `pdf-size-warning` on the five pinned inputs; prep did not edit that file or
  its history.

## Baseline test runs

- Focused pin/docs/PDF/sibling batch (`build-parity`,
  `report-surfaces`, `display-uri-hardening-s9`, `cli-equivalence`,
  `capabilities`, `pdf-format-cli-s17`, `pdf-header-cli-s18`, `pdf-paper-cli`,
  `pdf-footer-cli`, `pdf-size-warning`, `pdf-size-warning-order`,
  `pdf-format-docs-s17`, `pdf-header-docs-s18`, `pdf-paper-docs`,
  `pdf-footer-docs`, `pdf-size-warning-docs`, `agent-interface-docs`,
  `email-metadata-cli`, `redact-paths-ci`, `redact-paths-summary`): **20 files
  passed, 521 passed | 1 skipped (522 tests)**, 3.33 s.
- `npx vitest run test/docs`: **21 files, 143 passed**.
- `npx vitest run test/pdf`: **6 files, 59 passed**.
- Default pin batch (`email-metadata-cli`, `redact-paths-ci`,
  `redact-paths-summary`, `ci-baseline-lists`, `display-uri-hardening-s9`,
  `build-parity`, `report-surfaces`): **7 files, 416 passed**.
- No full `npm run check`, `npm run test:e2e` or `npm run package:check` at
  prep baseline; those belong to task 5.5 after implementation.

## Rebased contract and landed sibling preservation

- Rebased artifacts: `proposal.md`, `design.md`, `specs/pdf-export/spec.md`,
  `specs/cli-api/spec.md`, `specs/test-infrastructure/spec.md`, `tasks.md`,
  `pir-dxr-evidence.md` and this baseline file; only
  `openspec/changes/pdf-os-sandbox/**` was written.
- MODIFIED requirement blocks (`Keep the PDF A4 and header-free`, `Keep the PDF
  API small`, `Expose renderPdf`, `Keep default outputs and opt-in boundaries`)
  now preserve every landed sibling option/behavior/status: `--pdf-paper`/
  `paper` (30–5000 mm/two decimals/format conflict/orientation/narrow 30 mm
  6 mm content box), `--pdf-footer`/`footer` (sanitize/cap/escape, literal
  caller-text caveat, 12 mm-inset combined row, long/wide/narrow limits,
  empty-as-off), header/page numbers, CLI-only post-write PDF size warning
  (shared `--max-size` default 10 MB, strict-above, one-decimal rounding, exact
  line/order/suppression, silent API, no cap/streaming), capabilities
  byte-identity with `defaults.reportWarnMb: 10` shared prose and
  `--capabilities --max-size 5` / landed sibling rejections, and resolved
  B-030/B-022/B-028 statuses. `--pdf-sandbox` is in the additive CLI opt-in
  inventory alongside `--pdf-paper`/`--pdf-footer`, and the forward/guard scope
  covers `paper`/`footer` plus the existing options; later siblings such as
  `tagged-pdf`/`email-default-wrap` can extend it additively.
- Stale contract wording removed: pending approval/approval-pending status,
  "as landed at rebase"/"at rebase" for landed paper/footer/tagged, closed
  option list/closed-option wording, "0.10.0 values indicative only if sibling
  changes run first", and stale `src/cli/execute.ts:210-218` line references.
  Quoted stale-claim tokens remain only in the required stale-list scan/rule
  wording and as the landed docs state to preserve/repair in task 4.1.
- Verified parity tokens: current fixture label keeps `0.9.0` and `2b57000`;
  candidate guarded re-pin label is `pdf-os-sandbox over pdf-size-warning over
  pdf-footer-text over pdf-paper custom paper on 0.10.0 release on 0.9.0
  baseline 2b57000` (coordinator approves the exact label at task 4.3).
- Rebase corrections recorded as discrepancies:
  - Original task 4.3/design D5/test-infrastructure wording said only
    `dist/pdf.d.ts` plus declaration-manifest hash may change for parity.
    The landed `pdf-paper-size` and `pdf-footer-text` evidence shows option
    additions also change `dist/cli/args.d.ts`, `dist/cli/options.d.ts` and
    `dist/cli/plan.d.ts` (declaration files include the CLI option types), and
    `--pdf-sandbox` adds `'pdf-sandbox'`/`pdfSandbox?` there. The rebased
    contract and tasks 2.3/4.3 now permit those measured CLI declaration
    hashes alongside `dist/pdf.d.ts`/manifest; public hashes, report hash and
    counts must still match baseline.
  - Original task 2.2/design D1 cited `src/cli/execute.ts:210-218` for the
    `writePdf` option guard; at HEAD `8513941` that guard is at lines 212–219
    (includes landed `paper`/`footer`) and `writePdf` returns byte length after
    the size-warning sibling. The rebased wording locates the guard by content
    and covers the landed options; tasks 6.1 names only SCR, CR, DAR, STR plus
    triggered SEC/CMP/PCA (no UXR/ILA/PSA trigger notes in the tasks).
- Status (historical prep snapshot; final status in `tasks.md` and
  `pir-dxr-evidence.md`: `1.3` complete with PIR/DXR PASS at `a6b9012`,
  `2.x`–`5.x` complete, `6.x` open): tasks `1.1` (tracking issue
  [#51](https://github.com/Silasoa/tolkira/issues/51) posted 2027-01-01 after
  IR PASS, verified in `pir-dxr-evidence.md`), `1.2` and `1.4` are complete;
  task `1.3` (coordinator blind PIR/DXR re-review over the rebased artifacts)
  was pending at prep time after the 2027-01-01 fixer rounds (DXR PASS; PIR
  initial PASS with non-blocking notes and subsequent PIR re-review FAIL with
  two contract blockers fixed in the change artifacts); `2.x`–`6.x` were open
  at prep time. No production code, tests or current docs were changed by prep
  or the fixer rounds; no push/tag/stage/archive/publish.
- Post-approval fixer round (2027-01-01, change-artifact only; see
  `pir-dxr-evidence.md`): D1 `writePdf` guard/forwarding corrected to exclude
  `title` (it is unchanged and forwarded only with `header`); GLOSSARY
  rationale corrected (it already defines the landed "PDF size warning" term,
  which stays accurate; no new sandbox term added, stale-list/term check only,
  exact new-claim assertions excluded); landing docs instructions now reword
  the landed "`PdfOptions` is unchanged and adds no size or warning option"
  text in `docs/PDF.md`/`docs/AGENT-INTERFACE.md` to drop `is unchanged` while
  retaining "adds no size or warning option"/silent API/CLI-only warning;
  `docs/CHANGELOG.md` `[Unreleased]` added to both spec surface lists;
  size-warning "plain English in every locale" preservation and landed
  CLI/docs tests added to D3/tasks focused runs; display-uri line references
  named; stale 1.1 posting status and 0.11.0 release-approval wording fixed.
  No production/test/current-doc/sibling files edited.
- PIR re-review FAIL second fixer round (2027-01-01, change-artifact only; see
  `pir-dxr-evidence.md`): test-infrastructure scenario corrected so landed
  sibling option fields are preserved in declarations while measured
  `dist/pdf.d.ts`/CLI declaration hashes + manifest are re-pinned (not
  required equal to file-hash baseline); landed
  `test/pdf/pdf-size-warning-api.test.ts` added to design D5/tasks 2.3/3.1/4.3
  (`PDF_OPTION_KEYS` gains `chromiumSandbox`; hardcoded `dist/pdf.d.ts`/
  manifest pins updated to measured values; no-size-or-warning guard kept
  without weakening); stale `:1940–1947` display-uri cite dropped in favor of
  actual `:1929`/`:1937–1944`; size-warning docs test citation clarified
  (`:263` PDF.md option guard, `:290–293` AGENT-INTERFACE checks). No
  production/test/current-doc/sibling files edited.
