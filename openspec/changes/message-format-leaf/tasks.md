# Tasks — message-format-leaf

Estimate: 5-6 h total (TDD-Red ≈ 1.5 h, implementer ≈ 2 h, proofs/browser/docs
≈ 1.5-2 h, fixer ≈ 1 h), two workers, no new dependency, no new fixture file.

## 1. Contract and pre-implementation review

- [ ] 1.1 Finish the change contract: `proposal.md`, this file and
  `design.md`, including AC1-AC8, the exact parser line ranges in
  `src/render/i18n.ts`, the catalog scanner range in
  `test/i18n/i18n-catalog.test.ts`, the new leaf interface, the
  browser-parity boundary and the stop conditions.
- [ ] 1.2 Run PIR and DXR in parallel before any production code. PIR checks
  that no user-visible or parity change is claimed, the browser formatter
  split and pinned invalid-parameter behavior are named and untouched, and
  the scope excludes every other B-057 slice. DXR checks that the leaf import
  direction has no cycle, `i18n.ts` keeps its existing export names,
  `render-modules.test.ts` import-list update is exact, the build-parity
  counts/hash claims match `tsconfig.build.json`, the catalog fixture table
  keeps failing with file/key, and the Red state is genuine (missing leaf).
- [ ] 1.3 Fold every PIR/DXR blocker into the contract; record verdicts in the
  change gate evidence file.

## 2. TDD-Red

- [ ] 2.1 Before moving code, verify the planned parity table against the
  current tree (compare `formatMessage` and `createClientFormatter` on all
  shipped `en`/`de` keys with numeric values 0/1/2/5/1234) and record the
  result in the Red evidence file; if any shipped message diverges, stop and
  report it.
- [ ] 2.2 Add `test/i18n/message-format.test.ts` only: structural pin
  (`src/i18n/message-format.ts` exists and imports no project module;
  `src/render/i18n.ts` declares none of the parser/formatter functions and
  imports the leaf), `analyzeMessage` shape/edge/error tests covering plain
  and plural placeholders, branch placeholders, duplicates, `pluralParams`,
  categories, empty text, cached determinism and every invalid family (typed
  through the `MessageInfo` export and using `MAX_MESSAGE_LENGTH`), and the
  cross-formatter parity table over every shipped `en`/`de` catalog key.
  Update `test/render/render-modules.test.ts` expected `i18n.ts` imports to
  `../i18n/catalogs.js` + `../i18n/message-format.js`.
- [ ] 2.3 Replace the local grammar in `test/i18n/i18n-catalog.test.ts` with
  the thin `analyzeMessage` adapter (keeping `where`, active plural categories
  and placeholder parity), leaving all fixture expectations and shipped
  catalog key-count assertions unchanged. Record the Red state: the new test
  cannot collect because the leaf is missing; the catalog test cannot resolve
  `analyzeMessage`; the render-modules import assertion fails. No existing
  assertion is deleted, skipped or loosened.

## 3. Implementation (one slice, green and committed)

- [ ] 3.1 Create `src/i18n/message-format.ts` with the parser node types,
  parse cache, `pluralRules`/`numberFormat` caches, `MAX_MESSAGE_LENGTH`,
  `invalid` through `parse`, `isEnglishLocale` (renamed from `isEnglish`),
  `hashValue`, `paramValue`, `pluralValue`, `formatNodes` and `formatMessage`
  moved verbatim from `src/render/i18n.ts` (lines 12-19, 32-55, 107-279),
  plus `analyzeMessage` walking the parsed tree. Export exactly
  `MAX_MESSAGE_LENGTH`, `MessageInfo`, `analyzeMessage`, `formatMessage` and
  `isEnglishLocale`. Check: new pure tests green; no other production file
  touched yet.
- [ ] 3.2 Rewire `src/render/i18n.ts`: remove the moved bodies; import
  `formatMessage` and `isEnglishLocale`; re-export `formatMessage` under its
  existing name (the catalog test drops its moved `MAX_MESSAGE_LENGTH`
  import); keep locale resolution,
  translator, Intl helpers and `localeShellCss` byte-identical in behavior.
  Make the catalog adapter, structural pin and parity tests green without
  editing any expectation; confirm `client-i18n.ts` is untouched and remains
  import-free. Check: `npm run i18n:check`, i18n tests, render-modules test.
- [ ] 3.3 Run `npm run assets` and confirm generated `client-bundle.ts`,
  `styles.ts` and `catalogs.ts` are byte-identical; run the report
  characterization, golden, incident and render suites unchanged. Commit the
  implementation slice.

## 4. Proofs, browser and docs

- [ ] 4.1 Byte-identity proof (AC5): run `npm run check` (assets, typecheck,
  lint, knip, format, build, coverage); confirm characterization hashes,
  goldens, report parity SHA, summary/CI/email/history/manifest/capabilities/
  help/version pins and `CLIENT_SCRIPT`/`BASELINE_SCRIPT`/CSS/catalog pins are
  unchanged; record coverage and no new suppression.
- [ ] 4.2 Package/bundle proofs (AC6): run `npm run package:check`; re-pin the
  build-parity fixture as an approved build-contract change (one new
  declaration `dist/i18n/message-format.d.ts`, changed `dist/render/i18n.d.ts`)
  and update `test/tooling/build-parity.test.ts` counts 90/106/83/87 →
  91/107/84/88 plus the declaration manifest hash constant; confirm
  `dist/index.d.ts` and public declaration hashes unchanged; record all
  three bundle deltas against ±500 B diagnostic / 2 % stop.
- [ ] 4.3 Browser gate (AC7): run `npm run test:e2e` on Chromium, Firefox and
  WebKit. Browser invalid-parameter tests stay unchanged. No DROP-IN host row
  (no adapter, shell markup, print, PDF, email or shim behavior or output byte
  changes); record the classification for the coordinator.
- [ ] 4.4 Docs (AC8): update `docs/ARCHITECTURE.md` foundation/i18n paragraph,
  `docs/I18N.md` supported-syntax exception and formatter split/parity note,
  and `DESIGN.md` i18n module bullet. No README, changelog, package,
  `GLOSSARY.md` or other doc edit unless a stale claim is directly caused by
  the moved leaf.

## 5. Review and handover

- [ ] 5.1 Run the reviewer set SCR, CR, DAR, STR and ILA; add PCA if a bundle
  delta leaves ±500 B or the change counter reaches three. Fix findings
  through a separate fixer and re-run the gate.
- [ ] 5.2 Run `npm run hygiene` before every commit; one logical change per
  commit with a conventional prefix and a B-057/change reference; explicit
  path staging; no Co-authored-by trailer.
- [ ] 5.3 Handover: record gate results and any deferred follow-up in the
  change evidence; workers do not close, archive or publish. B-057 remains
  open for the other slices.

## Stop conditions

- Any report, email, CLI, summary, CI, history, manifest, capabilities, help
  or version output byte differs → stop; never re-pin here.
- Client script/CSS/catalog bytes or length change, or `client-i18n.ts`
  gains an import → stop.
- Shipped-message parity fails or requires a behavior change → stop and
  report; do not touch client or server invalid-parameter policies.
- Catalog fixture failures or existing assertions are lost/weakened → stop.
- `dist/index.d.ts`/public hash changes, dependency/export change, bundle
  delta above 2 % or unexplained > ±500 B → stop/diagnose.
- A moved body needs an edit beyond export/rename/import lines → re-open the
  design.
