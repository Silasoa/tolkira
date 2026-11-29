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
coordinator recording it; the B-066 resolution records the declined
stylesheet-pipeline move, the corrected file reference and the early closure
before the third-locale trigger; the I18N bullet names `localeShellCss`,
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
tarball has 99 entries (80 under `dist`), not 80; the B-066 row citation is
corrected and the declined move recorded; the I18N bullet names the module and
the gate; task 1.3 stays tied to `gate.md` and task 5.5 adds the handover line;
the scoping figure is 10 bytes; all five host rows are the fallback with the
maintainer approval path; the 0.5 changelog sentence is recorded as historical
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
`test/render-locale-css.test.ts` (98 lines) and no other file. No existing test,
fixture, snapshot or hash was edited; `src/` was untouched.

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
- Raw output: `%TEMP%/opencode/tolkira-red-output.txt` (local, not committed).

## Implementation, Green and gate (2026-11-29)

- **Implementation** `d169cae`: `src/render/i18n.ts` only, 3 insertions / 3
  deletions - the comment, the structural parameter and the primary-subtag
  gate. Every block line is unchanged and out of the hunk. `src/render/html.ts`
  is untouched: 99 lines, `localeShellCss(t)` at line 68. **Docs** `1e66d45`:
  the one `docs/I18N.md` bullet; `docs/BACKLOG.md` was not edited (B-066 stays
  open by instruction).
- **Red -> Green:** `test/render-locale-css.test.ts` 15/15 passed; the same
  expectations that were red are green, none edited or loosened.
- **`npm run check`:** green on Windows 11 Pro 10.0.26300, Node v26.13.1, npm
  10.8.2. `i18n:check` 24/24, typecheck clean (both programs), oxlint
  `--max-warnings=0` clean, knip clean, oxfmt 255 files clean, build clean,
  coverage **112 files / 2,298 passed / 22 skipped (2,320) in 12.13 s**.
  Coverage 95.30 % statements / 88.68 % branches / 97.38 % functions / 96.63 %
  lines against the 93/86/95/95 floors.
- **Browser gate** (`npm run test:e2e`, Playwright 1.65.1, 2.2 min): chromium
  **176 passed**, firefox **171 passed / 5 skipped**, webkit **171 passed /
  5 skipped**; total **518 passed / 10 skipped / 0 failed**. The five skips per
  engine are the Chromium-only PDF and print rows. The gate exercises the
  standard matrix 320, 390, 768, 1024 and 1440 px plus 320 px at 200 % text in
  `responsive.spec.ts`, the German rows in `locale.spec.ts`,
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

  Diagnosis of the 0 B leave: the gate swaps `=== 'en'` for `!== 'de'` (both
  six characters) and esbuild drops the changed doc comment, so both carrying
  bundles keep their byte count and only their hash moves. No rename cascade.
  `dist/render/i18n.d.ts` gains `localeShellCss(t: { lang: string }): string`,
  an internal declaration. `npm run package:check` is green (publint strict,
  attw); the tarball stays **99 entries, 80 under `dist`**.

## Decisions carried into implementation

- **Parameter:** `localeShellCss(t: { lang: string })`; structural, not
  `Translator`, not `string`; `html.ts` untouched. A string would break the Red
  proof; a cast would weaken it.
- **Gate:** primary subtag `de`, case-insensitive, the JS equivalent of
  `:lang(de)`; `de*` tags keep the block.
- **No stylesheet-pipeline move:** it would add 1,168 B to every English report;
  B-066's resolution records the deliberate deviation.
- **Unscoped/redundant `.expand` declaration stays verbatim:** triggering change
  is the next one allowed to move German bytes; it must update the pinned hash.
- **`skip_specs: true`:** internal, byte-identical for shipped locales; the
  `report-rendering` requirement "Keep German layout usable" stays the normative
  contract and must stay green.
- **`de-DE` / `de-Latn-DE`** are requestable today and unchanged; no new support
  claim.
- **0.5 changelog sentence** stays historical; no changelog entry for an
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

## Open questions at handover

1. **Spec approval:** the user/coordinator approves this contract before the
   TDD-Red worker starts (AGENTS: no production code before approval).
2. **Host-row exception:** approved by the user on 2026-11-29; no host row runs
   for this slice, the substitute evidence above is recorded, and the next tag
   re-runs the full matrix.
3. **Deferred scoping:** confirm that textually scoping the unscoped `.expand`
   declaration (and removing the redundant duplicate) waits for the next
   byte-moving German change, as recorded in `design.md`.

## Estimate

3-4 h for two workers (TDD-Red ~45 min, implementer ~20 min, proofs/browser
gate ~1 h, review/fixer ~1 h). Contract work in this session: one change
directory, no source change.
