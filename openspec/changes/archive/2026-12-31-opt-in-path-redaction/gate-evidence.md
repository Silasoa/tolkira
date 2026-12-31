# Final gate evidence — opt-in-path-redaction (B-068)

Date: 2026-12-31. Branch `main`, local commits `87baf8d` (implementation 2.x)
and `b5a005d` (docs/help/parity 3.x–4.1); this slice adds the focused browser
spec, host/perf/DROP-IN records and gate evidence. Not pushed, tagged, staged
for publish, archived or closed. No model names, dependency or version bump.

> **Historical snapshot note:** the tables below record the implementation
> gate before the task 5.2 fixer pass. Scanner hardening, docs corrections and
> missing tests in the fixer pass re-pinned bundles (`dist/cli.js` 507,098 B /
> ceiling 517,239 B; `dist/index.js` 434,302 B / ceiling 442,988 B; declaration
> manifest `b7af6c3c...`) and re-ran the full gate; see
> [`evidence.md`](evidence.md#task-52--fixer-pass-after-blind-review-findings-2026-12-31).
> Task 5.2 was open at this historical snapshot; the final disposition section
> below records all eight reviews PASS and task 5.2 ticked.

## Commands and results

| Command | Result |
| --- | --- |
| `openspec validate opt-in-path-redaction --strict` | exit 0, `Change 'opt-in-path-redaction' is valid`, **zero warnings** |
| `openspec validate --specs` | exit 0, **10 passed, 0 failed (10 items)**; only the 16 pre-existing long-requirement warnings in unchanged main specs (cli-api 3, compatibility 1, input-formats 3, report-rendering 9) |
| `npm run hygiene` | exit 0, `hygiene: ok`, `ratchet: ok` (1,322 tracked files, 1,050 commits; new e2e spec and gate-evidence tracked after staging; 0 findings) |
| `npm run check` | exit 0: `i18n:check` 24 passed; `assets` unchanged (232 keys / 2 locales, styles 46,074 B, client 17,492 B); `typecheck` pass; `lint` pass; `lint:dead` pass (only pre-existing `publint`/compat-entry hints); `format:check` 429 files pass; `build` pass; `test:coverage` **223 files, 4,576 passed, 64 skipped (4,640 total)**; coverage lines **97.5%** |
| `npm run test:e2e` | exit 0: **894 tests, 872 passed, 22 skipped**; per engine: Chromium **298 passed / 0 skipped**, Firefox **287 passed / 11 skipped**, WebKit **287 passed / 11 skipped** (existing minus-pdf-engine skips plus the new Chromium-only PDF test skip on Firefox/WebKit) |
| focused `npx playwright test test/e2e/redact-paths.spec.ts` | exit 0: **16 passed, 2 skipped**; Chromium **6 passed**, Firefox **5 passed / 1 skipped**, WebKit **5 passed / 1 skipped** |
| `npm run package:check` | exit 0; build/publint/attw pass; tarball **106 entries**, no source maps |

## Measured hashes and sizes (unchanged baseline vs intentional re-pins)

- Built CLI default report on `test/fixtures/legacy/happy.json`, title
  `Characterization`: **96,428 B**, SHA-256
  `b4418979791fc19d392a0ee82e025f9e0d73b98dbf8adf8a89d1bf0b9cc204ad` — equal
  to the measured pre-change baseline, not re-pinned.
- `--help` stdout and bare-usage stderr: **3,678 B**, SHA-256
  `1e5776a8ec2c90a1210eb31ef4bba1f9810603102120a3ac0a892fba9ecb9363` (only the
  intentional D6 help line; re-pinned in `test/cli/cli-equivalence.test.ts`).
- `--version`: 6 B, `f34248c2449a022d41c918d1e995ad85859a1e9f0e6f89d0af23ae4a55519f71`;
  `--capabilities`: **1,463 B**,
  `7ae63b079e930379dd55f8b815b80d755988a1a2674ad64e2dc35f5b7f3e8071`
  (schema 1 unchanged, not re-pinned, rejects `--redact-paths`).
- Assets/catalogs: `CLIENT_SCRIPT` 17,492 B /
  `68d10a207e1b519218acc68fcdc3234e4049cabaa4ae333872d3982451c45604`;
  `REPORT_CSS` 46,074 B /
  `45e9071847cc5be5ada5ed7cf61b1623bb39ea8a5cbf7732ba9827f9cc25c492`;
  232 keys in both locales; no new catalog key.
- Build parity (`test/fixtures/build/parity.json`): **83 declarations / 90 dist
  entries / 106 tarball entries** (one new `dist/report/redact-text.d.ts`);
  declaration manifest SHA-256
  `4c271d5b1f7c86f363c9a14ef1908b1c6618e6419dcaa487e57e33cdcf9aef32`;
  `dist/index.d.ts` and compat declarations unchanged. Bundles:
  `dist/cli.js` **503,378 B** / ceiling **513,445 B**; `dist/index.js`
  **430,582 B** / ceiling **439,193 B**; compat ESM **18,761 B** / ceiling
  **19,136 B** and CJS **300 B** / ceiling **306 B** (within the re-based
  ceilings of this pre-fixer snapshot; +1.53% / +1.80% / 0 / 0 respectively
  over the post-email-metadata baseline. Cumulative fixer growth later exceeded
  the original +2% ceiling and is explicitly approved by the maintainer on
  2026-12-31, card `b068-bundle-budget`; see final disposition below).
- Default-byte comparison: synthetic report 80,790 B / `7bd74f61...`, summary
  1,373 B / `3efe28ed...`, CI github/azure/generic/markdown, email 4,771 B /
  `0273cddf...`, email errors 4,940 B / `d6920f2b...`, manifest 795 B /
  `30edbc96...`, history 854 B / `0c58479b...`, index 621 B / `4b276439...`,
  S15/S16 email pins and characterization/golden/chunk hashes all passed
  unchanged in `npm run check` and the focused suites; `false`/`undefined`
  option values equal default bytes. No default pin was moved.

## Task 4.2 browser/print/PDF coverage

New `test/e2e/redact-paths.spec.ts` (363 lines, under e2e soft 600 / hard
1,000) writes the synthetic inline Messages fixture to a temporary directory
(no `test/fixtures/` file) and covers Chromium, Firefox and WebKit with and
without `--redact-paths`: raw default visible error/attachment text and
`data-search`; redacted visible step/hook/run-hook/earlier text and text/HTML/
log/JSON/uri-list/CSV/base64 attachment bodies; search by synthetic user/path
query finds raw text without the flag and zero rows after redaction while the
display URI stays searchable; clipboard copy-failure and copy-log via the
shared clipboard stub contain redacted text; static no-JavaScript report shows
redacted text with no copy controls or script; print media keeps error/attachment
content visible and redacted; 320 px / 200% text overflow and key layout widths
are unchanged between default and redacted; Chromium-only PDF archive text
contains canonical paths / `[redacted-path]` and no raw user/home tokens (skipped
on Firefox/WebKit like the existing PDF specs). No implementation gap was
found, so no production code or byte pin changed beyond the prior slice.

## Task 5.1 host/drop-in and performance

Recorded in `docs/DROP-IN-VALIDATION.md` ("Opt-in path redaction host-row and
performance check (2026-12-31)") and `evidence.md`. Six input variants from the
pinned rows 1–5 (`%TEMP%\tolkira-0.8.0-host-row1..5`; host suites/Maven/Docker
not re-invoked; evidence root `%TEMP%\tolkira-opt-in-path-redaction-hosts`, not
committed) passed on the built CLI (`dist/cli.js`): default report/email bytes
matched the saved post-email-metadata baseline and installed `tolkira@0.9.2`,
default JSON/CI/index/manifest/history bytes equal installed 0.9.2; with
`--redact-paths` zero home/absolute producer path tokens remained in
report/JSON/CI/index/`--email-errors` (default producer tokens observed:
row 2 report 2→0 and JSON/CI/index 1→0, row 2 Messages the same, row 4 report
28→0; rows 1/3/5 0→0; row 3 Playwright default scrub unchanged/idempotent)
while display URIs, scenario names, counts, structured summary fields and index
links stayed identical; email without snippets, manifest and history stayed
byte-identical. No host exception was needed. The built host CLI (not packed
tarball) is the recorded limitation; package tarball is checked separately.
Performance probe (temp uncommitted script/results, Node v26.15.1, Windows
`win32`/x64, `--expose-gc`): 3.9 MB non-path prose 27.81–33.61 ms unchanged;
100,000 tokens 2.5 MB→1.3 MB 265.76–291.67 ms; 5.76 MB mixed log 397.81–404.93
ms; 2.32 MB malformed markers/quotes 66.38–72.70 ms idempotent; built
`renderReport` with a 4 MB text/log attachment 387.10 ms default (6,017,268 B)
vs 620.08 ms redacted (4,397,220 B, zero raw tokens); no backtracking regex,
RSS deltas bounded (max 82.3 MB peak during the 100k-token leaf stress; 17.3 MB
after GC for the 4 MB attachment redaction). No probe artifacts committed.

## Task 6.1 and handover status

Final gate is green for tasks 4.2, 5.1 and 6.1. Task 5.2 was open at this
historical snapshot (reviews were intentionally not spawned by the implementer
at that point); the final disposition section below records the review batch,
all eight reviews PASS and task 5.2 ticked. Evidence root artifacts stay in the
temporary directory; only the change folder, e2e spec and DROP-IN record are
committed. Handover is ready for coordinator merge/archive approval.

## Fixer pass refresh (after 5.2 findings)

The fixer pass (see `evidence.md` final section) re-ran the gates on the
updated tree; task 5.2 was open at this historical pass (final disposition
below):

| Command | Refreshed result |
| --- | --- |
| `openspec validate opt-in-path-redaction --strict` | exit 0, valid, **zero warnings** (delta requirement shortened under 500 chars after adding the stable-fallback rule) |
| `openspec validate --specs` | exit 0, **10 passed, 0 failed** (same 16 pre-existing main-spec long-requirement warnings) |
| `npm run hygiene` | exit 0, `hygiene: ok`, `ratchet: ok` (after staging: 1,322 tracked files, 1,051 commits; 172 fixtures preserved) |
| `npm run check` | exit 0: i18n 24 passed; assets unchanged; typecheck/lint/knip/format pass; build pass; coverage **224 files, 4,597 passed, 64 skipped (4,661 total)**, lines **97.58%** |
| `npm run test:e2e` | exit 0: **894 tests, 872 passed, 22 skipped** |
| `npm run package:check` | exit 0; tarball **106 entries**; publint/attw pass |

- Measured fixer build hashes/sizes: default report 96,428 B /
  `b4418979...`, `--help` 3,678 B / `1e5776a8...`, `--version` 6 B /
  `f34248c2...`, `--capabilities` 1,463 B / `7ae63b07...`, `CLIENT_SCRIPT`
  17,492 B / `68d10a20...`, `REPORT_CSS` 46,074 B / `45e90718...` — all equal
  the pre-change baseline / intentional prior pins.
- Bundles re-measured via `npm run parity:update -- "--baseline=opt-in path
  redaction over email metadata on 0.9.2 release on 0.9.0 baseline 2b57000"`:
  `dist/cli.js` **507,098 B / ceiling 517,239 B**, `dist/index.js` **434,302 B
  / ceiling 442,988 B**, compat **18,761/19,136** and **300/306**; counts
  **83 declarations / 90 dist entries / 106 tarball entries** unchanged;
  declaration manifest SHA-256 `b7af6c3c...`; `dist/report/redact-text.d.ts`
  `75bf672f...`.
- Fixer scanner/docs/test changes and pre-fixer host/perf historical note are
  recorded in `evidence.md`; no model names, dependencies, version bump,
  `src/display-path.ts` edit, main-spec edit, generated asset change, new
  fixture files or push/tag/archive/close were made. Task 5.2 was unticked at
  this historical pass (final disposition below).

## Second fixer pass refresh (after re-reviews)

Re-review findings (CR B1/B2/B3, SEC B1/B2, PSA B1/B2 and minor docs) were
fixed in a second local fixer pass; the prior sections above remain historical
snapshots. Task 5.2 was open at this historical pass (final disposition below).

| Command | Second-pass result |
| --- | --- |
| `openspec validate opt-in-path-redaction --strict` | exit 0, valid, **zero warnings** |
| `openspec validate --specs` | exit 0, **10 passed, 0 failed** (same 16 pre-existing main-spec long-requirement warnings) |
| `npm run check` | exit 0: i18n 24 passed; assets unchanged (styles 46,074 B, client 17,492 B); typecheck/lint/knip/format (430 files) pass; build pass; `test:coverage` **225 files, 4,607 passed, 64 skipped (4,671 total)**, lines **97.55%** |
| `npm run test:e2e` | exit 0: **894 tests, 872 passed, 22 skipped** |
| `npm run package:check` | exit 0; tarball **106 entries**; publint/attw pass |
| `npm run hygiene` | exit 0 (after staging: 1,323 tracked files, 1,052 commits; 172 fixtures; ratchet ok) |

- Idempotence now comes from a bounded 8-pass fixed-point closure plus a
  sentinel-only fallback and separator-preserving junctions; pairwise context
  matrix (8,652 cases), explicit 5,000-run bracket/quote/CSI fuzz and external
  200,000 mixed + 100,000 realistic/SGR fuzz are clean (0 failures).
- Scaling: incremental path-form state replaced the per-space slice+rescan;
  1,200,020-byte malformed space-continued input measured 374.7 ms in the
  uncommitted probe and the committed 1.2 MB scaling test passed under full
  coverage within the 4 s bound.
- Final measured pins: default report `b4418979...`, `--help` 3,678 B
  `1e5776a8...`, version 6 B `f34248c2...`, capabilities 1,463 B
  `7ae63b07...`, client `68d10a20...`, CSS `45e90718...`. Build parity counts
  **83 / 90 / 106**, manifest SHA-256 `6ac69a2a...`,
  `dist/report/redact-text.d.ts` `3647c372...`, bundles `dist/cli.js`
  **510,935 B / ceiling 521,153 B** and `dist/index.js` **438,139 B / ceiling
  446,901 B**; compat unchanged 18,761/19,136 and 300/306; no new files under
  `test/fixtures/` (172 fixtures, only `parity.json` edited).
- Docs: network URLs vs `file:` URL paths, host-retention shortening examples,
  sentinel condition, and run-hook/plain attachment wording corrected across
  the docs and pinned by 18 `redact-paths-docs` tests (116 docs tests pass).
- All redaction-specific suites: **12 files, 174 tests passed**.

## Task 5.2 final disposition and approved bundle-budget exception (2026-12-31)

Task 5.2 is complete and ticked: all eight independent blind reviews are PASS
after two fixer rounds (`99e453c`, `2c4cac3`) and the only failing axis, PCA's
bundle-budget blocker against the original +2% stop, is resolved by explicit
maintainer approval card `b068-bundle-budget` on 2026-12-31 ("Ausnahme
freigeben (Empfohlen)").

### Review outcomes

- SCR — PASS; re-review PASS twice.
- CR — FAIL round 1 (B1 `+`/`=` terminators; B2 non-idempotence/double-
  application) -> fixer `99e453c` -> FAIL round 2 (context/junction
  idempotence, quote-adjacent separator loss, quadratic continuation, "when
  empty" sentinel wording inconsistency) -> fixer `2c4cac3` -> PASS.
- DAR — PASS after fixer round 1; re-review PASS after round 2.
- SEC — FAIL round 1 (multi-word path leak, Playwright annotation
  over-promise) -> fixer -> FAIL round 2 (quadratic continuation, apostrophe
  continuation leak) -> fixer `2c4cac3` -> PASS.
- CMP — FAIL round 1 (Playwright annotation over-promise, slash-led trade-off
  undocumented) -> fixer -> PASS round 2 and PASS after `2c4cac3`.
- PSA — FAIL round 1 (stale unredacted claims) -> fixer -> FAIL round 2
  (`file:` URL/host-retention wording) -> fixer `2c4cac3` -> PASS.
- STR — PASS.
- PCA — PASS scanner core; FAIL only bundle budget versus the original +2%
  stop -> resolved by explicit user approval card `b068-bundle-budget`
  (2026-12-31); PCA blocker disposition = resolved by user approval.
- Trigger assessment: SCR/CR/DAR/STR PASS; SEC/CMP/PSA/PCA triggered PASS (PCA
  now PASS via the approval record).

### Approved bundle-budget exception

- Original B-068 pre-change baseline: `dist/cli.js` 495,783 B, `dist/index.js`
  422,955 B -> +2% ceilings 505,698 / 431,414 B. Final measured bundles:
  `dist/cli.js` **510,935 B (+3.06%, +5,237 B over the original +2% ceiling)**,
  `dist/index.js` **438,139 B (+3.59%, +6,725 B over ceiling)**; compat
  unchanged 18,761/19,136 B and 300/306 B. Parity `preChangeBytes`/ceilings now
  record the measured end sizes 510,935/521,153 and 438,139/446,901 per design
  D4. The cumulative change stays under the **re-based parity ceiling only**;
  exceeding the original +2% ceiling is explicitly approved by the maintainer
  on 2026-12-31 (card `b068-bundle-budget`).
- Measured need (public-safe): the internal `src/report/redact-text.ts` leaf
  (594 lines TS) compiles to ~13–15 KB extra in both bundles and is required
  for the approved opt-in free-text path scanner with structural idempotence
  (bounded fixed-point closure, ≤8 stabilisation passes plus verified sentinel
  fallback, max ~10 linear passes), separator retention, incremental O(1)
  space continuation, quoted/unquoted/UNC/file:/drive/apostrophe handling;
  1.2 MB adversarial input ~375 ms, linear; flag-off path unchanged (no scan,
  no default byte change).
- Public-safe market comparison (CMP review evidence): official Cucumber HTML
  formatter, classic cucumber-html-reporter, MCHR, Allure and Playwright have
  no equivalent opt-in free-text path redaction (Playwright only has an
  allowlisted error-text scrub); details stay in the review evidence/cited
  public-safe summary (no research-internal paths cited).
- Accepted non-blocking notes: `/My Dir/file.txt` first-space segment edge
  (space-continuation trade-off, revisit on user report); post-fixer
  host/perf end-to-end re-measure note (pre-fixer probe historical; fixer 1.2
  MB scaling recorded; re-run end-to-end at release); proposal/tasks initial
  "when empty" shorthand is historical with a note added pointing to the live
  "empty or unstable" rule; `docs/EMAIL.md` doubled "and" fixed;
  `docs/ARCHITECTURE.md` wording corrected to bounded deterministic linear
  passes.
- Final validation after the record: `openspec validate opt-in-path-redaction
  --strict` exit 0 (zero warnings), `openspec validate --specs` exit 0 (10
  passed, 0 failed), `npx vitest run test/docs
  test/docs/redact-paths-docs.test.ts` passed, `npm run hygiene` passed; no
  push/tag/archive/close.
