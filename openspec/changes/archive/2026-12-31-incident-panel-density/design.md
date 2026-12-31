# Design: Incident panel density

## Context

Baseline is the tree measured at implementation start (after earlier 0.10.0
changes land; expected unchanged report assets because earlier changes do not
touch report assets; verify). `main` at `0883aae` (v0.9.2; next release 0.10.0)
is historical context. Sequence: this change (#43) runs before
`report-filter-print-polish` (#42, last) in the agreed 0.10.0 order:
`ci-browser-matrix` (#46) -> `container-install-smoke` (#45) ->
`seam-template-doc-wording` (docs-only, independent, any time) ->
`email-metadata` -> `opt-in-path-redaction` -> `strip-ansi-cr-fast-path` ->
`incident-panel-density` (#43, this change) -> `report-filter-print-polish`
(#42, last). Never run parity/report-pin-changing changes concurrently. Issue
#43 and the 2026-12-22 UI audit record three deferred findings in
`docs/BACKLOG.md` ("Incident panel UX follow-ups"):

- a single failed scenario appears three times on load (incident panel,
  triage index, scenario row);
- `#incident` repeats the error preview and the reused detail's
  feature/attempt/start metadata, costing roughly 70 px of the first viewport;
- `renderIncident` passes `openAttachments=true`, so text/JSON/log
  attachments open above the fold.

S24 (filter-following), S25 (collapsible panel), S26/0.9.1 fixes and baseline
filtering remain behavioral invariants; only their static-byte-identity
clauses are superseded by this change's explicit re-pins.

Relevant ADRs: ADR 0001 (Tolkira owns the server-rendered shell and adapters,
one renderer), ADR 0002 (single package, ESM, Node 22+), ADR 0004 (normalize
to Messages; legacy JSON and Messages share one model), ADR 0005
(server-rendered HTML; browser script is progressive enhancement only) and
ADR 0006 (inline attachments, offline/CSP boundary). ADR 0003 (name) and ADR
0007 (optional PDF engine) do not change. No custom Gherkin renderer and no
fork of legacy reporter templates are introduced.

Data flow is unchanged:

`inputs -> adapters (Messages/legacy/JUnit/Playwright) -> Messages ->
ReportModel -> server-rendered HTML chunks (+ existing inline scripts) -> one
self-contained file`

The change touches only the server-rendered Report view (incident, triage,
scenario detail reuse, attachment/log markup, shared CSS) and one equal-length
client selector literal for log copy. Counts, summary JSON, CI, email,
history, manifest, capabilities, help, version and static/no-network
guarantees are unchanged.

## Product rules (decisions for spec approval)

### D1. Surface roles: one failure surface per job

| Surface | Job | Visible content |
| --- | --- | --- |
| Incident panel `#incident` | Primary failure lead: context, evidence, actions | Heading/badge/toggle, feature, scenario/example, status/meta, compact first-failure lead, remaining/no-evidence lines, reused detail with full error once, steps/hooks, attachments and copy actions |
| Needs-attention triage | Compact unfiltered feature index | One row per feature needing attention: feature status/name link, attention counts, up to three scenario links (first incident points at `#incident`), cap/rest disclosure; **no failure-reason excerpt for the feature whose failed scenario is the incident lead**; other feature rows keep the escaped 120-character first-failure excerpt |
| Scenario row | Filterable identity, anchor and compact summary | Incident row stays `<div class="scenario">` with status, name, tags, thumbnail, duration, attachment count and `Shown above` link to `#incident`; no detail, no error, no `tabindex`. Other non-passed rows keep open-by-default detail; passed rows collapse; static opens all |

Why not omit triage or the incident row when there is exactly one incident:
triage is the only unfiltered index of all attention rows including skipped,
pending and unexecuted context, and its first-incident link is pinned S24
behavior; the incident row is the filterable anchor S24 locates via
`a[href="#incident"]` and the S25 deep-link target. Keeping both as pure
index/anchor removes the duplicate failure detail without special-casing
single vs multiple incidents. The failure message appears once in the
expanded incident detail; triage lists only feature/scenario links and counts;
the scenario row is one compact line plus its link.

### D2. Incident panel content appears once

**Summary keeps** (above the fold and when S25-collapsed):

- heading (`report.incidentHeading`), badge (`report.incidentRunFailed` or
  `triage.needsAttention`), server-hidden S25 toggle in interactive mode;
- feature name (`.incidentFeature`), scenario label (`.incidentScenario`,
  including outline example label and `unnamedScenario` fallback);
- `.incidentMeta`: status pill, step count, duration, own tags, source
  basename/URI display (`.incidentSource`), attempt or final-attempt label,
  start date when present, **rule label when present** (moved from detail
  meta; existing `report.ruleMeta` key) and baseline change badge;
- `.incidentCause`: localized `First failure` label plus failing step or hook
  label for failed causes; diagnostic lead for undefined/ambiguous; status
  label for status-only incidents. The **failed step/hook error preview line
  is removed** from the summary;
- remaining-incident plural line (`report.incidentMore`) when more than one
  incident exists, and no-evidence line (`report.incidentNoEvidence`) when
  there are no attachments.

**Reused incident detail keeps:** scenario description (non-grouped),
`Steps` label and copy-failure button, chronological steps/hooks with full
`<pre class="error">` message/stack once per failed step/hook, diagnostics and
snippets/definitions, doc strings, data tables, passed-hooks group, earlier
attempts, skipped-attachment notice, extra attachments and step/hook
attachments.

**Reused incident detail omits:** the repeated `.detailMeta` block (feature,
attempt or final-attempt, started, grouped-scenario name/example metadata).
Scenario rows elsewhere keep `.detailMeta` and grouped metadata unchanged.
Rule metadata moves to the summary so no context is lost.

Why not remove the full error from detail: the detail error is the single
evidence copy used by the visible report, the copy-failure clipboard reader
(`.error` inside `[data-copy-scope]`), print/PDF and static. Removing it would
break "preserve failure evidence and clipboard text". Removing the summary
preview plus the repeated detail meta keeps the full error once and preserves
the summary cause label, diagnostic lead and status label. The CSS
`.incidentCause` grid is compacted to one wrapping line for the failed cause
(label + step/hook label), reducing the measured ~70 px first-viewport cost
without dropping content. `.incidentErrorLead` stays for diagnostic leads, so
existing status-token contrast rules remain valid.

Copy facts (`data-copy-feature`, `data-copy-scenario`, `data-copy-uri`,
`data-copy-example`, `data-copy-examples-name`) on `[data-copy-scope]` stay
unchanged; the client still resolves the copy scope only for failure text.
Lightbox, row/triage links, hash focus/scroll, `#incident` `tabindex="-1"`,
basename/URI display, escaping and German/English labels are unchanged. No new
catalog key is introduced.

### D3. Non-screenshot incident attachments default collapsed; log copy stays reachable

| Form | Non-screenshot text/JSON/URI-list/log attachments in `#incident` | Images/video/audio | Copy-log control |
| --- | --- | --- | --- |
| Default scripted report (interactive) | Closed native `<details class="attachmentText">`, no `open` | Inline, screenshot keeps `.shotButton` lightbox | Visible sibling button beside the closed log disclosure in a `.logBox` wrapper |
| Default report without JavaScript | Same server markup; native `<details>` opens without script; copy controls stay hidden/inert | Inline | Hidden (requires client) |
| `--static` | All `<details>` open (`class="attachmentText" open`), no script/toggle/copy controls | Inline, no lightbox button/dialog | Omitted (`data-copy-log` absent) |
| Print/PDF | Print lifecycle opens every closed `<details>`, restores after `afterprint`; print CSS hides toggle/copy controls | Video/audio hidden in print; images inline | Hidden by print CSS |

The default report markup is the same HTML with or without JavaScript, so a
no-JS default report uses native closed disclosures; the static report is the
all-expanded script-free form. This is documented in `DESIGN.md`,
`docs/LIMITATIONS.md` and the modified S24/S25 requirements.

**Log copy solution:** `renderAttachment` for `textFormat === 'log'` in
scripted mode renders:

```html
<div class="logBox">
  <details class="attachmentText" [open]>
    <summary>name (media)</summary>
    <pre class="ansiLog">...</pre>
  </details>
  <div class="logTools"><button class="copyLog" type="button" data-copy-log ... hidden>Copy log</button></div>
</div>
```

The button stays outside the `<details>` body, so it is visible and keyboard
reachable while the log is collapsed. The shared client log-copy reader changes
`target.closest('details')` to `target.closest('.logBox')`; `querySelector('pre')`
still reads the full log from the closed disclosure and the clipboard text is
unchanged. In `staticMode` the wrapper and button are omitted and only the
open `<details class="attachmentText" open>` renders (no dead controls). This
wrapper applies to log attachments in scripted reports generally (incident,
scenario rows, run attachments) so the selector is one path and keyboard copy
works consistently; it changes no other attachment kind's markup/default.
Existing tests that locate the log copy button inside `details.attachmentText`
(`test/e2e/parity-metadata.spec.ts`) are updated deliberately to the `.logBox`
wrapper; incident tests that pin `#incident [data-copy-log]` visible keep
passing.

`openAttachments=true` is removed for the reused incident detail; the shared
renderer's `staticMode` branch still emits `open` for every static text
attachment, and `PRINT_SCRIPT` still opens every closed `<details>` before
printing and restores after. Earlier-attempt text attachments follow the same
closed-default in interactive/static-open rule; images are unchanged.
Collapsed S25 detail regions remain hidden and non-focusable, including the
new log button inside `.incidentDetail`.

### D4. Exact server/client seams and signature stability

| File | Change |
| --- | --- |
| `src/render/incident.ts` | In `incidentSummary`: drop the failed `incidentErrorLead` preview (keep diagnostic lead/status); add rule meta span when `scenario.ruleName`; keep all other summary fields. In `renderIncident`: pass `openAttachments=false`, and pass a compact marker class through the existing `detailClass` argument (`'scenarioDetail incidentCompact'`) to `renderScenarioDetail`; keep `data-copy-scope` facts, staticMode toggle/id omission and no new exported types/functions |
| `src/render/scenarios.ts` | In `scenarioBody`: when `detailClass` contains `incidentCompact`, omit `<div class="detailMeta">...</div>` (and grouped scenario meta) while rendering description, steps/hooks, earlier attempts, notices, extra attachments unchanged. Do not change any exported function signature or default |
| `src/render/attachments.ts` | Log branch: scripted mode wraps `<details class="attachmentText">` plus `.logTools` button in `<div class="logBox">`; static mode renders only the open `<details class="attachmentText" open>` without wrapper/button. Text/JSON/URI-list/plain/media branches unchanged; signature unchanged |
| `src/render/triage.ts` | In `renderTriageRow`, compute the first-failure excerpt only when the first failed scenario id differs from `incidentId`; links, counts, caps, disclosures and exported `renderTriage` signature unchanged |
| `src/render/report.css` | Compact `.incidentCause` to a wrapping inline/flex lead; add `.logBox` layout rules so the log summary and visible copy button sit beside each other and wrap at 320 px/200%; keep tokens, contrast, focus and 6 px radius; no new colors or shadow. Regenerate `src/render/styles.ts` via `npm run assets` |
| `src/render/report-client.ts` | Only the log-copy handler selector `closest('details')` becomes `closest('.logBox')` (equal minified length); no change to filters, S24/S25/S26, revealHash, clipboard failure, lightbox, tabs or URL state |
| Generated `src/render/client-bundle.ts`, `src/render/styles.ts`, `src/render/catalog*` | Rebuild via `npm run assets`; never hand-edit. `client-bundle.ts` expected same byte length as the measured pre-change client size (expected unchanged 17,492 B; verify) with new SHA; `styles.ts` grows for the small CSS delta; catalogs unchanged |

Unchanged deliberately: `src/render/chunks.ts`, `src/render/print-script.ts`,
`scripts/baseline-client.ts`, `src/i18n/locales/*.json`,
`src/render/dom-contract.ts`, `src/render/format.ts`, `src/render/steps.ts`,
`src/report/**`, `src/summary.ts`, `src/cli/**`, public exports
(`src/index.ts`, compat) and `package.json` dependencies.

### D5. Client budget analysis and fallback decision

Measure the pre-change tree at implementation start (expected unchanged 17,492 B
client and 46,074 B CSS because earlier 0.10.0 changes do not touch report
assets; verify; 0.9.2 values are historical/indicative only). `CLIENT_SCRIPT`
must stay under the strict budget `< 17,500 B` (`MAX_BYTES = 17_500` in
`scripts/build-search.mjs`, asserted as `CLIENT_SCRIPT.length < 17_500` in
`test/render/client-bundle.test.ts`); record the measured strict headroom.
`BASELINE_SCRIPT` stays under its 6,000 B cap (0.9.2 baseline indicative
3,353 B; measure and verify unchanged).

The only client change is swapping the two selector literal occurrences in the
log-copy reader: `details` (7 characters) to `.logBox` (7 characters). The
minified literal length is identical; esbuild output is expected to have **0 B
growth from the measured pre-change client size** (expected unchanged 17,492 B
at implementation time because earlier changes do not touch report assets;
verify) and must stay `< 17,500 B`. `CLIENT_SCRIPT_SHA256` changes because the
content changes, so default report CSP hashes/report bytes change even without
length growth. No other client behavior changes; no new `client.*` key or
catalog is added (21 keys stay).

If the measured build differs from the measured pre-change client size, the
implementer records the exact length and delta against that measured baseline:
up to 17,499 B passes unchanged; at or above 17,500 B the implementer stops and
applies the user-delegated measured-need ceiling procedure (record measured
delta and reuse/compaction options, fresh public-safe market comparison, update
`docs/BACKLOG.md`/design/evidence and parity fixture, keep the user approved
spec). No ceiling is raised silently and tests are never weakened to fit. The
expected path requires no ceiling change.

CSS budget: `.incidentCause` compaction plus `.logBox` layout add a small
`REPORT_CSS` delta (measure against the measured pre-change baseline; 0.9.2
baseline indicative 46,074 B); there is no CSS cap, only intentional re-pin of
`REPORT_CSS_SHA256` and the report/golden/chunk/parity pins from that measured
baseline.

### D6. Byte, hash, parity and declaration pin impact

| Pin surface | Impact |
| --- | --- |
| `test/helpers/asset-pins.ts` | `CLIENT_SCRIPT_SHA256` and `REPORT_CSS_SHA256` change; client length stays at the measured pre-change baseline (expected 17,492 B / 0 B growth; verify) |
| `test/render/render-characterization.test.ts` | All fixture HTML hashes and default/static/German/baseline/history/attachments option hashes change (shared CSS + incident/triage/log markup + client script content/CSP hash); summary JSON hash unchanged |
| `test/fixtures/render-golden/minimal.html`, `attachments-presentation.html` | Intentionally updated via `npx vitest run -u test/render/render-golden.test.ts`; inspect diff is only CSS/client script/CSP hash/log wrapper/incident-density markup |
| `test/render/incident-filter-s24.test.ts` | `renderIncident(..., staticMode=true)` hash re-pinned intentionally for compact summary/no detail meta/static open attachments; row `tabindex` and tab HTML assertions unchanged |
| `test/render/render-incident-html.test.ts`, `render-incident.test.ts`, `render-triage.test.ts`, `final-attempt-s19.test.ts`, `test/input/featureless-messages-s8.test.ts` | Assertions updated deliberately for the new summary/detail split, triage reason omission, collapsed interactive attachments and static open attachments; replace old assertions with at least equivalent coverage in the same RED/GREEN slice |
| `test/render/render-baseline-filter.test.ts`, `slowest-s14.test.ts`, `test/render/csp-inline-script-s21.test.ts`, `test/render/render-print.test.ts` | Asset/hash/script assertions updated through shared pins; client key count stays 21; CSS/print selector contract stays valid, add `.logBox`/`.incidentCause` where printed/checked |
| `test/render/render-chunks.test.ts` (option variants) and other pinned report tests (`test/cli/pdf-format-cli-s17.test.ts`, `pdf-header-cli-s18.test.ts`, `logo-bounded-read-s7.test.ts`, `slowest-cli-s14.test.ts`, `s28-ci-url-parity.test.ts`, `third-party-notice.test.ts` if its fixture includes the report) | Re-pin only the report HTML hashes that include the shared CSS/client script/markup; summary/CI/email/history/manifest/capabilities/help/version hashes equal the measured pre-change baseline |
| `test/fixtures/build/parity.json` | `report.sha256` (legacy happy fixture) changes; `bundles.*.preChangeBytes` and `+2%` `ceilingBytes` updated from the measured build via `npm run build && npm run parity:update -- "--baseline=0.10.0 incident density over strip-ansi CR fast path on 0.9.2 release on 0.9.0 baseline 2b57000"` (keep the `2b57000`/`0.9.0` tokens required by `test/tooling/build-parity.test.ts`); `declarationHashes`, `declarationManifest.sha256` and `publicDeclarationHashes` stay unchanged relative to the measured pre-change baseline; `tarballEntries`/`distEntries`/`sourceMaps`/`shebang` unchanged |
| `test/tooling/build-parity.test.ts` | `EXPECTED_REPORT_SHA256` and `expectedPreChangeBytes` updated to measured parity values; ceiling assertions follow +2% |
| `test/report/display-uri-hardening-s9.test.ts` | Report SHA prefix and bundle ceiling literals updated from new parity fixture; declaration manifest/prefix checks unchanged |
| Unchanged machine outputs | Relative to the measured pre-change baseline, summary JSON, CI Markdown/annotations, email HTML, history sidecar, manifest, capabilities, help, version literal and schema stay byte-identical; no version bump in this change |
| Report forms | Default and static report HTML bytes intentionally change (CSS/client script hash/markup); static report still embeds no script and `script-src 'none'`; `renderIncident(..., staticMode=true)` bytes intentionally re-pinned |

### D7. Test update map (deliberate contract changes)

- `test/render/render-incident.test.ts`: summary no longer contains error
  preview/meta duplicates; detail keeps full error/copy/attachments; interactive
  incident text attachments are closed, static open; rule label in summary;
  earlier attempts meta still present in detail; attachments count opens stays
  only in static.
- `test/report/final-attempt-s19.test.ts`: `Final attempt` appears in incident
  summary and non-incident detail metas; incident detail no longer carries the
  repeated meta; sentinel test still proves summary uses the localized key.
- `test/render/render-triage.test.ts`: incident-lead feature row omits reason;
  add a non-lead failed feature verifying escaped/truncated reason remains.
- `test/e2e/incident.spec.ts`, `incident-toggle.spec.ts`,
  `incident-filters.spec.ts`: add/adjust first-viewport density, collapsed
  attachments with visible log copy, static open/no controls, print/PDF open,
  no-JS native open, 320 px/200% dark and copy/lightbox checks; keep all S24/
  S25/filter/baseline/deep-link assertions.
- `test/e2e/parity-metadata.spec.ts`: log copy locator moves to `.logBox`
  wrapper; copy-from-open and copy-from-closed log behavior remains covered.
- `test/e2e/responsive.spec.ts`, `static.spec.ts`, `no-js.spec.ts`, `print.spec.ts`,
  `attachments.spec.ts`: add attachment-default/log-copy coverage and preserve
  existing overflow/print/static checks.

## Invariants

- S24: `#incident` hides/restores with its incident row under search, tag,
  status, preset, URL state and baseline `?change=`; triage/sources/slowest
  hide under filters; server markup is never rewritten by filtering.
- S25: toggle `Hide details`/`Show details` and German labels, `aria-expanded`,
  `aria-controls`, accessible name, keyboard Enter/Space, focus retention,
  in-memory state surviving filter hide/show, deep links/same-hash/row/triage
  links expanding a visible panel, hidden filtered panel never force-shown,
  Expand/Collapse all leaving panel state untouched, static markup omitting
  toggle/id/attributes.
- 0.9.1/S26: workspace search normalization, detail-row search cap/note,
  fresh-load deep-link focus, scenario-hash conflict reveal, canonical URLs,
  slowest-panel filter hiding, baseline overlay loop-freedom.
- i18n: en/de key parity, descriptions in en, sorted keys, no new keys,
  existing plurals/placeholders unchanged, test data verbatim, German wrapping
  at 320 px/200%.
- Accessibility: keyboard operable native disclosures + buttons, visible focus,
  no colour-only status, 320 px/200% text reflow, dark-mode contrast, static
  no-JS readability, no dangling ARIA or duplicate IDs.
- Security/offline: all untrusted text escaped, attachments stay data-only,
  no external assets/CDN/network/telemetry, CSP unchanged except recomputed
  inline script hashes, static `script-src 'none'` with `connect-src 'none'`.
- Scope: no new runtime/dev dependency, no refactors outside incident/triage
  density, no changes to summary/CI/email/history/manifest/schema, no version
  bump/tag/stage/publish/archive by implementation workers.

## Risks and hard parts

- **Upper-fold evidence loss if too much is removed:** removing the full error
  or screenshot from the incident detail would break copy/evidence/print and
  tests; the design keeps the full detail error and screenshot inline and only
  removes the duplicate summary preview and repeated detail metadata. Verify
  with a long error and an 8-step scenario at 1440×900 and 320 px/200% that
  the failure cause remains reachable and visible in the expanded panel.
- **No-JS/default-vs-static expectation:** default markup cannot both be
  collapsed for interactive users and expanded without a script. The chosen
  rule is closed native `<details>` in default markup (works without JS) and
  all-open in `--static`/print/PDF; this is documented and tested rather than
  silently differing between JS and no-JS default reports.
- **Log copy visibility and locator churn:** moving the copy button outside
  `<details>` changes DOM containment; the client selector swap must stay
  equal-length and `.logBox` must wrap every scripted log (incident, scenario
  rows, run attachments) so copy reads the right `<pre>`. Existing locators
  and print/style tests must be updated deliberately; static must not emit
  dead controls.
- **Tight client budget:** strict headroom is measured against the pre-change
  baseline (expected 7 B at a 17,492 B baseline; verify); verify esbuild bytes
  after each asset build. If the selector swap compiles longer, stop at or
  above 17,500 B and use the recorded measured-need ceiling decision; never
  weaken budget tests.
- **Many byte pins:** shared CSS and markup affect all report characterization/
  golden/chunk/parity pins and CSP hashes; re-pin once in one intentional
  commit after tests are green, inspect golden diffs (only expected markup/
  CSS/script hash changes), keep declarations/public hashes unchanged by
  preserving signatures, and verify summary/CI/email/history/manifest/
  capabilities/help/version pins stay untouched.
- **i18n layout:** no keys change, but compacted cause/log wrapper/button must
  wrap in German at 320 px/200%; keep the existing `client.*` key count pin
  and contrast test valid.
- **Filter/deep-link coupling:** S24 locates the incident row via
  `a[href="#incident"]`; removing the triage reason or moving log copy must not
  alter the row link, `data-copy-scope`, scenario anchors or the revealHash
  target behavior. Baseline script and shared client stay otherwise untouched.

## Open questions / decisions awaiting user spec approval

1. Confirm keeping the triage index in all runs (including one incident) as a
   pure feature index, with only the lead feature's failure-reason excerpt
   omitted.
2. Confirm the incident summary drops the failed-step error preview (full error
   stays once in the expanded detail; collapsed panel keeps feature, scenario,
   status, meta and failing step/hook label, not the message text), and the
   reused incident detail drops the repeated feature/attempt/start/grouped-
   scenario metadata line (rule label moves to summary).
3. Confirm non-screenshot incident attachments are closed by default in
   default markup, all-open in `--static` and print/PDF (via print lifecycle),
   and the default no-JS report keeps native closed disclosures; and confirm
   log copy moves beside the collapsed log disclosure via a `.logBox` wrapper
   with an equal-length client selector change.
4. Confirm zero expected client growth from the measured pre-change client size
   (expected unchanged 17,492 B at implementation time; verify), no catalog key
   change, and the fallback that any measured bundle at or above 17,500 B
   requires a recorded measured-need ceiling decision before proceeding.
