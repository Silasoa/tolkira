# Gate

## Pre-implementation review (PIR + DXR), 2026-11-28

Both reviewers ran before any production code, per tasks 1.2-1.3.

### PIR (parity/integrations) — PASS

Findings folded into the contract:

1. Task 3.1 struck the severity-derivation clause: `STATUS_ORDER`/`STATUS_SEVERITY`
   keep their own order (UNKNOWN < PASSED < SKIPPED < PENDING < UNDEFINED <
   AMBIGUOUS < FAILED), which differs from the canonical member order.
2. AC4 now explicitly diffs `dist/index.d.ts` so the `format.ts` re-export
   cannot leak into the public types unnoticed.
3. AC1 states the `StatusCounts` exemption (`src/summary.ts:36-45`): its
   hand-written interface keys are the schema surface, and deriving them would
   be a forbidden schema change.
4. Verified true: `SummaryStatus` is a pure alias; `AGENT-INTERFACE.md` pins
   the seven statuses and `schemaVersion: 2`, all preserved; both catalogs
   resolve all 14 `status.*` keys; scope exclusions match audit row b1.
5. No existing test conflicts: tests assert status strings and rendered bytes,
   not internal declarations; AC1's grep is scoped to `src/` (stated).

### DXR (developer experience / refactor feasibility) — PASS

Findings folded into the contract:

1. Template-literal feasibility verified: `MessageKey` is a generated literal
   union containing all seven `status.*` keys; `` `status.${ReportStatus}` ``
   distributes to exactly those literals; TS ^7.0.2, strict,
   `noUncheckedIndexedAccess`; the documented `satisfies` fallback covers
   residual TS-native risk. `status.ts` needs no i18n import; no cycle.
2. `ci.ts:26` derivation must drop the mutable-tuple annotation (readonly
   `as const` tuples would not assign); folded into the design.
3. `STATUS_LABEL_KEYS` must carry the `Record<ReportStatus, StatusLabelKey>`
   annotation at the declaration to avoid value widening; folded in.
4. Guard semantics verified identical at all sites (baseline/history/trends
   guard raw values today and keep doing so); legacy superset construction
   preserves insertion order; no site set is exported or iterated.
5. Byte-identity suite list confirmed to exist and named in tasks 3.6.

Open for implementation: none. Both verdicts PASS; no blocker remains.

## TDD-Red (task 2.4), 2026-11-28

`test/report-status.test.ts` written against the target API before any
production code: 13 of 20 tests red on the missing exports
(`REPORT_STATUSES`, `REPORT_STATUS_SET`, `isReportStatus`,
`STATUS_LABEL_KEYS`, `STATUS_DISPLAY_ORDER`, `StatusLabelKey`); the 7 green
tests are the AC6 severity/`worstExecutedStatus` regression pins and the
runtime bodies of the compile probes, which only use today's exports.
`tsc --noEmit` is red on exactly the missing exports plus the wanted
narrowing-probe collateral; no unused `@ts-expect-error` directive, so the
two-sided compile proof holds in red and green. No existing test touched.
AC2's guard probe is realized as a false-branch misuse (the guard call
itself is well-typed); design.md AC2 records this reading.

