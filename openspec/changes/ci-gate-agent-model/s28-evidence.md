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

## Honest review and release status

- Reviews are **pending**: SCR, CR, DAR, STR, SEC and PCA are run by the
  coordinator next (task 29.4); no PASS is claimed here. No GitHub mutation was
  done; `origin/main` remains `726faed` and local commits are unpushed.
- Task 29.4 (full gate re-check, blind reviews, push/CI, coordinator `gh`
  update of #38) remains open.
- Task 21.5 and any 0.9.0 tag/stage/publish still require explicit
  per-version user approval; none was requested or performed.
