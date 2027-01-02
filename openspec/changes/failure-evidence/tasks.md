# Tasks

Status: proposal only — no task is started, no production or test code exists
for this change, and `openspec validate failure-evidence --strict
--no-interactive` is run by the proposal worker. Start tasks only after the
coordinator records explicit maintainer approval of the canonical rule
(design D1, spec approval card) and the B-103 decision in
`pir-dxr-evidence.md`. Base tree: `main` at `7c7eb99` (`0.11.1` released
2027-01-02, clean); re-measure the baseline at implementation start because
concurrent 0.12.0 proposals may land before this change is applied.

Execution discipline: one vertical slice in a TDD pair (TDD-Red writes failing
acceptance/edge tests from this spec, then Implementer makes them green without
weakening, skipping or deleting a Red test and adds missing tests). Each slice
ends with a working end-to-end change and a local commit using explicit path
staging after `npm run hygiene`. No new dependencies, no refactors outside the
seam, no report CSS/catalog/flag/schema changes, no summary schema change, no
production code before approval, no push. Code, comments, tests, docs and
commits are English; no `Co-authored-by`, model names or secrets. Workers never
close issues, merge, archive changes, tag, stage or publish; the coordinator
commits after all workers finish unless a task explicitly records a local
commit step, and only the coordinator owns `docs/BACKLOG.md` bookkeeping and
facilitates reviews.

Single-writer sequential files (never two writers at once): new
`src/report/failure-evidence.ts`; `src/report/types.ts`; `src/render/*` touched
files (`incident.ts`, `triage.ts`, `scenarios.ts`, `steps.ts`, `format.ts`,
`dom-contract.ts`, `report-client.ts`); `src/summary.ts`, `src/ci.ts`,
`src/email.ts`; `test/helpers/asset-pins.ts`;
`test/fixtures/render-golden/*.html`; `test/fixtures/build/parity.json`;
`test/tooling/build-parity.test.ts`;
`test/report/display-uri-hardening-s9.test.ts`;
`test/pdf/pdf-size-warning-api.test.ts`; docs/backlog/changelog surfaces.
Because this change edits the embedded client script and shared report HTML,
other 0.12.0 report/client-markup changes cannot be applied concurrently; the
coordinator sequences pin-changing changes and rebases shared pins before
implementation.

Stop conditions (hard, report to coordinator instead of proceeding):

- `CLIENT_SCRIPT` measured `>= 17,500 B` (strict cap; current 17,487 B, 13 B
  headroom) or any silent ceiling/budget raise attempt.
- `dist/index.d.ts`, compat declarations, or any public package export/hash
  changes (public API must stay byte-identical); summary JSON schema/field/byte
  changes; default email bytes change; `REPORT_CSS` or `BASELINE_SCRIPT`
  changes.
- Static report bytes change beyond an approved measured canonical triage
  excerpt diff.
- `parity.json` diff moves a field outside design D4's allowed measured fields,
  or a declaration/public hash moves unexpectedly.
- An unrelated module, dependency, catalog key, CLI flag, option or package
  export moves; a test is skipped, weakened or deleted to pass.
- A parity bundle exceeds its measured +2 % ceiling after measurement without
  an explicit recorded decision, or the 2 % stop rule is crossed.
- `npm run hygiene`/`check`/`test:e2e`/`package:check` remains red after two
  fixer cycles, or implementation contradicts the approved canonical rule.
- Any task exceeds its time maximum (2 h unless stated) or needs a product
  decision not covered by the approved spec; stop and report.

## 1. Baseline, pre-implementation review and spec approval

- [ ] 1.1 TDD-Red + Implementer record the measured pre-change baseline in
  `openspec/changes/failure-evidence/baseline-evidence.md` (max 2 h): exact
  starting commit/clean tree (re-measure at start; `7c7eb99` reference),
  `CLIENT_SCRIPT` 17,487 B / SHA `fb906f80…`, `BASELINE_SCRIPT` size/SHA,
  `REPORT_CSS` 46,394 B / SHA `6b31180c…`, `dist/cli.js` 517,728 B / ceiling
  528,082 B, `dist/index.js` 441,660 B / ceiling 450,493 B, compat 18,761 B /
  300 B ceilings 19,136 B / 306 B; `parity.json` label, report SHA
  `eba3e404…` (`legacy/happy.json`, `Characterization`), declaration count 85,
  dist entries 92, tarball entries 108, manifest SHA `49016604…`, public
  declaration hashes; characterization fixture/option hashes and golden sizes
  (minimal.html 75,075 B, attachments-presentation.html 79,385 B); unchanged
  control hashes for single-failure summary JSON/default email/report CSS/
  baseline script/capabilities/help/version/catalogs; and the pre-change
  hook-before-step disagreement probe (legacy JSON with failed Before hook +
  failed step; incident Before vs triage step vs copy step vs CI/email hook
  message) captured with a temporary diagnostic outside the tracked tree.
  Verify no production/test edits yet.
- [ ] 1.2 Coordinator runs PIR + DXR as two blind parallel reviewers over
  `proposal.md`, spec deltas and `design.md`; record findings/resolutions and
  verdicts in `openspec/changes/failure-evidence/pir-dxr-evidence.md` (max
  2 h). Blockers return to the spec before any code. Verify `openspec validate
  failure-evidence --strict --no-interactive` exits 0 with zero warnings.
- [ ] 1.3 Coordinator presents the spec approval card and records explicit
  maintainer approval in `pir-dxr-evidence.md` (max 1 h): approve the canonical
  rule (chronological earliest failed event by execution order; equal orders
  step before hook; failed event beats earlier diagnostic; earliest
  undefined/ambiguous step only when no failed event; selected event's own
  non-empty message only, no later/skipped/pending fallback); approve the
  visible changes (incident unchanged; triage/copy/CI/email align; non-static
  reports re-pin because the client script/marker changes; static reports
  unchanged unless a triage excerpt changes; summary JSON/default email/CSS
  unchanged) and decide whether B-103's triage 120-unit slice is folded in
  (recommended: separate, record backlog decision) or kept out. No production
  code before this approval; if declined, keep B-106 open and stop here.

## 2. TDD-Red (tests only, no production code)

- [ ] 2.1 Add `test/report/failure-evidence.test.ts` (max 2 h): canonical rule
  decision table and ISTQB edges — hook-before-step, step-before-hook,
  after-hook-only, multiple failed events, failed beats earlier
  undefined/ambiguous diagnostic, diagnostic-only undefined/ambiguous earliest
  step (hooks excluded), pending/skipped/unexecuted/status-only, message-less
  lead with a later message (no fallback), skipped/passed/pending messages
  never selected, equal-order step-before-hook tie and same-kind order tie,
  shuffled input arrays sorted by `order`, deterministic repeated calls,
  outline/rule rows, retry final-attempt facts (`retry-evidence.ndjson` /
  synthetic earlier-fail-final-pass vs earlier-pass-final-fail), hook-only
  legacy fixture, summary projection agreement (`summaryFailureEvidence`/
  `selectFailureMessage`) with model evidence, and `UNDEFINED_LEAD`/
  `AMBIGUOUS_LEAD` values. Run `npx vitest run test/report/failure-evidence.test.ts`
  and record RED.
- [ ] 2.2 Add `test/render/failure-evidence-report.test.ts` (max 2 h):
  hook-before-step incident summary still names `Before` (unchanged answer),
  non-incident feature triage excerpt names the hook label and hook first line
  (step-before-hook and after-hook-only unchanged), message-less lead omits
  the excerpt, 120-cap/escaping/lead-feature omission unchanged; shared detail
  marker `data-failure-event` (from `FAILURE_EVENT_ATTRIBUTE` in
  `dom-contract.ts`) appears exactly once on the canonical selected event `<li>`
  in copy-enabled non-static failed details (incident detail scope and row
  detail), never in static report/detail, passed rows, non-copy details or
  passed-hook groups; outline/rule rows mark their own event; no label/error
  attribute duplication; deterministic repeated render. Extend
  `test/render/dom-contract.test.ts` for the new constant. Run focused tests
  and record RED.
- [ ] 2.3 Add `test/e2e/failure-evidence.spec.ts` (max 2 h): browser copy from
  `#incident` and from a non-incident row on a failed-Before-hook + failed-step
  fixture copies the hook label and hook error (not the step), plus hook-only,
  no-message (omits error), example/URI lines and existing copied feedback/
  live region/focus/timer; static and no-JS reports render no copy control or
  marker; run `npx playwright test test/e2e/failure-evidence.spec.ts` and
  record pre-fix RED on Chromium, Firefox and WebKit in `red-run.md` (no engine
  skip; existing clipboard/incident/hooks specs stay green or their expected
  canonical changes are noted).
- [ ] 2.4 Add `test/ci/failure-evidence-ci.test.ts` and
  `test/email/failure-evidence-email.test.ts` (max 2 h): all four CI formats
  (GitHub, Azure, generic, Markdown failed fence) and `--email-errors` select
  the canonical message — hook-before-step hook message, message-less lead
  with later failed message yields CI `Scenario failed` / no email snippet,
  failed outranks earlier undefined/ambiguous message, skipped/pending/passed
  messages never, single-failed-event outputs stay byte-equal to existing
  expectations, default email bytes unchanged, caps/sanitization/redaction
  unchanged. Run focused tests and record RED.
- [ ] 2.5 Add docs guard `test/docs/failure-evidence-docs.test.ts` (max 2 h):
  updated B-106 resolved row/evidence link, B-103 decision, glossary
  `Failure evidence` and incident/triage/copy wording, CI/EMAIL canonical
  message wording, ARCHITECTURE/DESIGN module and measured client numbers,
  DROP-IN dated section and `[Unreleased]` changelog mention; preserve existing
  docs-guard regex phrases (e.g. `test/docs/email-errors-docs-s16.test.ts`).
  Verify focused RED.
- [ ] 2.6 TDD-Red confirms new tests fail for the intended missing behavior
  (not setup/type errors), records commands, counts, pre-fix surface outputs
  and hygiene checks (`npx oxfmt --check`, `npx tsc --noEmit`, `npm run
  hygiene`, no production/package/lockfile diff) in `red-run.md`; leaves test
  edits uncommitted for the implementer; does not change existing pins yet.

## 3. Implement the vertical slice (TDD-GREEN)

- [ ] 3.1 Implement the canonical leaf (Implementer; max 2 h): add
  `src/report/failure-evidence.ts` and the two evidence types in
  `src/report/types.ts`; move `UNDEFINED_LEAD`/`AMBIGUOUS_LEAD` from
  `src/render/scenarios.ts` to the leaf; export `hookEvidenceLabel` /
  `stepEvidenceLabel` / `scenarioFailureEvidence` / `summaryFailureEvidence` /
  `selectFailureMessage`; make `format.hookLabel` delegate; remove
  `selectFailureMessage` from `summary.ts` (keep `ERROR_STATUSES` and the
  summary projection untouched); import the shared helper in `ci.ts` and
  `email.ts`; verify `test/report/failure-evidence.test.ts`,
  `test/ci/failure-evidence-ci.test.ts`,
  `test/email/failure-evidence-email.test.ts`, existing summary/CI/email/
  model-summary cross-check suites and summary JSON bytes stay green.
- [ ] 3.2 Adopt the rule on report surfaces (Implementer; max 2 h): refactor
  `render/incident.ts` to the shared evidence (delete `incidentCause`; output
  unchanged); refactor `render/triage.ts` excerpt to the shared evidence;
  add `FAILURE_EVENT_ATTRIBUTE` to `render/dom-contract.ts`, marker support in
  `render/steps.ts` (`failureEvent` optional parameter) and selected-event
  marking in `render/scenarios.ts` only for copy-enabled non-static failed
  details; simplify `render/report-client.ts` `failureText` to read the marked
  event and omit the step/hook line when none exists (no other client
  changes). Run focused unit tests, measure `npm run assets` client size/SHA
  (stop if `>= 17,500 B`), run `npx playwright test
  test/e2e/failure-evidence.spec.ts` on the available engines and record
  measured deltas; every non-static report pin is expected to drift for the
  client script/CSP/footer and marker (deferred to 4.1).
- [ ] 3.3 Run affected existing suites (`test/render`, `test/ci`,
  `test/email`, `test/summary`, `test/docs`, focused e2e clipboard/incident/
  hooks) and confirm only intended canonical-rule expectations and known pin
  drift remain; record expected behavior diffs in `red-run.md`/evidence;
  commit the vertical slice locally after `npm run hygiene` (conventional
  message referencing `failure-evidence`/B-106); no push, no trailers.

## 4. Measured re-pins, parity and docs

- [ ] 4.1 Re-pin measured client/report pins (Implementer; max 2 h):
  - `test/helpers/asset-pins.ts` `CLIENT_SCRIPT_SHA256` from the measured
    `npm run assets` output; assert `REPORT_CSS_SHA256` unchanged; `BASELINE_SCRIPT`
    unchanged.
  - `test/render/render-characterization.test.ts`: measured hashes for the
    nine default fixture rows, default two-run Trends row and non-static option
    rows; keep outline summary pin 6,152 B / `88c7fb25…` unchanged and
    asserted; keep static rows unchanged if measured identical (re-pin only if
    a measured canonical triage text diff exists, recorded).
  - Update `test/fixtures/render-golden/minimal.html` and
    `attachments-presentation.html` from the real render; record old→new
    bytes/SHA and diff nature (script/CSP/footer; marker/canonical text only
    if present).
  - Update any existing test/comments whose expectation encoded old selection
    semantics only to the approved canonical rule, preserving assertion
    strength; run `npx vitest run test/render test/ci test/email test/summary
    test/docs` and confirm only intended diffs.
- [ ] 4.2 Guarded build-parity re-pin (Implementer; max 2 h): after `npm run
  build`, record measured pre/post values and run `npm run parity:update --
  "--baseline=failure-evidence on 0.11.1 release on feature-layout-planner over
  message-format-leaf over 0.11.0 release on email-default-wrap over tagged-pdf
  over pdf-os-sandbox over pdf-size-warning over pdf-footer-text over pdf-paper
  custom paper on 0.10.0 release on 0.9.0 baseline 2b57000"` via npm (never
  invoke the script directly on Windows); keep the asserted tokens
  (`feature-layout-planner`, `message-format-leaf`, `0.9.0`, `2b57000`).
  Inspect `test/fixtures/build/parity.json`: only design D4's allowed measured
  fields may move (report SHA, cli/index bundle bytes + +2 % ceilings, compat
  measured/unchanged, declaration count expected 86, dist entries 93, tarball
  entries 109, new `dist/report/failure-evidence.d.ts` and changed internal
  declaration hashes/manifest; public declaration hashes unchanged; stop on
  anything else). Update `test/tooling/build-parity.test.ts` manifest/report
  SHA, `expectedPreChangeBytes`, counts 93/109/86 and `.d.ts` 85;
  `test/report/display-uri-hardening-s9.test.ts:1925-1944` counts/prefixes/
  ceilings; `test/pdf/pdf-size-warning-api.test.ts:193-199` manifest SHA
  (`dist/pdf.d.ts` unchanged); verify `test/tooling/report-surfaces.test.ts`,
  `test/tooling/package-pdf.test.ts` and `test/render/client-bundle.test.ts`
  stay green. Record measured values in `gate-evidence.md`.
- [ ] 4.3 Documentation, backlog and changelog (Implementer/DAR; max 2 h):
  - `docs/BACKLOG.md`: move B-106 to Resolved with a dated entry naming
    `failure-evidence`, archive/evidence links, canonical rule and measured
    byte/parity summary; remove the open row/trigger; record B-103 disposition
    (approved decision) and keep archive links/historical records intact; keep
    concurrent workers' rows untouched.
  - `GLOSSARY.md`: add **Failure evidence** (final-attempt chronological event
    rule, diagnostic lead, own-message rule, surfaces); update Triage index,
    Incident panel and copy-failure wording where step-first is described.
  - `docs/CI.md` and `docs/EMAIL.md`: replace "first failure message" / old
    message-selection parenthetical with the canonical rule (earliest failed
    event including hooks in test-step order, failed own non-empty message
    only, no later/pending/skipped fallback, diagnostic when no failed event,
    `Scenario failed` CI fallback, snippet omitted when absent, default email
    unchanged); keep existing docs-guard phrases.
  - `docs/AGENT-INTERFACE.md`, `docs/PRODUCT.md`, `docs/LIMITATIONS.md`,
    `docs/ARCHITECTURE.md`, `DESIGN.md`, `README.md`/`llms.txt` and any other
    canonical current docs where failure-selection, incident/triage/copy or
    measured client/bundle numbers are stated: update to the shipped rule,
    module map (`src/report/failure-evidence.ts` leaf, consumers), and measured
    `CLIENT_SCRIPT` size/SHA, characterization/golden/parity/count values.
    Exclude historical `docs/CHANGELOG.md` sections, `docs/research/**` and
    archived evidence.
  - `docs/CHANGELOG.md` `[Unreleased]`: human-first entry describing the
    canonical failure evidence alignment, unchanged incident/summary/default
    email, report client/markup byte re-pin and no flag/schema/dependency.
  - Keep `docs/DROP-IN-VALIDATION.md` update for task 5.2.
  - Run `npx vitest run test/docs/` and `npm run format:check`; fix stale
    assertions only to the approved behavior; never weaken guards.
- [ ] 4.4 Commit re-pin/docs locally after `npm run hygiene`; explicit path
  staging including measured `parity.json` and golden files only; no push.

## 5. Gate, host validation, reviews and handover

- [ ] 5.1 Full local gate in the foreground (max 2 h): run `npm run hygiene`,
  `npm run check`, `npm run test:e2e` (Chromium, Firefox, WebKit at
  320/390/768/1024/1440 px plus 320 px at 200 % text) and `npm run
  package:check`; record commands/results/measured values in
  `openspec/changes/failure-evidence/gate-evidence.md`: new unit/e2e test
  counts, zero skipped new tests, measured `CLIENT_SCRIPT` bytes/SHA (< 17,500
  B), `REPORT_CSS`/`BASELINE_SCRIPT` unchanged, report/golden/characterization
  old→new bytes/SHA, parity report SHA/bundle bytes/ceilings/counts/manifest
  hash/public hashes, summary JSON/default email/CSS/capabilities/help/version/
  catalog bytes unchanged, CI/email canonical diff evidence. Verify `openspec
  validate failure-evidence --strict --no-interactive` exits 0 with zero
  warnings and `openspec validate --specs` adds no warnings/failures.
- [ ] 5.2 DROP-IN validation and CMP (max 2 h): because report shell, CI and
  email outputs change, run the relevant host rows in
  `docs/DROP-IN-VALIDATION.md` (rows 1-5 with built `dist/cli.js`: report, CI
  and email on pinned hosts plus a hook-before-step probe; record host/pin/
  result; no red host; evidence root not committed) and append a new dated
  section to `docs/DROP-IN-VALIDATION.md`; run CMP parity comparison per
  `docs/agents/review.md` in this order: official Cucumber HTML formatter
  first, then MCHR, Allure, Playwright; record findings and file durable
  follow-ups per issue-tracker rules.
- [ ] 5.3 Blind review batch (coordinator; max 2 h): spawn independent
  reviewers over spec + diff: SCR, CR, DAR, STR required plus triggered UXR
  (visible failure labels/excerpts/copy state, static/no-JS/print), ILA (no new
  catalog key; German fixture output), CMP (user-facing report/CI/email
  parity), SEC (escaped labels/messages/marker attributes, client script,
  offline/no-network, CSP). Record in `review-evidence.md` that PCA is not
  triggered (pure linear selection over existing scenario arrays, no new hot
  path/large-report behavior; run PCA if the change counter reaches three or a
  reviewer requests it). A failing review spawns a separate fixer (not the
  implementer) and the coordinator re-runs the gate and re-reviews until all
  PASS; every finding is fixed, filed or recorded in `docs/BACKLOG.md`.
- [ ] 5.4 Final verification and handover (coordinator; max 1 h): confirm
  `openspec validate failure-evidence --strict --no-interactive` zero warnings,
  `openspec validate --specs` no new warnings, `npm run hygiene`, `npm run
  check`, `npm run test:e2e` and `npm run package:check` green; no pin/guard/
  cap weakened; summary JSON/default email/CSS unchanged; canonical rule
  exercised by tests and browser copy e2e; only intended measured pin changes;
  archive links preserved; no dependency/flag/catalog/schema change; B-106
  resolved and B-103 decision recorded. Prepare the approval packet; never
  close/archive/tag/stage/publish without explicit user approval. Archive and
  next-version release decisions stay with the coordinator and maintainer.
