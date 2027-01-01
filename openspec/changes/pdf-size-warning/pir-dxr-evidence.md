# PIR and DXR review evidence

Change: `pdf-size-warning` (backlog **B-028**). PIR/DXR review base: `main`,
HEAD `034bdc2` (`docs(release): record 0.10.0 live release and verification
(#42)`), clean tracked tree. Current pre-implementation base after landed
siblings `pdf-paper-size` (B-030) and `pdf-footer-text` (B-022): `main`, HEAD
`615bf8a94c41a9e6243f26c20ca8be4ce3021e14` (`615bf8a`,
`docs(pdf): record pdf-footer-text CI evidence (B-022)`), clean tracked tree
(see `evidence.md`). At PIR/DXR review time this folder was untracked planning
work, no production code existed and no task was ticked; after prep tasks `1.2`,
`1.3` and `2.1` are ticked, task `1.1` remains open (draft prepared for the
lead's IR and posting) and no `pdf-size-warning` production code or test exists
at `615bf8a`.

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
landed sibling option. This change is third; its pre-implementation rebase on
landed `pdf-paper-size` and `pdf-footer-text` is complete (see below; 0.10.0
values are historical/indicative only and the post-sibling measurements in
`evidence.md` are authoritative).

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
- `--capabilities` stays schema-1 byte-identical (1,464 B at 0.10.0 and
  unchanged at measured baseline HEAD `615bf8a`, `fa405b04…`); its
  `reportWarnMb` key stays 10 and prose describes it as the shared default for
  both report and PDF warnings.
- One-decimal MiB-as-MB display rounding can show `1.0 MB` for a 1,048,577-byte
  PDF above a `1 MB` threshold while the strict byte comparison is exact;
  documented and tested.

## Maintainer spec approval (approved 2027-01-01)

**Approved.** Date 2027-01-01, card `spec-approval-011` ("Alle 6 Specs
freigeben (Empfohlen)"), maintainer selected **"Alle 6 Specs freigeben
(Empfohlen)"**, approving the `pdf-size-warning` specs (D1–D4 decisions) for
implementation as part of the 0.11.0 "PDF delivery controls" batch. Approved
decisions:

- D1: reuse the existing shared `--max-size <mb>` option (default 10 MB, 1024²
  bytes per MB) as the threshold for both the report HTML warning and the new
  PDF size warning; strict-above byte comparison with the rounding example
  (`1,048,577 B` with `--max-size 1` displays `1.0 MB` above `1 MB`); raw
  threshold in the line; no separate PDF flag/API option/quiet mode; help line
  placement in the existing Options block after the landed sibling PDF lines;
  `reportWarnMb` shared prose while capabilities stays schema-1 byte-identical
  and rejects `--capabilities --max-size 5`.
- D2/D3: exact PDF warning line on stderr, plain English in every locale, no
  path/HTML/locale data; placement in the post-write block after the report
  HTML warning and before the skipped-attachment warning; email/history write
  failure suppresses it while later `--ci-out`/index/manifest failures occur
  after it; exit 0, PDF bytes, stdout and outputs unchanged; no cap, abort,
  discard, compression or streaming; `renderPdf` silent with no new option,
  deterministic fake-engine tests, ordering/suppression and API-silence tests,
  help/parity re-pins.
- D4: per-document documentation assignments with stale-claim removal, B-028
  resolution, `[Unreleased]` bullet, docs/pins re-pinned relative to the
  rebased landed-sibling baseline, rows 1–5 host checks and CMP parity.

Verified no production commit predates approval: at approval/prep HEAD
`615bf8a` the only production changes are the landed siblings
`pdf-paper-size` and `pdf-footer-text`; `git grep` finds no PDF size-warning
code or option in `src/**` or new tests, no commit for `pdf-size-warning`
exists, and the prep commits touch only `openspec/changes/pdf-size-warning/**`.

## Validation (2027-01-01, prep base HEAD `615bf8a` after rebase)

- `openspec validate pdf-size-warning --strict`: exit 0,
  `Change 'pdf-size-warning' is valid`, zero warnings.
- `openspec validate --specs`: exit 0, totals 10 passed / 0 failed; only
  pre-existing long-requirement (>500 characters) warnings in unchanged main
  specs remain.

## Tracking issue (posted 2027-01-01)

- Draft `feat: warn when generated PDF exceeds shared size threshold`;
  independent IR review (read-only, `docs/agents/review.md` issue gate)
  initially FAIL with two blockers: priority label `priority:p3` contradicted
  the approved 0.11.0 batch (sibling #49 carries `priority:p2`), and the file
  surface named an unapproved new `test/e2e/pdf-size-warning.spec.ts` (tasks
  2.2–2.4 name only CLI/API/docs tests plus existing PDF specs). Fixed to
  `priority:p2`, removed the new e2e spec clause (existing Chromium-only PDF e2e
  specs stay green), narrowed capabilities assertions to additive absence
  checks, clarified compat baseline and context wording. Re-review PASS with no
  blockers.
- Posted: [#50](https://github.com/Silasoa/tolkira/issues/50), labels
  `area:cli-api`, `priority:p2`, `ready-for-agent`; verified with
  `gh issue view 50 --json number,title,labels,state` (OPEN, labels match).
  Task `1.1` ticked; no internal card ID or path in the public issue.

## Pre-implementation rebase on landed `pdf-paper-size` and `pdf-footer-text` (2027-01-01)

- Starting tree: branch `main`, HEAD
  `615bf8a94c41a9e6243f26c20ca8be4ce3021e14`, clean tracked tree;
  `git diff --exit-code -- src test scripts package.json package-lock.json
  THIRD-PARTY-NOTICES.md` exit 0 before edits and after prep (only
  `openspec/changes/pdf-size-warning/**` files changed).
- Validation before edits: `openspec validate pdf-size-warning --strict` exit 0,
  `Change 'pdf-size-warning' is valid`, zero warnings.
- Diff summary (rebased on landed `pdf-paper-size` and `pdf-footer-text`):
  - `specs/pdf-export/spec.md` and `specs/cli-api/spec.md`: the delta is
    ADDED-only (no MODIFIED main requirement blocks, and no `openspec/specs/**`
    edit). Rebased doc/help references and stale-claim locations on the current
    tree (landed paper/footer docs wording, current `--help` order and measured
    3,922 B / `401aa092…` baseline, capabilities 1,464 B / `fa405b04…`,
    version 7 B / `dc24feb5…`); added landed-sibling preservation scenarios/facts
    (`--pdf-format`, `--pdf-paper`, `--pdf-timeout`, `--pdf-header`,
    `--pdf-page-numbers`, `--pdf-footer`; 30 mm/6 mm narrow-paper facts,
    literal footer caveat/12 mm inset, header/page numbers, capabilities
    byte-identity and rejection, resolved B-030/B-022 entries) without changing
    any approved product semantics.
  - `proposal.md`, `design.md`, `tasks.md`: recorded approval and completed
    rebase; removed stale pending-approval, "landed siblings not yet"/future
    rebase and old line-number claims; added measured baseline pins at
    `615bf8a`; updated stale-claim references to current lines/tokens and the
    parity updater label convention
    (`pdf-size-warning over pdf-footer-text over pdf-paper custom paper on
    0.10.0 release on 0.9.0 baseline 2b57000`, keeping `0.9.0` and `2b57000`);
    ticked tasks `1.2`, `1.3` and `2.1`; left `1.1` and `2.2+` unticked.
  - `evidence.md`: created measured implementation-start baseline at `615bf8a`
    (canonical sequence check, CLI outputs/hashes, capabilities JSON block
    match, landed sibling docs/help state, bundles/declarations/public hashes,
    report/email/CI/manifest/summary/history pins, asset/catalog/client hashes,
    parity fixture values and focused baseline tests).
  - Assertion — no landed sibling option/status dropped: landed help lines and
    order (`--pdf-paper` after `--pdf-format`, `--pdf-footer` after
    `--pdf-page-numbers`), `--pdf-paper` validation/conflict/orientation and
    30 mm narrow-paper facts, `--pdf-footer` literal/sanitized/capped/escaped
    behavior, caller-text caveat and 12 mm inset combined row,
    header/page-number behavior, capabilities schema-1 byte-identity and
    `--capabilities --max-size 5` rejection, and resolved B-030/B-022 backlog
    entries are all preserved in the delta/docs/design/proposal; no sibling
    change folder was edited.
  - Assertion — parity tokens intact: every baseline-label reference keeps both
    `0.9.0` and `2b57000`; current fixture label
    `pdf-footer-text over pdf-paper custom paper on 0.10.0 release on 0.9.0
    baseline 2b57000` stays untouched; planned updater label is
    `pdf-size-warning over pdf-footer-text over pdf-paper custom paper on 0.10.0
    release on 0.9.0 baseline 2b57000`.
- Validation after rebase: `openspec validate pdf-size-warning --strict` exit 0,
  `Change 'pdf-size-warning' is valid`, zero warnings.
