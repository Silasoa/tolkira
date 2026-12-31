# Evidence — opt-in-path-redaction (B-068)

## Task 0.1 — PIR + DXR spec gate (2026-12-28)

All 8 0.10.0 contracts were reviewed on 2026-12-28; the fixer applied the
blockers and the blind re-review returned **PASS 8/8** (no blockers).

- **PIR (Parity & Vision) — PASS after fixes.** Initial blocker: stale
  hardcoded report/asset baseline literals after sibling report changes.
  Resolved by measured pre-change baseline wording at implementation start
  (after `email-metadata`); 0.9.2 literals are historical/indicative only.
  Non-blocking verified notes: `src/display-path.ts` 1,118-line cap;
  `displayUri` UNC/WSL outputs match model tests; options inheritance and the
  stream constructor exist; the summary carries producer text in
  `steps[].message`; the manifest carries no producer messages; base64 text
  bodies are decoded; CI/email paths exist; no peer formatter offers free-text
  path redaction; slash-led >=2-segment tokens are treated as path shape
  (documented trade-off); secrets, OCR, `~/`, single-backslash and URLs are out
  of scope.
- **DXR (Developer Experience & Integration) — PASS after fixes.** Initial
  blockers: (a) adding files under `test/fixtures/` breaks governance's
  172-fixture pin / AGENTS freeze — fixed by inline or temporary-directory
  synthetic inputs; `test/fixtures/build/parity.json` is the only intentional
  edit under `test/fixtures/`, in task 4.1; (b) hardcoded 0.9.2 report/CSS/client
  pins collide with report-byte changes — fixed by the measured pre-change
  baseline at implementation start after `email-metadata` and the landing order
  before report-byte changes. Non-blocking: concrete parity `--baseline=`
  command added; `src/run.ts` positional summarizer parameter note added.

Validation at baseline HEAD `a5f5e43`:

- `openspec validate opt-in-path-redaction --strict`: exit 0,
  `Change 'opt-in-path-redaction' is valid`, **zero warnings**.
- `openspec validate --specs`: exit 0, `Totals: 10 passed, 0 failed`
  (10 items); only the 16 pre-existing >500-character long-requirement warnings
  in unchanged main specs remain (cli-api 3, compatibility 1, input-formats 3,
  report-rendering 9); none is introduced by this change.

No GitHub tracking issue exists or was opened; this change is tracked locally
by backlog item B-068 and this OpenSpec change. If an issue is opened later it
needs the usual IR review first.

## Task 0.2 — Maintainer approval (2026-12-28)

OpenChamber user card **`spec-approval-010`** on **2026-12-28**: the maintainer
picked **"Alle 8 Specs freigeben (Empfohlen)"**, covering this contract:

- opt-in CLI `--redact-paths`, API `RenderReportOptions.redactPaths` (inherited
  by file/summary options and accepted by `CucumberHtmlStream`) and
  `EmailOptions.redactPaths`;
- default stays raw and byte-identical; opt-in presentation-boundary leaf
  `src/report/redact-text.ts` reusing `displayUri` rules with the
  `[redacted-path]` empty-display fallback;
- exact report, summary, CI/index and email surfaces and the out-of-scope list
  (secrets, OCR/media, relative paths, URLs, `~/`, single-backslash root paths,
  percent-encoded prose markers);
- no new runtime or dev dependency; measured pre-change baseline pins; no new
  files under `test/fixtures/` (inline or temporary-directory synthetic inputs);
- no tracking GitHub issue opened (task 0.1 requires IR first if one is opened).

Approval status: **APPROVED (2026-12-28)**. It precedes any production commit:
baseline HEAD `a5f5e43` has no `opt-in-path-redaction` implementation commit
(`git log --all --grep=opt-in-path-redaction --grep=B-068 --oneline` returned
no commits), and no production code, docs, workflows or package files were
changed in this Red slice. Package stays at the measured pre-change version
`0.9.2`; no version bump.

## Measured pre-change baseline (HEAD `a5f5e43`, 2026-12-31)

Baseline tree: branch `main`, HEAD
`a5f5e43dde558701c349dab94a45521773a6b045` (`docs(email): record review
evidence, CI results and finalize #48`). `git status --short` showed only the
untracked sibling change folders; `git diff --exit-code -- src scripts test
.github package.json package-lock.json` exited 0 before any test edit. Host:
Windows `win32`/x64, Node `v26.15.1`, npm `12.2.3`. Gitignored `dist/` is
present (89 files); all 82 declaration hashes in
`test/fixtures/build/parity.json` verified against the baseline build (**0
mismatches**).

### Build parity fixture (`test/fixtures/build/parity.json`)

| Field | Baseline value |
| --- | --- |
| `baseline` | `0.10.0 email metadata over 0.9.2 on 0.9.0 release baseline 2b57000` |
| `report.fixture` / `title` | `test/fixtures/legacy/happy.json` / `Characterization` |
| `report.sha256` | `b4418979791fc19d392a0ee82e025f9e0d73b98dbf8adf8a89d1bf0b9cc204ad` |
| Built CLI report size | 96,428 B (measured via `dist/cli.js`; hash matches `report.sha256`) |
| `declarationCount` | 82 |
| `declarationManifest.sha256` | `823551d0ec692bda3588f41442eb7a1d7b89046199e2087c7a5b45df36b5fcf9` |
| `distEntries` | 89 |
| `tarballEntries` | 105 |
| `publicDeclarationHashes['dist/index.d.ts']` | `1a222efaa19b32559f98f3431dd4faccaaca251e91d3578c057034e7066c6d0d` |
| `publicDeclarationHashes['dist/compat/cucumber-html-reporter.d.ts']` | `cfc766937702a216ea5b566f73b3c5704a804b3ed2ff8f3091220d48bf43c723` |
| `publicDeclarationHashes['dist/compat/cucumber-html-reporter.d.cts']` | `eaf9f492d13e945e54972cedb884b6f757ee8a9edeebb70045afd27f4426f4bd` |
| `bundles['dist/cli.js']` preChange / ceiling | 495,783 / 505,698 B |
| `bundles['dist/index.js']` preChange / ceiling | 422,955 / 431,414 B |
| `bundles['dist/compat/cucumber-html-reporter.js']` preChange / ceiling | 18,761 / 19,136 B |
| `bundles['dist/compat/cucumber-html-reporter.cjs']` preChange / ceiling | 300 / 306 B |

### Built CLI baseline (`node dist/cli.js ...`)

| Command | Exit | Bytes | SHA-256 |
| --- | ---: | ---: | --- |
| `--help` | 0 | 3,558 | `6e563ca301c96d0fe637619f7d0449e160bace6a4aac784763651e0c806fbcff` |
| `--capabilities` | 0 | 1,463 | `7ae63b079e930379dd55f8b815b80d755988a1a2674ad64e2dc35f5b7f3e8071` |
| `--version` | 0 | 6 | `f34248c2449a022d41c918d1e995ad85859a1e9f0e6f89d0af23ae4a55519f71` |
| bare usage (stderr) | 2 | 3,558 | `6e563ca301c96d0fe637619f7d0449e160bace6a4aac784763651e0c806fbcff` |

### Assets and default email pins

| Item | Baseline value |
| --- | --- |
| `CLIENT_SCRIPT` | 17,492 B / `68d10a207e1b519218acc68fcdc3234e4049cabaa4ae333872d3982451c45604` (budget 17,500 B) |
| `REPORT_CSS` | 46,074 B / `45e9071847cc5be5ada5ed7cf61b1623bb39ea8a5cbf7732ba9827f9cc25c492` |
| Default email S15 (`screenshot.ndjson`, title `S15 default`, reportName `report.html`, accent `#1b5e20`, now `2026-11-20T09:30:00.000Z`) | 4,945 B / `1a9290eb7075c073a766cacc5812b5069b79f4296ddb5fce41863c794c08dba5` |
| Default email S16 (`email-errors-s16.json`, title `Email errors`, now `2026-11-20T09:30:00.000Z`) | 6,274 B / `74fb89bbf30a79ee9c399c58260d13dfa5cbb881253ad9eff8ad4ef7def80f0e` |
| Default email S15 eight-failure summary (same S15 options) | 6,253 B / `b73186e48138c2150ef154a1fa00e85bbe5ec60f309c8af825f3425ee5b720bb` (`b73186e4…` pinned by `test/email/email-limit-s15.test.ts`, green in the baseline suite run) |

### Synthetic Red-slice default baselines (measured at HEAD; synthetic input inline/temp only)

| Case | Bytes | SHA-256 |
| --- | ---: | --- |
| Synthetic report HTML (`Redaction synthetic`) | 80,790 | `7bd74f61c0dd365ea1996b1bd3cbf289556ed23ae4203adddceec450da28102e` |
| Synthetic summary JSON (`JSON.stringify(summary, null, 2) + '\n'`) | 1,373 | `3efe28eda13544630bc5f46c7845eafb57228381447b908a89fa543cfed2b626` |
| Synthetic CI github | 212 | `5a4d30087c653c468df2b4dbaa5b8c2d8907e2c4f3886d4be5e1a035fb40d4a3` |
| Synthetic CI azure | 226 | `578d237c85265dd2197de8e1dd9361fd9bf58b07c1a9308f3a7336aa6c8aa2d6` |
| Synthetic CI generic | 206 | `bbcd0ce77a1e38c14696b6ff0ec3aa9288d7d7466f2011c7710c9b546a7b7cc0` |
| Synthetic CI markdown (`Redaction synthetic`) | 539 | `b38e89ad9a2ca1c4a669f440eed2bf6687de089a4104e705af1c7c253083c58b` |
| Synthetic email default | 4,771 | `0273cddf975369eb4b3106112d9d248031b942c377bd8ca4676ee49e5a3fe704` |
| Synthetic email default with `includeErrors: true` | 4,940 | `d6920f2b5cb0ab79ca4e0ace51926f9809eebd3ce06d1af657a78c2f23a744d3` |
| Synthetic manifest (`run.json`, no artifacts) | 795 | `30edbc96a1d80d5ec5fff26c7266dc8b10e257b5a3194dce5de40e1b3347cdc2` |
| Synthetic history (title `Redaction synthetic`, fixed `2026-11-20T09:30:00.000Z`) | 854 | `0c58479bd2fdf4dbbbda93ef514a575aa483de1faba7e7598aac042382ecaa44` |
| Synthetic CLI index (`report.html`, `ci.md`, title `Redaction synthetic`) | 621 | `4b2764395dde4d4ab0c41c63c134fd1323e14f06cb5738e20c170b7b3a2b5874` |

Synthetic attachment fixture baseline: **8 attachments, 461 bytes** (7 text/
HTML/log/JSON/uri-list/CSV/base64-text attachments + 1 PNG). Synthetic step
messages include the hook pseudo-step (`HOOK_MESSAGE`) and clicked step
(`STEP_MESSAGE`); CI failure selection uses the hook pseudo-step (the first
error-status message), while the JSON summary and report model carry both.

## Tasks 1.1–1.4 — TDD-Red tests (2026-12-31)

No production code, catalog, generated asset, CLI help, documentation, workflow
or package file was changed. Only test files and this change folder's
evidence/task records were written; nothing was committed. No files were added
under `test/fixtures/**` and no fixture input was edited (172-fixture pin
preserved). No root-level test files were added (helpers in `test/helpers/`,
tests in domain subfolders).

### Files created (historical TDD-Red snapshot, 2026-12-31)

The Red snapshot recorded 10 files / 141 tests below. `test/report/redact-text.test.ts`
was **452 physical lines / 88 tests at Red**; the committed implementation
baseline (`4b3794d`) had **465 physical lines / 90 tests** because the
implementer added 13 lines for two edge tests. The fixer pass later changed that
file to **611 physical lines / 99 tests** and removed the thin dynamic-loader
helper; see the fixer section below.

| File | Physical lines | Tests | Purpose |
| --- | ---: | ---: | --- |
| `test/helpers/redact-fixtures.ts` | 399 | — | Inline synthetic Messages builder, raw/redacted text and attachment constants (no fixture files); unchanged by the fixer pass |
| `test/helpers/redact-text-module.ts` (removed by fixer) | 13 | — | Dynamic loader for the not-yet-existing `src/report/redact-text.ts` leaf; converted to a static import in 2.x and deleted in the fixer pass (tests import the leaf directly) |
| `test/report/redact-text.test.ts` | 452 (Red) | 88 | Token forms, boundary/extent, quotes/spaces, sentinel, unchanged inputs, trade-offs, idempotence/determinism, bounded fast-check properties, ReDoS/linear bounds, inline before/after table |
| `test/report/redact-paths-report.test.ts` | 403 | 8 | Default report raw + baseline pin, visible step/hook/run-hook/earlier text, `data-search`, all text attachment bodies/copy sources, attachment accounting, static/no-JS, model boundary/raw envelopes, asset pins |
| `test/report/redact-paths-playwright.test.ts` | 135 | 3 | Default Playwright error scrub unchanged, opt-in stdout/stderr redaction, attachment counts/bytes/names/media |
| `test/report/redact-paths-api.test.ts` | 244 | 5 | Option declarations, non-boolean validation before read/stream/email, `generateReport`/`renderReport`/`summarizeReport` parity, stream equals `renderReport`, unchanged runtime exports |
| `test/summary/redact-paths-summary.test.ts` | 260 | 6 | Summary `steps[].message` incl. hook pseudo-step, schema-2/key order, non-path parity, idempotence, default summary pin, manifest/history unchanged pins |
| `test/ci/redact-paths-ci.test.ts` | 241 | 4 | GitHub/Azure/generic/Markdown redaction, default CI pins, CLI `--ci`/`--ci-out`, `--index` body/links + default index pin |
| `test/email/redact-paths-email.test.ts` | 299 | 6 | `includeErrors` + `redactPaths`, default unredacted pins, existing default pins, invalid option throw, idempotence, redact-before-cap |
| `test/cli/redact-paths-cli.test.ts` | 454 | 7 | Flag plan/absence/output rule, every output surface (incl. mocked PDF source HTML), value forms, capabilities rejection/pins, help line/precedence, manifest/history/snippet-free email bytes |
| `test/compat/redact-paths-compat.test.ts` | 111 | 2 | Compat warning/ignored default bytes, unchanged option interface |
| `test/docs/redact-paths-docs.test.ts` | 252 | 12 | Docs/pin statements in all 12 required files (`SECURITY.md`, `LIMITATIONS.md`, `AGENT-INTERFACE.md`, `EMAIL.md`, `CI.md`, `README.md`, `BACKLOG.md`, `CHANGELOG.md`, `PLAYWRIGHT-JSON.md`, `ARCHITECTURE.md`, `AGENT-SNIPPET.md`, `llms.txt`) |

All files are under the unit soft 800 / hard 1,200 and helper soft 400 / hard
600 thresholds.

### Red run summary

See `red-run-redact-text.md` (task 1.1, 88 tests: 1 passed / 87 failed) and
`red-run.md` (tasks 1.2–1.4, 53 tests: 12 passed / 41 failed). Combined:
**10 files, 141 tests: 13 passed, 128 failed, 0 skipped** (expected missing
behavior/module; no setup or type errors). Passing tests are default-off /
default-baseline guards and existing-behavior guards (compat notice, runtime
export list, default report/summary/CI/email/manifest/history/index/Playwright
scrub, asset pins, table digest).

### Static checks

- `npx tsc --noEmit`: exit 0 (Red tree typechecks; missing option types are
  reached through cast helpers, and the missing leaf uses a dynamic loader).
- `npm run lint`: exit 0 (`oxlint --type-aware --max-warnings=0 .`).
- `npx oxfmt --check` on all 12 new files: exit 0.
- `git diff --check`: exit 0 (no tracked-file whitespace errors).
- Existing related suites (167 files: `test/email test/cli test/docs
  test/summary test/report test/render test/ci test/compat test/tooling`,
  excluding the new Red files): exit 0, **167 files, 3,394 passed, 41 skipped**
  (existing baseline skips); `npm run i18n:check` exit 0 (24 passed). No
  existing suite was broken by the additions.

## Tasks 2.1–2.3 — Implementation GREEN slice (2026-12-31)

Implemented tasks 2.1 (shared internal redaction leaf), 2.2 (model/summary
presentation plumbing and validation), and 2.3 (CLI flag, email option/help)
only. Tasks 3.x (docs), 4.1 (parity/help re-pin), 4.2 (e2e), 5.x and 6.x were
not started; docs and `--help` pin rows intentionally remain Red.

### Files added / edited

- Added `src/report/redact-text.ts` (276 physical lines, below the src 600/900
  thresholds): `redactTextPaths(text)` linear single-pass scanner using
  `displayUri` from `src/display-path.ts` and `REDACTED_PATH_TOKEN =
  '[redacted-path]'`; not exported from `src/index.ts`; no root file.
  `src/display-path.ts` stays untouched at 1,118 physical lines.
- Plumbing: `src/options.ts` (`RenderReportOptions.redactPaths`,
  `renderOptions`), `src/render/types.ts` (`RenderOptions.redactPaths`),
  `src/index.ts` (`prepare` non-boolean validation before input reads and
  `summarizeReport` forwarding), `src/run.ts` (`loadRun` trailing
  `redactPaths = false`; `summarizeRunFromResolved` /
  `summarizeReportFromResolved` optional trailing `redactPaths = false`; all
  existing callers unchanged), `src/loaded-run.ts`
  (`LoadedRunFacts.redactPaths`, summary branch), `src/summary.ts`
  (`SummarizeIndexOptions.redactPaths`, step and hook message redaction after
  `stripAnsi`), `src/report/model.ts` (optional 4th `buildReportModel`
  parameter; step/hook/run-hook/earlier-attempt messages and text attachment
  bodies redacted, base64 text decoded first; raw envelopes, bytes, counts,
  names and media unchanged), `src/render/chunks.ts`
  (`viewOptions.redactPaths === true`), `src/stream.ts` (constructor
  validation and facts/summary coherence).
- CLI/email: `src/cli/args.ts` (`--redact-paths` boolean),
  `src/cli/options.ts`, `src/cli/plan.ts`,
  `src/cli/execute.ts` (forwarded to generate options, summary-only
  `summarizeRunFromResolved` and email options), `src/cli.ts` (one usage line
  per design D6), `src/email.ts` (`EmailOptions.redactPaths`,
  `Invalid redactPaths: use true or false.`, redaction after sanitize/collapse
  and before the 200-code-point cap). `--capabilities` and the compat shim are
  unchanged.
- Test adjustments (no Red assertions weakened or removed): added two
  implementation edge tests to `test/report/redact-text.test.ts` (space
  continuation stops before a separate path token; prose delimiter `=` splits
  tokens and stays idempotent) — 465 lines / 90 tests total (13 lines over the
  452-line Red file). Updated `test/helpers/redact-text-module.ts` to a static
  import (same async `loadRedactText()` interface, satisfies knip) and removed
  unused `export` keywords from two internal-only symbols in
  `test/helpers/redact-fixtures.ts` (knip dead-code check; no behavior change).
  Historical note: the original `=` delimiter test was wrong per spec §D3 and
  was corrected in the fixer pass; see the fixer section below.

### Scanner edge decisions recorded during implementation

- Space continuation does not absorb a following non-space run that already
  starts a path literal (`/...`, `\\...`, `X:\`/`X:/`, `file:/`/`file:\`), so
  adjacent path tokens separated by a space stay separate tokens (pinned by
  the many-token test and the added regression test).
- ASCII prose delimiters `=` and `+` terminate unquoted candidates (as the
  design's prose-delimiter list intends); this keeps composite inputs such as
  `/home/<user>/proj/file.js=/home/<user>/proj/file.js` idempotent (Red bounded
  fast-check property) and is pinned by the added test.
- Linear single pass, no regular expressions in the scanner; quoted extent
  bounded by the next control/line break/end; rejected candidates skipped as a
  whole; no rescan of replacement output; 460k-char prose, 5,000 tokens and
  malformed-marker/quoted inputs finish well inside the 4 s test bound.

### GREEN test results

Focused non-doc Red suites (exit 0): **9 files, 131 tests: 131 passed, 0
failed, 0 skipped**.

| Suite | Passed | Failed |
| --- | ---: | ---: |
| `test/report/redact-text.test.ts` | 90 | 0 |
| `test/report/redact-paths-report.test.ts` | 8 | 0 |
| `test/report/redact-paths-playwright.test.ts` | 3 | 0 |
| `test/report/redact-paths-api.test.ts` | 5 | 0 |
| `test/summary/redact-paths-summary.test.ts` | 6 | 0 |
| `test/ci/redact-paths-ci.test.ts` | 4 | 0 |
| `test/email/redact-paths-email.test.ts` | 6 | 0 |
| `test/cli/redact-paths-cli.test.ts` | 7 | 0 |
| `test/compat/redact-paths-compat.test.ts` | 2 | 0 |

- `test/docs/redact-paths-docs.test.ts`: **12 failed** as expected (docs not
  edited in this slice; task 3.x).
- Related existing suites (`npx vitest run test/report test/render
  test/summary test/ci test/email test/cli test/compat`): **138 files: 137
  passed, 1 failed; 2,938 passed, 38 skipped, 1 failed (2,977 total)**. The
  only failure is the intentional `test/cli/cli-equivalence.test.ts` built-CLI
  `--help` byte pin (expected 3,558, received 3,678 = +120 B for the new help
  line); bare usage shares the same pin. Help/bare usage re-pin stays in task
  4.1; no pin was edited here.
- Default output and asset pins stayed equal to the measured pre-change
  baseline in the passing suites: synthetic report 80,790 B /
  `7bd74f61…`, summary 1,373 B / `3efe28ed…`, CI github/azure/generic/markdown,
  email 4,771 B / `0273cddf…` and errors 4,940 B / `d6920f2b…`, manifest 795 B
  / `30edbc96…`, history 854 B / `0c58479b…`, index 621 B / `4b276439…`,
  `CLIENT_SCRIPT` 17,492 B / `68d10a20…`, `REPORT_CSS` 46,074 B /
  `45e90718…`, and the S15/S16 email pins. `false` and `undefined` option
  values produce bytes equal to the default.

### Static and hygiene checks

- `npx tsc --noEmit`: exit 0.
- `npm run lint`: exit 0.
- `npm run lint:dead` (knip): exit 0 (only the two pre-existing configuration
  hints for `publint` and the compat entry pattern).
- `npx oxfmt --check` on all changed source/test files: exit 0.
- `npm run hygiene`: exit 0 (`hygiene: ok`, ratchet ok; 1,298 tracked files,
  1,048 commits).
- `git diff -- src/display-path.ts src/render/report-client.ts
  src/render/styles.ts src/render/client-bundle.ts src/i18n/catalogs.ts`:
  empty; `git diff --check`: empty.
- No new dependency, no version bump, no docs/parity/fixture edits, no
  tag/stage/publish/archive.

## Tasks 3.1–3.2 and 4.1 — Docs, help and build-parity re-pin (historical snapshot, 2026-12-31)

This section records the implementation-time snapshot before the task 5.2
fixer pass; bundle sizes and manifest hashes below were superseded by the
fixer's measured re-pin (see final section). Tasks 3.1, 3.2 and 4.1 completed; 4.2 (e2e), 5.x (host/perf/review) and 6.1
(final gate) remain open. No model names, version bump, dependency, tag/stage/
publish/archive or fixture input change.

### Docs edited (3.1 + 3.2)

- 3.1 user/security: `SECURITY.md`, `docs/LIMITATIONS.md`, `docs/EMAIL.md`,
  `docs/CI.md`, `docs/PLAYWRIGHT-JSON.md`, `README.md`, `docs/CHANGELOG.md`
  (0.10.0 `[Unreleased]` Added + Security entry), `docs/BACKLOG.md` (B-068
  marked resolved with `opt-in-path-redaction` link, default/evidence/limit
  statement and trigger; B-099 and other rows intact).
- 3.2 agent/architecture: `docs/AGENT-INTERFACE.md` (options table/API
  type/CLI/email/CI/help/defaults, capabilities modifier rule and
  `--capabilities --redact-paths` rejection; capabilities example byte-
  identical), `docs/AGENT-SNIPPET.md`, `llms.txt`, `docs/ARCHITECTURE.md`
  (display-path and summary/model/email/CI flow, new
  `src/report/redact-text.ts` internal leaf, updated model/summary line
  counts), `docs/PRODUCT.md`, `DESIGN.md` (opt-in evidence/privacy note,
  snippet opt-in, measured bundle sizes), `docs/COMPATIBILITY.md` (compat shim
  ignores unknown `redactPaths`), `docs/I18N.md` (locale-independent,
  `[redacted-path]` untranslated, no new keys).
- Stale claims removed (`Text the producer wrote is not redacted`, `Messages
  are not redacted`, `no redaction mode`, `Producer payload in reports | Not
  redacted`); existing pinned sentences required by S6/S9/S15/S16/S19/S28 docs
  tests were retained, and `test/docs/redact-paths-docs.test.ts` needed no
  assertion change (all 12 pins green). No new catalog keys: `npm run
  i18n:check` 1 file / 24 passed; generated assets stayed `styles.ts` 46,074 B,
  `client-bundle.ts` 17,492 B / `68d10a20…`, 232 keys / 2 locales.

### Measured baseline and intentional re-pins (4.1)

- Built default outputs: `dist/cli.js` on `test/fixtures/legacy/happy.json`
  `--title Characterization --out` produced **96,428 B**, SHA-256
  `b4418979791fc19d392a0ee82e025f9e0d73b98dbf8adf8a89d1bf0b9cc204ad` = measured
  pre-change baseline, unchanged.
- `--help` stdout and bare-usage stderr: **3,678 B**,
  SHA-256 `1e5776a8ec2c90a1210eb31ef4bba1f9810603102120a3ac0a892fba9ecb9363`
  (+120 B for the D6 help line); re-pinned in `test/cli/cli-equivalence.test.ts`
  (only the `--help` and bare-usage rows). `--version` stayed 6 B
  `f34248c2…`; `--capabilities` stayed **1,463 B**
  `7ae63b079e930379dd55f8b815b80d755988a1a2674ad64e2dc35f5b7f3e8071`
  (not re-pinned; schema-1 unchanged, `--capabilities --redact-paths` rejected by
  the Red CLI suite).
- Default report/JSON/CI/email/PDF/history/manifest/index bytes, report
  `b4418979…`, characterization/golden/chunk hashes, `CLIENT_SCRIPT`
  17,492 B / `68d10a20…`, `REPORT_CSS` 46,074 B / `45e90718…`, locale catalogs
  and capability output all equal the measured pre-change baseline and were
  **not** re-pinned. `test/render/render-characterization.test.ts`,
  `test/tooling/report-surfaces.test.ts`, `test/cli/capabilities.test.ts`,
  `test/cli/cli-attachment-roots.test.ts`, `test/docs/pdf-format-docs-s17.test.ts`,
  `test/docs/pdf-header-docs-s18.test.ts`,
  `test/docs/agent-interface-docs.test.ts` and the Red baseline pins passed.
- Build parity (`npm run parity:update -- "--baseline=opt-in path redaction
  over email metadata on 0.9.2 release on 0.9.0 baseline 2b57000"` run through
  npm; baseline string keeps `2b57000`/`0.9.0`):
  - counts measured baseline **82 declarations / 89 dist entries / 105 tarball
    entries** → **83 / 90 / 106**; the one new entry is
    `dist/report/redact-text.d.ts` (one new declaration, one new dist entry, one
    new tarball entry).
  - changed declaration hashes (11, including the new one):
    `dist/cli/args.d.ts`, `dist/cli/options.d.ts`, `dist/cli/plan.d.ts`,
    `dist/email.d.ts`, `dist/loaded-run.d.ts`, `dist/options.d.ts`,
    `dist/render/types.d.ts`, `dist/report/model.d.ts`,
    `dist/report/redact-text.d.ts` (new), `dist/run.d.ts`,
    `dist/summary.d.ts`; `dist/display-path.d.ts` stayed `24047463…`.
  - `dist/index.d.ts` stayed `1a222efaa19b32559f98f3431dd4faccaaca251e91d3578c057034e7066c6d0d`;
    all three `publicDeclarationHashes` and `dist/compat/*` declarations stayed
    unchanged; `test/tooling/report-surfaces.test.ts` needed no edit.
  - declaration manifest SHA-256 `823551d0ec692bda3588f41442eb7a1d7b89046199e2087c7a5b45df36b5fcf9`
    → `4c271d5b1f7c86f363c9a14ef1908b1c6618e6419dcaa487e57e33cdcf9aef32`.
  - measured bundles: `dist/cli.js` **503,378 B** (ceiling
    `floor(×1.02)` = **513,445 B**, +7,595 B over 495,783 baseline);
    `dist/index.js` **430,582 B** (ceiling **439,193 B**, +7,627 B over 422,955
    baseline); compat unchanged `dist/compat/cucumber-html-reporter.js`
    **18,761 B** / ceiling **19,136 B** and `.cjs` **300 B** / ceiling **306 B**.
    In this pre-fixer snapshot the parser/plumbing leaf grew the two consumer
    bundles by ~1.5% over the original baseline; cumulative fixer passes later
    exceeded the original +2% ceiling, explicitly approved by the maintainer on
    2026-12-31 (see final disposition below). Sizes recorded in `DESIGN.md` (no
    `docs/ARCHITECTURE.md` size pin).
  - re-pinned in `test/fixtures/build/parity.json`,
    `test/tooling/build-parity.test.ts` and
    `test/report/display-uri-hardening-s9.test.ts` (counts, manifest prefix,
    ceilings) only; `report.sha256` remained `b4418979…`; source maps, shebang
    and report entry unchanged.
- Fixtures: no new files under `test/fixtures/` and no fixture inputs edited;
  only `test/fixtures/build/parity.json` changed (172-fixture governance pin
  passed in `test/tooling/governance-rules.test.ts`).
- Earlier hygiene note (corrected in the fixer pass): an earlier summary said
  synthetic `alice` examples in all tracked markdown were normalized to `<user>`
  placeholders. That was an overstatement. The change contract, design/spec and
  evidence and several long-standing docs still carry clearly synthetic
  examples such as `alice`, `Alice Smith` and `bob`, and `npm run hygiene`
  passes; test files keep their synthetic `alice` inputs unchanged.

### Green test and gate results

- Required suites: `npx vitest run test/docs test/cli/cli-equivalence.test.ts
  test/cli/capabilities.test.ts test/cli/cli-attachment-roots.test.ts
  test/tooling/build-parity.test.ts
  test/report/display-uri-hardening-s9.test.ts
  test/tooling/report-surfaces.test.ts
  test/render/render-characterization.test.ts`: **24 files, 557 passed,
  1 skipped** (existing platform skip). `test/docs` alone: **17 files, 110
  passed** (including all 12 `redact-paths-docs` pins).
- Additional parity confirmation: `npx vitest run
  test/tooling/governance-rules.test.ts test/tooling/package-manifest.test.ts
  test/compat/compat-cjs.test.ts`: **3 files, 67 passed**.
- Non-doc Red suites (9 files): **131 passed** (unchanged from task 2 slice).
- `npm run i18n:check`: **1 file, 24 passed**.
- `npm run package:check`: exit 0; build/publint/attw pass, tarball **106
  entries**.
- `npm run hygiene`: exit 0 (`hygiene: ok`, ratchet ok; 1,320 tracked files,
  1,049 commits).
- `npx tsc --noEmit`, `npm run lint`, `npm run lint:dead`: exit 0 (knip only the
  pre-existing `publint`/compat-entry configuration hints);
  `npx oxfmt --check` on changed source/test files: exit 0.

## Tasks 4.2, 5.1 and 6.1 — Browser spec, host/perf and final gate (historical snapshot before fixer, 2026-12-31)

This section records the implementation-time snapshot before the task 5.2
fixer pass (host/perf measurements and bundle-growth figures are historical;
the fixer re-ran the full gates and re-measured bundles below). Tasks 4.2, 5.1 and 6.1 are ticked; task 5.2 was open at this historical snapshot and is
ticked in the final disposition section below. Full command output, hashes and counts are in
[`gate-evidence.md`](gate-evidence.md); host/perf details are also recorded in
`docs/DROP-IN-VALIDATION.md` (dated 2026-12-31).

- **4.2 e2e:** added `test/e2e/redact-paths.spec.ts` (363 lines, flat under
  `test/e2e/`, synthetic inline Messages fixture written to a temp dir, no new
  `test/fixtures/` files). Covers raw/redacted visible errors and attachments,
  `data-search` and search behavior (synthetic user/path query finds raw
  report, zero matches after redaction, display URI searchable), clipboard
  copy-failure and copy-log via the shared clipboard stub, static no-JS report
  with no copy controls/scripts, print output keeping redacted content visible,
  320 px/200% text layout width/overflow parity, and Chromium-only redacted PDF
  text. Focused run: **16 passed, 2 skipped** (Chromium 6, Firefox 5+1 skip,
  WebKit 5+1 skip). Full `npm run test:e2e`: **894 tests, 872 passed, 22
  skipped** (Chromium 298/0, Firefox 287/11, WebKit 287/11). No implementation
  gap found; no source/byte pin changed in this slice.
- **5.1 host/perf:** built `dist/cli.js` ran six variants from the pinned host
  rows 1–5 inputs under `%TEMP%\tolkira-0.8.0-host-row1..5` (host
  suites/Maven/Docker not re-invoked; temp evidence root
  `%TEMP%\tolkira-opt-in-path-redaction-hosts`, not committed). Default
  report/email bytes equalled the saved post-email-metadata baseline and
  installed `tolkira@0.9.2`; default JSON/CI/index/manifest/history equalled
  installed 0.9.2. With `--redact-paths`, producer path tokens dropped to zero
  in report/JSON/CI/index/`--email-errors` (default tokens: row 2 report 2→0,
  JSON/CI/index 1→0, row 2 Messages the same, row 4 report 28→0; rows 1/3/5
  0→0; row 3 default Playwright scrub unchanged); structured fields, names,
  display paths/URIs, counts, index links, manifest/history and snippet-free
  email stayed intact/byte-identical. Perf (temp uncommitted probe, Node
  v26.15.1, Windows `win32`/x64): 3.9 MB prose 27.81–33.61 ms; 100k tokens
  2.5 MB→1.3 MB 265.76–291.67 ms; 5.76 MB log 397.81–404.93 ms; 2.32 MB
  malformed 66.38–72.70 ms; 4 MB log attachment `renderReport` 620.08 ms
  redacted vs 387.10 ms default (4,397,220 B vs 6,017,268 B HTML), bounded
  memory, no backtracking regex. Bundle growth: cli 495,783→503,378 B
  (+1.53%, ceiling 513,445), index 422,955→430,582 B (+1.80%, ceiling
  439,193), compat unchanged 18,761/19,136 and 300/306. Recorded in
  `docs/DROP-IN-VALIDATION.md`.
- **6.1 final gate:** `openspec validate opt-in-path-redaction --strict` exit 0
  zero warnings; `openspec validate --specs` 10 passed / 0 failed (16
  pre-existing long-requirement warnings); `npm run hygiene` pass (ratchet ok,
  1,322 tracked files after staging, 1,050 commits); `npm run check` exit 0
  (223 files, 4,576 passed, 64 skipped, coverage lines 97.5%); `npm run
  test:e2e` 872 passed / 22 skipped; `npm run package:check` exit 0 (tarball
  106 entries). Default report `b4418979...`, client `68d10a20...` (17,492 B),
  CSS `45e90718...` (46,074 B), capabilities `7ae63b07...` (1,463 B) and
  version `f34248c2...` (6 B) match the measured baseline; only `--help` and
  bare usage (3,678 B `1e5776a8...`) plus build-parity 83/90/106
  (`4c271d5b...` manifest) remain the intentional re-pins. No blocker; task
  5.2 reviews were pending at this historical snapshot (final disposition
  below).

## Task 5.2 — Fixer pass after blind review findings (2026-12-31)

Fixer worker addressed the blind review blockers and non-blocking findings
(CR B1/B2, SEC B1/B2, SCR B2/B3, DAR/PSA/CMP docs/tests, D1/D12 evidence)
without changing defaults, adding dependencies, editing `src/display-path.ts`
(1,118-line cap), main specs, generated client/CSS/catalogs or fixture files.
Task 5.2 was open at this historical pass for coordinator re-reviews; it is
now ticked in the final disposition section below. No tag/stage/publish/push/
archive/close occurred.

### Scanner and scanner tests

- Removed the non-spec `+`/`=` terminators from `isTerminator`; `+`/`=` inside
  segments (`c++`, `a=b`, `?env=prod`) and delimiter-before-path forms
  (`seen=/...`, `+/...`, `=/...`) stay intact. The incorrect Red assertion
  `'proj/a=proj/b'` was replaced with spec-correct fixed-point expectations.
- Unquoted space continuation now spans consecutive words until the first word
  with `/` or `\` when the candidate prefix is already a path form, stopping
  before sentence punctuation, URL words and separate literal path tokens (the
  malformed `//comment` token does not become an UNC token on a later pass).
  This closes the leaks: `C:\Documents and Settings\<user>\proj\file.js` ->
  `proj/file.js`, `/Users/<user> Marie Smith/proj/file.js` -> `proj/file.js`,
  `\\server\Documents and Settings\<user>\proj\file.js` -> `server/proj/file.js`.
- Single-quote apostrophes inside words no longer close quoted paths
  (`'/Users/O'Brien/proj/file'` -> `'proj/file'`) and stay in unquoted path
  candidates (`/Users/O'Brien/proj/file` -> `proj/file`).
- Idempotence is guaranteed for arbitrary segment content: punctuation
  delimiters attached to path/word characters are contextual boundaries
  (`c++/src/main.cpp` stays), a completed ANSI CSI sequence before a token is
  transparent (colored log spans scan inside while ESC codes stay preserved),
  and the scanner checks each non-empty `displayUri` output against its own
  scan; an output that would match again emits `[redacted-path]`. Repro
  before/after: `/home/<user>/a!/b/c` (was `a!/b/c` -> `a!b/c`) now `a!/b/c`
  stable; `/Users/<user>/?C:\Users\<user>\foo` (was `?C:/foo` -> `?foo`) now
  `[redacted-path]` stable; `"/home/<user>/a=/b/c"` (was `a=/b/c` -> `a=b/c`)
  now `"[redacted-path]"` stable; `/home/<user>/proj/c++/src/main.cpp` keeps
  `proj/c++/src/main.cpp`; `/home/<user>/proj/a=b/file.js` keeps
  `proj/a=b/file.js`. The fast-check arbitrary now generates segment-level
  combinations including `! ? @ : ( = +` with astral characters and lone
  surrogates (300 bounded runs) and asserts idempotence; a CLI-shaped summary +
  email double-application test pins `/home/<user>/a!/b/c` + drive path equality
  across HTML/JSON/CI/email paths.
- Literal sha256 pin for the inline table:
  `77148990256508017acd316148813c90214ecbc9d5ef8bdfec49c655a8491a39`.
  Deleted the thin `test/helpers/redact-text-module.ts` and switched tests to
  direct `src/report/redact-text.ts` imports (knip/tooling/hygiene clean).
  `src/report/redact-text.ts` now 435 physical lines (under 600/900).

### Docs fixes

- `docs/PLAYWRIGHT-JSON.md`: removed the false "annotation text" opt-in claim;
  states failure/error step messages, earlier attempts and `stdout`/`stderr`
  attachments are redacted when opted in, while annotation and scenario
  descriptions remain raw; qualified email snippets.
- Stale unredacted claims qualified in `docs/AGENT-INTERFACE.md` (lines
  717-720, 1903-1905, 2084-2085, table row, limits), `docs/LIMITATIONS.md` rows
  31/46, `docs/PLAYWRIGHT-JSON.md`, `README.md`, `docs/AGENT-SNIPPET.md`,
  `docs/ARCHITECTURE.md`, `docs/PRODUCT.md`, `DESIGN.md`, `docs/BACKLOG.md`:
  snippets are unredacted by default and path-redacted with `--redact-paths` /
  `EmailOptions.redactPaths` before the 200-code-point cap; metadata values
  stay unredacted; `ReportModel` raw URIs/raw envelopes/manifest/history stay
  raw, and attachment/log bodies are never scrubbed only while `redactPaths`
  is off.
- `docs/ARCHITECTURE.md` duplicated `--capabilities stays schema-1
  byte-identical (the flag is not enumerated)` clause cleaned into one
  sentence covering `--email-meta` and `--redact-paths` as modifiers.
- Slash-led trade-offs and residual bypasses documented consistently in
  `SECURITY.md`, `docs/LIMITATIONS.md`, `README.md` (plus `AGENT-INTERFACE`,
  `AGENT-SNIPPET`, `llms.txt`, `PRODUCT`, `BACKLOG`, `DESIGN.md` and the
  change `design.md`): URLs with a scheme stay unchanged; bare slash-led tokens
  with >=2 segments (`GET /api/users` -> `GET api` per the real `displayUri`
  rule where `users` is a home marker, `/foo/i` -> `foo/i`) and space-continued
  path-like words are shortened; residual single-backslash roots, percent-
  encoded leading separators, JSON-escaped UNC, four-slash `////`,
  `//example.com/home/...` host retention, bare `\\server\share` canonical host
  retention, attachment `fileName`/names and Playwright annotation/scenario
  descriptions stay raw.
- Version notes: `AGENT-SNIPPET.md` and `llms.txt` state `--redact-paths` and
  `--email-meta` need 0.10 or newer; existing required docs sentences kept and
  affected docs tests updated additively. Design §D3 and the report-rendering
  delta spec now state the stable-fixed-point replacement rule; the delta
  requirement was shortened to stay under 500 chars (`openspec validate
  --strict` zero warnings).
- `DESIGN.md` bundle sizes updated to the measured fixer build; `docs/DROP-IN-
  VALIDATION.md` bundle growth updated to the same measured build. Earlier
  host/perf probe numbers in that record are the pre-fixer scanner snapshot
  (historical; no new perf probe committed).

### Missing redaction-on tests added

- New `test/report/redact-paths-surfaces.test.ts` (391 physical lines, 5 tests):
  out-of-scope metadata/title/names/tags/descriptions/doc strings/data
  tables/definition patterns/suggestion snippets/video-image-binary/audio-media
  attachments unchanged with media bytes/data URIs equal; multiword/UNC/
  apostrophe paths rendered and summarized; ANSI-colored log attachment
  redaction with colors preserved; script-tagged HTML attachment escaped with
  no active markup.
- `test/ci/redact-paths-ci.test.ts`: Markdown heading/counts/500-code-point
  cap/code-fence escaping with long markup-bearing failure message under
  redaction on.
- `test/email/redact-paths-email.test.ts`: mixed drive + `file://` snippet
  redaction.
- `test/cli/redact-paths-cli.test.ts`: exact CLI `--out` vs `renderReport`
  HTML byte equality under `--redact-paths`, and CLI JSON summary + CLI email
  snippet double-application equality on an `a!/b/c` repro fixture.
- Redaction-specific suites now total **11 files, 164 tests, 164 passed**
  (`test/report/redact-text.test.ts` 99, report 8, playwright 3, api 5,
  surfaces 5, summary 6, ci 5, email 7, cli 9, compat 2, docs 15). All files
  stay under unit soft 800 / hard 1,200 and helper soft 400 / hard 600
  thresholds. `test/fixtures/` stays at 172 files with only
  `test/fixtures/build/parity.json` intentionally edited.

### Re-pinned parity and gate results after fixer

- `npm run parity:update -- "--baseline=opt-in path redaction over email
  metadata on 0.9.2 release on 0.9.0 baseline 2b57000"` (through npm):
  declaration/dist/tarball counts stayed **83 / 90 / 106**; declaration manifest
  SHA-256 `4c271d5b...` -> `b7af6c3c18184e0210d92cf1cec1b3c162f85f1a21c7998fd425f57c7450a302`;
  only `dist/report/redact-text.d.ts` changed (`75bf672f338e12fcff5102b5bf4ed013265c269e73eb27c26cac3deefb1c1700`);
  `dist/index.d.ts`, compat and public hashes unchanged. Bundles re-measured:
  `dist/cli.js` **507,098 B** / ceiling **517,239 B** (+3,720 B / +0.74% over
  the pre-fixer slice re-pin, +11,315 B / +2.28% over the pre-change 495,783 B
  baseline); `dist/index.js` **434,302 B** / ceiling **442,988 B** (+3,720 B /
  +0.86% over slice, +11,347 B / +2.68% over 422,955 B); compat unchanged
  18,761/19,136 and 300/306. Re-pinned in `parity.json`,
  `test/tooling/build-parity.test.ts`, `test/report/display-uri-hardening-s9.test.ts`
  and `DESIGN.md`/`docs/DROP-IN-VALIDATION.md`.
- `openspec validate opt-in-path-redaction --strict`: exit 0, valid, zero
  warnings; `openspec validate --specs`: 10 passed, 0 failed (same 16
  pre-existing main-spec long-requirement warnings).
- `npm run hygiene`: exit 0 (`hygiene: ok`, ratchet ok; after staging the
  fixer changes 1,322 tracked files / 1,051 commits; untracked sibling change
  folders remain). `git diff --check`: clean. `npx oxfmt --check` changed files
  and `npm run format:check`: pass.
- `npm run check`: exit 0 — `i18n:check` 24 passed; assets unchanged (232
  keys / 2 locales, styles 46,074 B, client 17,492 B); typecheck/lint/knip
  pass; format 429 files pass; build pass; `test:coverage` **224 files, 4,597
  passed, 64 skipped (4,661 total)**, coverage lines **97.58%**.
- `npm run test:e2e`: exit 0 — **894 tests, 872 passed, 22 skipped** (same
  Chromium/Firefox/WebKit totals; redaction e2e passed).
- `npm run package:check`: exit 0; publint/attw pass; tarball **106 entries**.
- Default hashes/pins unchanged: report `b4418979...`, `--help` 3,678 B
  `1e5776a8...`, `--version` 6 B `f34248c2...`, `--capabilities` 1,463 B
  `7ae63b07...`, client `68d10a20...` 17,492 B, CSS `45e90718...` 46,074 B; no
  new dependency, version bump or generated asset change. Task 5.2 was unticked
  at this historical pass for coordinator re-reviews (final disposition below).

## Task 5.2 — Second fixer pass after re-reviews (2026-12-31)

Addressed CR B1/B2, SEC B1/B2, PSA B1/B2, CR B3 and the minor docs gaps.
The previous fixer section is a historical snapshot: its `507,098`/`434,302`
bundles and `b7af6c3c...` manifest were superseded by this pass (below).
Task 5.2 was open at this historical pass for coordinator re-reviews; it is
now ticked in the final disposition section below. No push/tag/stage/archive/
close, no new dependency, no main-spec or `src/display-path.ts` edit, no new
fixture files (172 fixtures; `parity.json` only intentional fixture edit).

### Scanner core (`src/report/redact-text.ts`, 594 physical lines)

- **Structural idempotence (CR B1/SEC):** `scanOnce` decides each candidate
  left-to-right; `redactTextPaths` wraps it in a bounded stabilisation closure
  (`MAX_STABILISATION_PASSES = 8`) and returns only when `scanOnce(output) ===
  output`. Every non-empty `displayUri` replacement is checked against
  `scanOnce` before emission (unstable output becomes `[redacted-path]`); a
  non-converged input falls back to a sentinel-only pass and finally the bare
  sentinel, which are fixed points. Therefore `T(T(x)) === T(x)` holds by
  construction for every input, including context/junction effects.
  Leading-continuation separators are kept when a candidate's separator follows
  a closing quote, closing bracket or malformed `ESC [` fragment, so
  replacements never delete a `/` separator between original segments. ANSI
  CSI boundary recognition is restricted to SGR (`...m`); apostrophe numerals
  in path words are handled in continuation words too; JSON opening-quote paths
  after `:` keep canonical display output.
  - Regression repro before → after:
    - `/home/<user>/!]/a/a`: `!]/a/a` → `!]a/a` became **`!]/[redacted-path]`** stable
    - `/a'/a/a`: `/a'a/a` → `a'a/a` became **`/a'/[redacted-path]`** stable
    - `\u001b[/a/a/a`: `\u001b[a/a/a` → `\u001b[aa/a` became **`\u001b[/[redacted-path]`** stable
    - `'/Users/<user>'/project/file.js`: lost `/` -> `'[redacted-path]'project/file.js`; now **`'[redacted-path]'/[redacted-path]`**
    - `/home/<user>/dir'/a/b`: `dir'a/b` lost `/`; now **`dir'/[redacted-path]`**
    - `C:\Users\<user>\proj\file.js` (with an apostrophe in the multi-word
      name) and `/Users/<user> Smith/proj/file.js` (with an apostrophe in the
      continuation word): leaked remainder; now **`proj/file.js`**
- **Linear space continuation (CR B2/SEC B1):** `candidateExtent` evaluates an
  incremental `PrefixPathState` (drive/file/UNC/POSIX/triple-slash state) and
  advances it O(1) per appended word only until valid or invalid; it never
  slices and rescans the growing prefix per space. CR's 160 KB malformed
  space-continued token took ~20.5 s before; final uncommitted probe on Node
  v26.15.1 Windows: 4,000 repeats (16,020 B) **18.6 ms**, 16,000 repeats
  (64,020 B) **26.5 ms**, 300,000 repeats (1,200,020 B) **374.7 ms**, and the
  committed scaling test (including a 1.2 MB large input and ratio assertion)
  passed under full coverage instrumentation inside the 4 s bound.
- **Apostrophe continuation (SEC B2):** `isApostropheInWord` is applied in
  `continuationEnd` word scans; scanner and rendered/summary regressions cover
  the multi-word apostrophe cases above.
- **Debt comment removed:** the old `// shortcut: ...` block was replaced with a
  plain why-comment (no new ponytail debt).
- **Tests:** new `test/report/redact-text-idempotence.test.ts` (180 lines,
  3 tests): deterministic pairwise context matrix (103 tokens × 42 separators
  × 2 directions = **8,652 cases**, <4 s), explicit bracket/quote/CSI fuzz
  (**5,000** fast-check runs), and the linear scaling test. Segment-level
  fast-check raised to **1,500** runs. External uncommitted fuzz repro (same
  pools as CR): **200,000 mixed + 100,000 realistic/SGR, 0 non-idempotent**
  (was 68/200,000 and 6/100,000 before). `test/report/redact-text.test.ts` now
  656 lines (was 611; 103 tests); all budgets under unit 800/hard 1,200 and
  source 600/hard 900.

### Docs fixes (PSA B1/B2 + CR B3 + minor)

- Network URL wording corrected everywhere to "network URLs (http, https, ftp
  and other non-`file:` schemes) stay unchanged; `file:` URL paths are in
  scope" in `SECURITY.md`, `README.md`, `docs/LIMITATIONS.md`,
  `docs/PLAYWRIGHT-JSON.md`, `docs/AGENT-INTERFACE.md`, `docs/AGENT-SNIPPET.md`,
  `docs/CI.md`, `docs/EMAIL.md`, `docs/ARCHITECTURE.md`, `docs/PRODUCT.md`,
  `docs/BACKLOG.md`, `docs/CHANGELOG.md` (Unreleased), `DESIGN.md`, `llms.txt`;
  `http://`, `https://`, `ftp://` remain untouched, `file://` paths stay in
  scope.
- Host-retention forms moved out of the "stay raw" lists and documented as
  shortened with the canonical host kept: `//example.com/home/<user>/proj/file.js`
  → `example.com/proj/file.js`, bare `\\server\share` → `server/share`, in
  `SECURITY.md`, `docs/LIMITATIONS.md`, `README.md`, `docs/AGENT-SNIPPET.md`,
  `llms.txt`, `docs/PRODUCT.md`, `docs/BACKLOG.md`, `docs/CHANGELOG.md`,
  `DESIGN.md` and the change `design.md`; residual raw list now JSON-escaped
  UNC, four-slash `////`, attachment names and Playwright annotation/scenario
  descriptions.
- Sentinel condition updated to "when the display result is empty or unstable
  (would match the rule again)" in `SECURITY.md`, `README.md`,
  `docs/AGENT-INTERFACE.md` (paragraph, API type, options table),
  `docs/LIMITATIONS.md` (rows 33/46), `docs/CI.md`, `docs/EMAIL.md` (prose and
  table), `docs/ARCHITECTURE.md` (both occurrences), `docs/PRODUCT.md`,
  `docs/BACKLOG.md`, `docs/CHANGELOG.md`, `docs/AGENT-SNIPPET.md`, `llms.txt`.
- Minor: `docs/AGENT-INTERFACE.md` `ReportModel` parenthetical now includes
  plain `text/plain`; options-table path-redaction row includes `run-hook`.
- Change `design.md` §D3 reconciled with the implemented mechanism (bounded
  closure, fixed-point guard, separator retention, SGR-only ANSI boundary,
  incremental path-form state, apostrophe continuation, network URL/file URL
  and host-retention wording).
- `test/docs/redact-paths-docs.test.ts` updated additively (18 tests) pinning
  network URLs/file URL scope, host-retention shortening, sentinel condition in
  core docs, and run-hook/plain attachment wording; affected existing docs
  pins kept/updated only where wording intentionally changed. All 116 docs
  tests pass.

### Re-pinned parity and refreshed gate

- `npm run parity:update -- "--baseline=opt-in path redaction over email
  metadata on 0.9.2 release on 0.9.0 baseline 2b57000"`: counts stay
  **83 declarations / 90 dist entries / 106 tarball entries**; manifest SHA-256
  `6ac69a2a61d3564bf770866ea8ae3b899a79c54e6638a899f5bdb113ec176a91`;
  `dist/report/redact-text.d.ts`
  `3647c372b0455279a893e9c5168790959851d6fa900b1b09944305df126d16ef`;
  `dist/index.d.ts`, compat and public hashes unchanged. Bundles:
  `dist/cli.js` **510,935 B** / ceiling **521,153 B** (+3,837 B / +0.76% over
  the first fixer re-pin; +15,152 B / +3.06% over pre-change 495,783 B);
  `dist/index.js` **438,139 B** / ceiling **446,901 B** (+3,837 B / +0.88%
  over first fixer re-pin; +15,184 B / +3.59% over 422,955 B); compat
  unchanged **18,761/19,136** and **300/306**. Re-pinned in `parity.json`,
  `test/tooling/build-parity.test.ts`, `test/report/display-uri-hardening-s9.test.ts`,
  `DESIGN.md` and `docs/DROP-IN-VALIDATION.md`.
- Redaction-specific suites: **12 files, 174 tests, 174 passed**
  (`redact-text` 103, `redact-text-idempotence` 3, report 8, playwright 3,
  api 5, surfaces 5, summary 6, ci 5, email 7, cli 9, compat 2, docs 18).
- `openspec validate opt-in-path-redaction --strict`: exit 0, valid, **zero
  warnings**; `openspec validate --specs`: 10 passed, 0 failed (same 16
  pre-existing main-spec warnings).
- `npm run check`: exit 0 — i18n 24 passed; assets unchanged (232 keys /
  2 locales, styles 46,074 B, client 17,492 B); typecheck/lint/knip/format
  (430 files) pass; build pass; `test:coverage` **225 files, 4,607 passed,
  64 skipped (4,671 total)**, coverage lines **97.55%** (statements 96.51%,
  branches 92.62%, functions 97.41%).
- `npm run test:e2e`: exit 0 — **894 tests, 872 passed, 22 skipped** (4.9m).
- `npm run package:check`: exit 0; publint/attw pass; tarball **106 entries**.
- Default hashes/pins unchanged: report `b4418979...`, `--help` 3,678 B
  `1e5776a8...`, `--version` 6 B `f34248c2...`, `--capabilities` 1,463 B
  `7ae63b07...`, client `68d10a20...` 17,492 B, CSS `45e90718...` 46,074 B;
  no new fixture files (172 fixtures, only `parity.json` edited).

## Task 5.2 — Final review disposition and B-068 bundle-budget exception (2026-12-31)

Task 5.2 is complete and ticked: the independent blind reviews and fixer loop
finished on 2026-12-31 with all eight reviews PASS after two fixer rounds. The
only failing axis was PCA's bundle-budget blocker against the original +2%
stop, resolved by explicit user decision on card `b068-bundle-budget` on
2026-12-31; no push, tag, stage, publish, archive or close occurred.

### Review outcomes

- **SCR (Spec Compliance)** — PASS; re-review PASS twice.
- **CR (Code Review, independent second-model reviewer)** — FAIL round 1 (B1
  `+`/`=` terminators; B2 non-idempotence/double-application) -> fixer
  `99e453c` -> re-review FAIL round 2 (context/junction idempotence,
  quote-adjacent separator loss, quadratic continuation, "when empty" sentinel
  wording inconsistency) -> fixer `2c4cac3` -> CR re-review PASS.
- **DAR (Documentation & Agent-Readability)** — PASS after fixer round 1;
  re-review PASS after round 2.
- **SEC (Security)** — FAIL round 1 (multi-word path leak, Playwright
  annotation over-promise) -> fixer -> re-review FAIL round 2 (quadratic
  continuation, apostrophe continuation leak) -> fixer `2c4cac3` -> re-review
  PASS.
- **CMP (Competitor/Parity)** — FAIL round 1 (Playwright annotation
  over-promise, slash-led trade-off undocumented) -> fixer -> PASS round 2 and
  PASS after `2c4cac3`.
- **PSA (Prompt/Skill Auditor)** — FAIL round 1 (stale unredacted claims) ->
  fixer -> FAIL round 2 (`file:` URL/host-retention wording) -> fixer
  `2c4cac3` -> PASS.
- **STR (Structure/Test-Health)** — PASS.
- **PCA (Performance/Complexity)** — PASS scanner core; FAIL only the bundle
  budget versus the original +2% stop -> resolved by explicit user approval card
  `b068-bundle-budget` (2026-12-31). PCA blocker disposition = resolved by user
  approval.
- Trigger assessment: SCR/CR/DAR/STR PASS; SEC/CMP/PSA/PCA triggered PASS (PCA
  now PASS via the approval record).

### Approved bundle-budget exception (user decision card `b068-bundle-budget`)

The user answered card `b068-bundle-budget` on 2026-12-31 with "Ausnahme
freigeben (Empfohlen)": explicit maintainer approval of the measured bundle
ceiling exception for B-068.

- Original B-068 pre-change baseline: `dist/cli.js` 495,783 B, `dist/index.js`
  422,955 B -> +2% ceilings 505,698 B / 431,414 B. Final measured bundles:
  `dist/cli.js` **510,935 B (+3.06%, +5,237 B over the original +2% ceiling)**,
  `dist/index.js` **438,139 B (+3.59%, +6,725 B over ceiling)**; compat stays
  unchanged at 18,761/19,136 B and 300/306 B. Parity
  `preChangeBytes`/ceilings now record the measured end sizes 510,935/521,153
  and 438,139/446,901 per design D4. The cumulative change stays under the
  re-based parity ceiling only; exceeding the original +2% ceiling is
  explicitly approved by the maintainer on 2026-12-31 (card
  `b068-bundle-budget`).
- Measured need (public-safe): the internal path-redaction leaf
  `src/report/redact-text.ts` (594 lines TS) compiles to roughly 13–15 KB extra
  in both bundles and is required for the approved opt-in free-text path
  scanner with structural idempotence (bounded fixed-point closure, ≤8
  stabilisation passes plus verified sentinel fallback, max ~10 linear passes),
  separator retention, incremental O(1) space continuation, and
  quoted/unquoted/UNC/file:/drive/apostrophe handling; 1.2 MB adversarial input
  ~375 ms, linear; flag-off path unchanged (no scan, no default byte change).
- Public-safe market comparison: CMP review evidence records that the official
  Cucumber HTML formatter, classic cucumber-html-reporter, MCHR, Allure and
  Playwright have no equivalent opt-in free-text path redaction (Playwright
  only has an allowlisted error-text scrub); details stay in the review
  evidence / cited public-safe summary (no research-internal paths cited).
- Qualify/remove "under the 2% stop" claims: the cumulative change is under the
  re-based parity ceiling only; exceeding the original +2% ceiling is
  explicitly approved by the maintainer on 2026-12-31 (card
  `b068-bundle-budget`).

### Accepted non-blocking notes and final wording fixes

- Accepted with reasons: `/My Dir/file.txt` first-space segment edge
  (documented space-continuation trade-off; revisit only if a user reports);
  post-fixer host/perf end-to-end re-measure note (the pre-fixer probe is
  historical, the fixer's 1.2 MB scaling measurement is in this evidence, and
  end-to-end host/perf re-run is deferred to release while the host rows and
  full gate were re-run); proposal/tasks initial "when empty" shorthand is
  historical, with a one-line note added in `proposal.md` and `tasks.md`
  pointing to the live "empty or unstable (would match the rule again)" rule
  in `design.md` §D3 and the report-rendering delta spec.
- Minor wording fixes: `docs/EMAIL.md` doubled "and" corrected;
  `docs/ARCHITECTURE.md` "one linear deterministic pass" corrected to bounded
  deterministic linear passes (≤8 stabilisation passes plus sentinel fallback,
  max ~10 linear passes).
- Final validation after this record: `openspec validate
  opt-in-path-redaction --strict` exit 0 (valid, zero warnings); `openspec
  validate --specs` exit 0 (10 passed, 0 failed); `npx vitest run test/docs
  test/docs/redact-paths-docs.test.ts` passed; `npm run hygiene` passed; no
  push/tag/archive/close.
