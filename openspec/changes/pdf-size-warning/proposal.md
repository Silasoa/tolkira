# Proposal

## Why

The optional `--pdf <file>` output has no PDF-specific size signal. The existing
report size warning (`--max-size <mb>`, default 10 MB) measures the report HTML,
not the produced PDF, and the PDF is buffered in memory before it is written. A
large suite produces a large PDF (about 670 A4 pages at 2,000 scenarios on the
maintainer's reference machine), which can exceed CI artifact, mail or memory
limits without any hint beyond the HTML warning. B-028 asks for a size cap,
warning or streaming; this change ships the advisory warning slice only, without
a hard cap, discard, compression redesign, streaming generation or new
dependency.

Spec status: approved 2027-01-01 as part of the six 0.11.0 "PDF delivery
controls" specs (PIR and DXR PASS recorded in `pir-dxr-evidence.md`); the
pre-implementation rebase on landed `pdf-paper-size` and `pdf-footer-text` is
complete.

Tracking issue: [#50](https://github.com/Silasoa/tolkira/issues/50) (opened
2027-01-01 after an independent IR review passed; labels `area:cli-api`,
`priority:p2`, `ready-for-agent`). GitHub issue #13 is closed provenance for
the PDF slice; `docs/BACKLOG.md` row B-028 is the open backlog item.

## What Changes

- Measure the produced PDF byte length after a successful PDF write and emit one
  plain English PDF size warning line on stderr when it is strictly above the
  existing `--max-size <mb>` threshold (default 10 MB, 1024² bytes per MB). The
  warning shows the actual size with the existing one-decimal MiB-as-MB format
  (`1,048,577 B` displays `1.0 MB` above a `1 MB` threshold even though the
  strict byte comparison is exact), the raw threshold and a reduction hint, and
  names no path.
- Reuse `--max-size` as the shared threshold for the report HTML warning and the
  new PDF size warning. The default, positive-number parsing and
  `Invalid --max-size` usage errors stay unchanged; no new flag, option, quiet
  mode or API field is added. Raising `--max-size` silences both size warnings;
  lowering it tightens both. `renderPdf` stays warning-free and returns bytes;
  callers can compare `byteLength` themselves. `--capabilities` stays schema 1
  byte-identical; its `defaults.reportWarnMb` key stays 10 and is documented as
  the shared default for both warnings.
- Keep the warning advisory only: no hard cap, abort, discard, compression,
  rewrite, exit-code change, stdout change or output-byte change. The PDF is
  written exactly as before; the warning adds one PDF size warning line to
  stderr and nothing else (other existing warning lines, such as the report HTML
  or skipped-attachment warning, may appear in the same run).
- Emit the warning in the existing post-write warning block after the report
  HTML size warning and before the skipped-attachment warning. The block runs
  after successful report/PDF/email/history writes and before
  `--ci-out`/index/manifest/stdout: an email or history write failure exits 1 and
  suppresses the PDF warning, while `--ci-out`/index/manifest failures occur
  after the warning block. The warning is plain English in every locale (CLI
  warnings stay English; no catalog key or client change).
- Update `--help` so the `--max-size` line states that the threshold covers the
  report or PDF, keeping the `--max-size <mb>` line in its existing Options
  block position and leaving every other line untouched, including every landed
  sibling PDF option line (`--pdf-format`, `--pdf-paper`, `--pdf-timeout`,
  `--pdf-header`, `--pdf-page-numbers`, `--pdf-footer`). Intentionally re-pin
  only `--help`/bare usage and the measured `dist/cli.js` bundle baseline; keep
  `--capabilities`, `--version` and API declarations unchanged.
  `--capabilities` stays schema-1 byte-identical and is not enumerated; its JSON
  example in `docs/AGENT-INTERFACE.md` stays byte-identical while the
  surrounding prose explains `reportWarnMb` now governs both warnings, and
  `--capabilities --max-size 5` keeps exiting 2 with the capabilities-alone
  message.
- Update the current documentation surfaces per design D4: `README.md`,
  `llms.txt`, `docs/README.md`, `docs/AGENT-SNIPPET.md`, `docs/PDF.md`,
  `docs/AGENT-INTERFACE.md`, `docs/LIMITATIONS.md`, `docs/PRODUCT.md`,
  `docs/ARCHITECTURE.md`, `DESIGN.md`, `docs/BACKLOG.md`,
  `docs/DROP-IN-VALIDATION.md` (host result), `docs/I18N.md` and
  `docs/adr/0007-optional-pdf-engine.md`; `GLOSSARY.md`; plus one
  `docs/CHANGELOG.md` `[Unreleased]` bullet. Historical changelog sections and
  `docs/research/**` are excluded. Preserve landed `pdf-paper-size` and
  `pdf-footer-text` wording and facts in every current-doc surface (custom
  paper, narrow-paper limits, literal footer caveat, 12 mm footer-row inset,
  header/page numbers, capabilities prose/byte-identical JSON example, resolved
  B-030/B-022 entries). Remove stale claims that the size warning only measures
  HTML, that `10 MB report warning is not a PDF size cap`, that there is no
  separate PDF size cap or no print-size statement applies, and update
  summary/glossary/ADR/README/llms/snippet lines per D4.
- Add focused CLI, warning-order, docs and API tests: mocked PDF renderer and
  deterministic synthetic PDF sizes for CLI tests, a deterministic muted/fake
  engine API test for `renderPdf` silence and options, per-document docs guards
  and stale-claim scan, plus the existing Chromium PDF tests. No large fixture
  or new dependency is needed; host rows 1–5 use pinned host inputs and the
  optional engine.

Out of scope: hard PDF size cap or abort; discarding, refusing or rewriting the
PDF; streaming/constant-memory PDF generation; PDF compression or image quality
changes; a separate `--pdf-max-size` flag or `PdfOptions` field; an API warning
stream or callback; a quiet/silent/disable flag; localizing CLI warnings or
adding catalog keys; changing the report HTML size warning or early input
warning; changing `--capabilities`, JSON summary, CI, email, history, manifest
or index; new dependencies.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `pdf-export`: ADDED `Warn when the PDF exceeds the advisory size threshold`
  (measurement, shared threshold/format/rounding/boundary, warning line,
  placement/suppression, advisory invariants, no-warning cases, silent API);
  ADDED `Document the advisory PDF size warning` (collective facts with
  per-document assignments); ADDED `Remove stale PDF size claims and record
  B-028` (stale-claim removal, B-028 resolution, changelog, capabilities
  example). No existing `pdf-export` requirement is modified: this change adds
  no PDF flag, so `Generate an opt-in PDF` and landed sibling options stay as
  they are.
- `cli-api`: ADDED `Share the size warning threshold with PDF output` (shared
  `--max-size`, `reportWarnMb` prose, help line placement/re-pin, no new
  flag/quiet mode/capability field); ADDED `Place the PDF size warning after the
  report warning` (ordered warnings, post-write block, suppression on email/
  history failure, streams/exit/locale invariants). No existing `cli-api`
  requirement is modified.

## Impact

- Code: `src/cli/execute.ts` (`writePdf` returns the written byte length; the
  existing post-write warning block emits the PDF warning) and `src/cli.ts`
  (`--max-size` help line only). `src/pdf.ts`, `src/cli/args.ts`,
  `src/cli/options.ts`, `src/cli/plan.ts`, `src/cli/capabilities.ts`,
  `src/cli/warnings.ts`, catalogs and the client bundle are untouched.
- Tests: new `test/cli/pdf-size-warning.test.ts`, new
  `test/cli/pdf-size-warning-order.test.ts` (focused `executePlan` order and
  suppression cases because `test/cli/cli-execute.test.ts` stays pinned at
  1,503 lines), new `test/pdf/pdf-size-warning-api.test.ts` and new
  `test/docs/pdf-size-warning-docs.test.ts`; intentional guard updates to
  `test/cli/cli-equivalence.test.ts` (help/bare usage bytes and SHA-256),
  `test/tooling/build-parity.test.ts` and `test/fixtures/build/parity.json`
  (measured `dist/cli.js` bundle baseline/ceiling only; declarations,
  capabilities, report hash and public hashes unchanged),
  `test/report/display-uri-hardening-s9.test.ts` (measured `dist/cli.js`
  ceiling pin only) and `test/docs/featureless-messages-docs-s8.test.ts`
  (`Last verified` date pin 2026-12-31 → 2027-01-01); existing doc guards
  otherwise intact.
- Pins/bytes: default report HTML, default email, JSON summary, CI, history,
  manifest, index, `--capabilities` (1,464 B schema 1, `fa405b04…`),
  `--version` (7 B, `dc24feb5…`) and API declarations stay equal to the
  measured implementation-start baseline at HEAD `615bf8a` after the landed
  siblings (`--help`/bare usage 3,922 B `401aa092…`; bundles `dist/cli.js`
  515,145 B, `dist/index.js` 440,425 B, compat 18,761/300 B; declaration
  manifest `6c30b2d7…`; report `eba3e404…`; 83/90/106 entries). `--help`/bare
  usage (the single `--max-size` line) and the `dist/cli.js` bundle size change
  intentionally and are re-pinned relative to that rebased baseline. No new
  runtime or dev dependency, no new source file, no catalog key and no schema
  bump.
- Sequence, shared files and rebase rule: implementation/archive order for all
  six 0.11.0 PDF-delivery siblings is `pdf-paper-size` → `pdf-footer-text` →
  `pdf-size-warning` → `pdf-os-sandbox` → `tagged-pdf` → `email-default-wrap`,
  never concurrent; all pin-changing changes are sequential. Shared files have
  one writer at a time (`src/pdf.ts`, `src/cli.ts`, `src/cli/args.ts`,
  `src/cli/options.ts`, `src/cli/plan.ts`, `src/cli/execute.ts`,
  `test/e2e/helpers.ts`, `test/cli/cli-equivalence.test.ts`, parity fixture/
  build-parity/display-uri/report-surfaces pins, `docs/PDF.md`,
  `docs/AGENT-INTERFACE.md`, `docs/LIMITATIONS.md`, `docs/BACKLOG.md`,
  `docs/DROP-IN-VALIDATION.md`, help/docs surfaces). This change is third; its
  docs/help text and parity plan have been rebased before implementation on the
  already-landed `pdf-paper-size` (B-030 guards: `--pdf-paper`, narrow-paper
  facts) and `pdf-footer-text` (B-022 guards: `--pdf-footer`, literal footer
  caveat, 12 mm footer-row inset) changes, preserving every landed sibling
  option/status, and it re-checks them before archive; no delta may drop a
  landed sibling option. The pre-change baseline is the tree measured at
  implementation start at HEAD `615bf8a` (recorded in
  `openspec/changes/pdf-size-warning/evidence.md`); 0.10.0 values quoted in
  this change are historical only. The parity updater baseline label keeps the
  `0.9.0` and `2b57000` tokens and follows the landed convention
  `pdf-size-warning over pdf-footer-text over pdf-paper custom paper on 0.10.0
  release on 0.9.0 baseline 2b57000`. Nothing here authorizes a version bump,
  tag, stage or publish.
- Review set: pre-implementation PIR + DXR; blind SCR, CR, DAR and STR plus
  triggered SEC, PCA and CMP. `npm run hygiene`, `npm run check` and
  `npm run test:e2e` must be green, and the DROP-IN print/PDF host rows 1–5 in
  `docs/DROP-IN-VALIDATION.md` apply (or a written approved exception for a
  narrower set).
