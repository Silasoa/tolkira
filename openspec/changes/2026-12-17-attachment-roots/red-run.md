# TDD-Red record — attachment roots (B-058)

Date: 2026-12-18
Scope: tasks 2.1–2.5 of `2026-12-17-attachment-roots`.
No production code, docs, config or existing test was changed. The only
existing test file edited is `test/cli-equivalence.test.ts`, limited to the two
pinned usage rows allowed by the design (`['--help']` stdout and bare `[]`
stderr). No fixture file was added; the new suites build synthetic Playwright
reports and temporary directories in-process.

## Contract details pinned by the Red tests

- Shared helper export: `normalizeAttachmentRoots(value: unknown):
  Promise<string[] | undefined>` in `src/path-identity.ts`. No new source
  module; `undefined` means defaults, `[]` means deny-all, values are
  realpath-resolved directories deduplicated in first-seen order.
- Adapter seam: `PlaywrightJsonOptions.allowedRoots?: string[]`; absent
  computes the default roots, `[]` is used as given.
- CLI plan field: `CliPlan.attachmentRoots?: string[]`, absent when the flag was
  not supplied.
- Usage line (exactly, inserted immediately after the
  `      --manifest <file> Write a JSON manifest of the run` line in
  `src/cli.ts`):
  `      --attachment-root <dir> Restrict Playwright attachment reads to this directory (repeatable)`
  This yields 2,142-byte `--help`/bare-usage output and SHA-256
  `3ffd226593a548b91549bb53fd9876143ccc751a5fc06015d76831a1450847c2`;
  `--version` and `--capabilities` stay unchanged.

## Commands and results

Targeted Red run:

```text
npx vitest run test/attachment-roots.test.ts test/playwright-attachment-roots.test.ts test/cli-attachment-roots.test.ts test/compat-attachment-roots.test.ts test/cli-equivalence.test.ts --reporter=json --outputFile=<temp>
```

Result: 5 test files, 98 tests: **66 failed**, 29 passed, 3 skipped.

| File | Failed | Passed | Skipped |
| --- | ---: | ---: | ---: |
| `test/attachment-roots.test.ts` | 21 | 4 | 0 |
| `test/playwright-attachment-roots.test.ts` | 17 | 3 | 2 |
| `test/cli-attachment-roots.test.ts` | 19 | 3 | 0 |
| `test/compat-attachment-roots.test.ts` | 8 | 1 | 0 |
| `test/cli-equivalence.test.ts` | 1 | 18 | 1 |

Existing regression suites (unmodified) still pass:

```text
npx vitest run test/playwright.test.ts test/playwright-retry-evidence.test.ts test/attachment.test.ts test/attachment-diagnostics.test.ts test/path-identity.test.ts test/inputs.test.ts test/input-detect.test.ts test/compat.test.ts test/compat-sidecar.test.ts test/compat-attachments.test.ts --reporter=json --outputFile=<temp>
# 349 tests: 338 passed, 0 failed, 11 skipped

npx vitest run test/cli-plan.test.ts test/cli-plan-options.test.ts test/cli-plan-paths.test.ts test/cli-execute.test.ts test/cli-edge.test.ts test/capabilities.test.ts test/summary.test.ts test/history.test.ts test/cli-history.test.ts test/cli-artifacts.test.ts test/render-attachments.test.ts --reporter=json --outputFile=<temp>
# 441 tests: 439 passed, 0 failed, 2 skipped
```

`npx tsc --noEmit` fails only on the new untyped fields/helper the implementer
adds (`attachmentRoots`, `allowedRoots`, `CliPlan.attachmentRoots`,
`normalizeAttachmentRoots` is accessed dynamically); no existing source or test
type error is present.

## Exact RED failures and why they are correct

### `test/attachment-roots.test.ts` (21 failed, 4 passed guards)

Shared validation/normalisation — all fail because
`normalizeAttachmentRoots` is not exported from `src/path-identity.ts` yet:

- `keeps absent and explicitly empty roots distinct` — helper missing; pins
  `undefined` vs `[]`.
- `resolves absolute roots through realpath, deduplicates and keeps first-seen order` — helper missing; pins realpath, dedup and order.
- `resolves a relative root from process.cwd()` — helper missing; relative root resolves from cwd then realpath.
- `resolves a symlinked directory root to its real target and deduplicates it` — helper missing; symlinked root resolves to target and dedups with target.
- `rejects a non-array attachmentRoots value (string)` — helper missing; shape rejection naming `attachmentRoots`.
- `rejects a non-array attachmentRoots value (number)` — same.
- `rejects a non-array attachmentRoots value (null)` — same.
- `rejects a non-array attachmentRoots value (object)` — same.
- `rejects a non-array attachmentRoots value (boolean)` — same.
- `rejects non-string and empty array entries naming attachmentRoots` — helper missing; entries `42`, `null`, `undefined`, `{}`, `[]`, `''`, whitespace rejected.
- `rejects missing, file and unresolvable directory roots` — helper missing; missing/file/file-child paths rejected naming `attachmentRoots` and emitting the value.
- `one-lines emitted invalid root values and names attachmentRoots` — helper missing; newline/ESC value passes through `oneLine`.

File API — fail because `BaselineRenderOptions` has no `attachmentRoots` and the
runtime ignores/rejects it:

- `applies explicit roots in generateReport and keeps the skipped notice` — allowed file not embedded, out-of-root file embedded, summary/HTML notice and no root path wrong.
- `applies explicit roots in renderReport` — same containment/notice missing in HTML.
- `applies explicit roots in summarizeReport without changing the schema` — summary attachments include defaults / ignore roots.
- `treats an empty attachmentRoots array as deny-all while keeping inline bodies` — current default roots embed the path attachment; expected inline-only and one outside skip.
- `validates attachmentRoots before reading input content in every file API` — current errors are malformed-input/ENOENT errors, not an `attachmentRoots` rejection before input resolution.
- `rejects invalid attachmentRoots shapes before touching any input` — current malformed input is read before shape validation (non-array/entry errors absent).
- `emits one-lined invalid attachmentRoots values in file API errors` — current input error omits `attachmentRoots` and does not one-line the value.

Declarations:

- `declares attachmentRoots on the file options, not on the stream options` — `BaselineRenderOptions` and `CucumberHtmlReporterOptions` lack `attachmentRoots?: string[]` in source.
- `pins the built root declaration and required declaration fields` — current built `dist/options.d.ts` and `dist/compat/options.d.ts` lack the field (needs `npm run build` after source change; `dist/index.d.ts` pin stays unchanged).

### `test/playwright-attachment-roots.test.ts` (17 failed, 3 passed guards, 2 skipped)

Containment/adapter — fail because `allowedRoots` is ignored and the adapter
always uses the default roots:

- `replaces default roots and skips input-folder files outside the configured root` — input-folder file is still embedded and allowed-root file skipped.
- `accepts any of multiple configured roots and skips files outside all of them` — all files outside input folder are skipped instead of embedding the two configured roots.
- `denies all path attachments with an empty root list while keeping inline bodies` — default roots embed the path attachment; `[]` must skip it.
- `rejects a sibling sharing the root path prefix` — allowed-root file not embedded; sibling distinction not observable under defaults.
- `skips absolute dot-dot escapes and embeds dot-dot paths that stay inside the root` — allowed-root inside file skipped; expected skip only the escape.
- `skips a lexically normalised relative candidate whose real target is outside the root` — default input-folder root embeds the lexical candidate; explicit root must skip outside.
- `follows OS order for absolute dot-dot after a symlink component` — root file not embedded / wrong platform outcome under defaults.
- `follows parent symlinks and checks their real target against the root` — parent-link inside file skipped; outside file reason/count differs under defaults.
- `resolves a symlinked configured root to its target through the file API` — symlinked root ignored; file skipped.
- `rejects non-local paths before filesystem access even when they spell under a root` — valid in-root file skipped and skip count includes it, so expected 5 non-local + 1 embedded fails.
- `embeds a relative path through the working-directory fallback when it lands in a configured root` — local input-folder file is embedded instead of skipped; fallback root not applied as configured set.

Skip bookkeeping/caps:

- `records every final-attempt skip reason once and sums across inputs` — defaults embed local files; expected configured-root outside/missing/not-regular/non-local entries and summed counts differ.
- `keeps existing reason precedence and one count for conflicting candidate spellings` — cwd candidate is still allowed and embedded; explicit root must classify outside once.
- `skips an out-of-root file above the 50 MB cap without reading it` — default root reads the sparse 50 MB file and throws instead of skipping outside.
- `still fails for a 50 MB cap breach inside an allowed root` — default roots skip the allowed-root file; expected existing `/50 MB/` error.

Retry evidence:

- `embeds an earlier-attempt image inside a configured root` — default roots omit the earlier image; expected earlier attachment in model.
- `omits an outside-root earlier image without skip diagnostics while final skips still count` — defaults embed earlier/final; expected earlier omitted, one final outside entry/count, no image in earlier block.

Skipped on this Windows host (must run on Linux/macOS):

- `skips a leaf symlink as not-regular even when its target is inside the root` — host refuses file symlinks (`EPERM`).
- `prefers unreadable over outside for an attachment with mixed candidates` — POSIX `chmod 000` row.

### `test/cli-attachment-roots.test.ts` (19 failed, 3 passed guards)

Parsing/validation — fail because `--attachment-root` is an unknown option:

- `keeps planOptions raw and validates only planCli run options` — planOptions rejects unknown flag; expected raw ok and planCli root error.
- `resolves repeated relative, absolute and symlinked roots and deduplicates in first-seen order` — unknown flag / plan lacks `attachmentRoots`.
- `accepts --attachment-root with every output surface` — unknown flag on every surface.
- `does not let --attachment-root satisfy the output requirement` — unknown-option message instead of bare usage.
- `rejects empty, missing, non-directory and unresolvable roots with exact messages` — unknown flag and omitted-argument error differs from exact messages.
- `one-lines invalid root values in CLI errors` — unknown option; expected exact one-lined `Invalid --attachment-root ...` message.
- `reports invalid roots before conflict and logo checks` — unknown option instead of root validation error taking precedence.
- `exits 2 without reading broken input or touching an existing output` — unknown option stderr; expected root error, output preserved and no parse.
- `returns actions before root validation, documents the flag and rejects it with --capabilities` — help lacks the new line, actions fail on unknown flag, capabilities message differs.

Runtime — fail because the flag is rejected/warnings/surfaces differ:

- `forms a union of repeated roots, replaces defaults and shows the existing notice and summary` — exit 2 unknown flag.
- `accepts relative and symlinked roots in CLI execution` — exit 2 unknown flag; plan root missing.
- `keeps legacy JSON output bytes unchanged when a valid root is supplied` — exit 2 unknown flag.
- `keeps the existing count-only warning for report and PDF generation` — exit 2 unknown flag.
- `still fails without a partial report for a 50 MB cap breach inside an allowed root` — exit 2 unknown flag; expected `/50 MB/` and no report.
- `shows the outside-root notice in static reports too` — exit 2 unknown flag.
- `keeps summary schema 2 and manifest schema 1 fixed with the skip count` — exit 2 unknown flag; expected schema/skip count.
- `keeps history schema and aggregates unchanged while excluding skipped attachments` — exit 2 unknown flag.
- `derives email and CI from the unchanged summary without root paths or skipped attachments` — exit 2 unknown flag.
- `never emits a configured root path in any output or capability document` — exit 2 unknown flag.

### `test/compat-attachment-roots.test.ts` (8 failed, 1 passed guard)

- `handles attachmentRoots without an ignored-option warning and keeps legacy bytes unchanged` — current shim warns `attachmentRoots: not supported by Tolkira; ignored`; expected handled/no warning.
- `keeps legacy jsonDir report and sidecar bytes unchanged with a valid root` — same ignored-option warning; expected no warning and equal report/sidecar bytes.
- `forwards attachmentRoots to Playwright path resolution through jsonFile` — ignored option and default roots embed both files; expected one embedded/one skipped plus only the attachment warning.
- `denies Playwright path attachments with an empty array while keeping inline bodies` — `[]` ignored; current embeds both path and inline; expected inline only and warning.
- `fails closed on invalid attachmentRoots before reading input or planning a sidecar` — current ignores bad shape/path, warns and proceeds to input/sidecar errors or overwrite conflict; expected `attachmentRoots` rejection with nothing written.
- `emits invalid attachmentRoots values one-lined in the compat error` — current reaches missing-input ENOENT instead of one-lined `attachmentRoots` error.
- `passes an invalid attachmentRoots error to the compat callback` — current callback receives `null` after writing a report; expected an Error naming `attachmentRoots`.
- `does not add an ignored-option warning for a valid attachmentRoots` — current adds an `attachmentRoots:` warning alongside the existing `theme:` warning.

### `test/cli-equivalence.test.ts` (1 failed, 18 passed, 1 existing skip)

- `returns the pinned bytes and exit codes for --help, --version, --capabilities and bare usage` — `--help`/bare-usage output is still 2,044 bytes with the old hash; expects the new 2,142-byte usage with the documented `--attachment-root` line. `--version` and `--capabilities` rows still pass unchanged.

## Guards passing now (must stay green after implementation)

- Root API signatures stay `inputs: string | string[]` (3 occurrences), runtime root exports unchanged, stream fresh literal rejected (`@ts-expect-error`) and typed variable ignored.
- Default roots when `attachmentRoots` is absent; default report/email/CI/JSON/manifest bytes equal API outputs; explicit roots covering the same attachment set keep report bytes equal to defaults.
- `--capabilities` stdout stays 1,318 bytes with SHA-256
  `c62c4bc9c16707a4daa84fd34454248367d0d8548f375529b9d373f2b4fcc28a` and omits the flag.
- Existing compat ignored-option warning with `theme` and no `attachmentRoots` is unchanged.
- Playwright default roots when `allowedRoots` is absent, relative dot-dot lexical normalisation, and not-regular-over-missing precedence.

## Coverage notes

- Relative dot-dot lexical normalisation and OS-order absolute dot-dot both
  pin platform behavior (Windows lexical collapse vs POSIX OS order), matching
  the existing `path-identity` rows; the `absolute dot-dot` test skips only if
  directory symlinks are unavailable.
- The 50 MB per-attachment cap is covered inside/outside configured roots and
  through the CLI (no partial report). The 100 MB total-attachment cap is not
  duplicated here because it would read 100 MB of fixture bytes; the unchanged
  `test/sanitize.test.ts` boundary rows still cover that cap and roots do not
  touch cap logic.
- Non-local rejection before filesystem access is pinned by the non-local
  matrix with an in-root valid sibling and the `non-local` reason; no fs spy is
  added.

## Lead decisions after review (2026-12-17)

- **SCR High#1 + Medium#2 (lead decision A).** `src/report/model.ts` is
  reverted to its pre-`9ccc62c` state (`5669c5a`), and the
  `context.explicitRoots ||` condition is removed from
  `src/input/playwright.ts` so the adapter keeps the existing 3-entry
  `skippedEntries` cap under all roots. Explicit-root tests now expect the
  3-entry cap with the total skip count still 5 (and 4 in the mixed-reason
  case); the implementer-added HTML-cap pin was dropped because it existed only
  for the model slice. `git diff 5669c5a.. -- src/report/` is empty, so AC12
  needs no browser gate.
- **SCR Medium#3 (lead decision B).** The lead confirms the fixture ends with
  LF and existing `test/playwright.test.ts:896` pins the newline. The Red
  expectation missing the trailing newline was a test error; it is corrected
  with exact equality preserved and nothing loosened.
- **SCR Low#6 (lead decision C).** `src/compat/options.ts` declares
  `attachmentRoots?: string[]` without an explicit `| undefined`. The
  lead-approved test cast in `test/compat-attachment-roots.test.ts` changes to
  `value as string[]`, with a separate runtime `undefined`-as-absent check.
- **SCR Low#7 (lead decision D).** The lead approves keeping the additive
  optional `option` label parameter on
  `normalizeAttachmentRoots(value, option = 'attachmentRoots')`; one-argument
  calls are unchanged. No code change.
- **SEC Low#1 (decision under B-092).** Root deduplication now uses the exact
  resolved path (the promise `realpath` keeps on-disk casing on normal Windows
  volumes), with a dedup test. Changing `isContained` to case-sensitive segment
  comparison conflicts with the pinned B-057 win32 case-insensitive model row
  (`case variant real parent only matches on win32`), so that part is recorded
  in `docs/BACKLOG.md` under B-092 instead of breaking existing behaviour.
