# feature-layout-planner

Extract the feature-row layout plan (outline groups, example/rule ordering,
rule blocks, status sorting and the shared `idIndex`) from
`src/render/scenarios.ts` into a pure internal `src/render/feature-layout.ts`
behind `planFeature`, leaving only markup in `scenarios.ts`, bringing that
file under the 600-line soft budget and pinning layout behavior with pure
tests. Every report, CLI, summary, email, history, client-script and CSS byte
stays identical; the renderer module/layer pins and one new declaration are
updated deliberately.
