# Design - locale layout gate

> Implementation status (2026-11-29): implemented and green; the host-row
> exception was approved by the user and no host row was run; B-066 stays Open by
> user instruction, so the ship-time "moves to Resolved" steps below are not
> applied. See `gate.md`.

## Context

At the pre-change tree (`0b74f4d`; renderer source identical to `1cfe54d`) the
German layout block is returned for every non-English locale. The exact code:

```ts
// src/render/i18n.ts:396-417
/** Scoped shell rules for the German report; empty for English. */
export function localeShellCss(t: Translator): string {
  if ((t.lang.split('-')[0] ?? '').toLowerCase() === 'en') return '';
  return (
    ':lang(de) .statusText{overflow-wrap:anywhere;text-align:center}' +
    ... 16 concatenated source lines, 1,168 bytes ...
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
`src/render/html.ts` is 99 lines and stays 99.

`resolveLocale` (`i18n.ts:78-105`) returns `lang` as the canonical requested tag
(`de`, `de-AT`, `de-Latn-DE`) and `catalog` as the matched supported catalog
(`de`). Today `SUPPORTED_LOCALES` is `en` and `de`, so a non-English, non-German
tag cannot reach `renderRun`: it throws `Unsupported locale` first
(`test/render-locale.test.ts:336-338`). The leak is therefore latent: when the
first third catalog ships it would add 1,168 B of dead CSS to that report and
expose the unscoped-rule trap, not apply German layout.

The block has 18 rule blocks (19 `:lang(de)` selector occurrences): 17 rule
blocks are `:lang(de)`-scoped, and one selector is not `:lang(de)`-prefixed —
the narrow-control declaration inside a media query:

```css
@media (max-width:560px){.expand{flex-wrap:wrap}html:lang(de){scroll-padding-top:8em}}
```

Everything else is gated: the container query for the Details metadata list, the
560 px Run-panel stack, the `@container (min-width:260px)` feature-summary rule
and the print override. The unscoped declaration duplicates `report.css:112`
(`.expand { display:flex; flex-wrap:wrap; ... }`), so it is redundant in a
German document today, and it was never a German *layout* leak to a third
locale — it is dead weight plus a template for the next mistake. The 17 scoped
rules are inert in a document whose language is not German.

## Target shape

```ts
// src/render/i18n.ts:396-417
/** Scoped shell rules for the German report; empty for every other locale. */
export function localeShellCss(t: { lang: string }): string {
  if ((t.lang.split('-')[0] ?? '').toLowerCase() !== 'de') return '';
  return ( ...the 1,168-byte block, byte-identical... );
}
```

`src/render/html.ts` is untouched: `localeShellCss(t)` still type-checks because
`Translator` is structurally assignable to `{ lang: string }`.

Three production decisions:

1. **The parameter is the structural `{ lang: string }`, not `Translator` and
   not a plain string.** The function reads exactly one field. The structural
   type is the smallest honest seam: it keeps `html.ts` unchanged, it does not
   couple the helper to the translator's methods, and — the deciding point — the
   old body already reads `t.lang`, so the new table can run **before** the
   change and show the real Red rows. A plain `string` parameter would throw
   `TypeError` for every row on the unmodified tree and turn the latent proof
   into a story. The function is not re-exported from `src/index.ts` and not
   part of the public declaration.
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
   touched; the B-066 notes in `gate.md` Handover record the declined move.

## Why this is latent

Decision table over the resolved `lang` (the gate's only input). "Block" means
the exact 1,168-byte string; "''" means an empty contribution to `<style>`.

| Input `lang` | Today | After | Shipped report changes? |
| --- | --- | --- | --- |
| `de` | block | block | no — identical bytes |
| `de-AT` | block (non-`en`) | block (primary `de`) | no — identical bytes |
| `de-DE`, `de-Latn-DE` | block | block | no — requestable today, `resolveLocale` falls back to the `de` catalog and keeps the tag |
| `DE`, `De-at` | block | block | no (canonicalised upstream; the lowercase fold keeps the helper total) |
| `en` | `''` | `''` | no |
| `en-GB` | `''` | `''` | no (falls back to the `en` catalog) |
| `fr` | block (**leak**) | `''` | no — `fr` cannot be rendered today |
| `fr-CA` | block (**leak**) | `''` | no — same |
| `es` | block (**leak**) | `''` | no — same |
| `''` | block (**leak**) | `''` | no — `lang` is never empty from `resolveLocale`; the row is the helper's defensive boundary |

The two proof obligations follow directly:

- **Nothing that ships moves.** The only inputs a shipped report can produce are
  `en`, `en-*`, `de` and `de-*`; all of those columns are unchanged. English
  never received the block, German still receives exactly the same string.
- **Only the synthetic non-German class changes.** `fr`, `fr-CA`, `es` and `''`
  change from 1,168 B of German CSS to nothing. A full `fr` report cannot be
  produced in this change, so the locale-CSS seam is the honest place to pin it.

## Red and latent proof

The new `test/render-locale-css.test.ts` calls the helper with object literals
(`localeShellCss({ lang: 'de' })`, `{ lang: 'fr' }`, …), not with a string.

- **On the unmodified tree** the old body reads `t.lang`, so the suite executes:
  the `de`, `de-AT`, `de-DE`, `DE`, `De-at`, `de-Latn-DE`, `en` and `en-GB` rows
  are green, and the `fr`, `fr-CA`, `es` and `''` rows are red because they
  return the 1,168-byte block. The report-level pair is also green before and
  after: the English `<style>` has no `:lang(de)` and the German one already
  contains the block.
- **The Red phase has one expected error class**, not a runtime one: the new
  test passes `{ lang }` where the old signature says `Translator`, so `tsc`
  reports that argument mismatch once per call site in the new file. Vitest
  executes the suite (types erased); the typecheck gate turns green in task 3.1
  when the parameter widens. This is recorded in `gate.md` and is why the
  production slice is the signature change, not a test cast (a cast would weaken
  the proof).
- **The latent matrix is recorded** in `gate.md` from the Red run, and the same
  rows are green after the change. No expectation is edited between Red and
  Green.

## The unscoped and redundant declarations

1. **The `.expand{flex-wrap:wrap}` declaration is not `:lang(de)`-scoped.** That
   is safe after this change only because the whole block is emitted only for
   German: a non-German document never contains the declaration. It is also
   redundant with `report.css:112` today, so it changes no layout even where it
   applies. Textually scoping it to `:lang(de) .expand` would add 10 bytes to
   every German report, which this change forbids. Decision: keep it
   byte-identical, prove the emission gate, and revisit only in a change that is
   allowed to move German bytes. The new test pins the German block hash, so
   such a change is visible.
2. **The declaration is redundant and stays.** Removing it would shrink every
   German report and is a layout cleanup, not part of the leak. Recorded as a
   decision with a trigger in "Decisions and confirmations".

## Byte and surface proof

- **German block:** 1,168 bytes, SHA-256
  `5e35b7a5ac8fc0245f753becf6327002006ebc4b2459f7584a7b506f2a2122f8`,
  measured on the pre-change tree by extracting the returned string from
  `src/render/i18n.ts:399-416`. The new test carries this hash as a literal; it
  is green before and after (the latent proof).
- **English bytes:** nine characterization hashes
  (`test/render-characterization.test.ts`) and two golden snapshots
  (`test/render-golden.test.ts`) already pin full English documents; neither is
  edited.
- **German bytes:** the German proof is three facts together — the block string
  is verbatim (diff), it is appended at the same position (`html.ts:90`, code
  untouched), and its hash is pinned in the new test. The German locale suite
  (`test/render-locale.test.ts:155-166`) asserts the `@container` rule, not full
  bytes; the seam parity suite (`test/render-seam.test.ts:225-236`) and the CLI
  locale suite (`test/cli-locale.test.ts:52-82`) stay green unmodified. No new
  full-document suite is added: B-084 already records the overlap between
  `render-characterization`, `render-golden` and `render-incident-html`.
- **Public/package surface:** `src/index.ts` untouched; `dist/index.d.ts`
  byte-identical (SHA-256
  `24F07109C7BEB01F1E9B7A70672D7602A783DC4B5177DC783063036AAF902F66`
  at HEAD); `dist/render/i18n.d.ts` gains
  `localeShellCss(t: { lang: string }): string` (internal declaration). The
  tarball has 99 entries at HEAD (80 under `dist`) and does not change, because
  no module or declaration file is added.
- **Bundles:** two bundles carry the renderer, and both are measured (B-088,
  per bundle; ±500 B is the diagnostic trigger, a leave is diagnosed, above 2 %
  stops and triggers PCA):

  | Bundle | HEAD size | HEAD SHA-256 | Carries the block? |
  | --- | --- | --- | --- |
  | `dist/index.js` | 379,092 B | `3746EC15A725B9CC0A7C2BECD932DE1AF942E525D56D0E51B3C7E2BEEB792668` | yes |
  | `dist/cli.js` | 427,914 B | `B6B44CA96C7FE900D4717717B7F6C4B859F0050A89104F3A0CCE091E6A556DF6` | yes |
  | `dist/compat/cucumber-html-reporter.js` | 16,600 B | — | no, externalises `../index.js` |

  Expected direction: a few bytes per carrying bundle, plus a possible esbuild
  rename cascade. A compat delta would be a red flag (the file must stay
  unchanged).

## Host-row classification (DROP-IN-VALIDATION)

Status 2026-11-29: approved by the user; no host row was run; see `gate.md`.

`docs/DROP-IN-VALIDATION.md:12-18` makes the required hosts apply before and
after a change to the report shell, and adds: "A small code change can rely on
the fixture/e2e gate; record in the change why the host rows were not run."

Classification: **report shell, rows apply**. Approved **written exception**
with substitute evidence, because the change provably moves no shipped report
byte and no layout for `en`/`de`:

- byte identity: the untouched characterization, golden, locale, seam and CLI
  locale suites above, plus the new hash-pinned German block;
- render-level gate: `npm run test:e2e` on Chromium, Firefox and WebKit at 320,
  390, 768, 1024 and 1440 px plus 320 px at 200 % text zoom, with the existing
  German specs (`test/e2e/locale.spec.ts`, `test/e2e/responsive.spec.ts`); the
  German stacked-Run row and 320 px/200 % behaviour are exactly the B-039/B-046
  layout the block owns;
- precedent: `report-size-units` records the small-change exception
  (`docs/DROP-IN-VALIDATION.md:442-451`) and says the next release re-runs every
  required row; `0.7-tag-overview` re-rendered all five hosts' recorded
  artifacts for a shell-only change (`:646-681`) and is the template for the
  fallback.

**This document does not approve the exception.** It was a proposal to the
**maintainer/user**, recorded by the coordinator in `gate.md`; the precedent's
approver is the maintainer (`:442-445`). The user approved it on 2026-11-29, so
no host row runs in this slice; if the exception were withdrawn before merge,
all five required rows would re-render their recorded artifacts, as in
`0.7-tag-overview`:
`en` and `de` reports at 1440x900, 390x844 and 320x700 at 200 % text, static
and print media by emulation, one `<main>`, no console/page error and no
request; English bytes against the recorded values, German bytes against a
pre-change render of the same artifact captured for this change (no German
host baseline is on record; the block hash remains the German proof).
That is a blocker to fold, not an assumption. The next tag re-runs the full
matrix regardless (`:12-13`).

## Acceptance criteria

- **AC1 — The German layout is emitted only for German.** `localeShellCss(t)`
  returns the block exactly for a primary subtag `de` (case-insensitive) and
  `''` for every other input. The table test covers `de`, `de-AT`, `de-DE`,
  `DE`, `De-at`, `de-Latn-DE`, `en`, `en-GB`, `fr`, `fr-CA`, `es` and `''`. The
  review fix adds `en-DE` (reachable region case) and `den` (prefix boundary) to
  the empty rows; the twelve rows above remain covered. There
  is no other caller of `localeShellCss` and no other gate for this block in
  `src/` (the number/date English-locale branches (`isEnglish` in `i18n.ts:214`,
  `english` in `client-i18n.ts:20`) are unrelated and stay). Proof:
  `test/render-locale-css.test.ts`.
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
- **AC4 — Only the synthetic non-German class changes.** The Red rows `fr`,
  `fr-CA`, `es` and `''` fail on the unmodified tree (they return the block) and
  pass after the gate; no shipped locale reaches those rows. The test file states
  the synthetic nature of the case in its comment. Proof: the Red and Green runs
  recorded in `gate.md`.
- **AC5 — `html.ts` is untouched and the seam stays one call.** The only
  production file is `src/render/i18n.ts` (comment, signature, gate); the block
  lines are untouched and `src/render/html.ts` remains 99 lines with
  `localeShellCss(t)` at line 68. Proof: diff and line count.
- **AC6 — No public, catalog, copy or CLI surface changes.** `src/index.ts`
  untouched; `dist/index.d.ts` byte-identical to the HEAD hash above; no file
  under `src/i18n/locales/` added or edited; no `MessageKey`; no CLI option,
  default, message, exit code, summary, CI, email or PDF byte. Both
  renderer-carrying bundles move per the B-088 rule (diagnose a leave; stop
  above 2 %); the compat bundle is unchanged; the tarball entry count stays 99.
  Proof: hashes, `npm run package:check`, recorded deltas in `gate.md`.
- **AC7 — Docs tell the next locale author the rule.** `docs/I18N.md` "Adding a
  locale" gains one bullet naming `localeShellCss` and `src/render/i18n.ts`: the
  German layout block is emitted only when the document's primary language
  subtag is `de` (the German catalog and its regional fallbacks), so a new locale
  adds its own scoped block and never inherits the German one. No B-066
  resolution is applied: the corrected reference
  (`src/render/i18n.ts:396-417`, not `src/render/html.ts:65-84`), the declined
  stylesheet-pipeline move and the trigger are recorded in `gate.md` Handover;
  B-066 stays Open by user instruction.
  `docs/ARCHITECTURE.md`, `DESIGN.md` and `docs/CHANGELOG.md` need no edit:
  neither architecture doc claims language layout lives in `report.css`, the
  `i18n.ts` bullets stay true, and the 0.4.0 changelog sentence describes that
  release (today's only non-English report is still German). Proof: diff and a
  DAR pass.
- **AC8 — The gate and the host classification are recorded.** `npm run
  hygiene` and `npm run check` are green; the browser gate runs for this
  report-shell change (report-level) on Linux and macOS Chromium, Firefox and
  WebKit at the five viewports plus 320 px at 200 % text zoom. The DROP-IN
  classification above is recorded in `gate.md` with the substitute evidence and
  the user's approval of the exception; no host row was run. No B-066
  resolution entry was added; the row stays Open by user instruction, before its
  third-locale trigger.

## Test plan

New file `test/render-locale-css.test.ts` (no existing test edited):

1. **Gate table** (AC1, AC4): one table over object inputs. Block:
   `{ lang: 'de' }`, `{ lang: 'de-AT' }`, `{ lang: 'de-DE' }`,
   `{ lang: 'DE' }`, `{ lang: 'De-at' }`, `{ lang: 'de-Latn-DE' }`. Empty:
   `{ lang: 'en' }`, `{ lang: 'en-GB' }`, `{ lang: 'fr' }`, `{ lang: 'fr-CA' }`,
   `{ lang: 'es' }`, `{ lang: '' }`. Red rows: `fr`, `fr-CA`, `es`, `''` (today
   non-empty). The comment names `fr` as the synthetic third-locale case and
   explains that `resolveLocale` rejects it today. The review fix adds
   `{ lang: 'en-DE' }` and `{ lang: 'den' }` to the empty rows; the recorded
   Red rows above are unchanged.
2. **Byte pin** (AC2): `createHash('sha256').update(localeShellCss({ lang: 'de' })).digest('hex')`
   equals the literal above; `Buffer.byteLength(..., 'utf8')` is 1,168; the
   string contains the four anchors and
   `@media (max-width:560px){.expand{flex-wrap:wrap}`;
   `localeShellCss({ lang: 'de-AT' })` is identical to
   `localeShellCss({ lang: 'de' })`. This row is green before and after the
   change — the latent proof.
3. **Report wiring** (AC3, AC5): render
   `test/fixtures/messages/screenshot.ndjson` through `renderHtml` once with no
   locale and once with `locale: 'de'`; the English `<style>` slice contains no
   `:lang(de)` and the German one contains the exact pinned block. Both rows are
   green before and after; they prove the call site receives the resolved `lang`
   and that the block reaches the German document and no other.

Run the focused suite, then the untouched byte suites, then `npm run check`.
The browser gate runs `test/e2e/locale.spec.ts` and
`test/e2e/responsive.spec.ts` plus the full suite as CI defines it.

## Data flow

`options.locale` → `createTranslator` → `resolveLocale` → `t` (canonical `lang`
tag, `catalog`) → `localeShellCss(t)` → `localeCss` → the single `<style>`
string in `renderRun` → one HTML file. The gate reads only `t.lang`; no catalog
lookup, no second resolution and no extra `Intl` call. The email and PDF paths do
not call this function (the email has its own inline styles; the PDF prints the
report).

## Hard parts and risks

- **Byte freeze vs. "gated by `:lang(de)` only".** The unscoped narrow `.expand`
  declaration is inside the block; scoping it textually would add 10 bytes to
  German. The design resolves the tension by gating emission (which makes the
  whole block unreachable for every non-German document) and by keeping the
  block verbatim. The honest claim is "unreachable outside German", not "every
  selector is textually scoped"; the decision is written down so a reviewer can
  judge it.
- **The structural parameter is load-bearing for the proof.** With `string`, the
  pre-change helper throws and the Red matrix would be fiction. With
  `{ lang: string }`, the old body runs and the real Red rows are visible. A
  reviewer must not "simplify" it back to a string before implementation without
  rewriting the Red evidence.
- **A helper signature change could look like API drift.** It is not: the
  function is not exported from `src/index.ts`; the only importer is
  `src/render/html.ts`. The bundle and declaration proofs check this.
- **Regional tags.** `:lang(de)` is a range match, and `de-AT`/`de-Latn-DE` keep
  their tags; the gate uses the primary subtag, so they stay German. The test
  pins both, and the existing regional-fallback scenarios
  (`openspec/specs/localisation/spec.md:107-111`) stay green.
- **No host run in this slice.** The exception was approved by the user with the
  substitute evidence above; no host row runs, and if the exception is withdrawn
  all five rows re-render. The approval is explicit, not an assumed waiver.

## Estimate

3-4 h for two workers: TDD-Red ~45 min (new file, hash and Red matrix measured on
the pre-change tree), implementer ~20 min (one production file: comment,
signature, gate), gate and proofs ~1 h (focused + byte suites, browser gate,
three bundle measurements, declaration/tarball checks), review and fixer ~1 h.
No new dependency, no fixture, no new module.

## ADRs

None needed. The change touches no architecture boundary, trust model, output
format or dependency; it corrects one gate inside an existing foundation module.
ADR 0002 (Node floor), 0003 (name), 0006 (inline attachments) and 0007 (PDF
engine) are unaffected.

## Decisions and confirmations

- **Gate input is `{ lang: string }`.** Decided here; it reads exactly one field,
  keeps `html.ts` untouched and makes the Red rows executable. Coordinator-level,
  reversible.
- **No stylesheet-pipeline move.** Decided by the byte-identity requirement of
  this slice; the B-066 revisit text is answered by the gate, not by the move,
  and the B-066 notes in `gate.md` Handover record the deviation.
- **The unscoped narrow `.expand` rule stays verbatim; the redundant duplicate
  stays.** Revisit trigger: the next change that is allowed to move German
  report bytes (for example a German layout fix or a real third locale); then
  decide whether to scope it with `:lang(de)` or delete it, and update the
  pinned hash in the same change.
- **No spec delta, `skip_specs: true`.** Follows the five internal-seam
  precedents named in `proposal.md`; the existing `report-rendering` requirement
  "Keep German layout usable" remains the normative contract and stays green.
- **Host-row exception approved by the user on 2026-11-29; no host row was
  run.** Recorded in `gate.md`; if the exception is withdrawn, the fallback is
  all five rows on recorded artifacts.
- **`de-DE` and `de-Latn-DE`** are requestable today: `Intl.getCanonicalLocales`
  keeps the tag, `resolveLocale` falls back to the `de` catalog by primary
  subtag, so they get the block before and after. The unit table documents that
  answer; it adds no support claim.
- **The 0.4.0 changelog sentence stays.** "Non-English reports add a small style
  override" describes that release; the only non-English report that ships is
  still German, so it is not false. No changelog entry for an unobservable fix.

## Stop conditions

- `localeShellCss({ lang: 'de' })` differs by one byte or one character from the
  pre-change block, or its hash differs.
- Any non-`de*` input returns non-empty CSS, or a shipped `de*` tag
  (`de`, `de-AT`, `de-DE`, `de-Latn-DE`) stops returning the block.
- The Red matrix recorded in `gate.md` is not actually red on the pre-change
  tree, or a Red expectation is edited after the change.
- An existing test, fixture, snapshot, hash or golden is edited, skipped or
  regenerated to make this change pass.
- A catalog file, catalog key, copy, CLI option/message, public export or
  `dist/index.d.ts` changes; the tarball entry count changes from 99.
- The diff reaches beyond `src/render/i18n.ts`, the new test, `docs/I18N.md`,
  `docs/BACKLOG.md` (resolution row only) and this change directory; in
  particular `src/render/html.ts` must not appear in the diff.
- The unscoped narrow `.expand` rule or its redundant global duplicate is
  rescoped, removed or moved — that is a byte-moving layout change, not this fix.
- `dist/index.js` or `dist/cli.js` leaves the ±500 B diagnostic trigger without
  a line-by-line diagnosis, exceeds 2 %, or `dist/compat/cucumber-html-reporter.js`
  changes at all.
- The host-row exception is recorded as approved without the maintainer/user's
  explicit decision.
