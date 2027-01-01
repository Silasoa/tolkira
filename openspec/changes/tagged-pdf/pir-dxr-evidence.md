# PIR and DXR review evidence

Change: `tagged-pdf` (backlog **B-027**). Planning base: `main`, HEAD `034bdc2`
(`docs(release): record 0.10.0 live release and verification (#42)`), clean
tracked tree. This folder began as untracked planning work; at the prep update
on 2027-01-01 (HEAD `1c504ff`) the contract is tracked, rebased on the four
landed preceding PDF siblings, and tasks 1.2 and 1.4 are ticked. No tagged-pdf
production code exists yet; the original planning note recorded no production
code and no ticked task at planning time.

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

## Maintainer spec approval recorded (2027-01-01)

Maintainer spec approval recorded on 2027-01-01 via card `spec-approval-011`
("Alle 6 Specs freigeben (Empfohlen)"), approving all six 0.11.0 "PDF delivery
controls" specs including `tagged-pdf` D1–D6. Product-rule decisions approved:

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
- Manual reading-order/screen-reader spot-check recorded as a required gate-time
  evidence task (best-effort spot-check, not a compliance certification;
  screen-reader unavailability recorded honestly without claiming validation).
- `--capabilities` stays schema-1 byte-identical and does not enumerate
  `--pdf-tagged`; short help line only; full non-claim set in `docs/PDF.md`,
  `docs/LIMITATIONS.md` and `docs/AGENT-INTERFACE.md`; `llms.txt` included.
- B-027 recorded resolved in the branch with evidence; coordinator updates
  tracking issue/archive after merge/approval; 0.11.0 release scope/timing is a
  separate decision.
- Release target/timing and tracking issue creation are maintainer-approved
  decisions. Spec approval is recorded before any tagged-pdf production code:
  `git log` shows no tagged-pdf production commit predating it, the prep working
  tree has no production/test/script/package change (`git diff --exit-code --
  src test scripts package.json package-lock.json` empty), and no
  `--pdf-tagged`/`pdfTagged` production code exists.

## Rebase and baseline update (2027-01-01, HEAD 1c504ff)

- The four preceding 0.11.0 PDF siblings landed in canonical order before prep:
  `pdf-paper-size` (B-030), `pdf-footer-text` (B-022, issue #49),
  `pdf-size-warning` (B-028, issue #50) and `pdf-os-sandbox` (B-029, issue #51).
  This prep rebased `proposal.md`, `design.md`, `specs/**/spec.md` and the
  tasks/docs/help/parity references on their landed state at HEAD `1c504ff`,
  preserving every landed option/behavior/status (`paper`/`--pdf-paper` 30–5000
  mm/two decimals/`format` conflict/orientation/narrow 30 mm = 6 mm content box;
  `footer`/`--pdf-footer` literal sanitize/cap/escape with literal caller-text
  caveat/no path redaction, centered alone, 12 mm-inset combined row, long/wide/
  narrow limits; shared `--max-size` CLI-only advisory PDF size warning ordered
  post-write/plain English/API silent/`reportWarnMb` shared-default prose;
  `chromiumSandbox`/`--pdf-sandbox` default false/no fallback/verified non-root
  Linux user namespaces/permitting policy/no SUID helper shipped or documented
  as available/Windows/macOS OS sandbox; capabilities byte-identity/rejections)
  and resolved B-022/B-028/B-029/B-030. `--pdf-tagged` joined the additive CLI
  opt-in inventory alongside `--pdf-paper`, `--pdf-footer`, `--pdf-sandbox`
  and future `email-default-wrap`; no landed sibling option/status was dropped
  and no closed option list was introduced. Product semantics and D1–D6 are
  unchanged by the rebase.
- Measured pre-change baseline at HEAD `1c504ff` recorded in
  `baseline-evidence.md`: package `0.10.0`; `--help`/bare usage 4,038 B /
  `4cd58bbc…`; `--version` 7 B / `dc24feb5…`; `--capabilities` 1,464 B /
  `fa405b04…` (schema-1 JSON block in `docs/AGENT-INTERFACE.md` byte-equal,
  `reportWarnMb` shared prose); bundles `dist/cli.js` 516,719 B / ceiling
  527,053, `dist/index.js` 441,094 B / ceiling 449,915, compat 18,761/300 B;
  declaration manifest `c86b8236…`; declarations/dist/tarball 83/90/106; report
  `eba3e404…`; parity baseline `pdf-os-sandbox over pdf-size-warning over
  pdf-footer-text over pdf-paper custom paper on 0.10.0 release on 0.9.0
  baseline 2b57000`; landed sibling pins/options unchanged; default PDF probe
  shape/markers untagged.
- Task 1.2 (sibling rebase/baseline) and task 1.4 (approval) are ticked in
  `tasks.md`. Task 1.1 (IR + tracking issue) remains coordinator-open: prep
  prepared the public-safe issue draft (title, labels, body) and did not post
  it. Task 1.3 (blind PIR/DXR re-review over these rebased artifacts) remains
  coordinator-open and is not yet PASS; no production code starts before it
  passes.
- Prep validation after the rebase is recorded in `baseline-evidence.md`
  (`openspec validate tagged-pdf --strict` exits 0 with zero warnings;
  focused baseline/docs tests green; `git diff --exit-code -- src test scripts
  package.json package-lock.json` empty).

## IR PASS and PIR/DXR FAIL — fixer round (2027-01-01, prep follow-up)

- **IR: PASS.** Note: mention the `test/pdf/pdf-sandbox.test.ts` update in the
  intentional test-update plan and temp issue draft File surface.
- **PIR: FAIL — 1 blocker. DXR: FAIL — same blocker.**
  - Blocker: landed sibling exact-key guard `test/pdf/pdf-sandbox.test.ts`
    (lines 53–62) defines exhaustive
    `PDF_OPTION_KEYS = ['timeoutMs','format','paper','header','pageNumbers',
    'title','footer','chromiumSandbox']` and line 121 asserts
    `expect(keys).toEqual(PDF_OPTION_KEYS)`; adding
    `PdfOptions.tagged?: boolean` necessarily breaks it. The guard was not
    folded into the intentional test-update plan beside
    `test/pdf/pdf-size-warning-api.test.ts`.
  - Notes (PIR/DXR/IR):
    - Outline wording false: design/proposal claimed Chromium's `outline`
      option was not exposed; Playwright 1.66.1 actually exposes
      `outline?: boolean` (`generateDocumentOutline`), but Tolkira does not
      expose or use it (out of scope, default false; Playwright's
      outline/`generateDocumentOutline` stays unused/unset).
    - Validation precedence: state that `tagged` is validated after landed
      `chromiumSandbox` validation and before `loadChromium()`, and pin
      combined-invalid precedence; mirror in cli-api/pdf-export scenarios.
    - Dropped sibling default: `title?` default `Tolkira report` was missing
      from the tagged-pdf `pdf-export`/`cli-api` MODIFIED blocks and scenarios;
      restore it while keeping strict requirement prose within 500 characters.
    - Docs scope: `specs/test-infrastructure/spec.md` omitted `docs/CI.md` and
      `docs/COMPATIBILITY.md` from canonical surfaces despite design/task
      inclusions; align surfaces (including `SECURITY.md`). BACKLOG resolution
      instructions must resolve the current B-027 row/PDF-slice paragraph while
      preserving the historical B-019 PDF engine record and avoiding the stale
      paired-open B-027/B-029 wording rejected by docs tests. `ARCHITECTURE.md`
      synopsis/option lists must append `[--pdf-tagged]` after
      `[--pdf-sandbox]` so landed docs guards stay green.
    - Review triggers: add the PSA-not-triggered note to task 5.4 (design and
      issue verification already record it).
    - `email-default-wrap` wording: the future sibling has no new CLI flag or
      API option; reword cli-api inventory so it is not called an opt-in flag.
    - Issue draft: mention adding `tagged` to `test/pdf/pdf-sandbox.test.ts`
      `PDF_OPTION_KEYS` (preserve sibling keys/guards) in File surface, state
      implementation starts only after PIR/DXR re-review PASS, and trim
      repeated internal workflow rules while keeping title/labels/public safety.
- **Fixer round applied (this follow-up):** blocker folded into
  `design.md` D3/D5, `specs/test-infrastructure/spec.md`,
  `tasks.md` 2.1/3.1/4.4, `proposal.md` Impact and the temp issue draft File
  surface/acceptance: append `tagged` after `chromiumSandbox` in interface
  order to `PDF_OPTION_KEYS` in both `test/pdf/pdf-sandbox.test.ts` and
  `test/pdf/pdf-size-warning-api.test.ts` (measured `pdf.d.ts`/manifest hashes
  in the latter), preserving sibling-presence/chromiumSandbox and no size/
  warning-option assertions; clarified task 3.1 that the declaration-key pin is
  updated additively in TDD-Red, not left unchanged. All non-blocking notes
  fixed: outline wording in `design.md`/`proposal.md`/issue; validation
  precedence in `design.md`, `specs/pdf-export/spec.md`,
  `specs/cli-api/spec.md`, tasks 2.1/3.1 and issue; `title?` default restored
  in `specs/pdf-export/spec.md` and `specs/cli-api/spec.md` (strict requirement
  lengths still <=500); docs surfaces/BACKLOG/B-019/ARCHITECTURE alignment in
  `design.md`, `specs/test-infrastructure/spec.md`, tasks 2.4/4.2, proposal and
  issue; PSA note in task 5.4; `email-default-wrap` wording in cli-api/proposal/
  test-infrastructure/issue; issue draft updated (public-safe, no card IDs or
  local paths, title/labels unchanged).
- **Status (updated after re-review and posting):** blind PIR and DXR
  re-review over `601bbf2` both PASS (DXR: no blockers, one ordering note;
  PIR: zero blockers, notes resolved, D1–D6/sibling preservation intact).
  IR re-review PASS; tracking issue
  [#52](https://github.com/Silasoa/tolkira/issues/52) posted 2027-01-01 and
  verified (`gh issue view 52 --json number,title,labels,state`: OPEN, labels
  `area:cli-api`, `priority:p2`, `ready-for-agent`). Tasks 1.1 and 1.3 ticked;
  tasks 1.2/1.4 already complete; 2.x–5.x remain open for TDD-Red/implementer.
  No production code, test, script, current-doc or specs edit in this follow-up.
  `openspec validate tagged-pdf --strict` exits 0 with zero warnings after the
  fixes; `git diff --exit-code -- src test scripts package.json package-lock.json`
  empty.
