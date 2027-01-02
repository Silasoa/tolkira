# Proposal

## Why

`CliOptions` (36 fields, `src/cli/options.ts:16-54`) mirrors `CliPlan`
(40 fields, `src/cli/plan.ts:33-95`). The same optional fields are guarded and
copied twice: `planOptions` builds `CliOptions` with guarded assignments at
`src/cli/options.ts:294-338`, then `planCli` copies those same values into
`CliPlan` with another guarded-assignment block at
`src/cli/plan.ts:306-343`. Every new flag therefore touches `args.ts`,
`options.ts`, `plan.ts` and `execute.ts`, and a missing copy in either block
silently drops a flag from the plan.

This is B-108 in `docs/BACKLOG.md:51`, from the 2027-01-02 architecture report
candidate 3 ("Collapse the `CliOptions` mirror into `CliPlan`",
`research-internal/architecture-review-2027-01-02.html#cli-options-plan`,
rated "Worth exploring"). The archived design constraint says `planOptions`
was exported only as a test seam and the path-collision order/messages and
`CliPlan.writes`/`stdout` must stay unchanged.

This change takes the smallest seam reduction that removes the mirror without
changing behavior: `CliOptions` stays the one declared option field list,
`CliPlan` inherits its shared fields through an explicit `Omit` and declares
only plan-specific/transformed fields, and `planCli` spreads the shared
values once instead of copying them field by field. The existing
`planOptions` test seam, the 618-line checks 1-23 oracle
(`test/cli/cli-plan-options.test.ts`), the structural pin in
`test/cli/cli-options-execute.test.ts:281-405` and the
`codebase-structure-ratchet` module split stay intact.

Full collapse (deleting `options.ts`/`CliOptions`/`planOptions` and moving
checks 1-23 into `plan.ts`) was considered and rejected for this slice: it
would force a rewrite of the checks 1-23 oracle and the structural test that
deliberately moved `planOptions` out of `plan.ts`, delete an internal
declaration (package counts 92/108/85/89 to 91/107/84/88), and grow `plan.ts`
to roughly 600 lines. It removes the same mirror at much higher review and
test-contract churn. If the reviewer set finds the mirror still incomplete
under the smaller reduction, the stop condition sends the design back before
implementation.

No remote tracking issue exists yet; the tracker is local backlog row B-108.
If an issue is opened for this work, one independent IR (Issue Review) runs
before it is posted.

## What Changes

- `src/cli/plan.ts` becomes the only changed production file. `CliPlan`
  declares `extends Omit<CliOptions, 'details' | 'meta' | 'maxSize' | 'accent'
  | 'logo' | 'attachmentRoots'>` and adds exactly the ten plan-specific or
  transformed fields (`mode`, `details`, `metadata`, `accent`, `logoDataUri`,
  `maxSizeMb`, `attachmentRoots`, `writes`, `stdout`, `exitCodes`). The
  38-line guarded copy block at `plan.ts:306-343` becomes one destructure/
  spread of the shared fields plus conditional assignments for the four
  transformed values (`details`, parsed `accent`, `logoDataUri`, validated
  `attachmentRoots`). Raw `meta`, `maxSize`, `logo`, raw `accent` and raw
  `attachmentRoots` never reach the plan object.
- `src/cli/options.ts` stays unchanged: `CliOptions` is the single declared
  list of the 30 shared option fields; `planOptions`, `fail`, `fromError`,
  `CliOptionsResult` and `CliFailure` keep their names, behavior and exports.
  `src/cli/args.ts`, `execute.ts`, `cli.ts`, `paths.ts`, `logo.ts`,
  `capabilities.ts` and `warnings.ts` are unchanged. Help/usage text, error
  order/messages, path checks, attachment-root validation, logo/metadata
  parsing, stdout policy, write order and exit codes are untouched.
- Add `test/cli/cli-plan-seam.test.ts`: structural pin for the one-field-list
  shape and no guarded shared-field copies, plus runtime own-property-value/
  absence matrix (raw fields absent, derived fields correct, empty-string and
  false-boolean boundaries, action/usage/error-order anchors) covering ISTQB
  equivalence classes, decision table, boundaries and pairwise cases.
- Update only the two CLI structural pins that currently parse two interface
  bodies: `test/cli/pdf-tagged-cli.test.ts:162-198` and
  `test/cli/pdf-sandbox-cli.test.ts:158-193`. They now assert the field and
  sibling PDF fields on the single `CliOptions` field list and assert that
  `CliPlan` inherits them (not listed in the `Omit` exclusions); runtime plan
  assertions and every sibling field stay checked.
- Re-record the build-parity fixture through the approved npm path and update
  only the measured pins: `test/fixtures/build/parity.json`,
  `test/tooling/build-parity.test.ts`,
  `test/report/display-uri-hardening-s9.test.ts` (exactly 2,069 lines,
  line-neutral), and `test/pdf/pdf-size-warning-api.test.ts`. Entry/declaration
  counts stay 92/108/85/89 (84 `.d.ts` + 1 `.d.cts`), `options.d.ts` stays
  byte-identical, `plan.d.ts` and the manifest hash change, public hashes and
  report SHA stay identical. Bundle policy is measured: `dist/cli.js` may
  shrink (duplicate copy block removed), `dist/index.js` and both compat
  bundles are expected byte-identical; a ±500 B shift is diagnosed and
  recorded, above 2% per bundle is a stop.
- Add one sentence to `docs/ARCHITECTURE.md` after the `planCli` paragraph
  (`:1233-1238`) documenting the single option field list and the inherited
  plan fields. No GLOSSARY, README, changelog, package, spec, backlog or
  other doc edit.

Out of scope, deliberately:

- Any CLI-observable change: help/usage/version/capabilities bytes, first-error
  order, error text, path checks and collision asymmetry, `attachmentRoots`
  normalization, logo/metadata/accent parsing, stdout confirmations, write
  order, manifest/index bytes or exit codes (0/1/2/3).
- Removing `options.ts`, `CliOptions`, `planOptions`, `fail` or `fromError`;
  removing or rewriting `test/cli/cli-plan-options.test.ts` or the structural
  oracle in `test/cli/cli-options-execute.test.ts`; `executePlan` changes or
  write-tail deduplication (B-105); `writePdf` positional parameters (B-104);
  path-check table redesign; new flags or fields; `CliPlan` becoming public
  API.
- Other B-101..B-107 and B-109 candidates, `docs/BACKLOG.md` edits, any
  report/email/PDF/history/summary/CI behavior, fixtures/goldens other than
  the approved `parity.json` re-record, a new dependency, version bump,
  changelog entry, tag, stage or publish.

## Capabilities

No spec delta: this is a byte-identical internal seam, so `skip_specs: true`
is set per `docs/agents/internal-seam-template.md` and the archived
`2026-11-26-0.7-cli-plan-execute`, `2026-11-28-sidecar-reader`,
`2027-01-02-message-format-leaf` and `2027-01-02-feature-layout-planner`
precedents. Acceptance criteria AC1-AC8 live in `design.md` and are exercised
by the tests in `tasks.md`. The observable CLI contract stays in the main
`cli-api` specs unchanged.

## Impact

- Public API: unchanged. `src/index.ts`, `package.json`, `dist/index.js`,
  `dist/index.d.ts` hash
  `1a222efaa19b32559f98f3431dd4faccaaca251e91d3578c057034e7066c6d0d` and the
  compat declaration hashes stay byte-identical. No new flag, export,
  dependency or package entry.
- Output bytes: unchanged. Report parity SHA
  `eba3e40494b60c50c1ff557daa2191e91156ba9d7ebe24810582d946563b79a3`,
  characterization hashes, goldens, help (`4168` B / `8fb22b03…`), version
  (`7` B / `fe8b2341…`), capabilities (`1464` B / `371eeb78…`), bare usage
  (`4168` B / `8fb22b03…` on stderr), summary/CI/email/history/manifest/index
  bytes and client/CSS/catalog bytes stay identical.
- Package and declarations: entries/counts unchanged (92 dist, 108 tarball,
  89 non-map, 85 declarations = 84 `.d.ts` + 1 `.d.cts`).
  `dist/cli/options.d.ts` stays byte-identical
  (`98d4cc61851561f3a64e02f268914223fe45fe488900d02a79d6fad08a04de03`);
  `dist/cli/plan.d.ts` changes (`dfd6715b…` to measured) to declare the
  inherited `CliOptions` projection, and the declaration-manifest SHA changes
  from `49016604…` to measured. Public hashes and report SHA stay unchanged.
  Parity re-record uses the approved npm path with baseline label
  `cli-plan-collapse over 0.11.1 release on feature-layout-planner over
  message-format-leaf over 0.11.0 release … on 0.9.0 baseline 2b57000`,
  preserving the lineage tokens.
- Bundles: current pairs are `dist/cli.js` 517,728/528,082 B,
  `dist/index.js` 441,660/450,493 B, compat ESM 18,761/19,136 B and compat CJS
  300/306 B. Expected outcome: `dist/cli.js` shrinks slightly or stays near
  flat (one duplicate field-copy block removed), `dist/index.js` and compat
  bundles stay byte-identical; any shift is re-baselined only through the
  approved path, diagnosed and recorded (±500 B diagnostic trigger, above 2%
  per bundle stop). No old ceiling is claimed unconditionally.
- Test surface: one new `test/cli/cli-plan-seam.test.ts`; two structural pin
  updates in `pdf-tagged-cli.test.ts` / `pdf-sandbox-cli.test.ts`; measured
  parity pin updates in the files listed in `design.md`. No assertion is
  deleted, skipped or loosened; no suppression directive is added.
- DROP-IN: no host row is proposed for coordinator acceptance because the
  change is a byte-identical CLI-only internal seam: no input adapter,
  report-shell markup/CSS, print/PDF/email behavior or compatibility shim
  changes and every observable output byte stays identical. The accepted
  reason is recorded in `openspec/changes/cli-plan-collapse/gate-evidence.md`;
  the fallback if revoked is the full five-row host matrix.

## Approval items

- Confirm the smaller seam reduction (`CliPlan extends Omit<CliOptions, …>`,
  `options.ts`/`planOptions` kept) instead of full deletion of `options.ts`.
- Accept `skip_specs: true` for this internal seam.
- Approve the build-parity re-record through the approved npm path (manifest
  hash, `plan.d.ts` hash, baseline label and measured bundle baselines).
- Accept the DROP-IN no-host-row exception for byte-identical outputs.
