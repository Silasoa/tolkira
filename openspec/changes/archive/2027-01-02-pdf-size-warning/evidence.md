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

Traceability: the final code/docs commits for tasks 3.1–4.4 are `2179246`
(implementation), `32fcf1b` (docs/help/parity re-pins) and `259f61a`
(type-aware lint fix in the API test); the task 5.2 host record commit is
`226fcad`. Task 5.1 full-gate counts are recorded by the coordinator after the
gate runs and are not asserted here.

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

## Host validation and CMP parity evidence (task 5.2, 2027-01-01)

Date: 2027-01-01. Branch `main`, HEAD
`259f61a4c9dbbb724269318e5e012933fe76cd7e` (`259f61a`, clean tree before these
docs edits). Fresh `npm run build` (exit 0) produced the built CLI used for
every row: `dist/cli.js` **515,562 B** (SHA-256
`a7e591caad56dd7101a65065621c21fcd0b274dcd10bf6edbe6126c307b460d6`, ceiling
525,873 B), `dist/index.js` 440,425 B (SHA-256
`57cd06016745fb49be4c8a57f2283ec7a1b73d8f45c35b1cf0f1ad0d481814cd`); built
compat `dist/compat/cucumber-html-reporter.js` 18,761 B (SHA-256
`8278d0da009fbfa8f4449246004c745c28acf9827300f95012be52a66df7df60`, unchanged).
Built CLI, not a packed tarball. Host: Windows 11 Pro `10.0.26300` x64
(`win32`), Node `v26.15.1`, npm `12.2.3`, Playwright/`playwright-core` `1.66.1`,
Chromium `161.0.8219.4` (installed `chromium-1260` headless shell), OpenSpec
`2.5.0`.

Evidence root: `%TEMP%\tolkira-0110-pdf-size-hosts` (temporary; per-variant
reports/PDFs/JSON, `validate-size.mjs`, copied `pdf-analysis.mjs` and
`results.json` not committed; temporary root removed after recording). Host
repos were not modified; no production code, tests, scripts or pins were
edited; no generated PDFs/reports were committed.

### Protocol, pinned inputs and commands

All five required rows (`docs/DROP-IN-VALIDATION.md` rows 1–5), six input
variants (row 1 story JSON + compat shim story/group, row 2 `out.json` and
`out.ndjson`, row 3 Playwright JSON, row 4 Surefire directory, row 5
Cucumber-JSON), ran on the built `dist/cli.js` with the pinned 0.8.0 host inputs
reused read-only from `%TEMP%\tolkira-0.8.0-host-row1` through
`%TEMP%\tolkira-0.8.0-host-row5`. **Host suites, Maven and Docker were not
re-invoked because the pinned producer artifacts did not change** (all inputs
were hash/byte-verified before any run; re-run the producer host only if an
artifact changes). Input verification:

| Variant | Pinned input | Bytes | Verified SHA-256 |
| --- | --- | ---: | --- |
| `row1-story` | `row1\artifacts\reporting_507f1f77bcf86cd799439011_1795375101243.json` | 9,782 | `6bf468020d7d59af5de1889ecb4a2f2149841b18c575c08592cbc59d8e11584c` |
| `row1-group` | `row1\artifacts\group-mode\*.json` (2 files) | 8,956 + 9,033 | `fb673660d4a05f56f385907b60cab70038f4f8e068aeb0387abb5b9bde5fea58`, `91554b1e1e002fa7784645ed712dc38afb603e4b6aa24886bf5fd01dcd22f1bf` |
| `row2-out-json` | `row2\cases\cucumber-js-json\input\out.json` | 3,302 | `6a76cacc6a7119c2ab17832100cd4d9d15dd8ddaa013d24c8e21d0c693cebc66` |
| `row2-out-ndjson` | `row2\cases\cucumber-js-ndjson\input\out.ndjson` | 9,974 | `765ba5049f56fef25fa3a88e64632a1b32090ed6d9d4c025cf3d729de31e1de6` |
| `row3-playwright` | `row3\report-check\playwright.json` | 234,816 | `03ecec3b4156befa286560b4b8cb813cf352dbc532317573dd898b500a84de9b` |
| `row4-surefire` | `row4\host\target\surefire-reports\` | 18 XML = 938,743 (36 files = 945,561) | count/sum verified |
| `row5-cucumber` | `row5\input\cucumber.json` | 14,774 | `186394cc85e5fb2100eee95b7b9af31b80b65e8b761e90d23da09b78c9c03095` |

Commands per variant (`<input>` is the variant path above; `--title
"Host <PDF>"` used throughout to match the landed sibling host-row baseline;
outputs written inside the temporary evidence root):

1. baseline report/JSON: `<input> --out report.html --json --title "Host <PDF>"`;
2. default PDF: `<input> --out report-default.html --pdf default.pdf --json
   --title "Host <PDF>"`;
3. forced warning: `<input> --out report-warn.html --pdf warn.pdf --json
   --title "Host <PDF>" --max-size 0.001`;
4. raised threshold: `<input> --out report-max1.html --pdf max1.pdf --json
   --title "Host <PDF>" --max-size 1`;
5. German default: `<input> --out report-de.html --pdf default-de.pdf --json
   --title "Host <PDF>" --locale de`; German forced warning: same with
   `--max-size 0.001` writing `report-de-warn.html` / `warn-de.pdf`;
6. no PDF: `<input> --out report-nopdf.html --json --title "Host <PDF>"
   --max-size 0.001`;
7. PDF-only threshold (between HTML and PDF sizes): row 1, row 2 JSON/NDJSON
   and row 5 with `--max-size 0.1`; row 4 with `--max-size 0.3`, each with
   `--out report-pdfonly.html --pdf pdfonly.pdf --json --title "Host <PDF>"`.
   Row 3 skipped: HTML 292,553 B > PDF 286,131 B, so a PDF-only warning is
   impossible;
8. row 1 compat shim: built `dist/compat/cucumber-html-reporter.js`
   `generate(options)` with Seed-Test's exact options (`theme: bootstrap`,
   `reportSuiteAsScenarios: true`, `launchReport: false`,
   `storeScreenshots: false`, `screenshotsDirectory`,
   `metadata: {App Version 1.8.1, Test Environment STAGING, Parallel Scenarios,
   Executed Remote, Platform win32}`, `name: Seed-Test Report: <name>`, story
   `jsonFile` and group `jsonDir`), inputs copied into the evidence root; group
   generated twice (second run with sidecar present).

`results.json`: **682 checks passed, 0 failed**. All CLI runs exited 0. Every
variant output directory contained only the expected files (14 each for rows
1, 2 JSON/NDJSON, 4, 5; 12 for row 3 because the PDF-only threshold run is
impossible) with no `.tmp`/partial leftovers.

### Per-variant PASS and measured values

Every variant passed (`HOST ROWS PASS`). Default report HTML and `--json`
summary bytes/SHA-256 stayed byte-identical to the implementation-start
baseline across baseline, default PDF, forced warning, raised threshold, German
runs and no-PDF runs. Default A4 PDFs stayed valid (`%PDF-` header and `%%EOF`),
with A4 MediaBox **595.91998x842.88 pt**, content insets left/bottom **33.75
pt**, right **34.1817 pt**, top **34.1456 pt** (12 mm nominal 34.0157 pt; all
within ±2 pt), and page counts, image counts and byte lengths equal to the
landed sibling host-row baseline (`pdf-footer-text` re-check at `3d1ee38`, same
tree as implementation start `615bf8a`; that is the recorded real-Chromium
baseline, so no pre-change Chromium PDF was rebuilt separately). Chromium PDF
SHA-256 differs across separate launches (metadata/IDs) and is recorded for
information only, never asserted equal.

| Variant (row) | Report HTML | JSON summary | Default A4 PDF (bytes · pages/images) | German default PDF | Forced `--max-size 0.001` stderr (order) | PDF-only threshold | Outputs |
| --- | --- | --- | --- | --- | --- | --- | ---: |
| `row1-story` (1) | 100,218 B / `5c646464819fdbc8c6b1cf1aadfcdb7ebc780c51962f3197b3282965746b9ea3` | 3,497 B / `114398c08b7d…` | **124,538** · 5/2 | **130,934** · 5/2 | 2 lines: HTML `0.1 MB` then PDF `0.1 MB` | `--max-size 0.1` -> PDF only `0.1 MB` above `0.1 MB` | 14 |
| `row2-out-json` (2) | 82,041 B / `c0aec98983be648a0e60b88872fba85b210783b87a832bae06b594104bbdd3fb` | 2,191 B / `d0dc05eab649…` | **117,264** · 4/1 | **122,025** · 4/1 | 2 lines: HTML `0.1 MB` then PDF `0.1 MB` | `--max-size 0.1` -> PDF only `0.1 MB` above `0.1 MB` | 14 |
| `row2-out-ndjson` (2) | 82,317 B / `0f6229f34244b37997289d4d1dd26ba75ece4a51ea34938a0557398394d99d8a` | 2,191 B / `d0dc05eab649…` | **118,027** · 4/1 | **123,367** · 4/1 | 2 lines: HTML `0.1 MB` then PDF `0.1 MB` | `--max-size 0.1` -> PDF only `0.1 MB` above `0.1 MB` | 14 |
| `row3-playwright` (3) | 292,553 B / `c24e818c100b40c13d62b5662e47eb60e9c64a3cd0141758f4ef496c1c570e8e` | 73,582 B / `ffcf5697e8b6…` | **286,131** · 45/0 | **289,523** · 45/0 | 2 lines: HTML `0.3 MB (input 0.2 MB, attachments 0.0 MB decoded)` then PDF `0.3 MB` | skipped (HTML > PDF) | 12 |
| `row4-surefire` (4) | 287,654 B / `100bc0b629e848693e957fabad341867e0bf38a662b7afcfd9ce4fc31f13eee7` | 44,080 B / `77559d167e15…` | **363,256** · 63/0 | **365,320** · 63/0 | 2 lines: HTML `0.3 MB (input 0.9 MB, attachments 0.1 MB decoded)` then PDF `0.3 MB` | `--max-size 0.3` -> PDF only `0.3 MB` above `0.3 MB` | 14 |
| `row5-cucumber` (5) | 104,768 B / `9dd4494e83c6e07a8916fe1ce260dc2d30820a26691f6a252d6f6b7d83482d97` | 11,166 B / `808c41c04c08…` | **148,942** · 10/0 | **152,117** · 10/0 | 2 lines: HTML `0.1 MB` then PDF `0.1 MB` | `--max-size 0.1` -> PDF only `0.1 MB` above `0.1 MB` | 14 |

Summary counts verified from parsed `--json` stdout and unchanged across runs:
row 1 1 feature / 3 scenarios (2 passed, 1 failed) / 12 steps / 1 attachment
5,234 B; row 2 JSON and NDJSON each 1 feature / 2 scenarios (1 passed, 1 failed)
/ 5 steps / 2 attachments 140 B; row 3 3 features / 123 scenarios (121 passed,
2 skipped) / 236 steps / 4 attachments 161 B; row 4 20 features / 79 scenarios
(77 passed, 2 skipped) / 79 steps / 28 attachments 69,184 B; row 5 3 features /
8 scenarios (8 passed) / 54 steps / 18 attachments 498 B. German report HTML
sizes (not baseline-pinned; identical between German default and forced-warning
runs): row 1 102,272 B, row 2 JSON 83,942 B, row 2 NDJSON 84,240 B, row 3
297,067 B, row 4 290,482 B, row 5 106,819 B.

**Forced warning exact copy and order.** With `--max-size 0.001`, every variant
emitted exactly two stderr lines in order (report HTML warning first, PDF size
warning second), exit 0, machine `--json` stdout byte-identical to baseline,
report HTML bytes/SHA-256 unchanged, and PDF byte length/pages/images/MediaBox/
insets/extracted text identical to the default run (only Chromium SHA-256
differs). Example row 1 stderr:

```
tolkira: warning: report HTML is 0.1 MB (input 0.0 MB, attachments 0.0 MB decoded), above the 0.001 MB threshold; large screenshots or videos inflate the HTML and the PDF.
tolkira: warning: PDF is 0.1 MB, above the 0.001 MB threshold; large screenshots or attachments inflate the PDF and can exceed CI artifact, mail or memory limits. Reduce scope or attachments, or use browser print for a filtered view.
```

The same exact two-line English copy (with each variant's measured sizes)
appeared under `--locale de` too; German CLI warnings stay plain English while
the German report/PDF content is unchanged between the German default and
forced-warning runs. `--max-size 1` emitted empty stderr, exit 0, and identical
stdout/report/PDF bytes on all six variants (no warning when the threshold is
raised). Without `--pdf`, `--max-size 0.001` emitted only the report HTML
warning line (no PDF size warning; exit 0; report/summary unchanged). On rows
1, 2 JSON/NDJSON, 4 and 5 a threshold between HTML and PDF produced only the
PDF size warning (for example row 1 `--max-size 0.1`: `PDF is 0.1 MB, above the
0.1 MB threshold; ...`, while HTML stayed below the 104,857.6-byte threshold;
row 4 `--max-size 0.3`: `PDF is 0.3 MB, above the 0.3 MB threshold; ...`).

**Capabilities and surface invariants.** `--capabilities` stayed **1,464 B**
(SHA-256 `fa405b0483a90f8f23a6e55b3485968c8064d890998b377275e07ca0647f6e28`);
`--capabilities --max-size 5` still exits 2 with the capabilities-alone message
and empty stdout; `--version` prints `0.10.0`; `--help` is 3,929 B / `22252241…`
(current pin, sibling options preserved).

**Row 1 compat shim.** Built `dist/compat/cucumber-html-reporter.js` (18,761 B,
`8278d0da…` unchanged) generated: story `100,795 B` (`ae0bdac2…`), group
`119,380 B` (`c8a0aeeb…`), sidecar `21,579 B` (`f2dcd170…`), byte-identical to
the local pinned 0.10.0 host-matrix compat baseline (`out-final/compat/cjs`;
report shell and compat bundle unchanged) and unchanged when the group run
repeats with the sidecar present. Sidecar JSON is deep-equal to the old
reporter's 21,580 B sidecar apart from the documented trailing LF; counts/
status/attachments (story 1 feature / 3 scenarios 2 passed 1 failed / 12 steps /
1 attachment 5,234 B; group 2 / 4, 3 passed 1 failed / 16 steps / 2 attachments
10,468 B) and the three expected ignored-option warnings are unchanged; the shim
emitted zero stdout/stderr bytes and no PDF warning.

### CMP parity comparison (PDF/CLI delivery behavior and size-warning posture)

Per `docs/agents/review.md` CMP (official Cucumber HTML formatter first, then
MCHR, Allure, Playwright), using local pinned installs/artifacts read-only and
no network/package installation: official `@cucumber/html-formatter@24.4.0`,
`multiple-cucumber-html-reporter@4.6.0` and `allure@3.22.1` in `%TEMP%\cmp-*`,
and repo-installed `playwright`/`playwright-core` `1.66.1` (types and CLI
help). Findings:

| Peer | Built-in PDF / size-warning posture | Comparison with Tolkira's advisory `--max-size` PDF warning | Gap / what not to copy |
| --- | --- | --- | --- |
| Official `@cucumber/html-formatter@24.4.0` | No package `bin`/CLI; HTML formatter only; no built-in PDF export, no `@page`/`@media print`/`window.print`, no header/footer template, no report/PDF size threshold or warning (research notes also record the huge-report issue #62) | Tolkira adds an additive plain-English stderr size warning sharing `--max-size` (default 10 MB) while keeping exit 0, PDF bytes and `--json` stdout unchanged; no official behavior to diverge from | No parity gap. Do not copy React runtime/client-side search index/huge-report architecture or claim pixel/DOM parity; keep Tolkira advisory-only (no hard cap/streaming). |
| MCHR `multiple-cucumber-html-reporter@4.6.0` | CLI `mchr` (email/messages/language/log-level/silent); generates a Tailwind/CDN HTML folder; no PDF/print CSS or header/footer template; no report/PDF size warning (`max-size` appears only in a types comment for attachment-modal resizing `modalResizable`); `pageFooter` is HTML-only | No MCHR PDF or PDF-size-warning equivalent; Tolkira's shared threshold and silent raising knob are additive CLI delivery semantics | No parity gap. Do not copy folder/CDN/custom-script delivery, browser auto-open, or MCHR `pageFooter`; existing product boundaries cover differences. |
| Allure `3.22.1` | CLI commands for report generation/history/agent; no `pdf` command, no built-in PDF export, no print stylesheet; `AGENT_HUMAN_REPORT_THRESHOLD` is a result-count mode threshold, not a file-size warning | No Allure PDF-size warning posture to match; Tolkira keeps the warning stderr-only, advisory and CLI-only (API `renderPdf` silent) | No parity gap. Do not copy folder/server defaults, plugin marketplace, history/retries or analytics; no overclaim. |
| Playwright `1.66.1` | CLI `playwright pdf [options] <url> <filename>` supports `--paper-format`, selector/timeout/browser flags, no `--max-size` and no size warning/cap; `page.pdf` types expose `format`/header/footer templates/`tagged` etc., no size threshold or warning | Tolkira intentionally keeps the warning advisory on the CLI artifact and never refuses/rewrites the PDF or adds a size option to `PdfOptions`; raising `--max-size` silences both HTML/PDF warnings; API stays silent | Deliberately narrower, documented surface; do not copy Playwright's arbitrary header/footer template classes (`url`/`date`/`title`) or add a hard cap/streaming in this slice. |

**CMP conclusion:** no new parity gap and no overclaim found in the shipped
docs (`docs/PDF.md`, `docs/AGENT-INTERFACE.md`, `docs/LIMITATIONS.md` describe
the advisory warning, shared `--max-size`, strict-above boundary, one-decimal
MiB-as-MB rounding, English stderr, unchanged bytes/stdout/exit and silent
API). Difference posture is covered by existing documented product boundaries
(no hard cap/discard/compression/streaming, Chromium-only, API silent); no new
GitHub issue/backlog follow-up is genuinely needed.

### Limitations and checks

- Built `dist/cli.js`/`dist/index.js` at HEAD `259f61a`, not a packed tarball;
  full packed five-row matrix belongs to release preparation.
- Host suites, Maven and Docker were not re-invoked because the pinned native
  0.8.0 artifacts are unchanged (hash-verified on disk).
- Chromium-only on Windows; host inputs are English plus the German-locale
  variant. Chromium PDF SHA-256 is not byte-deterministic across launches;
  shape/page count/MediaBox/insets/text/byte length were compared and byte
  lengths matched the recorded baseline.
- Row 3 cannot produce a PDF-only threshold warning because its report HTML is
  larger than its PDF; the ordered two-line warning and the PDF-only case are
  covered on the other variants plus the unit/CLI tests.
- No generated PDFs, reports, scripts or `results.json` were committed; the
  temporary evidence root was removed after recording. `npm run hygiene`,
  `git diff --check` and the focused docs guards are green; only task `5.2` was
  ticked in `tasks.md`, leaving `5.1`, `5.3` and `5.4` untouched. Local commit
  only; no push, tag, stage, archive or version bump.

## Full gate (task 5.1, 2027-01-01)

- **HEAD:** `e8aeec3` (code/docs `2179246`/`32fcf1b`/`259f61a`, host record
  `226fcad`, review-doc fixer `e8aeec3`; clean tree; version stays `0.10.0`).
  `e8aeec3` touches only docs/evidence/change artifacts; built
  `dist/cli.js` 515,562 B / `dist/index.js` 440,425 B are identical to
  `259f61a`.
- **`npm run hygiene`:** PASS (ratchet ok, 398 files checked, 14 allowlisted,
  56 over soft).
- **`npm run check`:** PASS — `i18n:check`, `assets`, `typecheck`, `lint`
  (type-aware, zero warnings), `lint:dead`, `format:check`, `build`,
  `test:coverage`; unit tests **238 files, 4,739 passed | 64 skipped (4,803)**.
- **`npm run test:e2e`:** PASS on `259f61a` (same built artifacts; later
  commits docs/test-only): **927 passed | 48 skipped** (5.2 min).
- **`npm run package:check`:** PASS — `tolkira-0.10.0.tgz`, 106 entries,
  publint all good.
- **Measured pins:** `dist/cli.js` **515,562 B** (+417 B) / SHA `a7e591ca…` /
  ceiling **525,873** (headroom 10,311 B); `dist/index.js` 440,425 B / ceiling
  449,233; compat 18,761 B ESM / 300 B CJS; `--help`/bare usage **3,929 B** /
  SHA `222522416d6fce015cba83edee7a2a2b2ec334363cdfc2a7bddcac4674d1ded2`
  (baseline 3,922 B / `401aa092…`; only `--max-size` line differs);
  `--capabilities` 1,464 B / `fa405b04…`, `--version` 7 B / `dc24feb5…`
  unchanged; declarations/dist/tarball **83/90/106**; manifest `6c30b2d7…`,
  report `eba3e404…`, public hashes unchanged; catalogs/client/styles hashes
  equal baseline; default report/email/CI pins green in the suite.
- **Host rows:** all five DROP-IN rows PASS (`226fcad` record above),
  682 checks passed, 0 failed; default report/JSON hashes and default PDF byte
  lengths/pages/MediaBox/insets equal the implementation-start baseline;
  ordered HTML-then-PDF warnings verified.
- Task `5.1` ticked; `5.3` (reviews/evidence) and `5.4` remain open.

## Blind reviews and final contract check (tasks 5.3–5.4, 2027-01-01)

- **Round 1 at `259f61a`:** SEC PASS (numeric-only stderr, no path/HTML/input,
  validation unchanged, API silent), CR PASS, PCA PASS (O(1) `byteLength`
  check, no re-read/re-encode, no hot-path/memory regression; PCA triggered by
  the PDF-size/memory topic), STR PASS (budgets/ratchet ok; separate order-test
  file rationale accepted and recorded), CMP PASS (no parity gap; advisory
  warning honest; notes on LIMITATIONS wording/CI/COMPATIBILITY mentions),
  SCR FAIL (only task 5.1 gate evidence pending/tick plus stale status header;
  content/diff compliant), DAR FAIL (stale `tasks.md` header/1.1 text and stale
  `proposal.md` Impact test surface; docs content accurate). ILA not triggered
  (no catalog/localized change), UXR not triggered (no report shell/visual
  change), PSA not triggered (no prompt/skill changes).
- **Fixer round:** `e8aeec3` (docs/change-artifacts only: tasks header/1.1/2.3
  status, proposal test surface, clean LIMITATIONS Print/PDF wording, CI and
  COMPATIBILITY mentions, evidence traceability, concrete B-028 revisit trigger
  keeping resolved row); host record `226fcad`; coordinator gate record
  `013be51` (`npm run hygiene`, check 238 files/4,739 passed/64 skipped, e2e
  927 passed/48 skipped on unchanged build `259f61a`, package 106 entries,
  measured pins/baseline comparisons; host rows PASS 682 checks).
- **Re-review at `013be51`:** SCR PASS (blockers/notes resolved; focused
  docs/warning tests 157 passed); DAR PASS (docs tests 21 files/143 passed;
  blockers resolved). All seven engaged roles PASS (SCR, CR, DAR, STR, SEC,
  PCA, CMP); no blockers remain.
- **Final contract check (5.4):** `openspec validate pdf-size-warning --strict`
  exit 0 `Change 'pdf-size-warning' is valid`, zero warnings;
  `openspec validate --specs` 10 passed, 0 failed (only pre-existing
  requirement-length warnings in unchanged main specs). Parity baseline string
  `pdf-size-warning over pdf-footer-text over pdf-paper custom paper on 0.10.0
  release on 0.9.0 baseline 2b57000` keeps `0.9.0`/`2b57000`. Landed siblings
  `pdf-paper-size` and `pdf-footer-text` options, wording, help-line order and
  pins are preserved across deltas/docs/tests/pins. Tracking issue #50 updated
  and left open until 0.11.0 release closeout; change unarchived; no
  version/tag/stage/publish action.

## GitHub Actions evidence (2027-01-01)

- Push of `8513941`: CI run
  [53181891620](https://github.com/Silasoa/tolkira/actions/runs/53181891620)
  — all 13 jobs success after retrying the macOS job: changes, hygiene, check
  (22/24/26), check-windows, workflows, package, e2e
  chromium/firefox/webkit, **e2e-macos success** (earlier attempts were
  cancelled by GitHub macOS runner capacity without being acquired by a runner;
  the retry at 20:09Z completed success in 4.6 min; no test/code failure).
  Container smoke
  [53181891853](https://github.com/Silasoa/tolkira/actions/runs/53181891853)
  success; CodeQL
  [53181891677](https://github.com/Silasoa/tolkira/actions/runs/53181891677)
  success; Scorecard
  [53181891595](https://github.com/Silasoa/tolkira/actions/runs/53181891595)
  success.
- Docs-only follow-up push `1f38c60` (issue #51/B-029 prep): CI run
  [53189740412](https://github.com/Silasoa/tolkira/actions/runs/53189740412)
  success (expected docs-only skip of browser jobs; checks/hygiene/package
  green); Container smoke
  [53189740431](https://github.com/Silasoa/tolkira/actions/runs/53189740431),
  CodeQL
  [53189740418](https://github.com/Silasoa/tolkira/actions/runs/53189740418),
  Scorecard
  [53189740377](https://github.com/Silasoa/tolkira/actions/runs/53189740377)
  success.
