# Proposal

## Why

The opt-in PDF export launches Playwright Chromium with its default
`chromiumSandbox: false` (`--no-sandbox`) so root and container CI keeps
working. The accepted security boundary is therefore the report Content
Security Policy plus escaped attachment content, and `docs/PDF.md` tells users
to run untrusted attachments in a container or VM. Backlog item B-029,
"Chromium OS sandbox for PDF renders", records the gap: a host or container that
can run the Chromium OS sandbox has no way to opt in, and the accepted
`--no-sandbox` risk stays the only PDF path.

This change prepares the opt-in Chromium OS sandbox path for PDF export. It is
a spec-only OpenSpec change prepared after the 0.10.0 release for a possible
next 0.11.0 "PDF delivery controls" minor; the release decision is pending
maintainer approval. The default PDF path must stay exactly as it is: no silent
sandbox enable, no silent fallback in either direction (neither
sandboxed-to-unsandboxed on failure nor default-to-sandboxed), and no behavior
or byte change for existing users and root/container CI.

Tracking: no remote tracking issue exists yet for `pdf-os-sandbox`.
`docs/BACKLOG.md` row B-029 is the local intake record; the linked #13 is
closed provenance for the earlier PDF slices, not open issue work. A GitHub
tracking issue still needs one independent IR review before posting, per
`docs/agents/issue-tracker.md` and `docs/agents/review.md`.

## What Changes

- Add opt-in CLI flag `--pdf-sandbox` (boolean, off by default, requires
  `--pdf`) and API option `PdfOptions.chromiumSandbox?: boolean` (default
  `false`).
- When enabled, launch Chromium with the OS sandbox enabled
  (`chromiumSandbox: true`) and never fall back, retry or silently relaunch
  without the sandbox. When the sandboxed launch fails (for example as root, or
  on a host/container without the required sandbox privileges), fail clearly:
  API rejects with sandbox and host-requirement guidance, the CLI exits 1 naming
  the PDF path with the guidance on stderr, keeps an already written report,
  skips later outputs and stdout, and leaves no partial PDF.
- When the flag/option is absent or `false`, keep the current Chromium launch,
  print options, PDF bytes and every other output unchanged (no new launch key,
  no behavior change). The option changes only the launch mode; it composes
  unchanged with `--pdf-header`, `--pdf-page-numbers`, `--pdf-format`,
  `--pdf-timeout`, `--title`, `--locale`, `--out`, `--email`, `--json`, `--ci`/
  `--ci-out`, `--history`, `--manifest`, `--index`, `--static`, the other
  existing options and every landed 0.11.0 sibling option (paper dimensions,
  custom footer, tagged PDF as landed, plus the CLI-only PDF size-warning
  post-write behavior), which it preserves and never drops.
- Keep `--capabilities` schema 1 byte-identical and do not enumerate
  `--pdf-sandbox` there (a modifier, like `--pdf-header` and
  `--pdf-page-numbers`); `--capabilities --pdf-sandbox` exits 2. List the flag in
  `--help`.
- Document the security model and host limits: the default remains unsandboxed
  with the CSP plus escaped-attachment boundary and container/VM advice for
  untrusted attachments; the opt-in path adds the Chromium OS sandbox as
  defense-in-depth, has no silent fallback, root lacks sandbox privileges and
  fails clearly, containers need a non-root user with Linux sandbox support
  (for example unprivileged user namespaces and a runtime policy that allows
  them; SUID-helper wording stays provisional until the Linux proof), and
  Windows/macOS use their OS sandbox. Update every canonical current-doc
  surface touched by PDF delivery/security claims (mandatory, not
  check-if-stale): `README.md`, `llms.txt`, `docs/README.md`,
  `docs/AGENT-SNIPPET.md`, `docs/PDF.md`, `docs/AGENT-INTERFACE.md` (including
  the `renderPdf` option table), `docs/CI.md` (PDF flags and write order),
  `docs/COMPATIBILITY.md` (PDF flags and limit summary, preserving landed
  sibling paper/footer/tagged claims), `docs/LIMITATIONS.md`,
  `docs/PRODUCT.md`, `docs/ARCHITECTURE.md`, `DESIGN.md`, `docs/BACKLOG.md`,
  `docs/DROP-IN-VALIDATION.md`, `docs/adr/0007-optional-pdf-engine.md`,
  `GLOSSARY.md` (stale-list/term check only; update only if a PDF/sandbox term
  is defined), `SECURITY.md` and a `docs/CHANGELOG.md` `[Unreleased]` bullet
  consistent with siblings; note packaged docs, and exclude historical
  CHANGELOG sections and `docs/research/**` from current-state checks.
- Verify the option without launching a browser in the default suite (mocked
  launch-config and no-fallback tests, CLI plan/forwarding/error-order tests,
  unchanged default PDF smoke), and prove the sandbox is active with a recorded
  non-root Linux host/container run plus a root or sandbox-restricted negative
  control where reproducible. Record Windows/macOS behavior and run the
  required PDF DROP-IN host row impact check; a written exception is permitted
  only for a red host with explicit maintainer approval.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `pdf-export`: ADDED `Opt in to the Chromium OS sandbox for PDF` for launch
  mapping, no fallback and failure contract, and `Keep sandbox composition and
  security claims` for option composition, offline/escaping invariants and
  documented security claims; MODIFIED `Keep the PDF A4 and header-free` and
  `Keep the PDF API small` for the opt-in sandbox option and unchanged
  defaults.
- `cli-api`: ADDED `Add the PDF sandbox option` for flag validation, plan and
  forwarding, help, capabilities stability and composition; MODIFIED
  `Expose renderPdf` and `Keep default outputs and opt-in boundaries`.
- `test-infrastructure`: ADDED `Verify the opt-in Chromium sandbox for PDF`,
  `Prove the opt-in sandbox on Linux and record DROP-IN evidence` and `Keep
  sandbox-off surfaces unchanged and re-pin only measured surfaces` for the
  unit/CLI/e2e matrix, non-root Linux proof, negative control, DROP-IN rows and
  guarded parity/pin rules.

## Impact

- **Product surfaces:** CLI `--pdf-sandbox`, API `PdfOptions.chromiumSandbox`,
  `--help`/bare usage text and PDF launch behavior. No report HTML, CSS,
  client script, catalog/i18n key, JSON summary, CI, email, history, manifest,
  index, locale or summary schema change. No new runtime or dev dependency and
  no new dist, tarball or package entry; enumerated new test files are
  permitted and `playwright-core` peer range and lockfile stay unchanged.
- **Default behavior:** without the flag/option, Chromium launch, print options,
  PDF bytes and all other outputs stay equal to the measured pre-change
  baseline; `--capabilities` stays schema-1 byte-identical. With the flag on,
  report/email/JSON/CI/history/manifest/index/stdout and PDF archive content
  stay equivalent to the same run without the flag; only the launch mode
  changes.
- **Byte/parity impact (intentional, measured):** `dist/pdf.d.ts` gains
  `chromiumSandbox?: boolean`, so the declaration manifest hash changes; the
  new help line changes both the `--help` and bare usage pins (re-pinned to the
  same measured bytes/SHA in `test/cli/cli-equivalence.test.ts`);
  `dist/cli.js`/`dist/index.js` bundle sizes change within the existing bundle
  rule. Public declaration hashes, report hashes, declaration/dist/tarball
  counts and capabilities are expected to stay equal to the measured baseline;
  re-pin only measured surfaces in one guarded parity update. Canonical
  0.11.0 implementation/archive order is `pdf-paper-size` -> `pdf-footer-text`
  -> `pdf-size-warning` -> `pdf-os-sandbox` -> `tagged-pdf` ->
  `email-default-wrap`, never concurrent; shared files have one writer at a
  time. Rebase MODIFIED requirement blocks, docs/help text and parity pins on
  already-landed siblings before implementation and before archive, preserving
  every landed sibling option/status and docs/backlog resolution; never archive
  a delta that drops a landed sibling option. Measure the baseline at
  implementation start, never copy it from this spec.
- **Verification:** `npm run hygiene`, `npm run check`, `npm run test:e2e`
  (default PDF smoke unchanged; gated sandbox e2e skips non-Chromium
  projects), `npm run package:check`, mocked sandbox unit/CLI/e2e tests, a
  recorded non-root Linux sandbox proof with negative control where
  reproducible, Windows/macOS behavior notes, and the required PDF host rows in
  `docs/DROP-IN-VALIDATION.md` (a written exception only for a red host with
  explicit maintainer approval).
- **Process:** planning contract only until maintainer approval and PIR/DXR
  review. One implementer per change, TDD-Red then implementer; reviews SCR, CR,
  DAR and triggered SEC/PCA/CMP (plus STR per repo practice); a separate fixer
  resolves blockers. Never run parity/report-pin-changing changes concurrently
  with siblings. Version bump, release, tag, stage, publish or archive require
  explicit separate approval; pre-archive sibling rebase is required (never
  archive dropping a landed sibling option).

## Out of Scope (Non-goals)

- No default change to sandboxed PDF, no automatic sandbox enable or host
  probing, and no silent fallback in either direction (no
  sandboxed-to-unsandboxed fallback on failure and no default-to-sandboxed
  auto-enable).
- No custom seccomp, user-namespace or container-runtime tooling, no SUID
  sandbox-helper installation/provisioning or documentation as available before
  Linux proof, no browser path/channel option, and no container image changes.
- No attachment policy, CSP, escaping, inline data-URI or offline/network
  behavior change; untrusted attachments still belong in a container or VM.
- No non-PDF Chromium launches or browser-test sandbox behavior, and no PDF
  tagged/accessibility, size cap, custom paper or custom footer implementation;
  those belong to sibling changes and their landed options/statuses are
  preserved at rebase.
- No new locale, catalog key, capabilities schema bump, `--capabilities` field,
  runtime/dev dependency, dist/tarball/package entry or refactor; enumerated
  test files are permitted. No release, version, tag, stage, publish or
  archive decision in this change.
