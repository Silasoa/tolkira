# Tasks

## 1. Spec gate and pre-check

- [x] 1.1 Run PIR + DXR blind reviews over the proposal, design and tasks;
  record findings, verdicts and explicit user spec approval before editing
  docs.
This docs-only change is independent of the agreed 0.10.0 implementation order
and may run at any time.

- [x] 1.2 Verify the baseline: clean tree on the approved 0.10.0 start commit;
  `rg` confirms the old wording exists only in frozen archived precedents
  (multiple, read-only) and the B-088 row, no maintained template doc exists,
  and `rg -n "500 B|hard range|Internal seam" test/` returns no match (no test
  pin to update).

## 2. Docs-only implementation

- [x] 2.1 Add `docs/agents/internal-seam-template.md` with the corrected
  internal-seam template wording from `design.md`: per-bundle expected
  direction (a consumer bundle shrinks only if it carried both copies;
  esbuild rename cascades propagate through unrelated locals), ±500 B per
  bundle as a diagnostic trigger (diagnose and record a leave; PCA runs), and
  above 2 % per bundle as a hard stop. Include the no-spec-delta/skip_specs and
  acceptance-criteria-in-design template structure; do not state a fixed
  `|Δ| ≤ 500 B` hard range.
- [x] 2.2 Link `docs/agents/internal-seam-template.md` from the `AGENTS.md`
  onboarding list and the `docs/README.md` agent docs list, preserving all
  existing entries and headings.
- [x] 2.3 Resolve B-088 in `docs/BACKLOG.md`: remove the open-work table row
  and add a Resolved entry naming this change, the corrected per-bundle wording
  and the diagnose/2 % stop rule. Do not edit frozen archived changes,
  historical 0.9.0 exception notes or other backlog rows.
- [x] 2.4 Verify the diff is docs-only and limited to
  `docs/agents/internal-seam-template.md`, `AGENTS.md`, `docs/README.md` and
  `docs/BACKLOG.md`; `rg` confirms the template states the diagnostic trigger
  and 2 % per-bundle stop and no maintained doc states `|Δ| ≤ 500 B` as a hard
  range; `rg -n "500 B|hard range|Internal seam" test/` still returns no test
  pin. No test change is needed.

## 3. Gate and handover

- [x] 3.1 Run `npm run hygiene` and `npm run check`; confirm green. Docs-only
  work skips the blind reviewer swarm per `docs/agents/review.md`; the
  coordinator reviews the diff.
- [x] 3.2 Commit after approval with a `docs:` prefix and B-088/change
  reference; no model names and no `Co-authored-by` trailer. Workers do not
  archive, tag, stage or publish.
