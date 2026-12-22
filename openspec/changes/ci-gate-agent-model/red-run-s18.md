# TDD-Red record — S18 PDF header and page numbers (B-021/B-022)

Date: 2026-12-22
Scope: task 18.1 of `ci-gate-agent-model` (meta-issue #38).

No production code, CLI help, documentation, catalog, generated artifact or existing default byte pin was changed in this Red slice. The new tests are written against the approved S18 spec/design contract; the default A4/header-free print-state, report/summary byte, catalog and capabilities guards pass on the pre-implementation tree. No task checkbox was ticked.

## Test-side files changed

New test files:

- `test/pdf-header-s18.test.ts` — 10 API/engine-mock tests:
  - `PdfOptions` declaration contains `header?: boolean`, `pageNumbers?: boolean` and `title?: string` (alongside the existing `format`/`timeoutMs` fields).
  - Both flags enabled with title `Nightly <Checkout>` sets `displayHeaderFooter: true`, preserves `format: 'A4'`, `printBackground: true`, `preferCSSPageSize: true`, adds no `margin`/`top`/`bottom`/`left`/`right` overrides and does not leak API keys (`header`, `pageNumbers`, `title`) into Chromium print options; header has centered inline 8px style with `Nightly &lt;Checkout&gt;` (no raw markup/script/onerror/URL/date/class url/date/title); footer has centered inline 8px style with `<span class="pageNumber"></span>` before `<span class="totalPages"></span>` and `/` text; no URL/date/class url/date/title.
  - Header defaults to `Tolkira report` when `header: true` with no title or `title: undefined`; `pageNumbers: true` plus `title` leaves the header empty and never renders the ignored title in either template.
  - Header and page numbers work independently; the disabled template is empty (accepts `''` or an empty `<span></span>`).
  - Absent/false flags (`undefined`, `{}`, `header: false`, `pageNumbers: false`, both false, title without header, false flags with title) keep the exact default A4 print object `{ format: 'A4', printBackground: true, preferCSSPageSize: true, displayHeaderFooter: false }`, no template keys, the 300,000 ms timeout and the engine byte view; `format: 'letter'` with both false gives the exact Letter default object and no templates.
  - Letter + `timeoutMs: 120_000` + both flags keeps Letter print state/inset options (no margin keys), applies the timeout and populates templates; `a4` + header only keeps the A4 default state with an empty footer.
  - Hostile title (ANSI/OSC/C0/C1, NUL, NEL, SGR C1, bidi marks, CR/LF/tab runs, Unicode separators, `</span><img onerror><script>`, `&`, double/single quotes) is sanitized: controls/bidi/newlines stripped or collapsed, markup escaped with `&lt;`/`&gt;`/`&amp;`/`&quot;`/`&#39;` (equivalent quote entities accepted), no raw tags/onerror, exact sanitized text asserted.
  - Title cap: 250 ASCII + TAIL and 205 emoji + TAIL produce 199-200 code points plus `…` (200-201 including the ellipsis, mirroring S16 snippets), no TAIL, no split surrogate/U+FFFD; exact 200 ASCII/emoji stay whole with no ellipsis; 250 `<` characters escape to complete `&lt;` entities (199-200) plus `…` with no partial entity or raw `<`.
  - Invalid `header`/`pageNumbers` types (`null`, `0`, `1`, strings, `''`, object, arrays, `NaN`, function) reject with an Error naming the option and boolean/true-false wording before `chromium.launch`/`newPage`/`page.pdf`; invalid `title` types reject naming `title` and string even with plain `{}`, `{ header: true }` or `{ pageNumbers: true }` before launch.
  - Package-root `renderPdf` renders header/footer templates with the same behavior and rejects invalid `header`/`title` before launch.
- `test/pdf-header-cli-s18.test.ts` — 7 CLI tests:
  - Plan mapping: both flags absent by default (`Object.hasOwn` false), `--pdf-header` maps only `pdfHeader: true`, `--pdf-page-numbers` maps only `pdfPageNumbers: true`, both compose with `--pdf-format letter`/`--pdf-timeout 1000`.
  - Both flags require `--pdf`: plan failure message names the flag and `requires --pdf`; CLI exits 2 with usage, no `Unknown option`, no output across no-surface/`--out`/`--json`/`--email`/`--ci github`/`--ci markdown --ci-out`/`--manifest`/`--index`; both together also exit 2; no files written; broken input not parsed; existing target untouched; empty `--pdf` path exits 2.
  - Value forms `--pdf-header=false|true|1|` and `--pdf-page-numbers=false|true|1|` exit 2 naming the option (not `Unknown option`), match argument/boolean wording, write nothing and do not read a broken input; `--capabilities --pdf-header|--pdf-page-numbers` exits 2 with the capabilities-alone message; clean `--capabilities` has no new flag/field tokens; `--help`/`--version` precedence preserved with the flags.
  - Forwards to `renderPdf`: no flags -> no new option keys (`format`/`timeoutMs`/`header`/`pageNumbers`/`title` absent); `--pdf-header --title "Nightly <Checkout>"` -> `{ header: true, title: 'Nightly <Checkout>' }`; `--pdf-header` alone -> `{ header: true, title: 'Tolkira report' }`; `--pdf-page-numbers` alone -> `{ pageNumbers: true }`; both -> `{ header: true, pageNumbers: true, title: 'Both' }`; both + `--pdf-format letter --pdf-timeout 120000` -> `{ timeoutMs: 120000, format: 'letter', header: true, pageNumbers: true, title: 'Tolkira report' }`; `--pdf-header --pdf-format a4` -> `{ format: 'a4', header: true, title: 'Tolkira report' }`; `--title` without a header flag does not leak into PDF options; written bytes equal engine bytes.
  - Composition: with `--out`, `--pdf`, both flags, `--email`, `--json`, `--manifest` and `--title 'S18 default'`, JSON stdout is byte-equal to the no-PDF baseline (PDF line suppressed), report equals the plain report/default report SHA, PDF bytes equal engine bytes, email exists, manifest schema/status/counts/artifacts `[report,pdf,email]` match and no `pdfHeader`/`pdfPageNumbers`/`header`/`pageNumbers`/`title` keys appear; PDF-only with both flags + `--ci markdown --ci-out` + `--index` + `--locale de` + `--title Brief` writes PDF, CI and index (`pdf` and `ci-markdown` links) with German HTML and forwarded options; `--static --pdf` with both flags, locale `de`, title `Brief` writes only `run.pdf` from script-free German HTML.
  - Default guards: default CLI PDF options contain no new keys; `--title` without header still leaves options empty; default report SHA-256 `bfb0f29e6bba4c369e02ee2995fe95e5005093e0064fb4a1dad6fde722aa6cb2` for `screenshot.ndjson` with title `S18 default` and default summary SHA-256 `09c4be0d7b20f5f9981521956e94d3b7cffc7a932856850090d49c3cce9b2da8` stay unchanged.
  - No `pdf`/`pageNumber`/`totalPages` catalog key exists in `en` or `de` (language-neutral page numbers).
- `test/pdf-header-docs-s18.test.ts` — 4 help/docs tests:
  - `--help` lists `--pdf-header` with `--pdf` requirement, title/header wording and default/off/opt-in; lists `--pdf-page-numbers` with `--pdf` requirement, page/number wording and default/off/opt-in.
  - `docs/PDF.md` documents `--pdf-header`/`--pdf-page-numbers`, templates (`pageNumber`, `totalPages`, `headerTemplate`/`footerTemplate` wording, `displayHeaderFooter ... true`), title/title default `Tolkira report`, `--pdf` requirement, exit 2, default/off/opt-in, escaping, control/bidi sanitization, 200 code points/characters, ellipsis, no URL/date, language-neutral page numbers, unchanged default options/bytes; API context around `renderPdf`/`PdfOptions` documents header/pageNumbers/title booleans/strings, default `Tolkira report`, ignored without header and invalid reject/throw; stale `page identity is B-021` and `page numbers are B-022` limits removed.
  - `docs/AGENT-INTERFACE.md` documents both flags with requirement/default/exit 2/title/Tolkira report/escaping/sanitization/200 code points/pageNumber/totalPages/language-neutral/no URL/date/unchanged default copy; `PdfOptions` context documents header/pageNumbers/title, booleans/strings, default `Tolkira report`, ignored without header and invalid reject/throw; stale `no custom paper, page numbers, custom header/footer` and `page identity is B-021` wording removed.
  - Capabilities stay unchanged: 1,463 B, SHA-256 `846c2768fbe78f4ea31b26a433d3cd7e7769da52aca26bfbfacb9d3d7a10040e`, no header/page-number fields or flags.

Modified existing tests/fixtures:

- `test/cli-pdf.test.ts` — extended the existing help pin to require the `--pdf-header` and `--pdf-page-numbers` help lines with `--pdf` requirement and default/off/opt-in copy (no other assertions changed).
- `test/pdf.test.ts` — updated the existing default print-state pin comment to the S17/S18 MODIFIED A4/header-free requirement; assertions unchanged (16/16 still green on Red).
- `test/e2e/helpers.ts` — `writePdf` accepts `header?: boolean` and `pageNumbers?: boolean` and appends `--pdf-header`/`--pdf-page-numbers`.
- `test/e2e/pdf.spec.ts` — added three Chromium-only pdf smoke tests (conditional `browserName !== 'chromium'` skips like the existing PDF specs): CLI A4 with both flags, CLI Letter with both flags plus API parity, and an API hostile-title/plain-HTML test asserting the literal escaped title once per page, page numbers, A4 box, no URL/date/footer default. Added `expectPageNumberFooter` helper.

## Commands and results

Targeted Red run (Windows host, Node v26.15.1):

```text
npx vitest run test/pdf-header-s18.test.ts \
  test/pdf-header-cli-s18.test.ts test/pdf-header-docs-s18.test.ts \
  test/pdf.test.ts test/cli-pdf.test.ts test/pdf-format-s17.test.ts \
  test/pdf-format-cli-s17.test.ts test/pdf-format-docs-s17.test.ts \
  test/cli-plan.test.ts test/cli-plan-options.test.ts \
  test/capabilities.test.ts test/agent-interface-docs.test.ts \
  --reporter=json --outputFile=.tmp/s18-red.json
```

Result: 12 files, 204 tests: **18 failed**, 186 passed, 0 skipped. All 17 new S18 failures are in the new S18 tests plus the updated existing help pin in `test/cli-pdf.test.ts`; 4 new S18 tests are the default/guard pins and pass on Red.

| File | Failed | Passed | Skipped | Total |
| --- | ---: | ---: | ---: | ---: |
| `test/pdf-header-s18.test.ts` | 9 | 1 | 0 | 10 |
| `test/pdf-header-cli-s18.test.ts` | 5 | 2 | 0 | 7 |
| `test/pdf-header-docs-s18.test.ts` | 3 | 1 | 0 | 4 |
| `test/cli-pdf.test.ts` | 1 | 24 | 0 | 25 |
| `test/pdf.test.ts` | 0 | 16 | 0 | 16 |
| `test/pdf-format-s17.test.ts` | 0 | 7 | 0 | 7 |
| `test/pdf-format-cli-s17.test.ts` | 0 | 7 | 0 | 7 |
| `test/pdf-format-docs-s17.test.ts` | 0 | 4 | 0 | 4 |
| `test/cli-plan.test.ts` | 0 | 39 | 0 | 39 |
| `test/cli-plan-options.test.ts` | 0 | 75 | 0 | 75 |
| `test/capabilities.test.ts` | 0 | 7 | 0 | 7 |
| `test/agent-interface-docs.test.ts` | 0 | 3 | 0 | 3 |

Targeted PDF e2e Red run (Chromium project, local Playwright browsers):

```text
npx playwright test test/e2e/pdf.spec.ts --project=chromium -g "header" --reporter=list
```

Result: 3 failed (all three new S18 e2e tests; existing PDF tests are not in this grep). The two CLI tests exit at `writePdf` with `tolkira: Unknown option '--pdf-header'` (expected exit 0). The API hostile-title test renders the two-page PDF (`InhaltSeiteeinsSeitezwei`) but the header/footer templates are ignored, so `expectPageNumberFooter` fails on `1/2` (expected page numbers and escaped title; actual no header/footer text).

Also run and green on this Red tree: `npm run typecheck`, `npx oxlint --type-aware --max-warnings=0` on all changed test files, `npx oxfmt --check` on all changed test files. No browser was launched by the vitest run.

## Failing tests (expected vs actual)

Expected: CLI accepts `--pdf-header` and `--pdf-page-numbers` (booleans requiring `--pdf`), rejects value forms/capabilities combos with exit 2 before reads/writes, keeps plan properties absent by default, forwards `header`/`pageNumbers`/resolved `title` to `renderPdf` and composes with format/timeout/report/email/JSON/manifest/CI/index/static/locale while keeping default report/summary bytes and capabilities unchanged; API `PdfOptions` adds `header?: boolean`, `pageNumbers?: boolean` and `title?: string`, validates types before launch, defaults `title` to `Tolkira report`, ignores `title` without `header`, sets `displayHeaderFooter: true` with centered 8px escaped/capped/sanitized header and pageNumber/totalPages footer templates, leaves disabled templates empty, keeps exact default A4/header-free options/bytes when off; help/PDF/AGENT-INTERFACE document the options, templates, validation, limits and language-neutral behavior and remove stale B-021/B-022/unsupported wording; Chromium e2e verifies both flags, A4/Letter, API parity, page numbers, inert hostile title and no URL/date.

Actual: `--pdf-header` and `--pdf-page-numbers` are unknown CLI options (parse error before all validation); `PdfOptions` has no `header`/`pageNumbers`/`title` declarations, `renderPdf` ignores those properties, always prints the existing A4/Letter object with `displayHeaderFooter: false`, never rejects invalid types and never creates templates; help/PDF/AGENT-INTERFACE lack the new option/template/API copy and retain stale B-021/B-022/unsupported wording; e2e CLI exits 2 with `Unknown option '--pdf-header'` and the API PDF has no header/footer text.

### API — `test/pdf-header-s18.test.ts` (9 failed, 1 passed)

| # | Test | Expected | Actual |
| --- | --- | --- | --- |
| 1 | declares `header?`, `pageNumbers?`, `title?` | interface fields present | interface block lacks all three fields (`expected '...' to match /header\?:.../`) |
| 2 | sets header/footer templates when enabled | `displayHeaderFooter: true` + escaped centered 8px header + pageNumber/totalPages footer; margins/inset unchanged | `displayHeaderFooter: false`, no templates; `toMatchObject` fails on `displayHeaderFooter` |
| 3 | default title/ignored title | header text `Tolkira report`; page-only header empty | header template undefined -> `''`; displayHeaderFooter false |
| 4 | independent enablement | header-only/page-only/both set true with the other template empty | displayHeaderFooter stays false; no templates |
| 5 | default unchanged when off | exact default A4/Letter objects without template keys; bytes view unchanged | **PASS** (guard; 1 of 10) |
| 6 | Letter + timeout + margins | Letter print state, `displayHeaderFooter: true`, populated templates, timeout 120,000 | `displayHeaderFooter: false`, no templates; `toMatchObject` fails |
| 7 | hostile title escaping/sanitization | sanitized escaped text, no controls/bidi/raw markup | header template undefined -> sanitized text `''` |
| 8 | 200 code-point cap | `a{199,200}…`, no TAIL, no split surrogate, entities intact | header template undefined -> `''` does not match cap regex |
| 9 | invalid type validation before launch | Error naming option + type; no launch/newPage/pdf | invalid `header: null` returns PDF bytes (launch runs); no validation |
| 10 | package-root parity | root `renderPdf` renders templates and rejects invalid types | `displayHeaderFooter` false; invalid `header: 'yes'` does not reject |

### CLI — `test/pdf-header-cli-s18.test.ts` (5 failed, 2 passed)

| # | Test | Expected | Actual |
| --- | --- | --- | --- |
| 1 | plan mapping + absent default | plan with `pdfHeader`/`pdfPageNumbers` true/false per flag, absent by default | `expected a plan, got ... Unknown option '--pdf-header'` |
| 2 | requires `--pdf` before reads/writes | plan/CLI failure matching `--pdf-header ... requires ... --pdf`; no files/broken input read | `Unknown option '--pdf-header'` (does not match requires copy) |
| 3 | value forms, capabilities, help/version | boolean argument error (not Unknown), capabilities-alone error, help/version exit 0 | `--pdf-header=false` fails with `Unknown option '--pdf-header'` (and `not.toMatch(/Unknown option/)` fails) |
| 4 | forwards options + format/timeout composition | CLI exit 0; documented `renderPdf` option objects and bytes | CLI exits 2: `Unknown option '--pdf-header'` |
| 5 | composition with report/email/JSON/manifest/static/locale/CI/index | exit 0; report/JSON bytes equal defaults; manifest artifacts ordered; options forwarded; index/CI/static outputs written | CLI exits 2: `Unknown option '--pdf-header'` |
| 6 | default PDF/report/summary guards | no new PDF options; report/summary SHA pins match | **PASS** (guard) |
| 7 | no PDF catalog key | en/de catalogs have no `/pdf/` or pageNumber/totalPages keys | **PASS** (guard) |

### Docs/help — `test/pdf-header-docs-s18.test.ts` (3 failed, 1 passed) and `test/cli-pdf.test.ts` (1 failed, 24 passed)

| # | Test | Expected | Actual |
| --- | --- | --- | --- |
| 1 | `--help` lines for both flags | lines with `--pdf` requirement, title/page-number copy, default/off/opt-in | `help line for --pdf-header: expected undefined to be defined` |
| 2 | PDF.md option/template/API/limits | flags, templates, `Tolkira report`, escaping/cap/sanitize, language-neutral, API options, stale B-021/B-022 removed | missing `--pdf-header` |
| 3 | AGENT-INTERFACE.md option/API/limits | flags, templates, `Tolkira report`, escaping/cap/sanitize, language-neutral, API options, stale unsupported/B-021 wording removed | missing `--pdf-header` |
| 4 | capabilities unchanged | 1,463 B hash `846c2768...` and no header/page-number token | **PASS** (guard) |
| 5 | existing `cli-pdf.test.ts` help pin | help `--pdf-header` and `--pdf-page-numbers` lines | `help line for --pdf-header: expected undefined to be defined` |

### E2E — `test/e2e/pdf.spec.ts` (3 new failed; existing Chromium PDF tests not in grep)

| # | Test | Expected | Actual |
| --- | --- | --- | --- |
| 1 | CLI A4 with `--pdf-header --pdf-page-numbers` | exit 0, A4 PDF with header title and page numbers | `writePdf` exits 2: `tolkira: Unknown option '--pdf-header'` |
| 2 | CLI Letter with both flags + API parity | exit 0, Letter PDF with page numbers/header, equal API page count | `writePdf` exits 2: `tolkira: Unknown option '--pdf-header'` |
| 3 | API hostile title inert | literal escaped title once per page, page numbers, A4 box, no URL/date | PDF has 2 pages with body text only; header/footer absent (`1/2` missing) |

## Implementer touchpoints and ambiguities

- Touchpoints: `src/pdf.ts` (`PdfOptions.header?: boolean`, `pageNumbers?: boolean`, `title?: string`; validate all types before `loadChromium`/launch — non-boolean `header`/`pageNumbers` error naming the field and boolean/true-false; non-string `title` error naming `title` and string even when `header` is false; sanitize title with the shared single-line sanitizer (strip ANSI/C0/C1/bidi, collapse newlines/whitespace, trim), cap at 200 code points with `…` without splitting surrogate pairs, HTML-escape `&<>"'` via `escapeHtml`, wrap in a centered inline `font-size: 8px` span; empty `<span></span>`/empty header when header off; centered inline 8px footer ` / ` with `<span class="pageNumber"></span>` and `<span class="totalPages"></span>`, empty when pageNumbers off; set `displayHeaderFooter: true` whenever either is enabled with `headerTemplate`/`footerTemplate`; when neither enabled keep the exact existing print object with `displayHeaderFooter: false` and no template/margin keys; default title `Tolkira report`; ignore valid title without header; preserve format/timeout/offline routing/browser-close behavior; no catalog key), `src/cli/args.ts` (boolean `pdf-header`/`pdf-page-numbers`; `=value` forms reject via parseArgs with exit 2), `src/cli/plan.ts` (`CliPlan.pdfHeader?`, `CliPlan.pdfPageNumbers?` absent unless set, both require `--pdf` with messages naming the flag and `requires --pdf` before reads/writes, empty `--pdf` path still errors), `src/cli/execute.ts` (`writePdf` builds options only when needed: no flags stays `undefined`/`{}`; `--pdf-header` passes `{ header: true, title: plan.title ?? 'Tolkira report' }`; `--pdf-page-numbers` passes `{ pageNumbers: true }`; both/format/timeout merge; keep write order, stdout/confirmation suppression, email/index/manifest artifacts unchanged and no new manifest fields), `src/cli.ts` (help lines for both flags with default/off copy and `--pdf` requirement; USAGE bytes change), `docs/PDF.md`, `docs/AGENT-INTERFACE.md` (and DAR should also update stale header/page-number wording in `README.md`, `docs/LIMITATIONS.md`, `docs/PRODUCT.md`, `docs/BACKLOG.md`, `docs/ARCHITECTURE.md`, `DESIGN.md` if touched by docs review; tests pin PDF/AGENT-INTERFACE/help per contract).
- Plan property names: no spec/design literal names the plan properties; tests expect `pdfHeader` and `pdfPageNumbers` on `CliPlan` (consistent with `pdfFormat`/`pdfTimeout`). If the implementer chooses other names, update the Red helpers and contract wording, not the behavior.
- Exact CLI option shapes are pinned: header enabled forwards the resolved report title (`--title` or `Tolkira report`); page-numbers-only passes no `title` (title is ignored without header); no flags/title-without-header pass no new keys. Tests accept `undefined` or an empty `{}` for the default call.
- Disabled template: design says header is empty `<span></span>`; tests accept `''` or a single empty `<span></span>` (any attributes) and reject pageNumber/totalPages/title/URL/date text.
- Truncation: tests mirror S16 snippet semantics and accept 199 or 200 code points plus `…` (200-201 including the ellipsis); exact 200 code points stay untruncated without an ellipsis. Escaping must happen without splitting entities (`<` x 250 -> complete `&lt;` x 199/200 + `…`).
- Design wording “no color URL/date” is ambiguous; tests pin no URL/date/path strings, no `about:blank`/`file://`/`https?://`/date pattern and no `class="url"|"date"|"title"`, centered + 8px inline style, but do not forbid a `color:` declaration in the template style.
- Invalid `title` type rejects regardless of `header` false per the spec's option-validation scenario; valid `title` without `header` is ignored and leaves templates/options unchanged.
- Docs tests require literal `pageNumber`, `totalPages`, `Tolkira report`, `displayHeaderFooter ... true` and `language-neutral`/`language neutral`/`locale-independent` wording in `docs/PDF.md`, and `pageNumber`, `totalPages`, `Tolkira report` and `language-neutral` wording in the `docs/AGENT-INTERFACE.md` flag context; `PdfOptions` contexts must mention boolean/string, ignored without header and invalid rejection. Stale `page identity is B-021`, `page numbers are B-022` and `no custom paper, page numbers, custom header/footer` phrases must be removed.
- Existing deliberate pins likely need updating by the implementer: `test/cli-equivalence.test.ts` help/bare usage bytes (currently 3,239 B / `e9ed3973…`, changes with the new help lines), `test/report-surfaces.test.ts` built `dist/index.d.ts` hash (changes with new `PdfOptions` fields after build), `test/fixtures/build/parity.json` baseline note/declaration hashes/bundle ceilings and `scripts/update-build-parity.mjs` if ceilings change; regenerate with `npm run parity:update` only after deliberate review.
- Budget: current measured S17 bundles are `dist/cli.js` 489,813 B against 490,500 B (687 B headroom) and `dist/index.js` 416,979 B against 417,500 B (521 B headroom); compat 18,696/18,715 B and 300/306 B; client cap 17,000 B. S18 adds CLI/plan/execute/pdf option, validation, template and help code and will likely exceed one or both ceilings (especially CLI with only 687 B). Measure the build, reuse/compact where possible, and if still over, raise the ceiling(s) with a recorded measured budget decision under the existing autonomy/parity fixture update; S20 re-baselines final 0.9.0 sizes.
- Host evidence: implementer must record PDF/print host rows 1–5 or a written approved exception; the new e2e smoke tests are Chromium-only and skip on Firefox/WebKit by the existing `browserName` guard (unit engine-mock pins cover templates/validation without launching a browser). The `pdfOptions` casts in `test/pdf-header-s18.test.ts` and `test/e2e/pdf.spec.ts` keep the Red tree typechecking until `PdfOptions.header`/`pageNumbers`/`title` land; remove them if lint flags after the interface change.
- Mock note: CLI tests that combine `--capabilities` while mocking `../src/pdf.js` must expose `DEFAULT_TIMEOUT_MS: 300_000` (S17 defect); the new S18 CLI mock includes it.

## Implementer test-defect correction (e2e hostile title)

The Red e2e test `keeps a hostile API header title inert with page numbers and no URL or date` normalizes the extracted PDF text with `info.text.replaceAll(/\s+/g, '')` and then compared it to `'Nightly<Checkout></span><img src=x onerror=alert(1)>'`, which still contains spaces. A whitespace-stripped string can never contain that literal; the test failed at that assertion after the header rendered correctly (received normalized text contained the title once per page plus `1/2`/`2/2`). The expected string is now normalized the same way (`Nightly<Checkout></span><imgsrc=xonerror=alert(1)>`) with a comment; the containment, once-per-page count, A4 box, page-number, no-URL and no-date assertions are unchanged. No production behavior or other assertion was weakened; recorded in `s18-evidence.md`.
