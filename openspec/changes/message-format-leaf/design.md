# Design — message-format-leaf

## Context

Measured on `main` at `37209ce` (0.11.0 release, 2027-01-02):

- `src/render/i18n.ts` is 417 lines and owns four concerns: locale resolution
  (`resolveLocale`), the catalog translator and its `Intl` helpers, the
  message parser/formatter, and the German shell CSS. The parser/formatter
  block is:

  | Lines | Content |
  | --- | --- |
  | 12-19 | private node types `TextNode`, `ParamNode`, `PluralNode`, `Node` |
  | 32-55 | `MAX_MESSAGE_LENGTH`, parse cache, `pluralRules`/`numberFormat` caches |
  | 107-212 | `invalid`, `closingBrace`, `topLevelComma`, `parseBranches`, `parsePlaceholder`, `parseNodes`, `parse` |
  | 214-279 | `isEnglish`, `hashValue`, `paramValue`, `pluralValue`, `formatNodes`, `formatMessage` |

- `src/render/client-i18n.ts` is 57 lines with a regex formatter
  (`PLURAL`, `BRANCH`, `PARAM` at lines 7-10; `createClientFormatter` at
  18-56). `test/render/client-i18n.test.ts:49-55` pins that a missing or
  invalid plural count coerces to `0`; the server test
  `test/i18n/i18n.test.ts:251-264` pins a throw for the same input. The
  browser module imports nothing (`test/render/render-modules.test.ts:113`).
- `test/i18n/i18n-catalog.test.ts` is 580 lines and carries its own grammar
  implementation: `closingBrace` (92-102), `HEADER` (109), `pluralBranches`
  (111-137), `scanMessage` (139-200) and `placeholdersOf` (202-208), used by
  `assertMessages` (210-224) and the active-plural-category test (303-323).
  `docs/I18N.md` records the known mismatch: the catalog check rejects every
  unsupported form except a stray `}`, "which only the renderer rejects".
- `CLIENT_SCRIPT` is 17,487 bytes against the strict 17,500-byte cap (13 B
  headroom), SHA-256
  `fb906f8018980d7b439f09f474db05369c6009f1bc810c506090817a75950ed0`;
  `BASELINE_SCRIPT` is 3,353 bytes against 6,000. Every report embeds the
  client script, so any client bundle change re-pins all report bytes.
- Shipped catalogs have 232 keys each in `en` and `de` (21 `client.*` keys);
  the generated `src/i18n/catalogs.ts` is a leaf with no imports.
- Build-parity fixture (`test/fixtures/build/parity.json`) pins 90 dist
  entries, 106 tarball entries, 83 declarations (87 non-map dist entries) and
  every declaration hash. `tsconfig.build.json` emits one declaration per
  `src/**/*.ts` file, so a new leaf adds exactly one declaration.

Review target: `docs/BACKLOG.md` B-057;
`docs/research/architecture-2026-11.md` §2.8/§2.12;
`docs/research/architecture-session-2026-11.md` item 6.

## Goals / Non-Goals

**Goals**

- One implementation of the message grammar and server formatting, in a
  project-import-free leaf that both the server runtime and the catalog check
  consume.
- One catalog validation path: active-category and placeholder-parity checks
  sit on top of the same parser, so the catalog gate cannot accept syntax the
  runtime rejects.
- Pin server/browser formatting parity for every valid shipped message so the
  remaining two-adapter split is observable and safe.
- Zero report, CLI, summary, CI, email, history, client-script, CSS or catalog
  byte changes.

**Non-Goals**

- No browser parser/formatter unification; no change to `client-i18n.ts`.
- No client budget change, report byte re-pin or behavior change for invalid
  parameters.
- No new catalog key, locale, copy fix, `select` support or grammar change.
- No new dependency, config file, option or public export.
- No other B-057 candidate.

## Target shape

```
src/i18n/message-format.ts   (new leaf, ~200-220 lines, no project imports)
  exports:
    MAX_MESSAGE_LENGTH = 2000
    MessageInfo { placeholders: string[]; pluralParams: string[]; categories: string[] }
    analyzeMessage(message: string): MessageInfo
    formatMessage(message, params, locale): string
    isEnglishLocale(locale: string): boolean

src/render/i18n.ts           (~180-220 lines after)
  imports formatMessage + isEnglishLocale from ../i18n/message-format.js
  re-exports formatMessage (existing test/internal name)
  keeps: MessageKey re-export, ResolvedLocale, DIRECTIONS, SUPPORTED_LOCALES,
    cleanTag/supportedError/resolveLocale, TranslatorOptions, Translator,
    escapeJson/createTranslator and its per-translator Intl formatters,
    localeShellCss
```

### Leaf behaviour

Bodies move verbatim from `src/render/i18n.ts` for the node types, parse
cache, `pluralRules`/`numberFormat` caches, `invalid` through `parse`,
`isEnglish` (renamed `isEnglishLocale`), `hashValue`, `paramValue`,
`pluralValue`, `formatNodes` and `formatMessage`. No grammar rule, error
message, length cap, HTML/quote rejection, cache policy or plural fallback
changes.

`analyzeMessage(message)` calls the same cached `parse(message)` (so it
enforces the same length cap, HTML/quote rejection, balanced braces, supported
placeholder syntax, no nested plural, `other` required and stray-`}`
rejection) and walks the returned tree:

- `placeholders`: every parameter name in source order, including names
  inside plural branch bodies; duplicates are retained (the catalog check
  still dedupes and sorts).
- `pluralParams`: each plural placeholder name in source order.
- `categories`: each plural branch category in source order.

`analyzeMessage` performs no `Intl` lookups; locale-specific active-category
validation stays in the catalog check because it needs
`Intl.PluralRules(locale).resolvedOptions().pluralCategories`.

### Import and dependency direction

`src/i18n/message-format.ts` imports nothing (only platform `Intl` and
standard JS). `src/render/i18n.ts` imports it and `../i18n/catalogs.js`;
`test/i18n/i18n-catalog.test.ts` imports it; no renderer, client entry or
public module imports the leaf. No cycle is possible. `client-i18n.ts` stays
import-free.

### Catalog check after

`test/i18n/i18n-catalog.test.ts` deletes `closingBrace`, `HEADER`,
`pluralBranches` and the grammar in `scanMessage`/`placeholdersOf`. A thin
test-local adapter keeps the `where` prefix and active-category policy:

- call `analyzeMessage(message)` inside `try/catch`; on an error, throw
  `new Error(`${where}: ${detail}`)` where `detail` is the parser message
  with its `Invalid message: ` prefix removed (or the full message if it
  lacks the prefix);
- reject any category not in the locale's active set and require
  `other` (parser already requires it; assert it in the adapter so the
  policy stays explicit);
- return `{ placeholders: info.placeholders, categories: info.categories }`
  so `placeholdersOf` and the active-category test keep their assertions.

The fixture table (`bad-missing-key`, `bad-missing-description`,
`bad-empty-value`, `bad-placeholder`, `bad-missing-other`, `bad-category`,
`bad-unsorted`, `bad-html`, `bad-select`, `bad-quote`, `bad-long`) stays
unchanged and every fixture still throws with `file` and `key` in the
message. Shipped catalogs and catalog key counts stay untouched.

## Data flow (input to single HTML file — unchanged)

```
input adapters -> Messages envelopes -> LoadedRun (sanitise, index, summary)
  -> renderRunChunks -> buildReportModel
  -> views call Translator.t(key, params)
     -> i18n.ts createTranslator -> message-format.ts formatMessage
  -> one self-contained HTML file
client: report-client.ts -> client-i18n.ts createClientFormatter
  -> same active catalog messages from the inert JSON block
```

Only the module boundary between `i18n.ts` and the leaf moves; the rendered
bytes, fallback order, plural selection, number formatting and client path are
identical.

## File-level scope

| File | Change |
| --- | --- |
| `src/i18n/message-format.ts` | New leaf; parser, caches, `formatMessage`, `analyzeMessage`, `isEnglishLocale`, `MAX_MESSAGE_LENGTH`; ~200-220 lines |
| `src/render/i18n.ts` | Drop moved bodies; import leaf; re-export `formatMessage`; `createTranslator` uses `isEnglishLocale`; ~180-220 lines |
| `test/i18n/i18n-catalog.test.ts` | Replace local grammar with `analyzeMessage` adapter; keep active-category/placeholder checks and fixture table; import `analyzeMessage` from the leaf, drop the moved `MAX_MESSAGE_LENGTH` import |
| `test/i18n/message-format.test.ts` | New: structural pin, `analyzeMessage` edge tests, cross-formatter parity over all shipped `en`/`de` keys |
| `test/render/render-modules.test.ts` | Update the pinned `i18n.ts` import list to `../i18n/catalogs.js` + `../i18n/message-format.js` |
| `test/fixtures/build/parity.json` | Re-recorded for the one new declaration and the changed `i18n.d.ts` (approved build-contract change) |
| `test/tooling/build-parity.test.ts` | Update hard-coded counts 90/106/83/87 → 91/107/84/88, declaration manifest hash constant and expected dist/tarball shape |
| `docs/ARCHITECTURE.md` | Foundation paragraph: name `src/i18n/message-format.ts`; i18n owns locale resolution/translator, leaf owns grammar/formatter |
| `docs/I18N.md` | Remove the stray-`}` exception; state catalog check shares the runtime parser and browser formatter is pinned by the shipped-message parity test |
| `DESIGN.md` | Update the i18n module bullet with the leaf |

Forbidden in this change: `src/render/client-i18n.ts`, `src/render/report-client.ts`,
`scripts/build-search.mjs`, `src/render/client-bundle.ts`, `src/render/styles.ts`,
`src/render/report.css`, `src/i18n/catalogs.ts`, `src/i18n/locales/**`,
`src/index.ts`, `package.json`, `README.md`, `docs/CHANGELOG.md`, any other
source or test file.

## Acceptance criteria

- **AC1 — One server/catalog parser.** `src/i18n/message-format.ts` exists,
  imports no project module, and exports `MAX_MESSAGE_LENGTH`, `MessageInfo`,
  `formatMessage`, `analyzeMessage` and `isEnglishLocale`; every export has a
  consumer (the new test uses `MessageInfo`, `MAX_MESSAGE_LENGTH` and
  `analyzeMessage`; the catalog test uses `analyzeMessage`; `i18n.ts` uses
  `formatMessage` and `isEnglishLocale`).
  `src/render/i18n.ts` declares no `function closingBrace`, `topLevelComma`,
  `parseBranches`, `parsePlaceholder`, `parseNodes`, `parse` or `formatNodes`;
  it imports the leaf. `test/i18n/i18n-catalog.test.ts` declares no
  `function closingBrace`, `function pluralBranches` or `const HEADER`, and
  imports `analyzeMessage`. Proof: structural pin in the new test plus diff
  review; the new test cannot collect on the pre-change tree because the leaf
  is missing (Red).
- **AC2 — Runtime behavior identical.** Every existing `test/i18n/i18n.test.ts`
  assertion passes unmodified; `formatMessage` keeps its cache, fallback and
  error text; `createTranslator` keeps its locale/number/percent/duration/
  date/clientMessages behavior; `src/render/i18n.ts` still exports
  `formatMessage` for existing importers, while `MAX_MESSAGE_LENGTH` lives in
  the leaf (new grammar tests consume it; no production consumer existed).
- **AC3 — Catalog check uses the shared parser and keeps its policy.**
  `npm run i18n:check` is green; the fixture table still rejects every bad
  fixture with its file and key; placeholder parity and active plural
  categories per locale are still enforced; the parser's stray-`}` rejection
  now applies to catalog validation too. `analyzeMessage` tests cover plain
  and plural placeholders, branch placeholders, duplicates/order,
  `pluralParams`, categories, empty/no-placeholder text, cached determinism
  and every invalid family (length cap, `<`/`>`, `"`, stray `}`, unbalanced
  braces, malformed/empty placeholder, unsupported type/`select`, nested
  plural, missing `other`, malformed branch).
- **AC4 — Cross-formatter parity on shipped messages.** For every key in
  both shipped catalogs (`en` and `de`), with every placeholder supplied a
  valid numeric value from the boundary set `0`, `1`, `2`, `5`, `1234`,
  `formatMessage(message, params, locale)` equals
  `createClientFormatter(locale).format(message, params)`. The test also
  asserts `analyzeMessage` finds the expected non-empty placeholder set for
  plural keys and that a message with no placeholders round-trips. Existing
  browser invalid-parameter behavior remains pinned by the untouched
  `test/render/client-i18n.test.ts`.
- **AC5 — No observable byte change.** All report characterization hashes
  (9 fixtures + 10 option rows + Trends), both HTML goldens, report parity SHA
  `eba3e40494b60c50c1ff557daa2191e91156ba9d7ebe24810582d946563b79a3`,
  summary/CI/email/history/manifest/index/capabilities/help/version bytes,
  `CLIENT_SCRIPT` (17,487 B and SHA `fb906f80…`), `BASELINE_SCRIPT` (3,353 B),
  `REPORT_CSS_SHA256` and the generated catalogs are unchanged; no fixture or
  golden is regenerated; no client bundle rebuild output changes (run
  `npm run assets` and confirm `src/render/client-bundle.ts`,
  `src/render/styles.ts` and `src/i18n/catalogs.ts` are byte-identical).
- **AC6 — Package and bundle contract.** `npm run package:check` is green.
  Dist entries 90 → 91, tarball entries 106 → 107, declarations 83 → 84,
  non-map dist entries 87 → 88; the only new declaration is
  `dist/i18n/message-format.d.ts`; `dist/render/i18n.d.ts` changes by its
  re-export; the declaration manifest hash is re-pinned once through the
  approved build-parity update path and the updated counts/hash in
  `test/tooling/build-parity.test.ts`. `dist/index.d.ts` and the other public
  declaration hashes are byte-identical. Measure `dist/index.js`,
  `dist/cli.js` and `dist/compat/cucumber-html-reporter.js`; each stays
  within its existing ceiling (527,653 / 450,063 / 19,136 B); ±500 B per
  bundle is diagnosed and recorded, above 2 % stops.
- **AC7 — Gate green and tests not weakened.** `npm run hygiene` and
  `npm run check` are green (typecheck both projects, lint, knip, format,
  build, coverage at existing thresholds, no new suppression directive); the
  browser gate `npm run test:e2e` passes on Chromium, Firefox and WebKit
  because rendered report text passes through the moved module. No existing
  assertion is deleted, skipped or loosened; the only test edits are the
  catalog scanner replacement, the render-modules import-list update, the
  new test and the build-parity pins.
- **AC8 — Docs current and boundaries held.** `docs/ARCHITECTURE.md`,
  `docs/I18N.md` and `DESIGN.md` describe the leaf, the shared catalog parser
  and the browser adapter/parity pin. No README, changelog, package, spec,
  backlog row, adapter, report shell, PDF, email option or other B-057
  candidate is touched.

## Proof and verification plan

1. **Red:** `test/i18n/message-format.test.ts` cannot collect (missing
   `src/i18n/message-format.ts`), and the `render-modules` import-list
   assertion fails once updated; record both outputs. Validate the
   parity table against the current tree by comparing the server formatter
   and client formatter on a sample before moving code; record the result.
2. **Green/refactor:** move the parser/formatter bodies verbatim; update the
   catalog adapter; run the i18n suites, catalog check, characterization and
   goldens. A diff check (`git diff -M`) confirms moved blocks have no
   intra-block edits beyond export/rename lines.
3. **Byte probe:** run `npm run check` (includes `npm run assets`) and verify
   `git status` shows no change in generated `client-bundle.ts`, `styles.ts`
   or `catalogs.ts`; run `node scripts/build-search.mjs` check via the build
   script guard; verify the pinned report/golden/parity hashes.
4. **Package probe:** run `npm run build` then `npm run package:check`;
   update parity fixture and count constants; record bundle deltas,
   declaration manifest hash and tarball entries in the change gate record.
5. **Browser gate:** `npm run test:e2e` on all three engines.
6. **Reviews:** SCR, CR, DAR, STR and ILA (localisation surface); PCA if a
   bundle delta leaves the ±500 B diagnostic trigger or the change counter
   reaches three. No CMP (no user-facing feature), no SEC (no untrusted input,
   HTML sink, path or dependency change), no UXR (no markup/CSS change).

No DROP-IN host row is required: no input adapter, report shell markup, print,
PDF, email or compatibility-shim behavior changes and every output byte is
identical. Record this classification in the gate; if a reviewer disputes it,
the coordinator decides before merge (rows 1 and 3 are the relevant ones).

## Hard parts and risks

- **Two formatters remain by design.** A future change could still drift on
  invalid parameters; the parity test only covers valid shipped messages, and
  the browser/server invalid-parameter policies stay deliberately different.
  Mitigation: the parity table covers every shipped key and numeric boundary
  values; `docs/I18N.md` states the split and the pinned differences.
- **Catalog fixture message text.** Replacing scanner error text with parser
  error text changes only the failure message of invalid future catalogs; the
  fixture assertions require `file` and `key`, which the adapter preserves.
  Do not assert exact old scanner prose; keep the `where` prefix.
- **Analyzer walk completeness.** `analyzeMessage` must include placeholders
  inside plural branches and duplicates; missing them would silently weaken
  placeholder parity. Dedicated tests pin branch placeholders, duplicates and
  ordering; existing catalogs already contain branch placeholders.
- **Cache/Intl state.** The parse cache and `pluralRules`/`numberFormat`
  caches move to the leaf; `createTranslator` keeps its per-translator
  formatters. Do not merge the two caches: translator caches percent/date
  options that differ from message formatting, and the leaf cache stays
  keyed only by message text.
- **Bundle/declaration churn.** Moving code across files can shift esbuild
  locals (rename cascade) and adds one declaration. Measure all bundles and
  re-pin through the approved parity update; never raise ceilings or remove a
  declaration guard.
- **Client budget.** The 13 B headroom makes any accidental client entry
  import of the leaf a likely build failure and a report-byte change. Verify
  `CLIENT_SCRIPT` length/SHA stays identical and `client-i18n.ts` remains
  import-free.
- **Coverage.** New `analyzeMessage` branches must be covered so the existing
  95 % line/function thresholds stay green; do not lower thresholds.

## Rollback

Single coherent change: one leaf extraction, one test replacement, one new
test and the parity/doc pins. Revert the change commits; no schema, data,
public API, option, catalog or dependency migration exists. The parity fixture
returns to the pre-change baseline with the code revert.

## ADRs and references

- ADR 0002 (one package, ESM, Node 22+) — unchanged module layout and package
  shape.
- ADR 0005 (server-rendered shell) — the report renderer keeps its one
  translator and one formatter path; no new renderer runtime.
- `docs/agents/internal-seam-template.md` — skip specs, acceptance criteria
  in this design, per-bundle expectation and ±500 B / 2 % stop rule.
- Archived precedents: `2026-11-28-sidecar-reader` (leaf extraction with
  two policy callers), `2026-11-28-report-view-split` (module-set/layer pin
  updates), `2026-11-29-path-identity` (structural pin and parity bars).

## Estimate

TDD-Red ≈ 1.5 h; implementer ≈ 2 h (verbatim move, catalog adapter, parity
test); proofs, browser gate and docs ≈ 1.5-2 h; review-fixer ≈ 1 h. About
5-6 h, one implementer day, two workers, no new dependency, no fixture file.

## Stop conditions

- Any report, email, CLI, summary, CI, history, manifest, capabilities, help
  or version byte differs → stop, diagnose, never re-pin in this change.
- `CLIENT_SCRIPT`/`BASELINE_SCRIPT`/CSS/catalog bytes or length change, or
  `client-i18n.ts` gains an import → stop.
- The cross-formatter parity test fails for a shipped message → stop and
  report the behavior drift; do not change client or server behavior here.
- A catalog fixture stops failing with `file` and `key`, or an existing test
  assertion is deleted/skipped/loosened → stop.
- `dist/index.d.ts` or a public declaration hash changes, a dependency or
  package export moves, or a bundle delta exceeds 2 % (or leaves ±500 B
  without diagnosis) → stop/diagnose.
- The parser cannot be moved without changing a body beyond export/rename/
  import lines → re-open this design.
