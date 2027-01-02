# failure-evidence

Unify the "first failure" selection for a scenario behind one internal
`src/report/failure-evidence.ts` module over `ReportScenario` facts (and the
summary's ordered `steps` projection), so the incident panel, triage index, CI,
email and copy-failure action give one answer when a Before hook fails before a
failed step. The recommended canonical rule is the chronological earliest
failed event by execution `order` (hooks before later steps; equal orders put
steps before hooks), the earliest `undefined`/`ambiguous` step only when no
event failed, and only the selected event's own non-empty message (no
later/skipped/pending fallback). The incident panel keeps its current answer;
triage, CI, email and the copy action align to it. Copy selection is rendered
once on the server for the client to read, keeping `CLIENT_SCRIPT` strictly
under 17,500 B (pre-change 17,487 B); every non-static report byte changes with
the embedded client script and is re-pinned from measured values, while static
reports stay unchanged unless a triage excerpt changes under the approved rule.
Summary JSON bytes, default email bytes and report CSS stay unchanged; internal
declaration count grows by one (`failure-evidence.d.ts`) and build-parity pins
are re-recorded through the approved path. No new dependency, catalog key, CLI
flag, API option or schema version. Commit only after the final full gate and
explicit spec approval of the canonical rule.
