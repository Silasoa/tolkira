# Spec Delta

## REMOVED Requirements

### Requirement: Pin and lint the workflow dependencies

**Reason**: The old requirement embedded a scenario contract that required Playwright `ignore` rules (`Dependabot ignores Playwright 1.66 minor updates while keeping the 1.65 pin`) and a 1.65 lockfile, which directly conflicts with the maintainer's approved current-stable policy. OpenSpec's MODIFIED merge forbids renaming an existing scenario, so replacing the requirement cleanly under a new title avoids preserving a false scenario title in the main spec.

**Migration**: Replaced by `Keep dependencies current and lint the workflows` in this delta, which carries over every non-Dependabot workflow pin, actionlint/zizmor, checkout permission and token-scope rule verbatim and replaces only the Dependabot policy.

## ADDED Requirements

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

- **WHEN** `.github/dependabot.yml` is parsed by `test/workflow-config.test.ts`
- **THEN** the npm update entry (`package-ecosystem: npm`, `directory: /`) has `ignore` omitted or an empty array (`expect(npmEntry.ignore ?? []).toEqual([])`), with neither `playwright`/`@playwright/test` nor `fast-check` ignore rules present, and its `groups['dev-dependencies']` contains `dependency-type: development` and `update-types` equal to `['minor', 'patch']`
- **AND** the 7-day cooldown (`default-days: 7`) on both the npm and `github-actions` entries and the `github-actions` update entry structure remain unchanged

### Requirement: Reflect runtime patch bumps in the CycloneDX SBOM without bundling them

The release CycloneDX SBOM generated from the production lockfile tree SHALL record the exact bumped `fast-xml-parser` lockfile component versions (`fast-xml-parser` `5.12.2` and transitive lock versions), while `fast-xml-parser` remains an external runtime dependency (not bundled into `dist` JS and not listed in `THIRD-PARTY-NOTICES.md` unless its code is bundled) and dev-only packages stay excluded from the production SBOM.

#### Scenario: SBOM components and external boundary match the bumped lockfile

- **WHEN** `npm sbom --sbom-format cyclonedx --omit=dev --package-lock-only` runs on the release lockfile and `dist` bundles are audited for external imports
- **THEN** the SBOM `components` list includes `fast-xml-parser` at `5.12.2` and its resolved transitive versions (`fast-xml-builder` `1.3.4`, `is-unsafe` `2.0.4`, `xml-naming` `0.3.1` per the recorded lockfile, or exact lockfile-resolved values if npm deduplication changes before release — always asserted equal to lockfile `node_modules/<pkg>.version`), with zero dev-only components (`fast-check`, `playwright-core`, `@playwright/test`, `playwright`)
- **AND** `dist/index.js` and `dist/cli.js` import `fast-xml-parser` as a bare external package (not inlined) and `THIRD-PARTY-NOTICES.md` is unchanged by the dependency bump
- **AND** packed tarball contents keep the 97-entry manifest allowlist with 0 `.map` files (0.9.1 keeps 97 entries) and version literals updated to `0.9.1`

#### Scenario: Stale grouped PR #40 is closed only after the superseding changes land

- **WHEN** the 0.9.1 dependency and Dependabot configuration commits have landed on `main`
- **THEN** the coordinator closes PR #40 with `gh pr close 40 --comment ...` explaining that 1.66.1, `fast-check` 5.0.1 and `fast-xml-parser` 5.12.2 landed directly and that minor/patch grouping now separates major updates, and confirms no stale `dev-dependencies` branch blocks new Dependabot runs
- **AND** closing PR #40 never closes tracking issue #38 or any unrelated issue and is never performed by implementation workers
