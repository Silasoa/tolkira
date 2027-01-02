# Design — message-format-leaf

## Context

Measured on `main` at `37209ce` (0.11.0 release, 2027-01-02):

- `src/render/i18n.ts` is 417 lines and owns four concerns: locale resolution
  (`resolveLocale`), the catalog translator and its `Intl` helpers, the
  message parser/formatter, and the German shell CSS. The parser/formatter
  block is:

  | Lines | Content |
  | --- | --- |
  | 12-19 | private node types `TextNode`, `ParamNode`, `PluralNode`, `Node` (8 lines) |
  | 31-55 | `MAX_MESSAGE_LENGTH` doc comment + value, parse cache, `pluralRules`/`numberFormat` caches (25 lines) |
  | 107-212 | `invalid`, `closingBrace`, `topLevelComma`, `parseBranches`, `parsePlaceholder`, `parseNodes`, `parse` (106 lines) |
  | 214-279 | `isEnglish`, `hashValue`, `paramValue`, `pluralValue`, `formatNodes`, `formatMessage` (66 lines) |

  Those moved spans total 205 lines (8 + 25 + 106 + 66) before adding
  `analyzeMessage`, so the new leaf is expected at ~235-245 lines. Line 31 is
  the `MAX_MESSAGE_LENGTH` JSDoc comment so it moves with its constant.

- `src/render/client-i18n.ts` is 57 lines with a regex formatter
  (`PLURAL`, `BRANCH`, `PARAM` at lines 7-10; `createClientFormatter` at
  18-57, closing brace on line 57). `test/render/client-i18n.test.ts:49-55` pins that a missing or
  invalid plural count coerces to `0`; the server test
  `test/i18n/i18n.test.ts:251-264` pins a throw for the same input. The
  browser module imports nothing (`test/render/render-modules.test.ts:113`).
- `test/i18n/i18n-catalog.test.ts` is 580 lines and carries its own grammar
  implementation: `closingBrace` (92-102), `HEADER` (109), `pluralBranches`
  (111-137), `scanMessage` (139-200) and `placeholdersOf` (202-208), used by
  `assertMessages` (210-224) and the active-plural-category test (303-323).
  Today's scanner accepts a stray `}`, `{name,}`, `{name extra}`,
  `{name{foo}}` and `{name!}` while the runtime parser rejects all of them;
  `docs/I18N.md` quotes the stray-`}` case as "which only the renderer
  rejects". Other grammar drift can enter the test scanner independently of
  runtime changes.
- Round-1 verification ran the real server and client formatters over all 232
  `en` + 232 `de` catalog keys with numeric boundary values `0/1/2/5/1234`
  (2,320 cases) and found **0 divergences**, plus 0 divergences for
  representative valid string/empty/edge probes including `de-AT`, excluding
  the pinned invalid-plural policy split. This is the parity baseline to
  re-record in `red-run.md` at implementation time.
- `CLIENT_SCRIPT` is 17,487 bytes against the strict 17,500-byte cap (13 B
  headroom), SHA-256
  `fb906f8018980d7b439f09f474db05369c6009f1bc810c506090817a75950ed0`;
  `BASELINE_SCRIPT` is 3,353 bytes against 6,000. Every report embeds the
  client script, so any client bundle change re-pins all report bytes.
- Shipped catalogs have 232 keys each in `en` and `de` (21 `client.*` keys);
  the generated `src/i18n/catalogs.ts` is a leaf with no imports.
- Build-parity fixture (`test/fixtures/build/parity.json`) pins 90 dist
  entries, 106 tarball entries, 83 declarations (82 `.d.ts` + 1 `.d.cts`, 87
  non-map dist entries), manifest hash prefix `0d536bd2…`, public hashes and
  report SHA; `tsconfig.build.json` emits one declaration per
  `src/**/*.ts` file, so a new leaf adds exactly one declaration.
  `test/report/display-uri-hardening-s9.test.ts` (exactly 2,069 lines,
  pinned `maxLines: 2069`) pins fixture counts, the manifest prefix and
  ceilings; `test/pdf/pdf-size-warning-api.test.ts` pins only the
  `dist/pdf.d.ts` declaration hash and the declaration-manifest hash
  (:195-199), not fixture counts or ceilings. Both must be updated (the PDF
  test changes only :198-199, keeping `dist/pdf.d.ts` at :195-197 unchanged).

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
  runtime rejects. Add the inline catalog boundary regression test for stray
  `}`.
- Pin server/browser formatting parity for every valid shipped message with
  numeric boundary values, non-plural string/empty/missing/edge probes and
  `de-AT`.
- Zero report, CLI, summary, CI, email, history, client-script, CSS or catalog
  byte changes; approved build-parity pins updated only as specified.

**Non-Goals**

- No browser parser/formatter unification; no change to `client-i18n.ts`.
- No client budget change, report byte re-pin or behavior change for invalid
  parameters.
- No new catalog key, locale, copy fix, `select` support or grammar change.
- No new dependency, config file, option or public export.
- No other B-057 candidate; no `feature-layout-planner` work here (it is a
  separate later change rebased on this slice).

## Target shape

```
src/i18n/message-format.ts   (new leaf, ~235-245 lines, no project imports)
  exports:
    MAX_MESSAGE_LENGTH = 2000
    MessageInfo { placeholders: string[]; pluralParams: string[]; categories: string[] }
    analyzeMessage(message: string): MessageInfo
    formatMessage(message, params, locale): string
    isEnglishLocale(locale: string): boolean

src/render/i18n.ts           (~180-220 lines after)
  imports (in this order, single statements):
    import { catalogs, en as english, type MessageKey } from '../i18n/catalogs.js';
    import { formatMessage, isEnglishLocale } from '../i18n/message-format.js';
    export { formatMessage };
  removes its MAX_MESSAGE_LENGTH export (moved to the leaf)
  keeps: MessageKey re-export, ResolvedLocale, DIRECTIONS, SUPPORTED_LOCALES,
    cleanTag/supportedError/resolveLocale, TranslatorOptions, Translator,
    escapeJson/createTranslator and its per-translator Intl formatters,
    localeShellCss
```

The exact import shape matters: `test/render/render-modules.test.ts:109-112`
matches every `from '…'` specifier, so one import from the leaf plus a local
`export { formatMessage };` yields the two-entry expected list
`['../i18n/catalogs.js', '../i18n/message-format.js']` without a duplicate.
`dist/render/i18n.d.ts` changes by removing the `MAX_MESSAGE_LENGTH`
declaration and adding the `formatMessage` re-export.

### Leaf behaviour

Bodies move verbatim from `src/render/i18n.ts` for the node types, parse
cache, `pluralRules`/`numberFormat` caches, `invalid` through `parse`,
`isEnglish` (renamed `isEnglishLocale`), `hashValue`, `paramValue`,
`pluralValue`, `formatNodes` and `formatMessage`. No grammar rule, error
message, length cap, HTML/quote rejection, cache policy or plural fallback
changes.

`analyzeMessage(message)` calls the same cached `parse(message)` (so it
enforces the same length cap, HTML/quote rejection, balanced braces, supported
placeholder syntax, no nested plural, `other` required, stray-`}` and
malformed-placeholder rejection, and the `{name,}`/`{name extra}`/
`{name{foo}}`/`{name!}` family) and walks the returned tree:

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
standard JS). `src/render/i18n.ts` imports it after `../i18n/catalogs.js`;
`test/i18n/i18n-catalog.test.ts` imports `analyzeMessage` from it; no
renderer, client entry or public module imports the leaf. No cycle is
possible. `client-i18n.ts` stays import-free.

### Catalog check after

`test/i18n/i18n-catalog.test.ts` deletes `closingBrace`, `HEADER`,
`pluralBranches` and the grammar in `scanMessage`/`placeholdersOf`. A thin
test-local adapter keeps the `where` prefix and active-category policy:

- call `analyzeMessage(message)` inside `try/catch`; on an error, throw
  `new Error(`${where}: ${detail}`)` where `detail` is the parser message
  with its `Invalid message: ` prefix removed (or the full message if it
  lacks the prefix);
- reject any category not in the locale's active set and require `other`
  (parser already requires it; assert it in the adapter so the policy stays
  explicit);
- return `{ placeholders: info.placeholders, categories: info.categories }`
  so `placeholdersOf` and the active-category test keep their assertions.

The fixture table (`bad-missing-key`, `bad-missing-description`,
`bad-empty-value`, `bad-placeholder`, `bad-missing-other`, `bad-category`,
`bad-unsorted`, `bad-html`, `bad-select`, `bad-quote`, `bad-long`) stays
unchanged and every fixture still throws with `file` and `key` in the
message. Add one inline regression case in the same file using
`validatePair(...)` with a pair whose English and German value contains a
stray `}`, asserting the error names `file` and `key`. No new i18n fixture is
added; render/E2E fixtures and goldens stay frozen; only the approved
`test/fixtures/build/parity.json` re-record changes. Shipped catalogs and
catalog key counts stay untouched. This test-only validation correction is
covered by AC3 under the accepted `skip_specs: true` decision. The catalog
test keeps importing `formatMessage` from `../../src/render/i18n.js` (its
existing re-export) and imports `analyzeMessage` from
`../../src/i18n/message-format.js`, dropping the moved
`MAX_MESSAGE_LENGTH` import.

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
| `src/i18n/message-format.ts` | New leaf; parser, caches, `formatMessage`, `analyzeMessage`, `isEnglishLocale`, `MAX_MESSAGE_LENGTH`, `MessageInfo`; ~235-245 lines |
| `src/render/i18n.ts` | Drop moved bodies; single import statement + local `export { formatMessage };`; remove `MAX_MESSAGE_LENGTH` export; `createTranslator` uses `isEnglishLocale`; ~180-220 lines |
| `test/i18n/i18n-catalog.test.ts` | Replace local grammar with `analyzeMessage` adapter; keep active-category/placeholder checks and fixture table; add inline stray-`}` `validatePair` regression; keep `formatMessage` imported from `src/render/i18n.js`; import `analyzeMessage` from the leaf; drop the moved `MAX_MESSAGE_LENGTH` import |
| `test/i18n/message-format.test.ts` | New: structural pin, `analyzeMessage` edge tests, typed with `MessageInfo`/`MAX_MESSAGE_LENGTH`, and cross-formatter parity over all shipped `en`/`de` keys with numeric boundary + string/empty/missing/edge probes incl. `de-AT` |
| `test/render/render-modules.test.ts` | Update the pinned `i18n.ts` import list to exactly `['../i18n/catalogs.js', '../i18n/message-format.js']` (single import + local export) |
| `test/fixtures/build/parity.json` | Approved re-record: one new declaration and changed `i18n.d.ts`/manifest/counts; baseline label keeps `0.9.0`/`2b57000` lineage tokens |
| `test/tooling/build-parity.test.ts` | Update enumerated pins: `EXPECTED_MANIFEST_SHA256` (:20-21), baseline tokens (:180-181), dist 90→91 (:182,184,247,249), tarball 106→107 (:185,187), non-map 87→88 (:193), declarations/hash count 83→84 (:198-199,252,290), `.d.ts` 82→83 (:253-255); `expectedPreChangeBytes` (:212-217) and ceiling consistency (:224-226) only if any bundle shifts; public hashes and report SHA stay unchanged |
| `test/report/display-uri-hardening-s9.test.ts` | Line-neutral within 2,069/2,069 `maxLines`: update :1925-1929 counts 84/84/91/107 and measured manifest prefix; update :1937-1944 ceilings only if a bundle shifts; keep `dist/display-path.d.ts` prefix, public `dist/index.d.ts` hash and report prefix unchanged |
| `test/pdf/pdf-size-warning-api.test.ts` | Update :198-199 full declaration manifest hash to the measured new hash; keep `dist/pdf.d.ts` hash :195-197 unchanged |
| `docs/ARCHITECTURE.md` | Replace "Two shared foundation modules carry localisation: `i18n.ts` owns locale resolution..." with "Three localisation modules carry the shared message path: `src/i18n/message-format.ts` owns the message grammar, `formatMessage` and `analyzeMessage`; `i18n.ts` owns locale resolution, the catalog translator and locale-aware number/percent/duration/date helpers, caching `Intl` formatters per translator; `client-i18n.ts` owns the browser formatter for the embedded `client.*` block, with every `Intl.PluralRules` category and numeric `#` parameters." Keep the render foundation list (`escape.ts` ... `i18n.ts` and `client-i18n.ts`) unchanged because `src/i18n/message-format.ts` lives outside `src/render/`; note browser parity pin |
| `docs/I18N.md` | Replace "The catalog check rejects all of these except a stray `}`, which only the renderer rejects." with shared-parser wording covering stray `}` and malformed placeholder forms; extend the mid-sentence clause "the client formatter lives in `src/render/client-i18n.ts`." with the parity test |
| `DESIGN.md` | `i18n.ts` bullet adds the leaf; `client-i18n.ts` bullet notes shipped-message parity pin |

Forbidden in this change: `src/render/client-i18n.ts`, `src/render/report-client.ts`,
`scripts/build-search.mjs`, `src/render/client-bundle.ts`, `src/render/styles.ts`,
`src/render/report.css`, `src/i18n/catalogs.ts`, `src/i18n/locales/**`,
`src/index.ts`, `package.json`, `README.md`, `docs/CHANGELOG.md`, any other
source or test file, and every fixture/golden other than the approved
`test/fixtures/build/parity.json` re-record. The approved test edits are
exactly the files in the table above.

## Build-parity re-record policy

The build-parity re-record is part of this change's approval; record the
approval in `gate-evidence.md` before running the update. Use the approved
path only: always run through npm, never the script directly on Windows,
after `npm run build`.

1. **Record pre-update facts** in
   `openspec/changes/message-format-leaf/gate-evidence.md`: current
   `test/fixtures/build/parity.json` baseline label, dist 90 / non-map 87 /
   tarball 106 / declarations 83 (82 `.d.ts` + 1 `.d.cts`), manifest hash
   `0d536bd2e49ffcd596522d7d7b6ac436f75f5f36b024ed75316b81bc30ad0cf4`,
   public declaration hashes (`dist/index.d.ts`
   `1a222efaa19b32559f98f3431dd4faccaaca251e91d3578c057034e7066c6d0d`,
   compat `.d.ts` `cfc76693…`, compat `.d.cts` `eaf9f492…`), report SHA
   `eba3e40494b60c50c1ff557daa2191e91156ba9d7ebe24810582d946563b79a3`,
   and four bundle `preChangeBytes`/`ceilingBytes` pairs: `dist/cli.js`
   517,307/527,653 B; `dist/index.js` 441,239/450,063 B; compat ESM
   18,761/19,136 B; compat CJS 300/306 B.
2. **Update through npm** (preserve lineage tokens `0.9.0` and `2b57000`):
   `npm run parity:update -- "--baseline=message-format-leaf over 0.11.0 release on email-default-wrap over tagged-pdf over pdf-os-sandbox over pdf-size-warning over pdf-footer-text over pdf-paper custom paper on 0.10.0 release on 0.9.0 baseline 2b57000"`.
3. **Inspect the fixture diff** before accepting it. Confirm public hashes and
   report SHA are unchanged (a change stops the re-pin); confirm the emitted
   set gains exactly `dist/i18n/message-format.d.ts` and changes
   `dist/render/i18n.d.ts`; confirm counts 90→91 dist, 87→88 non-map,
   106→107 tarball, 83→84 declarations (82→83 `.d.ts`, 1 `.d.cts`), and the
   measured manifest hash.
4. **Bundle outcome policy**:
   - If all four measured JS bundles are byte-identical to their pre-change
     sizes, keep the existing `preChangeBytes`/`ceilingBytes` numbers
     (517,307/527,653; 441,239/450,063; 18,761/19,136; 300/306) and update
     only the counts, hashes, manifest and baseline-label pins.
   - If any bundle shifts, use the approved path's re-baseline result;
     diagnose and record the old→new delta per bundle in `gate-evidence.md`
     (±500 B is the diagnostic trigger, above 2 % is a hard stop). Update
     `expectedPreChangeBytes` and the ceiling assertions in
     `test/tooling/build-parity.test.ts:212-227` and
     `test/report/display-uri-hardening-s9.test.ts:1937-1944` to match the
     measured fixture in the same commit. Never hand-edit ceilings outside
     the approved path or claim old ceilings apply unconditionally.
5. **Pinned expectations**: update every pin enumerated in the file table
   (including `.d.ts` 82→83 at `build-parity.test.ts:253-255`), keep
   `EXPECTED_PUBLIC_HASHES`/`EXPECTED_REPORT_SHA256` and the unchanged
   prefixes/hashes in the display-URI and PDF tests intact, and keep
   `test/report/display-uri-hardening-s9.test.ts` at exactly 2,069 lines.
   No assertion is deleted, skipped or loosened.

If `feature-layout-planner` lands later, its rebased counts are expected
92/108/85/89 (85 declarations, 84 `.d.ts`); always re-measure at the
implementation base.

## Acceptance criteria

- **AC1 — One server/catalog parser.** `src/i18n/message-format.ts` exists,
  imports no project module, and exports `MAX_MESSAGE_LENGTH`, `MessageInfo`,
  `formatMessage`, `analyzeMessage` and `isEnglishLocale`; every export has a
  consumer (the new test uses `MessageInfo`, `MAX_MESSAGE_LENGTH`,
  `analyzeMessage` and `formatMessage`; the catalog test uses
  `analyzeMessage` and imports `formatMessage` from `src/render/i18n.js`;
  `i18n.ts` uses `formatMessage` and `isEnglishLocale`).
  `src/render/i18n.ts` declares none of `function invalid`, `pluralRules`,
  `numberFormat`, `closingBrace`, `topLevelComma`, `parseBranches`,
  `parsePlaceholder`, `parseNodes`, `parse`, `isEnglish`, `hashValue`,
  `paramValue`, `pluralValue`, `formatNodes`, `formatMessage`; it uses one
  import statement from the leaf and a local `export { formatMessage };`.
  `test/i18n/i18n-catalog.test.ts` declares no `function closingBrace`,
  `function pluralBranches` or `const HEADER`, imports `analyzeMessage` from
  `../../src/i18n/message-format.js`, keeps importing `formatMessage` from
  `../../src/render/i18n.js`, and drops `MAX_MESSAGE_LENGTH`. Proof:
  structural pin in the new test (all assertions above) plus diff review; the
  new test cannot collect on the pre-change tree because the leaf is missing
  (Red).
- **AC2 — Runtime behavior identical.** Every existing
  `test/i18n/i18n.test.ts` assertion passes unmodified; `formatMessage` keeps
  its cache, fallback and error text; `createTranslator` keeps its
  locale/number/percent/duration/date/clientMessages behavior;
  `src/render/i18n.ts` still exports `formatMessage` for existing importers,
  while `MAX_MESSAGE_LENGTH` moves to the leaf (new grammar tests consume it;
  no production consumer existed). `dist/render/i18n.d.ts` loses
  `MAX_MESSAGE_LENGTH` and gains the `formatMessage` re-export.
- **AC3 — Catalog check uses the shared parser and keeps its policy.**
  `npm run i18n:check` is green; the fixture table still rejects every bad
  fixture with its file and key; placeholder parity and active plural
  categories per locale are still enforced; the parser's stray-`}` and
  malformed-placeholder rejection (`{name,}`, `{name extra}`, `{name{foo}}`,
  `{name!}`) now applies to catalog validation too; the inline `validatePair`
  stray-`}` boundary regression case rejects with `file` and `key` (no new
  fixture file). `analyzeMessage` tests cover plain and plural placeholders,
  branch placeholders, duplicates/order, `pluralParams`, categories,
  empty/no-placeholder text, cached determinism and every invalid family
  (length cap, `<`/`>`, `"`, stray `}`, unbalanced braces, malformed/empty
  placeholder including `{name,}`, `{name extra}`, `{name{foo}}`, `{name!}`,
  unsupported type/`select`, nested plural, missing `other`, malformed
  branch).
- **AC4 — Cross-formatter parity on shipped keys.** The parity test iterates
  all shipped catalog keys dynamically (`Object.keys` of the generated `en`
  and `de` catalogs, asserting the sets are non-empty and equal — not a
  hardcoded 232-key snapshot). For every key in both shipped catalogs:
  1. **numeric boundary pass**: every placeholder supplied each value from
     `0`, `1`, `2`, `5`, `1234` (including plural parameters), comparing
     `formatMessage(message, params, locale)` with
     `createClientFormatter(locale).format(message, params)`;
  2. **non-plural string/edge pass**: non-plural placeholders supplied
     probes including `'Ada'`, `''`, `'a{name}#b'` and a long text value
     alongside a valid plural value where applicable, plus a missing
     non-plural parameter probe (server and browser both omit it), and at
     least a representative pass under `de-AT`; compare the two formatters;
  entirely excluding invalid plural parameters, whose server-throw/browser-
  coerce split stays pinned by the untouched
  `test/render/client-i18n.test.ts:49-55` and
  `test/i18n/i18n.test.ts:251-264`. The test also asserts `analyzeMessage`
  finds the expected non-empty placeholder set for plural keys and that a
  message with no placeholders round-trips. The browser adapter remains a
  regex subset with canonical `{name, plural, ...}` spacing; shipped
  catalogs are authored in that form and the parity test covers them (a
  future non-canonical spacing form belongs to the deferred parser
  unification). Record the verified zero-divergence baseline in
  `red-run.md`.
- **AC5 — No observable byte change.** All report characterization hashes
  (9 fixtures + 10 option rows + Trends), both HTML goldens, report parity SHA
  `eba3e40494b60c50c1ff557daa2191e91156ba9d7ebe24810582d946563b79a3`,
  summary/CI/email/history/manifest/index/capabilities/help/version bytes,
  `CLIENT_SCRIPT` (17,487 B and SHA `fb906f80…`), `BASELINE_SCRIPT` (3,353 B),
  `REPORT_CSS_SHA256` and the generated catalogs are unchanged; no fixture or
  golden is regenerated except the approved `parity.json` re-record; no
  client bundle rebuild output changes (run `npm run assets` and confirm
  `src/render/client-bundle.ts`, `src/render/styles.ts` and
  `src/i18n/catalogs.ts` are byte-identical).
- **AC6 — Package and bundle contract.** `npm run package:check` is green.
  On the current baseline, dist entries 90 → 91, non-map dist 87 → 88,
  tarball entries 106 → 107, declarations 83 → 84 (82 → 83 `.d.ts` plus one
  `.d.cts`); if `feature-layout-planner` lands later expect 92/108/85/89 and
  re-measure at the implementation base. The only new declaration is
  `dist/i18n/message-format.d.ts`; `dist/render/i18n.d.ts` loses
  `MAX_MESSAGE_LENGTH` and gains the `formatMessage` re-export;
  `dist/index.d.ts` and the other public declaration hashes are
  byte-identical; report SHA is unchanged. The build-parity fixture and
  manifest hash are re-recorded once through the approved npm path with the
  baseline label preserving `0.9.0`/`2b57000`, after recording the pre-update
  facts and inspecting the diff; all pins enumerated in the file table
  (`build-parity.test.ts:20-21,180-187,193,198-199,212-227,247-255,290`;
  `display-uri-hardening-s9.test.ts:1925-1929,1937-1944` line-neutrally at
  2,069 lines; `pdf-size-warning-api.test.ts:198-199`) update to the measured
  values. Measure all four JS bundles; if byte-identical keep the existing
  baselines/ceilings and update only counts/hashes; if any shifts, record and
  diagnose the delta per bundle (±500 B diagnostic, above 2 % stop), update
  `expectedPreChangeBytes` and all ceiling assertions consistently, and never
  claim old ceilings apply unconditionally.
- **AC7 — Gate green and tests not weakened.** `npm run hygiene`,
  `npm run check` (typecheck both projects, lint, knip, format, build,
  coverage at existing thresholds, no new suppression directive),
  `npm run test:e2e` on Chromium, Firefox and WebKit and
  `npm run package:check` are all green in the explicit final full-gate task
  after the docs/pin updates and any fixer pass; commit only after that gate
  passes. No existing assertion is deleted, skipped or loosened; the only
  test edits are the catalog scanner replacement with inline stray-`}`
  regression, the render-modules import-list update, the new test, the
  approved parity pin updates in `test/tooling/build-parity.test.ts`,
  `test/report/display-uri-hardening-s9.test.ts` (exact 2,069 lines) and
  `test/pdf/pdf-size-warning-api.test.ts`, and the approved
  `test/fixtures/build/parity.json` re-record.
- **AC8 — Docs current and boundaries held.** Update the exact sentences:
  `docs/ARCHITECTURE.md` foundation paragraph "Two shared foundation modules
  carry localisation: `i18n.ts` owns locale resolution, the catalog translator
  and locale-aware number/percent/duration/date helpers, caching `Intl`
  formatters per translator; `client-i18n.ts` owns the browser formatter for
  the embedded `client.*` block, with every `Intl.PluralRules` category and
  numeric `#` parameters." becomes "Three localisation modules carry the
  shared message path: `src/i18n/message-format.ts` owns the message grammar,
  `formatMessage` and `analyzeMessage`; `i18n.ts` owns locale resolution, the
  catalog translator and locale-aware number/percent/duration/date helpers,
  caching `Intl` formatters per translator; `client-i18n.ts` owns the browser
  formatter for the embedded `client.*` block, with every `Intl.PluralRules`
  category and numeric `#` parameters." (the render foundation list at
  :357-360 stays unchanged because `src/i18n/message-format.ts` is outside
  `src/render/`). `docs/I18N.md` supported-syntax paragraph "The catalog check
  rejects all of these except a stray `}`, which only the renderer rejects."
  becomes shared-parser wording rejecting stray `}` and malformed placeholder
  forms while keeping active-category/placeholder checks, and the
  client-formatter clause "the client formatter lives in
  `src/render/client-i18n.ts`." (lowercase mid-sentence in the final paragraph
  after "the embedded `client.*` messages ... data block;") notes the
  shipped-message parity test.
  `DESIGN.md` bullets "- `i18n.ts` - locale resolution, catalogs, translator
  and locale-aware number, percent, duration and date helpers; caches `Intl`
  formatters per translator." and "- `client-i18n.ts` - browser formatter for
  the embedded `client.*` block, with every `Intl.PluralRules` category and
  numeric `#` parameters." add the leaf and parity pin. No README, changelog,
  package, spec, backlog row, adapter, report shell, PDF, email option or
  other B-057 candidate is touched. The coordinator accepted the DROP-IN
  no-host-row exception for byte-identical outputs; the byte-identity reason
  will be recorded in
  `openspec/changes/message-format-leaf/gate-evidence.md` (the fallback if
  revoked is the full five-row host matrix, since the moved formatter is
  shared by every report/email/PDF host row).

## Proof and verification plan

1. **Red (`openspec/changes/message-format-leaf/red-run.md`):**
   `test/i18n/message-format.test.ts` cannot collect (missing
   `src/i18n/message-format.ts`), and the `render-modules` import-list
   assertion fails once updated; record both outputs. Record the verified
   parity baseline (numeric boundary + string/empty/missing/edge incl.
   `de-AT` over all dynamically enumerated shipped keys, 0 divergences) and
   the current catalog scanner divergence probes (stray `}`, `{name,}`,
   `{name extra}`, `{name{foo}}`, `{name!}`) before moving code.
2. **Green/refactor:** move the parser/formatter bodies verbatim; update the
   catalog adapter and inline stray-`}` regression; run the i18n suites,
   catalog check, characterization and goldens. A diff check (`git diff -M`)
   confirms moved blocks have no intra-block edits beyond export/rename
   lines. Do not commit yet.
3. **Record pre-update facts, build and package check:** record the
   pre-update parity facts in
   `openspec/changes/message-format-leaf/gate-evidence.md` (baseline label,
   counts, manifest/public/report hashes, bundle pairs), then run
   `npm run build` and `npm run package:check` before touching the parity
   fixture.
4. **Parity re-record and pin/docs updates:** run the approved
   `npm run parity:update` invocation from the Build-parity re-record policy
   above; inspect the fixture diff and confirm public hashes/report SHA
   unchanged; update every pinned test/hash/count and the docs; record the
   fixture diff inspection, manifest hash, counts and bundle outcome in
   `gate-evidence.md`; verify the display-URI test is still 2,069 lines.
5. **Pre-review byte/coverage/browser gate:** run `npm run hygiene` and
   `npm run assets` and confirm generated `client-bundle.ts`, `styles.ts` and
   `catalogs.ts` are byte-identical; run `npm run check` (build + coverage)
   and verify the pinned report/golden/parity hashes; run
   `npm run test:e2e` on all three engines (optionally `npm run package:check`
   before review). This is the pre-review gate before 5.1; task 5.2 remains
   the post-fixer final full gate.
6. **Reviews and DROP-IN:** SCR, CR, DAR, STR and ILA (localisation surface);
   PCA if a bundle delta leaves ±500 B or the change counter reaches three.
   No CMP (no user-facing feature), no SEC (no untrusted input, HTML sink,
   path or dependency change), no UXR (no markup/CSS change). Record
   PIR/DXR verdicts, coverage, parity measurements and the coordinator-
   accepted DROP-IN no-host-row reason in
   `openspec/changes/message-format-leaf/gate-evidence.md`; fold any fixer
   findings and repeat the affected checks.
7. **Final full gate and commit:** after docs and any fixer pass, run the
   explicit full gate in the foreground — `npm run hygiene`, `npm run check`,
   `npm run test:e2e`, `npm run package:check` — record the results in
   `gate-evidence.md`, and commit only after the full gate is green.

## Hard parts and risks

- **Two formatters remain by design.** A future change could still drift on
  invalid parameters; the parity test covers valid shipped messages with
  numeric, string, empty, missing non-plural and edge probes, and the
  browser/server invalid-parameter policies stay deliberately different.
  Mitigation: the parity table covers every shipped key and both probe
  families; `docs/I18N.md` states the split and pinned differences.
- **Catalog fixture message text.** Replacing scanner error text with parser
  error text changes only the failure message of invalid future catalogs; the
  fixture assertions require `file` and `key`, which the adapter preserves.
  Keep the `where` prefix and add the inline stray-`}` regression rather than
  editing frozen fixtures.
- **Analyzer walk completeness.** `analyzeMessage` must include placeholders
  inside plural branches and duplicates; missing them would silently weaken
  placeholder parity. Dedicated tests pin branch placeholders, duplicates and
  ordering; existing catalogs already contain branch placeholders.
- **Cache/Intl state.** The parse cache and `pluralRules`/`numberFormat`
  caches move to the leaf; `createTranslator` keeps its per-translator
  formatters. Do not merge the two caches: translator caches percent/date
  options that differ from message formatting, and the leaf cache stays
  keyed only by message text.
- **Bundle/declaration churn and parity pins.** Moving code across files can
  shift tsdown/bundler names in both server bundles and adds one declaration;
  four tests/fixture pins depend on the measured set. Use the approved npm
  parity path with the lineage baseline label, record pre/post facts and
  inspect the diff; if all bundles are byte-identical keep the existing
  numbers, otherwise re-baseline only through that path and update all pinned
  values consistently. Never hand-edit ceilings or weaken assertions; keep
  `test/report/display-uri-hardening-s9.test.ts` exactly 2,069 lines.
- **Client budget.** The 13 B headroom makes any accidental client entry
  import of the leaf a likely build failure and a report-byte change. Verify
  `CLIENT_SCRIPT` length/SHA stays identical and `client-i18n.ts` remains
  import-free.
- **Coverage.** New `analyzeMessage` branches must be covered so the existing
  95 % line/function thresholds stay green; do not lower thresholds.
- **Evidence and approval.** Name concrete paths (`red-run.md`,
  `gate-evidence.md`); record PIR/DXR verdicts, the coordinator's parity
  re-record approval and DROP-IN exception, pre/post parity measurements and
  coverage there.

## Rollback

Single coherent change: one leaf extraction, one test replacement, one new
test, the approved parity/pin updates and the doc pins. Revert the change
commits; no schema, data, public API, option, catalog or dependency migration
exists. The parity fixture and pinned test values return to the pre-change
baseline with the code revert.

## ADRs and references

- ADR 0002 (one package, ESM, Node 22+) — unchanged module layout and package
  shape.
- ADR 0005 (server-rendered shell) — the report renderer keeps its one
  translator and one formatter path; no new renderer runtime.
- `docs/agents/internal-seam-template.md` — skip specs, acceptance criteria
  in this design, per-bundle expectation and ±500 B / 2 % stop rule.
- `openspec/specs/test-infrastructure/spec.md` "Keep all emitted declarations
  byte-identical" — approved `npm run parity:update` only, after confirming
  public hashes and report SHA unchanged.
- `CONTRIBUTING.md` — build-parity re-baseline needs lead approval; this
  change's approval covers it.
- Archived precedents: `2027-01-02-tagged-pdf` (approved `parity:update`
  invocation preserving `0.9.0`/`2b57000`, line-neutral display-URI pin),
  `2026-11-28-sidecar-reader` (leaf extraction with two policy callers),
  `2026-11-28-report-view-split` (module-set/import-list pin updates),
  `2026-11-29-path-identity` (structural pin, DROP-IN record and parity bars).

## Estimate

TDD-Red ≈ 2 h (leaf/parity tests, catalog boundary regression, Red evidence);
implementer ≈ 2 h (verbatim move, catalog adapter, import shape, new test);
proofs, parity re-record, browser gate and docs ≈ 2 h; review-fixer ≈ 1 h.
About 6-7 h, one implementer day, two workers, no new dependency, no fixture
file.

## Stop conditions

- Any report, email, CLI, summary, CI, history, manifest, capabilities, help
  or version byte differs → stop, diagnose, never re-pin in this change.
- `CLIENT_SCRIPT`/`BASELINE_SCRIPT`/CSS/catalog bytes or length change, or
  `client-i18n.ts` gains an import → stop.
- The cross-formatter parity test fails for a valid shipped message → stop
  and report the behavior drift; do not change client or server behavior
  here.
- A catalog fixture or the inline stray-`}` regression stops failing with
  `file` and `key`, or any non-approved assertion is deleted/skipped/loosened
  → stop.
- `dist/index.d.ts`, a public declaration hash or report SHA changes, a
  dependency or package export moves, the display-URI pin file leaves 2,069
  lines, or a bundle delta exceeds 2 % (or leaves ±500 B without diagnosis)
  → stop/diagnose.
- The approved parity path cannot produce the specified counts/hashes or the
  fixture diff contains an unexpected declaration/file/option change → stop.
- The parser cannot be moved without changing a body beyond export/rename/
  import lines → re-open this design.
