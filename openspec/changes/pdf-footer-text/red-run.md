# TDD-Red evidence — pdf-footer-text (B-022, issue #49)

Date: 2027-01-01. Branch `main`, starting HEAD `175d7181f8fa9f1d1d9ec93fb21e692430afc45f`
clean tree. Host: Windows `win32`/x64, Node `v26.15.1`, Vitest `5.1.2`,
Playwright `1.66.1`. Change `pdf-footer-text` (B-022); TDD-Red worker only.
Tasks `2.1`–`2.5` are complete; no production code (`src/**`, `scripts/**`,
`package.json` etc.), documentation or capability/parity pins were edited.
Only the new/changed test files and this evidence file (plus task ticks) are in
the working tree for the Implementer; nothing is committed.

## Scope written

- New `test/pdf/pdf-footer.test.ts`: API/unit table with the fake engine (no
  browser launch): `PdfOptions.footer?: string` declaration plus landed
  `paper`/`format`, root `renderPdf` export and validation parity, sanitization
  (ANSI/OSC, C0/C1 including CR, bidi, tabs/LF/CRLF/spaces/U+2028/U+2029/trim),
  HTML escaping and ` onerror=` hardening, hostile literal text with no
  injected markup/placeholders/auto chrome, 200-code-point cap with ellipsis and
  Unicode/surrogate boundaries, en/de locale literal text with no catalog key,
  the 8-row header/page-numbers/footer decision table with exact templates
  (including `templateSpan('')` and the full-width flex template), sanitized-
  empty fallback, header-vs-footer empty-enablement contrast, default options
  and deterministic fake-engine bytes/view identity for absent/empty/
  whitespace/control/bidi footer (A4/Letter/custom paper), non-string footer
  rejection naming `footer` and string before launch, A4/Letter/timeout/landed
  paper composition and paper validation/conflict preservation, unchanged S18
  header/page-number outputs.
- New `test/cli/pdf-footer-cli.test.ts` (mocked `renderPdf`): own `pdfFooter`
  plan property only when present including empty/whitespace/`--pdf-footer=`,
  `--pdf-footer=-Draft`; `--pdf-footer requires --pdf` across output modes and
  before reads/writes with broken input/existing output untouched; parse-time
  missing/ambiguous/leading-dash and bare help/version/capabilities failures
  naming `--pdf-footer` (not unknown); value-bearing help/version precedence;
  empty/whitespace/control/bidi values accepted with `--pdf` and forwarded raw;
  exact option forwarding (`{ footer: 'Nightly' }`, no flag undefined shape,
  `{ footer: '' }`, header/pageNumbers/format/paper/timeout/title/locale/static
  composition, `--title` not leaked without header); PDF bytes equal engine
  bytes; non-PDF report/email/history/CI/index/manifest and JSON stdout bytes
  equal to a run without `--pdf-footer`, no new manifest field; `--capabilities`
  byte/SHA baseline (1,464 B / `fa405b04…`), no footer/modifiers tokens and
  rejection with the capabilities-alone message for `--pdf-footer x`/`=`; help
  line tokens and landed `--pdf-paper` immediately after `--pdf-format`; default
  report/summary pins and default PDF undefined options/bytes.
- New `test/docs/pdf-footer-docs.test.ts` plus additive assertions in
  `test/cli/capabilities.test.ts` (help and rejection/omission checks, capability
  byte/SHA pins unchanged) and `test/cli/cli-pdf.test.ts` (help-line assertions,
  existing assertions untouched): help line; `docs/PDF.md` full footer contract
  and preserved landed paper contract; `docs/AGENT-INTERFACE.md` footer CLI/API
  prose, `renderPdf` option table row and modifier list beside `--pdf-paper`,
  live capabilities JSON block equality and capabilities rejection; canonical
  current-doc surfaces (`README.md`, `llms.txt`, `docs/README.md`,
  `docs/AGENT-SNIPPET.md`, `docs/PDF.md`, `docs/AGENT-INTERFACE.md`,
  `docs/LIMITATIONS.md`, `docs/PRODUCT.md`, `docs/ARCHITECTURE.md`,
  `docs/COMPATIBILITY.md`, `SECURITY.md`, `docs/CI.md`, `DESIGN.md`,
  `docs/adr/0007-optional-pdf-engine.md`, `docs/BACKLOG.md`) with stale
  custom-footer wording removed from current docs only (historical
  `docs/CHANGELOG.md` sections and `docs/research/**` excluded), `[Unreleased]`
  changelog entry only, reviewed `docs/I18N.md`/`GLOSSARY.md` and no PDF catalog
  key; landed `--pdf-paper` contract wording preserved.
- Extended `test/e2e/helpers.ts` `writePdf` minimally with `footer?: string`
  appended only when `options.footer !== undefined` (empty/whitespace reach the
  CLI; landed `paper` untouched; 520 lines, below the 600 hard limit) and new
  `test/e2e/pdf-footer.spec.ts` (Chromium-only, skip message
  `the PDF engine is Chromium`): footer alone on every page with no page
  number/URL/date/path/`about:blank`; page numbers alone existing `N/M` footer;
  both composed with footer text once per page and `${page}/${pages}` on every
  page; empty/whitespace off matching the default smoke; hostile API footer
  literal escaped text once per page; non-ASCII umlaut/emoji literal; realistic
  long footer text keeping page numbers every page; landed `--pdf-paper 30x150`
  narrow composition; CLI/API Letter parity with `footer` and page numbers via
  `readPdf`; explicit fixtures (`german-testdata.json`, `screenshot.ndjson`,
  `attachments-presentation.ndjson`) and a two-page HTML constant for the API
  cases.
- `test/report/display-uri-hardening-s9.test.ts` was not touched (stays at its
  pinned 2,069 lines; allowlist untouched).

## Commands and RED/pass counts

| Command | Result |
| --- | --- |
| `node node_modules/typescript/bin/tsc --noEmit` | exit 0 (test files type-clean before/after fixes) |
| `npx vitest run test/pdf/pdf-footer.test.ts` | **1 file failed; 9 failed \| 4 passed (13 tests)** |
| `npx vitest run test/cli/pdf-footer-cli.test.ts` | **1 file failed; 9 failed \| 1 passed (10 tests)** |
| `npx vitest run test/docs/pdf-footer-docs.test.ts` | **1 file failed; 5 failed \| 1 passed (6 tests)** |
| `npx vitest run test/cli/capabilities.test.ts test/cli/cli-pdf.test.ts` | **2 files failed; 3 failed \| 29 passed (32 tests)** — capabilities 2 failed \| 5 passed; cli-pdf 1 failed \| 24 passed |
| `npx vitest run test/pdf/pdf-header-s18.test.ts test/pdf/pdf-format-s17.test.ts test/pdf/pdf.test.ts test/pdf/pdf-paper.test.ts test/cli/pdf-header-cli-s18.test.ts test/cli/pdf-format-cli-s17.test.ts test/cli/pdf-paper-cli.test.ts test/docs/pdf-header-docs-s18.test.ts test/docs/pdf-paper-docs.test.ts test/docs/pdf-format-docs-s17.test.ts test/docs/agent-interface-docs.test.ts` | **11 files passed, 83 tests passed** (baseline regression check) |
| `npx playwright test test/e2e/pdf-footer.spec.ts --project=chromium` | **8 failed \| 1 passed (9 tests)** |

Re-ran the three new vitest files after formatting: **3 files failed; 23 failed
and 6 passed (29 tests)**; `oxfmt --check` passed for all changed test files.
Playwright generated `test-results/` error contexts were removed after the run;
no local artifacts remain.

## Failure reasons proving intended missing behavior

- `test/pdf/pdf-footer.test.ts` (9 failed):
  - `PdfOptions` source lacks `footer?: string` (declaration test fails);
  - root/API `renderPdf(HTML, { footer: … })` ignores `footer`:
    `displayHeaderFooter` stays `false`, no `headerTemplate`/`footerTemplate`
    are set, default print options are passed, sanitized/capped text never
    reaches a template (sanitization, cap/Unicode, locale, hostile, decision
    table and A4/Letter/paper composition tests fail);
  - non-string `footer` values are not rejected: `renderPdf` returns
    `Uint8Array` bytes instead of throwing naming `footer`/string before
    `chromium.launch`.
  - The 4 passing tests are existing-behavior preservation guards (header
    empty-enablement, sanitized-empty fallback with page numbers/header,
    default options/bytes with absent/empty footer, unchanged S18 outputs).
- `test/cli/pdf-footer-cli.test.ts` (9 failed):
  - every `--pdf-footer` form is rejected by `parseArgs` as
    `Unknown option '--pdf-footer'` (exit 2), so the plan lacks `pdfFooter`,
    `--pdf-footer requires --pdf` never runs, value-bearing help/version forms
    exit 2 instead of 0, `--pdf-footer=`/empty and composed runs exit 2,
    forwarding/composition/bytes equality cannot run, `--capabilities
    --pdf-footer x|=` reports Unknown option instead of the capabilities-alone
    message, and `--help` has no `--pdf-footer` line.
  - The 1 passing test is the default baseline pins check (`--pdf` default
    undefined options, report/summary SHA pins).
- `test/docs/pdf-footer-docs.test.ts` (5 failed):
  - `--help` has no `--pdf-footer` line;
  - `--capabilities --pdf-footer x|=` reports Unknown option instead of the
    capabilities-alone message;
  - `docs/PDF.md` lacks `--pdf-footer`/`PdfOptions.footer` and retains
    `Custom footer text is not exposed and remains open under B-022`;
  - `docs/AGENT-INTERFACE.md` lacks footer CLI/API prose, table row field and
    modifier list entry;
  - canonical current docs lack `--pdf-footer` and retain stale
    custom-footer-absent wording (README/llms/README index/AGENT-SNIPPET/
    LIMITATIONS/PRODUCT/ARCHITECTURE/COMPATIBILITY/SECURITY/CI/DESIGN/ADR/
    BACKLOG, `[Unreleased]` empty).
  - The 1 passing test is the reviewed I18N/glossary/no-PDF-catalog-key check.
- Additive existing guards (3 failed):
  - `test/cli/capabilities.test.ts` help assertion missing `--pdf-footer` and
    its rejection row fails with Unknown option instead of the capabilities-
    alone message; existing capability pins remain expected at 1,464 B /
    `fa405b04…`.
  - `test/cli/cli-pdf.test.ts` help line for `--pdf-footer` is missing.
- `test/e2e/pdf-footer.spec.ts` (8 failed):
  - all CLI footer cases fail fast in `writePdf` with
    `tolkira: Unknown option '--pdf-footer'` (footer alone, both composed,
    long footer, narrow `30x150`, empty/whitespace, Letter parity);
  - API hostile/non-ASCII calls render a default PDF without footer text
    (`Received string: "InhaltSeiteeins"`), failing the expected literal footer
    on page 1.
  - The 1 passing test is page numbers alone unchanged (`N/M` footer on every
    page), confirming the existing PDF path and `pageTexts` extraction.

## Corrected test defects (tests only)

- Use of `{ footer: undefined }` in the API defaults table initially failed
  strict typecheck under `exactOptionalPropertyTypes`; cast that fixture entry
  to `unknown as FooterPdfOptions`. No production change.
- `test/pdf/pdf-footer.test.ts` initially exceeded the 800-line soft budget
  (824 lines); removed redundant token re-assertions and duplicate blank lines
  (exact template equality remains); final 799 lines.
- Removed a fragile dynamically constructed regex loop and duplicated raw
  assertions in the hostile footer unit test in favour of direct assertions.
- Broadened docs assertions that could reject equivalent approved wording:
  accept `PdfOptions.footer`/string prose instead of requiring literal
  `footer?: string` in `AGENT-INTERFACE.md`; allow `30 mm`/`6 mm` narrow-paper
  facts anywhere in `docs/PDF.md` while keeping footer-specific wrap/clip
  tokens; allow `PdfOptions.footer`/`pdf-footer-text` alternatives in ADR/
  BACKLOG resolution assertions and removed ADR/BACKLOG from the literal
  `--pdf-footer` flag list; stale-wording regexes exclude `;` and `.` so a
  positive sentence cannot falsely match unrelated "remain absent" text.
- No setup/type errors remain; all RED failures assert missing feature
  behavior.

## No weakening / no production edits

- No production code, scripts, package files, docs, `openspec/specs/**` or
  sibling change folders were edited.
- No existing test assertion was weakened, skipped or deleted; changes to
  `test/cli/capabilities.test.ts` and `test/cli/cli-pdf.test.ts` are additive
  only; `test/e2e/helpers.ts` only adds `footer?: string` and appends
  `--pdf-footer <value>` when defined, preserving landed `paper?: string`.
- `git diff --name-only` at handoff contains only the four new test files, the
  three modified test files (`test/cli/capabilities.test.ts`,
  `test/cli/cli-pdf.test.ts`, `test/e2e/helpers.ts`), `red-run.md` and
  `tasks.md` (ticks 2.1–2.5).
- Line counts: `test/pdf/pdf-footer.test.ts` 799 (soft 800/hard 1200),
  `test/cli/pdf-footer-cli.test.ts` 643 (unit 800/1200),
  `test/docs/pdf-footer-docs.test.ts` 470 (unit 800/1200),
  `test/e2e/pdf-footer.spec.ts` 470 (e2e soft 600/hard 1000),
  `test/e2e/helpers.ts` 520 (helper soft 400 advisory/hard 600; was 515),
  `test/report/display-uri-hardening-s9.test.ts` untouched (2,069 lines,
  allowlist unchanged).

## UXR decision recorded

In `test/e2e/pdf-footer.spec.ts` and design D3/D4: the composed footer is one
full-width 8px flex row with footer text left (`min-width:0`,
`overflow-wrap:anywhere`) and unbroken `pageNumber`/`totalPages` spans right
(`flex:none`, `white-space:nowrap`). This is a layout-structure guarantee that
the two template regions do not overlap, not a full-visibility claim: very long
or wide footer text (up to 200 code points) and landed narrow custom paper
(30 mm width = 6 mm content after 12 mm margins; e.g. `30x150`) may wrap or clip
inside Chromium's fixed footer area. That wrapping/clipping is an accepted
cosmetic limit; e2e asserts extracted text, page numbers, page count and
MediaBox shape, not raw Chromium PDF hashes or pixel geometry. Realistic long
footer text must keep `N/M` page numbers on every page; the narrow test checks
the `30x150` MediaBox/12 mm insets and valid PDF bytes.

## Notes for the Implementer

- Implement per design D1–D3; the unit tests pin `Invalid footer: use a
  string.`, the exact centered page-number template, `templateSpan('')` for
  empty templates, and the exact flex footer template string.
- The CLI plan/execute tests expect `footer` forwarded even when empty
  (`{ footer: '' }`) and `undefined` options when no PDF option is passed.
- `test/e2e/pdf-footer.spec.ts` `pageTexts` split was validation-exercised
  against the existing page-number PDF in the RED run; the two API RED tests
  could not yet render real footer text. Re-run `test/e2e/pdf-footer.spec.ts`
  plus existing `pdf.spec.ts`/`pdf-paper.spec.ts` in 3.5 and confirm the
  hostile/emoji extraction expectations against the installed Chromium; only
  adjust a test if it is a genuine test defect, never weaken the contract.
