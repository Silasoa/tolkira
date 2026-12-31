# Spec Delta

## ADDED Requirements

### Requirement: Keep the release gates at the full browser matrix

The release workflow SHALL NOT be narrowed by the CI browser-matrix change. `gate-linux` and `gate-macos` SHALL keep installing Chromium, Firefox and WebKit (`npx playwright install --with-deps chromium firefox webkit`) and running the unfiltered `npm run test:e2e` over the full collected run set before `package`, and `package` SHALL keep needing both gates. `.github/workflows/release.yml` SHALL remain unchanged by this change.

#### Scenario: Release gates stay full on both operating systems

- **WHEN** `.github/workflows/release.yml` is inspected after this change
- **THEN** `gate-linux` and `gate-macos` still run
  `npx playwright install --with-deps chromium firefox webkit` and
  `npm run test:e2e` without `--project` or a path filter
- **AND** `release.yml` has no diff from the pre-change tree
- **AND** `package` still needs both gates, so a tag cannot publish on narrowed
  browser coverage

#### Scenario: Release workflow tests pin the full gates

- **WHEN** `test/tooling/release-workflow.test.ts` runs
- **THEN** it asserts both gates install all three engines and run unfiltered
  `npm run test:e2e`, with no `continue-on-error` or `|| true` bypass
- **AND** the existing release workflow contract, digest, attestation and
  publish tests stay green
