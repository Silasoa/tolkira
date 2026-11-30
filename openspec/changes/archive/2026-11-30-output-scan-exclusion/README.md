# output-scan-exclusion

Fix B-065: a first run that writes `--out results/report.ndjson` or
`--ci markdown --ci-out results/summary.jsonl` inside a scanned input directory
succeeds, but the next run reads that file as an input and exits 2 with
`--out must not overwrite an input file` (or the `--ci-out` variant). The
current run's explicit `--out` and `--ci-out` paths are excluded from the input
list; a file at the output path that starts with the tool's own report or CI
Markdown prefix is a previous output, while a supported input at an ordinary
output spelling still blocks. A real input at the POSIX alias/`..` spelling is
loaded, not dropped
(B-089). The first run and every existing CLI and input suite stay
byte-identical; no default scan, attachment root or B-058 trust-model behaviour
changes.
