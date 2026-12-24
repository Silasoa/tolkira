# S20-A implementer evidence — release asset attestation workflow job

Date: 2026-12-23
Scope: task 21.4 implementation slice (S20-A) of `ci-gate-agent-model`
(meta-issue #38): release workflow `attest` job, token scopes, publish
ordering, workflow scanner approval, Scorecard test split and release docs.
Red commit: `b33c6c8556baf782897e4332956dcd0ee542270c` (`b33c6c8`;
`red-run-s20a.md`).

Status: S20-A implementation, tests and docs were committed in
`c6218caa3daed9a3e929158d065e88ca7c951035` (`c6218ca`; Red `b33c6c8`). At the
S20-A snapshot task 21.4 was unticked (S20-A itself made no repository mutation
API call; immutable-release enablement was later executed via `PUT` API on
2026-12-23 by the coordinator after asset-before-publish ordering and
read-back verification) and S20-B (tasks 21.1, 21.2, 21.4 ticks and evidence)
are recorded in the S20-B section below. Tasks 21.3 (S20-C five-row packed
host matrix, pre-release audit and final reviews) and 21.5 (post-approval
live attestation verification) remain open. No tag, stage, publish, GitHub
Release or release-creation command was run by the S20-A or S20-B workers.

## Upstream verification (re-checked 2026-12-23)

Read from the official upstream repository on 2026-12-23:

- `GET https://api.github.com/repos/actions/attest/git/ref/tags/v4.2.2`
  returned
  `{"ref":"refs/tags/v4.2.2","object":{"sha":"1e69f48acb82d1966a394da916b4c1698aa569d6","type":"commit"}}`.
  The workflow pin is
  `actions/attest@1e69f48acb82d1966a394da916b4c1698aa569d6 # v4.2.2`.
- `action.yml` at that commit declares output `bundle-path` ("The path to the
  file containing the attestation bundle."), inputs `subject-path` and
  `sbom-path` (plus predicate inputs), and `runs.using: node24`.
- `src/main.ts` at that commit sets `bundle-path` to `attestation.json` inside
  `fs.mkdtemp(...)` under `RUNNER_TEMP`, a unique runner temp directory per
  invocation, and writes the bundle file there. It also requires the
  `id-token` permission (`ACTIONS_ID_TOKEN_REQUEST_URL`).
- `src/attest.ts` at that commit performs storage-record creation
  (`createStorageRecord`) only inside
  `if (subjects.length === 1 && opts.pushToRegistry)`, with the comment that
  the record requires the `artifact-metadata:write` permission; the README
  likewise describes `artifact-metadata` as necessary to create the artifact
  storage record. With the default `push-to-registry: false` and file-subject
  provenance attestations, that path does not run. Therefore the workflow
  grants only `id-token: write` and `attestations: write`, and does not grant
  `artifact-metadata: write`.
- Pins already used in the repository and kept:
  - `actions/download-artifact@9000827ccba6bdab643e8b6fd33ac0654aef8333 # v8.0.2`
  - `actions/upload-artifact@cf430e030ddbb5b0abf93d22962f4752f3646cd9 # v7.0.2`

## Implementation summary

- **`.github/workflows/release.yml`**: added a separate non-build `attest` job
  after `package` with `needs: package`, `runs-on: ubuntu-latest`,
  `timeout-minutes: 10`, no `continue-on-error` and no lint suppression.
  Job permissions are exactly `contents: read`, `id-token: write` and
  `attestations: write`; the workflow grants no `artifact-metadata: write` and
  only this job has `attestations: write`. Job env reads
  `needs.package.outputs.version` and `needs.package.outputs.sha256`. Steps:
  1. Two pinned `actions/download-artifact` steps download same-run
     `tolkira-release` and `tolkira-sbom` artifacts (`name` and `path` inputs
     only, into `/tmp/attest/tolkira-release` and `/tmp/attest/tolkira-sbom`).
  2. A shell step verifies the tarball against the `package` job digest with
     `echo "$TOLKIRA_SHA256  tolkira-$TOLKIRA_VERSION.tgz" | sha256sum -c -`.
  3. Two pinned `actions/attest` steps (ids `attest-tarball` and `attest-sbom`)
     pass only `subject-path` for the tarball
     (`/tmp/attest/tolkira-release/tolkira-${{ needs.package.outputs.version }}.tgz`)
     and CycloneDX SBOM (`/tmp/attest/tolkira-sbom/tolkira-sbom.cdx.json`), no
     `sbom-path` or predicate inputs, for per-asset provenance.
  4. A shell step receives both `steps.<id>.outputs.bundle-path` values through
     step-level `env` (`TARBALL_BUNDLE`/`SBOM_BUNDLE`) and copies them to
     `/tmp/attest/tolkira-$TOLKIRA_VERSION.tgz.sigstore.json` and
     `/tmp/attest/tolkira-sbom.cdx.json.sigstore.json` (the env indirection
     avoids template injection in `run:` without suppressions).
  5. Pinned `actions/upload-artifact` uploads both deterministic bundles as
     `tolkira-provenance` with `if-no-files-found: error`, `retention-days: 14`
     and no `if:` condition.
  The job has no checkout, `npm ci`, build, pack, package check, smoke, SBOM
  generation, secrets, `NPM_TOKEN` or release step. `publish` now has
  `needs: [package, attest]`; its existing permissions (`contents: read`,
  `id-token: write`), `NPM_TOKEN`-only secret use and package/publish
  boundaries are unchanged, and `package` remains `contents: read` only.
- **`test/workflow-config-helpers.ts`**: `isApprovedWrite` approves
  `id-token: write` and `attestations: write` for `release.yml` job `attest`
  only when the job has a pinned `actions/attest` step. `artifact-metadata`
  and all other writes remain rejected, including inside the pinned `attest`
  job; existing release `publish`, CodeQL `analyze` and Scorecard approvals
  are preserved. Moved shared test workflow file helpers (`readText`,
  `splitLines`, `workflowsDir`, `workflowSources`, `requireWorkflow`) here so
  both workflow test files use one implementation.
- **Tests**: all Red tests are green without weakening or deletion.
  - `test/release-workflow.test.ts` (28 tests): 8 attest-job tests and 2
    boundary tests from Red plus the existing suite; the pre-S20 publish
    `needs` assertion was intentionally updated to `['package', 'attest']`.
  - `test/workflow-config.test.ts` (95 tests): shared scanner/CI/release
    tests; 7 Red attestation scope tests plus 1 added supporting test
    (`rejects attestation writes in release publish even with a pinned
    actions/attest step`).
  - `test/scorecard-workflow.test.ts` (25 tests): the full OpenSSF Scorecard
    suite folded out of `workflow-config.test.ts` per the S11 split trigger
    (push `main` + `workflow_dispatch` only, no weekly cron/schedule,
    top-level/job permissions including job-scoped `id-token: write`,
    verified `ossf/scorecard-action` pin/version, `publish_results: true`,
    no secrets, concurrency/timeout and SARIF upload). Its id-token scope
    assertion was intentionally updated to expect `release.yml#attest`,
    `release.yml#publish` and `scorecard.yml#analysis`, with release
    id-token jobs `['attest', 'publish']` and publish permissions unchanged.
- **Docs**: updated `CONTRIBUTING.md` (attest job, publish ordering, manual
  GitHub Release asset attachment including both `.sigstore.json` bundles, no
  workflow-created release, online/offline `gh attestation verify`, immutable
  release asset-before-publish note, Scorecard Signed-Releases gradual),
  `SECURITY.md` (attest token scopes with no `artifact-metadata`, non-build
  job boundary, publish ordering, verification and immutable-release status),
  `docs/ARCHITECTURE.md` (job/token-scope/ordering contract and test split)
  and `docs/BACKLOG.md` (B-073 / attestation wording, honest pending
  immutable-release state). `docs/CHANGELOG.md`, version metadata, parity
  fixtures and `tasks.md` ticks were not edited.

## Verification

- Targeted: `npx vitest run test/release-workflow.test.ts
  test/workflow-config.test.ts test/scorecard-workflow.test.ts` — 3 files,
  148 passed (28 + 95 + 25).
- `npm run check`: green — i18n check 24 passed; typecheck; oxlint; knip (no
  unused exports; 2 pre-existing configuration hints); format check; build
  (`dist/cli.js` 492.73 kB, `dist/index.js` 418.92 kB, compat 18.70 kB,
  unchanged by this workflow/docs-only change); coverage suite 191 test files,
  4,026 passed, 64 skipped; statements 96.5%, branches 91.77%, functions
  97.34%, lines 97.56%.
- `npm run format:check` (standalone and inside `npm run check`): green.
- `npm run hygiene`: green at commit time.
- `npx openspec validate ci-gate-agent-model --strict`: valid.
- Local workflow linters: actionlint, zizmor and shellcheck are not installed
  on this Windows host and there is no `lint:workflows` npm script; the CI
  `workflows` job (actionlint 1.7.12 / zizmor 1.33.1) remains the authoritative
  check for the new job and permissions.
- `npm run test:e2e`: skipped for S20-A — the change touches only workflow
  YAML, tests and docs, with no report shell, markup, CSS, client or asset
  change.
- `npm run package:check`: not run in S20-A — the change was not package-byte
  neutral: packed `SECURITY.md` bytes changed (attestation/immutable-release
  text), so packed tarball bytes and SHA-256 changed even though `dist/` runtime
  bundles and the 100-entry file list were unchanged. The packed 0.9.0 tarball
  is verified in S20-B/S20-C.

## S20-B evidence — 0.9.0 version, changelog, docs and parity re-baseline

Date: 2026-12-23. Scope: tasks 21.1 and 21.2 and the S20-B half of 21.4
bookkeeping of `ci-gate-agent-model` (meta-issue #38). Local preparation only:
no `git tag`, `npm publish`, `npm stage publish`, `gh release create` or
any other release-creation command was run.

### Commits

- Commit 1 (`chore(release): prepare 0.9.0 (#38)`):
  `2b57000c8de0ec1afbb58ed1ab4ba67b6eba7bc8` (short `2b57000`, on top of
  coordinator S24 review bookkeeping `8fc080e`; origin/main fast-forwarded to
  `b72e886`/`8fc080e` during S20-B before Commit 1). Contains the 0.9.0
  version bump, CHANGELOG, BACKLOG, maintained docs and tasks/design status
  updates and version-literal/version-hash test re-pins (20 files).
- Commit 2 (`test(release): re-baseline build parity for 0.9.0 (#38)`):
  `4e3ba68cf4d4c891c6e2512555f0c199786badae` (short `4e3ba68`; parity script,
  `parity.json`, `test/build-parity.test.ts`,
  `test/display-uri-hardening-s9.test.ts` ceiling/manifest pins and parity
  evidence in BACKLOG/design/this file — 7 files).
- Bookkeeping commit on top of `4e3ba68` (`docs(s20): record 21.1/21.2/21.4
  evidence (#38)`): records Commit 1/2 full SHAs and gate results and ticks
  21.1 and 21.2 in `tasks.md` (21.4 was already ticked in Commit 1; 21.3 and
  21.5 stay unticked). Only markdown (`tasks.md` and this file) changes in the
  bookkeeping commit, so `src/`, `dist/` build inputs and `test/` fixtures are
  byte-identical to `4e3ba68`.
- Baseline label in `test/fixtures/build/parity.json`:
  `0.9.0 release tree at 2b57000 with version literal 0.9.0; S20-B re-baseline to measured 0.9.0 bundles with standard +2% ceilings`.

### Pre/post sizes, hashes and public declarations

Two baselines are distinguished so "0.8.0 -> 0.9.0" is unambiguous:
(1) the **0.8.0 release** bundle baselines pinned before S20-B
(423,054/370,611/18,349/300 B, from 0.8.0 release commit `4248020`), and
(2) the **pre-bump working tree** at HEAD `7436554` whose version literal was
still `0.8.0` immediately before S20-B bumped it to `0.9.0`.

| Artifact | 0.8.0 release baseline B | Pre-bump `0.8.0` literal (`7436554`) B | Post-bump `0.9.0` B | Delta vs pre-bump | Delta vs 0.8.0 release | New +2% ceiling B |
| --- | --- | --- | --- | --- | --- | --- |
| `dist/cli.js` | 423,054 | 492,729 | 492,729 | 0 B (0.00%) | +69,675 B (+16.47%) | 502,583 |
| `dist/index.js` | 370,611 | 418,916 | 418,916 | 0 B (0.00%) | +48,305 B (+13.03%) | 427,294 |
| `dist/compat/cucumber-html-reporter.js` | 18,349 | 18,696 | 18,696 | 0 B | +347 B (+1.89%) | 19,069 |
| `dist/compat/cucumber-html-reporter.cjs` | 300 | 300 | 300 | 0 B | 0 B (0.00%) | 306 |

Bundle SHA-256 before -> after the version literal bump:
- `dist/cli.js`: `a307e3c8a52721809c032c4403062fd589c86e6a000d2aa9a5cb8971d2f7e2f7` ->
  `ea4e63eb1f3d39793e4c0e904bb6cbebd9b180a1a69c63b2edf8e375a3fd5ad8` (same byte size).
- `dist/index.js`: `756da9e0bfd61aa6221db01082d82bb8dcf7d24a618970a37aeceadfdf5f642a` ->
  `f0dda7ea56e9b302eb2796f0beca7c290f71b1020637582fa78811f689bb5843` (same byte size).
- Compat ESM `888b5cc63155413cb1b74e809b6a339e76696c5199cae724beacde4a8b1b2e23` and
  compat CJS `9b06de9cca8471d62d8e13a3cde0848f6149ce7f97b48301f36f85de0aa32f64`
  are byte-identical before and after the bump.

Client/CSS assets (unchanged by S20-B):
- `CLIENT_SCRIPT` 16,999 B (cap 17,500 B, 501 B headroom), SHA-256
  `a93999cb796674f9c26ee0dd01d15625c7b327f9e7bb82134937c8c7d243dfbc`.
- `REPORT_CSS` 46,074 B, SHA-256
  `45e9071847cc5be5ada5ed7cf61b1623bb39ea8a5cbf7732ba9827f9cc25c492`;
  `BASELINE_SCRIPT` 3,133 B and `BASELINE_CSS` 1,350 B unchanged.

Declarations and report pins:
- Declarations: 74 files (73 `.d.ts` + 1 `.d.cts`), 81 `dist` entries and
  100 packed tarball entries — counts unchanged from 0.8.0.
- Declaration manifest SHA-256:
  `aa9bcc0372223f752da68da3720c5c2aa7bccd4ca8c781f4cf17d4cf2227964c` ->
  `9ed211e542d54cd45f65244fd14d05089378660c87ec5295e601228550b3e59b`.
  Only `dist/version.d.ts` changed in the bump
  (`export declare const version = "0.9.0";`, 84 B): hash `8970a53c…` ->
  `c5233efcb5cde870bc08f188176cab539be34edd1a4f43f8d353b313ad5796b4`.
- Public entry declaration hashes are unchanged by the version bump
  (`dist/index.d.ts` `1a222efaa19b32559f98f3431dd4faccaaca251e91d3578c057034e7066c6d0d`,
  compat `.d.ts` `cfc766937702a216ea5b566f73b3c5704a804b3ed2ff8f3091220d48bf43c723`,
  compat `.d.cts` `eaf9f492d13e945e54972cedb884b6f757ee8a9edeebb70045afd27f4426f4bd`
  — both compat public declaration files are byte-identical to 0.8.0 release too).
- Public declarations additive summary (0.8.0 release -> 0.9.0): 0 declaration
  files added, 0 removed; 27 `.d.ts` hashes differ from 0.8.0 because slices
  S1–S26 added optional fields/types (S15 `EmailOptions.maxFailed`, S16
  `EmailOptions.includeErrors`, S17 `PdfOptions.format` and `CliPlan.pdfFormat`,
  S18 `PdfOptions.header/pageNumbers/title` and `CliPlan.pdfHeader/pdfPageNumbers`,
  S19 `report.finalAttemptMeta` in `MessageKey`, S1 details types, S13
  `playwrightGrouping`, S14 `slowest`, S26 `normalizeQuery`, S23 `sidecar`
  option docs/types, etc.). In public `dist/index.d.ts` the exported type
  additions are `SummaryEnvironment`, `SummaryCi`, `SummaryOptions` and
  `ReportFileOptions`, and `renderReport`/`summarizeReport` accept the
  additive `ReportFileOptions`/`SummaryOptions` option interfaces instead of
  `BaselineRenderOptions`. No runtime export was added or removed.
- Report hash: `79bfda0bd1def37c2f3b8cda77d19427984c3c5d1ec467024302a80060dd9385`
  (95,935 B) is byte-identical before and after the version bump (verified by
  rendering `happy.json` with `--title Characterization` on both builds and
  comparing buffers). Report HTML embeds no package version. Golden HTMLs and
  all characterization, chunk, PDF, slowest, logo, third-party and display-URI
  hashes did not fail the version bump and were not touched.

Tarball bytes and entries (plain `npm pack --pack-destination ... --json` with
host npm 10.8.2 on Node v26.15.1; release workflow pins npm 12.2.3, which S20-C
exercises on release runs):
- Pre-bump 0.8.0 pack (`tolkira-0.8.0.tgz`, clean `git archive` extract of
  pre-bump HEAD `8fc080e` built with repo `node_modules`): **877,074 B**,
  **100 entries**.
- Post-bump 0.9.0 pack (`tolkira-0.9.0.tgz`): **878,807 B**, **100 entries**
  (disk file length and `npm pack --json` `size` field agree at 878,807; both
  plain `npm pack` and `TOLKIRA_PACK_DIR` `npm run package:check` produced
  878,807 B / 100 entries; `npm run package:check` SHA-256 on that run
  `e9ae455f9e5442d12d06f5b88d947bc09e77486d8d6d517cc23e282732597ede`).
  Entry count is unchanged at 100 (81 `dist` + 19 root/docs files).

Build-parity re-baseline rule and script changes:
- `scripts/update-build-parity.mjs`: removed temporary
  `pinnedPreChangeBytes` (423054/370611/18349/300) and `approvedCeilingBytes`
  (493000/419000) and replaced the long S14–S26 historical comment with a
  concise 0.9.0 re-baseline comment. `preChangeBytes` is now each bundle's
  measured `dist/` size and `ceilingBytes` is always
  `Math.floor(measuredBytes * 1.02)`.
- `test/build-parity.test.ts`: `EXPECTED_MANIFEST_SHA256` updated to
  `9ed211e5…`; baseline assertion points at `2b57000` and `0.9.0`;
  `approvedCeilings` (493000/419000) removed in favour of asserting each
  bundle's `preChangeBytes` equals both the measured file size and the pinned
  0.9.0 byte count (492729/418916/18696/300) and `ceilingBytes` equals
  `Math.floor(budget.preChangeBytes * 1.02)`. `pkg.version` pin is `'0.9.0'`.
  Compat natural baseline is 18,696/300 B with 19,069/306 B ceilings.
- `test/display-uri-hardening-s9.test.ts` parity pin block (caught by the first
  `npm run check` coverage run after re-baseline): manifest prefix updated to
  `/^9ed211e5/` and `ceilingBytes` pins updated to `502_583` cli, `427_294`
  index and `19_069` compat ESM (`306` CJS unchanged); `dist/display-path.d.ts`
  (`24047463`), public `dist/index.d.ts` and report (`79bfda0b`) pins stay
  unchanged. Targeted run of this file with `compat-cjs` and `build-parity`
  passed (397 tests).

### Version and pin updates list

- `package.json`, `package-lock.json` (root and `packages[""]`):
  `0.8.0` -> `0.9.0` (edited directly, no git tag). `src/version.ts` ->
  `'0.9.0'` (phase remains `'development'`).
- `README.md` Current release -> `**v0.9.0**` (links kept: npm and
  CHANGELOG); comparison check-date line now separates 2026-12-19 competitor
  verification from the 0.9.0 Tolkira row.
- `docs/AGENT-INTERFACE.md` capabilities example `"version": "0.9.0"` and
  manifest example `"tool": { "name": "tolkira", "version": "0.9.0" }`
  (B-080 pins pass; other 0.8.0 strings in docs are historical byte-equality
  comparisons and stay historical).
- Re-pinned version-bearing hashes only where they failed after the bump
  (full vitest run before re-pin showed exactly 6 failures, all version or
  version-carrying-hash literals):
  - `test/smoke.test.ts` (`version` literal `'0.9.0'`) and
    `test/build-parity.test.ts` (`pkg.version` `'0.9.0'`).
  - `test/cli-equivalence.test.ts`: `--version` SHA-256
    `9d8c94f1ad3ea96b1e2ac4914fda4cb93c76b4a3e0d8cc6dd8976d6c0b227d15`
    (still 6 B: `0.9.0\n`); `--capabilities` SHA-256
    `42d636da6b17bd89ecf6fb92ef5d060f1cc3a9053d9a35512853809a82acbf20`
    (still 1,463 B; `--help` hash and byte count unchanged at 3,467 B).
  - `test/cli-attachment-roots.test.ts` `CAPABILITIES_SHA`,
    `test/pdf-format-docs-s17.test.ts` and
    `test/pdf-header-docs-s18.test.ts` capabilities hash ->
    `42d636da…acbf20` (all 1,463 B).
  - `test/render-incident-html.test.ts` manifest SHA-256 ->
    `0738a69fc26a20ba80444026097cd754aeb598f791a8b8c885d85ede4fe05d6a`
    (manifest embeds `tool.version`).
- `THIRD-PARTY-NOTICES.md` verified against bundled components and left
  unchanged: only `@cucumber/tag-expressions` 11.2.0 (MIT) is bundled into the
  client script, `dist/index.js` and `dist/cli.js`; S22 added only
  devDependencies `fast-check` 4.11.1 and `@fast-check/vitest` 0.6.2 and
  runtime `dependencies`/`peerDependencies` are unchanged. License/notice
  drift tests and `package:check` notice checks pass.

### CHANGELOG, BACKLOG and docs summary

- `docs/CHANGELOG.md`: empty `## [Unreleased]` kept on top; added
  `## [0.9.0] - 2026-12-23` with `### Breaking` (display-URI
  canonicalize-then-redact + pre-1.0 minor note + migration note), `### Added`,
  `### Changed`, `### Fixed`, `### Security` and a `**Migration notes (0.8.0 -> 0.9.0).**`
  block. Moved the Unreleased display-URI entries into 0.9.0 (clean UTF-8
  `café`, no mojibake; S9 changelog doc pin green), verified exact flag names
  against `src/cli.ts` help, `src/cli/plan.ts`/`args.ts` and
  `src/options.ts` (`--details`, `--fail-on`, `--ci generic`/`github`,
  `--index`, `--playwright-group-by` with API `playwrightGrouping`,
  `--slowest`, `--email-limit`, `--email-errors`, `--pdf-format`,
  `--pdf-header`, `--pdf-page-numbers`), covered D1–D11 outcomes and S21–S26
  outcomes, and documented all requested migration/re-baseline notes and
  recorded overrides (S7 B-078 D7 override, CodeQL weekly Monday cron B-073
  override, Scorecard `publish_results: true` / job `id-token: write` / no
  weekly cron, B-070 deferral). S27 visual gallery is intentionally **not**
  listed in CHANGELOG per task 21.2; its local dev-tooling availability is
  recorded in `tasks.md` §21 intro, `docs/DROP-IN-VALIDATION.md` and
  `docs/BACKLOG.md`.
- `docs/BACKLOG.md`: verified already-resolved entries for B-050, B-067,
  B-069, B-077, B-078 (D7 override), B-076, B-021/B-022, B-026, B-030 (Letter
  subset), B-085, B-086, B-087, B-090, B-095, B-096, B-097 and 0.8.0 MKT S12
  cleanup, and updated S1/S3/S6 partials/triggers (B-035 summary/manifest/CI
  locations now complete, email location deferral kept; `--details`
  count-only warning and generic CI warning residual trigger kept; S6 history
  `revision` entry; GitHub annotation text sanitising marked resolved by S3
  with residual trigger; CI output polish partial S3 update; Playwright
  file-level grouping marked resolved by S13 with shim/stream trigger), B-073
  row and CodeQL/Scorecard/S22/S20 decisions (weekly override, default-setup
  `state: not-configured` re-read 2026-12-23, S22 fast-check for four parsers
  including Playwright, S23 fixes and verified dismissals, current open alert
  inventory with 10 open Scorecard alerts after FuzzingID #44 fixed by S22
  fast-check, attestation job and S20-A reviews, immutable releases enabled
  `enabled: true` on 2026-12-23 with read-back JSON and new-releases-only
  scope, dependency-review/StrykerJS/knip MCP deferrals with triggers),
  B-070 explicit D10 deferral in open row and LIMITATIONS, B-088 detailed
  exception history closed with final 0.9.0 +2% re-baseline (open B-088
  internal-seam template row itself stays open with its trigger), Incident
  panel UX follow-ups (S24 filter visibility resolved, S25/S26 current and all
  remaining deferred triggers — UI-6, baseline combined `?change=` cases,
  tabs roving tabindex, Expand-all filtered rows, incident-row focus, slowest
  print break, German singular slowest note, incident noise/open attachments —
  explicitly confirmed kept), S27 dev tooling availability decision and B-080
  0.9.0 pin exercise note. S23 non-blocking compat headroom note updated for
  the new 19,069 B compat ceiling. No trigger-gated item was silently dropped.
- Maintained docs: `README.md`, `docs/AGENT-INTERFACE.md`,
  `docs/LIMITATIONS.md` (B-070 limit + incident panel row), `docs/BACKLOG.md`,
  `CONTRIBUTING.md`, `SECURITY.md`, `docs/ARCHITECTURE.md`,
  `docs/DROP-IN-VALIDATION.md` (CSS hardening reviews PASS on `46abc9d`:
  SCR, CR, DAR, STR, UXR all PASS; S20 packed host matrix left open; S27
  availability note), `design.md` and `tasks.md` maintained S20 status text.
  Checked `docs/AGENT-SNIPPET.md`, `docs/PRODUCT.md`, `docs/EMAIL.md`,
  `docs/PDF.md`, `docs/CI.md`, `docs/I18N.md`, `docs/PLAYWRIGHT-JSON.md` —
  already current for 0.9.0 flags (S12 and slice docs updates had landed), so
  no redundant rewrite was needed. `docs/LIMITATIONS.md` top
  `Last verified: **2026-12-20**` line was intentionally kept because
  `test/featureless-messages-docs-s8.test.ts:245` pins it (S8 contract pin
  preserved, never loosened).
- Tasks: 9.2 ticked with explicit note `Superseded by §22 (22.1–22.9 all
  complete); historical S9 entry retained.`; 21.4 ticked with full SHAs and
  Done note. 25.2 was ticked by the coordinator (not S20-B). 21.3 and 21.5
  remain `[ ]`.

### Immutable-release API execution and read-back

- Prior GET `/repos/Silasoa/tolkira/immutable-releases` (2026-12-22):
  `{"enabled":false,"enforced_by_owner":false}`.
- Prerequisite check (coordinator, verified in source by S20-B reading
  `CONTRIBUTING.md` release step 7): release workflow never creates or modifies a
  GitHub Release; the maintainer manually creates the draft release and
  attaches the checked `.tgz`, `.sha256`, `tolkira-sbom.cdx.json` and both
  `.sigstore.json` bundles **before** publishing (step 7), so all assets exist
  before immutable release lock-in.
- Enablement: coordinator executed `PUT` to
  `repos/Silasoa/tolkira/immutable-releases` on 2026-12-23 after that check.
- Coordinator post-enablement GET read-back (2026-12-23):
  `{"enabled":true,"enforced_by_owner":false}`.
- Independent S20-B read-only GET re-read on **2026-12-23T20:17:53Z** (UTC):
  `{"enabled":true,"enforced_by_owner":false}`. CodeQL default-setup GET at
  the same check still returned `{"state":"not-configured", ...}`.
- Scope statement: GitHub immutable-release enablement applies **only to
  releases published after enablement**, not retroactively to existing
  releases; no retroactive signing or mutation of v0.7/v0.8 (or any older
  release) occurred. Live post-approval attestation verification (task 21.5)
  remains open and is never tested by early tag/release creation.

### Scorecard probe wording correction (upstream source verified 2026-12-23)

Read directly from `ossf/scorecard` `main` via GitHub API on 2026-12-23:
- `probes/releasesAreSigned/impl.go`: `signatureExtensions = []string{".asc", ".minisig", ".sig", ".sign", ".sigstore", ".sigstore.json"}`
  and `releaseLookBack = 5` — `releasesAreSigned` **already** accepts
  `.sigstore.json`.
- `probes/releasesHaveProvenance/impl.go`:
  `provenanceExtensions = []string{".intoto.jsonl"}` and
  `releaseLookBack = 5` — `releasesHaveProvenance` (not
  Signed-Releases as a whole) is the probe that looks for `.intoto.jsonl`.
- `checks/evaluation/signed_releases.go`: probes used are
  `releasesAreSigned`, `releasesAreImmutable` and
  `releasesHaveProvenance`; evaluation assumes at most five releases
  (`totalReleases > 5` is an error) and assigns 8 for signed, 10 for
  provenance, and 10 for immutable (`releasesAreImmutable` treated like
  provenance). Conclusion kept accurate: attached `.sigstore.json` bundles and
  immutable releases earn credit on new releases without `.intoto.jsonl`,
  and improvement is still gradual over the last five releases with assets
  because older unsigned releases remain in the window until displaced; no
  retroactive signing and no immediate full-score promise. Corrected in
  `CONTRIBUTING.md`, `SECURITY.md`, `design.md` and `docs/BACKLOG.md`
  (CHANGELOG carries the same corrected wording). Historical 2026-12-22
  `specs/release/spec.md` and `proposal.md` lines were left as dated
  contract history.

### Review and CI statuses recorded for S20-B

- S20-A blind reviews: **all PASS** — Ember round SCR, CR, SEC, DAR, STR all
  PASS on `c6218ca`; independent cross-check round SCR PASS and CR/SEC/DAR/STR
  PASS (CR also ran actionlint 1.7.12 and zizmor 1.33.1 clean).
- CI on `c6218ca` (verified via `gh run view 51306000518`): CI workflow run
  `51306000518` overall `failure` with only `e2e-macos` `failure`
  (WebKit plain-Tab test `incident.spec.ts:1230`, because macOS Safari/WebKit
  default Tab skips buttons); `hygiene`, `check (22)`, `check (24)`,
  `check (26)`, `check-windows`, `workflows` (actionlint/zizmor/shellcheck),
  Linux `e2e` and `package` all `success`. CodeQL run `51306000120` and
  Scorecard run `51306000309` `success`. The WebKit Tab traversal issue was
  fixed by `25b7fbc` and `7436554` (Option+Tab `Alt+Tab` on WebKit darwin
  only; all assertions unchanged).
- CI on `7436554` (verified via `gh run view 51427779713`): run
  `51427779713` final observed state is `status: completed`,
  `conclusion: cancelled` — `workflows` **PASS** (actionlint/zizmor/shellcheck),
  `hygiene`, `check (22)`, `check (24)`, `check (26)`, `check-windows`
  and `package` all `success`; `e2e` and `e2e-macos` were `cancelled`
  when later coordinator pushes to main (`d8281d4`, `9563a30`, `b72e886`,
  `8fc080e`) superseded the run. CodeQL run `51427779796` and Scorecard run
  `51427779949` on `7436554` were `success`. Subsequent pushes likewise
  queued new CI runs (e.g. run `51430863236` on `8fc080e` was queued at
  check time); S20-C verifies the final release commit's CI run.
- S24 review outcome: coordinator ran the six S24 blind reviewers (SCR, CR,
  DAR, STR, UXR, SEC) on S24 commits `5a46f08`/`b45583e` and current HEAD:
  SCR, CR, SEC and UXR PASS; initial DAR and STR FAIL findings were fixed by
  test fixer `d8281d4` and docs/spec commits `9563a30` and `b72e886`, and
  DAR and STR re-reviews both PASS. Coordinator (not S20-B) ticked task 25.2
  and recorded this in `8fc080ea9fe2578c7a9cff79610c1802c71c0388`. Final
  0.9.0 release sign-off including MKT/PCA/security/final snippet+release-note
  review remains part of open task 21.3 (S20-C).

### Open code-scanning alert inventory (read-only API, 2026-12-23)

Read via `gh api 'repos/Silasoa/tolkira/code-scanning/alerts?state=open&per_page=100'`:
**25 open alerts** total — **15 CodeQL** and **10 Scorecard**. Full per-rule
list and paths are in `SECURITY.md` and `docs/BACKLOG.md` (B-073); summary:
- CodeQL 15: stale disabled default-setup #3 and #6 (advanced instances fixed,
  never dismissed); twelve new golden-fixture alert numbers #88–#91, #93, #94,
  #96–#101 on `minimal.html` and `attachments-presentation.html`
  (`js/use-before-declaration` ×4, `js/useless-assignment-to-local` ×6,
  `js/automatic-semicolon-insertion` ×2; #92/#95 are `state=fixed`) caused by
  post-S23 client/markup changes in embedded golden scripts and **not** covered
  by the 12-alert dismissal approval; and high-severity #87
  (`js/incomplete-multi-character-sanitization`) on
  `test/pdf-header-s18.test.ts:94` (test-only tag-strip regex), open on
  `main` at `7436554` (advanced analysis, created 2026-12-22T21:59:06Z).
  None of #87 or #88–#101 was dismissed or fixed by S20-B; they are recorded as
  open S20-C disposition items in BACKLOG B-073.
- Scorecard 10 open: `BranchProtectionID` #37, `PinnedDependenciesID`
  #38–#43 (6), `MaintainedID` #45, `CodeReviewID` #46 and
  `CIIBestPracticesID` #47. `FuzzingID` #44 is `state: fixed` (fixed at
  2026-12-22T15:49:08Z) after S22's `fast-check` property tests landed.

### S20-B gate results

All gate commands ran green on the committed 0.9.0 tree (`4e3ba68`), and the
full gate is re-run again on the final bookkeeping commit HEAD before push
(identical `src/`, `dist/`, fixtures and `package.json` — only this file and
`tasks.md` differ in the bookkeeping commit). Results on `4e3ba68` (host
Windows, Node v26.15.1, npm 10.8.2):

- `npm run hygiene`: exit 0 (`hygiene: ok`).
- `npm run check`: exit 0 — i18n check 24 passed; typecheck (server + client),
  oxlint `--type-aware --max-warnings=0`, knip (no unused exports; 2
  pre-existing `knip.json` configuration hints for `publint` ignoreDependencies
  and compat `.cts` entry pattern), oxfmt format check and tsdown/tsc build all
  green. Coverage unit suite: **191 test files passed (191)**, **4,026 passed,
  64 skipped** (4,090 total, 0 failed). Coverage: statements **96.5%**
  (6,645/6,886), branches **91.77%** (5,544/6,041), functions **97.34%**
  (1,100/1,130), lines **97.56%** (5,930/6,078).
- `npm run test:e2e`: exit 0 — **741 tests total: 721 passed, 20 skipped,
  0 failed** (3.0 min) across Chromium, Firefox and WebKit.
- `npm run package:check`: exit 0 — packs once, `verifyPackList` OK (**100
  entries**), publint `--strict` and attw pass (expected `node10` warnings
  ignored per `package.json`/config; CJS/ESM entry resolutions green), tarball
  `tolkira-0.9.0.tgz` **878,807 B** (100 entries).
- `npm audit --audit-level=high`: exit 0 (`found 0 vulnerabilities`).
- `npx openspec validate ci-gate-agent-model --strict`: exit 0
  (`Change 'ci-gate-agent-model' is valid`).

## Remaining open after S20-B

- **S20-C (task 21.3, stays `[ ]`):** full five-row
  `docs/DROP-IN-VALIDATION.md` matrix on the packed `tolkira-0.9.0.tgz` with
  recorded host pins/results; pre-release audit (git identities, secret scan
  categories and history, `gh api` code-scanning/secret alerts including the
  13 non-stale open CodeQL alerts disposition decision above, `gh secret list`,
  `npm view maintainers`, screenshot/release-note hygiene); final review set
  including MKT, security sign-off and PSA for final agent snippet and GitHub
  Release notes (short user-facing summary per CONTRIBUTING rules — internal
  counts/hashes stay in CHANGELOG only). User must explicitly approve 0.9.0
  before any tag, stage or publish.
- **Task 21.5 (stays `[ ]`):** post-approval live attestation verification
  after explicit maintainer approval of `v0.9.0`: observe release run on the
  approved tag, confirm `attest` succeeded before `publish` staged, confirm
  manual GitHub Release assets (tarball, `.sha256`, SBOM, both
  `.sigstore.json` bundles) attached before publish on immutable release,
  and run/report `gh attestation verify` online and `--bundle` offline for
  both tarball and SBOM. Never create a tag or release early to test it.

- CodeQL alert #87 (`js/incomplete-multi-character-sanitization` on `test/pdf-header-s18.test.ts`): fixed in test commit `b51099a` (`b51099a8481a58ac6a2f9cd1434fedfde28dbc1a`) by replacing the tag-strip regex in `templateText` with an exact linear `<`..`>` scan; all template text/entity assertions unchanged. No dismissal via API.

## S20-C update — host matrix, audit, reviews and current alert inventory

Date: 2026-12-23 (meta-issue #38, task 21.3 evidence consolidation; task 21.3
intentionally remains `[ ]` until coordinator verifies post-push MKT/PSA
re-reviews and CI green, plus user alert dispositions).

- **Host matrix (21.3 Part A):** five required `docs/DROP-IN-VALIDATION.md`
  rows run against the packed 0.9.0 tarball built from `881a3fa` on Windows 11
  with npm 12.2.3 packing (`878,807 B`, 100 entries, SHA-256 `e9ae455f…`):
  **all 5 rows PASS** (plus group/compat shim, 20/20 Chromium viewport checks,
  PDF A4/Letter header/page-number checks and email cap/snippet checks).
  Full details in `s20-host-evidence.md`. Final-candidate re-pack on clean
  `git archive` export of `291497e` with npm 12.2.3: **879,878 B**, 100 entries,
  SHA-256 `3260c0365e6d1747db680a3784c843604854ed03cdeb0386a74ccb5ddbf5426d`;
  file-by-file internal diff vs the `881a3fa` tarball found identical 100-entry
  set, all 81 `dist/` files byte-identical and only 5 packed docs differing
  (`SECURITY.md`, `docs/AGENT-INTERFACE.md`, `docs/AGENT-SNIPPET.md`,
  `docs/EMAIL.md`, `docs/LIMITATIONS.md`). `package:check` via npm 12.2.3 green.
- **Pre-release audit (21.3 Part B):** all 8 audit items **PASS** (commit
  identities, tree/full-history secret scan + hygiene, secret-scanning alerts
  0 and push protection on, repo secrets only `NPM_TOKEN`, npm maintainer
  project address, screenshot/release-note hygiene, read-only alert snapshot,
  package allowlist hygiene). Full details in `s20-audit-evidence.md`. No
  alert was dismissed and no tag/stage/publish/release was created.
- **CI on `0164f68`:** CI run `51435711222` completed `status: completed`,
  `conclusion: success`; CodeQL run `51435711274` completed `conclusion:
  success`; Scorecard run `51435711240` completed `conclusion: success`.
  (`0164f68` sits directly above `b51099a`; later `55fe7fd` was docs-only.)
- **Alert #87 and fresh open-alert snapshot:** read-only GET on alert #87
  confirms `state: fixed`, `fixed_at: 2026-12-23T20:56:02Z` — fixed in test
  code by `b51099a`, not dismissed via API. Fresh read-only GET
  `repos/Silasoa/tolkira/code-scanning/alerts?state=open&per_page=100` at
  `2026-12-23T21:07:42Z`: **24 open code-scanning alerts = 14 CodeQL + 10
  Scorecard**.
  - CodeQL (14 open): #3 and #6 (stale disabled default-setup dynamic
    instance from `d712cdc`, advanced instances fixed, never dismissed) and
    the 12 golden-fixture alerts #88–#91, #93, #94, #96–#101 (#92 and #95
    `state: fixed`). The 12 golden-fixture and stale #3/#6 alerts await the
    user's explicit disposition (user cards pending at time of edit; none
    approved or dismissed). GitHub CodeQL default setup remains
    `state: not-configured`.
  - Scorecard (10 open, expected open with `main` unprotected): #37
    `BranchProtectionID`, #38–#43 `PinnedDependenciesID` (6), #45
    `MaintainedID`, #46 `CodeReviewID`, #47 `CIIBestPracticesID` (#44
    `FuzzingID` `state: fixed`). No alert mutation API call was made by S20-C.
- **CR / PSA / MKT / review residual fixes in S20-C docs:** corrected the
  0.8.0 byte-identity migration notes to exact summary/history/manifest/email
  fields (summary `schemaVersion` 2, history `schemaVersion` 1 default / 2 wide
  window unchanged, manifest `schemaVersion` 1, history has aggregate fields
  only and no per-scenario URI; email renders `counts.features` and
  `scenario.feature`), qualified S8/S9 default email claims across
  CHANGELOG/AGENT-INTERFACE/EMAIL/LIMITATIONS, fixed the `markdown-it` range
  attribution (`^15.0.3` -> `6c8b8ab` `^15.1.1` -> `5404900` `^15.2.0`), added
  #87 test-only fix to CHANGELOG, updated `AGENT-SNIPPET.md` baseline
  re-baselining rules plus `--playwright-group-by` and `--slowest <n>` (1–50),
  scrubbed numeric market figures from `docs/research/**`, and marked the
  superseded S18 493,000/419,000 B ceilings in `design.md` as historical.
  `CONTRIBUTING.md` references now cite release step 7 without brittle line
  numbers.
- **Follow-up completed after this S20-C docs update:** MKT, PSA, CR and DAR/SEC
  re-reviews all PASSed on `a32fd56`; CI run `51439630530` on `a32fd56` completed
  `success` (all nine jobs `success`, including `e2e-macos`); CodeQL run
  `51439630413` and Scorecard run `51439630313` on `a32fd56` `success`; task
  21.3 ticked. The 12 golden-fixture and stale #3/#6 dispositions above were
  approved by the user on 2026-12-23 and executed as follows: all 12 golden
  alerts (`#88–#91`, `#93`, `#94`, `#96–#101`) dismissed with reason
  `used in tests` and static golden-fixture comment, and `#3`/`#6` dismissed
  with reason `false positive` and explicit advanced-CodeQL fix comment.
  All 14 read back `state: dismissed` with the matching `dismissed_reason`, and
  the fresh `state=open` query returned **10 open code-scanning alerts total
  (0 CodeQL, 10 Scorecard)**. Only explicit per-version user approval of 0.9.0
  before any tag/stage/publish and task 21.5 live post-approval attestation
  verification remain open.

## S20 closeout and task 21.5 live release verification (2026-12-24 — PASS)

All S20 tasks (21.1–21.5) are complete; Tolkira 0.9.0 is released and
verified. (Supersedes the S20-C closeout sentence that 21.5 and tag/stage/
publish remained open.)

- **Final pre-tag state and reviews:** S28 (pre-tag hardening including
  29.5 CodeQL #102 linear fix and 29.6/29.7 source-map tarball exclusion)
  passed reviews and landed on `main`. Final 29.6/29.7 reviews — SCR, CR,
  DAR (after fix in `045cf60`) and PCA — all **PASS** on
  `9b7a709`/`9b16a8b`/`045cf60`. Post-push pre-tag CI run `51490234198` on
  `045cf60` completed with **all 9 jobs `success`** (incl. `e2e-macos`,
  `602 s`); CodeQL run `51490234203` `success`; 0 open CodeQL alerts, 0
  secret-scanning alerts, 0 open Dependabot alerts.
- **Approval and tag:** after S28 green/reviewed on `main`, the maintainer
  gave explicit per-version approval for 0.9.0. Annotated tag `v0.9.0`
  (object `a0e0f819251c93138cfdc6fe4827f6fe14f7cdcd`) points to
  `045cf601ae330984a7d1301d047f3d99b291ca12` and was not moved or recreated.
- **Release workflow `51494298067`:** attempt 1 `gate-macos` cancelled for
  GitHub runner capacity only; attempt 2 (rerun failed jobs) had
  `gate-linux`, `gate-macos`, `package`, `attest` and `publish` all
  `success`. `publish` ran only after `package` and `attest`
  (`needs: [package, attest]`) with maintainer `release` environment
  approval; npm provenance was signed in Sigstore at `logIndex=4577932721`.
- **npm publication:** staged ID
  `1b625e5e-fbab-4bc6-9505-ccf124eb0b8d` approved by the maintainer with
  2FA; `npm view tolkira version` and `dist-tags` show `latest: 0.9.0`.
  Registry tarball (`npm pack tolkira@0.9.0`) is **416,596 B**,
  **byte-identical** to the CI `package` tarball, SHA-256
  `3272bd096d9971e7f05a62847aa24ed3e2b68b5dbe17dc6d079b695e2f39fa72`,
  shasum `4ecb4e0658f8ca0516182de891e86dbabbf77d2d`, integrity
  `sha512-yT0Wkp3NzLFbQiX4HehFuDhp1JXPzwbwGCiL31ImhejIXV2buEpXWbxqFEjELWJiDx5vEiiZ/8RmMSUJsdReAw==`,
  **97 files**, **0 `.map`**.
- **GitHub Release:** `v0.9.0` (ID `496197445`,
  `https://github.com/Silasoa/tolkira/releases/tag/v0.9.0`) created as a
  draft, all 5 assets attached and SHA-verified against CI downloads before
  publish (`tolkira-0.9.0.tgz` 416,596 B, `tolkira-0.9.0.sha256` 84 B,
  `tolkira-sbom.cdx.json` 15,018 B, `tolkira-0.9.0.tgz.sigstore.json`
  10,349 B, `tolkira-sbom.cdx.json.sigstore.json` 10,400 B), then published
  (`draft: false`, `prerelease: false`). `/releases/latest` returns `v0.9.0`
  (`make_latest` latest) and `isImmutable: true` is confirmed live. Release
  body is short user-facing (~190 words: 4 highlights, Breaking migration
  note, CHANGELOG link).
- **21.5 live attestation verification PASS:** `gh attestation verify`
  online and offline (`--bundle` with attached `.sigstore.json` files)
  succeeded on both `tolkira-0.9.0.tgz` and `tolkira-sbom.cdx.json`
  (1 attestation verified per asset per mode, SLSA v1
  `https://slsa.dev/provenance/v1`). Local asset mirror kept in temp.
- **Meta-issue #38:** verification comment posted and issue **closed**.

