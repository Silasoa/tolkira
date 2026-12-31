# PIR and DXR review evidence

Change: `pdf-size-warning` (backlog **B-028**). Base: `main`, HEAD `034bdc2`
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
landed sibling option. This change is third; it rebases on `pdf-paper-size` and
`pdf-footer-text` when landed (0.10.0 values are historical/indicative only).

## Pre-implementation PIR + DXR review rounds (2026-12-31)

### PIR (Parity & Vision)

- **Initial: FAIL — 2 blockers.**
  1. Docs requirement demanded all facts in all six docs instead of the D4
     per-document assignments. Fixed: revised to per-document facts.
  2. "Exactly one line" stderr wording conflicted with other warnings in the
     same run. Fixed: asserts exactly one PDF size warning line, not that stderr
     has only one line.
- **Re-review: PASS.**

### DXR (Design & Integration)

- **Initial: FAIL — 5 blockers.**
  1. Host stderr single-line assertion versus report HTML warning order. Fixed:
     ordered warning lines (report HTML warning, then PDF warning, then
     skipped-attachment warning), never a single stderr line.
  2. Host PDF "byte-identical" contradiction with non-deterministic Chromium
     output. Fixed: real-engine host runs compare shape/page count/MediaBox/byte
     length/default options; byte-identical assertions are limited to mocked/
     fake-engine unit tests.
  3. DROP-IN scope rows 1–5. Fixed: all five print/PDF host rows apply.
  4. Missing API-silence muted-engine test. Fixed: added deterministic
     muted-fake-engine API test asserting `renderPdf` returns bytes with no
     stdout/stderr, no warning and no file write.
  5. Warning after email/history failure qualification. Fixed: document and test
     that email/history write failure exits 1 and suppresses the PDF warning,
     while `--ci-out`/index/manifest failures occur after the warning block.
- Initial notes fixed as well.
- **Re-review: PASS.**

## Validation (2026-12-31, base HEAD `034bdc2`)

- `openspec validate pdf-size-warning --strict`: exit 0, `Change 'pdf-size-warning' is valid`, zero warnings.
- `openspec validate --specs`: exit 0, totals 10 passed / 0 failed; only
  pre-existing long-requirement (>500 characters) warnings in unchanged main
  specs remain.

## Accepted non-blocking notes

- DXR accepted the dist-guard/test skip-without-dist pattern: tests skip
  gracefully when `dist/` has not been built; and the historical B-019 exclusion
  is respected.
- `--capabilities` stays schema-1 byte-identical (1,464 B at 0.10.0, indicative
  only); its `reportWarnMb` key stays 10 and prose describes it as the shared
  default for both report and PDF warnings.
- One-decimal MiB-as-MB display rounding can show `1.0 MB` for a 1,048,577-byte
  PDF above a `1 MB` threshold while the strict byte comparison is exact;
  documented and tested.

## Maintainer spec approval pending

Maintainer spec approval pending. Product-rule decisions awaiting approval:

- Reuse the existing shared `--max-size <mb>` option (default 10 MB, 1024² bytes
  per MB) as the threshold for both the report HTML warning and the new PDF size
  warning; no new flag, API field or quiet mode.
- Advisory stderr warning only: fires when the successfully written PDF's exact
  byte length is strictly above the threshold; no hard cap, abort, discard,
  discard/compression/rewrite, streaming, exit-code, stdout or output-byte
  change; PDF is written exactly as before.
- Warning line placement in the post-write block after the report HTML size
  warning and before the skipped-attachment warning, plain English in every
  locale, no path; `renderPdf` stays warning-free and returns bytes.
- Per-document documentation assignments in D4 and intentional `--help` /
  `dist/cli.js` parity re-pins after rebasing on landed sibling changes.
- B-028 resolved as the advisory warning slice; hard cap/streaming remain
  unsupported.
- Not approved yet; no task is ticked and no implementation starts before
  explicit approval.
