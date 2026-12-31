# PIR and DXR review evidence

Change: `strip-ansi-cr-fast-path` (backlog **B-098**).
Branch `main`, pre-implementation baseline HEAD `c100fb7`; implementation
landed in `544f30e` on 2026-12-31, so the 2026-12-28 review notes below predate
that commit.
Predecessor 0.10.0 changes (`ci-browser-matrix` #46,
`container-install-smoke` #45, `seam-template-doc-wording`, `email-metadata`,
`opt-in-path-redaction` B-068/B-025) are complete.

## Task 1.1 — Pre-implementation PIR + DXR review verdicts (2026-12-28)

- **PIR (Parity & Vision) — PASS**, no blockers. Verified root cause:
  `src/text.ts` `ANSI_CONTROLS` fast-path probe excludes CR (U+000D) while
  `isControl` strips it, so CR-only text returns unchanged and CR together with
  another control loses CR inconsistently. Exact pre-fix pins exist at
  `test/summary/summary-details.test.ts:805,813` (`'Rule\rX'`) and the Azure
  `%0D%0A` expectation at `test/ci/ci.test.ts:923`; the GitHub `%0D%0A` path
  uses its separate `sanitizeGitHubText`/`scanCiText` sanitizer and stays
  unchanged. `scripts/bench-ansi.mjs` reference scanners mirror `isControl` and
  will catch the CR edge cases pre-fix. This is a correctness/security-boundary
  sanitizer fix with documented consumer changes; the cross-contract
  `email-metadata` CR wording is aligned with B-098 (`docs/EMAIL.md` then said
  a lone CR collapses to a space until B-098 strips it consistently; that
  interim caveat was replaced by the shared CR-stripped rule in the 2026-12-31
  review fix, see [`gate-evidence.md`](gate-evidence.md)).
- **DXR (Developer Experience & Integration) — initial FAIL**, blockers fixed
  and final blind re-review **PASS 8/8** (no blockers) on 2026-12-28:
  1. Missing `docs/AGENT-INTERFACE.md` wording update (CR deleted without a
     space like other C0 controls; lone CR removed from the collapse list) plus
     the pinned `test/docs/display-uri-docs-s9.test.ts` sentence update. Fixed:
     docs wording and its pin are part of task 2.3; the sentence now lives at
     `docs/AGENT-INTERFACE.md` lines ~1894-1900 after later sibling doc edits
     and at `test/docs/display-uri-docs-s9.test.ts` lines ~88-92.
  2. Parity re-pin instruction missing the mandatory `--baseline=` string with
     the `2b57000` and `0.9.0` tokens required by `test/tooling/build-parity.test.ts`.
     Fixed with the concrete command
     `npm run parity:update -- "--baseline=strip-ansi CR fast path over path redaction on 0.9.2 release on 0.9.0 baseline 2b57000"`.
  - Non-blocking note: edits in `test/summary/summary-details.test.ts`
    (2,177 lines) and `test/ci/ci.test.ts` (1,258 lines) must stay line-neutral
    under their `overLimit` pins, never growing past `maxLines` or editing the
    allowlist.

Explicit maintainer spec approval:

- OpenChamber user card **`spec-approval-010`** on **2026-12-28**: picked
  **"Alle 8 Specs freigeben (Empfohlen)"**; the approval covers all eight 0.10.0
  contracts, including `strip-ansi-cr-fast-path`.
- Scope confirmed by that approval: CR included in the `stripAnsi` probe; the
  three existing CR pins updated plus the `docs/AGENT-INTERFACE.md` sentence;
  benchmark within the 500 ms production budget; measured parity re-pin only if
  exact bundle pins fail; no new dependency; `docs/BACKLOG.md` B-098 resolution.
- Approval status: **APPROVED (2026-12-28)**.

Validation and clean-tree check before any Red test edit (2026-12-31, HEAD
`c100fb7`):

- `openspec validate strip-ansi-cr-fast-path --strict`: exit 0,
  `Change 'strip-ansi-cr-fast-path' is valid`, zero warnings.
- `openspec validate --specs`: exit 0, totals **10 passed / 0 failed
  (10 items)**; only the 16 pre-existing long-requirement (>500 characters)
  warnings in unchanged main specs remain (cli-api 3, compatibility 1,
  input-formats 3, report-rendering 9).
- `git status --short`: only untracked sibling change folders
  (`openspec/changes/{incident-panel-density,report-filter-print-polish,strip-ansi-cr-fast-path}/`).
- `git diff --exit-code -- src test scripts .github package.json package-lock.json`:
  exit 0 before any Red edit.
