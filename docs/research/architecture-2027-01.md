# Tolkira architecture audit, January 2027

Status: research note. It changes no source, test, package, README or changelog
file; the resulting OpenSpec proposals are archived under
`openspec/changes/archive/2027-01-02-message-format-leaf/` and
`openspec/changes/archive/2027-01-02-feature-layout-planner/`.

Scope: `src/`, `test/`, `scripts/`, `docs/` and the archived OpenSpec changes
on `main` at commit `37209ce` (0.11.0 release, 2027-01-02). Every B-057
candidate named in the 2026-11 research notes and backlog row was checked
against today's code, file sizes, pinned byte contracts and tests rather than
the older line numbers.

Measured current tree (size-ratchet convention, newline-terminated lines):
82 TypeScript files under `src/` with 20,482 lines, or 79 hand-written files
with 19,767 lines excluding the three generated modules (`client-bundle.ts`,
`styles.ts`, `catalogs.ts`).

## 1. What the 2026-11 review asked for, current state

The 0.7 architecture sequence, the 0.9/0.10 structure work and the 0.11.0 PDF
bundle changed the baseline substantially. The earlier candidates that remain
open must be judged against the current code:

| Earlier candidate / item | Current state at `37209ce` | Verdict |
| --- | --- | --- |
| CLI plan/execute (`architecture-2026-11` §3.1, session item 3 "output paths as a plan") | Delivered in `2026-11-26-0.7-cli-plan-execute`: `src/cli.ts` 115 lines; `src/cli/args.ts` 225, `options.ts` 339, `plan.ts` 344, `execute.ts` 618; `CliPlan.writes` and `stdout` own the write order/stdout policy; `src/cli/paths.ts` and `src/output.ts` call the shared `src/path-identity.ts`. The archived design explicitly lists a table-driven path-validation redesign as a non-goal. | Already done. The remaining collision checks are deliberately asymmetric and byte-pinned; no table rewrite now. |
| Report pipeline seam (`architecture-2026-11` §3.3) | Delivered in `2026-11-26-report-pipeline-seam`: `src/loaded-run.ts` 111 lines is the one sanitise/index/compare/summary producer; `src/render/html.ts` is a 21-line shell; `src/stream.ts` uses the same loader; caller options reject `comparison`/`inputFiles`/`inputBytes` with `never`; `RenderOptions` is 12 fields, not 14. | Done. Only the static positional flag threading and a few type/import details remain (see below); a context refactor is not justified now. |
| Status vocabulary (`architecture-2026-11` §3.5, session item 1) | Delivered in `2026-11-28-status-vocabulary`: `src/report/status.ts` 99 lines owns the tuple, set, guard, label keys, display order and severity; all consumers derive from it. | Done. |
| Report view split (`architecture-2026-11` §2.10, plan b2) | Delivered in `2026-11-28-report-view-split`: `src/render/report.ts` 216, `scenarios.ts` 713, `incident.ts` 155, `steps.ts` 148; the shell/views layer map is pinned by `test/render/render-modules.test.ts`. | Done, except the feature layout planner still in `scenarios.ts` (proposed). |
| Sidecar reader (`architecture-2026-11` §3.4, plan b3) | Delivered in `2026-11-28-sidecar-reader`: `src/sidecar.ts` 72 lines (`readCappedText`); `excerpt` is in `src/text.ts`; both readers take the shared leaf. | Done. |
| Path identity (`architecture-2026-11` §3.10, plan b4) | Delivered in `2026-11-29-path-identity`: `src/path-identity.ts` 170 lines (`samePath`, `isInside`, `isContained`, `realPathOf`, `pathKey`, `normalizeAttachmentRoots`); the four copies are gone. | Done. B-091 and B-092 stay separate backlog boundaries and are not folded here. |
| Codebase structure ratchet (`2026-12-28-codebase-structure-ratchet`) | `src/` domain folders and the 20-file root allowlist are enforced; Playwright adapter is five internal modules; B-079/B-081/B-082/B-084 resolved; `npm run lint:dead` has zero unused files/exports. | Done. New files must go into existing subfolders; root additions are prohibited. |

## 2. Remaining candidates, audited against current code

### 2.1 Feature layout planner — proposed

`src/render/scenarios.ts` is 713 lines, above the 600-line source soft budget.
`renderFeature` (`571-713`) mixes layout calculation (`590-687`: id index,
outline groups, example sort, `compareStatus` order, rule blocks, top-level
sort) with markup (`688-713`). The layout is only observable through rendered
strings. The module is the largest hand-written server render module apart
from the browser client and `i18n.ts`. This is the 2026-11 §3.7 candidate,
unchanged in substance. **Propose `feature-layout-planner`**: a pure
`src/render/feature-layout.ts` exporting `planFeature`, markup left in
`scenarios.ts`, expected ~595-598 lines after moving the two comment lines
588-589 verbatim into the planner and keeping the type import one 71-column
line (at or below 600).

### 2.2 One ICU message parser/formatter — smaller slice proposed, full merge skipped

Three grammar implementations exist today:

- server parser/formatter in `src/render/i18n.ts:12-19,32-55,107-279`;
- browser regex formatter in `src/render/client-i18n.ts:7-10,29-55`;
- catalog-check grammar scanner in `test/i18n/i18n-catalog.test.ts:92-208`.

The catalog check is not the runtime parser. Today's scanner accepts a stray
`}`, `{name,}`, `{name extra}`, `{name{foo}}` and `{name!}` while the runtime
parser rejects them; `docs/I18N.md` records the stray-`}` case, and other
grammar drift can enter the test scanner independently. The server and browser
formatters also differ deliberately on invalid
parameters: the server throws for a missing/non-finite plural count
(`test/i18n/i18n.test.ts:251-264`) while the browser coerces to `0`
(`test/render/client-i18n.test.ts:49-55`). `CLIENT_SCRIPT` is 17,487 bytes
against a strict 17,500-byte cap (13 B headroom) and is embedded in every
report, so importing a shared parser into the browser bundle would either
exceed the budget or change report bytes.

**Propose `message-format-leaf`**: extract the server parser/formatter into
`src/i18n/message-format.ts` (~235-245 lines), add `analyzeMessage`, make the
catalog check use the same parser (removing all of those accepted forms and
the duplicate scanner, with a test-only stray-`}` boundary regression), and
pin server/browser parity over every shipped `en` and `de` key with valid
numeric boundary values and non-plural string/empty/missing/edge probes
including `de-AT`. The browser formatter stays a
compact, pinned adapter. The full single-browser-runtime parser is deferred:
it needs a user-approved client-budget/report-byte decision and a decision on
the pinned invalid-parameter behavior, neither of which belongs to a
zero-behavior refactor.

### 2.3 Server/browser filter-decision seam — skipped now

The 2026-11-24 session note described server and browser deriving visibility
independently. Today `scenarioVisible`, `encodeScenario` and `decodeScenario`
already live in the shared `src/render/dom-contract.ts`; the browser
`report-client.ts` calls `scenarioVisible`, and the server does not filter
scenarios at render time (filtering is browser-only). What remains is the
small failed-only preset bookkeeping: server eligibility in
`src/render/report.ts:99-104`, active-state check and pruning in
`src/render/search.ts:9-30`, and preset fill/handling in
`src/render/report-client.ts:417-431,468-530`. `dom-contract.ts` imports the
`UNEXECUTED_HIDE` sentinel from `search.ts`, which also imports
`@cucumber/tag-expressions`.

The server bundles were checked: the tag parser text present in `dist/cli.js`
and `dist/index.js` is inside the embedded `CLIENT_SCRIPT` string constant,
not a second server-side parser copy (the tsdown bundle tree-shakes the unused
browser-only export). Moving the sentinel/preset helper would touch
`report-client.ts` and `search.ts`, change the minified client bundle, and
therefore change every report HTML byte; with 13 B of budget headroom it could
also fail the build guard. **Skip now.** Trigger: the next approved
client-script/byte re-pin change (fold it there), a preset bug, or an approved
client-budget change.

### 2.4 Output-path plan / `CliPlan.writes` write planning — skipped (already done)

`CliPlan.writes`, `CliPlan.stdout`, `src/cli/paths.ts`, `src/output.ts` and
`src/path-identity.ts` implement the plan/execute and identity split. The
session note's table-driven `validateOutputPaths` was explicitly recorded as a
non-goal in the archived CLI design because the collision rules are
intentionally asymmetric and message/order-pinned. There is no new output
slot or proven defect. **Skip as YAGNI.** Trigger: a new output flag/slot or a
concrete path-policy defect. `--email` collision errors are still reported by
the earlier `--history`/`--baseline` check in the preserved check order; that
is observable message behavior, not a bug to fix in a refactor.

### 2.5 RenderContext / static flag threading — skipped now

The stale parts of the session candidate are resolved: `RenderOptions` is 12
fields (not 14), `runRenderOptions` fills the three run facts, the direct/test
wrapper `renderHtml` builds the same `LoadedRun`, and envelopes are sanitised
once in `buildLoadedRun`. What remains is `staticMode` passed positionally
through 81 references across 10 render modules and long render-helper
signatures (`renderAttachment`, `renderStep`, `renderHook`, `renderScenario`
and the feature tree). Changing these signatures would touch 8 render-related
test files with only ergonomic gain and no observed defect. **Skip now.**
Trigger: the next report-shell feature that already edits these signatures or
a static-mode parameter bug. Small leftover: `scenarios.ts`, `incident.ts`
and `format.ts` import `displayUri` through `../summary.js` (which
re-exports it from `display-path.ts`); the `scenarios.ts` import is folded
into `feature-layout-planner` because that file is already touched, while the
other two stay untouched.

### 2.6 Attachment ledger / deep run-facts — skipped (no drift)

`src/attachment.ts` already owns `attachmentMetadata`, `attachmentBytes`,
caps and media policy; `renderedCaseAttachments` in
`src/report/index-run.ts` is the single rendered-attachment selector for both
projections. `test/report/model-summary-cross-check.test.ts` covers 31
fixtures plus synthetic attachment-ownership edges (absent step, step without
result, missing run hook, run-level attachment, rendered screenshot parity).
No drift was found. The earlier "deep run-facts only if drift" condition does
not fire. **Skip.** Trigger: a cross-check failure or a new attachment
counting/selection policy; model and summary keep their distinct presentation
policies.

### 2.7 Input registry / speculative parsing — skipped (YAGNI)

`src/input/detect.ts` returns nine decision kinds and `src/input/load.ts`
dispatches them. Valid inputs do not parse twice today: legacy and Playwright
sniffs return the parsed payload, Messages parses the first line only during
sniff and then parses once, JUnit is detected by content and then parsed once.
The validation-only kinds exist for explicit malformed/empty files and the
duplicate-content validation branch, which is deliberate. The registry was
marked speculative in the session review itself. **Skip as YAGNI.** Trigger: a
fifth input adapter or a concrete validation-only branch defect.

### 2.8 Dead fields/helpers and package surface — skipped standalone

`npm run lint:dead` reports zero unused files, exports or dependencies; the
copied `excerpt`/`readBounded` helpers are already resolved by the sidecar
leaf. Remaining dead reads inside `ReportModel`:

- `ReportModel.finishedAt`: computed in `src/report/model.ts:244,281-284,766`
  and asserted by `test/report/model.test.ts:1223,1232`, but no renderer
  reads it.
- `ReportFeature.id` and `ReportFeature.attachments`: produced in
  `src/report/model.ts:646,658-661`, pinned by
  `test/input/featureless-messages-s8.test.ts:169,171` and
  `test/report/model.test.ts:405`, but no renderer reads them (`featureId`
  generates the DOM anchor from the index).
- `phase` is still exported from `src/version.ts:2` and `src/index.ts:13` and
  pinned by `test/render/smoke.test.ts:5-6` and package-surface tests.
  Removing it is a public API/behavior decision, not a refactor.
- `testRunFinished.success` is validated as a required boolean in
  `src/input/messages.ts:185-190`; it is protocol validation, not a dead
  field, even though the model/summary do not project it.

No 0.11.1 slice touches `src/report/model.ts`, `src/report/types.ts` or the
public API, so these are **not** removed standalone (the user rule is dead
fields/helpers only when folded into a touching slice). Trigger: the next
model/type seam change (fold `finishedAt`, `ReportFeature.id`,
`ReportFeature.attachments` with their test pins), and an explicit
public-API/semver decision for `phase`.

## 3. Proposed 0.11.1 order

Ordered by value and risk; each is its own OpenSpec change with `skip_specs`
and never mixed with a feature or markup change:

1. **`message-format-leaf`** — smallest, fixes a documented catalog/runtime
   validation drift, touches no client or report bytes, adds one declaration.
2. **`feature-layout-planner`** — medium-value seam: pure testable layout,
   `scenarios.ts` back under the 600-line soft budget, touches the
   byte-pinned report renderer (full e2e), adds one declaration.

Expected byte impact: both changes leave every report, summary, CI, email,
history, manifest, PDF, help, capabilities, version, client-script, CSS and
catalog byte unchanged. Package contents grow by one internal declaration per
slice: `message-format-leaf` moves the current baseline 90/106/83/87 →
91/107/84/88 (declarations 82 → 83 `.d.ts`); `feature-layout-planner` rebases
on that landed base, expected 91/107/84/88 → 92/108/85/89 (`.d.ts` 83 → 84,
non-map 88 → 89), always re-measured at the implementation base. The
build-parity fixture/manifest hash is re-recorded as part of change approval
through `npm run parity:update` only, preserving the `0.9.0`/`2b57000`
lineage tokens. If all measured JS bundles are byte-identical, existing
baselines/ceilings keep their numbers and only counts/hashes pins change; if
any bundle shifts, it is re-baselined only through the approved path,
diagnosed and recorded (old→new delta, ±500 B diagnostic, above 2 % stop),
with `expectedPreChangeBytes`, ceiling pins and the line-neutral
`display-uri-hardening-s9` counts updated consistently.

## 4. Boundaries kept

- B-073 verification items (CodeQL, Scorecard, dependency review, mutation,
  property tests, skills) stay separate; no verification work is folded into
  these refactors.
- B-091 (planner fast path), B-092 (case-sensitive Windows/macOS volume),
  B-020 (print button), B-023 (`.eml`), B-024 (email logo) and B-100 (tagged
  PDF quirks) stay untouched backlog rows.
- No `README.md`, `docs/CHANGELOG.md`, `package.json`, version, changelog,
  tag, stage or publish is touched by this audit or its proposals.
