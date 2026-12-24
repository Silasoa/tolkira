# S19 implementer evidence

Date: 2026-12-22 (finalized 2026-12-23)
Status: complete; reviews PASS (initial SCR/CR/STR/UXR/ILA PASS; DAR blocker
fixed in `41862d6`, DAR re-review PASS); task 19.2 ticked. Task 19.1 is ticked
from Red `7bd3c24`. No release, tag, stage or publish. Meta-issue: #38.

## Commits

- `7bd3c24c89b584d3404bb95497d6421ac269cc9c` test(s19): add final attempt
  label red tests (#38) — Red record [`red-run-s19.md`](red-run-s19.md): 2 new
  test files, 16 failing S19 Vitest tests (14 new plus 2 updated existing retry
  assertions), and 3 failing Chromium retry-evidence e2e tests.
- `6eb8c869e3ce7c4e98439759bdd305ea3a56a3a5` feat(s19): label final retry
  attempt (#38): conditional final-attempt label, `report.finalAttemptMeta`
  catalog key, generated catalogs, docs and deliberate pins/parity update, the
  one Red test-defect correction below and host/UXR/ILA evidence.
- `41862d628f811ba2f3d7674501f84bd1eae51cba` fix(s19): resolve DAR blocker and
  review residuals (#38): docs-only fixer commit (`docs/BACKLOG.md` deferred
  single-attempt label trigger wording, byte-delta note in `red-run-s19.md`,
  implementation commit SHA in `s19-evidence.md`); no code, catalog, test, pin
  or parity file changed.

## What was implemented

- `src/i18n/locales/en.json` and `src/i18n/locales/de.json`: added sorted
  `report.finalAttemptMeta` (`Final attempt` with an English description /
  `Letzter Versuch`); both catalogs now have 231 keys with parity. `npm run
  assets` regenerated `src/i18n/catalogs.ts` (`MessageKey` union and both
  maps); no other catalog key or copy changed.
- `src/render/scenarios.ts` (`scenarioBody` detail metadata) and
  `src/render/incident.ts` (`incidentSummary` metadata): when
  `(scenario.earlierAttempts?.length ?? 0) > 0`, render the localized
  `report.finalAttemptMeta` label instead of `report.attemptMeta`; otherwise
  keep the exact existing `Attempt: <n>` bytes. The condition is rendered
  earlier attempts, not `attempt > 0` or `executed`, so `empty-retry.ndjson`
  (unexecuted final row with one earlier attempt) shows `Final attempt`.
  Earlier-attempt labels/order/cap, scenario summary, model and summary
  `attempt` raw index are untouched; no client script or `client.*` key changed.
- Docs: `docs/I18N.md` adds the S19 final-attempt section and key/copy
  contract; `docs/PLAYWRIGHT-JSON.md` updates the `result.retry` mapping row
  and `Earlier attempts` section; `docs/AGENT-INTERFACE.md` updates the
  `Earlier attempts` paragraph with the localized label, `Attempt:` fallback
  and raw summary `attempt`; `docs/LIMITATIONS.md`, `README.md`, `GLOSSARY.md`,
  `DESIGN.md` and `docs/BACKLOG.md` (B-076 resolved) reflect the change.

## Red test-defect correction

Recorded in [`red-run-s19.md`](red-run-s19.md); no assertion was loosened:

1. `test/final-attempt-s19.test.ts` expected two `.detailMeta` blocks and two
   earlier-attempts blocks for `retryIncidentEnvelopes()`. That fixture has one
   retried scenario, and the existing `incident row link` contract replaces the
   incident scenario row's disclosure with the `Shown above` link without a
   detail body, so the document has one `.detailMeta` and one
   `.earlierAttempts` block, both in the incident detail (which reuses
   `renderScenarioDetail`). The two count expectations changed from 2 to 1; the
   summary/detail label, no-raw, `(2)` summary and positional label/order
   assertions are unchanged.

## Intentional pins and bytes

- `test/fixtures/build/parity.json` regenerated explicitly via
  `npm run parity:update -- --baseline=...` (baseline note adds S19): 74
  declarations / 81 dist entries / 100 tarball entries; only
  `dist/i18n/catalogs.d.ts` changed (`140f733f...` ->
  `dfba0cacfd113add1786ab788f7be964fa1413b6cb32bf1f286a96b51261821c`); manifest
  `c6706877dee0b66d9e85bb3479303bf6626a5803205e8f35a0aa49a354c724f6`
  (updated in `test/build-parity.test.ts` and the prefix pin in
  `test/display-uri-hardening-s9.test.ts`); public declaration hashes
  (`dist/index.d.ts` `1a222efa...`, compat declarations unchanged) and report
  hash `df1f7203e14fc4609b158bb4974e80b5365875c345a0e8249a7ddd6f2f10c088`
  (`legacy/happy.json`, title `Characterization`) are unchanged. The fixer
  `41862d6` did not change any pin, parity or report hash.
- `test/render-characterization.test.ts`: 8 of 9 hashes are unchanged; the
  retried `playwright/real-run.json` fixture changed intentionally
  `b12a51c2...` -> `30b6015a...` (only the final-attempt meta labels for its
  retried scenarios). Default non-retried report bytes (legacy happy, messages
  screenshot, golden HTML, CLI help/capabilities) are unchanged.
- Retried fixture report bytes measured with the built CLI (same titles):
  Playwright retry-evidence English 76,808 -> 76,811 B (+3 B), German 78,633 ->
  78,638 B (+5 B); Messages retry-evidence English 74,281 -> 74,284 B (+3 B),
  German 75,959 -> 75,964 B (+5 B); single-attempt screenshot report stayed
  103,439 B. No global report-byte ceiling was added.

## Budget and measured bundles

No ceiling change was needed; all bundles stay within the existing 2026-12-22
ceilings.

| Bundle | Measured | Ceiling | Headroom |
| --- | ---: | ---: | ---: |
| `dist/cli.js` | 492,132 B | 493,000 B | 868 B |
| `dist/index.js` | 418,319 B | 419,000 B | 681 B |
| `dist/compat/cucumber-html-reporter.js` | 18,696 B | 18,715 B | 19 B |
| `dist/compat/cucumber-html-reporter.cjs` | 300 B | 306 B | 6 B |
| `CLIENT_SCRIPT` | 16,604 B | 17,000 B | 396 B |

## Verification

- S19 targeted Vitest (11 files): 144 passed / 0 failed (S19 rendering 12/12,
  S19 catalog/docs 4/4, render-incident, render-empty-run, retry-evidence,
  characterization, golden, locale and i18n-catalog suites).
- Chromium `test/e2e/retry-evidence.spec.ts`: 3/3 passed (320 px/200 % zoom,
  no-script native disclosure, print; `.detailMeta` shows `Final attempt` and
  keeps `Attempt 1` in the earlier block).
- Full `npm run test:e2e` across Chromium/Firefox/WebKit: 690 tests, 670
  passed, 20 skipped, 0 failed (3.2 min; expected Chromium-only PDF skips).
- Full `npm run check` green: 188 test files, 3,975 passed, 63 skipped;
  coverage 96.49% statements / 91.77% branches / 97.34% functions / 97.56%
  lines; i18n check, assets, typecheck, lint, knip, format check and build
  green.
- `npm run package:check`: 100 tarball entries, publint and attw green.
- `npm run hygiene`: ok; `npx openspec validate ci-gate-agent-model --strict`:
  valid; `npm audit`: 0 vulnerabilities.

## Host report-shell evidence (rows 1–5)

All five required host rows were checked on the built `dist/cli.js` with the
pinned 0.8.0 host inputs reused from `%TEMP%\tolkira-0.8.0-host-row1` through
`%TEMP%\tolkira-0.8.0-host-row5` (host suites, Maven and Docker were not
re-invoked; evidence root `%TEMP%\tolkira-s19-hosts`, outputs/results not
committed; no packed tarball, full packed matrix at S20). Six input variants
were checked: row 1 story JSON, row 2 `out.json` and `out.ndjson`, row 3
Playwright JSON, row 4 Surefire directory and row 5 Cucumber-JSON. All passed
(`ROW 1 OK` through `ROW 5 OK`): every default report (`--title "Host PDF"`)
was byte-identical to the S18 host reference report (row 1 99,151 B, row 2 JSON
80,977 B, row 2 NDJSON 81,295 B, row 3 291,163 B, row 4 286,265 B, row 5
103,384 B), and every `--json` summary parsed with the expected scenario list
and no `Final attempt` / `Letzter Versuch` / `earlierAttempt` token. The row 3
host Playwright artifact has only `retry: 0` results (no retried scenario), so
all host rows confirm non-retried byte parity; the retried label is covered by
the Chromium retry-evidence e2e and the unit tests. Limitations: built CLI, not
a packed tarball; host suites/Maven/Docker were not re-run; host inputs have no
retries; no packed host matrix until S20.

## UXR/ILA checks

- UXR: Chromium retry-evidence e2e 3/3 at 320 px and 200 % text, no-JavaScript
  and print; no document or earlier-block overflow.
- ILA: catalog parity/231 keys/English descriptions and German
  `Letzter Versuch`/`Frühere Versuche`/`Versuch 1`/`Fehlgeschlagen` covered by
  `test/final-attempt-s19.test.ts` and `test/final-attempt-docs-s19.test.ts`;
  additionally a Chromium check on the built CLI German retried report at
  320 px/200 % passed (`Letzter Versuch` in `.detailMeta`, no raw `Versuch:`,
  `Versuch 1`/`Fehlgeschlagen` in the earlier block, no document/block
  overflow). Evidence root `%TEMP%\tolkira-s19-hosts` (`uxr-ila-results.json`,
  not committed).

## Reviews and residuals

- Reviews PASS: initial SCR/CR/STR/UXR/ILA PASS. DAR blocker (stale deferred
  single-attempt label trigger wording in `docs/BACKLOG.md`) and residuals were
  fixed in docs-only `41862d6`; DAR re-review PASS on `41862d6`.
- B-076 is resolved in `docs/BACKLOG.md`; the deferred single-attempt label
  trigger wording is updated (synthetic repeated `retry: 0` now shows
  `Final attempt` in scenario meta while the earlier row keeps `Attempt 1`).
  No release, tag, stage or publish was performed.
- Residual limitations: host rows used the built CLI, not a packed tarball;
  host inputs have no retries (retried label covered by Chromium e2e and unit
  tests); host suites/Maven/Docker were not rerun; full packed host matrix and
  final 0.9.0 size re-baseline remain for S20.

## CI evidence

- `7bd3c24` (Red): CI `51187602774` cancelled, CodeQL `51187602873` cancelled,
  Scorecard `51187602748` success.
- `6eb8c86` (implementation): CI `51190274427` cancelled with
  hygiene/workflows/check (22/24/26)/check-windows success and
  package/e2e/e2e-macos cancelled (next push); CodeQL `51190274478` success;
  Scorecard `51190274315` success.
- `41862d6` (fixer): Scorecard `51192496258` success; CodeQL `51192496278`
  success; at docs time CI `51192496268` in progress (hygiene/workflows
  success, check (22/24/26)/check-windows running).
- Post-docs CI pending at commit time; coordinator updates it.
