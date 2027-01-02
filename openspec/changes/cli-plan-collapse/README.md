# cli-plan-collapse

Internal seam for B-108: remove the mirrored `CliOptions`/`CliPlan` field list
and the doubled guarded field copies without changing CLI behavior. Chosen
smallest reduction: `src/cli/options.ts` stays byte-identical as the one
declared option field list (`CliOptions`, 36 fields; `planOptions` checks 1-23
and its 618-line oracle stay intact), while `src/cli/plan.ts` makes `CliPlan`
extend `Omit<CliOptions, 'details' | 'meta' | 'maxSize' | 'accent' | 'logo' |
'attachmentRoots'>` and declare only the ten plan-derived/transformed fields;
`planCli` spreads the 30 shared fields once and conditionally assigns only
`details`, parsed `accent`, `logoDataUri` and normalized `attachmentRoots`.
No raw fields reach the plan; error order/messages, path checks, help/usage/
version/capabilities bytes, stdout/write order, exit codes and every report/
email/summary/CI/history/manifest/index byte stay identical. Full deletion of
`options.ts`/`planOptions` was rejected for this slice because it would
rewrite the checks 1-23 oracle, reverse the `cli-options-execute` structural
seam pin, change package counts and grow `plan.ts`.

Scope: only `src/cli/plan.ts` in production; new
`test/cli/cli-plan-seam.test.ts`; structural pin updates in
`test/cli/pdf-tagged-cli.test.ts:162-198` and
`test/cli/pdf-sandbox-cli.test.ts:158-193`; measured parity pin updates in
`test/fixtures/build/parity.json`, `test/tooling/build-parity.test.ts`,
`test/report/display-uri-hardening-s9.test.ts` (line-neutral at 2,069 lines)
and `test/pdf/pdf-size-warning-api.test.ts` (counts stay 92/108/85/89,
`options.d.ts` stays byte-identical, public hashes/report SHA unchanged);
one sentence in `docs/ARCHITECTURE.md`. AC1-AC8 live in `design.md`; TDD-Red,
implementation, parity/docs, pre-review gate, review/fixer, explicit final
full gate and stop conditions are in `tasks.md`. No spec delta
(`skip_specs: true`), no dependency, no public export, no version/changelog
change. Validate with `openspec validate cli-plan-collapse --strict
--no-interactive`.
