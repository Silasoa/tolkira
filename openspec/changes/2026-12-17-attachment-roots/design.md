# Design — explicit Playwright attachment roots (B-058)

## 1. Context

The Playwright adapter resolves an attachment `path` at parse time
(`src/input/playwright.ts`):

- a non-local URL scheme, UNC or device path is rejected before any filesystem
  call;
- a relative path is tried against the input file's directory first, then
  `process.cwd()`;
- an absolute path is tried as given;
- each candidate is `lstat`-checked (leaf symlinks and non-regular entries are
  skipped), `realpath`-resolved, checked against
  `context.roots.some((root) => isContained(root, target))`, then opened and
  read through the opened descriptor with the existing size caps.

`context.roots` is built once in `parsePlaywrightJson` from `[inputDir,
process.cwd()]`, each `realpath`-or-`resolve`d. The public input is therefore
trusted only for the path string, while the allowed read set is every regular
file under either process-derived root. That is the B-058 trust mismatch: a
report from an untrusted source chooses the file, and the roots are broad
enough to include unrelated files.

The same resolver is used for earlier-attempt retry evidence (`readRetryEvidence`
→ `resolveAttachmentPath`), so any root restriction must cover both final
attachment reads and retry evidence. Final-attempt skips already have a mature
surface: `skippedAttachments` summed by the loader, normalized entries with
reasons (`outside`, `missing`, `unreadable`, `not-regular`, `non-local`), the
HTML run/scenario notices, the CLI stderr count warning and the manifest
`warnings.skippedAttachments` count. Schema version 2 (summary), version 1
(manifest/capabilities) and 1/2 (history) do not carry a path or a skipped
field beyond that.

The file APIs are path-based (`src/index.ts`). `generateReport`,
`renderReport` and `summarizeReport` resolve inputs once, then load through
`src/run.ts` → `loadRun` → `loadResolvedInputs` (`src/input/load.ts`) →
`parsePlaywrightJson`. `CucumberHtmlStream` receives envelopes and never reads
files. `BaselineRenderOptions` is the existing shared options type for the
three file APIs, and `GenerateReportOptions` extends it; `RenderReportOptions`
is the shared type including the stream. The compat shim
(`src/compat/cucumber-html-reporter.ts`) calls `generateReport`; a Playwright
JSON passed through `jsonFile` reaches the Playwright adapter even though the
shim's documented input is legacy JSON.

## 2. Decision summary

| Question | Decision |
| --- | --- |
| Option names | CLI `--attachment-root <dir>` (repeatable); API and compat `attachmentRoots?: string[]`. |
| Default (option absent) | Allowed roots stay exactly `[realpath(inputDir), realpath(cwd)]`; valid inputs and all outputs are unchanged. |
| Option present | Supplied roots replace the default roots (not additive). Any match allows the read; `[]` in the API/compat allows no path attachment. |
| Root validation | Each root must be a non-empty string resolving through `realpath` to an existing directory. Actions (`--help`, `--version`, `--capabilities`) return before root validation; only the run-options branch validates, with CLI invalid/empty values exiting 2 right after `planOptions`, before conflict/logo checks, input content reads or writes; API/compat reject before reading input content. Every emitted invalid root value uses `oneLine(value)`. |
| Containment | Existing resolution (non-local rejected first, relative tries inputDir then cwd as lexically normalised `path.resolve` candidates, absolute as given in OS order), leaf `lstat`/regular check and `realpath`, then `isContained(realRoot, realTarget)` for at least one allowed root on the real target of the candidate read. Symlink leaf is skipped as not regular even if its target is inside a root; a symlinked configured root resolves to its target; relative `..` is applied lexically before symlinks while absolute `..` follows OS order; sibling prefix is not containment. |
| Out-of-root / unreadable | Skip, never read, never a generation error. Count once in the existing `skippedAttachments`; existing reasons and precedence (`unreadable` > `outside` > `not-regular` > `missing`); existing HTML notices and CLI count warning; missing/non-regular/non-local unchanged. Caps still fail with the existing errors. |
| HTML report | No new markup, CSS, catalog keys or client bytes. Existing run-level count and per-scenario `name - reason` entries show configured-root skips with reason `outside the allowed roots`. Configured root paths never render or persist. |
| Summary JSON | Schema 2 unchanged; no new field; skipped attachments excluded from `attachments` counts/bytes exactly as today; no root path. |
| Manifest | Schema 1 unchanged; keys/order unchanged; existing `warnings.skippedAttachments` reflects the skip count; no root path. |
| History | Schema 1/2 unchanged; aggregate fields unchanged; skipped attachments excluded from attachment totals; no root path or skipped count; configuration never stored. |
| Capabilities | Schema 1 document stays byte-identical and under 4,096 bytes; `--attachment-root` is not enumerated (like other modifiers). `--help` and docs document it. |
| Compat shim | Accepts `attachmentRoots?: string[]` in `CucumberHtmlReporterOptions`, adds it to handled options (no ignored-option warning), validates fail-closed at the top of `run()` before input resolution or sidecar planning and forwards to `generateReport`. Invalid value rejects; it is never warned-and-ignored or silently reset to default roots. |
| B-078 | Stays a separate follow-up; its trigger is fired by B-058 and is recorded as active in `docs/BACKLOG.md`; no logo code change here. |

## 3. Option surface

### 3.1 CLI

- Add `--attachment-root` as a repeatable string option in `src/cli/args.ts`.
  `parseArgs` supplies the array; `--capabilities` still rejects any other
  option, so `--attachment-root` with `--capabilities` exits 2 with the existing
  capabilities message.
- Actions (`--help`, `--version`, `--capabilities`) return from `planOptions`
  and `planCli` before any root validation. Roots are validated only in the
  run-options branch: in `planCli`, right after `planOptions` returns run
  options, validate every supplied root before the conflict checks
  (`pathConflicts`, `outputOverwritesInput`, `conflictsWithInputs`) and before
  `readLogo`; no input content is read and no output is written:
  - empty value: exit 2 with `--attachment-root requires a directory path`;
  - missing path, non-directory, or `realpath` failure: exit 2 with
    `Invalid --attachment-root "<oneLine(value)>". Use an existing directory.`
    (names the flag; the emitted value uses `oneLine(value)` from `src/text.ts`,
    no temporary file);
  - relative values resolve from `process.cwd()`, then `realpath`; absolute
    values resolve through `realpath`; a symlink to a directory is accepted and
    its real target is stored;
  - duplicates are allowed and deduplicated in first-seen order; at least one
    root remains;
  - every root value emitted in a CLI, API, compat or shared-helper error
    message MUST be passed through `oneLine(value)`.
- The plan stores the validated absolute real roots as `attachmentRoots?:
  string[]` (absent when the flag was not given; never an empty array from the
  CLI). `executePlan` passes them to `generateReportFromResolved` as an
  `attachmentRoots` option key only when present, and to
  `summarizeRunFromResolved(resolved, baseline?, attachmentRoots?)` as the
  third argument only when present, so default calls stay deep-equal in
  existing mocks.
- The flag is valid with every output surface (`--out`, `--pdf`, `--email`,
  `--json`, `--ci`, `--ci-out`, `--history`, `--manifest`) because all three
  load inputs, and with any input format; it does not itself satisfy the
  at-least-one-output rule and requires no `--out`.
- Usage text gains one line for `--attachment-root`; `--version` and
  `--capabilities` bytes stay unchanged. The two pinned usage rows in
  `test/cli-equivalence.test.ts` — its test "returns the pinned bytes and exit
  codes for --help, --version, --capabilities and bare usage": the `['--help']`
  stdout row and the bare-usage `[]` stderr row — are the only existing
  expectations updated, only for the new line; all other help/usage tests and
  the `--version`/`--capabilities` rows stay unchanged. No default output
  changes.

### 3.2 File APIs

- Add `attachmentRoots?: string[]` to `BaselineRenderOptions` in
  `src/options.ts`. It is inherited by `GenerateReportOptions`, so
  `generateReport`, `renderReport` and `summarizeReport` accept it.
- Do not add it to `RenderReportOptions`; `CucumberHtmlStream` accepts only
  `RenderReportOptions` and continues to read no files. A compile-time
  `@ts-expect-error` test pins that a fresh object literal with
  `attachmentRoots` is rejected; because TypeScript is structural, a typed
  variable carrying extra `attachmentRoots` remains assignable and the stream
  ignores it (documented limit, no runtime effect).
- Keep every root export signature `inputs: string | string[]`. No new public
  export. The option field is emitted in `dist/options.d.ts`; `dist/index.d.ts`
  remains byte-identical because it only re-exports the type. Compat
  declarations gain the field in `dist/compat/options.d.ts` (and the generated
  type bundle). The helper lives in the existing `src/path-identity.ts`, not a
  new `src/attachment-roots.ts` module (which would add a new
  `dist/attachment-roots.d.ts` entry): the package tarball file set and entry
  count stay unchanged.
- Runtime validation for `attachmentRoots` (in the shared helper, called before
  input resolution in each path-based API):
  - `undefined` = absent, use defaults;
  - otherwise it must be an array of non-empty strings, each resolving through
    `realpath` to an existing directory; otherwise reject with a clear error
    naming `attachmentRoots` before reading any input content (the API writes
    no files); every invalid root value emitted in the error message uses
    `oneLine(value)` from `src/text.ts`;
  - `[]` is valid and explicitly allows no path attachment (distinct from
    `undefined`; never check `length > 0` to choose defaults);
  - duplicates deduplicate; order is preserved.
- `generateReport`, `renderReport` and `summarizeReport` call the shared
  validator before `resolveInputFiles` so no input content is read first.
  `renderReport` and `summarizeReport` currently drop non-baseline options when
  delegating to their resolved entry points; they must pass the normalized
  roots through (`options.attachmentRoots` for generate/render;
  `summarizeReportFromResolved(resolved, baseline?, attachmentRoots?)` for
  summarize). `generateReport` does the same.
- Internal seam: existing `src/path-identity.ts` (Node `fs/promises`, `path`
  and existing `oneLine` from `src/text.ts`; no new module or dependency) owns
  normalisation/validation and returns `string[] | undefined` of real
  directory paths. `loadRun(resolved, baseline?, attachmentRoots?)` passes
  normalized roots into `loadResolvedInputs(resolved, attachmentRoots)`; the
  loader forwards them to `parsePlaywrightJson` as `allowedRoots` (absent =
  compute defaults). Explicit internal signature:
  `summarizeRunFromResolved(resolved, baseline?, attachmentRoots?)` (and
  `summarizeReportFromResolved(resolved, baseline?, attachmentRoots?)`).
  `generateReportFromResolved`/`renderReportFromResolved` pass the normalized
  `options.attachmentRoots` to `loadRun`. The CLI passes its already validated
  roots on the resolved path so it does not re-validate; `executePlan` adds the
  `attachmentRoots` option key or third argument only when present. The
  adapter uses exactly the provided array (including `[]`). No filesystem call
  is added to default attachment reads beyond the existing root resolution,
  and `isContained` stays lexical and zero-I/O.

### 3.3 Compatibility shim

- Add optional `attachmentRoots?: string[]` to
  `CucumberHtmlReporterOptions` and to `HANDLED_OPTIONS`.
- Run the same shared validator at the top of compat `run()`, before
  `outputOverwritesInput`, `resolveInputs` and `planSidecar`, so no input
  content is read first; invalid shape/entry rejects (the callback receives the
  error), is never pushed as a warning, never falls back to default roots, and
  every emitted invalid value uses `oneLine(value)`. Valid values are forwarded
  as the normalised real root paths to `generateReport(inputs, { title,
  metadata, attachmentRoots })`, where `generateReport` re-validates them
  idempotently before its own input resolution; when absent the call stays
  `{ title, metadata }`.
- `docs/COMPATIBILITY.md` gains the `attachmentRoots` row in its Mapping table
  and a reasoned exception to its "option set is frozen" sentence (a
  fail-closed security bound for Playwright input via `jsonFile`, not general
  shim feature growth).
- When absent, warnings and report/sidecar bytes are exactly as today. Legacy
  JSON has no path attachments, so a valid `attachmentRoots` changes no legacy
  output byte; a Playwright JSON loaded via `jsonFile` is bounded. The shim's
  `jsonDir` legacy path keeps its existing sidecar rules; no new sidecar keys.

## 4. Containment semantics

The rule is the same for final attachments and earlier-attempt retry evidence:

1. **Candidate resolution** stays as today. Reject `^[a-z][a-z0-9+.-]+:`,
   `\\` and `//` before any filesystem access (URL scheme, UNC, device). A
   relative path yields lexically normalised candidates
   `[path.resolve(inputDir, file), path.resolve(cwd, file)]`, so `..` is
   collapsed before `lstat`/`realpath` (existing behaviour kept for default
   byte identity); an absolute path yields `[file]` as spelled, so `realpath`
   applies `..` in OS order including after a symlink.
2. **Leaf check** stays as today: `lstat`; a missing entry is `missing`, a
   symlink leaf or non-regular entry is `not-regular`, and `realpath` failure
   is `unreadable`. The file is opened, sized and read through that descriptor
   with the existing caps; a symlink swap after `realpath` is not a new claim
   of this change.
3. **Allowed roots**:
   - option absent: `[realpath(inputDir), realpath(cwd)]`, existing fallback
     to `resolve` when `realpath` fails (unchanged);
   - option present: exactly the validated, realpath-resolved roots, in the
     given order; the implicit input directory and working directory are not
     appended; a root that disappears after validation cannot authorize a
     target and never triggers a fallback to the defaults.
4. **Containment check**: `isContained(root, realTarget)` for at least one
   allowed root, on the real target of the candidate actually lstat/realpath'ed
   and read, against the real roots (path-segment boundary, so
   `/assets-other/file` is not inside `/assets`). Relative candidates are
   lexically normalised by `path.resolve` before `lstat`/`realpath`, so a
   relative `..` after a symlink component is applied lexically and that
   normalised candidate is the path read, with containment checked on its real
   target. Absolute candidates keep their spelling and follow OS `realpath`
   order, including a `..` after a symlink. A target that stays inside the root
   is allowed, one that escapes is `outside`. A symlinked parent that resolves
   inside a root is allowed; one resolving outside is `outside`. A configured
   root that is itself a symlink is resolved to its target directory. A file
   equal to a root cannot occur because a root is a directory and the target
   must be a regular file. Non-local forms are rejected at step 1 even if their
   spelling would resolve under a root.
5. **Shared configuration**: the same normalized roots apply to every input in
   a run. Non-Playwright formats have no path attachments and are unchanged;
   inline Playwright bodies are never governed by roots and stay embedded.

The `--attachment-root` option bounds only attachment reads. It does not
restrict which report input files, logo, baseline, history or outputs are
read/written, and it does not change source URI shortening or Playwright
error-text path scrubbing (`[inputDir, cwd]` remain those scrubbing inputs).

## 5. Skip, warning and error behavior

- An out-of-root path attachment is skipped without reading the file. It
  counts once in `skippedAttachments` and records the existing reason
  `outside`; an unreadable existing target inside a root is `unreadable`; a
  missing candidate is `missing`; a symlink leaf, directory or device is
  `not-regular`; a non-local path is `non-local`. The existing classification
  precedence (`unreadable` > `outside` > `not-regular` > `missing`) and
  one-count-per-attachment rule are unchanged.
- No individual out-of-root or unreadable attachment makes generation fail.
  A 50 MB per-attachment or 100 MB total attachment cap (or retry-evidence
  budget read) still fails with its existing error and no partial report, as
  today; roots never turn a cap breach into a skip.
- Earlier-attempt retry evidence uses the same roots and is omitted without
  diagnostics or a `skippedAttachments` increase when outside (existing rule);
  final attachments still spend the budget first and keep the 10 MB reserve.
- HTML: existing run-level count notice and per-scenario notice with up to
  three sanitized `name - reason` entries (reason localized text `outside the
  allowed roots`); print and static forms unchanged; no root path is shown.
- CLI: the existing count-only stderr warning (`tolkira: warning: ...`) appears
  for report/PDF generation when the count is positive; summary-only runs keep
  their existing no-stderr-warning behavior while the count still reaches the
  manifest. Exit code stays 0 for generated outputs even with skipped
  attachments; invalid root configuration is the only new exit-2 error.
- Summary-only path: `--json`/`--ci`/`--email` already exclude skipped
  attachments; with explicit roots the same skip occurs and no new field or
  warning is added.

## 6. Surface reflection

| Surface | Effect of `--attachment-root` / `attachmentRoots` |
| --- | --- |
| HTML report | Only through the existing skip count/notice when an attachment is skipped. No markup/CSS/catalog/client change; no root path; when all read attachments lie in both root sets (explicit and default), report bytes equal the default-roots run; otherwise only the embedded attachment set and existing skip notices differ. |
| Summary JSON (`--json`, API) | Schema 2, same keys/order, no root or skipped field. Attachments that are actually skipped are excluded from `attachments` counts/bytes as before. |
| Manifest | Schema 1, same keys/order; `warnings.skippedAttachments` equals the run count; artifacts list unchanged; no root path. |
| History | Schema 1/2 and fields unchanged; only embedded final attachments count in totals; configuration and skips are never stored. |
| Email / CI | Derived from the unchanged summary; skipped attachments stay out; no root path or new field. |
| Capabilities | Schema 1 JSON byte-identical and under 4,096 bytes; the new flag is a modifier, not a limit/default/output, and is not added (consistent with `--static`). A future additive schema can add modifiers. |
| Help / docs | Usage line and the named docs document `--attachment-root`, the default vs explicit-roots rule, skip behavior and limits. |
| Errors | Root-validation errors name the option and emit every invalid value through `oneLine(value)` in CLI, API, compat and helper messages; attachment skip diagnostics keep sanitized names and reasons; no configured root path enters rendered artifacts; producer-written text keeps existing B-068 rules. |

## 7. Public declaration and package shape

- `inputs` stays `string | string[]` on `generateReport`, `renderReport` and
  `summarizeReport`; the root `dist/index.d.ts` stays byte-identical.
- `BaselineRenderOptions` (and inherited `GenerateReportOptions`) gains the
  optional `attachmentRoots?: string[]` in `dist/options.d.ts`; compat
  declarations gain it on `CucumberHtmlReporterOptions`. No new root export,
  no new package export condition and no dependency. The shared validator lives
  in existing `src/path-identity.ts`, so no new declaration is added and the
  tarball file set/entry count stays identical.
- `CucumberHtmlStream` keeps `RenderReportOptions` and does not declare
  `attachmentRoots`; it takes envelopes and reads no files. Fresh object
  literals with the excess property are rejected; structural typing allows a
  typed variable with extra properties, which the stream ignores (see §3.2).

## 8. B-078 decision

B-078 ("the 2 MB logo cap is a pre-`stat` check and `readFile` is unbounded")
has its trigger fired because B-058's untrusted-input work starts. It does
**not** belong in this change:

- It is a different trust boundary and code path: `--logo`/`readLogo` in
  `src/cli/logo.ts`, an operator-supplied option, with no shared code or data
  flow with Playwright attachment reads. Playwright path roots cannot influence
  logo reads.
- B-058 is already a coherent multi-surface change (CLI, API, compat, loader,
  adapter, docs, host rows). B-078 brings its own open-handle/bounded-read fix
  and FIFO/device/growth/swap fixtures; bundling would make both harder to
  review and violate one change per coherent issue.
- B-078 is not in the user-approved 0.8 package (B-058, B-056, B-072). Adding
  it would expand approved scope.
- It is not silently dropped: the implementation records in `docs/BACKLOG.md`
  that the trigger fired with B-058 and queues B-078 as a separate active
  follow-up OpenSpec change (with its own approval and TDD), without touching
  `src/cli/logo.ts` in this change.

## 9. Architecture and data flow

```text
CLI argv --attachment-root (repeatable)
  -> planCli: actions (--help/--version/--capabilities) return before root validation; run-options branch validates/normalizes roots right after planOptions, before conflict checks/readLogo (existing dirs, realpath) -> CliPlan.attachmentRoots
  -> executePlan: pass roots to generateReportFromResolved options / summarizeRunFromResolved third arg only when present
  -> loadRun(resolved, baseline?, attachmentRoots?) -> loadResolvedInputs(resolved, attachmentRoots)
  -> parsePlaywrightJson(..., { allowedRoots })
  -> resolveAttachmentPath: candidates -> lstat/realpath -> isContained against allowed roots
  -> read through handle + existing caps -> envelopes -> same report/summary pipeline

API generateReport/renderReport/summarizeReport
  -> validate/normalize attachmentRoots before resolveInputFiles
  -> same resolved/loadRun/loader path (normalized roots on resolved call)

Compat generate({ attachmentRoots })
  -> run() top: validate fail-closed before output checks, resolveInputs and planSidecar
  -> generateReport(inputs, { ..., attachmentRoots: normalisedRoots }) re-validates idempotently
```

- Existing `src/path-identity.ts` owns validation and real directory resolution
  (Node `fs/promises`, `path` plus existing `oneLine` from `src/text.ts`; no
  new runtime dependency or source module, so no new declaration/tarball
  entry). Every root value emitted in CLI, API, compat or helper error messages
  uses `oneLine(value)`. CLI and API call the helper once (CLI right after
  `planOptions` before conflict checks/`readLogo`; API before
  `resolveInputFiles`). Compat validates at the top of `run()` before
  `resolveInputs`/`planSidecar`, forwards the normalised roots to
  `generateReport`, and `generateReport` re-validates those already-resolved
  directory paths idempotently before its input resolution. The adapter
  receives normalized absolute roots and never re-derives defaults when an
  array is supplied (including `[]`). Explicit internal signature:
  `summarizeRunFromResolved(resolved, baseline?, attachmentRoots?)`;
  `executePlan` omits the option key/third argument when absent so default
  calls stay deep-equal in existing mocks.
- No capability, summary, manifest, history, report, emoji/catalog, logo or
  output-path module changes. No ADR change: ADR 0006 already requires
  rejecting paths outside allowed roots and keeping attachments inline; this
  change makes those roots configurable, without adding split assets or a new
  output mode. ADR 0002 (single package/ESM) and the dependency policy stay
  unchanged.

## 10. Acceptance criteria

- **AC1 — Default unchanged.** Without `--attachment-root`/`attachmentRoots`,
  allowed roots remain the input file's directory and `process.cwd()`. Existing
  Playwright tests pass unmodified; report, summary, CI, email, history and
  manifest bytes for existing valid inputs are unchanged; `--help` gains only
  the documented option line (updating only the two pinned usage rows named in
  §3.1).
- **AC2 — CLI option and validation.** `--attachment-root <dir>` is repeatable
  and accepted with every output surface. Invalid values (empty, missing,
  non-directory, unresolvable) exit 2 right after `planOptions` returns run options
  (actions return earlier) and
  before conflict/logo checks, name the flag with emitted values one-lined,
  write nothing and do not parse input content; valid relative, absolute and
  symlinked-directory roots resolve through `realpath`; multiple roots form a
  union.
- **AC3 — API option and declaration.** `generateReport`, `renderReport` and
  `summarizeReport` accept `attachmentRoots?: string[]`; runtime rejects
  invalid values (with emitted values one-lined) before reading input; `[]`
  denies all path attachments. `CucumberHtmlStream`'s `RenderReportOptions`
  does not declare `attachmentRoots` (fresh literals reject; structurally typed
  variables are ignored). All `inputs: string | string[]` signatures stay; no
  new public export; root `dist/index.d.ts` is byte-identical.
- **AC4 — Replacement, not addition.** With explicit roots, a readable file
  under the input folder or cwd but outside every configured root is skipped
  and never embedded; a readable file under a configured root but outside
  input folder/cwd is embedded; multiple roots allow files under any root.
- **AC5 — Containment semantics.** Path-segment containment rejects sibling
  prefixes; relative candidates are lexically normalised by `path.resolve`
  before `lstat`/`realpath`, so the normalised candidate is read and
  containment checks its real target, while absolute candidates follow OS
  resolution order including `..` after a symlink; `..` escaping and `..`
  staying inside follow that resolution; parent symlinks are followed and
  checked; leaf symlinks are skipped as not regular even when pointing inside;
  configured symlink roots resolve to their target; non-local URL/UNC/device
  paths are rejected before filesystem access even when they spell under a root.
- **AC6 — Skip behavior and caps.** Out-of-root, missing, unreadable,
  non-regular and non-local final attachments are skipped once with their
  existing reasons and precedence, are not read, never fail generation and sum
  across inputs. Over-cap attachments still fail with the existing errors and
  no partial report.
- **AC7 — Retry evidence bounded.** Earlier-attempt evidence uses the same
  configured roots (inside root still eligible under the existing budget and
  single-input rules; outside root omitted without increasing
  `skippedAttachments` or diagnostics).
- **AC8 — Surfaces unchanged, count reflected.** HTML uses the existing
  notices and entries with reason `outside the allowed roots`; configured root
  paths never appear in HTML, summary, manifest, history, email or CI. Summary
  schema stays 2, manifest schema 1 (with `warnings.skippedAttachments`), history
  schema 1/2 unchanged; capabilities schema 1 output is byte-identical.
- **AC9 — Compat fail-closed.** `attachmentRoots` on compat options is handled
  (no ignored-option warning), validated at the top of `run()` before
  output/input resolution or sidecar planning so no input content is read
  first, forwarded to `generateReport`, bounded for a Playwright JSON via
  `jsonFile` (including `[]` deny-all), leaves legacy output bytes unchanged
  when absent or valid, and rejects invalid values with emitted values
  one-lined instead of warning and falling back to default roots.
- **AC10 — Docs and hosts.** Docs (`SECURITY.md`, `docs/PLAYWRIGHT-JSON.md`,
  `docs/AGENT-INTERFACE.md`, `docs/LIMITATIONS.md`, `docs/ARCHITECTURE.md`,
  `docs/COMPATIBILITY.md`, README/docs index as applicable) describe default vs
  explicit roots and the skip/surface rules and remove the "not part of current
  behaviour" claims; `docs/COMPATIBILITY.md` adds the `attachmentRoots` row to
  its Mapping option table and a reasoned exception to its "option set is
  frozen" sentence.
  DROP-IN rows 1 (Seed-Test compat) and 3 (Playwright movies-app) run on the
  built package and record host, pin and result. No report-shell/PDF/email
  row is required for this change; the next release reruns the full matrix.
- **AC11 — B-078 recorded, not bundled.** `src/cli/logo.ts` and logo tests are
  untouched; `docs/BACKLOG.md` records that B-058 fired B-078's trigger and
  keeps B-078 as a separate active follow-up.
- **AC12 — Gate and reviews.** `npm run hygiene` and `npm run check` are green;
  `npm run test:e2e` is not required because no report markup/CSS/client asset
  changes (if any report file changes, the browser gate is required). SCR, CR,
  DAR and SEC review pass; no archive/tag/version bump/publish without user
  approval.

## 11. Test plan

New test files only, except the two pinned usage rows named in §3.1 in
`test/cli-equivalence.test.ts`:

1. `test/attachment-roots.test.ts` — shared validation/normalisation in
   `src/path-identity.ts`: absent vs `[]` vs values; arrays/strings/empty
   entries; missing/file/symlink-dir roots; duplicates; relative/absolute
   resolution; one-lined invalid root values; API option acceptance on all
   three file APIs; compile-time stream rejection of fresh literals (and the
   documented structural-typing limit); public declaration and no-new-export
   pins.
2. `test/playwright-attachment-roots.test.ts` — adapter matrix: default roots
   unchanged; replacement; relative/absolute; `..` escape/stay; relative `..`
   lexically normalised by `path.resolve` proving that normalised candidate is
   read and containment checks its real target; absolute `..` after a symlink
   following OS order; sibling prefix; parent symlink in/out; leaf symlink;
   symlinked root; non-local; multiple roots; multiple inputs; skip
   count/reason/precedence; no read of outside file; caps still error; inline
   bodies unaffected; retry evidence inside and outside roots without skip
   diagnostics.
3. `test/cli-attachment-roots.test.ts` — repeatable flag, relative roots,
   help line, invalid values exit 2 right after `planOptions` returns run options (actions return earlier) and
   before conflict/logo checks, with values one-lined and before
   reading/writing, pre-existing output untouched, every output surface,
   default bytes equal to no-flag run, explicit-root report notice and no root
   path, existing report/PDF count-only warning, summary/manifest/CI/email/
   history shape, manifest `warnings.skippedAttachments`, capabilities bytes
   unchanged, `--capabilities` + `--attachment-root` exits 2.
4. `test/compat-attachment-roots.test.ts` — handled no-warning, forwarding for
   Playwright via `jsonFile` (including `[]` deny-all), invalid fail-closed
   (array/entry/missing) at the top of `run()` before input content is read and
   with values one-lined, legacy JSON output bytes unchanged, callback error
   path, existing ignored-option warnings unchanged without the option.

Regression suites run unmodified (except the two pinned usage rows in
`cli-equivalence` named in §3.1): `playwright`, `playwright-retry-evidence`,
`playwright-source-line`, `attachment`, `attachment-diagnostics`, `inputs`,
`input-detect`, `cli-plan`, `cli-plan-options`, `cli-plan-paths`,
`cli-execute`, `cli-edge`, `cli-equivalence`, `cli-artifacts`, `cli-history`,
`cli-baseline`, `cli-email`, `cli-ci`, `cli-pdf`, `cli-static`, `cli-locale`,
`capabilities`, `compat`, `compat-sidecar`, `compat-attachments`, render
characterization/golden suites, `i18n-catalog`.

## 12. Hard parts and risks

- **Replacement must be visible.** Adding roots to the existing defaults would
  not bound anything. A test with a file under `inputDir` outside the
  configured root must skip it (`outside`) and must not appear in the HTML.
  `undefined` (defaults) and `[]` (deny all) must stay distinct; never use
  `length > 0` to choose defaults.
- **Default byte identity.** The new field must not flow into `renderOptions`,
  summary, manifest or history, and no render/locale file changes. Validate
  default bytes against the existing suites and byte pins.
- **Skip classification order.** Existing tests pin reason precedence and the
  one-count rule; root rejection is an additional `outside` branch after the
  existing lstat/realpath checks, not a reordering. Keep missing/unreadable
  behavior intact.
- **Symlink policy split.** Leaf symlinks stay refused (`not-regular`), while
  an explicitly configured root symlink resolves to its target directory;
  parent symlinks are followed and then target-checked. Document and pin both.
- **Dot-dot differs by spelling.** Relative candidates are lexically
  normalised by `path.resolve` before `lstat`/`realpath` (keep existing
  resolver behaviour for default byte identity); absolute candidates keep their
  spelling and follow OS order including after a symlink. Tests pin the
  lexically normalised candidate as the read target and its containment check.
- **Non-local rejection before roots.** URL schemes, UNC and device paths are
  rejected before filesystem access regardless of roots; do not let a
  configured root turn one into a read attempt.
- **CLI validation vs API/compat fail-closed.** CLI invalid roots are usage
  errors (2) right after `planOptions` returns run options (actions return earlier), before conflict
  checks, `outputOverwritesInput` and `readLogo`; API roots are validated
  before `resolveInputFiles`; compat validates at the top of `run()` before
  output checks, `resolveInputs` and `planSidecar`; all emitted invalid root
  values are one-lined; compat must never downgrade a bad root to a warning
  (which would silently restore the broad defaults).
- **Read caps and TOCTOU.** Preserve the handle-based read and 50/100 MB
  errors, the 10 MB retry budget and single-input earlier-image rule. The
  existing documented limit (a swap after classification is not claimed
  closed) stays documented; this change does not add a lock or a dependency.
- **Docs truth.** `SECURITY.md`, `docs/PLAYWRIGHT-JSON.md` and README/
  LIMITATIONS currently say the option is not part of behaviour; they must be
  updated when the option exists, without claiming untrusted text redaction
  (B-068 stays open) or logo hardening (B-078). `docs/COMPATIBILITY.md` needs
  the Mapping table row and a reasoned exception to its frozen-option
  sentence.
- **DROP-IN rows.** The compat shim and Playwright adapter are touched, so
  rows 1 and 3 must run and be recorded; report/PDF/email rows are not touched
  by this change, and the next release still reruns the full matrix.

## 13. Estimate

TDD-Red ≈ 2–3 h (four new test files across validation, adapter matrix, CLI,
compat and surface pins, plus the two pinned usage rows in `cli-equivalence`);
implementer ≈ 2–3 h (root helper added to existing `src/path-identity.ts`,
options/run/loader/adapter threading, CLI flag/validation, compat);
docs/backlog/host rows ≈ 1–1.5 h; review/fixer ≈ 1–1.5 h. About 6–9 h total,
two workers, no new dependency. Diff direction: source ≈ +150/−20; new tests;
spec deltas; docs ≈ 30–50 lines. Root `dist/index.d.ts`, package file set and
tarball entry count unchanged (no new source module).

## 14. Decisions and approval questions

Recorded coordinator decisions (small, reversible unless noted):

1. Option names: `--attachment-root` repeatable; API/compat `attachmentRoots`.
2. Explicit roots replace default roots; `[]` means deny-all.
3. Skip-and-count for out-of-root/unreadable attachments; invalid roots are
   usage/rejection errors; caps still fail as before.
4. Report shows existing notices/reasons only and never root paths; summary,
   manifest, history and capabilities keep their schemas; capabilities bytes
   are unchanged.
5. Compat accepts and forwards the option fail-closed.
6. B-078 stays a separate, now-active follow-up.

Questions for the user's spec approval (proposed answers, awaiting user
confirmation; the lead's technical endorsement is not a user confirmation):

1. Proposed: exact names and API placement (`--attachment-root` repeatable;
   `attachmentRoots?: string[]` on `BaselineRenderOptions`/compat, not on
   `CucumberHtmlStream`; root `inputs` stays `string | string[]`). Please
   confirm or name an alternative.
2. Proposed: replacement semantics (explicit roots replace `[inputDir, cwd]`
   rather than adding to them) and API/compat `attachmentRoots: []` means
   "deny every path attachment" (CLI has no separate deny-all flag).
3. Proposed: skip-and-count policy for out-of-root/unreadable attachments (no
   hard-error mode), with invalid roots as the only new usage error.
4. Proposed: capabilities schema 1 stays byte-identical and the flag is
   documented only in `--help`/docs (not added to the capabilities JSON).
5. Proposed: B-078 stays a separate follow-up activated by this change, not
   bundled into B-058.

The lead's technical review endorsed these five answers as written; user
confirmation is still pending in task 1.1 before spec approval.

## 15. Stop conditions

- The default run's report, summary, CI, email, history, manifest or
  capabilities bytes change without the option → stop.
- An explicit root does not replace the defaults, or `[]` falls back to the
  defaults → stop.
- A readable file outside every allowed root is read or embedded → stop.
- A path resolved through `..` (relative lexically normalised or absolute
  OS-resolved), a sibling prefix, a parent symlink or a non-local spelling
  bypasses the root check → stop.
- An out-of-root shape is silently dropped from the skip count/notices or
  turned into a different failure → stop.
- A root path or configured list appears in HTML, summary, manifest, history,
  email, CI or capabilities → stop.
- `CucumberHtmlStream`'s option type (`RenderReportOptions`) declares
  `attachmentRoots`, or root `dist/index.d.ts` changes its
  `inputs: string | string[]` signatures → stop.
- Compat invalid roots are ignored with a warning or fall back to default
  roots → stop.
- `src/cli/logo.ts` or a B-078 logo change enters this diff → stop.
- Any new runtime dependency, model name in project files, or unreviewed
  schema change appears → stop.
