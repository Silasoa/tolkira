# Design

## Context

See `proposal.md` - Why. B-106 is the "Strong" architecture-review candidate
from `research-internal/architecture-review-2027-01-02.html` (candidate 1:
"One failure-evidence module for every surface"). The tree is `main` at
`7c7eb99` (`0.11.1` released 2027-01-02, clean). No production or test change
exists for this change yet. No remote tracking issue exists (backlog Issue
column `—`); IR and a remote issue are optional.

Relevant ADRs: ADR 0001 (own shell/adapters, do not fork old reporter
templates), ADR 0002 (one package, ESM, Node >= 22), ADR 0004 (normalize legacy
JSON to Messages), ADR 0005 (server-rendered shell, no extra client script),
ADR 0006 (single self-contained file, inline attachments). No new dependency:
the change adds one pure internal module and edits existing consumers; no
alternatives analysis for a package is needed because no package is added. The
only alternatives analysis needed is the rule choice in D1 and the copy-action
mechanism in D3.

Data flow (unchanged upstream): input legacy JSON / Messages / Playwright /
JUnit -> normalized Messages -> `indexRun` -> `buildReportModel`
(`ReportScenario` rows with `steps` and `hooks` carrying a shared execution
`order` and an `id`) and `summarizeIndex` (`SummaryScenario.steps` in the same
test-step order, with hook entries projected as `keyword: "Hook"`). The new
failure-evidence leaf reads those scenario facts and returns one canonical
evidence value. Consumers: server renderer (incident summary, triage excerpt,
scenario detail marker for copy), browser client (`failureText` reads the
marked detail element), CI formatter and email snippet (read the canonical
message from the summary projection). Output remains one self-contained HTML
file, the unchanged JSON summary, optional CI text and optional email.

## Root Cause and Current Evidence (verified at `7c7eb99`)

- `src/report/model.ts:415-509` assigns `order = testStepOrder++` in
  `testCase.testSteps` order to both `ReportStep`s and `ReportHook`s; legacy
  normalization places before hooks, pickle steps and after hooks in that order
  (`src/input/legacy.ts:878-946`). `step.id`/`hook.id` are the test-step ids.
- `src/render/incident.ts:65-93` builds `[...steps, ...hooks]`, stable-sorts by
  `order`, picks the first `failed` event, then the first step with
  `undefined`/`ambiguous`, else status. Incident summary labels:
  `${keyword.trim()} ${text}`.trim() for a step or `hookLabel(hook)` for a hook
  (`src/render/format.ts:310-316`: `name ? `${type}: ${name}` : type`).
- `src/render/triage.ts:51-68` picks `failedStep` first (`steps.find(status
  failed && message)`) then `failedHook` (`hooks.find(status failed &&
  message)`), so it prefers the step, and drops to a hook only when no failed
  step has a message. Excerpt is `label — firstLine(message)` sliced at 120
  UTF-16 code units plus `…` (`:65-67`; B-103 records that slice).
- `src/summary.ts:110-127` `selectFailureMessage` scans `SummaryScenario.steps`
  (summary projects hook entries too: `keyword: "Hook"`, `text: hook.type`,
  `name` optional — `summary.ts:425-434`, documented in
  `docs/AGENT-INTERFACE.md:1913-1916`) for the first error-status
  (`failed`/`undefined`/`ambiguous`) message, then the first non-passed,
  non-skipped message. `src/ci.ts:180-182` uses it for all four CI formats
  (and the Markdown failed fence at `:585-613`), falling back to
  `'Scenario failed'`; `src/email.ts:211-212` uses it for `--email-errors`
  snippets. Summary JSON itself is not changed.
- `src/render/report-client.ts:606-674` `failureText` queries the copy root
  (`[data-copy-scope]` for the incident detail, else the scenario row), takes
  `.step[data-status="failed"]` first, falls back to
  `.hook[data-status="failed"]`, then reads the label from DOM
  (`.kw`/`.stepText` or `.hookLabel`) and the `.error` element.
- `src/render/scenarios.ts:252-312` renders the shared detail with inline
  non-passed hooks and all steps sorted by `order`, and renders the copy button
  only when `!staticMode && scenario.status === 'failed'`
  (`scenarios.ts:235-238`). Passed hooks sit in a collapsed group and can never
  be the selected failed event. `renderStep`/`renderHook` live in
  `src/render/steps.ts:79-139`.
- `src/render/format.ts:310-316` owns `hookLabel(hook, bareName)` (display
  label `${type}: ${name}` or bare name). `src/render/scenarios.ts:43-44`
  owns `UNDEFINED_LEAD = 'No step definition found.'` and
  `AMBIGUOUS_LEAD = 'Multiple matching step definitions found:'`, used by step
  diagnostics/search and incident's diagnostic branch.
- Earlier attempts (`src/report/model.ts:303-359`) select a message from the
  previous attempt's raw results in result-envelope order for a report-only
  block; they are not final-attempt scenario facts and are out of scope.
- Run hooks are a separate section (`src/render/steps.ts:141-148`) and out of
  scope.

## Goals / Non-Goals

**Goals:**

- One canonical failure-evidence rule over scenario facts, implemented once in
  a pure internal leaf under `src/report/`.
- Every failure-evidence surface reads that rule: incident summary, triage
  excerpt, copy-failure action, all CI formats, email snippets, and the summary
  projection helper used by CI/email. Hook-before-step gives one answer.
- Keep the incident panel's current chronological answer, summary JSON bytes
  and DEFAULT email bytes unchanged; keep static reports unchanged unless a
  canonical triage excerpt changes; keep the browser client strictly under
  17,500 B and the change server-rendered (no CSS, script file, catalog key or
  dependency).
- Make every changed byte and pin explicit and measured: non-static reports
  re-pin once; parity re-record through the approved path; public API
  unchanged.

**Non-Goals:**

- No summary schema/field/byte change (no `failure` field or evidence object in
  JSON), no new catalog key/locale, CLI flag, API option, schema version,
  dependency, CSS rule, client script file or network call.
- No earlier-attempt or run-hook selector unification; no change to reported
  `steps[]` content, ordering or projection.
- No step-first preference rule, no change to incident lead-scenario selection,
  triage feature membership/order/caps/links, filters, baseline, PDF or print
  semantics beyond the report byte impact of the changed HTML.
- No B-103 code-unit cap fixes unless explicitly approved (see Open Questions);
  no other triage/incident UX or density redesign.
- No rewriting archived evidence, research notes, released changelog sections
  or the 0.11.x host records; no release version/tag/stage/publish decision.

## Decisions

### D1 - One deep failure-evidence module and canonical rule (recommended for approval)

New pure leaf `src/report/failure-evidence.ts`, importing only
`./status.js` and type-only `./types.js` (no render, summary, CI or email
import; no cycle). `ReportFailureEvent` and `ReportFailureEvidence` interfaces
live in `src/report/types.ts` beside the other report view-model types; the
module exports the functions and the two diagnostic-lead constants moved from
`src/render/scenarios.ts`.

Proposed interface (names may be tuned during implementation without changing
the rule; final names must be pinned in tests):

- `ReportFailureEvent`: `{ kind: 'step' | 'hook'; order: number; status:
  ReportStatus; label: string; message?: string; id?: string }`.
- `ReportFailureEvidence`:
  - `{ kind: 'failed'; event: ReportFailureEvent }`
  - `{ kind: 'diagnostic'; status: 'undefined' | 'ambiguous'; event:
    ReportFailureEvent }`
  - `{ kind: 'status' }`
- `UNDEFINED_LEAD`, `AMBIGUOUS_LEAD` (moved from `render/scenarios.ts`, same
  strings; `scenarios.ts` imports them from the leaf for search text and step
  diagnostics; incident maps `evidence.status` to the existing localized
  `report.diagnostic.undefined`/`report.diagnostic.ambiguousSummary` keys, so
  incident output bytes are unchanged).
- `hookEvidenceLabel({ type, name? })`: `name ? `${type}: ${name}` : type`;
  `src/render/format.ts` `hookLabel(hook, bareName)` delegates to it (`bareName
  && name` returns `name` first, else the shared label).
- `stepEvidenceLabel({ keyword, text })`: `${keyword.trim()} ${text}`.trim().
- `scenarioFailureEvidence(scenario: { steps: readonly ReportStep[]; hooks:
  readonly ReportHook[] }): ReportFailureEvidence` for model/report surfaces.
- `summaryFailureEvidence(scenario: { steps: readonly SummaryFailureStep[] }):
  ReportFailureEvidence` and `selectFailureMessage(scenario)` for CI/email,
  using a structural input type `SummaryFailureStep = { keyword?: string;
  text?: string; name?: string; status: ReportStatus; message?: string }` so
  the leaf never imports `summary.ts`. Hook entries are recognized exactly as
  the summary projection already writes them (`keyword === 'Hook'`); their
  `order` is the array index (the summary array is already test-step ordered);
  labels built in this adapter are internal only and never emitted by CI or
  email (they use only the message). Model labels are the rendered labels.
- `selectFailureMessage(scenario)` returns the selected failed or diagnostic
  event's `message` when it is a non-empty string, else `undefined`. It is
  removed from `src/summary.ts` and imported directly by `src/ci.ts` and
  `src/email.ts`; `ERROR_STATUSES` and the summary projection stay in
  `summary.ts` unchanged.

**Canonical rule (normative; recommended):**

1. Merge the scenario's final-attempt `steps` and `hooks` into one event list
   sorted by ascending `order`. Equal `order` resolves **step before hook**,
   then source array order (matches the previous incident stable-sort answer).
   A failed After hook therefore follows earlier steps; a Before hook precedes
   later steps.
2. **Failed evidence:** the first event in that order whose status is `failed`,
   whether step or hook. A failed event wins even when an `undefined` or
   `ambiguous` step appears earlier (failed is the worst status, matching
   Cucumber severity and `scenarioStatus`). Its `label` is the step label or
   hook label above.
3. **Diagnostic evidence:** only when no event failed, the first **step** event
   (hooks never diagnostic) whose status is `undefined` or `ambiguous`; its
   diagnostic lead is that status (`UNDEFINED_LEAD`/`AMBIGUOUS_LEAD` for
   search/step markup; localized incident lead by status).
4. **Status evidence:** otherwise no event; surfaces keep their existing
   status fallbacks (incident shows the localized status; CI falls back to
   `Scenario failed` for failed/undefined/ambiguous annotations; email omits
   the snippet; triage emits no reason; copy omits the step/hook line when no
   event is marked).
5. **Message selection:** the selected event's own non-empty `message` only.
   No fallback to a later failed event, a skipped/passed/pending event, or a
   non-selected event. This is a deliberate behavior change from the old
   `selectFailureMessage` fallback (see D2).
6. The rule reads event status/message/label and ignores `scenario.status` /
   `executed`; consumers decide whether to render evidence (triage only for
   failed non-lead scenarios; copy/triage render only for failed rows; CI uses
   it for error-status annotations and Markdown failed rows; email only for
   listed failed rows). Calls are deterministic and stateless.

Alternative rules considered and rejected:

- **Step-first precedence (current triage/copy):** would make the incident
  panel name the failed step when an earlier Before hook failed, hiding the
  root cause and contradicting the chronological detail order and existing
  incident-density contract ("When a failed before/after hook is the incident
  cause, the summary names the hook label"). Rejected.
- **Move label and message independently (label from earliest failed event,
  message from the earliest failed event that has one):** gives a hook label
  with a later step's error in CI/email/copy, mixing two events in one
  "evidence". Rejected; if the selected event has no message, absence is
  honest and the full detail still shows all errors.
- **Keep the old non-passed fallback for summary projections:** can select a
  pending message for a failed scenario and disagrees with report surfaces.
  Rejected.

### D2 - Surface adoption and exact visible changes

- **`src/render/incident.ts`:** delete local `incidentCause` and its merged
  scan; call `scenarioFailureEvidence(scenario)`. Failed → existing
  `First failure` label markup with `event.label`; diagnostic → existing
  label + localized lead key chosen from `evidence.status`; status → existing
  status label. Remove now-unused `hookLabel`/`UNDEFINED_LEAD`/`AMBIGUOUS_LEAD`
  imports. Visible answer/markup content is unchanged for every existing
  fixture (incident already followed this rule).
- **`src/render/triage.ts`:** remove `hookLabel` import; for `reasonFailed`
  call `scenarioFailureEvidence(reasonFailed)`. When `kind === 'failed'` and
  `event.message` is non-empty, render the existing
  `${event.label} — ${firstLine(event.message).slice(0, 120)}${ellipsis}`
  escaped excerpt; otherwise render no `triageReason`. No other triage change.
  Visible diffs: hook-before-step non-lead feature now names the hook and its
  message first line (was the step); a failed lead with no message now omits
  the excerpt instead of borrowing a later hook/step message. Escaping,
  lead-feature omission, 120-unit cap behavior and the `triage.firstFailure`
  catalog key stay.
- **`src/render/scenarios.ts` + `src/render/steps.ts` + `src/render/dom-contract.ts`:**
  add `FAILURE_EVENT_ATTRIBUTE = 'data-failure-event'` to `dom-contract.ts`
  (shared server/client name; foundation module). In `renderScenarioDetail`,
  when `!staticMode && scenario.status === 'failed'`, compute
  `scenarioFailureEvidence(scenario)`; if `kind === 'failed'`, mark the inline
  item whose `id` equals `event.id` by passing a new optional `failureEvent`
  flag (last parameter, default `false`) to `renderStep`/`renderHook`, which
  append ` data-failure-event` to the existing `<li class="step"...>` or
  `<li class="hook"...>`. No white-label/text/error duplication attribute, no
  new wrapper; marker is emitted only in copy-enabled non-static failed
  details (incident detail + failed scenario row details that render one; the
  incident row is a link and renders no detail, so each rendered failed detail
  has exactly one marker). Static, passed, unexecuted and non-copy details and
  passed-hook groups carry no marker. `scenarios.ts` imports the moved lead
  constants from `../report/failure-evidence.js`.
- **`src/render/format.ts`:** `hookLabel` delegates to `hookEvidenceLabel`
  (same output including bare names; `dist/render/format.d.ts` likely
  unchanged but measure).
- **`src/render/report-client.ts`:** `failureText` keeps the existing root
  resolution (`[data-copy-scope]` vs scenario row), facts/feature/example/URI
  lines, labels and clipboard feedback, but replaces the two selectors
  (`.step[data-status="failed"]` / `.hook[data-status="failed"]`) with one
  marked-event lookup `[data-failure-event]` inside the root. It detects a hook
  from the marked element's existing `hook` class, reads `.error` and
  `.hookLabel`/`.kw`+`.stepText` exactly as before, and omits the step/hook
  line and error when no marked event exists (feature/scenario/example/URI
  lines remain). No other client behavior changes (incident collapse, filters,
  logs, lightbox, copy feedback, timers, URL/hash).
- **`src/summary.ts` / `src/ci.ts` / `src/email.ts`:** remove
  `selectFailureMessage` from `summary.ts` (summary projection and JSON bytes
  unchanged; `ERROR_STATUSES` stays); `ci.ts` and `email.ts` import
  `selectFailureMessage` from `./report/failure-evidence.js`, keeping
  `failureMessage`'s `'Scenario failed'` fallback and every sanitization/cap/
  redaction step unchanged. All four CI formats and the Markdown failed fence
  use `failureMessage`; email passes the message to `failureSnippet` unchanged.
  Visible diffs only where old selection differed: a failed event with no
  message no longer borrows a later event's message (CI uses
  `Scenario failed`; email omits the snippet); failed events outrank an
  earlier undefined/ambiguous step's message; pending/non-error fallback is
  gone. For single-failed-event fixtures with a message (the common pinned
  case) CI/email bytes stay identical. Default email (no `--email-errors`)
  bytes stay identical.
- **`src/report/types.ts`:** add the two evidence interfaces and keep all 14
  existing view-model interfaces unchanged (internal declaration change only;
  `src/index.ts` does not export them).

### D3 - Server-rendered copy evidence, client budget and report bytes

- Selection happens once on the server: the canonical failed event `<li>` is
  marked only where the copy-failure control exists. The client reads that
  marker; it stops re-selecting by status. No new attribute carrying the label
  or error text is added (the error text is never duplicated; the label stays
  in the existing markup).
- Budget guardrail: `CLIENT_SCRIPT` is 17,487 B (SHA-256 `fb906f8018980d7b439f09f474db05369c6009f1bc810c506090817a75950ed0`)
  against the strict `< 17,500 B` cap enforced by `scripts/build-search.mjs:19`
  (`MAX_BYTES = 17_500`) and `test/render/client-bundle.test.ts`; only 13 B
  headroom (12 B strict margin). The one-selector replacement is expected to
  shrink or hold the bundle; implementation measures `npm run assets`, records
  exact size/SHA and updates `test/helpers/asset-pins.ts` `CLIENT_SCRIPT_SHA256`.
  Any measured size `>= 17,500 B` is a hard stop for an explicit measured-need
  ceiling decision (with fresh public-safe market comparison and docs); no cap
  is raised silently in this change. If the client unexpectedly grows within
  the cap, compact only the `failureText` selection path, never other client
  behavior. `BASELINE_SCRIPT` stays unchanged (no baseline-script edit; budget
  6,000 B, current ARCHITECTURE note 3,353 B), `REPORT_CSS` stays 46,394 B /
  SHA-256 `6b31180c13d49a138044659802901b3346b8a5fc6db89e441c18873a50fcea35`
  (no CSS edit; assert unchanged). No new script file, catalog key (21
  `client.*` keys stay), locale or dependency.
- Report byte consequences (must be stated in evidence):
  - Every non-static report embeds `CLIENT_SCRIPT`, its runtime-computed CSP
    `sha256-…` hash and the fixed-point report-size footer digits, so every
    non-static report byte changes, including all-passed fixtures
    (`legacy/happy.json`) that gain no marker. Non-static failed details also
    gain ` data-failure-event` (19 ASCII bytes) once per copy-enabled failed
    detail.
  - Static reports embed no client script and no marker (staticMode omits
    marker; marker guard is `!staticMode`), so static report bytes stay
    identical except where an existing pinned static report's triage excerpt
    text changes under the canonical rule. The current static characterization
    fixtures (`screenshot.ndjson`, `attachments-presentation.ndjson`) have no
    non-lead hook-before-step excerpt case, so their pins are expected
    unchanged; verify from measurement and keep or re-pin only with a recorded
    measured diff.
  - Print/PDF use the report HTML; no PDF code change. Static PDF stays
    unchanged if static HTML is unchanged.
  - Summary JSON bytes, default email bytes, history, manifest, capabilities,
    help, version, catalogs, report CSS and baseline script stay unchanged.
  - CI outputs and `--email-errors` snippets change only for scenarios whose
    canonical message differs; `--index` embeds the Markdown CI body and
    inherits that same difference; manifest failures list carries no message
    and stays unchanged.
  - Public declarations `dist/index.d.ts` (SHA-256
    `1a222efaa19b32559f98f3431dd4faccaaca251e91d3578c057034e7066c6d0d`) and
    compat declarations stay byte-identical; internal declarations change:
    new `dist/report/failure-evidence.d.ts`, changed `dist/summary.d.ts`
    (export removed), `dist/report/types.d.ts`, `dist/render/steps.d.ts`,
    `dist/render/scenarios.d.ts`, `dist/render/dom-contract.d.ts` (possible
    unchanged `format.d.ts`; measure).

### D4 - Measured re-pin, parity and unchanged-surface plan

Record the measured pre-change baseline first in
`openspec/changes/failure-evidence/baseline-evidence.md` at `7c7eb99`:
`CLIENT_SCRIPT` size/SHA; `BASELINE_SCRIPT` size/SHA; `REPORT_CSS` size/SHA;
`dist/cli.js` 517,728 B (ceiling 528,082 B), `dist/index.js` 441,660 B
(ceiling 450,493 B), compat 18,761 B/300 B (ceilings 19,136 B/306 B);
`test/fixtures/build/parity.json` baseline label, report SHA-256
`eba3e40494b60c50c1ff557daa2191e91156ba9d7ebe24810582d946563b79a3`
(`legacy/happy.json`, title `Characterization`), declaration count 85,
dist entries 92, tarball entries 108, manifest SHA-256
`49016604ba7fdfa438a013b93113b16d9ad58c910f2b1b36fcfa94382e6fe684`;
current characterization hashes/golden sizes (minimal.html 75,075 B,
attachments-presentation.html 79,385 B); single-failure summary/CI/email
control hashes used to prove unchanged surfaces stay identical; and the
pre-change hook-before-step reproduction (incident Before vs triage step vs
copy step vs CI/email hook message) captured with a temporary probe outside
the tracked tree.

Re-pin only measured values, in one intentional commit after implementation:

- **Asset/client pins:** `test/helpers/asset-pins.ts`
  `CLIENT_SCRIPT_SHA256` → measured new hash (pre-change `fb906f80…` is the
  inspection hint); `REPORT_CSS_SHA256` unchanged. `test/render/render-chunks.test.ts`
  computes CSP hashes at runtime and needs no literal change;
  `test/render/csp-inline-script-s21.test.ts` computes from `CLIENT_SCRIPT`,
  verify green. `test/render/dom-contract.test.ts` gets the new attribute
  constant assertion.
- **Characterization (`test/render/render-characterization.test.ts`):**
  re-pin measured hashes for the nine default fixture rows (`fixtures`,
  lines 15-61; all non-static include the client script), the default two-run
  Trends hash (lines 94-111), and the non-static option rows (`default`,
  `German locale`, `baseline`, `history and Trends`, `attachments`,
  `empty run`, `baseline + history`; lines 113-212). Keep the outline
  summary-minus-example pin (6,152 B / `88c7fb25…`, lines 78-92) unchanged and
  assert it. Keep the static option rows (`static`, `static + locale`,
  `static + attachments`) unchanged if the measured bytes are identical;
  record either outcome. All 9 default fixtures change with the embedded client
  script; non-static failed fixtures additionally carry the marker and any
  canonical triage text change.
- **Golden snapshots:** `test/fixtures/render-golden/minimal.html` and
  `attachments-presentation.html` updated from the real render
  (`npx vitest run -u test/render/render-golden.test.ts` per the test comment),
  record old→new bytes/SHA and diff nature (client script/CSP/footer; marker or
  canonical text only if present in the fixture).
- **Build parity (`test/fixtures/build/parity.json`):** after `npm run build`,
  run `npm run parity:update -- "--baseline=failure-evidence on 0.11.1 release on feature-layout-planner over message-format-leaf over 0.11.0 release on email-default-wrap over tagged-pdf over pdf-os-sandbox over pdf-size-warning over pdf-footer-text over pdf-paper custom paper on 0.10.0 release on 0.9.0 baseline 2b57000"`
  (via npm, never direct script on Windows); the label must keep the asserted
  `feature-layout-planner`, `message-format-leaf`, `0.9.0` and `2b57000`
  tokens. Inspect the diff: allowed measured fields are `baseline`, `report.sha256`
  (non-static happy report now embeds changed client script/CSP/footer),
  `dist/cli.js`/`dist/index.js` `preChangeBytes` and standard
  `floor(preChangeBytes * 1.02)` ceilings, compat bundle values only if
  measured changed (expected unchanged), `declarationCount` (expected 86),
  `distEntries` (expected 93), `tarballEntries` (expected 109), declaration
  entries/hashes including the new `dist/report/failure-evidence.d.ts`,
  `declarationManifest.sha256`, and lists/tarball entries for the new `.d.ts`.
  `publicDeclarationHashes` must stay equal; any other field moving (source
  maps, shebang, compat/public declaration hashes, unrelated entries) stops.
- **Parity test constants:** `test/tooling/build-parity.test.ts` (manifest
  SHA, report SHA, expected preChangeBytes, counts 93/109/86, `.d.ts` 85,
  lines 20-31, 184-231, 252-260, 295 and comments);
  `test/report/display-uri-hardening-s9.test.ts:1925-1944` (counts 86/93/109,
  manifest hash prefix, display-path declaration hash prefix unchanged
  `24047463`, report SHA prefix, cli/index ceilings measured, compat ceilings
  19,136/306 unchanged); `test/pdf/pdf-size-warning-api.test.ts:193-199`
  (manifest SHA; `dist/pdf.d.ts` hash unchanged);
  `test/tooling/report-surfaces.test.ts` and `test/tooling/package-pdf.test.ts`
  stay green with `dist/index.d.ts` unchanged; check any other occurrence of
  the old manifest hash/counts and update measured values only.
- **Unchanged-surface assertions (verify, do not re-pin):** summary JSON bytes
  and the outline summary pin; default email bytes/SHA pins in
  `test/email/email-limit-s15.test.ts`, `email-errors-s16.test.ts` default
  cases, `email-metadata.test.ts`, `redact-paths-email.test.ts`,
  `test/cli/email-*` (default email unchanged); `--capabilities`, `--help`,
  `--version`, catalogs (`client.*` 21, total 232 keys), `REPORT_CSS`,
  `BASELINE_SCRIPT`, history, manifest, `--index` for unchanged summaries,
  PDF code/pins for unchanged inputs; public declaration hashes; compat
  ceilings.
- **Behavior test updates:** existing tests whose expectation encoded old
  selection (e.g. a test asserting a later event's message when the lead has
  none — TDD-Red identifies the exact list) are updated only to the approved
  canonical rule with the diff recorded; never skipped, weakened or deleted.
  Existing incident/incident-density/triage leading tests, `render-hooks`
  `'uses a failed hook for triage when no step failed'`, clipboard e2e
  single-step/hook-only/no-message/outline cases and default CI/email tests
  should stay green.

### D5 - Verification and test plan (ISTQB-inspired edges)

- **New module tests (`test/report/failure-evidence.test.ts`, TDD-Red):**
  - Equivalence classes/decision table over event triples
    (Before hook/step/After hook) × message presence: Before-failed + step
    failed → Before event; step failed first → step; After failed only → hook;
    all failed → Before; hook-only (legacy `hook-only-failure.json`) → hook;
    message-less lead + later message → lead label with `message: undefined`
    (no fallback); failed step message + skipped/pending message → failed step
    only; passed events ignored.
  - Diagnostic/status: undefined/ambiguous step without failed → earliest step
    diagnostic with the right lead; ambiguous before undefined → earliest;
    failed After hook with an earlier undefined step → failed hook wins;
    hooks never diagnostic; pending-only/skipped-only/unexecuted/status-only →
    `kind: 'status'`; `UNDEFINED_LEAD`/`AMBIGUOUS_LEAD` values unchanged.
  - Boundaries/ties: equal `order` step/hook → step first; equal order within
    same kind keeps array order; 0 steps + hook-only; 1 vs many failed; order
    values not array-index sorted when arrays are supplied shuffled; repeated
    calls identical.
  - Model integration: build model from `hooks.ndjson` mutated so the Before
    hook and the step both fail (Before chosen, hook message), from
    `hook-only-failure.json`, `email-errors-s16.json`, a synthetic legacy
    before+step failure, outline/rule fixtures (`rules-outline-background.ndjson`
    rows), retry final-attempt fixture (`retry-evidence.ndjson` / earlier-pass
    final-fail vs earlier-fail final-pass), and skipped statuses; assert model
    event ids/orders are unique per scenario and evidence matches facts.
  - Summary projection parity: for the model-summary cross-check fixtures and
    synthetic step arrays, `summaryFailureEvidence` / `selectFailureMessage`
    agree with `scenarioFailureEvidence` on failed event order/message for
    scenarios that project cleanly; hook entry detection via `keyword:
    'Hook'`; diagnostic message; no fallback.
- **Render unit tests (`test/render/failure-evidence-report.test.ts`):**
  - Hook-before-step incident summary still names `Before` (existing answer),
    triage excerpt for a non-incident feature names the hook label and hook
    first line (was step), step-before-hook unchanged, after-hook-only
    unchanged, message-less lead omits the excerpt, 120-char cap + escaping
    unchanged, incident lead omission unchanged.
  - Shared detail: copy-enabled non-static failed detail has exactly one
    `data-failure-event` on the selected `<li>` (hook or step), incident detail
    scope and non-incident row detail both; no marker on static reports, passed
    rows, non-copy details or passed-hook group; `renderIncident` static
    markup unchanged; outline/rule rows mark their own event; `dom-contract`
    constant equals `data-failure-event`; no label/error attribute duplication.
  - Deterministic repeated render equality for a hook-before-step fixture;
    escaping hostile hook name/step text in excerpt and marker stays escaped.
- **Browser e2e (`test/e2e/failure-evidence.spec.ts`):** generate a legacy JSON
  with a failed Before hook + failed step and a second feature's failed
  scenario (non-incident), plus hook-only/no-message cases; assert copy from
  `#incident` and from a row copies the canonical hook/step line and full
  error, existing feedback/live region/focus/timer, no step-first copy;
  static and no-JS reports render no copy control or marker; works on Chromium,
  Firefox and WebKit; keep existing clipboard/incident/hooks specs green.
- **CI/email tests:** `test/ci/failure-evidence-ci.test.ts` (all four formats:
  GitHub, Azure, generic, Markdown failed fence; hook-before-step message is
  the hook's; message-less lead with later failed message yields
  `Scenario failed`; failed event outranks earlier undefined/ambiguous message;
  skipped/pending messages never; single-event outputs stay byte-equal to
  existing expectations; caps/sanitization/redaction unchanged) and
  `test/email/failure-evidence-email.test.ts` (`--email-errors` hook message,
  message-less lead omits snippet, skipped/pending never, default email bytes
  unchanged, redaction/cap/escape unchanged).
- **Docs guard (`test/docs/failure-evidence-docs.test.ts`):** B-106 resolved
  row/evidence link, GLOSSARY `Failure evidence`/incident/triage/copy wording,
  CI/EMAIL canonical wording, ARCHITECTURE/DESIGN module + measured client
  numbers, DROP-IN dated section presence, changelog `[Unreleased]` mention;
  preserve existing docs-test guard phrases.
- **Security/offline:** escaping of labels/messages/attributes, no new script/
  network/external asset, CSP hashes recomputed at runtime from the new script,
  static `script-src 'none'`, no new catalog key. SEC review.
- **Browser/gate commands:** `npm run hygiene`, `npm run check` (i18n check,
  assets, typecheck, lint, knip, format, build, coverage), `npm run test:e2e`
  (Chromium/Firefox/WebKit at 320/390/768/1024/1440 px plus 320 px 200 % text),
  `npm run package:check`; `openspec validate failure-evidence --strict
  --no-interactive` zero warnings and `openspec validate --specs` no new
  warnings.
- **DROP-IN + CMP:** report-shell, CI and email outputs change, so run the
  relevant host rows in `docs/DROP-IN-VALIDATION.md` (rows 1-5 with built
  `dist/cli.js`: report, CI and email on the pinned hosts plus a hook-before-
  step probe; no host may regress unexpectedly; record host/pin/result and
  append a dated section) and run the CMP parity comparison (official Cucumber
  HTML formatter first, then MCHR, Allure, Playwright).
- **Reviews:** SCR, CR, DAR, STR required; triggered UXR (visible failure
  label/excerpt/copy state; unchanged layout/wrapping assumptions verified),
  ILA (no new copy/keys; German fixture output), CMP, SEC. PCA not triggered by
  default: the rule is a linear pure scan over existing scenario events called
  where the old selectors already scanned; no hot-path, streaming, memory or
  large-report change; run PCA if the session counter reaches three or a
  reviewer requests it.

### D6 - Risks, rollback and migration

- **Rule disagreement/approval risk:** the canonical rule is user-visible and
  changes triage/copy/CI/email edge outputs; it is the explicit spec approval
  card item (recommended chronological rule). If declined or changed to
  step-first, stop before production code and revise spec/design/tests; do not
  silently implement an alternative.
- **Client budget risk (13 B headroom):** server-rendered marker + one-selector
  client rewrite expected to shrink/hold; measure before/after; hard stop at
  `>= 17,500 B`, no silent cap raise. If shrinking fails within cap, compact
  only `failureText`.
- **Pin breadth risk:** every non-static report byte changes because the client
  script is embedded; measure baseline first, re-pin in one intentional commit,
  keep static fixtures unchanged unless measured canonical triage diff, never
  pre-pin copied/unmeasured hashes. Inspect `parity.json` diff allowed-fields
  only and stop on any unexpected movement.
- **Two-projection drift risk:** model and summary build separately; the
  module's structural summary adapter uses the pinned `keyword: "Hook"`
  projection and cross-check tests over fixtures assert agreement; summary
  projection itself is untouched.
- **Declaration/public API risk:** new internal types/functions and removed
  internal `selectFailureMessage` export change internal declarations and the
  manifest (expected); `dist/index.d.ts` and compat declarations must stay
  byte-identical; verify `report-surfaces`/`package-pdf` and inspect parity.
- **Lost-message fallback risk:** when the earliest failed event has no
  message, later messages are deliberately no longer borrowed; CI falls back to
  `Scenario failed`, email omits snippet, triage omits excerpt, copy omits
  `Error:`; full detail still shows all errors. Approve explicitly via the
  spec card; docs state it.
- **B-103 trigger:** touching `src/render/triage.ts` fires the B-103 trigger
  for the 120-unit excerpt slice; this design keeps the existing slice behavior
  unless the approval explicitly folds the surrogate-safe `truncateCodePoints`
  fix and its boundary test in. Either way the decision is recorded in the
  backlog update; no silent discard.
- **Migration/rollback:** no data migration; outputs are files and sidecars
  have no schema change. Reverting source, client, tests, docs/backlog/
  changelog and re-running `npm run parity:update` for the pre-change baseline
  restores `0.11.1` output bytes; summary schema stays 2.

## Acceptance Criteria (measurable proof)

- **AC1 - One canonical module and no duplicate selection:** new pure
  `src/report/failure-evidence.ts` exists below render/summary/CI/email
  (imports only status/types); `src/render/incident.ts`, `triage.ts`,
  `scenarios.ts`, `report-client.ts`, `src/summary.ts`, `src/ci.ts` and
  `src/email.ts` contain no independent first-failure/step-first selector
  (`incidentCause`, local step-then-hook excerpt query, local
  `.step[data-status="failed"]` selection, old summary fallback removed);
  source-pin/unit tests prove the call sites. Proof: focused tests + grep
  assertions in `failure-evidence.test.ts`/`render-modules.test.ts`-style pins.
- **AC2 - Chronological failed-event rule and diagnostic lead:** decision-table
  tests prove hook-before-step → hook, step-before-hook → step,
  after-hook-only → hook, multiple failed → earliest, failed overrides earlier
  diagnostic, diagnostic only when no failed event (earliest undefined/ambiguous
  step, hooks excluded), equal order step-before-hook, deterministic repeated/
  shuffled input results. Proof: `test/report/failure-evidence.test.ts` green.
- **AC3 - Single message selection:** selected event's own non-empty message
  only; skipped/passed/pending/later messages never selected; message-less
  lead gives `undefined` / CI `Scenario failed` / no email snippet / no triage
  excerpt / no copy `Error:` line. Proof: module, CI and email focused tests
  plus triage/copy render tests.
- **AC4 - Surfaces agree on the hook-before-step fixture:** incident summary
  label, non-lead triage excerpt label, copied hook line, CI message and email
  snippet all name/use the same Before-hook evidence. Proof: a shared fixture
  test asserts all four string selections; browser e2e copies from `#incident`
  and a row on all three engines.
- **AC5 - Incident behavior preserved:** existing `render-incident`,
  `incident-density`, `incident-attachments-density`, `incident-collapse-s25`
  and incident e2e tests pass without changed assertions; incident summary
  content for existing fixtures is unchanged (only report pins driven by
  client script/marker move). Proof: full unit/e2e suites.
- **AC6 - Summary JSON unchanged:** `summarizeReport` fixture bytes and the
  outline summary-minus-example pin (6,152 B / `88c7fb25…`) are unchanged;
  schemaVersion stays 2; no new field/key order change; `blocks`/baseline/
  history/manifest unchanged; model-summary cross-check tests pass. Proof:
  characterization pin, dedicated byte comparison test, full summary tests.
- **AC7 - Copy marker and static scope:** each copy-enabled non-static failed
  detail has exactly one `data-failure-event` on the selected event `<li>` (and
  no marker on any other element); static reports, passed rows, non-copy
  details and passed-hook groups have zero markers; static characterization
  rows stay unchanged unless a recorded measured triage diff. Proof:
  render unit tests and characterization pins.
- **AC8 - Client budget and assets:** `CLIENT_SCRIPT.length < 17_500` measured
  (expected <= 17,487 B), `BASELINE_SCRIPT` and `REPORT_CSS` byte-identical to
  baseline, asset pins updated to measured client hash, `client-bundle` test
  green, no new catalog key (21 client / 232 total), no new script file. Proof:
  `npm run assets` output + `test/render/client-bundle.test.ts` +
  `test/i18n/i18n-catalog.test.ts` + asset pins.
- **AC9 - Parity/pins measured and gate green:** `parity:update` diff contains
  only allowed measured fields; report SHA new, bundles measured with +2 %
  ceilings, compat ceilings unchanged (or measured), counts 86/93/109 (verify),
  manifest hash updated at all pin sites, public declaration hashes unchanged;
  `npm run hygiene`, `npm run check`, `npm run test:e2e`, `npm run
  package:check` green; `openspec validate failure-evidence --strict
  --no-interactive` exits 0 with zero warnings; zero skipped new tests. Proof:
  `gate-evidence.md` with commands/results/measured values.
- **AC10 - Docs, drop-in and CMP:** B-106 resolved in `docs/BACKLOG.md` with
  evidence link (or explicit coordinator bookkeeping), B-103 decision
  recorded, glossary/CI/email/architecture/design/limitations/product/
  agent-interface docs updated, `[Unreleased]` changelog entry, dated
  `docs/DROP-IN-VALIDATION.md` section with host pins/results, CMP recorded,
  docs guard test green. Proof: docs test + `review-evidence.md`.

## Open Questions

1. **Spec approval / canonical rule (maintainer decision, required before
   production code):** approve the recommended chronological rule in D1
   (earliest failed event by execution order, steps before hooks on equal
   order, failed over earlier diagnostic, earliest undefined/ambiguous step
   otherwise, selected event's own non-empty message only with no later/
   skipped/pending fallback) and the resulting visible changes (incident
   unchanged; triage/copy/CI/email align; non-static reports re-pin because the
   client script/marker changes; static reports unchanged unless a triage
   excerpt changes; summary JSON/default email/CSS unchanged). If the user
   prefers step-first precedence or wants a later-message fallback when the lead
   has no message, revise this proposal before code.
2. **B-103 triage slice trigger (maintainer/coordinator decision):** touching
   `src/render/triage.ts` fires B-103's trigger for the 120-unit
   `.slice(0, 120)` at `triage.ts:65-67`. This design keeps behavior identical
   (ASCII bytes unchanged; astral boundary defect remains B-103) unless the
   approval folds `truncateCodePoints` plus a surrogate boundary test and spec
   wording "120 Unicode code points" into this change. Recommended: keep B-103
   separate for a single-purpose change; record the decision in `docs/BACKLOG.md`
   during tasks 4.3/5.4. Decide explicitly; do not leave the trigger silent.
3. **Tracking issue:** no remote issue exists for B-106; IR + remote issue are
   optional per `docs/agents/issue-tracker.md`/`review.md`. The coordinator may
   open one after IR or record the no-remote decision in evidence; not blocking
   after spec approval.
