# feature-layout-planner

Extract the feature-row layout plan (outline groups, example/rule ordering,
rule blocks, status sorting, the shared `idIndex` and the severity-order
comment) from `src/render/scenarios.ts` into a pure internal
`src/render/feature-layout.ts` behind `planFeature`, leaving markup, feature
open policy, search text and scenario details in `scenarios.ts` at
~596-598 lines (at or below 600), with pure layout tests including the
defensive `ruleId`-without-`rule`, unexecuted-row and first-row outline edge
rows. Every report, CLI, summary, email, history, client-script and CSS byte
stays identical; this change lands after `message-format-leaf` and updates the
renderer module/layer pins plus the approved build-parity pins only
(92/108/85/89 expected on the post-sibling base, re-measured at
implementation).
