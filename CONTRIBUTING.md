# Contributing

Thanks for taking a look. Tolkira is spec-first and review-first; please read
this before opening a PR. The full documentation map is in
[`docs/README.md`](https://github.com/Silasoa/tolkira/blob/main/docs/README.md).

## Before code

1. Open or find an issue. If the idea is not actionable yet, record it in
   [`docs/BACKLOG.md`](docs/BACKLOG.md); the decision tree is in
   [`docs/agents/issue-tracker.md`](docs/agents/issue-tracker.md).
2. Write or update the OpenSpec change: proposal, spec delta with acceptance
   criteria, design and tasks.
3. Get user/maintainer approval of the spec.
4. Implement one small vertical slice test-first.

PRs that skip the spec are likely to be closed or converted into a spec
discussion. Docs-only fixes can go straight to a PR.

## Local checks

Requires Node.js 22.18 or newer for development: knip needs 22.12+ and tsdown
raises the floor to 22.18+ (its exact engines range is
`^22.18.0 || ^24.11.0 || >=26.0.0`, which excludes early 24.x and Node 23/25
while admitting 26+ including odd lines above 26); the published package keeps
the `>=22` runtime floor.

```shell
npm ci
npx playwright install chromium firefox webkit
npm run hygiene
npm run check
npm run lint:dead
npm run package:check
npm run test:e2e
npm run bench:ansi
```

`npm run build` cleans `dist`, runs the asset generators (`scripts/build-i18n.mjs`
is pure Node; `scripts/build-styles.mjs` and `scripts/build-search.mjs` use
esbuild), bundles the four JavaScript entry points with tsdown 0.23.11 and
emits all declarations in one `tsc -p tsconfig.build.json` pass; `esbuild` stays
a development dependency for the style/search asset generators,
`scripts/bench-ansi.mjs` and test harnesses.
`test/fixtures/build/parity.json` is the committed build baseline checked by
`test/tooling/build-parity.test.ts`; `npm run parity:update` regenerates it
from the current `dist/` build. Run it only for an intentional re-baseline (the next
release/version bump or an approved build-contract change, with lead approval),
update the parity test's pinned expectations (baseline commit label, version
literal and any changed hashes) and record the new baseline and reason in the
change gate record in the same commit; retire the fixture and test together if
the parity contract is replaced.
`npm run check` runs `i18n:check`, assets, both typecheck programs, the
type-aware lint at zero warnings, the dead-code check, the Oxfmt check, the
build and the coverage suite; an empty test glob and coverage below the floor
fail. `npm run lint:dead` is knip with the explicit entries in `knip.json`; a
new unused file, export, type or dependency fails it. `npm run package:check`
builds, packs once and checks that exact tarball (manifest, `publint --strict`
and `attw`); it is a required CI check and runs before a release, not inside
the fast local gate. The required root files include `THIRD-PARTY-NOTICES.md`,
which carries the bundled component's MIT notice and must travel with the
tarball. `npm run hygiene` checks tracked generated/local files,
absolute local paths in docs, commit trailers and the size ratchet (unit tests
under `test/<domain>/` mirroring `src/`, helpers in `test/helpers/`, e2e specs
in `test/e2e/` with local `*-helpers.ts`, frozen `test/fixtures/` and per-file
soft/hard line budgets; the pure rules live in `scripts/size-ratchet.mjs` with
allowlist data in `scripts/size-ratchet-allowlist.json`; see `AGENTS.md`
`Code health and test layout`); CI runs the same check on the committed tree.
actionlint runs in the CI `workflows` job
with shellcheck on `PATH`; if a local actionlint has no shellcheck, install it,
because the CI job is the authoritative proof. `npm run bench:ansi`
measures `stripAnsi` on fixed message corpora and fails on the 500 ms production
budget. For report-shell, client or CSS inspection, the local visual-history
workflow (`npm run build && npm run visual:gallery -- --tag <change>`, optional
`--compare <prev>`) is documented in
[`docs/agents/visual-history.md`](docs/agents/visual-history.md); it stays out
of `npm run check` and CI.

Code scanning uses the committed CodeQL advanced configuration in
`.github/workflows/codeql.yml` (`javascript-typescript` and `actions`,
`security-and-quality`, buildless extraction via the default `none` without
the single-language-only `build-mode` input, push/pull request to `main`, a
weekly Monday schedule and `workflow_dispatch`). GitHub default setup is
disabled for this repository (`state: not-configured`, verified 2026-12-22),
and advanced workflow run `50934069483` on `3e815ed` succeeded with SARIF
uploaded. See `SECURITY.md` for the full CodeQL alert inventory: after S23
(2026-12-22; advanced run `51088208895` on `d5908ac`) 2 open CodeQL alerts
remain — #3 (`js/bad-tag-filter`, `src/render/chunks.ts:32`, S21 fix) and #6
(same rule, `test/helpers/baseline-s4-helpers.ts:52`, S23 fix) — both fixed
in the current advanced-run instance and open only on the stale disabled
default-setup dynamic instance from `d712cdc`; neither was dismissed. S23
fixed #7–#23, #34 and follow-up #48–#50; the 12 user-approved golden-fixture
alerts #24–#33/#35–#36 were dismissed as `used in tests` with the recorded
comment after post-push verification; #2/#4/#5 remain dismissed test-only and
#1 was fixed by S7 (verified fixed 2026-12-20). That is the 2026-12-22 S23
snapshot. A read-only API re-check on 2026-12-23 (S20-B) found **15 open CodeQL
alerts**:
stale disabled default-setup #3/#6, **twelve new golden-fixture alert numbers**
(#88–#91, #93, #94, #96–#101; `js/use-before-declaration` ×4,
`js/useless-assignment-to-local` ×6, `js/automatic-semicolon-insertion` ×2) on
`test/fixtures/render-golden/minimal.html` and `attachments-presentation.html`
after S24–S26 byte changes (not covered by the earlier 12-alert dismissal
approval and not dismissed), and high-severity #87
(`js/incomplete-multi-character-sanitization`) on test helper
`test/pdf/pdf-header-s18.test.ts:94`. Ten separate Scorecard alerts are open
(#37–#43, #45–#47; FuzzingID #44 is now `state: fixed` after S22 `fast-check`
tests). Full current inventory and dispositions: `SECURITY.md`,
`docs/BACKLOG.md` (B-073) and `openspec/changes/ci-gate-agent-model/s20-evidence.md`
(S23 dispositions remain in `s23-evidence.md`).
The six `test/tooling/workflow-config*.test.ts` files (using the shared
`test/helpers/workflow/*.ts` modules) scan every YAML workflow for 40-hex
action pins with version comments, checkout `persist-credentials: false`,
least-privilege permissions and approved secret/token scopes; release job
boundaries are pinned in `test/tooling/release-workflow.test.ts` and the
Scorecard contract in `test/tooling/scorecard-workflow.test.ts`. Default setup
and advanced
configuration cannot coexist; if default setup is ever re-enabled, a
repository owner must disable it in **Settings > Security and quality >
Advanced Security > CodeQL analysis** (**Switch to advanced** then **Disable
CodeQL**) or with `PATCH
/repos/Silasoa/tolkira/code-scanning/default-setup` (`{"state":"not-configured"}`)
before relying on the workflow. Alerts appear under **Security > Code
scanning**. The weekly schedule intentionally overrides B-073's
no-new-weekly-job preference; see `SECURITY.md` and `docs/BACKLOG.md`.

OpenSSF Scorecard runs from `.github/workflows/scorecard.yml` on pushes to
`main` and manual `workflow_dispatch` only (`workflow_dispatch` publishing is
upstream-experimental, so dispatch on `main`; the analysis job guards the
default branch). No weekly cron is added, so B-073's preference is kept apart
from the CodeQL weekly override. `publish_results: true` makes the results
public through the OpenSSF Scorecard API
(`https://api.scorecard.dev/projects/github.com/Silasoa/tolkira`), viewer
(`https://scorecard.dev/viewer/?uri=github.com/Silasoa/tolkira`) and badge
(`https://api.scorecard.dev/projects/github.com/Silasoa/tolkira/badge`). The
workflow has top-level `contents: read` and top-level concurrency, one
`ubuntu-latest` analysis job with
`contents: read`/`security-events: write`/`id-token: write` (OIDC publishing
only; no `actions: read`, no secrets), pinned approved actions
(`actions/checkout` v7.0.1, `ossf/scorecard-action` v2.6.0,
`github/codeql-action/upload-sarif` v4.39.7), no run steps and a job timeout,
and uploads `results.sarif` to code scanning.
`fail_on_publish_error: false` keeps publish failures as warnings so Scorecard
findings do not fail CI. Branch-Protection is expected to report the currently
unprotected `main` branch; the `release-tags` ruleset is unchanged.
actionlint 1.7.12 and zizmor 1.33.1 lint the workflow with the rest.

## Pull requests

- Keep the change focused; one change per PR.
- Include tests for new behaviour and edge cases.
- Update docs, glossary and changelog when behaviour changes.
- Do not add a new runtime or dev dependency package name without
  explicit maintainer approval recorded in the OpenSpec change plus a
  written alternatives analysis (including not adding it: platform
  feature, existing dependency or built-in; see Dependency currency and
  Dependabot).
- Do not commit secrets, customer test data or screenshots from private apps.
- The review gate is blind: reviewers see the spec and the diff, not your
  self-report.

## Dependency currency and Dependabot

- Prefer current stable versions for runtime and development dependencies; do
  not hold a dependency back without a measured reason.
- Review Dependabot update PRs promptly. Minor and patch development updates
  arrive as one grouped PR (`dev-dependencies` in `.github/dependabot.yml`);
  major updates arrive as separate individual PRs, so a major bump never holds
  back routine minor/patch updates.
- Do not add long-lived version `ignore` rules to `.github/dependabot.yml` to
  hold a dependency back. A version hold needs a measured reproduction and a
  concrete lift trigger recorded in `docs/BACKLOG.md`, and it is removed once
  the trigger resolves.
- Every new runtime or dev dependency package name requires
  explicit maintainer approval recorded in the OpenSpec change plus a written
  alternatives analysis (including not adding it: platform feature, existing
  dependency or built-in). Existing dependencies keep tracking
  current stable through the currency policy and Dependabot;
  compatible updates that keep the package name set unchanged are
  not new dependencies.

## Commit messages

Use short, imperative English messages, for example:

- `feat: preserve png attachments from legacy json`
- `fix: escape report title`
- `docs: record legacy fixture limitations`

## Commit hygiene

- One logical change per commit; do not mix refactors, formatting and
  behaviour.
- Use a conventional prefix: `feat:`, `fix:`, `docs:`, `test:`, `refactor:`,
  `perf:`, `build:`, `ci:` or `chore:`.
- Run `npm run hygiene` and `npm run check` before committing; run
  `npm run test:e2e` for report changes.
- `npm run hygiene` rejects tracked `model.diff`, `*.official.html`,
  `test-results/`, `playwright-report/`, env/key files, absolute local home
  paths in docs, and `Co-authored-by` trailers.
- Reference the issue and the OpenSpec change in the commit body, for example
  `Refs #12` and `Change: openspec/changes/<name>`.
- Never commit generated or local artifacts, secrets, customer data, or a
  `Co-authored-by` trailer. The usual tool address belongs to an unrelated
  GitHub user.
- Keep the diff scoped; leave unrelated edits out of the commit.

## Changelog and release notes

`docs/CHANGELOG.md` is the human-first release record and follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and semantic versioning.
The normative checklist is
[`docs/agents/technical-writer.md`](docs/agents/technical-writer.md); this
section is the contributor summary. Use stable `## [x.y.z] - YYYY-MM-DD` headings, newest first, and standard
categories (`Added`, `Changed`, `Fixed`, `Security`, plus `Breaking` or
`Removed` where needed); keep each release to about 10-40 content lines (hard
max 40, non-empty; small genuine patches may be shorter, never padded; large
releases condensed too) with highlights, migration/limits and links to
canonical docs, `docs/BACKLOG.md` or archived OpenSpec changes instead of
listing bytes, hashes, review details or test counts. Keep the changelog
discoverable for agents via `llms.txt` and `docs/README.md`; those docs stay
authoritative for current contracts and `docs/CHANGELOG.md` is not packed in the
npm tarball. Tolkira is pre-1.0: breaking changes should be avoided or made
opt-in where possible. Pre-1.0 minor releases may carry breaking changes per
SemVer, but never silently. Every breaking change to the public API, CLI flags
or defaults, exit codes, output or report byte contracts, JSON summary or
manifest schemas, the compatibility shim or minimum runtime support MUST be
listed in its own `### Breaking` subsection at the top of that version's
changelog entry, with a short migration note.

`README.md` is the concise npm landing page (about 100-150 lines): what Tolkira
is, install, quick start, the main features including opt-in PDF/email, limits
and links. Agent and contract detail belongs in `llms.txt`,
`docs/AGENT-INTERFACE.md`, `--capabilities` and `--json`, not the README.

Every release needs a fresh Technical Writer pass before the tag or stage:
prepare the release locally by rewriting that release's changelog section
(Keep a Changelog structure, stable headings/dates, canonical/evidence links,
no byte/hash/test-count clutter) and refreshing the README; an unwritten or
bloated changelog section or README blocks the release. The GitHub Release
description is a short user-facing summary of what users get and what matters
when upgrading, for example an intro, three or four highlights and a link to
the changelog. Keep internal details such as file names, declaration counts,
test counts, benchmark host details and hashes in docs or OpenSpec evidence,
not in the release notes. Follow the checklist, templates and review rules in
[`docs/agents/technical-writer.md`](docs/agents/technical-writer.md).

## Releases

Before planning any release tag, run the fresh Technical Writer pass required
by `AGENTS.md` (`Release`) using
[`docs/agents/technical-writer.md`](docs/agents/technical-writer.md): the
release's `docs/CHANGELOG.md` section and `README.md` must be human-first and
within the size guidance; an unwritten or bloated result blocks the release.
An independent reviewer different from the writer then checks the release docs
for facts, readability and agent discoverability. Then run
`npm run release:housekeeping` (after `npm run build`, so `dist/` exists). It
fails on tracked tool-cache folders such as `.impeccable/`, a duplicate root
`PRODUCT.md`, unexpected root directories, tarball source maps or forbidden
allowlist entries, tarball size growth above 10% over the previous release
tarball (default baseline: the published 0.11.0 tarball, 456,733 B), and
release-doc structure, budget or discoverability failures from
`scripts/release-docs.mjs`.

A release stages the tarball that passed the gate. The workflow is the release
path; a manual `npm publish` also runs the package check through
`prepublishOnly`, but it does not run the workflow's signature, digest, SBOM or
release-asset attestation steps.

1. Create the `v<version>` tag on a green `main` commit whose `package.json`
   version matches the tag; the release workflow runs the Linux and macOS gates
   first. The tag-on-main guard resolves `refs/heads/main` explicitly, never an
   ambiguous short name. The `release-tags` ruleset blocks deleting or moving a
   `v*` tag, and the `release` environment only accepts `v*` tags.
2. The non-privileged `package` job verifies dependency signatures, installs
   the pinned npm 12.2.3 and runs `npm run package:check`, which builds, packs
   once and checks that exact tarball. It records the tarball's bare-name
   SHA-256, smokes the same `tolkira-<version>.tgz`, runs the container smoke
   (the shared `scripts/container-smoke.mjs` in digest-pinned `node:22-alpine`
   and `node:22-slim` containers) after digest recording and before SBOM
   generation and artifact upload, and uploads the tarball plus digest as
   `tolkira-release`. The job runs with `contents: read` and has no npm token
   or OIDC.
3. The job generates a CycloneDX SBOM with
   `npm sbom --sbom-format cyclonedx --omit=dev --package-lock-only`, writes
   the fixed `tolkira-sbom.cdx.json`, and uploads it as `tolkira-sbom`; the
   upload fails if the file is missing. The SBOM covers the external runtime
   dependency tree from the lockfile and does not cover bundled code (B-075).
4. The separate non-build `attest` job waits on `package` and runs with only
   `contents: read`, job-scoped `id-token: write` and `attestations: write`
   (no `artifact-metadata: write`; that scope is only needed for registry
   storage records with `push-to-registry`, which this workflow does not use).
   It has no checkout, `npm ci`, build, pack, package check, smoke, SBOM
   generation, secrets or `NPM_TOKEN`. It downloads the same-run
   `tolkira-release` and `tolkira-sbom` artifacts, verifies the tarball against
   the `package` job's SHA-256 output, then runs pinned `actions/attest`
   v4.2.2 twice with `subject-path` only (tarball and SBOM) for per-asset
   provenance. Both `bundle-path` outputs are copied to
   `tolkira-<version>.tgz.sigstore.json` and
   `tolkira-sbom.cdx.json.sigstore.json` and uploaded as `tolkira-provenance`
   (14-day retention; missing bundles fail the upload).
5. The run pauses on the `release` environment. The maintainer approves the
   deployment in the run's deployment review (the run page, Review deployments,
   environment `release`); only then does the `publish` job start and receive
   `NPM_TOKEN`. `publish` needs both `package` and `attest`, so staging waits
   on attestation. That job has no project checkout and no build: it downloads
   `tolkira-release`, verifies the tarball against the digest the `package` job
   reported and stages that exact file. No step packs a second tarball. The
   `tolkira-release` artifact expires after 14 days, so a later approval needs
   a fresh tag run.
6. Approve or reject the staged package with the maintainer's 2FA.
7. After approval, confirm `npm view tolkira@<version> version`. Download the
   `tolkira-provenance` artifact from the release run and create the GitHub
   Release manually; the workflow never creates or modifies a GitHub Release.
   Attach the checked `tolkira-<version>.tgz`, `tolkira-<version>.sha256`,
   `tolkira-sbom.cdx.json`, `tolkira-<version>.tgz.sigstore.json` and
   `tolkira-sbom.cdx.json.sigstore.json` to the draft release before
   publishing it. GitHub immutable releases were enabled on 2026-12-23 after
   asset-before-publish ordering and read-back verification (`enabled: true`,
   `enforced_by_owner: false`); enablement applies only to releases published
   after enablement, not retroactively to existing releases. Published
   immutable-release assets cannot be changed, so attach and check every asset
   first. Live post-approval verification is task 21.5.
8. Verify the published assets online:
   `gh attestation verify tolkira-<version>.tgz --repo Silasoa/tolkira` and
   `gh attestation verify tolkira-sbom.cdx.json --repo Silasoa/tolkira`.
   Offline, use the attached bundles:
   `gh attestation verify tolkira-<version>.tgz --repo Silasoa/tolkira --bundle tolkira-<version>.tgz.sigstore.json`
   and
   `gh attestation verify tolkira-sbom.cdx.json --repo Silasoa/tolkira --bundle tolkira-sbom.cdx.json.sigstore.json`.
   Live verification happens only after explicit per-version approval and
   manual release; never tag or create a release early to test it. The
   `.sigstore.json` suffix matches Scorecard's `releasesAreSigned` probe
   (`signatureExtensions` in `probes/releasesAreSigned/impl.go` includes
   `.sigstore.json`), whereas Scorecard's `releasesHaveProvenance` probe looks
   for `.intoto.jsonl`. Scorecard `Signed-Releases` scores over the last five
   releases with assets (and immutable releases score like provenance), so its
   score still improves gradually over the last five releases as newer
   releases displace older unsigned ones; older releases are not retroactively
   signed.

Runs for one tag queue instead of cancelling, so two runs never stage at once.
A bad release needs a new patch version: the tag cannot be moved or deleted, so
fix the problem and cut the next patch. Never re-stage after approval.

## License

By contributing, you agree that your contribution is licensed under the MIT
License.
