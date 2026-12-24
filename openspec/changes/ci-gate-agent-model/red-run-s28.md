# TDD-Red record — S28 pre-tag release-candidate hardening

Date: 2026-12-24
Scope: task 29.1 of `ci-gate-agent-model` (meta-issue #38).
Contract base commit: `53d046a` (`53d046a1262aab21ed6247ad01c78ca175776c5e`);
`origin/main` at `726faed` (untouched, nothing pushed). S28 spec approved by the
maintainer on 2026-12-24 after PIR/DXR PASS on `5d36caa` + `57f383a` and final
editorial commit `53d046a`.
Contract sources: `tasks.md` §29 (29.1), `design.md` S28 section and decision
D13, and S28 deltas in
`specs/{report-rendering,input-formats,cli-api,release,test-infrastructure}/spec.md`.

No production code, `src/`, `scripts/`, `package.json`, `package-lock.json`,
`.github/workflows/`, `.github/dependabot.yml`, `docs/` public files, goldens,
`parity.json` or markdown-it install was changed. `npm run build` was run on the
unmodified `53d046a` `src/` before the Red run so `dist/cli.js` matched `src/`;
`git status` after the build showed no tracked `src/` changes.

## Upstream `markdown-it@15.2.1` verification (before pinning integrity)

Executed on 2026-12-24:

```text
$ npm view markdown-it@15.2.1 dist.integrity
sha512-PCYTS+RkUhupN3irJZ6xM2abuE0cBdG+Ppyxf+UTOd6t5m4zCS+iBcy2tkOSPmSxcpYRR7VvdIKP1HIf23GbrQ==

$ npm view markdown-it@15.2.1 dependencies --json
{
  "mdurl": "^2.1.0",
  "argparse": "^3.0.4",
  "entities": "^8.1.0",
  "uc.micro": "^3.0.0",
  "linkify-it": "^6.1.2",
  "punycode.js": "^2.3.1"
}
```

- Integrity equals the contract pin exactly; the tests use this verified value.
- The six transitive dependency specs are identical to the current lockfile
  `node_modules/markdown-it` (15.2.0) `dependencies` block (`linkify-it` stays
  `^6.1.2`), recorded as a passing guard in `test/s28-dependency-pins.test.ts`.
- Installed `node_modules` 15.2.1/integrity equality is intentionally not
  asserted in Red (checked in 29.2 `s28-evidence.md` per 29.1(d)).

## Pre-change CI fixture pins recorded (default `renderReport` HTML)

Recorded from unmodified `53d046a` and asserted byte-identical in Red as green
guards (safe links and `ci-unsafe` rendering do not change under the model fix):

| Fixture | Default HTML bytes | SHA-256 | `--details` `ci.url` |
| --- | --- | --- | --- |
| `ci-full.ndjson` | 75,311 | `5d86e53b18c89ee493e5789d9b0369617673902e361d7209e487e81c188e0c8c` | `https://github.com/acme/tolkira/actions/runs/42` |
| `ci-url-only.ndjson` | 74,825 | `acb171b1e92dd3d156bed31a9f2d54a484c4e5043b99d3938ad2f91f6167e27d` | `https://ci.example.com/runs/7` |
| `ci-unsafe.ndjson` | 74,955 | `66e9d86a48d9c2f60643dbb361bd848159ccd977acaa6e33a25acf11bc2883d1` | omitted; `<b>CI</b> Unsafe CI` plain text |

## Commands and static checks

```text
npm run build   # ran on unmodified 53d046a src/; git status clean for tracked files afterwards
npx tsc --noEmit   # exit 0
npx oxlint --type-aware --max-warnings=0 <8 changed test files>   # exit 0
npx oxfmt --write <8 changed test files>   # then oxfmt --check: exit 0
npm run hygiene   # exit 0 (run before commit)
```

Targeted Vitest Red run (final clean run after fixing two test-helper selector/
fragment bugs: `incidentId` scenario rows render as `<div class="scenario">` and
bare `':0'`/`':1.5'` matched CSS; the recorded run has only pure acceptance
failures, no import/type/syntax/helper errors):

```text
npx vitest run test/s28-ci-url-parity.test.ts test/s28-definition-source.test.ts test/s28-legacy-shapes.test.ts test/s28-dependency-pins.test.ts test/summary-details.test.ts test/build-parity.test.ts test/report-surfaces.test.ts test/workflow-config.test.ts test/legacy.test.ts test/parser-properties-s22.test.ts --reporter=json --outputFile=<temp>/red-run-final.json
```

Exit code: `1` (expected Red). Host: Windows, Node v26.15.1, `markdown-it` 15.2.0
installed. Largest single file duration `s28-legacy-shapes.test.ts` = 3.76 s
(includes 23 spawned CLI test runs). All 6 ReDoS guard cases passed well within
their `< 5,000 ms` budget on 15.2.0 (pre-test probe measured ~88 ms / ~36 ms /
~372 ms for `renderDescription` on the three payloads).

## Exact per-file counts

| File | Total | Failed | Passed | Skipped |
| --- | --- | --- | --- | --- |
| `test/s28-ci-url-parity.test.ts` (new, 29.1a) | 39 | 33 | 6 | 0 |
| `test/s28-definition-source.test.ts` (new, 29.1b) | 14 | 10 | 4 | 0 |
| `test/s28-legacy-shapes.test.ts` (new, 29.1c) | 59 | 45 | 14 | 0 |
| `test/s28-dependency-pins.test.ts` (new, 29.1d + 29.1e) | 9 | 2 | 7 | 0 |
| **Subtotal: 4 new focused files** | **121** | **90** | **31** | **0** |
| `test/workflow-config.test.ts` (95 pre-existing + 2 new S28 tests) | 97 | 1 | 96 | 0 |
| `test/build-parity.test.ts` (intentional range pin edit) | 11 | 1 | 10 | 0 |
| `test/report-surfaces.test.ts` (intentional range pin edit) | 3 | 1 | 2 | 0 |
| `test/summary-details.test.ts` (intentional `:1642` expected-value edit) | 68 | 1 | 67 | 0 |
| `test/legacy.test.ts` (existing regression control) | 44 | 0 | 44 | 0 |
| `test/parser-properties-s22.test.ts` (existing S22 property control) | 9 | 0 | 9 | 0 |
| **Total targeted run** | **353** | **94** | **259** | **0** |

Breakdown: **91 new tests failed** (90 in the 4 new files + 1 new Dependabot
`ignore` pin test in `workflow-config.test.ts`), **32 new tests passed** (31 in
the 4 new files + 1 new Playwright range guard in `workflow-config.test.ts`),
and **3 pre-existing tests failed** solely from the explicitly listed intentional
pin edits. Zero unlisted pre-existing tests failed. Existing
`test/legacy.test.ts` (44/44, including the `Invalid legacy JSON` pins at
`:741-742` and `:749`) and `test/parser-properties-s22.test.ts` (9/9) pass 100%
green. Goldens and `parity.json` (`79bfda0b…`) were not touched
(`build-parity.test.ts` other 10 tests pass, including size/manifest/report
pins). Default summary bytes and summary key order/schema 2 are untouched.

## Intentional pre-existing test failures (3, by exact test name)

1. `test/build-parity.test.ts` — `published metadata invariants > keeps name, version, bin, exports, types, files, engines and dependencies unchanged`
   - Expected `markdown-it: '^15.2.1'`, actual `'^15.2.0'` (`:610` pin updated per 29.1(d)).
2. `test/report-surfaces.test.ts` — `unchanged public surface and dependencies > keeps runtime and peer dependency declarations unchanged`
   - Expected `markdown-it: '^15.2.1'`, actual `'^15.2.0'` (`:52` pin updated per 29.1(d)).
3. `test/summary-details.test.ts` — `environment, CI metadata and timestamps > keeps the first raw CI block even when its safe subset is empty`
   - Line `:1642` changed to `expect(model.environment?.ci?.url).toBeUndefined()`;
     actual `model.environment.ci.url` is still `'javascript:alert(1)'`. All
     neighbouring freeze/no-`Second CI`/no-`second.example.com` assertions
     (`:1636-1639`, `:1643`) and `expect(summary.environment).not.toHaveProperty('ci')`
     (`:1636`) stay unchanged and pass (`model.environment` `ci` with `remote` is
     not asserted absent, per 29.1).

## New failing acceptance tests (91) by group

### (a) HTML `ci.url` `safeCiUrl` parity — 33 failed (`s28-ci-url-parity.test.ts`)

| Test title / `it.each` pattern | Failed | Expected vs actual on `53d046a` |
| --- | --- | --- |
| `links accepted %s identically on all surfaces` (`normalized scheme case and space`, `non-breaking space Zs is not in raw Cc/Zl/Zp class`) | 2 | Expected normalized `url.href` (`http://ci.example.com/run%201`, `https://ci.example.com/a%C2%A0b`); model `ci.url` kept unencoded input (`HTTP://CI.example.com/run 1`, NBSP unencoded) because `sanitizeCiFields` does not URL-parse. Summary already returned normalized `url.href` and HTML `safeHttpUrl` already normalized. |
| `rejects $label identically in header, details, model and summary` (`user:pass` credentials, `user` credentials, `javascript:`, `ftp:`, `file:`, malformed `not a url`, malformed `https://`) | 7 | Expected model + summary `ci.url` undefined, plain `BuildBot` (no `<a>`) and safe git rows; model kept a `url` (`'https://user:pass@ci.example.com/run/1'`, `'http://user@ci.example.com/run/2'`, `'javascript:alert(1)'`, `'ftp://ci.example/x'`, `file:///tmp/x` mangled by `displayUri` to `'tmp/x'`, `'not a url'`, `'https://'`). Summary already omitted all 7. |
| `rejects raw control/line-break URL ($label) before sanitizeMetadataText strips it` (`\t`, `\n`, `\r`, `\u0000`, `\u2028` × embedded/leading/trailing = 15, plus `\u2029` embedded = 16) | 16 | Expected raw control/line-break URL rejected on model and summary (`ci.url` undefined) with no link and plain `BuildBot` + git rows; summary already rejected all 16 via raw `/[\p{Cc}\p{Zl}\p{Zp}]/u`, but model stripped controls via `sanitizeMetadataText` and set a clean URL (`'https://ci.example.com/ab'` or `'https://ci.example.com/a'`), which HTML linked. |
| `escapes ci.name as plain text when URL is rejected with hostile markup in name` | 1 | Model kept credentialed URL (`'https://user:pass@ci.example.com/secret-path'`) instead of `undefined` (`Build <script>…` HTML-escaping itself already held). |
| `omits CI name row and rejected link text for %s while keeping safe git rows` (5 no-name unsafe URLs: `javascript:`, `ftp:`, embedded `\n`, credentialed, leading `\t`) | 5 | Model kept `ci.url` instead of `undefined` (summary already omitted `ci.url`; HTML CI row already omitted for non-http and model-driven removal covers credentialed URLs). |
| `omits CI object in details summary and CI name row in HTML when only an unsafe URL exists` | 1 | Model kept `url` instead of `undefined` (summary already omitted `ci`). |
| `freezes the first raw non-empty CI block and never substitutes a later safe CI URL` (first raw `url` `'https://user:pass@first.example.com/run/1'`, second `meta` valid `https://second.example.com/run/2`) | 1 | Model kept first block's unsafe URL instead of omitting it (`summary` already froze first block and omitted `url`; no `Second CI` or `second.example.com` anywhere). |

Passing guards in (a) (6): 3 accepted cases already matching (`https://…job/1`,
`http://…job/2`, ASCII-space padded URL) and the 3 fixture byte/link guards
(`ci-full`, `ci-url-only`, `ci-unsafe` exact SHA-256 and link/plain-text markup).
Note HTML CI assertions run after model `ci.url` parity assertions, so cases
where model currently holds an unsafe value fail at the model assertion first
and re-verify HTML header (`<span class="ci">`), Details (`<dt>CI</dt><dd>`),
`rel="noopener noreferrer"` and forbidden text once the model is fixed (29.2).

### (b) Shared definition `source` — 10 failed (`s28-definition-source.test.ts`)

All cases run on an `AMBIGUOUS` step carrying `stepDefinitionIds` (both model and
default summary emit `definitions` — summary called via `summarizeReport(file)`
without `details`), asserting model `ReportStep.definitions[].source`, default
summary `steps[].definitions[].source`, HTML `.definitionSource` text and
scenario `data-search` agree on `${displayUri(uri)}:${line}` (positive safe
integer line) or bare `displayUri(uri)` (omitted when empty).

| Test label (`… data-search: <label>`) | Failed | Expected vs actual on `53d046a` |
| --- | --- | --- |
| `home-bearing file URI canonicalized before :line` (`file:///home/alice/proj/steps.ts`, 12) | 1 | Expected `'proj/steps.ts:12'` everywhere; model produced raw `'file:///home/alice/proj/steps.ts:12'`. Summary and HTML label already `'proj/steps.ts:12'`. |
| `Windows backslash drive path canonicalized before :line` (`C:\Users\<user>\proj\steps.ts`, 12) and `Windows forward-slash drive path canonicalized before :line` (`C:/Users/<user>/proj/steps.ts`, 9) | 2 | Expected `'proj/steps.ts:12'` / `'proj/steps.ts:9'`; model produced raw Windows `uri:line` (HTML `data-search`/label currently re-ran `displayUri`, model did not). |
| `percent-encoded non-ascii filename decoded once` (`file:///home/alice/proj/caf%C3%A9.steps.ts`, 7) | 1 | Expected `'proj/café.steps.ts:7'` (no `alice`, no `%C3%A9` double-encoding); model produced raw percent URI `:7`. |
| `negative line -2 yields bare display URI`, `fractional line 1.5 yields bare display URI`, `non-safe-integer line 1e20 yields bare display URI` | 3 | Contract `definitionSourceOf` (`positiveInteger` = `Number.isSafeInteger(line) && line > 0`) expects bare `'features/ambiguous.ts'`; **both model and current summary** used JS truthiness (`line ?` at `model.ts:636` and `summary.ts:488`) and emitted `:-2`, `:1.5` and `:100000000000000000000` (HTML and `data-search` followed suit). 29.2 updates both `summary.ts` and `model.ts` to the shared helper. |
| `home-only URI with empty displayUri and positive line omits source` and `… and no line omits source` (`file:///home/alice`, `displayUri(uri) === ''`) | 2 | Expected `source` omitted (`not.toHaveProperty('source')`) and no `.definitionSource` span; model emitted `source: 'file:///home/alice'` (truthy raw `uri`) and HTML emitted `<span class="definitionSource"></span>` from it. Summary already omitted `source`. |
| `formats multiple stepDefinitionIds in order on one ambiguous step` (3 mixed definitions: home URI line 12, relative line 0, drive URI line 1.5) | 1 | Expected ordered `sources` `'proj/a.steps.ts:12'`, `'features/clean.steps.ts'`, `'proj/b.steps.ts'`; model/summary diverged on raw URIs and `1.5` line. |

Passing guards in (b) (4): clean relative line `12` (`'features/ambiguous.ts:12'`),
line `0` (bare), missing line (bare), boundary positive integer line `1`.

### (c) Legacy malformed-shape matrix — 45 failed (`s28-legacy-shapes.test.ts`)

`INVALID_CASES` has **22 cases**: 10 invalid `arguments` entries (`7`, `true`,
`null`, `[]` as entry, `'str'`, `{content:1}`, `{content:true}`, `{content:null}`,
`{content:[]}`, `{content:{a:1}}`), 4 invalid camelCase `docString` records
(`{content:1}`, `{value:true}`, `{content:null}`, `{value:[]}`), 3 non-string
`step.keyword` (`5`, `{}`, `['Given']`), 1 non-string `element.keyword` (`5`), 1
non-string `element.type` (`5`), and 3 hook (`before`) malformed cases (hook
`arguments: [7]`, hook `arguments: [{content:1}]`, hook `docString: {content:1}`).

| Test title pattern | Total / failed | Expected vs actual on `53d046a` |
| --- | --- | --- |
| `parseLegacyValue and parseLegacyJson reject $label with clean prefixed Error` | 22 / 22 failed | **17 non-throwing cases** (all 10 `arguments` entries + all 4 `docString` records + all 3 hook malformed cases): neither `parseLegacyValue` nor `parseLegacyJson` threw — validation accepted them and `mapLegacy` succeeded (`failures` reported `must throw an Error: expected undefined to be defined`). **5 throwing cases with `TypeError:`** (3 `step.keyword` -> `.trim is not a function`, `element.keyword: 5` -> `.trim is not a function`, `element.type: 5` -> `.toLowerCase is not a function`): messages started with `Invalid legacy JSON in <source>: ` but contained `TypeError:` and `is not a function` instead of clean `keyword must be a string.` / stripped-`TypeError:` text. Also asserts `parseLegacyValue` and `parseLegacyJson` messages identical. |
| `spawned CLI rejects $label with exit 1, exact source prefix, empty stdout and no output files` (`node dist/cli.js <in> --out <out.html> --json --manifest <manifest.json>`) | 22 / 22 failed | **10 cases exited 0** instead of 1 (wrote report/manifest; `stdout` had summary JSON — tests assert status first). **7 cases exited 1 with unprefixed stderr** `tolkira: (value ?? "").replaceAll is not a function` (non-string content values reaching downstream normalization after `parseLegacyValue` returned, no `Invalid legacy JSON in <source>:` prefix at all). **5 cases exited 1 with stderr** `tolkira: Invalid legacy JSON in <path>: TypeError: …` (forbidden `TypeError:` and missing clean `keyword must be a string.`). All assert `ENOENT` on `outHtml` and `manifest` once error assertions pass (currently outputs exist for exit-0 cases; ENOENT would also fail). |
| `rejects malformed shapes with single --out output and no HTML file written` (single `--out` flag, 6 representative cases looped) | 1 / 1 failed | Failed on first case (`arguments: [7]` exited `0` instead of `1`, no stderr, HTML written). |

CLI stderr nuance (important for implementer): `src/cli/execute.ts:616` formats
caught errors as `io.stderr(\`tolkira: ${detail}\n\`)`. 29.2(c) changes only
`src/input/legacy.ts` (not `execute.ts`), so on current and target code spawned
CLI stderr is `tolkira: Invalid legacy JSON in <source>: <detail>\n` where
`<source>` is the resolved input path (`input.file`, `src/input/load.ts:64,200`).
Tests assert `stderr.startsWith(\`tolkira: Invalid legacy JSON in ${inputFile}: \`)`
(i.e. the exact contract adapter prefix after the CLI's existing `tolkira: `
writer prefix), `exit code 1`, `stdout === ''`, no `TypeError:` (and for
non-`element.type` cases no `is not a function` and field token; exact
`feature 1 element 1.keyword must be a string.` for `element.keyword: 5`), and
`ENOENT` for all requested file outputs. For `element.type: 5`, clean-catch
prefix stripping (`/^(?:TypeError|RangeError|ReferenceError):\s*/`) leaves V8's
`…toLowerCase is not a function` detail, which is expected by the contract (only
`TypeError:` is forbidden for `element.type`, per 29.1(c)).

Passing valid legacy controls (14 green guards in `s28-legacy-shapes.test.ts`):
- `arguments` omitted, `[]`, `[{}]`, `[{content:'a'}]`,
  `[{rows:[{cells:['a']}]}]` (5 tests; `parseLegacyValue` equals `parseLegacyJson`
  and expected `docString`/`dataTable` shape).
- camelCase `docString` `'text'`, `{content:'x'}`, `{value:'y'}`,
  `{content:'x', value:''}` (4 tests).
- `keyword` omitted, `null`, `'Given '` (3 tests; mapped keyword `'Given'`).
- snake_case `doc_string` `{value:'text', content_type:'text/plain'}` accepted and
  parsed envelopes byte-equal to envelopes without `doc_string` with fixed
  `idPrefix`/`startedAt` (1 test — confirms pre-existing unread adapter behavior).
- Base64 PNG `embeddings` screenshot: 1 attachment envelope with
  `mediaType: 'image/png'`, exact base64 `body`, `contentEncoding: BASE64`,
  inline `'image/png'` in `renderHtml`, and `summarizeReport` attachment count 1 /
  exact byte size (1 test).

### (d) Dependency and Dependabot pins — 3 new failed (2 in new file + 1 in `workflow-config.test.ts`)

New tests in `test/s28-dependency-pins.test.ts` (2 failed):
1. `pins markdown-it range to ^15.2.1 in package.json and lockfile root` —
   actual `'^15.2.0'` in `package.json` `dependencies['markdown-it']` (and lock
   root `'^15.2.0'`).
2. `pins lockfile node_modules/markdown-it to exact 15.2.1 with verified integrity and resolved URL` —
   actual lock version `'15.2.0'` (and 15.2.0 integrity instead of verified
   15.2.1 integrity above).

New test in `test/workflow-config.test.ts` (1 failed, YAML parsed via `yaml`
`parse()` as in `workflow-config-helpers.ts`):
3. `dependabot > ignores Playwright >=1.66.0 <2.0.0 updates for playwright and @playwright/test only (S28)` —
   `.github/dependabot.yml` npm entry has no `ignore` yet (`ignore rule for
   playwright: expected undefined to be defined`). Asserts `playwright` and
   `@playwright/test` each with `versions` `['>=1.66.0 <2.0.0']`, no
   `playwright-core` entry, `ignore` length 2 (`playwright` and
   `@playwright/test` ONLY), github-actions entry has no Playwright `ignore`.
   7-day cooldown pin in `workflow-config.test.ts` stays untouched and green.

Passing pin guards (2):
- `keeps markdown-it transitive dependency specs unchanged from upstream metadata (guard)` (`s28-dependency-pins.test.ts`).
- `dependabot > keeps Playwright manifest ranges and lockfile 1.65.x versions unchanged (guard)` (`playwright` dev `^1.65.0`, `@playwright/test` dev `^1.64.1`, `playwright-core` peer `^1.65.0`, all three lockfile `node_modules` versions `1.65.1` matching `/^1\.65\./`).

### (e) ReDoS and output-safety guards — 0 failed (6 green guards, recorded as guards)

In `test/s28-dependency-pins.test.ts`: the 3 contract payloads
(`'!['.repeat(10_000) + 'a'.repeat(50) + ']'.repeat(10_000)`,
`'['.repeat(10_000) + 'x\n'.repeat(2_000) + ']'.repeat(10_000)`, and bounded
shortcut-reference `'!['.repeat(50) + '['.repeat(49) + 'a\n'.repeat(20_000) +
']'.repeat(49) + '](u)'.repeat(50) + '\n\n[a]: /'`) each run through
`renderDescription` (with `createTranslator('en')`) and `renderReport` on a
Messages `feature.description`, appended with
`<script>alert(1)</script> <b>bold</b> ![alt](https://evil.example/x.png)`:
- Vitest timeout `10_000` ms per test, wall-time assertion `< 5_000` ms via
  `performance.now()` (actual `< 0.5 s` each on 15.2.0).
- Bounded output (`< input.length * 4 + 50_000` for `renderDescription`;
  payload 3 naturally expands `a\n` to `<br>\n` with `breaks: true` to ~3x input
  length, so a `< input + 50_000` bound would false-fail; `< input * 4 + 250_000`
  for full report HTML), no `<img` or `src=` or image destination URL in
  `renderDescription` output (alt-only image policy), no `<script>` in fragment /
  no `<script>alert(1)</script>` in full HTML, `&lt;script&gt;` and `&lt;b&gt;`
  escaping intact.

## Notes and nuances for the implementer (29.2 / 29.3)

- **Two summary line-truthiness cases diverge today:** summary's inline map at
  `src/summary.ts:488` uses `line ?` truthiness, so `-2`/`1.5`/`1e20` currently
  fail on summary as well as model. Replacing summary's map with
  `definitionSourceOf` fixes both and is required by our tests.
- **Current model `url` pipeline:** `sanitizeCiFields` runs `displayUri(ci.url)`,
  which is not an HTTP URL sanitizer — e.g. `file:///tmp/x` became `'tmp/x'`,
  `HTTP://CI.example.com/run 1` stayed uppercase/unencoded, and embedded `\n` or
  `\t` was stripped into a linkable URL. Tracking raw `meta.ci?.url` at freeze
  time and computing `safeCiUrl(firstCiRawUrl)` in `reportCiFrom` (29.2(a))
  resolves all 33 (a) failures.
- **CLI `tolkira: ` prefix:** spawned CLI stderr keeps `tolkira: ` (from
  `execute.ts:616`, unchanged by 29.2(c)). Do not strip `tolkira: ` in
  `execute.ts` — that would alter global CLI error formatting beyond S28 scope.
- **`element.type: 5` error detail:** clean catch strips leading `TypeError: `
  only, leaving `(element.type ?? "").toLowerCase is not a function` (or bundled
  equivalent expression text) after `Invalid legacy JSON in <source>: ` — do not
  assert absence of `is not a function` for `element.type`.
- **Selectors used for HTML checks:** header CI row `<span class="ci">…</span>`,
  Details CI row `<dt>CI</dt><dd>…</dd>` (both from `src/render/ci.ts`), scenario
  `data-search` read from `<details class="scenario">` **or**
  `<div class="scenario">` (first ambiguous/failed incident scenario renders as
  `<div class="scenario">` per `src/render/scenarios.ts:381-384`).
- **Expected `data-search` / HTML behavior in 29.2(b):** once model
  `definition.source` is canonical (`definitionSourceOf`), `steps.ts` renders
  `escapeHtml(definition.source)` and `scenarios.ts` `data-search` uses
  `(definition.source ?? '')` (without a second `displayUri` pass) — clean
  relative and already-canonical sources keep byte-identical HTML; home-only
  URIs omit `source` so `.definitionSource` span disappears while
  `<ul class="definitions">` / `definitionPattern` list remains on ambiguous
  steps.
- Public `dist/index.d.ts` and compat `.d.ts`/`.d.cts` byte identity, bundle
  sizes/ceilings (`502,583` / `427,294` hard bounds, `parity.json`
  `preChangeBytes`/`ceilingBytes` +2% rule, `EXPECTED_MANIFEST_SHA256` and
  `/^9ed211e5/` manifest prefix re-pin for `dist/report/index-run.d.ts`) and
  `s28-evidence.md` measurements belong to 29.2 per 29.1(e) — intentionally not
  asserted in Red. `safeCiUrl` and `definitionSourceOf` are internal-only exports
  from `src/report/index-run.ts` (never `src/index.ts`).
