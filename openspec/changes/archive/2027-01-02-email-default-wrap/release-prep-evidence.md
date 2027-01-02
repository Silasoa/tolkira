# 0.11.0 release preparation evidence

Date: 2027-01-02. Branch `main`; base `HEAD` `74ab8f6` plus release
preparation commits. Release-doc follow-ups through `11dd87d` are pushed to
`origin/main` (including `b31d687` changelog rewrite, `0fc4d88`
technical-writer playbook/release-docs gate and `11dd87d` final host-matrix
record): CI run `53243803057` on `11dd87d` passed all 12 jobs (incl.
three-engine e2e and `e2e-macos`), with Container smoke `53243803078`, CodeQL
`53243803069` and Scorecard `53243803184` green. Earlier green runs:
`53233816660` on `e7a6552`, `53238310450` on `40fafd5`, docs-only
`53239010762` on `d89a661` and `53239426274` on `3aa0d8f`; the earlier
`d89a661` Container smoke/CodeQL/Scorecard runs `53239010562`/`53239010614`/
`53239010630` were also green. A final local release-doc fixer commit follows
`11dd87d` (local, unpushed at this snapshot) and changes only unpacked release
docs, playbook/governance docs, scripts/tooling tests and evidence; its pushed
final HEAD still needs the docs-only CI gate confirmed by the coordinator. No
tag, stage, publish, GitHub Release or issue closure was performed. The
maintainer has given explicit per-version approval for 0.11.0 (coordinator
handoff, 2027-01-02); tag, stage, publish, GitHub Release and issue closure
remain coordinator actions after the final CI gate and final independent
release-doc re-review.

## Version, changelog and build parity

- `package.json`, both root and `packages[""]` versions in `package-lock.json`,
  `src/version.ts`, and the `README.md` current release line are `0.11.0`
  (`v0.11.0`); `docs/AGENT-INTERFACE.md` capabilities and manifest examples
  show `0.11.0`. No dependency version changed.
- `docs/CHANGELOG.md`: empty `## [Unreleased]` kept on top; new
  `## [0.11.0] - 2027-01-02` section keeps the user-facing facts for all six
  changes (PDF paper size, footer text, size warning, OS sandbox, tagged PDF,
  shared email heading wrap), canonical PDF/EMAIL links and the condensed
  0.10.0 section; byte/fixture/host-percentage and CSS details are removed from
  the landing-level entry. The intro says "Pre-1.0 minor release" and notes
  the 0.11.0 version literal exception.
- Measured 0.11.0 output changes (build from the bumped version):
  - `--version`: 7 B, SHA-256
    `795d6bc79574d2aec03ad9cfec404bb95083c9dd210e6521e0d4199772d28d44`
    (`0.11.0\n`; was `0.10.0` 7 B `dc24feb5…`).
  - `--capabilities`: 1,464 B, SHA-256
    `6efc95e8791ac1ee0c0686a17f45cbd712d0fd6c886ea174dddba80a2eddb9a0`
    (schema 1 unchanged; replacing only `"version": "0.11.0"` with the 0.10.0
    literal reproduces the old 1,464 B `fa405b04…` bytes).
  - `--help` and bare usage unchanged: 4,168 B, SHA-256
    `8fb22b03970fdab8b2796c638005564668e42dc8e8e24fc82d1f3b5d037c968c`.
  - Default report unchanged: 96,749 B, SHA-256 `eba3e404…`.
  - Bundle sizes/ceilings unchanged: `dist/cli.js` 517,307 B / 527,653 B,
    `dist/index.js` 441,239 B / 450,063 B, compat 18,761/300 B under
    19,136/306 B; `dist` entries 90, tarball entries 106, declarations 83,
    public declaration hashes unchanged.
  - Guarded `npm run parity:update -- "--baseline=0.11.0 release on
    email-default-wrap over tagged-pdf over pdf-os-sandbox over pdf-size-warning
    over pdf-footer-text over pdf-paper custom paper on 0.10.0 release on 0.9.0
    baseline 2b57000"` changed only the baseline label, declaration manifest
    `0d536bd2…` (only `dist/version.d.ts` hash changed to `b6b88546…`) and the
    `dist/version.d.ts` declaration hash in `test/fixtures/build/parity.json`.
- Version-pin updates from measured output only, no assertion weakened:
  `test/tooling/build-parity.test.ts`, `test/render/smoke.test.ts`,
  `test/cli/cli-equivalence.test.ts`, capabilities SHA pins in
  `test/cli/{capabilities,cli-attachment-roots,email-metadata-cli,pdf-footer-cli,pdf-paper-cli,pdf-sandbox-cli,pdf-tagged-cli,redact-paths-cli}.test.ts`
  and
  `test/docs/{email-metadata-docs,pdf-footer-docs,pdf-format-docs-s17,pdf-header-docs-s18,pdf-paper-docs,pdf-sandbox-docs,pdf-tagged-docs}.test.ts`,
  declaration-manifest pins in `test/pdf/pdf-size-warning-api.test.ts` and
  `test/report/display-uri-hardening-s9.test.ts`, and tool-version manifest
  hashes in `test/render/render-incident-html.test.ts` and
  `test/summary/redact-paths-summary.test.ts`. `docs/ARCHITECTURE.md` and
  `DESIGN.md` record the 0.11.0 version-bump re-pin. Release-heading guards in
  the 0.11.0 doc tests now read `## [0.11.0]` instead of `## [Unreleased]`.

## OpenSpec archive and spec sync

- All six changes archived with the installed OpenSpec archive command to
  `openspec/changes/archive/2027-01-02-<change>`:
  `pdf-paper-size` (added 2, modified 6), `pdf-footer-text` (added 3,
  modified 6), `pdf-size-warning` (added 5, modified 0), `pdf-os-sandbox`
  (added 6, modified 4), `tagged-pdf` (added 4, modified 5) and
  `email-default-wrap` (added 1, modified 3): 21 requirements added and 24
  modified across `cli-api`, `pdf-export`, `test-infrastructure` and
  `email-summary`.
- `openspec list`: no active changes found. `openspec validate --specs`: 10
  passed, 0 failed. Strict validation has 6 passed and 4 failed solely on 16
  pre-existing long-requirement warnings (cli-api 4, compatibility 1,
  input-formats 3, report-rendering 8; no errors). No delta headers remain and
  no duplicate requirement titles exist in any main spec. Modified requirements
  preserve all landed sibling PDF options/statuses and the shared email wrap.
- Main-spec stale wording cleaned after the merge: `[Unreleased]` changelog
  references now say `[0.11.0]`, the tagged-PDF inventory says the landed
  `email-default-wrap` remains additive with no CLI flag/API option, and the
  sandbox evidence path points to the archived `pdf-os-sandbox` folder.
- B-098 cli-api CR spec-sync debt verified already resolved: the Azure
  requirement strips ANSI/C0/C1 controls including CR before escaping (the CR
  `%0D` branch is unreachable defence), GitHub mode intentionally still escapes
  CR, and `docs/CI.md` matches. The BACKLOG note records the 0.10.0 resolution;
  no further edit was needed.
- Current docs evidence links updated to archived paths: six resolved entries
  in `docs/BACKLOG.md`, eight host-evidence references in
  `docs/DROP-IN-VALIDATION.md`; the email-wrap archive-link guard updated.
  Change artifacts keep their historical internal paths.

## Writer gate compliance

- Full-changelog follow-up pass after `3aa0d8f`, refreshed in the final fixer
  round: `docs/CHANGELOG.md` is now **565 lines, 449 non-blank, 4,115 words,
  maximum line length 108 characters** (previous rewrite: 548 lines / 435
  non-blank / 4,110 words; original: 1,853 lines / 17,182 words). All 19
  headings/dates are preserved (`[Unreleased]` empty; 0.11.0 through 0.1.0
  unchanged dates/order). Per-release content lines (footer reference
  definitions excluded): 0.11.0 34, 0.10.0 32, 0.9.2 7, 0.9.1 15, 0.9.0 34,
  0.8.0 11, 0.7.1 8, 0.7.0 23, 0.6.1 21, 0.6.0 19, 0.5.1 5, 0.5.0 21, 0.4.0 35,
  0.3.0 36, 0.2.0 15, 0.1.2 4, 0.1.1 12, 0.1.0 28. 0.9.0 condensed from 589 raw
  lines to 34 content lines (370 words) while preserving the Breaking
  display-URI canonicalize-then-redact rule, baseline re-normalisation/migration
  note, examples and all other user-visible features/security facts with
  canonical/archive links. Fixer corrections: 0.4.0 no longer attributes the
  0.6.0 `--static` feature (states 0.4.0-era no-JavaScript print behaviour);
  0.3.0 schema v2 bullet moved to `### Breaking` first with an explicit
  migration note; 0.10.0 internal-only template bullet and CodeQL copy-helper
  bullet removed; 0.9.0 forward reference to 0.10 removed; 0.11.0 byte,
  fixture/host percentage and CSS details removed.
- Header keeps "All notable changes..." plus [Keep a Changelog](https://keepachangelog.com/en/1.1.0/)/semantic
  versioning and adds a "How to read" note for humans and agents (stable
  `## [version] - YYYY-MM-DD` headings, standard categories, canonical docs and
  archived OpenSpec evidence as detail sources; "canonical links where
  relevant"). All 50 relative inline links resolve from `docs/`; 1 external
  inline link (Keep a Changelog) plus 19 external version reference definitions
  at the bottom: `[Unreleased]` and compare/tag links for all 18 release
  headings (the 17 existing tags `v0.1.0`..`v0.10.0` verified with
  `git tag -l`, plus `[0.11.0]` whose tag is created on the final commit;
  `[0.1.0]` points to the release tag page).
- `README.md` is unchanged by this pass: **128 lines (108 non-blank), 1,005
  words, maximum line length 119 characters**; current release line
  `**v0.11.0**`. Earlier landing-level summaries/links and precise privacy
  wording from `e4e9ad5` remain in place.
- Agent discoverability: `llms.txt` Start here links the Changelog with a
  one-line note that canonical docs stay authoritative; `docs/README.md` notes
  released behaviour/migrations with the same authority note. Writer-gate
  guidance (`AGENTS.md`, `CONTRIBUTING.md`, `docs/agents/review.md`, playbook)
  records Keep a Changelog categories, stable headings/dates, ~10-40 content
  lines target with hard max 40 and non-empty (small genuine patches may be
  shorter, never padded), canonical/evidence links, no byte/hash/test-count
  clutter and changelog links for agents via `llms.txt`/`docs/README.md`.
  `docs/CHANGELOG.md` stays out of the npm `files` list.
- Test guards: `npx vitest run test/docs` passes 24 files / 162 tests; the
  0.11.0 email-wrap changelog guard now checks wrap/narrow/metadata/links and
  absence of byte or CSS detail at landing level while canonical
  `docs/EMAIL.md` guards keep the exact 27 B and rule facts; existing
  historical changelog guards (display-URI / baseline migration,
  featureless/PDF/email/redaction slices) remain intact against the rewritten
  sections.
- **Technical Writer playbook and release-docs gate (earlier follow-up plus
  final fixer alignment):** `docs/agents/technical-writer.md` (185 lines,
  linked from `AGENTS.md`, `CONTRIBUTING.md`, `docs/agents/review.md` and
  `docs/README.md`), `scripts/release-docs.mjs` + `scripts/release-docs.d.mts`
  (pure Node built-ins, wired into `scripts/release-housekeeping.mjs`) and
  `test/tooling/release-docs.test.ts`. The gate checks CHANGELOG
  structure/categories/Breaking-first order/latest version, README 90-160
  physical lines and canonical links, required files and playbook/agent
  discoverability references; it does not judge prose. Final alignment: the
  latest release must be non-empty (gate min 1) while the target stays ~10-40
  and hard max 40, matching `AGENTS.md`/`CONTRIBUTING.md`/`review.md`/playbook;
  footer reference definitions are excluded from content-line budgets and
  release parsing; ISO dates use explicit year/month/day validation (years
  0000-0099 such as `0099-01-01` are accepted, `2100-02-29` rejected);
  `**Breaking:**` markers outside `### Breaking` are rejected. `node
  scripts/release-docs.mjs` and `npm run release:housekeeping` pass:
  `release docs: ok (CHANGELOG: 18 releases, latest 0.11.0 (34 content lines); README: 128 lines)`.
  `npx vitest run test/tooling/release-docs.test.ts test/tooling/release-housekeeping.test.ts test/docs`
  passes 26 files / 207 tests (adds footer-reference and `**Breaking:**`
  regression coverage plus date/empty-latest boundaries); the email-wrap
  changelog guard now checks wrap/metadata/links/no byte or CSS detail at
  landing level while canonical `docs/EMAIL.md` guards keep exact 27 B and
  rule facts.
- **Tarball/host impact:** earlier README/evidence follow-ups reduced the packed
  tarball to 456,579 B, 106 entries, SHA-256
  `1618df4708941d2127309d1fff6517388f6c314b5a6e3789450db4354f8be319`, shasum
  `f65c575e4e746201ddd67862161af6ed58a71852`, and the final host matrix passed on
  that tarball at HEAD `2b97b9f`. The changelog pass (`b31d687`) edited two
  packed docs files (`llms.txt`, `docs/README.md`), yielding 456,683 B, 106
  entries, 0 `.map`, SHA-256
  `b3a8cd289df5eecfbc3473897215414b8c0a08d0b64bb93f2762c4bbdb2a6d81`, shasum
  `6f6a1ffda682680809c743cd16f9fa29a901566f`. This follow-up adds the
  writer-guide link to packed `docs/README.md` (all other new/changed files are
  unpacked); re-packed at this local tree: **456,730 B** (+151 B vs 456,579 B;
  +47 B vs 456,683 B), 106 entries, 0 `.map`, SHA-256
  `413a447c7a7b7ecfb8aae2f159bd81d606ba2c99c49b059f4a2ca267d49b66db`, shasum
  `e16bfeec134149192199b9fe646e79ab821f9639`. `npm run release:housekeeping`:
  **PASS** (`tarball: 106 entries, 456730 bytes; tracked files: 1461`; growth
  over the 436,975 B published-0.10.0 baseline is 4.5%, under 10%; also prints
  the release-docs ok line). Dist/runtime bytes are unchanged; only
  `docs/README.md` among packed entries differs from 456,683 B. The 456,579 B
  host-matrix PASS is historical for its tarball; the final host-matrix /
  provenance re-confirmation on the **456,730 B** tarball (SHA-256
  `413a447c7a7b7ecfb8aae2f159bd81d606ba2c99c49b059f4a2ca267d49b66db`, shasum
  `e16bfeec134149192199b9fe646e79ab821f9639`) at HEAD `0fc4d88` **PASSED**
  on 2027-01-02 (all rows/seven variants + compat shim; no exception; see
  "Host matrix on final-final tarball" below). The intermediate 456,683 B
  tarball was not host-matrixed and is superseded by 456,730 B; only
  `docs/README.md` and `llms.txt` content changed vs 456,579 B, runtime
  `dist/*` entries are byte-identical. The final release-doc fixer commit
  after `11dd87d` changes no packed file (CHANGELOG, playbook/governance docs,
  scripts/tooling tests and release evidence are all outside the package
  `files` set); re-packed to a temp directory after those edits: **456,730 B**,
  106 entries, 0 `.map`, same SHA-256
  `413a447c7a7b7ecfb8aae2f159bd81d606ba2c99c49b059f4a2ca267d49b66db`, shasum
  `e16bfeec134149192199b9fe646e79ab821f9639`; `npm run release:housekeeping`:
  **PASS** (`tarball: 106 entries, 456730 bytes; tracked files: 1461`,
  `release docs: ok (CHANGELOG: 18 releases, latest 0.11.0 (34 content lines); README: 128 lines)`).
  The host-matrix results on 456,730 B remain authoritative for the unchanged
  tarball bytes.

## Gate results

- Final release-doc fixer round (this local commit after `11dd87d`; docs,
  playbook, scripts/tooling tests and evidence only): `npx vitest run test/docs
  test/tooling/release-docs.test.ts test/tooling/release-housekeeping.test.ts`
  **PASS** (26 files / 207 tests); `npm run typecheck` **PASS**; `npm run lint`
  **PASS**; `npm run format:check` **PASS** (463 files); `npm run hygiene`
  **PASS** (`1461 tracked files`, ratchet ok); `npm run release:housekeeping`
  **PASS** (`tarball: 106 entries, 456730 bytes; tracked files: 1461`,
  `release docs: ok`); `git diff --check` clean. The broader results below are
  from the earlier release tree before the docs-only rewrites.
- `npm run check`: **PASS** (exit 0) - `i18n:check` 29 passed; assets
  `catalogs.ts` 232 keys / 2 locales, `styles.ts` 46,394 + 1,350 B,
  `client-bundle.ts` 17,487 B (budget 17,500); typecheck, oxlint
  (`--max-warnings=0`), knip (2 pre-existing configuration hints) and
  format:check (460 files) green; build green; coverage suite **246 test files
  passed, 4,810 passed, 64 skipped (4,874 total)**; coverage 96.59 % statements
  / 92.8 % branches / 97.42 % functions / 97.6 % lines.
  - Two earlier failures were real version pins (manifest hashes in
    `render-incident-html` and `redact-paths-summary`) and were re-pinned from
    measured output. A later rerun under CPU load hit known timing flakes
    (8 files with 5-20 s timeouts and `redact-text-idempotence` 4,121.8 ms vs
    4,000 ms); the clean rerun above passed all 246 files.
- `npm run test:e2e`: full run 1,005 tests: **935 passed, 65 skipped, 5 failed**
  in 9.0 min across Chromium/Firefox/WebKit. All 5 failures were 30 s timeouts
  under 6-worker load: Firefox
  `failed-only.spec.ts:451`, `featureless.spec.ts:145`,
  `incident-filters.spec.ts:651`, `incident-toggle.spec.ts:60`; WebKit
  `landmarks.spec.ts:84`. Limited-worker targeted reruns (`--workers=2` / 1)
  passed all 5 (4 passed in 8.1 s; 1 passed in 4.6 s); no product regression
  observed. CI run `53233816660` on `e7a6552` and CI run `53238310450` on
  `40fafd5` both passed all 13 jobs; `d89a661` passed its docs-only CI run
  `53239010762` (browser jobs skipped as expected).
- `npm run package:check`: **PASS** (exit 0) - `tolkira v0.11.0`, 106 tarball
  entries, 0 `.map`, publint `All good!`, attw green (node10 expected ignore).
- Initial local pack before the Writer README follow-up (`765abc2`; temp only,
  not committed): `tolkira-0.11.0.tgz`, **459,199 B**, 106 entries, 0 `.map`,
  SHA-256
  `7d5dbf6494c891ad61b4470e09092e3f8885e234b2115b7534aff4d67a0c7be6`.
- `npm run build` then `npm run release:housekeeping` on that initial tree:
  initially flagged 459,199 B vs the old default 416,596 B (0.9.0 baseline;
  +10.2 %). The default baseline was updated to the previous release tarball,
  the published 0.10.0 tarball 436,975 B (with AGENTS.md/CONTRIBUTING.md
  wording); final run **PASS** - `tarball: 106 entries, 459199 bytes; tracked
  files: 1456`, `release:housekeeping: ok`. Growth +5.1 % over published 0.10.0,
  under the 10 % limit (cumulative +10.2 % over the old 0.9.0 baseline noted).
  No tracked tool-cache folders, duplicate root `PRODUCT.md`, unexpected root
  directories, source maps or forbidden allowlist entries.
- **Final tarball re-measurement** (after the Writer README follow-up
  `e4e9ad5` and the final `SECURITY.md` audit update in this commit; temp-only
  pack, not committed): `npm run package:check` **PASS** (exit 0) - `tolkira
  v0.11.0`, 106 entries, 0 `.map`, publint `All good!`, attw green (node10
  expected ignore); packed `tolkira-0.11.0.tgz` **456,579 B**, 106 entries,
  0 `.map`, SHA-256
  `1618df4708941d2127309d1fff6517388f6c314b5a6e3789450db4354f8be319`, shasum
  `f65c575e4e746201ddd67862161af6ed58a71852` (two consecutive temp packs
  identical). `npm run release:housekeeping` **PASS** - `tarball: 106 entries,
  456579 bytes; tracked files: 1457`, `release:housekeeping: ok`; growth
  **+4.5 %** over the published 0.10.0 baseline 436,975 B, under the 10 %
  limit. Tracked files at this snapshot: 1,457 (1,456 at `765abc2` plus
  `release-host-matrix.md` added in `e7a6552`). No tracked tool-cache folders,
  duplicate root `PRODUCT.md`, unexpected root directories, source maps or
  forbidden allowlist entries.

## Pre-release audit

- **Commit identities:** 4 distinct author identities -
  `Silas Meilbeck`, `Silasoa`, `Tolkira`, `dependabot[bot]`; emails classify as
  3 GitHub noreply/web-flow addresses and 1 project-local alias; committers add
  one GitHub web-flow address. No private personal address category appears.
- **Secret/key scan (value-free):** current tracked tree 0 files/0 lines for
  private keys, GitHub tokens, npm tokens, AWS keys, `sk-` keys, Google API keys
  and Slack tokens; 0 tracked env/key paths. Full history (`git log --all -p
  -U0`) 0 changed lines/0 commits for the same categories and 0 unique key
  paths. Only categories and counts were recorded.
- **Email-like strings (value-free):** 116 matches in 34 tracked files
  (GitHub noreply/web 16, project alias 1, example/fixture 33, Gherkin/URI
  `.feature` false positives 66); 141 changed-line matches across 28 history
  commits (GitHub 18, project alias 2, example/fixture 34, `.feature` false
  positives 87). No private personal email domain found.
- **Images/notes:** 27 tracked PNGs (including the 26 `docs/comparison`/hero
  rasters), 0 PNG text metadata chunks (tEXt/zTXt/iTXt/eXIf); comparison images
  unchanged since the 0.10.0 release prep (last touched `66577ca`), no browser
  chrome, local path, personal name or email added. 0.11.0 CHANGELOG text has
  no local paths or emails.
- **GitHub/npm read-only endpoints:** secret-scanning open **0**; Dependabot
  open **0**; `gh secret list` names **`NPM_TOKEN` only** (values never read);
  `npm view tolkira maintainers` reports the established project-role alias
  `tolkira-devs` only; `npm view tolkira version` is `0.10.0` (0.11.0 not
  published).
- **Open code-scanning finding (read-only API check, 2027-01-02):** 10 open =
  10 expected Scorecard alerts (unchanged set: #37-#43, #45-#47), 0 open
  CodeQL, 0 open secret-scanning, 0 open Dependabot. The 11 CodeQL alerts from
  the 0.11.0 PDF tests (#121-#131: `js/incomplete-sanitization` in
  `test/pdf/pdf-sandbox.test.ts` and `test/pdf/pdf-tagged.test.ts`,
  `js/incomplete-multi-character-sanitization` in
  `test/pdf/pdf-paper.test.ts`, and `js/file-system-race` in
  `test/cli/pdf-paper-cli.test.ts`) were fixed at source in `02f3662`
  (test-only, not dismissed); CodeQL run 53233816482 on `e7a6552` succeeded and
  all #121-#131 are `state: fixed` (`fixed_at` `2027-01-02T02:11:00Z`). The set
  and fix are recorded in `SECURITY.md`; no open production-code CodeQL alert
  remains.

## Host matrix prerequisite (completed on final-final tarball 2027-01-02)

- Environment: Windows 11, Node `v26.15.1`, npm `12.2.3`. The five pinned host
  input roots `%TEMP%\tolkira-0.8.0-host-row1` through `row5` exist on this host.
- Final required matrix rows 1-5 on the final-final packed `tolkira-0.11.0.tgz`
  were completed by the host worker at HEAD `0fc4d88` (**456,730 B**, 106
  entries, 0 `.map`, SHA-256
  `413a447c7a7b7ecfb8aae2f159bd81d606ba2c99c49b059f4a2ca267d49b66db`, shasum
  `e16bfeec134149192199b9fe646e79ab821f9639`): clean-installed offline in an
  isolated sandbox (`npm install <tarball> --ignore-scripts --no-audit
  --no-fund --offline`, 17 packages; optional `playwright-core@1.66.1` added
  only for PDF rows), `--version` `0.11.0`, `--help` starts `Usage: tolkira`,
  all seven variants (row 1 Seed-Test story + group + CJS/ESM compat shim, row
  2 `out.json` + `out.ndjson`, row 3 Playwright JSON, row 4 Surefire
  directory, row 5 Cucumber-JVM JSON) compared against the recorded 0.10.0
  host baselines in `docs/DROP-IN-VALIDATION.md` — **PASS**, no exception;
  evidence recorded in `docs/DROP-IN-VALIDATION.md` and
  [`release-host-matrix.md`](release-host-matrix.md). No tarball, output or
  screenshot was committed.
- Earlier 456,579 B tarball at HEAD `2b97b9f` (SHA-256
  `1618df4708941d2127309d1fff6517388f6c314b5a6e3789450db4354f8be319`, shasum
  `f65c575e4e746201ddd67862161af6ed58a71852`) was also clean-installed offline
  (17 packages; optional `playwright-core@1.66.1` for PDF rows) and passed the
  same seven-variant matrix + compat shim — **PASS**, no exception; kept as
  historical candidate evidence.

## Remaining before tag

- Completed: final full required host matrix (rows 1-5) on the final-final
  packed 0.11.0 tarball (456,730 B, 106 entries, 0 `.map`, SHA-256
  `413a447c7a7b7ecfb8aae2f159bd81d606ba2c99c49b059f4a2ca267d49b66db`, shasum
  `e16bfeec134149192199b9fe646e79ab821f9639`): **PASS** on 2027-01-02 at HEAD
  `0fc4d88` (all rows/seven variants + compat shim; report/JSON/CI/email +27 B
  rule-removed-equal, 70 metadata checks 0 B, PDF options/API/browser parity;
  see "Host matrix on final-final tarball" below). The 456,579 B PASS remains
  historical.
- Completed (earlier rounds): CI run `53233816660` on `e7a6552` passed all 13
  jobs; `53238310450` on `40fafd5` passed all 13 jobs; `d89a661` docs-only CI
  run `53239010762`, Container smoke, CodeQL and Scorecard green; `3aa0d8f`
  CI run `53239426274` green; pushed to `origin/main` through `11dd87d` with
  CI run `53243803057` green (all 12 jobs incl. three-engine e2e and
  `e2e-macos`), Container smoke `53243803078`, CodeQL `53243803069` and
  Scorecard `53243803184` green.
- Completed (earlier round at `3aa0d8f`): final release reviews SCR, CR,
  DAR/Writer-Gate and SEC PASS after fixer rounds `e4e9ad5`, `2b97b9f`,
  `40fafd5`, `d89a661` and final evidence refresh. These verdicts predate the
  CHANGELOG rewrite/playbook/gate commits and are not current for the rewritten
  release docs.
- Post-rewrite release-doc review round on `11dd87d` (current docs before this
  commit): SEC PASS with notes; SCR FAIL (3 changelog blockers: 0.4.0
  attributed the later `--static` feature, 0.3.0 breaking JSON schema bullet
  lived inside `### Changed`, 0.10.0 carried CodeQL/internal-only bullets; plus
  0.11.0 byte/measurement/CSS detail, missing version links and budget/gate
  gaps) fixed in this commit; DAR FAIL (stale evidence status,
  changelog/playbook conflicts, budget contradiction) fixed in this commit;
  CR PASS with non-blocking technical notes (footer reference definitions
  counted as content lines; `Date.UTC` year 0000-0099 mapping) folded in this
  commit. SCR/DAR re-review is still pending; do not record SCR/DAR PASS for
  the rewritten release docs before that re-review.
- Approval recorded: maintainer explicit per-version approval for 0.11.0 has
  been given (coordinator handoff, 2027-01-02); tag, stage, publish, GitHub
  Release and issue #49/#50/#51/#52 closeout remain coordinator actions after
  the final gate.
- Remaining before tag: push this local fixer commit (docs/playbook/scripts/
  tests/evidence-only), confirm final CI on the pushed final HEAD, run the
  final independent release-doc re-review (SCR/DAR blockers plus SEC/CR
  confirmation) on the rewritten `docs/CHANGELOG.md`, playbook, gate and
  evidence, then coordinator tag/stage/publish after the final gate.
- No CodeQL disposition remains: #121-#131 are fixed and no CodeQL alert is
  open; the 10 expected Scorecard alerts remain documented.

## Host matrix on the pre-Writer tarball (2027-01-02, HEAD `765abc2`)

- **PASS, no exception.** All five required rows (seven variants: row 1
  Seed-Test story + group-mode, row 2 Cucumber legacy JSON + Messages, row 3
  Playwright JSON, row 4 Surefire directory, row 5 Cucumber-JVM JSON) plus the
  Seed-Test CJS/ESM compat shim passed on the offline clean-installed packed
  `tolkira-0.11.0.tgz` (459,199 B, 106 entries, 0 `.map`, SHA-256
  `7d5dbf6494c891ad61b4470e09092e3f8885e234b2115b7534aff4d67a0c7be6`, shasum
  `6e7319153e0f63defa34c25fcdc6ab7e225ea0b4`; Windows 11 Pro 10.0.26300 x64,
  Node v26.15.1, npm 12.2.3, Playwright/playwright-core 1.66.1, Chromium
  161.0.8219.4; 17 packages, optional playwright-core added only for PDF rows).
- Reports/static/German/baseline/email-report HTML, summaries, CI, index and
  compat outputs are byte-identical to the stored 0.10.0 host matrix baselines
  (105 stored reference files hash-verified; inputs read-only and hash/byte-
  verified). Intentional deltas only: metadata-free default email +27 B
  (`h2{overflow-wrap:anywhere}\n`, rule-removed equals 0.10.0 byte-for-byte),
  metadata-block emails 0 B byte-identical, manifests normalized-equal with the
  required `tool.version` 0.11.0 literal, history reports/sidecars differ only
  by run ids/timestamps (normalized-equal). PDF default/Letter/100x150/narrow/
  tag/sandbox/footer/max-size rows and installed API PDF/email/summary parity
  passed on all seven variants. 35 HTML files validated, 42 Chromium browser
  checks with 16 temp-only screenshots, 0 forbidden path leaks, 0 `.tmp`
  leftovers; host suites/Maven/Docker not re-invoked (pinned captures reused).
- Evidence root `%TEMP%\tolkira-0110-host-matrix-20270102` removed; no tarball,
  output or local path was committed. Full pins, commands, per-row results,
  hashes, markers and limitations: [`release-host-matrix.md`](release-host-matrix.md);
  summary in `docs/DROP-IN-VALIDATION.md` "0.11.0 release host matrix".
- **Candidate note:** this initial matrix ran on the pre-Writer packed tarball
  at HEAD `765abc2` (459,199 B, SHA-256 `7d5dbf64…`). The README Writer
  follow-up (`e4e9ad5`) and final `SECURITY.md` audit update changed the packed
  tarball to 456,579 B (SHA-256 `1618df47…`); the final host-matrix re-run on
  HEAD `2b97b9f` passed and is recorded below; this pre-Writer record remains
  historical.

## Earlier Writer-pass candidate host matrix on 456,579 B tarball (2027-01-02, HEAD `2b97b9f`; superseded for final tarball)

- **PASS, no exception.** All five required rows (seven variants) plus the
  Seed-Test CJS/ESM compat shim passed on the offline clean-installed final
  packed `tolkira-0.11.0.tgz` (456,579 B, 106 entries, 0 `.map`, SHA-256
  `1618df4708941d2127309d1fff6517388f6c314b5a6e3789450db4354f8be319`, shasum
  `f65c575e4e746201ddd67862161af6ed58a71852`; Windows 11 Pro 10.0.26300 x64,
  Node v26.15.1, npm 12.2.3, Playwright/playwright-core 1.66.1, Chromium
  161.0.8219.4; 17 packages, optional playwright-core added only for PDF rows).
  Evidence root `%TEMP%\tolkira-0110-host-matrix-final-20270102` removed; no
  tarball/output/local path committed.
- Packed delta vs pre-Writer candidate: only `README.md` (16,980→8,207 B,
  `3b7c55be…`→`c12f7d48…`) and `SECURITY.md` (29,738→30,197 B,
  `b44266ec…`→`0fe53dc4…`) among packed entries changed (tarball -2,620 B;
  runtime `dist/` entries byte-identical to working tree/candidate). Reports/
  static/German/baseline/email-report HTML, summaries, CI, index and compat
  outputs are byte-identical to stored 0.10.0 baselines (105 stored files
  hash-verified; inputs read-only hash/byte-verified before/after). Intentional
  deltas only: metadata-free default email +27 B with rule-removed bytes equal
  to 0.10.0 (German/`--email-errors` likewise), 70 metadata composition checks
  0 B byte-identical to installed 0.10.0, manifests normalized-equal with
  required `tool.version` 0.11.0 literal, history normalized-equal (run
  ids/timestamps only, same sizes). PDF default/Letter/100x150/fractional/
  narrow/tagged/sandbox/footer/max-size rows and installed API PDF/email/
  summary parity passed on all seven variants with the same sizes/markers/
  hashes as the candidate run; 35 HTML files validated; 42 Chromium browser
  checks with 16 temp-only screenshots; output counts 860 files = 158 PDFs + 700
  scanned product text files + 2 compat harness `result.json` files (702
  non-PDF; 530 HTML, 102 JSON, 35 MD, 35 TXT, 158 PDF); 0 forbidden path leaks,
  0 `.tmp` leftovers; all result JSONs 0 failures; host suites/Maven/Docker not
  re-invoked (pinned captures reused).
- Detailed final-tarball pins, per-row values, delta evidence and limitations:
  [`release-host-matrix.md`](release-host-matrix.md) "Final tarball host-matrix
  validation (HEAD `2b97b9f`)"; summary in `docs/DROP-IN-VALIDATION.md`.
- **Provenance:** `40fafd5` (and this evidence-status follow-up) changed only
  docs/evidence/CHANGELOG paths outside the package `files` set; the final
  packed tarball stays 456,579 B, 106 entries, 0 `.map`, SHA-256
  `1618df47…` (shasum `f65c575e…`), identical to the HEAD `2b97b9f`
  final-tarball hash validated here.
- **Later follow-ups:** `b31d687` (changelog/agent links) and `0fc4d88`
  (technical-writer playbook/release-docs gate) changed the packed tarball to
  456,683 B (intermediate, not host-matrixed) and then **456,730 B** (SHA-256
  `413a447c…`); the final-final host-matrix/provenance re-confirmation on
  456,730 B at HEAD `0fc4d88` **passed** and is recorded below; this 456,579 B
  PASS remains historical.

## Host matrix on final-final tarball (2027-01-02, HEAD `0fc4d88`; authoritative for 0.11.0)

- **PASS, no exception.** All five required rows (seven variants: row 1
  Seed-Test story + group-mode, row 2 Cucumber legacy JSON + Messages, row 3
  Playwright JSON, row 4 Surefire directory, row 5 Cucumber-JVM JSON) plus the
  Seed-Test CJS/ESM compat shim passed on the offline clean-installed final
  packed `tolkira-0.11.0.tgz` (456,730 B, 106 entries, 0 `.map`, SHA-256
  `413a447c7a7b7ecfb8aae2f159bd81d606ba2c99c49b059f4a2ca267d49b66db`, shasum
  `e16bfeec134149192199b9fe646e79ab821f9639`; Windows 11 Pro 10.0.26300 x64,
  Node v26.15.1, npm 12.2.3, Playwright/playwright-core 1.66.1, Chromium
  161.0.8219.4; 17 packages, optional playwright-core added only for PDF rows).
  Evidence root `%TEMP%\tolkira-0110-host-matrix-final3-20270102` removed; no
  tarball/output/local path committed; no source/tests/pins/package/README/
  SECURITY/llms/docs README/scripts/specs edited.
- Packed delta vs 456,579 B (`2b97b9f`): only `llms.txt` (10,627→10,832 B,
  `a90f9c78…`→`8d83fb1f…`) and `docs/README.md` (2,822→3,058 B,
  `2bebdcb4…`→`968c6989…`) changed among packed entries (compressed tarball
  456,579→456,730 B, +151 B); `README.md` (8,207 B `c12f7d48…`), `SECURITY.md`
  (30,197 B `0fe53dc4…`) and all runtime `dist/*` entries are byte-identical.
  The intermediate 456,683 B tarball after `b31d687` (SHA-256 `b3a8cd28…`,
  shasum `6f6a1ffd…`) was docs-only and is superseded by 456,730 B. All
  measured runtime outputs equal the earlier host-matrix values and stored
  0.10.0 baselines: reports/static/German/baseline/email-report HTML, summaries,
  CI, index and compat outputs byte-identical (105 stored files hash-verified;
  inputs read-only hash/byte-verified before/after); metadata-free default
  email +27 B rule-removed-equal (German/`--email-errors` likewise); 70
  metadata compositions 0 B byte-identical; manifests normalized-equal with
  required `tool.version` 0.11.0; history normalized-equal (same lengths);
  PDF default/Letter/100x150/fractional/narrow/tagged/sandbox/footer/max-size
  rows and installed API PDF/email/summary parity pass on all seven variants
  with the same sizes/markers/byte lengths; 35 HTML files validated; 42
  Chromium browser checks with 16 temp-only screenshots; output counts 860
  files = 158 PDFs + 702 non-PDF (700 scanned product text files + 2 compat
  harness `result.json`; 530 HTML, 102 JSON, 35 MD, 35 TXT, 158 PDF); 0
  forbidden path leaks, 0 `.tmp` leftovers; all result JSONs 0 failures; host
  suites/Maven/Docker not re-invoked (pinned captures reused).
- Detailed final-final pins, per-row values, delta evidence and limitations:
  [`release-host-matrix.md`](release-host-matrix.md) "Final-final tarball
  host-matrix validation (HEAD `0fc4d88`)"; summary in
  `docs/DROP-IN-VALIDATION.md`.
