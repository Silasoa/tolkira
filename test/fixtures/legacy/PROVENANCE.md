# Legacy JSON fixture provenance

`hook-only-failure.json` is a synthetic fixture (not a producer capture). Its
before hook deliberately has no `embeddings` array: cucumber-html-reporter 7.2.1
drops such a hook, which is the scenario-count reproduction. Keep the array
absent.

`slowest-s14.json` is a synthetic legacy JSON composition for the S14 slowest
scenarios panel, not a producer capture. Its step durations are nanoseconds:
two features provide 50 ms rows across different URIs, 40 ms rows within one
URI, 30 ms, 10 ms, 2 ms and 0 ms rows; one HTML/bidi-hostile feature/scenario
pair; one zero-step unexecuted row; and one 90 ms skipped row. It contains no
real run, local path, secret or personal data.
