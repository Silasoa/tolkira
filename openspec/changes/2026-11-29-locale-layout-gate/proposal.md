# Proposal

## Why

The report shell's German layout block is gated on "not English", not on German.
At HEAD `1cfe54d`:

- `src/render/i18n.ts:396-417` — `localeShellCss(t: Translator)` returns `''`
  only when the primary subtag is `en` (`i18n.ts:398`); every other tag gets the
  whole 1,168-byte block (`i18n.ts:399-416`).
- `src/render/html.ts:67-68` — `renderRun` calls it once and appends the result
  to the inline `<style>` (`html.ts:90`), after `REPORT_CSS` and the accent
  override.
- The block's selectors are `:lang(de)`-scoped, except one narrow-screen
  declaration: `@media (max-width:560px){.expand{flex-wrap:wrap}...}`
  (`i18n.ts:414`). That rule is unscoped, so a non-German report that received
  the block would also receive the German control-wrap behaviour.

`docs/research/architecture-session-2026-11.md:68-71` records the finding as
latent, because only `en` and `de` ship; `docs/BACKLOG.md:63` owns it as B-066
with the trigger "when a third locale is added". The user has chosen to close
the leak now, before that trigger, so the next locale change cannot inherit
German rules. This change therefore ships no user-visible behaviour change: it
removes a latent defect and pins the intended gate so the next locale is built
on a clean seam.

The existing requirement that must stay green is
`openspec/specs/report-rendering/spec.md:2260` ("Keep German layout usable",
scenarios at 2271, 2278 and 2285) together with
`openspec/specs/localisation/spec.md:92` ("Resolve the locale deterministically",
including the `de-AT` regional fallback at 107 and the rejected-locale row at
113). Nothing in this change alters either contract for `en` or `de`.

## What Changes

- `src/render/i18n.ts`: `localeShellCss` takes the resolved `lang` string
  instead of the whole `Translator` (it reads exactly one field today) and
  returns the block only when the primary subtag is `de`, case-insensitive —
  the JavaScript equivalent of the `:lang(de)` range that every rule in the
  block already uses. Every other input returns `''`. The block text itself is
  not edited, not moved and not re-minified: 1,168 bytes, SHA-256
  `5e35b7a5ac8fc0245f753becf6327002006ebc4b2459f7584a7b506f2a2122f8`.
- `src/render/html.ts:68`: one call-site line, `localeShellCss(t.lang)`.
- `test/render-locale-css.test.ts` (new): the locale-CSS table over `de`,
  `de-AT`, `de-DE`, `DE`, `De-at`, `en`, `en-GB`, `fr`, `fr-CA`, `es` and `''`,
  plus the pinned German block hash, its representative rules, and a report-level
  pair (an English report carries no `:lang(de)` rule; a German report carries
  the exact block). The `fr`/`fr-CA` and `''` rows are the Red rows.
- `docs/I18N.md`: one bullet in "Adding a locale" — the German layout block is
  emitted only for the German catalog, so a new locale adds its own scoped block
  instead of inheriting it.
- `docs/BACKLOG.md`: B-066 moves from Open work to Resolved when the change
  ships (task 5.3); the row is not edited in the contract commit.

No production code path, option, default, message, catalog, copy, layout or
report byte moves for `en`, `de` or `de-AT`.

## Capabilities

No spec delta. The change is internal and latent: no shipped locale, CLI, API,
summary, CI, email or PDF behaviour changes, and the German layout contract in
`report-rendering` stays exactly as written. `skip_specs: true` follows the
`2026-11-26-report-pipeline-seam`, `2026-11-28-status-vocabulary`,
`2026-11-28-report-view-split`, `2026-11-28-sidecar-reader` and
`2026-11-29-path-identity` precedents for byte-identical internal seams. The
acceptance criteria are AC1-AC8 in `design.md` and are exercised by
`test/render-locale-css.test.ts`, the untouched byte suites and the browser gate
named in `tasks.md`.

The latent proof the spec must carry is in `design.md` "Why this is latent": the
`en`/`de`/`de-AT` columns are identical before and after, and only the synthetic
`fr` case (a locale that cannot be rendered today) changes from 1,168 bytes of
German CSS to `''`.

## Impact

- Public API: unchanged. `src/index.ts` does not export `localeShellCss` or the
  `Translator`; the function is renderer-internal, so the signature change is not
  observable to a consumer. `dist/index.d.ts` must stay byte-identical.
- Output bytes: unchanged for every shipped locale, and proven — the English
  characterization hashes (`test/render-characterization.test.ts`), the two
  German-unaffected golden snapshots (`test/render-golden.test.ts`), the German
  locale suite (`test/render-locale.test.ts:155-166`), the run/stream parity
  suite (`test/render-seam.test.ts:225-236`) and the CLI locale suite
  (`test/cli-locale.test.ts:52-82`) run unmodified. The new suite pins the
  German block's 1,168 bytes and hash, so the settled block cannot drift.
- Bundle and package: `dist/index.js` carries the renderer, so a tiny delta is
  expected (the gate comparison `=== 'en'` becomes `!== 'de'` and the argument
  becomes `t.lang`); per B-088 the expectation is per bundle, ±500 B is a
  diagnostic trigger (a leave is diagnosed, above 2 % stops and triggers PCA).
  The tarball entry count does not change; `dist/render/i18n.d.ts` gains the
  new parameter type, while the public `dist/index.d.ts` stays byte-identical.
- Test surface: one new file; no existing test, fixture, snapshot or hash is
  edited or regenerated.
- Docs: one bullet in `docs/I18N.md` and the B-066 resolution entry. No changelog
  or version change; this is folded into the next meaningful patch per AGENTS.
- Host rows: the change touches the report shell, so `docs/DROP-IN-VALIDATION.md`
  rows apply by classification. Because no shipped report byte or layout moves,
  `design.md` proposes the written exception the page allows (lines 12-18) with
  substitute evidence, and marks the approval **pending**; if it is not approved,
  the relevant rows are re-rendered before merge.

Out of scope, deliberately:

- adding a third locale, a catalog file, catalog keys, copy or translations; any
  change to `src/i18n/locales/*`, `src/i18n/catalogs.ts` or the CLI supported
  list;
- moving the German block into `report.css`/`styles.ts` (the B-066 revisit text
  says "move language layout into the stylesheet pipeline"); that would change
  every English report by 1,168 B and break the byte-identity requirement of
  this change;
- textually scoping the unscoped narrow `.expand` rule to `:lang(de) .expand`:
  it would move German bytes and is not needed while emission is German-only;
  recorded as a decision with a trigger in `design.md`;
- removing that narrow rule although `report.css:112` already sets
  `flex-wrap:wrap` on `.expand` globally (it appears redundant today): removal
  moves German bytes, so it waits for a change that is allowed to move them;
- the one ICU formatter, the translation pipeline, RTL, a locale switcher, the
  email or PDF paths, and any CLI/API/default/validation change;
- a version bump, changelog entry, tag, stage or publish.

## Tracking

No remote tracking issue is open for this slice; the tracker is the local
backlog row B-066 (`docs/BACKLOG.md:63`) and the architecture finding
(`docs/research/architecture-session-2026-11.md:68-71`). If an issue is opened
for this work, one independent IR runs before it is posted.
