# Red run — message-format-leaf (B-057)

Base: `main` at `c04132d`, after the 0.11.0 release commit `37209ce`
(2027-01-02), before any production code move. No `src/**` file, fixture or
pin was changed in this Red step.

## Task 2.1 — pre-change parity and scanner baseline

A temporary probe (run through Vitest against the current tree, not committed
and removed afterwards) compared `formatMessage` from `src/render/i18n.ts` with
`createClientFormatter` from `src/render/client-i18n.ts` over the dynamically
enumerated shipped catalogs (`en` 232 keys, `de` 232 keys; key sets equal and
non-empty), excluding invalid plural parameters.

| Pass | Scope | Comparisons | Divergences |
| --- | --- | --- | --- |
| Numeric boundary `0/1/2/5/1234` | every `en` and `de` key (2 × 232 × 5) | 2,320 | 0 |
| Non-plural probes `'Ada'`, `''`, `'a{name}#b'`, long text, missing non-plural parameter, valid plural value `2` | every `en` and `de` key (2 × 232 × 5) | 2,320 | 0 |
| Numeric boundary + non-plural/missing probes under `de-AT` | every German key (232 × (5 + 5); superset of the required representative pass) | 2,320 | 0 |

The verified baseline is **0 divergences**.

### Current catalog scanner vs runtime parser probes

The current test-local catalog scanner (`test/i18n/i18n-catalog.test.ts`)
accepts all five probes while the runtime parser rejects them:

| Probe | Current catalog scanner | Current runtime parser (`formatMessage`) |
| --- | --- | --- |
| `}` | accepted, placeholders `[]` | `Invalid message: stray }` |
| `{name,}` | accepted, placeholders `["name"]` | `Invalid message: unsupported placeholder type for "name"` |
| `{name extra}` | accepted, placeholders `["name"]` | `Invalid message: malformed placeholder "name extra"` |
| `{name{foo}}` | accepted, placeholders `["name"]` | `Invalid message: malformed placeholder "name{foo}"` |
| `{name!}` | accepted, placeholders `["name"]` | `Invalid message: malformed placeholder "name!"` |

Current runtime error strings for the other invalid families (length cap,
`<`/`>`, ASCII double quotes, unbalanced `{`, empty placeholders, unsupported
types including `number`/`select`/uppercase `Plural`, nested plural, missing
`other`, malformed branch and `=N` branches) were also captured and pinned
verbatim in `test/i18n/message-format.test.ts`.

## Task 2.2/2.3 — Red test state

Changed tests only:

- added `test/i18n/message-format.test.ts` (structural pins, `analyzeMessage`
  shape/edge/error tests, cross-formatter parity table);
- `test/i18n/i18n-catalog.test.ts` replaced its local grammar scanner with an
  `analyzeMessage` adapter, dropped `MAX_MESSAGE_LENGTH`, and added the inline
  `validatePair` stray-`}` regression;
- `test/render/render-modules.test.ts` pins the `i18n.ts` import list to
  exactly `['../i18n/catalogs.js', '../i18n/message-format.js']`.

### Red command results

1. `npx vitest run test/i18n/message-format.test.ts`

   Failed to collect (0 tests): `Cannot find module
   '../../src/i18n/message-format.js'` imported from
   `test/i18n/message-format.test.ts` (the leaf does not exist yet).

2. `npm run i18n:check` (Vitest on `test/i18n/i18n-catalog.test.ts`)

   Failed to collect (0 tests): `Cannot find module
   '../../src/i18n/message-format.js'` imported from
   `test/i18n/i18n-catalog.test.ts` (`analyzeMessage` cannot resolve).

3. `npx vitest run test/render/render-modules.test.ts`

   32 tests: 31 passed, 1 failed. `keeps the generated catalog a leaf and i18n
   on it` expected `['../i18n/catalogs.js', '../i18n/message-format.js']` but
   received `['../i18n/catalogs.js']` at `render-modules.test.ts:112`.

4. `npx vitest run test/i18n/i18n.test.ts test/render/client-i18n.test.ts`

   2 files, 32 tests passed (existing untampered runtime contracts still
   green).

All failures are missing-leaf failures by design; no failure is caused by a
syntax error, fixture change or weakened assertion. The implementer adds the
leaf and rewires `src/render/i18n.ts` so the new tests collect and pass.
