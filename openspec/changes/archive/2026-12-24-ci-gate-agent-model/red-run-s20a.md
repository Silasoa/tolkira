# TDD-Red record — S20-A release asset attestation workflow job

Date: 2026-12-23
Scope: task 21.4 of `ci-gate-agent-model` (meta-issue #38), S20/D11 release
attestation contract only (workflow `attest` job, token scopes, publish
ordering, workflow scanner approval).

No production code, `.github/workflows` file, workflow helper, docs, design,
tasks or existing test assertion was changed in this Red slice. Only failing
acceptance/edge tests and this record were added:

- `test/release-workflow.test.ts` — new `release attest job` suite (8 tests)
  and `release publish and package boundaries with attestation` suite (2
  tests). Covers job graph/needs/runner/timeout/no-continue-on-error, exact
  permissions, no `artifact-metadata`, same-run `tolkira-release`/`tolkira-sbom`
  downloads with pinned action and no cross-run keys, tarball digest check
  against `needs.package.outputs.sha256` with `sha256sum -c -` before attest,
  two pinned `actions/attest` steps with `subject-path` only and no `sbom-path`
  predicate mode, `bundle-path` copy to deterministic
  `tolkira-<version>.tgz.sigstore.json` and
  `tolkira-sbom.cdx.json.sigstore.json` files, `tolkira-provenance` upload
  (`if-no-files-found: error`, 14-day retention, pinned upload action, no
  `if:` skip), no checkout/build/npm/publish/release/secrets/legacy wrapper,
  no attest-job suppression, reasoned release suppressions, `publish` needs
  `[package, attest]` with only `NPM_TOKEN`/`contents: read`/`id-token: write`,
  and `package` staying `contents: read` only.
- `test/workflow-config.test.ts` — new `release attestation workflow scope`
  suite (7 tests). Covers positive pinned release `attest` approval for
  `id-token`/`attestations`; rejection of either write outside the pinned
  release `attest` job (wrong file, wrong job including `package`/`publish`/
  Scorecard analysis, missing/commented/hidden/unpinned/legacy action,
  `attestations: write` in publish or Scorecard); rejection of
  `artifact-metadata: write` even in the pinned `attest` job and in publish;
  rejection of extra writes (`contents`, `actions`, `packages`,
  `security-events`) in the pinned `attest` job; acceptance of existing
  release publish, CodeQL and Scorecard approvals; and a repository-wide scan
  that `attestations: write` appears only in `release.yml#attest`,
  `artifact-metadata: write` nowhere, and `id-token: write` only in
  `release.yml#attest`, `release.yml#publish` and `scorecard.yml#analysis`.

## Upstream verification (re-checked 2026-12-23)

- `gh api repos/actions/attest/git/ref/tags/v4.2.2 --jq '.object'` returned
  `{"sha":"1e69f48acb82d1966a394da916b4c1698aa569d6","type":"commit",...}`.
  The workflow pin contract is
  `uses: actions/attest@1e69f48acb82d1966a394da916b4c1698aa569d6 # v4.2.2`.
- `action.yml` at that commit declares output `bundle-path` ("The path to the
  file containing the attestation bundle"), inputs `subject-path` and
  `sbom-path` (plus predicate inputs), and `runs.using: node24`. `README.md` at
  that commit notes attestations are collected in a unique runner temp path per
  invocation, so copy each step's `bundle-path` output separately.
- The upstream README permissions sample lists `artifact-metadata: write`
  alongside `id-token: write`/`attestations: write`, but the lead-verified
  upstream source confirms `artifact-metadata: write` is only needed for
  registry storage records (`push-to-registry`). File-subject SLSA provenance
  attestations need only `id-token: write` and `attestations: write`; do not
  add `artifact-metadata: write`.
- Download pin already used in the repository:
  `actions/download-artifact@9000827ccba6bdab643e8b6fd33ac0654aef8333 # v8.0.2`.
  Upload action pin already used in the repository:
  `actions/upload-artifact@cf430e030ddbb5b0abf93d22962f4752f3646cd9 # v7.0.2`;
  the new upload test requires a 40-hex pin with a version comment (not a
  specific version), while download and `actions/attest` pins are exact.

## Command and result

Targeted Red run on Windows host, Node v26.15.1, after `oxfmt`:

```text
npx vitest run test/release-workflow.test.ts test/workflow-config.test.ts \
  --reporter=json --outputFile=.tmp/s20a-red.json
```

Result: 2 files (22 suites), 147 tests: **12 failed**, 135 passed, 0 skipped.
New tests: 17 total (10 in `release-workflow.test.ts`, 7 in
`workflow-config.test.ts`), of which **12 failed**, 5 passed; all 130 existing
tests stayed green.

| File | Failed | Passed | Total |
| --- | ---: | ---: | ---: |
| `test/release-workflow.test.ts` | 8 | 20 | 28 |
| `test/workflow-config.test.ts` | 4 | 115 | 119 |

Other checks on this Red tree: `npx tsc --noEmit`,
`npx oxlint --type-aware --max-warnings=0 test/release-workflow.test.ts
test/workflow-config.test.ts`, `npx oxfmt --check` on both test files, and
`npm run format:check` are clean; `npm run hygiene` was run before the Red
commit.

## Failing tests (expected vs actual)

### Release workflow (7 missing-job failures + 1 publish-needs failure)

Expected: `.github/workflows/release.yml` declares the new `attest` job after
`package` with only `actions/download-artifact`, `actions/attest` and
`actions/upload-artifact` steps, and `publish` needs both `package` and
`attest`.

Actual: no `attest` job exists, and `publish` still needs only `package`.

| # | Test | Failure |
| --- | --- | --- |
| 1 | `release attest job > is a separate non-build job that waits on package` | `Error: release workflow has no attest job` |
| 2 | `release attest job > grants only contents read, id-token write and attestations write` | `Error: release workflow has no attest job` |
| 3 | `release attest job > downloads same-run release and SBOM artifacts and verifies the tarball digest` | `Error: release workflow has no attest job` |
| 4 | `release attest job > attests the tarball and CycloneDX SBOM with two pinned actions/attest steps` | `Error: release workflow has no attest job` |
| 5 | `release attest job > copies both bundle-path outputs to deterministic files and uploads tolkira-provenance` | `Error: release workflow has no attest job` |
| 6 | `release attest job > runs no checkout, build, publish, secret or release step` | `Error: release workflow has no attest job` |
| 7 | `release attest job > uses no lint suppression in the attest job` | `Error: release workflow has no attest job` |
| 8 | `release publish and package boundaries with attestation > makes publish wait on both package and attest with no extra tokens` | `AssertionError: expected [ 'package' ] to deeply equal [ 'attest', 'package' ]` |

Passing new guards in this file (2): `keeps any release workflow zizmor
suppression reasoned` (current release workflow suppressions already carry
`-- <reason>`) and `keeps package contents-read only without attestation
permissions` (package job remains `contents: read`).

### Workflow scanner approval (4 failures)

Expected: the scanner approves `id-token: write` and `attestations: write`
only for the release `attest` job with pinned `actions/attest` steps, rejects
`artifact-metadata: write` and any extra write even in that job, and the real
repository assigns `attestations: write` only to `release.yml#attest`.

Actual: `isApprovedWrite` has no release `attest` approval, so the positive
fixture's two writes are both rejected; the extra-write and metadata fixtures
also produce three `permission-write` violations instead of one; the
repository has no `attestations: write` scope yet.

| # | Test | Failure |
| --- | --- | --- |
| 9 | `release attestation workflow scope > accepts a release attest job with pinned actions/attest for id-token and attestations writes` | `AssertionError: expected [ { …(4) }, { …(4) } ] to deeply equal []` (both `id-token: write` and `attestations: write` rejected) |
| 10 | `release attestation workflow scope > rejects artifact-metadata write even in the pinned release attest job` | `AssertionError: expected [ …(3) ] to deeply equal [ Array(1) ]` (all three writes rejected instead of only `artifact-metadata`) |
| 11 | `release attestation workflow scope > rejects extra write permissions in the pinned release attest job` | `AssertionError: contents: write: expected [ …(3) ] to deeply equal [ Array(1) ]` (`id-token` and `attestations` also rejected) |
| 12 | `release attestation workflow scope > assigns attestations write only to the repository release attest job` | `AssertionError: expected [] to deeply equal [ 'release.yml#attest' ]` |

Passing new scanner guards in this file (3): rejection of writes outside the
pinned release `attest` job, rejection when the pinned `actions/attest` step
is missing/commented/hidden/unpinned/legacy, and existing release publish,
CodeQL and Scorecard approvals. These pass before implementation because the
current scanner rejects every write; they pin that the new approval is narrow
and do not weaken existing rejection tests.

## Intentional existing-test updates for the implementer

Two Red-tree existing tests encode the pre-S20 contract and will fail once the
workflow and scanner change; they were not edited in Red:

- `test/release-workflow.test.ts` > `release publish job > starts only after
  the package job` asserts `needsOf(publish)` is `['package']`; update to
  `['attest', 'package']` (new contract).
- `test/workflow-config.test.ts` > `OpenSSF Scorecard workflow > grants
  id-token write only to the Scorecard job and leaves the release publish scope
  unchanged` asserts the exact `id-token: write` scope list without the attest
  job and `releaseIdTokenJobs` is `['publish']`; fold/update this suite into
  `test/scorecard-workflow.test.ts` per the S11 trigger and reflect
  `release.yml#attest`.

No other existing assertion conflicts with the new contract.

## Notes and contract ambiguities

- **`artifact-metadata: write` decision:** the spec text allows it only if
  upstream-verified required; the upstream check and the S20-A task instruction
  say it is not required for file subjects and must not be added. Tests treat
  it as a `permission-write` violation even inside the pinned release `attest`
  job. If upstream later requires it, the contract and tests must be updated
  first (no silent fallback or suppression).
- **Copy indirection:** `hasBundleCopy` accepts either a direct
  `${{ steps.<id>.outputs.bundle-path }}` reference inside a `cp` command or an
  `env:` indirection (`NAME: ${{ steps.<id>.outputs.bundle-path }}` followed by
  `$NAME`/`${NAME}`), so the implementer can avoid zizmor template-injection
  findings without weakening the copy check.
- **Deterministic names:** action inputs (`subject-path`, upload `path`) must
  use a GitHub expression for the version (`versionedExpression`, e.g.
  `${{ needs.package.outputs.version }}` or `${{ env.TOLKIRA_VERSION }}`);
  shell copy commands may use either an expression or a shell variable. The
  job must reference `needs.package.outputs.version` and
  `needs.package.outputs.sha256`.
- **`actions/attest` inputs:** tests require each attest step's `with` keys to
  be exactly `['subject-path']` (no `sbom-path`, predicate, token or summary
  inputs), matching the per-asset provenance contract.
- **Upload guard:** the `tolkira-provenance` upload step is required to have no
  `if:` condition so a failed/missing bundle cannot be silently skipped;
  `if-no-files-found: error` and `retention-days: 14` are pinned.
- **Suppression policy:** no suppression comment is allowed in the `attest`
  job; any existing `# zizmor: ignore[...]` in the release workflow must keep
  a `-- <reason>` suffix.
- **Publish/package isolation:** the new tests verify `publish` has no
  `actions/attest`, `attestations`/`artifact-metadata`, or secrets besides
  `NPM_TOKEN`; `package` stays `contents: read` only. Existing release tests
  already cover checkout/build/SBOM/smoke absence.
