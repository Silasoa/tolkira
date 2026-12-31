# PIR and DXR review evidence

Change: `pdf-footer-text` (backlog **B-022**). Base: `main`, HEAD `034bdc2`
(`docs(release): record 0.10.0 live release and verification (#42)`), clean
tracked tree. This folder is untracked planning work; no production code exists
and no task in `tasks.md` is ticked.

## Canonical 0.11.0 sequence and single-writer rule

Implementation and archive order for all six 0.11.0 PDF-delivery changes is
`pdf-paper-size` → `pdf-footer-text` → `pdf-size-warning` → `pdf-os-sandbox` →
`tagged-pdf` → `email-default-wrap`, never concurrent; all pin-changing changes
are sequential. Shared files have one writer at a time (`src/pdf.ts`,
`src/cli.ts`, `src/cli/args.ts`, `src/cli/options.ts`, `src/cli/plan.ts`,
`src/cli/execute.ts`, `test/e2e/helpers.ts`, `test/cli/cli-equivalence.test.ts`,
parity fixture/build-parity/display-uri/report-surfaces pins, `docs/PDF.md`,
`docs/AGENT-INTERFACE.md`, `docs/LIMITATIONS.md`, `docs/BACKLOG.md`,
`docs/DROP-IN-VALIDATION.md`, help/docs surfaces). Each later change rebases its
MODIFIED requirement blocks, docs/help text and parity pins on already-landed
siblings before implementation and before archive, preserving every landed
sibling option/requirement/status and never archiving a delta that drops a
landed sibling option. This change is second; it rebases on
`pdf-paper-size` when landed (0.10.0 values are historical/indicative only).

## Pre-implementation PIR + DXR review rounds (2026-12-31)

### PIR (Parity & Vision)

- **Initial: FAIL — 4 blockers.**
  1. Sibling delta conflicts and option lists.
  2. Impossible bare `--help --pdf-footer` precedence claim; fixed by the
     parse-time taxonomy (bare missing-value forms exit 2 through `parseArgs`;
     only value-bearing forms keep help/version precedence).
  3. Stale docs surfaces (`llms.txt`, ADR 0007, `docs/AGENT-INTERFACE.md` and
     other canonical current docs).
  4. Unconditional "both visible without overlap" overclaim; replaced by the
     flex text-left/page-number-right structural guarantee with accepted
     wrapping/clipping limits for long/wide text and narrow paper.
- **Re-review: PASS.**

### DXR (Design & Integration)

- **Initial: FAIL — 4 blockers.**
  1. Help precedence (`--help`/`--version` with bare `--pdf-footer`).
  2. Sibling deltas plus a hardcoded baseline label.
  3. Narrow 30 mm paper overlap/wrapping limit.
  4. Stale docs surfaces.
- Initial notes fixed as well.
- **Re-review: PASS.**

## Validation (2026-12-31, base HEAD `034bdc2`)

- `openspec validate pdf-footer-text --strict`: exit 0, `Change 'pdf-footer-text' is valid`, zero warnings.
- `openspec validate --specs`: exit 0, totals 10 passed / 0 failed; only
  pre-existing long-requirement (>500 characters) warnings in unchanged main
  specs remain.

## Accepted non-blocking notes

- Header-vs-footer empty-enablement contrast is documented: sanitized-empty
  footer text means footer off and leaves default options unchanged, while
  existing `--pdf-header --title ''` still enables `displayHeaderFooter: true`
  with an empty header.
- The flex template guarantees text-left/page-number-right separation, not
  universal visibility: very long/wide footer text and narrow custom paper (for
  example 30 mm width = 6 mm content) may wrap or clip inside Chromium's fixed
  footer area; accepted limit checked in UXR/evidence.
- Chrome/Chromium footer bytes are not byte-deterministic; default byte identity
  is pinned on print options and deterministic fake-engine bytes, while e2e
  checks extracted text, page numbers and shape.

## Maintainer spec approval pending

Maintainer spec approval pending. Product-rule decisions awaiting approval:

- CLI `--pdf-footer <text>` (requires `--pdf`, off by default) and API
  `PdfOptions.footer?: string` as opt-in literal footer text; literal only, no
  placeholders/template expansion.
- Sanitizer parity with the header title: ANSI/OSC/control/bidi stripping,
  whitespace collapse, first 200 Unicode code points plus `…` when longer
  (surrogate-safe), HTML escape and template hardening; non-ASCII stays literal
  UTF-8.
- Sanitized-empty, whitespace-only or empty input means footer off (default
  print options unchanged), differing from the header's empty-enablement
  behavior.
- Composition layout: footer text alone centered 8px; page numbers alone keep
  the existing centered footer unchanged; both use a full-width flex row with
  text left (`min-width:0`, `overflow-wrap:anywhere`) and unbroken page numbers
  right (`flex:none`, `white-space:nowrap`).
- Narrow-paper and long/wide text clipping/wrapping inside the fixed footer area
  is an accepted limit; header remains independent (title only); no title, URL,
  date or local path auto-added.
- `--capabilities` stays schema-1 byte-identical and does not enumerate
  `--pdf-footer`.
- Not approved yet; no task is ticked and no implementation starts before
  explicit approval.
