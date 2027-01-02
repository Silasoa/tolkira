# Tasks — feature-layout-planner

Estimate: 7-8 h total (TDD-Red ≈ 2 h, implementer ≈ 2 h, proofs/parity/browser/
docs/final gate ≈ 2 h, fixer ≈ 1-2 h), two workers, no new dependency, no new
fixture. This change lands after `message-format-leaf` and rebases on its
landed counts/pins. Commit only after the final full-gate task is green.

## 1. Contract and pre-implementation review

- [x] 1.1 (max 2 h) Finish the change contract: `proposal.md`, this file and
  `design.md`, including AC1-AC8, the exact layout/comment line ranges in
  `src/render/scenarios.ts` (interfaces 452-468, comment 588-589, layout
  590-687), the ~595-598 line arithmetic and compact imports, `planFeature`
  interface, target layer map with every existing edge checked, edge rows,
  AC1/AC3 source-pin assertions, build-parity re-record policy and stop
  conditions.
- [x] 1.2 (max 2 h) Run PIR and DXR in parallel before any production code.
  PIR checks that no user-visible or parity change is claimed, no B-057
  sibling is absorbed and the new module is a report-renderer internal seam
  under ADR 0005. DXR checks that the moved algorithm matches the real code,
  the new layer numbering preserves every existing `from < to` edge, the
  exact module set and build-parity claims match `tsconfig.build.json` and
  every pinned test file, the Red state is genuine (missing module +
  module-set pin), the export names/one-line type import compile against
  `scenarios.ts`, and `knip` is satisfied by `FeatureLayout` consumed in the
  new test.
- [x] 1.3 (max 2 h) Fold every PIR/DXR blocker into the contract; record
  verdicts, resolutions, sequencing/base counts and the coordinator's
  accepted `skip_specs`, parity re-record and DROP-IN decisions in
  `openspec/changes/feature-layout-planner/gate-evidence.md`.

## 2. TDD-Red

- [x] 2.1 (max 2 h) Add `test/render/feature-layout.test.ts` only: pure tests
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
    worsens an executed result); an outline group keeps the first-encountered
    row's outline metadata, order and ruleId before the examples sort; and
    the defensive `ruleId`-without-`rule` branch (`scenarios.ts:656-660`)
    keeps the outline top-level using the plain fixture shape: in one outline
    group the first-encountered `feature.scenarios` row carries `rule` while
    the sorted-first row (`examplesIndex`/`exampleIndex` lower) has no
    `rule` (`scenarios.ts:608-613` sets `group.ruleId`; `:656-660` finds
    `item.rows[0].rule` absent);
  - AC1/AC3 source-pin assertions: `feature-layout.ts` imports only the
    report types/status and `./format.js` (no HTML/escape/i18n/dom/summary/
    client import); `scenarios.ts` uses `planFeature` and the one-line type
    import, imports `displayUri` from `../display-path.js` (not
    `../summary.js`), has no `interface RenderItem`/`interface RuleBlock`,
    no `const inputIndex`/`const groups`/`const ruleBlocks`, no
    `topItems.sort` and no moved comment; do not ban legitimate
    `layout.idIndex` or helper parameters;
  - a typed use of `FeatureLayout` so all leaf exports stay consumed.
- [x] 2.2 (max 2 h) Update the structural pins in the same Red slice:
  `test/render/render-modules.test.ts` layer map (`feature-layout: 5`,
  `steps: 6`, `attachments/baseline: 7`, `format: 8`, `types: 9`), exact
  module set, and the `scenarios.ts` ≤ 600-line pin, while preserving the
  landed `message-format-leaf` i18n import-list assertion
  (`['../i18n/catalogs.js', '../i18n/message-format.js']`) unchanged;
  `test/tooling/module-layout.test.ts` `RENDER_MODULES` adds
  `feature-layout.ts` in sorted position. No other test file is touched in
  Red.
- [x] 2.3 (max 2 h) Record the red state in
  `openspec/changes/feature-layout-planner/red-run.md`: the new test cannot
  collect because `src/render/feature-layout.ts` is missing; the module-set
  assertion fails; the scenarios line pin fails at 713 lines. Confirm the
  byte harness is green on the implementation base (`render-characterization`
  with its 21 pins, `render-golden`, incident and render suites) and record
  the landed `message-format-leaf` base counts/manifest/baseline label; paste
  outputs in `red-run.md`.

## 3. Implementation (one slice; no commit before the final full gate)

- [x] 3.1 (max 2 h) Create `src/render/feature-layout.ts`: move
  `RenderItem`/`RuleBlock` as `LayoutItem`/`LayoutRuleBlock`, add
  `FeatureLayout`, keep the two original comment lines
  `// Triage and row anchors share this severity order; grouping only changes`
  and `// the display order, never the ids.` verbatim above the layout
  computation (clean contract JSDoc without old line numbers), move layout
  block `scenarios.ts:590-687` verbatim into `planFeature`, keep the same Map
  insertion order, `worstExecutedStatus` calls, `compareStatus` sorts,
  `Math.min` order and returned `idIndex`/`topItems`. Imports only report
  types/status and `./format.js`.
- [x] 3.2 (max 2 h) Rewire `src/render/scenarios.ts`: import `planFeature`
  and `LayoutItem`, `LayoutRuleBlock` on a single compact one-line type
  import (71 cols); delete interfaces/comment/layout block; render
  `layout.topItems` with `layout.idIndex`; type
  `renderFeatureItem`/`renderRuleBlock` with imported layout types; change
  `displayUri` import to `../display-path.js`. Verify the exact line
  arithmetic (expected ~595-598 ratchet lines including a possibly collapsed
  blank line, at or below 600), keep every markup line identical, make the
  source-pin assertions green, and confirm `knip` sees `FeatureLayout`
  consumed by the new test.
- [x] 3.3 (max 2 h) Make Red green without deleting, skipping or loosening an
  assertion. Verify `src/render/scenarios.ts` is at or below 600 ratchet
  lines and the focused/full unit suite is green; run `npm run assets` and
  confirm generated modules byte-identical; leave changes uncommitted for the
  verification/parity/docs sequence and final full gate.

## 4. Pre-update facts, parity re-record, pins, docs and verification

- [x] 4.1 (max 2 h) Record pre-update facts and build/package-check: record
  the change-approval record for the parity re-record and the parity baseline
  facts in `openspec/changes/feature-layout-planner/gate-evidence.md`
  (landed sibling base counts/manifest/baseline label, public hashes, report
  SHA and four bundle preChange/ceiling pairs), then run `npm run build` and
  `npm run package:check`; inspect and record outputs. Do not touch the parity
  fixture yet.
- [x] 4.2 (max 2 h) Build-parity re-record and pin updates (AC6): use the
  approved path only (through npm, never direct script on Windows). Record
  the re-measured base; on the expected post-`message-format-leaf` base run:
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
  and update bundle pins consistently. Per-bundle expectation: `cli.js` and
  `index.js` near-flat or small plumbing growth with possible rename-cascade;
  compat ESM/CJS expected byte-identical (compat ESM externalizes `../index.js`
  pinned at `build-parity.test.ts:471-478`). Update every named pin:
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
- [x] 4.3 (max 2 h) Docs (AC8): update `docs/ARCHITECTURE.md` exact
  replacement sentences — module-map sentence "below them `scenarios.ts`,
  `steps.ts` and the `attachments.ts`/`baseline.ts` pair sit on three further
  layers, in that order" becomes "below them `scenarios.ts`,
  `feature-layout.ts`, `steps.ts` and the `attachments.ts`/`baseline.ts` pair
  sit on four further layers, in that order"; add one-line
  `feature-layout.ts` description ("`feature-layout.ts` owns the pure
  per-feature layout plan (`planFeature`: outline/rule groups,
  examples/status ordering, `idIndex` and `topItems`) consumed by
  `scenarios.ts`."); replace `scenarios.ts` description at :327-331
  "`scenarios.ts` owns the feature-row tree: backgrounds, rule blocks, outlines
  with their examples blocks, scenario rows, the shared detail builder and the
  row search text, and omits `.detailMeta` only when `detailClass` contains
  `incidentCompact` (scenario rows keep their meta);" with "`scenarios.ts` owns
  the feature-row markup tree: backgrounds, rule blocks, outlines with their
  examples blocks, scenario rows, the shared detail builder and the row search
  text, calling `planFeature` from `feature-layout.ts` for outline/rule order
  and `idIndex`, and omits `.detailMeta` only when `detailClass` contains
  `incidentCompact` (scenario rows keep their meta);"; replace stale "emits all
  82 declarations" at :1540-1542 with the count-free sentence "emits one
  declaration per `src` module in one `tsc -p tsconfig.build.json` pass".
  Update `DESIGN.md` renderer list (`feature-layout.ts` bullet) and peer
  sentence at :185-188 to the same four-further-layers wording. No README,
  changelog, package, `docs/I18N.md`, `GLOSSARY.md` or other doc edit.
- [x] 4.4 (max 2 h) Byte/coverage/browser gate (AC4/AC7): run
  `npm run check` and confirm the full unit suite/coverage,
  characterization 21 pins (9 fixtures + 10 option rows + outline summary +
  Trends), goldens, report parity SHA, summary/CI/email/history/manifest/
  capabilities/help/version pins and client/CSS/catalog pins unchanged; run
  `npm run test:e2e` on Chromium, Firefox and WebKit at the standard viewport
  matrix. Record coverage and the coordinator-accepted DROP-IN no-host-row
  reason (all observable output bytes identical; no adapter, report-shell
  markup/CSS, print, PDF, email, compatibility-shim or output-byte change) in
  `openspec/changes/feature-layout-planner/gate-evidence.md`; the fallback if
  revoked is the full five-row host matrix.

## 5. Review, final full gate, commit and handover

- [ ] 5.1 (max 2 h) Run the reviewer set SCR, CR, DAR, STR; add PCA if a
  bundle delta leaves ±500 B or the change counter reaches three. Fix
  findings through a separate fixer; record final verdicts in
  `openspec/changes/feature-layout-planner/gate-evidence.md`.
- [x] 5.2 (max 2 h) Explicit final full gate after 4.4 and any fixer pass:
  run `npm run hygiene`, `npm run check`, `npm run test:e2e` and
  `npm run package:check` in the foreground; record all results in
  `openspec/changes/feature-layout-planner/gate-evidence.md`. Commit only
  after this full gate is green, using explicit path staging, a conventional
  prefix with the B-057/change reference, and no Co-authored-by trailer. If
  any fixer pass changes files, repeat the full gate before committing.
- [x] 5.3 (max 2 h) Handover: record gate results and deferred follow-ups in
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
  verbatim comment move and returned `idIndex`/`topItems` object → re-open
  the design.
- The layer map or exact module set cannot be updated without weakening an
  existing edge/assertion (including the landed sibling's render-modules i18n
  assertion) → stop.
- `dist/index.d.ts`, `dist/render/scenarios.d.ts`, a public declaration hash
  or report SHA changes, a dependency/export changes,
  `display-uri-hardening-s9.test.ts` leaves 2,069 lines, or a bundle delta
  exceeds 2 % or leaves ±500 B without diagnosis → stop/diagnose.
- The approved parity path cannot produce the expected counts/hashes or the
  fixture diff contains an unexpected declaration/file/option change → stop.
- A new root allowlist entry, suppression directive or dependency is needed →
  stop; the new file lives in `src/render/`.
- Any commit is attempted before the final full gate in task 5.2 is green →
  stop and run the gate first.
