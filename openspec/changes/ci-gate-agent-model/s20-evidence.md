# S20-A implementer evidence — release asset attestation workflow job

Date: 2026-12-23
Scope: task 21.4 implementation slice (S20-A) of `ci-gate-agent-model`
(meta-issue #38): release workflow `attest` job, token scopes, publish
ordering, workflow scanner approval, Scorecard test split and release docs.
Red commit: `b33c6c8556baf782897e4332956dcd0ee542270c` (`b33c6c8`;
`red-run-s20a.md`).

Status: S20-A implementation, tests and docs are committed together with this
record. Task 21.4 is **not yet ticked**; tasks 21.1-21.5, the S20-B
version/changelog/pins work, the S20-C five-row host matrix/pre-release audit,
live attestation verification and GitHub immutable-release enablement remain
pending. No tag, stage, publish, release, GitHub API call or repository-setting
change was made by this worker.

## Upstream verification (re-checked 2026-12-23)

Read from the official upstream repository on 2026-12-23:

- `GET https://api.github.com/repos/actions/attest/git/ref/tags/v4.2.2`
  returned
  `{"ref":"refs/tags/v4.2.2","object":{"sha":"1e69f48acb82d1966a394da916b4c1698aa569d6","type":"commit"}}`.
  The workflow pin is
  `actions/attest@1e69f48acb82d1966a394da916b4c1698aa569d6 # v4.2.2`.
- `action.yml` at that commit declares output `bundle-path` ("The path to the
  file containing the attestation bundle."), inputs `subject-path` and
  `sbom-path` (plus predicate inputs), and `runs.using: node24`.
- `src/main.ts` at that commit sets `bundle-path` to `attestation.json` inside
  `fs.mkdtemp(...)` under `RUNNER_TEMP`, a unique runner temp directory per
  invocation, and writes the bundle file there. It also requires the
  `id-token` permission (`ACTIONS_ID_TOKEN_REQUEST_URL`).
- `src/attest.ts` at that commit performs storage-record creation
  (`createStorageRecord`) only inside
  `if (subjects.length === 1 && opts.pushToRegistry)`, with the comment that
  the record requires the `artifact-metadata:write` permission; the README
  likewise describes `artifact-metadata` as necessary to create the artifact
  storage record. With the default `push-to-registry: false` and file-subject
  provenance attestations, that path does not run. Therefore the workflow
  grants only `id-token: write` and `attestations: write`, and does not grant
  `artifact-metadata: write`.
- Pins already used in the repository and kept:
  - `actions/download-artifact@9000827ccba6bdab643e8b6fd33ac0654aef8333 # v8.0.2`
  - `actions/upload-artifact@cf430e030ddbb5b0abf93d22962f4752f3646cd9 # v7.0.2`

## Implementation summary

- **`.github/workflows/release.yml`**: added a separate non-build `attest` job
  after `package` with `needs: package`, `runs-on: ubuntu-latest`,
  `timeout-minutes: 10`, no `continue-on-error` and no lint suppression.
  Job permissions are exactly `contents: read`, `id-token: write` and
  `attestations: write`; the workflow grants no `artifact-metadata: write` and
  only this job has `attestations: write`. Job env reads
  `needs.package.outputs.version` and `needs.package.outputs.sha256`. Steps:
  1. Two pinned `actions/download-artifact` steps download same-run
     `tolkira-release` and `tolkira-sbom` artifacts (`name` and `path` inputs
     only, into `/tmp/attest/tolkira-release` and `/tmp/attest/tolkira-sbom`).
  2. A shell step verifies the tarball against the `package` job digest with
     `echo "$TOLKIRA_SHA256  tolkira-$TOLKIRA_VERSION.tgz" | sha256sum -c -`.
  3. Two pinned `actions/attest` steps (ids `attest-tarball` and `attest-sbom`)
     pass only `subject-path` for the tarball
     (`/tmp/attest/tolkira-release/tolkira-${{ needs.package.outputs.version }}.tgz`)
     and CycloneDX SBOM (`/tmp/attest/tolkira-sbom/tolkira-sbom.cdx.json`), no
     `sbom-path` or predicate inputs, for per-asset provenance.
  4. A shell step receives both `steps.<id>.outputs.bundle-path` values through
     step-level `env` (`TARBALL_BUNDLE`/`SBOM_BUNDLE`) and copies them to
     `/tmp/attest/tolkira-$TOLKIRA_VERSION.tgz.sigstore.json` and
     `/tmp/attest/tolkira-sbom.cdx.json.sigstore.json` (the env indirection
     avoids template injection in `run:` without suppressions).
  5. Pinned `actions/upload-artifact` uploads both deterministic bundles as
     `tolkira-provenance` with `if-no-files-found: error`, `retention-days: 14`
     and no `if:` condition.
  The job has no checkout, `npm ci`, build, pack, package check, smoke, SBOM
  generation, secrets, `NPM_TOKEN` or release step. `publish` now has
  `needs: [package, attest]`; its existing permissions (`contents: read`,
  `id-token: write`), `NPM_TOKEN`-only secret use and package/publish
  boundaries are unchanged, and `package` remains `contents: read` only.
- **`test/workflow-config-helpers.ts`**: `isApprovedWrite` approves
  `id-token: write` and `attestations: write` for `release.yml` job `attest`
  only when the job has a pinned `actions/attest` step. `artifact-metadata`
  and all other writes remain rejected, including inside the pinned `attest`
  job; existing release `publish`, CodeQL `analyze` and Scorecard approvals
  are preserved. Moved shared test workflow file helpers (`readText`,
  `splitLines`, `workflowsDir`, `workflowSources`, `requireWorkflow`) here so
  both workflow test files use one implementation.
- **Tests**: all Red tests are green without weakening or deletion.
  - `test/release-workflow.test.ts` (28 tests): 8 attest-job tests and 2
    boundary tests from Red plus the existing suite; the pre-S20 publish
    `needs` assertion was intentionally updated to `['package', 'attest']`.
  - `test/workflow-config.test.ts` (95 tests): shared scanner/CI/release
    tests; 7 Red attestation scope tests plus 1 added supporting test
    (`rejects attestation writes in release publish even with a pinned
    actions/attest step`).
  - `test/scorecard-workflow.test.ts` (25 tests): the full OpenSSF Scorecard
    suite folded out of `workflow-config.test.ts` per the S11 split trigger
    (push `main` + `workflow_dispatch` only, no weekly cron/schedule,
    top-level/job permissions including job-scoped `id-token: write`,
    verified `ossf/scorecard-action` pin/version, `publish_results: true`,
    no secrets, concurrency/timeout and SARIF upload). Its id-token scope
    assertion was intentionally updated to expect `release.yml#attest`,
    `release.yml#publish` and `scorecard.yml#analysis`, with release
    id-token jobs `['attest', 'publish']` and publish permissions unchanged.
- **Docs**: updated `CONTRIBUTING.md` (attest job, publish ordering, manual
  GitHub Release asset attachment including both `.sigstore.json` bundles, no
  workflow-created release, online/offline `gh attestation verify`, immutable
  release asset-before-publish note, Scorecard Signed-Releases gradual),
  `SECURITY.md` (attest token scopes with no `artifact-metadata`, non-build
  job boundary, publish ordering, verification and immutable-release status),
  `docs/ARCHITECTURE.md` (job/token-scope/ordering contract and test split)
  and `docs/BACKLOG.md` (B-073 / attestation wording, honest pending
  immutable-release state). `docs/CHANGELOG.md`, version metadata, parity
  fixtures and `tasks.md` ticks were not edited.

## Verification

- Targeted: `npx vitest run test/release-workflow.test.ts
  test/workflow-config.test.ts test/scorecard-workflow.test.ts` — 3 files,
  148 passed (28 + 95 + 25).
- `npm run check`: green — i18n check 24 passed; typecheck; oxlint; knip (no
  unused exports; 2 pre-existing configuration hints); format check; build
  (`dist/cli.js` 492.73 kB, `dist/index.js` 418.92 kB, compat 18.70 kB,
  unchanged by this workflow/docs-only change); coverage suite 191 test files,
  4,026 passed, 64 skipped; statements 96.5%, branches 91.77%, functions
  97.34%, lines 97.56%.
- `npm run format:check` (standalone and inside `npm run check`): green.
- `npm run hygiene`: green at commit time.
- `npx openspec validate ci-gate-agent-model --strict`: valid.
- Local workflow linters: actionlint, zizmor and shellcheck are not installed
  on this Windows host and there is no `lint:workflows` npm script; the CI
  `workflows` job (actionlint 1.7.12 / zizmor 1.33.1) remains the authoritative
  check for the new job and permissions.
- `npm run test:e2e`: skipped for S20-A — the change touches only workflow
  YAML, tests and docs, with no report shell, markup, CSS, client or asset
  change.
- `npm run package:check`: not run in S20-A (no package-visible change); the
  packed 0.9.0 tarball is checked in S20-B/S20-C.

## Pending (not done in S20-A)

- **S20-B:** bump version to `0.9.0` in package metadata/lockfile, write
  `docs/CHANGELOG.md` `[0.9.0]`, update README/release links, declaration and
  bundle parity re-baselines, snippet/docs pins and the release notes.
- **S20-C:** full five-row `docs/DROP-IN-VALIDATION.md` matrix on the packed
  0.9.0 tarball, pre-release audit (`git log` identities, secret scan, `gh
  secret list`, `npm view maintainers`, screenshot/release-note hygiene),
  `npm run package:check`, `npm run test:e2e` and final MKT/security sign-off.
- **Task status:** 21.1-21.5 remain unticked; task 21.4 awaits independent
  review and coordinator/lead completion; task 21.5 live verification happens
  only after explicit per-version approval of `v0.9.0`.
- **Immutable releases:** still not enabled (`enabled: false`,
  `enforced_by_owner: false` on 2026-12-22); no API calls were made. The
  user-approved 2026-12-22 enablement is to be executed and read back by the
  coordinator only after release-workflow asset-before-publish ordering
  verification; it applies only to new releases.
- **Reviews:** SCR, CR, DAR, STR and SEC independent reviews of this slice
  have not been recorded here; the coordinator runs them blind on the diff.
