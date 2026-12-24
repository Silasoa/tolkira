# TDD-Red record — S16 Email opt-in short failure snippets (B-025 subset)

Date: 2026-12-22
Scope: task 16.1 of `ci-gate-agent-model` (meta-issue #38).

No production code, CLI help, catalog entry, generated artifact, documentation or
existing byte pin was changed in this Red slice. The new tests are written
against the approved S16 spec/design contract; the two default-off byte-identity
guards pass on the pre-implementation tree.

## Test-side files changed

New test/fixture files:

- `test/fixtures/legacy/email-errors-s16.json` — synthetic legacy JSON fixture
  (not a producer capture): one feature with eight failed scenarios. `Failure
  01` has a passed noise step and a failed step with a two-line message;
  `Failure 02` has HTML markup and double quotes; `Failure 03` has an ANSI SGR
  message plus step body and doc string that must stay out of the email;
  `Failure 04`/`08` have plain messages; `Failure 05` has no message;
  `Failure 06` has a bidi control; `Failure 07` has single/double quotes. It
  contains no real run, local path, secret or personal data.
- `test/fixtures/legacy/PROVENANCE.md` — documents the new synthetic fixture.
- `test/email-errors-s16.test.ts` — 12 API/rendering/catalog-adjacent tests:
  - `EmailOptions` declares `includeErrors?: boolean`; invalid values (`null`,
    numbers, strings, empty string, objects, arrays, `NaN`, function) throw an
    error naming `includeErrors` and boolean before rendering a passed or
    failed summary; package-root export has the same behavior.
  - Default output is byte-identical to 0.8.0: screenshot summary pin
    `1a9290eb7075c073a766cacc5812b5069b79f4296ddb5fce41863c794c08dba5` and
    fixture summary pin
    `74fb89bbf30a79ee9c399c58260d13dfa5cbb881253ad9eff8ad4ef7def80f0e`
    (6,270 B), with `includeErrors` absent, `undefined` and `false`; step
    messages stay out when off.
  - Shared failure-message selection: first error-status (`failed`,
    `undefined`, `ambiguous`) step message wins over an earlier pending message;
    otherwise first non-passed/non-skipped message (pending/unknown); passed and
    skipped messages are ignored; empty selections omit the snippet. Six-row
    selection and omission cases raise `maxFailed` to 50 so every row is listed.
  - Missing/empty/whitespace/control-only/passed-skipped-only messages omit the
    snippet while one visible message shows exactly one label (label count 1).
  - One localized label and one snippet per listed failed row; no step bodies,
    names, tags, suggestions or definitions.
  - Strips ANSI CSI/OSC, C0/C1 controls, DEL and bidi marks; collapses CR/LF,
    tabs, runs of spaces and U+2028/U+2029 to one space; HTML-escapes markup,
    quotes, ampersand and apostrophe; keeps the email free of scripts, links,
    images and `onerror=` attributes.
  - Caps snippets at 200 code points with an ellipsis without splitting
    surrogate pairs: 250 ASCII and 205 emoji messages truncate with `…`, 200
    ASCII/emoji messages stay complete; the truncated visible run is 200–201
    code points (accepting either “200 code points plus ellipsis” or “200
    including ellipsis”, see ambiguity note).
  - German `Fehler` label with verbatim escaped message text; no English
    `Error` label.
  - `maxFailed` interaction (3 shown of 8 plus one passed row; 50 shows all 8)
    with `maxFailed: 3` and `includeErrors: false` byte-equal to no flag.
  - 50 long-named rows (200+ char feature/scenario names) with 200-code-point
    escaped snippets at `maxFailed: 50` stay under 100 KB, list every row and
    show 50 labels.
- `test/email-errors-cli-s16.test.ts` — 6 CLI tests:
  - `--email-errors` maps to plan property `emailErrors: true` only when
    `--email` is also present; the property is absent (`Object.hasOwn` false) by
    default; composes with `--out`, `--pdf`, `--json`, `--locale de` and
    `--email-limit`.
  - Without `--email`, `--email-errors` exits 2 naming both options before
    reads/writes across no-surface, `--json`, `--out`, `--pdf`, `--ci github`,
    `--ci markdown --ci-out`, `--manifest` and `--index`; a broken input is not
    parsed and an existing target stays untouched; empty `--email` keeps
    `--email requires a file path`.
  - Value forms (`=false`, `=true`, `=1`, `=`) fail as a no-argument/boolean
    option (not unknown option) before writes; `--capabilities --email-errors`
    exits 2 with the capabilities-alone message; `--capabilities` alone stays
    token-free; `--help`/`--version` keep precedence and exit 0.
  - Default CLI email bytes equal the 0.8.0 pin
    `74fb89bbf30a79ee9c399c58260d13dfa5cbb881253ad9eff8ad4ef7def80f0e`
    (with messages present in the fixture, no snippets rendered) and match
    `renderEmail` with `includeErrors` false/absent.
  - English and German `--email-errors` output: four labels on the default
    first five rows (`Error`/`Fehler`; Failure 05 has no message), newline
    collapse, ANSI/bidi stripping, HTML escaping, no step body/doc string/passed
    noise, and byte parity with `renderEmail` including locale.
  - `--email-limit 2` limits snippets to shown rows and keeps the `6 more failed
    scenarios` count; `--email-limit 50` lists all eight rows with seven labels
    (Failure 05 omitted) under 100 KB; `--json` stdout and generated report bytes
    stay identical with `--email-errors` while the email differs.
- `test/email-errors-docs-s16.test.ts` — 6 help/catalog/docs pin tests:
  - `--help` lists `--email-errors` on one line with `--email` requirement,
    default-off/opt-in and error/snippet wording.
  - Catalog adds only `email.errorLabel` to the 17 existing `email.*` keys in
    both locales: English `Error` with non-empty description, German `Fehler`.
  - `docs/EMAIL.md` documents `--email-errors`, `includeErrors`, `EmailOptions`,
    boolean, `--email`, default off/opt-in, exit 2, 200 code points, 100 KB,
    sanitization/escaping, unredacted producer/failure text and unchanged
    default bytes; stale “no error messages”, “email omits them”, “keeps error
    text out” and “Short error snippets remain B-025.” statements are removed.
  - `docs/AGENT-INTERFACE.md` documents the flag, `includeErrors`, boolean,
    `--email`, default off, exit 2, 200 code points, 100 KB, unredacted producer
    text and unchanged bytes; stale `no steps or errors` wording is removed.
  - `docs/I18N.md` names `email.errorLabel` and `Fehler`.
  - `SECURITY.md` states email snippets are opt-in and unredacted producer/failure
    text.

## Commands and results

Targeted Red run (Windows host, Node v26.15.1):

```text
npx vitest run test/email-errors-s16.test.ts \
  test/email-errors-cli-s16.test.ts \
  test/email-errors-docs-s16.test.ts \
  test/email.test.ts test/email-catalog.test.ts \
  test/email-limit-s15.test.ts test/email-limit-cli-s15.test.ts \
  test/email-limit-docs-s15.test.ts \
  test/cli-email.test.ts test/cli-execute.test.ts \
  test/cli-plan.test.ts test/cli-plan-options.test.ts \
  test/capabilities.test.ts \
  --reporter=json --outputFile=.tmp/s16-red.json
```

Result: 13 files, 284 tests: **22 failed**, 261 passed, 1 skipped (the existing
Windows-only skip in `test/cli-email.test.ts`). All 22 failures are in the new
S16 tests; the 2 passing new tests are the default-off byte-identity guards.

| File | Failed | Passed | Skipped | Total |
| --- | ---: | ---: | ---: | ---: |
| `test/email-errors-s16.test.ts` | 11 | 1 | 0 | 12 |
| `test/email-errors-cli-s16.test.ts` | 5 | 1 | 0 | 6 |
| `test/email-errors-docs-s16.test.ts` | 6 | 0 | 0 | 6 |
| `test/email.test.ts` | 0 | 34 | 0 | 34 |
| `test/email-catalog.test.ts` | 0 | 5 | 0 | 5 |
| `test/email-limit-s15.test.ts` | 0 | 10 | 0 | 10 |
| `test/email-limit-cli-s15.test.ts` | 0 | 11 | 0 | 11 |
| `test/email-limit-docs-s15.test.ts` | 0 | 4 | 0 | 4 |
| `test/cli-email.test.ts` | 0 | 24 | 1 | 25 |
| `test/cli-execute.test.ts` | 0 | 50 | 0 | 50 |
| `test/cli-plan.test.ts` | 0 | 39 | 0 | 39 |
| `test/cli-plan-options.test.ts` | 0 | 75 | 0 | 75 |
| `test/capabilities.test.ts` | 0 | 7 | 0 | 7 |

Also run and green on this Red tree: `npm run typecheck`, `npm run lint`,
`npx oxfmt --check` on the new test files.

## Failing tests (expected vs actual)

Expected: CLI accepts boolean `--email-errors` (no value), requires `--email`,
keeps plan property `emailErrors` absent unless enabled, exits 2 before reads or
writes on misuse, leaves default email bytes at 0.8.0, adds sanitized escaped
snippets only for shown failed rows when opted in, keeps report/JSON bytes
unchanged and localizes `Error`/`Fehler`; API accepts
`EmailOptions.includeErrors?: boolean` default false, rejects non-booleans
naming the option before rendering, selects the shared failure message, strips
controls/bidi, collapses whitespace, caps at 200 code points, escapes HTML,
omits empty messages, stays under 100 KB at 50 long rows and keeps default
bytes unchanged; help/catalogs/docs describe the opt-in unredacted producer
snippets.

Actual: `--email-errors` is an unknown CLI option; `EmailOptions` has no
`includeErrors` declaration and ignores the option; no snippet or label renders;
catalog has 17 email keys without `email.errorLabel`; help, EMAIL,
AGENT-INTERFACE, I18N and SECURITY docs lack the new option/key/privacy copy and
retain stale “no errors” statements.

### CLI — `test/email-errors-cli-s16.test.ts` (5 failed, 1 passed)

| # | Test | Expected | Actual |
| --- | --- | --- | --- |
| 1 | maps `--email-errors` to the plan only with `--email` and stays absent by default | plan `emailErrors: true` when enabled, absent by default, composition preserved | `Unknown option '--email-errors'` |
| 2 | requires `--email` and rejects the flag without it before reads/writes | exit 2 naming `--email-errors` and `--email`, no reads/writes/collisions | `Unknown option '--email-errors'` |
| 3 | rejects value forms, `--capabilities` combinations and keeps help/version precedence | no-argument/boolean error not “Unknown option”; capabilities-alone error; help/version exit 0; capabilities token-free | `Unknown option '--email-errors'`; help/version fail exit 2 |
| 4 | writes escaped sanitized snippets in English and German, matching `renderEmail` with `includeErrors` | 4 `Error`/`Fehler` labels, collapsed/stripped/escaped snippets, parity | CLI exits 2 with `Unknown option '--email-errors'` |
| 5 | limits snippets to shown rows under `--email-limit` and keeps report/JSON bytes unchanged | 2 labels `--email-limit 2`, 7 labels at 50, JSON/report bytes equal | CLI exits 2 with `Unknown option '--email-errors'` |
| 6 | keeps the default CLI email byte-identical to 0.8.0 and matches `renderEmail` without snippets | guard | **PASS** (`74fb89…f0e`) |

### API — `test/email-errors-s16.test.ts` (11 failed, 1 passed)

| # | Test | Expected | Actual |
| --- | --- | --- | --- |
| 1 | declares `includeErrors?: boolean`, rejects non-booleans, export parity | interface field present; invalid values throw naming `includeErrors`; root export matches | interface block lacks `includeErrors`; invalid values ignored |
| 2 | keeps default output byte-identical to 0.8.0 pins | guard | **PASS** (`1a9290…ba5`, `74fb89…f0e`) |
| 3 | selects shared failure message and omits empty selections | 5 labels and expected A–E messages | no snippets; `failed A first` absent |
| 4 | omits snippets for missing/empty/whitespace/control/noise messages | 1 visible label/snippet, no hidden text | label count 0, visible snippet absent |
| 5 | one escaped snippet per listed row without bodies/tags | 2 `Error` labels and snippets | label count 0 |
| 6 | keeps step text/name/tags/suggestions/definitions out | visible snippet present, secrets absent | visible snippet missing |
| 7 | strips ANSI/OSC/C0/C1/bidi and collapses whitespace | `Error` + collapsed text, no controls | `Error`/collapsed text absent |
| 8 | HTML-escapes hostile snippets, creates no markup | escaped literal text, no script/img/link | literal snippet absent |
| 9 | caps at 200 code points with ellipsis without splitting surrogates | ellipsis run 200–201 code points well-formed | no ellipsis/run |
| 10 | localized `email.errorLabel` German, message verbatim | `Fehler` label and German text | message/label absent |
| 11 | only listed rows get snippets under `maxFailed` | 3/8 labels with `maxFailed` 3/50, no passed row | label count 0 |
| 12 | 50 long rows with 200-code-point snippets under 100 KB | 50 labels, all rows, <100 KB | label count 0 |

### Docs/help/catalog — `test/email-errors-docs-s16.test.ts` (6 failed)

| # | Test | Expected | Actual |
| --- | --- | --- | --- |
| 1 | `--help` line for `--email-errors` | line with `--email`, default off, snippet copy | no such help line |
| 2 | `email.errorLabel` en/de parity | 18 keys with `Error`/`Fehler` | 17 keys, key absent |
| 3 | EMAIL.md option/API/privacy copy | flag/API, 200, 100 KB, unredacted producer, stale text removed | `--email-errors` absent, stale statements present |
| 4 | AGENT-INTERFACE.md option/API/privacy copy | flag/`includeErrors`, boolean, unredacted, unchanged bytes, stale text removed | tokens absent |
| 5 | I18N.md `email.errorLabel` | key + `Fehler` | key absent |
| 6 | SECURITY.md privacy wording | opt-in unredacted producer/failure snippet text | no snippet wording |

## Implementer touchpoints and ambiguities

- Touchpoints: `src/cli/args.ts` (boolean option), `src/cli/plan.ts`
  (`CliPlan.emailErrors?: boolean`, require `--email`, validation before generic
  usage), `src/cli/execute.ts` (pass `includeErrors` to `renderEmail`),
  `src/email.ts` (`EmailOptions.includeErrors?: boolean`, non-boolean validation
  naming `includeErrors`, shared failure-message selection reusable with
  `src/ci.ts`, sanitize/collapse/cap/escape snippet rendering under
  `email.errorLabel`), `src/i18n/locales/en.json` + `de.json` (add
  `email.errorLabel`, regenerate `src/i18n/catalogs.ts` via `npm run assets`),
  `src/cli.ts` usage line, and docs `docs/EMAIL.md`, `docs/I18N.md`,
  `docs/AGENT-INTERFACE.md`, `SECURITY.md` (plus any existing help/documentation
  byte pins such as `test/cli-equivalence.test.ts` that the new help line
  changes).
- Existing S15 test `test/email-limit-s15.test.ts` asserts the exact 17
  `email.*` catalog keys; adding `email.errorLabel` requires the implementer to
  update that key-list expectation (left untouched in this Red commit).
- Plan property name: tests expect `emailErrors` on `CliPlan` (consistent with
  `emailLimit`); no design/spec literal names the plan property. If the
  implementer chooses another name, update the two Red helpers together with the
  implementation contract, not the behavior.
- Snippet cap wording differs slightly: spec delta says “capped at 200 code
  points plus ellipsis” while design says “cap at 200 code points with an
  ellipsis”. The boundary tests accept a visible run of 200 or 201 code points
  (content 199 or 200 plus `…`) while enforcing code-point rather than UTF-16
  slicing and no surrogate split. Decide and document the inclusive/exclusive
  cap during implementation.
- Default-off pins: fixture default email SHA-256
  `74fb89bbf30a79ee9c399c58260d13dfa5cbb881253ad9eff8ad4ef7def80f0e`
  (6,270 B with title `Email errors` and frozen date) was computed from the
  current 0.8.0 tree; screenshot pin is the S15 0.8.0 pin. Both remain valid only
  if default email bytes stay unchanged.
- Docs pins require removing the stale EMAIL “no error messages” sentence and
  AGENT-INTERFACE `no steps or errors` wording; keep metadata-in-email and
  redaction-mode statements accurate while documenting the opt-in unredacted
  producer snippets.

## Implementer test-defect corrections (2026-12-22)

Three Red-test defects were corrected by the S16 implementer without weakening
any assertion; all three are recorded in `s16-evidence.md`:

1. `test/email-errors-cli-s16.test.ts` "requires `--email` ... before reads":
   the broken-input case passed `--email existing` while expecting the
   missing-`--email` usage error. It now passes `--out existing` with
   `--email-errors` (no `--email`), preserving every assertion (exit 2, both
   option names in stderr, no `Invalid JSON`, target untouched, same directory
   listing) and matching the S15 before-read pattern.
2. `test/email-errors-s16.test.ts` emoji cap: `/😀+…/` lacked the `u` flag, so
   `+` repeated only the low surrogate and matched one emoji plus ellipsis.
   Added `u`; the assertions now exercise the 200-code-point run as intended.
3. `test/email-errors-s16.test.ts` German label: the scenario name
   `Deutscher Fehler` itself contributed a second `Fehler` to
   `labelCount(text, 'Fehler')` (expected 1). Renamed the scenario to
   `Deutscher Bericht`; the strict label-count assertion is unchanged.
