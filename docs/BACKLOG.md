# Backlog and decision log

This is the durable runbook for review findings, architecture candidates and
product ideas. Nothing is silently discarded: every finding is either **fixed**,
**filed as a GitHub issue**, or **recorded as a decision** here with the reason.

## Workflow

1. A review, architecture pass or planning session produces a finding.
2. The coordinator gives it an ID (`B-001`), an area and a priority.
3. Choose one:
   - **Fix now** — small enough for the current slice.
   - **Issue** — draft it, pass the IR review, then file it on GitHub with the
     `area:*` and `priority:*` labels and link it here. A spec is written
     before implementation.
   - **Decision** — reject or defer with a concrete reason and a trigger for
     revisiting. This is the only allowed way to not act.
4. Issues move through the normal workflow: IR review → OpenSpec change and
   PIR/DXR spec review → TDD-Red → implementer → review swarm → archive.
5. Re-check this list at every release and after every review swarm.

## How agents work

- This file is intake. A GitHub issue is for durable, actionable, testable
  work; the decision tree is in
  [`docs/agents/issue-tracker.md`](agents/issue-tracker.md).
- One issue per OpenSpec change; keep each issue to one coherent change. Batch
  related chores under one meta issue instead of opening an issue per note.
- `ready-for-agent` means testable acceptance criteria and a linked
  spec/change. Labels route work and never replace the issue body; see
  [`docs/agents/triage-labels.md`](agents/triage-labels.md).
- Commit one logical change with a conventional prefix, reference the
  issue/change, run `npm run hygiene` and `npm run check`, and never add a
  `Co-authored-by` trailer, a generated artifact or a local path.
- Specs are the contract. The OpenSpec CLI and its skills are installed
  globally; do not hardcode CLI flags in issues, specs or docs.
- Only the coordinator closes issues; workers never close, archive or publish.

## Open work

| ID | Area | Priority | Item | Revisit trigger | Issue |
| --- | --- | --- | --- | --- | --- |
| B-100 | Report | P3 | Tagged PDF residual Chromium/reader quirks from the `tagged-pdf` manual audit: Chromium emits `Strong`/`Em` roles without `/RoleMap` and Form/PrintField attributes, decorative `alt=""` thumbnails are not artifact-marked, and some readers flatten roles or duplicate image names; these are unproven report-markup defects and residual risks, not claimed compliance | A tag-aware reader or screen-reader audit proves a report-markup semantic accessibility defect, or a compliance requirement demands verified roles/structure; then revisit custom structure/role rewriting or reader-quirk remediation as a separate change (no GitHub issue opened). | — |
| B-101 | Email | P3 | Email name/report-name 200 cap splits surrogate pairs: `clampText` (`src/email.ts:58-60`, used at `:217,234-235`) slices UTF-16 code units, so 198 ASCII + an emoji + `zz` emits lone surrogate U+D83D and an exact 200-emoji name becomes 99 emoji + lone surrogate + `…`. Docs promise 200 characters (`docs/EMAIL.md:263-264`); sibling caps use `truncateCodePoints` (`src/email.ts:68,81-83`); the name cap test is ASCII only (`test/email/email.test.ts:313-344`). | Next email/cap/docs change or 0.11.x patch batch, or a lone-surrogate/replacement-character report; then use `truncateCodePoints` with boundary tests (own spec if ever added to 0.11.1; behavior change, not an internal seam). | - |
| B-102 | Quality | P3 | Locale error sanitizer `cleanTag` keeps C1 controls and bidi marks: `src/render/i18n.ts:24-38` strips only 7-bit CSI (`ESC [`) and controls below U+0020/U+007F, so rejected tag `fr` + U+009B + `31m` + U+202E + `X` keeps U+009B (8-bit CSI) and U+202E (RLO), unlike the repo control policy (`src/text.ts:4,7-15,27-33,228-232`). Test `test/i18n/i18n.test.ts:104-116` covers only ESC/CR/LF; the helper also duplicates `scanEscape`/`stripAnsi`. | Next locale/i18n error-path change or terminal-output hardening slice; then strip with shared helpers (`oneLine` or `stripBidiControls(stripAnsi())`, noting `oneLine`'s U+2028/U+2029 trigger) and `truncateCodePoints` plus C1/bidi tests; own spec because rejected-locale error bytes change (not foldable into `message-format-leaf`). | - |
| B-103 | Quality | P3 | Remaining UTF-16 code-unit caps in report/CLI text: `src/render/triage.ts:65-67` slices the first-failure excerpt at 120 units, `src/render/i18n.ts:37` slices rejected tags at 40 units and `src/text.ts:54` slices `excerpt` at 40 units; a surrogate pair straddling the cut emits a lone surrogate (for example 119 `a`s + emoji in triage). Shared safe helper `truncateCodePoints` exists at `src/text.ts:241-248`; tests are ASCII only (`test/render/render-triage.test.ts:134-138`). | Next change touching `triage.ts`, `text.ts` or the cleanTag fix (B-102); replace each slice with `truncateCodePoints` (same ellipsis/ASCII bytes) and add surrogate boundary tests. | - |
| B-104 | CLI | P3 | `writePdf` in `src/cli/execute.ts:201-213` forwards PDF options as 11 positional parameters, including four booleans (header/pageNumbers/sandbox/tagged), from the call at `:533-545`; swapping two booleans compiles cleanly. | Next PDF option/flag addition or any edit to `writePdf`; then pass one `PdfOptions`-shaped object built from the plan, keeping the no-option guard and PDF/report bytes unchanged (internal seam, measured). | - |
| B-105 | CLI | P3 | `src/cli/execute.ts` (618 lines, over the 600 soft budget) duplicates the summary/generate write tail: summary mode `:441-479` and generate mode `:548-612` repeat email, CI/`--ci-out`, `--index`, manifest, gate, print and confirmation logic with subtle history differences; no current defect, write order is byte-pinned. | Next CLI output flag/slot or write-order defect; then extract one shared trailing helper preserving per-mode order, manifest artifacts and gate timing and all CLI bytes. | - |
| B-106 | Quality | P3 | Failure-evidence unification (**Strong**; report `research-internal/architecture-review-2027-01-02.html`): four selectors independently pick a different “first failure” for one `ReportScenario` when a Before `Hook` fails before a failed `Step` — the incident panel merges steps/hooks by order (`src/render/incident.ts:65-93`), triage picks a failed step first (`src/render/triage.ts:51-68`), summary/CI/email use test-step order (`src/summary.ts:114-127`, `src/ci.ts:181`, `src/email.ts:212`) and the browser copy action picks a failed step first (`src/render/report-client.ts:606-676`). Deepen one failure-evidence module owning the chronological failed-event, diagnostic and message selection so all surfaces share one interface; files `src/render/incident.ts`, `src/render/triage.ts`, `src/summary.ts`, `src/ci.ts`, `src/email.ts`, `src/render/report-client.ts`, `src/report/types.ts`. | Next report-shell/incident/triage or CI/email failure-text change; needs its own spec and report-byte re-pin (`CLIENT_SCRIPT` is 17,487 B against the 17,500 B cap). | - |
| B-107 | Quality | P3 | Compat bounded-read leaf (**Worth exploring**; report `research-internal/architecture-review-2027-01-02.html`): the `ignoreBadJsonFile` scan hand-rolls a third bounded open/stat/read loop (`src/compat/options.ts:167-209`), duplicating the non-blocking, regular-file, cap, lossy UTF-8 and BOM policy that `readCappedText` (`src/sidecar.ts:29-72`) already provides for History/Baseline and `src/input/load.ts:155-170`. Deepen `readCappedText` as the one bounded text-read seam and fold the compat scan onto it, keeping compat warning order, valid-file selection and pre-read total cap, and leaving compat merge logic untouched. | Next compat/input-security/cap change; then share the leaf and preserve compat warnings/bytes (not 0.11.1). | - |
| B-108 | CLI | P3 | `CliOptions`/`CliPlan` mirror collapse (**Worth exploring**; report `research-internal/architecture-review-2027-01-02.html`): `CliOptions` (36 fields, `src/cli/options.ts:16-54`) mirrors `CliPlan` (40 fields, `src/cli/plan.ts:33-95`), with the same optional fields copied in guarded assignments twice (`options.ts:294-338`, `plan.ts:306-343`), so each new flag touches `src/cli/args.ts`, `options.ts`, `plan.ts` and `execute.ts`. Deepen the planning seam so `planCli` parses, validates and returns one `CliPlan` without the intermediate mirror, preserving first-error order/messages and leaving `executePlan` and the asymmetric path checks untouched. | Next CLI flag or option-field defect; keep `CliPlan.writes`/`stdout` and the archived `cli-plan-execute` path-collision order/messages unchanged. | - |
| B-109 | Quality | P3 | History seam normalisation (**Speculative**; report `research-internal/architecture-review-2027-01-02.html`): `RenderOptions.history` promises a validated `HistoryRun[]`, yet the Trends view re-validates every field with its own `whole`/`safeCounts`/`statusOf`/`flakyValue` guards (`src/render/trends.ts:48-130`), duplicating the `HistoryRun` shape `src/history.ts` owns for file read/write and that grows when a field such as `flaky` is added. Deepen the History module with a strict sidecar adapter and a lenient caller-run adapter behind one interface, so Trends renders trusted values from one contract; files `src/history.ts`, `src/render/trends.ts`, `src/render/types.ts`, `src/index.ts`, `src/stream.ts`. | Next `HistoryRun` field addition or hostile-history defect; preserve the degraded caller rendering pinned in `test/render/render-trends.test.ts:240,618` rather than rejecting input. | - |
| B-020 | Report | P3 | Print button: the browser print command needs no in-report UI or catalog key | A measured usability failure shows users cannot find the browser print command; it then needs a catalog key. | [#13](https://github.com/Silasoa/tolkira/issues/13) |
| B-023 | Email | P3 | `.eml` draft with a real subject | A user needs a ready-to-open draft or a subject that travels with the file; the HTML body cannot set one. | [#13](https://github.com/Silasoa/tolkira/issues/13) |
| B-024 | Email | P3 | Small capped CID or inline logo in the email | A brand requirement shows the text header is not enough and the added bytes stay inside the 100 KB budget and client limits. | [#13](https://github.com/Silasoa/tolkira/issues/13) |
| B-027 | Report | P3 | Tagged PDF/accessibility — resolved in 0.11.0 `tagged-pdf` via opt-in `--pdf-tagged`/`tagged` (Chromium best-effort structure, no compliance claim, no silent fallback) | A proven report-markup semantic accessibility defect needs a separate follow-up; an engine accepting-but-ignoring `tagged` is not runtime-detected. | [#52](https://github.com/Silasoa/tolkira/issues/52) (provenance [#13](https://github.com/Silasoa/tolkira/issues/13)) |
| B-028 | Report | P3 | PDF size warning — resolved as the advisory warning slice in 0.11.0 `pdf-size-warning`; hard cap, abort, discard and streaming remain unsupported | A user hits a CI artifact, mail or memory limit despite the advisory warning, or PDF buffering memory is measured as a problem; only then revisit a hard cap or streaming slice. | [#50](https://github.com/Silasoa/tolkira/issues/50) (provenance [#13](https://github.com/Silasoa/tolkira/issues/13)) |
| B-029 | Report | P3 | Chromium OS sandbox for PDF renders — resolved in 0.11.0 `pdf-os-sandbox` via opt-in `--pdf-sandbox`/`chromiumSandbox`; the default launch stays unsandboxed with no silent fallback | A new host/container sandbox mechanism needs verification; the verified non-root Linux path uses unprivileged user namespaces with a permitting runtime/seccomp policy; otherwise the opt-in sandbox contract stays as documented in PDF.md. | [#51](https://github.com/Silasoa/tolkira/issues/51) (provenance [#13](https://github.com/Silasoa/tolkira/issues/13)) |
| B-031 | Test | P3 | Performance e2e can exceed its 10 s budget under full parallel load | The spec passes alone and on rerun; repeat CI failures or a real slowdown mean isolate the perf spec or recalibrate the budget after measuring. | — |
| B-057 | Quality | P3 | Architecture review ledger. History: the 2026-11 reviews rated 7 of 14 areas weak and fed the resolved slices (CLI plan/execute, report pipeline seam, status vocabulary, report view split, sidecar reader, path identity, codebase structure ratchet; details in their Resolved entries and B-051/B-079/B-081/B-082/B-084). The fresh 2027-01-02 audit (`docs/research/architecture-2027-01.md`; local gitignored audit report `research-internal/ponytail-architecture-audit-2027-01-02.md`) closed the 0.11.1 internal-seam slice with two changes landed and archived 2027-01-02: `message-format-leaf` (one server/catalog ICU parser/formatter and shared catalog check plus shipped-message parity pin; the browser formatter stays compact at 17,487 B under the 17,500 B cap) and `feature-layout-planner` rebased on it (pure `planFeature`; `src/render/scenarios.ts` 713 → 595 lines); archives: `openspec/changes/archive/2027-01-02-message-format-leaf/` and `openspec/changes/archive/2027-01-02-feature-layout-planner/`. Skipped candidates and triggers stay in the 2027-01 note: filter-decision seam (next client byte re-pin/preset bug), RenderContext/static threading (next report-shell/static change), attachment ledger (cross-check failure/new policy), input registry (fifth adapter/validation defect), dead model fields/`phase` (next model seam or public-API decision); new 2027-01 follow-ups are B-101–B-105. | 0.11.1 archived 2027-01-02; re-check remaining triggers at the next architecture/report change; no new 0.11.1 refactor. | - |
| B-073 | Verification | P3 | Release/CI hardening leaves verification work for 0.7: no CodeQL default setup for JS/TS (taint analysis for the HTML sinks), no dependency-review-action, no OpenSSF Scorecard, no property tests for the legacy JSON, Messages and JUnit XML parsers, no mutation run, and no knip MCP/LSP or repo skills | 0.7, in this order: **CodeQL advanced configuration** landed in S10 of `ci-gate-agent-model` (meta-issue #38: `.github/workflows/codeql.yml` analyzes `javascript-typescript` + `actions` with `security-and-quality`; its weekly Monday schedule explicitly overrides this row's no-new-weekly-job preference (override recorded in B-073 and S20-B changelog); GitHub default setup is disabled (`state: not-configured`, verified 2026-12-22), and advanced workflow run `50934069483` on `3e815ed` succeeded with SARIF uploaded, after the earlier run `50931169267` on `d712cdc` failed SARIF processing while default setup was enabled), then dependency-review-action for licence and diff policy (deferred pending an approved policy); Scorecard (landed in S11 of `ci-gate-agent-model`: public results published to the OpenSSF Scorecard API/badge from `.github/workflows/scorecard.yml` on push to `main` + `workflow_dispatch` only, no weekly cron, expected Branch-Protection finding on unprotected `main` documented; its SARIF uploads originally created 11 code-scanning alerts #37–#47, separate from CodeQL/B-097 findings; 2026-12-23 S20-B read-only re-check found 10 still open after FuzzingID #44 fixed on 2026-12-22 via S22 fast-check tests, and B-073/SECURITY.md record the full current inventory; S20-B corrected Signed-Releases notes: `releasesAreSigned` already accepts `.sigstore.json` while `releasesHaveProvenance` looks for `.intoto.jsonl`, with gradual improvement over the last five releases with assets); `fast-check` `4.11.1` with `@fast-check/vitest` `0.6.2` property tests landed in 0.9.0 S22 of `ci-gate-agent-model` (meta-issue #38) on 2026-12-22 for the four parsers including Playwright, not post-release or a separate change (exact devDependency pins verified real/current 2026-12-22; latest `fast-check` 5.0.1 is not chosen because the recorded 4.11 line is kept; dev-only; bounded fixed seeds/runs; 9/9 green, 824 ms under coverage / 2.15 s wall on Windows Node 26.15.1; found and fixed malformed legacy tag/argument/row/table/keyword error-prefix crashes and Playwright lone-surrogate URIError, valid/default bytes unchanged; bundles cli 479,434 B / index 409,499 B / compat 18,696 B within ceilings; see `red-run-s22.md`; 0.9.1 update: `fast-check` bumped from the 0.9.0 pin `4.11.1` to exact `5.0.1` in `report-ux-091-patch` Slice C on 2026-12-24, `@fast-check/vitest` stays `0.6.2`, property assertions/seeds unchanged); CodeQL source/script/test alert fixes and dispositions landed in S23 on 2026-12-22 (B-095–B-097: #7–#23/#34/#48–#50 fixed, golden-fixture #24–#33/#35–#36 dismissed as `used in tests` with the approved comment after post-push run `51088208895` verified the test-code fixes; advanced-run instances of #3/#6 fixed while overall alerts stay open on the stale disabled default-setup instance; see `s23-evidence.md`; no CodeQL settings or `paths-ignore` changes); release asset provenance/signing and immutable-release enablement are recorded in S20 (pinned `actions/attest` in a separate non-build `attest` job, `id-token: write` + `attestations: write` only there, no `artifact-metadata: write` because it is only needed for registry storage records with `push-to-registry`, Sigstore bundle attachment after per-version approval, `gh attestation verify` docs, no retroactive signing, immutable releases user-approved 2026-12-22 and enabled by the coordinator on 2026-12-23 after release-workflow asset-before-publish ordering/read-back verification: prior GET `{"enabled":false,"enforced_by_owner":false}` -> post-enablement GET `{"enabled":true,"enforced_by_owner":false}`, applies only to releases published after enablement, no retroactive signing; S20-A workflow/scanner/tests/docs landed (`b33c6c8`/`c6218ca`), all S20-A blind reviews PASS (SCR/CR/SEC/DAR/STR on `c6218ca` and independent cross-check round; CR also ran actionlint 1.7.12 and zizmor 1.33.1 clean), task 21.4 ticked and 21.5 live post-approval verification open; Scorecard Signed-Releases gradual); StrykerJS when its Vitest 5 runner works upstream, on nightly/changed files only, never the PR gate; knip MCP/LSP and repo skills for the release and a new input adapter. No new weekly job beyond the recorded CodeQL schedule: Dependabot keeps its existing weekly schedule and the signature/SBOM checks stay release-only. Open alert disposition completed in S20-C with explicit user approval on 2026-12-23: high-severity #87 (`js/incomplete-multi-character-sanitization` in test helper `test/pdf-header-s18.test.ts`) is `state: fixed` (`fixed_at` 2026-12-23T20:56:02Z) via test-code fix `b51099a` and CodeQL run `51435711274` success on `0164f68`, never dismissed via API. The 12 regenerated golden-fixture alerts #88-#91/#93/#94/#96-#101 were dismissed with user approval as `used in tests` and stale disabled-default-setup #3/#6 as `false positive` with explicit fix comments; all 14 read back `state: dismissed` with the expected `dismissed_reason` and a fresh `state=open` GET returned **0 CodeQL open and 10 Scorecard open (10 total)**. The 10 Scorecard alerts (#37-#43, #45-#47) remain documented as expected open for 0.9.0 with per-check reasons in `SECURITY.md` and the CodeQL weekly schedule decision below: only #37 (`BranchProtectionID`) is the unprotected-`main` finding; #38–#43 (`PinnedDependenciesID` ×6) are Scorecard `npmCommand` findings about npm commands without a package integrity hash in Scorecard's model (versions pinned, hashes not — not unpinned action SHAs); #45 (`MaintainedID`) is repository age under 90 days; #46 (`CodeReviewID`) is no reviewed/approved PR changesets in the solo-maintainer workflow; #47 (`CIIBestPracticesID`) is no maintained OpenSSF Best Practices badge. | - |
| B-091 | Performance | P3 | The B-089 OS-resolved identity walk removed the `direct` fast path to keep the compat bundle under the 2 % stop, so existing planner paths pay one `realpathSync.native` per existing component instead of one fast call | When the compat budget allows or a profile shows planner cost; then restore the fast path with the 2 % stop measured per bundle, or cache resolved components per plan. | - |
| B-092 | CLI | P3 | On a case-sensitive Windows/macOS volume, the B-089 folded target stat can miss an uppercase real-path component because the documented model treats those platforms as case-insensitive; the B-058 review (SEC Low#1) found the same folding in `isContained`/`pathKey` can treat a sibling `...\assets\secret` as inside root `...\Assets` (`normalizeAttachmentRoots` now deduplicates by exact resolved path; changing `isContained` conflicts with the pinned B-057 win32 case-insensitive row) | When a case-sensitive Windows/macOS volume is reported or a producer emits mixed-case real paths; then use an unfolded walk for the stat, compare realpath-resolved containment segments case-sensitively, and add a volume-specific fixture. | - |
| B-094 | Report | P3 | Optional passed/failed/skipped summary chart as inline SVG (no CDN, keeps the single file; about 436 B on the 93.8 KB probe report from `test/fixtures/legacy/happy.json`) | A consumer needs a visual the pass bar cannot express; then target 0.8. Charts stay a non-goal until this trigger fires, and the old cucumber-html-reporter themes/charts are still not reproduced. | [#33](https://github.com/Silasoa/tolkira/issues/33) (closed non-goal decision; provenance) |

#13 is closed after #13a–#13c shipped; the #13 links above are provenance, not
open issue work. The remaining rows are trigger-based backlog items.

**PDF slice (2026-11-20).** The optional Chromium engine is done (#13c):
`--pdf <file>`, `--pdf-timeout <ms>`, `renderPdf(html, options)`, the A4/12 mm
archive, the report → PDF → email order, path validation and the install error.
The default install and runtime dependency surface, report, JSON, CI and email
bytes are unchanged; the package gains the PDF docs. Page identity and page
numbers (B-021/B-022) are resolved in S18 via opt-in
`--pdf-header`/`--pdf-page-numbers` (escaped/capped title header default
`Tolkira report` and language-neutral `pageNumber`/`totalPages` footer, browser
chrome off, defaults unchanged); custom footer text was resolved as B-022 in
the 0.11.0 `pdf-footer-text` slice via opt-in `--pdf-footer`/`PdfOptions.footer`.
Custom paper (B-030) was resolved in the 0.11.0
`pdf-paper-size` slice via opt-in `--pdf-paper`/`PdfOptions.paper` dimensions.
The Chromium OS sandbox (B-029) was resolved in the 0.11.0 `pdf-os-sandbox`
slice via opt-in `--pdf-sandbox`/`chromiumSandbox` (off by default, no silent
fallback; the default launch stays unsandboxed and root/containers without Linux
sandbox support fail clearly). Tagged PDF was resolved as B-027 in the 0.11.0
`tagged-pdf` slice via opt-in `--pdf-tagged`/`tagged` (best-effort Chromium
structure on supported versions, no PDF/UA or WCAG compliance claim, no silent
fallback).
The advisory PDF size warning was resolved as B-028 in the 0.11.0
`pdf-size-warning` slice through the shared `--max-size` threshold (default
10 MB); hard cap, abort, discard and streaming remain unsupported. US Letter is
available via `--pdf-format letter`/`format: 'letter'` (S17), and landscape
remains unscheduled. See [`PDF.md`](PDF.md) and
[ADR 0007](adr/0007-optional-pdf-engine.md).

**Print slice (2026-11-20).** The browser print slice is done: by default it
prints the complete report, while an active search or filter still narrows the
Report view, so clear the filter for the whole run. The failed-only filter plus
print is the failures-only archival print, not the concise summary. Without
JavaScript the active Report prints with closed details unchanged; see
[`LIMITATIONS.md`](LIMITATIONS.md). The email summary (#13b) now covers the
concise mail body; the PDF engine (#13c) now covers headless print.

**History window slice (2026-11-23).** Done and recorded under Resolved as
B-044; see [`AGENT-INTERFACE.md`](AGENT-INTERFACE.md#run-history).

**Label taxonomy (2026-11-13).** Remote labels now match
[`triage-labels.md`](agents/triage-labels.md): one surface `area:*`, one
`priority:*` and one readiness label. `accepted` was added for triaged work
without an approved spec; the old theme labels (`area:parity`,
`area:architecture`, ...) were removed.

**IR review (2026-11-13).** The remaining open issues passed. Optional
refinements before promotion: #8 refresh the line count and name the e2e
specs; #12 keep the locale trigger explicit; #13 narrow to print CSS or one
delivery format; #15 name the fixture and the missing Behave shapes; #17 name
the benchmark path and budget.

**Localisation triggers (2026-11-20).** The `en`/`de` change deliberately stops
at neutral copy and one catalog per language. Revisit these only when a user
asks or a locale needs them:

- **Pseudo-locale** — add when a translation change needs an automated
  expansion/overflow check beyond the German viewport gate.
- **Localized default title** — the title stays `Tolkira report` because it
  feeds the history id; add only with a stable id strategy.
- **RTL** — add when an RTL locale ships; `dir` is already resolved from the
  locale entry but no RTL catalog or mirroring work exists.
- **In-report switcher** — add only if one file must carry several locales;
  today one report holds one locale and the client bundle carries no non-English
  catalog.
- **Select/gender** — add when a real string needs grammatical gender or a
  `select`; the formatter intentionally supports placeholders and plural only.

## Resolved

- **B-099 shared email heading wrap** — resolved on 2027-01-02 in `email-default-wrap`
  (backlog B-099, no remote tracking issue): every rendered email now carries the
  shared base style rule `h2{overflow-wrap:anywhere}` (27 B); the failed-section
  heading wraps anywhere where rendered in all locales, metadata on/off and
  failed or all-passed runs (an all-passed run keeps its no-failure heading).
  Only an empty run (no scenario rows) has no failed-section heading. A
  metadata-free empty run has no `<h2>` and carries the rule alone, while a
  rendered non-empty metadata heading uses the same rule; the German
  metadata-free default email no longer overflows at 320 px
  and 200 % text under DejaVu/Linux-like wide metrics. Metadata-free,
  metadata-off and empty/omitted-metadata default emails
  gain only that 27 B rule and equal the new default output; emails rendering a
  non-empty metadata block stay byte-identical to the pre-change baseline with
  one shared rule. No CLI flag, API option, catalog key, schema or dependency
  change; report, PDF, JSON, CI, history, manifest, index, report CSS and client
  bytes stay unchanged apart from the default-email pins and measured bundle
  re-pins (`dist/cli.js` 517,307 B / ceiling 527,653 B; `dist/index.js` 441,239 B
  / ceiling 450,063 B; compat 18,761/300 B unchanged). Tests:
  `test/email/email-wrap.test.ts`, `test/e2e/email-wrap.spec.ts`,
  `test/docs/email-wrap-docs.test.ts`. Details in
  [`email-default-wrap`](../openspec/changes/archive/2027-01-02-email-default-wrap/)
  (`baseline-evidence.md`, `red-run.md`, `evidence.md`).
- **B-027 tagged PDF** — resolved on 2027-01-01 in `tagged-pdf` (backlog B-027,
  issue #52): opt-in CLI `--pdf-tagged` and API `PdfOptions.tagged?: boolean`
  pass Chromium `page.pdf` `tagged: true` for best-effort tagged PDF structure
  (core structure markers plus page/MediaBox/text/image parity) on supported
  Playwright/Chromium versions. Off by default with unchanged print options and
  default bytes, requiring `--pdf` and exit 2 on invalid values or missing
  `--pdf`, no silent untagged fallback, and `renderPdf` stays silent with no
  size/warning option. It is not a PDF/UA, WCAG or accessibility compliance
  claim, does not guarantee reading order, alt text, headings, lists, tables,
  links, attachments or screen-reader behavior, does not remediate report HTML
  and requires manual validation; an engine accepting-but-ignoring `tagged` is
  not runtime-detected. It composes with `--pdf-paper`, `--pdf-footer`,
  `--pdf-sandbox`, header/page numbers, timeout and other outputs; larger
  tagged PDFs use the advisory `--max-size` size warning with no new cap.
  `--capabilities` stays schema-1 byte-identical. Tests: `test/pdf/pdf-tagged.test.ts`,
  `test/cli/pdf-tagged-cli.test.ts`, `test/docs/pdf-tagged-docs.test.ts`,
  `test/e2e/pdf-tagged.spec.ts`. Details in
  [`tagged-pdf`](../openspec/changes/archive/2027-01-02-tagged-pdf/) (`evidence.md`).
- **B-022 custom PDF footer text** — resolved on 2027-01-01 in `pdf-footer-text`
  (local backlog B-022, issue #49): opt-in CLI `--pdf-footer <text>` and API
  `PdfOptions.footer?: string` add literal footer text, off by default with
  empty/whitespace/sanitized-empty treated as off, requiring `--pdf` and exit 2
  on missing values or use without `--pdf`. Footer text uses the header-title
  sanitize/cap/escape rules (ANSI/OSC, controls and bidi stripped, 200 code
  points plus ellipsis, HTML-escaped with ` onerror=` hardening), expands no
  placeholder and auto-adds no URL/date/path/title; caller-supplied footer text
  is literal and not path-redacted. It composes with page numbers as text left
  and unbroken page numbers right (inset 12 mm left/right in the combined
  template), with very long or wide text wrapping into content or clipping and
  narrow custom paper clipping/overflowing footer text and page numbers as an
  accepted limit; keep footer text short. Default outputs,
  `--capabilities` and non-PDF bytes stay unchanged; help is re-pinned and
  capabilities stays at baseline. Tests: `test/pdf/pdf-footer.test.ts`,
  `test/cli/pdf-footer-cli.test.ts`, `test/docs/pdf-footer-docs.test.ts`,
  `test/e2e/pdf-footer.spec.ts`. Details in
  [`pdf-footer-text`](../openspec/changes/archive/2027-01-02-pdf-footer-text/) (`red-run.md`,
  `evidence.md`).
- **B-028 PDF size warning** — resolved on 2027-01-01 in `pdf-size-warning`
  (backlog B-028, issue #50): the CLI emits one advisory plain English PDF size
  warning on stderr after a successful PDF write when the written PDF byte
  length is strictly above the shared `--max-size` threshold (default 10 MB),
  after the report HTML warning and before the skipped-attachment warning; the
  actual size uses one-decimal MiB arithmetic labelled MB and the threshold is
  raw. Raising `--max-size` silences both size warnings; PDF bytes, stdout, exit
  codes and other outputs stay unchanged; `renderPdf` stays silent and returns
  bytes. Hard cap, abort, discard, compression, rewrite and streaming remain
  unsupported. Help re-pins the `--max-size` line; `--capabilities` stays
  schema-1 byte-identical. Tests: `test/cli/pdf-size-warning.test.ts`,
  `test/cli/pdf-size-warning-order.test.ts`,
  `test/pdf/pdf-size-warning-api.test.ts`,
  `test/docs/pdf-size-warning-docs.test.ts`. Details in
  [`pdf-size-warning`](../openspec/changes/archive/2027-01-02-pdf-size-warning/) (`red-run.md`,
  `evidence.md`).
- **B-029 Chromium OS sandbox for PDF renders** — resolved on 2027-01-01 in
  `pdf-os-sandbox` (backlog B-029, issue #51): opt-in CLI `--pdf-sandbox` and API
  `PdfOptions.chromiumSandbox?: boolean` launch Chromium once with the OS sandbox
  (`chromiumSandbox: true`) and no silent fallback; the default launch stays
  unsandboxed (`chromiumSandbox: false` / `--no-sandbox`) with unchanged
  outputs. The flag is off by default, needs `--pdf`, rejects value forms with
  exit 2 and keeps `--capabilities` schema-1 byte-identical. Sandboxed launch
  failures use fixed single-line guidance naming the non-root requirement, Linux
  sandbox support (for example user namespaces), container and the omit option;
  root fails clearly, a container needs a non-root user and a permitting runtime
  policy, Windows/macOS use their OS sandbox, and the Chromium headless shell
  package ships no SUID helper; SUID-helper support is not verified or documented
  as available. Tests:
  `test/pdf/pdf-sandbox.test.ts`, `test/cli/pdf-sandbox-cli.test.ts`,
  `test/docs/pdf-sandbox-docs.test.ts`, `test/e2e/pdf-sandbox.spec.ts`. Details
  in [`pdf-os-sandbox`](../openspec/changes/archive/2027-01-02-pdf-os-sandbox/).
- **B-030 custom PDF paper size** — resolved on 2027-01-01 in `pdf-paper-size`
  (local backlog B-030, closed issue #13 provenance): opt-in CLI `--pdf-paper
  <width>x<height>` and API `PdfOptions.paper?: { widthMm: number; heightMm:
  number }` accept custom paper in millimetres from 30 to 5000 each with up to
  two decimals, require `--pdf`, cannot be combined with
  `--pdf-format`/`format` (exit 2/reject before reads, writes or engine launch
  with no precedence), and use width × height as given so orientation follows
  dimensions while landscape is not a named option. Valid values map to
  Chromium `width`/`height` mm strings without a `format` key and keep the 12 mm
  margins, print options and header/footer behavior; narrow custom paper may
  wrap or clip wide matrices. Default A4/Letter options/bytes, `--capabilities`
  and non-PDF outputs stay unchanged; help is re-pinned (`--pdf-paper`
  immediately after `--pdf-format`) and capabilities stays at baseline. Tests:
  `test/pdf/pdf-paper.test.ts`, `test/cli/pdf-paper-cli.test.ts`,
  `test/docs/pdf-paper-docs.test.ts`, `test/e2e/pdf-paper.spec.ts`. Details in
  [`pdf-paper-size`](../openspec/changes/archive/2027-01-02-pdf-paper-size/) (`red-run.md`,
  `evidence.md`).
- **B-070 tag filter long-label readability** — resolved on 2026-12-31 in
  `report-filter-print-polish` (#42; evidence
  [`gate-evidence.md`](../openspec/changes/archive/2026-12-31-report-filter-print-polish/gate-evidence.md)):
  the native tag `<select>` keeps its option values, localized `report.tag`
  accessible name and `?tag=` state, asks only for the full active tag in
  `title` (empty when no tag is active, synced on select, URL restore, clear and
  filter resets), and stays inside the viewport with no document horizontal
  overflow at 320 px / 200 % text; `test/e2e/tags.spec.ts` covers the long-tag
  fixture on Chromium, Firefox and WebKit and the client bundle stays 17,487 B
  under the 17,500 B cap (17,490 B at report polish; −3 B after the pre-release
  CodeQL #120 copy-helper cleanup) with same-path compaction.
- **Details matrix caption, MB label for 1024² units, English singular grammar
  in triage/health and slowest row print breaks** — resolved on 2026-12-31 in
  `report-filter-print-polish` (#42; evidence
  [`gate-evidence.md`](../openspec/changes/archive/2026-12-31-report-filter-print-polish/gate-evidence.md)):
  `details.matrixHint` now uses the reported-results copy in English and German;
  `format.megabytes` renders `{count} MiB` for binary 1 MiB sizes in the report
  shell (CLI `MB` wording stays unchanged); English `triage.lead` and
  `format.passedOfAttempted` use ICU plural agreement with German values
  unchanged; status count pairs keep the number and lowercased label together
  with U+00A0 in render code and count containers wrap anywhere; slowest rows
  carry `.slowestItem` in the shared print `break-inside: avoid` list (ordinary
  triage rows unchanged); report/CSS/parity pins are re-pinned in one inspected
  pass.
- **B-098 CR-only message text** — resolved on 2026-12-31 in
  `strip-ansi-cr-fast-path` (evidence
  [`gate-evidence.md`](../openspec/changes/archive/2026-12-31-strip-ansi-cr-fast-path/gate-evidence.md)):
  the `stripAnsi` no-control probe (`ANSI_CONTROLS` in `src/text.ts`) now
  includes CR (U+000D), so CR-only and CRLF/mixed text take the scan path and
  CR is stripped without a space like other C0 controls (CRLF becomes LF; tab,
  LF, the escape scanner, `renderAnsiLog` and public exports stay unchanged;
  clean text stays byte-identical on the fast path, and inputs without CR or
  controls keep their bytes across HTML, JSON summary, CI and email). Covered
  by CR-only, CR+control, CRLF/mixed, ANSI+CR,
  empty/clean identity and bounded `fast-check` property tests in
  `test/render/ansi.test.ts`, CR edge rows in `scripts/bench-ansi.mjs`,
  deliberate pre-fix CR pin updates in `test/summary/summary-details.test.ts`
  (`Rule\rX` -> `RuleX`) and `test/ci/ci.test.ts` (Azure CRLF -> `%0A`; GitHub
  `%0D%0A` stays), the `docs/AGENT-INTERFACE.md` /
  `test/docs/display-uri-docs-s9.test.ts` wording, the `docs/EMAIL.md` metadata
  rule with its `test/docs/email-metadata-docs.test.ts` pin (C0/C1 controls
  including CR deleted without a space; CRLF becomes LF), and the Azure
  escaping notes in `docs/CI.md` and `docs/AGENT-INTERFACE.md`; `npm run
  bench:ansi` reports `outputIdentical: true`, `decision: "keep"` and a
  production median within the 500 ms budget.
- **B-068 opt-in producer-path redaction** — resolved on 2026-12-31 in
  `opt-in-path-redaction` (implementation `87baf8d`, evidence
  [`evidence.md`](../openspec/changes/archive/2026-12-31-opt-in-path-redaction/evidence.md)):
  `--redact-paths` / `redactPaths` (and `EmailOptions.redactPaths` for snippets)
  opt in (off by default) to canonical display-path redaction of home/absolute
  tokens in producer failure/hook/run-hook/earlier-attempt messages,
  plain/text/log/HTML/JSON/uri-list/CSV attachment bodies, HTML search/copy
  text, JSON step messages, CI/index output and opt-in email snippets, with
  `[redacted-path]` for empty or unstable display results. Raw producer text
  stays the default evidence and default output bytes stay identical; the
  filter is path-only (no secrets/tokens, OCR/media, relative paths, network
  URLs with non-`file:` schemes, `~/` or single-backslash roots; `file:` URL
  paths are in scope). Bare slash-led tokens with at least two segments (for
  example `GET /api/users` -> `GET api`, `/foo/i` -> `foo/i`) and
  space-continued path-like words are accepted path-shape trade-offs;
  host-retention forms are shortened with the canonical host kept
  (`//example.com/home/<user>/proj/file.js` -> `example.com/proj/file.js`, bare
  `\\server\share` -> `server/share`); JSON-escaped UNC, four-slash `////`,
  attachment names and Playwright annotation/scenario descriptions stay raw.
  `--capabilities` stays schema-1.
  The approved 0.6.1 limit (reports shared with
  an untrusted audience, a user asks for scrubbing, or a CI provider flags the
  path) drove this opt-in trigger; evidence used inline synthetic before/after
  inputs (Cucumber-js failure stack and PetClinic-style `system-out` lines).
- **B-025 email metadata** — resolved on 2026-12-30 in `email-metadata` (#48;
  implementation `491575a`, evidence
  [`evidence.md`](../openspec/changes/archive/2026-12-31-email-metadata/evidence.md)): opt-in
  `--email-meta` / `EmailOptions.includeMetadata` with `metadata` adds one
  sanitized, 200-code-point-capped, HTML-escaped plain-text metadata block from
  explicit `--meta` entries between the metrics and failed list under the
  localized `email.metadataLabel` (`Metadata` / `Metadaten`), with no links, no
  ambient git/CI probing, unredacted opt-in documented, empty entries omitted,
  duplicate keys last-wins, default bytes and `--capabilities` unchanged; the
  earlier S16 failure-snippet subset stays resolved below.
- **B-088 Internal-seam template wording** — resolved on 2026-12-30 in
  `seam-template-doc-wording`: added the maintained template doc
  `docs/agents/internal-seam-template.md` (linked from `AGENTS.md` and
  `docs/README.md`) with the corrected per-bundle bundle-delta expectation:
  state the expected direction per bundle (a consumer bundle shrinks only if it
  carried both copies of the deduplicated code; esbuild rename cascades
  propagate through unrelated locals), treat ±500 B per bundle as a diagnostic
  trigger (diagnose and record any leave; PCA runs), and treat a delta above
  2 % per bundle as a hard stop. Acceptance criteria remain in `design.md` with
  `skip_specs: true`; frozen archived precedents, historical 0.9.0 exception
  notes and tests are untouched.
- **B-053 Container install smoke** — resolved on 2026-12-30 in
  `container-install-smoke` (#45; Red tests from the approved contract,
  implementation `b32be81`, local smoke evidence `bced563`):
  `scripts/container-smoke.mjs` (Node built-ins only, digest-pinned
  `node:22-alpine` and `node:22-slim` single source) installs the checked
  `tolkira-<version>.tgz` into clean volumes and verifies installed-CLI legacy
  JSON, Messages and JUnit reports with `--network none`, non-empty HTML
  markers, matching schema-2 summaries and Messages `--fail-on failed` exit 3;
  the standalone `.github/workflows/container-smoke.yml` runs on `push` to
  `main` and `workflow_dispatch` only, and the release `package` job runs the
  same smoke after digest recording and before SBOM/upload. Green run
  `52842081387` (`workflow_dispatch`, `bced563`) and the local Docker Desktop
  smoke passed both images (Node v22.24.0, npm 10.9.9; 105 entries, 0 `.map`);
  the push run `52842054124` was superseded/cancelled under the workflow
  concurrency group. Docs updated in `docs/CI.md`, `docs/LIMITATIONS.md`,
  `docs/ARCHITECTURE.md`, `CONTRIBUTING.md` and evidence recorded in
  `docs/DROP-IN-VALIDATION.md`; issue #45 closure stays with the coordinator.
- **B-051 outline-coordinate helper** — resolved on 2026-12-25 in #44
  `codebase-structure-ratchet`: outline coordinate formatting lives as
  `outlineCoordinate` in shared `src/report/facts.ts` (which also hosts shared
  status/count/duration fact helpers used by `model.ts` and `summary.ts`);
  `outlineCoordinate` is called by `exampleCoordinateFor` in
  `src/report/index-run.ts` (used by `summary.ts`), `src/render/format.ts`,
  `src/render/incident.ts` and `src/render/scenarios.ts`, keeping labels equal.
- **B-079 CLI options extraction** — resolved on 2026-12-25 in #44
  `codebase-structure-ratchet`: `planOptions` and `CliOptions` moved out of
  `src/cli/plan.ts` into `src/cli/options.ts` (291 lines), leaving `plan.ts`
  at 326 lines with `CliPlan` and `planCli`; `src/cli/execute.ts` deduplicates
  its write-error wrappers through one `writeOutput` helper and merges the
  manifest artifact loops (`fileArtifactsFor`/`writeManifestFor`).
- **B-081 typed `STATUS_CLASSES` map** — resolved on 2026-12-25 in #44
  `codebase-structure-ratchet`: `STATUS_CLASSES` in `src/render/trends.ts` is
  typed `Record<ReportStatus, string>`, the `?? 'unknown'` fallback is
  preserved, and the stale scroll-offset comment was corrected to reference
  the shared inline client script.
- **B-082 private `REPORT_STATUS_SET`** — resolved on 2026-12-25 in #44
  `codebase-structure-ratchet`: the set is module-private with a JSDoc line,
  and `src/report/status.ts` guard tests run black-box through `isReportStatus`.
- **B-084 canonical render byte pins** — resolved on 2026-12-25 in #44
  `codebase-structure-ratchet`: the 10 option-variant hashes were consolidated
  into the canonical full-document table in
  `test/render/render-characterization.test.ts` (`+2`/`-3` static `expect(`
  lines, net `-1`), every hash value preserved, the 3 duplicate `row.sha256`
  lines removed from the chunk/CLI suites while byte-equality checks remain,
  and `test/helpers/asset-pins.ts` shares the client and CSS hash literals.
- **B-076 final attempt label** — resolved on 2026-12-22 in S19 of
  `ci-gate-agent-model` (meta-issue #38; Red `7bd3c24`): retried scenarios with
  rendered earlier attempts show the localized `report.finalAttemptMeta` label
  (`Final attempt` / `Letzter Versuch`) in scenario detail and incident metadata
  instead of the raw `Attempt: <n>`; earlier attempts keep their positional
  labels and order, single-attempt/no-earlier-attempt scenarios keep the exact
  `Attempt: <n>` bytes, and the summary `attempt` stays the raw producer index.
  Catalog key count is 231 in both locales; default non-retried report bytes,
  client script and machine surfaces are unchanged; the retried Playwright
  characterization fixture hash was updated intentionally. Details in
  [`s19-evidence.md`](../openspec/changes/ci-gate-agent-model/s19-evidence.md).
- **B-021/B-022 page header and page numbers** — resolved on 2026-12-22 in S18
  of `ci-gate-agent-model` (meta-issue #38; Red `e8511ad`): opt-in CLI
  `--pdf-header`/`--pdf-page-numbers` (booleans requiring `--pdf`, invalid or
  `=value` forms exit 2 before reads/writes) and API `PdfOptions.header?`,
  `pageNumbers?`, `title?` (validated before engine launch; title default
  `Tolkira report`, ignored without header). Enabled options set
  `displayHeaderFooter: true` with a centered 8 px escaped/capped/sanitized
  title header and a language-neutral `pageNumber`/`totalPages` footer; the
  disabled template stays empty and neither auto-adds URL/date/path (caller
  text is literal and not path-redacted). Default
  A4/Letter print options and bytes, capabilities, default report/summary bytes
  and catalogs stay unchanged. Custom footer text was later resolved in the
  0.11.0 `pdf-footer-text` slice (`--pdf-footer`/`PdfOptions.footer`).
  Details in
  [`s18-evidence.md`](../openspec/changes/ci-gate-agent-model/s18-evidence.md).
- **B-030 Letter paper subset** — resolved on 2026-12-22 in S17 of
  `ci-gate-agent-model` (meta-issue #38; Red `bf206df`): `--pdf-format a4|letter`
  (exact lowercase, default `a4`, requires `--pdf`, invalid/empty/missing exits 2
  before reads/writes) and `PdfOptions.format?: 'a4' | 'letter'` (default `a4`,
  invalid rejects before engine launch) map to Chromium `format: 'A4'`/`'Letter'`
  with existing margins/print options/offline behavior and unchanged default
  A4 options/bytes; capabilities unchanged. Custom paper dimensions were
  resolved later in the 0.11.0 `pdf-paper-size` slice (`--pdf-paper`/`paper`).
  Details in
  [`s17-evidence.md`](../openspec/changes/ci-gate-agent-model/s17-evidence.md).
- **B-025 error-snippets subset** — resolved on 2026-12-22 in S16 of
  `ci-gate-agent-model` (meta-issue #38; Red `e7c816f`): opt-in
  `--email-errors` / `EmailOptions.includeErrors` adds one short failure snippet
  per listed failed row (shared failure-message selection, ANSI/OSC/C0/C1/bidi
  stripped, whitespace collapsed, 200-code-point cap with ellipsis, HTML-escaped
  under localized `email.errorLabel` `Error`/`Fehler`, empty messages omitted,
  unredacted producer text documented, default bytes unchanged, 50 typical
  long rows under 100 KB, escape-heavy names or messages can exceed it);
  `--meta` in the email was left open under B-025 at that point (now resolved
  in 0.10.0 `email-metadata` (#48); see the Resolved B-025 entry above). Details
  in [`s16-evidence.md`](../openspec/changes/ci-gate-agent-model/s16-evidence.md).
- **B-026 Configurable failed-scenario cap** — resolved on 2026-12-22 in S15
  of `ci-gate-agent-model` (meta-issue #38; Red `07fd355`): `--email-limit <n>`
  (strict integer 1–50, default 5, requires `--email`, invalid exits 2 before
  reads/writes) and `EmailOptions.maxFailed` (1–50, default 5, invalid throws)
  cap the email failed list; existing localized `email.moreFailures` plural
  covers the rest, no catalog key, default email bytes unchanged, 50 typical
  long-name rows stay under 100 KB (escape-heavy names can exceed it); details in
  [`s15-evidence.md`](../openspec/changes/ci-gate-agent-model/s15-evidence.md).
- **B-097 CodeQL test/fixture findings** — resolved on 2026-12-22 in S23 of
  `ci-gate-agent-model` (meta-issue #38; Red `8e4cc9b`, implementation
  `28144e1`/`2599899`/`b1f6589`/`6118d55`, follow-up `d5908ac`; evidence in
  `openspec/changes/ci-gate-agent-model/s23-evidence.md`). #14–#23 refactored
  to one-handle `snapshotFile` snapshots (#16/#17 single reads), #34 conditional
  `fillStyle`, #6 replaced with the linear HTML-compliant script/end-tag test
  scanner and code-point lint fixes; follow-up #48 uses a handle snapshot and
  #49/#50 pass read-only open mode `0o600` for the bench static server. Golden
  HTML fixtures were not edited. After the test-code fixes were verified
  post-push (CodeQL run `51088208895` on `d5908ac`), the 12 user-approved
  golden-fixture alerts #24–#33/#35–#36 were dismissed as `used in tests` with
  comment `Static render-golden HTML fixture containing the report's embedded
  client script; not shipped product code.` and each was verified via GET
  (`state=dismissed`, exact reason/comment). Fixed S23 alerts: #7–#23, #34,
  #48–#50; overall open alerts #3 (S21 `src/render/chunks.ts`) and #6 (S23
  helper) remain only on the stale disabled default-setup dynamic instance
  from `d712cdc` — both current advanced-run instances are fixed and neither
  was dismissed; no CodeQL settings or `paths-ignore` changes. Scorecard
  code-scanning alerts #37–#47 are separate. 2026-12-23 S20-B read-only API
  re-check (S20-B snapshot, 15 CodeQL open): at that point stale
  default-setup #3/#6, twelve regenerated golden-fixture alerts
  #88–#91/#93/#94/#96–#101 after S24–S26 fixture script line shifts (#92/#95
  are `state: fixed`) and high #87 (`js/incomplete-multi-character-sanitization`
  on `test/pdf-header-s18.test.ts:94`) were open alongside 10 Scorecard alerts
  (#37–#43/#45–#47; #44 FuzzingID `state: fixed`); S20-B did not dismiss or
  silently drop them. S20-C update (2026-12-23T21:07:42Z fresh GET): #87 is
  `state: fixed` (`fixed_at` 2026-12-23T20:56:02Z) by test-only `b51099a`
  (verified by CodeQL run `51435711274` on `0164f68`), not dismissed. 24 alerts
  were open in that snapshot (14 CodeQL + 10 Scorecard). Final disposition on
  2026-12-23 with explicit user approval: the 12 regenerated golden-fixture
  alerts (#88–#91, #93, #94, #96–#101) were dismissed as `used in tests` and
  stale default-setup #3/#6 as `false positive` with fix comments (all 14
  read back `state: dismissed` with matching `dismissed_reason`). Fresh
  `state=open` query after dismissals: **0 CodeQL open and 10 Scorecard open**;
  the 10 Scorecard alerts stay documented as expected open for 0.9.0 with
  per-check reasons in `SECURITY.md` (only #37 `BranchProtectionID` is due to
  unprotected `main`; #38–#43 are Scorecard `npmCommand` findings, #45 is
  repository age, #46 is no reviewed/approved changesets and #47 is no OpenSSF
  Best Practices badge).
- **B-096 CodeQL script findings** — resolved on 2026-12-22 in S23 (commits
  `b1f6589` and `d5908ac`). `scripts/bench-compare-contract.mjs` creates
  fixtures/runners via stale-link removal + exclusive `open(..., 'wx', 0o600)`
  handle write/close; `scripts/bench-compare.mjs` exports `serve` and serves
  through one opened handle per file (directory check on the handle, index
  open, handle read, close in `finally`, read-only open mode `0o600`);
  `scripts/stress.mjs` reads the output once through a handle and derives
  `htmlBytes` from the buffer. Stress probe 100 passed with unchanged
  `htmlBytes: 236546`; bench tests 27 passed/2 skipped on Windows (POSIX
  `0600`/symlink cases covered on POSIX CI); alerts #7–#11 and follow-up
  #49/#50 fixed and verified.
- **B-095 CodeQL input source findings** — resolved on 2026-12-22 in S23
  (`28144e1`). `src/input/load.ts` reads through the shared `src/sidecar.ts`
  `readCappedText` non-blocking single-handle helper (extended with optional
  `stripBom`/`onSize`; intentional `dist/sidecar.d.ts` declaration manifest
  re-pin `ad8f3b07…` only, no ceilings raised); `src/compat/options.ts` keeps
  the same handle pattern module-locally (non-blocking open, `handle.stat()`
  regular/cap checks, bounded `handle.read()`, close in `finally`). Loader
  preserves raw bytes/BOM, duplicate hashing, cap order and parser/CLI
  prefixes; compat keeps exact warnings/order/valid selection and total-cap
  rejection before reading the next file. Final bundles: cli 479,339 B (161 B
  free), index 409,404 B (96 B free), compat 18,696 B (19 B free). Alerts
  #12/#13 fixed and verified post-push (run `51088208895`), host rows 1–5
  re-run byte-identical 34/34. POSIX FIFO/device/symlink-swap tests skip on
  Windows and run on POSIX CI.
- **B-085** — resolved on 2026-12-22 in S23 (`2599899`): history `readError`
  and the reachable `storedSchema` write-peek I/O catch now flatten both file
  and detail through `oneLine`; ordinary messages unchanged, regressions pin
  no raw control characters and target left untouched.
- **B-086** — resolved on 2026-12-22 in S23: reconciled against the existing
  `test/history-window.test.ts:486-503` row, confirmed to pin exact 1,048,576
  bytes accepted and +1 rejected; no duplicate row added.
- **B-087** — resolved on 2026-12-22 in S23: shared probes in
  `test/fs-probes.ts` across baseline-reader, sidecar-reader, path-identity,
  cli-output-scan, compat, cli-plan-paths and logo-bounded-read-s7 with skip
  guards preserved (Red commit `8e4cc9b`). Residual unhoisted probe copies in
  `test/playwright-attachment-roots.test.ts` and the inline junction/symlink
  try/catch copies listed in `red-run-s23.md` remain a backlog trigger: the
  next change touching one of those files or adding another probe copy; then
  hoist into `test/fs-probes.ts` preserving skip guards.
- **B-090** — resolved on 2026-12-22 in S23: `test/path-identity.test.ts` pins
  zero filesystem I/O in `isContained` via passthrough `node:fs` and
  `node:fs/promises` mocks preserving/spying `realpathSync.native`; module
  under test is not mocked and existing table rows stay intact (Red commit
  `8e4cc9b`).
- **B-067 Display-URI hardening** — resolved on 2026-12-21 in the S9
  canonicalize-then-redact revision of `ci-gate-agent-model` (meta-issue #38;
  superseding the earlier raw-span-map history kept below in old tasks):
  `src/display-path.ts` builds one canonical stream of visible Unicode code
  points plus internal `GAP` tokens (never emitted) and applies one gap-aware
  redaction pass shared by `displayUri`/`analyzePath`. Percent decoding
  reaches a fixed point across all layers with strict UTF-8 and
  gap-transparent `%HH` recognition and absorption through a single
  left-to-right stack reducer; a terminal/control state machine handles 7-bit
  and 8-bit escapes, the deferred CSI drive-colon guard, OSC/DCS/APC/PM/SOS
  termination, unterminated consume-rest, lone surrogates, noncharacters and
  controls. Redaction covers repeated `file:` prefixes, authority userinfo,
  scoped fail-closed authority `@` folding across segments `0..k` with a
  home-marker discriminator preserving ordinary path `@` and documented
  privacy-first over-drops, hidden authority home-root preservation via a
  synthetic home segment before path processing (with visible `@` as a marker
  boundary), gap-aware home markers, dot/`..` home-root protection, drive/file
  removal before `mnt`+letter order, and relative paths that are never
  home/drive/file/dot-redacted. The implementation is linear (O(n) including
  malformed input), stateless (no global mutable state), idempotent and has no
  pass cap, cache, recursion or raw boundary maps. Stored baseline URIs are
  re-normalised through `displayUri` when compared, so not every old baseline
  is a different identity: mismatches arise where the fallback feature changed
  or the old display text differs after re-normalisation; old baseline
  fallbacks may still render stale user-name text until re-baselined with
  0.9.0 (no automatic migration). Raw `ReportModel` URIs, attachment/log
  bodies and compatibility sidecar raw URIs stay unchanged.
  Evidence: `test/display-uri-s9.test.ts`,
  `test/display-uri-utf8-s9.test.ts`,
  `test/display-uri-hardening-s9.test.ts`,
  `test/display-uri-cli-s9.test.ts`, `test/display-uri-docs-s9.test.ts`,
  `test/display-uri-extra-s9.test.ts`,
  `test/display-uri-perf-s9.test.ts`,
  `test/fixtures/messages/display-uri-s9.ndjson` and
  `red-run-s9-revision.md`; docs updated in `AGENT-INTERFACE.md`,
  `LIMITATIONS.md`, `ARCHITECTURE.md`, `CI.md`, `CHANGELOG.md` (including the
  Breaking migration note) and `tasks.md`. Declarations, build-parity pins,
  default report hash and raw attachment/log/compat surfaces stay unchanged;
  bundles fit existing ceilings. Measured on the fixer host (Windows 11,
  Node v26.15.1) after the round-2 fixer: all 50 perf rows pass in fresh
  coverage-free children (~70 s); malformed `%ZZ/` 1/2/4/8 MB medians
  211/432/849/1,677 ms (ceilings 3,000/4,000/6,000/12,000 ms), `%`
  103/217/401/836 ms, `%2` 112/230/434/886 ms; calibrated 4x scaling pairs
  keep small medians at 26–35 ms with a tight `small * 12 + 20 ms` guard
  (nested percent wrap 60k/240k 28.8/100.5 ms, alternating 28.2/93.5 ms,
  interleaved 200k/800k 35.1/145.1 ms, nested colon-CSI 150k/600k
  30.5/139.2 ms, decoded-control `%0\u00071` gap-run 60k/240k relative
  26.0/110.1 ms and absolute 30.8/131.8 ms; chained home decoys and nested
  home markers likewise 4x-linear), and the old quadratic implementation took
  1,386/5,615 ms at 60k/120k repeats (~4x per doubling), so it fails the
  `%0\u00071` row and its 3 s ceiling. Worst 4 MB memory rows: peak heap
  211.7 MiB on lowercase C1/ESC final repeats (320 MiB ceiling), 181.5 MiB
  invalid `%C3%28`, 175.1 MiB control-joined UTF-8, 173.2 MiB `%0\u00071`,
  168.0 MiB C1 CSI repeats, 144.5 MiB single control `%07`, 144.1 MiB single
  decoded `%25`; peak RSS at most 285.7 MiB (448 MiB ceiling), retained heap
  at most 9.0 MiB, peak arrayBuffers 19.07 MiB and peak external 19.07 MiB
  (96/128 MiB ceilings; the per-token metadata arrays add ~5 bytes/token).
  Cross-host CI matrix evidence (final, 2026-12-22): run `50918535762` on
  `2bfeafe` (product code same as `454bc89`) is green/conclusion success:
  Linux Node 22/24/26 and Windows Node 22 `check` jobs green including the S9
  perf suite rows (fresh coverage-free children), plus hygiene, workflows,
  package and e2e Linux (5m57s) green; e2e-macos first attempt was cancelled
  in the runner queue before steps (no test failure) and rerun job
  `157192262319` passed in 6m6s on Chromium/Firefox/WebKit. Detailed
  timings/memory above remain local Windows 11 Node v26.15.1 evidence.
  Final review: all 9 blind reviewers PASS after 3 fixer rounds, no
  rejected/deferred findings. Host rows recorded in `2bfeafe`
  (`docs/DROP-IN-VALIDATION.md` S9 block): packed tarball
  `tolkira-0.8.0.tgz` 837,269 B / 100 entries, SHA-256
  `318A991FAA09A9E7BD082C9B2338150231B1FA661E15692D314B567B8BB225C4`; all 5
  pinned hosts PASS, all 69 host output files byte-identical to S8, 139
  packed-CLI privacy/canonical probes 0 failures, 5/5 browser smoke.
  Bundles after round-2 fixes: `dist/cli.js` 479,370 B (ceiling 479,500,
  headroom 130), `dist/index.js` 409,435 B (ceiling 409,500, headroom 65),
  compat ESM 18,367 B (ceiling 18,715) and CJS 300 B (ceiling 306).
  Readability/size waiver: `src/display-path.ts` is 1,118 lines
  rather than the 400–700 line target, with pure percent decoding
  (`decodePercent`/`decodeSuffixStart`/UTF-8 helpers), one terminal stripper
  state machine (`TermState`/`step`/`spanGap`/`fireGuard`) and the gap-aware
  redactor/path parser (`trim`/matchers/`analyze`) separated in one module;
  trigger: the next `src/display-path.ts` change or a second module needing
  its internals, then split it into modules with the required build-parity
  update.
- **B-069 Featureless Messages grouping** — resolved on 2026-12-20 in S8 of
  `ci-gate-agent-model` (Red `b8ba71f`, implementation `93c156d`, fixer
  `1eeaa5f`, second-round fixer `2173cd4`; meta-issue #38): Messages pickles
  without a `gherkinDocument`
  feature get one
  deterministic synthetic feature per source from the shared `featurelessSource`
  seam (raw pickle URI, else one shared fallback key when missing or empty),
  named `displayUri(uri)` or `Feature` when the display URI is empty, with
  keyword `Feature` and empty tags, backgrounds and description. Synthetic rows
  append after real features in model order and follow the existing
  exception-first HTML order; real features win for a shared URI or scenario id
  (the first feature document wins for a duplicate URI; a duplicate scenario id
  uses the last definition). One shared
  `featureForPickle`/`featureDocumentUris`/`featureNameForPickle` seam aligns
  the model feature heading, summary, HTML detail meta and baseline identity: a real feature with a missing, empty or whitespace-only name uses
  the same `displayUri(uri)`/`Feature` fallback as a synthetic row, resolved
  from that feature document's URI so mixed-URI pickles agree, while a named
  real feature keeps its name. Summary `counts.features` and
  `scenarios[].feature` include the synthetic features, baseline identity
  matches new fallback rows, and old 0.8 `feature: ""` baselines for featureless
  rows or blank-named real features (`feature: ""` or whitespace) are different
  identities documented for re-baselining with 0.9.0. The HTML
  feature/matrix source label and triage tooltip are suppressed when identical
  to the feature name; an empty or whitespace-only scenario name shows the
  localized
  `report.unnamedScenario` (`(unnamed)`/`(unbenannt)`) UI fallback in row,
  incident, triage, copy metadata and search while summary `name` stays raw,
  and the inline failure-copy attribute uses the rendered fallback for a
  whitespace-only name. Distinct raw sources that collapse to the same display
  fallback stay separate
  rows with the same visible heading (accepted limit in `LIMITATIONS.md` with a
  user-report trigger); the uncapped synthetic display name is a recorded
  decision with trigger below (2,000+ character retention pinned). Ordinary
  named real-feature inputs stay byte-identical (report hash
  `d941cd76…`, goldens, characterization and public declarations unchanged);
  intentional build-pin moves: internal `dist/report/index-run.d.ts`,
  `dist/render/format.d.ts`, `dist/i18n/catalogs.d.ts` and the declaration
  manifest hash. Evidence: `test/fixtures/messages/featureless.ndjson`,
  `test/featureless-messages-s8.test.ts`,
  `test/featureless-messages-cli-s8.test.ts`,
  `test/featureless-messages-docs-s8.test.ts` and
  `test/e2e/featureless.spec.ts`; docs updated in `AGENT-INTERFACE.md`,
  `LIMITATIONS.md`, `ARCHITECTURE.md`, `CI.md`, `CUCUMBER-COMPATIBILITY.md`,
  `I18N.md`, `PLAYWRIGHT-JSON.md`, `GLOSSARY.md`, `DROP-IN-VALIDATION.md`,
  `red-run-s8.md` and `openspec/changes/ci-gate-agent-model/design.md`/
  `proposal.md`. Gate on final code `2173cd4`: `npm run check` green (153 files
  / 2,963 passed / 58 skipped, 95.68 % statements;
  typecheck/lint/knip/format/build), `npm run test:e2e` green (569 passed / 10
  skipped on Chromium, Firefox and WebKit), `npm run package:check` (100
  entries), `openspec validate ci-gate-agent-model --strict` and `npm run
  hygiene` green; default report hash `d941cd76…` unchanged. Intentional build
  pins: `dist/report/index-run.d.ts` `e1e12032…`, `dist/render/format.d.ts`
  `2c76d2c6…`, `dist/i18n/catalogs.d.ts` `034026e7…` and declaration manifest
  `e63e5a2b…`; public declarations/compat bundles untouched. Bundles
  `dist/cli.js` 458,389 B (ceiling 465,359, headroom 6,970) and
  `dist/index.js` 388,454 B (ceiling 407,672, headroom 19,218). Tasks 8.1 and
  8.2 ticked. Final host rows 1–5 closed on packed `tolkira-0.8.0.tgz` at HEAD
  `1eeaa5f` (797,155 B, 100 entries, SHA-256 `4811CC7B...`, version literal
  0.8.0): pinned real-feature host inputs were compared with the refreshed S4
  evidence, 69 files with 62 byte-identical (default/static/German/baseline
  HTML, summaries, static baseline, shim and sidecar); the 7 baseline Markdown
  CI bodies differ only by S6's intentional `Duration` -> `Test time` label
  (+1 B), with new hashes in `docs/DROP-IN-VALIDATION.md`. Chromium smoke, CSP,
  filter/URL/live counts, print and no-overflow checks passed; feature/scenario
  counts intact. Second-round fixer `2173cd4` re-ran all five host rows from a
  fresh packed tarball on the same pinned inputs: all 69 host output files are
  byte-identical to the `1eeaa5f` outputs, so the S4 comparison and Chromium
  smoke results are unchanged (`docs/DROP-IN-VALIDATION.md` addendum).
  Residuals: the duplicate fallback visible heading remains the accepted
  `LIMITATIONS.md` limit; B-067 display-URI edge classes remain for S9; host
  suites/Maven/Docker and actual PDF/email/German baseline host variants were
  not rerun, and featureless-specific browser coverage is fixture/e2e.
  Third-round fixer `7f65b6b` resolved the remaining DAR/CR findings without
  changing default bytes or weakening Red tests: real-feature fallback URI
  resolves from the feature document across heading, detail, summary and
  baseline identity even for mixed-URI pickles; whitespace-only scenario names
  emit the rendered localized fallback in inline failure-copy metadata; both
  S8 delta specs were corrected and guarded; the hostile fixture pins
  >2,000-character synthetic feature-name retention; migration notes,
  GLOSSARY, proposal and tasks wording cover blank-named real-feature
  baselines and precedence. Final gate on `7f65b6b`: `npm run check` green (153
  files / 2,967 passed / 58 skipped, 95.68 % statements;
  typecheck/lint/knip/format/build), `npm run test:e2e` green (572 passed / 10
  skipped on Chromium, Firefox and WebKit), `npm run package:check` (100
  entries), `openspec validate ci-gate-agent-model --strict` and
  `npm run hygiene` green; default report hash `d941cd76…` unchanged. New
  intentional pins vs `2173cd4`: internal `dist/report/index-run.d.ts`
  `f3c1e8f2…` and declaration manifest `98da55b3…`; public declarations/compat
  untouched; bundles `dist/cli.js` 459,101 B (ceiling 465,359, headroom 6,258)
  and `dist/index.js` 389,166 B (ceiling 407,672, headroom 18,506). Packed
  `tolkira-0.8.0.tgz` at `7f65b6b` (799,418 B, 100 entries, SHA-256
  `C8AEB322...`) re-ran all five pinned host rows: all 69 host output files are
  byte-identical to the `1eeaa5f` outputs (`docs/DROP-IN-VALIDATION.md`
  addendum). Fourth-round fixer `560db59` resolved the remaining Low
  CMP/DAR/STR/UXR findings with docs/specs/tests-only changes (no `src/`
  change): ordinary named real-feature byte identity is qualified and name
  equality split from bytes in the `report-rendering` delta, the
  empty/whitespace-only scenario-name fallback contract and pins were added,
  shared helper names/guards use
  `featureDocumentUris`/`featureNameForPickle`, and the whitespace-only copy
  e2e targets a non-incident row in English and German. Gate on `560db59`:
  `npm run check` green (153 files / 2,967 passed / 58 skipped, 95.68 %
  statements), `npm run test:e2e` green (572 passed / 10 skipped on Chromium,
  Firefox and WebKit), `npm run package:check` (100 entries),
  `openspec validate ci-gate-agent-model --strict` and `npm run hygiene` green;
  default report hash `d941cd76…`, build pins and bundles (`dist/cli.js`
  459,101 B, headroom 6,258; `dist/index.js` 389,166 B, headroom 18,506;
  compat 18,367/300 B) unchanged; host bytes/tarball evidence from `7f65b6b`
  remain valid (no host re-run required). Tasks 8.1 and 8.2 remain ticked.
  Fifth-round fixer `6516e03` resolved the remaining Low CMP/DAR wording
  findings with docs/spec/test-only changes (no `src/` change; production code
  unchanged since `7f65b6b`): the `Named real feature byte exceptions` scenario
  covers empty or whitespace-only scenario names and the localized fallback
  surfaces, the docs guard pins the new wording, and the fourth-round DROP-IN
  note records `560db59`'s docs-guard test change plus `0f8f040` evidence-only
  docs/guard pins with the docs test re-run afterward. Gate on `6516e03`:
  `npm run check` green (153 files / 2,967 passed / 58 skipped, 95.68 %
  statements), `openspec validate ci-gate-agent-model --strict` and `npm run
  hygiene` green; default report hash `d941cd76…`, build pins and bundles
  (`dist/cli.js` 459,101 B, headroom 6,258; `dist/index.js` 389,166 B, headroom
  18,506; compat 18,367/300 B) unchanged; host bytes/tarball evidence from
  `7f65b6b` remain valid (no host re-run required). Tasks 8.1 and 8.2 remain
  ticked.
  Sixth-round fixer `1c2fefb` corrected the fourth-round guard-assertion count
  wording in `docs/DROP-IN-VALIDATION.md` and `red-run-s8.md` (`0f8f040` added
  11 guard assertions across 23 added test lines, not 23 guard assertions)
  with docs-only changes (no `src/` change; production code unchanged since
  `7f65b6b`). Gate on `1c2fefb`: `npm run check` green (153 files / 2,967
  passed / 58 skipped, 95.68 % statements), `openspec validate
  ci-gate-agent-model --strict` and `npm run hygiene` green; default report
  hash `d941cd76…`, build pins and bundles (`dist/cli.js` 459,101 B, headroom
  6,258; `dist/index.js` 389,166 B, headroom 18,506; compat 18,367/300 B)
  unchanged; host bytes/tarball evidence from `7f65b6b` remain valid (no host
  re-run required). Tasks 8.1 and 8.2 remain ticked.
- **B-078 Bounded logo read and linear SVG prefix scanner** — resolved on
  2026-12-20 in S7 of `ci-gate-agent-model` (Red `a3ff570`, implementation
  `1b85718`, fixer pass; meta-issue #38). This is the user-approved Focus
  Bundle override (D7) of the backlog note that B-078 should be a standalone
  dedicated OpenSpec change; S20 records the override in the 0.9.0 release
  notes. `readLogo` now opens the logo once read-only and non-blocking where
  supported, `fstat`s the opened handle, rejects directories, FIFOs, devices
  and non-regular symlink targets with the new documented `Logo is not a
  regular file.` error (on POSIX, a socket fails closed at open with the OS
  error), rejects a known size over 2 MB, reads at most `MAX_LOGO_BYTES + 1`
  bytes in a loop (rejecting post-open growth), validates magic bytes on the
  bounded buffer, closes the handle on every path and keeps valid data URIs
  and report bytes unchanged. The SVG prefix check is a linear,
  backtracking-free scanner over the same 1,024-byte prefix (optional XML
  declaration, optional DOCTYPE with quote and internal-subset tracking,
  repeated comments, then `<svg` with a word boundary), replacing the
  ReDoS-prone regex; CodeQL alert #1 was verified fixed remotely on 2026-12-20
  via `gh api repos/Silasoa/tolkira/code-scanning/alerts/1` (`state: fixed` on
  `refs/heads/main`, updated 2026-12-20T02:33:19Z). Evidence:
  `test/logo-bounded-read-s7.test.ts`, `test/logo-read-handle-s7.test.ts`,
  `test/logo-svg-scanner-s7.test.ts`, `test/logo-cli-s7.test.ts` and
  `test/logo-handle-extra-s7.test.ts` cover formats, exact 2 MB/cap+1, growth,
  short reads, directory/missing/unreadable, POSIX FIFO/device/socket, symlink
  swaps, valid/malformed DOCTYPE internal subsets and quoted `>`, CLI exit 2
  before input parsing with no partial output, and adversarial SVG
  `<!--`/`-->`/`<?xml`/DOCTYPE prefixes with bounded child-process time; POSIX
  rows skip cleanly on Windows. Docs updated in `SECURITY.md`,
  `docs/LIMITATIONS.md`, `docs/ARCHITECTURE.md`, `docs/AGENT-INTERFACE.md` and
  the S7 host-smoke record in `docs/DROP-IN-VALIDATION.md`. Gate:
  `npm run check` (150 files / 2,927 passed / 58 skipped, 95.64% statements),
  `npm run package:check`, `openspec validate ci-gate-agent-model --strict` and
  `npm run hygiene` green; default report hash `d941cd76…` and logo report pin
  `fdd6b83c…` unchanged; bundles `dist/cli.js` 455,742 B (as-run +8% ceiling
  456,898, headroom 1,156) and `dist/index.js` 385,805 B (as-run +8% ceiling
  400,259, headroom 14,454) at `7c83f92`, later raised to +10% ceilings
  465,359/407,672 by `42e062f`; declarations and build parity pins unchanged.
  DTD comment/PI inside an internal subset is a recorded decision below. The
  implementer and fixer addenda in `red-run-s7.md` record the extra tests and
  host smoke without weakening any Red test.
- **CI summary labels** — resolved on 2026-12-20 in S6 of
  `ci-gate-agent-model` (Red `1b908a8`, implementation `269db2d`, fixer pass
  resolving DAR/SEC/STR/SCR/CR findings; meta-issue #38): `--ci markdown` uses
  `Test time` in the counts table; GitHub, Azure and generic final count lines
  use `scenarios with results` (including empty and run-failed runs) while
  counts, caps and truncation stay unchanged. Review set SCR/CR/SEC/STR PASS;
  DAR findings fixed (history-revision surfaces and aligned-label 0.9 floors
  documented, scoped S6 docs pins and whole-doc stale-label guards, stale
  CI-unchanged claims removed, Red addendum). Gate: `npm run check` (145 files /
  2,838 passed / 51 skipped), `npm run package:check`,
  `openspec validate ci-gate-agent-model --strict`, `npm run hygiene` and S5
  index/CI re-verification green; report hash `d941cd76…` unchanged; bundles
  `dist/cli.js` 453,174 B (ceiling 456,898), `dist/index.js` 385,805 B
  (ceiling 400,259); no host rows required for S6 per design. Residual: S12
  public README/snippet positioning refresh completed 2026-12-22.
- **History `revision` field** — resolved on 2026-12-20 in S6 of
  `ci-gate-agent-model` (Red `1b908a8`, implementation `269db2d`, fixer pass;
  meta-issue #38; 0.9 trigger: `--details` exposes sanitized
  `environment.ci.revision`): schema versions 1 and 2 accept an optional
  sanitized `revision` derived only by the shared builder for
  `buildHistoryRun` and `generateReport({ details: true, history })` (trim,
  strip ANSI/OSC/controls/bidi, omit empty, cap 200 code points without
  splitting surrogates); `readHistory`/`writeHistory` validate a stored value
  as a non-empty string within 200 code points, preserve it verbatim, reject
  non-string/empty/over-cap with the existing error path and leave the file
  untouched; the key enters the aggregate id only when present, so old entries
  and default history ids/bytes stay unchanged. `--details` with `--history`
  requires `--json`, `--ci`, `--manifest` or `--index` (`--out --history
  --details` alone exits 2). SEC Low decided: reader/writer sanitization on
  read stays deferred with a trigger (see Decisions). Gate and bundle evidence
  as above.
- **B-077 Markdown artifact index (`--index`)** — resolved on 2026-12-20 in S5
  of `ci-gate-agent-model` (Red `1cba0a4`, implementation `e912e5b`, fixer pass
  resolving DAR/SCR/STR/SEC/CR findings; meta-issue #38): `--index <file>`
  writes a deterministic Markdown artifact index (exact Markdown CI body plus
  `## Artifacts` relative RFC 3986-encoded links to files written before it and
  a planned link to a requested manifest), is a sole/baseline/details surface,
  validates collisions and cross-volume links before reads/writes, writes
  atomically with mode `0600` between `--ci-out` and the manifest, and adds the
  `index` manifest/capabilities kind; report/PDF/email/history/CI/default bytes
  stay unchanged without the flag. STR/SEC/CR passed with findings; DAR/SCR
  blockers were fixed (docs surfaces/orders/collisions, scoped pins and live
  body example, history byte identity, reported symlink skip, shared helper and
  `writeIndexOutput` extraction). Gate: `npm run check` (142 files / 2,786
  passed / 51 skipped, 95.64% statements), `npm run package:check`,
  `openspec validate ci-gate-agent-model --strict` and `npm run hygiene` green;
  report hash `d941cd76…` unchanged; bundles `dist/cli.js` 452,231 B (ceiling
  456,898), `dist/index.js` 385,009 B (ceiling 400,259); no host rows required
  for S5 per design. Residual: S6 (lead decision 2026-12-20) ran next and closed
  without S5 index/CI re-pins (it re-verified them against the aligned labels);
  S12 public README/snippet positioning refresh completed 2026-12-22 (verified
  in S20-B); email baseline depth stays deferred.
- **B-050 Baseline named lists and report change filter** — resolved on
  2026-12-20 in S4 of `ci-gate-agent-model` (Red `6401a72`, implementation
  `d4b37e6`, fixer `1c0800c` resolving review findings A-D, follow-up fixer
  `ce384e2`, budget `8a9a05e`; host/docs handoff `8aeca73`): `--baseline`
  summaries add schema-2 `baseline.newFailures`/`fixed` arrays (50-entry cap,
  sorted, current statuses, no baseline path/id), HTML panels render localized
  named lists capped at 10 with honest `--json` more notes and a localized
  All/New failures/Fixed/Changed filter (URL `?change=` state, AND with
  search/status/tag, static omits the control), and Markdown CI appends
  `### New failures`/`### Fixed` sections capped at 20; no-baseline
  reports/JSON/CI stay byte-identical (`CLIENT_SCRIPT` 15,812 B and
  `REPORT_CSS` 45,310 B unchanged; conditional `BASELINE_CSS` 1,350 B +
  `BASELINE_SCRIPT` 3,133 B = 4,483 B, print rules keep lists whole and panel
  breakable). Gate on final code: `npm run check` (139 files / 2,750 passed /
  47 skipped) and `npm run test:e2e` (560 passed / 10 skipped on
  Chromium/Firefox/WebKit) green. Host rows 1-5 passed on final packed
  `tolkira-0.8.0.tgz` at HEAD `8a9a05e` (779,434 B, 100 entries, SHA-256
  `5E35519C...`, version literal 0.8.0): no-baseline outputs byte-identical to
  0.8.0, baseline arrays/panel/filter/Markdown/static/CSP/Chromium smoke and
  print-media checks verified; baseline HTML/static HTML are +83 B from the
  inline print CSS while summaries/CI stay unchanged; evidence in
  `docs/DROP-IN-VALIDATION.md`. Residual: baseline depth in email stays
  deferred per design 4.4; host suites/Maven/Docker not rerun; actual PDF/email
  and German baseline host variants not rerun (fixture/e2e covers).
- **B-083 DESIGN.md baseline.ts bullet** — resolved on 2026-12-20 in the S4
  fixer pass: `DESIGN.md` now lists `baseline.ts` in the Renderer modules with
  the comparison panel, named lists and row badges; the toolbar/change-filter
  row and client bundle size are refreshed.
- **B-072 tsdown package build** — implemented on 2026-12-19 in
  `2026-12-19-tsdown-build` (spec `3da87d4`, Red `99c2e6e`, migration
  `509b69b`, docs `7934825`, fixer `741cd34`+`f71020b`, doc sync `4c29d36`,
  gate close `25775b3`; archived 2026-12-19, `test-infrastructure` spec synced).
  tsdown 0.23.10 (exact dev pin;
  lockfile nested `rolldown@1.5.1` and `rolldown-plugin-dts@0.31.3`, root
  `rolldown@1.2.19` unchanged) emits the four JS bundles; one
  `tsc -p tsconfig.build.json` pass emits all 74 declarations byte-identically
  (manifest `29f165e7...`, public hashes unchanged); tarball stays 100 entries
  (81 `dist`, no chunks/maps added); built CLI report and all report/output
  hashes unchanged (`d941cd76...`); packed smoke report
  `1a7d1e48...`; bundles -3.33% / -3.25% / -2.35% / -46.14%; build five-run
  median 1.823 s vs 2.162 s pre-change (0.843x; earlier probe 1.671 s vs
  ~2.03 s); `npm run check`, hygiene,
  package:check and e2e (518 passed / 10 skipped) green; old `esbuild.mjs`,
  `tsconfig.compat-cjs.json` and `scripts/copy-compat-cjs.mjs` removed in the
  single revertible migration commit while `esbuild` stays for assets/tests.
  Fixer follow-up adds `scripts/update-build-parity.mjs` (`npm run parity:update`,
  lead approval required, retire fixture/tests with a replaced contract) and
  derives tsdown runtime externals from `package.json`. Two blind review rounds
  (SCR, CR, DAR, STR, SEC) all PASS; CI run 50432679088 on `4c29d36` green.
  D5 build-only DROP-IN exception recorded; PCA not mandated (build-only,
  counter reset by B-056); full host matrix reruns at the next release.
  Deferred non-blocking STR Lows with trigger: the tsdown-config test helpers
  in `test/package-pdf.test.ts` and `test/tooling-config.test.ts` stay
  duplicated (extract when either file changes for another reason); the
  `parity:update` generator has no direct test mode (add `--check` when the
  next baseline change or a parity drift is suspected); `parity:update` writes
  the fixture non-atomically and accepts a free-text `--baseline=` label (dev
  tool, revisit only if it becomes automated). 0.8.0 release re-baseline
  (2026-12-19): `npm run parity:update -- --baseline="0.8.0 release tree at
  4248020 with version literal 0.8.0"` refreshed
  `test/fixtures/build/parity.json` for the post-tsdown 0.8.0 tree (version
  literal and bundle sizes);
  declaration manifest `031c164a...` (`dist/version.d.ts` only), public
  declaration hashes unchanged; report hash unchanged (`d941cd76...`), 74
  declarations, 81 dist entries, 100 tarball entries; bundle baselines/ceilings
  reset to post-tsdown sizes: index.js 370,611/378,023, cli.js 423,054/431,515,
  compat js 18,349/18,715, compat cjs 300/306 (was 383,360/391,027;
  437,266/446,011; 18,790/19,165; 557/568). 0.9.0 release re-baseline
  (2026-12-23, S20-B): `npm run parity:update -- --baseline="0.9.0 release
  tree at 2b57000 with version literal 0.9.0; S20-B re-baseline to measured
  0.9.0 bundles with standard +2% ceilings"` refreshed `parity.json` on the
  0.9.0 tree; declaration manifest `9ed211e5…` (only `dist/version.d.ts`
  changed from `0.8.0` to `0.9.0` among the 74 declarations), public
  declaration hashes unchanged (`dist/index.d.ts` `1a222efa…`, compat
  `.d.ts` `cfc76693…` and `.d.cts` `eaf9f492…` byte-identical to 0.8.0
  release as well), report hash `79bfda0b…` unchanged, 74 declarations,
  81 dist entries, 100 tarball entries; bundle baselines/ceilings reset
  from pinned 423,054/370,611/18,349/300 B and temporary 493,000/419,000 B
  overrides to measured 0.9.0 sizes with `floor(preChangeBytes * 1.02)`
  ceilings: cli 492,729/502,583 B, index 418,916/427,294 B, compat ESM
  18,696/19,069 B, compat CJS 300/306 B. S28 pre-tag hardening (2026-12-24)
  re-baselined the measured build to cli 494,975/504,874 B and index
  421,162/429,585 B and after the 29.5 linear rootPattern fixer to the final
  cli 495,084/504,985 B and index 421,271/429,696 B (hard non-regression bounds
  remained 502,583/427,294 B),
  manifest `bb66aef7…` with only `dist/report/index-run.d.ts` changed among the
  74 declarations, public declaration hashes and report hash `79bfda0b…`
  unchanged; see `s28-evidence.md` and `docs/DROP-IN-VALIDATION.md` S28 entry.
  S28 tarball source-map exclusion (2026-12-24, tasks 29.6/29.7; maintainer
  decision via cards `slim-tarball-timing` "In 0.9.0 entfernen" and
  `maps-debug-asset` "einfach weglassen"): `package.json` `files` replaces
  `dist` with the positive globs `dist/**/*.js`, `dist/**/*.cjs`,
  `dist/**/*.d.ts`, `dist/**/*.d.cts`, so the npm tarball omits the three
  dev-only `dist/*.map` files; maps are not needed by users or agents in the
  package (the sources are public on GitHub), local `npm run build` still emits
  them, and no separate GitHub Release debug zip is published. Measured effect:
  100 -> 97 entries and 884,259 B -> 416,590 B (SHA-256 `149aacca…`, ~43%
  smaller than 0.8.0's 736,314 B), with runtime bundles, declarations and
  report bytes unchanged; earlier 100-entry snapshots above stay historical.
  Final published 0.9.0 tarball (2026-12-24): **416,596 B** (~416.6 kB),
  97 entries, 0 `.map`, SHA-256
  `3272bd096d9971e7f05a62847aa24ed3e2b68b5dbe17dc6d079b695e2f39fa72`
  (registry tarball byte-identical to CI `package` tarball; the 6 B delta
  vs 416,590 B is packed docs updates between candidate and tag).
- **0.9.0 release and task 21.5 closeout (2026-12-24, meta-issue #38):**
  Tolkira 0.9.0 is published on npm (`npm view tolkira version` = `0.9.0`,
  `dist-tags latest` = `0.9.0`) and GitHub Releases, and task 21.5 live
  attestation verification PASSed. Tag `v0.9.0` (annotated tag object
  `a0e0f819251c93138cfdc6fe4827f6fe14f7cdcd`) stays on commit
  `045cf601ae330984a7d1301d047f3d99b291ca12` (`045cf60`); pre-tag CI run
  `51490234198` on `045cf60` had all 9 jobs `success` (incl. `e2e-macos`
  `602 s`) and CodeQL run `51490234203` `success` (0 CodeQL, 0 secret-scanning,
  0 open Dependabot alerts). Release workflow run `51494298067` attempt 1
  cancelled `gate-macos` for GitHub runner capacity only; attempt 2 completed
  `gate-linux`, `gate-macos`, `package`, `attest` and `publish` all `success`
  (`publish` `needs: [package, attest]`, maintainer approved `release`
  environment, `npm stage publish` signed Sigstore provenance at
  `logIndex=4577932721`). npm stage ID `1b625e5e-fbab-4bc6-9505-ccf124eb0b8d`
  approved by maintainer with 2FA; published tarball 416,596 B, byte-identical
  to CI, 97 files, 0 `.map` (integrity
  `sha512-yT0Wkp3NzLFbQiX4HehFuDhp1JXPzwbwGCiL31ImhejIXV2buEpXWbxqFEjELWJiDx5vEiiZ/8RmMSUJsdReAw==`,
  shasum `4ecb4e0658f8ca0516182de891e86dbabbf77d2d`). GitHub Release `v0.9.0`
  (ID `496197445`, `https://github.com/Silasoa/tolkira/releases/tag/v0.9.0`)
  was created as draft, all 5 assets attached and SHA-verified against CI
  downloads before publish (tarball 416,596 B, `.sha256` 84 B, SBOM 15,018 B,
  two `.sigstore.json` bundles 10,349 B and 10,400 B), then published
  (`draft: false`, `prerelease: false`, `/releases/latest` -> `v0.9.0`) with
  **`isImmutable: true`** confirmed live; release body ~190 words (4
  highlights, Breaking migration note, CHANGELOG link). `gh attestation verify`
  PASSed **online and offline** (`--bundle` with attached `.sigstore.json`
  files) for **both** `tolkira-0.9.0.tgz` and `tolkira-sbom.cdx.json` (1
  attestation per asset per mode, SLSA v1 `https://slsa.dev/provenance/v1`).
  Meta-issue **#38** updated with verification comment and **closed**.
  Post-release open items are the user's approved post-0.9.0 governance
  ratchet and combined structure release in the next planned slice after
  archiving `ci-gate-agent-model` (see `## Post-0.9.0 governance and
  structure decisions (2026-12-23)` below).
- **0.9.1 release and issue #41 closeout (2026-12-25, issue #41):**
  Tolkira 0.9.1 was released on 2026-12-25 (`npm view tolkira version` =
  `0.9.1`, `dist-tags latest` = `0.9.1`) and **#41** was closed. Annotated tag
  `v0.9.1` (tag object `363339cb70879d3ea441e950e45fcad5d97ad2a2`) stays on
  commit `1a6cf42b43571177410eca768452011ec0060b1f`; explicit maintainer
  approval was recorded on 2026-12-25 (`release-approval-091`). Pre-tag CI run
  `51682462681` attempt 2 had all 9 jobs `success` (including executed green
  `e2e-macos`); CodeQL `success` with 0 open CodeQL alerts (golden-fixture
  #103-#114 dismissed as `used in tests` with comment; 10 expected open
  Scorecard alerts in `SECURITY.md`; 0 secret-scanning, 0 Dependabot open
  alerts). Release workflow run `51687681017` attempt 2 completed
  `gate-linux`, `gate-macos`, `package`, `attest` and `publish` all `success`
  (stage ID `0246291e-5b39-4a7d-bba3-55c11aef4604`, Sigstore npm log index
  `4580456696`, maintainer 2FA approval `npm-2fa-091`). Published tarball
  418,347 B, SHA-256
  `122f01960d28a924bc11a1a6a1d5101414e315c24c0abae5b1f75fae33983e5c`,
  byte-identical to the CI tarball, 97 files, 0 `.map`; SBOM 15,018 B (16
  production, 0 dev components). GitHub Release `v0.9.1` (ID `496753247`)
  was created as a draft, all 5 assets attached and SHA-verified before
  publish, then published with **`isImmutable: true`** and `/releases/latest`
  -> `v0.9.1`; online and offline `gh attestation verify` PASSed for tarball
  and SBOM. Pre-tag full 5-row packed host matrix (`68ba4bd`; Docker/Maven not
  re-run, pinned host inputs reused): summary JSON, CI/index Markdown and
  static HTML byte-identical across all 9 cases, default HTML identical after
  normalizing client script/CSP hash/size footer.
- **Post-0.9.1 sequenced follow-ups (2026-12-25):** **#44** (combined `src/`
  and `test/` structure + size ratchet + under-the-hood cleanup) is the next
  approved direction, spec not yet approved; **#42** (filter/print/unit label
  polish, `accepted`), **#43** (incident panel density/overload, `accepted`)
  and **#45** (Alpine/slim container smoke, `accepted`) follow in sequence.
- **Marketing state after 0.9.1 (2026-12-25):** TheJambo PR
  `TheJambo/awesome-testing#630` opened by the coordinator after 0.9.1 went
  live; `atinfo` #650 left open untouched; Cucumber docs PR body and SQA
  answer left to the maintainer personally per AI-posting rules.

- **B-056 Large-report performance (5,000/10,000 scenarios)** — resolved on 2026-12-19 in `2026-12-18-large-report-performance` (spec d43658e, Red eee6e6d, implementation 1aac2c9 + 2661b41, fixer c40431e + d529363 + b25ae0b, gate handover 05b9b0b; archived; performance spec synced). Adopted a buffered chunk renderer (`src/render/chunks.ts`, no true streaming; one new internal module, `dist/render/chunks.d.ts` 580 B, pack 100 entries) + `writeAtomicChunks` (UTF-8 Buffer short-write loop, explicit failure flag, temp `wx` 0600, close before cleanup, previous output intact, render errors untouched vs fs errors wrapped) and a single-pass UTF-8 size accounting; all hashes in `test/render-characterization.test.ts` and both goldens, public declarations and all output surfaces stay byte-identical; bundles +0.568 % / +1.082 % / +0.144 % under the B-088 2 % stop; no new dependency. Binding targets met byte-identically on the 2026-12-18 reference host: 5,000 Messages 213.0 MiB RSS / 571.9 ms generation / 1,546.5 ms load; 10,000 Messages 312.3 / 943.1 / 4,461.9; legacy 5,000 217.6 / 552.7 / 1,538.6 and 10,000 310.1 / 921.8 / 4,468.9. The stop rule fired once (first prototype 10,000 Messages 345.4 MiB > 336) – profiled, chunk flatten fixed before adoption, no partial writer shipped, no target/test weakened. Baseline provenance: targets derived from the protocol baseline `d7e3f11` (22:17Z); post run evaluated against the fixed-harness re-capture `eee6e6d` (23:29Z); both recorded. Process: PIR/DXR FAIL then PASS; two blind review rounds with SCR, CR, DAR, STR, SEC and the mandatory PCA – all PASS (PCA reset the counter); CI run 50420188333 on b25ae0b green incl. e2e and e2e-macos; six Red-test corrections were test-defect fixes, documented in red-run.md; harness fast tests added (`test/bench-compare.test.ts`, 20 tests, `scripts/bench-compare-contract.mjs`). Residuals: browser load is a no-regression ceiling only (a real improvement needs a separate report-byte decision); lower RSS needs an approved input/model-lifetime change; DROP-IN host rows not re-run (byte-identity exception recorded; next release reruns all five).

- **B-058 Untrusted report input / explicit Playwright attachment roots** — resolved on 2026-12-18 in `2026-12-17-attachment-roots` (spec 6bb73c7, Red 5669c5a, implementation 9ccc62c, review fix bc20370, gate handover ff10401; archived; specs synced). Playwright path attachments may read only files whose OS-resolved real target is contained in an explicit allowed root: CLI `--attachment-root <dir>` (repeatable), API/compat `attachmentRoots?: string[]`; explicit roots replace the default `[inputDir, cwd]`, `[]` in API/compat denies all path attachments (CLI has no deny-all flag). Invalid roots fail closed before input content is read; out-of-root/unreadable attachments are skipped and counted with the existing reasons and notices; caps still error; retry evidence is bounded by the same roots. Without the option, defaults and every valid output byte are unchanged; schemas, capabilities (1,318 B) and `dist/index.d.ts` stay unchanged. Process: PIR/DXR FAIL then PASS; all four blind reviews PASS (SCR, CR, DAR, SEC) after one fixer round; CI run 50392889650 green including e2e and e2e-macos; host rows 1 (Seed-Test) and 3 (Playwright movies-app) byte-identical; no report-module change (no browser gate required). Residuals: the `isContained` Windows case-fold edge stays under B-092 (root dedup is exact); B-078 (logo cap) was later resolved in S7 of the 0.9.0 Focus Bundle (see below). PCA counter: code change #2 since the last PCA; B-056 would be #3.

- **B-093 Seed-Test scenario-count parity** — resolved on 2026-12-07: Tolkira's
  count is correct for the reported run. cucumber-html-reporter 7.2.1 drops a
  before/after hook without an `embeddings` array, skips a step without a
  `result` and skips a hidden step with no text or image, so an element whose
  only steps or hooks match those filters is omitted from its summary while its
  feature list keeps the row. Tolkira counts each scenario element with at least
  one step or hook (an element without steps or hooks is not counted). Pinned by
  `test/fixtures/legacy/hook-only-failure.json` (3 elements: 2 passed, 1 failed
  in its before hook with `steps: []` and deliberately no `embeddings`) and the
  `test/compat.test.ts` row asserting total 3, passed 2, failed 1. No count
  logic changed. [#32](https://github.com/Silasoa/tolkira/issues/32) closed on
  2026-12-07.
- **B-080 Agent interface docs drift** — resolved on 2026-11-30 in `1eec9a4`:
  `test/agent-interface-docs.test.ts` compares the documented `## Capabilities`
  example byte-for-byte with `capabilitiesJson()` and checks the `## Run
  manifest` example's `tool.version` against the running version, so a version
  bump fails until both examples move. The docs now use the canonical 2-space
  JSON shape; the row's "compact live output" premise was stale. The browser
  gate was skipped because no runtime bytes changed. The 0.7.1 bump exercised
  the pin: both `docs/AGENT-INTERFACE.md` examples moved to `0.7.1` and the test
  passed unchanged. The 0.8.0 bump exercised the pin again: both examples moved
  to `0.8.0` and the test passed unchanged. The 0.9.0 bump on 2026-12-23
  exercised it again: both examples moved to `0.9.0` and the test passed
  unchanged.
- **B-089 Output identity through POSIX alias/..** — resolved on 2026-11-30 in
  `2026-11-30-output-dotdot-identity`: both identity predicates resolve each
  existing component through the OS, and `outputOverwritesInput` stats and
  compares the spelling, with a lazy rename-target stat when the spelled stat
  fails. A real input at the POSIX alias/.. target, behind a missing segment,
  behind a missing segment and a link, or behind a link and a missing segment
  exits 2 and stays byte-identical; the alias-leaf widening and out-link
  loosening are pinned; Windows keeps the lexical parent. Residuals: the
  drive-relative `C:foo` test gap and UNC self-spelling (pre-existing), the
  planner fast-path cost (B-091) and case-sensitive volumes (B-092).
- **B-065 Output scan exclusion** — resolved on 2026-11-30 in
  `2026-11-30-output-scan-exclusion`: the current run's explicit `--out` and
  `--ci-out` paths are excluded from the scanned input list after the single
  `resolveInputFiles` call, recognized by the writers' prefixes. A real input
  at an ordinary output path still exits 2 with the existing message, and a
  first run's bytes are unchanged. Two runs produce byte-identical report, CI
  and JSON; the compat bundle grows 215 B (+1.29 %). Residuals: previous outputs
  not named by the current run are still scanned; case-variant spellings pay the
  bounded O(N) scan. The POSIX `alias/..` overwrite was closed by the
  2026-11-30 output-dotdot-identity change.
- **B-066 Locale layout gate** — resolved on 2026-11-29 in
  `2026-11-29-locale-layout-gate`: `localeShellCss` emits the German layout
  block only for a primary subtag `de`, not for every non-English locale.
  `src/render/html.ts` stays untouched and the 1,168-byte block is
  byte-identical (SHA-256 `5e35b7a5…`). English and German reports are
  byte-identical; the synthetic `fr`, `fr-CA`, `es` and empty rows no longer
  get the block. One 17-case test and one `docs/I18N.md` bullet; 99 package
  entries, 0 B bundle delta, CI green, host-row exception recorded. The
  stylesheet-pipeline move was declined; the unscoped `.expand` rule waits for
  the next byte-moving German layout change or a third locale.
- **B-075 Bundled license notice** — resolved on 2026-11-27 in
  `bundled-license-notice`: every scripted report appends the installed MIT
  notice of `@cucumber/tag-expressions` 11.2.0 as one comment after the last
  script, the package ships `THIRD-PARTY-NOTICES.md` as a required root file,
  and one drift test guards the installed license, the report constant and the
  notice file. Static reports and the SBOM scope are unchanged; a scripted
  report grows by about 1.2 kB (1,206 B on the measured fixture).
- **B-074 Release token isolation** — resolved on 2026-11-27 in
  `release-token-isolation`: the release workflow splits into a non-privileged
  `package` job (tag guards, `npm ci`, signatures, `package:check`, tarball
  smoke, bare-name SHA-256, SBOM, `tolkira-release` and `tolkira-sbom`
  artifacts, no token or OIDC) and a token-only `publish` job (environment
  `release`, setup-node, artifact download, digest check against
  `needs.package.outputs.sha256`, stage that exact file); runs for one tag queue
  instead of cancelling. Repository settings: active `release-tags` ruleset on
  `refs/tags/v*` (no deletion, update or non-fast-forward, no bypass) and the
  `release` environment with the maintainer as required reviewer, `v*` as its
  only deployment tag and self-review allowed until a second maintainer joins.
  Pinned by the 30 workflow tests in `test/release-workflow.test.ts` and
  `test/workflow-config.test.ts`.
- **B-059 Tag overview** — resolved on 2026-11-26 in `0.7-tag-overview`: the
  Details view renders a server-rendered tag table with executed scenario,
  failed and skipped counts, failing tags first, a 50-row cap with the complete
  tag count, default/static/print forms and no reaction to the toolbar filter.
- **B-062 Capabilities document** — resolved on 2026-11-26 in
  `0.7-agent-surface`: `tolkira --capabilities` prints one deterministic schema-1
  JSON document under 4,096 bytes with the version, Node range, inputs, outputs,
  summary schema, locales, limits, defaults and exit codes, each sourced from its
  single source.
- **B-063 Run manifest** — resolved on 2026-11-26 in `0.7-agent-surface`: opt-in
  `--manifest <file>` writes a schema-1 manifest with status, counts,
  attachments, warnings, artifacts in write order and the first 10 failures, last
  before stdout, atomically as `0600`, alone satisfying the at-least-one-output
  rule; the linked Markdown index shipped later as B-077 in S5.
- **B-064 Agent snippet** — resolved on 2026-11-26 in `0.7-agent-surface`:
  `docs/AGENT-SNIPPET.md` ships in the package and is linked from `llms.txt`,
  `docs/README.md` and the agent interface.
- **B-060 Absolute scenario start** — resolved on 2026-11-26: the scenario
  detail already renders `Started: DD.MM.YYYY, HH:MM UTC` from the Messages
  `testCaseStarted.timestamp` and Playwright start times (`report.startedMeta`
  in `src/render/report.ts`). Legacy JSON and JUnit ship no per-scenario
  timestamp, so nothing is synthesized and the JSON summary stays schema 2 with
  no start field. Reopen only with a producer format that ships a scenario
  timestamp.
- **B-061 Messages retries in Earlier attempts** — resolved on 2026-11-26: the
  input index keeps every `testCaseStarted` and the collapsed `Earlier
  attempts` block renders up to three executed earlier Messages starts
  (`d5fdebe`, `test/messages-retry-evidence.test.ts`); final-attempt counts, the
  summary totals and the schema are unchanged.
- **B-071 Release tarball drift** — resolved on 2026-11-26 in the
  `release-ci-hardening` change: npm 12.2.3 packs 80 entries and omits
  `docs/README.md` because it was not listed explicitly in `files`; npm 10
  included the nested README implicitly. `docs/README.md` is now explicit in
  `files`, so both npm versions pack 81.
  `npm run package:check` packs once and checks that exact tarball (manifest,
  `publint --strict`, `attw`); and the release installs the pinned npm 12.2.3,
  smokes the same `tolkira-<version>.tgz`, records and verifies its SHA-256 and
  passes it to `npm stage publish`. The version stays 0.6.1.
- **B-055 Quality gate** - done on 2026-11-26 in `0.6.2-tooling` (issue #30):
  eleven strict TypeScript checks in two programs (88 errors fixed in 22
  files), the maximal type-aware oxlint gate (335 findings: 314 fixed and 21
  pinned per line; 26 inline directives with reasons, exact-pinned by the
  tooling test), Oxfmt 0.80.0, the 93/86/95/95 coverage floor with
  `passWithNoTests` removed, and the LF policy. Unit 1,796 passed / 10 skipped,
  e2e 454 / 8 on three engines; report bytes, public declarations and the
  package surface unchanged. Version stays 0.6.1.
- **B-054 Visual evidence for green e2e runs** — resolved on 2026-11-24 in the
  `0.6.1-quality-pass` change, commit `cd44010`: one e2e test renders the default
  and `--static` report from `test/fixtures/messages/screenshot.ndjson` at
  1440 px, 390 px and 320 px with 200 % text, writing six PNGs per engine under
  `test-results/visual/<engine>/`; the existing `playwright-visual-*` CI
  artifacts pick them up. There are no pixel assertions, no committed image and
  no new dependency, and each form asserts its title before capture.
- **B-049 BOM before the history sidecar** — resolved on 2026-11-24 in the
  `0.6.1-quality-pass` change, commit `cd44010`, follow-up `1fea073`: the shared
  bounded sidecar read strips exactly one leading U+FEFF, so `readHistory` and
  the schema peek behind `writeHistory` accept a BOM-prefixed file, and a read
  never rewrites it. A BOM-only file and a BOM followed by invalid JSON keep
  the existing `not valid JSON` error. The writer emits no BOM, so its next
  successful write replaces a BOM-prefixed file with BOM-free bytes and keeps
  every run the append would keep.
- **B-048 One main landmark around the report views** — resolved on 2026-11-24 in
  the `0.6.1-quality-pass` change, commit `cd44010`, follow-up `1fea073` and the
  landmark-wrapper follow-up: both report forms render exactly one `<main>` that
  starts before `#report-view` and closes after the last present panel, wrapping
  Report, Details and (when present) Trends. The site header is the only banner
  and each view's run header sits inside main. All panels keep the `tabPanel`
  class, `role="tabpanel"`, `aria-labelledby`, `tabindex`, `hidden` and the
  `report-view`/`analysis-view`/`trends-view` IDs; the static panels keep the
  class, IDs and the `#analysis-view, #trends-view` print page break without tab
  roles. Heading order and tab roles are unchanged, and apart from the B-039
  metadata rule the gate-viewport layout is unchanged.
- **B-039 Details metadata at 320 px and 200 % text** — resolved on 2026-11-24
  in the `0.6.1-quality-pass` change, commit `cd44010`, follow-up `1fea073`: a
  narrow container query stacks each Details metadata label above a start-aligned
  value when the shell is 10 rem or narrower, with a German override because its
  selector outranks the generic rule. A long unbroken URL wraps inside the
  stacked value column and the page does not scroll horizontally. At 100 % text
  from 320 px and at 768 px and wider the two-column, right-aligned layout is
  unchanged.
- **B-052 README report preview** — resolved on 2026-11-24: `README.md` now
  shows `docs/comparison/tolkira-0.6.0-report.png` (1440×900, 47,441 bytes),
  captured from the default English report of
  `test/fixtures/messages/screenshot.ndjson` in Playwright Chromium with a
  failed scenario, its error and an inline screenshot visible; viewport-only,
  no browser chrome, and neither the HTML nor the PNG carries a local path,
  user name, email or token. The preview shows the default report on purpose;
  a baseline-panel capture needs a second input and waits for a dedicated
  baseline section or another announcement asset. The `new-shell-*` captures
  stay as they are; the preview supersedes none of them.
- **B-040 Early input warning** — resolved on 2026-11-24 in the
  `0.6-early-size-warning` change: after path validation and before parsing, the
  CLI resolves and stats the inputs once and warns on stderr when they total at
  least 50 MiB (52,428,800 bytes); the same resolved list feeds the scan and the
  loader. Advisory only: no exit code, cap or output byte changes; the 100 MiB
  input cap and the post-render `--max-size` warning stay. The scan counts paths
  at scan time (identical content under two paths counts twice), while the
  post-render `input` value is content-deduped.
- **B-042 Static no-JS mode** — resolved on 2026-11-24 in the
  `0.6-static-no-js` change: `--static` (with `--out` or `--pdf`) renders one
  expanded, script-free report: no `<script>`, `script-src 'none'`, every
  `<details>` open, the tab bar, lightbox, copy controls and search/filter
  toolbar removed, exactly one `<main>`, and server-rendered Details and Trends.
  It is a report form, not a CSP fix; in 0.6.0 the default report without
  Trends kept its bytes and its pre-existing three `<main>` elements (B-048),
  which 0.6.1 replaced with one.
- **B-044 Configurable history window** — resolved on 2026-11-23 in the
  `0.6-history-window` change: `--history-limit <n>` (needs `--history`) keeps
  the newest 1 to 365 aggregate runs, default 30, and bounds read, append, write
  and Trends. A window above 30 writes sidecar schema 2 (never downgraded); the
  writer validates every run, rejects an id longer than 128 UTF-16 code units
  and a serialized file above 1,048,576 bytes, and prunes to the cap while
  keeping the newest entry; a 0.5 reader rejects schema 2 without rewriting it.
  Lowering the window is destructive on the next successful write. See
  [`AGENT-INTERFACE.md`](AGENT-INTERFACE.md#run-history).
- **B-047 Zero-test JUnit document in a directory** — resolved on 2026-11-23 in
  the `junit-empty-documents` change: a zero-test JUnit document (well-formed
  XML with no `<testcase>`) is skipped when it comes from a directory scan, so
  one skipped Maven suite no longer hides the rest of the run. The skip needs
  exactly one recognised `<testsuites>`, `<testsuite>` or `<testcase>` root and
  no `<testcase>` anywhere; a wrapper root, a multi-root document and malformed
  XML still fail. A document named explicitly still fails with
  `Unsupported JUnit XML ... expected ...`; DTD and entity declarations still
  fail; a directory whose JUnit documents are all zero-test fails with
  `No supported report files found.` The skipped file stays in the
  `inputFiles` count, and a directory without a zero-test document renders the
  same bytes as before.
- **B-045 Numeric `format.bytes` counts** — resolved on 2026-11-23 in the
  `size-details-followups` change: `sizeLabel`, `exactSizeLabel` and the
  attachment size row pass the raw numeric byte count to `format.bytes` instead
  of a pre-formatted `t.number()` string, so a target catalog with a plural
  branch selects the category from the number and never parses a grouped string
  such as `1.048.576`. The default English and German byte text is unchanged,
  and no catalog key or message changed; only the `en.json` description now says
  the count is a raw number. `format.megabytes` keeps the same latent
  pre-formatted-string pattern and stays deferred, because fixing it needs a
  precision-aware design. Revisit when a target catalog adds a plural branch to
  `format.megabytes`, or with the next size-formatting change.
- **B-046 German Details stacking** — resolved on 2026-11-23 in the
  `size-details-followups` change: one narrow-only German override
  (`@media (max-width:560px){:lang(de) .sizeMeta{grid-template-columns:minmax(0,1fr)}}`)
  stacks the Details Run panel at 560 px and below, so the exact byte count no
  longer splits mid-number at 320 px and 200 % text. Above 560 px and in A4
  print (the CLI `--pdf` path) the German two-column layout is unchanged;
  narrower print page boxes follow the stacked layout, as English already does.
  The other metaLists (metadata, custom metadata, environment) were untouched at
  100 % text. 0.6.1 (B-039) adds a container-query stack for the metadata list
  at 320 px and 200 % text, so for that viewport the "other metaLists" sentence
  no longer applies.
  The E2E test pins one used track at 560 px with no horizontal overflow, the
  2fr/3fr share at 561 px, 1440 px and A4 print, two tracks on another metaList
  at 560 px, and an unbroken grouped count with no horizontal overflow at
  320 px.
- **B-041 Report-size unit consistency** — implemented on 2026-11-23 in the
  `report-size-units` change: the Details Report HTML row leads with the exact
  locale-formatted byte count and, at 1 MiB and above, adds one-decimal MB in
  parentheses with a non-breaking space between number and unit; below 1 MiB it
  stays the exact count alone. The leading count still equals the final
  document's UTF-8 byte length. The same non-breaking join reaches the
  neighbouring MB rows through `sizeLabel`. No schema, catalog, CSS, golden,
  email or dependency change.
- **B-043 Earlier-attempt evidence** — implemented on 2026-11-22 in the
  `retry-evidence` change: a retried scenario shows a collapsed `Earlier
  attempts` block with up to three earlier starts (status, duration and the
  first failure message) in the HTML only. A single-input Playwright report
  embeds at most one marked earlier image under a 10 MB evidence budget after
  final attachments; multi-input Playwright reports and Messages inputs show no
  earlier image. Summary schema 2, `--json`, CI, email, history, attachment
  counts/bytes and the dependency surface stay final-attempt-only. Legacy JSON
  has no earlier data.
- **B-036 JUnit nested test classes** — resolved on 2026-11-22 in the
  `host-parity-fixes` change: a `<testsuite>` with a nested-class shape (at least
  two distinct non-empty testcase classnames plus a `$` classname or a dotted
  outer prefix) becomes one feature per classname, using the classname alone as
  the feature name. A one-class suite keeps its suite feature, unclassed
  testcases stay in a suite-named feature, and classname-template suites such as
  jest-junit's `"{classname} {title}"` keep one suite feature. Every testcase,
  status, duration and the source file is preserved. The 2026-11-22 Spring host
  run confirms 15 features / 59 scenarios / 59 passed, an exact match to
  Surefire's 15 class rows. The JSON summary schema, CI, email and dependency
  surface are unchanged; the feature total and `scenarios[].feature` names
  change.
- **B-034 Legacy JSON hook output** — resolved on 2026-11-22 in the
  `host-parity-fixes` change: a `before`/`after` hook with a non-null string or
  string-array `output` becomes a `text/plain` attachment named
  `Before hook output` or `After hook output`, with lines joined by `\n`; null,
  empty strings/arrays and non-hook output add none. The existing hook renderer
  shows it and the summary, CI and email attachment totals count it normally. No
  schema, locale or dependency change. This is better than
  cucumber-html-reporter 7.2.0, which ignores hook output. The real 8.1.0 host
  fixture covers single-line outputs; the `\n` array join is covered by the
  synthetic hook-output test.
- **B-035 Playwright JSON scenario source line** — implemented on 2026-11-22 in
  the `playwright-source-line` change (0.9.0 summary/manifest/CI locations
  completed in S1/S3 on 2026-12-19, verified in S20-B on 2026-12-23): `ReportScenario` carries the Pickle
  location line (positive integer only), and the scenario summary shows
  `displayUri(uri):line`. `featureSourceLabel` appends a line only when a feature
  has one file and every scenario agrees on one line; mixed or absent lines keep
  the file, multiple files keep `N spec files`, and no trailing colon is rendered.
  The line is not in the default summary, `--json`, CI or email, and no locale or
  dependency changed. In 0.9.0 (complete for summary, manifest and CI; S1/S3 landed 2026-12-19),
  `--details` adds positive safe `line`/`column` to JSON summary scenarios and
  manifest failure rows, `file`/`line`/`col` properties to GitHub annotations
  (with `file` = best-effort de-homed display URI, not a guaranteed local file
  path) and `<display URI>:<line>[:<column>]: ` prefixes to `--ci generic`
  lines when a positive line exists. The default summary adds no location
  fields, CI without `--details` adds no location properties and email adds no
  source-location fields (by default it adds no filesystem paths;
  `--email-errors` snippets are unredacted producer text by default and are
  path-redacted only with `--redact-paths` / `EmailOptions.redactPaths` before
  the 200-code-point cap; `--email-meta` metadata values remain unredacted and
  may contain producer text with paths). Remaining
  trigger: only a future request for source locations in email bodies (or
  location properties without `--details`) would revisit that default.
- **B-038 Synthetic adapter source lines** — fixed on 2026-11-22 in the
  `playwright-source-line` change: Playwright run-error pseudo-pickles use an
  unknown line 0, and a missing or zero `spec.line`, a JUnit scenario and a
  legacy scenario without a line also stay unknown, so no `:1` is invented. AST
  placeholders are unchanged. Covered by the unit render tests for `errors.json`,
  `junit/basic.xml`, a line-less Playwright spec and legacy input.
- **B-032 Compatibility merged JSON sidecar** — implemented on 2026-11-21 in the
  `compat-merged-json` change: a `jsonDir` run without `jsonFile` writes the
  legacy merged array to `<output>.json` after the HTML. Features merge by
  `uri` (fallback `Feature: URI Not Present`), duplicate features concatenate
  their `elements`, every element gets `retried: 0` and the file is two-space
  indented. Atomic write, parent creation, unique-source collision refusal and
  no sidecar for `jsonFile`. A second same-directory run excludes and replaces
  its own previous sidecar when every feature URI is represented by the other
  inputs; on the strict path, invalid, unparsable or unique-source files at that
  path are refused before the HTML, while `ignoreBadJsonFile: true` skips an
  invalid reserved-path file and replaces the sidecar. No core CLI/API,
  report-byte or dependency change.
- **B-037 JUnit duration semantics** — documented on 2026-11-22 in
  `docs/JUNIT-XML.md`: `Test time` is the sum of `<testcase time>` values; suite
  wall time (Spring context and a Surefire total) is not included. No schema
  change; compare the two numbers with that difference in mind.
- **B-010 Email HTML summary (#13b)** — implemented on 2026-11-20 in the
  `add-email-summary` change: opt-in `--email <file>`, a 600 px inline HTML body
  with the attempted pass rate, all non-zero statuses plus unexecuted, counts,
  duration, inline attachments and the first five failed scenarios in summary
  order; localized `email.*` keys, `renderEmail(summary, options)`, path
  validation and the pinned write order. No sending, SMTP, network, logo or new
  dependency. The report, JSON and CI bytes are unchanged. `.eml`, a logo,
  metadata/snippets and a configurable cap are recorded as B-023 to B-026. The
  print and email slices are done; the PDF engine is resolved as B-019 below.
- **B-019 PDF engine (#13c)** — implemented on 2026-11-20 in the
  `add-pdf-export` change: opt-in `--pdf <file>`, `--pdf-timeout <ms>` and
  `renderPdf(html, options)`, mandatory `page.setContent` (no temporary report),
  eager lazy images, aborted HTTP(S) subresources, A4/12 mm print CSS, one
  optional `playwright-core` peer imported dynamically (with the cwd
  `createRequire` fallback) and external in the bundle, atomic binary write,
  report → PDF → email → history → `--ci-out` → stdout order, path validation,
  missing-engine exit 1 and the Chromium-only limits. The default install and
  runtime dependency surface, report, JSON, CI and email bytes are unchanged; the
  package gains the PDF docs. Page header and page numbers were resolved in S18
  via opt-in `--pdf-header`/`--pdf-page-numbers` (their limits are documented in
  `docs/PDF.md`); custom footer text was resolved in the 0.11.0 `pdf-footer-text`
  slice via `--pdf-footer`/`PdfOptions.footer`. The Chromium OS sandbox (B-029)
  was resolved in the 0.11.0 `pdf-os-sandbox` slice via opt-in
  `--pdf-sandbox`/`chromiumSandbox` (off by default with no silent fallback;
  the default launch stays unsandboxed, and root/containers without Linux
  sandbox support fail clearly). Tagged PDF was resolved as B-027 in the 0.11.0
  `tagged-pdf` slice via opt-in `--pdf-tagged`/`tagged` (best-effort Chromium
  structure, no compliance claim, no silent untagged fallback); the advisory PDF
  size warning resolved B-028 in the 0.11.0 `pdf-size-warning` slice via the
  shared `--max-size` (default 10 MB), with hard cap, abort, discard and
  streaming still unsupported; custom paper (B-030) was resolved in the 0.11.0
  `pdf-paper-size` slice via opt-in `--pdf-paper`/`PdfOptions.paper` dimensions,
  US Letter was resolved in S17, and landscape is unscheduled. The #13a–#13c slices are complete; #13 is closed and these
  remain trigger-based backlog entries.
- **B-009 German UI and localisation** — implemented on 2026-11-20 in the
  `add-report-localisation` change: `--locale en|de` (default `en`, `de-AT` uses
  `de` and keeps its tag), ICU JSON catalogs with a generated typed module,
  German numbers/dates/durations via `Intl`, a localized report shell and
  client messages, and an English/German agent guide. One locale per build; no
  switcher, RTL or CLI/CI translation. The one-file default is unchanged.
  [#12](https://github.com/Silasoa/tolkira/issues/12) is resolved.
- **B-007 Optional history file and trends** - implemented in `main` on
  2026-11-19 in the `add-history-trends` change: opt-in `--history <file>`,
  aggregate-only `schemaVersion: 1` sidecar with a 30-run default window
  (configurable 1 to 365 since 0.6), dedupe,
  atomic write and strict validation, plus a Trends tab with a table and
  sparkline from two runs. The one-file default is unchanged.
  [#10](https://github.com/Silasoa/tolkira/issues/10) is resolved. The change
  was archived in `2026-11-20-add-history-trends` on 2026-11-20.
- **B-008 External or split-assets attachment mode** — decided on 2026-11-19 in
  [ADR 0006](adr/0006-inline-attachments.md): keep one inline HTML file, reject
  remote URLs, `file:`, UNC and outside-root paths, and do not add a
  split-assets mode. Revisit only when a user cannot share a report because of
  media size or a CI artifact limit, then as a new opt-in design with its own
  ADR. [#11](https://github.com/Silasoa/tolkira/issues/11) is resolved.
- **B-005 Split render/e2e suites and fixture helpers** — implemented in `main`
  on 2026-11-19 in the `split-test-suites` change. The render suite is split by
  report flow, the browser report spec by journey, and fixture paths, report
  creation, clipboard stubs and the hostile ANSI payload share one helper.
  [#8](https://github.com/Silasoa/tolkira/issues/8) is resolved.
- **B-006 Attachment byte consolidation** — implemented in `main` on 2026-11-19
  in the `consolidate-attachment-bytes` change. `src/attachment.ts` owns decoded
  byte accounting, the caps, the allowlist, fallback names, kind and text
  presentation; the summary and rendered HTML are unchanged.
  [#9](https://github.com/Silasoa/tolkira/issues/9) is resolved.
- **B-014 `stripAnsi` benchmark** — implemented in `main` on 2026-11-19 in the
  `benchmark-strip-ansi` change. `npm run bench:ansi` measures clean and
  escape-laden corpora against scan-only and char-append references, runs in the
  Node 22 CI check job, and keeps the fast path (about 9.6x on the clean corpus)
  with identical output. [#17](https://github.com/Silasoa/tolkira/issues/17) is
  resolved.
- **B-012 Real Behave run with attachments and doc strings** — implemented on
  2026-11-19 in the `verify-real-behave-run` change. The recorded run covers a
  multiline doc string, a data table, an inline PNG, a multiline error message
  and an `error` status; the adapter joins Behave line arrays and maps the
  `error` and `hook_error` step-result statuses to failed, while accepting
  `cleanup_error` defensively in a step result. Dry-run/WIP statuses and
  scenario-level hook failures without a step result remain documented limits.
  [#15](https://github.com/Silasoa/tolkira/issues/15) is resolved by this
  change.
- **B-004 Renderer split** — implemented in `main` on 2026-11-19. `html.ts` is
  the shell, CSP and `renderHtml` assembly; `report`, `details`, `triage`,
  `matrix`, `attachments`, `ci`, `format` and `types` own the views behind a
  one-way layer test. Output stayed byte-identical against the characterization
  hashes and golden snapshots. [#7](https://github.com/Silasoa/tolkira/issues/7)
  is resolved.
- **B-017 Playwright OSS comparison findings** — addressed on 2026-11-19 via
  #25 (presentation clarity), #26 (attachment warning) and #27 (failed-only
  preset); remaining items have backlog decisions with triggers.
  [#24](https://github.com/Silasoa/tolkira/issues/24) is resolved.
- **B-001 Playwright JSON adapter** — implemented in `main` on 2026-11-18,
  released in 0.4.0. The native adapter covers projects, file/describe rules,
  retries, steps, attachments and run-level errors; see
  [`docs/PLAYWRIGHT-JSON.md`](PLAYWRIGHT-JSON.md).
  [#4](https://github.com/Silasoa/tolkira/issues/4) is resolved.
- **B-002 CI annotations and Markdown/PR-step summary text** — implemented in
  `main` on 2026-11-18, released in 0.4.0. `--ci github` emits capped GitHub
  Actions annotations and `--ci markdown` writes deterministic summary text for
  stdout, `$GITHUB_STEP_SUMMARY`, a PR-step summary or `--ci-out`; see
  [`docs/CI.md`](CI.md). Posting a PR comment or calling a CI provider API
  remains out of scope. [#5](https://github.com/Silasoa/tolkira/issues/5) is
  resolved.
- **B-003 Seed-Test 2.0 group sidecar** — resolved for Tolkira on 2026-11-13.
  The 0.3.0 smoke proved that Seed-Test owns the ~10-line sidecar pre-merge and
  needs no Tolkira change. [#6](https://github.com/Silasoa/tolkira/issues/6) is
  closed; the public contract and host result are in
  [`docs/COMPATIBILITY.md`](COMPATIBILITY.md#seed-test) and
  [`docs/DROP-IN-VALIDATION.md`](DROP-IN-VALIDATION.md).
- **B-011 Generated-assets build seam** — decision retained; #14 closed. Keep
  the current convention until a second consumer or a stale-output incident.
- **B-013 JUnit suite-level output** — decided: suite-level output stays
  intentionally unattached; `docs/JUNIT-XML.md` documents it and fixtures
  cover both producer shapes. #16 closed.
- **B-015 Node 20 support policy** — decided and implemented: Node 22 is the
  floor (ADR 0002, `docs/COMPATIBILITY.md`); CI covers 22, 24 and 26. #18
  closed.
- **B-016 Public repo hygiene** — audit complete; #20 closed. Removed the
  tracked `model.diff`, added Playwright, cache, editor and swap patterns to
  `.gitignore`, added `docs/README.md` and linked it from `README.md`,
  `CONTRIBUTING.md` and `llms.txt`, archived three unreferenced research notes,
  added the issue/backlog/commit workflow and `npm run hygiene` with CI, and
  replaced the `.opencode` copies with `.agents` skills in `e93b677`.
  Comparison images are kept by decision. Follow-up 2026-12-07: internal
  market, venue, name and person-related research and the Seed-Test integration
  plan moved out of the public tree to a local `research-internal/` directory;
  no public history was rewritten. Follow-up 2026-12-17: the remaining eight
  borderline notes (`reporter-users`, `reporter-compatibility`, `report-tools`,
  `reporting-feature-requests`, `playwright-oss-comparison`, `0.5-scope`,
  `0.6-anchor`, `open-questions`) moved to the same local directory; live
  references fixed, archived OpenSpec changes left unchanged.
- **Backlog tracker #19** — closed; `docs/BACKLOG.md` is the single open-work
  ledger, GitHub issues are the work items.

## Decisions (do not re-open without a trigger)

- **Structure-ratchet allowlist follow-up.** The 14 remaining `overLimit` pins
  (`src/display-path.ts` 1118, `src/input/legacy.ts` 1062 and the 12 unit test
  files in `scripts/size-ratchet-allowlist.json`) keep non-growing `maxLines`
  ceilings: entries may only be removed or lowered, never added or raised
  (`path` may update when a pinned file moves, adding the new-to-old mapping in
  `OVER_LIMIT_ORIGIN_BY_DEST` in `test/tooling/size-ratchet.test.ts` in the
  same commit, with `maxLines` at or below the original ceiling). Splitting
  `src/display-path.ts` is deferred to a future change; lower or remove a pin
  when a substantive change touches its file. See `AGENTS.md` `Code health and
  test layout` and `docs/ARCHITECTURE.md`.
- **Review dispositions for #44 structure ratchet (2026-12-25)** —
  deliberate deferrals, each with an explicit revisit trigger:
  - **Stale count/symbol test titles (CR-1, SCR-6).**
    `test/tooling/build-parity.test.ts` titles
    `'emits the exact 81-file dist set with no chunks'` and
    `'keeps all 74 declarations byte-identical and pins the manifest hash'`,
    and `test/report/report-status.test.ts` describe
    `'REPORT_STATUSES and REPORT_STATUS_SET'`, stay unchanged to preserve the
    exact unit title-multiset contract (`+2` unit titles per rename would break
    the pinned multiset). Revisit trigger: the next deliberate test-title
    cleanup change that updates and records the title-multiset delta (or the
    next parity/allowlist test-title batch update).
  - **Static inventory tests for e2e/B-084/static `expect(` (SCR-3).**
    Title-multiset and `expect(` preservation are verified in CI, Playwright
    e2e runs and recorded in `gate-evidence.md`, and workflow `it` counts are
    pinned in `governance-rules.test.ts`; extra self-referential static
    `expect(` count tests would be brittle without adding behavioral
    protection. Revisit trigger: a future report or e2e refactor that drops a
    test or assertion despite diff review.
  - **Soft-limit advisories printed as count only in hygiene (SCR-5).** The
    summary prints `M over soft` (and stale root names) per the approved
    design summary example, while `evaluateSizeRatchet` already returns the
    per-file `advisories` array for callers. Revisit trigger: a user or
    maintainer asks for named soft-limit file lists in commit output, or a
    `--verbose` hygiene flag is proposed.
  - **Duplicated `namedImports` helper in six new structural contract tests
    (STR-1).** The small test-local helper (~15 lines) stays local so the six
    test files remain self-contained and pass their original Red checks
    unmodified. Revisit trigger: the next new structural source-scan test
    needs `namedImports` or any of those six files is refactored.
  - **Other non-action notes accepted as designed.** Zero-headroom 14
    `overLimit` pins (`current == maxLines`, STR-3) are expected ratchet
    behavior; revisit trigger: an approved change must grow a pinned file,
    then compact or split by seam instead of raising. Soft-limit file sizes on
    `workflow/scan.ts` (576) and `yaml.ts` (476) (STR-4); revisit trigger: the
    next growth beyond the soft limit, then split by seam.
    `jobPermissionBlockOf` private in `queries.ts` (STR-5) matches its actual
    sole caller and keeps the DAG acyclic; revisit trigger: a second caller
    outside `queries.ts` needs it, then export it inside the helper module.
    The `top` report built in both `slowest` split files (STR-6) is a small
    build with full e2e wall time +0.77% vs baseline; revisit trigger:
    measured e2e build cost grows, then share a fixture helper.
    `loaded-run.test.ts` in `test/render/` follows the approved mapping table
    (STR-7); revisit trigger: the next test layout mapping change touching
    `loaded-run.test.ts`. `test/fixtures/**` `PROVENANCE.md` pre-move paths
    stay frozen by contract (DAR-10; do not edit fixtures); revisit trigger:
    an explicit fixture-contract revision. Doc/source literal-phrase pins
    (STR-2) cover spec-mandated clauses; revisit trigger: the next deliberate
    wording change, updating the pins with it. Dependency-currency configs and
    config hints stay unchanged (PCA-1/PCA-2/PCA-4; hygiene ratchet costs ~45
    ms in-process, linear pipeline, bundle sizes smaller); revisit trigger: a
    measured gate slowdown or bundle-size regression.
- **G13 external attachments / split assets.** Resolved by
  [ADR 0006](adr/0006-inline-attachments.md): one inline file only, no remote
  URLs, CDN defaults or split-assets mode. Revisit only when a user cannot share
  a report because of media size or a CI artifact limit, then as a new opt-in
  design with its own ADR.
- **G16 lazy rendering.** Deliberate no-JS trade-off. Revisit only after a
  measured large-run problem; the static report is much smaller.
- **Themes/charts.** Deliberate non-goal. Branding is title, metadata, logo,
  accent and dark mode. An optional inline-SVG summary chart is B-094, only on
  its trigger; until then charts stay a non-goal.
- **Comparison images.** Keep the referenced `docs/comparison` images (about
  3.3 MB, 54% of tracked bytes). Revisit if the repo exceeds 10 MB, the images
  exceed 5 MB, or a lighter format preserves the comparison.
- **Generated assets.** Keep the current convention until a second consumer or
  a stale-output incident occurs (B-011).
- **Node 20.** Keep Node 22 LTS as the supported floor until a green Node 20
  smoke test exists (B-015).
- **Skipped results in Needs attention.** Triage still lists skipped results as
  needing attention while the pass ratio treats them as not attempted.
  Revisit when a user reports the triage as noisy or misleading; changing its
  membership is a separate report-rendering decision.
- **Failed-only preset hides triage and sources.** The preset hides the triage
  index and source strip so only failed rows and their controls remain; both
  return when the preset is undone. Revisit if users use the preset as a triage
  surface.
- **History `revision` sanitization on read.** The reader/writer validate a
  stored `revision` only as a non-empty 1-200 code-point string and preserve it
  verbatim; only the shared builder sanitizes the detail-summary value (trim,
  ANSI/OSC/control/bidi strip, empty omission, 200-code-point cap) and no
  surface renders the stored field. Trigger: a report, CI, email or API surface
  renders stored `revision` or untrusted history crosses a higher trust
  boundary; then reject or sanitize whitespace/control-bearing values on read
  with a spec update and tests.
- **Recording history from `--json`/`--ci` without HTML.** `--history` requires
  `--out`, so a summary-only or CI-only run records nothing. Trigger: an agent
  or CI consumer wants trend data without a report file; then decide whether the
  sidecar is read-only, written, or both, and specify the flow.
- **Attachment warning in `--json` and `--ci` without HTML.** The HTML report
  and the HTML-writing CLI warn about skipped path attachments; summary v2 has
  no warning field by default. In 0.9.0, `--details` (partial) adds the
  count-only `warnings.skippedAttachments` to the summary JSON and the
  count-only `Warnings:` line to Markdown CI; default summary bytes stay
  unchanged (S6 aligns the default CI labels). S3 landed `--ci generic` and Markdown `--details`
  `Warnings:` lines in 0.9.0; generic CI (like GitHub/Azure CI) still has no
  separate skipped-attachment warning annotation line — the skipped count
  stays on stderr for HTML/PDF, in `--details` JSON `warnings.skippedAttachments`
  and in the `--details` Markdown `Warnings:` line. Trigger: an agent or CI
  consumer needs the signal in the default summary or in CI annotations
  (including generic CI) without `--details`.
- **Display-URI fixed-point decoding (no pass cap) and analysis window.** The
  canonicalize-then-redact pipeline builds a stream of visible code points
  plus internal `GAP` tokens and has no pass cap: percent decoding and gap
  absorption reach a fixed point over all layers through one left-to-right
  stack reducer, with strict UTF-8, one gap-aware terminal/control state
  machine (including the deferred CSI drive-colon guard) and one redaction pass
  on the canonical stream. It is linear (O(n) including malformed input),
  stateless (no global mutable state) and idempotent, without offset maps,
  cache, recursion, repeated whole-string passes or a fixed lookahead window;
  `displayUri`/`analyzePath` share the same result and relative paths are
  never redacted. Privacy-first trade-offs (unterminated 8-bit C1 strings
  consume the remainder, hidden-separator over-drop, scoped authority `@`
  fold with ordinary path `@` preserved where a home marker appears earlier
  and over-drops otherwise, visible `@` as a marker boundary for hidden
  authority home roots) are documented in `LIMITATIONS.md` and
  `AGENT-INTERFACE.md`. Trigger: a privacy leak, regressions against the
  linear/memory ceilings, or a user reports an over-drop; then revisit the
  canonical stream rules with fixtures, performance evidence and docs rather
  than reintroducing a bounded pass scheme.
- **Featureless synthetic display name cap.** The synthetic feature name is
  `displayUri(uri)`, uncapped: the 100 MB input cap bounds it and
  `test/input/featureless-messages-s8.test.ts` pins 2,000-character retention
  (2,050-character synthetic display name retained). B-067 display-URI
  hardening landed in S9. Trigger: a hard output-size bound
  applies or a user report shows an oversized synthetic feature heading; then
  add a shared surrogate-safe cap with spec, docs and boundary tests without
  changing the grouping key (raw pickle URI or the shared fallback key).
- **Environment/CI metadata field caps.** Under `--details`, environment and CI
  metadata strings are bounded by the 100 MB input cap and are not copied per
  scenario, so no per-field output cap is applied today. Trigger: a consumer
  needs a tighter output-size bound or a metadata field becomes replicated per
  row; then add shared 200-code-point surrogate-safe caps with spec, docs and
  boundary tests.
- **Flaky status and broader retry history.** The report shows a display-only
  `flaky` badge and a tag-only run-metadata count; the history sidecar records an
  optional per-run `flaky` count that Trends renders as `Flaky` and `Flaky share`
  (a flagged share, not a probability). A per-scenario flaky status, filter,
  summary field or retry trend would still need a schema decision. Earlier
  evidence now ships as a report-only HTML block (up to three starts, one image,
  single-input Playwright, 10 MB). Deferred: every earlier attachment or
  screenshot, an earlier Messages image, an earlier multi-input image, a
  searchable earlier message, and special handling for expected-failure retries,
  which currently show their raw earlier failures. Trigger: a user asks for flake
  forensics, a group needs more than one earlier image, or an expected-failure
  retry misleads a reader.
- **B-098 CR-only message text — resolved in `strip-ansi-cr-fast-path` on 2026-12-31 (see the Resolved entry; originally logged as B-018 in the archived benchmark change).** Before the fix, the fast-path probe excluded CR while the scan stripped
  it, so a CR-only message was returned unchanged and a message with CR plus
  another control lost CR. This predated #17; the benchmark excluded CR to keep
  the original change behaviour-neutral. The Resolved entry records the fixed
  probe (CR included), CRLF/mixed handling, updated pins/docs and benchmark
  output equivalence. Trigger: the next `stripAnsi` logic or test change (a
  comment-only edit does not fire it), or a new CR-only report; promote to an
  issue then.
  Spec-sync debt (recorded 2026-12-31, resolved in the 0.10.0 archive sync on
  2026-12-31): `openspec/specs/cli-api/spec.md` had listed CR among the escaped
  Azure annotation characters while CR is now stripped before escaping; the
  synced requirement states that ANSI sequences and C0/C1 controls including
  CR are stripped before escaping and keeps `src/ci.ts:300`'s unreachable CR ->
  `%0D` branch as harmless defense.
- **ANSI benchmark follow-ups.** Deferred from #17: caching the quick benchmark
  document across tests (the suite is about 3 s; not worth the test
  restructuring), a full-mode structural unit test (the Node 22 Linux CI step
  already runs full mode), a fault-injected output-equivalence path (production
  and the references share the scanner, so it would test the harness), host
  metadata and Linux calibration (the JSON stays host-neutral; the fixed Linux
  run is the stable signal), and a `review` job-summary line (a `review` exits 0
  by design). Trigger: the benchmark is next changed, a mismatch is suspected,
  or the CI budget flakes.
- **Report scenario/step split.** Keep `report.ts` as one module while it stays
  under about 800 lines and has one consumer. Extract `scenarios.ts`/`steps.ts`
  when it exceeds that size or a second consumer needs scenario/step rendering.
- **B-018 Unvalidated legacy step shapes — argument/docString/keyword part
  resolved in S28 (`005616e`, task 29.2).** `src/input/legacy.ts`
  `validateStep`/`validateLegacyFeatures` now rejects non-object `arguments`
  entries, non-string `arguments[].content`, non-string camelCase
  `docString.content`/`value` and non-string `step.keyword`/`element.keyword`
  with clean `Invalid legacy JSON in <source>: ...` messages (the clean catch
  strips leading `TypeError:`), exit 1 and write no output files; covered by
  `test/s28-legacy-shapes.test.ts` and recorded in `s28-evidence.md`. The
  CR-only message-text item is separate under B-098 (resolved in
  `strip-ansi-cr-fast-path`). Residual unvalidated step
  fields not covered by S28 (`name`/`line` types, custom table cell payloads)
  still fail closed before any report is written. Trigger: a user report or
  untrusted report exchange hits one of those residual fields, or the next
  legacy validation change.
- **B-019 Element-level Behave status is ignored for scenario status.** A
  scenario-level hook failure without a step result can render as passed. It is
  documented in `docs/LIMITATIONS.md`. Trigger: a user reports a Behave hook
  failure rendered as passed, or before claiming full Behave hook support.
- **Zero-byte attachments.** An attachment whose inline body is empty is
  dropped instead of rendered as an empty image or file; the byte total is
  unchanged and no skip notice is emitted. The Playwright earlier-image path
  filters an empty body by design, and an empty attachment carries no content.
  Trigger: a user reports a missing empty attachment, or an attachment-count
  parity claim needs the raw producer count.
- **Compat `jsonDir` read before a guard.** With `ignoreBadJsonFile: false`,
  the compat shim reads a file in its sidecar pass before any per-file size
  guard, so a very large `.json` can be read before the core loader's 100 MB cap
  applies; the flag's own pre-read accounting is separate. Trigger: the compat
  shim is next touched or a user reports a large-directory/OOM scan; then stat
  before `readFeatures`.
- **GitHub annotation text sanitising — resolved by S3 in 0.9.0 (2026-12-19).**
  GitHub error title/message and notice text now strip ANSI/OSC sequences,
  bidi marks and controls, escape CR/LF as `%0D`/`%0A` (U+2028/U+2029/U+0085 as
  `%0A`) and apply bounded caps so `::error` cannot start a second command or
  spoof lines; ordinary clean no-details GitHub bytes stay identical to 0.8.0
  (`test/ci-source-annotations.test.ts`). Trigger: a workflow-command escape
  bypass or Unicode separator edge is reported, or `src/ci.ts` GitHub escaping
  is next changed.
- **Directory scan read budget.** Directory scans have no aggregate read budget
  after audit 2; skipped files are read and hashed but not counted. Trigger:
  artifact directories with hundreds of MB of unrelated JSON; then add a
  separate scan/read budget without changing the loaded-file accounting.
- **Attachment selector cost.** The rendered-attachment selector runs twice per
  HTML report, once for the model and once for the summary, about 11 ms at
  10,000 scenarios. Trigger: the 0.7 performance pass or attachment-heavy
  reports.
- **Earlier-retry image input count.** Earlier-retry images use
  `ordered.length === 1`, so one Playwright report plus a skipped empty shard
  loses the earlier-retry image although `inputFiles` is 1. Trigger: retry
  evidence is reported missing in a single-report directory with skipped
  files; then base the budget on loaded groups.
- **Synthetic 1970 finish time.** A Playwright run without timing and with a
  duration of at least 1 s synthesizes a 1970 `testRunFinished` (`finishedAt`)
  while `startedAt` is unknown; it is not rendered today. Trigger: `finishedAt`
  is exposed in any output; then guard it like `startedAt`.
- **`Attempt: 1` label.** The report prints `Attempt: 1` for single-attempt
  Messages runs while the summary stores 0 and the official formatter prints no
  attempt. After S19, a synthetic Playwright input that repeats `retry` 0 shows
  the scenario meta as `Final attempt` while the earlier row keeps `Attempt 1`.
  Trigger: the 0.7 parity bundle or a user reports the remaining single-attempt
  `Attempt: 1` label; then hide the label for a single attempt.
- **Incident panel UX follow-ups.** The contract keeps the panel above the
  triage and reuses the scenario detail (error box and metadata included) and
  keeps the triage for a single incident. The S24 filter-visibility finding is
  resolved (2026-12-22): the panel follows the active filters and hides whenever
  its incident row is hidden (search/tag/status/preset, combinations and
  URL-restored state), restoring when the row is visible; static/no-JS keeps the
  server-rendered panel. S25 (collapsible panel, default expanded, localized
  header toggle with in-memory state, static/no-JS/print/PDF expanded) is
  implemented in the 0.9.0 `ci-gate-agent-model` contract (meta-issue #38);
  all reviews passed on `e176e24` (tasks 26.1/26.2 closed). The 2026-12-22
  UI-audit S26 slice (meta-issue #38; implemented, S26 review round-1 fixes
  applied and reviews passed through `31f10ac`; post-S26 CI overflow fix
  `26c2a3b` historical/pre-hardening and CSS hardening follow-up `46abc9d` on
  `9b614f0`/`26c2a3b` recorded in `s26-evidence.md`, with CSS hardening reviews
  all PASS on `46abc9d` — SCR, CR, DAR, STR and UXR)
  fixes the incident-panel-adjacent UI
  defects (whitespace query, detail-row search cap/note, fresh-load deep-link
  focus, URL hygiene) and hides the S14 slowest panel under shared filters.
  Three UX findings plus the open-attachments overload remain deferred, not
  silently applied: the panel repeats the step error and the
  feature/attempt/started meta of the reused detail; a one-incident run shows
  the same scenario three times (panel, triage, row); the duplicate block costs
  about 70 px of the first viewport; and when the failed scenario carries
  text/JSON attachments the incident opens them all in the first viewport
  (over-framed, evidence-dense research UI). Trigger: a user reports the panel
  as noisy or the open-attachments view as overloaded; then decide them
  together in one report-rendering change (keep S24 filter and S25 collapse
  behavior). S20-B release-prep review (2026-12-23) verified S24
  filter-visibility resolved. Later resolved in 0.9.1 (`report-ux-091-patch`,
  #41): UI-6 hidden-target deep links, the baseline combined `?change=` cases,
  tabs roving tabindex, Expand-all on filtered rows, the incident-row focus
  target and the German singular slowest note (each recorded with its
  resolution in this file). Still open with their triggers: slowest print row
  breaks, incident noise/open-attachments, this entry and the S14 residuals
  below. **Baseline change filter combined-case follow-up -- resolved in 0.9.1
  (`report-ux-091-patch`, #41).** Previously `BASELINE_SCRIPT` overlaid after
  `CLIENT_SCRIPT` and stayed out of S24/S25/S26 scope, so a baseline change
  filter could leave the incident row hidden while `#incident` stayed visible
  and `?change=` alone left the S14 slowest panel visible. In 0.9.1 the
  baseline script sets `#incident.hidden` from its incident row visibility and
  hides the slowest panel for any non-`all` change filter (`?change=` alone or
  combined with shared search/status/tag filters); returning the Baseline
  `<select>` to `All` re-applies shared filtering and restores both panels when
  active shared filters do not hide them. Static and no-JavaScript reports
  ignore `?change=`.
  **Resolved in 0.10.0 (`incident-panel-density`, #43; commits `7b37091`,
  `5953a9b` and `0d7ff32`; evidence
  `openspec/changes/archive/2026-12-31-incident-panel-density/gate-evidence.md`):** the panel now
  keeps identity, metadata (including the rule label) and a compact failure
  lead in the summary, while the reused `incidentCompact` detail keeps the full
  evidence once without repeated `.detailMeta`; the triage stays a pure feature
  index omitting only the incident-lead feature's failure-reason excerpt, and
  the incident row stays a compact `Shown above` link. Non-screenshot
  text/JSON/URI-list/log incident attachments default closed in scripted
  reports (screenshots stay inline), scripted logs expose a visible sibling
  `.logBox` copy control, `--static`/print open disclosures, default no-JS
  keeps native closed disclosures operable, and no new catalog key, script or
  dependency is added (client 17,492 B with 0 B growth, `REPORT_CSS` 46,298 B,
  +224 B). The historical "Still open ... incident noise/open-attachments, this
  entry" note above is superseded by this resolution.
- **UI-6 hidden-target deep links (2026-12-22 audit, S26 contract) -- resolved
  in 0.9.1 (`report-ux-091-patch`, #41).** Previously a deep-link target hidden
  by URL filter state (`?hide=`, `?query=`, `?tag=`, `?change=`) was skipped by
  `revealHash()` and never auto-revealed or focused; S26 preserved this and
  added fresh-load focus tests only for visible targets. In 0.9.1 a hash
  targeting an existing `[data-scenario]` row hidden by shared filters and/or
  `?change=` clears conflicting `query`/`hide`/`tag`/`change` filters together
  once via `replaceState` (synchronizing controls and the baseline `<select>`),
  then reveals, opens, focuses and scrolls the target. Non-scenario hashes such
  as `#incident` never clear filters, and a target inside an inactive hidden
  tab panel is skipped without clearing filters or auto-switching tabs.
- **Tabs roving tabindex (2026-12-22 audit) -- resolved in 0.9.1
  (`report-ux-091-patch`, #41).** Previously both `[role="tab"]` buttons were
  in the tab order. In 0.9.1 the client initializes roving `tabindex` (`0` on
  the active tab, `-1` on inactive tabs) in `showView()` and keeps it
  synchronized with `aria-selected` and focus on clicks and Arrow/Home/End
  keys, so `Tab` leaves the tablist from the active tab into its panel; server
  tab markup is unchanged.
- **Expand all opens filtered-out rows (2026-12-22 audit) -- resolved in 0.9.1
  (`report-ux-091-patch`, #41).** Previously with Failed hidden, `Expand all
  scenarios` set `open` on hidden filtered-out details (visible when the filter
  was cleared) and `Collapse all` while a search was active was undone by the
  next status-chip/apply auto-open. In 0.9.1 Expand all and Collapse all act
  only on currently visible `details[data-scenario]` rows (`!row.hidden` and no
  `[hidden]` ancestor); hidden rows keep their prior/bookkept open state via
  `hiddenOpen` and hidden feature groups stay closed.
- **Incident copy and helper nits.** The source-grep test that pinned the copy
  scope was replaced by the row-copy e2e; a negative "copy log ignores the
  scope" check returns with the next copy change. `firstLine` exists in
  `report.ts` and `triage.ts`, and the two incident test files each build their
  own `incidentSection` slice; fold both into the B-057 test-helper pass.
- **Narrow print page at 200 % text.** On a 320 px print page with 200 % text
  the German status pill wraps; the gated A4 print and the whole screen
  viewport matrix (including 320 px at 200 %) are clean. Trigger: the next
  print or status-pill change; then give the pill a print rule or drop the
  label beside the dot.
- **RTL `text-align`.** The new one-column `.metaList` rule uses
  `text-align:left`; switch to `start` when an RTL locale is added (fits
  B-066's locale trigger).
- **Test-helper duplication.** Shared test-helper work (view slices,
  attempt/tie streams, `cssBlocks`, the two CLI write wrappers) belongs to
  B-057; fold it into that refactor rather than opening a 0.6.1 finding.
- **`NPM_TOKEN` as a repository secret.** The token stays a repository secret
  mapped only by the `publish` job until a second maintainer or any
  non-maintainer with workflow write access exists. Trigger: that second person
  or access grant; then move it to a `release` environment secret so the
  approval also scopes the secret.
- **Digest trust in the release split.** The checked digest comes from the
  `package` job, which runs `npm ci` and builds, so the split prevents replacing
  the tarball after the digest is recorded, not a compromised build. Trigger: a
  second runner or reviewer, or a reproducible-build requirement; then rebuild
  independently and compare the digest, or move to npm trusted publishing.
- **Residual test nits from the 0.6.1 review.** Small uncovered edge classes:
  `attempt: null` or boolean on a Messages start, a `--out` permission failure
  on Windows, a surrogate pair in the CI feature/URI/`--title` fields, and a
  `--title` cut beside a Markdown special character. Each runs through a shared
  path that already has a representative test. The targeted SCR re-review also
  notes two test-strength limits: the equal-attempt acceptance test puts the
  later timestamp on the later envelope, so a regression to "always last
  envelope" would still pass, and the explicit-empty-first dedupe test is an
  order control, not a pre-fix falsifier. Trigger: the next change to attempt
  selection or input dedupe, or 0.7 retry parity; then add the
  later-timestamp-first case rather than a separate change.
- **0.8.0 pre-release MKT positioning review (2026-12-19).** Advisory findings
  recorded, not release blockers: the README competitor table carried a stale
  "Unmaintained" cell while the paragraph above records the Nov 2026 7.2.1
  patch ("91 issues" verified open on 2026-12-19), and the check date named an
  older release; `docs/PRODUCT.md` carried a download-figure section and
  initial name-check notes; README and
  `docs/AGENT-INTERFACE.md` kept 0.6.0-era qualifiers (baseline on
  `renderHtml`/`CucumberHtmlStream`, scroll-offset script) and the README
  screenshot had a version-pinned name (now
  `docs/comparison/tolkira-report.png`); B-058's untrusted/CI-supplied
  rationale was implicit in README/changelog and missing from
  `docs/AGENT-SNIPPET.md`; the npm description did not name the
  cucumber-html-reporter migration. Trigger: the user's 0.8.0 handover
  decision (pre-tag fix), the next README/positioning edit, or the next
  public-hygiene pass. Resolved in S12 on 2026-12-22: README competitor
  facts/date/theme count and compat warning/index wording, screenshot rename,
  B-058 rationale, package description and test pins, PRODUCT cleanup with
  internal market/name notes in gitignored `research-internal/`, ADR 0003 /
  AGENTS release-name rule, and stale AGENT-INTERFACE, AGENT-SNIPPET, GLOSSARY,
  ARCHITECTURE and LIMITATIONS qualifiers. S20-B (2026-12-23) verified for
  0.9.0: README Current release bumped to v0.9.0 (comparison-table date line
  now distinguishes 2026-12-19 competitor check from 0.9.0 Tolkira row),
  `docs/AGENT-INTERFACE.md` capabilities/manifest version examples moved to
  `0.9.0` (B-080 pins green), and AGENT-SNIPPET/PRODUCT/LIMITATIONS/EMAIL/PDF/
  CI/I18N/PLAYWRIGHT-JSON 0.9 flag docs checked current; only stale
  "planned for a later 0.9.0 change" BACKLOG notes needed cleanup.
  S20-C (2026-12-23, task 12.2 public-doc scan completion): numeric npm
  install/download, GitHub star/fork and Jenkins installation-share figures
  and `api.npmjs.org` download-endpoint links in `docs/research/**`
  (`parity-2026-11.md`, `archive/framework-reporting.md`) and residual
  non-public-note citations there were also scrubbed to qualitative
  maintenance/adoption phrasing (including Tolkira's own early install count),
  completing task 12.2's public-doc scan beyond `docs/PRODUCT.md`.
- **Playwright 1.65.1 pin (2026-12-19; lifted 2026-12-24 in 0.9.1 via
  `report-ux-091-patch` Slice C).** Historical context: the dependency refresh
  (`6c8b8ab`) kept `playwright`, `@playwright/test` and `playwright-core` at
  1.65.1 instead of 1.66.1. On 1.66.1's WebKit rev 2413, the two attachment
  `<summary>` expansions in `test/e2e/parity-metadata.spec.ts` each force
  ~26-27 s of layout on the 262 KB `<pre>` (~27.8 s and ~26.1-27.0 s), so the
  test needs ~54 s and hits Playwright's 30 s per-test timeout (isolated run
  passed in ~1.0 min with `--timeout=120000`; the same test passes in 4.5 s
  on 1.65.1). Only that WebKit test failed (Chromium and Firefox passed;
  full 1.66.1 suite 517 passed / 10 skipped / 1 failed). Retested on Playwright
  1.66.0 (WebKit rev 2405, PR #39, 2026-12-23): the same test timed out at the
  default 30 s (took ~84 s / 1.4 min with `--timeout=120000` vs ~1.5 s on
  1.65.1; Chromium passed), so PR #39 was closed with the measured result and
  the 1.65.1 pin stayed. S28 added Dependabot `ignore` entries for `playwright`
  and `@playwright/test` on `>=1.66.0 <2.0.0` (`playwright-core` was not
  ignored) so grouped version PRs did not re-propose the failing bump.
  Maintained status (0.9.1, `report-ux-091-patch` Slice C): 1.66.1 is adopted
  in 0.9.1 with `playwright` and `@playwright/test` `^1.66.1`, optional peer
  `playwright-core` `^1.65.0 || ^1.66.0`, and both Dependabot `ignore` rules
  are removed (minor/patch dev updates grouped, major updates separate PRs).
  The measured WebKit layout cost (~26 s/expansion on the 262 KB `<pre>`) is
  contained by a WebKit-only 120 s per-test timeout (`test.setTimeout(120_000)`)
  scoped to `falls back above the ANSI byte boundary` in
  `test/e2e/parity-metadata.spec.ts`; Chromium and Firefox keep the default
  timeout. Lift trigger: remove the WebKit-only timeout once an upstream WebKit
  layout fix brings the test back under the default 30 s timeout, verified in
  CI on Chromium/Firefox/WebKit.
- **0.9.1 dependency pins (2026-12-24, `report-ux-091-patch` Slice C).**
  `fast-check` `5.0.1` (exact, dev-only; `pure-rand` stays 8.4.2; property
  assertions/seeds unchanged) replaces the 0.9.0 `4.11.1` pin; see B-073 and
  the S22 provenance note. `fast-xml-parser` range and lockfile move
  `^5.12.1`/5.12.1 -> `^5.12.2`/5.12.2; its tightened transitive minimums move
  `fast-xml-builder` 1.3.2 -> 1.3.4, `is-unsafe` 2.0.3 -> 2.0.4 and
  `xml-naming` 0.3.0 -> 0.3.1. CycloneDX SBOM (`--omit=dev`) components change
  accordingly (16 components; `fast-xml-parser` 5.12.2 plus those three
  transitive versions; `fast-check` and Playwright stay dev-only and absent);
  `THIRD-PARTY-NOTICES.md` stays unchanged because `fast-xml-parser` is
  external (not bundled), and lockfile integrities are pinned in
  `test/s28-dependency-pins.test.ts`.
- **0.9.0 bundle budget exception (B-088, 2026-12-20; supersedes the
  2026-12-19 +6% approval and the earlier 2026-12-20 +8% approval).** The user
  approved +10% over the 0.8.0 baseline for `dist/cli.js` and `dist/index.js`
  only (ceilings 465359 B and 407672 B; pre-change 423054 B and 370611 B),
  with `preChangeBytes` kept at the 0.8.0 values. Compat bundles stay at the
  existing +2% ceilings (300/306 B and 18349/18715 B). After the measured S9
  round-5 overflow (`dist/cli.js` 470322 B), the user approved a later
  2026-12-20 one-time S9 step raising `dist/cli.js` only by +2 percentage
  points to +12% over the 0.8.0 baseline (ceiling 473820 B, headroom 3498 B);
  `dist/index.js` stays at +10% (ceiling 407672 B, measured 400387 B) and
  compat bundles stay +2% (18463/18715 B and 300/306 B). Further `dist/cli.js`
  growth needs byte reduction or a new explicit user approval. On 2026-12-21
  the user approved a new explicit S9 round-13 budget decision raising the
  0.9.0 ceilings to 479500 B for `dist/cli.js` and 409500 B for
  `dist/index.js` (compat ceilings stay 18,715/306 B; `preChangeBytes` stay
  423054/370611 B), with round-13 measured bundles 479,320 B (headroom 180 B)
  and 409,385 B (headroom 115 B); round 14 remeasured 479,396 B (headroom
  104 B) and 409,461 B (headroom 39 B) within the same ceilings; the
  2026-12-20 market comparison found no peer
  with an equal feature list and Tolkira remains the smallest feature-rich
  single-file report on the tested fixtures. On 2026-12-22 the user approved a
  new explicit S21 budget decision for the readable pre-S21 renderer/scanner
  restoration: the readable scanner measured 480,752 B for `dist/cli.js` and
  410,807 B for `dist/index.js` before the S22 parser fixes, over the old
  479,500/409,500 B ceilings, so the ceilings are raised to 481,500 B for
  `dist/cli.js` and 411,000 B for `dist/index.js` (compat stays 18,715/306 B;
  `preChangeBytes` stay 423,054/370,611 B). The resulting build measures
  `dist/cli.js` 480,847 B (headroom 653 B), `dist/index.js` 410,902 B
  (headroom 98 B), compat 18,696/300 B (headroom 19/6 B). On 2026-12-22 the
  user approved raising the 0.9.0 ceilings to `dist/cli.js` 487,500 B and
  `dist/index.js` 416,800 B (compat stays 18,715/306 B; `preChangeBytes` stay
  423,054/370,611 B) for S14/S24/S25 after the S14 slowest-panel candidate
  measured 484,868 B and 413,617 B (headroom 2,632/3,183 B; S14 review-fixer
  final build 484,802/413,284 B, headroom 2,698/3,516 B; compat 18,696/300
  B, headroom 19/6 B). The 2026-12-22 fresh public-safe market check found no
  peer matching or exceeding Tolkira across all tested axes (peers can lead on
  specific axes); Tolkira remains the smallest feature-rich single-file offline
  report on the tested shared fixtures (qualified tested-fixtures claim, not an
  unqualified equal-feature claim; the bundle ceiling is an engineering budget,
  not a market-relative requirement). Trigger: S20 final re-baseline or the next
  release; S20 re-pins final 0.9.0 sizes. On 2026-12-22 the user also approved
  raising the client-script budget from 16,000 B to 17,000 B
  (`scripts/build-search.mjs` `MAX_BYTES` and deliberate `< 17_000` pins);
  `CLIENT_SCRIPT` was 15,812 B at S14 (`be8ae5c`); S24 landed at 15,977 B
  (+165 B, hash `f214d1d7…`); S25 landed at 16,604 B (+627 B over S24, hash
  `c13386d1…`; +38 B over the 16,566 B S24+S25 candidate after review round 1
  removed the uncontracted live-count initializer and reused the module-level
  incident panel). `REPORT_CSS` 45,956 B (+646 B over S24, SHA-256
  `a36e72d5…`). S15 then interleaved after S25 (email cap landed
  `d7cee72`/`1e3af01`), S16 after S15 (email error snippets), S17 after S16
  (PDF paper format, which raised both bundle ceilings stepwise; the older
  post-S16 488,794/489,500 B cli and 416,770/416,800 B index numbers are
  historical) and S18 after S17 (PDF header/page numbers, which measured
  491,908/418,095 B, compacted to 491,892/418,079 B and raised both bundle
  ceilings stepwise to 493,000/419,000 B; those post-S18 sizes are
  historical). S19 then measured the pre-S26 baseline: `dist/cli.js`
  492,132/493,000 B (868 B headroom), `dist/index.js` 418,319/419,000 B
  (681 B headroom), compat 18,696/18,715 B and 300/306 B (19/6 B headroom),
  client 16,604/17,000 B (396 B headroom). The 2026-12-22 UI-audit S26 slice
  is the third intentional default non-static report / client-script byte
  change in 0.9.0 (after S24/S25). S26 implementation landed `CLIENT_SCRIPT`
  at 16,995/17,000 B (5 B headroom, SHA-256 `f944d92c…`), with measured
  bundles `dist/cli.js` 492,539/493,000 B (461 B headroom), `dist/index.js`
  418,726/419,000 B (274 B headroom), compat 18,696/300 B under 18,715/306 B
  (19/6 B). The S26 review fix (2026-12-23; pre-CI-fix history) measured
  `CLIENT_SCRIPT` 16,999 B (+4 B; +395 B over S25, SHA-256 `a93999cb…`) and
  raised the client cap stepwise from 17,000 B to 17,500 B (501 B headroom)
  under the recorded 2026-12-22 user-autonomy budget decision and fresh
  2026-12-22 public-safe market comparison (no equal/superset peer; qualified
  smallest feature-rich single-file offline report on the tested fixtures;
  bundle ceilings are an engineering budget): `scripts/build-search.mjs`
  `MAX_BYTES = 17_500` and deliberate `< 17_500` pins in
  `test/client-bundle.test.ts`, `test/incident-collapse-s25.test.ts`,
  `test/render-baseline-filter.test.ts` and `test/render-print.test.ts`. The
  review fixer bundles measured `dist/cli.js` 492,611/493,000 B (389 B headroom)
  and `dist/index.js` 418,798/419,000 B (202 B headroom), compat 18,696/300 B
  under unchanged 18,715/306 B ceilings (19/6 B); no bundle or compat ceiling
  was changed. `REPORT_CSS` 45,956 B and `BASELINE_SCRIPT` 3,133 B stayed
  unchanged; the existing `client.searchNote` copy was pluralized in en/de (no
  new key, 21 `client.*` keys stay) and catalogs regenerated. The post-S26 CI
  overflow fix (`26c2a3b`, 2026-12-23, issue #38; historical/pre-hardening)
  added `overflow-wrap:anywhere` to shared `.triageCounts` (`REPORT_CSS`
  45,979 B, +23 B, SHA-256 `b60c10f8…`), measured `dist/cli.js`
  492,634/493,000 B (366 B headroom) and `dist/index.js` 418,821/419,000 B
  (179 B headroom), compat 18,696/300 B under unchanged 18,715/306 B ceilings,
  `CLIENT_SCRIPT` 16,999 B and `BASELINE_SCRIPT` 3,133 B unchanged; no ceiling
  changed and report/parity/golden pins were re-pinned. Post-S26 CSS hardening
  (2026-12-23, issue #38; current final) adds +95 B to shared `REPORT_CSS`
  (`REPORT_CSS` 46,074 B, SHA-256 `45e90718…`: `.triage h2`/`.triageLead`
  wrapping, shrinkable `.triageStatus` and `.triageScenarios a` column),
  measuring `dist/cli.js` 492,729/493,000 B (271 B headroom), `dist/index.js`
  418,916/419,000 B (84 B headroom), compat 18,696/300 B under unchanged
  18,715/306 B ceilings (19/6 B), `CLIENT_SCRIPT` 16,999/17,500 B (501 B) and
  `BASELINE_SCRIPT` 3,133 B unchanged; no ceiling changed; static and
  non-static report/characterization/golden/chunk/parity/display-uri/S14/PDF/
  logo/third-party pins were re-pinned and explicit report CSS changes are
  recorded in `s26-evidence.md`. The 17,500 B client cap and compat ceilings still
  stop/report options for an explicit user decision if exceeded. Recorded
  lead budget decision under user autonomy (2026-12-22, with the fresh
  2026-12-22 public-safe market comparison: no peer matching or exceeding
  Tolkira across all tested axes; peers can lead on specific axes; qualified
  smallest feature-rich single-file offline report on the tested shared
  fixtures): after reuse/compaction when implementation measures need, S26
  may raise the `dist/cli.js` ceiling stepwise (and `dist/index.js` only on
  measured overrun) within sensible measured bounds without separate user
  approval, documenting measured before/after sizes and the comparison in this
  backlog/design/tasks/evidence and updating the parity fixture/ceilings
  explicitly; ceilings are never changed silently, compat ceilings stay
  unchanged, static markup/CSS stays unchanged unless argued, and S20
  re-baselines final 0.9.0 sizes. S16 then
  interleaved after S15 (email error snippets landed on 2026-12-22): measured
  before ceiling decision `dist/cli.js` 488,957 B and `dist/index.js` 416,901 B,
  compacted to 488,794 B / 416,770 B, then under the recorded 2026-12-22 lead
  budget decision raised only `dist/cli.js` stepwise from 487,500 B to
  489,500 B (headroom 706 B) and kept `dist/index.js` at 416,800 B (headroom
  30 B), compat 18,696/300 B (ceilings 18,715/306 B), historical
  `CLIENT_SCRIPT` 16,604/17,000 B untouched. The fresh 2026-12-22 public-safe market comparison
  found no peer with an equal or superset feature list and keeps the qualified
  tested-fixtures claim that Tolkira is the smallest feature-rich single-file
  offline report (peers can lead on specific axes; the bundle ceiling is an
  engineering budget, not a market-relative requirement). S17 (PDF paper format)
  then measured before ceiling decision `dist/cli.js` 489,830 B and `dist/index.js`
  416,996 B; reuse/compaction brought it to 489,813 B / 416,979 B (historical
  pre-review-fixer), then under the recorded 2026-12-22 lead
  budget decision both ceilings were raised stepwise to `dist/cli.js` 490,500 B
  and `dist/index.js` 417,500 B; the S17 review fixer updated the `renderPdf`
  JSDoc (+10 B in the preserved bundle comment), giving measured
  `dist/cli.js` 489,823 B (headroom 677 B) and `dist/index.js` 416,989 B
  (headroom 511 B); compat stayed
  18,696/300 B under unchanged 18,715/306 B ceilings and historical
  `CLIENT_SCRIPT` stayed 16,604/17,000 B. The fresh 2026-12-22 public-safe
  market comparison found no peer with an equal or superset feature list and
  keeps the qualified
  tested-fixtures claim (peers can lead on specific axes; the bundle ceiling is
  an engineering budget, not a market-relative requirement). S18 (PDF header and
  page numbers) measured before ceiling decision `dist/cli.js` 491,908 B and
  `dist/index.js` 418,095 B; reuse of the existing sanitizer/escaping helpers
  and compaction brought it to 491,892 B / 418,079 B, still over the S17
  ceilings, so under the same recorded 2026-12-22 lead budget decision both
  ceilings were raised stepwise to `dist/cli.js` 493,000 B (headroom 1,108 B)
  and `dist/index.js` 419,000 B (headroom 921 B); compat stayed 18,696/300 B
  under unchanged 18,715/306 B ceilings and historical `CLIENT_SCRIPT` stayed
  16,604/17,000 B. The fresh 2026-12-22 public-safe market comparison found no
  peer with an equal or superset feature list and keeps the qualified
  tested-fixtures claim (peers can lead on specific axes; the bundle ceiling is
  an engineering budget, not a market-relative requirement). S27 visual gallery
  dev tooling adds no product bundle/dependency change. S20-B release-prep
  re-baseline (2026-12-23) closed this exception series: measured pre-bump
  (`7436554`, version literal `0.8.0`) and post-bump (`0.9.0`) bundle sizes are
  identical because both version literals are 5 characters — `dist/cli.js`
  492,729 B, `dist/index.js` 418,916 B, compat ESM 18,696 B, compat CJS 300 B.
  `scripts/update-build-parity.mjs` removed `pinnedPreChangeBytes` (old
  423,054/370,611/18,349/300 B) and the temporary `approvedCeilingBytes`
  overrides (493,000/419,000 B): `preChangeBytes` in `parity.json` now equals
  those measured 0.9.0 bundle sizes and every `ceilingBytes` is the standard
  `floor(preChangeBytes * 1.02)` — cli 502,583 B, index 427,294 B, compat ESM
  19,069 B (373 B headroom over 18,696 B, superseding the 18,715 B/19 B compat
  headroom above), compat CJS 306 B. `CLIENT_SCRIPT` stays 16,999/17,500 B
  (501 B headroom; client cap unchanged by S20). Future bundle growth above
  these +2% ceilings needs trimming or a new explicit user/lead budget approval.
- **SVG logo DOCTYPE comments/PIs inside an internal subset (2026-12-20).**
  The linear DOCTYPE scanner tracks quotes and `[...]` depth but does not skip
  XML comments or processing instructions inside an internal subset, so a rare
  valid subset comment/PI containing an unmatched quote or `]` (for example
  `<!DOCTYPE svg [<!-- don't -->]><svg>`) is rejected as a mismatched `.svg`
  logo. Legacy accepted it; there is no security impact and the rejection is
  benign. Keep the conservative quote/bracket scan (CodeQL alert #1 regression
  guard). Trigger: a user reports an SVG logo with a DTD comment or processing
  instruction inside an internal subset; then extend the linear DOCTYPE
  scanning to skip comments/PIs and add a regression test.
- **CodeQL weekly schedule (B-073 override, 2026-12-19; S10 of
  `ci-gate-agent-model`, meta-issue #38).** The committed
  `.github/workflows/codeql.yml` uses CodeQL advanced configuration for
  `javascript-typescript` and `actions` with a weekly Monday schedule,
  explicitly overriding B-073's no-new-weekly-job preference; S20-B recorded the
  override in the 0.9.0 changelog on 2026-12-23. The workflow has landed (2026-12-22) and GitHub
  default setup is disabled (`state: not-configured`, verified 2026-12-22 via
  `GET /repos/Silasoa/tolkira/code-scanning/default-setup` and re-read with
  `state: not-configured` on 2026-12-23; outside version
  control). Advanced workflow run `50934069483` on `3e815ed` succeeded with
  SARIF uploaded; the earlier run `50931169267` on `d712cdc` had failed SARIF
  processing while default setup was enabled. S23 completed the CodeQL pass on
  2026-12-22 (`28144e1`, `2599899`, `b1f6589`, `6118d55`, `d5908ac`; advanced
  run `51088208895` on `d5908ac` succeeded): source #12/#13, scripts #7–#11,
  tests #14–#23, #34 and follow-up #48–#50 are fixed; golden-fixture alerts
  #24–#33/#35–#36 were dismissed as `used in tests` with the approved comment
  after post-push verification and read back; #2/#4/#5 remain dismissed. At that 2026-12-22 S23 snapshot, the only open CodeQL alerts were #3
  (`src/render/chunks.ts`, S21 fix) and #6 (`test/baseline-s4-helpers.ts`, S23
  fix): both current advanced-run instances fixed, overall state open on the
  stale disabled default-setup dynamic instance from `d712cdc`; neither was
  dismissed and no CodeQL settings or `paths-ignore` change was made.
  **2026-12-23 S20-B read-only API inventory (S20-B snapshot, superseded as
  current state by the S20-C line below):**
  **25 open code-scanning alerts** = **15 CodeQL** + **10 Scorecard**.
  CodeQL 15: stale default-setup #3 and #6; twelve new golden-fixture numbers
  #88–#91/#93/#94/#96–#101 on `test/fixtures/render-golden/minimal.html` and
  `attachments-presentation.html` under category `.github/workflows/codeql.yml:analyze`
  (`js/use-before-declaration` #88–#91, `js/useless-assignment-to-local`
  #93/#94/#96/#97/#100/#101, `js/automatic-semicolon-insertion` #98/#99;
  #92 and #95 are `state: fixed`) caused by S24–S26 embedded client-script
  changes in those static HTML fixtures — not covered by the approved 12-alert
  dismissal and not dismissed by S20-B; and high-severity #87
  (`js/incomplete-multi-character-sanitization`) on `test/pdf-header-s18.test.ts:94`
  (test `templateText` regex `.replaceAll(/<[^>]*>/g, '')`, open on
  `refs/heads/main` at `7436554`, created 2026-12-22T21:59:06Z, advanced
  analysis). Scorecard 10 open: `BranchProtectionID` #37, `PinnedDependenciesID`
  #38–#43 (6), `MaintainedID` #45, `CodeReviewID` #46, `CIIBestPracticesID` #47;
  `FuzzingID` #44 moved to `state: fixed` at 2026-12-22T15:49:08Z because
  Scorecard's Fuzzing probe recognizes S22's `fast-check` property tests
  (original creation list at 2026-12-22T12:17:23Z had all 11). Full details in
  `SECURITY.md`; S23 dispositions in `s23-evidence.md`.
  **2026-12-23 S20-C authoritative current line (fresh read-only GET
  `state=open&per_page=100` at `2026-12-23T21:07:42Z`):** **24 open
  code-scanning alerts = 14 CodeQL + 10 Scorecard**. Open CodeQL numbers:
  #3, #6 (stale disabled-default-setup instance from `d712cdc`; advanced
  instances fixed, never dismissed) and golden-fixture #88–#91, #93, #94,
  #96–#101 (#92/#95 `state: fixed`). High-severity #87 is **`state: fixed`**
  (`fixed_at` `2026-12-23T20:56:02Z`) after test-only commit `b51099a`
  (`templateText` linear scan replacing `.replaceAll(/<[^>]*>/g, '')`) and
  CodeQL run `51435711274` success on `0164f68` — fixed in code, not dismissed
  via API. That S20-C snapshot was superseded by the user-approved dispositions
  executed on 2026-12-23: the 12 golden-fixture alerts (#88–#91, #93, #94,
  #96–#101) dismissed as `used in tests` and stale default-setup #3/#6 dismissed
  as `false positive` with fix comments, all 14 read back `state: dismissed`
  with the matching `dismissed_reason`. Current authoritative count after that
  disposition (fresh `state=open` GET): **10 open code-scanning alerts = 0
  CodeQL + 10 Scorecard**. Open Scorecard numbers (documented as expected open
  for 0.9.0; see `SECURITY.md` for the per-check reasons): #37
  (`BranchProtectionID`) is the only unprotected-`main` finding; #38–#43
  (`PinnedDependenciesID` ×6) are Scorecard `npmCommand` findings on `npm ci`,
  `npm install -g npm@12.2.3`, `npm pack`/`npm sbom` in `ci.yml` and
  `release.yml` (versions pinned, npm package integrity hashes not — not
  unpinned action SHAs); #45 (`MaintainedID`) is repository age under 90 days;
  #46 (`CodeReviewID`) is 0/30 reviewed/approved changesets in the
  solo-maintainer workflow; #47 (`CIIBestPracticesID`) is no maintained OpenSSF
  Best Practices badge; #44 `FuzzingID` remains `fixed`. CodeQL default setup
  remains `state: not-configured`.
  Trigger:
  the weekly schedule shows unwanted noise or cost, or the user revisits the
  override; then update this decision, B-073 and the workflow together.
- **Scorecard public publishing (B-073, 2026-12-22; S11 of
  `ci-gate-agent-model`, meta-issue #38).** `.github/workflows/scorecard.yml`
  runs on push to `main` and manual `workflow_dispatch` only (`workflow_dispatch`
  publishing is upstream-experimental; the job guards the default branch) with
  top-level `contents: read`, one `ubuntu-latest` analysis job with
  `contents: read`, `security-events: write` and job-scoped `id-token: write`
  (publishing OIDC only; no `actions: read` for this public repository, no
  secrets), verified SHA pins (`actions/checkout` v7.0.1 with
  `persist-credentials: false`, `ossf/scorecard-action` v2.6.0,
  `github/codeql-action/upload-sarif` v4.39.7) and `publish_results: true`.
  Results publish publicly to the OpenSSF Scorecard API
  (`https://api.scorecard.dev/projects/github.com/Silasoa/tolkira`), viewer
  (`https://scorecard.dev/viewer/?uri=github.com/Silasoa/tolkira`) and badge
  (`https://api.scorecard.dev/projects/github.com/Silasoa/tolkira/badge`), and
  `results.sarif` is uploaded to code scanning. No weekly cron is added,
  keeping B-073's no-new-weekly-job preference (the CodeQL weekly schedule
  above is the only override); S20-B recorded the update in CHANGELOG/BACKLOG
  on 2026-12-23 and re-checked public workflow configuration unchanged.
  `fail_on_publish_error: false` keeps publish failures as warnings and
  Scorecard findings alone do not fail CI. Branch-Protection is expected to be
  reported while `main` remains unprotected: only the `release-tags` ruleset
  exists and S11 changes no branch-protection or ruleset setting (only #37
  `BranchProtectionID` is an unprotected-`main` finding; the other open
  Scorecard alerts have the distinct per-check reasons recorded in
  `SECURITY.md`).
  actionlint 1.7.12 and zizmor 1.33.1 lint the workflow with the rest.
- **S22/S23 and S20 release provenance (2026-12-22; D11 of
  `ci-gate-agent-model`, meta-issue #38).** User-approved scope recorded in the
  change contract: S22 parser property/fuzz tests with exact devDependencies
  `fast-check` `4.11.1` and `@fast-check/vitest` `0.6.2` (verified
  real/current 2026-12-22; `4.11.1` was the 0.9.0 pin and latest `fast-check`
  5.0.1 was held at that time, then bumped to exact `5.0.1` for 0.9.1 in
  `report-ux-091-patch` Slice C on 2026-12-24 with assertions/seeds unchanged;
  dev-only; parser bug fixes stayed within the approved bundle
  ceilings) for legacy JSON, Messages
  NDJSON, JUnit XML and Playwright JSON; S23 CodeQL security pass and test
  hygiene (B-095 handle-based bounded input/compat reads, B-096 secure script
  temp/handle fixes, B-085/B-086/B-087/B-090, B-097 test-code fixes) before S20,
  with B-086 reconciled against the existing `test/history-window.test.ts:486-503`
  row; S23 completed on 2026-12-22 (commits `28144e1`–`d5908ac`, evidence in
  `s23-evidence.md`; bundles cli 479,339 B, index 409,404 B, compat 18,696 B,
  all under the approved ceilings; `sidecar.d.ts` intentional declaration
  manifest re-pin `ad8f3b07…`); S20 GitHub Release asset attestation/provenance for the checked tarball
  and CycloneDX SBOM via pinned `actions/attest` in a separate non-build
  `attest` job (token scope: `id-token: write` also in release attest;
  `attestations: write` only in release attest; `artifact-metadata: write` is
  not granted because upstream source shows it is only needed for registry
  storage records with `push-to-registry`), Sigstore bundles attached to the
  Release after explicit per-version approval, online/offline `gh attestation
  verify` docs, no retroactive signing of older releases (including
  v0.7/v0.8), and gradual Scorecard Signed-Releases improvement over the last
  five releases. S20-A implementation landed on 2026-12-23 (Red `b33c6c8`;
  implementation `c6218ca`, full `c6218caa3daed9a3e929158d065e88ca7c951035`;
  `.github/workflows/release.yml` `attest` job + `publish` needs
  `[package, attest]`, scanner approval and S11 Scorecard test split + docs;
  see `s20-evidence.md`). S20-A reviews: Ember round SCR, CR, SEC, DAR, STR all
  PASS on `c6218ca`; independent cross-check round SCR PASS and CR/SEC/DAR/STR
  PASS (CR also ran actionlint 1.7.12 and zizmor 1.33.1 clean). CI on `c6218ca`:
  `workflows` (actionlint/zizmor/shellcheck), CodeQL, Scorecard, Linux e2e and
  `package` PASS; `e2e-macos` failed WebKit plain-Tab traversal
  (`incident.spec.ts:1230`) because macOS Safari/WebKit default Tab skips
  buttons — fixed by `25b7fbc` + `7436554` (`Alt+Tab`/Option+Tab on WebKit
  darwin only, all assertions unchanged). On `7436554`, CI run `51427779713`
  had `workflows` PASS, Node checks and package PASS, CodeQL run `51427779796`
  and Scorecard run `51427779949` PASS, while `e2e`/`e2e-macos` were cancelled
  by superseding pushes (`d8281d4`/`9563a30`/`b72e886`); full local gate is
  run for S20-B and S20-C still owes the packed host matrix. Tasks 21.1, 21.2
  and 21.4 are completed in S20-B; 21.3 and 21.5 remain open.
  On 2026-12-22 the user approved both formerly pending actions: dismissing
  golden-fixture CodeQL alerts #24–#33/#35–#36 as `used in tests` in S23 on
  2026-12-22 after test-code fixes/verification (done: 12 alerts dismissed and
  read back; #6 fixed in the test helper and advanced instance fixed; S20
  immutable-release action since executed, see below), and enabling GitHub immutable releases
  in S20 only after release-workflow asset-before-publish ordering/read-back
  verification. Immutable-release execution record: prior GET
  `/repos/Silasoa/tolkira/immutable-releases` returned
  `{"enabled":false,"enforced_by_owner":false}` on 2026-12-22; coordinator
  verified asset-before-publish ordering in `CONTRIBUTING.md` release step 7 (manual
  draft with tarball, `.sha256`, SBOM and both `.sigstore.json` bundles attached
  before publish; workflow never creates a release) and executed
  `PUT /repos/Silasoa/tolkira/immutable-releases` on 2026-12-23. Post-enablement
  GET read-backs on 2026-12-23 (coordinator and S20-B re-read at
  2026-12-23T20:17:53Z) return `{"enabled":true,"enforced_by_owner":false}`.
  Applies only to releases published after enablement, not retroactively to
  existing releases; no retroactive signing or release mutation. Live
  `gh attestation verify` checks (task 21.5) still run only after explicit
  per-version approval of 0.9.0. Scorecard note corrected in S20-B after
  checking `ossf/scorecard` upstream source: `releasesAreSigned` accepts
  `.sigstore.json` (`signatureExtensions`) while `releasesHaveProvenance`
  looks for `.intoto.jsonl`; `Signed-Releases` scores the last five releases
  with assets (`releaseLookBack = 5`, immutable releases score 10 like
  provenance), so improvement is still gradual over the last five releases.
  S22 completed on 2026-12-22 (Red `d817a34`; implementer fixes in
  `src/input/legacy.ts` and `src/input/playwright.ts`; evidence in
  `red-run-s22.md`; property suite 9/9, 824 ms under coverage / 2.15 s wall on
  Windows Node 26.15.1; fixed malformed legacy tag/argument/row/table/keyword
  errors to carry the adapter prefix and Playwright lone-surrogate URIError via
  a Unicode-mode surrogate replacement (`replaceAll(/[\uD800-\uDFFF]/gu,
  '\uFFFD')`); valid/default bytes unchanged; bundles cli 479,434 B,
  index 409,499 B, compat 18,696 B within ceilings).
  PIR and DXR blind reviews of the S22/S23/S20 contract additions PASSed on
  2026-12-22 (contract 4d53117, clarifications aad9f9d). Trigger: a change to
  the alert/release scope or recorded gates; then update this record and
  execute only the approved action within its gate.
- **S27 local visual gallery dev tooling (landed 2026-12-23; available for
  0.9.0 release prep).** `9b614f0` and hardening `c3b6a8c` added
  `npm run visual:gallery` (`scripts/visual-gallery.mjs`, types in
  `scripts/visual-gallery.d.mts`, guide `docs/agents/visual-history.md`),
  local-first and offline: non-clobbering run directories under gitignored
  `.tmp/visual-history/<YYYY-MM-DD>-<sha7>[-suffix]/`, same-engine/OS
  `latest.json`/`previous` selection and `--compare` iterations. It is dev
  tooling only: not a product feature, not packed in the tarball (100 entries
  unchanged), no default-test browser launch, no CI gate or `npm run check`
  inclusion, and no new product/runtime dependency (workspace `package.json`
  adds only the `visual:gallery` script). Mentioned for release-prep
  availability in tasks/DROP-IN/BACKLOG per task 21.2 (not in CHANGELOG).
- **S23 non-blocking review residuals (2026-12-22).** Recorded without code
  changes (full detail in `openspec/changes/ci-gate-agent-model/s23-evidence.md`):
  dead `writeFileFn` seam in `test/tooling/bench-compare.test.ts` deps (next
  change to `scripts/bench-compare-contract.mjs` or its tests: remove it);
  about 140 lines of duplicated handle test harness in
  `test/input/input-handle-read-s23.test.ts` and
  `test/compat/compat-ignore-bad-handle-s23.test.ts` (next change to either
  suite or another handle test: extract a shared helper); inverted `stripBom`
  option JSDoc at `src/sidecar.ts:19` (next `src/sidecar.ts` or declaration-doc
  change: correct the comment, no behavior change); stress source probe allows
  one path `readFile(output)` (next `scripts/stress.mjs` or probe change:
  require zero path reads and pin the handle open/read/close); B-087 residual
  unhoisted probes in `test/input/playwright-attachment-roots.test.ts` and the
  inline junction/symlink try/catch copies listed in `red-run-s23.md` (next
  change touching a listed file or adding another probe copy: hoist into
  `test/helpers/fs-probes.ts` keeping skip guards); POSIX-only loader/bench
  tests skip on Windows and rely on Ubuntu CI; compat bundle headroom was 19 B
  at S23 (superseded at the S20-B 0.9.0
  re-baseline by standard +2% compat ceiling 19,069 B over 18,696 B = 373 B
  headroom; any growth beyond the +2% ceiling still needs trimming or explicit
  user approval).
- **S14 non-blocking review residuals (2026-12-22).** Fixed in the S14
  review-fixer pass: the unspecced `ReportScenario.sourceName` label workaround
  was removed (the second fixture's pickle label is `Second scenario` for both
  rows; Gherkin AST node names are not scenario labels), the Red test was
  corrected to the contract, `displayUri` sort keys are precomputed and the
  row/anchor pair is derived from the ordered feature list without the
  `scenarioId(0, index)` fallback, feature names use the always-available muted
  `triageMore` class instead of baseline-only `.baselineFeature`, `--slowest`
  help names non-skipped rows, and dash-prefixed values normalize before
  `parseArgs`. Remaining follow-ups are recorded with triggers:
  - **Slowest panel ignores client filters — resolved by S26 (2026-12-22;
    implemented, review round-1 fixes applied, all S26 reviews PASS through
    `31f10ac`; post-S26 CSS hardening follow-up PASS on `46abc9d`); baseline
    `?change=` awareness resolved in 0.9.1 (`report-ux-091-patch`, #41).** The
    S14 residual was picked up by S26 (meta-issue #38): the shared client hides
    the whole slowest panel (located through `#slowest-heading`) like
    triage/sources while any shared search/tag/status/preset state is active
    and restores it when cleared; no row-level filtering, static/no-JS
    unchanged. In 0.9.1 the conditional baseline script also hides the slowest
    panel for any non-`all` change filter (`?change=` alone or combined with
    shared filters) and restores it on `All` when no shared filter is active;
    static and no-JavaScript reports ignore `?change=` (see "Incident panel UX
    follow-ups").
  - **Incident row focus target — resolved in 0.9.1 (`report-ux-091-patch`,
    #41).** The incident scenario row is a `<div>` without `tabindex`, so
    previously `revealHash` scrolled to it but `focus()` was a no-op; the row
    remains reachable by its `Shown above` link. In 0.9.1 a hash targeting that
    non-`<details>` `data-scenario` row expands a visible `#incident` panel and
    focuses/scrolls `#incident` below the sticky bar (skipped when the panel is
    absent or hidden); server markup still adds no row `tabindex`.
  - **German singular slowest note — resolved in 0.9.1 (report-ux-091-patch).**
    `report.slowestNote` had no plural branch, so one shown row read
    `Die 1 langsamsten nach Szenariodauer.` In 0.9.1 the German catalog uses an
    ICU plural (`{count, plural, one {Das # langsamste Szenario nach Szenariodauer.} other {Die # langsamsten nach Szenariodauer.}}`),
    so one shown row reads `Das 1 langsamste Szenario nach Szenariodauer.`
    while two or more keep `Die 2 langsamsten nach Szenariodauer.`; the
    English message stays `Top {count} by scenario duration.` with an updated
    description and en/de parity and catalog pins.
  - **Global control-character escaping.** `escapeHtml` strips bidi marks but
    not C0/C1 controls globally; the slowest panel inherits that renderer rule
    (display/cleanliness only, HTML escaping stays inert). Trigger: the next
    report escaping change or control-character user/security report; then
    centralize control stripping with fixture and byte-pin updates.

## Review follow-ups (2026-11-18)

- **Playwright adapter structure.** Keep one adapter until about 1,800 lines or
  a second JSON shape; then split validation at the existing `validate*` seam.
  A shared millisecond time helper waits for a third adapter.
- **Playwright retry artifacts.** The earlier-attempt block shows status,
  duration and the first failure, and a single-input report embeds at most one
  marked earlier image under 10 MB. All other earlier attachments, the trace
  viewer, search over earlier errors and expected-failure nuance remain
  deferred. Revisit if flake forensics needs more.
- **Attachment containment.** `realpath` blocks symlink and UNC escapes;
  hardlinks inside the roots and growth after the descriptor size check require
  local write access and are accepted for local CI artifacts. Revisit for
  untrusted report exchange.
- **Windows junction/cross-drive and repeat-each** are covered by Linux CI and
  counter IDs, but not by dedicated fixtures; add when a producer needs it.
- **Playwright file-level grouping — opt-in option resolved by S13 in 0.9.0
  (landed `e40780f`).** `--playwright-group-by project|file` (API
  `playwrightGrouping`) groups each project+file pair into one feature in
  `file` mode (default `project` unchanged). Accepted residual trigger: the
  compatibility shim and `CucumberHtmlStream` do not accept the option (shim
  warns and ignores unknown `playwrightGrouping`); revisit if a shim or
  streaming caller asks for file-level grouping.
- **Native Playwright report additions.** Copy prompt (agent-ready failure
  text), slowest scenarios and a step filter are candidates in #24; the step
  filter waits for a real report with >30 steps per scenario, and a project
  filter is only useful for multi-project reports. Do not copy the trace
  viewer, report folder, JS-only SPA, snapshot diff or worker gantt.
- **CI output polish (partially resolved by S1/S3 in 0.9.0).** File/line
  source annotations under `--details` are done (GitHub `file`/`line`/`col`
  properties and `--ci generic` location prefixes, plus Markdown `Warnings:`
  and `Retries:` lines under `--details`). Still deferred with the same
  trigger: skipped-attachment warning annotations in GitHub/generic CI (today
  count-only under `--details` Markdown/JSON and stderr), a flaky warning
  annotation, run-hook detail beyond one run error and attachment-count label
  clarification. Trigger: the next CI usability request or a provider
  annotation-limit incident.

## Post-0.9.0 governance and structure decisions (2026-12-23)

- **Code-health rules, file-size review triggers and deterministic hygiene
  ratchet (user-approved scope 2026-12-23; post-release sequencing updated
  2026-12-24: 0.9.0 is released and archived — next planned slice after
  the `ci-gate-agent-model` archive bookkeeping lands on `main`).** Add to `AGENTS.md`: KISS, DRY, SOLID and YAGNI;
  split by seam and responsibility, never by line count alone; deep modules
  with no shallow pass-through wrappers; mirror `src` domain folders in `test`
  and keep shared helpers under `test/helpers/`; mandatory maintainer approval
  recorded in the OpenSpec change with a written alternatives analysis before
  adding ANY new runtime OR dev dependency. Moderate file-size review triggers
  (soft / hard lines): `src` production TypeScript 600 / 900; unit tests
  (`*.test.ts`) 800 / 1200; e2e tests (`*.spec.ts`) 600 / 1000; test helpers
  400 / 600. Add a deterministic ratchet to `npm run hygiene`: no new root-level
  files in `src/` or `test/` beyond approved entry files; no new files
  exceeding the hard limit; a tracked allowlist of existing over-hard-limit
  files that may only shrink and is removed once a file drops under the limit.
  Generated `client-bundle.ts`/`catalogs.ts`, locale JSON, `test/fixtures/**`
  and lockfiles are exempt.
- **One combined post-0.9.0 structure release for `src/` and `test/`
  (maintainer decision 2026-12-23, overriding two separate releases).** Combine
  test reorganization (`test/` domain folders mirroring `src/`, helpers to
  `test/helpers/`, mega test/helper splits) and `src/` domain layout plus
  internal splits (`playwright.ts`, `display-path.ts`, `model`/`summary`
  deduplication, lean `cli/plan.ts`/`execute.ts`/`ci.ts`, workflow scanner test
  consolidation) in ONE release. It is still gated on its own OpenSpec
  proposal, spec delta, PIR/DXR PASS and explicit maintainer spec approval
  before any code. Public `dist/index.d.ts` and compat declaration hashes must
  stay byte-identical. `src/render/report-client.ts` is NOT split without
  separate explicit approval because `CLIENT_SCRIPT` and CSP/report hashes are
  pinned; string-pinned fixture paths under `test/fixtures/**` stay unchanged.
- **Archive-time docs-test decoupling for `ci-gate-agent-model` — sequenced in
  the 2026-12-24 post-release bookkeeping series before archive.** The docs
  tests that hardcoded `openspec/changes/ci-gate-agent-model/...` paths
  (`test/featureless-messages-docs-s8.test.ts`,
  `test/display-uri-docs-s9.test.ts` and
  `test/email-errors-docs-s16.test.ts`) are decoupled in the test-only commit
  immediately after the release-evidence commit and before the archive commit
  to assert durable product contracts in `docs/` (and drop the script comment
  reference) so `npm test` stays green after archive without binding tests to
  archived slice folders.

## Ideas (not scheduled)

- **Export Playwright test definitions/cases.** A report could expose the
  test/spec definitions (title, steps, file/line) as JSON or Markdown for
  migration or test-case management. Trigger: a user asks for case import or
  export; this is not report parity and no issue exists yet.

## Review follow-ups (2027-01-01)

- **pdf-paper-size (B-030) — accepted non-blocking review notes.** Blind review
  batch PASS (SCR/CR/STR/SEC/PCA/CMP; DAR FAIL fixed in `c4e6d5a` and
  re-reviewed PASS); details in `review-evidence.md`. Accepted notes with
  triggers: in-process validation/mapping getter re-read (TOCTOU) is not a
  privilege boundary because Playwright re-parses validated mm strings —
  revisit only if API option objects from untrusted callers appear; `oneLine`
  lacks U+2028/U+2029 (existing helper behavior) — trigger if
  terminal-escape/single-line requirements expand; optional error-reflection
  length cap follows existing `parsePdfFormat`/`parseHistoryLimit` — trigger a
  new validation policy; redundant `PaperPdfOptions`/`PaperPlan` aliases are
  harmless — clean up if the files are touched; test-hardening ideas (getter
  and U+2028 tests, symmetric inherited-width/own-height API row, some valid
  boundaries via `planCli` not `runCli`→`renderPdf`, paper-only output dir
  only-run.pdf assertion, `preferCSSPageSize` override) — add when next
  touching PDF tests or a regression escapes; `test/e2e/helpers.ts` 515 lines
  is under the 600 hard limit — extract PDF helpers before the next PDF
  sibling grows it; 5000 mm upper bound is unit-only deliberately per design
  D2 — add a render test if an upper-bound issue is reported; host rows used
  the built CLI, not a packed tarball — the packed host matrix belongs to
  0.11.0 release preparation; `detail.includes('--pdf-paper')` text sniffing
  in `src/cli/options.ts` — make structural if the `parseArgs` error contract
  changes; unpinned `--pdf-format requires --pdf` precedence vs conflict when
  `--pdf` is absent — pin if a user reports it; over-broad docs-test prose
  windows — tighten if stale docs slip through.

## Fixed in 0.3

- Outlines/examples, hooks, diagnostics, empty-run semantics, rules/tags,
  Markdown, tag expressions/URL state, CI metadata, attachment polish, CJS
  wrapper, stream adapter, parameter highlighting.
- Architecture: `indexRun` single projection, pure input detection, typed DOM
  contract, CSS filter-status contract.
