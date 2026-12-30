# Design: Container install smoke

## Context

See `proposal.md` and GitHub issue #45 (backlog `B-053`). Baseline is the tree
measured at implementation time after issue #46 (`ci-browser-matrix`); `main`
at `0883aae` (version 0.9.2) is historical context. The tree has four workflows:
`ci.yml`, `codeql.yml`, `release.yml` and `scorecard.yml`. `ci.yml` runs the
check gate on hosted Linux (Node 22/24/26), Windows (Node 22) and Linux/macOS
browser jobs; `release.yml` packs once in the non-privileged `package` job,
checks the tarball, records its SHA-256, smokes it on the runner, generates the
CycloneDX SBOM and uploads `tolkira-release`/`tolkira-sbom`. No workflow
installs or runs the package inside a minimal container, so `node:22-alpine`
(musl) and `node:22-slim` are unproven.

Measure `test/fixtures/build/parity.json` at implementation time: record its
tarball entry count (0 `.map`; expected unchanged from the pre-change tree
because #46 changes no package bytes; 0.9.2 baseline indicative 105 entries).
Issue #45's "97 entries" predates earlier declaration additions. The smoke must
not duplicate an entry count: it consumes the tarball already checked by
`package:check` and relies on `parity.json`/`verifyPackList` for the exact
map-free entry set.

Agreed 0.10.0 implementation order: `ci-browser-matrix` (#46) first, then this
change (#45), `seam-template-doc-wording` (docs-only, independent, any time),
`email-metadata`, `opt-in-path-redaction`, `strip-ansi-cr-fast-path`,
`incident-panel-density` (#43), and `report-filter-print-polish` (#42) last.
Never run parity/report-pin-changing changes concurrently.

Relevant ADRs: ADR 0002 (single package, ESM, Node 22+), ADR 0004 (normalise to
Messages, one renderer) and ADR 0007 (optional Playwright PDF engine). None
changes here: this is verification and workflow wiring only.

## Data flow

Product data flow is unchanged:

`inputs -> detect/load adapters -> Messages -> indexRun -> buildReportModel -> summarizeIndex -> HTML/CI/JSON outputs`

The new verification flow is:

```
package:check (build, pack once to /tmp/pack/tolkira-<version>.tgz, verifyPackList, publint, attw)
  -> release: record SHA-256 digest; standalone: resolve version
  -> scripts/container-smoke.mjs --tarball <checked tarball>
       -> docker run <digest-pinned image> [network for npm only]
            mount tarball read-only, named volume at /work
            node --version; npm --version; npm install --no-audit --no-fund /pkg/tolkira.tgz
       -> docker run --network none <same image> per fixture/fail-on check
            mount test/fixtures read-only, same volume
            installed node_modules/.bin/tolkira <fixture> --out /work/<id>.html --json ...
            assert non-empty HTML + marker inside container; host parses JSON stdout and checks counts
       -> docker volume rm -f <volume> in finally
  -> release: existing CLI smoke (unchanged), SBOM, upload artifacts, attest, publish
```

No product input, report byte, summary schema or package file changes.

## Decisions

### D1. Placement: release `package` step plus standalone workflow, off PRs

The container smoke runs in two places sharing one script and one image-pin
source:

1. **Release gate:** `.github/workflows/release.yml` `package` job runs
   `node scripts/container-smoke.mjs --tarball "/tmp/pack/tolkira-$TOLKIRA_VERSION.tgz"`
   after "Record the checked tarball digest" and the existing CLI smoke, and
   before SBOM generation and artifact upload. A failure stops the `package`
   job, so neither `tolkira-release` nor `tolkira-sbom` is uploaded and the
   `publish` job (`needs: [package, attest]`) never runs. No new job,
   permission, secret, action or artifact is added.
2. **Pre-release signal off the PR path:** a new
   `.github/workflows/container-smoke.yml` runs on `push` to `main` and
   `workflow_dispatch` only. It installs, runs `package:check` into `/tmp/pack`
   and runs the same script. It never runs on `pull_request` and has no
   `schedule` trigger, so no new weekly job is added (B-073 keeps its
   no-new-weekly-job preference; only CodeQL has the recorded override).

Why not the `ci.yml` `package` job: that job runs on every PR/push and adding
two container pulls and npm installs would slow the hot PR path. Why not only
manual dispatch: a regression could reach `main` and only surface at release
tag time. `push` to `main` runs after merge (never blocks or slows PRs) and
keeps the standalone workflow independent of `ci.yml`, minimizing conflict
with issue #46 (`ci-browser-matrix`).

### D2. Two-phase containers and network isolation

For each pinned image, the script starts a fresh named Docker volume and runs
two containers:

1. **Install container** with Docker's default bridge network, mounting the
   tarball file read-only at `/pkg/tolkira.tgz` and the volume at `/work`:
   prints `node --version` and `npm --version`, initializes a clean project
   (`npm init -y >/dev/null`), then runs
   `npm install --no-audit --no-fund --loglevel=error /pkg/tolkira.tgz` in
   `/work`. No repository checkout, `.git`, host environment variables,
   secrets or Docker socket is mounted.
2. **Verification container(s)** from the same digest-pinned image with
   `--network none`, the volume at `/work` and `test/fixtures` mounted
   read-only at `/fixtures`. The installed binary is invoked as
   `/work/node_modules/.bin/tolkira` (cwd `/work`) so the packed `bin` entry
   and shebang are exercised, not the repo source.

`--network none` is the executable proof of "0 network requests beyond npm
install": the only container with network access is the install step. If the
CLI or report path tried a network request during verification, it would fail
in this container.

A named volume (not a host bind-mounted work directory) avoids root-owned files
in the runner workspace and cleanup permission issues. The script removes the
volume in a `finally` path and removes each container with `--rm`.

### D3. Image pins

Single source: exported `PINNED_IMAGES` in `scripts/container-smoke.mjs`.

Resolved on 2026-12-28 with `docker buildx imagetools inspect <tag>` (multi-arch
index digests, 64 lowercase hex):

| Tag | Pinned reference |
| --- | --- |
| `node:22-alpine` | `node:22-alpine@sha256:83d923b3c7447fd998cbada9d918d67f64efc7375a104f4ce681f0e8cd496400` |
| `node:22-slim` | `node:22-slim@sha256:c88745c2d38bc82ba20d2bdfdb18423b1d2b8968dbcfc6dbae140044ed14b31e` |

The implementation re-runs the resolution at implementation time and pins the
current Node 22 index digests (updating the table and tests in the same commit)
if the tags have moved. Pins are never guessed. The digest freezes the image
content, including the Node/npm patch version; the smoke prints and the
evidence records the actual `node --version`/`npm --version`. Updating a pin is
a deliberate change with a recorded green run, not a Dependabot update.

`assertPinnedImage(ref)` enforces
`^node:22-(?:alpine|slim)@sha256:[0-9a-f]{64}$` before any Docker call; the
script only ever uses the two constants, so no workflow input can inject a
mutable tag. Scorecard's pinned-dependency policy is satisfied for the workflow
actions through the existing 40-hex pins (`actions/checkout` v7.0.1,
`actions/setup-node` v7.2.0) and for the base images through the digest pins
and contract tests.

### D4. Script interface and behavior (`scripts/container-smoke.mjs`)

- Runtime: Node built-ins only (`node:child_process`, `node:crypto`,
  `node:fs`, `node:path`, `node:url`, `node:process`); no npm dependency, no
  package.json change, no new GitHub Action. Add `scripts/container-smoke.d.mts`
  with typed declarations for the exported API so TypeScript tests can import
  it (same pattern as `scripts/package-check.d.mts`). `knip.json` already
  treats `scripts/*.mjs` as entries; scripts are not packed in the tarball.
- CLI: `node scripts/container-smoke.mjs --tarball <path>`. Missing/unknown
  arguments exit 2 with usage; missing/non-regular/empty tarball, missing Docker
  or any smoke failure exits 1 with a message naming the image, phase and
  failing command/status. Success exits 0 after printing one line per image
  with the image digest, Node/npm versions and per-fixture results.
- Exports (pure where possible, so unit tests need no Docker):
  - `PINNED_IMAGES`: ordered `[{ id: 'alpine', ref }, { id: 'slim', ref }]`.
  - `FIXTURE_CASES`: fixture path, HTML marker, expected status and counts (table
    below).
  - `assertPinnedImage(ref)` (throws on malformed/unpinned reference).
  - `parseSmokeArgs(argv)` (returns `{ tarball }` or throws).
  - `buildInstallArgs(...)` / `buildVerifyArgs(...)` returning Docker argv
    arrays; tests assert read-only mounts, named volume, `--rm`, `--network none`
    on verification and its absence on install.
  - `verifySummary(label, summary, expected)` validating schema 2, status and
    exact feature/scenario counts, throwing with expected vs observed values.
  - `runContainerSmoke(tarball)` driver; `main()` guarded by a realpath entry
    check like `scripts/package-check.mjs`.

Docker invocation sketch (arguments passed as arrays, no shell interpolation
on the host):

```
docker volume create <volume>
docker run --rm -v <volume>:/work \
  --mount type=bind,source=<abs tarball>,target=/pkg/tolkira.tgz,readonly \
  -w /work <image> sh -eu -c \
  'node --version; npm --version; npm init -y >/dev/null; npm install --no-audit --no-fund --loglevel=error /pkg/tolkira.tgz'
docker run --rm --network none -v <volume>:/work \
  --mount type=bind,source=<abs fixtures>,target=/fixtures,readonly \
  -w /work <image> sh -eu -c \
  './node_modules/.bin/tolkira /fixtures/<file> --title "Container smoke <id>" --out /work/<id>.html --json && test -s /work/<id>.html && node -e "const fs=require(\"node:fs\");const h=fs.readFileSync(\"/work/<id>.html\",\"utf8\");if(!h.includes(\"<marker>\"))process.exit(1)"'
```

For the `--fail-on failed` check the verify shell captures `code=$?` with
`set +e`, asserts `test "$code" -eq 3`, non-empty HTML and non-empty JSON
capture, then exits 0. Host stdout from the default fixture run is parsed as
JSON and passed to `verifySummary`; non-zero unexpected exit fails immediately.

### D5. Fixtures and expected results

Existing frozen fixtures only; no fixture file is added or edited
(`test/fixtures/**` count stays 172).

| Case | Fixture | Expected summary | HTML marker |
| --- | --- | --- | --- |
| Legacy JSON | `test/fixtures/legacy/minimal.json` | status `passed`; 1 feature; scenarios total 1, passed 1, all others 0 | `Minimal feature` |
| Messages NDJSON | `test/fixtures/messages/all-statuses.ndjson` | status `failed`; 1 feature; scenarios total 6, passed 1, failed 1, skipped 1, pending 1, undefined 1, ambiguous 1 | `All statuses` |
| JUnit XML | `test/fixtures/junit/basic.xml` | status `failed`; 2 features; scenarios total 4, passed 2, failed 1, skipped 1, pending/undefined/ambiguous 0 | `checkout` |

In each container: the three default runs must exit 0 (Tolkira exits 0 with
failing test input by design), produce non-empty HTML with the marker and a
schema-2 summary matching the table; then one `--fail-on failed` run on
`messages/all-statuses.ndjson` must exit 3 after writing non-empty HTML. No
`--pdf`, Playwright or browser is invoked or installed.

### D6. Workflow files

New `.github/workflows/container-smoke.yml` (exact shape):

```yaml
name: Container smoke

on:
  push:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: read

concurrency:
  group: container-smoke-${{ github.ref }}
  cancel-in-progress: true

jobs:
  container-smoke:
    runs-on: ubuntu-latest
    timeout-minutes: 20
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with:
          persist-credentials: false
      - uses: actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce # v7.2.0
        with:
          node-version: 22
          package-manager-cache: false
      - run: npm ci
      - name: Pack and check the package
        run: TOLKIRA_PACK_DIR=/tmp/pack npm run package:check
      - name: Resolve the package version
        run: echo "TOLKIRA_VERSION=$(node -p "require('./package.json').version")" >> "$GITHUB_ENV"
      - name: Run container install and report smoke
        run: node scripts/container-smoke.mjs --tarball "/tmp/pack/tolkira-$TOLKIRA_VERSION.tgz"
```

No `pull_request`, no `schedule`, no secrets, no write permissions, no
`continue-on-error`, no `|| true`. The absolute tarball path is quoted as one
shell word (the existing bare-path rule covers the new workflow too).

`.github/workflows/release.yml` `package` job insertion after the existing
package-smoke step and before `Generate the CycloneDX SBOM`:

```yaml
      - name: Run container install and report smoke
        run: node scripts/container-smoke.mjs --tarball "/tmp/pack/tolkira-$TOLKIRA_VERSION.tgz"
```

The digest was recorded in the prior step; both uploads happen after this step
and the SBOM; `publish` still needs `[package, attest]`; job permissions,
actions and outputs stay unchanged.

### D7. Test and pin impact

| File | Change | Constraint |
| --- | --- | --- |
| `test/tooling/container-smoke.test.ts` (new) | TDD-Red tests for pin validation, argument parsing, Docker arg builders (`--network none` only on verify, read-only mounts), summary verification (pass/mismatch/wrong schema), fixture table, script built-ins-only, no `--pdf`/Playwright, workflow triggers/permissions/commands, release step ordering, doc strings | Unit bucket, keep <=800 lines soft / <=1200 hard; no Docker and no fixture writes |
| `test/tooling/workflow-config.test.ts` | Add `container-smoke.yml` to the exact workflow list; extend existing bare-tarball-path check to cover it. Do not add new `it` blocks; add assertions inside existing `it` blocks. | `governance-rules.test.ts` pins six workflow test files at 26/13/14/19/17/8 `it` blocks (97 total); keep them unchanged. If a new `it` is unavoidable, update `WORKFLOW_TEST_SPLITS`/total and coordinate `ci-browser-matrix`. |
| `test/tooling/workflow-config-scanner-shapes.test.ts` | Add `container-smoke.yml` to the exact workflow list (all workflows must scan clean) inside existing `it` blocks only. | `it` count pinned at 14 (six-file total 97); no new `it` blocks |
| `test/tooling/scorecard-workflow.test.ts` | Add `container-smoke.yml` to the explicit clean-scan list; global `workflowSources()` scan picks it up automatically. | File is pinned at 1,981 lines in `scripts/size-ratchet-allowlist.json`; compact lines if formatting grows it, never raise `maxLines` |
| `test/tooling/release-workflow.test.ts` | Assert the container smoke command appears after the digest step and before SBOM/upload, quoted path, no new job/permission/secret/action and no `npm pack` | Existing release tests keep passing |
| `test/tooling/workflow-config-scanner.test.ts`, `-secrets.test.ts`, `-attestation.test.ts`, `-codeql.test.ts` | No edits expected: they scan `workflowSources()` dynamically and the new workflow has only `contents: read`, no secrets/id-token/attestation/CodeQL. | Must stay green |
| `test/tooling/governance-rules.test.ts` | No edit expected: no new `workflow-config*.test.ts` file and existing `it` counts unchanged. | `WORKFLOW_TEST_SPLITS` total 97, fixtures 172 |
| `test/tooling/package-manifest.test.ts`, `build-parity.test.ts`, `tooling-config.test.ts` | No edit expected: package.json, lockfile, tarball entries and scripts are unchanged. New script is under `scripts/*.mjs` knip entry, not packed. | Existing pins equal the measured pre-change baseline |
| `CONTRIBUTING.md` "six `test/tooling/workflow-config*.test.ts` files" | Remains accurate (no new workflow-config test file); update release steps to name the container smoke step after digest recording. | Doc test reads CONTRIBUTING |
| `docs/CI.md`, `docs/LIMITATIONS.md`, `docs/ARCHITECTURE.md`, `docs/DROP-IN-VALIDATION.md`, `docs/BACKLOG.md` | Document workflow, script, pins, local run, non-PDF scope, recorded evidence and B-053 closure. `README.md`/compatibility docs unchanged. | Doc strings asserted in `container-smoke.test.ts` |

`test/tooling/scorecard-workflow.test.ts` must be compacted if adding the name
crosses 1,981 formatted lines; check `npm run hygiene` after `oxfmt`.
`test/tooling/workflow-config.test.ts` and the scanner suites must keep their
pinned `it` counts (26/13/14/19/17/8, 97 total); add container-specific
assertions in `container-smoke.test.ts` or inside existing `it` blocks, not as
new `it` blocks in those six files. If a new `it` is unavoidable, update
`WORKFLOW_TEST_SPLITS`/total in `test/tooling/governance-rules.test.ts` and
coordinate `ci-browser-matrix`; prefer keeping counts.
`test/tooling/tooling-config.test.ts` stays unchanged at its 1,451-line pin.

### D8. Docs, local run and evidence

- `docs/CI.md`: new "Container install smoke" section: placement (release
  package step + standalone workflow on `push` main/`workflow_dispatch`, no PR,
  no schedule per B-073), what each container runs (`--network none`
  verification), pinned image digests, non-PDF/no-Chromium scope, failure
  diagnostics and local-run recipe:

  ```shell
  npm ci
  TOLKIRA_PACK_DIR=/tmp/pack npm run package:check
  node scripts/container-smoke.mjs --tarball "/tmp/pack/tolkira-$(node -p "require('./package.json').version").tgz"
  ```

  Local run needs Docker with Linux containers (GitHub Ubuntu runner, Linux,
  macOS or WSL/Docker Desktop); Windows-native Docker path caveats are noted,
  and unit tests never invoke Docker.
- `docs/LIMITATIONS.md`: dated row `Container smoke`: verified `node:22-alpine`
  (musl) and `node:22-slim` install the checked tarball and render legacy,
  Messages and JUnit fixtures to HTML with matching summaries; verification
  runs with no network; no PDF/Chromium/browser, no native binary dependency,
  no other Node/image claim, no general Alpine/musl support claim beyond the
  recorded smoke row. Date comes from the green recorded run.
- `docs/ARCHITECTURE.md`: CI/release notes describe the standalone smoke
  workflow and the release `package` job's container step after digest
  recording before SBOM/upload.
- `CONTRIBUTING.md`: release step 2/3 names the container smoke step; the
  "six workflow-config test files" sentence stays accurate.
- `docs/DROP-IN-VALIDATION.md`: add a "Container smoke" record (not a producer
  host row) with date, commit, workflow run URL/id, tarball SHA-256 and entry
  count/0 maps, each image digest, `node --version`/`npm --version`, per-fixture
  exit results for legacy/Messages/JUnit and the `--fail-on` exit 3 check;
  state it is non-PDF and container-host only.
- `docs/BACKLOG.md`: after the green run, record `B-053` resolved with change,
  commits and run evidence; coordinator closes issue #45 after merge/evidence.
- No `README.md`/compatibility support statement in this change; revisit only
  after a green recorded run and explicit maintainer wording.

### D9. Conflict and sequence with issue #46 (`ci-browser-matrix`)

#46 edits `.github/workflows/ci.yml` (split Linux browser jobs, narrow macOS to
WebKit, docs-only path filter) and touches `test/tooling/workflow-config.test.ts`,
`test/tooling/workflow-config-scanner-shapes.test.ts` (only if a scanner fixture
is needed), `release-workflow.test.ts`, `governance-rules.test.ts` and the docs;
it leaves `test/tooling/tooling-config.test.ts` unchanged at its 1,451-line pin
and `test/tooling/scorecard-workflow.test.ts` unchanged at its 1,981-line pin.
This change does not edit `ci.yml`; it adds a new workflow, one release package
step and new/updated tests. Still, both changes edit the workflow lists in
`workflow-config.test.ts`/`workflow-config-scanner-shapes.test.ts` and the
workflow test surface. **Land #46 first**, then implement this change on top;
do not combine the changes in one spec/PR. Both changes keep the six pinned
`workflow-config*.test.ts` `it` counts at 26/13/14/19/17/8 (97 total) by adding
assertions inside existing `it` blocks; if #46 or this change must add a new
`it`, update `WORKFLOW_TEST_SPLITS`/total in `governance-rules.test.ts` and
reconcile the counts together. Keep the line pins consistent.

## Hard parts and risks

- **Pinned digest staleness:** digests freeze the Node 22 patch and do not
  update automatically. The 2026-12-28 values are verified at implementation;
  future updates are deliberate pins with a fresh recorded Node version. A
  stale (older) Node 22 patch is a known trade-off of reproducible pins.
- **Docker availability:** GitHub Ubuntu runners provide Docker; local Windows
  runs need Docker Desktop with Linux containers or WSL. Unit tests cover pure
  helpers and never require Docker; the script fails clearly if Docker is
  unavailable.
- **Network and image pull cost:** fresh runners pull two Node images and npm
  fetches three runtime dependencies during `npm install`; a transient
  registry failure fails the job (rerun). This is why the smoke is off the PR
  path and runs on tag release plus main/dispatch.
- **Alpine musl and dependencies:** all three runtime dependencies are pure JS;
  if a future dependency adds a native binding, the Alpine smoke is the guard.
  Alpine has no Chromium/PDF engine and none is promised.
- **Security boundary:** containers run as root inside the container by default,
  but only the tarball and fixtures are mounted read-only and the workspace
  volume is disposable; no repo root, `.git`, secrets, Docker socket or host
  env enters the container; verification has `--network none`. The script
  never interpolates untrusted input into a host shell command; Docker args
  are arrays.
- **Tarball count drift:** issue #45 says 97 entries while `parity.json` pins
  the count measured at implementation time (expected unchanged from the
  pre-change tree because #46 changes no package bytes; 0.9.2 baseline was
  indicative 105 entries). Do not hardcode a count in the smoke or docs
  evidence template; assert map-free exact checked tarball via existing tests
  and record the measured count with the SHA-256 in evidence.
- **Pinned test budgets:** `scorecard-workflow.test.ts` (1,981 lines) and
  `workflow-config*.test.ts` `it` counts are ratcheted; plan edits accordingly
  and run `npm run hygiene` after formatting. `governance-rules.test.ts` pins
  the fixture count at 172, so no fixtures are added.
- **Failure diagnosis:** the script must print the image, phase and failing
  command/status so a red job is actionable without downloading artifacts;
  avoid swallowing exit codes in shell pipelines (`pipefail` or direct status
  capture).

## Open questions

1. Maintainer confirmation of the trigger set: `push` to `main` +
   `workflow_dispatch` + release tag gate, with no weekly `schedule` (B-073). If
   a schedule is wanted, it needs an explicit B-073 override recorded in the
   change and workflow.
2. Whether to publish a short README/compatibility note after the green run
   (issue says only once verified); this change leaves README unchanged.
3. Exact Node 22 digest refresh at implementation if upstream moves the tag
   between spec approval and code; default is current Node 22 index digest with
   versions recorded in evidence.
