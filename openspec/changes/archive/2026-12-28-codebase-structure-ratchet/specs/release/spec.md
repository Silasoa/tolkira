# Spec Delta

## MODIFIED Requirements

### Requirement: Keep dependencies current and lint the workflows

Every `uses:` SHALL use a 40-hex commit with a version comment. Dependabot SHALL keep a 7-day cooldown, no version `ignore` rules and `minor`/`patch`-only grouped dev updates (majors separate). CI SHALL run actionlint and zizmor; findings SHALL fail without a written reason. Checkouts SHALL set `persist-credentials: false` and least-privilege token scopes; no package-manager cache in release.

#### Scenario: An unpinned action fails the config test

- **WHEN** a workflow adds `uses: owner/action@v1`
- **THEN** the workflow config test fails
- **AND** the same holds for a pin without a version comment

#### Scenario: A workflow finding fails CI

- **WHEN** actionlint or zizmor reports a finding
- **THEN** the workflows job fails
- **AND** a suppression without a reason does not pass review

#### Scenario: Pins stay current

- **WHEN** Dependabot opens an action update
- **THEN** it updates the commit SHA and the version comment
- **AND** the workflow config test still passes

#### Scenario: Approved workflow token scopes

- **WHEN** all workflows are scanned for secrets and token permissions
- **THEN** `id-token: write` appears only in the release publish job, the
  release attest job and the Scorecard analysis job
- **AND** `attestations: write` (and `artifact-metadata: write` only if
  upstream-verified required) appears only in the release attest job
- **AND** only the release publish job references `NPM_TOKEN` or other secrets
- **AND** the Scorecard analysis and release attest jobs have no npm token or
  secrets

#### Scenario: Dependabot keeps current dependencies without ignore rules and isolates majors from minor/patch groups

- **WHEN** `.github/dependabot.yml` is parsed by `test/tooling/workflow-config.test.ts`
- **THEN** the npm update entry (`package-ecosystem: npm`, `directory: /`) has `ignore` omitted or an empty array (`expect(npmEntry.ignore ?? []).toEqual([])`), with neither `playwright`/`@playwright/test` nor `fast-check` ignore rules present, and its `groups['dev-dependencies']` contains `dependency-type: development` and `update-types` equal to `['minor', 'patch']`
- **AND** the 7-day cooldown (`default-days: 7`) on both the npm and `github-actions` entries and the `github-actions` update entry structure remain unchanged

### Requirement: Reflect runtime patch bumps in the CycloneDX SBOM without bundling them

The release CycloneDX SBOM generated from the production lockfile tree SHALL record the exact bumped `fast-xml-parser` lockfile component versions (`fast-xml-parser` `5.12.2` and transitive lock versions), while `fast-xml-parser` remains an external runtime dependency (not bundled into `dist` JS and not listed in `THIRD-PARTY-NOTICES.md` unless its code is bundled) and dev-only packages stay excluded from the production SBOM.

#### Scenario: SBOM components and external boundary match the bumped lockfile

- **WHEN** `npm sbom --sbom-format cyclonedx --omit=dev --package-lock-only` runs on the release lockfile and `dist` bundles are audited for external imports
- **THEN** the SBOM `components` list includes `fast-xml-parser` at `5.12.2` and its resolved transitive versions (`fast-xml-builder` `1.3.4`, `is-unsafe` `2.0.4`, `xml-naming` `0.3.1` per the recorded lockfile, or exact lockfile-resolved values if npm deduplication changes before release — always asserted equal to lockfile `node_modules/<pkg>.version`), with zero dev-only components (`fast-check`, `playwright-core`, `@playwright/test`, `playwright`)
- **AND** `dist/index.js` and `dist/cli.js` import `fast-xml-parser` as a bare external package (not inlined) and `THIRD-PARTY-NOTICES.md` is unchanged by the dependency bump
- **AND** packed tarball contents keep the map-free entry set pinned in `test/fixtures/build/parity.json` `tarballEntries` (measured from real pack output, 0 `.map` files) and version literals match the package version

#### Scenario: Stale grouped PR #40 is closed only after the superseding changes land

- **WHEN** the 0.9.1 dependency and Dependabot configuration commits have landed on `main`
- **THEN** the coordinator closes PR #40 with `gh pr close 40 --comment ...` explaining that 1.66.1, `fast-check` 5.0.1 and `fast-xml-parser` 5.12.2 landed directly and that minor/patch grouping now separates major updates, and confirms no stale `dev-dependencies` branch blocks new Dependabot runs
- **AND** closing PR #40 never closes tracking issue #38 or any unrelated issue and is never performed by implementation workers

### Requirement: Document the open code-scanning alert inventory

Documentation SHALL separate the 32 open CodeQL alerts (2026-12-22 snapshot:
open inherited default-setup #3/#6 and advanced-run #7–#36; inherited #1 is
fixed by S7 and verified fixed 2026-12-20) from 11 open Scorecard
code-scanning alerts #37–#47 created by Scorecard SARIF uploads
(2026-12-22T12:17:23Z), which are not CodeQL or B-097 findings. It SHALL
record group dispositions without claiming unfixed alerts are resolved.

#### Scenario: Open alert inventory documented and scoped

- **WHEN** the CodeQL documentation is reviewed after advanced run
  `50934069483` on `3e815ed`
- **THEN** inherited default-setup alerts #1/#3/#6 are separated from
  advanced-run alerts #7–#36, with the 32 open alerts being #3/#6 and #7–#36,
  and the separate 11 Scorecard code-scanning alerts #37–#47 are listed as
  Scorecard findings, not CodeQL/B-097 findings
- **AND** inherited #1 (logo ReDoS) is fixed by S7 (verified fixed 2026-12-20);
  #3 (CSP script end-tag parser, `src/render/chunks.ts:32`) is open until S21;
  #6 (`js/bad-tag-filter` at `test/helpers/baseline-s4-helpers.ts`) is open test-only
  and scheduled for fix in S23 (not fixed by S21's `src` change); #2/#4/#5 are
  dismissed test-only
- **AND** advanced-run #7–#36 (created 2026-12-22T00:23:08Z,
  `security-and-quality` suite) are recorded as open follow-ups scheduled in
  S23: source #12/#13 to B-095, scripts #7–#11 to B-096, and tests/fixtures
  #14–#36 (23 findings) to B-097 with #14–#23/#34 fixed in test code, #6 fixed
  in the test helper, and golden-fixture #24–#33/#35–#36 dismissed as
  `used in tests` later in S23 (user-approved 2026-12-22) only after those
  test-code fixes are verified post-push; none fixed or dismissed yet and no
  API calls made

### Requirement: Keep the release ledger and tracker notes accurate

`docs/BACKLOG.md` open-table IDs and maintained closure/release notes SHALL be unique and current after S28 without rewriting frozen archive history, and tracker notes SHALL reflect the recorded post-0.9.0 decisions.

#### Scenario: Open backlog and tracker identifiers are unique and closure notes are current

- **WHEN** `docs/BACKLOG.md` open-table IDs and maintained release status notes are inspected after S28
- **THEN** CR-only text has a unique unused ID (`B-098`) distinct from legacy-shape `B-018`, and B-001/B-002 state their `0.4.0` release while B-007 states its archive and B-079 records its resolution (the options/action block moved to `src/cli/options.ts`)
- **AND** the 2026-12-23 post-0.9.0 governance-ratchet and one combined structure release decisions are recorded as post-0.9.0 items (not S28 code), with the archive-time doc-test path decoupling note recorded and closure notes for B-051, B-079, B-081, B-082 and B-084 recorded

#### Scenario: Legacy-shape B-018 keeps an explicit S28 target and residual trigger

- **WHEN** the `B-018` backlog note is read after S28
- **THEN** it distinguishes legacy-shape validation from CR-only `B-098` and names the S28 target/commit reference plus remaining unvalidated field triggers
