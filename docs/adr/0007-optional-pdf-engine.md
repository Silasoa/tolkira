# ADR 0007 — Optional Playwright-based PDF export

## Status

Accepted and implemented in the `add-pdf-export` change (#13c), 2026-11-20.

## Context

The report has a complete print view: `@media print`, a light palette, fitted
tables, page breaks and a `beforeprint`/`afterprint` handler that opens every
view and detail. The browser's Save as PDF is the zero-dependency route, but CI
and headless workflows need a PDF file without a human print dialog.

The PDF engine research (`docs/research/pdf-engine-options.md`) compared
Playwright Chromium, Puppeteer, the Chrome/Edge headless CLI, PDFKit/pdf-lib,
WeasyPrint and wkhtmltopdf. A browser engine can reuse the print view; a pure JS
library would need a second report layout (cover, metrics, failures,
screenshots, tables, fonts, locale) and would not reuse the HTML. The Chrome CLI
is Letter-only by default and puts the local `file://` URL in its footer.

## Decision

- Add `--pdf <file>` and `renderPdf(html, options)` as an opt-in PDF export.
- Use **Playwright Chromium `page.pdf()`** as the engine. `playwright-core` is an
  **optional peer dependency**, version-aligned with the dev
  `@playwright/test`, imported dynamically only by `src/pdf.ts` and marked
  external in the shared tsdown config. `npm install tolkira` keeps its three
  runtime dependencies and the default dependency surface.
- Render the report HTML with `page.setContent` (no temporary file and no
  `--out` re-read), make lazy images eager, abort HTTP(S) subresources, wait for
  `document.fonts.ready` and the images, then print A4 with 12 mm margins from
  the print CSS `@page`, `printBackground`, `preferCSSPageSize` and no
  header/footer. A4 comes from `format: 'A4'`; `preferCSSPageSize` only gives a
  declared CSS `size` priority and none is declared. The native `page.pdf` fires
  `beforeprint`; no manual dispatch. The PDF contains the complete text and
  screenshot archive: all present views and details, the light palette and
  fitted tables. A fresh page has no CLI filter state; the browser print remains
  the filtered route.
- `page.pdf` has no timeout option and Playwright/Chromium has no 30 s print
  default. The page load uses the `setContent` timeout; the font/image wait and
  the print are each bounded by an explicit five-minute deadline
  (`PdfOptions.timeoutMs`, CLI `--pdf-timeout`), so a large report does not fail
  early.
- The engine is resolved beside Tolkira first, then through
  `createRequire(cwd/package.json)`, so a globally installed or npx-cached
  Tolkira sees the caller's project.
- Write the PDF atomically after the report and before the email/history/
  `--ci-out`/manifest/stdout:
  `report → PDF → email → history → --ci-out → manifest → stdout`. A
  PDF failure exits 1, names the PDF path, keeps the report and skips the email/
  later outputs; no partial PDF remains.
- A missing engine exits 1 with install instructions (`playwright-core` plus the
  Chromium headless shell, with one tested install command in the docs, run in
  the project where Tolkira runs). The default install and runtime dependency
  surface, the report, JSON, CI, email and print view are unchanged; the package
  gains the PDF documentation.
- The first slice is Chromium-only, A4, without page numbers, custom headers, a
  CLI filter or a forced landscape; unusually wide runs may use the browser
  print's landscape. Video/audio are not printable. These are documented limits,
  not silent behaviour. Later opt-in slices added Letter (`--pdf-format`), the
  escaped/capped title header (`--pdf-header`), language-neutral page numbers
  (`--pdf-page-numbers`), custom paper dimensions (`--pdf-paper`/
  `PdfOptions.paper` in millimetres, 30 to 5000 each with up to two decimals,
  mutually exclusive with format, orientation follows width × height) and
  literal footer text (`--pdf-footer`/`PdfOptions.footer`), with browser chrome
  off and defaults unchanged.
- Update the package peer metadata, docs (`docs/PDF.md`), README,
  AGENT-INTERFACE, ARCHITECTURE, LIMITATIONS, COMPATIBILITY, PRODUCT, CHANGELOG
  and BACKLOG.

## Consequences

- PDF users install about 13 MB (`playwright-core`) plus a 285.8 MB unpacked
  Chromium headless shell; the full Chromium build is not required and the
  default dependency surface stays small. The browser gate already installs
  Chromium, so the PDF e2e adds no browser download; the package job stays
  peer-free and checks the missing-engine exit 1, the guidance and the absent
  peer/PDF.
- The PDF is a second artifact; the self-contained HTML stays the primary
  output and the one-file default is unchanged. The PDF-only route has no
  report HTML file, logo or Trends (`--logo`/`--history` require `--out`) and no
  CLI filter; the docs state it.
- The browser engine keeps the print view and the report locale in one place;
  there is no second report layout to maintain.
- Chromium-only output; a CLI filter, a forced landscape, custom paper,
  custom footer text, tagged PDF/accessibility and a pure-JS/hosted route remain
  out of slice 1. The browser print remains the filtered/landscape route. Later
  opt-in slices added Letter (`--pdf-format`), custom paper
  (`--pdf-paper`/`PdfOptions.paper` dimensions, resolved as B-030 in the 0.11.0
  `pdf-paper-size` slice) and custom footer text (`--pdf-footer`/
  `PdfOptions.footer`, resolved as B-022 in the 0.11.0 `pdf-footer-text`
  slice); the header/page-number items B-021/B-022 are resolved in 0.9.0 S18.
  The advisory PDF size warning resolved B-028 in the 0.11.0 `pdf-size-warning`
  slice through the shared `--max-size` threshold (default 10 MB); it adds no
  engine feature, flag, API/PdfOptions field or print-option change, and a hard
  cap, discard, abort or streaming remains unsupported. Opt-in
  `--pdf-tagged`/`PdfOptions.tagged` (B-027, resolved in the 0.11.0 `tagged-pdf`
  slice) produces Chromium best-effort tagged PDF structure on supported
  Playwright/Chromium versions with no silent untagged fallback and no PDF/UA or
  WCAG compliance claim; landscape is unscheduled.
- Playwright's default `chromiumSandbox: false` (`--no-sandbox`) stays the
  default so root/container CI works, with the launch config, options and bytes
  unchanged. The CSP and escaped attachment content remain the boundary;
  untrusted attachments belong in a container or VM. Opt-in `--pdf-sandbox` /
  `PdfOptions.chromiumSandbox: true` (B-029, resolved in the 0.11.0
  `pdf-os-sandbox` slice) enables the Chromium OS sandbox as defense-in-depth
  with no silent fallback: root lacks sandbox privileges and fails clearly, and a
  container needs a non-root user with Linux sandbox support (for example
  unprivileged user namespaces) and a permitting runtime policy; Windows/macOS
  use their OS sandbox. The Chromium headless shell package ships no SUID helper,
  and SUID-helper support is not verified or documented as available.
- No temporary HTML: `page.setContent` keeps report data out of the file system.
  The PDF can be large; the five-minute render deadline is overridable through
  `--pdf-timeout`/`timeoutMs` and the print volume limits apply.
- HTTP(S) subresources in caller HTML are aborted; inline data URIs render, so
  the offline claim stays true for arbitrary API input.
- A Playwright/Chromium upgrade can change PDF text metrics; the PDF e2e
  asserts validity, page count and the A4 MediaBox, not pixel equality. The
  peer version aligns with the dev browser and the lockfile.

## Alternatives considered

- **Chrome/Edge headless CLI:** no npm dependency, but Letter-only default, a
  local `file://` footer and harder cross-platform/CI control; rejected.
- **Puppeteer / puppeteer-core:** the same Chromium engine with a heavier
  package and a second browser install; Playwright is already the test engine;
  rejected.
- **PDFKit / pdf-lib / pdfmake:** a second report layout, font and image work,
  no print-CSS reuse and a large slice; rejected for #13c.
- **WeasyPrint / wkhtmltopdf:** an external system binary, not portable and
  against the npm-only baseline; rejected.
- **Print view only:** the current browser Save as PDF; kept as the zero-install
  route, but CI/headless PDF needs the engine.
- **A hosted PDF service:** violates the offline/no-telemetry baseline; rejected.

## References

- `docs/research/pdf-engine-options.md`
- `docs/PDF.md`
- `docs/adr/0005-server-rendered-shell.md`
- `docs/adr/0006-inline-attachments.md`
- The print section of `DESIGN.md`
- Issue #13, sub-slice #13c

