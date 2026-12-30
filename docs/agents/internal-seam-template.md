# Internal-Seam Template (Tolkira)

Template for a byte-identical internal seam: a behaviour-preserving refactor
that moves shared code behind a seam without changing report, CLI, summary or
declaration output bytes. For the current stop rule, see the `performance`
spec; this doc records the template wording.

## Change structure

- **No spec delta.** Set `skip_specs: true` in the change's `.openspec.yaml`
  when no behaviour changes; acceptance criteria live in `design.md`.
- Write the usual `proposal.md`, `design.md` and `tasks.md`. State the scope
  and non-goals, the exact byte-identity contract, the seam boundary, and the
  verification commands.
- Do not bundle a refactor with a behaviour or markup change; fold small
  cleanups into the change that touches the area.

## Bundle expectation (per bundle)

Measure `dist/index.js`, `dist/cli.js` and `dist/compat/cucumber-html-reporter.js`
before and after. State the expected direction per bundle: a consumer bundle
shrinks only if it carried both copies of the deduplicated code; a bundle that
carried one copy can grow from the shared leaf's plumbing. Even a pure move can
shift unrelated bytes because esbuild rename cascades propagate through
unrelated locals, so do not state `|Δ| ≤ 500 B` as a hard range. ±500 B per
bundle is a diagnostic trigger: a leave is diagnosed (line-by-line diff against
the pre-change build) and recorded, and PCA runs; a delta above 2 % per bundle
is a hard stop.

## Stop conditions

- A bundle delta outside the ±500 B diagnostic trigger → diagnose and record;
  above 2 % per bundle → stop.
- Report, CLI, summary, CI, email or history output bytes change → stop.
- `dist/index.d.ts` changes unless the change is deliberately declaration-level
  → stop.
- An unrelated module, dependency, CLI option or package export moves → stop.
