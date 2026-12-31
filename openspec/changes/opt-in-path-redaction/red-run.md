# TDD-Red record — tasks 1.2–1.4 surfaces, CLI/API/compat and docs pins

Date: 2026-12-31. Baseline HEAD `a5f5e43`, branch `main`, protected tree clean
before test edits. No production code, docs, workflows or package files changed;
no new files under `test/fixtures/**`; no root-level test files; nothing
committed. Host: Windows `win32`/x64, Node `v26.15.1`, vitest `5.1.2`.

## Focused Red command and totals

```text
npx vitest run test/report/redact-paths-report.test.ts \
  test/report/redact-paths-playwright.test.ts \
  test/report/redact-paths-api.test.ts \
  test/summary/redact-paths-summary.test.ts \
  test/ci/redact-paths-ci.test.ts \
  test/email/redact-paths-email.test.ts \
  test/cli/redact-paths-cli.test.ts \
  test/compat/redact-paths-compat.test.ts \
  test/docs/redact-paths-docs.test.ts \
  --reporter=json --outputFile=<temp>/red-rest.json
```

Exit 1: **9 files, 53 tests: 12 passed, 41 failed, 0 skipped** (with task 1.1:
10 files, 141 tests, 13 passed / 128 failed).

| File | Total | Passed | Failed | Notes |
| --- | ---: | ---: | ---: | --- |
| `test/report/redact-paths-report.test.ts` | 8 | 2 | 6 | Pass: default report raw + measured baseline pin, `CLIENT_SCRIPT`/`REPORT_CSS` pins. Fail: redaction missing in visible text/data-search/attachments/static/model |
| `test/report/redact-paths-playwright.test.ts` | 3 | 1 | 2 | Pass: default error scrub + raw stdout/stderr guard. Fail: opt-in stdout/stderr redaction and default-vs-redacted byte difference |
| `test/report/redact-paths-api.test.ts` | 5 | 1 | 4 | Pass: runtime export list unchanged. Fail: option declarations, pre-read/stream/email validation, option plumbing, stream parity |
| `test/summary/redact-paths-summary.test.ts` | 6 | 3 | 3 | Pass: non-path summary parity, default summary pin, manifest/history unchanged pins. Fail: `steps[].message` redaction (options ignored), `summarizeIndex` option, leaf idempotence |
| `test/ci/redact-paths-ci.test.ts` | 4 | 1 | 3 | Pass: default CI byte pins. Fail: redacted summary CI output, CLI `--ci`/`--ci-out`, `--index` (flag unknown) |
| `test/email/redact-paths-email.test.ts` | 6 | 2 | 4 | Pass: default-off baseline pins, existing default email pins. Fail: opt-in snippet redaction, invalid option throw, idempotence, redact-before-cap |
| `test/cli/redact-paths-cli.test.ts` | 7 | 0 | 7 | Unknown option `--redact-paths` across plan, every surface, value forms, capabilities rejection, help/precedence |
| `test/compat/redact-paths-compat.test.ts` | 2 | 2 | 0 | Existing compat behavior already warns/ignores the unknown key and keeps default bytes; both regression guards pass |
| `test/docs/redact-paths-docs.test.ts` | 12 | 0 | 12 | All 12 docs lack the new flag/scope/limits/evidence statements |

## Failure classification (expected missing behavior, not setup/type errors)

- **Report/model/static**: `redactPaths` is not on the option types and is
  ignored by `prepare`/`renderOptions`/`renderRunChunks`/`buildReportModel`;
  visible messages, `data-search`, attachment bodies, copy source text, static
  HTML and model fields remain raw. Default report bytes and asset hashes equal
  the measured baseline and pass.
- **Playwright**: default error scrub and raw stdout/stderr pass unchanged;
  redacted option leaves stdout/stderr attachment bodies raw and report bytes
  equal to default.
- **Summary/CI/index**: `SummarizeIndexOptions.redactPaths` is absent, so
  `summarizeReport`/`formatCiOutput` output stays raw; CLI `--redact-paths` is
  not a known option (`Unknown option '--redact-paths'`). Default summary/CI/
  manifest/history/index pins pass.
- **Email**: `EmailOptions.redactPaths` is absent, so snippets stay unredacted
  and invalid values are not rejected; default email baseline pins pass.
- **API**: source declarations lack `redactPaths?: boolean`;
  `generateReport`/`renderReport`/`summarizeReport` read the broken input
  (`Invalid JSON`) instead of rejecting `redactPaths`; stream constructor has no
  validation; redacted HTML/summary/stream are raw. Runtime exports are
  unchanged and pass.
- **CLI**: `--redact-paths` is rejected as an unknown option before plan/help/
  capabilities handling; therefore plan absent/enabled, every surface, value
  form, capabilities-rejection, help line/precedence assertions fail with exit
  2/`Unknown option` (no reads/writes occur, but the message/behavior is not the
  contract yet).
- **Compat**: `warnIgnoredOptions` already warns
  `redactPaths: not supported by Tolkira; ignored` for a truthy unknown key and
  output equals the default report; no option field exists on
  `CucumberHtmlReporterOptions`. Both tests pass as regression guards.
- **Docs**: all 12 pinned documents lack `--redact-paths`/`redactPaths` and the
  new default/scope/limits/evidence wording (and retain stale claims such as
  `Messages are not redacted`, `no redaction mode`, `Producer payload in reports
  | Not redacted`).

## Static checks on the Red tree

- `npx tsc --noEmit`: exit 0 (no type errors; missing option types accessed via
  typed cast helpers; missing leaf via dynamic loader).
- `npm run lint`: exit 0.
- `npx oxfmt --check` on all 12 new test files: exit 0.
- `git diff --check`: exit 0.
- Existing related suites (`test/email test/cli test/docs test/summary
  test/report test/render test/ci test/compat test/tooling`, excluding new Red
  files): exit 0, **167 files, 3,394 passed, 41 skipped**; `npm run i18n:check`
  exit 0 (24 passed).

## Implementer notes / touchpoints

- `src/report/redact-text.ts` must export `redactTextPaths` and
  `REDACTED_PATH_TOKEN = '[redacted-path]'` (not from `src/index.ts`); keep
  `src/display-path.ts` untouched (1,118-line cap).
- `RenderReportOptions.redactPaths?: boolean`, `EmailOptions.redactPaths?:
  boolean`, `SummarizeIndexOptions.redactPaths?: boolean`; validate defined
  non-boolean values in `prepare` (before `resolveInputFiles`),
  `CucumberHtmlStream` constructor and `renderEmail` (exact email message per
  design D5: `Invalid redactPaths: use true or false.`).
- `summarizeIndex` redacts after `stripAnsi`; `buildReportModel` optional 4th
  `redactPaths = false` parameter redacts step/hook/run-hook/earlier-attempt
  messages and text attachment bodies (base64 decoded first) without touching
  bytes/counts/names/media; raw envelopes stay unchanged. `renderRunChunks`
  passes `viewOptions.redactPaths === true`. `CucumberHtmlStream` validation
  and `renderReport` parity.
- CLI: boolean flag, value forms exit 2 naming `--redact-paths` before reads/
  writes, plan field only when true, `--capabilities` rejection with existing
  capabilities-alone message, `--help` line matching design D6, `--help`/
  `--version` precedence; forward to generate/summary/email options. Compat
  unchanged.
- Docs/task 3 needs the 12 listed documents updated and any intentional wording
  changes in existing docs tests; existing docs tests currently stay green,
  only `test/docs/redact-paths-docs.test.ts` is red for the new statements.
- Synthetic baselines are in `evidence.md`; default report/summary/CI/email/
  manifest/history/index/assets pins must stay equal to them
  (`test/fixtures/build/parity.json` is intentionally untouched until task 4.1).
