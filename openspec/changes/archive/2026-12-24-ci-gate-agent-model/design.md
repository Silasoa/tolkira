# Design — Tolkira 0.9.0 Focus Bundle

## 1. Context

Tolkira 0.8.0 is released at `package.json` version `0.8.0`. The committed
product shape is:

- inputs -> adapters -> sanitized Cucumber Messages envelopes -> `RunIndex` ->
  `LoadedRun` (`summary`, optional baseline comparison, provenance, skipped
  attachment count, input counts) -> outputs:
  - server-rendered self-contained HTML (`ReportModel` built from envelopes);
  - schema-2 JSON summary (`--json`) and schema-1 manifest (`--manifest`);
  - GitHub, Azure and Markdown CI (`--ci`/`--ci-out`);
  - opt-in HTML email (`--email`), optional Chromium PDF (`--pdf`), aggregate
    history (`--history`), and schema-1 capabilities (`--capabilities`);
  - exit codes 0 (generated), 1 (input/render/read/write failure), 2 (usage).
- `src/input/{legacy,messages,junit,playwright}.ts` normalize to Messages;
  `src/report/index-run.ts` indexes; `src/report/model.ts` builds the HTML
  scenario model (which already keeps `line`, rules, backgrounds, earlier
  attempts, skipped-attachment entries and environment/CI metadata);
  `src/summary.ts` builds the stable flat summary (`schemaVersion: 2`);
  `src/baseline.ts` reads one earlier schema-2 summary and classifies rows;
  `src/ci.ts` formats the summary for GitHub/Azure/Markdown;
  `src/artifacts.ts` writes the manifest; `src/capabilities.ts` prints
  schema 1; `src/cli/{args,plan,execute}.ts` own validation, write order and
  confirmations.
- `docs/AGENT-INTERFACE.md`, `docs/CI.md`, `docs/LIMITATIONS.md`,
  `docs/ARCHITECTURE.md`, `docs/I18N.md`, `docs/EMAIL.md`, `docs/PDF.md`,
  `docs/PLAYWRIGHT-JSON.md`, `docs/BACKLOG.md`, `README.md`, `docs/PRODUCT.md`
  and the packed docs are the contract surfaces.
- Workflows live in `.github/workflows/ci.yml`, `codeql.yml`, `scorecard.yml`
  and `release.yml`; action pins, checkout credential handling, token isolation
  and lint jobs are pinned by `test/workflow-config.test.ts` and
  `test/release-workflow.test.ts` (S20 folds the Scorecard workflow suite into
  `test/scorecard-workflow.test.ts` per the S11 split trigger).
- GitHub CodeQL **default setup** was enabled by the user (actions +
  javascript-typescript/typescript, configured 2026-12-19, default query suite,
  weekly schedule managed by GitHub outside repo workflows). The user chose a
  stronger custom **advanced configuration** workflow for 0.9.0 (S10); default
  setup and advanced config cannot coexist, so default setup was disabled via
  the admin API (`state: not-configured`, verified 2026-12-22) and advanced
  run `50934069483` on `3e815ed` succeeded with SARIF uploaded (earlier run
  `50931169267` on `d712cdc` failed SARIF processing while default setup was
  enabled). Open CodeQL alert inventory (GitHub API, 2026-12-22 snapshot; 32
  open CodeQL alerts) separates inherited default-setup alerts #1/#3/#6 from
  advanced-run alerts #7–#36 (created 2026-12-22T00:23:08Z by run
  `50934069483` on `3e815ed`, `security-and-quality` suite). Separately,
  Scorecard SARIF uploads added 11 open Scorecard code-scanning alerts
  #37–#47 (created 2026-12-22T12:17:23Z: BranchProtection, PinnedDependencies
  ×6, Fuzzing, Maintained, CodeReview, CIIBestPractices); they are not
  CodeQL/B-097 findings. Inherited: #1 (SVG regex ReDoS in `src/cli/logo.ts`)
  was fixed by S7 (verified fixed 2026-12-20); #3 (`js/bad-tag-filter`, security
  severity high, `inlineScriptHashes` end-tag regex in
  `src/render/chunks.ts:32`) was fixed by S21's `src` change; #6
  (`js/bad-tag-filter`, `test/baseline-s4-helpers.ts:52`, created 2026-12-19)
  was fixed in S23's test helper (not by S21's `src` change); #2/#4/#5 were
  dismissed as test-only findings (no code change). Advanced run: source
  #12/#13 (`js/file-system-race`, high, `src/compat/options.ts:183`,
  `src/input/load.ts:152`) were fixed in S23 (B-095); scripts #7–#11
  (`js/insecure-temporary-file` #7–#9 in `scripts/bench-compare-contract.mjs`,
  `js/file-system-race` #10–#11 in `scripts/bench-compare.mjs`/`scripts/stress.mjs`)
  were fixed in S23 (B-096); tests/fixtures #14–#36 (23 findings) were handled
  in S23 (B-097: #14–#23/#34 test-code fixes and #6 test-helper fix verified
  post-push, golden-fixture #24–#33/#35–#36 dismissed as `used in tests` on
  2026-12-22 with each alert read back, follow-up #48–#50 fixed). S23
  completed and verified on 2026-12-22 (`8e4cc9b`, `28144e1`–`d5908ac`;
  evidence in `s23-evidence.md`). S22 (parser property tests) completed and
  verified on 2026-12-22 (Red `d817a34`; evidence in `red-run-s22.md`); S23 and S22 ran after S12 before S20. S20-A release
  asset attestation landed on 2026-12-23 (`b33c6c8`/`c6218ca`, S20-A blind
  reviews all PASS) and GitHub immutable releases (user-approved 2026-12-22)
  were enabled by the coordinator on 2026-12-23 after release-workflow
  asset-before-publish ordering/read-back verification (post-enablement GET
  `{"enabled":true,"enforced_by_owner":false}`, new releases only). S20-B
  (0.9.0 version/changelog/docs and build-parity re-baseline) landed on
  2026-12-23; S20-C packed host matrix/audit/final reviews (21.3) completed on
  2026-12-23 on `a32fd56` (CI run `51439630530` green, subsequent approved
  CodeQL dispositions recorded through `726faed` leaving 0 CodeQL and 10
  Scorecard alerts open). S28 (pre-tag release-candidate hardening and ledger
  closure, user scope approval 2026-12-23, S28 section/tasks section 29)
  passed focused PIR/DXR blind reviews and maintainer S28 spec approval on
  2026-12-24 (contract commits `5d36caa`/`57f383a`/`53d046a`) and completed
  tasks 29.1–29.7 before any 0.9.0 tag request, with 29.6/29.7 reviews all
  PASS on `9b7a709`/`9b16a8b`/`045cf60` and pre-tag CI run `51490234198` green
  on `045cf60`. Maintained status on 2026-12-24: **0.9.0 is released and
  verified** — tag `v0.9.0` on `045cf60`, release workflow run `51494298067`
  `success` (attempt 2 after a capacity-only `gate-macos` cancellation),
  npm `latest` `0.9.0`, GitHub Release `v0.9.0` published with 5 SHA-verified
  assets and `isImmutable: true`, and task 21.5 post-approval online and
  offline `gh attestation verify` PASSed for tarball and SBOM; no S20 or S28
  task remains open and meta-issue #38 is closed.
  PIR and
  DXR blind reviews of the S22/S23/S20 contract additions PASSed on 2026-12-22
  (contract 4d53117, clarifications aad9f9d). On 2026-12-22 a user report
  identified that deselecting the `Failed` status filter hides failed scenario
  rows but leaves the server-rendered `#incident` panel visible; the same root
  cause in `report-client.ts` `apply()` can leave the panel visible under
  search, tag, status and failed-only preset filters. S14 landed on 2026-12-22
  at `be8ae5c`. S24 (see §6.7) is added as a small client-only bug-fix slice
  that runs after S14 and before S20; S25 (collapsible "What happened" incident
  panel, user clarification 2026-12-22) runs after S24 and before S20. The
  actual sequence is S14 → S24 → S25 with no parallel S24/S25: both share
  `src/render/report-client.ts`, generated `src/render/client-bundle.ts`, e2e
  and unit test files, i18n locales/catalogs, docs (`DESIGN.md`, `GLOSSARY.md`,
  `docs/ARCHITECTURE.md`, `docs/I18N.md`, `docs/BACKLOG.md`,
  `docs/DROP-IN-VALIDATION.md`), parity fixtures/tests and S25's generated
  `src/render/styles.ts` from `src/render/report.css`; S20 waits for S24 and
  S25. On 2026-12-22 the user approved raising the client-script budget from
  16,000 B to 17,000 B (`scripts/build-search.mjs` `MAX_BYTES` and deliberate
  test pins; `CLIENT_SCRIPT` was 15,812 B at S14, S24 landed at 15,977 B
  (+165 B), S24+S25 candidate +754 B -> 16,566 B, S25 landed at 16,604 B); the
  S26 review fix later raised the cap stepwise to 17,500 B (measured 16,999 B,
  501 B headroom) under the recorded 2026-12-22 lead budget decision and fresh
  public-safe market comparison. The S24/S25 contract additions PASSed PIR +
  DXR re-review on 2026-12-22 (PIR on `529e357`, DXR on `2beeba1`). After the
  internal 2026-12-22 UI audit and user request, S26 (client UI audit bug-fix
  pass) runs sequentially after S25 and before S20; S20 waits for S26. The
  S26/S27 contract additions PASSed focused PIR + DXR re-review on 2026-12-22
  (contract `5fa3fbd`, fixer `8ca46ff`; PIR and DXR re-review PASS on
  `8ca46ff`). S27 (local-first visual gallery/history dev tooling) is
  independent, not a product feature and not an S20 dependency.

The bundle in this change is intentionally sliced. Each slice below can be one
or more small commits with its own Red tests, implementation, docs and
review/gate. The umbrella spec delta is the common contract; slices are ordered
so shared modules (`summary.ts`, `cli/plan.ts`, `ci.ts`, `render/*`, catalogs,
workflows) do not collide.

## 2. Slice map

| Slice | Area | Depends on | Default byte / exit expectation | Required reviewers | Host / drop-in rows |
| --- | --- | --- | --- | --- | --- |
| S1 | Opt-in extended run model (`--details`) | none | default summary/manifest/report/CI/email/history unchanged; `--details` adds fields | SCR CR DAR STR SEC PCA(advisory) | none (no adapter/parser/report shell behaviour change) |
| S2 | `--fail-on` CI gate | S1 (shared plan/execute/summary tests) | no gate: exit 0 and bytes unchanged; gate: non-manifest writes and stdout unchanged, manifest adds optional `gate`, exit 3 | SCR CR DAR STR SEC PSA (agent snippet exit-code update) | none |
| S3 | GitHub source annotations, `--ci generic`, detail Markdown lines | S1 | ordinary no-details CI bytes unchanged; GitHub control sanitisation fixes hostile text; generic new | SCR CR DAR STR SEC | none |
| S4 | Baseline named lists + report change filter (B-050) | S1 (sequence after S3 to reduce shared CI edits) | no baseline: HTML/JSON/CI bytes unchanged; baseline: new lists/filter; baseline reader unchanged | SCR CR DAR STR SEC UXR ILA CMP PCA (checkpoint) | all five required rows 1–5 (report shell/baseline) or approved written exception |
| S5 | Markdown artifact index (`--index`) | S3, S4, S6 | no `--index`: all existing bytes unchanged; `--index` adds file/manifest kind/confirm | SCR CR DAR STR SEC | none |
| S6 | CI polish + history revision alignment | S1, S3 | CI Markdown/GitHub/Azure/generic label bytes intentionally change; history unchanged without details/revision | SCR CR DAR STR SEC | none |
| S7 | B-078 bounded logo read + CodeQL alert #1 SVG scanner | none | valid logo outputs unchanged; invalid/hostile logo fails cleanly exit 2 | SCR CR DAR STR SEC PCA (ReDoS/perf evidence) | record logo/report smoke on row 1/2 or written exception |
| S8 | B-069 featureless Messages grouping | none | only featureless Messages HTML/summary change; ordinary inputs byte-identical | SCR CR DAR STR SEC UXR CMP | rows 1–5 report smoke (or row 2 + approved exception) |
| S9 | B-067 display-URI hardening (canonicalize-then-redact revision) | none | clean relative URIs whose canonical visible text equals the input stay byte-identical; relative paths are never home/drive/file/dot-redacted but are canonicalized/trimmed; absolute/file/drive/UNC/authority display canonical decoded visible text; logs/attachments/raw sidecar untouched | SCR CR DAR STR SEC PCA UXR CMP (as applicable) | rows 1–5 (URI/name-leak inspection) or approved exception |
| S10 | CodeQL advanced-configuration workflow (JS/TS + Actions) | none | workflow, docs and test/devDependency changes; devDependency-only metadata change (`package.json`/`package-lock.json`; no runtime or bundle change); packed tarball `package.json` metadata and `SECURITY.md` bytes change; default setup disabled via admin API (`not-configured`, verified 2026-12-22), advanced run `50934069483` on `3e815ed` green | SCR CR DAR STR SEC | none |
| S11 | Scorecard workflow (publishes public results; no weekly cron) | S10 (shared workflow test helper; can follow) | workflow + docs + test/helper changes; no `dist`/runtime/product bundle change; packed tarball `SECURITY.md` metadata bytes/hash change (entry count stays 100); no `package.json`/lock change | SCR CR DAR STR SEC | none |
| S12 | Public docs / positioning cleanup | cores can inform wording; independent | docs + package metadata + test-pin changes; no runtime/report/dist bundle change; packed tarball `package.json` metadata and packed `README.md`, `docs/README.md`, `docs/AGENT-INTERFACE.md`, `docs/AGENT-SNIPPET.md`, `docs/COMPATIBILITY.md`, `docs/EMAIL.md`, `docs/PDF.md`, `GLOSSARY.md` and `docs/LIMITATIONS.md` bytes change (`docs/PRODUCT.md` is not packed); entry count stays 100 | DAR MKT PSA; CR if package metadata edit (docs-only exemption otherwise) | none |
| S13 | Playwright file-level grouping option | S8 (sequence after model grouping) | default project grouping byte-identical; opt-in file grouping changes grouping only with flag; baseline needs same grouping mode | SCR CR DAR STR UXR CMP SEC | row 3 Playwright before/after (input adapter/report); full matrix at S20 |
| S14 | Slowest scenarios opt-in panel | S4, S8 (report shell order) | default report bytes unchanged; flag adds server-rendered panel | SCR CR DAR STR SEC UXR ILA CMP PCA (checkpoint) | rows 1–5 report shell or approved exception |
| S15 | Email configurable failure cap (B-026) | none (sequence before S16) | default email bytes unchanged; flag changes list length only | SCR CR DAR STR UXR | rows 1–5 email check (protocol `email` content) or approved exception |
| S16 | Email opt-in error snippets (B-025 subset) | S15 | default email unchanged; flag adds escaped snippets | SCR CR DAR STR SEC UXR ILA | rows 1–5 email check or approved exception |
| S17 | PDF paper format (B-030) | none (sequence before S18) | default A4 PDF bytes/options unchanged; Letter opt-in | SCR CR DAR STR UXR | rows 1–5 print/PDF check or approved exception |
| S18 | PDF header + page numbers (B-021/B-022) | S17 | default PDF unchanged; opt-in templates only | SCR CR DAR STR SEC UXR | rows 1–5 print/PDF check or approved exception |
| S19 | B-076 final attempt label | S8, S14 (report shell sequence) | non-retried reports byte-identical; retried scenario meta label changes | SCR CR DAR STR UXR ILA | rows 1–5 report check or row 3/2 + approved exception |
| S21 | CSP inline-script end-tag parser (CodeQL alert #3) | none (execute before S20 release) | existing CSP hashes/report bytes unchanged; edge script markup hashing fixed | SCR CR DAR STR SEC | none |
| S22 | Parser property/fuzz tests with fast-check (B-073) | none (after S12; parallel-friendly with S13–S19/S21 on disjoint files) | dev-only dependency metadata change (`package.json`/`package-lock.json`, packed tarball metadata; 100 entries stay); no runtime dep, bundle or default-byte change unless a real parser bug fix is documented | SCR CR DAR STR SEC PCA (advisory; required if a parser hot-path bug is fixed) | none unless a parser fix changes adapter behavior (then affected input-adapter rows or approved exception) |
| S23 | CodeQL security pass + test hygiene (B-095, B-096, B-085/086/087/090, B-097 test code) | none functionally (after S12, before S20; parallel-friendly with S13–S19/S21 on disjoint files) | default bytes unchanged except B-085 explicit flattened history read/write-peek I/O error details; no runtime dependency; scripts/tests dev-only; bundle headroom tight (cli/index/compat 130/65/348 B) | SCR CR DAR STR SEC PCA (source read path/bundle) | input-adapter rows 1–5 for loader/compat behavior or written approved exception |
| S24 | Incident panel follows active filters (user-reported 2026-12-22) | S14 (sequence after S14 `be8ae5c`; before S20; S20 waits for S24) | server markup and static/no-JS output unchanged (`renderIncident(..., staticMode=true)` byte-identical); shared client bundle update changes default non-static report/client-script bytes and embedded golden copies intentionally (pins updated); no new script file; client bundle under the 17,000 B cap (user-approved 2026-12-22; 15,812 B at S14, S24 landed at 15,977 B); 2026-12-22 user-approved ceilings 487,500 B (cli) / 416,800 B (index), compat unchanged 18,715/306 B, give headroom for S24+S14; measure and record sizes | SCR CR DAR STR UXR SEC | report-shell rows 1–5 check or written approved exception |
| S25 | Collapsible "What happened" incident panel (user clarification 2026-12-22) | S24 (sequential after S24; shared client/report/i18n/docs/parity files and byte pins; no parallel S24/S25; before S20; S20 waits for S25) | default expanded screen view unchanged; server markup/toggle + client bundle change default non-static report/client-script bytes and golden pins intentionally after S24; `renderIncident(..., staticMode=true)` static markup bytes unchanged; static/no-JS expanded unchanged; print/PDF expanded; no new script file; client bundle under the 17,000 B cap (user-approved 2026-12-22; S24+S25 candidate 16,566 B); same 2026-12-22 ceilings 487,500/416,800 B (compat 18,715/306 B) shared with S14/S24 | SCR CR DAR STR UXR ILA SEC CMP (report-shell visual change) | report-shell rows 1–5 check or written approved exception |
| S26 | UI audit bug-fix pass (client-side report shell; user 2026-12-22 audit) | S25 (sequential after S25; before S20; S20 waits for S26) | server markup/static incident markup (`renderIncident(..., staticMode=true)`) and `BASELINE_SCRIPT` unchanged; shared `CLIENT_SCRIPT` changes third default non-static report/client-script/golden bytes intentionally (after S24/S25); no new catalog key (S26 review fix pluralizes existing `client.searchNote` en/de copy/description and regenerates catalogs) or new script file; S26 implementation added no server/CSS change, then post-S26 CI fix for issue #38 (historical/pre-hardening) added one `overflow-wrap:anywhere` rule to shared `.triageCounts` (+23 B `REPORT_CSS` = 45,979 B) and post-S26 CSS hardening added +95 B to shared `REPORT_CSS` (46,074 B, SHA-256 `45e90718…`: `.triage h2`/`.triageLead` wrap, `.triageStatus` shrink/wrap, shrinkable `.triageScenarios a` column), re-pinning static and non-static report bytes; S26-time final values (historical bundle ceilings; superseded by S20-B re-baseline) `CLIENT_SCRIPT` 16,999/17,500 B (501 B headroom; cap raised stepwise from 17,000 B under the recorded 2026-12-22 lead budget decision and fresh public-safe market comparison), cli 492,729/493,000 B (271 B), index 418,916/419,000 B (84 B), compat 18,696/300 B under 18,715/306 B ceilings, no ceiling changed; S26 review-fix/pre-CI-fix values cli 492,611/418,798 B and post-CI-fix pre-hardening 492,634/418,821 B (45,979 B CSS) are historical; pre-S26 post-S19 baseline client 16,604/17,000 B (396 B headroom), cli 492,132/493,000 B (868 B), index 418,319/419,000 B (681 B), compat 18,696/300 B under 18,715/306 B ceilings (19/6 B; post-S18 491,892/418,079 B historical); stop/report if the 17,500 B client cap is exceeded (2026-12-22 decision allows stepwise `dist/cli.js` raise after reuse/compaction, index only on measured overrun, documented, parity updated explicitly, never silent) | SCR CR DAR STR UXR ILA SEC (PCA if bundle/CSS material) | report-shell rows 1-5 check or written approved exception |
| S27 | Lightweight local visual gallery / visual history (dev tooling; 2026-12-22 audit proposal) | none (independent local dev tooling; parallel-friendly with S26 on disjoint files; not an S20 dependency) | no new dependency, product/dist/bundle change, default-test browser launch or CI gate; workspace `package.json` adds `visual:gallery` script only (packed metadata changes, 100 entries stay); non-clobbering unique run dirs under `.tmp/visual-history/<YYYY-MM-DD>-<sha7>[-suffix]/`, latest.json/previous distinct same-engine/OS selection, same-sha before/after and `--compare` iterations; outputs/history live in gitignored `.tmp/visual-history/`, never tracked; `scripts/visual-gallery.d.mts` declares helpers for strict TS/NodeNext test imports | SCR CR DAR STR SEC PSA (PCA advisory for dev-tool runtime cost) | none (dev tooling, no product host rows) |
| S28 | Pre-tag release-candidate hardening and ledger closure (user-approved scope 2026-12-23) | S20-C task 21.3 (completed on `a32fd56`, CI `51439630530` green; sequential single-owner slice after 21.3 and before tag; independent of open S20 21.5 which stays post-approval) | HTML changes only for unsafe/credentialed/non-http `ci.url` (dropped like `--details` summary `safeCiUrl`) and non-canonical definition URIs; default report hash `79bfda0b…` and golden HTML expected unchanged (verify by tests, re-pin only affected fixtures); `CLIENT_SCRIPT`/`REPORT_CSS`/base/static markup unchanged; `markdown-it` external `^15.2.0` -> `^15.2.1` (`package.json`/`package-lock.json`; lockfile integrity updated; `npm audit` 0; no new package names; `playwright` dev `^1.65.0`, `@playwright/test` dev `^1.64.1` and `playwright-core` peer `^1.65.0` unchanged, lockfile Playwright versions stay `1.65.x`); `markdown-it` bump alone has 0 B bundle delta (measured by before/after build in 29.2 evidence); `safeCiUrl` and `definitionSourceOf` exported from internal `src/report/index-run.ts` (NOT exported from `src/index.ts`; public `dist/index.d.ts` and compat `.d.ts`/`.d.cts` hashes byte-identical; only `dist/report/index-run.d.ts` changes among 74 declarations — re-pin its `declarationHashes` entry, `declarationManifest.sha256`, `EXPECTED_MANIFEST_SHA256` and `/^9ed211e5/` manifest prefix to new measured values; `/^24047463/` display-path pin, 74 declarations, 81 dist entries, 100 tarball entries unchanged); items 1–2 `src/` edits may shift `dist/cli.js`/`dist/index.js` slightly — final measured sizes must be `<= 502,583` B and `<= 427,294` B (hard non-regression byte bounds, never exceeded); `parity.json` `preChangeBytes` set to measured final S28 sizes and `ceilingBytes` to `floor(preChangeBytes * 1.02)` per S20-B +2% rule (`expectedPreChangeBytes` updated to match); compat bundles, `CLIENT_SCRIPT`, `REPORT_CSS`, `THIRD-PARTY-NOTICES.md` byte-identical; `report.sha256` re-pinned only if actually changed by measured build (revert if unchanged); legacy malformed shapes exit 1 with exact `"Invalid legacy JSON in <source>: "` prefix (colon + space, no `TypeError:` in stderr) and write no files; packed `SECURITY.md` text changes (100 tarball entries stay; record refreshed packed tarball bytes/SHA before tag) | SCR CR DAR STR SEC PCA | input-adapter and report-shell rows 1–5 smoke (or written approved exception) |
| S20 | 0.9.0 release preparation + release asset attestation/provenance | all above including S21, S22, S23, S24, S25 and S26 plus S28 before tag; S27 is independent dev tooling and not a dependency (mention availability if landed); B-097 fixture dismissals (approved 2026-12-22; executed in S23 on 2026-12-22 after post-push test-code fixes/verification) and immutable-release enablement (approved 2026-12-22; executed by the coordinator on 2026-12-23 after release-workflow asset-before-publish ordering/read-back verification, GET `{"enabled":true,"enforced_by_owner":false}`, new releases only) are recorded action gates, not open approvals; tag/release/stage/publish require per-version user approval | version bump changes version strings intentionally; workflow/tests/docs add release `attest` job (publish waits on attest), token-scope/ordering update and Sigstore bundle attachment docs; no runtime/product bundle change beyond S24/S25/S26's already-landed client/markup changes; full gate/host matrix | final review, DAR, MKT, PSA (snippet/release notes), PCA evidence | full five-row matrix on packed tarball; DROP-IN record |

Execution order: **S1 → S2 → S3 → S4 → S6 → S5**, then **S7 → S8 → S9**,
**S10 → S11**, **S21** (small, can run beside S10/S11 after S1 if needed),
**S12** when wording is stable, **S22** and **S23** after S12 and before S20,
**S13 → S14 → S19**, **S15 → S16**, **S17 → S18**, **S14 → S24 → S25 → S26**
(S14 landed at `be8ae5c`; S24 then S25, no parallel S24/S25; S26 runs
sequentially after S25 before S20), and **S20** last
(after S21, S22, S23, S24, S25 and S26 are green and reviewed). **S27** is
independent local dev tooling: it has no dependency on S26 or other slices, may
run in parallel on disjoint files, and is **not** an S20 dependency (record its
availability in S20 docs if it lands first). **S28** (user scope approval
2026-12-23) runs sequentially after S20-C task 21.3 (`a32fd56`) on one owner
and must be green, reviewed and committed before explicit 0.9.0 tag/stage/
publish approval; open S20 21.5 stays strictly post-approval. File ownership
for S28: `src/report/index-run.ts` (export shared `safeCiUrl` and
`definitionSourceOf` from this internal module only, never from
`src/index.ts`), `src/summary.ts` (import shared `safeCiUrl` and
`definitionSourceOf` instead of its module-private copy and inline
definition formatting), `src/report/model.ts` (use `safeCiUrl` on frozen raw
`ci.url` and `definitionSourceOf` on raw definition `uri`/`line`),
`src/render/ci.ts`, `src/render/steps.ts`, `src/render/scenarios.ts` (consume
`definition.source` directly without re-running `displayUri`),
`src/input/legacy.ts`, `package.json`/`package-lock.json` (only
`markdown-it` range and lock resolution), `.github/dependabot.yml` (npm-only
Playwright `ignore` entries), test files `test/build-parity.test.ts`
(`EXPECTED_MANIFEST_SHA256`, `expectedPreChangeBytes`, `markdown-it` pin),
`test/display-uri-hardening-s9.test.ts` (`/^9ed211e5/` manifest prefix pin
only), `test/fixtures/build/parity.json`, `test/report-surfaces.test.ts`
(`markdown-it` range pin), `test/workflow-config.test.ts` (Dependabot
`ignore` test), `test/summary-details.test.ts` (explicitly line ~1642: change
the existing `expect(model.environment?.ci?.url).toBe('javascript:alert(1)')`
expectation intentionally to expect the unsafe URL omitted/rejected —
`ci.url` `undefined` (the model `ci` object stays because its internal
`remote` field survives, while summary `ci` is omitted) — while asserting the first CI block still
freezes/wins and `Second CI`/`second.example.com` never leak; this is an
explicitly listed contract update, NOT a forbidden past-test edit), plus
focused new/updated S28 unit tests (`legacy`, `render-markdown`/model/CI
tests). Past-test expectation edits are forbidden EXCEPT ONLY: the listed
dependency/Dependabot/declaration-parity/bundle-baseline pins,
`test/summary-details.test.ts` unsafe `ci.url` expectation update, and any
tracked fixture proved affected by the new contract and recorded with its
reason. Docs/evidence ownership: `SECURITY.md`, `docs/BACKLOG.md`,
`docs/CHANGELOG.md`, `docs/AGENT-INTERFACE.md` (`definitions[].source` rule
and CI bullet), `docs/DROP-IN-VALIDATION.md` (S28 host-row entry), and
`openspec/changes/ci-gate-agent-model/{tasks.md,red-run-s28.md,s28-evidence.md}`.
S28 does not touch
`src/render/report-client.ts` or `src/render/client-bundle.ts`. S7, S8, S9, S10,
S11, S21, S22, S23, S15 and S17 can run in parallel once the core
summary/CLI contracts are approved, provided each worker owns disjoint files;
the order above is the default serial fallback. File ownership for the
parallel additions: S22 owns
`package.json`/`package-lock.json` and its new parser property test file (if
property tests find a Playwright parser bug in `src/input/playwright.ts`,
shared with S13, coordinate/sequence the fix with S13 instead of editing
concurrently); S23
owns `src/input/load.ts`, `src/compat/options.ts`, `scripts/*` and the listed
test files; S21 owns `src/render/chunks.ts`; S23's #6 fix in
`test/baseline-s4-helpers.ts` is independent of S21's `src` change. S24 owns
`src/render/report-client.ts`, generated `src/render/client-bundle.ts`,
`test/e2e/incident.spec.ts` (including rewriting its two old filter tests),
the stale English catalog descriptions for `client.empty`/`report.noMatches`
(messages unchanged), its e2e/unit tests and the intentional
client-script/default-report byte pin updates. S25 owns `src/render/incident.ts`,
`src/render/report-client.ts` and generated `src/render/client-bundle.ts`
(sequentially after S24), `src/render/report.css` and generated
`src/render/styles.ts`, `src/i18n/locales/en.json`/`de.json` and generated
`src/i18n/catalogs.ts`, incident docs (`DESIGN.md`, `GLOSSARY.md`,
`docs/ARCHITECTURE.md`, `docs/I18N.md`, `docs/BACKLOG.md`), its e2e/unit test
files (`test/e2e/incident.spec.ts` extended after S24, `test/render-print.test.ts`
client key count pin 19→21) and the second intentional pin update. S26 owns
`src/render/report-client.ts`, `src/render/search.ts` (if helper changes are
needed), generated `src/render/client-bundle.ts`, its e2e/unit test files
(`test/e2e/search.spec.ts`, `search-state.spec.ts`, `incident.spec.ts`,
`incident-filters.spec.ts`, `slowest.spec.ts` and focused new unit tests),
intentional third client-script/default-report/golden pin updates, docs
(`DESIGN.md`, `GLOSSARY.md`, `docs/ARCHITECTURE.md`, `docs/I18N.md` if
applicable, `docs/BACKLOG.md`, `docs/DROP-IN-VALIDATION.md` S26 evidence);
S27 owns `scripts/visual-gallery.mjs`, `scripts/visual-gallery.d.mts` (strict
TypeScript/NodeNext declarations for test imports of the exported helpers), the
`visual:gallery` entry in `package.json`, `test/visual-gallery.test.ts` (or
focused unit test file), `docs/agents/visual-history.md`, links in
`CONTRIBUTING.md`/`docs/README.md` and any tooling/package metadata test pins.
S26 and S27 may run in parallel
because their tracked files are disjoint except potential `package.json`
(S26 should not need package changes); sequence them if a shared pin collides.
Sequential
ownership also covers shared `docs/DROP-IN-VALIDATION.md` and parity
fixtures/tests (`test/fixtures/build/parity.json`, `test/build-parity.test.ts`,
golden HTML and characterization/chunk/display-URI/S14 pin suites); no S24/S25
or S25/S26 work runs in parallel on shared client bundle/pins. Slice IDs are
labels; S21, S22, S23, S24, S25 and S26 are intentionally executed before S20
release prep because alert #3 must be fixed, parser properties added, the
CodeQL/test hygiene pass completed, the incident-panel filter/collapse fixes
and UI audit bug fixes completed, and client-script budget pin updates landed
before release. S27 is local dev tooling and stays outside the release gate.
S28 (pre-tag hardening and ledger closure) runs after S20-C and must land
before any 0.9.0 tag request, while S20 21.5 remains strictly post-approval.

Execution-order note (lead decision 2026-12-20): S5 landed after S3/S4 and
before its documented S6 prerequisite. S6 then ran after S5 and closed without
re-pinning the S5 index/CI body tests (it re-verified them against the aligned
labels); S7 is next per plan. The planned slice order and past-slice records
otherwise stay unchanged.

## 3. Data flow

```text
inputs (legacy JSON / Messages / JUnit XML / Playwright JSON)
  -> adapters (existing parsers; S13 adds opt-in Playwright grouping)
  -> loadResolvedInputs groups + skippedAttachments
  -> buildLoadedRun:
       sanitizeEnvelopes -> indexRun -> compareBaseline -> summarizeIndex
       with options: details? (S1), baseline? (S4), ...
  -> one in-memory summary / RunIndex / comparison
       |-> ReportModel -> HTML chunks -> report file (S4 panel/filter,
       |                  S8 featureless fallback, S14 slowest panel,
       |                  S19 final-attempt label; CSP hashes S21)
       |-> JSON summary (schema 2; S1 additive detail fields; S4 baseline lists)
       |-> manifest (schema 1; S1 failure locations; S2 gate; S5 index kind)
       |-> CI formatters (github/azure/generic/markdown; S3 locations/details,
       |                   S6 labels; S4 baseline lists)
       |-> email (S15 cap; S16 snippets; unchanged without flags)
       |-> PDF (S17 format; S18 header/page numbers; unchanged without flags)
       |-> history (S6 optional revision; unchanged default)
       |-> index (S5: Markdown CI body + artifact links)
       |-> gate evaluation (S2: summary + failOn -> exit 3 after writes)
       |-> capabilities (schema 1 additive outputs/exit code)
  -> write order: report -> PDF -> email -> history -> ci-out -> index ->
                  manifest -> stdout -> exit code
```

The CLI remains the planner/executor seam: parsing and validation happen before
input reads/writes; every option collision check includes the new outputs
(`--index`, new optional files) and the existing OS-resolved path rules. The
single loaded run/summary is shared by all outputs; no second input read or
source-file scan is added.

## 4. Core CI-Gate + Agent-Modell (S1–S6)

Existing-contract exceptions are explicit MODIFIED requirements in the spec
deltas: `cli-api` (`Use stable exit codes`, `Add a CI CLI mode`, `Warn on stderr
about skipped attachments`, `Write a run manifest`, `Order and path the manifest
artifacts`, `Document the history schema`, `Keep root configuration out of
machine outputs and capabilities`, `Expose renderPdf`, `Support title, metadata
and output options`, `Read an explicit baseline summary`, `Emit GitHub Actions
annotations`), `email-summary` (`List the failed scenarios`), `report-rendering`
(`Keep the offline and count contracts`,
`Count flaky scenarios per history run`, `Resolve encoded and dot path forms
before the home rule`, `Use the display URI for the model feature name`, `Show
an unambiguous source line`), `input-formats` (`Keep skipped attachments out of
the summary`, `Keep retry evidence out of machine outputs`, `Map Playwright
hierarchy and projects`), `pdf-export` (`Generate an opt-in PDF`, `State the PDF
content limits`, `Keep the PDF A4 and header-free`, `Keep the PDF API small`),
and `release` (`Pin and lint the workflow dependencies`, `Keep the npm token out
of the build job`). Defaults stay as those modified requirements state; opt-in
additions are the only exceptions.

### 4.1 S1 — Opt-in extended run model (`--details`)

**Contract.** `--details` is a boolean modifier that enriches the in-memory
summary with additive optional fields under `schemaVersion: 2`. It is valid when
at least one machine/CI surface is requested (`--json`, `--ci`, `--manifest`,
`--index`); with none of those it exits 2 before input content or outputs are
read/written. Without `--details`, the existing summary keys, order and bytes
are unchanged.

API:

- add exported `SummaryOptions extends BaselineRenderOptions` with
  `details?: boolean` default `false`; `summarizeReport` takes `SummaryOptions`.
- `ReportFileOptions extends BaselineRenderOptions` adds `slowest?: number`
  (S14); `renderReport` takes `ReportFileOptions`. `CucumberHtmlStream` keeps
  `RenderReportOptions` and gets neither `details` nor `slowest`.
- `GenerateReportOptions extends BaselineRenderOptions` accepts `historyLimit?`,
  `details?: boolean` and `slowest?: number`, so `generateReport(inputs, {
  details: true })`, `generateReport(inputs, { details: true, history })` and
  `generateReport(inputs, { slowest: n })` work while returned HTML stays the
  rich report and the returned summary is enriched only with `details: true`.
  `renderReport` does not gain `details`; its HTML is unchanged by `--details`.
- `playwrightGrouping?: 'project' | 'file'` (S13) lives on
  `BaselineRenderOptions` so file APIs get it and the stream does not.
- `ReportSummary` gains optional fields; existing consumers remain valid.
- `--details` with `--history` needs a machine/CI surface (`--json`, `--ci`,
  `--manifest` or `--index`); `--out --history --details` alone exits 2 and is
  documented in help/AGENT-INTERFACE during S6.

Fixed key order under `--details` (optional keys are omitted when absent; `warnings`,
`flaky` are present):

Top-level: existing keys, with these inserted after `attachments` and before
`baseline`/`scenarios`:

```json
{
  "schemaVersion": 2,
  "status": "failed",
  "durationMs": 12.4,
  "counts": { "...": "unchanged" },
  "attachments": { "total": 1, "bytes": 68 },
  "warnings": { "skippedAttachments": 1 },
  "environment": {
    "producer": "cucumber-js 11.2.0",
    "runtime": "node.js 22.0.0",
    "os": "linux 6.8",
    "cpu": "x64",
    "protocol": "27.0.2",
    "ci": {
      "name": "GitHub Actions",
      "url": "https://github.com/acme/tolkira/actions/runs/42",
      "revision": "abcdef1234567890abcdef1234567890abcdef12",
      "branch": "main",
      "tag": "v1.2.3"
    }
  },
  "startedAt": "2026-11-20T09:30:00.000Z",
  "finishedAt": "2026-11-20T09:30:12.400Z",
  "flaky": 1,
  "scenarios": [
    {
      "name": "pays by card",
      "uri": "features/checkout.feature",
      "feature": "Checkout",
      "status": "failed",
      "executed": true,
      "change": "new-failure",
      "durationMs": 4,
      "attempt": 0,
      "example": "#1.2",
      "line": 6,
      "column": 3,
      "rule": "Card rules",
      "backgrounds": ["Checkout background"],
      "retries": 1,
      "flaky": true,
      "tags": ["@smoke"],
      "attachments": 0,
      "steps": []
    }
  ]
}
```

- `warnings`: always `{ skippedAttachments: number }` under `--details` (0
  allowed), copied from the run's final-attempt skip count. It never contains
  skip names, reasons, configured roots or paths.
- `environment`: from the report model's producer/runtime/OS/CPU/protocol and
  first raw non-empty `meta.ci`. `ci` exposes `name`, `url` only when it is an
  absolute `http:`/`https:` URL without credentials (normalized `href`), and
  rejects URL values with controls; `revision`, `branch`, `tag`; it omits
  `remote`, `buildNumber` and unsafe URLs. Strings are trimmed and stripped of
  ANSI/control/bidi characters and CR/LF/tab/line separators as in the report
  model; path-like metadata (absolute or prefixed paths, drive/UNC roots,
  relative or embedded home/user segments and percent-encoded separators) is
  de-homed through the display-URI rule or omitted. The first raw non-empty CI
  block (any non-empty raw field counts, including `buildNumber` or a value
  that sanitizes away) is frozen before safety filtering; its projected safe
  subset may be empty/absent and later blocks do not replace it. Missing fields
  are omitted; empty environment is omitted.
- `startedAt`/`finishedAt`: ISO strings from valid non-zero input timestamps
  (the existing zero-is-unknown rule); omitted when absent or zero. No
  generation-time clock is read.
- `flaky`: run-level flagged count matching history's documented proxy
  (executed, non-skipped scenarios tagged `@flaky`, or passed with `attempt >
  0`); always present under `--details` (0 allowed); not a computed flake rate.
- Scenario optional fields, after existing `example` and before `tags`:
  - `line`, `column`: positive integers from the producer's scenario/pickle
    location; column only when a positive line exists. Never invented (missing,
    zero, fractional or non-numeric is omitted). `uri` remains the existing
    display URI (de-homed/shortened); no raw absolute path is added.
  - `rule`: non-empty rule name when the scenario is under a Rule, single-line
    sanitized (ANSI/OSC/bidi/controls and line breaks removed/collapsed),
    surrogate-safe capped at 200 code points; empty after sanitisation is
    omitted.
  - `backgrounds`: non-empty array of display labels of real feature/rule
    backgrounds in feature-then-rule order (background name, or description
    when unnamed; same sanitized 200-code-point cap); legacy synthetic
    backgrounds and empty structures are not shown; omitted when none; at most
    20 labels per scenario.
  - `retries`: positive count of earlier starts for the selected pickle that
    reported at least one result (same count as the report model's
    `earlierAttemptTotal`); omitted when 0. No earlier status/message/attachment
    is exposed.
  - `flaky`: `true` when the scenario matches the run-level proxy; omitted
    otherwise (no `false` key).
  - All rule/background labels are single-line sanitized (ANSI/OSC/bidi/controls
    and line breaks removed or collapsed), surrogate-safe capped at 200 code
    points, and empty labels are omitted. Background labels use the name, or
    the description when unnamed; synthetic legacy backgrounds and empty
    structures are omitted. `backgrounds` carries at most 20 labels per
    scenario in feature-then-rule order.
- Manifest alignment: with `--details`, each manifest `failures` row may add
  optional positive `line` and `column` (after `uri`) from the same source; the
  manifest schema stays 1 and otherwise unchanged. Without `--details` the
  manifest is byte-identical to 0.8.0. The `report-rendering` MODIFIED `Show an
  unambiguous source line` requirement retains report label rules and allows
  these opt-in summary/CI/manifest location fields while email adds no
  source-location fields (by default it adds no filesystem paths; opted-in
  `--email-errors` snippets may contain producer text with paths).

**S1 gate note (`--index` deferral).** The approved `--details` contract
  names `--index` among eligible surfaces, and the S1 validator keeps that
  exact error string (pinned by the Red tests), but `--index` is not a CLI
  argument until S5. S1 help and docs do not advertise a working `--index`;
  S5 MUST add `--index` to `src/cli/args.ts` and the planner/validation/
  collision/baseline rules and add a positive `--details --index` CLI test.

**Compatibility and determinism.** All new fields are additive optional schema-2
fields; existing readers ignore unknown fields, and `readBaseline` continues to
accept schema 2 and ignores extra scenario/baseline fields. No `schemaVersion: 3`.
Key order is fixed as above; the summary never contains cwd, local absolute
paths, timestamps from the clock or unbounded arrays; repeat runs are byte
identical. Environment/CI strings are untrusted data, JSON-escaped and sanitized
for control/bidi characters; no HTML is generated. The fields are computed only
when `--details` is true so default paths pay no extra work.

### 4.2 S2 — Opt-in CI failure gate (`--fail-on`)

**Grammar.** `--fail-on <statuses>` takes one comma-separated, non-empty,
duplicate-free list of lowercase status names drawn from `failed`, `undefined`,
`ambiguous`, `pending`, `skipped`, `unknown` (`passed` is invalid). Empty
values, whitespace, uppercase, unknown names, `passed`, empty/duplicate tokens
exit 2 before reading inputs or writing output. The canonical order for
manifest/stderr is `failed, undefined, ambiguous, pending, skipped, unknown`.
No flag means disabled.

**Match rule.** Let `failOn` be the set. The gate triggers when:

1. any executed scenario has a status in `failOn`; **or**
2. the overall summary `status` is in `failOn`. The overall status is `failed`
   for a failed test-run hook even with zero executed scenarios, and `unknown`
   only when no scenario executed and no run hook failed.

Unexecuted rows never match by their individual `unknown` status. Equivalently,
match any executed scenario status in the set plus the overall run status in the
set. Decision-table examples: `[passed, skipped]` with `--fail-on failed` -> not
triggered; with `skipped` -> triggered (scenario and overall skipped); `[failed,
skipped]` with `failed` or `skipped` -> triggered (any executed scenario);
empty/zero-executed run with no failed hook and `unknown` -> triggered; the same
empty run with `failed` -> not triggered; hook-only failed run with `failed` ->
triggered and with `unknown` -> **not** triggered (overall is `failed`);
pending-only with `undefined` -> not triggered. When several listed statuses
match, all matched statuses are reported in canonical order. Precedence across
`--fail-on` statuses is only a list/canonical-order concern; every listed status
is evaluated independently before the overall exit precedence (usage 2 >
runtime/write 1 > gate 3 > 0).

**Exit semantics and precedence.**

- Usage error -> 2, before any read/write.
- Any input/read/render/PDF-engine/write failure -> 1, even if the summary
  would meet the gate. A failed output means the gate result is not reported as
  3.
- All requested outputs, manifest, index and stdout succeed and the gate is
  triggered -> 3.
- Otherwise -> 0. The existing default for failing tests without `--fail-on`
  remains 0.
- Output bytes (HTML, JSON, CI, email, PDF, history, manifest fields apart from
  optional `gate`, index) are identical to a run without `--fail-on`; the gate
  never suppresses or rewrites outputs. Machine stdout stays pure (JSON or CI
  only).
- When triggered and all outputs succeed, one stderr line is written:
  `tolkira: fail-on gate triggered (<matched statuses in canonical order>)\n`.
  No extra stderr line when not triggered. The line is not localized (CLI text
  is English).
- Manifest: when `--fail-on` is present, add optional top-level `gate` after
  `warnings` and before `artifacts`: `{ "failOn": [...], "triggered": boolean
  }` (canonical order, deduplicated). Default manifest without the flag stays
  byte-identical and schema 1.

**API.** CLI-only in 0.9.0; no new public export or exit-code helper. Programmatic
callers can evaluate `summary.status`/`scenarios[].status` themselves; a helper
can be added later if a consumer exists.

### 4.3 S3 — Source-aware CI annotations and generic fallback

**Opt-in and provider matrix.**

- Source properties are emitted only when `--details` is set and the scenario
  has a non-empty display `uri` and a positive integer `line`. `column` is added
  only when positive.
- `--ci github`: errors remain `::error` and notices remain `::notice`; with a
  location, emit `::error file=<file>,line=<line>[,col=<column>],title=<title>::<message>`
  (and the notice equivalent with `title=<Status>`). `file` is the report-relative,
  de-homed display URI (best-effort GitHub workspace mapping; docs/CI.md must
  state it may not resolve for shortened/outside paths). Without `--details`, or
  without a valid location, retain the existing location-less bytes (no empty
  `file=`/`line=`).
- `--ci generic` (new stdout format): deterministic plain-text lines:
  - `tolkira: error: <location><identity>: <message>` for failed/undefined/
    ambiguous scenarios;
  - `tolkira: warning: <location><identity> was <status>` for skipped/pending/
    unknown;
  - `<location>` is `<uri>:<line>[:<column>]: ` when a valid location exists,
    otherwise empty; `<identity>` is `feature: name` or `name`;
  - run-level failed error when no scenario error;
  - caps at 50 errors and 20 warnings, with
    `tolkira: warning: <N> more annotations omitted`;
  - final `tolkira: summary: <final notice body>` line (same counts wording as
    GitHub's final notice, including empty/run-failed cases; after S6 this uses
    `scenarios with results` across GitHub/Azure/generic);
  - generic owns stdout like GitHub/Azure, rejects `--json` without
    `--ci-out`, rejects `--ci-out`; `--ci-out` remains Markdown-only.
- `--ci azure`: bytes remain location-less in this bundle (no `sourcepath`);
  S6 label alignment applies. `--ci markdown`: S3 adds detail lines (below),
  S6 aligns labels; baseline lists are S4.
- No provider API calls, network requests or source-file reads; annotations are
  derived only from the in-memory summary.

**Sanitisation and escaping.**

- GitHub dynamic text (titles, messages, status/identity, file) is sanitised
  against ANSI/OSC/bidi and C0/C1 controls other than CR and LF before
  truncation, then truncated at existing code-point limits (200 identity/file,
  4,000 message) without splitting a surrogate. CR and LF are preserved through
  sanitisation and then escaped: properties escape `%`→`%25`, CR→`%0D`, LF→`%0A`,
  `:`→`%3A`, `,`→`%2C`; message text escapes `%`→`%25`, CR→`%0D`, LF→`%0A`, and
  treats U+2028/U+2029/U+0085 as line breaks → `%0A`. Tabs/other C0/C1 controls
  are stripped. A `::` or newline in untrusted text cannot start a second
  workflow command. This sanitisation applies to all GitHub annotations, so
  ordinary text bytes are unchanged while control-laden hostile text is fixed
  (security change; independent from the S6 label copy change). The main
  `Emit GitHub Actions annotations` requirement is MODIFIED to replace its old
  message-escape-only contract with this all-mode sanitisation and
  line-separator escaping; ordinary default bytes stay 0.8.0.
- Generic text strips ANSI/OSC/controls/bidi, replaces CR/LF/U+2028/U+2029/
  U+0085 and tabs with single spaces (collapse whitespace), truncates identity
  at 200 and message at 4,000 code points with literal `[truncated]`; fixed
  `tolkira: ` prefix means a line can never begin with `::`. Messages remain
  unredacted (B-068 is out of scope); secret handling is documented.
- Markdown under `--details`: after the baseline block/lines and before the
  empty-run/zero-executed returns, add deterministic lines:
  - `Warnings: <n> skipped attachment` / `Warnings: <n> skipped attachments`
    when `warnings.skippedAttachments > 0`;
  - `Retries: <r> retried scenario · <f> flagged flaky` (singular
    `retried scenario` at 1; `retried scenarios` otherwise; `flagged flaky`
    invariant) when `r > 0 || f > 0`, where `r` counts scenarios with
    `retries > 0` and `f` is `flaky`.
  No dynamic names; plain English; absent without `--details`.

### 4.4 S4 — Baseline named lists and report change filter (B-050)

**Summary block.** With `--baseline`, the `baseline` object gains `newFailures`
and `fixed` arrays in fixed key order: `status`, `counts`, `newFailures`,
`fixed`, `notInThisRun`. Each array has at most 50 entries (complete counts stay
in `counts`), sorted by feature, name, example coordinate (numeric; rows without
`example` last), then URI using the shared UTF-16 comparator. Each entry has
`feature`, `name`, `uri` (display), `status` (current-row status: new failures
are failing statuses; fixed are `passed`), `executed: true`, and optional
`example`. Unmatched current failing rows are new failures; fixed requires a
matched baseline failure and current passed. No scenario id, baseline path or
extra claim is added. Schema stays 2; baseline reader ignores the arrays and
old summaries without them remain valid.

**HTML panel.** In addition to the existing counts and `notInThisRun` list, the
server-rendered panel shows non-empty "New failures" and "Fixed" lists, at most
10 entries each, using the existing entry rendering (feature · name, optional
example, current status), escaped with `panelText` and no links. Beyond 10, use
the existing no-JS "more in JSON summary" message/remaining count (`--json`).
Order and content come from the summary arrays; complete counts stay in the
counts list. Panel works with scripting off, print/PDF and static mode, stays
visible with filters active and at 320 px/200% zoom. English/German headings are
new catalog keys; no-baseline report bytes and conditional CSS stay unchanged.

**Markdown CI.** After the existing `Baseline:` line (and a blank line) append
`### New failures` / `### Fixed` sections only when the corresponding array is
non-empty. Cap each at 20 entries; entries are inert `codeSpan` feature/name
(and optional example) with status, capped at 200 code points per identity
before escaping; if `counts` exceed shown entries, state the omitted count and
point to `--json`. Counts line stays exact; GitHub/Azure bytes are unchanged by
baseline; no-baseline Markdown bytes remain unchanged.

**Report change filter.** When a baseline was supplied, render a localized
toolbar filter control (segmented buttons or labelled select) with options All /
New failures / Fixed / Changed, default All. `Changed` matches any scenario with
a `change` value (`new-failure`, `fixed`, `still-failing`, `added`); static
reports omit the control. Filtering combines with search, status and tag
filters with AND semantics: scenarios must satisfy the existing filters and the
change filter; features/outlines/rules with no visible rows hide; the live
count updates; empty-state copy remains existing. URL state uses
`?change=new-failure|fixed|changed`; invalid/unknown values are removed; other
URL parameters keep working; no-JS static mode ignores it. Keyboard/focus and
320 px/200% views are covered.

To keep no-baseline report bytes identical, the filter markup is rendered only
with a baseline, and its CSS and client behaviour are conditional assets
(`BASELINE_CSS` plus a separate baseline script asset, not a change to the
shared default client bundle). The conditional script integrates with the
existing filter state (adds a visibility class/AND check, hides empty groups,
updates the existing live region, URL state) without changing the default
script bytes. The conditional script/CSS assets have pinned size ceilings
(measured in tests; PCA checkpoint reviews the delta and script budget; no
shared client bundle growth). If a slice cannot keep the default bundle
byte-identical, it stops and asks the user before altering default report bytes.

No automatic baseline writer, scenario history store or background cache is
added; email baseline depth is deferred.

### 4.5 S5 — Markdown artifact index (`--index <file>`)

`--index <file>` is a file output, validated like report/PDF/email/manifest:
non-empty path, no collision (OS-resolved) with an input, input directory,
logo, `--out`, `--pdf`, `--email`, `--history`, `--ci-out`, `--baseline` or
`--manifest`; rejected before any write/read where existing planner checks
apply. It is valid as the only output and as a `--baseline`/`--details`
surface. The `cli-api` MODIFIED requirements `Support title, metadata and
output options` and `Read an explicit baseline summary` add `--index` to the
sole-output list, baseline surfaces and collision list; scenarios pin both.

Write order becomes: report -> PDF -> email -> history -> `--ci-out` -> index ->
manifest -> stdout. `Index written to <path>` is a confirmation printed only
when stdout is free (not with JSON/CI stdout); machine stdout bytes stay
unchanged. Index write failure exits 1 with `Cannot write index to <target>
(<code>)` naming the requested target (one-lined, no temp/UUID), leaves earlier
outputs, skips manifest/stdout and leaves no partial file. The manifest artifact
kinds gain `index`; when both are used the manifest lists index after
`ci-markdown` (before itself, which is never listed).

Content is deterministic UTF-8 Markdown:

```markdown
<exact Markdown CI body for this run, using --title, baseline/details lines>

## Artifacts

- report: [report.html](report.html)
- pdf: [run.pdf](run.pdf)
- email: [email.html](../mail/email.html)
- history: [history.json](history.json)
- ci-markdown: [summary.md](summary.md)
- manifest: [run.json](run.json)
```

- The Markdown CI body is the same bytes as `--ci markdown` for the same
  options (including baseline lists and details lines; without baseline/details
  it is the existing summary body).
- Artifacts are listed in write order for files requested before the index;
  `--manifest` is appended as a planned manifest link because it is written
  immediately after the index on success. If manifest writing fails after the
  index, the earlier index remains with that link and exit is 1 (documented
  partial-output behavior matching earlier outputs on later failure). If no
  file artifacts are requested, state `No file artifacts were written before
  this index.` `--json` stdout and the index itself are never listed.
- Link URL: `path.relative(dirname(index), target)` normalized to `/`, each
  segment percent-encoded per RFC 3986 (unreserved `A-Z a-z 0-9 - . _ ~` kept;
  all other UTF-8 bytes uppercase `%HH`, `/` kept as separator, `..` segments
  kept). If `path.relative` yields an absolute path (Windows cross-volume/UNC)
  for any listed target, planning exits 2 naming `--index` before any write.
  Link labels are the target basename as inert Markdown escaped text (max 200
  code points, controls/newlines collapsed, `[truncated]` outside), with the
  fixed kind prefix; no raw HTML, no external URLs, no cwd/absolute paths.
- Determinism: no timestamps, sizes, mtimes, environment values or host
  separators; identical inputs/options yield identical bytes across Windows and
  POSIX.
- D5 decision (user, 2026-12-19): keep the planned manifest link in the index
  (mutual discoverability with the manifest listing `index`). If manifest
  writing later fails, the index retains its planned link and the run exits 1
  with the documented partial-output behavior; tests and docs pin that case.

**Execution-order note (lead, 2026-12-20).** S5 landed before the documented
S6 prerequisite. S5 tests are S6-resilient (index bodies compare runtime
Markdown CI output or placeholders, while artifact bullets are pinned against
live output). S6 ran immediately next and re-verified the S5 index/CI body tests
(`test/cli-index.test.ts`, `test/cli-index-paths.test.ts`,
`test/index-docs.test.ts`) against the aligned labels without re-pins; the S6
closure is recorded in `tasks.md`.

### 4.6 S6 — CI polish and history revision alignment

- **CI labels:** Markdown counts row `Duration` becomes `Test time`; GitHub
  final notice, Azure final section and generic `tolkira: summary:` line use
  `scenarios with results` (including `0 scenarios with results`) instead of
  `scenarios`/`executed scenarios`. Counts, caps and truncation stay unchanged.
  This is a separate intentional copy-byte change from S3's security
  sanitisation; existing CI byte pins are re-pinned in this slice and docs
  examples updated.
- **History revision:** a shared entry builder used by `buildHistoryRun` and
  `generateReport({ details: true, history })` derives optional `revision` from
  `summary.environment?.ci?.revision` when the summary has details: trim, strip
  ANSI/OSC/control/bidi characters, omit the field when the sanitized result is
  empty (writer never writes `""`), and cap at 200 code points (ellipsis allowed
  as the final code point) without splitting surrogates. `readHistory`/
  `writeHistory` validate `revision` as an optional non-empty string within the
  cap; empty string/over-cap/non-string is rejected with the existing error path
  and file untouched. Older entries without it stay valid; schema stays 1/2;
  aggregate hash includes revision only when present so default history IDs/bytes
  are unchanged. History without HTML and scenario-level history remain
  deferred. Help/AGENT-INTERFACE document that `--details` with `--history`
  requires `--json`, `--ci`, `--manifest` or `--index`; `--out --history
  --details` alone exits 2.

**Execution-order note (lead, 2026-12-20).** S6 ran immediately after S5 rather
than before it; its CI label re-pin re-verified the S5 index body and tests
(`test/cli-index.test.ts`, `test/cli-index-paths.test.ts`,
`test/index-docs.test.ts`) and needed no S5 re-pin. S6 is closed.

## 5. Acute hardening (S7–S9)

### 5.1 S7 — B-078 bounded logo read

`readLogo(file)` keeps extension/MIME validation and output data-URI bytes.
Replace pre-read `stat` + unbounded `readFile` with one open handle:

1. validate extension;
2. open once with a non-blocking read flag where supported (POSIX
   `O_RDONLY | O_NONBLOCK`; Windows equivalent best effort), then `fstat` the
   handle; reject anything not a regular file (directory, FIFO, device) with
   `Logo is not a regular file.` (on POSIX, a socket fails closed at open with
   the OS error); reject a known size > `MAX_LOGO_BYTES`
   with the existing `Logo is larger than 2 MB.` message;
3. read from the handle in a loop up to `MAX_LOGO_BYTES + 1` bytes; if the
   extra byte is read, reject with the size error; never read unbounded data
   and never re-open the path;
4. validate magic bytes on the bounded buffer exactly as today; return the same
   `data:` URI; close the handle in `finally`.
5. SVG prefix validation SHALL be a backtracking-free/linear prefix scanner
   (same 1,024-byte prefix semantics: optional XML declaration/DOCTYPE/repeated
   comments before `<svg`), replacing the ReDoS-prone regex (CodeQL alert #1).
   Tests include adversarial `<!--`/`-->`/`<?xml`/unterminated sequences and a
   bounded-time/iteration regression assertion.

This slice is the user-approved Focus Bundle override of B-078's backlog note
that it should be a standalone dedicated OpenSpec change; S20 records the
override. A path swapped before open to a FIFO/device is rejected by non-blocking
open + `fstat`; a swap/growth after open cannot affect the handle or exceed the
cap; a leaf symlink opened to a regular non-blocking file is safe by handle
(rejecting non-regular targets remains the rule); invalid logo errors continue
to exit 2 before input content is parsed and leave no output. Tests cover exact
cap acceptance, cap+1 rejection, growing file/handle, directory, missing,
permission where available, FIFO/device on POSIX (skip cleanly on Windows),
symlink swap, SVG ReDoS prefix fixtures, valid PNG/JPEG/GIF/WebP/SVG unchanged,
and no partial output.

### 5.2 S8 — B-069 featureless Messages grouping

Messages without a `gherkinDocument` feature still have pickles/test cases/
results. Today `buildReportModel` only creates feature rows from Gherkin
documents, so HTML shows zero features while summary carries rows.

Fix in one shared grouping/fallback seam used by both model and summary:

- A scenario with no matching AST feature gets a synthetic feature identity
  keyed by its raw pickle URI, or one shared fallback key when the URI is
  missing or empty (the display-URI rung is unreachable because an empty raw
  URI also has an empty display URI). Feature display name is `displayUri(uri)`
  when non-empty, otherwise `Feature`; the synthetic feature has empty
  tags/backgrounds/descriptions, keyword `Feature`, and a deterministic id.
- Multiple featureless scenarios from the same source share one synthetic
  feature row; real feature documents still win for their URI/scenario id (the
  first feature document wins for a duplicate URI; a duplicate scenario AST id
  uses the last definition). Synthetic rows append after known feature rows in
  model order and first-appearance order; existing exception-first ordering
  inside the Report view, summary URI/name sorting, tags, matrix, triage,
  incident and row anchors operate on the generated `ReportFeature`/scenario
  rows unchanged.
- Fixer pass: one shared `featureForPickle`/`featureDocumentUris`/
  `featureNameForPickle` seam resolves real and synthetic names for the model
  feature heading, detail meta, summary and baseline identity: a real feature
  with a missing, empty or whitespace-only name uses the same
  `displayUri(uri)`/`Feature` fallback as a synthetic row,
  resolved once from its feature document URI so mixed-URI pickles agree, while
  a named real feature keeps its name; the HTML feature/matrix source
  label and triage tooltip are suppressed when identical to the feature name;
  an empty or whitespace-only scenario name shows the localized
  `report.unnamedScenario` fallback (`(unnamed)`/`(unbenannt)`) in HTML only
  while summary `name` stays raw; duplicate visible headings from distinct raw
  sources that collapse to the same display fallback are recorded as an accepted
  `LIMITATIONS.md` limit with a user-report trigger.
- Summary: `counts.features` includes synthetic features and
  `scenarios[].feature` uses the same fallback name (instead of `""`), so HTML
  and JSON agree for the bug case. Update the documented featureless contract
  and existing tests; add a Messages fixture with no Gherkin document containing
  passed and failed scenarios (failed visible in HTML, one feature, tags,
  matrix and counts consistent). Ordinary named real-feature inputs and all
  existing goldens are byte-identical. This is a documented bug fix (migration note in changelog:
  featureless summary `feature`/`counts.features` now populated; old baselines
  with `feature: ""` for featureless rows or `feature: ""`/whitespace for a
  missing, empty or whitespace-only real-feature name must be regenerated with
  0.9.0).

### 5.3 S9 — B-067 display-URI hardening (canonicalize-then-redact revision)

This revision supersedes the four-pass raw-span-map design and its cleanup
rounds recorded in earlier S9 fixer history. The old implementation is removed,
not tuned: no raw-offset start/end maps or flags, no raw-slice re-emission for
sanitized URIs, no provisional separators or gap-only cleanup rounds, no
four-pass decode cap or lookahead windows/ring buffers, no global mutable state
or caches, and no recursion. Only `src/display-path.ts` analysis changes; no new
source file is added (the single-module fixture stays 81 dist files / 100
tarball entries / 74 declarations), `displayUri`/`analyzePath` signatures and
`PathAnalysis` shape/JSDoc stay unchanged so `dist/display-path.d.ts` remains
byte-identical, and all callers (`summary`, `baseline`, renderers,
`input/legacy`) stay unchanged. `ReportModel` raw URIs, attachment/log bodies
(B-068, never scrubbed), copy/tooltip text except display-URI substitution, and
compatibility sidecar raw URIs stay unchanged. `src/text.ts` keeps its current
exports and behavior for renderer, CI, email and log callers; URI
canonicalization is self-contained in `display-path.ts` and does not import the
renderer's ANSI scanner. No runtime or dev dependency, package change,
filesystem read or network call is added.

#### 5.3.1 One pipeline, two projections

```text
uri string
  -> canonicalize(uri): CanonicalStream = visible Unicode code points + GAP tokens
  -> parse/redact once on that stream (scheme, authority, segments, dots, home)
  -> emit visible text only (GAP tokens are never emitted)
```

Both exported functions call one internal analysis function and return from the
same result: `analyzePath(uri)` returns `{ absolute, path, parts }`, and
`displayUri(uri)` selects the display form from that same result (absolute:
`features` marker or last three redacted parts; relative: clean fast-path input
when canonical visible text equals the input, otherwise canonical relative text
with no home/drive/file/dot redaction). There is no second decode, no parallel
raw view and no display-only decision, so analysis and display cannot diverge.

**Canonical stream and GAP token.** The canonical stream is a sequence of
visible code points and internal `GAP` tokens. A `GAP` marks one removed control
or one removed terminal escape sequence at its position; it carries no raw
offsets, no source text and no flags. Adjacent removals produce adjacent `GAP`
tokens (never collapsed). `GAP` is never emitted. Literal Unicode noncharacters
(U+FDD0–U+FDEF, any code point ending U+FFFE/U+FFFF) and unpaired UTF-16
surrogates (Unicode category `Cs`; valid surrogate pairs are one astral code
point) are treated as controls and stripped to a `GAP` each, so the internal
representation is unambiguous and output never carries lone surrogates.

**Canonicalization loop.** Starting from the input code points, repeat
`decodeToFixedPoint`, then `stripTerminal`, until the stream is unchanged:

1. **Percent decoding (`decodeToFixedPoint`).** Decode every valid percent
   escape to fixed point (all layers), scanning maximal percent runs in the
   visible projection. `GAP` tokens are transparent for escape recognition: a
   run is a maximal sequence of `%HH` triples with optional `GAP` tokens allowed
   inside a triple (between `%` and either hex digit) and between consecutive
   triples (a `GAP` before the first `%` or after the last hex digit is not part
   of the run). Every `GAP` inside the run is absorbed. Hex digits are
   `0-9`/`a-f`/`A-F`; `+` is literal; `%ZZ`, `%2`, a trailing `%` and invalid
   UTF-8 stay literal. Decoding never grows text and never re-encodes. A
   maximal run decodes byte-wise with strict UTF-8:
   - valid sequences: `00-7F` (1 byte), `C2-DF 80-BF` (2),
     `E0 A0-BF 80-BF` or `E1-EC`/`EE-EF 80-BF 80-BF` or `ED 80-9F 80-BF` (3),
     `F0 90-BF 80-BF 80-BF`, `F1-F3 80-BF 80-BF 80-BF`, or
     `F4 80-8F 80-BF 80-BF` (4);
   - any invalid byte (lone continuation, `C0/C1`, `F5-FF`, truncated or
     non-continuation sequence, overlong, surrogate, above U+10FFFF) is emitted
     as its original literal `%HH` spelling (original hex case preserved), then
     decoding resumes at the next byte, so later valid escapes still decode
     (`%C3%28` -> `%C3(`; `%FF` -> `%FF`; `%E0%80%80` -> `%E0%80%80`;
     `%E2%82` -> `%E2%82`; `%ED%A0%80` -> `%ED%A0%80`;
     `%F4%90%80%80` -> `%F4%90%80%80`);
   - every `GAP` inside a `%HH` triple or between `%HH` triples in the run is
     absorbed, whether the adjacent bytes decode or remain literal invalid
     bytes; no `GAP` remains inside or between the triples of a run (`%4` GAP
     `1` -> `A`; `%` GAP `41` -> `A`; `%C3%` GAP `A9` -> `é`; `%C3` GAP `%A9`
     -> `é`; `%C3` GAP `%28` -> `%C3(`; `%FF` GAP `%2F` -> `%FF/`), while
     `GAP` tokens before or after the run are preserved;
   - no Unicode normalization (NFC/NFKC) is applied.
   Valid decoding strictly reduces visible length (`%HH` 3 ->1; multi-byte
   `%HH...` 6/9/12 ->1), gap absorption strictly reduces `GAP` count, and
   there is no pass cap. Examples:
   `%2525252568ome` -> `home`; `%2525252F` -> `/`;
   `features/%4\u00071.feature` -> `features/A.feature` (GAP between hex
   digits is transparent, so emission never creates a fresh valid escape);
   `features/%\u000741.feature` -> `features/A.feature`; `%C3%\u0007A9` -> `é`;
   `%C3%07%A9` strips the decoded BEL (a `GAP` between the bytes) and then
   decodes `%C3` GAP `%A9` -> `é`; `%C3%07%28` decodes `%07` to BEL (stripped
   to `GAP`) and `%28` to `(`, so the intermediate stream is `%C3` GAP `(`
   and emission yields `%C3(`.
2. **Terminal/control state machine (`stripTerminal`).** Scan visible code
   points in `GROUND`; existing `GAP` tokens are preserved between states.
   Every removed single control or complete/aborted/unterminated escape sequence
   emits exactly one `GAP` at its position. `Cc`/`Cf`/`Zl`/`Zp` means the
   Unicode general categories (C0 including NUL/BEL/BS/TAB/LF/CR, DEL, C1
   0x80–0x9F, bidi controls U+061C/U+200E/U+200F/U+202A–202E/U+2066–2069,
   BOM U+FEFF, soft hyphen U+00AD, line/paragraph separators) plus
   noncharacters; controls are removed, not replaced by spaces:

   | State | Input code point | Action | Next state |
   | --- | --- | --- | --- |
   | `GROUND` | ESC `0x1B` | start escape span (no gap yet) | `ESC` |
   | `GROUND` | C1 CSI `0x9B` | start CSI span | `CSI` |
   | `GROUND` | `0x90` DCS, `0x98` SOS, `0x9D` OSC, `0x9E` PM, `0x9F` APC | start string span (`0x9D` is OSC; others generic) | `STRING_OSC` / `STRING` |
   | `GROUND` | other `Cc`/`Cf`/`Zl`/`Zp`/noncharacter/lone surrogate (`Cs`) | drop, emit `GAP` | `GROUND` |
   | `GROUND` | any other code point | emit visible | `GROUND` |
   | `ESC` | `[` | start CSI | `CSI` |
   | `ESC` | `]` | start OSC | `STRING_OSC` |
   | `ESC` | `P`, `_`, `^`, `X` | start generic string (DCS/APC/PM/SOS) | `STRING` |
   | `ESC` | `0x20`–`0x2F` | consume intermediate | `ESC_INTERMEDIATE` |
   | `ESC` | `0x30`–`0x7E` | complete, emit `GAP` | `GROUND` |
   | `ESC` | anything else or EOF | abort: emit `GAP` for ESC, reprocess this code point in `GROUND` | `GROUND` |
   | `ESC_INTERMEDIATE` | `0x20`–`0x2F` | consume intermediate | `ESC_INTERMEDIATE` |
   | `ESC_INTERMEDIATE` | `0x30`–`0x7E` | complete, emit `GAP` | `GROUND` |
   | `ESC_INTERMEDIATE` | anything else or EOF | abort: emit `GAP`, reprocess this code point in `GROUND` | `GROUND` |
   | `CSI` (ESC `[` or C1 `0x9B`) | visible `:` followed gap-transparently by `/` or `\` (zero or more existing `GAP` tokens and intervening removable controls/escape spans before the separator; the `:` decision is deferred until the next non-removed visible code point so the scan stays linear) | abort before `:`: emit one `GAP` for the CSI prefix, reprocess `:` in `GROUND` (intervening spans emit their own `GAP`s at their positions) | `GROUND` |
   | `CSI` | `0x20`–`0x3F` | consume parameter/intermediate | `CSI` |
   | `CSI` | `0x40`–`0x7E` | complete, emit `GAP` | `GROUND` |
   | `CSI` | anything else (C0/C1/ESC/DEL/non-ASCII/EOF) | abort: emit `GAP` for CSI, reprocess this code point in `GROUND` | `GROUND` |
   | `STRING_OSC` | BEL `0x07`, C1 ST `0x9C`, or ESC `\` | consume terminator, emit `GAP` | `GROUND` |
   | `STRING_OSC` | any other code point (including ESC not followed by `\`, controls, `%`) | consume payload | `STRING_OSC` |
   | `STRING_OSC` | EOF | unterminated: consume rest, emit `GAP` | end |
   | `STRING` (DCS/APC/PM/SOS) | C1 ST `0x9C` or ESC `\` | consume terminator, emit `GAP` | `GROUND` |
   | `STRING` | any other code point (including BEL and ESC not followed by `\`) | consume payload | `STRING` |
   | `STRING` | EOF | unterminated: consume rest, emit `GAP` | end |

   Consequences: all 7-bit ESC sequences (including charset designators),
   CSI (final `0x40`–`0x7E`; aborts on anything outside `0x20`–`0x7E` and
   rescans the aborting code point, so ESC/C0/C1 can start a new sequence) and
   8-bit C1 introducers are handled with one state machine. OSC terminates on
   BEL, ST or ESC-`\`; DCS/APC/PM/SOS terminate on ST or ESC-`\` only (BEL is
   payload). Every unterminated string sequence, including 8-bit C1
   introducers, consumes the remainder (privacy-safe; this intentionally
   changes the old 8-bit introducer-only behavior). Control/escape characters
   revealed by percent decoding enter this same state machine; joins formed by
   removal are re-examined by the next `decodeToFixedPoint` pass. Here
   gap-transparently means skipping existing `GAP` tokens and any intervening
   removable controls or removable escape spans between `:` and the next
   non-removed visible code point (an unterminated string span leaves no next
   visible code point, so the guard does not fire); deferring the decision with
   bounded pending tokens keeps the guard linear without an unbounded
   lookahead window.

   **CSI drive-colon guard.** A decoded drive colon must not be swallowed as a
   CSI parameter: if a visible `:` inside CSI is followed gap-transparently by
   `/` or `\`, abort the CSI before `:`, emit one `GAP` for the CSI prefix, and
   reprocess `:` in `GROUND`. Decode-first turns
   `a\u001b[%3A/Users/alice/proj/login.feature` into `a ESC [ : / Users/...`;
   without the guard CSI would consume `:` `/` `U` as one span, emit `a` `GAP`
   `sers/...` and leak `asers/...`. With the guard the stream is `a` `GAP` `:`
   `/` `Users/...`; the first segment `a` `GAP` `:` matches `[A-Za-z]:`
   gap-tolerantly, so it is drive-absolute and de-homes to
   `proj/login.feature` (`absolute: true`, `parts: ['proj','login.feature']`).
   The same guard covers `a\u001b[%3A/home/...`, `a\u001b[0%3A/Users/...`,
   `a%1B[%3A/Users/...`, `a%1B[%3A%5CUsers/...` and
   `a\u001b[%3A%5CUsers%5Calice%5Cproj%5Clogin.feature` (all display
   `proj/login.feature`). When the CSI completes at a letter before a decoded
   `:/`/`:\` (`a\u001b[0C%3A/Users/...`, `\u001b[0C%3A/Users/...`), the
   remaining `a` `GAP` `:` or `GAP` `:` still matches `[A-Za-z]:`
   gap-tolerantly (a retained leading `GAP` may supply the swallowed drive
   letter), so both display `proj/login.feature` with `absolute: true`,
   `parts: ['proj','login.feature']`. The guard's gap-transparent lookahead
   skips removable controls/escape spans between `:` and the separator, so
   `a\u001b[%3A\u0007/Users/alice/proj/login.feature` and
   `a\u001b[%3A\u001b[0m/Users/alice/proj/login.feature` also display
   `proj/login.feature` with `absolute: true`,
   `parts: ['proj','login.feature']`. `GAP` substitution for `[A-Za-z]:` and
   `file:` is restricted to swallowed letters: the colon must be visible, so a
   `GAP` never supplies `:`; `a\u0007/b` stays relative (`a/b`,
   `absolute: false`, `parts: []`) and
   `a\u0007/Users/alice/proj/login.feature` stays relative
   (`a/Users/alice/proj/login.feature`, `absolute: false`, `parts: []`).
   Gap-aware `file:`/home/`Users` matching likewise restores only a swallowed
   letter; leading `GAP` tokens are retained for pattern matching (see
   §5.3.2), so `\u001b[0f%69le:/home/<user>/proj/login.feature` matches
   `file:` with `GAP` supplying `f` and de-homes to `proj/login.feature`
   (`absolute: true`).
3. **Termination, memory and linearity.** A `GAP` never becomes visible. Each
   effective decode or strip operation strictly reduces the number of visible
   code points (decode replaces >=3 visible code units by one; strip removes
   >=1), and gap absorption strictly reduces the `GAP` count, so the fixed
   point terminates. Implementation MUST NOT run repeated whole-string passes
   or rescan gaps: use one left-to-right stack/worklist reducer with bounded
   pending buffers for percent/UTF-8 lookahead (at most a few code points) and
   constant terminal state; the reduced token stack is O(n) and may hold long
   runs of `GAP` tokens, so every input token is pushed, popped, reduced or
   emitted O(1) amortized times. Total time is O(n) in input length including
   worst-case nested percent chains, repeated escapes, unterminated strings and
   malformed input; memory is O(n) tokens plus O(n) strings, with no global
   mutable state, cache, ring, recursion or backtracking regex.
   `displayUri`/`analyzePath` are pure and share no state between calls.

**Gap-aware matching.** During redaction, a pattern (protected markers, drive
tokens, `file:` prefix, dot forms, `localhost`/authority handling) is matched
against a token list as follows: visible code points must equal the pattern
character (ASCII-only case folding where noted; no Unicode folding, so e.g.
long-s/Kelvin/Turkish lookalikes do not match), a `GAP` may be skipped or match
exactly one pattern code point except that a `GAP` never matches `:` (so for
`[A-Za-z]:` and `file:` a `GAP` restores only a swallowed letter and the colon
must be a visible `:`), and for marker recognition a `GAP` may also serve as a
boundary. For a home marker, a match may start at the first token or
immediately after a `GAP`; it ends the segment (allowing trailing dots/spaces
visibly or zero-length gaps) or is followed by a `GAP` and more tokens (hidden
boundary inside the segment). Patterns are short (longest home marker is 22
ASCII code points plus trailing dots/spaces, which are trimmed before matching);
matching is a small DP over pattern length x tokens, O(tokens x 22) per segment
and O(n) overall. This restores single characters swallowed as escape final
bytes/intermediates (for example `ho<CSI>[0m e` or `h<CSI>...` chains) without
any raw offsets or lookahead window. Leading `GAP` tokens are retained in `S`
for this matching so a leading `GAP` can supply a swallowed `C`/`f`/letter;
they are omitted only at emission.

#### 5.3.2 Redaction rules (applied once to the canonical stream)

Let `S` be the canonical token stream, `hadGap` be true iff `S` contains any
`GAP` (i.e. canonicalization removed a control or terminal span). First
normalize every visible backslash `\` to `/`; gaps are unaffected. Trim leading
and trailing visible Unicode whitespace tokens from `S`, looking past any `GAP`
tokens when deciding whether whitespace is at an end but retaining all `GAP`
tokens in place; `GAP` tokens are never trimmed from `S` before
classification/pattern matching (only emission omits leading/trailing `GAP`s,
since emission contains no `GAP` tokens at all). Retaining leading `GAP` tokens
is required so a leading `GAP` can supply a swallowed `C`/`f`/letter in the
drive/`file:` examples (`\u001b[0C%3A/Users/...`, `\u001b[0f%69le:/home/...`).
The `hadGap` flag is kept from before trimming. Visible whitespace is exactly
U+0020 SPACE, U+00A0 NO-BREAK SPACE, U+1680 OGHAM SPACE MARK,
U+2000–U+200A, U+202F NARROW NO-BREAK SPACE, U+205F MEDIUM MATHEMATICAL SPACE
and U+3000 IDEOGRAPHIC SPACE; C0/C1 controls, line/paragraph separators
(U+2028/U+2029) and BOM are already stripped to `GAP` before trimming, so tab,
LF and CR are removed rather than trimmed or collapsed to spaces.

1. **Repeated leading `file:` prefixes.** Repeatedly: skip leading visible
   whitespace only (retain `GAP` tokens), then attempt the `file:` prefix match
   (ASCII case-insensitive, gap-tolerant: a leading or interior `GAP` may
   supply a swallowed letter, but the `:` must be a visible colon). If it
   matches, consume the prefix, skip following whitespace and `GAP` tokens, set
   `hasScheme = true`, and repeat. `GAP` tokens are never skipped before
   attempting the match, so a leading `GAP` can supply a swallowed letter
   (`\u001b[0f%69le:/home/<user>/proj/login.feature` matches `file:` with
   `GAP` supplying `f`); `GAP`s are skippable only after a consumed prefix.
   Only leading `file:` chains are consumed here; `file:`-prefixed path
   segments are removed by segment kind below.
2. **Authority and classification.** Let `R` be the remaining tokens.
   - If the first visible non-gap characters of `R` are `//` (gaps between them
     allowed), consume any leading `GAP` tokens, those `/` tokens and any gaps
     between them, and set `absolute = true`. Split the tokens after `//` into
     segments on visible `/`. Parse the authority only from segment `0`
     (possibly empty for `///`), or from segments `0..k` in the
     encoded-separator fold case:
     - If segment `0` contains a visible `@`, it is a normal `userinfo@host`
       authority: let `last@` be the last visible `@` in segment `0`, userinfo
       is everything through `last@` (never emitted), the host is the trimmed
       tokens after `last@` in segment `0`, the authority region is segment
       `0`, and path tokens start after segment `0`'s terminating `/` (or at
       end).
     - Else if segment `0` is non-empty (at least one token; a `GAP`-only
       segment `0` counts and is then dropped by the authority-region gap rule
       below) and some later segment `k >= 1`
       contains a visible `@`, let `k` be the first such segment. It is the
       encoded-separator-before-`@` fold shape (canonical form
       `file://alice/@localhost/...` or `file://alice/bob@localhost/...`)
       unless a segment among `0..k-1` matches a home marker (`home`, `Users`,
       `Documents and Settings`; gap-tolerant, trailing-dot/space-trimmed,
       including the homePrefix form, as in segment classification): with such
       a home marker the `@` belongs
       to an ordinary path (`file://localhost/home/<user>/proj/login@x.feature`
       displays `proj/login@x.feature`, not `x.feature`) and no fold is
       applied. Otherwise let `last@` be the last visible `@` in segment `k`,
       userinfo is everything through `last@` across segments `0..k` (never
       emitted), the host is the trimmed tokens after `last@` in segment `k`,
       the authority region is segments `0..k`, and path tokens start after
       segment `k`'s terminating `/` (or at end). This fold covers short and
       multi-layer `%2F%40`/`%5C%40` forms, split pre-`@` userinfo such as
       `file://alice%2Fbob%40localhost/login.feature` (canonical
       `file://alice/bob@localhost/login.feature`, segments `0..1` fold, host
       `localhost` dropped, display `login.feature`),
       `file://alice%2Fbob%40localhost/home/alice/proj/login.feature`
       (segments `0..1` fold, host `localhost` dropped, home pair removed,
       display `proj/login.feature`) and
       `file://alice%5Cbob%5C%40localhost` (canonical
       `file://alice/bob/@localhost`, segments `0..2` fold, host `localhost`
       dropped, display `""`), and `//` without `file:`. The fold requires
       segment `0` non-empty and no home marker (including homePrefix) among
       segments `0..k-1`, and never applies to `///` empty-authority forms, so
       the named ordinary path `@` examples are preserved:
       `file:///home/alice/proj/login%40x.feature`,
       `file:///home/alice/proj/@scope/pkg/login.feature` and
       `file://localhost%5Chome%5C<user>%5Cproj/login%40x.feature` display
       `proj/login@x.feature`, `@scope/pkg/login.feature` and
       `proj/login@x.feature` respectively (not `x.feature` or
       `scope/pkg/login.feature`).
     - Else segment `0` is the whole authority region (possibly empty, no
       visible `@`), its trimmed tokens are the host, and path tokens start
       after segment `0`'s terminating `/` (or at end).
     If any token in the authority region (segment `0`, or segments `0..k` in
     the fold case) is a `GAP`, drop the entire authority region (neither
     userinfo nor host is emitted; this fails closed for a hidden `@`,
     separator or host character). Dropping is not enough when the hidden
     region carried the home root: if the authority-region tokens (segments
     `0..k` joined, ignoring segment separators, trimmed of edge visible
     whitespace) or the trimmed host tokens determined above contain a
     home/homePrefix marker (same marker matching as segment classification:
     `home`, `Users`, `Documents and Settings`, ASCII-case-insensitive,
     trailing visible dots/spaces ignored, `GAP`s skipped or restoring a
     swallowed letter, including the homePrefix form ending immediately
     before a `GAP` with remaining tokens), it still counts as a home root.
     For this hidden home-root check (both authority-region tokens and host
     tokens), a visible `@` is a marker boundary: split the token list on
     every visible `@` and test each resulting part as a standalone candidate
     with the same gap-tolerant home/homePrefix marker rules (trim edge
     visible whitespace; the part edge ends a marker, allowing trailing
     visible dots/spaces and trailing `GAP` tokens; empty parts are ignored;
     `@` itself never matches marker text), so marker matching ignores
     surrounding userinfo at `@` boundaries. A trailing `GAP` token at a part
     edge is allowed: the fold case `Users` `GAP` `@localhost` splits into
     `Users` `GAP` and `localhost`, and the first part matches at its edge.
     When any part matches, the authority region is dropped and a hidden home
     root is carried into the normal path pipeline by prepending a synthetic
     **home** segment after the dropped authority, before the path tokens. The normal
     segment pipeline and removal passes therefore run first: empty, `GAP`-
     only and whitespace-only segments are skipped, dot segments are skipped,
     `..` resolution protects the home root (and can never restore a dropped
     user segment), drive/file segments are removed, and `mnt`+letter removal
     runs before home removal; the home-pair rule then drops the synthetic
     home, any immediately following home/homePrefix segments, and the next
     surviving path segment as the user (continuing over immediately following
     `GAP`-containing segments when that user segment contains a `GAP`), so
     the user segment is never emitted. A *surviving* path segment is one that
     remains after segment skipping, dot/`..` resolution and the drive/file
     and `mnt`+letter removal passes. When no path segment survives, the
     result is empty: `file://Use\u0007rs` -> `""` and
     `file://Use\u0007rs/alice` -> `""` (`absolute: true`, parts `[]`).
     Otherwise behavior is unchanged. Examples:
     `file://Use\u0007rs/alice/proj/login.feature`,
     `file://h\u0007ome/alice/proj/login.feature` and
     `//Use\u0007rs/alice/proj/login.feature` all display
     `proj/login.feature` with `absolute: true` and parts
     `['proj','login.feature']`; the fold form
     `file://Use/rs\u0007@localhost/alice/proj/login.feature` joins segments
     `0..1` to `Users` `GAP` `@localhost`; splitting at visible `@` yields
     `Users` `GAP` (matches at the part edge) and `localhost`, and displays
     `proj/login.feature`; `file://alice@h\u0007ome/alice/proj/login.feature`
     matches home through its host tokens after `@` and displays
     `proj/login.feature`; with visible `@` as a marker boundary,
     `file://Use\u0007rs@localhost/alice/proj/login.feature`,
     `file://h\u0007ome@localhost/alice/proj/login.feature`,
     `//Use\u0007rs@localhost/alice/proj/login.feature` and
     `file://alice@h\u0007ome@localhost/alice/proj/login.feature` display
     `proj/login.feature` with `absolute: true` and parts
     `['proj','login.feature']`, user-only
     `file://Use\u0007rs@localhost/alice` displays `""` (`absolute: true`,
     parts `[]`), and pipeline-order
     `file://Use\u0007rs@localhost/../alice/proj/login.feature` displays
     `proj/login.feature` (`absolute: true`, parts `['proj','login.feature']`);
     `file://Use\u0007rs/share/proj/login.feature`
     over-drops `share` as the user after the hidden `Users` home root
     (`proj/login.feature`, privacy-first fail-closed, same over-drop class as
     the other accepted trade-offs); `file://h\u0007ome/proj/login.feature`
     drops `proj` as the next surviving user segment and displays
     `login.feature` (`absolute: true`, parts `['login.feature']`). The
     pipeline order protects the hidden home root from `..` and dot/empty
     segments and removes drive tokens before the user drop:
     `file://Use\u0007rs/../alice/proj/login.feature`,
     `file://Use\u0007rs/./alice/proj/login.feature`,
     `file://Use\u0007rs/C:/alice/proj/login.feature` and
     `file://Use\u0007rs/\u0007/alice/proj/login.feature` all display
     `proj/login.feature` with `absolute: true` and parts
     `['proj','login.feature']` (never `alice`); the no-path and user-only
     cases `file://Use\u0007rs` and `file://Use\u0007rs/alice` display `""`
     with `absolute: true` and parts `[]`. The existing hidden-authority examples
     `file://alice\u001b[0@localhost/home/<user>/proj/login.feature` and
     `file://<user>\u001b[0@localhost/home/<user>/proj/login.feature` are
     unchanged and display `proj/login.feature`: the `\u001b[0@` CSI consumes
     `@` as its final byte, so no visible `@` boundary applies, their
     authority tokens/host do not match a home marker, and the visible
     `/home/<user>` pair is removed by the normal home rule. Otherwise let the host be the trimmed tokens
     determined above; if it is non-empty and not ASCII-case-insensitively
     `localhost`, it is prepended as the first segment and takes part in the
     same segment classification/home/dot/file rules below (so a remote host
     spelled `home`/`Users` acts as that marker). Empty and `localhost` hosts
     are dropped. Because decoded separators can split original userinfo
     (`file://alice%5C%40localhost%5Chome%5Calice%5Cproj` canonicalizes to
     `file://alice/@localhost/home/alice/proj`, and
     `file://alice%2Fbob%40localhost/login.feature` canonicalizes to
     `file://alice/bob@localhost/login.feature`), the fold drops `alice` and
     any split pre-`@` userinfo as userinfo so it is never emitted as host or
     first path segment (`parts: ['proj']`, display `proj`; adding
     `/login.feature` gives `proj/login.feature`; the `bob` repro gives
     `login.feature` with parts `['login.feature']`).
   - Else if the first visible non-`GAP` token of `R` is `/`, consume any
     leading `GAP` tokens and leading `/` tokens and set `absolute = true`
     (empty path segments are skipped).
   - Else if `hasScheme` is true, `absolute = true` (a `file:` URI is a file
     form even without a leading slash; `file:home/<user>` de-homes to `""`
     and `file:home/<user>/proj/login.feature` de-homes to
     `proj/login.feature`).
   - Else if the first path segment before a visible `/` matches `[A-Za-z]:`
     gap-tolerantly (drive letter + visible colon; a `GAP` may supply only the
     letter, never the colon) and a visible `/` follows, `absolute = true`
     (drive-absolute). A bare drive-token segment without a following separator
     does not by itself make the URI absolute. `a\u0007/b` stays relative
     (`a/b`, `absolute: false`, `parts: []`; `a\u0007/Users/alice/proj/login.feature`
     -> `a/Users/alice/proj/login.feature`, `absolute: false`, `parts: []`).
   - Else `absolute = false` (relative). "Relative" means the canonical stream
     has no `file:` scheme, no `//` authority, no leading `/` and no drive
     letter plus `/` before the first segment; classification runs on the
     canonical stream after fixed-point decoding. Relative paths are never
     home/drive/file/dot-redacted: the removal passes in step 4 are skipped and
     `parts` is `[]`.
3. **Segments and dots (absolute forms only).** Split path tokens on visible `/` (empty segments are
   skipped; visible whitespace is trimmed at both ends of each segment; a
   segment with no visible non-whitespace character is skipped). Keep internal
   `GAP` tokens. Resolve segments in order:
   - If the segment matches `..` gap-tolerantly (its visible non-`GAP` tokens
     are exactly `..`), pop the previous segment unless the stack is empty or
     the previous segment is a home/homePrefix marker; a parent segment never
     cancels a home root and never restores a dropped user segment.
   - Else if the segment's first visible non-`GAP` token after trimming is `.`
     and every visible non-`GAP` token is `.` or a visible whitespace code point
     (GAPs ignored; gap-tolerant; old all-dot/space class), skip it.
   - Otherwise classify the segment kind once: **home** when a home marker
     matches and ends the segment (trailing visible `.`/space and zero-length
     gaps allowed; leading tokens before a gap-start also belong to the segment),
     **homePrefix** when a marker matches at the start or after a gap and ends
     immediately before a `GAP` with remaining tokens, **drive** when the whole
     segment matches `[A-Za-z]:` gap-tolerantly (a `GAP` may supply only the
     letter, the colon must be visible), **file** when the segment starts with
     a gap-tolerant ASCII-case-insensitive `file:` prefix (the colon must be
     visible), **mnt** when the whole segment is `mnt` ASCII-case-insensitively
     (gap-tolerant), **letter** when the whole segment is one ASCII letter, else
     **plain**. Named home markers are exactly `Users`, `home`,
     `Documents and Settings` (ASCII-case-insensitive; trailing dots/spaces
     canonicalized; internal space kept), as before. Push the segment with its
     kind.
4. **Removal passes (fixed order, absolute forms only).**
   - Remove every `drive` and `file` segment anywhere first.
   - Then, if the first two remaining segments are `mnt` and `letter`, remove
     both; when one or more leading `home` segments (including a synthetic
     hidden home root) are present, apply the check to the first two segments
     after those leading `home` segments. This order handles drive plus WSL
     mount paths such as
     `file:///C:/mnt/c/Users/<user>/proj/login.feature`: the `C:` drive segment
     is removed first, then `mnt`/`c`, then the home pair, leaving parts
     `['proj','login.feature']` and display `proj/login.feature` (never
     `c/proj/login.feature` or `mnt/c/proj`).
   - Home removal, iterating left to right: for each **home** segment drop it,
     drop any immediately following consecutive home/homePrefix segments, then
     drop the next segment (the user) if present; if that dropped user segment
     contains any `GAP`, continue dropping immediately following segments while
     they contain a `GAP` (rejoining escape-split user fragments such as
     `a<gaps>/<gap>lice`). For each **homePrefix** segment drop that segment
     only. Repeat until no home segments remain. The synthetic home segment
     prepended for a hidden home-root authority (authority-with-`GAP` rule in
     step 2) is removed by this rule, after segment skipping, dot/`..`
     resolution, drive/file removal and `mnt`+letter removal.
   - Relative paths skip every removal pass above. For absolute forms, surviving
     segments are the redacted parts: each emits its visible text (gaps omitted)
     trimmed; empty parts are dropped. `parts` in `PathAnalysis` is this ordered
     list; for relative URIs it is always `[]`.
5. **Emission.**
   - **Clean relative fast path:** when `absolute` is false and the canonical
     visible text equals the input (no removed control/escape/`GAP`, no
     leading/trailing trim change, no backslash normalization change and no
     valid percent decode change), `displayUri` returns the input byte-for-byte
     and `analyzePath` returns `{ absolute: false, path: input, parts: [] }`.
     Examples: `features/login.feature`, `./features/login.feature`,
     `home/<user>/proj/login.feature`, `features/%FF.feature` (invalid literal
     escape), `src/features/login.feature`, `http://host/path` (classified
     relative because it has no `file:` scheme, no leading `//`/`/` and no
     drive token; scheme-like text is not redacted or guard-stripped), `""`.
   - **Relative canonical emission:** when `absolute` is false and the canonical
     visible text differs from the input (valid percent escapes decoded,
     controls/escapes removed, backslashes normalized to `/`, or leading/trailing
     whitespace/`GAP` trimmed), emit the canonical visible text trimmed at both
     ends; never apply home/drive/file/dot redaction, never apply the
     leading-marker guard, and never change segments except by canonicalization
     (`parts` stays `[]`). `analyzePath` returns
     `{ absolute: false, path: emitted, parts: [] }`. Examples:
     `features/caf%C3%A9.feature` -> `features/café.feature`;
     `features/login%20x.feature` -> `features/login x.feature`;
     `features\login.feature` -> `features/login.feature`;
     `.\features\login.feature` -> `./features/login.feature`;
     `features/a%00b.feature` -> `features/ab.feature`;
     `features/%4\u00071.feature` -> `features/A.feature` (GAP inside `%HH`);
     `home/alice/\u0007proj/login.feature` -> `home/alice/proj/login.feature`;
     `home/\u0007alice/./proj/../login.feature` ->
     `home/alice/./proj/../login.feature`;
     `C:Users/\u0007alice/proj/login.feature` ->
     `C:Users/alice/proj/login.feature`;
     `features/file:\u0007home/alice/proj/login.feature` ->
     `features/file:home/alice/proj/login.feature`;
     `a\u0007/b` -> `a/b` (no GAP-as-colon drive match; `absolute: false`,
     `parts: []`); `a\u0007/Users/alice/proj/login.feature` ->
     `a/Users/alice/proj/login.feature` (`absolute: false`, `parts: []`).
   - **Absolute/scheme/drive/authority forms:** `analyzePath` returns
     `{ absolute: true, path, parts }`, where `parts` is the redacted segment
     list and `path` is the canonical visible text after repeated leading
     `file:` prefix removal, backslash normalization and trimming (the cleaned
     URI with scheme removed, not the redacted parts join; this matches the
     unchanged `PathAnalysis` JSDoc in `dist/display-path.d.ts`). `displayUri`
     selects the display parts: if any part equals `features` (exact ASCII, case
     sensitive) take from the last such part; otherwise take the last three
     parts (or all when fewer). Apply the leading-marker guard, join with `/`;
     if none remain emit `""` instead of any raw/fallback path.
   - **Leading-marker guard:** while the first emitted part matches
     `^[A-Za-z][A-Za-z0-9+.-]*:$` (covers repeated schemes, drive tokens and
     `file:`-style tokens), drop it. This guard applies only to absolute-form
     display emission: the emitted absolute display result therefore never
     starts with a scheme, drive or absolute marker and is a stable relative
     string on re-analysis. Relative emissions (clean fast path and relative
     canonical path) are never passed through this guard and may start with
     scheme-like text such as `http:` (for example `http://host/path` stays
     byte-identical). Legacy adapter behavior is unchanged in shape: it uses
     `analyzePath(uri)`, removes a leading `./` on relative paths, uses the
     last `features` marker for absolute parts, falls back to the last part,
     or `features/legacy-N.feature` when empty (so an emptied edge URI now gets
     that fallback).

**Idempotence.** Emitted text contains no controls, escapes, lone surrogates or
`GAP` tokens and is trimmed at both ends; any valid percent escape present in
the canonical stream (including escapes recognized gap-transparently inside
`%HH`, e.g. `%4` GAP `1` -> `A`) was decoded to fixed point before emission,
and remaining literal invalid escapes are stable. For absolute-form emission,
the leading-marker guard makes every non-empty emitted display a relative
string whose first part does not match the scheme/drive guard; that relative
string re-analyzes as relative and takes the clean fast path. For relative-form
emission, the clean fast path returns canonical-input relative strings
byte-for-byte, including scheme-like inputs such as `http://host/path` (or
`mailto:`) and inputs starting with a home segment or containing invalid
literal escapes such as `%FF`; relative canonical emission returns trimmed
canonical visible text. Relative outputs are not passed through the
leading-marker guard and may start with scheme-like text. Re-running
`displayUri` still classifies both absolute-redacted and relative outputs as
relative with no removed characters (`hadGap` false), so the canonical visible
text equals the input and the fast path returns it byte-for-byte:
`displayUri(displayUri(x)) === displayUri(x)` for every string, including
outputs of hostile/ambiguous gap inputs and relative inputs with valid percent
escapes, backslashes, controls or edge whitespace (emitted as canonical visible
text once and then stable). The empty string returns itself.

#### 5.3.3 Preserved privacy rules, removed residuals and exact examples

Preserved privacy rules (all applied once on canonical text with gap rules):
repeated leading `file:` consumption (leading `GAP` tokens retained so a `GAP`
can supply a swallowed letter, colon visible; `GAP`s skipped only after a
consumed prefix); `//` authority parsing with userinfo stripping (decoded
separators before `@` stay userinfo; hidden authority gaps drop the whole
authority without emitting its tokens, and when the joined authority-region
tokens or host gap-tolerantly match a home/homePrefix marker the hidden
authority still counts as a home root. A visible `@` is a marker boundary for
this check: split the joined authority-region tokens and host tokens on every
visible `@` and test each resulting part gap-tolerantly as a standalone marker
candidate (part edge ends the marker; trailing visible dots/spaces and `GAP`
tokens allowed; empty parts ignored; `@` never matches marker text), so marker
matching ignores surrounding userinfo, e.g. the fold form splits `Users` `GAP`
`@localhost` into `Users` `GAP` and `localhost`. The authority region is
dropped and a synthetic home segment is prepended after the dropped authority,
before the path tokens, so empty/GAP-only/whitespace/dot segment skipping,
`..` resolution with home-root protection and drive/file + `mnt`+letter removal
run first, and the home-pair rule then drops the synthetic home, any
immediately following home/homePrefix segments and the next surviving path
segment as the user (surviving = after segment skipping, dot resolution and
removal passes), e.g.
`file://Use\u0007rs/alice/proj/login.feature`,
`file://h\u0007ome/alice/proj/login.feature`,
`//Use\u0007rs/alice/proj/login.feature`,
`file://Use/rs\u0007@localhost/alice/proj/login.feature`,
`file://alice@h\u0007ome/alice/proj/login.feature`,
`file://Use\u0007rs@localhost/alice/proj/login.feature`,
`file://h\u0007ome@localhost/alice/proj/login.feature`,
`//Use\u0007rs@localhost/alice/proj/login.feature` and
`file://alice@h\u0007ome@localhost/alice/proj/login.feature` ->
`proj/login.feature`, pipeline-order
`file://Use\u0007rs/../alice/proj/login.feature`,
`file://Use\u0007rs/./alice/proj/login.feature`,
`file://Use\u0007rs/C:/alice/proj/login.feature`,
`file://Use\u0007rs/\u0007/alice/proj/login.feature` and
`file://Use\u0007rs@localhost/../alice/proj/login.feature` ->
`proj/login.feature` (`absolute: true`, parts `['proj','login.feature']`),
no-path/user-only `file://Use\u0007rs`, `file://Use\u0007rs/alice` and
`file://Use\u0007rs@localhost/alice` -> `""` (`absolute: true`, parts `[]`),
`file://h\u0007ome/proj/login.feature` -> `login.feature` (parts
`['login.feature']`), with privacy-first over-drop
`file://Use\u0007rs/share/proj/login.feature` -> `proj/login.feature`;
`file://alice\u001b[0@localhost/home/<user>/proj/login.feature` and
`file://<user>\u001b[0@localhost/home/<user>/proj/login.feature` stay
`proj/login.feature` because the CSI consumes `@`, no visible `@` boundary
applies, and their authority tokens/host do not match a home marker), and the
fail-closed authority fold scoped to a literal
`userinfo@host` in segment 0 or the encoded-separator shape where segment 0 is
non-empty and the first later segment `k >= 1` containing a visible `@` folds
segments `0..k` through the last `@` in segment `k` (unless a home marker,
including homePrefix, appears among segments `0..k-1`, so
`file://localhost/home/<user>/proj/login@x.feature` stays
`proj/login@x.feature`), so split pre-`@` userinfo is never emitted as
host or first path segment while ordinary path `@` (`login@x.feature`, `@scope`)
is preserved; empty/`localhost` host removal, remote host as first segment under
the same de-homing rules; drive `[A-Za-z]:` plus `/` removal and
encoded-colon/backslash handling; the CSI drive-colon guard (`:` followed
gap-transparently by `/` or `\`, skipping removable controls/escape spans,
aborts CSI before `:`) and gap-aware restoration of a single swallowed token
letter (a `GAP` never supplies a colon, so `a\u0007/b` stays relative); dot
and `..` resolution before home, with home-root protection; trailing Windows
dot/space home canonicalization; all-dot+space segments skipped (first visible
non-`GAP` token after trimming is `.`); adjacent home segments dropping every
adjacent home marker plus the next non-home segment; home markers recognized in
`Users`/`home`/`Documents and Settings` forms including encoded and multi-layer
forms; `%HH` recognition is gap-transparent with all internal `GAP`s absorbed
(`%4` GAP `1` -> `A`; `%C3%` GAP `A9` -> `é`; `%C3` GAP `%A9` -> `é`), keeping
fixed-point decoding
idempotent and terminating; no user name in display/summary/CI/copy surfaces;
empty display result instead of raw fallback; relative paths (no `file:` scheme,
no `//` authority, no leading `/`, no drive letter plus `/` on the canonical
stream) are NEVER home/drive/file/dot-redacted and are only
canonicalized/trimmed (controls and escapes stripped, backslashes normalized,
valid percent escapes decoded, leading/trailing whitespace trimmed); clean
relative canonical text returns byte-identical (including scheme-like
`http://host/path`); raw model URI, attachment/log bodies and compat sidecar raw
URI untouched.

Removed residuals and what replaces them:

- **Four-pass cap / five-pass residuals:** gone. Fixed-point decoding resolves
  every valid layer: `file:///%2525252568ome/<user>/proj/login.feature` now
  de-homes to `proj/login.feature`, and five-pass encoded authority userinfo
  (`file://<user>%2525252540localhost/home/<user>/proj/login.feature`)
  similarly resolves to `proj/login.feature`. No residual raw encoding is
  re-emitted for absolute URIs; valid escapes all decode (invalid UTF-8 stays
  literal `%HH`).
- **Malformed CSI-internal abort leak:** gap-prefix/extension rules close it;
  `file:///home/a\u001b[%1b%30m/\u0007lice/proj/login.feature` displays
  `proj/login.feature`, not `lice/proj/login.feature`.
- **Post-home separator suppression / over-drop heuristics:** no contributed
  separators or stateful suppression remain. A slash inside a removed span is a
  gap, not a separator; the visible fragment merges into the next segment and
  is dropped whole after home (privacy-first over-drop, e.g.
  `file:///home/<user>%1B%2F%07proj/login.feature` displays
  `login.feature`). This is a deterministic consequence of canonical text, not
  a mutable-state residual; documented in `LIMITATIONS.md` with its privacy
  rationale.
- **Raw-span/raw-encoding residuals:** sanitized absolute/file/drive/UNC/
  authority display text is canonical decoded visible text. Surviving
  percent-encoded segments are no longer kept raw: `login%20x` -> `login x`,
  `%68ello` -> `hello`, `caf%C3%A9` -> `café`, `%2F`/`%5C` -> `/` splitting;
  invalid literal bytes stay literal (`%FF`, `%E0%80%80`); GAPs inside `%HH`
  are transparent and absorbed (`features/%4\u00071.feature` ->
  `features/A.feature`, `%C3%\u0007A9` -> `é`, `%C3` GAP `%A9` -> `é`).
  Relative URIs with
  valid percent escapes, backslashes, controls or edge whitespace emit canonical
  visible text too (no home/drive/file/dot redaction); relative canonical text
  equal to the input stays byte-identical.
- **8-bit C1 unterminated strings:** all string introducers (7-bit and 8-bit)
  consume the remainder when unterminated (old 8-bit behavior removed only the
  introducer). Example: `file:///home/<user>%1B%5D/proj/login.feature` -> `""`;
  `//server/Users/<user>%1B%5D/proj/login.feature` -> `server`.
- **Accepted trade-offs (documented in `LIMITATIONS.md` and
  `AGENT-INTERFACE.md`):** the internal `GAP` token is never emitted; leading
  `GAP` tokens are retained during matching and omitted on emission; absolute
  display text is decoded canonical text, and stored baseline URIs are
  re-normalised through `displayUri` when compared, so old encoded baseline
  URIs still match while mismatches arise only where the fallback feature
  changed or the old stored display text, after re-normalisation, still differs
  from the current display text; old baseline fallbacks may still render stale
  user-name text until re-baselined with 0.9.0 (no automatic migration);
  unterminated 8-bit C1 strings consume the
  remainder; the hidden-separator fold over-drops the merged segment and the
  encoded-separator authority `@` fold drops pre-`@` userinfo across segments
  `0..k` when segment `0` is non-empty and the first later segment containing a
  visible `@` is `k` (privacy-first; over-drops ordinary path `@` without an
  earlier home marker, e.g. `file://server/proj/login@x.feature` -> `x.feature`
  and `file://localhost/@scope/pkg` -> `scope/pkg`; ordinary path `@` with empty
  segment `0` or after a home/Users/Documents marker is preserved); a hidden
  authority home marker (authority-region tokens or host containing a
  `home`/`Users`/`Documents and Settings` marker, including homePrefix, with
  visible `@` treated as a marker boundary: the joined authority-region tokens
  and host tokens are split on every visible `@` and each part is tested
  gap-tolerantly as a standalone candidate, so marker matching ignores
  surrounding userinfo, e.g. `file://Use\u0007rs@localhost/alice/proj/login.feature`,
  `file://h\u0007ome@localhost/alice/proj/login.feature`,
  `//Use\u0007rs@localhost/alice/proj/login.feature` and
  `file://alice@h\u0007ome@localhost/alice/proj/login.feature` ->
  `proj/login.feature` with `absolute: true`, parts `['proj','login.feature']`,
  and `file://Use\u0007rs@localhost/alice` -> `""` with `absolute: true`, parts
  `[]`) keeps its home-root meaning: a synthetic home segment is prepended after the
  dropped authority before the path tokens so segment skipping, dot/`..`
  resolution with home-root protection and drive/file + `mnt`+letter removal
  run first, then the home-pair rule drops adjacent home/homePrefix segments
  and the next surviving path segment as the user (`file://Use\u0007rs/../alice/proj/login.feature`,
  `file://Use\u0007rs/./alice/proj/login.feature`,
  `file://Use\u0007rs/C:/alice/proj/login.feature`,
  `file://Use\u0007rs/\u0007/alice/proj/login.feature` and
  `file://Use\u0007rs@localhost/../alice/proj/login.feature` -> `proj/login.feature`;
  `file://Use\u0007rs`, `file://Use\u0007rs/alice` and
  `file://Use\u0007rs@localhost/alice` -> `""`, parts `[]`), so
  `file://Use\u0007rs/share/proj/login.feature` over-drops `share` to
  `proj/login.feature` (privacy-first fail-closed, same class as the other
  over-drops); relative
  valid escapes/backslashes canonicalize and
  relative-form output (including scheme-like `http://host/path`) is not
  passed through the absolute leading-marker guard but remains idempotent;
  extracting `display-path` as a standalone package is out of S9 scope.

Concrete input -> expected `displayUri` examples (beyond the preserved cases
above):

| Input | Expected |
| --- | --- |
| `features/login.feature` | `features/login.feature` (relative; canonical text equals input) |
| `features/caf%C3%A9.feature` | `features/café.feature` (relative canonicalized; valid escape decoded) |
| `features/login%20x.feature` | `features/login x.feature` (relative canonicalized) |
| `features/%FF.feature` | `features/%FF.feature` (relative; invalid literal escape stable) |
| `home/<user>/proj/login.feature` | unchanged (relative; never de-homed) |
| `home/alice/\u0007proj/login.feature` | `home/alice/proj/login.feature` (relative with gap; no home removal) |
| `home/\u0007alice/./proj/../login.feature` | `home/alice/./proj/../login.feature` (relative; dots not resolved) |
| `C:Users/\u0007alice/proj/login.feature` | `C:Users/alice/proj/login.feature` (drive-relative; no drive removal) |
| `features/file:\u0007home/alice/proj/login.feature` | `features/file:home/alice/proj/login.feature` (relative; no file/home removal) |
| `features\login.feature` | `features/login.feature` (backslashes normalized) |
| `.\features\login.feature` | `./features/login.feature` |
| `features/\u001b[31m\u202e\u0007login.feature` | `features/login.feature` |
| `features/a%00b.feature` | `features/ab.feature` |
| `features/a\tb\nc.feature` | `features/abc.feature` (controls removed, not space-collapsed) |
| `features/a\uD800b.feature` | `features/ab.feature` (lone surrogate removed) |
| `file:///home/<user>/proj/login.feature` | `proj/login.feature` |
| `file:///home/<user>/proj/caf%C3%A9.feature` | `proj/café.feature` |
| `file:///home/<user>/proj/login%20x.feature` | `proj/login x.feature` |
| `file:///home/<user>/proj/%68ello.feature` | `proj/hello.feature` |
| `file:///home/<user>/proj/a%2Fb%5Cc.feature` | `a/b/c.feature` (after last-three; segments `proj,a,b,c` -> last three) |
| `file:///home/<user>/proj/%2525252Flogin.feature` | `proj/login.feature` |
| `file:///%2525252568ome/<user>/proj/login.feature` | `proj/login.feature` |
| `file://<user>%2540server/home/<user>/proj/login.feature` | `server/proj/login.feature` |
| `file://alice%5C%40localhost%5Chome%5Calice%5Cproj` | `proj` (authority fold; parts `['proj']`) |
| `file://alice%5C%40localhost%5Chome%5Calice%5Cproj%5Clogin.feature` | `proj/login.feature` |
| `file://alice%2F%40localhost%2Fhome%2Falice%2Fproj%2Flogin.feature` | `proj/login.feature` |
| `file://alice%2525252F%25252540localhost/home/alice/proj/login.feature` | `proj/login.feature` (multi-layer fixed point) |
| `file://alice%2525255C%25252540localhost%5Chome%5Calice%5Cproj%5Clogin.feature` | `proj/login.feature` (multi-layer fixed point) |
| `file://alice%2Fbob%40localhost/login.feature` | `login.feature` (split pre-`@` userinfo fold; host `localhost` dropped; `absolute: true`, parts `['login.feature']`) |
| `file://alice%2Fbob%40localhost/home/alice/proj/login.feature` | `proj/login.feature` (split pre-`@` userinfo fold; home pair removed; `absolute: true`, parts `['proj','login.feature']`) |
| `file://alice%5Cbob%5C%40localhost` | `""` (split pre-`@` userinfo fold across segments `0..2`; host `localhost` dropped; `absolute: true`, parts `[]`) |
| `file:///home/alice/proj/login%40x.feature` | `proj/login@x.feature` (ordinary path `@` preserved; not an authority delimiter) |
| `file:///home/alice/proj/@scope/pkg/login.feature` | `@scope/pkg/login.feature` (ordinary path `@scope` preserved) |
| `file://localhost%5Chome%5C<user>%5Cproj/login%40x.feature` | `proj/login@x.feature` (ordinary path `@` preserved after localhost drop; home marker before `@` skips fold) |
| `file://server/proj/login@x.feature` | `x.feature` (accepted privacy-first over-drop; `@` without an earlier home marker folds) |
| `file://localhost/@scope/pkg` | `scope/pkg` (accepted privacy-first over-drop) |
| `file:home/<user>` | `""` (`file:` scheme form is absolute/file; home pair removed) |
| `file:home/<user>/proj/login.feature` | `proj/login.feature` (`file:` scheme form is absolute/file) |
| `features/%4\u00071.feature` | `features/A.feature` (GAP inside `%HH` recognized and absorbed) |
| `features/%\u000741.feature` | `features/A.feature` (GAP after `%` recognized and absorbed) |
| `file:///home/<user>/proj/%C3%\u0007A9/login.feature` | `proj/é/login.feature` (GAP inside `%HH` absorbed across bytes) |
| `http://host/path` | `http://host/path` (relative fast path; scheme-like text preserved, not guard-stripped) |
| `a\u0007/b` | `a/b` (relative; no GAP-as-colon drive match; `absolute: false`, `parts: []`) |
| `a\u0007/Users/alice/proj/login.feature` | `a/Users/alice/proj/login.feature` (relative; `absolute: false`, `parts: []`) |
| `a\u001b[%3A\u0007/Users/alice/proj/login.feature` | `proj/login.feature` (CSI guard skips removed control; `absolute: true`, `parts: ['proj','login.feature']`) |
| `a\u001b[%3A\u001b[0m/Users/alice/proj/login.feature` | `proj/login.feature` (CSI guard skips removable escape span; `absolute: true`) |
| `\u001b[0f%69le:/home/<user>/proj/login.feature` | `proj/login.feature` (leading GAP retained; supplies swallowed `f`; `absolute: true`) |
| `file:///home/<user>/proj/%FFlogin.feature` | `proj/%FFlogin.feature` |
| `file:///home/<user>/proj/%C3%28.feature` | `proj/%C3(.feature` |
| `file:///home/<user>/proj/%E0%80%80login.feature` | `proj/%E0%80%80login.feature` |
| `file:///home/<user>/proj/%C3%07%A9/login.feature` | `proj/é/login.feature` (GAP absorbed across bytes) |
| `file:///home/<user>/proj/%C3%07%28.feature` | `proj/%C3(.feature` (invalid `%C3` literal, `%28` decodes) |
| `file:///home/<user>/proj/a\uD800login.feature` | `proj/alogin.feature` (lone surrogate removed) |
| `file:///home\u0007/<user>/proj/login.feature` | `proj/login.feature` (control inside marker joins) |
| `file:///ho\u001b[0me/<user>/proj/login.feature` | `proj/login.feature` (gap restores swallowed `m`) |
| `file:///h\u001b[0o\u001b[0m\u001b[0e/<user>/proj/login.feature` | `proj/login.feature` (chained gaps) |
| `file:///home\u001b]x/y\u0007alice/proj/login.feature` | `proj/login.feature` (hidden slash gap before user drops whole merged segment) |
| `file://Use\u0007rs/alice/proj/login.feature` | `proj/login.feature` (hidden authority `Users` home root; synthetic home pipeline drops `alice` as next surviving user segment; `absolute: true`, parts `['proj','login.feature']`) |
| `file://h\u0007ome/alice/proj/login.feature` | `proj/login.feature` (hidden authority `home` home root; synthetic home pipeline drops `alice` as next surviving user segment; `absolute: true`, parts `['proj','login.feature']`) |
| `//Use\u0007rs/alice/proj/login.feature` | `proj/login.feature` (UNC hidden authority home root; synthetic home pipeline drops `alice` as next surviving user segment; `absolute: true`, parts `['proj','login.feature']`) |
| `file://Use\u0007rs/share/proj/login.feature` | `proj/login.feature` (accepted privacy-first over-drop: `share` dropped as next surviving user segment after hidden `Users` home root; `absolute: true`, parts `['proj','login.feature']`) |
| `file://Use/rs\u0007@localhost/alice/proj/login.feature` | `proj/login.feature` (fold; joined segments `0..1` split at visible `@` into `Users` `GAP` and `localhost`; `Users` `GAP` matches at the part edge; synthetic home pipeline drops `alice`; `absolute: true`, parts `['proj','login.feature']`) |
| `file://alice@h\u0007ome/alice/proj/login.feature` | `proj/login.feature` (hidden host `home` after userinfo `@`; synthetic home pipeline drops `alice`; `absolute: true`, parts `['proj','login.feature']`) |
| `file://h\u0007ome/proj/login.feature` | `login.feature` (hidden authority `home` home root; `proj` dropped as next surviving user segment; `absolute: true`, parts `['login.feature']`) |
| `file://Use\u0007rs/../alice/proj/login.feature` | `proj/login.feature` (hidden `Users` home root protected from `..`; `alice` dropped as next surviving user segment; `absolute: true`, parts `['proj','login.feature']`) |
| `file://Use\u0007rs/./alice/proj/login.feature` | `proj/login.feature` (hidden `Users` home root; `.` skipped before user drop; `absolute: true`, parts `['proj','login.feature']`) |
| `file://Use\u0007rs/C:/alice/proj/login.feature` | `proj/login.feature` (hidden `Users` home root; drive `C:` removed before user drop; `absolute: true`, parts `['proj','login.feature']`) |
| `file://Use\u0007rs/\u0007/alice/proj/login.feature` | `proj/login.feature` (hidden `Users` home root; GAP-only segment skipped before user drop; `absolute: true`, parts `['proj','login.feature']`) |
| `file://Use\u0007rs/alice` | `""` (hidden `Users` home root; `alice` dropped as next surviving user segment; `absolute: true`, parts `[]`) |
| `file://Use\u0007rs` | `""` (hidden `Users` home root; no path tokens; `absolute: true`, parts `[]`) |
| `file://Use\u0007rs@localhost/alice/proj/login.feature` | `proj/login.feature` (hidden authority tokens split at visible `@`; `Users` part matches home marker; synthetic home pipeline drops `alice`; `absolute: true`, parts `['proj','login.feature']`) |
| `file://h\u0007ome@localhost/alice/proj/login.feature` | `proj/login.feature` (hidden authority tokens split at visible `@`; `home` part matches; synthetic home pipeline drops `alice`; `absolute: true`, parts `['proj','login.feature']`) |
| `//Use\u0007rs@localhost/alice/proj/login.feature` | `proj/login.feature` (UNC hidden authority tokens split at visible `@`; `Users` part matches; synthetic home pipeline drops `alice`; `absolute: true`, parts `['proj','login.feature']`) |
| `file://alice@h\u0007ome@localhost/alice/proj/login.feature` | `proj/login.feature` (authority tokens split at both visible `@`s; middle `home` part matches; synthetic home pipeline drops `alice`; `absolute: true`, parts `['proj','login.feature']`) |
| `file://Use\u0007rs@localhost/alice` | `""` (hidden authority tokens split at visible `@`; `Users` part matches; `alice` dropped as user; `absolute: true`, parts `[]`) |
| `file://Use\u0007rs@localhost/../alice/proj/login.feature` | `proj/login.feature` (hidden `Users` home root split at visible `@` protected from `..`; `alice` dropped as next surviving user segment; `absolute: true`, parts `['proj','login.feature']`) |
| `file://alice\u001b[0@localhost/home/<user>/proj/login.feature` | `proj/login.feature` (authority with gap dropped; CSI consumes `@` so no visible `@` boundary; authority tokens/host do not match a home marker; visible home pair removed) |
| `file://<user>\u001b[0@localhost/home/<user>/proj/login.feature` | `proj/login.feature` (authority with gap dropped; CSI consumes `@` so no visible `@` boundary; authority tokens/host do not match a home marker; visible home pair removed) |
| `a\u001b[%3A/Users/alice/proj/login.feature` | `proj/login.feature` (CSI colon guard; absolute true, parts `['proj','login.feature']`) |
| `a\u001b[%3A/home/alice/proj/login.feature` | `proj/login.feature` (CSI colon guard) |
| `a\u001b[0%3A/Users/alice/proj/login.feature` | `proj/login.feature` (CSI colon guard) |
| `a%1B[%3A/Users/alice/proj/login.feature` | `proj/login.feature` (encoded CSI colon guard) |
| `a%1B[%3A%5CUsers/alice/proj/login.feature` | `proj/login.feature` (encoded CSI colon/backslash guard) |
| `a\u001b[0C%3A/Users/alice/proj/login.feature` | `proj/login.feature` (gap-tolerant drive `a:`; absolute true) |
| `\u001b[0C%3A/Users/alice/proj/login.feature` | `proj/login.feature` (gap supplies drive letter `C`; absolute true) |
| `a\u001b[%3A%5CUsers%5Calice%5Cproj%5Clogin.feature` | `proj/login.feature` |
| `file:///home/<user>/proj/\u001b[31m\u202e\u0007login.feature` | `proj/login.feature` |
| `file:///home/<user>%1B%5D/proj/login.feature` | `""` (unterminated OSC consumes rest) |
| `file:///home/<user>%C2%9Dfoo/proj/login.feature` | `""` (C1 string consumes rest) |
| `//server/Users/<user>%1B%5D/proj/login.feature` | `server` |
| `file:///home/<user>%C2%90foo/proj/login.feature` | `""` (unterminated C1 DCS consumes rest) |
| `file:///home/<user>/proj/\u009b31mlogin.feature` | `proj/login.feature` |
| `file:///C:/Users./<user>/proj/login.feature` | `proj/login.feature` |
| `file:///C:/mnt/c/Users/<user>/proj/login.feature` | `proj/login.feature` (drive removed before mnt+letter) |
| `/C:/mnt/c/Users/<user>/proj/login.feature` | `proj/login.feature` |
| `//mnt/c/Users/<user>/proj/login.feature` | `proj/login.feature` |
| `file:/mnt/c/Users/<user>/proj/login.feature` | `proj/login.feature` |
| `file:///home/home/<user>/proj/login.feature` | `proj/login.feature` |
| `file:///home/<user>/../../<user>/proj/login.feature` | `proj/login.feature` (parent cannot cancel home root) |
| `file:///home/<user>/../..` | `""` (home root protected; only home remains) |
| `file:///a/b/../home/<user>/proj/login.feature` | `a/proj/login.feature` |
| `D%3A/data/Users/<user>/proj/login.feature` | `data/proj/login.feature` |
| `/mnt/c/Users/<user>/proj/login.feature` | `proj/login.feature` |
| `//server/share/Users/<user>/proj/login.feature` | `share/proj/login.feature` |
| `file://server/share/home/<user>/proj/login.feature` | `share/proj/login.feature` |
| `file://%6cocalhost/home/<user>/proj/login.feature` | `proj/login.feature` |
| `file:///home/<user>` | `""` |

**Migration note.** Absolute, `file:`, drive, UNC and authority display URIs
now emit canonical decoded visible text. Stored baseline URIs are re-normalised
through `displayUri` when read and compared, so old encoded URIs still match
when the rest of the identity agrees (a stored `uri` of
`proj/login%20x.feature` re-normalises to `proj/login x.feature` and matches a
current `proj/login x.feature`). Mismatches arise only where the stored
fallback `feature` field changed (for example stored
`proj/login%20x.feature` vs the current `proj/login x.feature`) or the old
stored display text, after re-normalisation, still differs from the current
display text (for example old `alice/proj/login.feature` vs current
`proj/login.feature`). Old baseline fallbacks may still render stale user-name
text until re-baselined with 0.9.0; there is no automatic migration.
Relative URIs whose canonical visible text equals the input remain
byte-identical; relative URIs with valid percent escapes, backslashes, controls
or edge whitespace are canonicalized (`features/caf%C3%A9.feature` ->
`features/café.feature`, `features/login%20x.feature` -> `features/login x
.feature`, `features\login.feature` -> `features/login.feature`) while never
being home/drive/file/dot-redacted, and `file:` scheme forms without a slash are
now absolute/file forms (`file:home/<user>` -> `""`;
`file:home/<user>/proj/login.feature` -> `proj/login.feature`). Raw model URIs,
attachment/log bodies and compatibility sidecar raw URIs are untouched. This
also changes displayed text for hostile control-bearing URIs (controls removed
rather than preserved; 0.9 already removes tab/LF/CR and other controls rather
than collapsing them to spaces), and intentionally changes unterminated 8-bit
C1 string handling as listed above. Accepted trade-offs are recorded in
`LIMITATIONS.md`/`AGENT-INTERFACE.md`: internal `GAP` is never emitted, leading
`GAP` tokens are retained for matching, stored baseline URIs are re-normalised
through `displayUri` when compared so old encoded baselines still match while
mismatches arise only where the fallback feature changed or the old stored
display text, after re-normalisation, still differs from the current display
text (old baseline fallbacks may still render stale user-name text until
re-baselined with 0.9.0; no automatic migration), unterminated 8-bit C1
strings consume the remainder, the
hidden-separator fold over-drops the merged segment, the encoded-separator
authority `@` fold drops pre-`@` userinfo across segments `0..k` when segment
`0` is non-empty and the first later `@`-bearing segment is `k` (ordinary path
`@` with empty segment `0` or after a home marker is preserved; `@` without an
earlier home marker may over-drop, e.g. `file://server/proj/login@x.feature` ->
`x.feature`, `file://localhost/@scope/pkg` -> `scope/pkg`), a hidden authority
home marker keeps its home-root meaning (visible `@` is a marker boundary:
split joined authority-region/host tokens on `@` and test each part
gap-tolerantly; synthetic home segment before the
path tokens; segment skipping, dot/`..` resolution with home-root protection
and drive/file removal run first, then the home-pair rule drops the next
surviving user segment), so `file://Use\u0007rs/../alice/proj/login.feature` ->
`proj/login.feature`, `file://Use\u0007rs@localhost/alice/proj/login.feature` ->
`proj/login.feature`, `file://Use\u0007rs` -> `""` and
`file://Use\u0007rs/share/proj/login.feature` -> `proj/login.feature`
(over-drops `share`), and relative-form
output (including scheme-like `http://host/path`) skips the absolute
leading-marker guard while staying idempotent; a standalone package extraction
is out of S9 scope.

#### 5.3.4 Performance, tests, bundles and docs

- **Test impact and rewrite plan:** `s9-revision-plan.md` inventories the
  rewritten S9 suite (622 non-perf tests across six files: 373 hardening, 141
  base, 33 UTF-8, 12 CLI, 7 public docs-pin and 56 edge-extra cases; 13 perf
  declarations expanding to 50 executed rows), classifies preserved privacy
  invariants versus obsolete raw-slice/four-pass/cache/internal-comment
  assertions, and lists the new test categories, integration surfaces, fixture
  additions and effort estimate. The revision keeps a strong adversarial
  privacy corpus (not dropping
  user-name leak classes) but rewrites expected display outputs to canonical
  decoded text and replaces all internal helper/source-comment pins with public
  behavior/example pins. Integration tests must cover the shared canonical
  result on summary `uri`, manifest failure row `uri`, CI locations
  (GitHub/generic/Markdown; Azure stays location-less), report display URI and
  copied failure URI, step-definition `source` labels (report
  `definitionSource` and summary step `source`), `--details` environment
  de-homing, `--index` Markdown body, and an encoded compat case (raw sidecar
  URI unchanged, report/summary display hardened), plus idempotence per surface.
  Old tasks/red history stay preserved; new tests record a fresh Red run.
- **Benchmarks:** fresh coverage-free child process per row, Node 22, 24 and
  26 evidence recorded in tasks (CI runs the check gate on Linux Node 22/24/26
  and Windows Node 22; perf rows must fit the CI check timeout budget and record
  measured headroom on both platforms); one warm-up + median of five for timed
  rows, cold single-call rows for 4 MB time/memory, GC settle and heap,
  arrayBuffers/external/RSS/retained ceilings with headroom. Cover: malformed
  `%` repeats (1/2/4/8 MB), nested `%25` chains and depth >=8 home/authority
  markers, escape repeats (CSI/OSC/DCS/APC/PM/SOS, BEL/ST/ESC-\ terminators,
  terminated/unterminated, 4 MB escape-heavy), mixed percent/control/escape
  token splits including many adjacent gaps in one segment, repeated `file:`/
  home/drive/authority markers and separators, overlong/invalid UTF-8
  (`%E0%80%80`, `%FF`, `%C3%28`, truncated bytes), and 4 MB single long-segment
  memory rows. Report declarations versus executed cases separately (13
  `it`/`it.each` declarations expanding to 50 executed rows), give every 4
  MB/memory row an explicit timeout, and use absolute ceilings with headroom
  plus calibrated 4x median scaling pairs (small medians 26–35 ms on the
  reference host with a `small * 12 + 20 ms` guard), never single-sample ratio
  guards under coverage; quadratic regressions must exceed the linear
  ceilings. Current 4 MB memory ceilings are 320 MiB peak heap and 448 MiB peak
  RSS (raised from 256/384 after the fixer measured 211.7 MiB worst peak heap
  and 285.7 MiB worst peak RSS; headroom 33.8%/36.2%, peak
  arrayBuffers/external 19.07 MiB under 96/128 MiB ceilings, retained heap
  9.0 MiB under 64 MiB). Remove or reuse the orphan
  `test/display-uri-timing-s9.ts` once `test/display-uri-s9.test.ts` drops its
  timing import (knip must stay clean) and keep `test/display-uri-perf-child-s9.ts`
  imported by the perf test.
- **Structure/bundle/parity:** implementation target roughly 400–700 readable
  lines in `src/display-path.ts` with separated pure functions/tables for
  percent decoding, terminal state machine and gap-aware redaction/path
  parsing; no giant single-letter legend, no raw offset maps, no new dependency
  or file surface. `src/display-path.ts` stays the only source module touched;
  no new source files are added. Keep `PathAnalysis` and its JSDoc unchanged so
  `dist/display-path.d.ts` remains byte-identical (`24047463…` in
  `test/fixtures/build/parity.json`); the single-module fixture stays 81 dist
  entries / 100 tarball entries / 74 declarations with manifest SHA-256
  `7df01059…`, and the unchanged default report hash is `d941cd76…`. If a
  declaration/JSDoc change is ever intended, it requires explicit user approval
  and one commit updating `scripts/update-build-parity.mjs` output
  (`test/fixtures/build/parity.json`) plus `EXPECTED_MANIFEST_SHA256`/hashes in
  `test/build-parity.test.ts`. Confirm the nine render-characterization fixture
  hashes (plus the outline-summary and two-run Trends hashes), the seven
  `summary-details` default summary pins and the two `cli-details` default JSON
  pins stay unchanged. Run an early bundle-size checkpoint after the core
  canonicalizer/redactor skeleton and again before review: bundles must shrink
  to fit existing ceilings `dist/cli.js` 479,500 B and `dist/index.js` 409,500 B
  from the 479,396/409,461 B R14 build (only 104/39 B headroom); compat ceilings
  18,715/306 B unchanged. If either ceiling is exceeded at any checkpoint, stop
  and record measured sizes for explicit user approval; never edit parity
  ceilings or `scripts/update-build-parity.mjs` silently. Add fixtures for the
  scoped authority fold plus ordinary path `@`, hidden authority home-marker
  roots (`file://Use\u0007rs/alice/proj/login.feature`,
  `file://h\u0007ome/alice/proj/login.feature`,
  `//Use\u0007rs/alice/proj/login.feature`,
  `file://Use/rs\u0007@localhost/alice/proj/login.feature`,
  `file://alice@h\u0007ome/alice/proj/login.feature`, `@`-boundary hidden
  authority roots `file://Use\u0007rs@localhost/alice/proj/login.feature`,
  `file://h\u0007ome@localhost/alice/proj/login.feature`,
  `//Use\u0007rs@localhost/alice/proj/login.feature`,
  `file://alice@h\u0007ome@localhost/alice/proj/login.feature` -> `proj/login.feature`
  and `file://Use\u0007rs@localhost/alice` -> `""`, over-drop
  `file://Use\u0007rs/share/proj/login.feature`, existing hidden-authority
  gaps unchanged), synthetic-home pipeline order
  (`file://Use\u0007rs/../alice/proj/login.feature`,
  `file://Use\u0007rs/./alice/proj/login.feature`,
  `file://Use\u0007rs/C:/alice/proj/login.feature`,
  `file://Use\u0007rs/\u0007/alice/proj/login.feature`,
  `file://Use\u0007rs@localhost/../alice/proj/login.feature` ->
  `proj/login.feature`, `absolute: true`, parts `['proj','login.feature']`;
  `file://Use\u0007rs`, `file://Use\u0007rs/alice` and
  `file://Use\u0007rs@localhost/alice` -> `""`,
  `absolute: true`, parts `[]`; `file://h\u0007ome/proj/login.feature` ->
  `login.feature`, parts `['login.feature']`), CSI-guard gap-transparent
  lookahead, WSL/drive order, relative-with-gaps (`a\u0007/b`,
  `a\u0007/Users/...`), gap absorption inside `%HH` (`%4\u00071` -> `A`,
  `%C3%\u0007A9` -> `é`, `%C3` GAP `%A9` -> `é`), split pre-`@` userinfo fold
  repros (`file://alice%2Fbob%40localhost/login.feature` -> `login.feature`,
  `file://alice%2Fbob%40localhost/home/alice/proj/login.feature` ->
  `proj/login.feature`, `file://alice%5Cbob%5C%40localhost` -> `""`, never
  `alice`/`bob`/`@localhost`), home-marker discriminator plus over-drop cases,
  leading-GAP matching (`\u001b[0C%3A/...`,
  `\u001b[0f%69le:/...`), concrete `file:home/<user>` forms, lone-surrogate,
  scheme-like relative fast path and surface cases, and close coverage to the
  configured 93/86/95/95 (statements/branches/functions/lines) thresholds.
- **Docs/pins to publish in the implementation slice:** update
  `docs/AGENT-INTERFACE.md` display-URI/migration paragraphs (including the
  line ~1643 "removed or collapsed" wording, relative-never-redaction and
  accepted trade-offs), `docs/LIMITATIONS.md` Display URI row (canonical rules,
  changed edge/C1 behavior, privacy-first hidden-separator over-drop and scoped
  encoded-separator authority-`@` fold (ordinary path `@` preserved), decoded
  relative escapes/backslashes, no four-pass residuals, accepted trade-offs,
  baseline re-baselining), `docs/ARCHITECTURE.md`
  display-path section, `docs/BACKLOG.md` B-067 resolution (~line 136) and
  decode-cap decision (~line 1638), `docs/CI.md` note that decoded display URIs
  may contain spaces/Unicode and GitHub `file=` workspace mapping is
  best-effort, and S20 `docs/CHANGELOG.md` migration notes. Both
  `LIMITATIONS.md` and `AGENT-INTERFACE.md` must state the planned wording:
  "Relative paths are never home/drive/file/dot-redacted; they are
  canonicalized/trimmed (controls/escapes stripped, backslashes normalized,
  valid percent escapes decoded, edge whitespace trimmed), and return
  byte-identical only when the canonical visible text equals the input", and
  list the accepted trade-offs (internal `GAP` never emitted and leading `GAP`
  retained for matching, decoded absolute output plus re-baseline, unterminated
  8-bit C1 consume-rest, hidden-separator over-drop, scoped encoded-separator
  authority-`@` fold across segments `0..k` with home-marker discriminator,
  ordinary path `@` preserved and over-drop cases such as
  `file://server/proj/login@x.feature` -> `x.feature` and
  `file://localhost/@scope/pkg` -> `scope/pkg`, hidden authority home-markers
  keeping home-root meaning via a synthetic home segment before the path tokens
  (visible `@` as a marker boundary: split joined authority-region/host tokens
  on `@` and test each part gap-tolerantly; segment skipping, dot/`..`
  resolution with home-root protection and
  drive/file removal run first, then the next surviving user segment is
  dropped) with `file://Use\u0007rs/../alice/proj/login.feature` ->
  `proj/login.feature`, `file://Use\u0007rs@localhost/alice/proj/login.feature` ->
  `proj/login.feature`, `file://Use\u0007rs` -> `""` and
  `file://Use\u0007rs/share/proj/login.feature` ->
  `proj/login.feature`, relative scheme-like outputs
  not guard-stripped). Run a whole-file
  doc-pin scan for stale terms ("four-pass", "raw slices", "five-pass residual",
  "removed or collapsed", old relative-escape byte-identity claims) while
  preserving S8 doc pins; replace `test/display-uri-docs-s9.test.ts` internal
  source/round pins with public contract/example pins (no `src/` comment reads,
  no helper names). Record the DROP-IN-VALIDATION host-row result in
  `docs/DROP-IN-VALIDATION.md` (host protocol 1440x900/390x844 screenshots; the
  engine/viewport matrix is the e2e browser gate). All other default outputs
  (`d941cd76…` default report hash), attachment/log/compat raw surfaces and
  S1–S8 behavior stay unchanged.

## 6. Verification, security tooling and client bug fixes (S10-S11, S21-S26)

Workflow policy from `openspec/specs/release`: every external action is a
40-hex commit with a matching `# vX.Y.Z` comment; Dependabot keeps pins
current; CI runs actionlint/zizmor with no unreasoned suppressions; checkouts
use `persist-credentials: false`; top-level permissions stay `contents: read`
(no workflow-level write permissions). `id-token: write` is scoped only to the
release publish job, the release attest job (S20/D11) and the Scorecard
analysis job (D8 public publishing); `attestations: write` (plus
`artifact-metadata: write` only if upstream-verified required for file
subjects) appears only in the release attest job; no `NPM_TOKEN` outside the
release publish job and no secrets in Scorecard or attest. New workflow tests
extend the scan to every `.github/workflows/*.yml`, not only
`ci.yml`/`release.yml`.

### 6.1 S10 — CodeQL advanced configuration (JS/TS + Actions)

**User decision and GitHub state.** GitHub CodeQL **default setup** was enabled
by the user (actions + javascript-typescript/typescript, configured 2026-12-19,
default query suite, weekly schedule managed by GitHub outside the repository
workflows). The user chose a custom **advanced configuration** workflow as
strong as possible for 0.9.0. Default setup and advanced configuration cannot
coexist: the user approved the admin API switch, `PATCH
/repos/Silasoa/tolkira/code-scanning/default-setup` with
`{"state":"not-configured"}` was executed, and `GET` verified `state:
not-configured` on 2026-12-22 (`updated_at: null`; previous language/action
fields retained). Advanced workflow run `50934069483` on `3e815ed` succeeded
(Analyze job 2m24s, SARIF uploaded); the prior run `50931169267` on `d712cdc`
failed SARIF processing while default setup was enabled. Open CodeQL alert
inventory (GitHub API, 2026-12-22 snapshot; 32 open CodeQL alerts at approval
time) separates inherited default-setup alerts #1/#3/#6 from advanced-run
alerts #7–#36 (created 2026-12-22T00:23:08Z by run `50934069483` on `3e815ed`,
`security-and-quality` suite). Separately, Scorecard SARIF uploads added 11
open Scorecard code-scanning alerts #37–#47 (created 2026-12-22T12:17:23Z:
BranchProtection, PinnedDependencies ×6, Fuzzing, Maintained, CodeReview,
CIIBestPractices); they are not CodeQL/B-097 findings. Inherited: #1 (SVG logo
regex ReDoS) was fixed by S7 (verified fixed 2026-12-20); #3 (`js/bad-tag-filter`,
security severity high, `inlineScriptHashes` end-tag regex in
`src/render/chunks.ts:32`) was fixed by S21's `src` change; #6 (`js/bad-tag-filter` at
`test/baseline-s4-helpers.ts:52`, created 2026-12-19) was fixed in S23's test
helper (not by S21's `src` change); #2/#4/#5 were dismissed test-only.
Advanced run: source #12/#13 (`js/file-system-race`, high,
`src/compat/options.ts:183`, `src/input/load.ts:152`) and scripts #7–#11
(`js/insecure-temporary-file` #7–#9 `scripts/bench-compare-contract.mjs:601/602/722`,
`js/file-system-race` #10–#11 `scripts/bench-compare.mjs:249`/`scripts/stress.mjs:328`)
were fixed in S23 (B-095/B-096); tests/fixtures #14–#36 (23 findings) were
handled in S23 (B-097: #14–#23/#34 test-code fixes and #6 test-helper fix
verified post-push, golden-fixture #24–#33/#35–#36 dismissed as `used in tests`
on 2026-12-22 and read back, follow-up #48–#50 fixed; see `s23-evidence.md`).
No upstream action SHA or version is
invented here; exact SHAs and version comments are verified against upstream
releases at implementation time.

Add `.github/workflows/codeql.yml` (name `CodeQL`):

- triggers: `push` to `main`, `pull_request` to `main` (never
  `pull_request_target`), a weekly `schedule`, `workflow_dispatch`. The weekly
  repository schedule is an explicit override of B-073's no-new-weekly-job
  preference (user wants strongest scanning); record the override in the slice
  gate record and S20 updates B-073.
- top-level `permissions: contents: read`; one analyze job with
  `permissions: contents: read, security-events: write, actions: read` (the
  `actions` language/analysis requires actions read; verify minimal set at
  implementation); no secrets, no `id-token`, no write token at workflow level;
  explicit timeout and concurrency (group by workflow/ref, cancel);
- languages `javascript-typescript` and `actions`; strongest supported built-in
  query suite: `security-and-quality` when supported by the verified CodeQL
  action version for those languages, otherwise `security-extended`; both
  languages use buildless extraction (the default `none`), and the
  combined-language job omits the explicit `build-mode` input because upstream
  `codeql-action` only supports that input for single-language-per-job
  workflows (verified at implementation);
- steps: pinned `actions/checkout` with `persist-credentials: false`; pinned
  `github/codeql-action/init` with the chosen languages/queries; pinned
  `github/codeql-action/analyze`; timeout. Exact SHAs/version comments verified
  upstream; no guessed pins;
- fork PRs get the read-only token and must not receive elevated secrets;
  verify GitHub's CodeQL upload behavior on a fork PR or document the accepted
  limitation;
- tests: workflow config test extensions assert trigger set, permissions
  (exact job/top-level), SHA pins/comments, checkout credentials, no
  `pull_request_target`, no secrets, timeout/concurrency, init/analyze
  languages/queries/actions; existing actionlint/zizmor CI job lints it. Docs:
  `CONTRIBUTING.md`/`docs/ARCHITECTURE.md`/`SECURITY.md` describe advanced
  configuration, the default-setup disable switch and verified disabled state,
  the B-073 schedule override and where alerts appear.
- CodeQL alert disposition (open inventory 2026-12-22 snapshot; 32 open CodeQL
  alerts, plus 11 separate Scorecard code-scanning alerts #37–#47):
  inherited default-setup #1 fixed in S7 (verified fixed 2026-12-20), #3 open
  until S21, #6 (`js/bad-tag-filter` at `test/baseline-s4-helpers.ts:52`,
  created 2026-12-19) open test-only scheduled for fix in S23 (not fixed by
  S21's `src` change), #2/#4/#5 dismissed test-only; advanced-run #7–#36 (run
  `50934069483` on `3e815ed`, `security-and-quality`) source #12/#13
  (`src/compat/options.ts:183`, `src/input/load.ts:152`) fixed in S23
  (B-095), scripts #7–#11 (`scripts/bench-compare-contract.mjs`,
  `scripts/bench-compare.mjs`, `scripts/stress.mjs`) fixed in S23 (B-096),
  tests/fixtures #14–#36 (23 findings) handled in S23 (B-097: #14–#23/#34
  test-code fixes, #6 test-helper fix, #24–#33/#35–#36 dismissed as `used in
  tests` on 2026-12-22 after post-push test-code fixes and verification and
  read back); no API dismissals were made in S10; S23 completed and verified
  2026-12-22 (see `s23-evidence.md`).

**Dependency and parser-based workflow tests.** Review rounds found YAML
bypasses in the hand-rolled line/regex workflow scanner, so the contract tests
use the standard `yaml` parser (`yaml@2.9.1`, exact devDependency, pure JS) via
`parseDocument` with strict options (`uniqueKeys: true`, `strict: true`, no
merge keys) and a YAML 1.2 AST. This is a devDependency only: no runtime
dependency or bundle change; the addition changes
`package.json`/`package-lock.json` and packed tarball metadata bytes/hash. The
S10 slice-wide docs update also changes packed `SECURITY.md` as a documented
docs change, so no other packed file content changes beyond the `package.json`
metadata and S10 docs. `test/workflow-config-helpers.ts`
owns the parser-based workflow analysis: AST traversal, fail-closed rejection of
anchors/aliases/tags/merge keys/directives/multi-document files/flow-style
collections/explicit mapping keys (structural source-token/CST check via
`keepSourceTokens`)/duplicate keys and invalid YAML with line
locations, plus the pin, checkout-credential, permission-scope, secret-scope,
trigger, timeout and concurrency policy checks. `test/workflow-config.test.ts`
keeps the workflow contract assertions and regression fixtures; plain scalars
with shell braces/brackets now parse and pass, while decoded escaped or
multiline scalar text is still scanned for hidden secrets and policy
violations.

### 6.2 S11 - OpenSSF Scorecard workflow (publishes results; no weekly cron)

User decision D8 (2026-12-19): publish Scorecard results publicly
(`publish_results: true`) with `id-token: write` for the OpenSSF Scorecard
API/badge, while keeping the no-new-weekly-repository-cron preference (B-073),
push-to-main + `workflow_dispatch` triggers and deferred dependency-review.
Add `.github/workflows/scorecard.yml`:

- triggers: `push` to `main` and `workflow_dispatch` only; no `schedule` (no
  new repository weekly cron, honouring B-073; the CodeQL weekly schedule
  remains the only B-073 override). Triggers remain as chosen unless upstream
  publishing requirements force a change; verify and record that evidence
  before altering them or adding a weekly cron/B-073 override;
- **Before pinning tests or action SHAs**, verify exact upstream publishing
  requirements from official Scorecard docs/action metadata and record the
  evidence in slice notes: required top-level permissions/restrictions (no
  workflow-level write permissions or env/defaults; exact top-level
  `contents: read` or stricter set), exact job permissions (including whether
  `actions: read` is required alongside `contents: read`,
  `security-events: write` and job-scoped `id-token: write`), trigger
  restrictions (`push` to default branch; `workflow_dispatch` experimental),
  approved action allowlist, Ubuntu hosted runner and no job
  env/defaults/containers/services. Do not guess pins; reconcile any
  difference in docs/design before pinning tests/SHAs;
- job shape after that verification (current expectation): top-level read-only
  permissions; single Ubuntu-hosted Scorecard analysis job with the verified
  least-privilege permission set (`contents: read`, `security-events: write`
  and job-scoped `id-token: write`; `actions: read` only if verified required);
  only that job may have `id-token: write`, and no
  secrets/`pull_request_target`/`NPM_TOKEN` are used; timeout and concurrency
  stay set;
- steps: pinned checkout with `persist-credentials: false`; pinned
  `ossf/scorecard-action` with `results_file: results.sarif`,
  `results_format: sarif`, `publish_results: true`; verify upstream
  `fail_on_publish_error` behavior, document it and keep Scorecard findings
  from failing CI by themselves; pinned `github/codeql-action/upload-sarif`
  with that file; exact SHAs/comments verified at implementation (no guessed
  pins);
- public visibility/docs: `publish_results: true` documents public Scorecard
  API/badge publication (enabling the badge/viewer); make no claim about
  replacing any upstream scan. Document that results are public, add the README
  badge/comments as appropriate with S12/S20 docs, update
  `SECURITY.md`/`ARCHITECTURE.md`/`CONTRIBUTING.md` and S20 backlog (B-073
  records CodeQL weekly override and Scorecard public publishing with no new
  weekly cron);
- expected finding: Branch-Protection will be reported because `main` is
  currently unprotected (the release-tags ruleset exists); this is a repository
  setting, not a code defect, and this change does not alter branch
  protection/rulesets. Record the expected finding in the slice gate record and
  docs; do not fail CI on Scorecard findings by itself;
- tests: workflow test contract as CodeQL plus no `schedule` trigger,
  `publish_results: true`, `id-token: write` only on the Scorecard job,
  upload-sarif wiring, no secrets, and the upstream publishing workflow
  restrictions as verified and recorded (top-level read-only/no env/defaults,
  Ubuntu runner, approved actions, no job env/defaults/containers/services);
  contract tests enforce the approved action-name allowlist, 40-hex SHA pins
  and `# vX.Y.Z` version comments generically (Dependabot-style SHA/comment
  updates keep passing; verified current pins stay in the workflow and
  `s11-upstream-evidence.md`); actionlint/zizmor must pass on the publishing
  workflow without unreasoned suppressions; verify their handling of
  `publish_results`/OIDC permissions during implementation.
- **Test-file trigger:** the Scorecard contract suite adds ~1,950 lines to
  `test/workflow-config.test.ts`. The next workflow-test addition splits the
  Scorecard suite into its own test file (for example
  `test/scorecard-workflow.test.ts`) and keeps shared scanner helpers in
  `test/workflow-config-helpers.ts`; do not grow the shared test file further.
  S20's release-attestation workflow tests trigger this split.
- **Scorecard code-scanning alerts:** Scorecard SARIF uploads added 11 open
  Scorecard code-scanning alerts #37–#47 (created 2026-12-22T12:17:23Z:
  BranchProtection, PinnedDependencies ×6, Fuzzing, Maintained, CodeReview,
  CIIBestPractices); they are Scorecard findings, not CodeQL/B-097 findings and
  not addressed by S23. S20-B documents Signed-Releases accurately: upstream `releasesAreSigned`
  `signatureExtensions` already includes `.sigstore.json`, whereas
  `releasesHaveProvenance` looks for `.intoto.jsonl`; `Signed-Releases` scores
  over the last five releases with assets (and immutable releases score like
  provenance), so improvement is still gradual over the last five releases
  because older unsigned releases stay in the window until displaced.

### 6.3 Dependency-review-action

Deferred by D8 (user, 2026-12-19): no approved licence policy, severity
threshold or diff policy exists; a generic default can produce arbitrary
failures or noise and needs a new workflow/permission decision. Revisit
trigger: user specifies allowed/denied licences and `fail-on-severity`; then
add a PR-only workflow using a pinned SHA, `contents: read` (no PR write unless
a summary comment is explicitly wanted), `pull_request` only, fork-safe
permissions, and workflow contract tests.

### 6.4 S21 — HTML-compliant inline-script hashing (CodeQL alert #3)

`inlineScriptHashes` currently uses a regex that only recognizes the literal
`</script>` end tag (CodeQL alert `js/bad-tag-filter`). Replace the regex scan
with a linear-time, backtracking-free tag scanner that matches HTML parsing:

- start tag: case-insensitive `<script` followed by whitespace, `/` or `>`;
  parse attributes up to the unquoted `>` while respecting single/double quoted
  attribute values (including `>` inside quotes); read the `type` attribute
  case-insensitively and keep the existing skip rule for non-JS types;
- end tag: case-insensitive `</script` followed by whitespace, `/` or `>`
  (then scan to the closing `>`), so `</script >`, `</script foo>`,
  `</script/>` and `</SCRIPT>` all close the element at the HTML-compliant
  position, while `</scriptx>` does not;
- content is the exact inner text before the end tag and is hashed with
  SHA-256; dedupe and document-order output stay unchanged; no `<script>` text
  inside content can re-open scanning before the first valid end tag;
- existing generated reports already end scripts with `</script>`, so CSP
  hashes/meta bytes stay byte-identical; static reports remain `script-src
  'none'`. Regression tests cover the end-tag forms, near-miss `</scriptx>`,
  quoted `>` attributes, later script after content, non-JS type skipping and
  linear/bounded scanning; inherited default-setup alert #6
  (`test/baseline-s4-helpers.ts:52`) is test-only and was not fixed by S21's
  `src` change (fixed in S23's test helper; tracked in B-097); #2/#4/#5 remain
  dismissed test-only findings; advanced-run alerts #7–#36 were handled in S23
  (B-095–B-097; completed 2026-12-22).
- S21 is a small slice executed before S20 release prep; review set SCR CR DAR
  STR SEC; no host-row requirement (pure internal hash helper, no rendered
  output change for valid reports).
- Implementation note (2026-12-22): the readable candidate restores the
  pre-S21 renderer/helpers/names/comments and replaces only
  `inlineScriptHashes` with the linear ASCII-whitespace scanner (`SPACE =
  /[\t\n\f\r ]/`, `BOUNDARY = /[\t\n\f\r />]/`); the 2026-12-22 user-approved
  S21 budget decision raised the 0.9.0 ceilings to `dist/cli.js` 481,500 B and
  `dist/index.js` 411,000 B (the readable scanner measured 480,752/410,807 B
  before the S22 fixes against the old 479,500/409,500 B ceilings; compat
  stays 18,715/306 B; `preChangeBytes` stay 423,054/370,611 B); the built
  headroom is 653/98 B and the 2026-12-20 market comparison found no peer with
  an equal feature list and Tolkira remains the smallest feature-rich
  single-file report on the tested fixtures; S20 re-baselines final sizes.

### 6.5 S22 — Parser property/fuzz tests with fast-check (before S20)

- **Dependencies and lock impact.** Exact devDependencies
  `fast-check: "4.11.1"` and `@fast-check/vitest: "0.6.2"` (verified
  2026-12-22: both versions exist; `@fast-check/vitest` 0.6.2 peers
  `vitest: "^4.1.0 || ^5.0.0"`, compatible with the pinned `vitest` 5.1.2, and
  accepts `fast-check ^4.10.3`; `fast-check` 4.11.1 depends on
  `pure-rand ^8.0.0` and declares Node `>=12.17.0`. npm latest `fast-check` is
  5.0.1, but the recorded B-073 4.11 line is kept; do not switch majors
  silently). Dev-only: no runtime dependency, no bundle change, no
  export/declaration change; `package-lock.json` and packed tarball metadata
  change (100 entries unchanged); `THIRD-PARTY-NOTICES.md` covers bundled
  runtime components only and stays unchanged (verify in `package:check`).
  Verify `npm audit` and `package:check`.
- **Scope of parsers.** Test the four advertised input parsers directly:
  `parseLegacyJson`/`parseLegacyValue` (`src/input/legacy.ts`), `parseMessages`
  (`src/input/messages.ts`), `parseJUnitXml` (`src/input/junit.ts`) and
  `parsePlaywrightJson` (`src/input/playwright.ts`). Detection (`detectInput`)
  can be covered indirectly or as a small pure add-on; no new parser or
  production dependency is introduced.
- **Test shape.** One focused test file (for example
  `test/parser-properties-s22.test.ts`) using `@fast-check/vitest` `test.prop`
  or `fc.assert(fc.property(...))`; optionally one bounded test helper in the
  same file. Generators are bounded (`maxDepth`/`maxLength`, small collections);
  strings include Unicode, controls, lone surrogates and BOM; XML includes
  entities/CDATA/comments/PI/DOCTYPE; Playwright objects include config/stats/
  suites/specs/tests/results/steps/errors/attachments with inline bodies only
  (no `path` attachment reads) and fixed `source`/`idPrefix`/`allowedRoots: []`.
  Properties assert: returns documented array/object shape or throws ordinary
  `Error` with the adapter prefix (including existing intentional `TypeError`
  cases); never hangs/crashes; output shape minimal validity; determinism
  (deep-equal repeated result) for pure inputs; `parseLegacyValue` /
  `parsePlaywrightJson` do not mutate a supplied plain object (optional check
  if generator makes it useful).
- **Determinism and CI budget.** Fix a seed per property (for example
  `20261222`), explicit `numRuns` (estimate: legacy 150, Messages 100, JUnit
  80, Playwright 60; trim `numRuns`/generator bounds if needed, never remove
  property classes), and per-test timeout (for example 15–20 s). Target added
  wall-clock ≤10 s for the whole property file under local coverage and CI's
  `npm run check` (Linux Node 22/24/26 + Windows Node 22); measure and record
  in `red-run-s22.md`/tasks. Use no child processes, network, real fixture
  writes or unbounded random loops in properties.
- **Real-bug loop.** A failing property is kept as the Red signal; the
  implementer fixes the production parser bug in that cycle or the next
  TDD-Red/implement cycle, adds a narrowed deterministic regression/fixture
  (for example `test/fixtures/...` or parser test), and re-runs the property.
  Never lower `numRuns`, skip a generator class or delete a failing property to
  make CI green. If the bug is in `src/input/playwright.ts` (shared with S13),
  coordinate and sequence the fix with S13 rather than editing the file
  concurrently; S22 owns the property test file, not the shared parser file.
  If a fix changes valid-input behavior or default bytes, record
  it explicitly (spec/design/changelog in S20) and run/record the affected
  input-adapter host rows or an approved exception.
- **Verification and review.** Run focused property suite, `npm run check`
  (including coverage/lint/typecheck/knip/format/build), `npm run package:check`
  (100 entries; tarball metadata changed), `npm run hygiene`,
  `openspec validate ci-gate-agent-model --strict`; confirm bundles and default
  report hash unchanged. Review set: SCR, CR, DAR, STR, SEC (new devDependency
  + input parsing); PCA advisory (bounded CI cost; required if a bug fix
  changes parser hot-path code). No host rows for test-only changes.
- **Docs/backlog.** Update `docs/BACKLOG.md` B-073 (property tests now in 0.9.0
  S22, four parsers including Playwright; not post-release/separate change),
  `CONTRIBUTING.md`/`docs/ARCHITECTURE.md` only if a command or test-map note
  is needed, and S20 changelog test-section mention. Record evidence in
  `openspec/changes/ci-gate-agent-model/red-run-s22.md`.

### 6.6 S23 — CodeQL security pass and test hygiene (before S20)

**Alert triage and dispositions (GitHub API, 2026-12-22 snapshot; 32 open
CodeQL alerts; separate 11 open Scorecard code-scanning alerts #37–#47 are out
of scope):**

| Alert(s) | Rule / severity | File:line | Disposition |
| --- | --- | --- | --- |
| #12, #13 | `js/file-system-race` (high) | `src/compat/options.ts:183`, `src/input/load.ts:152` | **Fix in S23** (B-095): one non-blocking open, `handle.stat()`, bounded handle read, close in finally; preserve bytes, error prefixes/`Unsupported input`/cap/warning behavior and tests. |
| #7–#9 | `js/insecure-temporary-file` (high) | `scripts/bench-compare-contract.mjs:601,602,722` | **Fix in S23** (B-096): exclusive creation (`wx`, mode `0o600`) after symlink-safe cleanup, or `mkdtemp`; keep fixture/runner paths deterministic and rerunnable; add tests. |
| #10 | `js/file-system-race` (high) | `scripts/bench-compare.mjs:249` | **Fix in S23**: serve files through one opened handle (`handle.stat()` directory check/index open, handle read, close); no module `stat` → `readFile` pair. |
| #11 | `js/file-system-race` (high) | `scripts/stress.mjs:328` | **Fix in S23**: read output once through a handle/buffer and derive `htmlBytes` from it; remove the `stat` before `readFile`; probe `node scripts/stress.mjs 100` after build. |
| #14–#23 | `js/file-system-race` (high) | `test/cli-baseline.test.ts:112`, `test/cli-index.test.ts:926`, `test/compat-cjs.test.ts:298,304`, `test/history-revision-s6.test.ts:381,401`, `test/history.test.ts:533,590,635,852` | **Fix in S23** (test-only): read bytes/stat through one handle-based snapshot helper (or one read for #16/#17); no fixture/output changes; keep assertions (`mtime`, bytes, mode `0600`, bundle source pins). |
| #34 | `js/useless-assignment-to-property` (warning) | `test/e2e/parity-metadata.spec.ts:208` | **Fix in S23**: keep the `#010203` fallback without an always-overwritten write (`context.fillStyle = '#010203'; if (value !== '#010203') context.fillStyle = value;`) or equivalent; same canvas semantics. |
| #6 | `js/bad-tag-filter` (high) | `test/baseline-s4-helpers.ts:52` | **Fix in S23**: replace the test helper regex with the same HTML-compliant linear script/end-tag scanner class as S21 (`</script >`, `</script foo>`, `</script/>`, `</SCRIPT>`, `</scriptx>` near-miss) plus tests; not dismissed. |
| #24–#33, #35–#36 | `js/use-before-declaration` (#24–#27), `js/useless-assignment-to-local` (#28–#33), `js/automatic-semicolon-insertion` (#35–#36) | `test/fixtures/render-golden/minimal.html:10,12`, `attachments-presentation.html:41,43` | **User-approved 2026-12-22; executed in S23 on 2026-12-22 after post-push fixes/verification**: the 12 golden-fixture alerts were dismissed as `used in tests` with per-alert dispositions recorded and each alert read back; do not edit golden HTML (byte-identity contract); no CodeQL settings/paths-ignore changes. |

Notes:

- `#3` is S21 (`src/render/chunks.ts`), not S23; `#2/#4/#5` were already
  dismissed test-only. `#34` falls in the `#24`–`#36` number range but is the
  only test-code warning outside fixtures; fix it rather than dismiss it.
- **API dismissal gate:** the user approved on 2026-12-22 dismissing the 12
  golden-fixture alerts (#24–#33/#35–#36) as `used in tests` with comment
  `Static render-golden HTML fixture containing the report's embedded client
  script; not shipped product code.` Executed in S23 on 2026-12-22 only after
  #14–#23/#34 and #6 were fixed and verified post-push; each alert state was
  verified via read-only API and every disposition recorded in
  `docs/BACKLOG.md` B-097 and the S23 evidence. No repository settings or
  `paths-ignore` changes. (#6 was fixed in the helper rather than dismissed;
  any other dismissal would need its own explicit approval.)
- Expect source/script/test fixes to resolve alerts automatically only after
  the S23 commits are pushed and CodeQL runs on `main`; verify with read-only
  alert queries before marking B-095/B-096/B-097 resolved. Do not claim fixed
  from local tests alone. Scorecard alerts #37–#47 are out of B-097 scope.

**B-095 concrete handle approach (consistent with S7/sidecar):**

- `src/input/load.ts` (`loadResolvedInputs`): replace `stat(input.file)` +
  `readFile(input.file, 'utf8')` with a module-local helper (or shared
  existing leaf if it avoids bundle growth):
  1. `open(input.file, constants.O_RDONLY | constants.O_NONBLOCK)` (undefined
     `O_NONBLOCK` on Windows behaves as `O_RDONLY`; Node bitwise coerce);
  2. `const info = await handle.stat()`; if `!info.isFile()` throw existing
     `Unsupported input: ${input.file}` (directory/FIFO/device after open);
     if `info.size > MAX_TOTAL_INPUT_BYTES` throw existing `INPUT_CAP_ERROR`;
  3. allocate bounded `Buffer` for `info.size` bytes (at most 100 MB) and loop
     `handle.read(buffer, offset, size - offset, offset)` until `size` bytes or
     EOF (same bounded read shape as `readCappedText`); decode
     `buffer.toString('utf8', 0, offset)` (lossy UTF-8 matches `readFile`);
     do not strip BOM here (detect/parsers keep their BOM behavior); close in
     `finally`;
  4. keep the existing order: hash content, duplicate-content explicit
     validation branch, `detectInput`, skip before `addInputBytes`, parse,
     `bytes: info.size`, total cap; preserve existing error
     prefixes/`Unsupported input`/cap behavior and CLI outputs. Raw Node
     syscall wording is not pinned: an open failure detail may say `open`
     instead of `stat` for a vanished resolved path.
  - Use `open` not path `stat`/`readFile`; a handle-based read cannot be
    flagged by the path check/use rule. For non-blocking FIFO/device safety,
    verify POSIX FIFO skip/probe on Windows.
- `src/compat/options.ts` (`resolveInputs` with `ignoreBadJsonFile`): same
  module-local handle helper: open non-blocking, `handle.stat()`; non-regular or
  open failure → existing `skipped invalid JSON file ${file}: ${detail}`
  warning; `info.size > MAX_TOTAL_INPUT_BYTES` → existing oversized warning;
  `addInputBytes` before read/parse in the same position (total-cap throw
  propagates, accounting of invalid files stays the same); bounded handle read
  + `stripBom` + `JSON.parse`; parse/type failure → existing warning; close in
  `finally`. Preserve exact warning format and valid file selection.
- **Option to reduce bundle growth:** `src/sidecar.ts` `readCappedText` is
  already in both cli/index bundles and has the open/fstat/bounded-read/close
  logic. Extending it with a no-BOM/decode option and a size sink would avoid
  duplicating logic, but changes `dist/sidecar.d.ts` + the declaration manifest
  pin (intentional re-pin) and must be checked for compat-bundle size; choose
  the smallest safe diff after measuring both. Do not add a new `src` module
  (would change dist/tarball entries). Do not silently change bundle ceilings.
- **Bundle risk note:** at HEAD the current builds are `dist/cli.js` 479,370 B
  (ceiling 479,500 B; headroom 130 B), `dist/index.js` 409,435 B (ceiling
  409,500 B; headroom 65 B) and `dist/compat/cucumber-html-reporter.js` 18,367 B
  (ceiling 18,715 B; headroom 348 B). B-095 touches code bundled in cli, index
  and compat; measure early, prefer reuse/compaction first, and stop for
  explicit user approval if a ceiling is exceeded. Never edit ceilings/parity
  silently.
- **Focused tests:** normal files/bytes, exact 100 MB accepted and +1 rejected,
  directory/FIFO/device non-regular rejection (POSIX FIFO test skip on Windows),
  bounded growth behavior, duplicate content/BOM/CLI errors unchanged; compat
  valid/malformed/non-feature/oversized/non-regular/total-cap cases and exact
  warning strings; optional spy asserting no module `readFile` path call. Error
  assertions pin prefixes, `Unsupported input`, cap and warning behavior, not
  raw Node syscall wording (open failure detail may change `stat` to `open` for
  a vanished resolved path). Note
  `test/input-resolve-scan.test.ts` mocks `node:fs/promises` `readFile` and
  asserts not called; keep/update tests to the handle behavior rather than
  weakening them.
- **Review/PCA:** input loader and compat scan touch large-input/path handling;
  run PCA (memory/bounds/bundle-size evidence) plus SCR/CR/DAR/STR/SEC.

**B-096 script approach:**

- `scripts/bench-compare-contract.mjs`: add a small injectable exclusive-write
  helper: remove an existing target (`rm(file, { force: true })` removes a
  stale symlink itself, not its target), then `open(file, 'wx', 0o600)` and
  write through the handle, close in `finally`. Use it for the two fixtures
  (`messages.ndjson`, `legacy.json`) and runner scripts (`formatter.mjs`,
  `reporter.cjs`, `multiple.mjs`). Keeps deterministic paths and rerun behavior;
  no predictable write/no-follow; query-safe secure mode. Alternative:
  `mkdtemp` unique subdirectories (must thread returned paths through
  `bench-compare.mjs` and dispose old files); exclusive helper is smaller.
  Keep injectable deps/tests and add `test/bench-compare.test.ts` checks for
  deterministic bytes/hashes, rerun overwrite, symlink target untouched (guarded
  on hosts without symlinks), POSIX mode `0600`.
- `scripts/bench-compare.mjs` (`serve`): replace `stat(file)` → `readFile(file)`
  with one `open` handle: `handle.stat()`; if directory, close and open
  `index.html`; read via `handle.readFile()` and close in `finally`; existing
  containment/MIME/404 behavior stays. Probe with a local report/static server
  request.
- `scripts/stress.mjs`: read `output` once via one handle/buffer after the CLI
  succeeds; derive `htmlBytes` from buffer byte length (or `handle.stat` on the
  same handle) and remove the separate `stat(output)` before `readFile`; keep
  budgets/output exact; smoke probe `node scripts/stress.mjs 100` after build.
- No published/runtime change; no host rows for scripts alone.

**Test hygiene (B-085/086/087/090) and test alerts:**

- **B-085:** `readError` (`src/history.ts`) uses
  `new Error(\`Cannot read history file ${oneLine(file)}: ${oneLine(detail)}\`)`;
  add a regression with control characters/newline in the path showing
  flattened spaces; the `storedSchema` catch I/O detail (same class in
  `Cannot write history file ...`, reachable on open failure) is also flattened
  via `oneLine(detail)`, with a write-peek regression; do not change other
  messages or validation reasons.
- **B-086 (reconciled):** the existing
  `test/history-window.test.ts:486-503` row already pins the accepted exact
  `HISTORY_MAX_BYTES` (1,048,576) side and the rejected +1 side. Reconcile
  B-086 against that existing row in S23 (verify it stays intact and record the
  disposition); do not add a duplicate accepted-at-cap row to
  `test/history.test.ts` (STR decides only if a real gap is found).
- **B-087:** new test-only helper (for example `test/fs-probes.ts`) exports
  `symlinkSupported(type: 'file' | 'dir')` (sync, exact existing semantics),
  `directoryLinksSupported()` (junction on win32, dir elsewhere, exact existing
  semantics), `tryFileSymlink`/`tryDirectorySymlink` (async, catches only
  `EPERM`/`EACCES` and returns false; rethrows other errors). Hoist:
  `test/baseline-reader.test.ts`, `test/sidecar-reader.test.ts`,
  `test/path-identity.test.ts` (makeFileLink), `test/cli-output-scan.test.ts`,
  `test/compat.test.ts`, `test/cli-plan-paths.test.ts` (two inline silent
  probes), plus the sixth duplicate in `test/logo-bounded-read-s7.test.ts:87`.
  Preserve each suite's skip condition (no weakening; same hosts skipped).
  Record remaining unrelated probe copies as a backlog trigger if not hoisted.
- **B-090:** in `test/path-identity.test.ts`, use the repo's passthrough
  `vi.mock(..., async (importOriginal) => ...)` wrapper (not `vi.spyOn` on an
  ESM namespace, which fails under Vitest 5.1.2) around actual `node:fs`
  `realpathSync` (preserve and spy `realpathSync.native` because path-identity
  tests exercise `existingRealPath`) and `node:fs/promises` `realpath`/`stat`
  (not the `../src/path-identity.js` module under test); clear the call counts
  around an `isContained` call and assert zero calls (including
  `realpathSync.native`), while keeping all existing table rows and structure
  tests.
- **B-097 test fixes:** add a handle-based read snapshot helper
  (`open` → `handle.stat()` + `handle.readFile()` / read buffer, close) for
  #14–#23; #16/#17 can read once and use `Buffer.byteLength`/string source;
  #15 can use one open handle for mode + bytes; #34 conditional `fillStyle`;
  #6 replace regex with a linear HTML-compliant script end-tag scanner and
  tests (`</script >`, attributes, `/`, case, `</scriptx>` near-miss, quoted
  `>`), keeping `scriptBlocks`/`javascriptScripts` outputs identical for
  generated reports. Never modify `test/fixtures/render-golden/*.html`.
  API dismissal list: #24–#33 and #35–#36 (12 fixture alerts) user-approved
  2026-12-22, executed in S23 on 2026-12-22 after test-code fixes and
  verification and read back; #34 fixed; no settings changes.

**One slice with sub-commits vs split:** keep **one S23 slice with
sub-commits** (recommended): the pieces are small, share the "CodeQL/security
+ test hygiene before S20" contract, and can be reviewed with one blind review
batch; sub-commits keep logic separate: (1) Red tests/evidence
(`red-run-s23.md`), (2) B-095 source handle reads + bundle evidence, (3) B-096
scripts + tests/probes, (4) B-085/086/087/090 test hygiene + B-097 test-code
fixes, (5) docs/backlog/alert dispositions after approval. Split only if the
B-095 bundle ceiling needs a user decision or dismissal execution stalls after
test-code fixes/verification;
scripts/test-only sub-commits can land independently.

**Verification and review:** focused tests, full gate (`hygiene`, `check`,
`package:check`, `test:e2e` where applicable), strict OpenSpec validation, host
rows 1–5 for input-loader/compat behavior (or written approved exception)
recorded in `docs/DROP-IN-VALIDATION.md`; review set SCR, CR, DAR, STR, SEC,
PCA (source read path/bundle); commit S23 sub-commits referencing #38. Verify
CodeQL alerts post-push before marking B-095/B-096/B-097 resolved; workers do
not close issues.

### 6.7 S24 — Incident panel follows active filters (client-only bug fix, after S14, before S20)

**Source and root cause (user report, 2026-12-22):** deselecting the `Failed`
status filter hides failed scenario rows, but the server-rendered "What
happened" incident panel (`#incident`) stays visible. Root cause verified in
`src/render/report-client.ts`: `apply()` hides `[data-triage]` and
`[data-sources]` when query/tag/hidden filters are active but never hides
`#incident`; search, tag, status-chip and failed-only preset filters can
likewise leave `#incident` visible when its scenario row is hidden.

**Sequence and ownership:** S14 landed on 2026-12-22 at `be8ae5c`; S24 runs
after S14 and before S20, and S25 runs after S24 (no parallel S24/S25). S24
owns `src/render/report-client.ts`, generated `src/render/client-bundle.ts`,
`test/e2e/incident.spec.ts` (including rewriting its two old filter tests),
its e2e/unit tests, the stale English catalog descriptions in
`src/i18n/locales/en.json` for `client.empty`/`report.noMatches` (messages and
catalogs unchanged), docs (`DESIGN.md`, `GLOSSARY.md`, `docs/ARCHITECTURE.md`,
`docs/I18N.md`, `docs/BACKLOG.md`, `docs/DROP-IN-VALIDATION.md`) and the
intentional pin/parity updates. Shared files listed under S25 are sequential
S24-then-S25 ownership; no S24/S25 work runs in parallel. S24's contract
addition PASSed PIR + DXR re-review on 2026-12-22 (PIR on `529e357`, DXR on
`2beeba1`).

**Scope and behavior:**

- Small client-only fix in `report-client.ts` `apply()`. No server markup
  change: locate the incident scenario row through its existing
  `a[href="#incident"]` row link inside `[data-scenario]` (rendered by
  `scenarios.ts` only for the incident row; the triage link is outside scenario
  rows) and toggle `#incident.hidden` from whether that row is visible after
  the scenario loop. A minimal data attribute is a fallback only if link lookup
  proves ambiguous; none is expected, so no new selector/constant is needed.
  If the panel or row is absent (all passed, run-level hook failure, static),
  the code is a no-op.
- Hide `#incident` whenever its scenario row is hidden by a search query (text
  or tag-expression), tag filter, status chip(s), failed-only preset, combined
  filters or URL-restored state; show it again when the row is visible. No
  filter active leaves the server-rendered panel visible (and `apply()` is not
  called on an unfiltered load). Static reports emit no client script/toolbar
  and no-JS default reports keep the server-rendered panel visible; both are
  unchanged, including `renderIncident(..., staticMode=true)` bytes
  byte-identical to HEAD and no new server markup attributes.
- Keep triage/source-strip hiding, empty-state text/visibility, live count,
  search note, search highlighting, expand/collapse, anchors and hash reveal
  consistent. `revealHash` must not force a filtered-out panel visible or focus
  hidden content; when the panel is visible its anchors/links behave as today.
  Use the native `hidden` property; no CSS or catalog-message change is
  expected (update stale English descriptions for `client.empty` and
  `report.noMatches` per `docs/I18N.md`; messages/catalogs unchanged). Verify
  320 px/200 % text zoom and dark mode: no horizontal overflow, empty panel
  gap, layout collapse or focusable hidden content.
- **Scope boundary:** the baseline change filter lives in the separate
  conditional `scripts/baseline-client.ts` (`BASELINE_SCRIPT`) and overlays
  after `CLIENT_SCRIPT`; S24 does not change it or its bytes. If the baseline
  change filter (alone or combined with shared search/status/tag filters)
  hides the incident row while the `#incident` panel is visible, hiding the
  panel there is not part of S24/S25; record a backlog follow-up with that
  combined-case trigger (row hidden while panel visible) in
  `docs/BACKLOG.md`. No new script file, no server markup change, no new
  catalog keys.

**Intentional byte pins and bundle decision:**

- `CLIENT_SCRIPT` is regenerated via `npm run assets` and embedded in every
  non-static report; S24 therefore intentionally changes default report and
  client-script bytes and both embedded golden HTML copies. This is the first
  of three intentional default report byte changes in 0.9.0 (S24, then S25,
  then S26);
  S14's no-flag behavior still adds no slowest markup/CSS, and its no-flag Red
  pins move to the S24 default.
  Update pins deliberately in `test/render-characterization.test.ts` (report
  hashes; summary hash stays), `test/fixtures/render-golden/*.html`,
  `test/render-incident-html.test.ts`, `test/render-baseline-filter.test.ts`,
  `test/build-parity.test.ts`/`test/fixtures/build/parity.json`,
  `test/report-chunks-cli.test.ts`/`test/render-chunks.test.ts`/
  `test/chunk-fixtures.ts`, `test/display-uri-hardening-s9.test.ts` prefix,
  report pins in `test/logo-bounded-read-s7.test.ts`,
  `test/third-party-notice.test.ts`, `test/cli-attachment-roots.test.ts` if
  affected, and S14 Red pins `test/slowest-s14.test.ts`
  (`PLAIN_REPORT_SHA256`, `CLIENT_SCRIPT_SHA256`) and
  `test/slowest-cli-s14.test.ts` (`PLAIN_CLI_REPORT_SHA256`). Static report
  markup, summary, CI, email, history, manifest, capabilities, help and version
  bytes stay unchanged; this S24 requirement is the documented exception to the
  archived tsdown byte-identity requirement. `docs/DROP-IN-VALIDATION.md` gets
  a new S24 evidence entry (historical entries stay as recorded).
- **Bundle headroom and client-script budget decision (2026-12-22):** at
  S14 implementation `be8ae5c`, `dist/cli.js` was 484,868 B (ceiling 487,500;
  2,632 B), `dist/index.js` 413,617 B (ceiling 416,800; 3,183 B), compat
  18,696/300 B (ceiling 18,715/306); the minified client string is embedded in
  cli and index. The S14 review-fixer final build measures `dist/cli.js`
  484,802 B (headroom 2,698 B) and `dist/index.js` 413,284 B (headroom
  3,516 B) against the same ceilings. On 2026-12-22 the user approved raising
  the 0.9.0 ceilings to
  `dist/cli.js` 487,500 B and `dist/index.js` 416,800 B (compat stays
  18,715/306 B; `preChangeBytes` stay 423,054/370,611 B), covering S14, S24
  and S25; the S14 candidate measured 484,868/413,617 B and the 2026-12-22
  fresh public-safe market check found no peer matching or exceeding Tolkira
  across all tested axes (peers can lead on specific axes; qualified smallest
  feature-rich single-file claim on the tested fixtures). Update the parity
  fixture/ceilings intentionally with the approved
  values and record measured sizes (do not invent other ceilings). On
  2026-12-22 the user also approved raising the client-script budget from
  16,000 B to 17,000 B: `scripts/build-search.mjs` `MAX_BYTES = 17_000` and the
  deliberate `< 17_000` pins in `test/client-bundle.test.ts`,
  `test/render-print.test.ts` and `test/render-baseline-filter.test.ts` are
  updated with this contract. `CLIENT_SCRIPT` was 15,812 B before S24; the
  pre-build S24 candidate measured +166 B (15,978 B), and S24 landed at
  15,977 B (+165 B, SHA-256 `f214d1d7…`); S24+S25 candidate +754 B (16,566 B)
  leaves 434 B under the 17,000 B cap. Keep the fix minimal and reuse existing
  helpers.

**Tests and review:** TDD-Red Playwright e2e in `test/e2e/incident.spec.ts`
(owned by S24): rewrite the two old tests
`keeps the panel and its triage link under an active filter` and
`keeps the panel under the failed-only and tag filters` to the new
expectations (search/no-match hides the incident row and `#incident` and
clearing restores; failed-only keeps the failed incident row/panel visible and
hides a non-failed incident panel; a tag mismatch hides the incident row/panel
and restoring the tag filter shows the panel again), and add failing cases for
Failed chip off/on, failed-only preset on/off (failed and non-failed incidents),
search match/mismatch (including tag-expression and group search), tag
match/mismatch, status-chip combinations, URL-restored state, empty results,
static/no-JS, unfiltered visibility, anchors/hash reveal (hidden panel not
forced visible), expand/collapse, 320 px/200 % text zoom and dark mode; record
Red failures in `red-run-s24.md`. Implementer updates docs: `DESIGN.md`
(incident panel follows filters; remove the old "no filter effect" wording),
`GLOSSARY.md`, `docs/ARCHITECTURE.md`, `docs/I18N.md`, `docs/BACKLOG.md`
("Incident panel UX follow-ups" entry: record the S24 filter-visibility finding
resolved, keep remaining deferred findings, add the baseline change filter
combined-case follow-up trigger wording) and `docs/DROP-IN-VALIDATION.md`; runs
focused tests and full gate (`hygiene`, `check`, `test:e2e`, `package:check`,
strict OpenSpec), report-shell host rows 1–5 or written approved exception in
`docs/DROP-IN-VALIDATION.md`; review set SCR, CR, DAR, STR, UXR, SEC; commit S24
referencing #38.

### 6.8 S25 — Collapsible "What happened" incident panel (after S24, before S20)

**Source (user clarification 2026-12-22):** the incident panel feels rigid and
immovable because it cannot be collapsed. Add a small opt-in interaction while
preserving the failure-first default: the panel opens expanded and can be
collapsed to a compact header/status line and expanded again. The sequence is
S14 → S24 → S25 (S14 landed at `be8ae5c`; S25 runs after S24, never in
parallel with it, because they share client/report/i18n/docs/parity files and
byte pins) and before S20; S20 waits for S25.

**Ownership and shared sequential files:** S25 owns `src/render/incident.ts`,
`src/render/report-client.ts` and generated `src/render/client-bundle.ts`
(after S24), `src/render/report.css` and generated `src/render/styles.ts`,
`src/i18n/locales/en.json`/`de.json` and generated `src/i18n/catalogs.ts`,
parity fixtures/tests, its e2e/unit tests (`test/e2e/incident.spec.ts` extended
after S24; `test/render-print.test.ts` client key count pin 19→21) and docs
(`DESIGN.md`, `GLOSSARY.md`, `docs/ARCHITECTURE.md`, `docs/I18N.md`,
`docs/BACKLOG.md`, `docs/DROP-IN-VALIDATION.md`). The shared
`docs/ARCHITECTURE.md`/`docs/I18N.md`, catalog, parity-fixture and generated
file set is sequential S24-then-S25 ownership. S25's contract addition PASSed
PIR + DXR re-review on 2026-12-22 (PIR on `529e357`, DXR on `2beeba1`).

**Scope and behavior:**

- Default expanded: server-rendered `#incident` remains expanded with its full
  reused scenario detail; existing initial view, tests, S24 filter behavior and
  failure-first promise are unchanged. No filter active = panel visible and
  expanded. Toggle state is in-memory only: reload or deep-link load starts
  expanded, with no URL or localStorage persistence.
- Add a toggle button in the incident header using `client.*` keys
  `client.incidentToggleCollapse` (`Hide details` / `Details ausblenden`) when
  expanded and `client.incidentToggleExpand` (`Show details` /
  `Details einblenden`) when collapsed, so `clientMessages()` embeds them
  automatically; add English descriptions and German parity, update
  `docs/I18N.md`, and move the `client.*` key count pin in
  `test/render-print.test.ts` from 19 to 21. Label-in-Name: the state-dependent
  visible label is the accessible name (no conflicting static `aria-label`);
  `aria-expanded="true|false"` carries the state and `aria-controls` points at
  the detail-region id. Require a test asserting the accessible name contains
  the visible label in both states and both locales. The button is keyboard
  operable with Enter/Space, has visible focus and stays usable at 320 px/200 %
  text. Collapsed state hides the detail body and shows a compact header/status
  line (heading, status badge, feature/scenario and cause summary as
  appropriate) without collapsing the page or overflowing. Prefer native button
  semantics; no new script file and no CSS framework.
- Static byte identity and no-JS: in `staticMode` the toggle, wrapper
  attributes, detail-region id and any other new attributes are omitted so
  `renderIncident(..., staticMode=true)` output remains byte-identical to HEAD;
  interactive mode emits the server-hidden toggle and the detail-region id.
  The client reveals the toggle (like `data-copy-log`); static/no-JS reports
  show the full expanded panel with no visible dead control, and no-JS default
  reports keep the panel fully visible/expanded.
- Print/PDF always show the expanded content even when collapsed on screen
  (print CSS forces the detail visible and hides the toggle, or the existing
  print lifecycle expands it without a new script file); screen state after
  print stays consistent. `#incident` deep links/hash change, the incident row
  `Shown above` link and the triage `#incident` link SHALL expand a visible
  collapsed panel and preserve existing focus/scroll behavior. A click on
  `a[href="#incident"]` while the hash is already `#incident` (no `hashchange`)
  MUST also expand a visible collapsed panel. These SHALL NOT override S24
  filter hiding (hidden row/panel stays hidden).
- Existing triage, clipboard copy, lightbox, scenario expand/collapse, search
  and source-strip behavior stay unchanged when expanded; collapsed detail
  controls are not reachable/focusable. Toggle state survives S24 filter
  hide/show in memory (a user collapse persists across hide/show until expanded
  again, while filters still hide the panel per S24). Toolbar Expand all/Collapse
  all scenarios stay scenario-scoped and SHALL NOT change the incident panel
  state, `aria-expanded` or label: a collapsed panel stays collapsed and an
  expanded panel stays expanded (explicit e2e check).
- Server markup changes in `incident.ts` (toggle button, detail id/region,
  optional compact wrapper), report CSS in `src/render/report.css` with
  generated `src/render/styles.ts`, and catalog updates. `renderIncident(...,
  staticMode=true)` static markup stays byte-identical to HEAD; interactive
  markup and default non-static report bytes, `CLIENT_SCRIPT` and golden HTML
  pins intentionally change again after S24 (second of three intentional default
  report byte changes in 0.9.0, followed by S26). Shared `REPORT_CSS`/`styles.ts`
  changes (if
  incident CSS is added) and the affected static CSS/chunk/golden pins are
  intentionally re-pinned; static markup carries no toggle or new attributes.
  Update the same pin list as S24 (characterization, goldens, incident-html,
  baseline-filter, build-parity/parity.json, chunk matrix, display-uri prefix,
  S14 pins, docs evidence). Keep the shared client bundle under the 17,000 B
  cap (user-approved 2026-12-22, raised from 16,000 B; S24+S25 candidate +754 B
  -> 16,566 B) and within the 2026-12-22 user-approved ceilings (`dist/cli.js`
  487,500 B, `dist/index.js` 416,800 B; compat 18,715/306 B) shared with
  S14/S24; measure and record sizes. No new script file; summary, CI, email,
  history, manifest, capabilities, help and version bytes stay unchanged.

**Tests and review:** TDD-Red Playwright e2e and unit render/catalog/docs tests
for default expanded state, click/Enter/Space toggle, accessible name contains
visible label in both states/locales, `aria-expanded`/`aria-controls`/catalog
parity with English descriptions, collapsed compact header, keyboard focus,
static/no-JS expanded, `renderIncident(..., staticMode=true)` byte identity,
print/PDF expanded from collapsed screen, deep link/row/triage link expansion,
same-hash `a[href="#incident"]` click, reload/deep-link starts expanded
(in-memory only, no URL/localStorage), S24 filter hide/show persisting in-memory
toggle state, Expand/Collapse all leaving panel state and aria/label unchanged,
clipboard/lightbox/triage regressions, 320 px/200 % text zoom, dark mode,
layout/overflow; record Red failures in `red-run-s25.md`. Implementer updates
`incident.ts`/`report-client.ts`/`report.css` (generated `styles.ts`)/
locales+catalogs and docs (`DESIGN.md`, `GLOSSARY.md`, `docs/ARCHITECTURE.md`,
`docs/I18N.md`, `docs/BACKLOG.md` if needed), runs focused tests and full gate
(`hygiene`, `check`, `test:e2e`, `package:check`, strict OpenSpec), report-shell
host rows 1–5 or written approved exception in `docs/DROP-IN-VALIDATION.md`;
review set SCR, CR, DAR, STR, UXR, ILA, SEC, CMP (report-shell visual change);
commit S25 referencing #38.

### 6.9 S26 — UI audit bug-fix pass (client-only report shell; after S25, before S20)

**Source and trigger (user report/audit, 2026-12-22):** the internal 2026-12-22
UI audit (`research-internal/ui-audit-2026-12-22.md`, gitignored; screenshots
and audit scripts stay ignored) reproduced report-shell defects UI-2, UI-3,
UI-4, UI-5, UI-7 plus the S14 slowest-panel filter residual; the user requested
a small UI bug-fix pass before 0.9.0 release preparation. S25 landed at
`e176e24` (tasks closed at `3a191e0`); S26 runs sequentially after S25 and
before S20; S20 waits for S26. The S26/S27 contract additions PASSed focused
PIR + DXR re-review on 2026-12-22 (contract `5fa3fbd`, fixer `8ca46ff`; PIR and
DXR re-review PASS on `8ca46ff`), then TDD-Red with Playwright/Vitest tests.

**Ownership and scope:** client-only edit in `src/render/report-client.ts`, with
`src/render/search.ts` when shared pure helpers deserve direct tests and
generated `src/render/client-bundle.ts` via `npm run assets`; tests in
`test/e2e/search.spec.ts`, `search-state.spec.ts`, `incident.spec.ts`,
`incident-filters.spec.ts`, `slowest.spec.ts` plus focused new/updated unit
tests (`test/search.test.ts` and a focused S26 test if useful); intentional
third client-script/default-report/golden pin updates; docs (`DESIGN.md`,
`GLOSSARY.md`, `docs/ARCHITECTURE.md`, `docs/I18N.md` only if copy/descriptions
change, `docs/BACKLOG.md`, `docs/DROP-IN-VALIDATION.md` S26 evidence).
`BASELINE_SCRIPT`/`scripts/baseline-client.ts`, `src/render/incident.ts` server
markup, `src/render/report.css`/`styles.ts`, the catalog key set and summarizer/
CI/email/history/manifest code are untouched. Static reports carry no client
script or embedded client messages and stay byte-identical; default non-static
reports change only because `CLIENT_SCRIPT` and the existing `client.searchNote`
copy change. No new catalog key, script file or CSS is expected; the S26 review
fix pluralizes the existing `client.searchNote` en/de copy, updates its English
description and regenerates catalogs (21 `client.*` keys stay). If a CSS change
proves unavoidable, record why, re-pin intentionally and include it in the
budget/review evidence.

**Behavior decisions:**

- **UI-2 — Normalize the query once.** Add one normalization rule (`trim()`
  at the boundary, preserving internal whitespace) and use the normalized
  string everywhere the shared query is consumed: `parseUrlState`/URL restore,
  the search input handler's stored state, matching (`scenarioVisible`), tag
  expression detection/evaluation, search highlighting, URL serialization,
  triage/source-strip visibility, live count, empty state and search note. An
  all-whitespace query (spaces, tabs, newlines, mixed) normalizes to `''` and
  behaves like an empty/unfiltered query: `?query` is absent from the URL, all
  rows remain visible, triage/sources stay visible, no search note appears and
  highlights are cleared; the row whose `data-search` lacks three consecutive
  spaces is never hidden by `'   '`. On an input event `apply()` runs and the
  live count reports all scenarios; on fresh load with `?query=%20%20` or
  `?query=+` the normalized empty query behaves like a normal unfiltered load,
  so the live region stays empty on fresh load (S25 has no load initializer)
  and reports the full count only after a later input/filter event runs
  `apply()`. Input handler stores the normalized query without rewriting the
  in-progress field; URL restore sets the field to the normalized value (empty
  for whitespace-only). Leading/trailing whitespace around text or a valid tag
  expression matches like the trimmed query, is serialized trimmed, and
  highlighting uses the same trimmed string. Tag expression helpers keep their
  existing trim behavior and tests.
- **UI-3 — Only real `<details>` rows count for the auto-open cap.** Keep all
  `[data-scenario]` rows (including the incident row `div.scenario`, which is a
  non-DETAILS row without disclosure) for visibility/`hidden` toggling and for
  the visible match count/live count. Track and operate on real
  `details[data-scenario]` rows for `rowsToOpen`, `searchOpened`,
  `hiddenOpen`, the 20-row cap, already-open detection and `open` assignment;
  never assign an expando `open` property to the incident `div`. The open-row
  helper accepts only real `details[data-scenario]` rows (callers pass only
  those detail rows, or each row carries an explicit detail flag), so a
  non-DETAILS incident row is never counted, returned or assigned `open`; unit
  tests cover the detail-only/explicit-flag boundary plus default, zero and
  negative caps. The cap opens at most 20 closed visible detail rows
  (already-open details are not counted), so a 25-match report (1 incident row
  + 24 passing details) opens the first 20 detail rows and leaves 4 closed.
  Deliberately update the tests that encoded the off-by-one:
  `test/e2e/search.spec.ts` (“caps search auto-open at 20 newly opened rows”:
  4 pre-open + 20 newly opened = 24 open details, not 23) and
  `test/e2e/search-state.spec.ts` (“counts only newly opened rows against the
  search cap”: 9 pre-open + 20 newly opened = 29 open details, not 28), plus
  their note expectations per UI-4. The 30-passed no-incident cap test stays 20
  open and “20 of 30”.
- **UI-4 — Search note is derived from current DOM state, never stale.** While a
  normalized query is active, recompute `#tolkira-search-note` from the current
  state: `visible` = visible `[data-scenario]` rows (including non-expandable
  incident rows), `open` = visible real detail rows with `open === true`,
  `closed` = visible real detail rows with `open === false`. Show the existing
  `client.searchNote` key (no new key; the S26 review fix pluralizes its
  `{visible}` copy in en/de and updates its English description) iff the query
  is non-empty and `closed > 0`, with `{expanded}` = `open` and
  `{visible}` = `visible`; hide and clear the note when the query is cleared or
  no visible closed detail row remains (so no false “Use Expand all … to open
  the rest”). Recompute after `apply()`, Expand all, Collapse all, native/manual
  `<details>` toggles while a query is active, filter changes and
  `revealHash()` opening a target beyond the cap (so a fresh-load deep link
  cannot leave a stale count); debounce/avoid unnecessary work but never leave
  a stale count. Resulting expectations: cap-incident search with
  24 details opens 20 and shows “20 of 25 matches expanded …”; Expand all opens
  24 and hides the note; Collapse all leaves 0 open and shows “0 of 25 matches
  expanded …”; `search-state` cap case (all 29 detail rows open) hides
  the note; partly-open `search` case shows “24 of 30 matches expanded …”. A
  manual toggle updates the count immediately. Existing note tests are updated
  deliberately, not weakened.
- **UI-5 — Defer the initial deep-link reveal until window `load`.** When
  `document.readyState !== 'complete'`, defer the initial `revealHash()` with
  `window.addEventListener('load', revealHash)`; when
  `document.readyState === 'complete'`, run `revealHash()` immediately. All
  other paths (the `hashchange` listener, in-page links, same-hash clicks, S25
  incident expansion) keep their existing synchronous behavior. Fresh-load
  `#scenario-*` links therefore open/scroll the target and leave focus on the
  target `<summary>` consistently with in-page links in Chromium, Firefox and
  WebKit (fresh-load focus stays on the target summary); fresh-load `#incident`
  keeps working after `load` (focus stays on the panel), a collapsed incident
  panel still expands if visible, and S24 filtered-out/hidden targets are still
  skipped by `revealHash` (no focus, no forced visibility) because
  `restoreUrlState()` and the conditional baseline script have applied before
  the `load` event fires. S26 does not change UI-6: hidden targets stay hidden
  and conflicting `query`/`hide`/`tag`/`change` state is never auto-cleared.
- **UI-7 — Canonical filter URL state via `syncUrl` on load.** After
  `restoreUrlState()` parses/normalizes the shared state, synchronize the URL
  with `syncUrl()` so the address agrees with applied state. Define the
  recognized filter parameters exactly as the lowercase keys `hide`, `tag` and
  `query`: remove a recognized parameter via `replaceState` when its effective
  state is empty after parsing (unknown or empty `hide`/`tag` values,
  whitespace-only or empty `query`), collapse duplicate recognized values to
  the canonical serialization, and keep valid `hide`/`tag`/non-empty trimmed
  `query` values canonical. Case-variant keys (`HIDE`, `TAG`, `QUERY`) are not
  recognized filter parameters and stay preserved untouched, consistent with
  existing tests treating `HIDE=passed` as an ignored unrelated parameter;
  other unrelated parameters (`utm=mail`) and the hash are also preserved
  untouched. The `unexecuted` sentinel stays only when `pruneFailedOnly` keeps
  the exact failed-only state; `replaceState` failures stay non-fatal;
  `?change=` cleanup remains in `BASELINE_SCRIPT` with its existing tests.
  Static/no-JS behavior is unchanged.
- **Slowest panel follows shared filters (S14 residual).** Keep the S14 opt-in
  slowest list server-rendered and unchanged; in the shared client `apply()`
  locate its existing `<section>` through `#slowest-heading` (no new
  server attribute/markup) and hide it (`hidden = true`) whenever the same
  shared filter condition that hides triage/sources is active (`query`, `tag`
  or non-empty `state.hidden` from status chips/preset/URL state), restoring it
  when cleared. Hide the whole panel like triage/sources rather than filtering
  individual rows (simplest contract consistent with existing behavior; the
  note count stays the shown-row server note, unchanged). Static/no-JS/print
  unfiltered reports keep the panel visible; hiding uses the native `hidden`
  property/`[hidden]` CSS, no CSS change. `?change=` alone leaves the slowest
  panel visible (the baseline change filter is not a shared client filter);
  when `?change=` is combined with any active shared filter, that shared filter
  still hides the panel; independent `?change=` awareness is excluded
  (`BASELINE_SCRIPT` unchanged) and recorded with its trigger in
  `docs/BACKLOG.md`.
- **Out of scope (backlog triggers, recorded in proposal/design/`docs/BACKLOG.md`
  by S26 implementation):** UI-6 hidden-target deep-link conflict cleanup (no
  auto-unhide; trigger user report/next deep-link contract change); baseline
  change filter combined incident-panel/toggle awareness and independent
  slowest-panel awareness under `?change=` alone (a combined active shared
  filter still hides the slowest panel; trigger next
  `scripts/baseline-client.ts`/`BASELINE_SCRIPT` change or user report);
  incident panel noise/open-attachments brainstorm (duplicate
  error/meta, single-incident triple display, ~70 px duplicate block, open text
  attachments and over-framed density; trigger user report of noisy panel);
  tabs roving tabindex (trigger next keyboard/tablist change); Expand all
  opening filtered-out rows (and Collapse-all state undone by next status-chip
  apply; trigger next toolbar/expand change or user report); incident row
  `div.scenario` focus target (S14 residual; trigger next incident focus/markup
  change); remaining S14 residuals (print row splitting, German singular note,
  global control escaping).

**Intentional third byte change, pins and budget:** S26 updates the shared
`CLIENT_SCRIPT` (regenerated with `npm run assets`) and thereby default
non-static report HTML and embedded golden copies intentionally — the third and
final planned default report byte change in 0.9.0 after S24 and S25. Static
server/incident markup (`renderIncident(..., staticMode=true)` markup),
`BASELINE_SCRIPT`, summary, CI, email, history, manifest, capabilities, help,
version and catalogs stay unchanged; S26 implementation left `REPORT_CSS`
unchanged, but the post-S26 CI overflow fix (issue #38, `26c2a3b`,
historical/pre-hardening) intentionally added `overflow-wrap:anywhere` to
`.triageCounts` (+23 B, `REPORT_CSS` 45,979 B), and post-S26 CSS hardening
(current final) intentionally adds +95 B (`REPORT_CSS` 46,074 B, SHA-256
`45e90718…`: `.triage h2`/`.triageLead` wrap, `.triageStatus` shrink/wrap,
shrinkable `.triageScenarios a` column), re-pinning static and non-static
report bytes because static reports also embed shared `REPORT_CSS` (see
`s26-evidence.md`). Re-pin the same intentional
pin set listed for S24/S25 (characterization report hashes, `test/fixtures/
render-golden/*.html`, `test/render-incident-html.test.ts` client-script pin,
`test/render-baseline-filter.test.ts`, `test/build-parity.test.ts`/
`test/fixtures/build/parity.json`, chunk tests/fixtures, `display-uri-hardening-
s9.test.ts` prefix, S14 client-script pins in `test/slowest-s14.test.ts`/
`slowest-cli-s14.test.ts`, and any logo/third-party/cli-attachment pins that
embed the report; static markup pins stay green). **Budget decision (2026-12-22
lead decision under user autonomy):** S15 interleaved after S25 (email cap
landed `d7cee72`/`1e3af01`), S16 after S15 (email error snippets), S17 after
S16 (PDF paper format, which raised both bundle ceilings stepwise to
490,500/417,500 B), and S18 after S17 (PDF header/page numbers, which measured
491,908/418,095 B, compacted to 491,892/418,079 B and raised both ceilings
stepwise to 493,000/419,000 B; those post-S18 sizes are historical). S19 then
measured the pre-S26 baseline: `CLIENT_SCRIPT` 16,604 B against the 17,000 B
client cap (396 B headroom), `dist/cli.js` 492,132 B against 493,000 B (868 B
headroom), `dist/index.js` 418,319 B against 419,000 B (681 B headroom), and
compat 18,696/18,715 B plus 300/306 B (19/6 B headroom). Reuse existing helpers
and compact first, estimate the S26 client additions before/while coding, and
measure `CLIENT_SCRIPT` and bundles immediately after the first build. S26
implementation measured 16,995/17,000 B client (5 B headroom, +391 B over S25,
SHA-256 `f944d92c…`), `dist/cli.js` 492,539/493,000 B (461 B), `dist/index.js`
418,726/419,000 B (274 B), compat 18,696/300 B under 18,715/306 B. The S26
review fix (pre-CI-fix history) measured `CLIENT_SCRIPT` 16,999 B (+4 B; +395 B
over S25, SHA-256 `a93999cb…`) and raised the client cap stepwise from 17,000 B
to 17,500 B (501 B headroom) under the recorded 2026-12-22 lead budget decision
and fresh 2026-12-22 public-safe market comparison (no equal/superset peer;
qualified smallest feature-rich single-file offline report on the tested shared
fixtures); its bundles measured `dist/cli.js` 492,611/493,000 B (389 B) and
`dist/index.js` 418,798/419,000 B (202 B), compat 18,696/300 B under unchanged
18,715/306 B ceilings; no bundle ceiling was changed, with `REPORT_CSS`
45,956 B and `BASELINE_SCRIPT` 3,133 B unchanged at S26 `31f10ac`. The
post-S26 CI overflow fix for issue #38 (`26c2a3b`, historical/pre-hardening)
added 23 B to `REPORT_CSS` = 45,979 B and measured cli 492,634/493,000 B
(366 B), index 418,821/419,000 B (179 B), `CLIENT_SCRIPT` 16,999 B,
`BASELINE_SCRIPT` 3,133 B and ceilings unchanged. Post-S26 CSS hardening
(current final) measures `REPORT_CSS` 46,074 B, `CLIENT_SCRIPT` 16,999/17,500 B
(501 B), cli 492,729/493,000 B (271 B), index 418,916/419,000 B (84 B),
compat 18,696/300 B under 18,715/306 B ceilings and `BASELINE_SCRIPT` 3,133 B;
no ceiling changed.
The existing
`client.searchNote` copy was pluralized in en/de (no new key, 21 `client.*`
keys stay) and catalogs regenerated; `src/i18n/catalogs.ts` and the pinned
default report/golden/parity bytes were re-pinned once. The recorded decision
allows raising the `dist/cli.js` ceiling stepwise (and `dist/index.js` only on
measured overrun) after reuse/compaction within sensible measured bounds
without separate user approval; document measured before/after sizes, reason
and the market comparison in `docs/BACKLOG.md`/design/tasks/`s26-evidence.md`,
and update the parity fixture/ceilings explicitly. Ceilings are never changed
silently, compat ceilings stay unchanged, the 17,500 B client cap still
stops/reports if exceeded, and S20 re-baselines final 0.9.0 sizes. The parity
fixture is updated with the S26 declaration/report hashes. Record final
sizes/hashes in `s26-evidence.md` and the intentional pins.

**Tests, reviews, evidence:** TDD-Red Playwright e2e and Vitest unit tests
covering every scenario in the report-rendering spec delta (UI-2 whitespace
input/URL/tag-expressions/highlight, including fresh-load live region empty
until `apply()` and full count after an input/filter event; UI-3 incident row
+ >20 matches, partly-open rows, detail-only/explicit-flag helper and
zero/negative helper bounds; UI-4 Expand all/Collapse all/manual toggles/note
hidden when no closed detail remains; UI-5 window `load` deferral with
fresh-load focus on the target summary in Chromium/Firefox/WebKit and hidden
targets per S24 after restored URL state/baseline applied before `load`; UI-7
recognized lowercase `hide`/`tag`/`query` cleanup on load, case-variant
`HIDE`/`TAG`/`QUERY` and unrelated params/hash preserved, no-JS/replaceState
throw; slowest panel hidden under search/tag/status/preset/URL state and
restored when cleared, static/no-JS unchanged, `?change=` alone leaves it
visible while a combined shared filter hides it; existing S24/S25 interactions
regression; 320 px/200 % text/dark sanity where layout changes). Record Red failures in
`red-run-s26.md`; implementer makes them green without weakening, adds missing
tests, updates intentional pins/docs, runs focused tests + full gate (`npm run
hygiene`, `npm run check`, `npm run test:e2e`, `npm run package:check`, strict
OpenSpec), report-shell host rows 1–5 or a written approved exception in
`docs/DROP-IN-VALIDATION.md` (new S26 evidence entry; historical entries stay),
records verification in `s26-evidence.md`, and commits S26 referencing #38.
Review set: **SCR, CR, DAR, STR, UXR, ILA, SEC; PCA when bundle/CSS delta is
material or budget headroom is tight.** PIR + DXR re-review of the S26/S27
contract addition PASS on 2026-12-22 (contract `5fa3fbd`, fixer `8ca46ff`; PIR
and DXR re-review PASS on `8ca46ff`); post-implementation CMP is not required
(bug-fix pass with no new feature visuals), MKT before release.

### 6.10 S27 — Lightweight local visual gallery / visual history (dev tooling; not an S20 dependency)

**Source and trigger (user request + audit proposal, 2026-12-22):** the
2026-12-22 audit proposed a local-first, no-dependency visual gallery so agents
can inspect report-shell changes with lightweight before/after history without
a pixel-diff CI gate. Existing `test/e2e/visual.spec.ts` and
`visual-evidence.spec.ts` write Playwright artifacts to ignored `test-results/`
(CI uploads them); S27 adds a repeatable local history. It is developer
tooling, not a product feature: no new dependency, no product bundle/byte
change, no host rows, no default-test browser launch and **not** an S20
dependency.

**Ownership and scope:** `scripts/visual-gallery.mjs` (single script; export
pure helpers with a main guard or a small helper module only if needed),
`scripts/visual-gallery.d.mts` (strict TypeScript/NodeNext declarations for
test imports of the exported helpers), `package.json` npm script
`"visual:gallery": "node scripts/visual-gallery.mjs"` (workspace/package
metadata change; packed tarball entries stay 100; no dependency change),
`knip.json` already covers `scripts/*.mjs`, unit tests in
`test/visual-gallery.test.ts` (or focused equivalent) and any `test/tooling-
config.test.ts` script pin update, workflow doc `docs/agents/visual-history.md`
(linked from `CONTRIBUTING.md` Local checks and `docs/README.md` agent docs),
optional architecture/testing note. No generated images/manifests/reports may
be tracked.

**Behavior contract:**

- **Script and inputs:** `npm run visual:gallery -- --tag <change>` runs
  `node scripts/visual-gallery.mjs`; it uses the existing `playwright`
  devDependency (Chromium engine by default; record engine in manifest) and the
  already-built `dist/cli.js` (never auto-builds; exits non-zero with a clear
  message if `dist/cli.js` is missing, telling the caller to run `npm run
  build`). Exported pure helpers are declared in `scripts/visual-gallery.d.mts`
  so the unit tests import them under strict TypeScript/NodeNext settings.
  `--tag <change>` is optional manifest/gallery metadata (workflow example uses
  it; sanitize/escape it in HTML; never shell-inject). No new npm dependency
  (canvas pixel diff runs in a Playwright page, not a PNG library).
- **Deterministic matrix:** fixed data-driven fixture/state/viewport/color-
  scheme list defined in one exported matrix (no random/time-dependent
  content, no network, fixed titles): fixtures cover the demo combination
  (`test/fixtures/legacy/failed.json` + `legacy/screenshot.json` +
  `messages/screenshot.ndjson`), empty-statuses (`messages/empty-statuses.ndjson`),
  tag (`messages/tags.ndjson` or equivalent tracked tag fixture), a baseline
  new-failure/fixed pair (deterministic temp baseline/current inputs derived
  from tracked fixtures or a tracked pair added in S27; manifest records input
  hashes), failed-log (`messages/attachments-presentation.ndjson`) and static
  no-JS report. States cover default, failed-chip off, failed-only preset,
  search hit, search no-match, baseline fixed (`?change=fixed`), dark color
  scheme, 1440×900, 390×844, 320×700 with 200 % text (`font-size: 32px`),
  Details tab, lightbox, print media and static. At minimum every listed
  fixture category and state is represented by a fixed capture entry; captures
  are deterministic and wait for visible headings/images like existing visual
  specs. Reports and temp inputs are generated in an OS temp directory and
  removed after capture; only PNGs, manifest and local HTML/diff outputs stay in
  the run directory.
- **Output and history (`.tmp/visual-history/`):** output root is the already
  gitignored `.tmp/visual-history/` (chosen over `research-internal/` because
  `.tmp/` is the standard ignored local scratch area and keeps history local).
  Each run writes a unique directory under the deterministic base
  `.tmp/visual-history/<YYYY-MM-DD>-<sha7>/` (local date, first 7 chars of
  `git rev-parse HEAD`); when that base directory already exists (same-day or
  same-sha uncommitted iterations), the script appends a unique
  sequence/time suffix (`-2`, `-3`, ... or equivalent) and never overwrites a
  prior run directory. Each run directory contains `manifest.json`, `index.html`
  and one PNG per capture. `manifest.json` records at least: full git SHA and
  short sha7, branch, dirty-worktree flag, tag, date, unique run directory/
  suffix (run id), engine, OS/platform, Node version, Playwright version, matrix
  version/description, reports (id, fixture/args, SHA-256 and bytes) and
  captures (id, report id, state, viewport, color scheme, media, action/selector
  reproduction steps, PNG relative path/hash). A root
  `.tmp/visual-history/latest.json` pointer is written only after a successful
  run and records the new run directory plus engine/OS metadata. The previous
  run for the gallery/comparison is the most recent distinct run in history
  with the same engine and OS/platform found by scanning existing run
  manifests and/or pointer history, excluding the current run (if none, show
  latest only); this keeps before/after same-sha uncommitted iterations
  distinct. Everything under `.tmp/visual-history/` is ignored and never
  committed.
- **Gallery (`index.html`):** self-contained local HTML (inline CSS, no
  external scripts/fonts/CDN/network; escape manifest/tag text) rendering the
  latest run and, when available, the previous distinct same-engine/OS run
  side by side per capture id with state/viewport/color-scheme/tag/report
  hashes and repro steps; missing previous/captures degrade cleanly. Relative
  PNG links under the run directory; optional diff outputs displayed if present.
- **Optional explicit pixel diff (`--compare <prev>`):** only when
  `--compare <prev>` is passed with a path to a previous run directory
  (including a same-date/same-sha uncommitted iteration directory); never
  invoked by default, `npm run check`, `npm test`, `npm run test:e2e` or CI.
  Validate both manifests use the same engine and OS/platform; mismatch is a
  clear error (no diff written). Load latest/previous PNGs into a Playwright
  Chromium page `<canvas>` (no new dependency), compute changed-pixel count,
  percentage and bounding box per matching capture, and write `diff.json` plus
  a highlighted `diff.png` in the latest run directory. Report only; no
  pass/fail threshold, no exit failure from pixel count, no baselining or
  auto-commit; only explicit `--compare` produces diffs.
- **Workflow doc:** `docs/agents/visual-history.md` tells agents: for any
  report-shell/client/CSS change run `npm run build && npm run visual:gallery
  -- --tag <change>`, note that before/after uncommitted edits on the same date
  and SHA produce distinct unique run directories, inspect
  `.tmp/visual-history/<...>/manifest.json` and `index.html` (latest vs
  previous distinct same-engine/OS run), optionally run `npm run
  visual:gallery -- --tag <change> --compare <previous-run-dir>` for a local
  pixel diff (same-sha previous directories work), still use e2e for
  interaction contracts, never commit `.tmp/visual-history/` or use it as a CI
  gate. Link it from `CONTRIBUTING.md` and `docs/README.md`.

**Tests and reviews:** Vitest unit tests import pure exported helpers declared
by `scripts/visual-gallery.d.mts` (strict TS/NodeNext; main guard prevents
execution) and cover: deterministic matrix includes every required
fixture/state/viewport/color scheme, output path/date/sha7/tag sanitization and
unique-suffix non-clobbering run dirs (same date+sha reruns never replace a
prior run), manifest shape/stable keys/run dir/report hashes, `latest.json`
updated only after success and previous distinct same-engine/OS selection
(scanning history, same-sha iterations, no previous), HTML
escaping/self-contained gallery, `--compare` arg/guard validation (same
engine/OS only, mismatch error, same-sha previous dir accepted) and diff
statistics helper; no browser launch or heavy screenshot work in default
`npm test`/`npm run check`. Verify the real script once during S27 on the dev
host (bounded smoke invocation after `npm run build`, record run directory
ignored, manifest keys, PNG count:width and clean tracked tree in
`s27-evidence.md`; generated files removed or left ignored, never committed).
Update any tooling/package inventory tests (`test/tooling-config.test.ts` etc.)
if needed; `npm run check`, `npm run hygiene`, `npm run build`, `npm run
package:check` and strict OpenSpec stay green; `npm run test:e2e` unchanged
(no new e2e spec needed). Record evidence in `s27-evidence.md` and commit S27
referencing #38. Review set: **SCR, CR, DAR, STR, SEC (script file output/temp
handling), PSA (agent workflow doc); PCA advisory for dev-tool runtime cost.**
No host rows, no product/release gate; S20 does not wait for S27.

### S28 - Pre-tag release-candidate hardening and ledger closure (user-approved 2026-12-23)

(Reference ADRs: 0001 hybrid report engine, 0002 single-package ESM runtime
surface, 0004 normalize-to-Messages, 0005 server-rendered shell; S28 preserves
each and changes no report data flow — inputs still normalize to envelopes,
one `indexRun` model feeds HTML and `--details` summary projections, and all
outputs are rendered server-side into a self-contained file with no network.)

**Source, sequence and dependencies:** user scope approval 2026-12-23 (meta-issue
#38, decision D13, tasks §29, slice map row S28). S28 runs sequentially after
S20-C task 21.3 (`a32fd56`, CI `51439630530` green; later approved alert
dispositions recorded through `726faed` with 0 CodeQL open and 10 Scorecard
open) and must be committed, green and reviewed before requesting explicit
0.9.0 tag/stage/publish approval. Task 21.5 stays strictly post-approval and is
independent of S28. PIR + DXR over the S28 contract run before TDD-Red; no
production code or dependency edit starts before user approval of this S28
spec.

**Fix design:**

1. **Shared `ci.url` safety (`safeCiUrl` parity with `--details` summary):**
   - Today `src/summary.ts` has module-private `safeCiUrl` (rejects non-string,
     `/[\p{Cc}\p{Zl}\p{Zp}]/u`, empty after `sanitizeMetadataText`, non-`http:`/
     `https:` protocol, or non-empty `url.username`/`url.password`; returns
     normalized `url.href`), while `src/report/model.ts` copies
     `sanitizeCiFields(meta.ci).url` (which runs `displayUri` on `ci.url` and
     accepts credentials) and `src/render/ci.ts` links it via `safeHttpUrl`
     (no credential check, no internal newline check beyond URL parsing) and
     falls back to `href` for label when `ci.name` is missing.
   - Single shared helper, zero new `src` files, zero new exports on
     `src/index.ts`: export `safeCiUrl(value: unknown): string | undefined`
     from the existing internal module `src/report/index-run.ts` (which
     `src/summary.ts` and `src/report/model.ts` already import, and which
     already owns `sanitizeMetadataText` — zero import cycle, zero new
     `dist` file, 81 dist entries and 74 declarations unchanged). Keep the
     **exact** current summary rule so summary bytes never change:
     `typeof value === 'string'` and no `/[\p{Cc}\p{Zl}\p{Zp}]/u` in the raw
     value; `clean = sanitizeMetadataText(value)` non-empty; `url = new URL(clean)`
     with `protocol` `http:`/`https:`, `username === ''`, `password === ''`;
     return `url.href`, else `undefined` (on `'https://ci.example.com/%25'`
     where `displayUri` yields `%`, `new URL(clean)` may throw -> omitted on
     both summary and HTML, which is exact summary parity). `summary.ts`
     deletes its module-private copy and imports `safeCiUrl`.
   - `model.ts`: track `firstCiRawUrl: unknown` (set once to `meta.ci?.url`
     in the same `!ciFrozen && hasRawCiFields(...)` freeze branch as
     `firstCi`) and pass it to `reportCiFrom(fields, rawUrl)`; inside
     `reportCiFrom`, compute `const url = safeCiUrl(rawUrl)` and set
     `result.url` only when defined (instead of `fields.url`); pass the RAW url
     captured at freeze time (never `fields.url`, which was already passed
     through `displayUri`/`sanitizeMetadataText` and could mask embedded raw
     control characters). `reportCiFrom` returns `undefined` only when the
     safe result object is empty; because `fields.remote` also populates it,
     model `ci` can remain `{ remote: ... }` with `url` omitted (summary
     `projectCi` omits `remote` so summary `ci` stays omitted). HTML never
     exposes raw `remote` or userinfo because `githubCommitUrl` builds only
     `url.origin` plus repo path.
     `render/ci.ts` `ciNameMarkup` computes `const href = safeCiUrl(ci?.url)`
     (importing `safeCiUrl` from `../report/index-run.js`, idempotent on
     model's already-normalized `url.href` and defense-in-depth against any
     hand-built `ReportModel` passed to `renderHtml`) with `escapeHtml(href)`
     in `href` and label `ci?.name || href` (`escapeHtml(label)` as visible
     text). `safeHttpUrl` in `src/render/format.ts` stays unchanged (other
     callers keep their existing behavior). `label = ci?.name || href`: when `ci.url`
     is rejected/absent and `ci.name` is absent, `label` is empty -> `''` (CI
     name row omitted, never the rejected URL as text), matching summary
     omission and `docs/AGENT-INTERFACE.md:1647-1652` / `:1756-1758`.
     `ciHeaderMarkup`/`ciDetailRows` still render revision/branch/tag rows
     independently when present. `rel="noopener noreferrer"` and `escapeHtml`
     stay. `safeHttpUrl` itself stays unchanged for custom metadata
     (`src/render/format.ts`) and other link callers.
   - `docs/AGENT-INTERFACE.md` CI bullet (`:1643-1649`) updated in 29.2
     (verified in 29.3): only a credential-free absolute `http(s)` URL
     without raw control/line-break characters becomes an HTML link or
     `--details` `environment.ci.url`; a rejected URL never appears in
     `href` or visible text; `ci.name` renders as plain escaped text; with
     neither name nor safe URL the CI name row is omitted; CI Markdown and
     manifest carry no `ci.url` field. Keep the first raw non-empty CI
     freeze sentences and `schemaVersion` 2 default-summary omission fact.

2. **Shared definition source formatting:**
   - Add `export function definitionSourceOf(definition: { uri: string; line?: number }): string | undefined`
     to `src/report/index-run.ts` alongside `RunStepDefinition` (same module
     as `safeCiUrl`, so internal declaration re-pin happens once for both
     helpers; `displayUri` is already imported there, import `positiveInteger`
     from `../validation.js`):
     ```ts
     const display = displayUri(definition.uri);
     if (!display) return undefined;
     const line = positiveInteger(definition.line); // positive safe integer
     return line === undefined ? display : `${display}:${line}`;
     ```
     (`positiveInteger` checks `Number.isSafeInteger(value) && value > 0`; a
     non-integer/0/negative/NaN line yields bare `display` with no colon, and
     empty `display` omits `source`.)
   - `src/summary.ts` replaces its inline `display`/`line` map with
     `definitionSourceOf` (compute `const source = definitionSourceOf(d)` once
     per definition, emit `source ? { pattern, source } : { pattern }`),
     keeping its ambiguous-only `definitionIds` selection unchanged.
     `src/report/model.ts` `stepMatches` map also uses `definitionSourceOf(d)`
     (on its existing `definitionIds` selection — note today `model.ts` uses
     all `stepDefinitionIds` and `summary.ts` uses ambiguous-only; preserve
     each surface's existing `definitionIds` selection, share only the
     `uri`+`line` formatting).
   - `src/render/steps.ts` `definitionSource` span renders
     `escapeHtml(definition.source)` directly (drop `displayUri` import if
     unused); `src/render/scenarios.ts` `data-search` uses
     `(definition.source ?? '').slice(0, SEARCH_MESSAGE_LIMIT)` without
     `displayUri(...)`. `displayUri` is never called on a `uri:line` string.
   - `docs/AGENT-INTERFACE.md:1626-1629` `definitions[].source` rule updated
     in 29.2 (verified in 29.3): shared `definitionSourceOf` formatter rule —
     positive safe integer line -> `${displayUri(uri)}:${line}`, else bare
     `displayUri(uri)` (omitted when the display URI is empty), used
     identically by model `ReportStep.definitions[].source`, HTML
     `.definitionSource`/`data-search` and summary
     `steps[].definitions[].source`. Keep the literal substring
     `${displayUri(uri)}:${line}` and the phrase `omitted when the display
     URI is empty` because `test/display-uri-docs-s9.test.ts:82-83` pins both.
   - Clean relative URIs (e.g. `features/ambiguous.ts:12`) produce the exact
     same `${display}:${line}` string and a no-op second pass previously left
     HTML unchanged, so `minimal.html`/`attachments-presentation.html` goldens
     and default report hash `79bfda0b…` must stay byte-identical (assert in
     tests). Non-canonical definition URIs (for example an absolute home path
     `file:///...` URI where previously model produced raw `uri:line` or
     `steps.ts` re-ran `displayUri` on `uri:line`) now produce one canonical
     `${displayUri(uri)}:${line}` across model, summary, HTML and `data-search`.
     Declaration pin updates (explicit, documented): `dist/index.d.ts`,
     `dist/compat/*.d.ts`/`.d.cts` and `dist/display-path.d.ts` stay
     byte-identical (`EXPECTED_PUBLIC_HASHES` and `/^24047463/` unchanged);
     only `dist/report/index-run.d.ts` changes among the 74 declarations, so
     re-pin `declarationHashes['dist/report/index-run.d.ts']` and
     `declarationManifest.sha256` in `test/fixtures/build/parity.json` and
     `EXPECTED_MANIFEST_SHA256` in `test/build-parity.test.ts`, and update the
     manifest prefix pin `/^9ed211e5/` in
     `test/display-uri-hardening-s9.test.ts` to `/^<new8>/` from the newly
     measured `declarationManifest.sha256` via `npm run build && npm run
     parity:update` verified by diff review. `declarationCount` 74,
     `distEntries` 81 and `tarballEntries` 100 stay unchanged; compat bundles,
     `CLIENT_SCRIPT`, `REPORT_CSS` and `THIRD-PARTY-NOTICES.md` stay
     byte-identical. The parity script also rewrites `report.sha256` — check
     the measured build and revert `report.sha256` to `79bfda0b…` if the
     report bytes did not change, keeping the pin diff minimal and reviewed.

3. **Legacy JSON argument/docString/keyword validation (`src/input/legacy.ts`):**
   - In `validateStep` (before any `mapLegacy` run):
     - `step.arguments`: if defined and not array -> existing message; then
       for each `argument` of `step.arguments` require `isRecord(argument)`
       where `isRecord` is exactly `value !== null && typeof value ===
       'object' && !Array.isArray(value)` — i.e. a non-null, non-array
       object (`isRecord`), rejecting `null`, arrays, numbers, booleans and
       strings (not a prototype-restricted plain-object check). Reject
       failures via `invalidLegacy` with `${where}.arguments entries must
       be objects.` (matching existing `embeddings entries must have string
       data.` phrasing).
     - For an `isRecord` argument: if `argument.content !== undefined &&
       typeof argument.content !== 'string'`, throw `invalidLegacy(source,
       `${where}.arguments content must be a string.`)`. (`line` and table
       `rows` cell shapes keep existing behavior, not expanded in S28.)
     - CamelCase `docString` (the field the adapter reads in `mapDocString`):
       keep string accepted. When `isRecord(step.docString)`: if `content !==
       undefined && typeof content !== 'string'`, throw
       `${where}.docString.content must be a string.`; same for `value`
       (`${where}.docString.value must be a string.`). Non-string non-object
       non-undefined `docString` (number, boolean, null, array) keeps
       throwing `${where}.docString must be a string or object.` Snake_case
       `doc_string` (present with `value`/`content_type` in
       `test/fixtures/legacy/cucumber-jvm-hook-output.json`) is pre-existing
       unread adapter behavior untouched by S28 and is NOT rejected by S28.
     - `keyword` (step and element): when present and non-null
       (`!== undefined && !== null`) it must be a string; omitted or `null`
       `keyword` stays valid. `step.keyword` non-string throws
       `${where}.keyword must be a string.` via `invalidLegacy` in
       `validateStep`; non-string non-null `element.keyword` also gets a clean
       `${where}.keyword must be a string.` `invalidLegacy` error in
       `validateLegacyFeatures` (preserving the `test/legacy.test.ts:741`
       `Invalid legacy JSON` pin). Non-string `element.type` (which reaches
       `(element.type ?? '').toLowerCase()` in `mapLegacy`) is handled by the
       clean `parseLegacyValue` catch below stripping leading `TypeError:`
       so stderr still starts with `Invalid legacy JSON in <source>: ` and
       contains no `TypeError:` (`test/legacy.test.ts:742` pin stays green).

  - Clean catch wrapper: `parseLegacyValue` currently wraps `mapLegacy`
       errors as `invalidLegacy(source, String(err))`, producing `Invalid
       legacy JSON in <source>: TypeError: ... is not a function` for
       uncaught mapping `TypeError`s. Replace the catch with:
       ```ts
       } catch (err) {
         if (err instanceof Error && err.message.startsWith(`Invalid legacy JSON in ${source}: `)) throw err;
         const raw = err instanceof Error ? err.message : String(err);
         throw invalidLegacy(source, raw.replace(/^(?:TypeError|RangeError|ReferenceError):\s*/, ''));
       }
       ```
       so already-prefixed validation errors are rethrown unchanged (never
       double-prefixed) and internal exception class prefixes
       (`TypeError:`/`RangeError:`/`ReferenceError:`) are stripped before
       `invalidLegacy(source, ...)`. Every final message and CLI stderr
       starts with exact prefix `"Invalid legacy JSON in <source>: "`
       (colon + space) and contains no `TypeError:` text. Up-front
       `arguments`/`docString`/`keyword` shape checks reject normal invalid
       shapes before `mapLegacy` with clean messages (no `is not a function`
       text). JSON syntax errors in `parseLegacyJson` keep their existing
       `JSON.parse` message format.
   - Trust-boundary behavior: CLI exits 1 (`plan.exitCodes.failure`), `stderr`
     starts with exact `"Invalid legacy JSON in <source>: "` (colon + space)
     naming source and field path with no `TypeError:` text,
     and no HTML/JSON/CI/PDF/email/history/manifest files are written (`--out`,
     `--json --out`, etc. tested on temp paths asserting `ENOENT`). Legacy
     `embeddings` (screenshots) and hook `output` handling are untouched and
     covered by regression assertions.
   - ISTQB equivalence/boundary matrix for tests: `arguments: [number 7]`,
     `[boolean true]`, `[null]`, `[['nested']]` (array entry), `['str']`,
     `[{ content: 1 }]`, `[{ content: true }]`, `[{ content: null }]`,
     `[{ content: [] }]`, `[{ content: { nested: 1 } }]`;
     `docString: { content: 1 }`, `{ value: true }`, `{ content: null }`,
     `{ value: [] }`; `keyword: 5`, `keyword: {}`; **valid controls**:
     `arguments` omitted/`[]`/`[{ content: 'text' }]`/`[{ rows: [...] }]`/
     `[{}]` (empty object valid), `docString` string/`{ content: 'x', value:
     undefined }`/`{ content: 'x', value: '' }` (JSON omits undefined), `keyword`
     omitted, `null` or `'Given '`, and a snake_case `doc_string` field left
     unread as before; valid embeddings screenshot still embedded.

4. **`markdown-it` 15.2.1 security refresh:**
   - `package.json` `dependencies['markdown-it']` `^15.2.0` -> `^15.2.1`; run
     `npm install markdown-it@^15.2.1 --save --save-exact=false` (or edit the
     range to `^15.2.1` then `npm install`) so `package-lock.json` root range
     and `node_modules/markdown-it` `version: "15.2.1"`, `resolved` and
     `integrity` (upstream `npm view` integrity
     `sha512-PCYTS+RkUhupN3irJZ6xM2abuE0cBdG+Ppyxf+UTOd6t5m4zCS+iBcy2tkOSPmSxcpYRR7VvdIKP1HIf23GbrQ==`,
     verified after install — never hand-typed blindly) and installed
     `node_modules` resolve 15.2.1; transitive deps (`linkify-it` etc.)
     unchanged per upstream 15.2.1 `package.json` (`linkify-it ^6.1.2`, same
     as 15.2.0); `npm audit` total stays 0.
   - Bundle-size attribution and parity budgets (measured, never falsely
     pinned): `markdown-it` is external via `deps.neverBundle` in
     `tsdown.config.mjs` and the version literal stays `0.9.0`, so the
     **markdown-it bump alone** has a **0 B bundle delta** — measured by
     building on identical `src/` before vs after the dependency bump (or
     `src/` code changes pre-bump vs post-bump to isolate 0 B delta) and
     recorded as 29.2 implementation evidence in `s28-evidence.md` (not a
     29.1 Red assertion). Items 1–2 (`safeCiUrl`/`definitionSourceOf` and
     their `src/` call sites) may shift `dist/cli.js`/`dist/index.js` sizes
     slightly: final measured sizes must be `<= 502,583` B and `<= 427,294`
     B — these are hard non-regression byte bounds, never exceeded. Per the
     S20-B parity rule, `parity.json` `preChangeBytes` is set to the measured
     final S28 build sizes (in this fixture `preChangeBytes` is the recorded
     current-build size and `test/build-parity.test.ts:219` asserts
     `budget.preChangeBytes === measuredSize`) and `ceilingBytes` is set to
     `floor(preChangeBytes * 1.02)` (a derived +2% ceiling distinct from the
     fixed 502,583/427,294 B hard non-regression bounds). Update
     `expectedPreChangeBytes` in `test/build-parity.test.ts` (:208-213) to
     the same measured final S28 `dist/cli.js`/`dist/index.js` sizes
     (`build-parity.test.ts:216-218` checks it equals `preChangeBytes`);
     compat `preChangeBytes` (`18,696`/`300`) and their `ceilingBytes`
     (`19,069`/`306`) stay unchanged, and compat bundles are byte-identical.
     Record exact before/after measurements and attribution in
     `s28-evidence.md`. (`knip` dead-code check: `safeCiUrl` and
     `definitionSourceOf` are exported from `index-run.ts` and consumed by
     `model.ts`/`summary.ts`/`ci.ts`, so knip sees them used; confirm no knip
     complaint.)
   - Update `test/build-parity.test.ts` and `test/report-surfaces.test.ts`
     `pkg.dependencies['markdown-it']` pins to `'^15.2.1'` (`package-pdf.test.ts`
     pins only `playwright` dev `^1.65.0` and `playwright-core` peer `^1.65.0` ranges — keep
     green unchanged). `THIRD-PARTY-NOTICES.md` and `src/render/
     third-party-notice.ts` unchanged (verified: markdown-it is external,
     NOTICE lists only bundled `@cucumber/tag-expressions`).
   - TDD-Red for the refresh: pin tests asserting `package.json`
     `dependencies['markdown-it'] === '^15.2.1'`, lockfile root
     `packages[''].dependencies['markdown-it'] === '^15.2.1'`, lockfile
     `packages['node_modules/markdown-it'].version === '15.2.1'` and installed
     `node_modules/markdown-it/package.json` `version === '15.2.1'` fail BEFORE
     the bump — that is the deterministic Red (existing 15.2.0 parses small
     payloads fast, so timing alone must not be relied on for Red).
   - ReDoS regression guard (runs green after bump; acceptance guard on both):
     in `test/render-markdown.test.ts` (or focused test), call `renderDescription`
     and/or `renderReport` on Gherkin feature descriptions built from:
     (a) `'!['.repeat(10_000) + 'a'.repeat(50) + ']'.repeat(10_000)`,
     (b) `'['.repeat(10_000) + 'x\n'.repeat(2_000) + ']'.repeat(10_000)`,
     (c) shortcut-reference pattern `'!['.repeat(50) + '['.repeat(49) +
         'a\n'.repeat(20_000) + ']'.repeat(49) + '](u)'.repeat(50) + '\n\n[a]: /'`
         (upstream's nested-image/bracket pathological shape with bounded
         repetition so 15.2.0 also completes under the generous budget — the
         pin test is Red, never hang CI on 15.2.0),
     inside an explicit per-case wall-clock budget `< 5_000` ms (measured with
     `performance.now()`, generous 5 s ceiling not a tight ms assertion) and an
     explicit Vitest `timeout` of 10_000 ms per case. Assert output is bounded
     (`out.length` below a generous bound, e.g. < input length + 50_000 or
     finite small multiple, never exploding markup), contains no `<img` tag
     (`renderDescription` renders images as escaped alt text only), and raw
     `<script>`/`<b>` in nested text is escaped (`<b>` never appears unescaped
     from description content).

5. **Ledger/docs/Dependabot cleanup design (details for task 29.3):**
   - Historical/time-of-implementation annotations — ALREADY APPLIED in the
     S28 contract addition: verify presence and accuracy, do NOT duplicate
     or double-annotate (never rewrite what was true on the historical date):
     - `proposal.md` maintained status (:56-64 area, :547-555 area, :905-920
       area and D11 maintained status) reflects S20 21.1–21.4 done, immutable
       releases enabled 2026-12-23 (`enabled: true`), S28 scope approved and
       S28 PIR/DXR + spec approval pending, only 21.5 open in S20; 2026-12-22
       `enabled: false` snapshots labeled historical.
     - `design.md:75-76` maintained status and D11/S20 `enabled: false`
       2026-12-22 snapshots labeled historical (verify with `git grep`).
     - `tasks.md` annotations already present:
       - `tasks.md:311-312` (`:307` area): `task 4.3 and host rows 1–5 remain
         pending` carries `[historical time-of-implementation note from S4 4.2;
         4.3 completed below]`;
       - `tasks.md:2266-2270` (`:2263` area): `enabled: false` snapshot
         labeled historical approval-date note (not yet enabled at the
         2026-12-22 snapshot, enabled by coordinator on 2026-12-23);
       - end-of-28.2 (`tasks.md:3659-3663`): `S20 remains open/unimplemented`
         labeled historical S27 closeout superseded by `a32fd56` (only 21.5
         open in S20, S28 §29 before tag);
       - top maintained status (`tasks.md:13-16` area) mirrors proposal
         maintained status (S20 21.1–21.4 done incl. 21.3 on `a32fd56`, S28 §29
         added awaiting PIR/DXR + maintainer S28 spec approval, only S20 21.5
         open after release; does not claim all user approvals are closed while S28 spec approval is pending).
     - `s27-evidence.md:15-18` labels its S20 status a historical S27 closeout
       note (21.3 completed on `a32fd56`, only 21.5 plus pre-tag S28).
     - `s20-audit-evidence.md:148-159` carries the `Superseded (2026-12-23,
       later user-approved dispositions)` note under `## Action items`
       (12 golden-fixture `used in tests` dismissals + #3/#6 `false positive`
       dispositions executed 2026-12-23 with read-back, fresh `state=open`
       = 0 CodeQL open and 10 Scorecard open, commit `726faed`), with the
       21:02:26Z snapshot bullet preserved unchanged below it.
     Verify with `git grep` and run `npx vitest run
     test/featureless-messages-docs-s8.test.ts test/display-uri-docs-s9.test.ts
     test/email-errors-docs-s16.test.ts` to prove pinned doc strings survive.

   - Scorecard explanations: in `SECURITY.md` (~:223-229), `docs/BACKLOG.md`
     (~:1637-1639; leave `:1616-1621` historical S20-B block or add cross-ref)
     and `docs/CHANGELOG.md` (~:386-388; `:361-365` is the labeled S20-B snapshot
     and can stay historical or get a brief parenthetical — do not rewrite
     history silently; `:386-388` is current authoritative):
     - #37 `BranchProtectionID` is the **only** alert caused by unprotected
       `main`.
     - #38–#43 `PinnedDependenciesID` (6) report `npmCommand` steps
       (`npm ci`/`npm install`/`npm pack`/`npm sbom` — npm commands without an
       npm package integrity hash in Scorecard's model, on `ci.yml` and
       `release.yml`), not missing action SHA pins.
     - #45 `MaintainedID` reports the repository is younger than 90 days.
     - #46 `CodeReviewID` reports no reviewed/approved PR changesets (solo
       maintainer workflow).
     - #47 `CIIBestPracticesID` reports no OpenSSF Best Practices badge.
     - All 10 remain documented as expected/accepted open for 0.9.0 with those
       specific reasons; remove "expected open while `main` is unprotected"
       as a blanket explanation for all 10. Also check `proposal.md`/
       `design.md` S11 references and `BACKLOG.md` B-073 row if they repeat
       the blanket claim (B-073 row text is huge — append a concise pointer
       "(see per-alert Scorecard reasons below, corrected in S28)" only if
       straightforward). Because `SECURITY.md` is packed, `npm pack` tarball
       size/SHA changes vs S20-C's `3260c036…`/`879,878 B` record: record a
       fresh `package:check` and packed size/SHA in `s28-evidence.md` (and
       append a dated note in `s20-host-evidence.md` or DROP-IN S20 block
       stating which files differ from the `a32fd56` tarball — packed docs
       plus any S28 code fix — without claiming the S20-C tarball SHA for the
       new tree).
   - `docs/BACKLOG.md` edits:
     - **B-018 collision:** rename open-table row `docs/BACKLOG.md:43` ID from `B-018`
       to `B-098`, and label `docs/BACKLOG.md:1186` `**B-098 CR-only message text**`
       with archive-origin note `(originally logged as B-018 in the archived
       benchmark change)` (replace `- **CR-only message text.**` with `- **B-098
       CR-only message text** (originally logged as B-018 in the archived benchmark
       change).`, keeping the rest of the bullet body and trigger unchanged). Before
       editing, verify `git grep -n "B-098" -- docs/ test/ src/ openspec/specs/`
       returns 0 hits (scoped paths exclude this change contract, which already
       names `B-098`). Leave frozen `openspec/changes/archive/**` untouched.

  - `B-018` at `:1207`: change to state the shape-validation part is
       **targeted in S28 (proposal §3 S28, design S28 section, tasks §29)** with code
       reference `src/input/legacy.ts` `validateStep` once implemented
       (implementer in 29.2/29.3 updates to "Resolved in S28 by `<short SHA>`"
       once commit SHA exists — per instructions write "targeted in S28
       (proposal/tasks §29)" now and final SHA added by implementer in commit
       or 29.4 final note before closing), keeping the trigger for residual
       unvalidated fields (`line`, rows/table cell shapes beyond existing
       checks) explicitly stated so no residual is silently dropped. Do not
       mark the whole B-018 resolved if residuals like `name`/`line` remain.
     - B-001 (`:1047`) and B-002 (`:1052`): replace `not yet released` with
       `released in 0.4.0` (verified in `docs/CHANGELOG.md` 0.4.0).
     - B-007 (`:998-1005`): replace `The change remains active for the archive
       pass.` with `The change was archived on 2026-11-20 as openspec/changes/
       archive/2026-11-20-add-history-trends` (verified archive directory name).
     - B-079 (`:60`): update `src/cli/plan.ts is 427 lines` -> `is ~610 lines`
       (measured 610 lines on `726faed`) and adjust `430-line cap` wording to
       past tense (`was then a 430-line soft budget, not a gate`), keeping
       existing trigger/B-079 ID unchanged (`docs/research/repo-layout-audit-2026-11.md`
       historical mentions stay untouched).
     - B-035 (`:925`): stays as is — already resolved in 0.9.0 for summary/
       manifest/CI with email residual non-goal + explicit trigger recorded;
       no structural move.
     - New decision section near the end of `docs/BACKLOG.md` (own `## Post-0.9.0
       governance and structure decisions (2026-12-23)` section placed just
       before `## Ideas (not scheduled)` so `featureless-messages-docs-s8.test.ts`
       slices between `## Decisions` and `## Review follow-ups` are untouched —
       verify exact slice markers of `display-uri-docs-s9.test.ts:411-414`
       before placement; placing immediately before `## Ideas (not scheduled)`
       avoids both `## Decisions`..`## Review follow-ups` slices). Content:
       1. User-approved post-0.9.0 AGENTS.md moderate size review triggers and
          deterministic ratchet in `npm run hygiene`: `src` soft 600 / hard 900
          lines, unit tests soft 800 / hard 1200, e2e soft 600 / hard 1000,
          test helpers soft 400 / hard 600; ratchet rules: no new root files in
          `test/` or `src/` beyond approved entries, no new file over hard
          limit, existing over-limit allowlist can only shrink, generated files
          and `test/fixtures/**` exempt. Engineering principles: KISS, DRY,
          SOLID, YAGNI; split by seam (cohesion/deep modules), not by line
          count. Mandatory maintainer approval + written alternatives analysis
          for EVERY new runtime AND dev dependency (to be encoded in AGENTS.md
          by that post-0.9.0 change).
       2. User chose **one combined post-0.9.0 structure release** (instead of
          two separate releases) combining test reorganization (`test/` domain
          folders mirroring `src/`, helpers into `test/helpers/`, splitting
          mega test files/helpers) with `src/` domain layout and internal
          splits (`src/input/playwright.ts` split, `src/display-path.ts` split,
          `src/report/model.ts`/`src/summary.ts` dedup — note B-051 outline
          helper — lean `src/cli/plan.ts`/`execute.ts`/`src/ci.ts`, and
          `workflow` scanner test consolidation). Explicitly gated on its own
          OpenSpec proposal + PIR/DXR + maintainer spec approval before any
          production code; public `index.d.ts` and compat declarations byte-
          identical; `report-client.ts` left alone unless separately approved.
       3. Archive-time task for `ci-gate-agent-model` (also recorded in tasks
          §29.3/§29.4 for S20 post-release archive checklist): when archiving
          `ci-gate-agent-model`, decouple or rewrite docs tests that hardcode
          `openspec/changes/ci-gate-agent-model/...` paths —
          `test/featureless-messages-docs-s8.test.ts`,
          `test/display-uri-docs-s9.test.ts`,
          `test/email-errors-docs-s16.test.ts` (and any other `git grep`
          match at archive time) — so they assert public docs/specs or archived
          paths and `npm test` stays green after `openspec archive`.
   - `.github/dependabot.yml`: under the npm update entry only add:
     ```yaml
     ignore:
       - dependency-name: "playwright"
         versions: [">=1.66.0 <2.0.0"]
       - dependency-name: "@playwright/test"
         versions: [">=1.66.0 <2.0.0"]
     ```
     GitHub docs syntax check: `ignore` entries take `dependency-name` and
     `versions` (list of strings); npm ranges use standard npm semver range
     syntax (docs example `versions: [ ">=1.0.0" ]`, range `">=1.66.0 <2.0.0"`
     is valid npm semver, matching node-semver; `playwright-core` optional peer
     `^1.65.0`, `playwright` dev `^1.65.0` and `@playwright/test` dev `^1.64.1`
     all stay unchanged, and lockfile Playwright packages stay `1.65.x`.
     The `ignore` rules cover `playwright` and `@playwright/test` ONLY (no
     `playwright-core` ignore entry, nothing on github-actions). Dependabot
     docs note: security updates ignore `update-types` — `versions` applies
     to version updates and security updates are separately governed, and
     Playwright has no open security advisory for 1.65. Tests
     (`test/workflow-config.test.ts` `describe('dependabot')` using existing
     `yaml` parser conventions from `workflow-config-helpers.ts`):
     - existing test checks `cooldown.default-days` on every entry (both npm
       and github-actions entries must keep `cooldown: default-days: 7`);
     - add test asserting parsed npm entry `ignore` contains entries for
       `playwright` and `@playwright/test` with `versions` deep-equal
       `[">=1.66.0 <2.0.0"]` (and no broader range blocking `<1.66.0` patches,
       and no `playwright-core` ignore entry), github-actions entry has no
       Playwright ignore, `package.json` devDeps `playwright` remain `^1.65.0`,
       devDeps `@playwright/test` remain `^1.64.1` and
       `peerDependencies['playwright-core']` remains `^1.65.0`, lockfile
       Playwright packages (`playwright`, `@playwright/test`,
       `playwright-core`) stay `1.65.x`. Check `test/tooling-config.test.ts`
       and `test/package-pdf.test.ts` — neither pins Dependabot contents and
       `package-pdf` pins only unchanged `playwright`/`playwright-core`
       `^1.65.0` ranges; run them anyway to confirm.

   - GitHub meta-issue #38 update (coordinator-only via `gh` after green gate
     and commit/push): record the updated checklist/body lines (add S27
     completed if missing, S20-C 21.3 completed, S28 slice entry and updated
     Scorecard/alert counts). Agent writes the proposed text block into
     `s28-evidence.md` (or `tasks.md` 29.3 note) and the task explicitly marks
     `gh issue edit 38` as executed by coordinator only after the S28 gate
     and push; workers never edit issues.

## 7. Public docs and positioning cleanup (S12)

No product code changes; these are public-facing edits and must not invent
market numbers.

- `README.md`: replace the stale competitor table cell “Unmaintained since Oct
  2024” with the verified facts already in the paragraph: dormant Oct 2024–Nov
  2026, 7.2.1 patch 2026-11-25, 91 open issues verified 2026-12-19; update
  “Last checked” to 2026-12-19 (current facts/0.8.0; update release label in
  S20 only for version references). Remove stale `0.6.0` qualifiers
  (`--baseline` on `renderHtml`/`CucumberHtmlStream`, scroll-offset script,
  compat shim option lists, PDF limits) and replace with the current contract
  wording without changing behaviour claims. Keep comparison neutral and
  factual. Add the public OpenSSF Scorecard badge/link deferred from S11 §6.2:
  `[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/Silasoa/tolkira/badge)](https://scorecard.dev/viewer/?uri=github.com/Silasoa/tolkira)`
  (`publish_results: true` publishes results publicly; make no claim about
  replacing an upstream scan).
- Rename the screenshot `docs/comparison/tolkira-0.7-report.png` to a neutral
  `docs/comparison/tolkira-report.png` (update README and all public references
  with `git mv` in implementation; check screenshot still represents the shell
  or recapture from a fixture without browser chrome/personal data if report
  changes make it misleading). No local paths/user names in captures.
- `docs/AGENT-SNIPPET.md` and README: add the B-058 rationale — test results and
  inline attachments are untrusted CI/fork data; bound Playwright path reads
  with `--attachment-root`; keep results/assets trusted or run untrusted inputs
  in a container; machine outputs (summary, manifest, CI, email, index) are not
  redacted (producer text stays evidence; display URIs are de-homed). Do not
  claim full sandboxing.
- `package.json` `description`: mention the `cucumber-html-reporter` migration
  path alongside the offline report/summary/agent wording; keep name/exports/
  dependencies unchanged. Update any metadata/readme test pins.
- `docs/PRODUCT.md`: remove the public “Market evidence” section with download
  figures (2.1M/815k/10.8M) and remove the preliminary name/trademark
  clearance/name-availability notes. Move that material only into the local
  gitignored `research-internal/` directory (never committed; if absent, do not
  create tracked files); keep only public-safe product vision/scope/non-goals
  and the non-affiliation disclaimer if needed. Scan public docs for download
  figures/trademark/clearance language and do not introduce new numbers.
- Update `docs/PRODUCT.md` stale scope wording where needed to current 0.8/0.9
  reality only when factual (no invented roadmap); S20 updates release/version
  lines. Reviews: MKT (positioning/factual), DAR; CR if package metadata is
  edited; docs-only changes skip code review per AGENTS unless metadata/test
  pins are touched. Hygiene gate catches local paths/private artifacts.

## 8. Product wins (S13–S19)

### 8.1 S13 — Playwright file-level grouping option

Add opt-in input grouping for native Playwright reports:

- CLI `--playwright-group-by project|file` (default `project`, exact lowercase;
  invalid/empty exits 2 before read/write) and matching API option
  `playwrightGrouping?: 'project' | 'file'` on the file APIs (not
  `CucumberHtmlStream` or the compat shim; they take envelopes/legacy options).
- `project` is today's behaviour: one feature per project (or per file when no
  project), rules = file › describe path. `file` splits each project across its
  files: feature = `project › file` when a project exists (else the file),
  deterministic feature URI keyed by project+file (file URI keeps the scenario
  URI as today), rule = describe path joined by ` › ` (falling back to the file
  when none). Specs without `file` inherit the enclosing suite file as today;
  a spec run in several projects yields one feature per project+file; run-level
  errors stay the Playwright errors feature. Scenario URI/file/line/tags and
  summary sorting stay unchanged; summary `feature`, HTML feature grouping and
  baseline identity reflect the chosen mode. Default project mode bytes are
  unchanged. Baseline identity requires the same Playwright grouping mode on
  both sides; switching `--playwright-group-by`/`playwrightGrouping` changes
  feature names/identity and requires re-baselining (migration note). Tests:
  adapter fixture multi-file project/multi-project same file/inherited file/no
  project/outlines; summary/HTML/baseline/browser; docs `PLAYWRIGHT-JSON.md`,
  `AGENT-INTERFACE.md`, `--help`; host row 3 (Playwright).

### 8.2 S14 — Slowest scenarios panel

Opt-in report panel:

- CLI `--slowest <n>` (strict `^[1-9]\d*$`, 1–50, requires `--out` or `--pdf`;
  otherwise exit 2 before writes) and API `slowest?: number` only on
  `ReportFileOptions` for `renderReport` and on `GenerateReportOptions` for
  `generateReport`; it SHALL NOT appear on `SummaryOptions` for
  `summarizeReport` or on `RenderReportOptions` for `CucumberHtmlStream`. Invalid
  API value throws a clear error before rendering. Existing default bytes
  unchanged.
- Server-rendered section in the Report view after the incident and baseline
  panels (before triage), shown only when the option is set and at least one
  executed, non-skipped scenario exists. It lists at most `n` executed,
  non-skipped scenarios ordered by `durationMs` descending, tie-broken by
  display URI then raw scenario name, showing rank/feature/scenario label/
  status/duration/source; the scenario label is the pickle name with the
  outline example label/coordinate included (the Gherkin AST node name is not
  a separate scenario label); rows link to the existing `#scenario-X-Y`
  anchors (no new client JS); no unexecuted or skipped-status rows; escaped
  text; localized heading/note/aria (en/de catalog keys; `report.slowestNote`
  `{count}` is the number of rows actually shown = min(requested n, executed
  non-skipped scenarios), not requested n); visible in static, print and PDF;
  reuses existing panel/list styles (the feature name uses the existing muted
  `triageMore` class from `REPORT_CSS` so it is visually distinct from the
  scenario label without `BASELINE_CSS`) and adds no option-specific CSS at
  S14; the option-independent shared report-shell CSS is pinned with the default
  report, so later intentional shared-shell CSS revisions re-pin no-flag bytes
  (pin conditional asset size evidence and run PCA checkpoint). The
  list is static and does not follow client search/status/tag filters; S26
  resolves the shared-filter residual by hiding the whole panel like
  triage/sources while any shared search/tag/status/preset state is active and
  restoring it when cleared (no row-level filtering; `?change=` alone leaves
  the slowest panel visible, a combined active shared filter hides it, and
  independent baseline `?change=` awareness remains excluded with a backlog
  trigger; recorded in `docs/BACKLOG.md`).
- Tests: unit ordering/ties/cap/empty/no-flag bytes/localized/escaped names;
  e2e at 320/200%, static, print, no-JS, feature-label visual distinction
  with/without baseline, dark, print and 320 px; docs/help/AGENT-INTERFACE/
  I18N; host report-shell rows.
- Budget note (2026-12-22): the S14 slowest-panel candidate measured
  `dist/cli.js` 484,868 B and `dist/index.js` 413,617 B, over the earlier
  481,500/411,000 B ceilings. The user approved raising the 0.9.0 ceilings to
  `dist/cli.js` 487,500 B and `dist/index.js` 416,800 B (compat unchanged
  18,715/306 B; `preChangeBytes` stay 423,054/370,611 B) covering S14/S24/S25.
  The S14 review-fixer final build measured `dist/cli.js` 484,802 B (headroom
  2,698 B) and `dist/index.js` 413,284 B (headroom 3,516 B) within the same
  ceilings. The 2026-12-22 fresh public-safe market check found no peer matching
  or exceeding Tolkira across all tested axes (peers can lead on specific
  axes); Tolkira remains the smallest feature-rich single-file offline report
  on the tested shared fixtures (qualified tested-fixtures claim, not an
  unqualified equal-feature claim); S20 re-baselines final 0.9.0 sizes.

### 8.3 S15 — Email configurable failure cap (B-026)

- CLI `--email-limit <n>` (strict positive integer 1–50, requires `--email`,
  default 5; invalid/missing email exits 2 before writes). API
  `EmailOptions.maxFailed?: number` (integer 1–50, default 5; invalid throws a
  clear error naming `maxFailed`).
- `renderEmail` lists the first `maxFailed` failed scenarios in summary order
  (same fields as today), and uses the existing localized `email.moreFailures`
  plural for `failed.length - shown`; no new catalog key. HTML structure/labels
  unchanged; default 5 output byte-identical to 0.8.0. A typical standard
  summary remains under 100 KB even at 50 long (200-char) names, while
  escape-heavy names or messages can exceed it; assert the typical budget. CLI docs/help/
  EMAIL/AGENT-INTERFACE; capabilities defaults/limits remain unchanged
  (document in help/API only; no capabilities byte change in this slice). Host
  email rows; UXR wrap/long list checks.

### 8.4 S16 — Email opt-in short failure snippets (B-025 subset)

- CLI `--email-errors` boolean requires `--email`; API
  `EmailOptions.includeErrors?: boolean` default false. Default email bytes
  unchanged.
- When enabled, each listed failed scenario shows one short failure snippet:
  use the shared failure-message selection (first failing step message, then
  first non-passed/non-skipped message, fallback omitted if empty), strip
  ANSI/OSC/C0/C1/bidi, collapse newlines/whitespace to single spaces, cap at
  200 code points with an ellipsis, HTML-escape; no attachment content/step
  bodies. New localized label key `email.errorLabel` (`Error` / `Fehler`).
  Document that snippets are producer text and unredacted (B-068), opt-in only,
  and that typical bodies stay under the 100 KB budget while escape-heavy names
  or messages can exceed it. Tests: hostile HTML/ANSI/
  bidi/surrogate/long message/locale/off-by-default byte identity/size budget.
  Docs EMAIL/I18N/AGENT-INTERFACE; host email rows; ILA/UXR/SEC/DAR.
- Budget (2026-12-22): S16 initially measured `dist/cli.js` 488,957 B and
  `dist/index.js` 416,901 B; after reuse/compaction the build measured
  488,794 B / 416,770 B. Under the recorded 2026-12-22 lead budget decision
  (fresh public-safe market comparison: no peer with an equal or superset
  feature list; qualified smallest feature-rich single-file report on the
  tested fixtures; the ceiling is an engineering budget), only `dist/cli.js`
  was raised stepwise from 487,500 B to 489,500 B (706 B headroom);
  `dist/index.js` stays 416,800 B (30 B headroom), compat stays 18,715/306 B,
  client stays 17,000 B. Parity fixture/ceilings updated explicitly; S20
  re-baselines final 0.9.0 sizes.

### 8.5 S17 — PDF paper format (B-030)

The S17/S18 design follows the MODIFIED `pdf-export`/`cli-api` requirements:
the default PDF remains A4, header-free, no page numbers, and the existing
`PdfOptions` defaults stay unchanged; `format`, `header`, `pageNumbers` and
`title` are additive opt-in options, and existing option/print-state pins are
updated in S17/S18 rather than only adding new tests.

- CLI `--pdf-format a4|letter` (exact lowercase, requires `--pdf`; invalid
  exits 2 before writes); API `PdfOptions.format?: 'a4' | 'letter'` default
  `a4`; invalid API value throws. Maps to Chromium `format: 'Letter'` or `A4`;
  12 mm margins and other print options unchanged; `preferCSSPageSize` stays.
  Without the flag options/PDF bytes are unchanged. Tests mock the PDF engine
  to pin format and CLI validation; PDF integration smoke generates Letter and
  checks page dimensions/host record without adding a dependency. Docs/PDF/
  AGENT-INTERFACE/help; host print/PDF rows; UXR.

  Implementation (2026-12-22; reviews PASS: initial SCR/CR/STR/UXR PASS, DAR
  blocker fixed and DAR re-review PASS on `5f15859`): `PdfOptions.format?: 'a4' |
  'letter'` defaults to A4, rejects invalid values before `loadChromium`, and
  maps `'letter'` to Chromium `format: 'Letter'`; `--pdf-format a4|letter`
  (exact lowercase, needs `--pdf`, invalid/empty/missing exits 2 before
  reads/writes) maps to plan `pdfFormat` (absent by default), passes
  `{ format: 'a4' }`/`{ format: 'letter' }` when explicit and leaves default
  options undefined; docs/help updated and stale Letter-not-exposed wording
  removed. Budget: initial 489,830/416,996 B, reuse/compaction 489,813/416,979 B
  (historical pre-review-fixer); the S17 review fixer JSDoc update added 10 B
  to each bundle, giving 489,823/416,989 B; under the recorded 2026-12-22 lead
  budget decision both ceilings were raised stepwise to `dist/cli.js` 490,500 B
  (headroom 677 B) and `dist/index.js` 417,500 B (headroom 511 B); compat stays
  18,696/300 B under 18,715/306 B
  ceilings and `CLIENT_SCRIPT` stays 16,604/17,000 B; parity fixture/script/pins
  updated explicitly. Fresh 2026-12-22 public-safe market comparison: no peer
  with an equal or superset feature list; Tolkira remains the qualified smallest
  feature-rich single-file offline report on the tested shared fixtures (peers
  can lead on specific axes; the bundle ceiling is an engineering budget, not a
  market-relative requirement). Host rows 1-5 passed on built `dist/cli.js`
  (A4 595.92x842.88 pt, Letter 612x792 pt, 12 mm insets, old 0.8.0 default shape
  parity); evidence in `s17-evidence.md`. S20 re-baselines final 0.9.0 sizes.

### 8.6 S18 — PDF header and page numbers (B-021/B-022)

- CLI `--pdf-header` (boolean) and `--pdf-page-numbers` (boolean), both require
  `--pdf`; API `PdfOptions.header?: boolean`, `pageNumbers?: boolean`,
  `title?: string` (header label; default `Tolkira report`; ignored when header
  false). Invalid/combined-without-pdf CLI usage exits 2 before writes.
- When neither option is enabled, keep `displayHeaderFooter: false` and
  identical PDF options/bytes. When either is enabled, set
  `displayHeaderFooter: true` with templates:
  - header: empty `<span></span>` unless `header`; otherwise a centered,
    escaped text span (inline style, 8 px, no color URL/date) built from the
    sanitized/capped title (strip controls/bidi, max 200 code points, HTML
    escape `&<>"'` so the title cannot inject markup into Chromium's template);
  - footer: empty unless `pageNumbers`; otherwise centered
    `<span class="pageNumber"></span> / <span class="totalPages"></span>` with
    the same inline style. Page numbers are language-neutral, so no catalog key
    is added; no browser URL/date/footer text is exposed.
- CLI passes the resolved report title (`--title` or default) to the PDF
  renderer; API uses `title`. Tests: mock engine captures `displayHeaderFooter`,
  header/footer templates, hostile title escaping, disabled flags leave options
  untouched, CLI validation; PDF e2e smoke with header/page numbers and host
  records; docs/PDF/AGENT-INTERFACE/help; SEC template-injection review; host
  print/PDF rows.
- Implementation (2026-12-22, Red `e8511ad`): `src/pdf.ts` validates
  `header`/`pageNumbers`/`title` types before engine launch, reuses
  `sanitizeSingleLineText`/`truncateCodePoints`/`escapeHtml`, defaults title to
  `Tolkira report`, neutralizes attribute-like `onerror=` text in the escaped
  header, and keeps the exact default print object when both flags are off;
  `src/cli/args.ts`/`plan.ts`/`execute.ts` add the booleans, require `--pdf`
  before reads/writes, keep plan properties absent by default and forward only
  the enabled options. Docs/help updated; capabilities/default report/summary
  bytes/catalogs unchanged. Intentional pins: help/bare usage 3,467 B
  (`8920a6bf…`), parity manifest `0768b0f3…` (74 declarations / 81 dist entries /
  100 tarball entries; `dist/pdf.d.ts`, `dist/cli/plan.d.ts`, `dist/cli/args.d.ts`
  changed; public declaration hashes and report hash `df1f7203…` unchanged;
  `dist/index.d.ts` unchanged), ceilings raised stepwise to `dist/cli.js`
  493,000 B / `dist/index.js` 419,000 B (measured after reuse/compaction
  491,892 B / 418,079 B; headroom 1,108 / 921 B) under the recorded 2026-12-22
  lead budget decision with the fresh public-safe market comparison (no
  equal/superset peer; qualified smallest feature-rich single-file offline
  report on the tested shared fixtures; peers can lead on specific axes; bundle
  ceiling is an engineering budget); compat 18,696/300 B under unchanged
  18,715/306 B ceilings and `CLIENT_SCRIPT` 16,604/17,000 B unchanged; S20
  re-baselines. PDF/print host rows 1–5 passed on built `dist/cli.js` with the
  pinned 0.8.0 host inputs (A4/Letter header+page numbers, German variant,
  default shape/report byte parity, no URL/date/Page N of M, no temp files);
  one Red e2e test-defect correction recorded in `red-run-s18.md`/`s18-evidence.md`
  (whitespace-normalized PDF text compared to a non-normalized expected title;
  all intent/assertions preserved). Evidence: `s18-evidence.md`.

### 8.7 S19 — B-076 final attempt label

- When a scenario has earlier attempts (`earlierAttempts.length > 0`), scenario
  detail metadata and the incident panel show the localized `Final attempt`
  label instead of `Attempt: <raw attempt + 1>`; earlier attempts keep their
  positional labels. Add catalog key `report.finalAttemptMeta` (`Final attempt`
  / `Letzter Versuch`). Single-attempt scenarios keep the existing
  `Attempt: <n>` bytes; summary `attempt` stays the raw attempt index; docs
  `PLAYWRIGHT-JSON.md`/`AGENT-INTERFACE.md`/`I18N.md` updated. Tests: unit
  render for retried and non-retried, e2e retry evidence, German locale,
  default non-retried characterization bytes unchanged. Report-shell host rows
  or approved exception.

## 9. Release preparation (S20) and scope boundaries

S20 (after every slice including S21, S22, S23, S24, S25 and S26 is green and reviewed, and S28 before tag; S27 is independent dev tooling and not a dependency). Maintained status on 2026-12-24 (supersedes the 2026-12-23 pending snapshot): S20-A (`c6218ca`, reviews all PASS), immutable-release enablement (`enabled: true`), S20-B, S20-C task 21.3 and S28 all completed before tag (pre-tag CI run `51490234198` on `045cf60` all 9 jobs `success`); tag `v0.9.0` was cut on `045cf60`, release workflow run `51494298067` succeeded and 0.9.0 was published to npm (`latest` = `0.9.0`) and GitHub Releases (immutable, 5 SHA-verified assets); task 21.5 post-approval online and offline attestation verification PASSed on 2026-12-24 and meta-issue #38 is closed:

- bump package version to `0.9.0` (package.json and lockfile), update README
  current release links/screenshot references if needed, update
  `docs/AGENT-INTERFACE.md` capabilities/manifest/version examples so pinned
  doc tests pass;
- add `docs/CHANGELOG.md` `[0.9.0]` section grouped Added/Changed/Fixed/
  Security with migration notes: no breaking schema; summary schema 2 additive,
  history schema 1/2 additive revision, manifest/capabilities schema 1 additive;
  list intentional default changes (B-078 + SVG ReDoS, B-069, B-067, B-076
  retried rows, CSP end-tag parser S21, B-085 flattened history I/O error
  details, GitHub annotation sanitisation, CI labels, baseline-present outputs,
  S24 client-script incident-panel filter visibility fix, S25 collapsible
  incident panel, S26 client UI bug fixes)
  and all
  new opt-in flags; include the S22 property-test outcome, S23
  CodeQL/test-hygiene outcomes and S24/S25/S26 bug-fix outcomes; include baseline
  migration notes for featureless `feature: ""` and blank/whitespace-only
  real-feature-name baselines and Playwright grouping-mode baselines; other
  stored baseline URIs are re-normalised through `displayUri` when compared, so
  mismatches arise only where the fallback feature changed or the old stored
  display text, after re-normalisation, still differs from the current display
  text; old baseline fallbacks may still render stale user-name text until
  re-baselined with 0.9.0 (no automatic migration); record S7's override of
  B-078's dedicated-change
  note, CodeQL weekly-schedule override of B-073, Scorecard public
  publishing (`publish_results: true`, job-scoped `id-token: write`, no new
  weekly cron) and the S20 release attestation/immutability decisions; user
  must approve the final 0.9.0 release before tag/stage/publish per AGENTS;
- **Release asset attestation/provenance (S20/D11):** add a separate non-build
  `attest` job after `package` (needs `package`) in the release workflow, and
  make `publish` need both `package` and `attest` so publishing waits on
  attestation:
  - no checkout, no `npm ci`, no build/pack, no `NPM_TOKEN`, no secrets;
    downloads the same-run `tolkira-release` and `tolkira-sbom` artifacts and
    verifies the tarball digest against the `package` job output;
  - permissions: `contents: read`, job-scoped `id-token: write`,
    `attestations: write`, plus `artifact-metadata: write` only if
    upstream-verified required for file subjects at implementation (record
    upstream evidence before pins/tests; do not guess);
  - runs pinned upstream-verified `actions/attest` (verify upstream action
    metadata, peeled SHA and version comment at implementation; no guessed
    pins; `actions/attest-build-provenance` is the legacy wrapper and not used
    for new code; if upstream verification fails, update and approve this
    contract before any fallback such as cosign/Sigstore `sign-blob --bundle`;
    no silent fallback) for the tarball and CycloneDX SBOM (per-asset provenance
    attestations for
    per-asset bundle files or one multi-subject attestation; choose one and pin
    with tests); deterministic bundle names such as
    `tolkira-<version>.tgz.sigstore.json` and
    `tolkira-sbom.cdx.json.sigstore.json` (verify content format before
    naming); uploads `tolkira-provenance` (`if-no-files-found: error`, 14-day
    retention), timeout and no `continue-on-error`;
  - keep `package` at `contents: read` only and `publish` with no
    checkout/build/pack/package check/smoke/SBOM and only `NPM_TOKEN`; `publish`
    SHALL need `[package, attest]` so no package is staged unless attestation
    succeeds; `attest` is the only new token-bearing job; update the workflow
    token-scope/ordering contract and tests (`test/release-workflow.test.ts`,
    `test/workflow-config.test.ts` and shared helpers) and fold the Scorecard
    suite into `test/scorecard-workflow.test.ts` per the S11 test-file trigger;
    actionlint/zizmor must accept the new action and permissions without
    unreasoned suppression;
  - update `CONTRIBUTING.md` release steps: after approval/staging, the
    maintainer downloads `tolkira-provenance` from the release run and attaches
    the checked tarball, `.sha256`, SBOM and `.sigstore.json` bundle(s) to the
    GitHub Release (no workflow-created release); document
    `gh attestation verify tolkira-<version>.tgz --repo Silasoa/tolkira` and
    the `--bundle <file>` offline variant for both assets; update `SECURITY.md`,
    `docs/ARCHITECTURE.md`, changelog and backlog; live attestation
    verification is a post-approval step and must be reported, never by
    creating a tag or release early;
  - **Immutable releases (executed 2026-12-23):** prior
      `GET /repos/Silasoa/tolkira/immutable-releases` returned
      `{"enabled":false,"enforced_by_owner":false}` (2026-12-22); the user
      approved enabling it on 2026-12-22. The coordinator verified the
      release-workflow asset-before-publish ordering check and ran
      `PUT /repos/Silasoa/tolkira/immutable-releases` on 2026-12-23, with
      post-enablement GET read-backs returning
      `{"enabled":true,"enforced_by_owner":false}` on 2026-12-23. Enablement
      applies only to releases published after enablement, not retroactively
      to existing releases; there is no retroactive mutation/signing of older
      releases and the workflow/tests never change the setting;
  - **Scorecard (upstream source verified 2026-12-23):** `releasesAreSigned`
    `signatureExtensions` already includes `.sigstore.json`; only
    `releasesHaveProvenance` looks for `.intoto.jsonl`. `Signed-Releases`
    scores over the last five releases with assets (`releaseLookBack = 5`),
    and immutable releases count like provenance (score 10), so attached
    `.sigstore.json` bundles earn credit without `.intoto.jsonl` while
    Signed-Releases improvement is still gradual over the last five releases
    as older unsigned releases leave that window; no retroactive
    signing/backfill;
- verify `THIRD-PARTY-NOTICES.md` matches bundled components (expected
  unchanged unless dependency updates from outside this bundle); update only if
  the bundled version/license changed; `package:check` confirms packed entries;
- re-baseline build-parity fixture/declaration/bundle budgets deliberately for
  0.9.0 and record pre/post sizes; public declarations changed additively
  across slices, re-pinned per slice and confirmed at release; the 2026-12-20
  user-approved B-088 exception (superseding the 2026-12-19 +6% approval and
  the earlier 2026-12-20 +8% approval) allows +10% over the 0.8.0 baseline
  for `dist/cli.js` (pre 423054 B, ceiling 465359 B) and `dist/index.js`
  (pre 370611 B, ceiling 407672 B) only, while compat bundles stay at +2%
  (300/306 B, 18349/18715 B); after the measured S9 round-5 overflow
  (470322 B) the user approved a later 2026-12-20 one-time S9 step raising
  `dist/cli.js` only to +12% over the 0.8.0 baseline (ceiling 473820 B,
  headroom 3498 B) while `dist/index.js` stays at +10% (ceiling 407672 B)
  and compat stays at +2%; further CLI growth needs trimming or a new
  explicit user approval; on 2026-12-21 the user approved the S9 round-13
  budget decision raising the 0.9.0 ceilings to `dist/cli.js` 479500 B and
  `dist/index.js` 409500 B (compat stays 18,715/306 B; `preChangeBytes` stay
  423054/370611 B), with round-13 measured bundles 479,320 B (headroom 180 B)
  and 409,385 B (headroom 115 B); round 14 remeasured 479,396 B (headroom
  104 B) and 409,461 B (headroom 39 B) within the same ceilings; on
  2026-12-22 the user approved the S21 readable-scanner budget decision
  raising the 0.9.0 ceilings to `dist/cli.js` 481500 B and `dist/index.js`
  411000 B (the readable scanner measured 480,752/410,807 B before S22 fixes
  against the old 479,500/409,500 B ceilings; compat stays 18,715/306 B;
  `preChangeBytes` stay 423054/370611 B; built headroom 653/98 B); the
  2026-12-20 market comparison found no peer with an equal feature list and
  Tolkira remains the smallest feature-rich single-file report on the tested
  fixtures; on 2026-12-22 the user approved raising the 0.9.0 ceilings to
  `dist/cli.js` 487500 B and `dist/index.js` 416800 B (compat stays
  18,715/306 B; `preChangeBytes` stay 423054/370611 B) for S14/S24/S25 after
  the S14 slowest-panel candidate measured 484,868 B and 413,617 B (headroom
  2,632/3,183 B; S14 review-fixer final build 484,802/413,284 B, headroom
  2,698/3,516 B); the 2026-12-22 fresh public-safe market check found no peer
  matching or exceeding Tolkira across all tested axes (peers can lead on
  specific axes); Tolkira remains the smallest feature-rich single-file offline
  report on the tested shared fixtures (qualified tested-fixtures claim); S15
  interleaved after S25 and S16 after S15: S16 measured 488,957/416,901 B,
  compacted to 488,794/416,770 B, and under the recorded lead budget decision
  raised only `dist/cli.js` stepwise to 489,500 B (headroom 706 B) while
  `dist/index.js` stays 416,800 B (headroom 30 B; compat 18,715/306 B; client
  cap 17,000 B unchanged); S17 then measured 489,830/416,996 B, compacted to
  489,813/416,979 B, and under the recorded 2026-12-22 lead budget decision
  raised both ceilings stepwise to the historical 490,500/417,500 B (post-fixer
  measured 489,823/416,989 B, headroom 677/511 B; compat 18,696/300 B under
  unchanged 18,715/306 B ceilings; client 16,604/17,000 B); S18 then measured
  491,908/418,095 B, compacted to 491,892/418,079 B, and raised both ceilings
  stepwise to the S18-time 493,000/419,000 B (historical; headroom 1,108/921 B;
  S18 evidence); S20-B re-baselined the fixture on 2026-12-23 to measured 0.9.0 sizes with standard +2% ceilings (cli 492,729/502,583 B, index 418,916/427,294 B, compat 18,696/19,069 B and 300/306 B, retiring the temporary 493,000/419,000 B overrides and pinned 0.8.0 `preChangeBytes`; pre/post sizes in BACKLOG B-088/B-072 and `s20-evidence.md`);
- update `docs/BACKLOG.md`: resolve B-050, B-067, B-069, B-077, B-078 (record
  S7 Focus-Bundle override of the dedicated-change note), B-073 (CodeQL
  advanced workflow README, weekly-schedule override recorded, Scorecard
  publishes public results with `publish_results: true`/`id-token: write` on
  its job and keeps no new weekly cron; dependency-review still deferred),
  B-030, B-021/B-022, B-026, B-076, B-070 (explicitly deferred) and the
  0.8.0 MKT review; record S22/S23 outcomes (B-073 property tests in 0.9.0 S22
  for four parsers; B-085/B-086/B-087/B-090 resolved; B-095/B-096/B-097
  resolved only after fixes verified and S23 dismissals executed following the
  2026-12-22 approval; immutable releases enabled in S20 following the
  2026-12-22 approval after release-workflow asset-before-publish
  ordering/read-back verification) and S24/S25/S26 outcomes (incident panel
  follows active filters; collapsible incident panel default expanded; S26 UI
  query/cap/note/deep-link/URL/slowest-filter fixes; update the "Incident panel
  UX follow-ups" local-backlog entry to record resolved findings and keep the
  remaining deferred findings/triggers incl. UI-6, baseline combined cases,
  tabs roving tabindex, Expand-all filtered rows and incident noise/open
  attachments); mark S27 dev tooling availability if landed (not a release
  gate); mark
  B-025 partial; record deferred entries/reasons (B-023,
  B-024, B-025 remainder, B-027, B-028, B-029, B-020, dependency-review,
  Playwright remaining triggers, JUnit file extraction, etc.) with triggers per
  project rules; record CodeQL default-setup disabled admin-switch evidence
  (`state: not-configured`, verified 2026-12-22; advanced run `50934069483` on
  `3e815ed` green with SARIF uploaded), Scorecard public-results/badge docs,
  and the complete open CodeQL alert inventory (32 open CodeQL alerts, 2026-12-22
  snapshot; plus 11 separate open Scorecard code-scanning alerts #37–#47 created
  2026-12-22T12:17:23Z, not CodeQL/B-097 findings): inherited default-setup #1
  fixed by S7 (verified fixed 2026-12-20), #3 fixed by S21's `src` change, #6
  fixed in S23's test helper (not fixed by S21's `src` change), #2/#4/#5
  dismissed test-only;
  advanced-run #7–#36 (run `50934069483` on `3e815ed`) source #12/#13 fixed in
  S23 (B-095), scripts #7–#11 fixed in S23 (B-096), tests/fixtures #14–#36
  fixed in S23 (B-097: #14–#23/#34 test-code fixes, #6 helper fix, #24–#33/
  #35–#36 dismissed as `used in tests` on 2026-12-22 after post-push test-code
  fixes/verification and read back, follow-up #48–#50 fixed); record the
  release attestation/provenance/immutability/gradual
  Scorecard notes (immutable releases enabled in S20 after release-workflow
  asset-before-publish ordering/read-back verification) and post-approval live
  verification;
- run `docs/DROP-IN-VALIDATION.md` full five-row matrix on the packed 0.9.0
  tarball with pinned hosts, record results/exception rules; run pre-release
  audit checks from AGENTS (identities, secret scan categories, `gh api`
  alert check, `gh secret list`, `npm view maintainers`, committed screenshots
  /release notes check); `npm run hygiene`, `npm run check`,
  `npm run package:check`, `npm run test:e2e` all green; final review including
  MKT; post-approval live attestation/verification (`gh attestation verify`
  online and `--bundle` offline) is recorded after the user approves the 0.9.0
  tag/release, never by creating a tag or release early; **no tag, stage or
  publish without explicit user approval for 0.9.0**.

## 10. Decisions D1-D10, D10b, D11, D12 and D13

D1–D10 and D10b were decided by the user on 2026-12-19; D11 was decided on
2026-12-22, together with the two formerly pending action gates: dismissing
golden-fixture CodeQL alerts #24–#33/#35–#36 (S23/B-097) after test-code fixes
and verification (executed 2026-12-22; 12 alerts dismissed and read back), and
enabling GitHub immutable releases (S20) after release-workflow
asset-before-publish ordering/read-back verification (executed by the
coordinator on 2026-12-23; GET `{"enabled":true,"enforced_by_owner":false}`,
new releases only; task 21.5 live verification executed and PASSed on
2026-12-24 after explicit per-version 0.9.0 approval). No design decision or pending user approval
remains open before implementation. PIR + DXR and Red tests still gate code;
PIR and DXR blind reviews of the S22/S23/S20 contract additions PASSed on
2026-12-22 (contract 4d53117, clarifications aad9f9d).

### D1 — Summary schema evolution
- **Decision (user, 2026-12-19):** (a) additive optional fields under schema 2
  behind `--details`.
- **Why:** keeps default bytes, old readers and 0.8 baselines compatible,
  avoids a breaking version bump, and matches the project's additive schema-2
  precedent (`example`, `change`, diagnostics). No schema 3; the schema-3 and
  separate `--model` file options were not chosen.
- **Effects:** new optional types/declarations re-pinned; baseline reader
  ignores fields; docs list fields/key order; strict consumers must tolerate
  optional additions.

### D2 — `--fail-on` gate semantics
- **Decision (user, 2026-12-19):** (a) six non-passing statuses, trigger when
  any executed scenario status is listed **or** overall `summary.status` is
  listed (so hook-only failed run is `failed`, not `unknown`; empty/no-failed-
  hook run is `unknown`; unexecuted rows never match individually), dedicated
  exit 3 after all writes, CLI-only.
- **Why:** matches actual overall/scenario status semantics, unique exit 3
  distinguishes gate from parse/write failure, CLI-only avoids surface creep.
- **Effects:** docs/help/capabilities/tests updated; manifest optional `gate`;
  CI workflows that treat non-zero as failure work as intended; default exit 0
  preserved; API consumers evaluate summary themselves; S2 updates the agent
  snippet exit-code copy and runs PSA.

### D3 — CI annotation opt-in, providers, sanitisation, labels
- **Decision (user, 2026-12-19):** all three CI items: (a) source properties
  only under `--details`; GitHub + generic; Azure unchanged; `--ci-out`
  Markdown-only; (b) unconditional security sanitisation of GitHub annotation
  text/C0/CRLF escaping; (c) CI label alignment (`Test time`, `scenarios with
  results` in Markdown/GitHub/Azure/generic) as an intentional copy-byte change.
- **Why:** sanitisation is a security fix and label alignment is a copy
  correction; they are separable changes with different justifications and
  byte effects. Docs/CI.md must state `file=` is a best-effort report-relative/
  de-homed display URI, not a guaranteed workspace path.
- **Effects:** `--ci generic` new format; GitHub escaping/sanitisation tests;
  Markdown details lines only with `--details` and singular/plural `Retries:`;
  CI label pins/docs updated including generic `tolkira: summary:`; Azure
  remains location-less.

### D4 — Baseline depth and report filter
- **Decision (user, 2026-12-19):** (a) named lists in summary/HTML/Markdown CI
  plus conditional report change filter with URL state; conditional baseline
  CSS/script so no-baseline report bytes stay identical; email baseline depth
  deferred; filter `changed` matches any `change` claim.
- **Guardrail:** if conditional integration cannot preserve default
  bundle/bytes, stop and ask user before accepting a default byte change.
- **Effects:** baseline-present outputs intentionally re-pinned; new en/de
  catalog keys; filter e2e/URL tests; summary arrays foundation for email later.

### D5 — `--index` contract
- **Decision (user, 2026-12-19):** (a) CI Markdown body + `## Artifacts`
  relative RFC 3986 links, written before manifest (which lists `index`); the
  index links a requested manifest written after it; cross-volume links reject
  at plan time before writes.
- **Why:** gives mutual discoverability between index and manifest; a later
  manifest write failure leaves the planned link and exits 1 with the documented
  partial-output behavior. No absolute fallback links and no omission of the
  manifest link.
- **Effects:** new write order/confirmation/error/manifest kind/capabilities
  output; docs/tests cover the planned manifest link and later-failure state;
  no default bytes change.

### D6 — Manifest, capabilities and history alignment
- **Decision (user, 2026-12-19):** (a) manifest schema 1 adds optional failure
  line/column, gate, index kind; capabilities schema 1 adds `ci-generic`,
  `index`, `exitCodes.gate: 3`; history schema 1/2 adds optional `revision?`
  when detail summary has one, derived by the shared entry builder (omit empty
  after trim/strip; reader rejects `""`; `buildHistoryRun` and `generateReport({
  details: true, history })` parity); `--details`+`--history` requires a
  machine/CI surface; history without HTML remains deferred.
- **Why:** all additions are additive within existing schemas, capabilities
  remains the discoverable surface, and B-050/history triggers are satisfied
  without a schema bump.
- **Effects:** docs examples/capability tests updated intentionally; history
  default bytes/ids unchanged; `--out --history --details` alone exits 2 and is
  documented; deferred history-without-HTML remains a backlog trigger.

### D7 — Hardening behaviour
- **Decision (user, 2026-12-19):** (a) B-078 handle-only bounded logo read +
  linear/backtracking-free SVG prefix scanner (CodeQL alert #1; S7 overrides the
  backlog dedicated-change note), B-069 synthetic feature rows in HTML and
  summary with feature fallback populated (old featureless `feature: ""` and
  blank/whitespace-only real-feature-name baselines re-baselined), B-067
  canonicalize-then-redact display hardening (fixed-point gap-transparent
  decode, VT-style terminal stripping, leading-GAP retention and letter-only
  substitution, gap-aware one-pass home/authority/drive/dot rules with scoped
  authority `@` fold preserving ordinary path `@`; clean relative byte identity
  and scheme-like relative fast path; decoded canonical absolute display;
  stored baseline URIs re-normalised through `displayUri` when compared, so
  mismatches arise only where the fallback feature changed or the old stored
  display text, after re-normalisation, still differs from the current display
  text, and old baseline fallbacks may still render stale user-name text until
  re-baselined with 0.9.0; no automatic migration), S21 HTML-compliant CSP
  script end-tag scanner (inherited CodeQL alert #3 fixed by S21's `src`
  change; inherited alert #6 was test-only at `test/baseline-s4-helpers.ts:52`,
  not fixed by S21's `src` change and fixed in S23's test helper; #2/#4/#5
  dismissed test-only; advanced-run alerts #7–#36 were handled in S23
  (B-095–B-097), completed 2026-12-22).
- **Why:** fixes the actual safety/correctness holes and the inherited source
  alert (#3), keeps HTML and summary consistent for baseline identity, and
  respects the B-068 scope boundary; advanced-run source findings #12/#13 were
  fixed in S23 B-095. B-078 override is recorded because the user approved the
  Focus Bundle containing it.
- **Effects:** targeted tests/fixtures and docs; B-078 errors exit 2 and SVG
  ReDoS fixture/regression test; B-069/B-067 migration notes; S21 CSP tests;
  B-067 conformance/perf tests and host rows.

### D8 — Security tooling
- **Decision (user, 2026-12-19):**
  - **CodeQL:** GitHub **advanced configuration** via committed
    `.github/workflows/codeql.yml` (strongest custom setup:
    `javascript-typescript` + `actions`, `security-and-quality` if supported
    else `security-extended`, push/PR/weekly schedule/dispatch, least privilege
    with actions read as needed, SHA pins verified upstream, admin API switch to
    disable the then-enabled GitHub default setup; weekly schedule explicitly
    overrides B-073's no-new-weekly-job preference and S20 updates B-073).
    Final state (2026-12-22): default setup disabled (`state: not-configured`,
    verified by GET), advanced run `50934069483` on `3e815ed` succeeded with
    SARIF uploaded; CodeQL alert inventory at approval (32 open CodeQL alerts,
    2026-12-22 snapshot) split into inherited default-setup #1 fixed by S7
    (verified fixed 2026-12-20), #3 fixed by S21's `src` change, #6 fixed in
    S23's test helper (not by S21's `src` change), #2/#4/#5 dismissed
    test-only, and advanced-run #7–#36 source #12/#13 (B-095), scripts #7–#11
    (B-096), tests/fixtures #14–#36 (23 findings, B-097) handled in S23
    (completed 2026-12-22; golden-fixture #24–#33/#35–#36 dismissed as
    `used in tests` after post-push verification and read back; see
    `s23-evidence.md`). Separately, Scorecard SARIF uploads added 11 open
    Scorecard code-scanning alerts #37–#47
    (created 2026-12-22T12:17:23Z; not CodeQL/B-097 findings).
  - **Scorecard:** publish results publicly (`publish_results: true`) with
    `id-token: write` scoped to the Scorecard analysis job for the OpenSSF
    Scorecard API/badge; push to main + `workflow_dispatch` only (no new weekly
    repo cron, honours B-073; docs/comments state results are public and note
    upstream workflow restrictions/experimental `workflow_dispatch`), least
    privilege, SARIF upload.
  - **Dependency-review-action:** deferred pending an approved
    licence/severity policy.
- **Why:** strongest scanning for CodeQL, public Scorecard visibility/badge as
  the user chose, tokens scoped to their jobs (release publish keeps
  `NPM_TOKEN` exclusively), no new weekly repository cron beyond the recorded
  CodeQL override, and no arbitrary dependency policy.
- **Effects:** two new workflows and workflow tests scanning all workflows;
  GitHub default setup disabled via admin API switch with evidence (`state:
  not-configured`, verified 2026-12-22; advanced run `50934069483` on `3e815ed`
  green with SARIF uploaded); `id-token: write` only in the release publish job
  and Scorecard analysis job per D8 (D11/S20 additionally allows it in the
  release attest job and allows `attestations: write`, plus upstream-verified
  optional `artifact-metadata: write`, only in release attest); Scorecard
  publishes public results/badge and its expected branch-protection finding
  remains a repo-setting observation; actionlint/zizmor and tests cover
  publishing restrictions; B-073 updated in S20.

### D9 — Product win subset
- **Decision (user, 2026-12-19):** (a) Playwright file grouping (same grouping
  mode baseline identity) + slowest scenarios (`slowest` only on file report
  options, not summarize/stream; note count = shown rows); email cap + opt-in
  error snippets; PDF A4/Letter + header/page numbers.
- **Why:** each chosen item is opt-in (or bug-fix scoped), testable without new
  dependencies, and keeps default bytes/budgets; the remainder is deferred with
  explicit triggers. Email error snippets are opt-in and documented unredacted.
- **Effects:** flags/options/API/catalog keys/docs/tests; email/PDF host rows;
  PDF header title escaping/security tests; no new runtime dependency.

### D10 — Docs cleanup, quick fix and release scope
- **Decision (user, 2026-12-19):** (a) include B-076 final-attempt label only,
  **explicitly defer B-070**; docs/positioning cleanup as approved; S21 before
  S20 local release prep with tag/stage/publish needing separate explicit user
  approval.
- **Why:** B-076 is small and scoped to retried scenarios; B-070 stays deferred
  with its trigger (broad native-select control redesign). Docs cleanup removes
  public hygiene risk without inventing data. Release preparation keeps the
  gate/audit ready while preserving the user's per-version release authority.
- **Effects:** B-076 new catalog key/conditional HTML change; B-070 remains in
  backlog; README/PRODUCT/package description/docs updated; S20 changelog/
  version/host matrix/audit/backlog changes only in the release slice.

### D10b — Meta-issue filing
- **Decision (user, 2026-12-19):** approved filing one GitHub meta-issue with
  the slice checklist before code starts (task 0.4). Run an independent IR
  review per `docs/agents/review.md` before posting: real/durable work, one
  coherent change, public-safe agent-actionable body with no sensitive internals.
  Post only after IR passes, reference the issue in slice commits, and never
  post an unreviewed or internal-only body. This OpenSpec edit does not itself
  post an issue.

### D11 — S22/S23 and S20 release provenance
- **Decision (user, 2026-12-22):** add S22 parser property/fuzz tests with exact
  devDependencies `fast-check` `4.11.1` and `@fast-check/vitest` `0.6.2`
  (verified real/current 2026-12-22; latest `fast-check` 5.0.1 is not chosen
  because the recorded B-073 4.11 line is kept; dev-only) for legacy JSON,
  Messages NDJSON, JUnit XML and Playwright JSON; add S23 CodeQL security pass
  and test hygiene (B-095 handle-based input/compat reads, B-096 secure
  scripts, B-085/B-086/B-087/B-090, B-097 test-code fixes with B-086 reconciled
  against the existing `test/history-window.test.ts:486-503` row); add S20
  GitHub Release asset attestation/provenance via pinned upstream-verified
  `actions/attest` (contract update before any fallback; no silent fallback) in
  a separate non-build `attest` job, `publish` waits on `attest` as well as
  `package`, token-scope update (`id-token: write` also
  in release attest; `attestations: write` and upstream-verified optional
  `artifact-metadata: write` only in release attest), Sigstore bundle artifact
  attached to the Release after explicit per-version approval, online/offline
  `gh attestation verify` docs, no retroactive signing of older releases, and
  gradual Scorecard Signed-Releases improvement. On 2026-12-22 the user
  approved both formerly pending action gates: dismiss golden-fixture CodeQL
  alerts #24–#33/#35–#36 as `used in tests` in S23 only after the test-code
  fixes (#14–#23/#34, #6) are verified post-push (executed in S23 on
  2026-12-22; 12 alerts dismissed and read back), and enable GitHub immutable
  releases in S20 only after release-workflow asset-before-publish
  ordering/read-back verification (`enabled: false`, `enforced_by_owner: false`
  on 2026-12-22; executed on 2026-12-23 after ordering verification with
  post-enablement GET `{"enabled":true,"enforced_by_owner":false}`; applies
  only to releases published after enablement, not retroactively to existing
  releases; no retroactive signing). PIR and DXR blind reviews of the
  S22/S23/S20 contract additions PASSed on 2026-12-22 (contract 4d53117,
  clarifications aad9f9d). S23 completed and verified on 2026-12-22 (Red
  `8e4cc9b`, commits `28144e1`–`d5908ac`; evidence in `s23-evidence.md`); S22
  completed and verified on 2026-12-22 (Red `d817a34`; evidence in
  `red-run-s22.md`), after S12 before S20; S20 waits for S21, S22, S23, S24,
  S25 and S26 green/reviewed; S27 is independent dev tooling and not a
  dependency.
- **Why:** property tests harden all four parser boundaries; the S23 pass closes
  the remaining source/script/test CodeQL findings and pre-existing test debt
  before release; GitHub-native attestations plus documented offline
  verification give release provenance without retroactive claims or new
  runtime/product surface; recorded settings/dismissal approvals and their
  gates stay under user authority.
- **Effects:** S22 dev-only dependency/lock and tarball metadata change; S23
  input/compat handle reads (tight bundle headroom), script/test changes and
  B-085 explicit flattened I/O error details (read + write-peek); S20 release
  workflow `attest` job (publish waits on attest), token-scope/ordering
  contract/tests update (Scorecard suite split per S11 trigger),
  docs/backlog and post-approval live verification; no retroactive signing, no
  unapproved settings or API dismissals.

### D12 - UI audit bug-fix pass (S26) and local visual history (S27)

- **Decision (user, 2026-12-22):** after the internal 2026-12-22 UI audit
  (`research-internal/ui-audit-2026-12-22.md`, gitignored) and the user's
  request for UI bug fixes plus lightweight visual history, add two small
  pre-S20 contract slices: **S26** client-only report-shell bug fixes (after
  S25, before S20) and **S27** local-first visual gallery/visual-history dev
  tooling (not a product feature, no new dependency, no CI gate, not an S20
  dependency).
- **Why:** the audit reproduced query/URL inconsistencies, an off-by-one search
  context row in the incident flow, stale search-cap copy, lost fresh-load
  deep-link focus and leaked invalid URL parameters; the S14 slowest panel still
  ignored shared filters. The collapsed incident panel (S25) already reduces
  noise; S26 fixes the concrete defects without opening new product scope.
  S27 gives agents repeatable local before/after screenshots/manifests without
  adding a flaky visual gate or committed image baselines.
- **Scope choices:** S26 normalizes the query once (trimmed, whitespace-only =
  empty; fresh-load whitespace URL behaves like normal unfiltered load with
  live region empty until `apply()` runs, full count after input/filter events),
  counts only real `details[data-scenario]` rows for the 20 auto-open cap
  (helper accepts only detail rows or explicit detail flag) and derives
  `#tolkira-search-note` from current visible/open detail rows (recompute after
  any expansion change; hidden when no closed visible detail remains), defers
  initial `revealHash()` via `window.addEventListener('load', revealHash)` when
  `document.readyState !== 'complete'` (run immediately when `'complete'`;
  hidden targets stay skipped per S24 because `restoreUrlState`/baseline apply
  before `load`; UI-6 never auto-unhides), cleans recognized lowercase
  `hide`/`tag`/`query` via `syncUrl`
  when their effective state is empty/unknown/whitespace (duplicates collapse;
  case-variant `HIDE`/`TAG`/`QUERY` and unrelated params/hash preserved
  untouched), and hides the whole S14 slowest panel under any active shared
  filter state like triage/sources (restoring when cleared; static/no-JS
  unchanged; `?change=` alone leaves it visible, combined shared filters still
  hide it, independent baseline `?change=` awareness excluded with a backlog
  trigger). No server markup/CSS changes expected at S26 implementation (the
  later post-S26 CSS hardening follow-up changed only shared `REPORT_CSS` for
  320 px/200% wrapping, no markup); no new catalog key is added
  (the review fix pluralizes the existing `client.searchNote` en/de copy and
  updates its English description, regenerating catalogs); S26 changes
  `CLIENT_SCRIPT` as the third intentional default non-static report byte
  change in 0.9.0 and re-pins only listed intentional pins. S27 adds
  `scripts/visual-gallery.mjs` + `scripts/visual-gallery.d.mts` (strict
  TS/NodeNext test import declarations) + `visual:gallery`, fixed matrix,
  ignored non-clobbering unique run dirs under
  `.tmp/visual-history/<YYYY-MM-DD>-<sha7>[-suffix]/` with manifest/local
  gallery/`latest.json` pointer, previous distinct same-engine/OS selection
  from history (same-sha before/after iterations work), optional explicit
  `--compare <prev>` canvas pixel diff (same engine/OS only, same-sha previous
  dirs work), unit tests for pure helpers, and a workflow doc in
  `docs/agents/visual-history.md`.
- **Effects and limits:** S26 client script stays under the 17,500 B cap
  (pre-S26 post-S19 baseline client 16,604/17,000 B with 396 B headroom;
  review fix measured 16,999/17,500 B with 501 B headroom, cap raised stepwise
  under the recorded 2026-12-22 lead decision and fresh public-safe market
  comparison; the post-S18 `dist/cli.js` 491,892/493,000 B, `dist/index.js`
  418,079/419,000 B and client 16,604/17,000 B figures are historical). The
  pre-S26 post-S19 bundle baseline was `dist/cli.js` 492,132/493,000 B
  (868 B) and `dist/index.js` 418,319/419,000 B (681 B), compat 18,696/300 B
  (ceilings 18,715/306 B, 19/6 B); the S26 review-fix/pre-CI-fix bundles were
  `dist/cli.js` 492,611/493,000 B (389 B) and `dist/index.js` 418,798/419,000 B
  (202 B), compat unchanged, and the post-S26 CI fix (`26c2a3b`,
  historical/pre-hardening) measured 492,634/418,821 B with `REPORT_CSS`
  45,979 B; current final post-hardening values are `REPORT_CSS` 46,074 B
  (SHA-256 `45e90718…`), cli 492,729/493,000 B (271 B), index 418,916/419,000 B
  (84 B), compat 18,696/300 B under 18,715/306 B ceilings, with
  `CLIENT_SCRIPT` 16,999 B and no ceiling changed. Under the recorded
  2026-12-22 lead budget decision under user autonomy, after reuse/compaction the implementer may
  raise `dist/cli.js` stepwise (index only on measured overrun) with the fresh
  2026-12-22 market comparison (no equal/superset peer; qualified smallest
  feature-rich single-file report on tested fixtures) and parity fixture
  documented explicitly; no separate user approval within sensible measured
  bounds, ceilings never changed silently, compat unchanged, stop/report if the
  17,500 B client cap is exceeded (raised stepwise from 17,000 B for the S26
  review fix; measured 16,999 B, 501 B headroom, fresh 2026-12-22 public-safe
  market comparison). S27 affects workspace
  package metadata/script/declaration/tests/docs only; generated artifacts
  remain ignored; package manifest stays 100 entries; no product bytes/host
  rows; S20 does not wait for S27. Out-of-scope UI-6 auto-unhide, baseline
  combined incident/toggle awareness and independent slowest awareness under
  `?change=` alone, incident noise/open-attachments brainstorm, tabs roving
  tabindex, Expand-all opening filtered-out rows, incident-row focus and
  remaining S14 residuals are recorded with triggers in home docs/BACKLOG.md
  (S26 implementation updates the local backlog entry); S27 is not committed
  visual diffing or a product gate.

### D13 - Pre-tag release-candidate hardening and ledger closure (S28)

- User scope approval 2026-12-23 (meta-issue #38): adopt S28 as specified in
  the S28 section above (5 scope items, explicit `markdown-it` `^15.2.1`
  runtime patch reason, Dependabot `>=1.66.0 <2.0.0` ignore ranges and the
  post-0.9.0 governance/combined-structure decision recorded in
  `docs/BACKLOG.md`). Maintainer approval of this S28 spec covers the
  `markdown-it` patch range change and the Dependabot `ignore` rules. S28
  runs after S20-C (`a32fd56`, CI `51439630530` green) and before tag; tag/
  stage/publish still require explicit per-version 0.9.0 approval and 21.5
  stays post-approval.

## 11. Hard parts, risks and mitigations

| Risk / hard part | Mitigation |
| --- | --- |
| Shared files (`summary.ts`, `cli/plan.ts`, `ci.ts`, `catalogs`, `render/*`) collide across slices | Slice order and file ownership in slice map; each slice one commit/review, rebase before next; tests pin defaults per slice |
| Additive summary fields break strict consumers or baseline matching | Optional fields only under `--details`; no schema bump; old readers/baseline ignore unknown; fixed key order; docs/type exports; D1 keeps schema 2 additive |
| Default byte-identity across many slices | Explicit per-slice pins: no-baseline/no-flag tests, characterization/golden hashes, conditional baseline CSS/script, guards that flag any unintended default diff; re-pin only listed intentional changes |
| Client bundle/report budget with baseline filter, slowest panel and incident slices | Baseline filter script/CSS conditional assets, no default client changes, client bundle under the 17,500 B cap (user-approved 2026-12-22, raised from 16,000 B to 17,000 B for S24/S25 and stepwise to 17,500 B for the S26 review fix under the recorded lead budget decision and fresh public-safe market comparison; 15,812 B at S14, S24 landed at 15,977 B (+165 B), S24+S25 candidate +754 B -> 16,566 B, S25 landed at 16,604 B (+627 B over S24), S26 implementation 16,995 B, review fix 16,999 B with 501 B headroom) and measured conditional asset cap; slowest reuses existing CSS/server HTML; S24/S25/S26 share the sequential client bundle; S15, S16, S17 then S18 interleaved after S25 (post-S18 491,892/418,079 B historical), so the post-S19 pre-S26 baseline bundles are cli 492,132/493,000 B (868 B), index 418,319/419,000 B (681 B), compat 18,696/300 B (ceilings 18,715/306 B, 19/6 B), client 16,604/17,000 B (396 B); S26 review-fix/pre-CI-fix bundles were cli 492,611/493,000 B (389 B), index 418,798/419,000 B (202 B), post-S26 CI-fix pre-hardening cli 492,634/493,000 B (366 B), index 418,821/419,000 B (179 B), `REPORT_CSS` 45,979 B (historical), and S26 final post-hardening values (historical 493,000/419,000 B ceilings, superseded by S20-B re-baseline) are `REPORT_CSS` 46,074 B (SHA-256 `45e90718…`), cli 492,729/493,000 B (271 B), index 418,916/419,000 B (84 B), `CLIENT_SCRIPT` 16,999/17,500 B (501 B), compat 18,696/300 B under 18,715/306 B ceilings, no ceiling changed; S26 must estimate/measure early, stop/report if the 17,500 B client cap is exceeded, and for bundle ceilings may apply the recorded 2026-12-22 lead budget decision (reuse/compact first, stepwise cli raise, index only on measured overrun, fresh market comparison/parity/evidence recorded, never silent); tests + PCA check when material |
| CI command injection/escaping across GitHub/generic/Markdown/Azure | Sanitise controls/bidi before truncation; escape workflow properties/messages; fixed prefixes for generic; inert code spans/fences in Markdown; hostile fixtures and injection tests in all modes |
| `--fail-on` exit 3 precedence/stdout purity | Plan validation before reads; evaluate gate after successful writes using scenario-or-overall-status match; hook-only failed matches `failed` not `unknown`; 1 overrides 3; pure machine stdout tests; manifest gate block; docs/CI examples pinned |
| Source extraction mismatch across adapters | Shared location/rule/background rules in input specs; reuse index/model helpers; no invented line 1; JUnit no line; fixtures per adapter; legacy screenshots/attachments preserved |
| Index path encoding/cross-volume/partial writes | Relative only via path.relative + RFC 3986 encoding; pre-write planning error; POSIX/Windows tests; no cwd in bytes; atomic writer/error naming; planned manifest link documented/tested with later-failure partial-output behavior (D5) |
| B-067 canonicalize-then-redact correctness/privacy/perf or breaking relative URIs | Single canonical stream -> one redaction pass -> shared display/analysis result; fixed-point all-layer gap-transparent percent decode + explicit VT state machine (CSI drive-colon guard skipping removable controls/escape spans, lone surrogates) + leading-GAP retention/letter-only substitution and gap-aware markers/dot/home; scoped fail-closed authority `@` fold preserving ordinary path `@`, concrete `file:home/<user>` forms and drive-before-`mnt` removal order; relative paths never home/drive/file/dot-redacted (canonicalized/trimmed only; scheme-like relative fast path preserved); idempotence/relative-fast-path golden tests; adversarial privacy corpus and fuzz; fresh-child linear/scaling/memory rows on Node 22/24/26 and Windows Node 22 with absolute ceilings; attachment/log/compat raw invariants; bundle within existing ceilings with early checkpoint; `dist/display-path.d.ts` byte-identical; host inspection; baseline re-normalisation through `displayUri` when compared (mismatches only where the fallback feature changed or the old stored display text, after re-normalisation, still differs from the current display text; old baseline fallbacks may render stale user-name text until re-baselined with 0.9.0; no automatic migration) |
| B-078 platform differences (FIFO/device/symlink) and SVG ReDoS | Non-blocking open + fstat handle checks + bounded read loop; linear/backtracking-free SVG prefix scanner with adversarial `<!--`/`-->` fixtures and bounded-time/iteration regression; POSIX tests skips on Windows; growth/symlink swap fixtures; no partial outputs; S7 override of B-078 dedicated-change note recorded |
| B-069 subtle model/summary divergence | One shared synthetic feature key/fallback helper for model and summary; fixture asserts HTML feature/scenario + summary counts/feature; normal goldens unchanged; migration note and re-baseline old featureless/blank-named real-feature `feature: ""`/whitespace baselines |
| S21 CSP script hash parsing | Linear HTML-compliant start/end-tag scanner; regression tests for `</script >`, `</script foo>`, `</script/>`, `</SCRIPT>`, `</scriptx>`, quoted `>` attributes, later scripts; ordinary report CSP bytes unchanged |
| PDF S17/S18 conflict with existing requirements | `pdf-export`/`cli-api` MODIFIED requirements preserve default A4/header-free/no-page-numbers and small API options; opt-in Letter/header/page numbers/title validated in tests/host rows |
| Workflow security/action pin mistakes, default-setup coexistence, token scope creep | Verify exact upstream SHAs/version comments at implementation; tests scan all workflows for pins/checkouts/permissions/secrets via strict `yaml` AST parsing (`yaml@2.9.1`, fail-closed on anchors/aliases/tags/merge keys/directives/multi-document/flow collections/explicit mapping keys/duplicate keys and hidden scalar text); actionlint/zizmor; CodeQL advanced configuration documents disabled default setup (`state: not-configured`, verified 2026-12-22) + advanced run `50934069483` on `3e815ed` green with SARIF uploaded + alert inventory at approval (32 open CodeQL alerts, 2026-12-22 snapshot; plus 11 separate Scorecard code-scanning alerts #37–#47: inherited #1 fixed S7, #3 fixed S21, #6 fixed S23, #2/#4/#5 dismissed; advanced-run #7–#36 source #12/#13 B-095, scripts #7–#11 B-096, tests/fixtures #14–#36 B-097 handled in S23, #24–#33/#35–#36 user-approved 2026-12-22 and dismissed as `used in tests` after post-push test-code fixes/verification and read back, follow-up #48–#50 fixed; S23 completed 2026-12-22; see `s23-evidence.md`); B-073
weekly override recorded/updated; Scorecard publish_results true with
job-scoped id-token write/public badge/upstream workflow restrictions and no
new weekly cron; expected branch-protection finding recorded |
| S22 fast-check supply-chain/dev-only drift, CI cost or discovered real parser bugs | Exact devDependency pins and lock review; no runtime import/bundle change; `npm audit` and `package:check` (100 entries, tarball metadata only); fixed seeds, bounded numRuns/sizes/depth and explicit timeouts with measured ≤10 s budget; real bugs fixed in same/next cycle with narrowed deterministic regression; properties never deleted, skipped or weakened |
| S23 tight bundle headroom (cli/index/compat 130/65/348 B) and B-095 read-path behavior | Measure bundles early; reuse/compact existing sidecar helpers first; do not add a new `src` module; focused cap/±1/non-regular/growth/compat-warning tests and `input-resolve-scan` mock alignment; host rows 1–5 or written approved exception; stop for explicit user approval if a ceiling is exceeded and never edit ceilings/parity silently |
| B-097 CodeQL dismissals/settings drift | Golden HTML fixtures never edited; #14–#23/#34 and #6 fixed in test code and verified post-push; 12 fixture alerts #24–#33/#35–#36 user-approved 2026-12-22, dismissed as `used in tests` in S23 on 2026-12-22 after post-push test-code fixes/verification, with per-alert dispositions recorded and each alert read back; follow-up #48–#50 fixed; no CodeQL settings/`paths-ignore` changes |
| S24/S25 incident panel visibility/collapse and tight bundle headroom | Sequence S14 (`be8ae5c`) → S24 → S25 with shared sequential client/report/i18n/docs/parity files (no parallel S24/S25); S24 toggles `#incident.hidden` in `report-client.ts` `apply()` from the existing incident-row link (no server markup change; staticMode bytes identical); S25 adds a default-expanded localized header toggle with `client.incidentToggleCollapse`/`client.incidentToggleExpand`, Label-in-Name accessible name containing the visible label, `aria-expanded`/`aria-controls`, staticMode omission of toggle/wrapper attributes/detail id so `renderIncident(..., staticMode=true)` bytes stay identical, static/no-JS/print/PDF expanded, deep/same-hash links expand a visible panel, in-memory toggle state only, Expand/Collapse all excludes panel state, S24 filter hiding preserved, existing clipboard/lightbox/triage behavior unchanged; intentional client-script/report/golden pin updates only (first S24, second S25); 17,000 B client cap and 2026-12-22 user-approved ceilings 487,500/416,800 B (compat unchanged) shared with S14, measure early and never invent ceilings; S15 then S16 later interleaved after S25 (post-S16 measured cli 488,794/489,500 B with 706 B, index 416,770/416,800 B with 30 B, compat 18,696/300 B under 18,715/306 B ceilings, client 16,604/17,000 B with 396 B; S17 then raised ceilings stepwise to 490,500/417,500 B with measured cli 489,823 B/677 B and index 416,989 B/511 B; S18 then raised them stepwise to 493,000/419,000 B with measured cli 491,892 B/1,108 B and index 418,079 B/921 B); UXR/ILA/CMP and 320/200%/dark checks |
| S26 UI bug fixes vs S24/S25 semantics, static bytes and tight client headroom | Separate client-only change after S25 (pre-S26 post-S19 baseline: client 16,604/17,000 B (396 B headroom), cli 492,132/493,000 B (868 B), index 418,319/419,000 B (681 B), compat 18,696/300 B, ceilings 18,715/306 B; post-S18 491,892/418,079 B historical; S26 review-fix/pre-CI-fix historical: client 16,999/17,500 B (501 B), cli 492,611/493,000 B (389 B), index 418,798/419,000 B (202 B); post-S26 CI-fix pre-hardening historical: cli 492,634/493,000 B (366 B), index 418,821/419,000 B (179 B), `REPORT_CSS` 45,979 B; S26 final post-hardening (historical 493,000/419,000 B ceilings, superseded by S20-B re-baseline): `REPORT_CSS` 46,074 B (SHA-256 `45e90718…`), cli 492,729/493,000 B (271 B), index 418,916/419,000 B (84 B), client 16,999/17,500 B (501 B), compat 18,696/300 B under 18,715/306 B ceilings, no ceiling changed); single normalized query helper with fresh-load whitespace URL behaving like unfiltered load and live region empty until `apply()`; detail-only open/cap/note state derived from DOM, open-row helper accepts only real details rows or explicit detail flag; note recomputed after apply, Expand/Collapse all, manual toggles and `revealHash()` opening a target beyond the cap (pluralized existing `client.searchNote` copy, no new key); deferred initial revealHash via window `load` when readyState !== 'complete' (immediate when complete) while hidden targets stay skipped because restoreUrlState/baseline apply before load; syncUrl canonicalization removes empty/unknown recognized lowercase hide/tag/query only and preserves case-variant HIDE/TAG/QUERY, unrelated params/hash; slowest panel hidden whole under shared filters via existing `#slowest-heading` (`?change=` alone leaves it visible; combined shared filter hides it; independent baseline awareness excluded); regression tests for S24/S25/filter/static print; intentional third client-script/default-report/golden pin update; S26 implementation/server-markup/`renderIncident(..., staticMode=true)`/`BASELINE_SCRIPT` unchanged, while shared `REPORT_CSS` intentionally changed in the post-S26 CI fix (+23 B `.triageCounts` wrap) and post-S26 CSS hardening (+95 B `.triage h2`/`.triageLead` wrap, shrinkable `.triageStatus`/`.triageScenarios a`), re-pinning static and non-static report HTML bytes; no new catalog key (existing `client.searchNote` en/de copy/description updated, catalogs regenerated); client cap raised stepwise to 17,500 B (measured 16,999 B, 501 B headroom; stop/report if exceeded); recorded 2026-12-22 lead budget decision under user autonomy allows stepwise cli ceiling raise after reuse/compaction (index only on measured overrun) with fresh 2026-12-22 market comparison documented in BACKLOG/design/tasks/parity and never silent; existing wrong expectations corrected deliberately and UXR/ILA checks; see `s26-evidence.md` |
| S27 visual gallery drift, artifact leakage or dev-code risk | Deterministic fixed matrix/manifest plus `scripts/visual-gallery.d.mts` declarations for strict TS/NodeNext test imports; output only in gitignored `.tmp/visual-history/` (unique suffix under date+sha base, never overwrite prior runs, previous distinct same-engine/OS selection from history, same-sha before/after and `--compare` iterations work; never track PNGs/manifests/HTML); no new dependency, no product bundle/check/CI hook; unit tests cover pure helpers/matrix/manifest/gallery/compare guards/non-clobbering/previous selection without browser launch; bounded manual smoke evidence only; explicit `--compare` same-engine/OS canvas diff reports only, no threshold/gate; workflow doc PSA/DAR reviewed; temp report/input dirs use OS temp/mkdtemp and cleanup; workspace `package.json` metadata only |
| S28 `ci.url` parity leaks a credentialed/non-http URL or changes safe HTML bytes | One shared `safeCiUrl` (raw control/line-break rejection, `sanitizeMetadataText`, `http:`/`https:`, empty `username`/`password`, normalized `href`) used by both `summary.ts` `projectCi` and `model.ts` `reportCiFrom` and re-checked in `render/ci.ts`; rejected URL never becomes `href` or link text (label falls back to `ci.name` or omits the row); tests cover `user:pass@`, `user@`, `javascript:`, `ftp:`, newline/tab/control characters, missing name, and safe `ci-full`/`ci-url-only` HTML byte-identity |
| S28 definition `source` double-formatting, over-broad `definitionIds` change or declaration/manifest drift | One `definitionSourceOf` (`displayUri(uri)` once then `:line` only for positive safe integer `line`) shared by `model.ts` and `summary.ts` while keeping each surface's existing `definitionIds` selection; `steps.ts` and `scenarios.ts` consume `definition.source` directly; clean relative URIs/goldens/report hash `79bfda0b…` unchanged; `index-run.d.ts` manifest and S9 manifest-prefix pin re-pinned explicitly with `index.d.ts`/compat/`display-path.d.ts` byte-identical |
| S28 legacy validation rejects valid steps/attachments or leaks raw `TypeError:` text | Tight scope to `arguments` entries/objects + string `content`, record `docString.content`/`value`, `step.keyword` (and non-string `element.keyword` clean message) plus clean `parseLegacyValue` catch (rethrow prefixed errors, strip internal error class prefix); ISTQB invalid matrix vs valid controls including `{}` argument, string docString, omitted fields and base64 screenshot `embeddings` (attachment counts/rendering unchanged); CLI exit 1, stderr names source + field, `ENOENT` on all target files |
| S28 markdown-it ReDoS guard flaky, lockfile drift or wrong bundle attribution | Deterministic TDD-Red is `markdown-it` `^15.2.1` range/lockfile/installed-version pins failing on 15.2.0; ReDoS cases run through `renderDescription`/`renderReport` with generous `<5 s` wall budget and 10 s Vitest timeout plus bounded alt-text/no-`<img>`/no-raw-`<script>` assertions; lockfile integrity/resolved verified, `linkify-it` unchanged, `npm audit` 0; markdown-it bump alone measured as 0 B bundle delta (`neverBundle` external, recorded in 29.2 evidence `s28-evidence.md`) and final S28 bundle sizes never exceed current hard byte bounds 502,583/427,294 B (`ceilingBytes` recomputed per standard +2% rule as `floor(preChangeBytes * 1.02)` on measured final S28 `preChangeBytes`, with `expectedPreChangeBytes` updated to the same measured sizes) |
| S28 ledger/Dependabot edits break docs tests or misstate Scorecard/immutability state | Historical snapshots labeled historical (never deleting past facts); BACKLOG new decision section placed before `## Ideas (not scheduled)` outside `## Decisions`..`## Review follow-ups` slices tested by `display-uri-docs-s9`; `B-098` verified free by `git grep -n "B-098" -- docs/ test/ src/ openspec/specs/` returning 0 hits before editing; 10 Scorecard reasons stated per check (`#37` only for unprotected `main`); Dependabot `ignore` `versions: [">=1.66.0 <2.0.0"]` verified via GitHub docs syntax and YAML-AST unit test for `playwright` and `@playwright/test` only without touching `playwright` dev `^1.65.0`, `@playwright/test` dev `^1.64.1` or `playwright-core` peer `^1.65.0` (lockfile stays `1.65.x`); packed `SECURITY.md` change means packed tarball SHA/size re-recorded in `s28-evidence.md` |
| Release attestation/immutability/Scorecard drift | Verify upstream `actions/attest` metadata/peeled SHA before pinning (no guessed pins); if upstream verification fails, update/approve the contract before any fallback (no silent fallback); separate non-build `attest` job with no checkout/build/secrets; `publish` needs both `package` and `attest`; minimal permissions verified (`artifact-metadata: write` only if required); bundle artifact attached manually after explicit per-version approval; live verification post-approval only, never by early tag/release; immutable-release enablement (user-approved 2026-12-22) executed in S20 only after release-workflow asset-before-publish ordering/read-back verification and applies to new releases only; immutable releases enabled 2026-12-23 after read-back (`enabled: true`, new releases only, read-backs recorded); no retroactive signing; Scorecard Signed-Releases documented accurately (`.sigstore.json` recognized by `releasesAreSigned`) and gradual over last five releases with assets |
| History/manifest/capability contract drift | Shared history entry builder parity (`buildHistoryRun`/`generateReport`), empty-after-sanitize omission and reader-reject `""`; capabilities additive schema 1; manifest additive optional fields only under flags; docs examples pinned |
| Product wins privacy/accessibility/PDF/email rendering | Opt-in flags, localized catalogs/key parity, escaped snippets/templates, 100 KB email budget for typical text (escape-heavy text can exceed it), 320/200% e2e, PDF/email host rows, SEC/UXR/ILA reviews; `.eml`/logo/tagged PDF deferred |
| Release coupling and user authority | S20 only after S21/S22/S23 and all slices green/reviewed; version/changelog/NOTICE/parity/host matrix/audit; recorded 2026-12-22 approvals for B-097 fixture dismissals (S23 after test-code fixes/verification) and immutable-release enablement (S20 after release-workflow asset-before-publish ordering/read-back verification); explicit per-version approval before tag/stage/publish; workers never publish/close |
| Public-hygiene removal without losing internal knowledge | Move market/trademark notes only to gitignored `research-internal/`; no public figures; hygiene scan; MKT/DAR review; no invented numbers |

## 12. Validation and reviews

- **Per slice:** TDD-Red worker writes failing acceptance/edge tests from the
  spec delta and design, then implementer makes them green without weakening
  tests; vertical slice includes docs, snippets and gate; run `npm run hygiene`
  and `npm run check`; browser gate for report/email/PDF shell changes
  (`npm run test:e2e`, Chromium/Firefox/WebKit, viewports 320/390/768/1024/1440
  plus 320 at 200% text); packed smoke for CLI/package-visible flags when built
  artifacts change; host rows per slice table or written approved exception.
  Baseline/URI/Playwright migration changes include re-baseline notes in slice
  docs and S20 changelog.
- **Pre-implementation:** PIR + DXR over proposal/specs/design/tasks; D1–D10
  and D10b were decided by the user on 2026-12-19 and D11 on 2026-12-22 and
  recorded; PIR and DXR blind reviews of the S22/S23/S20 contract additions
  PASSed on 2026-12-22 (contract 4d53117, clarifications aad9f9d), and the
  2026-12-22 B-097 dismissal approval was executed in S23 after post-push
  verification (12 alerts dismissed and read back); immutable-release
  enablement was executed in S20 on 2026-12-23 after asset-before-publish
  ordering and read-back verification (`enabled: true`, new releases only). Fold
  blockers before code. Each slice may run a focused PIR/DXR check if its scope
  changes. The S24/S25 contract additions PASSed PIR + DXR re-review on
  2026-12-22 (PIR on `529e357`, DXR on `2beeba1`). The S26/S27 contract
  additions (D12) PASSed focused PIR + DXR re-review on 2026-12-22 (contract
  `5fa3fbd`, fixer `8ca46ff`; PIR and DXR re-review PASS on `8ca46ff`), with
  blockers folded into the spec before Red/code.
- **Post-implementation reviews:** standard SCR, CR, DAR, STR per code slice;
  SEC for input/output/path/HTML/CI/PDF/email/workflow changes; UXR for report
  shell/email/PDF UI/layout; ILA for new en/de catalog text; CMP for
  user-facing report features; PCA for the display-URI hot path, S23 source
  read path/bundle and periodic large-report/report-bundle checkpoints
  (S1/S4/S9/S14/S23, plus the repo counter every third merged code change;
  S22 PCA advisory and required if a parser hot-path bug is fixed; slices
  between checkpoints record why PCA is not required); PSA whenever
  agent-facing guidance or the agent snippet is materially changed (S2
  exit-code/gate snippet update, S12 full snippet/docs refresh, S20 release
  snippet; any other slice touching the snippet);
  S24 uses SCR, CR, DAR, STR, UXR, SEC (client-only bug fix; no new catalog
  keys/messages, only English description updates; parity feature or PCA
  checkpoint not required; bundle sizes measured against the approved
  ceilings); S25 uses SCR, CR, DAR, STR, UXR, ILA, SEC and CMP (report-shell
  visual change with new catalog copy); S26 uses SCR, CR, DAR, STR, UXR, ILA
  and SEC (add PCA when bundle/CSS delta is material or budget headroom is
  tight; no new catalog key — existing `client.searchNote` copy pluralized and
  English description updated, catalogs regenerated — or new server markup/CSS
  expected, with shared `.triageCounts` wrapping re-pinned later (+23 B =
  45,979 B, `26c2a3b` historical) and CSS hardening re-pinned finally (+95 B =
  46,074 B, `45e90718…`); static markup unchanged but static HTML embeds shared
  `REPORT_CSS` so static and non-static report bytes were re-pinned); pre-S26
  post-S19 baseline client 16,604/17,000 B (396 B), cli
  492,132/493,000 B (868 B), index 418,319/419,000 B (681 B), post-S18
  491,892/418,079 B historical; S26 review-fix/pre-CI-fix `CLIENT_SCRIPT`
  16,999 B under the 17,500 B cap (501 B headroom; cap raised stepwise), cli
  492,611 B (389 B) and index 418,798 B (202 B) under 493,000/419,000 B
  ceilings (historical); post-S26 CI-fix pre-hardening cli 492,634 B/366 B,
  index 418,821 B/179 B, `REPORT_CSS` 45,979 B (historical); current final
  post-hardening `REPORT_CSS` 46,074 B, cli 492,729 B/271 B, index 418,916 B/84 B,
  `CLIENT_SCRIPT` 16,999 B, compat 18,696/300 B under 18,715/306 B ceilings, no
  ceiling changed; see `s26-evidence.md`);
  stop/report if the client cap is exceeded, while bundle ceilings follow the
  recorded 2026-12-22 lead budget decision: reuse/compact first, then stepwise
  cli raise/index only on measured overrun, documented, never silent); S27
  uses SCR, CR, DAR, STR, SEC (script
  file output/temp handling) and PSA (agent workflow doc), with PCA advisory
  for dev-tool runtime cost; S27 has no product/host gate and is not an S20
  dependency. S28 uses SCR, CR, DAR, STR, SEC (URL/HTML/legacy input and
  lockfile/workflow-config trust boundaries) and PCA (definition `source`/
  `data-search` hot paths and bundle/parity re-pin check; CMP not required —
  no new report feature visuals; PSA only if agent guidance snippets change).
  S28 runs before tag and is a precondition for explicit 0.9.0 release
  approval.
  MKT before release (and docs cleanup). Reviewers are blind (spec + diff only);
  a failing review spawns a separate fixer, then re-run gate and affected
  reviewers; no finding is silently dropped (fix, issue, or backlog decision
  with trigger). S23 additionally verifies CodeQL alert states via read-only
  API after push before closing findings; S20 records live attestation
  verification only after explicit per-version release approval.
- **Docs/contracts:** update `AGENT-INTERFACE.md`, `AGENT-SNIPPET.md`, `CI.md`,
  `ARCHITECTURE.md`, `LIMITATIONS.md`, `I18N.md`, `EMAIL.md`, `PDF.md`,
  `PLAYWRIGHT-JSON.md`, `SECURITY.md`, `README.md`, `llms.txt`/`docs/README.md`
  links, `docs/agents/visual-history.md` (S27 workflow), `docs/DROP-IN-VALIDATION.md`,
  `docs/BACKLOG.md`, `CHANGELOG.md`,
  `THIRD-PARTY-NOTICES.md` (verify only) and catalog sources as slices land;
  doc-pin tests (`test/agent-interface-docs.test.ts`, CLI equivalence help/
  capabilities pins, report-surface/parity pins) are updated intentionally in
  the slice that changes them.
- **Gate before handover/merge:** `npm run hygiene`, `npm run check`,
  `npm run test:e2e`, `npm run package:check`, strict OpenSpec validation;
  packed tarball smoke; host rows; no generated artifacts/local paths/secrets;
  every slice committed with conventional reference to this change; no worker
  tags, stages, publishes, closes issues or archives; coordinator archives after
  user approval.
