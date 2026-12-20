# Agent snippet

Copy the block below into an `AGENTS.md`, a skill or a tool description. It
requires Tolkira 0.9 or newer for `--capabilities`, `--manifest`, `--fail-on`,
`--ci generic`, `--details` CI source locations/detail lines, exit code 3,
baseline named lists (HTML panel, JSON and Markdown sections), the report
change filter, the 0.9 aligned CI labels and the optional sanitized history
`revision` (`--details` with `--history` requires `--json`, `--ci`, `--manifest`
or `--index`); run `tolkira --capabilities` alone for the installed surface.

```text
Use Tolkira (npm: `tolkira`, version 0.9 or newer, installed in the project) for
test results: `npx tolkira <inputs> --out reports/report.html --json --manifest
.tolkira/run.json`. Create the output directory first and write only to an
untracked path outside the scanned input directories, never over an input or a
tracked file. Parse stdout as the JSON
summary; read the manifest file instead when you run `--manifest` alone. Exit
code 0 means the requested output was generated, even when tests failed (the
default without `--fail-on`); 1 means generation or a write failed (including a
missing PDF engine or a bad baseline/history file); 2 means invalid usage; 3
means all outputs were written but the optional `--fail-on <statuses>` gate
matched an executed scenario or the run status (for example `--fail-on failed`
exits 3 on a failed run, with every non-manifest output and stdout unchanged
and only the manifest adding the optional `gate` block). On exit 3, any JSON/CI
output on stdout stays complete; only the unlocalized gate line goes to stderr.
Read `status` and `counts`, and check
`scenarios[].executed` before treating a status as an outcome; an unexecuted
scenario's `unknown` status is never a failure signal. Run `tolkira --capabilities` alone for the installed inputs, outputs, limits and
exit codes as JSON. `--manifest` writes a small schema-1 run manifest: status,
counts, attachments, the files written before it and the first 10 failures
(`counts.scenarios.failed` is complete; a failed run hook can leave `failures`
empty; artifact paths are relative to the manifest except the absolute
cross-drive fallback); `--fail-on` adds the optional `gate` block with `failOn`
and `triggered`. Use `--static` together
with `--out` or `--pdf` for a script-free report. For CI output use
`--ci github`, `--ci azure` or `--ci generic` instead of `--json`, or
`--ci markdown --ci-out summary.md`; with `--details`, GitHub and generic
annotations add source locations and Markdown adds `Warnings:`/`Retries:`
lines. Tolkira 0.9 aligns CI labels (`Test time`, `scenarios with results`);
with `--details` and `--history`, entries add a sanitized `revision` and the
command needs `--json`, `--ci`, `--manifest` or `--index`. Tolkira is offline:
one self-contained file, no CDN, no server, no telemetry.
```
