# Tasks

Each task is a small vertical slice of at most about 2 hours. Implementation
starts after the user approves this change and runs as a TDD-Red worker then
the implementer; no production code is written during spec authoring.

## 1. Contract and pre-implementation checks

- [ ] 1.1 Run PIR + DXR over `proposal.md`, the four spec deltas, `design.md`
  and these tasks; fold blockers into the spec before any production code.
  Confirm the option names, replacement semantics, `[]` deny-all rule,
  skip-and-count policy, unchanged capabilities/schemas and the separate
  B-078 follow-up with the user.
- [ ] 1.2 Record the B-058 implementation trigger and the B-078 fired trigger
  in `docs/BACKLOG.md` (B-078 stays a separate active follow-up, no logo code
  in this change).

## 2. Red (TDD-Red worker)

- [ ] 2.1 Write `test/attachment-roots.test.ts`: shared validation/normalisation
  in `src/path-identity.ts` (absent vs `[]` vs values; non-array/non-string/empty
  entries; missing, file and symlinked-directory roots; relative/absolute
  resolution; duplicates; one-lined invalid root values in errors); option
  acceptance on `generateReport`, `renderReport`, `summarizeReport`;
  compile-time rejection on a fresh `CucumberHtmlStream` object literal and the
  documented structural-typing limit; root public declaration
  (`inputs: string | string[]`, no new export) pins.
- [ ] 2.2 Write `test/playwright-attachment-roots.test.ts`: default roots
  unchanged; explicit roots replace defaults; relative/absolute paths; `..`
  escape and inside-root; relative `..` lexically normalised by `path.resolve`,
  proving the normalised candidate is the one read and containment checks its
  real target; absolute `..` after a symlink following OS order;
  sibling-prefix containment; parent symlink in/out; leaf symlink; symlinked
  root; non-local schemes/UNC/device rejected before filesystem; multiple roots
  and multiple inputs; skip count/reason/precedence; outside file never read;
  caps still error; inline body unaffected; earlier retry evidence
  inside/outside roots with no skip diagnostics.
- [ ] 2.3 Write `test/cli-attachment-roots.test.ts`: repeatable
  `--attachment-root`, relative/absolute roots, union; invalid values exit 2
  with flag named, emitted value one-lined, right after `planOptions` returns
  run options (actions return earlier) and before conflict/logo checks, before
  input content is read and
  without touching an existing output; accepted with every output surface;
  default no-flag report/summary/CI/email/history/manifest bytes equal existing
  behavior; explicit roots show the existing report notice with reason `outside
  the allowed roots` and no configured root path, plus the existing count-only
  report/PDF warning; manifest `warnings.skippedAttachments`; summary schema
  2/manifest 1/history 1-2 unchanged; `--capabilities` bytes byte-identical;
  `--capabilities` + `--attachment-root` exits 2; help lists the flag.
- [ ] 2.4 Write `test/compat-attachment-roots.test.ts`: `attachmentRoots` is
  handled without an ignored-option warning; forwarded to `generateReport`
  (Playwright JSON via `jsonFile` inside/outside root, `[]` deny-all); invalid
  values reject fail-closed at the top of `run()` before input content is read,
  with emitted values one-lined, and write nothing; legacy JSON outputs
  unchanged; callback error path; existing ignored-option warnings unchanged
  when the option is absent.
- [ ] 2.5 Run the new tests in ROS (Red) scope and confirm they fail for the
  intended missing behaviour; confirm the existing Playwright, CLI, compat,
  capabilities, summary, manifest, history and report suites still pass with
  no production code change (apart from the two pinned usage rows in
  `test/cli-equivalence.test.ts` to be updated with the new usage line).

## 3. Implementation (Implementer)

- [ ] 3.1 Extend existing `src/path-identity.ts` (Node built-ins plus existing
  `oneLine` from `src/text.ts`; no new runtime dependency and no new source
  module, so no new declaration or tarball entry) owning root validation,
  real-path directory resolution, deduplication, one-lined error values and the
  absent/`[]` distinction; make its unit tests green.
- [ ] 3.2 Add `attachmentRoots?: string[]` to `BaselineRenderOptions` (not
  `RenderReportOptions`); validate at the start of `generateReport`,
  `renderReport` and `summarizeReport` before `resolveInputFiles` (before
  reading input content; emitted invalid values one-lined); pass normalized
  roots through `loadRun(resolved, baseline?, attachmentRoots?)`/
  `loadResolvedInputs` to `parsePlaywrightJson`'s `allowedRoots`, replacing
  defaults only when supplied (including `[]`); explicitly implement
  `summarizeRunFromResolved(resolved, baseline?, attachmentRoots?)` (and
  `summarizeReportFromResolved` forwarding it); keep leaf symlink refusal,
  parent symlink realpath, relative lexical `..`/absolute OS order,
  `isContained` and cap logic; make adapter/API containment tests green and keep
  root `index.d.ts` unchanged.
- [ ] 3.3 Add `--attachment-root` to `src/cli/args.ts`, usage in `src/cli.ts`,
  validation in `planCli` only in the run-options branch (actions
  `--help`/`--version`/`--capabilities` return before root validation), right
  after `planOptions` and before conflict checks, `outputOverwritesInput` and
  `readLogo` (emitted values one-lined) and thread the normalized roots through
  `executePlan` to
  `generateReportFromResolved` options and `summarizeRunFromResolved`'s third
  argument only when present so default calls stay deep-equal in existing
  mocks; update only the two pinned usage rows in
  `test/cli-equivalence.test.ts` (`['--help']` stdout and bare-usage `[]`
  stderr); keep exit codes, write order and default output bytes; make CLI
  tests and existing CLI suites green.
- [ ] 3.4 Add `attachmentRoots` to `CucumberHtmlReporterOptions` and
  `HANDLED_OPTIONS`, validate fail-closed at the top of compat `run()` before
  output checks/`resolveInputs`/`planSidecar` so no input content is read first
  (emitted values one-lined) and forward to `generateReport` (including `[]`);
  keep absent warning/output bytes unchanged; make compat tests green.
- [ ] 3.5 Verify all machine surfaces stay unchanged (summary schema 2,
  manifest schema 1 count only, history 1/2, capabilities byte-identical,
  no root path in any output, no new locale/CSS/markup/client bytes); run the
  pinned regression suites unmodified (except the two pinned usage rows named
  in 3.3).

## 4. Documentation and host validation

- [ ] 4.1 Update `SECURITY.md`, `docs/PLAYWRIGHT-JSON.md`,
  `docs/AGENT-INTERFACE.md`, `docs/LIMITATIONS.md`, `docs/ARCHITECTURE.md`,
  `docs/COMPATIBILITY.md`, `README.md` and `docs/README.md` as applicable:
  exact option names, default roots vs explicit roots, skip/warn/error rules,
  unchanged schemas and capabilities, compat option, and removal of the "not
  part of current behaviour" sentences. In `docs/COMPATIBILITY.md` add the
  `attachmentRoots` row to the Mapping option table and revise its "option set
  is frozen" sentence with a reasoned exception (a fail-closed security bound
  for Playwright path attachments loaded through `jsonFile`, not general shim
  feature growth); optionally mention the option in `llms.txt`. Add the release
  changelog line at release preparation (batched 0.8 package; no version bump
  in this change).
- [ ] 4.2 Run the required DROP-IN host rows on the built package: row 1
  (Seed-Test compat shim) and row 3 (Playwright movies-app), recording host,
  pin and result in `docs/DROP-IN-VALIDATION.md`; add a local explicit-root
  probe and record that default host bytes are unchanged. No report-shell,
  print/PDF or email row is required for this change; the next release reruns
  the full matrix.
- [ ] 4.3 Update `docs/BACKLOG.md` (B-058 status and B-078 fired trigger/next
  change) after implementation and review; note that B-078 is not implemented
  here.

## 5. Reviews and gate

- [ ] 5.1 Run independent blind reviews in parallel: SCR (spec compliance),
  CR (code), DAR (docs/agent readability) and SEC (attachments/trust model);
  include STR/PCA only if the diff changes structure or measured size beyond
  the stated declarations. Record findings; use a separate fixer for them and
  re-run the gate. Do not archive, close issues, tag or publish from a worker.
- [ ] 5.2 Run `npm run hygiene` and `npm run check` (typecheck, lint, dead-code,
  unit/coverage floor, build, format) green. Confirm root `dist/index.d.ts`,
  package file set/tarball entry count (helper in existing
  `src/path-identity.ts`), no new dependency, default report/summary/CI/email/
  history/manifest/capabilities bytes and the existing test files are unchanged
  except the two pinned usage rows in `test/cli-equivalence.test.ts`
  (`['--help']` stdout and bare-usage `[]` stderr). `npm run test:e2e` is not
  required unless a report file changes; if one changes, run the full browser
  gate.
- [ ] 5.3 After user approval of the implemented change, the coordinator
  syncs specs and archives the change; no version bump, tag, stage or publish
  without a separate per-version user approval.
