# ADR 0002 — One package, ESM, Node 22+

- Status: accepted
- Date: 2026-11-02, amended 2026-11-12, 2026-11-26 and 2026-12-19

## Context

Tolkira is a CLI plus a small library. A monorepo would add release overhead
before there is a second consumer. Node 22 is the oldest supported LTS line;
the CI matrix covers 22, 24 and 26.

## Decision

- One npm package: `tolkira`.
- ESM (`"type": "module"`), TypeScript, `engines.node >= 22`.
- Narrow exception: the compatibility subpath
  (`tolkira/compat/cucumber-html-reporter`) also ships a tracked `.cts` wrapper
  that emits `.cjs` plus `.d.cts`. The wrapper dynamically imports the ESM shim
  and exposes async `generate(options, callback?)` with no default export. The
  package root, core API and CLI stay ESM-only.
- CLI and API in the same package.
- `tsdown` 0.23.11 for the four JavaScript bundles, one
  `tsc -p tsconfig.build.json` declaration pass, and `esbuild` retained for the
  style/search asset generators (`scripts/build-styles.mjs`,
  `scripts/build-search.mjs`), `scripts/bench-ansi.mjs` and test harnesses
  (amended 2026-12-19); runtime dependencies stay external and explicit.
- Staged publishing with provenance (amended 2026-11-26): provenance comes from
  GitHub OIDC; the stage authenticates with a granular `NPM_TOKEN` and the
  maintainer approves with 2FA. npm trusted publishing is a future option.

## Consequences

- Simple releases and onboarding.
- Breaking changes to the package are visible in one version line.
- CommonJS projects migrating from `cucumber-html-reporter` can require the
  compatibility shim without a dual ESM/CJS build of the package.
- The wrapper adds one build artifact and one export condition that must stay
  aligned with the ESM shim.
- If a second package is ever needed, split only when a real consumer exists.

## Amendment — 2026-11-26

The 2026-11-02 decision bullet said "npm trusted publishing with provenance; no
long-lived token". That did not match the staged flow: the publish job stages
with a granular `NPM_TOKEN`, the maintainer approves or rejects the staged
package with 2FA, and provenance comes from GitHub OIDC rather than the token.
npm trusted publishing is not used for staged publishes and remains a future
option; revisit it when npm supports that flow without a token. The rest of the
ADR is unchanged.

## Amendment — 2026-12-19

The package JavaScript build is tsdown 0.23.11 (Rolldown/Oxc), pinned exactly
and development-only, emitting the four published bundles (`dist/index.js`,
`dist/cli.js`, the ESM compatibility shim and the CJS compatibility wrapper).
Declarations stay on one `tsc -p tsconfig.build.json` pass so all 74 emitted
declarations stay byte-identical and the tarball file set stays identical.
`esbuild` remains a development dependency for the style/search asset
generators (`scripts/build-styles.mjs`, `scripts/build-search.mjs`;
`scripts/build-i18n.mjs` is pure Node), `scripts/bench-ansi.mjs` and test
harnesses. Runtime dependencies and the optional `playwright-core` peer
stay external and explicit; the package stays one ESM package with
`engines.node >= 22`, while `tsdown` 0.23.11 raises the development Node floor
to 22.18+ (`^22.18.0 || ^24.11.0 || >=26.0.0`).
