# Gate evidence — strip-ansi-cr-fast-path (B-098)

Date: 2026-12-31. Branch `main`, baseline HEAD `c100fb7`; implementation commit
`544f30e` was pushed by the coordinator to `origin/main` after the original
record, and the review-fix commit is local only. Not tagged, staged, archived or
closed. No model names, new dependency, version bump or production edit in the
TDD-Red slice.

## Task 1.2 — Measured pre-change baseline (HEAD `c100fb7`, 2026-12-31)

Host: Windows `win32`/x64, Node `v26.15.1`, npm `12.2.3`.

- `git status --short`: only untracked sibling change folders
  (`openspec/changes/{incident-panel-density,report-filter-print-polish,strip-ansi-cr-fast-path}/`)
  and the new evidence files in this change folder.
- `git diff --exit-code -- src test scripts .github package.json package-lock.json`:
  exit 0 before any Red edit.
- `openspec validate strip-ansi-cr-fast-path --strict`: exit 0, valid, zero
  warnings; `openspec validate --specs`: exit 0, 10 passed / 0 failed (same 16
  pre-existing main-spec long-requirement warnings; see
  [`pir-dxr-evidence.md`](pir-dxr-evidence.md)).
- `npm run build`: exit 0; `catalogs.ts` 232 keys / 2 locales; `styles.ts`
  46,074 B + 1,350 B; `client-bundle.ts` 17,492 B (budget 17,500 B); tsdown and
  declaration emit completed.

### Baseline bundle, declaration and parity values

| Field | Baseline value |
| --- | --- |
| `dist/cli.js` | 510,935 B (parity preChange 510,935 / ceiling 521,153 B) |
| `dist/index.js` | 438,139 B (parity preChange 438,139 / ceiling 446,901 B) |
| `dist/compat/cucumber-html-reporter.js` | 18,761 B (ceiling 19,136 B) |
| `dist/compat/cucumber-html-reporter.cjs` | 300 B (ceiling 306 B) |
| `dist/index.d.ts` SHA-256 | `1a222efaa19b32559f98f3431dd4faccaaca251e91d3578c057034e7066c6d0d` (byte-identical public declaration pin) |
| Declaration manifest SHA-256 | `6ac69a2a61d3564bf770866ea8ae3b899a79c54e6638a899f5bdb113ec176a91` |
| `report.sha256` | `b4418979791fc19d392a0ee82e025f9e0d73b98dbf8adf8a89d1bf0b9cc204ad` |
| Parity counts | **83 declarations / 90 dist entries / 106 tarball entries** |
| Parity baseline string | `opt-in path redaction over email metadata on 0.9.2 release on 0.9.0 baseline 2b57000` |

All four bundle sizes match the existing parity pins; no re-pin was made in the
Red slice. Build left the tracked tree clean apart from the untracked change
folders.

### Baseline `npm run bench:ansi` (before CR edge rows)

`npm run bench:ansi -- --quick` (exit 0): clean 500 messages / 512,000 B,
median 0.969 ms (504 MiB/s), scanOnly 4.333 ms, charAppend 8.317 ms; escaped
500 messages / 582,392 B, median 4.683 ms (118.6 MiB/s), scanOnly 5.399 ms,
charAppend 5.528 ms; `productionMedianMs` **3.634**, `fastPathRatio` **4.472**,
`decision: "keep"`, `slicingRatio` 1.18, `outputIdentical: true`.

`npm run bench:ansi` full (exit 0): clean 2000 messages / 4,096,000 B, median
5.13 ms (761.5 MiB/s), scanOnly 33.626 ms, charAppend 56.402 ms; escaped 2000
messages / 4,230,893 B, median 22.571 ms (178.8 MiB/s), scanOnly 22.438 ms,
charAppend 24.575 ms; `productionMedianMs` **26.869** (under the 500 ms
budget), `fastPathRatio` **6.555**, `decision: "keep"`, `slicingRatio` 1.089,
`outputIdentical: true`.

The fast path stays; no budget or ratio-floor change is needed.

## Tasks 2.1–2.4 — TDD-Red failures (uncommitted test/bench/docs edits)

No production code, workflow, package or parity-pin file was edited. Edited
files and line counts after edits:

| File | Lines | Note |
| --- | ---: | --- |
| `test/render/ansi.test.ts` | 377 | CR unit cases plus bounded property tests (soft 800 / hard 1,200) |
| `test/summary/summary-details.test.ts` | 2,177 | line-neutral (`overLimit` maxLines 2,177) |
| `test/ci/ci.test.ts` | 1,258 | line-neutral (`overLimit` maxLines 1,258) |
| `test/docs/display-uri-docs-s9.test.ts` | 541 | corrected AGENT-INTERFACE sentence and lone-CR absence |
| `scripts/bench-ansi.mjs` | 418 | five CR edge rows in `EDGE_CASES` |
| `docs/AGENT-INTERFACE.md` | — | CR deleted without a space; tabs/LF/U+2028/U+2029 collapse list no longer includes lone CR |

Targeted Red run:
`npx vitest run test/render/ansi.test.ts test/summary/summary-details.test.ts test/ci/ci.test.ts test/docs/display-uri-docs-s9.test.ts test/tooling/bench-ansi.test.ts`
exited 1: **4 files failed / 1 passed (5 files); 13 tests failed / 161 passed
(174 total)**.

- `test/render/ansi.test.ts` (3 failed):
  - `strips carriage return from CR-only text`: `expected '\r' to be ''`.
  - `normalizes CRLF and mixed line endings while keeping LF and tab`:
    `expected 'a\r\nb' to be 'a\nb'` (old probe keeps CRLF).
  - property `never retains CR or a control other than LF and tab in mixed
    text` failed after 186 tests (`seed: 20261231`, counterexample `["\r"]`).
  - Pre-fix passes (complete coverage for post-fix): CR plus other controls,
    ANSI/OSC/C1 with CR, empty/clean identity, idempotence property and clean
    identity property.
- `test/summary/summary-details.test.ts` (1 failed): `Rule\rX: expected
  'Rule X' to be 'RuleX'` at the updated C0/C1-control case.
- `test/ci/ci.test.ts` (1 failed): Azure message expected
  `...%AZP25AZP25%0Anext`, received `...%AZP25AZP25%0D%0Anext`; the GitHub
  `%0D%0A` pin is unchanged and passed.
- `test/tooling/bench-ansi.test.ts` (8 failed): every quick-mode run that
  expects a benchmark document failed because the spawned script exited 1 with
  `bench-ansi: output mismatch between production and references: CR-only`
  (including the budget-exceeded case, which received the guard error instead
  of the budget message).
- `test/docs/display-uri-docs-s9.test.ts`: passed after the matching docs
  sentence and pin update.

Red benchmark command: `npm run bench:ansi -- --quick` exited 1 with
`bench-ansi: output mismatch between production and references: CR-only`
(guard failure; no JSON document, `outputIdentical` not reported). Clean and
escaped corpora still matched; the failure is the new CR-only `EDGE_CASES` row.

Hygiene checks on the Red edits: `npx oxfmt --check` on the edited test, bench
and docs files exited 0 (`All matched files use the correct format`), and
`git diff --check` exited 0. Edits are left uncommitted for the implementer.

## Tasks 3.1–3.3 — Implementation and focused checks (2026-12-31)

### 3.1 Probe fix

`ANSI_CONTROLS` in `src/text.ts` changed from
`/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/` to
`/[\u0000-\u0008\u000B-\u001F\u007F-\u009F]/`, adding CR (U+000D) while still
excluding tab (U+0009) and LF (U+000A). The adjacent comment and `stripAnsi`
JSDoc now state CR is stripped without a space like other C0 controls. The scan
path, `isControl`, `escapeBounds`/`scanEscape`, `renderAnsiLog` in
`src/render/ansi.ts` and public exports are unchanged.

During check, the Red property tests in `test/render/ansi.test.ts` tripped
`oxlint`'s `vitest(no-standalone-expect)` because `@fast-check/vitest`'s
`test.prop` callback is not recognized as a Vitest test block; a block-level
suppression was rejected by the pinned suppression-map test. The three `test.prop`
callbacks now use `strictEqual` from `node:assert/strict` (matching the existing
parser property tests in `test/input/parser-properties-s22.test.ts`) with the
same assertions, seeds (`20261231`), runs (`200`) and generated inputs. No
assertion was deleted, skipped, loosened or suppressed.

### 3.2 Focused and full tests

- Focused run:
  `npx vitest run test/render/ansi.test.ts test/summary/summary-details.test.ts test/ci/ci.test.ts test/ci/ci-generic.test.ts test/ci/ci-source-annotations.test.ts test/tooling/bench-ansi.test.ts`
  exited 0: **6 files passed (6); 199 tests passed (199)** (final re-run after
  all edits).
- No further CR-only pin surfaced beyond the three deliberate Red updates.
  `test/summary/summary-details.test.ts` stays **2,177** lines and
  `test/ci/ci.test.ts` stays **1,258** lines (`overLimit` pins intact).
  `test/render/ansi.test.ts` is 378 lines (soft 800 / hard 1,200).
- `npm run check` final run exited 0: i18n 24/24; assets (catalogs 232 keys /
  2 locales, styles 46,074 + 1,350 B, client bundle 17,492 B within 17,500 B);
  typecheck, oxlint (zero warnings), knip, oxfmt check and build green; vitest
  coverage **225 files passed; 4,615 passed / 64 skipped (4,679 total)**;
  statements 96.54 %, branches 92.68 %, functions 97.41 %, lines 97.56 %.

### 3.3 Benchmarks

`npm run bench:ansi -- --quick` exited 0: clean 500 messages / 512,000 B, median
**0.474 ms** (1,030.8 MiB/s), scanOnly 4.353 ms, charAppend 6.909 ms; escaped
500 messages / 582,392 B, median **3.422 ms** (162.3 MiB/s), scanOnly 3.126 ms,
charAppend 3.412 ms; `productionMedianMs` **3.484**, `fastPathRatio` **9.184**,
`decision: "keep"`, `slicingRatio` 0.997, `outputIdentical: true`.

`npm run bench:ansi` full exited 0: clean 2,000 messages / 4,096,000 B, median
**3.464 ms** (1,127.8 MiB/s), scanOnly 33.169 ms, charAppend 56.715 ms; escaped
2,000 messages / 4,230,893 B, median **21.451 ms** (188.1 MiB/s), scanOnly
21.987 ms, charAppend 25.369 ms; `productionMedianMs` **24.665** (within the
500 ms budget), `fastPathRatio` **9.575**, `decision: "keep"`, `slicingRatio`
1.183, `outputIdentical: true`. Coherence guard passed: 24.665 ms is above
0.75 × 21.451 ms (16.088 ms). The fast path stays; no budget or ratio-floor
change was made.

## Tasks 4.1–4.3 — Docs, ledger, build parity and surface confirmation

### 4.1 Backlog and docs

`docs/BACKLOG.md`: removed the open-work table row for B-098 and added a
Resolved entry for `strip-ansi-cr-fast-path` naming the probe fix, CR behavior
(stripped without a space; CRLF becomes LF; clean text and non-CR behavior
byte-identical) and the covered unit/property/benchmark/docs tests. Historical
B-018/benchmark notes and B-088 remain intact; the B-018 entry's B-098
cross-reference notes the resolution, and the Decisions entry for B-098 is
annotated resolved in `strip-ansi-cr-fast-path` (2026-12-31; see Resolved) with
its historical B-018/benchmark description and trigger kept.
`docs/AGENT-INTERFACE.md` keeps the Red wording update (CR deleted without a
space; tabs, LF and U+2028/U+2029 collapse to single spaces) and
`test/docs/display-uri-docs-s9.test.ts` passes.

### 4.2 Build, bundle deltas and measured parity re-pin

Pre-change baseline at HEAD `c100fb7` (from task 1.2) vs rebuilt bundles after
`npm run build` (exit 0; catalogs/styles/client bundle bytes unchanged):

| Bundle | Baseline B | Current B | Delta B | Delta % | B-088 2 % stop | Ceiling B |
| --- | ---: | ---: | ---: | ---: | --- | ---: |
| `dist/cli.js` | 510,935 | 510,978 | +43 | +0.0084 % | well under | 521,197 |
| `dist/index.js` | 438,139 | 438,182 | +43 | +0.0098 % | well under | 446,945 |
| `dist/compat/cucumber-html-reporter.js` | 18,761 | 18,761 | 0 | 0 % | under | 19,136 |
| `dist/compat/cucumber-html-reporter.cjs` | 300 | 300 | 0 | 0 % | under | 306 |

`dist/index.d.ts` stayed byte-identical to baseline
`1a222efaa19b32559f98f3431dd4faccaaca251e91d3578c057034e7066c6d0d`; all
public declaration hashes and the report hash
`b4418979791fc19d392a0ee82e025f9e0d73b98dbf8adf8a89d1bf0b9cc204ad` stayed
identical. `dist/text.d.ts` changed hash
`5a788ba738b529730cbda676b18398153cca82278b54b53b27f44d05a51aed53` ->
`1069b06b39cc9e3ddae2606929d52e48ea084432801f0e0228cacde5bbd5923a` solely
because the `stripAnsi` JSDoc comment emits into that internal declaration; the
declaration manifest hash moved
`6ac69a2a61d3564bf770866ea8ae3b899a79c54e6638a899f5bdb113ec176a91` ->
`13e5e7d172cb561a403a7310118b847252f1087f094872c1968372e39a5a5653`.

Lead approval for the deliberate measured re-pin was pre-granted and the
deltas stay well under the B-088 2 % stop. Ran through npm:
`npm run parity:update -- "--baseline=strip-ansi CR fast path over path redaction on 0.9.2 release on 0.9.0 baseline 2b57000"`
(exit 0; `83 declarations, 90 dist entries, 106 tarball entries`). The fixture
diff is limited to the baseline string, manifest hash, `dist/text.d.ts` hash
and the `dist/cli.js` / `dist/index.js` pre-change/ceiling numbers; no tarball
or dist entry changed. Updated `test/tooling/build-parity.test.ts`
(`EXPECTED_MANIFEST_SHA256`, `expectedPreChangeBytes`) and
`test/report/display-uri-hardening-s9.test.ts` (manifest prefix and CLI/index
ceilings) from the measured build. Never raised a ceiling silently.

### 4.3 Surface confirmation

`git diff --exit-code -- src/render/styles.ts src/render/client-bundle.ts src/i18n/catalogs.ts src/render/report-client.ts package.json package-lock.json`
exited 0. No report markup, CSS, catalog, client bundle, public API,
dependency, escape-scanner or `renderAnsiLog` change; inputs without CR or
terminal controls keep identical bytes across HTML, JSON summary, CI, email and
related surfaces. Only CR-containing text changes (CR removed without a space)
wherever producers already flow through `stripAnsi`/`sanitizeSingleLineText`;
GitHub annotations keep their separate `scanCiText` `%0D` handling.

## Task 5.1 — Final gate (2026-12-31)

- `npm run hygiene`: exit 0 — `checked 1323 tracked files and 1054 commits`;
  `ratchet: ok (379 files checked, 14 allowlisted, 54 over soft)`.
- `npm run check`: exit 0 (details and counts in task 3.2).
- `npm run test:e2e`: exit 0 — Playwright Chromium/Firefox/WebKit on Windows:
  **872 passed, 22 skipped (894 total)** in 5.0 min.
- Task 5.3 local commit `544f30e` per instruction; the coordinator pushed it to
  `origin/main` after this record; no tag, stage, archive or close.

## Review-fix pass (2026-12-31, after `544f30e` was pushed to `origin/main`)

Blind review (SCR, STR, SEC, DAR) flagged the same stale-doc theme; fixed with
docs/test/evidence edits only, no production, bundle, declaration or parity-pin
change:

- `docs/EMAIL.md` metadata rule rewritten to the current shared single-line
  rule: C0/C1 controls including CR are deleted without a space (CRLF becomes
  LF); tabs, LF, repeated spaces, U+2028 and U+2029 collapse to single spaces;
  edges trimmed. The stale B-025/B-098 "lone CR currently collapsing to a space
  until B-098 strips it consistently" caveat is removed.
- `test/docs/email-metadata-docs.test.ts` pin updated deliberately (task 2.3
  note): asserts the corrected `C0/C1 controls including CR` and
  `deleted without a space` wording and the absence of `until B-098` and
  `lone CR`.
- `docs/CI.md` Azure section updated: ANSI sequences and C0/C1 controls
  including CR are stripped first, then the remaining `%`, `]`, LF and Unicode
  line separators (U+2028/U+2029) are escaped as `%AZP25`, `%5D` and `%0A`, so
  CRLF yields `%0A`. The Markdown line-break sentence now says CR is stripped
  without a space before line breaks collapse (CRLF becomes LF then a space;
  lone CR is removed). `docs/AGENT-INTERFACE.md` Azure section updated the same
  way; both GitHub `%0D` sections are unchanged and accurate.
- `docs/BACKLOG.md` Decisions entry for B-098 annotated resolved in
  `strip-ansi-cr-fast-path` (2026-12-31; see the Resolved entry), keeping the
  historical B-018/benchmark description and trigger. The Resolved entry now
  also names the `docs/EMAIL.md` / `test/docs/email-metadata-docs.test.ts` pair
  and the Azure escaping notes.
- `src/text.ts` JSDoc nit ("Newlines and tabs are kept" -> clarify LF kept, CR
  stripped): skipped deliberately so `dist/text.d.ts` declaration hash,
  manifest hash and parity pins stay unchanged; the same JSDoc already states
  CR is stripped without a space, so the rule is unambiguous. Accepted nit.
- `pir-dxr-evidence.md`: pre-implementation baseline and 2026-12-28 review
  timing clarified; interim `email-metadata` EMAIL caveat marked superseded.
- Checks after edits: `npx vitest run test/docs test/docs/email-metadata-docs.test.ts test/ci/ci.test.ts test/render/ansi.test.ts test/tooling/build-parity.test.ts`
  exited 0 — **20 files passed (20); 213 tests passed (213)**;
  `npm run hygiene` exited 0 — `checked 1330 tracked files and 1055 commits`,
  `ratchet: ok (379 files checked, 14 allowlisted, 54 over soft)`;
  `git diff --check` exited 0; `npx oxfmt --check` on the changed files exited
  0; `git diff --exit-code -- src test/fixtures/build test/tooling/build-parity.test.ts test/report/display-uri-hardening-s9.test.ts dist/index.d.ts`
  exited 0 (no production, parity-fixture/pin or public declaration change).
- Local fixer commit on `main` (not pushed, tagged, staged, archived or
  closed).

## Task 5.2 — Blind review round (2026-12-31)

Inputs: contract (`proposal.md`, `design.md`,
`specs/report-rendering/spec.md`) and implementation diff `c100fb7..544f30e`,
then the fixer diff `d7fe0bc`. Reviewers were read-only. No model names are
recorded.

| Reviewer | Initial verdict | Fix / re-review |
| --- | --- | --- |
| SCR | **FAIL**, 1 blocker: `docs/EMAIL.md:149-152` kept the stale B-025 caveat "lone CR collapsing ... until B-098" and `test/docs/email-metadata-docs.test.ts:159-160` pinned it | Fixed in `d7fe0bc`; **re-review PASS** (targeted 20 files / 213 tests; docs match the shared CR-stripped rule; no assertion weakened). Non-blocking: `openspec/specs/cli-api/spec.md:879` still lists CR as escaped in Azure (outside this change's report-rendering delta; runtime still meets "one inert line"; recorded as spec-sync debt below); bench coherence guard flaked under concurrent host load (host variance, isolated rerun passed) |
| CR (independent second reviewer) | **PASS**, no blockers | Non-blocking notes accepted with reasons (below) |
| DAR | **FAIL**, 2 blockers: stale EMAIL caveat/pin; `docs/BACKLOG.md:1450` Decisions entry still described B-098 as open | Fixed in `d7fe0bc`; **re-review PASS** (`test/docs` 17 files / 116 tests; Decisions annotation keeps history and trigger; Azure docs exact; evidence clarified) |
| STR | **FAIL**, 1 blocker: stale EMAIL doc/pin | Fixed in `d7fe0bc`; **re-review PASS** (`overLimit` files 2,177 / 1,258 / 2,069 lines intact; hygiene ok; no production or pin changes in `d7fe0bc`; docs/test-only diff; B-098 resolved and traceable) |
| SEC | **FAIL**, 2 blockers: stale EMAIL caveat/pin; Azure escaping docs in `docs/CI.md:175-180` and `docs/AGENT-INTERFACE.md:434-436` still described CR as `%0D` | Fixed in `d7fe0bc`; **re-review PASS**. Residual non-blocking: `openspec/specs/cli-api/spec.md:879` spec-sync debt (recorded with trigger below); `src/ci.ts:300` unreachable CR -> `%0D` branch kept as harmless defense |
| PCA | **PASS**, no blockers | Probe regex is a linear single character class; fast-path logic unchanged; CR edge rows valid; quick/full bench medians reproduced with `outputIdentical: true` and `keep` decision; +43 B per bundle under the 2 % stop; ceilings consistent with `floor(x * 1.02)`; no dependency; idempotence/linearity covered. Note: CRLF-heavy inputs now take the scan path (intended; undocumented perf risk recorded accepted) |

CR non-blocking notes and disposition:

- JSDoc wording nit ("Newlines and tabs are kept"): skipped to avoid
  `dist/text.d.ts` / manifest / parity churn; the JSDoc already states CR is
  stripped without a space. Accepted.
- Property callbacks use `strictEqual`: matches the repo parser property tests
  and is strict. Accepted.
- `hasRetainedControl` mirrors `isControl`: acceptable; the properties also
  keep an independent explicit CR assertion. Accepted.
- Reviewer re-ran bench and checks read-only; parity pins/manifest `13e5e7d1…`
  and +43 B bundles verified. No temp-write suites were re-run; gate evidence
  was relied on for those. Accepted.

Trigger assessment: SEC and PCA triggered and passed; CR/DAR/SCR/STR
completed; no report markup/CSS/catalog/client change.

Spec-sync debt ledger (also recorded in the B-098 Decisions entry in
`docs/BACKLOG.md`): `openspec/specs/cli-api/spec.md` still lists CR among the
escaped Azure annotation characters while CR is now stripped before escaping;
reconcile that sentence when the cli-api spec is next synced (trigger:
archive/spec sync or next Azure annotation change). `src/ci.ts:300` keeps the
unreachable CR -> `%0D` branch as harmless defense.

### Final CI evidence and handoff

- `544f30e`: CI run **52889889360** succeeded — all 13 jobs green, including
  the three-engine e2e matrix and `e2e-macos`; Container smoke run
  **52889889439** succeeded (coordinator verified).
- `d7fe0bc`: docs/tests-only fixer commit, local only pending coordinator push;
  the gate rerun after push is CI on the final commit. This task 5.2 handoff
  commit is docs/evidence-only (no production, test, bundle, declaration or
  parity-pin change). No tag, stage, archive, issue close or push was done by
  the implementer; no B-098 tracking issue exists.
