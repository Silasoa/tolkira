# TDD-Red record — S2 opt-in CI failure gate (`--fail-on`)

Date: 2026-12-19
Scope: task 2.1 of `ci-gate-agent-model` (meta-issue #38).
No production code, docs, config or existing test was changed. Two test-side
files were added:

- `test/cli-gate.test.ts` — CLI grammar/validation, trigger decision table,
  exit codes, stdout purity, output byte identity, manifest alignment,
  precedence and ISTQB-style boundaries.
- `test/gate-docs.test.ts` — `--help`, `--capabilities`, `AGENT-INTERFACE.md`
  (including the capabilities example), `CI.md` and `AGENT-SNIPPET.md` pins.

## Commands and results

Red run:

```text
npx vitest run test/cli-gate.test.ts test/gate-docs.test.ts \
  --reporter=json --outputFile=.tmp/gate-red.json
```

Result: 2 files, 47 tests: **45 failed**, 2 passed, 0 skipped.

| File | Failed | Passed | Total |
| --- | ---: | ---: | ---: |
| `test/cli-gate.test.ts` | 40 | 2 | 42 |
| `test/gate-docs.test.ts` | 5 | 0 | 5 |

Existing regression check (unmodified suites, before the Red commit):

```text
npx vitest run test/cli-details.test.ts test/summary-details.test.ts \
  test/cli-artifacts.test.ts test/cli-ci.test.ts test/capabilities.test.ts \
  test/agent-interface-docs.test.ts test/cli-equivalence.test.ts test/cli.test.ts \
  --reporter=dot
# 8 files, 164 passed, 2 skipped
```

Other gates:

- `npm run typecheck` — clean.
- `npm run lint` — clean.
- `npm run format:check` — clean.
- `npm run hygiene` — clean before commit.

## Why the failures are RED

- **CLI gate behaviour (40 failures):** `--fail-on` is an unknown option today,
  so every positive/validation/trigger/output/precedence test exits 2 with
  `Unknown option '--fail-on'` instead of the contracted behaviour. Invalid
  value tests explicitly assert the error is not an unknown-option error and
  names `--fail-on` without reading inputs or writing outputs, so they cannot
  pass accidentally on today's parse error. Manifest gate and doc pins fail
  behind the missing flag/capability text.
- **Docs/help/capabilities (5 failures):** `--help`, `--capabilities`
  (`exitCodes.gate`), `AGENT-INTERFACE.md` capabilities example/CLI table/manifest
  gate text, `CI.md` pinned `--fail-on failed,undefined,ambiguous` example + exit
  3 row, and `AGENT-SNIPPET.md` complete exit-code list are absent today.
- **Passing guards (2):**
  - `keeps failing tests at exit 0 when the gate is absent` pins the 0.8.0
    default (failed fixtures still exit 0, no gate in manifest).
  - `keeps the default manifest byte-identical without --fail-on` pins the
    default manifest bytes against `buildRunManifest`/`serializeRunManifest`
    with no `gate` key.

## Requirement → test mapping (S2 criteria)

| S2 criterion / spec scenario | Test(s) in `test/cli-gate.test.ts` / `test/gate-docs.test.ts` |
| --- | --- |
| Grammar: comma-separated lowercase subset of `failed,undefined,ambiguous,pending,skipped,unknown`; `passed` invalid; empty/whitespace/uppercase/unknown/duplicate/empty tokens exit 2 naming the option before reads/writes | `--fail-on grammar and validation`: `accepts --fail-on <status> and exits 3…` (6 statuses), `accepts all six statuses in any order and reports canonical order`, 18 invalid-value `it.each` cases, `rejects empty --fail-on= and missing --fail-on values`, `validates --fail-on before reading inputs or history and writing outputs`, `does not treat --fail-on as an output surface` |
| Default failing tests exit 0 and outputs/stderr unchanged without `--fail-on` | `keeps failing tests at exit 0 when the gate is absent`; existing default byte pins in the regression suites |
| Trigger decision table: each status, overall status rule, executed-only rows, hook-only failed run matches `failed` not `unknown`, zero-executed/no-failed-hook matches `unknown`, unexecuted rows never match individually | `matches each executed scenario status and ignores non-matching statuses`, `matches an executed scenario whose status is unknown`, `follows the passed/skipped decision table…`, `does not trigger pending-only runs for undefined`, `matches a failed run-level hook as failed and not unknown`, `matches zero-executed/no-failed-hook runs as unknown and never via unexecuted rows` |
| Multiple matched statuses reported once in canonical order (`failed, undefined, ambiguous, pending, skipped, unknown`) and gate triggers once | `accepts all six statuses in any order…`, `follows the passed/skipped decision table…`, `triggers the pinned docs example statuses in canonical order` |
| Triggered gate exits 3 after all requested outputs/stdout succeed; every output byte matches the same run without `--fail-on` (HTML, JSON, CI, email, history; manifest differs only by `gate`) | `writes HTML, JSON, CI, email, history and manifest unchanged before exiting 3` (fixed clock for email/history), `keeps JSON and CI stdout pure when the gate triggers` (JSON + github/azure/markdown stdout + report confirmation) |
| Stderr gate line exact wording/format; no line when untriggered; machine stdout stays pure | Every triggered case asserts `tolkira: fail-on gate triggered (<statuses>)\n`; untriggered cases assert `stderr === ''`; `keeps JSON and CI stdout pure…`; `writes HTML, JSON, CI…` |
| Manifest optional `gate` after `warnings` before `artifacts`: `{ "failOn": [...], "triggered": boolean }`, canonical/deduped `failOn`; default manifest byte-identical and schema 1 | `records gate fields on the manifest in fixed order for triggered and untriggered runs`, `keeps the default manifest byte-identical without --fail-on`, `combines --fail-on with --details without changing the detail summary`, `matches a failed run-level hook as failed and not unknown` (empty failures + gate) |
| Precedence 2 > 1 > 3 > 0; usage/input/write failures override gate; validation before reads/writes | `lets usage, input and write failures override the gate` (usage conflict, malformed input parse failure, manifest write failure; no gate line, partial outputs unchanged), invalid-value before-read/write tests, default guard |
| `--details` + gate composition keeps detail summary bytes/locations | `combines --fail-on with --details without changing the detail summary` |
| Docs/help/capabilities/snippet: `--help` lists `--fail-on` with exit 3; `--capabilities` adds `exitCodes.gate: 3`; `AGENT-INTERFACE.md` gate text + capabilities example; `CI.md` pins `--fail-on failed,undefined,ambiguous` with exit 3 and default failing-tests-exit-0; `AGENT-SNIPPET.md` never carries an incomplete exit-code list | `test/gate-docs.test.ts` (5 tests) |

## Notes / deferred

- `--index` combination (`--fail-on` + `--index`) is deferred to S5: `--index`
  is not a CLI argument until S5 (recorded in S1); S5 must add the positive
  `--index` gate/validation coverage.
- `--ci generic` stdout purity with gate is deferred to S3 when the generic
  format exists.
- Repeated `--fail-on` option occurrences are not specified by the spec delta,
  design or tasks (the contract defines one comma-separated duplicate-free
  list). Existing non-repeatable string options use `parseArgs` last-wins
  behaviour; no new contract is asserted here. Duplicate status tokens inside
  one value are rejected and pinned.
- `renderPdf`/PDF-engine failure is covered by the same exit-1 precedence path
  as other render/write failures; no Playwright engine is launched in unit
  tests. Manifest failure and malformed input exercise exit 1 over gate 3.
- Existing pinned help/capability/doc tests must be re-pinned intentionally by
  the S2 implementer (`test/capabilities.test.ts`, `test/cli-equivalence.test.ts`,
  `test/agent-interface-docs.test.ts`, docs pins); the Red tests enforce the
  intended new content without weakening existing assertions.

## Implementer note (S2)

- `test/cli-gate.test.ts` originally asserted
  `expect(result.stderr).not.toMatch(/history/i)` in the invalid-value
  before-read test. The standard message-error path prints the help text, which
  itself contains `--history`/`--history-limit`, so no valid implementation
  could satisfy that regex (and it was failing in the Red run). The assertion
  was corrected to `not.toMatch(/Invalid history file/i)` with a comment; the
  test still pins exit 2, the first-line `--fail-on` error, unchanged history
  bytes and no output file. No other Red test was changed.
