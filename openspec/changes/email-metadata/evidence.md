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
