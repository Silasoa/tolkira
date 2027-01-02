# Red run — feature-layout-planner (B-057)

Base: `main` at `fc2e6b4` (`docs(openspec): record message-format-leaf reviews
and close 5.1 (B-057)`), after the 0.11.0 release, `email-default-wrap`,
`tagged-pdf`, `pdf-os-sandbox`, `pdf-size-warning`, `pdf-footer-text`,
`pdf-paper` and the `message-format-leaf` sibling landed. No `src/**` file,
fixture or pin was changed in this Red step.

## Task 2.3 — landed base facts and byte harness

Measured from `test/fixtures/build/parity.json` and the landed sibling's
`gate-evidence.md`:

- Baseline label:
  `message-format-leaf over 0.11.0 release on email-default-wrap over
  tagged-pdf over pdf-os-sandbox over pdf-size-warning over pdf-footer-text
  over pdf-paper custom paper on 0.10.0 release on 0.9.0 baseline 2b57000`
- Counts: dist entries 91, non-map dist 88, tarball 107, declarations 84
  (83 `.d.ts` + 1 `.d.cts`).
- Manifest SHA-256:
  `00f520eaca5438f2e89995aa0d32f3ff8b1fe956190b36dcb61268e84706005d`.
- Public declaration hashes:
  - `dist/index.d.ts`:
    `1a222efaa19b32559f98f3431dd4faccaaca251e91d3578c057034e7066c6d0d`
  - `dist/compat/cucumber-html-reporter.d.ts`:
    `cfc766937702a216ea5b566f73b3c5704a804b3ed2ff8f3091220d48bf43c723`
  - `dist/compat/cucumber-html-reporter.d.cts`:
    `eaf9f492d13e945e54972cedb884b6f757ee8a9edeebb70045afd27f4426f4bd`
- Report SHA-256:
  `eba3e40494b60c50c1ff557daa2191e91156ba9d7ebe24810582d946563b79a3`.
- Bundle `preChangeBytes`/`ceilingBytes` pairs:
  - `dist/cli.js`: 517,384 / 527,731 B
  - `dist/index.js`: 441,316 / 450,142 B
  - `dist/compat/cucumber-html-reporter.js`: 18,761 / 19,136 B
  - `dist/compat/cucumber-html-reporter.cjs`: 300 / 306 B

Expected target after this slice: 92 dist / 108 tarball / 85 declarations /
89 non-map dist.

### Base byte harness before Red test edits

1. `npx vitest run test/render/render-characterization.test.ts
   test/render/render-golden.test.ts test/render/render-incident.test.ts
   test/render/render-incident-html.test.ts test/tooling/build-parity.test.ts`

   `Test Files 5 passed (5)`, `Tests 72 passed (72)`. Includes the
   render-characterization suite with its 21 byte pins (9 fixtures + 10 option
   rows + outline summary + Trends), both goldens, incident suites and the
   build-parity pin suite.

2. `npx vitest run test/render`

   `Test Files 56 passed (56)`, `Tests 717 passed (717)` (all render suites on
   the base tree).

3. The landed `message-format-leaf` i18n import-list assertion
   (`['../i18n/catalogs.js', '../i18n/message-format.js']`) in
   `test/render/render-modules.test.ts` is preserved unchanged.

## Task 2.1/2.2 — Red test state

Changed tests only:

- added `test/render/feature-layout.test.ts` (21 planned tests): pure
  `planFeature` layout tests with the minimal fixture/order table (4 rows),
  outline grouping by `outline.id` and first-encountered metadata/order/ruleId
  before the examples sort, defensive `ruleId`-without-`rule` top-level
  fallback, unexecuted rows in `worstExecutedStatus` (all unexecuted →
  `unknown`, unexecuted never worsens an executed result, executed `passed`
  only when every executed row passed), rule-block min order/worst status/
  item order, multiple rules/outlines, outline-within-rule, top-level
  status-then-order sort, stable row ties, empty input, input non-mutation and
  module-state freedom; AC1/AC3 source pins (planner import whitelist, exact
  exports, verbatim severity comment moved into the planner; `scenarios.ts`
  uses `planFeature`, single-line layout type import, `displayUri` from
  `../display-path.js` not `../summary.js`, no `interface RenderItem`/
  `RuleBlock`, no `const inputIndex`/`groups`/`ruleBlocks`, no
  `topItems.sort`, no moved comment); typed `FeatureLayout` use so all leaf
  exports stay consumed by knip.
- `test/render/render-modules.test.ts`: layer map gains `'feature-layout': 5`
  and renumbers `steps: 6`, `attachments/baseline: 7`, `format: 8`,
  `types: 9`; the exact module set follows the layer map; added the
  `scenarios.ts` ≤ 600-line pin (≤ 601 `split('\n')` elements); the sibling
  i18n import-list assertion is untouched.
- `test/tooling/module-layout.test.ts`: `RENDER_MODULES` adds
  `feature-layout.ts` in sorted position (28 → 29 files).

### Red command results

1. `npx vitest run test/render/feature-layout.test.ts`

   Failed to collect (0 tests): `Cannot find module
   '../../src/render/feature-layout.js' imported from
   test/render/feature-layout.test.ts:11:1` (the planner module does not exist
   yet). `Test Files 1 failed (1)`, `Tests no tests`.

2. `npx vitest run test/render/render-modules.test.ts`

   `Test Files 1 failed (1)`, `Tests 3 failed | 31 passed (34)`:

   - `has the expected layer module set` expected the layer map (including
     `'feature-layout'`) but `readdirSync` has no `feature-layout.ts`;
   - `feature-layout imports only lower layers` fails with `ENOENT` opening
     `src/render/feature-layout.ts`;
   - `keeps scenarios.ts at or below the 600-line soft budget` expected 714 to
     be less than or equal to 601 (713 ratchet lines, the pre-move file).

3. `npx vitest run test/tooling/module-layout.test.ts`

   `Test Files 1 failed (1)`, `Tests 1 failed | 5 passed (6)`:
   `keeps the exact src/render module set without additions` expected
   `RENDER_MODULES` including `feature-layout.ts` (29 files) but found 28.

4. `npx tsc --noEmit`

   Only the expected missing-module error:
   `test/render/feature-layout.test.ts(16,8): error TS2307: Cannot find module
   '../../src/render/feature-layout.js' or its corresponding type
   declarations.` plus its cascading `TS7006` implicitly-any parameter on the
   `rows.map((row) => row.id)` helper. No other test-file type or syntax error
   exists; both errors disappear once the module lands. `npx oxfmt --check` on
   the three changed test files is green.

All failures are missing-module or missing-pin failures by design; no failure
is caused by a syntax error, fixture change or weakened assertion. The
implementer adds `src/render/feature-layout.ts` and rewires
`src/render/scenarios.ts` so the new tests collect and pass.
