# Tasks — feature-layout-planner

Estimate: 7-8 h total (TDD-Red ≈ 2 h, implementer ≈ 2 h, proofs/browser/docs
≈ 2 h, fixer ≈ 1-2 h), two workers, no new dependency, no new fixture.

## 1. Contract and pre-implementation review

- [ ] 1.1 Finish the change contract: `proposal.md`, this file and
  `design.md`, including AC1-AC8, the exact layout line ranges in
  `src/render/scenarios.ts`, the `planFeature` interface, the target layer map
  with every existing edge checked, and the stop conditions.
- [ ] 1.2 Run PIR and DXR in parallel before any production code. PIR checks
  that no user-visible or parity change is claimed, no B-057 sibling is
  absorbed and the new module is a report-renderer internal seam under ADR
  0005. DXR checks that the moved algorithm matches the real code, the new
  layer numbering preserves every existing `from < to` edge, the exact module
  set and build-parity claims match `tsconfig.build.json`, the Red state is
  genuine (missing module + module-set pin), and the export names compile
  against `scenarios.ts` and `test/render/render-modules.test.ts`.
- [ ] 1.3 Fold every PIR/DXR blocker into the contract; record verdicts in the
  change gate evidence file.

## 2. TDD-Red

- [ ] 2.1 Add `test/render/feature-layout.test.ts` only: pure tests for
  `planFeature` covering `idIndex` from ordered `scenarios`, standalone and
  outline `order`/`ruleId`, outline grouping by `outline.id` and row order by
  `examplesIndex`/`exampleIndex`, worst-executed outline/rule-block status,
  status-then-order sorting at both levels, rule-block min order, empty
  input, tie stability and input non-mutation. Include the structural import
  check for the new module.
- [ ] 2.2 Update the structural pins in the same Red slice:
  `test/render/render-modules.test.ts` layer map
  (`feature-layout: 5`, `steps: 6`, `attachments/baseline: 7`, `format: 8`,
  `types: 9`), exact module set, and the `scenarios.ts` ≤ 600-line pin;
  `test/tooling/module-layout.test.ts` `RENDER_MODULES` adds
  `feature-layout.ts` in sorted position. No other test file is touched.
- [ ] 2.3 Record the red state: the new test cannot collect because
  `src/render/feature-layout.ts` is missing; the module-set assertion fails;
  the scenarios line pin fails at 713 lines. Confirm the byte harness is
  green on the unmodified tree (`render-characterization`, `render-golden`,
  incident and render suites); paste outputs in the Red evidence.

## 3. Implementation (one slice, green and committed)

- [ ] 3.1 Create `src/render/feature-layout.ts`: move `RenderItem`/`RuleBlock`
  as `LayoutItem`/`LayoutRuleBlock`, add `FeatureLayout`, move the layout
  block from `src/render/scenarios.ts:590-687` verbatim into `planFeature`,
  keep the same Map insertion order, `worstExecutedStatus` calls,
  `compareStatus` sorts, `Math.min` order and returned `idIndex`/`topItems`.
  Imports only report types/status and `./format.js`.
- [ ] 3.2 Rewire `src/render/scenarios.ts`: import `planFeature` and the
  layout types from `./feature-layout.js`; delete the layout interfaces and
  computation; render `layout.topItems` with `layout.idIndex`; type
  `renderFeatureItem`/`renderRuleBlock` with the imported layout types; change
  the `displayUri` import to `../display-path.js`. Keep every markup line
  identical. Check: new pure tests, structural pins, `npm run check`, all
  render/model suites; confirm `git diff -M` shows the moved algorithm
  unedited beyond type/name/return lines.
- [ ] 3.3 Make Red green without deleting, skipping or loosening an assertion.
  Verify `src/render/scenarios.ts` is ≤ 600 ratchet lines and the full test
  suite is green; commit the implementation slice.

## 4. Proofs, browser and docs

- [ ] 4.1 Byte-identity proof (AC4): full unit suite and coverage; confirm
  characterization hashes, goldens, report parity SHA, summary/CI/email/
  history/manifest/capabilities/help/version pins and client/CSS/catalog pins
  unchanged; no fixture or golden regenerated; `npm run assets` leaves
  generated modules byte-identical.
- [ ] 4.2 Package/bundle proofs (AC6): `npm run package:check`; re-pin the
  build-parity fixture as an approved build-contract change (new
  `dist/render/feature-layout.d.ts`; manifest hash) and update the counts
  90/106/83/87 → 91/107/84/88 and constants in
  `test/tooling/build-parity.test.ts`; verify `dist/render/scenarios.d.ts`,
  `dist/index.d.ts` and public declaration hashes unchanged; record all
  bundle deltas (`cli`, `index`, both compat) against ±500 B diagnostic and
  2 % stop.
- [ ] 4.3 Browser gate (AC7): `npm run test:e2e` on Chromium, Firefox and
  WebKit at the standard viewport matrix because the report renderer is
  touched. No DROP-IN host row (no adapter, shell markup/CSS, print, PDF,
  email, shim or output-byte change); record the classification for the
  coordinator, who may require rows 1 and 3 if disputed.
- [ ] 4.4 Docs (AC8): add `feature-layout.ts` to the renderer module map and
  layer sentence in `docs/ARCHITECTURE.md` (scenarios description points to
  the planner); update the renderer modules list/order in `DESIGN.md`. No
  README, changelog, package, `docs/I18N.md`, `GLOSSARY.md` or other doc edit.

## 5. Review and handover

- [ ] 5.1 Run the reviewer set SCR, CR, DAR, STR; add PCA if a bundle delta
  leaves ±500 B or the change counter reaches three. Fix findings through a
  separate fixer and re-run the gate.
- [ ] 5.2 Run `npm run hygiene` before every commit; one logical change per
  commit with a conventional prefix and a B-057/change reference; explicit
  path staging; no Co-authored-by trailer.
- [ ] 5.3 Handover: record gate results and any deferred follow-up in the
  change evidence; workers do not close, archive or publish. B-057 remains
  open for the other slices.

## Stop conditions

- Any report, summary, CI, email, history, manifest, capabilities, help,
  version or client/CSS/catalog byte differs → stop; never re-pin here.
- A golden, characterization hash or existing render/model/e2e expectation
  needs editing → stop.
- `src/render/scenarios.ts` stays above 600 ratchet lines or the planner
  imports markup, i18n, DOM, summary or client modules → stop.
- A layout rule requires a logic edit beyond the type/name rename and the
  returned `idIndex`/`topItems` object → re-open the design.
- The layer map or exact module set cannot be updated without weakening an
  existing edge/assertion → stop.
- `dist/index.d.ts`/public hash changes, dependency/export change, bundle
  delta above 2 % or unexplained > ±500 B → stop/diagnose.
- A new root allowlist entry, suppression directive or dependency is needed →
  stop; the new file lives in `src/render/`.
