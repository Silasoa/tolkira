# Tasks

Worker handover rules: follow AGENTS.md. One change, one implementer, one
TDD-Red worker per slice (strictly sequential slices; never run two slices
concurrently because they share renderer files and pin fixtures). The TDD-Red
worker writes failing acceptance and ISTQB edge tests from the approved spec;
the implementer makes them green without weakening, skipping or deleting Red
tests and adds missing tests. Workers never close issues, merge, archive, tag,
stage or publish, and never add `Co-authored-by` or model names to files or
commits. Use `openspec/changes/incident-panel-density/` for evidence notes
(`pir-dxr-evidence.md`, `gate-evidence.md`, `review-evidence.md`) and commit
locally after each completed step after `npm run hygiene`; no production code
before task 1.2 records explicit user spec approval.

## 1. Governance, pre-implementation gate and baseline capture

Sequence: this change (#43) runs before `report-filter-print-polish` (#42,
last) in the agreed 0.10.0 order: `ci-browser-matrix` (#46) ->
`container-install-smoke` (#45) -> `seam-template-doc-wording` (docs-only,
independent, any time) -> `email-metadata` -> `opt-in-path-redaction` ->
`strip-ansi-cr-fast-path` -> `incident-panel-density` (#43, this change) ->
`report-filter-print-polish` (#42, last). Never run parity/report-pin-changing
changes concurrently. The pre-change baseline is the tree measured at
implementation start; 0.9.2 values are historical/indicative only.

- [x] 1.1 Coordinator confirms the baseline and issue state at implementation
  time: work on the clean pre-change tree after the earlier 0.10.0 changes in
  the agreed order have landed (record the starting commit; `0883aae` / v0.9.2
  is historical); confirm issue #43 is the tracking issue (`accepted`, not
  `ready-for-agent` until spec approval) and no other active change touches
  incident/triage density files (the later `report-filter-print-polish` runs
  after this change and must not run concurrently). Record measured pre-change
  baseline facts in `pir-dxr-evidence.md`: `CLIENT_SCRIPT` bytes/SHA and strict
  budget `< 17,500 B` (expected unchanged 17,492 B because earlier 0.10.0
  changes do not touch report assets; verify), `BASELINE_SCRIPT` bytes/6,000 B
  budget (expected 3,353 B; verify), `REPORT_CSS` bytes/SHA (expected unchanged
  46,074 B; verify), the `renderIncident(..., staticMode=true)` sha256, the
  default/static `screenshot.ndjson` report hashes, and
  `test/fixtures/build/parity.json` report sha — all measured on that
  pre-change tree, not hardcoded 0.9.2 literals. Test/fixture: read-only
  baseline capture only; no production diff.
- [x] 1.2 Coordinator runs PIR (parity & vision) and DXR (developer experience &
  integration) as two parallel blind reviews over `proposal.md`, `specs/
  report-rendering/spec.md` and `design.md`; blockers go back into the contract
  until both PASS. Present the four decisions in `design.md` "Open questions"
  (roles/triage index, error preview removal + metadata placement, collapsed
  default/no-JS/log wrapper, zero-growth budget fallback) to the user and record
  explicit spec approval plus PIR/DXR verdicts in `pir-dxr-evidence.md` before
  any production code. Verify `openspec validate incident-panel-density
  --strict` exits 0 with zero warnings and `openspec validate --specs` stays
  error-free. Test/fixture: validation output and approval recorded.

## 2. Slice 1 — Surface roles and incident content once (server markup + CSS)

- [x] 2.1 RED (TDD-Red worker; test files only; max 2 h): write failing unit
  tests in a new focused `test/render/incident-density.test.ts` (keep unit
  bucket limits; no fixtures under `test/fixtures/**`) covering:
  - single failed scenario: incident summary has feature, scenario, status,
    steps, duration, tags, source basename/URI, attempt/final-attempt, started,
    rule label when present, baseline badge and failing step/hook label; no
    error text/stack, no `Feature:`/`Attempt:`/`Started:` detail-meta text;
    full error appears once in the detail; triage lead feature row has no
    `.triageReason`/`First failure:` excerpt; a second failed feature keeps an
    escaped 120-character reason; incident row is the compact non-`<details>`
    `div.scenario` with `Shown above` link and no detail;
  - hook failure, undefined/ambiguous diagnostic lead retained, pending status
    label, failed step with no message (no empty error block), long stack trace
    full in detail and copied in full, outline/rule metadata placement, grouped
    scenario meta omitted in incident detail but retained in scenario rows;
  - escaping, German labels/plurals/key count 21 unchanged, no new catalog key,
    `renderIncident(..., staticMode=true)` content (no toggle/id/attributes,
    static attachments open, no detail meta, compact summary), and
    `renderIncident` exported signature/declaration shape unchanged.
  Update deliberately the old pinned expectations in
  `test/render/render-incident.test.ts` (summary error preview/meta, detail
  open text attachments count), `test/render/render-triage.test.ts` (lead
  reason omission + non-lead reason), `test/report/final-attempt-s19.test.ts`
  (incident summary carries `Final attempt`; incident detail meta omitted;
  scenario row detail meta unchanged), and any featureless-messages metadata
  assertion affected. Run `npx vitest run test/render/incident-density.test.ts
  test/render/render-incident.test.ts test/render/render-triage.test.ts
  test/report/final-attempt-s19.test.ts` and record RED failures on `main`.
  Test/fixture: new unit suite + deliberate old-test updates fail for missing
  new behavior.
- [x] 2.2 GREEN (Implementer; max 2 h): implement Slice 1 without changing
  exported signatures:
  - `src/render/incident.ts`: keep summary fields and add localized rule meta
    when `scenario.ruleName`; drop the failed `incidentErrorLead` preview only
    (keep diagnostic lead/status and `.incidentErrorLead` CSS for diagnostics);
    pass `openAttachments=false` and compact marker through existing
    `detailClass` argument; keep copy facts, staticMode omissions and no new
    exports.
  - `src/render/scenarios.ts`: in `scenarioBody`, omit `.detailMeta` only for
    the incident compact detail marker; keep scenario rows, steps, hooks,
    earlier attempts, notices, attachments and copy actions intact.
  - `src/render/triage.ts`: omit the failure-reason excerpt only when the first
    failed scenario id equals `incidentId`; keep counts, links, caps, rest
    disclosure and exported signature.
  - `src/render/report.css`: compact `.incidentCause` to one wrapping
    label + step/hook line; keep tokens, contrast and focus rules; do not add
    `.logBox` yet (Slice 2) or touch `.incidentErrorLead` role rules.
  Run `npm run assets` only if generated output changes in this slice (CSS
  expected), run focused tests from 2.1 green, plus `npx vitest run
  test/render/render-incident-html.test.ts
  test/render/incident-collapse-s25.test.ts
  test/render/render-triage.test.ts`; confirm `.incident` and
  `.incidentErrorLead` contrast/status-token tests stay green. Commit locally
  only with a conventional message referencing change and issue #43 after
  `npm run hygiene`. Test/fixture: focused render suites green; no client
  bundle behavior change yet.

## 3. Slice 2 — Collapsed incident attachments and reachable log copy

- [x] 3.1 RED (TDD-Red worker; test files only; max 2 h): add failing unit and
  e2e tests:
  - Unit: `#incident` interactive text/JSON/URI-list/log attachments render
    `details.attachmentText` without `open`; screenshot remains inline with
    `.shotButton`; static incident renders `class="attachmentText" open` for
    all text attachments and no `data-copy-log`; log attachment scripted
    markup wraps `details.attachmentText` + `.logTools button[data-copy-log]`
    in `.logBox`; static omits wrapper/button; the existing log copy button
    `hidden` server attribute is cleared by client unchanged; escaping of log
    and JSON bodies stays intact; earlier-attempt text attachments follow the
    default.
  - E2E (new `test/e2e/incident-density.spec.ts` or focused additions to
    `incident.spec.ts`/`incident-toggle.spec.ts`): single-failure fixture first
    viewport has failure label/error/screenshot visible and triage reason
    absent; text/JSON/log disclosures closed on load with summaries visible;
    `#incident [data-copy-log]` visible while log closed, keyboard Tab reachable
    with visible focus, click copies full `LOG_BODY`/ANSI-free log and updates
    live region; opening log summary reveals body; screenshot lightbox works;
    static report opens all, no copy buttons/toggle/script; print/PDF shows
    expanded detail and attachments, hides `.copyLog`/toggle, restores screen
    state after print; no-JS default keeps panel detail/error/screenshot and
    native closed disclosures operable; S24 filters hide/restore, S25 toggle
    state/deep links and baseline `?change=` unchanged; German labels/plurals,
    320 px/200% text and dark mode no overflow/contrast; no external request.
  Update `test/e2e/parity-metadata.spec.ts` log locator deliberately to
  `.logBox` (copy from open log), and adjust any existing incident attachment
  test expecting open interactive text attachments. Run targeted unit/e2e
  (`npx vitest run ...`, `npx playwright test test/e2e/incident-density.spec.ts
  test/e2e/incident.spec.ts test/e2e/incident-toggle.spec.ts
  test/e2e/incident-filters.spec.ts test/e2e/parity-metadata.spec.ts`) and
  record RED failures. Test/fixture: unit + e2e red on `main`.
- [x] 3.2 GREEN (Implementer; max 2 h): implement Slice 2:
  - `src/render/attachments.ts`: log branch scripted mode wraps `<div
    class="logBox"><details class="attachmentText" [open]><summary>...</summary><pre
    class="ansiLog">...</pre></details><div class="logTools"><button ... hidden>...
    </button></div></div>`; static mode emits only `<details class="attachmentText"
    open>...` with no wrapper/tools; keep text/JSON/URI-list/plain/media
    branches and exported signature unchanged.
  - `src/render/report.css`: add `.logBox` layout rules (summary + visible copy
    button side by side, wrapping at narrow/200% text, existing token/focus
    styles; `.attachmentText` margin reset inside wrapper; print hides
    `.copyLog` as already specified).
  - `src/render/report-client.ts`: change only the log-copy lookup
    `target.closest('details')` to `target.closest('.logBox')` (same minified
    literal length; no other client change).
  - Run `npm run assets`; print/record `CLIENT_SCRIPT` exact length and its
    delta from the measured pre-change client size (0 B growth expected from
    the same-length selector swap; expected 17,492 B at implementation time
    because earlier changes do not touch report assets; verify; must stay
    `< 17,500 B`; if measured `>= 17,500 B` or growth is non-zero beyond the
    measured expectation, STOP and report measured delta/options for the
    recorded measured-need ceiling decision, never raise silently). Run
    targeted unit/e2e suites green from 3.1, plus
    `test/render/client-bundle.test.ts`, `test/render/render-print.test.ts`,
    `test/e2e/responsive.spec.ts`, `test/e2e/static.spec.ts`,
    `test/e2e/no-js.spec.ts`, `test/e2e/print.spec.ts`,
    `test/e2e/attachments.spec.ts`; record measured client/CSS bytes in
    evidence. Commit locally only after `npm run hygiene`.
    Test/fixture: unit/e2e green; static/no-JS/print/PDF checks green.

## 4. Intentional pins, parity, docs and evidence

- [ ] 4.1 Re-pin report/CSS/client/golden/characterization pins from the
  measured pre-change baseline at implementation time (Implementer; max 2 h):
  update `test/helpers/asset-pins.ts` (`CLIENT_SCRIPT_SHA256` changed content,
  `REPORT_CSS_SHA256` changed CSS) and run `npx vitest run -u
  test/render/render-golden.test.ts`; inspect golden diffs for only expected
  CSS/client script/CSP hash/markup changes. Re-pin
  `test/render/render-characterization.test.ts` fixture/option hashes,
  `test/render/render-chunks.test.ts` option pins where stored,
  `test/render/incident-filter-s24.test.ts` `renderIncident(..., staticMode=true)`
  hash, and any affected report hash pins in `test/render/render-baseline-filter.test.ts`,
  `slowest-s14.test.ts`, `test/cli/pdf-format-cli-s17.test.ts`,
  `pdf-header-cli-s18.test.ts`, `logo-bounded-read-s7.test.ts`,
  `slowest-cli-s14.test.ts`, `test/report/s28-ci-url-parity.test.ts` and
  `test/render/third-party-notice.test.ts` only where the rendered report
  changed. Verify summary JSON, CI, email, history, manifest, capabilities,
  help and version pins are untouched and `client.*` count stays 21. Test/fixture:
  `npx vitest run test/` (or full unit suite) green with only intentional diffs.
- [ ] 4.2 Re-baseline build parity and declaration checks (Implementer; max 2 h):
  run `npm run build`, then `npm run parity:update -- "--baseline=0.10.0
  incident density over strip-ansi CR fast path on 0.9.2 release on 0.9.0 baseline 2b57000"`
  (keep `2b57000`/`0.9.0` tokens; never invoke update script directly on
  Windows). Update `test/tooling/build-parity.test.ts`
  `EXPECTED_REPORT_SHA256` and `expectedPreChangeBytes` to measured parity
  values against the measured pre-change baseline, and
  `test/report/display-uri-hardening-s9.test.ts` report SHA prefix and
  `ceilingBytes` literals for `dist/cli.js`/`dist/index.js`/compat from the
  new parity fixture (compat sizes/ceilings equal the measured pre-change
  baseline if unchanged; verify). Verify `test/fixtures/build/parity.json`
  `declarationHashes`, `declarationManifest.sha256` and
  `publicDeclarationHashes` are unchanged relative to the measured pre-change
  baseline, tarball/dist entry lists and source maps unchanged, report.sha256
  updated, and `npm run check`/focused parity tests green. Test/fixture:
  `test/tooling/build-parity.test.ts`,
  `test/report/display-uri-hardening-s9.test.ts`,
  `test/tooling/package-manifest.test.ts` green.
- [ ] 4.3 Update documentation (Implementer; max 2 h): update `DESIGN.md`
  incident/triage/attachment/log rows and recorded `CLIENT_SCRIPT`/`REPORT_CSS`
  sizes/SHAs and budget notes; `docs/ARCHITECTURE.md` renderer module/client
  bundle/CSS/incident/triage/attachment seam and pin records;
  `docs/LIMITATIONS.md` Incident panel row (collapsed default text/log
  attachments, visible log copy, static/print open, default no-JS native
  closed, no new keys) and any related static/budget row; `docs/I18N.md`
  incident sections (S24/S25/S26 notes: no new keys, density labels reuse
  existing keys, German layout checked); `docs/BACKLOG.md` resolve the
  "Incident panel UX follow-ups" noise/open-attachments trigger entry with
  change/commits/evidence without rewriting historical quotes; leave
  `README.md` and unrelated docs unchanged unless a doc test requires a
  narrow correction. Add/refresh doc assertions in
  `test/render/incident-density.test.ts` where appropriate. Run
  `npx vitest run test/render/incident-collapse-s25.test.ts` and doc-related
  suites green. Test/fixture: docs tests green and evidence matches files.
- [ ] 4.4 Record implementation evidence (Implementer/coordinator; max 2 h):
  capture in `gate-evidence.md` the red/green test outputs, measured pre-change
  baseline values (client/CSS bytes and hashes, parity report sha, bundle
  sizes/ceilings, declaration/public hashes) and post-change values with deltas,
  measured `CLIENT_SCRIPT` length/hash, `REPORT_CSS` length/hash, parity report
  sha, bundle sizes/ceilings, unchanged declaration/public hashes relative to
  the measured pre-change baseline, and deliberate test updates with reasons.
  Confirm no untracked artifacts or generated scratch folders are staged.
  Test/fixture: evidence matches the committed tree and pin values.

## 5. Gate, review and handover

- [ ] 5.1 Full gate and report-level host validation (Implementer/coordinator;
  max 2 h): run `npm run hygiene`, `npm run check`, `npm run test:e2e` (full
  Chromium/Firefox/WebKit matrix at 320/390/768/1024/1440 plus 320 px at 200 %
  text zoom), `npm run package:check`, `openspec validate
  incident-panel-density --strict` (exit 0, zero warnings) and `openspec
  validate --specs`. Run the relevant report-shell row in
  `docs/DROP-IN-VALIDATION.md` and record host, pin and result (full required
  host matrix before any release tag). Record results in `gate-evidence.md`.
  Test/fixture: full gate green on the final tree.
- [ ] 5.2 Blind review batch and fixer (Coordinator spawns parallel reviewers;
  max 2 h coordinator turnaround): run blind SCR (every acceptance criterion
  exercised by failing-on-drift tests, no scope creep), CR, DAR, STR and
  triggered UXR (first viewport, collapsed/expanded, 320/200%, dark), SEC
  (escaping, log/JSON attachments, log copy wrapper, CSP/static no-script,
  no network), ILA (no new keys, German copy/layout, catalog parity), CMP
  (report parity against the official Cucumber HTML formatter and peers on the
  single-failure/log fixtures) and PCA (byte/budget discipline). Any FAIL spawns
  a separate fixer worker, not the implementer of record; coordinator re-runs
  the gate and re-review until all PASS; record verdicts and fixes in
  `review-evidence.md`. Coordinator closes issue #43 and archives the change
  only after explicit user approval; no tag/stage/publish in this change.
  Test/fixture: review re-runs targeted suites plus `npm run hygiene` and
  `npm run check` on the final tree.
