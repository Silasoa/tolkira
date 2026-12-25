# 0.9.1 full local gate evidence (task 8.4)

Date: 2026-12-24
Candidate commit: `1491282649a75422b46f81328ca11f9aef6c8b0d` (clean working tree,
no `v0.9.1` tag created, no push of release commit before 8.5 review).

## Local gate runs (foreground, coordinator)

- `npm run hygiene`: **PASS** (checked 1,201 tracked files and 986 commits, 0 findings).
- `npm run check` (verified on `1491282` by Slice D implementer and re-verified in
  slice B/C runs on identical source bytes): **PASS** (exit 0) —
  `i18n:check` 24/24, typecheck, oxlint (`--max-warnings=0`), knip (only the 2
  pre-existing config hints), `format:check` (365 files), `build` and Vitest
  coverage: **197 test files passed, 4,201 passed / 64 skipped / 0 failed
  (4,265 total)**; coverage statements 96.5 %, branches 92 %, functions 97.34 %,
  lines 97.54 %.
- `npm run test:e2e` on `1491282` (coordinator run, Playwright 1.66.1 browsers,
  Chromium, Firefox and WebKit across viewports 320 / 390 / 768 / 1024 / 1440 px
  plus 320 px at 200 % text zoom): **PASS** (exit 0) — **850 passed, 20 skipped,
  0 failed (870 total)**, wall time **3.5 min** (comparable to the 0.9.0 baseline
  of ~3.2–3.5 min on the same machine; no >20 % regression). WebKit
  `falls back above the ANSI byte boundary` completed in 58.5 s under its
  WebKit-only 120 s timeout with all assertions unchanged.
- `npm run package:check`: **PASS** (exit 0) — `tolkira v0.9.1`, **97 tarball
  entries**, **0 `.map` files**, publint `All good!`, `@arethetypeswrong/cli`
  green on node16 CJS/ESM and bundler resolutions.
- `npm run build` + `npm run release:housekeeping`: **PASS** (exit 0) —
  `release:housekeeping: tarball: 97 entries, 417961 bytes; tracked files: 1201`,
  `release:housekeeping: ok`. Tarball growth vs published 0.9.0 baseline
  (416,596 B) is **+0.33 %** (+1,365 B), far below the 10 % limit.
- OpenSpec strict validation: `npx openspec validate report-ux-091-patch
  --strict` **PASS** (`Change 'report-ux-091-patch' is valid`, 0 warnings).
- `git tag -l v0.9.1`: empty (no tag exists).
- `git status --short` after gate runs: clean (no untracked scratch files).

## Scope audit (`git diff 33e5bb2..HEAD` — 62 files)

- `AGENTS.md` has **0 changes** (no file-size ratchet, no folder restructure
  rules mixed in). No files moved in `src/` or `test/` (all changes are in-place
  edits to existing files; no new source folders).
- Production `src/` / `scripts/` changes are strictly confined to:
  - `src/render/report-client.ts` (client-only D1/D3/D4/D5 UX fixes;
    `CLIENT_SCRIPT` 17,492 B, SHA-256 `68d10a207e1b519218acc68fcdc3234e4049cabaa4ae333872d3982451c45604`),
  - `scripts/baseline-client.ts` (D2 `?change=` awareness; `BASELINE_SCRIPT`
    3,353 B),
  - generated `src/render/client-bundle.ts` (regenerated via `npm run assets`),
  - `src/i18n/locales/de.json`, `src/i18n/locales/en.json` and generated
    `src/i18n/catalogs.ts` (German `report.slowestNote` ICU plural only),
  - `src/pdf.ts` (`playwright-core@^1.65.0` -> `playwright-core@^1.66.0` guidance,
    byte-length neutral),
  - `src/version.ts` (`'0.9.1'`).
- **No server markup, CSS or HTML renderer source changed**:
  `src/render/report.ts`, `scenarios.ts`, `incident.ts`, `details.ts`,
  `triage.ts`, `steps.ts`, `chunks.ts` and `styles.ts` are all unchanged.
- Byte-identity proofs:
  - `--static` render of `test/fixtures/legacy/minimal.json` is byte-identical to
    the pre-change baseline captured before Slice A: 52,738 B, SHA-256
    `e789a6a1fb0f6e74e49b0d363c2a6a689d993819a63c2dba5352f44e0c549361`
    (contains no `<script>` and no version literal).
  - Public entry/compat declarations (`dist/index.d.ts` and compat `.d.ts`/`.d.cts`)
    unchanged (`publicDeclarationHashes` identical to 0.9.0); in
    `declarationHashes` only `dist/version.d.ts` changed (`"0.9.0"` -> `"0.9.1"`
    literal type), reflected in `declarationManifest.sha256`
    (`d94aa702b79ef2dcaad0f8537bf5a31099d3af58d50543b7631f2509cf330192`).
  - Summary JSON, CI text, email and history byte pins unchanged; only manifest
    `tool.version` pin updated to `0.9.1`.
- Packaging:
  - 97 tarball entries (unchanged set of paths), 81 `dist/` files (local `.map`
    files emitted locally as usual, 0 `.map` in tarball), 74 declarations.
  - Bundled runtime dependencies (`@cucumber/tag-expressions`) unchanged;
    `THIRD-PARTY-NOTICES.md` byte-identical. `fast-xml-parser` (`5.12.2` via
    `^5.12.2`) and optional peer `playwright-core` (`1.66.1`) stay external.

## Pre-tag release-candidate matrix and pre-release audit (2026-12-24)

Candidate commit: `b769e71bfc78caf545b725d0d60d1f8ba455c57a` (`main`, clean
working tree; no `v0.9.1` tag, GitHub Release, push or npm change was made by
this run). Environment: Windows 11 Pro 10.0.26300, Node v26.15.1, npm 12.2.3,
Playwright 1.66.1 / Chromium 161.0.8219.4. Temp evidence root (not committed):
`%TEMP%\tolkira-091-matrix-20261224`.

### Packed candidate and published control (Part A1)

- `npm run package:check`: **PASS** (exit 0) - `tolkira v0.9.1`, **97
  entries**, **0 `.map`**, publint `All good!`, attw green on node16 CJS/ESM and
  bundler resolutions.
- Candidate pack (`npm pack --json --ignore-scripts --pack-destination`
  outside the repo, no lifecycle scripts run): `tolkira-0.9.1.tgz`,
  **418,338 B**, SHA-256
  `be9a59086f65ffe079c8ec6f87294019fd043fea0f8d57e125ecd9e7077a987d`,
  **97 entries**, **0 `.map`**, unpacked 1,477,850 B.
- Published control pack (`npm pack tolkira@0.9.0 --ignore-scripts
  --pack-destination` outside the repo): `tolkira-0.9.0.tgz`, **416,596 B**,
  SHA-256
  `3272bd096d9971e7f05a62847aa24ed3e2b68b5dbe17dc6d079b695e2f39fa72`
  (matches the expected published hash), 97 entries, 0 `.map`.
- `npm run release:housekeeping`: **PASS** (`release:housekeeping: tarball: 97
  entries, 418338 bytes; tracked files: 1202`, `release:housekeeping: ok`).
- `npm run hygiene`: **PASS** (`hygiene: checked 1202 tracked files and 989
  commits`, `hygiene: ok`).
- No `.tgz` was written into the repo; `git status --short` stayed clean.

### Sandbox installs and runtime versions (Part A2)

Two isolated sandboxes under `%TEMP%\tolkira-091-matrix-20261224\{ctrl,cand}`
with `package.json` (`{"name":"tolkira-ctrl-host"|"tolkira-cand-host",
"private":true,"type":"module"}`) installed only the respective tarball with
`npm install <tgz> --ignore-scripts --no-audit --no-fund` (17 packages each).

| Item | ctrl (published 0.9.0) | cand (candidate 0.9.1) |
| --- | --- | --- |
| `--version` | `0.9.0` | `0.9.1` |
| `tolkira` | 0.9.0 | 0.9.1 |
| `fast-xml-parser` | **5.12.2** (range `^5.12.1` resolved to 5.12.2) | **5.12.2** (range `^5.12.2`) |
| `@cucumber/messages` | 35.0.0 | 35.0.0 |
| `markdown-it` | 15.2.1 | 15.2.1 |
| transitive (both) | `@nodable/entities` 3.1.0, `anynum` 1.0.1, `argparse` 0.3.5, `entities` 8.1.0, `fast-xml-builder` 1.3.4, `is-unsafe` 2.0.4, `linkify-it` 6.1.2, `mdurl` 2.1.0, `path-expression-matcher` 1.6.2, `punycode.js` 2.3.1, `strnum` 2.5.1, `uc.micro` 3.0.0, `xml-naming` 0.3.1 | same |
| `playwright-core` | absent for matrix; 1.66.1 added after matrix for PDF | absent for matrix; 1.66.1 added after matrix for PDF |

The optional peer `playwright-core@1.66.1` was installed into both sandboxes
only after the non-PDF matrix outputs and browser smoke were captured; it did
not change tolkira runtime deps (fast-xml-parser stayed 5.12.2).

### Pinned host inputs (Part A3, reused native corpora)

| Row / case | Host and verified pin | Exact input used on disk (copied identically into both sandboxes under `inputs/`) | Input bytes / SHA-256 | Counts |
| --- | --- | --- | --- | --- |
| 1 story | `adessoSE/Seed-Test`, `ce2cad890bfda23f49cb9b2c47182f49df846f20` (both local clones verified) | `inputs/row1/seed-test/reporting_507f1f77bcf86cd799439011_1795375101243.json` (from `%TEMP%\opencode\host061\seed-test\artifacts`; identical copy in `host-java-0.5.1`) | 9,782 B / `6bf468020d7d59af5de1889ecb4a2f2149841b18c575c08592cbc59d8e11584c` | 1 feature / 3 scenarios (2 passed, 1 failed) / 12 steps / 1 attachment (5,234 B) |
| 1 group | same pin | `inputs/row1/seed-test/group-mode/` (2 JSONs, 17,989 B, aggregate `ffc9453bd0a484e2e896c303c217e4ee8846527965d6cea30f6944d00c101d8b`; `assets/fail-5234.png` 5,234 B copied too) | 2 files / 17,989 B | 2 features / 4 scenarios (3 passed, 1 failed) / 16 steps / 2 attachments (10,468 B) |
| 2 legacy | official `@cucumber/cucumber@13.3.0` (host `node_modules/@cucumber/cucumber/package.json` = 13.3.0; package dependency `13.3.0`) | `inputs/row2/cucumber-js-json-out.json` (from `host061/node/cucumber/host/out.json`) | 3,156 B / `bb5d3bd6a0d7f3fac3d72dbab820f7e2724a6cf0725acdc3789dba52fd5bc799` | 1 feature / 2 scenarios (1 passed, 1 failed) / 5 steps / 2 inline PNGs (140 B) |
| 2 Messages | same pin | `inputs/row2/cucumber-js-ndjson-out.ndjson` (from `host061/node/cucumber/host/out.ndjson`) | 9,742 B / `f15f3acd9ba7834e51eb0a436b0840486be749fd8fb4bf70cccd4291ba08d46b` | same counts; no-details summary byte-identical to legacy (`2,091 B`, SHA-256 `c10cfe87ecb5f4e2d744e86623ced5527c54c64b42a00e9f31291ca13a2ae650`) |
| 2-alt legacy | official `@cucumber/cucumber@13.3.0` (`cucumber-host-13.3.0` host, node_modules version 13.3.0) | `inputs/row2-alt/out.json` | 2,053 B / `1eeb1b7124ed1b5677d4be51ac6c45a57b4900494def1c91ce882a66021470b8` | 1 feature / 2 scenarios (1 passed, 1 failed) / 2 steps / 2 inline PNGs (136 B) |
| 2-alt Messages | same pin | `inputs/row2-alt/out.ndjson` | 6,174 B / `5413c80bf5fe53e4c7cc9910dd8f0c3f9a3b804869c1748ca788b30092b0ad38` | same counts |
| 3 Playwright | `debs-obrien/playwright-movies-app`, `5d2cdf08e12a454132b6c86b3f72718d257ca460` (clone HEAD and JSON metadata `gitCommit.hash` verified; host Playwright 1.62.1) | `inputs/row3/playwright.json` (from `host061/node/playwright/playwright.json`; the only 123-test JSON on disk; `pw-movies-host/playwright.json` is an earlier 8-test capture) | 192,551 B / `c706c186c6a162d40c733c4d70acdfbd2f9c1d3a3da57263c8c1865be7a92225` | 3 features / 123 scenarios (121 passed, 2 skipped) / 236 step rows / 4 attachments (161 B; 5 raw including one empty body) |
| 4 JUnit XML | `spring-projects/spring-petclinic`, `500158f732419217507c7656904b8e6aa1bcc0d6` (clone HEAD verified) | `inputs/row4/surefire-reports/` exact 36-file Surefire dir (18 `TEST-*.xml` 940,097 B + 18 `.txt`; total 946,919 B, aggregate `222a60853592f08b8ad378ea3a15791b8f1dfd7d0d4dd8f83c4f94394968115a`) | 36 files / 946,919 B | 20 features / 79 scenarios (77 passed, 2 skipped) / 79 steps / 28 attachments (67,797 B); zero-test `PostgresIntegrationTests.xml` renders no feature |
| 5 Cucumber-JVM | `cucumber/cucumber-jvm-examples`, `f71480fba12239cc10c8d1a87fab69cfcf31686c` (clone HEADs verified for `host-java-0.5.1/cucumber-jvm/host` and `jvm-host`), module `calculator-java-junit-jupiter` | `inputs/row5/cucumber.json` (from `host-java-0.5.1/cucumber-jvm/host/calculator-java-junit-jupiter/target/cucumber.json`) | 14,686 B / `7056b39df94c38a7fc75897a03eb75840bb2a47a449ce1e2e39f9c4dc02bc064` | 3 features / 8 scenarios (8 passed) / 54 results (36 steps excl. hooks + 18 hooks) / 18 attachments (498 B) |

Input copies are byte-identical between sandboxes (46 files / 1,208,286 B,
aggregate `640a64e939f4a2d89e7015da2130d8d24ff57fce0f4d81c7ce26f1fd456dd664`).
The S4-era `out.json` 3,302 B / `out.ndjson` 9,974 B corpus is no longer on
disk; the newer official 13.3.0 capture `host061/node/cucumber/host` (3,156 B /
9,742 B) matches the documented host counts (5 steps / 140 B) and was used for
Row 2, with the older `cucumber-host-13.3.0` capture (2,053 B / 6,174 B) run as
a supplementary variant. Seed-Test supplies legacy JSON with inline base64
PNGs (no Seed-Test NDJSON exists on disk); Cucumber Messages attachments are
covered by Row 2 `out.ndjson`.

### Matrix results (Part A4, packed installed CLI, ctrl 0.9.0 vs cand 0.9.1)

Every case ran in both sandboxes with the installed packed CLI and identical
relative input paths from each sandbox cwd:
`--out out/<case>/report.html --json --details --ci markdown --ci-out
out/<case>/ci.md --index out/<case>/report.md` (the agent Markdown artifact
index is `--index`; the CLI has no `--markdown` flag), plus separate `--static
--out out/<case>/static.html`. All exits were 0 with empty stderr.

| Case | Summary JSON ctrl = cand (bytes / SHA-256) | CI MD / index MD | Static HTML (bytes / SHA-256) | Default HTML ctrl -> cand (B) | Normalized HTML |
| --- | --- | --- | --- | --- | --- |
| row1-story | 3,675 B / `dee780a791bebefbe9f8605214ec907145b86bbe931eddc86a137b663ff0ae76` | 512 B / 594 B, byte-identical | 77,223 B / `de2a2acb40f250a452aed23bd6c016b01a86988ace081c5af22f606803672b02` | 99,715 -> 100,209 | byte-identical (`2e372811...`) |
| row1-group | 4,641 B / `9b2cefbe764569a89be61512962a357f4f72b3d80183a56a94e310d5cc38af3a` | 513 B / 595 B, byte-identical | 95,689 B / `d3f490b0c72f2a10383d598173073ebda5da1692418577688213f9d03fbd98ad` | 118,414 -> 118,907 | byte-identical (`e9901aad...`) |
| row2-legacy | 2,250 B / `533aaf2e6ecbdcfe471d49de0ef27956bb1d39dd45c7dfd30e063b098ec4fd21` | 612 B / 694 B, byte-identical | 58,766 B / `fb0ead3cae9147b3794c40307ba64a1ca6df07891c449cbba1373033703522e3` | 81,081 -> 81,574 | byte-identical (`df7493cc...`) |
| row2-messages | 2,482 B / `49cb79a3dbbacdbd11ec076c1c0eedbb3fa1b42a96252ad1524957889aec39a1` | 612 B / 694 B, byte-identical | 59,084 B / `254f7ed6aab610ee49c948aede01cd392fab4ae3fd2709d5444f51b5d433fe2f` | 81,399 -> 81,892 | byte-identical (`e8a1687a...`) |
| row2-alt-legacy | 1,751 B / `e9ad3d1ead674068ac676533bbf611fc20196876793935b262afe098264c0e9b` | 586 B / 668 B, byte-identical | 57,767 B / `fe4a948f79ba68c3da5af9629e3a764573f9394512542844a170b747a4b5ab6a` | 80,058 -> 80,551 | byte-identical (`db49ef9b...`) |
| row2-alt-messages | 1,983 B / `7062621d1b163b0c76cde3a060fc90d6d7f8f04bd0390717a527bb790a25240c` | 586 B / 668 B, byte-identical | 58,085 B / `13c6bc058baf768c3db15551dda0b57f03126624b469cedebaba908ca6d1212c` | 80,376 -> 80,869 | byte-identical (`9e67720a...`) |
| row3-playwright | 87,152 B / `776ffece125c462a0a0f1e97d2037b8969c78f91af54b3fc01685ab18779ebc5` | 483 B / 565 B, byte-identical | 270,246 B / `ab8b796e6f6ccdb28c9f48ea5217a2c07807c6b19f4b5235b21ab61459eba506` | 291,734 -> 292,227 | byte-identical (`fd73843a...`) |
| row4-junit | 44,201 B / `3a50b6470ce41ae0203eb2219f76ff256a9d542b7269c0c93afa5f7fbf3b3cc5` | 541 B / 623 B, byte-identical | 264,323 B / `9084d22ab0377b0eaad576bfb83d4933e2cb43f9cf44c57e6959c2bb16ccdc12` | 285,444 -> 285,937 | byte-identical (`39219e76...`) |
| row5-cucumber-jvm | 11,416 B / `9a4308ef7b58893332e24616ac3d16e4abd0778dd9062cead46bc4fdd146302a` | 342 B / 424 B, byte-identical | 82,405 B / `fcfd5c5de6dc37a9215132c83eef8e75982a5447f41e58a1cf717af4956ac233` | 103,915 -> 104,408 | byte-identical (`ea9bdb6d...`) |

- **Summary JSON, CI Markdown, agent Markdown (`--index`) and static HTML are
  byte-identical ctrl vs cand for all 9 cases** (0 differences).
- **Default report HTML** differs only by the intended 0.9.1 client UX change:
  the inline client script is 17,016 B in 0.9.0 -> 17,509 B in 0.9.1 (+493 B;
  candidate SHA-256
  `556a77377612dc94b0a6ecb3948ec82c4708c27fa663608f43d45c1441c5304f`), its CSP
  `script-src` hash changes from `sha256-qTmZy3lmdPnCbuDdAdFWJcezJ/nnu4ITSTfIx9JD37w=`
  to `sha256-aNEKIH4bUZIYrMaPzcMjTkBJyrqkrjM4ctOYJFHEVgQ=` (baseline script hash
  unchanged), and the `<dt>Report HTML</dt><dd>N bytes</dd>` footer updates.
  After normalizing exactly those three pieces, all 9 normalized reports are
  byte-identical (normalized SHA-256 recorded in matrix evidence; row1-story is
  +494 B total because its footer crossed five to six digits).
- **Chromium smoke** (repo `playwright` 1.66.1, Chromium 161.0.8219.4) on all 9
  `cand` report HTMLs: **9/9 PASS** - 0 page errors, 0 console errors, 0
  non-file requests (only `file:` requests), count checks match summary
  (`data-total`, scenario rows, feature headings, status filter counts and meta
  features/scenarios), and no horizontal overflow at 320 px
  (`documentElement.scrollWidth` 305 <= `clientWidth` 320; desktop 1425/1440).
- **PDF** with `playwright-core@1.66.1` in both sandboxes: Row 2 legacy and
  Row 4 both exit 0, empty stderr, non-empty valid `%PDF-1.4`: Row 2 ctrl
  116,885 B / cand 116,886 B; Row 4 ctrl 361,104 B / cand 361,102 B (small
  byte differences are Chromium PDF metadata/IDs plus the size-footer digits;
  both are valid non-empty PDFs).

**Disclosure / limitations:** host suites, Maven and Docker were **not**
re-executed. Docker CLI 29.10.2 is present but the daemon is unreachable
(`npipe:////./pipe/dockerDesktopLinuxEngine` missing); `mvn` is absent. The
pre-existing pinned native host input corpora on disk were reused; full host
suite execution is documented historically in `docs/DROP-IN-VALIDATION.md`.
This matrix is a packed-tarball ctrl-vs-cand comparison (0.9.0 vs 0.9.1), not
a fresh producer run. Row 3's pinned input has no retried attempts; retry
labels are covered by the e2e fixture gate.

### Pre-release audit (Part B)

- **Commit identities** (`git log --all --format='%an <%ae>' | sort -u`, 989
  commits): `dependabot[bot] <49699333+dependabot[bot]@users.noreply.github.com>`,
  `Silas Meilbeck <18676028+Silasoa@users.noreply.github.com>`,
  `Silasoa <18676028+Silasoa@users.noreply.github.com>`,
  `Tolkira <tolkira@local>`. Distinct author emails: `18676028+Silasoa@users.noreply.github.com`,
  `49699333+dependabot[bot]@users.noreply.github.com`, `tolkira@local`.
  Committer identities: `GitHub <noreply@github.com>`,
  `Silasoa <18676028+Silasoa@users.noreply.github.com>`, `Tolkira <tolkira@local>`
  (committer emails add only `noreply@github.com`). No private personal email
  address appears; both `Silas Meilbeck` and `Silasoa` use the GitHub noreply
  address.
- **Secrets/keys scan (current tree):** `git grep -I -c -E` for
  `BEGIN (RSA|OPENSSH|EC|PGP) PRIVATE KEY`, `ghp_...`, `gho_...`,
  `github_pat_...`, `npm_...`, `AKIA...`, `sk-...` across 1,202 tracked files:
  **0 matches (0 files)**. `git ls-files` for `.env`, `.env.*`, `.npmrc`,
  `.pem`, `id_rsa`, `.p12`, `.pfx`, `.key`: **0 paths**. Full-history
  `git log --all --name-only --format=` unique path scan for the same names:
  **0 paths** (no `.env.example` in history). `.gitignore` covers `.env`,
  `.env.*`, `.npmrc`, `.impeccable/` and `research-internal/`.
- **GitHub security endpoints (read-only):**
  - secret-scanning open alerts: **0**;
  - Dependabot open alerts: **0**;
  - code-scanning open alerts: **10**, all Scorecard (`PinnedDependenciesID`
    6, `BranchProtectionID` 1, `MaintainedID` 1, `CIIBestPracticesID` 1,
    `CodeReviewID` 1 - expected and documented in `SECURITY.md`); **CodeQL open
    = 0**; dismissed total 41, and alerts **#103-#114** all read back
    `state=dismissed`, reason `used in tests`, with the maintainer-approved
    golden-fixture dismissal comment (`test/fixtures/render-golden`, never
    packed);
  - `gh secret list` names: **`NPM_TOKEN` only**; actions/secrets API names:
    **`NPM_TOKEN` only** (values never read or printed).
- **npm metadata (read-only):**
  - `npm view tolkira maintainers` -> **`tolkira-devs
    <tolkira-devs@protonmail.com>`** (one maintainer). **Coordinator verification
    (2026-12-24):** Confirmed this IS the established approved project-role
    maintainer address: identical to published `tolkira@0.9.0` and
    `tolkira@0.8.0` and already recorded in the archived 0.9.0 release audit
    (`openspec/changes/archive/2026-12-24-ci-gate-agent-model/s20-audit-evidence.md:68`
    "maintainer name `tolkira-devs`; address is the project-role address").
    It is a role alias rather than a private personal name, unchanged since
    0.8.0, and no npm changes were made. PASS.
  - `npm view tolkira version` -> `0.9.0`; `npm view tolkira versions --json`
    -> 15 versions, latest `0.9.0`, **`0.9.1` absent** (not published).
  - `gh release list --repo Silasoa/tolkira`: latest `v0.9.0`; 14 releases
    total, **0 drafts**, **0 `v0.9.1`**; `gh release view v0.9.1` -> release
    not found; remote `matching-refs/tags/v0.9.1` -> `[]`; local `git tag -l
    v0.9.1` -> empty (all 14 existing tags are through `v0.9.0`).
- **ADR 0003 and images:** `docs/adr/0003-name-tolkira.md` is accepted
  (2026-11-02), decision `Use Tolkira as the product and package name` with the
  README name-origin/non-affiliation consequence and the pre-publication
  availability check in local gitignored `research-internal/`.
  `research-internal/name-collision-2026-12.md` exists locally (16,244 B,
  read-only headline: "Name collision research - Tolkira and the Swedish
  Tolkira app (2026-12)"; not committed). `git diff --name-only v0.9.0..HEAD`
  for `.png`, `.jpg`, `.jpeg`, `.webp`, `.gif`: **0 changed/added images** (28
  tracked images total), so no new screenshot/browser-chrome/name/email
  inspection is needed. The `[0.9.1]` `docs/CHANGELOG.md` section has 0 local
  path/email matches; no `v0.9.1` release notes exist.

### Gate verification after edits

- `docs/DROP-IN-VALIDATION.md` and this evidence file are not in the packed
  `files` allowlist, so post-edit `npm run release:housekeeping` must still
  report the exact 418,338-byte tarball; `npx vitest run
  test/featureless-messages-docs-s8.test.ts` (12/12) and `npm run hygiene`
  pass before the local evidence commit. No tag, release, push, npm publish,
  issue close or version change was performed.

## Release completion and live verification (2026-12-25)

- **Maintainer approval and immutable tag:** explicit 0.9.1 release approval
  was granted by the maintainer on 2026-12-25 via lead.digest card
  `release-approval-091` ("0.9.1 jetzt veröffentlichen"). Annotated tag
  `v0.9.1` (tag object `363339cb70879d3ea441e950e45fcad5d97ad2a2`) points to
  commit `1a6cf42b43571177410eca768452011ec0060b1f` and stays immutable there.
- **Pre-tag CI on `1a6cf42`:** run `51682462681` attempt 2 had all 9 jobs
  `success`, including executed green `e2e-macos` (steps verified). CodeQL was
  `success` with **0 open CodeQL alerts** (the 12 golden-fixture quality alerts
  #103-#114 were dismissed as `used in tests` with comment after maintainer
  approval on card `codeql-golden-091`; the 10 expected open Scorecard alerts
  are documented in `SECURITY.md`; 0 secret-scanning and 0 open Dependabot
  alerts).
- **Pre-tag host matrix (`docs/DROP-IN-VALIDATION.md` 0.9.1 pre-tag block,
  commit `68ba4bd`):** full 5-row packed host matrix compared the packed
  candidate against the published `tolkira@0.9.0` control across 9 cases;
  summary JSON, CI Markdown, index Markdown and static HTML were
  byte-identical in all 9; default HTML was identical after normalizing only
  the client script, the CSP hash and the size footer. Docker and Maven were
  not re-run (disclosed; pinned host inputs reused).
- **Release workflow run `51687681017`** (`release.yml`, triggered by the push
  of tag `v0.9.1`): attempt 1 `gate-linux` `success`, `gate-macos`
  capacity-cancelled (steps=0); attempt 2 (`rerun --failed`) `gate-linux`
  `success`, `gate-macos` `success` (executed), `package` `success` (185
  package signatures verified via `npm audit signatures`, publint clean, 97
  tarball entries), `attest` `success` (Sigstore provenance bundles generated
  for tarball and SBOM) and `publish` `success` (staged `tolkira@0.9.1` via
  `npm stage publish --provenance --access public`, tag `latest`, Sigstore
  transparency log `https://search.sigstore.dev/?logIndex=4580456696`, npm
  stage ID `0246291e-5b39-4a7d-bba3-55c11aef4604`). The maintainer approved
  the staged package with 2FA (`npm stage approve`, confirmed on card
  `npm-2fa-091`).
- **Post-approval live verification (PASS):**
  - npm registry: `npm view tolkira version` = `0.9.1`, `dist-tags`
    `{"latest": "0.9.1"}`, `dist.shasum`
    `065af1d5c9e62e3d1606a8e11821fb9166b30d0d`. The registry tarball
    downloaded via `npm pack tolkira@0.9.1` is **418,347 B**, **byte-identical**
    to the CI `package` tarball `tolkira-0.9.1.tgz` (**418,347 B**, SHA-256
    `122f01960d28a924bc11a1a6a1d5101414e315c24c0abae5b1f75fae33983e5c`,
    **97 files**, **0 `.map`**).
  - CI SBOM `tolkira-sbom.cdx.json`: **15,018 B**, SHA-256
    `679efdd7e493973ea7c9cfd70cb3b2017a6f49e7a7cbd737cd425b77b63f34ca`,
    CycloneDX with 16 production components and 0 dev components.
  - GitHub Release `v0.9.1` (`https://github.com/Silasoa/tolkira/releases/tag/v0.9.1`,
    release ID `496753247`, targeting commit `1a6cf42`): created manually as a
    **draft** with all **5 assets** attached (`tolkira-0.9.1.tgz` 418,347 B,
    `tolkira-0.9.1.sha256` 84 B, `tolkira-sbom.cdx.json` 15,018 B,
    `tolkira-0.9.1.tgz.sigstore.json` 10,584 B,
    `tolkira-sbom.cdx.json.sigstore.json` 10,545 B) and byte-SHA-verified
    against local CI downloads before publishing; then published. Read-back
    via `gh release view --json isDraft,isPrerelease,isImmutable,targetCommitish`:
    `isDraft: false`, `isPrerelease: false`, `isImmutable: true`,
    `targetCommitish: "1a6cf42b43571177410eca768452011ec0060b1f"`, and
    `/releases/latest` returns `v0.9.1`. Short user-facing notes body (~190
    words, 4 highlights, no-breaking note, CHANGELOG link).
  - Attestation verification re-run on freshly downloaded published GitHub
    Release assets: **PASS online** (`gh attestation verify`) and **PASS
    offline** (`--bundle <.sigstore.json>`) for both `tolkira-0.9.1.tgz` and
    `tolkira-sbom.cdx.json` (1 attestation per asset per mode). The downloaded
    GitHub Release tarball SHA-256 matches the published npm tarball
    (`122f0196…e5c`).
