# Design - locale layout gate

## Context

At HEAD `1cfe54d` the German layout block is returned for every non-English
locale. The exact code:

```ts
// src/render/i18n.ts:396-417
/** Scoped shell rules for the German report; empty for English. */
export function localeShellCss(t: Translator): string {
  if ((t.lang.split('-')[0] ?? '').toLowerCase() === 'en') return '';
  return (
    ':lang(de) .statusText{overflow-wrap:anywhere;text-align:center}' +
    ... 16 concatenated rules, 1,168 bytes ...
  );
}
```

The caller appends it to the single inline stylesheet:

```ts
// src/render/html.ts:67-68
// German labels are longer; scoped rules keep the shell inside 320px.
const localeCss = localeShellCss(t);
```

and `html.ts:90` assembles
`<style>${REPORT_CSS}${accent}${localeCss}${trends ? TRENDS_SHELL_CSS : ''}${...}</style>`.

`resolveLocale` (`i18n.ts:78-105`) returns `lang` as the canonical requested tag
(`de`, `de-AT`, …) and `catalog` as the matched supported catalog (`de`). Today
`SUPPORTED_LOCALES` is `en` and `de`, so a non-English, non-German tag cannot
reach `renderRun`: it throws `Unsupported locale` first
(`test/render-locale.test.ts:336-338`). The leak is therefore latent: it would
surface with the first third catalog.

The block has one selector that is not `:lang(de)`-prefixed, the narrow-control
declaration inside a media query:

```css
@media (max-width:560px){.expand{flex-wrap:wrap}html:lang(de){scroll-padding-top:8em}}
```

Everything else in the block is `:lang(de)`-scoped, including the container
query for the Details metadata list, the 560 px Run-panel stack, the
`@container (min-width:260px)` feature-summary rule and the print override.

## Target shape

```ts
// src/render/i18n.ts:396-417
/** Scoped shell rules for the German report; empty for every other locale. */
export function localeShellCss(lang: string): string {
  if ((lang.split('-')[0] ?? '').toLowerCase() !== 'de') return '';
  return ( ...the 1,168-byte block, byte-identical... );
}
```

```ts
// src/render/html.ts:68
const localeCss = localeShellCss(t.lang);
```

Three production decisions:

1. **The parameter is `lang`, not `Translator`.** The function reads exactly one
   field, and the third-locale case must be constructible in a test without
   faking a whole translator. No other caller exists; the function is not
   re-exported from `src/index.ts` and not part of the public declaration.
2. **The gate is the primary subtag `de`, case-insensitive.** That is the
   JavaScript equivalent of the `:lang(de)` range: `:lang(de)` matches `de`,
   `de-AT`, `de-Latn-DE` and any other tag whose language range is German, and
   `resolveLocale` guarantees a canonical `lang`. For today's supported set,
   `catalog === 'de'` and `lang` primary subtag `de` are equivalent (only the
   `de` catalog produces a `de*` tag, and no other catalog does), so the gate
   cannot drift from the catalog.
3. **The block is not edited, moved or re-emitted from `report.css`.** B-066's
   revisit text says "move language layout into the stylesheet pipeline"; doing
   that would add the 1,168 B block to every English report and break this
   change's byte-identity requirement. The user's instruction for this slice is
   to close the leak now with the shipped bytes frozen, so the gate moves and the
   text stays. The stylesheet pipeline (`report.css` → `styles.ts`) is not
   touched.

## Why this is latent

Decision table over the resolved `lang` (the new gate's input). "Block" means
the exact 1,168-byte string; "''" means an empty contribution to `<style>`.

| Input `lang` | Today | After | Shipped report changes? |
| --- | --- | --- | --- |
| `de` | block | block | no — identical bytes |
| `de-AT` | block (non-`en`) | block (primary `de`) | no — identical bytes |
| `de-DE`, `de-Latn-DE` | block | block | no (no catalog ships for them; `de-DE` falls back to `de` and keeps its tag) |
| `DE`, `De-at` | block | block | no (canonicalised upstream; the lowercase fold keeps the helper total) |
| `en` | `''` | `''` | no |
| `en-GB` | `''` | `''` | no (falls back to the `en` catalog) |
| `fr` | block (**leak**) | `''` | no — `fr` cannot be rendered today |
| `fr-CA` | block (**leak**) | `''` | no — same |
| `es` | block (**leak**) | `''` | no — same |
| `''` | block (**leak**) | `''` | no — `lang` is never empty from `resolveLocale`; the row is the helper's defensive boundary |

The two proof obligations follow directly:

- **Nothing that ships moves.** The only inputs a shipped report can produce are
  `en`, `en-*`, `de` and `de-*`; all four columns are unchanged. English never
  received the block, German still receives exactly the same string.
- **Only the synthetic third locale changes.** `fr` (and any non-`en`, non-`de`
  tag) changes from 1,168 B of German CSS to nothing. A full `fr` report cannot
  be produced in this change, so the locale-CSS seam is the honest place to pin
  it.

## The two unscoped-declaration questions

1. **`.expand{flex-wrap:wrap}` is not `:lang(de)`-scoped.** That is safe after
   this change only because the whole block is emitted only for German: a
   non-German document never contains the declaration. Textually scoping it to
   `:lang(de) .expand` would add 9 bytes to every German report, which this
   change forbids. Decision: keep the declaration byte-identical, prove the
   emission gate, and revisit only in a change that is allowed to move German
   bytes. The new test pins the German block hash, so such a change is visible.
2. **The declaration appears redundant.** `report.css:112` already sets
   `.expand { display:flex; flex-wrap:wrap; ... }` globally, so the narrow
   override likely has no visual effect today. It is still removed from scope:
   removal (not rescoping) would shrink every German report and is a layout
   cleanup, not part of the leak. Recorded as a decision with a trigger in
   "Decisions and confirmations".

## Byte and surface proof

- **German block:** 1,168 bytes, SHA-256
  `5e35b7a5ac8fc0245f753becf6327002006ebc4b2459f7584a7b506f2a2122f8`,
  measured on the pre-change tree by extracting the returned string from
  `src/render/i18n.ts:399-416`. The new test carries this hash as a literal; it
  must be green on the unmodified tree for the `de` rows (the latent proof) and
  stays green after the change.
- **English bytes:** nine characterization hashes
  (`test/render-characterization.test.ts`) and two golden snapshots
  (`test/render-golden.test.ts`) already pin full English documents; neither is
  edited.
- **German bytes:** the German report's `<style>` receives `localeShellCss('de')`
  at the same position (`html.ts:90`), and the string is hash-pinned. The German
  locale suite (`test/render-locale.test.ts`), the seam parity suite
  (`test/render-seam.test.ts:225-236`) and the CLI locale suite
  (`test/cli-locale.test.ts:52-82`) stay green unmodified. No new full-document
  suite is added: B-084 already records the overlap between
  `render-characterization`, `render-golden` and `render-incident-html`; the
  hash-pinned seam string plus the existing suites are sufficient for the one
  string this change touches.
- **Public/package surface:** `src/index.ts` untouched; `dist/index.d.ts`
  byte-identical (hash `24F07109C7BEB01F1E9B7A70672D7602A783DC4B5177DC783063036AAF902F66`
  at HEAD); `dist/render/i18n.d.ts` gains `localeShellCss(lang: string): string`
  (internal declaration); tarball entry count unchanged (80 files under `dist`
  at HEAD, no new module).
- **Bundle:** `dist/index.js` (SHA-256
  `3746EC15A725B9CC0A7C2BECD932DE1AF942E525D56D0E51B3C7E2BEEB792668` at HEAD)
  is the only bundle that carries the renderer. Expected direction: flat, a few
  bytes plus a possible esbuild rename cascade. B-088 applies: ±500 B is a
  diagnostic trigger per bundle, a leave is diagnosed and recorded, above 2 %
  stops and triggers PCA.

## Host-row classification (DROP-IN-VALIDATION)

`docs/DROP-IN-VALIDATION.md:12-18` makes the required hosts apply before and
after a change to the report shell, and adds: "A small code change can rely on
the fixture/e2e gate; record in the change why the host rows were not run."

Classification: **report shell, rows apply**. Proposed **written exception**
with substitute evidence, because the change provably moves no shipped report
byte and no layout for `en`/`de`:

- byte identity: the untouched characterization, golden, locale, seam and CLI
  locale suites above, plus the new hash-pinned German block;
- render-level gate: `npm run test:e2e` on Chromium, Firefox and WebKit at 320,
  390, 768, 1024 and 1440 px plus 320 px at 200 % text zoom, with the existing
  German specs (`test/e2e/locale.spec.ts`, `test/e2e/responsive.spec.ts`); the
  German stacked-Run row and 320 px/200 % behaviour are exactly the B-039/B-046
  layout the block owns;
- the DROP-IN precedent for a small change that relies on the fixture/e2e gate
  exists (`docs/DROP-IN-VALIDATION.md:442-451`, `report-size-units`; and
  `:309-319`, `history-window`, for a change with no report-shell effect).

**The exception is not approved by this document.** It is a proposal; the
coordinator accepts or rejects it explicitly and records the decision in
`gate.md`. If it is rejected, the relevant rows for the report shell are re-run
before merge: row 2 (official Cucumber-js host, `out.json`/`out.ndjson`) and row
3 (Playwright movies-app) re-render the recorded artifacts in `en` and `de` and
compare counts and bytes at 1440x900 and 390x844, with print media checked by
emulation. That is a blocker to fold, not an assumption. The other three rows
are not relevant to a renderer-internal CSS gate (no adapter, shim, PDF or email
change); row 1 exercises the shim, which this change does not touch.

## Acceptance criteria

- **AC1 — The German layout is emitted only for German.** `localeShellCss(lang)`
  returns the block exactly for a primary subtag `de` (case-insensitive) and
  `''` for every other input. The table test covers `de`, `de-AT`, `de-DE`,
  `DE`, `De-at`, `en`, `en-GB`, `fr`, `fr-CA`, `es` and `''`. No other caller or
  locale sniff exists in `src/`. Proof: `test/render-locale-css.test.ts`.
- **AC2 — The German block is byte-identical to today.** The returned string for
  `de`/`de-AT` equals the pre-change block: 1,168 bytes, SHA-256
  `5e35b7a5ac8fc0245f753becf6327002006ebc4b2459f7584a7b506f2a2122f8`, with the
  four pinned anchors (`:lang(de) .statusText`, the `@container` `metaList`
  stack, the 560 px `.sizeMeta` override and the print `.featureTable` override)
  and the narrow `html:lang(de)` scroll padding intact. `git diff` shows no edit
  inside the concatenation. Proof: the hash row plus the diff.
- **AC3 — English and German report bytes do not move.** The nine
  characterization hashes, both golden snapshots, the German locale suite, the
  seam parity suite and the CLI locale suite pass unmodified: no snapshot
  regenerated, no fixture changed, no assertion loosened. The English report's
  `<style>` contains no `:lang(de)` rule (as today); the German report's
  `<style>` contains the exact pinned block (as today). Proof: suites green and
  `git status` limited to the change's files.
- **AC4 — Only the synthetic third locale changes.** The Red rows
  `fr`, `fr-CA`, `es` and `''` fail on the unmodified tree (they return the
  block) and pass after the gate; no shipped locale reaches those rows. The
  test file states the synthetic nature of the case in its comment. Proof: the
  Red run recorded in `gate.md`, the Green run after implementation.
- **AC5 — The seam stays one call, and the shell stays under its line budget.**
  `html.ts:68` calls `localeShellCss(t.lang)`; `html.ts` remains at 98 lines and
  no other render file changes. `i18n.ts` changes only the comment, the
  signature and the gate; the block lines are untouched. Proof: diff and line
  count.
- **AC6 — No public, catalog, copy or CLI surface changes.** `src/index.ts`
  untouched; `dist/index.d.ts` byte-identical to the HEAD hash above; no file
  under `src/i18n/locales/` added or edited; no `MessageKey`; no CLI option,
  default, message, exit code, summary, CI, email or PDF byte. `dist/index.js`
  moves per the B-088 rule (diagnose a leave; stop above 2 %); the tarball entry
  count does not change. Proof: hashes, `npm run package:check`, recorded deltas
  in `gate.md`.
- **AC7 — Docs tell the next locale author the rule.** `docs/I18N.md` "Adding a
  locale" gains one bullet: the German layout block is emitted only for the
  German catalog, so a new locale adds its own scoped block and never inherits
  the German one. `docs/ARCHITECTURE.md` and `DESIGN.md` need no edit: neither
  claims that language layout lives in `report.css`, and the `i18n.ts` bullets
  stay true. On ship, B-066 moves to Resolved in `docs/BACKLOG.md` with the gate
  numbers. Proof: diff and a DAR pass.
- **AC8 — The gate and the host classification are recorded.** `npm run
  hygiene` and `npm run check` are green; the browser gate runs for this
  report-shell change (report-level) on Linux and macOS Chromium, Firefox and
  WebKit at the five viewports plus 320 px at 200 % text zoom. The DROP-IN
  classification above is recorded in `gate.md` with the substitute evidence and
  an explicit coordinator decision on the proposed exception; without that
  approval the relevant rows are re-run first.

## Test plan

New file `test/render-locale-css.test.ts` (no existing test edited):

1. **Gate table** (AC1, AC4): one `it` per equivalence class or one table over
   `it.each`; `de`, `de-AT`, `de-DE`, `DE`, `De-at` → the block;
   `en`, `en-GB`, `fr`, `fr-CA`, `es`, `''` → `''`. Red rows: `fr`, `fr-CA`,
   `es`, `''` (today non-empty). The comment names `fr` as the synthetic
   third-locale case and explains that `resolveLocale` rejects it today.
2. **Byte pin** (AC2): `createHash('sha256').update(localeShellCss('de')).digest('hex')`
   equals the literal above; `Buffer.byteLength(..., 'utf8')` is 1,168; the
   string contains the four anchors and `@media (max-width:560px){.expand{flex-wrap:wrap}`;
   `localeShellCss('de-AT')` is identical to `localeShellCss('de')`.
   This row is green before and after the change — the latent proof.
3. **Report wiring** (AC3, AC5): render `test/fixtures/messages/screenshot.ndjson`
   through `renderHtml` once with no locale and once with `locale: 'de'`;
   the English `<style>` slice contains no `:lang(de)` and the German one
   contains the exact pinned block. The English assertion is green today; the
   German one is the call-site proof that the gate receives `t.lang`.
4. Optional defensive row: alphabetically comparable tags (`da`, `el`) return
   `''` — they share no prefix with `de`; the case rows already cover the
   substring trap (`de` inside `de-AT`, not inside `da`).

Run the focused suite, then the untouched byte suites, then `npm run check`.
The browser gate runs `test/e2e/locale.spec.ts` and
`test/e2e/responsive.spec.ts` plus the full suite as CI defines it.

## Data flow

`options.locale` → `createTranslator` → `resolveLocale` → `t.lang` (canonical
tag) and `t.catalog` → `localeShellCss(t.lang)` → `localeCss` → the single
`<style>` string in `renderRun` → one HTML file. The gate reads only `t.lang`;
no catalog lookup, no second resolution and no extra `Intl` call. The email and
PDF paths do not call this function (the email has its own inline styles; the
PDF prints the report).

## Hard parts and risks

- **Byte freeze vs. "gated by `:lang(de)` only".** The unscoped narrow `.expand`
  declaration is inside the block; scoping it textually would move German bytes.
  The design resolves the tension by gating emission (which makes the whole block
  unreachable for every non-German document) and by keeping the block verbatim;
  the decision is written down so a reviewer can judge it, rather than silently
  rescoping or silently leaving it unsaid.
- **A helper signature change could look like API drift.** It is not: the
  function is not exported from `src/index.ts`; the only importer is
  `src/render/html.ts`. The bundle and declaration proofs check this.
- **The synthetic test can drift into a fake.** Passing a raw string is the
  smallest honest seam; the alternative (a cast `{ lang: 'fr' } as Translator`)
  would couple the test to an unused interface. The report-level pair keeps the
  test honest about the real call site.
- **Regional tags.** `:lang(de)` is a range match, and `de-AT` keeps its tag; the
  gate uses the primary subtag, so `de-AT` stays German. The test pins it, and
  the existing regional-fallback scenarios
  (`openspec/specs/localisation/spec.md:107-111`) stay green.
- **No host run by default.** The exception is a proposal with a pending
  approval; if the coordinator says no, rows 2 and 3 run. This is an explicit
  open decision, not an assumed waiver.

## Estimate

3-4 h for two workers: TDD-Red ~45 min (new file, hash measured on the
pre-change tree, Red recorded), implementer ~30 min (two production lines), gate
and proofs ~1 h (focused + byte suites, browser gate, bundle/declaration
measurements), review and fixer ~1 h. No new dependency, no fixture, no new
module.

## ADRs

None needed. The change touches no architecture boundary, trust model, output
format or dependency; it corrects one gate inside an existing foundation module.
ADR 0002 (Node floor), 0003 (name), 0006 (inline attachments) and 0007 (PDF
engine) are unaffected.

## Decisions and confirmations

- **Gate input is `lang`.** Decided here; the function reads exactly one field
  and the third-locale test needs a plain input. Coordinator-level, reversible.
- **No stylesheet-pipeline move.** Decided by the byte-identity requirement of
  this slice; the B-066 revisit text is answered by the gate, not by the move.
- **The unscoped narrow `.expand` rule stays verbatim; the redundant duplicate
  stays.** Revisit trigger: the next change that is allowed to move German
  report bytes (for example a German layout fix or a real third locale); then
  decide whether to scope it with `:lang(de)` or delete it, and update the
  pinned hash in the same change.
- **No spec delta, `skip_specs: true`.** Follows the five internal-seam
  precedents named in `proposal.md`; the existing `report-rendering` requirement
  "Keep German layout usable" remains the normative contract and stays green.
- **Host-row exception proposed, not approved.** See the classification section;
  the coordinator records the decision in `gate.md` before merge.
- **`de-DE` and `de-Latn-DE` rows** are unit-level inputs only; no catalog
  exists for them, `resolveLocale` would fall back to `de` (or reject an
  unsupported variant region), and the table documents the helper's answer, not
  a shipped locale.

## Stop conditions

- `localeShellCss('de')` differs by one byte or one character from the pre-change
  block, or its hash differs.
- Any non-`de*` input returns non-empty CSS, or the German rows stop returning
  the block (including `de-AT`).
- An existing test, fixture, snapshot, hash or golden is edited, skipped or
  regenerated to make this change pass.
- A catalog file, catalog key, copy, CLI option/message, public export or
  `dist/index.d.ts` changes; the tarball entry count changes.
- The diff reaches beyond `src/render/i18n.ts`, `src/render/html.ts`, the new
  test, `docs/I18N.md`, `docs/BACKLOG.md` (resolution row only) and this change
  directory.
- The unscoped narrow `.expand` rule or the redundant duplicate is rescoped,
  removed or moved — that is a byte-moving layout change, not this fix.
- `dist/index.js` leaves the ±500 B diagnostic trigger without a line-by-line
  diagnosis, or exceeds 2 %.
- The host-row exception is treated as approved without the coordinator's
  explicit record.
