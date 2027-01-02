# Blind review evidence

Change: `feature-layout-planner` (backlog **B-057**), `skip_specs: true`
internal seam, second of the two approved 0.11.1 slices and rebased on landed
`message-format-leaf` (`fc2e6b4`). Review base round 1: `main` HEAD `5d2f3b5`
(diff `fc2e6b4..5d2f3b5`). Fixer pass: `d4e7f03` (separate worker, not the
implementer of record). Round-2 re-review base: `d4e7f03` (`HEAD e95fcc9` adds
only the unrelated `docs/BACKLOG.md` rows B-106–B-109). Reviewers were blind
and read-only; they did not receive the implementer's self-report.

## Reviewer set

Tasks 5.1 requires SCR, CR, DAR and STR; PCA only if a bundle delta leaves the
±500 B bar or the change counter reaches three. Measured bundle deltas:
`dist/cli.js` 517,384 → 517,728 B (+344 B), `dist/index.js`
441,316 → 441,660 B (+344 B), compat ESM/CJS byte-identical — within ±500 B
and well below 2 %, re-baselined through the approved
`npm run parity:update -- "--baseline=…"` path. PCA not triggered. SEC, CMP,
UXR, ILA not triggered (internal renderer seam; every observable output byte
unchanged; DROP-IN no-host-row exception accepted and recorded in
`gate-evidence.md`).

## Round 1 verdicts on `5d2f3b5`

| Role | Verdict | Findings |
| --- | --- | --- |
| SCR — Spec-Compliance | FAIL | 1 BLOCKER: the two severity-order comment lines were wrapped in `/* ... */` with column-0 `//` instead of moved verbatim as the original two-space-indented `//` line comments; source pin had the mis-specified unindented expectation. All other AC1–AC8 checks passed. |
| CR — Code Review | FAIL | Same 1 BLOCKER (non-verbatim comment workaround hurting readability); everything else passed (moved layout body verbatim after approved renames, markup/order unchanged, purity/imports clean, pins consistent). |
| STR — Structure/Test-Health | PASS | 1 MAJOR: same comment workaround forced by the over-strict Red pin (production formatting coupled to a brittle test). 1 MINOR: brittle exact import-line pins for `scenarios.ts`. |
| DAR — Documentation & Agent-Readability | PASS | 3 MINOR: planner line estimate "~130" vs measured file; hygiene snapshot predated the implementation commit; `docs/ARCHITECTURE.md` required sentence ended with `;` instead of the quoted `.` |

## Fixer pass (`d4e7f03`)

The separate fixer applied the review findings without weakening acceptance
intent; SCR/CR/STR explicitly authorized correcting the mis-specified comment
pin:

- `src/render/feature-layout.ts`: restored the original two-space-indented
  `//` comment lines directly above `const idIndex` inside `planFeature`.
- `test/render/feature-layout.test.ts`: comment pin now asserts exact indented
  two-line text, adjacency and placement after `export function planFeature(`
  and immediately before `const idIndex = new Map(`; raw import-line pins
  replaced with `namedImports`/`importSpecifiers` assertions while retaining
  all banned-symbol, usage and comment-absence clauses.
- Docs/evidence: planner size recorded as measured (145 at creation; 143
  final), hygiene snapshots labelled pre-commit vs post-commit,
  `docs/ARCHITECTURE.md` now carries the exact AC8 sentence ending with `.`
  followed by the new `steps.ts` sentence, workaround wording removed.

Full gate re-run after the fixer pass, all green: `npm run format:check` (467
files); focused tests (77 passed); `npm run hygiene` (pre-commit 1,484
tracked / 1,180 commits / 414 ratchet files; post-commit 1,484 / 1,181 / 414);
`npm run check` (249 files, 4,893 passed, 64 skipped; coverage 96.68 %
statements, 92.92 % branches, 97.43 % functions, 97.61 % lines);
`npm run test:e2e` (1,005 tests, 940 passed, 65 skipped, 0 failed);
`npm run package:check` (publint `All good!`, attw green, 108 tarball
entries).

## Round 2 re-review verdicts on `d4e7f03`

| Role | Verdict | Findings |
| --- | --- | --- |
| SCR | PASS | 2 MINOR wording: stale "145 lines" claim (actual 143 after fixer); AC3 wording about the one-line type-import pin vs the STR-replaced semantic `namedImports` pin |
| CR | PASS | 1 MINOR wording: same 145 vs 143 line-count claim |
| STR | PASS | 1 MINOR wording: same 145 vs 143 line-count claim |

DAR round-1 verdict PASS (minors fixed in `d4e7f03`) was not re-run. The
round-2 wording minors were folded by the coordinator: planner final size 143
lines recorded in `proposal.md`, `design.md` and `gate-evidence.md`; AC3
wording aligned to semantic named-import assertions.

## Outcome

All required reviewers PASS; task 5.1 ticked. Local commit chain:
`159d7b7` (TDD-Red) → `5d2f3b5` (implementation) → `d4e7f03` (fixer) →
`e95fcc9` (unrelated BACKLOG docs) → coordinator evidence commit. Both
approved 0.11.1 slices are complete; no version bump, changelog, tag, stage
or publish in this change.
