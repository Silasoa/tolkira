# Design

## Context

B-022 in `docs/BACKLOG.md` keeps custom PDF footer text open after 0.9.0/S18
shipped fixed language-neutral page numbers. The 0.10.0 release is dated
2026-12-31; the maintainer approved all six 0.11.0 "PDF delivery controls" specs
on 2027-01-01 (card `spec-approval-011`, "Alle 6 Specs freigeben (Empfohlen)").
This change adds opt-in literal footer text to the existing optional Chromium
PDF export; browser headers/footers stay off because Chromium's browser footer
can print a local `file://` path or page URL. The sibling `pdf-paper-size`
change (B-030) has landed first with opt-in `--pdf-paper`/`PdfOptions.paper`;
this change preserves its options, validation/conflict behavior, narrow-paper
facts and pins.

Existing contract evidence (0.10.0 authoring values are historical/indicative
only; the implementation-start measurements after landed `pdf-paper-size` are
authoritative and recorded in `baseline-evidence.md`):

- `src/pdf.ts`: `PdfOptions` has `timeoutMs?`, `format?: 'a4' | 'letter'`,
  `paper?: { widthMm: number; heightMm: number }`, `header?: boolean`,
  `pageNumbers?: boolean` and `title?: string`. `renderPdf` validates each
  option before `loadChromium()` (including `format` with `paper` conflict and
  paper 30–5000 mm/two-decimal bounds) and prints with `{ format: 'A4' |
  'Letter', printBackground: true, preferCSSPageSize: true,
  displayHeaderFooter: false }`, or for custom paper `{ width: '<w>mm',
  height: '<h>mm', printBackground: true, preferCSSPageSize: true,
  displayHeaderFooter: false }` with no `format` key; it adds
  `displayHeaderFooter: true` plus `headerTemplate`/`footerTemplate` only when
  `header || pageNumbers` (and after this change when footer text is non-empty).
- `templateSpan(content)` wraps content in
  `<span style="width:100%;text-align:center;font-size:8px">…</span>`.
  `headerText(title)` sanitizes via `sanitizeSingleLineText` (`src/text.ts`),
  collapses whitespace with `/\s+/g -> ' '`, truncates with
  `truncateCodePoints(safe, 200)`, appends `…` when `capped !== safe`, escapes
  via `escapeHtml` (`src/render/escape.ts`: `& < > " '`), and breaks literal
  ` onerror=` with `<span></span>`. The S18 header cap behavior is therefore:
  exactly 200 code points unchanged; longer text keeps the first 200 code
  points plus `…` (201 rendered code points, surrogate-safe); S18 tests accept
  199 or 200 prefix code points.
- The page-number footer is exactly `templateSpan('<span
  class="pageNumber"></span> / <span class="totalPages"></span>')`, centered
  8px, language-neutral, with no catalog key and no URL/date/path.
- CLI plumbing: `src/cli/args.ts` declares boolean `pdf-header`,
  `pdf-page-numbers` and string `pdf-paper` with `parsePdfPaper`;
  `src/cli/options.ts` (`planOptions`) checks `--pdf-paper requires --pdf`, the
  `--pdf-paper`/`--pdf-format` conflict, and `parsed.values['pdf-header'] &&
  pdf === undefined` (same for `--pdf-page-numbers`); `src/cli/plan.ts` copies
  `pdfPaper`/chrome options to own `CliPlan` properties only when set;
  `src/cli/execute.ts` (`writePdf`) passes `undefined`/no extra keys when no
  PDF option is enabled (guard includes `paper === undefined`), otherwise
  merges `{ timeoutMs, format, paper, header, title, pageNumbers }`; `src/cli.ts`
  owns the `USAGE` help text with `--pdf-paper` immediately after
  `--pdf-format`; `src/cli/capabilities.ts` is unchanged and `--capabilities`
  stays schema-1 byte-identical, with modifiers such as
  `--email-meta`/`--redact-paths`/`--pdf-paper` not enumerated.
- Current docs/limitations (to update; landed paper wording is already present):
  `docs/PDF.md` "Limits" says custom footer text is not exposed and remains
  open under B-022, while custom paper is resolved via `--pdf-paper`/`paper`;
  `docs/LIMITATIONS.md` Print and PDF row says custom footer text remains
  absent and carries the landed paper contract; `llms.txt` line ~125 says
  "Chromium-only, has no CLI filter or custom footer text, narrow custom
  paper"; `docs/adr/0007-optional-pdf-engine.md` lines ~84-90 list custom paper
  as resolved (B-030) and custom footer text under B-022;
  `docs/AGENT-INTERFACE.md` PDF option table row ~1174 and PDF/API bullets
  include `--pdf-paper`/`paper` but omit footer; `docs/README.md` line 17
  includes `--pdf-paper` but omits footer; `docs/CI.md` lines ~549-554 include
  paper but omit footer; `README.md`, `docs/AGENT-SNIPPET.md`,
  `docs/PRODUCT.md`, `docs/COMPATIBILITY.md`, `DESIGN.md` and `docs/BACKLOG.md`
  carry matching custom-footer-absent wording plus resolved custom-paper
  wording. `docs/DROP-IN-VALIDATION.md` has S17/S18 PDF host-row precedent,
  protocol and a landed `pdf-paper-size` host row.

Data flow for this change (input → report HTML → PDF):

1. Input parsing, normalisation and report HTML generation are untouched. The
   footer option never enters the report HTML, JSON summary, CI text, email,
   history, manifest or index.
2. CLI argv → `parseCliArgs` (`pdf-paper`/`pdf-footer` strings; `parsePdfPaper`
   validates paper) → `planOptions` (`--pdf-paper` requirements/conflict
   preserved; presence of `--pdf-footer` requires `--pdf`, value copied to
   `CliOptions.pdfFooter`) → `planCli` (path/metadata/input checks; own
   `CliPlan.pdfFooter` only when the flag is present) → `executePlan` →
   `writePdf` → `renderPdf(html, { …, paper, footer })`. The API path calls
   `renderPdf(html, { footer })` directly (or with landed paper options).
3. `renderPdf` sanitizes/caps/escapes the footer text and builds Chromium's
   `footerTemplate`; Chromium writes PDF bytes. The existing write order
   (`report → PDF → email → history → --ci-out → index → manifest → stdout`)
   and atomic PDF write are unchanged. Landed custom paper mapping, validation,
   conflict and orientation behavior are preserved.
4. No network, filesystem or telemetry read is added; footer text is in-memory
   data passed to Chromium's print template.

Relevant ADRs: ADR 0001 (own shell/adapters, do not fork old templates), ADR
0002 (single package, ESM, Node >= 22), ADR 0005 (server-rendered shell, no
extra client script), ADR 0006 (single self-contained file, inline assets
only), ADR 0007 (optional Playwright Chromium PDF engine, no browser chrome,
browser footer path-leak reason). No dependency is added: existing shared
`sanitizeSingleLineText`, `truncateCodePoints` and `escapeHtml` cover the
feature, so no alternatives analysis for a package is needed.

### Coordination, sibling order and rebase rule

Canonical decisions for all six 0.11.0 PDF-delivery siblings: implementation
and archive order is `pdf-paper-size` -> `pdf-footer-text` ->
`pdf-size-warning` -> `pdf-os-sandbox` -> `tagged-pdf` -> `email-default-wrap`;
never run them concurrently, and all pin-changing changes are sequential.
Shared files have a single writer at a time: `src/pdf.ts`, `src/cli.ts`,
`src/cli/args.ts`, `src/cli/options.ts`, `src/cli/plan.ts`,
`src/cli/execute.ts`, `test/e2e/helpers.ts`,
`test/cli/cli-equivalence.test.ts`, parity fixture/build-parity/display-uri/
report-surfaces pins, `docs/PDF.md`, `docs/AGENT-INTERFACE.md`,
`docs/LIMITATIONS.md`, `docs/BACKLOG.md`, `docs/DROP-IN-VALIDATION.md` and
help/docs surfaces. Each later change SHALL rebase its MODIFIED requirement
blocks, docs/help text and parity pins on already-landed sibling changes before
implementation and before archive, preserving every landed sibling option and
status, and never archiving a delta that drops a landed sibling option (for
example `PdfOptions.paper`/`--pdf-paper`, landed in `pdf-paper-size`). This
change has completed its pre-implementation rebase on landed `pdf-paper-size`
(recorded in `pir-dxr-evidence.md`; see D5); its MODIFIED requirements include
the landed paper options, validation/conflict scenarios, orientation and 30 mm
narrow-paper facts additively. Repeat the rebase check before archive.

Canonical current-doc surfaces touched by this change: `README.md`,
`llms.txt`, `docs/README.md`, `docs/AGENT-SNIPPET.md`, `docs/PDF.md`,
`docs/AGENT-INTERFACE.md` (including its `renderPdf` option table),
`docs/LIMITATIONS.md`, `docs/PRODUCT.md`, `docs/ARCHITECTURE.md`, `DESIGN.md`,
`docs/BACKLOG.md`, `docs/DROP-IN-VALIDATION.md`, `docs/I18N.md` (if copy
relevant), `docs/adr/0007-optional-pdf-engine.md`, `GLOSSARY.md`, plus the
touched current docs `docs/CI.md`, `docs/COMPATIBILITY.md`, `SECURITY.md` and
the `docs/CHANGELOG.md` `[Unreleased]` entry only. Historical
`docs/CHANGELOG.md` sections and `docs/research/**` are excluded from
stale-wording assertions. Preserve the landed `--pdf-paper`/`PdfOptions.paper`
wording, validation/conflict facts and 30 mm narrow-paper statements in those
surfaces while adding `--pdf-footer`/`PdfOptions.footer`.

## Goals / Non-Goals

**Goals:**

- Add `--pdf-footer <text>` and `PdfOptions.footer?: string` as opt-in,
  PDF-only, literal footer text, off by default, with defaults, existing
  header/page-number outputs and all non-PDF outputs byte-identical when off
  or sanitized-empty.
- Mirror the header title sanitization/cap/escape rules exactly (not the
  header boolean's empty-enablement behavior); keep the footer template inert
  and free of URL/date/path/title leaks.
- Compose with `--pdf-page-numbers`/`pageNumbers` (and header): template puts
  footer text left (wrapping in its available width) and unbroken page numbers
  right, page-number-only footer unchanged; very long/wide text or narrow
  custom paper from landed `pdf-paper-size` may wrap or clip inside the fixed
  footer area (accepted limit).
- Preserve landed sibling `--pdf-paper`/`PdfOptions.paper` validation (30–5000
  mm, up to two decimals), `--pdf-format`/`format` mutual exclusion, orientation
  follows dimensions, narrow 30 mm/6 mm content-box facts, Chromium mapping,
  defaults and pins unchanged.
- Keep `--capabilities` schema-1 byte-identical and update help/docs and
  intentional pins only where measured.

**Non-Goals:**

- No placeholder/template/format expansion (`${...}`, `{page}`, `%p`), no
  custom page-number format/separator, no date/URL/title auto-fill.
- No browser print headers/footers (browser chrome stays user-controlled and
  off for Tolkira PDF), no footer in HTML report, email, CI, JSON summary,
  history, manifest or index.
- No changes to landed custom paper (`--pdf-paper`/`PdfOptions.paper`
  validation, conflict, dimensions or mapping) and no named landscape option
  (landscape remains unscheduled); no tagged PDF, size cap, Chromium sandbox
  change, new catalog key/locale, capabilities schema bump, compat-shim option
  or new runtime/dev dependency.
- No version bump or release action in this change; tracking issue #49 is
  opened, tasks 1–4 are complete (`c212831`, `0b23efb`, `435d90c`), and the
  rebase on landed `pdf-paper-size` was completed before implementation.

## Decisions

### D1 - CLI and API contract, validation and empty semantics

- **CLI flag:** add `'pdf-footer': { type: 'string' }` in
  `src/cli/args.ts` (no `multiple`; a repeated flag is last-wins per Node
  `parseArgs` string behavior, like `--title`). Do not extend
  `normalizeDashValues`: values starting with `-` use the equals form
  `--pdf-footer=-Draft` (Node `parseArgs` already says so for `--pdf-footer`
  followed by `--out`/`-x`). Missing value (`--pdf-footer` at end), ambiguous
  next-option form and bare `--help --pdf-footer`/`--version --pdf-footer` hit
  `parseArgs` first and exit 2 naming `--pdf-footer` before help/version
  precedence or any read/write. Only value-bearing forms (`--help --pdf-footer
  x`/`=x`/`=`, `--version --pdf-footer x`/`=x`/`=`) reach help/version
  precedence. Landed `--pdf-paper` parsing and its parse-time/value-error
  handling stay untouched.
- **`planOptions` validation:** next to the header/page-number and landed
  paper checks in `src/cli/options.ts`, add:
  `if (parsed.values['pdf-footer'] !== undefined && pdf === undefined) return
  fail('--pdf-footer requires --pdf');`. Presence is checked with
  `!== undefined` so `--pdf-footer=` also requires `--pdf`. This runs after
  `--pdf ''` empty-path validation and before path collision checks, path
  planning, input reads or any write. `--pdf-footer` is a modifier: it does
  not satisfy the at-least-one-output rule (requiring `--pdf` already names an
  output); for value-bearing forms, `--help`/`--version` precedence and the
  `--capabilities` "no other option" check stay earlier. `--capabilities
  --pdf-footer x` and `--capabilities --pdf-footer=` therefore exit 2 with the
  existing `--capabilities takes no input and no other option; run tolkira
  --capabilities alone` message; bare `--capabilities --pdf-footer` fails
  `parseArgs` exit 2 naming `--pdf-footer`. Landed `--pdf-paper requires --pdf`,
  its conflict with `--pdf-format` and its value parsing keep their current
  order/behavior.
- **Empty/whitespace text and header contrast:** a CLI string value is valid;
  `''`, `--pdf-footer=`, whitespace-only, control-only and bidi-only values
  sanitize to empty and mean footer off. This shares the header sanitizer/cap/
  escape rules but NOT the header boolean's empty-enablement behavior:
  `--pdf-header --title ''` still sets `displayHeaderFooter: true` with an
  empty header template, while sanitized-empty footer text is footer off and
  leaves default print options (and fake-engine bytes) unchanged when no other
  chrome option is on. With `--pdf` empty footer exits 0; without `--pdf` it
  still exits 2 (`--pdf-footer requires --pdf`). This is chosen over rejecting
  empty text because the API type contract is `footer?: string` (any string is
  type-valid), CLI/API must stay equivalent, and the sanitizer already defines
  the header's empty text behavior. The maintainer approved empty-as-off
  semantics on 2027-01-01 (card `spec-approval-011`); the rejected alternative
  is a strict CLI/API empty-value error (`--pdf-footer requires non-empty text`
  / API throw), not adopted.
- **Plan and execute:** add `pdfFooter?: string` to `CliOptions` and
  `CliPlan`; assign only when `!== undefined` so `Object.hasOwn(plan,
  'pdfFooter')` is true for present text including `''` and false when the
  flag is absent. Extend `writePdf` in `src/cli/execute.ts` with a `footer`
  parameter. Its undefined-options guard currently checks `timeoutMs ===
  undefined`, `format === undefined`, `paper === undefined`, `!header` and
  `!pageNumbers` (landed paper added `paper !== undefined` to the guard): make
  it also test `footer !== undefined` (equivalent to adding `footer ===
  undefined` to the "use default/undefined options" condition) so a present
  footer (including `''`) builds the options object, and spread `...(footer ===
  undefined ? {} : { footer })`. Never use a truthy check for `footer`:
  `--pdf-footer ''` must forward `{ footer: '' }` and let `renderPdf` treat
  sanitized-empty as off. Keep the existing `paper` forwarding
  (`...(paper === undefined ? {} : { paper })`) and `header ? { header: true,
  title: title ?? 'Tolkira report' }` rule; footer text never uses `--title`
  and does not leak `--title` when header is off. All other CLI behavior, write
  order, confirmations, stdout suppression, manifest fields and artifact lists
  stay unchanged.
- **API:** add `footer?: string` to `PdfOptions` in `src/pdf.ts` with a short
  JSDoc comment (literal footer text; off by default). Validate before
  `loadChromium()`, alongside the existing checks including landed `paper`
  validation/conflict:
  `if (footer !== undefined && typeof footer !== 'string') throw new
  Error('Invalid footer: use a string.');` (mirrors `title`). Validate even
  when `header`/`pageNumbers` are absent/false, like `title`. A valid empty
  string is accepted and behaves as off. Keep `paper`/`format` validation,
  conflict and defaults exactly as landed.
- **Help line:** add one `src/cli.ts` usage line next to the other PDF lines,
  after the landed `--pdf-page-numbers` line (do not insert between
  `--pdf-format` and `--pdf-paper`, preserving the paper line immediately after
  `--pdf-format` and S17 first-line guards):
  `      --pdf-footer <text> Print custom literal footer text in the PDF; off by default, needs --pdf`
  (tests match `--pdf-footer`, `footer`/`text`, default/off and `--pdf`, not
  exact column spacing). Tests cover value-bearing `--help --pdf-footer x`/`=`
  and `--version --pdf-footer x`/`=` precedence, and assert bare
  `--help --pdf-footer`/`--version --pdf-footer` exit 2 naming `--pdf-footer`
  through `parseArgs`. `--capabilities` and `src/cli/capabilities.ts` are
  untouched; docs/AGENT-INTERFACE modifiers prose and `--help` own the flag.

### D2 - Sanitization, cap, escaping and literal-only hardening

- **One shared internal helper:** extract the existing `headerText` body into
  an internal helper (for example `bannerText(value: string): string`) used by
  both header and footer, so the rules cannot drift. It returns:
  1. `const safe = sanitizeSingleLineText(value).replaceAll(/\s+/g, ' ');` -
     strips ANSI/OSC (including C1), C0/C1 controls including CR and bidi
     marks, turns remaining Cc/Zl/Zp (tabs, LF, CRLF, U+2028/U+2029) into
     spaces, trims edges, then collapses repeated whitespace to single spaces.
  2. `const capped = truncateCodePoints(safe, 200);` - 200 code points stays
     unchanged; longer text becomes the first 200 code points (surrogate
     pairs counted as one code point and never split; no U+FFFD/lone
     surrogate); append `…` when `capped !== safe`, matching the current
     header behavior (first 200 code points plus ellipsis = 201 rendered code
     points when truncated). Existing header outputs stay identical.
  3. `escapeHtml(...)` - escapes `&`, `<`, `>`, `"`, `'`; then break literal
     ` onerror=` with the existing `/(\s)(onerror)(\s*=)/gi` ->
     `$1<span></span>$2$3` defense in depth so the raw template never carries
     ` onerror=`. Escaping is the primary barrier; no custom escaping engine
     or HTML sanitizer is introduced.
- **Non-ASCII/Unicode:** text is preserved as literal UTF-8 in the template
  without normalization or transliteration; the cap counts code points. The
  same literal text renders in English, German and any locale; no catalog key
  is added and `src/i18n/*` is untouched.
- **Empty and header difference:** a footer value whose helper result is `''`
  is treated as "no footer text" (`hasFooter = footer !== undefined &&
  escapedFooter !== ''`). It contributes no template text, no separator and no
  placeholder; composition falls through as if footer were absent. The
  sanitizer/cap/escape rules match the header, but empty-enablement does not:
  `header: true` with `title: ''` still sets `displayHeaderFooter: true` and an
  empty centered header template; sanitized-empty footer text is footer off and
  leaves the default print options when no other chrome option is enabled.
- **Literal-only / no placeholders:** user text is inserted only as escaped
  text inside Tolkira's own template; Chromium receives no user-controlled tag,
  attribute or class. `${page}`, `{page}`, `%p` and similar are not expanded
  by Tolkira (Chromium header/footer templates do not evaluate JS or
  user-defined variables); a user-written `<span class="pageNumber"></span>`
  is escaped to `&lt;span ...&gt;` and prints as literal text, never becoming a
  Chromium placeholder. Only Tolkira emits the fixed `<span
  class="pageNumber"></span> / <span class="totalPages"></span>` markup when
  `pageNumbers` is enabled. No `class="url"`, `class="title"`, `class="date"`
  or equivalent is emitted.
- **No auto chrome:** the footer template contains only footer text and/or the
  page-number spans; it never includes the report title (even with
  `--pdf-header`/`--title`), URL, date, local path, locale label or metadata.

### D3 - Template composition and decision table

`displayHeaderFooter` stays false and the exact existing print object (A4 or
Letter `format`, or landed custom paper `width`/`height` mm without `format`,
plus `printBackground`, `preferCSSPageSize`, `displayHeaderFooter: false`, no
template/margin keys) is passed when `header`, `pageNumbers` and `hasFooter`
are all off/absent. Otherwise `displayHeaderFooter: true` with
`headerTemplate` and `footerTemplate` built as follows:

- **Header (always independent):** `templateSpan(header ? bannerText(title ??
  'Tolkira report') : '')`; unchanged from S18.
- **Footer template selection:**
  - `hasFooter && pageNumbers` (both): full-width 8px flex row inset 12 mm
    left/right, footer text left, unbroken page-number spans right:
    ```html
    <div style="width:100%;box-sizing:border-box;padding:0 12mm;display:flex;align-items:baseline;justify-content:space-between;gap:8px;font-size:8px"><span style="min-width:0;overflow-wrap:anywhere">${escapedFooter}</span><span style="flex:none;white-space:nowrap"><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>
    ```
    Template guarantee: the two template regions do not overlap and stay
    inside the 12 mm left/right print margins on A4/Letter; the left text span
    wraps inside its available width (`min-width:0`, `overflow-wrap:anywhere`)
    and the right page-number span stays one piece (`flex:none`,
    `white-space:nowrap`). This is a layout-structure guarantee, not a promise
    that arbitrary long/wide text is fully visible: Chromium renders footer
    templates at the paper width, so very long or wide text may wrap at that
    width and extend upward into page content, and on narrow custom paper from
    landed sibling `pdf-paper-size` (minimum 30 mm width) footer text may clip
    or overflow while unbroken page numbers clip/overflow rather than wrap. The
    page-number markup and order are the same fixed Chromium spans as today.
  - `hasFooter && !pageNumbers`: centered 8px footer text only:
    `templateSpan(escapedFooter)`. No `pageNumber`/`totalPages` span.
  - `!hasFooter && pageNumbers`: exact existing
    `templateSpan('<span class="pageNumber"></span> / <span
    class="totalPages"></span>')` unchanged (byte-identical template/behavior).
  - neither: `templateSpan('')`, empty template (used when `header` alone
    turns `displayHeaderFooter` on).

Decision table (`displayHeaderFooter` true in every non-default row):

| `header` | `pageNumbers` | Non-empty footer text | `headerTemplate` | `footerTemplate` |
| --- | --- | --- | --- | --- |
| off | off | absent/empty | not set | not set (`displayHeaderFooter: false`) |
| on | off | absent/empty | title span | empty span |
| off | on | absent/empty | empty span | existing centered `pageNumber` / `totalPages` |
| on | on | absent/empty | title span | existing centered `pageNumber` / `totalPages` |
| off | off | present | empty span | centered footer text |
| on | off | present | title span | centered footer text |
| off | on | present | empty span | flex row: text left, page numbers right |
| on | on | present | title span | flex row: text left, page numbers right |

- **Why flex left/right over centered text + separator:** a centered single
  line with long (up to 200 code point) text and page numbers could wrap the
  page numbers onto a later line or toward the fixed footer edge. The flex row
  structurally separates the two regions: text wraps left and page numbers
  stay anchored and unbroken right; it does not guarantee that arbitrarily
  long/wide text or narrow-paper footers remain fully within the fixed footer
  area. The footer-only centered span matches the existing header style;
  page-number-only stays exactly as shipped.
- **Wrapping/content limits and narrow paper:** Chromium renders header/footer
  templates in a separate document with inline styles only (not report
  CSS/CSP) at the paper width; the combined footer row is inset 12 mm left/right
  so text/page numbers align with the report margins on A4/Letter. 200 code
  points of wide text can wrap onto multiple lines and extend upward into page
  content depending on engine/font. Landed sibling `pdf-paper-size` allows a
  minimum 30 mm width (6 mm content box after 12 mm margins for report content
  and the inset combined row); footer text may wrap upward into content and
  footer text/page numbers may clip or overflow, with unbroken page numbers
  clipping/overflowing rather than wrapping. This is an accepted cosmetic
  limit; docs recommend short footer text and UXR/evidence checks realistic
  long text on A4/Letter and a narrow custom paper such as `30x150` mm. Default
  print options/fake-engine byte invariants are unaffected, and landed custom
  paper behavior remains unchanged.
- **Offline/security:** template generation is pure string building; no
  network or file read is performed, and Tolkira adds no URL, date, path or
  report title of its own while caller-supplied text stays literal (including
  any path/URL/date/secret in it) and is not path-redacted. HTML-escape plus
  the fixed spans keep injected markup/attributes/classes inert.

### D4 - Byte, declaration, parity and documentation impact

Default/off invariants measured against the pre-change baseline at
implementation start (recorded in `baseline-evidence.md`; 0.10.0 release values
are historical/indicative only and the post-`pdf-paper-size` tree at `64cd87d`
is authoritative):

- Without `--pdf-footer`/`footer`, or with sanitized-empty text and no other
  chrome option, `renderPdf` passes the exact measured default print options
  and the deterministic fake-engine bytes stay identical (unit tests compare
  options and fake-engine bytes; Chromium PDF bytes are not byte-deterministic
  across runs, so Chromium e2e compares extracted text, page count, MediaBox,
  insets and shape, not raw PDF hashes). This holds for default A4/Letter and
  for landed custom `paper` options (`width`/`height` mm without `format`).
  CLI forwards the same `renderPdf` options and writes the same bytes; existing
  S17/S18 format/header/page-number tests and goldens and the landed
  `pdf-paper-size` tests (`test/pdf/pdf-paper.test.ts`,
  `test/cli/pdf-paper-cli.test.ts`, `test/e2e/pdf-paper.spec.ts`) stay
  unchanged. `renderPdf(html, { footer: '' })` and whitespace-only footer equal
  `renderPdf(html)` options and fake-engine bytes.
- Report HTML/`report.sha256`, characterization/golden snapshots,
  `REPORT_CSS`/`CLIENT_SCRIPT` pins, JSON summary, CI, email, history, manifest,
  index, `--capabilities` bytes/SHA and `--version` stay unchanged; no catalog
  key, client/CSS/report source change, new dependency, `package.json`/
  lockfile or new source/tarball file.
- Intentional surfaces:
  - `dist/pdf.d.ts` declares `footer?: string` on exported `PdfOptions` (in
    addition to landed `paper?: { widthMm: number; heightMm: number }`; assert
    both); `dist/cli/args.d.ts` (parse result includes `'pdf-footer'`),
    `dist/cli/options.d.ts` (`CliOptions.pdfFooter`), `dist/cli/plan.d.ts`
    (`CliPlan.pdfFooter`) change relative to the post-paper baseline as
    measured; `dist/index.d.ts` re-exports `PdfOptions` by name without
    spelling its fields and stays byte-identical, as do compat `.d.ts`/`.d.cts`,
    declaration count, dist entries and tarball entries.
  - Declaration manifest hash changes; `test/fixtures/build/parity.json`,
    `test/tooling/build-parity.test.ts` and
    `test/report/display-uri-hardening-s9.test.ts` (in place, line-neutral,
    2,069 lines) are re-pinned only where the build reports changes;
    `test/tooling/report-surfaces.test.ts` only if measured. Bundle
    `preChangeBytes`/ceilings follow the existing +2% rule
    (`floor(preChangeBytes * 1.02)`) for `dist/cli.js`/`dist/index.js`,
    measured from the post-paper baseline (513,982/524,261 and 439,792/448,587
    in the current fixture; new measured sizes set the new `preChangeBytes` and
    ceilings, never manually raised); compat bundles expected unchanged and the
    landed paper declaration/help/bundle pins preserved. Run `npm run
    parity:update` through npm after `npm run build` with the
    coordinator-approved baseline label rebased on landed `pdf-paper-size`
    (candidate pattern `--baseline=pdf-footer-text over pdf-paper custom paper
    on 0.10.0 release on 0.9.0 baseline 2b57000`), keeping `0.9.0` and
    `2b57000` in the baseline string; inspect the diff before updating test
    expectations.
  - `--help` and bare usage text change (one line) and are re-pinned in
    `test/cli/cli-equivalence.test.ts` after rebasing on the landed
    `--pdf-paper` help text, keeping `--pdf-paper` immediately after
    `--pdf-format`; `test/cli/cli-pdf.test.ts`/doc tests gain footer assertions
    while keeping existing pins/guards. Existing capability pins in
    `test/cli/cli-attachment-roots.test.ts`, `test/cli/capabilities.test.ts`,
    `test/docs/pdf-format-docs-s17.test.ts`,
    `test/docs/pdf-header-docs-s18.test.ts`,
    `test/docs/agent-interface-docs.test.ts` stay equal to the measured
    baseline; `docs/AGENT-INTERFACE.md`'s capabilities JSON block stays
    byte-equal to live `capabilitiesJson()`.
  - The `cli-api` `Opt-in flag inventory`/`Keep default outputs and opt-in
    boundaries` requirement is not modified by this footer delta (landed
    `pdf-paper-size` wording and `--pdf-paper` stay in the current main spec
    and paper delta); if the coordinator updates the inventory for 0.11.0, add
    `--pdf-footer` without removing landed sibling flags (`--pdf-paper`, ...),
    and keep `--capabilities` schema-1 byte-identical/not enumerated.
- Docs to update (current-state surfaces only; preserve landed sibling PDF
  options including `--pdf-paper` wording/validation/conflict/narrow-paper
  facts, and remove stale custom-footer-absent wording):
  `docs/PDF.md` (example `--pdf-footer`, What the PDF contains, CLI contract
  bullet, API options table/paragraph next to landed `paper`,
  Security, Limits removal of B-022 open wording and wrapping/narrow-paper
  limit while keeping B-030 resolved), `docs/AGENT-INTERFACE.md` (PDF section
  examples/bullets, PDF API paragraph, PDF option table row ~line 1174,
  capabilities modifier prose adds `--pdf-footer` beside `--pdf-paper`),
  `docs/LIMITATIONS.md` (Print and PDF row, remove custom footer text absent,
  preserve landed paper contract), `docs/PRODUCT.md` (remove B-022 deferred
  wording, keep B-030 resolved), `docs/ARCHITECTURE.md`,
  `docs/COMPATIBILITY.md`, `SECURITY.md`, `docs/CI.md` (lines ~549-554),
  `README.md`, `llms.txt` (line ~125 remove "custom footer text", preserve
  landed paper wording), `docs/README.md` (line ~17 adds `--pdf-footer` beside
  `--pdf-paper`), `DESIGN.md` (add `--pdf-footer` to PDF option list),
  `docs/AGENT-SNIPPET.md` (remove custom footer text from absent list, add
  footer), `docs/adr/0007-optional-pdf-engine.md` (lines ~84-90 current
  resolution status for B-022 and sibling paper B-030 status, preserving the
  historical slice-1 decision context), `docs/CHANGELOG.md` `[Unreleased]`
  only, `docs/BACKLOG.md` (B-022 resolved with change/evidence; leave sibling
  rows including resolved B-030 alone), `docs/DROP-IN-VALIDATION.md` (new PDF
  host-row record), and `GLOSSARY.md` if it carries stale PDF wording.
  `docs/I18N.md` needs no catalog key; update only if it carries stale PDF
  footer wording. Stale-wording tests assert current docs only and do not
  inspect historical `docs/CHANGELOG.md` sections or `docs/research/**`.

### D5 - Test and evidence plan

- **Coordination before code and archive:** the pre-implementation rebase of
  this change's MODIFIED requirement blocks, help/docs lists and parity labels
  on landed `pdf-paper-size` (including `--pdf-paper`/`PdfOptions.paper`, its
  validation/conflict scenarios, orientation, 30 mm/6 mm narrow-paper facts and
  stale-claim removal) is complete and recorded in `pir-dxr-evidence.md`; repeat
  the rebase check before archive. Shared files stay single-writer during each
  slice.
- **Unit (no browser):** new `test/pdf/pdf-footer.test.ts` with the fake
  engine pattern from `test/pdf/pdf-header-s18.test.ts`: declaration check,
  sanitize/cap/Unicode/escaping/injection boundary tables, literal placeholder
  non-expansion, composition decision table/templates (flex text left,
  unbreakable page numbers right), default print options and deterministic
  fake-engine byte invariants, API type validation before launch, package-root
  parity, composition with landed `paper` values/conflict, unchanged header
  outputs and the explicit header-vs-footer empty-enablement contrast
  (`--pdf-header --title ''` still enables `displayHeaderFooter: true`;
  sanitized-empty footer is off).
- **CLI (mock `renderPdf`):** new `test/cli/pdf-footer-cli.test.ts`: flag
  validation (missing `--pdf`, missing/ambiguous value, `=value`, empty off,
  value-bearing `--help --pdf-footer x`/`=` and `--version --pdf-footer x`/`=`
  precedence, bare `--help --pdf-footer`/`--version --pdf-footer` exit 2 naming
  `--pdf-footer`, capabilities rejection), plan own-property mapping,
  forwarding, composition with outputs/locale/static/history and landed
  sibling options (`--pdf-format`, `--pdf-paper`, `--pdf-header`,
  `--pdf-page-numbers`, `--pdf-timeout`), manifest/stdout/report/email/summary/
  CI/index byte invariants, capabilities byte-identical pins and help line with
  `--pdf-paper` immediately after `--pdf-format`.
- **Docs:** new `test/docs/pdf-footer-docs.test.ts` asserting help/docs/API/
  capabilities wording across canonical current-doc surfaces (`README.md`,
  `llms.txt`, `docs/README.md`, `docs/AGENT-SNIPPET.md`, `docs/PDF.md`,
  `docs/AGENT-INTERFACE.md` including its renderPdf option table at ~line 1174,
  `docs/LIMITATIONS.md`, `docs/PRODUCT.md`, `docs/ARCHITECTURE.md`,
  `docs/COMPATIBILITY.md`, `DESIGN.md`, `docs/CI.md`, `SECURITY.md`,
  `docs/adr/0007-optional-pdf-engine.md` lines ~84-90, `docs/BACKLOG.md`,
  `docs/DROP-IN-VALIDATION.md`, `docs/I18N.md` where relevant and
  `GLOSSARY.md`), stale wording removal scoped to current docs only (exclude
  historical `docs/CHANGELOG.md` sections and `docs/research/**`), measured
  capability pins and `docs/AGENT-INTERFACE.md` JSON block equality; keep
  existing S17/S18 and landed S19/pdf-paper doc guards green and preserve the
  landed `--pdf-paper` docs assertions.
- **Browser e2e (Chromium-only cases skip other engines like existing PDF
  tests):** extend `test/e2e/helpers.ts` `writePdf` (currently 515 lines with
  landed `paper?: string`) with `footer?: string` appended only when
  `footer !== undefined` (not truthy, so `''`/whitespace reach the CLI; helper
  stays well under its 600 hard limit; keep `paper` untouched) and add a
  focused `test/e2e/pdf-footer.spec.ts` (keep under 600 soft lines) covering
  footer alone, page numbers alone unchanged, both composed, empty/whitespace
  input, hostile escaped literal footer, non-ASCII Unicode, realistic long
  footer text (page numbers still present on every page; no raw-hash or
  geometry overclaim), a landed `--pdf-paper` narrow case (for example
  `30x150`), and CLI/API parity on the real Chromium engine. Existing
  `test/e2e/pdf.spec.ts` and `test/e2e/pdf-paper.spec.ts` stay intact.
- **Host rows and reviews:** because print/PDF changes, run the PDF checks of
  `docs/DROP-IN-VALIDATION.md` rows 1–5 on the built CLI with pinned host
  inputs (default, footer alone, header+page numbers+footer, A4/Letter and a
  landed `--pdf-paper` narrow variant such as `30x150`) and record pins/results
  in BOTH `evidence.md` and a new host-row record in
  `docs/DROP-IN-VALIDATION.md` (or a written approved exception). UXR/evidence
  checks realistic long footer text on A4/Letter and the landed narrow custom
  paper (for example `30x150` mm, 6 mm content width), noting wrapping/clipping
  as an accepted limit. CMP parity comparison runs for this user-facing PDF
  feature. Pre-implementation PIR + DXR; post-implementation blind SCR, CR,
  DAR, STR plus triggered SEC (template injection/escaping/no network), UXR
  (footer readability/wrapping/clipping on A4/Letter and narrow paper) and
  CMP; record ILA and PSA as not triggered (no catalog/UI copy or prompt
  changes) and make an explicit PCA trigger decision (tiny static template, no
  hot path/streaming/memory change; run if the counter requires). A failing
  review spawns a separate fixer; all findings are fixed, filed or recorded
  with a trigger.

## Risks / Trade-offs

- **Long/wide footer wrapping/clipping and narrow paper:** the flex template
  guarantees text-left/numbers-right separation inside the 12 mm left/right
  insets on A4/Letter, not universal visibility. 200 code points can wrap over
  lines and extend upward into page content; narrow custom paper from landed
  sibling `pdf-paper-size` (30 mm width = 6 mm content after 12 mm margins) can
  clip or overflow footer text and unbroken page numbers. Keep footer text
  short; document as an accepted limit and verify realistic long text on
  A4/Letter and narrow paper in UXR/evidence using landed `--pdf-paper`. The
  text cap prevents unbounded template growth.
- **Escaping ↔ hardening:** HTML escaping is the safety boundary; the
  ` onerror=` break is defense in depth mirrored from the header. Tests assert
  both escaped text and absence of raw tags/attributes/controls. No bespoke
  HTML sanitizer is added.
- **Chromium template behavior differs across engines/fonts/OS:** only Chromium
  is a PDF engine; Chromium PDF bytes are not byte-deterministic across
  Chromium/font/OS, so default "bytes unchanged" invariants are asserted on
  print options and deterministic fake-engine bytes in unit/CLI tests, while
  e2e Chromium checks text presence, page numbers and page shape, not raw
  hashes or pixel layout. Flex layout is supported by Chromium/Blink; unit
  tests pin the template structure and e2e checks actual output.
- **Empty footer semantics and header contrast:** silent no-op on
  `''`/whitespace can hide a scripting bug (`--pdf-footer "$VAR"` with empty
  variable), but matches the API type contract and keeps CLI/API parity. It
  differs from existing `--pdf-header --title ''`, which still enables
  `displayHeaderFooter: true` with an empty header template; document this
  explicitly. The maintainer approved empty-as-off semantics on 2027-01-01
  (card `spec-approval-011`), so no strict empty-value error is added.
- **Sibling integration and shared-file contention:** siblings touch the same
  PDF/CLI/docs/parity files. Parallel writers could drop options or stale
  claims; the canonical single-writer sequence and mandatory rebase before
  implementation and archive prevent a delta from dropping landed
  `pdf-paper-size` or later sibling options. This change's pre-implementation
  rebase on landed `pdf-paper-size` is complete; preserve its declaration,
  help, bundle and baseline-label pins in tasks 4.2/4.3.
- **Capability discoverability:** `--capabilities` stays schema-1
  byte-identical, so agents discover `--pdf-footer` through `--help` and
  `docs/AGENT-INTERFACE.md`; a future additive schema can enumerate modifiers.
- **Pin churn:** declaration manifest/bundle/help pins change intentionally and
  must be re-measured at implementation start; report/asset/default/capability
  pins and landed sibling pins must stay untouched, so the task list separates
  intentional re-pins from guards.

## Alternatives Considered

- **Use Chromium/browser header/footer via page URL/title/date:** rejected; the
  browser footer can expose local `file://` paths or page URLs and violates the
  privacy contract that keeps browser chrome off.
- **Boolean `--pdf-footer` plus separate text flag:** rejected; one string
  flag is enough, empty string naturally means off, and a boolean+text pair
  would add validation combinations and a second API option.
- **Reject overlength footer text instead of capping:** rejected; the header
  title caps with an ellipsis, long build identifiers should not fail PDF
  generation, and mirroring header keeps one discipline.
- **Reject empty/whitespace footer text at CLI/API:** considered and rejected;
  the API contract is `footer?: string` and the sanitizer already makes empty
  header text inert, so treating sanitized-empty as off preserves CLI/API
  parity. The maintainer approved this empty-as-off semantics on 2027-01-01
  (card `spec-approval-011`); a strict empty error is not adopted.
- **Template placeholders (`{page}`, `${title}`, `%p`):** rejected as
  scope creep; page numbers have their own opt-in flag and literal text avoids
  injection/format ambiguity. Literal user syntax stays literal text.
- **Centered combined `text · pageNumber / totalPages` line:** considered;
  rejected in favor of flex text-left/page-numbers-right so the template
  regions do not overlap and long text does not push page numbers onto a later
  line; wrapping at the paper width into content and clipping/overflow on
  narrow paper remain an accepted limit. Page-number-only stays unchanged.
- **Add a catalog/locale label or localized default footer:** rejected; footer
  text is user-supplied literal data, language-neutral default off, no catalog
  key needed.
- **Add `--pdf-footer` to `--capabilities` schema 1:** rejected; breaks the
  schema-1 byte-identical/modifier precedent and existing capability pins; a
  schema bump is out of scope.
- **New dependency:** rejected; existing sanitizer, truncation and escape
  helpers and Chromium's built-in footer template cover the feature.
- **Alter landed custom paper semantics (for example make paper a preset
  registry or add landscape):** rejected; `pdf-paper-size` is already landed
  and this change only composes with it, preserving its dimensions, conflict
  and orientation contract.
