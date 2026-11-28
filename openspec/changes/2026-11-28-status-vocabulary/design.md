# Design — status vocabulary

## Context

Current shape (2026-11-28, commit `359ffd6`):

- `src/report/status.ts` (55 lines) owns `ReportStatus`, `statusSeverity` and
  `worstExecutedStatus`, but every consumer re-declares the seven-element list
  when it needs the set, a guard, the ordered pairs or the display order.
- The five full-set copies (`model.ts:223`, `summary.ts:105`, `baseline.ts:15`,
  `history.ts:40`, `trends.ts:85`) and the five local guards (`model.ts`,
  `summary.ts`, `baseline.ts`, `history.ts`, `trends.ts`) are exact duplicates
  of the type. The subset/pair sites were already typed against the alias at
  the measured commit and only `legacy.ts`'s superset was loose, so a rename
  or removal already failed to compile there — but a status addition still
  compiled silently through every subset and every full-set copy.
- The canonical member order and the display order differ
  (`format.ts:75` puts `pending` before `undefined`/`ambiguous` and `skipped`
  after them); both orders are load-bearing: the canonical order drives
  `ci.ts`'s summary rows, the display order drives matrix, email and status
  bars.
- `src/report/status.ts` imports only `@cucumber/messages`. `src/render/` and
  `src/input/` already import from `src/report/`; the reverse never happens,
  and it must not start here.

Review target: `docs/research/repo-layout-audit-2026-11.md` section 3.5, plan
row b1.

## Target shape

### `src/report/status.ts` (extended, internal; stays under ~120 lines)

```ts
export type ReportStatus =
  | 'passed' | 'failed' | 'skipped' | 'pending'
  | 'undefined' | 'ambiguous' | 'unknown';               // unchanged

/** Canonical order; `ci.ts` summary rows and the legacy superset derive from it. */
export const REPORT_STATUSES = [
  'passed', 'failed', 'skipped', 'pending',
  'undefined', 'ambiguous', 'unknown',
] as const satisfies readonly ReportStatus[];

export const REPORT_STATUS_SET: ReadonlySet<ReportStatus>;

/** Exact-match guard; callers keep their own lowercasing. */
export function isReportStatus(value: string): value is ReportStatus;

/** Label key derivation without any i18n import (see Risks). */
export type StatusLabelKey = `status.${ReportStatus}`;
// Annotated at the declaration: a bare literal widens the values to `string`
// and silently loses the compile-time catalog check AC2 relies on.
export const STATUS_LABEL_KEYS: Record<ReportStatus, StatusLabelKey> = …;

/** Report presentation order (the former `format.ts:75` list). */
export const STATUS_DISPLAY_ORDER: readonly ReportStatus[];

export function statusSeverity(status: ReportStatus): number;   // unchanged
export function worstExecutedStatus(...): ReportStatus;         // unchanged
```

### Derivation rules per site

- **Full sets (sites 1, 2, 3, 5, 6):** the local `Set` literal and the local
  guard disappear. Membership checks (`STATUSES.has(value)` on a
  pre-lowercased string, `statusOf(...)` fallbacks) call `isReportStatus`
  instead. The guard is exact-match on the already-normalised value, exactly
  like today's `.has()`; no site gains or loses normalisation.
- **Subsets (sites 4, 7, 8, 9):** the literal members stay (they are
  product decisions, not derivable), but each `Set` is typed
  `ReadonlySet<ReportStatus>` (or `new Set<SummaryStatus>` as today in `ci.ts`,
  which already aliases the type). Renaming or removing a status then breaks
  all four sites at compile time; adding one does not silently extend them.
- **Ordered pairs (site 10, `ci.ts:26`):** derived as
  `REPORT_STATUSES.map((status) => [status, status])` with the existing
  `Array<[SummaryStatus, string]>` annotation dropped — `as const` tuples are
  readonly and would not be assignable to the mutable-tuple annotation; the
  inferred `readonly [ReportStatus, ReportStatus][]` (or an explicit
  `ReadonlyArray<readonly [SummaryStatus, SummaryStatus]>`) works with the
  destructuring loop at `ci.ts:111`. The canonical order is now the single
  authority for the CI summary rows.
- **Display order (site 11, `format.ts:75`):** replaced by
  `STATUS_DISPLAY_ORDER`; `format.ts` re-exports it for `matrix.ts` and
  `email.ts` so no import path changes.
- **Legacy superset (site 12, `legacy.ts:120`):**
  `new Set([...REPORT_STATUSES, 'error', 'hook_error', 'cleanup_error'])` with
  a comment naming the three legacy-only input statuses. The three extras stay
  local: they are legacy-input vocabulary, not report vocabulary.
- **Module internals:** `status.ts`'s own `STATUS_ORDER` (severity authority)
  stays as is; `format.ts`'s `STATUS_KEYS` becomes
  `const STATUS_KEYS: Record<ReportStatus, MessageKey> = STATUS_LABEL_KEYS;`
  with the exhaustive `Record` type kept as the compile-time check that both
  catalogs' `status.*` keys exist for every status.

### Non-goals inside the seam

No helper for "is failing", no severity rework, no `DisplayStatus` type change
(it is already an alias), no re-export from `src/index.ts` (the module stays
internal; the `exports` map blocks deep imports anyway). The three
status→value presentation maps stay local hand-written declarations, not
vocabulary declarations the seam derives: `STEP_GLYPHS` (`format.ts`) and
`STATUS_COLORS` (`email.ts`) are exhaustively typed Records; `STATUS_CLASSES`
(`trends.ts:37`) stays `Record<string, string>` — the one remaining loose map,
recorded as backlog row B-081 with a one-word retyping trigger.

## Acceptance criteria

- **AC1 — Single authority:** a grep over `src/` (tests may keep their local
  status literals) finds no seven-element status literal outside
  `src/report/status.ts` and `src/input/legacy.ts` (which adds exactly its
  three legacy-only statuses to the module tuple); every subset site is typed
  against `ReportStatus`. `StatusCounts` (`src/summary.ts:36-45`) is exempt:
  its hand-written interface keys are the schema surface (a new `ReportStatus`
  member already breaks its indexing at compile time), and turning it into a
  derived type would be a schema change, which is out of scope.
- **AC2 — Compile-time exhaustiveness:** for every exhaustive
  `Record<ReportStatus, T>` map in the codebase (including `STATUS_KEYS` and
  `STEP_GLYPHS`), the typecheck still compiles with all seven keys, and a
  deliberately added bogus member in a subset site or a `@ts-expect-error`
  probe on `isReportStatus('passedd')` fails as expected — the guard call
  itself is well-typed, so the probe errors on the excluded value used as a
  `ReportStatus` inside the rejected branch. A test renames a status in a
  scratch type to prove the derivation property.
- **AC3 — Guard semantics:** `isReportStatus` is exact-match on lowercase
  values: true for the seven, false for `''`, `'PASSED'`, `'passed '`,
  `'error'`, `'hook_error'` and `'timedOut'`; existing callers' lowercasing is
  untouched.
- **AC4 — Byte-identical outputs:** for every fixture run in the existing
  characterisation set, report HTML (goldens + hashes), JSON summary, CI
  output, email and history bytes are identical before/after, and
  `dist/index.d.ts` is diffed explicitly (the `format.ts` re-export must not
  leak into the public types). No hash or golden is regenerated.
- **AC5 — Order preserved:** the CI summary rows keep the canonical order and
  the status bars/matrix/email keep the display order; both orders are pinned
  by unit assertions, not only by bytes.
- **AC6 — Severity untouched:** `statusSeverity` and `worstExecutedStatus`
  keep their current behaviour; the existing `loaded-run`/model suites pass
  unmodified.
- **AC7 — Labels resolve:** a test iterates `REPORT_STATUSES` and asserts that
  both `en` and `de` translators return a non-empty, non-fallback string for
  every `STATUS_LABEL_KEYS[status]` (today: all fourteen keys exist in the
  catalogs).

## Hard parts and risks

- **ReadonlySet variance:** `ReadonlySet<ReportStatus>` has no `.has(string)`
  overload; every former `STATUSES.has(value)` site must switch to the guard.
  This is the intended derivation, but it touches the most lines; keep it
  mechanical (one site per commit) so any accidental behaviour change shows up
  in the byte checks.
- **Template-literal label keys:** `` `status.${ReportStatus}` `` must be
  assignable to `MessageKey` (`src/i18n/catalogs.ts`) so `STATUS_KEYS` keeps
  its exhaustive `Record<ReportStatus, MessageKey>` type. TypeScript resolves
  the template literal over the union to exactly the seven catalog keys; if
  the compiler disagrees on the installed TS version, fall back to a
  `satisfies Record<ReportStatus, MessageKey>` check on `STATUS_LABEL_KEYS`
  with the mapped-key derivation unchanged.
- **Two orders are load-bearing:** mixing them up (canonical vs display) would
  reflow CI rows and status bars without changing any text; AC5's explicit
  order assertions exist to catch that where byte hashes might not.
- **Legacy superset construction:** `new Set([...REPORT_STATUSES, ...])` must
  not change the set's iteration behaviour in `legacy.ts` (it is only used for
  `.has()`; verified before merging).
- **Line budget:** the module stays under ~120 lines; if the label-key
  derivation plus both orders push it past that, the orders move to a sibling
  `status-order.ts` in `src/report/` rather than splitting the type.

## Data flow

Unchanged end to end: input adapters normalise statuses → `src/report/model.ts`
validates them via the module guard → view model, summary, CI, email and
history all read `ReportStatus`/`ReportStatus`-derived sets → the renderer
resolves `STATUS_LABEL_KEYS[status]` through the generated catalogs into the
single self-contained HTML. Nothing moves between layers; only the
declarations collapse into one module.

## ADRs

No new ADR. The seam follows the recorded B-057 decision (2026-11-26) and the
`2026-11-26-report-pipeline-seam` internal-seam precedent: byte-identical
refactor, `skip_specs`, acceptance criteria in this file.
