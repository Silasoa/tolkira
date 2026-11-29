# path-identity

One shared path-identity module (`src/path-identity.ts`) that replaces the four
duplicated path implementations — the output canonical key, the CLI containment
walk, the input real-path resolver and the Playwright attachment containment
predicate — with unchanged behaviour for every current caller, plus one table
test that states the answer for symlinks, Windows junctions, case differences
and dot-dot on Windows and Linux. Internal seam: no CLI default, no input
pipeline, no attachment root and no trust-model change (B-058 stays as it is).
