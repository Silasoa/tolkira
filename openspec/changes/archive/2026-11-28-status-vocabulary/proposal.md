# Proposal

## Why

The report status vocabulary is declared by hand in twelve places. Today a
change to the status set means editing up to twelve literals and hoping a grep
finds them all; nothing in the compiler forces the copies to agree. The
measured sites (commit `359ffd6`):

| # | Site | Shape |
|---|---|---|
| 1 | `src/report/model.ts:223` | `VALID_STATUS` set + local `isReportStatus` |
| 2 | `src/summary.ts:105` | `VALID_STATUSES` set + local `isSummaryStatus` |
| 3 | `src/baseline.ts:15` | `STATUSES` set (`ReadonlySet<string>`) |
| 4 | `src/baseline.ts:24` | `FAILING` subset (`failed`, `undefined`, `ambiguous`) |
| 5 | `src/history.ts:40` | `STATUSES` set (`ReadonlySet<string>`) |
| 6 | `src/render/trends.ts:85` | `REPORT_STATUSES` set + local guard |
| 7 | `src/render/report.ts:69` | `INCIDENT_STATUSES` subset (`failed`, `undefined`, `ambiguous`, `pending`) |
| 8 | `src/ci.ts:16` | `ERROR_STATUSES` subset (`failed`, `undefined`, `ambiguous`) |
| 9 | `src/ci.ts:21` | `NOTICE_STATUSES` subset (`skipped`, `pending`, `unknown`) |
| 10 | `src/ci.ts:26` | `STATUS_LABELS`, all seven statuses as ordered pairs |
| 11 | `src/render/format.ts:75` | `ALL_STATUSES`, the display order (`skipped` and `pending` swapped versus the canonical order) |
| 12 | `src/input/legacy.ts:120` | `LEGACY_STATUSES`, the seven report statuses plus `error`, `hook_error`, `cleanup_error` |

Inside `src/report/status.ts` itself, `STATUS_ORDER` (`status.ts:12`) and in
`src/render/format.ts` `STATUS_KEYS` (`format.ts:16`) are further hand-written
status-list declarations. `src/report/status.ts` already owns `ReportStatus`,
`statusSeverity` and `worstExecutedStatus`; it is the right home, but it does
not yet export the set, a guard, the label keys or the display order.

This is the status-vocabulary step of the deferred B-057 set
(`docs/research/repo-layout-audit-2026-11.md` section 3.5, plan row b1). It is
an internal refactor with **no externally visible change**: no new status, no
schema change, no catalog copy change, and every report, summary, CI, email and
history byte stays identical.

No remote tracking issue is open for this slice; the tracker is the local
backlog row B-057 and the audit's plan row b1. If an issue is opened for this
work, one independent IR (Issue Review) runs before it is posted.

## What Changes

- Extend `src/report/status.ts` into the single status module. It exports:
  - the status tuple `REPORT_STATUSES` and its derived `ReadonlySet`,
  - the type guard `isReportStatus(value: string): value is ReportStatus`,
  - the severity (`statusSeverity`, already present),
  - the label keys (`STATUS_LABEL_KEYS`, typed `` `status.${ReportStatus}` ``)
    without importing anything from `src/render/` or `src/i18n/`,
  - the display order `STATUS_DISPLAY_ORDER` (the `format.ts:75` order),
  - the existing `statusSeverity` and `worstExecutedStatus` unchanged.
- Derive all 12 declaration sites from the module. Full-set copies, the local
  guards, the ordered pairs (`ci.ts`) and the display order are replaced by the
  module exports; subset sites (`baseline.ts:24`, `ci.ts:16/21`,
  `report.ts:69`) keep their literal members but are typed against
  `ReportStatus`, so removing or renaming a status fails to compile in every
  one of them (adding one does not silently extend them);
  `legacy.ts` derives the seven shared statuses from the
  module and keeps its three legacy-only input statuses local.
- Update `docs/ARCHITECTURE.md` and `GLOSSARY.md` where they name the status
  lists; `docs/I18N.md` is untouched (no catalog change).

Out of scope: any new or removed status, any summary-schema change
(`SummaryStatus` stays an alias of `ReportStatus`), any i18n catalog or copy
change, the Playwright adapter's native status vocabulary
(`src/input/playwright.ts:43` — `failed`/`timedOut`/`interrupted` is Playwright's
vocabulary, not the report's), the sidecar reader (b3), path identity (b4), the
`report.ts` split (b2), a version bump, changelog, tag, stage or publish.

## Capabilities

No spec delta: the change is internal and `skip_specs` is set, following the
`2026-11-26-report-pipeline-seam` precedent for byte-identical internal seams.
The acceptance criteria are AC1-AC7 in `design.md` and are exercised by the
tests named in `tasks.md`.

## Impact

- Public API: unchanged. `SummaryStatus` stays an alias of `ReportStatus`;
  `dist/index.d.ts` must stay byte-identical.
- Output bytes: unchanged. Report HTML, JSON summary, CI output, email and
  history must stay byte-identical on the whole fixture set (AC4-AC6).
- Catalogs: unchanged. Both `src/i18n/locales/en.json` and `de.json` already
  resolve every `status.*` label key; the new guard test pins that (AC7).
- Test surface: existing suites stay as they are; the local guard definitions
  disappear behind the module guard without any assertion change.
- Bundle: no new module; `dist/` changes only by the moved declarations, with
  no export or behaviour change.
