# Tasks — Opt-in path redaction of producer text (B-068)

Sequence: this change runs after `email-metadata` and before report-byte
changes in the agreed 0.10.0 order: `ci-browser-matrix` (#46) ->
`container-install-smoke` (#45) -> `seam-template-doc-wording` (docs-only,
independent, any time) -> `email-metadata` -> `opt-in-path-redaction` (this
change) -> `strip-ansi-cr-fast-path` -> `incident-panel-density` (#43) ->
`report-filter-print-polish` (#42, last). Never run parity/report-pin-changing
changes concurrently. The pre-change baseline is the tree measured at
implementation start (after `email-metadata`); 0.9.2 values are
historical/indicative only.

Historical wording note: the `[redacted-path]` "when empty" shorthand in
tasks 1.1/2.1 below is superseded by the live "empty or unstable (would match
the rule again)" rule in `design.md` §D3 and the `report-rendering` delta spec.

Each task is a small vertical slice (about 2 hours or less), test-first. No
production code starts before task 1.1's spec gate and maintainer approval.
Workers never tag, stage, publish, close issues, archive changes or push a
release. No new runtime or dev dependency is needed or allowed for this change.
File names below are the expected implementation surface; the TDD-Red worker
writes failing tests with inline or temporary test inputs first (no new
`test/fixtures/` files) and the implementer makes them green without deleting,
skipping or loosening Red tests.

## 0. Preconditions and gated approval

- [x] 0.1 PIR + DXR spec gate: run blind pre-implementation reviews over
  `proposal.md`, all `specs/` deltas, `design.md` and these tasks; fix blockers
  in the contract before code. Confirm the default stays raw, the exact scope
  and out-of-scope list, the option names/locations, the free-text token rules,
  the capability/pin plan and the synthetic before/after inline/temp test
  inputs (no new `test/fixtures/` files). Record PASS
  evidence in this change directory. Validate with
  `openspec validate opt-in-path-redaction --strict` and
  `openspec validate --specs` (zero warnings/findings). No GitHub tracking
  issue exists yet; if one is opened, run IR before posting.
- [x] 0.2 Maintainer approval of this OpenSpec change (contract) before any
  production code. Record approval in the change evidence/tasks; do not bump
  the version (package stays at the measured pre-change version; 0.9.2 at the
  time of writing; next release 0.10.0).

## 1. TDD-Red: test inputs and core redaction rule

- [x] 1.1 Add the synthetic before/after test inputs and rule tests (TDD-Red).
  Do NOT add new files under `test/fixtures/**` or edit fixture inputs;
  `test/fixtures/build/parity.json` is the only intentional edit under
  `test/fixtures/`, re-pinned in task 4.1 (governance pins 172 fixtures and
  AGENTS freezes the folder). Build the synthetic input inline in
  test files or generate it in a temporary directory at test time (e.g. via
  `mkdtempSync`, cleaned in `finally`): a synthetic feature/scenario, a failed
  step stack containing `/home/<user>/proj/...` and `C:\Users\<user>\proj\...`,
  a hook message, a `text/plain` attachment with synthetic `system-out` lines
  and a `text/x.cucumber.log+plain` log attachment, plus a small inline
  before/after table recording raw vs redacted snippets. Use only synthetic
  usernames and paths (`alice`, `proj`, `features/...`), never real personal
  paths. Add failing tests in `test/report/redact-text.test.ts` covering: path
  forms (POSIX `/home`, `/Users`, `/mnt/c/Users`, generic `/a/b`, Windows
  `C:\`/`C:/`, `file://`/`file:/`/`file:\` with immediate slash, UNC
  `\\server\share` and `//server/share`, three-slash form), line/column
  suffixes, prose wrappers/delimiters, quoted paths, unquoted paths with
  spaces, empty-display `[redacted-path]`, replacement equals `displayUri`,
  relative paths/URLs/ordinary text/`//comment`/`file:` prose/`~/`/single
  backslash unchanged, idempotence, determinism, and long-input linear/ReDoS
  bounds (no backtracking regex; bounded time/iterations). Add a bounded
  `fast-check` property test (fixed seeds/limits) for idempotence and
  unchanged relative/URL inputs. Record Red failures in
  `red-run-redact-text.md`. No production code.
- [x] 1.2 Add TDD-Red tests for report, summary, CI, index and email surfaces.
  Add failing tests (split across focused files under `test/report/`,
  `test/summary/`, `test/ci/`, `test/email/` as appropriate; synthetic inputs
  inline or in temporary directories at test time, no new `test/fixtures/`
  files) for:
  HTML visible step/hook/run-hook/earlier-attempt errors, text/HTML/log/JSON/
  uri-list attachment bodies, `data-search`, DOM copy-failure/copy-log source
  text, static/PDF source HTML; JSON summary `steps[].message` including hook
  pseudo-steps and unchanged key order/schema 2; CI GitHub/Azure/generic/
  Markdown/`--ci-out` and `--index` body redaction; email snippets with
  `includeErrors: true, redactPaths: true`, default unredacted, invalid
  `redactPaths` throw, idempotence on redacted summary; default report/summary/
  CI/email/manifest/history/index byte pins equal to the measured pre-change
  baseline at implementation time (after `email-metadata`); attachment counts/
  bytes/names/media unchanged; Playwright default scrub unchanged and opt-in
  applies to stdout/stderr attachments. Record Red failures.
- [x] 1.3 Add TDD-Red CLI/API/compat/help tests. Add failing tests for the
  `--redact-paths` boolean flag with every output surface, absent plan field by
  default, value forms (`=false`, `=true`, `=1`, `=`) exit 2 before reads/
  writes, `--capabilities --redact-paths` rejection and byte-identical
  capabilities output (including existing capabilities pins; `--email-meta`
  from `email-metadata` is likewise not enumerated in schema 1),
  `--help`/`--version` precedence and help line, API option typing/validation
  for `generateReport`/`renderReport`/`summarizeReport`/`CucumberHtmlStream`/
  `renderEmail`, stream equals renderReport, no new runtime export, and compat
  `redactPaths` warning/ignored default bytes. Record Red failures.
- [x] 1.4 Add TDD-Red docs/evidence pins. Add failing docs/pin tests (for
  example `test/docs/redact-paths-docs.test.ts`) for the new flag/default/scope/
  limits and update any affected existing docs tests only where wording
  intentionally changes; pin `SECURITY.md`, `docs/LIMITATIONS.md`,
  `docs/AGENT-INTERFACE.md`, `docs/EMAIL.md`, `docs/CI.md`, `README.md`,
  `docs/BACKLOG.md`, `docs/CHANGELOG.md`, `docs/PLAYWRIGHT-JSON.md`,
  `docs/ARCHITECTURE.md`, `docs/AGENT-SNIPPET.md`, `llms.txt` statements.
  Record Red failures.

## 2. Implementation (make Red tests green)

- [x] 2.1 Implement the shared internal redaction leaf
  `src/report/redact-text.ts` (not exported from `src/index.ts`; no root file;
  keep `src/display-path.ts` untouched at its 1,118-line cap). Implement the
  deterministic linear scanner per `design.md` §D3 using `displayUri` from
  `src/display-path.ts`, `[redacted-path]` for empty display results,
  boundary/form/extent rules, idempotence and no regex backtracking. Make task
  1.1 tests green; add any missing boundary/edge tests uncovered during
  implementation.
- [x] 2.2 Wire model and summary presentation redaction and option plumbing:
  add `redactPaths?: boolean` to `RenderReportOptions` (`src/options.ts`),
  `RenderOptions` (`src/render/types.ts`), `renderOptions`/`runRenderOptions`;
  validate non-boolean in `src/index.ts` `prepare`; extend
  `GenerateReportOptions`/`ReportFileOptions`/`SummaryOptions` via inheritance;
  thread through `src/run.ts` (the existing positional
  `summarizeRunFromResolved`/`summarizeReportFromResolved` parameters at
  `src/run.ts:148-168` gain an optional trailing `redactPaths = false` while
  existing callers stay valid), `src/loaded-run.ts`, `src/summary.ts`
  (`SummarizeIndexOptions.redactPaths`), `src/report/model.ts`
  (`buildReportModel` optional 4th parameter, redacting step/hook/run-hook/
  earlier-attempt messages and text attachment bodies), `src/render/chunks.ts`
  (`viewOptions.redactPaths === true`), `src/stream.ts` (constructor validation
  and facts/summary coherence). Preserve default output bytes equal to the
  measured pre-change baseline, raw envelopes, attachment bytes/counts and all
  existing call signatures. Make tasks 1.2 report/summary/CI tests green
  without touching `src/display-path.ts`, `src/render/report-client.ts`, CSS or
  catalogs.
- [x] 2.3 Implement CLI flag, email option and help:
  `src/cli/args.ts` (`--redact-paths` boolean), `src/cli/options.ts`
  (`CliOptions.redactPaths`, set only when true), `src/cli/plan.ts`
  (`CliPlan.redactPaths` only when true), `src/cli/execute.ts` (forward to
  `generateOptions`, summary-only `summarizeRunFromResolved`, and
  `emailOptions`), `src/cli.ts` help line, and `src/email.ts`
  (`EmailOptions.redactPaths` JSDoc/validation and `failureSnippet` redaction
  after sanitize/collapse and before the 200-code-point cap). Keep
  `--capabilities` unchanged and rejects the flag; keep compat shim unchanged.
  Make tasks 1.2 email/CI, 1.3 and 1.4 CLI/help tests green.

## 3. Documentation, ledger and docs tests

- [x] 3.1 Update user/security docs: `SECURITY.md` (Producer payload default
  raw + opt-in `--redact-paths`; exact path-only scope, replacement token,
  limits/secrets/OCR/relative/URL exclusions; email snippet opt-in redaction),
  `docs/LIMITATIONS.md` (Producer payload row now opt-in; Email summary row no
  longer says no redaction mode; Display URI B-068 wording),
  `docs/EMAIL.md` (`--email-errors` + `--redact-paths`/`EmailOptions.redactPaths`,
  default unredacted, scope/limits, options table, privacy section),
  `docs/CI.md` (replace "Messages are not redacted" with default-raw/opt-in
  path-redaction and no secret redaction; index body note),
  `docs/PLAYWRIGHT-JSON.md` (stdout/stderr and error text with the option),
  `README.md` (privacy/limits, email snippet mention), `docs/CHANGELOG.md`
  (0.10.0 Unreleased Added/Security entry), `docs/BACKLOG.md` (resolve B-068
  with change reference, default/evidence/limits, trigger status). Keep
  existing docs pins green or update only intentional wording in the focused
  docs test; do not remove required sentences still pinned by tests.
- [x] 3.2 Update agent/architecture docs: `docs/AGENT-INTERFACE.md` (options
  table/API types/CLI examples/CI/email/defaults; capabilities modifier note;
  `--redact-paths` API rules and default; removal of stale "not redacted"
  claims), `docs/AGENT-SNIPPET.md`, `llms.txt`, `docs/ARCHITECTURE.md`
  (display-path and email/CI flow, new internal redaction seam),
  `docs/PRODUCT.md`, `DESIGN.md`, `docs/COMPATIBILITY.md`,
  `docs/I18N.md` (redaction is locale-independent, no new keys).
  Add/update focused docs tests, including the capabilities-example equality
  check staying green. Run all docs tests.

## 4. Byte, parity, build and ratchet pins

- [x] 4.1 Verify default bytes and re-pin intentional pins. Record the measured
  pre-change baseline at implementation start (after `email-metadata`):
  `report.sha256`, declaration/dist/tarball counts, manifest/public hashes,
  client/CSS hashes, bundle sizes. Run `npm run build` and verify default
  report HTML/JSON/CI/email/PDF/history/manifest/index bytes, `report.sha256`,
  characterization/golden/chunk hashes, `CLIENT_SCRIPT`/`REPORT_CSS` hashes,
  locale catalogs and capability output equal that measured baseline and are
  not re-pinned. Re-pin only intentional changes: `--help` and bare usage rows
  in `test/cli/cli-equivalence.test.ts` (measured UTF-8 bytes/SHA-256;
  capabilities/version rows equal baseline); declaration/parity pins in
  `test/fixtures/build/parity.json`, `test/tooling/build-parity.test.ts`
  (measured baseline counts plus one new declaration/dist/tarball entry for
  `src/report/redact-text.ts`, new/changed declaration hashes, manifest hash,
  measured bundle `preChangeBytes` and +2% ceilings; report sha equals the
  measured baseline), `test/report/display-uri-hardening-s9.test.ts` parity
  counts/manifest prefix/ceilings, and `test/tooling/report-surfaces.test.ts`
  only if `dist/index.d.ts` bytes actually changed. Run
  `npm run parity:update -- "--baseline=opt-in path redaction over email metadata on 0.9.2 release on 0.9.0 baseline 2b57000"`
  through npm (never direct on Windows; keep `2b57000`/`0.9.0` tokens).
  Confirm capabilities pins in `test/cli/capabilities.test.ts` (add rejection
  case only), `test/cli/cli-attachment-roots.test.ts` (add/keep omission
  check), `test/docs/pdf-format-docs-s17.test.ts`,
  `test/docs/pdf-header-docs-s18.test.ts` and
  `test/docs/agent-interface-docs.test.ts` equal the measured pre-change
  baseline. Confirm no new files were added under `test/fixtures/` and no
  fixture inputs were edited; `test/fixtures/build/parity.json` is the only
  intentional edit under `test/fixtures/`, re-pinned in task 4.1 (172-fixture
  pin preserved). Record measured sizes/hashes and default-byte evidence in
  the change directory. Run `npm run hygiene` (size ratchet; new module/test
  under thresholds, no root allowlist change) and `npm run package:check`.
- [x] 4.2 Add browser/print/PDF checks (e2e): add focused browser coverage
  (for example `test/e2e/redact-paths.spec.ts`, flat file under `test/e2e/`)
  generating a synthetic-path report from inline test input or a temporary
  directory (no new `test/fixtures/` files) with and without `--redact-paths`
  on
  Chromium, Firefox and WebKit: visible error/attachment text, search over
  `data-search` (synthetic user/path query finds raw text without flag and no
  match after redaction; display URI still searchable), clipboard copy-failure
  and copy-log via the shared clipboard stub contain redacted text, static/
  no-JS report shows redacted text with no copy buttons, print output hides no
  content and keeps redacted text, and 320 px/200 % text layout is unchanged.
  Run focused e2e and then the full `npm run test:e2e` gate.

## 5. Host, performance and review evidence

- [x] 5.1 Measure and record host/drop-in validation and performance:
  exercise the packed/built CLI on the pinned host rows 1–5 inputs (or an
  explicit written approved exception per `docs/DROP-IN-VALIDATION.md`): with
  default options, outputs match the measured pre-change baseline bytes at
  implementation time (after `email-metadata`) where expected; with
  `--redact-paths`, report/JSON/CI/email-errors contain no synthetic home/
  absolute paths from producer text while display URIs, names, counts and
  structured fields stay unchanged. Record host, pins and results in
  `docs/DROP-IN-VALIDATION.md` and this change's evidence. Include the
  linear/perf guard evidence for long prose/log/attachment input and many
  tokens (no backtracking, bounded time/memory), plus bundle growth figures.
- [x] 5.2 Independent blind review and fix loop: after the gate is green,
  spawn SCR (spec compliance, every criterion tested), CR (correctness,
  security, edge cases), DAR (docs/agent readability), STR (module/test
  health), SEC (path privacy, XSS/escaping, no network), CMP (user-facing
  report feature parity); include PSA if `AGENT-SNIPPET.md`/`llms.txt` changed
  and PCA for the new scanner/bundle change. Reviewers get only spec + diff.
  Fix every blocker/low finding via a separate fixer (or record a backlog
  decision with trigger), re-run reviews if required, and do not archive,
  tag, stage, publish or close issues without maintainer approval.

## 6. Final gate and handover

- [x] 6.1 Final gate: run `openspec validate opt-in-path-redaction --strict`
  (zero warnings), `openspec validate --specs` (clean), `npm run hygiene`,
  `npm run check` (i18n check, assets, typecheck, lint, knip, format, build,
  coverage), `npm run test:e2e` and `npm run package:check`. Record exact
  commands, pass counts, measured hashes/sizes, default-byte comparison,
  host-row result/exception and review outcomes in this change directory
  (for example `gate-evidence.md` or task notes). Commit each logical slice
  with a conventional prefix referencing B-068/this change; no `Co-authored-by`
  trailer, generated artifacts or personal paths. Hand over with the branch
  ready for coordinator merge/archive approval.
