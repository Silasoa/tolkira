# Tasks — status vocabulary

## 1. Contract and pre-implementation review

- [ ] 1.1 Finish the change contract: `proposal.md`, this file and
  `design.md`, including acceptance criteria AC1-AC7, the risk list and the
  stop conditions.
- [ ] 1.2 Run PIR and DXR in parallel before any production code. PIR checks
  parity and vision: no user-visible change is claimed, no parity feature is
  dropped, and the seam does not promise work that belongs to b2 (report
  split), b3 (sidecar reader) or the input pipeline. DXR checks the developer
  and integrator view: no import-cycle (`src/report/` must not import
  `src/render/` or `src/i18n/`), guard semantics identical to today's
  `.has()`, the template-literal-to-`MessageKey` proof, and a migration recipe
  each subset site can follow mechanically.
- [ ] 1.3 Fold every PIR/DXR blocker into `proposal.md`/`design.md` before
  implementation; record the verdicts in `gate.md`.

## 2. TDD-Red

- [ ] 2.1 Write `test/report-status.test.ts` against the target API: the
  tuple has exactly the seven statuses in canonical order; `REPORT_STATUS_SET`
  contains exactly them; `isReportStatus` is exact-match (AC3 values);
  `STATUS_LABEL_KEYS` maps each status to `status.<status>`; both orders
  (`REPORT_STATUSES`, `STATUS_DISPLAY_ORDER`) are pinned (AC5); severity and
  `worstExecutedStatus` behaviour is re-asserted (AC6).
- [ ] 2.2 Write the catalog test (AC7): for both `en` and `de`, every
  `STATUS_LABEL_KEYS[status]` resolves to a non-empty string that is not the
  missing-key fallback.
- [ ] 2.3 Write the compile-time probes (AC2): a type-level test that a
  subset site rejects a non-status member (`@ts-expect-error` on
  `new Set<ReportStatus>(['failedx'])`) and that every exhaustive
  `Record<ReportStatus, T>` still compiles; a scratch-type test proving a
  status rename breaks a typed subset.
- [ ] 2.4 Record the red state: the new tests fail on the missing exports; no
  existing test is deleted, skipped or loosened.

## 3. Implementation (one site family per slice, each green and committed)

- [ ] 3.1 Extend `src/report/status.ts` with `REPORT_STATUSES`,
  `REPORT_STATUS_SET`, `isReportStatus`, `STATUS_LABEL_KEYS`,
  `STATUS_LABEL_KEYS` typing (`StatusLabelKey`) and `STATUS_DISPLAY_ORDER`;
  keep the module under ~120 lines. Severity is NOT derived from the tuple:
  `STATUS_ORDER`/`STATUS_SEVERITY` keep their own order (UNKNOWN < PASSED <
  SKIPPED < PENDING < UNDEFINED < AMBIGUOUS < FAILED), which differs from the
  canonical member order; touching it changes `worstExecutedStatus` and
  `compareStatus` output.
- [ ] 3.2 Migrate the five full-set sites (`model.ts`, `summary.ts`,
  `baseline.ts`, `history.ts`, `trends.ts`): delete the local sets and guards,
  call the module guard; verify the lowercase-before-guard behaviour of each
  caller is unchanged.
- [ ] 3.3 Migrate `format.ts` (`STATUS_KEYS` from `STATUS_LABEL_KEYS`,
  `ALL_STATUSES` → re-export of `STATUS_DISPLAY_ORDER`) and `ci.ts`
  (`STATUS_LABELS` derived from `REPORT_STATUSES`; the two subsets typed
  against `SummaryStatus`).
- [ ] 3.4 Migrate the remaining subsets (`baseline.ts` `FAILING`,
  `report.ts` `INCIDENT_STATUSES`) and the legacy superset
  (`legacy.ts`), keeping the three legacy-only statuses local with a comment.
- [ ] 3.5 Make the Red tests green without deleting, skipping or loosening an
  assertion; add any missing test the implementation reveals.
- [ ] 3.6 Byte-identity proof (AC4): run the characterisation suites —
  `test/render-characterization.test.ts` (sha256-pinned HTML + summary JSON),
  `test/render-golden.test.ts`, `test/render-incident-html.test.ts`,
  `test/ci.test.ts` + `test/ci-baseline.test.ts`, `test/cli-email.test.ts`,
  `test/history.test.ts` + `test/history-window.test.ts` +
  `test/render-trends.test.ts`, `test/summary.test.ts` +
  `test/model-summary-cross-check.test.ts`, `test/cli-equivalence.test.ts` —
  and diff every output byte against the pre-change hashes, including a
  `dist/index.d.ts` diff; no golden or hash is regenerated. `npm run check`
  green.

## 4. Browser and docs

- [ ] 4.1 Run `npm run test:e2e` (report-level change); the browser gate runs
  on Chromium, Firefox and WebKit at the standard viewport matrix.
- [ ] 4.2 Update `docs/ARCHITECTURE.md` and `GLOSSARY.md` where they name the
  status lists; no copy, schema or catalog change anywhere else.

## 5. Review and handover

- [ ] 5.1 Run the reviewer set (SCR, CR, DAR; ILA triggered only if a label
  key moves), fix findings through a separate fixer, re-run the gate.
- [ ] 5.2 Run `npm run hygiene` before every commit; one logical change per
  commit with a conventional prefix and the change reference.

## Stop conditions

- Any output byte differs on the fixture set → stop, diagnose, do not
  regenerate goldens.
- The label-key template literal is not accepted by the installed TypeScript →
  apply the documented `satisfies` fallback; if that also fails, stop and
  re-open the design decision with the user.
- The module exceeds ~120 lines → split the orders into `src/report/`, do not
  weaken the seam.
