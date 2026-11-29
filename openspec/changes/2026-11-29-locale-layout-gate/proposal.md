# Proposal

> Implementation status (2026-11-29): implemented and green; the host-row
> exception was approved by the user and no host row was run; B-066 stays Open by
> user instruction, so the ship-time "moves to Resolved" steps below are deferred
> to user acceptance. See `gate.md`.

## Why

The report shell's German layout block is gated on "not English", not on German.
At the pre-change tree (`0b74f4d`; renderer source identical to `1cfe54d`):

- `src/render/i18n.ts:396-417` — `localeShellCss(t: Translator)` returns `''`
  only when the primary subtag is `en` (`i18n.ts:398`); every other tag gets the
  whole 1,168-byte block (`i18n.ts:399-416`).
- `src/render/html.ts:67-68` — `renderRun` calls it once and appends the result
  to the inline `<style>` (`html.ts:90`), after `REPORT_CSS` and the accent
  override.
- The block contains 18 rule blocks; 17 are `:lang(de)`-scoped, and one
  narrow-screen declaration is not:
  `@media (max-width:560px){.expand{flex-wrap:wrap}...}` (`i18n.ts:414`). That
  rule is unscoped. It also duplicates `report.css:112`,
  which already sets `flex-wrap:wrap` on `.expand` globally, so it is redundant
  even inside a German report today.

The honest impact of the leak is therefore smaller than "a third locale would
inherit German layout", but it is still a real defect with two costs:

1. **Dead weight.** Every non-German report would carry 1,168 B of CSS whose 17
   language rules can never match its document language.
2. **A trap.** The one unscoped declaration is redundant today only by luck. The
   next German-only rule added to the block without a `:lang(de)` prefix — a new
   narrow-layout override, for example — would apply to every non-German report.
   Closing the gate now makes the block unreachable outside German, so that
   class of mistake cannot ship.

`docs/research/architecture-session-2026-11.md:68-71` records the finding as
latent, because only `en` and `de` ship; `docs/BACKLOG.md:63` owns it as B-066
with the trigger "when a third locale is added". The user has chosen to close
the leak now, before that trigger. This change therefore ships no user-visible
behaviour change: it removes a latent defect and pins the intended gate so the
next locale is built on a clean seam.

The existing requirement that must stay green is
`openspec/specs/report-rendering/spec.md:2260` ("Keep German layout usable",
scenarios at 2271, 2278 and 2285) together with
`openspec/specs/localisation/spec.md:92` ("Resolve the locale deterministically",
including the `de-AT` regional fallback at 107 and the rejected-locale row at
113). Nothing in this change alters either contract for `en`, `de` or `de-AT`.

## What Changes

- `src/render/i18n.ts`: `localeShellCss` takes `{ lang: string }` instead of the
  whole `Translator` (it reads exactly one field today) and returns the block
  only when the primary subtag is `de`, case-insensitive — the JavaScript
  equivalent of the `:lang(de)` range that every meaningful rule in the block
  already uses. Every other input returns `''`. The block text itself is not
  edited, not moved and not re-minified: 1,168 bytes, SHA-256
  `5e35b7a5ac8fc0245f753becf6327002006ebc4b2459f7584a7b506f2a2122f8`.
  The structural parameter keeps `html.ts` untouched (`localeShellCss(t)`) and is
  what makes the claim below testable before the change.
- `test/render-locale-css.test.ts` (new): the locale-CSS table over `de`,
  `de-AT`, `de-DE`, `DE`, `De-at`, `de-Latn-DE`, `en`, `en-GB`, `fr`, `fr-CA`,
  `es` and `''`, plus the pinned German block hash, its representative rules, and
  a report-level pair (an English report carries no `:lang(de)` rule; a German
  report carries the exact block). The `fr`, `fr-CA`, `es` and `''` rows are the
  Red rows.
- `docs/I18N.md`: one bullet in "Adding a locale" naming `localeShellCss` in
  `src/render/i18n.ts`: the German layout block is emitted only when the
  document's primary language subtag is `de` (the German catalog and its
  regional fallbacks), so a new locale adds its own scoped block instead of
  inheriting the German one.
- `docs/BACKLOG.md`: B-066 was to move from Open work to Resolved on ship
  (task 5.3); by user instruction it stays Open in this slice and the row is not
  edited. The prepared resolution text in `gate.md` Handover notes the declined
  stylesheet-pipeline move and corrects the row's stale file reference
  (`src/render/html.ts:65-84` → `src/render/i18n.ts:396-417`).

No production code path, option, default, message, catalog, copy, layout or
report byte moves for any shipped `en*` or `de*` tag.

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
`en*` and `de*` columns (`en`, `en-GB`, `de`, `de-AT`, `de-DE`, `de-Latn-DE`)
are identical before and after, and only the synthetic non-German class (`fr`,
`fr-CA`, `es`, `''` — no locale of which can be rendered today) changes from
1,168 bytes of German CSS to `''`.

## Impact

- Public API: unchanged. `src/index.ts` does not export `localeShellCss` or the
  `Translator`; the function is renderer-internal, so the signature change is not
  observable to a consumer. `dist/index.d.ts` must stay byte-identical.
- Output bytes: unchanged for every shipped locale, and proven — the English
  characterization hashes (`test/render-characterization.test.ts`), the two
  golden snapshots (`test/render-golden.test.ts`), the German locale suite
  (`test/render-locale.test.ts:155-166`), the run/stream parity suite
  (`test/render-seam.test.ts:225-236`) and the CLI locale suite
  (`test/cli-locale.test.ts:52-82`) run unmodified. The German proof is the
  verbatim 1,168-byte block plus its unchanged call position and the new hash
  pin; the German locale suite itself asserts the `@container` rule, not full
  bytes, and no new full-document suite is added (B-084).
- Bundle and package: two bundles carry the renderer. `dist/index.js` is
  379,092 B (SHA-256 `3746EC15A725B9CC0A7C2BECD932DE1AF942E525D56D0E51B3C7E2BEEB792668`)
  and `dist/cli.js` is 427,914 B (SHA-256
  `B6B44CA96C7FE900D4717717B7F6C4B859F0050A89104F3A0CCE091E6A556DF6`);
  `dist/compat/cucumber-html-reporter.js` externalises `../index.js` and does
  not carry the block, so it stays unchanged. Per B-088 the expectation is per
  bundle, ±500 B is a diagnostic trigger (a leave is diagnosed, above 2 % stops
  and triggers PCA). The tarball has 99 entries at HEAD (80 under `dist`) and
  the count does not change; `dist/render/i18n.d.ts` gains the new parameter
  type, while the public `dist/index.d.ts` stays byte-identical.
- Test surface: one new file; no existing test, fixture, snapshot or hash is
  edited or regenerated.
- Docs: one bullet in `docs/I18N.md`; the prepared B-066 resolution text lives in
  `gate.md` Handover, and `docs/BACKLOG.md` is not edited (B-066 stays Open by
  user instruction). No changelog or version change; this is folded into the next
  meaningful patch per AGENTS. The 0.4.0-localisation changelog sentence
  "Non-English reports add a small style override" stays: it describes that
  release, and today's only non-English report is still German.
- Host rows: the change touches the report shell, so `docs/DROP-IN-VALIDATION.md`
  rows apply by classification. Because no shipped report byte or layout moves,
  `design.md` proposed the written exception the page allows (lines 12-18) with
  substitute evidence. Status 2026-11-29: approved by the user; no host row was
  run; see `gate.md`.

Out of scope, deliberately:

- adding a third locale, a catalog file, catalog keys, copy or translations; any
  change to `src/i18n/locales/*`, `src/i18n/catalogs.ts` or the CLI supported
  list;
- moving the German block into `report.css`/`styles.ts` (the B-066 revisit text
  says "move language layout into the stylesheet pipeline"); that would add the
  1,168 B block to every English report and break the byte-identity requirement
  of this change. The prepared resolution text records the deviation;
- textually scoping the unscoped narrow `.expand` rule to `:lang(de) .expand`:
  it would add 10 bytes to every German report and is not needed while emission
  is German-only; recorded as a decision with a trigger in `design.md`;
- removing that narrow rule although `report.css:112` already sets
  `flex-wrap:wrap` on `.expand` globally (it is redundant today): removal moves
  German bytes, so it waits for a change that is allowed to move them;
- the one ICU formatter, the translation pipeline, RTL, a locale switcher, the
  email or PDF paths, and any CLI/API/default/validation change;
- a version bump, changelog entry, tag, stage or publish.

## Tracking

No remote tracking issue is open for this slice; the tracker is the local
backlog row B-066 (`docs/BACKLOG.md:63`) and the architecture finding
(`docs/research/architecture-session-2026-11.md:68-71`). If an issue is opened
for this work, one independent IR runs before it is posted.
