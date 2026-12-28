# Spec Delta

## MODIFIED Requirements

### Requirement: Use an optional Chromium engine

The PDF SHALL use Playwright Chromium through an optional `playwright-core` peer (range `^1.65.0 || ^1.66.0`, `peerDependenciesMeta.optional: true`), imported dynamically and excluded from the default bundle and production SBOM. The default install and runtime dependency surface SHALL stay unchanged. A missing engine SHALL exit 1 with install instructions naming `npm i -D playwright-core@^1.66.0`.

#### Scenario: Missing engine

- **WHEN** `--pdf` runs without `playwright-core` or a Chromium browser
- **THEN** the CLI exits 1 with the install guidance containing `In your project: npm i -D playwright-core@^1.66.0` and `Then: npx playwright-core install chromium-headless-shell` (matching `.github/workflows/ci.yml` `grep -qF` and `test/cli/cli-pdf.test.ts` / `test/tooling/package-pdf.test.ts`)
- **AND** no partial PDF remains

#### Scenario: Default install

- **WHEN** Tolkira is installed without the PDF peer
- **THEN** the default install and the HTML report work as before (`playwright-core` is optional and `npm install --omit=optional` / default consumers without the peer are not broken)
- **AND** the PDF feature is unavailable until the peer is installed

#### Scenario: Project-local engine

- **WHEN** Tolkira is installed globally or run through npx and the peer is only
  in the project working directory
- **THEN** the engine is resolved from that project
- **AND** no browser is launched by the unit/CLI test suite

#### Scenario: Peer range and lockfile alignment on Playwright 1.66.1

- **WHEN** `package.json` and `package-lock.json` are checked
- **THEN** `peerDependencies['playwright-core']` equals `'^1.65.0 || ^1.66.0'`, `peerDependenciesMeta['playwright-core']` is `{ optional: true }`, `devDependencies['playwright']` is `'^1.66.1'` and lockfile `node_modules/playwright-core` resolves to `1.66.1` with matching version in `node_modules/playwright` and `node_modules/@playwright/test` (`1.66.1`)
- **AND** `test/tooling/package-pdf.test.ts` lockfile alignment checks (`engine === core === testRunner` and matching family `1.66`) pass without reintroducing a `1.65.x` lockfile regex, and project-local peers on either 1.65.x or 1.66.x satisfy the declared optional peer range
