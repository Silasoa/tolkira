# Tasks - locale layout gate

Estimate: 3-4 h total (TDD-Red ~45 min, implementer ~30 min, proofs/docs ~1 h,
fixer ~1 h), two workers, no new dependency, no fixture, no new module.

## 1. Contract and pre-implementation review

- [x] 1.1 Finish the change contract: `proposal.md`, this file and `design.md`,
  including AC1-AC8, the decision table over the resolved `lang`, the
  `:lang(de)` equivalence argument, the byte/surface proofs (1,168 B, SHA-256
  `5e35b7a5ac8fc0245f753becf6327002006ebc4b2459f7584a7b506f2a2122f8`), the
  host-row classification and the stop conditions.
- [x] 1.2 Run PIR and DXR in parallel, blind and read-only, before any
  production code. PIR checks parity and vision: no shipped locale, copy or
  layout changes; the fix is latent; the German layout requirement stays as
  written; no over-promise of a third locale; the `:lang(de)`-only claim is
  supported by the emission gate and the recorded unscoped-declaration
  decision. DXR checks the developer and integrator view: the signature change
  is internal, no public export, the hash and line references are exact at
  HEAD, the Red rows are red on the unmodified tree, the byte and bundle proofs
  are measurable, and the host-row exception has an approval path.
- [x] 1.3 Fold every PIR/DXR blocker into the contract before implementation and
  record the verdicts in `gate.md`; commit and push the contract.

## 2. TDD-Red

- [ ] 2.1 Write `test/render-locale-css.test.ts` only: the gate table from
  `design.md` (Green now: `de`, `de-AT`, `en`, `en-GB`; Red now: `fr`, `fr-CA`,
  `es`, `''`; case rows `DE`, `De-at`), the byte pin
  (`localeShellCss('de')` length 1,168, SHA-256 literal above, four anchors,
  the narrow media rule, `de-AT` equal to `de`) and the report-level pair over
  `test/fixtures/messages/screenshot.ndjson` (English `<style>` has no
  `:lang(de)`; German `<style>` contains the exact block). Comment why `fr` is
  synthetic and that `resolveLocale` rejects it today. No existing test file is
  touched.
- [ ] 2.2 Record the Red state: the `fr`/`fr-CA`/`es`/`''` rows fail because the
  unmodified gate returns the block; the byte-pin and English rows are green on
  the unmodified tree (the latent proof). Run the focused suite and paste the
  output into `gate.md`.
- [ ] 2.3 Confirm the regression net green on the unmodified tree:
  `render-characterization`, `render-golden`, `render-locale`, `render-seam`,
  `styles`, `i18n`, `cli-locale`, `cli-static`, `cli-pdf`, `email`; note the
  runtime and that no snapshot or hash moved.

## 3. Implementation (one slice, green and committed)

- [ ] 3.1 In `src/render/i18n.ts` change the comment, the signature
  (`localeShellCss(lang: string)`) and the gate
  (`(lang.split('-')[0] ?? '').toLowerCase() !== 'de'` returns `''`), leaving
  every line of the 1,168-byte block untouched; in `src/render/html.ts:68` pass
  `t.lang`. Check: the 2.1 table green, the block hash unchanged, no other
  source file in the diff.
- [ ] 3.2 Make Red green without deleting, skipping or loosening an assertion;
  full unit suite green; commit.

## 4. Proofs and docs

- [ ] 4.1 Byte proofs (AC2/AC3): `git diff` shows no edit inside the block; the
  German hash row green; characterization and golden suites green with zero
  snapshot updates; no fixture changed. Record the hashes in `gate.md`.
- [ ] 4.2 Package and bundle proofs (AC6): `npm run check` green at the existing
  coverage thresholds; `npm run package:check`; `dist/index.d.ts`
  byte-identical (record the hash comparison); measure `dist/index.js` against
  HEAD and diagnose any leave per B-088 (±500 B diagnostic trigger, 2 % stop);
  confirm the tarball entry count is unchanged. Record the numbers.
- [ ] 4.3 Host-row classification (AC8): write the DROP-IN classification and
  the substitute evidence into `gate.md`; obtain the coordinator's explicit
  accept/reject of the proposed exception. If rejected, re-render the recorded
  Cucumber-js and Playwright artifacts in `en` and `de` at 1440x900 and 390x844
  with print-media emulation before merge and record the result. Do not record
  the exception as approved without that decision.
- [ ] 4.4 Browser gate: this is a report-shell change, so run the full browser
  suite (`npm run test:e2e`) on Chromium, Firefox and WebKit at 320, 390, 768,
  1024 and 1440 px plus 320 px at 200 % text zoom, with the German locale and
  responsive specs. Record counts and skips.
- [ ] 4.5 Docs (AC7): one bullet in `docs/I18N.md` "Adding a locale" stating the
  German layout block is German-only and a new locale adds its own scoped block.
  Leave `docs/ARCHITECTURE.md` and `DESIGN.md` unchanged unless a DAR pass finds
  a false claim; do not restate the block in two places.

## 5. Review and handover

- [ ] 5.1 Run the reviewer set (SCR, CR, DAR, STR, plus ILA because the change
  is localisation-adjacent and UXR because it is report shell); fix findings
  through a separate fixer and re-run the gate. CMP is not a release claim, but
  run it if the coordinator classifies the change as a report feature.
- [ ] 5.2 Update the pinned German block hash only if a reviewer-approved fix
  legitimately moves the block; otherwise treat a hash move as a blocker.
- [ ] 5.3 On ship, move B-066 to Resolved in `docs/BACKLOG.md` with the gate
  numbers; do not open a GitHub issue (the backlog row is the tracker).
- [ ] 5.4 Run `npm run hygiene` before every commit; one logical change per
  commit with a conventional prefix and the change reference. Workers never
  close, archive or publish.

## Stop conditions

- `localeShellCss('de')` or `('de-AT')` differs by one byte from the pre-change
  block, or the pinned block hash differs.
- Any non-`de*` input returns non-empty CSS, or a shipped `de*` tag stops
  returning the block.
- An existing test, fixture, snapshot, hash or golden is edited, skipped or
  regenerated; no assertion is loosened.
- A catalog, copy, CLI, public declaration or `dist/index.d.ts` change appears;
  the tarball entry count changes.
- The diff reaches beyond `src/render/i18n.ts`, `src/render/html.ts`, the new
  test, the two docs files and this change directory.
- The unscoped narrow `.expand` rule or its redundant global duplicate is
  rescoped, removed or moved — that is a byte-moving layout change.
- `dist/index.js` leaves the diagnostic trigger without a recorded diagnosis,
  or exceeds 2 %.
- The host-row exception is recorded as approved without the coordinator's
  explicit decision.
