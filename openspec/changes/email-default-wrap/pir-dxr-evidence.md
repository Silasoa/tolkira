# PIR and DXR review evidence

Change: `email-default-wrap` (backlog **B-099**). Base: `main`, HEAD `034bdc2`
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
landed sibling option. This change is last; it rebases on all five landed
siblings and shares parity bundle pins (0.10.0 values are historical/indicative
only).

## Pre-implementation PIR + DXR review rounds (2026-12-31)

### PIR (Parity & Vision)

- **Initial: PASS**, with non-blocking notes:
  1. `docs/PRODUCT.md` byte claims wording.
  2. Doc-guard phrasing.
  3. Red primary assertions (word-internal break via Range/line rects, not
     merely heading height or wrapping at the space).
  4. `<style>`-stripping mail clients caveat.
- Author applied the notes.
- **Re-review: PASS.**

### DXR (Design & Integration)

- **Initial: FAIL — 4 blockers.**
  1. Metadata-enabled byte identity must mean emails rendering a non-empty
     metadata block (not merely `includeMetadata` enabled with empty/omitted
     metadata).
  2. Lost MODIFIED content caveats (typical/50-row wording) in the modified
     email-summary requirements.
  3. `docs/PRODUCT.md` missing from the updated surfaces.
  4. Unit matrix missing empty and all-passed cases.
- **Fix → re-review: PASS** (minor wording nits remain non-blocking).

## Validation (2026-12-31, base HEAD `034bdc2`)

- `openspec validate email-default-wrap --strict`: exit 0, `Change 'email-default-wrap' is valid`, zero warnings.
- `openspec validate --specs`: exit 0, totals 10 passed / 0 failed; only
  pre-existing long-requirement (>500 characters) warnings in unchanged main
  specs remain.

## Accepted non-blocking notes

- Minor wording nits from DXR re-review remain non-blocking.
- `<style>`-stripping mail clients are an accepted trade-off for the inline
  CSS wrap rule.
- The DejaVu/monospace pre-fix measurement belongs to the TDD-Red red-run
  (record measured per-engine overflow before the fix; fail on the pre-change
  tree and pass after).

## Maintainer spec approval pending

Maintainer spec approval pending. Product-rule decisions awaiting approval:

- Activate the B-099 trigger now and accept one intentional default-email byte
  change (about 27 UTF-8 bytes, measured at implementation) for metadata-free,
  metadata-off and empty/omitted-metadata default emails.
- Add the shared `h2{overflow-wrap:anywhere}` rule to the base email stylesheet
  for every email (all locales, metadata on/off, failed/all-passed/empty runs),
  replacing the metadata-only conditional emission so there is exactly one rule.
- Emails rendering a non-empty metadata block stay byte-identical for the same
  summary, options and clock.
- Re-pin only measured default-email byte/SHA pins and measured bundle/parity
  values under the existing +2% rule; all other surfaces stay unchanged.
- If the maintainer declines trigger activation, B-099 stays open and this
  change is not implemented. Remote tracking issue is optional (could be opened
  after IR review or the no-remote decision recorded in change evidence).
- Not approved yet; no task is ticked and no implementation starts before
  explicit approval.
