# Baseline evidence — pdf-size-warning (B-028)

Date: 2027-01-01. Change `pdf-size-warning` (backlog **B-028**). Branch `main`,
exact starting commit
`615bf8a94c41a9e6243f26c20ca8be4ce3021e14` (`615bf8a`,
`docs(pdf): record pdf-footer-text CI evidence (B-022)`), clean tracked tree.
Host: Windows `win32`/x64, Node `v26.15.1`, npm `12.2.3`, Vitest `5.1.2`,
Playwright `1.66.1`. This baseline is the measured implementation-start tree
(2027-01-01) after the landed `pdf-paper-size` and `pdf-footer-text` siblings;
0.10.0 release values in older planning text are historical/indicative only and
are not used as normative literals.

`npm run build` regenerated only gitignored `dist/`; no production, test,
script, package or lockfile file was edited. `git diff --exit-code -- src test
scripts package.json package-lock.json THIRD-PARTY-NOTICES.md` exited 0 before
these prep edits and after them (prep writes only under
`openspec/changes/pdf-size-warning/`).

## Task 2.1 — canonical sequence and starting tree

- `git rev-parse HEAD`: `615bf8a94c41a9e6243f26c20ca8be4ce3021e14`.
- `git status --short`: clean before these OpenSpec prep edits.
- Canonical six-change order for the 0.11.0 "PDF delivery controls" batch:
  `pdf-paper-size` → `pdf-footer-text` → `pdf-size-warning` →
  `pdf-os-sandbox` → `tagged-pdf` → `email-default-wrap`, never concurrent;
  all pin-changing changes are sequential.
- Landed sibling 1: `pdf-paper-size` (B-030) is complete and unarchived (all
  tasks ticked; implementation and docs/pins/evidence/handover through `64cd87d`
  plus CI evidence `8c0259e`). Its options/facts remain in the tree:
  `--pdf-paper <width>x<height>` / `PdfOptions.paper`, 30–5000 mm and up to two
  decimals, conflict with `--pdf-format`/`format`, dimensions as given with no
  named landscape option, narrow 30 mm paper = 6 mm content box, help line
  immediately after `--pdf-format`, resolved B-030 backlog entry.
- Landed sibling 2: `pdf-footer-text` (B-022, issue #49) is complete and
  unarchived (all tasks ticked; implementation `c212831`, fixer
  `6ac43fa`/`3d1ee38`, final docs/evidence `f01f192`..`615bf8a`; CI run
  53172474738 all jobs green). Its options/facts remain in the tree:
  `--pdf-footer <text>` / `PdfOptions.footer`, sanitize/200-code-point cap/
  escape, literal caller-text caveat (no path redaction), centered alone and
  12 mm-inset combined footer row when composed with page numbers, help line
  after `--pdf-page-numbers`, resolved B-022 backlog entry.
- No concurrent implementation: changes after `034bdc2` cover the proposal
  commit, `pdf-paper-size`, `pdf-footer-text` and their prep/review/evidence
  commits only; no production/test code exists for `pdf-os-sandbox`,
  `tagged-pdf` or `email-default-wrap` (`git grep` finds no `pdf-sandbox`,
  `chromiumSandbox`, `--pdf-tagged`, `pdfTagged` or email-wrap option in
  `src`/`test`/`scripts`), and no `pdf-size-warning` production code or test
  exists at HEAD.
- `openspec validate pdf-size-warning --strict`: exit 0,
  `Change 'pdf-size-warning' is valid`, zero warnings (before and after the
  rebase). `openspec validate --specs`: exit 0, 10 passed / 0 failed, only the
  pre-existing long-requirement warnings in unchanged main specs.

## Measured CLI surface baseline

Measured from the fresh `npm run build` tree at `615bf8a` (`node dist/cli.js`):

| Invocation | Exit | Stream | Bytes | SHA-256 |
| --- | ---: | --- | ---: | --- |
| `--help` | 0 | stdout | **3,922** | `401aa092752f19f19485f86161c9ef15d416399d45d1c5e09dd011ea009f6a33` |
| bare usage (`[]`) | 2 | stderr | **3,922** | `401aa092752f19f19485f86161c9ef15d416399d45d1c5e09dd011ea009f6a33` |
| `--version` | 0 | stdout | **7** | `dc24feb5bd35084d8ae32a4eafbec12352707d4662401fcbcc9bbd696cde77a9` |
| `--capabilities` | 0 | stdout | **1,464** | `fa405b0483a90f8f23a6e55b3485968c8064d890998b377275e07ca0647f6e28` |

- The four rows match the current pins in `test/cli/cli-equivalence.test.ts`
  and the capabilities pins in `test/cli/capabilities.test.ts`, `test/cli/
  cli-attachment-roots.test.ts` and `test/docs/*`.
- `docs/AGENT-INTERFACE.md` capability JSON block (1,463 JSON bytes + trailing
  newline = 1,464 B, same SHA-256) is byte-equal to live `capabilitiesJson()`.
- `--capabilities --max-size 5`: exit 2, stdout 0 B, stderr 4,016 B; first
  line `tolkira: --capabilities takes no input and no other option; run tolkira
  --capabilities alone`.
- Current help order of landed PDF flags (lines 19–24): `--pdf-format`,
  `--pdf-paper`, `--pdf-timeout`, `--pdf-header`, `--pdf-page-numbers`,
  `--pdf-footer`. Current `--max-size` line (line 48, Options block after
  `--accent`, before `--capabilities`):
  `      --max-size <mb>  Warn when the report exceeds this size (default 10)`.
- Intentional re-pins later: only `--help`/bare usage and the measured
  `dist/cli.js` bundle size change; capabilities, version, declaration hashes
  and default outputs stay at this baseline.

## Landed sibling docs state (stale claims to replace in task 4.1)

- `docs/PDF.md`: landed custom paper (`--pdf-paper`/`paper`, validation/conflict/
  orientation/narrow 30 mm 6 mm content box), header/page numbers and literal
  footer text (`--pdf-footer`/`footer`, sanitize/cap/escape, literal caller
  caveat without path redaction, centered alone, 12 mm-inset combined row,
  long/wide/narrow wrapping/clipping accepted limit) are present. Stale size
  lines at this HEAD: 290–291 ("measures the report HTML, not the PDF file"),
  374–375 ("The 10 MB report warning is not a PDF size cap"), 482–483 ("a PDF
  size cap is B-028 and the Chromium OS sandbox is B-029; custom paper (B-030)
  is resolved by `--pdf-paper`/`paper`").
- `docs/AGENT-INTERFACE.md`: capabilities schema-1 example byte-identical
  (lines 133–218), capabilities defaults/modifier prose (lines 220–243) names
  landed `--pdf-paper`/`--pdf-footer` rejection; PDF export section (lines
  736–880) documents landed paper/footer/header/page-number options; contract
  table size-warning row at line 1227 currently says the warning measures the
  report HTML/report file/decoded attachments and API "not applicable; the API
  returns HTML"; Current limits PDF bullet (lines 2327–2337) includes landed
  paper/footer/header facts.
- `docs/LIMITATIONS.md`: Print and PDF row line 43 carries landed paper/footer/
  header/12 mm-inset/narrow-paper wording and the stale sentences "There is no
  separate PDF size cap" and "There is no print cap beyond the normal 10 MB size
  warning". Early input warning row line 20 is accurate and states both warnings
  can appear in one run measuring different sets.
- `docs/BACKLOG.md`: B-028 row line 48 (Report, P3, trigger text); PDF slice
  paragraph lines 60–76 and 1236–1249 record B-022/B-030 resolved and B-028
  open size cap/streaming.
- `docs/CHANGELOG.md` `[Unreleased]` lines 6–15 currently has the landed footer
  bullet only; historical sections are excluded from doc tests.
- Other current stale locations: `docs/PRODUCT.md` line 305 ("a size cap
  (B-028)"); `README.md` line 319 ("10 MB report warning"); `GLOSSARY.md` lines
  28–30 (post-render `--max-size` wording); `docs/AGENT-SNIPPET.md` lines
  134–151 (PDF paragraph); `llms.txt` lines 35–40 and 115–132; `docs/README.md`
  line 17; `DESIGN.md` lines 392–424 and 528–533; `docs/adr/0007-optional-
  pdf-engine.md` lines 85–94; `docs/ARCHITECTURE.md` CLI warning line 1122,
  PDF synopsis/notes lines 721–779 and 947–953, test map lines 1413–1427;
  `docs/I18N.md` lines 146–147.

## Measured bundles, declarations, assets and parity fixture

Measured from the fresh build at `615bf8a`:

| Surface | Bytes | SHA-256 | Ceiling |
| --- | ---: | --- | ---: |
| `dist/cli.js` | **515,145** | `da793351c9b1a5aaa7713185159fdbedc58e5350f25cf390175f4dc69db2c09d` | 525,447 |
| `dist/index.js` | **440,425** | `57cd06016745fb49be4c8a57f2283ec7a1b73d8f45c35b1cf0f1ad0d481814cd` | 449,233 |
| `dist/compat/cucumber-html-reporter.js` | **18,761** | `8278d0da009fbfa8f4449246004c745c28acf9827300f95012be52a66df7df60` | 19,136 |
| `dist/compat/cucumber-html-reporter.cjs` | **300** | `9b06de9cca8471d62d8e13a3cde0848f6149ce7f97b48301f36f85de0aa32f64` | 306 |

Ceilings are the fixture values (`floor(preChangeBytes * 1.02)`); no ceiling
is manually raised.

- Declaration manifest SHA-256:
  `6c30b2d7d30fb979ac4bea0c531cb459ff29030798d65ba35a99644d48d3d955`;
  **83 declarations** (82 `.d.ts` + 1 `.d.cts`), **90 dist entries**, **106
  tarball entries** (from the parity fixture; no new source/dist/tarball entry
  at baseline). Source maps: `dist/cli.js.map`,
  `dist/compat/cucumber-html-reporter.js.map`, `dist/index.js.map`; shebang
  `dist/cli.js` `#!/usr/bin/env node`.
- Declaration hashes (fixture and built match): `dist/pdf.d.ts` 1,253 B
  `cdbf05628a5030d28d5f64612e6ac20e0baf043e883f58ecabd807e18c7d607b`;
  `dist/cli/args.d.ts` 2,383 B
  `a19cd257d960f5afc503226f6cd07ef720111bb4f07d801c330d7e37fd1e5c3f`;
  `dist/cli/options.d.ts` 1,625 B
  `7b489ae228bfaaaf34fa358881e6185f332702fa64113dff8cb079aae8bb13a1`;
  `dist/cli/plan.d.ts` 3,017 B
  `f1c96788eeca406db64a18ec4a9639abbbfc2a4e4dd8ec4230a541a12faa0093`.
- Public declaration hashes (`EXPECTED_PUBLIC_HASHES`):
  `dist/index.d.ts` 1,684 B
  `1a222efaa19b32559f98f3431dd4faccaaca251e91d3578c057034e7066c6d0d`;
  `dist/compat/cucumber-html-reporter.d.ts` 453 B
  `cfc766937702a216ea5b566f73b3c5704a804b3ed2ff8f3091220d48bf43c723`;
  `dist/compat/cucumber-html-reporter.d.cts` 466 B
  `eaf9f492d13e945e54972cedb884b6f757ee8a9edeebb70045afd27f4426f4bd`.
- `test/fixtures/build/parity.json` baseline label:
  `pdf-footer-text over pdf-paper custom paper on 0.10.0 release on 0.9.0
  baseline 2b57000`; report fixture `test/fixtures/legacy/happy.json`, title
  `Characterization`, SHA-256
  `eba3e40494b60c50c1ff557daa2191e91156ba9d7ebe24810582d946563b79a3`
  (`EXPECTED_REPORT_SHA256`). `test/tooling/build-parity.test.ts`
  `EXPECTED_MANIFEST_SHA256` and `expectedPreChangeBytes` match the values
  above; planned re-pin baseline label keeps `0.9.0`/`2b57000`:
  `pdf-size-warning over pdf-footer-text over pdf-paper custom paper on 0.10.0
  release on 0.9.0 baseline 2b57000`.
- `test/report/display-uri-hardening-s9.test.ts`: **2,069 lines** (allowlist
  `overLimit` `maxLines: 2069`); manifest prefix `6c30b2d7`, report prefix
  `eba3e404`; update in place/line-neutral, never edit the allowlist.
- Generated assets (fresh `npm run build`): `catalogs.ts` 232 keys × 2 locales
  (file 34,541 B, SHA-256
  `69208994be8e8a926ca9462258e2aadd811c4d597041e00f74162e096bbe2954`);
  `styles.ts` 46,394 B `REPORT_CSS` + 1,350 B `BASELINE_CSS` (file 47,944 B,
  SHA-256 `06b8cc4940ea1199b40220910da435e8f445c1e147755d2390f5312d5be95387`);
  `client-bundle.ts` 17,487 B `CLIENT_SCRIPT` (budget 17,500) + 3,353 B
  `BASELINE_SCRIPT` (budget 6,000) (file 21,837 B, SHA-256
  `011a125807d6dc1a8c8ab825e91bb65af3d3563df242ebe836df0039ce33f2f4`).
  Asset pins in `test/helpers/asset-pins.ts`:
  `CLIENT_SCRIPT_SHA256` `fb906f8018980d7b439f09f474db05369c6009f1bc810c506090817a75950ed0`;
  `REPORT_CSS_SHA256` `6b31180c13d49a138044659802901b3346b8a5fc6db89e441c18873a50fcea35`.
- Package metadata hashes (unchanged at baseline): `package.json` version
  `0.10.0`, 4,542 B, SHA-256
  `978fbda67ee30a9dca419bca3762d846ef1718f2e5d52a8a469699edb1ebb416`;
  `package-lock.json` 181,780 B
  `4389a3e6d0afb3f1f3a1d06a3c754b5c7f64de2995bde572614469900a102ca5`;
  `THIRD-PARTY-NOTICES.md` 1,563 B
  `a6cc335ff96dd54c2e4aa967ab8ad57c5c1e4ff0c31913ed6d963bc0fe71a5d343`.

## Default report, summary, email, CI, manifest and history pins

Read from the current tests/pins and verified by the green focused baseline
batch at `615bf8a` (not copied from 0.10.0 release literals):

- Parity report HTML (`test/tooling/build-parity.test.ts`):
  `eba3e40494b60c50c1ff557daa2191e91156ba9d7ebe24810582d946563b79a3`.
- Screenshot fixture S17 (`test/cli/pdf-format-cli-s17.test.ts`): report SHA-256
  `d34196f503f97f0dbe1f3894698afcf6c9b2a85957f5c45040fcb1e6b6acb426`;
  summary SHA-256
  `09c4be0d7b20f5f9981521956e94d3b7cffc7a932856850090d49c3cce9b2da8`.
  S18 (`test/cli/pdf-header-cli-s18.test.ts`): report SHA-256
  `52b49cbec6369822594bdcead9ad64726261d0de8ac99427698d5c938a5d031f`;
  same summary SHA.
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
- CI fixture default report HTML (`test/report/s28-ci-url-parity.test.ts`):
  `ci-full.ndjson`
  `e82aa4f9c21716872d4f7482740046f705d28f2aa27288490c0d183a6cfc324b`;
  `ci-url-only.ndjson`
  `04a101e56b94d7a1b9d711456d8828cd2e15083de5efc53004deef976d64f14b`;
  `ci-unsafe.ndjson`
  `ba1e1c507cff61441f5237b342dfded2e4c91ef5ad6cb7c8301938119cf60ced`.
- Manifest baseline (`test/summary/redact-paths-summary.test.ts`, schema 1,
  redaction fixture, `run.json`): 796 B
  `0bada12eaa1eb34781300fd3f805a4dcb214040ba53cb483ced85d602d1baf3d`;
  summary baseline 1,373 B
  `3efe28eda13544630bc5f46c7845eafb57228381447b908a89fa543cfed2b626`;
  history baseline 854 B
  `0c58479bd2fdf4dbbbda93ef514a575aa483de1faba7e7598aac042382ecaa44`.

## Baseline test runs

- Focused pin/docs/sibling batch (`build-parity`, `display-uri-hardening-s9`,
  `report-surfaces`, `cli-equivalence`, `capabilities`, `cli-attachment-roots`,
  `redact-paths-ci`, `redact-paths-summary`, `email-metadata-cli`,
  `pdf-format-cli-s17`, `pdf-header-cli-s18`, `pdf-paper-cli`, `pdf-footer-cli`,
  `pdf-paper-docs`, `pdf-footer-docs`, `agent-interface-docs`): **16 files
  passed, 505 passed | 1 skipped (506 tests)**, 4.93 s.
- Extra CI/i18n pin batch (`ci-baseline-lists`, `s28-ci-url-parity`,
  `i18n-catalog`): **3 files passed, 77 passed**, 808 ms.
- No full `npm run check` / `npm run test:e2e` at baseline; the full gate is
  task 5.1 after implementation.

## Cross-sibling coordination at baseline

- Canonical six-change 0.11.0 order (implementation/archive, never concurrent;
  all pin-changing changes sequential): `pdf-paper-size` → `pdf-footer-text` →
  `pdf-size-warning` → `pdf-os-sandbox` → `tagged-pdf` → `email-default-wrap`.
  At `615bf8a`, `pdf-paper-size` and `pdf-footer-text` are landed (unarchived,
  spec sync at 0.11.0 closeout) and no later sibling has landed.
- Shared files have a single writer at a time: `src/pdf.ts`, `src/cli.ts`,
  `src/cli/args.ts`, `src/cli/options.ts`, `src/cli/plan.ts`,
  `src/cli/execute.ts`, `test/e2e/helpers.ts`,
  `test/cli/cli-equivalence.test.ts`, parity fixture/build-parity/display-uri/
  report-surfaces pins, `docs/PDF.md`, `docs/AGENT-INTERFACE.md`,
  `docs/LIMITATIONS.md`, `docs/BACKLOG.md`, `docs/DROP-IN-VALIDATION.md` and
  help/docs surfaces.
- No pin-changing sibling runs concurrently with this change. This change has
  rebased its contract/docs/help references and parity plan on both landed
  siblings before Red/implementation (recorded in `pir-dxr-evidence.md`).

## Implementation GREEN evidence (tasks 3.1–4.4, 2027-01-01)

Implementation slice committed locally as `2179246`
(`feat(cli): warn when generated PDF exceeds --max-size threshold (B-028)`).
`src/cli/execute.ts` (`writePdf` returns the written `bytes.byteLength` after
the atomic write; `executePlan` emits the single PDF warning line in the
existing post-write warning block after the report HTML warning and before the
skipped-attachment warning) and `src/cli.ts` (`--max-size` help line only:
`      --max-size <mb>  Warn when the report or PDF exceeds this size (default 10)`)
changed. `src/pdf.ts`, `PdfOptions`, `src/cli/args.ts`, `options.ts`, `plan.ts`,
`capabilities.ts` and `warnings.ts` stayed untouched. Rationale for the separate
`test/cli/pdf-size-warning-order.test.ts`: `test/cli/cli-execute.test.ts` is
pinned at 1,503 lines in the size-ratchet allowlist, so focused `executePlan`
ordering cases live in the new file (recorded in `red-run.md`).

### Measured CLI surface after implementation

| Invocation | Exit | Stream | Bytes | SHA-256 |
| --- | ---: | --- | ---: | --- |
| `--help` | 0 | stdout | **3,929** | `222522416d6fce015cba83edee7a2a2b2ec334363cdfc2a7bddcac4674d1ded2` |
| bare usage (`[]`) | 2 | stderr | **3,929** | `222522416d6fce015cba83edee7a2a2b2ec334363cdfc2a7bddcac4674d1ded2` |
| `--version` | 0 | stdout | **7** | `dc24feb5bd35084d8ae32a4eafbec12352707d4662401fcbcc9bbd696cde77a9` (unchanged) |
| `--capabilities` | 0 | stdout | **1,464** | `fa405b0483a90f8f23a6e55b3485968c8064d890998b377275e07ca0647f6e28` (unchanged) |

- Replacing only the new `--max-size` line back with the baseline wording yields
  exactly 3,922 B / `401aa092752f19f19485f86161c9ef15d416399d45d1c5e09dd011ea009f6a33`;
  no landed sibling PDF option line changed or disappeared. `--help` and bare
  usage pins in `test/cli/cli-equivalence.test.ts` re-pinned to 3,929 B /
  `22252241…`; capabilities pins, `docs/AGENT-INTERFACE.md` capabilities JSON
  block (byte-identical to `capabilitiesJson()`) and `--capabilities --max-size 5`
  rejection stayed at baseline.

### Measured bundles, parity and package surface

| Surface | Bytes | Delta vs baseline | SHA-256 | Ceiling / headroom |
| --- | ---: | ---: | --- | --- |
| `dist/cli.js` | **515,562** | +417 B (+0.081 %) | `a7e591caad56dd7101a65065621c21fcd0b274dcd10bf6edbe6126c307b460d6` | 525,873 / 10,311 B |
| `dist/index.js` | **440,425** | 0 | `57cd06016745fb49be4c8a57f2283ec7a1b73d8f45c35b1cf0f1ad0d481814cd` | 449,233 (unchanged) |
| `dist/compat/cucumber-html-reporter.js` | **18,761** | 0 | `8278d0da009fbfa8f4449246004c745c28acf9827300f95012be52a66df7df60` | 19,136 (unchanged) |
| `dist/compat/cucumber-html-reporter.cjs` | **300** | 0 | `9b06de9cca8471d62d8e13a3cde0848f6149ce7f97b48301f36f85de0aa32f64` | 306 (unchanged) |

- `npm run parity:update -- "--baseline=pdf-size-warning over pdf-footer-text over pdf-paper custom paper on 0.10.0 release on 0.9.0 baseline 2b57000"`
  updated only the fixture baseline label and `dist/cli.js`
  `preChangeBytes` (515,145 → 515,562) / `ceilingBytes` (525,447 → 525,873,
  `floor(515562 * 1.02)`); declarations, manifest hash `6c30b2d7…`, public
  hashes, report SHA `eba3e404…`, compat/index bundles and counts stayed equal
  to the implementation-start baseline. `expectedPreChangeBytes['dist/cli.js']`
  in `test/tooling/build-parity.test.ts` and the `dist/cli.js` ceiling pin in
  `test/report/display-uri-hardening-s9.test.ts` (2,069 lines, line-neutral)
  re-pinned to the measured values; no other ceiling pin changed.
- Declaration manifest SHA-256 `6c30b2d7d30fb979ac4bea0c531cb459ff29030798d65ba35a99644d48d3d955`,
  `dist/pdf.d.ts` unchanged `cdbf0562…`; **83 declarations** (82 `.d.ts` +
  1 `.d.cts`), **90 dist entries**, **106 tarball entries** — all equal to
  baseline. `npm run package:check` passed (publint + attw, 106 tarball
  entries); `git diff --exit-code package.json package-lock.json
  THIRD-PARTY-NOTICES.md` exited 0. `catalogs.ts` 34,541 B `69208994…`,
  `client-bundle.ts` 21,837 B `011a1258…`, `styles.ts` 47,944 B `06b8cc49…` all
  equal baseline; no new source, declaration, dist or tarball entry; no
  generated/local artifact tracked.
- Default report/email/CI/summary/history pins equal baseline: focused pin
  batch (`email-metadata-cli`, `redact-paths-ci`, `redact-paths-summary`,
  `pdf-format-cli-s17`, `pdf-header-cli-s18`, `ci-baseline-lists`,
  `s28-ci-url-parity`, `cli-attachment-roots`, `capabilities`) **9 files,
  111 passed**; same default hashes as the baseline table above.

### Test results (GREEN)

- Task 3.1 batch (`test/cli/pdf-size-warning.test.ts`,
  `test/cli/cli-execute.test.ts`, `test/cli/cli-pdf.test.ts`,
  `test/cli/cli-size-warning.test.ts`, `test/cli/pdf-format-cli-s17.test.ts`,
  `test/cli/pdf-header-cli-s18.test.ts`, `test/render/size-diagnostics.test.ts`,
  `test/cli/pdf-size-warning-order.test.ts`, `test/cli/pdf-footer-cli.test.ts`,
  `test/cli/pdf-paper-cli.test.ts`): **10 files, 173 passed**.
- Task 3.2 docs test: `test/docs/pdf-size-warning-docs.test.ts` **8 passed**;
  help delta verified against the rebased baseline (3,922 B / `401aa092…`).
- Task 3.3 API/PDF/i18n (`pdf-size-warning-api`, `pdf`, `pdf-header-s18`,
  `package-pdf`, `pdf-footer`, `pdf-paper`): **6 files, 58 passed | 2 skipped**;
  `npm run i18n:check` **29 passed** (232 keys × 2 locales).
- Task 4.1 full `test/docs`: **21 files, 143 passed**; intentional guard update
  only in `test/docs/featureless-messages-docs-s8.test.ts` (`Last verified`
  date pin 2026-12-31 → 2027-01-01 matching `docs/LIMITATIONS.md`).
  `DESIGN.md`/`docs/ARCHITECTURE.md` contain only historical 0.10.0 recorded
  bundle values (with SHAs and historical framing), not the current parity
  baseline, so those historical numbers were left unchanged.
- Task 4.2 batch (`cli-equivalence`, `capabilities`,
  `agent-interface-docs`, `pdf-format-docs-s17`, `pdf-header-docs-s18`,
  `pdf-size-warning-docs`): **6 files, 45 passed | 1 skipped**.
- Task 4.3 batch (`build-parity`, `display-uri-hardening-s9`,
  `report-surfaces`, `render-characterization`): **4 files, 399 passed**.
- Post-packaging combined pin/new-test batch: **12 files, 136 passed**.
- Tasks 3.1–4.4 ticked in `tasks.md`; tasks 5.1–5.4 remain open (full gate,
  host rows 1–5, blind reviews, final contract verification). No push, tag,
  stage, archive or version bump.
