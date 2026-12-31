# PIR and DXR review evidence

Change: `tagged-pdf` (backlog **B-027**). Base: `main`, HEAD `034bdc2`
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
landed sibling option. This change is fifth; it rebases on the four earlier PDF
siblings when landed (0.10.0 values are historical/indicative only).

## Pre-implementation PIR + DXR review rounds (2026-12-31)

### PIR (Parity & Vision)

- **Initial: FAIL — 4 blockers.**
  1. Help non-claim contradiction (the short `--help` line versus the full
     non-claim set).
  2. Real-Chromium byte-identity requirement was impossible; fixed to
     fake/mocked-engine byte identity and real-engine shape/markers/pages/
     MediaBox/text/images parity, not cross-run hashes.
  3. Sibling conflicts and stale backlog wording.
  4. `llms.txt` (packed docs surface) omitted.
- **Fix → re-review: FAIL — 2 blockers.**
  1. A parity scenario combined mutually exclusive `--pdf-format` and
     `--pdf-paper`.
  2. Wrong helper bucket words for `test/e2e/helpers.ts`.
- **Fix → re-review: PASS.**

### DXR (Design & Integration)

- **Initial: FAIL — 5 blockers.**
  1. Sibling MODIFIED overwrite (requirement blocks not additively rebased).
  2. Shared helper coupling plus `writePdf` `!tagged` guard.
  3. Help scope (short line only; full non-claim set in primary docs).
  4. `llms.txt` omitted.
  5. B-027 resolution timing (recorded resolved in branch; coordinator updates
     tracking issue/archive after merge/approval).
- Initial notes fixed as well.
- **Fix → re-review: FAIL — 1 blocker.** `package-pdf.test.ts` cannot assert
  tagged/CLI/help; the new tests own their assertions and the file stays
  unchanged.
- **Fix → re-review: PASS.**

## Validation (2026-12-31, base HEAD `034bdc2`)

- `openspec validate tagged-pdf --strict`: exit 0, `Change 'tagged-pdf' is valid`, zero warnings.
- `openspec validate --specs`: exit 0, totals 10 passed / 0 failed; only
  pre-existing long-requirement (>500 characters) warnings in unchanged main
  specs remain.

## Accepted non-blocking notes

- The manual reading-order/screen-reader spot-check (recording host, engine
  version, reader/tool, observations and residual limits) remains a required
  implementation/gate task; if no screen reader is available, record that
  honestly and make no screen-reader claim.
- Tagged size growth is documented from probes (+16.7% synthetic, +27.0%
  report HTML); larger tagged PDFs can trigger the landed advisory `--max-size`
  warning; no new cap, compression or fallback.
- An engine that accepts but ignores `tagged` is not runtime-detected; tests
  assert core structure markers and parity, not exact tag lists/counts/sizes.
- UXR trigger decision is recorded (structure-only with visual/page/MediaBox/
  text/image parity or an explicit accepted rationale); B-027 tracking issue/IR
  is required before implementation.

## Maintainer spec approval pending

Maintainer spec approval pending. Product-rule decisions awaiting approval:

- Opt-in CLI `--pdf-tagged` (boolean, off by default, requires `--pdf`) and API
  `PdfOptions.tagged?: boolean` (default `false`), mapped to Chromium
  `page.pdf` `tagged: true`, aligned with Chromium's `tagged` option.
- Best-effort tagged structure only, with no PDF/UA, WCAG, Section 508 or other
  accessibility compliance claim; no guarantee of reading order, alt text,
  headings/lists/tables/links/attachments or screen-reader behavior; report HTML
  markup is not remediated; no bookmarks/outline or dependency added.
- Off/omitted/false keeps existing print options and default bytes unchanged
  (mocked/fake-engine byte identity; real Chromium compared by shape/markers/
  pages/MediaBox/text/images); no silent fallback to untagged on engine failure.
- Manual reading-order/screen-reader spot-check pending as a required gate-time
  evidence task.
- `--capabilities` stays schema-1 byte-identical and does not enumerate
  `--pdf-tagged`; short help line only; full non-claim set in `docs/PDF.md`,
  `docs/LIMITATIONS.md` and `docs/AGENT-INTERFACE.md`; `llms.txt` included.
- B-027 recorded resolved in the branch with evidence; coordinator updates
  tracking issue/archive after merge/approval; 0.11.0 release scope/timing is a
  separate decision.
- Not approved yet; no task is ticked and no implementation starts before
  explicit approval.
