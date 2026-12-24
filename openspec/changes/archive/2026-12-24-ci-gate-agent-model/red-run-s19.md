# TDD-Red record — S19 B-076 final attempt label

Date: 2026-12-22
Scope: task 19.1 of `ci-gate-agent-model` (meta-issue #38).

No production code, catalog, generated artifact, documentation or existing default byte pin was changed in this Red slice. The new acceptance/edge tests target the approved S19 report-rendering and localisation requirements; the single-attempt and machine-surface guards pass on the pre-implementation tree. No task checkbox was ticked.

## Test-side files changed

New test files:

- `test/final-attempt-s19.test.ts` — 12 rendering/contract tests (10 fail on Red, 2 guard tests pass):
  - Playwright retried scenario (`test/fixtures/playwright/retry-evidence.json`, final raw `attempt: 1`) detail metadata shows `Final attempt` instead of `Attempt: 2`; `Earlier attempts (1)`, `Attempt 1`, Failed and the failure message stay; summary `attempt` stays raw `1`.
  - Messages retried scenario (`test/fixtures/messages/retry-evidence.ndjson`, final raw `attempt: 0`, two earlier attempts) detail metadata shows `Final attempt` instead of the raw zero-based `Attempt: 1`; `Earlier attempts (2)` lists `Attempt 1` then `Attempt 2` in order with Failed/Passed statuses and escaped failure text; summary `attempt` stays raw `0`.
  - `empty-retry.ndjson` edge: an unexecuted final row whose raw attempt index is 1 still has one rendered earlier attempt (`Earlier attempts (1)`), so its detail metadata is `Final attempt`, not `Attempt: 2`; the row stays blank/collapsed.
  - German (`--locale de`, `lang="de"`) for Messages and Playwright retried scenarios: `Letzter Versuch` in detail metadata, `Frühere Versuche (2)` / `(1)` and ordered `Versuch 1` / `Versuch 2` items, `Fehlgeschlagen` / `Bestanden`; no raw `Versuch: <n>` and no English `Final attempt`.
  - Incident panel with a failed final retry (`retryIncidentEnvelopes()`, two earlier attempts), parameterized English and German: incident summary metadata and the incident detail metadata show `Final attempt` / `Letzter Versuch`, no raw `Attempt: <n>` / `Versuch: <n>`, and the earlier block keeps `(2)` with positional labels in order (corrected from the Red expectation of two detail/earlier blocks; see Implementer test-defect correction below).
  - Custom catalog override sentinel (`report.attemptMeta` vs `report.finalAttemptMeta`) proves a retried `renderScenarioDetail` and `renderIncident` use `report.finalAttemptMeta`, while a single-attempt detail/incident keeps `report.attemptMeta` and renders `ATTEMPT_META_SENTINEL 1`.
  - Guard (passes on Red): `messages/screenshot.ndjson`, legacy `minimal.json`, a single Messages start with raw `attempt: 2` (`Attempt: 3`) and a hand-built scenario with `earlierAttempts: []` keep `Attempt: <n>` and never show `Final attempt`/`Letzter Versuch`.
  - Mixed Playwright report (one single-result row, one retried row): only the retried row shows `Final attempt`; the single row stays `Attempt: 1`; the retried earlier block remains.
  - 3-of-5 cap (six results, final raw `attempt: 5`): final metadata is `Final attempt`, not `Attempt: 6`; `Earlier attempts (3 of 5)` lists only `Attempt 1`..`Attempt 3`; no `Attempt 4`/`Attempt 5` labels; summary `attempt` stays `5`.
  - Synthetic Messages outline example retried (failed earlier start, passed final start): grouped outline row (`data-outline`, `data-example="#1.1"`) shows `Final attempt`, not `Attempt: 2`; earlier block `(1)`/`Attempt 1` with the outline failure message; summary `attempt` stays `1`.
  - Guard (passes on Red): summary JSON has raw `attempt` (`1` Playwright, `0` Messages) and no `Final attempt`/`Letzter Versuch`/`earlierAttempt`; github/azure/markdown CI output, English and German email, history sidecar and CLI `--json` stdout carry no label while keeping the raw attempt index.
- `test/final-attempt-docs-s19.test.ts` — 4 failing catalog/docs tests:
  - `en.json`/`de.json` gain exactly one key (231 keys each, sorted, en/de parity): `report.finalAttemptMeta` = `Final attempt` / `Letzter Versuch`, non-empty English description, generated `en`/`de` catalogs carry it; no other `final` key exists; the attempt-key set stays unchanged except for that key; `report.attemptMeta` and `report.earlierAttempt` copy stays `Attempt: {count}`/`Versuch: {count}` and `Attempt {count}`/`Versuch {count}`.
  - `docs/I18N.md` documents `report.finalAttemptMeta`, `Final attempt`, `Letzter Versuch`, the retried/earlier-attempt behavior and the `Attempt:` single-attempt fallback.
  - `docs/PLAYWRIGHT-JSON.md` `result.retry` row keeps the attempt-index meaning, documents `Final attempt` for retried scenarios and the `Attempt: retry + 1`/`Attempt: <n>` single-attempt fallback; the `Earlier attempts` section mentions `Final attempt`.
  - `docs/AGENT-INTERFACE.md` `Earlier attempts` paragraph documents the localized `Final attempt` label (`report.finalAttemptMeta` mention or localized wording), the `Attempt:` fallback, and that the summary `attempt` stays raw/unchanged.

Modified existing tests:

- `test/render-incident.test.ts` — the retry-incident metadata assertion now expects `Final attempt` (not `Attempt: 1`) and also guards earlier `Attempt 2`; all other assertions unchanged.
- `test/render-empty-run.test.ts` — the unexecuted retry row now expects `Final attempt`, not `Attempt: 2`; blank/collapsed row assertions unchanged. This follows the contract condition `earlierAttempts.length > 0`, not whether the final start executed.
- `test/e2e/retry-evidence.spec.ts` — all three Chromium retry-evidence tests now assert the scenario `.detailMeta` shows `Final attempt`; the main and print tests keep `Attempt 1` in `.earlierAttemptHead`, and the main test also asserts `.detailMeta` does not contain `Attempt: 2`. Existing 320 px/200 %/print/no-script behavior assertions are unchanged.

## Commands and results

Targeted Red run (Windows host, Node v26.15.1):

```text
npx vitest run test/final-attempt-s19.test.ts \
  test/final-attempt-docs-s19.test.ts test/render-incident.test.ts \
  test/render-empty-run.test.ts test/render-retry-evidence.test.ts \
  test/messages-retry-evidence.test.ts test/playwright-retry-evidence.test.ts \
  test/render-characterization.test.ts test/render-golden.test.ts \
  test/render-locale.test.ts test/i18n-catalog.test.ts \
  --reporter=json --outputFile=.tmp/s19-red.json
```

Result: 11 files, 144 tests: **16 failed**, 128 passed, 0 skipped. The 14 failures in the new S19 tests are the missing label/key/doc pins; the other 2 failures are the updated existing retry assertions. The 2 passing new S19 tests are the single-attempt and machine-surface guards.

| File | Failed | Passed | Skipped | Total |
| --- | ---: | ---: | ---: | ---: |
| `test/final-attempt-s19.test.ts` | 10 | 2 | 0 | 12 |
| `test/final-attempt-docs-s19.test.ts` | 4 | 0 | 0 | 4 |
| `test/render-incident.test.ts` | 1 | 37 | 0 | 38 |
| `test/render-empty-run.test.ts` | 1 | 8 | 0 | 9 |
| `test/render-retry-evidence.test.ts` | 0 | 7 | 0 | 7 |
| `test/messages-retry-evidence.test.ts` | 0 | 4 | 0 | 4 |
| `test/playwright-retry-evidence.test.ts` | 0 | 15 | 0 | 15 |
| `test/render-characterization.test.ts` | 0 | 11 | 0 | 11 |
| `test/render-golden.test.ts` | 0 | 2 | 0 | 2 |
| `test/render-locale.test.ts` | 0 | 18 | 0 | 18 |
| `test/i18n-catalog.test.ts` | 0 | 24 | 0 | 24 |

Targeted retry-evidence e2e Red run (Chromium project, local Playwright):

```text
npx playwright test test/e2e/retry-evidence.spec.ts --project=chromium --reporter=list
```

Result: 3 failed of 3. Each test fails at the new metadata assertion because the scenario detail still renders `Attempt: 2` instead of `Final attempt`; earlier attempts and existing layout/print/no-script assertions were not reached beyond the metadata check.

Also run and green on this Red tree: `npm run typecheck`, `npx oxlint --type-aware --max-warnings=0` on all five changed/new test files, and `npx oxfmt --check` on all five changed/new test files.

## Failing tests (expected vs actual)

Expected: retried scenarios with rendered `earlierAttempts` show the localized `report.finalAttemptMeta` label (`Final attempt` / `Letzter Versuch`) in scenario detail metadata and incident summary/detail metadata; earlier attempts keep their positional labels, order and block; scenarios without earlier attempts keep `Attempt: <n>`; summary `attempt` stays the raw producer index; machine surfaces and default non-retried report bytes stay unchanged; catalogs and `I18N.md`/`PLAYWRIGHT-JSON.md`/`AGENT-INTERFACE.md` document the label.

Actual: both renderers always emit `t.t('report.attemptMeta', { count: scenario.attempt + 1 })`, so retried scenarios show `Attempt: 1`, `Attempt: 2` or `Attempt: 6`; `report.finalAttemptMeta` does not exist in either catalog (230 keys each), the generated catalogs lack it, and the three contract docs do not mention `Final attempt`/`Letzter Versuch` or the conditional label.

### Rendering — `test/final-attempt-s19.test.ts` (10 failed, 2 passed)

| # | Test | Expected | Actual |
| --- | --- | --- | --- |
| 1 | Playwright retried scenario | detailMeta `Final attempt`; no `Attempt: 2` | `Feature: chromium Attempt: 2 Started: … Rule: retry-evidence.spec.ts` |
| 2 | Messages retried scenario | detailMeta `Final attempt`; no `Attempt: 1` | `Feature: Retry evidence Attempt: 1 Started: …` |
| 3 | Empty final row with earlier attempt | detailMeta `Final attempt`; no `Attempt: 2` | `Feature: Retried scenario Attempt: 2` |
| 4 | German retried scenarios | `Letzter Versuch`; no `Versuch: 1`/`Versuch: 2`; German earlier labels | `Feature: Retry evidence Versuch: 1 …` (and `Versuch: 2` on Playwright) |
| 5 | Incident metadata English | incident meta + incident detail meta `Final attempt`; no `Attempt: 1` | incident meta starts `Failed 1 step 700 ms … Attempt: 1 …`; detail meta also `Attempt: 1` |
| 6 | Incident metadata German | incident meta + incident detail meta `Letzter Versuch`; no `Versuch: 1` | incident meta starts `Fehlgeschlagen 1 Schritt 700 ms … Versuch: 1 …` |
| 7 | `report.finalAttemptMeta` key use | retried detail/incident use `FINAL_META_SENTINEL`; no attempt sentinel | retried detail/incident contain `ATTEMPT_META_SENTINEL 1` |
| 8 | Mixed single + retried report | only retried row `Final attempt`; single row `Attempt: 1` | retried row `Feature: chromium Attempt: 2 …` |
| 9 | 3-of-5 capped earlier attempts | final metadata `Final attempt`; no `Attempt: 6` | `Feature: chromium Attempt: 6 …` |
| 10 | Outline retried example | grouped row detailMeta `Final attempt`; no `Attempt: 2` | `Scenario: Retries an example 1 Feature: Outline retry Attempt: 2` |
| 11 | Single-attempt / empty-earlier boundary | `Attempt: 1`/`Attempt: 3`; no `Final attempt` | **PASS** (guard) |
| 12 | Machine surfaces unchanged | raw attempt; no label in summary/CI/email/history/CLI JSON | **PASS** (guard) |

### Catalog and docs — `test/final-attempt-docs-s19.test.ts` (4 failed)

| # | Test | Expected | Actual |
| --- | --- | --- | --- |
| 1 | `report.finalAttemptMeta` catalog/parity/extra-key guard | 231 sorted parity keys, `Final attempt` / `Letzter Versuch`, generated catalogs carry key | en/de have 230 keys; `report.finalAttemptMeta` and generated values are missing |
| 2 | `docs/I18N.md` | key, both copies, earlier/retried behavior, `Attempt:` fallback | `report.finalAttemptMeta` absent |
| 3 | `docs/PLAYWRIGHT-JSON.md` | `result.retry` row and `Earlier attempts` section document `Final attempt` and fallback | row still only says `the HTML shows Attempt: retry + 1`; section no `Final attempt` |
| 4 | `docs/AGENT-INTERFACE.md` | `Earlier attempts` paragraph documents localized label, `Attempt:` fallback and raw summary `attempt` | paragraph only mentions the earlier-attempts block/evidence, no `Final attempt` |

### Existing updated suites (2 failed, 45 passed)

| File/test | Expected | Actual |
| --- | --- | --- |
| `test/render-incident.test.ts` — `carries earlier attempts, metadata and both copy actions` | incident detail metadata `Final attempt`, earlier `Attempt 1`/`Attempt 2` | detail contains `Attempt: 1` |
| `test/render-empty-run.test.ts` — `keeps the latest unexecuted retry row blank and collapsed` | row metadata `Final attempt`, not `Attempt: 2` | row contains `Attempt: 2` |

### E2E — `test/e2e/retry-evidence.spec.ts` (3 failed)

| # | Test | Expected | Actual |
| --- | --- | --- | --- |
| 1 | 320 px/200 % retry disclosure | `.detailMeta` contains `Final attempt`, not `Attempt: 2`; earlier head `Attempt 1` | `.detailMeta` text `Feature: chromiumAttempt: 2Started: 2026-11-19 08:00 UTCRule: retry-evidence.spec.ts` |
| 2 | No-script native disclosure | `.detailMeta` contains `Final attempt` | same `Attempt: 2` metadata |
| 3 | Print opens earlier attempts | `.detailMeta` contains `Final attempt`; earlier head `Attempt 1` | same `Attempt: 2` metadata |

## Implementer touchpoints and ambiguities

- Touchpoints:
  - `src/render/scenarios.ts` (`scenarioBody` detail metadata): when `(scenario.earlierAttempts?.length ?? 0) > 0`, render `<span>${escapeHtml(t.t('report.finalAttemptMeta'))}</span>` (or the equivalent existing span) instead of `t.t('report.attemptMeta', { count: scenario.attempt + 1 })`; otherwise keep the current `report.attemptMeta` call/bytes unchanged. Keep earlier-attempt rendering/labels/order untouched.
  - `src/render/incident.ts` (`incidentSummary` incident metadata): apply the same conditional and `report.finalAttemptMeta` key; the incident detail gets it through `renderScenarioDetail`. A shared helper is optional; both call sites need the catalog key.
  - `src/i18n/locales/en.json`: add sorted `"report.finalAttemptMeta": {"message": "Final attempt", "description": "..."}` with a non-empty description; `src/i18n/locales/de.json`: add sorted `"report.finalAttemptMeta": "Letzter Versuch"`; run `npm run assets` to regenerate `src/i18n/catalogs.ts` (MessageKey union + catalog maps), never hand-edit it.
  - `docs/I18N.md`: add the key/copy and explain retried `Final attempt` vs single-attempt `Attempt: <n>`; `docs/PLAYWRIGHT-JSON.md`: update `result.retry` row and `Earlier attempts` section; `docs/AGENT-INTERFACE.md`: update the `Earlier attempts` paragraph with localized label, `Attempt:` fallback and raw summary `attempt`. DAR may also update `docs/LIMITATIONS.md`, `README.md`, `docs/BACKLOG.md` B-076 row/resolution, etc.; tests only pin I18N/PLAYWRIGHT/AGENT-INTERFACE.
  - Generated/build touchpoints: `src/i18n/catalogs.ts` changes `MessageKey` and both catalog maps, so `dist/i18n/catalogs.d.ts` changes; `test/fixtures/build/parity.json` declaration hash for `dist/i18n/catalogs.d.ts` and the declaration manifest SHA (and therefore `test/build-parity.test.ts` `EXPECTED_MANIFEST_SHA256`) must be re-baselined intentionally after building, per the existing parity-fixture rules. Public `dist/index.d.ts` hash should stay unchanged unless `catalogs.d.ts` is reachable through it (it currently is only imported by `dist/render/i18n.d.ts`). Check `npm run parity:update` only under the existing intentional-baseline rule and include the measured result.
- Budget/bytes (contract check):
  - Design row: “non-retried reports byte-identical; retried scenario meta label changes.” Task 19.1/19.2 adds no client `client.*` key and no client-script code, so `CLIENT_SCRIPT` should stay at 16,604 B / 17,000 B (396 B headroom, SHA unchanged); default non-retried report/legacy golden hashes (characterization/golden guards) stay unchanged. The retried scenario HTML bytes change only where the label replaces `Attempt: <n>` (English `Attempt: 2` → `Final attempt` is 3 bytes longer; German `Versuch: 2` → `Letzter Versuch` is 5 bytes longer; correction note at lines 155-158 below), so there is no new global report-byte ceiling; measure retried report bytes for the evidence.
  - Current bundles are `dist/cli.js` 491,892/493,000 B (1,108 B headroom) and `dist/index.js` 418,079/419,000 B (921 B headroom); compat 18,696/18,715 B and 300/306 B. S19 adds a catalog string to both bundles plus a small conditional/helper and two render call sites; expected to stay within existing headroom, but measure the build. If either ceiling is exceeded, record the measured before/after and follow the existing 2026-12-22 lead budget decision; do not silently raise ceilings.
- Ambiguities / edge decisions pinned by these Red tests:
  - The condition is exactly rendered earlier attempts (`earlierAttempts.length > 0`), not `scenario.attempt > 0` and not `scenario.executed`. Thus `empty-retry.ndjson` (final row unexecuted, raw `attempt: 1`, one executed earlier start rendered as `Earlier attempts (1)`) shows `Final attempt`; a scenario with raw `attempt: 2` and no earlier starts (single start) still shows `Attempt: 3`; an empty `earlierAttempts: []` keeps `Attempt: <n>`.
  - The final label is bare catalog copy `Final attempt` / `Letzter Versuch`, with no appended number or colon; the tests reject `Final attempt 2`, `Attempt: <n>`, `Letzter Versuch 2` and `Versuch: <n>` in metadata. Earlier attempts keep `Attempt 1` / `Versuch 1` (no colon) and their displayed positional numbering/order.
  - Both a passed retried row (detail only; no incident panel in normal render) and a failed-final retried incident (incident summary + incident detail scenario metadata) are covered; the incident scenario row is replaced by the `Shown above` link without a disclosure (existing `incident row link` contract), so the document has one `.detailMeta` block and one earlier-attempts block in the incident detail; it must show the final label.
  - Outline/retry: a retried Messages outline example is grouped as an outline row; its metadata shows `Final attempt`. Playwright outline grouping does not create Gherkin outlines, so the synthetic Messages outline fixture covers the combo.
  - `docs/PLAYWRIGHT-JSON.md` must still document the single-attempt fallback (`Attempt: retry + 1` or `Attempt: <n>`) alongside `Final attempt`; `docs/AGENT-INTERFACE.md` must say the summary `attempt` stays raw (not the display label). The exact prose is not pinned, only the contract tokens.
  - No new catalog key beyond `report.finalAttemptMeta` (231 keys in each catalog), and `report.attemptMeta` / `report.earlierAttempt` copy stays unchanged; `npm run i18n:check` plus `test/final-attempt-docs-s19.test.ts` enforce parity/descriptions/generated module.

## Implementer test-defect correction (incident detail count)

The Red incident test expected two `.detailMeta` blocks and two earlier-attempts
blocks in the document. `retryIncidentEnvelopes()` carries one retried scenario,
and the existing `incident row link` contract replaces that incident scenario's
row disclosure with the `Shown above` link (no detail body), so the document has
one `.detailMeta` block and one earlier-attempts block, both inside the incident
detail (rendered by `renderScenarioDetail`). The count expectations were
corrected from 2 to 1 for both `metas` and `blocks`; the incident summary and
detail label/no-raw checks, earlier `(2)` and positional-label/order assertions
remain unchanged. No production behavior or other assertion was weakened;
recorded in `s19-evidence.md`.

The Red note also called English `Attempt: 2` -> `Final attempt` "shorter"; it
is 3 bytes longer (`Attempt: 2` 10 chars, `Final attempt` 13) and German
`Versuch: 2` -> `Letzter Versuch` is 5 bytes longer (10 -> 15). Measured
retried-report bytes are recorded in `s19-evidence.md`.
