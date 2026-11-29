# Tasks - locale layout gate

Estimate: 3-4 h total (TDD-Red ~45 min, implementer ~20 min, proofs/docs ~1 h,
fixer ~1 h), two workers, no new dependency, no fixture, no new module.

## 1. Contract and pre-implementation review

- [x] 1.1 Finish the change contract: `proposal.md`, this file and `design.md`,
  including AC1-AC8, the decision table over the resolved `lang`, the
  `:lang(de)` equivalence argument, the byte/surface proofs (1,168 B, SHA-256
  `5e35b7a5ac8fc0245f753becf6327002006ebc4b2459f7584a7b506f2a2122f8`, three
  bundles, 99 tarball entries), the host-row classification and the stop
  conditions.
- [x] 1.2 Run PIR and DXR in parallel, blind and read-only, before any
  production code. PIR checks parity and vision: no shipped locale, copy or
  layout changes; the fix is latent; the German layout requirement stays as
  written; no over-promise of a third locale; the "unreachable outside German"
  wording is accurate; the dead-css impact is not overstated. DXR checks the
  developer and integrator view: the signature change is internal, no public
  export, the hash, line, bundle and tarball references are exact at HEAD, the
  Red rows execute on the unmodified tree, the byte/bundle proofs are
  measurable, and the host-row exception has an approval path. Verdicts and
  folds are recorded in `gate.md`.
- [x] 1.3 Fold every PIR/DXR blocker into the contract before implementation,
  run the closure round, and record the final verdicts in `gate.md`; commit and
  push the folded contract.

## 2. TDD-Red

- [ ] 2.1 Write `test/render-locale-css.test.ts` only: the gate table from
  `design.md` with object inputs (Green now: `de`, `de-AT`, `de-DE`, `DE`,
  `De-at`, `de-Latn-DE`, `en`, `en-GB`; Red now: `fr`, `fr-CA`, `es`, `''`),
  the byte pin (`localeShellCss({ lang: 'de' })` length 1,168, the SHA-256
  literal above, four anchors, the narrow media rule, `de-AT` equal to `de`) and
  the report-level pair over `test/fixtures/messages/screenshot.ndjson` (English
  `<style>` has no `:lang(de)`; German `<style>` contains the exact block).
  Comment why `fr` is synthetic and that `resolveLocale` rejects it today. No
  existing test file is touched.
- [ ] 2.2 Record the Red state: the `fr`/`fr-CA`/`es`/`''` rows fail because the
  unmodified gate returns the block; all `de*`/`en*` rows, the byte pin and the
  report pair are green on the unmodified tree (the latent proof). The only
  expected typecheck-error class is the new file's `{ lang }` argument against
  the old `Translator` parameter (one diagnostic per call site); vitest executes
  it, `tsc` turns green after task 3.1.
  Run the focused suite and paste the output into `gate.md`.
- [ ] 2.3 Confirm the regression net green on the unmodified tree:
  `render-characterization`, `render-golden`, `render-locale`, `render-seam`,
  `styles`, `i18n`, `cli-locale`, `cli-static`, `cli-pdf`, `email`; note the
  runtime and that no snapshot or hash moved.

## 3. Implementation (one slice, green and committed)

- [ ] 3.1 In `src/render/i18n.ts` change the comment, the signature
  (`localeShellCss(t: { lang: string })`) and the gate
  (`(t.lang.split('-')[0] ?? '').toLowerCase() !== 'de'` returns `''`), leaving
  every line of the 1,168-byte block untouched. `src/render/html.ts` is not
  edited: `localeShellCss(t)` stays and `Translator` stays structurally
  assignable. Check: the 2.1 table green, the block hash unchanged, no other
  source file in the diff.
- [ ] 3.2 Make Red green without deleting, skipping or loosening an assertion;
  full unit suite green; commit.

## 4. Proofs and docs

- [ ] 4.1 Byte proofs (AC2/AC3): `git diff` shows no edit inside the block; the
  German hash row green; characterization and golden suites green with zero
  snapshot updates; no fixture changed. Record the hashes in `gate.md`.
- [ ] 4.2 Package and bundle proofs (AC6): `npm run check` green at the existing
  coverage thresholds; `npm run package:check`; `dist/index.d.ts`
  byte-identical (record the hash comparison); measure both renderer-carrying
  bundles (`dist/index.js`, `dist/cli.js`) against HEAD and diagnose any leave
  per B-088 (±500 B diagnostic trigger, 2 % stop); confirm
  `dist/compat/cucumber-html-reporter.js` is unchanged and the tarball stays 99
  entries (80 under `dist`). Record the numbers.
- [ ] 4.3 Host-row classification (AC8): write the DROP-IN classification and
  the substitute evidence into `gate.md`; obtain the maintainer/user's explicit
  accept/reject of the proposed exception. If rejected, re-render the recorded
  artifacts of **all five** required rows in `en` and `de` at 1440x900, 390x844
  and 320x700 at 200 % text, static and print media by emulation before merge,
  following the `0.7-tag-overview` template: English bytes against the recorded
  values, German bytes against a pre-change render of the same artifact, one
  `<main>`, no console/page error and no request. Do not record the exception as
  approved without that decision.
- [ ] 4.4 Browser gate: this is a report-shell change, so run the full browser
  suite (`npm run test:e2e`) on Chromium, Firefox and WebKit at 320, 390, 768,
  1024 and 1440 px plus 320 px at 200 % text zoom, with the German locale and
  responsive specs. Record counts and skips.
- [ ] 4.5 Docs (AC7): one bullet in `docs/I18N.md` "Adding a locale" naming
  `localeShellCss` and `src/render/i18n.ts` and stating the primary-subtag `de`
  gate (German catalog and regional fallbacks); a new locale adds its own scoped
  block. Leave `docs/ARCHITECTURE.md`, `DESIGN.md` and `docs/CHANGELOG.md`
  unchanged unless a DAR pass finds a false claim.

## 5. Review and handover

- [ ] 5.1 Run the reviewer set (SCR, CR, DAR, STR, plus ILA because the change
  is localisation-adjacent and UXR because it is report shell); fix findings
  through a separate fixer and re-run the gate. CMP is not a release claim, but
  run it if the coordinator classifies the change as a report feature.
- [ ] 5.2 Update the pinned German block hash only if a reviewer-approved fix
  legitimately moves the block; otherwise treat a hash move as a blocker.
- [ ] 5.3 On ship, move B-066 to Resolved in `docs/BACKLOG.md` with the gate
  numbers, the corrected file reference (`src/render/i18n.ts:396-417`), the note
  that the stylesheet-pipeline move was declined for byte identity, and that the
  row was closed early at the user's request before its third-locale trigger.
  Do not open a GitHub issue (the backlog row is the tracker).
- [ ] 5.4 Run `npm run hygiene` before every commit; one logical change per
  commit with a conventional prefix and the change reference.
- [ ] 5.5 Handover: the user approves archive; workers never close, archive,
  merge or publish. B-066 is resolved by this change only when the user accepts
  the shipped slice.

## Stop conditions

- `localeShellCss({ lang: 'de' })` or `({ lang: 'de-AT' })` differs by one byte
  from the pre-change block, or the pinned block hash differs.
- Any non-`de*` input returns non-empty CSS, or a shipped `de*` tag stops
  returning the block.
- The Red matrix recorded in `gate.md` is not red on the pre-change tree, or a
  Red expectation is edited after the change.
- An existing test, fixture, snapshot, hash or golden is edited, skipped or
  regenerated; no assertion is loosened.
- A catalog, copy, CLI, public declaration or `dist/index.d.ts` change appears;
  the tarball entry count moves from 99.
- The diff reaches beyond `src/render/i18n.ts`, the new test, the two docs files
  and this change directory; `src/render/html.ts` must not appear in the diff.
- The unscoped narrow `.expand` rule or its redundant global duplicate is
  rescoped, removed or moved — that is a byte-moving layout change.
- `dist/index.js` or `dist/cli.js` leaves the diagnostic trigger without a
  recorded diagnosis, or exceeds 2 %; the compat bundle changes at all.
- The host-row exception is recorded as approved without the maintainer/user's
  explicit decision.
