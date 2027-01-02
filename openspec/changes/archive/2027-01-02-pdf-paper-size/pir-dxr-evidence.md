# PIR and DXR review evidence

Change: `pdf-paper-size` (backlog **B-030**). Base: `main`, HEAD `034bdc2`
(`docs(release): record 0.10.0 live release and verification (#42)`), clean
tracked tree. At review time this folder was untracked planning work; no
production code exists and no implementation task (2.x+) is ticked. Maintainer
approval and coordinator prep are recorded below (`HEAD b83db13`).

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

## Maintainer spec approval (2027-01-01)

Maintainer spec approval was recorded before implementation:

- Date: **2027-01-01**.
- Card: `spec-approval-011` ("Specs für 0.11.0 freigeben?").
- Selected option: **"Alle 6 Specs freigeben (Empfohlen)"**.
- Approved for implementation: decisions **D1–D6** of this change — CLI/API
  shapes (`--pdf-paper <width>x<height>` and
  `PdfOptions.paper?: { widthMm: number; heightMm: number }`); 30–5000 mm per
  dimension with at most two decimals and lowercase `x`; parse-time vs
  value-error taxonomy; format conflict semantics (`--pdf-paper` requires
  `--pdf`, is mutually exclusive with `--pdf-format`/`format`, exit 2, no
  silent precedence); orientation/landscape boundary (dimensions used as given
  so orientation follows width × height; no named landscape option, remains
  unscheduled); default/byte/capabilities invariants (default A4/Letter print
  options and PDF bytes, default report/summary/email/CI/history/manifest/
  index bytes and `--capabilities` schema-1 bytes stay unchanged;
  `--pdf-paper` is a documented modifier not enumerated in capabilities);
  docs surfaces and pin rules (including B-030 resolution, narrow-paper
  wrap/clip recorded as a print/delivery limit, UXR recorded as not triggered).
- Canonical six-change order and single-writer/rebase rules accepted.
- Pre-approval commit verification: HEAD `b83db13` (`docs(openspec): propose
  0.11.0 PDF delivery controls and email wrap changes`) is docs/specs only
  (changes under `openspec/changes/**`); production files are identical to the
  0.10.0 release `034bdc2` (`git diff --exit-code 034bdc2 -- src test scripts
  package.json package-lock.json` empty). No production commit exists or
  predates this approval.
- Status: **approved**; implementation tasks 2.x+ may start for
  `pdf-paper-size` only, respecting the canonical order and single-writer
  rules above.
