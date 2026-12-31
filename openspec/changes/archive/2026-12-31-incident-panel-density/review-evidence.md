# Review evidence — incident-panel-density (#43)

Date: 2026-12-31. Change `incident-panel-density`, tracking issue #43. Branch
`main`; review range `2dd248c..0d7ff32`; fixer commit `5e9ada3` (fixer is a
separate worker, not the implementer of record). No model names.

## Review inputs and scope

- Contract: `proposal.md`, `design.md`, `specs/report-rendering/spec.md` and
  the approved decisions recorded in `pir-dxr-evidence.md`.
- Diff under review: `2dd248c..0d7ff32` (49 files) — Slice 1 `7b37091`,
  Slice 2 `5953a9b`, pins/parity/docs `0d7ff32`, and the separate test-only
  CodeQL #118 helper commit `d5381c3` noted below.
- Fixer commit: `5e9ada3` (tests, docs, change evidence and change spec only;
  no production, bundle, CSS, parity fixture or declaration change).
- Reviewers were blind to the implementer's self-report; all reviewers were
  read-only. Triggered reviewers: UXR, SEC, ILA, CMP, PCA. Standard set: SCR,
  CR, DAR, STR.

## Blind review round

| Reviewer | Initial verdict | Final verdict | Disposition |
| --- | --- | --- | --- |
| SCR | PASS, no blockers | PASS | Every spec scenario exercised by failing-on-drift tests; deliberate pin/test updates justified; full unit suite 4,640 passed at review. Notes: spec delta `Attempt:`/`Started:` wording reconciled by fixer; `d5381c3` is a separate CodeQL #118 test-only commit in range; small coverage gaps closed by fixer e2e state assertions/Enter opening. |
| CR (independent second reviewer) | PASS, no blockers | PASS | Non-blocking notes accepted with reasons: local `details` variable rename skipped to avoid asset/pin churn; `.logTools` margin leftover harmless; read-only review did not rerun e2e/assets. |
| DAR | FAIL (3 blockers) | PASS after fixer | Initial blockers: `docs/COMPARISON.md` stale CSS sizes 52,931/46,074; `docs/ARCHITECTURE.md` no-JS fully-expanded claim; `docs/I18N.md` overclaimed both-locale 320 px/200 %/dark coverage. Fixer `5e9ada3`: CSS 53,193/46,298 B; static-vs-default no-JS distinction; docs corrected after the e2e loop. Re-review PASS (docs tests 135, e2e Chromium 8). |
| STR | FAIL (1 blocker) | PASS after fixer | Initial blocker: `test/render/incident-density.test.ts` 858 lines / 18 tests over the 800 soft limit; `gate-evidence.md` false 799/14 counts and stale `tooling-config`/`visibleText` notes. Fixer moved doc-pin tests to new `test/docs/incident-density-docs.test.ts` (81 lines / 5 tests), compacted the render test to 799 lines / 14 tests (assertions intact), corrected evidence counts and notes. Re-review PASS (hygiene 55 over soft vs baseline 54; e2e spec 642 lines soft advisory accepted, hard 1,000; targeted 472 tests). |
| UXR | PASS, no blockers | PASS | Notes disposition: German 320 px/200 %/dark gap fixed by fixer loop + docs; weak 1x1-screenshot first-viewport assertion documented baseline accepted; no-JS visible/inert Copy failure pre-existing accepted; no-JS "hidden/inert" wording accepted; print `.logTools` cosmetic gap accepted (CSS/pin churn outweighs); `.incidentCause` inline lead accepted; attachment open/close state scenario now asserted e2e. |
| SEC | PASS, no blockers | PASS | Notes accepted: hostile `fileName` on wrapper summary/aria-label test polish only (same pre-escaped `name` path covered); `detailClass` interpolation pre-existing internal-only; client/CSP/selector scoping/static/no-JS/print/no-network verified. |
| ILA | FAIL (1 blocker) | PASS after fixer | Initial blocker: German 320 px/200 %/dark `.logBox`/`.incidentCause` was never rendered; `docs/I18N.md` overclaimed. Fixer added an English+German loop with the real German fixture, bounds/no-overlap/overflow/focus-outline/contrast/opened-log/state assertions; I18N wording corrected. Re-review PASS (i18n check 24; 71 targeted tests; en/de 232/232 keys, `client.*` 21 unchanged; minor English-plurals attribution note accepted). |
| CMP | FAIL (1 blocker) | PASS after fixer | Initial blocker: DROP-IN/gate host-row prose overstated that all six variants carried an incident panel / omitted triage reason / `Shown above`, and misstated static forms as "no open details". Fixer split uniform evidence from incident-specific evidence (rows 1, 2 + `display-uri-s9` fixture; rows 3–5 have no incident panel, row 5 has no triage), corrected static forms as open disclosures with no scripts/controls/wrappers, and added Playwright 1.66.1 / Chromium 161.0.8219.4 pins. Re-review PASS (no remaining overstatement; minor wording note accepted). |
| PCA | PASS, no blockers | PASS | Client 17,492 B / 0 B growth / SHA `c1800e45…` (strict 7 B headroom); `BASELINE_SCRIPT` 3,353 B unchanged; `REPORT_CSS` 46,298 B (+224 B, +0.486 %, `0bba59d6…`); bundles 511,479/438,683 B (+501 B each, +0.098 %/+0.114 %, ceilings 521,708/447,456 floor×1.02, no silent ceiling raise); report SHA `01e91040…` reproduced; declarations 83/90/106, manifest `13e5e7d1…`, public hashes/entry lists/source maps unchanged. Notes accepted: 7 B client headroom is the tightest bound; `d5381c3` is a separate test-only commit outside contract scope. |

### Trigger assessment

Triggered reviewers UXR, SEC, ILA, CMP and PCA all PASS; standard SCR, CR,
DAR and STR all PASS. One fixer commit `5e9ada3` resolved every blocker and was
re-reviewed PASS by DAR, STR, ILA and CMP. No blocker remains. Issue #43 stays
open for release closeout; workers did not close, archive, push, tag or stage.

## CI / verification record

- CI run **52900868460** on `0d7ff32` failed only `e2e-macos`: 2 WebKit tests in
  `test/e2e/incident-density.spec.ts` failed because after `summary.focus()` +
  `Tab`, the copy button was not focused (Safari's default keyboard navigation
  skips native buttons). Fixed by the `tabToCopyLog` helper using `Alt+Tab`
  (Option+Tab) fallback on macOS WebKit. All other jobs were green (Linux e2e
  on Chromium/Firefox/WebKit, check, package, workflows, hygiene).
- Final CI run **52903815193** on `5e9ada3`: success across **all 13 jobs**,
  including `e2e (chromium/firefox/webkit)` and `e2e-macos`. Container smoke
  run **52903815259** succeeded; CodeQL run **52903815140** succeeded.
- Local fixer-tree gate: `npm run check` **228 files / 4,641 passed / 64
  skipped** (4,705 tests); `npm run test:e2e` **918 tests / 894 passed / 24
  skipped, 0 failed**; `npm run package:check` 106 entries; `npm run hygiene`
  green (`checked 1342 tracked files and 1061 commits`, ratchet ok, 55 over
  soft); `openspec validate incident-panel-density --strict` valid with zero
  warnings; `openspec validate --specs` **10 passed / 0 failed** with the 16
  pre-existing long-requirement warnings.
- CodeQL alert **#118** (`test/report/redact-paths-report.test.ts:72`
  `visibleText` regex) was fixed in the separate test-only commit `d5381c3`
  by replacing the tag-strip regex with an equivalent manual scanner
  (exhaustive equivalence 488,281 cases). CodeQL runs **52900868427** and
  **52903815140** succeeded; alert state = **fixed** (`fixed_at`
  2026-12-31T04:25:27Z). Cross-reference: this is not part of the #43 contract
  scope, but it lies inside the review diff range `2dd248c..0d7ff32`.
- Evidence / open items: the 2026-12-31 DROP-IN report-shell row is recorded
  in `docs/DROP-IN-VALIDATION.md` (built CLI on the pinned 0.8.0 host rows;
  Chromium Windows smoke; packed host matrix is still required pre-release);
  no other spec-sync or open density notes remain; issue #43 remains open for
  release closeout.

### Handoff validation (2026-12-31, final tree)

- `openspec validate incident-panel-density --strict`: exit 0, zero warnings.
- `openspec validate --specs`: exit 0, 10 passed / 0 failed (16 pre-existing
  long-requirement warnings).
- `npx vitest run test/docs test/docs/incident-density-docs.test.ts`:
  18 files / 121 tests passed.
- `npm run hygiene`: green (`checked 1343 tracked files and 1062 commits`,
  ratchet ok, 384 files checked / 14 allowlisted / 55 over soft).
- `git status --short`: clean except the expected untracked sibling contract
  folder `openspec/changes/report-filter-print-polish/`.

Task 5.2 is complete; all tasks in `tasks.md` are ticked.
