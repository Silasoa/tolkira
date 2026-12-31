# Design

## Context

B-088 comes from the SCR and PCA findings of the 2026-11-28 sidecar-reader
review: the internal-seam template's bundle expectation `|Δ| ≤ 500 B hard range`
is contradicted by its own precedents, the status-vocabulary seam (`dist/index.js`
−579 B) and the sidecar-reader seam (`dist/cli.js` −874 B, 0.20 %, diagnosed as
an esbuild rename cascade through unrelated locals). The operative rule is the
stop condition: ±500 B per bundle is a diagnostic trigger (diagnose and record a
leave; PCA runs) and a delta above 2 % per bundle is a hard stop. The later
`2026-11-29-path-identity` and `2026-11-30-output-dotdot-identity` internal seam
contracts already use the corrected per-bundle wording.

At HEAD there is no maintained internal-seam template doc. The old wording
exists in frozen archived internal-seam precedents (multiple, read-only
history) plus the B-088 backlog row; the frozen archives are not an exhaustive
list to edit. Archives are frozen history (the release spec says maintained
notes stay current "without rewriting frozen archive history"), so this change
adds a small maintained template doc and leaves archives untouched. Existing
`performance` spec requirements already pin the per-bundle 2 % stop (`Concrete
complexity criterion`, `No runtime dependency added`), so no spec delta is
needed.

Sequence: docs-only and independent of the agreed 0.10.0 implementation order
(`ci-browser-matrix` #46 -> `container-install-smoke` #45 -> docs-only
`seam-template-doc-wording` any time -> `email-metadata` ->
`opt-in-path-redaction` -> `strip-ansi-cr-fast-path` -> `incident-panel-density`
#43 -> `report-filter-print-polish` #42 last). It may run at any time and does
not touch production, tests or pins.

No test pins the old wording: `rg` over `test/` for "500 B", "hard range" and
"Internal seam" returns no matches, so no test update is required.

## Goals / Non-Goals

**Goals:**

- Record the corrected internal-seam template wording and per-bundle delta
  expectation in one maintained agent doc.
- Make the corrected wording discoverable from the existing agent entry points.
- Resolve B-088 in `docs/BACKLOG.md`.

**Non-Goals:**

- Editing archived changes, historical backlog notes, `performance` specs,
  bundle ceilings/parity, code, tests, scripts, `package.json` or
  `package-lock.json`.
- Changing the 2 % stop rule, adding a new review role, or adding dependencies.

## Decisions

### Target file and links

Add `docs/agents/internal-seam-template.md` as the maintained internal-seam
template doc. Link it from the `AGENTS.md` "Read first (onboarding)" list and
from the `docs/README.md` agent docs list (one line each), keeping existing
entries and section headings intact. The template stays short: it records the
internal-seam template wording for byte-identical refactors, the corrected
bundle expectation and the stop-condition line. This follows the repository's
convention of small agent docs under `docs/agents/` and its byte-identical
internal-seam precedent (`skip_specs: true`, acceptance criteria in `design.md`).

### Corrected wording (AC1)

The template doc must state the per-bundle expectation and keep the current
stop rule, using this wording (or equivalent):

> **Bundle expectation (per bundle).** Measure `dist/index.js`, `dist/cli.js`
> and `dist/compat/cucumber-html-reporter.js` before and after. State the
> expected direction per bundle: a consumer bundle shrinks only if it carried
> both copies of the deduplicated code; a bundle that carried one copy can grow
> from the shared leaf's plumbing. Even a pure move can shift unrelated bytes
> because esbuild rename cascades propagate through unrelated locals, so do not
> state `|Δ| ≤ 500 B` as a hard range. ±500 B per bundle is a diagnostic
> trigger: a leave is diagnosed (line-by-line diff against the pre-change
> build) and recorded, and PCA runs; a delta above 2 % per bundle is a hard
> stop.

And in its stop conditions:

> A bundle delta outside the ±500 B diagnostic trigger → diagnose and record;
> above 2 % per bundle → stop.

The template must not present any fixed byte range (including `|Δ| ≤ 500 B`) as
a hard acceptance range.

### Acceptance criteria

- **AC1 — Corrected template wording.** `docs/agents/internal-seam-template.md`
  exists, contains the corrected per-bundle expectation (expected direction per
  bundle; both copies; esbuild rename cascade; ±500 B diagnostic trigger with
  diagnose/record/PCA; above 2 % per bundle hard stop), and does not state a
  fixed `|Δ| ≤ 500 B` hard range.
- **AC2 — Discoverable links.** `AGENTS.md` and `docs/README.md` each link to
  `docs/agents/internal-seam-template.md`, and all existing links/headings stay
  intact.
- **AC3 — B-088 resolved.** `docs/BACKLOG.md` no longer lists B-088 in the open
  work table and records a Resolved entry naming this change, the corrected
  wording and the per-bundle rule; historical B-057/0.9.0 exception notes and
  other rows are untouched.
- **AC4 — Scope held.** Archived changes, production `src/`, `test/`,
  `scripts/`, `package.json`, `package-lock.json`, `openspec/specs/` and other
  docs are untouched; no dependency is added.
- **AC5 — Gates green.** `npm run hygiene` and `npm run check` are green;
  `rg` over `test/` for "500 B", "hard range" and "Internal seam" still returns
  no test pin, so no test change is needed.

## Risks / Trade-offs

- **External workflow copy.** If the maintainer's external spec-author workflow
  also carries the old template wording outside the repository, the same
  corrected wording must be applied there when that copy is next edited; this
  change makes the in-repository template canonical and resolves B-088.
- **Docs-only review.** Per `docs/agents/review.md`, docs-only work skips the
  blind reviewer swarm; the coordinator reviews the diff and runs the gate. If
  a reviewer finds a factual error in the wording, fix it before commit.
- **No spec delta.** `skip_specs: true` is correct because no behavior changes;
  a future change that changes bundle budgets or behavior needs its own spec
  delta.
