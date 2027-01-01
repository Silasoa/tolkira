# TDD-Red record — pdf-paper-size (B-030), tasks 2.1–2.5

Date: 2027-01-01. Branch `main`, starting commit
`8e5deb94d044c143f52feff852285e9a0c77f2b7` (`8e5deb9`, baseline/approval
recorded). Specs approved 2027-01-01. No production code, docs, scripts,
package metadata, lockfile, `openspec/specs/**` or sibling change folders were
edited; nothing was committed. Host: Windows `win32`/x64, Node `v26.15.1`,
vitest `5.1.2`, Playwright `1.66.1` with Chromium `161.0.8219.4`.

## Files added / changed

- Added `test/pdf/pdf-paper.test.ts` (449 lines) — unit/API contract per D1/D2:
  source declaration, valid boundaries/fractions, exact mm print options,
  extra-key ignoring, invalid API matrix (including inherited/missing own
  properties and hostile non-number), conflict with `format`, undefined/default
  cases, header/title/pageNumbers/timeout composition, default/Letter unchanged,
  engine byte view and package-root parity.
- Added `test/cli/pdf-paper-cli.test.ts` (791 lines) — plan `pdfPaper` presence
  and `pdfFormat` absence, valid forms/boundaries, parse-time vs value-error
  taxonomy (including hostile control/newline one-lining), help/version
  precedence and help placement immediately after `--pdf-format`, requires
  `--pdf` across output modes, conflict with `--pdf-format` before value parsing,
  paper-only/composed forwarding, non-PDF/manifest/stdout byte parity, default
  baseline pins, capabilities byte/SHA baseline and rejection.
- Added `test/docs/pdf-paper-docs.test.ts` (377 lines) — help line tokens and
  placement, capabilities baseline/rejection, `docs/PDF.md` and
  `docs/AGENT-INTERFACE.md` contract/mapping/orientation/narrow-paper/
  `preferCSSPageSize`/validation/taxonomy/conflict, PDF option table and
  `renderPdf(html, { timeoutMs, format, paper, header, pageNumbers, title })`,
  modifier rule, complete current-state docs surfaces and stale-claim removal,
  plus I18N/glossary/drop-in review guards.
- Added `test/e2e/pdf-paper.spec.ts` (284 lines at RED; 280 after the `ef28b87`
  lint-fix trim) — Chromium-only custom
  `100x150` (header/page-number composition + API page/MediaBox parity),
  fractional `100.5x150.25`, `215.9x279.4`, landscape-shaped `150x100`, insets,
  screenshots/archive text/no URL-temp-path/browser-footer checks, and
  non-engine CLI exit-2/no-file invalid, parse-time and conflict assertions.
- Changed `test/e2e/helpers.ts` (+4 lines, 511 → 515, under the 600 hard limit)
  — optional `paper?: string` option and `--pdf-paper` forwarding in `writePdf`.
- Updated `openspec/changes/pdf-paper-size/tasks.md` only for ticks 2.1–2.5.

## Commands and results

```text
npx vitest run test/pdf/pdf-paper.test.ts test/cli/pdf-paper-cli.test.ts test/docs/pdf-paper-docs.test.ts
```

Exit 1: **3 files, 24 tests — 3 passed, 21 failed, 0 skipped** (final re-run
after test-defect fixes):

| File | Total | Passed | Failed | Notes |
| --- | ---: | ---: | ---: | --- |
| `test/pdf/pdf-paper.test.ts` | 9 | 1 | 8 | Pass: default/Letter print options and bytes unchanged. Fail: declaration, valid/fractional mapping, extra-key mapping, invalid API matrix, format conflict, undefined paper path, header composition, package-root paper path. |
| `test/cli/pdf-paper-cli.test.ts` | 9 | 1 | 8 | Pass: default options/report/summary baseline pins and capabilities clean bytes/SHA. Fail: plan mapping, taxonomy, help placement/precedence, requires `--pdf`, conflict, paper-only/composition, non-PDF byte parity, capabilities rejection. |
| `test/docs/pdf-paper-docs.test.ts` | 6 | 1 | 5 | Pass: I18N/glossary/drop-in review guard + no new PDF catalog keys. Fail: help line/placement, capabilities rejection, `PDF.md` contract, `AGENT-INTERFACE.md` contract/table/modifier, current-state surfaces and stale-claim removal. |

```text
npx vitest run test/pdf/pdf.test.ts test/pdf/pdf-format-s17.test.ts test/pdf/pdf-header-s18.test.ts test/cli/cli-pdf.test.ts test/cli/pdf-format-cli-s17.test.ts test/cli/pdf-header-cli-s18.test.ts test/cli/cli-plan.test.ts test/cli/cli-plan-options.test.ts test/cli/cli-equivalence.test.ts test/cli/capabilities.test.ts test/docs/pdf-format-docs-s17.test.ts test/docs/pdf-header-docs-s18.test.ts test/docs/agent-interface-docs.test.ts
```

Exit 0: **13 files, 225 tests — 224 passed, 1 skipped, 0 failed**. Existing
S17/S18 PDF unit/CLI/docs guards, `cli-pdf`, plan tests, capabilities and
`cli-equivalence` stay green at the measured pre-change baseline (help and
capabilities pins are intentionally still the old measured values; help re-pin
belongs to task 4.2 after production help changes).

```text
npx playwright test test/e2e/pdf-paper.spec.ts --project=chromium --reporter=line
```

Exit 1: **3 tests — 0 passed, 3 failed** (expected missing feature). All three
fail because `--pdf-paper` is not a registered option yet:
`Unknown option '--pdf-paper'` from `runCli`; the two render tests fail in
`writePdf`'s exit-0 expectation and the validation test fails its expected
syntax/bounds message. No Chromium page was launched by the new spec in RED.

```text
npx playwright test test/e2e/pdf.spec.ts --project=chromium --reporter=line
```

Exit 0: **7 passed** — existing A4 default, Letter, 12 mm inset, screenshot,
archive-text and header/page-number assertions remain green.

```text
npx tsc --noEmit
npx oxlint --type-aware --max-warnings=0 test/pdf/pdf-paper.test.ts test/cli/pdf-paper-cli.test.ts test/docs/pdf-paper-docs.test.ts test/e2e/pdf-paper.spec.ts test/e2e/helpers.ts
npx oxfmt --check test/pdf/pdf-paper.test.ts test/cli/pdf-paper-cli.test.ts test/docs/pdf-paper-docs.test.ts test/e2e/pdf-paper.spec.ts test/e2e/helpers.ts
git diff --check
```

All exit 0 (static checks clean; tests use typed casts/intersections so RED is
typecheck-clean, not a setup/type error).

## Failure reasons per new test file (intended missing behavior)

- **`test/pdf/pdf-paper.test.ts`**: `PdfOptions` has no `paper` member (source
  interface assertion fails). `renderPdf` ignores `options.paper`, so valid
  calls still send `{ format: 'A4', ... }` instead of exact `width`/`height` mm
  strings without `format`; invalid paper values resolve to a PDF byte view
  instead of throwing the fixed `Invalid paper: ...` error; `format` + `paper`
  conflicts resolve instead of throwing the fixed conflict error; header
  composition and package-root parity keep the default A4 options. Failures are
  assertion failures (no import/setup/type error); the ONLY passing test is the
  default/Letter unchanged regression guard.
- **`test/cli/pdf-paper-cli.test.ts`**: `parseArgs` does not know
  `--pdf-paper` (`Unknown option '--pdf-paper'`), so plan mapping, parse-time vs
  value-error taxonomy, help line placement/precedence, requires-`--pdf`
  surfaces, `--pdf-format` conflict, paper-only forwarding (`writePdf` guard),
  composition, and non-PDF byte parity all fail with exit 2/unknown option; the
  capabilities clean baseline passes, while its rejection fails because the
  unknown-option error precedes the capabilities-alone message.
- **`test/docs/pdf-paper-docs.test.ts`**: `--help` has no `--pdf-paper` line;
  `docs/PDF.md` and `docs/AGENT-INTERFACE.md` lack the paper contract, examples,
  mapping, orientation/narrow-paper limits, `preferCSSPageSize`, validation/
  taxonomy/conflict text, PDF table row/`renderPdf` option list and modifier
  entry; every required current-state docs surface lacks `--pdf-paper`; stale
  claims (`custom paper and landscape are not exposed`, `no custom paper`,
  `custom paper is B-030`, open B-030 wording, etc.) remain where expected to be
  removed. The passing guard confirms I18N/glossary/drop-in have no stale claim
  or new PDF catalog key.
- **`test/e2e/pdf-paper.spec.ts`**: all three tests fail for the missing
  registered CLI option (`Unknown option '--pdf-paper'`) before any engine
  launch; render assertions (MediaBox ±2 pt, 12 mm insets ±2 pt, screenshots,
  archive text, header/page numbers, API parity) and invalid/conflict/parse-time
  exit-2/no-file assertions are ready for GREEN once the option exists.

## Test defects corrected during RED

- Removed unnecessary type assertions flagged by type-aware oxlint
  (`runPlan` return cast) and introduced the `renderWithPaper` helper for the
  unit invalid/conflict loops; kept typed intersections so
  `npx tsc --noEmit` passes before implementation.
- Compacted repeated argv construction in the CLI hostile-value tests to keep
  `test/cli/pdf-paper-cli.test.ts` under the unit 800-line soft budget (791).
- Relaxed over-broad new docs assertions before handoff (PDF table row no longer
  demands bounds/wording that belongs in the paragraph, agent API context no
  longer demands launch wording beyond design D5, I18N wording guard tolerant,
  snippet stale-claim regex narrowed to the old absent-list phrase) without
  removing contract coverage. No existing test assertion was weakened, skipped
  or deleted.

## Constraints and pin checks

- `git diff --name-only` (tracked) and untracked status show only:
  `test/e2e/helpers.ts`, the four new test files,
  `openspec/changes/pdf-paper-size/red-run.md` and
  `openspec/changes/pdf-paper-size/tasks.md`. No `src/**`, `scripts/**`,
  `package.json`, `package-lock.json`, `openspec/specs/**`, existing test other
  than the helper, docs or sibling change folders changed. The generated
  Playwright `test-results/` folder from the RED run was removed.
- `test/report/display-uri-hardening-s9.test.ts` was NOT touched: stays at
  **2,069 lines** (≤2069 `overLimit` pin); `scripts/size-ratchet-allowlist.json`
  untouched.
- Other line counts: `test/pdf/pdf-paper.test.ts` 449, `test/cli/pdf-paper-cli.test.ts`
  791, `test/docs/pdf-paper-docs.test.ts` 377, `test/e2e/pdf-paper.spec.ts` 284
  at RED (280 after the `ef28b87` lint fix), `test/e2e/helpers.ts` 515 (all
  within soft/hard budgets). The post-RED `ef28b87` lint fix also removed
  unnecessary casts in `test/pdf/pdf-paper.test.ts`; RED counts above stay
  RED-time historical figures.
- No model names, secrets, dependency changes, generated artifacts or commits.
- Existing `test/cli/cli-equivalence.test.ts` help/capabilities pins and
  S17/S18 doc guards are unchanged and green; help/bare-usage intentional re-pin
  remains task 4.2. `docs/DROP-IN-VALIDATION.md` host-row record remains task 5.2
  (the docs test only guards its non-regression/stale-claim state for now);
  `docs/I18N.md` and `GLOSSARY.md` were reviewed (no catalog key or shared term
  change needed).

## UXR decision (recorded)

Narrow custom paper is a print/delivery limit, not a mobile/report-shell layout
target: the 30 mm lower bound leaves a 6 mm content box inside the fixed 12 mm
print margins, so wide matrices may wrap or clip. No report HTML, CSS or mobile
UI change is made, so no separate UXR review is triggered; the e2e spec asserts
archive text and embedded screenshots on 100x150 (and other custom sizes), not
mobile readability. Recorded in `test/e2e/pdf-paper.spec.ts` and here.
