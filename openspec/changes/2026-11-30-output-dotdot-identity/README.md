# output-dotdot-identity

Fix B-089: on POSIX, the kernel resolves `..` after a symlink, so
`--out <root>/alias/../run.json` is checked as `<root>/run.json` by
`samePath`/`isInside` and stat'ed there by `outputOverwritesInput`, but written
to `<root>/real/run.json`, where it can replace a scanned or explicit input. The
identity predicates walk the spelled path through the OS and the output check
stats and compares the spelling, so the check agrees with the write; the
alias/`..` real-input run exits 2 with the existing collision message and the
input is not replaced. Windows keeps the lexical parent answer (the OS normalises
`..` before a junction), and a previous output at the alias/`..` spelling still
succeeds with byte-identical output. A write under a symlinked parent is now
contained by its resolved parent, and a write that resolves outside every input
is allowed like its ordinary spelling. The path-identity table changes in four
named cells plus one new out-link row; every other row, the default scan, the
attachment roots and B-058 are untouched. The cli-api delta is in
`specs/cli-api/spec.md`.
