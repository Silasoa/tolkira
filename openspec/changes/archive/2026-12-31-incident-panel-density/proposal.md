# Proposal: Incident panel density

## Why

Issue #43 and the 2026-12-22 UI audit record three first-viewport findings that
S24 (incident panel follows active filters), S25 (collapsible incident panel)
and the 0.9.1 report UX patch deliberately left open in
`docs/BACKLOG.md` ("Incident panel UX follow-ups"):

1. **Triple failure repetition.** A run with one failed scenario shows the same
   failure in the incident panel, the needs-attention triage index and the
   scenario row. The first viewport reads as three copies of one failure.
2. **Duplicated content inside `#incident`.** The incident summary repeats the
   error preview of the reused detail, and the reused detail repeats the
   feature, attempt/final-attempt, start and grouped-scenario metadata already
   shown in the summary. The duplicate content costs roughly 70 px of the
   first viewport.
3. **Open log/JSON overload.** `renderIncident` reuses the scenario detail
   with `openAttachments=true`, so every text/JSON/URI-list/log attachment in
   the incident renders open above the fold. Long logs displace the failure
   cause and screenshot.

The fix is a report-rendering contract change, not a quick CSS tweak: it
divides the roles of the three surfaces, makes incident panel content appear
once while keeping full failure evidence and copy actions, and sets an explicit
default open/closed state for non-screenshot incident attachments while keeping
the log copy control reachable.

## What Changes

- **Surface roles.** The incident panel remains the primary failure lead with
  context, evidence and actions. The needs-attention triage stays a compact
  unfiltered feature index (one row per feature with status, counts and up to
  three links) and omits the failure-reason excerpt for the feature whose
  failed scenario is the incident lead; other feature rows keep their escaped
  120-character reason. The scenario row stays the filterable identity and
  anchor: the incident row keeps its compact summary and `Shown above` link
  with no detail.
- **Incident content appears once.** The summary keeps feature, scenario,
  status, step count, duration, tags, basename/URI source, attempt or
  final-attempt label, start date, rule when present, baseline badge, a compact
  first-failure lead (failing step or hook label, or diagnostic/status lead),
  remaining-incident line and no-evidence line. The reused incident detail
  keeps chronological steps/hooks, full error messages (one rendering), passed
  hooks, earlier attempts, diagnostics, tables, attachments and copy actions,
  and omits the repeated feature/attempt/start/grouped-scenario metadata.
- **Collapsed non-screenshot incident attachments.** In default scripted
  reports, text/JSON/URI-list/log attachments inside `#incident` render as
  closed native `<details>`; screenshots and video/audio evidence stay inline.
  Static reports render every attachment disclosure open, print/PDF open them
  through the existing print lifecycle, and a default no-JS report keeps the
  native disclosures operable.
- **Log copy stays reachable.** Log attachments in scripted reports get a
  visible log-copy control beside the collapsed log disclosure, wired to the
  same clipboard action. The shared client's log-copy lookup switches to the
  wrapper selector with an equal-length source change, so the client bundle
  length stays unchanged.
- **No new catalog keys, scripts or dependencies.** Existing English/German
  labels and copy are reused; the server-rendered markup, shared CSS and
  existing tests/pins are updated deliberately.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `report-rendering`:
  - ADDED: `Give the incident, triage and scenario row distinct roles`,
    `Keep incident panel content once`,
    `Preserve incident evidence, copy and anchor behavior`,
    `Default incident text attachments to collapsed`, and
    `Keep incident density changes server-rendered within the client budget`.
  - MODIFIED: `Lead the Report view with the first incident`,
    `Show a needs-attention index`,
    `Reuse the scenario detail as the incident evidence`,
    `Incident panel follows active filters`,
    `Collapse and expand the incident panel`, and
    `Keep the default report budgets and no-JS behaviour`.

## Out of Scope / Non-goals

- Do not undo S24 shared-filter hiding, S25 collapse-toggle state/keyboard/deep
  link semantics, 0.9.1 `?change=` panel awareness, `?change=` slowest-panel
  hiding, baseline filtering, scenario deep-link reveal or search behavior.
- No change to report counts, summary schema, CI, email, history, manifest,
  capabilities, help or version bytes; no version bump, release tag, stage,
  publish, merge or archive in this change.
- No new runtime or dev dependency, no new script file, no new catalog key or
  locale, no CDN/external asset or network request, no CSP relaxation.
- No refactors outside incident/triage density scope: no module moves, no
  shared-helper extraction beyond the minimal incident-detail marker and log
  wrapper, no change to scenario-row detail or attachment rendering outside
  the log-copy wrapper, no slowest/tag-select/redaction/out-of-scope fixes.
- No removal of the needs-attention index or of failure evidence (full errors,
  stack traces, screenshots, logs, attachments remain available and copyable).
- Explicit maintainer spec approval is required before production code starts;
  PIR + DXR run over this contract first. Later CMP, UXR, SEC, ILA and STR
  reviews apply to the implementation.

## Impact

- Renderer seam:
  `src/render/incident.ts` (summary lead, rule metadata, attachment default
  and detail marker), `src/render/scenarios.ts` (omit repeated metadata in the
  incident-reused detail only, keeping exported signatures),
  `src/render/attachments.ts` (visible log-copy wrapper),
  `src/render/triage.ts` (omit the
  lead feature's duplicate reason), `src/render/report.css` (compact cause and
  log wrapper layout; `src/render/styles.ts` regenerated), and
  `src/render/report-client.ts` (log-copy selector;
  `src/render/client-bundle.ts` regenerated). `src/render/chunks.ts`,
  `src/render/print-script.ts`, `scripts/baseline-client.ts`,
  `src/i18n/locales/**` and public types stay unchanged.
- Client bundle: 0 B growth from the measured pre-change client size (expected
  unchanged 17,492 B because earlier 0.10.0 changes do not touch report assets;
  verify at implementation time) and must stay `< 17,500 B`; the client-script
  SHA changes because the selector literal changes.
- Byte pins: `REPORT_CSS`, `CLIENT_SCRIPT`, default/static report
  characterization, golden and chunk fixtures, `test/fixtures/build/parity.json`
  `report.sha256` and dist bundle sizes (+2% ceilings) are intentionally
  re-pinned from the measured pre-change baseline at implementation time.
  Declaration hashes and public declaration hashes stay unchanged relative to
  that baseline because exported signatures do not change.
- Docs: `DESIGN.md`, `docs/ARCHITECTURE.md`, `docs/LIMITATIONS.md`,
  `docs/I18N.md`, `docs/BACKLOG.md`; tests and evidence per `design.md` and
  `tasks.md`.
- Sequence and baseline: this change runs before `report-filter-print-polish`
  (#42, last) in the agreed 0.10.0 order: `ci-browser-matrix` (#46) ->
  `container-install-smoke` (#45) -> `seam-template-doc-wording` (docs-only,
  independent, any time) -> `email-metadata` -> `opt-in-path-redaction` ->
  `strip-ansi-cr-fast-path` -> `incident-panel-density` (#43, this change) ->
  `report-filter-print-polish` (#42, last). Never run parity/report-pin-changing
  changes concurrently. The pre-change baseline is the tree measured at
  implementation start; 0.9.2 values are historical/indicative only.
- Review set: PIR + DXR before implementation; SCR, CR, DAR, STR plus triggered
  UXR, SEC, ILA, CMP and PCA after implementation; a separate fixer handles
  findings. Tracking issue: GitHub #43 (`incident-panel-density`).
