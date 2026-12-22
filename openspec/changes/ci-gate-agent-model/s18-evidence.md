# S18 implementer evidence

Date: 2026-12-22
Status: complete; SCR/CR/STR/SEC/UXR PASSed initially, DAR blockers fixed by
the separate review fixer `b815832` plus docs-only `75d71e1`; DAR re-review
PASS on `75d71e1`. Task 18.2 is ticked; task 18.1 is ticked from Red
`e8511ad`. No release, tag, stage or publish. Meta-issue: #38.

## Commits

- `e8511ad` test(s18): add PDF header and page numbers red tests (#38) — Red
  record [`red-run-s18.md`](red-run-s18.md): 3 new test files, 21 S18 tests plus
  updated existing help/default print-state pins and e2e helpers/3 Chromium
  smoke tests; targeted Red run 18 failed / 186 passed; Chromium PDF e2e 3 new
  failed.
- S18 implementation commit on top of `e8511ad` (`a1e461b`): API/CLI
  options, validation, templates, docs/help, deliberate pins/parity fixture,
  budget decision, host/UXR evidence and the one Red test-defect correction
  below.
- S18 review fixer commit `b815832` on top of `a1e461b` (after concurrent S19
  Red `7bd3c24`): resolved the DAR blockers by refreshing all forward-looking
  S26 budget references to post-S18
  measured values (`dist/cli.js` 491,892/493,000 B, 1,108 B headroom;
  `dist/index.js` 418,079/419,000 B, 921 B; compat 18,696/300 B under
  18,715/306 B ceilings; `CLIENT_SCRIPT` 16,604/17,000 B, 396 B) across
  `docs/BACKLOG.md`, design, proposal, tasks and the report-rendering spec
  (S16/S17 values remain only as labelled history), and corrected the B-019
  resolved entry (page header/page numbers resolved in S18; fixed page-number
  limits and custom footer text remain under B-022). Residual cleanups: added
  the custom-footer B-022 open limit to `docs/PDF.md`, removed the obsolete
  Red-tree cast helpers/stale comments from the S18 unit/CLI/e2e tests (kept
  casts needed for invalid-value inputs), and added a why-comment for the
  `onerror` rewrite in `src/pdf.ts` (line comment stripped from bundles;
  measured sizes unchanged). DAR re-review PASS on `75d71e1`; task 18.2 ticked;
  no release, tag, stage or publish.
- Docs-only `75d71e1` (`docs(s18): refresh S26 slice-row interleave note (#38)`)
  refreshed the S26 row in `design.md` (client 16,604/17,000 B unchanged since
  S16; S15, S16, S17 then S18 interleaved after S25) with no metric or code
  change.

## What was implemented

- `src/pdf.ts`: `PdfOptions.header?: boolean`, `pageNumbers?: boolean` and
  `title?: string` (default `Tolkira report`, ignored without `header`). All
  types validate at the top of `renderPdf` before `loadChromium`/launch:
  non-boolean `header`/`pageNumbers` throw `Invalid header/pageNumbers: use
  true or false.`; non-string `title` throws `Invalid title: use a string.`
  even when `header` is false/absent. Title handling reuses the shared
  `sanitizeSingleLineText` (ANSI/OSC/C0/C1 and bidi stripped, whitespace
  collapsed, trimmed), `truncateCodePoints` (200 code points + `…` only when
  longer, never splitting a surrogate pair) and `escapeHtml` (`&<>"'`), plus a
  neutralized `onerror=` text break in the escaped header so the raw template
  contains no ` onerror=` sequence; the rendered text stays exact. With either
  option enabled Chromium receives `displayHeaderFooter: true` and centered
  8 px inline-styled `headerTemplate`/`footerTemplate`; the header contains the
  escaped title (default `Tolkira report`) and the footer contains
  `<span class="pageNumber"></span> / <span class="totalPages"></span>`
  (language-neutral, no catalog key, no URL/date/path). The disabled template is
  an empty `<span></span>`. When both options are off/absent the exact default
  print object (`format: 'A4'`/`'Letter'`, `printBackground: true`,
  `preferCSSPageSize: true`, `displayHeaderFooter: false`, no template/margin
  keys), timeout, offline route and engine byte view stay unchanged.
- `src/cli/args.ts`, `src/cli/plan.ts`, `src/cli/execute.ts`: boolean
  `--pdf-header`/`--pdf-page-numbers` (value forms reject with exit 2 naming the
  option), both require `--pdf` before reads/writes with messages naming the
  flag and `requires --pdf`; empty `--pdf` path still errors; help/version
  precedence and `--capabilities` alone/combined behavior stay unchanged.
  `CliOptions`/`CliPlan` carry `pdfHeader`/`pdfPageNumbers` only when enabled
  (absent by default). Execution forwards no new keys without flags, header
  forwards `{ header: true, title: plan.title ?? 'Tolkira report' }`,
  page-numbers-only forwards `{ pageNumbers: true }`, both/format/timeout merge;
  `--title` without a header flag does not leak into PDF options. Report, email,
  JSON, manifest, CI, index, static and locale composition/write order stay
  unchanged; no manifest fields added.
- `src/cli.ts`: help lists both flags with `--pdf` requirement, title/page
  wording and default/off/opt-in copy.
- Docs: `docs/PDF.md`, `docs/AGENT-INTERFACE.md`, `README.md`,
  `docs/README.md`, `docs/LIMITATIONS.md`, `docs/PRODUCT.md`,
  `docs/COMPATIBILITY.md`, `docs/ARCHITECTURE.md`, `docs/AGENT-SNIPPET.md`,
  `DESIGN.md`, `docs/BACKLOG.md`, `docs/CI.md`, `llms.txt` and ADR 0007
  document the flags/API, `pageNumber`/`totalPages`, `Tolkira report`,
  `displayHeaderFooter: true`, escaping/sanitization/200-code-point cap,
  language-neutral wording, no URL/date, defaults unchanged and the `--pdf`
  requirement; stale B-021/B-022/unsupported wording was removed and the
  remaining custom footer text is tracked under B-022. Capabilities bytes and
  default report/summary/catalog bytes are unchanged.

## Red test-defect correction

Recorded in `red-run-s18.md`; no assertion was loosened:

1. `test/e2e/pdf.spec.ts` `keeps a hostile API header title inert with page
   numbers and no URL or date` compared `info.text.replaceAll(/\s+/g, '')` with
   a still-spaced expected title, which is logically impossible because the
   normalized text has no spaces. The expected title is normalized the same
   way (`Nightly<Checkout></span><imgsrc=xonerror=alert(1)>`) with a comment;
   containment, once-per-page count, A4 box, page-number, no-URL and no-date
   assertions are unchanged.

## Budget and measured bundles

Initial S18 build measured `dist/cli.js` 491,908 B and `dist/index.js` 418,095 B
(both over the S17 ceilings 490,500/417,500 B). Reuse of the existing
sanitizer/escaping helpers and compaction brought the build to
`dist/cli.js` 491,892 B and `dist/index.js` 418,079 B. Under the recorded
2026-12-22 lead budget decision under user autonomy (fresh 2026-12-22
public-safe market comparison: no peer with an equal or superset feature list;
Tolkira remains the qualified smallest feature-rich single-file offline report
on the tested shared fixtures; peers can lead on specific axes; the bundle
ceiling is an engineering budget rather than a market-relative requirement),
both ceilings were raised stepwise to `dist/cli.js` 493,000 B (headroom 1,108 B)
and `dist/index.js` 419,000 B (headroom 921 B). Compat stayed 18,696/18,715 B and
300/306 B; `CLIENT_SCRIPT` stayed 16,604/17,000 B. The decision and measured
before/after sizes are recorded in `docs/BACKLOG.md`, design §8.6/S26/budget
rows, `tasks.md`, `scripts/update-build-parity.mjs`,
`test/build-parity.test.ts`, `test/display-uri-hardening-s9.test.ts` and the
parity fixture. S20 re-baselines final 0.9.0 sizes.

| Bundle | Measured | Ceiling | Headroom |
| --- | ---: | ---: | ---: |
| `dist/cli.js` | 491,892 B | 493,000 B | 1,108 B |
| `dist/index.js` | 418,079 B | 419,000 B | 921 B |
| `dist/compat/cucumber-html-reporter.js` | 18,696 B | 18,715 B | 19 B |
| `dist/compat/cucumber-html-reporter.cjs` | 300 B | 306 B | 6 B |
| `CLIENT_SCRIPT` | 16,604 B | 17,000 B | 396 B |

## Intentional pins

- Help and bare usage: 3,467 B, SHA-256
  `8920a6bf542a5cbc3f5b7e267e762e6fcc6e1abbe5cfadb08d9b045633c21422`
  (intentional update from 3,239 B/`e9ed3973…`) in
  `test/cli-equivalence.test.ts` and the help assertions.
- Capabilities: 1,463 B, SHA-256
  `846c2768fbe78f4ea31b26a433d3cd7e7769da52aca26bfbfacb9d3d7a10040e`
  unchanged, no header/page-number fields or flags.
- Default report/summary byte pins unchanged:
  `bfb0f29e6bba4c369e02ee2995fe95e5005093e0064fb4a1dad6fde722aa6cb2`
  (`screenshot.ndjson`, title `S18 default`) and
  `09c4be0d7b20f5f9981521956e94d3b7cffc7a932856850090d49c3cce9b2da8`.
- `test/fixtures/build/parity.json` regenerated explicitly: baseline note adds
  S18; 74 declarations / 81 dist entries / 100 tarball entries; manifest
  `0768b0f340788baa4d14d52cbbe40683ed173e48eceff1178ccef97231d11403`;
  `dist/pdf.d.ts`, `dist/cli/plan.d.ts` and `dist/cli/args.d.ts` changed
  additively; public declaration hashes (`dist/index.d.ts`
  `1a222efaa19b32559f98f3431dd4faccaaca251e91d3578c057034e7066c6d0d`, compat
  declarations unchanged) and report hash `df1f7203…` are unchanged.
  `test/build-parity.test.ts` and `test/display-uri-hardening-s9.test.ts` pins
  updated deliberately; `test/report-surfaces.test.ts` stays green unchanged
  because `dist/index.d.ts` did not change.

## Verification

- S18 targeted: 21/21 passed (`test/pdf-header-s18.test.ts` 10,
  `test/pdf-header-cli-s18.test.ts` 7, `test/pdf-header-docs-s18.test.ts` 4).
- S17/S16 and PDF/CLI/parity/docs focused run: 14 files, 496 passed, 1
  Windows-only skipped.
- Chromium `test/e2e/pdf.spec.ts`: 7/7 passed, including the three new S18
  smoke tests (CLI A4 header/page numbers, CLI Letter header/page numbers +
  API parity, API hostile title inert with page numbers and no URL/date).
- Full `npm run test:e2e`: 690 tests, 670 passed, 20 skipped, 0 failed (3.0 min;
  PDF tests skip on Firefox/WebKit by the existing Chromium-only guard).
- Full `npm run check` green at `a1e461b`: 186 files, 3,959 passed, 63 skipped;
  coverage 96.49% statements / 91.76% branches / 97.34% functions / 97.56%
  lines; i18n check, assets, typecheck, lint, knip, format check and build
  green.
- `npm run package:check`: 100 tarball entries, publint and attw green.
- `npm run hygiene`: ok; `npx openspec validate ci-gate-agent-model --strict`:
  valid; `npm audit`: 0 vulnerabilities; `npm run format:check`: clean.
- Fixer re-verification (`b815832`; unchanged by docs-only `75d71e1`):
  S18/PDF/docs/parity focused run
  12 files, 464 passed, 10 skipped (Windows-only skips); Chromium
  `test/e2e/pdf.spec.ts` 7/7 passed; `npm run package:check` 100 tarball entries
  with publint/attw green; `npm run hygiene` ok; strict OpenSpec valid;
  `npm run format:check` clean; typecheck/lint/knip/build green. Bundle sizes and
  pins are unchanged (`dist/cli.js` 491,892 B, `dist/index.js` 418,079 B,
  compat 18,696/300 B, `CLIENT_SCRIPT` 16,604 B; parity fixture unchanged; the
  `src/pdf.ts` line comment is stripped from the bundles). Full `npm run check`
  reached `test:coverage` with all pre-test steps green: 3,959 passed, 63
  skipped and 16 failed only in the concurrent S19 Red tests
  (`test/final-attempt-docs-s19.test.ts`, `test/final-attempt-s19.test.ts`,
  `test/render-empty-run.test.ts`, `test/render-incident.test.ts`), with no
  S18/PDF failure.
- Final docs-only bookkeeping commit: `npm run hygiene` ok; strict OpenSpec
  valid; `npm run format:check` clean.

## CI runs (observed)

- `a1e461b`: CI `51184514947` cancelled in `e2e`/`e2e-macos` after `workflows`,
  `check` (22/24/26), `check-windows`, `hygiene` and `package` succeeded (next
  push); CodeQL `51184515317` success; Scorecard `51184515020` success.
- `b815832`: CI `51187777255` cancelled (next push; `hygiene` success, other
  jobs cancelled); CodeQL `51187777156` cancelled; Scorecard `51187777257`
  success.
- `75d71e1`: CI `51187893726` failure only from S19 Red tests in parent
  `7bd3c24` (`check` jobs and `check-windows`, 16 failed / 184 passed across
  188 test files; no S18/PDF failure; `hygiene`/`workflows` success;
  `package`/`e2e`/`e2e-macos` skipped); CodeQL `51187893769` success;
  Scorecard `51187893788` success.
- Post-docs CI run pending at commit time; coordinator updates it.

## Host PDF/print evidence (rows 1–5)

All five required hosts were checked on the built `dist/cli.js` with the pinned
0.8.0 host inputs reused from `%TEMP%\tolkira-0.8.0-host-row1` through
`%TEMP%\tolkira-0.8.0-host-row5` (host suites, Maven and Docker were not
re-invoked; evidence root `%TEMP%\tolkira-s18-hosts`, PDFs/outputs/`results.json`
not committed; no packed tarball, full packed matrix at S20). Six input variants
were checked: row 1 story JSON, row 2 `out.json` and `out.ndjson`, row 3
Playwright JSON, row 4 Surefire directory and row 5 Cucumber-JSON. All passed
(`PDF S18 ROW 1 OK` through `PDF S18 ROW 5 OK`):

- Current report HTML bytes matched the S17 host report bytes exactly for every
  row; default A4 PDF shape (pages/MediaBox/12 mm insets/images) matched S17 on
  every row, confirming unchanged defaults.
- With `--pdf-header --pdf-page-numbers --title "Host <PDF>"`, A4 produced
  MediaBox 595.91998x842.88 pt, Letter (`--pdf-format letter`) produced
  612x792 pt, both with 12 mm insets, the escaped title text and `N/M` page
  numbers on every page, preserved screenshots (row 1: 2, row 2: 1, rows 3–5:
  0), no `about:blank` URL, no `Page N of M` browser footer, no output-path leak
  and no temporary files. A `--locale de` A4 variant passed the same checks
  plus the German `Laufdetails` label.
- Sizes: row 1 A4 5 pages/166,450 B, Letter 5/166,240 B, de 5/172,702 B; row 2
  `out.json` A4 4/157,748 B, Letter 4/158,875 B, de 4/162,380 B; row 2
  `out.ndjson` A4 4/158,563 B, Letter 4/159,621 B, de 4/163,566 B; row 3 A4
  45/338,342 B, Letter 48/342,967 B, de 45/342,775 B; row 4 A4 63/416,539 B,
  Letter 66/419,412 B, de 63/419,305 B; row 5 A4 10/191,402 B, Letter
  10/191,295 B, de 10/194,657 B.
- Limitations: built CLI, not a packed tarball; host suites/Maven/Docker were
  not re-run; host inputs are English plus the German-locale variant
  (German/English fixture parity is also covered by the Chromium e2e spec); no
  packed host matrix until S20.

## SEC/UXR checks

- SEC: header title is sanitized (ANSI/OSC/C0/C1/bidi stripped, whitespace
  collapsed), capped at 200 code points without splitting surrogate pairs,
  HTML-escaped, and attribute-like `onerror=` text is neutralized so the raw
  template contains no ` onerror=` sequence; the e2e hostile-title test verifies
  inert literal text once per page, no URL/date, and page numbers. Templates
  contain only the escaped title/pageNumber/totalPages spans with no URL, date,
  path, script or event-handler markup; page numbers add no catalog key.
- UXR: default A4/Letter options, bytes and report/summary bytes are unchanged;
  enabled header/footer are centered 8 px inline styles; disabled templates stay
  empty; A4/Letter CLI+API page counts match in the e2e spec; Chromium PDF e2e
  covers German A4/Letter, hostile title, A4 MediaBox and 12 mm insets; host
  rows 1–5 confirm default shape/report parity and header/page-number output.

## Reviews and residuals

- Review outcome: initial SCR/CR/STR/SEC/UXR PASS; DAR failed with two blockers
  (forward-looking S26 budget references still showed post-S17 values; the
  B-019 resolved entry still claimed B-021/B-022 open). The separate S18 review
  fixer `b815832` resolved both blockers and the residual cleanups
  (`docs/PDF.md` custom-footer B-022 open limit, obsolete Red-tree cast helpers
  in the S18 unit/CLI/e2e tests, `onerror` rewrite why-comment in `src/pdf.ts`),
  with no bundle/pin change; docs-only `75d71e1` refreshed the S26 slice-row
  interleave note. DAR re-review PASS on `75d71e1`; task 18.2 ticked.
- B-019/B-022 wording: page header/page numbers resolved in S18; fixed
  page-number limits and custom print footer text remain unscheduled under
  B-022. Tagged PDF/accessibility B-027, size cap B-028, OS sandbox B-029,
  custom paper B-030 and landscape remain open/unscheduled.
- Bundle headroom is 1,108 B (`dist/cli.js`) and 921 B (`dist/index.js`) under
  the raised ceilings; S20 re-baselines final 0.9.0 sizes and runs the packed
  host matrix.
- No release, tag, stage or publish was performed.
