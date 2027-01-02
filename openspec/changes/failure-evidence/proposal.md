# Proposal

## Why

B-106 records one visible contradiction class in the 0.11.1 tree at `7c7eb99`:
four modules independently pick the "first failure" from the same scenario's
steps and hooks, and they disagree when a Before hook fails before a failed
step.

Verified in the current code:

- `src/render/incident.ts:65-93` merges steps and hooks by their execution
  `order` and picks the earliest failed event, so the incident summary names
  the Before hook.
- `src/render/triage.ts:51-68` picks the first failed step with a message
  before any failed hook, so the triage failure-reason excerpt names the failed
  step.
- `src/summary.ts:110-127` (`selectFailureMessage`) scans the summary's
  test-step-ordered `steps` (hooks are projected as `keyword: "Hook"` entries)
  for the first error-status message with a non-passed fallback, and
  `src/ci.ts:180-182` and `src/email.ts:211-212` use it, so CI and email carry
  the hook's message through test-step order.
- `src/render/report-client.ts:637-649` queries `.step[data-status="failed"]`
  first and only falls back to `.hook[data-status="failed"]`, so the
  copy-failure action copies the failed step's label and error.

Where a failing Before hook precedes a failed step this produces three
different answers across five user-visible surfaces (incident: hook; triage:
step; copy: step; CI/email: hook message). The same selector drift also shows
up when the earliest failed event has no message and a later failed event does
(triage, CI and email use the later message; the incident still names the
earlier event), and when a failed scenario has only diagnostic or status
evidence.

No remote tracking issue exists for B-106 (the `docs/BACKLOG.md` Issue column
is `—`). IR review and a remote issue are optional: the coordinator may open
one after an IR review if desired, or record the no-remote decision in change
evidence and proceed with this change alone.

## What Changes

- Introduce one internal failure-evidence rule over a scenario's final
  attempt facts, used by every surface that reports or copies a scenario's
  failure: the incident panel, the triage index, the copy-failure action, CI
  annotations/Markdown/generic lines, the HTML email failure snippet, and the
  shared summary-helper path that CI and email consume. **Recommended canonical
  rule (needs explicit spec approval):** merge steps and hooks by execution
  order; the failed event is the earliest `failed` event regardless of kind
  (so a failing Before hook precedes a later failed step, and a failed After
  hook follows earlier steps; equal orders resolve steps before hooks, then
  source order); if no event failed, the diagnostic lead is the earliest
  `undefined` or `ambiguous` step (hooks are never diagnostic); otherwise the
  evidence is status-only. The selected event's own non-empty message is the
  only failure message; a skipped, passed, pending, later or non-selected
  event's message never stands in. The incident panel already follows this
  chronological rule and keeps its visible answer; the triage excerpt, CI
  message, email snippet and copy action align to it.
- Make the visible consequences explicit:
  - Incident panel: unchanged label/diagnostic/status answer and markup
    content; now sourced from the shared rule.
  - Triage index: for a non-incident failed feature whose earliest failed event
    is a Before hook, the excerpt names the hook and the first line of the
    hook's message; when the selected event has no message the excerpt is
    omitted (no later-event fallback); the 120-character cap, escaping and
    lead-feature omission stay.
  - Copy-failure action: copies the selected event's hook or step label and its
    complete error (hook-before-step now copies the hook); when no failed event
    exists it omits the step/hook line instead of emitting an empty label;
    feature/scenario/example/URI lines, error text when present, feedback and
    keyboard behavior stay.
  - CI (GitHub, Azure, generic, Markdown failed list) and `--email-errors`
    snippets: use the selected failed or diagnostic event's own message; an
    absent message falls back to the existing `Scenario failed` CI copy or
    omits the email snippet instead of borrowing a later event's message.
    Default CI/email bytes for inputs whose selection does not change stay
    identical; default email output (without `--email-errors`) is unchanged.
  - JSON summary: no field, key-order, schema or byte change; the summary keeps
    projecting all step and hook messages and CI/email read the shared rule over
    that projection. There is no new summary field for failure evidence.
- Select copy evidence once on the server: render the canonical failed event's
  existing detail element with one inert marker so the browser client reads
  that element instead of re-selecting by status. This keeps the change
  server-rendered, adds no CSS, script file, catalog key or dependency, and is
  expected to shrink or hold the client script; the hard budget remains strict
  `< 17,500 B` with no ceiling raise in this change. Any client or markup
  change re-pins report bytes from measured values (non-static reports embed
  the client script and its CSP hash, so every non-static report byte changes;
  static reports carry no script or marker and stay unchanged unless a triage
  excerpt changes under the approved rule).
- Add spec deltas for `report-rendering` (canonical report evidence, triage,
  copy, hook outcome, client-budget/re-pin contract), `cli-api` (canonical CI
  failure message across all four formats) and `email-summary` (canonical
  email snippet message).
- Prove the behavior with TDD-Red tests covering hook-before-step,
  step-before-hook, after-hook-only, multiple failures, repeated/retried
  attempts, skipped/pending/passed statuses, undefined/ambiguous diagnostics,
  outline and rule rows, equal-order ties, deterministic order, summary
  projection agreement, copy e2e on the three engines, and byte/pin/parity
  checks.
- Update current docs, glossary, backlog, `[Unreleased]` changelog and the
  dated drop-in validation record; re-pin only measured report/client/golden/
  characterization/parity values through the approved path.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `report-rendering`: ADDED `Compute one canonical failure evidence per
  scenario` (chronological failed event, diagnostic lead, single message,
  surface agreement) and `Keep failure evidence server-rendered within the
  client budget` (server marker, client read, strict 17,500-byte budget,
  measured re-pins and unchanged machine outputs); MODIFIED `Copy a failure
  summary`, `Show a needs-attention index` and `Show hook identity and outcome`
  so their failure label/message/excerpt wording follows the canonical rule and
  the copy action reads the server-selected event.
- `cli-api`: ADDED `Select one canonical failure message for every CI format`;
  MODIFIED `Emit GitHub Actions annotations`, `Emit a Markdown CI summary`,
  `Add a generic CI annotation format` and `Emit Azure DevOps annotations` so
  all four formats use the canonical failure message with the existing
  `Scenario failed` fallback and no later-event fallback.
- `email-summary`: MODIFIED `Include optional short failure snippets in the
  email` so `--email-errors` snippets use the canonical failure message (single
  selected event's own message; no later/pending/skipped fallback; absent
  message omits the snippet) while default email bytes stay unchanged.

## Out of Scope

- Earlier-attempt failure evidence in the report-only `Earlier attempts`
  block (`src/report/model.ts:303-359`): it selects from earlier attempts' raw
  results, not the final attempt's scenario facts; a shared earlier-attempt
  selector is deferred until earlier-attempt evidence becomes a shared surface
  or a defect appears.
- Run-level hooks (`BeforeAll`/`AfterAll`) and the run hooks section; they are
  not scenario failure evidence.
- Changing the incident panel's label rule to step-first preference; the
  chronological rule is recommended and the alternative is recorded in
  `design.md` for the spec approval decision.
- Adding a summary failure field, changing schema version 2, changing summary
  projection bytes or adding any capacity for evidence in the JSON summary.
- B-103's remaining code-unit caps (`src/render/i18n.ts`, `src/text.ts`) and the
  triage slice fix unless the spec approval explicitly folds that trigger into
  this change; the decision is an open item in `design.md`.
- New catalog keys, locales, CLI flags, API options, schema versions,
  dependencies, CSS, script files, network behavior or release-version/tag/
  stage/publish decisions.

## Impact

- Code: new internal `src/report/failure-evidence.ts`; shared evidence types in
  `src/report/types.ts`; adoption in `src/render/incident.ts`,
  `src/render/triage.ts`, `src/render/scenarios.ts`, `src/render/steps.ts`,
  `src/render/format.ts`, `src/render/dom-contract.ts`,
  `src/render/report-client.ts`, `src/summary.ts`, `src/ci.ts` and
  `src/email.ts`. No new render module file; the `src/render` module set and
  layer map stay unchanged. No public API change (`src/index.ts` exports stay
  unchanged; `dist/index.d.ts` and compat declarations stay byte-identical).
- Tests: new focused suites in `test/report/failure-evidence.test.ts`,
  `test/render/failure-evidence-report.test.ts`,
  `test/ci/failure-evidence-ci.test.ts`,
  `test/email/failure-evidence-email.test.ts`,
  `test/e2e/failure-evidence.spec.ts` and `test/docs/failure-evidence-docs.test.ts`;
  existing incident/triage/hook/clipboard/CI/email/summary tests stay green
  with only the intended canonical-rule expectation updates. Measured re-pins:
  asset pins (`test/helpers/asset-pins.ts`), characterization hashes
  (`test/render/render-characterization.test.ts`), golden snapshots
  (`test/fixtures/render-golden/*.html`), build-parity fixture
  (`test/fixtures/build/parity.json` via `npm run parity:update`), parity test
  constants/counts (`test/tooling/build-parity.test.ts`,
  `test/report/display-uri-hardening-s9.test.ts`,
  `test/pdf/pdf-size-warning-api.test.ts`) and the `dom-contract` constant pin.
- Byte/parity impact: `CLIENT_SCRIPT` changes and stays strict `< 17,500 B`
  (pre-change 17,487 B); every non-static report byte changes (embedded client
  script, derived CSP hash, report-size footer digits, plus the selected-event
  marker on copy-enabled failed details); `BASELINE_SCRIPT` and `REPORT_CSS`
  stay unchanged; static reports stay byte-identical unless a triage excerpt
  changes under the approved rule (existing pinned static fixtures have no such
  case); summary JSON, default email, history, manifest, capabilities, help,
  version and catalogs stay unchanged; CI/email bytes change only where the
  canonical message differs; declaration count/dist/tarball entries grow by one
  internal `.d.ts` (`failure-evidence.d.ts`), internal declaration hashes and
  manifest change, public declaration hashes stay identical, compat bundle
  ceilings stay unchanged and `dist/cli.js`/`dist/index.js` are re-pinned from
  measured builds with the standard +2 % ceilings.
- Docs: `docs/BACKLOG.md` (resolve B-106, record B-103 trigger decision),
  `GLOSSARY.md`, `docs/CI.md`, `docs/EMAIL.md`, `docs/AGENT-INTERFACE.md`,
  `docs/PRODUCT.md`, `docs/LIMITATIONS.md`, `docs/ARCHITECTURE.md`, `DESIGN.md`,
  `README.md`/`llms.txt` where failure wording exists, `docs/CHANGELOG.md`
  `[Unreleased]` and a new dated `docs/DROP-IN-VALIDATION.md` section; archived
  evidence, research notes and released changelog sections stay untouched.
- Verification: PIR + DXR before code; explicit maintainer approval of the
  canonical rule and visible changes; standard blind reviews SCR, CR, DAR, STR
  plus triggered UXR, ILA, CMP and SEC; PCA not triggered by default (linear
  pure selection over existing scenario arrays, no new hot path or large-report
  behavior) unless the change counter requires it; `npm run hygiene`,
  `npm run check`, `npm run test:e2e` and `npm run package:check` green before
  handover.
