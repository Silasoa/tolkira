# Tasks

Sequence: all six 0.11.0 pin-changing changes run strictly sequentially in the
canonical order `pdf-paper-size` -> `pdf-footer-text` -> `pdf-size-warning` ->
`pdf-os-sandbox` -> `tagged-pdf` -> `email-default-wrap` (this change last;
independent surfaces but shared parity bundle pins), never concurrent. All
pin-changing changes are sequential; shared parity/bundle/help/doc pin files
are single-writer; rebase on all landed siblings before implementation and
archive, and measure the pre-change baseline on that tree. Values from the
0.10.0 release quoted in `design.md` are inspection hints only; implementation
records its own measured pre-change and post-change values.

Sequence and status: tasks 1.1–5.2 are complete, ticked and committed — prep
`42b3c05` (rebased on the measured pre-change baseline `ef5634e` in
`baseline-evidence.md`) recorded PIR/DXR PASS and maintainer approval 2027-01-01
(card `spec-approval-011`, "Alle 6 Specs freigeben (Empfohlen)"); implementation
`5fb7add`; docs/pins `8991deb`; test-only lint fix `314383a`; missed email pin
`7187904`; gate, DROP-IN validation and task ticks `439cf1d`. Blind review
round 1: SCR/CR/UXR/ILA/CMP/SEC/STR PASS; DAR FAIL on stale change-artifact
status text only; fixer round in the local commit after `439cf1d` (recorded in
`evidence.md`), re-review pending. Tasks 5.3 (blind review closeout) and 5.4
(final verification and handover) remain open for the coordinator; merge, tag,
stage, archive, publish and closeout follow only after explicit approval and the
0.11.0 release closeout. Workers commit locally only; never post, push, close,
archive, tag, stage or publish without coordinator direction, and never add
`Co-authored-by`, model names or secrets. Code, comments, tests, docs and
commits are English.

Execution discipline: one vertical slice in a TDD pair (TDD-Red writes failing
acceptance/edge tests from this spec, then Implementer makes them green without
weakening, skipping or deleting a Red test and adds missing tests). Each slice
ends with a working end-to-end change and a local commit using explicit path
staging after `npm run hygiene`. No new dependencies, no refactors, no report
shell/CSS/PDF changes. No task edits `openspec/specs/**` or archives this
change; the coordinator handles archive after approval. Single-owner sequential
files: `src/email.ts`, `test/fixtures/build/parity.json`,
`test/tooling/build-parity.test.ts`, `test/report/display-uri-hardening-s9.test.ts`
and the email pin files in 4.1; never run two writers on them at once.

## 1. Pre-implementation baseline, review and spec approval

- [x] 1.1 Record the measured pre-change baseline in
  `openspec/changes/email-default-wrap/baseline-evidence.md` (max 2 h): exact
  starting commit/clean tree (all prior siblings landed), default-email
  bytes/SHA for the S15 screenshot and eight-failure summaries, S16 fixture,
  redaction synthetic default and errors-default emails, and emails that render
  a non-empty metadata block (en/de, fixture/summary with non-empty entries and
  pinned clock/options); bundle sizes/ceilings and
  `test/fixtures/build/parity.json` values (report SHA-256, declaration
  manifest/public hashes, counts, baseline label); `--capabilities`, `--help`,
  `--version`, client script/report CSS hashes. Also record the B-099
  reproduction baseline (German metadata-free default email at 320 px/200 %
  under deterministic DejaVu-like wide metrics, via a temporary diagnostic
  outside the repo, with the later Red run confirming the same failure on all
  three engines). Verify no production or test edits yet. Note that no remote
  tracking issue exists for B-099 (Issue column `—`); IR review and a remote
  issue are optional, so the coordinator may open one after IR or record the
  no-remote decision in change evidence.
- [x] 1.2 Run PIR + DXR as two blind parallel reviewers over `proposal.md`,
  these spec deltas and `design.md`; record findings/resolutions and verdicts
  in `openspec/changes/email-default-wrap/pir-dxr-evidence.md` (max 2 h).
  Blockers return to the spec before any code. Verify
  `openspec validate email-default-wrap --strict` exits 0 with zero warnings.
- [x] 1.3 Coordinator presents the B-099 trigger activation decision and
  records explicit maintainer spec approval in
  `openspec/changes/email-default-wrap/pir-dxr-evidence.md` (max 1 h): approve
  fixing B-099 now in the next batch/version with the intentional +27 B
  metadata-free/off/empty default-email change and measured re-pins, emails
  rendering a non-empty metadata block byte-identical. No production code
  before this approval; if declined, keep B-099 open and stop this change.

## 2. TDD-Red (tests only, no production code)

- [x] 2.1 Add focused browser coverage in `test/e2e/email-wrap.spec.ts` (keep
  existing `email.spec.ts`/`email-metadata.spec.ts` within soft budgets; max
  2 h): generate the German metadata-free default email with existing
  `writeEmail` and `fixtures/i18n/german-testdata.json` (`--locale de`, no
  `--email-meta`); open at 320x900, inject deterministic wide/DejaVu-like
  metrics (`*{font-family:'DejaVu Sans','Courier New',monospace !important}`)
  before doubling each element's computed font size once (200 % text). Primary
  assertions that must discriminate pre-fix: failed-section h2 computes
  `overflow-wrap:anywhere`; the word `Fehlgeschlagene` makes a word-internal
  break (a Range over the word spans at least two lines / line rects, not just
  wrapping at the space; heading multi-line height alone is not sufficient);
  document horizontal overflow `scrollWidth - innerWidth <= 1`; heading stays
  inside card/viewport; title/heading/failed scenario/counts/report note
  visible; no scripts/links/images/extra resources. Also add a metadata-
  rendering (non-empty block) German/English wide-metric 200 % case and a
  metadata-off/empty case that stay within bounds and have one shared rule.
  Run `npx playwright test test/e2e/email-wrap.spec.ts` and record pre-fix
  failure on Chromium, Firefox and WebKit (measured overflow px per engine and
  word-break evidence) in `openspec/changes/email-default-wrap/red-run.md`. No
  engine skip; if a host fallback needs extra tracking, adjust only the
  injected test style and record it, never weaken assertions.
- [x] 2.2 Add `test/email/email-wrap.test.ts` covering the API/rendering
  contract before implementation (max 2 h): matrix for en and de, metadata
  absent/false/`includeMetadata: true` with entries/`includeMetadata: true`
  with empty or omitted entries, and failed run, all-passed run (no failed
  rows/no-failure line) and empty run with zero scenarios (no failed section,
  no h2): the `<style>` block contains exactly one
  `h2{overflow-wrap:anywhere}` occurrence in every case, no inline
  `overflow-wrap` is added to any h2, no second/conflicting h2 wrap rule
  exists, the empty run has no h2 while carrying exactly one rule, the
  all-passed run keeps exactly one rule without a conflicting rule, and output
  rendering a non-empty metadata block has no duplicate rule; default,
  metadata-off, `--meta`-without-`--email-meta` and absent/empty metadata
  renders equal each other for the same summary/options/clock; render with a
  non-empty metadata block equals the measured pre-change SHA captured in 1.1
  (invariant for en/de representative cases); default metadata-free output
  differs from its measured baseline only by the added
  `h2{overflow-wrap:anywhere}\n` line (27 B expected, measured at
  implementation); metadata/failed heading text and content stay
  visible/unchanged, no script/link/image/external font. Run
  `npx vitest run test/email/email-wrap.test.ts` and record RED.
- [x] 2.3 Add docs guard assertions (in a small new docs test or the focused
  wrap test) for updated B-099 resolution, shared failed-heading wrap wording,
  `docs/PRODUCT.md` (option-relative byte wording, shared 27 B rule in every
  email, rendered-metadata byte identity, shared failed-heading wrap),
  intentional default-email byte delta and preserved archive links; keep the
  existing guard-required `/unchanged|identical|same/i` + "byte(s)" tokens near
  `--email-limit`/`--email-errors` satisfied; do not weaken existing
  `test/docs/email-errors-docs-s16.test.ts`,
  `test/docs/email-limit-docs-s15.test.ts` or
  `test/docs/email-metadata-docs.test.ts` assertions. Verify focused RED.
- [x] 2.4 Confirm the new tests fail for the intended missing behavior (not
  setup/type errors); record commands, counts, pre-fix overflow measurements
  and hygiene checks (`npx oxfmt --check`, `npx tsc --noEmit`, `npm run
  hygiene`, no production/package/lockfile diff) in `red-run.md`. Leave test
  edits uncommitted for the implementer; do not change existing pins yet.

## 3. Implement the vertical slice (TDD-GREEN)

- [x] 3.1 In `src/email.ts`, remove the conditional `metadataStyle` local and
  its comment; place `h2{overflow-wrap:anywhere}\n` in the shared base
  `<style>` block immediately before `</style>` (same position as the previous
  conditional append) per design D1 (max 2 h). No markup, catalog, option,
  script, link, font or other output change. Verify
  `npx vitest run test/email/email-wrap.test.ts` green, the measured baseline
  SHA of a rendered non-empty metadata-block email stays identical, default
  metadata-free/off/empty email size delta is exactly +27 B, and
  `npx playwright test test/e2e/email-wrap.spec.ts` passes on Chromium, Firefox
  and WebKit. Confirm existing default-email pin failures are only the expected
  +27 B drift (deferred to 4.1); verify report/summary/CI/client/CSS/catalog
  files unchanged.
- [x] 3.2 Run the existing email suites
  (`npx vitest run test/email test/cli/email-metadata-cli.test.ts
  test/cli/email-limit-cli-s15.test.ts test/cli/email-errors-cli-s16.test.ts
  test/cli/cli-email.test.ts`) and focused e2e (`email.spec.ts`,
  `email-metadata.spec.ts`, `email-wrap.spec.ts`); confirm only the known
  default-email pin drift in 4.1 remains and no assertion was weakened; verify
  emails rendering a non-empty metadata block stay green on all engines and
  metadata-off/empty emails equal the new default output. Commit the vertical
  slice locally after `npm run hygiene` (conventional message referencing
  `email-default-wrap`/B-099); no push, no trailers.

## 4. Measured re-pins, parity and docs

- [x] 4.1 Re-pin default-email byte/SHA pins with measured values only (max
  2 h):
  - `test/email/email-limit-s15.test.ts`,
    `test/email/email-errors-s16.test.ts`,
    `test/email/email-metadata.test.ts`,
    `test/email/redact-paths-email.test.ts`,
    `test/cli/email-limit-cli-s15.test.ts`,
    `test/cli/email-errors-cli-s16.test.ts`,
    `test/cli/email-metadata-cli.test.ts`.
  - Expected every metadata-free, metadata-off or empty/omitted-metadata
    email size is measured baseline +27 B and its SHA measured from the real
    render (equal to the new default output); rendered non-empty
    metadata-block baseline SHA invariant stays equal. Inspect diffs to prove
    the only HTML change is the added rule line; update stale test
    titles/comments claiming 0.8.0 identity where now false without weakening
    assertions. Run the focused email/CLI tests green.
- [x] 4.2 Guarded build-parity re-pin (max 2 h): after `npm run build`, record
  measured pre/post values and run
  `npm run parity:update -- "--baseline=<label>"` via npm with a baseline label
  that keeps the asserted `0.9.0`/`2b57000` tokens (never invoke the script
  directly on Windows). Inspect `test/fixtures/build/parity.json` diff: only
  `baseline` and measured `dist/cli.js`/`dist/index.js`
  `preChangeBytes`/standard +2 % `ceilingBytes` may change; compat, report
  SHA-256, declaration hashes/manifest, counts and public hashes must equal the
  measured baseline or stop. Update `test/tooling/build-parity.test.ts`
  `expectedPreChangeBytes` (and comment if needed),
  `test/report/display-uri-hardening-s9.test.ts` bundle ceilings, and current
  measured bundle-size notes in `DESIGN.md`/`docs/ARCHITECTURE.md` only. Verify
  `npx vitest run test/tooling/build-parity.test.ts
  test/report/display-uri-hardening-s9.test.ts
  test/tooling/report-surfaces.test.ts` green.
- [x] 4.3 Documentation and backlog (Implementer/DAR; max 2 h):
  - `docs/BACKLOG.md`: move B-099 to Resolved with a dated entry naming
    `email-default-wrap` and evidence links; remove the open row and trigger
    note; keep archive links and historical records intact.
  - `docs/EMAIL.md`: state the failed-section heading wraps anywhere in every
    email via the shared base style rule, update the stale default-byte
    "byte-identical to 0.8.0" claims for email-limit/email-errors to "adds no
    bytes / unchanged relative to the default email (the shared 27 B heading
    rule is in every email)" and keep existing guard phrases; update
    mail-client limits/browser preview wording if needed.
  - `docs/PRODUCT.md`: replace default-byte-unchanged/off-with-unchanged-bytes
    wording and the missing wrap claim with option-relative byte wording
    ("adds no bytes / unchanged relative to the default email"), the shared
    27 B rule in every email, rendered-metadata byte identity and the shared
    failed-heading wrap.
  - `docs/AGENT-INTERFACE.md`, `README.md`, `docs/LIMITATIONS.md`,
    `docs/AGENT-SNIPPET.md`, `llms.txt`, `docs/README.md`, `GLOSSARY.md`,
    `docs/adr` (only canonical current-doc surfaces where stale claims exist;
    exclude historical CHANGELOG sections and `docs/research/**`): same
    wrap-scope and default-byte/0.8.0 corrections; preserve option
    byte-unchanged wording with the required `/unchanged|identical|same/i` +
    "byte(s)" tokens near `--email-limit`/`--email-errors` (LIMITATIONS Email
    summary row: shared heading wrap in every email, 320 px/200 % wide-metric
    browser check).
  - `DESIGN.md` and `docs/ARCHITECTURE.md`: email summary section records the
    shared `h2{overflow-wrap:anywhere}` base rule, failed-section heading
    wraps anywhere, 27-byte default-email delta for metadata-free/off/empty
    emails, rendered non-empty metadata-block byte identity, and measured
    bundle values.
  - `docs/CHANGELOG.md` `[Unreleased]` entry: B-099 fix, intentional
    metadata-free/off/empty default-email +27 B (measured), emails rendering a
    non-empty metadata block byte-identical, no flag/catalog/API/schema change.
    Do not rewrite the released 0.10.0 section or archived evidence; preserve
    archive links.
  - `docs/DROP-IN-VALIDATION.md`: append the new dated email host-row section
    after 5.2 (not here); docs here keep existing guard-required phrases.
  - Run docs tests (`npx vitest run test/docs/`) and `npm run format:check`;
    fix stale assertions only to the new approved behavior, never weaken
    guards.
- [x] 4.4 Commit re-pin/docs locally after `npm run hygiene`; explicit path
  staging including `parity.json` and generated files only if measured; no
  push.

## 5. Gate, host validation, reviews and handover

- [x] 5.1 Full local gate in the foreground (max 2 h): run `npm run hygiene`,
  `npm run check`, `npm run test:e2e` (Chromium, Firefox, WebKit at
  320/390/768/1024/1440 px plus 320 px at 200 % text) and `npm run
  package:check`; record commands/results in
  `openspec/changes/email-default-wrap/gate-evidence.md`: new e2e test count,
  measured metadata-free/off/empty default email bytes (+27 B, equal to the
  new default output) vs rendered non-empty metadata-block email bytes (0 B),
  bundle sizes and ceilings, parity counts/unchanged report SHA/declarations/
  capabilities/help/version/client CSS hashes, zero skipped new tests. Verify
  `openspec validate email-default-wrap --strict` exits 0 with zero warnings
  and `openspec validate --specs` adds no warnings/failures.
- [x] 5.2 DROP-IN validation and CMP (max 2 h): because email output changes,
  run the required email checks across the five pinned host rows in
  `docs/DROP-IN-VALIDATION.md` (rows 1-5, seven input variants per the 0.10.0
  matrix including row 1 group-mode plus story, row 2 JSON/Messages, row 3
  Playwright, row 4 Surefire directory and row 5 Cucumber-JVM; built
  `dist/cli.js` on reused pinned host inputs; record host/pin/result, evidence
  root not committed): metadata-free default emails +27 B vs 0.10.0 reference
  with byte-diff proof after removing the added rule line; emails rendering a
  non-empty metadata block byte-identical to 0.10.0 references; metadata-off or
  empty metadata emails equal the new default output; report/JSON/CI/email
  without metadata unchanged otherwise; German default email at 320 px/200 %
  with wide-metric browser smoke wraps with no overflow; record a new dated
  section in `docs/DROP-IN-VALIDATION.md` + change evidence. Run CMP parity
  comparison per `docs/agents/review.md` in this order: official Cucumber HTML
  formatter first (no email artifact), then Allure 3 mail, MCHR, classic
  cucumber-html-reporter, Playwright; no regression/new gap; record findings;
  file any durable follow-up per issue-tracker rules.
- [ ] 5.3 Blind review batch (coordinator; max 2 h): spawn independent
  reviewers over spec + diff: SCR, CR, DAR, STR required plus triggered UXR
  (320 px/200 % email wrap all engines), ILA (en/de heading wrap, no copy/
  catalog change), CMP (user-facing email parity), SEC (inline static CSS only,
  no script/link/asset/font/network, escaping unchanged). Record in
  `review-evidence.md` that PCA is not triggered: single static 27-byte rule in
  an existing template string, no hot path, streaming or large-report impact,
  default email growth bounded to +27 B (or run PCA if requested). A failing
  review spawns a separate fixer (not the implementer) and the coordinator
  re-runs the gate and re-reviews until all PASS; record verdicts and finding
  dispositions in `review-evidence.md`; every finding is fixed, filed or
  recorded in `docs/BACKLOG.md`.
- [ ] 5.4 Final verification and handover (coordinator; max 1 h): confirm
  `openspec validate email-default-wrap --strict` zero warnings,
  `openspec validate --specs` no new warnings, `npm run hygiene`, `npm run
  check`, `npm run test:e2e` and `npm run package:check` green, no pin/guard/
  cap weakened, emails rendering a non-empty metadata block byte-identical,
  metadata-free/off/empty emails equal the new default output, only intended
  CSS rule/default byte/pin changes, archive links preserved, no dependency/
  flag/catalog/schema change. Update B-099 evidence/resolved entry and tracking
  issue only if one exists (remote issue optional); prepare approval packet;
  never close/archive/tag/stage/publish without explicit user approval. Archive
  and next-version release decisions stay with the coordinator and maintainer.
