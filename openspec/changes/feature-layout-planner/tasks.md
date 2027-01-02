# Tasks — feature-layout-planner

Estimate: 7-8 h total (TDD-Red ≈ 2 h, implementer ≈ 2 h, proofs/parity/browser/
docs ≈ 2 h, fixer ≈ 1-2 h), two workers, no new dependency, no new fixture.
This change lands after `message-format-leaf` and rebases on its landed
counts/pins.

## 1. Contract and pre-implementation review

- [ ] 1.1 (max 2 h) Finish the change contract: `proposal.md`, this file and
  `design.md`, including AC1-AC8, the exact layout/comment line ranges in
  `src/render/scenarios.ts` (interfaces 452-468, comment 588-589, layout
  590-687), the 596-598 line arithmetic and compact imports,
  `planFeature` interface, target layer map with every existing edge checked,
  edge rows, build-parity re-record policy and stop conditions.
- [ ] 1.2 (max 2 h) Run PIR and DXR in parallel before any production code.
  PIR checks that no user-visible or parity change is claimed, no B-057
  sibling is absorbed and the new module is a report-renderer internal seam
  under ADR 0005. DXR checks that the moved algorithm matches the real code,
  the new layer numbering preserves every existing `from < to` edge, the
  exact module set and build-parity claims match `tsconfig.build.json` and
  every pinned test file, the Red state is genuine (missing module +
  module-set pin), the export names/one-line type import compile against
  `scenarios.ts`, and `knip` is satisfied by `FeatureLayout` consumed in the
  new test.
- [ ] 1.3 (max 2 h) Fold every PIR/DXR blocker into the contract; record
  verdicts, resolutions, sequencing/base counts and the coordinator's
  accepted `skip_specs`, parity re-record and DROP-IN decisions in
  `openspec/changes/feature-layout-planner/gate-evidence.md`.

## 2. TDD-Red

- [ ] 2.1 (max 2 h) Add `test/render/feature-layout.test.ts` only: pure tests
  for `planFeature` covering `idIndex` from ordered `scenarios`, standalone
  and outline `order`/`ruleId`, outline grouping by `outline.id` and row
  order by `examplesIndex`/`exampleIndex`, outline/rule status through
  `worstExecutedStatus`, status-then-order sorting at both levels, rule-block
  min order, empty input, tie stability and input non-mutation. Include:
  - a minimal fixture/order table (e.g. two scenarios `s1 failed` and
    `s2 passed` in `feature.scenarios`, passed `scenarios` order
    `[s2, s1]` giving `idIndex {s2:0, s1:1}` and top items `[s1, s2]`; an
    outline with rows `[example #2, example #1]` ordering `#1.1` before
    `#1.2` and taking the worst executed row status; a rule with mixed
    `passed`/`failed`/unexecuted rows whose block order is the minimum item
    order and status is the worst executed status; an outline item inside a
    rule block);
  - the edge rows: unexecuted outline/rule rows ignored by
    `worstExecutedStatus` (all unexecuted → `unknown`, unexecuted never
    worsens an executed result), an outline group keeps the first row's
    outline metadata, and the defensive `ruleId` present without a `rule`
    object (`scenarios.ts:656-660`) stays top-level;
  - the structural import check for the new module and a typed use of
    `FeatureLayout` so all exports stay consumed.
- [ ] 2.2 (max 2 h) Update the structural pins in the same Red slice:
  `test/render/render-modules.test.ts` layer map (`feature-layout: 5`,
  `steps: 6`, `attachments/baseline: 7`, `format: 8`, `types: 9`), exact
  module set, and the `scenarios.ts` ≤ 600-line pin; `test/tooling/module-layout.test.ts`
  `RENDER_MODULES` adds `feature-layout.ts` in sorted position. No other test
  file is touched in Red.
- [ ] 2.3 (max 2 h) Record the red state in
  `openspec/changes/feature-layout-planner/red-run.md`: the new test cannot
  collect because `src/render/feature-layout.ts` is missing; the module-set
  assertion fails; the scenarios line pin fails at 713 lines. Confirm the
  byte harness is green on the implementation base (`render-characterization`,
  `render-golden`, incident and render suites) and record the landed
  `message-format-leaf` base counts/manifest/baseline label; paste outputs in
  `red-run.md`.

## 3. Implementation (one slice, green and committed)

- [ ] 3.1 (max 2 h) Create `src/render/feature-layout.ts`: move
  `RenderItem`/`RuleBlock` as `LayoutItem`/`LayoutRuleBlock`, add
  `FeatureLayout`, move comment `scenarios.ts:588-589` into the planner
  JSDoc/comment, move layout block `scenarios.ts:590-687` verbatim into
  `planFeature`, keep the same Map insertion order, `worstExecutedStatus`
  calls, `compareStatus` sorts, `Math.min` order and returned
  `idIndex`/`topItems`. Imports only report types/status and `./format.js`.
- [ ] 3.2 (max 2 h) Rewire `src/render/scenarios.ts`: import `planFeature`
  and `LayoutItem`, `LayoutRuleBlock` on a single compact one-line type
  import (71 cols); delete interfaces/comment/layout block; render
  `layout.topItems` with `layout.idIndex`; type
  `renderFeatureItem`/`renderRuleBlock` with imported layout types; change
  `displayUri` import to `../display-path.js`. Verify the exact line
  arithmetic (expected 596-598 ratchet lines, at or below 600), keep every
  markup line identical, and confirm `knip` sees `FeatureLayout` consumed by
  the new test.
- [ ] 3.3 (max 2 h) Make Red green without deleting, skipping or loosening an
  assertion. Verify `src/render/scenarios.ts` is at or below 600 ratchet
  lines and the focused/full unit suite is green; commit the implementation
  slice locally after `npm run hygiene`.

## 4. Proofs, parity, browser and docs

- [ ] 4.1 (max 2 h) Byte-identity proof (AC4): full unit suite and coverage;
  record the pre-update parity baseline facts in
  `openspec/changes/feature-layout-planner/gate-evidence.md` (landed sibling
  base counts/manifest/baseline label, public hashes, report SHA and four
  bundle preChange/ceiling pairs); confirm characterization hashes, goldens,
  report parity SHA, summary/CI/email/history/manifest/capabilities/help/
  version pins and client/CSS/catalog pins unchanged; `npm run assets` leaves
  generated modules byte-identical.
- [ ] 4.2 (max 2 h) Package/bundle and build-parity re-record (AC6): record
  the change-approval record for the parity re-record in
  `openspec/changes/feature-layout-planner/gate-evidence.md`, then run
  `npm run build` and `npm run package:check`; use the approved path only
  (through npm, never direct script on Windows). Record the re-measured base;
  on the expected post-`message-format-leaf` base run:
  `npm run parity:update -- "--baseline=feature-layout-planner over message-format-leaf over 0.11.0 release on email-default-wrap over tagged-pdf over pdf-os-sandbox over pdf-size-warning over pdf-footer-text over pdf-paper custom paper on 0.10.0 release on 0.9.0 baseline 2b57000"`
  (preserve `0.9.0`/`2b57000`; adapt the label only to the actual landed
  base). Inspect the `test/fixtures/build/parity.json` diff: confirm public
  hashes/report SHA unchanged (else stop), exactly
  `dist/render/feature-layout.d.ts` added, `dist/render/scenarios.d.ts`
  unchanged, and expected counts — single-slice 90/106/83/87 → 91/107/84/88
  (`.d.ts` 82→83), expected post-sibling 91/107/84/88 → 92/108/85/89
  (`.d.ts` 83→84, non-map 88→89). If all four JS bundles are byte-identical
  keep existing preChange/ceiling numbers and update only counts/hashes/label;
  if any shifts, diagnose/record old→new deltas (±500 B diagnostic, >2 % stop)
  and update bundle pins consistently. Update every named pin:
  `test/tooling/build-parity.test.ts` (`EXPECTED_MANIFEST_SHA256` :20-21,
  baseline tokens :180-181, dist :182,184,247,249, tarball :185,187, non-map
  :193, declarations/hash :198-199,252,290, `.d.ts` :253-255, bundles
  :212-227 only per outcome; public/report hashes unchanged);
  `test/report/display-uri-hardening-s9.test.ts` line-neutrally at exactly
  2,069 lines (:1925-1929 updated counts + measured manifest prefix,
  :1937-1944 ceilings only per outcome; keep display-path prefix/public index
  hash/report prefix); `test/pdf/pdf-size-warning-api.test.ts`
  (:198-199 measured manifest hash; keep `dist/pdf.d.ts` hash). Record all
  measurements and pin diffs in `gate-evidence.md`.
- [ ] 4.3 (max 2 h) Browser gate and DROP-IN (AC7/AC8): `npm run test:e2e` on
  Chromium, Firefox and WebKit at the standard viewport matrix because the
  report renderer is touched. Record the coordinator-accepted no-host-row
  exception reason (all observable output bytes identical; no adapter, shell
  markup/CSS, print, PDF, email, shim or output-byte change) in
  `openspec/changes/feature-layout-planner/gate-evidence.md`; rows 1 and 3
  only if revoked.
- [ ] 4.4 (max 2 h) Docs (AC8): update `docs/ARCHITECTURE.md` renderer
  module-map sentence "below them `scenarios.ts`, `steps.ts` and the
  `attachments.ts`/`baseline.ts` pair sit on three further layers, in that
  order" to four further layers naming `feature-layout.ts`, and the
  `scenarios.ts` description (:327-331) to name the layout planner; update
  `DESIGN.md` renderer module list (add `feature-layout.ts` bullet) and the
  peer sentence at :185-188 to four further layers naming
  `feature-layout.ts`. No README, changelog, package, `docs/I18N.md`,
  `GLOSSARY.md` or other doc edit.

## 5. Review and handover

- [ ] 5.1 (max 2 h) Run the reviewer set SCR, CR, DAR, STR; add PCA if a
  bundle delta leaves ±500 B or the change counter reaches three. Fix
  findings through a separate fixer and re-run the gate; record final
  verdicts in `openspec/changes/feature-layout-planner/gate-evidence.md`.
- [ ] 5.2 (max 2 h) Run `npm run hygiene` before every commit; one logical
  change per commit with a conventional prefix and a B-057/change reference;
  explicit path staging; no Co-authored-by trailer.
- [ ] 5.3 (max 2 h) Handover: record gate results and deferred follow-ups in
  `openspec/changes/feature-layout-planner/gate-evidence.md`; workers do not
  close, archive or publish. B-057 remains open for the other slices.

## Stop conditions

- Any report, summary, CI, email, history, manifest, capabilities, help,
  version or client/CSS/catalog byte differs → stop; never re-pin here.
- A golden, characterization hash or non-approved render/model/e2e
  expectation needs editing → stop (only approved parity-pin files and
  structural pins in the file table may change, only measured pins).
- `src/render/scenarios.ts` remains above 600 ratchet lines or the planner
  imports markup, i18n, DOM, summary or client modules → stop.
- A layout rule requires a logic edit beyond the type/interface rename,
  moved comment and returned `idIndex`/`topItems` object → re-open the design.
- The layer map or exact module set cannot be updated without weakening an
  existing edge/assertion → stop.
- `dist/index.d.ts`, `dist/render/scenarios.d.ts`, a public declaration hash
  or report SHA changes, a dependency/export changes,
  `display-uri-hardening-s9.test.ts` leaves 2,069 lines, or a bundle delta
  exceeds 2 % or leaves ±500 B without diagnosis → stop/diagnose.
- The approved parity path cannot produce the expected counts/hashes or the
  fixture diff contains an unexpected declaration/file/option change → stop.
- A new root allowlist entry, suppression directive or dependency is needed →
  stop; the new file lives in `src/render/`.
