# TDD-Red record — S15 Email configurable failure cap (B-026)

Date: 2026-12-22
Scope: task 15.1 of `ci-gate-agent-model` (meta-issue #38).

No production code, docs, CLI help, generated artifact, catalog entry or existing
byte pin was changed in this Red slice. The new tests are written against the
approved S15 spec/design contract; default-email byte-identity and capability
guards pass on the pre-implementation tree.

## Test-side files changed

New test/fixture files:

- `test/fixtures/legacy/email-limit-s15.json` — synthetic legacy JSON fixture
  (not a producer capture): one feature with eight failed scenarios
  (`Failure 01`–`Failure 08`) and out-of-order step durations (5 s, 1 s, 8 s,
  2 s, 7 s, 3 s, 6 s, 4 s) so summary order differs from duration order. It
  contains no real run, local path, secret or personal data.
- `test/fixtures/legacy/PROVENANCE.md` — documents the new synthetic fixture.
- `test/email-limit-s15.test.ts` — 10 API/rendering/catalog tests:
  - `maxFailed` boundaries 1 and 50 accepted; explicit 5, `5.0` and `undefined`
    equal the default output; `maxFailed: 1` shows `Failure 01` only plus
    `7 more failed scenarios`; `maxFailed: 50` lists all eight failures with no
    more note.
  - Invalid `maxFailed` values (`0`, `51`, `-1`, `1.5`, `50.1`, `NaN`, ±
    `Infinity`, `'5'`, `''`, `null`, booleans, arrays, objects) throw a clear
    error naming `maxFailed` and the 1–50 range, including on passed/unknown
    empty summaries (validated before rendering).
  - `src/email.ts` `EmailOptions` declares `maxFailed?: number`; the package-root
    `renderEmail` export behaves identically.
  - First `maxFailed` failed scenarios stay in summary order (not duration
    order) with the existing feature, scenario name, status and duration fields,
    no links, no step bodies, and the localized rest count.
  - Existing `email.moreFailures` plural is used in English and German: `1 more
    failed scenario` / `3 more failed scenarios` / `5 more failed scenarios`,
    `1 weiteres fehlgeschlagenes Szenario` / `3 weitere fehlgeschlagene
    Szenarien` / `5 weitere fehlgeschlagene Szenarien`.
  - Fewer failures than the cap and equal-to-cap cases omit the more note;
    zero-failure passed/pending/unknown states are byte-identical with
    `maxFailed` 1 or 50.
  - Default five-failure output is byte-identical to 0.8.0: screenshot summary
    SHA-256 `1a9290eb7075c073a766cacc5812b5069b79f4296ddb5fce41863c794c08dba5`
    (4,941 B) and synthetic eight-failure summary SHA-256
    `b73186e48138c2150ef154a1fa00e85bbe5ec60f309c8af825f3425ee5b720bb`
    (6,249 B), both with explicit `maxFailed: 5` and `undefined` matching.
  - 50 long-named (200+ char feature and scenario) failed rows with
    `maxFailed: 50`: all 50 rows listed, no more note, file under 100 KB and
    names still capped with an ellipsis.
  - Hostile HTML names stay escaped and inert when the cap is raised.
  - Existing 17 `email.*` catalog keys are unchanged (no new catalog key) and
    the `email.moreFailures` en/de plural copy is pinned.
- `test/email-limit-cli-s15.test.ts` — 11 CLI tests:
  - `--email-limit` boundaries 1/5/10/50, equals form, composition with
    `--out`/`--pdf`/`--json`/`--locale`, and `plan.emailLimit` absent by default.
  - Invalid values (0, 51, negative equals and spaced, leading zero, fraction,
    plus sign, exponent, non-numeric, Infinity, NaN, spaces, double zero,
    negative zero, underscore, empty equals/value) and missing value exit 2
    naming `--email-limit` and the 1–50 range before reads/writes; broken input
    and existing target are untouched.
  - `--email-limit` without `--email` exits 2 naming both options across no
    other output, `--json`, `--out`, `--pdf`, `--ci github`, `--ci markdown
    --ci-out`, `--manifest` and `--index` before reads/writes.
  - `--help`/`--version` precedence and `--capabilities` rejection.
  - Default CLI email for the eight-failure fixture matches the pinned 0.8.0
    SHA-256 `d4a6c58174b9d04a441b76bd27b193d16b52547c28b7538fb948495f4e7d9e3c`
    (6,264 B), lists the first five plus `3 more failed scenarios`; explicit
    `--email-limit 5` is byte-identical.
  - Summary mode (`--email` alone) and generate mode (`--out ... --email`) both
    match `renderEmail` with the same `maxFailed`, including German singular at
    cap 7 (`1 weiteres fehlgeschlagenes Szenario`).
  - `--json` stdout stays byte-identical with the capped email written.
  - `--email-limit 1` lists only `Failure 01` plus `7 more failed scenarios`;
    `--email-limit 50` lists all eight failures under 100 KB with no more note.
  - Report bytes stay unchanged when `--email-limit` is used.
  - Capabilities `limits`/`defaults` key lists stay unchanged and the output
    contains no `emailLimit`, `maxFailed` or `--email-limit`.
- `test/email-limit-docs-s15.test.ts` — 4 help/docs pin tests:
  - `--help` has an `--email-limit` line with `<n>`, 1, 50, default 5 and a
    standalone `--email` requirement.
  - `docs/AGENT-INTERFACE.md` documents `--email-limit` and `EmailOptions`
    `maxFailed` with the 1–50 range, default 5, `--email` requirement and
    unchanged default bytes.
  - `docs/EMAIL.md` documents `--email-limit`/`maxFailed`, range, default,
    `--email`, exit 2, unchanged bytes and removes the fixed-cap statement.
  - `docs/LIMITATIONS.md` email row documents `--email-limit`/`maxFailed`,
    range/default and no longer says `(fixed cap)`.

## Commands and results

Targeted Red run (Windows host, Node v26.15.1):

```text
npx vitest run test/email-limit-s15.test.ts \
  test/email-limit-cli-s15.test.ts \
  test/email-limit-docs-s15.test.ts \
  test/email.test.ts test/email-catalog.test.ts \
  test/cli-email.test.ts test/cli-execute.test.ts \
  test/cli-plan.test.ts test/cli-plan-options.test.ts \
  test/capabilities.test.ts \
  --reporter=json --outputFile=.tmp/s15-red.json
```

Result: 10 files, 260 tests: **21 failed**, 238 passed, 1 skipped (the existing
Windows-only skip in `test/cli-email.test.ts`).

| File | Failed | Passed | Skipped | Total |
| --- | ---: | ---: | ---: | ---: |
| `test/email-limit-s15.test.ts` | 8 | 2 | 0 | 10 |
| `test/email-limit-cli-s15.test.ts` | 9 | 2 | 0 | 11 |
| `test/email-limit-docs-s15.test.ts` | 4 | 0 | 0 | 4 |
| `test/email.test.ts` | 0 | 34 | 0 | 34 |
| `test/email-catalog.test.ts` | 0 | 5 | 0 | 5 |
| `test/cli-email.test.ts` | 0 | 24 | 1 | 25 |
| `test/cli-execute.test.ts` | 0 | 50 | 0 | 50 |
| `test/cli-plan.test.ts` | 0 | 39 | 0 | 39 |
| `test/cli-plan-options.test.ts` | 0 | 75 | 0 | 75 |
| `test/capabilities.test.ts` | 0 | 7 | 0 | 7 |

## Failing tests (expected vs actual)

Expected: CLI `--email-limit <n>` parses strict integers 1–50 into an optional
plan property (absent when unused), validates before reads/writes, requires
`--email`, leaves default email bytes at 0.8.0 and caps the rendered list;
`renderEmail` accepts `EmailOptions.maxFailed?: number`, validates it before
rendering, lists the first `maxFailed` failed scenarios in summary order with
the existing localized `email.moreFailures` plural, keeps default output bytes
unchanged and stays under 100 KB at 50 long rows; help/docs document the
option and API; capabilities stay unchanged.

Actual: `--email-limit` is an unknown CLI option; `renderEmail` ignores
`maxFailed` and never throws for invalid values; `EmailOptions` has no
`maxFailed` declaration; help and docs have no S15 option/API text.

### CLI — `test/email-limit-cli-s15.test.ts` (9 failed, 2 passed)

| # | Test | Expected | Actual |
| --- | --- | --- | --- |
| 1 | maps boundaries 1 and 50 to the plan, accepts the equals form and stays absent by default | plan with `emailLimit` 1/3/5/10/50 and absent by default | `Unknown option '--email-limit'` |
| 2 | rejects invalid values and a missing value before reads or writes | value error naming `--email-limit` and 1–50 range, exit 2, no writes | current error is `Unknown option '--email-limit'` |
| 3 | requires --email and rejects other output surfaces before reads | `--email-limit ... requires ... --email` across surfaces | current error is `Unknown option '--email-limit'` |
| 4 | keeps help and version precedence and rejects the flag with --capabilities | `--help --email-limit nonsense` exits 0 with option; capabilities alone message | help/version exit 2 on unknown option |
| 5 | matches --email-limit 5 to the default email bytes | explicit 5 writes bytes identical to default | `--email-limit` rejected with exit 2 |
| 6 | applies --email-limit in summary and generate modes and matches renderEmail | capped email matches `renderEmail(..., { maxFailed })` in both modes and German | `--email-limit` rejected with exit 2 |
| 7 | keeps --json stdout byte-identical and writes the capped email | JSON stdout unchanged, email capped to 3 + 5 more | `--email-limit` rejected with exit 2 |
| 8 | lists all eight failures with --email-limit 50 and only the first with --email-limit 1 | cap 1 → 1 row + 7 more; cap 50 → 8 rows, no more note | `--email-limit` rejected with exit 2 |
| 9 | leaves report bytes unchanged when --email-limit is used | report bytes identical with/without flag | `--email-limit` rejected with exit 2 |

Passing CLI guards (2):

- `writes the default first five failures with 0.8.0 bytes` — default CLI email
  is 6,264 B, SHA-256
  `d4a6c58174b9d04a441b76bd27b193d16b52547c28b7538fb948495f4e7d9e3c`, lists
  `Failure 01`–`Failure 05` plus `3 more failed scenarios`.
- `keeps capabilities defaults and limits unchanged without email-limit fields`.

### API/rendering — `test/email-limit-s15.test.ts` (8 failed, 2 passed)

| # | Test | Expected | Actual |
| --- | --- | --- | --- |
| 10 | accepts maxFailed boundaries 1 and 50, explicit 5 and undefined matching the default | `maxFailed: 1` shows one row; `50` shows all eight | `maxFailed` ignored; default five rows remain |
| 11 | rejects invalid maxFailed values with a clear error naming maxFailed before rendering | throws `maxFailed` 1–50 error for every invalid value and empty states | `renderEmail` does not throw |
| 12 | declares maxFailed?: number on EmailOptions and exports renderEmail with the same behavior | `EmailOptions` block contains `maxFailed?: number` | declaration absent |
| 13 | lists the first maxFailed failures in summary order with feature, name, status and duration and no links or step bodies | three rows in summary order, 3 × `Failed ·`, `5 more failed scenarios` | default five rows still listed (`Failure 04`/`05` present) |
| 14 | uses the existing localized moreFailures plural in English and German | 5/1/3 more copy in en and de, singular and plural | cap ignored; default 3-more copy appears instead of 5/1 |
| 15 | omits the more-failures note when failures do not exceed the cap and keeps zero-failure states unchanged | cap 8 lists all eight with no more note; zero-failure states unchanged | cap 8 still lists five and shows 3 more |
| 16 | keeps a 50-row long-name email under the 100 KB budget and lists every row | all 50 long-name rows, under 100 KB, no more note | only first five rows listed (`Failure 06` absent) |
| 17 | escapes hostile names and keeps expanded rows inert when maxFailed is raised | all seven rows including hostile first row, inert markup | `Failure 07` absent because cap ignored |

Passing API guards (2):

- `keeps the default five-failure email byte-identical to 0.8.0` — screenshot
  summary SHA-256
  `1a9290eb7075c073a766cacc5812b5069b79f4296ddb5fce41863c794c08dba5`
  (4,941 B) and eight-failure summary SHA-256
  `b73186e48138c2150ef154a1fa00e85bbe5ec60f309c8af825f3425ee5b720bb`
  (6,249 B); explicit `maxFailed: 5`/`undefined` equal the default bytes.
- `uses the existing email catalog keys without adding a new key` — the 17
  `email.*` keys and `email.moreFailures` en/de plural copy stay unchanged.

### Docs/help — `test/email-limit-docs-s15.test.ts` (4 failed, 0 passed)

| # | Test | Expected | Actual |
| --- | --- | --- | --- |
| 18 | lists --email-limit with range, default and --email requirement in --help | help line with `<n>`, 1–50, default 5 and `--email` | no help line |
| 19 | documents the CLI option, API maxFailed and default bytes in AGENT-INTERFACE.md | option/API/range/default/bytes context | `--email-limit` and `maxFailed` absent |
| 20 | documents the configurable cap in EMAIL.md and removes the fixed-cap statement | option/API/range/default/exit 2/bytes and no fixed-cap claim | option absent; fixed-cap statement still present |
| 21 | documents the configurable cap in LIMITATIONS.md instead of the fixed cap | option/API/range/default and no `(fixed cap)` | option absent; `(fixed cap)` still present |

## Passing guards in the Red run

- All 235 tests in the seven existing targeted files are green: 234 passed plus
  1 existing Windows-only skip in `test/cli-email.test.ts`, including the
  existing email rendering/localization/hostile-name/size suite, email catalog
  validation, CLI email parity/write/error suite, plan/execute option tests and
  the capabilities document suite.
- The new default-email byte pins, catalog-key guard and capabilities guard pass
  on the pre-S15 tree; implementation must keep them green.

## Other checks on this Red tree

- `npx tsc --noEmit` — clean (boundary casts keep the Red tree typechecking;
  source-text pins assert the new option declarations without breaking types).
- `npx oxlint --type-aware --max-warnings=0` on the three new test files — clean.
- `npx oxfmt --check` on the new test/fixture files and `PROVENANCE.md` — clean.
- `npm run hygiene` — run after staging this Red commit.

## Notes and ambiguities

- **Plan property name:** tests expect `plan.emailLimit` (mirroring
  `--history-limit` → `historyLimit` and `--pdf-timeout` → `pdfTimeout`). The
  design does not name the internal plan property; if implementation chooses a
  different name, update the tests deliberately rather than weakening the
  absent-when-unused guard.
- **Error wording:** CLI invalid values must name `--email-limit` and the 1–50
  range; missing values must name `--email-limit` and exit 2; requiring
  `--email` must name both `--email-limit` and `--email`. The spaced negative
  `--email-limit -1` needs the same dash-value normalization as `--slowest` so
  it reports the range error instead of parseArgs' ambiguous-argument error.
  API errors must name `maxFailed` and the 1–50 range. Exact prose beyond those
  tokens is not pinned.
- **Validation ordering:** tests require invalid `maxFailed` to throw even for
  passed/unknown/empty summaries (validated before rendering, regardless of
  whether any failed scenario exists). They do not pin ordering relative to an
  invalid locale or other unrelated options.
- **Default byte pins:** the three SHA-256 pins were captured from the
  pre-implementation 0.8.0 tree for fixed options/clock; they must stay green
  when `maxFailed` is added. Email output carries no version string, so the S20
  version bump should not move them.
- **Catalog:** no new `email.*` key is expected; tests pin the existing 17-key
  set and the exact `email.moreFailures` plural branches. Updating that key's
  English description (currently "beyond the five listed") is not pinned.
- **Docs scope:** design names CLI help, `docs/EMAIL.md` and
  `docs/AGENT-INTERFACE.md`; tests also pin the stale `docs/LIMITATIONS.md`
  `(fixed cap)` row because it would otherwise contradict the shipped option.
  `docs/ARCHITECTURE.md` ("first five"), `docs/PRODUCT.md` (B-026 deferred) and
  `docs/BACKLOG.md` (B-026 row) are not pinned here but should be reviewed by
  DAR/implementation for consistency.
- **Host rows and UXR:** this Red slice runs unit/CLI tests only. Task 15.2
  still requires the email check on host rows 1–5 (or a written approved
  exception) and UXR wrap/long-list checks for the 50-row email; record the
  host pins/results in `docs/DROP-IN-VALIDATION.md` or the slice evidence.
- **Existing execute pins:** `test/cli-execute.test.ts` asserts the exact
  `renderEmail` options object when `--email-limit` is absent; execute must
  omit `maxFailed` when unused and thread it in both the summary-only and
  generate branches.

## Planned implementer touchpoints

- `src/email.ts`: add `maxFailed?: number` to `EmailOptions` with a doc
  comment; validate it before rendering with a clear error naming `maxFailed`
  and the 1–50 range (integer only); default to 5; slice the failed list to
  `maxFailed` and compute `rest = failed.length - shown` for the existing
  `email.moreFailures` plural. Keep row fields, escaping, 200-char clamp,
  inline-only markup, no links and default 5 bytes identical; add no catalog
  key.
- `src/cli/args.ts`: add `email-limit` string option; normalize a spaced
  dash-prefixed value like `--slowest`; add strict
  `/^[1-9]\d*$/` + 1–50 parsing with an error naming `--email-limit` and the
  range (reuse a shared helper if preferred).
- `src/cli/plan.ts`: add optional `emailLimit?: number` to `CliOptions` and
  `CliPlan`; validate and reject `--email-limit` without `--email` (naming both,
  before bare-usage and before reads/writes); set `plan.emailLimit` only when
  present so the property is absent by default; keep `--help`/`--version`
  precedence and `--capabilities` alone rule.
- `src/cli/execute.ts`: pass `maxFailed: plan.emailLimit` only when defined to
  `renderEmail` in both summary-only and generate branches; do not change
  report, JSON, CI, manifest, index, history or capabilities bytes.
- `src/cli.ts`: add `--email-limit <n>` help line naming 1–50, default 5 and
  `--email` requirement.
- `docs/EMAIL.md`, `docs/AGENT-INTERFACE.md`: document `--email-limit` and
  `EmailOptions.maxFailed`, range/default, `--email` requirement, exit 2 before
  writes, default bytes unchanged and 100 KB budget; remove the fixed-cap and
  deferred-cap statements. Update `docs/LIMITATIONS.md` email row and check
  `docs/ARCHITECTURE.md`, `docs/PRODUCT.md` and `docs/BACKLOG.md` for stale
  fixed/five/deferred wording.
- Keep `src/capabilities.ts` unchanged; keep the existing 17 `email.*` keys and
  all default report/email/JSON/CI/history/manifest/capabilities bytes
  unchanged. Run focused tests, full gate, email host rows 1–5 (or written
  exception), UXR long-list/wrap checks and review set SCR, CR, DAR, STR, UXR.
