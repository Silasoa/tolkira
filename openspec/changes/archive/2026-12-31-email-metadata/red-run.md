# TDD-Red record — email-metadata (B-025, #48)

Date: 2026-12-30. Baseline HEAD `a86d620` (`docs: add corrected internal-seam
template wording (B-088)`), branch `main`, clean tracked tree before Red edits
(`git diff --exit-code -- src scripts test .github package.json package-lock.json`
exit 0). Host: Windows `win32`/x64, Node `v26.15.1`, vitest `5.1.2`,
Playwright `1.66.1`.

No production code, catalog, generated asset, CLI help, documentation,
workflow or package file was changed in this Red slice. Only test files and the
change-folder evidence/task records were written; nothing was committed.

## Test files added/edited

New test files (all under the soft line budgets):

| File | Physical lines | Tests | Purpose |
| --- | ---: | ---: | --- |
| `test/email/email-metadata.test.ts` | 784 | 12 | API/rendering/validation/cap/sanitization/size/CLI parity |
| `test/cli/email-metadata-cli.test.ts` | 694 | 9 | CLI flag validation, composition, parity, ambient probing, outputs, capabilities |
| `test/e2e/email-metadata.spec.ts` | 164 | 2 × 3 projects = 6 | Browser metadata block at 600/320 px + 320 px 200% text, no network, metadata-free email |
| `test/docs/email-metadata-docs.test.ts` | 319 | 10 | Help, catalog, capabilities baseline/rejection, all metadata docs, stale claims, examples |

Intentional additive edits to existing guard tests (no existing assertion
deleted, skipped or loosened):

- `test/email/email-catalog.test.ts`: added `email.metadataLabel` to
  `REQUIRED_EMAIL_KEYS` and reviewed-copy checks (`Metadata` / `Metadaten`,
  non-empty description).
- `test/docs/email-errors-docs-s16.test.ts`: added `email.metadataLabel` to
  the exact sorted `email.*` key list.
- `test/email/email-limit-s15.test.ts`: added `email.metadataLabel` to the
  exact sorted `email.*` key list (same list guard, now 19 keys) and renamed
  the test title from "without adding a new key" to "pins the email catalog key
  list including email.metadataLabel"; all other assertions unchanged.
- `test/cli/capabilities.test.ts`: added baseline byte/SHA pins for
  `--capabilities` (1,463 B / `7ae63b07...`), `--email-meta` absence/modifiers
  absence checks, `--email-meta` to the rejected-with-`--capabilities` options
  list and a help-listing check.

Change-folder records: `pir-dxr-evidence.md`, `evidence.md` (measured baseline),
this `red-run.md`, and checkboxes in `tasks.md`.

## Commands and results

### Focused Red run

```text
npx vitest run test/email/email-metadata.test.ts \
  test/cli/email-metadata-cli.test.ts \
  test/docs/email-metadata-docs.test.ts \
  test/email/email-catalog.test.ts \
  test/email/email-limit-s15.test.ts \
  test/docs/email-errors-docs-s16.test.ts \
  test/cli/capabilities.test.ts \
  --reporter=json --outputFile=<temp>/email-meta-red-final.json
```

Exit 1. **7 files, 61 tests: 36 failed, 25 passed, 0 skipped.**

| File | Failed | Passed | Total | Notes |
| --- | ---: | ---: | ---: | --- |
| `test/email/email-metadata.test.ts` | 11 | 1 | 12 | Pass = default-off byte-identity guard (`1a9290…`, `74fb89…`, `b73186…`) |
| `test/cli/email-metadata-cli.test.ts` | 8 | 1 | 9 | Pass = `--meta` without `--email-meta` leaves email unchanged while report renders metadata (pre-existing behavior) |
| `test/docs/email-metadata-docs.test.ts` | 10 | 0 | 10 | Help/catalog/capabilities-rejection/docs/stale claims |
| `test/email/email-catalog.test.ts` | 3 | 2 | 5 | Missing `email.metadataLabel` key/list/copy |
| `test/email/email-limit-s15.test.ts` | 1 | 9 | 10 | Exact 19-key catalog list guard |
| `test/docs/email-errors-docs-s16.test.ts` | 1 | 7 | 8 | Exact `email.*` key list guard |
| `test/cli/capabilities.test.ts` | 2 | 5 | 7 | Help listing + `--capabilities --email-meta` rejected with no-other-option message |

The focused Playwright spec is counted separately (6 tests, 3 failed, 3 passed;
see below).

### Focused Playwright Red run

```text
npx playwright test test/e2e/email-metadata.spec.ts --reporter=line
```

Exit 1. **6 tests (2 tests × chromium/firefox/webkit): 3 failed, 3 passed**,
8.6 s. All three failed tests are the metadata-content test; each fails in
`writeEmail(...)` at `test/e2e/helpers.ts:139` because the CLI exits 2 with
`Unknown option '--email-meta'` (expected exit 0). The three passed tests are
the metadata-free email guard (no metadata label/section). The generated
`test-results/` failure artifacts were deleted after the run; `dist/` stayed
untracked.

### Existing baseline suites (email/CLI/doc guards that must stay green)

```text
npx vitest run test/email/email.test.ts \
  test/email/email-errors-s16.test.ts \
  test/cli/cli-email.test.ts test/cli/email-limit-cli-s15.test.ts \
  test/cli/email-errors-cli-s16.test.ts test/cli/cli-plan.test.ts \
  test/cli/cli-plan-options.test.ts test/cli/cli-equivalence.test.ts \
  test/cli/cli-attachment-roots.test.ts \
  test/docs/pdf-format-docs-s17.test.ts test/docs/pdf-header-docs-s18.test.ts \
  test/docs/agent-interface-docs.test.ts test/docs/email-limit-docs-s15.test.ts \
  test/docs/display-uri-docs-s9.test.ts \
  test/docs/featureless-messages-docs-s8.test.ts \
  test/i18n/i18n-catalog.test.ts
```

Exit 0. **16 files, 302 tests: 300 passed, 2 skipped (existing platform
skips), 0 failed.** Default pins, capabilities/help pins, capabilities/doc
examples and generated-catalog parity remain green at baseline.

### Static checks on the Red tree

- `npm run typecheck`: exit 0.
- `npm run lint` (`oxlint --type-aware --max-warnings=0 .`): exit 0.
- `npx oxfmt --check` on all 8 changed/new test files: exit 0.
- `npx oxfmt` was applied to the 4 new test files only.

## Failure classification (expected missing behavior, not setup/type errors)

- **API (`test/email/email-metadata.test.ts`)**: `EmailOptions` source block
  lacks `includeMetadata?: boolean` and `metadata?: Record<string, string>`;
  `renderEmail` ignores the new options (no validation error for invalid
  types, no metadata block/label, no sanitized/escaped/capped rows, no size
  growth with 300 entries, no block between metrics and failures). Default-off
  byte-identity guard passes as intended.
- **CLI (`test/cli/email-metadata-cli.test.ts`)**: `--email-meta` is not a
  known option (`parseArgs` error `Unknown option '--email-meta'`), so plan/
  run/path/read-write/help/version-value checks and metadata rendering through
  the CLI fail with exit 2 or plan failure; `--meta`-without-flag and
  report-metadata baseline guard passes as intended.
- **E2E**: the same missing CLI flag makes `writeEmail` fail before browser
  assertions; metadata-free email guard passes.
- **Catalog guards**: `email.metadataLabel` is absent from `en.json`/
  `de.json` (18 keys exist); exact key-list/copy guards fail.
- **Docs/help/capabilities (`test/docs/email-metadata-docs.test.ts`,
  `test/cli/capabilities.test.ts`)**: `--help` has no `--email-meta` line;
  `--capabilities --email-meta` currently reports Node's
  `Unknown option '--email-meta'` instead of the capabilities-alone message;
  all listed docs lack `--email-meta`/`includeMetadata`/metadata documentation
  and retain the stale EMAIL/LIMITATIONS/PRODUCT claims. `--capabilities`
  itself is already byte-identical to the measured baseline (1,463 B /
  `7ae63b07...`) and that assertion passes.

No unrelated setup or type errors appear; every failure maps to an unimplemented
piece of the approved contract.

## Test defects corrected while preparing the Red slice

1. Initial API/CLI drafts used a title containing the word `Metadata`
   (`Metadata run`), which made text checks for the label pass/fail for the
   wrong reason. Titles were changed to `Nightly run` / `Mail run` /
   `Monatsbericht` / `Plain run`; heading checks use exact
   `>Metadata</h2>`/`>Metadaten</h2>` and block assertions. No contract
   assertion was weakened.
2. The test `plainText` helper replaced tags with spaces, turning
   `<strong>key</strong>: value` into `key : value`. The test helper now
   normalizes `\s+:` to `:` after whitespace collapse so literal `key: value`
   assertions match the rendered text; raw HTML markup assertions remain exact.
3. The E2E draft had a contradictory negative assertion and titles containing
   the label; the contradictory line was removed and titles changed as above.
   DOM assertions (`Metadata`/`Metadaten` once, literal escaped key/value, no
   script/link/image/b/onerror, no overflow, zero remote requests) remain.
4. Lint fixes: the lone-surrogate helper now uses `codePointAt` (no
   `charCodeAt` warning), and the Red helper spreads no longer need
   `as unknown as EmailOptions` casts (the record spread typechecks).
5. `test/email/email-limit-s15.test.ts` carries its own exact `email.*` key
   list and would go stale when the new catalog key lands; it was updated to
   include `email.metadataLabel` (same exact-list guard, no assertion removed).

## Implementer notes / touchpoints

- Expected `CliPlan` field: `emailMeta?: boolean`, present only when the flag
  is true (`Object.hasOwn(plan, 'emailMeta')` false otherwise); `--email-meta`
  without `--email` must produce a message matching
  `--email-meta … requires … --email` across no-output/`--out`/`--pdf`/
  `--json`/`--ci github`/`--ci markdown --ci-out`/`--manifest`/`--index`,
  before reads/writes; value forms must name `--email-meta` and be an
  argument/boolean error (not `Unknown option`); `--email '' --email-meta` keeps
  `--email requires a file path`.
- `--capabilities --email-meta` must exit 2 with
  `--capabilities takes no input and no other option; run tolkira --capabilities alone`
  (so the option must parse before the capabilities-alone check); `--help` and
  `--version` precedence must stay for both argument orders.
- Block raw markup asserted against design D2: one
  `<tr><td …><h2 …>Metadata|Metadaten</h2>` cell with rows
  `<div … overflow-wrap:anywhere …><strong>key</strong>: value</div>`, placed
  after the metrics section (`Attachments in the run`) and before
  `>Failed scenarios</h2>`. Values are plain escaped text, never links.
- Validation messages must name `includeMetadata` (boolean/true-false wording)
  and `metadata` (record/string wording), including when `includeMetadata` is
  false/undefined and `metadata` is invalid. Own enumerable string entries only
  (prototype and non-enumerable ignored; duplicate object keys last-wins).
- Sanitization assertions cover ANSI SGR/OSC, NUL/C1 CSI/DEL, bidi marks,
  tabs/LF/CRLF/newlines, repeated spaces and U+2028/U+2029 collapsing to single
  spaces (no lone-CR pre-fix pin); raw HTML escaped markup/quotes/ampersand;
  200-code-point exact and 199 + `…` cap for ASCII/emoji/surrogate boundaries;
  50 typical long rows under 100 KB; no entry-count cap (300 entries exceed
  100 KB); typical escape-heavy value caps to 199 `&lt;` + `…`.
- New tests require `email.metadataLabel` in both catalogs and generated
  catalogs (`npm run assets`); update docs per `tasks.md` 4.1 to satisfy the
  new docs test while keeping the S15/S16 doc guards green. `--capabilities`
  bytes/SHA pins remain 1,463 B / `7ae63b07...`; help/bare usage pins only
  intentionally re-pin in 4.2. Build-parity pins are untouched here.
- E2E spec adds six collected Playwright tests (2 tests × 3 engines) for task
  3.5; no existing e2e file was edited.
