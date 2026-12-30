# Gate evidence — seam-template-doc-wording (B-088)

Docs-only change. Per `docs/agents/review.md` docs-only work skips the blind
post-implementation reviewer swarm; the coordinator reviews the diff and runs
the gate.

## Pre-edit evidence (task 1.1)

### PIR — Parity & Vision: PASS, no blockers

- No maintained internal-seam template doc exists at HEAD (`docs/agents/` has
  only `domain.md`, `issue-tracker.md`, `review.md`, `triage-labels.md` and
  `visual-history.md`).
- The old `|Δ| ≤ 500 B hard range` wording survives only in multiple frozen
  archived precedents and the B-088 row in `docs/BACKLOG.md`; archives are
  read-only history and are not edited.
- No test pins `500 B`, `hard range` or `Internal seam`.
- `skip_specs: true` matches the archived internal-seam docs-only precedents
  (`2026-11-28-sidecar-reader`, `2026-11-28-status-vocabulary`,
  `2026-11-29-path-identity`).
- Non-blocking note (already fixed in the contract): the archive claim was
  reworded to "multiple read-only frozen archives" instead of an exhaustive
  list.

### DXR — Developer Experience & Integration: PASS, no blockers

- Linking `docs/agents/internal-seam-template.md` from `AGENTS.md` and
  `docs/README.md` follows the existing agent-docs pattern.
- `docs/README.md` links agent docs that are not in the npm tarball
  (`issue-tracker.md`, `visual-history.md`); the new link is consistent and
  breaks no integration or package contract.
- Non-blocking note: the template is contributor/agent-facing only; no CLI,
  API, output bytes, bundles or tarball contents change.

### Explicit maintainer spec approval

- User card `spec-approval-010` on 2026-12-28 ("Alle 8 Specs freigeben
  (Empfohlen)") approved all eight 0.10.0 contracts, including this docs-only
  change: add `docs/agents/internal-seam-template.md`, link it from `AGENTS.md`
  and `docs/README.md`, resolve B-088 in `docs/BACKLOG.md`, no archived edits,
  no test changes.

### Spec validation

- `openspec validate seam-template-doc-wording --strict` — exit 0 (valid;
  `skip_specs` info).
- `openspec validate --specs` — exit 0 (10 passed, 0 failed).

## Baseline verification (task 1.2)

- Branch `main`, HEAD `13a761e`; tree clean apart from untracked sibling
  `openspec/changes/*/` contract folders.
- `rg` confirms the old wording exists only in frozen archived precedents
  (`openspec/changes/archive/**`) and the B-088 row (`docs/BACKLOG.md`); no
  maintained internal-seam template doc exists at HEAD.
- `rg -n "500 B|hard range|Internal seam" test/` returns no match (no test pin
  to update).

## Implementation verification (tasks 2.1–2.4)

- Added `docs/agents/internal-seam-template.md` with the corrected per-bundle
  wording (expected direction per bundle, both copies, esbuild rename cascades,
  ±500 B diagnostic trigger with diagnose/record/PCA, above 2 % per bundle hard
  stop) plus the no-spec-delta/`skip_specs` and acceptance-criteria-in-design
  structure.
- Linked the template from `AGENTS.md` and `docs/README.md`; all existing
  entries and headings stay intact.
- Removed the open B-088 row in `docs/BACKLOG.md` and added a Resolved entry;
  other rows, historical notes and archived changes untouched.
- Diff scope: `docs/agents/internal-seam-template.md`, `AGENTS.md`,
  `docs/README.md`, `docs/BACKLOG.md`, plus this change folder. No `src/`,
  `test/`, `scripts/`, `package.json`, `package-lock.json` or
  `openspec/specs/` changes.
- `rg` confirms the template states the ±500 B diagnostic trigger and the 2 %
  per-bundle hard stop, no maintained doc states a fixed `|Δ| ≤ 500 B` hard
  range, and `rg -n "500 B|hard range|Internal seam" test/` returns no match
  (exit 1); no test change needed.

## Gate results (task 3.1)

- `npm run hygiene` — PASS: checked 1278 tracked files and 1041 commits;
  ratchet ok (360 files checked, 14 allowlisted, 53 over soft).
- `npm run check` — PASS: i18n check 24 passed; assets, typecheck, lint,
  knip, format check and build green; coverage run 210 test files passed,
  4401 passed, 64 skipped (4465 total).
