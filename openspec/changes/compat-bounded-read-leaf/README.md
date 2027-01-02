# compat-bounded-read-leaf

Fold the compat `ignoreBadJsonFile` scan (`src/compat/options.ts:167-209`) onto
the shared `readCappedText` leaf (`src/sidecar.ts`) so the bounded
open/stat/read/decode/BOM policy lives in one place for the History sidecar,
Baseline reader, input loader and compat shim. Delete the duplicate ~43-line
loop while preserving compat warning order, exact warning strings, per-file
oversized handling, pre-read total-cap rejection, valid-file selection and
every report/summary/HTML/merged-sidecar/sidecar-output byte. `src/sidecar.ts`,
`src/compat/cucumber-html-reporter.ts` and all declarations stay byte-identical;
only `test/baseline/sidecar-reader.test.ts` (structural seam pin) and
`test/compat/compat-ignore-bad-handle-s23.test.ts` (edge tests) are added to.

The compat ESM bundle currently carries the hand-rolled loop and tree-shakes
`readCappedText` out (18,761 B under a 19,136 B +2 % ceiling). Moving to the
shared leaf can grow that bundle by ~0.8–1.1 KB, above the 2 % hard stop; the
change therefore records the measured delta and requires an explicit
user/coordinator decision (bundle exception/baseline re-record or stop/defer)
before any parity fixture or ceiling pin changes. All parity pins update only
through the approved `npm run parity:update` path with the lineage-preserving
baseline label; the final four-command gate and strict OpenSpec validation run
before commit.
