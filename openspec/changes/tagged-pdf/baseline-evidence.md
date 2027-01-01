# Baseline evidence — tagged-pdf (B-027)

Date: 2027-01-01. Change `tagged-pdf` (backlog **B-027**, provenance: closed issue
#13). Branch `main`, exact starting commit
`1c504fff32ee871855e2d23ef7fa4b0604f96c12` (`1c504ff`,
`docs(openspec): record pdf-os-sandbox reviews and final handover (B-029)`),
clean tracked tree before these OpenSpec prep edits. Host: Windows 11 Pro
`10.0.26300` x64 (`win32`), Node `v26.15.1`, npm `12.2.3`, Vitest `5.1.2`,
OpenSpec `2.5.0`, Playwright/`playwright-core` `1.66.1`, Chromium headless
shell `161.0.8219.4` (installed `chromium_headless_shell-1260`). Package
version stays `0.10.0`; no production code, test, script, dependency, pin or
version change exists in this prep.

`npm run build` regenerated only gitignored `dist/` and generated assets; no
tracked source/test/script/package file was edited. Prep writes only under
`openspec/changes/tagged-pdf/`. `git diff --exit-code -- src test scripts
package.json package-lock.json` exited 0 (empty) before these prep edits and
after them; `git diff --exit-code -- package.json package-lock.json
THIRD-PARTY-NOTICES.md` is also empty. `git grep -- src test scripts` finds no
`--pdf-tagged`, `pdfTagged` or `tagged?:` production/test code at baseline.

## Task 1.2 — canonical sibling state and starting tree

- Canonical six-change 0.11.0 "PDF delivery controls" order:
  `pdf-paper-size` → `pdf-footer-text` → `pdf-size-warning` →
  `pdf-os-sandbox` → `tagged-pdf` (this change) → `email-default-wrap`, never
  concurrent; all pin-changing changes are sequential.
- All four preceding PDF siblings landed in canonical order and remain
  unarchived (spec sync at 0.11.0 closeout), with their evidence folders on
  `main`:
  - `pdf-paper-size` (B-030): opt-in `--pdf-paper <width>x<height>` /
    `PdfOptions.paper?: { widthMm: number; heightMm: number }`, 30–5000 mm each
    with up to two decimals, `--pdf-paper requires --pdf`, conflict with
    `--pdf-format`/`format` (exit 2/reject naming both before reads/writes or
    launch), width × height used as given (orientation follows dimensions, no
    named landscape option), maps to Chromium `width`/`height` mm strings
    without `format`, keeps 12 mm `@page` margins, narrow `30x150` leaves a
    6 mm content box, help line immediately after `--pdf-format`, resolved
    B-030 entry preserved.
  - `pdf-footer-text` (B-022, issue #49): opt-in `--pdf-footer <text>` /
    `PdfOptions.footer?: string`, off by default, empty/whitespace/sanitized-
    empty treated as off, missing/ambiguous values parse-fail naming
    `--pdf-footer`, requires `--pdf`; sanitize/cap (200 code points + `…`)
    /escape/` onerror=` hardening; literal only with no placeholder or template
    expansion and no auto URL/date/path/title; caller-supplied text stays literal
    (including any path/URL/date/secret) and is not path-redacted; centered 8 px
    span alone; combined with page numbers one full-width 8 px flex row inset
    12 mm left/right (`width:100%;box-sizing:border-box;padding:0 12mm`) with
    text left and unbroken `pageNumber`/`totalPages` right; long/wide footer
    text may wrap upward and narrow paper may clip/overflow as accepted limits;
    resolved B-022 entry preserved.
  - `pdf-size-warning` (B-028, issue #50): CLI-only advisory PDF size warning
    after a successful PDF write sharing `--max-size <mb>` (default 10 MB,
    strict-above exact bytes, one-decimal MiB-as-MB display labelled MB, exact
    one-line English stderr copy, reduction hint); post-write warning block
    emits report HTML warning first, then PDF warning, then skipped-attachment
    warning, after report/PDF/email/history writes and before
    `--ci-out`/index/manifest/stdout; email/history write failures suppress it
    while later `--ci-out`/index/manifest failures occur after it; plain English
    in every locale including `--locale de`; `renderPdf` stays silent and
    `PdfOptions` adds no size/warning option; no hard cap, abort, discard,
    compression, rewrite or streaming; `--capabilities` byte-identical with
    `defaults.reportWarnMb: 10` documented as the shared default; resolved
    B-028 advisory-slice entry preserved.
  - `pdf-os-sandbox` (B-029, issue #51): opt-in `--pdf-sandbox`/
    `chromiumSandbox?: boolean`, default launch stays unsandboxed
    (`chromiumSandbox: false`/`--no-sandbox` with `{ headless: true }` and no
    key); `true` launches Chromium once with `{ headless: true,
    chromiumSandbox: true }` and no silent fallback/retry; non-boolean rejects
    naming `chromiumSandbox` before launch; sandboxed launch failure uses fixed
    single-line guidance (non-root, Linux sandbox support/user namespaces,
    container, omit option; raw detail only on cause), CLI exits 1 naming the
    PDF path, keeps report, skips later outputs, leaves no partial PDF; install
    guidance takes precedence for missing engine/browser; root lacks sandbox
    privileges and fails clearly; verified non-root Linux path uses unprivileged
    user namespaces with a permitting runtime/seccomp policy; Chromium headless
    shell ships no SUID helper and SUID-helper support is not verified or
    documented as available; Windows/macOS use their OS sandbox; resolved B-029
    entry preserved.
- No later pin-changing sibling (`email-default-wrap`) has landed; no
  `tagged-pdf` production code/test exists at baseline (`git grep` above);
  clean tree before prep; no production diff vs the spec handoff.
- `openspec validate tagged-pdf --strict`: exit 0, `Change 'tagged-pdf' is
  valid`, zero warnings after the prep rebase.

## Measured CLI surface baseline

Measured from the fresh `npm run build` tree at `1c504ff` (`node dist/cli.js`,
raw stdout/stderr buffers hashed with SHA-256):

| Invocation | Exit | Stream | Bytes | SHA-256 |
| --- | ---: | --- | ---: | --- |
| `--help` | 0 | stdout | **4,038** | `4cd58bbcfbe0da0ae3cd18f971c90ff36598043235a58f2444e405ce2ff366a7` |
| bare usage (`[]`) | 2 | stderr | **4,038** | `4cd58bbcfbe0da0ae3cd18f971c90ff36598043235a58f2444e405ce2ff366a7` |
| `--version` | 0 | stdout | **7** | `dc24feb5bd35084d8ae32a4eafbec12352707d4662401fcbcc9bbd696cde77a9` |
| `--capabilities` | 0 | stdout | **1,464** | `fa405b0483a90f8f23a6e55b3485968c8064d890998b377275e07ca0647f6e28` |

- These four rows match the current pins in
  `test/cli/cli-equivalence.test.ts` and the capabilities pins in
  `test/cli/capabilities.test.ts`, `test/cli/cli-attachment-roots.test.ts` and
  `test/docs/*`.
- `docs/AGENT-INTERFACE.md` capabilities JSON block: 1,464 bytes (JSON content
  plus trailing newline), SHA-256
  `fa405b0483a90f8f23a6e55b3485968c8064d890998b377275e07ca0647f6e28`, byte-equal
  to live `capabilitiesJson()`; `defaults.reportWarnMb: 10` is documented as
  the shared default for report HTML and PDF warnings; no `tagged`/`modifiers`
  token.
- `--capabilities --pdf-sandbox`: exit 2, stdout 0 B, stderr 4,132 B
  (capabilities-alone message + usage). `--capabilities --max-size 5`: exit 2,
  stdout 0 B, stderr 4,132 B. Landed `--capabilities --pdf-paper` and
  `--pdf-footer x`/`=` rejections remain covered by tests.
- Current help order of landed PDF flags (lines 19–25): `--pdf-format`,
  `--pdf-paper`, `--pdf-timeout`, `--pdf-header`, `--pdf-page-numbers`,
  `--pdf-footer`, `--pdf-sandbox`; the `--max-size <mb>` line is line 49 in the
  Options block: `      --max-size <mb>  Warn when the report or PDF exceeds this
  size (default 10)`. `--pdf-tagged` will add one aligned short line after
  `--pdf-sandbox` and before `--email` (not present at baseline).
- Intentional re-pins later: only `--help`/bare usage bytes/SHA and measured
  declaration/bundle pins. `--capabilities`, `--version`, capabilities JSON
  example, landed sibling pins and default outputs stay at this baseline.

## Default PDF options, fixture probe and markers

- Default print options pinned by `test/pdf/pdf.test.ts`,
  `test/pdf/pdf-format-s17.test.ts`, `test/pdf/pdf-paper.test.ts`,
  `test/pdf/pdf-footer.test.ts`, `test/pdf/pdf-sandbox.test.ts`:
  `{ format: 'A4', printBackground: true, preferCSSPageSize: true,
  displayHeaderFooter: false }` for omitted options/`{}`/`{ format: undefined
  }`/`{ format: 'a4' }`; Letter is the same object with `format: 'Letter'`;
  custom paper uses `width`/`height` mm strings with no `format` key; 12 mm
  insets come from report CSS `@page` (no margin object passed); there is no
  `tagged` property; default `writePdf` calls `renderPdf(html, undefined)`.
  Landed footer/header templates, literal footer sanitization/12 mm-inset
  combined row, sandbox launch config and default bytes are pinned unchanged.
  Deterministic fake-engine tests pass the fixed `PDF_BYTES` buffer
  `%PDF-1.7\n%\xff\xfe\x00\x01\x80\x7f` through untouched; no fixed real
  Chromium PDF SHA pin exists.
- Default real-Chromium probe (measured 2027-01-01 with the built CLI at
  `1c504ff`, Chromium headless shell `161.0.8219.4`, temporary output removed):
  `node dist/cli.js test/fixtures/messages/attachments-presentation.ndjson
  --pdf <temp>/default.pdf --title "Tagged baseline"` printed `PDF written to
  <path>`, exit 0, and produced **107,373 B**, `%PDF-` header, **4 pages**,
  MediaBox `[0 0 595.91998 842.88]` pt, **2 embedded images**, and **zero**
  occurrences of `/StructTreeRoot`, `/MarkInfo`, `/Marked true`,
  `/StructParents`, `/ParentTree` or `/StructElem`. Chromium PDF bytes/SHA are
  not cross-run deterministic and are not pinned; shape/markers are the
  baseline contract.

## Measured parity fixture, bundles, declarations and assets

`test/fixtures/build/parity.json` at `1c504ff` (verified by the green
`build-parity`/`display-uri-hardening-s9`/`report-surfaces` tests):

- `baseline`: `pdf-os-sandbox over pdf-size-warning over pdf-footer-text over
  pdf-paper custom paper on 0.10.0 release on 0.9.0 baseline 2b57000`
  (contains `0.9.0` and `2b57000` tokens).
- `declarationCount`: **83** (82 `.d.ts` + 1 `.d.cts`); `distEntries`: **90**
  (87 non-map entries + 3 source maps); `tarballEntries`: **106**.
- `declarationManifest.sha256`:
  `c86b8236827edd98a0136b375d62b752f6a32688a59fbf9ea8b23e27f6653968`
  (recomputed from the sorted `"<dist-relative path> <sha256>"` lines joined by
  newline, no trailing newline; matches).
- `report`: fixture `test/fixtures/legacy/happy.json`, title `Characterization`,
  SHA-256 `eba3e40494b60c50c1ff557daa2191e91156ba9d7ebe24810582d946563b79a3`
  (`EXPECTED_REPORT_SHA256`).
- `publicDeclarationHashes` / `EXPECTED_PUBLIC_HASHES`:
  `dist/index.d.ts` `1a222efaa19b32559f98f3431dd4faccaaca251e91d3578c057034e7066c6d0d`;
  `dist/compat/cucumber-html-reporter.d.ts`
  `cfc766937702a216ea5b566f73b3c5704a804b3ed2ff8f3091220d48bf43c723`;
  `dist/compat/cucumber-html-reporter.d.cts`
  `eaf9f492d13e945e54972cedb884b6f757ee8a9edeebb70045afd27f4426f4bd`.
- `declarationHashes` (built values match): `dist/pdf.d.ts` 1,343 B
  `53167a13741f020bb8c50655e6edda7a8a4e6c47ea5bf247c44eb677605c8d8b`;
  `dist/cli/args.d.ts` 2,416 B
  `0838bb56dae7c43bc00f9327cad300bf90c6e8d3b9790617790944c93dd20bcd`;
  `dist/cli/options.d.ts` 1,651 B
  `cb7ada56924ef32dcde512a200af7331e957f9cecdfc64aa38cbf72dd4645a12`;
  `dist/cli/plan.d.ts` 3,121 B
  `eacc0585583c1aba2f817d65cbd1c70361bdea7719f1dac70866e0d1878d52c6`;
  `dist/cli/execute.d.ts` 403 B
  `6b5e1189fdcff9c220a010444c4f212800e1715a9e5f0fe821533d4675517de0`.
- `sourceMaps`: `dist/cli.js.map` (992,678 B,
  `fbd33775f711466d0e9a5c93c5dc303ceb84b8baac2f6804f6d6d75bc41f6417`),
  `dist/index.js.map` (854,797 B,
  `66d71ba7968d2a5a534f76ed06c19a3d91c669c96db582aa239f4cb1a7dd12ba`),
  `dist/compat/cucumber-html-reporter.js.map` (140,829 B,
  `22775c37eb27e774bf649eb07cb8a18ccaae1fd81a3a984874f68f640d332e44`);
  `shebang`: `dist/cli.js` `#!/usr/bin/env node`.

| Bundle / surface | Measured bytes | SHA-256 | Ceiling | Headroom |
| --- | ---: | --- | ---: | ---: |
| `dist/cli.js` | **516,719** | `c37980d5abb0f231b76c187bd9e97c3baa247e849ff4fa8da2bf500fc1e8d7bc` | 527,053 | 10,334 |
| `dist/index.js` | **441,094** | `f218bdf605cdb17a2df0b98b4a22ceb738ce40aef59b8b3105ea30814f009bde` | 449,915 | 8,821 |
| `dist/compat/cucumber-html-reporter.js` | **18,761** | `8278d0da009fbfa8f4449246004c745c28acf9827300f95012be52a66df7df60` | 19,136 | 375 |
| `dist/compat/cucumber-html-reporter.cjs` | **300** | `9b06de9cca8471d62d8e13a3cde0848f6149ce7f97b48301f36f85de0aa32f64` | 306 | 6 |

Ceilings are the fixture values (`floor(preChangeBytes * 1.02)`); no ceiling was
raised manually.

Generated assets (fresh `npm run build`):

- `src/i18n/catalogs.ts`: 232 keys × 2 locales, 34,541 B, SHA-256
  `69208994be8e8a926ca9462258e2aadd811c4d597041e00f74162e096bbe2954`.
- `src/render/styles.ts`: 46,394 B `REPORT_CSS` + 1,350 B `BASELINE_CSS`, file
  47,944 B, SHA-256
  `06b8cc4940ea1199b40220910da435e8f445c1e147755d2390f5312d5be95387`;
  pin `test/helpers/asset-pins.ts` `REPORT_CSS_SHA256`
  `6b31180c13d49a138044659802901b3346b8a5fc6db89e441c18873a50fcea35`.
- `src/render/client-bundle.ts`: 17,487 B `CLIENT_SCRIPT` (budget 17,500) +
  3,353 B `BASELINE_SCRIPT` (budget 6,000), file 21,837 B, SHA-256
  `011a125807d6dc1a8c8ab825e91bb65af3d3563df242ebe836df0039ce33f2f4`;
  pin `CLIENT_SCRIPT_SHA256`
  `fb906f8018980d7b439f09f474db05369c6009f1bc810c506090817a75950ed0`.

## Default report, summary, email, CI, manifest and history pins

Read from the current tests/pins and verified by the green focused baseline
batch at `1c504ff` (not copied from older release literals):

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
  redaction fixture, `run.json`): **796 B**
  `0bada12eaa1eb34781300fd3f805a4dcb214040ba53cb483ced85d602d1baf3d`;
  summary baseline **1,373 B**
  `3efe28eda13544630bc5f46c7845eafb57228381447b908a89fa543cfed2b626`;
  history baseline **854 B**
  `0c58479bd2fdf4dbbbda93ef514a575aa483de1faba7e7598aac042382ecaa44`.
  No PDF/paper/footer/sandbox/tagged field appears in default summary, manifest,
  CI, email or history outputs.

## Package metadata, dependency surface and asset pins

Measured at `1c504ff`:

| File | Bytes | SHA-256 |
| --- | ---: | --- |
| `package.json` (version `0.10.0`) | 4,542 | `978fbda67ee30a9dca419bca3762d846ef1718f2e5d52a8a469699edb1ebb416` |
| `package-lock.json` | 181,780 | `4389a3e6d0afb3f1f3a1d06a3c754b5c7f64de2995bde572614469900a102ca5` |
| `THIRD-PARTY-NOTICES.md` | 1,563 | `a6cc335ff96dd54c2e4aa967ab8ad57c5c1e4ff0c31913ed6d963bc0fe71a5d343` |

`peerDependencies['playwright-core']` stays `'^1.65.0 || ^1.66.0'` with
`peerDependenciesMeta['playwright-core'] = { optional: true }`;
`devDependencies['playwright']` is `^1.66.1` and lockfile resolves
`playwright-core`/`playwright`/`@playwright/test` `1.66.1`; `engines.node` is
`>=22`; `files` includes `llms.txt` and the docs set; no new dependency,
source root file, dist entry or tarball entry.

## Existing PDF/sibling test and size pins

- `test/e2e/helpers.ts`: **519 lines** at prep HEAD `1c504ff` with landed
  `paper?: string`/footer/sandbox options; helper bucket soft **400**
  (advisory) / hard **600** (already above soft, below hard; the planned
  `tagged?: boolean` extension must stay below 600 and record its line count).
- Landed Chromium-only PDF e2e specs: `test/e2e/pdf.spec.ts` 458 lines,
  `test/e2e/pdf-paper.spec.ts` 280, `test/e2e/pdf-footer.spec.ts` 552, gated
  `test/e2e/pdf-sandbox.spec.ts` 145; existing default PDF matrix and landed
  sibling specs green at baseline (not re-run in this prep; recorded in landed
  sibling gate evidence).
- `test/report/display-uri-hardening-s9.test.ts`: **2,069 lines**, allowlist
  `overLimit` `{ "path": "test/report/display-uri-hardening-s9.test.ts",
  "maxLines": 2069 }`; pin updates later must be line-neutral and add no lines.
- `test/tooling/build-parity.test.ts` `EXPECTED_MANIFEST_SHA256` =
  `c86b8236…`; `expectedPreChangeBytes` matches the bundle table above;
  `EXPECTED_PUBLIC_HASHES`/`EXPECTED_REPORT_SHA256` match the values above;
  `test/tooling/report-surfaces.test.ts` pins unchanged public hashes.
- Existing landed declaration-key guards at prep: `test/pdf/pdf-sandbox.test.ts`
  lines 53–62 define exhaustive `PDF_OPTION_KEYS` and line 121 asserts
  `expect(keys).toEqual(PDF_OPTION_KEYS)`; `test/pdf/pdf-size-warning-api.test.ts`
  has the same exhaustive `PDF_OPTION_KEYS` list and also pins
  `dist/pdf.d.ts`/declaration-manifest hashes. Both must add `tagged` after
  `chromiumSandbox` in interface order in the TDD-Red/update plan while
  preserving sibling-presence/chromiumSandbox and no size/warning-option
  assertions.
- Existing PDF/API/CLI/docs sibling tests present and green in the focused
  baseline batch below: `test/pdf/` (including `pdf-paper`, `pdf-footer`,
  `pdf-format-s17`, `pdf-header-s18`, `pdf-size-warning-api`, `pdf-sandbox`),
  `test/cli/pdf-{format,header,paper,footer,size-warning,sandbox}*`,
  `test/docs/*` (paper/footer/size-warning/sandbox docs tests and S17/S18
  guards). No pin, guard or cap is weakened or re-pinned in this prep.

## Focused baseline test runs (pre-prep tree at 1c504ff)

- `npx vitest run test/tooling/build-parity.test.ts
  test/report/display-uri-hardening-s9.test.ts
  test/tooling/report-surfaces.test.ts test/render/render-characterization.test.ts
  test/cli/cli-equivalence.test.ts test/cli/capabilities.test.ts
  test/cli/cli-attachment-roots.test.ts test/tooling/package-pdf.test.ts` —
  **8 files passed, 455 passed | 1 skipped (456 tests)**, 5.14 s.
- `npx vitest run test/pdf test/cli/pdf-format-cli-s17.test.ts
  test/cli/pdf-header-cli-s18.test.ts test/cli/pdf-paper-cli.test.ts
  test/cli/pdf-footer-cli.test.ts test/cli/pdf-size-warning.test.ts
  test/cli/pdf-size-warning-order.test.ts test/cli/pdf-sandbox-cli.test.ts
  test/cli/email-metadata-cli.test.ts test/ci/redact-paths-ci.test.ts
  test/summary/redact-paths-summary.test.ts` — **17 files passed, 158 passed**,
  3.42 s.
- `npx vitest run test/docs` — **22 files passed, 150 passed**, 3.10 s.

## Prep validation and handoff checks

- `openspec validate tagged-pdf --strict`: exit 0, `Change 'tagged-pdf' is
  valid`, zero warnings after the rebase (requirement prose kept within the
  strict 500-character rule; all detail lives in scenarios).
- `openspec validate --specs`: exit 0, totals 10 passed / 0 failed; only the
  pre-existing long-requirement warnings in unchanged main specs remain.
- `npm run hygiene`: PASS — `hygiene: checked 1437 tracked files and 1128
  commits`, `ratchet: ok (402 files checked, 14 allowlisted, 58 over soft)`,
  `hygiene: ok`.
- `git diff --check`: clean; `npm run format:check`: PASS — all 453 files use
  the correct format.
- Post-prep focused re-run (`npx vitest run test/docs
  test/tooling/build-parity.test.ts test/cli/cli-equivalence.test.ts
  test/cli/capabilities.test.ts test/report/display-uri-hardening-s9.test.ts
  test/tooling/package-pdf.test.ts`): **27 files passed, 568 passed | 1 skipped
  (569 tests)**, 3.68 s.
- `git diff --exit-code -- src test scripts package.json package-lock.json`:
  exit 0 (empty) at spec handoff; `git diff --exit-code -- package.json
  package-lock.json THIRD-PARTY-NOTICES.md`: exit 0 (empty).
- Maintainer spec approval recorded 2027-01-01 (card `spec-approval-011`,
  "Alle 6 Specs freigeben (Empfohlen)") in `pir-dxr-evidence.md`; tasks 1.2 and
  1.4 ticked; task 1.1 (IR + tracking issue posting) and task 1.3 (blind PIR/DXR
  re-review over rebased artifacts) remain coordinator-open. No production code,
  test edit, push, tag, stage, archive or publish in this prep.
