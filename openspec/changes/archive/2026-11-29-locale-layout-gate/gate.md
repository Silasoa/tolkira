# Gate - locale layout gate

## Pre-implementation review (PIR + DXR), 2026-11-29

Both reviewers ran blind and read-only before any production code, against HEAD
`0b74f4d` (renderer source identical to `1cfe54d`) and the contract in this
directory. Three rounds each: first pass, closure, final confirmation. Every
verdict below is the reviewer's own.

### PIR (parity/vision) - FAIL, FAIL on one text defect, PASS

Blockers, all folded:

1. **The Red/latent proof could not run as written.** The first draft changed the
   helper to `localeShellCss(lang: string)` and claimed the `de`/`en` rows were
   green on the unmodified tree. The old body reads `t.lang`, so a string
   argument throws for every row. Folded: the parameter is the structural
   `{ lang: string }`; `html.ts` stays untouched, the old body still runs, the
   `de*`/`en*` rows are green and `fr`/`fr-CA`/`es`/`''` are red before the
   change. The one expected typecheck-error class (one diagnostic per call site)
   is stated instead of a runtime story.

Non-blocking, folded: the leak's impact was overstated (the 17 scoped rules are
inert outside German and the unscoped `.expand` declaration duplicates
`report.css:112`; the fix removes dead bytes and a future-rule trap, not German
layout); the host-row fallback now names all five rows on the
`0.7-tag-overview` template; the approver is the maintainer/user with the
coordinator recording it; the B-066 notes (see Handover) record the declined
stylesheet-pipeline move, the corrected file reference and the early fix of the
leak before the third-locale trigger; the I18N bullet names
`localeShellCss`,
`src/render/i18n.ts` and the primary-subtag gate; AC1 is narrowed to this helper;
`html.ts` is 99 lines; the scoping figure is 10 bytes; `de-Latn-DE` is in the AC
and test table; "synthetic non-German class" replaces "only `fr`"; the German
proof is verbatim block + unchanged position + hash pin (the German locale suite
asserts the `@container` rule, not bytes); tasks 1.2/1.3 record the review order.

Closure round: FAIL on one text defect only — the design said "18
`:lang(de)`-scoped rules", which contradicted the proposal's 18 total. Fixed:
**18 rule blocks, 19 `:lang(de)` selector occurrences, 17 scoped rule blocks +
1 unscoped `.expand`**, in `design.md` and `proposal.md`.

Final: **PIR verdict: PASS - no remaining blocker.** Optional note only: mirror
the "one class / per call site" phrase in `tasks.md` (folded), and use `de*` in
the README/proposal impact lines (folded).

### DXR (developer experience/integration) - FAIL, FAIL on the same count, PASS

Blockers, all folded:

1. **The Red/Green matrix was false under the string signature** (same finding
   as PIR 1). Folded with the structural parameter; DXR re-ran the old body over
   all twelve inputs and confirmed the green/red split.
2. **The bundle proof omitted `dist/cli.js`, which also carries the renderer.**
   Folded: both carrying bundles are named and measured; the compat bundle is
   externalised (`../index.js`) and stated unchanged. B-088 per-bundle rule kept.
3. **`html.ts` is 99 lines, not 98.** Folded: 99, untouched, and in the stop
   conditions.

Non-blocking, folded: `es` in the Red list; `de-Latn-DE` in the test/AC table;
AC1 narrowed to this helper (the `isEnglish` number/date branches stay); the
tarball has 99 entries (80 under `dist`), not 80; the B-066 citation correction
is recorded in the Handover and the declined move recorded; the I18N bullet
names the module and
the gate; task 1.3 stays tied to `gate.md` and task 5.5 adds the handover line;
the scoping figure is 10 bytes; all five host rows are the fallback with the
maintainer approval path; the 0.4.0 changelog sentence is recorded as historical
and left unchanged.

Closure round: FAIL on the same 17-vs-18 count; fixed as above.

Final: **DXR verdict: PASS - no remaining blocker.** Optional notes folded after
the verdict (wording only, no claim change): the `tasks.md` error-class phrase
and `en*`/`de*` in `README.md`/`proposal.md`.

Both reviewers verified independently that the final count, the 1,168 B block,
the hash, the 10-byte scoping figure and the cross-file claims agree.

## Verified facts at HEAD (recorded by both reviewers and this session)

- German block: 1,168 bytes, SHA-256
  `5e35b7a5ac8fc0245f753becf6327002006ebc4b2459f7584a7b506f2a2122f8`; 18 rule
  blocks, 19 `:lang(de)` selector occurrences, 17 scoped rule blocks, one
  unscoped `.expand` selector.
- `src/render/i18n.ts:396-417` gate and block; `src/render/html.ts:68` call,
  `:90` style assembly; `html.ts` 99 lines.
- `report.css:112` already sets `flex-wrap:wrap` on `.expand`, so the narrow
  declaration is redundant today.
- `src/index.ts` exports neither `localeShellCss` nor `Translator`;
  `dist/render/i18n.d.ts` is the only declaration carrying the helper;
  `dist/index.d.ts` SHA-256
  `24F07109C7BEB01F1E9B7A70672D7602A783DC4B5177DC783063036AAF902F66`.
- Bundles: `dist/index.js` 379,092 B /
  `3746EC15A725B9CC0A7C2BECD932DE1AF942E525D56D0E51B3C7E2BEEB792668`;
  `dist/cli.js` 427,914 B /
  `B6B44CA96C7FE900D4717717B7F6C4B859F0050A89104F3A0CCE091E6A556DF6`;
  `dist/compat/cucumber-html-reporter.js` 16,600 B, no block, externalises
  `../index.js`.
- Tarball: 99 entries, 80 under `dist` (DXR verified with `npm pack --dry-run`).
- `openspec validate --strict` passes (DXR). `skip_specs: true` matches the five
  internal-seam precedents.
- `resolveLocale('de-AT')`, `('de-DE')` and `('de-Latn-DE')` fall back to the
  `de` catalog and keep their tag; `fr` is rejected by `SUPPORTED_LOCALES`.

No production code, test run, build or package check was executed in this
session; the change is contract-only by instruction. The Red matrix is derived
from the old body and was executed by DXR; the TDD-Red worker records it again
in this file before the implementation.

## Pre-change baseline measured at `1d7ebb0`

Measured in this session on Windows, Node v26.13.1, npm 10.8.2, from a clean
`npm run build` of the contract commit.

- German block: 1,168 B, SHA-256
  `5e35b7a5ac8fc0245f753becf6327002006ebc4b2459f7584a7b506f2a2122f8`,
  extracted from a rendered German report. Matches the contract literal.
- Report bytes, `test/fixtures/messages/screenshot.ndjson`, title
  `Tolkira report`: English 101,786 B / SHA-256
  `703f6ea5850b10ea38d7c9b8fadb1e47c07f4ac08cfcc293861a594ce6bd36bd`;
  German 103,810 B / SHA-256
  `3e8d284c2da642b80fdc9daa26c45e50c05e447319e425393d03e7cc9e378f36`.
- Bundles: `dist/index.js` 379,092 B /
  `3746EC15A725B9CC0A7C2BECD932DE1AF942E525D56D0E51B3C7E2BEEB792668`;
  `dist/cli.js` 427,914 B /
  `B6B44CA96C7FE900D4717717B7F6C4B859F0050A89104F3A0CCE091E6A556DF6`;
  `dist/compat/cucumber-html-reporter.js` 16,600 B /
  `1E59CA03A59F460DF11B7208E4DC2006BC20BC7BFEFA953DC9EF48A94CDD70B1`.
- `dist/index.d.ts` 1,616 B /
  `24F07109C7BEB01F1E9B7A70672D7602A783DC4B5177DC783063036AAF902F66`.
- Tarball: 99 entries, 80 under `dist`.

## TDD-Red (2026-11-29, pre-change tree `1d7ebb0` + new test only)

Worker: TDD-Red worker, separate from the implementer. It wrote
`test/render-locale-css.test.ts` (98 lines) and no other source or test file;
the coordinator recorded this section in `gate.md`. No existing test, fixture,
snapshot or hash was edited; `src/` was untouched.

- Focused run `npx vitest run test/render-locale-css.test.ts`: **1 file failed,
  15 tests, 4 failed / 11 passed (306 ms)**. The failures are exactly the four
  synthetic rows, each at the table assertion
  `expect(localeShellCss(input)).toBe('')` (line 42):
  - `locale shell CSS gate > emits no German block for "fr"`
  - `... for "fr-CA"`
  - `... for "es"`
  - `... for ""`
  Each received the full 1,168-byte block because the old gate only rejects
  primary subtag `en`. All six `de*` rows, both `en*` rows, the byte pin (1,168
  B, SHA-256 `5e35b7a5…2122f8`, five anchors, `de-AT` equals `de`) and both
  report-wiring rows pass before the change - the latent proof.
- `npx tsc --noEmit`: seven diagnostics, all the expected TS2740 class, one per
  `{ lang }` call site (lines 37 twice, 38, 42, 48, 63, 96): the old parameter is
  `Translator` and the new file passes the structural object. No other new
  diagnostic. This is the only expected Red error class; task 3.1 clears it.
- Regression net on the unmodified tree
  (`render-characterization`, `render-golden`, `render-locale`, `render-seam`,
  `styles`, `i18n`, `cli-locale`, `cli-static`, `cli-pdf`, `email`): **10 files,
  161 tests passed, 790 ms**, no snapshot or hash moved.
- Raw output stayed in the implementation session; this summary is the committed
  record.

## Implementation, Green and gate (2026-11-29)

- **Implementation** `d169cae`: `src/render/i18n.ts` only, 3 insertions / 3
  deletions - the comment, the structural parameter and the primary-subtag
  gate. Every block line is unchanged and outside the changed lines.
  `src/render/html.ts` is untouched: 99 lines, `localeShellCss(t)` at line 68.
  **Docs** `1e66d45`:
  the one `docs/I18N.md` bullet; `docs/BACKLOG.md` was not edited (B-066 stays
  open by instruction). `docs/ARCHITECTURE.md` was not edited: its existing I18N
  link covers the new-locale clause.
- **Red -> Green:** `test/render-locale-css.test.ts` 15/15 passed; the same
  expectations that were red are green, none edited or loosened. After the
  review additions it is 17/17 (14 table rows, the byte pin, two wiring rows).
- **`npm run check`:** green on Windows 11 Pro 10.0.26300, Node v26.13.1, npm
  10.8.2. `i18n:check` 24/24, typecheck clean (both programs), oxlint
  `--max-warnings=0` clean, knip clean, oxfmt 255 files clean, build clean,
  coverage **112 files / 2,298 passed / 22 skipped (2,320) in 12.13 s**.
  Coverage 95.30 % statements / 88.68 % branches / 97.38 % functions / 96.63 %
  lines against the 93/86/95/95 floors.
- **Hygiene:** `npm run hygiene` green before every commit; the final run before
  this record is `checked 989 tracked files and 631 commits; hygiene: ok` (the
  pre-fix run recorded 630 commits).
- **Browser gate** (local Windows 11 Pro 10.0.26300, Node v26.13.1, npm 10.8.2;
  `npm run test:e2e`, Playwright 1.65.1, 2.2 min): chromium **176 passed**,
  firefox **171 passed / 5 skipped**, webkit **171 passed / 5 skipped**; total
  **518 passed / 10 skipped / 0 failed**. The five skips on Firefox and WebKit
  each (Chromium none) are the Chromium-only PDF and print rows. The gate
  exercises the standard matrix 320, 390, 768, 1024 and 1440 px plus 320 px at
  200 % text in `responsive.spec.ts`, the German rows in `locale.spec.ts`,
  `size-diagnostics.spec.ts`, `tags.spec.ts` and `print.spec.ts`.
- **Byte proof** (same fixture, title `Tolkira report`, pre/post the change):

  | Input | Before | After | Verdict |
  | --- | --- | --- | --- |
  | English report | 101,786 B / `703f6ea5…bd36bd` | 101,786 B / `703f6ea5…bd36bd` | identical |
  | German report | 103,810 B / `3e8d284c…378f36` | 103,810 B / `3e8d284c…378f36` | identical |
  | German block | 1,168 B / `5e35b7a5…2122f8` | 1,168 B / `5e35b7a5…2122f8` | identical |

  The German block was extracted from the rendered German report at the same
  call position; `git diff` shows no edit inside the concatenation.
- **Bundles and package (B-088, per bundle):**

  | Artifact | Before | After | Delta |
  | --- | --- | --- | --- |
  | `dist/index.js` | 379,092 B / `3746EC15…92668` | 379,092 B / `7A2D7FB8…B1A7D` | 0 B (0 %) |
  | `dist/cli.js` | 427,914 B / `B6B44CA9…56DF6` | 427,914 B / `A5E803EA…2D7A6` | 0 B (0 %) |
  | `dist/compat/cucumber-html-reporter.js` | 16,600 B / `1E59CA03…D70B1` | 16,600 B / `1E59CA03…D70B1` | 0 B, unchanged |
  | `dist/index.d.ts` | 1,616 B / `24F07109…02F66` | 1,616 B / `24F07109…02F66` | 0 B, byte-identical |

  Diagnosis of the 0 B leave: the gate swaps the comparison operator and the
  two-character locale literal for length-equal text, and esbuild drops the
  changed doc comment, so both carrying bundles keep their byte count and only
  the hash moves; no rename cascade.
  `dist/render/i18n.d.ts` gains `localeShellCss(t: { lang: string }): string`,
  an internal declaration. `npm run package:check` is green (publint strict,
  attw); the tarball stays **99 entries, 80 under `dist`**.

### Final CI (Linux and macOS)

Implementation CI run `46220517636` (workflow CI, event push, commit
`5ee3acde3abf0c2fe32074b9a8b4aeda5c159e8`): conclusion success, all nine jobs
green - hygiene, check (22/24/26), check-windows, workflows, package, e2e and
e2e-macos. `e2e` on ubuntu-latest: **518 passed / 10 skipped**, all three engines
and the standard viewport matrix, 4.9 min. `e2e-macos` on macos-latest: **518
passed / 10 skipped**, same matrix, 2.0 min. `check (24)` on ubuntu: 112 files,
**2,306 passed / 14 skipped (2,320)**; `check-windows`: 112 files, **2,311
passed / 9 skipped (2,320)**. The split is host-dependent symlink/PDF skips, not
a test change; the local Windows full-unit run was 2,298 / 22.

Final CI run `46222284684` (workflow CI, event push, commit
`3c147f6`, the review-fix tree): conclusion success, all nine jobs green. `e2e`
on ubuntu-latest: **518 passed / 10 skipped**, 4.9 min; `e2e-macos` on
macos-latest: **518 passed / 10 skipped**, 4.4 min. `check (24)` on ubuntu: 112
files, **2,308 passed / 14 skipped (2,322)**; `check-windows`: 112 files,
**2,313 passed / 9 skipped (2,322)**. The later record-and-comment commit changes
no production code and no assertion; its CI is this tree plus this record.

After the review-driven test additions, the local gate was re-run on the fixer
tree: `npm run check` **112 files / 2,300 passed / 22 skipped (2,322) in
12.44 s** at the same coverage percentages, the focused suite 17/17, and
`npm run test:e2e` **518 passed / 10 skipped in 2.1 min**. The English/German
report bytes, the German block hash, both carrying bundle hashes, the compat
bundle and `dist/index.d.ts` were re-measured and are identical to the values
above (the fix touches tests and records only).

## Decisions carried into implementation

- **Parameter:** `localeShellCss(t: { lang: string })`; structural, not
  `Translator`, not `string`; `html.ts` untouched. A string would break the Red
  proof; a cast would weaken it.
- **Gate:** primary subtag `de`, case-insensitive, the JS equivalent of
  `:lang(de)`; `de*` tags keep the block.
- **No stylesheet-pipeline move:** it would add 1,168 B to every English report;
  the B-066 notes (see Handover) record the deliberate deviation.
- **Unscoped/redundant `.expand` declaration stays verbatim:** triggering change
  is the next one allowed to move German bytes; it must update the pinned hash.
- **`skip_specs: true`:** internal, byte-identical for shipped locales; the
  `report-rendering` requirement "Keep German layout usable" stays the normative
  contract and must stay green.
- **`de-DE` / `de-Latn-DE`** are requestable today and unchanged; no new support
  claim.
- **0.4.0 changelog sentence** stays historical; no changelog entry for an
  unobservable fix.
- **No spec delta, no release, no version bump.**

## Host-row classification (approved exception)

Classified as a **report-shell** change, so the `docs/DROP-IN-VALIDATION.md` rows
apply. The exception the page allows (lines 12-18) was **approved by the user**
for this change on 2026-11-29, with substitute evidence: the untouched byte
suites, the new hash-pinned German block, the measured pre/post English and
German report bytes and the full browser gate at five viewports plus 320 px at
200 % text. **No host row was run** for this slice; the next tag re-runs the full
matrix regardless, as the `report-size-units` precedent records
(`docs/DROP-IN-VALIDATION.md:442-451`). The five-row fallback in
`0.7-tag-overview` (`:646-681`) remains the template if the exception is
withdrawn before merge.

## Review batch (2026-11-29)

Six blind reviewers ran in parallel, read-only and with disjoint scopes (SCR, CR,
DAR, ILA, UXR, STR), each against the spec and the diff, not the implementer's
self-report. The review-fix commit is `3c147f6`.

First pass:

- **SCR - FAIL** on two record gaps only: the missing hygiene proof and the
  missing Linux/macOS CI record. The code and its acceptance evidence passed.
- **DAR - FAIL** on docs and state only: stale `tasks.md` checkboxes, the
  changelog sentence misdated as 0.5, the contradictory B-066 policy in the
  change records, the stale handover, the host-row status split and the false
  `isEnglish` reference.
- **CR, ILA, UXR, STR - PASS** with non-blocking findings.
- **CMP** was not required: the change is latent and ships no report feature.
  STR ran per the change contract.

Non-blocking findings and dispositions (durable record):

- **CR:** gate character count corrected; Red-worker file wording corrected;
  tasks ticked; the vacuous German wiring assertion got a non-empty guard;
  `en-DE`/`den` added; the I18N wording fixed. The host-row approval is a
  session record held by the coordinator, not independently verifiable from the
  diff; `gate.md` records it.
- **ILA:** `en-DE` (reachable region case) and `den` (prefix boundary) added;
  I18N wording fixed; the design's `isEnglish`/`english` reference corrected;
  design AC1/test-plan row lists updated. The `de-` non-canonical input stays
  unreachable through `resolveLocale`, and the `:lang(de)` equivalence claim
  stays scoped to canonical tags.
- **UXR:** handover replaced; I18N bullet made unambiguous; the knowingly stale
  B-066 row accepted and recorded; the final CI proof added.
- **STR:** shared-helper reuse deferred to B-057 (the sibling
  `render-locale.test.ts` uses the same direct read/parse pattern and
  `docs/BACKLOG.md` assigns test-helper consolidation to B-057); the vacuous
  assertion fixed; the hash-update note added; tasks/handover current. The
  17-test file is proportionate.
- **DAR optional:** test-plan rows updated, hygiene count updated, final CI
  added, the residual "0.5" description reworded. `docs/ARCHITECTURE.md` stays
  unchanged because its existing I18N link covers the new-locale clause; the
  research note remains dated history.

Closure round:

- **SCR - PASS.** Both record blockers closed; the test additions are additive.
- **ILA - PASS.**
- **UXR - PASS.**
- **STR - PASS.**
- **CR - FAIL on two record timing items** (the final CI still cited the parent
  commit, and the hygiene count was one commit behind). Both are fixed in this
  record commit: the `3c147f6` run is recorded above and hygiene is updated.
- **DAR - FAIL on two blockers** (the B-066 policy was still contradictory and
  the non-blocking findings were hidden). Both are fixed in this record commit:
  B-066 is single-policy Open with no resolution entry or prepared closure text,
  and the findings above are durable.

The code and all byte, bundle and package proofs were already green and are
unchanged by the fix; the test file is only strengthened (two boundary rows, a
non-vacuous German assertion, a frozen-hash note) and runs 17 tests. The later
record-and-comment commits change no production code and no assertion.

Final confirmation after the record fixes: **SCR PASS, CR PASS, DAR PASS,
ILA PASS, UXR PASS, STR PASS** - no open blocker.

## Handover (2026-11-29)

Done: contract with the PIR/DXR folds, TDD-Red evidence, implementation
`d169cae`, docs `1e66d45`, local and CI gate, six blind reviews, the closure
round (`3c147f6` plus this record) and the final Linux/macOS CI run.

Remaining user decisions:

- **Accept the shipped slice and archive.** Workers never archive; the user
  approves the archive.
- **B-066 stays Open by user instruction.** No resolution entry was added and
  no closure is pending; the ship-time resolution steps in the contract are not
  applied. The decision record is this section: the live row's correction is
  `src/render/i18n.ts:396-417` (not `src/render/html.ts:65-84`), the
  stylesheet-pipeline move was declined for byte identity, and the unscoped
  `.expand` declaration stays verbatim until the next change that is allowed to
  move German bytes, which scopes or deletes it and updates the pinned hash.
- `docs/BACKLOG.md` row B-066 was knowingly left stale because the user
  instructed that it not be closed or edited; this section is the decision
  record.

## Estimate

3-4 h for two workers (TDD-Red ~45 min, implementer ~20 min, proofs/browser
gate ~1 h, review/fixer ~1 h). Contract work in this session: one change
directory, no source change.
