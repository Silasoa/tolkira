# PDF export

`--pdf <file>` prints the report to a PDF through the optional Playwright
Chromium engine. It is opt-in: without the flag no PDF is created, no browser is
started and the one-file HTML default is unchanged. The PDF is generated from the
same report HTML and the same print view the browser uses, so there is no second
layout.

```shell
# PDF beside the report
tolkira test-results/ --out report.html --pdf report.pdf

# PDF as the only artifact; the report is rendered in memory only
tolkira test-results/ --pdf report.pdf

# PDF, email, history and JSON in one run
tolkira test-results/ --out report.html --pdf report.pdf \
  --email email.html --history .history/history.json --json > summary.json
```

## Install the engine

The default `npm install tolkira` stays small: `playwright-core` is an optional
peer (supported range `^1.65.0 || ^1.66.0`) and is not installed automatically.
Install it and the Chromium headless shell before the first `--pdf` run, in the
project where Tolkira runs (CI tests the PDF path on `playwright-core` `1.66.1`):

```shell
npm i -D playwright-core@^1.66.0
npx playwright-core install chromium-headless-shell
```

The consumer does not need the `playwright` package, and the full Chromium build
is not required: Tolkira launches headless, which uses the headless shell. A
project-local Tolkira install is recommended. A globally installed or
npx-cached Tolkira resolves `playwright-core` beside itself first, then from the
current project directory, so the peer must be visible to that project.

On Linux CI hosts without the browser system libraries:

```shell
npm i -D playwright-core@^1.66.0
npx playwright-core install --with-deps chromium-headless-shell
```

There is no browser postinstall: the download is explicit. Cost: about 13 MB for
`playwright-core`, 285.8 MB unpacked for the headless shell, and about 4 MB of
helpers (ffmpeg ~3.8 MB, winldd ~0.2 MB); roughly 303 MB unpacked all together,
and the download is smaller. The shell-only command was verified manually on
Windows on 2026-11-21. `npx playwright install chromium` would add both the full
Chromium build and the headless shell (about 736 MB unpacked) and is not required
for PDF. In `ci.yml` the browser jobs install engines per job for their tests:
each Linux matrix project installs only its own engine, and `e2e-macos`
installs WebKit only. The release `gate-linux` and `gate-macos` gates still
install all three engines. The default runtime dependencies, report, email, JSON
and CI output do not change without `--pdf`.

If `playwright-core` or the headless shell is missing, the CLI exits 1 with the
install command; no partial PDF remains. The error also says to omit `--pdf` to
keep the HTML-only route.

## What the PDF contains

The PDF is the complete print archive of the report HTML, not a one-page
executive summary. `--email` is the concise summary:

- Report, Details and, when history is present, Trends;
- every closed feature, scenario and attachment detail opened;
- screenshots and other inline images;
- the light print palette, even when the screen uses dark mode;
- tables fitted to the printable width and each present view starting on a new
  page.

The PDF is A4 portrait by default. A4 comes from `format: 'A4'`, and the 12 mm
inset comes from the print CSS `@page { margin: 12mm }`. `preferCSSPageSize`
only lets a declared CSS `size` take priority; the report declares none today,
so the selected paper applies. `--pdf-format letter` (API `format: 'letter'`)
selects US Letter and maps to Chromium `format: 'Letter'`. Opt-in custom paper
via `--pdf-paper <width>x<height>` (API `paper: { widthMm, heightMm }`) accepts
millimetres from 30 to 5000 each with up to two decimals and maps to Chromium
`width`/`height` mm strings without a `format` key; width × height is used as
given, so orientation follows it (for example `150x100` or `297x210` is
landscape-shaped) and landscape is not a named option. `preferCSSPageSize` keeps
its semantics: the report declares no CSS page size, so the validated custom
dimensions apply, while caller HTML that declares `@page { size: ... }` still
takes priority. Narrow custom paper (for example 30 mm) leaves a small content
box inside the 12 mm margins and may wrap or clip wide matrices; use a wider
paper or browser print for wide runs. Background colours print
(`printBackground`), and by default there is no browser header, footer, URL or
page number (`displayHeaderFooter: false`). The layout engine is Chromium-only;
Firefox and WebKit are not PDF engines here. Default A4/Letter options and PDF
bytes stay unchanged when custom paper is absent.

Optional headers, page numbers and footer text are opt-in and off by default.
With any of them enabled, Chromium receives `displayHeaderFooter: true` and only
the requested `headerTemplate`/`footerTemplate`; the other template stays empty.
The header shows the report title (`--title` or API `title`, default `Tolkira
report`) escaped for HTML and capped at 200 code points with an ellipsis;
ANSI/OSC, control and bidi characters and newlines are stripped or collapsed to
spaces first. The footer shows language-neutral page numbers through the
`pageNumber` and `totalPages` spans. Tolkira never auto-adds a URL, date, local
path or report title to either template; its own chrome adds only fixed
`pageNumber`/`totalPages` spans when page numbers are enabled, and browser
chrome stays off. Caller-supplied header and footer text is literal after
sanitization and HTML escaping, including any path, URL, date or secret in it,
and `--redact-paths` does not redact it; keep footer text short.

`--pdf-footer <text>` (API `footer`) adds literal footer text that is off by
default. It uses the same header-title sanitize/cap/escape rules: ANSI/OSC,
control and bidi characters and newlines are stripped or collapsed to spaces,
repeated whitespace is collapsed and edges are trimmed, the text is capped at 200
Unicode code points with an ellipsis (`…`, never splitting a surrogate pair),
and it is HTML-escaped and hardened so markup and ` onerror=` stay inert. Footer
text is literal only: `${page}`, `{page}`, `%p` and similar placeholders are not
expanded, and user markup such as `<span class="pageNumber"></span>` prints as
escaped text rather than becoming a Chromium placeholder. No catalog key is
added and the literal text is the same in English and German locales. The footer
never auto-adds the report title, URL, date or local path; only Tolkira emits the
fixed `pageNumber`/`totalPages` markup when page numbers are requested. Because
the footer text is literal, any path, URL, date or secret you supply stays in
it and `--redact-paths` does not redact it; keep footer text short.

Footer text alone prints a centered 8 px footer span with only that escaped text.
Combined with page numbers, the footer is one full-width 8 px flex row inset
12 mm left and right (`width:100%;box-sizing:border-box;padding:0 12mm`) with the
escaped footer text left (`min-width:0`, `overflow-wrap:anywhere`) and the
unbroken `pageNumber`/`totalPages` spans right (`flex:none`,
`white-space:nowrap`), so the template regions do not overlap and stay inside
the 12 mm print margins on A4/Letter; the page-numbers-only footer template is
unchanged (identical) to the existing centered string. Chromium renders footer
templates at the paper width, so very long or wide footer text may wrap at the
paper width and extend upward into page content; narrow custom paper (for
example `30x150` at 30 mm width) may clip or overflow footer text, and the
unbroken page numbers clip or overflow rather than wrap. This is an accepted
limit, not a layout guarantee; keep footer text short. Empty, whitespace-only or
otherwise sanitized-empty footer text is treated as off: it adds no footer text
and leaves the default print options and deterministic fake-engine bytes
unchanged when no other chrome option is enabled. This differs from the existing
header boolean: `--pdf-header --title ''` still sets `displayHeaderFooter: true`
with an empty header template, while sanitized-empty footer text is footer off.
Without the options the default A4/Letter print options and PDF bytes are
unchanged.

The PDF is generated from a fresh page. The CLI search and filter state is not
applied, so the PDF always archives the whole run. Use the browser print if you
want the failures-only filtered view, or pass landscape-shaped `--pdf-paper`
dimensions (for example `297x210`) or wider paper for an unusually wide matrix.
Video and audio attachments cannot print; screenshots, text attachments and the
skipped-attachment notice do. The PDF is a delivery artifact, not a pixel
contract: Chromium and font updates can shift line breaks. The PDF-only route has
no logo or Trends because `--logo` and `--history` require `--out`.

## CLI contract

`--pdf` is another output, not a mode. It composes with `--out`, `--email`,
`--json`, `--ci`/`--ci-out`, `--history`, `--index` and `--manifest`, and needs
at least one input:

```shell
tolkira test-results/ --out report.html --pdf report.pdf
tolkira test-results/ --pdf report.pdf --json > summary.json
tolkira test-results/ --pdf report.pdf --email email.html
tolkira test-results/ --out report.html --pdf report.pdf --locale de
tolkira test-results/ --pdf report.pdf --pdf-format letter
tolkira test-results/ --pdf report.pdf --pdf-paper 100x150
tolkira test-results/ --pdf report.pdf --pdf-paper 100.5x150.25
tolkira test-results/ --pdf report.pdf --pdf-paper 297x210
tolkira test-results/ --pdf report.pdf --pdf-timeout 600000
tolkira test-results/ --pdf report.pdf --title "Nightly <Checkout>" --pdf-header --pdf-page-numbers
tolkira test-results/ --pdf report.pdf --pdf-footer "Confidential – nightly build"
tolkira test-results/ --pdf report.pdf --pdf-sandbox
tolkira test-results/ --pdf report.pdf --pdf-tagged
```

- At least one of `--out`, `--pdf`, `--json`, `--ci`, `--email`, `--manifest` or
  `--index` is required, and `--pdf` needs a non-empty file path.
- `--locale` is accepted with `--pdf` even without `--out` or `--email`. The PDF
  follows the report locale; the CLI, JSON and CI text stay English.
- `--accent` applies to the in-memory report HTML used for the PDF.
- Without `--out`, the PDF-only route writes no report HTML. `--logo` and
  `--history` still require `--out` and exit 2 with the PDF-only route.
- `--pdf-format <a4|letter>` selects the paper format. It requires `--pdf`,
  accepts exact lowercase `a4` or `letter` (default `a4`) and rejects empty,
  missing, uppercase, mixed-case or other values with exit 2 before reading
  input or writing files. `a4` maps to Chromium `format: 'A4'` and `letter` to
  `format: 'Letter'`; without the flag the default A4 print options and PDF
  bytes are unchanged. It composes with `--pdf-timeout` and the other outputs.
- `--pdf-paper <width>x<height>` opts in to a custom paper size in millimetres
  (30 to 5000 each, up to 2 decimals, one lowercase `x`; for example `100x150`,
  `100.5x150.25` or `215.9x279.4`). It requires `--pdf` (`--pdf-paper requires
  --pdf`) and cannot be combined with `--pdf-format` (`--pdf-paper and
  --pdf-format cannot be combined; use one.`); either condition exits 2 before
  reading input or writing files, and `--pdf-paper` does not satisfy the
  at-least-one-output rule. Dimensions are used as given, so width × height
  determines orientation (`150x100` and `297x210` are landscape-shaped) and
  landscape is not a named option. Valid values map to Chromium `width`/`height`
  mm strings with no `format` key, keeping the 12 mm `@page` margin,
  `printBackground`, `preferCSSPageSize` and the header/footer options;
  `preferCSSPageSize` keeps its semantics: the report declares no CSS page size,
  so the custom dimensions apply, while caller HTML declaring `@page { size:
  ... }` still takes priority. Missing, option-followed or ambiguous argument
  values (for example `--pdf-paper` at the end, `--pdf-paper --pdf ...` or
  space-form `--pdf-paper -100x150`) are parse-time failures from `parseArgs`:
  they exit 2, and the `planCli` failure message / first `tolkira:` stderr line
  names `--pdf-paper` without syntax/bounds wording, while full stderr appends
  `USAGE` containing the help line. Values reaching `parsePdfPaper` (ordinary
  space-form values, equals forms such as `--pdf-paper=-100x150`,
  `--pdf-paper=`, malformed, zero, non-finite, out-of-range, over-precision or
  hostile control/newline text) exit 2 naming `--pdf-paper` with the exact
  syntax and bounds message `Invalid --pdf-paper "<one-lined value>". Use
  <width>x<height> in millimetres (30 to 5000 each, up to 2 decimals), for
  example 100x150.`; the value is rendered one-lined with no raw control or
  newline. Both errors happen before reads or writes. Narrow custom paper (for
  example 30 mm) leaves a 6 mm content box inside the 12 mm margins and may wrap
  or clip wide matrices; use wider paper or browser print for wide runs. Without
  `--pdf-paper` the default A4/Letter print options and PDF bytes are unchanged.
- `--pdf-timeout <ms>` overrides the render deadline. It requires `--pdf`,
  accepts a positive integer up to `2147483647` and rejects `0`, negative,
  fractional, non-numeric and leading-zero values with exit 2.
- `--pdf-header` prints the report title in the PDF header; it requires `--pdf`
  and is off by default (opt-in). The title is `--title` or the default
  `Tolkira report`; ANSI/OSC, control and bidi characters and newlines are
  stripped or collapsed, the text is HTML-escaped and capped at 200 code points
  with an ellipsis (never splitting a surrogate pair). Without the flag the
  header template stays empty.
- `--pdf-page-numbers` prints language-neutral page numbers in the PDF footer;
  it requires `--pdf` and is off by default (opt-in). The footer uses the
  `pageNumber` and `totalPages` spans, with no catalog key and no auto-added
  URL, date or local path; without the flag the footer template stays empty.
- `--pdf-footer <text>` opts in to literal footer text in the PDF; it requires
  `--pdf` (`--pdf-footer requires --pdf`) and is off by default. Missing or
  ambiguous values (for example `--pdf-footer` at the end, `--pdf-footer --out
  ...` or space-form `--pdf-footer -Draft`; use `--pdf-footer=-Draft`) are
  parse-time failures from `parseArgs` that exit 2 naming `--pdf-footer` before
  reads or writes, even with bare `--help --pdf-footer` or `--version
  --pdf-footer`; value-bearing `--help --pdf-footer x`/`=` and `--version
  --pdf-footer x`/`=` keep help/version precedence. `--pdf-footer ''`,
  `--pdf-footer=` and whitespace/control/bidi-only values are accepted with
  `--pdf` and treated as footer off; without `--pdf` they still exit 2 with the
  usage error before reads or writes. Footer text is sanitized like the header
  title (ANSI/OSC, control and bidi characters stripped, tabs/newlines/repeated
  whitespace collapsed to single spaces, edges trimmed, capped at 200 code points
  with an ellipsis without splitting a surrogate pair) and HTML-escaped so
  markup, quotes and ` onerror=` stay inert; it is literal only with no
  placeholder or template expansion (`${page}`, `{page}`, `%p` stay literal),
  no catalog key and the same text in every locale. Tolkira never auto-adds a
  URL, date, local path or `--title` text; its own chrome adds only fixed
  `pageNumber`/`totalPages` spans when `--pdf-page-numbers` is enabled, and
  browser chrome stays off. Footer text is literal after sanitization and HTML
  escaping, including any path, URL, date or secret you supply, and
  `--redact-paths` does not redact it. Footer text alone uses a centered 8 px
  footer span; with `--pdf-page-numbers` it uses one full-width 8 px flex row
  inset 12 mm left and right with the escaped text left and unbroken
  `pageNumber`/`totalPages` spans right, while the page-numbers-only template
  stays unchanged (identical). Chromium renders footer templates at the paper
  width, so very long or wide text may wrap at the paper width and extend into
  page content; narrow custom paper (for example `30 mm`/`30x150`) may clip or
  overflow footer text, and unbroken page numbers clip or overflow rather than
  wrap: an accepted limit; keep footer text short. Empty or sanitized-empty
  footer text leaves the default print options and deterministic fake-engine
  bytes unchanged when no other chrome option is enabled; `--pdf-header --title
  ''` still enables an empty header, unlike sanitized-empty footer text.
  Chromium PDF bytes are not byte-deterministic across engines, fonts or OS
  versions; tests compare print options, fake-engine bytes and extracted
  text/page shape.
- `--pdf-header` and `--pdf-page-numbers` are booleans: `=value` forms and
  combinations without `--pdf` exit 2 with a usage error before reads or writes.
  Enabling `--pdf-header`, `--pdf-page-numbers` or non-empty `--pdf-footer` text
  sets `displayHeaderFooter: true` and `headerTemplate`/`footerTemplate`;
  enabling none of them keeps `displayHeaderFooter: false`, the default options
  and the default PDF bytes unchanged (identical). They compose with `--title`,
  `--pdf-timeout` and either `--pdf-format` or `--pdf-paper`.
- `--pdf-sandbox` is an opt-in boolean flag (off by default) that requires
  `--pdf` (`--pdf-sandbox requires --pdf`); it enables the Chromium OS sandbox
  (`chromiumSandbox: true`) with no silent fallback or retry without the
  sandbox. Value forms (`--pdf-sandbox=false`, `=true`, `=1` and `=`) are
  parse-time failures from `parseArgs` with exit 2 naming `--pdf-sandbox` before
  reads or writes; `--help --pdf-sandbox` and `--version --pdf-sandbox` keep
  help/version precedence, and `--capabilities --pdf-sandbox` exits 2 with the
  capabilities-alone message. Without the flag the plan carries no `pdfSandbox`
  property and no `chromiumSandbox` key is added to the launch or options.
  When the sandboxed launch fails (for example as root, or in a container
  without sandbox privileges), the CLI exits 1 with `tolkira: Cannot render PDF
  for <path>: <sandbox guidance>` on stderr (fixed single-line guidance naming
  the non-root requirement, Linux sandbox support such as user namespaces, the
  container and the omit option), keeps the report and skips the email,
  history, `--ci-out`, index, manifest and stdout with no partial or temporary
  PDF. `--pdf-sandbox` composes with `--pdf-paper`, `--pdf-footer` and the other
  PDF flags without dropping values. The flag is a modifier not enumerated in
  `--capabilities`; schema 1 stays byte-identical.
- `--pdf-tagged` is an opt-in boolean flag (off by default) that requires
  `--pdf` (`--pdf-tagged requires --pdf`); it passes Chromium `tagged: true` to
  produce best-effort tagged PDF structure on supported Playwright/Chromium
  versions. Value forms (`--pdf-tagged=false`, `=true`, `=1` and `=`) are
  parse-time failures from `parseArgs` with exit 2 naming `--pdf-tagged` before
  reads or writes; using it without `--pdf` exits 2 naming `--pdf-tagged` and
  `--pdf` before reads, writes or parsing input; `--help --pdf-tagged` and
  `--version --pdf-tagged` keep help/version precedence, and
  `--capabilities --pdf-tagged` exits 2 with the capabilities-alone message.
  Without the flag the plan carries no `pdfTagged` property, no `tagged` key is
  added to the print options and default print options and PDF bytes stay
  unchanged. It composes with `--pdf-paper`/`paper`, `--pdf-footer`/`footer`,
  `--pdf-sandbox`/`chromiumSandbox`, `--pdf-format`, `--pdf-header`/`title`,
  `--pdf-page-numbers`/`pageNumbers`, `--pdf-timeout` and the other outputs
  without dropping values; larger tagged PDFs can trigger the advisory
  `--max-size` PDF size warning and a tagged render failure exits 1 naming the
  PDF path with no silent untagged fallback. It is a modifier not enumerated in
  `--capabilities` (schema 1 stays byte-identical); the Chromium best-effort
  structure is not a compliance claim, and an engine that accepts but ignores
  `tagged` is not detected at runtime.
- The write order is **report → PDF → email → history → `--ci-out` → index →
  manifest → stdout**. The PDF is written before the email that names it, so a
  PDF failure exits 1, names the PDF path, keeps an already written report and
  skips the email, history, `--ci-out`, index, manifest and stdout. No partial
  PDF remains.
- The PDF path is validated like the other outputs: it must not equal an input,
  the logo, `--out`, `--ci-out`, `--history`, `--email`, `--manifest` or
  `--index`, and must not lie inside an input directory. Paths are canonicalized,
  and Windows/macOS
  compare case-insensitively. A collision exits 2 and writes nothing.
- `PDF written to <path>` is printed only when stdout is free. With `--json`
  (including `--json --ci-out`) or `--ci` on stdout, the machine bytes are
  unchanged and the PDF line is suppressed. With only `--ci-out` and no
  `--json`, the PDF line is printed.
- The email note names `--out` when a report is written; without `--out` it
  names the PDF as the full artifact. The PDF is written first, so the note never
  points at a missing file.
- A directory or an unwritable PDF target is a write failure: exit 1, the report
  stays, no temporary file is left behind.
- The report HTML size warning also covers a PDF-only run (it measures the
  in-memory report HTML), and a successful `--pdf` write emits a separate PDF
  size warning when the written PDF is above the same `--max-size` threshold.

## Tagged PDF

`--pdf-tagged` (API `tagged: true`) is opt-in and off by default. On supported
Playwright/Chromium versions Chromium receives `tagged: true` on `page.pdf`, and
the generated PDF carries Chromium's best-effort tagged structure markers
(`/StructTreeRoot`, `/MarkInfo` with `/Marked true`, `/StructParents`,
`/ParentTree` and `/StructElem`) while keeping the same page count, MediaBox,
whitespace-normalized extracted text and embedded images as the untagged render
for the same HTML and engine. This is Chromium-only best-effort tagged
structure, not a PDF/UA, WCAG, Section 508 or other accessibility compliance
claim or certification.

Complete or correct reading order, alt text, headings, lists, tables, links,
attachments and screen-reader behavior are not guaranteed; report HTML markup is
not automatically remediated by this option, and manual reading-order and
screen-reader validation remains required before relying on the PDF for
accessibility. To check tagged output manually, open the PDF in a tag-aware PDF
reader and, where available, a screen reader, then step through reading order
and inspect headings, tables and lists, links and image alternative text.
Marker, parity and build checks are necessary but not sufficient; no PDF/UA or
WCAG conformance is claimed. An engine that accepts but ignores `tagged` is not
detected at runtime: Tolkira does not parse or validate PDF structure and
returns the engine bytes as produced.

Chromium and reader quirks observed in the manual audit are residual risks, not
proven defects in Tolkira's report markup or a compliance claim: Chromium emits
`Strong`/`Em` roles without a `/RoleMap` and Form/PrintField attributes, some
readers flatten roles or duplicate image names, and decorative `alt=""`
thumbnails are not artifact-marked. Revisit custom structure/role rewriting or
reader-quirk remediation if a tag-aware reader or screen-reader audit proves a
report-markup semantic defect or a compliance requirement demands verified
roles (recorded as a trigger in `docs/BACKLOG.md`).

Tagged PDFs are often substantially larger than untagged output because
Chromium adds structure data: measured +26.9% on the fixture (111,447 B ->
141,442 B) and +26.4% to +140.8% on the five pinned host inputs (for example
the text-heavy Playwright host 286,131 B -> 689,000 B, 2.4x; see
[DROP-IN-VALIDATION.md](DROP-IN-VALIDATION.md) for the per-variant table). The
advisory `--max-size` PDF size warning still fires on a successful CLI write
when above the threshold; there is no new cap, compression or streaming, and
`renderPdf` stays silent and adds no size or warning option. `--pdf-tagged`
composes with `--pdf-paper`/`paper` (30–5000 mm, two decimals, format conflict,
orientation, narrow 30 mm = 6 mm content box), `--pdf-footer`/`footer` (literal
sanitized/escaped/capped text, 12 mm-inset combined row, narrow/long accepted
limits), `--pdf-sandbox`/`chromiumSandbox` (default false/no silent fallback,
verified user namespaces, no SUID helper), `--pdf-format`,
`--pdf-header`/`title`, `--pdf-page-numbers`/`pageNumbers`, `--pdf-timeout` and
the other outputs while
preserving the 12 mm `@page` margins and existing option values. If Chromium
rejects the tagged print, the render fails like an existing PDF failure with no
silent untagged fallback and no second print call; the CLI exits 1 naming the
PDF path, keeps a written report, skips later outputs and leaves no partial PDF.

## Size warnings

`--max-size <mb>` is the shared threshold for both the report HTML warning and
the advisory PDF size warning (default 10 MB, 1024² bytes per MB; positive
finite `Number` parsing is unchanged). Raising `--max-size` silences both size
warnings; there is no separate quiet or disable flag and no PDF size flag.
Invalid values still exit 2 before any read or write.

The existing report HTML warning measures the finished report HTML (also on a
PDF-only run); the PDF size warning measures the exact byte length of the
written PDF after a successful `--pdf` write. The PDF warning fires only when
the produced PDF byte length is strictly above the threshold
(`pdfBytes > maxSizeMb * 1024 * 1024`); exactly at the threshold (for example
`--max-size 1` with a 1,048,576-byte PDF) stays silent. The actual size uses the
existing one-decimal MiB arithmetic labelled MB (`formatMegabytes`), and the
threshold is the raw configured number. With `--max-size 1`, a 1,048,577-byte
PDF warns `PDF is 1.0 MB, above the 1 MB threshold` even though the strict byte
comparison triggered: 1,048,577 bytes is one byte above the 1,048,576-byte
threshold and rounds to `1.0 MB` at one decimal. This rounding is display-only,
not a boundary bug.

When the written PDF is above the threshold, stderr receives exactly one PDF
size warning line:

`tolkira: warning: PDF is <size> MB, above the <threshold> MB threshold; large screenshots or attachments inflate the PDF and can exceed CI artifact, mail or memory limits. Reduce scope or attachments, or use browser print for a filtered view.`

The line is plain English on stderr in every locale (including `--locale de`),
names no input or output path and adds no catalog key; `--locale` still applies
to the report, email and PDF content. Other warnings may appear in the same
run: the early input warning before parsing, and the post-write warning block
emits the report HTML size warning first (if any), then the PDF size warning
(if any), then the skipped-attachment warning (if any). The warning block runs
after the report, PDF, email and history writes and before `--ci-out`, index,
manifest and stdout. An email or history write failure after the PDF write
exits 1 and suppresses the PDF size warning (the warning block is not reached);
a `--ci-out`, index or manifest write failure happens after the warning block,
so the PDF size warning has already been emitted before that failure exits 1.

The warning is advisory only and leaves every output byte unchanged: no hard
cap, abort, discard, refusal, compression, rewrite or streaming, no exit-code
change, and report HTML, PDF bytes, email, history, JSON and CI stdout stay
identical to the same run with `--max-size` raised to silence the warning.
Write order, stdout confirmations and `--fail-on` gate precedence are unchanged.
Without `--pdf` no PDF size warning appears; a failed PDF render or write exits 1
with its existing error line, no partial PDF and no PDF size warning.

`renderPdf` returns the PDF bytes without a warning: it emits no stderr output
and writes no file. Callers can inspect `pdf.byteLength` themselves against
their own threshold. `PdfOptions` adds no size or warning option; the warning
is CLI-only.

## API

`renderPdf(html, options?)` prints already-rendered report HTML and returns the
PDF bytes. It writes no file, starts no server and makes no network request:
HTTP(S) subresources in the caller HTML are aborted before the page loads, while
inline `data:` URIs render. Use `generateReport` to get the exact CLI HTML:

```ts
import { writeFile } from 'node:fs/promises';
import { generateReport, renderPdf } from 'tolkira';

const { html } = await generateReport(['test-results/'], {
  title: 'Checkout acceptance',
  locale: 'de',
});
const pdf = await renderPdf(html, { timeoutMs: 300_000 });
await writeFile('report.pdf', pdf);
```

| Option | Meaning |
| --- | --- |
| `timeoutMs` | Render deadline in milliseconds; default `300000` (five minutes) |
| `format` | Optional paper format: `a4` or `letter` (default `a4`); maps to Chromium `format: 'A4'` or `format: 'Letter'` |
| `paper` | Optional custom paper size `{ widthMm: number; heightMm: number }` in millimetres (30 to 5000 each, up to 2 decimals); maps to Chromium `width`/`height` mm strings without `format`; cannot be combined with `format` |
| `footer` | Optional literal footer text string; off by default (empty or sanitized-empty is off); sanitized, capped at 200 code points and HTML-escaped like the header title; invalid non-string values reject naming `footer` |
| `header` | Optional boolean (default `false`); prints the title header when `true` |
| `pageNumbers` | Optional boolean (default `false`); prints the language-neutral `pageNumber`/`totalPages` footer when `true` |
| `title` | Optional string for the header label; default `Tolkira report`; ignored without header |
| `chromiumSandbox` | Optional boolean (default `false`); enables the Chromium OS sandbox with no silent fallback; invalid non-boolean values reject naming `chromiumSandbox` before launch |
| `tagged` | Optional boolean (default `false`); opt-in Chromium best-effort tagged PDF structure (`tagged: true` on `page.pdf`) with no silent untagged fallback; invalid non-boolean values reject naming `tagged` before launch |

`PdfOptions` declares `format?: 'a4' | 'letter'` (default `'a4'`),
`paper?: { widthMm: number; heightMm: number }`, `header?: boolean`,
`pageNumbers?: boolean` and `footer?: string` (default off),
`title?: string` (default `Tolkira report`, ignored without header),
`chromiumSandbox?: boolean` (default `false`) and `tagged?: boolean` (default
`false`). The other
print options and the default A4/Letter bytes stay unchanged. Invalid `format`,
`paper`, `header`, `pageNumbers`, `title`, `footer`, `chromiumSandbox` or
`tagged` values
reject with a clear error naming the option before the browser launches;
`chromiumSandbox` must be a boolean (an invalid value rejects with `Invalid
chromiumSandbox: use true or false.`), and `true` launches Chromium once with
the OS sandbox enabled and never falls back to an unsandboxed launch; `tagged`
must be a boolean (an invalid value rejects with `Invalid tagged: use true or
false.` immediately after `chromiumSandbox` validation and before engine
import/launch), and `true` passes Chromium `tagged: true` for best-effort
structure with no silent untagged fallback while omitted or `false` adds no
`tagged` key; `paper`
must be a non-null,
non-array object with own numeric finite `widthMm` and `heightMm` from 30 to
5000 mm with at most two decimals, `header` and `pageNumbers` must be booleans,
`title` must be a string and `footer` must be a string (a defined non-string
rejects with `Invalid footer: use a string.`). Combining `format` (including
`'a4'`) with `paper` rejects naming both options (`Invalid paper: cannot combine
with format; use one.`) before validating either value; an invalid `paper`
rejects with `Invalid paper: use widthMm and heightMm as numbers from 30 to
5000 mm with up to 2 decimals.` before the engine launches. Custom paper maps to
Chromium `width`/`height` mm strings without a `format` key; orientation follows
width × height and landscape is not a named option. With `header`, `pageNumbers`
or non-empty `footer` text enabled, `displayHeaderFooter: true` and the
escaped/capped header and/or footer templates are set; the disabled template
stays empty. Tolkira never auto-adds a URL, date, local path or report title to
either template; its own chrome adds only fixed `pageNumber`/`totalPages` spans
when page numbers are enabled, and browser chrome stays off. Caller-supplied
header/footer text is literal after sanitization and HTML escaping, including
any path, URL, date or secret in it, and `--redact-paths` does not redact it;
keep footer text short. `footer` accepts any string: an
empty or sanitized-empty value is accepted and treated as off, contributes no
footer text and leaves the default print options/bytes unchanged when no other
chrome option is enabled. Non-empty footer text alone sets a centered 8 px span;
with `pageNumbers` it sets one full-width flex row inset 12 mm left and right
with escaped footer text left and unbroken `pageNumber`/`totalPages` spans right;
`header` stays independent. Footer text never expands placeholders.

The CLI and `renderPdf` produce equivalent PDFs for the same HTML and engine.
The API returns a `Uint8Array` view over the engine bytes; it never writes an
output file, never emits a warning and adds no size or warning option to
`PdfOptions`; callers can inspect `byteLength` themselves. The call is
asynchronous because it launches Chromium, loads the HTML with `page.setContent`
(no temporary report file or `file://` page) and waits for fonts and images
before printing.

## Timeouts and print volume

`page.pdf` has no `timeout` option, and Playwright/Chromium has no 30-second
print default. Tolkira bounds each stage explicitly: `page.setContent` receives
the load timeout, and the font/image wait and the print are each raced against a
deadline. The default is 300,000 ms (five minutes); `--pdf-timeout` and
`PdfOptions.timeoutMs` replace it. Each stage can consume the full deadline, so a
pathological run can take up to about three times the configured value. The
browser close has a five-second deadline; a wedged Chromium child beyond that is
left for the runner or job to clean up.

Print volume measured on the maintainer's machine (Chromium, 2026-11-20), not in
CI: about 5 s for 2,000 scenarios and 670 A4 pages, 21 s for 4,000 and about
2.7 minutes for 10,000 and about 3,337 pages. CI machines can be slower; raise
`--pdf-timeout` when a large report needs it. The shared 10 MB `--max-size`
default also emits an advisory PDF size warning when the written PDF exceeds
it; it is not a cap and does not abort, discard or compress the PDF. Very large
reports mean a large PDF, more memory and a longer run; reduce scope or
attachments, or use browser print for a filtered view, to keep the PDF smaller.
Very narrow paper (for example the 30 mm minimum) can multiply page count and
PDF volume on large suites; `--pdf-timeout` bounds the rendering time.

The browser is closed in a `finally` block after success or failure.
`setContent` keeps report data out of the file system; only the final PDF you
asked for is written.

## Security

The render is local and makes no network request: HTTP(S) subresources in caller
HTML are aborted and inline `data:` images render. Playwright launches Chromium
with `chromiumSandbox: false` (`--no-sandbox`) by default, and Tolkira keeps that
default so root/container CI keeps working; the default renderer is unsandboxed.
The security boundary is the report's Content Security Policy plus escaped
attachment content; run untrusted attachments in a container or VM.

The opt-in `--pdf-sandbox` flag / `chromiumSandbox: true` launches Chromium with
the OS sandbox enabled as defense-in-depth, with no silent fallback or retry
without it. Root lacks sandbox privileges, so a sandboxed launch fails clearly as
root; a container needs a non-root user with Linux sandbox support (verified with
unprivileged user namespaces) and a runtime/seccomp policy that permits it. The
Chromium headless shell package ships no SUID sandbox helper, and SUID-helper
support is not verified or documented as available; the verified non-root Linux
path uses unprivileged user namespaces with a permitting runtime/seccomp policy.
Windows and macOS use their OS sandbox mechanisms; the CLI cannot promise that
every host/container supports the sandbox. A sandboxed launch failure rejects
with fixed single-line guidance and the CLI exits 1 naming the PDF path (report
kept, later outputs skipped, no partial PDF), without echoing raw Chromium
command lines or local paths. The HTTP(S) abort, inline `data:` rendering,
header/page-number escaping and footer sanitization/escaping invariants stay
unchanged.

The optional header
title is sanitized (ANSI/OSC, control and bidi characters stripped, whitespace
collapsed, 200-code-point cap) and HTML-escaped before it enters Chromium's
header template; page numbers use only Chromium's fixed `pageNumber` and
`totalPages` classes rather than Chromium's `url`, `date` or `title` classes.
Footer text (`--pdf-footer`/`PdfOptions.footer`) goes through the same
sanitization, 200-code-point cap and HTML escaping as the header title, with
` onerror=` hardened; markup and placeholder-like syntax stay literal escaped
text. Template construction is pure string building with no network request,
file read or telemetry; Tolkira never auto-adds a URL, date, local path or
report title. Caller-supplied header/footer text is literal after sanitization
and escaping, including any path, URL, date or secret in it, and
`--redact-paths` does not redact it; keep footer text short.

## Missing engine

Without the optional engine, `--pdf` fails cleanly:

```text
tolkira: Cannot render PDF for report.pdf: PDF output needs the optional Playwright Chromium engine.
In your project: npm i -D playwright-core@^1.66.0
Then: npx playwright-core install chromium-headless-shell
A project-local Tolkira install is recommended. Or omit --pdf.
```

An already written report stays. The email, history, `--ci-out`, index, manifest
and stdout outputs are skipped because the PDF comes first; no temporary PDF
remains.

## CI example

The CI browser jobs install one engine per job for their tests: each Linux matrix
job installs only its project's engine and `e2e-macos` installs WebKit only;
only the release `gate-linux` and `gate-macos` gates install all three engines.
Those installs are test tooling, not the PDF install path. A PDF-only job needs
the peer and the headless shell:

```yaml
- name: Generate report and PDF
  if: always()
  run: |
    npm ci
    npm i -D playwright-core@^1.66.0
    npx playwright-core install --with-deps chromium-headless-shell
    npx tolkira test-results/ --out report.html --pdf report.pdf \
      --email email.html --json > summary.json

- name: Upload artifacts
  if: always()
  uses: actions/upload-artifact@v4
  with:
    name: cucumber-report
    path: |
      report.html
      report.pdf
      email.html
      summary.json
```

The PDF is local: no hosted renderer and no telemetry. The headless shell
download is the only browser download the PDF feature adds; installing the npm
packages is a normal network step.

## Limits

- Chromium only; one engine, one print layout.
- A4 portrait by default with 12 mm margins, no header/footer/URL/page numbers;
  `--pdf-format letter` (API `format: 'letter'`) selects Letter, and
  `--pdf-header`/`--pdf-page-numbers` opt in to the escaped/capped title header
  and language-neutral pageNumber/totalPages footer; opt-in `--pdf-footer <text>`
  (API `footer`) adds literal escaped/capped footer text (off by default, empty
  treated as off) that composes with page numbers as text left and unbroken page
  numbers right. Custom paper is available via opt-in
  `--pdf-paper <width>x<height>` (API `paper`) in millimetres from 30 to 5000
  each with up to two decimals and dimensions used as given (orientation follows
  width × height); narrow custom paper may wrap or clip wide matrices, so use
  wider paper or browser print. Landscape is not a named option and remains
  unscheduled.
- Opt-in footer text (`--pdf-footer <text>` / API `footer`) is literal only (no
  placeholders or auto title/URL/date/path), sanitized, capped at 200 code points
  and HTML-escaped. Tolkira never auto-adds a URL, date, local path or report
  title; caller-supplied header/footer text is literal after sanitization and
  escaping, including any path, URL, date or secret in it, and `--redact-paths`
  does not redact it; keep footer text short. Chromium renders footer templates
  at the paper width; very long or wide footer text may wrap and extend upward
  into page content, and narrow custom paper (for example 30 mm width,
  `30x150`, where the report content has a 6 mm content box after 12 mm
  margins) can clip or overflow footer text; unbroken page numbers clip or
  overflow rather than wrap. This wrapping/clipping is an accepted cosmetic
  limit.
- The PDF size warning is advisory only: it shares `--max-size` (default 10 MB),
  compares the written PDF byte length strictly above the threshold and displays
  the actual size with one-decimal MiB arithmetic labelled MB (for example
  1,048,577 bytes displays `1.0 MB` above a `1 MB` threshold). There is no hard
  cap, abort, discard, compression, rewrite or streaming; `renderPdf` is silent
  and returns bytes. Raising `--max-size` silences both size warnings.
- The default Chromium launch remains unsandboxed (`chromiumSandbox: false` /
  `--no-sandbox`); opt-in `--pdf-sandbox` (or `chromiumSandbox: true`) enables
  the Chromium OS sandbox as defense-in-depth with no silent fallback, fails
  clearly as root or in an unsupported container, and needs a non-root user plus
  Linux sandbox support (verified with unprivileged user namespaces) and a
  permitting runtime policy; Windows/macOS use their OS sandbox. The Chromium
  headless shell package ships no SUID helper; SUID-helper support is not
  verified or documented as available.
- Opt-in tagged PDF (`--pdf-tagged` / `tagged: true`) is Chromium-only
  best-effort structure on supported Playwright/Chromium versions and off by
  default; it is not a PDF/UA, WCAG or other accessibility compliance claim and
  does not guarantee reading order, alt text, headings, lists, tables, links,
  attachments or screen-reader behavior; report HTML markup is not automatically
  remediated and manual reading-order/screen-reader validation is required.
  Tagged PDFs add Chromium structure data and are often substantially larger
  (measured +26.9% on the fixture and +26.4% to +140.8% on the five host inputs;
  see [DROP-IN-VALIDATION.md](DROP-IN-VALIDATION.md)), so they can trigger the
  advisory `--max-size` PDF size warning (no new cap or compression).
  Chromium/reader quirks (unmapped Strong/Em roles, Form/PrintField attributes,
  reader role flattening or duplicate image names, unmarked decorative `alt=""`
  thumbnails) are residual risks, not proven report-markup defects or compliance
  claims; a tagged render failure exits 1 naming the PDF path with no silent
  untagged fallback, an engine accepting-but-ignoring `tagged` is not
  runtime-detected, and Tolkira does not parse or validate PDF structure. It
  composes with `--pdf-paper`/`paper`, `--pdf-footer`/`footer`, `--pdf-sandbox`/
  `chromiumSandbox` and the existing format/header/page-number/timeout options,
  keeping the 12 mm `@page` margins.
- Custom paper (B-030) is resolved by `--pdf-paper`/`paper` and literal footer
  text (B-022) by `--pdf-footer`/`footer`. The opt-in Chromium OS sandbox
  (B-029) is resolved by `--pdf-sandbox`/`chromiumSandbox`. The advisory PDF
  size warning resolves B-028 and tagged PDF (B-027) is resolved by
  `--pdf-tagged`/`tagged`; a hard cap, abort, discard and streaming remain
  unsupported.
- No CLI search/filter state; the browser print is the filtered route, and
  custom paper dimensions cover landscape-shaped pages without a named landscape
  option.
- Video/audio do not print. An unusually wide matrix may need browser landscape
  or a wider custom paper.
- The PDF-only route has no logo or Trends; `--logo`/`--history` require `--out`.
- The engine is an optional install: about 13 MB for `playwright-core`, a
  285.8 MB unpacked headless shell and about 4 MB of helpers (ffmpeg/winldd),
  roughly 303 MB unpacked; the full Chromium build is not required. The render is
  CPU/memory-heavy on very large suites.
- The PDF is not byte-deterministic across Chromium, font and OS versions.
