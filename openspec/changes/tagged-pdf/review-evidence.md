# Review evidence - tagged-pdf (B-027)

Date: 2027-02-01 (work started 2027-01-01; session continued after midnight).
Change `tagged-pdf` (backlog **B-027**, issue #52). Review base: prep
`1c9cc72`; implementation/docs/verification diff `1c9cc72..28efda4`
(implementation `96ab9c7`, docs/pins `a8f96f1`, verification evidence
`28efda4`); review-fix commit `f57d51e`.

## Blind review batch (task 5.4)

- **Reviewers:** SCR, CR, DAR, STR plus triggered SEC (optional engine/file
  output/error wrapping/no network/HTML unchanged/no new injection sink), PCA
  (PDF size/complexity and bundle-size deltas) and CMP (user-facing PDF parity
  and over-promise/non-claims). **UXR explicitly addressed:** this change is
  structure-only with no report-shell/HTML/CSS change; visual/page/MediaBox/text/
  image parity is verified by Chromium e2e and host rows, and reading-order/
  screen-reader behavior is covered by the manual audit recorded in
  `manual-audit.md` (best-effort, no screen-reader validation claimed). ILA not
  triggered (no report shell/HTML markup/catalog/copy change); PSA not triggered
  (no prompts/skills changes).
- **Round 1 at `28efda4`:**
  - SCR PASS - no spec/D1–D6 blockers; verified code/CLI/pins/docs/evidence and
    focused suites (17 files, 494 passed/1 skipped, Chromium tagged e2e 4
    passed/1 gated skip); notes: stale status header/handoff snapshots in
    change artifacts (fixed in fixer round).
  - CR PASS - code/CLI/guard/pins correct; notes: `writePdf` guard style
    (`sandbox === undefined` vs `!tagged`) and harmless test duplication
    (accepted non-blocking).
  - STR PASS - layout/budgets/evidence coherent; new test files 612/938/970
    lines (over soft 800, under hard 1,200), helpers 521, display-uri 2,069
    line-neutral; notes: duplicated help/capability guards, redundant aliases,
    historical red line count (accepted/non-blocking or annotated).
  - SEC PASS - validation/launch/forwarding/escaping/no-network/no-injection
    verified; notes: optional `--pdf-tagged` add to `oneLine` parse-arg
    allowlist (deferred non-blocking; Node currently emits single line and no
    value echo), optional docs mention of Info `/Title`/`/Lang`/DisplayDocTitle
    (recorded in manual audit); no security blocker.
  - PCA PASS - O(1) validation, no extra render/re-encode/IO/hot-path change;
    bundle deltas +648 B CLI (0.125%) / +205 B index (0.046%) within ceilings
    (headroom 10,347/8,825 B); tagged growth honest (fixture +26.9%, hosts
    +26.4–140.8%); note primary docs could cite measured range (fixed).
  - CMP FAIL - one docs blocker: `docs/AGENT-INTERFACE.md` PDF limitations lost
    the negation ("no tagged PDF" wording), reading as if PDF export includes
    CLI filter/landscape/logo/Trends. Notes: size transparency (measured range
    vs "can be larger"), public reading-order how-to, residual Chromium/reader
    quirks disposition, internal jargon "landed advisory".
  - DAR FAIL - only stale change-artifact status text: `tasks.md` header
    "planning contract only"/no code exists, `evidence.md` "5.x/6.x open" and
    open-items list, `manual-audit.md`/`evidence.md` "5.1/5.3 unticked" handoff
    notes. Content/claims/pins/evidence verified accurate/honest; notes: I18N
    warning wording, AGENT-SNIPPET `--pdf-sandbox` composition, Narrator typo,
    baseline commit wording, public jargon.
- **Fixer round (separate fixer):** `f57d51e` fixed the CMP blocker (restored
  "and has no CLI filter, named landscape option, PDF-only logo or PDF-only
  Trends"), DAR status blockers across `tasks.md`/`evidence.md`/
  `manual-audit.md`/`gate-evidence.md`, and notes: size growth now prominently
  documented in primary docs (fixture +26.9%; host inputs +26.4% to +140.8%,
  286,131 -> 689,000 B / 2.4x Playwright host; pointer to DROP-IN table;
  advisory `--max-size` warning/no cap unchanged); public reading-order/
  screen-reader how-to; residual Chromium/reader quirks recorded as public
  limitations with durable trigger row B-100 in `docs/BACKLOG.md` (no proven
  report defect, no issue opened); I18N/AGENT-SNIPPET wording; public jargon
  removed; one guarded docs-test addition (`test/docs/pdf-tagged-docs.test.ts`
  1,017 lines). Docs suite 23 files/157 passed; hygiene/format/strict
  validation green.
- **Round 2 re-reviews at `f57d51e`:** CMP PASS (blocker fixed; size
  transparency/how-to/quirks/B-100 verified; no remaining blockers, cosmetic
  link-style note only); DAR PASS (all blockers/notes resolved; docs tests 23
  files/157 passed; historical approval-contract wording acceptable; optional
  B-100 link naming). **All seven engaged review roles PASS** (SCR, CR, DAR,
  STR, SEC, PCA, CMP); UXR explicitly addressed with accepted rationale above;
  no finding discarded (all fixed in-slice, accepted non-blocking, or recorded
  with trigger B-100).

## Task 5 verification references

- Manual reading-order audit: `manual-audit.md` (task 5.1; honest limits, no
  screen-reader validation claimed).
- Full gate and post-fix verification: `gate-evidence.md` (task 5.2; gate at
  `a8f96f1`, post-fix docs/test-only verification at `f57d51e`).
- Host rows 1-5 PASS: `docs/DROP-IN-VALIDATION.md` (`tagged-pdf` section),
  `evidence.md` (task 5.3).
