# PIR and DXR review evidence

Change: `pdf-footer-text` (backlog **B-022**). PIR/DXR review base: `main`,
HEAD `034bdc2` (`docs(release): record 0.10.0 live release and verification
(#42)`), clean tracked tree. Current pre-implementation base after landed
sibling `pdf-paper-size`: `main`, HEAD
`64cd87d15733f22a0e9f649114988150828dd7f8` (`64cd87d`,
`docs(pdf): record review evidence and finalize handover (B-030)`), clean
tracked tree (see `baseline-evidence.md`). At PIR/DXR review time this folder
was untracked planning work, no production code existed and no task was ticked;
after prep tasks `1.1`, `1.3`, `1.4` and `1.5` are ticked, task `1.2` and
implementation tasks `2.x`–`5.x` stay unticked, and no footer production code
exists at `64cd87d`.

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
landed sibling option. This change is second; its pre-implementation rebase on
landed `pdf-paper-size` is complete (see below; 0.10.0 values are
historical/indicative only and the post-paper tree measurements in
`baseline-evidence.md` are authoritative).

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

## Validation (2026-12-31, review base HEAD `034bdc2`)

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

## Maintainer spec approval (approved 2027-01-01)

**Approved.** Date 2027-01-01, card `spec-approval-011` ("Specs für 0.11.0
freigeben?"), maintainer selected **"Alle 6 Specs freigeben (Empfohlen)"**,
approving the `pdf-footer-text` specs (D1–D5) for implementation. Approved
decisions:

- CLI `--pdf-footer <text>` (requires `--pdf`, off by default) and API
  `PdfOptions.footer?: string` as opt-in PDF-only literal footer text; literal
  only, no placeholders/template expansion; composes additively with landed
  `--pdf-paper`/`PdfOptions.paper` and existing PDF options.
- Sanitizer parity with the header title: ANSI/OSC/control/bidi stripping,
  whitespace collapse, first 200 Unicode code points plus `…` when longer
  (surrogate-safe), HTML escape and template hardening; non-ASCII stays literal
  UTF-8.
- **Approved empty-as-off semantics:** empty, whitespace-only, control-only/
  bidi-only or sanitized-empty footer text means footer off (no footer text,
  default print options unchanged), differing from the header's
  empty-enablement behavior. The approved spec keeps empty-as-off, **not** a
  strict empty-value error.
- Composition layout: footer text alone centered 8px; page numbers alone keep
  the existing centered footer unchanged; both use a full-width flex row with
  text left (`min-width:0`, `overflow-wrap:anywhere`) and unbroken page numbers
  right (`flex:none`, `white-space:nowrap`).
- Narrow-paper (landed `pdf-paper-size` 30 mm width = 6 mm content) and
  long/wide text clipping/wrapping inside the fixed footer area is an accepted
  limit; header remains independent (title only); no title, URL, date or local
  path auto-added.
- `--capabilities` stays schema-1 byte-identical and does not enumerate
  `--pdf-footer`; modifier/help/docs updates and coordinator-approved rebased
  parity/help pins (label keeping `0.9.0`/`2b57000` tokens, rebased on landed
  `pdf-paper-size`) apply; canonical sibling sequence/rebase rule confirmed.

Verification for task 1.4: no production commit predating approval contains
footer code. At approval/prep HEAD `64cd87d` (`docs(pdf): record review
evidence and finalize handover (B-030)`) the production changes are the landed
sibling `pdf-paper-size` only; `git grep -- src` finds no `pdf-footer` string,
and `src/pdf.ts` contains only the existing page-number footer template. The
only commit made by this prep work touches `openspec/changes/pdf-footer-text/`
and contains no production code.

## Pre-implementation rebase on landed `pdf-paper-size` (task 1.5, 2027-01-01)

- Starting tree: branch `main`, HEAD
  `64cd87d15733f22a0e9f649114988150828dd7f8`, clean tracked tree;
  `git diff --exit-code -- src test scripts package.json package-lock.json`
  exit 0 before edits and after prep (only `openspec/changes/pdf-footer-text/**`
  files changed). Landed sibling commits `8e5deb9..64cd87d`.
- Validation before edits: `openspec validate pdf-footer-text --strict` exit 0,
  `Change 'pdf-footer-text' is valid`, zero warnings.
- Diff summary (compared footer delta against landed
  `openspec/changes/pdf-paper-size/{specs/**/spec.md,design.md,evidence.md}`):
  - `specs/pdf-export/spec.md`: merged the landed `pdf-paper-size` MODIFIED
    requirement wording into `Generate an opt-in PDF`, `State the PDF content
    limits`, `Keep the PDF A4 and header-free` and `Keep the PDF API small`
    (`--pdf-paper <width>x<height>` / `paper?: { widthMm: number; heightMm:
    number }`, 30–5000 mm/two-decimal validation, mutual exclusion with
    `--pdf-format`/`format`, orientation follows width × height, no named
    landscape option, Chromium width/height mm mapping without `format`,
    narrow 30 mm width = 6 mm content-box facts, additive option inventory)
    plus the footer-text additions; `Add optional PDF header title and page
    numbers` keeps its existing title/page-number contract and composes with
    footer text; the ADDED `Add optional PDF footer text` requirement now
    composes with landed `--pdf-paper`/`paper` and its validation/conflict
    facts. Paper's ADDED requirement `Select a custom PDF paper size` remains
    untouched in paper's delta and is not copied/dropped here.
  - `specs/cli-api/spec.md`: rebased `Expose renderPdf` on paper's landed
    content (exact `format`/`paper`/header/pageNumbers/title signatures and
    defaults, paper validation/conflict, API/CLI parity) plus `footer?:
    string` and footer validation/composition; the ADDED `Add the PDF footer
    text option` requirement composes with landed `--pdf-paper`/`paper`,
    preserves `--pdf-paper` help-line placement and names landed sibling
    options.
  - `specs/test-infrastructure/spec.md`: added preservation of landed
    `pdf-paper-size` declaration/help/bundle/parity/baseline-label pins,
    `docs/COMPATIBILITY.md`/`SECURITY.md` docs surfaces, and kept the
    coordinator-approved candidate label `pdf-footer-text over pdf-paper custom
    paper on 0.10.0 release on 0.9.0 baseline 2b57000` (both `0.9.0` and
    `2b57000` tokens intact).
  - `proposal.md`, `design.md`, `tasks.md`: removed stale pending-approval,
    "when/if paper lands" and old docs-quote/line-number claims; recorded
    approval and completed rebase; added landed `--pdf-paper`/`PdfOptions.paper`
    to contract evidence, option/help/docs lists, D1 `writePdf` guard (`paper
    === undefined` in the undefined-options condition), D3 print object
    (custom paper `width`/`height` mm without `format`), D4 docs/pin surfaces
    (help line after `--pdf-page-numbers` so `--pdf-paper` stays immediately
    after `--pdf-format`; docs table row ~line 1174; `llms.txt` ~line 125; ADR
    ~lines 84–90), D5 test/host/UXR plan (landed narrow `--pdf-paper` e.g.
    `30x150`) and risk/alternatives sections; updated stale-wording lists to
    the current `custom footer text` phrases. Candidate baseline label kept
    unchanged in every reference. Requirement paragraphs trimmed within
    OpenSpec's 500-character threshold by moving details into scenarios.
  - `baseline-evidence.md`: added measured pre-change baseline at `64cd87d`
    (CLI bytes/SHA, landed paper pins, default pins, parity fixture values,
    package hashes, 2,069-line display-uri pin, test counts, focused PDF tests
    green).
  - This `pir-dxr-evidence.md`: recorded approval and rebase evidence; PIR/DXR
    review history preserved intact.
- **No landed sibling option/status dropped.** Assertion: landed
  `--pdf-paper <width>x<height>`, `PdfOptions.paper?: { widthMm: number;
  heightMm: number }`, 30–5000 mm/two-decimal validation, `--pdf-paper
  requires --pdf`, `--pdf-paper`/`--pdf-format` and `paper`/`format` mutual
  exclusion, orientation follows width × height with no named landscape
  option, 30 mm minimum / 6 mm content-box narrow-paper facts, Chromium
  `width`/`height` mm mapping without `format`, `--pdf-paper` help line
  immediately after `--pdf-format`, `--capabilities` schema-1 byte-identical
  and not enumerating paper, and paper's default/bytes/pin contracts are all
  preserved in the footer delta's MODIFIED blocks/docs/design lists; paper's
  ADDED `Select a custom PDF paper size` requirement stays in paper's delta;
  no `openspec/specs/**` or sibling folder was edited.
- **Parity tokens intact.** Assertion: every baseline-label reference in the
  change artifacts uses the coordinator-approved candidate
  `pdf-footer-text over pdf-paper custom paper on 0.10.0 release on 0.9.0
  baseline 2b57000` and keeps both `0.9.0` and `2b57000`; the current
  `test/fixtures/build/parity.json` baseline label
  `pdf-paper custom paper over 0.10.0 release on 0.9.0 baseline 2b57000`
  remains untouched and also keeps both tokens.
- Validation after rebase: `openspec validate pdf-footer-text --strict` exit 0,
  `Change 'pdf-footer-text' is valid`, zero warnings.

## Tracking issue (2027-01-01)

- Draft `feat: add opt-in literal PDF footer text`; independent IR review
  (read-only, `docs/agents/review.md` issue gate) initially FAIL with one
  blocker: the Verification review-trigger list contradicted the approved
  contract (it named PCA as triggered and ILA/UXR as "as applicable"). Fixed to
  triggered SEC, UXR and CMP with an explicit PCA trigger decision; ILA and PSA
  not triggered (no catalog/UI-copy or prompt changes); also clarified
  `--pdf-header --title ''` and the concrete file surface; priority label
  chosen `priority:p2` for the agreed 0.11.0 batch (tasks 1.2 allows the agreed
  0.11.0 priority). Re-review PASS with no blockers.
- Posted: [#49](https://github.com/Silasoa/tolkira/issues/49), labels
  `area:cli-api`, `priority:p2`, `ready-for-agent`; verified with
  `gh issue view 49 --json number,title,labels,state` (OPEN, labels match).
  Task 1.2 ticked.
