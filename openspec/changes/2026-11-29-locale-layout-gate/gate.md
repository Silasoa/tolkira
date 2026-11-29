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

## Host-row classification (proposed, pending)

Classified as a **report-shell** change, so the `docs/DROP-IN-VALIDATION.md` rows
apply. The contract proposes the written exception the page allows (lines 12-18)
with substitute evidence: the untouched byte suites, the new hash-pinned German
block and the full browser gate at five viewports plus 320 px at 200 % text.

**This exception is not approved.** It is a proposal to the maintainer/user,
recorded here; the precedent's approver is the maintainer
(`docs/DROP-IN-VALIDATION.md:442-445`). If rejected, all five required rows
re-render their recorded artifacts before merge as in `0.7-tag-overview`
(`:646-681`): `en` and `de` at 1440x900, 390x844 and 320x700 at 200 % text,
static and print by emulation, English bytes against the recorded values, German
bytes against a pre-change render of the same artifact. The next tag re-runs the
full matrix regardless.

## Open questions at handover

1. **Spec approval:** the user/coordinator approves this contract before the
   TDD-Red worker starts (AGENTS: no production code before approval).
2. **Host-row exception:** accept or reject the written exception above; without
   approval, all five rows re-render first.
3. **Deferred scoping:** confirm that textually scoping the unscoped `.expand`
   declaration (and removing the redundant duplicate) waits for the next
   byte-moving German change, as recorded in `design.md`.

## Estimate

3-4 h for two workers (TDD-Red ~45 min, implementer ~20 min, proofs/browser
gate ~1 h, review/fixer ~1 h). Contract work in this session: one change
directory, no source change.
