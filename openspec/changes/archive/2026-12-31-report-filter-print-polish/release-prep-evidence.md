# 0.10.0 release preparation evidence

Date: 2026-12-31. Branch `main`; base `HEAD` `55b9da4` plus release preparation
`66577ca` and the CodeQL #120 follow-up fix commit on top. Explicit per-version
release approval for 0.10.0 was granted by the maintainer on 2026-12-31. This
record covers local preparation only: no push, tag, stage, publish, GitHub
Release or issue closure was performed.

## Version, changelog and build parity

- `package.json`, both root and `packages[""]` versions in `package-lock.json`,
  and `src/version.ts` are `0.10.0`.
- `dist/version.d.ts` literal, declaration manifest, CLI capabilities/version
  and manifest byte pins were re-pinned from measured 0.10.0 output:
  - `--version`: 7 B, SHA-256
    `dc24feb5bd35084d8ae32a4eafbec12352707d4662401fcbcc9bbd696cde77a9`.
  - `--capabilities`: 1,464 B, SHA-256
    `fa405b0483a90f8f23a6e55b3485968c8064d890998b377275e07ca0647f6e28`
    (schema 1 unchanged; `--email-meta`/`--redact-paths` still not enumerated).
  - Parity fixture: baseline `0.10.0 release on report-filter-print-polish over
    incident density on 0.9.2 release on 0.9.1 on 0.9.0 baseline 2b57000`,
    `declarationCount` 83, `distEntries` 90, `tarballEntries` 106, public
    declaration hashes unchanged, declaration manifest `b72678b5…` (only
    `dist/version.d.ts` changed), `report.sha256`
    `eba3e40494b60c50c1ff557daa2191e91156ba9d7ebe24810582d946563b79a3`,
    bundles `dist/cli.js` 511,678 B (ceiling 521,911 B) and `dist/index.js`
    438,882 B (ceiling 447,659 B), compat 18,761/300 B under 19,136/306 B.
    The version bump added 1 B per consumer bundle; the CodeQL #120 follow-up
    removed 3 B per bundle and changed the report hash from `72ef10f5…` to
    `eba3e404…`.
- `docs/CHANGELOG.md`: `[Unreleased]` kept empty; new `## [0.10.0] - 2026-12-31`
  section covers all eight changes accurately: email metadata (#48/B-025),
  opt-in path redaction (B-068, including the approved measured bundle ceiling
  exception), CI browser matrix (#46), container install smoke (#45/B-053),
  incident panel density (#43), report filter/print/unit polish (#42/B-070),
  internal-seam template wording (B-088), CR stripping (B-098) with the
  spec-sync note, and the CodeQL #120 copy-helper follow-up under Fixed. No
  `### Breaking` section: no declared public API, CLI flag/default, exit-code,
  schema or baseline-identity breaking change; the intentional default report
  byte change and CR normalization are stated in the release intro, and B-099
  remains the open German metadata-free email overflow window. The local release
  tarball measured **436,969 B** (106 entries, 0 `.map`), +4.89 % over the
  416,596 B 0.9.0 baseline and +6.34 % over the 410,903 B 0.9.2 tarball (under
  the 10 % housekeeping limit; re-measured after the SCR/DAR docs-only wording
  fixes; the pre-review measurement was 436,550 B).
- Version-bearing and report-byte test pins updated from measured output only:
  `test/tooling/build-parity.test.ts`, `test/report/display-uri-hardening-s9.test.ts`,
  `test/render/smoke.test.ts`, `test/render/render-incident-html.test.ts`,
  `test/summary/redact-paths-summary.test.ts`,
  `test/docs/incident-density-docs.test.ts`,
  `test/cli/{capabilities,cli-equivalence,cli-attachment-roots,redact-paths-cli,email-metadata-cli}.test.ts`,
  `test/docs/{email-metadata-docs,pdf-format-docs-s17,pdf-header-docs-s18,featureless-messages-docs-s8}.test.ts`,
  plus the #120 report-byte re-pins in `test/helpers/asset-pins.ts`,
  `test/render/render-characterization.test.ts`,
  `test/render/slowest-s14.test.ts`,
  `test/cli/{slowest-cli-s14,pdf-format-cli-s17,pdf-header-cli-s18,logo-bounded-read-s7}.test.ts`,
  `test/report/{redact-paths-report,s28-ci-url-parity}.test.ts` and
  `test/fixtures/build/parity.json`; the two golden snapshots were updated as
  snapshots (`test/fixtures/render-golden/{minimal,attachments-presentation}.html`),
  not as a `render-golden.test.ts` change. No assertion was dropped, skipped or
  weakened.

## OpenSpec archive and spec sync

- All eight pending changes were archived with the installed OpenSpec archive
  command to `openspec/changes/archive/2026-12-31-<change>`:
  `ci-browser-matrix`, `container-install-smoke`, `email-metadata`,
  `opt-in-path-redaction`, `strip-ansi-cr-fast-path`, `incident-panel-density`,
  `report-filter-print-polish` (spec-updating) and `seam-template-doc-wording`
  (`--skip-specs`, no spec delta).
- Main specs synced: 27 requirements added and 15 modified across `cli-api`,
  `email-summary`, `localisation`, `release`, `report-rendering` and
  `test-infrastructure`; modified requirements carry their full content, no
  delta headers remain and no duplicate requirement titles exist in any main
  spec. `performance` and the other unchanged specs stayed as-is.
- **cli-api CR spec-sync debt resolved:** the `Keep Azure annotations bounded
  and inert` requirement now states that ANSI sequences and C0/C1 controls
  including CR are stripped before escaping and that the remaining `%`, `]`, LF
  and Unicode line separators are escaped; the internal CR `%0D` branch is
  recorded as unreachable defence. This matches B-098 implementation,
  `docs/CI.md` and `docs/AGENT-INTERFACE.md`, and the B-098 Decisions note in
  `docs/BACKLOG.md` records the debt as resolved during this archive sync.
- `openspec list`: no active changes found (only `archive/` remains).
- `openspec validate --specs`: 10 passed, 0 failed (10 items). Strict
  `openspec validate --specs --strict`: 6 passed, 4 failed due only to 16
  long-requirement warnings (cli-api 4, compatibility 1, input-formats 3,
  report-rendering 8; no errors; same 4 failing specs and same 16-warning total
  as the pre-archive baseline, but the warning set swapped by one: cli-api's
  `Keep Azure annotations bounded and inert` is newly over 500 characters after
  the synced CR sentence, while report-rendering's `Show the exact report HTML
  size` dropped below 500 when its requirement was shortened. The other 15
  warnings are pre-existing; strict was already warning-failing before this
  prep).

## BACKLOG, current-state docs and screenshots

- `docs/BACKLOG.md`: removed the resolved B-025 and B-068 rows from the Open
  work table (their Resolved entries were already present); B-070, B-098,
  B-088 and B-053 remain resolved with evidence links; B-099 and all other open
  trigger-gated rows stay listed. Evidence links and references updated to the
  archived change paths; the B-098 Decisions spec-sync debt note records its
  resolution. No unresolved entry was deleted.
- Current-state docs updated: `README.md` current release v0.10.0;
  `docs/AGENT-INTERFACE.md` capabilities and manifest examples 0.10.0;
  `docs/ARCHITECTURE.md` and `DESIGN.md` measured 0.10.0 parity numbers (updated
  to the final #120 values: `CLIENT_SCRIPT` 17,487 B / `fb906f80…`, bundles
  511,678/521,911 and 438,882/447,659 B, report SHA `eba3e404…`, goldens
  75,075/79,385 B); `docs/LIMITATIONS.md` last-verified date 2026-12-31,
  archived evidence link and final client size; `docs/COMPARISON.md` current
  0.10 shell scope and incident/attachment wording; `docs/DROP-IN-VALIDATION.md`
  archived evidence links and #120 client-script −3 B addendum; `SECURITY.md`
  release-prep audit snapshot with #120 root cause/fix; `docs/BACKLOG.md` B-070
  resolution client-size note; `docs/CHANGELOG.md` 0.10.0 measured values;
  `docs/comparison/PROVENANCE.md` new capture provenance.
- Screenshots: `npm run build && npm run visual:gallery -- --tag
  0.10.0-release-prep` produced the 17-capture local gallery under ignored
  `.tmp/visual-history` (not committed). The 13 `docs/comparison/new-shell-*.png`
  images and byte-identical `docs/comparison/tolkira-report.png` hero were
  regenerated on 2026-12-31 from the 0.10.0 release candidate build via the
  documented Chromium 1440x900 recipe in `docs/comparison/PROVENANCE.md`; the
  `old-*.png` reference captures are untouched. The images show the compact
  incident panel, closed non-screenshot incident disclosures and current shell,
  with no browser chrome, local paths, personal names or email addresses. All
  27 tracked images were checked for PNG text-metadata chunks (0 found).

## Pre-release housekeeping and audit

- `npm run build` then `npm run release:housekeeping`: **PASS**
  (`release:housekeeping: tarball: 106 entries, 436969 bytes; tracked files:
  1357`, `release:housekeeping: ok`, re-measured after the docs-only review
  wording fixes; pre-review 436550 bytes). Tarball has 106 entries, 0 `.map`;
  growth +4.89 % over the 416,596 B 0.9.0 baseline and +6.34 % over the
  410,903 B 0.9.2 tarball, below 10 %. No tracked tool-cache folders, duplicate
  root `PRODUCT.md`, unexpected root directories, source maps or forbidden
  allowlist entries were found.
- **Commit identities:** 4 distinct author identities across 1,083 commits
  (`Silas Meilbeck`, `Silasoa`, `Tolkira`, `dependabot[bot]`); author emails
  classify as 2 GitHub noreply + 1 project-local alias; committer emails add 1
  GitHub web-flow address (4 distinct total). No private personal address
  category appears.
- **Secret/key scan (tree and history):** 0 files/0 matching lines for private
  keys, GitHub tokens, npm tokens, AWS keys and `sk-` keys in the tracked tree;
  0 changed lines/0 commits for the same patterns in full history; 0 tracked
  env/key paths (`.env*`, `.npmrc`, `.pem`, `.key`, `.p12`, `.pfx`, `.jks`,
  `.keystore`, `id_rsa`, `id_ed25519`) and 0 unique paths in full history.
  Scanning was value-free: only categories, file counts and commit counts were
  recorded; no matched value was printed.
- **Email-like strings:** 116 matches in 34 tracked files; 142 changed-line
  matches across 30 history commits. All classify to project-role alias,
  GitHub noreply/web-flow or SSH/URL forms, example/fixture domains, or Gherkin
  fixture false positives; no private personal email domain was found.
- **GitHub endpoints (read-only):** secret-scanning open alerts **0**;
  Dependabot open alerts **0**; `gh secret list` names **`NPM_TOKEN` only**
  (values never read). Open code-scanning alerts **11** = 10 expected Scorecard
  alerts (`PinnedDependenciesID` 6, `BranchProtectionID` 1, `MaintainedID` 1,
  `CodeReviewID` 1, `CIIBestPracticesID` 1) + 1 CodeQL warning #120
  (`js/useless-assignment-to-local`) reported on the static test golden fixture
  `test/fixtures/render-golden/attachments-presentation.html`. Its root cause is
  shipped client code: the legacy copy helper in `src/render/report-client.ts`
  initialized the result boolean and overwrote it in both `try` and `catch`.
  The follow-up fixes the source by removing the unused initializer
  (`let ok: boolean;`, behavior unchanged) rather than dismissing the alert;
  #120 remains open from the prior analysis until the next CodeQL analysis on
  push and is expected fixed. No other open production-code CodeQL alert is in
  the set. This is recorded in `SECURITY.md`.
- **npm metadata (read-only):** `npm view tolkira maintainers` reports one
  maintainer with the established project-role alias `tolkira-devs` (same
  project-role address used since prior releases, no private personal alias);
  `npm view tolkira version` is `0.9.2` with 17 published versions (0.10.0 not
  published). The npmjs.com package README tab (`?activeTab=readme`) rendered
  the current 0.9.2 README in full (new title and current-release line present,
  no missing-README or security-verification text observed; registry README
  19,694 characters). The 0.9.2 npm README outage did not reproduce in this
  check.

## CodeQL #120 follow-up fix (2026-12-31)

Open alert #120 (`js/useless-assignment-to-local`, warning, reported at
`test/fixtures/render-golden/attachments-presentation.html:41` col 19231)
flagged a real shipped-code issue: the legacy clipboard fallback in
`src/render/report-client.ts` had `let ok = false` followed by assignment in
both `try` and `catch`, so the initial value was always overwritten. The source
fix changes only that declaration to `let ok: boolean;`; behavior is identical
(`field.select(); ok = document.execCommand('copy');` with any throw returning
`false`, then `finally` removes the textarea and restores focus, and `return ok`
feeds the unchanged copy success/failure announcement). The alert was not
dismissed; it remains open from the prior analysis until the next CodeQL
analysis on push and is expected to close from this source fix.

Re-pin cascade from the follow-up:

- `npm run assets` regenerated `src/render/client-bundle.ts`: `CLIENT_SCRIPT`
  **17,487 B** (−3 B from 17,490 B), SHA-256
  `fb906f8018980d7b439f09f474db05369c6009f1bc810c506090817a75950ed0`
  (was `ce8f86cf…`). `REPORT_CSS` unchanged **46,394 B** /
  `6b31180c13d49a138044659802901b3346b8a5fc6db89e441c18873a50fcea35`,
  `BASELINE_SCRIPT` unchanged 3,353 B, `BASELINE_CSS` unchanged 1,350 B.
- Goldens updated with `npx vitest run -u test/render/render-golden.test.ts`:
  `minimal.html` **75,075 B** / SHA-256
  `56074ccff857d80aa5b1b0dd985cf6e2d987ec6752eaa8ec32b7deae81dc3d4a`
  (was 75,078 B), `attachments-presentation.html` **79,385 B** / SHA-256
  `2cf877074aeaf8a736bedc241a2144da37c38420ee3e5c70c8d32ce2ada0b7c7`
  (was 79,388 B). Verified diff: only the inline client script text, its CSP
  `sha256-` hash header and the report-size footer digits changed; no CSS or
  other markup changed.
- 17 characterization hash values changed while 3 static option hashes
  (static, static+locale, static+attachments) stayed intentionally unchanged
  because static reports embed no script; summary-minus-example stays 6,152 B /
  `88c7fb25…`. Report hash pins updated:
  `slowest-s14`/`slowest-cli-s14` plain report `fc3de17b…`; PDF S17
  `d34196f5…`; PDF S18 `52b49cbe…`; logo `2c89b26f…`; S28 CI full
  `e82aa4f9…`, url-only `04a101e5…`, unsafe `ba1e1c50…`; redaction report
  baseline **80,741 B** (−3 B) / `a020bf34eb679c1c93037ce99390f3fac09da7d97c111748b536ef7ece06a26c`;
  build-parity/characterization legacy happy report `eba3e404…`;
  `test/helpers/asset-pins.ts` client hash `fb906f80…`.
- Guarded `npm run parity:update -- "--baseline=0.10.0 release on
  report-filter-print-polish over incident density on 0.9.2 release on 0.9.1 on
  0.9.0 baseline 2b57000"` changed only `report.sha256` (`72ef10f5…` ->
  `eba3e404…`), `dist/cli.js` preChange/ceiling 511,681/521,914 ->
  511,678/521,911 B and `dist/index.js` 438,885/447,662 -> 438,882/447,659 B;
  baseline string, compat, counts 83/90/106, declaration hashes/manifest
  `b72678b5…` and public hashes unchanged.

## Gate results

- `npm run check`: **PASS** (exit 0) — `i18n:check` 29 passed; assets
  `catalogs.ts` 232 keys / 2 locales, `styles.ts` 46,394 + 1,350 B (53,300 +
  1,830 source), `client-bundle.ts` 17,487 B (budget 17,500; baseline 3,353 B);
  typecheck, oxlint (`--max-warnings=0`), knip (2 pre-existing configuration
  hints) and format:check (437 files) green; build green; coverage suite
  **228 test files passed, 4,650 passed, 64 skipped (4,714 total)**; coverage
  96.54 % statements / 92.67 % branches / 97.41 % functions / 97.56 % lines.
- Focused Playwright e2e (`clipboard.spec.ts`, `incident.spec.ts`,
  `incident-density.spec.ts`, `matrix-hint.spec.ts`; Chromium, Firefox,
  WebKit): **83 passed, 4 skipped (87 total)** in 36.0 s; includes failed
  clipboard copy, copy-failure, collapsed-log copy and matrix-hint checks.
- `npm run package:check`: **PASS** (exit 0) — `tolkira v0.10.0`, 106 tarball
  entries, 0 `.map`, publint `--strict` `All good!`, attw green (node10
  expected ignore).
- `npx vitest run test/docs`: **PASS** — 18 files passed, 121 tests passed.
- `openspec validate --specs`: **PASS** 10 passed, 0 failed. Strict validation
  exit 1 only on the 16 long-requirement warnings (same 4 specs, no errors; the
  warning-set swap is described above).
- `npx oxfmt --check` on changed files and `git diff --check`: **PASS**.
- `npm run hygiene` after staging: **PASS** — checked 1,357 tracked files and
  1,072 commits; ratchet ok (386 files checked, 14 allowlisted, 55 over soft);
  `hygiene: ok`.
- `npm run build` + `npm run release:housekeeping`: **PASS** — 106 entries,
  436,969 B, `release:housekeeping: ok` (re-measured after the docs-only review
  wording fixes).

## GitHub Release description draft (user-facing)

Tolkira 0.10.0 is a minor release focused on privacy controls, a calmer report
shell and stronger release verification. JSON summary `schemaVersion` stays 2;
existing CLI flags, APIs and exit codes are unchanged.

## Highlights

- **Opt-in path redaction:** `--redact-paths` (or `redactPaths`) replaces home
  and absolute path tokens in producer failure text, attachments, copied text,
  JSON step messages, CI output and opt-in email snippets with canonical display
  paths or `[redacted-path]`. It is off by default, path-only (no secrets or
  media scrubbing) and keeps default outputs unchanged.
- **Opt-in email metadata:** `--email-meta` (or `includeMetadata`/`metadata`)
  adds one escaped, capped plain-text metadata block from explicit `--meta`
  entries between the email metrics and failed-scenario list, with localized
  labels, no links and no ambient git or CI probing. Off by default; values stay
  unredacted, so opt in only for recipients who may see them.
- **Report shell polish:** the What happened panel is more compact with
  distinct incident, triage and row roles; non-screenshot incident text and log
  attachments start collapsed with log copy still reachable; slowest rows stay
  whole in print; long tag labels remain readable at narrow zoom; binary report
  sizes use MiB; and count/status pairs and English plural wording are cleaner.
- **Consistent sanitizing and gates:** carriage returns are now stripped
  consistently from message text (CRLF becomes LF), the CI browser gate runs in
  parallel per engine and skips browser jobs for docs-only changes while release
  gates stay full, and a new container install smoke checks the packed tarball
  in pinned Alpine and slim Node containers.

**Upgrade note:** default report HTML bytes change with the report shell and
CR-containing text now normalizes its line endings; review snapshots if you pin
them. Inputs without CR or terminal controls keep their bytes. No manual
migration is required.

Full changelog:
https://github.com/Silasoa/tolkira/blob/main/docs/CHANGELOG.md
