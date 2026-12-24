# S22 TDD-Red — Parser property/fuzz tests with fast-check

Meta-issue: #38 (change `ci-gate-agent-model`, slice S22)
Date: 2026-12-22

## Scope and dependency changes

- Added exact devDependencies in `package.json`:
  - `fast-check`: `4.11.1`
  - `@fast-check/vitest`: `0.6.2`
- `package-lock.json` gained the matching dev-only entries and transitive
  `pure-rand`: `8.4.2` (3 packages added, zero audit findings).
- `npm ls fast-check @fast-check/vitest pure-rand vitest --depth=1` confirms
  `@fast-check/vitest@0.6.2` resolves its peer `vitest@5.1.2` and
  `fast-check@4.11.1` (deduped).
- New file: `test/parser-properties-s22.test.ts`.
- No `src/` change, no runtime dependency, no fixture or export change.
- `npm run build` produced byte-identical `dist/` before/after (SHA-256 of all
  files compared) and `npm run package:check` passed with 100 tarball entries.
- `npm audit` reports 0 vulnerabilities; `THIRD-PARTY-NOTICES.md` unchanged.

## Property suite shape

Bounded generators use fixed seeds, explicit per-test timeout `20_000 ms`,
bounded string lengths/collections/depth, and no child processes, network,
fixture writes or unbounded loops. All behaviour checks run the parser twice on
the same input to assert deterministic results; structured legacy/Playwright
checks also assert input object non-mutation. Successful results are checked
for the documented envelope/result shape; failures must be ordinary `Error`
instances carrying the adapter's existing prefix.

| Property test / guard | Seed | Runs | Timeout |
| --- | ---: | ---: | ---: |
| Legacy tags (`legacyTagsFeatureArb`) | 20261222 | 40 | 20 s |
| Legacy steps/arguments (`legacyStepsFeatureArb`) | 20261223 | 40 | 20 s |
| Legacy rows/table (`legacyRowsTableFeatureArb`) | 20261228 | 40 | 20 s |
| Legacy JSON text (`legacyJsonTextArb`) | 20261224 | 30 | 20 s |
| Messages NDJSON (`messagesContentArb`) | 20261225 | 100 | 20 s |
| JUnit XML (`junitContentArb`) | 20261226 | 80 | 20 s |
| Playwright JSON (`playwrightInputArb`) | 20261227 | 60 | 20 s |
| Existing fixture/byte identity guards | deterministic | — | — |

Property classes cover legacy JSON objects/strings and truncated JSON, Messages
known/unknown envelopes and malformed NDJSON/BOM/control/lone-surrogate text,
JUnit malformed/valid XML with entities, CDATA, comments, PIs, DOCTYPE/ENTITY,
attributes, deep bounded nesting and oversized entity runs, and Playwright
objects with malformed types/null/wrong nesting/steps/annotations/errors/
retries/outputs/attachments. Playwright generators emit inline attachment
bodies only (no `path` key; a harness assertion rejects `path` keys), use
`allowedRoots: []` and fixed source/idPrefix, and assert `skippedAttachments`
is zero. Fixture guards pin SHA-256 of representative existing fixture bytes and
of parsed fixture envelopes for legacy, Messages, JUnit and Playwright, plus
repeat-run determinism.

## RED command and result

```text
npx vitest run test/parser-properties-s22.test.ts --reporter=verbose
```

Result: **5 failed | 4 passed (9 tests)** (exit 1).

- Passing: Messages NDJSON property (seed 20261225, 100 runs), JUnit XML
  property (seed 20261226, 80 runs), both existing fixture/byte identity guards.
- Failing: legacy tags, legacy steps/arguments, legacy rows/table, legacy JSON
  text, Playwright JSON.

Measured timing (Windows, Node 26.15.1, Vitest 5.1.2):

- Focused non-coverage run: Vitest duration ~0.5 s, wall ~1.6 s.
- Focused run under v8 coverage (`--coverage`, thresholds relaxed only to
  observe the RED run): Vitest duration `951 ms`, wall `2099 ms`.
- Existing parser tests
  (`test/legacy.test.ts`, `test/messages-producers.test.ts`,
  `test/junit.test.ts`, `test/playwright.test.ts`): 4 files, 161 passed,
  3 skipped, 993 ms, exit 0.
- Added property wall-clock is within the <=10 s CI budget target; note the
  observed RED run stops early on discovered counterexamples, so the implementer
  should re-measure after fixes make all properties run to completion.

## Discovered real parser bugs (no production fix applied)

### BUG-S22-1 — Legacy tags reject malformed entries with bare TypeError

- Property: legacy JSON tags, seed `20261222`, numRuns 40.
- Failing path: `10:0:0:0:0:2:0:1` (failed after 11 tests, shrunk 7 times).
- Exact counterexample:
  `[{"tags":[null]}]`
- Observed error: `TypeError: Cannot read properties of null (reading 'name')`
  without the `Invalid legacy JSON in <source>:` prefix.
- Deterministic probes: feature `tags:[null]` and element `tags:[null]` both
  throw the same bare `TypeError`.
- Root cause area: `validateLegacyFeatures` only checks that `tags` is an
  array; `normalizeTags`/`mapTags` in `src/input/legacy.ts` assume every entry
  is a string or object and dereference `tag.name`.

### BUG-S22-2 — Legacy step arguments/rows/table accept unvalidated shapes and throw bare TypeErrors

- Property: legacy JSON steps, seed `20261223`, numRuns 40.
- Failing path: `0:0:0:0:0:0:0:0:0:0:0:0:0:1:1:1:1` (failed after 1 test,
  shrunk 16 times).
- Exact counterexample:
  `[{"uri":"\ud800","keyword":"Feature","name":"","description":"\ud800","line":0,"tags":[],"elements":[{"keyword":"Scenario","type":"scenario","name":"","description":"","line":0,"tags":[],"steps":[{"keyword":"Given ","name":"","line":0,"result":{"status":"passed","duration":0},"arguments":[{"rows":""},{"rows":null}]}]}]}]`
- Observed error: `TypeError: (rows ?? []).map is not a function` without the
  `Invalid legacy JSON in <source>:` prefix.
- Also hit by legacy JSON text property, seed `20261224`, numRuns 30, path
  `3:1:1:1:1:1:1:1:1:1:1:1:1:1:1:1:1:1:1` after 4 tests (shrunk 18 times),
  counterexample:
  `["[{\"uri\":\"\",\"keyword\":\"Feature\",\"name\":\"\",\"description\":\"\",\"line\":0,\"tags\":[],\"elements\":[{\"keyword\":\"Scenario\",\"type\":\"scenario\",\"name\":\"\",\"description\":\"\",\"line\":0,\"tags\":[],\"steps\":[{\"keyword\":\"Given \",\"name\":\"\\ud800\",\"line\":0,\"result\":{\"status\":\"passed\",\"duration\":0},\"arguments\":[{\"rows\":\"\"}]}]}]}]"]`
  (same `arguments[0].rows` issue via `parseLegacyJson`).
- Related row/table shapes (probed deterministically):

  | Input shape | Bare error |
  | --- | --- |
  | `arguments:[{"rows":5}]` / `arguments:[{"rows":""}]` | `(rows ?? []).map is not a function` |
  | `arguments:[{"rows":[null]}]` | `Cannot read properties of null (reading 'cells')` |
  | `rows:[null]` / `table:[null]` | `Cannot read properties of null (reading 'cells')` |
  | `rows:[{"cells":"x"}]` / `table:[{"cells":"x"}]` | `(row.cells ?? []).map is not a function` |
  | `table:5` / `table:null` | `Cannot use 'in' operator to search for 'headings' in 5/null` |
  | `table:{"headings":" ","rows":true}` | `table.rows.map is not a function or its return value is not iterable` |

- Root cause area: `validateStep` in `src/input/legacy.ts` validates
  `arguments`/`rows` only at the top level, not argument entries, `rows`
  contents, `cells` or `table`. `stepArgument`/`tableRows`/`mapDataTable`
  assume arrays/objects and call `.map`/`in` directly.

### BUG-S22-3 — Playwright lone surrogates throw unprefixed URIError

- Property: Playwright JSON, seed `20261227`, numRuns 60.
- Failing path:
  `11:0:0:0:0:0:0:0:1:1:1:1:1:1:3:2:2:2:2:4:3:3:3:3:5:4:4:4:4:5:5:5:5:5:5:5:5:5:5:5:5`
  (failed after 12 tests, shrunk 40 times).
- Exact counterexample:
  `[{"config":{"version":"","configFile":"","rootDir":""},"stats":{"startTime":"2026-11-18T18:30:00.000Z","duration":0},"suites":[{"title":"","file":"\ud800","line":0,"column":0,"specs":[],"suites":[{"title":"","file":"","line":0,"column":0,"specs":[],"suites":[{"title":"","file":"\ud800","line":0,"column":0,"specs":[{"title":"","file":"","line":0,"column":0,"tags":[],"tests":[{"projectName":"\ud800","projectId":"\ud800","status":"","expectedStatus":"passed","annotations":[],"results":[]}]}],"suites":[]}]}]}],"errors":[]}]`
- Observed error: `URIError: URI malformed` without the
  `Invalid Playwright JSON in <source>:` prefix.
- Deterministic probes: lone surrogate (`\ud800`) in `projectName`, `projectId`,
  suite `file`, suite `title`, or spec `file` all throw the same unprefixed
  `URIError`.
- Root cause area: `featureFor` in `src/input/playwright.ts` calls
  `encodeURIComponent(name/file)` on unvalidated arbitrary strings; JS
  `encodeURIComponent` throws `URIError` for lone surrogates. `src/input/playwright.ts`
  is shared with S13 — coordinate/sequence the fix with S13 rather than editing
  concurrently.
- Note for implementer: the property expects an ordinary `Error` carrying the
  Playwright adapter prefix (or successful envelopes) for adversarial strings;
  do not weaken the generator/assertion to skip lone surrogates without fixing
  the parser.

## Red test policy

Do not delete, skip or weaken any failing property. After fixes, keep the
seeds/runs/assertions, add narrowed deterministic regressions for each bug and
re-run the focused property file, existing parser tests, full gate,
`npm run package:check`, `npm run hygiene`, and strict OpenSpec validation.

## Implementer verification (2026-12-22)

- Fixed BUG-S22-1 and BUG-S22-2 in `src/input/legacy.ts`: `parseLegacyValue`
  keeps the existing top-level validation (including the intentional
  prefixed `TypeError` for non-array documents), then runs envelope mapping
  through a try/catch that rethrows any unexpected mapping failure as an
  ordinary `Invalid legacy JSON in <source>: ...` `Error` via `invalidLegacy`.
  `isHook` string-coerces `keyword` so malformed non-string keywords cannot
  throw a bare `TypeError` during validation. This covers null/non-object tag
  entries, malformed step arguments/rows/table shapes (non-array rows/cells,
  primitive/null tables, headings/rows mismatches) and non-string
  keyword/type fields without changing valid-input envelopes or bytes. Added
  deterministic regressions in `test/legacy.test.ts` for malformed tags,
  arguments/rows/table shapes, non-string keyword/type fields, repeat-run error
  determinism and valid shape preservation.
- Fixed BUG-S22-3 in `src/input/playwright.ts`: `featureFor` normalizes the
  project/file identity with a Unicode-mode lone-surrogate replacement
  (`replaceAll(/[\uD800-\uDFFF]/gu, '\uFFFD')`) before encoding, so lone
  surrogates become U+FFFD (`%EF%BF%BD`) instead of throwing an unprefixed
  `URIError`; valid surrogate pairs and valid feature names/URIs stay
  byte-identical. Added a deterministic regression in
  `test/playwright.test.ts` covering lone surrogates in `projectName`,
  `projectId`, suite `file`/`title` and spec `file`/`title`, plus repeat-run
  determinism.
- S13 coordination note: the Playwright fix is isolated to identity
  normalization/encoding in `featureFor`; no grouping behavior changed. The
  S13 implementer should reuse the same lone-surrogate replacement (or
  `.toWellFormed()` on Node >=22) for every project/file segment when adding
  file-mode URIs.
- Focused property suite: 9/9 passed with unchanged seeds/runs/assertions
  (Vitest non-coverage duration 415 ms). Under v8 coverage (single-file timing
  with thresholds relaxed) Vitest duration 824 ms, wall 2.15 s (Windows, Node
  26.15.1, Vitest 5.1.2), within the <=10 s added wall-clock budget.
- Existing parser suites (`test/legacy*.test.ts`,
  `test/messages-producers.test.ts`, `test/junit.test.ts`,
  `test/playwright*.test.ts` excluding S13 Red files) pass; full unit suite
  excluding the S13 Red grouping files: 166 files, 3,813 passed, 63 skipped.
- Bundles measured after the fix: `dist/cli.js` 479,434 B (ceiling 479,500;
  66 B headroom), `dist/index.js` 409,499 B (ceiling 409,500; 1 B headroom),
  `dist/compat/cucumber-html-reporter.js` 18,696 B (ceiling 18,715; 19 B
  headroom), `.cjs` 300 B. Intentional parser-fix delta is +95 B for cli/index;
  no runtime dependency change; `package:check` 100 entries; default/parsed
  fixture hashes unchanged (property guards pass). No valid-input behavior
  change; affected malformed-input behavior is the adapter-prefixed ordinary
  error boundary.
