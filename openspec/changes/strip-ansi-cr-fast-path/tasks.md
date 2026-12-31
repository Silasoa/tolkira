# Tasks

Sequence: this change runs after `opt-in-path-redaction` and before
`incident-panel-density` (#43) in the agreed 0.10.0 order:
`ci-browser-matrix` (#46) -> `container-install-smoke` (#45) ->
`seam-template-doc-wording` (docs-only, independent, any time) ->
`email-metadata` -> `opt-in-path-redaction` -> `strip-ansi-cr-fast-path` (this
change) -> `incident-panel-density` (#43) -> `report-filter-print-polish` (#42,
last). Never run parity/report-pin-changing changes concurrently. The
pre-change baseline is the tree measured at implementation start (after
`opt-in-path-redaction`); 0.9.2 values are historical/indicative only.

## 1. Spec gate and baseline

- [x] 1.1 Run PIR + DXR blind reviews over the proposal, spec delta and design;
  record findings, verdicts and explicit user spec approval before any
  production code is written.
- [x] 1.2 Confirm the tree is clean on the approved 0.10.0 start baseline;
  after `npm run build`, record measured pre-change `dist/index.js`,
  `dist/cli.js` and compat bundle sizes, `dist/index.d.ts` SHA-256 and parity
  values at implementation time, and quick/full `npm run bench:ansi` production
  median and fast-path decision.

## 2. TDD-Red

- [x] 2.1 Add failing unit cases in `test/render/ansi.test.ts` under the
  `stripAnsi` describe: CR-only (`"\r"`, `"a\rb"`, leading/trailing and repeated
  CR), CR plus another control (`"\r\u0001X"`, `"\u0007\rX"`, CR with a C1
  control), CRLF/mixed (`"a\r\nb"` -> `"a\nb"`, `"a\nb\rc"` -> `"a\nbc"`,
  mixed CR/LF/tab), ANSI plus CR (7-bit SGR/OSC and 8-bit C1 with CRLF), and
  empty/plain fast-path identity. Confirm CR-only cases fail on the current
  probe.
- [x] 2.2 Add bounded property tests in `test/render/ansi.test.ts` using the
  existing `@fast-check/vitest` and `fast-check` dev dependencies (fixed seed,
  bounded runs): generated text mixing CR, C0/C1 controls, escape-like bytes,
  LF and tab never retains CR or any control other than LF/tab, output is
  idempotent, and clean text is returned byte-identical. No new dependency.
- [x] 2.3 Deliberately update the three known pre-fix CR pins and the docs
  sentence they protect:
  `test/summary/summary-details.test.ts` `'Rule\rX'` expectation to `'RuleX'`
  (update the case title so CR is with dropped C0 controls, not whitespace
  collapse), `test/ci/ci.test.ts` Azure CRLF message expectation from
  `%0D%0A` to `%0A` while keeping the GitHub `%0D%0A` pin unchanged, and
  `docs/AGENT-INTERFACE.md` (~lines 1796-1799) so CR is deleted without a space
  like other C0 controls while "tabs, LF and U+2028/U+2029 collapse to single
  spaces" with `test/docs/display-uri-docs-s9.test.ts` (~lines 88-91) updated
  to the corrected sentence (and asserting lone CR is no longer in the collapse
  list). Keep the two `overLimit`-pinned test files line-neutral
  (`test/summary/summary-details.test.ts` 2,177 lines,
  `test/ci/ci.test.ts` 1,258 lines; rewrite in place, never grow past
  `maxLines`). All three pins are Red before implementation.
  - Blind-review fixer addition (2026-12-31): deliberate update of the stale
    B-025/B-098 caveat in `docs/EMAIL.md` (lone CR "collapsing to a space
    until B-098") and its pin in `test/docs/email-metadata-docs.test.ts` to the
    current shared single-line rule (C0/C1 controls including CR deleted
    without a space; CRLF becomes LF). Ticks unchanged; recorded in
    `gate-evidence.md`.
- [x] 2.4 Add CR edge rows to `EDGE_CASES` in `scripts/bench-ansi.mjs`
  (CR-only, CR+control, CRLF/mixed, ANSI+CR) so the equivalence guard fails on
  the pre-fix build; record the Red test output.

## 3. Implement

- [x] 3.1 Update `ANSI_CONTROLS` in `src/text.ts` to include CR
  (`[\u0000-\u0008\u000B-\u001F\u007F-\u009F]` or equivalent) while keeping
  tab/LF excluded and the scan path unchanged; update the adjacent comment/JSDoc
  to state CR is stripped with other terminal controls. Do not change
  `renderAnsiLog`, escape scanning or public exports.
- [x] 3.2 Run the focused tests (`npx vitest run test/render/ansi.test.ts
  test/summary/summary-details.test.ts test/ci/ci.test.ts
  test/ci/ci-generic.test.ts test/ci/ci-source-annotations.test.ts
  test/tooling/bench-ansi.test.ts`) and full `npm run check`; if another
  CR-only pin surfaces, update it deliberately with recorded rationale; never
  delete, skip or loosen an assertion.
  - Post-review fixer re-check (2026-12-31): focused docs/CI/ANSI/parity tests,
    `npm run hygiene`, `git diff --check` and `npx oxfmt --check` passed after
    the docs alignment and email-docs pin update; no production, bundle,
    declaration or parity pin changed.
- [x] 3.3 Run `npm run bench:ansi -- --quick` and full `npm run bench:ansi`;
  confirm `outputIdentical: true`, coherent full-mode guard, production median
  within 500 ms and the fast-path decision recorded. Do not raise the budget.

## 4. Docs, ledger and build parity

- [x] 4.1 Resolve B-098 in `docs/BACKLOG.md`: remove the open-table row and add
  a Resolved entry naming this change, the probe fix, CR behavior and covered
  tests; update `docs/AGENT-INTERFACE.md` CR wording as in 2.3; leave
  historical B-018/benchmark notes and B-088 intact (only adjust the B-018 note
  if its B-098 cross-reference needs the resolved spelling).
- [x] 4.2 Rebuild (`npm run build`) and record per-bundle deltas against the
  measured pre-change baseline at implementation time under the B-088 2 % stop
  rule; confirm `dist/index.d.ts` is byte-identical to that baseline and no
  tarball entry changes. If exact current-build pins fail, request lead
  approval and run
  `npm run parity:update -- "--baseline=strip-ansi CR fast path over path redaction on 0.9.2 release on 0.9.0 baseline 2b57000"`
  through npm (never direct on Windows; keep the `2b57000` and `0.9.0` tokens
  asserted by `test/tooling/build-parity.test.ts`; without `--baseline=` that
  test fails); update `test/fixtures/build/parity.json`,
  `test/tooling/build-parity.test.ts` `expectedPreChangeBytes` and the ceiling
  pins in `test/report/display-uri-hardening-s9.test.ts` deliberately from the
  measured build. Never raise a ceiling silently.
- [x] 4.3 Confirm no report markup/CSS/catalog/client bundle, public API or
  dependency change; note that clean-input bytes stay identical and only
  CR-containing text changes across HTML, JSON, CI, email and related surfaces.

## 5. Gate and review

- [x] 5.1 Run `npm run hygiene`, `npm run check` and `npm run test:e2e`;
  record results and the benchmark output in the change gate record.
- [ ] 5.2 Run the review set: SCR, CR, DAR, STR, SEC and PCA (hot-path/fast-path
  change); record verdicts and fix findings.
- [x] 5.3 Commit with a conventional prefix and B-098/change reference after
  approval; include no model names and no `Co-authored-by` trailer. Workers do
  not archive, tag, stage or publish.
