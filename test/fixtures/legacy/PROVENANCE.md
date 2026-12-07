# Legacy JSON fixture provenance

`hook-only-failure.json` is a synthetic fixture (not a producer capture). Its
before hook deliberately has no `embeddings` array: cucumber-html-reporter 7.2.1
drops such a hook, which is the scenario-count reproduction. Keep the array
absent.
