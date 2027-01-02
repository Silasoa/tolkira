# Proposal

## Why

B-022 in `docs/BACKLOG.md` keeps custom PDF footer text open after 0.9.0/S18
shipped fixed language-neutral page numbers (`--pdf-page-numbers` /
`PdfOptions.pageNumbers`). Teams using the opt-in PDF as a delivery artifact
need a short literal identifier in the footer (for example a build, branch,
environment or "Confidential" label), while browser headers/footers must stay
off because the browser footer can print a local `file://` path or page URL.
This change adds opt-in literal PDF footer text that is sanitized and escaped
without turning on browser chrome or template expansion, and without changing
any default output. The sibling `pdf-paper-size` change (B-030) landed first
with opt-in `--pdf-paper`/`PdfOptions.paper`; this change preserves those
options, their validation/conflict behavior, narrow-paper facts and pins.

Tracking issue: [#49](https://github.com/Silasoa/tolkira/issues/49) (opened
2027-01-01 after an independent IR review passed; labels `area:cli-api`,
`priority:p2`, `ready-for-agent`). The intake entry is B-022 in
`docs/BACKLOG.md`; issue #13 is grouped provenance for the email/PDF work.
This change was prepared on 2026-12-31 and
its specs were approved by the maintainer on 2027-01-01 (card
`spec-approval-011`, "Alle 6 Specs freigeben (Empfohlen)") for the 0.11.0 "PDF
delivery controls" minor; no version bump or release decision is made here.

## What Changes

- Add `--pdf-footer <text>` (CLI, requires `--pdf`, off by default) and
  `PdfOptions.footer?: string` (API, absent/off by default) as opt-in PDF-only
  literal footer text. A defined non-string API value rejects before rendering;
  a missing CLI value or use without `--pdf` exits 2 before reads or writes.
  A bare missing value exits 2 naming `--pdf-footer` even with `--help` or
  `--version`; value-bearing `--help --pdf-footer x`/`=` and `--version
  --pdf-footer x`/`=` keep precedence. Footer options compose additively with
  landed `--pdf-paper`/`PdfOptions.paper` and existing format/header/page-number
  options.
- Sanitize footer text with the same header-title sanitize/cap/escape rules
  (not its empty-enablement behavior; see below): strip ANSI/OSC, control and
  bidi characters, collapse tabs, newlines and repeated whitespace to single
  spaces and trim; keep the first 200 Unicode code points and append an
  ellipsis when longer (never splitting a surrogate pair); HTML-escape and
  harden the Chromium footer template. Non-ASCII Unicode stays literal UTF-8
  text. Empty, whitespace-only or sanitized-empty input is treated as footer
  off (no footer text, default options unchanged), while existing
  `--pdf-header --title ''` still enables an empty header.
- Footer text is literal only: no `${...}`, `{...}`, `%...` or other
  placeholder/template expansion, and user markup never becomes a Chromium
  `pageNumber`/`totalPages` placeholder. Only Tolkira adds those Chromium page
  number spans when `--pdf-page-numbers`/`pageNumbers` is enabled. No catalog
  key is added and the footer text renders the same in every locale.
- Composition: footer text alone shows a centered 8px footer with only that
  text; page numbers alone keep the existing centered `pageNumber` /
  `totalPages` footer unchanged; both use one full-width 8px flex row inset
  12 mm left and right (`width:100%;box-sizing:border-box;padding:0 12mm`) with
  the footer text left (`min-width:0`/`overflow-wrap:anywhere`) and the unbroken
  page-number spans right (`flex:none`/`white-space:nowrap`), so the template
  regions do not overlap and stay inside the 12 mm print margins on A4/Letter.
  Chromium renders footer templates at the paper width, so very long or wide
  text may wrap and extend upward into page content, and narrow custom paper
  from the landed sibling `pdf-paper-size` (for example 30 mm width) may clip
  or overflow footer text while unbroken page numbers clip/overflow rather than
  wrap; this is an accepted limit, checked in UXR/evidence. The header stays
  independent (title only). Tolkira auto-adds no title, URL, date, local path
  or report title; caller-supplied footer text is literal after
  sanitization/escaping (including any path/URL/date/secret in it) and is not
  path-redacted; keep footer text short.
  Opt-in defaults stay unchanged: without footer text and without other chrome
  options the print options stay identical (deterministic fake-engine bytes
  equal the baseline; Chromium e2e compares text/page shape, not raw PDF
  hashes).
- Update current-state docs (including `README.md`, `llms.txt`,
  `docs/README.md`, `docs/AGENT-SNIPPET.md`, `docs/PDF.md`,
  `docs/AGENT-INTERFACE.md` incl. its renderPdf option table,
  `docs/LIMITATIONS.md`, `docs/PRODUCT.md`, `docs/ARCHITECTURE.md`, `DESIGN.md`,
  `docs/CI.md`, `docs/COMPATIBILITY.md`, `SECURITY.md`,
  `docs/adr/0007-optional-pdf-engine.md`, `docs/BACKLOG.md`,
  `docs/DROP-IN-VALIDATION.md`, `docs/I18N.md` if relevant and `GLOSSARY.md`);
  preserve landed sibling PDF options (including `--pdf-paper`/
  `PdfOptions.paper` wording, validation/conflict and narrow-paper facts) and
  exclude historical `docs/CHANGELOG.md` sections and `docs/research/**` from
  stale-wording assertions. `--capabilities` stays schema-1 byte-identical and
  does not enumerate `--pdf-footer` (it is a modifier, like the other opt-in
  modifiers); `--capabilities --pdf-footer` exits 2.
- Tests cover sanitization/cap/Unicode/injection boundary tables, CLI
  validation/help/plan forwarding, API/CLI parity, default byte/option
  invariants, documentation/pin alignment and Chromium PDF e2e footer
  assertions (footer alone, page numbers alone unchanged, both composed,
  empty). Public declaration/parity/manifest pins are handled in tasks only
  where measured. The feature is implemented and fixer/gate-checked in local
  commits `c212831`, `0b23efb`, `435d90c` (implementation), `6ac43fa`,
  `3d1ee38`, `a4968a5` and `47c11f0` (fixer, host re-check, full gate); no
  release action is taken.

Out of scope: placeholders/templates or format tokens, custom page-number
format or separators, browser print headers/footers, footer text in the HTML
report, email, CI, JSON summary, history, manifest or index, automatic
title/date/URL/path in the PDF header or footer, logo/Trends in PDF-only runs,
changes to landed custom paper (`--pdf-paper`/`PdfOptions.paper`, delivered by
sibling `pdf-paper-size`) or a named landscape option (landscape remains
unscheduled), tagged PDF, PDF size caps, Chromium sandbox changes, new catalog
keys/locales, a capabilities schema bump, a compatibility-shim option, a new
runtime/dev dependency, and version/tag/stage/publish decisions.

## Coordination and Delivery Sequence

Canonical decisions for all six 0.11.0 PDF-delivery siblings:
implementation and archive order is `pdf-paper-size` -> `pdf-footer-text` ->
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
status and never archiving a delta that drops a landed sibling option. This
change has completed its pre-implementation rebase on landed `pdf-paper-size`
(recorded in `pir-dxr-evidence.md`). Canonical current-doc surfaces touched by
this change are listed in Impact; historical `docs/CHANGELOG.md` sections and
`docs/research/**` are excluded from stale-wording assertions.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `pdf-export`: MODIFIED `Generate an opt-in PDF`, `State the PDF content
  limits`, `Keep the PDF A4 and header-free`, `Add optional PDF header title
  and page numbers` and `Keep the PDF API small`; ADDED `Add optional PDF
  footer text`.
- `cli-api`: MODIFIED `Expose renderPdf`; ADDED `Add the PDF footer text
  option`.
- `test-infrastructure`: ADDED `Pin the PDF footer text declarations and parity
  surfaces`.

## Impact

- Product surfaces: the opt-in Chromium PDF `footerTemplate` only; `--help`
  gains one option line; public `PdfOptions` gains `footer?: string`; docs and
  the `[Unreleased]` changelog describe it. Default report HTML, JSON summary,
  CI, email, history, manifest, index, default PDF print options (and
  deterministic fake-engine bytes), `--capabilities` and existing
  header-only/page-number-only outputs stay unchanged; Chromium PDF e2e
  compares text and page shape because raw PDF hashes are not deterministic.
  Footer text is capped to the header rule (first 200 code points plus `…` when
  longer); Chromium renders footer templates at the paper width, so very long
  or wide text may wrap and extend upward into page content, and narrow custom
  paper from landed `pdf-paper-size` may clip or overflow footer text and
  unbroken page numbers, so keep it short. Landed sibling `--pdf-paper`/`PdfOptions.paper` defaults,
  validation/conflict behavior, orientation and narrow-paper wording remain
  unchanged.
- Byte/parity impact: measured expected declaration changes (`dist/pdf.d.ts`
  declaring `footer?: string` and measured CLI option/plan declarations),
  declaration manifest hash and measured `dist/cli.js`/`dist/index.js` bundle
  sizes within the existing +2% ceiling rule; help/usage pins and added
  tests/docs change, rebased on the landed `pdf-paper-size` help/parity pins
  measured in `baseline-evidence.md` and preserving those sibling pins.
  `dist/index.d.ts` (re-exporting `PdfOptions` by name), compat
  declarations, declaration/dist/tarball counts, report hash, shared report
  assets, default outputs and capabilities bytes/SHA stay equal to the measured
  pre-change baseline at implementation start. The parity baseline label is
  coordinator-approved, keeps `0.9.0`/`2b57000` tokens and is rebased on landed
  siblings (for example `pdf-footer-text over pdf-paper custom paper on 0.10.0
  release on 0.9.0 baseline 2b57000`). No `package.json`, lockfile or dependency
  change and no new source/tarball file.
- Verification: pre-implementation PIR + DXR; TDD-Red then implementer;
  `npm run hygiene`, `npm run check`, `npm run test:e2e` and `npm run
  package:check`; Chromium PDF e2e; DROP-IN PDF host rows 1–5 (or a written
  approved exception); CMP parity comparison; blind SCR, CR, DAR and STR plus
  triggered SEC, UXR and CMP, with a PCA decision or run; ILA and PSA not
  triggered (no catalog, UI-copy or prompt changes); a failing review spawns a
  separate fixer. Specs approved by the maintainer on 2027-01-01 (card
  `spec-approval-011`) for the 0.11.0 "PDF delivery controls" minor; tracking
  issue #49 is opened, tasks 1–4 are complete (implementation committed in
  `c212831`, `0b23efb` and `435d90c`), task 5.1 full gate is recorded in
  `evidence.md` at `47c11f0`, task 5.2 host rows are complete with the current
  inset re-check at `a4968a5` (superseding the pre-inset `a91dd95` record), and
  tasks 5.3/5.4 remain open, with no release or version action taken.
