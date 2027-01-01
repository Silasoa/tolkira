# Baseline evidence — pdf-footer-text (B-022)

Date: 2027-01-01. Change `pdf-footer-text`, backlog **B-022** (provenance:
closed issue #13). Branch `main`, exact starting commit
`64cd87d15733f22a0e9f649114988150828dd7f8` (`64cd87d`,
`docs(pdf): record review evidence and finalize handover (B-030)`), clean
tracked tree; `pdf-paper-size` landed completely on `main` in commits
`8e5deb9..64cd87d`. Host: Windows `win32`/x64, Node `v26.15.1`, npm `12.2.3`,
OpenSpec `2.5.0`, Playwright `1.66.1`. This baseline is the measured pre-change
tree at implementation start (2027-01-01); 0.10.0 release values in
`design.md` are historical/indicative only and are not used as normative
literals. `npm run build` regenerated only gitignored `dist/`; no production,
test, script, package or lockfile file was edited.

## Starting tree and sibling status

- `git status --short`: clean before these OpenSpec prep edits.
- `git rev-parse HEAD`: `64cd87d15733f22a0e9f649114988150828dd7f8`.
- `git diff --exit-code -- src test scripts package.json package-lock.json`:
  exit 0 (empty diff) before edits and after prep (only files under
  `openspec/changes/pdf-footer-text/` are written).
- Landed sibling `pdf-paper-size` (B-030) is complete and unarchived; no other
  0.11.0 sibling has landed (`pdf-footer-text` is second in the canonical
  order `pdf-paper-size` → `pdf-footer-text` → `pdf-size-warning` →
  `pdf-os-sandbox` → `tagged-pdf` → `email-default-wrap`).
- `openspec validate pdf-footer-text --strict`: exit 0,
  `Change 'pdf-footer-text' is valid`, zero warnings (before and after the
  rebase).
- No footer production code exists at this baseline: `git grep -- src` finds no
  `pdf-footer` string; `src/pdf.ts` only has the existing page-number footer
  template. HEAD is the paper-size handover, not a footer commit.

## Measured CLI surface baseline

Measured from the built CLI (`node dist/cli.js`, fresh `npm run build` at
`64cd87d`):

| Invocation | Exit | Stream | Bytes | SHA-256 |
| --- | ---: | --- | ---: | --- |
| `--help` | 0 | stdout | **3,823** | `eb50e0dd4e56de873f89db35004832ac9f7d7e5f38e537aab807cb670e001f7f` |
| bare usage (`[]`) | 2 | stderr | **3,823** | `eb50e0dd4e56de873f89db35004832ac9f7d7e5f38e537aab807cb670e001f7f` |
| `--capabilities` | 0 | stdout | **1,464** | `fa405b0483a90f8f23a6e55b3485968c8064d890998b377275e07ca0647f6e28` |
| `--version` | 0 | stdout | **7** | `dc24feb5bd35084d8ae32a4eafbec12352707d4662401fcbcc9bbd696cde77a9` |
| `--capabilities --pdf-footer x` | 2 | stderr | 0 stdout | n/a — baseline rejects `--pdf-footer` as an unknown option before the capabilities check |

The four pinned rows match `test/cli/cli-equivalence.test.ts` (bytes
3,823/3,823/1,464/7 and the hashes above) and the capabilities pins in
`test/cli/capabilities.test.ts` and `test/docs/*`. The `--help`/bare usage
baseline already includes the landed `--pdf-paper` line immediately after
`--pdf-format` and has no `--pdf-footer` line; implementation intentionally
re-pins only `--help`/bare usage and keeps `--capabilities`/`--version` equal to
this baseline. `--capabilities` stays free of `paper`/`pdfPaper` at baseline.

## Landed sibling PDF option pins — `pdf-paper-size` (B-030)

Measured from the current tree/tests at `64cd87d` (all focused PDF tests green):

- `PdfOptions.paper?: { widthMm: number; heightMm: number }` in `src/pdf.ts`
  and `dist/pdf.d.ts`; `--pdf-paper <width>x<height>` CLI string option parsed
  by `parsePdfPaper`, with `CliOptions.pdfPaper`/`CliPlan.pdfPaper` present only
  when passed; no paper field in manifest/summary/index/CI/capabilities.
- Help line immediately after `--pdf-format`:
  `      --pdf-paper <width>x<height> Custom PDF paper in millimetres (30-5000 each, up to 2 decimals, e.g. 100x150); needs --pdf, not --pdf-format`.
  Value-bearing `--help --pdf-paper nonsense`/`--version --pdf-paper nonsense`
  exit 0; bare `--help --pdf-paper` exits 2 from `parseArgs`.
- Values/validation: lowercase `x`, unsigned plain decimals, each dimension
  30–5000 mm inclusive with at most 2 decimals; malformed/zero/negative/
  non-finite/out-of-range/over-precision values exit 2 naming `--pdf-paper`
  with the syntax/bounds message; API rejects invalid `paper` with
  `Invalid paper: use widthMm and heightMm as numbers from 30 to 5000 mm with
  up to 2 decimals.`; `format` with `paper` rejects via
  `Invalid paper: cannot combine with format; use one.`; CLI `--pdf-paper`
  requires `--pdf` and conflicts with `--pdf-format` via
  `--pdf-paper and --pdf-format cannot be combined; use one.`.
- Mapping/orientation: valid paper passes Chromium `width`/`height` mm strings
  (for example `100x150` -> `width: '100mm'`, `height: '150mm'`) with no
  `format` key and keeps `printBackground: true`, `preferCSSPageSize: true`,
  `displayHeaderFooter`, templates and timeouts; width × height is used as
  given so orientation follows the dimensions; landscape is not a named option.
- Narrow-paper facts: 30 mm is the minimum width; with fixed 12 mm margins on
  each side it leaves a 6 mm content box (`30-12-12 = 6`), so narrow custom
  paper (for example `30x150`) may wrap or clip wide matrices and footer text;
  `writePdf`'s undefined-options guard includes `paper !== undefined`.
- `--capabilities` stays schema-1 byte-identical, does not enumerate
  `--pdf-paper`, and `--capabilities --pdf-paper 100x150` exits 2 with the
  capabilities-alone message. Default `--pdf-format a4|letter` and no-option
  behavior/bytes stay at the measured baseline.

## Default `renderPdf` print options and deterministic fake-engine pins

- Default print options pinned by `test/pdf/pdf-format-s17.test.ts`,
  `test/pdf/pdf.test.ts` and `test/pdf/pdf-paper.test.ts`:
  `{ format: 'A4', printBackground: true, preferCSSPageSize: true,
  displayHeaderFooter: false }` for omitted options, `{}`, `{ format:
  undefined }` and `{ format: 'a4' }`; Letter is the same object with
  `format: 'Letter'`. No margin object is passed (the 12 mm inset comes from
  report CSS `@page`); default `writePdf` calls `renderPdf(html, undefined)`.
- Deterministic fake-engine bytes: tests use the fixed `PDF_BYTES` buffer
  `%PDF-1.7\n%\xff\xfe\x00\x01\x80\x7f` and assert the engine bytes pass
  through untouched; no fixed real Chromium PDF SHA pin exists. Chromium e2e
  pins shape/windows (A4 590–600 × 838–846 pt, Letter 606–618 × 786–798 pt,
  12 mm inset ±2 pt). Indicative observed MediaBoxes from the paper gate at
  this tree: A4 `595.91998 × 842.88` pt, Letter `612 × 792` pt; custom paper
  `100x150` about `283.46 × 425.20` pt nominal within ±2 pt. Chromium PDF
  bytes are not byte-deterministic across engines/fonts/OS.
- Existing S17/S18 header/page-number templates and default bytes stay
  unchanged; `templateSpan`, `headerText`/`sanitizeSingleLineText`,
  `truncateCodePoints` and `escapeHtml` remain the shared building blocks.

## Default report, summary, email, CI, manifest and index pins

Verified from current tests/fixtures at `64cd87d` (and the full unit suite green
below), not copied from 0.10.0 baselines:

- Parity report HTML (`test/tooling/build-parity.test.ts`
  `EXPECTED_REPORT_SHA256`; fixture `test/fixtures/legacy/happy.json`, title
  `Characterization`):
  `eba3e40494b60c50c1ff557daa2191e91156ba9d7ebe24810582d946563b79a3`.
- Screenshot fixture S17 (`test/cli/pdf-format-cli-s17.test.ts`): report SHA-256
  `d34196f503f97f0dbe1f3894698afcf6c9b2a85957f5c45040fcb1e6b6acb426`,
  summary SHA-256
  `09c4be0d7b20f5f9981521956e94d3b7cffc7a932856850090d49c3cce9b2da8`.
  S18 (`test/cli/pdf-header-cli-s18.test.ts`): report SHA-256
  `52b49cbec6369822594bdcead9ad64726261d0de8ac99427698d5c938a5d031f`,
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
  Paper gate evidence records no-baseline Markdown SHA-256
  `008bd39c34932402c0b0b1bdfbe71d8c44453fa1284baf544d3bcef80c18ad9f` and
  CI fixture reports `e82aa4f9...`/`04a101e5...`/`ba1e1c50...`; all stay at the
  paper baseline (full suite green).
- Manifest baseline (`test/summary/redact-paths-summary.test.ts`, schema 1,
  redaction fixture, `run.json`): **796 B**
  `0bada12eaa1eb34781300fd3f805a4dcb214040ba53cb483ced85d602d1baf3d`.
- Summary baseline (`test/summary/redact-paths-summary.test.ts`): **1,373 B**
  `3efe28eda13544630bc5f46c7845eafb57228381447b908a89fa543cfed2b626`;
  history baseline: **854 B**
  `0c58479bd2fdf4dbbbda93ef514a575aa483de1faba7e7598aac042382ecaa44`.
  Manifest/summary/index/CI carry no paper/format/header/page-number fields.

## Bundle sizes, assets and declaration/public hashes

Measured from the fresh `npm run build` at `64cd87d`:

| Bundle | Measured bytes | +2% ceiling (floor) |
| --- | ---: | ---: |
| `dist/cli.js` | **513,982** | 524,261 |
| `dist/index.js` | **439,792** | 448,587 |
| `dist/compat/cucumber-html-reporter.js` | **18,761** | 19,136 |
| `dist/compat/cucumber-html-reporter.cjs` | **300** | 306 |

Generated assets: `catalogs.ts` 232 keys × 2 locales; `styles.ts` 46,394 B
`REPORT_CSS` + 1,350 B `BASELINE_CSS`; `client-bundle.ts` 17,487 B
`CLIENT_SCRIPT` (budget 17,500) + 3,353 B `BASELINE_SCRIPT` (budget 6,000).

Measured declarations (all match `test/fixtures/build/parity.json`):

| File | Bytes | SHA-256 |
| --- | ---: | --- |
| `dist/pdf.d.ts` | 1,184 | `39971f96d3bddf7b111f700dfc25ce4d7367f1dbc0d4c4f43ec05844e15a1123` |
| `dist/cli/args.d.ts` | 2,352 | `de1c0ec2a32824fa043710888cc23bb749489da6438ff396cf111a16d354bfb2` |
| `dist/cli/options.d.ts` | 1,601 | `86d2839d3e78f5d9923edcf968539219e1b4ad6145049cca356918a10e7ed680` |
| `dist/cli/plan.d.ts` | 2,932 | `1ee9686f23646943eac756f464b3d1a34ffe0cafe6c24f398e7479cc958e1029` |
| `dist/index.d.ts` | 1,684 | `1a222efaa19b32559f98f3431dd4faccaaca251e91d3578c057034e7066c6d0d` |
| `dist/compat/cucumber-html-reporter.d.ts` | 453 | `cfc766937702a216ea5b566f73b3c5704a804b3ed2ff8f3091220d48bf43c723` |
| `dist/compat/cucumber-html-reporter.d.cts` | 466 | `eaf9f492d13e945e54972cedb884b6f757ee8a9edeebb70045afd27f4426f4bd` |

`dist/index.d.ts` and both compat declarations are expected unchanged by
`pdf-footer-text` (`dist/index.d.ts` re-exports `PdfOptions` by name).

## Measured `test/fixtures/build/parity.json` baseline

Read from the current fixture at `64cd87d` and verified by the green focused
tests (build-parity was not re-run in the focused PDF batch, but the full unit
suite includes it and passed):

- `baseline`: `pdf-paper custom paper over 0.10.0 release on 0.9.0 baseline
  2b57000` — contains both `0.9.0` and `2b57000` tokens; the coordinator
  candidate label for this change keeps them:
  `pdf-footer-text over pdf-paper custom paper on 0.10.0 release on 0.9.0
  baseline 2b57000`.
- `declarationCount`: **83** (82 `.d.ts` + 1 `.d.cts`); `distEntries`: **90**
  (87 non-map: 4 JS bundles + 83 declarations; 3 source maps);
  `tarballEntries`: **106** (19 non-dist entries).
- `declarationManifest.sha256`:
  `eb7a190db65a9f643591f266e9ff69a47f9e20f012682fe813b67e90bdff6324`.
- `publicDeclarationHashes` / `EXPECTED_PUBLIC_HASHES`: the three public
  declaration hashes above (`dist/index.d.ts` and both compat files).
- `bundles` (`preChangeBytes` / `ceilingBytes`): the four bundles/ceilings in
  the bundle table above; `test/tooling/build-parity.test.ts`
  `expectedPreChangeBytes` matches measured sizes.
- `sourceMaps`: `dist/cli.js.map`,
  `dist/compat/cucumber-html-reporter.js.map`, `dist/index.js.map`;
  `shebang`: `dist/cli.js` `#!/usr/bin/env node`.
- `report`: fixture `test/fixtures/legacy/happy.json`, title
  `Characterization`, SHA-256
  `eba3e40494b60c50c1ff557daa2191e91156ba9d7ebe24810582d946563b79a3`.
- `test/tooling/build-parity.test.ts`: `EXPECTED_MANIFEST_SHA256`
  `eb7a190db65a9f643591f266e9ff69a47f9e20f012682fe813b67e90bdff6324`;
  `EXPECTED_REPORT_SHA256` as above; `EXPECTED_PUBLIC_HASHES` as above.

## `display-uri-hardening-s9.test.ts` pin

`test/report/display-uri-hardening-s9.test.ts` is **2,069 lines**,
`scripts/size-ratchet-allowlist.json` `overLimit` entry
`{ "path": "test/report/display-uri-hardening-s9.test.ts", "maxLines": 2069 }`.
Update it in place, line-neutral, never edit the allowlist; stay at ≤2,069
lines (paper kept its prefix/bundle pins at 2,069 lines).

## Package metadata and dependency hashes

Measured at `64cd87d`:

| File | Bytes | SHA-256 |
| --- | ---: | --- |
| `package.json` (version 0.10.0) | 4,542 | `978fbda67ee30a9dca419bca3762d846ef1718f2e5d52a8a469699edb1ebb416` |
| `package-lock.json` | 181,780 | `4389a3e6d0afb3f1f3a1d06a3c754b5c7f64de2995bde572614469900a102ca5` |
| `THIRD-PARTY-NOTICES.md` | 1,563 | `a6cc335ff96dd54c2e4aa967ab8ad57c5c1e4ff0c31913ed6d963bc0fe71a5d343` |

`git diff --exit-code package.json package-lock.json THIRD-PARTY-NOTICES.md` is
empty at baseline; no new dependency is added by this change.

## Current test counts and baseline focused tests

- Full unit suite `npx vitest run` (2027-01-01, at `64cd87d`): **231 test files
  passed**, **4,674 passed | 64 skipped (4,738 tests)**, 73.03 s.
- Focused baseline PDF tests (required batch including landed sibling paper
  tests): **8 files passed, 91 tests passed**, 831 ms:
  `test/pdf/pdf-header-s18.test.ts`, `test/pdf/pdf-format-s17.test.ts`,
  `test/pdf/pdf.test.ts`, `test/pdf/pdf-paper.test.ts`,
  `test/cli/pdf-header-cli-s18.test.ts`,
  `test/cli/pdf-format-cli-s17.test.ts`, `test/cli/cli-pdf.test.ts`,
  `test/cli/pdf-paper-cli.test.ts`.
- Playwright test list (`npx playwright test --list`): **948 tests in 49
  files** across projects `chromium`, `firefox`, `webkit` (not executed in this
  baseline; full e2e is task 5.1). Installed Playwright `1.66.1`.
- `test/e2e/helpers.ts` is 515 lines with the landed `paper?: string` option;
  `test/e2e/pdf-paper.spec.ts` is 280 lines; `test/e2e/pdf.spec.ts` is intact.

## Cross-sibling coordination state (task 1.5 baseline)

- Canonical six-change 0.11.0 order (implementation and archive, never
  concurrent; all pin-changing changes sequential): `pdf-paper-size` →
  `pdf-footer-text` → `pdf-size-warning` → `pdf-os-sandbox` → `tagged-pdf` →
  `email-default-wrap`. At `64cd87d`, `pdf-paper-size` is landed (unarchived,
  spec sync at 0.11.0 closeout) and no later sibling has landed.
- Shared files have a single writer at a time: `src/pdf.ts`, `src/cli.ts`,
  `src/cli/args.ts`, `src/cli/options.ts`, `src/cli/plan.ts`,
  `src/cli/execute.ts`, `test/e2e/helpers.ts`,
  `test/cli/cli-equivalence.test.ts`, parity fixture/build-parity/display-uri/
  report-surfaces pins, `docs/PDF.md`, `docs/AGENT-INTERFACE.md`,
  `docs/LIMITATIONS.md`, `docs/BACKLOG.md`, `docs/DROP-IN-VALIDATION.md` and
  help/docs surfaces.
- Later siblings must rebase MODIFIED requirement blocks, docs/help text and
  parity pins on already-landed changes, preserving every landed sibling
  option/status and never archiving a delta that drops a landed sibling
  option. This change has rebased its delta on landed `pdf-paper-size` before
  Red/code (recorded in `pir-dxr-evidence.md`).
