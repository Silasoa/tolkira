# Tasks — Tolkira 0.9.0 Focus Bundle

Each task is a small vertical slice (about 2 hours or less). D1–D10 and D10b
were decided by the user on 2026-12-19 and D11 on 2026-12-22 (no D1–D13 design
decision remains open). On 2026-12-22 the user also approved the two formerly
pending action gates: B-097 golden-fixture CodeQL alert dismissals (#24–#33/
#35–#36) as `used in tests` after S23 test-code fixes were verified post-push
(done: S23 completed and verified 2026-12-22; 12 alerts dismissed and read
back), and GitHub immutable releases in S20 after release-workflow
asset-before-publish ordering/read-back verification (executed by the
coordinator on 2026-12-23, GET `{"enabled":true,"enforced_by_owner":false}`,
new releases only). S20 and S28 maintained status (2026-12-24 — release
completed): Tolkira **0.9.0 is released and verified** on npm and GitHub
(tag `v0.9.0` on `045cf601ae330984a7d1301d047f3d99b291ca12`, annotated tag
object `a0e0f819251c93138cfdc6fe4827f6fe14f7cdcd`; `npm latest` = `0.9.0`;
GitHub Release `v0.9.0` published and `isImmutable: true`). All tasks 21.1–21.5
and S28 §29 (29.1–29.7, including 29.4 review/CI closeout and 29.6/29.7
source-map tarball exclusion) are complete: S28 passed PIR/DXR and maintainer
spec approval on 2026-12-24 (contract commits `5d36caa`/`57f383a`/`53d046a`),
29.6/29.7 blind reviews (SCR, CR, DAR after fix, PCA) all PASS on
`9b7a709`/`9b16a8b`/`045cf60`, pre-tag CI run `51490234198` on `045cf60` is
green (9/9 jobs incl. `e2e-macos`), release workflow run `51494298067`
completed `success` on attempt 2, task 21.5 post-approval online and offline
`gh attestation verify` PASSed for both tarball and SBOM, and meta-issue #38
is closed. Earlier dated 2026-12-22/2026-12-23 pending-status snapshots in
task notes below stay historical as recorded. PIR and DXR blind
reviews of the S22/S23/S20 contract additions PASSed on 2026-12-22 (contract
4d53117, clarifications aad9f9d); the S24/S25 contract additions PASSed PIR +
DXR re-review on 2026-12-22 (PIR on `529e357`, DXR on `2beeba1`). The S26/S27
contract additions (user 2026-12-22 audit trigger, D12) PASSed focused PIR +
DXR re-review on 2026-12-22 (contract `5fa3fbd`, fixer `8ca46ff`; PIR and DXR
re-review PASS on `8ca46ff`). No production
code starts before PIR + DXR
are green and the slice has failing tests written by the TDD-Red worker. The
implementer
makes those tests green without deleting, skipping or loosening them and adds
missing tests. Task IDs are labels: execution order runs §23 (S22) and §24
(S23) after S12 and before §21 (S20), §25 (S24) after S14 (`be8ae5c`) and
before §21 (S20), §26 (S25) after S24 (shared files/pins; no parallel S24/S25)
and before §21 (S20), §27 (S26) sequentially after S25 and before §21 (S20),
and §28 (S27, local dev tooling, not an S20 dependency) independently/parallel
with S26 on disjoint files; §21 waits for S21–S26 and S28 (§29) before tag/release approval.
Task IDs 27.1/27.2 belong to S26 (section §27); S27 (section §28) uses task IDs
28.1/28.2 — do not confuse section/task numbers with slice labels. Section
§29 = slice S28 (pre-tag hardening, dependency security refresh and ledger
closure; user scope approved 2026-12-23) with task IDs 29.1–29.7 and runs
after S20-C (21.3 completed on `a32fd56`, CI `51439630530` green) and before
explicit 0.9.0 tag/release approval (all executed on 2026-12-24; 21.5 completed post-approval on 2026-12-24). Historical 2026-12-19 token-scope records in §0/§10/§11 remain as recorded;
D11/S20 task 21.4 updates the current contract to allow job-scoped
`id-token: write` additionally in the release `attest` job and
`attestations: write` (plus upstream-verified optional `artifact-metadata:
write`) only there.
Each slice ends with docs/snippet updates, its review set, its gate and one or
more conventional commits referencing this change. Workers never tag, stage,
publish, close issues or archive. Checkbox items are ticked as slices complete.

## 0. Approval, pre-implementation reviews and baseline evidence

- [x] 0.1 Record the user's 2026-12-19 decisions D1–D10 and D10b in
  `proposal.md`/`design.md` (all choices fixed, no remaining open decisions):
  schema-2 additive details, six-status exit-3 CLI-only gate, CI
  source/sanitisation/alignment, baseline lists/filter with conditional assets,
  index links requested manifest and is a sole output/baseline surface, additive
  manifest/capabilities/history, hardening + S21, CodeQL advanced configuration
  + public-publishing Scorecard with no weekly cron, approved token scopes
  (`id-token: write` only release publish and Scorecard analysis job;
  `NPM_TOKEN` only release publish), product-win subset, B-076 only/B-070
  deferred/local release prep, and approved IR-reviewed meta-issue filing.
  Recorded in 37e325b. No code before this.
- [x] 0.2 Run PIR + DXR blind over `proposal.md`, all `specs/` deltas,
  `design.md` and these tasks; fold blockers into the spec before code. Confirm
  slice order/ownership, schema v2 additive (D1 chosen), and cross-spec contract
  fixes including approved token scopes (`id-token: write` only release publish
  and Scorecard analysis job; `NPM_TOKEN` only release publish).
  Done: initial blockers fixed; final PIR and DXR re-checks PASS on 2026-12-19
  after the cross-spec MODIFIED fixes (release token scopes, `--index` output/
  baseline surfaces, source-line details exception, GitHub annotation
  sanitisation); strict validation clean.
- [x] 0.3 Capture pre-0.9.0 baseline fixtures/evidence on the reference host:
  default report characterization/golden hashes, default JSON summary bytes for
  representative fixtures, CI GitHub/Azure/Markdown bytes, manifest/capabilities/
  help hashes, email/history bytes, existing declaration/build-parity pins,
  workflow test inventory and current workflow token/permission pins
  (`NPM_TOKEN` release publish only; before S11 `id-token: write` release
  publish only). Store no local paths or generated artifacts.
  Done: captured 2026-12-19 at 37e325b (read-only, tree clean, no generated
  artifacts).
- [x] 0.4 File one GitHub meta-issue with the slice checklist before code
  starts (user approved 2026-12-19, D10b); the checklist records the chosen
  token scopes (`id-token: write` only release publish and Scorecard analysis
  job; `NPM_TOKEN` only release publish). Run independent IR review per
  `docs/agents/review.md` (real/durable work, one coherent change,
  agent-actionable body, public-safe with no sensitive internals) **before
  posting**; fix blockers, post only the IR-approved issue, and reference it
  in slice commits. Do not post without the recorded approval.
  Done: filed as #38 after IR PASS (2026-12-19); slice commits reference #38.

D11 note (2026-12-22): S22, S23 and the S20 release-attest token scope are
recorded in §23/§24 and §21.4/§21.5; PIR and DXR blind reviews of these
S22/S23/S20 contract additions PASSed on 2026-12-22 (contract 4d53117,
clarifications aad9f9d). Historical 0.1/0.2/10.x/11.x records stay as recorded,
with the alert inventory narrowed below to CodeQL 32 vs separate Scorecard
code-scanning #37–#47. The 2026-12-22 user approvals for B-097 dismissals
(executed in S23 on 2026-12-22 after test-code fixes/verification; 12 alerts
dismissed and read back) and immutable-release enablement (pending in S20
after release-workflow asset-before-publish ordering/read-back verification)
close the former pending-approval gates. Immutable-release enablement was
executed on 2026-12-23 after ordering/read-back verification (`enabled: true`,
new releases only), S20-A, S20-B and S20-C task 21.3 landed locally on 2026-12-23,
and post-approval live verification (21.5) subsequently completed with PASS on
2026-12-24 (S23 and S22 completed and verified 2026-12-22).

S24/S25 note (2026-12-22): a user report found that deselecting the `Failed`
status filter hides failed scenario rows but leaves the server-rendered
`#incident` panel visible (same root cause for search/tag/status/preset); a
user clarification then asked for the incident panel to be collapsible
(default expanded, toggle button, static/no-JS/print expanded). S24 (§25) and
S25 (§26) are small client/report slices added to this contract with actual
sequence S14 (`be8ae5c`) -> S24 -> S25 (no parallel S24/S25); both run before
§21 (S20), and §21 waits for S21, S22, S23, S24, S25 and S26. They share sequential
ownership of `src/render/report-client.ts`, generated
`src/render/client-bundle.ts`, `test/e2e/incident.spec.ts`, i18n locales/
catalogs (`src/i18n/locales/en.json`, `de.json`, generated
`src/i18n/catalogs.ts`), docs (`DESIGN.md`, `GLOSSARY.md`,
`docs/ARCHITECTURE.md`, `docs/I18N.md`, `docs/BACKLOG.md`,
`docs/DROP-IN-VALIDATION.md`), parity fixtures/tests and S25's `report.css`/
generated `styles.ts`; S24 runs first, S25 extends the same files/pins next.
On 2026-12-22 the user approved raising the client-script budget from 16,000 B
to 17,000 B (`scripts/build-search.mjs` `MAX_BYTES` and deliberate `< 17_000`
pins; `CLIENT_SCRIPT` was 15,812 B at S14, S24 landed at 15,977 B (+165 B),
S24+S25 candidate +754 B -> 16,566 B). The S26 review fix later raised the cap
stepwise to 17,500 B with deliberate `< 17_500` pins in
`test/client-bundle.test.ts`, `test/incident-collapse-s25.test.ts`,
`test/render-baseline-filter.test.ts` and `test/render-print.test.ts`. The
2026-12-22 user-approved 0.9.0 bundle ceilings were `dist/cli.js` 487,500 B and
`dist/index.js` 416,800 B (compat unchanged 18,715/306 B), covering
S14/S24/S25; update the parity fixture/ceilings intentionally with those
values and record measured sizes. S15 interleaved after S25 (email cap landed
`d7cee72`/`1e3af01`), and S16 after S15 (email error snippets); under the
recorded 2026-12-22 lead budget decision S16 measured 488,957/416,901 B,
compacted to 488,794/416,770 B, and raised only `dist/cli.js` stepwise to
489,500 B while keeping `dist/index.js` at 416,800 B, compat 18,715/306 B and
the 17,000 B client cap. The historical post-S17 measured sizes were
`dist/cli.js` 489,823/490,500 B (677 B headroom), `dist/index.js`
416,989/417,500 B (511 B headroom), compat 18,696/18,715 B and 300/306 B
(19/6 B), with `CLIENT_SCRIPT` 16,604/17,000 B (396 B); the S17 ceilings were
raised stepwise from 489,500/416,800 B under the recorded 2026-12-22 lead
budget decision after reuse/compaction (before 489,830/416,996 B). S18 then
measured 491,908/418,095 B (compacted 491,892/418,079 B, historical) and raised
both ceilings stepwise to 493,000/419,000 B. S19 then measured the pre-S26
baseline `dist/cli.js` 492,132/493,000 B (868 B headroom), `dist/index.js`
418,319/419,000 B (681 B headroom), compat 18,696/300 B under 18,715/306 B
ceilings (19/6 B) and `CLIENT_SCRIPT` 16,604/17,000 B (396 B). S26
implementation measured 16,995/17,000 B client (5 B; +391 B over S25), `dist/cli.js`
492,539/493,000 B (461 B) and `dist/index.js` 418,726/419,000 B (274 B); the
S26 review fix (pre-CI-fix history) measured `CLIENT_SCRIPT` 16,999/17,500 B
(501 B; +4 B; +395 B over S25, cap raised stepwise under the recorded
2026-12-22 lead budget decision and fresh 2026-12-22 public-safe market
comparison: no equal/superset peer; qualified smallest feature-rich single-file
report on tested fixtures), with bundles `dist/cli.js` 492,611/493,000 B
(389 B headroom) and `dist/index.js` 418,798/419,000 B (202 B headroom),
compat 18,696/300 B unchanged under 18,715/306 B ceilings (19/6 B); no bundle
ceiling was changed. The post-S26 CI overflow fix (`26c2a3b`, 2026-12-23,
historical/pre-hardening) added +23 B shared `REPORT_CSS` (`.triageCounts`
wrapping, 45,979 B) and measured cli 492,634/493,000 B (366 B), index
418,821/419,000 B (179 B), client 16,999 B, compat/ceilings unchanged. Post-S26
CSS hardening (current final, issue #38) adds +95 B shared `REPORT_CSS`
(46,074 B, SHA-256 `45e90718…`: `.triage h2`/`.triageLead` wrapping,
shrinkable `.triageStatus` and `.triageScenarios a` column), measuring cli
492,729/493,000 B (271 B), index 418,916/419,000 B (84 B), client
16,999/17,500 B (501 B), compat 18,696/300 B under unchanged 18,715/306 B
ceilings, no ceiling changed (also in §27 and `s26-evidence.md`). The recorded
decision allows stepwise
`dist/cli.js` raises (index only on measured overrun) after reuse/compaction
with measured before/after sizes and the comparison documented in
`docs/BACKLOG.md`/design/tasks/evidence and the parity fixture updated
explicitly; ceilings are never changed silently, compat stays unchanged, and
the 17,500 B client cap still stops/reports if exceeded. S24/S25 contract
additions PASSed PIR + DXR re-review on 2026-12-22 (PIR on `529e357`, DXR on
`2beeba1`).

**Core CI-Gate + Agent-Modell (S1–S6)**

## 1. S1 — Opt-in extended run model (`--details`)

- [x] 1.1 TDD-Red: add acceptance/edge tests for `--details` summary key order
  and default byte-identity, Messages/legacy/Playwright/JUnit source line/column
  rules (no invented line, display URI only), rules/real backgrounds vs legacy
  synthetic, retries/flaky proxy, skipped-attachment warning, environment/CI
  revision (safe URL, remote/buildNumber omitted), timestamps, API
  `SummaryOptions.details` parity, invalid/no-eligible-surface exit 2, manifest
  optional failure locations, deterministic bytes and baseline-reader
  compatibility. Record Red failures.
  Done: Red record in `red-run-s1.md`; fixer regression tests cover empty
  backgrounds/rules, hostile metadata/URLs/timestamps/source URIs, label caps,
  unsafe locations, multi-envelope timestamps, Playwright retry absence and
  typed `SummaryOptions`/`ReportSummary` checks (details below).
- [x] 1.2 Implement the shared details projection, API types/options and CLI
  `--details` validation (approved contract requires `--json`, `--ci`,
  `--manifest` or `--index`; S1 accepts the first three and S5 adds the
  `--index` flag, while the validator error string keeps naming all four),
  plus manifest failure locations; keep all default paths byte-identical. Add
  fixtures for Messages/Playwright/legacy/JUnit and hostile metadata/URI cases;
  update type/declaration pins intentionally after approval.
  Done: shared pure helpers in `src/report/index-run.ts` (safe timestamps/
  integers, sanitized/de-homed metadata, CI projection, labels/backgrounds,
  rule lookups, earlier attempts, flaky count) drive both summary and model;
  `SummaryEnvironment`/`SummaryCi` exported; manifest failure locations;
  default summary/manifest/CI/email/history bytes unchanged and report hash
  `d941cd76…` unchanged. Declaration/public/manifest pins updated; 0.8.0 bundle
  ceilings kept (cli 423054/431515, index 370611/378023; current builds fit).
  Fixer regression coverage recorded in `red-run-s1.md`.
- [x] 1.3 Update `docs/AGENT-INTERFACE.md` schema/examples/API, CLI help/usage
  and capability notes, `docs/ARCHITECTURE.md`/`LIMITATIONS.md` where affected;
  pin docs/key order in tests. Run focused tests, `npm run hygiene`, and include
  docs/agent-interface pins. Review set: SCR, CR, DAR, STR, SEC (+ advisory PCA
  on large-summary cost); commit S1.
  Done: `docs/AGENT-INTERFACE.md` details/API/environment/examples, `docs/CI.md`
  warning scope, `docs/ARCHITECTURE.md` option types, `docs/LIMITATIONS.md`,
  Playwright/Cucumber/Compatibility/Glossary metadata claims, `docs/BACKLOG.md`
  partial triggers and docs key-order/flaky-example pins updated; help and docs
  no longer advertise unimplemented `--index` (S1 validator error wording kept
  for the Red contract; S5 owns adding the flag and positive test). Gate:
  `npm run check` green (126 files, 2584 passed, 47 skipped; lint/type/dead/
  format/build/coverage clean).

## 2. S2 — `--fail-on` CI gate

- [x] 2.1 TDD-Red: add CLI/unit tests for status grammar (valid six-status
  subsets/canonical order; reject empty, duplicate, whitespace, uppercase,
  unknown, `passed`), trigger decision table (each status, mixed statuses,
  unexecuted rows, hook-only failure matching `failed` and not `unknown`,
  zero-executed/no-hook `unknown`, multiple matched statuses canonical order),
  exit 3 after all outputs, exit 0 default, precedence 2/1/3/0, stdout purity
  for `--json`/`--ci`, stderr gate line, optional manifest `gate` block and
  default manifest byte-identity. Pin CI docs examples.
  Done: Red record in `red-run-s2.md` (2 files, 47 tests: 45 failed, 2 passing
  default guards on 2026-12-19); fixer added regression pins for the 0.9 snippet
  floor, complete exit-code list and exit-3 stdout/stderr note, default exit-0
  caveat, sanitized/capped invalid `--fail-on` values, manifest-gate naming and
  combined `--baseline` + `--fail-on`.
- [x] 2.2 Implement parse/plan/execute gate evaluation and manifest alignment;
  update `--help`, capabilities/docs exit code example, `docs/CI.md`/
  `AGENT-INTERFACE.md` pinned examples and the `docs/AGENT-SNIPPET.md` exit-code/
  gate text so the snippet never carries an incomplete exit-code list; run
  focused tests and hygiene. Review set: SCR, CR, DAR, STR, SEC, PSA; commit S2.
  Done: `--fail-on` parse/plan/execute gate evaluation and optional manifest
  `gate` alignment; `--help`, capabilities/docs exit-code example and
  `AGENT-INTERFACE.md`/`CI.md`/`AGENT-SNIPPET.md` pinned examples; fixer
  corrected DAR/PSA findings (0.9 snippet floor, non-manifest-only byte
  identity, README/llms/EMAIL/ARCHITECTURE/GLOSSARY/LIMITATIONS/COMPATIBILITY
  gate claims, spec/design/proposal consistency); SEC/SCR/CR/STR PASS, DAR/PSA
  fixed. Gate: `npm run check` green (128 files, 2637 passed, 47 skipped;
  lint/type/dead/format/build/coverage clean), `npm run package:check`,
  `npm run hygiene` and strict OpenSpec validation green; report hash
  `d941cd76…` unchanged; bundles cli 433292 B (ceiling 448437, headroom 15145),
  index 377999 B (ceiling 392847, headroom 14848).

## 3. S3 — Source-aware CI annotations, `--ci generic`, detail Markdown lines

- [x] 3.1 TDD-Red: add unit tests for GitHub location properties (file/line/col
  order, absent line/URI fallback, no-details byte identity, display-URI
  best-effort file caveat), property/message escaping, ANSI/OSC/bidi/C0-C1
  sanitisation except CR/LF escaped as `%0D`/`%0A` (U+2028/U+2029/U+0085 as
  `%0A`), `::`/newline injection, caps and surrogate-safe truncation; generic
  format lines/caps/omitted/summary/empty/run-failed/single-scenario, stdout
  ownership and `--ci-out` rejection; hostile fixtures for both; Markdown
  `Warnings:`/`Retries:` lines with singular/plural only under details.
  Done: Red record in `red-run-s3.md` (4 files, 45 tests: 42 failed, 3 passing
  guards on 2026-12-19); fixer added regression coverage for linear
  unterminated C1 string-introducer scanning (100k U+009D), malformed CSI
  astral-character surrogate safety, U+061C/U+200E/U+200F bidi controls,
  Warnings-before-Retries order, capability rejections for `--details`/`--ci
  generic`, section-scoped/stale-wording docs guards and shared hostile/hook-only
  fixtures.
- [x] 3.2 Implement shared sanitisation/escaping, GitHub source properties,
  `--ci generic` parser/plan/format, capabilities/docs/help and Markdown detail
  lines; update `docs/CI.md` (including the report-relative/de-homed display URI
  `file=` best-effort caveat), `AGENT-INTERFACE.md` and pinned examples; update
  ordinary CI bytes only for the intentional GitHub control sanitisation. Run
  focused tests and hygiene. Review set: SCR, CR, DAR, STR, SEC; commit S3.
  Done: shared `src/text.ts` escape bounds/CSI/bidi helpers, GitHub source
  properties, `--ci generic`, Markdown `Warnings:`/`Retries:` lines, help,
  capabilities and docs/snippet/backlog updates; fixer resolved SEC/STR/CR/DAR
  findings (linear scanner, generic row skip before location/identity, bidi/CSI
  hardening, helper/fixture dedupe, stale doc/pin fixes and 5 restored en
  dashes). Gate: `npm run check` green (133 files, 2698 passed, 47 skipped;
  lint/type/dead/format/build/coverage clean), `npm run package:check`,
  `openspec validate ci-gate-agent-model --strict` and `npm run hygiene` green;
  report hash `d941cd76…` unchanged; bundles cli 439931 B (ceiling 448437,
  headroom 8506), index 378802 B (ceiling 392847, headroom 14045); intentional
  pins: `--help`/bare usage 2593 B + sha256, `dist/text.d.ts`,
  `dist/validation.d.ts`, `dist/report/index-run.d.ts` and declaration manifest
  sha256 (re-review moved `positiveInteger` to `src/validation.ts` and bounded
  the ANSI renderer scan).

## 4. S4 — Baseline named lists + report change filter (B-050)

- [x] 4.1 TDD-Red: add matcher/unit tests for `baseline.newFailures`/`fixed`
  arrays (membership, current statuses, keys, 50 cap, sort order incl.
  `#1.2`/`#1.10`/missing example/URI ties, old/new baseline compatibility, no
  baseline bytes); Markdown CI named lists/caps/inert escaping/injection and
  no-baseline bytes; HTML panel list/cap/escaped/static/print/German/no-baseline
  bytes; filter enum/URL state/AND interaction/empty groups/live count/static
  omission/conditional asset payload and no-baseline client/CSS byte identity;
  pin conditional baseline CSS/script byte ceilings as asset-size evidence.
  Done: Red record in `red-run-s4.md` (4 new files, 38 tests: 30 failed, 8
  passed; one intentional baseline key-order re-pin failed; Chromium e2e 9
  failed, 1 passed); fixer pass added the Red corrections/4.2 re-pins note.
- [x] 4.2 Implement summary arrays, Markdown lists, panel lists/catalog keys
  and localized headings; implement the conditional baseline filter CSS/script
  and toolbar control without changing the shared default client bundle or
  no-baseline report bytes. Add fixtures/e2e at 320 px/200% and static/print.
  Done: summary arrays, Markdown lists with honest 50-entry JSON cap note, panel
  lists/catalog keys and localized headings; conditional baseline CSS/typed
  script and localized change filter with URL state, AND integration, hidden
  empty groups/triage/sources/search note and opened matching features; shared
  default client bundle/CSS and no-baseline bytes unchanged; e2e covers filter
  semantics, URL sync, keyboard/focus, 320 px/200%, print and German at
  320 px/200%. S4 fixer resolved review findings A–D. Docs updated; task 4.3
  and host rows 1–5 remain pending for the separate host worker [historical
  time-of-implementation note from S4 4.2; 4.3 completed below].
- [x] 4.3 Update `docs/AGENT-INTERFACE.md`, `CI.md`, `ARCHITECTURE.md`,
  `LIMITATIONS.md`, `I18N.md` (new baseline/filter keys), README examples and
  help/version pins as needed. Run focused tests, browser e2e and host rows 1–5
  (or record written user-approved exception). Review set: SCR, CR, DAR, STR,
  SEC, UXR, ILA, CMP, PCA (checkpoint asset-size evidence); commit S4.
  Done: docs updated in the S4 fixer passes; Red `6401a72` (38 tests: 30 failed,
  8 passed; Chromium e2e 9 failed, 1 passed), implementation `d4b37e6`, fixer
  `1c0800c` resolving findings A-D, follow-up fixer `ce384e2` (baseline print
  fragmentation rules and docs pins) and budget `8a9a05e`; host/docs handoff
  `8aeca73`. On final code `8a9a05e`, `npm run check` passed (139 files / 2,750
  passed / 47 skipped, 95.57 % statements) and `npm run test:e2e` passed (560
  passed / 10 skipped on Chromium, Firefox and WebKit). Asset evidence:
  `CLIENT_SCRIPT` 15,812 B (SHA-256 `3dbc7eba...`, unchanged, <16,000 B),
  `REPORT_CSS` 45,310 B (`576d69fc...`, unchanged), `BASELINE_CSS` 1,350 B
  (`adb86407...`, print rules) + `BASELINE_SCRIPT` 3,133 B = 4,483 B (ceilings
  6,000/6,000/12,000 B); bundles `dist/cli.js` 447,595 B (ceiling 456,898,
  user-approved +8 % in `8a9a05e`) and `dist/index.js` 385,009 B (ceiling
  400,259). Packed final S4 build `tolkira-0.8.0.tgz` (779,434 B, 100 entries,
  SHA-256
  `5E35519C95F432DD77CE1BFC618BA2FC7B564EA89A0711BCD5BE5A6906DAA56A`,
  version literal `0.8.0`, HEAD `8a9a05e`) clean-installed in a temp tool
  (17 packages, no repo link) reran all five required host rows on the reused
  pinned inputs: all no-baseline outputs are byte-identical to the 0.8.0
  artifacts; baseline-present schema-2 arrays/caps, HTML panel named lists and
  localized filter, Markdown CI sections/caps, static script/toolbar omission,
  CSP integrity and Chromium smoke at 1440/390/320@200% pass. Baseline HTML and
  static baseline HTML are +83 B from the inline print CSS; Chromium print
  emulation verified panel `break-inside: auto`, list rows `avoid`, hidden
  topbar/toolbar and no print overflow, while summaries/CI bytes are unchanged
  from the `1c0800c` run. Recorded in `docs/DROP-IN-VALIDATION.md`; B-050
  resolved in `docs/BACKLOG.md`. Residual: host suites and Maven/Docker not
  rerun; actual PDF/email and German baseline host variants not rerun
  (fixture/e2e gate covers); email baseline depth remains deferred per design
  4.4.

## 5. S5 — Markdown artifact index (B-077) — after S3/S4/S6

Ordering note (lead decision 2026-12-20): S5 landed after S3/S4 and before the
documented S6 prerequisite. S6 then ran immediately next and re-verified the S5
index/CI body tests (`test/cli-index.test.ts`, `test/cli-index-paths.test.ts`,
`test/index-docs.test.ts`) against the aligned labels; no S5 test needed a
re-pin because those assertions compare live Markdown CI output.

- [x] 5.1 TDD-Red: add CLI/unit/path tests for `--index` output content (CI
  body for baseline/details/no-baseline, artifacts section, write-order list,
  planned manifest link to the requested manifest (D5 chosen), no-artifact
  sentence),
  RFC 3986 encoding of spaces/Unicode/`#`/`%`/parentheses, relative nested/`..`
  links, Windows/POSIX separators, cross-volume/absolute-relative rejection
  exit 2 before writes, collision/empty/input-dir checks, atomic write failure
  message/partial behavior, confirmations/stdout suppression, manifest `index`
  kind, index alone and index with JSON/CI/baseline/details, a positive
  `--details --index` run (S1 shipped the validator wording only), deterministic
  bytes.
  Done: Red record in `red-run-s5.md` (3 new files, 36 tests: 32 failed, 0
  passed, 4 platform-skipped on 2026-12-20; `1cba0a4`). The implementer
  corrected two Red expectations contradicting D5/design 4.5 in `e912e5b`
  (index lists a requested `--ci-out`; the manifest byte-identity loop excludes
  the additive manifest entry).
- [x] 5.2 Implement `--index` validation/planning, link builder/content,
  executor write order/error/confirmation, manifest/capabilities alignment; add
  `--index` to `src/cli/args.ts`, the details surface validation and planner
  collision/sole-output/baseline rules; update docs/help/AGENT-INTERFACE and
  fixtures. Run focused tests and hygiene.
  Review set: SCR, CR, DAR, STR, SEC; commit S5.
  Done: `--index` parser/planner/executor, RFC 3986 links and escaped labels,
  atomic `0600` write between `--ci-out` and the manifest, planned manifest
  link, manifest `index` kind, capabilities/help/docs/fixtures; Red `1cba0a4`,
  implementation `e912e5b` gate 142 files / 2,782 passed / 51 skipped. Fixer
  pass resolved S5 review findings (docs surface/order/collision alignment,
  scoped docs pins and live body example, history byte-identity pin, reported
  symlink skip, shared inline-Markdown helper and `writeIndexOutput`
  extraction): final `npm run check` green (142 files / 2,786 passed / 51
  skipped, 95.64% statements), `npm run package:check`,
  `openspec validate ci-gate-agent-model --strict` and `npm run hygiene`;
  report hash `d941cd76…` unchanged; bundles cli 452,231 B (ceiling 456,898,
  headroom 4,667), index 385,009 B (ceiling 400,259, headroom 15,250), compat
  ESM 18,367 B (ceiling 18,715); intentional pins: `--help` 2,701 B + sha256,
  `dist/text.d.ts` and declaration manifest sha256 (public declarations
  unchanged); no host rows required for S5 per design.

## 6. S6 — CI polish and history revision alignment — before S5

Ordering note (lead decision 2026-12-20): S5 landed before this documented
prerequisite. S6 then ran immediately next, re-verified the S5 index and CI
body tests (no re-pin needed), and is closed.

- [x] 6.1 TDD-Red: update CI label pins/tests for `Test time` and `scenarios
  with results` in Markdown/GitHub/Azure/generic, keeping counts/caps/truncation
  and default report/summary/email unchanged; add history reader/writer tests
  for optional `revision` (cap/preserve/old entries/unknown fields, reader
  rejects non-string/empty `""`/over-cap, hash/id changes only when revision
  present, shared `buildHistoryRun` and `generateReport({details:true,
  history})` parity, empty-after-trim/strip omitted, `--out --history --details`
  exit 2, default history bytes unchanged).
  Done: Red record in `red-run-s6.md` (`1b908a8`; 3 files, 52 tests: 46 failed,
  6 passed on 2026-12-20); fixer strengthened the doc/help/S5 pin coverage
  recorded in the addendum without weakening any Red test.
- [x] 6.2 Implement CI label wording (including generic summary) and history
  revision shared builder/validation; update `docs/CI.md`, `AGENT-INTERFACE.md`
  history schema/examples and help note that `--details`+`--history` requires a
  machine/CI surface. Run focused tests and hygiene. Review set: SCR, CR, DAR,
  STR, SEC; commit S6.
  Done: `src/ci.ts` aligned labels (`Test time`, `scenarios with results`) and
  `src/history.ts` shared entry builder/optional sanitized `revision`
  validation in `269db2d`; help note, `AGENT-INTERFACE.md`, `CI.md` and
  supporting docs updated. Fixer pass resolved DAR/SEC/STR/SCR/CR findings
  (docs revision surfaces and 0.9 floors, scoped docs pins and stale-label
  guards, stale CI-unchanged claims, Red addendum, BACKLOG resolutions;
  SCR/CR/SEC/STR PASS). Gate: `npm run check` green (145 files / 2,838 passed /
  51 skipped), `npm run package:check`,
  `openspec validate ci-gate-agent-model --strict` and `npm run hygiene`;
  report hash `d941cd76…` unchanged; bundles cli 453,174 B (ceiling 456,898,
  headroom 3,724), index 385,805 B (ceiling 400,259, headroom 14,454); S5
  index/CI tests re-verified green; no e2e/host rows required for S6.

**Acute hardening fixes (S7–S9)**

## 7. S7 — B-078 bounded logo reader

- [x] 7.1 TDD-Red: add tests/fixtures for exact 2 MB logo acceptance, 2 MB+1
  rejection, growth/read-cap behavior, directory/missing/unreadable, POSIX
  FIFO/device (skip cleanly on unsupported platforms), symlink swap, unsupported
  extension/mismatched magic, valid PNG/JPEG/GIF/WebP/SVG unchanged data URI,
  CLI exit 2 before input parsing/no partial output, and SVG ReDoS adversarial
  prefixes (`<!--`/`-->`/`<?xml`/unterminated text) with bounded-time/iteration
  regression evidence.
  Done: Red record in `red-run-s7.md` (Red `a3ff570`, 5 test-side files, 82
  tests: 14 failed, 62 passed, 6 skipped on Windows on 2026-12-20); fixer
  regression rows for DOCTYPE internal subsets/quoted `>`/nested brackets and
  malformed/unterminated forms (direct + CLI), ENOENT `code`, POSIX socket
  clean failure, and fake-handle signature/reset hardening; final S7 suites 5
  files / 96 tests (89 passed, 7 skipped on Windows).
- [x] 7.2 Implement single-handle non-blocking open/fstat/regular-file check,
  bounded `MAX_LOGO_BYTES + 1` read loop, linear/backtracking-free SVG prefix
  scanner (CodeQL alert #1) and close; preserve existing error messages where
  pinned and document the non-regular error; record the Focus Bundle S7 override
  of B-078's dedicated-change note in slice/backlog evidence. Update
  `SECURITY.md`/`LIMITATIONS.md`/ARCHITECTURE where needed; record host smoke or
  written exception. Run focused tests/hygiene. Review set: SCR, CR, DAR, STR,
  SEC, PCA (ReDoS/perf evidence); commit S7.
  Done: `src/cli/logo.ts` single-handle `O_RDONLY | O_NONBLOCK` open, `fstat`,
  bounded `MAX_LOGO_BYTES + 1` read loop, linear SVG scanner with DOCTYPE
  quote/internal-subset tracking, handle close and errno-preserving ENOENT
  rewrap in `1b85718`; fixer resolved review findings (DOCTYPE regression,
  socket docs narrowed + POSIX socket test, errno properties,
  AGENT-INTERFACE 0.9 floor/non-regular error, LIMITATIONS date/parsed wording,
  CodeQL alert #1 verified fixed remotely `state: fixed` on `refs/heads/main`
  updated 2026-12-20T02:33:19Z). Red `a3ff570`, implementation `1b85718`, final
  S7 fixer tree on that base; review set SCR/STR/SEC/PCA PASS, DAR/CR findings
  fixed. Gate: `npm run check` green (150 files / 2,927 passed / 58 skipped,
  95.64% statements), `npm run package:check` (100 entries), strict OpenSpec
  validation and `npm run hygiene` clean; report hash `d941cd76…` and logo pin
  `fdd6b83c…` unchanged; bundles `dist/cli.js` 455,742 B (as-run +8% ceiling
  456,898, headroom 1,156) and `dist/index.js` 385,805 B (as-run +8% ceiling
  400,259, headroom 14,454) at `7c83f92`, later raised to +10% ceilings
  465,359/407,672 by `42e062f`; compat ESM 18,367 B / CJS 300 B; pins
  unchanged. Host smoke row 1/2 on packed `tolkira-0.8.0.tgz` 791,045 B, 100
  entries, SHA-256
  `A4646C3D56E5FCC2A0B9D85A24E293DAA755E3F1C7539D6801E56CE7EA16711E` recorded
  in `docs/DROP-IN-VALIDATION.md`; B-078 override recorded in
  `docs/BACKLOG.md`; POSIX-only rows covered by POSIX CI tests.

## 8. S8 — B-069 featureless Messages grouping

- [x] 8.1 TDD-Red: add a featureless Messages fixture (passed/failed scenarios,
  tags, same/different URIs, missing URI) asserting one synthetic feature row
  in HTML and JSON, failed scenario visible, counts.features/scenario.feature
  agree, exception-first order, matrix/tag overview/triage/incident/anchors
  consistent, no duplicate rows, multiple featureless sources deterministic;
  pin normal fixture bytes unchanged and document feature fallback migration.
  Done: Red `b8ba71f`, implementation `93c156d`, fixer passes `1eeaa5f` and
  second-round fixer `2173cd4` resolving every
  SEC/STR/UXR/CMP/CR/DAR finding without weakening Red tests or default bytes:
  shared `featurelessSource`/`featureForPickle`/`featureDocumentUris`/
  `featureNameForPickle` (missing,
  empty or whitespace-only real feature names and featureless rows use the same
  display-URI/`Feature` fallback across model heading, detail meta, summary and
  baseline identity; first feature document wins for a duplicate URI, last
  definition for a duplicate scenario id), HTML feature/matrix source-label and
  triage tooltip dedupe, localized `(unnamed)`/`(unbenannt)` `report.unnamedScenario`
  fallback with raw summary names, accepted duplicate label limit +
  synthetic-name-cap decision in `BACKLOG.md`, CMP/I18N/doc/floor rewrites,
  strong per-doc/DROP-IN/change-doc pins, helper cleanup/dedupe and expanded
  three-engine e2e (mixed ordering, counts, empty URI, static, de 320px/200%).
  Gate on final code `2173cd4`: `npm run check` green (153 files / 2,963 passed
  / 58 skipped, 95.68 % statements; typecheck/lint/knip/format/build),
  `npm run test:e2e` green (569 passed / 10 skipped on Chromium, Firefox and
  WebKit), `npm run package:check` (100 entries), `openspec validate
  ci-gate-agent-model --strict` and `npm run hygiene` green. Default report
  hash `d941cd76…` unchanged; ordinary real-feature inputs byte-identical;
  intentional pin moves: internal `dist/report/index-run.d.ts` (e1e12032…),
  `dist/render/format.d.ts` (2c76d2c6…), `dist/i18n/catalogs.d.ts`
  (034026e7…) and declaration manifest `e63e5a2b…`; public declarations,
  compat bundles and report pin unchanged. Bundles `dist/cli.js` 458,389 B
  (ceiling 465,359, headroom 6,970) and `dist/index.js` 388,454 B (ceiling
  407,672, headroom 19,218).
  Third-round fixer `7f65b6b` resolved the remaining DAR/CR findings without
  weakening Red tests or default bytes: real-feature fallback URI resolves from
  the feature document across heading, detail, summary and baseline identity
  even for mixed-URI pickles; whitespace-only scenario names emit the rendered
  localized fallback in inline copy metadata; both S8 delta specs were
  corrected and guarded; the hostile synthetic fixture pins >2,000-character
  retention; migration notes and GLOSSARY/proposal/tasks wording cover
  blank-named real-feature baselines and precedence. Final gate on `7f65b6b`:
  `npm run check` green (153 files / 2,967 passed / 58 skipped, 95.68 %
  statements; typecheck/lint/knip/format/build), `npm run test:e2e` green (572
  passed / 10 skipped on Chromium, Firefox and WebKit), `npm run package:check`
  (100 entries), `openspec validate ci-gate-agent-model --strict` and
  `npm run hygiene` green. Default report hash `d941cd76…` unchanged; ordinary
  named real-feature inputs byte-identical. New intentional build pins vs
  `2173cd4`: internal `dist/report/index-run.d.ts` (`f3c1e8f2…`) and declaration
  manifest (`98da55b3…`); public declarations/compat unchanged. Bundles
  `dist/cli.js` 459,101 B (ceiling 465,359, headroom 6,258) and
  `dist/index.js` 389,166 B (ceiling 407,672, headroom 18,506).
  Fourth-round fixer `560db59` resolved the remaining Low CMP/DAR/STR/UXR
  findings with docs/specs/tests-only changes (no `src/` change): the
  display-URI requirement/scenario qualify ordinary named real-feature byte
  identity and split name equality from bytes, `report-rendering` adds the
  empty/whitespace-only scenario-name fallback requirement, helper names/guards
  use `featureDocumentUris`/`featureNameForPickle`, and the e2e copy test targets
  a non-incident row in English and German. Gate on `560db59`: `npm run check`
  green (153 files / 2,967 passed / 58 skipped, 95.68 % statements), `npm run
  test:e2e` green (572 passed / 10 skipped on Chromium, Firefox and WebKit),
  `npm run package:check` (100 entries), `openspec validate ci-gate-agent-model
  --strict` and `npm run hygiene` green; default report hash `d941cd76…`, build
  pins and bundles `dist/cli.js` 459,101 B (ceiling 465,359, headroom 6,258) /
  `dist/index.js` 389,166 B (ceiling 407,672, headroom 18,506) unchanged. Host
  bytes/tarball evidence from `7f65b6b` remain valid (no `src/` change, no host
  re-run).
  Fifth-round fixer `6516e03` resolved the remaining Low CMP/DAR wording
  findings with docs/spec/test-only changes (no `src/` change; production code
  unchanged since `7f65b6b`): the `Named real feature byte exceptions` scenario
  now covers an empty or whitespace-only scenario name and the localized
  fallback surfaces, the docs guard pins the wording, and the fourth-round
  DROP-IN note records `560db59`'s docs-guard test change plus the evidence-only
  `0f8f040` docs/guard pins with the docs test re-run afterward. Gate on
  `6516e03`: `npm run check` green (153 files / 2,967 passed / 58 skipped,
  95.68 % statements), `openspec validate ci-gate-agent-model --strict` and
  `npm run hygiene` green; default report hash `d941cd76…`, build pins and
  bundles unchanged; host bytes/tarball evidence from `7f65b6b` remain valid (no
  `src/` change, no host re-run).
  Sixth-round fixer `1c2fefb` corrected the fourth-round guard-assertion count
  wording in `docs/DROP-IN-VALIDATION.md` and `red-run-s8.md` (`0f8f040` added
  11 guard assertions across 23 added test lines, not 23 guard assertions)
  with docs-only changes (no `src/` change; production code unchanged since
  `7f65b6b`); gate on `1c2fefb`: `npm run check` green (153 files / 2,967
  passed / 58 skipped, 95.68 % statements), `openspec validate
  ci-gate-agent-model --strict` and `npm run hygiene` green; default report
  hash `d941cd76…`, build pins and bundles unchanged; host bytes/tarball
  evidence from `7f65b6b` remain valid (no host re-run). Tasks 8.1 and 8.2
  remain ticked.
- [x] 8.2 Implement shared featureless key/fallback for model and summary,
  update docs/AGENT-INTERFACE/LIMITATIONS/report tests and e2e; document that old
  featureless baselines with `feature: ""` and blank-named real-feature
  baselines (`feature: ""`/whitespace) need re-baselining with 0.9.0; run
  browser check and required host rows 1–5 (or written exception). Review set:
  SCR, CR, DAR, STR, SEC, UXR, CMP; commit S8.
  Done: Red `b8ba71f`, implementation `93c156d`, fixer `1eeaa5f`, second-round
  fixer `2173cd4`; docs, tests, e2e and the old featureless/blank-named
  real-feature baseline migration note complete. Gate on final code `2173cd4`: `npm run check` passed
  (153 files / 2,963 passed / 58 skipped, 95.68 % statements), `npm run
  test:e2e` passed (569 passed / 10 skipped on Chromium, Firefox and WebKit),
  `npm run package:check` (100 entries), `openspec validate
  ci-gate-agent-model --strict` and `npm run hygiene` green. Intentional pins:
  internal `dist/report/index-run.d.ts` (`e1e12032...`),
  `dist/render/format.d.ts`, `dist/i18n/catalogs.d.ts` and declaration manifest
  `e63e5a2b...`; public declarations/compat unchanged; bundles `dist/cli.js`
  458,389 B (ceiling 465,359, headroom 6,970) and `dist/index.js` 388,454 B
  (ceiling 407,672, headroom 19,218). Packed final S8 build
  `tolkira-0.8.0.tgz` (797,155 B, 100 entries, SHA-256
  `4811CC7BC78DC1206699AA71183116CEB07843D0A91E8EF4F64DC13C03927C98`,
  version literal `0.8.0`, HEAD `1eeaa5f`) clean-installed in a temp tool
  (17 packages, no repo link) ran all five required host rows on the reused
  pinned real-feature inputs: 69 files compared with the S4 refreshed values,
  62 byte-identical; the 7 baseline Markdown CI bodies differ only by S6's
  `Duration` -> `Test time` label (+1 B, new hashes in
  `docs/DROP-IN-VALIDATION.md`), with no S8-induced change. Chromium smoke, CSP,
  filter/URL/live counts, print and no-overflow checks pass. Recorded in
  `docs/DROP-IN-VALIDATION.md`; B-069 host residual closed in
  `docs/BACKLOG.md`. Second-round fixer `2173cd4` re-ran all five host rows
  from a fresh packed `tolkira-0.8.0.tgz` on the same pinned real-feature
  inputs: `ROW 1 OK` through `ROW 5 OK`, all 69 host output files byte-identical
  to the `1eeaa5f` outputs (S4 comparison unchanged; default report hash
  `d941cd76...` unchanged); recorded in the `docs/DROP-IN-VALIDATION.md`
  addendum. Residual: host suites/Maven/Docker not rerun; actual PDF/email and
  German baseline host variants not rerun (featureless-specific browser
  coverage is fixture/e2e); browser smoke was not rerun for the byte-identical
  second-round addendum; email baseline depth remains deferred per design 4.4.
  Third-round fixer `7f65b6b` closed the remaining DAR/CR findings: the
  feature-document URI fallback, whitespace-only copy fallback, delta specs and
  docs guard, >2,000-character hostile fixture retention, blank-named
  real-feature baseline migration notes and GLOSSARY/proposal/tasks alignment.
  Final gate on `7f65b6b`: `npm run check` passed (153 files / 2,967 passed /
  58 skipped, 95.68 % statements), `npm run test:e2e` passed (572 passed / 10
  skipped on Chromium, Firefox and WebKit), `npm run package:check` (100
  entries), `openspec validate ci-gate-agent-model --strict` and
  `npm run hygiene` green; default report hash `d941cd76...` unchanged;
  intentional pin `dist/report/index-run.d.ts` `f3c1e8f2...` and manifest
  `98da55b3...`, public/compat unchanged; bundles `dist/cli.js` 459,101 B
  (ceiling 465,359, headroom 6,258) and `dist/index.js` 389,166 B (ceiling
  407,672, headroom 18,506). Packed final `tolkira-0.8.0.tgz` at `7f65b6b`
  (799,418 B, 100 entries, SHA-256 `C8AEB322...`) clean-installed in a
  temporary tool ran all five required host rows on the reused pinned
  real-feature inputs: `ROW 1 OK` through `ROW 5 OK`, all 69 host output files
  byte-identical to the `1eeaa5f` outputs; recorded in
  `docs/DROP-IN-VALIDATION.md` addendum. Fourth-round fixer `560db59` was
  docs/specs/tests-only (no production code): all remaining Low findings
  closed, default report hash `d941cd76...` and bundles/pins unchanged, host
  bytes/tarball evidence from `7f65b6b` remain valid, tasks 8.1 and 8.2 remain
  ticked.
  Fifth-round fixer `6516e03` was docs/spec/test-only (no `src/` change;
  production code unchanged since `7f65b6b`): both Low CMP/DAR wording findings
  closed, default report hash `d941cd76...` and bundles/pins unchanged, host
  bytes/tarball evidence from `7f65b6b` remain valid, tasks 8.1 and 8.2 remain
  ticked.
  Sixth-round fixer `1c2fefb` was docs-only (no `src/` change; production code
  unchanged since `7f65b6b`): the fourth-round guard-assertion count wording
  in `docs/DROP-IN-VALIDATION.md` and `red-run-s8.md` now reads 11 guard
  assertions (23 added test lines) for `0f8f040`; default report hash
  `d941cd76...` and bundles/pins unchanged, host bytes/tarball evidence from
  `7f65b6b` remain valid, tasks 8.1 and 8.2 remain ticked.

## 9. S9 — B-067 display-URI hardening

- [x] 9.1 TDD-Red: add fixtures/unit/CLI tests for double-encoded home names/
  separators, adjacent `home/home` pairs, Windows trailing dot/space home
  segments, encoded authority, `..` cancellation, malformed `%` segments
  (linear/time ceiling), idempotence, ordinary URI byte-identity, relative
  paths, empty display result, no user-name leak across HTML/summary/copy/CI,
  attachment/log bodies and compat raw URI unchanged.
  Done: Red record in `red-run-s9.md`; Red `70a59a4` added
  `test/fixtures/messages/display-uri-s9.ndjson` (+ README entry),
  `test/display-uri-s9.test.ts`, `test/display-uri-cli-s9.test.ts` and
  `test/display-uri-docs-s9.test.ts` (3 files, 81 tests: 42 failed, 39 passed;
  existing regression batch 13 files, 349 passed, 1 skipped; no production
  code, docs, config, generated artifact or existing test changed).
  Implementer verification: all 81 S9 tests green (74 + 5 + 2) without
  deleting, skipping or weakening any Red assertion.
  Fixer `1cc3878` added hardening regressions for encoded-backslash authority,
  invalid-UTF-8 partial freeze/resume, prefix/control trimming, encoded drive
  colons, trailing dot/space dot segments, emission/baseline idempotence,
  five-pass residual, observable UTF-8 authority and decoder-entering/home-like
  perf scaling in `test/display-uri-hardening-s9.test.ts`,
  `test/display-uri-perf-s9.test.ts` and `test/display-uri-utf8-s9.test.ts`;
  existing 89 S9 tests intact, S9 total 151/151 green.
  Second-round fixer `5a1358c` added regressions for literal tab/LF/CR and
  Cf/BOM/bidi/ANSI control removal inside scheme/home/drive, decoded-segment
  sanitization and control-only skipping with raw-slice preservation, bounded
  decoded-prefix classification for encoded scheme/root/drive/BOM/authority,
  nested `file:`/post-scheme whitespace, frozen/later-pass UTF-8 resume, and
  shared warmup/median timing plus 4 MB long-segment memory/perf ceilings;
  existing 151 S9 tests intact, S9 total 218/218 green.
  Third-round fixer added regressions for encoded leading authority
  separators/UNC/userinfo, non-BMP `Cf` removal, full decoded classification
  boundary (fits/straddles/beyond 65,536 raw units), encoded ANSI/OSC/CSI
  separator removal, decoded authority separator/`@` split, single-decoded
  five-pass authority residual, repeated literal/encoded `file:` and
  ignored-prefix scaling, `%FF`/`%C3` no-allocation and heap/arrayBuffers/
  external/RSS/post-GC memory ceilings; removed the duplicate home regex branch
  and the redundant idempotence loop per review; S9 total 285/285 green.
  Fourth-round fixer `4a25142` added 27
  boundary-preserving literal/percent-encoded
  ANSI/control separator regressions around `/` and `\` in home, `file:` and
  authority positions, encoded control/`Cf`/bidi/ANSI adjacency re-decode
  regressions (`%5C`/`%2F`/`%40` escapes), relative-path empty-`parts` invariant,
  tightened prefix scaling bound (20k/100k repeats, `*8+20`), pre-scan
  `U.decode` failure scaling/memory rows (`%E0%80%80`), 4 MB `%07` sanitizer
  memory row and 256-entry short raw-URI cache churn cap regression; S9 total
  312/312 green (`285` prior tests intact). Follow-up `681c8e4` added two
  repeated-escape home-token regressions and the corresponding docs pins; S9
  total 314/314 green (`312` prior tests intact).
- [x] 9.2 Implement bounded iterative percent decoder/segment mapping and
  canonical home rules with linear cost; update `docs/AGENT-INTERFACE.md`
  display-URI contract and `LIMITATIONS.md` (remaining edge classes + baseline
  re-baseline note for changed edge display URIs), perf test. Run focused tests,
  benchmark/perf check, browser/host rows 1–5 (or written exception). Review
  set: SCR, CR, DAR, STR, SEC, PCA; commit S9.
  Done so far: implementer `7960a93`/`3c30506`, fixer `1cc3878`,
  second-round fixer `5a1358c` and third-round fixer `6773729` hardened
  `src/display-path.ts`: URL-specific control removal normalizer, repeated
  `file:`/rest cleaning, sanitized decoded segments with raw display slices
  only, compact manual four-pass linear decoder with typed-array raw-start/end
  boundary maps/frozen flags, no-op pre-scan, shared fatal BOM-preserving
  TextDecoder and bounded 256-entry short raw-URI cache, frozen/resume invalid
  UTF-8, decoded authority/backslash separators/userinfo stripping, encoded
  drive colon,
  dot/`..` with trailing dot/space canonicalization and home-root protection,
  flat raw/kind segment arrays for kind-once home/drop/linear scaling,
  adjacent-home and Windows trailing-dot/space rules, and idempotent display
  emission. (The second-round fixer's bounded decoded+sanitized prefix of the
  first 65,536 raw code units for scheme/root/drive classification was
  superseded by the third-round fixer, which removed that window and
  classifies over the full decoded sanitized analysis text.) Docs updated in
  `AGENT-INTERFACE.md`, `LIMITATIONS.md`, `ARCHITECTURE.md`, `BACKLOG.md`
  B-067 resolution/decisions and this task.
  Gate on `5a1358c`: `npm run check` green (159 files / 3,185 passed / 58
  skipped, 95.81 % statements); `npm run test:e2e` green (572 passed / 10
  skipped on Chromium, Firefox and WebKit); `npm run package:check` (100
  entries), `openspec validate ci-gate-agent-model --strict` and `npm run
  hygiene` green. Default report hash `d941cd76…` unchanged; ordinary
  fixtures and public declarations unchanged; internal `dist/display-path.d.ts`
  comment pin changed (`24047463…`, manifest `7df01059…`) from the stale
  comment cleanup. Bundles `dist/cli.js` 465,068 B (ceiling 465,359, headroom
  291), `dist/index.js` 395,133 B (ceiling 407,672, headroom 12,539), compat
  ESM 18,466 B (ceiling 18,715, headroom 249) and CJS 300 B (ceiling 306,
  headroom 6). Perf/memory on this host (median/worst-case harness as recorded
  in BACKLOG): malformed `%ZZ/` 1/2/4/8 MB 54.3/108.0/215.1/438.1 ms (4 MB
  ceiling 1,000 ms); 4 MB decoder-entering >64-code-unit corpora `%C3%28/`
  151.1 ms, `%25/` 133.8 ms, `%C3%A9/` 388.6 ms, `%41/` 111.0 ms, mixed
  280.8 ms; 250k-`%` segment 1.8 ms, 250k-`%25` 25.0 ms; home-like `..`
  n=4k/8k/16k/32k/64k 0.6/1.0/1.5/2.4/4.0 ms; isolated 4 MB single `%25`
  heap +60.7/+11.6 MiB post-GC, max RSS 120.2 MiB; 4 MB single `%C3%28`
  +92.9/+11.6 MiB, max RSS 164.0 MiB; 3.5M-char short `%41/` +84.8/+3.5 MiB,
  max RSS 183.1 MiB. Third-round fixer rewrote `src/display-path.ts` around
  one global linear decode+sanitize view: one shared decoded representation/
  raw-offset map across classification, authority and segments (no second
  decode), single cursor repeated `file:` prefix consumption, full decoded
  sanitized classification (former 65,536 raw-unit window removed),
  code-point control/ANSI/OSC removal before segment splitting (non-BMP `Cf`
  pairs atomic), authority for every leading `//` with first-decoded-separator
  host split and userinfo stripped only from the host part, pre-scan requiring
  an actually decodable percent escape before allocating output, and the
  duplicate home regex branch and redundant idempotence loop removed; docs and
  pins aligned in `AGENT-INTERFACE.md`, `LIMITATIONS.md`, `ARCHITECTURE.md`,
  `BACKLOG.md`, `display-uri-docs-s9.test.ts` and this task. Gate on this
  fixer: `npm run check` green (159 files / 3,252 passed / 58 skipped, 95.76 %
  statements, 89.95 % branches, 97.2 % functions, 96.95 % lines; display-path
  97.36 % statements); `npm run test:e2e` green (572 passed / 10 skipped on
  Chromium, Firefox and WebKit); `npm run package:check` (100 entries), strict
  OpenSpec validation and `npm run hygiene` green. Default report hash
  `d941cd76…` unchanged; ordinary fixtures and public declarations unchanged;
  internal `dist/display-path.d.ts` pin unchanged (`24047463…`, manifest
  `7df01059…`). Bundles `dist/cli.js` 464,933 B (ceiling 465,359, headroom
  426), `dist/index.js` 394,998 B (ceiling 407,672, headroom 12,674), compat
  ESM 18,463 B (ceiling 18,715, headroom 252) and CJS 300 B (ceiling 306,
  headroom 6). Perf/memory on this host (Node 26.15.1): repeated literal
  `file:` 20k/100k 1.1/4.2 ms; encoded `%66ile:` 20k/100k 5.1/28.8 ms;
  `%07` ignored prefix 20k/80k 3.3/13.3 ms; `%20` ignored prefix 20k/80k
  2.8/9.4 ms; `%07` UNC authority prefix 3.5/9.4 ms; malformed `%ZZ/` 1/2/4/8
  MB 48.7/94.0/192.6/391.9 ms (4 MB ceiling 1,000 ms); 250k-`%` 2.5 ms; 4 MB
  decoder-entering >64-code-unit corpora `%C3%28/` 320.5 ms, `%25/` 326.9 ms,
  `%C3%A9/` 453.7 ms, `%41/` 361.8 ms, mixed `%C3%A9%C3%28/` 348.2 ms;
  isolated 4 MB single `%25` 122.1 ms heap +40.8/+4.0 MiB pre/post-GC,
  arrayBuffers +15.3/+0.0 MiB, external +15.3 MiB, RSS +47.7 MiB, max RSS
  100.4 MiB; 4 MB single `%C3%28` 180.0 ms heap +74.9/+4.0 MiB, arrayBuffers
  +15.3/+0.0 MiB, max RSS 142.0 MiB; 4 MB single `%FF`/`%C3` 53.9/67.4 ms,
  heap +7.9/+4.0 MiB, arrayBuffers +0.0/+0.0 MiB, max RSS 61.0 MiB each.
  Fourth-round fixer `4a25142` and follow-up `681c8e4` resolved SEC High leaks
  and PCA/STR/DAR lows in `src/display-path.ts`: analysis tracks raw
  start/end boundary maps and
  preserves a separator for a removed literal/decoded escape or control span
  containing `/` or `\` (while joined home tokens such as `ho<OSC>me` still
  match and a span reaching `@` before the next kept separator is dropped
  without inserting a separator so userinfo stays a unit, only in authority
  context and never path context), sanitizer removal
  clears frozen markers so newly adjacent `%XX` units (`%5C`/`%2F`/`%40`)
  decode on a later pass within the four-pass cap while invalid UTF-8 stays
  raw/literal on that pass (`%FF` stays opaque), relative analysis returns `parts: []`, and the 256-entry short
  raw-URI cache is documented and tested; repeated escape spans in one home
  token were handled by a bounded lookahead that the fifth-round fixer replaced
  with complete kept-token runs. Added 29
  regressions (literal/encoded boundary-preservation matrix including repeated
  escapes, control/`Cf`/bidi/ANSI adjacency recovery, relative parts invariant,
  tightened `*8+20` prefix scaling with 20k/100k repeats, `%E0%80%80` pre-scan
  failure perf/memory rows, 4 MB `%07` memory row and 20,000-URI cache churn
  cap) for S9 total 314/314 green; docs/pins updated. Gate on `681c8e4`:
  `npm run check` green (159 files / 3,281 passed / 58 skipped, 95.89 %
  statements, 90.0 % branches, 97.2 % functions, 97.01 % lines; display-path
  99.69 % statements, 96.42 % branches, 100 % functions, 99.64 % lines);
  `npm run test:e2e` green (572 passed / 10 skipped on Chromium, Firefox and
  WebKit); `npm run package:check` (100 entries), strict OpenSpec validation
  and `npm run hygiene` green. Default report hash `d941cd76…` unchanged;
  ordinary fixtures, public declarations and internal
  `dist/display-path.d.ts` pin unchanged (`24047463…`, manifest `7df01059…`).
  Bundles `dist/cli.js` 465,343 B (ceiling 465,359, headroom 16), `dist/index.js`
  395,408 B (ceiling 407,672, headroom 12,264), compat ESM 18,463 B (ceiling
  18,715, headroom 252) and CJS 300 B (ceiling 306, headroom 6). Perf/memory
  on this host (Node 26.15.1): literal `file:` 20k/100k prefix repeats
  (100k/500k raw chars) 1.3/4.2 ms; `%66ile:` 20k/100k repeats (120k/600k raw
  chars) 6.1/19.2 ms; `%07` ignored prefix 20k/100k repeats (60k/300k raw
  chars) 2.6/11.6 ms; `%20` ignored prefix 1.6/8.8 ms; `%07` UNC-authority
  prefix 1.8/9.9 ms; malformed `%ZZ/` 1/2/4/8 MB 16.5/29.2/93.1/214.0 ms
  (4 MB ceiling 1,000 ms); 250k-`%` 0.8 ms; 4 MB decoder-entering corpora
  >64 code units `%C3%28/` 171.7 ms, `%25/` 138.2 ms, `%C3%A9/` 413.1 ms,
  `%41/` 109.9 ms, mixed `%C3%A9%C3%28/` 315.1 ms, `%E0%80%80/` 1,293.9 ms;
  isolated 4 MB single `%25` 152.4 ms heap +40.8/+4.0 MiB, arrayBuffers
  +30.5/+0.0 MiB, external +30.6 MiB, RSS +52.5 MiB, max RSS 106.1 MiB; 4 MB
  single `%C3%28` 202.8 ms heap +74.9/+4.0 MiB, arrayBuffers +30.5/+0.0 MiB,
  max RSS 152.1 MiB; 4 MB single `%07` sanitizer control removal 186.5 ms heap
  +31.4/+4.0 MiB, arrayBuffers +40.7/+0.0 MiB, max RSS 153.7 MiB; 4 MB single
  `%E0%80%80` pre-scan failure 1,135.9 ms heap +8.6/+4.0 MiB, arrayBuffers
  +0.0/+0.0 MiB, max RSS 63.4 MiB; 4 MB single `%FF`/`%C3` 36.8/54.8 ms heap
  +7.9/+4.0 MiB, arrayBuffers +0.0/+0.0 MiB, max RSS 61.6/61.5 MiB.
  Fifth-round fixer `0698a6e` (budget commit `eeaa8d0`) replaced the bounded
  lookahead/sticky-home/raw-slice
  separator scheme with one linear complete kept-token precomputation,
  raw-start/end maps with
  wide/provisional flags, retained literal `vw` maps as the `dc` base,
  provisional re-evaluation across later decode passes, scheme/drive/
  localhost joins, authority-only `@` suppression and separator-run guards.
  Fixed all re-review High/Medium/Low findings without weakening the 314
  existing S9 tests; added 55 regressions (every re-review repro, adjacency
  and boundary matrices, HOME variants/case/trailing dot and non-BMP/bidi,
  `analyzePath` relative shape pin, tightened `%E0%80%80` memory ceilings/
  no-offset row, 4 MB escape-heavy and 32-OSC-span linear scaling/memory
  rows) for S9 total 369/369 green; docs and pins updated in
  `AGENT-INTERFACE.md`, `LIMITATIONS.md`, `ARCHITECTURE.md`, `BACKLOG.md`,
  `red-run-s9.md`, `display-uri-docs-s9.test.ts` and this task. Default report
  hash `d941cd76…`, ordinary fixtures and public declarations unchanged;
  internal `dist/display-path.d.ts` pin unchanged (`24047463…`, manifest
  `7df01059…`). Verification on this host: `npm run check` green (159/159
  files, 3,336 passed / 58 skipped) including build-parity after the
  user-approved one-time S9 step in `eeaa8d0` raised the `dist/cli.js` ceiling
  to 473,820 B (+12%); current `dist/cli.js` 470,322 B (headroom 3,498 B),
  `dist/index.js` 400,387 B (ceiling 407,672, headroom 7,285), compat ESM
  18,463 B (ceiling 18,715) and CJS 300 B (ceiling 306); `npm run test:e2e`
  ran 570 passed / 10 skipped plus 2 Firefox environment/teardown timeouts
  (no assertion failures) that both passed on targeted rerun (an earlier full
  run was 572 passed / 10 skipped) on Chromium, Firefox and WebKit;
  `npm run package:check` (100 entries, publint/attw good);
  `openspec validate ci-gate-agent-model --strict` green; `npm run hygiene`
  green. Further CLI growth needs byte reduction or a new explicit user
  approval. Isolated 4 MB rows (Node 26.15.1, fresh process, GC before/after):
  `%25` 134.5 ms heap +40.8/+4.1 MiB, arrayBuffers +30.5/+0.0 MiB, RSS
  +52.2 MiB; `%C3%28` 180.9 ms heap +80.7/+4.1 MiB, arrayBuffers
  +30.5/+0.0 MiB, RSS +108.9 MiB; `%07` 141.6 ms heap +40.8/+4.1 MiB,
  arrayBuffers +40.7/+0.0 MiB, RSS +52.4 MiB; `%E0%80%80` 1,116.2 ms heap
  +8.6/+4.1 MiB, arrayBuffers +0.0/+0.0 MiB, RSS +10.0 MiB; `%FF`/`%C3`
  36.1/49.0 ms heap +7.9/+4.1 MiB, arrayBuffers +0.0/+0.0 MiB; 4 MB
  `\x1b/\x07` repeats 119.8 ms heap +4.6/+4.1 MiB, arrayBuffers
  +30.5/+0.0 MiB, RSS +6.6 MiB; 4 MB `\x1b]0;foo/bar\x07` repeats 60.4 ms
  heap +4.5/+4.1 MiB, arrayBuffers +30.5/+15.3 MiB, RSS +6.2 MiB; 4 MB
  escape repeats timing 71.5-76.7 ms and 32 long 4 MB OSC spans 106.0 ms.
  Round 6 fixer `b243f4d` closed all six round-5 findings in `src/display-path.ts`:
  kept-`%HH` escape interior gaps join across the literal base and decode
  passes; compact synthetic-free base raw source with zero-width contributed
  separators and kept-boundary trimmed relative `path`/display edge slices;
  boundary/leading slash candidates retained and re-evaluated with per-escape
  multiplicity, single-separator `//` formation and existing-run guards;
  authority home-prefix join before the `@`/`localhost` exception; trailing
  `file:` whitespace; grouped equal candidate decisions fixing the multi-pass
  O(n²) shape; output-sized maps and compact separator emission lowering 4 MB
  memory. Added 128 regressions for S9 total 497/497 green (369 prior tests
  intact); docs legend/qualifiers/raw-slice wording/restored pins,
  `update-build-parity.mjs` ceiling comment and round-5 e2e accuracy updated.
  HEAD `f20bbd4` widened the `%E0%80%80` no-offset-map timing ceiling
  3000→5000 ms after a parallel-load 3160 ms flake (assertions and memory
  limits unchanged). Verification on this host: `npm run check` green (159/159
  files, 3,464 passed / 58 skipped; coverage 96.02 %/90.36 %/97.21 %/97.13 %;
  display-path 99.33 %/97.38 %/100 %/99.8 %); `npm run test:e2e` green this
  run (572 passed / 10 skipped on Chromium, Firefox and WebKit);
  `npm run package:check` (100 entries, publint/attw good);
  `openspec validate ci-gate-agent-model --strict`; `npm run hygiene`; default
  report hash `d941cd76` unchanged, ordinary fixtures/public declarations and
  internal `dist/display-path.d.ts` pin unchanged (`24047463`, manifest
  `7df01059`). Bundles `dist/cli.js` 472,245 B (ceiling 473,820, headroom
  1,575), `dist/index.js` 402,310 B (ceiling 407,672, headroom 5,362), compat
  ESM 18,463/18,715 B (headroom 252) and CJS 300/306 B (headroom 6). Isolated
  4 MB rows: separated spans 445.9 ms heap +33.5/+4.2 MiB, arrayBuffers
  +15.3/+0.0 MiB, RSS +113.1 MiB; OSC repeats 93.1 ms heap +14.6/+4.5 MiB,
  arrayBuffers +2.5/+0.0 MiB, RSS +29.4 MiB; 32 long OSC spans 89.4 ms heap
  +4.2/+4.4 MiB, arrayBuffers +0.0/+0.0 MiB, RSS +4.9 MiB; multi-pass shape
  2k/4k/8k/16k/32k 10.4/9.5/16.3/19.1/33.4 ms.
  Round 7 fixer `a650fcb` closed all six round-6 findings in `src/display-path.ts`:
  post-home user tokens drop atomically across contributed separators; lone
  ESC/C1-CSI/malformed escape prefixes no longer consume a `file:`/drive/
  home/Users token letter; raw/display/relative slices use trimmed kept spans
  excluding removed raw spans, dropped gaps and trimmed edge bytes; decoded
  contributed separators are zero-width too; leading candidates are guarded
  before schemes/drives and existing separator runs >=2; early decode returns
  clear frozen bits; residual four/five-pass percent encodings stay
  re-parse-stable from kept raw spans; PartObj variants removed; P/R
  preallocation and lazy escape bounds lowered memory/time. Added 127
  regressions for S9 total 624/624 green (five prior hardening expectations
  updated to secure outputs; all prior test cases kept). Tightened memory
  ceilings (separated 96/24/48/192, OSC-32 24/8/40/64, OSC repeats 48/16/64,
  gap 96/24/128, single 80/56/128, 144/64/192, 72/56/112, 48/8/96), retained
  GC settle, median-5/*8+5 ratios, exact `a/a/login.feature` 4 MB results and
  multi-pass *12+2 shape guard. Docs legend/evidence/lone-continuation and
  zero-width qualifiers/restored baseline pin/BOM+marker hygiene updated.
  Verification on this host: `npm run check` green (159/159 files, 3,591
  passed / 58 skipped; coverage 95.96 %/90.36 %/97.23 %/97.11 %; display-path
  98.21 %/96.45 %/100 %/99.31 %); `npm run test:e2e` green this run (572
  passed / 10 skipped on Chromium, Firefox and WebKit); `npm run package:check`
  (100 entries, publint/attw good); `openspec validate ci-gate-agent-model
  --strict` valid; `npm run hygiene`; default report hash `d941cd76`
  unchanged; ordinary fixtures/public declarations and internal
  `dist/display-path.d.ts` pin unchanged (`24047463`, manifest `7df01059`).
  Bundles `dist/cli.js` 473,768 B (ceiling 473,820, headroom 52),
  `dist/index.js` 403,833 B (ceiling 407,672, headroom 3,839), compat ESM
  18,463/18,715 B (headroom 252) and CJS 300/306 B (headroom 6). Isolated
  4 MB warmup separated row ~345 ms heap +75.1/+4.0 MiB, arrayBuffers +15.3,
  external +15.3, RSS +171-174 MiB; OSC32 78 ms heap +4.2, arrayBuffers 0.0,
  RSS +4.9; gap ESC/BEL 146 ms heap +79.9, arrayBuffers +7.6, RSS +97.8; OSC
  repeats 137 ms heap +17.2, arrayBuffers +2.5, RSS +32.4; single
  `%25`/`%C3%28`/`%07` heap +24.1/+50.8/+30.3 MiB, arrayBuffers
  +30.5/+30.5/+30.5 MiB. Further CLI growth needs byte reduction or explicit
  user approval; S20 re-baselines final 0.9.0 sizes.
  Task 9.2 remains unchecked pending host rows 1-5.
  Remaining for the separate host worker after reviews/fixer: browser/host rows
  1–5 (URI/name-leak inspection) or a written approved exception, and final
  review sign-off; task stays unchecked until then.
  Round 8 fixer `006682e` resolved all R7 findings in `src/text.ts` and
  `src/display-path.ts`: strict CSI final bytes (`0x40`-`0x7E`; C0/C1/ESC abort
  so the next escape is scanned), escape scanning stops before valid `%HH`
  percent escapes, per-unit raw maps replace frozen bits (behavior preserved),
  non-contiguous decoded UTF-8 chunks fall back to the decoded character
  (`é`) instead of re-emitting removed gaps, `G` handles zero-width fallback
  units/kept raw chunks, `E` keeps a trailing `@`, removed authority spans
  containing `@` (OSC payloads) emit a tracked synthetic `@` so userinfo stays
  a unit, post-home suppression used a short-prefix (<5 code units) threshold
  while preserving boundaries after longer/dot-bearing prefixes (superseded by
  round 9's all-length suppression), and
  residual `%3A` colon is classification-changing in `Z`. Decision: R6 `sl===0`
  pins keep corrected exclusion of all removed raw spans (re-emitting `%07`/
  ANSI would break idempotence/expose controls); `%00\x1b/home`/`%2F\x1b/home`
  empty results stay from the escape guard. Residual (superseded by round 9):
  post-home boundary threshold over-dropped a real user name shorter than five
  code units before a non-dot segment (privacy-safe). Added 81 regressions for
  S9 total 705/705
  green (624 prior tests intact), extended deterministic fuzz pieces
  (`%0A`/`%0D`/`%09`, lone `%`, multibyte/control/escape), tightened perf rows
  to exact stable results, removed duplicate `%2F` piece/conditional duplicate
  and duplicate `interface V`, and refreshed source legend/cache comments.
  Verification on this host: `npm run check` green (159 files, 3,672 passed /
  58 skipped; coverage 96.05 %/90.52 %/97.23 %/97.15 %; display-path
  99.25 %/97.85 %/100 %/99.65 %; text 96.96 %/88.88 %/100 %/97.67 %);
  `npm run test:e2e` green this run (572 passed / 10 skipped on Chromium,
  Firefox and WebKit); `npm run package:check` (100 entries), strict OpenSpec
  validation and `npm run hygiene` green; default report hash `d941cd76`
  unchanged, ordinary fixtures/public declarations and internal
  `dist/display-path.d.ts` pin unchanged (`24047463`, manifest `7df01059`).
  Bundles `dist/cli.js` 473,743 B (ceiling 473,820, headroom 77; 25 B below
  round 7), `dist/index.js` 403,808 B (ceiling 407,672, headroom 3,864), compat
  ESM 18,463/18,715 B (headroom 252) and CJS 300/306 B (headroom 6); no ceiling
  changed. Docs/pins updated in `AGENT-INTERFACE.md`, `LIMITATIONS.md`,
  `ARCHITECTURE.md`, `BACKLOG.md`, `red-run-s9.md`, this task and
  `test/display-uri-docs-s9.test.ts`; isolated 4 MB one-call
  `%25`/`%C3%28`/`%07`/`%E0%80%80` heap +40.8/+63.0/+30.3/+31.8 MiB,
  arrayBuffers +30.5/+30.5/+30.5/+0.1 MiB, RSS +55.5/+124.3/+46.6/+11.6 MiB;
  `%FF`/`%C3` 41.8/53.3 ms heap +7.7/+7.7, buffers 0, RSS +3.7/+3.8; 4 MB
  separated `ESC / BEL` 414.4 ms, OSC repeats 119.0 ms, 32x128k OSC 66.3 ms;
  timing medians malformed 1/4 MB 3.3/11.9 ms, 250k/1M escape repeats
  34.3/139.4 ms, 32 OSC 32k/128k 15.9/62.8 ms. Task 9.1 stays ticked; task 9.2
  stays unchecked pending host rows 1-5 and final review sign-off.
  Round 9 fixer `87ecd8b` resolved all R8 findings in `src/display-path.ts` and
  `src/text.ts` without changing ordinary URI/report bytes, attachment/log
  bodies or compat raw URIs: post-home user tokens suppress every
  contributed-separator candidate at every length and in every state until the
  region's next true kept separator (no prefix/dot heuristic), accepting the
  lead-approved privacy-first over-drop for a malformed gap directly after the
  user name (`file:///home/alice%1B%2F%07proj/login.feature` displays
  `login.feature`, `file:///home/alice%1B%2F%07login.feature` displays an empty
  URI, likewise home/Users/drive/UNC/authority; only malformed gap inputs
  affected); the token-start guard is a bounded allocation-free percent-aware
  match over `file:`, `[a-z](?:%3A|:)[\\/]`, `Users`, `home` and
  `Documents and Settings` per character (literal or `%HH`) (superseded by
  round-11/12 `[A-Za-z]:[\\/]` nested/encoded grammar below) so mixed tokens
  (`h%6fme`, `f%69le:`, `U%73ers`, `C%3A/`,
  `D%6f%63uments%20and%20Settings`) keep their first letter after literal,
  encoded, C1-CSI and malformed-CSI prefixes; every decoded escape (including
  single-byte decodes) checks raw contiguity and falls back to zero-width
  decoded text instead of re-emitting removed raw spans/OSC payloads; synthetic
  authority `@` selects the compact literal raw base (`V.r`) and counts toward
  P preallocation, `AS` is a `Uint8Array` position bitset, decoded passes reuse
  existing map backing stores in place, `Z(x, all)` forces kept raw slicing for
  any syntactically valid `%HH` in the authority-remainder `dd` branch (depth-5
  `%41`/`%FF`/`%C3`), and `pct` uses direct codePointAt hex checks without
  slice/regex; CSI docs qualify the astral malformed-ending exception, legend
  names actual `at0`/`AS`/`nx` and `d`'s dual role, round-8 U+FFFD placeholders
  became `é`, and shared helper compaction keeps the bundle within ceiling.
  66 new tests (63 hardening + 3 perf rows: 4 MB authority `@`-gap memory/time,
  unwarmed 100k/400k post-home gap scaling, 4 MB CSI intermediate `%` row) for
  S9 total 771/771 green (705 prior tests intact; only the lead-directed
  post-home over-drop expectations and test/doc wording changed). Verification
  on this host: `npm run check` green (159 files, 3,738 passed / 58 skipped;
  coverage 96.06 % statements, 90.49 % branches, 97.25 % functions, 97.15 %
  lines; display-path 99.4 %/97.62 %/100 %/99.65 %; text
  96.93 %/89.1 %/100 %/97.59 %); `npm run test:e2e` green this run (572 passed
  / 10 skipped on Chromium, Firefox and WebKit); `npm run package:check` (100
  entries, publint/attw good); `openspec validate ci-gate-agent-model --strict`
  valid; `npm run hygiene` green; default report hash `d941cd76` unchanged;
  ordinary fixtures/public declarations and internal `dist/display-path.d.ts`
  pin unchanged; compat ESM/CJS unchanged. Bundles `dist/cli.js` 473,733 B
  (ceiling 473,820, headroom 87), `dist/index.js` 403,798 B (ceiling 407,672,
  headroom 3,874), compat ESM 18,463/18,715 B (headroom 252) and CJS 300/306 B
  (headroom 6); no ceiling changed. Isolated 4 MB one-call evidence (Node
  26.15.1, `--expose-gc`): authority `@`-gap row 320.8 ms heap +60.6/+5.8 MiB
  post-GC, arrayBuffers +15.7/+0.0, external +15.7, RSS +102.3; non-contiguous
  `%C3%07%A9` row 542.9 ms heap +101.7/+2.4 MiB, arrayBuffers +50.9/+0.0,
  external +51.0, RSS +151.2; cold/unwarmed post-home no-dot gap shape
  100k/400k 86.1/208.5 ms (display empty); 4 MB CSI of 4M intermediate `%`
  bytes 51.3 ms (display `a`). Residual: post-home gap directly after the user
  name over-drops the following segment (lead-approved privacy trade-off;
  limited to malformed gap inputs), five-pass encoded home/authority residuals
  remain, task 9.2 stays unchecked pending host rows 1-5 and final review
  sign-off.

  Round 10 fixer `bc48b19` resolved all twelve R9 findings without changing ordinary
  URI/report bytes, attachment/log bodies or compat raw URIs: the token-start
  guard now folds only ASCII letters, matches nested `%25` chains up to the
  four-pass cap and encoded drive separators (`%2F`/`%5C`); R10 temporarily
  restricted CSI final-byte retention (bare CSI/generic ESC kept an ambiguous
  token letter; parameterized CSI kept only a literal non-drive or nested
  token; `a\u001b[0m%3A/x` displayed `x` while `\u001b[0f%69le:` did not form
  `file:`), superseded by round 11's explicit retention matrix below and round
  12's bare-CSI/C1-CSI/generic-ESC drive-final rule; mixed
  literal/encoded escape components are paired by pre-decoding when an
  introducer or encoded escape component is present, covering C1/ESC OSC/CSI
  gaps across home/Users/drive/UNC; remote authority host slices with any
  residual `%HH` emit kept raw spans (`file://x%2525252541y/a/b` displays
  `x%2525252541y/a/b`); the hex-check doc was corrected to `codePointAt` and
  the round-8 short-prefix record reworded. Performance tests run each test
  case or `runPerfChild` call in a fresh coverage-free child process (paired
  small/large timing measurements share one child where `__measured` warms once
  and reports the median of five runs; cold only for single-call post-home/memory
  rows; a 100 ms ratio floor handles parallel/coverage load) with cold
  ceilings: authority `@`-gap 96/24/56/144 MiB, non-contiguous UTF-8 fallback
  144/56/240 (round 11: 160/64/272 with envelope comment), separated escape
  spans 144/24/48/240 (round 11 adds a cold-envelope comment), timing rows
  generous and child-isolated (CSI intermediate `%` documented as
  catastrophic-time smoke guard), unwarmed post-home sizes in fresh children;
  147 new tests (146 hardening: nested
  mixed-token prefix/token matrix, exact-folding negative guards, encoded drive
  separator/colon matrix, CSI final-byte regressions, mixed literal/encoded
  OSC/CSI gap matrix across home/Users/drive/UNC, host residual raw-span
  regressions and literal/encoded/mixed R8 parity; 1 docs pin test) for S9
  total 918/918 green (771 prior tests intact; the five-pass authority userinfo
  expectation now asserts the raw host span required by finding 6 and the UTF-8
  test title drops frozen terminology, both directed; perf rows rewritten with
  child-process isolation). Verification on this host (Node 26.15.1):
  `npm run check` green (159 files, 3,885 passed / 58 skipped; coverage
  95.97 % statements, 90.28 % branches, 97.25 % functions, 97.09 % lines;
  display-path 98.4 %/95.24 %/100 %/98.98 %; text 96.93 %/89.1 %/100 %/97.59 %);
  `npm run test:e2e` green (572 passed / 10 skipped on Chromium, Firefox and
  WebKit); `npm run package:check` (100 entries, publint/attw good);
  `openspec validate ci-gate-agent-model --strict` valid; `npm run hygiene`
  green; default report hash `d941cd76` unchanged; ordinary fixtures/public
  declarations and internal `dist/display-path.d.ts` pin unchanged; compat
  ESM/CJS unchanged. Bundles `dist/cli.js` 473,787 B (ceiling 473,820,
  headroom 33), `dist/index.js` 403,852 B (ceiling 407,672, headroom 3,820),
  compat ESM 18,463/18,715 B (headroom 252) and CJS 300/306 B (headroom 6); no
  ceiling changed. Perf suite green sequentially and as two concurrent runs
  (25/25 each, ~15-17 s). Fresh child-process 4 MB evidence: `%25` 149 ms heap
  +40.8 buffers +30.5 RSS +52.2; `%C3%28` 213 ms +89.4/+30.5/+117.6; `%07`
  145 ms +37.0/+30.5/+48.5; `%E0%80%80` 1,327 ms +8.6/+0.0/+9.8; separated
  `ESC / BEL` 382 ms +107.2/+15.3/+207.2; OSC repeats 80 ms +17.3/+2.5/+32.1;
  32 OSC spans 77 ms +4.2/+0.0/+4.4; authority `@`-gap 242 ms
  +60.7/+15.7/+104.0; non-contiguous `%C3%07%A9` 533 ms +131.8/+50.9/+224.8;
  `%FF`/`%C3` 45/57 ms +7.8/+8.6, buffers 0, RSS +7.8/+10.0. Cold post-home
  100k/400k 58-60/198-203 ms (display empty); CSI 1M/4M 22/76-77 ms (smoke
  guard). Residual: post-home gap directly after the user name over-drops the
  following segment (lead-approved privacy trade-off), five-pass encoded
  home/authority residuals remain, prealloc-only revert is not discriminated by
  the authority 96 MiB cold row (old/Set reverts are), task 9.2 stays unchecked
  pending host rows 1-5 and final review sign-off.

  Round 11 fixer `047a30a` resolved all six R10 findings without changing ordinary
  URI/report bytes, attachment/log bodies or compat raw URIs: the mixed
  pre-decode trigger (`EI`) is percent- and layer-aware (encoded `%07`, `%1B`,
  `%2F`, `%5C`, encoded C1 forms `%C2%9[08BCDEF]`, nested `%25` layers of those,
  literal ESC followed by an encoded ESC continuation `%5B`/`%5C`/`%5D`/`%5E`/
  `%5F`/`%50`/`%58` or nested layers, literal ESC `[` or C1 CSI `0x9B` plus an
  encoded CSI byte before the final; literal C1/OSC introducers alone no longer
  trigger pre-decode, fixing the 4 MB literal-C1 `%25` allocation and
  mixed-undecodable double-process regressions); `dc` decodes up to four percent
  layers before each sanitize; a literal `/` or `\` directly between two removed
  escape/control spans stays inside the removed gap instead of splitting a
  post-home user; the CSI final-byte retention matrix is exact: a bare CSI (no
  parameters/intermediates) or generic ESC retains its final byte whenever the
  percent-aware token-start guard `K` matches a token at that byte, including
  literal, single-layer and nested percent-encoded named (`file:`, `Users`,
  `home`, `Documents and Settings`) and drive tokens; a parameterized CSI
  (introducer plus parameter/intermediate bytes, `ESC [` or C1 CSI `0x9B`, final
  byte `0x40`-`0x7E`) likewise retains a final letter for every `K` match at the
  token start, named or drive, literal, single-layer or nested percent-encoded,
  and consumes the final byte only when `K` matched a drive token and the
  character immediately before the escape is a literal or `%HH`-encoded ASCII
  letter (`a\u001b[0m%3A/x` displays `x` as drive `a%3A/x`,
  `\u001b[0f%69le:/home/<user>/proj/login.feature` forms `file:` at token start
  and de-homes to `proj/login.feature`); Non-letter final bytes, including `@`,
  are consumed with the escape span and authority `@` userinfo is tracked by the
  `AS` bitset and emits a synthetic `@` (the unconditional trailing-`@` branch is
  removed); `eq` reports depth through an explicit out-parameter instead of a
  hidden module-global, the unreachable non-`all` `Z` branch became one `%HH`
  regex, and the source legend describes the actual helpers, flags, trigger and
  `run` locals. Performance: fresh coverage-free child per test case/
  `runPerfChild` call, paired small/large sharing one child with `__measured`
  warm-once median of five, cold only for single-call rows, 100 ms ratio floor
  under parallel/coverage load, timing-row idempotence checks, slash-bearing RSS
  ceiling 128→160 MiB (fresh 8-run envelope 121.0-126.2, coverage spike 143.1),
  non-contiguous ceilings 160/64/96/272 MiB with cold-envelope comments,
  separated ceilings 144/24/48/240 with cold-envelope comment, new 4 MB literal
  C1/OSC + `%25` rows (ceilings 32/4/8/64 MiB, ms 2000), and mixed-undecodable
  time/memory guards for `%E0%80%80`/`%FF` with plain-payload ratio plus explicit
  ceilings. Tests: hardening rows for split/nested introducers, literal/encoded
  terminators, CSI-embedded encoded parameters/finals, authority `@` gaps,
  final-`@` consumption across home/Users/drive/UNC, suffix-with-user CSI matrix
  rows and literal/nested token/drive retention; four leaking R10 CSI
  expectations corrected (`\u001b[0f%69le:/...`,
  `file:///\u001b[0f%69le:/...`, `file:///\u001b[0h%6fme/x`,
  `file:///\u001b[0C%3A/Users/...`); 2 perf tests added; docs contract pins
  strengthened. S9 total 1011/1011 green (918 prior tests intact except the
  directed CSI leak corrections and updated docs pins). Verification on this
  host (Node 26.15.1): `npm run check` green (159 files, 3978 passed / 58
  skipped; coverage 95.95 % statements, 90.46 % branches, 97.26 % functions,
  97.09 % lines; display-path 98.26 %/97.01 %/100 %/98.98 %; text
  96.93 %/89.1 %/100 %/97.59 %), repeated including coverage; `npm run test:e2e`
  green (572 passed / 10 skipped on Chromium, Firefox and WebKit); `npm run
  package:check` (100 entries, publint/attw good); `openspec validate
  ci-gate-agent-model --strict` valid; `npm run hygiene` green; default report
  hash `d941cd76` unchanged; ordinary fixtures/public declarations and internal
  `dist/display-path.d.ts` pin unchanged. Bundles `dist/cli.js` 473,755 B
  (ceiling 473,820, headroom 65), `dist/index.js` 403,820 B (ceiling 407,672,
  headroom 3,852), compat ESM 18,463/18,715 B (headroom 252) and CJS 300/306 B
  (headroom 6); no ceiling changed. Fresh child-process 4 MB evidence: slash
  `ESC / BEL` 197-201 ms heap +54.0-70.7, buffers +10.2, RSS +121.4-126.4;
  non-contiguous `%C3%07%A9` 548-562 ms heap +60.8-132.0, buffers +50.9, RSS
  +182.5-228.3; separated 370-373 ms heap +107.2, buffers +15.3, RSS
  +207.4-207.6; literal C1 OSC `%25` 100 ms heap +4.2, buffers 0, RSS +6.3;
  mixed overlong 1,247-1,304 ms (plain baseline ~1,260 ms) heap +4.6, buffers
  +30.5, RSS +37.1; mixed `%FF` 142-144 ms (plain ~142 ms) heap +4.1, buffers
  +30.5, RSS +35.0. Residual: post-home gap directly after the user name
  over-drops the following segment (lead-approved privacy trade-off), five-pass
  encoded home/authority residuals remain, task 9.1 stays ticked and task 9.2
  stays unchecked pending host rows 1-5 and final review sign-off.
  Round 12/13 supersedes the R11 trigger byte range (`%[2-7][0-9A-F]` excluding
  `%7F`, plus adjacent/mixed literal-ESC continuations), per-cycle `dc`
  escape-span split sanitize and cap gap-only cleanup, effective-stream
  `K`/`E`/predecessor matching that skips consumed escapes and resolves
  control/OSC/CSI/adjacent-percent splits, and candidate-preserving escape
  truncation; the historical R11 strings above stay pinned.

  Round 12 fixer `12d8428` resolved all ten R11 findings A-J without changing
  ordinary URI/report bytes, attachment/log bodies or compat raw URIs: `EI`'s
  CSI alternative matches only CSI-legal encoded bytes (`%[2-7][0-9A-F]`) and
  excludes `0x9B` from the interior (repeated C1 CSI 16k/131k 4.4-6.0 ms; old
  quadratic 128k ~3.9 s); `dc` sanitizes immediately when a decoded control
  splits a percent escape (`%6%078ome`, `%6%076ile:///`,
  `C%3%07A/Users/...` with a `%25252541` decoy) while nested encoded escape
  introducers still batch layers; `pl` resolves the effective preceding ASCII
  letter through up to four percent layers in a bounded 81-unit suffix, and
  `E` consumes a drive final after that letter for bare CSI, C1 CSI,
  parameterized CSI and generic ESC alike (retaining named-token finals or
  drive finals at path start); `rg` swallows complete separator/whitespace runs
  and trailing runs after an already swallowed separator, with a pre-gap
  complete home marker split (`Users\u0007/\u0007.alice`) so `HP` cannot cross
  the gap; the CSI scanner stops its parameter list before a colon followed by
  `/` or `\`, so `a\u001b[%3A/Users/...` and encoded introducers de-home; `K`
  returns 1 named / 2 drive and `eq` drops the unused depth out-parameter; the
  source legend reflects final helpers, flags, `ep`, `sr`, `c0` and `at`.
  Docs now state OSC/DCS/APC/PM/SOS termination (OSC on BEL/ST/ESC-`\`, DCS/APC/PM/SOS only
  on ST or ESC-`\`, unterminated encoded forms consume the remainder to
  empty/`server`), encoded C1 ST `%C2%9C`/`%C2%259C` rows, the updated CSI
  retention matrix, CSI colon stop, B pass semantics and the documented
  malformed CSI-internal abort residual (`lice/proj/login.feature`). Perf:
  repeated `\u009b` (with/without `%GG`) fresh-child absolute 600 ms/8x linear
  guard; mixed-undecodable rows use a same-child same-length map-cost control
  prefix, keep the overlong ratio (`control + plain*1.6 + 100 ms`) and drop the
  non-discriminating `%FF` ratio; explicit literal-CSI `%25\u0007` row
  (ceilings 96/16/48/160 MiB, measured 392-395 ms, heap +61.3, buffers +7.6,
  external +38.2, RSS +118.6); CSI-prefixed `%E0%80%80`/`%FF` rows (measured
  1,267-1,300/145 ms, heap +11.8/+11.7, buffers +30.5, external +30.6, RSS
  +47.1/+42.8; ceilings 48/40/48/96); raised-ceiling comments state envelopes,
  margins and revert/mutation sensitivity (non-contiguous 160/64/96/272,
  external=96, 13-45 MiB, buffers tightest). Tests: 1237/1237 S9 green (1011
  prior tests intact; 223 hardening + 2 perf + 1 docs contract pin added; only
  directed R12 contract-doc pins and superseded CSI/trigger wording changed).
  Verification on this host (Node 26.15.1): `npm run check` green (159 files,
  4204 passed / 58 skipped; coverage 95.96 % statements, 90.45 % branches,
  97.27 % functions, 97.09 % lines; display-path
  98.27 %/97.04 %/100 %/98.99 %; text 97.02 %/89.87 %/100 %/97.67 %), repeated
  including coverage; `npm run test:e2e` green (572 passed / 10 skipped on
  Chromium, Firefox and WebKit); `npm run package:check` (100 entries,
  publint/attw good); `openspec validate ci-gate-agent-model --strict` valid;
  `npm run hygiene` green; default report hash `d941cd76` unchanged; ordinary
  fixtures/public declarations and internal `dist/display-path.d.ts` pin
  unchanged. Bundles `dist/cli.js` 473,795 B (ceiling 473,820, headroom 25),
  `dist/index.js` 403,860 B (ceiling 407,672, headroom 3,812), compat ESM
  18,463/18,715 B (headroom 252) and CJS 300/306 B (headroom 6); no ceiling
  changed. Residual: post-home over-drop remains (lead-approved), five-pass
  encoded home/authority residuals remain, the malformed CSI-internal abort
  residual is documented, task 9.1 stays ticked and task 9.2 stays unchecked
  pending host rows 1-5 and final review sign-off.

  Round 13 fixer resolved all seven R12 findings A-G without changing ordinary
  URI/report bytes, attachment/log
  bodies or compat raw URIs: token-start and predecessor decisions evaluate on
  the effective kept/decoded stream (`K`/`E`/81-code-point ring fast-exit skip
  controls/removable escapes; a consumed escape never supplies a predecessor;
  literal, nested and adjacent `%HH` resolve, including marker splits for
  `Users`, `home`, `Documents and Settings` and control/OSC/CSI/encoded splits
  `a\u0007\u001b[a:/...`, `a%07%1B[a:/...`, `x\u0007\u001b[0m%3A/...`,
  `\u001b[0z\u001b[0m%3A/...`, `file:///\u001b[0h\u0007%6fme/...`); an escape
  span or partial introducer splitting a `%HH` candidate truncates to its
  introducer or generic final hex byte and `spl` detects escape spans as well
  as controls, so literal/encoded CSI/OSC/ESC splits with and without
  four-layer decoys de-home across home/Users/drive/UNC/authority
  (`%6%1B8ome`, `%6%1B[0m8ome`, `%6%1B]0;x%078ome`, `%5%1B[0m5sers`,
  `%6%C2%9B;m8ome`, `%6\u001b8ome`); literal ESC mixed/adjacent
  percent-encoded continuations such as `%25%35%44` are pre-decoded (`ei`),
  `EI`'s CSI trigger excludes `%7F`, and pass-cap escape-gap raw-slice joins
  run bounded gap-only cleanup (`ps(v,true)`) so
  `%25252541%\u001bx07%07` displays `%25252541` and
  `C:/Users/<user>/proj/%25252541%\u001bx07%07login.feature` displays
  `proj/%25252541login.feature` idempotently. Docs state 7-bit ESC-introduced
  OSC/DCS/APC/PM/SOS termination (unterminated consumes remainder to
  empty/`server`, e.g. `%1B%5D`) versus 8-bit C1 introducers
  (`0x90`/`0x98`/`0x9D`-`0x9F`, e.g. `%C2%90`) losing only the introducer
  byte, CSI byte trigger (`%[2-7][0-9A-F]` excluding `%7F`, 0x20-0x7E) before
  the first literal CSI final byte (`0x40`-`0x7E`) or `%`, contributed-
  separator scope for the post-home sentence with a cross-reference to the
  malformed CSI-internal abort residual, Round 12/13 supersedes note on the
  R11 mirrors, and legend/comment corrections (`c0` in `vw`, `d` in `dc`,
  `csi` `start` in `src/text.ts`). Perf: `__runMemory` settles before the
  snapshot and records deterministic `da` proxy; literal-CSI settled 411-477 ms
  heap +6.9/+9.78 retained, buffers 0, external 0.06, RSS +110, da
  329.6-332.3 (mutation removing CSI alt fails ok, da 280.4-282.7, RSS
  +146.5-146.8); mixed overlong guard warmed median-of-3 plain/control with
  factor 1.3 + 100 ms (1,262-1,273 ms, plain 1,150-1,168, control 129-134,
  heap +4.8, buffers/external +30.5, RSS +38.8-39.0; `%FF` 174-175 ms);
  new 4 MB drive-final rows 715-775/522-573 ms and SPLIT decoy rows
  527-590/467-528 ms; repeated C1 CSI covers 16k/64k/131k (~1-6 ms); inline
  envelopes recaptured. Tests: 1321/1321 S9 green (1237 prior tests intact plus
  82 hardening + 1 perf + 1 docs contract pin). Verification (Node 26.15.1):
  `npm run check` green (159 files, 4,288 passed / 58 skipped including
  coverage and build-parity; 95.96 % statements, 90.3 % branches, 97.29 %
  functions, 97.08 % lines; display-path 97.58 %/93.93 %/100 %/98.41 %; text
  98.01 %/90.5 %/100 %/97.67 %); `npm run test:e2e` green (572 passed / 10
  skipped on Chromium, Firefox and WebKit); `npm run package:check` (100
  entries, publint/attw good); `openspec validate ci-gate-agent-model
  --strict` valid; `npm run hygiene` green; default report hash `d941cd76`
  unchanged; ordinary fixtures, attachment/log bodies, public declarations and
  compat raw URIs unchanged. Bundles `dist/cli.js` 479,320 B (ceiling 479,500,
  headroom 180), `dist/index.js` 409,385 B (ceiling 409,500, headroom 115),
  compat ESM 18,659/18,715 B (headroom 56) and CJS 300/306 B (headroom 6). The
  2026-12-21 user budget decision approved ceilings 479,500 B for `dist/cli.js`
  and 409,500 B for `dist/index.js` (compat unchanged); the 2026-12-20 market
  comparison found no peer with an equal feature list and Tolkira remains the
  smallest feature-rich single-file report. Residual: post-home over-drop
  remains (lead-approved), five-pass encoded home/authority residuals remain,
  the malformed CSI-internal abort residual is documented and scoped, task 9.1
  stays ticked and task 9.2 stays unchecked pending host rows 1-5 and final
  review sign-off.

  Round 14 fixer `a5c4973` consolidated all fourteen R13 findings A-N without
  changing ordinary URI/report bytes, attachment/log bodies or compat raw URIs:
  recursive `nx`/`fillp`/`Pp`/`Fs` lookahead was replaced with an iterative
  effective-stream token/guard design (`ds1`/`Ds`/`Ss`/`Cs` string-canonical
  decode+sanitize, 81-code-point ring `Fb`/`Fh`/`Fn`/`Fp`/`Fi` with
  `Fq`/`Rs`/`Rr`/`Ne`/`Fe`/`Fl`, escape-end guard `Nd`, bounded 81-code-unit
  raw-slice token classifier `K`, adjacent/mixed percent trigger `Dg`, and
  `spl` deferral); `Nd` keeps a minimal generic ESC hex final, truncates a C1
  escape to its introducer only when removing it whole would not complete a
  printable token byte, removes complete C1 CSI/OSC and generic multi-byte
  spans wholly, and resolves decoded `%`/`%H` suffixes (`%25`→`%`,
  `%25%36`→`%6`); named-token finals are retained only at a real token
  boundary (duplicate-letter forms such as `h\u001b[0home` and
  `f\u001b[0fi\u001b[0fle:` no longer duplicate letters) and inner-escape finals
  are not visible to outer matching; compact literal maps carry a GF
  discontinuity bit so pass-cap cleanup detects joins/removals independently of
  compact offsets and runs up to four gap-only cleanup rounds (at most eight
  decode iterations), keeping the D-decoy joins idempotent (`%5%2525254%1%423`
  displays empty and `%5%2525254%25%31%42%33@ome%36%C2%9B` displays
  `@ome%36`, not R12's `%5%2525254`/`%5%2525254@ome%36`, because finding G's
  backslash normalization and GF cleanup intentionally decode newly formed
  `%5C`); whitespace-only runs between removal spans are kept text (`Documents
  and Settings`); home state uses final split/decoded kept pieces after
  repeated `file:`/drive prefix stripping; final `tn` normalizes decoded
  literal backslashes; adjacent/mixed encoded introducers and continuations
  (`%25%31%42`, `%25%35D`, encoded C1/OSC) pre-decode through `ei`/`Dg`; `spl`
  defers immediate sanitize while a lone literal introducer awaits a valid
  percent continuation (`\u001b%5D`, `\u001b%255D`, `\u001b%25%35%44` with
  competing splits); C1 DCS/OSC test labels corrected and unterminated `%C2%9D`
  OSC rows added. Docs/pins: AGENT-INTERFACE/ARCHITECTURE/LIMITATIONS/BACKLOG
  now state four regular bounded decode+sanitize passes plus up to four
  gap-only cleanup rounds (at most eight decode iterations), the exact
  pending-candidate preservation and token-boundary retention rules, the 8-bit
  C1 introducer set (`0x90`/`0x98`/`0x9B`/`0x9D`-`0x9F`), exact
  `%1B%5D`/`%C2%90foo`/`%C2%9Dfoo` home/UNC outputs, whitespace and home-state
  rules, and the R11/R13 supersedes notes; removed old `loses only its
  introducer`/R12-scope/allocation-free-guard wording is pinned absent, the
  source legend and `src/text.ts` `csi` comment are pinned,
  `scripts/update-build-parity.mjs` matches the approved ceilings, and the C1
  test labels are corrected. Perf: `__runMemory` feature-detects
  `total_allocated_bytes` (Node 26 `da` 326) and records portable pre-settle
  peak proxies `ph`/`pb`/`pe`/`pr` with Node 22/24 fallback guards (literal CSI
  `ph`/`pb` 157/38, ceilings 300/64); slash comment recaptured (Node 26 four
  runs heap +54.0-70.8, buffers +10.2, external +10.3, RSS +121.8-122.0);
  separated-escape ceilings raised to 192/24/48/256 with Node 26/24/22 evidence
  (heap +112.4/+123.7/+161.7, RSS +224.5-224.7/+232.6-233.3/+213.8-214.2);
  mixed overlong ceiling raised to 4000 ms with Node 26/24/22 evidence
  (1228/1862/2914 ms; plain 1133/1751/2796, control 136/131/142; `%FF` 213/223
  ms); new literal-escape SPLIT row `%6\u001b[0m8ome` 400,000 reps measures
  420/442/497 ms on Node 26/24/22 (heap +6.4, buffers 0, external 0.06-0.08,
  RSS +64-108); new fresh-child scaling rows cover repeated token-final escapes
  (`\u001b[0h`, `\u001b[0m`, `\u009ba`, `\u001bA`, `%A\u001b[0m`,
  `%25\u001b[0m/`), nested fillp home-final patterns and literal-escape SPLIT
  patterns. Tests: 1395/1395 S9 green (1321 prior tests intact except directed
  docs pins and C1 label correction; 72 hardening + 1 perf + 1 docs contract pin
  added; directed docs pins updated). Verification: `npm run check` green (159
  files, 4,362 passed / 58 skipped including coverage and build-parity; 96.08 %
  statements, 90.65 % branches, 97.31 % functions, 97.2 % lines; display-path
  98.48 %/96.34 %/100 %/99.36 %; text 98.01 %/90.5 %/100 %/97.67 %);
  `npm run test:e2e` green (572 passed / 10 skipped on Chromium, Firefox and
  WebKit); `npm run package:check` (100 entries, publint/attw good);
  `openspec validate ci-gate-agent-model --strict` valid; `npm run hygiene`
  green; default report hash `d941cd76` unchanged; ordinary fixtures,
  attachment/log bodies, public declarations and compat raw URIs unchanged.
  Node 22.23.4, 24.22.2 and 26.15.1 each ran the full 31-test S9 perf suite green
  and the full 1364-test non-perf S9 suite green. Bundles `dist/cli.js` 479,396 B
  (ceiling 479,500, headroom 104), `dist/index.js` 409,461 B (ceiling 409,500,
  headroom 39), compat ESM 18,463/18,715 B (headroom 252) and CJS 300/306 B
  (headroom 6); ceilings unchanged. The 2026-12-21 user budget decision approved
  ceilings 479,500 B for `dist/cli.js` and 409,500 B for `dist/index.js`; the
  2026-12-20 market comparison found no peer with an equal feature list and
  Tolkira remains the smallest feature-rich single-file report. Residual:
  post-home over-drop remains (lead-approved), five-pass encoded
  home/authority residuals remain, the malformed CSI-internal abort residual is
  documented and scoped, task 9.1 stays ticked and task 9.2 stays unchecked
  pending host rows 1-5 and final review sign-off.
  Superseded by §22 (22.1–22.9 all complete); historical S9 entry retained. (Status reconciled in S20-B on 2026-12-23; dated round notes above stay historical.)

**Verification and security tooling (S10–S11, S21)**

## 10. S10 — CodeQL advanced configuration (JS/TS + Actions)

- [x] 10.1 TDD-Red: extend workflow config tests to scan every workflow and
  add CodeQL advanced-configuration contract tests (triggers push/PR/weekly/
  dispatch, exact permissions top contents read + job contents/security-events/
  actions read, no secrets/pull_request_target/id-token, pinned actions with
  version comments, persist-credentials false, timeout/concurrency, init/analyze
  languages `javascript-typescript`+`actions`, strongest supported query suite
  `security-and-quality` else `security-extended`, both languages default
  buildless/none with explicit `build-mode` omitted on the combined-language
  job; workflow scan accepts approved scopes only: `NPM_TOKEN` only in release
  publish and `id-token: write` only in release publish and Scorecard jobs;
  scanner rejects flow-style steps/uses, quoted/spaced permission headers and
  action/permission/checkout text hidden in block scalars fail-closed).
  - 10.1 Done note (2026-12-22): Red `9b7ae5b` (contract tests); round-1 fixer
    `f68c4c4` (build-mode correction + scanner hardening); round-2 fixer
    `6f1f94c` adds negative fixtures for flow-style `steps:`/uses, quoted and
    spaced permissions headers (block and flow), block-scalar hidden
    action/checkout text (`|`, `|-`, `|+`, `>`, `>-`, `>+`) and quoted/flow
    action keys, plus the single-language mutation guard. Targeted
    `npx vitest run test/workflow-config.test.ts`: 54 passed; mutation probes
    (remove flow-step detection, bypass quoted/spaced permission keys, disable
    block-scalar masking) each fail the new tests. Round-3 fixer `152ece8`
    scopes `parseJobSteps` to each job (multi-job checkout-credentials
    regression), matches `uses\s*:` for pins/checkouts/approved writes, and
    fails closed as `[unparsed]` on non-inline `uses` values, flow collections,
    anchors/aliases/tags/merge aliases, multi-document markers, explicit
    mapping keys, escaped double-quoted mapping keys, duplicate
    steps/permissions/jobs keys, and keyed/item block scalars with node
    properties (hidden Scorecard/checkout fixtures prove writes are not
    approved). Targeted `npx vitest run test/workflow-config.test.ts`: 63
    passed; 15 mutation probes each fail the new tests; `npm run check` green
    (160 files / 3,688 passed / 58 skipped; coverage 95.88/90.3/97.2/96.99;
    typecheck/lint/knip/format/build), `npm run hygiene`, `npm run
    package:check`, strict OpenSpec validation, actionlint 1.7.12 exit 0 and
    zizmor 1.33.1 `--offline --persona=regular` no findings (6 ignored, 13
    suppressed).
- [x] 10.2 Add `.github/workflows/codeql.yml` with upstream-verified SHAs/
  version comments and chosen literals; run actionlint + zizmor and workflow
  tests; document GitHub default-setup admin switch (default setup disabled
  with user confirmation; `PATCH
  /repos/Silasoa/tolkira/code-scanning/default-setup` `{"state":"not-configured"}`
  executed and `GET` verified `state: not-configured` on 2026-12-22; advanced
  run `50934069483` on `3e815ed` green with SARIF uploaded, prior run
  `50931169267` on `d712cdc` failed SARIF processing while default setup was
  enabled), weekly schedule override of B-073, code-scanning workflow in
  `SECURITY.md`/`ARCHITECTURE.md`/`CONTRIBUTING.md`, and the complete 32-open
  CodeQL alert inventory (2026-12-22 snapshot; Scorecard SARIF later adds 11
  separate Scorecard code-scanning alerts #37–#47, not CodeQL/B-097 findings):
  inherited default-setup #1 fixed by S7 (verified fixed
  2026-12-20), #3 open until S21, #6 open test-only (scheduled for fix in S23's
  test helper), #2/#4/#5 dismissed test-only; advanced-run #7–#36 (run
  `50934069483` on `3e815ed`, `security-and-quality`) source #12/#13 scheduled
  in S23 B-095, scripts #7–#11 in S23 B-096, tests/fixtures #14–#36 (23) in S23
  B-097 (#14–#23/#34 test-code fixes, #6 test-helper fix, #24–#33/#35–#36
  dismissed as used-in-tests later in S23 after test-code fixes/verification
  and read-only alert-state checks, user-approved 2026-12-22; no API calls
  or dismissals in S10). Review set: SCR, CR, DAR, STR,
  SEC; commit S10.
  - 10.2 Done note (2026-12-22): implementation `65791bb`; docs `d712cdc`;
    follow-up docs/state corrections `3e815ed` and `805d6ba`; round-2 fixer
    `6f1f94c` (scanner tests) and docs in this commit. User confirmed the admin
    switch; `GET
    /repos/Silasoa/tolkira/code-scanning/default-setup` verified `state:
    not-configured` on 2026-12-22; advanced run `50934069483` on `3e815ed` green
    with SARIF uploaded (prior run `50931169267` on `d712cdc` failed SARIF
    processing while default setup was enabled). `npm run check` green (160
    files, 3,679 passed, 58 skipped; coverage 95.88/90.30/97.20/96.99; typecheck,
    lint, knip, format and build green); actionlint 1.7.12 exit 0; zizmor 1.33.1
    `--offline --persona=regular` no findings (6 ignored, 13 suppressed); `npx
    openspec validate ci-gate-agent-model --strict`, `npm run hygiene` and
    `npm run package:check` green. Reviews SCR/CR/DAR/STR/SEC after rounds:
    round-1 blockers fixed in `f68c4c4`/`3e815ed`/`805d6ba`; round-2 scanner
    blocker fixed in `6f1f94c` and alert-inventory/docs blockers fixed in this
    commit; blind re-review follows this commit (no final PASS claimed here).
  - S10 final evidence (2026-12-22, `7775787`): TDD-Red `9b7ae5b`;
    implementation `65791bb`; docs `d712cdc`, `3e815ed`, `805d6ba`, `e88b8d2`,
    `b99752d`; hand-scanner fixer rounds `f68c4c4`, `6f1f94c`, `152ece8`,
    `80f8146`, `9494beb`, `baf188b`, `0ff02ea`, `27576bb` (all superseded by
    `c10e887`). Parser rewrite `c10e887` replaces the heuristic scanner with
    `yaml@2.9.1` (exact devDependency) and AST helpers in
    `test/workflow-config-helpers.ts` (dev-only:
    `package.json`/`package-lock.json` and packed tarball metadata bytes/hash
    change; no runtime or bundle change;
    S10 slice-wide also updates packed `SECURITY.md` as a documented docs
    change, so no other packed file content changes beyond the `package.json`
    metadata and S10 docs). Final fixer `7775787` adds structural explicit-key
    rejection via `keepSourceTokens`/CST, hardened `uses`/checkout extraction
    and the design tarball wording. Verification at `7775787`:
    `npx vitest run test/workflow-config.test.ts` 87 passed; `npm run check`
    green (160 files, 3,712 passed, 58 skipped; coverage 95.88/90.3/97.2/96.99);
    `npm run hygiene` ok (1,102 tracked files / 832 commits at `7775787`);
    `npm run package:check` green (100 entries, publint/attw good under
    existing ignores); `npx openspec validate ci-gate-agent-model --strict`
    valid; `npm audit` 0 vulnerabilities; actionlint 1.7.12 exit 0; zizmor
    1.33.1 `--offline --persona=regular` no findings (6 ignored, 13
    suppressed). Reviews on final state: SCR PASS (`c10e887`), STR PASS
    (`c10e887`), CR PASS (`c10e887`; re-review 9 PASS at `7775787`), SEC PASS
    (`7775787`), DAR PASS (`7775787`); prior-round SCR/CR/SEC blockers fixed
    across the listed commits. CI/CodeQL: CodeQL `51039232919` and CI
    `51039233192` on `c10e887` green (run IDs verified via GitHub API);
    CodeQL `51044565366` on `7775787` success; CI `51044565519` on `7775787`
    in progress when checked (2026-12-22; final post-docs CI run can be noted
    by the coordinator). Tasks 10.1/10.2 remain implementation-complete only;
    no release, tag, stage or publish is claimed.

## 11. S11 — OpenSSF Scorecard workflow (publishes public results)

- [x] 11.1 Before pinning tests or action SHAs, verify exact upstream Scorecard
  publishing permissions/restrictions from official docs/action metadata and
  record evidence: required top-level read-only permissions/restrictions (no
  write permissions or env/defaults), required job permissions including
  whether `actions: read` is required alongside `contents: read`,
  `security-events: write` and job-scoped `id-token: write`, trigger
  restrictions (`workflow_dispatch` experimental), approved action allowlist,
  Ubuntu runner and no job env/defaults/containers/services. Then TDD-Red: add
  workflow contract tests for Scorecard triggers (`push` main +
  `workflow_dispatch`, no weekly `schedule`; B-073 preference kept unless the
  recorded upstream evidence requires a documented change), permissions (top
  `contents: read` only; job `contents: read`, `security-events: write`,
  `id-token: write`, plus `actions: read` only if verified required; only
  Scorecard job has `id-token: write`), no top/job env/defaults, Ubuntu runner,
  approved action allowlist, pins/comments, checkout credentials,
  `publish_results: true`, results/upload-sarif wiring, timeout, no
  secrets/`pull_request_target`, and the recorded upstream publishing
  restrictions; keep workflow scan tests green.
  Done: upstream evidence recorded in `163f4f7`
  (`s11-upstream-evidence.md`, retrieved 2026-12-22 from official docs/action
  metadata/source): pins `ossf/scorecard-action` v2.6.0
  `23f22cd43608bae7a1f1fa2603d7314dee9538a5`, `actions/checkout` v7.0.1
  `3d3c42e5aac5ba805825da76410c181273ba90b1`, `github/codeql-action/upload-sarif`
  v4.39.7 `536ab0cf61cdc964bbc218ac93b5274e7c297b2c`; top-level `contents: read`
  only with no top-level write/env/defaults; job `contents: read`,
  `security-events: write` and job-scoped `id-token: write`; `actions: read`
  not required and omitted for this public repository; no job
  env/defaults/containers/services/run steps, one Ubuntu hosted runner,
  approved action allowlist (checkout, scorecard-action, upload-sarif);
  `workflow_dispatch` upstream-experimental (dispatch on `main`);
  `fail_on_publish_error: false` keeps publish failures non-fatal and findings
  alone do not fail CI; `cache-mode` omitted (actionlint 1.7.12 rejects it);
  public API/badge/viewer endpoints recorded; expected Branch-Protection finding
  for unprotected `main` documented with no branch-protection/ruleset change.
  TDD-Red `bb06e20` added 24 new Scorecard tests failing for the missing
  workflow while 87 existing tests passed (`red-run-s11.md`).
- [x] 11.2 Add `.github/workflows/scorecard.yml` with upstream-verified
  SHAs/comments and `publish_results: true` + job-scoped `id-token: write`,
  based on the recorded 11.1 evidence; verify public Scorecard API/badge
  publication and experimental `workflow_dispatch` behavior, recording any
  limitation without adding a weekly cron; run actionlint + zizmor and workflow
  tests (fix or document any publishing-permission/lint findings without
  unreasoned suppression); document public results/badge (no claim about
  replacing an upstream scan) and expected Branch-Protection finding
  (unprotected main; no settings/ruleset change); update
  SECURITY/ARCHITECTURE/CONTRIBUTING docs and S20 backlog (B-073 notes
  Scorecard public publishing, no new weekly cron). Review set: SCR, CR, DAR,
  STR, SEC; commit S11.
  Done: implementation `9bb103a` (workflow + SECURITY/CONTRIBUTING/ARCHITECTURE/
  BACKLOG docs + workflow-list pins), permissions docs `8538523`, fixer
  `43162bb` (design slice-map row, generic pin contract per "Pins stay current"
  plus Dependabot-style regression, default-branch guard/push-filter hardening,
  top-level concurrency wording, S12 badge note, split test-file trigger note;
  112 workflow tests). Verification at `43162bb` (2026-12-22):
  `npx vitest run test/workflow-config.test.ts` 112 passed; `npm run check`
  160 files / 3,737 passed / 58 skipped, coverage 95.88/90.3/97.2/96.99;
  `npm run hygiene` ok (1,105 tracked files / 838 commits at `43162bb`);
  `npm run package:check` 100 entries; `openspec validate ci-gate-agent-model
  --strict` valid; `npm audit` 0 vulnerabilities; actionlint 1.7.12 exit 0;
  zizmor 1.33.1 `--offline --persona=regular` no findings (6 ignored, 13
  suppressed). Scorecard public evidence: runs `51055217983` (push `9bb103a`),
  `51055476533` (`workflow_dispatch` `9bb103a`, experimental publishing
  verified on `main`), `51056139271` (push `8538523`), `51059841905` (push
  `43162bb`) all success; public API
  `https://api.scorecard.dev/projects/github.com/Silasoa/tolkira` HTTP 200
  score 5.9 at commit `43162bb` (2026-12-22T12:40:41Z; earlier `8538523`
  publication 12:22:06Z), badge and viewer HTTP 200, Scorecard SARIF/code-
  scanning analyses present (local, online-scm, branch-protection categories;
  expected Branch-Protection warning for unprotected `main`; Scorecard SARIF
  later added 11 open Scorecard code-scanning alerts #37–#47 created
  2026-12-22T12:17:23Z, separate from the 32 CodeQL alerts and not
  CodeQL/B-097 findings). Reviews final
  state: STR PASS (`8538523`), SEC PASS (`8538523`; re-review PASS `43162bb`),
  SCR/CR/DAR initial blockers fixed in `43162bb` and re-reviews PASS on
  `43162bb`. CI: run `51056139316` on `8538523` had an unrelated transient
  Node-22 failure in `test/display-uri-perf-s9.test.ts:522` (heap 342.4 vs
  <320 MiB); `check (22)` passed on `43162bb` (CI `51059841826`), where as
  observed hygiene, workflows, check (22/24/26), check-windows and package jobs
  succeeded, the e2e job succeeded (completed 12:48:50Z), and e2e-macos was
  still queued with the overall run queued at check time; CodeQL
  `51059841862` and Scorecard `51059841905` on `43162bb` succeeded. The
  post-docs CI run/evidence is appended by the coordinator if pending. No
  release, tag, stage or publish is claimed.

**Product wins, docs cleanup and release**

## 12. S12 — Public docs and positioning cleanup

- [x] 12.1 Update README competitor facts/check date/stale 0.6.0 qualifiers,
  rename the version-pinned screenshot and update public references, add B-058
  untrusted/CI rationale to README/AGENT-SNIPPET, refresh the agent snippet with
  the complete 0.9 flag/surface summary (exit codes including gate 3, details,
  index, generic, email/PDF options as applicable), add the README OpenSSF
  Scorecard public badge/link deferred from S11 §6.2 (`publish_results: true`
  publishes results publicly; make no claim about replacing an upstream scan),
  update package.json description for cucumber-html-reporter migration, and
  update metadata pins.
  Done: implementation `bedd729` (README competitor facts/check date 2026-12-19,
  removed stale 0.6.0 qualifiers, Scorecard badge, cucumber-html-reporter
  migration link, B-058 rationale in README/AGENT-SNIPPET, refreshed agent
  snippet for implemented 0.9 surfaces, screenshot rename
  `docs/comparison/tolkira-report.png` R100/bytes unchanged/not packed,
  package.json description + `playwright`/`playwright-json` keywords,
  `test/index-docs.test.ts` pin update intentional). Fixers: `98f94b8`
  (DAR/MKT/PSA blockers: AGENT-INTERFACE static paragraph restored, stale
  qualifiers in GLOSSARY/ARCHITECTURE/LIMITATIONS/BACKLOG cleaned, trends.ts
  comment recorded under B-081, design S12 slice-map row packed-bytes accuracy,
  AGENTS.md name rule + ADR 0003 public-safe release-check line, README Four
  built-in themes, compat warnings wording, MCHR 4.x, `--index`
  classification, AGENT-SNIPPET `--details` clarity) and `c7b838a` (MKT round-2
  wording: AGENT-SNIPPET `--details` explicit subject, MCHR 4.6 or newer, README
  offline cell qualification, PRODUCT MCHR Messages since 4.6, research note
  wording).
- [x] 12.2 Remove public market-evidence download figures and preliminary
  name/trademark notes from `docs/PRODUCT.md` (move internal material only to
  local gitignored `research-internal/`, never tracked), scan public docs for
  residual private figures/notes, verify no invented numbers/local paths.
  Hygiene + MKT/DAR/PSA review (CR if package metadata/test pins touched);
  commit S12.
  Done: implementation `bedd729` removed the `docs/PRODUCT.md` market-evidence
  download figures and preliminary name/trademark notes (moved only to local
  gitignored `research-internal/public-docs-cleanup-2026-12-22.md`, not tracked
  or packed), keeping public-safe non-affiliation wording; fixer `98f94b8`
  added the public-safe ADR 0003 release-check line and `c7b838a` corrected the
  PRODUCT MCHR Messages version line. Reviews final state: CR PASS (`bedd729`),
  DAR re-review PASS (`98f94b8`), PSA re-review PASS (`c7b838a`), MKT
  re-review PASS (`c7b838a`). Verification at `bedd729`: `npm run check` green
  (160 files, 3,737 passed, 58 skipped; coverage 95.88/90.3/97.2/96.99); fixer
  rounds docs-only: focused docs/details tests 79 then 139 passed,
  format/hygiene/package:check green; `npm run hygiene` ok (1,105 tracked
  files, 842 commits at `c7b838a`); `npm run package:check` 100 entries;
  openspec strict valid; tarball 840,145 -> 841,667 B (+1,522 B at `bedd729`)
  due packed README/docs/package.json metadata bytes, screenshot not packed,
  `docs/PRODUCT.md` not packed, no runtime/report/dist
  bundle change; no src/dist/workflow changes. CI/CodeQL: CodeQL `51065192109`
  and Scorecard `51065191989` on `bedd729` success, CI `51065192362` cancelled
  (superseded); CodeQL `51067870174` and Scorecard `51067869832` on `98f94b8`
  success, CI `51067869844` cancelled (superseded); CodeQL `51069853905` and
  Scorecard `51069853978` on `c7b838a` success, CI `51069853877` queued at
  check time (hygiene, check 22/24/26, workflows and package green;
  check-windows/e2e in progress, e2e-macos queued); post-docs CI note left to
  the coordinator if pending. No release, tag or publish is claimed.

## 13. S13 — Playwright file-level grouping option

- [x] 13.1 TDD-Red: add adapter/summary/HTML/baseline tests for `--playwright-
  group-by project|file` / `playwrightGrouping` (multi-file project split,
  multi-project same file, inherited file, no project, rules, run errors,
  invalid values exit 2, default project mode byte-identity, stream/compat
  exclusion, grouping-mode baseline identity), plus browser fixture coverage.
  Done: Red `a2c47ea` (22 tests: 20 failed, 2 guards passed; browser 2 failed in
  `beforeAll`; evidence in `red-run-s13.md`).
- [x] 13.2 Implement option threading/grouping/naming; update help,
  `PLAYWRIGHT-JSON.md`, `AGENT-INTERFACE.md`, `ARCHITECTURE.md` and migration
  note that baselines need the same grouping mode/re-baseline; run focused
  tests, browser e2e, host row 3 with option evidence (or written exception).
  Review set: SCR, CR, DAR, STR, UXR, CMP, SEC; commit S13.
  Done (2026-12-22): `BaselineRenderOptions.playwrightGrouping` validated
  before input resolution on file APIs; grouping travels on
  `ResolvedInputs.grouping` to the Playwright parser only; file mode splits
  project › file features with deterministic collision-safe URIs, describe-path
  rules, inherited/explicit files, no-project fallback, unchanged scenario
  identity and run-level errors; CLI exact lowercase `--playwright-group-by`,
  plan/execute/help wiring; docs and deliberate declaration/parity/help pins
  updated. Verification: S13 22/22 and browser spec 2/2 Chromium; host row 3
  option evidence in `docs/DROP-IN-VALIDATION.md` (default/project bytes
  unchanged; file split 3 → 40 features, same 123 scenarios; same-mode baseline
  clean, cross-mode mismatched); bundles after the docs/readability fixer clean
  build: `dist/cli.js` 481,455 B (ceiling 481,500, headroom 45) and
  `dist/index.js` 410,986 B (ceiling 411,000, headroom 14), compat 18,696/300 B
  unchanged; ceilings untouched. `npm run check` 169 files, 3,835 passed,
  63 skipped (coverage 96.45/91.51/97.31/97.52); `npm run package:check` 100
  entries; `npm run hygiene` ok; strict OpenSpec valid; `npm audit` 0; details
  and residuals in `s13-evidence.md`.

## 14. S14 — Slowest scenarios opt-in panel

- [x] 14.1 TDD-Red: add unit/render tests for `--slowest <n>` validation
  (range 1–50, strict integer, requires out/pdf), API option error and type
  narrowing (`slowest` absent from summarizeReport/stream types), ordering/ties/
  cap/executed non-skipped rows only/labels/links/escaping/localized en/de with
  note `{count}` = shown rows/static/print/no-flag byte identity; pin conditional CSS/asset-size
  evidence; e2e at 320 px/200%, no-JS, print.
  Done: Red `a694aa7` (25 targeted tests: 22 failed, 3 guard tests passed;
  Chromium browser Red 6/6 failed in `beforeAll`; deliberate `Second scenario`
  Red correction recorded in `red-run-s14.md`).
- [x] 14.2 Implement server-rendered panel, CSS reuse/conditional styling,
  catalog keys and help/docs (`AGENT-INTERFACE`, `I18N`, `ARCHITECTURE`,
  `LIMITATIONS`); run focused tests, browser e2e, report-shell host rows 1–5 or
  written exception. Review set: SCR, CR, DAR, STR, SEC, UXR, ILA, CMP, PCA
  (checkpoint asset-size evidence); commit S14.
  Done (2026-12-22): implementation `be8ae5c`; `6cae4a5` (parent) added the
  S24/S25 contract and `529e357` fixed its blockers and raised the client cap
  to 17,000 B; fixer `e773bfc` resolved round-1 STR/UXR/DAR blockers. Final
  reviews PASS: SCR, CR, SEC, ILA, CMP, PCA (initial) and STR, UXR, DAR
  (re-review on `e773bfc`). Verification: S14 targeted Vitest 25/25; browser
  spec 7/7 on Chromium, Firefox and WebKit (21/21); `npm run check` 172 files,
  3,860 passed, 63 skipped (coverage 96.46/91.58/97.33/97.54);
  `npm run package:check` 100 entries; `npm run hygiene` ok; strict OpenSpec
  valid; `npm run format:check` clean; `npm audit` 0; host rows 1–5 refreshed
  in `docs/DROP-IN-VALIDATION.md` (34/34 no-baseline outputs byte-identical;
  opt-in `--slowest 3` sizes/hashes recorded); bundles `dist/cli.js` 484,802 B
  (ceiling 487,500, headroom 2,698) and `dist/index.js` 413,284 B (ceiling
  416,800, headroom 3,516), compat 18,696/300 B unchanged (ceilings
  18,715/306); no release/tag/publish. Residual triggers in `docs/BACKLOG.md`;
  details and CI runs in `s14-evidence.md`.
  Budget note (2026-12-22): the S14 slowest-panel candidate measured
  `dist/cli.js` 484,868 B and `dist/index.js` 413,617 B, over the earlier
  481,500/411,000 B ceilings. The user approved raising the 0.9.0 ceilings to
  `dist/cli.js` 487,500 B and `dist/index.js` 416,800 B (compat unchanged
  18,715/306 B; `preChangeBytes` stay 423,054/370,611 B) covering S14/S24/S25.
  The S14 review-fixer final build measured `dist/cli.js` 484,802 B (headroom
  2,698 B) and `dist/index.js` 413,284 B (headroom 3,516 B) within the same
  ceilings. The 2026-12-22 fresh public-safe market check found no peer matching
  or exceeding Tolkira across all tested axes (peers can lead on specific
  axes); Tolkira remains the smallest feature-rich single-file offline report
  on the tested shared fixtures (qualified tested-fixtures claim); S20
  re-baselines final 0.9.0 sizes.

## 15. S15 — Email configurable failure cap (B-026)

- [x] 15.1 TDD-Red: add CLI/API/email tests for `--email-limit <n>`/`maxFailed`
  default 5, boundaries 1/50, invalid/missing-email usage, extra failures plural
  and omissions, typical long-name 50-row <100 KB budget (escape-heavy names or
  messages can exceed it), default email byte identity,
  locale behavior.
  Done: Red `07fd355` (25 targeted tests; 21 failed, 4 guard passed; record
  [`red-run-s15.md`](red-run-s15.md)).
- [x] 15.2 Implement option validation/render cap, update help/EMAIL/
  AGENT-INTERFACE and tests; run focused tests, browser/email host rows 1–5 or
  written exception. Review set: SCR, CR, DAR, STR, UXR; commit S15.
  Done (2026-12-22): Red `07fd355`, implementation `d7cee72`, fixer `1e3af01`;
  mixed-ownership accepted exception: `d7cee72` also carried unrelated S26/S27
  `tasks.md` header/§21 hunks from the shared worktree, reconciled in `5fa3fbd`,
  history not rewritten (repo rule forbids rewriting pushed history). Reviews
  final PASS: CR/DAR/STR/UXR initial with residuals fixed by the fixer (real
  200 % computed-font doubling browser check, default wording in DESIGN/
  AGENT-INTERFACE, `email.moreFailures` description, Red record counts); SCR
  re-review PASS on `1e3af01`. Verification: S15 targeted 25/25; full
  `npm run check` 177 files / 3,894 passed / 63 skipped, coverage 96.47%
  statements / 91.62% branches / 97.33% functions / 97.54% lines; email e2e
  18/18 across 3 engines including the real 200 % computed-font test; full e2e
  654 passed / 12 skipped with 6 unrelated Firefox clipboard timeouts that pass
  9/9 in isolation; `npm run package:check` 100 entries; hygiene, strict
  OpenSpec and npm audit 0 green. Final metrics/pins: bundles cli 487,391/
  487,500 B (109 B headroom), index 415,483/416,800 B (1,317 B), compat
  18,696/300 B; help 3,054 B pin; capabilities unchanged 1,463 B; host email
  rows 1–5 evidence: 6 input variants OK (`EMAIL ROW 1 OK`–`EMAIL ROW 5 OK`),
  default API emails byte-identical to 0.8.0; limitations: built CLI not packed
  tarball, host suites/Maven/Docker not re-run, host data has 0–1 failures, S20
  packed matrix remains. B-026 resolved; B-025 remains open for S16
  (16.1/16.2 unticked). Observed GitHub runs on `1e3af01`: CodeQL `51164256790`
  success, Scorecard `51164256683` success, CI `51164256970` cancelled by the
  following S26/S27 push after `check (22/24/26)`, `check-windows`, `hygiene`,
  `workflows` and `package` succeeded (`e2e`, `e2e-macos` cancelled). On
  `8ca46ff`: Scorecard `51166072004` success, CodeQL `51166072365` success and
  CI `51166072129` in progress at observation; post-docs CI run
  coordinator-updated if pending. No release, tag, stage or publish. Details:
  [`s15-evidence.md`](s15-evidence.md).

## 16. S16 — Email opt-in error snippets (B-025 subset)

- [x] 16.1 TDD-Red: add CLI/API/email tests for `--email-errors`/`includeErrors`
  off-by-default byte identity, snippet selection/sanitisation/newline collapse/
  200-code-point cap/HTML escaping/hostile ANSI+bidi+surrogates, missing message
  omission, German label, privacy/docs text, size budget.
  Done: Red `e7c816f` (24 targeted tests: 12 API/rendering, 6 CLI, 6
  docs/help/catalog; 22 failed, 2 default-off byte guards passed; record
  [`red-run-s16.md`](red-run-s16.md)).
- [x] 16.2 Implement shared failure-message helper if needed, catalog key
  `email.errorLabel`, snippet rendering and option validation; update EMAIL/
  I18N/AGENT-INTERFACE/SECURITY privacy notes. Run focused tests, email host
  rows 1–5 or written exception. Review set: SCR, CR, DAR, STR, SEC, UXR, ILA;
  commit S16.
  Done (2026-12-22): Red `e7c816f`, implementation `6c19c06`, fixer
  `78190e3`; final reviews PASS: SCR/CR/STR/ILA initial, DAR/SEC/UXR after
  fixer. Shared `selectFailureMessage`/`ERROR_STATUSES` in `src/summary.ts`
  used by CI and email; `EmailOptions.includeErrors` strict boolean
  validation; sanitized, collapsed, 200-code-point capped, escaped snippet
  under localized `email.errorLabel`; CLI `--email-errors` boolean with
  `--email` requirement, plan `emailErrors`, execute threading, help line;
  catalog 18 `email.*` keys and generated assets; EMAIL/I18N/AGENT-INTERFACE/
  SECURITY/LIMITATIONS/PRODUCT/ARCHITECTURE/DESIGN/AGENT-SNIPPET docs updated.
  Privacy: opt-in unredacted producer/failure text documented (paths, user
  names or tokens possible; no redaction mode; default emails add no
  source-location fields); 100 KB caveat documented (50 typical long rows stay
  under 100 KB; escape-heavy names or messages can exceed it). Three Red test
  defects corrected without loosening assertions (documented in
  `red-run-s16.md` and `s16-evidence.md`): CLI before-read case uses `--out`
  instead of `--email` for the missing-email check; emoji regex adds `u` flag;
  German scenario name avoids the `Fehler` label word. Budget: initial
  488,957/416,901 B, compacted 488,794/416,770 B; cli ceiling raised stepwise
  to 489,500 B under the recorded 2026-12-22 lead budget decision (index
  416,800 B unchanged, compat unchanged, client cap 17,000 B), parity fixture
  updated explicitly with fresh market comparison summary. Final bundles: cli
  488,794/489,500 B (706 B headroom), index 416,770/416,800 B (30 B), compat
  18,696/18,715 B and 300/306 B, client 16,604/17,000 B. Verification: S16
  targeted 24/24 at `6c19c06`, 26/26 after fixer added 2 docs tests; full
  `npm run check` 180 files / 3,918 passed / 63 skipped, coverage
  96.47/91.65/97.33/97.55 (implementation gate; fixer adds docs/tests only);
  email e2e 24/24 across 3 engines; full e2e 666 passed / 12 skipped;
  `npm run package:check` 100 entries; hygiene, strict OpenSpec, format check
  and `npm audit` 0 green. Pins: help/bare usage 3,139 B (`5ba4a42a…`),
  capabilities unchanged 1,463 B (`846c2768…`), parity manifest `832cda83…`
  (74 declarations / 81 dist / 100 tarball entries). Host email rows 1–5:
  default API emails byte-identical to 0.8.0, rows 1–2 add one `Error`/`Fehler`
  label + snippet, rows 3–5 unchanged; limitations: built CLI not packed
  tarball, host suites/Maven/Docker not re-run, host data 0–1 failures, S20
  packed matrix. ILA/UXR checks and details in
  [`s16-evidence.md`](s16-evidence.md). B-025 error-snippets subset resolved;
  `--meta` in email remains open. Observed GitHub runs: on `e7c816f` (Red)
  CodeQL `51167038332` success, Scorecard `51167038576` success, CI
  `51167038424` failed as expected on S16 Red tests; on `6c19c06` CodeQL
  `51170938653` success, Scorecard `51170938599` success, CI `51170938663`
  cancelled by the following push after workflows, check (22/24/26), hygiene,
  check-windows and package succeeded (e2e/e2e-macos cancelled); on `78190e3`
  CodeQL `51174217602` success, Scorecard `51174217763` success, CI
  `51174217844` failed only on S17 Red tests from `bf206df`
  (`test/cli-pdf.test.ts`, `test/pdf-format*-s17.test.ts`; no S16 failure;
  hygiene/workflows success, e2e/package skipped). Post-docs CI
  coordinator-updated if pending. No release, tag, stage or publish.

## 17. S17 — PDF paper format (B-030)

- [x] 17.1 TDD-Red: add CLI/API tests for `--pdf-format a4|letter`/`format`
  validation, default A4 option/bytes unchanged, Letter option passed to engine,
  require `--pdf`, composability with PDF-only/report/email/JSON/manifest;
  update existing PDF API/default print-state pins to the MODIFIED requirements.
  Done: Red `bf206df` (3 new test files, 18 S17 tests plus updated existing
  help pin; 15 failed / 168 passed in the 9-file Red run; record
  [`red-run-s17.md`](red-run-s17.md)).
- [x] 17.2 Implement format option/mapping and docs/help/PDF/AGENT-INTERFACE;
  unit mock pins options, PDF integration smoke verifies page dimensions;
  record PDF/print host rows 1–5 or written exception. Review set: SCR, CR, DAR,
  STR, UXR; commit S17.
  Done (2026-12-22): Red `bf206df`, implementation `aa6756a`, separate review
  fixer `5f15859` (full SHAs in [`s17-evidence.md`](s17-evidence.md)). Reviews
  PASS: initial SCR, CR, STR and UXR PASS; DAR blocker (stale forward-looking
  S26 baseline/ceiling numbers) plus CR/SCR/UXR doc/comment/cast residuals fixed
  by the fixer; DAR re-review PASS on `5f15859`.
  `PdfOptions.format?: 'a4' | 'letter'` validated before engine launch and
  mapped to Chromium `format: 'A4'`/`'Letter'` with unchanged margins/print
  options/offline behavior; CLI `--pdf-format a4|letter` (exact lowercase,
  default a4, requires `--pdf`, invalid/empty/missing exits 2 before
  reads/writes, plan `pdfFormat` absent by default, explicit a4 passes
  `{ format: 'a4' }`, absent keeps undefined, composes with timeout and other
  outputs); help/PDF/AGENT-INTERFACE/README/LIMITATIONS/PRODUCT/COMPATIBILITY/
  ARCHITECTURE/AGENT-SNIPPET/DESIGN/BACKLOG/llms docs updated; capabilities and
  default report/summary bytes unchanged; help pin 3,239 B
  (`e9ed3973…`, unchanged by fixer); parity fixture regenerated explicitly
  (manifest `8248701a…`, 74 declarations / 81 dist entries / 100 tarball
  entries; `dist/pdf.d.ts`/`dist/cli/plan.d.ts`/`dist/cli/args.d.ts` changed,
  public hashes and report hash `df1f7203…` unchanged). Budget: initial
  489,830/416,996 B, compacted 489,813/416,979 B (historical pre-review-fixer);
  the S17 review fixer JSDoc update added 10 B to each bundle, giving final
  489,823/416,989 B; under the recorded 2026-12-22 lead budget decision both
  ceilings raised stepwise to 490,500/417,500 B (headroom 677/511 B; compat
  18,696/300 B and client 16,604/17,000 B unchanged) with the fresh 2026-12-22
  market comparison (no equal/superset peer; qualified smallest feature-rich
  single-file offline report on tested fixtures; peers can lead on specific
  axes; bundle ceiling is an engineering budget). One Red test-defect
  correction recorded in `red-run-s17.md`/evidence: the S17 CLI mock lacked
  `DEFAULT_TIMEOUT_MS`, needed once the capabilities check ran; no assertion
  weakened. Verification: S17 targeted 18/18; focused 14-file run at `aa6756a`
  603 passed/1 Windows-only skipped; fixer focused re-run 578 passed/1 skipped
  (13 files without `test/cli-pdf.test.ts`); full `npm run check` green at
  `aa6756a` (183 files, 3,938 passed, 63 skipped; coverage 96.48% statements /
  91.69% branches / 97.33% functions / 97.55% lines); Chromium
  `test/e2e/pdf.spec.ts` 4/4 including Letter CLI/API MediaBox/inset/text/
  screenshot parity; full `npm run test:e2e` 667 passed/14 skipped/0 failed;
  PDF/print host rows 1–5 (six input variants, A4 595.91998x842.88 pt and
  Letter 612x792 pt, 12 mm insets, preserved screenshots) passed on built
  `dist/cli.js` with pinned 0.8.0 host inputs (built CLI not packed tarball;
  host suites/Maven/Docker not re-run; English inputs; full packed matrix at
  S20); details in [`s17-evidence.md`](s17-evidence.md). GitHub runs:
  `bf206df` CI `51172704478` failure (expected Red), CodeQL `51172704231`
  success, Scorecard `51172704322` success; `aa6756a` CI `51178030389`
  cancelled in e2e/e2e-macos after check/package success (next push), CodeQL
  `51178029971` success, Scorecard `51178030304` success; `5f15859` CI
  `51181470084` failure only from S18 Red tests in parent `e8511ad` (check
  jobs), CodeQL `51181470077` success, Scorecard `51181470204` success.
  Post-docs CI run pending at commit time; coordinator updates it. B-021/B-022
  header/page numbers are handled by S18 (`a1e461b`); S17 resolves the B-030
  Letter subset and leaves custom paper/landscape open. No release, tag, stage
  or publish.

## 18. S18 — PDF header and page numbers (B-021/B-022)

- [x] 18.1 TDD-Red: add CLI/API/PDF-engine mock tests for `--pdf-header`/
  `--pdf-page-numbers`, default unchanged (MODIFIED A4/header-free/API-state
  requirements), require `--pdf`, `displayHeaderFooter` templates (title
  escaped/capped/sanitized, pageNumber/totalPages, no URL/date), hostile title
  injection, API title default, CLI validation and docs pins; PDF e2e smoke with
  both flags. Done: Red `e8511ad` (3 new test files, 21 S18 tests plus updated
  existing help/default print-state pins and e2e helpers/3 Chromium smoke tests;
  targeted Red run 18 failed / 186 passed; Chromium PDF e2e 3 new failed; record
  [`red-run-s18.md`](red-run-s18.md)).
- [x] 18.2 Implement header/footer templates and title threading; update
  PDF/AGENT-INTERFACE/help docs and limits; record PDF/print host rows 1–5 or
  written exception. Review set: SCR, CR, DAR, STR, SEC, UXR; commit S18.
  Done (2026-12-22): Red `e8511ad`, implementation `a1e461b`, separate review
  fixer `b815832` plus docs-only `75d71e1` (S26 slice-row interleave note; full
  SHAs in [`s18-evidence.md`](s18-evidence.md)). Reviews PASS: initial
  SCR/CR/STR/SEC/UXR PASS; DAR blockers (stale post-S17 S26 budget references
  and the B-019 resolved-entry claim) plus residual cleanups fixed by the
  fixer; DAR re-review PASS on `75d71e1`.
  `PdfOptions.header?`/`pageNumbers?`/`title?` validated before engine launch
  (`header`/`pageNumbers` booleans, `title` string even when header off),
  title default `Tolkira report`/ignored without header, sanitized (controls/
  bidi stripped, whitespace collapsed, 200-code-point cap with ellipsis, no
  split surrogate) and HTML-escaped with attribute-like `onerror=` neutralized;
  enabled options set `displayHeaderFooter: true` with centered 8 px header/
  footer templates (`pageNumber`/`totalPages`, no URL/date/path), disabled
  template empty, default A4/Letter print object/bytes/timeout/engine view
  unchanged. CLI `--pdf-header`/`--pdf-page-numbers` booleans require `--pdf`
  before reads/writes, value forms exit 2 naming the option, plan properties
  `pdfHeader`/`pdfPageNumbers` absent by default, header forwards
  `{ header: true, title }`, page-numbers-only forwards `{ pageNumbers: true }`,
  no flags pass no new option keys; help/PDF/AGENT-INTERFACE/README/LIMITATIONS/
  PRODUCT/COMPATIBILITY/ARCHITECTURE/AGENT-SNIPPET/DESIGN/BACKLOG/CI/llms/ADR
  updated; capabilities 1,463 B (`846c2768…`), default report/summary bytes and
  catalogs unchanged. Intentional pins: help/bare usage 3,467 B (`8920a6bf…`);
  parity fixture regenerated explicitly (manifest `0768b0f3…`, 74 declarations /
  81 dist entries / 100 tarball entries; `dist/pdf.d.ts`, `dist/cli/plan.d.ts`,
  `dist/cli/args.d.ts` changed; public declaration hashes and report hash
  `df1f7203…` unchanged, `dist/index.d.ts` unchanged). Budget: initial
  491,908/418,095 B, reuse/compaction 491,892/418,079 B; under the recorded
  2026-12-22 lead budget decision both ceilings raised stepwise to
  493,000/419,000 B (headroom 1,108/921 B; compat 18,696/300 B under unchanged
  18,715/306 B ceilings, 19/6 B; client 16,604/17,000 B, 396 B) with the fresh
  2026-12-22 market comparison (no
  equal/superset peer; qualified smallest feature-rich single-file offline
  report on tested fixtures; peers can lead on specific axes; bundle ceiling is
  an engineering budget). One Red e2e test-defect correction recorded in
  `red-run-s18.md`/evidence: the whitespace-normalized PDF text was compared to
  a non-normalized expected title; expected normalized identically, no assertion
  weakened. Verification: S18 targeted 21/21; fixer focused 12-file run 464
  passed/10 skipped (initial 14-file run 496 passed/1 skipped); full
  `npm run check` green at `a1e461b` (186 files, 3,959 passed, 63 skipped;
  coverage 96.49% statements / 91.76% branches / 97.34% functions / 97.56%
  lines), and the fixer full check reached `test:coverage` with all pre-test
  steps green and only 16 failures in concurrent S19 Red tests (no S18/PDF
  failure); Chromium `test/e2e/pdf.spec.ts` 7/7 including A4/Letter CLI+API
  header/page-number and hostile API title; full `npm run test:e2e` 670
  passed/20 skipped/0 failed; `npm run package:check` 100 tarball entries with
  publint/attw green; `npm run hygiene` ok; strict OpenSpec valid; `npm audit`
  0; format:check clean.
  PDF/print host rows 1–5 (six input variants, A4/Letter/German header+page
  numbers, 12 mm insets, default report/shape parity, no `about:blank` URL,
  no output-path leak or temporary files) passed on built `dist/cli.js` with
  pinned 0.8.0 host inputs (built CLI not packed tarball; host suites/Maven/
  Docker not re-run; full packed matrix at S20); details in
  [`s18-evidence.md`](s18-evidence.md).
  B-019/B-022 wording corrected: page header/page numbers resolved in S18;
  fixed page-number limits and custom footer text remain under B-022; tagged
  PDF/accessibility B-027, size cap B-028, OS sandbox B-029, custom paper B-030
  and landscape remain open/unscheduled. S26 baseline updated post-S18 (top
  budget note/§27). GitHub runs: `a1e461b` CI `51184514947` cancelled in
  e2e/e2e-macos after workflows/check (22/24/26)/check-windows/hygiene/package
  success (next push), CodeQL `51184515317` success, Scorecard `51184515020`
  success; `b815832` CI `51187777255` cancelled (next push; hygiene success,
  other jobs cancelled), CodeQL `51187777156` cancelled, Scorecard
  `51187777257` success; `75d71e1` CI `51187893726` failure only from S19 Red
  tests in parent `7bd3c24` (check jobs and check-windows, 16 failed; hygiene/
  workflows success; package/e2e/e2e-macos skipped), CodeQL `51187893769`
  success, Scorecard `51187893788` success. Post-docs CI run pending at commit
  time; coordinator updates it. No release, tag, stage or publish.

## 19. S19 — B-076 final attempt label

- [x] 19.1 TDD-Red: add unit/e2e tests for retried scenario detail/incident
  showing localized `Final attempt` with positional Earlier attempts, single-
  attempt unchanged bytes, summary `attempt` raw unchanged, German label;
  update retry-evidence e2e. Done: Red `7bd3c24`, 16 failing S19 Vitest tests
  (10 rendering, 4 catalog/docs, 2 updated existing retry assertions) and 3
  failing Chromium retry-e2e tests; record [`red-run-s19.md`](red-run-s19.md).
- [x] 19.2 Implement conditional label, catalog key and docs/I18N/PLAYWRIGHT/
  AGENT-INTERFACE; run focused/browser tests and report-shell host rows or
  written exception. Review set: SCR, CR, DAR, STR, UXR, ILA; commit S19.
  Done (2026-12-23): Red `7bd3c24`, implementation `6eb8c86`, separate review
  fixer `41862d6` (full SHAs in [`s19-evidence.md`](s19-evidence.md)). Reviews
  PASS: initial SCR/CR/STR/UXR/ILA PASS; DAR blocker (stale deferred
  single-attempt label trigger wording in `docs/BACKLOG.md`) fixed by the fixer,
  DAR re-review PASS on `41862d6`. `report.finalAttemptMeta` (`Final attempt`/
  `Letzter Versuch`, 231 keys each, parity) conditionally replaces
  `report.attemptMeta` in scenario detail and incident metadata when
  `earlierAttempts.length > 0`; earlier attempts/order/cap, single-attempt
  `Attempt: <n>` bytes, summary raw `attempt`, client script and machine
  surfaces unchanged. Docs I18N/PLAYWRIGHT-JSON/AGENT-INTERFACE plus
  LIMITATIONS/README/GLOSSARY/DESIGN/BACKLOG updated; B-076 resolved and the
  deferred single-attempt label trigger wording updated. Intentional pins:
  parity fixture regenerated explicitly (manifest `c6706877…`, only
  `dist/i18n/catalogs.d.ts` changed to `dfba0cac…`, report hash `df1f7203…` and
  public declarations unchanged; unchanged by fixer); characterization only
  retried `playwright/real-run.json` changed `b12a51c2…` → `30b6015a…`;
  retried report deltas +3/+5 B (English/German) measured. Bundles under
  existing ceilings: cli 492,132/493,000 B (868 B), index 418,319/419,000 B
  (681 B), compat 18,696/300 B under 18,715/306 B, client 16,604/17,000 B. One
  Red test-defect correction documented: incident fixture has one
  detail/earlier block (incident row is a link), counts corrected 2 → 1 with
  all label/order assertions kept. Verification: S19 targeted 144/144; Chromium
  retry e2e 3/3; full e2e 670 passed/20 skipped/0 failed; `npm run check` 188
  files/3,975 passed/63 skipped, coverage 96.49/91.77/97.34/97.56;
  `package:check` 100 entries; hygiene, strict OpenSpec and audit 0 green;
  report-shell host rows 1–5 (six variants byte-identical to S18, no retries in
  host inputs, built CLI not tarball, host suites not rerun, full packed matrix
  S20) plus German 320 px/200 % browser check passed; details in
  [`s19-evidence.md`](s19-evidence.md). GitHub runs: `6eb8c86` CI
  `51190274427` cancelled with hygiene/workflows/check (22/24/26)/check-windows
  success and package/e2e/e2e-macos cancelled (next push), CodeQL `51190274478`
  success, Scorecard `51190274315` success; `41862d6` Scorecard `51192496258`
  success, CodeQL `51192496278` success, CI `51192496268` in progress at docs
  time (hygiene/workflows success, checks running; coordinator updates).
  Post-docs CI
  run pending at commit time; coordinator updates it. No release, tag, stage or
  publish.

## 20. S21 — CSP inline-script end-tag parser (CodeQL alert #3) — before S20

- [x] 20.1 TDD-Red: add unit/render tests for `inlineScriptHashes` start/end tag
  scanning: `</script >`, `</script foo>`, `</script/>`, `</SCRIPT>`, `</scriptx>`
  near-miss, quoted `>` attributes, script content containing `<script>`/later
  real end tag, non-JS type skip, dedupe/order, linear/bounded scanning and
  unchanged CSP hashes/meta/static `script-src 'none'` for existing reports;
  note alerts #2/#4/#5 dismissed test-only (no code change), #6 test-only and
  scheduled for fix in S23's test helper (not fixed by S21's `src` change), and
  advanced-run #7–#36 scheduled in S23. Done: Red `fc7729e`, 25 tests in
  `test/csp-inline-script-s21.test.ts`, 16 failed / 9 passed guard tests
  recorded in `red-run-s21.md`.
- [x] 20.2 Implement the HTML-compliant linear scanner replacing the regex;
  update any helper docs/tests; run focused render/static/report tests and
  hygiene. Review set: SCR, CR, DAR, STR, SEC; commit S21. Done (2026-12-22):
  original implementation `a00988e`; readable restorer keeps the pre-S21
  renderer/helpers/names/comments and replaces only `inlineScriptHashes` with
  the linear ASCII-whitespace scanner (diff vs `8e4cc9b` is scanner-only).
  25/25 S21 tests and the render/chunks/golden/static/baseline-filter/
  build-parity suites green; parity fixture regenerated via
  `parity:update -- --baseline="0.8.0 release tree at 4248020 with version
  literal 0.8.0"` (74 declarations / 81 dist entries / 100 tarball entries;
  declaration manifest `ad8f3b07…` and report hash `d941cd76…` unchanged;
  `preChangeBytes` stay 423,054/370,611/18,349/300 B). Bundles under the
  2026-12-22 user-approved S21 ceilings: `dist/cli.js` 480,847 B (ceiling
  481,500, headroom 653), `dist/index.js` 410,902 B (ceiling 411,000, headroom
  98), compat 18,696/300 B (ceilings 18,715/306); S20 re-baselines final
  sizes.

## 21. S20 — Release preparation — only after all slices including S21, S22, S23, S24, S25 and S26 are reviewed and green

Task-ID note: execution order runs §23 (S22), §24 (S23), §25 (S24), §26
(S25) and §27 (S26) before this §21 (S20); S27 is independent local dev
tooling in §28 and is **not** an S20 dependency (note availability if landed);
S14 landed at `be8ae5c`, S24 runs after S14, S25 runs sequentially after S24
and S26 runs sequentially after S25 (shared files/pins; no parallel S24/S25 or
S25/S26), and §21 waits for S21, S22, S23, S24, S25 and S26 green and
reviewed. PIR and DXR blind
reviews of the S22/S23/S20 contract additions PASSed on 2026-12-22 (contract
4d53117, clarifications aad9f9d); the S24/S25 contract additions PASSed PIR +
DXR re-review on 2026-12-22 (PIR on `529e357`, DXR on `2beeba1`). The S26/S27
contract additions PASSed focused PIR + DXR re-review on 2026-12-22 (contract
`5fa3fbd`, fixer `8ca46ff`; PIR and DXR re-review PASS on `8ca46ff`). The 2026-12-22 user approvals allowed B-097
golden-fixture dismissals in S23 only after test-code fixes and verification
(executed on 2026-12-22 in S23: 12 alerts dismissed and read back), and
enable GitHub immutable releases in S20 only after release-workflow
asset-before-publish ordering/read-back verification (enabled by the
coordinator on 2026-12-23: prior GET `{"enabled":false,"enforced_by_owner":false}`
on 2026-12-22, post-enablement GET `{"enabled":true,"enforced_by_owner":false}`
on 2026-12-23; applies only to new releases published after enablement, not
retroactively to existing releases; no retroactive signing). Tag/stage/publish
still require explicit per-version approval. S20-A (`b33c6c8`/`c6218ca`) and
immutable-release enablement landed and passed S20-A reviews on 2026-12-23;
S20-B (21.1/21.2/21.4) prepared 0.9.0 locally on 2026-12-23, and 21.3 (packed
host matrix/pre-release audit/final reviews) completed on `a32fd56` with CI
`51439630530` success; 21.5 (live post-approval verification) was completed
with PASS on 2026-12-24 after the 0.9.0 release. S27 local dev tooling (`npm run visual:gallery`,
gitignored `.tmp/visual-history/`, not packed, no CI/gate change) is available
in the workspace for visual inspection during release prep.

- [x] 21.1 Bump version to `0.9.0` in package metadata/lockfile; update
  README/release links, AGENT-INTERFACE capabilities/manifest examples, doc
  pins and build-parity/declaration/bundle baselines deliberately; record
  pre/post sizes and the 2026-12-20 user-approved B-088 exception (+10%,
  superseding the 2026-12-19 +6% approval and the earlier 2026-12-20 +8%
  approval, for `dist/cli.js` 423054 -> 465359 B ceiling and `dist/index.js`
  370611 -> 407672 B ceiling; compat stays +2% at 300/306 B and
  18349/18715 B); after the measured S9 round-5 overflow (470322 B) the user
  approved a later 2026-12-20 one-time S9 step raising `dist/cli.js` only to
  +12% over the 0.8.0 baseline (ceiling 473820 B = floor(423054 * 1.12),
  headroom 3498 B; `dist/index.js` stays +10% at 407672 B and compat stays
  +2% at 300/306 B and 18349/18715 B; further CLI growth needs trimming or a
  new explicit user approval); on 2026-12-21 the user approved the S9
  round-13 budget decision raising the 0.9.0 ceilings to `dist/cli.js`
  479500 B and `dist/index.js` 409500 B (compat stays 18,715/306 B;
  `preChangeBytes` stay 423054/370611 B), round-13 measured 479,320 B
  (headroom 180 B) and 409,385 B (headroom 115 B); round 14 remeasured
  479,396 B (headroom 104 B) and 409,461 B (headroom 39 B) within the same
  ceilings; on 2026-12-22 the user approved the S21 readable-scanner budget
  decision raising the 0.9.0 ceilings to `dist/cli.js` 481500 B and
  `dist/index.js` 411000 B after the readable scanner measured 480,752 B and
  410,807 B before the S22 fixes against the old 479500/409500 B ceilings
  (compat stays 18,715/306 B; `preChangeBytes` stay 423054/370611 B; built
  headroom 653/98 B, compat 19/6 B); the 2026-12-20 market comparison found no
  peer with an equal feature list and Tolkira remains the smallest
  feature-rich single-file report on the tested fixtures; on 2026-12-22 the
  user approved raising the 0.9.0 ceilings to `dist/cli.js` 487500 B and
  `dist/index.js` 416800 B (compat stays 18,715/306 B; `preChangeBytes` stay
  423054/370611 B) for S14/S24/S25 after the S14 slowest-panel candidate
  measured 484,868 B and 413,617 B (headroom 2,632/3,183 B; S14 review-fixer
  final build 484,802/413,284 B, headroom 2,698/3,516 B); S15 interleaved
  after S25 (email cap landed `d7cee72`/`1e3af01`), moving the measured sizes
  to `dist/cli.js` 487,391/487,500 B (109 B headroom), `dist/index.js`
  415,483/416,800 B (1,317 B headroom), compat 18,696/300 B (19/6 B) with
  `CLIENT_SCRIPT` 16,604/17,000 B (396 B); S16 then interleaved after S15
  (email error snippets), measured 488,957/416,901 B before compaction and
  488,794/416,770 B after reuse/compaction, and under the recorded 2026-12-22
  lead budget decision raised only `dist/cli.js` stepwise to 489,500 B
  (headroom 706 B) while keeping `dist/index.js` at 416,800 B (headroom 30 B),
  compat 18,715/306 B and the 17,000 B client cap; the 2026-12-22 fresh
  public-safe market check found no peer matching or exceeding Tolkira across
  all tested axes (peers can lead on specific axes); Tolkira remains the
  smallest feature-rich single-file offline report on the tested shared
  fixtures (qualified tested-fixtures claim). S17 then measured 489,830/416,996 B,
  compacted 489,813/416,979 B, and under the recorded 2026-12-22 lead budget
  decision raised both ceilings stepwise to the historical 490,500/417,500 B
  (post-fixer measured 489,823/416,989 B, headroom 677/511 B; compat
  18,696/300 B under unchanged 18,715/306 B ceilings; client 16,604/17,000 B);
  S18 then measured 491,908/418,095 B, compacted 491,892/418,079 B, and raised
  both ceilings stepwise to the current 493,000/419,000 B (headroom 1,108/921 B;
  S18 evidence). The recorded 2026-12-22 lead
  budget decision under user autonomy allows S26, after reuse/compaction and
  measured need, to raise `dist/cli.js` stepwise (index only on measured
  overrun) with the same fresh 2026-12-22 market comparison documented in
  BACKLOG/design/tasks/parity, never silently; S20 records measured final
  pre/post sizes and re-baselines the fixture.
  Done (2026-12-23, S20-B): Commit 1 `2b57000c8de0ec1afbb58ed1ab4ba67b6eba7bc8`
  (`2b57000`) bumped `package.json`, `package-lock.json` (root and
  `packages[""]`) and `src/version.ts` to `0.9.0` (no git tag), updated README
  Current release and comparison date line and `docs/AGENT-INTERFACE.md`
  capabilities/manifest version examples, and re-pinned version and
  version-bearing hashes (`test/smoke.test.ts`, `test/cli-equivalence.test.ts`
  `--version`/`--capabilities`, `test/cli-attachment-roots.test.ts` and
  `test/pdf-format-docs-s17.test.ts`/`test/pdf-header-docs-s18.test.ts`
  capabilities hashes, `test/render-incident-html.test.ts` manifest hash).
  Commit 2 `4e3ba68cf4d4c891c6e2512555f0c199786badae` (`4e3ba68`) updated
  `scripts/update-build-parity.mjs` (removed temporary `pinnedPreChangeBytes`
  423054/370611/18349/300 and `approvedCeilingBytes` 493000/419000), regenerated
  `test/fixtures/build/parity.json` with baseline label `0.9.0 release tree at
  2b57000 with version literal 0.9.0; S20-B re-baseline to measured 0.9.0
  bundles with standard +2% ceilings` and updated `test/build-parity.test.ts`
  and `test/display-uri-hardening-s9.test.ts` pins to preChangeBytes 492729 /
  418916 / 18696 / 300 and `floor(preChangeBytes * 1.02)` ceilings
  502583 / 427294 / 19069 / 306, declaration manifest
  `9ed211e542d54cd45f65244fd14d05089378660c87ec5295e601228550b3e59b` (only
  `dist/version.d.ts` changed among 74 declarations), public entry and report
  hashes unchanged (`79bfda0b…` byte-identical before/after bump), 81 dist and
  100 tarball entries. Pre/post sizes recorded in `s20-evidence.md` and
  BACKLOG B-072/B-088. Full gate green (details in `s20-evidence.md`).
- [x] 21.2 Write `docs/CHANGELOG.md` `[0.9.0]` (Added/Changed/Fixed/Security)
  with migration notes (no breaking schema; featureless baselines with
  `feature: ""`, blank/whitespace-only real-feature-name baselines and
  different Playwright grouping mode need re-baselining; other stored baseline
  URIs are re-normalised through `displayUri` when compared, so mismatches
  arise only where the stored fallback feature text changed or the old stored
  display text, after re-normalisation, still differs from the current display
  text; old baseline fallbacks may still render stale user-name text until
  re-baselined with 0.9.0; no automatic migration; S7 B-078 override, CodeQL
  weekly-schedule B-073
  override, Scorecard public publishing/no-new-weekly-cron decision and S20
  release attestation/immutability decisions; list
  intentional default changes and opt-in flags including B-085 flattened
  history I/O error details (read + stored-schema write-peek) and the S22
  property-test/S23 CodeQL-test-hygiene/S24 incident-filter/S25 collapsible
  incident-panel/S26 client UI bug-fix outcomes; mention S27 dev tooling
  availability if landed, not in changelog); verify/update
  `THIRD-PARTY-NOTICES.md` only if bundled dependencies changed; update
  `docs/BACKLOG.md` resolutions, partials and deferred-with-trigger entries
  (including the "Incident panel UX follow-ups" entry: record the S24
  filter-visibility finding resolved and keep the remaining deferred findings
  with their trigger; plus the S1 partial updates for B-035 summary/manifest locations,
  `--details` count-only summary warning and the S6 history revision trigger,
  B-073 override update with S22 property tests for four parsers and S23 CodeQL
  fixes, Scorecard public-publishing/no-weekly-cron record, B-078 S7 override,
  B-070 explicit deferral, B-085/B-086/B-087/B-090 resolution, B-095/B-096/
  B-097 resolution (S23 fixes verified post-push and the approved dismissals
  executed on 2026-12-22), CodeQL default-setup
  disabled admin-switch evidence, Scorecard
  public results/badge docs and `publish_results: true`/job `id-token: write`,
  the current CodeQL alert inventory (2 open CodeQL alerts on stale disabled
  default-setup instances after S23, 2026-12-22) plus the 11 separate Scorecard
  code-scanning alerts #37–#47 (not CodeQL/B-097 findings): inherited
  default-setup #1 fixed by S7, #3 fixed by S21, #6 fixed in S23's test helper,
  #2/#4/#5 dismissed test-only; advanced-run #7–#36: source #12/#13 fixed in
  S23 B-095, scripts #7–#11 fixed in S23 B-096, tests/fixtures #14–#36 fixed in
  S23 B-097 (#14–#23/#34 test-code fixes, #6 helper fix, #24–#33/#35–#36
  dismissed as `used in tests` in S23 after post-push verification, with
  per-alert dispositions and read-only alert-state verification performed,
  plus follow-up #48–#50 fixed); record release
  provenance/immutability/gradual
  Scorecard notes (immutable releases enabled in S20 per the 2026-12-22
  approval only after release-workflow asset-before-publish ordering/read-back
  verification) and post-approval live attestation verification); update
  `docs/LIMITATIONS.md`/
  `AGENT-INTERFACE`/snippet/README/PRODUCT/EMAIL/PDF/CI/I18N/PLAYWRIGHT docs.
  Done (2026-12-23, S20-B): Commit 1
  `2b57000c8de0ec1afbb58ed1ab4ba67b6eba7bc8` (`2b57000`) added
  `docs/CHANGELOG.md` `[0.9.0] - 2026-12-23` (Breaking/Added/Changed/Fixed/
  Security plus Migration notes block, moved Unreleased display-URI entries
  with clean `café` and pre-1.0 note, exact verified flags and schema-2/1/2/1
  no-version-bump notes, all requested baseline/URI re-baseline and override
  notes; S27 kept out of CHANGELOG per task text). BACKLOG updated for all
  listed resolved/partial/deferred items (B-050/067/069/077/078/073/030/021/
  022/026/076/070/085/086/087/090/095/096/097/088, S1 B-035/warning/revision
  partials, 0.8.0 MKT S12 cleanup, Incident panel UX follow-ups with S24
  resolved and all remaining triggers preserved, S27 availability, Scorecard
  FuzzingID #44 fixed and probe correction, current 2026-12-23 open alert
  inventory of 15 CodeQL + 10 Scorecard alerts with non-stale #87 and 12
  regenerated golden-fixture alerts explicitly tracked open for S20-C
  disposition rather than dismissed). `THIRD-PARTY-NOTICES.md` verified
  unchanged (`@cucumber/tag-expressions` 11.2.0 still the only bundled
  component; fast-check dev-only). Updated `LIMITATIONS.md`,
  `AGENT-INTERFACE.md`, README, CONTRIBUTING, SECURITY, ARCHITECTURE,
  DROP-IN-VALIDATION (CSS hardening reviews PASS on `46abc9d`, S20 matrix
  open) and `s20-evidence.md` S20-B evidence (sizes, tarball 878,807 B/100
  entries, immutable-release enablement JSON/read-back and new-releases-only
  scope, Scorecard probe correction, S20-A review PASSes and CI run states);
  AGENT-SNIPPET/PRODUCT/EMAIL/PDF/CI/I18N/PLAYWRIGHT docs verified already
  current. S27 availability recorded in tasks/DROP-IN/BACKLOG. Full local
  gate green (hygiene, `npm run check` 191 files/4,026 passed/64 skipped,
  `test:e2e` 721 passed/20 skipped across 3 browsers, `package:check` 100
  entries/878,807 B, `npm audit --audit-level=high` 0 vulnerabilities,
  strict OpenSpec validation); full details and SHAs in `s20-evidence.md`.
  Task 21.3 is completed below; only 21.5 remains open (post-approval only).
- [x] 21.3 Run the full five-row `docs/DROP-IN-VALIDATION.md` matrix on the
  packed 0.9.0 tarball with recorded host pins/results; run pre-release audit
  (identities, secret-scan categories, `gh api` alerts including read-only
  CodeQL alert state re-check, `gh secret list`,
  `npm view maintainers`, screenshot/release-note hygiene); run
  `npm run hygiene`, `npm run check`, `npm run package:check`,
  `npm run test:e2e`; final review including MKT/security sign-off and PSA for
  the final agent snippet/release notes; record gate evidence. Prepare release
  locally but **do not tag, stage or publish** until the user explicitly
  approves 0.9.0; then coordinator archives/updates specs after user approval.
  Done (2026-12-23, S20-C): local release preparation complete and verified on
  candidate `a32fd568c22f406ac9eafe8a1d9a768a07115a52`; release 21.5 and the
  maintainer release decision remain explicitly gated on per-version user
  approval of 0.9.0.
  - Packed-tarball five-row host matrix on `881a3fa` ALL 5 ROWS PASS
    (`s20-host-evidence.md`; npm 12.2.3 pack `878,807 B` / 100 entries, SHA-256
    `e9ae455f…`, shim sidecar JSON-deep-equal except one trailing LF, browser
    20/20, PDF A4/Letter/header/page numbers, email caps/snippets, `--details`,
    `--fail-on` exit 3/0/2, `--baseline` verified; host suites/Maven/Docker not
    re-invoked, pinned 0.8.0 host artifacts reused, Chromium-on-Windows scope).
  - Final-candidate tarball parity (`s20-host-evidence.md` section 10):
    re-packed from clean `git archive a32fd56` export with npm 12.2.3 (also
    `npm run package:check` green: 100 entries, publint `--strict`, attw pass):
    `879,878 B` (+1,071 B), SHA-256
    `3260c0365e6d1747db680a3784c843604854ed03cdeb0386a74ccb5ddbf5426d`; only
    5 packed docs differ from the `881a3fa` matrix tarball (`SECURITY.md`,
    `docs/AGENT-INTERFACE.md`, `docs/AGENT-SNIPPET.md`, `docs/EMAIL.md`,
    `docs/LIMITATIONS.md`), all 81 `dist/` files byte-identical. Note: a tag on
    the final bookkeeping commit will pack its then-current packed docs; the CI
    `package` job's digest is the authoritative signed/staged artifact.
  - Pre-release audit ALL 8 ITEMS PASS (`s20-audit-evidence.md`): identities
    clean, 0 token/private-key/private-email hits across tree and history,
    0 open secret-scanning alerts with push protection enabled, repo secrets
    names `NPM_TOKEN` only (release environment has 0 environment secrets),
    npm maintainer expected project account, screenshot/release-note hygiene
    clean, 100-entry allowlist clean. Recommended 122-word GitHub Release body
    (4 highlights + Breaking migration note + CHANGELOG link) recorded in
    `s20-audit-evidence.md` for manual use after approval.
  - Gate and CI: local `npm run hygiene`, `npm run check` (191 files, 4,027
    passed / 64 skipped), `npm run package:check`, `npm run format:check` and
    `openspec validate ci-gate-agent-model --strict` green; full e2e 721 passed
    / 20 skipped on `881a3fa` (no runtime/`dist` byte change after `881a3fa`).
    GitHub CI on `a32fd56` run `51439630530` completed `success` with all nine
    jobs `success` (`hygiene`, `workflows` actionlint/zizmor/shellcheck, `check`
    22/24/26, `check-windows`, `e2e` Linux, `e2e-macos` including the Option-Tab
    WebKit fix `7436554`, `package`); CodeQL run `51439630413` `success`;
    Scorecard run `51439630313` `success`.
  - Final reviews all PASS on committed candidate blobs: SCR, CR (byte-identity
    blocker fixed in `048f9d0` and re-review PASS), DAR (plus alert/doc check
    PASS), SEC security sign-off (plus doc check PASS), STR, MKT (research
    market-figure scrub `291497e` re-review PASS) and PSA (snippet baseline
    caveat and `--playwright-group-by`/`--slowest` re-review PASS).
  - CodeQL state after user-approved dispositions on 2026-12-23: #87 verified
    `state: fixed` at `2026-12-23T20:56:02Z` (fixed in test code by `b51099a`,
    not dismissed via API). Following explicit user approval of both digest
    questions, the 12 regenerated golden-fixture alerts (`#88–#91`, `#93`,
    `#94`, `#96–#101`) were dismissed with reason `used in tests` and comment,
    and stale disabled default-setup `#3`/`#6` with reason `false positive` and
    an explicit comment that they are fixed in advanced CodeQL analysis and are
    stale instances from the disabled default setup. All 14 dismissals were read
    back individually via `gh api` (`state: dismissed`, matching
    `dismissed_reason`) and a fresh `state=open` query returned **10 open
    code-scanning alerts total (0 CodeQL + 10 Scorecard)**. The 10 Scorecard
    alerts remain expected open with `main` unprotected (`#37`/`#38–#43`/
    `#45–#47`, `#44` `FuzzingID` `fixed`).
  - Only 21.5 remains open (strictly post-approval after explicit user 0.9.0
    approval).
- [x] 21.4 Add release asset attestation/signing workflow (D11): separate
  non-build `attest` job after `package` in the release workflow (no checkout,
  `npm ci`, build, pack, `NPM_TOKEN` or secrets; downloads same-run
  `tolkira-release` and `tolkira-sbom`; verifies tarball digest; job-scoped
  `id-token: write` and `attestations: write`, plus `artifact-metadata: write`
  only if upstream-verified required); require `publish` to wait on both
  `package` and `attest` (`needs: [package, attest]`) so no package is staged
  unless attestation succeeds; verify upstream `actions/attest`
  metadata/peeled SHA/version comment before pinning (no guessed pins; not the
  legacy `actions/attest-build-provenance`; if upstream verification fails,
  update/approve the contract before any fallback; no silent fallback); run it
  for tarball and CycloneDX SBOM producing Sigstore
  bundle files uploaded as `tolkira-provenance`; update workflow token-scope/
  ordering contract/tests (`test/release-workflow.test.ts`,
  `test/workflow-config.test.ts` and shared helpers) and fold the Scorecard
  suite into `test/scorecard-workflow.test.ts` per the S11 trigger;
  actionlint/zizmor must accept the new action/permissions without unreasoned
  suppression; document maintainer attachment of tarball, `.sha256`, SBOM and
  `.sigstore.json` bundle(s) to the GitHub Release after explicit approval and
  online/offline `gh attestation verify` commands; update `CONTRIBUTING.md`/
  `SECURITY.md`/`docs/ARCHITECTURE.md`/changelog/backlog; read back and record
  the current immutable-release setting (`enabled: false`,
  `enforced_by_owner: false` on 2026-12-22), then enable GitHub immutable
  releases (user-approved 2026-12-22; historical approval-date note: at that
  2026-12-22 snapshot not yet enabled and no immutable-release API call made —
  since enabled by the coordinator on 2026-12-23 after verification) only after
  the release-workflow asset-before-publish ordering
  check and read-back verification, record the result, and state it applies
  only to new
  releases; no retroactive signing of v0.7/v0.8; no tag/stage/publish/release
  without explicit 0.9.0 approval.
  Done (2026-12-23, S20-A implementation/reviews and S20-B bookkeeping): Red
  `b33c6c8556baf782897e4332956dcd0ee542270c` and implementation
  `c6218caa3daed9a3e929158d065e88ca7c951035` added the non-build `attest` job
  with upstream-verified pinned `actions/attest` v4.2.2
  (`1e69f48acb82d1966a394da916b4c1698aa569d6`, tag ref/metadata verified
  2026-12-23), `subject-path` only for tarball and CycloneDX SBOM,
  `tolkira-<version>.tgz.sigstore.json` and
  `tolkira-sbom.cdx.json.sigstore.json` uploaded as `tolkira-provenance`,
  `publish` `needs: [package, attest]`, job-scoped `id-token: write` and
  `attestations: write` only there and no `artifact-metadata: write`,
  checkout, build, secrets or `NPM_TOKEN` in `attest`. Workflow scanner
  approvals and `test/release-workflow.test.ts` (28), `workflow-config.test.ts`
  (95) and `scorecard-workflow.test.ts` (25; S11 split done) pass; S20-A
  blind reviews all PASS (SCR/CR/SEC/DAR/STR Ember round on `c6218ca` and
  independent cross-check round; CR also ran actionlint 1.7.12 and zizmor
  1.33.1 clean). CI `workflows` job PASS on `c6218ca` and on `7436554` (run
  `51427779713`). Immutable releases: prior GET
  `{"enabled":false,"enforced_by_owner":false}` (2026-12-22), coordinator
  verified asset-before-publish ordering (`CONTRIBUTING.md` release step 7) and
  enabled via `PUT` API on 2026-12-23; post-enablement GET
  `{"enabled":true,"enforced_by_owner":false}` (re-read by S20-B on
  2026-12-23), new releases only, no retroactive signing or mutation of
  v0.7/v0.8. No tag, stage, publish or GitHub Release was created. Live
  post-approval verification stays open in 21.5.
- [x] 21.5 Post-approval live attestation verification: only after the user
  explicitly approves the 0.9.0 tag/stage/release, observe the release workflow
  run on the approved `v0.9.0` tag, confirm the `attest` job succeeded,
  `publish` waited on it before staging, the Sigstore bundle artifact is
  attached to the GitHub Release with the tarball, `.sha256` and SBOM, and
  run/report `gh attestation verify` online and `--bundle` offline for both
  tarball and SBOM; record the result in tasks/BACKLOG and release notes. Never
  create a tag or release early to test this.
  Done (2026-12-24 — PASS; maintainer approved 0.9.0 per version, tag/release
  workflow/staging/GitHub Release executed after explicit approval):
  - Tag and pre-tag CI: annotated tag `v0.9.0` (tag object
    `a0e0f819251c93138cfdc6fe4827f6fe14f7cdcd`) points at commit
    `045cf601ae330984a7d1301d047f3d99b291ca12` (`045cf60`, tag not moved or
    recreated after release). Pre-tag CI run `51490234198` on `045cf60`
    finished with **all 9 jobs `success`**, including executed `e2e-macos`
    (`602 s`); CodeQL run `51490234203` `success` (0 open CodeQL alerts, 0
    secret-scanning alerts, 0 open Dependabot alerts).
  - Release workflow run `51494298067`: attempt 1 `gate-macos` was cancelled
    due to GitHub runner capacity only (not a test failure). Attempt 2
    (rerun failed jobs) succeeded: `gate-linux`, `gate-macos`, `package`,
    `attest` and `publish` all `success`. Job ordering verified: `publish`
    has `needs: [package, attest]`, so `attest` completed before staging;
    maintainer approved the `release` environment; `npm stage publish`
    signed provenance into the Sigstore transparency log at
    `logIndex=4577932721`.
  - npm staged publish and 2FA approval: staged package ID
    `1b625e5e-fbab-4bc6-9505-ccf124eb0b8d`, approved by the maintainer with
    2FA. `npm view tolkira version` = `0.9.0` and `dist-tags` `latest: 0.9.0`.
    Registry tarball downloaded via `npm pack tolkira@0.9.0` is **416,596 B**
    and **byte-identical** to the CI `package` job tarball: SHA-256
    `3272bd096d9971e7f05a62847aa24ed3e2b68b5dbe17dc6d079b695e2f39fa72`,
    shasum `4ecb4e0658f8ca0516182de891e86dbabbf77d2d`, integrity
    `sha512-yT0Wkp3NzLFbQiX4HehFuDhp1JXPzwbwGCiL31ImhejIXV2buEpXWbxqFEjELWJiDx5vEiiZ/8RmMSUJsdReAw==`,
    **97 files**, **0 `.map`** (packed `AGENT-INTERFACE.md`/docs byte updates
    since S28 candidate explain 416,596 B vs the earlier 416,590 B candidate).
  - GitHub Release `v0.9.0`
    (`https://github.com/Silasoa/tolkira/releases/tag/v0.9.0`, release ID
    `496197445`): created manually as **draft** first, all **5 assets**
    attached and SHA-verified against CI downloads **before** publish —
    `tolkira-0.9.0.tgz` (416,596 B), `tolkira-0.9.0.sha256` (84 B),
    `tolkira-sbom.cdx.json` (15,018 B), `tolkira-0.9.0.tgz.sigstore.json`
    (10,349 B) and `tolkira-sbom.cdx.json.sigstore.json` (10,400 B) — then
    published: `draft: false`, `prerelease: false`, `/releases/latest`
    resolves to `v0.9.0` (`make_latest` latest), and read-back confirms
    **`isImmutable: true`** (immutable-release enforcement confirmed live).
    Release body is short user-facing (~190 words: 4 highlights + Breaking
    migration note + CHANGELOG link).
  - Live `gh attestation verify` **PASS** for both `tolkira-0.9.0.tgz` and
    `tolkira-sbom.cdx.json` on the downloaded GitHub Release assets, both
    **online** (GitHub attestation API) and **offline** (`--bundle` using the
    attached `.sigstore.json` files): 1 attestation verified per asset per
    mode, SLSA v1 predicate `https://slsa.dev/provenance/v1`. Local asset
    mirror kept in temp for reference (not committed).
  - Meta-issue **#38** updated with the verification comment and **closed**
    on GitHub. Full gate and host evidence remain in `s28-evidence.md` and
    `s20-evidence.md`.
  - Archive checklist for `ci-gate-agent-model` (before archiving, post-release):
    decouple or rewrite docs tests hardcoding
    `openspec/changes/ci-gate-agent-model/...` paths
    (`test/featureless-messages-docs-s8.test.ts`,
    `test/display-uri-docs-s9.test.ts`,
    `test/email-errors-docs-s16.test.ts` and any other
    `git grep -n "openspec/changes/ci-gate-agent-model" -- test` match) to stable
    public specs/docs or archived locations so `npm test` stays green
    immediately after archive (recorded in `docs/BACKLOG.md` post-0.9.0
    governance decisions).

## 22. S9 revision — canonicalize-then-redact (supersedes 9.1/9.2 implementation and tests; old history stays above)

This block follows the user's 2026-12-21 decision after fourteen failed
fixer/review rounds to replace the four-pass raw-span-map design with
canonicalize-then-redact. Old section 9 entries and their pinned strings remain
historical evidence; no production, test or docs file is edited before 22.2-
22.3 pass. One change, one implementer, separate fixers; commits reference #38.

- [x] 22.1 Write the revised spec/design/tasks and test-impact plan:
  `design.md` §5.3 canonicalize-then-redact architecture (single canonical
  token stream with internal non-emitted gap tokens, fixed-point strict percent
  decoding, explicit VT-style terminal/control state machine, one pass of
  file/authority/drive/UNC/dot/home rules, gap-aware privacy rules, emission/
  analyzePath semantics, idempotence/linearity argument, benchmarks, bundle
  ceilings, migration note); replace stale four-pass/raw-slice/capped wording
  in `specs/input-formats`, `specs/report-rendering`, `specs/cli-api`,
  `proposal.md`, design slice map/risk row; add `s9-revision-plan.md` test
  impact inventory and effort estimate. Done: this spec commit; no `src/`,
  `test/`, `docs/` or `red-run-s9.md` change.
- [x] 22.1b Fold PIR/DXR pre-implementation blockers into the spec/design
  artifacts only: preserve the relative-never-redaction invariant with
  relative-with-gaps home/dot/drive/file examples and fast-path canonical-text
  condition (`features\login.feature` -> `features/login.feature`,
  `.\features\login.feature` -> `./features/login.feature`); add the
  fail-closed authority `@` fold for encoded separators before `@` with
  `%2F%40`/`%5C%40`/multi-layer examples; add the CSI drive-colon guard and
  gap-aware drive examples (`a\u001b[%3A/Users/...`,
  `\u001b[0C%3A/Users/...`); reorder drive/file removal before `mnt`+letter for
  WSL paths; add gap absorption across invalid percent bytes (`%C3%07%A9` ->
  `é`, `%C3%07%28` -> `%C3(`), lone-surrogate removal, exact visible-whitespace
  trim set and dot wording; state single-module/`dist/display-path.d.ts`
  byte-identical parity pins and render/summary/cli pin confirmations; add
  integration surfaces (manifest failure row, `--index` body, `--details`
  environment de-homing, step-definition `source` labels, encoded compat
  raw/display case); correct migration wording; extend effort/coverage/CHANGELOG/
  fixture/DROP-IN-VALIDATION/build-parity/bundle-checkpoint/perf-matrix/
  orphan-timing-file/docs-scan scope; record accepted trade-offs and keep
  standalone package extraction out of S9. Done: this blocker-fold spec commit;
  no `src/`, `test/`, `docs/` or `red-run-s9.md` change. Verified with
  `npx openspec validate ci-gate-agent-model --strict`, `npm run hygiene`,
  `npx vitest run test/display-uri-docs-s9.test.ts test/build-parity.test.ts`
  and `git diff --check`.
- [x] 22.1c Fold second-round PIR/DXR re-check blockers into the spec/design
  artifacts only (no `src/`, `test/`, `docs/` or `red-run-s9.md` change):
  retain leading `GAP` tokens for classification/pattern matching and omit them
  only on emission, with step 1 attempting `file:` before skipping GAPs (skip
  whitespace only; skip GAPs only after a consumed prefix) so
  `\u001b[0C%3A/Users/alice/proj/login.feature` and
  `\u001b[0f%69le:/home/<user>/proj/login.feature` still de-home to
  `proj/login.feature` (`absolute: true`); scope the authority `@` fold to
  literal `userinfo@host` in segment 0 or non-empty segment 0 plus segment 1
  beginning with `@` so ordinary path `@` is preserved
  (`file:///home/alice/proj/login%40x.feature` -> `proj/login@x.feature`,
  `file:///home/alice/proj/@scope/pkg/login.feature` ->
  `@scope/pkg/login.feature`,
  `file://localhost%5Chome%5C<user>%5Cproj/login%40x.feature` ->
  `proj/login@x.feature`) while `%5C%40`/`%2F%40`/multi-layer userinfo stays
  de-homed; restrict `GAP` substitution for `[A-Za-z]:`/`file:` to swallowed
  letters with a visible colon so `a\u0007/b` -> `a/b` and
  `a\u0007/Users/alice/proj/login.feature` -> `a/Users/alice/proj/login.feature`
  stay relative (`absolute: false`, `parts: []`), and make the CSI guard's
  gap-transparent lookahead skip removable controls/escape spans between `:`
  and `/`/`\` (`a\u001b[%3A\u0007/Users/alice/proj/login.feature` and
  `a\u001b[%3A\u001b[0m/Users/alice/proj/login.feature` -> `proj/login.feature`,
  `absolute: true`); replace the ambiguous `file:` home example with the
  concrete pair `file:home/<user>` -> `""` and
  `file:home/<user>/proj/login.feature` -> `proj/login.feature`; make `%HH`
  recognition GAP-transparent with internal GAPs absorbed
  (`features/%4\u00071.feature` -> `features/A.feature`,
  `features/%\u000741.feature` -> `features/A.feature`, `%C3%\u0007A9` ->
  `é`, keeping `%C3%07%A9` -> `é` and `%C3%07%28` -> `%C3(`); and tighten
  idempotence wording so the leading-marker guard applies only to
  absolute-form emissions while relative fast-path inputs such as
  `http://host/path` stay byte-identical and scheme-like. Verified with
  `npx openspec validate ci-gate-agent-model --strict`, `npm run hygiene`,
  `npx vitest run test/display-uri-docs-s9.test.ts test/build-parity.test.ts
  test/render-characterization.test.ts test/summary-details.test.ts
  test/cli-details.test.ts` and `git diff --check`.
- [x] 22.1d Fold third-round PIR/DXR re-check blockers into the spec/design
  artifacts only (no `src/`, `test/`, `docs/` or `red-run-s9.md` change):
  extend the fail-closed authority `@` fold to the first later segment
  `k >= 1` containing a visible `@` when segment `0` is non-empty (fold segments
  `0..k` through the last `@` in segment `k`, never emit pre-`@` userinfo, host
  is tokens after the last `@` with existing empty/`localhost`/remote-host
  rules, path starts after segment `k`'s terminating `/`), keeping the
  GAP-drops-authority-region rule for segments `0..k`; skip the fold when a
  home/Users/Documents marker appears among segments `0..k-1` (or segment `0`
  is empty), preserving ordinary path `@`
  (`file:///home/alice/proj/login%40x.feature` -> `proj/login@x.feature`,
  `file:///home/alice/proj/@scope/pkg/login.feature` ->
  `@scope/pkg/login.feature`,
  `file://localhost%5Chome%5C<user>%5Cproj/login%40x.feature` ->
  `proj/login@x.feature`) and documenting privacy-first over-drops
  (`file://server/proj/login@x.feature` -> `x.feature`,
  `file://localhost/@scope/pkg` -> `scope/pkg`); add the split pre-`@` repros
  `file://alice%2Fbob%40localhost/login.feature` -> `login.feature`
  (`parts: ['login.feature']`),
  `file://alice%2Fbob%40localhost/home/alice/proj/login.feature` ->
  `proj/login.feature` (`parts: ['proj','login.feature']`) and
  `file://alice%5Cbob%5C%40localhost` -> `""` (`parts: []`), never
  `alice`/`bob`/`@localhost`, to the design example table, spec deltas,
  §22.4/22.5 and `s9-revision-plan.md`/fuzz corpus; replace the malformed
  `%C3%` GAP `%A9` example with literally decodable `%C3%` GAP `A9`
  (`%C3%\u0007A9`) and `%C3` GAP `%A9` forms, fix the `%C3%07%28` trace
  intermediate to `%C3` GAP `(` (emits `%C3(`), and reconcile the effort upper
  bound to ~11.25 days (~66–90 hours). Verified with
  `npx openspec validate ci-gate-agent-model --strict`, `npm run hygiene`,
  `npx vitest run test/display-uri-docs-s9.test.ts test/build-parity.test.ts
  test/render-characterization.test.ts test/summary-details.test.ts
  test/cli-details.test.ts` and `git diff --check`.
- [x] 22.1e Fold a TDD-Red pre-implementation finding into the spec/design
  artifacts only (no `src/`, `test/`, `docs/` or `red-run-s9.md` change):
  preserve the home-root meaning of a gap-bearing authority region. The
  authority-with-`GAP` branch still drops the entire region without emitting its
  tokens, but if the authority-region tokens (segments `0..k` joined, ignoring
  segment separators, edge visible whitespace trimmed) or the host tokens
  gap-tolerantly match a home/homePrefix marker (`home`, `Users`,
  `Documents and Settings`, trailing visible dots/spaces ignored, gap-tolerant
  including the homePrefix form), it counts as a home root and the home-pair
  rule drops immediately following home/homePrefix segments and the next
  surviving path segment (user), continuing over following `GAP`-containing
  segments when that user contains a `GAP`; otherwise behavior is unchanged.
  Add examples `file://Use\u0007rs/alice/proj/login.feature`,
  `file://h\u0007ome/alice/proj/login.feature` and
  `//Use\u0007rs/alice/proj/login.feature` -> `proj/login.feature`
  (`absolute: true`, parts `['proj','login.feature']`), fold
  `file://Use/rs\u0007@localhost/alice/proj/login.feature` ->
  `proj/login.feature`, host-after-`@`
  `file://alice@h\u0007ome/alice/proj/login.feature` -> `proj/login.feature`
  and accepted privacy-first over-drop
  `file://Use\u0007rs/share/proj/login.feature` -> `proj/login.feature`;
  confirm existing hidden-authority examples
  `file://alice\u001b[0@localhost/home/<user>/proj/login.feature` and
  `file://<user>\u001b[0@localhost/home/<user>/proj/login.feature` stay
  `proj/login.feature` because their authority tokens/host do not match a home
  marker. Update `design.md` §5.3 (authority step, preserved privacy rules,
  accepted trade-offs, example table, migration note, test/docs notes),
  `proposal.md`, `specs/{input-formats,report-rendering,cli-api}/spec.md`, this
  block and `s9-revision-plan.md`. Done: this pre-implementation spec-fix
  commit; verified with `npx openspec validate ci-gate-agent-model --strict`,
  `npm run hygiene`, `npx vitest run test/display-uri-docs-s9.test.ts
  test/build-parity.test.ts` and `git diff --check`.
- [x] 22.1f Fold a PIR recheck blocker into the spec/design artifacts only (no
  `src/`, `test/`, `docs/` or `red-run-s9.md` change): carry the hidden
  home-root into the normal path pipeline instead of dropping the user segment
  before segment resolution. When the dropped
  authority region's joined tokens or host gap-tolerantly match a
  home/homePrefix marker, prepend a synthetic home segment after the dropped
  authority, before the path tokens, so empty/GAP-only/whitespace/dot segment
  skipping, `..` resolution with home-root protection and drive/file +
  `mnt`+letter removal run first; the home-pair rule then drops the synthetic
  home, any immediately following home/homePrefix segments and the next
  surviving path segment as the user (surviving = after segment skipping, dot
  resolution and removal passes). Add examples
  `file://Use\u0007rs/../alice/proj/login.feature`,
  `file://Use\u0007rs/./alice/proj/login.feature`,
  `file://Use\u0007rs/C:/alice/proj/login.feature` and
  `file://Use\u0007rs/\u0007/alice/proj/login.feature` -> `proj/login.feature`
  (`absolute: true`, parts `['proj','login.feature']`); no-path/user-only
  `file://Use\u0007rs` and `file://Use\u0007rs/alice` -> `""` (`absolute: true`,
  parts `[]`); confirm existing 22.1e examples
  (`file://Use\u0007rs/alice/proj/login.feature`,
  `file://h\u0007ome/alice/proj/login.feature`,
  `//Use\u0007rs/alice/proj/login.feature`,
  `file://Use/rs\u0007@localhost/alice/proj/login.feature`,
  `file://alice@h\u0007ome/alice/proj/login.feature`,
  `file://Use\u0007rs/share/proj/login.feature` -> `proj/login.feature`;
  `file://h\u0007ome/proj/login.feature` -> `login.feature`, parts
  `['login.feature']`). Update `design.md` §5.3 (authority step, preserved
  privacy rules, accepted trade-offs, example table, migration note,
  test/docs notes), `proposal.md`,
  `specs/{input-formats,report-rendering,cli-api}/spec.md`, this block and
  `s9-revision-plan.md`. Done: this pre-implementation spec-fix commit;
  verified with `npx openspec validate ci-gate-agent-model --strict`,
  `npm run hygiene`, `npx vitest run test/build-parity.test.ts` and
  `git diff --check`.
- [x] 22.1g Fold a SEC review blocker into the spec/design artifacts only (no
  `src/`, `test/`, `docs/` or `red-run-*.md` change): treat a visible `@` as a
  marker boundary in the hidden-authority home-root check. In the gap-bearing
  authority branch, split the joined authority-region tokens (segments `0..k`)
  and the host tokens on every visible `@` and test each resulting part
  gap-tolerantly as a standalone candidate with the existing home/homePrefix
  marker rules (edge visible whitespace trimmed; part edge ends the marker
  allowing trailing visible dots/spaces and trailing `GAP` tokens; empty parts
  ignored; `@` never matches marker text), so marker matching ignores
  surrounding userinfo; any matching part still triggers the synthetic-home
  pipeline (drops the next surviving path segment as user, or empty if none).
  Fold case `Users` `GAP` `@localhost` splits into `Users` `GAP` and
  `localhost`; ordinary path `@` examples still skip the fold/authority branch
  via empty segment `0` or the home-marker discriminator (unchanged); no new
  over-drop beyond the documented hidden-home-root class. Add examples
  `file://Use\u0007rs@localhost/alice/proj/login.feature`,
  `file://h\u0007ome@localhost/alice/proj/login.feature`,
  `//Use\u0007rs@localhost/alice/proj/login.feature` and
  `file://alice@h\u0007ome@localhost/alice/proj/login.feature` ->
  `proj/login.feature` (`absolute: true`, parts `['proj','login.feature']`),
  `file://Use\u0007rs@localhost/alice` -> `""` (`absolute: true`, parts `[]`),
  and optional pipeline example
  `file://Use\u0007rs@localhost/../alice/proj/login.feature` ->
  `proj/login.feature`; existing hidden-authority examples stay unchanged
  (their `\u001b[0@` CSI consumes `@`, so no visible `@` boundary applies).
  Update `design.md` §5.3 (authority step, preserved privacy rules, accepted
  trade-offs, example table, migration note, test/docs notes), `proposal.md`,
  `specs/{input-formats,report-rendering,cli-api}/spec.md`, this block,
  22.2/22.3 gate notes and `s9-revision-plan.md`. Done: this spec-fix commit;
  verified with `npx openspec validate ci-gate-agent-model --strict`,
  `npm run hygiene`, `npx vitest run test/build-parity.test.ts` and
  `git diff --check`.
- [x] 22.2 PIR + DXR blind re-review over the revised `design.md`, spec deltas,
  this block and `s9-revision-plan.md`; fold blockers back into the spec before
  any code or test edit. Confirm privacy invariants (including hidden marker
  gaps, authority gaps, malformed CSI abort, CSI drive-colon guard with
  removable controls/escape spans, scoped authority `@` fold across segments
  `0..k` with home-marker discriminator preserving ordinary path `@` and
  split pre-`@` userinfo repros, leading-GAP retention and letter-only
  substitution with visible colon, escape-split user fragments and lone
  surrogates), idempotence
  (including GAP-transparent `%HH` recognition and relative scheme-like fast
  path), relative-never-redaction plus fast-path canonical-text condition,
  decoded canonical absolute output, concrete `file:` forms, migration scope,
  linearity/perf-row health, declaration/build-parity pins, integration
  surfaces, coverage plan and no new dependency/bundle ceiling.
  Done: PIR + DXR final re-checks PASS on 2e3cab6 (2026-12-21).
  Note: PIR + DXR re-checked the 22.1e mutation and user approval covers the canonicalize-then-redact spec including the 22.1e/22.1f clarifications. PIR/DXR re-checked 22.1e/22.1f; this 22.1g clarification comes from SEC review.
- [x] 22.3 User spec approval gate: present the revised contract, every changed
  expected behavior, test-impact inventory/effort, trade-offs/risks (including
  canonical decoded absolute display, removed raw encoding, relative canonical
  decoding/backslash normalization, `file:` scheme forms as absolute
  (`file:home/<user>` -> `""`; `file:home/<user>/proj/login.feature` ->
  `proj/login.feature`), C1 unterminated consume-rest, hidden-separator
  over-drop and scoped encoded-separator authority-`@` fold across segments
  `0..k` with home-marker discriminator, ordinary path `@` preserved and
  privacy-first over-drops (`file://server/proj/login@x.feature` ->
  `x.feature`, `file://localhost/@scope/pkg` -> `scope/pkg`), leading `GAP`
  retained for matching, bundle evidence and
  accepted open questions). No production code, tests or docs edits before
  explicit user approval of this revision.
  Done: user approved the revised spec on 2026-12-21.
  Note: PIR + DXR re-checked the 22.1e mutation and user approval covers the canonicalize-then-redact spec including the 22.1e/22.1f clarifications. PIR/DXR re-checked 22.1e/22.1f; this 22.1g clarification comes from SEC review.
- [x] 22.4 TDD-Red worker (separate from implementer): rewrite the S9 suite
  from the approved spec without touching production code. Preserve the strong
  adversarial privacy corpus (no silent dropping of user-name leak classes) but
  rewrite obsolete raw-slice/four-pass/CSI-retention/cache/internal-comment
  pins to the new canonical contract; add:
  - canonicalization/percent tests: all-layer fixed point (5/8/16+ layers),
    strict UTF-8 table, invalid/overlong/truncated/surrogate/out-of-range bytes
    staying literal stable, later valid escapes decoding, gap absorption inside
    and across percent escapes (`%C3%07%A9` -> `é`, `%C3%07%28` -> `%C3(`,
    `features/%4\u00071.feature` -> `features/A.feature`,
    `features/%\u000741.feature` -> `features/A.feature`, `%C3%\u0007A9` ->
    `é`, `%C3` GAP `%A9` -> `é`), no normalization, no growth, lone UTF-16
    surrogates removed
    (`features/a\uD800b.feature` -> `features/ab.feature`);
  - terminal state machine tests: every table row for 7-bit ESC sequences,
    CSI finals/aborts (including malformed CSI-internal abort no `lice` leak),
    CSI drive-colon guard (`a\u001b[%3A/Users/...`, `a\u001b[%3A/home/...`,
    `a\u001b[0%3A/Users/...`, `a%1B[%3A/Users/...`,
    `a%1B[%3A%5CUsers/...`, `a\u001b[0C%3A/Users/...`,
    `\u001b[0C%3A/Users/...`, `a\u001b[%3A\u0007/Users/...`,
    `a\u001b[%3A\u001b[0m/Users/...`, `\u001b[0f%69le:/home/...` ->
    `proj/login.feature`, `absolute: true`, parts `['proj','login.feature']`;
    relative `a\u0007/b` -> `a/b` and
    `a\u0007/Users/alice/proj/login.feature` ->
    `a/Users/alice/proj/login.feature` with `absolute: false`, parts `[]`;
    `GAP` never supplies `:`), OSC BEL/ST/ESC-`\`, DCS/APC/PM/SOS
    ST/ESC-`\`, 8-bit C1 introducers, C0/Cf/Cs/bidi/line controls,
    terminated/unterminated 7-bit and 8-bit strings consuming rest, gaps
    emitted per span;
  - redaction tests: repeated `file:` chain, authority/userinfo/localhost/
    remote host/hidden authority gap dropped (including hidden home-root
    authority rows `file://Use\u0007rs/alice/proj/login.feature`,
    `file://h\u0007ome/alice/proj/login.feature`,
    `//Use\u0007rs/alice/proj/login.feature` -> `proj/login.feature` with
    `absolute: true`, parts `['proj','login.feature']`; fold
    `file://Use/rs\u0007@localhost/alice/proj/login.feature` ->
    `proj/login.feature`; host-after-`@`
    `file://alice@h\u0007ome/alice/proj/login.feature` ->
    `proj/login.feature`; `file://h\u0007ome/proj/login.feature` ->
    `login.feature` with `absolute: true`, parts `['login.feature']`;
    `@`-boundary hidden home-root rows
    `file://Use\u0007rs@localhost/alice/proj/login.feature`,
    `file://h\u0007ome@localhost/alice/proj/login.feature`,
    `//Use\u0007rs@localhost/alice/proj/login.feature` and
    `file://alice@h\u0007ome@localhost/alice/proj/login.feature` ->
    `proj/login.feature` with `absolute: true`, parts `['proj','login.feature']`;
    user-only `file://Use\u0007rs@localhost/alice` -> `""` with `absolute: true`,
    parts `[]`; visible `@` splits authority-region/host tokens into parts
    tested gap-tolerantly (fold `Users` `GAP` `@localhost` yields matching
    `Users` `GAP` part; ordinary path `@` and fold discriminator rows
    unchanged); accepted privacy-first over-drop
    `file://Use\u0007rs/share/proj/login.feature` -> `proj/login.feature`;
    synthetic-home pipeline order
    `file://Use\u0007rs/../alice/proj/login.feature`,
    `file://Use\u0007rs/./alice/proj/login.feature`,
    `file://Use\u0007rs/C:/alice/proj/login.feature`,
    `file://Use\u0007rs/\u0007/alice/proj/login.feature`,
    `file://Use\u0007rs@localhost/../alice/proj/login.feature` ->
    `proj/login.feature`
    with `absolute: true`, parts `['proj','login.feature']`; no-path/user-only
    `file://Use\u0007rs` and `file://Use\u0007rs/alice` -> `""` with
    `absolute: true`, parts `[]`; existing hidden-authority
    `file://alice\u001b[0@localhost/home/<user>/proj/login.feature` and
    `file://<user>\u001b[0@localhost/home/<user>/proj/login.feature` stay
    `proj/login.feature` because the CSI consumes `@`, no visible `@` boundary
    applies, and their authority tokens/host do not match a
    home marker), scoped fail-closed authority `@`
    fold across the first later `@`-bearing segment `k >= 1`
    (`file://alice%5C%40localhost%5Chome%5Calice%5Cproj` -> `proj` with
    parts `['proj']`; `%2F%40`, `%5C%40`, multi-layer login examples ->
    `proj/login.feature`; split pre-`@` repros
    `file://alice%2Fbob%40localhost/login.feature` -> `login.feature` with
    parts `['login.feature']`,
    `file://alice%2Fbob%40localhost/home/alice/proj/login.feature` ->
    `proj/login.feature` with parts `['proj','login.feature']`,
    `file://alice%5Cbob%5C%40localhost` -> `""` with parts `[]`, never
    `alice`/`bob`/`@localhost`) while ordinary path `@` is preserved
    (`file:///home/alice/proj/login%40x.feature` -> `proj/login@x.feature`,
    `file:///home/alice/proj/@scope/pkg/login.feature` ->
    `@scope/pkg/login.feature`,
    `file://localhost%5Chome%5C<user>%5Cproj/login%40x.feature` ->
    `proj/login@x.feature`, including home-marker discriminator and accepted
    over-drop rows `file://server/proj/login@x.feature` -> `x.feature`,
    `file://localhost/@scope/pkg` -> `scope/pkg`), userinfo not leaked,
    drive/UNC/backslash/encoded
    colon, dot/`..` resolution with home-root protection, adjacent homes,
    trailing Windows dots/spaces, all-dot+space skipped (first visible non-GAP
    after trimming is `.`; exact visible whitespace set), home marker gap
    wildcards/chained escapes/escape-split user fragments, empty result,
    leading-marker guard, drive/file removal before `mnt`+letter
    (`file:///C:/mnt/c/Users/<user>/proj/login.feature`,
    `/C:/mnt/c/Users/<user>/proj/login.feature`,
    `//mnt/c/Users/<user>/proj/login.feature`,
    `file:/mnt/c/Users/<user>/proj/login.feature` -> `proj/login.feature`);
  - relative tests: fast-path byte identity only when canonical visible text
    equals input (`features/login.feature`, `./features/login.feature`,
    `home/<user>/proj/login.feature`, `features/%FF.feature`,
    `http://host/path`, `""`), canonical relative emission with
    `analyzePath.path` assertions (`features\login.feature` ->
    `features/login.feature`, `.\features\login.feature` ->
    `./features/login.feature`, `features/caf%C3%A9.feature` ->
    `features/café.feature`, `features/login%20x.feature` ->
    `features/login x.feature`), and relative-with-gaps home/dot/drive/file
    examples never redacted (`home/alice/\u0007proj/login.feature`,
    `home/\u0007alice/./proj/../login.feature`,
    `C:Users/\u0007alice/proj/login.feature`,
    `features/file:\u0007home/alice/proj/login.feature`, `a\u0007/b` ->
    `a/b`, `a\u0007/Users/alice/proj/login.feature` ->
    `a/Users/alice/proj/login.feature`), exact analyzePath shapes
    `{ absolute: false, path, parts: [] }` and `{ absolute: true, path, parts }`
    (path canonical analysis text, parts redacted), and concrete `file:` scheme
    forms as absolute/file (`file:home/<user>` -> `""`;
    `file:home/<user>/proj/login.feature` -> `proj/login.feature`);
  - output/API tests: absolute/file/drive/UNC/authority canonical decoded
    visible text (`caf%C3%A9` -> `café`, `%20` -> space, `%2F`/`%5C` -> `/`,
    `%C3%28` -> `%C3(`, controls removed, gap-transparent `%HH` `%4\u00071` ->
    `A` and `%C3%\u0007A9` -> `é`); `displayUri(displayUri(x)) ===
    displayUri(x)` on every row (including scheme-like relative fast path
    `http://host/path`) plus seeded deterministic fuzz/property tests;
    single-line/no-controls/no-lone-surrogate output;
  - surfaces/migration tests: HTML/model/summary/CI (GitHub/Azure/generic/
    Markdown)/copy metadata free of edge user names, manifest failure row
    `uri`, `--index` Markdown body, `--details` environment de-homing,
    step-definition `source` labels (report `definitionSource` and summary
    step `source`), encoded compat raw-URI/display case (sidecar raw URI
    unchanged, report/summary display hardened), raw model URI/logs/attachment
    bodies unchanged, legacy adapter edge fallback, stored baseline URIs
    re-normalised through `displayUri` when compared (some old encoded URIs
    still match; mismatches only where the fallback feature changed or the old
    stored display text differs after re-normalisation);
  - perf tests (fresh coverage-free child, Node 22/24/26 Linux plus Windows
    Node 22 evidence, CI check timeout budget): malformed `%` 1/2/4/8 MB,
    nested `%25` chains/depth, repeated/terminated/unterminated escapes
    including 4 MB escape-heavy, mixed percent/control/escape token splits and
    many-gap segment DP linearity, markers/separators/repeated `file:`,
    overlong/invalid UTF-8, 4 MB long-segment time/heap/arrayBuffers/external/
    RSS/retained ceilings with headroom; report declarations versus executed
    cases separately, give each 4 MB/memory row an explicit timeout, absolute
    ceilings plus generous medians, no flaky single-sample ratio guards under
    coverage; remove or reuse orphan `test/display-uri-timing-s9.ts` when its
    timing import is dropped and keep `test/display-uri-perf-child-s9.ts`
    imported;
  - docs pins: public behavior/examples only across updated
    `AGENT-INTERFACE`/`LIMITATIONS`/`ARCHITECTURE`/`BACKLOG`/`CI`/tasks (no
    `src/` comment reads or internal helper names), whole-file scan for stale
    four-pass/raw-slice/five-pass-residual/"removed or collapsed"/old
    relative-escape claims while preserving S8 doc pins, and accepted
    trade-offs documented in `LIMITATIONS`/`AGENT-INTERFACE`; remove obsolete
    four-pass/raw pins. Record the Red failures in a fresh
    `red-run-s9-revision.md` (do not rewrite old `red-run-s9.md`).
    Done: TDD-Red commits `b48d1d8` and `8eeb7d3` plus this 22.1e test addendum;
    Red record `red-run-s9-revision.md` (113 failed, 385 passed non-perf).
- [x] 22.5 Implementer: replace `src/display-path.ts` with readable (~400-700
  lines) canonicalize-then-redact code separated into pure percent-decoder,
  terminal-stripper and gap-aware redactor/path-parser functions/tables; no raw
  maps/slices, 4-pass cap, provisional separators, global state, cache,
  recursion, new dependency or new `src/text.ts` URI logic (keep `text.ts`
  exports/behavior for its other callers). Keep `src/display-path.ts` the only
  source module touched (no new source files); keep `displayUri`/`analyzePath`
  signatures, `PathAnalysis` shape/JSDoc and `dist/display-path.d.ts`
  byte-identical; if a declaration change is ever intended, require explicit
  user approval and update `test/fixtures/build/parity.json` plus
  `EXPECTED_MANIFEST_SHA256`/hashes in `test/build-parity.test.ts` in one
  commit via `scripts/update-build-parity.mjs`. Make all Red tests green
  without deleting/skipping/weakening them; add missing tests and fixtures for
  hidden authority home-root preservation (joined authority-region tokens or
  host containing a home/homePrefix marker prepends a synthetic home segment
  after the dropped authority, before the path tokens, so empty/GAP-only/
  whitespace/dot segment skipping, `..` resolution with home-root protection
  and drive/file + `mnt`+letter removal run first, then the home-pair rule
  drops adjacent home/homePrefix segments and the next surviving path segment
  as the user. Visible `@` is a marker boundary in this check: split the
  joined authority-region tokens and host tokens on every visible `@` and
  test each resulting part gap-tolerantly as a standalone candidate (edge
  visible whitespace trimmed; part edge ends the marker allowing trailing
  visible dots/spaces and trailing `GAP` tokens; empty parts ignored; `@`
  never matches marker text), so marker matching ignores surrounding userinfo
  and the fold case `Users` `GAP` `@localhost` yields matching part `Users`
  `GAP`. Examples `file://Use\u0007rs/alice/proj/login.feature`,
  `file://h\u0007ome/alice/proj/login.feature`,
  `//Use\u0007rs/alice/proj/login.feature`,
  `file://Use/rs\u0007@localhost/alice/proj/login.feature`,
  `file://alice@h\u0007ome/alice/proj/login.feature`,
  `file://Use\u0007rs@localhost/alice/proj/login.feature`,
  `file://h\u0007ome@localhost/alice/proj/login.feature`,
  `//Use\u0007rs@localhost/alice/proj/login.feature`,
  `file://alice@h\u0007ome@localhost/alice/proj/login.feature` ->
  `proj/login.feature` with `absolute: true`, parts `['proj','login.feature']`;
  `file://h\u0007ome/proj/login.feature` -> `login.feature` with
  `absolute: true`, parts `['login.feature']`; pipeline-order
  `file://Use\u0007rs/../alice/proj/login.feature`,
  `file://Use\u0007rs/./alice/proj/login.feature`,
  `file://Use\u0007rs/C:/alice/proj/login.feature`,
  `file://Use\u0007rs/\u0007/alice/proj/login.feature`,
  `file://Use\u0007rs@localhost/../alice/proj/login.feature` ->
  `proj/login.feature`
  with `absolute: true`, parts `['proj','login.feature']`; no-path/user-only
  `file://Use\u0007rs`, `file://Use\u0007rs/alice` and
  `file://Use\u0007rs@localhost/alice` -> `""` with
  `absolute: true`, parts `[]`; over-drop
  `file://Use\u0007rs/share/proj/login.feature` -> `proj/login.feature`;
  existing hidden-authority
  `file://alice\u001b[0@localhost/home/<user>/proj/login.feature` and
  `file://<user>\u001b[0@localhost/home/<user>/proj/login.feature` unchanged
  because the CSI consumes `@`, so no visible `@` boundary applies),
  scoped authority fold across segments `0..k` with home-marker discriminator
  preserving ordinary path `@`, split pre-`@` userinfo repros
  (`file://alice%2Fbob%40localhost/login.feature` -> `login.feature`,
  `file://alice%2Fbob%40localhost/home/alice/proj/login.feature` ->
  `proj/login.feature`, `file://alice%5Cbob%5C%40localhost` -> `""`, never
  `alice`/`bob`/`@localhost`) and accepted over-drops, CSI guard with
  removable-span lookahead, leading-GAP retention and letter-only substitution,
  WSL/drive order, relative-with-gaps, gap absorption inside `%HH`, concrete
  `file:home` forms, lone surrogates and integration surfaces. Close coverage
  to
  93/86/95/95 (statements/branches/functions/lines). Update
  `docs/AGENT-INTERFACE.md` (including line ~1643 "removed or collapsed"
  wording), `docs/LIMITATIONS.md` (including hidden authority home-root
  preservation via the synthetic home pipeline, visible `@` marker-boundary
  splitting of authority-region/host tokens, its pipeline-order and
  `@`-boundary examples and its over-drop trade-off), `docs/ARCHITECTURE.md`,
  `docs/BACKLOG.md`
  (B-067 resolution ~line 136 and decode-cap decision ~line 1638), `docs/CI.md`
  (decoded display URIs may contain spaces/Unicode; GitHub `file=` workspace
  mapping best-effort), and the S20 changelog migration note; run a whole-file
  doc-pin scan and preserve S8 pins. Remove or reuse orphan
  `test/display-uri-timing-s9.ts` (knip clean) and keep
  `test/display-uri-perf-child-s9.ts` imported. Record Node 22/24/26 and
  Windows Node 22 perf/memory evidence, run an early bundle-size checkpoint
  after the core skeleton and again before review, and keep bundles shrinking
  within ceilings (`dist/cli.js` 479,500 B, `dist/index.js` 409,500 B, compat
  18,715/306 B; R14 is 479,396/409,461 B, headroom 104/39 B; if exceeded at
  any checkpoint stop and request explicit approval, never edit parity ceilings
  or `scripts/update-build-parity.mjs` silently). Confirm the nine
  render-characterization hashes (plus outline-summary and two-run Trends
  hashes), seven `summary-details` default summary pins, two `cli-details`
  default JSON pins, `d941cd76…` default report hash, build-parity manifest/
  74-declaration/81-dist/100-tarball pins, and attachment/log/compat raw
  invariants.
  - 22.5 Done note (S9 revision fixer, 2026-12-21; initially left unticked
    pending final review/CI, accepted and ticked after final review/CI):
    resolved the blind-review blockers in
    `src/display-path.ts` (terminal final classes consume finals for ESC, CSI
    and bare C1 CSI; one linear stack reducer replaces whole-string fixed
    point; deferred CSI drive-colon guard inside the single terminal state
    machine; visible `@` marker boundary for hidden authority home roots;
    named states/home constant/comments; no new source files/deps and
    `dist/display-path.d.ts` byte-identical). The round-2 fixer closed the
    remaining blockers: O(1) amortized gap-run lookback via per-token metadata
    and a plain-ASCII canonicalize fast path; deferred CSI colon-guard abort
    semantics when a pending control/span precedes a non-slash visible token;
    between-triple GAP absorption across decoded and literal triple units; and
    calibrated scaling guards. Restored/added tests for the removed Red rows,
    lowercase finals, state-table final classes, `@`-boundary examples/fuzz
    seeds, CSI abort repros, authority-observable triple-gap repros, label
    control classes, deduplicated privacy rows and calibrated/nested/
    alternating/decoded-control perf shapes. Local Windows Node v26.15.1
    evidence: 50 perf rows pass in fresh coverage-free children (~70 s);
    malformed `%ZZ/` 1/2/4/8 MB medians 211/432/849/1,677 ms, `%`
    103/217/401/836 ms, `%2` 112/230/434/886 ms; calibrated small medians
    26–35 ms and linear 4x pairs (nested wrap 60k/240k 28.8/100.5 ms,
    alternating 28.2/93.5 ms, interleaved 200k/800k 35.1/145.1 ms, nested
    colon-CSI 150k/600k 30.5/139.2 ms, decoded-control `%0\u00071` relative
    26.0/110.1 ms and absolute 30.8/131.8 ms; old quadratic took 1,386/5,615
    ms at 60k/120k repeats and fails the row). 4 MB memory ceilings stay 320
    MiB peak heap / 448 MiB peak RSS (measured worst 211.7 MiB heap and
    285.7 MiB RSS, headroom 33.8%/36.2%; peak arrayBuffers/external 19.07 MiB
    under 96/128 MiB ceilings, retained heap 9.0 MiB). Bundles 479,370 B
    (`dist/cli.js`, ceiling 479,500, headroom 130) and 409,435 B
    (`dist/index.js`, ceiling 409,500, headroom 65), compat 18,367/300 B.
    Readability/size waiver: `src/display-path.ts` is 1,118 lines
    (>400–700 target) with pure percent decoder, single terminal stripper and
    gap-aware redactor separated in one module; trigger: next display-path
    change or a second consumer, then split with build-parity update (recorded
    in `docs/BACKLOG.md` B-067). Full `npm run check` green (160 files, 3641
    passed, 58 skipped; coverage 95.88/90.3/97.2/96.99, display-path
    97.61/97.16/100/98.19), product doc stale scan 0 hits, and
    `npx openspec validate ci-gate-agent-model --strict` valid. Final
    acceptance/CI addendum (2026-12-22): accepted after final review and ticked.
    CI run `50918535762` on HEAD `2bfeafe` (product code same as `454bc89`;
    docs/host evidence commit `2bfeafe`) is green/conclusion success (updated
    2026-12-21T23:14:55Z): hygiene, workflows, check (Linux Node 22, 24, 26),
    check-windows (Windows Node 22), package and e2e (Linux, 5m57s) all green.
    The first `e2e-macos` attempt was cancelled in the runner queue before any
    runner steps (no test failure); rerun job `157192262319` passed in 6m6s on
    Chromium/Firefox/WebKit. Because `npm run check` runs
    `vitest run --coverage` and includes the S9 perf suite rows in fresh
    coverage-free children, the four-host CI check matrix green provides Node
    22/24/26 Linux plus Windows Node 22 perf/memory ceiling evidence; detailed
    timings/memory numbers above remain the local Windows 11 Node v26.15.1
    evidence (50/50 rows, worst 211.7 MiB heap / 285.7 MiB RSS against
    320/448 MiB ceilings). Implementation history: TDD-Red `b48d1d8`,
    `8eeb7d3`, `86f586e`, `28d5fad` (plus initial spec commits `4ef1ba7`,
    `2e3cab6`); implementation `75375ab`; docs `53e3355`, `8d575ff`;
    pre-review fixer `efc8bb9` (removed `/%C2%9D/i` special case, corrected CLI
    expectation to spec `proj`); review fixer rounds `d6954df`/`e65e644`,
    `be75462`/`faa5d77`, `e50e380`/`5a52ce1`; spec clarifications `a4fa61c`
    (22.1e), `b806ec3` (22.1f), `a06f3a1` (22.1g); e2e-macos S4 test
    portability fix `454bc89` (`test/e2e/baseline-filter.spec.ts`: use
    `selectOption` for native select on darwin, focus/Tab/outline checks kept
    all platforms).
- [x] 22.6 Reviews (blind, fresh, spec + diff only; parallel where disjoint):
  SCR (all approved acceptance criteria exercised and failing-on-wrong),
  CR (correctness/type/dead code), DAR (docs accurate, stale claims removed,
  whole-file scan, public pins, S8 pins preserved), STR (module/folder logic,
  readable structure, test health without bloat, orphan timing file removed),
  SEC (adversarial privacy/XSS/injection/path handling; runs and extends the
  leak corpus including authority fold and CSI guard), PCA (complexity/
  linearity/memory/perf quality, perf matrix clarity), plus UXR/CMP as
  applicable for changed report/CI display text; PSA only if agent-facing
  docs/snippet text materially changes; ILA only if catalog text changes.
  Reviewers must not rely on implementer self-report.
  - 22.6 Done note (2026-12-22): 9 blind reviewers (SCR, CR, DAR, STR, SEC,
    PCA, UXR, CMP, PSA) ran in parallel; initial results CMP PASS and 8 FAIL;
    three fixer rounds fixed every finding with none rejected/deferred; final
    re-review state all 9 PASS (CMP/STR/SEC/PCA/CR after round 2;
    SCR/DAR/PSA/UXR after round 3). Pre-implementation PIR/DXR rechecks passed
    on `2e3cab6`, `a4fa61c`, `b806ec3`, `a06f3a1`.
- [x] 22.7 Fixer rounds: separate fixer for all review findings; fix in
  production/docs/tests as appropriate (fixers never weaken tests), update the
  revision Red record/evidence, re-run affected reviewers and gate; record any
  rejected/deferred finding with reason+trigger in `docs/BACKLOG.md`. Repeat
  until reviews pass; no silent drops.
  - 22.7 Done note (2026-12-22): spec clarifications `a4fa61c` (22.1e),
    `b806ec3` (22.1f), `a06f3a1` (22.1g); pre-review C1 fix `efc8bb9` removed
    the `/%C2%9D/i` special case and corrected the CLI expectation to spec
    `proj`; 3 fixer rounds (`d6954df`/`e65e644`, `be75462`/`faa5d77`,
    `e50e380`/`5a52ce1`); e2e-macos S4 test portability fix `454bc89`
    (`test/e2e/baseline-filter.spec.ts`: `selectOption` for native select on
    darwin, focus/Tab/outline checks kept all platforms); all findings fixed,
    none rejected/deferred.
- [x] 22.8 Host rows 1-5 on the packed tarball with recorded host pins/results
  per `docs/DROP-IN-VALIDATION.md` protocol: run the pinned hosts, inspect
  URI/name leaks across report/CLI/CI/baseline surfaces, compare content and
  capture 1440x900 and 390x844 screenshots in temporary evidence roots (not
  committed); the Chromium/Firefox/WebKit × viewport matrix (320/390/768/1024/
  1440 px plus 320 px at 200 % text zoom) is the `npm run test:e2e` browser
  gate, not a host row; record the result in `docs/DROP-IN-VALIDATION.md`, or
  record a written user-approved exception. Keep raw log/attachment/compat
  invariants and default report hash unchanged.
  - 22.8 Done note (2026-12-22): host rows recorded in commit `2bfeafe`
    (`docs/DROP-IN-VALIDATION.md` S9 block): packed tarball
    `tolkira-0.8.0.tgz` 837,269 B / 100 entries / SHA-256
    `318A991FAA09A9E7BD082C9B2338150231B1FA661E15692D314B567B8BB225C4`;
    clean install 17 packages, version literal `0.8.0`; all 5 pinned hosts
    PASS; all 69 host output files byte-identical to S8; 139 S9
    privacy/canonical packed-CLI probes 0 failures; 5/5 browser smoke; 35
    screenshots captured in temporary evidence root and not committed; host
    suites/Java/Docker not re-run (pinned artifacts reused); default report
    hash `d941cd76…` unchanged.
- [x] 22.9 Gate and commit: `npm run hygiene`, `npm run check` (typecheck/lint/
  dead-code/unit/coverage/build; coverage thresholds 93/86/95/95), `npm run
  test:e2e`, `npm run package:check`, `openspec validate ci-gate-agent-model
  --strict`; bundles within existing ceilings and shrinking; default report
  hash `d941cd76…`; render-characterization/summary-details/cli-details and
  build-parity pins confirmed; compatible raw surfaces unchanged; docs
  whole-file scan clean and S8 pins preserved; record final evidence in
  tasks/BACKLOG; conventional commits referencing #38 with explicit paths and
  no `Co-authored-by` trailer. Task 9.1/9.2 old history stays; this revision
  owns final S9 sign-off pending host rows and user approval; no
  tag/stage/publish/close/archive by workers.
  - 22.9 Done note (2026-12-22): final local gate green: `npm run check`
    160 files, 3,641 passed, 58 skipped; coverage 95.88/90.30/97.20/96.99
    (display-path 97.61/97.16/100/98.19); perf suite 50/50; `npm run hygiene`
    ok; `npm run package:check` 100 entries; `npx openspec validate
    ci-gate-agent-model --strict` valid; bundles `dist/cli.js` 479,370 B
    (ceiling 479,500, headroom 130), `dist/index.js` 409,435 B (ceiling
    409,500, headroom 65), compat 18,367/300 B; `dist/display-path.d.ts`
    byte-identical; default report hash `d941cd76…`;
    render-characterization/summary-details/cli-details/build-parity pins
    green; raw attachment/log/model/compat invariants unchanged; docs
    whole-file stale scan clean and S8 pins preserved. CI run `50918535762`
    on `2bfeafe` green (hygiene, workflows, check Linux Node 22/24/26,
    check-windows Node 22, package, e2e Linux 5m57s); e2e-macos rerun job
    `157192262319` passed in 6m6s on Chromium/Firefox/WebKit (first attempt
    runner-queue cancelled before steps, no test failure). Final review: all 9
    reviewers PASS; host rows `2bfeafe`.

## 23. S22 — Parser property/fuzz tests with fast-check (before S20)

Task-ID note: executed after S12 and before §21 (S20); can run in parallel with
S13–S19 and S21 on disjoint files. S22 owns `package.json`,
`package-lock.json` and its new parser property test file. If property tests
find a Playwright parser bug in `src/input/playwright.ts` (shared with S13),
coordinate/sequence the fix with S13 rather than editing concurrently. PIR and
DXR blind reviews of the S22/S23/S20 contract additions PASSed on 2026-12-22
(contract 4d53117, clarifications aad9f9d); S22 completed and verified on
2026-12-22 (Red `d817a34`; evidence in `red-run-s22.md`).

- [x] 23.1 TDD-Red: pin exact devDependencies `fast-check` `4.11.1` and
  `@fast-check/vitest` `0.6.2` (verified real/current 2026-12-22; dev-only;
  verify lock/vitest 5.1.2 compatibility; latest fast-check 5.0.1 not chosen,
  B-073 4.11 line kept) and add bounded deterministic property tests for
  legacy JSON, Messages NDJSON, JUnit XML and Playwright JSON: fixed seeds,
  bounded runs/size/depth, explicit timeouts, normal return or ordinary-Error
  rejection (no non-Error, hang, stack overflow, unbounded allocation),
  determinism, no Playwright path attachment reads, and existing fixture/byte
  identity guards. Record Red failures and any discovered real parser bugs in
  `red-run-s22.md` (no production fix yet unless the Red step is only
  dependency/test-config setup).
- [x] 23.2 Implementer: fix every discovered real bug without weakening any
  property; add narrowed deterministic regression/fixture for each; if a bug
  is in `src/input/playwright.ts` (shared with S13), coordinate/sequence the
  fix with S13 rather than editing concurrently; keep property seeds/runs
  bounded and record measured suite time against the CI budget (target added
  wall-clock ≤10 s under coverage); update B-073 and S20
  notes; run focused/full gate, `package:check` (metadata-only tarball change,
  100 entries), `hygiene` and strict OpenSpec validation; confirm no runtime
  dep, bundle or default-byte change (or record the intentional parser change
  and host rows/exception). Review set: SCR, CR, DAR, STR, SEC, PCA (advisory;
  required if production parser code changes); commit S22.
  Done: Red `d817a34` (5 failing properties recorded in `red-run-s22.md`);
  implementer fixed the malformed legacy tag/argument/row/table/keyword crash
  boundary (`src/input/legacy.ts`: `parseLegacyValue` maps under a try/catch
  that rethrows an ordinary prefixed `Invalid legacy JSON in <source>: ...`
  Error; `isHook` string-coerces keyword; valid outputs unchanged) and the
  Playwright lone-surrogate `URIError` (`src/input/playwright.ts`: `featureFor`
  replaces lone surrogates in project/file identity with U+FFFD via a
  Unicode-mode `replaceAll(/[\uD800-\uDFFF]/gu, '\uFFFD')` before encoding;
  valid URIs byte-identical; documented for S13 reuse). Narrow deterministic
  regressions in `test/legacy.test.ts` and `test/playwright.test.ts`. Property
  suite 9/9 unchanged seeds/runs; Vitest 824 ms under coverage, wall 2.15 s
  (Windows Node 26.15.1), within ≤10 s. Bundles cli 479,434 B (ceiling
  479,500), index 409,499 B (409,500), compat 18,696 B (18,715) — intentional
  parser fix delta +95 B cli/index, valid/default bytes unchanged, no runtime
  dependency; `package:check` 100 entries; full unit suite excluding S13 Red:
  166 files / 3,813 passed / 63 skipped; typecheck, lint, knip, format,
  `hygiene`, strict OpenSpec and `npm audit` green. S13 Red tests remain
  expected-failing on this tree.

## 24. S23 — CodeQL security pass and test hygiene (before S20)

Task-ID note: executed after S12 and before §21 (S20); can run in parallel with
S13–S19 and S21 on disjoint files. S23 owns `src/input/load.ts`,
`src/compat/options.ts`, `scripts/*` and the listed test files; S21 owns
`src/render/chunks.ts`; the #6 fix in `test/baseline-s4-helpers.ts` is
independent of S21. One slice with sub-commits is recommended. Bundle headroom
at HEAD: `dist/cli.js` 479,370 B (ceiling 479,500; 130 B), `dist/index.js`
409,435 B (ceiling 409,500; 65 B), compat 18,367 B (ceiling 18,715; 348 B);
measure early, reuse/compaction first, stop for explicit user approval if a
ceiling is exceeded, never edit ceilings/parity silently. PIR and DXR blind
reviews of the S22/S23/S20 contract additions PASSed on 2026-12-22 (contract
4d53117, clarifications aad9f9d). On 2026-12-22 the user approved dismissing
the 12 golden-fixture CodeQL alerts #24–#33/#35–#36 as `used in tests` only
after S23 fixed and verified the test-code alerts (#14–#23/#34, #6) post-push,
with per-alert dispositions recorded and alert states verified via read-only
API. S23 was implemented and verified on 2026-12-22 (Red `8e4cc9b`,
implementation `28144e1`–`d5908ac`, evidence in `s23-evidence.md`, alert
dispositions recorded in `docs/BACKLOG.md`; 21 S23 alerts fixed, 12
golden-fixture alerts dismissed and read back as `used in tests`, only stale
default-setup instances #3/#6 remain open; bundles within ceilings).

- [x] 24.1 TDD-Red: add focused tests for B-095 handle reads (load exact cap
  ±1, non-regular/POSIX FIFO/device, bounded growth, duplicate/BOM/CLI errors;
  compat `ignoreBadJsonFile` valid/malformed/non-feature/oversized/non-regular/
  total-cap warnings; error assertions pin prefixes/`Unsupported input`/cap/
  warning behavior, not raw Node syscall wording: open-failure detail may say
  `open` instead of `stat` for a vanished resolved path), B-096 exclusive
  fixture/runner creation and static/stress read probes, B-085 flattened
  history read and stored-schema write-peek I/O details, B-086 history accepted
  at-cap row (confirm existing `test/history-window.test.ts:486-503` row, no
  duplicate), B-090 zero-fs `isContained` passthrough wrapper (Vitest 5.1.2:
  no `vi.spyOn` on the `node:fs` ESM namespace; preserve/spy
  `realpathSync.native` for `existingRealPath`), and #6/#14–#23/#34 test-code
  fixes; record Red failures in `red-run-s23.md`.
- [x] 24.2 Implement B-095 handle-based bounded reads in `src/input/load.ts`
  and `src/compat/options.ts` (non-blocking open, fstat, cap before read,
  bounded handle read, close in finally; preserve bytes, error
  prefixes/`Unsupported input`/cap/warning behavior, duplicates/BOM and cap
  order; raw syscall wording may change `stat`→`open` for a vanished resolved
  path). Measure bundles early and before
  review (cli/index/compat headroom 130/65/348 B; reuse/compaction first; stop
  for user approval if ceilings are exceeded, never edit ceilings/parity
  silently). Add focused tests (assert prefixes/behavior, not raw syscall
  wording); update `input-resolve-scan` mocks if needed.
  Review set: SCR, CR, DAR, STR, SEC, PCA.
- [x] 24.3 Implement B-096 in `scripts/bench-compare-contract.mjs`
  (`ensureFixtures`/`writeRunners` exclusive mode-0600 creates),
  `scripts/bench-compare.mjs` (handle-based static serve) and
  `scripts/stress.mjs` (single read/handle, bytes from buffer); add
  `test/bench-compare.test.ts` tests and run stress/static probes; record
  results.
- [x] 24.4 Implement B-085 `oneLine(detail)` history read error and
  stored-schema write-peek I/O detail flattening, B-086 reconciled against the
  existing `test/history-window.test.ts:486-503` row (confirm exact 1,048,576
  accepted and +1 rejected; no duplicate row), B-087 shared fs probe helper
  across listed suites + S7 copy, B-090 scoped fs passthrough wrapper zero-I/O
  test (Vitest 5.1.2: no `vi.spyOn` on the `node:fs` ESM namespace;
  preserve/spy `realpathSync.native` for `existingRealPath`); keep skip guards
  and existing table rows; add/adjust tests.
- [x] 24.5 Fix B-097 test-code alerts (#14–#23 handle snapshots, #34
  conditional fillStyle, #6 HTML-compliant test scanner) without touching
  golden fixtures. After those test-code fixes are verified post-push, dismiss
  the 12 golden-fixture alerts #24–#33/#35–#36 with reason `used in tests` and
  comment `Static render-golden HTML fixture containing the report's embedded
  client script; not shipped product code.` (user-approved 2026-12-22; executed
  in S23 on 2026-12-22 after post-push verification, with each alert read
  back); verify each alert state via read-only API and record per-alert
  dispositions. No settings/paths-ignore changes.
- [x] 24.6 Update docs/backlog (`B-095`, `B-096`, `B-097`, `B-085`, `B-086`,
  `B-087`, `B-090`, `B-073`, SECURITY/CONTRIBUTING/ARCHITECTURE alert inventory
  including the CodeQL-vs-Scorecard distinction); run full gate (`hygiene`,
  `check`, `package:check`, `test:e2e` where applicable), strict OpenSpec
  validation, host rows 1–5 for input-loader/compat behavior (or written
  approved exception) and record results in `docs/DROP-IN-VALIDATION.md`; review
  set SCR, CR, DAR, STR, SEC, PCA (source read path/bundle); commit S23
  sub-commits referencing #38. Verify CodeQL alerts post-push via read-only API
  before marking B-095/B-096/B-097 resolved; workers do not close issues.

## 25. S24 — Incident panel follows active filters (client-only bug fix, after S14, before S20)

Task-ID note: added 2026-12-22 from a user report: deselecting the Failed
status filter hides failed scenario rows but the server-rendered "What
happened" incident panel (`#incident`) stays visible; root cause verified in
`src/render/report-client.ts` `apply()`, which never hides `#incident`, so
search/tag/status/preset filters can likewise leave it visible when its row is
hidden. S14 landed at `be8ae5c`; S24 runs after S14 and before §21 (S20), S25
runs after S24 (shared files/pins; no parallel S24/S25), and §21 waits for S24
and S25. S24 owns `src/render/report-client.ts`, generated
`src/render/client-bundle.ts`, `test/e2e/incident.spec.ts` (rewriting its two
old filter tests below), its e2e/unit test files, stale English catalog
descriptions in `src/i18n/locales/en.json` for
`client.empty`/`report.noMatches` (messages/catalogs unchanged), docs
(`DESIGN.md`, `GLOSSARY.md`, `docs/ARCHITECTURE.md`, `docs/I18N.md`,
`docs/BACKLOG.md`, `docs/DROP-IN-VALIDATION.md`) and the intentional
client-script/default-report byte pin updates below. Shared sequential S24/S25
files include i18n locales/catalogs, `docs/I18N.md`, `docs/ARCHITECTURE.md`,
parity fixtures/tests, `test/e2e/incident.spec.ts` and S25's generated
`src/render/styles.ts`; S25 starts only after S24 lands. Client-script budget
(user-approved 2026-12-22): 17,000 B cap (raised from 16,000 B;
`scripts/build-search.mjs` `MAX_BYTES` and deliberate `< 17_000` test pins
updated with this contract); `CLIENT_SCRIPT` was 15,812 B before S24, S24
landed at 15,977 B (+165 B; pre-build candidate +166 B -> 15,978 B) and the
S24+S25 candidate is +754 B -> 16,566 B. The 2026-12-22 user-approved
bundle ceilings are 487,500 B (`dist/cli.js`) / 416,800 B (`dist/index.js`)
(compat unchanged 18,715/306 B); update the parity fixture/ceilings
intentionally with those approved values and record measured sizes. Baseline
change filter (`scripts/baseline-client.ts`/`BASELINE_SCRIPT`) is out of scope:
if the baseline change filter (alone or combined with shared filters) hides
the incident row while the `#incident` panel is visible, record the backlog
follow-up trigger wording (row hidden while panel visible) in
`docs/BACKLOG.md`/design; do not edit the baseline script here. No new catalog
keys, no server markup change, no new script file; `renderIncident(...,
staticMode=true)` stays byte-identical to HEAD. S24's contract addition PASSed
PIR + DXR re-review on 2026-12-22 (PIR on `529e357`, DXR on `2beeba1`).

- [x] 25.1 TDD-Red: add failing Playwright e2e tests in
  `test/e2e/incident.spec.ts` (owned by S24) and rewrite its two old tests:
  `keeps the panel and its triage link under an active filter` -> search
  no-match hides the incident row and `#incident`, empty-results copy stays
  visible with live count zero, clearing restores row and panel, triage stays
  hidden while filtered; `keeps the panel under the failed-only and tag
  filters` -> failed-only keeps the failed incident row/panel visible, a
  non-failed incident panel hides when its row is hidden, a matching tag keeps
  the panel visible and a tag mismatch hides the incident row and panel,
  restoring on clear. Add failing coverage for: Failed status chip off hides
  the failed incident row and `#incident` and on restores both; failed-only
  preset keeps a failed incident panel visible and hides a non-failed incident
  panel while its row is hidden, restoring on preset off; search query
  matching/mismatching the incident (text, tag-expression and group search)
  hides/shows the panel and clearing restores; tag filter match/mismatch;
  status-chip combinations and URL-restored `?query=`, `?tag=`, `?hide=`
  state; empty-results state (panel hidden, empty copy visible, live count
  zero) and incident-hidden-while-other-rows-visible; static and no-JS reports
  keep the server-rendered panel visible and unchanged (`renderIncident(...,
  staticMode=true)` byte-identical to HEAD); no-filter visibility,
  expand/collapse and anchors/hash reveal (hidden panel not forced visible);
  320 px/200 % text zoom and dark mode with no overflow, layout gap or
  focusable hidden content; existing triage/sources/live-count/empty-state
  behavior unchanged. Record Red failures in `red-run-s24.md`; do not implement
  production code.
  Done: Red `24ac445` (23 targeted Chromium Playwright tests: 10 failed, 13
  passed; static `renderIncident` pin green; record `red-run-s24.md`).
- [x] 25.2 Implementer: in `src/render/report-client.ts` `apply()` locate
  `#incident` and the incident scenario row via the existing
  `a[href="#incident"]` link inside `[data-scenario]` (no server markup
  change; minimal data attribute only if link lookup proves ambiguous) and
  toggle `#incident.hidden` from the row's visibility after the scenario loop;
  keep triage/sources/empty-state/live-count/search-note/highlight/revealHash/
  expand-collapse behavior unchanged and compact for bundle size. Regenerate
  `src/render/client-bundle.ts` with `npm run assets`; update intentional
  client-script/default-report/golden pins
  (`test/render-characterization.test.ts`, `test/fixtures/render-golden/*.html`,
  `test/render-incident-html.test.ts`, `test/render-baseline-filter.test.ts`,
  `test/build-parity.test.ts`/`test/fixtures/build/parity.json`,
  `test/report-chunks-cli.test.ts`/`test/render-chunks.test.ts`/
  `test/chunk-fixtures.ts`, `test/display-uri-hardening-s9.test.ts`, report
  pins in `test/logo-bounded-read-s7.test.ts`/`test/third-party-notice.test.ts`/
  `test/cli-attachment-roots.test.ts` if affected, and S14 Red pins
  `test/slowest-s14.test.ts`/`test/slowest-cli-s14.test.ts`); keep static
  report markup (including `renderIncident(..., staticMode=true)`), summary,
  CI, email, history, manifest, capabilities, help and version bytes unchanged;
  keep the client bundle under the 17,000 B cap and measure cli/index/compat
  bundles against the 2026-12-22 approved ceilings 487,500/416,800 B (compat
  18,715/306 B), never inventing ceilings. Update stale English descriptions
  for `client.empty`/`report.noMatches` (messages/catalogs unchanged;
  `i18n:check`), `DESIGN.md` (incident panel follows active filters; remove
  "no filter effect"), `GLOSSARY.md`, `docs/ARCHITECTURE.md`, `docs/I18N.md`,
  `docs/BACKLOG.md` "Incident panel UX follow-ups" entry (S24 filter-visibility
  finding resolved; keep remaining deferred findings; add baseline change
  filter combined-case follow-up trigger wording "row hidden while panel
  visible") and `docs/DROP-IN-VALIDATION.md` new S24 evidence (historical
  entries stay). Run focused tests and full gate (`hygiene`, `check`,
  `test:e2e`, `package:check`, strict OpenSpec), report-shell host rows 1–5 or
  written approved exception. Review set: SCR, CR, DAR, STR, UXR, SEC; commit
  S24 referencing #38.
  Implementer done (2026-12-22): `report-client.ts` toggles `#incident.hidden`
  from the `a[href="#incident"]` incident row and `revealHash()` skips hidden
  targets; no server markup change (`renderIncident(..., staticMode=true)` pin
  green); `CLIENT_SCRIPT` 15,977 B (< 17,000 B cap); intentional pins/docs/S24
  evidence updated; focused + full gate and host rows 1–5 green (details in
  `s24-evidence.md`). Reviews completed 2026-12-23 on S24 commits
  `5a46f08`/`b45583e` and current HEAD: SCR, CR, SEC, UXR PASS; initial DAR and
  STR FAIL resolved by test fixer `d8281d4` and doc/spec fixes `9563a30` and
  `b72e886`, with DAR and STR re-reviews both PASS.

## 26. S25 — Collapsible "What happened" incident panel (after S24, before S20)

Task-ID note: added 2026-12-22 from the user clarification that the incident
panel feels rigid/immovable because it is not collapsible. S25 runs
sequentially after S24 (never in parallel: same client/report/i18n/docs/parity
files and byte pins) and before §21 (S20); §21 waits for S25. S25 owns
`src/render/incident.ts`, `src/render/report-client.ts` and generated
`src/render/client-bundle.ts` (sequenced after S24), `src/render/report.css`
and generated `src/render/styles.ts`, `src/i18n/locales/en.json`/`de.json` and
generated `src/i18n/catalogs.ts`, its e2e/unit test files
(`test/e2e/incident.spec.ts` extended after S24; `test/render-print.test.ts`
client key count pin 19→21), the second intentional pin update and docs
(`DESIGN.md`, `GLOSSARY.md`, `docs/ARCHITECTURE.md`, `docs/I18N.md`,
`docs/BACKLOG.md`, `docs/DROP-IN-VALIDATION.md`). Shared sequential files
include i18n locales/catalogs, `docs/I18N.md`, `docs/ARCHITECTURE.md`, parity
fixtures/tests and generated `styles.ts`. Default expanded preserves
failure-first and existing initial view/tests; toggle state is in-memory only
(reload/deep-link starts expanded; no URL/localStorage persistence); keys are
`client.incidentToggleCollapse` (`Hide details` / `Details ausblenden`) and
`client.incidentToggleExpand` (`Show details` / `Details einblenden`), embedded
automatically by `clientMessages()`; the state-dependent visible label is the
accessible name (Label in Name), with `aria-expanded` and `aria-controls` and no
conflicting static `aria-label`. In `staticMode` the toggle, wrapper attributes,
detail-region id and any other new attributes are omitted so
`renderIncident(..., staticMode=true)` bytes remain byte-identical to HEAD;
interactive mode emits the server-hidden toggle and detail-region id. Toolbar
Expand/Collapse all excludes the incident panel state (collapsed panel stays
collapsed; aria/label unchanged). Same-hash clicks on `a[href="#incident"]`
expand a visible collapsed panel. No new script file; client bundle under the
17,000 B cap (user-approved 2026-12-22, raised from 16,000 B; S24+S25 candidate
+754 B -> 16,566 B) and within the 2026-12-22 approved ceilings 487,500/416,800
B (compat unchanged 18,715/306 B). S25's contract addition PASSed PIR + DXR
re-review on 2026-12-22 (PIR on `529e357`, DXR on `2beeba1`).

- [x] 26.1 TDD-Red: add failing Playwright e2e (in `test/e2e/incident.spec.ts`,
  extended after S24) and unit/render/catalog/docs tests for: default expanded
  panel and visible detail; header toggle button with state-dependent visible
  label/accessible name containing the visible label (assert in both states and
  both en/de locales), `aria-expanded`, `aria-controls`; click, Enter and Space
  collapse to compact header/status line and expand again with focus retained
  and hidden detail not focusable; English/German catalog key parity for
  `client.incidentToggleCollapse`/`client.incidentToggleExpand`, descriptions
  and no untranslated fallback; static and no-JS reports fully expanded with no
  visible dead toggle; `renderIncident(..., staticMode=true)` unit output
  byte-identical to HEAD (no toggle/wrapper attributes/detail id/other new
  attributes) while interactive mode emits toggle/id; print and PDF show
  expanded content when collapsed on screen and screen state stays consistent;
  `#incident` deep link/hash change, incident row `Shown above` link, triage
  link and same-hash click on `a[href="#incident"]` expand a visible collapsed
  panel while S24-hidden panels stay hidden; reload/deep-link starts expanded
  (in-memory only, no URL/localStorage); S24 filter hide/show and in-memory
  toggle-state persistence; toolbar Expand/Collapse all leaves panel state,
  `aria-expanded` and label unchanged; existing triage, clipboard, lightbox,
  expand/collapse and search behavior unchanged when expanded; 320 px/200 %
  text zoom, dark mode and no overflow/overlap/layout collapse. Record Red
  failures in `red-run-s25.md`; do not implement production code.
  Done: Red `890a630` (8 new unit/render/catalog/docs tests: 7 failed, 1
  passed; 10 new Playwright tests failed, 13 existing incident tests passed;
  record `red-run-s25.md`).
- [x] 26.2 Implementer: add the server-rendered incident header toggle
  (emitted `hidden` in interactive markup until the client reveals it; omitted
  with wrapper attributes, detail-region id and any other new attributes in
  `staticMode` so `renderIncident(..., staticMode=true)` stays byte-identical
  to HEAD) using `client.incidentToggleCollapse`/`client.incidentToggleExpand`
  with English descriptions and German parity; state-dependent visible label is
  the accessible name (`aria-label` omitted or only containing the visible
  label), plus `aria-expanded`/`aria-controls`. Add compact collapsed
  header/status line and print CSS that forces expanded detail and hides the
  toggle; wire the toggle in `report-client.ts` (default expanded,
  click/Enter/Space, label/aria updates, expand on visible `#incident`
  hash/row/triage link and same-hash `a[href="#incident"]` click, in-memory
  toggle state surviving S24 filter hide/show, reload/deep-link starts
  expanded with no URL/localStorage persistence, Expand/Collapse all controls
  leave panel state/aria/label unchanged, relative `report.css` rules
  regenerate `styles.ts`, no new script file); keep S24 filter hiding
  authoritative and static/no-JS/print/PDF expanded. Update `docs/I18N.md`,
  catalog pins and move `test/render-print.test.ts` `client.*` count pin 19 -> 21;
  keep client bundle under the 17,000 B cap and measure cli/index/compat
  bundles within the approved 487,500/416,800 B ceilings (compat 18,715/306 B).
  Update intentional pins after S24 (characterization, golden HTML,
  incident-html, baseline-filter, build-parity/parity.json, chunk matrix,
  display-uri prefix, S14 pins, docs evidence; re-pin shared `REPORT_CSS` CSS
  pins only if incident CSS changes); keep `renderIncident(...,
  staticMode=true)` static markup bytes unchanged, and summary, CI, email,
  history, manifest, capabilities, help and version bytes unchanged. Update
  `DESIGN.md`, `GLOSSARY.md`, `docs/ARCHITECTURE.md`, `docs/I18N.md`,
  `docs/BACKLOG.md` if needed and `docs/DROP-IN-VALIDATION.md` S25 evidence.
  Run focused tests and full gate (`hygiene`, `check`, `test:e2e`,
  `package:check`, strict OpenSpec), report-shell host rows 1–5 or written
  approved exception. Review set: SCR, CR, DAR, STR, UXR, ILA, SEC, CMP
  (report-shell visual change); commit S25 referencing #38.
  Implementer done (2026-12-22): `incident.ts` emits the interactive
  server-hidden toggle and detail id while `staticMode` stays byte-identical
  (static pin `f9eb01e6…` green); `report-client.ts` reveals/toggles the panel
  with click/Enter/Space, in-memory state, hash/row/triage/same-hash expansion
  and S24 filter interplay (no initial live-count population; live region stays
  empty on load and print/PDF omit the visible-count line); `report.css`/
  `styles.ts` add toggle styling, right-aligned toggle layout, collapsed-summary
  bottom padding, print expansion/toggle hiding and a lightbox min-width for
  tiny images; en/de keys/catalogs and 21-key pin updated; `CLIENT_SCRIPT`
  16,604 B (< 17,000 B cap, hash `c13386d1…`), `REPORT_CSS` 45,956 B (+646 B
  over S24, hash `a36e72d5…`), bundles within the then-approved
  487,500/416,800 B ceilings (compat 18,696/300 B; S15 interleaved after S25
  and S16 after S15, which raised only `dist/cli.js` stepwise to 489,500 B;
  see §27 for current post-S18 sizes);
  intentional pins/docs/S25 evidence
  updated (details in `s25-evidence.md`); focused + full gate and host rows 1–5
  green. Review round 1 (SCR, DAR, CMP failed; CR/STR/UXR/ILA/SEC passed with
  residuals) was fixed by a separate fixer `e176e24` on top of `9c566a0`;
  final reviews PASS (CR/STR/UXR/ILA/SEC initial; SCR/DAR/CMP re-review on
  `e176e24`); PIR/DXR re-review PASSed (PIR `529e357`, DXR `2beeba1`).
  Done (2026-12-22): contract/approval commits `529e357`/`2beeba1`, Red
  `890a630`, implementation `9c566a0`, fixer `e176e24`. Verification: new Red
  tests 18/18 green (8 unit/render/catalog/docs + 10 e2e; 17 failed in Red, 1
  docs guard passed); full `npm run check` 174 files / 3,869 passed / 63 skipped
  with coverage 96.46% statements / 91.58% branches / 97.33% functions / 97.54%
  lines; full `npm run test:e2e` 657 passed / 12 skipped across 3 engines;
  `npm run package:check` 100 entries; hygiene, strict OpenSpec and npm audit 0
  green. Final metrics/pins: `CLIENT_SCRIPT` 16,604 B / 396 B headroom under
  17,000 B (`c13386d1…`), `REPORT_CSS` 45,956 B (`a36e72d5…`), bundles within
  the then-approved 487,500/416,800 B ceilings (compat 18,696/300 B; before
  S15/S16 interleaving; post-S16 sizes historical, current post-S18 sizes in
  §27/S18 evidence); default
  report hash `df1f7203…`; static incident pin
  `f9eb01e6…` unchanged. Host rows 1–5 refreshed: 34 comparisons, 16 identical
  / 18 intended; S25 increments +627 B client / +646 B CSS; total client diff
  vs reused 0.8.0 refs +792 B including S24 +165 B; limitations: built CLI not
  packed tarball, host suites/Maven/Docker not re-run, S20 matrix remains.
  Observed GitHub runs on `e176e24`: CodeQL `51155071057` success, Scorecard
  `51155071148` success, CI `51155071161` in progress/queued at observation
  (`check (22/24/26)`, `check-windows`, `hygiene`, `workflows`, `package`
  success; `e2e` in progress; `e2e-macos` queued); post-docs CI run
  coordinator-updated if pending. No release, tag, stage or publish.

## 27. S26 — UI audit bug-fix pass (client-only report shell; after S25, before S20)

Task-ID note: added 2026-12-22 from the user request after the internal
2026-12-22 UI audit (`research-internal/ui-audit-2026-12-22.md`, gitignored).
S26 runs sequentially after S25 (landed `e176e24`; tasks closed at `3a191e0`)
and before §21 (S20); §21 waits for S26. S26 owns
`src/render/report-client.ts`, `src/render/search.ts` when pure helpers need
direct tests, generated `src/render/client-bundle.ts`, the e2e/unit test files
affected (`test/e2e/search.spec.ts`, `search-state.spec.ts`,
`incident.spec.ts`, `incident-filters.spec.ts`, `slowest.spec.ts`,
`test/search.test.ts` and focused new tests), intentional third
client-script/default-report/golden pin updates, docs (`DESIGN.md`,
`GLOSSARY.md`, `docs/ARCHITECTURE.md`, `docs/I18N.md` only if copy/descriptions
change, `docs/BACKLOG.md`, `docs/DROP-IN-VALIDATION.md` S26 evidence). Keep S24
and S25 semantics intact; no server markup change, no new catalog key (the S26
review fix pluralizes the existing `client.searchNote` en/de copy and updates
its English description; catalogs are regenerated), no new script file;
S26 implementation added no server markup/CSS change, while post-S26 CI fix
(`26c2a3b`, historical/pre-hardening) added `.triageCounts` wrapping (+23 B
`REPORT_CSS` = 45,979 B) and post-S26 CSS hardening adds +95 B (`REPORT_CSS` =
46,074 B, SHA-256 `45e90718…`: `.triage h2`/`.triageLead` wrap, shrinkable
`.triageStatus` and `.triageScenarios a`), intentionally re-pinning static and
non-static report HTML because static reports embed shared `REPORT_CSS`;
server/static markup and `renderIncident(..., staticMode=true)` bytes stay
unchanged; `BASELINE_SCRIPT` unchanged. The pre-S26 baseline was
`CLIENT_SCRIPT` 16,604/17,000 B (396 B), `dist/cli.js` 492,132/493,000 B
(868 B) and `dist/index.js` 418,319/419,000 B (681 B), compat 18,696/18,715 B
and 300/306 B (19/6 B) after S19 (the post-S18 sizes 491,892/418,079 B are
historical). S26 implementation measured `CLIENT_SCRIPT` 16,995/17,000 B (5 B),
`dist/cli.js` 492,539/493,000 B (461 B), `dist/index.js` 418,726/419,000 B
(274 B); the S26 review-fix/pre-CI-fix historical sizes were `CLIENT_SCRIPT`
16,999/17,500 B (501 B headroom, cap raised stepwise under the recorded
2026-12-22 lead budget decision and fresh 2026-12-22 public-safe market
comparison), `dist/cli.js` 492,611/493,000 B (389 B), `dist/index.js`
418,798/419,000 B (202 B), compat 18,696/300 B unchanged; post-S26 CI fix
(`26c2a3b`, historical/pre-hardening) measured 492,634/493,000 B (366 B), index
418,821/419,000 B (179 B), `REPORT_CSS` 45,979 B, compat/client/ceilings
unchanged; current final post-hardening values are `REPORT_CSS` 46,074 B,
`CLIENT_SCRIPT` 16,999/17,500 B (501 B), `dist/cli.js` 492,729/493,000 B
(271 B), `dist/index.js` 418,916/419,000 B (84 B), compat 18,696/300 B under
18,715/306 B ceilings; no bundle ceiling was changed (reuse/compaction/steps
stayed under the existing 493,000/419,000 B ceilings; S20 re-baselines final
0.9.0 sizes); estimate additions and measure early. If the 17,500 B client cap
would be exceeded,
stop and report options for an explicit user decision. For bundle ceilings,
the recorded 2026-12-22 lead budget decision under user autonomy (fresh market
comparison 2026-12-22: no equal/superset peer; qualified smallest
feature-rich single-file report on tested fixtures) allows, after
reuse/compaction when implementation measures need, raising `dist/cli.js`
stepwise (and `dist/index.js` only on measured overrun) within sensible
measured bounds with measured before/after sizes and comparison documented in
`docs/BACKLOG.md`/design/tasks/evidence and the parity fixture/ceilings updated
explicitly; no separate user approval needed there, never change ceilings
silently, compat stays unchanged. The S26/S27 contract addition PASSed focused
PIR + DXR re-review on 2026-12-22 (contract `5fa3fbd`, fixer `8ca46ff`; PIR and
DXR re-review PASS on `8ca46ff`). Review set: SCR, CR, DAR, STR, UXR, ILA,
SEC; PCA when bundle/CSS change is material or headroom is tight.

- [x] 27.1 TDD-Red: add failing Playwright e2e and Vitest unit acceptance/edge
  tests from the report-rendering spec delta and design §6.9:
  UI-2 whitespace-only search (`' '`, `'   '`, tabs/newlines including a row
  whose `data-search` lacks three spaces) normalizes to empty after the input
  event (all rows/triage/sources visible, full live count after `apply()`, no
  `?query`, note/highlight absent), while fresh-load `?query=%20%20`/`?query=+`
  behaves like a normal unfiltered load (rows/triage/sources visible, no `?query`,
  note/highlight absent, live region stays empty on fresh load; full count only
  after a later input/filter event runs `apply()`), trimmed text/tag-expression
  matching and URL/highlight agreement; UI-3 incident row + >20 details opens
  20 real details, excludes non-DETAILS row from rowsToOpen/open/cap/note
  (helper accepts only real details rows or explicit detail flag), partly-open
  4+20=24 and 9+20=29 expectations, helper zero/negative boundaries;
  deliberately update the wrong expectations in `test/e2e/search.spec.ts:240`
  and `test/e2e/search-state.spec.ts:202` (plus note outcome); UI-4 note
  derived from current open/closed visible details, recomputed after Expand
  all/Collapse all/manual `<details>` toggle, hidden when no closed detail
  remains, never stale; UI-5 fresh-load `#scenario-*` deep links keep focus on
  target summary across Chromium/Firefox/WebKit (closed passed, open failed,
  baseline) with initial reveal deferred to window `load` while
  `document.readyState !== 'complete'` (immediate when complete), `#incident`
  focus/expand preserved, S24 hidden targets stay hidden and unfocused for
  `?hide=`/`?query=`/`?change=` after restored state/baseline apply before
  `load`, no auto-unhide (UI-6), hash changes/in-page links/static unchanged;
  UI-7 canonical URL cleanup of recognized lowercase `hide`/`tag`/`query`
  params whose effective state is empty after parsing (unknown/empty values,
  whitespace-only query), duplicate collapse, valid state, unrelated
  params/hash, case-variant `HIDE`/`TAG`/`QUERY` preserved untouched (plus
  unit expectations), sentinel and `?change=` behavior, replaceState throw;
  slowest panel hidden under search/tag/status/preset/combination/URL state and
  restored when cleared with static/no-JS/print/unfiltered unchanged, `?change=`
  alone leaves it visible while combined shared filter hides it, independent
  baseline awareness caveat noted; S24/S25 interaction regressions and
  320 px/200 % text/dark where layout changes. Record Red failures in
  `red-run-s26.md`; do not implement production code.
- [x] 27.2 Implementer: normalize query once (trim, whitespace-only = empty)
  across input/URL/matching/tag/highlight/live/empty/triage/sources/note, with
  fresh-load whitespace URL behaving like normal unfiltered load (live region
  stays empty until `apply()` runs on input/filter events); split all scenario
  rows for visibility from real `details[data-scenario]` rows for
  open/cap/searchOpened/hiddenOpen/note, with `rowsToOpen` accepting only real
  detail rows or an explicit detail flag; derive note from current visible
  open/closed detail rows and recompute on apply, Expand all, Collapse all and
  manual toggle (hide/clear when query empty or no closed visible detail);
  defer initial `revealHash()` to `window.addEventListener('load', revealHash)`
  while `document.readyState !== 'complete'` (run immediately when `'complete'`)
  while keeping hashchange/S25/hidden-target skipping (restoreUrlState and
  baseline apply before `load`); sync canonical URL state via `syncUrl` on
  restore for recognized lowercase `hide`/`tag`/`query` only (remove empty/
  unknown/whitespace-only effective state, collapse duplicates, keep valid
  values) while preserving case-variant `HIDE`/`TAG`/`QUERY` and unrelated
  params/hash untouched; hide the slowest section (locate via existing
  `#slowest-heading`) under shared filter state like triage/sources and
  restore when cleared (`?change=` alone leaves it visible; combined shared
  filter hides it; `BASELINE_SCRIPT` unchanged); recompute the search note after
  `revealHash()` opens a target beyond the cap; keep static/server markup, CSS
  and `BASELINE_SCRIPT` unchanged and add no new catalog key (the S26 review fix
  pluralizes existing `client.searchNote` en/de copy and updates its English
  description; regenerate catalogs). Regenerate
  `src/render/client-bundle.ts` via `npm run assets`; estimate additions and
  measure `CLIENT_SCRIPT`/bundles immediately; stop/report options if the
  17,500 B client cap would be exceeded, and for bundle ceilings follow the
  recorded 2026-12-22 lead budget decision (reuse/compact first, stepwise
  `dist/cli.js` raise and `dist/index.js` only on measured overrun, with fresh
  2026-12-22 market comparison and measured before/after sizes documented in
  `docs/BACKLOG.md`/design/tasks/evidence and parity fixture updated
  explicitly, never silently, compat unchanged). Intentionally re-pin the third
  default non-static report/client-script/golden pin set (characterization,
  goldens, render-incident-html client pin, render-baseline-filter,
  build-parity/parity.json, chunk tests/fixtures, display-uri prefix, S14
  client pins, logo/third-party/cli-attachment if affected) while static
  markup/summary/CI/email/history/manifest/capabilities/help/version stay
  identical. Update `DESIGN.md`, `GLOSSARY.md`, `docs/ARCHITECTURE.md`,
  `docs/I18N.md` (only if applicable), `docs/BACKLOG.md` (resolve S14 slowest
  shared-filter residual; record UI-6 hidden-target conflict cleanup, baseline
  combined incident/toggle awareness and independent slowest awareness under
  `?change=` alone, incident noise/open-attachments brainstorm, tabs roving
  tabindex, Expand-all filtered-out rows and incident-row focus triggers;
  update client-script budget note with measured S26 size/headroom and, if
  used, the 2026-12-22 lead budget decision), and `docs/DROP-IN-VALIDATION.md`
  new S26 evidence entry (historical entries stay). Run focused tests and full
  gate (`hygiene`, `check`, `test:e2e`, `package:check`, strict OpenSpec),
  report-shell host rows 1–5 or written approved exception; record
  verification/metrics in `s26-evidence.md`. Review set: SCR, CR, DAR, STR,
  UXR, ILA, SEC (PCA when bundle/CSS change material or budget tight); commit
  S26 referencing #38.
  Done (2026-12-23): Red `8ed609b` (full
  `8ed609bf4cfb3075ed28c3923441b03388721f12`; [`red-run-s26.md`](red-run-s26.md)),
  implementation `3caf08c`
  (`3caf08c07248ee0f65ca5ec65972d4da7ef5d955`), review fixer `f1a39f4`
  (`f1a39f46b60aa74a32baee61ee9ad16d24c48514`) and docs/spec/comment fixer
  `31f10ac` (`31f10acdb12cb5a7c5da0d1fa92cb414a7b81fa6`); full SHAs and
  evidence in [`s26-evidence.md`](s26-evidence.md). Contract PIR + DXR re-review
  PASS on `5fa3fbd`/`8ca46ff`. Reviews PASS: SCR, CR, SEC, UXR and PCA initial
  PASS with residuals fixed; ILA, STR and DAR round-1 blockers fixed by
  `f1a39f4`; ILA, STR and DAR re-review PASS on `f1a39f4`, DAR re-review PASS
  after `31f10ac`, CR re-review PASS. Behavior: single `normalizeQuery` rule
  (trim; whitespace-only = empty) across input/URL/matching/tag/highlight/live/
  empty/triage/sources/note and fresh-load URL state; real
  `details[data-scenario]` rows alone drive open/cap/searchOpened/hiddenOpen/
  note (`rowsToOpen` accepts detail-only input or an explicit `detail` flag;
  the incident `div` never receives `open`); DOM-derived search note recomputed
  after apply, Expand/Collapse all, filter changes, manual toggles and
  `revealHash()`; initial `revealHash()` deferred to `load` (immediate when
  `document.readyState === 'complete'`); canonical lowercase `hide`/`tag`/`query`
  URL cleanup and duplicate collapse preserving case-variant/unrelated params
  and hash, with `?change=` cleanup staying in `BASELINE_SCRIPT`; slowest
  section hidden/restored under the shared filter condition (`?change=` alone
  stays visible). `client.searchNote` pluralized in en/de with its English
  description updated and catalogs regenerated (21 `client.*` keys; no new key,
  script file, server markup, CSS or `BASELINE_SCRIPT` change at those S26
  commits; the post-S26 CI fix and CSS hardening intentionally change shared
  `REPORT_CSS`, re-pinning static and non-static report bytes). Red arithmetic
  correction documented in `s26-evidence.md`: two Red expectations `1 of 4` ->
  `2 of 4` because `data-search` includes the feature name; no Red test was
  deleted, skipped or weakened. Verification on the S26 review-fix tree
  (historical): `npm run check` green (189 files, 3,981 passed, 63 skipped;
  coverage 96.5% statements / 91.77% branches / 97.34% functions / 97.56%
  lines); `npm run test:e2e` 741 tests, 721 passed, 20 skipped, 0 failed across
  Chromium/Firefox/WebKit. Current post-hardening verification: `npm run check`
  green (190 files, 4,008 passed, 64 skipped (4,072 tests); after S27 landed); `npm run
  test:e2e` 741 tests, 721 passed, 20 skipped, 0 failed across
  Chromium/Firefox/WebKit; `npm run package:check` 100 entries; hygiene, strict
  OpenSpec validation and `npm audit --audit-level=high` (0 vulnerabilities)
  green. Final sizes/pins after the post-S26 CSS hardening follow-up:
  `CLIENT_SCRIPT` 16,999/17,500 B (501 B headroom; cap raised stepwise from
  17,000 B under the recorded 2026-12-22 lead budget decision and fresh
  2026-12-22 public-safe market comparison, with `scripts/build-search.mjs`
  `MAX_BYTES = 17_500`, deliberate `< 17_500` pins in
  `test/client-bundle.test.ts`, `test/incident-collapse-s25.test.ts`,
  `test/render-baseline-filter.test.ts` and `test/render-print.test.ts`, specs,
  DESIGN/ARCHITECTURE/BACKLOG, design/tasks/proposal, parity script/comment and
  evidence updated; hash `a93999cb…`); `REPORT_CSS` 46,074 B (SHA-256
  `45e90718…`); `dist/cli.js` 492,729/493,000 B (271 B headroom), `dist/index.js`
  418,916/419,000 B (84 B headroom), compat 18,696/300 B unchanged under
  18,715/306 B ceilings (19/6 B), `BASELINE_SCRIPT` 3,133 B unchanged; no
  bundle ceiling changed (S20 re-baselines final 0.9.0 sizes); parity report
  hash `79bfda0b…` (also display-uri prefix) and declaration manifest
  `aa9bcc03…` unchanged; characterization 9 hashes `0d03c2ce…`, `317fbeff…`,
  `2bb1b6f7…`, `b14699fd…`, `79bfda0b…`, `451b8c6f…`, `e2aea786…`,
  `5476b3a3…`, `1b1b03a8…` and trends `b0eb4812…`; chunk matrix `bd347ca6…`,
  `d4a7cd4c…`, `5670163c…`, `c8f0fdb2…`, `c6c3d9a1…`, `95e69460…`,
  `2abce965…`, `d97ceea8…`, `d1250796…`, `24f5c4d2…`; slowest plain
  `b5fad79b…`, logo `f29cdae1…`, third-party static `68b29dee…`, PDF S17
  `93fcf723…`/S18 `f77b8413…`, golden `minimal.html`/`attachments-presentation.html`
  and `test/fixtures/build/parity.json` re-pinned; help/capabilities/summary/
  CI/email/history/manifest/version pins unchanged (CSS-free). Historical
  pre-CI-fix S26 review-fix pins: `CLIENT_SCRIPT` 16,999 B, cli 492,611/493,000 B
  (389 B), index 418,798/419,000 B (202 B), `REPORT_CSS` 45,956 B and parity
  report `a45bb067…` at S26 `31f10ac`. Historical post-S26 CI fix (`26c2a3b`,
  pre-hardening): `.triageCounts` gets `overflow-wrap:anywhere` in shared
  `REPORT_CSS` (+23 B = 45,979 B, SHA-256 `b60c10f8…`), cli 492,634/493,000 B
  (366 B), index 418,821/419,000 B (179 B), compat/client/`BASELINE_SCRIPT`/
  ceilings unchanged; parity report `085d73cd…`, slowest plain `2c89b285…`,
  golden/characterization/chunk/PDF/logo/third-party pins re-pinned; full check
  non-S27 3,981 passed/63 skipped, see `s26-evidence.md`. Host rows 1–5 passed
  on the rebuilt CLI with the reused pinned 0.8.0 inputs (built CLI, not a
  packed tarball; host suites, Maven and Docker not rerun; full packed matrix
  S20): current post-hardening comparison of 70 content outputs against
  `%TEMP%\tolkira-s26-ci-fix-hosts` (including the generated
  `row2/baseline-flipped.json` baseline input JSON; the historical S26
  review-fix 69-output count excluded that baseline JSON, explaining 69→70)
  found 39 byte-identical (all non-HTML summaries, CI Markdown, shim
  sidecar/baseline JSON) and 31 HTML reports differing only by +95 B shared
  `REPORT_CSS` plus embedded report-size digits (0 unexpected diffs), baseline
  HTML 105,542/86,754/297,702/300,149/109,674 B and row 1 `--slowest 3`
  100,977 B; historical `26c2a3b` comparison recorded 39 identical/31 HTML
  +23 B with baseline 105,447/86,659/297,607/300,054/109,579 B and slowest
  100,882 B; historical S26 review-fix host comparison recorded 69 outputs
  (excluding the baseline JSON): 50 byte-identical and 19 non-static HTML
  reports differing only by the intended review-fix copy/CSP/report-size
  changes (`CLIENT_SCRIPT` 16,995 -> 16,999 B, +4 B; +37 B en/+39 B de total),
  static reports byte-identical; historical Chromium UXR/ILA smoke at
  1440/390/320 px at 200% text green with no page errors or remote requests
  (not re-run for hardening outputs). CSS hardening reviews all PASS on
  `46abc9d` (SCR, CR, DAR, STR and UXR); S26 reviews through `31f10ac` remain
  historical PASS records.
  Deferred triggers recorded in `docs/BACKLOG.md`: UI-6
  hidden-target conflict cleanup; baseline change-filter combined incident/
  toggle awareness and independent slowest-panel awareness under `?change=`
  alone; incident-panel noise/open-attachments brainstorm; tabs roving
  tabindex; Expand-all opening filtered-out rows and Collapse-all state undone
  by the next apply; incident `div` row focus target; remaining S14 residuals
  (slowest print row splitting, German singular slowest note, global
  control-character escaping); S20 packed tarball/full host matrix and final
  0.9.0 re-baseline. GitHub runs observed: `3caf08c` CI `51202267404` failure
  (checks 22/24/26, check-windows, hygiene, workflows and package success; e2e
  failed on Chromium `test/e2e/slowest.spec.ts:235` German 320 px/200%
  panel-list overflow 15 > 1; e2e-macos cancelled), CodeQL `51202267294`
  success, Scorecard `51202267327` success; `f1a39f4` CI `51208025627` cancelled
  (hygiene/workflows/checks/check-windows/package success; e2e and e2e-macos
  cancelled by the next push), CodeQL `51208025785` success, Scorecard
  `51208025544` success; `31f10ac` CodeQL `51209694404` success, Scorecard
  `51209694347` success, CI `51209694393` failure/cancelled (checks 22/24/26,
  check-windows, hygiene, workflows and package success; e2e failed on the same
  pre-existing Chromium `test/e2e/slowest.spec.ts:235` German 320 px/200%
  panel-list overflow 15 > 1 seen on pre-S26 S25 implementation `9c566a0` CI
  `51150388015`; e2e-macos cancelled); post-docs runs observed 2026-12-23:
  `46abc9d` CI `51224673090` cancelled by the next push / CodeQL `51224672932`
  cancelled / Scorecard `51224673068` success; `523d6c6` CI `51225013494`
  failure only from `e2e-macos` runner not acquired (all other jobs including
  Linux e2e/package success), CodeQL `51225013470` success, Scorecard
  `51225013391` success. No release, tag, stage or publish.

## 28. S27 — Lightweight visual gallery / visual history dev tooling (local-first; not an S20 dependency)

Task-ID note: added 2026-12-22 from the user request and audit proposal for a
lightweight local visual gallery; not a product feature, no new dependency, no
CI gate, no host rows and not an S20 dependency. S27 runs independently and may
run in parallel with S26 on disjoint files (sequence if a shared pin/file
collides). S27 owns `scripts/visual-gallery.mjs`, `scripts/visual-gallery.d.mts`
(strict TypeScript/NodeNext declarations for test imports of the exported pure
helpers), the `visual:gallery` entry in `package.json` (`node
scripts/visual-gallery.mjs`), unit tests (e.g. `test/visual-gallery.test.ts`)
and tooling/package-pin updates if needed, `docs/agents/visual-history.md` plus
links in `CONTRIBUTING.md` and `docs/README.md`, and
`s27-evidence.md`/`red-run-s27.md`. Keep `knip.json` `scripts/*.mjs`/test
coverage intact; no generated images/manifests/reports tracked (output only in
gitignored `.tmp/visual-history/` or OS temp). Task IDs in this section are
28.1/28.2 (section §28 = slice S27); the earlier 27.1/27.2 task IDs in §27
belong to S26. Review set: SCR, CR, DAR, STR, SEC (script file output/temp
handling), PSA (agent workflow doc); PCA advisory for dev-tool runtime cost.
Contract addition PASSed focused PIR + DXR re-review on 2026-12-22 (contract
`5fa3fbd`, fixer `8ca46ff`; PIR and DXR re-review PASS on `8ca46ff`) before
Red/code.

- [x] 28.1 TDD-Red: add failing Vitest unit tests (no browser launch in default
  `npm test`/`npm run check`) importing the pure helpers declared by
  `scripts/visual-gallery.d.mts` (strict TS/NodeNext) for matrix/manifest/
  gallery/compare guards: deterministic matrix covers demo combo, empty-statuses,
  tag, baseline new-failure/fixed, failed-log and static fixtures plus states
  default, failed-off, preset, search hit, search no-match, baseline fixed,
  dark, 1440×900, 390×844, 320×700 + 200 % text, Details, lightbox, print;
  output base `.tmp/visual-history/<YYYY-MM-DD>-<sha7>/` naming/sha7/date/tag
  sanitization plus unique suffix/time/sequence when the base exists (same
  date+sha reruns never overwrite a prior run directory); `latest.json` updated
  only after success and previous distinct same-engine/OS selection from
  history/pointer history (excluding current run, same-date/same-sha before/
  after iterations) plus no-previous fallback; manifest required keys/types/
  run dir suffix/report hashes/capture/selector/action fields; self-contained
  `index.html` escaping/no network/relative PNG links; `--compare` argument
  validation and same-engine/OS mismatch rejection (same-sha previous dir
  accepted) plus diff statistics helper; missing `dist/cli.js` clear error and
  no auto-build; no runtime/dependency/bundle/check/CI change and packed entries
  stay 100. Record Red failures in `red-run-s27.md`; do not implement
  production/dev script code. Red commit: `b510b1d`
  (`test(s27): add failing visual gallery contract tests (#38)`).
- [x] 28.2 Implementer: add `scripts/visual-gallery.mjs` and
  `scripts/visual-gallery.d.mts` using existing Playwright (Chromium default,
  recorded in manifest) and built `dist/cli.js` (clear non-zero error if
  missing; no auto-build), fixed deterministic fixture/state/viewport/
  color-scheme matrix, temp report/input generation and cleanup, gitignored
  non-clobbering unique run directories under
  `.tmp/visual-history/<YYYY-MM-DD>-<sha7>[-<suffix>]/` (append a unique
  suffix/time/sequence when the base exists; never overwrite prior runs) with
  `manifest.json` (git SHA/sha7/branch/dirty, tag, date, unique run dir/
  suffix, engine, OS/platform, Node/Playwright versions, matrix, report
  hashes/args, captures with state, viewport, color scheme, media,
  selectors/actions, PNG path/hash), self-contained local `index.html`
  latest-vs-previous distinct same-engine/OS side by side (relative PNGs, inline
  CSS, no network/external resources, escaped text), root `latest.json` pointer
  updated only after success (records new run dir/engine/OS) with previous
  selection via history scan/pointer history excluding current run, and
  optional explicit `--compare <prev>` canvas pixel diff in Playwright Chromium
  (same engine/OS only including same-sha previous dirs, clear mismatch error,
  `diff.json` count/percentage/bbox + highlighted `diff.png`, report only/no
  threshold, never in check/CI); add npm script `visual:gallery`, keep no new
  dependency and no product/dist/runtime/default-report change; update
  tooling/package pins only as required. Add `docs/agents/visual-history.md`
  workflow (build then `npm run visual:gallery -- --tag <change>`, distinct
  unique run dirs for same-date/same-sha before/after uncommitted iterations,
  inspect manifest/index and previous distinct same-engine/OS run, optional
  `--compare <prev>` including same-sha previous dirs, e2e for interaction
  contracts, never commit generated history) linked from `CONTRIBUTING.md` and
  `docs/README.md`. Run unit tests, full gate (`hygiene`, `check`, `build`,
  `package:check`, strict OpenSpec) and one bounded manual smoke invocation on
  the dev host (record ignored run directory, manifest keys, PNG count/width,
  clean `git status` in `s27-evidence.md`); generated artifacts stay
  ignored/untracked. Review set: SCR, CR, DAR, STR, SEC (script file output/temp
  handling), PSA (agent workflow doc); PCA advisory for dev-tool runtime cost;
  commit S27 referencing #38.
  Done: Red `b510b1d` (`b510b1dccbe469952da4217a9ffc246c61a5c9d0`),
  implementation `9b614f0` (`9b614f0292594f81efa12f036e18757ed6af45ff`),
  round-1 fixer `c3b6a8c` (`c3b6a8cd20e4d1c10d9259174a6f76e9733caba0`), final
  docs/evidence correction `523d6c6`
  (`523d6c6542a722afad38a04d68bc9e894da06c48`); all reviews PASS (initial
  SCR/DAR/STR/PSA/PCA advisory PASS; SEC/CR FAIL fixed in `c3b6a8c` and
  SEC/CR re-review PASS; DAR re-review 3 PASS on `523d6c6`).
  `scripts/visual-gallery.mjs`/`.d.mts` implement the deterministic
  6-report/17-capture matrix, ignored unique
  `.tmp/visual-history/<date>-<sha7>[-suffix]` runs with manifest/gallery/
  `latest.json`, same-engine/OS previous selection and optional report-only
  `--compare` canvas diff; `package.json` adds only `visual:gallery`;
  `docs/agents/visual-history.md` is linked from `CONTRIBUTING.md` and
  `docs/README.md`; no dependency, `files`, gate, CI, pin or product change.
  S27 suite 28 tests (27 passed/1 skipped on Windows: symlink capture creation
  denied with EPERM; runs on Linux CI). Latest local full gate on `46abc9d`
  (S26 CSS hardening, no S27 file touched): `npm run check` 190 files, 4,008
  passed, 64 skipped (coverage 96.5/91.77/97.34/97.56); `npm run test:e2e` 741
  tests, 721 passed/20 skipped; `npm run package:check` 100 entries; hygiene,
  strict OpenSpec validation and audit 0 green. Manual smoke: 6 reports/17
  captures, `-2` same-date/same-sha suffix, unchanged and changed compare diff,
  mismatch exit 1, generated history ignored under `.tmp/`. No host rows (local
  dev tooling); no release, tag, stage, publish or archive; S20 remains
  open/unimplemented and does not depend on S27 (historical time-of-
  implementation note at S27 closeout; superseded: S20-C task 21.3 completed
  on `a32fd56`, CI `51439630530` green, only 21.5 remains open in S20 and S28
  §29 precedes tag). Evidence: `s27-evidence.md`.

## 29. S28 — Pre-tag hardening, dependency security refresh and ledger closure

Scope approved by the user on 2026-12-23 (decision D13, meta-issue #38;
proposal §3 S28 and design S28 section). S28 runs sequentially after S20-C
(21.3 completed on `a32fd56`, CI run `51439630530` green; approved alert
dispositions through `726faed`) and must be implemented, green and reviewed
before the user is asked for explicit 0.9.0 tag/stage/publish approval.
21.5 remains post-approval only. Before 29.1 code, run focused PIR + DXR over
the S28 contract addition and obtain explicit user approval of the S28 spec
(AGENTS.md: no production code before user spec approval; S28 spec approval
also covers the `markdown-it` `^15.2.0` -> `^15.2.1` runtime patch range bump
and the Dependabot Playwright `ignore` rules). One implementer and one
TDD-Red worker per slice; disjoint ownership from 21.5 (`gh`/release work).
Review set: SCR, CR, DAR, STR, SEC, PCA.

- [x] 29.1 TDD-Red: after focused PIR/DXR and user spec approval, write
  failing tests only (no production code, no dependency bump yet) covering:
  (a) HTML `ci.url` `safeCiUrl` parity with `--details` summary: Messages
  `meta.ci.url` cases in `http:`/`https:` safe URLs, `https://user:pass@...`,
  `http://user@...`, `javascript:`, `ftp:`, `file:`, malformed URLs and URLs
  with raw `\t`/`\n`/`\r`/`\u0000`/`\u2028` characters — for each assert HTML
  header and Details (`ciHeaderMarkup`/`ciDetailRows` via `renderHtml`) match
  `summarizeReport(..., { details: true }).environment?.ci?.url` presence and
  exact `href`; rejected URL never appears in `href` or visible link text;
  when `ci.name` is absent and URL rejected, CI name row is omitted while safe
  revision/branch/tag still render; when `ci.name` is present and URL rejected,
  `ci.name` renders as plain escaped text (not an anchor); safe `ci.name` +
  safe `ci.url` links with `rel="noopener noreferrer"`; first raw non-empty
  CI block freeze with unsafe `url` is never replaced by a later valid CI
  block's URL. Safe fixtures (`ci-full.ndjson`, `ci-url-only.ndjson`) keep
  current HTML links unchanged and `ci-unsafe.ndjson` keeps `Unsafe CI` plain
  text (also verify `ci-unsafe.ndjson` default HTML bytes unchanged — it only
  had `javascript:alert(1)` which already was not linked). Explicitly listed
  past-test update (NOT a forbidden past-test edit/weakening): update
  `test/summary-details.test.ts:1642` in 29.1 from
  `expect(model.environment?.ci?.url).toBe('javascript:alert(1)')` to expect
  the unsafe URL omitted/rejected (`model.environment?.ci?.url` `undefined`;
  do NOT assert that `model.environment` lacks property `ci`, because the
  fixture's `git.remote` survives as internal model `ci` while summary `ci`
  is omitted), while keeping its assertions that the
  first CI block still freezes/wins and `Second CI` and `second.example.com`
  never leak (`:1638-1639`, `:1643`). This intentional expected-value change
  fails Red before the model fix.
  (b) Shared definition `source`: Messages with ambiguous `stepDefinition`
  URIs that are clean relative (`features/ambiguous.ts` line `12`), absolute/
  home-bearing (`file:///home/<user>/...` or drive URI, positive safe integer
  line), line `0`/negative/fractional (`1.5`)/non-safe-integer (`1e20`)/missing,
  and home-only URI yielding empty `displayUri` — assert model
  `ReportStep.definitions[].source`, default summary
  `steps[].definitions[].source` (fact: `src/summary.ts:474-505` emits
  `definitions` for ambiguous steps in the default summary, NOT
  `--details`-only; `src/report/model.ts` still builds `definitions` for all
  `stepDefinitionIds` while summary selects ambiguous-only — preserve both
  emission rules and never change when `definitions` appears), HTML
  `.definitionSource` text and `data-search` all show the exact same
  `${displayUri(uri)}:${line}` (positive safe integer line) or bare
  `displayUri(uri)` (omitted when the display URI is empty), with each
  surface keeping its existing definition-list trigger (test on an ambiguous
  step carrying `stepDefinitionIds` so both model and summary include
  `definitions`), never `uri:line` with un-canonicalized user path and never
  double-colon or double-encoded `displayUri("uri:line")` output; default
  report hash `79bfda0b…`, `minimal.html`/`attachments-presentation.html`
  goldens and default summary bytes stay unchanged.
  (c) Legacy malformed-shape matrix in `src/input/legacy.ts` via both
  `parseLegacyJson`/`parseLegacyValue` and spawned CLI (`--out <temp>` and
  multi-output flags such as `--json --out <temp> --manifest <temp>`):
  invalid `arguments` entries (`7`, `true`, `null`, `[]` as entry, `'str'`,
  `{ content: 1 }`, `{ content: true }`, `{ content: null }`, `{ content: [] }`,
  `{ content: { a: 1 } }`), invalid camelCase record `docString`
  (`{ content: 1 }`, `{ value: true }`, `{ content: null }`, `{ value: [] }`),
  non-string `step.keyword` (`5`, `{}`, `['Given']`) — assert every failure
  throws an Error whose message starts with exact prefix
  `"Invalid legacy JSON in <source>: "` (colon + space, where `<source>` is
  the passed source name), names the field token
  `arguments`/`docString`/`keyword`, never contains `TypeError:` or
  `is not a function`; CLI exits `1` with empty stdout and non-empty stderr
  starting with exact `"Invalid legacy JSON in <source>: "` (colon + space),
  containing no `"TypeError:"` text, and `ENOENT` on every requested output
  path (HTML, JSON sidecar/manifest etc.). Non-string `element.keyword` gets
  a clean `<where>.keyword must be a string.` message with the exact
  `"Invalid legacy JSON in <source>: "` prefix; non-string `element.type`
  (e.g. `type: 5`, reaching `toLowerCase` in `mapLegacy`) goes through the
  clean catch stripping leading `TypeError:` so its thrown message and CLI
  stderr still start with `"Invalid legacy JSON in <source>: "` and contain
  no `TypeError:` text. Existing `test/legacy.test.ts:741-742` `Invalid
  legacy JSON` pins stay green. Valid controls pass unchanged: omitted
  `arguments`, `[]`, `[{}]` (a non-null, non-array object per `isRecord`:
  `value !== null && typeof value === 'object' && !Array.isArray(value)`),
  `[{ content: 'a' }]`, data-table `arguments: [{ rows: [{ cells: ['a'] }] }]`
  (note array entry `[]` in `arguments` is invalid while `{}` is valid),
  camelCase `docString` string or `{ content: 'x' }` / `{ value: 'y' }` /
  `{ content: 'x', value: '' }`, `keyword` omitted or `null` or `'Given '`,
  snake_case `doc_string` (fixture shape with `value`/`content_type` from
  `test/fixtures/legacy/cucumber-jvm-hook-output.json`) not rejected and left
  as pre-existing unread adapter behavior, and a legacy step with a base64
  PNG `embeddings` screenshot (assert screenshot attachment count/embedding
  parity unchanged). Keep S22 parser-property tests green (deterministic
  `Invalid legacy JSON` prefix, no crashes, no weakening).
  (d) Dependency and Dependabot pin Reds (deterministic Red before bump):
  `package.json` `dependencies['markdown-it'] === '^15.2.1'`,
  `package-lock.json` `packages[''].dependencies['markdown-it'] === '^15.2.1'`,
  `packages['node_modules/markdown-it'].version === '15.2.1'` and lockfile
  `resolved` present plus `integrity` equal to the verified upstream 15.2.1
  integrity (`sha512-PCYTS+RkUhupN3irJZ6xM2abuE0cBdG+Ppyxf+UTOd6t5m4zCS+iBcy2tkOSPmSxcpYRR7VvdIKP1HIf23GbrQ==`
  — re-verify via `npm view markdown-it@15.2.1 integrity` before pinning,
  never blind; installed `node_modules` 15.2.1/integrity equality is checked
  in 29.2 evidence). Update existing range pins in
  `test/build-parity.test.ts` and `test/report-surfaces.test.ts` to
  `'^15.2.1'` (these fail before the bump — record exact failures in
  `red-run-s28.md`); Dependabot test in `test/workflow-config.test.ts`
  asserting npm entry `ignore` contains `playwright` and `@playwright/test`
  ONLY (no `playwright-core` entry) with `versions` `[">=1.66.0 <2.0.0"]`,
  github-actions entry has no Playwright ignore, `playwright` dev `^1.65.0`,
  `@playwright/test` dev `^1.64.1` and `playwright-core` peer `^1.65.0`
  unchanged and lockfile Playwright packages `1.65.x` (fails before `ignore`
  added).
  (e) ReDoS and output-safety acceptance guard (may pass on both 15.2.0 and
  15.2.1; recorded as guard, NOT relied on for Red): nested image/bracket
  descriptions (`'!['.repeat(10_000) + 'a'.repeat(50) + ']'.repeat(10_000)`,
  `'['.repeat(10_000) + 'x\n'.repeat(2_000) + ']'.repeat(10_000)`, bounded
  shortcut-reference pattern `'!['.repeat(50) + '['.repeat(49) +
  'a\n'.repeat(20_000) + ']'.repeat(49) + '](u)'.repeat(50) + '\n\n[a]: /'`)
  rendered via `renderDescription` and/or `renderReport` on a Messages
  feature description complete within `< 5_000` ms wall time each (Vitest
  timeout 10,000 ms) and produce bounded output with image destinations
  never emitted as `<img`/`src=` (alt text only via the markdown renderer),
  no raw `<script>` from description markup, escaping intact. 29.1 Red does
  NOT assert before/after build measurements or byte-identity checks: the
  `markdown-it` bump-alone 0 B bundle-delta build measurement,
  `THIRD-PARTY-NOTICES.md`/`src/render/third-party-notice.ts` and public
  `dist/index.d.ts`/compat `.d.ts`/`.d.cts` byte-identity verification move
  OUT of Red into 29.2 implementation evidence (`s28-evidence.md`) and the
  29.4 gate.
  Record exact failing test names and counts in `red-run-s28.md` and commit
  Red separately (`test(s28): add failing pre-tag hardening tests (#38)`).
  Done (2026-12-24): Red recorded in `red-run-s28.md` (94 failed / 259 passed /
  0 skipped of 353 targeted tests: 91 new acceptance/pin failures including
  Dependabot, 3 intentional pre-existing pin failures, 32 new guards passing,
  existing `legacy.test.ts` 44/44 and S22 property tests 9/9 green; local
  commit `fff51794a3ff5af0a455c31449bd96ae322f0632` (`fff5179`)).

- [x] 29.2 Implementer (code, dependency, report/parity pins, docs): make all
  29.1 tests green without weakening, deleting or skipping them (including
  the intentional `test/summary-details.test.ts:1642` expected-value update
  — never revert it to `javascript:alert(1)`):
  (a) export `safeCiUrl` from internal `src/report/index-run.ts` with the exact
  current summary rule (`src/summary.ts` imports it and deletes its private
  copy; NOT exported from `src/index.ts`); track frozen raw `meta.ci.url` in
  `src/report/model.ts` and set `ReportEnvironment.ci.url` via `safeCiUrl`
  (omitting unsafe URLs, keeping first raw non-empty CI block freeze);
  `src/render/ci.ts` `ciNameMarkup` uses `safeCiUrl(ci?.url)` for `href` and
  `ci?.name || href` for label (`''` when neither exists, so the CI name row is
  omitted and a rejected URL never appears in `href` or visible text, while
  `ci.name` renders as plain escaped text) with `rel="noopener noreferrer"`
  and `escapeHtml`; `safeHttpUrl` in `src/render/format.ts` unchanged;
  `CLIENT_SCRIPT` and `REPORT_CSS` unchanged and verified byte-identical.
  This makes the updated `test/summary-details.test.ts:1642` pass with the
  URL omitted/`undefined` while model `ci` remains present with `remote`
  (summary `ci` stays omitted), first block still frozen and no `Second CI`
  leak.
  (b) add `definitionSourceOf` export in `src/report/index-run.ts`
  (`displayUri(uri)` once + `:${line}` only for `positiveInteger(line)`
  (`Number.isSafeInteger(line) && line > 0`), else bare `display` or
  `undefined` when empty; `displayUri` never called on an assembled
  `uri:line`) and use it in both `src/report/model.ts` (all
  `stepDefinitionIds` selection unchanged) and `src/summary.ts` (ambiguous-only
  `definitions` in default summary unchanged); `src/render/steps.ts`
  (`escapeHtml(definition.source)`) and `src/render/scenarios.ts`
  `data-search` (`(definition.source ?? '').slice(0, SEARCH_MESSAGE_LIMIT)`)
  consume `definition.source` directly without `displayUri(definition.source)`.
  (c) `src/input/legacy.ts` `validateStep`/`validateLegacyFeatures`: require
  each `arguments` entry to satisfy `isRecord` (exact predicate `value !==
  null && typeof value === 'object' && !Array.isArray(value)` — a non-null,
  non-array object, so `[]` entry rejected, `{}` valid) else
  `${where}.arguments entries must be objects.`; non-string defined
  `arguments` `content` (`${where}.arguments content must be a string.`),
  non-string defined camelCase record `docString.content`/`value`
  (`${where}.docString.content must be a string.` / `.value must be a
  string.`); snake_case `doc_string` is NOT read by the adapter and NOT
  rejected by S28. `keyword` (step and element) must be a string when
  present and non-null (`!== undefined && !== null`; omitted/`null` valid):
  non-string `step.keyword` `${where}.keyword must be a string.` and
  non-string `element.keyword` clean `${where}.keyword must be a string.` via
  `invalidLegacy` (keeping `test/legacy.test.ts:741` green). Clean
  `parseLegacyValue` catch: rethrow errors already starting with
  `Invalid legacy JSON in ${source}: ` unchanged; otherwise strip leading
  `TypeError:`/`RangeError:`/`ReferenceError:` via
  `/^(?:TypeError|RangeError|ReferenceError):\s*/` before
  `invalidLegacy(source, ...)` so non-string `element.type` `toLowerCase`
  failures also produce exact `"Invalid legacy JSON in <source>: "` (colon
  + space) with no `TypeError:` text (`test/legacy.test.ts:742` green). Do
  not touch `mapDocString` or `embeddings`/attachment mapping beyond validation.
  (d) bump `markdown-it` `^15.2.0` -> `^15.2.1` via `npm install
  markdown-it@^15.2.1 --save` (verify `package.json` exact range `'^15.2.1'`,
  lockfile root range, `resolved`/`integrity` matching upstream 15.2.1
  integrity, version `15.2.1`, installed `node_modules` 15.2.1 + matching
  integrity, transitive deps `linkify-it` etc. unchanged or documented,
  `npm audit` total 0). Bundle measurement and parity budgets: measure
  `markdown-it` bump alone on unchanged `src/` (build before vs after the
  dependency bump, or code pre-bump vs post-bump) and record the exact **0 B**
  delta evidence in `s28-evidence.md` (implementation evidence, not 29.1 Red).
  Final S28 `dist/cli.js` and `dist/index.js` measured sizes must be
  `<= 502,583` B and `<= 427,294` B — hard non-regression byte bounds, never
  exceeded. By the S20-B parity rule set `parity.json` `preChangeBytes` to
  the measured final S28 sizes (here `preChangeBytes` is the recorded
  current-build size: `build-parity.test.ts:219` asserts
  `preChangeBytes === measuredSize`) and `ceilingBytes` to
  `floor(preChangeBytes * 1.02)` (derived +2% ceiling, distinct from the
  fixed 502,583/427,294 B hard non-regression bounds), and set
  `expectedPreChangeBytes` in `test/build-parity.test.ts` (:208-213) to those
  same measured final S28 `dist/cli.js`/`dist/index.js` sizes. Compat
  `preChangeBytes` (`18,696`/`300`) and ceilings (`19,069`/`306`) unchanged.
  Declarations: export `safeCiUrl` and `definitionSourceOf` from internal
  `src/report/index-run.ts` ONLY (never `src/index.ts`): only
  `dist/report/index-run.d.ts` changes among the 74 declarations. Re-pin
  `parity.json` `declarationHashes['dist/report/index-run.d.ts']` and
  `declarationManifest.sha256`, `EXPECTED_MANIFEST_SHA256` in
  `test/build-parity.test.ts`, and the manifest-prefix regex
  `/^9ed211e5/` in `test/display-uri-hardening-s9.test.ts` to
  `/^<new8>/` from the new measured manifest SHA (`/^24047463/`
  `dist/display-path.d.ts` pin unchanged; `declarationCount` 74,
  `distEntries` 81, `tarballEntries` 100 unchanged). Public `dist/index.d.ts`
  and compat `.d.ts`/`.d.cts` hashes (`EXPECTED_PUBLIC_HASHES`) stay
  byte-identical — verify after build and record hashes in `s28-evidence.md`.
  Compat bundles (`dist/compat/cucumber-html-reporter.js` 18,696 B and `.cjs`
  300 B), `CLIENT_SCRIPT`, `REPORT_CSS` and `THIRD-PARTY-NOTICES.md` (plus
  `src/render/third-party-notice.ts`) verified byte-identical — record in
  `s28-evidence.md` (and confirm at 29.4 gate). Check `parity.json`
  `report.sha256` after build/`parity:update`: re-pin only if actually
  changed by the measured build, else revert to `79bfda0b…` so it stays
  byte-identical (`minimal.html`/`attachments-presentation.html` goldens
  unchanged; re-pin only a fixture proved affected with reason recorded).
  (e) `docs/AGENT-INTERFACE.md` updates + verification evidence:
  - `definitions[].source` rule (`:1626-1629`): state the shared
    `definitionSourceOf` formatter rule — positive safe integer line ->
    `${displayUri(uri)}:${line}`, else bare `displayUri(uri)` (omitted when
    the display URI is empty), used identically by model
    `ReportStep.definitions[].source`, HTML `.definitionSource`/`data-search`
    and summary `steps[].definitions[].source` (`steps[].suggestions`
    wording preserved). KEEP the literal substring `${displayUri(uri)}:${line}`
    and the phrase `omitted when the display URI is empty` because
    `test/display-uri-docs-s9.test.ts:82-83` pins both.
  - CI bullet (`:1643-1649`): state only a credential-free absolute `http(s)`
    URL without raw control/line-break characters becomes an HTML link or
    `--details` `environment.ci.url`; a rejected URL never appears in `href`
    or visible text; `ci.name` renders as plain escaped text; with neither
    name nor safe URL the CI row is omitted; CI Markdown and manifest carry
    no `ci.url` field. Keep first raw non-empty CI freeze sentences,
    `schemaVersion` 2 and default-summary CI omission (`:1754-1758` already
    consistent with the shared `safeCiUrl` rule — verify).
  Record measurements and all byte-identity checks in `s28-evidence.md`.
  Input-adapter and report-shell rows 1–5 smoke (built CLI with reused pinned
  host inputs per `docs/DROP-IN-VALIDATION.md`, recording whether outputs
  are byte-identical to S20-C host outputs or differ only for hostile
  `ci.url`/definition shapes, or written approved exception) and record the
  S28 host-row entry in `docs/DROP-IN-VALIDATION.md` plus browser gate
  `npm run test:e2e` (report-level HTML change). Run
  `npx vitest run test/summary-details.test.ts test/legacy.test.ts test/display-uri-docs-s9.test.ts`
  green.
  Done (2026-12-24): implemented in local commits `005616e` (src + parity pins)
  and `1c91553` (`markdown-it` 15.2.1 + Dependabot ignore; docs/evidence in
  `daaa239`); all 29.1 Red failures fixed without weakening/deleting/skipping
  any Red test (`summary-details.test.ts:1642` stays the updated expectation);
  shared internal `safeCiUrl`/`definitionSourceOf` exports, model `ci.url` on
  the frozen raw URL, `steps`/`scenarios` direct `definition.source`, legacy
  `arguments`/`docString`/`keyword` validation and clean catch, `load.ts`
  private source-label `WeakMap` (exported `ResolvedInputFile` shape
  unchanged), `markdown-it` bump-alone 0 B delta evidence, only
  `dist/report/index-run.d.ts` changed among 74 declarations, public hashes
  byte-identical, final bundles 494,975 B / 421,162 B <= 502,583 / 427,294 B,
  `parity.json` + manifest prefix pins re-pinned; `npm run check` 195 files /
  4,150 passed / 64 skipped, full `npm run test:e2e` 721 passed / 20 skipped /
  0 failed, `npm run package:check` 100 entries, `npm audit` 0, strict OpenSpec
  valid, host rows 1–5 smoke passed (reused pinned inputs; suites/Maven/Docker
  not re-invoked; details in `s28-evidence.md` and
  `docs/DROP-IN-VALIDATION.md`). Reviews pending (SCR, CR, DAR, STR, SEC, PCA —
  task 29.4).

- [x] 29.3 Docs, backlog, Dependabot and issue #38 prep (no GitHub mutations):
  - `.github/dependabot.yml`: add npm-only `ignore` entries for `playwright`
    and `@playwright/test` ONLY with `versions: [">=1.66.0 <2.0.0"]` (no
    `playwright-core` ignore, github-actions entry untouched); keep 7-day
    cooldowns and github-actions entry structure; verify `playwright` dev
    `^1.65.0`, `@playwright/test` dev `^1.64.1` and `playwright-core` peer
    `^1.65.0` manifest ranges unchanged and lockfile Playwright versions
    still `1.65.x`; run `test/workflow-config.test.ts`,
    `test/tooling-config.test.ts` and `test/package-pdf.test.ts`.
  - Verification checklist — these historical annotations are ALREADY
    APPLIED in the S28 contract addition: verify presence and accuracy, do
    NOT duplicate or double-annotate:
    - [x] `tasks.md` annotations present and accurate: top maintained status
      (`:13-16` area mirrors proposal maintained status: S20 21.1–21.4 done
      incl. 21.3 on `a32fd56` with CI `51439630530` green, S28 §29 added and
      awaiting PIR/DXR + maintainer S28 spec approval, only S20 21.5 open
      after release; does not claim all user approvals are closed while S28 spec approval is pending); `:307`
      area (`tasks.md:311-312`) S4 `4.3` pending note marked `[historical
      time-of-implementation note from S4 4.2; 4.3 completed below]`;
      `:2263` area (`tasks.md:2266-2270`) `enabled: false` marked historical
      approval-date snapshot enabled 2026-12-23; end-of-28.2 note
      (`tasks.md:3659-3663`) `S20 remains open/unimplemented` marked
      historical S27 closeout superseded by `a32fd56` with only 21.5 open.
    - [x] `s27-evidence.md:15-18` S20 status marked historical S27 closeout
      note (21.3 done on `a32fd56`, only 21.5 plus pre-tag S28).
    - [x] `proposal.md` and `design.md` maintained status lines and D11/S20
      historical `enabled: false` 2026-12-22 snapshots marked historical
      (maintained status reflects `enabled: true` executed 2026-12-23 and
      S28 PIR/DXR + spec approval pending).
    - [x] `s20-audit-evidence.md` under `## Action items` (`:148-159`) has the
      single `Superseded (2026-12-23, later user-approved dispositions)` note
      stating the 12 golden-fixture dismissals (`used in tests`) and stale
      #3/#6 dismissals (`false positive`, fixed in advanced CodeQL) were
      user-approved and executed on 2026-12-23 with individual read-back and
      fresh `state=open` GET = **0 CodeQL open and 10 Scorecard open (10
      total)**, commit `726faed`, with the 21:02:26Z snapshot bullet kept.
    - [x] Run `npx vitest run test/featureless-messages-docs-s8.test.ts test/display-uri-docs-s9.test.ts test/email-errors-docs-s16.test.ts`
      to prove pinned doc strings survive. (Verified passing: 3 files, 27
      tests passed; historical annotation locations checked and present.)
  - Verify the 29.2 `docs/AGENT-INTERFACE.md` updates are present and
    accurate: `:1626-1629` `definitions[].source` states the shared positive
    safe integer `${displayUri(uri)}:${line}` / bare `displayUri(uri)` rule
    (literal `${displayUri(uri)}:${line}` substring and `omitted when the
    display URI is empty` phrase intact for
    `test/display-uri-docs-s9.test.ts:82-83`) used identically by model, HTML
    `.definitionSource`/`data-search` and summary; `:1643-1649` CI bullet
    states the shared credential-free http(s) URL rule, rejected URL never in
    `href`/visible text, plain escaped `ci.name`, CI row omitted with neither
    name nor safe URL, and no `ci.url` in CI Markdown or manifest.
  - Scorecard reasons accuracy in `SECURITY.md` (~:223-229),
    `docs/BACKLOG.md` (~:1637-1639 and concise note on B-073 Scorecard mention
    so B-073's blanket claim is not left unqualified as current) and
    `docs/CHANGELOG.md` (~:386-388): only #37 (`BranchProtectionID`) is due to
    unprotected `main`; #38–#43 (`PinnedDependenciesID` ×6) are `npmCommand`
    findings (`npm ci`/`npm install`/`npm pack`/`npm sbom` without an npm
    package integrity hash in Scorecard's model — not unpinned action SHAs);
    #45 (`MaintainedID`) repo younger than 90 days; #46 (`CodeReviewID`) no
    reviewed/approved PR changesets (solo maintainer workflow); #47
    (`CIIBestPracticesID`) no OpenSSF Best Practices badge. Keep all 10
    documented as expected/accepted open for 0.9.0. Keep historical S20-B
    snapshot entries labeled historical. Note `SECURITY.md` is packed, so run
    `npm run package:check` and record the new packed tarball size/SHA-256 and
    entry count (100) in `s28-evidence.md`, plus a dated note in
    `docs/DROP-IN-VALIDATION.md` S20 block (or `s20-host-evidence.md` appendix)
    that post-S20-C documentation/S28 commits changed packed bytes (and any
    S28 code fixes) so the final tag candidate tarball is re-verified/re-
    recorded in S28 and at tag preparation, never claiming `3260c036…` for the
    S28 tree. Add a concise `docs/CHANGELOG.md` 0.9.0 Fixed/Security bullet for
    S28 (HTML `ci.url` credential/URL safety parity, canonical definition
    source, legacy argument/docString shape validation, `markdown-it`
    15.2.1 ReDoS security patch).
  - `docs/BACKLOG.md`:
    - **B-018 collision:** rename open-table row `docs/BACKLOG.md:43` ID from `B-018`
      to `B-098`, and label `docs/BACKLOG.md:1186` `**B-098 CR-only message text**`
      with archive-origin note `(originally logged as B-018 in the archived
      benchmark change)` (replace `- **CR-only message text.**` with `- **B-098
      CR-only message text** (originally logged as B-018 in the archived benchmark
      change).`, keeping the rest of the bullet body and trigger unchanged). Before
      editing, verify `git grep -n "B-098" -- docs/ test/ src/ openspec/specs/`
      returns 0 hits (scoped paths exclude this change contract, which already
      names `B-098`). Leave frozen `openspec/changes/archive/**` untouched.
    - B-018 (`:1207`): state the legacy argument/docString/keyword shape
      validation part is `targeted in S28 (proposal/tasks §29)` with code
      reference `src/input/legacy.ts` `validateStep` (coordinator/implementer
      replaces `targeted` with the final S28 commit SHA once committed in
      29.4), and keep explicit remaining trigger for residual unvalidated
      step fields not covered by S28 (`name`/`line` types, custom table cell
      payloads) so nothing is silently marked resolved.
    - B-001/B-002: `not yet released` -> `released in 0.4.0`; B-007: `The
      change remains active for the archive pass.` -> archived in
      `2026-11-20-add-history-trends` on 2026-11-20 (verify archive folder);
      B-079: update `427 lines` to measured current `src/cli/plan.ts` line
      count (~610 lines) and phrase the old 430-line soft budget historically;
      B-035 stays as non-goal residual with its existing trigger (no move).
    - Add `## Post-0.9.0 governance and structure decisions (2026-12-23)`
      section immediately before `## Ideas (not scheduled)` (outside the
      `## Decisions`..`## Review follow-ups` slice read by
      `test/display-uri-docs-s9.test.ts`) recording:
      (a) user-approved post-0.9.0 AGENTS.md size review triggers and
      deterministic `npm run hygiene` ratchet: `src` soft 600 / hard 900,
      unit tests soft 800 / hard 1200, e2e soft 600 / hard 1000, helpers soft
      400 / hard 600; no new root files in `test/` or `src/` beyond approved
      entries, no new files over hard limit, existing over-hard-limit
      allowlist can only shrink, generated files and `test/fixtures/**`
      exempt; KISS/DRY/SOLID/YAGNI and split-by-seam-not-by-line-count (deep
      modules); mandatory maintainer approval plus written alternatives
      analysis for EVERY new runtime AND dev dependency;
      (b) user chose ONE combined post-0.9.0 structure release (instead of
      two separate releases) combining test reorganization (`test/` domain
      folders mirroring `src/`, helpers to `test/helpers/`, mega test/helper
      splits) and `src/` domain layout + internal splits (`playwright.ts`,
      `display-path.ts`, `model`/`summary` dedup, lean `cli/plan.ts`/
      `execute.ts`/`ci.ts`, `workflow` scanner test consolidation), explicitly
      gated on its own OpenSpec proposal + PIR/DXR + maintainer spec approval
      before any code, with public `index.d.ts`/compat declarations
      byte-identical and `report-client.ts` left alone unless separately
      approved;
      (c) OpenSpec archive task for `ci-gate-agent-model`: before archiving,
      decouple/rewrite docs tests hardcoding `openspec/changes/ci-gate-agent-model/...`
      paths (`test/featureless-messages-docs-s8.test.ts`,
      `test/display-uri-docs-s9.test.ts`, `test/email-errors-docs-s16.test.ts`,
      plus any `git grep -n "openspec/changes/ci-gate-agent-model" -- test`
      matches) to point at stable public specs/docs or archived locations so
      `npm test` stays green after archive. Also add the matching archive
      checklist bullet into the S20 post-release/21.5 notes in `tasks.md`
      without touching completed 21.3 checkboxes.
  Done (2026-12-24): Dependabot ignore for Playwright `>=1.66.0 <2.0.0`
  (`playwright`/`@playwright/test` only, formatted) in `1c91553`;
  `docs/BACKLOG.md` B-018 -> B-098 collision fix, B-018 legacy-shape
  resolution (`005616e`) with residual trigger, B-001/B-002/B-007/B-079
  cleanups, post-0.9.0 governance/structure decisions section and archive-time
  docs-test decoupling trigger; `SECURITY.md`/BACKLOG/CHANGELOG per-check
  Scorecard reasons; CHANGELOG S28 Fixed/Security/Dependabot bullets;
  `docs/DROP-IN-VALIDATION.md` S28 host-row entry + packed-bytes note;
  historical annotations verified; docs pin tests green; evidence in
  `s28-evidence.md` and commit refs above (code `005616e`, deps `1c91553`,
  docs `daaa239`); workers made no GitHub mutation (coordinator updated #38
  body on GitHub 2026-12-23 and records S28 closeout after CI).

- [x] 29.4 Gate, blind reviews, commit and #38 handoff: run the repo gate
  formatting check `npm run format:check` (note `.oxfmtrc.json` ignores
  `*.md` and `openspec`, so manual `oxfmt` runs exclude markdown/OpenSpec)
  and the full gate: `npm run hygiene`, `npm run check`
  (including `i18n:check`, typecheck, oxlint, knip, `format:check`, build and
  coverage tests), `npm run build`, `npm run package:check` (100 entries;
  publint/attw), `npm audit` (0 vulnerabilities), `npm run test:e2e`
  (Chromium/Firefox/WebKit local; record host result and CI result after push)
  and `npx openspec validate ci-gate-agent-model --strict` (exit 0, zero
  warnings). Gate re-verifies the byte-identity/build checks moved out of 29.1
  Red: `markdown-it` bump-alone 0 B delta evidence recorded, `THIRD-PARTY-NOTICES.md`
  and `CLIENT_SCRIPT`/`REPORT_CSS` and compat bundles unchanged, public
  `dist/index.d.ts` and compat `.d.ts`/`.d.cts` hashes equal to
  `EXPECTED_PUBLIC_HASHES`, and final `dist/cli.js`/`dist/index.js` sizes
  `<= 502,583`/`<= 427,294` B. Record S28 evidence and exact final hashes/bundle sizes/host
  results in `s28-evidence.md` and `docs/DROP-IN-VALIDATION.md` S28 entry.
  Spawn blind reviewers in one parallel batch: **SCR, CR, DAR, STR, SEC, PCA**
  (per AGENTS.md reviewers are independent blind agents; a failing review
  spawns a separate fixer, then re-run gate and affected reviewers; no finding
  dropped silently). Once reviews and gate pass, commit S28 with a
  conventional prefix referencing #38 and the change (never commit with a
  `Co-authored-by` trailer; run `npm run hygiene` before committing). Update
  `docs/BACKLOG.md` B-018 note with the actual S28 commit SHA and mark 29.1–29.4
  `[x]` in a final bookkeeping commit if kept separate. Hand off to the
  coordinator to push (per repo commit/push rule), verify GitHub CI green on
  the pushed S28 commit and run the coordinator-only `gh` step to update
  meta-issue **#38** body/checklist (workers prepare the exact proposed
  checklist/diff text in `s28-evidence.md` only; workers never run `gh issue
  edit`). Only after S28 is green/reviewed on `main` (and refreshed packed
  candidate verification recorded) does the coordinator present 0.9.0 for
  the user's explicit per-version release approval; 21.5 runs strictly after
  that approval.
  Done (2026-12-24, local closeout; coordinator updates post-push CI status):
  full local gate green (`npm run check` 195 files/4,150 passed/64 skipped,
  `test:e2e` 721/20/0 across three engines, `package:check` 100 entries,
  `npm audit` 0, OpenSpec strict valid, hygiene ok; re-verified after the
  docs-only closeout edit). All six blind reviews PASS: SCR, CR, SEC, STR and
  PCA PASS on `b99d68b`/`1331f86`; initial DAR FAIL fixed in `1331f86` and DAR
  re-review PASS. Non-blocking residuals recorded with triggers in
  `s28-evidence.md` (Dependabot ignore security-update caveat documented in
  `docs/BACKLOG.md` Playwright pin paragraph). Packed-tarball five-row host
  verification on `1331f86` with npm 12.2.3 (`883,930 B`, 100 entries, SHA-256
  `e64ee8dc2ac07dc49cdb5cdbd9227214d6d6af653a09330f30651e496c88d729`) ALL 5
  ROWS PASS with HTML and summaries byte-identical to S20-C/S28 built and
  installed `markdown-it` 15.2.1 verified (full details in `s28-evidence.md`).
  Coordinator pushes all local commits once and updates #38 S28 status plus
  CI run IDs after GitHub CI/CodeQL complete; 21.5 and tag/stage/publish stay
  gated on explicit user 0.9.0 approval. Post-closeout update (2026-12-24):
  pushed through `045cf60`, pre-tag CI run `51490234198` all 9 jobs `success`
  (incl. `e2e-macos`), maintainer approved 0.9.0 and release completed;
  see task 21.5 for full release and live verification evidence.

- [x] 29.5 Gate-fixer: replace the quantified trailing-separator regex in
  `rootPattern` (`src/input/playwright.ts:663`, CodeQL #102
  `js/polynomial-redos`, high) with linear character iteration preserving the
  exact stripped-root semantics and zero report byte changes; make
  `test/root-pattern-redos-s28.test.ts` green without weakening its Red static
  guard or boundary guards; rerun the full gate and record the result. Red
  evidence 2026-12-24: `red-run-s28-codeql.md`; also tracked in
  `s28-evidence.md`.
  Done (2026-12-24): Red `28c81ad` (1 failed / 63 passed) fixed in Commit 1
  `97a2f2445baae0652ba6851c5918a151e674893c` with the linear trailing
  `/`/`\` scan; Red test untouched. `dist/cli.js` 495,084 B (ceiling 504,985
  B) and `dist/index.js` 421,271 B (ceiling 429,696 B), declaration manifest
  `bb66aef7…` and report hash `79bfda0b…` unchanged. Full local gate green
  (`npm run check` 196 files / 4,155 passed / 64 skipped, `test:e2e` 721/20/0
  across three engines, `package:check` 100 entries, host-npm pack 884,259 B /
  `d03c7f02…`, `npm audit` 0, OpenSpec strict valid, hygiene ok); host rows 1–5
  byte-identical to S20-C/S28. 29.5 blind reviews BOTH PASS (CR/SEC/STR PASS
  and SCR/DAR/PCA PASS on `97a2f24`/`ebcc541`/`f59dd96`; 87,381 exhaustive root
  combinations had 0 mismatches, 200k trailing separators ~0.53 ms); follow-up
  `f59dd96` reverted the transient `.oxlintrc.json` override to one inline
  suppression without changing any Red assertion; npm 12.2.3 and 10.8.2 packs
  both 884,259 B / SHA-256 `d03c7f02fe8316229dd3f382acfec11c4b7f0526b7d15cfec676d1cae0618503`
  (100 entries). Post-push CI and CodeQL #102 closure verified by coordinator.

- [x] 29.6 TDD-Red: write failing acceptance/edge tests from the approved
  source-map tarball exclusion contract (ADDED `Publish runtime bundles and
  declarations without source maps`; MODIFIED `Keep the tarball set, bin and
  exports unchanged`, `Prove build parity with tests and budgets`; updated
  parser-property/gallery entry counts). Maintainer scope approval already
  given 2026-12-24 via explicit card answers `slim-tarball-timing` ("In 0.9.0
  entfernen") and `maps-debug-asset` ("einfach weglassen"); the focused PIR/DXR
  on this 29.6/29.7 addition runs before TDD-Red and the coordinator records
  PASS in these task notes before 29.6 starts. Write no production code, config
  or docs. Red tests:
  - `test/package-manifest.test.ts` (or existing package-check unit tests):
    add a direct `verifyPackList` unit test rejecting packed `.map` entries
    (`package/dist/cli.js.map`, `dist/index.js.map`,
    `dist/compat/cucumber-html-reporter.js.map`) with an explicit error naming
    the path while accepting the 97-entry/78-`dist` list; pin real
    `package.json` `files` leading positive globs `dist/**/*.js`,
    `dist/**/*.cjs`, `dist/**/*.d.ts`, `dist/**/*.d.cts` with no `dist` entry
    and no `.map` pattern.
  - `test/build-parity.test.ts:185,187` `tarballEntries` length 100 -> 97;
    update the packed `dist/` comparison (lines 189-190) to
    `fixture.distEntries.filter((file) => !file.endsWith('.map'))` (78
    entries) while `distEntries` stays 81 and the non-`dist/` count 19 stays;
    keep `EXPECTED_JS_BUNDLES`, `EXPECTED_SOURCE_MAPS`, 74 declarations/hashes/
    manifest, bundle sizes/ceilings and report hash pins unchanged.
  - `test/build-parity.test.ts:584-604` (`pkg.files` literal pin at ~:585) and
    test title at ~:559: change `pkg.files` expectation to the four positive
    dist globs first (`dist/**/*.js`, `dist/**/*.cjs`, `dist/**/*.d.ts`,
    `dist/**/*.d.cts`) followed by the unchanged 18 non-`dist` entries
    (no bare `'dist'` entry; adjust title wording from `files` unchanged to
    `files` positive dist globs). This also fails Red before 29.7.
  - `test/compat-cjs.test.ts:350-370`: `toHaveLength(100)` -> 97 and packed
    `dist/` count 81 -> 78; compare `files` to sorted
    `parityFixture.tarballEntries`, assert the 4 compat/index entry files stay
    packed and no `.map` is present; read lines 350-370 so the compat packed
    smoke stays intact.
  - `test/display-uri-hardening-s9.test.ts:1928`: `toHaveLength(100)` -> 97;
    keep manifest prefix `/^bb66aef7/`, display-path `/^24047463/`, report
    `/^79bfda0b/` and ceiling pins unchanged.
  - Grep all tests for `files`/`tarballEntries`/packed `100`/`81` occurrences
    (`test/package-pdf.test.ts` and `test/tooling-config.test.ts` checked: no
    packed-count pins) so no assertion is missed; local `dist` source-map and
    `sourceMappingURL` tests (`test/build-parity.test.ts:263-375`, etc.) stay
    unchanged.
  - Red must fail on the current tree (packed set still 100 with 3 maps,
    `files` starts `dist`, `verifyPackList` accepts maps) without weakening
    tests; record failing tests/counts in `red-run-s28-slim.md` and
    `s28-evidence.md`; run `npm run hygiene`; commit Red tests locally only
    (no push).
  Done (2026-12-24): PIR PASS and DXR PASS on 29.6/29.7 contract (recorded by
  coordinator 2026-12-24). Red commit
  `5feadca8fbecd00c6ede54b14a1f769b3bd43f74`
  `test(s28): add failing source-map tarball exclusion tests (#38)`;
  targeted 5-file run **6 failed / 414 passed of 420**, full record in
  `red-run-s28-slim.md`; hygiene ok; no production/config/docs touched.

- [x] 29.7 Implementer: make 29.6 Red green without deleting, skipping or
  weakening any Red assertion (add missing tests only); pure packaging change
  with zero runtime/report/declaration byte delta. Required:
  - `package.json`: replace `"dist"` in `files` with the four positive globs
    `"dist/**/*.js"`, `"dist/**/*.cjs"`, `"dist/**/*.d.ts"`,
    `"dist/**/*.d.cts"` keeping the other 18 listed root/docs entries; no
    package-lock edit expected (verify); keep `bin`/`exports`/`types`,
    dependencies and version unchanged.
  - `scripts/update-build-parity.mjs`: drop the `listedFiles`/`statSync`
    validation of `files` entries and compute `tarballEntries` from actual
    packed output (`npm pack --dry-run --json --ignore-scripts` with a temp
    `--pack-destination` directory, normalize npm 10 array/npm 12 object via
    `Object.values`, extract `files[].path`, strip an optional `package/`
    prefix, sort/dedupe with `compareStrings`, confirm `package.json` is
    included, fail clearly on pack failure/empty list/missing `package.json`);
    handle npm invocation like `package-check.mjs` (`npm_execpath` or require
    running through npm); `distEntries` still lists all 81 `dist/` files
    including the 3 maps; log 97 tarball entries.
  - `scripts/package-check.mjs`: add an explicit `verifyPackList` guard
    rejecting any packed `.map` path with a clear error naming the path; keep
    positive-glob classification (`path.matchesGlob`), required root/docs/entry
    files, forbidden prefixes and `publint --strict`/`attw`;
    `npm run package:check` must pass on 97 entries.
  - Re-run `npm run build` and refresh `test/fixtures/build/parity.json` via
    `npm run parity:update` only for `tarballEntries` (100 -> 97, removing the
    3 map paths; review diff: `distEntries` 81, 74 declarations/hashes,
    `declarationManifest.sha256` `bb66aef7…`, public declaration hashes,
    bundles `495,084`/`421,271` and compat `18,696`/`300`, report `79bfda0b…`
    stay byte-identical; revert any unintended diff).
  - `docs/CHANGELOG.md` `[0.9.0]`: update the existing S20 release-prep bullet
    that currently says `81 dist entries and 100 packed tarball entries` to
    state `81 local dist entries and 97 packed tarball entries (source maps
    excluded)` so the release section has no contradictory counts, and add a
    Changed bullet and concise Security
    note that the published npm tarball omits dev-only `dist/*.map` source
    maps (97 entries vs 100; ~416.6 kB vs 884,259 B, ~43% smaller than 0.8.0's
    736,314 B), local `npm run build` still emits the 3 maps and
    `//# sourceMappingURL=...` comments, and no separate GitHub Release
    source-map debug zip is published.
  - `docs/BACKLOG.md`: record the 2026-12-24 maintainer decision and rationale
    in the maintained S28/B-088 baseline notes (maps not needed by users or
    agents in the package; sources are public on GitHub; local build still
    emits them; no separate Release debug zip; 100 -> 97 entries, ~416.6 kB;
    cards `slim-tarball-timing` "In 0.9.0 entfernen" and `maps-debug-asset`
    "einfach weglassen") while keeping dated old 100-entry snapshots
    historical.
  - Living docs: grep `docs/AGENT-INTERFACE.md`, `docs/ARCHITECTURE.md` and
    `SECURITY.md` for current `100`/packed-entry claims (currently none;
    verify) and update only non-historical current-pack claims to 97 entries
    without source maps; leave dated historical host-evidence blocks in
    `docs/DROP-IN-VALIDATION.md`, `docs/BACKLOG.md` and `docs/CHANGELOG.md`
    historical (optionally append a dated 29.7 current-candidate note to the
    S28 DROP-IN entry).
  - Verification: `npm run build`, `npm run package:check` (97 entries, no
    `.map`, publint/attw pass), full `npm run check`, `npm run hygiene`,
    `npx openspec validate ci-gate-agent-model --strict`; run full
    `npm run test:e2e` or record a documented scope check plus
    `package:check` (pure packaging change: runtime `dist` bytes byte-identical
    to S28/S20-C, no report/CSS/client change); packed host rows 1–5 smoke on
    a tarball packed with release npm 12.2.3 (and plain host npm 10.8.2 for
    bytes) confirming no `.map` and byte-identical HTML/summaries to
    S20-C/S28 (pinned host inputs reused; host suites/Maven/Docker not
    re-invoked unless run, state limitations); record exact tarball
    bytes/entries/SHA-256 for npm 12.2.3 and host npm 10.8.2, gate numbers,
    package check, host-row results and review status in `s28-evidence.md`.
  - Reviews: coordinator arranges blind SCR, CR, DAR and PCA reviews before
    push (a failing review spawns a separate fixer, then re-run gate/affected
    reviews; no finding dropped silently); implementer commits locally only
    and workers never push or run `gh`; coordinator records PASS and pushes.
  Done (2026-12-24): PIR PASS and DXR PASS on 29.6/29.7 contract (recorded by
  coordinator 2026-12-24). Commit 1
  `9b7a709d4ebfb7d186356417fadcec7da224b386`
  `feat(s28): exclude source maps from npm tarball (#38)` makes all 6 Red
  failures green without touching Red assertions; `package.json` `files` has
  the 4 positive `dist/**/*.{js,cjs,d.ts,d.cts}` globs + 18 literal entries,
  `verifyPackList` rejects packed `.map`, `update-build-parity.mjs` derives
  `tarballEntries` from actual pack output, parity fixture diff only baseline +
  3 map removals (distEntries 81, 74 declarations/manifest `bb66aef7…`,
  bundles 495,084/421,271 B and report hash `79bfda0b…` unchanged). Exact
  tarball (npm 12.2.3 and host npm 10.8.2, clean `git archive` export):
  **416,590 B**, 97 entries, SHA-256
  `149aacca47d33a59fc1464ed3e6a82fdfb86f07de5f3cc3eb37563b60063908e`
  (`package:check` same bytes/SHA, publint/attw pass); all 81 `dist/` files
  byte-identical to `824de74`; installed packed smoke and host rows 1–5
  byte-identical to S20-C/S28 with no `.map` in installed `dist/` (78 files).
  Full local gate green (`npm run check` 196 files / 4,157 passed / 64 skipped,
  `test:e2e` 721/20/0, `npm audit` 0, OpenSpec strict valid, hygiene ok).
  Docs/evidence in Commit 2 (`9b16a8b`). Final review/push status
  (2026-12-24, superseding the earlier pre-review pending note): **29.6/29.7
  blind reviews all PASS** — SCR, CR, DAR (after docs reconciliation fix in
  `045cf60`), PCA — on `9b7a709`/`9b16a8b`/`045cf60`; pushed to `main`, pre-tag
  CI run `51490234198` on `045cf60` all 9 jobs `success`, and 0.9.0 released
  (see task 21.5).
