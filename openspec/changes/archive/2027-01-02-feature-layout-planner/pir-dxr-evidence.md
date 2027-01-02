# PIR and DXR review evidence

Change: `feature-layout-planner` (backlog **B-057**), internal seam with
`skip_specs: true`. No production code, test, generated-asset or pin change
existed at any review base; only planning files under `openspec/changes/` and
the gitignored local review notes changed. Reviews were blind and read-only.
Fresh audit and proposal commit chain: `3d3b7d2` (audit), `44e8191` (sibling),
`6fc0cda` (this proposal), `16ef2af`, `4e2ed22`, `010e314` (round-2/3 revisions
and wording polish).

## Review rounds and verdicts

| Round | Base | PIR | DXR |
| --- | --- | --- | --- |
| 1 | `6fc0cda` | PASS — 5 MINOR | FAIL — 3 BLOCKERs, 1 MAJOR, 2 MINOR |
| 2 | `16ef2af` | PASS — 6 MINOR | PASS — 1 MAJOR, 4 MINOR |
| 3 (DXR re-review) | `4e2ed22` | not re-run (PASS) | PASS — 3 MINOR |

Round-1 findings resolved in `16ef2af`: build-parity re-record procedure,
outcome policy and every pinned-test scope (build-parity.test.ts pins,
display-uri-hardening-s9.test.ts line-neutral 2,069, pdf-size-warning-api.test.ts);
exact line arithmetic (`713 − 120 + 3 = 596`, comment moved into planner,
compact one-line type import, `FeatureLayout` consumed by the new test);
sibling sequencing counts registered; AC2 edge rows, exact docs sentences,
per-bundle direction, evidence paths. Round-2 findings resolved in `4e2ed22`:
AC1/AC3 source-pin assertions in `test/render/feature-layout.test.ts`
(planner import whitelist; `scenarios.ts` uses `planFeature`, imports
`displayUri` from `../display-path.js`, no `interface RenderItem`/
`interface RuleBlock`, no `const inputIndex`/`const groups`/`const ruleBlocks`,
no `topItems.sort`, no moved comment); characterization count (21 pins),
verbatim comment handling, count-free ARCHITECTURE declaration sentence,
concrete `ruleId` fixture shape, full five-row DROP-IN fallback, exact doc
replacement sentences, sibling `render-modules.test.ts` pin preserved,
`item.ruleId` wording, gate order with no pre-gate commit. Round-3 minor
wording notes folded in `010e314` (exact pin strings in proposal; count-free
sentence mandatory; exact scenarios.ts replacement sentence).

## Coordinator decisions recorded in the contract

- Sequencing: `message-format-leaf` lands first; this change rebases on it and
  re-measures counts/hashes (expected 91/107/84/88 → 92/108/85/89).
- `skip_specs: true` accepted per `docs/agents/internal-seam-template.md` and
  archived internal-seam precedents.
- Build-parity re-record is part of change approval, only through
  `npm run parity:update -- "--baseline=feature-layout-planner over
  message-format-leaf over … 0.9.0 baseline 2b57000"`; record pre-update facts
  and diff; byte-identical JS bundles keep baselines/ceilings (compat ESM/CJS
  expected byte-identical); any shift is re-baselined through that path with
  old→new diagnosis (±500 B diagnostic, >2% stop) and consistent
  `expectedPreChangeBytes`/ceiling updates.
- DROP-IN no-host-row exception accepted because every observable output byte
  is identical; reason is recorded in `gate-evidence.md`.

## Validation

- `openspec validate feature-layout-planner --strict --no-interactive` → valid
  (`skip_specs` accepted) at `010e314`.
- `npm run hygiene` → `hygiene: ok` (410 files, 14 allowlisted, 60 over soft)
  at `010e314`.
- No implementation exists; user approval of the proposal is pending.
