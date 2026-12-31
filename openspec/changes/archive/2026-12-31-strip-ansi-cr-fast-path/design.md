# Design

## Context

`src/text.ts` owns the shared text sanitizers used by the report model, JSON
summary, CI formatters, email snippets, history, baseline panel, Playwright
adapter, CLI messages and PDF title. `stripAnsi` currently has two paths:

- `ANSI_CONTROLS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/`
  probes for controls or escapes. On no match it returns the input unchanged.
- The scan loop keeps tab (0x09) and LF (0x0A) and removes every other C0
  control, DEL, C1 control and escape sequence via `isControl` and
  `isEscapeIntroducer`/`scanEscape`; `isControl` strips CR (0x0D).

The probe omits CR, so CR-only text (`"a\rb"`, `"\r"`, CRLF without other
controls) takes the fast path and keeps CR, while CR plus any other control or
escape takes the scan path and loses CR. `renderAnsiLog` in `src/render/ansi.ts`
has its own loop whose control predicate already strips CR (it keeps only LF and
tab), so it needs no change.

Data flow affected: input files -> Messages/model -> `stripAnsi`/
`sanitizeSingleLineText` -> HTML, JSON summary, CI text, email, history,
baseline and CLI. The shape of the flow does not change; only CR handling in
the probe changes. This is a trust-boundary sanitizer fix (ADR 0001 hybrid
engine, ADR 0005 server-rendered shell, ADR 0006 inline attachments); no new
ADR is needed.

Sequence and baseline: this change runs after `opt-in-path-redaction` and
before `incident-panel-density` (#43) in the agreed 0.10.0 order:
`ci-browser-matrix` (#46) -> `container-install-smoke` (#45) ->
`seam-template-doc-wording` (docs-only, independent, any time) ->
`email-metadata` -> `opt-in-path-redaction` -> `strip-ansi-cr-fast-path` (this
change) -> `incident-panel-density` (#43) -> `report-filter-print-polish` (#42,
last). Never run parity/report-pin-changing changes concurrently. Measure the
pre-change baseline (bundle sizes, declarations, parity pins, benchmark) at
implementation start; 0.9.2 values are historical/indicative only.

## Goals / Non-Goals

**Goals:**

- Make the fast path and the scan path agree on CR: `stripAnsi` never returns
  CR, matching the documented C0/C1 stripping contract.
- Keep tab, LF, the escape grammar, `renderAnsiLog` and all existing
  non-CR behavior unchanged.
- Keep text without CR or terminal controls byte-identical and on the fast
  path; keep `npm run bench:ansi` within its 500 ms production budget.
- Pin CR behavior with unit, property/boundary and benchmark edge tests.

**Non-Goals:**

- No change to tab/LF handling, escape scanning, `renderAnsiLog` SGR output,
  benchmark corpora/budget or fast-path removal.
- No change to report markup, CSS, catalogs, client bundle, public API,
  schema, CLI flags or new dependencies.
- No changelog/version/tag/stage/publish work (release preparation owns that);
  B-088 is a separate change.

## Decisions

### Fix the probe, not the scan

Update the probe to include CR, matching `isControl`'s C0 set: use
`/[\u0000-\u0008\u000B-\u001F\u007F-\u009F]/` (equivalent explicit ranges
`\u0000-\u0008`, `\u000B`, `\u000C`, `\u000D`, `\u000E-\u001F`,
`\u007F-\u009F`). It keeps excluding tab (0x09) and LF (0x0A) and keeps every
other current character. The scan loop, `isControl`, escape scanner and
`renderAnsiLog` stay untouched.

- After the change, any text that would trigger the scan path matches the
  probe: escape introducers and all controls except tab/LF are in the probe.
  Plain text (no CR/controls/escapes) still returns unchanged.
- `src/text.ts` comment/JSDoc updates to state CR is stripped with the other
  terminal controls; no signature or export changes.

### Test surface

All tests extend existing files; no new dependencies.

- `test/render/ansi.test.ts` (`stripAnsi` describe):
  - CR-only: `"\r"`, `"a\rb"`, leading/trailing CR, repeated CR.
  - CR plus another control: `"\r\u0001X"`, `"\u0007\rX"`, CR with C1 control.
  - CRLF and mixed endings: `"a\r\nb"` -> `"a\nb"`, `"a\nb\rc"` -> `"a\nbc"`,
    mixed CR/LF/tab preserved except CR.
  - ANSI plus CR: 7-bit SGR/OSC with CRLF and 8-bit C1 sequences with CR;
    visible text preserved and escapes removed.
  - Empty string and plain text with LF/tab but no CR/controls returned
    byte-identical (fast path contract).
  - Bounded property tests using existing `@fast-check/vitest` + `fast-check`
    (fixed seed, bounded runs): arbitrary text mixing CR, C0/C1 controls,
    escape-like bytes, LF and tab has no CR and no control other than LF/tab in
    its output, output is idempotent, and clean generator text is unchanged.
- `scripts/bench-ansi.mjs`: add CR-only, CR+control, CRLF/mixed and ANSI+CR rows
  to `EDGE_CASES`; the existing `checkIdentical` guard compares production with
  the scan-only and character-append references. Clean/escaped corpora stay
  unchanged, so timing and budget are unaffected. `npm run bench:ansi -- --quick`
  and the full run must report `outputIdentical: true` and stay within 500 ms.
- Deliberate pre-fix pin updates (these are Red before the fix):
  - `test/summary/summary-details.test.ts` `'Rule\rX'` expectation changes from
    `'Rule X'` to `'RuleX'` because `sanitizeSingleLineText` strips CR before the
    control-replacement pass; adjust the case title so CR is listed with the
    dropped C0 controls, not with whitespace collapses.
  - `test/ci/ci.test.ts` Azure CRLF message expectation changes from
    `%0D%0A` to `%0A` because `azureMessage` uses `stripAnsi`; the GitHub
    annotation path uses `sanitizeGitHubText` and keeps its `%0D%0A` pin.
  - `docs/AGENT-INTERFACE.md` (~lines 1796-1799) currently says C0/C1 controls
    including CR are deleted without a space and then "tabs, LF, lone CR and
    U+2028/U+2029 collapse to single spaces"; update it to state CR is deleted
    without a space like other C0 controls while "tabs, LF and U+2028/U+2029
    collapse to single spaces" (lone CR removed from the collapse list). Update
    its pin in `test/docs/display-uri-docs-s9.test.ts` (~lines 88-91) to the
    corrected sentence and assert lone CR is no longer in the collapse list.
  - No other existing test is expected to change; full `npm run check` must
    confirm, and any further CR-only pin found is updated deliberately with a
    recorded reason, never by deleting/skipping/loosening assertions.
  - `test/summary/summary-details.test.ts` (2,177 lines) and
    `test/ci/ci.test.ts` (1,258 lines) are `overLimit`-pinned in
    `scripts/size-ratchet-allowlist.json`; keep edits in those files
    line-neutral (rewrite in place, never grow past `maxLines`).

### Effect on consumers

- Report HTML and JSON summary message text, CI (Azure/Markdown) message text,
  email snippets, baseline panel text, Playwright error text, history revisions,
  CLI/PDF labels and attachment names drop CR whenever they already go through
  `stripAnsi`/`sanitizeSingleLineText`. Inputs without CR/controls are
  byte-identical.
- GitHub annotations are unaffected because their private `scanCiText` keeps
  CR/LF and escapes `%0D`; Markdown/Azure line collapsing changes only for
  CR-only text (CR removed instead of replaced by a space) as a direct
  consequence of the corrected shared sanitizer.

### Bundle and parity

`src/text.ts` change is a shorter regex range plus comment, expected to move
`dist/index.js` and `dist/cli.js` by a small amount and leave `dist/index.d.ts`
byte-identical. Measure the pre-change tree at implementation start (after
`opt-in-path-redaction`) for `dist/index.js`, `dist/cli.js`, compat bundle
sizes, `dist/index.d.ts` SHA-256 and parity pins; those measured values are the
baseline (0.9.2 literals are historical/indicative only, not normative).
`test/tooling/build-parity.test.ts` pins exact bundle sizes and
`test/fixtures/build/parity.json` pins baselines/ceilings;
`test/report/display-uri-hardening-s9.test.ts` pins parity ceilings. Measure
after `npm run build`, record per-bundle deltas against that measured baseline
under the B-088 2 % stop rule, request lead approval and run
`npm run parity:update -- "--baseline=strip-ansi CR fast path over path redaction on 0.9.2 release on 0.9.0 baseline 2b57000"`
through npm (never invoke the script directly on Windows; the baseline string
must keep the `2b57000` and `0.9.0` tokens asserted by
`test/tooling/build-parity.test.ts`; without `--baseline=` the build-parity test
fails). Then update only the deliberate `expectedPreChangeBytes`/ceiling pins
in the same commit. Never raise ceilings silently.

## Risks / Trade-offs

- **CR is removed, not converted to space.** `sanitizeSingleLineText` and
  `panelText` previously let a lone CR fall through to their whitespace pass
  (`"Rule\rX"` -> `"Rule X"`); after the probe fix CR is stripped first like
  every other C0 control (`"RuleX"`). This is the contract ("CR stripped like
  other controls") and matches the scan path; the explicit pin updates record
  the user-visible label/CI changes.
- **CRLF now normalizes to LF under `stripAnsi`.** Text with only CRLF changes
  from keeping CRLF to keeping LF; direct `normalizeText` descriptions still map
  CRLF to LF and are unchanged.
- **Benchmark ratio.** The clean corpus has no CR, so the fast-path ratio
  should be stable; if the full run reports `review`, record it as evidence
  and do not remove the fast path or raise the 500 ms budget in this change.
