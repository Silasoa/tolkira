# Proposal

## Why

Backlog item B-088 records that the internal-seam template's bundle expectation
"|Δ| ≤ 500 B hard range" is contradicted by its own internal-seam precedents:
status vocabulary moved `dist/index.js` by −579 B and the sidecar reader moved
`dist/cli.js` by −874 B (0.20 %). Esbuild rename cascades propagate through
unrelated locals, so a pure move does not stay inside a fixed byte range. The
operative rule is the stop condition: ±500 B per bundle is a diagnostic trigger
(a leave is diagnosed and recorded; PCA runs), and a bundle delta above 2 % per
bundle is a hard stop.

The old wording survives in frozen archived internal-seam precedents (multiple,
read-only history) and the B-088 row; no maintained internal-seam template doc
exists in the repository at HEAD. Archived changes are frozen history and are
not edited. The B-088 trigger is the next byte-identical internal seam; this
docs-only change resolves the wording now. No remote issue exists; the tracker
is B-088. If an issue is opened, one independent IR runs before posting. The
change is docs-only and independent of the 0.10.0 implementation order (any
time).

## What Changes

- Add the maintained internal-seam template doc
  `docs/agents/internal-seam-template.md` with the corrected per-bundle
  bundle-delta expectation: state the expected direction per bundle; a consumer
  bundle shrinks only if it carried both copies of the deduplicated code; a
  bundle that carried one copy can grow from the shared plumbing; esbuild
  rename cascades can move unrelated bytes; ±500 B per bundle is a diagnostic
  trigger (diagnose and record any leave; run PCA), and above 2 % per bundle is
  a hard stop. Keep the existing no-spec-delta (`skip_specs: true`) and
  acceptance-criteria-in-design structure for byte-identical internal seams.
- Link that template from the existing agent and contributor entry points
  (`AGENTS.md` and `docs/README.md`) so fresh agents find it before planning the
  next internal seam.
- Resolve B-088 in `docs/BACKLOG.md`: remove the open-table row and add a
  Resolved entry recording the corrected wording and the per-bundle rule.
- Do not edit archived change history, production code, tests, scripts,
  `package.json`, specs or other docs.

Out of scope: changing the 2 % stop rule, bundle ceilings, parity fixture,
`performance` spec (its existing 2 % stop requirement already states the rule),
production behavior, tests or release/changelog work.

## Capabilities

No spec delta: this is a docs-only wording correction with no behavior change.
`skip_specs: true` follows the repository's internal-seam docs-only precedent
(archived `2026-11-28-sidecar-reader`, `2026-11-28-status-vocabulary` and
`2026-11-29-path-identity` `.openspec.yaml`). Acceptance criteria are AC1-AC5 in
`design.md` and are checked by the commands in `tasks.md`.

## Impact

- Production, tests, CLI, API, output bytes, bundles, tarball contents:
  unchanged; no dependency change.
- Docs: one new short template doc, two small links (`AGENTS.md`,
  `docs/README.md`), and the B-088 ledger update in `docs/BACKLOG.md`.
- Tests: no test pins the old phrase or the template wording in `test/`
  (searched with `rg` for "500 B", "hard range", "Internal seam"); no test
  update is needed. `npm run hygiene` and `npm run check` stay green.
