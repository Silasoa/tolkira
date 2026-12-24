# S28 implementation evidence — pre-tag hardening, dependency refresh and ledger closure

Date: 2026-12-24
Scope: tasks 29.2 and 29.3 of `ci-gate-agent-model` (meta-issue #38).
Contract base: `53d046a` (contract commits `5d36caa`/`57f383a`/`53d046a`); TDD-Red (29.1): `fff5179`;
`origin/main` at `726faed` (untouched, nothing pushed).

## Commits (local only, nothing pushed)

- Red (29.1): `fff5179` `test(s28): add failing pre-tag hardening tests (#38)`.
- Commit A (implementation): `005616e` `feat(s28): harden ci url and definition source parity and legacy shapes (#38)`.
- Commit B (dependency + Dependabot): `1c91553` `chore(deps): bump markdown-it to 15.2.1 and ignore playwright 1.66 in dependabot (#38)`.
- Commit C (docs, ledger, evidence): `daaa239` `docs(s28): update agent interface and backlog ledger (#38)`.
- Bookkeeping commit (this commit): 29.2/29.3 ticks, archive checklist bullet in `tasks.md`, and this evidence SHA record.

The Red commit `fff5179` was never amended. No tag, stage, publish, push,
`gh issue edit` or other GitHub mutation was run by this implementer.

## 29.2 code implementation

### Shared `safeCiUrl` and CI parity (29.2a)

- `src/report/index-run.ts` exports `safeCiUrl(value: unknown)` (internal module
  only; never re-exported from `src/index.ts`) with the exact previous summary
  rule: reject raw `/[\p{Cc}\p{Zl}\p{Zp}]/u` before sanitization, run
  `sanitizeMetadataText(value)`, `new URL(clean)` in try/catch, accept only
  `http:`/`https:`, require `username === '' && password === ''`, return
  normalized `url.href` or `undefined`.
- `src/summary.ts` imports `safeCiUrl` and deleted its private copy; summary
  behavior and schema-2 key order are unchanged.
- `src/report/model.ts` tracks `firstCiRawUrl: unknown` once in the first raw
  non-empty CI freeze branch and `reportCiFrom(firstCi, firstCiRawUrl)` sets
  `result.url = safeCiUrl(rawUrl)` only when defined (never `fields.url`). The
  model keeps `fields.remote` so model `ci` stays present with `remote` while
  summary `ci` is omitted; first-block freeze and no later-block substitution
  are preserved. `test/summary-details.test.ts:1642` passes with
  `model.environment?.ci?.url === undefined`; `Second CI`/`second.example.com`
  never leak.
- `src/render/ci.ts` `ciNameMarkup` uses `safeCiUrl(ci?.url)` for `href` and
  `ci?.name || href` as label, returning `''` when neither exists; rejected
  URLs never appear in `href` or visible text and `ci.name` renders as plain
  escaped text. `safeHttpUrl` in `src/render/format.ts` is untouched.
- `CLIENT_SCRIPT`/`REPORT_CSS` inputs are byte-identical to `fff5179`:
  `src/render/client-bundle.ts` SHA-256 `30127ad5ecc3cc91…` (21,107 B),
  `src/render/styles.ts` SHA-256 `3bc40830f29da450…` (47,624 B),
  `src/render/report-client.ts` SHA-256 `b3123cc0d5bae53e…` (25,427 B),
  `src/render/report.css` SHA-256 `d25e7c7e52d4d641…` (52,931 B).

### Shared definition source (29.2b)

- `src/report/index-run.ts` exports `definitionSourceOf(uri, line)` (internal
  only): `displayUri(uri)` once; when `positiveInteger(line)` (reused from
  `src/validation.ts`: `Number.isSafeInteger(line) && line > 0`) returns
  `` `${display}:${line}` ``, else the bare `display`, or `undefined` when the
  display URI is empty. `displayUri` is never called on an assembled `uri:line`.
- `src/report/model.ts` uses it for all `stepDefinitionIds` (`source` key
  omitted when `undefined`); `src/summary.ts` uses it for its existing
  ambiguous-only selection (key omitted when `undefined`). Emission triggers
  are unchanged: model builds definitions for all `stepDefinitionIds`, default
  summary only for ambiguous steps.
- `src/render/steps.ts` renders `escapeHtml(definition.source)` and
  `src/render/scenarios.ts` uses `(definition.source ?? '').slice(0,
  SEARCH_MESSAGE_LIMIT)` directly; neither calls `displayUri` on the source.
- Default report hash stays `79bfda0bd1def37c2f3b8cda77d19427984c3c5d1ec467024302a80060dd9385`;
  `minimal.html`/`attachments-presentation.html` goldens and default summary
  bytes are unchanged (all characterization/golden/summary suites green; no
  fixture re-pin was needed for definition sources).

### Legacy malformed shapes and clean errors (29.2c)

- `src/input/legacy.ts` `validateStep` (steps and hooks) now requires each
  defined `arguments` entry to satisfy `isRecord` (`value !== null && typeof
  value === 'object' && !Array.isArray(value)`) else
  `${where}.arguments entries must be objects.`; defined non-string
  `arguments[].content` -> `${where}.arguments content must be a string.`;
  defined non-string camelCase `docString.content`/`value` ->
  `${where}.docString.content must be a string.` /
  `${where}.docString.value must be a string.`; `keyword` (step and element)
  must be a string when present and non-null (`undefined`/`null` stay valid),
  with `${where}.keyword must be a string.` (element gives exact
  `feature 1 element 1.keyword must be a string.`). Snake_case `doc_string` is
  untouched (pre-existing unread adapter field, not rejected).
- `parseLegacyValue` clean catch rethrows errors already starting with
  `Invalid legacy JSON in ${source}: ` unchanged, otherwise strips leading
  `TypeError:`/`RangeError:`/`ReferenceError:` via
  `/^(?:TypeError|RangeError|ReferenceError):\s*/` before `invalidLegacy` so
  non-string `element.type: 5` reaches `toLowerCase` failure as
  `Invalid legacy JSON in <source>: ... is not a function` with no `TypeError:`
  text. Spawned CLI exits 1, empty stdout, exact
  `tolkira: Invalid legacy JSON in <input path>: ` prefix, and writes no output
  files (`test/legacy.test.ts:741-742` and `parser-properties-s22` stay green).
- `src/input/load.ts` keeps the caller's absolute path spelling for parser
  source labels via a private module `WeakMap` when `realPathOf` rewrites it
  (observed on this Windows host with the `os.tmpdir()` 8.3 short name
  `YOURSY~1` vs expanded `YourSystem` realpath in the Red spawned-CLI
  assertions). The exported `ResolvedInputFile` interface is unchanged, so
  `dist/input/load.d.ts` stayed byte-identical (no extra declaration changed).
  `realPathOf`/path identity behavior is untouched; directory-scanned files and
  relative inputs keep their previous resolved source labels.

### Dependency `markdown-it` 15.2.1 and bundle/parity pins (29.2d)

- `package.json` `dependencies['markdown-it']` is `^15.2.1`;
  `npm install markdown-it@^15.2.1 --save --no-audit --no-fund` changed only
  the `markdown-it` range/root/entry in `package-lock.json` (8 lines total).
- Installed `node_modules/markdown-it` version `15.2.1`; `node_modules/.package-lock.json`
  version/integrity equals lockfile `node_modules/markdown-it`:
  `resolved` `https://registry.npmjs.org/markdown-it/-/markdown-it-15.2.1.tgz`,
  `integrity` `sha512-PCYTS+RkUhupN3irJZ6xM2abuE0cBdG+Ppyxf+UTOd6t5m4zCS+iBcy2tkOSPmSxcpYRR7VvdIKP1HIf23GbrQ==`
  (matches `npm view markdown-it@15.2.1 dist.integrity`). `npm ls markdown-it`
  clean (`tolkira@0.9.0 -- markdown-it@15.2.1`); transitive dependency specs
  unchanged (`argparse ^3.0.4`, `entities ^8.1.0`, `linkify-it ^6.1.2`,
  `mdurl ^2.1.0`, `punycode.js ^2.3.1`, `uc.micro ^3.0.0`).
- `markdown-it` bump-alone **0 B** bundle delta: with the same `src/` state
  before and after the dependency bump (15.2.0 -> 15.2.1) `npm run build`
  measured `dist/cli.js` 494,779 B and `dist/index.js` 420,966 B both times
  (compat bundles 18,696 B / 300 B both times; 0 B change). The clean
  `fff5179` pre-edit build measured 492,729 B / 418,916 B. The final build
  (after the `reportCiFrom`/lint naming cleanup) measures **`dist/cli.js`
  494,975 B** and **`dist/index.js` 421,162 B**, both below the hard
  non-regression bounds 502,583 B / 427,294 B (headroom 7,608 B / 6,132 B).
  Compat bundles stay 18,696 B (ESM) / 300 B (CJS); `CLIENT_SCRIPT`/`REPORT_CSS`
  and public declarations are byte-identical to `fff5179`.
- `npm run parity:update -- --baseline="0.9.0 release tree at 2b57000 with
  version literal 0.9.0; S28 pre-tag hardening re-baseline to measured S28
  bundles with standard +2% ceilings"` updated `test/fixtures/build/parity.json`:
  measured `preChangeBytes` 494,975 / 421,162, derived `ceilingBytes`
  `floor(preChangeBytes * 1.02)` = 504,874 / 429,585 (compat 18,696/19,069 and
  300/306 unchanged), declaration manifest SHA-256
  `bb66aef79039bb00829adeb67e655975e6c2942af1a240790f55ad2fcfcbc299`, and among
  the 74 declarations **only** `dist/report/index-run.d.ts` changed
  (`f3c1e8f232791814…` -> `a9cb04966d77100d7a5a8ac7074b9dce5729757bb607f436dd7059d1460e90ba`);
  `dist/display-path.d.ts` stays `24047463be712d27…`. `declarationCount` 74,
  `distEntries` 81, `tarballEntries` 100, `sourceMaps` and `report.sha256`
  `79bfda0b…` unchanged. Pins updated: `test/build-parity.test.ts`
  `EXPECTED_MANIFEST_SHA256` -> `bb66aef7…` and `expectedPreChangeBytes` ->
  494,975/421,162; `test/display-uri-hardening-s9.test.ts` manifest prefix
  `/^9ed211e5/` -> `/^bb66aef7/` and bundle ceiling pins 504,874/429,585
  (legitimate parity baseline re-pin; `/^24047463/`, 74/81/100 untouched).
- Public declaration hashes equal `EXPECTED_PUBLIC_HASHES` and `fff5179`:
  `dist/index.d.ts` `1a222efaa19b32559f98f3431dd4faccaaca251e91d3578c057034e7066c6d0d`,
  `dist/compat/cucumber-html-reporter.d.ts`
  `cfc766937702a216ea5b566f73b3c5704a804b3ed2ff8f3091220d48bf43c723`,
  `dist/compat/cucumber-html-reporter.d.cts`
  `eaf9f492d13e945e54972cedb884b6f757ee8a9edeebb70045afd27f4426f4bd`.
- `THIRD-PARTY-NOTICES.md` `a6cc335ff96dd54c2e4aa967abd57c5c1e4ff0c31913ed6d963bc0fe71a5d343`
  (1,563 B) and `src/render/third-party-notice.ts`
  `daa1eca12c038a4e5bf1de777a65bc4d93e65edcb5b598997bf1bc6bea25870a` (1,608 B)
  are byte-identical to `fff5179`.

### Docs/interface updates (29.2e, committed with 29.3)

- `docs/AGENT-INTERFACE.md` `steps[].definitions[].source` states the shared
  `definitionSourceOf` rule with the pinned literal `${displayUri(uri)}:${line}`
  and phrase `omitted when the display URI is empty` (used identically by
  model, default summary, HTML `.definitionSource` and `data-search`);
  the CI bullet states the shared credential-free absolute `http(s)` URL rule,
  rejected URLs never in `href`/visible text, plain escaped `ci.name`, CI row
  omitted with neither name nor safe URL, and no `ci.url` in CI Markdown or
  manifest. `display-uri-docs-s9`, `featureless-messages-docs-s8`,
  `email-errors-docs-s16`, `ci-s3-docs` and `agent-interface-docs` tests pass.

## 29.3 docs, ledger, Dependabot

- `.github/dependabot.yml` npm entry has `ignore` entries for `playwright` and
  `@playwright/test` only with `versions: ['>=1.66.0 <2.0.0']` (oxfmt-formatted),
  no `playwright-core` ignore, github-actions entry untouched; 7-day cooldowns,
  manifest ranges (`playwright` `^1.65.0`, `@playwright/test` `^1.64.1`,
  `playwright-core` `^1.65.0`) and lockfile 1.65.x versions unchanged
  (`workflow-config`, `tooling-config`, `package-pdf` green).
- `docs/BACKLOG.md`: CR-only open-table row renamed `B-018` -> `B-098`; docs
  bullet labeled `B-098 CR-only message text` with archive-origin note; legacy
  step-shape B-018 entry records the argument/docString/keyword part resolved in
  S28 (`005616e`, task 29.2) with residual trigger for unvalidated `name`/`line`
  types and custom table cell payloads (and notes CR-only is separate B-098);
  `git grep -n "B-018" -- docs/` now refers only to legacy shape validation and
  `B-098` only to CR-only; B-001/B-002 released in 0.4.0; B-007 archived in
  `2026-11-20-add-history-trends`; B-079 measured 609 lines with the old
  430-line soft budget phrased historically; Scorecard reasons updated in the
  CodeQL decision, B-073 and the S20-C note; old manifest note annotated with
  the S28 re-baseline; new
  `## Post-0.9.0 governance and structure decisions (2026-12-23)` section
  inserted before `## Ideas (not scheduled)` with the user-approved code-health
  rules/size triggers/hygiene ratchet, the single combined structure release
  (OpenSpec + PIR/DXR + maintainer approval gate, public declarations
  byte-identical, `report-client.ts` not split without separate approval,
  `test/fixtures/**` paths unchanged), and the archive-time docs-test
  decoupling trigger for `ci-gate-agent-model`. Historical annotations in
  `tasks.md`, `s27-evidence.md`, `proposal.md`, `design.md` and
  `s20-audit-evidence.md` verified present and not duplicated.
- `SECURITY.md`, `docs/BACKLOG.md`, `docs/CHANGELOG.md`: Scorecard reasons are
  now per-check — #37 `BranchProtectionID` unprotected `main`; #38–#43
  `PinnedDependenciesID` Scorecard `npmCommand` findings on `npm ci`,
  `npm install -g npm@12.2.3`, `npm pack`/`npm sbom` without npm package
  integrity hashes (versions pinned, hashes not; not unpinned action SHAs);
  #45 `MaintainedID` repository age under 90 days; #46 `CodeReviewID` 0/30
  reviewed/approved changesets in the solo-maintainer workflow; #47
  `CIIBestPracticesID` no maintained OpenSSF Best Practices badge; all 10 stay
  documented as expected/accepted open for 0.9.0, #44 `FuzzingID` fixed.
- `docs/CHANGELOG.md` `[0.9.0]`: S28 Fixed bullets (CI URL safety parity,
  canonical definition source, legacy shape validation), Dependabot ignore
  note, Security bullet for `markdown-it` 15.2.1 ReDoS refresh, S28 bundle
  measurement/ceiling re-baseline and `markdown-it` range history
  (`^15.2.0` -> `^15.2.1` in S28), Scorecard per-check reasons.
- `docs/DROP-IN-VALIDATION.md`: post-S20-C packed-bytes note (never claim
  `3260c036…`/`e9ae455f…` for the S28 tree) and S28 host-row smoke entry.
- `red-run-s28.md` line 157 host-path placeholders changed to `<user>` so
  `npm run hygiene` passes (no Red test/assertion changed).

## Host rows 1–5 smoke (rebuilt candidate CLI; reused pinned inputs)

Ran `dist/cli.js` (final built candidate, `markdown-it` 15.2.1) against
`%TEMP%\tolkira-0.8.0-host-row1`..`row5`; outputs only in
`%TEMP%\tolkira-s28-hosts` (not committed). All rows exited 0 with the expected
counts: row 1 story 1/3 (2 passed, 1 failed), 12 steps, 1 attachment (5,234 B),
99,715 B HTML; row 1 group 2/4 (3 passed, 1 failed), 16 steps, 2 attachments,
118,414 B HTML; row 1 compat shim group HTML 118,826 B + sidecar 21,579 B
deep-equal to the pinned old-reporter sidecar (trailing LF only), expected
ignored-option warnings; row 2 legacy and Messages both 1/2 (1 passed, 1
failed), 5 steps, 2 attachments (140 B), default `--json` bytes identical
(81,541 / 81,859 B HTML); row 3 3/123 (121 passed, 2 skipped), 236 steps, 4
attachments (161 B), 291,727 B HTML; row 4 20/79 (77 passed, 2 skipped), 79
steps, 28 attachments (69,184 B), 286,829 B HTML, zero-test Postgres XML
absent; row 5 3/8 passed, 54 steps, 18 attachments (498 B), 103,948 B HTML.
CI metadata smoke: `ci-full.ndjson` produced matching normalized
`environment.ci.url`/HTML `href` `https://github.com/acme/tolkira/actions/runs/42`;
a temp `ci-url-only.ndjson` copy with a credentialed URL omitted
`environment.ci.url`, rendered no `href`/domain/secret and omitted the CI row
(empty sanitized name). Limitations: host suites, Maven and Docker were not
re-invoked; pinned native inputs were reused; no separate host
browser/screenshot matrix was run for S28. Browser gate was the full local
`npm run test:e2e` on Chromium/Firefox/WebKit.

## Final gate results (local working tree, before Commit C)

- `npm run hygiene`: ok (tracked files + commits scanned; `red-run-s28.md`
  placeholder fix included).
- `npm run check`: exit 0 — i18n 24/24, assets (`catalogs.ts` 231 keys ×2
  locales; `styles.ts` 46,074 + 1,350 B; `client-bundle.ts` 16,999 B, baseline
  3,133 B), typecheck, oxlint, knip (only pre-existing configuration hints),
  format:check, build, coverage **195 test files, 4,150 passed / 64 skipped
  (4,214)**, coverage statements 96.51% (6,678/6,919), branches 91.99%
  (5,600/6,087), functions 97.34% (1,101/1,131), lines 97.56% (5,960/6,109).
  Targeted S28 run before the full check: 12 files, 739 passed / 0 failed
  (the 4 new S28 files total 121 tests, plus S28 Dependabot test and existing
  legacy 44/44 and parser-properties 9/9 controls all green; the Red run's
  94 failures all fixed).
- `npm run test:e2e`: exit 0 — **721 passed / 20 skipped / 0 failed**
  (3.7 min, Chromium/Firefox/WebKit on Windows). No test skipped or weakened.
- `npm run package:check`: exit 0 — 100 entries, publint `--strict` and attw
  pass. Plain candidate pack with npm 12.2.3 (temp isolated install) and local
  npm 10.8.2: both **883,930 B**, SHA-256
  `e64ee8dc2ac07dc49cdb5cdbd9227214d6d6af653a09330f30651e496c88d729`, **100
  entries** (byte-identical across both npm versions). `SECURITY.md` and
  `docs/AGENT-INTERFACE.md` are packed and changed by S28, so the final
  tag-commit pack must be re-verified/re-recorded at tag preparation; never
  claim the S20 hashes for the S28 tree.
- `npm audit --audit-level=high`: exit 0 — `found 0 vulnerabilities`.
- `npm view markdown-it@15.2.1 version`: `15.2.1`.
- `npx openspec validate ci-gate-agent-model --strict`: valid, exit 0, zero
  warnings.

## Packed tarball five-row host verification (task 29.4, 2026-12-24)

Verified on `1331f86` (`git archive` clean export, `src/` and `package*` files
byte-identical to `b99d68b`):

- Packed with release-pinned **npm 12.2.3** on Node v26.15.1 in an isolated
  temp export (`git diff b99d68b..1331f86 -- src package.json package-lock.json`
  empty): `tolkira-0.9.0.tgz` = **883,930 B** (unpacked 3,429,857 B), **100
  entries**, SHA-256
  `e64ee8dc2ac07dc49cdb5cdbd9227214d6d6af653a09330f30651e496c88d729` (identical
  to the S28 implementer pack); `package:check` via npm 12.2.3 exit 0 (100
  entries, publint `--strict` and attw pass, byte-identical tarball).
- Installed globally into an isolated prefix with npm 12.2.3: exit 0; installed
  `tolkira/package.json` version `0.9.0` with `markdown-it: ^15.2.1`, and npm
  installed and resolved `markdown-it` **15.2.1** (nested under
  `tolkira/node_modules/markdown-it`). Installed CLI `--version` = `0.9.0`.
- All five host rows ran against the **installed packed tarball CLI and API**
  using pinned native host artifacts (`%TEMP%\tolkira-0.8.0-host-row1..5`,
  evidence/outputs in `%TEMP%\tolkira-s28-packed-evidence`, not committed) and
  produced **byte-identical HTML reports and `--json` summaries** to both the
  S20-C packed-tarball baseline and the S28 built-CLI run, with summaries
  deep-equal to the 0.8.0 reference summaries:

| Row / variant | Features / scenarios | Steps / results | Attachments | HTML B | Summary B |
| --- | --- | ---: | ---: | ---: | ---: |
| 1 Seed-Test story JSON | 1 / 3 (2 passed, 1 failed) | 12 | 1 (5,234 B) | 99,715 | 3,497 |
| 1 group-mode dir | 2 / 4 (3 passed, 1 failed) | 16 | 2 (10,468 B) | 118,414 | 4,446 |
| 2 legacy `out.json` | 1 / 2 (1 passed, 1 failed) | 5 | 2 (140 B) | 81,541 | 2,191 |
| 2 Messages `out.ndjson` | 1 / 2 (1 passed, 1 failed) | 5 | 2 (140 B) | 81,859 | 2,191 |
| 3 Playwright JSON | 3 / 123 (121 passed, 2 skipped) | 236 | 4 (161 B) | 291,727 | 73,582 |
| 4 Surefire XML dir | 20 / 79 (77 passed, 2 skipped) | 79 | 28 (69,184 B) | 286,829 | 44,080 |
| 5 Cucumber-JVM JSON | 3 / 8 (8 passed) | 54 | 18 (498 B) | 103,948 | 11,166 |

- Row 4 zero-test Postgres XML (`tests="0"`) renders no feature in summary or
  HTML. Row 2 legacy and Messages summaries are byte-identical (2,191 B).
- Row 1 compat shim (CJS `createRequire` + ESM import both verified; S20-C exact
  options): story HTML **100,299 B**, group HTML **118,883 B** (both byte-exact
  S20-C), sidecar `group-mode.html.json` **21,579 B**, SHA-256 `f2dcd170…` —
  byte-identical to S20-C and JSON-deep-equal to old reporter's 21,580 B
  sidecar (one trailing LF difference only).
- `markdown-it` 15.2.1 description check on installed package: `[ok](https://example.com)`
  rendered with `rel="noopener noreferrer nofollow"`, image became escaped alt
  text only (no `<img`, no image URL), `<script>` escaped (no raw `<script>`).
- Machine-surface smokes on installed package: `--fail-on failed` exited **3**
  on failing rows (row 1, row 2) with outputs written, HTML/`--json` bytes
  unchanged and manifest `gate: { failOn: ['failed'], triggered: true }`, and
  exited **0** on non-matching rows (`triggered: false`); `--details --manifest`
  exited 0 (schema 2 summary, HTML byte-identical, schema 1 manifest);
  `--ci generic` exit 0 with expected summary line. Limitations: host suites,
  Maven and Docker were **not** re-invoked (pinned native captures reused);
  browser/PDF/email host matrices were not re-run on this packed check (full
  local browser gate ran 721 passed / 20 skipped on all three engines). Since
  subsequent S28 bookkeeping only edits non-packed files (`tasks.md`,
  `s28-evidence.md`, `docs/BACKLOG.md`, `docs/DROP-IN-VALIDATION.md`), the
  packed tarball remains **883,930 B / `e64ee8dc…`** on the pushed commit;
  the CI `package` job digest on the tag remains authoritative.

## Review and release status (task 29.4 closeout, 2026-12-24)

- Blind S28 reviews ALL PASS on the S28 code/test/docs commits (`005616e`,
  `1c91553`, `daaa239`, Red `fff5179` preserved byte-identically, reviewed on
  `b99d68b`/`1331f86`):
  - **SCR PASS** (spec compliance, Red tests byte-identical, ledger/parity
    checks green);
  - **CR PASS** (`load.ts` WeakMap verified minimal proportional design under
    `load.d.ts` byte-identity constraint, source logic and bundle delta clean);
  - **SEC PASS** (24 `ci.url` attack classes and direct hand-built model
    checks safe, home-path privacy clean, 16/16 multi-output CLI probes
    fail-closed with zero files written, lockfile/integrity exact, no workflow
    permission changes);
  - **STR PASS** (no import cycles, WeakMap object keys GC-safe with fallback,
    zero skipped/weakened tests, knip/tsc clean, no drive-by refactors);
  - **PCA PASS** (exact per-module byte delta breakdown of the +2,246 B bundle
    delta, sizes `494,975`/`421,162` under hard bounds, `displayUri` calls per
    ambiguous definition reduced from 2 to 1, ReDoS guards 12–328 ms vs 5 s
    limit);
  - **DAR initial FAIL -> fixed -> re-review PASS**: initial DAR found stale
    "S28 awaits PIR/DXR/spec approval" status lines and a Red SHA placeholder;
    fixed in `1331f86` and DAR re-review PASS confirmed all four status
    blocks, SHAs, input-formats stderr spec precision and Playwright ledger
    paragraph consistent (strict OpenSpec valid, 27/27 docs pin tests pass).
- Non-blocking review residuals recorded (no silent drop):
  - `safeCiUrl` has no URL length cap (exact parity with pre-existing summary
    rule); `uri` strings already containing `:digits` produce
    `displayUri(uri):line` with two colons — contract-exact formatting.
  - Dependabot `ignore` `>=1.66.0 <2.0.0` applies to security updates in that
    range too per GitHub docs (`playwright-core` not ignored, `<2.0.0` open):
    lift-ignore/manual-bump trigger recorded in `docs/BACKLOG.md` Playwright
    pin paragraph.
  - Automated bundle ceilings are the re-baselined +2% values `504,874`/
    `429,585` (hard bounds `502,583`/`427,294` satisfied by measured sizes);
    `test/build-parity.test.ts` comment around line 205 says "S20-B" for the
    re-baselined numbers (cosmetic only, values are S28 measured).
  - `load.ts` caller path spelling also labels non-legacy parser errors
    consistently (no default byte pin changed).
- Gate and CI status: full local gate green on S28 code (`npm run check`
  195 files / 4,150 passed / 64 skipped, `npm run test:e2e` 721 passed / 20
  skipped / 0 failed, `npm run package:check` 100 entries, `npm audit` 0,
  OpenSpec strict valid, hygiene ok). Docs-only bookkeeping commit after
  `1331f86` re-runs `npm run check` and hygiene before the coordinator's
  single push; GitHub CI/CodeQL/Scorecard on the pushed commit are verified by
  coordinator after push and recorded there (not claimed PASS beforehand).
- Meta-issue **#38**: body already updated by coordinator on GitHub to reflect
  S1–S27/S20 prep done and S28 in progress; coordinator updates S28 checkbox
  and post-21.5 closure after release verification (workers never run `gh`).
- Task **21.5** and any 0.9.0 tag/stage/publish still require explicit
  per-version user approval; none performed here.

## Gate-fixer for CodeQL #102 (task 29.5, 2026-12-24)

- Red: `28c81ad` `test(s28): add linear root pattern strip red tests (#38)` on
  clean `fc11f15` (== `origin/main`): `test/root-pattern-redos-s28.test.ts`
  static guard failed deterministically; targeted run
  `npx vitest run test/root-pattern-redos-s28.test.ts test/playwright.test.ts`
  reported **1 failed / 63 passed (3 skipped), 67 total**, exit 1. Red test and
  its assertions are byte-identical in the final tree; no test was weakened,
  skipped or deleted. Full Red record: `red-run-s28-codeql.md`.
- Reason: fresh CodeQL high alert #102 `js/polynomial-redos` on
  `const trimmed = root.replace(/[\\/]+$/, '');` inside private
  `rootPattern(root)` (`src/input/playwright.ts:663`). The quantified regex
  backtracks quadratically on non-trailing separator runs: measured
  ~1.90–1.97 s at 50,000 separators and ~28.4–29.7 s at 200,000 separators on
  `'a' + '/'.repeat(N) + 'x'` (500,000 stopped after >120 s). Trailing-only
  separator runs match immediately; the issue is untrusted Playwright error
  text reaching `scrubPaths` with a long non-trailing root run.
- Fixer Commit 1 (local, never pushed):
  `97a2f2445baae0652ba6851c5918a151e674893c`
  `fix(s28): strip root separators in linear time for CodeQL #102 (#38)`.
  Replaced the regex with an exact linear trailing-separator scan:
  ```ts
  // Linear scan: a quantified trailing-separator regex is polynomial ReDoS.
  let end = root.length;
  while (
    end > 0 &&
    (root.charAt(end - 1) === '/' || root.charAt(end - 1) === '\\')
  ) {
    end -= 1;
  }
  const trimmed = root.slice(0, end);
  ```
  Strips only `/` and `\` from the end (leaving trailing spaces intact), so
  separator-only roots still yield `''` -> `undefined` and `C:\` still trims to
  `C:`. `if (!trimmed) return undefined;` and the rest of `rootPattern` are
  unchanged. Commit 1 also carries the measured parity pins
  (`test/fixtures/build/parity.json`, `test/build-parity.test.ts`,
  `test/display-uri-hardening-s9.test.ts`). Commit 1 transiently included a
  `.oxlintrc.json` file override for the Red test's `new Function`; follow-up
  `f59dd96` reverted that override (`.oxlintrc.json` byte-identical to
  `fc11f15`, four-exception rule restored) and replaced it with ONE justified
  inline `oxlint-disable-next-line typescript/no-implied-eval` suppression
  listed in `tooling-config.test.ts`'s inline-suppression map (only that one
  comment line added to the Red file; zero Red assertions changed).
- Parity and bundles: `npm run build` and
  `npm run parity:update -- --baseline="...2b57000..."` (with the S28 29.5 note
  preserved) left `test/fixtures/build/parity.json` unchanged from Commit 1.
  Final sizes: **`dist/cli.js` 495,084 B** (ceiling 504,985 B, hard bound
  502,583 B; +109 B over 494,975 B) and **`dist/index.js` 421,271 B** (ceiling
  429,696 B, hard bound 427,294 B; +109 B over 421,162 B); compat bundles stay
  18,696 B / 19,069 B and 300 B / 306 B. `declarationCount` 74, `distEntries`
  81, `tarballEntries` 100 and the declaration manifest SHA-256
  `bb66aef79039bb00829adeb67e655975e6c2942af1a240790f55ad2fcfcbc299`, all 74
  `declarationHashes`, `publicDeclarationHashes` and `report.sha256`
  `79bfda0bd1def37c2f3b8cda77d19427984c3c5d1ec467024302a80060dd9385` are
  **unchanged**. `CLIENT_SCRIPT`/`REPORT_CSS` sources (`client-bundle.ts`
  `30127ad5…`, `report-client.ts` `b3123cc0…`, `styles.ts` `3bc40830…`,
  `report.css` `d25e7c7e…`) and `THIRD-PARTY-NOTICES.md`
  `a6cc335ff96dd54c2e4aa967abd57c5c1e4ff0c31913ed6d963bc0fe71a5d343`
  (1,563 B) are byte-identical to the prior S28 tree.
- Full local gate on Commit 1 (`97a2f24`, Windows, Node v26.15.1, host npm
  10.8.2):
  - Targeted `npx vitest run test/root-pattern-redos-s28.test.ts
    test/playwright.test.ts`: **2 files, 64 passed / 3 skipped, 0 failed**.
  - `npm run hygiene`: ok (1,188 tracked files, 945 commits).
  - `npm run check`: exit 0 — i18n 24/24, assets (`catalogs.ts` 231 keys ×2
    locales; `styles.ts` 46,074 + 1,350 B; `client-bundle.ts` 16,999 B,
    baseline 3,133 B), typecheck, oxlint, knip (only the 2 pre-existing
    configuration hints), format:check, build, coverage **196 test files,
    4,155 passed / 64 skipped (4,219)**, statements 96.5% (6,680/6,922),
    branches 92% (5,603/6,090), functions 97.34% (1,101/1,131), lines 97.54%
    (5,962/6,112).
  - `npm run test:e2e`: exit 0 — **721 passed / 20 skipped / 0 failed**
    (2.9 min, Chromium/Firefox/WebKit). One earlier attempt run concurrently
    with other commands hit 5 transient Firefox timeouts under resource
    contention; the isolated full rerun was clean with no test edits.
  - `npm run package:check`: exit 0 — **100 entries**, publint `--strict` and
    attw pass. Plain candidate pack with host npm 10.8.2:
    **884,259 B**, SHA-256
    `d03c7f02fe8316229dd3f382acfec11c4b7f0526b7d15cfec676d1cae0618503`,
    **100 entries** (329 B over the `1331f86` pack `e64ee8dc…`, from the two
    +109 B bundles and their maps).
  - `npm audit --audit-level=high`: exit 0 — `found 0 vulnerabilities`.
  - `npx openspec validate ci-gate-agent-model --strict`: valid, exit 0, zero
    warnings.
- Host rows 1–5 smoke against the rebuilt `dist/cli.js` on reused pinned inputs
  (`%TEMP%\tolkira-0.8.0-host-row1`..`row5`; outputs only in
  `%TEMP%\tolkira-s28-29.5-hosts`, not committed): all 7 variants exited 0
  with **byte-identical HTML and default `--json` summaries** to S20-C/S28
  (`99,715`/`3,497`, `118,414`/`4,446`, `81,541`/`2,191`, `81,859`/`2,191`,
  `291,727`/`73,582`, `286,829`/`44,080`, `103,948`/`11,166` B). Host suites,
  Maven and Docker were not re-invoked; pinned native captures were reused.
- **29.5 reviews pending (coordinator runs blind reviews before push).** No
  tag, stage, publish, push or `gh` mutation was performed by this fixer.

## Tarball source-map exclusion (tasks 29.6/29.7, 2026-12-24)

- Scope: publish the 0.9.0 npm tarball without dev-only `dist/*.map` source
  maps; pure packaging change with zero runtime, report or declaration byte
  delta. Maintainer decision cards 2026-12-24: `slim-tarball-timing` ("In 0.9.0
  entfernen") and `maps-debug-asset` ("einfach weglassen"); PIR PASS and DXR
  PASS recorded by coordinator on the 29.6/29.7 contract.
- Red (29.6): `5feadca8fbecd00c6ede54b14a1f769b3bd43f74`
  `test(s28): add failing source-map tarball exclusion tests (#38)`;
  `npx vitest run test/package-manifest.test.ts test/build-parity.test.ts
  test/compat-cjs.test.ts test/display-uri-hardening-s9.test.ts
  test/package-pdf.test.ts` = **6 failed / 414 passed of 420** (full record in
  `red-run-s28-slim.md`). Red tests and assertions unchanged in implementation.
- Implementation Commit 1 (local only):
  `9b7a709d4ebfb7d186356417fadcec7da224b386`
  `feat(s28): exclude source maps from npm tarball (#38)`.
  - `package.json` `files` replaces `"dist"` with the four positive globs
    `"dist/**/*.js"`, `"dist/**/*.cjs"`, `"dist/**/*.d.ts"`,
    `"dist/**/*.d.cts"` followed by the 18 unchanged literal docs/root entries
    (22 entries total; `bin`, `exports`, `types`, `dependencies` and version
    unchanged; `package-lock.json` untouched — `files` is not mirrored in the
    lockfile root).
  - `scripts/package-check.mjs` `verifyPackList` rejects every packed `.map`
    path with `source map in tarball: <relative path>` before the
    allowed/glob classification, so both `package/...` and bare paths fail and
    bare-`dist` synthetic manifests cannot whitelist maps; all other checks
    unchanged.
  - `scripts/update-build-parity.mjs` keeps `listedFiles`/`statSync` on the 18
    literal non-`dist`, non-glob entries and derives `tarballEntries` from
    actual `npm pack --dry-run --json --ignore-scripts` output in a temp
    `--pack-destination` (removed in `finally`; npm 10 array and npm 12 object
    shapes normalized via `Object.values`, optional `package/` prefix stripped,
    `package.json` presence checked, sorted/deduped, and asserted to equal
    18 literals + 1 `package.json` + 78 non-map `dist` entries = 97; npm runs
    via `npm_execpath`, requiring `npm run parity:update` on win32 without it).
    `distEntries` still lists all 81 local `dist/` files including the 3 maps.
  - `test/fixtures/build/parity.json` refreshed via `npm run parity:update --
    --baseline="0.9.0 release tree at 2b57000 with version literal 0.9.0; S28
    pre-tag hardening re-baseline to measured S28 bundles with standard +2%
    ceilings; S28 29.5 linear rootPattern re-baseline; S28 29.7 source maps
    excluded from tarball"`: diff is **only** the `baseline` label and removal
    of `dist/cli.js.map`, `dist/compat/cucumber-html-reporter.js.map` and
    `dist/index.js.map` from `tarballEntries` (100 -> 97). `distEntries` stays
    81, `declarationCount` 74, declaration manifest SHA-256
    `bb66aef79039bb00829adeb67e655975e6c2942af1a240790f55ad2fcfcbc299`,
    all 74 declaration hashes, `publicDeclarationHashes`, `EXPECTED_JS_BUNDLES`,
    `EXPECTED_SOURCE_MAPS`, bundles `dist/cli.js` 495,084 B / ceiling 504,985 B
    and `dist/index.js` 421,271 B / ceiling 429,696 B (compat 18,696/300 B) and
    `report.sha256`
    `79bfda0bd1def37c2f3b8cda77d19427984c3c5d1ec467024302a80060dd9385` are
    byte-identical. Pre-amend `14d3c15` differed only by a non-packed
    `update-build-parity.mjs` variable rename fixing `no-shadow`; amended
    Commit 1 tarball and all pins are identical.
- Zero runtime/build delta vs `824de74`: `git diff 824de74..9b7a709 -- src
  package-lock.json` is empty; local `npm run build` and the clean export build
  have all **81/81 `dist/` files SHA-256 identical** (`dist/cli.js` 495,084 B
  SHA-256 `cc93ab9ff2cd63ed68242fab2d1ad7b21fd2479ee3868a82132c49e139817819`,
  `dist/index.js` 421,271 B SHA-256
  `35ee5296902fb771ea3015c86c0698cc4ae85c18db8a7a88f05bff5312fbbbcc`),
  all three maps still built with unchanged `//# sourceMappingURL=...` comments
  (e.g. `//# sourceMappingURL=cli.js.map`), declaration manifest `bb66aef7…`
  and report hash `79bfda0b…` unchanged.
- Exact packs from clean `git archive 9b7a709` export (Node v26.15.1):
  release-pinned **npm 12.2.3** (`%TEMP%\tolkira-s20-npm12`) and **host npm
  10.8.2** both produce byte-identical `tolkira-0.9.0.tgz`: **416,590 B**
  (~416.6 kB; unpacked 1,472,477 B), **97 entries** (`19` non-`dist/` + `78`
  `dist/`: 74 declarations + 4 runtime bundles, **0 `.map`**, `package.json`
  present), SHA-256
  `149aacca47d33a59fc1464ed3e6a82fdfb86f07de5f3cc3eb37563b60063908e`
  (pack files in `%TEMP%\tolkira-s28-slim-pack12` and
  `%TEMP%\tolkira-s28-slim-pack10`, not committed). Reduction: 100 -> 97
  entries, 884,259 B -> 416,590 B (~53% smaller than S28; ~43% smaller than
  0.8.0's 736,314 B).
- `npm run package:check` on the final clean tree: exit 0 — **97 entries**,
  publint `--strict` and attw pass, tarball **416,590 B**, SHA-256
  `149aacca47d33a59fc1464ed3e6a82fdfb86f07de5f3cc3eb37563b60063908e`
  (byte-identical to the export packs; Commit 2 only edits non-packed docs).
- Packed install smoke (npm 12.2.3, isolated prefix
  `%TEMP%\tolkira-s28-slim-evidence\prefix`, 17 packages installed): installed
  `tolkira` 0.9.0 with nested `markdown-it` **15.2.1**; installed CLI
  `--version` = `0.9.0` with and without `--enable-source-maps` (no missing-map
  warning); installed `node_modules/tolkira/dist/` has **78 files** (74
  declarations, 4 bundles, **0 `.map`**); full installed dist list in
  `%TEMP%\tolkira-s28-slim-evidence\installed-dist-files.json`.
- Host rows 1–5 smoke against the **installed packed tarball CLI and API** on
  the reused pinned inputs `%TEMP%\tolkira-0.8.0-host-row1`..`row5` (outputs in
  `%TEMP%\tolkira-s28-slim-evidence`, not committed; adapted packed evidence
  harness `verify.mjs`, **0 failed checks**): all 7 variants exited 0 with
  **byte-identical HTML and `--json` summaries** to S20-C and S28 built runs
  and summaries deep-equal to the 0.8.0 references — row 1 story 99,715 B /
  3,497 B and group 118,414 B / 4,446 B; row 2 legacy 81,541 B / 2,191 B and
  Messages 81,859 B / 2,191 B (summaries byte-identical); row 3 Playwright
  291,727 B / 73,582 B; row 4 Surefire 286,829 B / 44,080 B (zero-test
  Postgres XML renders no feature); row 5 Cucumber-JVM 103,948 B / 11,166 B.
  Also green on the installed package: row 1 compat shim CJS + ESM (story
  100,299 B / group 118,883 B / sidecar 21,579 B byte-identical to S20-C and
  JSON-deep-equal to the old reporter sidecar apart from one trailing LF),
  `markdown-it` 15.2.1 description safety checks, `--fail-on failed` (exit 3 on
  failing rows, 0 on non-matching with HTML/summary unchanged), `--details
  --manifest` and `--ci generic` smokes. Limitations: host suites, Maven and
  Docker were not re-invoked (pinned native captures reused); no separate
  packed browser/PDF/email matrix was re-run because runtime `dist/` bytes are
  unchanged and the full local browser gate ran green on all three engines.
- Full local gate on the final tree (Windows, Node v26.15.1, host npm 10.8.2):
  - Targeted Red files: `test/package-manifest.test.ts`,
    `test/build-parity.test.ts`, `test/compat-cjs.test.ts`,
    `test/display-uri-hardening-s9.test.ts`, `test/package-pdf.test.ts` =
    **5 files, 420 passed / 0 failed**.
  - `npm run check`: exit 0 — i18n 24/24, assets unchanged, typecheck, oxlint,
    knip (only the 2 pre-existing configuration hints), format:check, build,
    coverage **196 test files, 4,157 passed / 64 skipped (4,221)**; statements
    96.5% (6,680/6,922), branches 92% (5,603/6,090), functions 97.34%
    (1,101/1,131), lines 97.54% (5,962/6,112).
  - `npm run test:e2e`: exit 0 — **721 passed / 20 skipped / 0 failed**
    (2.8 min, Chromium/Firefox/WebKit on Windows).
  - `npm run package:check`: exit 0 — **97 entries** (details above).
  - `npm audit --audit-level=high`: exit 0 — `found 0 vulnerabilities`.
  - `npx openspec validate ci-gate-agent-model --strict`: valid, exit 0, zero
    warnings; `npm run hygiene`: ok.
- **29.6/29.7 reviews pending (coordinator runs blind reviews before push).**
  No tag, stage, publish, push or `gh` mutation was performed by this
  implementer.

---

## Final release and task 21.5 live verification (2026-12-24 — PASS)

Supersedes the pre-review pending note above ("29.6/29.7 reviews pending"):
reviews, push, release and post-approval verification are now complete.

- **29.6/29.7 reviews (all PASS):** blind SCR, CR and PCA PASS on
  `9b7a709`/`9b16a8b`, and DAR PASS after the reconciliation fixer commit
  `045cf60` (`docs(s28): reconcile final 29.5 bundle sizes and task refs
  (#38)`); combined review PASS across `9b7a709`/`9b16a8b`/`045cf60`.
- **Post-push pre-tag CI and alerts:** CI run `51490234198` on `045cf60`
  finished **all 9 jobs `success`**, including executed `e2e-macos`
  (`602 s`); CodeQL run `51490234203` `success`. Read-only alert checks:
  **0 open CodeQL alerts**, **0 secret-scanning alerts**, **0 open
  Dependabot alerts** (the 10 expected Scorecard alerts stay documented).
- **Tag (not moved or recreated):** annotated tag `v0.9.0` (tag object
  `a0e0f819251c93138cfdc6fe4827f6fe14f7cdcd`) on commit
  `045cf601ae330984a7d1301d047f3d99b291ca12` (`045cf60`), cut after the
  maintainer's explicit per-version approval of 0.9.0.
- **Release workflow run `51494298067`:** attempt 1 `gate-macos` was
  cancelled due to GitHub runner capacity only. Attempt 2 (rerun failed
  jobs) finished with `gate-linux`, `gate-macos`, `package`, `attest` and
  `publish` all **`success`**. `publish` has `needs: [package, attest]`,
  the maintainer approved the `release` environment, and `npm stage publish`
  signed provenance into the Sigstore transparency log at
  `logIndex=4577932721`.
- **npm staged publish and registry verification:** staged with ID
  `1b625e5e-fbab-4bc6-9505-ccf124eb0b8d`, approved by the maintainer with
  2FA. `npm view tolkira version` = `0.9.0` and `dist-tags` report
  `latest: 0.9.0`. The registry tarball from `npm pack tolkira@0.9.0` is
  **416,596 B** and **byte-identical** to the CI `package` job tarball:
  SHA-256
  `3272bd096d9971e7f05a62847aa24ed3e2b68b5dbe17dc6d079b695e2f39fa72`,
  shasum `4ecb4e0658f8ca0516182de891e86dbabbf77d2d`, integrity
  `sha512-yT0Wkp3NzLFbQiX4HehFuDhp1JXPzwbwGCiL31ImhejIXV2buEpXWbxqFEjELWJiDx5vEiiZ/8RmMSUJsdReAw==`,
  **97 files**, **0 `.map`**. The 6 B difference from the 416,590 B S28
  candidate tarball comes from packed documentation byte updates
  (including `docs/AGENT-INTERFACE.md`) committed between the candidate
  pack and the tagged release commit.
- **GitHub Release `v0.9.0`**
  (`https://github.com/Silasoa/tolkira/releases/tag/v0.9.0`, release ID
  `496197445`): created manually as a **draft**, all **5 assets** attached
  and SHA-verified against CI downloads **before** publish —
  `tolkira-0.9.0.tgz` (416,596 B), `tolkira-0.9.0.sha256` (84 B),
  `tolkira-sbom.cdx.json` (15,018 B), `tolkira-0.9.0.tgz.sigstore.json`
  (10,349 B) and `tolkira-sbom.cdx.json.sigstore.json` (10,400 B) — then
  published: `draft: false`, `prerelease: false`, `/releases/latest`
  returns `v0.9.0` (`make_latest` latest), and read-back reports
  **`isImmutable: true`** (immutable-release enforcement confirmed live
  on the first release published after enablement). Release body is short
  user-facing (~190 words with 4 highlights + Breaking migration note +
  CHANGELOG link).
- **Task 21.5 live `gh attestation verify` — PASS:** verified on the
  downloaded GitHub Release assets both **online** (GitHub attestation
  API) and **offline** (`--bundle` using the attached `.sigstore.json`
  bundles) for **both** `tolkira-0.9.0.tgz` and `tolkira-sbom.cdx.json`:
  1 attestation verified per asset per mode, SLSA v1 predicate
  `https://slsa.dev/provenance/v1`. Local asset mirror kept in temp for
  reference (not committed).
- **Meta-issue #38:** updated with the verification comment and **closed**
  on GitHub.
