# Evidence — email-metadata (B-025, #48)

## Task 1.4 — Measured pre-change baseline (HEAD `a86d620`, 2026-12-30)

Baseline tree: branch `main`, HEAD
`a86d620` (`docs: add corrected internal-seam template wording (B-088)`).
`git status --short` showed only untracked change folders
(`openspec/changes/{email-metadata,incident-panel-density,opt-in-path-redaction,report-filter-print-polish,strip-ansi-cr-fast-path}/`);
`git diff --exit-code -- src scripts test .github package.json package-lock.json`
exited 0 before any test edit. Host: Windows `win32`/x64, Node `v26.15.1`, npm
`12.2.3`. Gitignored `dist/` is present and untracked (89 files); every file and
hash in `test/fixtures/build/parity.json` was verified against the existing
baseline build (82 declaration hashes, 3 public declaration hashes, 89 dist
entries: **OK**).

### Build parity fixture (`test/fixtures/build/parity.json`)

| Field | Baseline value |
| --- | --- |
| `baseline` | `0.9.2 release on structure ratchet over 0.9.1 on 0.9.0 release baseline 2b57000` |
| `report.fixture` / `title` | `test/fixtures/legacy/happy.json` / `Characterization` |
| `report.sha256` | `b4418979791fc19d392a0ee82e025f9e0d73b98dbf8adf8a89d1bf0b9cc204ad` |
| Built CLI report size | 96,428 B (independently measured via `dist/cli.js`; hash matches `report.sha256`) |
| `declarationCount` | 82 |
| `declarationHashes` entries | 82 |
| `declarationManifest.sha256` | `9c3d3c88f154783fcdfaf0546671d447f146e406dceac26367724186d55a5688` |
| `distEntries` | 89 |
| `tarballEntries` | 105 |
| `publicDeclarationHashes['dist/index.d.ts']` | `1a222efaa19b32559f98f3431dd4faccaaca251e91d3578c057034e7066c6d0d` |
| `publicDeclarationHashes['dist/compat/cucumber-html-reporter.d.ts']` | `cfc766937702a216ea5b566f73b3c5704a804b3ed2ff8f3091220d48bf43c723` |
| `publicDeclarationHashes['dist/compat/cucumber-html-reporter.d.cts']` | `eaf9f492d13e945e54972cedb884b6f757ee8a9edeebb70045afd27f4426f4bd` |
| `declarationHashes['dist/email.d.ts']` | `2f3e6dc2cba1361cd7beeb8c5001f5544cb86e995cefa4da1de1743534b77190` |
| `declarationHashes['dist/cli.d.ts']` | `39d03902f3d8d90a6f062ffc7baf8814699b465be3aae4ffe282ee60291b2667` |
| `declarationHashes['dist/cli/args.d.ts']` | `98408243858a7d7e2dc55e10ad5efdbd4850b1ba86d767f9bdafe4f691f3ad1c` |
| `declarationHashes['dist/cli/options.d.ts']` | `299da9dafc3ed01b0d71ddcf53adabffc3026ce5f49ae9d2366577906e0f39c2` |
| `declarationHashes['dist/cli/plan.d.ts']` | `37bdcfbb1200f65523d4aab49ffec0abf6ba6fcc105d943471b7d72a3a9c5f12` |
| `declarationHashes['dist/i18n/catalogs.d.ts']` | `dfba0cacfd113add1786ab788f7be964fa1413b6cb32bf1f286a96b51261821c` |
| `bundles['dist/cli.js']` preChange / ceiling | 493,700 / 503,574 B |
| `bundles['dist/index.js']` preChange / ceiling | 421,295 / 429,720 B |
| `bundles['dist/compat/cucumber-html-reporter.js']` preChange / ceiling | 18,761 / 19,136 B |
| `bundles['dist/compat/cucumber-html-reporter.cjs']` preChange / ceiling | 300 / 306 B |

The complete sorted 82-entry `declarationHashes` map is unchanged in
`test/fixtures/build/parity.json` at this baseline. No re-pin has been made in
this Red slice.

### Built CLI baseline (`node dist/cli.js ...`)

| Command | Exit | Bytes | SHA-256 |
| --- | ---: | ---: | --- |
| `--help` | 0 | 3,467 | `8920a6bf542a5cbc3f5b7e267e762e6fcc6e1abbe5cfadb08d9b045633c21422` |
| `--capabilities` | 0 | 1,463 | `7ae63b079e930379dd55f8b815b80d755988a1a2674ad64e2dc35f5b7f3e8071` |
| `--version` | 0 | 6 | `f34248c2449a022d41c918d1e995ad85859a1e9f0e6f89d0af23ae4a55519f71` |
| bare usage (stderr, existing pin) | 2 | 3,467 | `8920a6bf542a5cbc3f5b7e267e762e6fcc6e1abbe5cfadb08d9b045633c21422` |

`--capabilities` is one schema-1 JSON document with no `--email-meta` string
and no `modifiers` field; its bytes/SHA match the existing pins in
`test/cli/cli-equivalence.test.ts` and `test/cli/cli-attachment-roots.test.ts`.

### Default email byte pins (existing 0.8.0 pins; measured via `dist/index.js`)

| Case | Options | Bytes | SHA-256 |
| --- | --- | ---: | --- |
| `test/fixtures/messages/screenshot.ndjson` (S15/S16 default) | `title: 'S15 default'`, `reportName: 'report.html'`, `accent: '#1b5e20'`, `now: 2026-11-20T09:30:00.000Z` | 4,945 | `1a9290eb7075c073a766cacc5812b5069b79f4296ddb5fce41863c794c08dba5` |
| `test/fixtures/legacy/email-errors-s16.json` fixture default | `title: 'Email errors'`, `now: 2026-11-20T09:30:00.000Z` | 6,274 | `74fb89bbf30a79ee9c399c58260d13dfa5cbb881253ad9eff8ad4ef7def80f0e` |
| S15 eight-failure summary default | `title: 'S15 default'`, `reportName: 'report.html'`, `accent: '#1b5e20'`, `now: 2026-11-20T09:30:00.000Z` | 6,253 | `b73186e48138c2150ef154a1fa00e85bbe5ec60f309c8af825f3425ee5b720bb` |

### Existing surface guards to keep unchanged

- Default report HTML/`report.sha256` (`b4418979...`), default email pins above,
  summary JSON, CI, PDF, history, manifest, index, client/CSS assets and
  capabilities remain equal to this measured baseline; only the intentional
  declaration/bundle/help/catalog surfaces listed in design D4 may move.
- Pre-change baseline notes: no report-pin-changing sibling change ran
  concurrently with this baseline measurement; `email-metadata` is the first
  product change in the agreed 0.10.0 order.

## Tasks 3.1–3.5 — TDD-GREEN vertical slice (HEAD `a86d620` + slice changes)

Date: 2026-12-30. Host: Windows `win32`/x64, Node `v26.15.1`, npm `12.2.3`.

### Implemented files

- `src/email.ts`: `EmailOptions.includeMetadata?: boolean` and
  `metadata?: Record<string, string>`; `isMetadataRecord` validation before
  rendering (invalid type throws naming `includeMetadata`/`metadata`, even
  when disabled); `clampMetadataText` uses `sanitizeSingleLineText` plus
  whitespace collapse and the 200-code-point cap (`truncateCodePoints(clean,
  200)` unchanged else `truncateCodePoints(clean, 199) + '…'`);
  `metadataSection` renders one `<tr><td>` metadata block between the metrics
  and failed-scenarios sections with `escapeHtml(t.t('email.metadataLabel'))`
  and escaped plain `key: value` rows, omitting empty entries and emitting no
  block when none remain; no links/`safeHttpUrl`; off/empty bytes unchanged.
- `src/cli/args.ts`: boolean `email-meta` option (no `=value` form).
- `src/cli/options.ts`: `emailMeta?: boolean` on `CliOptions`;
  `--email-meta requires --email` in `planOptions` after the empty-path checks
  and before plan path/metadata/input steps; set only when true.
- `src/cli/plan.ts`: `emailMeta?: boolean` on `CliPlan`, set only when true.
- `src/cli/execute.ts`: passes `includeMetadata: true` and
  `metadata: plan.metadata` only when `plan.emailMeta` is true.
- `src/cli.ts`: `--email-meta` help line (`Include --meta entries in the email
  (off by default); needs --email`).
- `src/i18n/locales/en.json`/`de.json`: sorted `email.metadataLabel`
  (`Metadata` with description `Heading above the optional metadata block in
  the email`; `Metadaten`); `npm run assets` regenerated
  `src/i18n/catalogs.ts` (3 added lines). `src/cli/capabilities.ts` unchanged.
- Test adjustment (no weakening): in `test/email/email-metadata.test.ts` the
  row-order assertion used `html.indexOf('Branch: main')` against markup that
  intentionally contains `<strong>Branch</strong>: main`, so it compared
  `-1 < -1`; the same ordering assertion now runs on the existing visible
  `plainText(html)` string (`text.indexOf`), preserving the exact order check.

### GREEN commands and results

| Command | Result |
| --- | --- |
| `npx vitest run test/email/email-metadata.test.ts test/email/email-limit-s15.test.ts test/email/email-errors-s16.test.ts test/email/email.test.ts` | exit 0, 4 files, **68 passed** |
| `npx vitest run test/cli/email-metadata-cli.test.ts test/cli/cli-email.test.ts test/cli/email-limit-cli-s15.test.ts test/cli/email-errors-cli-s16.test.ts test/cli/cli-plan.test.ts test/cli/cli-plan-options.test.ts test/cli/capabilities.test.ts test/cli/cli-attachment-roots.test.ts` | exit 0, 8 files, **193 passed, 1 skipped** (existing platform skip) |
| `npm run i18n:check` | exit 0, **24 passed** |
| `npx vitest run test/i18n/i18n-catalog.test.ts test/email/email-catalog.test.ts` | exit 0, 2 files, **29 passed** |
| `npx playwright test test/e2e/email-metadata.spec.ts --reporter=line` | exit 0, **6 passed** (2 tests × chromium, firefox, webkit) in 6.2 s |
| `npx vitest run test/email test/cli/email-metadata-cli.test.ts` | exit 0, 6 files, **82 passed** |
| `npx tsc --noEmit` | exit 0 |
| `npm run lint` | exit 0 |
| `npx oxfmt --check` on changed files | exit 0 |
| `npm run hygiene` | exit 0 (`ratchet: ok`, 360 files checked) |

### Pin and asset verification

- `--capabilities` unchanged: `src/cli/capabilities.ts` has no diff;
  `test/cli/capabilities.test.ts` and `test/cli/email-metadata-cli.test.ts`
  pass the 1,463 B / `7ae63b079e930379dd55f8b815b80d755988a1a2674ad64e2dc35f5b7f3e8071`
  pins, no `--email-meta`/`"modifiers"` strings; `--capabilities --email-meta`
  exits 2 with the capabilities-alone message.
- Default email pins unchanged (`1a9290eb...`, `74fb89bb...`, `b73186e4...`)
  pass in the API/CLI/email suites; off/empty bytes equal baseline.
- Non-target surfaces unchanged: `git diff --exit-code -- src/render/client-bundle.ts src/render/styles.ts` exit 0; asset pins unchanged (`CLIENT_SCRIPT_SHA256`
  `68d10a207e1b519218acc68fcdc3234e4049cabaa4ae333872d3982451c45604`,
  `REPORT_CSS_SHA256`
  `45e9071847cc5be5ada5ed7cf61b1623bb39ea8a5cbf7732ba9827f9cc25c492`);
  report `sha256` remains `b4418979791fc19d392a0ee82e025f9e0d73b98dbf8adf8a89d1bf0b9cc204ad`
  (`test/report/display-uri-hardening-s9.test.ts` and
  `test/render/render-characterization.test.ts` pass; only the stale-dist
  source-map assertion in `test/tooling/build-parity.test.ts` fails until the
  4.3 rebuild/re-pin).
- Expected pending re-pins left to later tasks (intentional, not blockers):
  `test/cli/cli-equivalence.test.ts` `--help`/bare usage bytes move from
  3,467 to 3,558 B (4.2 re-pin); `test/docs/email-metadata-docs.test.ts` stays
  red until docs 4.1; build-parity declaration/bundle re-pin is 4.3.
- `git diff src/render/client-bundle.ts` is empty after `npm run assets`.

## Tasks 4.1–4.4 — Docs, doc pins, parity re-pin and packaging (2026-12-30)

### Docs updated (4.1)

`docs/EMAIL.md` (CLI example with `--email-meta --meta Branch=main --meta
Build=42 --meta PR=17`; CLI/API semantics and validation; options table
`includeMetadata`/`metadata`; block placement/content; escaped plain text no
links; empty/duplicate behavior; unredacted opt-in privacy; `Metadata`/
`Metadaten`; 100 KB caveat; stale `--meta` out-of-scope removed),
`docs/AGENT-INTERFACE.md` (email/API sections, options table email row,
`--email-meta` named with the schema-1 modifiers-not-enumerated rule, capability
JSON example untouched, privacy note/opt-in flags), `docs/I18N.md`
(`email.metadataLabel` row and verbatim metadata note), `README.md`,
`docs/LIMITATIONS.md`, `docs/PRODUCT.md`, `docs/ARCHITECTURE.md`,
`docs/AGENT-SNIPPET.md`, `DESIGN.md` (email summary and email bullet),
`docs/COMPATIBILITY.md` (keeps `no per-feature cards, metadata or logo` and
notes explicit `--email-meta`), `SECURITY.md` (opt-in plain escaped text, no
links, no ambient probing, unredacted), `docs/CHANGELOG.md` `[Unreleased]`,
and `docs/BACKLOG.md` (B-025 row updated, resolved entry added referencing
`email-metadata` and evidence; S16 history kept).

`npx vitest run test/docs/email-metadata-docs.test.ts
test/docs/email-errors-docs-s16.test.ts test/docs/email-limit-docs-s15.test.ts
test/docs/display-uri-docs-s9.test.ts test/docs/featureless-messages-docs-s8.test.ts`
→ exit 0, 5 files, **41 passed**.

### Doc byte pins (4.2)

Measured from a temporary esbuild CLI bundle matching the test harness:

| Command | Bytes | SHA-256 |
| --- | ---: | --- |
| `--help` | 3,558 | `6e563ca301c96d0fe637619f7d0449e160bace6a4aac784763651e0c806fbcff` |
| bare usage (stderr) | 3,558 | `6e563ca301c96d0fe637619f7d0449e160bace6a4aac784763651e0c806fbcff` |
| `--capabilities` | 1,463 | `7ae63b079e930379dd55f8b815b80d755988a1a2674ad64e2dc35f5b7f3e8071` |
| `--version` | 6 | `f34248c2449a022d41c918d1e995ad85859a1e9f0e6f89d0af23ae4a55519f71` |

Only the `--help` and bare-usage rows in `test/cli/cli-equivalence.test.ts`
were re-pinned (3,467 → 3,558 B); `--capabilities` and `--version` stayed at
the pre-change baseline. `test/cli/cli-attachment-roots.test.ts`,
`test/docs/pdf-format-docs-s17.test.ts`, `test/docs/pdf-header-docs-s18.test.ts`
and the `docs/AGENT-INTERFACE.md` capability example were unchanged and stay
green. Targeted run (`cli-equivalence`, `cli-attachment-roots`, the four
pdf/i18n/index/ci/gate doc guards) → exit 0, 8 files, **75 passed, 1 skipped**.

### Build parity re-pin (4.3)

After `npm run build`, `npm run parity:update -- "--baseline=0.10.0 email
metadata over 0.9.2 on 0.9.0 release baseline 2b57000"` reported **82
declarations, 89 dist entries, 105 tarball entries** — equal to the measured
pre-change baseline (no new source/dist/tarball file). The
`test/fixtures/build/parity.json` diff contains only:

- `baseline`: `0.10.0 email metadata over 0.9.2 on 0.9.0 release baseline
  2b57000`
- `declarationManifest.sha256`: `9c3d3c88...` → `823551d0...`
- Declaration hashes changed for exactly the expected files:
  `dist/cli/args.d.ts` (`98408243...` → `9e1d2bde...`),
  `dist/cli/options.d.ts` (`299da9da...` → `2057511d...`),
  `dist/cli/plan.d.ts` (`37bdcfbb...` → `1c1614e8...`),
  `dist/email.d.ts` (`2f3e6dc2...` → `22373588...`),
  `dist/i18n/catalogs.d.ts` (`dfba0cac...` → `9e2a2128...`); all other 77
  declaration hashes unchanged.
- Bundles: `dist/cli.js` 493,700 → **495,696 B** (+1,996 B; ceiling 503,574 →
  **505,609 B**), `dist/index.js` 421,295 → **422,868 B** (+1,573 B; ceiling
  429,720 → **431,325 B**); compat unchanged 18,761/19,136 and 300/306 B.
- Public declarations unchanged (`dist/index.d.ts` `1a222efa...`,
  compat `.d.ts` `cfc76693...`, `.d.cts` `eaf9f492...`), report `sha256`
  unchanged (`b4418979791fc19d392a0ee82e025f9e0d73b98dbf8adf8a89d1bf0b9cc204ad`).

Updated pins in `test/tooling/build-parity.test.ts` (manifest hash, expected
pre-change bundle bytes) and `test/report/display-uri-hardening-s9.test.ts`
(manifest prefix `823551d0`, cli/index ceilings; `display-path` prefix, report
prefix and public index hash unchanged); `test/tooling/report-surfaces.test.ts`
needed no change (`dist/index.d.ts` hash unchanged). Updated the stale recorded
bundle sizes in `DESIGN.md` to the measured 495,696/505,609 and 422,868/431,325
and compat 18,761/300 under 19,136/306. Targeted run (`build-parity`,
`display-uri-hardening-s9`, `report-surfaces`, `render-characterization`) →
exit 0, 4 files, **399 passed**.

### Packaging and dependency verification (4.4)

`npm run package:check` → exit 0 (`All good!`; tarball **105 entries**, publint
and attw green); `git diff --exit-code package.json package-lock.json
THIRD-PARTY-NOTICES.md` → exit 0 (no dependency or notices change; no new
dependency approval needed). No new source/test root file was added; generated
`dist/` stays untracked/ignored and no local path or generated artifact is
staged. Sibling untracked change folders (`incident-panel-density`,
`opt-in-path-redaction`, `report-filter-print-polish`,
`strip-ansi-cr-fast-path`) remain untouched.

## Tasks 5.1–5.2 — Full gate, host rows and CMP (2026-12-30)

### 5.1 Full gate

Host: Windows 11 Pro 10.0.26300 (`win32`/x64), Node `v26.15.1`, npm `12.2.3`,
Playwright `1.66.1`. All commands ran in the foreground and exited 0.

| Command | Result |
| --- | --- |
| `npm run hygiene` | exit 0; 1,298 tracked files, 1,044 commits; ratchet ok (364 files checked, 14 allowlisted, 54 over soft) |
| `npm run check` | exit 0; i18n 24 passed; assets `client-bundle.ts` 17,492 B (budget 17,500 B, 8 B headroom; baseline 3,353 B), `styles.ts` 46,074 B + 1,350 B; typecheck, lint, knip, format:check, build all green; `test:coverage` **213 files, 4,432 passed, 64 skipped (4,496 tests)**, coverage 96.48% statements / 92.28% branches / 97.33% functions / 97.52% lines |
| `npm run test:e2e` | exit 0 in 4.4m; **876 collected, 856 passed, 20 skipped, 0 failed** |

E2E per engine: Chromium **292 collected / 292 passed / 0 skipped**;
Firefox **292 collected / 282 passed / 10 skipped**; WebKit **292 collected /
282 passed / 10 skipped**. This includes the new
`test/e2e/email-metadata.spec.ts` (2 tests × 3 engines = 6 passed); previous
suite was 870 tests (290 per engine), now 876 (292 per engine).

Gate fix during 5.1: the full unit run caught the S19 stale catalog length guard
`test/docs/final-attempt-docs-s19.test.ts` expecting 231 keys after the approved
`email.metadataLabel` addition; both expectations were updated to 232 (exact
count guard kept, no weakening) and the full gate re-ran green.

Measured surface values after the full gate:

- Bundle sizes/headroom (post-CI-fix re-pin; pre-fix values were `dist/cli.js`
  495,696/505,609 B and `dist/index.js` 422,868/431,325 B):
  `dist/cli.js` **495,783 B / ceiling 505,698 B** (9,915 B headroom);
  `dist/index.js` **422,955 B / 431,414 B** (8,459 B);
  `dist/compat/cucumber-html-reporter.js` **18,761 B / 19,136 B** (375 B);
  `dist/compat/cucumber-html-reporter.cjs` **300 B / 306 B** (6 B).
- `--help` and bare usage: **3,558 B**, SHA-256
  `6e563ca301c96d0fe637619f7d0449e160bace6a4aac784763651e0c806fbcff`;
  `--capabilities`: **1,463 B**, SHA-256
  `7ae63b079e930379dd55f8b815b80d755988a1a2674ad64e2dc35f5b7f3e8071`
  (unchanged); `--version`: 6 B `f34248c2…` unchanged.
- Parity counts **82 declarations / 89 dist entries / 105 tarball entries**;
  declaration manifest `823551d0…`; report `sha256` `b4418979…`; client script
  SHA `68d10a20…`; CSS SHA `45e90718…`; default email pins `1a9290eb…`,
  `74fb89bb…`, `b73186e4…` — all equal to the measured pre-change baseline.

### 5.2 Host validation (DROP-IN-VALIDATION email rows 1–5)

Protocol: built `dist/cli.js` used directly; host suites, Maven and Docker
were not re-invoked (precedent S15/S16/S17/S18/S20: pinned native host inputs
reused from `%TEMP%\tolkira-0.8.0-host-row1`..`row5`). Evidence root
`%TEMP%\tolkira-email-metadata-hosts` (outputs, `results.json`, host script and
fixed-clock preload not committed). Previous release pinned from the npm
registry and installed in a clean temp project: **`tolkira@0.9.2`**, integrity
`sha512-i1LB3u35yr3R1woVTSdNhmRlYvRuGIo4vgBGtXDKDkUEB7SiFKnKF8uRrfTKG7z6N3pcmw7ZB/VY0S13P/iQPw==`,
shasum `4546dd583b0296a2e4b4075811e8daef189ada2d`, tarball
`https://registry.npmjs.org/tolkira/-/tolkira-0.9.2.tgz`.

Fixed clock `2026-11-20T09:30:00.000Z`, title `Host email`, explicit metadata
`Branch=main`, `Build=42`, `PR=17`, `Link=https://example.test/build/42`,
`Hostile=<b>Build</b> & "q"` and `<i>Tag</i>=x & y` (passed through
`--meta`/`metadata`). Six variants were checked across all five rows:

| Variant | Host pin | Input (relative to `%TEMP%\tolkira-0.8.0-host-row<N>\`) | Counts | Default email (CLI = installed 0.9.2 API) | Opted-in email | Result |
| --- | --- | --- | --- | --- | --- | --- |
| row1 story | `adessoSE/Seed-Test` `ce2cad890bfda23f49cb9b2c47182f49df846f20` | `artifacts\reporting_507f1f77bcf86cd799439011_1795375101243.json` 9,782 B `6bf468020d7d59af5de1889ecb4a2f2149841b18c575c08592cbc59d8e11584c` | 1 feature / 3 scenarios (2 passed, 1 failed) / 12 steps | 4,929 B `6c807ba61f69…` | 5,937 B `4c8e901806a0…`; de 6,029 B | OK |
| row2 legacy | official `@cucumber/cucumber@13.3.0` | `cases\cucumber-js-json\input\out.json` 3,302 B `6a76cacc6a7119c2ab17832100cd4d9d15dd8ddaa013d24c8e21d0c693cebc66` | 1 / 2 (1 passed, 1 failed) / 5 steps | 4,963 B `b6b4a9c86287…` | 5,971 B `fea453d969e4…`; de 6,064 B | OK |
| row2 Messages | same | `cases\cucumber-js-ndjson\input\out.ndjson` 9,974 B `765ba5049f56fef25fa3a88e64632a1b32090ed6d9d4c025cf3d729de31e1de6` | 1 / 2 (1 passed, 1 failed) / 5 steps | 4,963 B `b6b4a9c86287…` | 5,971 B `fea453d969e4…`; de 6,064 B | OK |
| row3 Playwright | `debs-obrien/playwright-movies-app` `5d2cdf08e12a454132b6c86b3f72718d257ca460` (host Playwright 1.62.1) | `report-check\playwright.json` 234,816 B `03ecec3b4156befa286560b4b8cb813cf352dbc532317573dd898b500a84de9b` | 3 / 123 (121 passed, 2 skipped) / 236 steps | 4,699 B `8a43b7eea5fe…` | 5,707 B `acc94b54fe46…`; de 5,803 B | OK |
| row4 JUnit XML | `spring-projects/spring-petclinic` `500158f732419217507c7656904b8e6aa1bcc0d6` | `host\target\surefire-reports` directory, 18 `TEST-*.xml` (938,743 B) | 20 / 79 (77 passed, 2 skipped) / 79 steps | 4,697 B `24c37590102f…` | 5,705 B `7ee8b1056272…`; de 5,801 B | OK |
| row5 Cucumber-JVM | `cucumber/cucumber-jvm-examples` `f71480fba12239cc10c8d1a87fab69cfcf31686c` | `input\cucumber.json` 14,774 B `186394cc85e5fb2100eee95b7b9af31b80b65e8b761e90d23da09b78c9c03095` | 3 / 8 (8 passed) / 54 step results | 4,476 B `17ae046c90f4…` | 5,484 B `5bcad807b120…`; de 5,559 B | OK |

Every variant passed all checks (`row1-story` through `row5-cucumber-jvm`:
`result: OK`): default CLI email equals installed `tolkira@0.9.2`
`renderEmail` byte-for-byte (and candidate API default / `includeMetadata:
false` / empty `{}` equal default); `--meta` without `--email-meta` and
`--email-meta` with no `--meta` leave email bytes equal to default; opted-in
emails contain exactly one localized block (`Metadata` / `Metadaten`) between
metrics and failed list with ordered escaped plain `key: value` rows including
hostile key/value and http(s) plain text, no `<a>`/`href`/script/image/onerror,
under 100 KB; CLI equals API for en/de; `--email-errors --email-limit 1`
composition retains the block and error label on rows 1–2 (rows 3–5 have no
failures); report bytes and `--json` stdout are byte-identical with vs without
`--email-meta` (report still renders `--meta`, differs from no-`--meta` default);
row 1 with `GITHUB_ACTIONS`/`GITHUB_REF`/`BUILD_NUMBER`/`CI_COMMIT_BRANCH`
sentinels equals default email/report and leaks no sentinel. CLI measurements on
the same build: help 3,558 B `6e563ca3…`, capabilities 1,463 B `7ae63b07…`,
version 6 B `f34248c2…`.

No blocker and no approved exception needed (all rows PASS). Limitations: built
CLI, not a packed tarball; host suites/Maven/Docker not re-run; inputs are reused
pinned native corpora (English plus the German CLI variant); host data has 0–1
failed rows, so multi-row/hostile cases are covered by unit/CLI/e2e tests; no
host browser smoke for the new email files (fixture e2e covers Chromium, Firefox
and WebKit at 600/320 px and 320 px at 200% text). Recorded in
`docs/DROP-IN-VALIDATION.md` dated 2026-12-30.

### CMP — competitor parity comparison

Sources: `docs/research/cucumber-html-parity.md` (metadata/CI rows and gap
analysis) and `docs/research/email-report-practices.md` (MCHR, Allure 2/3,
Playwright, Cucumber, pytest-html, CI mail research). No network probe was added
to the product.

- **Official Cucumber HTML formatter / classic `cucumber-html-reporter`:** no
  email artifact; the official formatter links only structured CI/git metadata,
  while classic cucumber-html-reporter prints arbitrary `metadata` as text in
  its report. Tolkira's email block reuses the same explicit `--meta` map as
  the report, as plain escaped text, with no linkifier; the default report
  metadata-link behavior is unchanged and no regression was found.
- **Allure 3 `plugin-mail`:** produces a 640 px `mail.html` with status,
  counts, duration, a report link, CI build/branch/PR info, failed/broken names
  with short errors (default `maxFailed` 20), MJML preheader and no locale.
  Tolkira intentionally differs: explicit `--email-meta` opt-in instead of
  ambient git/CI probing, no hosted report/CI links, no preheader without a
  sending/`.eml` path, default failed list 5 (1–50 via `--email-limit`), 600 px
  offline table and `en`/`de` localization. Do not copy: automatic CI/git
  probing, report links, preheader, 20-row default or MJML dependency.
- **MCHR 4.6 / metadata:** `emailReport`/`--email` writes `email-report.html`
  with KPIs, statistics table and top-five slowest, follows `language` incl.
  RTL, 960 px container with Tailwind/CDN Font Awesome; report metadata prints
  as text. Tolkira's email metadata block is an explicit opt-in block from
  `--meta` (escaped, capped, unredacted, no links), not automatic metadata,
  with no per-feature cards, slowest list, logo/remote assets or RTL. Do not
  copy: CDN/Tailwind shell, automatic metadata, per-feature cards or new locale
  behavior beyond `en`/`de`.
- **Playwright:** no official email reporter; third-party
  `playwright-mail-reporter` sends SMTP with a default subject and optional
  result link/error details, and Playwright's report links `ci`/`gitCommit`
  values directly while other metadata is hidden by default and rendered and
  linkified only with `?show-metadata-other`. Tolkira writes one local file
  only (no SMTP/network) and renders explicit metadata as plain escaped text
  with no linkifier. Do not copy: SMTP/sending, result links or metadata
  linkification in email.
- **Findings/gaps:** no regression or blocker; deliberate gaps are documented
  non-goals in `proposal.md`/`docs/EMAIL.md`/`docs/COMPATIBILITY.md` (no ambient
  metadata, no links, no per-feature cards/slowest list, no SMTP/`.eml`, no
  logo, no compat-shim email option); no RTL layout is stated in
  `docs/PRODUCT.md:182`, `docs/LIMITATIONS.md:32` and the `localisation` spec
  delta (`specs/localisation/spec.md`). Adjacent durable follow-ups
  already exist in the backlog: B-023 (`.eml`/subject), B-024 (logo) and B-068
  (redaction); no new GitHub issue is required or opened (issue creation left
  to coordinator if desired).

## CI failure fix — German metadata email overflow at 320 px / 200% (2026-12-31)

GitHub Actions run `52856266811` on `974806e` failed `e2e (chromium)`,
`e2e (firefox)` and `e2e (webkit)` only on
`test/e2e/email-metadata.spec.ts:46`: the German metadata email at 320 px and
200% text had `pageOverflow` 6 px (expected ≤1); English and normal German
passed.

Diagnosis with temporary scripts outside the repo
(`%TEMP%\tolkira-email-meta-diag`, not committed) injecting
`*{font-family:'DejaVu Sans',sans-serif !important}` before doubling computed
font sizes at 320×900: the overflow was the **pre-existing shared failed-section
`<h2>`** (`Fehlgeschlagene Szenarien`, 32px bold at 200%) whose unbreakable
German word `Fehlgeschlagene` forced the presentation table wider than the
viewport. The German metadata-free email showed the same pre-existing 49 px
overflow under the Windows DejaVu simulation (CI Linux metrics produced 6 px);
English `Failed scenarios` wrapped at the space. Applying
`h2{overflow-wrap:anywhere}` in the diagnostic reduced overflow to 0 in
Chromium, Firefox and WebKit.

Fix (scoped to opted-in metadata emails so default bytes stay identical): in
`src/email.ts`, when `metadataSection` produces a block, append the conditional
style rule `h2{overflow-wrap:anywhere}` to the existing `<style>` block;
metadata off, empty metadata and all default emails emit the original style
bytes unchanged. The pre-existing German default-email overflow was not changed
because default email bytes are pinned by D4. No test assertions were weakened.

Measurements after the fix (DejaVu injection at 320×900, 200% text):
German metadata email overflow **49 px → 0 px** on Windows DejaVu simulation
(Chromium, Firefox, WebKit); English metadata email 0 px; German metadata-free
email unchanged at 49 px (pre-existing, default bytes untouched). Default email
pins remain unchanged (`1a9290eb…`, `74fb89bb…`, `b73186e4…`); opted-in host-row
emails gained +27 B each (row 1 5,910→5,937 B / row 2 5,944→5,971 B / row 3
5,680→5,707 B / row 4 5,678→5,705 B / row 5 5,457→5,484 B), reflected in the
5.2 table above. `dist/cli.js` 495,696→**495,783 B** (ceiling 505,609→**505,698
B**) and `dist/index.js` 422,868→**422,955 B** (ceiling 431,325→**431,414 B**);
compat bundles, declarations (82/89/105), manifest `823551d0…`, report
`b4418979…`, client/CSS assets, `--help` (3,558 B `6e563ca3…`), `--capabilities`
(1,463 B `7ae63b07…`) and `--version` are unchanged. Parity fixture re-run
with `npm run parity:update -- "--baseline=0.10.0 email metadata over 0.9.2 on
0.9.0 release baseline 2b57000"` changed only the two bundle budgets.

Verification after fix (all green): targeted `npx vitest run test/email
test/cli/email-metadata-cli.test.ts test/cli/cli-equivalence.test.ts
test/tooling/build-parity.test.ts test/docs test/report/display-uri-hardening-s9.test.ts`
→ 25 files, 583 passed, 1 skipped; focused
`npx playwright test test/e2e/email-metadata.spec.ts --reporter=line` → 6
passed (2 tests × Chromium/Firefox/WebKit); full `npm run check` → 213 files,
**4,433 passed, 64 skipped (4,497 tests)**, coverage 96.48% statements / 92.28%
branches / 97.33% functions / 97.52% lines (the extra test vs 5.1 is the review
commit `3cbe995` doc guard); `npm run hygiene` → ok.

## Tasks 5.3–5.4 — Review rounds, final CI, contract validation and issue update (2026-12-31)

### 5.3 Blind reviews and fixer rounds

Inputs: approved contract + diff `a86d620..363a083`, blind reviews and fixer
rounds. No model names are recorded in project files.

- **SCR — PASS.** All 13 acceptance criteria were exercised; default surfaces
  and pins stayed unchanged; guards were preserved; the row-order test fix is a
  genuine test-defect correction (markup `<strong>key</strong>: value` vs
  contiguous text index), not weakening; the S19 231→232 catalog count update
  is a legitimate exact-count update for the approved new key. After the
  fixer/DAR fixes and CI overflow fix `363a083`, SCR re-review PASS: pins
  verified — capabilities 1,463 B `7ae63b07…`, help 3,558 B `6e563ca3…`,
  version 6 B, parity counts 82/89/105, bundle budgets 495,783/505,698 and
  422,955/431,414, report `b4418979…`, client/CSS/default email pins unchanged;
  no test weakened.
- **CR — PASS, no blockers.** Independent blind review. Non-blocking notes
  disposition (accepted with reasons; no deferred work): stale Red-phase
  typecheck scaffolding/comments in new tests (accepted; consistent with
  S15/S16 pattern and strict runtime tests; cleanup candidate);
  `test/email/email-metadata.test.ts` is 833 lines, over the 800 soft limit
  (hard 1,200 respected; advisory accepted); pre-existing `--meta __proto__`
  plain-object behavior unchanged (accepted pre-existing); `EMAIL.md` CR
  wording fixed in `3cbe995`.
- **DAR — initial FAIL (2 blockers) → fixer `3cbe995` → re-review PASS.**
  Blockers: `docs/AGENT-INTERFACE.md:1713-1715` stale "email stay unchanged"
  contradiction and `docs/AGENT-SNIPPET.md:110-112` missing
  `EmailOptions.metadata`. Fixer `3cbe995` applied scoped wording + snippet
  metadata + aligned README/LIMITATIONS/PRODUCT + guard assertions +
  non-blocking precision fixes (`EMAIL.md` per-key/value cap +
  lone-CR/B-098 current-behavior wording, COMPATIBILITY unredacted, BACKLOG S16
  pointer, path caveats, proposal #48 note, evidence Playwright/RTL wording).
  DAR re-review PASS (16 files / 98 tests; no new contradictions).
- **STR — PASS, no blockers.** Note dispositions: 833-line soft advisory
  accepted (hard limit ok); stale Red-phase helpers/comments accepted; wide
  doc-guard context windows accepted (existing style); proposal omitted
  S15/S19 intentional pin updates accepted (evidence/red-run cover them); small
  sanitize/cap duplication deliberate accepted; red-run line counts historical
  accepted.
- **ILA — PASS, no blockers.** Note: I18N glossary entry optional, accepted
  (not required by docs rules).
- **UXR — PASS, no blockers.** Notes: `EMAIL.md` cap wording fixed in
  `3cbe995`; e2e long-key-at-200% low-risk accepted; `div`/`strong` rows
  consistent with failed rows accepted; no dark-mode consistency accepted.
  After CI gate failure on `974806e` (e2e Linux/DejaVu German metadata email
  320 px + 200% overflow 6 px from pre-existing failed-section `<h2>` word
  `Fehlgeschlagene`), fix `363a083` emits conditional
  `<style>h2{overflow-wrap:anywhere}</style>` only when a metadata block
  renders (default/off/empty emails byte-identical; opted-in host-row emails
  +27 B; bundles re-pinned; e2e assertions untouched) → UXR re-review PASS.
  The pre-existing German metadata-free default email overflow at 320 px / 200%
  under DejaVu is left untouched because default email bytes are pinned by D4;
  recorded as accepted pre-existing risk and ledgered as **B-099** in
  `docs/BACKLOG.md` (open-work table; trigger: next intentional default email
  byte change or email shell change).
- **SEC — PASS, no blockers.** Notes disposition: COMPATIBILITY unredacted
  fixed in `3cbe995`; sentinel test does not spy on `child_process`/env but code
  inspection confirms no probes (accepted; defence-in-depth note); pre-existing
  `parseMetadata` malformed-entry echo unchanged accepted; lone-CR behavior
  noted (docs fixed in `3cbe995`).
- **CMP — PASS, no blockers.** Notes: evidence Playwright/RTL citation
  precision fixed in `3cbe995`; CMP is an offline desk comparison from research
  notes (accepted; no network); no new durable issue needed (B-023/B-024/B-068
  cover adjacent follow-ups).
- **PCA — not triggered.** Small static block covered by size-budget tests;
  bundle deltas are within the +2% stop and parity budgets were re-pinned.
- **Trigger assessment:** ILA/UXR/SEC/CMP triggered and PASS; SCR/CR/DAR/STR
  PASS; no CMP regression; no new dependency.

### 5.4 Final CI, contract validation and issue update

- Prior CI run `52856266811` on `974806e` failed `e2e (chromium)`,
  `e2e (firefox)` and `e2e (webkit)` only on the new
  `test/e2e/email-metadata.spec.ts` German 320 px/200% DejaVu overflow (6 px);
  cause and fix are recorded in the 2026-12-31 CI failure fix section above;
  `e2e-macos` was cancelled by runner capacity on that run.
- Final CI run **`52860115862`** on `363a083`
  (`fix(email): keep metadata email within 320px at 200% text (#48)`):
  **completed / success**, created `2026-12-30T23:14:46Z`, updated
  `2026-12-30T23:27:23Z` (12m37s): `hygiene` success 7 s; `check (22)` success
  2m08s; `check (26)` success 1m31s; `check (24)` success 2m12s;
  `check-windows` success 3m12s; `changes` success 10 s; `workflows` success
  7 s; `e2e (chromium)` success 1m45s; `e2e (firefox)` success 2m46s;
  `e2e (webkit)` success 5m17s; `e2e-macos` success 5m14s (no capacity
  cancellation); `package` success 25 s.
  URL: https://github.com/Silasoa/tolkira/actions/runs/52860115862.
- Container smoke run **`52860115760`** on `363a083`: **completed / success**,
  created `2026-12-30T23:14:46Z`, updated `2026-12-30T23:15:22Z` (36 s);
  `container-smoke` job success 27 s.
  URL: https://github.com/Silasoa/tolkira/actions/runs/52860115760.
- `openspec validate email-metadata --strict`: exit 0, `Change
  'email-metadata' is valid`, zero warnings.
- `openspec validate --specs`: exit 0, `Totals: 10 passed, 0 failed (10 items)`;
  only the 16 pre-existing >500-character long-requirement warnings in unchanged
  main specs remain (cli-api 3, compatibility 1, input-formats 3,
  report-rendering 9); no new warnings or failures.
- `docs/BACKLOG.md`: added **B-099** after B-098 in the open-work table with
  the pre-existing German metadata-free DejaVu overflow and the trigger "Next
  intentional default email byte change or email shell change"; honest scope
  note that default bytes are pinned by D4 and it is out of B-025 scope.
- Tracking issue **#48** progress comment posted:
  https://github.com/Silasoa/tolkira/issues/48#issuecomment-8237993256
  (comment id `8237993256`). Issue remains `OPEN` with labels `area:cli-api`,
  `priority:p2`, `accepted`; no label changes, no closure, no archive/push/tag.
- Worktree confirmed clean apart from the expected untracked sibling
  `openspec/changes/{incident-panel-density,opt-in-path-redaction,report-filter-print-polish,strip-ansi-cr-fast-path}/`
  directories; no generated artifacts or local paths are tracked.
