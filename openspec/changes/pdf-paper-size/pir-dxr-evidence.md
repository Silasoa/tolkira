# PIR and DXR review evidence

Change: `pdf-paper-size` (backlog **B-030**). Base: `main`, HEAD `034bdc2`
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
landed sibling option. This change is first; the pre-change baseline is measured
at implementation start (0.10.0 values are historical/indicative only).

## Pre-implementation PIR + DXR review rounds (2026-12-31)

### PIR (Parity & Vision)

- **Initial: FAIL — 3 blockers.**
  1. Wrong `dist/index.d.ts` declaration expectation. Fixed: only
     `dist/pdf.d.ts` and the CLI declarations (`dist/cli/{args,options,plan}.d.ts`)
     change; `dist/index.d.ts` only re-exports `PdfOptions` and stays
     byte-identical.
  2. Sibling spec conflicts. Fixed: canonical six-change sequence,
     single-writer and pre-implementation/pre-archive rebase rule plus additive
     requirement wording and opt-in flag inventory.
  3. CLI missing-value/help precedence taxonomy. Fixed: parse-time missing or
     ambiguous values and bare `--help --pdf-paper` exit 2 via `parseArgs`;
     value-bearing `--help`/`--version` forms keep precedence; value errors are
     scoped to `parsePdfPaper`.
- **Re-review: PASS.**

### DXR (Design & Integration)

- **Initial: FAIL — 4 blockers.**
  1. Declaration surface.
  2. Shared-file sequence/rebase/inventory.
  3. Help line placement: `--pdf-paper` help line immediately after
     `--pdf-format` so S17 first-line guards keep matching the format line.
  4. CLI taxonomy including equals-form `--pdf-paper=-100x150` versus ambiguous
     space-form `--pdf-paper -100x150`.
- Initial notes fixed as well.
- **Re-review: FAIL — 1 blocker.** Parse-time stderr wording: full `runCli`
  stderr appends `USAGE`, which contains the `--pdf-paper` help line with bounds
  wording; absence of syntax/bounds wording is scoped to the `parseArgs`/
  `planCli` error message and the first `tolkira:` stderr line. A Chromium-only
  literal note was also recorded.
- **Fix and re-review: PASS.**

## Validation (2026-12-31, base HEAD `034bdc2`)

- `openspec validate pdf-paper-size --strict`: exit 0, `Change 'pdf-paper-size' is valid`, zero warnings.
- `openspec validate --specs`: exit 0, totals 10 passed / 0 failed; only
  pre-existing long-requirement (>500 characters) warnings in unchanged main
  specs remain.

## Accepted non-blocking notes

- The 5000 mm upper paper boundary is a validation/mapping boundary covered in
  unit tests (exact `'5000mm'` string), not rendered in e2e.
- Chromium-only PDF engine wording matches the existing docs guard.
- Narrow custom paper (30 mm minimum leaves a 6 mm content box) may wrap or clip
  wide matrices; documented as a print/delivery limit, not a mobile layout
  target; UXR recorded as not triggered.

## Maintainer spec approval pending

Maintainer spec approval pending. Product-rule decisions awaiting approval:

- CLI `--pdf-paper <width>x<height>` in millimetres: 30–5000 mm per dimension,
  at most two decimals, lowercase `x`, requires `--pdf`, mutually exclusive with
  `--pdf-format` (exit 2, no silent precedence).
- API `PdfOptions.paper?: { widthMm: number; heightMm: number }` with the same
  bounds/precision and conflict validation before input read, engine launch or
  write.
- Dimensions are used as given so orientation follows width × height; no named
  landscape option (remains unscheduled).
- Default A4/Letter print options and PDF bytes, default report/summary/email/
  CI/history/manifest/index bytes and `--capabilities` schema-1 bytes stay
  unchanged; `--pdf-paper` is a documented modifier not enumerated in
  capabilities.
- B-030 is resolved by this change; docs record the narrow-paper wrap/clip
  limit.
- Canonical six-change order and single-writer/rebase rules.
- Not approved yet; no task is ticked and no implementation starts before
  explicit approval.
