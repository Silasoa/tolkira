# TDD-Red record — S5 Markdown artifact index (`--index`, B-077)

Date: 2026-12-20
Scope: task 5.1 of `ci-gate-agent-model` (meta-issue #38).
No production code, docs, config, fixture file or existing test was changed or
weakened. Three new test-side files were added:

- `test/cli-index.test.ts` — CLI output content, Markdown CI body embedding,
  artifacts section and link order, nested/`..`/RFC 3986 links, escaped labels
  and caps, sole output, stdout purity, manifest `index` kind and planned
  manifest link, summary/hook-only manifests, baseline/details/history
  interactions, gate composition, atomic/0600/overwrite/failure behavior,
  determinism and default byte preservation.
- `test/cli-index-paths.test.ts` — `planCli` shape/write/confirmation order,
  empty/missing value validation, every collision peer and input-directory
  containment, OS-resolved spelling/symlink/case/trailing-separator identity,
  Windows cross-drive/UNC/relative-target rejection, surface rules
  (`--static`, `--locale`, `--history`, baseline surface) and capability/action
  precedence.
- `test/index-docs.test.ts` — `--help`, `--capabilities`, the documented
  capabilities example, `AGENT-INTERFACE.md`, `CI.md` and `ARCHITECTURE.md`
  pins for the index contract.

## Commands and results

Targeted Red run (Windows host; POSIX-only cases skip cleanly):

```text
npx vitest run test/cli-index.test.ts test/cli-index-paths.test.ts \
  test/index-docs.test.ts --reporter=json --outputFile=.tmp/s5-red.json
```

Result: 3 files, 36 tests: **32 failed**, 0 passed, 4 skipped.

| File | Failed | Skipped | Total |
| --- | ---: | ---: | ---: |
| `test/cli-index.test.ts` | 17 | 4 | 21 |
| `test/cli-index-paths.test.ts` | 10 | 0 | 10 |
| `test/index-docs.test.ts` | 5 | 0 | 5 |

Platform-skipped guards on this Windows host: the three POSIX-only cases
(newline basename escaping, one-lined write error, owner-only `0600`) and the
non-root POSIX read-only-directory index failure. On POSIX, those cases run and
the Windows-only trailing-separator and cross-drive/UNC cases skip (macOS also
runs the case-insensitive collision; Linux skips it). The Windows-only cases
ran and failed Red on this host. No test was skipped to hide a failure.

Existing regression check (unmodified suites, unchanged default pins):

```text
npx vitest run test/cli-details.test.ts test/summary-details.test.ts \
  test/cli-gate.test.ts test/cli-artifacts.test.ts test/cli-plan.test.ts \
  test/cli-plan-options.test.ts test/cli-plan-paths.test.ts \
  test/cli-baseline.test.ts test/ci-baseline-lists.test.ts \
  test/ci-markdown-details.test.ts test/capabilities.test.ts \
  test/agent-interface-docs.test.ts test/cli-equivalence.test.ts \
  test/ci-generic.test.ts test/ci-source-annotations.test.ts --reporter=dot
# 15 files, 422 passed, 1 skipped
```

Other gates:

- `npm run typecheck` — clean.
- `npm run lint` — clean.
- `npm run format:check` — clean.
- `npm run lint:dead` — clean (only the two existing knip configuration hints).
- `npm run hygiene` — clean before commit.

## Why the failures are RED

- **CLI/plan/path behavior (27 failures):** `--index` is not a CLI argument
  today, so parseArgs returns `Unknown option '--index'` (exit 2) before
  planning or execution. Positive/content/plan/determinism/manifest/gate/
  failure tests fail at the first expected zero/one exit or plan; validation and
  collision tests explicitly assert the error is not an unknown-option error
  and names `--index` (or the expected pre-read/existing message), so they
  cannot pass accidentally on today's parse error. Plan tests fail because
  `planCli` returns no plan, not because of typing: typecheck is green and
  `IndexedPlan` widens only the test-side view of the existing plan.
- **Baseline/details surface progress (included above):** `--details --index`
  and `--baseline ... --index` fail as unknown option instead of accepted
  surfaces; the missing-baseline test sees exit 2 instead of exit 1. S1's
  validator wording already named `--index`; S5 is the first positive surface
  test.
- **Docs/help/capabilities (5 failures):** `--help` lacks `--index <file>` and
  its details/baseline/output roles; `--capabilities` lacks the `index` output
  and the documented `AGENT-INTERFACE.md` example lacks `"kind": "index"` /
  `"flag": "--index"`; `AGENT-INTERFACE.md`, `CI.md` and `ARCHITECTURE.md`
  lack the index contract, artifact list, write order and links; the
  architecture note still says the feature is not implemented.
- No syntax, type, lint, format or missing-module failures: all failures are
  missing `--index` behavior or missing documentation/capability content.

## Exact RED failures

Grouped by file; all 32 failing assertions were observed in `.tmp/s5-red.json`.

### `test/cli-index-paths.test.ts` (10 failed)

- `maps --index into generate and summary plans with write and confirmation
  order` — `planCli` returns `Unknown option '--index'` instead of a plan.
- `rejects empty and missing --index values before reads or writes` — first
  line is `Unknown option` instead of `--index requires a file path`; missing
  value does not report the `--index` argument error.
- `rejects --index collisions with inputs, logo, other outputs, baseline and
  manifest before reads or writes` — every case reports `Unknown option`
  instead of the collision naming `--index` and the peer, before reads/writes.
- `rejects collisions using OS-resolved path spellings and symlinked
  directories` — `..`/symlink targets report `Unknown option`, not a
  `--index`/`--out`/input collision.
- `rejects case-insensitive --index collisions` — `Unknown option` instead of
  a collision exit 2.
- `treats a trailing separator on --index as the same path on Windows` —
  `Unknown option` instead of the collision naming `--index`/`--out`.
- `rejects cross-drive and UNC index links before reads or writes` —
  `Unknown option` instead of plan-time exit 2 naming `--index` for every
  output target, reverse target and relative target case.
- `keeps --static, --locale and --history surface rules with --index` — first
  lines are `Unknown option` instead of `--static requires --out or --pdf`,
  `--locale requires --out, --pdf or --email` and `--history requires --out`.
- `accepts --index as a baseline surface and reports a missing baseline with
  exit 1` — exits 2 with `Unknown option` instead of 1 naming the missing
  baseline.
- `rejects --capabilities with --index and preserves help/version precedence` —
  `--capabilities` exits 2 with `Unknown option` instead of
  `--capabilities takes no input and no other option...`; help/version with
  `--index` also parse-fail.

### `test/cli-index.test.ts` (17 failed, 4 skipped)

- `writes the Markdown CI body plus relative links in write order and confirms
  before manifest` — `Unknown option '--index'`; full run never reaches report/
  PDF/email/history/ci/index/manifest output or confirmation assertions.
- `uses forward-slash nested and parent links, RFC 3986 encoding and escaped
  basename labels` — `Unknown option '--index'`.
- `escapes hostile basenames inertly and caps labels at 200 code points` —
  `Unknown option '--index'` (hostile, 205-character and emoji-boundary runs).
- `states the no-artifacts sentence for a sole index and never lists json or
  itself` — `Unknown option '--index'`.
- `keeps machine stdout pure with json, CI stdout and generic while still
  writing the index` — `Unknown option '--index'`.
- `writes index before manifest, keeps the planned manifest link and skips
  manifest on later failure` — exit 2 instead of expected manifest write
  failure exit 1.
- `lists the summary-only manifest link in the index and the index kind in the
  manifest` — `Unknown option '--index'`.
- `keeps a hook-only failed manifest authoritative with empty failures and the
  index artifact` — `Unknown option '--index'`.
- `keeps report, PDF, email, history and CI bytes identical with and without
  index` — `Unknown option '--index'`.
- `composes --fail-on with --index, keeping index bytes and machine stdout
  pure` — `Unknown option '--index'`.
- `keeps an existing index intact on earlier failure and replaces it
  atomically` — exit 2 instead of expected report failure exit 1.
- `fails cleanly when writing index fails, preserves earlier outputs and skips
  manifest/stdout` — exit 2 instead of expected index write failure exit 1.
- `is deterministic across repeated runs and temporary directories without cwd
  or timestamps` — `Unknown option '--index'`.
- `embeds the same Markdown CI body with baseline named lists` —
  `Unknown option '--index'`.
- `accepts --details with --index and embeds the detail lines and --title
  heading` — `Unknown option '--index'`.
- `embeds the count-only Warnings line under details without leaking skipped
  paths` — `Unknown option '--index'`.
- `composes --details with --out, --history and --index` —
  `Unknown option '--index'`.
- Skipped on Windows (POSIX assertions): `collapses newlines and escapes HTML
  in POSIX basenames`, `keeps an existing index intact when the index write
  itself fails in a read-only directory`, `one-lines the requested target and
  leaves no temp or partial file on index write failure`, `writes the index
  owner-only (0600) on POSIX even when replacing an existing file`.

### `test/index-docs.test.ts` (5 failed)

- `lists --index in --help with its details, baseline and output-surface roles`
  — help does not contain `--index <file>` or updated details/baseline/output
  lines.
- `adds index to --capabilities and keeps the documented capabilities example
  in sync` — live capabilities outputs have no `index` entry and the
  `AGENT-INTERFACE.md` example lacks it.
- `documents the --index contract in AGENT-INTERFACE.md` — missing
  `--index <file>`, `## Artifacts`, encoding/write-order/manifest/failure and
  surface documentation.
- `documents the --index body, links, write order and failures in docs/CI.md` —
  missing the index section/contract pins.
- `updates the CLI architecture notes for --index` — missing `--index <file>`,
  still carries `not implemented yet` and lacks index write order.

## Requirement → test mapping (S5 criteria)

| S5 criterion / spec scenario | Test(s) |
| --- | --- |
| `--index <file>` is an output; sole output satisfies at-least-one-output; duplicate/no-index defaults unaffected | `test/cli-index-paths.test.ts`: `maps --index into generate and summary plans...` (writes/confirmations, absent index field without flag); `test/cli-index.test.ts`: `states the no-artifacts sentence for a sole index...`; existing default regression suites |
| Empty/missing path validation before reads/writes; exact `--index requires a file path`; `--static`/`--locale`/`--history` surface rules unchanged | `test/cli-index-paths.test.ts`: `rejects empty and missing --index values...`, `keeps --static, --locale and --history surface rules...` |
| Collisions (OS-resolved) with inputs/files/directories, logo (existing and missing), `--out`, `--pdf`, `--email`, `--history`, `--ci-out`, `--baseline`, `--manifest`; inside input directory; `..`/symlink/junction/case/trailing identity; exit 2 before reads/writes | `test/cli-index-paths.test.ts`: `rejects --index collisions with inputs, logo, other outputs, baseline and manifest...`, `rejects collisions using OS-resolved path spellings and symlinked directories`, `rejects case-insensitive --index collisions`, `treats a trailing separator...`; collision loop asserts no outputs/temp and unchanged inputs/logo/history/baseline |
| Cross-volume/UNC and relative-target link rejection at plan time, exit 2 naming `--index` before reads/writes (Windows) | `test/cli-index-paths.test.ts`: `rejects cross-drive and UNC index links before reads or writes` (missing-input pre-read proof, every target flag, relative target, UNC report/index) |
| Baseline surface: `--baseline ... --index` exits 0 with baseline Markdown; missing baseline exits 1 naming file, no index; baselines remain read-only | `test/cli-index.test.ts`: `embeds the same Markdown CI body with baseline named lists`; `test/cli-index-paths.test.ts`: `accepts --index as a baseline surface...`; collision tests |
| Details surface: positive `--details --index` (S1 contract) with detail lines/title; skipped-attachment Warnings count-only; details+history+out with index | `test/cli-index.test.ts`: `accepts --details with --index...`, `embeds the count-only Warnings line...`, `composes --details with --out, --history and --index` |
| Index content: exact Markdown CI body (same bytes as `--ci markdown`, title, baseline/details); `## Artifacts`; fixed kind prefix and write-order list; no-artifacts sentence; never lists JSON stdout or itself | `test/cli-index.test.ts`: full content/confirmation test, sole-index/no-artifacts, baseline/details/Warnings tests |
| Link URLs: relative to index directory, `/` separators on Windows/POSIX, nested and `../..` segments kept, RFC 3986 unreserved kept/all other UTF-8 bytes uppercase `%HH` (spaces, Unicode, `#`, `%`, parentheses, `!`, brackets); links resolve to written files; no cwd/absolute paths | `test/cli-index.test.ts`: `uses forward-slash nested and parent links, RFC 3986 encoding and escaped basename labels`, full run test, determinism test |
| Labels: basename, inert Markdown escape, control/newline collapse, 200 code-point cap with `[truncated]` outside and surrogate safety; hostile HTML/link payloads inert | `test/cli-index.test.ts`: `escapes hostile basenames inertly and caps labels at 200 code points`, `uses forward-slash...`; POSIX-only `collapses newlines and escapes HTML...` |
| Write order and confirmations: report -> PDF -> email -> history -> ci-out -> index -> manifest -> stdout; `Index written to` only when stdout free; machine stdout byte-identical with JSON/CI/generic; `--ci-out` frees stdout; summary/generate plans match | `test/cli-index-paths.test.ts`: plan order test; `test/cli-index.test.ts`: full run confirmations, `keeps machine stdout pure...`, byte-identity run, summary manifest links |
| Manifest integration: schema 1 unchanged keys; `artifacts` adds `index` after `ci-markdown` and before the manifest's own end; manifest written after index; summary-only and hook-only failed runs; nested relative manifest paths; `--manifest` collision | `test/cli-index.test.ts`: full run, summary-only manifest, hook-only manifest, encoding manifest paths, byte-identity manifest delta; `test/cli-index-paths.test.ts` manifest collision |
| D5 planned manifest link: index links requested manifest; manifest write failure after index exits 1, keeps earlier outputs and index link, skips manifest/stdout, no temp; manifest lists index | `test/cli-index.test.ts`: `writes index before manifest, keeps the planned manifest link and skips manifest on later failure`, full run manifest listing |
| Index write failure: exit 1 `Cannot write index to <target>` with optional Node code, one-lined sanitized target, no temp/UUID/partial, earlier outputs kept, manifest/stdout skipped, beats gate 3 | `test/cli-index.test.ts`: write-failure test (with `--json` and `--fail-on failed`), POSIX one-line target test; directory target |
| Atomic `0600` write and overwrite: existing index replaced, previous index intact on earlier or index-write failure, owner-only POSIX mode, parent directories created, no temp files | `test/cli-index.test.ts`: `keeps an existing index intact on earlier failure and replaces it atomically`, `keeps an existing index intact when the index write itself fails...` (POSIX non-root), `writes the index owner-only (0600)...` (POSIX); nested index path in encoding test |
| Gate composition: `--fail-on` triggered writes index identically and exits 3 with stderr line; JSON stdout pure; manifest adds only `gate` with index artifact; gate failure precedence exit 1 | `test/cli-index.test.ts`: `composes --fail-on with --index...`, write-failure test with `--fail-on` |
| Determinism/offline/no cwd/absolute paths/timestamps; default outputs unchanged with versus without index | `test/cli-index.test.ts`: `is deterministic across repeated runs and temporary directories...`, `keeps report, PDF, email, history and CI bytes identical with and without index`; existing regression suites |
| Capabilities schema 1 adds `index` `{kind, flag}`, under 4,096 bytes, deterministic, docs example equals live; help lists flag and roles | `test/index-docs.test.ts`: `adds index to --capabilities...`, `lists --index in --help...`; existing `test/agent-interface-docs.test.ts` equality |
| Documentation: `AGENT-INTERFACE.md`, `CI.md`, `ARCHITECTURE.md` index contract, manifest artifact list/write order, links/encoding, planned manifest/later-failure state, cross-volume/atomic/confirmations/errors, baseline/details surfaces; stale "not implemented" removed | `test/index-docs.test.ts` (5 tests) |

## Passing guards, intentional re-pins and notes for the implementer

- **Existing pins intentionally re-pinned by 5.2 (not edited in Red):**
  - `test/cli-equivalence.test.ts` pins `--help` bytes/SHA and
    `--capabilities` bytes/SHA; both will change when S5 updates help and the
    capabilities output. Re-pin intentionally with recorded values, not by
    weakening the rows.
  - `test/capabilities.test.ts` pins the exact output list/key order and
    `help` includes every capabilities flag; add/re-pin the `index` output
    entry intentionally.
  - `test/agent-interface-docs.test.ts` requires the documented capabilities
    example to equal `capabilitiesJson()`; update the example when adding
    `index`.
  - No existing test pins a full help line for `--details`/`--baseline`
    surfaces beyond the new `index-docs` expectations; keep the S1 validator
    wording naming all four surfaces and the S1 negative tests green.
  - `test/cli-artifacts.test.ts` default manifest artifact list (without
    `--index`) must stay unchanged; only the new `index` kind and order are
    additive.
- **Default guards:** the existing 15 regression suites above keep default
  summary/manifest/CI/email/history/report bytes and S1–S4 behavior pinned
  (422 passed, 1 skipped). New tests assert byte-identical report/PDF/email/
  history/CI/JSON with versus without `--index` and no index file without the
  flag.
- **S6 resilience:** index body assertions compare against the runtime
  `--ci markdown` body for the same options instead of hardcoding counts labels;
  only the artifact section, plan/write/confirm order, and existing S3/S4
  detail/baseline copy are literal. The later S6 `Test time` /
  `scenarios with results` re-pin should not break these tests.
- **Error message looseness:** `Cannot write index to <target>` accepts the
  optional ` (<code>)` form and asserts the target is one-lined with no
  `.tmp`/UUID; it does not pin a Node error code. Collision messages require
  exit 2, no unknown-option/ENOENT, and the expected flag name(s) rather than
  one exact sentence, while empty path pins
  `--index requires a file path`.
- **Label convention:** index bullets follow the design/D5 template
  `- <kind>: [<escaped basename>](<encoded relative URL>)` with the existing
  Markdown escaping style (`#`/`!`/brackets/HTML escaped, line breaks collapsed
  to spaces, literal `[truncated]` outside escaped text, 200 code points).
  If implementation chooses different label escaping, reconcile with the
  approved design before editing assertions.
- **Deferred / out of scope in Red:** `README.md`, `llms.txt`,
  `docs/AGENT-SNIPPET.md` and public positioning refresh remain S12; S6 label
  alignment and history revision remain S6; no new fixture files or runtime
  dependencies were added; no host matrix rows are required for S5 per design.
- **No source/docs edits:** only the three new test files and this Red record
  are committed; `.tmp/s5-red.json` is gitignored local evidence.

## Implementer Red-test corrections (2026-12-20, S5.2)

Two Red assertions contradicted the approved D5/design 4.5 contract and were
corrected minimally during S5.2, with the implementation unchanged:

1. `test/cli-index.test.ts` `keeps machine stdout pure ...`: the `--ci markdown
   --ci-out summary.md --index ci-out-index.md` expectation was
   `No file artifacts were written before this index.`, but design 4.5 and the
   other S5 Red tests (full run and encoding tests) require requested
   `--ci-out` files written before the index to appear as
   `- ci-markdown: [summary.md](summary.md)`. Corrected the expected index body
   to list that already-written CI artifact; no files/order changed.
2. `test/cli-index.test.ts` `keeps report, PDF, email, history and CI bytes
   identical with and without index`: the byte-identity loop used
   `names.slice(2)`, which included `run.json`, while the immediately following
   assertions require the indexed manifest to equal the plain manifest with
   only the additive `index` artifact entry. A manifest cannot be both
   byte-identical and carry the additive entry. Limited the byte-identity loop
   to `names.slice(2, -1)` so the manifest checks remain exact and intentional.

No other S5 Red assertion was changed; all Red failures are preserved as the
acceptance contract.
