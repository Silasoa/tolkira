# Proposal

## Why

`docs/BACKLOG.md` B-058 (Security, P2; local backlog row, no remote GitHub
issue exists yet): a Playwright JSON report controls an attachment `path`, and
Tolkira embeds any regular file whose OS-resolved target sits under the input
file's folder or `process.cwd()`. Both roots come from the process, never from
report data, but a report input from a shared artifact, fork PR or other
untrusted source can name any file a runner can read under either tree (for
example a sibling configuration or credential file), and Tolkira will inline
it into the HTML. The 0.6.1 docs state this consequence and defer the fix to
B-058 (`SECURITY.md`, `docs/PLAYWRIGHT-JSON.md`). The audit rates it P1.

The trigger has fired: 0.8 is the approved package (B-058, B-056, B-072) and
B-058 is first. This change adds an explicit, opt-in attachment root allowlist
so a caller can bound which files a Playwright path attachment may read. It is
a 0.8 additive feature, never a silent patch change: without the option the
documented default roots and every valid input's outputs stay unchanged.

## What Changes

- Add repeatable CLI option `--attachment-root <dir>` and API/compat option
  `attachmentRoots?: string[]`.
- Each supplied root must be an existing directory; roots are resolved through
  the OS and replace the default roots for Playwright path attachments. When
  the option is absent, the default roots stay the input file's directory and
  `process.cwd()`.
- A Playwright path attachment (final attempt and earlier-attempt retry
  evidence) is read only when its OS-resolved regular, non-symlink target is
  contained inside at least one allowed root. Out-of-root, missing, unreadable,
  non-regular and non-local attachments are skipped, never read and never a
  generation error; they keep the existing skip count, reasons, HTML notices
  and CLI stderr count.
- Keep the public root API input signatures `string | string[]`. The optional
  option lives on the existing file-API options type, not on the stream, and
  the root `dist/index.d.ts` stays unchanged.
- Keep every machine schema and surface unchanged: summary JSON schema 2,
  manifest schema 1 (its existing `warnings.skippedAttachments` count reflects
  the skips), history schema 1/2, capabilities schema 1 byte-identical, email
  and CI derived from the unchanged summary. No surface embeds a configured
  root path.
- Compat shim accepts `attachmentRoots` on `CucumberHtmlReporterOptions`,
  validates it with the shared root validator at the top of its run path before
  any input content is read, and forwards it to `generateReport`; invalid values
  fail closed instead of being warned and ignored. `docs/COMPATIBILITY.md`
  documents the option as a reasoned security exception to the shim's frozen
  option set.

Out of scope, deliberately:

- B-078 (logo 2 MB cap pre-`stat`, unbounded `readFile`) stays a separate
  follow-up. Its trigger fires when B-058 starts, but it is a different trust
  boundary (`--logo` / `src/cli/logo.ts`, not report-input attachments), shares
  no code with this path, is not in the approved 0.8 package, and bundling it
  would mix two unrelated file-reading fixes in one change. The implementation
  records the fired trigger in `docs/BACKLOG.md` as an active separate
  follow-up; `src/cli/logo.ts` is untouched.
- No change to the default roots or any documented default output for valid
  inputs; no change to the 50 MB per-attachment, 100 MB total-attachment or
  10 MB retry-evidence limits; no change to caps or their error messages.
- No change to skip-reason vocabulary, precedence or locale catalogs; no new
  report markup, CSS, client bundle or browser requirement.
- No change to report input loading, logo, baseline, history or output path
  validation (B-065/B-089), source URI shortening, or error-text path scrubbing;
  roots govern attachment reads only.
- No hard-error mode for individual out-of-root attachments; the skip-and-count
  policy stays consistent with the existing trust model.
- No new runtime dependency, public root export, version bump, tag, stage or
  publish; no split-assets mode (ADR 0006 unchanged).

## Capabilities

### Modified Capabilities

- `cli-api`: CLI flag, file-API option, validation, unchanged schemas and
  capabilities.
- `input-formats`: Playwright allowed-root containment, skip behavior and retry
  evidence.
- `report-rendering`: existing skipped-attachment notice reflects configured
  roots without root disclosure or markup change.
- `compatibility`: compat shim accepts and forwards `attachmentRoots`,
  fail-closed on invalid values.

## Impact

- Sources: existing `src/path-identity.ts` (gains the shared validation and
  normalisation helper; no new source module), `src/options.ts`, `src/run.ts`,
  `src/input/load.ts`, `src/input/playwright.ts`, `src/cli/args.ts`,
  `src/cli/plan.ts`, `src/cli/execute.ts`, `src/cli.ts` (usage),
  `src/compat/options.ts`, `src/compat/cucumber-html-reporter.ts`.
  Untouched by design: `src/capabilities.ts`, `src/summary.ts`,
  `src/artifacts.ts`, `src/history.ts`, `src/attachment.ts`, `src/cli/logo.ts`,
  `src/i18n/**`, `src/render/**`, output path policy.
- Declarations: `dist/options.d.ts` and compat declarations gain the optional
  field; `dist/index.d.ts` stays byte-identical with `inputs: string | string[]`;
  no new package export; because the helper extends existing
  `src/path-identity.ts` no new declaration is emitted and the tarball file set
  and entry count stay unchanged.
- Tests: new unit/CLI/compat/Playwright root tests; existing Playwright, CLI,
  compat, capabilities, summary, manifest, history and report suites stay
  unmodified and green except the two pinned usage rows in
  `test/cli-equivalence.test.ts` (the `['--help']` stdout row and the bare-usage
  `[]` stderr row), which are updated only for the new usage line.
- Host rows: input-adapter and compatibility-shim change, so DROP-IN rows 1
  (Seed-Test compat shim) and 3 (Playwright movies-app) run on the built
  package before merge/release and record host, pin and result. No report
  shell/print/PDF/email change; the next release still reruns the full matrix.
- No new runtime dependency; no model names; one change at a time; no
  production code before user approval of this contract.
