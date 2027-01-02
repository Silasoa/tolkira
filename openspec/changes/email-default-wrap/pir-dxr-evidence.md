# PIR and DXR review evidence

Change: `email-default-wrap` (backlog **B-099**). Original PIR/DXR review base
(2026-12-31): `main`, HEAD `034bdc2`
(`docs(release): record 0.10.0 live release and verification (#42)`), clean
tracked tree. At that review this folder was untracked planning work; no
production code existed and no task in `tasks.md` was ticked. Prep and sibling
rebase base (2027-01-02): `main`, HEAD
`ef5634e0c33bb20e17f757ba3b52d0a2bced3b72` (`ef5634e`,
`docs(openspec): record tagged-pdf reviews and final handover (B-027)`), clean
tracked tree with all five preceding PDF siblings landed; measurement and
status details are in `baseline-evidence.md`. At that prep base no production
code, test, current-doc or pin change existed; prep edits touched only
`openspec/changes/email-default-wrap/`.

Current status (2027-01-02): tasks 1.1–5.4 are complete, ticked and committed —
prep `42b3c05` (over measured baseline `ef5634e`), implementation `5fb7add`,
docs/pins `8991deb`, test-only lint fix `314383a`, missed email pin `7187904`,
gate/DROP-IN evidence and task ticks `439cf1d`; blind review round 1 SCR/CR/
UXR/ILA/CMP/SEC/STR PASS and DAR FAIL (status/wording only), fixer commits
`645f568`, `38b1ab2`, `2170e34` -> DAR re-review PASS; all eight engaged
review roles PASS (PCA not triggered), recorded in `review-evidence.md`.
No remote tracking issue exists or is required for B-099 (local backlog only;
coordinator decision recorded). The dated sections below describe the
review/prep snapshots at their stated commits and are kept as history.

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
only). All five preceding siblings (`pdf-paper-size`, `pdf-footer-text`,
`pdf-size-warning`, `pdf-os-sandbox`, `tagged-pdf`) are landed on this original
`main` baseline (HEAD `ef5634e`, clean tree): paper bounds with the narrow 6 mm
content box, literal footer with 12 mm inset/narrow limits, shared `--max-size`
advisory ordered English API-silent warning with `reportWarnMb`, sandbox
default false/no fallback/verified user namespaces/no SUID helper, and tagged
default off/no outline/no PDF-UA-WCAG claim/size growth/reading-order limits
with the B-100 quirk trigger, plus resolved B-022/B-028/B-029/B-030/B-027 in
`docs/BACKLOG.md`, are preserved by this rebase. The rebased parity label is
`tagged-pdf over pdf-os-sandbox over pdf-size-warning over pdf-footer-text over
pdf-paper custom paper on 0.10.0 release on 0.9.0 baseline 2b57000`; measured
values are in `baseline-evidence.md`.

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

## Validation and rebase (2027-01-02, base HEAD `ef5634e`)

- Rebased `proposal.md`, `design.md` and
  `specs/email-summary/spec.md` on all five landed PDF siblings: every landed
  sibling option/behavior/status and resolved backlog entry is preserved;
  stale pending-approval, 0.10.0-only baseline wording and missing landed-PDF
  surface wording were removed without changing the approved B-099 semantics
  (shared 27-byte `h2{overflow-wrap:anywhere}` rule in the base email style,
  rendered non-empty metadata-block emails byte-identical, metadata-free/off/
  empty default emails +27 B, no new CLI flag/API option/catalog key/schema/
  dependency, docs/backlog resolution). Measured baseline recorded in
  `baseline-evidence.md` at HEAD `ef5634e`.
- `openspec validate email-default-wrap --strict`: exit 0,
  `Change 'email-default-wrap' is valid`, zero warnings.
- `openspec validate --specs`: exit 0, totals 10 passed / 0 failed; only
  pre-existing long-requirement (>500 characters) warnings in unchanged main
  specs remain.
- Verification `git diff --exit-code -- src test scripts package.json
  package-lock.json` was empty before and after prep; no pin, guard or cap
  changed.

## Accepted non-blocking notes

- Minor wording nits from DXR re-review remain non-blocking.
- `<style>`-stripping mail clients are an accepted trade-off for the inline
  CSS wrap rule.
- The DejaVu/monospace pre-fix measurement belongs to the TDD-Red red-run
  (record measured per-engine overflow before the fix; fail on the pre-change
  tree and pass after).

## Maintainer spec approval (recorded 2027-01-01)

Approval status: **approved**. On 2027-01-01 the maintainer approved all six
0.11.0 "PDF delivery controls" specs using card `spec-approval-011`, option
"Alle 6 Specs freigeben (Empfohlen)". The approved batch includes
`email-default-wrap` (backlog **B-099**), so the B-099 trigger is activated and
B-099 is approved for implementation in the 0.11.0 scope. The approval covers
the product-rule decisions that were previously pending (now approved; the
pre-approval pending status is superseded):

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
- Trigger-activation decision (task 1.3): approved as part of this six-spec
  approval; no separate trigger-activation record exists beyond card
  `spec-approval-011`.
- Tracking issue: no remote tracking issue exists for B-099 (Issue column `—`);
  per tasks 1.1 and design open question 2, IR review and a remote issue are
  optional. The coordinator may open one after an IR review or record the
  no-remote decision in change evidence; this is not blocking after spec
  approval and no issue task is required here.
- Tasks 1.1 (measured baseline), 1.2 (PIR/DXR review and strict validation) and
  1.3 (approval) were ticked by the prep at `42b3c05`. At that prep base no
  production code, test, pin or current-doc edit existed yet; task 2.1
  (TDD-Red) followed, and tasks 2.1–5.2 are now complete and committed (see
  current status above).
