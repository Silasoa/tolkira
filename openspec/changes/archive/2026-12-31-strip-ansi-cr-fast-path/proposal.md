# Proposal

## Why

`stripAnsi` in `src/text.ts` has a no-control fast path (`ANSI_CONTROLS`) and a
chunked scan path. The scan removes every C0/C1 terminal control except tab
(U+0009) and line feed (U+000A), including carriage return (U+000D). The probe
excludes CR from its character class, so CR-only text (for example `"a\rb"` or
`"\r"`) is returned unchanged, while text with CR plus another control or
escape takes the scan path and loses the CR. The same CR therefore survives or
disappears depending on unrelated characters in the same message.

This is backlog item B-098 (originally B-018 in the archived benchmark change),
recorded in `docs/BACKLOG.md` with the trigger "when `stripAnsi` logic or its
tests are next changed". `docs/CHANGELOG.md` already says C0/C1 controls other
than newline/tab are removed from message text; the fast-path divergence breaks
that promise for CR. No remote issue exists yet; the tracker is B-098. If an
issue is opened, one independent IR runs before posting.

## What Changes

- Include CR (U+000D) in the `ANSI_CONTROLS` probe in `src/text.ts` so text
  containing CR takes the scan path and CR is removed like the other C0
  controls; tab, LF, the escape grammar and existing control behavior stay
  unchanged. Empty text and text without CR/controls stay on the byte-identical
  fast path.
- Add unit and property/boundary tests in `test/render/ansi.test.ts` for
  CR-only, CR plus another control, CRLF/mixed line endings, ANSI plus CR, and
  empty or plain fast-path text; add CR edge rows to `scripts/bench-ansi.mjs`
  so the production/reference output-equivalence guard covers the fixed cases.
- Deliberately update the three existing pins that pin the pre-fix CR behavior
  (`test/summary/summary-details.test.ts` `'Rule\rX'` CR label handling,
  `test/ci/ci.test.ts` Azure CRLF escaping, and
  `test/docs/display-uri-docs-s9.test.ts` pinning the old
  `docs/AGENT-INTERFACE.md` "tabs, LF, lone CR and U+2028/U+2029 collapse"
  wording) plus update `docs/AGENT-INTERFACE.md` so CR is listed as stripped
  without a space like other C0 controls; no test is deleted, skipped or
  loosened.
- Update the `src/text.ts` comment/JSDoc to state CR is stripped, resolve B-098
  in `docs/BACKLOG.md`, and re-pin the build-parity fixture/pins only after
  measuring the built bundles (lead approval required by `CONTRIBUTING.md`).

Out of scope: changing tab/LF handling, the escape scanner grammar,
`renderAnsiLog` SGR rendering, the benchmark budget/corpora or fast-path
removal, report markup/CSS/catalogs/client bundle, new dependencies, B-088,
and any version bump, changelog entry, tag, stage or publish.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `report-rendering`: add the requirement that `stripAnsi` strips CR
  consistently with other terminal controls on both paths while clean text
  stays byte-identical. Existing `performance` requirements (500 ms production
  budget, fast-path comparison, output equivalence) stay in force without a
  spec change.

## Impact

- Public API: unchanged; `stripAnsi` keeps its signature and exports;
  `dist/index.d.ts` must stay byte-identical.
- Output bytes: inputs without CR or terminal controls stay byte-identical
  across HTML, JSON summary, CI, email and history; CR-containing message and
  label text now loses CR consistently in every consumer that uses `stripAnsi`
  or `sanitizeSingleLineText` (including the existing CR test pins noted above).
- Bundle: one probe regex range and comment in `src/text.ts`; record measured
  per-bundle deltas under the B-088 2 % stop rule and re-pin build parity only
  after measurement, with lead approval.
- Tests: `test/render/ansi.test.ts` extends existing unit coverage with property
  tests using existing `fast-check`/`@fast-check/vitest`; benchmark edge cases
  extend `scripts/bench-ansi.mjs`; no new test file or dependency.
- Docs: `docs/AGENT-INTERFACE.md` CR wording update and `docs/BACKLOG.md`
  B-098 resolution; `docs/CHANGELOG.md` stays for release preparation.
- Sequence and baseline: this change runs after `opt-in-path-redaction` and
  before `incident-panel-density` (#43) in the agreed 0.10.0 order:
  `ci-browser-matrix` (#46) -> `container-install-smoke` (#45) ->
  `seam-template-doc-wording` (docs-only, independent, any time) ->
  `email-metadata` -> `opt-in-path-redaction` -> `strip-ansi-cr-fast-path`
  (this change) -> `incident-panel-density` (#43) ->
  `report-filter-print-polish` (#42, last). Never run parity/report-pin-changing
  changes concurrently. The pre-change baseline (including bundle sizes) is the
  tree measured at implementation start (after `opt-in-path-redaction`); 0.9.2
  values are historical/indicative only.
