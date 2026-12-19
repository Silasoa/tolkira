# TDD-Red record — S1 opt-in extended run model (`--details`)

Date: 2026-12-19
Scope: task 1.1 of `ci-gate-agent-model` (meta-issue #38).
No production code, docs, config or existing test was changed. Three test-side
files were added:

- `test/details-fixtures.ts` — synthetic Messages run builders, details option
  boundary casts and local detailed-summary test types.
- `test/summary-details.test.ts` — API/summary acceptance, adapter edge cases,
  default byte pins, compatibility and ISTQB-style boundaries.
- `test/cli-details.test.ts` — CLI gate validation, surface acceptance,
  manifest locations, HTML byte identity, warnings, baseline and precedence.

## Commands and results

Red run:

```text
npx vitest run test/summary-details.test.ts test/cli-details.test.ts \
  --reporter=json --outputFile=.tmp/details-red.json
```

Result: 2 files, 64 tests: **48 failed**, 16 passed (guards), 0 skipped.

| File | Failed | Passed | Total |
| --- | ---: | ---: | ---: |
| `test/summary-details.test.ts` | 33 | 16 | 49 |
| `test/cli-details.test.ts` | 15 | 0 | 15 |

Existing regression check (unmodified suites):

```text
npx vitest run test/summary.test.ts test/cli-plan-options.test.ts test/cli.test.ts \
  test/cli-artifacts.test.ts test/baseline-reader.test.ts test/parity-metadata.test.ts \
  test/capabilities.test.ts --reporter=dot
# 7 files, 254 passed, 3 skipped
```

Other gates:

- `npx tsc --noEmit` — clean (boundary casts keep typecheck green while the
  option is absent).
- `npm run lint` — clean.
- `npm run format:check` — clean.
- `npm run hygiene` — clean before commit.

## Why the failures are RED

- **CLI (15/15):** `--details` is an unknown option today, so every CLI test
  fails with `Unknown option '--details'` or the missing help line. The
  no-surface gate tests assert the future error line explicitly names
  `--details` with `--json`, `--ci`, `--manifest` and `--index` and contains no
  `Unknown option`, so they cannot pass accidentally on today's parse error.
  Exit-precedence and manifest-default assertions fail behind the same missing
  flag; default manifest bytes are compared after implementing the flag.
- **API summary (33):** `summarizeReport`/`generateReport` ignore `details`, so
  `warnings`, `flaky`, `environment`, timestamps and per-scenario
  `line`/`column`/`rule`/`backgrounds`/`retries`/`flaky` are absent, key order
  differs, detail summaries equal defaults, and the exported `SummaryOptions`
  declaration is missing.
- **Passing guards (16):**
  - 7 default-summary SHA-256 pins (Messages rules/backgrounds, retries,
    CI metadata; Playwright retry and skipped; legacy screenshot; JUnit).
  - 7 `details: false` byte-identity pins over the same fixtures.
  - Default scenario key order pin.
  - Negative type guards (`@ts-expect-error`) for `details` on `renderReport`
    and `CucumberHtmlStream`.

## Requirement → test mapping (S1 criteria)

| S1 criterion / spec scenario | Test(s) in `test/summary-details.test.ts` / `test/cli-details.test.ts` |
| --- | --- |
| Default summary bytes, key order and schema 2 unchanged | `default summary bytes stay pinned` (7 hashes + `details:false` identity + default key order); `keeps default --json bytes and matches --json --details for …` (CLI); `does not change report HTML bytes when --details is used on …` |
| `--details` detail summary shape and fixed key order | `projects the full extended run model in fixed key order`; `places baseline after flaky and keeps change before durationMs`; `keeps example before detail location fields`; CLI parity test compares exact serialized bytes |
| API parity (`SummaryOptions`, `summarizeReport`, `generateReport`) and no `details` on render/stream | `declares and exports SummaryOptions with an optional details flag`; `keeps details off renderReport and CucumberHtmlStream types`; `accepts details in summarizeReport and generateReport without changing HTML`; CLI `--json --details` equality test |
| `--details` gate: requires `--json`/`--ci`/`--manifest`/`--index`, exits 2 before reads/writes | `rejects --details without an eligible surface before reads or writes` (no surface, `--out`, `--pdf`, `--email`, `--out --history`, `--static`, combined non-machine outputs; missing input, invalid history untouched, no files written) |
| Valid surfaces (`--json`, `--ci`, `--manifest`, combinations, `--history` with a machine surface) | `accepts --details with --json, --ci, --manifest and combined surfaces`; `lists --details in --help` |
| Exit-code precedence (usage 2 before reads; input/write failure 1 before machine output) | `keeps exit code precedence: usage 2 before reads, input/write failures 1 before output` |
| Old schema-2 readers/baseline ignore optional fields; comparison unaffected | `keeps detailed summaries valid as schema-2 baselines` (API); `accepts a detail summary as baseline without changing comparison output` (CLI) |
| Deterministic bytes and no generation clock | Repeated `--json --details` bytes; repeated API `summarizeDetails`; `derives timestamps only from input and never from the generation clock` (two fake system times, input-derived Messages and Playwright timestamps) |
| Source locations: Messages line/column, legacy line only, Playwright line/column, JUnit none, no invented line 1, display URI only | `projects rule names and pickle locations for Messages fixtures`; `omits missing, zero, fractional and conflicting source locations`; `projects Playwright source lines, columns and retry aggregates`; `projects legacy lines only and invents no JUnit locations`; `projects the full extended run model in fixed key order` (de-homed URI, no absolute path/user) |
| Rules and real feature/rule backgrounds vs legacy synthetic | Full details fixture (`rule` + feature/rule background order); `projects rule names and pickle locations for Messages fixtures` (empty rule name omitted); `skips legacy synthetic backgrounds and keeps attachments unchanged` |
| Legacy screenshots/embeddings/hook output unchanged | `keeps legacy screenshot and hook attachments unchanged with details`; `skips legacy synthetic backgrounds and keeps attachments unchanged`; duplicates in `adds only detail fields over the default summary for every adapter`; CLI HTML byte-identity for legacy screenshot and JVM hook fixture |
| Retries, flaky proxy, no earlier attempt evidence | `counts earlier executed starts and exposes no earlier attempt evidence` (Messages 2 earlier executed starts, skipped unexecuted start not counted); `implements the flaky decision table and matches history` (tag/retry/skip/unexecuted decision table and `buildHistoryRun` parity); `projects Playwright source lines, columns and retry aggregates` |
| Skipped-attachment warnings count only; manifest count; summary stderr clean | `reports the full skipped-attachment count only in details` (API + `GeneratedReport.skippedAttachments`); CLI `reports skipped attachments count-only in JSON/manifest and keeps summary stderr clean` (summary-only has no stderr warning; HTML+JSON warns on stderr; no names/paths/roots) |
| Environment metadata, safe CI subset, URL rules, no remote/buildNumber, sanitization, first CI wins, empty environment omitted | `omits environment when empty and keeps warnings and flaky present`; `exposes the safe environment and CI subset without remote or buildNumber`; `keeps only present safe CI fields and picks the first non-empty block`; `drops unsafe CI URLs and hostile remote/buildNumber fields`; `handles CI URL … as safe=…` (http/https accepted; javascript/file/data/ftp/protocol-relative/relative/empty rejected); `strips ANSI, controls and bidi marks from environment strings` |
| Input-derived `startedAt`/`finishedAt`; absent/zero omitted with no 1970 | `derives timestamps only from input and never from the generation clock`; `omits timestamps for legacy, JUnit, Playwright without timing and zero input` (also `environment.ci` absent) |
| Manifest optional failure locations only under `--details`; schema 1 and default bytes unchanged | `adds Messages locations to manifest failures only under details` (key order, default manifest bytes vs `buildRunManifest`/`serializeRunManifest`); `adds Playwright and example-row locations to manifest failures under details`; `adds legacy line-only locations and no JUnit locations under details` |
| Email stays location-free under details | `leaves email bytes location-free under details` (same bytes as default summary) |
| Summary equivalence across Messages/legacy/Playwright/JUnit | `adds only detail fields over the default summary for every adapter` (12 fixtures; stripping detail keys restores default JSON exactly) |
| CI suppression/metadata HTML-only without details; detail opt-in summary metadata | Default summary hashes/keys; `exposes the safe environment…`; `keeps only present safe CI fields…` |

## Fixer regression addendum

Review fixes kept the 48 Red tests intact and added regression coverage in
`test/summary-details.test.ts`, `test/cli-details.test.ts` and
`test/agent-interface-docs.test.ts` for:

- empty/unnamed backgrounds and blank/control-only rule names;
- hostile metadata controls, home/absolute path de-homing, normalized CI URLs,
  credentials and raw-newline URL rejection;
- first raw non-empty unsafe CI block freezing (summary and model parity);
- hostile timestamps (`seconds: "0"/null`, negative/fractional/unsafe values,
  invalid nanos, zero), model mirror and multi-envelope earliest/latest times;
- sanitized/capped (200 code points, surrogate-safe) rule/background labels
  and the 20-backgrounds-per-scenario cap;
- non-numeric and unsafe-integer locations in summary and manifest failures;
- Playwright retry summaries omitting earlier failure text and attachments;
- hostile source URIs with JSON escaping and no raw controls;
- documented environment/CI key order and a valid flaky-proxy example;
- typed `SummaryOptions`/`GenerateReportOptions`/`ReportSummary` assertions
  with `@ts-expect-error` guards for render/stream and exported
  `SummaryEnvironment`/`SummaryCi` types.

`--index` remains deferred to S5: the Red validator error string still names
all four surfaces (`--json`, `--ci`, `--manifest`, `--index`), while help and
docs advertise only the surfaces implemented in S1.

## Deferred to later slices (not tested as S1 success behaviour)

- GitHub/generic source-aware CI locations and Markdown detail lines are S3.
  S1 only pins that `--details` with `--ci` is accepted as a valid machine/CI
  surface and does not break the CLI.
- `--index` is accepted in the S1 validation message by contract, but is not a
  CLI argument until S5; S5 must add it to `args.ts`/planning and add a positive
  `--details --index` test. Index writing/link behaviour is S5.
- History `revision` is S6; S1 pins only that `--details` + `--history` needs a
  machine/CI surface and works with `--json`.
- `--fail-on` gate/exit 3 is S2.
