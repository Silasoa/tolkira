# TDD-Red record — S3 source-aware CI annotations, `--ci generic`, Markdown detail lines

Date: 2026-12-19
Scope: task 3.1 of `ci-gate-agent-model` (meta-issue #38).
No production code, docs or existing test was changed. Five test-side files
were added:

- `test/ci-s3-fixtures.ts` — shared summary builders, boundary-cast helpers for
  the future details/generic options, and the hook-only failed Messages fixture
  writer.
- `test/ci-source-annotations.test.ts` — GitHub source properties
  (`file`/`line`/`col`), display-URI de-homing, fallback, Azure location-less
  guard, all-mode sanitisation/escaping, caps and surrogate-safe truncation.
- `test/ci-generic.test.ts` — `--ci generic` unit format lines, status mapping,
  locations, caps/omission/summary/empty/run-failed/single scenario, hostile
  text/URI, plus CLI parser, stdout ownership, `--ci-out`/`--json` conflicts,
  gate purity and determinism.
- `test/ci-markdown-details.test.ts` — Markdown `Warnings:`/`Retries:` detail
  lines, singular/plural, ordering, zero omission, empty-run placement,
  `--ci-out` and hostile-name inertness.
- `test/ci-s3-docs.test.ts` — `--help`, `--capabilities` (`ci-generic`),
  `docs/CI.md` and `docs/AGENT-INTERFACE.md` pins.

## Commands and results

Red run:

```text
npx vitest run test/ci-source-annotations.test.ts \
  test/ci-generic.test.ts test/ci-markdown-details.test.ts \
  test/ci-s3-docs.test.ts --reporter=json --outputFile=.tmp/s3-red.json
```

Result: 4 files, 45 tests: **42 failed**, 3 passed, 0 skipped.

| File | Failed | Passed | Total |
| --- | ---: | ---: | ---: |
| `test/ci-source-annotations.test.ts` | 13 | 2 | 15 |
| `test/ci-generic.test.ts` | 17 | 0 | 17 |
| `test/ci-markdown-details.test.ts` | 6 | 1 | 7 |
| `test/ci-s3-docs.test.ts` | 6 | 0 | 6 |

Existing regression check (unmodified suites):

```text
npx vitest run test/cli-details.test.ts test/summary-details.test.ts \
  test/cli-gate.test.ts test/cli-artifacts.test.ts test/cli-ci.test.ts \
  test/capabilities.test.ts test/agent-interface-docs.test.ts \
  test/cli-equivalence.test.ts test/cli.test.ts test/ci.test.ts \
  test/ci-baseline.test.ts --reporter=dot
# 11 files, 269 passed, 2 skipped
```

Other gates:

- `npm run typecheck` — clean.
- `npm run lint` — clean.
- `npm run format:check` — clean.
- `npm run lint:dead` — clean (only the two existing knip configuration hints).
- `npm run hygiene` — clean before commit.

## Why the failures are RED

- **GitHub annotations (13 failures):** the formatter has no source-property
  path and no details flag threading, so every `--details` test gets
  location-less annotations without `file=`/`line=`/`col=`; property/message
  sanitisation is absent (ANSI/OSC/bidi/C0/C1/DEL and line separators remain
  raw), so the hostile, line-separator, injection, truncation and file-property
  assertions fail. Property escaping of existing plain text still works, which
  is why the ordinary no-details byte pin passes.
- **Generic format (17 failures):** `--ci generic` is rejected by the CLI as
  `Invalid --ci "generic". Use github, azure or markdown.` (exit 2), and the
  formatter dispatcher falls through to the Markdown heading (`## Tolkira
  report`) instead of emitting `tolkira: ...` lines. Unit cases fail on actual
  Markdown output; CLI cases fail on the parse/usage error before reaching
  output. The invalid-value error also lacks `generic` and the help format line
  does not list it.
- **Markdown detail lines (6 failures):** the Markdown formatter emits no
  `Warnings:` or `Retries:` lines under `--details`; singular/plural,
  ordering, placement before empty-run returns and the `--ci-out` detail-body
  checks fail on the missing lines. The zero-value omission guard passes.
- **Docs/help/capabilities (6 failures):** `--help` lacks `generic` in the
  `--ci` format line/stdout note; `--capabilities` lacks `ci-generic`; `CI.md`
  lacks GitHub source-property and best-effort display-URI `file=` caveat text,
  generic format/caps text and Markdown detail-line text; `AGENT-INTERFACE.md`
  lacks generic/source-aware CI and detail-line documentation and its
  capabilities example does not yet include `ci-generic`.

## Passing guards (3)

- `keeps ordinary no-details GitHub bytes identical to 0.8.0` — pins the
  existing ordinary location-less GitHub bytes for the legacy failed fixture.
- `keeps Azure location-less and byte-identical under --details` — pins that
  Azure ignores detail locations and stays location-less.
- `omits both detail lines when both counts are zero even with --details` —
  pins zero-value omission plus default Markdown byte-identity; the default
  bytes are checked for CLI/API parity by comparing CLI output with
  `formatMarkdownSummary` over `summarizeReport`.

## Requirement → test mapping (S3 criteria)

| S3 criterion / spec scenario | Test(s) |
| --- | --- |
| GitHub source `file`/`line`/`col` properties in fixed order on errors and notices; only with positive line + non-empty URI; `col` only with positive column; no invented line; fallback location-less | `test/ci-source-annotations.test.ts`: `adds file/line/col properties in fixed order…`, `emits no location properties for invalid or incomplete locations`, `adds legacy line-only locations and invents no JUnit location`, `uses the de-homed display URI…` |
| Display URI is report-relative/de-homed and not an absolute/cwd path; docs state best-effort `file=` mapping | `uses the de-homed display URI for file= and omits properties without --details`; `test/ci-s3-docs.test.ts`: `documents GitHub --details source properties and the best-effort file= caveat in CI.md` |
| No-details byte identity; location-less behavior without `--details`; ordinary CI bytes unchanged | `keeps ordinary no-details GitHub bytes identical to 0.8.0`, `uses the de-homed display URI…` (plain run), JUnit parity; existing CI regression suites |
| Azure stays location-less under `--details`; `--ci-out` Markdown-only | `keeps Azure location-less and byte-identical under --details`; generic `--ci-out` rejection; Markdown `--ci markdown --details --ci-out` detail body; existing CLI CI suites |
| GitHub all-mode sanitisation: strip ANSI/OSC/bidi/C0/C1/DEL except CR/LF and line separators; tabs stripped; properties/messages escape `%`/CR/LF/`:`/`,` and line separators `%0D`/`%0A`; injection inert | `strips ANSI, OSC, bidi and controls before escaping properties and messages`, `escapes line separators in properties and messages as %0A`, `neutralises workflow command injection from line separators and newlines`, `sanitises notice identities with the same control rules`, `strips ST-terminated OSC and 8-bit C1 CSI sequences`, `sanitises hostile CLI input in both location-aware and location-less GitHub modes` |
| GitHub code-point caps (200 identity/file, 4,000 message) with `[truncated]`, sanitisation before truncation, surrogate-safe boundaries; file property escaping/escaping order; 50-error cap | `truncates sanitised title and message at their code-point limits`, `sanitises and escapes file= and caps it at 200 code points`, `caps source-aware error annotations at 50 and keeps the exact totals` |
| `--ci generic` line shapes: errors for failed/undefined/ambiguous, warnings for skipped/pending/unknown, unexecuted ignored, feature-or-name identity, location prefix `<uri>:<line>[:<col>]: ` only when valid | `test/ci-generic.test.ts`: `emits error lines with location…`, `uses line-only location, no location without details…`, `maps every status and ignores unexecuted rows` |
| Generic empty/all-unexecuted/single-scenario/run-failed summary lines mirror GitHub counts wording; fixed `tolkira:` prefix | `uses line-only location…`, `handles empty, all-unexecuted and run-failed summaries…`, CLI `handles empty, single-scenario and hook-only run-failed CLI inputs` |
| Generic sanitisation: strip ANSI/OSC/controls/bidi, replace CR/LF/U+2028/U+2029/U+0085/tabs with spaces/collapse whitespace, `::`/newline injection inert, fixed prefix; truncation 200/4,000 with literal `[truncated]` and surrogate safety | `sanitises hostile text…`, `sanitises a hostile location URI into one inert line`, `neutralises ::error and newline injection…`, `truncates identity at 200 and message at 4000 code points…`; CLI `sanitises hostile input through the CLI…` |
| Generic caps 50 errors/20 warnings, omission line `tolkira: warning: <N> more annotations omitted`, exact boundary 50/20, complete summary counts, unexecuted rows not counted | `caps 50 errors and 20 warnings…`, `does not add an omission line at exactly 50 errors and 20 warnings and counts boundaries` |
| Generic CLI parsing/validation, invalid/case-mismatch error lists generic, stdout ownership, `--ci-out` rejection, `--json` conflict without `--ci-out` suggestion, gate exit 3 purity, deterministic/offline | `lists generic as a valid --ci value and rejects case variants`, `rejects --ci generic with --ci-out before reading inputs or writing anything`, `owns stdout with --out and --fail-on and keeps machine output pure`, `is deterministic and makes no network call`, `prints location-aware lines…` |
| Markdown `Warnings:` (singular/plural, only when skippedAttachments > 0, count-only/no dynamic names) and `Retries:` (singular at 1, invariant `flagged flaky`, r counts scenarios with retries > 0) after baseline and before failed/empty returns, only under `--details` | `test/ci-markdown-details.test.ts`: `adds Warnings and Retries in order…`, `uses singular and plural wording…`, `adds Warnings for skipped attachments…`, `places Warnings after the baseline line…`, `places Warnings before the empty-run and zero-executed returns`, `omits both detail lines when both counts are zero…`, `keeps the detail lines fixed and inert with hostile scenario names` |
| Capabilities adds `ci-generic` in order while staying schema 1/under 4,096 bytes and matching AGENT-INTERFACE example; help/docs/AGENT-INTERFACE updated (`file=` caveat, generic, detail lines) | `test/ci-s3-docs.test.ts` (6 tests); `test/agent-interface-docs.test.ts`: `keeps the capabilities example byte-identical to the live document` |
| Interactions: `--details --ci` with/without gate, stdout purity, summary bytes, `--fail-on` composition | Generic gate/stdout test; S1/S2 existing regression suites (269 passed) |

## Implementer corrections to Red assertions (2026-12-19)

Corrections: two Red assertions that contradicted the already-approved contract,
plus one type-only cast cleanup. The assertions were corrected narrowly (no
test deleted, skipped or loosened) and recorded here:

- `test/ci-generic.test.ts` — `maps every status and ignores unexecuted rows`
  expected `0 unexecuted` for a summary containing one row with
  `executed: false`. The approved S3 contract says the generic
  `tolkira: summary:` line uses the same counts wording as GitHub's final
  notice, which counts every unexecuted row (`unexecutedCount` in `src/ci.ts`,
  pinned by `test/ci.test.ts`); the scenario row exists and is unexecuted, so
  the expected value is `1 unexecuted`. The annotation-ignoring assertion
  (`not.toContain('Not run')`) is unchanged.
- `test/ci-generic.test.ts` — `owns stdout with --out and --fail-on and keeps
  machine output pure` compared the gated `--manifest` bytes to the ungated
  manifest and required them to be equal. The approved S2 contract and
  `test/cli-gate.test.ts` require `--fail-on` to add the optional top-level
  `gate: { failOn, triggered }` block to the manifest; the test now checks
  that the gated manifest equals the plain manifest plus exactly that `gate`
  block, preserving the output-purity intent.
- `test/ci-s3-fixtures.ts` — removed the `format as CiFormat` cast after
  `CiFormat` itself gained `'generic'`; the cast became a lint error
  (`no-unnecessary-type-assertion`) and was behavior-neutral.

## Fixer addendum (2026-12-19)

Review findings were fixed without weakening Red tests or default-byte
contracts: the shared `src/text.ts` scanner now requires one reverse
escape-bound pass per text (shared by `stripAnsi`, CI scanning and
`renderAnsiLog`/`ansiToHtml`; repeated terminated or unterminated C1
introducers are linear) and a surrogate-safe CSI end; bidi controls include
U+061C/U+200E/U+200F via one shared predicate; the generic loop skips
non-error/non-warning rows before location/identity work; GitHub/generic
sanitizers and numeric/fixture helpers are deduplicated (`positiveInteger` moved
to neutral `src/validation.ts`); S3 docs/help/snippet pins were corrected for
`--ci generic` and `--details` CI effects plus re-pinned `--help` bytes; and
regression tests cover the new edge cases.

## Notes / deferred

- `--ci generic` combined with `--fail-on` stdout purity is covered S3; the
  existing S2 gate tests keep all other formats unchanged.
- `--index` is not a CLI argument until S5 (recorded in S1/S2). The Markdown
  detail-line requirement's `--index` body, the `index` capabilities output and
  a positive `--details --index` test are deferred to S5; S3 pins `ci-generic`
  in capabilities without adding `index`.
- S3 intentionally pins current GitHub/Azure/Markdown/generic count labels
  (`scenarios`, `executed scenarios`, `Duration`). S6 will intentionally change
  those labels to `scenarios with results` and `Test time` and must re-pin
  existing and new CI label assertions.
- S4 baseline named lists and other baseline outputs are not part of S3; S3
  only pins that Markdown detail lines appear after existing baseline lines.
- No host matrix row is required for S3 per `design.md`; no provider API,
  network call or source-file read is used.
- Exact expected strings for the new generic/GitHub lines assume the design
  wording (including `[truncated]` on the capped `file=` property and GitHub
  final-notice count bodies for generic). Any intentional contract deviation
  must go back through the spec/design before changing a Red assertion.
