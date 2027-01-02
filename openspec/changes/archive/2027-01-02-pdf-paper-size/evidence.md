# Implementation and packaging evidence — pdf-paper-size (B-030)

Date: 2027-01-01. Branch `main`, implementation start `8e5deb9` (baseline
`b83db13` recorded in `baseline-evidence.md`). Host: Windows `win32`/x64, Node
`v26.15.1`, Playwright `1.66.1`, Chromium `161.0.8219.4`. Slices committed
locally as `edf453e` (`feat(pdf): add opt-in custom paper size (B-030)`) and the
docs/pin commit for tasks 4.1–4.4.

## Implemented slice (tasks 3.1–3.4)

- `src/pdf.ts`: `PdfOptions.paper?: { widthMm: number; heightMm: number }`;
  conflict check before value validation
  (`Invalid paper: cannot combine with format; use one.`); own-property,
  finite, 30–5000 and two-decimal validation with the fixed message
  (`Invalid paper: use widthMm and heightMm as numbers from 30 to 5000 mm with
  up to 2 decimals.`); maps to `width`/`height` mm strings without a `format`
  key while keeping `printBackground`, `preferCSSPageSize`,
  `displayHeaderFooter`, templates, timeouts and the engine byte view; default
  A4/Letter paths unchanged; JSDoc updated; no export name change.
- `src/cli/args.ts`: `--pdf-paper` string option and `parsePdfPaper` (strict
  lowercase `x`, 30–5000 bounds, up to 2 decimals, exact syntax/bounds message
  with `oneLine` value rendering).
- `src/cli/options.ts`: keeps Node `parseArgs` parse-time failures for missing
  or ambiguous values (the `--pdf-paper` plan error is one-lined so the plan
  message equals the first `tolkira:` stderr line; other options keep Node's
  exact parseArgs text); `--pdf-paper requires --pdf`; conflict checked when both
  raw option values are present before value parsing
  (`--pdf-paper and --pdf-format cannot be combined; use one.`); `pdfPaper`
  present only when set.
- `src/cli/plan.ts`: copies `pdfPaper` only when set (`Object.hasOwn` absent
  otherwise).
- `src/cli/execute.ts`: `writePdf` accepts `paper`, forwards `{ paper }`, and
  its `undefined`-options guard includes `paper !== undefined`; default
  no-option call remains `renderPdf(html, undefined)`.
- `src/cli.ts`: one help line immediately after `--pdf-format`.
- `src/cli/capabilities.ts`: untouched; capabilities bytes/SHA equal baseline.
- `test/cli/capabilities.test.ts`: additive `--pdf-paper` rejection/help/absence
  assertions only.

## Focused test results

- Task 3.1 focused PDF unit tests (`pdf-paper`, `pdf`, `pdf-format-s17`,
  `pdf-header-s18`): **4 files, 43 passed**.
- Task 3.2 focused CLI tests (`pdf-paper-cli`, `cli-pdf`, `pdf-format-cli-s17`,
  `pdf-header-cli-s18`, `cli-plan`, `cli-plan-options`): **6 files, 162 passed**.
- Task 3.3 capability baseline batch (`capabilities`, `cli-attachment-roots`,
  `pdf-format-cli-s17`, `pdf-header-cli-s18`, `pdf-format-docs-s17`,
  `pdf-header-docs-s18`): **6 files, 51 passed**.
- Task 3.4 focused unit/CLI/docs PDF suite: **15 files, 245 passed**; Chromium
  e2e (`test/e2e/pdf-paper.spec.ts` + `test/e2e/pdf.spec.ts --project=chromium`):
  **10 passed** (3 custom paper + 7 existing A4/Letter/header/page-number).
- Task 4.1 docs tests (`pdf-paper-docs`, `pdf-format-docs-s17`,
  `pdf-header-docs-s18`, `agent-interface-docs`): **4 files, 17 passed**; full
  `test/docs`: **19 files, 127 passed**.
- Task 4.2 focused pin/docs tests (`cli-equivalence`, `capabilities`,
  `cli-attachment-roots`, `pdf-paper-cli`, `pdf-paper-docs`,
  `pdf-format-docs-s17`, `pdf-header-docs-s18`, `agent-interface-docs`):
  **8 files, 74 passed | 1 skipped (75)**.
- Task 4.3 parity tests (`build-parity`, `display-uri-hardening-s9`,
  `report-surfaces`, `render-characterization`): **4 files, 399 passed**;
  `display-uri-hardening-s9.test.ts` remains **2,069 lines** (line-neutral).
- Full `npx vitest run` and `npm run check` are task 5.1 scope, not run here.

## Measured CLI surface (post-change)

| Invocation | Exit | Stream | Bytes | SHA-256 | Pin |
| --- | ---: | --- | ---: | --- | --- |
| `--help` | 0 | stdout | **3,823** | `eb50e0dd4e56de873f89db35004832ac9f7d7e5f38e537aab807cb670e001f7f` | re-pinned in `cli-equivalence.test.ts` |
| bare usage (`[]`) | 2 | stderr | **3,823** | `eb50e0dd4e56de873f89db35004832ac9f7d7e5f38e537aab807cb670e001f7f` | re-pinned in `cli-equivalence.test.ts` |
| `--version` | 0 | stdout | **7** | `dc24feb5bd35084d8ae32a4eafbec12352707d4662401fcbcc9bbd696cde77a9` | baseline unchanged |
| `--capabilities` | 0 | stdout | **1,464** | `fa405b0483a90f8f23a6e55b3485968c8064d890998b377275e07ca0647f6e28` | baseline unchanged |

`--pdf-paper` is immediately after the `--pdf-format` line; value-bearing
`--help --pdf-paper nonsense` and `--version --pdf-paper nonsense` exit 0; bare
`--help --pdf-paper` exits 2 from `parseArgs`. Capabilities docs JSON example
remains byte-identical to live and free of `paper`/`pdfPaper`.

## Measured bundles, declarations and pins

| Bundle | Pre-change baseline | Post-change measured | Delta | +2% ceiling |
| --- | ---: | ---: | ---: | ---: |
| `dist/cli.js` | 511,678 | **513,982** | +2,304 (+0.450%) | 524,261 |
| `dist/index.js` | 438,882 | **439,792** | +910 (+0.207%) | 448,587 |
| `dist/compat/cucumber-html-reporter.js` | 18,761 | **18,761** | 0 | 19,136 |
| `dist/compat/cucumber-html-reporter.cjs` | 300 | **300** | 0 | 306 |

Both changed bundles stay well under the B-088 2% stop rule; ceilings are the
standard `floor(preChangeBytes * 1.02)` values written by the parity updater.
The final post-lint tree (`ef28b87` replaced the unsafe option cast in
`src/pdf.ts` with the existing `isRecord` guard, removed unnecessary
`PaperPdfOptions` casts in `test/pdf/pdf-paper.test.ts` and trimmed
`test/e2e/pdf-paper.spec.ts` to 280 lines; `667598d` formatted the
`parsePdfPaper` regex) measures 513,982 B for `dist/cli.js` (-25 B from the
pre-lint 514,007 B) and 439,792 B for `dist/index.js` (-27 B from 439,819 B);
the fixture baselines, ceilings and pins above record those final values.

- `test/fixtures/build/parity.json`: baseline label
  `pdf-paper custom paper over 0.10.0 release on 0.9.0 baseline 2b57000`;
  declaration hashes changed only for `dist/pdf.d.ts` (`39971f96…`),
  `dist/cli/args.d.ts` (`de1c0ec2…`), `dist/cli/options.d.ts` (`86d2839d…`) and
  `dist/cli/plan.d.ts` (`1ee9686f…`); declaration manifest SHA-256
  `eb7a190db65a9f643591f266e9ff69a47f9e20f012682fe813b67e90bdff6324`;
  bundle sizes/ceilings and baseline label updated. `declarationCount` **83**
  (82 `.d.ts` + 1 `.d.cts`), `distEntries` **90** (87 non-map: 4 JS bundles +
  83 declarations; 3 source maps), `tarballEntries` **106** (19 non-dist) —
  all counts and entry lists unchanged from baseline.
- Kept at baseline: `dist/index.d.ts` **1,684 B** SHA-256
  `1a222efaa19b32559f98f3431dd4faccaaca251e91d3578c057034e7066c6d0d`
  (only re-exports `PdfOptions`; declaration lives in `src/pdf.ts`), both compat
  declarations (`cfc76693…`, `eaf9f492…`), `EXPECTED_PUBLIC_HASHES`,
  `report-surfaces.test.ts` (untouched), report characterization hash
  `eba3e404…` (parity fixture report and `EXPECTED_REPORT_SHA256` unchanged),
  display-uri public hash `1a222efa…`, report prefix `eba3e404`, and
  `dist/display-path.d.ts` prefix `24047463`.
- Updated pins: `test/cli/cli-equivalence.test.ts` (`--help`/bare usage only),
  `test/tooling/build-parity.test.ts` (`EXPECTED_MANIFEST_SHA256` and
  `expectedPreChangeBytes`), `test/report/display-uri-hardening-s9.test.ts`
  in place and line-neutral (manifest prefix `eb7a190d`, cli/index bundle
  ceilings from the new fixture; 2,069 lines unchanged).

## Packaging and dependency surface (task 4.4)

- `npm run package:check`: PASS (`publint` and `@arethetypeswrong/cli` all
  good; tarball **106 entries**, same list as baseline, no new source, dist or
  tarball entry; no new dependency).
- `git diff --exit-code package.json package-lock.json
  THIRD-PARTY-NOTICES.md`: exit 0 (no metadata or lockfile change).
- No generated or local artifacts or local paths tracked; `dist/` is gitignored.

## Documentation surfaces updated (task 4.1)

`docs/PDF.md`, `docs/AGENT-INTERFACE.md`, `docs/LIMITATIONS.md`,
`docs/PRODUCT.md`, `docs/ARCHITECTURE.md`, `docs/COMPATIBILITY.md`,
`docs/AGENT-SNIPPET.md`, `DESIGN.md`, `README.md`, `docs/README.md`,
`llms.txt`, `docs/BACKLOG.md` (B-030 moved to Resolved; PDF slice history and
landscape-unscheduled notes updated) and `docs/adr/0007-optional-pdf-engine.md`
(later-slice/current-state update preserving historical slice-1 text).
`docs/I18N.md` and `GLOSSARY.md` reviewed: no PDF catalog keys added and no
shared term change needed. `docs/CHANGELOG.md` untouched (release-prep
decision); `docs/research/**` untouched; `docs/DROP-IN-VALIDATION.md` host row
remains task 5.2.

## Test defects corrected during GREEN (not weakened, skipped or deleted)

- `test/cli/pdf-paper-cli.test.ts` parse-time regex expected
  `/argument (?:missing|ambiguous)/i`, but Node's actual ambiguous wording is
  `argument is ambiguous`; corrected to `/argument (?:missing|is ambiguous)/i`.
  Production one-lines the `--pdf-paper` parseArgs error so the plan message
  equals the first `tolkira:` stderr line and existing exact parse-error tests
  for other options stay untouched.
- `test/cli/pdf-paper-cli.test.ts` expected raw `Paper <Run>` in rendered HTML,
  but report titles are HTML-escaped (`Paper &lt;Run&gt;`); corrected to the
  escaped form.
- `test/cli/pdf-paper-cli.test.ts` hostile-value quoted slice included the
  closing quote in the slice; end index corrected by one so the quoted payload
  assertion is exact.
