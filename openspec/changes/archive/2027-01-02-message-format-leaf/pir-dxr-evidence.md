# PIR and DXR review evidence

Change: `message-format-leaf` (backlog **B-057**), internal seam with
`skip_specs: true`. No production code, test, generated-asset or pin change
existed at any review base; only planning files under `openspec/changes/` and
the gitignored local review notes changed. Reviews were blind and read-only.
Fresh audit and proposal commit chain: `3d3b7d2` (audit), `44e8191` (proposal),
`6fc0cda` (feature-layout-planner sibling), `16ef2af`, `4e2ed22`, `010e314`
(round-2/3 revisions and wording polish).

## Review rounds and verdicts

| Round | Base | PIR | DXR |
| --- | --- | --- | --- |
| 1 | `6fc0cda` | FAIL — 1 BLOCKER, 1 MAJOR, 2 MINOR | FAIL — 2 BLOCKERs, 1 MAJOR, 4 MINOR |
| 2 | `16ef2af` | PASS — 6 MINOR | FAIL — 1 BLOCKER, 3 MINOR |
| 3 (DXR re-review) | `4e2ed22` | not re-run (PASS with wording-only minors) | PASS — 3 MINOR |

Round-1 findings resolved in `16ef2af`: pinned parity tests added to file scope
(`test/tooling/build-parity.test.ts` with every enumerated pin,
`test/report/display-uri-hardening-s9.test.ts` line-neutral at the pinned 2,069
lines, `test/pdf/pdf-size-warning-api.test.ts`, `test/fixtures/build/parity.json`
re-record carve-out); build-parity re-record procedure and outcome policy made
explicit; AC4 string/empty/missing/edge probes added; catalog stray-`}`
regression test; leaf/API evidence, evidence paths, DROP-IN reason and docs
targets fixed. Round-2 findings resolved in `4e2ed22`: verification order runs
pre-update facts → build/`package:check` → `npm run parity:update` → pins/docs
→ byte/coverage/browser gate → reviews/fixer → explicit final full gate (5.2:
`hygiene`, `check`, `test:e2e`, `package:check`) in `gate-evidence.md`, commit
only after the final gate; DROP-IN fallback full five-row host matrix;
line/range arithmetic; structural catalog-test assertions; dynamic catalog-key
parity iteration. Round-3 minor wording notes folded in `010e314` (pre-review
gate adds `hygiene`; PDF pin scope wording; exact I18N quote).

## Coordinator decisions recorded in the contract

- Sequencing: `message-format-leaf` lands first; `feature-layout-planner` is
  rebased on it (expected 92/108/85/89 after this slice's 91/107/84/88).
- `skip_specs: true` accepted per `docs/agents/internal-seam-template.md` and
  archived internal-seam precedents; catalog stray-`}` tightening is a
  test-only validation correction covered by AC3 with an inline regression
  test.
- Build-parity re-record is part of change approval, only through
  `npm run parity:update -- "--baseline=…"` preserving the `0.9.0`/`2b57000`
  lineage tokens; record pre-update facts and diff; if all JS bundles are
  byte-identical keep baselines/ceilings and update only counts/hashes; if any
  bundle shifts re-baseline through that path with old→new diagnosis (±500 B
  diagnostic, >2% stop) and update `expectedPreChangeBytes`/ceilings
  consistently.
- DROP-IN no-host-row exception accepted because every observable output byte
  is identical; reason is recorded in `gate-evidence.md`.

## Validation

- `openspec validate message-format-leaf --strict --no-interactive` → valid
  (`skip_specs` accepted) at `010e314`.
- `npm run hygiene` → `hygiene: ok` (410 files, 14 allowlisted, 60 over soft)
  at `010e314`.
- No implementation exists; user approval of the proposal is pending.
