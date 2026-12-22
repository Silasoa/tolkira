# S17 implementer evidence

Date: 2026-12-22
Status: complete. Reviews PASS: initial SCR, CR, STR and UXR PASS; DAR blocker
(stale forward-looking S26 baseline/ceiling numbers) plus CR/SCR/UXR
doc/comment/cast residuals were fixed by the separate review fixer `5f15859`,
and DAR re-review PASSed on `5f15859`. Tasks 17.1 and 17.2 are ticked. No
release, tag, stage or publish. Meta-issue: #38.

## Commits

- `bf206dfff3112a9dc10c404854306cf8fdca391b` test(s17): add PDF paper format
  red tests (#38) — Red record [`red-run-s17.md`](red-run-s17.md): 18 new S17
  tests (7 API/engine-mock, 7 CLI, 4 docs/help) plus updated existing help and
  default print-state pins; targeted Red run 15 failed / 168 passed, Chromium
  Letter e2e failed at `Unknown option '--pdf-format'`.
- `aa6756ac053d0183e73e98eb20b2f1597f1d91ba` feat(s17): add PDF paper format
  a4/letter (#38) — format option/validation/mapping, CLI option/plan/execute/
  help, docs and stale copy, deliberate pins/parity fixture, budget decision,
  host/UXR evidence and one Red test-defect correction below.
- `5f15859f11d5929b5e8e2d858e3c920bc927e3b9` fix(s17): resolve DAR blocker and
  review residuals (#38) — separate review fixer: removed obsolete Red-tree
  cast helpers from the S17 unit/CLI tests, updated ARCHITECTURE CLI
  synopsis/PDF contract, docs/README, docs/CI and the `renderPdf` JSDoc
  (regenerating parity pins), and refreshed the S26 baseline/ceiling references
  to post-S17 measured values. The fixer commit sits on S18 Red `e8511ad`
  (S18 test additions are in its tree; see CI below); the S17 fixer diff itself
  is the 16 files in `5f15859`.

## What was implemented

- `src/pdf.ts`: `PdfOptions.format?: 'a4' | 'letter'` (default `'a4'`).
  Validation runs at the top of `renderPdf` before `loadChromium`/launch and
  rejects every non-`undefined` value other than `'a4'` or `'letter'` (including
  `null`, numbers, booleans, empty/uppercase/padded strings, arrays, objects,
  `NaN`, functions) with `Invalid format: use 'a4' or 'letter'.` naming `format`
  and both accepted values. `'a4'` maps to Chromium `format: 'A4'` and
  `'letter'` to `format: 'Letter'`; `printBackground`, `preferCSSPageSize`,
  `displayHeaderFooter: false`, margins, offline route, timeout default
  (300,000 ms) and engine byte view are unchanged. No options/`{}`/
  `{ format: undefined }`/`{ format: 'a4' }` keep the exact default A4 print
  state and bytes. Package-root `renderPdf` re-exports the same behavior.
- `src/cli/args.ts`, `src/cli/plan.ts`, `src/cli/execute.ts`: `--pdf-format`
  string option with strict lowercase `a4|letter` parser; requires `--pdf`
  before reads/writes; invalid/empty/uppercase/mixed-case/padded/unknown/missing
  values exit 2 naming `--pdf-format` (not `Unknown option`); help/version
  precedence and `--capabilities` rejection preserved. `CliOptions`/`CliPlan`
  carry `pdfFormat?: 'a4' | 'letter'` only when the flag is present (absent by
  default). Execution passes `{ format: 'a4' }` / `{ format: 'letter' }` when
  explicit, combines with `--pdf-timeout` as `{ timeoutMs, format }`, and keeps
  the default call with no format/timeout. Composes with report, PDF-only,
  email, JSON stdout, manifest, `--static`, `--locale` and `--title`.
- `src/cli.ts`: help lists `--pdf-format <a4|letter> PDF paper format, exact
  lowercase (default a4); needs --pdf` and updates `--pdf` to say default A4.
- Docs: `docs/PDF.md` and `docs/AGENT-INTERFACE.md` document the CLI option,
  API `format?: 'a4' | 'letter'`, `format: 'A4'`/`format: 'Letter'` mapping,
  default/unchanged bytes/options, invalid API rejection, exit 2, lowercase,
  `--pdf` requirement and remaining custom paper/landscape/Chromium-only
  limits; stale Letter-not-exposed copy removed. `README.md`,
  `docs/LIMITATIONS.md`, `docs/PRODUCT.md`, `docs/COMPATIBILITY.md`,
  `docs/ARCHITECTURE.md`, `docs/AGENT-SNIPPET.md`, `DESIGN.md`, `docs/BACKLOG.md`
  and `llms.txt` updated for opt-in Letter/default A4; B-030 now tracks the
  remaining custom paper item. `docs/DROP-IN-VALIDATION.md` records the S17
  host rows. Capabilities bytes unchanged (no `pdf-format`/`pdfFormat` field).
- Help/pins: help and bare usage are now 3,239 B, SHA-256
  `e9ed3973505321a2dd8650681772d3899fd753988f829565228d223fd729ee73`
  (intentional update from 3,139 B/`5ba4a42a…`; unchanged by the fixer);
  capabilities stays 1,463 B,
  SHA-256 `846c2768fbe78f4ea31b26a433d3cd7e7769da52aca26bfbfacb9d3d7a10040e`;
  default report/summary byte pins stay
  `fa54b095cd451eafd8401f0db7aaff4da30a32e9258e47138a6564c52a1ea352` and
  `09c4be0d7b20f5f9981521956e94d3b7cffc7a932856850090d49c3cce9b2da8`.
  `test/fixtures/build/parity.json` regenerated with baseline `0.8.0 release
  tree at 4248020 with version literal 0.8.0; S15 adds EmailOptions.maxFailed;
  S16 adds EmailOptions.includeErrors; S17 adds PdfOptions.format and
  CliPlan.pdfFormat` (74 declarations, 81 dist entries, 100 tarball entries;
  manifest `8248701a3e60684a4e7959746a4b1b3c36201f2e3f36d711909884bda74d6d4f`;
  `dist/pdf.d.ts`, `dist/cli/plan.d.ts` and `dist/cli/args.d.ts` changed
  additively; the S17 review fixer updated the `renderPdf` JSDoc to mention A4
  or Letter, changing `dist/pdf.d.ts` and the declaration manifest while leaving
  public declaration hashes and default report hash `df1f7203…` unchanged).
  `test/build-parity.test.ts`, `test/display-uri-hardening-s9.test.ts`
  and `test/cli-equivalence.test.ts` pins updated deliberately. These are the
  S17 pins; S18 later regenerated the fixture/help at `a1e461b` (manifest
  `0768b0f3…`, help 3,467 B) without changing the S17 history above.

## Red test-defect correction

Recorded in `red-run-s17.md` as well; no assertion was loosened:

1. `test/pdf-format-cli-s17.test.ts` mocked `../src/pdf.js` with only
   `renderPdf`, but its last test calls `--capabilities`, which imports
   `DEFAULT_TIMEOUT_MS` from `pdf.js`. On the Red tree that test failed earlier
   on `Unknown option '--pdf-format'`; once help/version precedence passed, the
   mock lacked the export. The mock now also exports `DEFAULT_TIMEOUT_MS:
   300_000` (same as the other CLI tests); all assertions are unchanged.

## Budget and measured bundles

Initial S17 build measured `dist/cli.js` 489,830 B and `dist/index.js` 416,996 B
(both over the then-current ceilings 489,500/416,800 B). Reuse/compaction of
the format validation/options construction brought the build to
`dist/cli.js` 489,813 B and `dist/index.js` 416,979 B (historical
pre-review-fixer). Under the recorded
2026-12-22 lead budget decision under user autonomy (fresh public-safe market
comparison: no peer with an equal or superset feature list; Tolkira remains the
qualified smallest feature-rich single-file offline report on the tested shared
fixtures, peers can lead on specific axes, and the bundle ceiling is an
engineering budget rather than a market-relative requirement), both ceilings
were raised stepwise to `dist/cli.js` 490,500 B and
`dist/index.js` 417,500 B. The S17 review fixer updated the `renderPdf` JSDoc
(+10 B in the preserved bundle comment), so current measured sizes are
`dist/cli.js` 489,823 B (headroom 677 B) and `dist/index.js` 416,989 B
(headroom 511 B). Compat stayed 18,696/18,715 B and
300/306 B; `CLIENT_SCRIPT` stayed 16,604/17,000 B. The decision and measured
before/after sizes are recorded in `docs/BACKLOG.md`, design §8.5/S26 rows,
`tasks.md`, `scripts/update-build-parity.mjs`, `test/build-parity.test.ts`,
`test/display-uri-hardening-s9.test.ts` and the parity fixture. S18 later
measured 491,908/418,095 B, compacted to 491,892/418,079 B and raised both
ceilings stepwise to the current 493,000/419,000 B (headroom 1,108/921 B;
`s18-evidence.md`, S18 reviews pending); S20 re-baselines final 0.9.0 sizes.

| Bundle | Measured | Ceiling | Headroom |
| --- | ---: | ---: | ---: |
| `dist/cli.js` | 489,823 B | 490,500 B | 677 B |
| `dist/index.js` | 416,989 B | 417,500 B | 511 B |
| `dist/compat/cucumber-html-reporter.js` | 18,696 B | 18,715 B | 19 B |
| `dist/compat/cucumber-html-reporter.cjs` | 300 B | 306 B | 6 B |
| `CLIENT_SCRIPT` | 16,604 B | 17,000 B | 396 B |

## Verification

- S17 targeted: 18/18 passed (`test/pdf-format-s17.test.ts` 7,
  `test/pdf-format-cli-s17.test.ts` 7, `test/pdf-format-docs-s17.test.ts` 4).
- PDF/CLI/parity/docs focused run at `aa6756a`: 14 files, 603 passed,
  1 Windows-only skipped (including `test/pdf.test.ts`, `test/cli-pdf.test.ts`,
  `test/cli-plan.test.ts`, `test/cli-plan-options.test.ts`,
  `test/capabilities.test.ts`, `test/agent-interface-docs.test.ts`,
  `test/cli-equivalence.test.ts`, `test/build-parity.test.ts`,
  `test/display-uri-hardening-s9.test.ts`, `test/report-surfaces.test.ts`,
  `test/package-manifest.test.ts`). Fixer focused re-run on `5f15859`: 13
  files (the same set without `test/cli-pdf.test.ts`), 578 passed,
  1 Windows-only skipped; `test/cli-pdf.test.ts` (25 tests) stayed green in the
  earlier run and in the `aa6756a` CI checks.
- Chromium PDF e2e: `test/e2e/pdf.spec.ts` 4/4 passed, including the new Letter
  test (Letter MediaBox ~612x792 pt, 12 mm inset, German archive text and
  screenshots, no browser URL/footer, API/CLI equal page count) and the existing
  A4 guards.
- Full `npm run test:e2e`: 667 passed, 14 skipped, 0 failed (3.2 min; PDF tests
  skip on Firefox/WebKit by the Chromium-only guard).
- Full `npm run check` green at `aa6756a` (pre-fixer; not re-run on the fixer
  tree because its parent `e8511ad` carries the S18 Red tests): 183 files,
  3,938 passed, 63 skipped; coverage 96.48% statements / 91.69% branches /
  97.33% functions / 97.55% lines; i18n check, assets, typecheck, lint, knip,
  format check and build green.
- `npm run package:check`: 100 tarball entries, publint and attw green.
- `npm run hygiene`: ok; `npx openspec validate ci-gate-agent-model --strict`:
  valid; `npm audit`: 0 vulnerabilities; `npm run format:check`: clean.

## GitHub CI, CodeQL and Scorecard

- `bf206dfff3112a9dc10c404854306cf8fdca391b` (S17 Red): CI run `51172704478`
  failure (expected: the new S17 tests fail); CodeQL `51172704231` success;
  Scorecard `51172704322` success.
- `aa6756ac053d0183e73e98eb20b2f1597f1d91ba` (implementation): CI run
  `51178030389` cancelled during `e2e`/`e2e-macos` after check (22/24/26),
  `check-windows`, `hygiene`, `workflows` and `package` all succeeded (cancelled
  by the next push, no failure); CodeQL `51178029971` success; Scorecard
  `51178030304` success.
- `5f15859f11d5929b5e8e2d858e3c920bc927e3b9` (fixer; parent `e8511ad` is S18
  Red): CI run `51181470084` failure in the check jobs from the S18 Red tests
  in its tree (`test/pdf-header-s18.test.ts` and updated S18 help pins fail
  until S18 implementation `a1e461b`; `hygiene`/`workflows` passed,
  `package`/`e2e` skipped), not an S17 failure; CodeQL `51181470077` success;
  Scorecard `51181470204` success.
- Post-docs CI run for this tick commit: pending at commit time; coordinator
  updates it if still pending.

## Host PDF/print evidence (rows 1–5)

All five required hosts were checked on the built `dist/cli.js` and the built
API with the pinned 0.8.0 host inputs reused from
`%TEMP%\tolkira-0.8.0-host-row1` through `%TEMP%\tolkira-0.8.0-host-row5`
(host suites, Maven and Docker were not re-invoked; evidence root
`%TEMP%\tolkira-s17-hosts`, PDFs/outputs/`results.json` not committed; no packed
tarball, full packed matrix at S20). Six input variants were checked: row 1
story JSON, row 2 `out.json` and `out.ndjson`, row 3 Playwright JSON, row 4
Surefire directory and row 5 Cucumber-JSON. All passed (`PDF S17 ROW 1 OK`
through `PDF S17 ROW 5 OK`): default `--pdf` and explicit `--pdf-format a4`
produced A4 MediaBox 595.91998x842.88 pt with 12 mm insets on all sides and the
same page count/images as installed 0.8.0 `renderPdf` on the same report HTML
(same byte lengths; SHA-256 differs only because Chromium PDF metadata/IDs are
not byte-deterministic across runs), while `--pdf-format letter` produced
Letter MediaBox 612x792 pt with 12 mm insets and preserved screenshots:

- Row 1 story JSON: A4 5 pages / 151,096 B / 2 images; Letter 5 pages /
  150,876 B / 2 images.
- Row 2 `out.json`: A4 4 pages / 143,421 B / 1 image; Letter 4 pages /
  144,554 B / 1 image. Row 2 `out.ndjson`: A4 4 pages / 144,075 B / 1 image;
  Letter 4 pages / 145,140 B / 1 image.
- Row 3 Playwright JSON: A4 45 pages / 316,849 B / 0 images; Letter 48 pages /
  321,001 B / 0 images.
- Row 4 Surefire directory: A4 63 pages / 392,316 B / 0 images; Letter 66 pages /
  394,876 B / 0 images.
- Row 5 Cucumber-JSON: A4 10 pages / 173,540 B / 0 images; Letter 10 pages /
  173,468 B / 0 images.
- No temporary files remained; report HTML and default outputs were unchanged.
- Limitations: built CLI, not a packed tarball; host suites/Maven/Docker were
  not re-run; host inputs are English (German/API parity covered by the e2e
  fixture spec); no packed host matrix until S20.

## UXR checks

- Default A4 print state and bytes are unchanged (unit mock pins and host shape
  parity against installed 0.8.0).
- Letter uses the same print CSS 12 mm margins, light palette, fitted tables,
  complete archive text/screenshots, and no browser header/footer/URL/page
  number; the Chromium e2e Letter test asserts the German archive text and
  screenshots, page dimensions/inset and API/CLI page-count parity. A4 e2e
  guards stay green.
- Report HTML, summary, email, manifest and capabilities bytes are unchanged
  when `--pdf-format` is absent or explicit; capabilities stays free of
  `pdf-format`/`pdfFormat` fields.

## Reviews and residuals

- Review outcome: ALL PASS. Initial SCR, CR, STR and UXR PASS; the separate S17
  review fixer `5f15859` resolved the DAR blocker (stale forward-looking S26
  baseline/ceiling numbers) and CR/SCR/UXR doc/comment/cast residuals (removed
  obsolete Red-tree cast helpers from the S17 unit/CLI tests, updated
  ARCHITECTURE CLI synopsis/PDF contract, docs/README, docs/CI and the
  `renderPdf` JSDoc, regenerated parity pins and refreshed S26 baseline/ceiling
  references to post-S17 measured values); DAR re-review PASSed on `5f15859`.
  The obsolete Red-tree cast in `test/e2e/pdf.spec.ts` was left by S17 because
  S18 owns that file; S18 later updated it in `a1e461b`.
- S26 baseline: refreshed post-fixer in `5f15859` to post-S17 measured values
  (489,823/490,500 B cli, 416,989/417,500 B index, 16,604/17,000 B client);
  S18 later refreshed the current S26 baseline/ceilings to post-S18 values
  (491,892/493,000 B cli, 418,079/419,000 B index per `s18-evidence.md`).
- B-021/B-022 resolution state: B-021 page header and B-022 page numbers are
  handled by S18 (`a1e461b`, opt-in `--pdf-header`/`--pdf-page-numbers`,
  default unchanged; S18 reviews pending); S17/S18 split: S17
  resolves the B-030 Letter subset (`--pdf-format a4|letter`) and leaves custom
  paper and landscape unsupported under B-030 (browser print route).
- Bundle headroom is 677 B (`dist/cli.js`) and 511 B (`dist/index.js`) under the
  S17 ceilings (S18 raised both ceilings to 493,000/419,000 B); S20
  re-baselines final 0.9.0 sizes and runs the packed host matrix.
- No release, tag, stage or publish was performed.
