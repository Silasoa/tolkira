# Baseline evidence — pdf-paper-size (B-030)

Date: 2027-01-01. Change `pdf-paper-size`, backlog **B-030** (provenance:
closed issue #13). Branch `main`, exact starting commit
`b83db136988a648389610e04b25ac5043d4f9e10` (`b83db13`,
`docs(openspec): propose 0.11.0 PDF delivery controls and email wrap changes`).
Production files are identical to the 0.10.0 release commit `034bdc2`; this
change is first in the canonical six-change 0.11.0 sequence. Host: Windows
`win32`/x64, Node `v26.15.1`, npm `12.2.3`, OpenSpec `2.5.0`.

This baseline is the measured pre-change tree at implementation start
(2027-01-01). Values from 0.10.0 in `design.md` are historical/indicative only
and were not used as normative literals. `npm run build` regenerated only
gitignored `dist/`; no production, test, script, package or lockfile file was
edited.

## Task 1.1 — B-030 tracking decision

- `docs/BACKLOG.md` row **B-030** exists (Report, P3, "Custom paper size for
  PDF"; provenance link to closed issue #13 / PR history). B-030 is the local
  backlog row tracking this work.
- GitHub check on 2027-01-01: `gh issue view 13 --repo Silasoa/tolkira --json
  number,state,title` returned `{"number":13,"state":"CLOSED","title":"feat:
  add PDF or email summary"}`; `gh issue list --repo Silasoa/tolkira --state
  open --search "B-030"` returned `[]`; the open issue list was empty.
- Decision: no new GitHub issue is opened for this change. Precedent:
  B-068 and B-098 use B-id commit refs (`2c4cac3`/`c100fb7` for B-068,
  `d7fe0bc`/`2dd248c` for B-098). Issue #13 remains closed provenance, not a
  tracking issue.

## Task 1.2 — Contract validation and clean production tree

- `openspec validate pdf-paper-size --strict`: exit 0,
  `Change 'pdf-paper-size' is valid`, zero warnings.
- `git diff --exit-code 034bdc2 -- src test scripts package.json
  package-lock.json`: exit 0 (empty diff; no production, test, script, package
  or lockfile change between the 0.10.0 release and this baseline).
- `git show --stat b83db13`: only `openspec/changes/**` files (44 files, 8924
  insertions) — docs/specs only, no production commit; six sibling change
  folders exist, none is implemented or archived.
- `git status --short`: clean before these OpenSpec prep edits; tracked tree
  clean. `git diff --exit-code -- src test scripts package.json
  package-lock.json` remains empty after prep (only files under this change
  folder are written).

## Maintainer spec approval (task 1.3)

Recorded in `pir-dxr-evidence.md`: 2027-01-01, card `spec-approval-011`
("Specs für 0.11.0 freigeben?"), selected "Alle 6 Specs freigeben
(Empfohlen)", approving D1–D6 for implementation. Verified no production
commit exists: HEAD `b83db13` is docs/specs only and production files equal
`034bdc2`.

## Measured CLI surface baseline

Measured from the built CLI (`node dist/cli.js`, `npm run build` at
`b83db13`):

| Invocation | Exit | Stream | Bytes | SHA-256 |
| --- | ---: | --- | ---: | --- |
| `--help` | 0 | stdout | **3,678** | `1e5776a8ec2c90a1210eb31ef4bba1f9810603102120a3ac0a892fba9ecb9363` |
| bare usage (`[]`) | 2 | stderr | **3,678** | `1e5776a8ec2c90a1210eb31ef4bba1f9810603102120a3ac0a892fba9ecb9363` |
| `--capabilities` | 0 | stdout | **1,464** | `fa405b0483a90f8f23a6e55b3485968c8064d890998b377275e07ca0647f6e28` |
| `--version` | 0 | stdout | **7** | `dc24feb5bd35084d8ae32a4eafbec12352707d4662401fcbcc9bbd696cde77a9` |

The four rows match `test/cli/cli-equivalence.test.ts` byte/SHA pins and the
capabilities pins in `test/cli/capabilities.test.ts` and `test/docs/*`; they
stay at baseline except the intentional `--help`/bare-usage re-pin after
implementation. `--capabilities` must remain byte-identical and free of
`paper`/`pdfPaper`.

## Default A4/Letter `renderPdf` baseline

- Default print options (source `src/pdf.ts` lines 172–180; pinned by
  `test/pdf/pdf-format-s17.test.ts`):
  `{ format: 'A4', printBackground: true, preferCSSPageSize: true,
  displayHeaderFooter: false }` for omitted options, `{}`, `{ format:
  undefined }` and `{ format: 'a4' }`; Letter maps to the same object with
  `format: 'Letter'`. No `timeoutMs` option is passed by the CLI default
  (`writePdf` builds `undefined` when no option is set); `page.pdf` receives
  exactly the options above. Header/pageNumbers composition keeps
  `displayHeaderFooter: true` with the existing templates.
- Observed Chromium MediaBox (measured 2027-01-01 with the built
  `dist/index.js` `renderPdf`, simple HTML with `@page{margin:12mm}`,
  Playwright `1.66.1`, Chromium `161.0.8219.4`):
  - A4 default: **595.92 × 842.88 pt**
  - Letter (`{ format: 'letter' }`): **612 × 792 pt**
- Existing e2e windows remain authoritative: A4 590–600 × 838–846 pt, Letter
  606–618 × 786–798 pt, 12 mm inset ±2 pt; `%PDF` header, pages, embedded
  screenshots, archive text, no browser header/footer/URL/temp path.
- No fixed real-PDF SHA pin exists (Chromium output is engine-dependent).
  Unit tests pin the engine-byte passthrough view; CLI tests pin byte-for-byte
  writing of their synthetic `PDF_BYTES`.

## Default report/JSON summary/email/CI/manifest pins

All values read from current tests/fixtures at `b83db13` (not copied from
older baselines):

- Parity report HTML (`test/fixtures/legacy/happy.json`, title
  `Characterization`): SHA-256
  `eba3e40494b60c50c1ff557daa2191e91156ba9d7ebe24810582d946563b79a3`
  (`test/tooling/build-parity.test.ts` `EXPECTED_REPORT_SHA256`).
- Screenshot fixture default report/summary (`test/fixtures/messages/
  screenshot.ndjson`, title `S17 default`): report SHA-256
  `d34196f503f97f0dbe1f3894698afcf6c9b2a85957f5c45040fcb1e6b6acb426`;
  summary SHA-256
  `09c4be0d7b20f5f9981521956e94d3b7cffc7a932856850090d49c3cce9b2da8`
  (`test/cli/pdf-format-cli-s17.test.ts`). S18 title `S18 default` report
  SHA-256
  `52b49cbec6369822594bdcead9ad64726261d0de8ac99427698d5c938a5d031f`;
  same summary SHA (`test/cli/pdf-header-cli-s18.test.ts`).
- Email default (frozen `2026-11-20T09:30:00.000Z`, fixture
  `email-errors-s16.json`): SHA-256
  `74fb89bbf30a79ee9c399c58260d13dfa5cbb881253ad9eff8ad4ef7def80f0e`
  (`test/cli/email-metadata-cli.test.ts`, `email-limit-cli-s15.test.ts`,
  `email-errors-cli-s16.test.ts`, `test/email/email-metadata.test.ts`).
- CI default outputs (`test/ci/redact-paths-ci.test.ts` `CI_BASELINES`, title
  `Redaction synthetic`):
  - github: 212 B / `5a4d30087c653c468df2b4dbaa5b8c2d8907e2c4f3886d4be5e1a035fb40d4a3`
  - azure: 226 B / `578d237c85265dd2197de8e1dd9361fd9bf58b07c1a9308f3a7336aa6c8aa2d6`
  - generic: 206 B / `bbcd0ce77a1e38c14696b6ff0ec3aa9288d7d7466f2011c7710c9b546a7b7cc0`
  - markdown: 539 B / `b38e89ad9a2ca1c4a669f440eed2bf6687de089a4104e705af1c7c253083c58b`
  - no-baseline Markdown SHA-256
    `008bd39c34932402c0b0b1ddfbe71d8c44453fa1284baf544d3bcef80c18ad9f`
    (`test/ci/ci-baseline-lists.test.ts`).
- CI fixture default report HTML (`test/report/s28-ci-url-parity.test.ts`):
  `ci-full.ndjson`
  `e82aa4f9c21716872d4f7482740046f705d28f2aa27288490c0d183a6cfc324b`;
  `ci-url-only.ndjson`
  `04a101e56b94d7a1b9d711456d8828cd2e15083de5efc53004deef976d64f14b`;
  `ci-unsafe.ndjson`
  `ba1e1c507cff61441f5237b342dfded2e4c91ef5ad6cb7c8301938119cf60ced`.
- Manifest baseline (`test/summary/redact-paths-summary.test.ts`, schema 1,
  redaction fixture, `run.json`): **796 B** SHA-256
  `0bada12eaa1eb34781300fd3f805a4dcb214040ba53cb483ced85d602d1baf3d`.
  S17/S18 manifest assertions keep schema 1, status/counts matching summary,
  and artifacts `report`, `pdf`, `email`; no paper/format/header fields.
- Index baseline (`test/ci/redact-paths-ci.test.ts`): **621 B** SHA-256
  `4b2764395dde4d4ab0c41c63c134fd1323e14f06cb5738e20c170b7b3a2b5874`.
- Summary baseline (`test/summary/redact-paths-summary.test.ts`, redaction
  fixture): **1,373 B** SHA-256
  `3efe28eda13544630bc5f46c7845eafb57228381447b908a89fa543cfed2b626`;
  history baseline: **854 B** SHA-256
  `0c58479bd2fdf4dbbbda93ef514a575aa483de1faba7e7598aac042382ecaa44`.

## Bundle sizes, assets and declaration/public hashes

Measured from the `npm run build` output at `b83db13`:

| Bundle | Measured bytes | +2% ceiling (floor) |
| --- | ---: | ---: |
| `dist/cli.js` | **511,678** | 521,911 |
| `dist/index.js` | **438,882** | 447,659 |
| `dist/compat/cucumber-html-reporter.js` | **18,761** | 19,136 |
| `dist/compat/cucumber-html-reporter.cjs` | **300** | 306 |

Generated assets (build output): `catalogs.ts` 232 keys × 2 locales;
`styles.ts` 46,394 B `REPORT_CSS` + 1,350 B `BASELINE_CSS`; `client-bundle.ts`
17,487 B `CLIENT_SCRIPT` (budget 17,500) + 3,353 B `BASELINE_SCRIPT`
(budget 6,000). SHA pins in `test/helpers/asset-pins.ts`:
`REPORT_CSS_SHA256` `6b31180c13d49a138044659802901b3346b8a5fc6db89e441c18873a50fcea35`,
`CLIENT_SCRIPT_SHA256` `fb906f8018980d7b439f09f474db05369c6009f1bc810c506090817a75950ed0`.

Declaration/public hashes (all present in fixture and verified built):

| File | Bytes | SHA-256 |
| --- | ---: | --- |
| `dist/index.d.ts` | 1,684 | `1a222efaa19b32559f98f3431dd4faccaaca251e91d3578c057034e7066c6d0d` |
| `dist/compat/cucumber-html-reporter.d.ts` | 453 | `cfc766937702a216ea5b566f73b3c5704a804b3ed2ff8f3091220d48bf43c723` |
| `dist/compat/cucumber-html-reporter.d.cts` | 466 | `eaf9f492d13e945e54972cedb884b6f757ee8a9edeebb70045afd27f4426f4bd` |

`dist/index.d.ts` and both compat declarations are expected unchanged
(`src/index.ts` only re-exports `PdfOptions`); `test/tooling/report-surfaces.test.ts`
pins `dist/index.d.ts` and the runtime/peer dependencies.

## Measured `test/fixtures/build/parity.json` baseline

Read from the current fixture and verified by
`npx vitest run test/tooling/build-parity.test.ts` (exit 0, 1 file passed,
11 tests passed):

- `baseline`: `0.10.0 release on report-filter-print-polish over incident
  density on 0.9.2 release on 0.9.1 on 0.9.0 baseline 2b57000` (contains
  `0.9.0` / `2b57000` tokens).
- `declarationCount`: **83** (82 `.d.ts` + 1 `.d.cts`); `distEntries`: **90**
  (87 non-map: 4 JS bundles + 83 declarations; 3 source maps);
  `tarballEntries`: **106** (19 non-dist entries).
- `declarationManifest.sha256`:
  `b72678b508f8d96835edf119b77a48edad576e5a85c98a6c6f2cb908355e9610`
  (algorithm: POSIX-normalized dist-relative paths, sorted
  `"<path> <sha256>"` lines joined by newline, no trailing newline, UTF-8
  SHA-256).
- `publicDeclarationHashes` / `EXPECTED_PUBLIC_HASHES`: same three hashes as
  the declaration table above.
- `bundles` (`preChangeBytes` / `ceilingBytes`): same four bundles/ceilings as
  the bundle table above; `test/tooling/build-parity.test.ts`
  `expectedPreChangeBytes` matches measured sizes.
- `sourceMaps`: `dist/cli.js.map`,
  `dist/compat/cucumber-html-reporter.js.map`, `dist/index.js.map`.
- `shebang`: `dist/cli.js` line `#!/usr/bin/env node`.
- `report`: fixture `test/fixtures/legacy/happy.json`, title
  `Characterization`, SHA-256
  `eba3e40494b60c50c1ff557daa2191e91156ba9d7ebe24810582d946563b79a3`.
- `test/tooling/build-parity.test.ts`: `EXPECTED_MANIFEST_SHA256`
  `b72678b508f8d96835edf119b77a48edad576e5a85c98a6c6f2cb908355e9610`;
  `EXPECTED_REPORT_SHA256`
  `eba3e40494b60c50c1ff557daa2191e91156ba9d7ebe24810582d946563b79a3`;
  `EXPECTED_PUBLIC_HASHES` as above.

## `display-uri-hardening-s9.test.ts` pin

`test/report/display-uri-hardening-s9.test.ts` is **2,069 lines**,
`scripts/size-ratchet-allowlist.json` `overLimit` entry
`{ "path": "test/report/display-uri-hardening-s9.test.ts", "maxLines": 2069 }`
(line 57–58). Update it in place, line-neutral, never edit the allowlist;
stays at ≤2,069 lines.

## Current test counts and toolchain (pre-change)

- Full unit suite `npx vitest run` (2027-01-01, at `b83db13`): **228 test
  files passed**, **4,650 passed | 64 skipped (4,714 tests)**, 78.48 s.
- Focused baseline pin batch
  (`build-parity`, `display-uri-hardening-s9`, `report-surfaces`,
  `cli-equivalence`, `capabilities`, `pdf-format-cli-s17`,
  `pdf-header-cli-s18`, `redact-paths-ci`, `redact-paths-summary`):
  **9 files passed, 438 passed | 1 skipped (439 tests)**.
- Playwright test list: **939 tests in 48 files** across projects `chromium`,
  `firefox`, `webkit` (`test/e2e/pdf.spec.ts` is 458 lines;
  `test/e2e/helpers.ts` is 511 lines).
- Installed Playwright **1.66.1** (`playwright`, `playwright-core`,
  `@playwright/test`, lockfile); Chromium executable
  `...\ms-playwright\chromium-1260\chrome-win64\chrome.exe`, browser version
  **161.0.8219.4**. (Installed Firefox `1589` and WebKit `2413` revisions are
  present but not used for the PDF baseline.)

## Task 1.5 — Cross-sibling coordination state

- Canonical six-change 0.11.0 order (implementation and archive, never
  concurrent; all pin-changing changes sequential):
  `pdf-paper-size` → `pdf-footer-text` → `pdf-size-warning` →
  `pdf-os-sandbox` → `tagged-pdf` → `email-default-wrap`. This change is first
  and nothing has landed yet; at HEAD `b83db13` only the six proposal folders
  exist under `openspec/changes/` and no sibling production changes exist.
- Shared files have a single writer at a time: `src/pdf.ts`, `src/cli.ts`,
  `src/cli/args.ts`, `src/cli/options.ts`, `src/cli/plan.ts`,
  `src/cli/execute.ts`, `test/e2e/helpers.ts`,
  `test/cli/cli-equivalence.test.ts`, parity fixture/build-parity/display-uri/
  report-surfaces pins, `docs/PDF.md`, `docs/AGENT-INTERFACE.md`,
  `docs/LIMITATIONS.md`, `docs/BACKLOG.md`, `docs/DROP-IN-VALIDATION.md` and
  the help/docs surfaces.
- Later siblings must rebase their MODIFIED requirement blocks, docs/help
  text and parity pins on already-landed sibling changes before implementation
  and before archive, preserving every landed sibling option/requirement/
  status and removing stale "custom paper unsupported"/"only deviations"
  claims; never archive a delta that drops a landed sibling option.
- This change keeps its own MODIFIED requirements/docs/pins inclusive rather
  than closed lists so later siblings and landed options remain preserved.
- No pin-changing sibling runs concurrently with this change. If a sibling
  nevertheless lands first despite the order, this change rebases its
  MODIFIED blocks/docs/help/parity pins on that recorded baseline before
  implementation and before archive.
