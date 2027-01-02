# Proposal

## Why

Tolkira's opt-in PDF export currently selects A4 by default or US Letter with
`--pdf-format letter` / `PdfOptions.format`. Backlog item B-030 still asks for
custom paper beyond A4 and Letter, for example labels, receipts, A5/A3 or wide
pages, because browser print is the only route for another sheet size today.
This change adds opt-in custom paper dimensions in millimetres while keeping
A4, Letter, margins, headers and page numbers unchanged. It is the first
candidate in the possible 0.11.0 "PDF delivery controls" minor and needs
maintainer spec approval before implementation.

Tracking issue: B-030 lives in `docs/BACKLOG.md` and links closed issue #13 as
provenance; no open remote tracking issue exists yet for this change. An issue
would be opened only after an independent IR review when the work is scheduled.
0.10.0 was released on 2026-12-31; no production code, version bump, tag or
publish is part of this proposal.

## What Changes

- Add opt-in CLI `--pdf-paper <width>x<height>` in millimetres and API
  `PdfOptions.paper?: { widthMm: number; heightMm: number }`. Both dimensions
  are positive decimals from 30 to 5000 mm with at most two decimals; values
  outside that shape or range exit 2 on the CLI or reject in the API before any
  input read, engine launch or write.
- Require `--pdf-paper` to be used with `--pdf`, like the other PDF-only
  options. Make it mutually exclusive with `--pdf-format` / `format`: combining
  both is a usage error naming both options, with no silent precedence.
- Use the validated dimensions as the paper size (width × height) so
  orientation follows the given values: `100x150` is portrait-shaped and
  `150x100` is landscape-shaped. Landscape is not added as a named option and
  remains unscheduled. Keep the existing 12 mm print CSS margins, print
  palette, page-number/header templates and Chromium-only offline behavior.
  Narrow custom pages (the 30 mm minimum leaves a 6 mm content box) may wrap or
  clip wide matrices and are a documented print/delivery limit, not a mobile
  report-layout target.
- Keep the default path unchanged: without the option, A4 (default) and Letter
  / `--pdf-format` produce the same Chromium print options and PDF bytes as
  before. `--pdf-paper` is opt-in, is not an output surface and adds no field
  to the summary, manifest, report, email or CI output.
- Keep `--capabilities` schema-1 byte-identical and do not enumerate
  `--pdf-paper` (the existing modifier precedent); `--help` and the docs own
  the flag. Add the docs updates and tests (unit, CLI, Chromium PDF MediaBox
  e2e, docs, declaration/parity/help pins and PDF DROP-IN host rows).
- No new runtime or dev dependency and no new public runtime export function.

Out of scope: a named landscape option (unscheduled), a named paper preset
registry, changing CSS page-size rules or the report content/layout/print
redesign, custom footer text (B-022), tagged PDF/accessibility (B-027), a PDF
size cap/streaming (B-028), the Chromium OS sandbox (B-029), new report UI or
catalog keys, new locales, compatibility-shim PDF/paper options, browser print
changes, a capabilities schema bump, and any version bump, changelog release
heading, tag, stage or publish decision.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `pdf-export`: ADDED `Select a custom PDF paper size`; MODIFIED `Generate an
  opt-in PDF`, `State the PDF content limits`, `Keep the PDF A4 and
  header-free` and `Keep the PDF API small` so opt-in custom paper dimensions
  are supported while default A4, Letter, margins, header and page-number
  behavior stay unchanged and later PDF options remain additive.
- `cli-api`: ADDED `Add the PDF paper size option`; MODIFIED `Expose renderPdf`
  for `PdfOptions.paper`, its validation and its mutual exclusion with
  `format`, and `Keep default outputs and opt-in boundaries` so the opt-in flag
  inventory includes `--pdf-paper`.

## Impact

- Code: `src/pdf.ts`, `src/cli/args.ts`, `src/cli/options.ts`,
  `src/cli/plan.ts`, `src/cli/execute.ts`, `src/cli.ts`.
  `src/cli/capabilities.ts`, `src/index.ts` exports, report renderer, CSS,
  catalogs, email, summary/CI/manifest/index and compat shim stay unchanged.
- Tests: new `test/pdf/pdf-paper.test.ts`,
  `test/cli/pdf-paper-cli.test.ts`, `test/docs/pdf-paper-docs.test.ts` and
  focused Chromium e2e coverage (`test/e2e/pdf-paper.spec.ts` or an extension
  of `test/e2e/pdf.spec.ts` within its 600-line soft budget), plus the e2e
  `writePdf` helper's optional paper argument. Existing PDF S17/S18,
  capabilities, default report/summary/email/CI and characterization pins stay
  equal to the measured pre-change baseline. Intentional updates are limited to
  `--help`/bare usage, `dist/pdf.d.ts`, `dist/cli/{args,options,plan}.d.ts`,
  bundle sizes, the declaration manifest and the build-parity fixture/tests.
  `dist/index.d.ts` only re-exports `PdfOptions` and stays byte-identical;
  `EXPECTED_PUBLIC_HASHES['dist/index.d.ts']`, compat declarations,
  `test/tooling/report-surfaces.test.ts` and the
  `test/report/display-uri-hardening-s9.test.ts` public hash stay at baseline
  unless measured otherwise. That display-uri test is at its 2069/2069
  `overLimit` pin and is updated in place, line-neutral, only if needed.
- Dependencies/tooling: none added or changed; no new source module, script,
  asset or fixture.
- Docs (current-state surfaces; historical `docs/CHANGELOG.md` sections and
  `docs/research/**` excluded): `README.md`, `llms.txt`, `docs/README.md`,
  `docs/AGENT-SNIPPET.md`, `docs/PDF.md`, `docs/AGENT-INTERFACE.md` (including
  the PDF option table and `renderPdf` option lists), `docs/LIMITATIONS.md`,
  `docs/PRODUCT.md`, `docs/ARCHITECTURE.md`, `docs/COMPATIBILITY.md`,
  `DESIGN.md`, `docs/BACKLOG.md` (resolve B-030), `docs/DROP-IN-VALIDATION.md`
  (new PDF host-row record), `docs/I18N.md` (review; no PDF catalog keys
  expected), `docs/adr/0007-optional-pdf-engine.md` (record the later opt-in
  slice) and `GLOSSARY.md` (review). `docs/CHANGELOG.md` gets an `[Unreleased]`
  bullet only if the coordinator requests it.
- Byte/parity impact: relative to the measured pre-change baseline at
  implementation start, default A4 and Letter PDF print options/bytes, report
  HTML/JSON/email/CI/history/manifest/index bytes and `--capabilities` stay
  byte-identical; only opted-in `--pdf-paper`/`paper` PDFs change page size and
  pagination. Help, declarations, bundles and parity pins are re-pinned
  deliberately after measurement under the existing +2% bundle rule.
- Sequence, single writer and rebase: canonical implementation/archive order
  for all six 0.11.0 PDF-delivery changes is `pdf-paper-size` →
  `pdf-footer-text` → `pdf-size-warning` → `pdf-os-sandbox` → `tagged-pdf` →
  `email-default-wrap`, never concurrent; all pin-changing changes are
  sequential. Shared files have a single writer at a time (`src/pdf.ts`,
  `src/cli.ts`, `src/cli/args.ts`, `src/cli/options.ts`, `src/cli/plan.ts`,
  `src/cli/execute.ts`, `test/e2e/helpers.ts`,
  `test/cli/cli-equivalence.test.ts`, parity fixture/build-parity/display-uri/
  report-surfaces pins, `docs/PDF.md`, `docs/AGENT-INTERFACE.md`,
  `docs/LIMITATIONS.md`, `docs/BACKLOG.md`, `docs/DROP-IN-VALIDATION.md`,
  help/docs surfaces). Later changes rebase their MODIFIED requirement blocks,
  docs/help text and parity pins on already-landed sibling changes before
  implementation and before archive, preserving every landed sibling
  option/requirement/status and removing stale "custom paper
  unsupported"/"only deviations" claims; never archive a delta that drops a
  landed sibling option. Measure the pre-change tree at implementation start;
  0.10.0 values are historical/indicative only.
- Verification: `npm run hygiene`, `npm run check`, `npm run test:e2e`
  (Chromium, Firefox, WebKit; Chromium PDF assertions), `npm run package:check`,
  the relevant PDF rows of `docs/DROP-IN-VALIDATION.md` (or a written approved
  exception), PIR + DXR before code and SCR, CR, DAR, STR plus triggered SEC,
  PCA and CMP reviews after implementation. UXR is recorded as not triggered
  (no report shell/CSS/mobile UI change; narrow custom paper is a documented
  print/delivery limit).
