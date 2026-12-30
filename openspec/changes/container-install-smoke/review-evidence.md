# Blind Review Evidence — `container-install-smoke`

Change: `container-install-smoke` (GitHub issue #45, backlog `B-053`).
Review round: 2026-12-30 (coordinator-owned task 7.2 evidence).

## Review inputs

- Contract: `openspec/changes/container-install-smoke/{proposal.md,design.md,tasks.md,specs/release/spec.md,specs/test-infrastructure/spec.md}`
  plus `pir-dxr-evidence.md`.
- Implementation diff: `e46889e..ab0c063` (implementation `b32be81`, local
  smoke evidence `bced563`, docs/evidence `ab0c063`).
- Fixer: `f3bf3ee` (SCR blocker fixes; script/tests plus fixer evidence in
  `gate-evidence.md` section 6).
- Blind rule: reviewers received the contract/spec and the diff only, never the
  implementer's self-report; reviewers were read-only.
- Reviewer set: SCR, CR and DAR plus triggered SEC (Docker mounts, network
  isolation, pinned images, shell hygiene) and STR (structure/test health and
  pinned budgets). CMP was not triggered because no user-facing report feature
  changed; there is no report/UI/i18n/dependency change.

## SCR — Spec Compliance

Initial verdict: **FAIL**, 2 blockers:

1. The driver and `--fail-on failed` path were not exercised by tests.
2. Failure diagnostics and CLI exit codes were not covered by committed tests.

Fixer `f3bf3ee` (separate worker, not the implementer of record): added an
optional injected Docker runner and image list on
`runContainerSmoke(tarball, { docker, images })` with the default path keeping
the real Docker spawn and `PINNED_IMAGES`; exported `formatFailure` and
`main(argv, options)`; updated `scripts/container-smoke.d.mts`; added +9 tests
(30 total) exercising the fail-on shell script, driver orchestration across both
images, volume create/remove ordering and cleanup, summary-mismatch and failed
step diagnostics, tag-only rejection before Docker, and CLI exit codes 2/1
in-process and through a real spawn. The default real-Docker path stayed
unchanged and no assertions were removed or weakened.

Re-review verdict: **PASS**. `test/tooling/container-smoke.test.ts` is 30/30
green; regressions now fail assertions; the default real-Docker path was
re-verified on `f3bf3ee` (exit 0, both images; see `gate-evidence.md` section
7).

Non-blocking notes recorded:

- The workflow log prints no tarball digest, so evidence cites the same-commit
  local pack SHA-256 with a provenance note. Accepted as honest; a future
  workflow could print `sha256sum`.
- `release-workflow.test.ts` (845 lines) and `workflow-config.test.ts` (830
  lines) are over the 800-line soft advisory. Accepted; the 1,200-line hard
  limit is respected.
- Evidence docs (`docs/DROP-IN-VALIDATION.md`, `docs/BACKLOG.md`) are not
  covered by doc-contract tests. Accepted; `docs/CI.md`,
  `docs/LIMITATIONS.md`, `docs/ARCHITECTURE.md` and `CONTRIBUTING.md` are.

## CR — Code Review

Verdict: **PASS**, no blockers (independent second model per the blind-review
rule; the model name is not recorded per the project's model-agnostic rule).

Non-blocking notes and dispositions:

- No per-command `spawnSync` timeout: accepted; bounded by the CI job timeout
  (20/30 min) and manual Ctrl+C; candidate hardening when needed.
- Unguarded `realpathSync(process.argv[1])` matches the existing
  `scripts/package-check.mjs` entry-guard pattern: accepted.
- Windows `--mount` CSV source with a literal comma would break mount parsing:
  accepted; CI paths are fixed/trusted and local paths are trusted; comma/newline
  rejection is candidate hardening.
- Minor indirect tests were closed by fixer `f3bf3ee`.
- `scorecard-workflow.test.ts` compaction only removed blank lines: verified.

## DAR — Documentation & Agent-Readability

Verdict: **PASS**, no blockers.

Non-blocking notes were fixed cheaply in the handoff commit (wording only; no
doc-contract test changed):

- `docs/DROP-IN-VALIDATION.md` 105 entries attribution vs workflow log and
  `0 .map` enforcement: wording now attributes 105 entries to the workflow log
  and 0 `.map` to `verifyPackList`/`test/fixtures/build/parity.json`.
- `run 52842054063` naming: wording now names the successful `workflows` job
  while noting the CI run's overall failure was the pre-docs check jobs.
- `docs/CI.md` Windows local-run phrasing and pointer from `## GitHub Actions`:
  wording now states Docker Desktop alone does not run the POSIX syntax and
  requires WSL or another POSIX shell; the GitHub Actions section points to
  `Container install smoke`.
- `docs/LIMITATIONS.md` version-specific tarball name: changed to the checked
  package tarball.
- `CONTRIBUTING.md` sentence order: reordered to record the digest, smoke the
  tarball, run the container smoke and upload.

Verification after the wording edits:

```
npx vitest run test/tooling/container-smoke.test.ts \
  test/tooling/workflow-config.test.ts test/docs
```

Result: 17 files passed, 143 tests passed; the four documentation-contract
assertions pass unchanged.

## SEC — Security (triggered)

Verdict: **PASS**, no blockers.

Non-blocking notes accepted with reasons:

- Host path interpolated into the Docker `--mount` CSV: trusted CI/local paths;
  comma/newline rejection is candidate hardening.
- Failure output prints host paths and raw Docker stdout/stderr per design D4;
  no secrets are printed.
- Containers run as root with default capabilities per design: read-only binds,
  disposable volumes and no host env/socket.

## STR — Structure/Test-Health (triggered)

Verdict: **PASS**, no blockers.

Notes and dispositions:

- About 60 lines duplicate release-workflow invariants in
  `container-smoke.test.ts`: accepted; the suite is 1,196 lines (over 800 soft,
  <= 1,200 hard), trimming deferred.
- Doc-contract placement is acceptable per design D7.
- Driver failure diagnostics are now covered by fixer `f3bf3ee`.
- `release-workflow.test.ts` 845 lines over 800 soft: accepted, hard respected.

## Disposition and triggers

- All blockers were fixed by a separate fixer worker (`f3bf3ee`) and re-reviewed
  **PASS**; no blocker remains.
- Triggered SEC **PASS**, STR **PASS**; CMP not triggered (no user-facing report
  feature change); no report/UI/i18n/dependency change.
- No new `docs/BACKLOG.md` entries are needed (no deferred or rejected work).
- Final real-Docker re-verification on `f3bf3ee` is recorded in
  `gate-evidence.md` section 7; DAR wording edits were re-verified with the
  doc-contract and docs suites.
