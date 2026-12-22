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

`email-limit-s15.json` is a synthetic legacy JSON fixture for the S15
configurable email failure cap, not a producer capture. It has one feature and
eight failed scenarios (`Failure 01` through `Failure 08`) with out-of-order
step durations (5 s, 1 s, 8 s, 2 s, 7 s, 3 s, 6 s, 4 s) so summary order differs
from duration order. It contains no real run, local path, secret or personal
data.

`email-errors-s16.json` is a synthetic legacy JSON fixture for the S16 opt-in
email error snippets, not a producer capture. It has one feature and eight
failed scenarios (`Failure 01` through `Failure 08`): `Failure 01` has a passed
noise step plus a failed step with a two-line message, `Failure 02` has HTML
markup and double quotes, `Failure 03` has ANSI SGR plus a step body and doc
string that must stay out of the email, `Failure 05` has no failure message,
`Failure 06` has a bidi control, `Failure 07` has quotes and `Failure 04`/`08`
have plain messages. It contains no real run, local path, secret or personal
data.
